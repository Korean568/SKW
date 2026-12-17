# airliner_cabin.py — SKW story 1 narrow-body airliner cabin hero kit (mod_cabin.js build(): seats, overhead bins + PSU, oxygen masks,
# window cells, lav / galley monuments): 1k maps.
# games: skw
# budget: 30000 1.0
# maps: 1k
# Cabin frame = the code's plane space: origin = cabin floor centre, +Z nose, +X port; fuselage axis y CY .6, outer skin R 1.98,
# lining RI 1.8, seat pitch PZ .8 (row r at z = Z1 11.6 - (r-1) .8), seat columns SX A 1.46 B .98 C .5 | D -.5 E -.98 F -1.46.
# Nodes (EMPTY + '<node>_mesh'):
#   seat_row       3-seat unit (economy, 3-3): origin = floor under the middle seat (B / E), +Z forward; seats at x -.48 / 0 / +.48,
#                  armrests at +-.24 / +-.72 (code seat geometry, reclined 12 deg back); place at (+-.98, 0, row z), yaw 0 (the unit is
#                  symmetric, both sides use it unmirrored).  IFE screens use material 'ife_screen' (plain factor: swap emissive for S.tv)
#   seat_row_lod1  the same unit, ~1.3 k triangles (rows beyond ~6 m)
#   bin            overhead bin module, PORT side, 1.6 m long (2 doors), centred on z 0: bin, door lip latch, PSU strip under it (2 units at
#                  z +-.4: reading lights, gaspers, call button, signs, mask door) and the half ceiling panel to the centreline + cove light
#                  (material 'cove_light' emissive).  Origin = cabin floor centre.  Starboard = the same node with yaw PI.  Code: place
#                  module k at z = Z1 + .22 - .4 - 1.6 k (PSU centres on the code's mask points row z + .22)
#   oxygen_mask    3 drop masks (code cup(): cups at x (k-1) .3, hanging .47 below), hoses, reservoir bags, open PSU flap; origin = the PSU
#                  mask door centre (code [s .98, 1.625, row z + .22]); translate +Y .8 to stow (code p.y + (1 - masks) .8)
#   window_bezel   one window cell (code `cells`): lining panel with the window reveal, dust pane, outer pane, exterior skin with forged
#                  frame; origin = cabin floor centre, cell centred on z 0 at the port window (angle AC .24 about (0, CY)).  Starboard = yaw PI
#   window_shade   the sliding shade of one cell, closed; open by translating along (-sin AC, cos AC, 0) = (-.238, .971, 0) up to .4 m
#   galley         forward PORT monument (code lav block [1.02, 1.06, 13.17] half [.72, 1.07, .72]): cart bays + 2 carts, ovens, boiler,
#                  standard units; origin cabin floor centre, block centred on z 0 (place at z 13.17), faces aft (-Z).  Aft = yaw PI at z -13.17
#   lav            forward STARBOARD lavatory monument, bifold door, occupancy sign (same frame / placement as galley, x -1.74..-.3)
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import village_house as V
from village_house import A, K, bpy, bmesh, Vector, PI, bx, surf, rbox, hide, both

CY, R, RI, PZ, WP, AC, WA = .6, 1.98, 1.8, .8, 8 / 15, .24, .19
SXS = (-.48, 0.0, .48)


def sp(t, e): return math.copysign(abs(t) ** (2 / e), t)


def pill(g, name, c, h, e, mat, node, w=None, nu=16, nv=10, e2=None):
    """code pill(): superellipsoid centre c, half sizes h, exponent e (2 = ellipsoid, larger = boxier); w(p) deforms"""
    e2 = e2 or e
    def f(u, v):
        a = u * 2 * PI; b = (v - .5) * PI
        k = sp(math.cos(b), e2)
        p = [c[0] + h[0] * k * sp(math.cos(a), e), c[1] + h[1] * sp(math.sin(b), e2), c[2] + h[2] * k * sp(math.sin(a), e)]
        return tuple(w(p)) if w else tuple(p)
    ctr = tuple(w(list(c))) if w else tuple(c)
    return surf(g, name, f, nu, nv, mat, node, hint=lambda p: (p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2]))


def rc(p):
    """code rc(): seat back reclined 12 deg about (y .42, z -.24)"""
    y, z = p[1] - .42, p[2] + .24
    return [p[0], .42 + y * .978 + z * .208, -.24 + z * .978 - y * .208]


