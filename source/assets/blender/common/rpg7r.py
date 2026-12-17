# rpg7r.py — PG-7V rocket for the RPG-7: sustainer tail with nozzle ring, olive warhead (ogive + cone), piezo nose probe,
# six stabiliser fins (deployed). Used loaded (parented to common/rpg7 node 'rocket', fins hidden) and in flight (mod_arms).
# games: skw
# budget: 4000 0.12
# maps: 512
# Frame: origin = rocket base (the plane that sits at the RPG-7 muzzle when loaded), +Z nose, +Y up. Metres.
# Empties pt_* = G.gunModels.rpg7r.pt (source/mod_guns.js "R.rpg7r = {", checked by check.js through rpg7r.anchors.json): pt_mz = nose tip.
# Nodes: body (tail inside the launcher tube when loaded, z -.16..0; warhead z 0..+.393)
#        fins  six stabiliser fins around the tail (z -.15..-.10): hide while loaded, show in flight (pivot = base)
# Ported from the scratch asset pass ($S/assets/guns/src/rpg7.py rocket()) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import bmesh
from mathutils import Vector
import skw3 as K
from skw3 import g2b, PI
# <A3L> realism layers v1 (A3 local helper: QUALITY.md §3 layers + baked stencils; same block in every A3 script — REQUEST P04: adopt as skw3.layers)
import bpy as _bpy
from mathutils import Vector as _V
A3D, A3P = [], []                                                         # decals, hand-polish spots
_HG = {                                                                   # stencil Hangul (unit box, y down): ('l', x0,y0,x1,y1...) polyline · ('o', cx,cy,r)
    '안': [('o', .3, .3, .17), ('l', .7, .05, .7, .62), ('l', .7, .33, .9, .33), ('l', .2, .68, .2, .93, .88, .93)],
    '단': [('l', .5, .1, .12, .1, .12, .55, .52, .55), ('l', .7, .05, .7, .62), ('l', .7, .3, .9, .3), ('l', .2, .68, .2, .93, .88, .93)],
    '연': [('o', .3, .3, .17), ('l', .76, .05, .76, .62), ('l', .54, .22, .76, .22), ('l', .54, .42, .76, .42), ('l', .2, .68, .2, .93, .88, .93)],
    '점': [('l', .1, .1, .5, .1), ('l', .3, .1, .1, .55), ('l', .3, .2, .52, .55), ('l', .78, .05, .78, .62), ('l', .58, .32, .78, .32),
          ('l', .2, .68, .82, .68, .82, .95, .2, .95, .2, .68)],
    '위': [('o', .34, .24, .15), ('l', .08, .52, .64, .52), ('l', .36, .52, .36, .92), ('l', .84, .04, .84, .96)],
    '험': [('l', .22, .05, .42, .05), ('l', .08, .15, .56, .15), ('o', .32, .35, .12), ('l', .8, .03, .8, .6), ('l', .6, .3, .8, .3),
          ('l', .2, .68, .84, .68, .84, .95, .2, .95, .2, .68)],
    '발': [('l', .1, .06, .1, .5, .48, .5, .48, .06), ('l', .1, .28, .48, .28), ('l', .72, .04, .72, .6), ('l', .72, .3, .9, .3),
          ('l', .14, .64, .84, .64, .84, .78, .14, .78, .14, .94, .86, .94)],
    '사': [('l', .32, .08, .08, .8), ('l', .3, .3, .55, .8), ('l', .74, .04, .74, .96), ('l', .74, .45, .94, .45)],
    '전': [('l', .08, .1, .5, .1), ('l', .3, .1, .08, .55), ('l', .3, .2, .52, .55), ('l', .78, .05, .78, .62), ('l', .58, .32, .78, .32),
          ('l', .2, .68, .2, .93, .88, .93)],
}
def a3_text(name, lines, px=96, font='DejaVuSansCondensed-Bold', pad=8, stroke=.11, spacing=1.15, align='l'):
    """white-on-black text mask (bpy image, Non-Color) -> (img, aspect w/h); Hangul from the stencil stroke table"""
    from PIL import Image, ImageDraw, ImageFont
    import numpy as np
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/%s.ttf' % font, px)
    def width(s): return sum(px * .95 if ch in _HG else f.getlength(ch) for ch in s)
    W = int(max(width(s) for s in lines) + 2 * pad) + 1; H = int(len(lines) * px * spacing + 2 * pad) + 1
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    for li, s in enumerate(lines):
        x = pad + (W - 2 * pad - width(s)) * {'l': 0, 'c': .5, 'r': 1}[align]; y = pad + li * px * spacing
        for ch in s:
            if ch in _HG:
                b = px * .86; ox, oy = x + px * .05, y + px * .1; lw = max(2, int(px * stroke))
                for st in _HG[ch]:
                    if st[0] == 'o': d.ellipse([ox + (st[1] - st[3]) * b, oy + (st[2] - st[3]) * b, ox + (st[1] + st[3]) * b, oy + (st[2] + st[3]) * b], outline=255, width=lw)
                    else: d.line([(ox + st[i] * b, oy + st[i + 1] * b) for i in range(1, len(st), 2)], fill=255, width=lw, joint='curve')
                x += px * .95
            else:
                d.text((x, y), ch, fill=255, font=f); x += f.getlength(ch)
    a = np.asarray(im, dtype=np.float32)[::-1] / 255.0
    img = _bpy.data.images.new('a3txt_' + name, W, H, alpha=False, float_buffer=False); img.colorspace_settings.name = 'Non-Color'
    px4 = np.ones((H, W, 4), np.float32); px4[..., 0] = px4[..., 1] = px4[..., 2] = a
    img.pixels.foreach_set(px4.reshape(-1)); img.update(); img.pack()
    return img, W / H
