# gear_helmet_hc.py — high-cut ballistic helmet (FAST-style) of the ROK special forces (people hg 6: rok / mask), with NVG.
# games: tkw skw
# budget: 13500 0.28
# maps: 512
# Frame: head bone 4 in the people bind pose (understand/people.md §1.2). Origin = J[4] = (0, 1.57, .005) model space,
# axes = model axes (+Z forward / face, +Y up, +X = the character's left). Metres. P11 attaches it with
# matrix = boneWorld(4) = PAL[4] · T(J[4]) (rend.bone(P, 4, m)).
# Fit (A3, checked against the P10a loft dump): head2/head1 male + female heads incl. face width x1.05 and the ears stay
# inside the shell cavity; the rim follows the old loft helmet (front 1.5 cm above the brows, high cut over the ears,
# nape at the back); the chin strap continues as the face-shader strap (pmat3 "helmet chin strap") from the side fixtures.
# Nodes: body (shell, rubber trim, ARC rails, velcro, shroud, battery pack, strap stubs) ·
#   nvg = EMPTY at the mount hinge (0, .125, .14) + nvg_mesh: binocular night-vision device stowed (flipped UP);
#   rotate the EMPTY about its +X by +2.3 rad to flip it down in front of the eyes (eyecups 25 mm ahead of the eyes, IPD 64 mm);
#   hide it (visible=false) when unused (the mount stays on the shroud).
# LOD: gear_helmet_hc_lod0 (body + nvg) / gear_helmet_hc_lod1 (one static mesh, NVG stowed) — far people use lod1.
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

g = K.Kit('gear_helmet_hc')
J4 = (0.0, 1.57, .005)
def L(p): return (p[0] - J4[0], p[1] - J4[1], p[2] - J4[2])                # bind (model) -> head-bone local

g.define('shell', 'polymer', c=(.047, .048, .052), r=.66, wc=(.24, .235, .22), wr=.5, wa=.75, g=.8, mb=.16, kind='stipple_fine',
         hue=.7, fade=(1.25, 1.2, 1.05), bleach=.6, streak=.35, smudge=.5, chips=.45, chip_c=(.16, .155, .14))         # textured matte coating, scuffs to grey composite
g.define('liner', 'canvas', c=(.026, .027, .03), r=.93, wc=(.05, .05, .055), wa=.1, g=.6, mb=.7, hue=.2, bleach=0, streak=0)   # inner foam / loop lining
g.define('velcro', 'canvas', c=(.032, .033, .036), r=.95, wc=(.07, .07, .075), wa=.3, g=.7, mb=.7, stitch=.9, stitch_c=(.05, .05, .055), streak=.2)
g.define('rail', 'polymer', c=(.024, .024, .026), r=.5, wc=(.2, .2, .2), wa=.7, g=.7, smudge=.6)
g.define('trim', 'rubber', c=(.02, .02, .021), r=.82, g=.7, bleach=.4)
g.define('mount', 'anodized', c=(.022, .023, .026), r=.4, wc=(.55, .55, .56), wa=.8, g=.7, smudge=.8)       # 6061 hard anodised, edges to bare aluminium
g.define('nvgbody', 'polymer', c=(.032, .033, .034), r=.6, wc=(.14, .14, .14), wa=.6, g=.75, kind='stipple', smudge=.7)
g.define('knurl', 'checker', c=(.022, .022, .024), wa=.5, g=.8)
g.define('bungee', 'canvas', c=(.022, .023, .025), r=.75, wc=(.05, .05, .05), wa=.2, g=.4, mb=.6)
g.define('lightbody', 'anodized', c=(.03, .031, .033), r=.45, wc=(.5, .5, .5), wa=.8, g=.6)

# ------------------------------------------------------------------ shell surface (bind space)
CY, C_UP, C_DN, A, BF, BB, CZ, EX = 1.665, .122, .12, .106, .121, .122, .006, .9
T_SHELL = .0075
def S(u, e=EX): return math.copysign(abs(u) ** e, u)
def sstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def rim_y(th):                                   # lower edge height by direction (th 0 = front, PI = back)
    a = abs(math.degrees(math.atan2(math.sin(th), math.cos(th))))
    y = 1.676 + .002 * sstep(0, 40, a)
    y += (1.701 - 1.678) * sstep(38, 66, a)       # rise in front of the ear (high cut)
    y -= (1.701 - 1.634) * sstep(108, 132, a)     # drop behind the ear
    y -= (1.634 - 1.621) * sstep(132, 175, a)     # nape
    return y
