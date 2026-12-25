# palace_trim.py — SKW story 3 palace corridors (mod_palace.js E8): fluted pilaster, panelled double-door half leaf, gilt picture frames,
# marble pedestal with a porcelain vase.  Geometry only: no bake, no UVs, no images.  One glTF material 'palace_trim'; mod_palace.js copies
# every node into its own vertex format and draws it with the 'palace' material (mat id per kind), so the props get the room's light.
# COLOR_0 per corner = R ambient occlusion (ray-cast, 0 closed .. 1 open; the wall plane and the floor count) · G kind / 15 ·
# B per-piece random · A convexity (0 crease .. .5 flat .. 1 ridge; dirt in the hollows, rubbed gilt on the ridges)
#   kinds: 0 cream marble  1 dark marble  2 walnut  3 gilt  4 brass  5 stucco  6 canvas  7 porcelain  8 breccia  9 black iron
# games: skw
# budget: 8000 0.05
# maps: 512
# Nodes (EMPTY at the code's local origin + '<node>_mesh'), engine frame = the code's instance frame (+X, +Y up, +Z into the room):
#   pilaster   corridor pilaster on the PLS batch: origin floor at the wall face; plinth x +-.42 z -.05..+.31, Attic base, shaft x +-.31
#              front z .22 with 5 flutes (y .46..4.0), gilt astragal, Ionic capital (egg-and-dart, volutes, abacus to z .36), block to 5.1
#   door_half  one leaf of the side double doors (code leaf(.55, 2.7)): origin hinge axis on the floor, +X .55 wide, thickness +-.05;
#              3 raised fields per face in bolection mouldings, brass lever + escutcheon + keyhole each face, 2 brass hinge knuckles
#   pic_v      gilt frame round a 1.0 x 1.3 canvas, pic_h 1.7 x 1.15: origin = canvas centre on the wall face, canvas at z .01
#   plinth     marble pedestal (code plinth: centre z .3, 1.08 tall) + baluster vase with lid
import os, sys, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

KIND = {'cream': 0, 'dark': 1, 'walnut': 2, 'gilt': 3, 'brass': 4, 'stucco': 5, 'canvas': 6, 'porc': 7, 'breccia': 8, 'iron': 9}
KN = 15.0
PI = math.pi
L = lambda a, b, t: a + (b - a) * t
RNG = random.Random(41)
PID = {}


class MB:
    """raw mesh accumulator in the engine frame"""
    def __init__(self): self.v = []; self.f = []
    def vert(self, p): self.v.append(tuple(p)); return len(self.v) - 1
    def face(self, *ix): self.f.append(tuple(ix))
    def quad(self, a, b, c, d): self.f.append((a, b, c, d))
    def out(self, g, name, mat, node, smooth=True, angle=40, pid=None):
        bm = bmesh.new(); V = [bm.verts.new(K.g2b(p)) for p in self.v]
        for f in self.f:
            if len(set(f)) < 3: continue
            try: bm.faces.new([V[i] for i in f])
            except ValueError: pass
        ob = g._mk(name, bm, mat, node, 0.0, 1, smooth=smooth, angle=angle)
        PID[ob.name] = RNG.random() * .8 + .1 if pid is None else pid
        return ob


def grid(m, rows, closed=False):
    """rows of vertex indices -> quads (rows[i][k] .. rows[i+1][k+1])"""
    for i in range(len(rows) - 1):
        a, b = rows[i], rows[i + 1]; n = len(a)
        for k in range(n if closed else n - 1):
            kk = (k + 1) % n
            m.quad(a[k], a[kk], b[kk], b[k])


def arcp(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(L(a0, a1, i / n)), cy + r * math.sin(L(a0, a1, i / n))) for i in range(n + 1)]


def cyma(o0, y0, o1, y1, n=5):
    return [(L(o0, o1, .5 - .5 * math.cos(PI * i / n)), L(y0, y1, i / n)) for i in range(n + 1)]


def usweep(g, name, prof, hw, zf, zb, mat, node, smooth=True):
    """profile [(o, y)] swept round three sides of a core rectangle (x +-hw, front z zf) back to the wall (z zb); mitred corners"""
    m = MB(); rows = []
    for (o, y) in prof:
        rows.append([m.vert((-hw - o, y, zb)), m.vert((-hw - o, y, zf + o)), m.vert((hw + o, y, zf + o)), m.vert((hw + o, y, zb))])
    grid(m, rows)
    return m.out(g, name, mat, node, smooth=smooth, angle=35)


