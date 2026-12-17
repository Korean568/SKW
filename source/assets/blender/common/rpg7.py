# rpg7.py — RPG-7V launcher with the PGO-7 optic (left), wooden heat shield and grips, iron sights. Launcher only: the PG-7V
# rocket is its own asset common/rpg7r (check.js wants pt_mz at the +Z front of the bbox, which a loaded rocket would break).
# games: skw
# budget: 22000 0.55
# maps: 1k
# Frame (bone 17, arms.md §8.4): origin = right-fist centre on the trigger grip, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.rpg7.pt (source/mod_guns.js "R.rpg7 = D(", checked by check.js through rpg7.anchors.json).
# Reference (mod_guns.js R.rpg7 / arms.md §2.5): tube axis y .085, z -.74 (venturi) .. +.21 (muzzle); wooden heat shield
# z -.569..-.226 r .0385; rear grip at z -.15 (h2); PGO-7 on the LEFT (x .06, axis y .165, eyecup to z -.205 = pt_opt).
# Nodes:
#   rocket    EMPTY (no mesh) at the muzzle (0,.085,.21) = pt_rkt: P11 parents a clone of common/rpg7r here while loaded
#             (rpg7r origin = rocket base, +Z nose; hide its 'fins' node while it sits in the tube)
#   trigger   rotates about X through (0,.022,.03)
#   hammer    external hammer, spur out of the FCG rear, pin (0,.05,-.035): authored DOWN (fired); cock = rotate about X
#   safety    cross-bolt through the FCG at (0,.045,-.012): slides along X (red band shows on the fire side)
# No pt_ej (the RPG-7 ejects nothing, QUALITY §8).
# Ported from the scratch asset pass ($S/assets/guns/src/rpg7.py, lib_gun API) onto lib/skw3.py.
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

g = K.Kit('rpg7')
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
TY = .085     # tube axis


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

def rbox(name, c, size, mat, r=0.0, node='body', bevel=.0006, segs=1):
    """box from full sizes; r rounds the corners of its side (zy) profile"""
    x, y, z = c; sx, sy, sz = size
    if r <= 0: return g.box(name, c, (sx / 2, sy / 2, sz / 2), mat, node=node, bevel=bevel, segs=segs)
    pr = fillet([(z - sz / 2, y - sy / 2), (z + sz / 2, y - sy / 2), (z + sz / 2, y + sy / 2), (z - sz / 2, y + sy / 2)], r, 2)
    return g.prism(name, pr, 0, mat, xs=(x - sx / 2, x + sx / 2), node=node, bevel=bevel, segs=segs)

def knurl(k, a): return lambda th, t, r: r * (1 - a * abs(math.sin(k * th)))


g.define('tube_green', 'painted_steel', c=(.045, .052, .036), r=.52, wa=.8, g=.8, hue=.8, patch=.5, bleach=.5, streak=.6, smudge=.6, chips=.6, chip_c=(.05, .045, .04))   # enamel over steel, chipped
g.define('wood', 'wood', c=(.12, .045, .02), wc=(.2, .09, .04), hue=.7, fade=(1.2, 1.1, .9), smudge=.5, bleach=.5, streak=.3)   # varnished birch, sun-darkened
g.define('webbing', 'canvas', c=(.05, .055, .036))

# ======================================================================= launch tube with the rear venturi bell and muzzle ring
tp = [(-.74, .0395), (-.74, .045), (-.737, .047), (-.728, .0465), (-.72, .042), (-.69, .035), (-.66, .031), (-.62, .0285), (-.6, .028), (-.585, .028),
      (-.58, .027), (.198, .026), (.2, .028), (.21, .028), (.21, .0215), (.17, .0205), (-.70, .0205), (-.735, .0375)]
