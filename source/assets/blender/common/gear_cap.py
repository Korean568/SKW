# gear_cap.py — caps (people hg 8): KPA peaked service cap (node 'peaked') and a soft cloth field / worker cap (node 'soft').
# games: tkw skw
# budget: 6000 0.15
# maps: 512
# Frame: head bone 4 in the people bind pose (understand/people.md §1.2). Origin = J[4] = (0, 1.57, .005) model space,
# axes = model axes (+Z forward, +Y up, +X = the character's left). Metres. P11: matrix = boneWorld(4) = PAL[4] · T(J[4]).
# Nodes (EMPTY at the origin + '<node>_mesh'; show exactly one): peaked = olive-khaki crown with raised front, red band and
# crown piping, black patent visor, leather chin strap with side buttons, gold star badge (nk / nko / nkf: the old loft
# officer morph widened the crown, this crown is already full) · soft = soft cotton cap with a short visor and a front strap
# (villagers / civilians; baked dark slate, tint with material.color if wanted — both nodes share gear_cap_mat).
# Fit (A3): band inner surface clears the skin of head2/head1 (male + female) with face width x1.05 by >= 2 mm.
# No LOD group (a LOD1 would merge both caps); the caps are ~2.5k triangles each.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import PI

g = K.Kit('gear_cap')
J4 = (0.0, 1.57, .005)
def L(p): return (p[0] - J4[0], p[1] - J4[1], p[2] - J4[2])

g.define('wool', 'canvas', c=(.098, .102, .06), r=.88, wc=(.14, .14, .1), wr=.9, wa=.2, g=.45, mb=.35)
g.define('band', 'canvas', c=(.24, .022, .02), r=.85, wc=(.3, .06, .05), wa=.15, g=.35, mb=.35)
g.define('visor', 'polymer', c=(.012, .012, .013), r=.22, wc=(.06, .06, .065), wr=.3, wa=.35, g=.3, mb=.02, kind='')
g.define('leather', 'polymer', c=(.014, .013, .012), r=.4, wc=(.05, .045, .04), wa=.4, g=.4, mb=.15, kind='stipple_fine')
g.define('cotton', 'canvas', c=(.05, .055, .062), r=.9, wc=(.09, .095, .1), wa=.25, g=.5, mb=.4)
g.define('gold', 'brass', c=(.8, .58, .22), r=.28, wa=.2)

CZ, EX, N = .008, .9, 56
def S(u, e=EX): return math.copysign(abs(u) ** e, u)
def sec(y, rx, rf, rb, dy=None):
    out = []
    for i in range(N):
        th = 2 * PI * i / N; s, c = math.sin(th), math.cos(th)
        out.append((rx * S(s), y + (dy(th) if dy else 0), CZ + (rf if c >= 0 else rb) * S(c)))
    return out
def cap_shell(name, rows, t, mat, node, dyfn=None):
    """rows [(y, rx, rf, rb)] from the crown top edge down to the rim; pole above rows[0]; wall thickness t"""
    def ring(r, d):
        y, rx, rf, rb = r
        return sec(y - (d if r is rows[0] else 0), rx - d, rf - d, rb - d, (lambda th: dyfn(th, y)) if dyfn else None)
    rings = [ring(r, 0) for r in rows]
    orim, irim = rings[-1], ring(rows[-1], t)
    rings.append([(orim[i][0] * .5 + irim[i][0] * .5, orim[i][1] - t * .45, orim[i][2] * .5 + irim[i][2] * .5) for i in range(N)])
    for r in reversed(rows): rings.append(ring(r, t))
    top = rows[0][0] + .0012
    V = [(0, top + (dyfn(0, rows[0][0]) * .5 if dyfn else 0), CZ)]
    for r in rings: V.extend(r)
    V.append((0, top - t + (dyfn(0, rows[0][0]) * .5 if dyfn else 0), CZ))
    F = []
    def vi(r, i): return 1 + r * N + (i % N)
    for i in range(N): F.append((0, vi(0, i), vi(0, i + 1)))
    for r in range(len(rings) - 1):
        for i in range(N): F.append((vi(r, i), vi(r + 1, i), vi(r + 1, i + 1), vi(r, i + 1)))
    last = len(V) - 1
    for i in range(N): F.append((vi(len(rings) - 1, i + 1), vi(len(rings) - 1, i), last))
    return g.mesh(name, [L(v) for v in V], F, mat, node=node, smooth=True)
