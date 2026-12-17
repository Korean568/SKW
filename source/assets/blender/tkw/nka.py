# games: tkw
# budget: 45000 0.52
# maps: 1k
# nka.py — HERO: enemy attack helicopter (Mi-24 'Hind'-class: stepped tandem canopies, anhedral stub wings, 2 rocket pods,
# ATGM rails, chin gun turret) for the TKW heli waves. Replaces mod_tkwair.js buildEnemies() 'tka_nka' + rotor 'tka_nkar'
# (5 x R8.6) + tail rotor 'tka_nkat' (3 x R1.6). Ported from the scratch asset pass ($S/assets/air/src/tka_nka.py).
# NK livery only (olive / brown blotches, light-blue belly, invented red-rhombus roundels, tactical '57'); the Chinese attack
# helicopter is its own airframe now (tkw/cna, cna.py) — tex/tkw/livery_cn.webp is gone. Stepped tandem canopies are glass
# arcs of the hull lathe (heli_808.canopy_hull) over real cockpits: tubs, seats, panels, sticks, gunner's sight.
# Anchors = ED.nka (mod_tkwair.js:631): hub [0,2.78,.5] (node 'hub' spins about +Y, child blades 'blade0..4'),
#   th [-.22,2.7,-10.1] (node 'tailrotor' spins about +X), gun [0,-.08,8] (pt_gun, at the chin turret muzzle),
#   rk [+-2.2,-.02,1.6] (pt_rk_l / pt_rk_r = rocket pod fronts), damage smoke [0,1.8,-2] (pt_smoke, mod_tkwair.js:845 area).
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import heli_808 as AK
from heli_808 import Part, Asset, trs, span, kf, smooth, lerp, sq, np, PI, fbm, cellhash, sstep, mix, hexc, plane_lines, rivet_rows, \
    rect_outline, text_mask, star_sd, side_uv, weather, basic_mats, main_rotor, tail_rotor, canopy_hull, canopy_frames, Vector, Matrix

HULL, GLASS, MDARK, MBARE, RUBBER, BLADE, TBLADE, EXH, INTAKE, WEAP, WEAPB, LIGHTR, LIGHTG, LIGHTW, CABIN, FAIR, SENSOR, COCK, SEAT, LEDGE, \
    SCREEN = range(1, 22)
CZ0, CZ1 = 3.9, 6.7                                                    # canopies: pilot (rear, high) + gunner (front, low, to the nose)
SILL = [(3.9, 1.2), (5.1, 1.2), (5.3, .84), (6.7, .72)]
CREST = [(3.9, 1.74), (4.25, 1.87), (4.8, 1.86), (5.25, 1.36), (5.35, 1.32), (6.05, 1.3), (6.55, 1.06), (6.7, .9)]
HUB, TH, GUN, RK, SMOKE = (0, 2.78, .5), (-.22, 2.7, -10.1), (0, -.08, 8.0), (2.2, -.02, 1.6), (0, 1.8, -2)
KS = [[-10.2, .12, .14, 1.5, 2], [-9.6, .2, .22, 1.48, 2], [-6, .34, .36, 1.3, 2], [-3, .6, .62, 1.05, 2.3], [-1.8, .98, 1, .85, 2.8], [1.2, 1.08, 1.12, .78, 3],
      [3.6, .96, 1.02, .72, 2.8], [4.9, .74, .8, .62, 2.5], [6.1, .55, .62, .45, 2.3], [7, .36, .42, .3, 2.2], [7.6, .08, .1, .22, 2]]
LIV = os.path.normpath(os.path.join(HERE, '..', '..', 'tex', 'tkw'))


def fuselage(p, Kk, z0, z1, n, nj, glass_fn=None, skip=None):
    P, V, F, sk = p.lathe(span(z0, z1, n), lambda z: kf(Kk, z), nj, cap=True, skip=skip)
    if glass_fn:
        for f in F:
            if f is not None and glass_fn(f.calc_center_median()): f[p.L_sid] = GLASS
    return P, V, F, sk


