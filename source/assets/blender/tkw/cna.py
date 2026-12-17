# games: tkw
# budget: 45000 0.5
# maps: 1k
# cna.py — HERO: enemy Chinese-faction attack helicopter, its OWN airframe (not a recolour of nka): slim dedicated attack
# helicopter in the Z-10 class silhouette — narrow tall fuselage, stepped tandem cockpits under a faceted canopy (gunner front
# low, pilot behind high), engines either side of the mast with outward-angled IR-suppressed exhausts, short stub wings with a
# rocket pod + 4-round ATGM rack each side, chin cannon turret, nose EO ball, tailwheel gear, 5-blade main / 4-blade tail rotor.
# Invented markings only (QUALITY §3): triangle + bar faction mark (nka.cn_insignia), tactical '17', serial 'LH 7317'.
# Anchors = ED.cna (mod_tkwair.js:901): hub [0,2.28,.3] (node 'hub' spins about +Y, child blades 'blade0..4', R 6.5),
#   th [.18,2.4,-8.8] (node 'tailrotor' spins about +X, on the +X side of the fin), gun [0,-.03,6.4] (pt_gun, chin muzzle),
#   rk [+-2,.05,1.4] (pt_rk_l / pt_rk_r = rocket pod fronts); node / empty contract otherwise = nka (body, turret, pt_smoke,
#   pt_exh_l / pt_exh_r, pt_nav_l / pt_nav_r / pt_nav_tail). Draw at scale 1.
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import heli_808 as AK
from heli_808 import Asset, span, kf, smooth, lerp, sq, np, PI, fbm, cellhash, sstep, mix, hexc, rect_outline, text_mask, side_uv, \
    weather, basic_mats, main_rotor, tail_rotor, canopy_hull, canopy_frames, Vector
from nka import wheel, strut, cn_insignia, panel_detail

HULL, GLASS, MDARK, MBARE, RUBBER, BLADE, TBLADE, EXH, INTAKE, WEAP, WEAPB, LIGHTR, LIGHTG, LIGHTW, COCK, SEAT, SCREEN, SENSOR, LEDGE, \
    AMMO = range(1, 21)
HUB, TH, GUN, RK, SMOKE = (0, 2.28, .3), (.18, 2.4, -8.8), (0, -.03, 6.4), (2.0, .05, 1.4), (0, 1.6, -1.6)
KC = [[-9.4, .07, .1, 1.66, 2], [-8.6, .13, .19, 1.58, 2], [-6.0, .22, .29, 1.44, 2.2], [-3.6, .36, .45, 1.27, 2.2], [-2.2, .56, .76, 1.02, 1.8],
      [-1.0, .64, .94, .86, 1.7], [1.2, .66, .98, .8, 1.7], [2.6, .6, .97, .76, 1.75], [3.6, .55, .9, .7, 1.8], [4.6, .47, .78, .6, 1.8],
      [5.5, .33, .55, .45, 1.9], [6.1, .16, .28, .33, 2], [6.35, .03, .06, .32, 2]]
CZ0, CZ1 = 2.35, 5.3                                                   # canopy: pilot (rear, high) + gunner (front, low)
SILL = [(2.35, 1.12), (3.7, 1.12), (3.9, .92), (5.3, .92)]
CREST = [(2.35, 1.74), (2.7, 1.76), (3.4, 1.74), (3.85, 1.45), (4.0, 1.44), (4.75, 1.38), (5.3, 1.06)]
EXH_L, EXH_R = (.78, 1.92, -1.95), (-.78, 1.92, -1.95)