def band_ring(name, y0, y1, rx, rf, rb, t, mat, node):
    rows = [(y1, rx, rf, rb), (y0, rx, rf, rb)]
    o = [sec(r[0], r[1], r[2], r[3]) for r in rows]
    i_ = [sec(r[0], r[1] - t, r[2] - t, r[3] - t) for r in reversed(rows)]
    rings = o + i_
    V, F = [], []
    for r in rings: V.extend(r)
    def vi(r, i): return r * N + (i % N)
    for r in range(len(rings)):
        r2 = (r + 1) % len(rings)
        for i in range(N): F.append((vi(r, i), vi(r2, i), vi(r2, i + 1), vi(r, i + 1)))
    return g.mesh(name, [L(v) for v in V], F, mat, node=node, bevel=.0005, segs=1, smooth=True)
def visor(name, y0, rf, reach, droop, t, span, mat, node):
    """visor: from the band front edge (height y0) out to the tip; span = half angle (deg); droop = tip drop / reach"""
    na, nr = 24, 6
    G = []
    for a in range(na + 1):
        th = math.radians(-span + 2 * span * a / na); s, c = math.sin(th), math.cos(th)
        base = (.086 * S(s) * .99, y0, CZ + (rf - .002) * S(c))
        d = reach * max(0.0, c) ** .7
        col = []
        for b in range(nr + 1):
            u = b / nr
            p = (base[0] + s * d * u * .35, y0 - droop * d * u ** 1.4, base[2] + d * u * c)
            col.append(p)
        G.append(col)
    V = []
    for col in G:
        for p in col: V.append(L(p)); V.append(L((p[0], p[1] - t, p[2])))
    def idx(a, b, k): return ((a * (nr + 1)) + b) * 2 + k
    F = []
    for a in range(na):
        for b in range(nr):
            F.append((idx(a, b, 0), idx(a, b + 1, 0), idx(a + 1, b + 1, 0), idx(a + 1, b, 0)))
            F.append((idx(a, b, 1), idx(a + 1, b, 1), idx(a + 1, b + 1, 1), idx(a, b + 1, 1)))
    for a in range(na):
        F.append((idx(a, nr, 0), idx(a, nr, 1), idx(a + 1, nr, 1), idx(a + 1, nr, 0)))
        F.append((idx(a, 0, 1), idx(a, 0, 0), idx(a + 1, 0, 0), idx(a + 1, 0, 1)))
    for b in range(nr):
        F.append((idx(0, b, 1), idx(0, b + 1, 1), idx(0, b + 1, 0), idx(0, b, 0)))
        F.append((idx(na, b, 0), idx(na, b + 1, 0), idx(na, b + 1, 1), idx(na, b, 1)))
    return g.mesh(name, V, F, mat, node=node, bevel=.0008, segs=1, smooth=True)

# ------------------------------------------------------------------ peaked service cap
g.pivot('peaked', (0, 0, 0))
RAISE = lambda th, y: .014 * max(0.0, math.cos(th)) ** 2.5 * min(1.0, max(0.0, (y - 1.722) / .03))   # high front (saddle)
PK = [(1.7695, .068, .079, .074), (1.7675, .092, .107, .1), (1.7635, .104, .122, .113), (1.758, .109, .128, .118), (1.751, .108, .127, .117),
      (1.742, .102, .12, .111), (1.732, .094, .111, .103), (1.722, .088, .105, .098), (1.713, .086, .104, .096), (1.69, .086, .104, .096),
      (1.667, .086, .104, .096)]
cap_shell('crown', PK, .0025, 'wool', 'peaked', dyfn=RAISE)
band_ring('band', 1.6735, 1.7105, .0877, .1057, .0977, .003, 'band', 'peaked')
pip = []
for i in range(48):                       # red piping on the crown edge
    th = 2 * PI * i / 48; s, c = math.sin(th), math.cos(th)
    pip.append(L((.1093 * S(s), 1.7575 + RAISE(th, 1.7575), CZ + (.1283 if c >= 0 else .1183) * S(c))))
