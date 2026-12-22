# ruins_kit.py — SKW story 4 ruined street kit (mod_ruins.js build(): the facade bays of the 10 BLD blocks, their tops, the
# hanging slabs, rubble heaps and the 3 loose concrete chunk kinds).  Geometry only: no bake, no UVs, no images.
# games: skw
# budget: 30000 0.45
# maps: 512
# Every node is an EMPTY at the code's local origin + '<node>_mesh' (code frames kept, so mod_ruins swaps its procedural batch for an
# InstancedMesh of the node with the same instance matrices, like palace_set / village_house):
#   bay frame (bay_a bay_a2 bay_b bay_c shop top_ok top_broken): origin = bay corner on the OUTER wall face at the floor (code
#     at(i, j*SH)), +X along the facade 0..BW 3.4, +Y up 0..SH 2.9, +Z out to the street (room at z -WT .24 .. -DEP 6.6).
#     Pier x -.03...52, slab band y -.1...17 (z -.28...09), spandrel to .92, window .92..2.3, lintel to SH-.1 (code bays[0..2], shop, tops)
#     bay_a  intact: aluminium sliding window (2 sashes, some panes), sill, plaster        bay_a2 intact: frame torn out, AC unit
#     bay_b  damaged: bitten spandrel + lintel, exposed rebar, hanging sash, debris        bay_c  wall blown out: pier + band only, rebar
#     shop   ground-floor shop: fascia (sign at z .15 and shutter at z -.06 stay procedural), storefront frame remains, shelves
#     top_ok roof slab + parapet + coping                                                  top_broken  broken top storey stubs + rebar
#   hang   hanging slab: origin = hinge, slab x +-BW/2, y -.1...12, reaching +Z DEP*.85; rebar mat at the hinge (code hang batch)
#   heap   rubble heap, unit size (r 1 at the foot, 1 high), the code scales it (trsS 2.6-3.6, .9-3, 2.4-3.4)
#   chunk0 chunk1 chunk2   loose concrete lumps about the centre, extents ~ +-.6 x +-.4 x +-.5 (code pill [.6,.4,.5]); 2 has rebar
#   sandbag sandbag2   filled hessian bag lying along X (code pill [.28,.078,.165]: .56 x .156 x .33, centre origin), tied end at -X
# One glTF material 'ruins_kit'; COLOR_0 (per corner) carries R = soot (0..1), G = surface kind / 15, B = per-piece random (.1-.9, 0 = big part):
#   0 painted render · 1 raw / broken concrete · 2 interior plaster · 3 rebar · 4 aluminium frame · 5 glass · 6 trim paint · 7 dark · 8 bag · 9 twine
# (mod_ruins shades the kinds with the common concrete / plaster / rock / metal tileables, triplanar in world space).
import os, sys, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh
from mathutils import Vector, Matrix, noise

BW, SH, DEP, WT = 3.4, 2.9, 6.6, .24
KIND = {'paint': 0, 'conc': 1, 'inner': 2, 'rebar': 3, 'alu': 4, 'glass': 5, 'trim': 6, 'dark': 7, 'bag': 8, 'rope': 9}
KN = 15.0                                   # G = kind / KN
SOOT = {}                                   # node -> soot amount on the interior kinds (R channel)
L = lambda a, b, t: a + (b - a) * t


# ──────────────────────────────────────────── primitives (engine frame) ────────────────────────────────────────────
def box(g, x0, y0, z0, x1, y1, z1, mat, node, bevel=0.0):
    return g.box('b', ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), mat, node=node, bevel=bevel, segs=1)


def quad(g, P, mat, node, two=False):
    """flat polygon (engine points, CCW seen from the front); two = add the back face 2 mm behind"""
    ob = g.mesh('q', P, [tuple(range(len(P)))], mat, node=node)
    if two:
        a, b, c = Vector(P[0]), Vector(P[1]), Vector(P[2])
        n = (b - a).cross(c - a).normalized() * -.002
        g.mesh('q', [tuple(Vector(p) + n) for p in P], [tuple(reversed(range(len(P))))], mat, node=node)
    return ob


def rod(g, pts, r, node, mat='rebar'):
    return g.tube('r', pts, r, mat, node=node, res=4)


def _h(p):
    x = math.sin(p.x * 12.9898 + p.y * 78.233 + p.z * 37.719) * 43758.5453
    return x - math.floor(x)


