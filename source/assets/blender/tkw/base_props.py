# base_props.py — TKW night-base props (mod_tkwmap.js build(): crate(), drum(), sandbags(), the generator box): 1k maps.
# games: tkw
# budget: 18000 0.5
# maps: 1k
# Nodes (EMPTY at the placement origin = footprint centre on the ground, + mesh child '<node>_mesh'; +Z = front):
#   crate       1.2 m wooden crate (code crate(x, z, s, h=s, yaw)): place at (x, 0, z), rotation.y = yaw, uniform scale s/1.2
#   crate_tall  two 1.2 m crates stacked (code h = 2.4, s = 1.2): scale 1
#   drum        200 l steel drum, olive (code drum(x, z, C.ol): cyl r .3, h .9)   drum_rust = the same drum, rusty (C.rust)
#   sandbag     one filled bag .58 (x) x .34 (y) x .64 (z) = one box of code sandbags(); sandbag_b = a second shape for variety
#               (place every bag of a sandbags() wall at (u + .29, r * .35, 0) in the wall frame, alternate the two nodes)
#   generator   diesel generator set in a 3 x 3 x 2.6 m enclosure (code box(20.5, 0, -10.5, 23.5, 2.6, -7.5)) at (22, 0, -9);
#               radiator end = +Z, control panel on -X; the exhaust stack rises to 3.0 m (collision stays the 2.6 m box)
# This file also hosts the shared A2 helpers (run with keep-out materials, beams, replication), imported by the other A2
# scripts as `import base_props as A` (the asset itself is built only under __main__).
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh, json
from mathutils import Vector, Matrix

PI = math.pi


# ──────────────────────────────────────────── shared A2 helpers ────────────────────────────────────────────
def beam(g, name, p0, p1, w, t, mat, node='body', bevel=.004, segs=1, up=(0, 1, 0)):
    """box of width w (across, perpendicular to up) and thickness t (along up x dir) from p0 to p1 (planks, braces, rails)"""
    a, b = Vector(p0), Vector(p1)
    d = (b - a).normalized()
    u = Vector(up)
    if abs(d.dot(u.normalized())) > .97: u = Vector((1, 0, 0)) if abs(d.x) < .9 else Vector((0, 0, 1))
    x = d.cross(u).normalized() * (w / 2)
    y = x.cross(d).normalized() * (t / 2)
    vs = []
    for e in (a, b):
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vs.append(tuple(e + x * sx + y * sy))
    F = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    ob = g.mesh(name, vs, F, mat, node=node, bevel=bevel, segs=segs)
    _fix_normals(ob)
    return ob


def bx(g, name, x0, y0, z0, x1, y1, z1, mat, node='body', bevel=.004, segs=1):
    """axis box from corner to corner (engine frame)"""
    return g.box(name, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (abs(x1 - x0) / 2, abs(y1 - y0) / 2, abs(z1 - z0) / 2), mat,
                 node=node, bevel=bevel, segs=segs)


