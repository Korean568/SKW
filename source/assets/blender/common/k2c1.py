# k2c1.py — Daewoo K2C1 (ROK Army upgrade of the K2): quad Picatinny handguard with ribbed polymer covers, vertical
# foregrip, flat-top upper with flip-up rear sight, folding hinge + buffer tube + adjustable skeleton stock.
# games: skw
# budget: 27000 0.74
# maps: 2k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k2c1.pt (source/mod_guns.js "R.k2c1 = D(", checked by check.js through k2c1.anchors.json).
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt      charging handle + visible bolt face in the port, slides -Z ~.09
#   mag       STANAG magazine, drops along -Y (pivot = top of the well)
#   stock     hinge knuckle + buffer tube side + skeleton stock + pad, folds to the RIGHT about +Y through the hinge
#   trigger   rotates about X through its pin · selector  rotates about X through its axle (안 단 점 연)
#   bolt      carrier face in the port, slides -Z ~.09 (lock back = bolt held by bolt_catch)
#   charging_handle  K2 reciprocating handle (right), nested under bolt (rides with the carrier)
#   bolt_catch  노리쇠 멈치 (left, above the magwell front): rocks about X on its pin (.0247,.0605,.1385)
#   dust_cover  hinged on the port rod (-.0213,.0838), authored CLOSED; open = rotate about +Z by a positive angle (~+1.9 rad, out + down)
#   mag_release  push button (right), slides +X when pressed
# The real K2 / K2C1 has NO forward assist (the reciprocating charging handle closes the bolt): no fwd_assist node (QUALITY §7).
# Empty pt_ej (QUALITY §8): port centre, local +Z = ejection direction.
# Ported from the scratch asset pass ($S/assets/guns/src/k2c1.py + lib_k2fam.py) onto lib/skw3.py.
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

g = K.Kit('k2c1', detail=.9)                                          # sizegate A3 3.0 MiB: 10 % fewer round segments, sub-0.7 mm bevels single-chamfer
# finishes (QUALITY §3 layers on the lib presets): oil / carbon streaks, faded anodising, hand polish, scuffed polymer
g.define('parker', 'parker', hue=.5, fade=(1.12, 1.1, 1.06), streak=.5, streak_c=(.03, .028, .024), smudge=.8, bleach=.3)
g.define('anodized', 'anodized', r=.46, wa=.85, hue=.6, fade=(1.25, 1.22, 1.2), streak=.35, smudge=.9, bleach=.35)
g.define('grip', 'grip', hue=.3, smudge=.9, bleach=.3, streak=.2)
g.define('polymer', 'polymer', hue=.4, smudge=.8, bleach=.35, streak=.3)
g.define('mag', 'mag', hue=.5, smudge=.7, bleach=.3, streak=.3)
g.define('steel', 'steel', hue=.3, smudge=1.0, streak=.2)
g.define('blued', 'blued', hue=.4, smudge=1.0, streak=.3, bleach=.2)
g.define('rubber', 'rubber', hue=.2, bleach=.4, streak=.2)
g.define('scope', 'scope', hue=.3, smudge=.9, bleach=.3, streak=.2)
g.define('paint_blk', 'paint_blk', hue=.5, smudge=.6, bleach=.4, streak=.5, streak_c=(.06, .05, .04))
Y = .075          # bore axis
EYE = .145        # sight line

# ======================================================================= barrel, compensator, front-sight tower, gas system
MZ, G0 = .685, .4
d = MZ - .66
g.lathe('barrel', [(.17, .0118), (.386, .0118), (.388, .0104), (.47, .0101), (.53, .0097), (.6 + d, .0090), (.607 + d, .0084), (.616 + d, .0084), (.616 + d, 0)],
        'parker', segs=24, c=(0, Y))
fh = g.lathe('flash_hider', [(z + d, r) for z, r in [(.607, .0096), (.6085, .0115), (.6575, .0115), (.66, .0104), (.66, .0056), (.6585, .0050), (.622, .0050), (.622, 0)]],
             'parker', segs=24, c=(0, Y), bevel=.0004)
