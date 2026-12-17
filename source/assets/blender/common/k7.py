# k7.py — Daewoo K7 integrally-suppressed 9 mm SMG: finned barrel shroud, long welded suppressor, K1-style box receiver,
# straight 9 mm magazine, A2-style grip, side-folding two-strut skeleton stock.
# games: skw
# budget: 24000 0.62
# maps: 2k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k7.pt (source/mod_guns.js "R.k7 = D(", checked by check.js through k7.anchors.json).
# Reference: arms.md §2.5 (K7 0.054 x 0.275 x 0.772): bore y .065, suppressor z .17..47, 12 cooling fins z .1..172,
# receiver z -.075..105, sight line y .128 (rear aperture z 0, front post z .1), straight mag at z .072.
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt      cocking knob (right) + bolt face in the port, slides -Z ~.06
#   mag       straight 9 mm magazine, drops along -Y (pivot = top of the well)
#   stock     yoke + two struts + butt plate + pad, folds to the RIGHT about +Y through (x -.025, z -.07) (fold = rotate pi)
#   trigger   rotates about X through its pin · selector  rotates about X through its axle (안 단 점 연)
#   mag_release  push button (right side), slides +X (into the well) when pressed
# Empty pt_ej (QUALITY §8): ejection-port centre, local +Z = ejection direction (right, up, slightly back). No bolt catch / forward
# assist / dust cover modelled (QUALITY §7: K7 controls = cocking handle, mag release, selector, trigger).
# Ported from the scratch asset pass ($S/assets/guns/src/k7.py) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import fillet, rrect, PI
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
A3_BASE_BLUR = .75                                                        # sizegate A3 3.0 MiB: base colour sigma .75 px (~.4 mm) -> ~25 % fewer WebP bytes

g = K.Kit('k7', detail=.9)                                          # sizegate A3 3.0 MiB: 10 % fewer round segments, sub-0.7 mm bevels single-chamfer
# finishes (QUALITY §3): parkerized steel shroud / suppressor (oil, carbon at the muzzle), hard-anodised aluminium receiver
# (edges worn to bright metal, faded to grey), polymer grip / butt (hand polish), blued steel magazine
g.define('parker', 'parker', hue=.5, fade=(1.12, 1.1, 1.06), streak=.5, streak_c=(.03, .028, .024), smudge=.8, bleach=.3)
g.define('anodized', 'anodized', r=.46, wa=.85, hue=.6, fade=(1.25, 1.22, 1.2), streak=.35, smudge=.9, bleach=.35)
g.define('grip', 'grip', hue=.3, smudge=.9, bleach=.3, streak=.2)
g.define('polymer', 'polymer', hue=.4, smudge=.8, bleach=.35, streak=.3)
g.define('mag', 'mag', hue=.5, smudge=.7, bleach=.3, streak=.3)
g.define('steel', 'steel', hue=.3, smudge=1.0, streak=.2)
Y = .065          # bore line
EYE = .128        # sight line

# ======================================================================= barrel shroud with cooling fins + suppressor
prof = [(.096, .0), (.096, .0175), (.1, .022)]
for i in range(12):                                   # 12 turned cooling fins, 5.8 mm pitch
    z0 = .102 + i * .0058
    prof += [(z0, .021), (z0 + .0005, .0245), (z0 + .0027, .0245), (z0 + .0032, .021)]
prof += [(.1735, .021), (.1735, .0185), (.1735, 0)]
g.lathe('fins', prof, 'parker', segs=28, c=(0, Y), bevel=0)
sup = [(.168, .0), (.168, .017), (.1725, .0195), (.175, .021), (.248, .021), (.2485, .0204), (.2505, .0204), (.251, .021),        # weld seams
       (.36, .021), (.3605, .0204), (.3625, .0204), (.363, .021), (.445, .021), (.447, .0215), (.452, .0225), (.4685, .0225),
       (.47, .0212), (.47, .0072), (.4665, .0062), (.4665, 0)]
