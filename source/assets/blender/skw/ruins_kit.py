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
#   E9 (facade variety, same bay frame; mod_ruins picks them per building / bay / floor by a fixed hash):
#     bay_d  balcony: cantilever slab, parapet + steel railing (one stretch bent out), sliding door, laundry, AC unit, pot
#     bay_e  lower-floor window: welded grille, left sash boarded with plywood, curtain blown out over the sill
#     bay_f  shell hole through the spandrel + slab edge + floor, spall ring, rebar mesh bent in, slab piece hanging, panes shattered
#     shop2  rolling shutter down (slats in the shader), blast bulge, corner peeled up      shop3  glazed shopfront, posters, fridges, A-frame
#     skirt  debris spill along a facade base (wall face origin, +Z out ~1.8 m)              litter kerb litter patch ~3 x 1.4 m (centre origin)
# One glTF material 'ruins_kit'; COLOR_0 (per corner) carries R = soot (0..1), G = surface kind / 15, B = per-piece random (.1-.9, 0 = big part):
#   0 painted render · 1 raw / broken concrete · 2 interior plaster · 3 rebar · 4 aluminium frame · 5 glass · 6 trim paint · 7 dark · 8 bag · 9 twine
#   E9: kind 6 with B > .15 = sub-kinds (SUBB): .2 plywood · .3 laundry · .4 curtain · .5 painted steel · .6 plastic panel · .7 shutter · .8 paper
# (mod_ruins shades the kinds with the common concrete / plaster / rock / metal tileables, triplanar in world space).
import os, sys, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh
from mathutils import Vector, Matrix, noise

BW, SH, DEP, WT = 3.4, 2.9, 6.6, .24
KIND = {'paint': 0, 'conc': 1, 'inner': 2, 'rebar': 3, 'alu': 4, 'glass': 5, 'trim': 6, 'dark': 7, 'bag': 8, 'rope': 9}
KN = 15.0                                   # G = kind / KN
SUBB = {'wood': .2, 'cloth': .3, 'curtain': .4, 'steel': .5, 'panel': .6, 'shut': .7, 'paper': .8}   # E9: sub-kinds on kind 6 (trim) via B
SOOT = {}                                   # node -> soot amount on the interior kinds (R channel)
L = lambda a, b, t: a + (b - a) * t


# ──────────────────────────────────────────── primitives (engine frame) ────────────────────────────────────────────
def box(g, x0, y0, z0, x1, y1, z1, mat, node, bevel=0.0, soft=False):
    """soft (E9) = smooth-shaded, 8 shared corners instead of 24 (small bars / frames / boxes only)"""
    ob = g.box('b', ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), mat, node=node, bevel=bevel, segs=1)
    if soft:
        ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons)); ob.data.auto_smooth_angle = math.radians(120)
    return ob


def quad(g, P, mat, node, two=False):
    """flat polygon (engine points, CCW seen from the front); two = add the back face 2 mm behind"""
    ob = g.mesh('q', P, [tuple(range(len(P)))], mat, node=node)
    if two:
        a, b, c = Vector(P[0]), Vector(P[1]), Vector(P[2])
        n = (b - a).cross(c - a).normalized() * -.002
        g.mesh('q', [tuple(Vector(p) + n) for p in P], [tuple(reversed(range(len(P))))], mat, node=node)
    return ob


def rod(g, pts, r, node, mat='rebar', soft=False):
    ob = g.tube('r', pts, r, mat, node=node, res=4)
    if soft: ob.data.auto_smooth_angle = math.radians(120)          # E9: 4-sided rod shaded round (shared vertices)
    return ob


def _h(p):
    x = math.sin(p.x * 12.9898 + p.y * 78.233 + p.z * 37.719) * 43758.5453
    return x - math.floor(x)


def lump(g, c, r, seed, node, mat='conc', sub=2, amp=.32, freq=1.7, cuts=0, rot=0.0, jag=0.0, jf=4.5, soft=False):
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
    return g._mk('l', bm, mat, node, 0.0, 1, smooth=soft, angle=120 if soft else 30)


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


