# heli_common.py — shared helicopter building blocks + paint helpers for the enemy helis (NK / PLA) and the Mi-8.
# All coordinates in the GAME model frame (+Z nose, +Y up, +X port), see lib_air.py.
import math
from lib_air import *

# common surface ids for enemy helis (each asset may add more >= 40)
HULL, GLASS, MDARK, MBARE, RUBBER, BLADE, TBLADE, EXH, INTAKE, WEAP, WEAPB, LIGHTR, LIGHTG, LIGHTW, CABIN, FAIR, SENSOR = range(1, 18)


def fuselage(p, K, z0, z1, n, nj, glass_fn=None, sid=HULL, skip=None, cap=True):
    """lathe with Catmull-Rom keys [z, halfW, halfH, yc, exp(, xc)] like mod_tkwair fuse(); glass_fn(c)->bool flags faces"""
    zs = span(z0, z1, n)
    P, V, F, sk = p.lathe(zs, lambda z: kf(K, z), nj, cap=cap, skip=skip)
    if glass_fn:
        for f in F:
            if f is None: continue
            c = f.calc_center_median()
            c = p.Minv.inverted() @ c if p.model else c
            if glass_fn(c): f[p.L_sid] = GLASS
    return P, V, F, sk


def main_rotor(A, hub, nb, R, chord, name='part_main_rotor', hub_r=.32, droop=.012, tip_sweep=.0, den=.35, cap=True, hub_style='star'):
    """main rotor node at hub; blades along radial directions in XZ, leading edge toward +(Y x r) (game spin = +yaw)."""
    r = A.part(name, pivot=hub, bevel=.006, seg=1, angle=40, model=False)
    with r.S(MDARK, .8):
        r.cyl((0, -.16, 0), (0, .14, 0), hub_r, hub_r * .85, 24)
        if cap: r.cyl((0, .14, 0), (0, .26, 0), hub_r * .6, hub_r * .2, 20)
        r.cyl((0, -.36, 0), (0, -.16, 0), hub_r * .35, hub_r * .4, 16)
        r.cyl((0, -.28, 0), (0, -.22, 0), hub_r * .9, hub_r * .9, 24)          # rotating swashplate
        for k in range(nb):
            with r.xf(trs((0, 0, 0), k * 2 * PI / nb)):
                r.box(-.09, -.07, hub_r * .6, .09, .07, hub_r + .45)              # arm / hinge
                r.cyl((0, 0, hub_r + .1), (0, 0, hub_r + .3), .075, .075, 12)     # hinge pin housing
                r.box(-.07, -.05, hub_r + .45, .07, .05, hub_r + .85)            # blade cuff
                r.box(.07, -.03, hub_r + .2, .16, .0, hub_r + .3)                # pitch horn
                r.cyl((.12, -.02, hub_r + .25), (.12, -.24, hub_r * .7), .012, .012, 6)
                if hub_style == 'damper':
                    r.cyl((-.12, .0, hub_r * .4), (-.1, .0, hub_r + .5), .03, .03, 8)   # lag damper
    with r.S(BLADE, den):
        for k in range(nb):
            with r.xf(trs((0, 0, 0), k * 2 * PI / nb)):
                c = chord; z0 = hub_r + .8; zt = R - .45
                dr = lambda z: -droop * z
                r.airfoil(((c * .3, dr(z0), z0), (-c, 0, 0), (0, 1, 0), .13), ((c * .3, dr(zt), zt), (-c, 0, 0), (0, 1, 0), .1), nchord=8)
                r.airfoil(((c * .3, dr(zt), zt), (-c, 0, 0), (0, 1, 0), .1), ((c * .3 - tip_sweep, dr(R), R), (-c * (.6 if tip_sweep else .95), 0, 0), (0, 1, 0), .09), nchord=8)
    return r


def tail_rotor(A, th, nb, R, chord, side=-1, name='part_tail_rotor', den=.7, cant=0.0):
    """tail rotor node at th, spins about local X (game: trs(th, 0, trot) = Rx(-trot)); blades in the YZ plane offset to 'side'
    (sign of x on which the rotor sits, -1 = starboard). Leading edge toward (-X x r)."""
    t = A.part(name, pivot=th, bevel=.003, seg=1, angle=40, model=False)
    s = side
    with t.S(MDARK, 1.0):
        t.cyl((-s * .08, 0, 0), (s * .1, 0, 0), .1, .085, 16)
        t.cyl((s * .1, 0, 0), (s * .17, 0, 0), .06, .02, 12)
    with t.S(TBLADE, den):
        for k in range(nb):
            with t.xf(Matrix.Rotation(-k * 2 * PI / nb, 4, 'X')):
                t.airfoil(((s * .06, .1, -chord * .3), (0, 0, chord), (1, 0, 0), .12), ((s * .06, R, -chord * .3), (0, 0, chord * .85), (1, 0, 0), .1), nchord=6)
    return t