def rring(g, name, x0, x1, y0, y1, z, s, prof, mat, node, cap=False):
    """rectangular ring on the plane z (s = +1 / -1 face side): prof [(w inward, d out)], 45 deg mitres, cap = inner field"""
    m = MB(); rows = []
    for (w, d) in prof:
        zz = z + s * d
        rows.append([m.vert((x0 + w, y0 + w, zz)), m.vert((x1 - w, y0 + w, zz)), m.vert((x1 - w, y1 - w, zz)), m.vert((x0 + w, y1 - w, zz))])
    grid(m, rows, closed=True)
    if cap: m.face(*rows[-1])
    return m.out(g, name, mat, node, smooth=True, angle=35)


def frames(P):
    P = [Vector(p) for p in P]; n = len(P); T = []
    for i in range(n): T.append((P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized())
    up = Vector((0, 0, 1)) if abs(T[0].z) < .9 else Vector((0, 1, 0))
    N = T[0].cross(up).normalized(); out = []
    for t in T:
        N = (N - t * N.dot(t)).normalized(); out.append((N, t.cross(N)))
    return P, out


def tubem(g, name, pts, r, mat, node, n=6, caps=True):
    """tube along engine points, radius r(i) or constant, n sides, smooth"""
    P, F = frames(pts); m = MB(); rows = []
    for i, p in enumerate(P):
        N, B = F[i]; rr = r(i) if callable(r) else r
        rows.append([m.vert(p + N * (rr * math.cos(2 * PI * k / n)) + B * (rr * math.sin(2 * PI * k / n))) for k in range(n)])
    grid(m, rows, closed=True)
    if caps:
        m.face(*reversed(rows[0])); m.face(*rows[-1])
    return m.out(g, name, mat, node, smooth=True, angle=70)


def blob(g, name, c, r, mat, node, nu=8, nv=5, rot=0.0, flat_back=None):
    """ellipsoid (semi-axes r), optional flat_back(z) clamp so it sits on a surface"""
    m = MB(); rows = []
    for j in range(nv + 1):
        b = -PI / 2 + PI * j / nv; row = []
        for k in range(nu):
            a = 2 * PI * k / nu
            x, y, z = r[0] * math.cos(b) * math.cos(a), r[1] * math.sin(b), r[2] * math.cos(b) * math.sin(a)
            x, y = x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot)
            q = (c[0] + x, c[1] + y, c[2] + z)
            if flat_back is not None: q = (q[0], q[1], max(q[2], flat_back))
            row.append(m.vert(q))
        rows.append(row)
    grid(m, rows, closed=True)
    return m.out(g, name, mat, node, smooth=True, angle=80)


