# tka_kh.py — HERO: friendly ROK Army transport helicopter (fictional KUH-1 Surion-class, 808th unit) for TKW 'heli'.
# Replaces mod_tkwair.js buildHeli(): 'tka_kh' (hull + cabin interior), 'tka_kr' (main rotor), 'tka_ktr' (tail rotor),
# 'tka_g' (M134 body), 'tka_gb' (barrel cluster)  — l.131-210.
# Game frame: origin = cabin floor centre, +Z nose, +Y up, +X port (left; the open door + M134 side).
# Hardpoints kept exactly: HUB [0,2.62,.3], TRH [-.16,2.55,-9.95], PIV [1.1,.8,.5], EYE [.46,1.16,.4], DOOR [1.95,-1.12,.45],
# SEAT [[-.84,.47,.95],[-.84,.47,-1.25],[-.84,.47,-.15]] (yaw pi/2), cabin cam [.5,1.12,-.3], fire [.6,2.3,-2.7].
# The interior is built for the first-person door-gunner camera (near plane .05 m, eye ~[.44,1.16,.5]).
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_air import *

# ── surface ids (sid) → painter recipes ──────────────────────────────────────────────────────────────────────
HULL, GLASS, RADOME, MDARK, MBARE, RUBBER, BLADE, IWALL, IFLOOR, FABRIC, IFRAME, IPANEL, COCK, SCREEN, LRED, \
    NAVR, NAVG, NAVW, GUN, GBARREL, AMMO, EXH, SCREENMESH, NET, BEACON, FLIR, PSEAT, KIT, TAILBLADE = range(1, 30)
INTERIOR = {IWALL, IFLOOR, FABRIC, IFRAME, IPANEL, COCK, SCREEN, LRED, NET, PSEAT, KIT}

# hull sections from mod_tkwair.js (K = [z, halfW, halfH, yc, exp])
K = [[-9.75, .14, .16, 1.5, 2], [-9.4, .2, .22, 1.48, 2], [-6.8, .32, .34, 1.34, 2], [-4.3, .5, .52, 1.16, 2.2], [-3.4, .92, .92, .92, 2.8],
     [-2.6, 1.17, 1.12, .76, 3.4], [1.8, 1.2, 1.14, .73, 3.4], [2.7, 1.12, 1.08, .74, 3], [3.5, .93, .9, .72, 2.5], [4.15, .62, .62, .63, 2.2],
     [4.6, .2, .24, .54, 2], [4.7, .02, .03, .52, 2]]
HUB, TRH, PIV, EYE = (0, 2.62, .3), (-.16, 2.55, -9.95), (1.1, .8, .5), (.46, 1.16, .4)
SEAT = [(-.84, .47, .95), (-.84, .47, -1.25), (-.84, .47, -.15)]
DOOR_SLIDE = 2.15                       # today the door is drawn slid back by 2.15 m (z -2.75..-.6 vs opening -.62..1.55)
SC_IN = .93                             # inner wall = hull section scaled .93 about its centre (as today)

door = lambda c: c[0] > .45 and -.62 < c[2] < 1.55 and -.02 < c[1] < 1.62
rwin = lambda c: c[0] < -.8 and .82 < c[1] < 1.22 and (abs(c[2] - .1) < .32 or abs(c[2] - 1.15) < .3 or abs(c[2] + 1.1) < .3)
lwin = lambda c: c[0] > .8 and .82 < c[1] < 1.22 and abs(c[2] + 1.7) < .3          # aft-left cabin window (behind the door)
wscreen = lambda c: c[2] > 3.2 and c[1] > .8 and abs(c[0]) < .98
cwin = lambda c: 2.45 < c[2] < 3.45 and .86 < c[1] < 1.5 and abs(c[0]) > .3 and not (c[2] > 3.2 and abs(c[0]) < .98 and c[1] > .8 and False)
glass = lambda c: wscreen(c) or cwin(c) or rwin(c) or lwin(c)


def sec(z, s=1.0):
    w, h, yc, e = kf(K, z)
    return [w * s, h * s, yc, e]


def angles(nj=60):
    """superellipse parameters uniform in arc length on the cabin section, plus exact rows for door/window edges"""
    w, h, yc, e = sec(0)
    A = np.linspace(0, 2 * PI, 2000, endpoint=False)
    pts = np.stack([w * np.sign(np.cos(A)) * np.abs(np.cos(A)) ** (2 / e), yc + h * np.sign(np.sin(A)) * np.abs(np.sin(A)) ** (2 / e)], 1)
    d = np.linalg.norm(np.diff(np.vstack([pts, pts[:1]]), axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(d)])[:-1]
    out = list(np.interp(np.linspace(0, cum[-1], nj, endpoint=False), cum, A))
    extra = []
    for y in (-.02, .82, 1.22, 1.62):
        t = (y - yc) / h; s = math.copysign(abs(t) ** (e / 2), t); a = math.asin(max(-1, min(1, s)))
        extra += [a % (2 * PI), (PI - a) % (2 * PI)]
    sp = 2 * PI / nj
    out = [a for a in out if all(min(abs(a - b), 2 * PI - abs(a - b)) > sp * .35 for b in extra)] + extra
    return sorted(out)


def ring(z, s, A):
    w, h, yc, e = sec(z, s)
    return [Vector((w * sq(math.cos(a), e), yc + h * sq(math.sin(a), e), z)) for a in A]


def section_poly(z, s=SC_IN, n=72, ymin=0.0):
    """2D outline (x, y) of the inner cabin section at z, clipped below ymin (for bulkheads)"""
    w, h, yc, e = sec(z, s); P = []
    for k in range(n):
        a = k / n * 2 * PI; P.append((w * sq(math.cos(a), e), yc + h * sq(math.sin(a), e)))
    return clip(P, lambda p: p[1] - ymin)


def clip(P, f):
    """Sutherland–Hodgman: keep f(p) >= 0"""
    out = []
    for i in range(len(P)):
        a, b = P[i - 1], P[i]; fa, fb = f(a), f(b)
        if fb >= 0:
            if fa < 0: t = fa / (fa - fb); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            out.append(b)
        elif fa >= 0:
            t = fa / (fa - fb); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