def P(th, ph, d=0.0):
    cph = math.cos(ph)
    y = CY + (C_UP - d) * cph if cph >= 0 else CY + (C_DN - d) * cph
    rho = math.sin(ph)
    B = BF if math.cos(th) >= 0 else BB
    return ((A - d) * rho * S(math.sin(th)), y, CZ + (B - d) * rho * S(math.cos(th)))
def ph_rim(th, d=0.0):
    y = rim_y(th)
    c = (y - CY) / (C_UP - d) if y >= CY else (y - CY) / (C_DN - d)
    return math.acos(max(-1.0, min(1.0, c)))
def nrm(th, ph):
    e = 1e-4
    p0, p1, p2 = P(th, ph), P(th + e, ph), P(th, ph + e)
    a = [p1[i] - p0[i] for i in range(3)]; b = [p2[i] - p0[i] for i in range(3)]
    n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    c = [p0[0], p0[1] - CY, p0[2] - CZ]
    if sum(n[i] * c[i] for i in range(3)) < 0: n = [-v for v in n]
    l = math.sqrt(sum(v * v for v in n)) or 1.0
    return tuple(v / l for v in n)
def ph_at(th, y):                                # latitude of the outer surface at height y
    c = (y - CY) / C_UP if y >= CY else (y - CY) / C_DN
    return math.acos(max(-1.0, min(1.0, c)))
def add(a, b, s=1.0): return tuple(a[i] + b[i] * s for i in range(3))
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def unit(a):
    l = math.sqrt(sum(v * v for v in a)) or 1.0; return tuple(v / l for v in a)

def shell():
    NT, KR = 56, 13
    rings = []
    for k in range(1, KR + 1):                   # outer: pole -> rim
        rings.append([P(2 * PI * i / NT, ph_rim(2 * PI * i / NT) * (k / KR) ** .92) for i in range(NT)])
    orim = rings[-1]; irim = [P(2 * PI * i / NT, ph_rim(2 * PI * i / NT, T_SHELL), T_SHELL) for i in range(NT)]
    for u in (.25, .75):                         # rounded lip
        rings.append([(orim[i][0] * (1 - u) + irim[i][0] * u, orim[i][1] * (1 - u) + irim[i][1] * u - math.sin(PI * u) * T_SHELL * .45,
                       orim[i][2] * (1 - u) + irim[i][2] * u) for i in range(NT)])
    for k in range(KR, 0, -1):                   # inner: rim -> pole
        rings.append([P(2 * PI * i / NT, ph_rim(2 * PI * i / NT, T_SHELL) * (k / KR) ** .92, T_SHELL) for i in range(NT)])
    V = [P(0, 0)]; F = []
    for r in rings: V.extend(r)
    V.append(P(0, 0, T_SHELL))
    def vi(r, i): return 1 + r * NT + (i % NT)
    for i in range(NT): F.append((0, vi(0, i), vi(0, i + 1)))
    for r in range(len(rings) - 1):
        for i in range(NT): F.append((vi(r, i), vi(r + 1, i), vi(r + 1, i + 1), vi(r, i + 1)))
    last = len(V) - 1
    for i in range(NT): F.append((vi(len(rings) - 1, i + 1), vi(len(rings) - 1, i), last))
    ob = g.mesh('shell', [L(v) for v in V], F, 'shell', smooth=True)
    a3_mats(g, ob, ['shell', 'liner'], lambda c, i: 1 if i >= NT + (KR + 2) * NT else 0)      # inside = foam / loop liner
    # rubber edge trim: tube along the rim, half sunk into the lip
    pts = [add(P(2 * PI * i / 48, ph_rim(2 * PI * i / 48, T_SHELL * .5), T_SHELL * .5), (0, -.0012, 0)) for i in range(48)]
    g.tube('trim', [L(p) for p in pts], .0042, 'trim', res=4, closed=True)