g.tube('piping', pip, .0018, 'band', node='peaked', res=4, closed=True)
visor('visor', 1.6705, .1045, .052, .42, .0028, 78, 'visor', 'peaked')
for s in (1, -1):                         # chin strap across the visor root, side buttons
    th = s * math.radians(80)
    bp = (.0885 * S(math.sin(th)), 1.6765, CZ + .1065 * S(math.cos(th)))
    g.cyl('strap_button', L(bp), L((bp[0] + s * .0035, bp[1], bp[2])), .0042, 'gold', segs=14, node='peaked', bevel=.0008)
spts = []
for i in range(15):
    th = math.radians(-80 + 160 * i / 14); s, c = math.sin(th), math.cos(th)
    spts.append(L((.0892 * S(s), 1.6775 + .0025 * c, CZ + .1072 * S(c))))
g.tube('chin_strap', spts, .0019, 'leather', node='peaked', res=4)
star = []                                 # gold badge: five-point star on a disc above the band
for k in range(10):
    a = PI / 2 + 2 * PI * k / 10; r = .0105 if k % 2 == 0 else .0045
    star.append((r * math.cos(a), r * math.sin(a)))
by, bz = 1.725, CZ + .1085 + .0035
g.cyl('badge_disc', L((0, by, bz - .002)), L((0, by, bz + .0012)), .0125, 'gold', segs=24, node='peaked', bevel=.0006)
g.mesh('badge_star', [L((x, by + y, bz + .0012)) for (x, y) in star] + [L((x, by + y, bz + .0032)) for (x, y) in star] + [L((0, by, bz + .0042))],
       [tuple(range(9, -1, -1))] + [(i, (i + 1) % 10, 10 + (i + 1) % 10, 10 + i) for i in range(10)] + [(10 + i, 10 + (i + 1) % 10, 20) for i in range(10)],
       'band', node='peaked', smooth=False)

# ------------------------------------------------------------------ soft cotton cap
g.pivot('soft', (0, 0, 0))
SF = [(1.7585, .062, .072, .068), (1.7555, .084, .099, .092), (1.7495, .096, .113, .105), (1.741, .1, .118, .109), (1.731, .099, .116, .108),
      (1.719, .095, .111, .103), (1.705, .09, .107, .099), (1.688, .087, .104, .096), (1.6675, .086, .104, .096)]
cap_shell('soft_crown', SF, .0022, 'cotton', 'soft')
for k in range(6):                        # crown seams (raised welts from the top button)
    th = 2 * PI * (k + .5) / 6; s, c = math.sin(th), math.cos(th)
    pts = []
    for r in SF[:7]:
        y, rx, rf, rb = r
        pts.append(L((rx * S(s) * 1.004, y + .0004, CZ + (rf if c >= 0 else rb) * S(c) * 1.004)))
    g.tube('seam', pts, .0011, 'cotton', node='soft', res=4)
g.cyl('top_button', L((0, 1.7592, CZ)), L((0, 1.7618, CZ)), .0055, 'cotton', segs=14, node='soft', bevel=.001)
visor('soft_visor', 1.6695, .1045, .044, .55, .0026, 74, 'cotton', 'soft')
sp2 = []
for i in range(15):
    th = math.radians(-78 + 156 * i / 14); s, c = math.sin(th), math.cos(th)
    sp2.append(L((.0874 * S(s), 1.677, CZ + .1055 * S(c))))
g.tube('soft_strap', sp2, .0026, 'cotton', node='soft', res=4)
for s in (1, -1):
    th = s * math.radians(78)
    bp = (.0868 * S(math.sin(th)), 1.677, CZ + .1048 * S(math.cos(th)))
    g.cyl('soft_button', L(bp), L((bp[0] + s * .0032, bp[1], bp[2])), .0036, 'cotton', segs=12, node='soft', bevel=.0007)

g.finish()
K.run(g, bake_kw=dict(edge_r=.0012, cav_d=.004, ao_d=.02))