# ══════════════════════════════════════════════ geometry ══════════════════════════════════════════════
def build(A):
    b = A.part('tka_kh_body', bevel=.008, seg=1, angle=34)
    ZS = span(-9.75, -4.3, 10) + [-4.0, -3.7, -3.4, -3.1, -2.8, -2.5, -2.2, -1.9, -1.6, -1.4, -1.1, -.8, -.62, -.42, -.22, .1, .42, .63, .85,
                                  1.15, 1.45, 1.55, 1.85, 2.2, 2.45, 2.7, 2.95, 3.2, 3.45, 3.7, 3.9, 4.05, 4.2, 4.35, 4.48, 4.58, 4.65, 4.7]
    ZS = sorted(set(round(z, 4) for z in ZS))
    AN = angles(60)
    # ---- outer hull (door cut out, glass faces flagged) ----
    P = [ring(z, 1.0, AN) for z in ZS]
    with b.S(HULL, 1.0, nobev=1):
        Vo, F, sk = b.grid(P, skip=lambda c, i, j: door(c))
        for f in F:
            c = f.calc_center_median()
            if glass(c): f[b.L_sid] = GLASS
            elif c.z > 4.32 and c.y < .78: f[b.L_sid] = RADOME
        F.append(b.f(Vo[-1])); F.append(b.f(Vo[0][::-1]))
    # ---- inner shell: cabin (z -2.5..2.2) + cockpit (2.2..3.9), openings skipped, jambs bridge to the outer skin ----
    i0, i1 = ZS.index(-2.5), ZS.index(3.9)
    Pin = [ring(z, SC_IN, AN) for z in ZS[i0:i1 + 1]]
    opening = lambda c: door(c) or glass(c)
    def skip_in(c, i, j):
        return c.y < -.05 or opening(c) or (c.z > 2.25 and c.y < -.02)
    with b.S(IWALL, 2.6, nobev=1):
        Vi, Fi, ski = b.grid(Pin, flip=True, skip=skip_in)
        for f in Fi:
            c = f.calc_center_median()
            if c.z > 2.2: f[b.L_sid] = COCK
        nj = len(AN); nI = len(Pin)
        is_open = lambda i, j: 0 <= i < nI - 1 and opening((Pin[i][j] + Pin[i][(j + 1) % nj] + Pin[i + 1][(j + 1) % nj] + Pin[i + 1][j]) * .25)
        for (i, j) in ski:
            c = (Pin[i][j] + Pin[i][(j + 1) % nj] + Pin[i + 1][(j + 1) % nj] + Pin[i + 1][j]) * .25
            if not opening(c): continue
            for (a, bb, ni, nj2) in (((i, j), (i, j + 1), i - 1, j), ((i + 1, j), (i + 1, j + 1), i + 1, j),
                                     ((i, j), (i + 1, j), i, j - 1), ((i, j + 1), (i + 1, j + 1), i, j + 1)):
                if is_open(ni, nj2 % nj): continue
                ia, ja = a; ib, jb = bb; ja %= nj; jb %= nj
                q = [Vi[ia][ja], Vi[ib][jb], Vo[ia + i0][jb], Vo[ia + i0 if ib == ia else ib + i0][jb]]
                q = [Vi[ia][ja], Vi[ib][jb], Vo[ib + i0][jb], Vo[ia + i0][ja]]
                fa = b.f(q)
                if fa is None: continue
                fa.normal_update(); m = (q[0].co + q[1].co) * .5
                if fa.normal.dot(Vector(c) - m) < 0: fa.normal_flip()
                fa[b.L_sid] = IPANEL if door(c) else IFRAME
    # ---- cabin floor, tracks, tie-downs ----
    with b.S(IFLOOR, 2.6):
        b.box(-1.0, -.07, -2.5, 1.0, 0, 2.25)
        b.hexa([(-1.0, -.07, 2.25), (1.0, -.07, 2.25), (-1.0, 0, 2.25), (1.0, 0, 2.25), (-.56, -.07, 3.6), (.56, -.07, 3.6), (-.56, 0, 3.6), (.56, 0, 3.6)])   # cockpit floor (tapers with the nose)
        b.box(.45, -.07, -.62, 1.13, 0, 1.55)                                   # door sill extension
    with b.S(MBARE, 2.6):
        for x in (-.62, -.28, .28, .62):
            b.box(x - .025, 0, -2.45, x + .025, .012, 2.15)                   # seat tracks
        for x in (-.45, 0, .45):
            for z in (-2.0, -1.2, -.4, .4, 1.2):
                b.cyl((x, .002, z), (x, .014, z), .035, .035, 10)              # tie-down cups
        b.box(1.0, -.04, -.66, 1.22, .015, 1.59)                               # door sill plate (worn metal)
    # ---- bulkheads (shaped to the inner section) ----
    with b.S(IPANEL, 2.4):
        rear = section_poly(-2.5, SC_IN - .005)
        b.poly_prism(rear, -2.53, -2.47)
        fr = section_poly(2.2, SC_IN - .005)
        for poly in (clip(fr, lambda p: -.42 - p[0]), clip(fr, lambda p: p[0] - .42), clip(clip(clip(fr, lambda p: p[0] + .42), lambda p: .42 - p[0]), lambda p: p[1] - 1.45)):
            b.poly_prism(poly, 2.17, 2.23)
        b.box(-.46, 0, 2.15, -.42, 1.49, 2.25); b.box(.42, 0, 2.15, .46, 1.49, 2.25); b.box(-.46, 1.45, 2.15, .46, 1.49, 2.25)   # passage frame
    # ---- right troop seats (face +X, pan top y .47), left aft seats (face -X) ----
    def seat(zc, side):
        """crash-attenuating troop seat: tube frame, red nylon pan + low back, harness straps, hung from the ceiling rail"""
        s = side; xb = -1.02 * s; xf = -.6 * s                                 # back at wall, front edge
        with b.S(FABRIC, 3.0):
            x0, x1 = sorted((xb + .06 * s, xf)); b.box(x0, .44, zc - .2, x1, .468, zc + .2)        # pan (sling)
            x0, x1 = sorted((xb + .02 * s, xb + .045 * s)); b.box(x0, .55, zc - .19, x1, .98, zc + .19)   # low back
        with b.S(KIT, 3.0):
            for dz in (-.1, .1):                                                  # shoulder harness straps
                x0, x1 = sorted((xb + .045 * s, xb + .052 * s)); b.box(x0, .5, zc + dz - .022, x1, .99, zc + dz + .022)
            x0, x1 = sorted((xb + .1 * s, xf - .05 * s)); b.box(x0, .468, zc - .025, x1, .474, zc + .025)   # lap belt
        with b.S(IFRAME, 3.0):
            for zz in (zc - .22, zc + .22):
                b.tube([(xf, .455, zz), (xb + .06 * s, .455, zz), (xb + .035 * s, 1.0, zz)], .013, 6, True)
                b.tube([(xf - .02 * s, .45, zz), (xf - .06 * s, .0, zz)], .012, 6, True)
                b.tube([(xb + .035 * s, 1.0, zz), (xb + .07 * s, 1.58, zz)], .01, 6, True)          # hanger to ceiling
            b.tube([(xf, .455, zc - .22), (xf, .455, zc + .22)], .013, 6, True)
            b.tube([(xb + .035 * s, 1.0, zc - .22), (xb + .035 * s, 1.0, zc + .22)], .012, 6, True)
    for z in (-1.8, -1.25, -.7, -.15, .4, .95, 1.5):
        seat(z, 1)                                                                # right wall (x<0) seats face +X
    for z in (-2.2, -1.65, -1.1):
        seat(z, -1)                                                               # left wall aft of door, face -X
    # ---- ceiling: rail, grab handles, cable trays, red dome lights ----
    with b.S(IFRAME, 2.4):
        b.box(-.6, 1.62, -2.3, .6, 1.66, 2.1)
        for x in (-.42, .42):
            b.tube([(x, 1.6, -2.2), (x, 1.53, -2.1), (x, 1.53, 1.9), (x, 1.6, 2.0)], .016, 8, True)
        for z in (-1.9, -1.0, -.1, .8, 1.7):
            b.box(-.5, 1.6, z - .02, .5, 1.63, z + .02)
    with b.S(MDARK, 2.4):
        for x in (-.75, .75):
            b.box(x - .06, 1.5, -2.4, x + .06, 1.54, 2.1)                          # cable trays
        b.tube([(-.82, 1.45, -2.4), (-.84, 1.42, 0), (-.82, 1.45, 2.1)], .018, 6, True)
    with b.S(LRED, 2.0):
        for z in (-1.6, 0.0, 1.6):
            b.cyl((0, 1.6, z), (0, 1.57, z), .07, .06, 16)
    with b.S(IFRAME, 2.0):
        for z in (-1.6, 0.0, 1.6):
            b.cyl((0, 1.62, z), (0, 1.6, z), .09, .09, 16)
    # ---- rear bulkhead kit: cargo net, extinguisher, first aid, intercom ----
    with b.S(NET, 2.2):
        for k in range(7):
            x = -.75 + k * .25; b.cyl((x, .05, -2.44), (x, 1.45, -2.44), .008, .008, 5, False)
        for k in range(6):
            y = .15 + k * .25; b.cyl((-.8, y, -2.43), (.8, y, -2.43), .008, .008, 5, False)
    with b.S(KIT, 3.0):
        b.cyl((.85, .1, -2.38), (.85, .62, -2.38), .07, .07, 14)                    # extinguisher (red)
        b.cyl((.85, .62, -2.38), (.85, .7, -2.38), .025, .025, 8)
        b.box(-.95, 1.0, -2.47, -.6, 1.25, -2.35)                                    # first aid kit
        b.box(.55, 1.15, 2.12, .8, 1.35, 2.17)                                       # intercom / ICS box on front bulkhead
        b.box(-.8, .9, 2.12, -.5, 1.3, 2.17)                                         # placard + headset hook panel
        for k in range(3): b.cyl((-.75 + k * .1, 1.1, 2.12), (-.75 + k * .1, 1.1, 2.05), .008, .008, 6)
    # ---- M134 mount, ammo can, gunner's belt anchor ----
    with b.S(MBARE, 3.5):
        b.cyl((.98, 0, .5), (.98, .66, .5), .045, .04, 14)
        b.box(.9, 0, .42, 1.06, .03, .58)                                              # base plate
        b.tube([(.98, .64, .5), (1.04, .7, .5), (1.1, .7, .5)], .03, 10, True)        # pintle arm to PIV
        b.cyl((1.1, .68, .5), (1.1, .74, .5), .045, .045, 14)                          # pintle socket (yaw bearing)
        b.cyl((.98, 1.6, .9), (.98, 1.64, .9), .03, .03, 8)
    with b.S(AMMO, 3.5):
        b.box(.62, 0, .9, .92, .36, 1.3); b.box(.6, .36, .88, .94, .39, 1.32)          # can + lid
        b.tube([(.66, .39, 1.1), (.66, .45, 1.1), (.88, .45, 1.1), (.88, .39, 1.1)], .012, 6, False)
    # ---- cockpit: seats, panel, glare shield, consoles, sticks ----
    with b.S(PSEAT, 1.6):
        for x in (.47, -.47):
            b.box(x - .24, .25, 2.62, x + .24, .36, 3.1); b.box(x - .25, .36, 2.5, x + .25, 1.25, 2.62)   # pan + armoured back
            b.box(x - .14, 1.25, 2.52, x + .14, 1.42, 2.6)                                                     # headrest
            b.box(x - .2, 0, 2.7, x + .2, .25, 3.0)
    with b.S(COCK, 1.6):
        b.box(-.8, .55, 3.55, .8, 1.12, 3.68)                                           # instrument panel
        b.hexa([(-.8, 1.1, 3.5), (.8, 1.1, 3.5), (-.8, 1.16, 3.52), (.8, 1.16, 3.52), (-.52, .92, 4.02), (.52, .92, 4.02), (-.52, .97, 4.02), (.52, .97, 4.02)])  # glare shield
        b.box(-.17, 0, 2.75, .17, .7, 3.55)                                             # centre console
        b.box(-.4, 1.56, 2.45, .4, 1.63, 3.1)                                           # overhead panel
        b.box(-.58, 0, 3.6, .58, .55, 3.82)                                             # pedal well face
        for x in (.47, -.47):
            b.cyl((x, 0, 3.15), (x, .62, 3.25), .018, .014, 8); b.cyl((x, .6, 3.24), (x, .68, 3.27), .03, .03, 8)   # cyclic
            b.cyl((x + .27 * (1 if x > 0 else -1), .25, 2.75), (x + .27 * (1 if x > 0 else -1), .48, 3.05), .02, .02, 8)  # collective
    with b.S(SCREEN, 1.8):
        for x in (-.6, -.3, .0, .3, .6):
            b.box(x - .13, .74, 3.545, x + .13, 1.04, 3.552)                             # MFD faces
    # ---- door frame rails, handholds, steps ----
    with b.S(MBARE, 1.4):
        b.box(1.13, 1.64, -2.85, 1.2, 1.69, 1.62)                                       # upper door track
        b.box(1.12, -.06, -2.85, 1.24, -.01, 1.62)                                      # lower door track
        b.tube([(1.12, 1.4, -.7), (1.2, 1.4, -.72), (1.2, 1.0, -.72), (1.12, 1.0, -.7)], .014, 8, False)   # grab handle
    with b.S(HULL, 1.4):
        for s in (1, -1):
            b.box(s * 1.17 if s > 0 else -1.27, .02, 2.75, s * 1.27 if s > 0 else -1.17, .06, 3.05)   # cockpit step
            b.box(s * 1.1 if s > 0 else -1.2, 1.25, 2.3, s * 1.2 if s > 0 else -1.1, 1.28, 2.42)       # door handle
    # ---- engine cowl, intakes, exhausts, mast, fairings ----
    CK = [[-2.3, .2, .12, 1.86, 2.5], [-1.6, .62, .32, 1.92, 3], [1.4, .66, .34, 1.92, 3], [2.1, .3, .18, 1.86, 2.5]]
    with b.S(HULL, 1.0):
        b.lathe(span(-2.3, 2.1, 16), lambda z: kf(CK, z), 32, cap=True)
        b.lathe(span(-4.6, -2.0, 8), lambda z: [lerp(.08, .2, smooth(-4.6, -2.2, z)), lerp(.06, .12, smooth(-4.6, -2.2, z)), lerp(1.68, 1.86, smooth(-4.6, -2.2, z)), 2.5], 14, cap=True)  # drive-shaft fairing start
        b.lathe(span(-8.9, -4.4, 10), lambda z: [.075, .06, kf(K, z)[2] + kf(K, z)[1] - .01, 2.4], 12, cap=True)   # tail shaft cover on the boom
    for s in (1, -1):
        with b.S(MDARK, 1.2):
            b.cyl((s * .44, 1.98, 1.8), (s * .48, 1.98, 1.62), .2, .17, 18)              # intake lip
        with b.S(SCREENMESH, 1.2):
            b.disc((s * .47, 1.98, 1.66), (s * .3, 0, 1), .165, 18, .006)
        with b.S(EXH, 1.2):
            b.cyl((s * .45, 1.95, -1.85), (s * .78, 2.06, -2.65), .15, .18, 18, cap=False)
            b.cyl((s * .44, 1.95, -1.82), (s * .76, 2.06, -2.62), .13, .16, 18, cap=False)
            b.cyl((s * .76, 2.06, -2.62), (s * .74, 2.055, -2.58), .16, .13, 18, cap=False)
            b.disc((s * .5, 1.965, -1.97), (s * .33, .11, -.8), .13, 16, .01)
    with b.S(MDARK, 1.4):
        b.cyl((0, 2.15, .3), (0, 2.5, .3), .14, .12, 16)                                   # mast
        b.cyl((0, 2.32, .3), (0, 2.38, .3), .3, .3, 24)                                     # stationary swashplate
        for k in range(3):
            a = k * 2 * PI / 3; b.box(.27 * math.cos(a) - .02, 2.2, .3 + .27 * math.sin(a) - .02, .27 * math.cos(a) + .02, 2.37, .3 + .27 * math.sin(a) + .02)  # actuators
        b.cyl((0, 2.22, .3), (0, 2.3, .3), .34, .28, 24)
    with b.S(HULL, 1.0):
        b.lathe(span(-.35, .95, 8), lambda z: [lerp(.48, .36, abs(z - .3) / .65) * math.sqrt(max(.05, 1 - ((z - .3) / .66) ** 2)), .08, 2.29, 2.4], 20, cap=True)  # mast base fairing
    # ---- sponsons + main gear, nose gear ----
    for s in (1, -1):
        with b.S(HULL, 1.0):                                                       # streamlined sponson pod (gear bay)
            b.lathe(span(-1.3, 1.4, 12), lambda zz, s=s: [.3 * math.sqrt(max(.03, 1 - ((zz - .05) / 1.36) ** 4)), .22 * math.sqrt(max(.03, 1 - ((zz - .05) / 1.36) ** 4)) + .02,
                                                         -.22, 2.6, s * 1.28], 18, cap=True)
            b.hexa([(s * 1.0, -.38, -1.0), (s * 1.3, -.4, -.95), (s * 1.0, .0, -1.05), (s * 1.3, -.05, -.98),
                    (s * 1.0, -.38, 1.2), (s * 1.3, -.4, 1.15), (s * 1.0, .0, 1.25), (s * 1.3, -.05, 1.2)])   # fairing to the hull
        with b.S(RUBBER, 1.2):
            b.cyl((s * 1.33, -.88, .15), (s * 1.55, -.88, .15), .33, .33, 28)
        with b.S(MBARE, 1.2):
            b.cyl((s * 1.3, -.88, .15), (s * 1.58, -.88, .15), .2, .2, 20)                 # hub
            b.cyl((s * 1.3, -.36, .15), (s * 1.42, -.86, .15), .055, .05, 12)              # oleo
            b.cyl((s * 1.25, -.4, -.25), (s * 1.4, -.84, .1), .035, .035, 10)              # drag brace
    with b.S(RUBBER, 1.2):
        for x in (-.1, .1):
            b.cyl((x - .07, -.92, 3.35), (x + .07, -.92, 3.35), .24, .24, 24)
    with b.S(MBARE, 1.2):
        b.cyl((-.2, -.92, 3.35), (.2, -.92, 3.35), .03, .03, 10)
        b.cyl((0, -.35, 3.25), (0, -.9, 3.35), .05, .045, 12)
        b.cyl((-.15, -.4, 3.0), (0, -.75, 3.3), .025, .025, 8)
    # ---- tail: fin, stabilisers, tail gearbox fairing, skid ----
    with b.S(HULL, .9):
        b.airfoil(((.0, 1.38, -8.85), (0, 0, -.9), (1, 0, 0), .16), ((0, 3.15, -9.95), (0, 0, -.45), (1, 0, 0), .16), nchord=10)
        b.airfoil(((.0, 3.13, -9.9), (0, 0, -.55), (1, 0, 0), .14), ((0, 3.15, -9.93), (0, 0, -.5), (1, 0, 0), .1), nchord=6)
        for s in (1, -1):
            b.airfoil(((s * .15, 1.42, -8.05), (0, 0, -.7), (0, 1, 0), .11), ((s * 1.6, 1.46, -8.3), (0, 0, -.5), (0, 1, 0), .1), nchord=8)
            b.box(*((1.56, 1.3, -8.85, 1.62, 1.65, -8.2) if s > 0 else (-1.62, 1.3, -8.85, -1.56, 1.65, -8.2)))   # end plates
        b.lathe(span(-10.25, -9.6, 6), lambda z: [.13 * math.sqrt(max(.02, 1 - ((z + 9.93) / .34) ** 2)), .16 * math.sqrt(max(.02, 1 - ((z + 9.93) / .34) ** 2)), 2.55, 2.2, -.06], 14, cap=True)  # 90° gearbox fairing
    with b.S(MBARE, 1.0):
        b.tube([(0, 1.25, -9.0), (0, 1.0, -9.35), (0, .98, -9.75)], .03, 8, True)          # tail skid
        b.cyl((-.06, 2.55, -9.95), (-.13, 2.55, -9.95), .06, .05, 12)                       # TR output shaft
    # ---- nose details: FLIR, pitots, wire cutters, wipers ----
    with b.S(FLIR, 1.6):
        b.cyl((0, -.06, 3.82), (0, -.12, 3.82), .1, .1, 16)
        b.ball((0, -.24, 3.82), .16, 10)
    with b.S(MBARE, 1.6):
        for s in (1, -1):
            b.cyl((s * .6, .5, 4.0), (s * .45, .5, 4.5), .016, .012, 8)
            b.cyl((s * .47, .5, 4.45), (s * .44, .5, 4.85), .008, .006, 6)
        b.hexa([(-.012, 1.6, 3.2), (.012, 1.6, 3.2), (-.012, 1.95, 3.0), (.012, 1.95, 3.0), (-.012, 1.6, 3.32), (.012, 1.6, 3.32), (-.012, 1.95, 3.05), (.012, 1.95, 3.05)])  # upper cutter
    with b.S(MDARK, 1.6):
        for x in (-.4, .4):
            b.cyl((x, 1.35, 3.9), (x * 1.05, 1.51, 3.62), .008, .008, 6)                   # wipers
    # ---- antennas, sensors, dispensers, lights ----
    with b.S(MDARK, 1.0):
        for z in (-6.0, -7.6):
            b.hexa([(-.01, kf(K, z)[2] + kf(K, z)[1] - .02, z + .2), (.01, kf(K, z)[2] + kf(K, z)[1] - .02, z + .2), (-.006, kf(K, z)[2] + kf(K, z)[1] + .22, z - .05), (.006, kf(K, z)[2] + kf(K, z)[1] + .22, z - .05),
                    (-.01, kf(K, z)[2] + kf(K, z)[1] - .02, z - .15), (.01, kf(K, z)[2] + kf(K, z)[1] - .02, z - .15), (-.006, kf(K, z)[2] + kf(K, z)[1] + .22, z - .12), (.006, kf(K, z)[2] + kf(K, z)[1] + .22, z - .12)])
        for z in (-.6, -2.0):
            b.hexa([(-.012, -.36, z + .2), (.012, -.36, z + .2), (-.008, -.58, z - .05), (.008, -.58, z - .05), (-.012, -.36, z - .2), (.012, -.36, z - .2), (-.008, -.58, z - .14), (.008, -.58, z - .14)])
        b.cyl((0, 1.85, 2.8), (.0, 2.2, 2.65), .012, .006, 6)                                 # whip
        b.cyl((0, 2.24, -1.2), (0, 2.28, -1.2), .07, .06, 14)                                 # GPS
        for s in (1, -1):
            b.box(*((.95, .05, -3.3, 1.02, .35, -2.9) if s > 0 else (-1.02, .05, -3.3, -.95, .35, -2.9)))   # flare dispensers
        for p, d in (((.66, .3, 3.85), (1, 0, 1)), ((-.66, .3, 3.85), (-1, 0, 1)), ((.22, 1.15, -9.35), (1, 0, -1)), ((-.22, 1.15, -9.35), (-1, 0, -1))):
            d = Vector(d).normalized(); b.cyl(p, Vector(p) + d * .06, .045, .04, 12)           # RWR / MAWS sensors
    with b.S(MBARE, 1.0):
        b.cyl((-.35, -.3, 2.55), (-.35, -.42, 2.55), .1, .1, 16); b.ball((-.35, -.44, 2.55), .1, 8)   # searchlight
    with b.S(NAVR, 1.0):
        b.ball((1.58, -.2, .9), .04, 6)
    with b.S(NAVG, 1.0):
        b.ball((-1.58, -.2, .9), .04, 6)
    with b.S(NAVW, 1.0):
        b.ball((0, 1.55, -10.38), .035, 6)
    with b.S(BEACON, 1.0):
        b.ball((0, 3.18, -9.85), .05, 6); b.ball((0, -.44, -1.6), .05, 6)
    with b.S(NAVG, 1.0):
        for s in (1, -1):
            b.box(*((.1, 2.3, -9.75, .11, 2.95, -9.68) if s > 0 else (-.11, 2.3, -9.75, -.1, 2.95, -9.68)))   # formation strips
            for z in (-5.2, -7.0):
                y = kf(K, z)[2]; w = kf(K, z)[0]
                b.box(*((w - .01, y - .03, z - .3, w + .005, y + .03, z) if s > 0 else (-w - .005, y - .03, z - .3, -w + .01, y + .03, z)))

    # ══ moving parts ══
    # main rotor (pivot HUB): 4 blades R 7.8, chord .52, LE toward +(Y x r)
    r = A.part('part_main_rotor', pivot=HUB, bevel=.006, seg=1, angle=40, model=False)
    with r.S(MDARK, .8):
        r.cyl((0, -.14, 0), (0, .16, 0), .3, .26, 24)                       # hub body
        r.cyl((0, .16, 0), (0, .3, 0), .2, .08, 20)                         # dome
        r.cyl((0, -.36, 0), (0, -.14, 0), .11, .13, 16)                     # shaft extension
        r.cyl((0, -.22, 0), (0, -.17, 0), .27, .27, 24)                      # rotating swashplate
        for k in range(4):
            with r.xf(trs((0, 0, 0), k * PI / 2)):
                r.box(-.12, -.08, .2, .12, .1, .62)                         # yoke arm
                r.cyl((0, .01, .42), (0, .01, .6), .1, .1, 16)              # elastomeric bearing
                r.box(-.1, -.06, .6, .1, .08, .95)                          # blade grip
                r.box(.1, -.04, .7, .22, .0, .78)                           # pitch horn
                r.cyl((.2, -.02, .74), (.2, -.22, .3), .012, .012, 6)       # pitch link
                r.box(-.07, -.1, .3, .07, -.07, .6)                         # droop stop
    with r.S(BLADE, .35):
        for k in range(4):
            with r.xf(trs((0, 0, 0), k * PI / 2)):
                c = .52; dr = lambda z: -.012 * z
                r.airfoil(((c * .3, dr(.9), .9), (-c, 0, 0), (0, 1, 0), .14), ((c * .3, dr(6.95), 6.95), (-c, 0, 0), (0, 1, 0), .1), nchord=9)
                r.airfoil(((c * .3, dr(6.95), 6.95), (-c, 0, 0), (0, 1, 0), .1), ((c * .3 - .22, dr(7.8) - .03, 7.8), (-c * .45, 0, 0), (0, 1, 0), .09), nchord=9)
    # tail rotor (pivot TRH): axis X, 4 blades R 1.45, chord .2, LE toward (-X x r)
    t = A.part('part_tail_rotor', pivot=TRH, bevel=.003, seg=1, angle=40, model=False)
    with t.S(MDARK, 1.0):
        t.cyl((.03, 0, 0), (-.12, 0, 0), .11, .09, 16)
        t.cyl((-.12, 0, 0), (-.18, 0, 0), .06, .02, 12)
    with t.S(TAILBLADE, .7):
        for k in range(4):
            with t.xf(Matrix.Rotation(-k * PI / 2, 4, 'X')):
                c = .2
                t.airfoil(((-.07, .1, -c * .3), (0, 0, c), (1, 0, 0), .12), ((-.07, 1.45, -c * .3), (0, 0, c), (1, 0, 0), .1), nchord=6)
    # sliding door (pivot = centre of the opening at the hull side; node placed in the OPEN position like today)
    d = A.part('part_door', pivot=(1.25, .8, .465 - DOOR_SLIDE), bevel=.006, seg=1, angle=40)
    with d.xf(trs((0, 0, -DOOR_SLIDE))):
        with d.S(HULL, 1.5):
            Zd = span(-.66, 1.59, 14); Ad = [a for a in angles(60) if -.2 < sec(0)[2] + sec(0)[1] * sq(math.sin(a), sec(0)[3]) - .8 < 1.7 and math.cos(a) > 0]
            Ad = [a for a in Ad if -.04 <= sec(0)[2] + sec(0)[1] * sq(math.sin(a), sec(0)[3]) <= 1.66]
            ring_d = lambda z, off: [Vector((w * sq(math.cos(a), e) + off, yc + h * sq(math.sin(a), e), z)) for a in Ad for w, h, yc, e in [sec(0)]]
            Po = [ring_d(z, .055) for z in Zd]; Pi = [ring_d(z, .02) for z in Zd]
            win = lambda c: -.25 < c.z < .45 and .82 < c.y < 1.3
            Vd, Fd, skd = d.grid(Po, wrap=False, skip=lambda c, i, j: win(c))
            Vdi, Fdi, _ = d.grid(Pi, wrap=False, flip=True, skip=lambda c, i, j: win(c))
            for f in Fdi: f[d.L_sid] = IPANEL
            nI, nJ = len(Zd), len(Ad)
            for i in range(nI - 1):                                        # rims (top/bottom)
                for j in (0, nJ - 1):
                    q = [Vd[i][j], Vd[i + 1][j], Vdi[i + 1][j], Vdi[i][j]]; d.f(q if j == 0 else q[::-1])
            for i in (0, nI - 1):
                for j in range(nJ - 1):
                    q = [Vd[i][j], Vdi[i][j], Vdi[i][j + 1], Vd[i][j + 1]]; d.f(q if i == 0 else q[::-1])
            for (i, j) in skd:                                             # window jamb
                for (a, bb, ni, nj2) in (((i, j), (i, j + 1), i - 1, j), ((i + 1, j), (i + 1, j + 1), i + 1, j), ((i, j), (i + 1, j), i, j - 1), ((i, j + 1), (i + 1, j + 1), i, j + 1)):
                    if (ni, nj2) in skd: continue
                    q = [Vd[a[0]][a[1]], Vd[bb[0]][bb[1]], Vdi[bb[0]][bb[1]], Vdi[a[0]][a[1]]]; fa = d.f(q)
                    if fa:
                        fa.normal_update(); cc = (Po[i][j] + Po[i + 1][j + 1]) * .5
                        if fa.normal.dot(cc - (q[0].co + q[1].co) * .5) < 0: fa.normal_flip()
        with d.S(GLASS, 1.0):
            for (i, j) in skd:
                d.f([Vd[i][j], Vd[i][j + 1], Vd[i + 1][j + 1], Vd[i + 1][j]])
        with d.S(MBARE, 1.5):
            d.tube([(1.27, 1.1, 1.3), (1.31, 1.1, 1.3), (1.31, .8, 1.3), (1.27, .8, 1.3)], .012, 8, False)   # outer handle
            for z in (-.55, 1.45):
                d.box(1.12, 1.6, z - .04, 1.2, 1.66, z + .04); d.box(1.12, -.04, z - .04, 1.2, .02, z + .04)  # rollers
    # M134 (pivot PIV; local +Z = muzzle; default aim = +X out of the door, gun up = heli up)
    g = A.part('part_gun', pivot=PIV, rot=trs((0, 0, 0), PI / 2).to_3x3(), bevel=.002, seg=1, angle=40, model=False)
    with g.S(GUN, 6.0):
        g.cyl((0, 0, -.26), (0, 0, .07), .072, .072, 24)                     # rotor / bolt housing
        g.cyl((0, 0, .07), (0, 0, .13), .072, .066, 24)                      # front bearing
        g.box(-.06, .02, -.27, .06, .085, -.02)                              # receiver top
        g.box(.05, -.05, -.24, .14, .045, -.04)                              # feeder / delinker (left)
        g.box(.06, -.04, -.04, .12, .03, .02)
        g.cyl((-.085, .01, -.24), (-.085, .01, .0), .042, .042, 18)          # drive motor (right)
        g.cyl((-.085, .01, .0), (-.085, .01, .03), .03, .03, 12)
        g.box(-.035, -.12, -.17, .035, -.065, .02)                           # cradle
        g.cyl((0, -.12, -.07), (0, -.2, -.07), .032, .032, 14)               # yaw pintle
        g.box(-.075, -.075, -.3, .075, .075, -.26)                           # rear plate
        g.box(-.13, -.01, -.37, .13, .03, -.31)                              # grip crossbar
        for sx in (1, -1):
            g.cyl((sx * .115, -.07, -.355), (sx * .115, .1, -.355), .019, .019, 12)   # spade grips
            g.cyl((sx * .115, .1, -.355), (sx * .115, .115, -.355), .022, .016, 12)
        g.box(-.06, .065, -.375, .06, .085, -.355)                           # butterfly trigger
        g.box(-.022, .085, -.2, .022, .1, -.05)                              # sight rail
        g.box(-.03, .1, -.18, .03, .15, -.11)                                # reflex sight body
        g.box(-.03, .15, -.18, .03, .155, -.11)
    with g.S(MBARE, 4.0):
        for zz in (-.2, -.1):
            g.cyl((.0, .074, zz), (.0, .086, zz), .012, .012, 8)             # housing screws
    with g.S(AMMO, 4.0):
        g.tube([(.13, -.02, -.14), (.2, -.08, -.18), (.24, -.25, -.22), (.2, -.42, -.28)], .036, 10, True)   # flexible feed chute
    with g.S(GLASS, 1.0):
        g.box(-.02, .105, -.121, .02, .135, -.119)
    gb = A.part('part_gun_barrels', pivot=(0, 0, .1), bevel=.0015, seg=1, angle=40, model=False, parent='part_gun')
    with gb.S(GBARREL, 6.0):
        for i in range(6):
            a = i / 6 * 2 * PI; x, y = math.cos(a) * .038, math.sin(a) * .038
            gb.cyl((x, y, 0), (x, y, .62), .011, .0105, 10)
        for zc, rr in ((.0, .06), (.29, .056), (.595, .053)):
            gb.cyl((0, 0, zc - .015), (0, 0, zc + .015), rr, rr, 20)
        gb.cyl((0, 0, -.06), (0, 0, -.015), .055, .055, 20)
    # ══ anchors (game frame) ══
    Ry90 = trs((0, 0, 0), PI / 2).to_3x3()
    A.anchor('rotor_hub', HUB); A.anchor('tail_rotor_hub', TRH)
    A.anchor('gun_pivot', PIV, rot=Ry90); A.anchor('gun_eye', EYE)
    A.anchor('muzzle', (0, 0, .74), parent='part_gun')
    A.anchor('gunner_eye', (0, .36, -.66), parent='part_gun')
    A.anchor('door_ground', (1.95, -1.12, .45)); A.anchor('door_opening', (1.2, .8, .465))
    for i, p in enumerate(SEAT): A.anchor('seat_%d' % i, p, rot=Ry90)
    for i, z in enumerate((-1.8, -.7, .4, 1.5)): A.anchor('seat_%d' % (3 + i), (-.84, .47, z), rot=Ry90)
    A.anchor('cabin_cam', (.5, 1.12, -.3)); A.anchor('fire', (.6, 2.3, -2.7)); A.anchor('smoke_damage', (0, 1.8, -2))
    A.anchor('name_tag', (0, 4.2, 0))
    for i, z in enumerate((-1.6, 0.0, 1.6)): A.anchor('light_cabin_%d' % i, (0, 1.55, z))
    A.anchor('light_nav_red', (1.58, -.2, .9)); A.anchor('light_nav_green', (-1.58, -.2, .9)); A.anchor('light_tail_white', (0, 1.55, -10.38))
    A.anchor('light_beacon_top', (0, 3.18, -9.85)); A.anchor('light_beacon_bottom', (0, -.44, -1.6)); A.anchor('light_search', (-.35, -.55, 2.55))
    A.anchor('exhaust_l', (.76, 2.06, -2.62), d=(.33, .1, -.94)); A.anchor('exhaust_r', (-.76, 2.06, -2.62), d=(-.33, .1, -.94))