def build(A):
    b = A.part('body', bevel=.008, seg=1, angle=34)
    zs = sorted(set([round(z, 4) for z in span(-9.4, -2.3, 22) + span(-2.2, 2.3, 14) + span(CZ0, CZ1, 18) + span(5.35, 6.35, 6)]))
    with b.S(HULL, 1.0, nobev=1):
        arc = canopy_hull(b, KC, zs, CZ0, CZ1, SILL, CREST, nb=40, nt=10, ec=1.25, glass_sid=GLASS, inner=(COCK, LEDGE), sc=.93)
    with b.S(HULL, 2.2):                                               # canopy frames: aft arch, centre arch, step arch, windscreen arch, rails
        canopy_frames(b, arc, (2.36, 3.05, 3.82, 4.72, 5.28), (CZ0, CZ1), (.3 * PI, .7 * PI), r=.02, rl=.014)
        b.tube([arc(z, PI / 2, .014) for z in np.linspace(4.72, 5.28, 6)], .018, 6, True)            # windscreen centre post
        for t in (0.0, PI):
            b.tube([arc(z, t, .02) for z in np.linspace(CZ0, CZ1, 22)], .028, 6, True)               # sill rails
    # ---- cockpits: floors, seats, panels + glare shields, sticks, consoles, sights ----
    with b.S(COCK, 2.0):
        b.box(-.36, .48, 2.35, .36, .53, 3.78); b.box(-.3, .22, 3.85, .3, .27, 5.25)             # floors (pilot higher)
        b.box(-.33, .53, 3.62, .33, 1.18, 3.78)                                                     # pilot panel / bulkhead to the gunner
        b.hexa([(-.34, 1.12, 3.52), (.34, 1.12, 3.52), (-.34, 1.24, 3.58), (.34, 1.24, 3.58), (-.3, 1.12, 3.8), (.3, 1.12, 3.8), (-.3, 1.2, 3.8), (.3, 1.2, 3.8)])
        b.box(-.29, .27, 4.92, .29, .9, 5.1)                                                        # gunner panel
        b.hexa([(-.29, .86, 4.85), (.29, .86, 4.85), (-.29, .96, 4.9), (.29, .96, 4.9), (-.22, .86, 5.12), (.22, .86, 5.12), (-.22, .92, 5.12), (.22, .92, 5.12)])
        for s in (1, -1):
            b.box(*sorted((s * .2, s * .36))[:1], .53, 2.6, *sorted((s * .2, s * .36))[1:], .78, 3.5)    # side consoles (pilot)
            b.box(*sorted((s * .17, s * .3))[:1], .27, 4.1, *sorted((s * .17, s * .3))[1:], .55, 4.85)   # (gunner)
        b.box(-.07, .27, 4.55, .07, .95, 4.7); b.box(-.11, .95, 4.5, .11, 1.06, 4.72)            # gunner sight column + hood
    with b.S(SEAT, 2.4):
        for (y0, z0, hb) in ((.53, 2.42, .78), (.27, 3.9, .72)):
            b.box(-.22, y0 + .12, z0 + .1, .22, y0 + .24, z0 + .52)                               # pan
            b.box(-.24, y0 + .12, z0, .24, y0 + .12 + hb, z0 + .1)                                # back
            b.box(-.13, y0 + .12 + hb, z0 + .01, .13, y0 + .26 + hb, z0 + .09)                    # head rest
            b.box(-.16, y0, z0 + .15, .16, y0 + .12, z0 + .45)                                     # bucket base
    with b.S(MBARE, 2.4):
        for (y0, z0) in ((.53, 3.15), (.27, 4.45)):
            b.cyl((0, y0, z0), (0, y0 + .5, z0 + .08), .016, .013, 8); b.cyl((0, y0 + .48, z0 + .07), (0, y0 + .58, z0 + .09), .028, .028, 8)
            for s in (1, -1): b.cyl((s * .27, y0 + .25, z0 - .35), (s * .27, y0 + .45, z0 - .2), .014, .014, 8)   # collective / throttle
    with b.S(SCREEN, 2.0):
        for x in (-.17, .17):
            b.box(x - .13, .82, 3.615, x + .13, 1.08, 3.62); b.box(x - .1, .5, 4.915, x + .1, .74, 4.92)
    # ---- engines, intakes, IR-suppressed exhausts, mast fairing ----
    for s in (1, -1):
        with b.S(HULL, 1.0):
            b.lathe(span(-1.7, 1.65, 10), lambda z, s=s: [.3 * (1 - .35 * smooth(1.2, 1.65, z)) * (1 - .25 * smooth(-1.2, -1.7, z)), .3 * (1 - .3 * smooth(1.2, 1.65, z)),
                                                         1.78, 1.8, s * .5], 16, cap=True)
        with b.S(INTAKE, 1.4):
            b.cyl((s * .5, 1.8, 1.66), (s * .5, 1.8, 1.5), .19, .17, 14)
        with b.S(EXH, 1.2):
            b.cyl((s * .55, 1.82, -1.55), (s * .78, 1.92, -1.95), .2, .17, 14, cap=False)
            for f_ in b.cyl((s * .55, 1.82, -1.5), (s * .78, 1.92, -1.93), .16, .14, 14, cap=False):
                if f_: f_.normal_flip()
            b.disc((s * .58, 1.84, -1.6), (s * .58, .25, -1), .15, 14, .01)
        with b.S(MBARE, 2.0):                                          # cowl latches + hinge line
            for z in (-.9, -.1, .7): b.box(s * .79 - .01, 1.74, z - .05, s * .79 + .01, 1.8, z + .05)
    with b.S(HULL, 1.0):
        b.lathe(span(-2.3, 2.3, 12), lambda z: [.5 * (1 - .5 * smooth(1.5, 2.3, z)) * (1 - .45 * smooth(-1.4, -2.3, z)), .32 * (1 - .3 * smooth(1.6, 2.3, z)), 1.72, 1.9], 18, cap=True)
    with b.S(MDARK, 1.2):
        b.cyl((0, 1.95, .3), (0, 2.2, .3), .14, .12, 14); b.cyl((0, 2.0, .3), (0, 2.08, .3), .3, .26, 18)
        for k in range(3):
            a = k * 2 * PI / 3; b.box(.22 * math.cos(a) - .02, 1.92, .3 + .22 * math.sin(a) - .02, .22 * math.cos(a) + .02, 2.08, .3 + .22 * math.sin(a) + .02)
    # ---- stub wings: rocket pod (outer of the pylon pair) + 4-round ATGM rack (inner) ----
    for s in (1, -1):
        with b.S(HULL, 1.0):
            b.airfoil(((s * .55, .62, 1.95), (0, 0, -1.15), (0, 1, 0), .13), ((s * 2.55, .5, 1.7), (0, 0, -.8), (-s * .1, 1, 0), .11), nchord=8)
            x0, x1 = sorted((s * 2.5, s * 2.6)); b.box(x0, .42, .95, x1, .58, 1.75)                # tip fairing
        with b.S(MDARK, 1.4):
            for xp, zp, y0 in ((s * 2.0, 1.25, .2), (s * 1.25, 1.35, .36)):
                x0, x1 = sorted((xp - .035, xp + .035)); b.box(x0, y0, zp - .55, x1, .56, zp + .2)   # pylons
        with b.S(WEAP, 1.4):                                           # 19-tube pod, front at RK
            L, r = 1.55, .19; zc = RK[2] - L / 2
            b.lathe(span(zc - L / 2, zc + L / 2, 8), lambda zz, zc=zc, s=s: [r * (1 - .3 * smooth(zc + L * .3, zc + L / 2, zz)) * (1 - .2 * smooth(zc - L * .35, zc - L / 2, zz)),
                                                                          r * (1 - .3 * smooth(zc + L * .3, zc + L / 2, zz)) * (1 - .2 * smooth(zc - L * .35, zc - L / 2, zz)), RK[1], 2, s * RK[0]], 16, cap=True)
            for dz in (-.45, .35): b.lathe([zc + dz - .02, zc + dz + .02], lambda zz: [r + .006, r + .006, RK[1], 2, s * RK[0]], 16, cap=True)
        with b.S(WEAPB, 1.6):
            for k in range(7):
                a = k * 2 * PI / 7; rr = 0 if k == 0 else .1
                b.disc((s * RK[0] + rr * math.cos(a) * (k > 0), RK[1] + rr * math.sin(a) * (k > 0), RK[2] + .002), (0, 0, 1), .028, 8, .004)
        with b.S(WEAP, 1.6):                                           # ATGM rack: 2 x 2 launch tubes with seeker caps
            for dx in (-.09, .09):
                for dy in (.0, .17):
                    xx = s * 1.25 + dx; b.cyl((xx, .2 + dy - .1, .35), (xx, .2 + dy - .1, 1.55), .075, .075, 10)
            x0, x1 = sorted((s * 1.25 - .2, s * 1.25 + .2)); b.box(x0, .345, .5, x1, .38, 1.4)
        with b.S(SENSOR, 1.6):
            for dx in (-.09, .09):
                for dy in (.0, .17): b.disc((s * 1.25 + dx, .1 + dy, 1.556), (0, 0, 1), .07, 10, .006)
    # ---- landing gear: trailing-arm mains, tail wheel ----
    for s in (1, -1):
        wheel(b, (s * .95, -.72, 1.75), .27, .18); strut(b, (s * .4, -.1, 2.05), (s * .92, -.7, 1.75)); strut(b, (s * .45, .25, 1.6), (s * .9, -.62, 1.78), .035)
        with b.S(MBARE, 1.4): b.cyl((s * .62, -.35, 1.95), (s * .78, -.5, 1.85), .06, .05, 10)       # oleo
    with b.S(MBARE, 1.4): b.tube([(0, 1.18, -7.6), (0, .82, -7.75), (0, .62, -7.85)], .04, 8, True)
    wheel(b, (0, .5, -7.85), .14, .1)
    # ---- nose: EO ball + air-data probe; chin fairing ----
    with b.S(SENSOR, 1.6):
        b.ball((0, .3, 6.27), .2, 10); b.cyl((0, .48, 6.2), (0, .55, 6.18), .08, .06, 10)
        b.cyl((.18, .25, 5.6), (.24, .25, 6.6), .02, .01, 8)
    with b.S(MDARK, 1.4):
        b.cyl((0, -.1, 5.6), (0, .02, 5.6), .26, .22, 18)              # turret ring under the nose
    # ---- tail: swept fin (rotor on +X), small ventral, h-stab with end plates ----
    with b.S(HULL, 1.0):
        b.airfoil(((0, 1.55, -7.8), (0, 0, -1.1), (1, 0, 0), .14), ((0, 3.1, -8.9), (0, 0, -.6), (1, 0, 0), .13), nchord=8)
        b.airfoil(((0, 1.35, -8.0), (0, 0, -.9), (1, 0, 0), .12), ((0, 1.0, -8.5), (0, 0, -.6), (1, 0, 0), .1), nchord=6)
        for s in (1, -1):
            b.airfoil(((s * .1, 1.62, -6.7), (0, 0, -.65), (0, 1, 0), .11), ((s * 1.25, 1.66, -6.95), (0, 0, -.45), (0, 1, 0), .1), nchord=6)
            x0, x1 = sorted((s * 1.22, s * 1.27)); b.box(x0, 1.45, -7.05, x1, 1.88, -6.5)
        b.lathe(span(-9.1, -8.5, 5), lambda z: [.09 * math.sqrt(max(.05, 1 - ((z + 8.8) / .3) ** 2)), .12 * math.sqrt(max(.05, 1 - ((z + 8.8) / .3) ** 2)), 2.4, 2.2, .07], 12, cap=True)
    with b.S(MDARK, 1.0):
        b.cyl((0, 1.72, -3.3), (0, 2.0, -3.6), .012, .008, 6)          # antennas
        b.box(-.01, 1.0, -4.2, .01, 1.2, -3.9)
    with b.S(LIGHTR, 1.0): b.ball((2.62, .5, 1.4), .035, 6); b.ball((0, -.82, -1.0), .045, 6)
    with b.S(LIGHTG, 1.0): b.ball((-2.62, .5, 1.4), .035, 6)
    with b.S(LIGHTW, 1.0): b.ball((0, 1.6, -9.45), .03, 6)
    # ---- moving parts ----
    main_rotor(A, HUB, 5, 6.5, .42, MDARK, BLADE, hub_r=.26, droop=.012, damper=True)
    tail_rotor(A, TH, 4, 1.2, .2, MDARK, TBLADE, side=1)
    t = A.part('turret', pivot=(0, -.03, 5.6), bevel=.003, seg=1, angle=40, model=False)       # chin cannon (yaws about +Y)
    with t.S(WEAP, 2.4):
        t.ball((0, -.04, 0), .17, 10); t.box(-.08, -.12, .05, .08, .04, .3)
    with t.S(WEAPB, 2.4):
        t.cyl((0, 0, .28), (0, 0, .8), .03, .028, 8); t.cyl((0, 0, .5), (0, 0, .62), .042, .042, 10)   # barrel + muzzle brake to GUN
    A.anchor('hub', HUB); A.anchor('th', TH); A.anchor('gun', GUN); A.anchor('rk_l', RK); A.anchor('rk_r', (-RK[0], RK[1], RK[2])); A.anchor('smoke', SMOKE)
    A.anchor('exh_l', EXH_L); A.anchor('exh_r', EXH_R)
    A.anchor('nav_l', (2.62, .5, 1.4)); A.anchor('nav_r', (-2.62, .5, 1.4)); A.anchor('nav_tail', (0, 1.6, -9.45))