def lump(g, c, r, seed, node, mat='conc', sub=2, amp=.32, freq=1.7, cuts=0, rot=0.0, jag=0.0, jf=4.5):
    """angular rock / broken concrete lump: noisy icosphere (+ jag: voronoi-cell steps = chunky fracture) + flat fracture planes;
    c centre, r = (rx, ry, rz)"""
    rng = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    off = Vector((seed * 3.17, seed * 1.93, seed * 2.71))
    for v in bm.verts:
        d = v.co.normalized()
        n = noise.fractal(d * freq + off, .7, 2.1, 3)
        cr = noise.noise(d * freq * 1.7 + off * 1.3, noise_basis='VORONOI_F2F1')
        k = 1 + amp * max(-.7, min(.7, n)) - amp * .5 * cr
        if jag:
            dist, pts = noise.voronoi(d * jf + off, distance_metric='DISTANCE', exponent=2.5)
            k += jag * (_h(pts[0]) - .5) + jag * .35 * (_h(pts[1]) - .5) * min(1.0, (dist[1] - dist[0]) * 4)
        v.co = d * k
    for _ in range(cuts):                                             # flat fracture faces (vertices beyond a plane pushed onto it)
        nrm = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))).normalized()
        o = rng.uniform(.55, .8)
        for v in bm.verts:
            d = v.co.dot(nrm) - o
            if d > 0: v.co -= nrm * d * .92
    ca, sa = math.cos(rot), math.sin(rot)
    for v in bm.verts:
        x, y, z = v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]
        x, z = x * ca - z * sa, x * sa + z * ca
        v.co = K.g2b((c[0] + x, c[1] + y, c[2] + z))
    return g._mk('l', bm, mat, node, 0.0, 1, smooth=False)


def bite(g, target, c, r, seed, sub=3, amp=.3, freq=1.6):
    """jagged break: boolean difference with a chunky noisy lump; the fracture faces become raw concrete (material transfer)"""
    cut = lump(g, c, r, seed, target_node(g, target), mat='conc', sub=sub, amp=amp, freq=freq, jag=.42, jf=3.2 + 1.2 * max(r))
    m = target.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = cut
    m.material_mode = 'TRANSFER'
    with bpy.context.temp_override(object=target, active_object=target):
        bpy.ops.object.modifier_apply(modifier='b')
    g.drop(cut)
    return target


def target_node(g, ob):
    for o in g.objs:
        if o[0] is ob: return o[1]
    return 'tmp'


def jag(x0, x1, y, amp, n, seed):
    """jagged horizontal edge points from x0 to x1 around height y"""
    rng = random.Random(seed)
    return [(L(x0, x1, i / n), y + (rng.uniform(-amp, amp) if 0 < i < n else 0)) for i in range(n + 1)]


def shard(g, node, x0, y0, x1, y1, z, corner, size, seed):
    """broken glass left in a sash corner: polygon from the corner with a jagged inner edge (two-sided)"""
    rng = random.Random(seed)
    w, h = (x1 - x0) * size, (y1 - y0) * size * rng.uniform(.7, 1.3)
    sx, sy = (1, 1) if corner in (0, 3) else (-1, 1)
    if corner >= 2: sy = -1
    cx, cy = (x0 if sx > 0 else x1), (y0 if sy > 0 else y1)
    pts = [(cx, cy), (cx + sx * w, cy)]
    k = rng.randint(2, 4)
    for i in range(1, k + 1):
        t = i / (k + 1)
        rr = rng.uniform(.35, 1.0)
        pts.append((cx + sx * w * (1 - t) * rr, cy + sy * h * t * rr))
    pts.append((cx, cy + sy * h))
    P = [(p[0], p[1], z) for p in pts]
    if sx * sy < 0: P = list(reversed(P))
    quad(g, P, 'glass', node, two=True)


# ──────────────────────────────────────────── bay parts ────────────────────────────────────────────
def room(g, node, back_door=True):
    """floor slab (its underside = the ceiling of the bay below), back wall, partition at x 0"""
    box(g, 0, -.12, -DEP, BW, .16, -WT - .03, 'inner', node)
    box(g, 0, .16, -DEP - .12, BW, SH - .12, -DEP, 'inner', node)
    box(g, -.05, .16, -DEP, .05, SH - .12, -WT, 'inner', node)
    if back_door:                                                     # dark doorway into the flat behind
        quad(g, [(2.15, .17, -DEP + .004), (3.05, .17, -DEP + .004), (3.05, 2.15, -DEP + .004), (2.15, 2.15, -DEP + .004)], 'dark', node)
        for x0, x1, y0, y1 in ((2.07, 2.15, .16, 2.2), (3.05, 3.13, .16, 2.2), (2.07, 3.13, 2.15, 2.23)):
            box(g, x0, y0, -DEP, x1, y1, -DEP + .03, 'inner', node)