# ══════════════════════════════════════════════ painter ══════════════════════════════════════════════
def paint(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); h = np.zeros(n, np.float32)
    emit = np.zeros((n, 3), np.float32)
    nz1 = fbm(P, 1.3, 4); nz2 = fbm(P, 7, 3, seed=3); nzf = fbm(P, 40, 2, seed=5)
    ext = T.m(HULL, RADOME)
    # ---- exterior paint: ROK Army olive drab, low-contrast two-tone, per-panel tone, sun fade ----
    od = hexc('3c4430'); od2 = hexc('2e3527'); belly = hexc('474e3f')
    camo = sstep(.55, .62, fbm(P * [1, .8, .45], .55, 3, seed=11))
    c = mix(np.tile(od, (n, 1)), np.tile(od2, (n, 1)), camo * .85)
    c = mix(c, np.tile(belly, (n, 1)), sstep(.0, -.35, y) * .6)
    panel_tone = cellhash(P + [.13, .07, .31], .9, 2) * .12 - .06
    c = c * (1 + panel_tone[:, None] + (nz1[:, None] - .5) * .18)
    fade = np.clip(N[:, 1], 0, 1) ** 2 * sstep(.3, .7, fbm(P, 2.2, 3, seed=9)) * .22
    c = mix(c, c * 1.35 + .012, fade)
    base[ext] = c[ext]; rough[ext] = (.58 + .14 * nz2 + panel_tone * .5)[ext]
    rad = T.m(RADOME); base[rad] = hexc('34372f') * (0.9 + .2 * nz1[rad, None]); rough[rad] = .5
    # panel lines: stations (z planes), waterlines (y planes), buttock lines (x planes)
    ZP = [-9.2, -8.4, -7.5, -6.6, -5.7, -4.8, -4.15, -3.55, -2.95, -2.5, -1.9, -1.25, -.62, 1.55, 2.2, 2.45, 3.45, 3.95, 4.32, -2.3, -1.6, -.4, .7, 1.4, 2.1]
    YP = [-.25, .2, 1.68, 1.75, 2.0]
    XP = [-.62, .62, -1.05, 1.05]
    lz, _, _ = plane_lines(P, N, 2, ZP, .0045, T.ts); ly, _, _ = plane_lines(P, N, 1, YP, .0045, T.ts); lx, _, _ = plane_lines(P, N, 0, XP, .0045, T.ts)
    cab = (z > -2.6) & (z < 2.3) & (y > -.3) & (y < 1.7)
    ly = ly * ~(cab & (y > .3) & (y < 1.66))                                          # keep cabin sides clean except door outlines
    seams = np.clip(lz + ly * (z < 4.3) + lx * (y > 1.6), 0, 1) * ext
    ang = np.arctan2(y - .75, x)
    riv = rivet_rows(P, N, 2, [p for p in ZP if p < -2.4 or p > 2.3], ang * 1.0, .012, .038, .0048, T.ts) + rivet_rows(P, N, 1, [-.25, 1.75], z, .012, .04, .0048, T.ts)
    riv = np.clip(riv, 0, 1) * ext
    h -= seams * .0012; h += riv * .0006
    # hatches / doors (outlines, fasteners) — local 2D per side: port u=-z, starboard u=+z
    hatch = np.zeros(n, np.float32)
    def side_rect(s, z0, z1, y0, y1, r=.03, fast=True):
        sel = (np.sign(x) == s) & (np.abs(N[:, 0]) > .25)
        oc, sd = rect_outline(z, y, z0, z1, y0, y1, .005, T.ts, r)
        out = oc * sel
        if fast:
            for cz in (z0 + .035, z1 - .035):
                for cy in (y0 + .035, y1 - .035):
                    rr = np.hypot(z - cz, y - cy); out = np.maximum(out, np.clip(1 - (rr / .008) ** 2, 0, 1) * sel * .7)
        return out
    for s in (1, -1):
        hatch += side_rect(s, 2.45, 3.45, -.2, 1.62, .08)                                # cockpit doors
        hatch += side_rect(s, 3.6, 4.15, .05, .45, .03)                                  # avionics bays
        hatch += side_rect(s, -1.8, -.55, 1.72, 2.2, .03); hatch += side_rect(s, -.45, 1.3, 1.72, 2.25, .03)   # cowl access
        hatch += side_rect(s, -3.9, -3.3, .5, .95, .03)                                  # aft equipment bay
    hatch += side_rect(-1, -.62, 1.55, -.02, 1.62, .05, False)                           # starboard cabin door (closed)
    hatch = np.clip(hatch, 0, 1) * ext
    h -= hatch * .0014
    # walkway: non-slip on the cabin roof each side of the cowl
    walk = ext & (N[:, 1] > .7) & (np.abs(x) > .45) & (np.abs(x) < .95) & (z > -1.8) & (z < 1.6)
    base[walk] = hexc('26292a') * (.85 + .3 * nzf[walk, None]); rough[walk] = .85; h += walk * nzf * .0004
    # ---- markings ----
    def side_uv(s):
        return (-z if s > 0 else z), y
    mk = np.zeros((n, 3), np.float32); mka = np.zeros(n, np.float32)
    white = hexc('c9c9bf'); black = hexc('141514'); red = hexc('a1161c'); blue = hexc('0d2a6b'); yellow = hexc('c9a020')
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .4)
        u, v = side_uv(s)
        # taegeuk roundel on the tail boom
        cu = (-1 if s > 0 else 1) * -6.2; cv = 1.33; R = .24
        du, dv = u - cu, v - cv; rr = np.hypot(du, dv)
        disc = sel & (rr < R * 1.2)
        tg = np.where(dv > 0, 1, 0); tg = np.where(np.hypot(du + R / 2, dv) < R / 2, 1, tg); tg = np.where(np.hypot(du - R / 2, dv) < R / 2, 0, tg)
        cc = np.where((rr < R)[:, None], np.where(tg[:, None] == 1, red, blue), np.where((rr < R * 1.1)[:, None], white, blue))
        mk[disc] = cc[disc]; mka[disc] = 1
        # '육군' on the aft cabin, unit number 808 on the nose, serial on the fin, ROK ARMY on the boom
        t1 = text_mask(u, v, '육군', (-1 if s > 0 else 1) * -3.05, .55, .26, .15, T.ts) * sel
        t2 = text_mask(u, v, '808', (-1 if s > 0 else 1) * 3.95, .8, .2, .16, T.ts) * sel
        t3 = text_mask(u, v, 'ROK ARMY', (-1 if s > 0 else 1) * -5.05, 1.36, .12, .15, T.ts) * sel
        t4 = text_mask(u, v, '10-808', (-1 if s > 0 else 1) * -9.55, 2.35, .15, .15, T.ts) * sel
        t5 = text_mask(u, v, 'DANGER', (-1 if s > 0 else 1) * -8.6, 1.95, .065, .15, T.ts) * sel * (s < 0)
        for t, cl in ((t1, white), (t2, white), (t3, black), (t4, black), (t5, red)):
            on = t > .01; mk[on] = mix(mk[on], np.tile(cl, (on.sum(), 1)), t[on]) if False else (mk[on] * (1 - t[on, None]) * mka[on, None] + cl * t[on, None]) / np.maximum(mka[on, None] * (1 - t[on, None]) + t[on, None], 1e-4)
            mka[on] = np.maximum(mka[on], t[on])
        # rescue arrow (yellow) pointing to the canopy release on the nose
        ra = sel & (np.abs(v - .25) < .03) & (np.abs(u - (-1 if s > 0 else 1) * 3.0) < .22); mk[ra] = yellow; mka[ra] = 1
    # tail-rotor warning stripes on the boom near the fin (both sides)
    st = ext & (z < -8.55) & (z > -9.05) & (y > 1.2) & (y < 1.7) & (np.abs(N[:, 0]) > .3)
    stripes = ((z * 8 + y * 8) % 1.0) < .5
    mk[st] = np.where(stripes[st, None], yellow, black); mka[st] = 1
    # NO STEP on stabilisers / sponsons (top)
    top = ext & (N[:, 1] > .6)
    for (cx, cz) in ((1.0, -8.45), (-1.0, -8.45), (1.33, .1), (-1.33, .1)):
        t = text_mask(z - cz, -(x - cx) if cx > 0 else (x - cx), 'NO STEP', 0, 0, .05, .16, T.ts) * top * (np.abs(x - cx) < .3) * (np.abs(z - cz) < .3)
        on = t > .01; mk[on] = black; mka[on] = np.maximum(mka[on], t[on] * .9)
    base = mix(base, mk, mka * .93 * ext); rough = mix(rough, rough * .9, mka)
    # ---- glass frames / interior panel variants ----
    for sid_, colr, rg, mt in ((MDARK, hexc('1f2120'), .45, .5), (MBARE, hexc('7b7f80'), .35, .85), (RUBBER, hexc('111111'), .9, 0), (FLIR, hexc('2c2f2c'), .45, .2),
                               (EXH, hexc('2a2622'), .55, .7), (SCREENMESH, hexc('0d0d0d'), .7, .6), (BLADE, hexc('262926'), .68, .0), (TAILBLADE, hexc('262926'), .62, 0),
                               (GUN, hexc('141516'), .42, .6), (GBARREL, hexc('2a2b2c'), .32, .9), (AMMO, hexc('3a4129'), .6, 0), (NET, hexc('3f4532'), .9, 0),
                               (IFRAME, hexc('7d807c'), .52, .55), (IPANEL, hexc('7d8477'), .62, 0), (IWALL, hexc('939a8d'), .85, 0), (IFLOOR, hexc('46484a'), .78, 0),
                               (FABRIC, hexc('7a2621'), .9, 0), (COCK, hexc('1c1e1f'), .7, 0), (PSEAT, hexc('2a2c2b'), .75, 0), (KIT, hexc('3a4130'), .7, 0),
                               (NAVR, hexc('ff2a20'), .2, 0), (NAVG, hexc('30ff60'), .2, 0), (NAVW, hexc('ffffff'), .2, 0), (BEACON, hexc('ff2020'), .2, 0),
                               (LRED, hexc('ff3020'), .3, 0), (SCREEN, hexc('050806'), .15, 0), (GLASS, hexc('0a0d0f'), .05, 0)):
        m = T.m(sid_)
        if m.any():
            base[m] = colr * (0.88 + .24 * nz2[m, None]); rough[m] = rg + .1 * (nz2[m] - .5); metal[m] = mt
    # exhaust heat tint + soot
    ex = T.m(EXH); base[ex] = mix(base[ex], np.tile(hexc('5a4630'), (ex.sum(), 1)), sstep(.4, .8, nz1[ex]) * .5)
    # rotor blades: yellow tips + metal erosion strip at the leading edge (from local coords: radial distance)
    bl = T.m(BLADE)
    if bl.any():
        q = P[bl] - np.array(HUB, np.float32); rad_ = np.hypot(q[:, 0], q[:, 2])
        tip = (rad_ > 7.35) & (rad_ < 7.6); base[np.nonzero(bl)[0][tip]] = yellow
        # leading edge: point is on the +(Y x r) side -> erosion strip where the blade surface faces the motion
        rd = np.stack([q[:, 0], np.zeros_like(rad_), q[:, 2]], 1) / np.maximum(rad_[:, None], 1e-3); mv = np.cross(np.array([0, 1, 0], np.float32), rd)
        le = (np.sum(N[bl] * mv, 1) > .75) & (rad_ > 2.0)
        ii = np.nonzero(bl)[0][le]; base[ii] = hexc('8d8f8d'); metal[ii] = .9; rough[ii] = .3
    tb = T.m(TAILBLADE)
    if tb.any():
        q = P[tb] - np.array(TRH, np.float32); rad_ = np.hypot(q[:, 1], q[:, 2]); ii = np.nonzero(tb)[0]
        band = ((rad_ > .95) & (rad_ < 1.12)) | (rad_ > 1.3); base[ii[band]] = np.where(((rad_[band] > 1.3))[:, None], hexc('a1161c'), hexc('d0d0c8'))
    # ---- interior detail ----
    iw = T.m(IWALL)
    if iw.any():   # quilted insulation blankets: pillows in (z, arc) with stitched seams
        ii = np.nonzero(iw)[0]; a = np.arctan2(y[ii] - .73, x[ii]) * 1.1; zz = z[ii]
        qu = (zz / .32) % 1.0; qv = (a / .3) % 1.0
        pillow = np.sin(qu * PI) ** .5 * np.sin(qv * PI) ** .5
        h[ii] += pillow * .006
        seam = (np.minimum(np.minimum(qu, 1 - qu) * .32, np.minimum(qv, 1 - qv) * .3) < .006)
        base[ii] *= (.86 + .14 * pillow)[:, None]; base[ii[seam]] *= .7
    fl = T.m(IFLOOR)
    if fl.any():   # anti-slip panels with lighter worn walking path + scuffs
        ii = np.nonzero(fl)[0]
        h[ii] += sstep(.5, .7, fbm(P[ii], 160, 2, seed=8)) * .0005
        path = np.exp(-((x[ii] - .45) / .35) ** 2) * (z[ii] < 1.6)
        base[ii] = mix(base[ii], np.tile(hexc('5a5c58'), (len(ii), 1)), path * sstep(.35, .75, fbm(P[ii], 4, 3, seed=2)) * .6)
        fpl, _, _ = plane_lines(P[ii], N[ii], 2, [-1.6, -.62, .45, 1.55], .004, T.ts[ii]); h[ii] -= fpl * .001
    fb = T.m(FABRIC)
    if fb.any():   # woven nylon
        ii = np.nonzero(fb)[0]; w1 = np.sin((z[ii] + y[ii]) * 2 * PI / .006); w2 = np.sin((x[ii] - y[ii]) * 2 * PI / .006)
        h[ii] += (w1 * w2) * .0002
    ip = T.m(IPANEL, KIT)
    if ip.any():   # placards on bulkheads
        ii = np.nonzero(ip)[0]
        u2, v2 = -x[ii], y[ii]
        fr = (z[ii] > 2.1) & (z[ii] < 2.25)
        t = text_mask(u2, v2, 'NO SMOKING', .0, 1.6, .035, .16, T.ts[ii]) * fr
        t += text_mask(u2, v2, '808', .62, 1.4, .06, .16, T.ts[ii]) * fr
        re = (z[ii] < -2.4)
        t += text_mask(x[ii], v2, 'EMERGENCY EXIT', 0, 1.62, .04, .15, T.ts[ii]) * re
        base[ii] = mix(base[ii], np.tile(hexc('c8c6b8'), (len(ii), 1)), np.clip(t, 0, 1))
        # first aid cross
        fa = (x[ii] < -.6) & (x[ii] > -.95) & (y[ii] > 1.0) & (y[ii] < 1.25) & (z[ii] > -2.36)
        cu, cv = x[ii] + .775, y[ii] - 1.125
        cross = fa & (((np.abs(cu) < .03) & (np.abs(cv) < .08)) | ((np.abs(cv) < .03) & (np.abs(cu) < .08)))
        sq_ = fa & (np.abs(cu) < .1) & (np.abs(cv) < .1)
        base[ii[sq_]] = hexc('d8d8d0'); base[ii[cross]] = hexc('b0141a')
    kt = T.m(KIT)
    if kt.any():   # red extinguisher
        ii = np.nonzero(kt)[0]; ex_ = (np.hypot(x[ii] - .85, z[ii] + 2.38) < .09) & (y[ii] < .72)
        base[ii[ex_]] = hexc('9a1a14'); rough[ii[ex_]] = .35
    am = T.m(AMMO)
    if am.any():
        ii = np.nonzero(am)[0]; t = text_mask(-z[ii], y[ii], '7.62MM', -1.1, .2, .05, .16, T.ts[ii]) * (x[ii] > .9)
        base[ii] = mix(base[ii], np.tile(hexc('c9b54a'), (len(ii), 1)), t)
    # cockpit screens (emissive): attitude indicator / map / engine page / nav, with bezels
    sc = T.m(SCREEN)
    if sc.any():
        ii = np.nonzero(sc)[0]; xs, ys = x[ii], y[ii]
        k = np.clip(np.rint((xs + .72) / .36), 0, 4).astype(int); cx = -.72 + k * .36; lu = (xs - cx) / .14; lv = (ys - .89) / .15
        col_ = np.zeros((len(ii), 3), np.float32)
        border = (np.abs(lu) > .9) | (np.abs(lv) > .88)
        hz = (lv + lu * .12) > 0                                                             # attitude: sky / ground
        att = np.where(hz[:, None], hexc('1d4f8a'), hexc('5b3a1a')) * 1.0
        att += (np.abs(lv + lu * .12) < .02)[:, None] * 1.5 + ((np.abs(lu) < .25) & (np.abs(lv) < .015))[:, None] * np.array([1.5, 1.3, 0])
        mp = hexc('041006') + (sstep(.47, .5, fbm(np.stack([xs * 30, ys * 30, k * 3.0], 1), 1, 3)) * (1 - sstep(.5, .53, fbm(np.stack([xs * 30, ys * 30, k * 3.0], 1), 1, 3))))[:, None] * np.array([.2, 1.2, .3])
        eng = hexc('020302') + ((np.abs(np.hypot(lu + .45, lv) - .35) < .05) | (np.abs(np.hypot(lu - .45, lv) - .35) < .05))[:, None] * np.array([.2, 1.0, .25]) \
            + ((np.abs(lu - .45 * np.sign(lu)) < .02) & (lv > 0) & (lv < .3))[:, None] * np.array([1.3, .9, .1])
        page = np.where((k == 1) | (k == 3), 0, np.where(k == 2, 1, 2))
        col_ = np.where((page == 0)[:, None], att, np.where((page == 1)[:, None], mp, eng))
        col_ = np.where(border[:, None], 0, col_)
        emit[ii] = col_ * 1.2; base[ii] = hexc('050505'); rough[ii] = .12
    for sid_, e in ((NAVR, (4, .2, .1)), (NAVG, (.2, 4, .6)), (NAVW, (4, 4, 4)), (BEACON, (5, .2, .1)), (LRED, (3.5, .25, .12))):
        m = T.m(sid_); emit[m] = e
    # ---- weathering ----
    # exhaust soot: plume from each exhaust exit streaming aft along the cowl / boom top
    for s in (1, -1):
        ex0 = np.array([s * .76, 2.06, -2.62], np.float32); dz = np.clip(ex0[2] - z, 0, 6)
        lat = np.hypot(x - (ex0[0] + s * dz * .05), (y - (ex0[1] - dz * .07)) * 1.3)
        soot = np.exp(-(lat / (.12 + dz * .09)) ** 2) * (z < ex0[2] + .1) * np.exp(-dz / 3.0) * (.6 + .6 * nz2)
        k_ = np.clip(soot, 0, 1) * ext; base = base * (1 - .75 * k_[:, None]); rough = rough + .15 * k_
    # oil / hydraulic streaks running aft and down from the transmission deck and panel seams
    streak_n = fbm(P * [14, 2.2, .35], 1, 4, seed=21)
    oil = sstep(.62, .78, streak_n) * sstep(1.0, 1.9, y) * ext * (z < .5)
    base = base * (1 - .45 * oil[:, None]); rough = rough - .25 * oil
    rain = sstep(.6, .75, fbm(P * [9, .9, 9], 1, 3, seed=33)) * ext * (np.abs(N[:, 1]) < .6)
    base = mix(base, base * 1.15, rain * .35)
    # dust/mud on lower body and gear, dirt in cavities (AO), grime gradient
    dust = sstep(.1, -.7, y) * (.5 + .5 * nz1) * (~T.m(GLASS, SCREEN, LRED, NAVR, NAVG, NAVW, BEACON))
    dustc = hexc('6b5f48')
    base = mix(base, np.tile(dustc, (n, 1)), np.clip(dust * .55, 0, .7)); rough = rough + dust * .2
    cav = np.clip((1 - T.ao) * 1.1, 0, 1) * np.where(T.m(*INTERIOR), .55, 1.0)
    base = base * (1 - .5 * cav[:, None]); rough = rough + .15 * cav
    # edge wear: paint chips to primer / bare metal on exposed edges, heavier around the door and steps
    wear_zone = 1 + 2.5 * ((x > .9) & (z > -1.0) & (z < 1.8) & (y < 1.8)) + 1.5 * (y < -.2)
    chip = sstep(.45, .75, T.edge * (.5 + .9 * fbm(P, 18, 3, seed=4)) * wear_zone)
    painted = T.m(HULL, IPANEL, IFRAME, AMMO, KIT, IFLOOR, COCK, PSEAT, RADOME)
    chip = chip * painted
    base = mix(base, np.tile(hexc('8c8d88'), (n, 1)), chip * .8); metal = np.maximum(metal, chip * .75); rough = mix(rough, np.full(n, .38, np.float32), chip)
    scr = sstep(.7, .78, fbm(P * [1, 1, 6], 30, 2, seed=12)) * (T.m(IFLOOR) | (T.m(HULL) & (y < .1) & (x > .9)))
    base = mix(base, base * 1.6 + .03, scr * .5)
    glass_m = T.m(GLASS); base[glass_m] = hexc('0a0d0f'); rough[glass_m] = .05; metal[glass_m] = 0
    emitm = (emit.sum(1) > 0); base[emitm] = np.maximum(base[emitm], emit[emitm] / 6)
    T.base, T.rough, T.metal, T.height, T.emit = base, np.clip(rough, .05, 1), np.clip(metal, 0, 1), h, emit


