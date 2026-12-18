# gear_cap.py — caps (people hg 8): KPA peaked service cap (node 'peaked') and a soft cloth field / worker cap (node 'soft').
# games: tkw skw
# budget: 10000 0.17
# maps: 512
# Frame: head bone 4 in the people bind pose (understand/people.md §1.2). Origin = J[4] = (0, 1.57, .005) model space,
# axes = model axes (+Z forward, +Y up, +X = the character's left). Metres. P11: matrix = boneWorld(4) = PAL[4] · T(J[4]).
# Nodes (EMPTY at the origin + '<node>_mesh'; show exactly one): peaked = olive-khaki crown with raised front, red band and
# crown piping, black patent visor, leather chin strap with side buttons, gold star badge (nk / nko / nkf: the old loft
# officer morph widened the crown, this crown is already full) · soft = soft cotton cap with a short visor and a front strap
# (villagers / civilians; baked dark slate, tint with material.color if wanted — both nodes share gear_cap_mat).
# Fit (A3): band inner surface clears the skin of head2/head1 (male + female) with face width x1.05 by >= 2 mm.
# No LOD group (a LOD1 would merge both caps); the caps are ~2.5k triangles each.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import PI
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

g = K.Kit('gear_cap')
J4 = (0.0, 1.57, .005)
def L(p): return (p[0] - J4[0], p[1] - J4[1], p[2] - J4[2])

g.define('wool', 'canvas', c=(.105, .108, .062), r=.9, wc=(.15, .15, .1), wr=.92, wa=.2, g=.6, mb=.3, hue=.5, fade=(1.15, 1.1, .95),
         bleach=.25, streak=.15, smudge=.2, stitch=.5, stitch_c=(.08, .085, .05))     # olive-khaki gabardine (KPA service cap)
g.define('band', 'canvas', c=(.26, .024, .022), r=.82, wc=(.3, .06, .05), wa=.15, g=.45, mb=.3, hue=.4, bleach=.2, streak=.1, stitch=.4)
g.define('visor', 'polymer', c=(.011, .011, .012), r=.16, wc=(.07, .07, .075), wr=.3, wa=.45, g=.35, mb=.02, kind='', hue=.2, bleach=.2,
         streak=.2, smudge=1.0)                                                          # black patent visor: glossy, scuffed rim, finger smudges
g.define('leather', 'polymer', c=(.016, .014, .012), r=.38, wc=(.06, .05, .04), wa=.5, g=.5, mb=.15, kind='stipple_fine', smudge=.8)
g.define('cotton', 'canvas', c=(.05, .055, .062), r=.9, wc=(.1, .105, .11), wa=.35, g=.65, mb=.45, hue=.9, fade=(1.3, 1.25, 1.15),
         bleach=.8, streak=.5, streak_c=(.06, .055, .045), stitch=.8, stitch_c=(.075, .08, .09))   # washed-out slate cotton work cap
g.define('gold', 'brass', c=(.78, .56, .22), r=.3, wa=.3, smudge=.6, hue=.3, bleach=0, streak=0)

CZ, EX, N = .008, .9, 56
def S(u, e=EX): return math.copysign(abs(u) ** e, u)
def sec(y, rx, rf, rb, dy=None):
    out = []
    for i in range(N):
        th = 2 * PI * i / N; s, c = math.sin(th), math.cos(th)
        out.append((rx * S(s), y + (dy(th) if dy else 0), CZ + (rf if c >= 0 else rb) * S(c)))
    return out
def cap_shell(name, rows, t, mat, node, dyfn=None, dome=.0012):
    """rows [(y, rx, rf, rb)] from the crown top edge down to the rim; pole above rows[0]; wall thickness t"""
    def ring(r, d):
        y, rx, rf, rb = r
        return sec(y - (d if r is rows[0] else 0), rx - d, rf - d, rb - d, (lambda th: dyfn(th, y)) if dyfn else None)
    rings = [ring(r, 0) for r in rows]
    orim, irim = rings[-1], ring(rows[-1], t)
    rings.append([(orim[i][0] * .5 + irim[i][0] * .5, orim[i][1] - t * .45, orim[i][2] * .5 + irim[i][2] * .5) for i in range(N)])
    for r in reversed(rows): rings.append(ring(r, t))
    top = rows[0][0] + dome
    V = [(0, top + (dyfn(0, rows[0][0]) * .5 if dyfn else 0), CZ)]
    for r in rings: V.extend(r)
    V.append((0, top - t + (dyfn(0, rows[0][0]) * .5 if dyfn else 0), CZ))
    F = []
    def vi(r, i): return 1 + r * N + (i % N)
    for i in range(N): F.append((0, vi(0, i), vi(0, i + 1)))
    for r in range(len(rings) - 1):
        for i in range(N): F.append((vi(r, i), vi(r + 1, i), vi(r + 1, i + 1), vi(r, i + 1)))
    last = len(V) - 1
    for i in range(N): F.append((vi(len(rings) - 1, i + 1), vi(len(rings) - 1, i), last))
    return g.mesh(name, [L(v) for v in V], F, mat, node=node, smooth=True)
