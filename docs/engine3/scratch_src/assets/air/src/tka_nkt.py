# tka_nkt.py — enemy NK transport helicopter (Mi-8/Mi-17 'Hip'-like) for the TKW heli waves.
# Replaces mod_tkwair.js buildEnemies(): 'tka_nkt' + rotor 'tka_nktr' (5 x R10.6) + tail rotor 'tka_nktt' (3 x R1.9) — l.233-247.
# Hardpoints (ED.nkt, l.632): hub [0,3.08,.4], tail hub [-.22,2.9,-11.5], gun [1.35,.9,2.4] (port door gunner), hit radius 7.8.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_air import *
from heli_common import *

HUB, TH, GUN = (0, 3.08, .4), (-.22, 2.9, -11.5), (1.35, .9, 2.4)
K = [[-11.6, .12, .14, 1.6, 2], [-11, .2, .22, 1.58, 2], [-7, .36, .38, 1.45, 2], [-4.4, .62, .64, 1.2, 2.2], [-3.4, 1.05, 1.05, .95, 2.6], [-2.2, 1.28, 1.32, .85, 3],
     [3.2, 1.3, 1.35, .85, 3], [4.4, 1.15, 1.15, .78, 2.7], [5.4, .85, .9, .6, 2.4], [6, .42, .5, .42, 2.1], [6.25, .08, .1, .38, 2]]
DECK = [[-2.6, .25, .15, 2.2, 2.5], [-1.8, .85, .45, 2.25, 3], [2.6, .9, .5, 2.25, 3], [3.6, .5, .3, 2.15, 2.5]]
DZ0, DZ1, DY0, DY1 = 1.95, 2.95, -.2, 1.5            # port sliding-door opening


def inbox(p, lo, hi, open_side=None):
    """inward-facing box (cabin seen through an opening); open_side e.g. '+x' leaves that face out"""
    c = [Vector((hi[0] if i & 1 else lo[0], hi[1] if i & 2 else lo[1], hi[2] if i & 4 else lo[2])) for i in range(8)]
    ctr = (Vector(lo) + Vector(hi)) / 2
    HF = {'+x': [1, 3, 7, 5], '-x': [0, 4, 6, 2], '+y': [2, 6, 7, 3], '-y': [0, 1, 5, 4], '+z': [4, 5, 7, 6], '-z': [0, 2, 3, 1]}
    vs = [p.v(q) for q in c]
    for k, f in HF.items():
        if k == open_side: continue
        q = [c[i] for i in f]; nrm = (q[1] - q[0]).cross(q[2] - q[0]); fc = sum(q, Vector()) / 4
        idx = f if nrm.dot(fc - ctr) < 0 else f[::-1]
        p.f([vs[i] for i in idx])


def is_door(c):
    return c.x > .8 and DZ0 < c.z < DZ1 and DY0 < c.y < DY1


def glass(c):
    return (c.z > 4.6 and c.y > .75) or (c.z > 5.4 and .05 < c.y < .6)


