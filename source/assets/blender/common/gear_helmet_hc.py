# gear_helmet_hc.py — high-cut ballistic helmet (FAST-style) of the ROK special forces (people hg 6: rok / mask), with NVG.
# games: tkw skw
# budget: 9000 0.25
# maps: 512
# Frame: head bone 4 in the people bind pose (understand/people.md §1.2). Origin = J[4] = (0, 1.57, .005) model space,
# axes = model axes (+Z forward / face, +Y up, +X = the character's left). Metres. P11 attaches it with
# matrix = boneWorld(4) = PAL[4] · T(J[4]) (rend.bone(P, 4, m)).
# Fit (A3, checked against the P10a loft dump): head2/head1 male + female heads incl. face width x1.05 and the ears stay
# inside the shell cavity; the rim follows the old loft helmet (front 1.5 cm above the brows, high cut over the ears,
# nape at the back); the chin strap continues as the face-shader strap (pmat3 "helmet chin strap") from the side fixtures.
# Nodes: body (shell, rubber trim, ARC rails, velcro, shroud, battery pack, strap stubs) ·
#   nvg = EMPTY at the mount hinge (0, .125, .14) + nvg_mesh: binocular night-vision device stowed (flipped UP);
#   rotate the EMPTY about its +X by about +1.9 rad to flip it down in front of the eyes; hide it (visible=false) when unused.
# LOD: gear_helmet_hc_lod0 (body + nvg) / gear_helmet_hc_lod1 (one static mesh, NVG stowed) — far people use lod1.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import PI

g = K.Kit('gear_helmet_hc')
J4 = (0.0, 1.57, .005)
def L(p): return (p[0] - J4[0], p[1] - J4[1], p[2] - J4[2])                # bind (model) -> head-bone local

g.define('shell', 'polymer', c=(.034, .035, .04), r=.46, wc=(.16, .16, .17), wr=.38, wa=.55, g=.55, mb=.08, kind='blotch')
g.define('velcro', 'canvas', c=(.03, .031, .034), r=.95, wc=(.06, .06, .065), wa=.25, g=.6, mb=.6)
g.define('rail', 'polymer', c=(.022, .022, .024), r=.55, wa=.5)
g.define('trim', 'rubber', c=(.018, .018, .019))
g.define('mount', 'anodized', c=(.02, .021, .024))
g.define('nvgbody', 'polymer', c=(.03, .031, .033), r=.62, kind='stipple')

# ------------------------------------------------------------------ shell surface (bind space)
CY, C_UP, C_DN, A, BF, BB, CZ, EX = 1.665, .122, .12, .106, .121, .122, .006, .9
T_SHELL = .0075
def S(u, e=EX): return math.copysign(abs(u) ** e, u)
def sstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def rim_y(th):                                   # lower edge height by direction (th 0 = front, PI = back)
    a = abs(math.degrees(math.atan2(math.sin(th), math.cos(th))))
    y = 1.676 + .002 * sstep(0, 40, a)
    y += (1.701 - 1.678) * sstep(38, 66, a)       # rise in front of the ear (high cut)
    y -= (1.701 - 1.634) * sstep(108, 132, a)     # drop behind the ear
    y -= (1.634 - 1.621) * sstep(132, 175, a)     # nape
    return y
def P(th, ph, d=0.0):
    cph = math.cos(ph)
    y = CY + (C_UP - d) * cph if cph >= 0 else CY + (C_DN - d) * cph
    rho = math.sin(ph)
    B = BF if math.cos(th) >= 0 else BB
    return ((A - d) * rho * S(math.sin(th)), y, CZ + (B - d) * rho * S(math.cos(th)))
def ph_rim(th, d=0.0):
    y = rim_y(th)
    c = (y - CY) / (C_UP - d) if y >= CY else (y - CY) / (C_DN - d)
    return math.acos(max(-1.0, min(1.0, c)))
def nrm(th, ph):
    e = 1e-4
    p0, p1, p2 = P(th, ph), P(th + e, ph), P(th, ph + e)
    a = [p1[i] - p0[i] for i in range(3)]; b = [p2[i] - p0[i] for i in range(3)]
    n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    c = [p0[0], p0[1] - CY, p0[2] - CZ]
    if sum(n[i] * c[i] for i in range(3)) < 0: n = [-v for v in n]
    l = math.sqrt(sum(v * v for v in n)) or 1.0
    return tuple(v / l for v in n)
