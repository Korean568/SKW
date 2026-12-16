# tka_cnt.py — enemy PLA utility/transport helicopter (Z-20-like: low long cabin, big sliding doors, wide stabilator, grey-green digital camo).
# Replaces mod_tkwair.js buildEnemies(): 'tka_cnt' + rotor 'tka_cntr' (5 x R8, white tips) + tail rotor 'tka_cntt' (4 x R1.5) — l.264-276.
# Hardpoints (ED.cnt, l.634): hub [0,2.48,.2], tail hub [-.2,2.7,-10.6], gun [1.2,.9,1.4] (port door gunner), hit radius 7.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_air import *
from heli_common import *

HUB, TH, GUN = (0, 2.48, .2), (-.2, 2.7, -10.6), (1.2, .9, 1.4)
K = [[-10.8, .12, .14, 1.5, 2], [-10.3, .2, .22, 1.48, 2], [-7, .3, .34, 1.32, 2], [-4.6, .52, .56, 1.1, 2.3], [-3.4, .95, .95, .85, 2.8], [-2.2, 1.14, 1.05, .72, 3.2],
     [1.8, 1.14, 1.05, .72, 3.2], [3, 1, .95, .68, 2.8], [4.4, .66, .68, .55, 2.4], [5.4, .3, .36, .45, 2.1], [5.75, .06, .08, .43, 2]]
DECK = [[-2, .2, .12, 1.85, 2.5], [-1.4, .75, .3, 1.9, 3], [1.6, .8, .32, 1.9, 3], [2.3, .35, .18, 1.85, 2.5]]
DZ0, DZ1, DY0, DY1 = .05, 1.75, -.2, 1.3       # port cabin door opening (door slid aft, open)


def glass(c):
    q = kf(K, c.z)
    return (c.z > 3.0 and c.y > .62 and not (c.z < 4.1 and c.y > q[2] + .78 * q[1])) or (c.x < -.9 and .85 < c.y < 1.25 and -.7 < c.z < 1.5 and abs(c.z - .4) > .06)