def seat(g, node, x0, lo=False):
    """one economy seat at x0 (code seat batch, enhanced)"""
    nu, nv = (8, 6) if lo else (14, 10)
    X = lambda w=None: (lambda p: (lambda q: [q[0] + x0, q[1], q[2]])(w(p) if w else p))
    pill(g, 'cush', [0, .385, .07], [.215, .068, .25], 3, 'seat_fabric', node, X(lambda p: [p[0], p[1] + .05 * p[2] + .012 * (1 - (p[0] / .215) ** 2) * (p[1] > .4), p[2]]), nu, nv)
    pill(g, 'back', [0, .8, -.27], [.21, .37, .05], 3.4, 'seat_fabric', node, X(lambda p: rc([p[0], p[1], p[2] + 1.1 * p[0] * p[0]])), nu, nv + 2)
    pill(g, 'head', [0, 1.1, -.25], [.15, .1, .045], 3, 'seat_fabric', node, X(lambda p: rc([p[0], p[1], p[2] + 2.4 * p[0] * p[0]])), 12 if not lo else 8, 8 if not lo else 6)
    pill(g, 'shell', [0, .76, -.325], [.218, .41, .03], 5, 'seat_shell', node, X(rc), 12 if lo else 16, 6 if lo else 10)
    if lo: return
    pill(g, 'cover', [0, 1.1, -.205], [.165, .085, .01], 4, 'head_cover', node, X(lambda p: rc([p[0], p[1], p[2] + 2.4 * p[0] * p[0]])), 10, 6)
    # IFE screen + bezel (code surf rc x +-.13, y .9..1.06, z -.36)
    ob = bx(g, 'ifeb', -.14, .89, -.37, .14, 1.07, -.352, 'seat_trim', node=node, bevel=.006, segs=2)
    g.deform(ob, lambda p: (lambda q: (q[0] + x0, q[1], q[2]))(rc(list(p))))
    ob = bx(g, 'ife', -.125, .905, -.374, .125, 1.055, -.369, 'ife_screen', node=node, bevel=0)
    g.deform(ob, lambda p: (lambda q: (q[0] + x0, q[1], q[2]))(rc(list(p))))
    ob = bx(g, 'usb', .09, .86, -.363, .12, .875, -.35, 'seat_trim', node=node, bevel=.002)
    g.deform(ob, lambda p: (lambda q: (q[0] + x0, q[1], q[2]))(rc(list(p))))
    # tray table + latch, seat pocket + safety card
    pill(g, 'tray', [0, .64, -.355], [.19, .1, .012], 6, 'seat_trim', node, X(rc), 10, 6)
    ob = bx(g, 'latch', -.02, .75, -.37, .02, .77, -.35, 'latch', node=node, bevel=.003)
    g.deform(ob, lambda p: (lambda q: (q[0] + x0, q[1], q[2]))(rc(list(p))))
    pill(g, 'pocket', [0, .4, -.33], [.18, .09, .024], 4, 'pocket', node, X(rc), 8, 6)
    ob = bx(g, 'card', -.1, .44, -.358, .06, .53, -.354, 'card', node=node, bevel=0)
    g.deform(ob, lambda p: (lambda q: (q[0] + x0, q[1], q[2]))(rc(list(p))))
    # seat pan, belt straps + buckle, life-vest pouch, baggage bar
    pill(g, 'pan', [0, .3, .04], [.22, .035, .24], 4, 'seat_frame', node, X(), 8, 4)
    for s in (-1, 1):
        ob = bx(g, 'belt', s * .2, .447, -.02, s * .04, .456, .025, 'belt', node=node, bevel=.002)
        g.deform(ob, lambda p: (p[0] + x0, p[1] + .05 * p[2] + .01 * (1 - (p[0] / .215) ** 2), p[2]))
    bx(g, 'buckle', x0 - .03, .452, -.02, x0 + .03, .468, .028, 'buckle', node=node, bevel=.003, segs=2)
    bx(g, 'vest', x0 - .14, .24, .2, x0 + .14, .29, .27, 'pocket', node=node, bevel=.01, segs=2)
    g.cyl('bar', (x0 - .22, .09, .27), (x0 + .22, .09, .27), .011, 'seat_metal', segs=8, node=node, bevel=0, bsegs=1)


def armrest(g, node, x, lo=False, aisle=False):
    """code armrest pill [x, .63, 0] [.024, .022, .2] + its pivot boss near the back"""
    pill(g, 'arm', [x, .632, -.01], [.026, .024, .21], 4, 'seat_trim', node, None, 10 if lo else 14, 6 if lo else 8)
    if lo: return
    pill(g, 'armp', [x, .655, -.01], [.022, .006, .17], 5, 'arm_pad', node, None, 10, 4)
    g.cyl('boss', (x - .03, .58, -.23), (x + .03, .58, -.23), .045, 'seat_frame', segs=14, node=node, bevel=.004, bsegs=1)
    g.cyl('ash', (x - .027, .6, -.12), (x + .027, .6, -.12), .012, 'seat_metal', segs=8, node=node, bevel=0, bsegs=1)
    if aisle:
        g.cyl('btn', (x + math.copysign(.026, x), .64, .1), (x + math.copysign(.03, x), .64, .1), .008, 'seat_metal', segs=8, node=node, bevel=0, bsegs=1)


def frame(g, node):
    """2 leg assemblies at x +-.45 with floor-track feet, front / rear beams, spreader tubes"""
    for x in (-.45, .45):
        g.tube('legf', [(x, .02, .22), (x, .15, .2), (x, .3, .16)], .016, 'seat_metal', node=node, res=6, smooth_path=True)
        g.tube('legr', [(x, .02, -.2), (x, .15, -.15), (x, .3, -.06)], .016, 'seat_metal', node=node, res=6, smooth_path=True)
        bx(g, 'shoe', x - .02, 0, -.26, x + .02, .025, .28, 'seat_metal', node=node, bevel=.004)
        for z in (-.2, .22): g.cyl('stud', (x, .025, z), (x, .035, z), .012, 'seat_metal', segs=8, node=node, bevel=0, bsegs=1)
        g.tube('legd', [(x, .03, .2), (x, .29, -.04)], .01, 'seat_metal', node=node, res=6)
    for z in (-.05, .16):
        g.cyl('beam', (-.72, .3, z), (.72, .3, z), .021, 'seat_metal', segs=10, node=node, bevel=0, bsegs=1)