def _fix_normals(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def quad_mesh(g, name, P, mat, node='body', uv=None, smooth=False):
    """one quad (engine points, CCW seen from the front) with optional UVs"""
    return g.mesh(name, P, [(0, 1, 2, 3)], mat, node=node, uvs=uv, smooth=smooth)


def split_keep(g, mats):
    """move faces that use one of `mats` out of every kit mesh into hidden '__keep' objects (excluded from unwrap + bake,
    so their hand-made UVs and materials survive).  Returns [(keep, src)] for rejoin()."""
    out = []
    if not mats: return out
    for ob in list(g.meshes()):
        idx = {i for i, m in enumerate(ob.data.materials) if m and m.name in mats}
        if not idx: continue
        cp = ob.copy(); cp.data = ob.data.copy(); g.scene.collection.objects.link(cp)
        cp.name = '__keep_' + ob.name; cp.parent = ob.parent; cp.matrix_world = ob.matrix_world.copy()
        for o, drop_kept in ((ob, True), (cp, False)):
            bm = bmesh.new(); bm.from_mesh(o.data)
            kill = [f for f in bm.faces if (f.material_index in idx) == drop_kept]
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.to_mesh(o.data); bm.free(); o.data.update()
        out.append((cp, ob))
    return out


def rejoin(kept):
    for cp, ob in kept:
        if len(ob.data.polygons) == 0:                 # the node had only keep faces: the copy becomes the node mesh
            nm = ob.name; dn = ob.data.name; par = ob.parent
            me = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
            cp.name = nm; cp.data.name = dn; cp.parent = par
            continue
        with bpy.context.temp_override(active_object=ob, object=ob, selected_objects=[ob, cp], selected_editable_objects=[ob, cp]):
            bpy.ops.object.join()


def linked_copy(g, src, name, parent, M=None):
    """object sharing src's mesh data (glTF: one mesh, several nodes)"""
    o = bpy.data.objects.new(name, src.data); g.scene.collection.objects.link(o)
    o.parent = parent
    if M is not None: o.matrix_world = M
    return o


def join_copies(g, src, mats_engine, keep_src=True):
    """add transformed copies of mesh object src (engine-frame 4x4 matrices about the engine origin) and join them into src
    (UVs and the baked material are shared, i.e. the copies reuse src's atlas area).  Mirrors (det < 0) are fine."""
    C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # engine -> blender
    Ci = C.inverted()
    obs = []
    base = src.matrix_world.copy()
    for M in mats_engine:
        o = src.copy(); o.data = src.data.copy(); g.scene.collection.objects.link(o)
        o.parent = None
        o.matrix_world = C @ M @ Ci @ base
        obs.append(o)
    with bpy.context.temp_override(active_object=src, object=src, selected_objects=[src] + obs, selected_editable_objects=[src] + obs):
        bpy.ops.object.join()
    return src


def T(x, y, z): return Matrix.Translation((x, y, z))
def Ry(a): return Matrix.Rotation(a, 4, 'Y')            # engine yaw (rotation.y): +Z -> (sin a, 0, cos a)
def Sx(): return Matrix.Diagonal((-1, 1, 1, 1))          # mirror x -> -x


def node_obj(name):
    return bpy.data.objects.get(name)


def emissive(m, col, strength, base=(0, 0, 0)):
    """plain glTF emissive factor material (KHR_materials_emissive_strength when > 1)"""
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs['Surface'])
    bs.inputs['Base Color'].default_value = (*base, 1); bs.inputs['Roughness'].default_value = .35
    bs.inputs['Emission Color'].default_value = (*col, 1); bs.inputs['Emission Strength'].default_value = strength


def factor(m, col, rough=.5, metal=0.0, alpha=1.0, blend=False, double=False, coat=0.0):
    """plain factor material (glass panes, lenses)"""
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs['Surface'])
    bs.inputs['Base Color'].default_value = (*col, 1); bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal; bs.inputs['Alpha'].default_value = alpha
    if coat: bs.inputs['Coat Weight'].default_value = coat
    m.blend_method = 'BLEND' if blend else 'OPAQUE'
    m.use_backface_culling = not double


def image_material(m, img, rough=.6, metal=0.0, alpha_clip=None, double=True, orm=None, normal=None, emit=None):
    """textured material from numpy/packed images: baseColor (+alpha MASK), optional ORM + normal (same UVs)"""
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs['Surface'])
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
    nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
    if alpha_clip is not None:
        nt.links.new(tx.outputs['Alpha'], bs.inputs['Alpha'])
        m.blend_method = 'CLIP'; m.alpha_threshold = alpha_clip
    if orm is not None:
        to = nt.nodes.new('ShaderNodeTexImage'); to.image = orm
        sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(to.outputs['Color'], sp.inputs[0])
        nt.links.new(sp.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bs.inputs['Metallic'])
        gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = K.gltf_settings_group(); nt.links.new(sp.outputs['Red'], gn.inputs['Occlusion'])
    else:
        bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
    if normal is not None:
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = normal
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
    if emit is not None:
        bs.inputs['Emission Color'].default_value = (*emit[0], 1); bs.inputs['Emission Strength'].default_value = emit[1]
    m.use_backface_culling = not double
    try: m.shadow_method = 'CLIP' if alpha_clip is not None else 'OPAQUE'
    except Exception: pass


def np_image(name, A, srgb=True):
    """numpy (H, W, 4) float [0..1] -> packed Blender image (bottom row first, as Blender stores it)"""
    import numpy as np
    h, w = A.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    img.alpha_mode = 'STRAIGHT'
    img.pixels.foreach_set(np.ascontiguousarray(A, dtype=np.float32).reshape(-1))
    img.pack()
    return img