sp = g.lathe('suppressor', sup, 'parker', segs=32, c=(0, Y), bevel=0)
g.cut_many(sp, [g.box('cut', (s * .0232, Y, .46), (.0025, .012, .0075), 'parker') for s in (1, -1)])   # wrench flats on the end cap
g.ring('sup_band', (0, Y, .175), 'z', .0212, .0008, 'steel', segs=32, rsegs=6)

# ======================================================================= receiver (K1-family box, upper/lower split, ports)
side = fillet([(-.075, .03), (.105, .03), (.105, .098), (.1, .105), (-.068, .105), (-.075, .099)], [.002, .002, .002, .004, .004, .002])
rx = g.prism('receiver', side, .024, 'anodized', bevel=.0008)
sect = rrect(.024, .02, .11, rt=.007, rb=.001, n=4)
g.intersect(rx, g.loft('rx_x', [(-.09, sect), (.12, sect)], 'anodized'))
g.cut(rx, g.box('cut', (-.024, .0832, .046), (.004, .0072, .0185), 'anodized'))                          # ejection port (right)
g.cut_many(rx, [g.box('cut', (s * .024, .0662, .015), (.0009, .0007, .092), 'anodized') for s in (1, -1)])  # upper/lower split line
g.box('port_shadow', (-.0205, .0832, .046), (.0012, .0068, .018), 'blackened', bevel=0)                  # dark bolt seen through the port
g.box('ch_rail', (-.0248, .09, .0), (.0012, .0058, .045), 'anodized', bevel=.0004)                       # cocking-handle channel (right)
for s in (1, -1):                                                                                          # pressed reinforcing ribs on the upper
    g.box('rib', (s * .0245, .0965, .012), (.0007, .0022, .062), 'anodized', bevel=.0005)
    g.screw('rivet', (s * .024, .0965, -.06), (s, 0, 0), .0018, 'parker', slot=False, h=.0006)
    g.screw('rivet', (s * .024, .0965, .084), (s, 0, 0), .0018, 'parker', slot=False, h=.0006)
g.box('top_seam', (0, .1052, .015), (.0145, .0004, .088), 'blackened', bevel=0)                          # top cover seam (dark line)
g.prism('deflector', fillet([(.013, .068), (.025, .068), (.022, .083), (.016, .083)], .0015), 0, 'anodized', xs=(-.0268, -.0238), bevel=.0005)   # case deflector behind the port
g.ring('swivel_r', (0, .036, -.072), 'x', .006, .0012, 'parker')                                         # rear sling swivel
for (z, y) in ((-.062, .045), (-.062, .088), (.092, .045), (.016, .048), (.04, .048)):                    # take-down / FCG pins
    for s in (1, -1):
        g.screw('pin', (s * .024, y, z), (s, 0, 0), .0026, 'parker', slot=False, h=.0008)
g.screw('rx_screw', (.024, .088, .07), (1, 0, 0), .0022, 'steel')
g.ring('swivel_f', (.0, .036, .09), 'x', .0065, .0012, 'parker')
g.box('swivel_f_lug', (0, .041, .09), (.004, .0045, .005), 'parker', bevel=.0004)

# ======================================================================= sights (front post/hood on the fin block, rear aperture)
g.prism('fs_block', fillet([(.093, .093), (.117, .093), (.117, .104), (.112, .109), (.098, .109), (.093, .104)], .0015), .013, 'parker', bevel=.0006)
for s in (1, -1):
    g.prism('fs_ear', fillet([(.094, .105), (.116, .105), (.112, .1315), (.098, .1315)], [0, 0, .002, .002]), .0013, 'parker', x=s * .0102, bevel=.0003)
g.box('fs_post', (0, (.109 + EYE) / 2, .1), (.001, (EYE - .109) / 2, .001), 'parker', bevel=.0002)
g.cyl('fs_post_base', (0, .108, .1), (0, .112, .1), .0026, 'parker', segs=12)
g.prism('rs_base', fillet([(-.06, .104), (-.016, .104), (-.018, .112), (-.058, .112)], .0015), .0115, 'anodized', bevel=.0005)
for s in (1, -1):
    g.prism('rs_ear', fillet([(-.022, .111), (-.004, .111), (-.007, .1355), (-.019, .1355)], [0, 0, .003, .003]), .0014, 'anodized', x=s * .0082, bevel=.0003)
