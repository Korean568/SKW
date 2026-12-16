# gear_plate.py — plate carrier (black cordura): front + back plate bags, cummerbund, padded shoulder straps, MOLLE rows,
# triple rifle-magazine pouch, radio pouch (upper left), drag handle. People part 5 (rok / mask / nk with the plate bit).
# games: tkw skw
# budget: 9000 0.3
# maps: 512
# Frame: chest bone 2 in the people bind pose (understand/people.md §1.2). Origin = J[2] = (0, 1.24, 0) model space,
# axes = model axes (+Z forward, +Y up, +X = the character's left). Metres. P11: matrix = boneWorld(2) = PAL[2] · T(J[2]).
# Fit (A3): every surface is built from the people body loft (mod_people body(): shirt rings + the 0.85 superellipse
# section) offset outward by the cloth bulk morph (≤ 7.2 mm) + 4 mm, so the torso of every kind/seed stays inside at the
# bind pose; the plate bags are rigid (vertical envelope of the chest ±6 cm) like real plates.
# Nodes: body only. LOD: gear_plate_lod0 / gear_plate_lod1.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import PI

g = K.Kit('gear_plate')
J2 = (0.0, 1.24, 0.0)
def L(p): return (p[0] - J2[0], p[1] - J2[1], p[2] - J2[2])

g.define('cordura', 'canvas', c=(.03, .031, .034), r=.86, wc=(.075, .075, .08), wr=.8, wa=.3, g=.55, mb=.5)
g.define('webbing', 'canvas', c=(.024, .025, .027), r=.8, wc=(.06, .06, .065), wa=.35, g=.5, mb=.55)
g.define('pad', 'canvas', c=(.026, .027, .03), r=.92, wc=(.05, .05, .055), wa=.2, g=.5, mb=.7)
g.define('buckle', 'polymer', c=(.02, .02, .022), r=.5, wa=.4)

# ------------------------------------------------------------------ people body loft (mod_people.js body(): shirt)
SHIRT = [(1.56, .05, .054, 0), (1.503, .052, .056, 0), (1.5, .066, .068, 0), (1.475, .08, .074, 0), (1.455, .135, .086, 0), (1.43, .19, .098, 0),
         (1.395, .186, .108, 0), (1.35, .172, .118, 0), (1.32, .172, .122, .01), (1.22, .164, .116, .005), (1.1, .158, .113, 0), (1.06, .148, .106, 0),
         (1.02, .156, .11, 0), (.93, .172, .122, 0)]
EXS, BULK = .85, .0072 + .004
def ring(y):
    R = SHIRT
    if y >= R[0][0]: return R[0][1:]
    if y <= R[-1][0]: return R[-1][1:]
    for a, b in zip(R, R[1:]):
        if b[0] <= y <= a[0]:
            t = (a[0] - y) / (a[0] - b[0]); return tuple(a[i] + (b[i] - a[i]) * t for i in (1, 2, 3))
def shirt_z(x, y, front=True):
    rx, rz, dz = ring(y)
    u = min(1.0, abs(x) / rx); s = u ** (1 / EXS); c = math.sqrt(max(0.0, 1 - s * s))
    return dz + (1 if front else -1) * rz * c ** EXS
def inside(x, y, z):
    rx, rz, dz = ring(y)
    if abs(x) >= rx: return False
    s = (abs(x) / rx) ** (1 / EXS); c = math.sqrt(max(0.0, 1 - s * s)); h = rz * c ** EXS
    return dz - h < z < dz + h
def env(x, y, front=True, span=.06):
    zs = [shirt_z(x, y + span * (k / 6 - 1), front) for k in range(13)]
    return max(zs) if front else min(zs)

def grid_mesh(name, G, mat, bevel=.0025, node='body'):
    """G[a][b] = (inner, outer) points (bind space) on an (na+1)x(nb+1) grid -> closed slab"""
    na, nb = len(G) - 1, len(G[0]) - 1
    V = []
    for col in G:
        for (pi, po) in col: V.append(L(pi)); V.append(L(po))
    def idx(a, b, s): return ((a * (nb + 1)) + b) * 2 + s
    F = []
    for a in range(na):
        for b in range(nb):
            F.append((idx(a, b, 1), idx(a + 1, b, 1), idx(a + 1, b + 1, 1), idx(a, b + 1, 1)))
            F.append((idx(a, b + 1, 0), idx(a + 1, b + 1, 0), idx(a + 1, b, 0), idx(a, b, 0)))
    for a in range(na):
        F.append((idx(a, 0, 0), idx(a + 1, 0, 0), idx(a + 1, 0, 1), idx(a, 0, 1)))
        F.append((idx(a, nb, 1), idx(a + 1, nb, 1), idx(a + 1, nb, 0), idx(a, nb, 0)))
    for b in range(nb):
        F.append((idx(0, b, 1), idx(0, b + 1, 1), idx(0, b + 1, 0), idx(0, b, 0)))
        F.append((idx(na, b, 0), idx(na, b + 1, 0), idx(na, b + 1, 1), idx(na, b, 1)))
    return g.mesh(name, V, F, mat, node=node, bevel=bevel, segs=2, smooth=True)