def review(g, groups, size=512):
    """review shots per node group: [(suffix, [node names], dx list or None, views or None)] -> <name>_<suffix>_<i>.png;
    the group's EMPTYs are laid out along X (after the export), every other mesh is hidden."""
    out = []
    for suf, names, dx, views in groups:
        keep = set()
        for nm in names:
            e = bpy.data.objects.get(nm)
            if e is None: continue
            keep.add(e)
            for c in e.children_recursive: keep.add(c)
        moved = []
        for i, nm in enumerate(names):
            e = bpy.data.objects.get(nm)
            if e is not None and dx:
                d = dx[i] if isinstance(dx[i], (tuple, list)) else (dx[i], 0.0)     # (engine x, engine z)
                e.location.x += d[0]; e.location.y -= d[1]; moved.append((e, d))
        hid = []
        for o in list(g.scene.objects):
            if o.type == 'MESH' and not o.name.startswith('__') and o not in keep:
                hid.append((o, o.name)); o.name = '__hide_' + o.name; o.hide_render = True
        bpy.context.view_layer.update()
        out += K.turntable(g, os.path.join(K.ARGS['turntable'], g.id + '_' + suf), size=size, views=views)
        for o, nm in hid: o.name = nm; o.hide_render = False
        for e, d in moved: e.location.x -= d[0]; e.location.y += d[1]
    return out


def run(g, bake_kw=None, keep=(), custom=None, post=None, lod=None, turntable_kw=None, before_turntable=None, extra_stats=None, groups=None):
    """K.run with keep-out materials: faces using `keep` materials skip unwrap + bake (hand-made UVs/materials, set by
    custom() after the bake); post() runs after the bake (replication / mirroring of baked masters, extra nodes)."""
    out = K.ARGS['out'] or os.path.join(os.getcwd(), 'out')
    os.makedirs(out, exist_ok=True)
    kept = split_keep(g, set(keep))
    if bake_kw is not False:
        K.unwrap(g, margin=max(.0035, 4.0 / g.res))
        K.bake(g, **(bake_kw or {}))
    rejoin(kept)
    if custom: custom()
    if post: post()
    K.empties(g)
    if lod: K.lod1(g, **lod)
    glb = os.path.join(out, g.id + '.glb')
    K.export(g, glb)
    st = K.stats(g); st['raw_bytes'] = os.path.getsize(glb)
    if extra_stats: st.update(extra_stats())
    if K.ARGS['turntable']:
        os.makedirs(K.ARGS['turntable'], exist_ok=True)
        if before_turntable: before_turntable()
        if groups: st['turntable'] = review(g, groups)
        else: st['turntable'] = K.turntable(g, os.path.join(K.ARGS['turntable'], g.id), **(turntable_kw or {}))
    with open(os.path.join(out, g.id + '.stats.json'), 'w') as f: json.dump(st, f, indent=1)
    print('SKW3_STATS ' + json.dumps(st), flush=True)
    K.log('DONE', g.id, st['tris'], 'tris', st['seconds'], 's')
    return st


def spread(names, dx=None, dz=0.0):
    """review shots only (after the export): lay node EMPTYs out side by side along X"""
    xs = 0.0
    for i, nm in enumerate(names):
        e = bpy.data.objects.get(nm)
        if not e: continue
        if dx is None:
            e.location.x += xs; xs += 2.0
        else:
            e.location.x += dx[i]; e.location.y += -dz * (i % 2)