def seat_row(g, node='seat_row', lo=False):
    for x in SXS: seat(g, node, x, lo)
    for x, a in ((-.72, True), (-.24, False), (.24, False), (.72, True)): armrest(g, node, x, lo, a)
    if not lo: frame(g, node)
    else:
        for x in (-.45, .45): bx(g, 'leg', x - .015, 0, -.2, x + .015, .3, .22, 'seat_metal', node=node, bevel=0)


# ──────────────────────────────── bins + PSU + ceiling ────────────────────────────────
BIN = [(1.5, 1.6), (1.4, 1.615), (.8, 1.63), (.64, 1.66), (.565, 1.8), (.56, 1.98), (.61, 2.09), (.54, 2.12), (.4, 2.14), (.15, 2.17), (0, 2.175)]


def bin_module(g, node='bin'):
    L2 = .8
    # PSU strip panel (x .8..1.2) and outboard bottom trim (lining side)
    for (xa, xb) in ((1.2, 1.5), (.64, .8)):
        surf(g, 'bbot', lambda u, v, xa=xa, xb=xb: (xa + (xb - xa) * u, 1.6 + (1.63 - 1.6) * (1 - (xa + (xb - xa) * u - .8) / .7) if xa > 1 else 1.63 + .03 * ((.8 - (xa + (xb - xa) * u)) / .16), -L2 + 2 * L2 * v),
             3, 2, 'bin_plastic', node, hint=(0, -1, 0), smooth=False)
    for zc in (-.4, .4):
        bx(g, 'psu', .8, 1.6, zc - .395, 1.2, 1.625, zc + .395, 'psu_grey', node=node, bevel=.004)
        for k, x in enumerate((.86, .98, 1.1)):                                       # reading lights + gaspers (one per seat)
            g.cyl('rl', (x, 1.6, zc + .1), (x, 1.594, zc + .1), .022, 'psu_dark', segs=12, node=node, bevel=.002, bsegs=1)
            g.cyl('rll', (x, 1.594, zc + .1), (x, 1.592, zc + .1), .016, 'lens', segs=12, node=node, bevel=0, bsegs=1)
            g.ylathe('gas', [(1.6, .028), (1.592, .028), (1.588, .02), (1.575, .014), (1.57, .0)], 'gasper', segs=12, c=(x, zc - .06), node=node, bevel=0)
            g.cyl('rlb', (x, 1.6, zc + .16), (x, 1.596, zc + .16), .007, 'psu_dark', segs=8, node=node, bevel=0, bsegs=1)
        g.cyl('call', (1.16, 1.6, zc + .16), (1.16, 1.595, zc + .16), .01, 'call_btn', segs=10, node=node, bevel=0, bsegs=1)
        bx(g, 'sign', .86, 1.592, zc - .27, 1.12, 1.6, zc - .17, 'sign_panel', node=node, bevel=.003)
        bx(g, 'mdoor', .8, 1.594, zc + .22, 1.2, 1.6, zc + .36, 'psu_grey', node=node, bevel=.002)
        bx(g, 'grill', .84, 1.596, zc - .38, 1.16, 1.6, zc - .3, 'psu_dark', node=node, bevel=.002)
    # doors: profile .64/1.66 -> .61/2.09 (2 doors .795 long), thick 2 cm, lip latch recess
    prof = BIN[3:7]
    fine = []
    for i in range(len(prof) - 1):
        for t in range(4): fine.append(tuple(prof[i][j] + (prof[i + 1][j] - prof[i][j]) * t / 4 for j in range(2)))
    fine.append(prof[-1])
    for zc in (-.4, .4):
        rows = []
        for z in (zc - .397, zc + .397):
            sec = [(x, y) for (x, y) in fine] + [(x + .025, y) for (x, y) in reversed(fine)]
            rows.append((z, sec))
        g.loft('door', rows, 'bin_door', node=node, bevel=.004, segs=2)
        bx(g, 'latch', .6, 1.695, zc - .09, .625, 1.73, zc + .09, 'latch', node=node, bevel=.004, segs=2)
        bx(g, 'latchr', .615, 1.69, zc - .1, .64, 1.735, zc + .1, 'psu_dark', node=node, bevel=.003)
        bx(g, 'plac', .5585, 1.86, zc - .12, .561, 1.9, zc + .12, 'bin_door', node=node, bevel=0)
    # bin box behind the doors (hidden mostly), end ribs, ceiling half panel + cove light
    surf(g, 'ceil', lambda u, v: (lambda p: (p[0], p[1], -L2 + 2 * L2 * v))(V_cr(BIN[6:], u)), 10, 2, 'ceiling', node, hint=(0, -1, 0))
    bx(g, 'cove', .5, 2.1, -L2 + .01, .56, 2.115, L2 - .01, 'cove_light', node=node, bevel=0)
    for z in (-L2, L2): bx(g, 'rib', .56, 1.6, z - .004, .66, 2.1, z + .004, 'psu_dark', node=node, bevel=.002)
    for z in (-.55, .55):
        g.cyl('dl', (.3, 2.162, z), (.3, 2.155, z), .035, 'psu_grey', segs=14, node=node, bevel=.002, bsegs=1)
        g.cyl('dll', (.3, 2.155, z), (.3, 2.153, z), .026, 'cove_light', segs=14, node=node, bevel=0, bsegs=1)