def band(g, node, broken=0, seed=0):
    """slab edge band: painted trim with a drip under the lip"""
    ob = box(g, -.02, -.1, -WT - .04, BW + .02, .17, .09, 'trim', node, bevel=.012 if not broken else 0)
    box(g, -.02, -.14, .02, BW + .02, -.1, .07, 'trim', node)
    if broken:
        rng = random.Random(seed)
        for k in range(broken):
            x = rng.uniform(.4, BW - .3)
            bite(g, ob, (x, .17 if k % 2 else -.1, .09), (rng.uniform(.25, .5), rng.uniform(.12, .2), rng.uniform(.12, .22)), seed * 10 + k, sub=2)
    return ob


def pier(g, node, chew=0, seed=0):
    ob = box(g, -.03, .17, -WT, .52, SH - .1, 0, 'paint', node, bevel=.01 if not chew else 0)
    box(g, .46, .17, -WT - .02, .52, SH - .1, -WT, 'paint', node)
    if chew:
        rng = random.Random(seed)
        for k in range(chew):
            y = rng.uniform(.6, SH - .6)
            bite(g, ob, (.52 if k % 2 == 0 else .1, y, .02), (rng.uniform(.12, .22), rng.uniform(.25, .5), rng.uniform(.1, .16)), seed * 7 + k)
    return ob


def sill(g, node, x0=.52, x1=BW - .03):
    box(g, x0 - .04, .9, -.12, x1 + .04, .96, .05, 'trim', node)
    box(g, x0 - .04, .885, .02, x1 + .04, .9, .05, 'trim', node)


def frame(g, node, x0=.52, x1=BW - .03, y0=.92, y1=2.3, z=-.1, panes=(1, 0, 1, 0), seed=1, hang=False):
    """aluminium sliding window: outer frame + 2 sashes (left at z, right 3 cm behind) + glass (whole, shards or none)"""
    f, d = .05, .07
    box(g, x0, y0, z - d, x0 + f, y1, z, 'alu', node)
    box(g, x1 - f, y0, z - d, x1, y1, z, 'alu', node)
    box(g, x0, y1 - f, z - d, x1, y1, z, 'alu', node)
    box(g, x0, y0, z - d, x1, y0 + .035, z, 'alu', node)
    xm = (x0 + x1) / 2
    rng = random.Random(seed)
    for k, (sa, sb, zz) in enumerate(((x0 + f, xm + .03, z - .012), (xm - .03, x1 - f, z - .045))):
        if hang and k == 1: continue
        s = .04; ya, yb = y0 + .035, y1 - f
        for (a, b, c, e) in ((sa, ya, sa + s, yb), (sb - s, ya, sb, yb), (sa, yb - s, sb, yb), (sa, ya, sb, ya + s)):
            box(g, a, b, zz - .028, c, e, zz, 'alu', node)
        gx0, gx1, gy0, gy1, gz = sa + s, sb - s, ya + s, yb - s, zz - .014
        p = panes[k] if k < len(panes) else 0
        if p == 1:
            quad(g, [(gx0, gy0, gz), (gx1, gy0, gz), (gx1, gy1, gz), (gx0, gy1, gz)], 'glass', node, two=True)
        elif p == 2:
            for cn in range(4):
                if rng.random() < .7: shard(g, node, gx0, gy0, gx1, gy1, gz, cn, rng.uniform(.25, .5), seed * 13 + cn + k * 5)
    if hang:                                                          # right sash torn loose, hanging askew from the head
        s = .04; w, h = (x1 - f) - (xm - .03), (y1 - f) - (y0 + .035)
        R = Matrix.Rotation(-.5, 3, 'Z') @ Matrix.Rotation(.35, 3, 'X')
        pv = Vector((x1 - f, y1 - f, z + .02))
        for (a, b, c, e) in ((0, 0, s, h), (w - s, 0, w, h), (0, h - s, w, h), (0, 0, w, s)):
            ob = box(g, -w + a, -h + b, -.028, -w + c, -h + e, 0, 'alu', node)
            g.deform(ob, lambda p: tuple(pv + R @ Vector(p)))
        P = [(-w + .2, -h + .3, -.014), (-.3, -h + .5, -.014), (-.5, -.4, -.014)]
        ob = quad(g, P, 'glass', node, two=True)
        for o in g.objs[-2:]: g.deform(o[0], lambda p: tuple(pv + R @ Vector(p)))