# ──────────────────────────────────────────── the props ────────────────────────────────────────────
def crate(g, node, y0=0.0, s=1.2, h=1.2, k=0):
    """one plank crate s x h x s standing at y0 (engine frame, footprint centre at x=z=0)"""
    hs, e = s / 2, .022                      # half size, board thickness
    bx(g, 'core', -hs + e, y0 + .015, -hs + e, hs - e, y0 + h - .015, hs - e, 'crate_in', node=node, bevel=0)
    nb = 5
    bh = (h - .03) / nb
    for side in range(4):                    # horizontal boards on the 4 walls (5 mm gaps)
        for i in range(nb):
            ya, yb = y0 + .015 + i * bh + .0025, y0 + .015 + (i + 1) * bh - .0025
            j = (i * 7 + side * 3 + k) % 5 * .002
            if side == 0: bx(g, 'bd', -hs + e, ya, hs - e, hs - e, yb, hs + j * 0, 'crate_wood', node=node, bevel=.003)
            if side == 1: bx(g, 'bd', -hs + e, ya, -hs, hs - e, yb, -hs + e, 'crate_wood', node=node, bevel=.003)
            if side == 2: bx(g, 'bd', hs - e, ya, -hs + e, hs, yb, hs - e, 'crate_wood', node=node, bevel=.003)
            if side == 3: bx(g, 'bd', -hs, ya, -hs + e, -hs + e, yb, hs - e, 'crate_wood', node=node, bevel=.003)
    for i in range(5):                       # lid boards (along Z)
        w = (s - 2 * e) / 5
        xa = -hs + e + i * w + .0025
        bx(g, 'lid', xa, y0 + h - .015 - e, -hs + e, xa + w - .005, y0 + h, hs - e, 'crate_wood', node=node, bevel=.003)
    t = .024                                 # battens: vertical corners, top/bottom rails, darker middle band (code 45-55 %)
    for sx in (-1, 1):
        for sz in (-1, 1):
            bx(g, 'post', sx * (hs - .09), y0, sz * hs, sx * (hs + t), y0 + h, sz * (hs + t), 'crate_wood', node=node, bevel=.005)
            bx(g, 'post', sx * hs, y0, sz * (hs - .09), sx * (hs + t), y0 + h, sz * hs, 'crate_wood', node=node, bevel=.005)
    for (ya, yb, m) in ((y0, y0 + .085, 'crate_wood'), (y0 + h - .085, y0 + h, 'crate_wood'), (y0 + h * .45, y0 + h * .55, 'crate_band')):
        bx(g, 'rail', -hs + .09, ya, hs, hs - .09, yb, hs + t, m, node=node, bevel=.004)
        bx(g, 'rail', -hs + .09, ya, -hs - t, hs - .09, yb, -hs, m, node=node, bevel=.004)
        bx(g, 'rail', hs, ya, -hs + .09, hs + t, yb, hs - .09, m, node=node, bevel=.004)
        bx(g, 'rail', -hs - t, ya, -hs + .09, -hs, yb, hs - .09, m, node=node, bevel=.004)
    for xx in (-.33, .33):                   # lid battens
        bx(g, 'lidb', xx - .045, y0 + h, -hs + .02, xx + .045, y0 + h + .022, hs - .02, 'crate_wood', node=node, bevel=.004)
    for sx in (-1, 1):                       # rope handles through wooden cleats on the X sides
        x = sx * (hs + t)
        bx(g, 'cleat', x - (0 if sx > 0 else .03), y0 + h * .66, -.2, x + (.03 if sx > 0 else 0), y0 + h * .66 + .05, -.12, 'crate_wood', node=node, bevel=.004)
        bx(g, 'cleat', x - (0 if sx > 0 else .03), y0 + h * .66, .12, x + (.03 if sx > 0 else 0), y0 + h * .66 + .05, .2, 'crate_wood', node=node, bevel=.004)
        pts = [(x + sx * (.03 + .012 * math.sin(PI * u)), y0 + h * .685 - .1 * math.sin(PI * u) ** 1.5, -.16 + .32 * u) for u in (0, .2, .5, .8, 1)]
        g.tube('rope', pts, .011, 'rope', node=node, res=6, smooth_path=False)
    for sx in (-1, 1):                       # steel corner caps on the top corners
        for sz in (-1, 1):
            bx(g, 'cap', sx * (hs + t + .003), y0 + h - .1, sz * (hs + t + .003), sx * (hs - .07), y0 + h + .004, sz * (hs - .07), 'steel_cap', node=node, bevel=.002)