def V_cr(P, t):
    """polyline point at t (arc-length param) over P [(x, y)]"""
    L = [0.0]
    for i in range(1, len(P)): L.append(L[-1] + math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))
    s = t * L[-1]
    for i in range(1, len(P)):
        if s <= L[i] or i == len(P) - 1:
            f = (s - L[i - 1]) / max(L[i] - L[i - 1], 1e-9)
            return (P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f)


# ──────────────────────────────── oxygen masks ────────────────────────────────
def oxygen_mask(g, node='oxygen_mask'):
    bx(g, 'flap', -.2, -.15, -.07, .2, -.004, -.064, 'psu_grey', node=node, bevel=.003)
    g.cyl('hng', (-.2, -.003, -.068), (.2, -.003, -.068), .004, 'seat_metal', segs=6, node=node, bevel=0, bsegs=1)
    for k in range(3):
        A_ = Vector((.12 * (k - 1), -.55, -.84)).normalized()
        T = A_.cross(Vector((1, 0, 0))).normalized(); Q = T.cross(A_)
        C = Vector(((k - 1) * .3, -.47 + .03 * (k & 1), -.04))
        def cup(v, a, s=1.0, C=C, A_=A_, T=T, Q=Q):
            p = C + A_ * (.06 * v - .06) + Q * (.052 * s * math.cos(a)) + T * (.06 * s * math.sin(a))
            return (p.x, p.y, p.z)
        surf(g, 'cup', lambda u, v: cup(v, u * 2 * PI, math.sqrt(max(v, 1e-4))), 18, 6, 'mask_cup', node, hint=lambda p, C=C: (p[0] - C.x, p[1] - C.y + .02, p[2] - C.z))
        surf(g, 'cupi', lambda u, v: cup(v * .95, -u * 2 * PI, math.sqrt(max(v * .95, 1e-4)) * .93), 18, 4, 'mask_cup', node, hint=lambda p, C=C, A_=A_: tuple(A_))
        rim = [cup(1, a / 16 * 2 * PI) for a in range(16)]
        g.tube('rim', rim, .005, 'mask_rim', node=node, res=6, closed=True)
        strap = [cup(1, a / 6 * PI, 1.08 + .6 * math.sin(a / 6 * PI)) for a in range(7)]
        strap = [(p[0], p[1] - .07 * math.sin(i / 6 * PI), p[2]) for i, p in enumerate(strap)]
        g.tube('strap', strap, .0028, 'elastic', node=node, res=4, smooth_path=True)
        b = cup(0, 0, 0)
        bag = pill(g, 'bag', [b[0], b[1] + .075, b[2] + .012], [.042, .07, .014], 2.2, 'mask_bag', node, lambda p: [p[0], p[1], p[2] + .006 * math.sin(p[1] * 90 + p[0] * 60)], 10, 8)
        g.tube('hose', [((k - 1) * .12, -.01, .02), ((k - 1) * .12 + (b[0] - (k - 1) * .12) * .5, (b[1] + .145) * .5, .04), (b[0], b[1] + .145, b[2] + .012)], .003, 'hose', node=node, res=4, smooth_path=True)
        g.tube('lany', [((k - 1) * .1, -.01, -.03), (b[0], b[1] + .05, b[2] - .02)], .0012, 'elastic', node=node, res=4)


# ──────────────────────────────── window cell + shade ────────────────────────────────
def wp(z, a, r): return (r * math.cos(AC + a), CY + r * math.sin(AC + a), z)


def sq(u):
    t = (u * 4) % 4; k = int(t); f = (t - k) * 2 - 1
    return [(1, f), (-f, 1), (-1, -f), (f, -1)][k % 4]


def plate(g, name, r0, hz, ha, r1, kz, ka, mat, node, flip=False, nv=3, nu=48, tunnel=False):
    """code plate(): window-cell ring between the superellipse (hz, ha) at r0 and (kz, ka) at r1 (or the cell edge if kz = 0)"""
    def f(u, v):
        sx, sy = sq(u)
        x, y = sx * WP / 2, sy * WA
        k = (abs(x / hz) ** 4 + abs(y / ha) ** 4) ** -.25
        q = (abs(x / kz) ** 4 + abs(y / ka) ** 4) ** -.25 if kz else 1.0
        s = k + (q - k) * v
        return wp(x * s, y * s, r0 + (r1 - r0) * v)
    def hint(p):
        if tunnel:
            r = math.hypot(p[0], p[1] - CY); q = wp(0, 0, r)
            return (q[0] - p[0], q[1] - p[1], -p[2])
        dx, dy = p[0], p[1] - CY
        n = math.hypot(dx, dy)
        out = (dx / n, dy / n, 0.0)
        return tuple(-c for c in out) if not flip else out
    return surf(g, name, f, nu, nv, mat, node, hint=hint)


def pane(g, name, r, hz, ha, mat, node, inward=True, nu=24):
    def f(u, v):
        a = u * 2 * PI
        x = hz * sp(math.cos(a), 4) * v; y = ha * sp(math.sin(a), 4) * v
        return wp(x, y, r)
    return surf(g, name, f, nu, 3, mat, node, hint=lambda p: (lambda dx, dy, n: ((-dx / n, -dy / n, 0) if inward else (dx / n, dy / n, 0)))(p[0], p[1] - CY, math.hypot(p[0], p[1] - CY)))