g.cut_many(fh, [g.box('cut', (math.cos(math.radians(th)) * .0112, Y + math.sin(math.radians(th)) * .0112, .6355 + d), (.0013, .004, .0145), 'parker', rz=th - 90)
                for th in (90, 45, 135, 8, 172)])
e = EYE - .143
g.lathe('fs_collar', [(.474, .0128), (.4745, .0138), (.5255, .0138), (.526, .0128)], 'parker', segs=28, c=(0, Y), cap=True)
g.prism('fs_tower', fillet([(.476, .074), (.524, .074), (.524, .1), (.517, .1105), (.483, .1105), (.476, .1)], [0, 0, .003, .002, .002, .003]),
        .0122, 'parker', bevel=.0007)
g.lathe('gas_housing', [(.468, .0072), (.47, .0086), (.53, .0086), (.532, .0072)], 'parker', segs=24, c=(0, .103))
for s in (1, -1):
    ear = fillet([(.486, .104), (.514, .104), (.5115, .1465 + e), (.506, .1475 + e), (.494, .1475 + e), (.4885, .1465 + e)], [0, 0, .0015, .001, .001, .0015])
    g.prism('fs_ear', ear, .0013, 'parker', x=s * .0108, bevel=.0004)
g.box('fs_post', (0, (.1046 + EYE) / 2, .5), (.00105, (EYE - .1046) / 2, .00105), 'parker', bevel=.0002)
g.cyl('fs_post_base', (0, .108, .5), (0, .113, .5), .0028, 'parker', segs=12)
g.box('bayonet_lug', (0, .0575, .507), (.0045, .0055, .0175), 'parker', bevel=.0005)
g.ring('swivel_f', (0, .047, .489), 'x', .0075, .0012, 'parker')
g.cyl('swivel_f_pin', (-.005, .0545, .489), (.005, .0545, .489), .0018, 'parker', segs=10)
g.lathe('gas_cyl', [(G0, .0058), (G0 + .002, .0064), (.47, .0064), (.472, .006)], 'parker', segs=20, c=(0, .103))
g.lathe('gas_reg', [(.531, .0058), (.533, .006), (.541, .006), (.543, .0045), (.543, 0)], 'parker', segs=20, c=(0, .103))
g.box('gas_reg_lever', (.0, .108, .538), (.0012, .0045, .0025), 'parker', bevel=.0002)
g.cyl('fs_crosspin', (-.0125, .088, .51), (.0125, .088, .51), .0016, 'steel', segs=10)
g.cyl('fs_crosspin2', (-.0125, .088, .49), (.0125, .088, .49), .0016, 'steel', segs=10)

# ======================================================================= upper receiver (flat-top), ejection port, charging-handle slot
TOP, Z1 = .110, .2
side = fillet([(-.046, .074), (Z1, .074), (Z1, TOP - .0042), (Z1 - .007, TOP), (-.031, TOP), (-.046, TOP - .0082)], [0, 0, .003, .004, .006, .002])
up = g.prism('upper', side, .03, 'anodized', bevel=.0008)
sect = rrect(.0215, .068, .12, rt=.0095, rb=.0006, n=5)
g.intersect(up, g.loft('upper_x', [(-.06, sect), (.21, sect)], 'anodized'))
g.cut(up, g.box('cut', (-.0225, .0935, .053), (.0042, .0082, .0235), 'anodized'))      # ejection port (right)
g.cut(up, g.box('cut', (-.0225, .1003, .131), (.0032, .0026, .041), 'anodized'))       # charging-handle slot (right)
g.cyl('port_hinge', (-.0213, .0838, .026), (-.0213, .0838, .081), .0011, 'steel', segs=8)
g.box('port_shadow', (-.0198, .0935, .053), (.001, .0076, .0228), 'blackened', bevel=0)  # dark chamber seen through the port
g.prism('deflector', fillet([(.018, .086), (.03, .086), (.029, .1015), (.021, .1015)], .0015), 0, 'anodized', xs=(-.0262, -.0212), bevel=.0005)   # case deflector (K2: no forward assist)
g.pivot('dust_cover', (-.0213, .0838, .053))                                                # hinged on the port rod, swings down/out (about +Z) on the first shot
dc = g.prism('dust_cover', fillet([(.0285, .0846), (.0775, .0846), (.0775, .1022), (.0285, .1022)], .0012), 0, 'steel', xs=(-.0228, -.0217),
             node='dust_cover', bevel=.0003)