def debris(g, node, area, n, seed, smin=.05, smax=.16, y=.16, soft=False):
    """loose broken lumps lying on a floor: area = (x0, x1, z0, z1)"""
    rng = random.Random(seed)
    for k in range(n):
        s = rng.uniform(smin, smax)
        x, z = rng.uniform(area[0], area[1]), rng.uniform(area[2], area[3])
        lump(g, (x, y + s * .35, z), (s * rng.uniform(.9, 1.6), s * rng.uniform(.45, .75), s * rng.uniform(.8, 1.3)), seed * 31 + k, node, sub=1, amp=.2, cuts=2, rot=rng.uniform(0, 6), soft=soft)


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



# ──────────────────────────────────────────── E9: facade variety (balcony · grille/board/curtain · shell hole · shop variants · debris) ────────────────────────────────────────────
def sheet(g, node, f, nu, nv, mat, two=True, smooth=True):
    """grid surface f(u, v) -> engine point (u -> +x, v -> +y seen from the front); two = also the back side"""
    V = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    ob = g.mesh('s', V, F, mat, node=node, smooth=smooth)
    if two: g.mesh('s', V, [tuple(reversed(q)) for q in F], mat, node=node, smooth=smooth)
    return ob


def bay_d(g, node='bay_d'):
    """balcony bay: cantilever slab with a low parapet + steel railing, full-height sliding door, laundry, AC unit, pots; one railing
    stretch bent out"""
    pier(g, node); band(g, node); room(g, node, back_door=False); lintel(g, node)
    frame(g, node, y0=.19, y1=2.3, panes=(1, 2), seed=91)
    box(g, .52, .16, -.19, BW - .03, .2, -.05, 'alu', node, soft=True)              # door threshold
    sl = box(g, -.02, -.12, .09, BW + .02, .13, 1.12, 'trim', node)       # balcony slab (band colour)
    box(g, -.02, .13, 1.0, BW + .02, .55, 1.12, 'paint', node)            # parapet
    box(g, -.04, .55, .98, BW + .04, .6, 1.14, 'trim', node)              # parapet coping
    rng = random.Random(93)
    rod(g, [(-.02, 1.05, 1.06), (1.9, 1.05, 1.06), (2.5, 1.0, 1.2), (BW + .02, .93, 1.32)], .018, node, mat='steel', soft=True)  # top rail (bent out at +x)
    for k in range(14):
        x = .12 + k * .24
        if 9 <= k <= 10: continue                                         # two balusters torn off
        lean = max(0.0, (x - 2.0)) * .16
        rod(g, [(x, .6, 1.06), (x, 1.05 - (.05 if x > 2.4 else 0) * (x - 2.4) / 1.0, 1.06 + lean)], .009, node, mat='steel', soft=True)
    for sx in (-.02, BW + .02):                                           # side posts + side rails
        rod(g, [(sx, .13, .12), (sx, 2.25, .12)], .02, node, mat='steel', soft=True)
    rod(g, [(-.02, 2.22, .12), (-.02, 2.22, 1.0)], .012, node, mat='steel', soft=True)
    rod(g, [(.05, 2.08, .75), (BW - .05, 2.08, .75)], .01, node, mat='steel', soft=True)   # laundry line
    for (x0, w, h, sw) in ((.35, .55, .62, .0), (1.05, .42, .78, .02), (1.62, .34, .95, -.03)):
        sheet(g, node, lambda u, v, x0=x0, w=w, h=h, sw=sw: (x0 + w * u + sw * (1 - v), 2.08 - h * (1 - v) + .015 * math.sin(u * 5), .75 + .05 * math.sin(u * 3.1 + v * 2) * (1 - v)), 3, 2, 'cloth')
    sheet(g, node, lambda u, v: (.25 + 1.4 * u, 1.06 - .5 * (1 - v) + .015 * math.sin(u * 9), 1.18 - .03 * (1 - v) + (.06 if v > .95 else 0)), 4, 2, 'cloth')  # blanket hung over the rail (outer half)
    sheet(g, node, lambda u, v: (.25 + 1.4 * u, 1.06 - .45 * v, 1.0), 4, 1, 'cloth', two=False)
    box(g, 2.55, .13, .25, 3.25, .68, .55, 'trim', node, bevel=.008)    # outdoor AC unit on the balcony floor
    box(g, 2.62, .2, .55, 3.18, .62, .56, 'dark', node, soft=True)
    for k in range(4): box(g, 2.62, .23 + k * .1, .56, 3.18, .245 + k * .1, .57, 'alu', node, soft=True)
    for x in (.55,):
        g.cyl('pot', (x, .13, .45), (x, .38, .45), .12, 'panel', segs=7, node=node, bevel=0, r1=.15)
    debris(g, node, (1.9, 2.5, .3, .9), 2, 94, .04, .09, .13, soft=True)
    SOOT[node] = .15