def lintel(g, node, x0=.5, x1=BW - .02):
    return box(g, x0, 2.3, -WT, x1, SH - .1, 0, 'paint', node)


def spandrel(g, node, x0=.5, x1=BW - .02, y1=.92):
    return box(g, x0, .17, -WT, x1, y1, 0, 'paint', node)


def rebar_fan(g, node, x0, x1, y, z, n, dy, dz, seed, r=.007):
    """bent bars sticking out of a break: from (x, y, z) towards (+dz out, dy up/down), each a little different"""
    rng = random.Random(seed)
    for k in range(n):
        x = L(x0, x1, (k + .5) / n) + rng.uniform(-.04, .04)
        ln = rng.uniform(.6, 1.3)
        pts = [(x, y, z - .08)]
        for t in (.35, .7, 1.0):
            pts.append((x + rng.uniform(-.05, .05) * t, y + dy * ln * t * t + rng.uniform(-.03, .03), z + dz * ln * t))
        rod(g, pts, r, node)


def debris(g, node, area, n, seed, smin=.05, smax=.16, y=.16):
    """loose broken lumps lying on a floor: area = (x0, x1, z0, z1)"""
    rng = random.Random(seed)
    for k in range(n):
        s = rng.uniform(smin, smax)
        x, z = rng.uniform(area[0], area[1]), rng.uniform(area[2], area[3])
        lump(g, (x, y + s * .35, z), (s * rng.uniform(.9, 1.6), s * rng.uniform(.45, .75), s * rng.uniform(.8, 1.3)), seed * 31 + k, node, sub=1, amp=.2, cuts=2, rot=rng.uniform(0, 6))


def ac_unit(g, node, x, y, seed=0):
    """outdoor air-conditioner unit on a steel bracket under the window (z out from the facade)"""
    box(g, x - .4, y, .06, x + .4, y + .55, .34, 'trim', node, bevel=.01)
    box(g, x - .3, y + .08, .34, x + .3, y + .5, .35, 'dark', node)
    for k in range(5):
        box(g, x - .3, y + .1 + k * .085, .345, x + .3, y + .115 + k * .085, .36, 'alu', node)
    for sx in (-1, 1):
        rod(g, [(x + sx * .3, y - .02, .0), (x + sx * .3, y - .02, .38)], .012, node, mat='alu')
        rod(g, [(x + sx * .3, y - .35, .0), (x + sx * .3, y - .02, .36)], .01, node, mat='alu')
    rod(g, [(x + .25, y + .3, .06), (x + .45, y + .3, .03), (x + .55, y + 1.2, .03), (x + .55, y + 1.9, -.05)], .012, node, mat='trim')


# ──────────────────────────────────────────── nodes ────────────────────────────────────────────
def bay_a(g, node='bay_a'):
    pier(g, node); spandrel(g, node); lintel(g, node); band(g, node); room(g, node); sill(g, node)
    frame(g, node, panes=(1, 2), seed=3)
    SOOT[node] = .1


def bay_a2(g, node='bay_a2'):
    pier(g, node); spandrel(g, node); lintel(g, node); band(g, node); room(g, node); sill(g, node)
    f = .05                                                           # frame torn out: outer frame only, bent head, one sash stile
    box(g, .52, .92, -.17, .57, 2.3, -.1, 'alu', node); box(g, BW - .08, .92, -.17, BW - .03, 1.7, -.1, 'alu', node)
    rod(g, [(.55, 2.27, -.13), (1.5, 2.25, -.12), (2.4, 2.1, -.05), (2.9, 1.85, .05)], .02, node, mat='alu')
    box(g, .52, .92, -.17, BW - .03, .955, -.1, 'alu', node)
    ac_unit(g, node, 2.2, .35)
    debris(g, node, (.7, 3.0, -1.8, -.5), 4, 21)
    SOOT[node] = .35


def bay_b(g, node='bay_b'):
    pier(g, node, chew=1, seed=4); band(g, node, broken=1, seed=5); room(g, node);
    sp = spandrel(g, node)
    bite(g, sp, (2.35, .95, -.1), (.85, .55, .3), 41)
    bite(g, sp, (1.35, .98, -.1), (.35, .25, .3), 42)
    li = lintel(g, node)
    bite(g, li, (1.05, 2.25, -.1), (.6, .32, .3), 43)
    bite(g, li, (2.9, 2.32, -.1), (.35, .2, .3), 44)
    sill(g, node, .52, 1.25)
    frame(g, node, panes=(2, 0), seed=7, hang=True)
    rebar_fan(g, node, 1.75, 2.95, .62, -.12, 5, .35, .25, 45)
    rebar_fan(g, node, .75, 1.4, 2.42, -.12, 4, -.4, .3, 46)
    debris(g, node, (.8, 3.1, -2.2, -.3), 7, 47)
    debris(g, node, (1.6, 2.9, -.05, .05), 2, 48, .05, .09, .62)
    SOOT[node] = .55


