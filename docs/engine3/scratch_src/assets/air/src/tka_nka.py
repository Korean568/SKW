# tka_nka.py — enemy NK attack helicopter (Mi-24 'Hind'-like) for the TKW heli waves.
# Replaces mod_tkwair.js buildEnemies(): 'tka_nka' + rotor 'tka_nkar' (5 x R8.6) + tail rotor 'tka_nkat' (3 x R1.6) — l.212-232.
# Game frame: origin as today (cabin floor-ish centre), +Z nose. Hardpoints (ED.nka): hub [0,2.78,.5], tail hub [-.22,2.7,-10.1],
# gun [0,-.08,8], rockets [+-2.2,-.02,1.6], smoke [0,1.8,-2], hit radius 6.4.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_air import *
from heli_common import *

HUB, TH, GUN = (0, 2.78, .5), (-.22, 2.7, -10.1), (0, -.08, 8.0)
K = [[-10.2, .12, .14, 1.5, 2], [-9.6, .2, .22, 1.48, 2], [-6, .34, .36, 1.3, 2], [-3, .6, .62, 1.05, 2.3], [-1.8, .98, 1, .85, 2.8], [1.2, 1.08, 1.12, .78, 3],
     [3.6, .96, 1.02, .72, 2.8], [4.9, .74, .8, .62, 2.5], [6.1, .55, .62, .45, 2.3], [7, .36, .42, .3, 2.2], [7.6, .08, .1, .22, 2]]