shell()

def frames_along(ths, yfn, off):
    """frames (origin on the shell + off along the normal, ex = tangent along th, ey = normal) for th in ths at height yfn(th)"""
    fr = []
    for th in ths:
        ph = ph_at(th, yfn(th)); n = nrm(th, ph)
        t = unit([P(th + 1e-4, ph)[i] - P(th - 1e-4, ph)[i] for i in range(3)])
        fr.append((add(P(th, ph), n, off), t, n))
    return fr
def sweep(name, fr, sec, mat, node='body', bevel=0.0):
    """loft a 2D section sec [(u up, v out)] along frames (o, t, n); up = n x t (along the shell, roughly +Y)"""
    V, F = [], []
    for (o, t, n) in fr:
        up = unit(cross(n, t))
        if up[1] < 0: up = tuple(-v for v in up)
        for (u, v) in sec: V.append(L(add(add(o, up, u), n, v)))
    m = len(sec)
    for k in range(len(fr) - 1):
        for i in range(m): F.append((k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i))
    F.append(tuple(range(m - 1, -1, -1))); F.append(tuple((len(fr) - 1) * m + i for i in range(m)))
    ob = g.mesh(name, V, F, mat, node=node, bevel=bevel, segs=1, smooth=False)
    return ob
def block(name, o, n, t, sec, depth, mat, node='body', bevel=.0008):
    """extrude a 2D section sec [(a along t, b along up)] from o along the normal n by depth (up = n x t)"""
    up = unit(cross(n, t))
    if up[1] < 0: up = tuple(-v for v in up)
    V = []
    for d in (0.0, depth):
        for (a, b) in sec: V.append(L(add(add(add(o, t, a), up, b), n, d)))
    m = len(sec); F = [tuple(range(m - 1, -1, -1)), tuple(range(m, 2 * m))]
    for i in range(m): F.append((i, (i + 1) % m, m + (i + 1) % m, m + i))
    return g.mesh(name, V, F, mat, node=node, bevel=bevel, segs=1, smooth=False)
def patch(name, th0, th1, y0, y1, off0, off1, mat, nt=20, ny=6):
    """conformal raised panel between heights y0..y1 (each a function of th or a number) and angles th0..th1"""
    f0 = y0 if callable(y0) else (lambda th: y0); f1 = y1 if callable(y1) else (lambda th: y1)
    grid = []
    for a in range(nt + 1):
        th = th0 + (th1 - th0) * a / nt
        col = []
        for b in range(ny + 1):
            y = f0(th) + (f1(th) - f0(th)) * b / ny
            ph = ph_at(th, y); n = nrm(th, ph); p = P(th, ph)
            col.append((add(p, n, off0), add(p, n, off1)))
        grid.append(col)
    V, F = [], []
    def idx(a, b, s): return ((a * (ny + 1)) + b) * 2 + s
    for col in grid:
        for (pi, po) in col: V.append(L(pi)); V.append(L(po))
    for a in range(nt):
        for b in range(ny):
            F.append((idx(a, b, 1), idx(a + 1, b, 1), idx(a + 1, b + 1, 1), idx(a, b + 1, 1)))
            F.append((idx(a, b + 1, 0), idx(a + 1, b + 1, 0), idx(a + 1, b, 0), idx(a, b, 0)))
    for a in range(nt):
        F.append((idx(a, 0, 0), idx(a + 1, 0, 0), idx(a + 1, 0, 1), idx(a, 0, 1)))
        F.append((idx(a, ny, 1), idx(a + 1, ny, 1), idx(a + 1, ny, 0), idx(a, ny, 0)))
    for b in range(ny):
        F.append((idx(0, b, 1), idx(0, b + 1, 1), idx(0, b + 1, 0), idx(0, b, 0)))
        F.append((idx(nt, b, 0), idx(nt, b + 1, 0), idx(nt, b + 1, 1), idx(nt, b, 1)))
    return g.mesh(name, V, F, mat, bevel=0, segs=1, smooth=True)

