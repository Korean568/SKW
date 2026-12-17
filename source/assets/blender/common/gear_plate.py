# gear_plate.py — plate carrier (black cordura): front + back plate bags, cummerbund, padded shoulder straps, MOLLE rows,
# triple rifle-magazine pouch, radio pouch (upper left), drag handle. People part 5 (rok / mask / nk with the plate bit).
# games: tkw skw
# budget: 11000 0.22
# maps: 512
# Frame: chest bone 2 in the people bind pose (understand/people.md §1.2). Origin = J[2] = (0, 1.24, 0) model space,
# axes = model axes (+Z forward, +Y up, +X = the character's left). Metres. P11: matrix = boneWorld(2) = PAL[2] · T(J[2]).
# Fit (A3): every surface is built from the people body loft (mod_people body(): shirt rings + the 0.85 superellipse
# section) offset outward by the cloth bulk morph (≤ 7.2 mm) + 4 mm, so the torso of every kind/seed stays inside at the
# bind pose; the plate bags are rigid (vertical envelope of the chest ±6 cm) like real plates.
# Nodes: body only. LOD: gear_plate_lod0 / gear_plate_lod1.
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

g = K.Kit('gear_plate')
J2 = (0.0, 1.24, 0.0)
def L(p): return (p[0] - J2[0], p[1] - J2[1], p[2] - J2[2])

g.define('cordura', 'canvas', c=(.034, .035, .037), r=.86, wc=(.085, .085, .088), wr=.8, wa=.45, g=.75, mb=.55, stitch=1.0,
         stitch_c=(.05, .05, .052), hue=.8, fade=(1.35, 1.28, 1.12), bleach=.9, streak=.6, streak_c=(.075, .066, .05), streak_r=.05, smudge=.2)
# 500D cordura (SAPI medium plate bags ~ 26 x 34 cm), sun-faded on the shoulders, dust in the webbing, frayed lighter edges
g.define('webbing', 'canvas', c=(.027, .028, .03), r=.8, wc=(.07, .07, .072), wa=.45, g=.7, mb=.6, stitch=.7, hue=.6, bleach=.8, streak=.4)
g.define('pad', 'canvas', c=(.03, .031, .034), r=.92, wc=(.06, .06, .065), wa=.3, g=.7, mb=.75, stitch=.9, hue=.6, bleach=.9, streak=.3)
g.define('buckle', 'polymer', c=(.022, .022, .024), r=.48, wc=(.12, .12, .12), wa=.6, g=.6, smudge=.6)
g.define('elastic', 'canvas', c=(.02, .02, .022), r=.7, wc=(.05, .05, .05), wa=.2, g=.5, mb=.8)
g.define('tqtag', 'canvas', c=(.32, .03, .025), r=.75, wc=(.4, .1, .08), wa=.3, g=.6, mb=.5, stitch=.6)

# ------------------------------------------------------------------ people body loft (mod_people.js body(): shirt)
SHIRT = [(1.56, .05, .054, 0), (1.503, .052, .056, 0), (1.5, .066, .068, 0), (1.475, .08, .074, 0), (1.455, .135, .086, 0), (1.43, .19, .098, 0),
         (1.395, .186, .108, 0), (1.35, .172, .118, 0), (1.32, .172, .122, .01), (1.22, .164, .116, .005), (1.1, .158, .113, 0), (1.06, .148, .106, 0),
         (1.02, .156, .11, 0), (.93, .172, .122, 0)]
EXS, BULK = .85, .0072 + .004
def ring(y):
    R = SHIRT
    if y >= R[0][0]: return R[0][1:]
    if y <= R[-1][0]: return R[-1][1:]
    for a, b in zip(R, R[1:]):
        if b[0] <= y <= a[0]:
            t = (a[0] - y) / (a[0] - b[0]); return tuple(a[i] + (b[i] - a[i]) * t for i in (1, 2, 3))
def shirt_z(x, y, front=True):
    rx, rz, dz = ring(y)
    u = min(1.0, abs(x) / rx); s = u ** (1 / EXS); c = math.sqrt(max(0.0, 1 - s * s))
    return dz + (1 if front else -1) * rz * c ** EXS
def inside(x, y, z):
    rx, rz, dz = ring(y)
    if abs(x) >= rx: return False
    s = (abs(x) / rx) ** (1 / EXS); c = math.sqrt(max(0.0, 1 - s * s)); h = rz * c ** EXS
    return dz - h < z < dz + h