def build(A):
    b = A.part('tka_nka_body', bevel=.01, seg=1, angle=34)
    with b.S(HULL, 1.0, nobev=1):
        fuselage(b, K, -10.2, 7.6, 46, 28, glass_fn=lambda c: c.z > 6.75 and c.y > .25 and abs(c.x) < .3)
    # stepped tandem canopies (gunner front, pilot higher behind), framed
    with b.S(GLASS, 1.2, nobev=1):
        b.ball((0, .88, 5.95), .5, 10, .82, 1.3)
        b.ball((0, 1.42, 4.55), .56, 10, .74, 1.35)
    with b.S(HULL, 1.2):
        for zc, yc, r, sz in ((5.95, .88, .5, 1.3), (4.55, 1.42, .56, 1.35)):
            for k in (-.45, .05, .5):
                zz = zc + k * r * sz; rr = r * math.sqrt(max(0, 1 - (k * .95) ** 2))
                b.tube([(math.cos(a) * rr * 1.01, yc + math.sin(a) * rr * (.82 if zc > 5 else .74) * 1.01, zz) for a in np.linspace(.15, PI - .15, 9)], .02, 6, False)
            b.tube([(0, yc + r * (.82 if zc > 5 else .74) * 1.01, zc - r * sz * .9), (0, yc + r * (.82 if zc > 5 else .74) * 1.02, zc), (0, yc + r * .5, zc + r * sz * .85)], .022, 6, False)
    # cabin windows (3 per side) + doors (painted), wings with anhedral, pylons, rocket pods, wingtip rails
    for s in (1, -1):
        with b.S(HULL, 1.0):
            b.airfoil(((s * .9, .62, 1.45), (0, 0, -1.95), (0, 1, 0), .12), ((s * 3.4, .27, .95), (0, 0, -.95), (-s * .15, 1, 0), .1), nchord=8)
            x0, x1 = sorted((s * 3.3, s * 3.42)); b.box(x0, -.25, -.1, x1, .55, 1.0)     # wingtip launcher rail
        with b.S(WEAP, 1.0):
            for zz in (.05, .6):
                b.cyl((s * 3.36, -.32, zz - .6), (s * 3.36, -.32, zz + .5), .07, .07, 10)   # ATGM tubes
        rocket_pod(b, (s * 2.2, -.02, .5), .21, 2.0)
        with b.S(HULL, 1.0):
            # engine nacelles + domed dust filters + exhausts
            b.lathe(span(-1.7, 2.45, 10), lambda z: [.42 * (1 - .4 * smooth(1.9, 2.45, z)) * (1 - .3 * smooth(-1.2, -1.7, z)), .4 * (1 - .4 * smooth(1.9, 2.45, z)), 1.95, 2.3, s * .52], 18, cap=True)
        with b.S(INTAKE, 1.0):
            b.ball((s * .52, 1.95, 2.42), .26, 8, 1.0, .7)
        with b.S(EXH, 1.0):
            b.cyl((s * .62, 1.9, -1.55), (s * 1.0, 1.78, -2.45), .26, .28, 16, cap=False)
            b.cyl((s * .6, 1.9, -1.5), (s * .98, 1.78, -2.4), .22, .24, 16, cap=False)
        # gear
        wheel(b, (s * 1.18, -.72, -.6), .33, .24); strut(b, (s * .72, -.1, -.6), (s * 1.12, -.7, -.6)); strut(b, (s * .8, .2, -.2), (s * 1.12, -.66, -.6), .035)
        wheel(b, (s * .18, -.62, 5.4), .2, .12)
        with b.S(HULL, 1.0):
            b.airfoil(((s * .2, 1.38, -8.35), (0, 0, -.75), (0, 1, 0), .1), ((s * 1.9, 1.42, -8.7), (0, 0, -.5), (0, 1, 0), .09), nchord=6)
    strut(b, (0, -.2, 5.3), (0, -.55, 5.4), .06)
    with b.S(MDARK, 1.0):
        b.cyl((0, 2.3, .5), (0, 2.6, .5), .15, .13, 14)
        b.cyl((0, 2.5, .5), (0, 2.56, .5), .34, .34, 20)
        b.lathe(span(-2.2, 2.6, 10), lambda z: [.75 * (1 - .5 * smooth(1.6, 2.6, z)) * (1 - .4 * smooth(-1.4, -2.2, z)), .32, 1.9, 2.6], 18, cap=True)  # engine deck / gearbox fairing
    # nose: chin turret is a part; ATGM guidance pod (port), air-data boom (starboard), sensors
    with b.S(SENSOR, 1.4):
        b.cyl((.38, .1, 6.6), (.38, .1, 7.3), .1, .09, 12); b.ball((.38, .1, 7.3), .09, 6)
        b.cyl((-.3, .55, 6.9), (-.32, .55, 8.1), .03, .015, 8)
    with b.S(HULL, 1.0):
        b.airfoil(((0, 1.45, -9.0), (0, 0, -1.2), (1, 0, 0), .16), ((0, 3.3, -9.9), (0, 0, -.7), (1, 0, 0), .15), nchord=8)
        b.lathe(span(-10.4, -9.75, 5), lambda z: [.12 * math.sqrt(max(.05, 1 - ((z + 10.08) / .33) ** 2)), .14 * math.sqrt(max(.05, 1 - ((z + 10.08) / .33) ** 2)), 2.7, 2.2, -.05], 12, cap=True)
    with b.S(MDARK, 1.0):
        for z in (-3.5, -6.5):
            yt = kf(K, z)[2] + kf(K, z)[1]
            b.hexa([(-.01, yt - .02, z + .18), (.01, yt - .02, z + .18), (-.006, yt + .25, z - .1), (.006, yt + .25, z - .1), (-.01, yt - .02, z - .15), (.01, yt - .02, z - .15), (-.006, yt + .25, z - .16), (.006, yt + .25, z - .16)])
    with b.S(LIGHTR, 1.0): b.ball((3.42, .3, .2), .04, 6); b.ball((0, -.95, -1.0), .05, 6)
    with b.S(LIGHTG, 1.0): b.ball((-3.42, .3, .2), .04, 6)
    with b.S(LIGHTW, 1.0): b.ball((0, 1.5, -10.25), .035, 6)
    # moving parts
    main_rotor(A, HUB, 5, 8.6, .55, hub_r=.34, droop=.014, hub_style='damper')
    tail_rotor(A, TH, 3, 1.6, .26, side=-1)
    t = A.part('part_gun_turret', pivot=(0, -.02, 7.1), bevel=.003, seg=1, angle=40, model=False)
    with t.S(WEAP, 2.0):
        t.ball((0, 0, 0), .22, 10)
        t.box(-.09, -.12, .1, .09, .06, .35)
    with t.S(WEAPB, 2.0):
        for k in range(4):
            a = k * PI / 2 + PI / 4; t.cyl((math.cos(a) * .03, -.04 + math.sin(a) * .03, .3), (math.cos(a) * .03, -.06 + math.sin(a) * .03, .9), .012, .012, 6)
    A.anchor('rotor_hub', HUB); A.anchor('tail_rotor_hub', TH)
    A.anchor('gun', (0, -.06, .9), parent='part_gun_turret', d=(0, 0, 1))
    A.anchor('rocket_l', (2.2, -.02, 1.6), d=(0, 0, 1)); A.anchor('rocket_r', (-2.2, -.02, 1.6), d=(0, 0, 1))
    A.anchor('smoke_damage', (0, 1.8, -2)); A.anchor('hit_centre', (0, 0, 0))
    A.anchor('exhaust_l', (1.0, 1.78, -2.45), d=(.38, -.12, -.9)); A.anchor('exhaust_r', (-1.0, 1.78, -2.45), d=(-.38, -.12, -.9))
    A.anchor('light_nav_red', (3.42, .3, .2)); A.anchor('light_nav_green', (-3.42, .3, .2)); A.anchor('light_tail_white', (0, 1.5, -10.25))


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, 7, 3, seed=3)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); emit = np.zeros((n, 3), np.float32)
    ext = T.m(HULL)
    cam = blotch_camo(P, [hexc('5b6334'), hexc('7a6238'), hexc('323c22')], .42, seed=17)
    belly = hexc('8d9ea6')
    bl = sstep(-.05, -.3, y - .12 * np.clip(np.abs(x) - 1, 0, 9)) * (N[:, 1] < .2)
    cam = mix(cam, np.tile(belly, (n, 1)), bl)
    cam = cam * (1 + (cellhash(P, .8, 4) * .1 - .05)[:, None] + (fbm(P, 1.4, 3) - .5)[:, None] * .15)
    base[ext] = cam[ext]; rough[ext] = (.62 + .12 * nz)[ext]
    base, rough, metal = basic_mats(T, base, rough, metal, STD_TABLE(), nz)
    h = panel_detail(T, ext, [-9.3, -8.2, -7.0, -5.8, -4.6, -3.5, -2.6, -1.8, -.9, .4, 1.3, 2.4, 3.6, 4.9, 6.1], [.1, 1.75], [-.55, .55], riv_z=[-8.2, -5.8, -3.5, -1.8, 1.3, 3.6], yc=.8)
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .4)
        u, v = side_uv(P, s)
        oc, _ = rect_outline(z, y, -.9, .9, -.05, 1.25, .005, T.ts, .06); h -= oc * sel * .0014        # cabin door
        for zc in (-.3, .4, 1.1):                                                                        # cabin windows
            w = sel & (np.abs(z - zc) < .16) & (np.abs(y - .75) < .14); base[w] = hexc('0b0e10'); rough[w] = .08
        c, a = nk_roundel(u, v, (-1 if s > 0 else 1) * -6.0, 1.3, .3, T.ts); m = sel & (a > 0)
        base[m] = mix(base[m], c[m], a[m])
        t = text_mask(u, v, '57', (-1 if s > 0 else 1) * 3.0, .75, .42, .17, T.ts) * sel
        t2 = np.clip(text_mask(u, v, '57', (-1 if s > 0 else 1) * 3.0, .75, .42, .3, T.ts) * sel - t, 0, 1)
        base = mix(base, np.tile(hexc('c8c7bd'), (n, 1)), t2 * .95); base = mix(base, np.tile(hexc('9b1a17'), (n, 1)), t * .95)
    base = blade_marks(T, base, HUB, 8.6, hexc('c9a020'))
    tb = T.m(TBLADE)
    if tb.any():
        q = P[tb] - np.array(TH, np.float32); rr = np.hypot(q[:, 1], q[:, 2]); ii = np.nonzero(tb)[0]
        base[ii[(rr > 1.0) & (rr < 1.2)]] = hexc('d0d0c8'); base[ii[rr > 1.35]] = hexc('a1161c')
    emit = lights_emit(T, emit)
    base, rough, metal = weather(T, base, rough, metal, ext.astype(np.float32), exhausts=[((1.0, 1.78, -2.45), (.38, -.12, -.9)), ((-1.0, 1.78, -2.45), (-.38, -.12, -.9))],
                                 oil_band=(.9, 2.0), chip_k=.9)
    gl = T.m(GLASS); base[gl] = hexc('0b0f12'); rough[gl] = .05
    em = emit.sum(1) > 0; base[em] = np.maximum(base[em], emit[em] / 6)
    T.base, T.rough, T.metal, T.height, T.emit = base, rough, metal, h, emit