def window_cell(g, node='window_bezel'):
    plate(g, 'lin', RI, .15, .11, RI, 0, 0, 'lining', node)                          # lining panel (inside face)
    plate(g, 'skin', R, .115, .085, R, 0, 0, 'skin_paint', node, flip=True)            # exterior skin cell
    plate(g, 'tun', RI, .15, .11, R - .01, .115, .085, 'reveal', node, flip=False, nv=5, tunnel=True)  # reveal tunnel
    plate(g, 'bez', RI - .012, .165, .122, RI, .15, .11, 'bezel', node, nv=2)            # raised bezel lip
    plate(g, 'frm', R + .004, .13, .097, R, .115, .085, 'frame_metal', node, flip=True, nv=2)   # forged window frame ring outside
    pane(g, 'dust', RI + .045, .14, .1, 'pane_inner', node, inward=True)
    pane(g, 'outer', R - .02, .118, .088, 'pane_outer', node, inward=False)
    pane(g, 'outeri', R - .022, .118, .088, 'pane_outer', node, inward=True)
    for k in range(6):                                                                    # frame bolts outside
        a = k / 6 * 2 * PI
        p = wp(.122 * sp(math.cos(a), 4), .092 * sp(math.sin(a), 4), R + .004)
        g.cyl('fb', p, (p[0] * 1.002, p[1] + (p[1] - CY) * .002, p[2]), .004, 'frame_metal', segs=6, node=node, bevel=0, bsegs=1)


def window_shade(g, node='window_shade'):
    def f(u, v):
        x = (u * 2 - 1) * .142; y = .105 - .21 * v
        return wp(x, y, RI + .03)
    surf(g, 'shade', f, 6, 6, 'shade', node, hint=lambda p: (lambda dx, dy, n: (-dx / n, -dy / n, 0))(p[0], p[1] - CY, math.hypot(p[0], p[1] - CY)))
    def f2(u, v):
        x = (u * 2 - 1) * .05; y = -.105 - .012 * v
        return wp(x, y, RI + .022)
    surf(g, 'tab', f2, 2, 1, 'seat_trim', node, hint=lambda p: (lambda dx, dy, n: (-dx / n, -dy / n, 0))(p[0], p[1] - CY, math.hypot(p[0], p[1] - CY)))


# ──────────────────────────────── galley + lav monuments ────────────────────────────────
def hull_x(y, r=1.78):
    d = r * r - (y - CY) ** 2
    return math.sqrt(max(d, 0.0))


def monument(g, node, side, mat):
    """block x .3..hull (side +1 port, -1 starboard), y 0..2.13, z -.72..+.72; outboard face follows the lining"""
    prof = [(.3, 0.0)]
    ys = [0.0, .3, .6, .9, 1.2, 1.5, 1.8, 2.13]
    for y in ys: prof.append((min(1.72, hull_x(y) - .02), y))
    prof.append((.3, 2.13))
    pts = [(side * x, y) for (x, y) in prof]
    if side < 0: pts = list(reversed(pts))
    rows = [(z, pts) for z in (-.72, .72)]
    return g.loft('mon', rows, mat, node=node, bevel=.008, segs=2)


def galley(g, node='galley'):
    monument(g, node, 1, 'laminate')
    zf = -.725
    for (x0, x1) in ((.36, .68), (.7, 1.02)):                                             # 2 full-size carts in their bays
        bx(g, 'bay', x0 - .01, 0, zf - .003, x1 + .01, 1.04, zf + .002, 'galley_dark', node=node, bevel=.003)
        bx(g, 'cart', x0 + .01, .02, zf - .03, x1 - .01, 1.02, zf + .3, 'cart', node=node, bevel=.008, segs=2)
        g.cyl('ch', (x0 + .05, .98, zf - .045), (x1 - .05, .98, zf - .045), .012, 'steel_b', segs=8, node=node, bevel=0, bsegs=1)
        for xx in (x0 + .05, x1 - .05): bx(g, 'chb', xx - .01, .96, zf - .045, xx + .01, .99, zf - .03, 'steel_b', node=node, bevel=.002)
        bx(g, 'brake', (x0 + x1) / 2 - .03, .03, zf - .04, (x0 + x1) / 2 + .03, .06, zf - .02, 'red_latch', node=node, bevel=.004)
        bx(g, 'card', x0 + .1, .7, zf - .032, x1 - .1, .82, zf - .029, 'placard', node=node, bevel=0)
        g.cyl('lk', ((x0 + x1) / 2, 1.06, zf - .02), ((x0 + x1) / 2, 1.06, zf - .05), .018, 'red_latch', segs=10, node=node, bevel=.003, bsegs=1)
    bx(g, 'work', .32, 1.04, zf - .12, 1.55, 1.08, zf + .25, 'steel_b', node=node, bevel=.006, segs=2)
    for (x0, x1, y0, y1, m) in ((.36, .84, 1.28, 1.7, 'oven'), (.86, 1.3, 1.28, 1.7, 'oven'), (.36, .64, 1.74, 2.08, 'unit'), (.66, .94, 1.74, 2.08, 'unit')):
        bx(g, 'box', x0, y0, zf - .03, x1, y1, zf + .02, 'steel_b' if m == 'oven' else 'laminate_d', node=node, bevel=.006, segs=2)
        if m == 'oven':
            bx(g, 'win', x0 + .06, y0 + .1, zf - .034, x1 - .06, y1 - .12, zf - .03, 'oven_glass', node=node, bevel=0)
            g.cyl('oh', (x0 + .05, y1 - .05, zf - .05), (x1 - .05, y1 - .05, zf - .05), .01, 'steel_b', segs=8, node=node, bevel=0, bsegs=1)
            for k in range(3): g.cyl('kn', (x1 - .05 - k * .05, y0 + .04, zf - .03), (x1 - .05 - k * .05, y0 + .04, zf - .045), .01, 'galley_dark', segs=8, node=node, bevel=0, bsegs=1)
        else:
            g.cyl('lt', ((x0 + x1) / 2, y0 + .04, zf - .03), ((x0 + x1) / 2, y0 + .04, zf - .05), .015, 'red_latch', segs=10, node=node, bevel=.003, bsegs=1)
    bx(g, 'boil', 1.2, 1.08, zf - .08, 1.5, 1.45, zf + .1, 'steel_b', node=node, bevel=.01, segs=2)            # water boiler / coffee maker
    g.cyl('jug', (1.35, 1.1, zf - .04), (1.35, 1.24, zf - .04), .06, 'galley_dark', segs=14, node=node, bevel=.004, bsegs=1)
    g.cyl('tap', (1.27, 1.38, zf - .08), (1.27, 1.31, zf - .12), .008, 'steel_b', segs=8, node=node, bevel=0, bsegs=1)
    for k in range(3):                                                                        # outboard standard containers
        y0 = .05 + k * .32
        bx(g, 'std', 1.05, y0, zf - .02, 1.5, y0 + .3, zf + .2, 'laminate_d', node=node, bevel=.006, segs=2)
        g.cyl('sl', (1.275, y0 + .15, zf - .02), (1.275, y0 + .15, zf - .045), .015, 'red_latch', segs=10, node=node, bevel=.003, bsegs=1)
    bx(g, 'curt', .3, 2.0, zf - .02, .36, 2.13, zf + .02, 'galley_dark', node=node, bevel=.003)