lathe2('tube', tp, 'tube_green', c=(0, TY), segs=40, loop=True, bevel=.0005)
lathe2('venturi_rim', [(-.7412, .0442), (-.7412, .0476), (-.7335, .0476), (-.7335, .0442)], 'steel', c=(0, TY), segs=40, loop=True, bevel=.0003)
for zb in (-.598, -.205):
    lathe2('band', [(zb, .028), (zb, .0292), (zb + .009, .0292), (zb + .009, .028)], 'parker', c=(0, TY), segs=40, loop=True, bevel=.0003)

# ======================================================================= wooden heat shield (two halves) + steel clamp bands
hs = [(-.569, .029), (-.566, .036), (-.546, .0385), (-.456, .0375), (-.437, .0372), (-.437, .0355), (-.423, .0355), (-.423, .0372), (-.336, .0368),
      (-.246, .0375), (-.231, .036), (-.226, .029)]
sh = lathe2('heatshield', hs, 'wood', c=(0, TY), segs=40, bevel=.0008)
g.cut_many(sh, [g.box('cut', (s * .039, TY, -.4), (.003, .0008, .18), 'wood') for s in (1, -1)])     # seam between the two halves
for z0, z1 in ((-.574, -.562), (-.437, -.423), (-.232, -.22)):
    lathe2('hsband', [(z0, .0362), (z0 + .001, .0395), (z1 - .001, .0395), (z1, .0362)], 'parker', c=(0, TY), segs=40, bevel=.0003)
    rbox('hsclamp', (-.036, TY - .022, (z0 + z1) / 2), (.008, .012, z1 - z0 + .004), 'parker', r=.002)
    g.screw('hscs', (-.040, TY - .022, (z0 + z1) / 2), (-1, 0, 0), .0022, 'steel')

# ======================================================================= fire-control group, trigger grip (right fist at the origin), rear grip (h2)
g.prism('fcg', fillet([(-.045, .029), (.05, .029), (.058, .045), (.05, .064), (-.04, .064), (-.05, .05)], .004, 3), .0125, 'parker', bevel=.0008)
for zs in (-.03, .035):
    g.screw('fcs', (-.0125, .055, zs), (-1, 0, 0), .0022, 'steel')
g.pivot('safety', (0, .045, -.012))                                                        # cross-bolt safety through the FCG: slides along X (pushed right = safe)
lathe2('safety', [(0, .004), (.004, .004), (.005, 0)], 'steel', axis=((-.0125, .045, -.012), (-.018, .045, -.012)), segs=12, bevel=0, node='safety')
lathe2('safety_l', [(0, .004), (.004, .004), (.005, 0)], 'steel', axis=((.0125, .045, -.012), (.018, .045, -.012)), segs=12, bevel=0, node='safety')
g.pivot('hammer', (0, .05, -.035))                                                         # external hammer: spur out of the FCG rear under the tube; cock = rotate about X (spur down/back)
g.prism('hammer', fillet([(-.03, .046), (-.045, .0435), (-.057, .046), (-.0665, .0505), (-.0655, .0555), (-.053, .0565), (-.04, .0562), (-.03, .054)],
                         [.002, .003, .003, .002, .002, .003, .003, .002], 2), .0045, 'parker', node='hammer', bevel=.0005)
for i in range(3):
    g.box('hammer_serr', (0, .0485 + i * .0025, -.0665 + .0004 * i), (.0042, .0006, .0006), 'parker', node='hammer', bevel=0)
g.cyl('hammer_pin', (-.0128, .05, -.035), (.0128, .05, -.035), .0022, 'steel', segs=10)
for zc in (-.04, .045):
    lathe2('tclamp', [(zc - .006, .0262), (zc - .006, .0285), (zc + .006, .0285), (zc + .006, .0262)], 'parker', c=(0, TY), segs=40, loop=True, bevel=.0003)
fg = [(.045, .016, .021, 0, .004), (.03, .0155, .022, 0, .002), (.0, .016, .022, 0, -.002), (-.03, .0162, .0225, 0, -.004), (-.06, .016, .022, 0, -.004),
      (-.09, .0155, .0215, 0, -.005), (-.108, .0148, .021, 0, -.006), (-.116, .0125, .0175, 0, -.006)]