def decal(mats, img, c, u, n, h, col=(.75, .74, .68), rough=None, metal=None, depth=0.0, a=1.0, wear=.7, aspect=None, tol=.012, emboss=0.0):
    """stencil / data-plate / stamp projected along -n onto materials `mats` (names): centre c, text direction u, height h
    (metres, kit frame); width = h * aspect. u = the viewer's right seen from outside (text up = n x u). depth > 0 engraves (normal map), emboss > 0 raises."""
    if isinstance(img, tuple): img, asp = img
    else: asp = aspect or 1.0
    A3D.append(dict(mats=set(mats), img=img, c=c, u=u, n=n, w=h * (aspect or asp), h=h, col=col, rough=rough, metal=metal, depth=depth, a=a, wear=wear, tol=tol, emboss=emboss))
def polish(mats, c, r, amt=1.0):
    """hand-polished / worn spot (grips, charging handle, mag release, carry handles): bare / smoother towards wc"""
    A3P.append(dict(mats=set(mats), c=c, r=r, amt=amt))
def _vb(p): return _V((p[0], -p[2], p[1]))
_orig_recipe = K.build_recipe
def _a3_recipe(mat, R, mask_img, uvname='UVMap', scale=1.0):
    nb, s = _orig_recipe(mat, R, mask_img, uvname, scale)
    S = scale; nm = mat.name
    pos = nb.geo('Position'); nrm = nb.geo('Normal'); nz = nb.sep(nrm)[2]
    ti = nb.new('ShaderNodeTexImage'); ti.image = mask_img; uv = nb.new('ShaderNodeUVMap'); uv.uv_map = uvname; nb.L.new(uv.outputs[0], ti.inputs[0])
    edge, cav, ao = nb.sep(ti.outputs['Color'])
    col, rough, metal, height = s['col'], s['rough'], s['metal'], s['height']
    def vm(op, a, b=None):
        n = nb.new('ShaderNodeVectorMath', operation=op); nb.put(n.inputs[0], a)
        if b is not None: nb.put(n.inputs[1], b)
        return n.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH', 'DISTANCE') else n.outputs['Vector']
    def sc(v, k):
        m = nb.new('ShaderNodeMapping'); nb.L.new(v, m.inputs['Vector']); m.inputs['Scale'].default_value = k; return m.outputs['Vector']
    base_c = R['c']
    hue = R.get('hue', .5)                                                # macro hue/value drift (faded panels, repaint)
    if hue:
        n0 = nb.noise(pos, 3.5 * S, 3, .5); n1 = nb.noise(pos, 11 * S, 2, .5)
        fade = R.get('fade', (1.22, 1.14, .92))
        col = nb.mixc(nb.mul(nb.smooth(n0, .3, .7), .95 * hue), col, nb.mixc(1.0, col, nb.rgb(fade), 'MULTIPLY'))
        col = nb.mixc(nb.mul(nb.smooth(n1, .5, .78), .75 * hue), col, nb.mixc(1.0, col, nb.rgb((.72, .72, .75)), 'MULTIPLY'))
        rough = nb.add(rough, nb.mul(nb.sub(n0, .5), .1 * hue))
    if R.get('patch', 0):                                                 # repaint / replacement patches (voronoi cells)
        cell = nb.sep(nb.voronoi(pos, 7 * S, 'F1', out='Color'))[0]
        pm = nb.mul(nb.smooth(cell, .82, .84), R['patch'])
        col = nb.mixc(pm, col, nb.rgb(R.get('patch_c', tuple(v * .82 for v in base_c))))
        rough = nb.mixf(pm, rough, nb.add(rough, -.08))
    bl = R.get('bleach', .35)                                             # sun bleach on top faces
    if bl:
        up = nb.smooth(nz, .35, .95)
        col = nb.mixc(nb.mul(up, .8 * bl), col, nb.mixc(1.0, col, nb.rgb((1.65, 1.58, 1.42)), 'MULTIPLY'))
        rough = nb.add(rough, nb.mul(up, .06 * bl))
    st = R.get('streak', .5)                                              # streaks running down (rain / oil / dust)
    if st:
        sn = nb.noise(sc(pos, (1.0, 1.0, .045)), 70 * S, 3, .55)
        sn2 = nb.noise(sc(pos, (1.0, 1.0, .1)), 22 * S, 2, .5)
        side = nb.sub(1.0, nb.smooth(nb.math('ABSOLUTE', nz), .55, .9))
        sm = nb.mul(nb.mul(nb.smooth(nb.add(nb.mul(sn, .7), nb.mul(sn2, .3)), .48, .66), side), st)
        sm = nb.mul(sm, nb.add(.45, nb.mul(nb.sub(1.0, ao), 1.2)))
        col = nb.mixc(nb.mul(sm, .85), col, nb.rgb(R.get('streak_c', (.028, .024, .019))))
        rough = nb.add(rough, nb.mul(sm, R.get('streak_r', .07)))
    if R.get('chips', 0):                                                 # impact chips / scuffs anywhere (not only edges): primer, then bare metal
        vo = nb.voronoi(pos, 45 * S, 'F1'); vo2 = nb.voronoi(pos, 130 * S, 'F1')
        reg = nb.smooth(nb.noise(pos, 7 * S, 3, .55), .45, .62)
        ch = nb.mul(nb.mx(nb.sub(1.0, nb.smooth(vo, .0, .24)), nb.mul(nb.sub(1.0, nb.smooth(vo2, .0, .28)), .8)), nb.mul(reg, R['chips']))
        ch = nb.smooth(ch, .25, .45)
        core = nb.smooth(nb.mx(nb.sub(1.0, nb.smooth(vo, .0, .12)), 0.0), .2, .6)
        col = nb.mixc(ch, col, nb.rgb(R.get('chip_c', (.1, .045, .03))))
        col = nb.mixc(nb.mul(nb.mul(core, reg), R['chips']), col, nb.rgb(R['wc']))
        rough = nb.mixf(ch, rough, nb.add(rough, .08)); metal = nb.mixf(nb.mul(nb.mul(core, reg), R['chips']), metal, R['wm'])
        height = nb.sub(height, nb.mul(ch, .25))
    sm_ = R.get('smudge', .5)                                             # oily smudges / fingerprints: roughness only
    if sm_:
        a1 = nb.noise(pos, 28 * S, 3, .6); a2 = nb.voronoi(pos, 160 * S, 'F1')
        fp = nb.mul(nb.smooth(a1, .58, .72), nb.smooth(a2, .15, .35))
        rough = nb.sub(rough, nb.mul(fp, .14 * sm_))
    if R.get('stitch', 0):                                                # sewn seams along every fabric edge (bump + darker thread)
        band = nb.sub(nb.smooth(edge, .03, .1), nb.smooth(edge, .14, .26))
        xyz = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(pos, xyz.inputs[0])
        ds = nb.math('SINE', nb.mul(nb.add(nb.add(xyz.outputs['X'], xyz.outputs['Y']), xyz.outputs['Z']), 2 * 3.14159 / .0042 / S))
        stm = nb.mul(nb.mul(band, nb.smooth(ds, -.2, .4)), R['stitch'])
        height = nb.add(height, nb.mul(stm, .5))
        col = nb.mixc(nb.mul(stm, .6), col, nb.rgb(R.get('stitch_c', tuple(v * 1.5 for v in base_c))))
    for P in A3P:                                                         # hand polish
        if nm not in P['mats']: continue
        d = vm('DISTANCE', pos, _vb(P['c']))
        m = nb.mul(nb.sub(1.0, nb.smooth(d, P['r'] * .35, P['r'])), P['amt'])
        m = nb.mul(m, nb.add(.35, nb.mul(nb.smooth(edge, .02, .3), .65)))
        m = nb.mul(m, nb.smooth(nb.noise(pos, 140 * S, 4, .6), .3, .55))
        col = nb.mixc(nb.mul(m, .8), col, nb.rgb(R['wc']))
        rough = nb.mixf(m, rough, min(R['wr'], .3))
        metal = nb.mixf(m, metal, R['wm'])
    for D in A3D:                                                         # stencils / stamps / data plates
        if nm not in D['mats']: continue
        U, N = _vb(D['u']).normalized(), _vb(D['n']).normalized(); Vv = N.cross(U).normalized()
        rel = vm('SUBTRACT', pos, _vb(D['c']))
        u = nb.add(nb.mul(vm('DOT_PRODUCT', rel, U), 1.0 / D['w']), .5); v = nb.add(nb.mul(vm('DOT_PRODUCT', rel, Vv), 1.0 / D['h']), .5)
        cx = nb.new('ShaderNodeCombineXYZ'); nb.put(cx.inputs[0], u); nb.put(cx.inputs[1], v)
        tx = nb.new('ShaderNodeTexImage'); tx.image = D['img']; tx.extension = 'CLIP'; tx.interpolation = 'Cubic'; nb.L.new(cx.outputs[0], tx.inputs[0])
        a = nb.sep(tx.outputs['Color'])[0]
        a = nb.mul(a, nb.smooth(vm('DOT_PRODUCT', nrm, N), .45, .75))
        a = nb.mul(a, nb.sub(1.0, nb.smooth(nb.math('ABSOLUTE', vm('DOT_PRODUCT', rel, N)), D['tol'] * .6, D['tol'])))
        if D['wear']:
            a = nb.mul(a, nb.sub(1.0, nb.mul(nb.smooth(nb.add(nb.mul(nb.noise(pos, 300 * S, 4, .6), .8), nb.mul(edge, 1.2)), .55, .85), D['wear'])))
        a = nb.mul(a, D['a'])
        if D['col'] is not None: col = nb.mixc(a, col, nb.rgb(D['col']))
        if D['rough'] is not None: rough = nb.mixf(a, rough, D['rough'])
        if D['metal'] is not None: metal = nb.mixf(a, metal, D['metal'])
        if D['depth']: height = nb.sub(height, nb.mul(a, D['depth']))
        if D['emboss']: height = nb.add(height, nb.mul(a, D['emboss']))
    rough = nb.math('MAXIMUM', nb.math('MINIMUM', rough, .96), .06)
    s.update(col=col, rough=rough, metal=metal, height=height)
    return nb, s