def wheel(p, c, r, w=.2, n=22):
    x, y, z = c
    with p.S(RUBBER): p.cyl((x - w / 2, y, z), (x + w / 2, y, z), r, r, n)
    with p.S(MBARE): p.cyl((x - w / 2 - .01, y, z), (x + w / 2 + .01, y, z), r * .55, r * .55, max(12, n // 2))


def strut(p, a, b, r=.05):
    with p.S(MBARE): p.cyl(a, b, r, r * .9, 10)


def rocket_pod(p, c, r, L):
    """UB-32-like pod along +Z centred at c, open front with tube ends, pylon on top"""
    x, y, z = c
    with p.S(WEAP, 1.2):
        p.lathe(span(z - L / 2, z + L / 2, 8), lambda zz: [r * (1 - .25 * smooth(z + L * .3, z + L / 2, zz)), r * (1 - .25 * smooth(z + L * .3, z + L / 2, zz)), y, 2, x], 16, cap=True)
        p.box(x - .03, y + r * .8, z - L * .3, x + .03, y + r + .12, z + L * .3)
    with p.S(WEAP, 1.4):
        for dz in (-.3, .25): p.lathe([z + L * dz - .02, z + L * dz + .02], lambda zz: [r + .007, r + .007, y, 2, x], 16, cap=True)   # pod bands
        p.cyl((x, y + r * .6, z - L * .38), (x, y + r * .6, z - L * .25), .035, .035, 8)                                               # sway brace / plug
    with p.S(WEAPB, 1.4):
        rf = r * .75; p.disc((x, y, z + L / 2 - .004), (0, 0, 1), rf * .98, 16, .004)
        for k in range(12):                                            # tube mouths in two rings
            a = k * 2 * PI / 12; rr = rf * .72 if k % 2 == 0 else rf * .42
            p.disc((x + rr * math.cos(a), y + rr * math.sin(a), z + L / 2 + .001), (0, 0, 1), .026, 8, .004)
        p.disc((x, y, z + L / 2 + .001), (0, 0, 1), .026, 8, .004)


def build(A):
    b = A.part('body', bevel=.01, seg=1, angle=34)
    zs = sorted(set([round(z, 4) for z in span(-10.2, 3.85, 46) + span(CZ0, CZ1, 22) + span(6.75, 7.6, 5)]))
    with b.S(HULL, 1.0, nobev=1):                                      # stepped tandem canopies = glass arcs of the hull lathe, cockpit tubs inside
        arc = canopy_hull(b, KS, zs, CZ0, CZ1, SILL, CREST, nb=44, nt=10, ec=1.7, glass_sid=GLASS, inner=(COCK, LEDGE), sc=.93)
    with b.S(HULL, 2.2):                                               # canopy frames, centre posts, sill rails
        canopy_frames(b, arc, (3.92, 4.6, 5.24, 5.36, 6.0, 6.68), (CZ0, CZ1), (.32 * PI, .68 * PI), r=.022, rl=.016)
        for z0, z1 in ((4.85, 5.24), (6.3, 6.68)): b.tube([arc(z, PI / 2, .016) for z in np.linspace(z0, z1, 6)], .02, 6, True)
        for t in (0.0, PI): b.tube([arc(z, t, .022) for z in np.linspace(CZ0, CZ1, 24)], .03, 6, True)
        for s in (1, -1):                                              # pilot's door hinge block
            x0, x1 = sorted((s * .62, s * .66)); b.box(x0, 1.0, 4.1, x1, 1.06, 4.4)
    with b.S(COCK, 2.0):                                               # cockpits: floors, panels + glare shields, consoles, gunner's sight
        b.box(-.42, .6, 3.92, .42, .65, 5.2); b.box(-.32, .18, 5.3, .32, .23, 6.66)
        b.box(-.42, .65, 5.02, .42, 1.18, 5.2)
        b.hexa([(-.44, 1.12, 4.95), (.44, 1.12, 4.95), (-.44, 1.27, 5.02), (.44, 1.27, 5.02), (-.38, 1.12, 5.25), (.38, 1.12, 5.25), (-.38, 1.2, 5.25), (.38, 1.2, 5.25)])
        b.box(-.3, .23, 6.36, .3, .64, 6.52)
        for s in (1, -1):
            x0, x1 = sorted((s * .25, s * .43)); b.box(x0, .65, 4.15, x1, .9, 4.95)
            x0, x1 = sorted((s * .18, s * .3)); b.box(x0, .23, 5.6, x1, .5, 6.3)
        b.box(-.13, .23, 6.0, .13, .7, 6.3); b.box(-.17, .7, 5.98, .17, .98, 6.34)                 # periscopic sight block + hood
        b.cyl((0, .98, 6.14), (0, 1.02, 6.06), .07, .07, 10)
        for s in (1, -1): b.cyl((s * .22, .78, 6.02), (s * .34, .72, 5.86), .02, .02, 8)                # sight handgrips
    with b.S(SEAT, 2.4):
        for (y0, z0, hb) in ((.65, 3.98, .8), (.23, 5.32, .7)):
            b.box(-.24, y0 + .12, z0 + .1, .24, y0 + .24, z0 + .52); b.box(-.26, y0 + .12, z0, .26, y0 + .12 + hb, z0 + .1)
            b.box(-.14, y0 + .12 + hb, z0 + .01, .14, y0 + .27 + hb, z0 + .09); b.box(-.18, y0, z0 + .15, .18, y0 + .12, z0 + .45)
    with b.S(MBARE, 2.4):
        b.cyl((0, .65, 4.7), (0, 1.15, 4.78), .017, .014, 8); b.cyl((0, 1.13, 4.77), (0, 1.24, 4.79), .03, .03, 8)
        b.cyl((.33, .9, 4.35), (.33, 1.05, 4.55), .015, .015, 8)
    with b.S(SCREEN, 2.0):
        for x in (-.27, -.09, .09, .27):
            b.cyl((x, .95, 5.0), (x, .95, 4.995), .075, .075, 14)                                          # round gauges
    for s in (1, -1):
        with b.S(HULL, 1.0):                                           # stub wings with anhedral + wingtip launcher rails
            b.airfoil(((s * .9, .62, 1.45), (0, 0, -1.95), (0, 1, 0), .12), ((s * 3.4, .27, .95), (0, 0, -.95), (-s * .15, 1, 0), .1), nchord=8)
        with b.S(WEAP, 1.0):
            x0, x1 = sorted((s * 3.3, s * 3.42)); b.box(x0, -.25, -.1, x1, .55, 1.0)
        with b.S(WEAP, 1.0):
            for zz in (.05, .6):
                b.cyl((s * 3.36, -.32, zz - .6), (s * 3.36, -.32, zz + .5), .07, .07, 10)   # ATGM tubes
        rocket_pod(b, (s * 2.2, -.02, .6), .21, 2.0)                   # front at z 1.6 = ED.nka.rk
        with b.S(HULL, 1.0):                                           # engine nacelles
            b.lathe(span(-1.7, 2.45, 10), lambda z: [.42 * (1 - .4 * smooth(1.9, 2.45, z)) * (1 - .3 * smooth(-1.2, -1.7, z)), .4 * (1 - .4 * smooth(1.9, 2.45, z)), 1.95, 2.3, s * .52], 18, cap=True)
        with b.S(INTAKE, 1.0):
            b.ball((s * .52, 1.95, 2.42), .26, 8, 1.0, .7)             # domed dust filters
        with b.S(EXH, 1.0):
            b.cyl((s * .62, 1.9, -1.55), (s * 1.0, 1.78, -2.45), .26, .28, 16, cap=False)
            for f_ in b.cyl((s * .6, 1.9, -1.5), (s * .98, 1.78, -2.4), .22, .24, 16, cap=False):
                if f_: f_.normal_flip()
        wheel(b, (s * 1.18, -.72, -.6), .33, .24); strut(b, (s * .72, -.1, -.6), (s * 1.12, -.7, -.6)); strut(b, (s * .8, .2, -.2), (s * 1.12, -.66, -.6), .035)
        wheel(b, (s * .18, -.62, 5.4), .2, .12)
        with b.S(HULL, 1.0):
            b.airfoil(((s * .2, 1.38, -8.35), (0, 0, -.75), (0, 1, 0), .1), ((s * 1.9, 1.42, -8.7), (0, 0, -.5), (0, 1, 0), .09), nchord=6)
    strut(b, (0, -.2, 5.3), (0, -.55, 5.4), .06)
    with b.S(MDARK, 1.0):
        b.cyl((0, 2.3, .5), (0, 2.6, .5), .15, .13, 14)
        b.cyl((0, 2.5, .5), (0, 2.56, .5), .34, .34, 20)
        b.lathe(span(-2.2, 2.6, 10), lambda z: [.75 * (1 - .5 * smooth(1.6, 2.6, z)) * (1 - .4 * smooth(-1.4, -2.2, z)), .32, 1.9, 2.6], 18, cap=True)
    with b.S(SENSOR, 1.4):                                             # ATGM guidance pod (port), air-data boom (starboard)
        b.cyl((.38, .1, 6.6), (.38, .1, 7.3), .1, .09, 12); b.ball((.38, .1, 7.3), .09, 6)
        b.cyl((-.3, .55, 6.9), (-.32, .55, 8.1), .03, .015, 8)
    with b.S(HULL, 1.0):
        b.airfoil(((0, 1.45, -9.0), (0, 0, -1.2), (1, 0, 0), .16), ((0, 3.3, -9.9), (0, 0, -.7), (1, 0, 0), .15), nchord=8)
        b.lathe(span(-10.4, -9.75, 5), lambda z: [.12 * math.sqrt(max(.05, 1 - ((z + 10.08) / .33) ** 2)), .14 * math.sqrt(max(.05, 1 - ((z + 10.08) / .33) ** 2)), 2.7, 2.2, -.05], 12, cap=True)
    with b.S(MDARK, 1.0):
        for z in (-3.5, -6.5):
            yt = kf(KS, z)[2] + kf(KS, z)[1]
            b.hexa([(-.01, yt - .02, z + .18), (.01, yt - .02, z + .18), (-.006, yt + .25, z - .1), (.006, yt + .25, z - .1), (-.01, yt - .02, z - .15), (.01, yt - .02, z - .15), (-.006, yt + .25, z - .16), (.006, yt + .25, z - .16)])
    with b.S(LIGHTR, 1.0): b.ball((3.42, .3, .2), .04, 6); b.ball((0, -.95, -1.0), .05, 6)
    with b.S(LIGHTG, 1.0): b.ball((-3.42, .3, .2), .04, 6)
    with b.S(LIGHTW, 1.0): b.ball((0, 1.5, -10.25), .035, 6)
    # moving parts
    main_rotor(A, HUB, 5, 8.6, .55, MDARK, BLADE, hub_r=.34, droop=.014, damper=True)
    tail_rotor(A, TH, 3, 1.6, .26, MDARK, TBLADE, side=-1)
    t = A.part('turret', pivot=(0, -.02, 7.1), bevel=.003, seg=1, angle=40, model=False)     # chin gun turret (yaws about +Y; static today)
    with t.S(WEAP, 2.0):
        t.ball((0, 0, 0), .22, 10)
        t.box(-.09, -.12, .1, .09, .06, .35)
    with t.S(WEAPB, 2.0):
        for k in range(4):
            a = k * PI / 2 + PI / 4; t.cyl((math.cos(a) * .03, -.06 + math.sin(a) * .03, .3), (math.cos(a) * .03, -.06 + math.sin(a) * .03, .88), .012, .012, 6)
    A.anchor('hub', HUB); A.anchor('th', TH); A.anchor('gun', GUN); A.anchor('rk_l', RK); A.anchor('rk_r', (-RK[0], RK[1], RK[2])); A.anchor('smoke', SMOKE)
    A.anchor('exh_l', (1.0, 1.78, -2.45)); A.anchor('exh_r', (-1.0, 1.78, -2.45))
    A.anchor('nav_l', (3.42, .3, .2)); A.anchor('nav_r', (-3.42, .3, .2)); A.anchor('nav_tail', (0, 1.5, -10.25))


# ───────── paint ─────────
STD = lambda: [(MDARK, hexc('1f2120'), .45, .5), (MBARE, hexc('7b7f80'), .35, .85), (RUBBER, hexc('111111'), .9, 0), (BLADE, hexc('272a27'), .68, 0),
               (TBLADE, hexc('272a27'), .62, 0), (EXH, hexc('2a2622'), .55, .7), (INTAKE, hexc('0e0e0e'), .7, .3), (WEAP, hexc('3a3f33'), .55, .2),
               (WEAPB, hexc('121212'), .6, .4), (CABIN, hexc('0b0e10'), .1, 0), (GLASS, hexc('0a0d0f'), .05, 0), (SENSOR, hexc('2a2c2a'), .4, .2),
               (LIGHTR, hexc('ff2a20'), .2, 0), (LIGHTG, hexc('30ff60'), .2, 0), (LIGHTW, hexc('ffffff'), .2, 0)]


def blotch_camo(P, cols, scale=.5, seed=11, stretch=(1, .8, .45)):
    n = len(P); c = np.tile(cols[0], (n, 1))
    for k, cc in enumerate(cols[1:]):
        m = sstep(.56, .6, fbm(P * np.array(stretch, np.float32), scale, 3, seed=seed + 7 * k))
        c = mix(c, np.tile(cc, (n, 1)), m)
    return c


def digital_camo(P, cols, px=.11, seed=5):
    n = len(P); c = np.tile(cols[0], (n, 1))
    q1 = np.floor(P / px) * px; q2 = np.floor(P / (px * 3)) * px * 3
    for k, cc in enumerate(cols[1:]):
        v = .55 * fbm(q2, .9, 2, seed=seed + k * 13) + .45 * fbm(q1, 2.7, 2, seed=seed + k * 13 + 5)
        c = mix(c, np.tile(cc, (n, 1)), (v > .55 - .02 * k).astype(np.float32))
    return c


def nk_roundel(u, v, cu, cv, R, ts):
    """invented enemy-air-arm roundel (QUALITY §3: no real insignia): red rhombus on a white disc, dark-red ring -> (rgb, alpha)"""
    du, dv = u - cu, v - cv; rr = np.hypot(du, dv)
    red, ring, white = hexc('b2161b'), hexc('5a1416'), hexc('dddcd2')
    col = np.where((rr < R * .78)[:, None], white, ring)
    rh = np.abs(du) / (R * .42) + np.abs(dv) / (R * .62)
    col = np.where((rh < 1)[:, None], red, col)
    col = np.where(((np.abs(dv) < R * .06) & (np.abs(du) < R * .7) & (rh >= 1))[:, None], red, col)
    return col, np.clip(.5 + (R - rr) / np.maximum(ts, 1e-4), 0, 1)


def cn_insignia(u, v, cu, cv, R, ts):
    """invented second-faction marking (QUALITY §3: no real insignia): yellow-edged red triangle + red/yellow side bars"""
    du, dv = u - cu, v - cv; red, yel = hexc('b8141a'), hexc('e3b21f')
    sd = np.maximum(np.abs(du) * .87 + dv * .5, -dv) - R * .45                    # equilateral triangle, apex up
    bar = (np.abs(dv) < R * .26) & (np.abs(du) < R * 1.9); bar_in = (np.abs(dv) < R * .17) & (np.abs(du) < R * 1.82)
    col = np.where(bar_in[:, None], red, yel); a = bar.astype(np.float32)
    col = np.where((sd < 0)[:, None], yel, col); a = np.maximum(a, (sd < 0).astype(np.float32))
    col = np.where((sd < -R * .08)[:, None], red, col)
    return col, a


def panel_detail(T, ext, ZP, YP=(), XP=(), riv_z=(), yc=.8, w=.0045):
    P, N = T.P, T.N; h = np.zeros(T.n, np.float32)
    lz, _, _ = plane_lines(P, N, 2, ZP, w, T.ts); s = lz
    if YP: ly, _, _ = plane_lines(P, N, 1, YP, w, T.ts); s = s + ly
    if XP: lx, _, _ = plane_lines(P, N, 0, XP, w, T.ts); s = s + lx * (P[:, 1] > yc)
    h -= np.clip(s, 0, 1) * ext * .0022
    if riv_z:
        ang = np.arctan2(P[:, 1] - yc, P[:, 0])
        h += np.clip(rivet_rows(P, N, 2, riv_z, ang, .012, .04, .005, T.ts), 0, 1) * ext * .0009
    return h


def paint_livery(T, liv):
    """full material for one livery ('nk' | 'cn') -> base, rough, metal, height, emit (ORM / normal use the NK pass)"""
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, 7, 3, seed=3)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); emit = np.zeros((n, 3), np.float32)
    ext = T.m(HULL)
    if liv == 'nk':
        cam = blotch_camo(P, [hexc('535b38'), hexc('74644a'), hexc('2f3824')], .42, seed=17)
        belly = hexc('8d9ea6'); bl = sstep(-.05, -.3, y - .12 * np.clip(np.abs(x) - 1, 0, 9)) * (N[:, 1] < .2)
        cam = mix(cam, np.tile(belly, (n, 1)), bl)
        cam = cam * (1 + (cellhash(P, .8, 4) * .1 - .05)[:, None] + (fbm(P, 1.4, 3) - .5)[:, None] * .15)
        rough_e = .62 + .12 * nz
    else:
        cam = digital_camo(P, [hexc('8e9aa0'), hexc('6b777e'), hexc('aab3b6')], px=.085, seed=7)     # PLA grey-blue digital
        belly = hexc('aab3b8'); bl = sstep(.0, -.3, y - .1 * np.clip(np.abs(x) - .8, 0, 9)) * (N[:, 1] < .2)
        cam = mix(cam, np.tile(belly, (n, 1)), bl * .7)
        cam = cam * (1 + (cellhash(P, .8, 4) * .06 - .03)[:, None] + (fbm(P, 1.2, 3) - .5)[:, None] * .1)
        rough_e = .55 + .1 * nz
    base[ext] = cam[ext]; rough[ext] = rough_e[ext]
    base, rough, metal = basic_mats(T, base, rough, metal, STD(), nz)
    lz = plane_lines(P, N, 2, [-9.3, -8.2, -7.0, -5.8, -4.6, -3.5, -2.6, -1.8, -.9, .4, 1.3, 2.4, 3.6, 3.92, 6.68, 7.1], .0045, T.ts)[0]
    base = base * (1 - (.3 * np.clip(lz, 0, 1) * ext)[:, None])                # grime-filled seams read at distance
    base, rough, metal = basic_mats(T, base, rough, metal, [(COCK, hexc('4d7f7a'), .75, 0), (LEDGE, hexc('2e3a38'), .7, 0), (SEAT, hexc('4a4636'), .85, 0),
                                                            (SCREEN, hexc('0c0d0d'), .3, 0)], nz)
    ck = T.m(COCK)
    if ck.any():                                                               # Soviet-style blue-green cockpit, black glare shields, dark panels with dials
        ii = np.nonzero(ck)[0]; xx, yy, zz = x[ii], y[ii], z[ii]
        gs = ((zz > 4.94) & (zz < 5.26) & (yy > 1.11)) | ((zz > 5.97) & (zz < 6.35) & (yy > .69))
        pn = ((zz > 5.01) & (zz < 5.21) & (yy > .65) & (yy < 1.19)) | ((zz > 6.35) & (zz < 6.53)) | ((np.abs(xx) > .17) & (np.abs(xx) < .44) & (yy < .91) & (N[ii, 1] > .5))
        base[ii[pn]] = hexc('2a3534'); rough[ii[pn]] = .55
        knob = pn & (np.hypot((xx / .05) % 1 - .5, (np.where(N[ii, 1] > .5, zz, yy) / .045) % 1 - .5) < .2)
        base[ii[knob]] = hexc('101112'); base[ii[knob & (np.hypot((xx / .05) % 1 - .5, (np.where(N[ii, 1] > .5, zz, yy) / .045) % 1 - .5) > .14)]] = hexc('b9bbb2')
        base[ii[gs]] = hexc('121313'); rough[ii[gs]] = .95
    sc_ = T.m(SCREEN)
    if sc_.any():                                                              # round dials: white rim + ticks + needle on black
        ii = np.nonzero(sc_)[0]; cx = np.array([-.27, -.09, .09, .27], np.float32)[np.argmin(np.abs(x[ii, None] - np.array([-.27, -.09, .09, .27], np.float32)), 1)]
        du, dv = x[ii] - cx, y[ii] - .95; rr = np.hypot(du, dv); an = np.arctan2(dv, du)
        tick = (rr > .055) & (rr < .068) & ((an * 12 / PI) % 2 < .35); rim = rr > .068; ndl = (np.abs(du * np.sin(cx * 9) - dv * np.cos(cx * 9)) < .004) & (rr < .055)
        base[ii[tick | rim | ndl]] = hexc('d8d6cc')
    if liv == 'cn':
        wp = T.m(WEAP); base[wp] = hexc('6d7268') * (0.9 + .2 * nz[wp, None]); rough[wp] = .5
    h = panel_detail(T, ext, [-9.3, -8.2, -7.0, -5.8, -4.6, -3.5, -2.6, -1.8, -.9, .4, 1.3, 2.4, 3.6, 4.9, 6.1], [.1, 1.75], [-.55, .55],
                     riv_z=[-8.2, -5.8, -3.5, -1.8, 1.3, 3.6], yc=.8)
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .4)
        u, v = side_uv(P, s); zu = (lambda zz: -zz) if s > 0 else (lambda zz: zz)
        oc, _ = rect_outline(z, y, -.9, .9, -.05, 1.25, .005, T.ts, .06); h -= oc * sel * .0024; base *= (1 - .3 * oc * sel)[:, None]          # cabin door
        oc, _ = rect_outline(z, y, -1.0, 1.2, 1.55, 1.85, .005, T.ts, .04); h -= oc * sel * .002; base *= (1 - .3 * oc * sel)[:, None]         # cowl doors
        for zc in (-.3, .4, 1.1):                                                                          # cabin windows
            w = sel & (np.abs(z - zc) < .16) & (np.abs(y - .75) < .14); base[w] = hexc('0b0e10'); rough[w] = .08; metal[w] = 0
            h -= (rect_outline(z, y, zc - .16, zc + .16, .61, .89, .006, T.ts, .03)[0] * sel) * .0012
        if liv == 'nk':
            c, a = nk_roundel(u, v, zu(-6.0), 1.3, .3, T.ts); m = sel & (a > 0); base[m] = mix(base[m], c[m], a[m])
            t = text_mask(u, v, '57', zu(3.0), .75, .42, .17, T.ts) * sel
            t2 = np.clip(text_mask(u, v, '57', zu(3.0), .75, .42, .3, T.ts) * sel - t, 0, 1)
            base = mix(base, np.tile(hexc('c8c7bd'), (n, 1)), t2 * .95); base = mix(base, np.tile(hexc('9b1a17'), (n, 1)), t * .95)
        else:
            c, a = cn_insignia(u, v, zu(-6.0), 1.3, .26, T.ts); m = sel & (a > 0); base[m] = mix(base[m], c[m], a[m])
            t = text_mask(u, v, '035', zu(3.0), .75, .34, .15, T.ts) * sel
            base = mix(base, np.tile(hexc('e8e6dc'), (n, 1)), t * .95)
            t = text_mask(u, v, 'LH92035', zu(-8.2), 1.5, .11, .14, T.ts) * sel
            base = mix(base, np.tile(hexc('15181a'), (n, 1)), t * .9)
    bl = T.m(BLADE)
    if bl.any():
        q = P[bl] - np.array(HUB, np.float32); rad_ = np.hypot(q[:, 0], q[:, 2]); ii = np.nonzero(bl)[0]
        base[ii[rad_ > 8.6 - .35]] = hexc('c9a020') if liv == 'nk' else hexc('d8d8d0')
    tb = T.m(TBLADE)
    if tb.any():
        q = P[tb] - np.array(TH, np.float32); rr = np.hypot(q[:, 1], q[:, 2]); ii = np.nonzero(tb)[0]
        base[ii[(rr > 1.0) & (rr < 1.2)]] = hexc('d0d0c8'); base[ii[rr > 1.35]] = hexc('a1161c') if liv == 'nk' else hexc('d0d0c8')
    for sid_, e in ((LIGHTR, (4, .2, .1)), (LIGHTG, (.2, 4, .6)), (LIGHTW, (4, 4, 4))):
        emit[T.m(sid_)] = e
    base, rough, metal = weather(T, base, rough, metal, ext.astype(np.float32) * (1 if liv == 'nk' else .7),
                                 exhausts=[((1.0, 1.78, -2.45), (.38, -.12, -.9)), ((-1.0, 1.78, -2.45), (-.38, -.12, -.9))], oil_band=(.9, 2.0), chip_k=.9)
    base, rough, metal, h = AK.realism(T, base, rough, metal, h, ext.astype(np.float32), chip_k=.9, bleach=.08, mud_y=.7, ground=-1.04)
    inner = T.m(COCK, SEAT, LEDGE).astype(np.float32)
    base, rough, metal, h = AK.realism(T, base, rough, metal, h, inner, bleach=0, streak=.2, scratch=1.4, smudge=.8)
    gl = T.m(GLASS, CABIN); base[gl] = hexc('0b0f12'); rough[gl] = .05; metal[gl] = 0
    em = emit.sum(1) > 0; base[em] = np.maximum(base[em], emit[em] / 6)
    return base, rough, metal, h, emit


