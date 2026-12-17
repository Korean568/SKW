# games: tkw
# budget: 12000 0.25
# maps: 1k
# ordnance.py — HERO: the four stores of the TKW air segments in one glb, one node each (shared baked material):
#   'missile' = SAM (replaces mod_tkwair.js 'tka_msl': r .2, z -2.6 .. 3.0, 4 tail fins to r .7)   drawn M4.fromDir(p, v)
#   'rocket'  = 80 mm unguided rocket of the enemy heli pods ('tka_rk': r .055, z -.6 .. .62)          drawn M4.fromDir(p, v)
#   'flare'   = decoy flare ball ('tka_fl': r .9, emissive (1, .62, .25), scaled .6 + .6k by the code) drawn M4.trs(p, ..., s)
#   'bomb'    = the strategic free-fall bomb ('tka_bomb': r .45 ogive / boat tail, z -1.9 .. 2.0, 4 fins in X, yellow band)
#               in the bomber bay at BAY [0,-.85,1.6] (bomber frame) and M4.fromDir(p, v) when falling.
# Every item: origin = its centre as today, +Z = nose (flight direction), +Y = up (lugs / top stencils).
# glb layout: root 'ordnance' -> EMPTY '<item>' (laid out side by side along X for the turntable) -> '<item>_mesh'
#   (identity, geometry in the ITEM frame). Renderers use '<item>_mesh' (or the EMPTY with its position zeroed).
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from heli_808 import realism, Asset, trs, span, smooth, lerp, np, PI, fbm, cellhash, sstep, mix, hexc, plane_lines, rivet_rows, \
    rect_outline, text_mask, make_emissive_material, Vector, Matrix

M_BODY, M_NOSE, M_FIN, M_NOZ, M_CONDUIT, R_BODY, R_NOSE, R_FIN, R_NOZ, B_BODY, B_FIN, B_METAL, B_DARK, B_RUB, FLARE, M_CANARD = range(1, 17)
LAY = {'bomb': (0.0, 0, 0), 'missile': (-2.4, 0, 0), 'rocket': (1.7, 0, 0), 'flare': (3.6, 0, 0)}   # turntable layout only


def bomb_r(z):
    """bomb radius along z (same envelope as the code lathe: ogive nose z > 1, cylinder, boat tail z < -1.2)"""
    if z > 1.0: return .45 * math.sqrt(max(0.0, 1 - ((z - 1.0) / 1.0) ** 2)) ** .9
    if z < -1.2: return lerp(.45, .2, (-1.2 - z) / .7)
    return .45


def build_bomb(A):
    b = A.part('bomb', pivot=LAY['bomb'], bevel=.004, seg=1, angle=35, model=False)
    zs = [-1.9, -1.86] + span(-1.8, -1.2, 6) + span(-1.1, .9, 8) + [1.0 + 1.0 * (1 - math.cos(t * PI / 2)) for t in [i / 14 for i in range(1, 15)]]
    zs = sorted(set(round(z, 4) for z in zs if z <= 2.0)); zs[-1] = 1.995
    with b.S(B_BODY, 2.0, nobev=1):
        b.lathe(zs, lambda z: [max(bomb_r(z), .012), max(bomb_r(z), .012), 0, 2], 36, cap=True)
    with b.S(B_DARK, 2.0):
        b.cyl((0, 0, -1.93), (0, 0, -1.89), .17, .2, 28)                       # tail cap (parachute pack lid)
        b.cyl((0, 0, -1.96), (0, 0, -1.93), .1, .15, 28)
    with b.S(B_FIN, 2.0):                                                       # cruciform fins in X (code: i*PI/2 + PI/4)
        for i in range(4):
            with b.xf(trs((0, 0, 0), 0, 0, i * PI / 2 + PI / 4)):
                b.airfoil(((0, .19, -1.12), (0, 0, -.8), (1, 0, 0), .10), ((0, .82, -1.55), (0, 0, -.4), (1, 0, 0), .07), nchord=6)
                b.box(-.012, .78, -1.97, .012, .84, -1.53)                     # fin tip ring segment
    with b.S(B_METAL, 3.0):                                                     # suspension lugs 30 in apart + umbilical
        for z in (.38, -.38):
            b.box(-.035, .44, z - .05, .035, .5, z + .05)
            b.cyl((-.035, .51, z), (.035, .51, z), .03, .03, 10)
        b.box(-.06, .44, -.08, .06, .47, .08)
        b.cyl((0, .455, .0), (0, .48, .0), .03, .03, 10)
    with b.S(B_RUB, 3.0):                                                       # sway-brace pads
        for z in (.7, -.7):
            for s in (1, -1):
                with b.xf(trs((0, 0, z), 0, 0, s * .55)):
                    b.box(-.06, .445, -.04, .06, .455, .04)