def drum(g, node, mat):
    """200 l steel drum (OD .585 x .89) with rolling hoops, chimes, recessed lid with two bungs"""
    prof = [(0.0, .272), (.004, .284), (.011, .2925), (.022, .2925), (.03, .2865)]
    for yc in (.297, .593):                  # rolling hoops
        prof += [(yc - .013, .2865), (yc - .006, .2935), (yc + .006, .2935), (yc + .013, .2865)]
    prof += [(.86, .2865), (.868, .2925), (.879, .2925), (.886, .284), (.89, .276), (.888, .268), (.878, .264)]
    g.ylathe('drum', prof, mat, segs=24, node=node, bevel=0)
    g.ylathe('lid', [(.876, .265), (.879, .0)], mat, segs=24, node=node, bevel=0, cap=False)
    g.ylathe('bot', [(.003, 0.0), (.006, .27)], mat, segs=16, node=node, bevel=0, cap=False)
    for (x, z, r) in ((.17, .05, .032), (-.17, -.03, .018)):    # bungs
        g.cyl('bung', (x, .876, z), (x, .893, z), r, 'steel_cap', segs=12, node=node, bevel=.002)
        g.cyl('bung', (x, .893, z), (x, .899, z), r * .6, 'steel_cap', segs=6, node=node, bevel=.001)


def sandbag(g, node, var=0):
    """filled burlap/poly bag .58 (x) x .34 (y) x .64 (z), tied flap at -Z (soft pillow from a lofted superellipse)"""
    import random
    rnd = random.Random(31 + var)
    rows = []
    N = 14
    for k in range(N + 1):
        t = k / N                                # 0 = -Z end (tied), 1 = +Z end
        z = -.32 + .64 * t
        e = math.sin(PI * min(1, t * 1.05 + .0)) if t < .5 else math.sin(PI * t)
        a = .55 + .45 * math.sin(PI * t) ** .45
        hx = .29 * (.86 + .14 * a); hy = .17 * a
        sec = []
        M = 14
        for j in range(M):
            th = 2 * PI * j / M
            c, s = math.cos(th), math.sin(th)
            x = hx * math.copysign(abs(c) ** .55, c)
            y = hy * math.copysign(abs(s) ** .75, s)
            y = y - (.035 * (1 - (x / hx) ** 2) * (t * (1 - t)) * 4 if s > 0 else 0)   # top sags between the ends
            sec.append((x, y + hy * (1 if s < 0 else 1)))
        rows.append((z, sec))
    rows = [(z, [(x, y) for (x, y) in sec]) for (z, sec) in rows]
    ob = g.loft('bag', rows, 'sandbag', node=node, bevel=0)
    ph = rnd.random() * 6
    def fn(p):
        x, y, z = p
        w = .012 * math.sin(7 * x + 5 * z + ph) + .008 * math.sin(13 * z - 4 * x + ph * 2)
        sq = 1 - .06 * (y / .34)                 # flatter top under the row above
        lean = .02 * (var - .5) * (y / .34)
        return (x * (1 + .04 * math.sin(3 * z + ph)) + lean, max(0.0, y * sq + w * (y / .34)), z)
    g.deform(ob, fn)
    pts = [(0, .16, -.335), (.04, .17, -.37), (-.02, .18, -.4)]   # tied neck + folded flap
    g.cyl('neck', (0, .16, -.31), (0, .165, -.36), .05, 'sandbag', segs=8, node=node, bevel=0, r1=.035)
    g.box('flap', (0, .12, -.4), (.11, .012, .045), 'sandbag', node=node, bevel=.005, segs=1, rx=-25)
    g.ring('tie', (0, .162, -.35), 'z', .038, .006, 'rope', node=node, segs=8, rsegs=4)


