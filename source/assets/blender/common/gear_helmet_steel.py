# gear_helmet_steel.py — KPA steel helmet (Soviet SSh-40 pattern, olive paint) of the North Korean soldiers (people hg 7: nk).
# games: tkw skw
# budget: 4000 0.15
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

g = K.Kit('gear_helmet_steel')
J4 = (0.0, 1.57, .005)
def L(p): return (p[0] - J4[0], p[1] - J4[1], p[2] - J4[2])

g.define('steelpaint', 'painted_steel', c=(.062, .074, .04), r=.55, wc=(.34, .33, .31), wr=.32, wm=1.0, wa=.8, g=.75, mb=.14, kind='blast')

CZ, EX, T = .008, .92, .003
def S(u, e=EX): return math.copysign(abs(u) ** e, u)
def sec(y, rx, rzf, rzb, n=64):
    return [(rx * S(math.sin(2 * PI * i / n)), y, CZ + (rzf if math.cos(2 * PI * i / n) >= 0 else rzb) * S(math.cos(2 * PI * i / n))) for i in range(n)]
def side_drop(i, n):                     # rim slightly lower at the sides (over the ear tops), higher front and back
    c = abs(math.cos(2 * PI * i / n)); return -.0035 * (1 - c) ** 2 + .0015 * (c > .5 and math.cos(2 * PI * i / n) > 0) * (c - .5) * 2

TOP, EQ, H, RX, RZF, RZB, PW = 1.781, 1.677, .104, .0952, .1137, .1147, 2.8
def dome(y, d=0.0):
    u = min(1.0, abs(y - EQ) / (H - d)) if y > EQ else 0.0
    f = (1 - u ** PW) ** (1 / PW)
    return (RX - d) * f, (RZF - d) * f, (RZB - d) * f
ys = [TOP - (TOP - EQ) * (1 - (1 - k / 10) ** 1.6) for k in range(1, 11)]           # dense near the top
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

g.finish()
K.run(g, bake_kw=dict(edge_r=.0012, cav_d=.004, ao_d=.025), lod=dict(target=500, min_island=.004))