def lav(g, node='lav'):
    monument(g, node, -1, 'laminate')
    zf = -.725
    bx(g, 'df', -1.12, 0, zf - .015, -.38, 2.0, zf + .01, 'laminate_d', node=node, bevel=.004)
    for k in range(2):                                                                        # bifold door panels
        x0 = -1.09 + k * .35
        bx(g, 'dp', x0, .03, zf - .03, x0 + .34, 1.96, zf - .012, 'lav_door', node=node, bevel=.006, segs=2)
        bx(g, 'vent', x0 + .07, .08, zf - .032, x0 + .27, .2, zf - .028, 'galley_dark', node=node, bevel=.002)
    bx(g, 'ind', -1.0, 1.55, zf - .036, -.84, 1.6, zf - .03, 'lav_sign', node=node, bevel=.003)
    bx(g, 'sgn', -.9, 2.02, zf - .03, -.6, 2.11, zf - .015, 'lav_sign', node=node, bevel=.004)
    g.cyl('ashl', (-.5, 1.1, zf - .01), (-.5, 1.1, zf - .03), .03, 'steel_b', segs=12, node=node, bevel=.003, bsegs=1)
    bx(g, 'hdl', -.74, 1.0, zf - .06, -.71, 1.2, zf - .03, 'steel_b', node=node, bevel=.005)
    bx(g, 'bin', -.36, .1, zf - .02, -.31, 1.9, zf + .02, 'galley_dark', node=node, bevel=.003)