g.lathe('rs_aperture', [(-.0035, .0012), (-.0035, .0048), (.0, .0048), (.0, .0012)], 'parker', segs=20, c=(0, EYE), closed=True, bevel=0)
g.box('rs_stem', (0, .1175, -.002), (.0028, .007, .0012), 'parker', bevel=.0002)
g.cyl('rs_drum', (-.011, .114, -.012), (.011, .114, -.012), .0045, 'parker', segs=18, bevel=.0004)

# ======================================================================= lower: magwell, trigger guard, controls
mw = fillet([(.045, .031), (.1, .031), (.1, .004), (.1035, -.002), (.1035, -.006), (.0415, -.006), (.0415, -.002), (.045, .004)], [0, 0, .002, .0015, .0012, .0012, .0015, .002])
mwo = g.prism('magwell', mw, .0158, 'anodized', bevel=.0006, taper=lambda z, y: 1.06 if y < .0 else 1.0)
g.cut(mwo, g.box('cut', (0, -.004, .0725), (.0115, .012, .0215), 'anodized'))
outer = [(.0415, .031), (.0425, .0), (.0385, -.0092), (.0305, -.0118), (.0015, -.0118), (-.0075, -.0082)]
inner = [(-.0025, -.0042), (.0035, -.0074), (.0285, -.0074), (.0342, -.0048), (.0378, .0005), (.0368, .031)]
g.prism('trigger_guard', fillet(outer + inner, [.002, .003, .004, .003, .004, .002, .002, .003, .002, .003, .003, .001]), .0058, 'anodized', bevel=.0007)
g.pivot('mag_release', (-.0158, .018, .039))                                                  # push button (right side, K1 family), slides +X (in) when pressed
g.cyl('mag_release', (-.0158, .018, .039), (-.0185, .018, .039), .0042, 'parker', segs=16, node='mag_release')    # right side, behind the well
g.ring('mag_release_fence', (-.0162, .018, .039), 'x', .0058, .001, 'anodized')
g.pivot('selector', (.024, .062, -.03))
g.cyl('sel_axle', (.023, .062, -.03), (.0258, .062, -.03), .0042, 'parker', segs=16, node='selector')
g.prism('sel_lever', fillet([(-.034, .0655), (-.026, .0656), (-.008, .0698), (-.0065, .0655), (-.026, .0584), (-.034, .0585)], [.002, 0, .002, .002, 0, .002]),
        0, 'parker', xs=(.0244, .0265), node='selector', bevel=.0004)
