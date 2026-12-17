# games: tkw
# budget: 22000 0.32
# maps: 1k
# cnbase_hangar.py — HERO: hardened aircraft shelter (cast-concrete arch vault, fictional PLA air base) of the TKW nuke target.
# Replaces mod_tkwair.js vault(x, z, yw, R=17, l=18, col) in buildBase() (l.286-289, 8 of them at z 300): semicircular arch
# R 17 m from z -18 to +18, closed ends, dark door box 20.4 x 11.9 m on the +Z end. Origin = ground centre (the code places it
# at gh - .2), +Z = door side, +Y up. Reference: 3rd-generation hardened aircraft shelters (reinforced concrete arch in 3 m
# cast segments with sealed joints, thick headwall with buttressed wing walls, multi-leaf sliding steel blast doors on a floor
# rail, rear wall with jet-exhaust louvre and personnel blast door).
# glb layout: root 'cnbase_hangar' -> 'body' (static) · pt_door (door centre at the ground, for fire / hit fx), pt_roof
#   (arch crown), pt_exhaust (rear louvre centre), pt_light_l / pt_light_r (flood lamps over the door).
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from heli_808 import realism, Asset, trs, span, smooth, lerp, np, PI, fbm, cellhash, sstep, mix, hexc, plane_lines, rivet_rows, \
    rect_outline, text_mask, weather, Vector, Matrix

CONC, JOINT, DOOR, FRAME, LAMP, LENS, STEEL, LOUVRE, APRON, PDOOR, CABLE = range(1, 12)
R, L, SEG = 17.0, 18.0, 3.0                  # code vault R 17, half-length 18 (36 m long, 34 m span, 17 m crown)
DW, DH = 10.2, 11.9                          # door half-width / height (code box R*.6, R*.7)
NA = 56                                      # arch segments (silhouette stays round at play distance)


def arch_ring(z, r, n=NA):
    return [(math.cos(j / n * PI) * r, math.sin(j / n * PI) * r, z) for j in range(n + 1)]


def semicircle(r, n=NA, y0=0.0):
    return [(math.cos(j / n * PI) * r, max(math.sin(j / n * PI) * r, 0) + y0) for j in range(n + 1)]