def materials(g):
    IN = dict(st=0, sun=0, dust=0, mud=0)
    g.define('seat_fabric', 'canvas', x4='fabric', c=(.012, .02, .055), r=.92, wc=(.03, .04, .08), wa=.25, g=.45, gc=(.01, .01, .012), mb=.25, kind='',
             pat=((.04, .06, .14), 26.0), hv=.1, **IN)
    g.define('head_cover', 'canvas', x4='fabric', c=(.62, .62, .6), r=.85, wa=0, g=.35, mb=.1, kind='', hv=.05, **IN)
    g.define('seat_shell', 'polymer', c=(.3, .31, .32), r=.42, wc=(.4, .41, .42), wr=.35, wa=.35, g=.45, gc=(.05, .05, .05), mb=.08, kind='stipple_fine', hv=.04, **IN)
    g.define('seat_trim', 'polymer', c=(.05, .05, .055), r=.45, wc=(.12, .12, .12), wr=.35, wa=.35, g=.4, **IN)
    g.define('arm_pad', 'rubber', x4='leather', c=(.02, .02, .022), r=.55, wa=.3, g=.4, kind='', **IN)
    g.define('seat_frame', 'polymer', c=(.03, .03, .032), r=.5, wa=.3, g=.5, **IN)
    g.define('seat_metal', 'painted_steel', c=(.14, .145, .15), r=.4, m=.0, wc=(.5, .5, .5), wm=1.0, wa=.55, g=.5, **IN)
    g.define('pocket', 'canvas', c=(.012, .014, .02), r=.9, wa=.1, g=.5, mb=.4, **IN)
    g.define('card', 'whitepl', c=(.55, .52, .4), r=.6, wa=0, g=.2, **IN)
    g.define('belt', 'canvas', c=(.06, .07, .09), r=.7, wa=0, g=.3, mb=.3, **IN)
    g.define('buckle', 'steel', c=(.6, .6, .6), r=.2, wa=.2, g=.3, **IN)
    g.define('latch', 'polymer', c=(.15, .15, .16), r=.4, **IN)
    g.define('bin_plastic', 'polymer', c=(.5, .5, .49), r=.5, wc=(.55, .55, .54), wr=.45, wa=.2, g=.4, gc=(.12, .11, .1), mb=.05, kind='stipple_fine', **IN)
    g.define('bin_door', 'polymer', c=(.56, .56, .55), r=.45, wc=(.6, .6, .6), wr=.4, wa=.2, g=.35, gc=(.15, .14, .13), mb=.05, kind='stipple_fine', hv=.03, **IN)
    g.define('ceiling', 'polymer', c=(.55, .55, .54), r=.55, wa=0, g=.25, mb=.04, kind='stipple_fine', **IN)
    g.define('psu_grey', 'polymer', c=(.3, .31, .32), r=.45, wa=.2, g=.4, mb=.05, **IN)
    g.define('psu_dark', 'polymer', c=(.04, .04, .045), r=.5, wa=.1, g=.3, **IN)
    g.define('gasper', 'steel', c=(.4, .4, .41), r=.25, wa=.2, g=.4, **IN)
    g.define('call_btn', 'whitepl', c=(.6, .6, .58), r=.3, **IN)
    g.define('sign_panel', 'polymer', c=(.03, .03, .035), r=.25, wa=0, g=.2, **IN)
    g.define('mask_cup', 'whitepl', c=(.62, .32, .02), r=.4, wa=0, g=.3, mb=.05, **IN)
    g.define('mask_rim', 'whitepl', c=(.66, .62, .45), r=.35, wa=0, g=.2, **IN)
    g.define('elastic', 'canvas', c=(.65, .65, .63), r=.8, wa=0, g=.2, **IN)
    g.define('lining', 'polymer', c=(.5, .5, .49), r=.6, wc=(.55, .55, .55), wr=.5, wa=.15, g=.35, gc=(.12, .11, .1), mb=.15, kind='stipple', **IN)
    g.define('reveal', 'polymer', c=(.48, .48, .47), r=.5, wa=.1, g=.5, gc=(.1, .09, .08), mb=.05, kind='stipple_fine', **IN)
    g.define('bezel', 'polymer', c=(.45, .45, .44), r=.4, wa=.2, g=.4, mb=.05, kind='stipple_fine', **IN)
    g.define('shade', 'polymer', c=(.6, .6, .59), r=.5, wa=.15, g=.3, mb=.08, kind='stipple_fine', **IN)
    g.define('skin_paint', 'paint_wht', c=(.68, .69, .7), r=.35, wc=(.5, .5, .52), wr=.3, wm=1.0, wa=.15, g=.3, gc=(.15, .15, .15), st=.4, stc=(.2, .2, .2), kind='',
             panels=(.5333, 1.2), rivet=.025)
    g.define('frame_metal', 'steel', c=(.35, .36, .37), r=.4, wa=.3, g=.5, st=.3)
    g.define('laminate', 'polymer', c=(.5, .47, .42), r=.45, wc=(.55, .52, .47), wr=.4, wa=.25, g=.45, gc=(.1, .09, .08), mb=.04, kind='stipple_fine', **IN)
    g.define('laminate_d', 'polymer', c=(.28, .27, .26), r=.45, wa=.3, g=.5, mb=.04, kind='stipple_fine', **IN)
    g.define('lav_door', 'polymer', c=(.5, .47, .42), r=.45, wa=.3, g=.5, mb=.04, kind='stipple_fine', **IN)
    g.define('lav_sign', 'polymer', c=(.03, .03, .035), r=.3, **IN)
    g.define('galley_dark', 'polymer', c=(.05, .05, .055), r=.5, wa=.2, g=.4, **IN)
    g.define('steel_b', 'steel', c=(.55, .55, .56), r=.32, wa=.25, g=.6, gc=(.05, .05, .05), kind='brushed', **IN)
    g.define('cart', 'steel', c=(.5, .5, .51), r=.38, wc=(.7, .7, .7), wa=.45, g=.6, gc=(.05, .05, .05), kind='brushed', **IN)
    g.define('red_latch', 'paint_red', c=(.4, .02, .015), r=.35, wa=.3, wc=(.6, .6, .6), wm=1.0, g=.4, **IN)
    g.define('placard', 'whitepl', c=(.6, .6, .58), r=.4, **IN)
    g.define('unit', 'polymer', c=(.3, .3, .3), r=.4, **IN)
    for m in ('ife_screen', 'lens', 'cove_light', 'pane_inner', 'pane_outer', 'oven_glass', 'mask_bag', 'hose'): g.define(m, 'emissive')