def bay_c(g, node='bay_c'):
    pier(g, node, chew=3, seed=8); band(g, node, broken=3, seed=9); room(g, node, back_door=False)
    st = spandrel(g, node, .5, 1.4, .55)
    bite(g, st, (1.45, .6, -.1), (.45, .35, .3), 51)
    li = box(g, .5, 2.55, -WT, 1.2, SH - .1, 0, 'paint', node)
    bite(g, li, (1.25, 2.5, -.1), (.35, .25, .3), 52)
    rebar_fan(g, node, .9, 3.2, SH - .12, -.1, 8, -.55, .18, 53)
    rebar_fan(g, node, 1.3, 3.2, .18, -.1, 6, .3, .22, 54)
    debris(g, node, (.4, 3.2, -3.5, -.2), 12, 55, .06, .22)
    lump(g, (2.2, .25, -1.4), (.6, .22, .45), 56, node, sub=2, amp=.3, rot=.4)
    SOOT[node] = 1.0


def shop(g, node='shop'):
    box(g, -.03, .12, -WT, .42, SH - .1, 0, 'paint', node, bevel=.01)
    box(g, .4, 2.4, -WT, BW - .02, SH - .1, 0, 'paint', node)
    box(g, .4, 2.3, -.24, BW - .02, 2.4, -.04, 'dark', node)          # shutter box underside
    box(g, .4, 0, -.1, BW, .12, .05, 'conc', node)                    # kerb
    box(g, 0, -.12, -DEP, BW, .14, -.1, 'inner', node)                # shop floor
    box(g, 0, .14, -DEP - .12, BW, SH - .12, -DEP, 'inner', node)
    box(g, -.05, .14, -DEP, .05, SH - .12, -WT, 'inner', node)
    z = -.2                                                           # storefront frame: transom, 2 mullions, bottom rail (glass gone)
    box(g, .42, 2.2, z - .06, BW - .03, 2.26, z, 'alu', node)
    for x in (1.35, 2.45):
        box(g, x - .025, .12, z - .06, x + .025, 2.2, z, 'alu', node)
    box(g, .42, .12, z - .06, 1.32, .2, z, 'alu', node)
    rod(g, [(2.5, .2, z - .03), (2.9, .22, z + .1), (3.3, .35, z + .25)], .02, node, mat='alu')
    rng = random.Random(61)
    for k in range(3):                                                # shelving units against the side + back
        x0, zc = .5 + k * 1.0, -2.2 - k * 1.3
        box(g, x0, .14, zc - .25, x0 + .8, 1.6, zc + .25, 'dark', node)
        for y in (.5, .95, 1.4):
            box(g, x0 - .02, y, zc - .27, x0 + .82, y + .03, zc + .27, 'alu', node)
    box(g, 1.2, .14, -5.4, 3.2, 1.0, -4.8, 'trim', node)              # counter
    debris(g, node, (.6, 3.1, -3.0, -.4), 6, 62, .05, .14, .14)
    shard(g, node, 1.4, .2, 2.42, 2.2, z - .03, 0, .45, 63)
    shard(g, node, .45, .2, 1.32, 2.2, z - .03, 3, .35, 64)
    SOOT[node] = .5


def top_ok(g, node='top_ok'):
    band(g, node)
    box(g, 0, -.12, -DEP, BW, .16, -WT - .03, 'conc', node)
    box(g, -.03, .17, -WT, BW + .03, 1.0, 0, 'paint', node)
    box(g, -.05, 1.0, -WT - .03, BW + .05, 1.07, .04, 'trim', node, bevel=.01)
    box(g, -.03, .16, -WT - .12, BW + .03, .3, -WT, 'conc', node)      # roof upstand inside the parapet
    SOOT[node] = 0