def build(A):
    b = A.part('body', bevel=.03, seg=1, angle=32)
    # ── arch shell: cast segments with proud sealed joint bands ──
    with b.S(CONC, .35):
        zs = span(-L, L, 24)
        P = [arch_ring(z, R) for z in zs]
        b.grid(P, wrap=False)
        P2 = [arch_ring(z, R - .9) for z in zs]                           # inner face (closed end walls hide it, keeps the shell solid)
        b.grid(P2, wrap=False, flip=True)
        for s in (0, NA):
            for i in range(len(zs) - 1):
                a, c = P[i][s], P[i + 1][s]; a2, c2 = P2[i][s], P2[i + 1][s]
                q = [b.v(a), b.v(c), b.v(c2), b.v(a2)]
                b.fix([b.f(q)])
    with b.S(JOINT, .45):
        for k in range(1, 12):
            z = -L + k * SEG
            Pj = [arch_ring(z - .22, R + .02), arch_ring(z - .16, R + .1), arch_ring(z + .16, R + .1), arch_ring(z + .22, R + .02)]
            b.grid(Pj, wrap=False)
        b.box(-R - .25, 0, -L, -R + .2, .6, L); b.box(R - .2, 0, -L, R + .25, .6, L)         # footing plinths
    # ── headwall (door end): thick wall, wing walls + buttresses, door header ──
    with b.S(CONC, .35):
        pts = semicircle(R + .5)                                          # wall = semicircle minus the door: left, right, over-door
        left = [(R + .5, 0)] + [(x, y) for x, y in pts[1:] if x > DW + .6] + [(DW + .6, math.sqrt((R + .5) ** 2 - (DW + .6) ** 2)), (DW + .6, 0)]
        b.poly_prism(left[::-1], L - .2, L + .9, axis='z')
        right = [(-x, y) for x, y in left]
        b.poly_prism(right, L - .2, L + .9, axis='z')
        top = [(x, y) for x, y in pts if abs(x) < DW + .6 and y > DH + .9]
        yc = math.sqrt((R + .5) ** 2 - (DW + .6) ** 2)
        top = [(DW + .6, DH + .9), (DW + .6, yc)] + top + [(-DW - .6, yc), (-DW - .6, DH + .9)]
        b.poly_prism(top[::-1], L - .2, L + .9, axis='z')
        for s in (1, -1):                                                 # wing walls (splayed retaining walls) + buttress
            with b.xf(trs((s * (R + .3), 0, L + .45), s * -.35)):
                b.poly_prism([(0, 0), (6.5, 0), (6.5, 1.2), (0, 7.5)][::-1] if s > 0 else [(0, 0), (-6.5, 0), (-6.5, 1.2), (0, 7.5)], -.45, .45, axis='z')
            b.box(s * (DW + .6) - .7, 0, L + .9, s * (DW + .6) + .7, DH + 1.6, L + 2.4)          # door jamb buttresses
        b.box(-DW - 1.3, DH + .9, L + .9, DW + 1.3, DH + 2.2, L + 2.4)    # door header beam (carries the leaf guides)
    with b.S(FRAME, .8):
        b.box(-DW - .62, DH + .6, L + 2.4, DW + .62, DH + .9, L + 2.7)    # top guide channel
        b.box(-DW * 2.1, -.02, L + 2.3, DW * 2.1, .06, L + 2.9)           # floor rail (runs past the jambs: leaves slide aside)
    # ── blast door: 4 sliding leaves with stiffener ribs, closed ──
    lw = (2 * DW + .4) / 4
    for i in range(4):
        x0 = -DW - .2 + i * lw; zz = L + 2.45 + (i % 2) * .35
        with b.S(DOOR, .5):
            b.box(x0 + .02, .06, zz, x0 + lw - .02, DH + .6, zz + .3)
            for yy in span(.8, DH - .3, 6): b.box(x0 + .12, yy - .1, zz + .3, x0 + lw - .12, yy + .1, zz + .42)   # horizontal stiffeners
            for xx in (x0 + .15, x0 + lw - .15): b.box(xx - .08, .2, zz + .3, xx + .08, DH + .4, zz + .4)       # edge stiles
        with b.S(STEEL, 1.0):
            for xx in (x0 + .6, x0 + lw - .6): b.cyl((xx, .2, zz + .02), (xx, .2, zz + .28), .16, .16, 14)       # bottom rollers
            b.box(x0 + lw / 2 - .05, 1.0, zz + .42, x0 + lw / 2 + .05, 1.6, zz + .52)                           # pull handle
    # ── rear wall: exhaust louvre, personnel blast door, ladder ──
    with b.S(CONC, .35):
        b.poly_prism(semicircle(R + .3), -L - .9, -L + .2, axis='z')
    with b.S(LOUVRE, .7):
        b.box(-4.5, 1.2, -L - 1.6, 4.5, 4.4, -L - .9)                     # louvre housing
        for k in range(8): b.box(-4.3, 1.45 + k * .38, -L - 1.7, 4.3, 1.53 + k * .38, -L - 1.5)                 # louvre blades
    with b.S(PDOOR, .9):
        b.box(7.0, 0, -L - 1.3, 8.4, 2.3, -L - .9)                        # personnel blast door
        b.box(6.8, 2.3, -L - 1.4, 8.6, 2.55, -L - .9)
    with b.S(STEEL, 1.0):
        b.cyl((8.2, 1.15, -L - 1.32), (8.2, 1.15, -L - 1.42), .05, .05, 10)
        for xx in (-10.2, -9.7):                                          # roof access ladder up the rear wall
            b.cyl((xx, .1, -L - 1.15), (xx, 12.0, -L - 1.15), .025, .025, 8)
        for yy in span(.4, 11.6, 28): b.cyl((-10.2, yy, -L - 1.15), (-9.7, yy, -L - 1.15), .015, .015, 6)
        for yy in (3.0, 7.0, 11.0): b.cyl((-9.95, yy, -L - .9), (-9.95, yy, -L - 1.15), .02, .02, 6)
    # ── services: flood lamps, cable conduits, vent stacks, lightning rod, drain channel, apron lip ──
    for s in (1, -1):
        with b.S(LAMP, 1.2):
            b.box(s * 6.0 - .35, DH + 2.25, L + 2.0, s * 6.0 + .35, DH + 2.75, L + 2.9)
            b.box(s * 6.0 - .05, DH + 2.2, L + 1.6, s * 6.0 + .05, DH + 2.5, L + 2.0)
        with b.S(LENS, 1.5):
            b.box(s * 6.0 - .3, DH + 2.28, L + 2.9, s * 6.0 + .3, DH + 2.5, L + 2.95)
    with b.S(CABLE, .9):
        b.tube([(-DW - 1.5, DH + 2.3, L + 2.42), (-6.0, DH + 2.3, L + 2.42), (6.0, DH + 2.3, L + 2.42), (DW + 1.5, DH + 2.3, L + 2.42)], .06, n=8)
        b.tube([(DW + 1.5, DH + 2.3, L + 2.42), (DW + 1.55, 6.0, L + 2.42), (DW + 1.6, .2, L + 2.45)], .06, n=8)
    with b.S(STEEL, .9):
        for k, z in enumerate((-9.0, 0.0, 9.0)):
            a = PI / 2 + (.35 if k == 1 else -.2)
            x, y = math.cos(a) * R, math.sin(a) * R
            b.cyl((x, y - .2, z), (x, y + 1.3, z), .3, .3, 16)                # ventilation stacks
            b.cyl((x, y + 1.3, z), (x, y + 1.45, z), .45, .45, 16)           # rain caps
            b.cyl((x, y + 1.55, z), (x, y + 1.62, z), .45, .2, 16)
        b.cyl((0, R - .1, -L + 1.5), (0, R + 3.5, -L + 1.5), .03, .015, 8)  # lightning rod
    with b.S(CONC, .4):
        for s in (1, -1): b.box(s * (R + .25), -.05, -L, s * (R + .9), .12, L)   # drain kerb
    with b.S(APRON, .25):
        b.box(-DW * 2.2, -.2, L + .9, DW * 2.2, .0, L + 14.0)               # apron slab in front of the doors
    A.anchor('door', (0, 0, L + 2.5)); A.anchor('roof', (0, R, 0)); A.anchor('exhaust', (0, 2.8, -L - 1.6))
    A.anchor('light_l', (6.0, DH + 2.4, L + 2.95)); A.anchor('light_r', (-6.0, DH + 2.4, L + 2.95))