g.box('dc_rib', (-.0229, .0965, .053), (.0004, .0016, .021), 'steel', node='dust_cover', bevel=.0002)      # pressed stiffening rib
g.box('dc_latch', (-.0229, .1005, .0735), (.0005, .0014, .0025), 'steel', node='dust_cover', bevel=.0002)  # latch bump
g.cyl('dc_knuckle', (-.0213, .0838, .029), (-.0213, .0838, .077), .0017, 'steel', segs=10, node='dust_cover')


def pic_rail(z0, z1, r, ang=0.0, cx=0.0, slots=True, node='body', mat='anodized'):
    """MIL-STD-1913 rail along Z: base at distance r from (cx, Y), facing direction ang (deg: 0 up, 90 right(-X), -90 left, 180 down)."""
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    loc = [(-.008, 0), (.008, 0), (.008, .0012), (.0106, .0026), (.0106, .0036), (.0094, .0048), (-.0094, .0048), (-.0106, .0036), (-.0106, .0026), (-.008, .0012)]
    def T(px, py): return (cx + px * ca - (py + r) * sa, Y + px * sa + (py + r) * ca)
    sec = [T(px, py) for px, py in loc]
    rl = g.loft('pic_rail', [(z0, sec), (z1, sec)], mat, node=node, bevel=0, segs=1)    # edges come from the baked bevel mask
    if slots:
        cuts = []
        z = z0 + .006
        while z < z1 - .004:
            px, py = T(0, .0048)
            cuts.append(g.box('cut', (px, py, z), (.012, .0022, .00265), mat, rz=ang))
            z += .01
        g.cut_many(rl, cuts)
    return rl


# ======================================================================= lower receiver, magwell, guard, controls
low = fillet([(-.046, .0748), (.176, .0748), (.176, .059), (.165, .051), (.157, .036), (.06, .036), (.03, .0345), (-.022, .0345), (-.037, .045), (-.046, .059)],
             [0, 0, .003, .004, .003, .002, .002, .006, .004, .003])
g.prism('lower', low, .0235, 'anodized', bevel=.0008)
mw = fillet([(.057, .037), (.161, .037), (.161, .007), (.1655, .0005), (.1655, -.0045), (.0545, -.0045), (.0545, .0005), (.059, .007)],
            [0, 0, .002, .002, .0015, .0015, .002, .002])
mwo = g.prism('magwell', mw, .0168, 'anodized', bevel=.0007, taper=lambda z, y: 1.07 if y < .004 else 1.0)
g.cut(mwo, g.box('cut', (0, -.004, .11), (.0128, .012, .036), 'anodized'))   # mouth of the well (mag sits inside)
outer = [(.0665, .036), (.0675, .0), (.0635, -.0092), (.0555, -.0118), (.0265, -.0118), (.0175, -.0082)]
inner = [(.0225, -.0042), (.0285, -.0074), (.0535, -.0074), (.0592, -.0048), (.0628, .0005), (.0618, .036)]
g.prism('trigger_guard', fillet(outer + inner, [.002, .003, .004, .003, .004, .002, .002, .003, .002, .003, .003, .001]), .0058, 'anodized', bevel=.0007)
for z in (-.034, .168):
    for s in (1, -1):
        g.screw('pin', (s * .0235, .062, z), (s, 0, 0), .0033, 'parker', slot=False, h=.0009)