def build_missile(A):
    m = A.part('missile', pivot=LAY['missile'], bevel=.003, seg=1, angle=35, model=False)
    zs = [-2.6, -2.55] + span(-2.4, 1.9, 10) + [2.2 + .8 * (1 - math.cos(t * PI / 2)) for t in [i / 12 for i in range(0, 13)]]
    zs = sorted(set(round(z, 4) for z in zs)); zs[-1] = 2.995

    def r(z):
        if z <= 2.2: return .2
        t = (z - 2.2) / .8; return max(.2 * math.sqrt(max(0, 1 - t * t)) ** .75, .01)   # ogive radome, sharper than a sphere
    with m.S(M_BODY, 2.0, nobev=1):
        P, V, F, sk = m.lathe(zs, lambda z: [r(z), r(z), 0, 2], 28, cap=True)
    for f in F:                                                                 # radome = the forward part of the ogive
        if f is not None and f.calc_center_median().z > 2.25: f[m.L_sid] = M_NOSE
    with m.S(M_NOZ, 2.0):
        m.cyl((0, 0, -2.6), (0, 0, -2.74), .16, .13, 24, cap=False)
        for f_ in m.cyl((0, 0, -2.595), (0, 0, -2.735), .14, .115, 24, cap=False):
            if f_: f_.normal_flip()
        m.disc((0, 0, -2.6), (0, 0, 1), .14, 24, .004)
    with m.S(M_FIN, 2.0):                                                       # 4 tail control fins in '+' (code plates)
        for i in range(4):
            with m.xf(trs((0, 0, 0), 0, 0, i * PI / 2)):
                m.airfoil(((0, .19, -1.6), (0, 0, -1.0), (1, 0, 0), .06), ((0, .7, -2.1), (0, 0, -.5), (1, 0, 0), .05), nchord=6)
                m.box(-.022, .17, -2.58, .022, .21, -1.58)                     # actuator fairing root
    with m.S(M_CANARD, 2.0):                                                    # small fixed fore wings
        for i in range(4):
            with m.xf(trs((0, 0, 0), 0, 0, i * PI / 2)):
                m.airfoil(((0, .19, 1.62), (0, 0, -.32), (1, 0, 0), .06), ((0, .33, 1.38), (0, 0, -.12), (1, 0, 0), .05), nchord=5)
    with m.S(M_CONDUIT, 2.5):                                                   # wiring raceway between the fins (45 deg)
        with m.xf(trs((0, 0, 0), 0, 0, PI / 4)):
            m.box(-.03, .19, -1.5, .03, .225, 1.55)
            m.box(-.04, .19, -1.58, .04, .215, -1.5)


def build_rocket(A):
    k = A.part('rocket', pivot=LAY['rocket'], bevel=.0012, seg=1, angle=35, model=False)
    zs = [-.6, -.58] + span(-.5, .4, 5) + [.45, .5, .55, .58, .6, .615]
    zs = sorted(set(round(z, 4) for z in zs))

    def r(z):
        if z <= .45: return .055 if z > -.56 else .05
        t = (z - .45) / .17; return max(.055 * (1 - t) ** .7, .004)
    with k.S(R_BODY, 3.0, nobev=1):
        P, V, F, sk = k.lathe(zs, lambda z: [r(z), r(z), 0, 2], 18, cap=True)
    for f in F:
        if f is not None and f.calc_center_median().z > .44: f[k.L_sid] = R_NOSE
    with k.S(R_NOZ, 3.0):
        k.cyl((0, 0, -.6), (0, 0, -.635), .045, .038, 16)
    with k.S(R_FIN, 3.0):                                                       # 8 spring-out fins (S-8 style), canted
        for i in range(8):
            with k.xf(trs((0, 0, 0), 0, 0, i * PI / 4 + .1)):
                k.box(-.002, .05, -.6, .002, .13, -.48)
        k.cyl((0, 0, -.47), (0, 0, -.44), .058, .058, 18)                        # fin hinge ring


def build_flare(A):
    f = A.part('flare', pivot=LAY['flare'], bevel=0, seg=1, angle=60, model=False)
    with f.S(FLARE, .05, nobev=1):
        f.ball((0, 0, 0), .9, 12)


