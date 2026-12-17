# games: tkw
# budget: 30000 0.55
# maps: 1k
# sam.py — HERO: Chinese long-range SAM launcher (HQ-9-class 8x8 TEL, 4 canisters elevated) of the TKW nuke run.
# Replaces mod_tkwair.js 'tka_sl' (box truck 2.8 x 1.4 x 8 + 4 tubes r .42 pitched .9 rad), drawn today as
# M4.trs(t.p, yaw-to-player): origin = ground centre of the truck, +Z = the cab end / the side the canisters face.
# Missiles leave from t.p + [0,4,0] (mod_tkwair.js:1088) -> pt_launch [0,4,0] (code constant).
# glb layout: root 'sam' -> 'body' (truck, stabiliser jacks down) · EMPTY 'launcher' (turntable on the bed, yaws about +Y,
#   pivot [0,1.62,-2.6]) -> 'launcher_mesh' + EMPTY 'tubes' (canister pack, child of launcher; trunnion pivot
#   [0,1.95,-3.25]) -> 'tubes_mesh'. Rest pose = elevation .9 rad (as drawn today) modelled into tubes_mesh: to
#   elevate to e, rotate the 'tubes' EMPTY about +X by -(e - .9) (engine pitch-up = negative X rotation).
#   pt_muzzle0..3 = canister front centres in the rest pose (for launch flashes), pt_launch = the code launch point.
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from heli_808 import realism, Asset, trs, span, smooth, lerp, np, PI, fbm, cellhash, sstep, mix, hexc, plane_lines, rivet_rows, \
    rect_outline, text_mask, weather, Vector, Matrix

HULL, CAB, GLASS, MDARK, MBARE, RUBBER, HUBC, CAN, CANEND, LIGHTW, LIGHTA, EXH, GRILLE, PLATE, STEP = range(1, 16)
PIV_L, PIV_T, EL = (0, 1.62, -2.6), (0, 1.95, -3.25), .9
CAN_X, CAN_Y, CAN_R, CAN_Z = (.44, -.44), (.62, 1.42), .38, (-.35, 5.0)     # canister pack in the tubes frame (before pitch)
WHEEL_Z = (3.05, 1.65, -1.45, -2.85)


def pitch_pt(p):
    """tubes-local point -> asset frame in the rest pose (Rx(-EL) about the trunnion)"""
    x, y, z = p; c, s = math.cos(-EL), math.sin(-EL)
    return (PIV_T[0] + x, PIV_T[1] + y * c - z * s, PIV_T[2] + y * s + z * c)


def wheel(b, x, z, r=.6, w=.46):
    s = 1 if x > 0 else -1
    with b.S(RUBBER, 1.2):
        b.cyl((x - w / 2, r, z), (x + w / 2, r, z), r, r, 24)
        b.cyl((x - w / 2 - .02, r, z), (x - w / 2, r, z), r * .9, r * .9, 24) if s < 0 else b.cyl((x + w / 2, r, z), (x + w / 2 + .02, r, z), r * .9, r * .9, 24)
    with b.S(HUBC, 1.6):
        xo = x + s * (w / 2 + .02)
        b.cyl((xo, r, z), (xo + s * .05, r, z), r * .55, r * .5, 20)
        b.cyl((xo + s * .05, r, z), (xo + s * .12, r, z), .16, .12, 14)