if __name__ == '__main__':
    A = Asset('tka_nka', res=1024, emissive=True, glass=dict(tint=(.04, .05, .06), alpha=.75, rough=.04), ao_dist=.8, ao_samples=20, lod_ratio=.18,
              replaces="mod_tkwair.js buildEnemies() l.212-232: 'tka_nka' + 'tka_nkar' (main rotor) + 'tka_nkat' (tail rotor)",
              notes=("NK attack heli, Mi-24-like (stepped tandem canopies, anhedral stub wings, 2 rocket pods + ATGM rails, chin gun turret). "
                     "Hardpoints = ED.nka (hub, tail hub, gun, rk). part_main_rotor spins about Y, part_tail_rotor about X, part_gun_turret can yaw about Y "
                     "(static today). Hit radius 6.4 still fits (half-length 9.3). Camo: KPAF green/brown blotches, light-blue belly, roundels, tactical '57'."),
              legacy={'tka_nka': 'tka_nka_body', 'tka_nkar': 'part_main_rotor', 'tka_nkat': 'part_tail_rotor'})
    A.glass_sids = {GLASS}
    A.run(build, paint, dict(cam_pos=(14, 5.5, 14), target=(0, 1, -.5), fov=46, ground=-1.04, ground_col=(.16, .17, .11)))
