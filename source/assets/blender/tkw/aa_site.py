# games: tkw
# budget: 32000 0.62
# maps: 1k
# aa_site.py — HERO: dug-in quad 14.5 mm anti-aircraft gun position (ZPU-4-class towed mount, fictional PLA/KPA site) of the
# TKW nuke run (13 sites around the Chinese base, seen from the bomber chase cam and in the heli valley).
# Replaces mod_tkwair.js 'tka_aa' (box base 4.4 x .7 x 5.2 + box turret + 4 barrels + 10 sandbag blocks on r 4.2, l.363-367),
# drawn today as M4.trs(t.p, yaw-to-player): origin = ground centre of the pit, +Z = aim direction at rest, +Y up.
# Real ZPU-4 (reference): travel length 4.53 m, width 1.72 m, height 2.13 m, KPV barrel 1.35 m, 4 guns in two vertical pairs
# with the gunner seated between them, 4 outrigger jacks in firing position, wheels lifted; elevation -10..+90 deg.
# glb layout: root 'aa_site' -> 'body' (sandbag ring, carriage, jacks, ammo crates, brass) · EMPTY 'turret' at PIV_T
#   (yaws about +Y) -> 'turret_mesh' + EMPTY 'barrels' (child of turret, trunnion PIV_B, pitches about +X) -> 'barrels_mesh'.
#   Rest pose = elevation REST_EL (.16 rad, as the code draws it) modelled into barrels_mesh: to elevate to e rotate the
#   'barrels' EMPTY about +X by -(e - REST_EL). pt_turret / pt_trunnion = the two pivots, pt_mz0..3 = muzzles (rest pose),
#   pt_eye = gunner eye, pt_ammo = crate stack (for hit sparks / fire).
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from heli_808 import realism, Asset, trs, span, smooth, lerp, np, PI, fbm, cellhash, sstep, mix, hexc, plane_lines, rivet_rows, \
    rect_outline, text_mask, weather, Vector, Matrix

PAINT, GUNM, BARE, RUBBER, BAG, WOOD, CRATE, BRASS, CANVAS, DARK, JACKET, LENS, EARTH = range(1, 14)
PIV_T, PIV_B, REST_EL = (0, .74, 0), (0, 1.32, .32), .16     # turret yaw pivot (turntable top), trunnion, rest elevation
RING_R, BAG_L, BAG_W, BAG_H, LAYERS = 4.2, .6, .42, .17, 5    # code ring r 4.2, wall .85 m (code .9); 60x40 cm filled bags
GAP = .55                                                     # rear entrance half-angle-ish (rad) at -Z
GUNS = [(.47, .13), (.47, -.13), (-.47, .13), (-.47, -.13)]   # (x, y) of the 4 guns in the barrels frame (2 vertical pairs)
MZ_Z = 2.78                                                   # muzzle z in the barrels frame (KPV 1.35 m barrel + receiver)


def bpt(p):
    """barrels-local point -> asset frame in the rest pose"""
    x, y, z = p; c, s = math.cos(-REST_EL), math.sin(-REST_EL)
    return (PIV_B[0] + x, PIV_B[1] + y * c - z * s, PIV_B[2] + y * s + z * c)


