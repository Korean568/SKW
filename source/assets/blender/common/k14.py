# k14.py — K14 bolt-action sniper rifle (7.62x51): ribbed suppressor, fluted heavy barrel, octagonal M-LOK forend, round
# action on a polymer chassis, thumbhole stock with cheek riser, integral long-range scope, folding bipod.
# games: skw
# budget: 26000 0.66
# maps: 2k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k14.pt (source/mod_guns.js "R.k14 = D(", checked by check.js through k14.anchors.json).
# Reference (mod_guns.js R.k14 / arms.md §2.5): bore y .07, suppressor z .74–.95 r .0225, fluted barrel z .2–.74, forend
# z .205–.435, top rail z -.03..+.43 (top y .109), scope axis y .137 (eyepiece z -.106, objective z .272), bolt handle on
# the right at z .03, bipod hinge (0,.035,.38) with the legs folded forward under the forend, thumbhole stock to z -.396.
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt      bolt body + shroud + handle, pivot on the bore (0,.07,.03): lift = rotate about local +Z (-1.05 rad), cycle = -Z .08
#   bipod     yoke + pin + knob, hinge (0,.035,.38): unfold = rotate about local X (+1.4 rad swings the legs down)
#   bipod_l / bipod_r   legs, nested under bipod, pivots x +-.013: splay = rotate about local Z
#   mag       5-round box magazine, drops along -Y · trigger  rotates about X through (0,.022,.018)
#   mag_release  paddle ahead of the trigger guard, pivot (0,.033,.0415), rocks about X (forward = release)
#   safety    two-position rocker on the right tang behind the bolt handle, pivot (-.0175,.072,-.036), about X (fire = forward)
# Empty pt_ej (QUALITY §8): ejection-port centre, local +Z = ejection direction (case leaves on the bolt cycle).
# Ported from the scratch asset pass ($S/assets/guns/src/k14.py, lib_gun API) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import bmesh
from mathutils import Vector
import skw3 as K
from skw3 import fillet, g2b, PI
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

g = K.Kit('k14', detail=.9)                                          # sizegate A3 3.0 MiB: 10 % fewer round segments, sub-0.7 mm bevels single-chamfer
# finishes (QUALITY §3 layers on the lib presets): oil / carbon streaks, faded anodising, hand polish, scuffed polymer
g.define('parker', 'parker', hue=.5, fade=(1.12, 1.1, 1.06), streak=.5, streak_c=(.03, .028, .024), smudge=.8, bleach=.3)
g.define('anodized', 'anodized', hue=.6, fade=(1.25, 1.22, 1.2), streak=.35, smudge=.9, bleach=.35)
g.define('grip', 'grip', hue=.3, smudge=.9, bleach=.3, streak=.2)
g.define('polymer', 'polymer', hue=.4, smudge=.8, bleach=.35, streak=.3)
g.define('mag', 'mag', hue=.5, smudge=.7, bleach=.3, streak=.3)
g.define('steel', 'steel', hue=.3, smudge=1.0, streak=.2)
g.define('blued', 'blued', hue=.4, smudge=1.0, streak=.3, bleach=.2)
g.define('rubber', 'rubber', hue=.2, bleach=.4, streak=.2)
g.define('scope', 'scope', hue=.3, smudge=.9, bleach=.3, streak=.2)
g.define('paint_blk', 'paint_blk', hue=.5, smudge=.6, bleach=.4, streak=.5, streak_c=(.06, .05, .04))
BY = .07      # bore axis
SY = .137     # scope axis


# ----------------------------------------------------------------------- helpers (lathe on any axis, superellipse lofts)
def lathe2(name, prof, mat, c=(0, 0), axis=None, segs=24, node='body', bevel=.0006, bsegs=1, rfn=None, loop=False, phase=None):
    """revolve prof [(t, r)] about an axis through (c.x, c.y) along +Z, or along axis=(a, b) (t measured from a).
    r == 0 -> pole; loop=True joins the last ring to the first (hollow tubes: outer then inner radii); rfn(th, t, r) -> r."""
    if axis is None: A, W = Vector((c[0], c[1], 0)), Vector((0, 0, 1))
    else: A = Vector(axis[0]); W = (Vector(axis[1]) - A).normalized()
    up = Vector((0, 1, 0)) if abs(W.y) < .9 else Vector((1, 0, 0))
    U = up.cross(W).normalized(); V = W.cross(U)
    n = g._segs(segs, rfn is None)
    ph = PI / n if phase is None else phase
    bm = bmesh.new(); R = []
    for (t, r) in prof:
        if r <= 1e-7: R.append([bm.verts.new(g2b(A + W * t))]); continue
        ring = []
        for i in range(n):
            th = ph + 2 * PI * i / n
            rr = rfn(th, t, r) if rfn else r
            ring.append(bm.verts.new(g2b(A + U * (rr * math.cos(th)) + V * (rr * math.sin(th)) + W * t)))
        R.append(ring)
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