def paint(T):
    T.base, T.rough, T.metal, T.height, T.emit = paint_livery(T, 'nk')


from heli_808 import cu_shot as AK_cu

if __name__ == '__main__':
    A = Asset('nka', emissive=True, glass=dict(tint=(.06, .07, .072), alpha=.16, rough=.02), ao_dist=.8, ao_samples=16)
    A.glass_sids = {GLASS}
    A.ao_keep = {CABIN, COCK, SEAT, LEDGE}
    AK.DEN_BY_SID.update({HULL: 2.2, FAIR: 1.6, BLADE: 1.4, COCK: .6, SEAT: .6, LEDGE: .5})            # hull texels first (seen from outside only)
    def shots(A, d):
        out = AK_cu((3.8, 1.9, 10.0), (0, .9, 5.4), 38)(A, d)
        out.append(AK.shot(A, os.path.join(d, 'nka_beauty_fl.png'), (11.5, 3.0, 13.5), (0, 1.0, .6), 42, size=(960, 540), spp=56, sun=(32, 120)))
        out.append(AK.shot(A, os.path.join(d, 'nka_cockpit.png'), (1.8, 2.6, 7.6), (0, 1.0, 5.0), 34, size=(960, 540), spp=56, sun=(40, 120)))
        return out
    A.run(build, paint, extra_shots=shots)