def env(x, y, front=True, span=.06):
    zs = [shirt_z(x, y + span * (k / 6 - 1), front) for k in range(13)]
    return max(zs) if front else min(zs)

def grid_mesh(name, G, mat, bevel=.0025, node='body'):
    """G[a][b] = (inner, outer) points (bind space) on an (na+1)x(nb+1) grid -> closed slab"""
    na, nb = len(G) - 1, len(G[0]) - 1
    V = []
    for col in G:
        for (pi, po) in col: V.append(L(pi)); V.append(L(po))
    def idx(a, b, s): return ((a * (nb + 1)) + b) * 2 + s
    F = []
    for a in range(na):
        for b in range(nb):
            F.append((idx(a, b, 1), idx(a + 1, b, 1), idx(a + 1, b + 1, 1), idx(a, b + 1, 1)))
            F.append((idx(a, b + 1, 0), idx(a + 1, b + 1, 0), idx(a + 1, b, 0), idx(a, b, 0)))
    for a in range(na):
        F.append((idx(a, 0, 0), idx(a + 1, 0, 0), idx(a + 1, 0, 1), idx(a, 0, 1)))
        F.append((idx(a, nb, 1), idx(a + 1, nb, 1), idx(a + 1, nb, 0), idx(a, nb, 0)))
    for b in range(nb):
        F.append((idx(0, b, 1), idx(0, b + 1, 1), idx(0, b + 1, 0), idx(0, b, 0)))
        F.append((idx(na, b, 0), idx(na, b + 1, 0), idx(na, b + 1, 1), idx(na, b, 1)))
    return g.mesh(name, V, F, mat, node=node, bevel=bevel, segs=2, smooth=True)

# ------------------------------------------------------------------ plate bags (rigid, vertical envelope of the chest)
TB = .024
def panel(front, y0, y1, hw, cut_y, cut_w, nx=16, ny=10):
    sgn = 1 if front else -1
    G = []
    for a in range(nx + 1):
        u = a / nx * 2 - 1
        col = []
        for b in range(ny + 1):
            y = y0 + (y1 - y0) * b / ny
            w = hw if y <= cut_y else hw - (hw - cut_w) * ((y - cut_y) / (y1 - cut_y)) ** 1.3
            x = u * w
            zi = env(x, y, front) + sgn * (BULK + .016 * min(1.0, max(0.0, (1.175 - y) / .1)) ** 1.5 * abs(u) ** 1.5)   # lower corners flare: waist twist clearance
            n = (-(env(x + .002, y, front) - env(x - .002, y, front)) / .004 * sgn, 0, 1)
            l = math.hypot(n[0], n[2]); n = (n[0] / l * sgn, 0, n[2] / l * sgn)
            col.append(((x + n[0] * .0, y, zi), (x + n[0] * TB, y, zi + n[2] * TB)))
        G.append(col)
    return G
FRONT = panel(True, 1.075, 1.405, .127, 1.335, .072)
BACK = panel(False, 1.06, 1.425, .13, 1.36, .085)
grid_mesh('front_bag', FRONT, 'cordura', bevel=.004)
grid_mesh('back_bag', BACK, 'cordura', bevel=.004)
def outer(G, x, y):                      # point + normal on a bag's outer face (bilinear lookup)
    na, nb = len(G) - 1, len(G[0]) - 1
    best = None
    for a in range(na + 1):
        for b in range(nb + 1):
            p = G[a][b][1]; d = (p[0] - x) ** 2 + (p[1] - y) ** 2
            if best is None or d < best[0]: best = (d, a, b)
    _, a, b = best
    a2 = min(na, a + 1) if a < na else a - 1
    pi, po = G[a][b]; n = tuple(po[i] - pi[i] for i in range(3)); l = math.sqrt(sum(v * v for v in n)); n = tuple(v / l for v in n)
    p = G[a][b][1]
    return (x, y, p[2] + (x - p[0]) * (-n[0] / n[2] if abs(n[2]) > .2 else 0)), n

# MOLLE rows (front lower half under the pouches is hidden; rows on the back bag)
def strip(G, y, h, x0, x1, t=.0016, mat='webbing', nx=6):
    col = []
    for a in range(nx + 1):
        x = x0 + (x1 - x0) * a / nx
        p0, n = outer(G, x, y - h); p1, _ = outer(G, x, y + h)
        col.append([((p0[0], p0[1], p0[2] - n[2] * .0006), (p0[0] + n[0] * t, p0[1], p0[2] + n[2] * t)),
                    ((p1[0], p1[1], p1[2] - n[2] * .0006), (p1[0] + n[0] * t, p1[1], p1[2] + n[2] * t))])
    return grid_mesh('molle', col, mat, bevel=0)
