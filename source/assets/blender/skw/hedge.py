# hedge.py — SKW story 5 palace-grounds hedge module (mod_grounds.js HEDGE: clipped privet / boxwood hedges round the 2 lawns).
# Geometry only (no bake, no images): the leaf pattern is drawn by mod_grounds (TSL, from the card UVs).
# games: skw
# budget: 1400 0.06
# maps: 512
# Node 'hedge_a' (EMPTY at the module centre on the ground + 'hedge_a_mesh'): one 2 m module, x -1.03..1.03 (modules overlap 3 cm
# each side when the code tiles a HEDGE segment), y 0..~.92, z +-.4 (the code's collision box: half depth .4, height .9).
#   material 'hedge_body'  closed lumpy core (opaque, casts the shadow)
#   material 'hedge_leaf'  leaf-cluster cards on the shell: UV 0..1 per card, normals = the shell normal (soft foliage light),
#                          COLOR_0 R = per-card random (tint), G = depth into the hedge (0 outer .. 1 deep)
import os, sys, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh
from mathutils import Vector, Matrix, noise

HX, HZ, HY, RC = 1.03, .37, .86, .17          # half length, half depth, top, top corner radius
NODE = 'hedge_a'


def section(s):
    """shell section, s 0..1 from the front foot over the top to the back foot -> (z, y), outward normal (nz, ny)"""
    a = HY - RC; b = HZ - RC                                    # straight side height, straight top half width
    L = a + PI2 * RC / 2 + 2 * b + PI2 * RC / 2 + a
    d = s * L
    if d < a: return (HZ, d), (1.0, 0.0)
    d -= a
    q = PI2 * RC / 2
    if d < q:
        t = d / RC; return (b + RC * math.cos(t), a + RC * math.sin(t)), (math.cos(t), math.sin(t))
    d -= q
    if d < 2 * b: return (b - d, HY), (0.0, 1.0)
    d -= 2 * b
    if d < q:
        t = math.pi / 2 + d / RC; return (-b + RC * math.cos(t), a + RC * math.sin(t)), (math.cos(t), math.sin(t))
    d -= q
    return (-HZ, a - d), (-1.0, 0.0)


PI2 = math.pi


def lumps(p):
    return .035 * noise.fractal(Vector(p) * 3.3 + Vector((3.1, 7.7, 1.3)), .6, 2.0, 3) + .02 * noise.noise(Vector(p) * 8.1)


def body(g):
    NU, NV = 16, 13
    V, F = [], []
    for i in range(NU + 1):
        x = -HX + 2 * HX * i / NU
        for j in range(NV + 1):
            (z, y), (nz, ny) = section(j / NV)
            k = lumps((x, y, z)) - .03
            if j in (0, NV): k = -.03
            V.append((x, y + ny * k, z + nz * k))
    for i in range(NU):
        for j in range(NV):
            a = i * (NV + 1) + j; b = a + NV + 1
            F.append((a, a + 1, b + 1, b))
    for side, i in ((-1, 0), (1, NU)):                           # end caps (flat fan)
        c = len(V); V.append((side * HX, HY * .45, 0.0))
        for j in range(NV):
            a = i * (NV + 1) + j
            F.append((c, a, a + 1) if side > 0 else (c, a + 1, a))
    c = len(V); V.append((0.0, .0, 0.0))                          # bottom (closed, flat)
    F.append(tuple(i * (NV + 1) for i in range(NU + 1)) + tuple(i * (NV + 1) + NV for i in range(NU, -1, -1)))
    ob = g.mesh('body', V, F, 'hedge_body', node=NODE, smooth=True)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    return ob


def cards(g, n=118, seed=5):
    rng = random.Random(seed)
    V, F, UV, shell, col = [], [], [], [], []
    def card(p, nrm, size, depth):
        nrm = Vector(nrm).normalized()
        t = nrm.orthogonal().normalized()
        R = Matrix.Rotation(rng.uniform(0, 2 * math.pi), 3, nrm)
        t = R @ t
        tilt = Matrix.Rotation(rng.uniform(-.6, .6), 3, t) @ Matrix.Rotation(rng.uniform(-.6, .6), 3, nrm.cross(t))
        u = (tilt @ t).normalized(); w = (tilt @ nrm.cross(t)).normalized()
        c = Vector(p); h = size / 2; b = len(V); r = rng.random()
        for (su, sv), uv in (((-1, -1), (0, 0)), ((1, -1), (1, 0)), ((1, 1), (1, 1)), ((-1, 1), (0, 1))):
            q = c + u * su * h + w * sv * h
            q.y = max(q.y, .01)
            V.append(tuple(q)); shell.append(tuple(nrm)); col.append((r, depth))
        F.append((b, b + 1, b + 2, b + 3)); UV.extend([(0, 0), (1, 0), (1, 1), (0, 1)])
    for k in range(n):
        x = rng.uniform(-1.0, 1.0)
        s = rng.uniform(.04, .96)
        (z, y), (nz, ny) = section(s)
        d = rng.uniform(-.02, .05)
        k_ = lumps((x, y, z)) - .03 + d
        card((x, y + ny * k_, z + nz * k_), (rng.uniform(-.25, .25), ny + rng.uniform(-.2, .2), nz), rng.uniform(.24, .34), max(0.0, .05 - d) * 10)
    for side in (-1, 1):                                          # a few on each end (show where a run stops)
        for k in range(7):
            y = rng.uniform(.1, .8); z = rng.uniform(-.3, .3)
            card((side * (HX - .01), y, z), (side, rng.uniform(-.2, .3), z), rng.uniform(.24, .32), .3)
    ob = g.mesh('leaf', V, F, 'hedge_leaf', node=NODE, uvs=UV)
    ob['shell'] = 1
    me = ob.data
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, (r, d) in enumerate(col): ca.data[i].color = (r, min(1.0, d), 0.0, 1.0)
    return ob, shell


def build():
    g = K.Kit('hedge')
    g.mat('hedge_body').diffuse_color = (.03, .05, .02, 1)
    lm = g.mat('hedge_leaf'); lm.use_backface_culling = False; lm.blend_method = 'CLIP'
    lm.diffuse_color = (.05, .09, .03, 1)
    b = body(g)
    ca = b.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for d in ca.data: d.color = (.5, 1.0, 0.0, 1.0)
    lo, shell = cards(g)
    g.finish(angle=60)
    me = g.nodes[NODE].data
    me.calc_normals_split()
    # cards: shell normals (soft foliage light); the core keeps its own normals. Cards are the 'hedge_leaf' slot.
    li = [m.name.split('.')[0] for m in me.materials].index('hedge_leaf')
    lv = sorted({v for p in me.polygons if p.material_index == li for v in p.vertices})
    cen = {}
    ns = [tuple(l.normal) for l in me.loops]
    for p in me.polygons:
        if p.material_index != li: continue
        for lp in p.loop_indices:
            v = me.vertices[me.loops[lp].vertex_index].co
            e = K.b2g(v)                                         # engine frame: outward from the hedge axis, flattened on top
            (z, y) = (e[2], e[1])
            nrm = Vector((0.0, max(0.0, y - (HY - RC - .1)) * 2.2, z / HZ)).normalized()
            nb = K.g2b(tuple(nrm)); ns[lp] = tuple(nb)
    me.normals_split_custom_set(ns)
    return g


if __name__ == '__main__':
    g = build()
    K.run(g, bake_kw=False)
