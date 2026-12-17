# games: tkw
# budget: 45000 0.4
# maps: 1k
# nka.py — HERO: enemy attack helicopter (Mi-24 'Hind'-class: stepped tandem canopies, anhedral stub wings, 2 rocket pods,
# ATGM rails, chin gun turret) for the TKW heli waves. Replaces mod_tkwair.js buildEnemies() 'tka_nka' + rotor 'tka_nkar'
# (5 x R8.6) + tail rotor 'tka_nkat' (3 x R1.6). Ported from the scratch asset pass ($S/assets/air/src/tka_nka.py).
# ONE mesh, TWO liveries in the same UV layout (DESIGN §3.3 A1: 'cna' = same mesh + CN livery texture):
#   embedded baseColor = NK (KPAF olive / brown blotches, light-blue belly, invented red-rhombus roundels, tactical '57')
#   tex/tkw/livery_cn.webp = PLA Army Aviation digital camo (livery_nk.webp dropped: it duplicated the embedded baseColor),
#   invented triangle marking with red/yellow bars, '035' — swap material.map; ORM / normal stay shared.
# Anchors = ED.nka (mod_tkwair.js:631): hub [0,2.78,.5] (node 'hub' spins about +Y, child blades 'blade0..4'),
#   th [-.22,2.7,-10.1] (node 'tailrotor' spins about +X), gun [0,-.08,8] (pt_gun, at the chin turret muzzle),
#   rk [+-2.2,-.02,1.6] (pt_rk_l / pt_rk_r = rocket pod fronts), damage smoke [0,1.8,-2] (pt_smoke, mod_tkwair.js:845 area).
#   For ED.cna (hub [0,2.28,.3], R 6.5) draw this mesh with uniform scale ~.756 (R ratio) and the CN livery — the gun /
#   rk / th constants of cna then differ by up to ~.4 m from the scaled sockets (P13: either scale the sockets or tune ED.cna).
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import heli_808 as AK
from heli_808 import Part, Asset, trs, span, kf, smooth, lerp, sq, np, PI, fbm, cellhash, sstep, mix, hexc, plane_lines, rivet_rows, \
    rect_outline, text_mask, star_sd, side_uv, weather, basic_mats, main_rotor, tail_rotor, Vector, Matrix

HULL, GLASS, MDARK, MBARE, RUBBER, BLADE, TBLADE, EXH, INTAKE, WEAP, WEAPB, LIGHTR, LIGHTG, LIGHTW, CABIN, FAIR, SENSOR = range(1, 18)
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
    with p.S(WEAPB, 1.2):
        p.disc((x, y, z + L / 2 + .002), (0, 0, 1), r * .72, 16, .004)


def build(A):
    b = A.part('body', bevel=.01, seg=1, angle=34)
    with b.S(HULL, 1.0, nobev=1):
        fuselage(b, KS, -10.2, 7.6, 72, 56, glass_fn=lambda c: c.z > 6.75 and c.y > .25 and abs(c.x) < .3)
    with b.S(GLASS, 1.2, nobev=1):                                     # stepped tandem canopies (gunner front, pilot higher behind)
        b.ball((0, .88, 5.95), .5, 10, .82, 1.3)
        b.ball((0, 1.42, 4.55), .56, 10, .74, 1.35)
    with b.S(HULL, 1.2):                                               # canopy frames
        for zc, yc, r, sz in ((5.95, .88, .5, 1.3), (4.55, 1.42, .56, 1.35)):
            ky = .82 if zc > 5 else .74
            for k in (-.45, .05, .5):
                zz = zc + k * r * sz; rr = r * math.sqrt(max(0, 1 - (k * .95) ** 2))
                b.tube([(math.cos(a) * rr * 1.01, yc + math.sin(a) * rr * ky * 1.01, zz) for a in np.linspace(.15, PI - .15, 9)], .02, 6, False)
            b.tube([(0, yc + r * ky * 1.01, zc - r * sz * .9), (0, yc + r * ky * 1.02, zc), (0, yc + r * .5, zc + r * sz * .85)], .022, 6, False)
    for s in (1, -1):
        with b.S(HULL, 1.0):                                           # stub wings with anhedral + wingtip launcher rails
            b.airfoil(((s * .9, .62, 1.45), (0, 0, -1.95), (0, 1, 0), .12), ((s * 3.4, .27, .95), (0, 0, -.95), (-s * .15, 1, 0), .1), nchord=8)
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
    h -= np.clip(s, 0, 1) * ext * .0012
    if riv_z:
        ang = np.arctan2(P[:, 1] - yc, P[:, 0])
        h += np.clip(rivet_rows(P, N, 2, riv_z, ang, .012, .04, .005, T.ts), 0, 1) * ext * .0006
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
    if liv == 'cn':
        wp = T.m(WEAP); base[wp] = hexc('6d7268') * (0.9 + .2 * nz[wp, None]); rough[wp] = .5
    h = panel_detail(T, ext, [-9.3, -8.2, -7.0, -5.8, -4.6, -3.5, -2.6, -1.8, -.9, .4, 1.3, 2.4, 3.6, 4.9, 6.1], [.1, 1.75], [-.55, .55],
                     riv_z=[-8.2, -5.8, -3.5, -1.8, 1.3, 3.6], yc=.8)
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .4)
        u, v = side_uv(P, s); zu = (lambda zz: -zz) if s > 0 else (lambda zz: zz)
        oc, _ = rect_outline(z, y, -.9, .9, -.05, 1.25, .005, T.ts, .06); h -= oc * sel * .0014          # cabin door
        oc, _ = rect_outline(z, y, -1.0, 1.2, 1.55, 1.85, .005, T.ts, .04); h -= oc * sel * .001         # cowl doors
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
    gl = T.m(GLASS, CABIN); base[gl] = hexc('0b0f12'); rough[gl] = .05; metal[gl] = 0
    em = emit.sum(1) > 0; base[em] = np.maximum(base[em], emit[em] / 6)
    return base, rough, metal, h, emit


def paint(T):
    T.base, T.rough, T.metal, T.height, T.emit = paint_livery(T, 'nk')


from heli_808 import cu_shot as AK_cu

if __name__ == '__main__':
    A = Asset('nka', emissive=True, glass=dict(tint=(.04, .05, .06), alpha=.75, rough=.04), ao_dist=.8, ao_samples=16)
    A.glass_sids = {GLASS}
    A.ao_keep = {CABIN}
    AK.DEN_BY_SID.update({HULL: 2.2, FAIR: 1.6, BLADE: 1.4})            # hull texels first (seen from outside only)
    A.extra_tex = [(lambda T: paint_livery(T, 'cn')[0], os.path.join(LIV, 'livery_cn.webp'), 80)]   # livery_nk dropped: = the embedded baseColor, unused (P13 loads livery_cn only)
    A.run(build, paint, extra_shots=AK_cu((3.8, 1.3, 10.0), (0, 0.5, 5.8), 40))