def top_broken(g, node='top_broken'):
    band(g, node, broken=2, seed=71)
    sl = box(g, 0, -.12, -DEP, BW, .16, -WT - .03, 'conc', node)
    bite(g, sl, (2.4, .1, -3.6), (1.2, .4, 1.6), 72)
    w = box(g, -.03, .17, -WT, 1.3, 1.5, 0, 'paint', node)
    bite(g, w, (1.3, 1.4, -.1), (.55, .7, .3), 73)
    w2 = box(g, 2.2, .17, -WT, BW + .02, .75, 0, 'paint', node)
    bite(g, w2, (2.4, .8, -.1), (.4, .3, .3), 74)
    rebar_fan(g, node, .3, 3.2, .2, -.12, 9, .6, -.05, 75)
    rebar_fan(g, node, .1, 1.1, 1.3, -.1, 3, .5, .05, 76)
    debris(g, node, (.3, 3.2, -3.0, -.4), 8, 77, .07, .2)
    SOOT[node] = .4


def hang(g, node='hang'):
    sl = box(g, -BW / 2, -.1, 0, BW / 2, .12, DEP * .85, 'conc', node)
    bite(g, sl, (1.2, 0, DEP * .85), (1.0, .4, .9), 81)
    bite(g, sl, (-.9, 0, DEP * .85 + .2), (.8, .4, .7), 82)
    bite(g, sl, (-1.75, 0, 2.6), (.35, .4, .8), 83)
    box(g, -BW / 2, -.1, 0, BW / 2, -.06, DEP * .6, 'inner', node)    # ceiling plaster skin on the underside
    rng = random.Random(84)
    for k in range(9):                                                # the mat at the hinge (code: x -1.5 + k*.37, back .6, down .3)
        x = -1.5 + k * .37
        pts = [(x, .0, .25)] + [(x + .05 * math.sin(t * 7 + k), -.02 - .3 * t * t + rng.uniform(-.02, .02), -.6 * t) for t in (.3, .6, 1.0)]
        rod(g, pts, .008, node)
    for k in range(4):
        z = DEP * .85 - .3 + rng.uniform(-.2, .3)
        rod(g, [(-1.0 + k * .6, .0, z - .3), (-1.0 + k * .6 + .05, .02, z + .2), (-.95 + k * .6, -.15, z + .55)], .007, node)
    debris(g, node, (-1.4, 1.2, .5, 3.5), 5, 85, .05, .14, .12)


def heap(g, node='heap'):
    """unit rubble mound: noisy base + angular chunks + slab fragments + bars"""
    bm = bmesh.new()
    NU, NV = 44, 11
    off = Vector((5.1, 2.3, 7.7))
    rows = []
    for j in range(NV + 1):
        v = j / NV
        row = []
        for i in range(NU):
            a = i / NU * 2 * math.pi
            r = (1 - v ** 1.6 * .92) * (1 + .16 * math.sin(a * 3 + 1) + .08 * math.sin(a * 7))
            p = Vector((r * math.cos(a), v ** .8 * .85, r * math.sin(a)))
            n = noise.fractal(p * 3.1 + off, .6, 2.0, 3) + .6 * noise.noise(p * 7.3 + off, noise_basis='VORONOI_F2F1')
            p = Vector((p.x * (1 + .12 * n), p.y + .1 * n * (1 - v * .4), p.z * (1 + .12 * n)))
            if j == 0: p.y = -.05
            row.append(bm.verts.new(K.g2b(tuple(p))))
        rows.append(row)
    for j in range(NV):
        for i in range(NU):
            a, b, c, d = rows[j][i], rows[j][(i + 1) % NU], rows[j + 1][(i + 1) % NU], rows[j + 1][i]
            bm.faces.new((a, d, c, b))
    top = bm.verts.new(K.g2b((0, .9, 0)))
    for i in range(NU): bm.faces.new((rows[NV][(i + 1) % NU], rows[NV][i], top))
    ob = g._mk('mound', bm, 'conc', node, 0.0, 1, smooth=False)
    rng = random.Random(91)
    hgt = lambda r: max(0.0, .85 * (1 - min(r, 1.0) ** 1.6 * .92) ** 1.2)
    for k in range(58):                                               # chunks sitting in the surface
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(0, 1.0) ** .6
        x, z = r * math.cos(a), r * math.sin(a); y = hgt(r)
        s = rng.uniform(.04, .16) * (1.3 if r < .5 else 1)
        kind = 'paint' if rng.random() < .22 else 'conc'
        lump(g, (x, y + s * .1, z), (s * rng.uniform(.9, 1.7), s * rng.uniform(.4, .8), s * rng.uniform(.8, 1.4)), 900 + k, node, mat=kind, sub=1, amp=.2, cuts=2, rot=rng.uniform(0, 6))
    for k in range(6):                                                # slab fragments leaning in the pile
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(.2, .8)
        x, z = r * math.cos(a), r * math.sin(a); y = hgt(r)
        ob2 = box(g, -.22, -.03, -.16, .22, .03, .16, 'conc' if k % 2 else 'paint', node)
        R = Matrix.Rotation(rng.uniform(-.7, .7), 3, 'X') @ Matrix.Rotation(rng.uniform(-.6, .6), 3, 'Z') @ Matrix.Rotation(a, 3, 'Y')
        g.deform(ob2, lambda p, R=R, x=x, y=y, z=z: tuple(Vector((x, y + .03, z)) + R @ Vector(p)))
    for k in range(6):                                                # bars poking out
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(.1, .7)
        x, z = r * math.cos(a), r * math.sin(a); y = hgt(r)
        d = Vector((math.cos(a) * rng.uniform(.1, .4), rng.uniform(.3, .6), math.sin(a) * rng.uniform(.1, .4)))
        rod(g, [(x, y - .1, z), (x + d.x * .5, y + d.y * .5, z + d.z * .5), (x + d.x + rng.uniform(-.1, .1), y + d.y * .8, z + d.z)], .006, node)