def sp(u, e): return math.copysign(abs(u) ** e, u)
def se_vloft(name, rows, mat, n=16, ex=.35, node='body', bevel=.0006):
    """vertical loft of superellipse sections: rows = [(y, halfW_x, halfD_z, xOff, zOff)]"""
    out = []
    for (y, hw, hd, xo, zo) in rows:
        out.append((y, [(xo + hw * sp(math.cos(2 * PI * i / n + PI / n), ex), zo + hd * sp(math.sin(2 * PI * i / n + PI / n), ex)) for i in range(n)]))
    return g.vloft(name, out, mat, node=node, bevel=bevel, segs=1)

def se_zloft(name, rows, mat, n=16, ex=.35, node='body', bevel=.0006):
    """loft along Z of superellipse sections: rows = [(z, halfW, halfH, yC, xOff)]"""
    out = []
    for (z, hw, hh, yc, xo) in rows:
        out.append((z, [(xo + hw * sp(math.cos(2 * PI * i / n + PI / n), ex), yc + hh * sp(math.sin(2 * PI * i / n + PI / n), ex)) for i in range(n)]))
    return g.loft(name, out, mat, node=node, bevel=bevel, segs=1)

def rbox(name, c, size, mat, r=0.0, node='body', bevel=.0006, segs=1):
    """box from full sizes; r rounds the corners of its side (zy) profile"""
    x, y, z = c; sx, sy, sz = size
    if r <= 0: return g.box(name, c, (sx / 2, sy / 2, sz / 2), mat, node=node, bevel=bevel, segs=segs)
    pr = fillet([(z - sz / 2, y - sy / 2), (z + sz / 2, y - sy / 2), (z + sz / 2, y + sy / 2), (z - sz / 2, y + sy / 2)], r, 2)
    return g.prism(name, pr, 0, mat, xs=(x - sx / 2, x + sx / 2), node=node, bevel=bevel, segs=segs)

def knurl(k, a): return lambda th, t, r: r * (1 - a * abs(math.sin(k * th)))

def rail(name, z0, z1, y0, mat='anodized', hw=.0106):
    """MIL-STD-1913 rail from y0 (bottom) to y0+.012, cross slots every 10 mm"""
    pr = [(-.0085, y0), (.0085, y0), (.0085, y0 + .0035), (hw, y0 + .0062), (hw, y0 + .0072), (.0082, y0 + .0088), (.0078, y0 + .0088),
          (.0078, y0 + .011), (.0068, y0 + .012), (-.0068, y0 + .012), (-.0078, y0 + .011), (-.0078, y0 + .0088), (-.0082, y0 + .0088),
          (-hw, y0 + .0072), (-hw, y0 + .0062), (-.0085, y0 + .0035)]
    rl = g.loft(name, [(z0, pr), (z1, pr)], mat, bevel=0, segs=1)
    cuts, z = [], z0 + .0074
    while z < z1 - .004:
        cuts.append(g.box('cut', (0, y0 + .0124, z), (.012, .0028, .0026), mat)); z += .01
    g.cut_many(rl, cuts)
    return rl


g.define('webbing', 'canvas', c=(.045, .05, .035))

# ======================================================================= barrel group
# suppressor: mount collar, ribbed body, front cap with bore
spf = [(.732, .0125), (.736, .0175), (.745, .0175), (.748, .021), (.752, .0225)]
z = .77
while z < .925:
    spf += [(z, .0225), (z + .002, .0213), (z + .005, .0213), (z + .007, .0225)]; z += .022