se_vloft('grip_front', fg, 'wood', n=20, ex=.6, bevel=0)
se_vloft('grip_rear', [(r[0] + .01, r[1], r[2], 0, r[4] - .15) for r in fg[1:]], 'wood', n=20, ex=.6, bevel=0)
g.prism('rear_block', fillet([(-.175, .052), (-.125, .052), (-.125, .064), (-.175, .064)], .003, 2), .012, 'parker', bevel=.0006)
for zc, yb in ((.0, -.116), (-.15, -.106)):
    lathe2('gcap', [(0, .0), (0, .012), (.004, .0135), (.006, .012), (.006, 0)], 'parker', axis=((0, yb + .004, zc - .006), (0, yb - .002, zc - .006)), segs=16)
g.pivot('trigger', (0, .022, .03))
g.prism('trigger', fillet([(.0245, .028), (.0285, .012), (.0245, -.001), (.016, -.0085), (.0115, -.0055), (.019, .0005), (.0225, .012), (.019, .028)],
                          [0, .004, .004, .002, .002, .004, .004, 0], 3), .0028, 'steel', node='trigger', bevel=.0004)
g.tube('guard', [(0, .03, .062), (0, .006, .064), (0, -.006, .05), (0, -.008, .02), (0, .005, .008)], .0032, 'parker', res=6, smooth_path=True)

# ======================================================================= iron sights: folding front post (z .18) + rear leaf (z .02)
g.prism('fsight_base', fillet([(.165, .112), (.195, .112), (.192, .121), (.168, .121)], .002, 2), .009, 'parker', bevel=.0005)
g.prism('fsight', fillet([(.176, .118), (.186, .118), (.184, .15), (.178, .15)], .0012, 2), .0028, 'parker', bevel=.0004)
g.cyl('fs_pin', (-.01, .116, .18), (.01, .116, .18), .0028, 'steel', segs=10)
g.prism('rsight', fillet([(.008, .11), (.038, .11), (.036, .124), (.012, .135), (.008, .132)], .002, 2), .008, 'parker', bevel=.0005)
g.box('rnotch', (0, .133, .012), (.004, .002, .0015), 'parker', bevel=.0003)

# ======================================================================= PGO-7 optic on the LEFT (+X) + side mount
ox, oy = .06, .165
rbox('mount_rail', (.031, .094, -.12), (.012, .016, .08), 'parker', r=.003)
g.prism('bracket', fillet([(-.15, .086), (-.09, .086), (-.09, .154), (-.15, .154)], .004, 2), 0, 'parker', xs=(ox - .029, ox - .015), bevel=.0007)
lathe2('pgo_body', [(-.172, .0145), (-.17, .0165), (-.166, .0195), (-.078, .0195), (-.075, .0205), (-.07, .0225), (-.046, .0225), (-.043, .019), (-.043, .0)],
       'paint_blk', c=(ox, oy), segs=36, bevel=.0005)
lathe2('pgo_lens', [(-.0428, 0), (-.0428, .0162)], 'lens', c=(ox, oy), segs=32, bevel=0)
lathe2('eyecup', [(-.205, .0), (-.205, .0155), (-.204, .0205), (-.2, .0215), (-.19, .019), (-.178, .016), (-.17, .015), (-.17, 0)], 'rubber', c=(ox, oy), segs=32, bevel=0)
lathe2('elev_knob', [(0, 0), (0, .0078), (.012, .0078), (.014, .0068), (.014, 0)], 'paint_blk', axis=((ox, oy + .016, -.12), (ox, oy + .03, -.12)), segs=20,
       rfn=knurl(10, .07))
lathe2('side_knob', [(0, 0), (0, .007), (.009, .007), (.01, 0)], 'paint_blk', axis=((ox + .018, oy, -.105), (ox + .028, oy, -.105)), segs=18, rfn=knurl(9, .07))
lathe2('lamp_cap', [(0, 0), (0, .0055), (.009, .0055), (.01, 0)], 'paint_blk', axis=((ox, oy - .018, -.13), (ox, oy - .028, -.13)), segs=16)
for zs in (-.14, -.1):
    g.screw('brs', (ox - .0145, .11, zs), (1, 0, 0), .0025, 'steel')