def box(g, name, x0, x1, y0, y1, z0, z1, mat, node, back=True):
    m = MB()
    v = [m.vert((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    for f in ((4, 5, 7, 6), (0, 2, 3, 1), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
        if not back and f == (0, 2, 3, 1): continue
        m.face(*f)
    return m.out(g, name, mat, node, smooth=False)


# ──────────────────────────────────────────── pilaster ────────────────────────────────────────────
def pilaster(g, node='pilaster'):
    HW, ZF, ZB = .31, .22, -.05
    box(g, 'plinth', -.42, .42, 0, .23, ZB, .31, 'dark', node)
    usweep(g, 'plinth_top', [(.11, .23), (.105, .238), (.095, .242)], HW, ZF, ZB, 'dark', node, smooth=False)
    base = [(.09, .242)] + arcp(.06, .278, .036, -PI / 2, PI / 2, 6)[1:] + [(.05, .316), (.045, .322)] + \
           [(.045 - .03 * math.sin(PI * t / 6), .322 + .05 * t / 6) for t in range(1, 6)] + [(.045, .372)] + \
           arcp(.03, .396, .026, -PI / 2, PI / 2, 5)[1:] + [(.02, .425), (.02, .445), (0, .45)]
    usweep(g, 'base', base, HW, ZF, ZB, 'cream', node)
    # shaft: front face with 5 flutes (semicircular, round-ended), plain sides
    Y0, Y1, NF, FW, FD = .45, 4.02, 5, .088, .032
    fil = (2 * HW - NF * FW) / (NF + 1)
    xs = []
    for i in range(NF):
        a = -HW + fil * (i + 1) + FW * i
        xs.append((a - fil * .5, 0.0, True)); xs.append((a, 0.0, False))
        for k in range(1, 6): xs.append((a + FW * k / 6, math.sin(PI * k / 6), False))
        xs.append((a + FW, 0.0, False))
    xs.append((HW - fil * .5, 0.0, True))
    xs = [(-HW, 0.0, True)] + xs + [(HW, 0.0, True)]
    ys = [Y0, Y0 + .03, Y0 + .07, Y0 + .12, Y0 + .2, Y1 - .2, Y1 - .12, Y1 - .07, Y1 - .03, Y1]
    def fd(y):
        t = min((y - Y0 - .03) / .14, (Y1 - .03 - y) / .14, 1.0)
        return 0.0 if t <= 0 else math.sqrt(max(0.0, 1 - (1 - t) ** 2))
    m = MB(); rows = []
    for y in ys:
        rows.append([m.vert((x, y, ZF - FD * s * fd(y))) for (x, s, _) in xs])
    grid(m, rows)
    m.out(g, 'shaft', 'cream', node, smooth=True, angle=50)
    box(g, 'side_l', -HW, -HW + .001, Y0, Y1, ZB, ZF, 'cream', node); box(g, 'side_r', HW - .001, HW, Y0, Y1, ZB, ZF, 'cream', node)
    # gilt astragal, capital
    usweep(g, 'astragal', [(0, 4.02)] + arcp(.0, 4.05, .03, -PI / 2, PI / 2, 5)[1:] + [(0, 4.085)], HW, ZF, ZB, 'gilt', node)
    ech = [(.0, 4.085), (.012, 4.09)] + arcp(.012, 4.15, .055, -PI / 2, 0, 5)[1:] + [(.067, 4.2), (.0, 4.2)]
    usweep(g, 'echinus', ech, HW, ZF, ZB, 'stucco', node)
    for i in range(5):                                       # egg-and-dart on the echinus front
        x = -.24 + .12 * i
        blob(g, 'egg', (x, 4.145, ZF + .05), (.036, .046, .03), 'gilt' if i % 2 == 0 else 'stucco', node, nu=8, nv=5, flat_back=ZF + .03)
        if i < 4: blob(g, 'dart', (x + .06, 4.14, ZF + .065), (.007, .04, .01), 'gilt', node, nu=4, nv=3)
    can = [(.0, 4.2), (.07, 4.2), (.07, 4.215)] + [(.07 - .022 * math.sin(PI * t / 6), 4.215 + .105 * t / 6) for t in range(1, 6)] + [(.07, 4.32), (.075, 4.33), (0, 4.33)]
    usweep(g, 'canalis', can, HW, ZF, ZB, 'stucco', node)
    for sx in (-1, 1):                                        # volutes: two-turn spiral rolls on the front corners
        cx, cy, z = sx * (HW + .02), 4.21, ZF + .1
        pts = []
        for i in range(22):
            t = i / 21; a = PI / 2 + sx * (-2 * PI * 1.9 * t); rr = L(.105, .018, t ** .8)
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), z))
        tubem(g, 'vol', pts, lambda i: L(.02, .012, i / 21), 'stucco', node, n=5)
        blob(g, 'eye', (cx, cy, z + .004), (.018, .018, .014), 'gilt', node, nu=8, nv=4)
        m = MB(); c0 = m.vert((cx, cy, ZF + .02)); ring = [m.vert((cx + .1 * math.cos(2 * PI * k / 14), cy + .1 * math.sin(2 * PI * k / 14), ZF + .02 + .07 * (.6 + .4 * math.cos(2 * PI * k / 14 + .8)))) for k in range(14)]
        for k in range(14): m.face(c0, ring[k], ring[(k + 1) % 14])
        m.out(g, 'volback', 'stucco', node, smooth=True, angle=80)
    aba = [(.0, 4.33), (.1, 4.33), (.1, 4.345)] + arcp(.1, 4.37, .025, -PI / 2, 0, 3)[1:] + [(.125, 4.4), (.135, 4.41), (.135, 4.44), (0, 4.44)]
    usweep(g, 'abacus', aba, HW, ZF, ZB, 'stucco', node)
    usweep(g, 'block', [(.11, 4.44), (.11, 4.7), (.13, 4.72), (.13, 5.1)], HW, ZF, ZB, 'stucco', node, smooth=False)


# ──────────────────────────────────────────── door half leaf ────────────────────────────────────────────
def door_half(g, node='door_half'):
    W, H, T = .55, 2.7, .045
    box(g, 'slab', .004, W - .002, .006, H - .004, -T, T, 'walnut', node)
    PF = [(0, 0), (0, .008)] + [(.014 + .012 * math.cos(a), .012 + .012 * math.sin(a) * .9) for a in (PI * .9, PI * .7, PI * .5, PI * .3)] + [(.032, .012), (.036, .004), (.048, .004)]
    PI_ = [(.048, .004), (.068, .004), (.098, .016), (.1, .016)]
    for s in (-1, 1):
        for (y0, y1) in ((.17, .82), (.95, 1.36), (1.5, 2.56)):
            rring(g, 'bol', .085, W - .085, y0, y1, s * T, s, PF, 'walnut', node)
            rring(g, 'fld', .085, W - .085, y0, y1, s * T, s, PI_, 'walnut', node, cap=True)
        z = s * T
        # escutcheon + lever + keyhole (brass): meeting stile side (x ~ .48)
        m = MB(); rows = []
        for (w, d) in ((0, 0), (0, .004), (.004, .007), (.008, .008)):
            zz = z + s * d
            rows.append([m.vert((.48 - .022 + w, 1.0 - .1 + w, zz)), m.vert((.48 + .022 - w, 1.0 - .1 + w, zz)), m.vert((.48 + .022 - w, 1.0 + .1 - w, zz)), m.vert((.48 - .022 + w, 1.0 + .1 - w, zz))])
        grid(m, rows, closed=True); m.face(*rows[-1]); m.out(g, 'esc', 'brass', node, smooth=True, angle=40)
        tubem(g, 'rose', [(.48, 1.04, z + s * .006), (.48, 1.04, z + s * .03)], lambda i: (.019, .014)[i], 'brass', node, n=10)
        lv = [(.48, 1.04, z + s * .03), (.47, 1.04, z + s * .048), (.44, 1.04, z + s * .055), (.40, 1.036, z + s * .056), (.37, 1.03, z + s * .052)]
        tubem(g, 'lever', lv, lambda i: (.009, .009, .008, .008, .009)[i], 'brass', node, n=6)
        box(g, 'key', .476, .484, .935, .955, min(z + s * .0075, z + s * .0085), max(z + s * .0075, z + s * .0085), 'iron', node)
    for y in (.32, 2.32):
        tubem(g, 'hinge', [(0, y, 0), (0, y + .11, 0)], .011, 'brass', node, n=8)
        for yy in (y - .006, y + .116): blob(g, 'fin', (0, yy, 0), (.011, .007, .011), 'brass', node, nu=8, nv=3)


# ──────────────────────────────────────────── picture frames ────────────────────────────────────────────
def picture(g, node, w, h):
    fw = .14
    prof = [(0, 0), (0, .028)] + arcp(.024, .032, .024, PI, PI * .3, 5)[1:] + [(.048, .062), (.058, .054)] + arcp(.073, .056, .015, PI, 0, 5)[1:] + \
           [(.094, .05), (.106, .036), (.116, .024), (.124, .022), (.13, .012), (fw, .008)]
    rring(g, 'frame', -w / 2 - fw, w / 2 + fw, -h / 2 - fw, h / 2 + fw, 0, 1, prof, 'gilt', node)
    m = MB(); a = m.vert((-w / 2, -h / 2, .01)); b = m.vert((w / 2, -h / 2, .01)); c = m.vert((w / 2, h / 2, .01)); d = m.vert((-w / 2, h / 2, .01))
    m.face(a, b, c, d); m.out(g, 'canvas', 'canvas', node, smooth=False)
    # corner cartouches: shell + two leaves, and a crest at the top centre
    for (sx, sy) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        cx, cy = sx * (w / 2 + fw * .62), sy * (h / 2 + fw * .62)
        blob(g, 'shell', (cx, cy, .06), (.06, .06, .03), 'gilt', node, nu=10, nv=4, rot=PI / 4, flat_back=.03)
        for k in (-1, 1):
            ang = math.atan2(sy, sx) + k * .9
            blob(g, 'leaf', (cx - math.cos(ang) * .06, cy - math.sin(ang) * .06, .058), (.055, .016, .018), 'gilt', node, nu=6, nv=3, rot=ang, flat_back=.04)
    blob(g, 'crest', (0, h / 2 + fw * .75, .064), (.12, .05, .035), 'gilt', node, nu=12, nv=4, flat_back=.03)
    for k in (-1, 1): blob(g, 'scroll', (k * .14, h / 2 + fw * .7, .06), (.08, .022, .02), 'gilt', node, nu=8, nv=3, rot=k * .35, flat_back=.04)


# ──────────────────────────────────────────── pedestal + vase ────────────────────────────────────────────
def plinth(g, node='plinth'):
    zc = .3
    box(g, 'foot', -.27, .27, 0, .09, zc - .27, zc + .27, 'dark', node)
    m = MB(); rows = []
    sec = [(.27, .09), (.25, .095)] + [(L(.25, .21, .5 - .5 * math.cos(PI * t / 4)), .095 + .07 * t / 4) for t in range(1, 5)] + [(.2, .17), (.19, .175)]
    for (r, y) in sec: rows.append([m.vert((-r, y, zc - r)), m.vert((r, y, zc - r)), m.vert((r, y, zc + r)), m.vert((-r, y, zc + r))])
    grid(m, rows, closed=True); m.out(g, 'basem', 'cream', node, smooth=True, angle=35)
    box(g, 'die', -.19, .19, .175, .9, zc - .19, zc + .19, 'cream', node)
    # breccia inlay panels on the three visible faces
    box(g, 'inlay_f', -.13, .13, .26, .82, zc + .19, zc + .194, 'breccia', node)
    box(g, 'inlay_l', -.194, -.19, .26, .82, zc - .13, zc + .13, 'breccia', node)
    box(g, 'inlay_r', .19, .194, .26, .82, zc - .13, zc + .13, 'breccia', node)
    m = MB(); rows = []
    sec = [(.19, .9), (.2, .905)] + [(L(.2, .245, .5 - .5 * math.cos(PI * t / 4)), .905 + .08 * t / 4) for t in range(1, 5)] + [(.255, .99), (.255, 1.04), (.24, 1.05), (0.0, 1.05)]
    for (r, y) in sec: rows.append([m.vert((-r, y, zc - r)), m.vert((r, y, zc - r)), m.vert((r, y, zc + r)), m.vert((-r, y, zc + r))])
    grid(m, rows, closed=True); m.out(g, 'cap', 'cream', node, smooth=True, angle=35)
    y0 = 1.05
    prof = [(0.0, 0.0), (.066, 0.0), (.07, .01), (.06, .024), (.058, .034)]          # (r, y): foot ring, ovoid body (widest high), neck, rolled lip
    for i in range(1, 13):
        t = i / 12; y = .034 + .42 * t
        prof.append((.058 + .098 * math.sin(PI * t ** .85) ** .9, y))
    prof += [(.054, .47), (.058, .49), (.07, .5), (.07, .508), (.06, .512)]
    g.ylathe('vase', [(y0 + y, r) for (r, y) in prof], 'porc', segs=16, c=(0, zc), node=node, bevel=0)
    g.ylathe('lid', [(y0 + .508, .066), (y0 + .52, .066), (y0 + .54, .05), (y0 + .555, .022), (y0 + .57, .026), (y0 + .59, .016), (y0 + .596, 0)], 'porc', segs=16, c=(0, zc), node=node, bevel=0)
    for s in (-1, 1):                                          # gilt ring handles on the shoulder
        pts = [(s * (.115 + .04 * math.sin(a)), y0 + .40 + .04 * math.cos(a), zc) for a in [i / 10 * PI * 1.5 + PI * .25 for i in range(11)]]
        tubem(g, 'hdl', pts, .008, 'gilt', node, n=5)


# ──────────────────────────────────────────── AO + convexity -> COLOR_0 ────────────────────────────────────────────
DIRS = []
for i in range(28):                                            # cosine-ish hemisphere (Fibonacci), z up
    t = (i + .5) / 28; r = math.sqrt(t); a = i * 2.39996
    DIRS.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(max(0.0, 1 - t)))))