spf += [(.944, .0225), (.95, .019), (.95, .0055), (.94, .0042), (.90, .0042), (.90, 0)]
lathe2('suppressor', spf, 'paint_blk', c=(0, BY), segs=28, bevel=.0005)
lathe2('supp_wrench', [(.752, .0232), (.762, .0232)], 'parker', c=(0, BY), segs=8, phase=0., bevel=.0004)        # wrench flats
fl = lambda th, t, r: r * (1 - .13 * max(0., math.cos(6 * th)) ** 8) if .2545 < t < .6955 else r                      # 6 flutes
lathe2('barrel', [(.198, .0125), (.21, .012), (.25, .01205), (.255, .01205), (.695, .01085), (.70, .0108), (.734, .0105)], 'blued', c=(0, BY),
       segs=36, rfn=fl, bevel=0)
# octagonal free-float forend with M-LOK slots and a front sling cup
oct_r = .0275 / math.cos(PI / 8)
fe = lathe2('forend', [(.203, .021), (.207, oct_r * .93), (.21, oct_r), (.43, oct_r), (.433, oct_r * .93), (.437, .02), (.437, .0132), (.203, .0132)],
            'anodized', c=(0, BY), segs=8, phase=PI / 8, loop=True, bevel=.0009)
mlok = []
for s in (1, -1):
    for k in range(4):
        mlok.append(rbox('cut', (s * .0275, BY, .235 + k * .05), (.008, .007, .032), 'anodized', r=.0034))
for k in range(3):
    mlok.append(g.prism('cut', fillet([(.229 + k * .06, BY - .0315), (.261 + k * .06, BY - .0315), (.261 + k * .06, BY - .0235), (.229 + k * .06, BY - .0235)], .0034, 2),
                        0, 'anodized', xs=(-.0035, .0035)))
g.cut_many(fe, mlok)
lathe2('qd_cup', [(0, 0), (0, .0062), (.006, .0062), (.006, 0)], 'parker', axis=((.026, BY - .008, .41), (.032, BY - .008, .41)), segs=16)
lathe2('nut', [(.188, .0185), (.205, .0185)], 'parker', c=(0, BY), segs=12, phase=0., bevel=.0005)

# ======================================================================= receiver (round action), ejection port, rail
rc = lathe2('receiver', [(-.026, .0185), (-.022, .0225), (.19, .0225), (.192, .02), (.192, .0), (-.026, 0)], 'blued', c=(0, BY), segs=32, bevel=.0005)
g.cut(rc, rbox('cut', (-.018, BY + .006, .068), (.016, .02, .06), 'blued', r=.004))
g.box('port_shadow', (-.0105, BY + .004, .068), (.0012, .0085, .028), 'blackened', bevel=0)
rbox('lug', (0, BY - .021, .18), (.03, .008, .012), 'parker', r=.002)
rail('rail', -.03, .43, .097)

# ======================================================================= bolt: body in the port + handle + oversize knob + shroud
g.pivot('bolt', (0, BY, .03))
lathe2('bolt_body', [(-.03, .0095), (.12, .0095), (.122, .008)], 'steel', c=(0, BY), segs=20, node='bolt', bevel=0)
lathe2('bolt_shroud', [(-.05, 0), (-.05, .012), (-.046, .0155), (-.03, .0155), (-.026, .014), (-.026, 0)], 'blued', c=(0, BY), segs=24, node='bolt')
lathe2('cock_ind', [(0, .0032), (.006, .0032), (.007, .0025), (.007, 0)], 'red', axis=((0, BY, -.05), (0, BY, -.057)), segs=10, node='bolt', bevel=0)
g.cyl('bolt_handle', (-.006, BY + .002, .03), (-.05, .057, .03), .0045, 'blued', segs=12, r1=.0038, node='bolt')
lathe2('bolt_knob', [(0, .004), (.002, .0075), (.006, .0095), (.016, .0095), (.02, .0075), (.022, 0)], 'parker', axis=((-.048, .058, .03), (-.068, .047, .03)),
       segs=20, node='bolt', rfn=lambda th, t, r: r * (1 - .06 * (abs(math.sin(8 * th)) ** 2)), bevel=0)

# ======================================================================= 5-round magazine, trigger, guard, chassis
g.pivot('mag', (0, .045, .065))
se_vloft('mag', [(.046, .0125, .0235, 0, .066), (-.055, .0125, .0235, 0, .068), (-.058, .0135, .025, 0, .068), (-.064, .0115, .022, 0, .068)], 'mag',
         n=16, ex=.25, node='mag')