for y in (1.105, 1.145, 1.185, 1.225, 1.265, 1.305):
    strip(BACK, y, .0065, -.11, .11)
for y in (1.30, 1.34):
    strip(FRONT, y, .0065, -.105, .105)
# ID / velcro panel high on the front, drag handle on the back
strip(FRONT, 1.375, .014, -.045, .045, t=.002, mat='pad')
p, n = outer(BACK, 0, 1.418)
g.tube('drag_handle', [L((-.035, 1.405, p[2] + .002)), L((-.03, 1.43, p[2] - .012)), L((0, 1.437, p[2] - .016)), L((.03, 1.43, p[2] - .012)), L((.035, 1.405, p[2] + .002))],
       .0055, 'webbing', res=6, smooth_path=True)

# ------------------------------------------------------------------ cummerbund (both sides, from front bag edge to back bag edge)
def cummer(s):
    G = []
    na = 14
    for a in range(na + 1):
        col = []
        for b in range(6):
            y = 1.08 + (1.205 - 1.08) * b / 5
            rx, rz, dz = ring(y)
            ang = math.radians(-58 + (58 + 236) * a / na) if False else None
            th = math.radians(55 + (300 - 55) * a / na)                       # 55 deg (front, x>0 side) .. 305 (back)
            # point on the shirt section at angle th (superellipse), then offset outward
            sn, cs = math.sin(th), math.cos(th)
            x = s * rx * abs(sn) ** EXS
            z = dz + rz * math.copysign(abs(cs) ** EXS, cs)
            zr = (z - dz); l = math.hypot(x / rx, zr / rz) or 1
            nx_, nz_ = x / rx / rx, zr / rz / rz; ln = math.hypot(nx_, nz_); nx_, nz_ = nx_ / ln, nz_ / ln
            d0 = BULK + .0005
            yy = [y + k * .015 for k in (-1, 0, 1)]
            for y2 in yy:                                                    # keep clear of the section above / below
                r2 = ring(y2); d0 = max(d0, BULK + (r2[0] - rx) * abs(nx_) + (r2[1] - rz) * abs(nz_) * .8)
            col.append(((x + nx_ * d0, y, z + nz_ * d0), (x + nx_ * (d0 + .0065), y, z + nz_ * (d0 + .0065))))
        G.append(col)
    return G
for s in (1, -1):
    grid_mesh('cummerbund', cummer(s), 'cordura', bevel=.0015)
    for y in (1.105, 1.145, 1.185):        # elastic / MOLLE slots on the cummerbund
        th = math.radians(100)
        rx, rz, dz = ring(y)
        x = s * rx * abs(math.sin(th)) ** EXS; z = dz + rz * math.copysign(abs(math.cos(th)) ** EXS, math.cos(th))
        g.box('cb_tab', L((x + s * (BULK + .0075), y, z - .004)), (.0012, .0055, .03), 'webbing', bevel=.0004)

# ------------------------------------------------------------------ shoulder straps (padded), over the trapezius
def shoulder_pt(x, al, yc=1.355, zc=0.0):
    lo, hi = 0.0, .3
    for _ in range(30):
        m = (lo + hi) / 2
        if inside(x, yc + m * math.sin(al), zc + m * math.cos(al)): lo = m
        else: hi = m
    return (x, yc + lo * math.sin(al), zc + lo * math.cos(al)), lo
def strap(s):
    G = []
    xs = [.074, .084, .095, .106, .116]
    for x in xs:
        col = []
        for k in range(23):
            al = math.radians(-6 + 192 * k / 22)
            p, r = shoulder_pt(s * x, al)
            q, _ = shoulder_pt(s * x, al + .01)
            tdir = (0, q[1] - p[1], q[2] - p[2]); l = math.hypot(tdir[1], tdir[2]) or 1
            n = (0, -tdir[2] / l, tdir[1] / l)
            if n[1] * math.sin(al) + n[2] * math.cos(al) < 0: n = (0, -n[1], -n[2])
            d = BULK + .001
            col.append(((p[0], p[1] + n[1] * d, p[2] + n[2] * d), (p[0], p[1] + n[1] * (d + .009), p[2] + n[2] * (d + .009))))
        for _ in range(4):                   # the bisected shoulder line is lumpy: relax it (ends fixed), keeps the strap off the shirt
            col = [col[0]] + [tuple(tuple(max(col[k][s][i], (col[k - 1][s][i] + 2 * col[k][s][i] + col[k + 1][s][i]) / 4) if i == 1 else
                                     (col[k - 1][s][i] + 2 * col[k][s][i] + col[k + 1][s][i]) / 4 for i in range(3)) for s in (0, 1))
                              for k in range(1, len(col) - 1)] + [col[-1]]
        G.append(col)
    return G