def chunks(g):
    lump(g, (0, 0, 0), (.6, .4, .5), 101, 'chunk0', sub=2, amp=.3, cuts=3)
    box(g, -.55, -.12, -.45, .55, .12, .45, 'conc', 'chunk1')
    ob = g.objs[-1][0]
    for k, (c, r) in enumerate((((.6, .05, .1), (.35, .3, .45)), ((-.3, .1, -.5), (.4, .3, .25)), ((-.55, 0, .3), (.25, .3, .3)))):
        bite(g, ob, c, r, 110 + k)
    for k in range(3):
        rod(g, [(.25 - k * .2, 0, .3), (.3 - k * .2, .02, .55), (.38 - k * .2, .08, .75)], .008, 'chunk1')
    lump(g, (0, 0, 0), (.55, .38, .45), 121, 'chunk2', sub=2, amp=.35)
    for k in range(4):
        rod(g, [(-.3 + k * .2, .1, .1), (-.3 + k * .2, .45, .1 * math.sin(k)), (-.28 + k * .2 + .1 * math.sin(k * 2), .7, .15)], .012, 'chunk2')


def sandbag(g, node, var=0):
    """hessian sandbag lying along X, centre origin: .56 x .156 x .33 (code pill), tied neck + flap at -X, sewn seam at +X,
    top sagging between the ends, creases"""
    rng = random.Random(201 + var)
    rows, N, M = [], 14, 12
    for k in range(N + 1):
        t = k / N
        x = -.28 + .56 * t
        a = math.sin(math.pi * min(1.0, t * 1.04)) ** .42           # ends pinch (the tied end harder)
        if t < .5: a *= .82 + .18 * min(1.0, t * 6)
        hz, hy = .165 * (.55 + .45 * a), .078 * (.35 + .65 * a)
        sec = []
        for j in range(M):
            th = 2 * math.pi * j / M
            c, sn = math.cos(th), math.sin(th)
            z = hz * math.copysign(abs(c) ** .6, c)
            y = hy * math.copysign(abs(sn) ** .8, sn)
            if sn > 0: y -= .018 * (1 - (z / hz) ** 2) * 4 * t * (1 - t) * (1 + .5 * var)
            if sn < 0: y = max(y, -.078)
            sec.append((x, y, z))
        rows.append(sec)
    V, F = [], []
    for sec in rows: V.extend(sec)
    for k in range(N):
        for j in range(M):
            a = k * M + j; b = k * M + (j + 1) % M
            F.append((a, b, b + M, a + M))
    for end, k in ((0, 0), (1, N)):
        c = len(V); V.append(tuple(sum(v[i] for v in rows[k]) / M for i in range(3)))
        for j in range(M):
            a, b = k * M + j, k * M + (j + 1) % M
            F.append((c, b, a) if end == 0 else (c, a, b))
    ph = rng.uniform(0, 6)
    def wr(p):
        x, y, z = p
        w = .006 * math.sin(31 * x + 17 * z + ph) + .004 * math.sin(53 * z - 23 * x + 2 * ph) + .003 * math.sin(90 * x + 40 * y)
        return (x, y + w * (1 if y > 0 else .3), z * (1 + .5 * w))
    ob = g.mesh('bag', [wr(v) for v in V], F, 'bag', node=node, smooth=True)
    ob.data.auto_smooth_angle = math.radians(85)                     # soft cloth: no hard creases between the loft facets
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    g.cyl('neck', (-.27, .0, .0), (-.33, .005, .01), .035, 'bag', segs=8, node=node, bevel=0, r1=.022)
    ob2 = box(g, -.42, -.012, -.05, -.32, .012, .05, 'bag', node)
    g.deform(ob2, lambda p: (p[0], p[1] - .35 * (-.32 - p[0]) - .02, p[2] + .02 * var))
    g.ring('tie', (-.31, .003, .005), 'x', .03, .005, 'rope', node=node, segs=8, rsegs=4)
    box(g, .265, -.02, -.12, .275, .02, .12, 'bag', node)          # sewn seam lip