def build(A):
    b = A.part('tka_cnt_body', bevel=.01, seg=1, angle=32)
    with b.S(HULL, 1.0, nobev=1):
        fuselage(b, K, -10.8, 5.75, 50, 32, glass_fn=glass, skip=lambda c, i, j: c.x > .8 and DZ0 < c.z < DZ1 and DY0 < c.y < DY1)
    with b.S(CABIN, 1.2):
        inbox(b, (-1.0, -.32, DZ0 - .3), (1.14, 1.4, DZ1 + .25), open_side='+x')
    with b.S(FAIR, 1.4):                                          # troop seats facing out (Black-Hawk style) seen through the door
        for zz in (.35, .85, 1.35):
            b.box(.2, .05, zz - .2, .65, .12, zz + .2); b.box(.15, .12, zz - .2, .22, .75, zz + .2)
    with b.S(MDARK, 1.4):
        for zz in (DZ0, DZ1):
            b.box(.95, DY0, zz - .03, 1.15, DY1, zz + .03)
        b.box(.9, DY1 - .02, DZ0, 1.15, DY1 + .05, DZ1)
        b.box(.9, DY0 - .05, DZ0, 1.16, DY0 + .02, DZ1)
        b.box(1.13, 1.33, -1.9, 1.17, 1.37, DZ1)                    # upper door rail
        b.box(1.16, -.15, -1.9, 1.2, -.12, DZ1)                     # lower door rail
    # cockpit framing + doors
    with b.S(MDARK, 1.4):
        for z in (3.02, 3.9, 4.6):
            frame_ring(b, K, z, -.05, PI + .05, .02, 15, 1.012)
        b.tube([(0, kf(K, z)[2] + kf(K, z)[1] * 1.012, z) for z in np.linspace(3.0, 5.2, 8)], .022, 6, False)
        for s in (1, -1):
            b.tube([(s * kf(K, z)[0] * .9, kf(K, z)[2] + .45 * kf(K, z)[1], z) for z in np.linspace(3.0, 5.4, 8)], .018, 6, False)
    # engine deck, intakes, exhausts, mast, gearbox fairing
    with b.S(HULL, 1.0):
        b.lathe(span(-2.0, 2.3, 12), lambda z: kf(DECK, z), 22, cap=True)
        b.lathe(span(-2.8, -1.7, 6), lambda z: [.3 * (1 - .5 * smooth(-2.0, -2.8, z)), .26 * (1 - .5 * smooth(-2.0, -2.8, z)), 2.12, 2.2], 14, cap=True)
    for s in (1, -1):
        with b.S(MBARE, 1.6):
            b.tube([(s * .42, 1.95, 2.15), (s * .42, 1.95, 2.33)], [.22, .2], 18, False)
        with b.S(INTAKE, 1.4):
            b.disc((s * .42, 1.95, 2.18), (0, 0, 1), .2, 18, .01)
        with b.S(EXH, 1.0):
            b.tube([(s * .5, 2.0, -1.4), (s * .72, 2.02, -1.95), (s * .95, 1.98, -2.3)], [.2, .19, .18], 16, False)
            b.tube([(s * .5, 2.0, -1.35), (s * .72, 2.02, -1.9), (s * .95, 1.98, -2.25)], [.16, .15, .14], 16, False)
        # main gear (forward, Black-Hawk style) + drag braces
        wheel(b, (s * 1.25, -.82, 1.2), .33, .2)
        strut(b, (s * .85, -.3, 1.2), (s * 1.2, -.8, 1.2), .055); strut(b, (s * .85, -.3, .7), (s * 1.18, -.78, 1.2), .04)
        with b.S(MBARE): b.cyl((s * 1.12, -.75, 1.2), (s * .95, .1, 1.55), .05, .05, 10)
        # stabilator
        with b.S(HULL, 1.0):
            b.airfoil(((s * .05, 1.5, -9.15), (0, 0, -.72), (0, 1, 0), .11), ((s * 2.0, 1.55, -9.38), (0, 0, -.5), (0, 1, 0), .09), nchord=6)
        # external stores support stub (ESSS) fitting, step
        with b.S(MDARK, 1.4):
            b.box(min(s * 1.06, s * 1.2), 1.35, -1.3, max(s * 1.06, s * 1.2), 1.42, -.6)
            b.box(min(s * 1.0, s * 1.2), -.26, 2.55, max(s * 1.0, s * 1.2), -.22, 2.9)
    # tail wheel
    with b.S(MBARE, 1.0):
        b.cyl((0, .55, -5.0), (0, -.72, -5.25), .05, .05, 10)
    wheel(b, (0, -.88, -5.28), .24, .14)
    with b.S(MDARK, 1.0):
        b.cyl((0, 2.05, .2), (0, 2.42, .2), .14, .13, 16)
        b.cyl((0, 2.22, .2), (0, 2.27, .2), .32, .32, 20)
    # fin, tail gearbox, shaft cover, skid
    with b.S(HULL, 1.0):
        b.airfoil(((0, 1.5, -9.55), (0, 0, -1.25), (1, 0, 0), .16), ((0, 3.2, -10.4), (0, 0, -.7), (1, 0, 0), .15), nchord=8)
        b.lathe(span(-10.95, -10.25, 6), lambda z: [.13 * math.sqrt(max(.05, 1 - ((z + 10.6) / .35) ** 2)), .14 * math.sqrt(max(.05, 1 - ((z + 10.6) / .35) ** 2)), 2.7, 2.2, -.06], 12, cap=True)
        b.lathe(span(-9.3, -2.6, 9), lambda z: [.075, .055, kf(K, z)[2] + kf(K, z)[1] - .01, 2.3], 10, cap=True)
    # nose: radome, pitots, wire cutters, FLIR under nose, antennas
    with b.S(SENSOR, 2.0):
        b.ball((0, .05, 5.25), .17, 10)
    with b.S(GLASS, 2.0):
        b.disc((0, .05, 5.42), (0, 0, 1), .07, 12, .01)
    with b.S(MBARE, 1.6):
        for s in (1, -1):
            b.cyl((s * .4, .55, 4.8), (s * .42, .55, 5.75), .016, .01, 8)
        b.hexa([(-.012, .9, 3.3), (.012, .9, 3.3), (-.012, 1.18, 3.0), (.012, 1.18, 3.0), (-.012, .92, 3.45), (.012, .92, 3.45), (-.012, 1.2, 3.12), (.012, 1.2, 3.12)])
    with b.S(MDARK, 1.4):
        for z in (-3.6, -6.4):
            yt = kf(K, z)[2] + kf(K, z)[1]
            b.hexa([(-.01, yt - .02, z + .18), (.01, yt - .02, z + .18), (-.006, yt + .25, z - .1), (.006, yt + .25, z - .1), (-.01, yt - .02, z - .15), (.01, yt - .02, z - .15), (-.006, yt + .25, z - .16), (.006, yt + .25, z - .16)])
        b.box(-.14, -.36, -1.2, .14, -.3, -.4)
    # door gun (M240-class on a pintle), muzzle = ED.cnt gun
    with b.S(WEAP, 3.0):
        b.box(.45, .82, 1.33, .9, .96, 1.47)
        b.box(.55, .72, 1.36, .65, .82, 1.44)
        b.cyl((.55, .7, 1.4), (.55, -.25, 1.4), .03, .03, 8)
    with b.S(WEAPB, 3.0):
        b.cyl((.9, .9, 1.4), (1.2, .9, 1.4), .013, .013, 8)
        b.cyl((1.14, .9, 1.4), (1.2, .9, 1.4), .02, .02, 8)
    with b.S(LIGHTR, 1.0): b.ball((2.02, 1.55, -9.3), .035, 6); b.ball((0, 2.17, -2.4), .05, 6); b.ball((0, -.36, -1.6), .05, 6)
    with b.S(LIGHTG, 1.0): b.ball((-2.02, 1.55, -9.3), .035, 6)
    with b.S(LIGHTW, 1.0): b.ball((0, 1.6, -11.05), .03, 6)
    main_rotor(A, HUB, 5, 8.0, .5, hub_r=.32, droop=.012, tip_sweep=.2, hub_style='star')
    tail_rotor(A, TH, 4, 1.5, .22, side=-1, cant=.0)
    d = A.part('part_door', pivot=(1.19, .55, (DZ0 + DZ1) / 2 - 1.75), bevel=.004, seg=1, angle=40, model=False)   # slid aft (open)
    zc = (DZ0 + DZ1) / 2
    with d.S(HULL, 1.0):
        P = [[(kf(K, .9)[0] * sq(math.cos(a), 3.2) - 1.19 + .05, kf(K, .9)[2] + kf(K, .9)[1] * sq(math.sin(a), 3.2) - .55, zz) for a in np.linspace(-.42, .55, 8)] for zz in (-.85, .85)]
        d.grid([[Vector(p) for p in r] for r in P], wrap=False)
        d.grid([[Vector((p[0] - .03, p[1], p[2])) for p in r] for r in P], wrap=False, flip=True)
    with d.S(GLASS, 1.4):
        d.box(.04, .33, -.55, .065, .67, .55)
    with d.S(MDARK, 1.4):
        d.box(.04, .0, .55, .09, .06, .7)
    A.anchor('rotor_hub', HUB); A.anchor('tail_rotor_hub', TH)
    A.anchor('gun', GUN, d=(1, 0, 0))
    A.anchor('door_opening', (1.14, .55, zc), d=(1, 0, 0))
    A.anchor('smoke_damage', (0, 2.0, -1.8)); A.anchor('hit_centre', (0, .8, 0))
    A.anchor('exhaust_l', (.95, 1.98, -2.3), d=(.45, 0, -.9)); A.anchor('exhaust_r', (-.95, 1.98, -2.3), d=(-.45, 0, -.9))
    A.anchor('light_nav_red', (2.02, 1.55, -9.3)); A.anchor('light_nav_green', (-2.02, 1.55, -9.3)); A.anchor('light_tail_white', (0, 1.6, -11.05))
    A.anchor('light_beacon_top', (0, 2.17, -2.4)); A.anchor('light_beacon_bottom', (0, -.36, -1.6))


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, 7, 3, seed=13)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); emit = np.zeros((n, 3), np.float32)
    ext = T.m(HULL)
    cam = digital_camo(P, [js_col([.28, .32, .27]), js_col([.19, .22, .18]), js_col([.36, .39, .34])], px=.07, seed=19)
    belly = js_col([.36, .39, .36])
    bl = sstep(.0, -.3, y - .1 * np.clip(np.abs(x) - .9, 0, 9)) * (N[:, 1] < .2)
    cam = mix(cam, np.tile(belly, (n, 1)), bl * .6)
    cam = cam * (1 + (fbm(P, 1.2, 3) - .5)[:, None] * .1)
    base[ext] = cam[ext]; rough[ext] = (.56 + .1 * nz)[ext]
    base, rough, metal = basic_mats(T, base, rough, metal, STD_TABLE(), nz)
    fr = T.m(FAIR); base[fr] = hexc('3b4232'); rough[fr] = .8
    h = panel_detail(T, ext, [-10.0, -8.6, -7.2, -5.8, -4.6, -3.4, -2.2, -1.0, .05, 1.75, 3.0, 4.4], [.2, 1.6], [-.5, .5], riv_z=[-8.6, -5.8, -3.4, -2.2, 1.75, 3.0], yc=.75)
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .3)
        u, v = side_uv(P, s); sg = (-1 if s > 0 else 1)
        c, a = cn_insignia(u, v, sg * -1.6 if s < 0 else sg * -3.0, .85 if s < 0 else 1.0, .34 if s < 0 else .3, T.ts); m = sel & (a > 0)
        base[m] = mix(base[m], c[m], a[m])
        t = text_mask(u, v, '5216', sg * 3.65, .3, .24, .15, T.ts) * sel
        base = mix(base, np.tile(hexc('e8e6dc'), (n, 1)), t * .95)
        t = text_mask(u, v, 'LH95216', sg * -6.6, 1.28, .12, .14, T.ts) * sel
        base = mix(base, np.tile(hexc('15181a'), (n, 1)), t * .9)
        oc, _ = rect_outline(z, y, 2.95, 4.1, -.2, 1.2, .006, T.ts, .06); h -= oc * sel * .0015          # cockpit doors
        if s < 0:
            oc, _ = rect_outline(z, y, DZ0, DZ1, DY0, DY1, .006, T.ts, .06); h -= oc * sel * .0016
        oc, _ = rect_outline(z, y, -1.6, 1.4, 1.6, 2.15, .005, T.ts, .04); h -= oc * sel * .001
    base = blade_marks(T, base, HUB, 8.0, js_col([.9, .9, .85]))
    tb = T.m(TBLADE)
    if tb.any():
        q = P[tb] - np.array(TH, np.float32); rr = np.hypot(q[:, 1], q[:, 2]); ii = np.nonzero(tb)[0]
        base[ii[rr > 1.25]] = hexc('d8d8d0')
    emit = lights_emit(T, emit)
    base, rough, metal = weather(T, base, rough, metal, ext.astype(np.float32) * .8, exhausts=[((.95, 1.98, -2.3), (.45, 0, -.9)), ((-.95, 1.98, -2.3), (-.45, 0, -.9))],
                                 oil_band=(1.2, 2.1), chip_k=.8, soot_len=2.5)
    gl = T.m(GLASS); base[gl] = hexc('0c1114'); rough[gl] = .04
    em = emit.sum(1) > 0; base[em] = np.maximum(base[em], emit[em] / 6)
    T.base, T.rough, T.metal, T.height, T.emit = base, rough, metal, h, emit


if __name__ == '__main__':
    A = Asset('tka_cnt', res=1024, emissive=True, glass=dict(tint=(.04, .05, .06), alpha=.65, rough=.04), ao_dist=.9, ao_samples=20, lod_ratio=.18,
              replaces="mod_tkwair.js buildEnemies() l.264-276: 'tka_cnt' + 'tka_cntr' (main rotor) + 'tka_cntt' (tail rotor)",
              notes=("PLA utility heli, Z-20-like: long low cabin, big sliding doors (port door open with a door gun whose muzzle is ED.cnt gun), "
                     "forward main gear + tail wheel, wide stabilator, IR exhausts. part_door slides along -Z (placed open; closed = +1.75 m z). "
                     "Grey-green digital camo, PLA star + 八一 with bars, white blade tips."),
              legacy={'tka_cnt': 'tka_cnt_body', 'tka_cntr': 'part_main_rotor', 'tka_cntt': 'part_tail_rotor'})
    A.glass_sids = {GLASS}
    A.run(build, paint, dict(cam_pos=(14, 5, 12), target=(0, .8, -1.5), fov=48, ground=-1.12, ground_col=(.16, .17, .11)))