def build(A):
    b = A.part('tka_nkt_body', bevel=.01, seg=1, angle=34)
    with b.S(HULL, 1.0, nobev=1):
        fuselage(b, K, -11.6, 6.25, 50, 32, glass_fn=glass, skip=lambda c, i, j: is_door(c))
    # door opening: dark cabin box seen through it (inward facing) + jamb frame
    with b.S(CABIN, 1.2):
        inbox(b, (-1.0, -.3, 1.7), (1.3, 1.6, 3.2), open_side='+x')
    with b.S(MDARK, 1.4):
        for zz in (DZ0, DZ1):
            b.box(1.06, DY0, zz - .03, 1.3, DY1, zz + .03)
        b.box(1.0, DY1 - .02, DZ0, 1.3, DY1 + .05, DZ1)
        b.box(.9, DY0 - .05, DZ0, 1.31, DY0 + .02, DZ1)
        b.box(1.32, 1.58, .9, 1.36, 1.62, 3.0)                   # upper door rail
        b.box(1.42, .5, .95, 1.46, .53, 2.0)                     # lower door rail above the tank
        b.box(1.1, -.32, 2.15, 1.42, -.28, 2.75)                 # boarding step
    # cockpit framing (glazed nose + side windows)
    with b.S(MDARK, 1.4):
        for zz in (4.65, 5.4, 5.85):
            w, h, yc, e = kf(K, zz)[:4]
            pts = [(w * 1.01 * sq(math.cos(a), e), yc + h * 1.01 * sq(math.sin(a), e), zz) for a in np.linspace(-.25, PI + .25, 15)]
            b.tube(pts, .022, 6, False)
        b.tube([(0, kf(K, z)[2] + kf(K, z)[1] * 1.01, z) for z in np.linspace(4.5, 6.0, 7)], .025, 6, False)
        for s in (1, -1):
            b.tube([(s * kf(K, z)[0] * .86, kf(K, z)[2] + .55 * kf(K, z)[1], z) for z in np.linspace(4.6, 6.1, 7)], .02, 6, False)
    # round cabin windows (5 per side, starboard 6) with rubber rims
    for s in (1, -1):
        for z in np.arange(-1.8, 3.21, 1.0):
            if s > 0 and DZ0 - .25 < z < DZ1 + .1: continue
            with b.S(GLASS, 1.4):
                b.disc((s * 1.302, 1.18, z), (s, 0, 0), .17, 18, .012)
            with b.S(RUBBER, 2.0):
                b.cyl((s * 1.29, 1.18, z), (s * 1.312, 1.18, z), .2, .2, 18)
    # external fuel tanks (port shorter: door slides back over it)
    for s in (1, -1):
        z0, z1 = (-.8, .85) if s > 0 else (-.8, 2.6)
        with b.S(HULL, 1.0):
            b.lathe(span(z0, z1, 12), lambda z, z0=z0, z1=z1, s=s: [.38 * math.sqrt(max(.04, 1 - ((2 * z - z0 - z1) / (z1 - z0)) ** 6)), .38 * math.sqrt(max(.04, 1 - ((2 * z - z0 - z1) / (z1 - z0)) ** 6)), .12, 2, s * 1.48], 18, cap=True)
        with b.S(MDARK, 1.2):
            for zz in (z0 + .35, z1 - .35):
                b.cyl((s * 1.48, .12, zz - .025), (s * 1.48, .12, zz + .025), .39, .39, 18)   # tank straps
                b.box(min(s * 1.08, s * 1.22), .3, zz - .04, max(s * 1.08, s * 1.22), .36, zz + .04)
        # main gear (tripod), nose gear
        wheel(b, (s * 1.6, -.82, 0), .4, .25)
        strut(b, (s * 1.2, -.3, -.3), (s * 1.55, -.8, 0)); strut(b, (s * 1.2, -.3, .4), (s * 1.55, -.8, 0)); strut(b, (s * 1.25, .55, 0), (s * 1.55, -.74, 0), .07)
        with b.S(MBARE): b.cyl((s * 1.55, -.55, 0), (s * 1.55, -.2, 0), .09, .09, 10)
        wheel(b, (s * .2, -.78, 4.6), .3, .16)
        # stabilisers
        with b.S(HULL, 1.0):
            b.airfoil(((s * .2, 1.48, -10.15), (0, 0, -.68), (0, 1, 0), .11), ((s * 1.5, 1.5, -10.38), (0, 0, -.44), (0, 1, 0), .09), nchord=6)
        # engine intakes (domed) + exhausts (angled out on the cowling sides)
        with b.S(MBARE, 1.6):
            b.tube([(s * .45, 2.3, 3.42), (s * .45, 2.3, 3.6)], [.27, .25], 20, False)     # intake lip
            b.cyl((s * .45, 2.3, 3.38), (s * .45, 2.3, 3.62), .1, .03, 14)                # intake bullet
        with b.S(INTAKE, 1.2):
            b.disc((s * .45, 2.3, 3.4), (0, 0, 1), .25, 20, .01)
        with b.S(EXH, 1.0):
            b.cyl((s * .72, 2.28, -1.55), (s * 1.08, 2.12, -2.45), .2, .23, 16, cap=False)
            b.cyl((s * .7, 2.28, -1.5), (s * 1.06, 2.12, -2.4), .16, .19, 16, cap=False)
        # cabin heater / APU-style vents, step holes
        with b.S(MDARK, 1.4):
            b.box(min(s * .88, s * .98), 2.35, 1.0, max(s * .88, s * .98), 2.5, 1.6)
    strut(b, (0, -.3, 4.5), (0, -.75, 4.6), .07)
    with b.S(MBARE): b.cyl((-.25, -.78, 4.6), (.25, -.78, 4.6), .04, .04, 8)
    # engine deck / cowling, mast, oil cooler fan housing behind the gearbox
    with b.S(HULL, 1.0):
        b.lathe(span(-2.6, 3.6, 14), lambda z: kf(DECK, z), 24, cap=True)
        b.lathe(span(-3.3, -1.9, 6), lambda z: [.42 * (1 - .6 * smooth(-2.2, -3.3, z)), .34 * (1 - .5 * smooth(-2.2, -3.3, z)), 2.45, 2.2], 16, cap=True)
    with b.S(INTAKE, 1.4):
        b.disc((0, 2.62, -1.9), (0, 0, 1), .26, 18, .01)
    with b.S(MDARK, 1.0):
        b.cyl((0, 2.6, .4), (0, 3.0, .4), .16, .15, 16)
        b.cyl((0, 2.82, .4), (0, 2.87, .4), .36, .36, 22)
    # boom: tail shaft cover + fin + gearbox fairing
    with b.S(HULL, 1.0):
        b.lathe(span(-10.0, -3.4, 10), lambda z: [.08, .06, kf(K, z)[2] + kf(K, z)[1] - .012, 2.4], 12, cap=True)
        b.airfoil(((0, 1.55, -10.35), (0, 0, -1.25), (1, 0, 0), .16), ((0, 3.4, -11.3), (0, 0, -.7), (1, 0, 0), .15), nchord=8)
        b.lathe(span(-11.85, -11.15, 6), lambda z: [.13 * math.sqrt(max(.05, 1 - ((z + 11.5) / .35) ** 2)), .15 * math.sqrt(max(.05, 1 - ((z + 11.5) / .35) ** 2)), 2.9, 2.2, -.07], 14, cap=True)
    with b.S(MBARE, 1.0):
        b.tube([(0, .95, -10.6), (0, .7, -11.2), (0, .74, -11.5)], .04, 8, True)       # tail skid
    # nose: pitots, landing lights, antennas, door-gun PK on swing arm
    with b.S(MBARE, 1.6):
        for s in (1, -1):
            b.cyl((s * .55, .95, 5.6), (s * .55, .95, 6.55), .022, .012, 8)
        b.cyl((0, -.55, 4.0), (0, -.66, 4.0), .1, .11, 14)
    with b.S(MDARK, 1.4):
        for z in (-4.5, -7.5):
            yt = kf(K, z)[2] + kf(K, z)[1]
            b.hexa([(-.01, yt - .02, z + .2), (.01, yt - .02, z + .2), (-.006, yt + .3, z - .1), (.006, yt + .3, z - .1), (-.01, yt - .02, z - .15), (.01, yt - .02, z - .15), (-.006, yt + .3, z - .16), (.006, yt + .3, z - .16)])
        b.cyl((0, -.5, -1.0), (0, -.72, -1.4), .012, .01, 6)
        b.cyl((-.5, 2.42, -3.5), (-.5, 2.42, -6.0), .006, .006, 4)
    with b.S(WEAP, 3.0):
        b.box(.55, .82, 2.32, 1.0, .96, 2.48)                    # PK receiver
        b.box(.68, .74, 2.36, .78, .82, 2.44)                    # ammo box
        b.cyl((.6, .7, 2.4), (.6, -.2, 2.4), .03, .03, 8)        # pintle post
        b.cyl((.48, .86, 2.4), (.55, .86, 2.4), .03, .03, 8)
    with b.S(WEAPB, 3.0):
        b.cyl((1.0, .9, 2.4), (1.35, .9, 2.4), .013, .013, 8)     # barrel (muzzle = gun hardpoint)
        b.cyl((1.29, .9, 2.4), (1.35, .9, 2.4), .02, .02, 8)
    with b.S(LIGHTR, 1.0): b.ball((1.52, 1.5, -10.4), .04, 6); b.ball((0, 2.82, -5.4), .06, 6); b.ball((0, -.5, 1.4), .06, 6)
    with b.S(LIGHTG, 1.0): b.ball((-1.52, 1.5, -10.4), .04, 6)
    with b.S(LIGHTW, 1.0): b.ball((0, 1.72, -11.95), .035, 6); b.ball((0, -.66, 4.0), .09, 8)
    # moving parts
    main_rotor(A, HUB, 5, 10.6, .55, hub_r=.38, droop=.016, hub_style='damper')
    tail_rotor(A, TH, 3, 1.9, .28, side=-1)
    d = A.part('part_door', pivot=(1.36, .4, (DZ0 + DZ1) / 2 - 1.0), bevel=.004, seg=1, angle=40, model=False)   # slid aft (open) on its rails
    with d.S(HULL, 1.0):
        P = [[(kf(K, 2.4)[0] * sq(math.cos(a), 3) - 1.3 + .06, kf(K, 2.4)[2] + kf(K, 2.4)[1] * sq(math.sin(a), 3) - .4, zz) for a in np.linspace(-.42, .5, 8)] for zz in (-.5, .5)]
        d.grid([[Vector(p) for p in r] for r in P], wrap=False)
        d.grid([[Vector((p[0] - .03, p[1], p[2])) for p in r] for r in P], wrap=False, flip=True)
    with d.S(GLASS, 1.4):
        d.disc((.06, .78, 0), (1, 0, 0), .16, 16, .012)
    with d.S(MDARK, 1.4):
        d.box(.0, .3, .3, .07, .36, .42)
    A.anchor('rotor_hub', HUB); A.anchor('tail_rotor_hub', TH)
    A.anchor('gun', GUN, d=(1, 0, 0))
    A.anchor('door_opening', (1.3, .65, (DZ0 + DZ1) / 2), d=(1, 0, 0))
    A.anchor('smoke_damage', (0, 2.2, -2.2)); A.anchor('hit_centre', (0, .9, 0))
    A.anchor('exhaust_l', (1.08, 2.12, -2.45), d=(.36, -.15, -.9)); A.anchor('exhaust_r', (-1.08, 2.12, -2.45), d=(-.36, -.15, -.9))
    A.anchor('light_nav_red', (1.52, 1.5, -10.4)); A.anchor('light_nav_green', (-1.52, 1.5, -10.4)); A.anchor('light_tail_white', (0, 1.72, -11.95))
    A.anchor('light_beacon_top', (0, 2.82, -5.4)); A.anchor('light_beacon_bottom', (0, -.5, 1.4)); A.anchor('light_landing', (0, -.66, 4.0), d=(0, -.5, 1))


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, 7, 3, seed=5)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); emit = np.zeros((n, 3), np.float32)
    ext = T.m(HULL)
    js = lambda c: (np.array(c, np.float32) ** 2.2).astype(np.float32)          # JS vertex colours are display-space
    cam = blotch_camo(P, [js([.25, .27, .14]), js([.33, .24, .13]), js([.13, .15, .07])], .36, seed=23, stretch=(1, .7, .4))
    belly = js([.4, .44, .46])
    bl = sstep(.05, -.25, y - .1 * np.clip(np.abs(x) - 1.1, 0, 9)) * (N[:, 1] < .25)
    cam = mix(cam, np.tile(belly, (n, 1)), bl)
    cam = cam * (1 + (cellhash(P, .9, 4) * .1 - .05)[:, None] + (fbm(P, 1.2, 3) - .5)[:, None] * .16)
    base[ext] = cam[ext]; rough[ext] = (.64 + .12 * nz)[ext]
    base, rough, metal = basic_mats(T, base, rough, metal, STD_TABLE(), nz)
    h = panel_detail(T, ext, [-10.8, -9.6, -8.4, -7.0, -5.8, -4.4, -3.4, -2.2, -1.2, -.2, .9, 1.95, 2.95, 3.6, 4.6, 5.4],
                     [.0, 2.05, 2.3], [-.6, .6], riv_z=[-9.6, -7.0, -4.4, -3.4, -2.2, .9, 3.6, 4.6], yc=1.0)
    # clamshell rear doors, emergency hatches, starboard cargo door outline
    oc, _ = rect_outline(np.abs(x), y, -.01, .02, -.4, 1.8, .006, T.ts, .05); h -= oc * ext * (z < -3.0) * (z > -4.3) * .0014
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .35)
        u, v = side_uv(P, s)
        if s < 0:
            oc, _ = rect_outline(z, y, -1.4, .1, -.25, 1.55, .006, T.ts, .07); h -= oc * sel * .0016
        oc, _ = rect_outline(z, y, -3.35, -2.5, .3, 1.5, .005, T.ts, .05); h -= oc * sel * .0012
        c, a = nk_roundel(u, v, (-1 if s > 0 else 1) * -2.6, .9, .45, T.ts); m = sel & (a > 0)
        base[m] = mix(base[m], c[m], a[m])
        t = text_mask(u, v, '72', (-1 if s > 0 else 1) * 4.05, .55, .38, .16, T.ts) * sel
        t2 = np.clip(text_mask(u, v, '72', (-1 if s > 0 else 1) * 4.05, .55, .38, .28, T.ts) * sel - t, 0, 1)
        base = mix(base, np.tile(hexc('c8c7bd'), (n, 1)), t2 * .95); base = mix(base, np.tile(hexc('9b1a17'), (n, 1)), t * .95)
        st = text_mask(u, v, '7262', (-1 if s > 0 else 1) * 8.0, 1.45, .2, .14, T.ts) * sel
        base = mix(base, np.tile(hexc('c9c8be'), (n, 1)), st * .85)
    # fin flag-style stripe
    fin = ext & (z < -10.3) & (y > 2.6) & (y < 2.9) & (np.abs(x) < .2)
    base[fin] = hexc('9b1a17')
    base = blade_marks(T, base, HUB, 10.6, hexc('c9a020'))
    tb = T.m(TBLADE)
    if tb.any():
        q = P[tb] - np.array(TH, np.float32); rr = np.hypot(q[:, 1], q[:, 2]); ii = np.nonzero(tb)[0]
        base[ii[(rr > 1.25) & (rr < 1.45)]] = hexc('d0d0c8'); base[ii[rr > 1.65]] = hexc('a1161c')
    emit = lights_emit(T, emit)
    base, rough, metal = weather(T, base, rough, metal, ext.astype(np.float32), exhausts=[((1.08, 2.12, -2.45), (.36, -.15, -.9)), ((-1.08, 2.12, -2.45), (-.36, -.15, -.9))],
                                 oil_band=(1.3, 2.4), chip_k=1.0, soot_len=3.5)
    gl = T.m(GLASS); base[gl] = hexc('0b0f12'); rough[gl] = .05
    em = emit.sum(1) > 0; base[em] = np.maximum(base[em], emit[em] / 6)
    T.base, T.rough, T.metal, T.height, T.emit = base, rough, metal, h, emit


if __name__ == '__main__':
    A = Asset('tka_nkt', res=1024, emissive=True, glass=dict(tint=(.04, .05, .06), alpha=.7, rough=.04), ao_dist=.9, ao_samples=20, lod_ratio=.18,
              replaces="mod_tkwair.js buildEnemies() l.233-247: 'tka_nkt' + 'tka_nktr' (main rotor) + 'tka_nktt' (tail rotor)",
              notes=("NK transport heli, Mi-8/17-like: glazed nose, round cabin windows, external tanks, clamshell doors, open port sliding door with a "
                     "PK door gun whose muzzle is the ED.nkt gun hardpoint. part_main_rotor spins about Y, part_tail_rotor about X, part_door slides along -Z "
                     "(placed open; closed = +1.0 m z). Camo from the JS nktC colours (green/brown/dark + light belly), KPAF roundels, tactical '72'."),
              legacy={'tka_nkt': 'tka_nkt_body', 'tka_nktr': 'part_main_rotor', 'tka_nktt': 'part_tail_rotor'})
    A.glass_sids = {GLASS}
    A.run(build, paint, dict(cam_pos=(16, 5.5, 14), target=(0, 1, -1.5), fov=48, ground=-1.22, ground_col=(.16, .17, .11)))