g.pivot('mag_release', (-.0232, .0505, .0675))                                              # push button (right), slides +X when pressed
g.cyl('mag_release', (-.0232, .0505, .0675), (-.0268, .0505, .0675), .0045, 'parker', segs=18, node='mag_release')
g.ring('mag_release_fence', (-.0237, .0505, .0675), 'x', .0063, .0011, 'anodized')
g.pivot('bolt_catch', (.0247, .0605, .1385))                                                # 노리쇠 멈치 (left): rocks about X on its roll pin; paddle pressed = bolt released
g.prism('bolt_catch', fillet([(.128, .057), (.15, .057), (.153, .066), (.13, .0705)], .0015), 0, 'parker', xs=(.0232, .0262), bevel=.0004, node='bolt_catch')
g.box('bc_serr', (.0263, .0592, .146), (.0002, .0012, .004), 'parker', node='bolt_catch', bevel=0)      # paddle serrations
g.cyl('bc_pin', (.0235, .0605, .1385), (.0266, .0605, .1385), .0015, 'steel', segs=8)
g.screw('lower_screw', (.0235, .046, .145), (1, 0, 0), .0022, 'steel')
g.screw('lower_screw2', (-.0235, .046, .145), (-1, 0, 0), .0022, 'steel')

g.pivot('selector', (.0235, .061, .008))
g.cyl('sel_axle', (.0225, .061, .008), (.0262, .061, .008), .0042, 'parker', segs=16, node='selector')
g.prism('sel_lever', fillet([(.004, .0645), (.012, .0646), (.031, .0688), (.0325, .0645), (.012, .0574), (.004, .0575)], [.002, 0, .002, .002, 0, .002]),
        0, 'parker', xs=(.0255, .0282), node='selector', bevel=.0004)