for s in (1, -1):
    grid_mesh('strap', strap(s), 'pad', bevel=.0025)

# ------------------------------------------------------------------ pouches: triple rifle-mag pouch (front), radio pouch (upper left)
def pouch(x, y0, y1, hw, depth, flap=True, mat='cordura'):
    pc, n = outer(FRONT, x, (y0 + y1) / 2)
    z0 = pc[2] - .002
    g.box('pouch', L((x, (y0 + y1) / 2, z0 + depth / 2)), (hw, (y1 - y0) / 2, depth / 2), mat, bevel=.0075, segs=3)
    g.box('pouch_seam', L((x, y0 + .006, z0 + depth + .0002)), (hw - .006, .0012, .0012), 'webbing', bevel=.0004, segs=1)
    if flap:
        g.box('flap', L((x, y1 - .001, z0 + depth / 2 + .0005)), (hw + .0018, .0055, depth / 2 + .0022), mat, bevel=.0045, segs=3)
        g.box('flap_front', L((x, y1 - .012, z0 + depth + .0015)), (hw + .0012, .014, .0016), mat, bevel=.0012, segs=2)
        g.box('flap_tab', L((x, y1 - .016, z0 + depth + .0012)), (.011, .013, .0012), 'webbing', bevel=.0008, segs=1)
        g.box('flap_pull', L((x, y1 - .031, z0 + depth + .0016)), (.006, .004, .0016), 'buckle', bevel=.0008, segs=1)
for x in (-.074, 0.0, .074):
    pouch(x, 1.13, 1.262, .034, .025)
pouch(.098, 1.285, 1.372, .024, .024, flap=True)                         # radio pouch (character's left)
g.box('mag_panel', L((0, 1.196, outer(FRONT, 0, 1.196)[0][2] + .0012)), (.112, .07, .0012), 'webbing', bevel=.0006)
# side release buckles (cummerbund to front bag)
for s in (1, -1):
    p, n = outer(FRONT, s * .118, 1.14)
    g.box('buckle', L((s * .126, 1.14, p[2] - .006)), (.006, .014, .0045), 'buckle', bevel=.0012)

# tourniquet in its holder on the left cummerbund front (black windlass + red tag), shock-cord on the radio pouch
p, n = outer(FRONT, .112, 1.2)
g.box('tq_holder', L((.128, 1.2, p[2] - .01)), (.012, .042, .008), 'elastic', bevel=.003, segs=2)
g.cyl('tq_windlass', L((.128, 1.247, p[2] - .01)), L((.128, 1.247, p[2] - .002)), .0045, 'buckle', segs=10, bevel=.0008)
g.box('tq_tag', L((.128, 1.258, p[2] - .006)), (.008, .006, .0015), 'tqtag', bevel=.0006)
p, n = outer(FRONT, .098, 1.372)
g.tube('radio_cord', [L((.078, 1.375, p[2] + .026)), L((.098, 1.379, p[2] + .027)), L((.118, 1.375, p[2] + .026))], .0016, 'elastic', res=5, smooth_path=True)
# stencils: blood type + callsign on the front ID panel, roster number on the back drag-handle panel (invented)
p, n = outer(FRONT, 0, 1.375)
decal(['pad'], a3_text('pl0', ['B POS  1-07'], px=72), L((0, 1.375, p[2] + .002)), (1, 0, 0), n, .014, col=(.34, .35, .33), rough=.9, wear=.5, tol=.008)
p, n = outer(BACK, 0, 1.33)
decal(['cordura'], a3_text('pl1', ['NO. 2214'], px=72), L((0, 1.33, p[2] - .001)), (-1, 0, 0), (0, 0, -1), .011, col=(.3, .3, .28), rough=.85, wear=.7, tol=.012)
a3_fix_normals(g)
g.finish()
K.run(g, bake_kw=dict(edge_r=.0025, cav_d=.008, ao_d=.06, orm_soften=4), lod=dict(target=900, min_island=.006))
