# games: tkw
# budget: 40000 0.3
# maps: 1k
# bomber.py — HERO: stealth flying-wing bomber (B-2-like, fictional; flown by the CIA agent) for the TKW nuke segment (chase cam).
# Replaces mod_tkwair.js buildNuke() 'tka_bmb' (wing, l.335-356) + bomb-bay doors 'tka_bdl' / 'tka_bdr' (l.357-358).
# Ported from the scratch asset pass ($S/assets/air/src/tka_bmb.py): same planform / section maths as the JS (le, te sawtooth,
# th, af, cockpit hump, intake bumps) so silhouette, bounds (x +-26.1, y -1.3..2.92, z -9.6..10) and the bay hole
# (|x|<2.3, z -1.3..4.6) match. RAM coat: dark blue-grey with re-coated panel patches, sawtooth access panels, LE/TE tape.
# Nodes: 'bay_l' EMPTY at [2.3,-1.25,0] (door x 0..2.3, rotates about +Z by +bay*1.6 = trs(hinge, 0, 0, ph)),
#        'bay_r' EMPTY at [-2.3,-1.25,0] (rotates by -bay*1.6) — exactly the draws at mod_tkwair.js:1058; modelled closed.
# Anchors (code constants): pt_bay = BAY [0,-.85,1.6] (bomb, :950) · pt_fire [3,0,-6] (:1031) · pt_smoke [-6,.4,-5] (:1065)
#   · pt_flare0..5 [(i-2.5)*2.2,-1.2,-7] (:1005) · pt_tag [0,9,0] (:1489) · pt_nav_l / pt_nav_r = wingtip nav lights
#   [+-25.85,.025,-8.1] (:355, red at +X) · pt_hinge_l / pt_hinge_r = door hinges.
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from heli_808 import realism, Part, Asset, trs, span, kf, smooth, lerp, np, PI, fbm, cellhash, sstep, mix, hexc, line_cov, text_mask, star_sd, Vector, \
    shot, E2B

SKIN, INTAKE, EXHD, BAYW, BAYM, DOORIN, LIGHTR, LIGHTG, LIGHTW, MBARE, RUBBER, GLASSP = range(1, 13)
INTERIOR = {BAYW, BAYM, DOORIN}
TE = [(0, -9.4), (5.6, -5.7), (11.2, -9.9), (17.6, -7.4), (26, -8.1)]
BAY = (0, -.85, 1.6)
BZ0, BZ1, BX = -1.3, 4.6, 2.3


def le(x): return 10 - .66 * abs(x)


def te(x):
    a = abs(x)
    for i in range(4):
        if a <= TE[i + 1][0]:
            return lerp(TE[i][1], TE[i + 1][1], (a - TE[i][0]) / (TE[i + 1][0] - TE[i][0]))
    return TE[4][1]


def th(x): return .32 + 2.7 * (1 - smooth(0, 10, abs(x))) ** 1.2 + .35 * (1 - abs(x) / 26)


def af(u): return 2.6 * math.sqrt(max(u, 0)) * (1 - u)


def upper(x, u):
    hu = .95 * math.exp(-((x / 2.1) ** 2) - ((u - .24) / .13) ** 2)
    ib = .38 * math.exp(-(((abs(x) - 4.2) / 1.1) ** 2) - ((u - .34) / .12) ** 2)
    return th(x) * .62 * af(u) + hu + ib


def lower(x, u): return -th(x) * .38 * af(u)


def uz(x, z): return (le(x) - z) / (le(x) - te(x))


def ylow(x, z): return lower(x, uz(x, z))


NU = 56
US = [(1 - math.cos(t * PI)) / 2 for t in np.linspace(0, 1, NU + 1)]
K1 = min(range(1, NU), key=lambda k: abs(US[k] - .26)); K2 = min(range(1, NU), key=lambda k: abs(US[k] - .59))


def lower_u(x, k):
    """lower-surface stations warped so that two stations land exactly on the bay edges z = 4.6 / -1.3 (blends out by |x| = 6)"""
    U = US[k]; u1, u2 = uz(x, BZ1), uz(x, BZ0)
    if k <= K1: W = U * u1 / US[K1]
    elif k <= K2: W = u1 + (U - US[K1]) / (US[K2] - US[K1]) * (u2 - u1)
    else: W = u2 + (U - US[K2]) / (1 - US[K2]) * (1 - u2)
    w = 1 - smooth(3, 6, abs(x))
    return U + (W - U) * w