rbox('mag_rib', (.0128, -.005, .068), (.0012, .08, .006), 'mag', r=.0005, node='mag', bevel=0)
rbox('mag_rib2', (-.0128, -.005, .068), (.0012, .08, .006), 'mag', r=.0005, node='mag', bevel=0)
g.screw('mag_base', (0, -.064, .068), (0, -1, 0), .0035, 'steel', node='mag')
g.pivot('trigger', (0, .022, .018))
g.prism('trigger', fillet([(.0205, .031), (.0255, .016), (.0225, .0), (.014, -.0085), (.0095, -.0065), (.016, .0005), (.0185, .016), (.016, .031)],
                          [0, .004, .004, .002, .002, .004, .004, 0], 3), .0026, 'steel', node='trigger', bevel=.0004)
g.tube('guard', [(0, .032, .037), (0, .004, .038), (0, -.009, .03), (0, -.011, .0), (0, -.006, -.012), (0, .02, -.018)], .0034, 'anodized', res=6, smooth_path=True)
g.pivot('mag_release', (0, .033, .0415))                                                   # paddle between guard and mag: rocks about X (pushed forward = mag free)
g.prism('mag_release', fillet([(.039, .034), (.0435, .034), (.0432, .016), (.0418, .0125), (.0392, .0135), (.0395, .03)], [0, 0, .0015, .0012, .0012, 0], 2),
        .0055, 'steel', node='mag_release', bevel=.0004)
g.pivot('safety', (-.0175, .072, -.036))                                                   # two-position rocker safety (right tang, behind the bolt handle): about X
g.prism('safety', fillet([(-.044, .0705), (-.028, .0705), (-.026, .0745), (-.03, .079), (-.042, .079), (-.046, .0745)], .0012, 2), 0, 'steel',
        xs=(-.0215, -.0185), node='safety', bevel=.0004)
for i in range(4):
    g.box('safety_knurl', (-.0218, .0792, -.041 + i * .003), (.0016, .0004, .0006), 'steel', node='safety', bevel=0)
g.cyl('safety_pin', (-.0175, .072, -.036), (-.0222, .072, -.036), .0016, 'steel', segs=8, node='safety')
g.prism('chassis', fillet([(.205, .041), (.205, .060), (-.024, .060), (-.024, .03), (-.005, .028), (.042, .028), (.042, .035), (.094, .035), (.12, .04)],
                          [.002, .003, .004, .006, .006, .002, .002, .003, .003], 3), .0205, 'polymer', bevel=.002, segs=2)

# ======================================================================= thumbhole stock + grip + cheek riser + butt pad + monopod
C = [(-.012, .061), (-.036, .089), (-.30, .092), (-.372, .095), (-.374, -.097), (-.34, -.103), (-.11, -.104), (-.05, -.113), (-.04, -.094),
     (-.08, -.077), (-.27, -.071), (-.302, -.048), (-.298, .022), (-.268, .047), (-.075, .046), (-.042, .036), (-.03, .045)]
rad = [.004, .025, .03, .008, .004, .008, .03, .01, .008, .02, .025, .02, .02, .025, .02, .006, .004]
st = g.prism('stock', fillet(C, rad, 4), .0205, 'polymer', bevel=.003, segs=2)
g.cut_many(st, [g.prism('cut', fillet([(-.318, -.068), (-.358, -.074), (-.358, .072), (-.318, .066)], .008, 3), 0, 'polymer',
                        xs=(.0185, .03) if s > 0 else (-.03, -.0185)) for s in (1, -1)])                        # lightening recesses
se_vloft('grip', [(.045, .0135, .021, 0, -.004), (.02, .0145, .024, 0, -.011), (-.01, .0155, .026, 0, -.018), (-.04, .016, .027, 0, -.024),
                  (-.07, .0158, .026, 0, -.030), (-.095, .0148, .024, 0, -.034), (-.106, .0132, .022, 0, -.036), (-.110, .012, .019, 0, -.036)],
         'grip', n=20, ex=.45, bevel=0)
g.prism('cheek', fillet([(-.125, .096), (-.262, .096), (-.262, .108), (-.25, .113), (-.135, .113), (-.125, .107)], .004, 3), .016, 'polymer', bevel=.0025, segs=2)
for zc in (-.15, -.235):
    g.cyl('cpost', (0, .088, zc), (0, .097, zc), .0042, 'steel', segs=12)
