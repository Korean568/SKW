# tka_cna.py — enemy PLA attack helicopter (Z-10-like: narrow faceted fuselage, stepped tandem cockpits, blue-grey digital camo).
# Replaces mod_tkwair.js buildEnemies(): 'tka_cna' + rotor 'tka_cnar' (5 x R6.5, white tips) + tail rotor 'tka_cnat' (4 x R1.2) — l.248-263.
# Hardpoints (ED.cna, l.633): hub [0,2.28,.3], tail hub [.18,2.4,-8.8], gun [0,-.03,6.4], rockets [+-2,.05,1.4], hit radius 5.6.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_air import *
from heli_common import *

HUB, TH, GUN = (0, 2.28, .3), (.18, 2.4, -8.8), (0, -.03, 6.4)
K = [[-8.7, .1, .14, 1.25, 2], [-8.2, .16, .2, 1.22, 2], [-5.2, .28, .36, 1.12, 1.8], [-2.6, .5, .62, .95, 1.7], [-1.4, .72, .95, .82, 1.7], [1.4, .76, 1, .78, 1.7],
     [3.4, .62, .9, .7, 1.7], [4.7, .5, .78, .6, 1.7], [5.6, .32, .5, .42, 1.8], [6.2, .06, .1, .3, 2]]
TURRET = (0, .05, 5.45)


def glass(c):
    q = kf(K, c.z)
    return (2.7 < c.z < 3.9 or 4.15 < c.z < 5.25) and c.y > q[2] + q[1] * .3


def missile(p, x, y, z0, z1, r):
    with p.S(WEAP, 2.0):
        p.cyl((x, y, z0), (x, y, z1), r, r, 12)
        p.cyl((x, y, z1), (x, y, z1 + .22), r, .012, 12)
        for k in range(4):
            a = PI / 4 + k * PI / 2; ca, sa = math.cos(a), math.sin(a)
            p.hexa([(x + ca * r * .7, y + sa * r * .7, z0 + .02), (x + ca * r * .7 - sa * .006, y + sa * r * .7 + ca * .006, z0 + .02),
                    (x + ca * (r + .09), y + sa * (r + .09), z0 + .04), (x + ca * (r + .09) - sa * .006, y + sa * (r + .09) + ca * .006, z0 + .04),
                    (x + ca * r * .7, y + sa * r * .7, z0 + .2), (x + ca * r * .7 - sa * .006, y + sa * r * .7 + ca * .006, z0 + .2),
                    (x + ca * (r + .09), y + sa * (r + .09), z0 + .14), (x + ca * (r + .09) - sa * .006, y + sa * (r + .09) + ca * .006, z0 + .14)])
    with p.S(WEAPB, 2.0):
        p.ball((x, y, z1 + .22), .014, 4)