def occl(node, me):
    """per corner AO (ray-cast inside the node + the wall plane z 0 and the floor y 0, engine frame) and per vertex convexity"""
    V = [Vector(K.b2g(v.co)) for v in me.vertices]
    P = [tuple(p.vertices) for p in me.polygons]
    big = 6.0; n0 = len(V)
    ext = [Vector((-big, -.002, -big)), Vector((big, -.002, -big)), Vector((big, -.002, big)), Vector((-big, -.002, big))]
    if node in ('pilaster', 'pic_v', 'pic_h', 'plinth'):
        ext += [Vector((-big, -1, -.051 if node == 'pilaster' else -.003)), Vector((big, -1, -.051 if node == 'pilaster' else -.003)), Vector((big, 8, -.051 if node == 'pilaster' else -.003)), Vector((-big, 8, -.051 if node == 'pilaster' else -.003))]
    V2 = V + ext
    P2 = P + [tuple(n0 + k for k in range(4))] + ([tuple(n0 + 4 + k for k in range(4))] if len(ext) > 4 else [])
    tree = BVHTree.FromPolygons(V2, P2)
    con = [[] for _ in V]
    for e in me.edges:
        a, b = e.vertices; con[a].append(b); con[b].append(a)
    cvx = []
    for i, v in enumerate(V):
        if not con[i]: cvx.append(.5); continue
        d = Vector()
        for c in con[i]: d += (V[c] - v).normalized()
        d /= len(con[i]); nrm = Vector(K.b2g(me.vertices[i].normal))
        ang = math.acos(max(-1, min(1, nrm.dot(d))))
        cvx.append(max(0.0, min(1.0, (ang - PI / 2) / (PI / 3) * .5 + .5)))
    cache = {}; ao = {}
    for p in me.polygons:
        fn = Vector(K.b2g(p.normal))
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            nr = Vector(K.b2g(me.loops[li].normal)) if p.use_smooth else fn
            key = (vi, round(nr.x, 2), round(nr.y, 2), round(nr.z, 2))
            if key not in cache:
                up = nr.normalized(); tx = up.cross(Vector((0, 1, 0)) if abs(up.y) < .9 else Vector((1, 0, 0))).normalized(); ty = up.cross(tx)
                o = V[vi] + fn * .002 + nr * .001; hit = 0.0
                for d in DIRS:
                    w = tx * d.x + ty * d.y + up * d.z
                    loc, *_ = tree.ray_cast(o, w, .45)
                    if loc is not None: hit += 1.0 - (loc - o).length / .45 * .6
                cache[key] = max(0.0, 1.0 - hit / len(DIRS) * 1.25)
            ao[li] = cache[key]
    return ao, cvx