if __name__ == '__main__':
    A = Asset('tka_kh', res=2048, emissive=True, glass=dict(tint=(.03, .04, .045), alpha=.32, rough=.03), ao_dist=.7, ao_samples=24,
              normal_strength=1.0, lod_ratio=.24, lod_drop_sids=INTERIOR,
              replaces="mod_tkwair.js buildHeli() l.131-210: meshes 'tka_kh' (hull + interior), 'tka_kr' (main rotor), 'tka_ktr' (tail rotor), 'tka_g' (M134), 'tka_gb' (barrels)",
              notes=("Origin = cabin floor centre, +Z nose, +X port (open door side). Bounds/hardpoints identical to today. "
                     "part_main_rotor spins about local Y (game: trs(HUB, rot)); part_tail_rotor spins about local X (game: trs(TRH,0,trot)); "
                     "part_door is placed OPEN (as drawn today); closed = node.position.z + 2.15 (slides along +Z); "
                     "part_gun pivot = PIV, local +Z = muzzle, default aim = +X (yaw 0 in the game's dl formula), replace its rotation by frame(piv,dw,hu); "
                     "part_gun_barrels rolls about local Z (rate spin*70 rad/s). Glass = separate transparent material (alpha .32, double-sided). "
                     "Interior: shell + jambs, 10 troop seats, quilted insulation, red dome lights (emissive), cargo net, cockpit with 5 emissive MFDs. "
                     "LOD drops the interior."),
              legacy={'tka_kh': 'tka_kh_body', 'tka_kr': 'part_main_rotor', 'tka_ktr': 'part_tail_rotor', 'tka_g': 'part_gun', 'tka_gb': 'part_gun_barrels'})
    A.glass_sids = {GLASS}
    A.run(build, paint, dict(cam_pos=(13.5, 4.8, 10.5), target=(0, .9, -2.4), fov=44, ground=-1.21, ground_col=(.16, .17, .11),
              views=[('_gunner_in', (.44, 1.16, .5), (-1.0, .8, .95), 78), ('_gunner_fwd', (.44, 1.16, .2), (-.2, .9, 2.6), 75), ('_gunner_out', (.44, 1.16, .5), (6, -1.2, 1.5), 68)]))