def wheel(p, c, r, w=.2, sid_t=RUBBER, sid_h=MBARE, n=22):
    x, y, z = c
    with p.S(sid_t):
        p.cyl((x - w / 2, y, z), (x + w / 2, y, z), r, r, n)
    with p.S(sid_h):
        p.cyl((x - w / 2 - .01, y, z), (x + w / 2 + .01, y, z), r * .55, r * .55, max(12, n // 2))


def strut(p, a, b, r=.05):
    with p.S(MBARE):
        p.cyl(a, b, r, r * .9, 10)


def rocket_pod(p, c, r, L, tubes=True):
    """UB-32 / generic rocket pod along +Z centred at c"""
    x, y, z = c
    with p.S(WEAP, 1.2):
        p.lathe(span(z - L / 2, z + L / 2, 8), lambda zz: [r * (1 - .25 * smooth(z + L * .3, z + L / 2, zz)), r * (1 - .25 * smooth(z + L * .3, z + L / 2, zz)), y, 2, x], 16, cap=True)
    with p.S(WEAPB, 1.2):
        p.disc((x, y, z + L / 2 + .002), (0, 0, 1), r * .72, 16, .004)
        p.box(x - .03, y + r * .8, z - L * .3, x + .03, y + r + .12, z + L * .3)   # pylon


# ───────────────────────── paint helpers ─────────────────────────
def blotch_camo(P, cols, scale=.5, seed=11, stretch=(1, .8, .45)):
    """organic multi-colour blotch camo; cols = list of linear rgb (first = base)"""
    n = len(P); c = np.tile(cols[0], (n, 1))
    for k, cc in enumerate(cols[1:]):
        m = sstep(.56, .6, fbm(P * np.array(stretch, np.float32), scale, 3, seed=seed + 7 * k))
        c = mix(c, np.tile(cc, (n, 1)), m)
    return c


def digital_camo(P, cols, px=.11, seed=5):
    """PLA type-07 style digital camo from blocky noise at 2 scales"""
    n = len(P); c = np.tile(cols[0], (n, 1))
    q1 = np.floor(P / px) * px; q2 = np.floor(P / (px * 3)) * px * 3
    for k, cc in enumerate(cols[1:]):
        v = .55 * fbm(q2, .9, 2, seed=seed + k * 13) + .45 * fbm(q1, 2.7, 2, seed=seed + k * 13 + 5)
        c = mix(c, np.tile(cc, (n, 1)), (v > .55 - .02 * k).astype(np.float32))
    return c


def paint_layer(base, mask, colr):
    m = np.clip(mask, 0, 1)[:, None]; return base * (1 - m) + np.asarray(colr, np.float32) * m


def side_uv(P, s):
    """2D marking coords on a side facing +X (s=1) or -X (s=-1): u = viewer's right, v = up"""
    return (-P[:, 2] if s > 0 else P[:, 2]), P[:, 1]


def nk_roundel(u, v, cu, cv, R, ts):
    """KPAF roundel: red star on white disc, blue ring, thin red outer ring; returns (rgb, alpha)"""
    du, dv = u - cu, v - cv; rr = np.hypot(du, dv)
    red, blue, white = hexc('b2161b'), hexc('1c3a86'), hexc('dddcd2')
    col = np.where((rr < R * .72)[:, None], white, np.where((rr < R * .9)[:, None], blue, red))
    st = star_sd(du, dv, R * .66) < 0
    col = np.where(st[:, None], red, col)
    a = np.clip(.5 + (R - rr) / np.maximum(ts, 1e-4), 0, 1)
    return col, a


def cn_insignia(u, v, cu, cv, R, ts):
    """PLA star with yellow edge + 八一 + red/yellow side bars (army aviation)"""
    du, dv = u - cu, v - cv
    red, yel = hexc('b8141a'), hexc('e3b21f')
    sd = star_sd(du, dv, R)
    bar = (np.abs(dv) < R * .26) & (np.abs(du) < R * 1.9)
    bar_in = (np.abs(dv) < R * .17) & (np.abs(du) < R * 1.82)
    col = np.where(bar_in[:, None], red, yel)
    a = bar.astype(np.float32)
    col = np.where((sd < 0)[:, None], yel, col); a = np.maximum(a, (sd < 0).astype(np.float32))
    col = np.where((sd < -R * .08)[:, None], red, col)
    t = text_mask(du, dv, '八一', 0, -R * .05, R * .42, .16, ts)
    col = mix(col, np.tile(yel, (len(du), 1)), t * (sd < -R * .08))
    return col, a


def weather(T, base, rough, metal, ext_mask, exhausts=(), oil_band=(1.0, 2.2), dust_y=(.1, -.8), chip_k=1.0, soot_len=3.0):
    """shared weathering: exhaust soot plumes (list of (pos, dir)), oil streaks, rain, dust, AO grime, edge chips"""
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    for (p0, d) in exhausts:
        p0 = np.asarray(p0, np.float32); d = np.asarray(d, np.float32); d = d / np.linalg.norm(d)
        rel = P - p0; along = rel @ d; perp = np.linalg.norm(rel - along[:, None] * d, axis=1)
        k = np.exp(-(perp / (.15 + np.clip(along, 0, 9) * .1)) ** 2) * (along > -.1) * np.exp(-np.clip(along, 0, 99) / soot_len)
        k = np.clip(k * (.7 + .5 * fbm(P, 3, 2, seed=41)), 0, 1) * ext_mask
        base = base * (1 - .8 * k[:, None]); rough = rough + .15 * k
    oil = sstep(.62, .78, fbm(P * np.array([14, 2.2, .35], np.float32), 1, 4, seed=21)) * sstep(oil_band[0], oil_band[1], y) * ext_mask
    base = base * (1 - .4 * oil[:, None]); rough = rough - .2 * oil
    rain = sstep(.6, .75, fbm(P * np.array([9, .9, 9], np.float32), 1, 3, seed=33)) * ext_mask * (np.abs(N[:, 1]) < .6)
    base = mix(base, base * 1.15, rain * .3)
    dust = sstep(dust_y[0], dust_y[1], y) * (.5 + .5 * fbm(P, 1.3, 3, seed=2)) * ext_mask
    base = mix(base, np.tile(hexc('6b6048'), (n, 1)), np.clip(dust * .5, 0, .6)); rough = rough + dust * .15
    cav = np.clip((1 - T.ao) * 1.1, 0, 1)
    base = base * (1 - .5 * cav[:, None]); rough = rough + .15 * cav
    chip = sstep(.45, .75, T.edge * (.5 + .9 * fbm(P, 18, 3, seed=4)) * chip_k) * ext_mask
    base = mix(base, np.tile(hexc('8c8d88'), (n, 1)), chip * .75); metal = np.maximum(metal, chip * .7); rough = mix(rough, np.full(n, .38, np.float32), chip)
    return base, np.clip(rough, .05, 1), np.clip(metal, 0, 1)


def panel_detail(T, ext, ZP, YP=(), XP=(), riv_z=(), yc=.8, w=.0045):
    """height contribution of panel seams + rivet rows"""
    P, N = T.P, T.N
    h = np.zeros(T.n, np.float32)
    lz, _, _ = plane_lines(P, N, 2, ZP, w, T.ts); s = lz
    if YP: ly, _, _ = plane_lines(P, N, 1, YP, w, T.ts); s = s + ly
    if XP: lx, _, _ = plane_lines(P, N, 0, XP, w, T.ts); s = s + lx * (P[:, 1] > yc)
    h -= np.clip(s, 0, 1) * ext * .0012
    if riv_z:
        ang = np.arctan2(P[:, 1] - yc, P[:, 0])
        h += np.clip(rivet_rows(P, N, 2, riv_z, ang, .012, .04, .005, T.ts), 0, 1) * ext * .0006
    return h


def basic_mats(T, base, rough, metal, table, nz):
    for sid_, colr, rg, mt in table:
        m = T.m(sid_)
        if m.any():
            base[m] = colr * (0.88 + .24 * nz[m, None]); rough[m] = rg + .1 * (nz[m] - .5); metal[m] = mt
    return base, rough, metal


STD_TABLE = lambda: [(MDARK, hexc('1f2120'), .45, .5), (MBARE, hexc('7b7f80'), .35, .85), (RUBBER, hexc('111111'), .9, 0), (BLADE, hexc('272a27'), .68, 0),
                     (TBLADE, hexc('272a27'), .62, 0), (EXH, hexc('2a2622'), .55, .7), (INTAKE, hexc('0e0e0e'), .7, .3), (WEAP, hexc('3a3f33'), .55, .2),
                     (WEAPB, hexc('121212'), .6, .4), (CABIN, hexc('222420'), .85, 0), (GLASS, hexc('0a0d0f'), .05, 0), (SENSOR, hexc('2a2c2a'), .4, .2),
                     (LIGHTR, hexc('ff2a20'), .2, 0), (LIGHTG, hexc('30ff60'), .2, 0), (LIGHTW, hexc('ffffff'), .2, 0)]


def blade_marks(T, base, hub, R, tip_col):
    bl = T.m(BLADE)
    if bl.any():
        q = T.P[bl] - np.array(hub, np.float32); rad_ = np.hypot(q[:, 0], q[:, 2]); ii = np.nonzero(bl)[0]
        tip = rad_ > R - .35; base[ii[tip]] = tip_col
    return base


def lights_emit(T, emit):
    for sid_, e in ((LIGHTR, (4, .2, .1)), (LIGHTG, (.2, 4, .6)), (LIGHTW, (4, 4, 4))):
        emit[T.m(sid_)] = e
    return emit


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


def js_col(c):
    """mod_tkwair vertex colours are display-space -> linear"""
    return (np.array(c, np.float32) ** 2.2).astype(np.float32)


def frame_ring(p, K, z, a0, a1, r=.02, n=13, scale=1.01):
    w, h, yc, e = kf(K, z)[:4]
    p.tube([(w * scale * sq(math.cos(a), e), yc + h * scale * sq(math.sin(a), e), z) for a in np.linspace(a0, a1, n)], r, 6, False)