def stations():
    xs = list(np.linspace(-26, -11.2, 20)) + list(np.linspace(-10.6, 10.6, 64)) + list(np.linspace(11.2, 26, 20))
    xs += [-17.6, -11.2, -5.6, -BX, 0, BX, 5.6, 11.2, 17.6, -25.8, 25.8, -26, 26]
    xs = sorted(set(round(v, 4) for v in xs)); out = []
    for v in xs:
        keep = v in (-17.6, -11.2, -5.6, -BX, 0, BX, 5.6, 11.2, 17.6, -26, 26)
        if out and abs(v - out[-1]) < .16:
            if keep: out[-1] = v
            continue
        out.append(v)
    return out


def ring(x):
    up = [Vector((x, upper(x, u), le(x) + (te(x) - le(x)) * u)) for u in US]
    lo = []
    for k in range(NU - 1, 0, -1):
        u = lower_u(x, k); lo.append(Vector((x, lower(x, u), le(x) + (te(x) - le(x)) * u)))
    return up + lo


def oriented(p, pts, target, outward=False):
    """face from pts, wound so its normal points toward (or away from) target"""
    q = [Vector(v) for v in pts]; nrm = (q[1] - q[0]).cross(q[2] - q[0]); c = sum(q, Vector()) / len(q)
    good = nrm.dot(Vector(target) - c) > 0
    if outward: good = not good
    vs = [p.v(v) for v in (q if good else q[::-1])]
    return p.f(vs)


def slab(p, fn, xs, zs, t, sid_in):
    """thin panel following surface fn(x,z)->Vector (outer), inner side offset +t in y (local frame of p)"""
    Po = [[fn(x, z) for x in xs] for z in zs]
    Pi = [[v + Vector((0, t, 0)) for v in r] for r in Po]
    Vo, Fo, _ = p.grid(Po, wrap=False)
    with p.S(sid_in, 1.0):
        Vi, Fi, _ = p.grid(Pi, wrap=False, flip=True)
    ed = [[r[0] for r in Po], [r[-1] for r in Po], Po[0], Po[-1]]
    ei = [[r[0] for r in Pi], [r[-1] for r in Pi], Pi[0], Pi[-1]]
    for a, b_ in zip(ed, ei):
        for k in range(len(a) - 1):
            c = (a[k] + a[k + 1]) / 2
            ctr = sum((v for r in Po for v in r), Vector()) / (len(xs) * len(zs))
            oriented(p, [a[k], a[k + 1], b_[k + 1], b_[k]], ctr + Vector((0, t / 2, 0)), outward=True)
    return Fo + Fi