def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    nz = fbm(P, .8, 3, seed=3)
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .85, np.float32); metal = np.zeros(n, np.float32); h = np.zeros(n, np.float32)
    cc = T.m(CONC, JOINT, APRON)
    # cast concrete: per-segment pour tone, formwork board marks, tie-rod holes, pores, efflorescence and rain streaks
    seg = np.floor((z + L) / SEG); segt = cellhash(np.stack([seg, seg * 0, seg * 0], 1).astype(np.float32), 1.0, 4)
    ccol = hexc('76756e') * (.88 + .18 * segt[:, None]) * (.9 + .2 * nz[:, None])
    ang = np.arctan2(y, x) * R                                              # arc length around the arch
    board = np.where(np.abs(N[:, 2]) > .7, y, ang)                         # boards run horizontally on walls, along the arch
    bl = (np.abs(((board / .3) % 1.0) - .5) < .04).astype(np.float32)
    h -= bl * .0015 * cc
    tie = np.hypot(((board / 1.2) % 1.0 - .5) * 1.2, ((np.where(np.abs(N[:, 2]) > .7, x, z) / 1.2) % 1.0 - .5) * 1.2) < .025
    h -= tie * .006 * cc; ccol = np.where(tie[:, None], ccol * .55, ccol)
    h += fbm(P, 30, 3, seed=5) * .004 * cc
    # vertical rain streaks: run down from joints / the crown / the header, darker + rougher, white lime bleed below joints
    streak = sstep(.5, .78, fbm(P * np.array([3.0, .18, 3.0], np.float32), 1.0, 4, seed=7))
    vert = (np.abs(N[:, 1]) < .75).astype(np.float32)
    ccol = mix(ccol, ccol * .62, streak * vert * .65)
    lime = sstep(.72, .86, fbm(P * np.array([5.0, .3, 5.0], np.float32), 1.0, 3, seed=8)) * vert
    ccol = mix(ccol, hexc('c9c8c0'), lime * .35)
    top = sstep(.4, .9, N[:, 1])
    moss = sstep(.55, .75, fbm(P, .9, 4, seed=9)) * top * (y > 6)               # lichen / moss on the crown
    ccol = mix(ccol, hexc('4c5638'), moss * .55)
    grime = sstep(2.5, 0.0, y) * (.6 + .4 * fbm(P, 2, 3, seed=10))              # splash-back dirt at the foot
    ccol = mix(ccol, hexc('4a4236'), grime * .55)
    base[cc] = ccol[cc]; rough[cc] = (.88 - streak * vert * .05 + moss * .05)[cc]
    jt = T.m(JOINT)
    base[jt] = base[jt] * .92; rough[jt] = rough[jt] * .95
    ap = T.m(APRON)
    if ap.any():
        jx = (np.abs(((x / 5.0) % 1.0) - .5) > .48) | (np.abs((((z - L) / 5.0) % 1.0) - .5) > .48)
        base[ap & jx] = base[ap & jx] * .4; h -= (ap & jx) * .004
        tyre = sstep(.6, .9, fbm(P * np.array([.2, 1, 4], np.float32), 1, 3, seed=11)) * ap
        base = mix(base, base * .6, tyre * .5)
    # blast door leaves: grey-green paint, hazard stripes on the leading edges and bottom, number, rust streaks from bolts
    dr = T.m(DOOR)
    dcol = hexc('5f6656') * (.92 + .16 * fbm(P, 1.5, 3, seed=12)[:, None])
    base[dr] = dcol[dr]; rough[dr] = .55 + .12 * nz[dr]
    lw = (2 * DW + .4) / 4
    lx = (x + DW + .2) % lw
    stripe = (((x + y) / .6) % 1.0 < .5)
    haz = dr & ((y < 1.0) | (lx < .55) | (lx > lw - .55))
    base[haz] = np.where(stripe[haz, None], hexc('c9a21c'), hexc('161616'))
    fr = (np.abs(N[:, 2]) > .7) & dr
    t = text_mask(x, y, '07', 0.0, 6.0, 3.2, stroke=.16, ts=T.ts) * fr
    base = mix(base, hexc('d8d6c8'), t * .9)
    t = text_mask(x, y, 'HAS-07  NO SMOKING', 0.0, 2.2, .35, ts=T.ts) * fr
    base = mix(base, hexc('d8d6c8'), t * .85)
    rust = sstep(.55, .8, fbm(P * np.array([4, .25, 4], np.float32), 1.0, 3, seed=13)) * dr
    base = mix(base, hexc('6a3b1f'), rust * .45); rough = rough + rust * .2
    # headwall stencil (shelter number), lamps, steel bits
    hw = T.m(CONC) & (z > L - .3) & (N[:, 2] > .7) & (y > DH + 2.3)
    t = text_mask(x, y, '07', 0.0, DH + 4.0, 1.8, stroke=.15, ts=T.ts) * hw
    base = mix(base, hexc('d6d2c2'), t * .75)
    tab = [(FRAME, hexc('2d2f2b'), .5, .6), (LAMP, hexc('3a3f36'), .5, .2), (LENS, hexc('d9d6c2'), .1, 0), (STEEL, hexc('6c6e6a'), .45, .8),
           (LOUVRE, hexc('3b3e37'), .6, .4), (PDOOR, hexc('5f6656'), .5, .1), (CABLE, hexc('202020'), .6, 0)]
    for sid_, c, rg, mt in tab:
        m = T.m(sid_)
        if m.any(): base[m] = c * (0.9 + .2 * nz[m, None]); rough[m] = rg + .1 * (nz[m] - .5); metal[m] = mt
    soot = T.m(LOUVRE, CONC) & (z < -L + .5) & (np.abs(x) < 6) & (y < 8)
    base[soot] = base[soot] * (.35 + .5 * sstep(1.0, 8.0, y[soot]))[:, None]
    ext = T.m(DOOR, FRAME, STEEL, LOUVRE, PDOOR, LAMP).astype(np.float32)
    base, rough, metal = weather(T, base, rough, metal, ext, exhausts=[], oil_band=(.2, 1.4), dust_y=(2.0, 0.0), chip_k=1.0, soot_len=1.0)
    base, rough, metal, h = realism(T, base, rough, metal, h, ext, chip_k=1.0, bleach=.08, streak=1.2, mud_y=1.2)
    base, rough, metal, h = realism(T, base, rough, metal, h, T.m(CONC, JOINT).astype(np.float32), chip_k=0, bleach=.05, streak=1.6, scratch=0, mud_y=1.5, mud_k=.7)
    T.base, T.rough, T.metal, T.height = base, np.clip(rough, .04, 1), np.clip(metal, 0, 1), h


from heli_808 import cu_shot as AK_cu

if __name__ == '__main__':
    A = Asset('cnbase_hangar', ao_dist=6.0, ao_samples=16, edge_r=.05, tt_spp=12)
    A.ao_keep = set()                                                  # exterior: AO lives in baseColor cavity grime + GTAO (WebP bytes)
    A.run(build, paint, extra_shots=AK_cu((12, 3, 34), (2, 4, 20.5), 45))