def encode(g):
    one = bpy.data.materials.new('palace_trim'); one.use_nodes = True; one.use_backface_culling = True
    for node, ob in g.nodes.items():
        me = ob.data
        me.calc_normals_split()
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        names = [m.name.split('.')[0] if m else 'cream' for m in me.materials]
        ao, cvx = occl(node, me)
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        pid = me.attributes.get('pid')
        for p in me.polygons:
            nm = names[p.material_index] if p.material_index < len(names) else 'cream'
            kk = KIND.get(nm, 0); pv = pid.data[p.index].value if pid else .5
            for li in p.loop_indices:
                ca.data[li].color = (round(ao[li] * 12) / 12, kk / KN, round(pv * 8) / 8, round(cvx[me.loops[li].vertex_index] * 6) / 6)   # coarse steps: meshopt packs them far better
        me.color_attributes.active_color = ca
        try: me.color_attributes.render_color_index = me.color_attributes.find('Col')
        except Exception: pass
        at = me.attributes.get('pid')
        if at: me.attributes.remove(at)
        me.materials.clear(); me.materials.append(one)


def attrs(g):
    for ob, *_ in g.objs:
        me = ob.data; pv = PID.get(ob.name, RNG.random() * .8 + .1)
        a = me.attributes.get('pid') or me.attributes.new('pid', 'FLOAT', 'FACE')
        for d in a.data: d.value = pv


