# tka_bomb.py — the strategic bomb dropped in the TKW nuke segment (B83-like free-fall weapon).
# Replaces mod_tkwair.js buildNuke() mesh 'tka_bomb' (lathe r .45, z -1.9..2.0, 4 fins, yellow band).
# Game frame: origin = bomb centre (as today: drawn at BM*trs(BAY) in the bay, fromDir(p, v) when falling), +Z nose.
# Run: PYTHONPATH=<pydeps312> blender -b --python-use-system-env --python tka_bomb.py
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_air import *

BODY, BAND, FIN, METAL, DARK, RUB = 1, 2, 3, 4, 5, 6


def prof(z):
    """radius along z: ogive nose, cylinder, boat-tail (same envelope as today's lathe)"""
    if z > 1.0: return .45 * math.sqrt(max(0.0, 1 - ((z - 1.0) / 1.0) ** 2)) ** .9
    if z < -1.2: return lerp(.45, .2, (-1.2 - z) / .7)
    return .45


def build(A):
    b = A.part('tka_bomb_body', bevel=0.004, seg=2)
    zs = [-1.9, -1.85] + span(-1.8, -1.2, 6)[0:] + span(-1.15, 0.95, 10) + [1.0 + 1.0 * (1 - math.cos(t * PI / 2)) for t in [i / 14 for i in range(1, 15)]]
    zs = sorted(set(round(z, 4) for z in zs if z <= 2.0))
    zs[-1] = 1.995
    with b.S(BODY, 2.0):
        b.lathe(zs, lambda z: [max(prof(z), .012), max(prof(z), .012), 0, 2], 40, cap=True)
    with b.S(DARK, 2.0):
        b.cyl((0, 0, -1.93), (0, 0, -1.89), .17, .2, 32)              # tail cap (parachute pack lid)
        b.cyl((0, 0, -1.96), (0, 0, -1.93), .1, .15, 32)
    # cruciform fins (x pattern), with a thin trailing edge and root fairing
    with b.S(FIN, 2.0):
        for i in range(4):
            with b.xf(trs((0, 0, 0), 0, 0, i * PI / 2 + PI / 4)):
                b.airfoil(((0, .19, -1.12), (0, 0, -.8), (1, 0, 0), .10), ((0, .82, -1.55), (0, 0, -.4), (1, 0, 0), .07), nchord=8)
                b.box(-.012, .78, -1.97, .012, .84, -1.53)           # fin tip cap
    # suspension lugs (two, 30 in apart like NATO stores), sway-brace pads, arming wells, umbilical
    with b.S(METAL, 3.0):
        for z in (.38, -.38):
            b.box(-.035, .44, z - .05, .035, .5, z + .05)
            b.cyl((-.035, .51, z), (.035, .51, z), .03, .03, 12)
        b.box(-.06, .44, -.08, .06, .47, .08)                         # umbilical connector
        b.cyl((0, .455, .0), (0, .48, .0), .03, .03, 12)
    with b.S(RUB, 3.0):
        for z in (.7, -.7):
            for s in (1, -1):
                with b.xf(trs((0, 0, z), 0, 0, s * .55)):
                    b.box(-.06, .445, -.04, .06, .455, .04)
    A.anchor('lug_fwd', (0, .51, .38)); A.anchor('lug_aft', (0, .51, -.38))
    A.anchor('nose', (0, 0, 2.0), d=(0, 0, 1)); A.anchor('tail', (0, 0, -1.96), d=(0, 0, -1))


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]
    ang = np.arctan2(y, x); n = fbm(P, 3.0, 4)
    olive = hexc('4b5040'); white = hexc('d8d8cf'); yellow = hexc('d6a417'); dark = hexc('202326'); steel = hexc('8a8d90')
    base = np.tile(olive, (T.n, 1)); base = base * (0.9 + 0.2 * n[:, None])
    rough = 0.55 + 0.15 * n; metal = np.zeros(T.n, np.float32); h = np.zeros(T.n, np.float32)
    body = T.m(BODY)
    # nose cap: slightly darker, matte composite
    nose = body & (z > 1.62); base[nose] = hexc('3a3d34') * (0.9 + 0.2 * n[nose, None]); rough[nose] = .7
    # yellow live-munition bands
    band = body & (((z > 1.3) & (z < 1.42)) | ((z > -0.95) & (z < -0.87)))
    base[band] = yellow * (0.92 + 0.15 * n[band, None])
    # panel lines (station rings) + longitudinal access panel
    cz, _, _ = plane_lines(P, N, 2, [-1.6, -1.2, -.6, .55, 1.0, 1.62], .004, T.ts)
    h -= cz * .0012 * body
    acc_u, acc_v = z, ang * .45
    for z0, z1, a0 in ((-.45, .2, 2.4), (.1, .55, -.8)):
        oc, sd = rect_outline(acc_u, acc_v, z0, z1, a0 * .45 - .1, a0 * .45 + .1, .004, T.ts, .02)
        h -= oc * .0012 * body
        for cu in (z0 + .03, z1 - .03):
            for cv in (a0 * .45 - .07, a0 * .45 + .07):
                rr = np.hypot(acc_u - cu, acc_v - cv); h += np.clip(1 - (rr / .007) ** 2, 0, 1) * .0006 * body
    rv = rivet_rows(P, N, 2, [-1.6, -1.2, -.6, .55, 1.0], ang * .45, .012, .035, .0045, T.ts)
    h += rv * .0005 * body
    # stencils (white) on the left side: serial + caution, upper surface: NO STEP / lifting points
    u, v = z, y
    side = body & (x > .25)
    # viewed from +X (port) the nose (+Z) is to the LEFT, so text u = -z there; on the starboard side u = +z
    txt = text_mask(-u, v, 'B83-1 MOD 0', -.15, .12, .07, ts=T.ts) * side
    txt += text_mask(-u, v, 'LOT 0471', -.15, .01, .05, ts=T.ts) * side
    txt += text_mask(u, v, 'B83-1 MOD 0', .15, .12, .07, ts=T.ts) * (body & (x < -.25))
    top = body & (y > .3)
    txt += text_mask(u, -x, 'HOIST', .38, .0, .035, ts=T.ts) * top * 0
    txt = np.clip(txt, 0, 1)
    base = mix(base, white, txt * .92)
    # fins / metal parts
    fin = T.m(FIN); base[fin] = olive * (0.85 + 0.25 * n[fin, None]); rough[fin] = .5
    met = T.m(METAL); base[met] = steel * (0.7 + 0.3 * n[met, None]); metal[met] = .9; rough[met] = .35
    dk = T.m(DARK); base[dk] = dark; rough[dk] = .6
    rb = T.m(RUB); base[rb] = hexc('141414'); rough[rb] = .85
    # wear: edge chipping to primer/metal, handling scuffs around lugs, AO grime
    chip = sstep(.35, .7, T.edge * (0.6 + 0.8 * fbm(P, 22, 3)))
    base = mix(base, steel * .8, chip * .7); metal = np.maximum(metal, chip * .6); rough = mix(rough, .4 * np.ones_like(rough), chip)
    scuff = sstep(.62, .75, fbm(P, 9, 4)) * body * sstep(.25, .45, y)
    base = mix(base, base * 1.25 + .02, scuff * .5)
    grime = (1 - T.ao) * 0.8 + sstep(.55, .8, fbm(P * [1, 1, .25], 6, 4)) * .25
    base = base * (1 - .55 * np.clip(grime, 0, 1))[:, None]; rough = np.clip(rough + .2 * grime, 0, 1)
    T.base, T.rough, T.metal, T.height = base, rough, metal, h


if __name__ == '__main__':
    A = Asset('tka_bomb', res=1024, ao_dist=.3, replaces="mod_tkwair.js buildNuke(): mk('tka_bomb') (l.348-351)",
              notes='origin = bomb centre, +Z nose (game frame). In bay at bomber BAY [0,-.85,1.6]; falling: M4.fromDir(p, v). Lugs at +Y (top).',
              legacy={'tka_bomb': 'tka_bomb_body'})
    A.run(build, paint, dict(cam_pos=(3.2, 1.3, 3.6), target=(0, 0, .05), fov=38, ground=-.6))