def build(A):
    b = A.part('body', bevel=.006, seg=1, angle=30)
    XS = stations()
    P = [ring(x) for x in XS]
    inbay = lambda c, i, j: c.y < -.2 and abs(c.x) < BX and BZ0 < c.z < BZ1
    with b.S(SKIN, 1.0, nobev=1):
        V, F, sk = b.grid(P, wrap=True, skip=inbay)
        caps = [b.f(V[0][::-1]), b.f(V[-1])]
        b.fix(F + caps)
    # bay: walls from the hole edge up to the ceiling, ceiling, ribs, rack (all facing into the bay)
    nj = len(P[0]); YC = -.25
    with b.S(BAYW, 1.6):
        for (i, j) in sk:
            j1 = (j + 1) % nj
            for (ni, nj_), (a, c) in (((i - 1, j), (P[i][j], P[i][j1])), ((i + 1, j), (P[i + 1][j], P[i + 1][j1])),
                                       ((i, j - 1), (P[i][j], P[i + 1][j])), ((i, j1), (P[i][j1], P[i + 1][j1]))):
                if (ni, nj_ % nj) in sk: continue
                oriented(b, [a, c, Vector((c.x, YC, c.z)), Vector((a.x, YC, a.z))], (0, -.7, 1.65))
        oriented(b, [(-BX, YC, BZ0), (BX, YC, BZ0), (BX, YC, BZ1), (-BX, YC, BZ1)], (0, -1, 1.65))
    with b.S(BAYM, 2.0):
        for z in np.linspace(BZ0 + .4, BZ1 - .4, 6):
            b.box(-BX + .02, YC - .12, z - .05, BX - .02, YC, z + .05)                  # ceiling ribs
        for s in (1, -1):
            for z in np.linspace(BZ0 + .4, BZ1 - .4, 6):
                x0, x1 = sorted((s * (BX - .1), s * (BX - .01)))
                b.box(x0, -.95, z - .04, x1, YC, z + .04)                               # wall stiffeners
            x0, x1 = sorted((s * .5, s * .58))
            b.box(x0, -.42, BZ0 + .2, x1, YC - .1, BZ1 - .2)                             # rack rails
            b.cyl((s * .54, -.38, .4), (s * .2, -.42, .4), .03, .03, 8)                 # sway braces
            b.cyl((s * .54, -.38, 2.8), (s * .2, -.42, 2.8), .03, .03, 8)
        b.box(-.12, -.42, BZ0 + .3, .12, YC - .1, BZ1 - .3)                             # rack beam (bomb hangs below at BAY)
        b.box(-.05, -.46, 1.15, .05, -.38, 1.25); b.box(-.05, -.46, 1.95, .05, -.38, 2.05)   # suspension hooks over the lugs
    # cockpit: 4 window panels as slightly proud glass-like plates (opaque, painted) + frame
    def surf_up(x, z): return Vector((x, upper(x, uz(x, z)), z))
    with b.S(GLASSP, 2.5, nobev=1):
        for (xa, xb, za, zb) in ((.08, .78, 8.35, 7.35), (.86, 1.5, 8.0, 7.25)):
            for s in (1, -1):
                xs = np.linspace(s * xa, s * xb, 4); zs = np.linspace(za, zb, 4)
                Pq = [[surf_up(x, z) + Vector((0, .012, 0)) for x in xs] for z in zs]
                for a_ in range(3):
                    for c_ in range(3):
                        q4 = [Pq[a_][c_], Pq[a_][c_ + 1], Pq[a_ + 1][c_ + 1], Pq[a_ + 1][c_]]
                        oriented(b, q4, sum(q4, Vector()) / 4 + Vector((0, 5, 0)))
    # intakes: dark recessed mouths with serrated lip + splitter, on the intake bumps
    for s in (1, -1):
        with b.S(INTAKE, 1.4):
            xs = np.linspace(s * 2.95, s * 5.45, 9)
            lip = [Vector((x, upper(x, .2) + .02, le(x) + (te(x) - le(x)) * .2)) for x in xs]
            bot = [Vector((x, upper(x, .27) - .18, le(x) + (te(x) - le(x)) * .27)) for x in xs]
            for k in range(len(xs) - 1):
                oriented(b, [lip[k], lip[k + 1], bot[k + 1], bot[k]], (s * 4.2, 3, 12))
        with b.S(SKIN, 1.6):
            for k in range(8):                                                   # serrated (sawtooth) upper lip
                x0 = s * (2.95 + k * .3125); x1 = s * (2.95 + (k + .5) * .3125); x2 = s * (2.95 + (k + 1) * .3125)
                zl = lambda x: le(x) + (te(x) - le(x)) * .2
                pts = [(x0, upper(x0, .2) + .04, zl(x0)), (x1, upper(x1, .2) + .04, zl(x1) + .22), (x2, upper(x2, .2) + .04, zl(x2))]
                b.poly_prism([(p_[0], p_[2]) for p_ in pts], upper(x1, .2) + .02, upper(x1, .2) + .06, axis='y')
            xm = s * 3.0
            b.hexa([(xm - .015, upper(xm, .2), le(xm) - (le(xm) - te(xm)) * .2 + .1), (xm + .015, upper(xm, .2), le(xm) - (le(xm) - te(xm)) * .2 + .1),
                    (xm - .015, upper(xm, .2) + .12, le(xm) - (le(xm) - te(xm)) * .2 + .05), (xm + .015, upper(xm, .2) + .12, le(xm) - (le(xm) - te(xm)) * .2 + .05),
                    (xm - .015, upper(xm, .28) - .05, le(xm) - (le(xm) - te(xm)) * .28), (xm + .015, upper(xm, .28) - .05, le(xm) - (le(xm) - te(xm)) * .28),
                    (xm - .015, upper(xm, .28) + .02, le(xm) - (le(xm) - te(xm)) * .28), (xm + .015, upper(xm, .28) + .02, le(xm) - (le(xm) - te(xm)) * .28)])
        # exhaust troughs: side walls + heat-resistant deck plates
        with b.S(EXHD, 1.4):
            for xw in (2.8, 6.6):
                x = s * xw
                pts = [Vector((x, upper(x, u) + .0, le(x) + (te(x) - le(x)) * u)) for u in np.linspace(.84, 1.0, 6)]
                for k in range(5):
                    a, c = pts[k], pts[k + 1]
                    oriented(b, [a, c, c + Vector((0, .1 * (1 - k / 5) + .01, 0)), a + Vector((0, .1 * (1 - k / 5) + .01, 0))], (s * 4.7, 1, -7))
        with b.S(EXHD, 1.4):
            for xw in np.linspace(3.1, 6.3, 5):
                x = s * xw; z0 = le(x) + (te(x) - le(x)) * .8
                b.box(x - .06, upper(x, .8) - .02, z0 - .1, x + .06, upper(x, .8) + .1, z0 + .1)    # engine nozzle fairings at trough head
    # landing gear door bumps / hinge lines, lights, small antennas, refuelling receptacle
    with b.S(MBARE, 2.0):
        b.box(-.25, upper(0, .27) + .01, 4.45, .25, upper(0, .27) + .03, 5.0)            # refuelling slipway door
    with b.S(LIGHTR, 1.0): b.box(25.6, -.05, -8.3, 26.1, .1, -7.9); b.ball((0, upper(0, .5) + .05, -.6), .06, 6)
    with b.S(LIGHTG, 1.0): b.box(-26.1, -.05, -8.3, -25.6, .1, -7.9)
    with b.S(LIGHTW, 1.0): b.ball((0, ylow(0, -6.0) - .04, -6.0), .06, 6)
    # moving parts: bay doors (hinges as drawn today), outer skin follows the lower surface
    for name, hx, sgn in (('bay_l', BX, 1), ('bay_r', -BX, -1)):
        d = A.part(name, pivot=(hx, -1.25, 0), bevel=.004, seg=1, angle=40, model=False)
        xs = np.linspace(0, sgn * BX, 7) if sgn > 0 else np.linspace(sgn * BX, 0, 7)
        xs = sorted(xs)
        zs = np.linspace(BZ0, BZ1, 14)
        fn = lambda x, z, hx=hx: Vector((x - hx, ylow(x, z) + 1.25 - .004, z))
        with d.S(SKIN, 1.0, nobev=1):
            if sgn > 0:
                slab(d, fn, xs, zs, .05, DOORIN)
            else:
                slab(d, fn, xs, zs, .05, DOORIN)
        with d.S(BAYM, 2.0):
            for z in np.linspace(BZ0 + .3, BZ1 - .3, 5):
                x0, x1 = (0 - hx + .05, BX - hx - .05) if sgn > 0 else (-BX - hx + .05, 0 - hx - .05)
                yy = ylow(.0, z) + 1.25 + .05
                d.box(x0, yy, z - .03, x1, yy + .07, z + .03)                                 # inner ribs
            d.cyl((0 if sgn > 0 else 0, .0 + ylow(hx * .98, 1.6) + 1.25 + .06, .2), (0, ylow(hx, 1.6) + 1.25 + .06, 3.0), .035, .035, 10)   # hinge tube
            xa = (sgn * BX * .5 - hx)
            d.cyl((xa, ylow(BX * .5 * sgn, 1.6) + 1.25 + .06, 1.6), (xa * .3, ylow(BX * .5 * sgn, 1.6) + 1.25 + .45, 1.6), .03, .03, 8)   # actuator stub
    A.anchor('bay', BAY)
    A.anchor('hinge_l', (BX, -1.25, 0)); A.anchor('hinge_r', (-BX, -1.25, 0))
    A.anchor('fire', (3, 0, -6)); A.anchor('smoke', (-6, .4, -5))
    for i in range(6): A.anchor('flare%d' % i, ((i - 2.5) * 2.2, -1.2, -7))
    A.anchor('tag', (0, 9, 0))
    A.anchor('nav_l', (25.85, .025, -8.1)); A.anchor('nav_r', (-25.85, .025, -8.1))
    A.anchor('beacon_top', (0, upper(0, .5) + .05, -.6)); A.anchor('beacon_low', (0, ylow(0, -6.0) - .04, -6.0))
    for k, xw in enumerate((3.5, 5.6)):
        for s, nm in ((1, 'l'), (-1, 'r')):
            x = s * xw; A.anchor('exh_%s%d' % (nm, k), (x, upper(x, .97) + .05, te(x) + .3))
    A.anchor('eye', (.45, upper(.45, .2) - .35, 7.4))


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n; ax = np.abs(x)
    nz = fbm(P, 3, 3, seed=8)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .55, np.float32); metal = np.zeros(n, np.float32); emit = np.zeros((n, 3), np.float32)
    h = np.zeros(n, np.float32)
    sk = T.m(SKIN)
    LEv = 10 - .66 * ax; TEv = np.array([te(v) for v in np.linspace(0, 26, 261)], np.float32)[np.clip((ax * 10).astype(int), 0, 260)]
    u = (LEv - z) / np.maximum(LEv - TEv, .1)
    # base: dark blue-grey RAM coat with large tonal patches (re-coated panels), slightly lighter top, worn LE
    col = hexc('262a2e'); col2 = hexc('212428'); col3 = hexc('2d3135')                 # B-2-like RAM charcoal (dark, low sheen)
    c = np.tile(col, (n, 1))
    pat = cellhash(P * np.array([1, 0, 1], np.float32) + np.stack([u * 7, 0 * u, ax * .3], 1).astype(np.float32), 1.6, 3)
    c = mix(c, np.tile(col2, (n, 1)), sstep(.6, .62, pat) * .9)
    c = mix(c, np.tile(col3, (n, 1)), sstep(.85, .87, pat) * .8)
    c = c * (1 + (fbm(P, .25, 3, seed=2) - .5)[:, None] * .12 + (nz - .5)[:, None] * .05)
    c = mix(c, c * .8, (y < 0) * .3)
    base[sk] = c[sk]; rough[sk] = (.66 + .1 * fbm(P, .8, 3, seed=6))[sk]
    # seams: lines parallel to LE and TE segments, sawtooth access panels, tape strips around edges
    q1 = z + .66 * ax                                                        # const along LE-parallel lines
    sl = np.zeros(n, np.float32)
    for off in (1.6, 3.3, 6.0, 8.5):
        sl += line_cov(q1 - (10 - off), .02, T.ts) * (u < .9)
    for ui in (.9, .97):
        sl += line_cov((u - ui) * np.maximum(LEv - TEv, .1), .02, T.ts)
    for xi in (2.3, 4.2, 6.6, 9.0, 13.0, 17.6, 22.0):
        sl += line_cov(ax - xi, .018, T.ts) * (u > .1) * (u < .82)
    # sawtooth panel outlines (access doors) — zigzag edge pattern
    def saw(cx, cz, w, l):
        du = ax - cx; dz = z - cz
        zig = (np.abs(((du * 2.5) % 1.0) - .5) - .25) * .35
        inside = (np.abs(du) < w) & (np.abs(dz + zig) < l)
        edge = line_cov(np.minimum(np.abs(np.abs(du) - w), np.abs(np.abs(dz + zig) - l)), .02, T.ts) * (np.abs(du) < w + .02) * (np.abs(dz + zig) < l + .02)
        return edge, inside
    for (cx, cz, w, l, side) in ((.0, 6.0, .45, 1.3, -1), (6.4, .2, .85, 2.2, -1), (3.4, -3.8, .5, .6, 1), (8.2, -2.0, .6, .5, 1), (14.0, -4.0, .7, .5, 1)):
        e, ins = saw(cx, cz, w, l); m = (np.sign(y + 1e-6) == side)
        sl += e * m
        base[sk & ins & m] *= .93
    # bay door outlines on the skin + door edges
    e, ins = saw(1.15, 1.65, 1.15, 2.95); sl += e * (y < 0)
    sl = np.clip(sl, 0, 1)
    h -= sl * .0011 * sk
    base[sk] = base[sk] * (1 - .4 * sl[sk, None]) + (sl[sk, None] * .012)          # seams: tape/sealant lines read lighter-darker at distance
    # RAM tape / edge treatment: darker band on LE and TE
    led = sstep(.06, .0, u) + sstep(.95, 1.0, u)
    base = mix(base, base * .82, led * sk * .8); rough = mix(rough, np.full(n, .65, np.float32), led * sk)
    # cockpit windows (panels) — dark glossy with frames, wipers-less; emissive faint instrument glow inside
    gp = T.m(GLASSP)
    base[gp] = hexc('0b0d10'); rough[gp] = .05; metal[gp] = .3
    gf = gp & ((np.abs(ax - .82) < .04) | (np.abs(ax - .1) < .03) | (np.abs(ax - 1.48) < .04))
    base[gf] = hexc('2d3135'); rough[gf] = .5; metal[gf] = 0
    # refuelling receptacle markings, low-vis insignia, stencils
    for s in (1, -1):
        uu, vv = (z - 0.0), (x * s)
        # invented low-vis marking (QUALITY §3: no real insignia): ring + swept delta + bar, top port wing, bottom starboard wing
        side = (y > 0) if s > 0 else (y < 0)
        cu, cv = -2.2, 15.0
        du, dv = x * s - cv, z - cu
        rr_ = np.hypot(du, dv)
        ring_ = ((rr_ > .92) & (rr_ < 1.08)).astype(np.float32)
        delta = (dv < .55) & (dv > -.45) & (np.abs(du) < (.55 - dv) * .62)
        bar = (np.abs(dv + .75) < .1) & (np.abs(du) > 1.15) & (np.abs(du) < 2.1)
        m = sk & side & (x * s > 0)
        base[m & (ring_ > 0)] = base[m & (ring_ > 0)] * .75
        base[m & delta] = base[m & delta] * .7 + hexc('5a5f64') * .3
        base[m & bar] = base[m & bar] * .82 + hexc('50555a') * .18
    # tiny stencils near gear doors and the bay (underside, read u along x)
    t = text_mask(x, z, 'CX 07-1107', 0.0, -2.6, .16, .14, T.ts) * sk * (y < 0) * (ax < 1.5)        # below, nose up: right = +X
    base = mix(base, np.tile(hexc('6c7176'), (n, 1)), t * .8)
    t = text_mask(-x, z, 'NO STEP', 3.6, 5.2, .1, .14, T.ts) * sk * (y > 0)                        # above, nose up: right = -X
    t += text_mask(-x, z, 'NO STEP', -3.6, 5.2, .1, .14, T.ts) * sk * (y > 0)
    base = mix(base, np.tile(hexc('62676c'), (n, 1)), np.clip(t, 0, 1) * .8)
    rr = np.hypot(x, z - 4.72); ring2 = line_cov(np.minimum(np.abs(np.abs(x) - .32), np.abs(np.abs(z - 4.72) - .36)), .02, T.ts) * (np.abs(x) < .34) * (np.abs(z - 4.72) < .38) * (y > 0)
    base = mix(base, np.tile(hexc('7e8388'), (n, 1)), ring2 * .8)
    # materials
    tab = [(INTAKE, hexc('0b0b0c'), .8, 0), (BAYW, hexc('4b4f52'), .6, .2), (BAYM, hexc('5b5f62'), .45, .6), (DOORIN, hexc('50555a'), .55, .2),
           (MBARE, hexc('6b7075'), .4, .7), (RUBBER, hexc('121212'), .9, 0),
           (LIGHTR, hexc('ff2a20'), .2, 0), (LIGHTG, hexc('30ff60'), .2, 0), (LIGHTW, hexc('ffffff'), .2, 0)]
    for sid_, cc, rg, mt in tab:
        m = T.m(sid_)
        if m.any(): base[m] = cc * (0.9 + .2 * nz[m, None]); rough[m] = rg; metal[m] = mt
    # exhaust deck: titanium/ceramic tiles, heat tint, soot
    ex = T.m(EXHD) | (sk & (y > 0) & (u > .84) & (ax > 2.8) & (ax < 6.6))
    tile = cellhash(P, .35, 9)
    ec = mix(np.tile(hexc('4a4440'), (n, 1)), np.tile(hexc('6a5a4c'), (n, 1)), tile * .6)
    ec = mix(ec, np.tile(hexc('3a3f5a'), (n, 1)), sstep(.6, .9, fbm(P, 2.5, 3, seed=12)) * .35)
    ec = ec * (.75 + .4 * sstep(1.0, .84, u))[:, None]
    base[ex] = ec[ex]; rough[ex] = .42; metal[ex] = .75
    tl = line_cov(((P[:, 0] / .35) % 1 - .5) * .35, .01, T.ts) + line_cov(((P[:, 2] / .35) % 1 - .5) * .35, .01, T.ts)
    h -= np.clip(tl, 0, 1) * ex * .0006
    soot = sk & (y > 0) & (ax > 2.4) & (ax < 7.0) & (u > .7) & (u < .86)
    base[soot] *= (1 - .3 * sstep(.7, .86, u[soot]))[:, None]
    # bay interior: primer + stencils; door inner face green primer
    bw = T.m(BAYW, BAYM)
    base[bw] = base[bw] * (1 - .25 * fbm(P[bw], 4, 3, seed=3)[:, None])
    di = T.m(DOORIN); base[di] = mix(base[di], np.tile(hexc('5b6650'), (di.sum(), 1)), .5)
    t = text_mask(x, z, 'WEAPONS BAY', 0, 1.6, .18, .14, T.ts) * T.m(BAYW) * (np.abs(y + .25) < .02)
    base = mix(base, np.tile(hexc('c9b21f'), (n, 1)), t * .9)
    # weathering: streaks behind panel lines (chordwise), fuel stains, AO cavity, edge wear
    streak = sstep(.62, .8, fbm(P * np.array([2.5, 1, .08], np.float32), 1, 4, seed=21)) * sk * (y > 0)
    base = mix(base, base * .85, streak * .5)
    stain = sstep(.7, .85, fbm(P, .9, 3, seed=31)) * sk
    base = mix(base, base * 1.08, stain * .5)
    cav = np.clip((1 - T.ao) * 1.2, 0, 1)
    base = base * (1 - .45 * cav[:, None]); rough = rough + .1 * cav
    chip = sstep(.5, .8, T.edge * (.5 + .9 * fbm(P, 14, 3, seed=4))) * (T.m(BAYM, MBARE) | T.m(DOORIN))
    base = mix(base, np.tile(hexc('8c8d88'), (n, 1)), chip * .5); metal = np.maximum(metal, chip * .6)
    base, rough, metal, h = realism(T, base, rough, metal, h, sk.astype(np.float32), primer='3d4044', chip_k=.6, bleach=.05, streak=.5, scratch=.5)
    emit[T.m(LIGHTR)] = (4, .2, .1); emit[T.m(LIGHTG)] = (.2, 4, .6); emit[T.m(LIGHTW)] = (4, 4, 4)
    em = emit.sum(1) > 0; base[em] = np.maximum(base[em], emit[em] / 6)
    T.base, T.rough, T.metal, T.height, T.emit = base, np.clip(rough, .04, 1), np.clip(metal, 0, 1), h, emit

def bomber_shots(A, d):
    """review: chase view (as the game camera), from below with the bay doors open"""
    out = [shot(A, os.path.join(d, 'bomber_chase.png'), (0, 16, -66), (0, -2, 20), 40, sun=(40, 200))]
    el, er = A.empty_of['bay_l'], A.empty_of['bay_r']
    el.rotation_euler.y = -1.6; er.rotation_euler.y = 1.6                       # engine roll +ph about +Z = -ph about Blender +Y
    out.append(shot(A, os.path.join(d, 'bomber_bay.png'), (9, -9, 9), (0, -.8, 1.6), 45, sun=(40, 200), env=2.0))
    el.rotation_euler.y = er.rotation_euler.y = 0
    out.append(shot(A, os.path.join(d, 'bomber_cu.png'), (5.5, 3.6, 13.5), (0, 1.6, 6.5), 40, spp=64, sun=(40, 200)))   # cockpit / intakes close-up
    return out


if __name__ == '__main__':
    A = Asset('bomber', emissive=True, ao_dist=1.6, ao_samples=16, tt_spp=32)
    A.ao_keep = INTERIOR
    A.run(build, paint, extra_shots=bomber_shots)