def build():
    g = K.Kit('palace_trim')
    for nm, c in (('cream', (.8, .77, .7)), ('dark', (.2, .19, .2)), ('walnut', (.24, .12, .06)), ('gilt', (.62, .44, .2)), ('brass', (.78, .58, .3)),
                  ('stucco', (.7, .66, .58)), ('canvas', (.5, .45, .35)), ('porc', (.82, .84, .85)), ('breccia', (.36, .16, .1)), ('iron', (.03, .03, .03))):
        m = g.mat(nm); m.diffuse_color = (*c, 1)
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs: bs.inputs['Base Color'].default_value = (*c, 1)
    for nd in ('pilaster', 'door_half', 'pic_v', 'pic_h', 'plinth'): g.pivot(nd, (0, 0, 0))
    pilaster(g); door_half(g); picture(g, 'pic_v', 1.0, 1.3); picture(g, 'pic_h', 1.7, 1.15); plinth(g)
    for ob, nd, *_ in g.objs:
        if ob.name not in PID: PID[ob.name] = RNG.random() * .8 + .1
    attrs(g)
    g.finish(angle=40)
    for n, ob in g.nodes.items(): K.log('node', n, len(ob.data.polygons))
    return g


if __name__ == '__main__':
    g = build()
    encode(g)
    K.run(g, bake_kw=False)