# ------------------------------------------------------------------ plate bags (rigid, vertical envelope of the chest)
TB = .024
def panel(front, y0, y1, hw, cut_y, cut_w, nx=16, ny=10):
    sgn = 1 if front else -1
    G = []
    for a in range(nx + 1):
        u = a / nx * 2 - 1
        col = []
        for b in range(ny + 1):
            y = y0 + (y1 - y0) * b / ny
            w = hw if y <= cut_y else hw - (hw - cut_w) * ((y - cut_y) / (y1 - cut_y)) ** 1.3
            x = u * w
            zi = env(x, y, front) + sgn * (BULK + .016 * min(1.0, max(0.0, (1.175 - y) / .1)) ** 1.5 * abs(u) ** 1.5)   # lower corners flare: waist twist clearance
            n = (-(env(x + .002, y, front) - env(x - .002, y, front)) / .004 * sgn, 0, 1)
            l = math.hypot(n[0], n[2]); n = (n[0] / l * sgn, 0, n[2] / l * sgn)
            col.append(((x + n[0] * .0, y, zi), (x + n[0] * TB, y, zi + n[2] * TB)))
        G.append(col)
    return G
FRONT = panel(True, 1.075, 1.405, .127, 1.335, .072)
BACK = panel(False, 1.06, 1.425, .13, 1.36, .085)
grid_mesh('front_bag', FRONT, 'cordura', bevel=.004)
grid_mesh('back_bag', BACK, 'cordura', bevel=.004)
def outer(G, x, y):                      # point + normal on a bag's outer face (bilinear lookup)
    na, nb = len(G) - 1, len(G[0]) - 1
    best = None
    for a in range(na + 1):
        for b in range(nb + 1):
            p = G[a][b][1]; d = (p[0] - x) ** 2 + (p[1] - y) ** 2
            if best is None or d < best[0]: best = (d, a, b)
    _, a, b = best
    a2 = min(na, a + 1) if a < na else a - 1
    pi, po = G[a][b]; n = tuple(po[i] - pi[i] for i in range(3)); l = math.sqrt(sum(v * v for v in n)); n = tuple(v / l for v in n)
    p = G[a][b][1]
    return (x, y, p[2] + (x - p[0]) * (-n[0] / n[2] if abs(n[2]) > .2 else 0)), n

# MOLLE rows (front lower half under the pouches is hidden; rows on the back bag)
def strip(G, y, h, x0, x1, t=.0016, mat='webbing', nx=6):
    col = []
    for a in range(nx + 1):
        x = x0 + (x1 - x0) * a / nx
        p0, n = outer(G, x, y - h); p1, _ = outer(G, x, y + h)
        col.append([((p0[0], p0[1], p0[2] - n[2] * .0006), (p0[0] + n[0] * t, p0[1], p0[2] + n[2] * t)),
                    ((p1[0], p1[1], p1[2] - n[2] * .0006), (p1[0] + n[0] * t, p1[1], p1[2] + n[2] * t))])
    return grid_mesh('molle', col, mat, bevel=0)
for y in (1.105, 1.145, 1.185, 1.225, 1.265, 1.305):
    strip(BACK, y, .0065, -.11, .11)
for y in (1.30, 1.34):
    strip(FRONT, y, .0065, -.105, .105)
# ID / velcro panel high on the front, drag handle on the back
strip(FRONT, 1.375, .014, -.045, .045, t=.002, mat='pad')
p, n = outer(BACK, 0, 1.418)
g.tube('drag_handle', [L((-.035, 1.405, p[2] + .002)), L((-.03, 1.43, p[2] - .012)), L((0, 1.437, p[2] - .016)), L((.03, 1.43, p[2] - .012)), L((.035, 1.405, p[2] + .002))],
       .0055, 'webbing', res=6, smooth_path=True)