def sandbag(b, c, yaw, L=BAG_L, W=BAG_W, H=BAG_H, seed=0):
    """filled sandbag: flattened pillow, folded/tied ends, flat bottom (4 rings x 6: ~44 tris; shape detail in the normal map)"""
    rnd = lambda k: ((math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1.0)
    L = L * (.94 + .1 * rnd(1)); W = W * (.93 + .12 * rnd(2)); H = H * (.9 + .18 * rnd(3))
    P = []
    for t in (-1, -.74, .74, 1):
        s = 1.0 if abs(t) < 1 else .58; hs = 1.0 if abs(t) < 1 else .5
        ring = []
        for j in range(6):
            a = j / 6 * 2 * PI + PI / 6
            ca, sa = math.cos(a), math.sin(a)
            x = math.copysign(abs(ca) ** .5, ca) * W / 2 * s
            y = (math.copysign(abs(sa) ** .8, sa) * .5 + .5) * H * hs + (1 - hs) * H * .25
            ring.append((x, y, t * L / 2))
        P.append(ring)
    M = trs(c, yaw, 0, (rnd(4) - .5) * .06)
    with b.xf(M):
        b.grid(P, wrap=True, cap=True)


def build(A):
    b = A.part('body', bevel=.006, seg=1, angle=36)
    # ── sandbag ring: running bond, battered inward, rear entrance gap ──
    k = 0
    with b.S(BAG, .55, nobev=1):
        for layer in range(LAYERS):
            r = RING_R - layer * .045
            n = int(2 * PI * r / (BAG_L * .97))
            for i in range(n):
                a = (i + (layer % 2) * .5) / n * 2 * PI
                if abs(((a - PI / 2) % (2 * PI)) - PI) < GAP * (1 - layer * .03): continue   # rear gap centred on -Z (a = -PI/2)
                if layer == LAYERS - 1 and ((i * 7) % 11) == 3: continue                        # a few top bags missing
                k += 1
                c = (math.cos(a) * r, layer * BAG_H * .86 - .01, math.sin(a) * r)
                sandbag(b, c, -a, seed=k)
    with b.S(EARTH, .3, nobev=1):                                       # trodden earth floor disc (slightly sunk pit)
        P = [[(math.cos(j / 40 * 2 * PI) * rr, yy, math.sin(j / 40 * 2 * PI) * rr) for j in range(40)] for rr, yy in ((3.75, .03), (2.6, .015), (.05, .0))]
        b.grid(P[::-1], wrap=True)
    # ── lower carriage: chassis, 4 outriggers + screw jacks, raised wheels, tow bar ──
    with b.S(PAINT, 1.0):
        b.box(-.34, .38, -1.55, .34, .58, 1.55)                         # chassis beam
        b.box(-.52, .5, -.62, .52, .66, .62)                            # turntable base plate
        for sx in (1, -1):
            for sz in (1, -1):
                a = math.atan2(sz, sx); ca, sa = math.cos(a), math.sin(a)
                with b.xf(trs((sx * .3, .44, sz * .55), PI / 2 - a)):
                    b.box(-.09, -.07, 0, .09, .1, 1.55)                 # outrigger leg (box section)
                    b.box(-.11, .1, .2, .11, .12, 1.3)                  # top flange
                    for zz in (.35, .75, 1.15): b.box(-.095, -.075, zz - .012, .095, .105, zz + .012)   # stiffener ribs
        b.box(-.12, .32, 1.55, .12, .46, 2.25)                          # tow bar (folded down)
        for sx in (1, -1):                                              # wheel axle arms + mudguards
            for sz in (1, -1):
                b.box(sx * .34 if sx > 0 else -.86, .42, sz * 1.15 - .07, .86 if sx > 0 else -.34, .52, sz * 1.15 + .07)
                P = [(sz * 1.15 + .52 * math.cos(t), .5 + .52 * math.sin(t)) for t in np.linspace(.2, PI - .2, 7)]
                for (z0, y0), (z1, y1) in zip(P[:-1], P[1:]):
                    b.box(min(sx * .84, sx * 1.16), min(y0, y1), min(z0, z1), max(sx * .84, sx * 1.16), max(y0, y1) + .025, max(z0, z1) + .001)
    with b.S(GUNM, 1.2):
        b.cyl((-.08, .1, 2.25), (.08, .1, 2.25), .07, .07, 12)          # tow eye
        b.cyl((0, .3, 2.25), (0, .1, 2.25), .03, .03, 8)
    with b.S(BARE, 1.5):
        for sx in (1, -1):
            for sz in (1, -1):
                a = math.atan2(sz, sx); p = (sx * .3 + math.cos(a) * 1.45, sz * .55 + math.sin(a) * 1.45)
                b.cyl((p[0], .62, p[1]), (p[0], .08, p[1]), .045, .045, 12)          # jack screw
    with b.S(PAINT, 1.2):
        for sx in (1, -1):
            for sz in (1, -1):
                a = math.atan2(sz, sx); p = (sx * .3 + math.cos(a) * 1.45, sz * .55 + math.sin(a) * 1.45)
                b.cyl((p[0], .6, p[1]), (p[0], .36, p[1]), .07, .07, 14)             # jack housing
                b.cyl((p[0], .66, p[1]), (p[0], .6, p[1]), .1, .1, 14)               # crank cap
                b.cyl((p[0], .1, p[1]), (p[0], .02, p[1]), .2, .24, 18)              # foot pad
                b.box(p[0] - .012, .66, p[1] - .12, p[0] + .012, .69, p[1] + .12)    # crank handle
    for sx in (1, -1):
        for sz in (1, -1):
            x = sx * 1.0; zc = sz * 1.15
            with b.S(RUBBER, 1.0):
                b.cyl((x - .12, .5, zc), (x + .12, .5, zc), .44, .44, 26)
            with b.S(PAINT, 1.2):
                xo = x + sx * .12
                b.cyl((xo, .5, zc), (xo + sx * .03, .5, zc), .26, .24, 18)
                b.cyl((xo + sx * .03, .5, zc), (xo + sx * .08, .5, zc), .09, .07, 12)
    # ── ammo crates, cans, spare barrel case, spent brass (inside the ring, rear left) ──
    with b.S(WOOD, .9):
        for (cx, cz, cy, yw) in ((2.1, -2.3, 0, .55), (2.55, -1.75, 0, .7), (2.3, -2.05, .34, .6), (-2.6, -1.9, 0, -.6)):
            with b.xf(trs((cx, cy, cz), yw)):
                b.box(-.42, 0, -.24, .42, .33, .24)
                for xx in (-.3, .3): b.box(xx - .04, .02, -.255, xx + .04, .31, .255)            # end battens
                b.box(-.44, .14, -.06, -.42, .2, .06); b.box(.42, .14, -.06, .44, .2, .06)        # rope handle blocks
    with b.S(CRATE, 1.3):
        for i, (cx, cz) in enumerate(((1.4, -2.9), (1.75, -2.75), (1.05, -3.0), (-1.9, -2.6), (-1.55, -2.85))):
            with b.xf(trs((cx, 0, cz), .45 + i * .2)):
                b.box(-.09, 0, -.17, .09, .29, .17)                     # 14.5 mm ammo can
                b.box(-.095, .29, -.15, .095, .31, .15)                 # lid
                b.box(-.02, .31, -.08, .02, .335, .08)                  # handle
    with b.S(PAINT, .9):
        with b.xf(trs((-2.9, 0, .6), 1.25)):
            b.box(-.16, 0, -1.2, .16, .2, 1.2)                          # spare barrel case
            for zz in (-.9, 0, .9): b.box(-.165, .03, zz - .03, .165, .205, zz + .03)
    with b.S(BRASS, 1.0, nobev=1):
        for i in range(26):                                             # spent 14.5 mm cases around the mount
            rr = 1.0 + 1.1 * ((i * .618) % 1.0); a = i * 2.39996 + .3
            x, z = math.cos(a) * rr, math.sin(a) * rr * .9 + .3
            d = (math.cos(a * 3.1), 0, math.sin(a * 3.1))
            b.cyl((x, .022, z), (x + d[0] * .114, .022, z + d[2] * .114), .016, .013, 7)
    # ── turret (upper carriage): turntable, side frames, seat, handwheels, sight ──
    T = A.part('turret', pivot=PIV_T, bevel=.005, seg=1, angle=36, model=True, displace=False)
    with T.S(PAINT, 1.4):
        T.cyl((0, .66, 0), (0, .74, 0), .5, .5, 36)                     # turntable ring
        T.cyl((0, .74, 0), (0, .82, 0), .44, .42, 36)
        T.box(-.36, .8, -.55, .36, .9, .62)                             # upper carriage deck
        for sx in (1, -1):                                              # side frames up to the trunnions
            x0, x1 = sorted((sx * .2, sx * .26))
            T.poly_prism([(-.4, .88), (.56, .88), (.48, 1.2), (.4, 1.42), (.22, 1.44), (-.1, 1.12)], x0, x1, axis='x')
            T.cyl((sx * .2, PIV_B[1], PIV_B[2]), (sx * .3, PIV_B[1], PIV_B[2]), .07, .07, 16)   # trunnion bosses
        T.box(-.2, 1.02, -.08, .2, 1.08, .3)                            # cross member
        T.box(-.04, .88, -1.25, .04, .95, -.5)                          # seat arm
        T.box(-.22, .95, -1.05, .22, 1.0, -.72)                         # seat pan frame
        T.box(-.2, 1.0, -1.12, .2, 1.42, -1.07)                         # backrest frame
        T.box(-.25, .55, .5, .25, .6, .7)                               # foot rest bar
        for sx in (1, -1): T.cyl((sx * .22, .9, .62), (sx * .22, .56, .62), .025, .025, 8)
    with T.S(CANVAS, 1.4):
        T.box(-.2, 1.0, -1.02, .2, 1.06, -.74)                          # seat cushion
        T.box(-.18, 1.1, -1.07, .18, 1.38, -1.03)                       # back cushion
    with T.S(GUNM, 1.6):
        T.cyl((.27, 1.05, -.2), (.33, 1.05, -.2), .16, .16, 20)         # elevation handwheel (left)
        T.cyl((-.27, .98, -.35), (-.33, .98, -.35), .16, .16, 20)       # traverse handwheel (right)
        for sx, yy, zz in ((1, 1.05, -.2), (-1, .98, -.35)):
            T.cyl((sx * .33, yy + .12, zz), (sx * .43, yy + .12, zz), .02, .02, 8)       # crank knobs
            T.cyl((sx * .2, yy, zz), (sx * .27, yy, zz), .03, .03, 10)
        T.box(-.025, 1.42, -.25, .025, 1.82, -.2)                       # sight post
        T.box(-.07, 1.82, -.3, .07, 1.9, -.12)                          # reflector sight body
    with T.S(LENS, 2.0):
        T.box(-.06, 1.9, -.24, .06, 1.98, -.235)                        # sight glass
    # ── barrels (cradle + 4 guns, rest elevation modelled) ──
    Bp = A.part('barrels', pivot=PIV_B, bevel=.004, seg=1, angle=36, model=False, parent='turret', displace=False)
    Bp.pivot = Vector(PIV_B) - Vector(PIV_T)
    Bp.Minv = Matrix.Identity(4)
    with Bp.xf(Matrix.Rotation(-REST_EL, 4, 'X')):
        with Bp.S(PAINT, 1.3):
            Bp.box(-.62, -.3, -.5, .62, -.22, .55)                      # cradle bed
            for sx in (1, -1):
                Bp.box(min(sx * .3, sx * .62), -.3, -.5, max(sx * .3, sx * .62), .3, -.44)          # rear cradle frame
                Bp.box(min(sx * .3, sx * .62), -.3, .42, max(sx * .3, sx * .62), .3, .5)            # front cradle frame
            Bp.cyl((-.22, 0, 0), (.22, 0, 0), .06, .06, 16)             # trunnion axle
            P = [(.0 + .5 * math.cos(t), -.12 - .5 * math.sin(t)) for t in np.linspace(.15, 1.1, 8)]   # elevation arc sector
            Bp.poly_prism([(z, y) for z, y in P] + [(.05, -.15)], -.025, .025, axis='x')
        for i, (gx, gy) in enumerate(GUNS):
            with Bp.S(GUNM, 1.8):
                Bp.box(gx - .065, gy - .085, -.62, gx + .065, gy + .085, .42)                        # KPV receiver
                Bp.box(gx - .06, gy + .085, -.5, gx + .06, gy + .11, .3)                             # top cover
                Bp.box(gx - .03, gy - .03, -.7, gx + .03, gy + .03, -.62)                            # buffer
                Bp.cyl((gx, gy, -.7), (gx, gy, -.76), .035, .03, 12)
                Bp.cyl((gx, gy, 1.48), (gx, gy, MZ_Z - .2), .026, .024, 16)                          # barrel
                Bp.cyl((gx, gy, MZ_Z - .2), (gx, gy, MZ_Z), .034, .042, 16)                          # conical flash hider
                Bp.cyl((gx, gy, .9), (gx, gy, .96), .058, .058, 16)                                  # barrel clamp
                Bp.box(gx - .015, gy + .05, .88, gx + .015, gy + .14, .98)                           # carrying handle post
                Bp.box(gx - .015, gy + .13, .7, gx + .015, gy + .15, 1.16)
            with Bp.S(JACKET, 1.8):
                Bp.cyl((gx, gy, .42), (gx, gy, 1.48), .048, .045, 18)                                # perforated barrel jacket
            with Bp.S(BARE, 1.8):
                sx = 1 if gx > 0 else -1
                Bp.box(min(gx + sx * .065, gx + sx * .08), gy + .02, -.25, max(gx + sx * .065, gx + sx * .08), gy + .05, -.12)  # charging handle
        with Bp.S(PAINT, 1.4):
            for sx in (1, -1):                                          # ammo boxes on the outer side of each pair
                Bp.box(min(sx * .56, sx * .82), -.28, -.35, max(sx * .56, sx * .82), .22, .3)
                Bp.box(min(sx * .55, sx * .83), .22, -.33, max(sx * .55, sx * .83), .25, .28)
                Bp.box(min(sx * .68, sx * .7), .25, -.1, max(sx * .68, sx * .7), .3, .08)
        with Bp.S(DARK, 1.2):
            for (gx, gy) in GUNS:                                       # feed trays / belts from the boxes
                sx = 1 if gx > 0 else -1
                Bp.box(min(gx + sx * .06, sx * .56), gy - .03, -.18, max(gx + sx * .06, sx * .56), gy + .03, .02)
            for sx in (1, -1): Bp.box(min(sx * .3, sx * .62), -.36, -.2, max(sx * .3, sx * .62), -.3, .1)   # link chutes
    A.anchor('turret', PIV_T); A.anchor('trunnion', PIV_B)
    for i, (gx, gy) in enumerate(GUNS):
        A.anchor('mz%d' % i, tuple(round(v, 4) for v in bpt((gx, gy, MZ_Z))))
    A.anchor('eye', (0, 1.72, -.72)); A.anchor('ammo', (2.3, .5, -2.05))


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, 5, 3, seed=3)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); h = np.zeros(n, np.float32)
    pnt = T.m(PAINT)
    ol = hexc('4d5536') * (1 + (fbm(P, .9, 3, seed=8) - .5)[:, None] * .22)               # PLA olive, faded unevenly
    patch = sstep(.62, .66, cellhash(P + .3, .55, 5)) * pnt                               # repainted patches (fresher, darker)
    ol = mix(ol, hexc('424b2f'), patch * .7)
    base[pnt] = ol[pnt]; rough[pnt] = .58 + .14 * nz[pnt]
    tab = [(GUNM, hexc('2a2b28'), .42, .65), (BARE, hexc('9a9c98'), .22, 1.0), (RUBBER, hexc('161616'), .88, 0), (WOOD, hexc('6b6345'), .78, 0),
           (CRATE, hexc('4a5135'), .5, 0), (BRASS, hexc('b08a46'), .3, 1.0), (CANVAS, hexc('3e3d2c'), .9, 0), (DARK, hexc('1c1c1a'), .55, .5),
           (JACKET, hexc('2c2d2a'), .45, .65), (LENS, hexc('1d2a2e'), .05, 0), (EARTH, hexc('5b4d39'), .95, 0)]
    for sid_, c, rg, mt in tab:
        m = T.m(sid_)
        if m.any(): base[m] = c * (0.9 + .2 * nz[m, None]); rough[m] = rg + .1 * (nz[m] - .5); metal[m] = mt
    # sandbags: per-bag hue (woven PP sand-green / older burlap), weave + seams, damp lower courses, dust on top
    bg = T.m(BAG)
    if bg.any():
        cid = cellhash(P, .45, 3)
        c1, c2, c3 = hexc('8f8763'), hexc('7a6e4e'), hexc('6b6a4c')
        bc = np.where((cid < .45)[:, None], c1, np.where((cid < .8)[:, None], c2, c3)) * (.85 + .3 * fbm(P, 3, 3, seed=6)[:, None])
        weave = fbm(P, 9, 2, seed=20)                                   # coarse fill lumps (the real weave is sub-texel at 1k)
        bc = bc * (.9 + .12 * weave[:, None])
        damp = sstep(.35, .0, y) * (.6 + .4 * fbm(P, 2, 3, seed=11))
        bc = mix(bc, bc * .55, damp * .7)
        top = sstep(.6, .95, N[:, 1])
        bc = mix(bc, hexc('9c8c6a'), top * .35 * (.5 + .5 * fbm(P, 4, 2, seed=12)))
        base[bg] = bc[bg]; rough[bg] = (.9 - .08 * weave + damp * -.1)[bg]
        h += bg * (weave * .0015 + fbm(P, 14, 3, seed=13) * .006)
        crease = sstep(.55, .8, fbm(P * np.array([1, 6, 1], np.float32), 7, 2, seed=14))
        h -= bg * crease * .003
    # earth floor: trodden dirt, brass glints, tyre/boot marks
    ea = T.m(EARTH)
    if ea.any():
        e = fbm(P, 3, 4, seed=15); base[ea] = (mix(hexc('5b4d39'), hexc('3e342a'), sstep(.4, .7, e)[:, None]))[ea]
        h += ea * fbm(P, 20, 3, seed=16) * .01; rough[ea] = .95
    # ammo cans + crates: stencils, data
    cr = T.m(CRATE, WOOD)
    for s in (1, -1):
        sel = cr & (np.abs(N[:, 0]) > .6) & (np.sign(N[:, 0]) == s)
        t = text_mask(z * s, y, '14.5', 0, .2, .055, ts=T.ts) * sel
        base = mix(base, hexc('d8c98c'), t * .8)
    wd = T.m(WOOD)
    grain = np.sin((P[:, 0] + P[:, 2]) * 90 + fbm(P, 6, 3, seed=17) * 9) * .5 + .5
    base[wd] = (base * (.85 + .25 * grain[:, None]))[wd]; h += wd * grain * .0015
    # gun: perforated jacket holes, receiver panel lines, oil on the guns, bare wear on handwheels / handles
    jk = T.m(JACKET)
    if jk.any():
        ang = np.arctan2(y - (PIV_B[1]), x - np.where(x > 0, .47, -.47))
        alongz = (z - PIV_B[2]) / math.cos(REST_EL)
        hole = ((np.sin(ang * 6) > .55) & (np.sin(alongz * 52) > .35)) & jk
        base[hole] = hexc('060606'); h -= hole * .006; rough[hole] = .8
    gm = T.m(GUNM, JACKET, DARK)
    oil = sstep(.55, .8, fbm(P * np.array([1, 3, 1], np.float32), 9, 3, seed=18)) * gm
    base = mix(base, base * .6, oil * .6); rough = rough - oil * .2
    hw = T.m(GUNM) & (T.edge > .3)
    rough[hw] = rough[hw] * .6; metal[hw] = np.maximum(metal[hw], .9); base[hw] = mix(base[hw], hexc('6d6f6c'), .5)
    pl, _, _ = plane_lines(P, N, 2, [-.5, -.2, .1, .42], .004, T.ts); h -= pl * T.m(GUNM) * .0012
    # stencils on the ammo boxes of the gun, unit number on the carriage side
    for s in (1, -1):
        sel = T.m(PAINT) & (np.abs(N[:, 0]) > .7) & (np.sign(N[:, 0]) == s) & (y > 1.0)
        t = text_mask(-z * s, y, '207', 0.0, 1.22, .07, ts=T.ts) * sel
        base = mix(base, hexc('d9d4bd'), t * .85)
        sel = T.m(PAINT) & (np.abs(N[:, 0]) > .7) & (np.sign(N[:, 0]) == s) & (y < .7)
        t = text_mask(-z * s, y, 'AA-07', 0.0, .48, .06, ts=T.ts) * sel
        base = mix(base, hexc('d9d4bd'), t * .8)
    ext = T.m(PAINT, CRATE, GUNM, JACKET).astype(np.float32)
    base, rough, metal = weather(T, base, rough, metal, ext, exhausts=[], oil_band=(.55, 1.3), dust_y=(.9, 0.0), chip_k=1.1, soot_len=1.0)
    mud = sstep(.55, .05, y) * (.55 + .45 * fbm(P, 2.6, 3, seed=19)) * T.m(PAINT, RUBBER, GUNM)
    base = mix(base, np.tile(hexc('4f4231'), (n, 1)), np.clip(mud * .6, 0, .7)); rough = np.clip(rough + mud * .15, 0, 1)
    base, rough, metal, h = realism(T, base, rough, metal, h, T.m(PAINT, CRATE, GUNM, JACKET).astype(np.float32), chip_k=1.1, bleach=.1, mud_y=.6, smudge=.5)
    lz = T.m(LENS); base[lz] = hexc('1d2a2e'); rough[lz] = .05; metal[lz] = 0
    T.base, T.rough, T.metal, T.height = base, np.clip(rough, .04, 1), np.clip(metal, 0, 1), h


from heli_808 import cu_shot as AK_cu

if __name__ == '__main__':
    A = Asset('aa_site', ao_dist=.9, ao_samples=16, tt_spp=12)
    A.ao_keep = set()                                                  # exterior: AO lives in baseColor cavity grime + GTAO (WebP bytes)
    A.run(build, paint, extra_shots=AK_cu((2.6, 2.0, 3.4), (0, 1.2, 0.5), 45))