def bay_e(g, node='bay_e'):
    """lower-floor window: welded security grille, left sash boarded with plywood, right pane broken with the curtain blown out over
    the sill"""
    pier(g, node); spandrel(g, node); lintel(g, node); band(g, node); room(g, node, back_door=False); sill(g, node)
    frame(g, node, panes=(0, 2), seed=95)
    pw = box(g, .58, .97, -.1, 2.0, 2.25, -.082, 'wood', node)          # plywood (slightly askew), 2 battens
    g.deform(pw, lambda p: (p[0] + (p[1] - 1.6) * .03, p[1], p[2]))
    for y in (1.15, 2.05): box(g, .6, y, -.082, 1.98, y + .07, -.06, 'wood', node, soft=True)
    # curtain: hangs inside from the head, out through the broken right sash, over the sill, down the spandrel
    def cur(u, v):
        x = L(2.05, 3.25, u) + .03 * math.sin(v * 4 + u * 2)
        t = v * 2.45                                                      # path length along the drape (ends ~.2 above the band)
        if t < 1.25: y, z = 2.25 - t, -.32 + .2 * t
        elif t < 1.6: y, z = 1.0 - (t - 1.25) * .2, -.07 + (t - 1.25) * .5
        else: y, z = .93 - (t - 1.6) * .9, .11 + (t - 1.6) * .03
        return (x, y, z + .035 * math.sin(u * 19) * (1 - .5 * v))
    sheet(g, node, lambda u, v: cur(u, 1 - v), 6, 6, 'curtain')
    for x in (.56, 1.0, 1.45, 1.9, 2.35, 2.8, 3.3):                       # grille: square bars, 2 rails, frame
        box(g, x - .012, .95, .02, x + .012, 2.28, .044, 'steel', node, soft=True)
    for y in (.95, 1.62, 2.28):
        box(g, .54, y - .015, .02, BW - .01, y + .015, .05, 'steel', node, soft=True)
    debris(g, node, (.8, 3.0, -2.0, -.6), 3, 96, soft=True)
    SOOT[node] = .25


def bay_f(g, node='bay_f'):
    """shell hole: ragged hole punched through the spandrel, the slab edge and the floor, spalled crater ring, rebar mesh bent
    inwards across the hole, a broken floor slab piece hanging into the bay below, window blown out (top shards stay)"""
    pier(g, node); room(g, node)
    band(g, node)
    sp = spandrel(g, node)
    bite(g, sp, (1.75, .47, -.1), (.64, .41, .42), 132, sub=3, amp=.22)
    bite(g, sp, (1.75, .5, .08), (1.0, .55, .12), 133, sub=1)            # shallow spall ring round the hole
    lintel(g, node)
    fl = box(g, .1, -.12, -1.55, BW - .1, .16, -WT - .03, 'inner', node)  # front strip of the floor slab (room() floor stays behind)
    bite(g, fl, (1.75, .0, -.5), (.6, .4, .75), 135, sub=2)
    hp = box(g, -.55, -.11, -.9, .55, .11, 0, 'conc', node)               # broken slab piece hanging down from the hole edge
    R = Matrix.Rotation(1.05, 3, 'X') @ Matrix.Rotation(.15, 3, 'Y')
    g.deform(hp, lambda p: tuple(Vector((1.75, .02, -1.15)) + R @ Vector(p)))
    rng = random.Random(136)
    for k, y in enumerate((.2, .4, .6, .8)):                          # horizontal bars across the hole, sagging inwards
        if k == 2:
            rod(g, [(1.05, y, -.12), (1.45, y - .04, -.22), (1.6, y - .12, -.35)], .006, node, soft=True)
            rod(g, [(2.55, y, -.12), (2.15, y + .03, -.2), (2.0, y + .1, -.3)], .006, node, soft=True)
            continue
        rod(g, [(1.0, y, -.12), (1.4, y - .03, -.2 - .03 * k), (1.8, y - .06, -.28 - .04 * k), (2.25, y - .02, -.2), (2.6, y, -.12)], .006, node, soft=True)
    for k, x in enumerate((1.25, 1.55, 1.85, 2.15, 2.4)):                 # verticals, some snapped and curled
        if k % 2:
            rod(g, [(x, -.05, -.12), (x + .02, .3, -.25), (x + .05, .5, -.42)], .006, node, soft=True)
            rod(g, [(x, .92, -.12), (x - .03, .72, -.2), (x - .08, .6, -.36)], .006, node, soft=True)
        else:
            rod(g, [(x, -.05, -.12), (x + .03, .3, -.2), (x + .02, .6, -.28), (x, .92, -.12)], .006, node, soft=True)
    sill(g, node, .52, 1.15); sill(g, node, 2.35, BW - .03)                 # sill broken above the hole
    frame(g, node, panes=(2, 2), seed=137)                                # window survives, panes shattered (shards in the corners)
    debris(g, node, (.6, 3.0, -2.6, -.6), 3, 139, .05, .17, soft=True)
    debris(g, node, (1.3, 2.4, .02, .08), 3, 140, .04, .08, .17, soft=True)          # crumbs on the slab ledge under the hole
    SOOT[node] = 1.0