def build(A):
    b = A.part('body', bevel=.02, seg=1, angle=35)
    # ── chassis: ladder frame, bed deck, side boxes, fenders ──
    with b.S(MDARK, .8):
        for x in (.5, -.5): b.box(x - .12, .62, -4.05, x + .12, .95, 3.6)
        for z in (-3.9, -2.1, -.2, 1.0, 2.2): b.box(-.62, .66, z - .06, .62, .9, z + .06)
        b.box(-1.25, .5, 3.85, 1.25, .78, 4.12)                               # front bumper
        b.box(-1.3, .55, -4.15, 1.3, .8, -4.0)                                # rear bumper
    with b.S(HULL, 1.0):
        b.box(-1.38, .95, -4.0, 1.38, 1.12, 1.15)                             # bed deck
        for s in (1, -1):
            x0, x1 = sorted((s * 1.04, s * 1.4))
            b.box(x0, 1.12, -4.0, x1, 1.5, -3.2)                              # rear equipment lockers
            b.box(x0, 1.12, .2, x1, 1.62, 1.15)                               # generator / hydraulics box
            for zc in WHEEL_Z:                                                # fenders (arched plates)
                P = [(zc + .78 * math.cos(t), .6 + .78 * math.sin(t)) for t in np.linspace(0, PI, 9)]
                for (z0, y0), (z1, y1) in zip(P[:-1], P[1:]):
                    b.box(min(s * .92, s * 1.42), min(y0, y1), min(z0, z1), max(s * .92, s * 1.42), max(y0, y1) + .04, max(z0, z1) + .001)
            b.box(min(s * 1.38, s * 1.42), .62, -3.9, max(s * 1.38, s * 1.42), .95, 1.1)    # side skirt
        b.box(-1.25, 1.12, 1.15, 1.25, 2.05, 2.25)                            # engine compartment behind the cab
        b.box(-1.15, 2.05, 1.3, 1.15, 2.2, 2.1)
    with b.S(GRILLE, 1.4):
        for s in (1, -1):
            x0, x1 = sorted((s * 1.25, s * 1.27)); b.box(x0, 1.3, 1.35, x1, 1.9, 2.05)       # engine side grilles
    with b.S(EXH, 1.4):
        b.cyl((-1.05, 2.0, 1.4), (-1.05, 2.55, 1.4), .07, .07, 12)
        b.cyl((-1.05, 2.55, 1.4), (-1.05, 2.62, 1.25), .07, .07, 12)
    # ── cab (forward control, sloped screen) ──
    prof = [(2.3, 1.12), (4.05, 1.12), (4.12, 1.55), (4.02, 2.05), (3.78, 2.72), (3.5, 2.8), (2.3, 2.8)]
    with b.S(CAB, 1.0):
        b.poly_prism(prof, -1.3, 1.3, axis='x')
        b.box(-1.0, 2.8, 2.45, 1.0, 2.88, 3.4)                                # roof hatch plate
    with b.S(GLASS, 1.2):
        b.poly_prism([(4.025, 2.1), (4.0, 2.06), (3.79, 2.66), (3.81, 2.7)], -1.15, 1.15, axis='x')   # windscreen (proud of the face)
        for s in (1, -1):
            x0, x1 = sorted((s * 1.3, s * 1.32)); b.box(x0, 1.95, 2.85, x1, 2.6, 3.55)        # side windows
    with b.S(HULL, 1.2):
        for s in (1, -1):
            x0, x1 = sorted((s * 1.3, s * 1.34)); b.box(x0, 1.2, 2.4, x1, 1.85, 3.0)          # cab doors (raised panels)
            b.box(min(s * 1.3, s * 1.5), 2.25, 3.62, max(s * 1.3, s * 1.5), 2.32, 3.7)         # mirror arm
            b.box(min(s * 1.48, s * 1.53), 1.95, 3.6, max(s * 1.48, s * 1.53), 2.35, 3.72)     # mirror
    with b.S(STEP, 1.2):
        for s in (1, -1):
            x0, x1 = sorted((s * 1.18, s * 1.36)); b.box(x0, .78, 2.45, x1, .82, 2.95); b.box(x0, .45, 2.45, x1, .49, 2.95)
    with b.S(LIGHTW, 1.5):
        for s in (1, -1): b.box(min(s * .8, s * 1.1), .9, 4.1, max(s * .8, s * 1.1), 1.05, 4.14)
    with b.S(LIGHTA, 1.5):
        for s in (1, -1): b.box(min(s * .9, s * 1.15), .62, -4.17, max(s * .9, s * 1.15), .74, -4.14)
    with b.S(PLATE, 2.0):
        b.box(-.35, .55, 4.12, .35, .72, 4.14)
    with b.S(MDARK, 1.4):                                                     # cab front detail (QUALITY §1 secondary detail)
        b.box(-1.32, .48, 4.05, 1.32, .7, 4.28)                               # steel bumper (≈ 2.6 m)
        for s in (1, -1):
            b.box(min(s * .95, s * 1.2), .3, 4.0, max(s * .95, s * 1.2), .48, 4.2)          # tow hooks / bumper horns
            b.cyl((s * .95, .97, 4.1), (s * .95, .97, 4.2), .1, .11, 16)                     # headlight bezel (Ø 0.22)
            b.tube([(s * 1.3, 1.25, 3.95), (s * 1.36, 1.3, 3.95), (s * 1.36, 2.3, 3.85), (s * 1.3, 2.35, 3.85)], .016, 8, False)   # A-pillar grab handle
        b.box(-1.18, 2.7, 3.72, 1.18, 2.76, 3.95)                             # sun visor over the windscreen
        b.cyl((0, 2.08, 4.04), (0, 2.69, 3.81), .025, .025, 8)                 # windscreen centre pillar (on the glass slope)
        for s in (1, -1):                                                     # wipers parked at the bottom edge
            b.cyl((s * .55, 2.1, 4.03), (s * .05, 2.13, 4.0), .007, .007, 6)
            b.cyl((s * .55, 2.1, 4.04), (s * .55, 2.06, 4.06), .012, .012, 8)
    with b.S(GRILLE, 1.6):
        b.box(-.6, 1.18, 4.1, .6, 1.5, 4.135)                                 # front air grille
    with b.S(MBARE, 1.4):
        for s in (1, -1): b.box(min(s * 1.34, s * 1.36), 1.55, 2.5, max(s * 1.34, s * 1.36), 1.58, 2.68)   # door handles
    # ── wheels, axles, stabiliser jacks (deployed) ──
    for zc in WHEEL_Z:
        for s in (1, -1): wheel(b, s * 1.12, zc)
        with b.S(MDARK, .8): b.cyl((-.85, .6, zc), (.85, .6, zc), .1, .1, 12)
    with b.S(MBARE, 1.4):
        for (x, z) in ((1.55, 3.55), (-1.55, 3.55), (1.55, -3.75), (-1.55, -3.75)):
            b.cyl((x, 1.0, z), (x, .12, z), .07, .07, 12)
    with b.S(MDARK, 1.0):
        for (x, z) in ((1.55, 3.55), (-1.55, 3.55), (1.55, -3.75), (-1.55, -3.75)):
            b.cyl((x, 1.25, z), (x, .8, z), .12, .12, 14)
            b.box(min(x, x * .8), .95, z - .1, max(x, x * .8), 1.1, z + .1)
            b.cyl((x, .12, z), (x, .02, z), .26, .3, 16)                       # foot pads
    # ── launcher (turntable + erector frame) ──
    L = A.part('launcher', pivot=PIV_L, bevel=.01, seg=1, angle=35, model=True, displace=False)
    with L.S(MDARK, 1.0):
        L.cyl((0, 1.12, -2.6), (0, 1.3, -2.6), .95, .95, 32)
    with L.S(HULL, 1.0):
        L.cyl((0, 1.3, -2.6), (0, 1.5, -2.6), .85, .82, 32)
        for s in (1, -1):
            x0, x1 = sorted((s * .62, s * .82)); L.box(x0, 1.45, -3.5, x1, 2.15, -2.9)          # trunnion cheeks
            L.cyl((s * .62, 1.95, -3.25), (s * .92, 1.95, -3.25), .14, .14, 16)
        L.box(-.62, 1.45, -2.4, .62, 1.75, -1.7)                                                # ram base block
    with L.S(MBARE, 1.4):
        a = (0, 1.7, -2.05); b_ = pitch_pt((0, .05, 2.3))
        L.cyl(a, b_, .085, .085, 14)                                                            # elevation ram rod
    with L.S(MDARK, 1.4):
        L.cyl(a, tuple(a[i] + (b_[i] - a[i]) * .55 for i in range(3)), .14, .14, 16)            # ram cylinder
    # ── canister pack (tubes) ──
    T = A.part('tubes', pivot=PIV_T, bevel=.012, seg=1, angle=35, model=False, parent='launcher', displace=False)
    T.pivot = Vector(PIV_T) - Vector(PIV_L)                                    # parent-relative pivot (Asset._pivot_world adds the parent)
    T.Minv = Matrix.Identity(4)
    with T.xf(Matrix.Rotation(-EL, 4, 'X')):
        with T.S(HULL, .9):
            T.box(-.9, -.05, -.4, .9, .2, 4.6)                                                  # cradle beam
            for z in (.1, 2.2, 4.3): T.box(-.92, .18, z - .08, .92, CAN_Y[1] + CAN_R + .1, z + .08)   # canister band frames
            for s in (1, -1): T.box(min(s * .9, s * .96), .18, -.3, max(s * .9, s * .96), CAN_Y[1] + CAN_R, 4.5)
        for cx in CAN_X:
            for cy in CAN_Y:
                with T.S(CAN, 1.0):
                    T.lathe(span(CAN_Z[0], CAN_Z[1], 2), lambda z: [CAN_R, CAN_R, cy, 2, cx], 24, cap=False)
                    for z in (.6, 1.6, 2.7, 3.8): T.cyl((cx, cy, z - .05), (cx, cy, z + .05), CAN_R + .025, CAN_R + .025, 24)
                with T.S(CANEND, 1.4):
                    T.cyl((cx, cy, CAN_Z[1]), (cx, cy, CAN_Z[1] + .05), CAN_R + .02, CAN_R - .02, 28)             # front frangible cover
                    T.cyl((cx, cy, CAN_Z[0] - .08), (cx, cy, CAN_Z[0]), CAN_R - .03, CAN_R + .02, 28)             # rear cap
                    T.box(cx - .08, cy - .08, CAN_Z[0] - .16, cx + .08, cy + .08, CAN_Z[0] - .08)                 # umbilical box
    A.anchor('launch', (0, 4, 0))
    for i, (cx, cy) in enumerate([(x, y) for y in CAN_Y for x in CAN_X]):
        A.anchor('muzzle%d' % i, tuple(round(v, 4) for v in pitch_pt((cx, cy, CAN_Z[1] + .05))))
    A.anchor('exhaust', (-1.05, 2.62, 1.2))