def band_ring(name, y0, y1, rx, rf, rb, t, mat, node):
    rows = [(y1, rx, rf, rb), (y0, rx, rf, rb)]
    o = [sec(r[0], r[1], r[2], r[3]) for r in rows]
    i_ = [sec(r[0], r[1] - t, r[2] - t, r[3] - t) for r in reversed(rows)]
    rings = o + i_
    V, F = [], []
    for r in rings: V.extend(r)
    def vi(r, i): return r * N + (i % N)
    for r in range(len(rings)):
        r2 = (r + 1) % len(rings)
        for i in range(N): F.append((vi(r, i), vi(r2, i), vi(r2, i + 1), vi(r, i + 1)))
    return g.mesh(name, [L(v) for v in V], F, mat, node=node, bevel=.0005, segs=1, smooth=True)
def visor(name, y0, rf, reach, droop, t, span, mat, node):
    """visor: from the band front edge (height y0) out to the tip; span = half angle (deg); droop = tip drop / reach"""
    na, nr = 24, 6
    G = []
    for a in range(na + 1):
        th = math.radians(-span + 2 * span * a / na); s, c = math.sin(th), math.cos(th)
        base = (.086 * S(s) * .99, y0, CZ + (rf - .002) * S(c))
        d = reach * max(0.0, c) ** .7
        col = []
        for b in range(nr + 1):
            u = b / nr
            p = (base[0] + s * d * u * .35, y0 - droop * d * u ** 1.4, base[2] + d * u * c)
            col.append(p)
        G.append(col)
    V = []
    for col in G:
        for p in col: V.append(L(p)); V.append(L((p[0], p[1] - t, p[2])))
    def idx(a, b, k): return ((a * (nr + 1)) + b) * 2 + k
    F = []
    for a in range(na):
        for b in range(nr):
            F.append((idx(a, b, 0), idx(a, b + 1, 0), idx(a + 1, b + 1, 0), idx(a + 1, b, 0)))
            F.append((idx(a, b, 1), idx(a + 1, b, 1), idx(a + 1, b + 1, 1), idx(a, b + 1, 1)))
    for a in range(na):
        F.append((idx(a, nr, 0), idx(a, nr, 1), idx(a + 1, nr, 1), idx(a + 1, nr, 0)))
        F.append((idx(a, 0, 1), idx(a, 0, 0), idx(a + 1, 0, 0), idx(a + 1, 0, 1)))
    for b in range(nr):
        F.append((idx(0, b, 1), idx(0, b + 1, 1), idx(0, b + 1, 0), idx(0, b, 0)))
        F.append((idx(na, b, 0), idx(na, b + 1, 0), idx(na, b + 1, 1), idx(na, b, 1)))
    return g.mesh(name, V, F, mat, node=node, bevel=.0008, segs=1, smooth=True)

# ------------------------------------------------------------------ peaked service cap
g.pivot('peaked', (0, 0, 0))
RAISE = lambda th, y: .014 * max(0.0, math.cos(th)) ** 2.5 * min(1.0, max(0.0, (y - 1.722) / .03))   # high front (saddle)
PK = [(1.7695, .068, .079, .074), (1.7675, .092, .107, .1), (1.7635, .104, .122, .113), (1.758, .109, .128, .118), (1.751, .108, .127, .117),
      (1.742, .102, .12, .111), (1.732, .094, .111, .103), (1.722, .088, .105, .098), (1.713, .086, .104, .096), (1.69, .086, .104, .096),
      (1.667, .086, .104, .096)]
ob = cap_shell('crown', PK, .0025, 'wool', 'peaked', dyfn=RAISE, dome=.0045)
def wrinkle(p):                           # soft gabardine folds where the crown meets the band (engine frame, head-bone local)
    x, y, z = p; yb = y + J4[1]
    if 1.684 < yb < 1.75:
        a = math.atan2(x, z - CZ); w = math.sin(a * 9 + 1.3) * .5 + math.sin(a * 5 - .7) * .5
        k = math.sin(PI * (yb - 1.684) / .066) * .0011 * w
        r = math.hypot(x, z - CZ) or 1; return (x + x / r * k, y, z + (z - CZ) / r * k)
    return p
g.deform(ob, wrinkle)
band_ring('band', 1.6735, 1.7105, .0877, .1057, .0977, .003, 'band', 'peaked')
pip = []
for i in range(48):                       # red piping on the crown edge
    th = 2 * PI * i / 48; s, c = math.sin(th), math.cos(th)
    pip.append(L((.1093 * S(s), 1.7575 + RAISE(th, 1.7575), CZ + (.1283 if c >= 0 else .1183) * S(c))))