K.build_recipe = _a3_recipe
A3_ORM = dict(half=True)                                                  # ORM at half detail (box down + bilinear up): AO bake noise and
_orig_bake = K.bake                                                       # sub-mm roughness noise cost WebP bytes and are invisible in game
A3_BASE_BLUR = 0.0                                                        # sigma (px) on the baked base colour: sub-texel value noise costs WebP bytes
def _a3_blur(im, sig):
    import numpy as np
    w, h = im.size; px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    r = max(1, int(math.ceil(sig * 2.5))); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sig * sig)); k /= k.sum()
    for ax in (0, 1):
        pad = np.pad(px[:, :, :3], [(r, r) if a == ax else (0, 0) for a in range(3)], mode='edge'); acc = np.zeros_like(px[:, :, :3])
        for i, kv in enumerate(k): acc += kv * (pad[i:i + h] if ax == 0 else pad[:, i:i + w])
        px[:, :, :3] = acc
    im.pixels.foreach_set(px.reshape(-1)); im.update()
def _a3_bake(kit, *a, **kw):
    imgs = _orig_bake(kit, *a, **kw)
    if A3_BASE_BLUR and 'base' in imgs: _a3_blur(imgs['base'], A3_BASE_BLUR)
    if A3_ORM.get('half') and 'orm' in imgs:
        import numpy as np
        im = imgs['orm']; w, h = im.size; px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)
        f = A3_ORM.get('factor', 2)
        lo = px.reshape(h // f, f, w // f, f, 4).mean(axis=(1, 3))
        yy = (np.arange(h) + .5) / f - .5; xx = (np.arange(w) + .5) / f - .5
        y0 = np.clip(np.floor(yy).astype(int), 0, h // f - 1); x0 = np.clip(np.floor(xx).astype(int), 0, w // f - 1)
        y1 = np.clip(y0 + 1, 0, h // f - 1); x1 = np.clip(x0 + 1, 0, w // f - 1)
        fy = np.clip(yy - np.floor(yy), 0, 1)[:, None, None]; fx = np.clip(xx - np.floor(xx), 0, 1)[None, :, None]
        up = (lo[y0][:, x0] * (1 - fy) * (1 - fx) + lo[y1][:, x0] * fy * (1 - fx) + lo[y0][:, x1] * (1 - fy) * fx + lo[y1][:, x1] * fy * fx)
        im.pixels.foreach_set(up.astype(np.float32).reshape(-1)); im.update()
    return imgs
K.bake = _a3_bake
def a3_fix_normals(kit):
    """outward normals on every part (the lib recalculates only its own primitives; bmesh recalc also fails on thin curved
    slabs): recalc, then flip every closed island whose signed volume is negative -> single-sided glTF renders it"""
    import bmesh as _bm
    for ob, *_ in kit.objs:
        b = _bm.new(); b.from_mesh(ob.data); _bm.ops.recalc_face_normals(b, faces=b.faces)
        b.faces.ensure_lookup_table(); seen = set()
        for f0 in b.faces:
            if f0.index in seen: continue
            isl, st = [], [f0]; seen.add(f0.index)
            while st:
                q = st.pop(); isl.append(q)
                for e in q.edges:
                    for nf in e.link_faces:
                        if nf.index not in seen: seen.add(nf.index); st.append(nf)
            c = sum((v.co for q in isl for v in q.verts), _V()) / max(1, sum(len(q.verts) for q in isl))
            vol = 0.0
            for q in isl:
                vs = [v.co - c for v in q.verts]
                for i in range(1, len(vs) - 1): vol += vs[0].dot(vs[i].cross(vs[i + 1]))
            if vol < 0: _bm.ops.reverse_faces(b, faces=isl)
        b.to_mesh(ob.data); b.free(); ob.data.update()
def a3_mats(kit, ob, mats, fn):
    """per-face material on one part: fn(face_centre_engine, face_index) -> index into mats (mats[0] = its current one)"""
    for m in mats[1:]: ob.data.materials.append(kit.mat(m))
    for f in ob.data.polygons:
        c = f.center; f.material_index = fn((c[0], c[2], -c[1]), f.index)
def a3_closeup(kit, tag, target, eye, lens=50, size=640, spp=64):
    """extra review shot <turntable dir>/<name>_<tag>.png: camera at eye looking at target (kit frame), studio like K.turntable"""
    if not K.ARGS['turntable']: return
    sc = kit.scene; K._cycles(sc); sc.cycles.samples = spp; sc.render.resolution_x = sc.render.resolution_y = size
    sc.view_settings.view_transform = 'AgX'
    try: sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception: pass
    wd = _bpy.data.worlds.new('__cu'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs['Color'].default_value = (.06, .062, .068, 1)
    tg, ey = _vb(target), _vb(eye); d = (tg - ey); s = d.length; added = []
    for nm_, off, en, cl in (('k', (-.3, .2, 1.0), 40, (1, .96, .9)), ('f', (-1.0, -.6, .1), 10, (.85, .92, 1)), ('r', (.7, 1.0, .4), 55, (1, 1, 1))):
        ld = _bpy.data.lights.new('__cu' + nm_, 'AREA'); ld.energy = en * s * s; ld.size = s * .8; ld.color = cl
        lo = _bpy.data.objects.new('__cu' + nm_, ld); sc.collection.objects.link(lo); lo.location = tg + _V(off) * s * 1.4
        lo.rotation_euler = (tg - lo.location).to_track_quat('-Z', 'Y').to_euler(); added.append(lo)
    cd = _bpy.data.cameras.new('__cuc'); cd.lens = lens; cd.clip_start = s * .02; cam = _bpy.data.objects.new('__cuc', cd); sc.collection.objects.link(cam)
    cam.location = ey; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam; added.append(cam)
    for o in kit.meshes(): o.hide_render = o.name.endswith('_lod1')
    sc.render.filepath = os.path.join(K.ARGS['turntable'], '%s_%s.png' % (kit.id, tag)); _bpy.ops.render.render(write_still=True)
    for o in added: _bpy.data.objects.remove(o)
    for o in kit.meshes(): o.hide_render = False
A3_DIR = {}                                                               # empty name -> engine-frame direction of its local +Z (pt_ej: ejection)
def a3_ej(kit, p, d, name='pt_ej'):
    """QUALITY §8: EMPTY at the ejection-port centre, its +Z axis (engine/glTF frame) = the real ejection direction d"""
    kit.empty(name, p); A3_DIR[name] = d
_orig_empties = K.empties
def _a3_empties(kit):
    out = _orig_empties(kit)
    for e in out:
        if e.name in A3_DIR: e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = (-_vb(A3_DIR[e.name]).normalized()).to_track_quat('Y', 'Z')   # glTF +Z = Blender -Y
    return out
K.empties = _a3_empties
# </A3L>

g = K.Kit('rpg7r')


def lathe2(name, prof, mat, c=(0, 0), axis=None, segs=24, node='body', bevel=.0006, bsegs=1, rfn=None, loop=False, phase=None):
    """revolve prof [(t, r)] about an axis through (c.x, c.y) along +Z, or along axis=(a, b) (t measured from a); r == 0 -> pole"""
    if axis is None: A, W = Vector((c[0], c[1], 0)), Vector((0, 0, 1))
    else: A = Vector(axis[0]); W = (Vector(axis[1]) - A).normalized()
    up = Vector((0, 1, 0)) if abs(W.y) < .9 else Vector((1, 0, 0))
    U = up.cross(W).normalized(); V = W.cross(U)
    n = g._segs(segs, rfn is None)
    ph = PI / n if phase is None else phase
    bm = bmesh.new(); R = []
    for (t, r) in prof:
        if r <= 1e-7: R.append([bm.verts.new(g2b(A + W * t))]); continue
        R.append([bm.verts.new(g2b(A + U * (r * math.cos(ph + 2 * PI * i / n)) + V * (r * math.sin(ph + 2 * PI * i / n)) + W * t)) for i in range(n)])
    def bridge(P, Q):
        if len(P) == 1 and len(Q) == 1: return
        for i in range(n):
            j = (i + 1) % n
            if len(P) == 1: bm.faces.new((P[0], Q[i], Q[j]))
            elif len(Q) == 1: bm.faces.new((P[i], P[j], Q[0]))
            else: bm.faces.new((P[i], P[j], Q[j], Q[i]))
    for a, b in zip(R, R[1:]): bridge(a, b)
    if loop: bridge(R[-1], R[0])
    else:
        if len(R[0]) > 1: bm.faces.new(R[0])
        if len(R[-1]) > 1: bm.faces.new(R[-1][::-1])
    return g._mk(name, bm, mat, node, bevel, bsegs)


g.define('khaki', 'olive', c=(.085, .09, .05), r=.55, wa=.6, g=.8, hue=.8, patch=.4, bleach=.5, streak=.5, smudge=.4)
g.define('band_y', 'paint_red', c=(.55, .4, .03), r=.5, wa=.4, wc=(.3, .3, .28), g=.6, hue=.5, bleach=.4, streak=.3)
g.define('parker', 'parker', hue=.5, streak=.5, smudge=.6)

# ======================================================================= sustainer: tail, nozzle ring, neck
z0 = 0.0
lathe2('rk_tail', [(z0 - .16, 0), (z0 - .16, .012), (z0 - .155, .0165), (z0, .0185)], 'parker', segs=24)
lathe2('rk_neck', [(z0, .0185), (z0 + .004, .0195), (z0 + .085, .0198), (z0 + .09, .0205), (z0 + .1, .0205)], 'parker', segs=28, bevel=.0004)
for k in range(6):       # sustainer nozzles around the neck
    a = 2 * PI * k / 6 + PI / 6
    p = Vector((.0205 * math.sin(a) * .98, .0205 * math.cos(a) * .98, z0 + .06))
    d = Vector((math.sin(a), math.cos(a), -.66)).normalized()
    lathe2('rk_noz', [(0, .0032), (.003, .0032), (.003, .0018), (.0005, .0018), (.0005, 0)], 'steel', axis=(p, p + d * .003), segs=10, bevel=0)
lathe2('rk_band', [(z0 + .02, .0201), (z0 + .03, .0201)], 'steel', segs=28, bevel=0)

# ======================================================================= warhead (olive), black body band, yellow HEAT band, nose probe
wh = [(z0 + .095, .0205), (z0 + .1, .022), (z0 + .12, .03), (z0 + .14, .0365), (z0 + .16, .0405), (z0 + .185, .0425), (z0 + .205, .0425),
      (z0 + .215, .0418), (z0 + .225, .041), (z0 + .29, .0300), (z0 + .35, .0145), (z0 + .362, .0105), (z0 + .368, .009)]
lathe2('rk_warhead', wh, 'khaki', segs=40, bevel=.0004)
lathe2('rk_ring', [(z0 + .2045, .0428), (z0 + .2155, .0428)], 'paint_blk', segs=40, bevel=0)
lathe2('rk_yband', [(z0 + .232, .0396), (z0 + .24, .0384)], 'band_y', segs=40, bevel=0)
lathe2('rk_tip', [(z0 + .366, .0092), (z0 + .37, .0085), (z0 + .375, .0072), (z0 + .378, .0072), (z0 + .382, .0058), (z0 + .388, .0045),
                  (z0 + .392, .0028), (z0 + .393, 0)], 'steel', segs=20, bevel=0)

# ======================================================================= stabiliser fins (deployed) — node fins
g.pivot('fins', (0, 0, 0))
for k in range(6):
    a = 2 * PI * k / 6
    ca, sa = math.cos(a), math.sin(a)
    q = [(.012 * sa + r * sa, .012 * ca + r * ca, z0 + zz) for (r, zz) in [(.0, -.15), (.055, -.13), (.058, -.105), (.0, -.10)]]
    nrm = (ca, -sa, 0)
    rows = [[(p[0] + nrm[0] * s, p[1] + nrm[1] * s, p[2]) for p in q] for s in (-.0008, .0008)]
    bm = bmesh.new()
    A = [bm.verts.new(g2b(p)) for p in rows[0]]; B = [bm.verts.new(g2b(p)) for p in rows[1]]
    bm.faces.new(A); bm.faces.new(B[::-1])
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((A[i], A[j], B[j], B[i]))
    g._mk('fin', bm, 'parker', 'fins', 0, 1)

# ======================================================================= socket (= G.gunModels.rpg7r.pt)
g.anchor('mz', (0, 0, .39))

decal(['khaki'], a3_text('rkl', ['LOT 7-88', '412'], px=64, spacing=1.1, align='c'), (.0425, 0, .14), (0, 1, 0), (1, 0, 0), .014, col=(.03, .03, .028), rough=.6, wear=.6, tol=.008)
a3_fix_normals(g)
g.finish()
K.run(g, bake_kw=dict(edge_r=.0008, cav_d=.003, ao_d=.02, orm_soften=2))