def ph_at(th, y):                                # latitude of the outer surface at height y
    c = (y - CY) / C_UP if y >= CY else (y - CY) / C_DN
    return math.acos(max(-1.0, min(1.0, c)))
def add(a, b, s=1.0): return tuple(a[i] + b[i] * s for i in range(3))
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def unit(a):
    l = math.sqrt(sum(v * v for v in a)) or 1.0; return tuple(v / l for v in a)

def shell():
    NT, KR = 64, 15
    rings = []
    for k in range(1, KR + 1):                   # outer: pole -> rim
        rings.append([P(2 * PI * i / NT, ph_rim(2 * PI * i / NT) * (k / KR) ** .92) for i in range(NT)])
    orim = rings[-1]; irim = [P(2 * PI * i / NT, ph_rim(2 * PI * i / NT, T_SHELL), T_SHELL) for i in range(NT)]
    for u in (.25, .75):                         # rounded lip
        rings.append([(orim[i][0] * (1 - u) + irim[i][0] * u, orim[i][1] * (1 - u) + irim[i][1] * u - math.sin(PI * u) * T_SHELL * .45,
                       orim[i][2] * (1 - u) + irim[i][2] * u) for i in range(NT)])
    for k in range(KR, 0, -1):                   # inner: rim -> pole
        rings.append([P(2 * PI * i / NT, ph_rim(2 * PI * i / NT, T_SHELL) * (k / KR) ** .92, T_SHELL) for i in range(NT)])
    V = [P(0, 0)]; F = []
    for r in rings: V.extend(r)
    V.append(P(0, 0, T_SHELL))
    def vi(r, i): return 1 + r * NT + (i % NT)
    for i in range(NT): F.append((0, vi(0, i), vi(0, i + 1)))
    for r in range(len(rings) - 1):
        for i in range(NT): F.append((vi(r, i), vi(r + 1, i), vi(r + 1, i + 1), vi(r, i + 1)))
    last = len(V) - 1
    for i in range(NT): F.append((vi(len(rings) - 1, i + 1), vi(len(rings) - 1, i), last))
    g.mesh('shell', [L(v) for v in V], F, 'shell', smooth=True)
    # rubber edge trim: tube along the rim, half sunk into the lip
    pts = [add(P(2 * PI * i / 48, ph_rim(2 * PI * i / 48, T_SHELL * .5), T_SHELL * .5), (0, -.0012, 0)) for i in range(48)]
    g.tube('trim', [L(p) for p in pts], .0042, 'trim', res=4, closed=True)
shell()

def frames_along(ths, yfn, off):
    """frames (origin on the shell + off along the normal, ex = tangent along th, ey = normal) for th in ths at height yfn(th)"""
    fr = []
    for th in ths:
        ph = ph_at(th, yfn(th)); n = nrm(th, ph)
        t = unit([P(th + 1e-4, ph)[i] - P(th - 1e-4, ph)[i] for i in range(3)])
        fr.append((add(P(th, ph), n, off), t, n))
    return fr
def sweep(name, fr, sec, mat, node='body', bevel=0.0):
    """loft a 2D section sec [(u up, v out)] along frames (o, t, n); up = n x t (along the shell, roughly +Y)"""
    V, F = [], []
    for (o, t, n) in fr:
        up = unit(cross(n, t))
        if up[1] < 0: up = tuple(-v for v in up)
        for (u, v) in sec: V.append(L(add(add(o, up, u), n, v)))
    m = len(sec)
    for k in range(len(fr) - 1):
        for i in range(m): F.append((k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i))
    F.append(tuple(range(m - 1, -1, -1))); F.append(tuple((len(fr) - 1) * m + i for i in range(m)))
    ob = g.mesh(name, V, F, mat, node=node, bevel=bevel, segs=1, smooth=False)
    return ob
def block(name, o, n, t, sec, depth, mat, node='body', bevel=.0008):
    """extrude a 2D section sec [(a along t, b along up)] from o along the normal n by depth (up = n x t)"""
    up = unit(cross(n, t))
    if up[1] < 0: up = tuple(-v for v in up)
    V = []
    for d in (0.0, depth):
        for (a, b) in sec: V.append(L(add(add(add(o, t, a), up, b), n, d)))
    m = len(sec); F = [tuple(range(m - 1, -1, -1)), tuple(range(m, 2 * m))]
    for i in range(m): F.append((i, (i + 1) % m, m + (i + 1) % m, m + i))
    return g.mesh(name, V, F, mat, node=node, bevel=bevel, segs=1, smooth=False)