def build(A):
    build_bomb(A); build_missile(A); build_rocket(A); build_flare(A)
    A.plain[FLARE] = make_emissive_material('flare', color=(1.0, .62, .25), strength=12.0)
    for nm, p in LAY.items(): A.anchor(nm + '_at', p)                           # where each item sits in the turntable layout
    A.anchor('missile_motor', (LAY['missile'][0], 0, -2.74)); A.anchor('rocket_motor', (LAY['rocket'][0], 0, -.635))


def paint(T):
    P = T.P.copy(); N = T.N; n = T.n
    for nm, sids in (('bomb', (B_BODY, B_FIN, B_METAL, B_DARK, B_RUB)), ('missile', (M_BODY, M_NOSE, M_FIN, M_NOZ, M_CONDUIT, M_CANARD)),
                     ('rocket', (R_BODY, R_NOSE, R_FIN, R_NOZ)), ('flare', (FLARE,))):
        sel = T.m(*sids); P[sel] -= np.array(LAY[nm], np.float32)                   # item-local coordinates
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ang = np.arctan2(y, x)
    nz = fbm(P, 3.0, 4); nz2 = fbm(P, 11, 3, seed=5)
    base = np.full((n, 3), .2, np.float32); rough = .55 + .15 * nz; metal = np.zeros(n, np.float32); h = np.zeros(n, np.float32)
    white = hexc('d8d8cf'); yellow = hexc('d6a417'); steel = hexc('8a8d90'); dark = hexc('202326')

    # ── bomb (olive drab B83-like) ──
    olive = hexc('4b5040'); bb = T.m(B_BODY)
    base[bb] = olive * (0.9 + 0.2 * nz[bb, None])
    nose = bb & (z > 1.62); base[nose] = hexc('3a3d34') * (0.9 + 0.2 * nz[nose, None]); rough[nose] = .7
    band = bb & (((z > 1.3) & (z < 1.42)) | ((z > -.95) & (z < -.87)))
    base[band] = yellow * (0.92 + 0.15 * nz[band, None])
    cz, _, _ = plane_lines(P, N, 2, [-1.6, -1.2, -.6, .55, 1.0, 1.62], .004, T.ts); h -= cz * .0012 * bb
    au, av = z, ang * .45
    for z0, z1, a0 in ((-.45, .2, 2.4), (.1, .55, -.8)):
        oc, _ = rect_outline(au, av, z0, z1, a0 * .45 - .1, a0 * .45 + .1, .004, T.ts, .02); h -= oc * .0012 * bb
        for cu in (z0 + .03, z1 - .03):
            for cv in (a0 * .45 - .07, a0 * .45 + .07):
                rr = np.hypot(au - cu, av - cv); h += np.clip(1 - (rr / .007) ** 2, 0, 1) * .0006 * bb
    h += rivet_rows(P, N, 2, [-1.6, -1.2, -.6, .55, 1.0], ang * .45, .012, .035, .0045, T.ts) * .0005 * bb
    side = bb & (x > .25); sideR = bb & (x < -.25)
    txt = text_mask(-z, y, 'NX-7 MOD 0', -.15, .12, .07, ts=T.ts) * side + text_mask(-z, y, 'LOT 0471', -.15, .01, .05, ts=T.ts) * side
    txt += text_mask(z, y, 'NX-7 MOD 0', .15, .12, .07, ts=T.ts) * sideR
    base = mix(base, white, np.clip(txt, 0, 1) * .92)
    fin = T.m(B_FIN); base[fin] = olive * (0.85 + 0.25 * nz[fin, None]); rough[fin] = .5
    met = T.m(B_METAL); base[met] = steel * (0.7 + 0.3 * nz[met, None]); metal[met] = .9; rough[met] = .35
    dk = T.m(B_DARK); base[dk] = dark; rough[dk] = .6
    rb = T.m(B_RUB); base[rb] = hexc('141414'); rough[rb] = .85

    # ── SAM (white / light grey, grey radome, black / red bands, stencils) ──
    mb = T.m(M_BODY, M_CONDUIT, M_CANARD)
    base[mb] = hexc('c9cbc4') * (0.93 + 0.12 * nz[mb, None]); rough[mb] = .42 + .1 * nz[mb]
    rd = T.m(M_NOSE); base[rd] = hexc('8d8e86') * (0.92 + 0.12 * nz[rd, None]); rough[rd] = .62
    mf = T.m(M_FIN); base[mf] = hexc('bfc1ba') * (0.92 + .12 * nz[mf, None]); rough[mf] = .45
    mbs = T.m(M_BODY, M_CONDUIT)
    for z0, z1, c in ((1.55, 1.72, '2b2b2b'), (.25, .4, 'b8201c'), (-1.05, -.95, '2b2b2b')):
        sel = mbs & (z > z0) & (z < z1); base[sel] = hexc(c) * (0.92 + .12 * nz[sel, None])
    cz, _, _ = plane_lines(P, N, 2, [-2.3, -1.6, -.4, .9, 1.9, 2.2], .004, T.ts); h -= cz * .0011 * T.m(M_BODY, M_NOSE)
    h += rivet_rows(P, N, 2, [-1.6, -.4, .9, 1.9], ang * .2, .01, .03, .0035, T.ts) * .0004 * mbs
    for s in (1, -1):
        sel = T.m(M_BODY) & (np.sign(x) == s) & (np.abs(x) > .12)
        u = -z if s > 0 else z
        t = text_mask(u, y, 'FT-7A', 0, .02, .08, ts=T.ts) + text_mask(u, y, '6129', s * -.9, .02, .06, ts=T.ts)
        base = mix(base, hexc('1d1f22'), np.clip(t, 0, 1) * sel * .9)
    noz = T.m(M_NOZ); base[noz] = hexc('2c2724') * (0.8 + .3 * nz2[noz, None]); rough[noz] = .55; metal[noz] = .6
    soot = sstep(-2.0, -2.6, z) * T.m(M_BODY, M_FIN) * (.6 + .4 * nz2); base = base * (1 - .45 * soot[:, None])

    # ── rocket (olive body, red-brown warhead, bare nozzle) ──
    rbd = T.m(R_BODY); base[rbd] = hexc('59604a') * (0.9 + .2 * nz[rbd, None]); rough[rbd] = .55
    rn = T.m(R_NOSE); base[rn] = hexc('6f2a1c') * (0.9 + .2 * nz[rn, None]); rough[rn] = .5
    sel = rbd & (z > .3) & (z < .36); base[sel] = yellow
    sel = rbd & (z > -.2) & (z < .2) & (x > .02); base = mix(base, hexc('1a1a18'), text_mask(-z, y, 'C-8KO', 0, 0, .022, ts=T.ts) * sel * .9)
    rf = T.m(R_FIN); base[rf] = hexc('3d4135'); rough[rf] = .45; metal[rf] = .3
    rz = T.m(R_NOZ); base[rz] = hexc('3a3634'); rough[rz] = .4; metal[rz] = .8

    # ── flare (plain emissive material; the bake only fills the texels) ──
    fl = T.m(FLARE); base[fl] = hexc('ffd08a')

    # ── shared wear: edge chips to bare metal, AO grime, handling scuffs ──
    items = T.m(B_BODY, B_FIN, M_BODY, M_NOSE, M_FIN, M_CANARD, M_CONDUIT, R_BODY, R_NOSE, R_FIN)
    chip = sstep(.35, .7, T.edge * (0.6 + 0.8 * fbm(P, 22, 3))) * items
    base = mix(base, steel * .8, chip * .7); metal = np.maximum(metal, chip * .6); rough = mix(rough, .4 * np.ones_like(rough), chip)
    scuff = sstep(.62, .75, fbm(P, 9, 4)) * bb * sstep(.25, .45, y); base = mix(base, base * 1.25 + .02, scuff * .5)
    grime = (1 - T.ao) * .8 + sstep(.55, .8, fbm(P * np.array([1, 1, .25], np.float32), 6, 4)) * .2
    grime = np.clip(grime, 0, 1) * (~fl)
    base = base * (1 - .5 * grime)[:, None]; rough = np.clip(rough + .18 * grime, 0, 1)
    base, rough, metal, h = realism(T, base, rough, metal, h, items.astype(np.float32), chip_k=1.0, bleach=.04, streak=.35, scratch=1.3, smudge=.6)
    T.base, T.rough, T.metal, T.height = base, np.clip(rough, .04, 1), np.clip(metal, 0, 1), h


from heli_808 import cu_shot as AK_cu

if __name__ == '__main__':
    A = Asset('ordnance', ao_dist=.35, ao_samples=16, tt_spp=12)
    A.ao_keep = set()                                                  # exterior: AO lives in baseColor cavity grime + GTAO (WebP bytes)
    A.run(build, paint, extra_shots=AK_cu((1.4, 0.7, 1.6), (0, 0, 0.3), 40))