g.tube('piping', pip, .0018, 'band', node='peaked', res=4, closed=True)
visor('visor', 1.6705, .1045, .052, .42, .0028, 78, 'visor', 'peaked')
for s in (1, -1):                         # chin strap across the visor root, side buttons
    th = s * math.radians(80)
    bp = (.0885 * S(math.sin(th)), 1.6765, CZ + .1065 * S(math.cos(th)))
    g.cyl('strap_button', L(bp), L((bp[0] + s * .0035, bp[1], bp[2])), .0042, 'gold', segs=14, node='peaked', bevel=.0008)
spts = []
for i in range(15):
    th = math.radians(-80 + 160 * i / 14); s, c = math.sin(th), math.cos(th)
    spts.append(L((.0892 * S(s), 1.6775 + .0025 * c, CZ + .1072 * S(c))))
g.tube('chin_strap', spts, .0019, 'leather', node='peaked', res=4)
star = []                                 # gold badge: five-point star on a disc above the band
for k in range(10):
    a = PI / 2 + 2 * PI * k / 10; r = .0105 if k % 2 == 0 else .0045
    star.append((r * math.cos(a), r * math.sin(a)))
by, bz = 1.725, CZ + .1085 + .0035
g.cyl('badge_disc', L((0, by, bz - .002)), L((0, by, bz + .0012)), .0125, 'gold', segs=24, node='peaked', bevel=.0006)
g.mesh('badge_star', [L((x, by + y, bz + .0012)) for (x, y) in star] + [L((x, by + y, bz + .0032)) for (x, y) in star] + [L((0, by, bz + .0042))],
       [tuple(range(9, -1, -1))] + [(i, (i + 1) % 10, 10 + (i + 1) % 10, 10 + i) for i in range(10)] + [(10 + i, 10 + (i + 1) % 10, 20) for i in range(10)],
       'band', node='peaked', smooth=False)

# ------------------------------------------------------------------ soft cotton cap
g.pivot('soft', (0, 0, 0))
SF = [(1.7655, .032, .037, .035), (1.7635, .056, .066, .061), (1.7595, .076, .09, .083), (1.7525, .091, .108, .1), (1.7435, .099, .117, .108),
      (1.7325, .1, .118, .109), (1.7195, .096, .113, .105), (1.705, .091, .108, .1), (1.688, .087, .104, .096), (1.6675, .086, .104, .096)]   # pillowy crown
SAG = lambda th, y: -.0055 * max(0.0, math.cos(th)) ** 2 * min(1.0, max(0.0, (y - 1.715) / .03))                                       # front sags over the visor
ob = cap_shell('soft_crown', SF, .0022, 'cotton', 'soft', dyfn=SAG, dome=.0025)
def seams(p):                             # six-panel crown: sewn welts as low ridges (no cords), plus the shared band folds
    x, y, z = wrinkle(p); yb = y + J4[1]
    if yb > 1.69:
        a = math.atan2(x, z - CZ); d = min(abs((a - 2 * PI * (k + .5) / 6 + PI) % (2 * PI) - PI) for k in range(6))
        k = .0008 * math.exp(-(d / .03) ** 2) * min(1.0, (yb - 1.69) / .02)
        r = math.hypot(x, z - CZ) or 1; return (x + x / r * k, y + k * .6, z + (z - CZ) / r * k)
    return (x, y, z)
g.deform(ob, seams)
g.cyl('top_button', L((0, 1.7672, CZ)), L((0, 1.7698, CZ)), .0055, 'cotton', segs=14, node='soft', bevel=.001)
visor('soft_visor', 1.6695, .1045, .044, .55, .0026, 74, 'cotton', 'soft')
sp2 = []
for i in range(15):
    th = math.radians(-78 + 156 * i / 14); s, c = math.sin(th), math.cos(th)
    sp2.append(L((.0874 * S(s), 1.677, CZ + .1055 * S(c))))
g.tube('soft_strap', sp2, .0026, 'cotton', node='soft', res=4)
for s in (1, -1):
    th = s * math.radians(78)
    bp = (.0868 * S(math.sin(th)), 1.677, CZ + .1048 * S(math.cos(th)))
    g.cyl('soft_button', L(bp), L((bp[0] + s * .0032, bp[1], bp[2])), .0036, 'cotton', segs=12, node='soft', bevel=.0007)

a3_fix_normals(g)
g.finish()
_hold = {}
def _only(node):                          # review shots: one cap per turntable (both share the origin); None = both back
    for nd in ('peaked', 'soft'):
        ob = g.nodes[nd]
        if node and nd != node and nd not in _hold: g.scene.collection.objects.unlink(ob); _hold[nd] = ob
        elif (not node or nd == node) and nd in _hold: g.scene.collection.objects.link(_hold.pop(nd))
K.run(g, bake_kw=dict(edge_r=.0012, cav_d=.004, ao_d=.02), before_turntable=lambda: _only('peaked'))
if K.ARGS['turntable']:
    _only('soft'); K.turntable(g, os.path.join(K.ARGS['turntable'], 'gear_cap_soft')); _only(None)