lathe2('cknob', [(0, 0), (0, .0065), (.008, .0065), (.009, 0)], 'parker', axis=((-.021, .085, -.19), (-.031, .085, -.19)), segs=16, rfn=knurl(6, .1))
g.prism('spacer', fillet([(-.372, .094), (-.38, .094), (-.38, -.097), (-.372, -.097)], .003, 2), .0215, 'anodized', bevel=.0008)
g.prism('buttpad', fillet([(-.38, .094), (-.392, .093), (-.396, .07), (-.396, -.075), (-.392, -.098), (-.38, -.099)], .006, 3), .023, 'rubber', bevel=.003, segs=2)
lathe2('monopod', [(0, .008), (.022, .008), (.024, .0065), (.026, 0)], 'parker', axis=((0, -.094, -.30), (0, -.12, -.30)), segs=16)
lathe2('mono_ring', [(0, .0105), (.007, .0105)], 'rubber', axis=((0, -.098, -.30), (0, -.105, -.30)), segs=16, rfn=knurl(9, .08), bevel=0)
lathe2('qd_rear', [(0, 0), (0, .0062), (.005, .0062), (.005, 0)], 'parker', axis=((.0205, -.08, -.33), (.0255, -.08, -.33)), segs=16)

# ======================================================================= scope: tube, bells, lenses, turrets, rings
sc = [(-.106, .0175), (-.104, .0205), (-.098, .0225), (-.072, .0225), (-.07, .0215), (-.06, .0215), (-.058, .0225), (-.042, .0225), (-.035, .0175), (-.03, .015),
      (.152, .015), (.17, .0235), (.18, .0265), (.262, .0275), (.27, .028), (.272, .0255), (.272, .023), (.266, .0225), (.266, .0)]
lathe2('scope', sc, 'scope', c=(0, SY), segs=40, bevel=.0005)
lathe2('lens_f', [(.2662, .0), (.2662, .0226)], 'lens', c=(0, SY), segs=40, bevel=0)
lathe2('eyepiece', [(-.1062, .0), (-.1062, .0176), (-.102, .0182), (-.102, .0)], 'lens', c=(0, SY), segs=32, bevel=0)
lathe2('mag_ring', [(-.068, .0225), (-.066, .0236), (-.050, .0236), (-.048, .0225)], 'rubber', c=(0, SY), segs=40, rfn=knurl(14, .025), bevel=0)
lathe2('eyecup', [(-.098, .0226), (-.096, .0234), (-.082, .0234), (-.08, .0226)], 'rubber', c=(0, SY), segs=40, bevel=0)
se_zloft('saddle', [(.04, .012, .012, SY, 0), (.046, .0185, .0185, SY, 0), (.094, .0185, .0185, SY, 0), (.1, .012, .012, SY, 0)], 'scope', n=24, ex=.3)
lathe2('t_elev_base', [(0, .0095), (.004, .0095)], 'scope', axis=((0, SY + .017, .07), (0, SY + .021, .07)), segs=24)
lathe2('t_elev', [(0, .011), (.009, .011), (.0095, .0105), (.0095, 0)], 'scope', axis=((0, SY + .021, .07), (0, SY + .0305, .07)), segs=32, rfn=knurl(16, .045))
lathe2('t_wind_base', [(0, .0095), (.004, .0095)], 'scope', axis=((-.017, SY, .07), (-.021, SY, .07)), segs=24)
lathe2('t_wind', [(0, .0105), (.008, .0105), (.009, .0095), (.009, 0)], 'scope', axis=((-.021, SY, .07), (-.03, SY, .07)), segs=32, rfn=knurl(16, .045))
lathe2('t_par', [(0, .0085), (.009, .0085), (.0095, .0075), (.0095, 0)], 'scope', axis=((.017, SY, .07), (.0265, SY, .07)), segs=24, rfn=knurl(16, .045))
for k in range(12):      # elevation index marks (white)
    a = 2 * PI * k / 12
    g.box('emk', (.0108 * math.sin(a), SY + .0282, .07 + .0108 * math.cos(a)), (.0004, .0013, .0004), 'paint_wht', bevel=0)
g.box('wmk', (-.0262, SY + .0105, .07), (.003, .0003, .0004), 'paint_wht', bevel=0)
for zr in (.02, .12):
    lathe2('ring', [(zr - .008, .0152), (zr - .008, .0172), (zr - .006, .0186), (zr + .006, .0186), (zr + .008, .0172), (zr + .008, .0152)],
           'scope', c=(0, SY), segs=32, loop=True, bevel=.0004)
    g.loft('rbase', [(zr - .008, fillet([(-.012, .109), (.012, .109), (.0095, .128), (-.0095, .128)], .002, 2)),
                     (zr + .008, fillet([(-.012, .109), (.012, .109), (.0095, .128), (-.0095, .128)], .002, 2))], 'scope', bevel=.0006, segs=1)
    rbox('rclamp', (.0135, .106, zr), (.006, .012, .014), 'scope', r=.002)
    g.screw('rcs', (.0165, .106, zr), (1, 0, 0), .0032, 'steel', h=.0016)
    for s in (1, -1):
        g.screw('rtop', (s * .012, SY + .0168, zr), (s * .55, 1, 0), .0022, 'steel')