def build(A):
    b = A.part('tka_cna_body', bevel=.008, seg=1, angle=30)
    with b.S(HULL, 1.0, nobev=1):
        fuselage(b, K, -8.7, 6.2, 52, 28, glass_fn=glass)
    # canopy frames, blast shield, step
    with b.S(MDARK, 1.4):
        for z in (2.72, 3.3, 3.88, 4.17, 4.72, 5.23):
            frame_ring(b, K, z, .2, PI - .2, .018, 13, 1.012)
        b.tube([(0, kf(K, z)[2] + kf(K, z)[1] * 1.012, z) for z in np.linspace(2.7, 5.25, 9)], .02, 6, False)
        for s in (1, -1):
            b.tube([(s * kf(K, z)[0] * .78, kf(K, z)[2] + .55 * kf(K, z)[1], z) for z in np.linspace(2.7, 5.25, 9)], .016, 6, False)
    with b.S(CABIN, 2.0):
        b.box(-.42, .9, 3.92, .42, 1.45, 3.98)                   # inter-cockpit blast shield
        b.box(-.3, .78, 2.9, .3, 1.15, 3.6); b.box(-.25, .68, 4.3, .25, .95, 4.95)   # seats / consoles (dim, behind glass)
    # stub wings + pylons + missiles (HJ-10 style, 2 x 2 per side) + wingtip lights
    for s in (1, -1):
        with b.S(HULL, 1.0):
            b.airfoil(((s * .55, .46, .95), (0, 0, -1.3), (0, 1, 0), .11), ((s * 2.72, .4, .78), (0, 0, -.9), (-s * .03, 1, 0), .1), nchord=8)
        for x in (1.7, 2.4):
            with b.S(WEAP, 1.6):
                b.box(min(s * (x - .04), s * (x + .04)), .2, -.2, max(s * (x - .04), s * (x + .04)), .42, .95)     # pylon
                b.box(min(s * (x - .025), s * (x + .025)), -.06, -.25, max(s * (x - .025), s * (x + .025)), .2, 1.05)  # launcher rail
            for y in (.16, -.06):
                missile(b, s * x, y, -.4, 1.2, .085)
        # engine nacelles + intakes + up-turned IR-suppressed exhausts
        with b.S(HULL, 1.0):
            b.lathe(span(-1.35, 1.85, 10), lambda z, s=s: [.34 * (1 - .25 * smooth(1.4, 1.85, z)) * (1 - .35 * smooth(-.8, -1.35, z)), .33 * (1 - .25 * smooth(1.4, 1.85, z)), 1.6, 2.2, s * .62], 18, cap=True)
        with b.S(MBARE, 1.6):
            b.tube([(s * .62, 1.6, 1.72), (s * .62, 1.6, 1.88)], [.27, .25], 18, False)
        with b.S(INTAKE, 1.4):
            b.disc((s * .62, 1.6, 1.74), (0, 0, 1), .25, 18, .01)
        with b.S(EXH, 1.0):
            b.tube([(s * .66, 1.62, -1.1), (s * .76, 1.7, -1.5), (s * .85, 1.95, -1.9)], [.24, .23, .22], 16, False)
            b.tube([(s * .66, 1.62, -1.05), (s * .76, 1.7, -1.45), (s * .85, 1.95, -1.85)], [.19, .18, .17], 16, False)
        # main gear
        wheel(b, (s * 1.0, -.75, 1.6), .28, .18)
        strut(b, (s * .55, -.3, 1.6), (s * .95, -.72, 1.6), .05); strut(b, (s * .55, -.25, 1.1), (s * .95, -.72, 1.6), .035)
        with b.S(HULL, 1.0):
            b.airfoil(((s * .1, 1.2, -7.15), (0, 0, -.62), (0, 1, 0), .1), ((s * 1.4, 1.2, -7.38), (0, 0, -.42), (0, 1, 0), .09), nchord=6)
            x0, x1 = sorted((s * 1.38, s * 1.42)); b.box(x0, 1.05, -7.8, x1, 1.4, -7.35)    # end plates
        with b.S(MDARK, 1.4):                                       # wire cutters / RWR
            b.ball((s * .35, .7, 5.3), .05, 6)
    # tail wheel
    with b.S(HULL, 1.0):
        b.hexa([(-.05, .85, -7.0), (.05, .85, -7.0), (-.05, 1.05, -7.0), (.05, 1.05, -7.0), (-.04, -.55, -7.45), (.04, -.55, -7.45), (-.04, -.4, -7.55), (.04, -.4, -7.55)])
    wheel(b, (0, -.83, -7.48), .2, .12)
    # engine deck / gearbox fairing, mast
    with b.S(HULL, 1.0):
        b.lathe(span(-1.8, 2.3, 12), lambda z: [.5 * (1 - .6 * smooth(1.6, 2.3, z)) * (1 - .55 * smooth(-1.0, -1.8, z)), .36 * (1 - .4 * smooth(1.6, 2.3, z)), 1.72, 2.2], 18, cap=True)
    with b.S(MDARK, 1.0):
        b.cyl((0, 1.9, .3), (0, 2.22, .3), .13, .12, 16)
        b.cyl((0, 2.0, .3), (0, 2.05, .3), .3, .3, 20)
    # fin + tail gearbox fairing, tail shaft cover
    with b.S(HULL, 1.0):
        b.airfoil(((0, 1.25, -7.55), (0, 0, -1.12), (1, 0, 0), .15), ((0, 3.0, -8.45), (0, 0, -.72), (1, 0, 0), .14), nchord=8)
        b.lathe(span(-9.1, -8.5, 6), lambda z: [.12 * math.sqrt(max(.05, 1 - ((z + 8.8) / .3) ** 2)), .13 * math.sqrt(max(.05, 1 - ((z + 8.8) / .3) ** 2)), 2.4, 2.2, .06], 12, cap=True)
        b.lathe(span(-7.6, -2.4, 8), lambda z: [.07, .05, kf(K, z)[2] + kf(K, z)[1] - .01, 2.2], 10, cap=True)
    # nose sensor turret (above the gun), pitot, antennas
    with b.S(SENSOR, 2.0):
        b.ball((0, .36, 5.95), .2, 10)
        b.cyl((0, .36, 5.75), (0, .36, 5.8), .23, .23, 18)
    with b.S(GLASS, 2.0):
        b.disc((-.07, .38, 6.14), (0, .05, 1), .055, 12, .01); b.disc((.08, .36, 6.13), (0, 0, 1), .04, 12, .01)
    with b.S(MBARE, 1.6):
        b.cyl((.3, .7, 5.0), (.36, .7, 6.0), .015, .01, 8)
    with b.S(MDARK, 1.4):
        for z in (-2.8, -5.2):
            yt = kf(K, z)[2] + kf(K, z)[1]
            b.hexa([(-.01, yt - .02, z + .18), (.01, yt - .02, z + .18), (-.006, yt + .22, z - .1), (.006, yt + .22, z - .1), (-.01, yt - .02, z - .15), (.01, yt - .02, z - .15), (-.006, yt + .22, z - .16), (.006, yt + .22, z - .16)])
        b.box(-.12, -.35, .2, .12, -.3, .8)                          # belly antenna farm
    with b.S(LIGHTR, 1.0): b.ball((2.74, .4, .35), .035, 6); b.ball((0, 2.28, -1.4), .05, 6)
    with b.S(LIGHTG, 1.0): b.ball((-2.74, .4, .35), .035, 6)
    with b.S(LIGHTW, 1.0): b.ball((0, 1.3, -8.85), .03, 6)
    # moving parts
    main_rotor(A, HUB, 5, 6.5, .42, hub_r=.28, droop=.01, tip_sweep=.12, hub_style='star')
    tail_rotor(A, TH, 4, 1.2, .2, side=1)
    t = A.part('part_gun_turret', pivot=TURRET, bevel=.003, seg=1, angle=40, model=False)
    with t.S(WEAP, 2.0):
        t.ball((0, 0, 0), .2, 10)
        t.box(-.08, -.1, .05, .08, .05, .42)
        t.cyl((0, -.04, .4), (0, -.06, .62), .05, .045, 12)
    with t.S(WEAPB, 2.0):
        t.cyl((0, -.06, .6), (0, -.08, .95), .022, .02, 10)
        t.cyl((0, -.08, .88), (0, -.08, .95), .032, .032, 10)      # muzzle brake
    A.anchor('rotor_hub', HUB); A.anchor('tail_rotor_hub', TH)
    A.anchor('gun', (0, -.08, .95), parent='part_gun_turret', d=(0, 0, 1))
    A.anchor('rocket_l', (2.0, .05, 1.4), d=(0, 0, 1)); A.anchor('rocket_r', (-2.0, .05, 1.4), d=(0, 0, 1))
    A.anchor('smoke_damage', (0, 1.7, -1.6)); A.anchor('hit_centre', (0, .6, 0))
    A.anchor('exhaust_l', (.85, 1.95, -1.9), d=(.2, .5, -.8)); A.anchor('exhaust_r', (-.85, 1.95, -1.9), d=(-.2, .5, -.8))
    A.anchor('light_nav_red', (2.74, .4, .35)); A.anchor('light_nav_green', (-2.74, .4, .35)); A.anchor('light_tail_white', (0, 1.3, -8.85))
    A.anchor('light_beacon_top', (0, 2.28, -1.4))


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, 7, 3, seed=9)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); emit = np.zeros((n, 3), np.float32)
    ext = T.m(HULL)
    cam = digital_camo(P, [js_col([.3, .34, .36]), js_col([.2, .23, .25]), js_col([.4, .43, .44])], px=.085, seed=7)
    belly = js_col([.4, .43, .45])
    bl = sstep(.0, -.3, y - .1 * np.clip(np.abs(x) - .8, 0, 9)) * (N[:, 1] < .2)
    cam = mix(cam, np.tile(belly, (n, 1)), bl * .7)
    cam = cam * (1 + (fbm(P, 1.2, 3) - .5)[:, None] * .1)
    base[ext] = cam[ext]; rough[ext] = (.55 + .1 * nz)[ext]
    base, rough, metal = basic_mats(T, base, rough, metal, STD_TABLE(), nz)
    wp = T.m(WEAP); base[wp] = hexc('6d7268') * (0.9 + .2 * nz[wp, None]); rough[wp] = .5
    h = panel_detail(T, ext, [-8.0, -7.0, -5.8, -4.4, -3.2, -2.4, -1.4, -.4, .6, 1.6, 2.7, 3.9, 4.15, 5.25], [.3, 1.5], [-.4, .4], riv_z=[-7.0, -4.4, -2.4, .6, 1.6], yc=.8)
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .3)
        u, v = side_uv(P, s); sg = (-1 if s > 0 else 1)
        c, a = cn_insignia(u, v, sg * -4.6, 1.04, .26, T.ts); m = sel & (a > 0)
        base[m] = mix(base[m], c[m], a[m])
        t = text_mask(u, v, '035', sg * 4.75, .42, .2, .15, T.ts) * sel
        base = mix(base, np.tile(hexc('e8e6dc'), (n, 1)), t * .95)
        t = text_mask(u, v, 'LH92035', sg * -6.3, 1.12, .11, .14, T.ts) * sel
        base = mix(base, np.tile(hexc('15181a'), (n, 1)), t * .9)
        oc, _ = rect_outline(z, y, 2.65, 3.92, .25, .9, .005, T.ts, .05); h -= oc * sel * .0014        # cockpit doors
        oc, _ = rect_outline(z, y, 4.12, 5.27, .2, .8, .005, T.ts, .05); h -= oc * sel * .0014
        oc, _ = rect_outline(z, y, -1.0, 1.2, 1.2, 1.55, .005, T.ts, .04); h -= oc * sel * .001       # cowl doors
    base = blade_marks(T, base, HUB, 6.5, js_col([.9, .9, .85]))
    tb = T.m(TBLADE)
    if tb.any():
        q = P[tb] - np.array(TH, np.float32); rr = np.hypot(q[:, 1], q[:, 2]); ii = np.nonzero(tb)[0]
        base[ii[rr > 1.0]] = hexc('d8d8d0')
    emit = lights_emit(T, emit)
    base, rough, metal = weather(T, base, rough, metal, ext.astype(np.float32) * .7, exhausts=[((.85, 1.95, -1.9), (.2, .5, -.8)), ((-.85, 1.95, -1.9), (-.2, .5, -.8))],
                                 oil_band=(1.0, 1.9), chip_k=.7, soot_len=2.0)
    gl = T.m(GLASS); base[gl] = hexc('0c1114'); rough[gl] = .04
    em = emit.sum(1) > 0; base[em] = np.maximum(base[em], emit[em] / 6)
    T.base, T.rough, T.metal, T.height, T.emit = base, rough, metal, h, emit


if __name__ == '__main__':
    A = Asset('tka_cna', res=1024, emissive=True, glass=dict(tint=(.04, .05, .06), alpha=.6, rough=.04), ao_dist=.7, ao_samples=20, lod_ratio=.18,
              replaces="mod_tkwair.js buildEnemies() l.248-263: 'tka_cna' + 'tka_cnar' (main rotor) + 'tka_cnat' (tail rotor)",
              notes=("PLA attack heli, Z-10-like: faceted narrow fuselage, stepped tandem cockpits, stub wings with 2 x 2 ATGM per side, up-turned IR "
                     "exhausts, tail-wheel gear, nose sensor ball above a 30 mm chin gun (part_gun_turret, muzzle = ED.cna gun). Blue-grey digital camo, "
                     "PLA star + 八一 with side bars, white blade tips."),
              legacy={'tka_cna': 'tka_cna_body', 'tka_cnar': 'part_main_rotor', 'tka_cnat': 'part_tail_rotor'})
    A.glass_sids = {GLASS}
    A.run(build, paint, dict(cam_pos=(12, 4.5, 11), target=(0, .7, -.8), fov=46, ground=-1.03, ground_col=(.16, .17, .11)))