# ------------------------------------------------------------------ ARC side rails (follow the high cut), bolts, bungee posts
RAIL = [(-.0085, .0002), (.0085, .0002), (.0092, .003), (.0078, .0055), (.0035, .0062), (.0035, .0048), (-.0035, .0048), (-.0035, .0062),
        (-.0078, .0055), (-.0092, .003)]
for s in (1, -1):
    ths = [s * math.radians(a) for a in [42 + (128 - 42) * k / 16 for k in range(17)]]
    yr = lambda th: rim_y(th) + .0145
    fr = frames_along(ths, yr, .0004)
    if s < 0: fr = fr[::-1]
    sweep('rail', fr, RAIL, 'rail', bevel=0)
    for a in (55, 85, 115):                      # rail bolts
        th = s * math.radians(a); ph = ph_at(th, yr(th)); n = nrm(th, ph)
        g.screw('rail_bolt', L(add(P(th, ph), n, .0062)), n, .0032, 'mount', h=.0012)
    for a in (48, 122):                          # strap fixtures (front / rear) inside the rim + strap stubs (face shader continues the strap)
        th = s * math.radians(a); ph = ph_rim(th, T_SHELL); p = P(th, ph, T_SHELL); n = nrm(th, ph)
        q = add(p, n, -.0018)
        g.box('strap_fix', L((q[0], q[1] + .006, q[2])), (.0016, .007, .007), 'rail', bevel=.0006)
    th = s * math.radians(96); p = P(th, ph_rim(th, T_SHELL), T_SHELL); n = nrm(th, ph_rim(th, T_SHELL))
    x = p[0] - s * .0035
    g.box('strap_stub', L((x, rim_y(th) - .006, -.012)), (.0008, .015, .0085), 'velcro', bevel=.0003)
    g.box('strap_buckle', L((x + s * .0006, rim_y(th) - .019, -.012)), (.0012, .0035, .0095), 'rail', bevel=.0005)

# ------------------------------------------------------------------ velcro loop panels (crown, rear, sides)
patch('velcro_crown', -PI, PI, 1.768, 1.782, .0004, .0024, 'velcro', nt=28, ny=2)
patch('velcro_top', -math.radians(34), math.radians(34), 1.712, 1.768, .0004, .0024, 'velcro', nt=10, ny=4)
patch('velcro_rear', math.radians(152), math.radians(208), 1.664, 1.725, .0004, .0024, 'velcro', nt=8, ny=4)
for s in (1, -1):
    a0, a1 = (math.radians(62), math.radians(112)) if s > 0 else (-math.radians(112), -math.radians(62))
    patch('velcro_side', a0, a1, lambda th: rim_y(th) + .028, lambda th: rim_y(th) + .052, .0004, .0024, 'velcro', nt=8, ny=3)

# ------------------------------------------------------------------ NVG shroud (front), rear battery / counterweight pack
patch('shroud_plate', -math.radians(17), math.radians(17), lambda th: rim_y(th) + .003, 1.716, .0003, .0038, 'mount', nt=8, ny=4)
th = 0.0; ph = ph_at(th, 1.696); n = nrm(th, ph); p0 = add(P(th, ph), n, .0036)
REC = [(-.016, -.007), (.016, -.007), (.017, -.006), (.017, .006), (.016, .007), (-.016, .007), (-.017, .006), (-.017, -.006)]
block('shroud_rx', add(p0, n, -.001), n, (1, 0, 0), REC, .0095, 'mount', bevel=.0006)
g.box('shroud_slot', L(add(p0, n, .0094)), (.009, .0035, .0012), 'trim', bevel=0)
th = PI; ph = ph_at(th, 1.703); n = nrm(th, ph); pb = add(P(th, ph), n, .0024)
BAT = [(-.026, -.013), (.026, -.013), (.029, -.01), (.029, .01), (.026, .013), (-.026, .013), (-.029, .01), (-.029, -.01)]
block('battery', add(pb, n, -.002), n, (-1, 0, 0), BAT, .019, 'nvgbody', bevel=.0012)
g.cyl('battery_cap', L(add(add(pb, n, .018), (0, 1, 0), .006)), L(add(add(pb, n, .021), (0, 1, 0), .006)), .006, 'mount', segs=16)
g.tube('battery_cable', [L(add(add(pb, n, .006), (0, 1, 0), .02)), L(add(P(PI * .98, ph_at(PI, 1.76)), (0, 0, 0), 0)),
                         L(add(P(0.0, ph_at(0.0, 1.775)), nrm(0.0, ph_at(0.0, 1.775)), .003)), L(add(p0, (0, 1, 0), .022))],
       .0018, 'trim', res=6, smooth_path=True)