# ======================================================================= bipod (folded under the forend)
g.pivot('bipod', (0, .035, .38))
rbox('bip_mount', (0, .036, .38), (.026, .016, .022), 'parker', r=.003)
rbox('bip_yoke', (0, .033, .38), (.036, .01, .016), 'parker', r=.003, node='bipod')
g.cyl('bip_pin', (-.02, .033, .38), (.02, .033, .38), .0035, 'steel', segs=12, node='bipod')
lathe2('bip_knob', [(0, 0), (0, .006), (.007, .006), (.008, 0)], 'parker', axis=((0, .028, .385), (0, .018, .385)), segs=14, node='bipod', rfn=knurl(5, .1))
for s, pn in ((1, 'bipod_l'), (-1, 'bipod_r')):
    x = s * .013
    g.pivot(pn, (x, .035, .38)); g.nest(pn, 'bipod')
    g.cyl('leg_up', (x, .033, .388), (x, .031, .505), .0062, 'parker', segs=14, node=pn)
    g.cyl('leg_lo', (x, .031, .49), (x, .030, .578), .0046, 'steel', segs=12, node=pn)
    lathe2('foot', [(0, 0), (0, .0062), (.006, .0065), (.009, .004), (.009, 0)], 'rubber', axis=((x, .030, .576), (x, .030, .585)), segs=14, node=pn)
    lathe2('leg_col', [(0, .0072), (.008, .0072)], 'parker', axis=((x, .031, .49), (x, .031, .498)), segs=14, node=pn)

# ======================================================================= sockets (= G.gunModels.k14.pt)
g.anchor('mz', (0, BY, .95))
g.anchor('h2', (0, -.01, .3))
g.anchor('eye_rear', (0, SY, -.1))
g.anchor('eye_front', (0, SY, .27))
g.anchor('gl', (0, .17, .05))
g.anchor('bip', (0, .035, .38))
g.anchor('butt', (0, 0, -.38))

a3_ej(g, (-.019, BY + .012, .068), (-.85, .45, -.2))                               # QUALITY §8: port centre on the receiver skin; bolt cycle throws the case right + up

# ======================================================================= markings + hand polish (QUALITY §3)
decal(['blued'], a3_text('k14ser', ['K14  7.62x51mm', 'No. 14-000527'], px=64, spacing=1.1), (.0226, BY + .006, .13), (0, 0, -1), (1, 0, 0), .0085,
      col=(.45, .45, .46), rough=.28, metal=1.0, depth=.5, wear=.3, tol=.0035)
decal(['scope'], a3_text('k14sc', ['4-14x44  MIL'], px=64), (.0151, SY, .118), (0, 0, -1), (1, 0, 0), .0034, col=(.75, .75, .7), rough=.45, metal=0.0, wear=.3, tol=.0025)
decal(['polymer'], a3_text('k14st', ['7.62'], px=64), (.0206, .047, .16), (0, 0, -1), (1, 0, 0), .0045, col=None, rough=.5, emboss=.4, wear=0, tol=.003)
polish(['parker'], (-.058, .052, .03), .012, 1.0)                                # bolt knob
polish(['grip'], (0, -.04, -.02), .04, .55)
polish(['polymer'], (0, .113, -.19), .05, .5)                                    # cheek riser (cheek weld)
polish(['scope'], (0, SY + .03, .07), .012, .8)                                  # elevation turret
polish(['scope'], (-.026, SY, .07), .011, .8)                                    # windage turret
polish(['anodized'], (0, BY - .03, .32), .07, .5)                                # forend underside
a3_fix_normals(g)
g.finish()
K.run(g, bake_kw=dict(orm_soften=2), lod=dict(target=1600), turntable_kw=dict(size=640),
      before_turntable=lambda: a3_closeup(g, 'cu', (.0, .1, .06), (.2, .2, .22), lens=45))      # k14_lod1: one static mesh in the rest pose