# ───────── paint ─────────
def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, 7, 3, seed=3); nz1 = fbm(P, 1.3, 4)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); emit = np.zeros((n, 3), np.float32)
    ext = T.m(HULL)
    # PLA-style grey-green, soft darker grey disruptive band on top, lighter grey belly, per-panel tone
    c = np.tile(hexc('414a43'), (n, 1))
    c = mix(c, np.tile(hexc('30372f'), (n, 1)), sstep(.56, .62, fbm(P * np.array([1, .7, .4], np.float32), .5, 3, seed=23)) * .8)
    c = mix(c, np.tile(hexc('59615b'), (n, 1)), sstep(.15, -.25, y - .12 * np.clip(np.abs(x) - .9, 0, 9)) * (N[:, 1] < .3) * .75)
    pt = cellhash(P + np.array([.11, .05, .27], np.float32), .7, 4) * .12 - .06
    c = c * (1 + pt[:, None] + (nz1[:, None] - .5) * .14)
    c = mix(c, c * 1.3 + .01, np.clip(N[:, 1], 0, 1) ** 2 * sstep(.3, .7, fbm(P, 2.2, 3, seed=9)) * .2)
    base[ext] = c[ext]; rough[ext] = (.6 + .12 * nz + pt * .5)[ext]
    base, rough, metal = basic_mats(T, base, rough, metal, [
        (MDARK, hexc('1f2120'), .45, .5), (MBARE, hexc('7b7f80'), .35, .85), (RUBBER, hexc('111111'), .9, 0), (BLADE, hexc('2b2e2c'), .66, 0),
        (TBLADE, hexc('2b2e2c'), .62, 0), (EXH, hexc('2c2824'), .55, .7), (INTAKE, hexc('0f0f0f'), .7, .3), (WEAP, hexc('50574d'), .55, .2),
        (WEAPB, hexc('141414'), .6, .4), (GLASS, hexc('0a0d0f'), .05, 0), (SENSOR, hexc('26292a'), .35, .2), (COCK, hexc('4b5250'), .75, 0),
        (LEDGE, hexc('2c302e'), .7, 0), (SEAT, hexc('3b3f33'), .85, 0), (SCREEN, hexc('050706'), .15, 0),
        (LIGHTR, hexc('ff2a20'), .2, 0), (LIGHTG, hexc('30ff60'), .2, 0), (LIGHTW, hexc('ffffff'), .2, 0)], nz)
    sn = T.m(SENSOR) & (np.hypot(x, y - .3) < .19) & (z > 6.3)
    base[sn] = hexc('1a2a35'); rough[sn] = .08; metal[sn] = .6                                    # EO ball windows
    ck = T.m(COCK)
    if ck.any():                                                               # glare shields matt black, panels dark with knobs
        ii = np.nonzero(ck)[0]; xx, yy, zz = x[ii], y[ii], z[ii]
        gs = ((zz > 3.5) & (zz < 3.82) & (yy > 1.11)) | ((zz > 4.84) & (zz < 5.13) & (yy > .85))
        pn = ((zz > 3.6) & (zz < 3.8) & (yy > .53)) | ((zz > 4.9) & (zz < 5.11) & (yy > .27)) | ((np.abs(xx) > .16) & (yy < .8) & (np.abs(xx) < .37))
        base[ii[pn]] = hexc('282b2a'); rough[ii[pn]] = .55
        knob = pn & (np.hypot((xx / .045) % 1 - .5, (np.where(np.abs(N[ii, 1]) > .5, zz, yy) / .04) % 1 - .5) < .17)
        base[ii[knob]] = hexc('a3a59c')
        base[ii[gs]] = hexc('121313'); rough[ii[gs]] = .95
    sc = T.m(SCREEN)
    if sc.any():                                                               # MFDs: dim green map / amber page
        ii = np.nonzero(sc)[0]; q3 = np.stack([x[ii] * 30, y[ii] * 30, z[ii] * 3], 1).astype(np.float32); fq = fbm(q3, 1, 3)
        col = hexc('041006') + (sstep(.47, .5, fq) * (1 - sstep(.5, .53, fq)))[:, None] * np.array([.2, 1.1, .3], np.float32)
        emit[ii] = np.where((x[ii] > 0)[:, None], col, col[:, [1, 1, 2]] * np.array([1, .55, .1], np.float32)) * 1.2
    h = panel_detail(T, ext, [-8.0, -6.8, -5.4, -4.0, -3.0, -2.2, -1.3, -.3, .7, 1.6, 2.35, 3.82, 5.3, 5.8], [.15, 1.55], [-.38, .38],
                     riv_z=[-6.8, -4.0, -2.2, -.3, 1.6, 5.3], yc=.8)
    lz = AK.plane_lines(P, N, 2, [-2.2, -1.3, -.3, .7, 1.6, 2.35, 5.3, 5.8, -4.0, -6.8], .0045, T.ts)[0]
    base = base * (1 - (.3 * np.clip(lz, 0, 1) * ext)[:, None])                # grime-filled seams read at distance
    hatch = np.zeros(n, np.float32)
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .35)
        u, v = side_uv(P, s); zu = (lambda zz: -zz) if s > 0 else (lambda zz: zz)
        for (z0, z1, y0, y1) in ((-1.25, 1.15, 1.5, 1.95), (-.9, .3, .3, .95), (.5, 1.7, .25, .8), (-3.4, -2.6, .95, 1.4), (5.35, 5.9, .2, .5)):
            hatch += rect_outline(z, y, z0, z1, y0, y1, .005, T.ts, .035)[0] * sel
        c_, a_ = cn_insignia(u, v, zu(-4.9), 1.27, .2, T.ts); m = sel & (a_ > 0); base[m] = mix(base[m], c_[m], a_[m] * .93)
        t = text_mask(u, v, '17', zu(1.0), .7, .38, .15, T.ts) * sel
        t2 = np.clip(text_mask(u, v, '17', zu(1.0), .7, .38, .26, T.ts) * sel - t, 0, 1)
        base = mix(base, np.tile(hexc('15181a'), (n, 1)), t2 * .9); base = mix(base, np.tile(hexc('d9d6c8'), (n, 1)), t * .93)
        t = text_mask(u, v, 'LH 7317', zu(-7.2), 1.5, .1, .14, T.ts) * sel; base = mix(base, np.tile(hexc('15181a'), (n, 1)), t * .9)
        t = text_mask(u, v, 'NO STEP', zu(-2.0), 1.55, .05, .15, T.ts) * sel; base = mix(base, np.tile(hexc('15181a'), (n, 1)), t * .85)
    h -= np.clip(hatch, 0, 1) * .0024; base = base * (1 - .25 * np.clip(hatch, 0, 1)[:, None])
    wk = ext & (N[:, 1] > .75) & (np.abs(x) > .5) & (z > -1.6) & (z < 1.5) & (y > 1.6)
    base[wk] = hexc('2a2d2c') * (.85 + .3 * nz[wk, None]); rough[wk] = .85                   # non-slip walkways on the engine decks
    st = ext & (z < -7.55) & (z > -7.75) & (y > 1.2) & (np.abs(N[:, 0]) > .3)                 # thin red warning band ahead of the tail rotor
    base[st] = hexc('8e1a18')
    bl = T.m(BLADE)
    if bl.any():
        q = P[bl] - np.array(HUB, np.float32); rad_ = np.hypot(q[:, 0], q[:, 2]); ii = np.nonzero(bl)[0]
        base[ii[rad_ > 6.5 - .3]] = hexc('c9a020')
    tb = T.m(TBLADE)
    if tb.any():
        q = P[tb] - np.array(TH, np.float32); rr = np.hypot(q[:, 1], q[:, 2]); ii = np.nonzero(tb)[0]
        base[ii[(rr > .75) & (rr < .9)]] = hexc('d0d0c8'); base[ii[rr > 1.02]] = hexc('a1161c')
    for sid_, e in ((LIGHTR, (4, .2, .1)), (LIGHTG, (.2, 4, .6)), (LIGHTW, (4, 4, 4))):
        emit[T.m(sid_)] = e
    for (p0, d) in ((EXH_L, (.55, .1, -.85)), (EXH_R, (-.55, .1, -.85))):                    # IR-suppressor heat discolouration
        p0 = np.asarray(p0, np.float32); d = np.asarray(d, np.float32); d /= np.linalg.norm(d); rel = P - p0; al = rel @ d
        k = np.exp(-(np.linalg.norm(rel - al[:, None] * d, axis=1) / (.18 + np.clip(al, 0, 9) * .12)) ** 2) * (al > -.3) * np.exp(-np.clip(al, 0, 99) / 2.2)
        base = mix(base, np.tile(hexc('4a3a2a'), (n, 1)), np.clip(k, 0, 1) * ext * .35)
    base, rough, metal = weather(T, base, rough, metal, ext.astype(np.float32),
                                 exhausts=[(EXH_L, (.55, .1, -.85)), (EXH_R, (-.55, .1, -.85))], oil_band=(1.0, 2.0), chip_k=.8)
    base, rough, metal, h = AK.realism(T, base, rough, metal, h, ext.astype(np.float32), chip_k=.8, bleach=.07, mud_y=.6, ground=-.99)
    inner = T.m(COCK, SEAT, LEDGE).astype(np.float32)
    base, rough, metal, h = AK.realism(T, base, rough, metal, h, inner, bleach=0, streak=.2, scratch=1.4, smudge=.8)
    gl = T.m(GLASS); base[gl] = hexc('0b0f12'); rough[gl] = .05; metal[gl] = 0
    em = emit.sum(1) > 0; base[em] = np.maximum(base[em], emit[em] / 6)
    T.base, T.rough, T.metal, T.height, T.emit = base, np.clip(rough, .05, 1), np.clip(metal, 0, 1), h, emit


def cna_shots(A, d):
    out = AK.cu_shot((3.2, 1.9, 8.6), (0, 1.0, 4.2), 36)(A, d)
    out.append(AK.shot(A, os.path.join(d, 'cna_beauty_fl.png'), (10.0, 2.8, 11.8), (0, 1.0, .2), 42, size=(960, 540), spp=56, sun=(32, 120)))
    out.append(AK.shot(A, os.path.join(d, 'cna_cockpit.png'), (3.4, 2.7, 8.0), (0, 1.15, 3.9), 30, size=(960, 540), spp=56, sun=(40, 120)))
    return out


if __name__ == '__main__':
    A = Asset('cna', emissive=True, glass=dict(tint=(.06, .07, .072), alpha=.16, rough=.02), ao_dist=.7, ao_samples=14, tt_spp=32)
    A.glass_sids = {GLASS}
    A.ao_keep = {COCK, SEAT, LEDGE}
    AK.DEN_BY_SID.update({HULL: 2.4, BLADE: 1.2, COCK: .6, SEAT: .6, LEDGE: .5})
    A.run(build, paint, extra_shots=cna_shots)