def generator(g, node='generator'):
    """skid-mounted diesel generator set in a louvred steel enclosure, 3 x 3 x 2.6 m (radiator end +Z)"""
    P, D = 'gen_paint', 'gen_dark'
    for sx in (-1, 1):                                     # skid rails (C channels) + cross members + lifting eyes
        bx(g, 'skid', sx * 1.32 - .1, 0, -1.5, sx * 1.32 + .1, .18, 1.5, D, node=node, bevel=.008)
        for sz in (-1, 1):
            g.ring('eye', (sx * 1.32, .26, sz * 1.38), 'x', .06, .015, D, node=node, segs=8, rsegs=4)
    for z in (-1.2, 0, 1.2):
        bx(g, 'cross', -1.3, .02, z - .07, 1.3, .16, z + .07, D, node=node, bevel=.006)
    bx(g, 'tank', -1.15, .18, -1.3, 1.15, .42, 1.3, D, node=node, bevel=.02, segs=2)      # base fuel tank
    bx(g, 'body', -1.45, .42, -1.45, 1.45, 2.38, 1.45, P, node=node, bevel=.025, segs=2)   # enclosure
    bx(g, 'roof', -1.5, 2.38, -1.5, 1.5, 2.46, 1.5, P, node=node, bevel=.015, segs=2)
    bx(g, 'roofc', -1.3, 2.46, -1.3, 1.3, 2.5, 1.3, P, node=node, bevel=.02, segs=2)       # crowned roof
    for sx in (-1, 1):                                     # side doors with louvres (both X sides)
        x = sx * 1.45
        for zc in (-.68, .68):
            bx(g, 'door', x - (0 if sx > 0 else .02), .55, zc - .62, x + (.02 if sx > 0 else 0), 2.24, zc + .62, P, node=node, bevel=.008)
            for i in range(8):
                y = 1.3 + i * .1
                g.box('louvre', (x + sx * .035, y, zc), (.03, .012, .5), D, node=node, bevel=0, rz=sx * 35)
            for yy in (.8, 1.9):
                bx(g, 'hinge', x + (0 if sx > 0 else -.03), yy, zc - .64, x + (.03 if sx > 0 else 0), yy + .1, zc - .6, 'steel_cap', node=node, bevel=0)
            g.box('handle', (x + sx * .04, 1.3, zc + .5 * (1 if zc > 0 else -1)), (.02, .09, .015), 'steel_cap', node=node, bevel=.004)
    z = 1.45                                               # radiator grille (+Z end)
    bx(g, 'gframe', -1.2, .6, z, 1.2, 2.2, z + .04, D, node=node, bevel=.008)
    for i in range(15):
        bx(g, 'gslat', -1.12, .68 + i * .1, z + .02, 1.12, .7 + i * .1 + .03, z + .07, D, node=node, bevel=0)
    bx(g, 'gbar', -.02, .62, z + .02, .02, 2.18, z + .075, D, node=node, bevel=.003)
    z = -1.45                                              # air inlet louvres (-Z end)
    for i in range(12):
        g.box('lv', (0, .75 + i * .11, z - .03), (1.15, .014, .035), D, node=node, bevel=0, rx=35)
    for x in (-1,):
        bx(g, 'cab', x * 1.45 - .3, 1.0, -.4, x * 1.45, 1.95, .4, P, node=node, bevel=.012, segs=2)    # control panel box on -X
        bx(g, 'cabd', x * 1.45 - .315, 1.05, -.36, x * 1.45 - .3, 1.9, .36, P, node=node, bevel=.004)
        for i, (yy, zz) in enumerate(((1.7, -.2), (1.7, .05), (1.7, .25), (1.45, -.2), (1.45, .05))):
            g.cyl('gauge', (x * 1.45 - .315, yy, zz), (x * 1.45 - .335, yy, zz), .045, 'steel_cap', segs=12, node=node, bevel=0)
            g.cyl('glass', (x * 1.45 - .334, yy, zz), (x * 1.45 - .337, yy, zz), .036, 'gauge_face', segs=12, node=node, bevel=0)
        g.box('switch', (x * 1.45 - .33, 1.25, .15), (.02, .05, .03), 'gauge_face', node=node, bevel=.004)
        g.box('plate', (x * 1.45 - .318, 1.82, .1), (.004, .04, .16), 'steel_cap', node=node, bevel=.001)
    g.tube('conduit', [(-1.5, 1.05, -.2), (-1.58, .9, -.2), (-1.6, .5, -.25), (-1.6, .1, -.6)], .03, D, node=node, res=6)
    g.tube('conduit', [(-1.5, 1.05, .2), (-1.62, .88, .22), (-1.66, .4, .5), (-1.66, .08, 1.0)], .025, D, node=node, res=6)
    g.cyl('muffler', (.6, 2.72, -.9), (.6, 2.72, .5), .2, 'exhaust', segs=16, node=node, bevel=.01)     # roof silencer + stack
    for zz in (-.6, .2):
        bx(g, 'saddle', .42, 2.5, zz - .05, .78, 2.6, zz + .05, D, node=node, bevel=.006)
    g.tube('pipe', [(.6, 2.72, -.9), (.6, 2.72, -1.05), (.6, 2.85, -1.12), (.6, 3.0, -1.12)], .07, 'exhaust', node=node, res=8, smooth_path=False)
    g.cyl('cap', (.6, 3.0, -1.12), (.6, 3.04, -1.02), .095, 'exhaust', segs=16, node=node, bevel=.004)
    g.cyl('filler', (-.9, 2.5, .9), (-.9, 2.58, .9), .07, 'steel_cap', segs=16, node=node, bevel=.005)
    g.cyl('vent', (.9, 2.5, .9), (.9, 2.64, .9), .05, D, segs=12, node=node, bevel=.004)
    g.cyl('ventc', (.9, 2.64, .9), (.9, 2.68, .9), .085, D, segs=12, node=node, bevel=.004)
    bx(g, 'plate', -.3, 2.0, 1.49, .3, 2.12, 1.5, 'steel_cap', node=node, bevel=.002)