def build():
    g = K.Kit('airliner_cabin')
    materials(g)
    for nd in ('seat_row', 'seat_row_lod1', 'bin', 'window_bezel', 'window_shade', 'galley', 'lav'): g.pivot(nd, (0, 0, 0))
    g.pivot('oxygen_mask', (.98, 1.625, 0))
    seat_row(g, 'seat_row'); seat_row(g, 'seat_row_lod1', lo=True)
    bin_module(g); window_cell(g); window_shade(g); galley(g); lav(g)
    oxygen_mask_at(g)
    icons(g)
    g.finish()

    def custom():
        A.factor(g.mats['ife_screen'], (.004, .005, .006), rough=.08)
        A.emissive(g.mats['lens'], (1, .93, .8), .4, base=(.6, .6, .58))
        A.emissive(g.mats['cove_light'], (1.0, .95, .86), 2.2, base=(.8, .8, .78))
        A.factor(g.mats['pane_inner'], (.7, .72, .74), rough=.15, alpha=.18, blend=True)
        A.factor(g.mats['pane_outer'], (.12, .14, .15), rough=.05, alpha=.35, blend=True)
        A.factor(g.mats['oven_glass'], (.02, .02, .02), rough=.1)
        A.factor(g.mats['mask_bag'], (.8, .85, .88), rough=.3, alpha=.4, blend=True, double=True)
        A.factor(g.mats['hose'], (.75, .85, .9), rough=.25, alpha=.6, blend=True)
    V2 = [Vector((-.55, -1.0, .42)), Vector((.6, .9, .35)), Vector((-.15, -1.0, 1.0))]
    V3 = [Vector((.9, .5, -.3)), Vector((.4, .9, -.6))]
    A.run(g, bake_kw=dict(edge_r=.003, cav_d=.012, ao_d=.15, scale=.3), keep=('ife_screen', 'lens', 'cove_light', 'pane_inner', 'pane_outer', 'oven_glass', 'mask_bag', 'hose'),
          custom=custom,
          groups=[('seats', ['seat_row', 'seat_row_lod1'], [-.8, .8], V2), ('mon', ['galley', 'lav'], None, [Vector((-.6, 1.0, .35)), Vector((.5, 1.0, .5))])],
          close=[('c_seat', (0, .8, 0), (.25, .25, -1.0), 2.0, 30, hide(['bin', 'window_bezel', 'window_shade', 'galley', 'lav', 'oxygen_mask', 'seat_row_lod1'])),
                 ('c_seatf', (0, .7, 0), (.35, .35, 1.0), 2.0, 30, hide(['bin', 'window_bezel', 'window_shade', 'galley', 'lav', 'oxygen_mask', 'seat_row_lod1'])),
                 ('c_bin', (.8, 1.8, 0), (-.8, -.35, -.5), 1.8, 30, hide(['seat_row', 'seat_row_lod1', 'galley', 'lav'])),
                 ('c_win', (1.7, 1.03, 0), (-1.0, .15, -.35), 1.1, 35, hide(['seat_row', 'seat_row_lod1', 'galley', 'lav', 'oxygen_mask']))])


def oxygen_mask_at(g):
    """the mask node is authored around its pivot (.98, 1.625, 0): shift the authored geometry there"""
    n0 = len(g.objs)
    oxygen_mask(g)
    for o in g.objs[n0:]:
        g.deform(o[0], lambda p: (p[0] + .98, p[1] + 1.625, p[2]))


def icons(g):
    """baked stencils: PSU signs (no smoking / fasten belt), bin placards, lav sign, galley cart cards, exterior window-frame stencil"""
    ns = A.poly_img('ic_nosmk', [[(.15, .42), (.75, .42), (.75, .58), (.15, .58)], [(.78, .42), (.85, .42), (.85, .58), (.78, .58)]])
    for zc in (-.4, .4):
        A.decal(g, 'sign_panel', ns, (.93, 1.5915, zc - .22), (1, 0, 0), (0, 0, 1), .09, .09, col=(.75, .75, .72), depth=.006, wear=0, node='bin')
        bl = A.poly_img('ic_belt', [[(.1, .45), (.9, .45), (.9, .55), (.1, .55)], [(.42, .35), (.58, .35), (.58, .65), (.42, .65)]])
        A.decal(g, 'sign_panel', bl, (1.05, 1.5915, zc - .22), (1, 0, 0), (0, 0, 1), .09, .09, col=(.75, .75, .72), depth=.006, wear=0, node='bin')
    t, a = A.text_img('ac_bin', ['MAX 23 kg  최대 23 kg'], px=36, stencil=False)
    for zc in (-.4, .4):
        A.decal(g, 'bin_door', t, (.556, 1.88, zc), (0, 0, 1), (0, 1, 0), .22, .22 / a, col=(.1, .1, .1), depth=.01, wear=0, node='bin')
    t2, a2 = A.text_img('ac_lav', ['화장실  LAVATORY'], px=40, stencil=False)
    A.decal(g, 'lav_sign', t2, (-.75, 2.065, -.755), (-1, 0, 0), (0, 1, 0), .28, .28 / a2, col=(.85, .85, .8), depth=.01, wear=0, node='lav')
    t3, a3 = A.text_img('ac_ind', ['비었음 VACANT'], px=32, stencil=False)
    A.decal(g, 'lav_sign', t3, (-.92, 1.575, -.761), (-1, 0, 0), (0, 1, 0), .15, .15 / a3, col=(.2, .7, .25), depth=.01, wear=0, node='lav')
    t4, a4 = A.text_img('ac_cart', ['음료 BEVERAGE', 'CART 07'], px=32, stencil=False)
    A.decal(g, 'placard', t4, (.52, .76, -.756), (-1, 0, 0), (0, 1, 0), .18, .18 / a4, col=(.1, .1, .1), depth=.01, wear=.2, node='galley')
    A.decal(g, 'placard', t4, (.86, .76, -.756), (-1, 0, 0), (0, 1, 0), .18, .18 / a4, col=(.1, .1, .1), depth=.01, wear=.2, node='galley')
    t5, a5 = A.text_img('ac_seat', ['구명조끼는 좌석 밑에', 'LIFE VEST UNDER SEAT'], px=28, stencil=False)
    for x0 in SXS: A.decal(g, 'pocket', t5, (x0, .265, .271), (1, 0, 0), (0, 1, 0), .2, .2 / a5, col=(.55, .55, .5), depth=.01, wear=.2, node='seat_row')


if __name__ == '__main__':
    build()