lathe2('clamp_lever', [(0, .0045), (.03, .0035), (.032, 0)], 'parker', axis=((.037, .094, -.1), (.055, .07, -.1)), segs=10)

# ======================================================================= sling (left side) with swivels
def sling_path(n=40):
    P = [Vector(p) for p in [(.033, .07, -.42), (.042, -.02, -.36), (.044, -.075, -.22), (.042, -.07, -.05), (.04, -.02, .1), (.034, .07, .16)]]
    def cr(i, t):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[min(i + 1, len(P) - 1)], P[min(i + 2, len(P) - 1)]
        return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
    return [cr(min(int(k / n * (len(P) - 1)), len(P) - 2), k / n * (len(P) - 1) - min(int(k / n * (len(P) - 1)), len(P) - 2)) for k in range(n + 1)]
S = sling_path()
rows = []
for k, p in enumerate(S):
    tg = (S[min(k + 1, len(S) - 1)] - S[max(k - 1, 0)]).normalized()
    side = Vector((1, 0, 0)); side = (side - tg * side.dot(tg)).normalized(); nr = tg.cross(side)
    rows.append([(p + side * a + nr * b) for (a, b) in ((-.0018, -.015), (.0018, -.015), (.0018, .015), (-.0018, .015))])
bm = bmesh.new()
RV = [[bm.verts.new(g2b(q)) for q in r] for r in rows]
for a, b in zip(RV, RV[1:]):
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((a[i], a[j], b[j], b[i]))
bm.faces.new(RV[0]); bm.faces.new(RV[-1][::-1])
g._mk('sling', bm, 'webbing', 'body', 0, 1)
for zs in (-.42, .16):
    g.ring('swivel', (.031, .07, zs), 'x', .007, .0018, 'steel', segs=14, rsegs=6)

# ======================================================================= sockets (= G.gunModels.rpg7.pt) + rocket socket
g.anchor('mz', (0, TY, .21))
g.anchor('h2', (0, -.045, -.152))
g.anchor('eye_rear', (0, .165, -.2))
g.anchor('eye_front', (0, .165, -.045))
g.anchor('opt', (.06, .165, -.205))
g.anchor('rkt', (0, TY, .21))
g.anchor('gl', (0, .12, -.3))
g.anchor('butt', (0, 0, -.74))
g.empty('rocket', (0, TY, .21))

# ======================================================================= markings + hand polish (QUALITY §3)
decal(['tube_green'], a3_text('rpgser', ['No. 2219-83'], px=64), (0, TY + .0293, -.18), (-1, 0, 0), (0, 1, 0), .0055, col=(.36, .36, .35), rough=.3, metal=.9, depth=.4, wear=.3, tol=.004)
decal(['tube_green'], a3_text('rpgw', ['위험'], px=72, pad=4), (0, TY + .029, -.66), (-1, 0, 0), (0, 1, 0), .012, col=(.62, .6, .52), rough=.6, wear=.7, tol=.006)   # backblast stencil
polish(['wood'], (0, -.045, -.152), .045, .7)                                    # rear grip
polish(['wood'], (0, -.04, .0), .045, .7)                                        # trigger grip
polish(['wood'], (0, TY - .02, -.4), .09, .35)                                   # heat shield (cheek / shoulder)
polish(['tube_green', 'parker'], (0, TY + .03, -.1), .05, .5)                     # tube top near the sights
a3_fix_normals(g)
g.finish()
K.run(g, bake_kw=dict(orm_soften=2), lod=dict(target=1300), turntable_kw=dict(size=640),
      before_turntable=lambda: a3_closeup(g, 'cu', (.03, .1, -.12), (.26, .2, .05), lens=45))      # rpg7_lod1: one static mesh in the rest pose