def build():
    g = K.Kit('base_props')
    g.define('crate_wood', 'wood', c=(.25, .155, .075), r=.72, wc=(.36, .25, .14), wa=.5, g=.75, mb=.35)
    g.define('crate_in', 'wood', c=(.05, .035, .02), r=.85, wa=0, g=.9, mb=.1)
    g.define('crate_band', 'wood', c=(.11, .07, .035), r=.7, wc=(.2, .13, .07), wa=.4, g=.8, mb=.3)
    g.define('steel_cap', 'painted_steel', c=(.07, .072, .07), r=.5, wa=.8, g=.7)
    g.define('rope', 'canvas', c=(.2, .17, .11), r=.92, wa=.1, g=.6, mb=.6)
    g.define('drum_olive', 'painted_steel', c=(.07, .085, .045), r=.5, wa=.55, g=.75, mb=.12)
    g.define('drum_rust', 'corrugated', c=(.12, .065, .03), r=.75, m=.2, wc=(.2, .1, .045), wr=.9, wm=0.0, wa=.5, g=1.0, mb=.25)
    g.define('sandbag', 'canvas', c=(.24, .2, .125), r=.93, wc=(.3, .26, .17), wa=.3, g=.85, mb=.55)
    g.define('gen_paint', 'painted_steel', c=(.06, .075, .045), r=.55, wa=.7, g=.8, mb=.12)
    g.define('gen_dark', 'painted_steel', c=(.025, .028, .025), r=.6, wa=.6, g=.85, mb=.1)
    g.define('exhaust', 'corrugated', c=(.1, .06, .035), r=.8, m=.3, wc=(.16, .08, .04), wm=0.0, wa=.4, g=1.0, mb=.2)
    g.define('gauge_face', 'whitepl', c=(.55, .55, .5), r=.25)
    for n in ('crate', 'drum', 'drum_rust', 'sandbag', 'sandbag_b', 'generator'): g.pivot(n, (0, 0, 0))
    crate(g, 'crate')
    drum(g, 'drum', 'drum_olive'); drum(g, 'drum_rust', 'drum_rust')
    sandbag(g, 'sandbag', 0); sandbag(g, 'sandbag_b', 1)
    generator(g)
    g.finish()

    def tall():                              # crate_tall = two linked copies of the crate mesh (no extra bytes), top one turned 90 deg
        src = bpy.data.objects['crate_mesh']
        e = bpy.data.objects.new('crate_tall', None); g.scene.collection.objects.link(e); e.parent = g.root; e.empty_display_size = .1
        a = linked_copy(g, src, 'crate_tall_mesh', e)
        b = linked_copy(g, src, 'crate_tall_top', e); b.location = (0, 0, 1.2); b.rotation_euler = (0, 0, PI / 2)
    V2 = [Vector((-.45, -1.0, .42)), Vector((.6, .9, .35))]
    run(g, bake_kw=dict(edge_r=.006, cav_d=.03, ao_d=.35, scale=.25), post=tall,
        groups=[('crates', ['crate', 'crate_tall'], [-.8, .8], V2), ('small', ['drum', 'drum_rust', 'sandbag', 'sandbag_b'], [-.95, -.3, .4, 1.1], V2),
                ('generator', ['generator'], None, V2)])


if __name__ == '__main__':
    build()