# ──────────────────────────────────────────── kinds -> COLOR_0, one material ────────────────────────────────────────────
def encode(g):
    one = bpy.data.materials.new('ruins_kit'); one.use_nodes = True; one.use_backface_culling = True
    for node, ob in g.nodes.items():
        me = ob.data
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])      # tubes bring UVs: no UVs / tangents in the glb
        names = [m.name.split('.')[0] if m else 'conc' for m in me.materials]
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        sootn = SOOT.get(node, .2)
        pid = me.attributes.get('pid')
        for p in me.polygons:
            nm = names[p.material_index] if p.material_index < len(names) else 'conc'
            k = KIND.get(nm, 1)
            s = sootn if k in (1, 2, 7) else sootn * .5
            pv = pid.data[p.index].value if pid else 0.0
            for li in p.loop_indices: ca.data[li].color = (s, k / KN, pv, 1.0)
        me.color_attributes.active_color = ca
        try: me.color_attributes.render_color_index = me.color_attributes.find('Col')
        except Exception: pass
        if pid: me.attributes.remove(pid)
        me.materials.clear(); me.materials.append(one)


def build():
    g = K.Kit('ruins_kit')
    for nm, c in (('paint', (.7, .66, .58)), ('conc', (.5, .49, .46)), ('inner', (.4, .37, .33)), ('rebar', (.25, .12, .06)), ('alu', (.55, .56, .57)),
                  ('glass', (.05, .06, .07)), ('trim', (.78, .76, .7)), ('dark', (.03, .03, .03)), ('bag', (.37, .35, .26)), ('rope', (.3, .27, .2))):
        m = g.mat(nm); m.diffuse_color = (*c, 1)
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs: bs.inputs['Base Color'].default_value = (*c, 1)
    bay_a(g); bay_a2(g); bay_b(g); bay_c(g); shop(g); top_ok(g); top_broken(g); hang(g); heap(g); chunks(g)
    sandbag(g, 'sandbag', 0); sandbag(g, 'sandbag2', 1)
    rng = random.Random(7)
    for ob, *_ in g.objs:                                             # per-piece random (B channel, .1-.9): colour variation of loose lumps; 0 = big parts
        a = ob.data.attributes.new('pid', 'FLOAT', 'FACE'); v = .1 + .8 * rng.random() if ob.name.startswith('l') else 0.0
        for d in a.data: d.value = v
    g.finish(angle=40)
    return g


def preview(g, out):
    """review renders (RK_PREVIEW=<dir>): every node laid out in a row, low-sun Cycles, 2 views"""
    sc = g.scene; K._cycles(sc); sc.cycles.samples = 24
    sc.render.resolution_x, sc.render.resolution_y = 1600, 700
    order = ['bay_a', 'bay_a2', 'bay_b', 'bay_c', 'shop', 'top_ok', 'top_broken', 'hang', 'heap', 'chunk0', 'chunk1', 'chunk2']
    for i, n in enumerate(order):
        e = g.nodes[n].parent; e.location = (i * 4.2 - 22, 0, 0)
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .6, 1)
    wd.node_tree.nodes['Background'].inputs[1].default_value = .5
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = 4; lo = bpy.data.objects.new('sun', ld); sc.collection.objects.link(lo)
    lo.rotation_euler = (math.radians(70), 0, math.radians(-30))
    cd = bpy.data.cameras.new('c'); cd.lens = 28; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
    for k, (loc, tgt) in enumerate((((-2, -17, 4), (-2, 0, 1.4)), ((-12, -6, 2.2), (-17, 0, 1.4)), ((7, -7, 3), (11, 0, .6)))):
        cam.location = loc; cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, 'rk_%d.png' % k); bpy.ops.render.render(write_still=True)
    for n in order: g.nodes[n].parent.location = (0, 0, 0)


if __name__ == '__main__':
    g = build()
    if os.environ.get('RK_PREVIEW'):
        preview(g, os.environ['RK_PREVIEW'])
    else:
        encode(g)
        K.run(g, bake_kw=False)