def shop_base(g, node, floor=True):
    box(g, -.03, .12, -WT, .42, SH - .1, 0, 'paint', node, bevel=.01)
    box(g, .4, 2.4, -WT, BW - .02, SH - .1, 0, 'paint', node)
    box(g, .4, 2.3, -.24, BW - .02, 2.4, -.04, 'dark', node)
    box(g, .4, 0, -.1, BW, .12, .05, 'conc', node)
    if floor:
        box(g, 0, -.12, -DEP, BW, .14, -.1, 'inner', node)
        box(g, 0, .14, -DEP - .12, BW, SH - .12, -DEP, 'inner', node)
        box(g, -.05, .14, -DEP, .05, SH - .12, -WT, 'inner', node)


def shop2(g, node='shop2'):
    """shop closed by its rolling shutter (slats are shader + bump): blast bulge, bottom corner peeled up, guide rails, lock tabs"""
    shop_base(g, node, floor=False)
    quad(g, [(.42, .12, -1.2), (BW - .03, .12, -1.2), (BW - .03, 2.3, -1.2), (.42, 2.3, -1.2)], 'dark', node)
    x0, x1, y0, y1 = .45, BW - .06, .14, 2.3
    def sh(u, v):
        x, y = L(x0, x1, u), L(y0, y1, v)
        b = .09 * math.exp(-((x - 1.4) ** 2 / .35 + (y - 1.25) ** 2 / .45))   # bulge in from a blast
        c = max(0.0, (u - .72) / .28) * max(0.0, (.35 - v) / .35)           # bottom right corner peeled up and out
        return (x - .05 * c, y + .12 * c * c, -.1 - b + .32 * c * c)
    sheet(g, node, sh, 10, 9, 'shut', two=True)
    box(g, x0 - .03, .12, -.14, x0, 2.3, -.06, 'steel', node, soft=True); box(g, x1, .12, -.14, x1 + .03, 2.3, -.06, 'steel', node, soft=True)
    for x in (1.2, 2.4): box(g, x - .05, .15, -.095, x + .05, .22, -.075, 'steel', node, soft=True)
    debris(g, node, (.6, 3.0, .1, .5), 3, 141, .04, .1, .0, soft=True)
    SOOT[node] = .35


