# gear_helmet_steel.py — KPA steel helmet (Soviet SSh-40 pattern, olive paint) of the North Korean soldiers (people hg 7: nk).
# games: tkw skw
# budget: 5000 0.1
# maps: 512
# Frame: head bone 4 in the people bind pose (understand/people.md §1.2). Origin = J[4] = (0, 1.57, .005) model space,
# axes = model axes (+Z forward, +Y up, +X = the character's left). Metres. P11: matrix = boneWorld(4) = PAL[4] · T(J[4]).
# Fit (A3, checked against the P10a loft dump): dome as the old loft helmet (top 1.781, rim 1.664–1.668 just above the
# ears, flared skirt); male/female head2/head1/head0 incl. face width x1.05 stay inside the cavity.
# Nodes: body (shell with flared skirt and rolled edge, liner rivets, chin-strap lugs inside). LOD: gear_helmet_steel_lod1.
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

g = K.Kit('gear_helmet_steel')
J4 = (0.0, 1.57, .005)
def L(p): return (p[0] - J4[0], p[1] - J4[1], p[2] - J4[2])

g.define('steelpaint', 'painted_steel', c=(.058, .07, .038), r=.62, wc=(.3, .29, .27), wr=.34, wm=1.0, wa=.85, g=.85, mb=.16, kind='blast',
         hue=.9, fade=(1.3, 1.22, .95), patch=.7, patch_c=(.05, .062, .034), bleach=.7, streak=.8, streak_c=(.05, .03, .016), streak_r=.12, smudge=.4, chips=.8, chip_c=(.11, .05, .03))
# SSh-40 type: 1.2 mm steel, ~1.25 kg, shell ~ 26 x 22.5 cm, olive enamel over red-oxide primer; rust streaks from the rivets
g.define('strap', 'canvas', c=(.075, .062, .04), r=.88, wc=(.12, .1, .07), wa=.3, g=.7, mb=.5, stitch=.8)

CZ, EX, T = .008, .92, .003
def S(u, e=EX): return math.copysign(abs(u) ** e, u)
def sec(y, rx, rzf, rzb, n=64):
    return [(rx * S(math.sin(2 * PI * i / n)), y, CZ + (rzf if math.cos(2 * PI * i / n) >= 0 else rzb) * S(math.cos(2 * PI * i / n))) for i in range(n)]
def side_drop(i, n):                     # rim slightly lower at the sides (over the ear tops), higher front and back
    c = abs(math.cos(2 * PI * i / n)); return -.0035 * (1 - c) ** 2 + .0015 * (c > .5 and math.cos(2 * PI * i / n) > 0) * (c - .5) * 2

TOP, EQ, H, RX, RZF, RZB, PW = 1.785, 1.672, .113, .0952, .1137, .1147, 2.25
def dome(y, d=0.0):
    u = min(1.0, abs(y - EQ) / (H - d)) if y > EQ else 0.0
    f = (1 - u ** PW) ** (1 / PW)
    return (RX - d) * f, (RZF - d) * f, (RZB - d) * f
ys = [TOP - (TOP - EQ) * (1 - math.cos(PI / 2 * k / 14)) for k in range(1, 15)]                  # even arc length over the dome
SK = [(1.6735, 1.012), (1.6705, 1.03), (1.668, 1.052), (1.6658, 1.066)]               # flared skirt (y, radius scale)
N = 48
def build():
    rings = []
    for y in ys:
        rx, rf, rb = dome(y); rings.append(sec(y, rx, rf, rb, N))
    for (y, s) in SK:
        r = sec(y, RX * s, RZF * s, RZB * s, N)
        rings.append([(p[0], p[1] + side_drop(i, N) * (y < 1.672), p[2]) for i, p in enumerate(r)])
    orim = rings[-1]
    irim = [(p[0] * (1 - T / RX / 1.066), p[1], CZ + (p[2] - CZ) * (1 - T / RZF / 1.066)) for p in orim]
    for u in (.3, .7):                   # rolled bead
        rings.append([(orim[i][0] * (1 - u) + irim[i][0] * u, orim[i][1] - math.sin(PI * u) * .0016, orim[i][2] * (1 - u) + irim[i][2] * u) for i in range(N)])
    rings.append(irim)
    for (y, s) in reversed(SK[:-1]):
        sc = s - T / RX
        r = sec(y, RX * sc, RZF * sc, RZB * sc, N)
        rings.append([(p[0], p[1] + side_drop(i, N) * (y < 1.672), p[2]) for i, p in enumerate(r)])
    for y in reversed(ys):
        if y > TOP - T - .0008: continue
        rx, rf, rb = dome(y + T * .0, T); rings.append(sec(y, rx, rf, rb, N))
    V = [(0, TOP, CZ)]
    for r in rings: V.extend(r)
    V.append((0, TOP - T, CZ))
    F = []
    def vi(r, i): return 1 + r * N + (i % N)
    for i in range(N): F.append((0, vi(0, i), vi(0, i + 1)))
    for r in range(len(rings) - 1):
        for i in range(N): F.append((vi(r, i), vi(r + 1, i), vi(r + 1, i + 1), vi(r, i + 1)))
    last = len(V) - 1
    for i in range(N): F.append((vi(len(rings) - 1, i + 1), vi(len(rings) - 1, i), last))
    g.mesh('shell', [L(v) for v in V], F, 'steelpaint', smooth=True)