g.pivot('trigger', (0, .04, .036))
g.prism('trigger', fillet([(.0322, .037), (.0405, .037), (.0412, .026), (.0392, .0145), (.0355, .0065), (.0312, .0028), (.0292, .0048), (.0328, .0128),
                           (.0348, .0222), (.0342, .031)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0027, 'steel', node='trigger', bevel=.0004)
g.cyl('trigger_pin', (-.0236, .04, .036), (.0236, .04, .036), .0018, 'steel', segs=10)


# ======================================================================= A2-style pistol grip (finger ridge, backstrap swell)
def grip_sec(y):
    zc = -.005 + .32 * y
    hw = .0142 - .0018 * max(0, (y - .015) / .02) - .0022 * max(0, (-.06 - y) / .02)
    df = .0238 + .0036 * math.exp(-((y + .03) / .009) ** 2) - .0014 * math.exp(-((y + .012) / .006) ** 2)
    db = .0232 - .004 * max(0, (y - .012) / .022) + .0012 * math.exp(-((y + .055) / .012) ** 2)
    pts = []
    for k in range(20):
        a = 2 * PI * k / 20
        c, s = math.cos(a), math.sin(a)
        x = hw * math.copysign(abs(c) ** .62, c)
        z = zc + (df if s > 0 else db) * math.copysign(abs(s) ** .62, s)
        pts.append((x, z))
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

# ======================================================================= STANAG magazine (curved, ribbed) — mag
g.pivot('mag', (0, .035, .105))
def mz(q): return .105 + .03 * q + .012 * q * q
def my(q): return .035 - .135 * q
F = [(mz(i / 12) + .033, my(i / 12)) for i in range(13)]
B = [(mz(i / 12) - .033, my(i / 12)) for i in range(13)]
g.prism('mag', fillet(F + list(reversed(B)), .0015, 2), .0114, 'mag', node='mag', bevel=.0006)
for (o0, o1) in ((-.024, -.014), (.004, .016)):
    P0 = [(mz(i / 10) + o0, my(i / 10)) for i in range(1, 10)]
    P1 = [(mz(i / 10) + o1, my(i / 10)) for i in range(1, 10)]
    rib = fillet(P0 + list(reversed(P1)), .002, 1)
    g.prism('mag_rib', rib, 0, 'mag', xs=(.0108, .0122), node='mag', bevel=0)
    g.prism('mag_rib', rib, 0, 'mag', xs=(-.0122, -.0108), node='mag', bevel=0)
zb = mz(1.0)
g.prism('mag_floor', fillet([(zb - .0365, -.0985), (zb + .0385, -.0985), (zb + .0385, -.1062), (zb - .0365, -.1062)], [.001, .002, .002, .001]),
        .0134, 'mag', node='mag', bevel=.0006)

# ======================================================================= charging handle + bolt face — bolt
g.pivot('bolt', (-.0215, .1003, .12))
g.pivot('charging_handle', (-.0215, .1003, .12)); g.nest('charging_handle', 'bolt')        # K2: reciprocating handle fixed to the carrier (rides with bolt)
g.box('ch_stem', (-.0262, .1003, .12), (.0058, .0022, .0036), 'steel', node='charging_handle', bevel=.0004)
g.cyl('ch_knob', (-.0305, .1003, .12), (-.0345, .1003, .12), .0054, 'grip', segs=20, node='charging_handle', bevel=.0008, bsegs=3)
g.box('bolt_face', (-.0182, .0935, .053), (.0012, .0074, .022), 'steel', node='bolt', bevel=.0003)
g.cyl('bolt_lug', (-.0195, .0935, .045), (-.0195, .0935, .062), .0022, 'steel', segs=10, node='bolt')

# ======================================================================= flat-top rail + flip-up rear sight (aperture on the sight line)
pic_rail(-.03, .2, TOP - Y, 0)
g.prism('rs_base', fillet([(.006, .1148), (.036, .1148), (.034, .1225), (.008, .1225)], .0012), .0095, 'anodized', bevel=.0005)
for s in (1, -1):
    g.prism('rs_wing', fillet([(.01, .121), (.032, .121), (.029, .1505), (.014, .1505)], [0, 0, .003, .003]), .0012, 'anodized', x=s * .0082, bevel=.0003)
g.lathe('rs_aperture', [(.0195, .0012), (.0195, .0045), (.0215, .0045), (.0215, .0012)], 'parker', segs=20, c=(0, EYE), closed=True, bevel=0)
g.box('rs_stem', (0, .1322, .0205), (.003, .0088, .001), 'parker', bevel=.0002)
g.cyl('rs_knob', (-.0095, .1255, .0205), (-.0135, .1255, .0205), .0042, 'grip', segs=16, bevel=.0004)

# ======================================================================= quad rail handguard + polymer covers + vertical foregrip
QZ0, QZ1, QH = .22, .4, .0235
oct_ = fillet([(-QH, Y - QH), (QH, Y - QH), (QH, Y + QH), (-QH, Y + QH)], .006, 2)
qb = g.loft('quad_body', [(QZ0, oct_), (QZ1, oct_)], 'anodized', bevel=.0007, segs=1)
g.cut_many(qb, [g.box('cut', (s * QH, Y + dy, z), (.003, .0042, .009), 'anodized', rz=45 if dy > 0 else -45)
                for z in (.236, .384) for s in (1, -1) for dy in (.0165, -.0165)])                   # corner vents
for ang in (0, 180):
    pic_rail(QZ0 + .002, QZ1 - .002, QH, ang)
for ang in (90, -90):      # side rails: only the ends show, the middle sits under the polymer covers
    pic_rail(QZ0 + .002, .252, QH, ang)
    pic_rail(.368, QZ1 - .002, QH, ang)
g.lathe('quad_cap', [(QZ1, .021), (QZ1 + .001, .024), (QZ1 + .008, .024), (QZ1 + .011, .0175), (QZ1 + .011, 0)], 'anodized', segs=28, c=(0, Y), bevel=.0005)
g.lathe('barrel_nut', [(.2, .0175), (.201, .0205), (.22, .0205), (.22, .0175)], 'anodized', segs=24, c=(0, Y), bevel=.0004)
for s in (1, -1):
    cv = g.prism('rail_cover', fillet([(.25, Y - .017), (.37, Y - .017), (.37, Y + .017), (.25, Y + .017)], .004), 0, 'polymer',
                 xs=(QH + .0015, .033) if s > 0 else (-.033, -(QH + .0015)), bevel=.0007, segs=1)
    g.cut_many(cv, [g.box('cut', (s * .033, Y + dy, .31), (.0014, .0011, .052), 'polymer') for dy in (-.0095, -.0032, .0032, .0095)])
def circ(r, n=18, z=.265):
    return [(math.cos(2 * PI * k / n) * r, z + math.sin(2 * PI * k / n) * r) for k in range(n)]
g.vloft('foregrip', [(Y - QH - .0048, circ(.0132)), (Y - QH - .0075, circ(.0148)), (.012, circ(.0148)), (.0, circ(.0142)), (-.012, circ(.0148)),
                     (-.028, circ(.0151)), (-.046, circ(.0152)), (-.052, circ(.0145)), (-.0558, circ(.0118)), (-.0562, circ(.008))], 'grip', bevel=0)
g.box('fg_clamp', (0, Y - QH - .0068, .265), (.0128, .0032, .019), 'anodized', bevel=.0006)
g.screw('fg_screw', (-.0128, Y - QH - .0068, .265), (-1, 0, 0), .0024, 'steel')

# ======================================================================= hinge + buffer tube + skeleton stock — stock (folds right)
HP = (-.0245, .075, -.058)
g.pivot('stock', HP)
g.prism('hinge_block', fillet([(-.0475, .052), (-.0465, .052), (-.0465, .1), (-.0475, .1)], 0), .0235, 'parker', bevel=.0006)
for (y0, y1, node) in ((.051, .066, 'body'), (.068, .086, 'stock'), (.088, .101, 'body')):
    g.cyl('hinge_knuckle', (HP[0], y0, HP[2]), (HP[0], y1, HP[2]), .0056, 'parker', segs=18, node=node, bevel=.0005)
g.cyl('hinge_pin', (HP[0], .1005, HP[2]), (HP[0], .1035, HP[2]), .0032, 'steel', segs=14)
g.prism('hinge_rear', fillet([(-.067, .053), (-.049, .053), (-.049, .1), (-.067, .1)], .003), .0235, 'parker', node='stock', bevel=.0007)
g.lathe('castle_nut', [(-.075, .0162), (-.0745, .0178), (-.0665, .0178), (-.066, .0162)], 'parker', segs=24, c=(0, .07), node='stock', bevel=.0004)
g.lathe('buffer_tube', [(-.067, .0145), (-.162, .0145), (-.165, .0132), (-.165, 0)], 'anodized', segs=28, c=(0, .07), node='stock', bevel=.0005)
outer = fillet([(-.145, .093), (-.272, .0955), (-.272, -.0275), (-.255, -.0305), (-.15, .0215), (-.145, .03)], [.004, .006, .004, .01, .006, .004], 3)
stk = g.prism('stockbody', outer, .0175, 'polymer', node='stock', bevel=.0014, segs=2, taper=lambda z, y: 1.0 + min(1, max(0, (-z - .15) / .12)) * .08)
g.cut(stk, g.prism('cut', fillet([(-.207, .0665), (-.254, .0665), (-.254, -.0055), (-.207, .0142)], .006, 3), 0, 'polymer', xs=(-.05, .05)))
g.cut(stk, g.prism('cut', fillet([(-.166, .051), (-.197, .051), (-.197, .0065), (-.166, .0215)], .005, 3), 0, 'polymer', xs=(-.05, .05)))   # front window
g.cut(stk, g.cyl('cut', (0, .07, -.14), (0, .07, -.2), .0149, 'polymer', segs=24))         # tube channel
g.cut_many(stk, [g.box('cut', (s * .0182, .0815, -.21), (.0012, .006, .044), 'polymer') for s in (1, -1)])   # cheek-bar flutes
g.box('adj_lever', (0, .0505, -.172), (.0045, .0052, .016), 'parker', node='stock', bevel=.0005)
g.ring('sling_r', (-.0186, .0, -.262), 'x', .0065, .0013, 'parker', node='stock')
pad = g.prism('buttpad', fillet([(-.2715, .0905), (-.29, .0905), (-.29, -.0415), (-.2715, -.0415)], [0, .006, .006, 0]), .0205, 'rubber',
              node='stock', bevel=.0012, segs=1)
g.cut_many(pad, [g.box('cut', (0, -.025 + i * .02, -.2903), (.03, .0008, .0014), 'rubber') for i in range(6)])

# ======================================================================= sockets (= G.gunModels.k2c1.pt)
g.anchor('mz', (0, .075, .685))
g.anchor('h2', (0, -.005, .265))
g.anchor('eye_rear', (0, EYE, 0))
g.anchor('eye_front', (0, EYE, .5))
g.anchor('mount', (0, .175, .07))
g.anchor('gl', (0, .12, .06))
g.anchor('butt', (0, .024, -.29))

a3_ej(g, (-.0222, .0935, .053), (-.8, .3, -.5))                                   # QUALITY §8: port centre (right), 5.56 ejects right + back (~4 o'clock), slightly up

# ======================================================================= markings + hand polish (QUALITY §3)
for i, (ch, dy, dz) in enumerate((ch, .028 * math.sin(math.radians(a)), .028 * math.cos(math.radians(a))) for ch, a in (('안', 38), ('단', 13), ('점', -13), ('연', -38))):   # selector arc ahead of the lever (left)
    decal(['anodized'], a3_text('k2c1sel%d' % i, [ch], px=64, pad=4), (.0235 + .0001, .061 + dy, .008 + dz), (0, 0, -1), (1, 0, 0), .0062,
          col=(.72, .71, .66), rough=.5, depth=.35, wear=.5, tol=.004)
decal(['anodized'], a3_text('k2ser', ['K2C1  5.56mm', 'No. 2C 104732'], px=64, spacing=1.1), (.0236, .05, .112), (0, 0, -1), (1, 0, 0), .0095,
      col=(.42, .42, .43), rough=.3, metal=.9, depth=.5, wear=.3, tol=.004)
decal(['anodized'], a3_text('k2r', ['CAL 5.56mm'], px=64), (-.0236, .05, .12), (0, 0, 1), (-1, 0, 0), .0042, col=(.42, .42, .43), rough=.3, metal=.9, depth=.5, wear=.3, tol=.004)
decal(['mag'], a3_text('k2mag', ['5.56mm 30'], px=64), (.0115, -.05, .115), (0, 0, -1), (1, 0, 0), .0048, col=(.5, .5, .48), rough=.5, depth=.25, wear=.6, tol=.004)
polish(['grip'], (0, -.03, -.016), .035, .55)
polish(['steel', 'grip'], (-.0325, .1003, .12), .009, 1.0)                      # charging handle knob
polish(['parker', 'anodized'], (-.025, .0505, .0675), .008, .9)                  # mag release
polish(['anodized', 'parker'], (.027, .063, .02), .011, .8)                      # selector lever sweep
polish(['mag'], (0, -.13, .135), .03, .8)                                        # mag floor / bottom edges
polish(['polymer', 'anodized'], (0, .05, .3), .07, .45)                          # handguard where the support hand grips
a3_fix_normals(g)
g.finish()
K.run(g, bake_kw=dict(orm_soften=2), lod=dict(target=1500), turntable_kw=dict(size=640),
      before_turntable=lambda: a3_closeup(g, 'cu', (.02, .06, .07), (.21, .11, .24), lens=50))      # k2c1_lod1: one static mesh in the rest pose (NPCs / props beyond the detail range)