g.pivot('trigger', (0, .035, .011))
g.prism('trigger', fillet([(.0072, .032), (.0155, .032), (.0162, .021), (.0142, .0095), (.0105, .0015), (.0062, -.0022), (.0042, -.0002), (.0078, .0078),
                           (.0098, .0172), (.0092, .026)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0027, 'steel', node='trigger', bevel=.0004)
g.cyl('trigger_pin', (-.0242, .035, .011), (.0242, .035, .011), .0018, 'steel', segs=10)


def grip_sec(y):                         # A2-style grip (finger ridge, backstrap swell), K2 family
    zc = -.005 + .32 * y
    hw = .0142 - .0018 * max(0, (y - .015) / .02) - .0022 * max(0, (-.06 - y) / .02)
    df = .0238 + .0036 * math.exp(-((y + .03) / .009) ** 2) - .0014 * math.exp(-((y + .012) / .006) ** 2)
    db = .0232 - .004 * max(0, (y - .012) / .022) + .0012 * math.exp(-((y + .055) / .012) ** 2)
    pts = []
    for k in range(20):
        a = 2 * PI * k / 20
        c, s = math.cos(a), math.sin(a)
        pts.append((hw * math.copysign(abs(c) ** .62, c), zc + (df if s > 0 else db) * math.copysign(abs(s) ** .62, s)))
    return pts
rows = []
for y in [.036, .028, .018, .008, -.002, -.012, -.022, -.032, -.042, -.052, -.062, -.07, -.0755, -.0785]:
    sec = grip_sec(y)
    if y < -.074:
        k = .82 if y > -.077 else .55
        zc = -.005 + .32 * y
        sec = [(x * k, zc + (z - zc) * (k + .12)) for x, z in sec]
    rows.append((y, sec))
g.vloft('grip', rows, 'grip', bevel=0)

# ======================================================================= cocking handle (right side) — bolt, slides -Z
g.pivot('bolt', (-.0248, .09, .032))
g.box('ch_stem', (-.0255, .09, .032), (.0015, .0028, .004), 'steel', node='bolt', bevel=.0004)
g.cyl('ch_knob', (-.0262, .09, .032), (-.0284, .09, .032), .0052, 'grip', segs=18, node='bolt', bevel=.0006)
g.box('bolt_face', (-.0195, .0832, .046), (.0012, .0058, .016), 'steel', node='bolt', bevel=.0003)

# ======================================================================= straight 9 mm magazine — mag, drops -Y
g.pivot('mag', (0, .03, .072))
mrows = []
for (y, hx, hz, zc) in ((.03, .011, .02, .072), (-.14, .0105, .02, .075)):
    mrows.append((y, fillet([(-hx, zc - hz), (hx, zc - hz), (hx, zc + hz), (-hx, zc + hz)], .0022, 3)))
g.vloft('mag', mrows, 'mag', node='mag', bevel=.0005, segs=1)
for s in (1, -1):          # pressed stiffening rib on both sides
    g.prism('mag_rib', fillet([(.068, .0), (.075, .0), (.078, -.118), (.071, -.118)], .0025, 2), 0, 'mag',
            xs=(.0103, .0116) if s > 0 else (-.0116, -.0103), node='mag', bevel=0, segs=1)
g.prism('mag_floor', fillet([(.0515, -.139), (.0985, -.139), (.0985, -.1472), (.0515, -.1472)], [.001, .002, .002, .001]), .012, 'mag', node='mag', bevel=.0006)

# ======================================================================= hinge + skeleton stock — stock folds right about +Y
HP = (-.025, .06, -.07)
g.pivot('stock', HP)
g.prism('hinge_plate', fillet([(-.08, .033), (-.074, .033), (-.074, .1), (-.08, .1)], .001), .0215, 'parker', bevel=.0005)
for (y0, y1, node) in ((.034, .05, 'body'), (.052, .07, 'stock'), (.072, .088, 'body')):
    g.cyl('hinge_knuckle', (HP[0], y0, -.081), (HP[0], y1, -.081), .0036, 'parker', segs=16, node=node, bevel=.0004)
g.cyl('hinge_pin_head', (HP[0], .088, -.081), (HP[0], .091, -.081), .0026, 'steel', segs=12)
g.prism('stock_yoke', fillet([(-.094, .028), (-.083, .028), (-.083, .095), (-.094, .095)], .003), .016, 'parker', node='stock', bevel=.0007)
g.prism('stock_latch', fillet([(-.1, .047), (-.093, .047), (-.093, .062), (-.1, .062)], .0012), .006, 'steel', x=.012, node='stock', bevel=.0004)
g.cyl('strut_top', (0, .084, -.09), (0, .065, -.274), .006, 'parker', segs=14, node='stock', bevel=.0006)
g.cyl('strut_bot', (0, .036, -.09), (0, -.023, -.272), .006, 'parker', segs=14, node='stock', bevel=.0006)
g.cyl('strut_brace', (0, .073, -.2), (0, .012, -.2), .0042, 'parker', segs=12, node='stock', bevel=.0004)
bp = g.prism('butt_plate', fillet([(-.266, .084), (-.2985, .086), (-.2985, -.0435), (-.266, -.041)], [.003, .004, .004, .003], 3), .018, 'polymer',
             node='stock', bevel=.0012, segs=2)
g.cut_many(bp, [g.box('cut', (s * .018, .02, -.282), (.0016, .042, .0085), 'polymer') for s in (1, -1)])     # side pockets
pad = g.prism('butt_pad', fillet([(-.2975, .0835), (-.302, .0835), (-.302, -.041), (-.2975, -.041)], [0, .0035, .0035, 0]), .0155, 'rubber',
              node='stock', bevel=.001, segs=1)
g.cut_many(pad, [g.box('cut', (0, -.03 + i * .018, -.3022), (.02, .0008, .0012), 'rubber') for i in range(7)])
g.ring('sling_r', (.0, -.03, -.262), 'x', .006, .0012, 'parker', node='stock')

# ======================================================================= sockets (= G.gunModels.k7.pt)
g.anchor('mz', (0, .065, .47))
g.anchor('h2', (0, -.01, .2))
g.anchor('eye_rear', (0, EYE, 0))
g.anchor('eye_front', (0, EYE, .1))
g.anchor('gl', (0, .108, .03))
g.anchor('butt', (0, .02, -.3))

a3_ej(g, (-.0242, .0832, .046), (-.8, .4, -.3))                                   # QUALITY §8: port centre (right side), 9 mm ejects right, up, slightly back

# ======================================================================= stamped / painted markings, hand polish (QUALITY §3)
for i, (ch, dy, dz) in enumerate((ch, .028 * math.sin(math.radians(a)), .028 * math.cos(math.radians(a))) for ch, a in (('안', 38), ('단', 13), ('점', -13), ('연', -38))):   # selector arc ahead of the lever (left)
    decal(['anodized'], a3_text('k7sel%d' % i, [ch], px=64, pad=4), (.0241, .062 + dy, -.03 + dz), (0, 0, -1), (1, 0, 0), .0062,
          col=(.72, .71, .66), rough=.5, depth=.35, wear=.5, tol=.004)
decal(['anodized'], a3_text('k7ser', ['K7  9mm', 'No. 0719308'], px=64, spacing=1.1), (.0241, .048, .058), (0, 0, -1), (1, 0, 0), .0095,
      col=(.42, .42, .43), rough=.3, metal=.9, depth=.5, wear=.3, tol=.004)                                  # engraved: bright metal in the cut
decal(['anodized'], a3_text('k7r', ['9mm PARA'], px=64), (-.0241, .046, .06), (0, 0, 1), (-1, 0, 0), .0042,
      col=(.42, .42, .43), rough=.3, metal=.9, depth=.5, wear=.3, tol=.004)
decal(['mag'], a3_text('k7mag', ['30 RD  9mm'], px=64), (.0112, -.06, .072), (0, 0, -1), (1, 0, 0), .005, col=(.5, .5, .48), rough=.5, depth=.25, wear=.6, tol=.004)
polish(['grip'], (0, -.03, -.016), .035, .55)                                    # grip front strap / backstrap
polish(['steel', 'grip'], (-.0273, .09, .032), .009, 1.0)                        # cocking knob
polish(['parker', 'anodized'], (-.017, .018, .039), .008, .9)                     # mag release
polish(['mag'], (0, -.143, .075), .022, .8)                                       # mag floor plate (dragged, slapped)
polish(['mag'], (0, .0, .072), .03, .45)                                          # mag body where the support hand grips
polish(['anodized'], (.025, .064, -.022), .011, .8)                               # selector lever sweep
polish(['parker'], (0, .065, .2), .06, .35)                                       # shroud top (support-hand contact)
a3_fix_normals(g)
g.finish()
K.run(g, bake_kw=dict(orm_soften=2), lod=dict(target=1400), turntable_kw=dict(size=640),
      before_turntable=lambda: a3_closeup(g, 'cu', (.02, .055, .0), (.2, .1, .14), lens=50))      # k7_lod1: one static mesh in the rest pose