def shop3(g, node='shop3'):
    """glazed shopfront: kick panel, transom, door with push bar, one big pane intact (posters stuck on it), one gone, shards;
    inside: drinks fridges on the back wall, shelf, counter; an A-frame sign knocked over on the pavement"""
    shop_base(g, node)
    z = -.2
    box(g, .42, 2.15, z - .06, BW - .03, 2.22, z, 'alu', node, soft=True)
    for x in (1.4, 2.3): box(g, x - .03, .12, z - .06, x + .03, 2.15, z, 'alu', node, soft=True)
    box(g, .42, .12, z - .06, 1.37, .45, z, 'panel', node)                # kick panel
    box(g, 2.33, .12, z - .06, BW - .03, .45, z, 'panel', node)
    quad(g, [(.45, .45, z - .03), (1.37, .45, z - .03), (1.37, 2.15, z - .03), (.45, 2.15, z - .03)], 'glass', node, two=True)
    for (a, b, c, e) in ((.55, 1.3, .9, 1.75), (.98, 1.5, 1.3, 1.95)):    # posters on the inside of the glass
        quad(g, [(a, b, z - .036), (c, b, z - .036), (c, e, z - .036), (a, e, z - .036)], 'paper', node)
    shard(g, node, 2.33, .45, BW - .03, 2.15, z - .03, 1, .4, 142)
    shard(g, node, 2.33, .45, BW - .03, 2.15, z - .03, 3, .3, 143)
    for x in (1.45, 2.25): box(g, x, .14, z - .05, x + .04, 2.1, z - .01, 'alu', node, soft=True)   # door stiles (leaf open, glass gone)
    box(g, 1.45, 1.0, z - .05, 2.29, 1.05, z - .01, 'alu', node, soft=True)
    for k in range(3):                                                    # drinks fridges
        x = .3 + k * .75
        box(g, x, .14, -DEP + .02, x + .7, 2.0, -DEP + .7, 'dark', node, soft=True)
        quad(g, [(x + .03, .2, -DEP + .73), (x + .67, .2, -DEP + .73), (x + .67, 1.95, -DEP + .73), (x + .03, 1.95, -DEP + .73)], 'glass', node)
        box(g, x, 1.85, -DEP + .72, x + .7, 2.0, -DEP + .76, 'panel', node, soft=True)
    box(g, 2.5, .14, -4.0, 3.2, 1.2, -1.5, 'dark', node, soft=True)                  # shelf + boards
    for y in (.5, .85): box(g, 2.48, y, -4.02, 3.22, y + .03, -1.48, 'alu', node, soft=True)
    box(g, .4, .14, -2.8, 1.4, .95, -2.2, 'trim', node)                   # counter
    for k, s in enumerate((1, -1)):                                       # A-frame sign on its side
        ob = box(g, -.25, -.4, -.012, .25, .4, .012, 'panel', node)
        g.deform(ob, lambda p, s=s: (1.9 + p[0] + s * .05, .014 + p[2] + (.026 if s > 0 else 0), .75 + p[1] * .97))
    debris(g, node, (.6, 3.0, -2.0, -.4), 4, 144, .04, .12, .14, soft=True)
    SOOT[node] = .4


def skirt(g, node='skirt'):
    """debris spill along a facade base: origin = wall face at the pavement, +X along 0..BW, +Z out into the street"""
    NU, NV = 12, 6
    off = Vector((3.3, 1.1, 8.2))
    def h(x, z):
        t = z / 1.8
        return max(0.0, .6 * (1 - t) ** 1.6 * (.75 + .25 * math.sin(x * 2.1 + 1)) + .06 * noise.noise(Vector((x * 2.3, z * 2.3, 0)) + off))
    V, F = [], []
    for j in range(NV + 1):
        for i in range(NU + 1):
            x, z = L(-.1, BW + .1, i / NU), L(-.12, 1.8 + .25 * math.sin(i * 1.3), j / NV)
            y = h(x, max(z, 0)) if 0 < j < NV else (h(x, 0) if j == 0 else -.03)
            V.append((x, y, z))
    for j in range(NV):
        for i in range(NU):
            a = j * (NU + 1) + i
            F.append((a, a + NU + 1, a + NU + 2, a + 1))
    g.mesh('mound', V, F, 'conc', node=node)
    rng = random.Random(150)
    for k in range(8):
        x, z = rng.uniform(.1, BW - .1), rng.uniform(.1, 1.5)
        s = rng.uniform(.07, .2)
        lump(g, (x, h(x, z) + s * .1, z), (s * rng.uniform(1, 1.7), s * rng.uniform(.4, .7), s * rng.uniform(.8, 1.3)), 1500 + k, node, mat='paint' if k % 3 == 0 else 'conc', sub=1, amp=.2, cuts=2, rot=rng.uniform(0, 6), soft=k % 5 != 0)
    for k in range(3):
        x, z = rng.uniform(.3, BW - .3), rng.uniform(.2, 1.0)
        ob = box(g, -.25, -.03, -.18, .25, .03, .18, 'paint' if k else 'conc', node)
        R = Matrix.Rotation(rng.uniform(-.6, .6), 3, 'X') @ Matrix.Rotation(rng.uniform(0, 6), 3, 'Y')
        g.deform(ob, lambda p, R=R, x=x, z=z: tuple(Vector((x, h(x, z) + .04, z)) + R @ Vector(p)))
    for k in range(3):
        x = rng.uniform(.3, BW - .3)
        rod(g, [(x, h(x, .3) - .05, .3), (x + .1, h(x, .3) + .25, .45), (x + .25, h(x, .3) + .35, .7)], .006, node, soft=True)
    SOOT[node] = .12