build()
DENTS = [(.7, 1.745, .012, .0018), (2.4, 1.73, .016, .0022), (-1.9, 1.715, .014, .0015), (3.0, 1.762, .018, .0012), (-.5, 1.70, .011, .001)]   # (th, y, r, depth)
def dents(p):                             # a few service dents (shell only: radius > .07 from the axis)
    x, y, z = p; yb = y + J4[1]; zc = z + J4[2] - CZ
    rr = math.hypot(x, zc)
    if rr < .04: return p
    for th, dy, r, d in DENTS:
        rx_, rf_, rb_ = dome(dy); q = (rx_ * S(math.sin(th)), dy, (rf_ if math.cos(th) >= 0 else rb_) * S(math.cos(th))); dist = math.sqrt((x - q[0]) ** 2 + (yb - dy) ** 2 + (zc - q[2]) ** 2)
        if dist < 2.5 * r:
            k = d * math.exp(-(dist / r) ** 2); x, zc = x - x / rr * k, zc - zc / rr * k; yb -= k * .3
    return (x, yb - J4[1], zc + CZ - J4[2])
g.deform([o for o, *_ in g.objs if o.name == 'shell'][0], dents)

def surf(th, y):                         # outer dome point + outward normal at direction th (0 = front) and height y
    rx, rf, rb = dome(y); s, c = math.sin(th), math.cos(th)
    p = (rx * S(s), y, CZ + (rf if c >= 0 else rb) * S(c))
    rx2, rf2, rb2 = dome(y - .001)
    q = (rx2 * S(s), y - .001, CZ + (rf2 if c >= 0 else rb2) * S(c))
    t1 = (q[0] - p[0], q[1] - p[1], q[2] - p[2]); t2 = (math.cos(th), 0, -math.sin(th))
    n = (t1[1] * t2[2] - t1[2] * t2[1], t1[2] * t2[0] - t1[0] * t2[2], t1[0] * t2[1] - t1[1] * t2[0])
    if n[0] * p[0] + n[2] * (p[2] - CZ) + n[1] * (p[1] - EQ) < 0: n = tuple(-v for v in n)
    l = math.sqrt(sum(v * v for v in n)); return p, tuple(v / l for v in n)
for th in (PI / 2, -PI / 2, PI):         # three liner rivets (both sides + rear)
    p, n = surf(th, 1.729)
    g.cyl('rivet', L(tuple(p[i] - n[i] * .0005 for i in range(3))), L(tuple(p[i] + n[i] * .0016 for i in range(3))), .0042, 'steelpaint', segs=10, bevel=.0008, bsegs=1, r1=.0034)
for s in (1, -1):                        # chin-strap lugs (inside the skirt, above the ears)
    x = s * (RX * 1.04 - T - .0026)
    g.box('lug', L((x, 1.6765, -.004)), (.0012, .0035, .0075), 'steelpaint', bevel=.0004)
    g.ring('lug_ring', L((x - s * .0016, 1.673, -.004)), 'x', .0042, .0011, 'steelpaint', segs=10, rsegs=4)

# stencil: invented rear number (white enamel, worn) + inventory stamp inside nothing visible
p, n = surf(PI, 1.712)
decal(['steelpaint'], a3_text('st', ['3-117'], px=80), L(p), (-1, 0, 0), n, .014, col=(.42, .42, .38), rough=.55, wear=.85, tol=.01)
for s in (1, -1):                        # canvas chin strap stubs hanging from the lugs (the face shader carries the rest)
    x = s * (RX * 1.04 - T - .0042)
    g.box('strap', L((x, 1.655, -.004)), (.0011, .016, .0085), 'strap', bevel=.0004)
    g.box('strap_buckle', L((x - s * .0006, 1.642, -.004)), (.0014, .0035, .0095), 'steelpaint', bevel=.0005)
a3_fix_normals(g)
g.finish()
K.run(g, bake_kw=dict(edge_r=.0012, cav_d=.004, ao_d=.025), lod=dict(target=500, min_island=.004))