# ------------------------------------------------------------------ helmet light (right rail), bungee shock cords (both sides)
th = -math.radians(84); ph = ph_at(th, rim_y(th) + .0145); n = nrm(th, ph); t_ = unit([P(th + 1e-4, ph)[i] - P(th - 1e-4, ph)[i] for i in range(3)])
o = add(P(th, ph), n, .0068)
block('light_clamp', o, n, t_, [(-.011, -.008), (.011, -.008), (.011, .008), (-.011, .008)], .006, 'rail', bevel=.0008)
lb = add(o, n, .0062)
block('light_body', lb, n, t_, [(-.019, -.009), (.017, -.009), (.021, -.006), (.021, .006), (.017, .009), (-.019, .009)], .0125, 'lightbody', bevel=.0012)   # ~40 x 18 x 13 mm
fw = unit(add((0, 0, 0), t_, -1.0)) if t_[2] < 0 else t_
lc = add(add(lb, n, .0063), fw, .021)
g.cyl('light_bezel', L(lc), L(add(lc, fw, .004)), .0072, 'lightbody', segs=16, bevel=.0005)
g.cyl('light_lens', L(add(lc, fw, .0036)), L(add(lc, fw, .0044)), .0058, 'lens', segs=16, bevel=0)
g.cyl('light_switch', L(add(add(lb, n, .0125), fw, -.006)), L(add(add(lb, n, .0145), fw, -.006)), .0035, 'trim', segs=10, bevel=0)
for s in (1, -1):
    pts = []
    for k in range(9):
        a = 48 + (126 - 48) * k / 8; th = s * math.radians(a)
        y = rim_y(th) + .036 + .002 * math.sin(PI * k / 8)
        ph = ph_at(th, y); pts.append(L(add(P(th, ph), nrm(th, ph), .0026 + .0012 * math.sin(PI * k / 8))))
    g.tube('bungee', pts, .0017, 'bungee', res=4, smooth_path=True)
    for a in (48, 87, 126):
        th = s * math.radians(a); y = rim_y(th) + .036; ph = ph_at(th, y); n = nrm(th, ph)
        t_ = unit([P(th + 1e-4, ph)[i] - P(th - 1e-4, ph)[i] for i in range(3)])
        block('bungee_clip', add(P(th, ph), n, .0002), n, t_, [(-.004, -.0045), (.004, -.0045), (.004, .0045), (-.004, .0045)], .0042, 'rail', bevel=.0008)

# ------------------------------------------------------------------ NVG mount (static: stays on the shroud) + NVG (node 'nvg')
# Authored DEPLOYED (binocular axis +Z level with the eyes, IPD 64 mm, eyecups 25 mm in front of the eye), then stowed by
# rotating -2.3 rad about +X through the hinge: the 'nvg' EMPTY rotated +2.3 rad about its +X flips it down in front of the eyes.
HINGE = (0.0, 1.695, .145)
g.box('mount_base', L((0, 1.6935, .1335)), (.0135, .0125, .0055), 'mount', bevel=.0012)         # Wilcox-style mount body on the shroud
g.box('mount_lever', L((.0145, 1.6935, .136)), (.0016, .006, .004), 'mount', bevel=.0006)
for s in (1, -1): g.cyl('mount_knuckle', L((s * .0135, HINGE[1], HINGE[2] - .002)), L((s * .0085, HINGE[1], HINGE[2] - .002)), .0052, 'mount', segs=14, bevel=.0006)
g.pivot('nvg', L(HINGE))
STOW = 2.3                                       # flip-up angle (rad)
CA, SA = math.cos(-STOW), math.sin(-STOW)
def st(p):                                       # deployed -> stowed
    y, z = p[1] - HINGE[1], p[2] - HINGE[2]
    return (p[0], HINGE[1] + y * CA - z * SA, HINGE[2] + y * SA + z * CA)