def digital_camo(P, cols, px=.11, seed=5):
    """PLA-style pixel camo: floored 3-D noise on a px grid -> one of 3 colours"""
    q = np.floor(P / px) * px
    v = fbm(q, 1.6, 3, seed=seed) + (cellhash(P, px * 3, seed) - .5) * .08            # pixel clusters forming 30-60 cm blobs
    w = fbm(q + 7.3, 2.4, 2, seed=seed + 1) + (cellhash(P, px * 2, seed + 1) - .5) * .06
    out = np.tile(cols[0], (len(P), 1))
    out[v > .54] = cols[1]; out[v < .42] = cols[2]
    if len(cols) > 3: out[(w > .6) & (v > .45)] = cols[3]                              # 4th colour: brown/black-green specks
    return out


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, 5, 3, seed=3)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); h = np.zeros(n, np.float32)
    ext = T.m(HULL, CAB, CAN)
    cam = digital_camo(P, [hexc('5a644a'), hexc('737a58'), hexc('3c4533'), hexc('4d4535')], px=.05, seed=7)          # PLA Type 07 woodland digital: ~5 cm pixels, low contrast
    cam = cam * (1 + (fbm(P, 1.2, 3) - .5)[:, None] * .14)
    base[ext] = cam[ext]; rough[ext] = .62 + .1 * nz[ext]
    tab = [(MDARK, hexc('23261f'), .62, .1), (MBARE, hexc('b7babc'), .18, 1.0), (RUBBER, hexc('141414'), .9, 0), (HUBC, hexc('4c5640'), .5, .1),
           (CANEND, hexc('3c4534'), .55, 0), (GLASS, hexc('0c1114'), .06, 0), (LIGHTW, hexc('d9dcd2'), .1, 0), (LIGHTA, hexc('b3261b'), .2, 0),
           (EXH, hexc('2b2622'), .55, .6), (GRILLE, hexc('1b1d18'), .7, .2), (PLATE, hexc('d8d2b4'), .4, 0), (STEP, hexc('4a4d45'), .5, .6)]
    for sid_, c, rg, mt in tab:
        m = T.m(sid_)
        if m.any(): base[m] = c * (0.9 + .2 * nz[m, None]); rough[m] = rg + .08 * (nz[m] - .5); metal[m] = mt
    # tyre tread: chevron lugs on the rolling surface (radial normal), sidewall rings
    rub = T.m(RUBBER)
    if rub.any():
        zc = np.array(WHEEL_Z, np.float32); k = np.argmin(np.abs(z[:, None] - zc[None, :]), 1); dz = z - zc[k]; dy = y - .6
        a = np.arctan2(dy, dz); roll = (np.abs(N[:, 0]) < .5)
        lug = (np.sin(a * 22 + np.abs(np.abs(x) - 1.12) * 18) > .1) & roll & rub
        h += lug * .01; base[lug] = base[lug] * 1.15
        side = rub & ~roll; rr = np.hypot(dz, dy); h -= (np.abs(rr - .48) < .01) * side * .003
    hb = T.m(HUBC) & (np.abs(N[:, 0]) > .7)                                  # wheel nuts (height-map domes instead of geometry)
    if hb.any():
        zc = np.array(WHEEL_Z, np.float32); k = np.argmin(np.abs(z[:, None] - zc[None, :]), 1); dz = z - zc[k]; dy = y - .6
        rr = np.hypot(dz, dy); an = np.arctan2(dy, dz)
        d = np.hypot(rr - .3, (((an / (2 * PI / 8)) + .5) % 1.0 - .5) * (2 * PI / 8) * .3)
        nut = np.clip(1 - (d / .03) ** 2, 0, 1) * hb
        h += nut * .008; base = mix(base, base * 1.3, nut * .5)
    # panels / rivets on the truck, canister ribs + stencils
    pl, _, _ = plane_lines(P, N, 2, [-3.2, -1.6, 0.2, 1.15, 2.25, 2.4], .006, T.ts); h -= pl * .002 * T.m(HULL, CAB)
    h += rivet_rows(P, N, 2, [-3.2, .2, 1.15], x, .02, .09, .008, T.ts) * .001 * T.m(HULL)
    for s in (1, -1):                                                       # cab door seams + handle, side numbers
        sel = T.m(CAB, HULL) & (np.sign(x) == s) & (np.abs(N[:, 0]) > .6)
        oc, _ = rect_outline(z, y, 2.4, 3.0, 1.2, 1.85, .006, T.ts, .03); h -= oc * sel * .002
        u = -z if s > 0 else z
        t = text_mask(u, y, '52603', -s * 2.65, 1.33, .2, ts=T.ts) * sel
        base = mix(base, hexc('e3e0d3'), t * .9)
        t = text_mask(u, y, '81', -s * -1.8, 1.3, .22, ts=T.ts) * sel
        base = mix(base, hexc('b31b17'), t * .95)
    # canister: front cover yellow ring + "DANGER" style stencil and the stencil block on the side
    cn = T.m(CANEND); front = cn & (N @ np.array([0, math.sin(EL), math.cos(EL)], np.float32) > .7)
    base[front] = mix(base[front], hexc('8c7a3a'), .35)                       # frangible cover: olive with a faded yellow band (no toy yellow)
    can = T.m(CAN)
    for cx in CAN_X:
        for cy in CAN_Y:
            pass
    ribs, _, _ = plane_lines(P, N, 1, [2.0, 3.0, 4.0, 5.0], .004, T.ts); h -= ribs * can * .0008
    # weathering: dust on lower half, mud on wheels / skirts, AO grime, edge chips, exhaust soot
    base, rough, metal = weather(T, base, rough, metal, ext.astype(np.float32), exhausts=[((-1.05, 2.62, 1.2), (0, .3, -1))],
                                 oil_band=(1.0, 1.6), dust_y=(1.3, 0.0), chip_k=.8, soot_len=1.6)
    mud = sstep(1.0, .2, y) * (.6 + .4 * fbm(P, 2.2, 3, seed=9)) * T.m(HULL, MDARK, RUBBER, HUBC, CAB)
    base = mix(base, np.tile(hexc('4d4234'), (n, 1)), np.clip(mud * .55, 0, .7)); rough = np.clip(rough + mud * .2, 0, 1)
    base, rough, metal, h = realism(T, base, rough, metal, h, T.m(HULL, CAB, CAN, MDARK, HUBC, STEP).astype(np.float32), chip_k=.9, bleach=.1, mud_y=1.3, mud_k=1.2)
    gl = T.m(GLASS); base[gl] = hexc('0c1114'); rough[gl] = .06; metal[gl] = 0
    T.base, T.rough, T.metal, T.height = base, np.clip(rough, .04, 1), np.clip(metal, 0, 1), h


from heli_808 import cu_shot as AK_cu

if __name__ == '__main__':
    A = Asset('sam', ao_dist=1.0, ao_samples=16, tt_spp=12)
    A.ao_keep = set()
    A.run(build, paint, extra_shots=AK_cu((3.6, 2.4, 6.2), (0, 1.7, 2.8), 45))