def litter(g, node='litter'):
    """kerb / pavement litter patch (~3 x 1.4 m, origin at the centre on the ground): glass crumbs, paper, plank, sign piece, pipe,
    small lumps"""
    rng = random.Random(160)
    for k in range(18):                                                   # glass crumbs
        x, z = rng.gauss(0, .7), rng.gauss(0, .35); s = rng.uniform(.03, .08); a = rng.uniform(0, 6)
        P = [(x + s * math.cos(a + t), .006 + .004 * (t % 2), z + s * math.sin(a + t)) for t in (0, 2.2, 4.1)]
        quad(g, list(reversed(P)), 'glass', node)
    for k in range(4):                                                    # paper sheets
        x, z, a = rng.uniform(-1.3, 1.3), rng.uniform(-.6, .6), rng.uniform(0, 6)
        c, s = math.cos(a), math.sin(a)
        sheet(g, node, lambda u, v, x=x, z=z, c=c, s=s: (x + (u - .5) * .21 * c - (v - .5) * .3 * s, .008 + .02 * u * v, z + (u - .5) * .21 * s + (v - .5) * .3 * c), 1, 1, 'paper', two=False)
    for ob, (x, z, a) in ((box(g, -.6, -.01, -.06, .6, .01, .06, 'wood', node, soft=True), (-.4, .3, .5)), (box(g, -.4, -.012, -.25, .4, .012, .25, 'panel', node, soft=True), (.8, -.2, -.4))):
        R = Matrix.Rotation(a, 3, 'Y') @ Matrix.Rotation(.08, 3, 'Z')
        g.deform(ob, lambda p, R=R, x=x, z=z: tuple(Vector((x, .03, z)) + R @ Vector(p)))
    rod(g, [(-1.2, .03, -.4), (-.6, .03, -.3), (-.3, .1, -.5)], .02, node, mat='steel', soft=True)
    for k in range(5):
        x, z, s = rng.uniform(-1.3, 1.3), rng.uniform(-.6, .6), rng.uniform(.05, .12)
        lump(g, (x, s * .3, z), (s * 1.3, s * .6, s), 1600 + k, node, mat='paint' if k % 2 else 'conc', sub=1, amp=.2, cuts=2, rot=rng.uniform(0, 6), soft=True)
    SOOT[node] = .2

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
            if nm in SUBB: k, pv = 6, SUBB[nm]
            for li in p.loop_indices: ca.data[li].color = (s, k / KN, pv, 1.0)
        me.color_attributes.active_color = ca
        try: me.color_attributes.render_color_index = me.color_attributes.find('Col')
        except Exception: pass
        if pid: me.attributes.remove(pid)
        me.materials.clear(); me.materials.append(one)


def build():
    g = K.Kit('ruins_kit')
    for nm, c in (('paint', (.7, .66, .58)), ('conc', (.5, .49, .46)), ('inner', (.4, .37, .33)), ('rebar', (.25, .12, .06)), ('alu', (.55, .56, .57)),
                  ('glass', (.05, .06, .07)), ('trim', (.78, .76, .7)), ('dark', (.03, .03, .03)), ('bag', (.37, .35, .26)), ('rope', (.3, .27, .2)),
                  ('wood', (.5, .4, .28)), ('cloth', (.6, .5, .5)), ('curtain', (.6, .55, .45)), ('steel', (.2, .25, .22)), ('panel', (.6, .2, .2)),
                  ('shut', (.55, .56, .55)), ('paper', (.85, .84, .8))):
        m = g.mat(nm); m.diffuse_color = (*c, 1)
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs: bs.inputs['Base Color'].default_value = (*c, 1)
    bay_a(g); bay_a2(g); bay_b(g); bay_c(g); shop(g); top_ok(g); top_broken(g); hang(g); heap(g); chunks(g)
    bay_d(g); bay_e(g); bay_f(g); shop2(g); shop3(g); skirt(g); litter(g)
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