def SL(p): return L(st(p))
def dcyl(name, x, y, z0, z1, r, mat, segs=14, r1=None, bevel=.0004):
    g.cyl(name, SL((x, y, z0)), SL((x, y, z1)), r, mat, segs=segs, node='nvg', bevel=bevel, r1=r1)
def dbox(name, c, hs, mat, bevel=.001):
    vs, fs = [], []
    for ix in (-1, 1):
        for iy in (-1, 1):
            for iz in (-1, 1): vs.append(SL((c[0] + ix * hs[0], c[1] + iy * hs[1], c[2] + iz * hs[2])))
    fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return g.mesh(name, vs, fs, mat, node='nvg', bevel=bevel, segs=2)
g.cyl('nvg_hinge', L((-.0084, HINGE[1], HINGE[2] - .002)), L((.0084, HINGE[1], HINGE[2] - .002)), .0047, 'mount', segs=16, node='nvg')
EY, IPD = 1.638, .032
dbox('nvg_arm', (0, 1.676, .149), (.0072, .016, .0042), 'mount', bevel=.0012)                    # J-arm down to the bridge shoe
dbox('nvg_shoe', (0, 1.6625, .166), (.011, .0032, .016), 'mount', bevel=.0009)                    # dovetail shoe
dbox('nvg_bridge', (0, 1.6475, .168), (.0175, .0105, .021), 'nvgbody', bevel=.0028)               # bridge housing (power / IR)
dcyl('nvg_power', -.0115, 1.66, .176, .181, .0042, 'knurl', segs=14)                                # rotary power knob (top right)
g.cyl('nvg_power_cap', SL((-.0115, 1.6612, .1785)), SL((-.0115, 1.6625, .1785)), .0036, 'nvgbody', segs=14, node='nvg', bevel=.0004)
dcyl('nvg_ir', 0, 1.6335, .186, .1925, .0045, 'nvgbody', segs=14)                                  # IR illuminator
dcyl('nvg_ir_lens', 0, 1.6335, .1922, .1932, .0034, 'lens', segs=14, bevel=0)
for s in (1, -1):
    x = s * IPD
    dcyl('nvg_eyecup', x, EY, .112, .127, .0158, 'trim', r1=.0138, bevel=.001)                      # rubber eyecup (flared)
    dcyl('nvg_eyepiece', x, EY, .127, .141, .0146, 'nvgbody', r1=.0141)
    dcyl('nvg_diopter', x, EY, .141, .1495, .0153, 'knurl')                                         # diopter ring
    dcyl('nvg_housing', x, EY, .1495, .19, .0136, 'nvgbody', r1=.0131, bevel=.0004)               # tube housing
    dcyl('nvg_focus', x, EY, .19, .2015, .0151, 'knurl')                                            # objective focus ring
    dcyl('nvg_obj', x, EY, .2015, .2215, .0146, 'nvgbody', r1=.0149)
    dcyl('nvg_lensring', x, EY, .2205, .2222, .0124, 'trim', bevel=0)
    dcyl('nvg_lens', x, EY, .2195, .2212, .0115, 'lens', bevel=0)
    dbox('nvg_arm_link', (s * .02, 1.6495, .158), (.0035, .006, .0075), 'nvgbody', bevel=.0012)      # articulation to the bridge

# ------------------------------------------------------------------ stencils: blood type on the left side loop panel, callsign tape right
for s, txt, col in ((1, 'O POS', (.3, .31, .29)), (-1, 'B-07', (.27, .28, .26))):
    th = s * math.radians(87); y = rim_y(th) + .0458; ph = ph_at(th, y); n = nrm(th, ph)
    t_ = unit([P(th + 1e-4, ph)[i] - P(th - 1e-4, ph)[i] for i in range(3)])
    decal(['velcro'], a3_text('hc%d' % s, [txt], px=80), L(add(P(th, ph), n, .0024)), t_, n, .0088, col=col, rough=.9, wear=.4, tol=.006)
a3_fix_normals(g)
g.finish()
K.run(g, bake_kw=dict(edge_r=.0012, cav_d=.004, ao_d=.025, orm_soften=4), lod=dict(target=900, min_island=.004))