# ------------------------------------------------------------------ cummerbund (both sides, from front bag edge to back bag edge)
def cummer(s):
    G = []
    na = 14
    for a in range(na + 1):
        col = []
        for b in range(6):
            y = 1.08 + (1.205 - 1.08) * b / 5
            rx, rz, dz = ring(y)
            ang = math.radians(-58 + (58 + 236) * a / na) if False else None
            th = math.radians(55 + (300 - 55) * a / na)                       # 55 deg (front, x>0 side) .. 305 (back)
            # point on the shirt section at angle th (superellipse), then offset outward
            sn, cs = math.sin(th), math.cos(th)
            x = s * rx * abs(sn) ** EXS
            z = dz + rz * math.copysign(abs(cs) ** EXS, cs)
            zr = (z - dz); l = math.hypot(x / rx, zr / rz) or 1
            nx_, nz_ = x / rx / rx, zr / rz / rz; ln = math.hypot(nx_, nz_); nx_, nz_ = nx_ / ln, nz_ / ln
            d0 = BULK + .0005
            yy = [y + k * .015 for k in (-1, 0, 1)]
            for y2 in yy:                                                    # keep clear of the section above / below
                r2 = ring(y2); d0 = max(d0, BULK + (r2[0] - rx) * abs(nx_) + (r2[1] - rz) * abs(nz_) * .8)
            col.append(((x + nx_ * d0, y, z + nz_ * d0), (x + nx_ * (d0 + .0065), y, z + nz_ * (d0 + .0065))))
        G.append(col)
    return G
for s in (1, -1):
    grid_mesh('cummerbund', cummer(s), 'cordura', bevel=.0015)
    for y in (1.105, 1.145, 1.185):        # elastic / MOLLE slots on the cummerbund
        th = math.radians(100)
        rx, rz, dz = ring(y)
        x = s * rx * abs(math.sin(th)) ** EXS; z = dz + rz * math.copysign(abs(math.cos(th)) ** EXS, math.cos(th))
        g.box('cb_tab', L((x + s * (BULK + .0075), y, z - .004)), (.0012, .0055, .03), 'webbing', bevel=.0004)

# ------------------------------------------------------------------ shoulder straps (padded), over the trapezius
def shoulder_pt(x, al, yc=1.355, zc=0.0):
    lo, hi = 0.0, .3
    for _ in range(30):
        m = (lo + hi) / 2
        if inside(x, yc + m * math.sin(al), zc + m * math.cos(al)): lo = m
        else: hi = m
    return (x, yc + lo * math.sin(al), zc + lo * math.cos(al)), lo
def strap(s):
    G = []
    xs = [.074, .084, .095, .106, .116]
    for x in xs:
        col = []
        for k in range(23):
            al = math.radians(-6 + 192 * k / 22)
            p, r = shoulder_pt(s * x, al)
            q, _ = shoulder_pt(s * x, al + .01)
            tdir = (0, q[1] - p[1], q[2] - p[2]); l = math.hypot(tdir[1], tdir[2]) or 1
            n = (0, -tdir[2] / l, tdir[1] / l)
            if n[1] * math.sin(al) + n[2] * math.cos(al) < 0: n = (0, -n[1], -n[2])
            d = BULK + .001
            col.append(((p[0], p[1] + n[1] * d, p[2] + n[2] * d), (p[0], p[1] + n[1] * (d + .009), p[2] + n[2] * (d + .009))))
        G.append(col)
    return G
for s in (1, -1):
    grid_mesh('strap', strap(s), 'pad', bevel=.0025)

# ------------------------------------------------------------------ pouches: triple rifle-mag pouch (front), radio pouch (upper left)
def pouch(x, y0, y1, hw, depth, flap=True, mat='cordura'):
    pc, n = outer(FRONT, x, (y0 + y1) / 2)
    z0 = pc[2] - .002
    g.box('pouch', L((x, (y0 + y1) / 2, z0 + depth / 2)), (hw, (y1 - y0) / 2, depth / 2), mat, bevel=.004, segs=2)
    if flap:
        g.box('flap', L((x, y1 - .001, z0 + depth / 2 + .0005)), (hw + .0018, .0055, depth / 2 + .0022), mat, bevel=.0025, segs=2)
        g.box('flap_tab', L((x, y1 - .016, z0 + depth + .0012)), (.011, .013, .0012), 'webbing', bevel=.0008, segs=1)
        g.box('flap_pull', L((x, y1 - .031, z0 + depth + .0016)), (.006, .004, .0016), 'buckle', bevel=.0008, segs=1)
for x in (-.074, 0.0, .074):
    pouch(x, 1.13, 1.262, .034, .025)
pouch(.098, 1.285, 1.372, .024, .024, flap=True)                         # radio pouch (character's left)
g.box('mag_panel', L((0, 1.196, outer(FRONT, 0, 1.196)[0][2] + .0012)), (.112, .07, .0012), 'webbing', bevel=.0006)
# side release buckles (cummerbund to front bag)
for s in (1, -1):
    p, n = outer(FRONT, s * .118, 1.14)
    g.box('buckle', L((s * .126, 1.14, p[2] - .006)), (.006, .014, .0045), 'buckle', bevel=.0012)

g.finish()
K.run(g, bake_kw=dict(edge_r=.0025, cav_d=.008, ao_d=.06), lod=dict(target=900, min_island=.006))