def patch(name, th0, th1, y0, y1, off0, off1, mat, nt=20, ny=6):
    """conformal raised panel between heights y0..y1 (each a function of th or a number) and angles th0..th1"""
    f0 = y0 if callable(y0) else (lambda th: y0); f1 = y1 if callable(y1) else (lambda th: y1)
    grid = []
    for a in range(nt + 1):
        th = th0 + (th1 - th0) * a / nt
        col = []
        for b in range(ny + 1):
            y = f0(th) + (f1(th) - f0(th)) * b / ny
            ph = ph_at(th, y); n = nrm(th, ph); p = P(th, ph)
            col.append((add(p, n, off0), add(p, n, off1)))
        grid.append(col)
    V, F = [], []
    def idx(a, b, s): return ((a * (ny + 1)) + b) * 2 + s
    for col in grid:
        for (pi, po) in col: V.append(L(pi)); V.append(L(po))
    for a in range(nt):
        for b in range(ny):
            F.append((idx(a, b, 1), idx(a + 1, b, 1), idx(a + 1, b + 1, 1), idx(a, b + 1, 1)))
            F.append((idx(a, b + 1, 0), idx(a + 1, b + 1, 0), idx(a + 1, b, 0), idx(a, b, 0)))
    for a in range(nt):
        F.append((idx(a, 0, 0), idx(a + 1, 0, 0), idx(a + 1, 0, 1), idx(a, 0, 1)))
        F.append((idx(a, ny, 1), idx(a + 1, ny, 1), idx(a + 1, ny, 0), idx(a, ny, 0)))
    for b in range(ny):
        F.append((idx(0, b, 1), idx(0, b + 1, 1), idx(0, b + 1, 0), idx(0, b, 0)))
        F.append((idx(nt, b, 0), idx(nt, b + 1, 0), idx(nt, b + 1, 1), idx(nt, b, 1)))
    return g.mesh(name, V, F, mat, bevel=0, segs=1, smooth=True)

# ------------------------------------------------------------------ ARC side rails (follow the high cut), bolts, bungee posts
RAIL = [(-.0085, .0002), (.0085, .0002), (.0092, .003), (.0078, .0055), (.0035, .0062), (.0035, .0048), (-.0035, .0048), (-.0035, .0062),
        (-.0078, .0055), (-.0092, .003)]
for s in (1, -1):
    ths = [s * math.radians(a) for a in [42 + (128 - 42) * k / 16 for k in range(17)]]
    yr = lambda th: rim_y(th) + .0145
    fr = frames_along(ths, yr, .0004)
    if s < 0: fr = fr[::-1]
    sweep('rail', fr, RAIL, 'rail', bevel=0)
    for a in (55, 85, 115):                      # rail bolts
        th = s * math.radians(a); ph = ph_at(th, yr(th)); n = nrm(th, ph)
        g.screw('rail_bolt', L(add(P(th, ph), n, .0062)), n, .0032, 'mount', h=.0012)
    for a in (48, 122):                          # strap fixtures (front / rear) inside the rim + strap stubs (face shader continues the strap)
        th = s * math.radians(a); ph = ph_rim(th, T_SHELL); p = P(th, ph, T_SHELL); n = nrm(th, ph)
        q = add(p, n, -.0018)
        g.box('strap_fix', L((q[0], q[1] + .006, q[2])), (.0016, .007, .007), 'rail', bevel=.0006)
    th = s * math.radians(96); p = P(th, ph_rim(th, T_SHELL), T_SHELL); n = nrm(th, ph_rim(th, T_SHELL))
    x = p[0] - s * .0035
    g.box('strap_stub', L((x, rim_y(th) - .006, -.012)), (.0008, .015, .0085), 'velcro', bevel=.0003)
    g.box('strap_buckle', L((x + s * .0006, rim_y(th) - .019, -.012)), (.0012, .0035, .0095), 'rail', bevel=.0005)

# ------------------------------------------------------------------ velcro loop panels (crown, rear, sides)
patch('velcro_crown', -PI, PI, 1.768, 1.782, .0004, .0024, 'velcro', nt=32, ny=2)
patch('velcro_top', -math.radians(34), math.radians(34), 1.712, 1.768, .0004, .0024, 'velcro', nt=10, ny=4)
patch('velcro_rear', math.radians(152), math.radians(208), 1.664, 1.725, .0004, .0024, 'velcro', nt=8, ny=4)
for s in (1, -1):
    a0, a1 = (math.radians(62), math.radians(112)) if s > 0 else (-math.radians(112), -math.radians(62))
    patch('velcro_side', a0, a1, lambda th: rim_y(th) + .028, lambda th: rim_y(th) + .052, .0004, .0024, 'velcro', nt=8, ny=3)

# ------------------------------------------------------------------ NVG shroud (front), rear battery / counterweight pack
patch('shroud_plate', -math.radians(17), math.radians(17), lambda th: rim_y(th) + .003, 1.716, .0003, .0038, 'mount', nt=8, ny=4)
th = 0.0; ph = ph_at(th, 1.696); n = nrm(th, ph); p0 = add(P(th, ph), n, .0036)
REC = [(-.016, -.007), (.016, -.007), (.017, -.006), (.017, .006), (.016, .007), (-.016, .007), (-.017, .006), (-.017, -.006)]
block('shroud_rx', add(p0, n, -.001), n, (1, 0, 0), REC, .0095, 'mount', bevel=.0006)
g.box('shroud_slot', L(add(p0, n, .0094)), (.009, .0035, .0012), 'trim', bevel=0)
th = PI; ph = ph_at(th, 1.703); n = nrm(th, ph); pb = add(P(th, ph), n, .0024)
BAT = [(-.026, -.013), (.026, -.013), (.029, -.01), (.029, .01), (.026, .013), (-.026, .013), (-.029, .01), (-.029, -.01)]
block('battery', add(pb, n, -.002), n, (-1, 0, 0), BAT, .019, 'nvgbody', bevel=.0012)
g.cyl('battery_cap', L(add(add(pb, n, .018), (0, 1, 0), .006)), L(add(add(pb, n, .021), (0, 1, 0), .006)), .006, 'mount', segs=16)
g.tube('battery_cable', [L(add(add(pb, n, .006), (0, 1, 0), .02)), L(add(P(PI * .98, ph_at(PI, 1.76)), (0, 0, 0), 0)),
                         L(add(P(0.0, ph_at(0.0, 1.775)), nrm(0.0, ph_at(0.0, 1.775)), .003)), L(add(p0, (0, 1, 0), .022))],
       .0018, 'trim', res=6, smooth_path=True)

# ------------------------------------------------------------------ NVG (node 'nvg'): binocular stowed flipped up on its mount arm
HINGE = (0.0, 1.695, .145)
g.pivot('nvg', L(HINGE))
g.box('nvg_arm_base', L((0, 1.696, .1365)), (.0095, .0105, .0055), 'mount', node='nvg', bevel=.0008)
g.cyl('nvg_hinge', L((-.0115, HINGE[1], HINGE[2])), L((.0115, HINGE[1], HINGE[2])), .0048, 'mount', segs=16, node='nvg')
D = unit((0, .64, -.77)); BC = (0.0, 1.754, .134)
g.cyl('nvg_arm', L(HINGE), L(add(BC, D, -.012)), .0042, 'mount', segs=12, node='nvg')
g.box('nvg_bridge', L(add(BC, (0, 0, .003), 1)), (.024, .009, .013), 'nvgbody', node='nvg', bevel=.0015)
for s in (1, -1):
    c = (s * .031, BC[1], BC[2])
    a0 = add(c, D, -.036); a1 = add(c, D, .044)
    g.cyl('nvg_tube', L(a0), L(a1), .0128, 'nvgbody', segs=18, node='nvg', bevel=.0008)
    g.cyl('nvg_obj', L(add(c, D, .041)), L(add(c, D, .053)), .0138, 'nvgbody', segs=18, node='nvg', bevel=.0006, r1=.0133)
    g.cyl('nvg_lens', L(add(c, D, .0525)), L(add(c, D, .0535)), .0108, 'lens', segs=18, node='nvg', bevel=0)
    g.cyl('nvg_eyecup', L(add(c, D, -.052)), L(add(c, D, -.034)), .0146, 'trim', segs=18, node='nvg', bevel=.0008, r1=.0128)
    g.cyl('nvg_focus', L(add(c, D, .012)), L(add(c, D, .022)), .0137, 'trim', segs=18, node='nvg', bevel=.0004)
g.cyl('nvg_knob', L(add(add(BC, D, .016), (0, 0, .013))), L(add(add(BC, D, .016), (0, 0, .019))), .0045, 'mount', segs=14, node='nvg')

g.finish()
K.run(g, bake_kw=dict(edge_r=.0012, cav_d=.004, ao_d=.025), lod=dict(target=900, min_island=.004))
