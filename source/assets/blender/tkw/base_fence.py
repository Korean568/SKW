# base_fence.py — TKW night-base perimeter kit (mod_tkwmap.js build(): fence run(), gate, boom barrier, torn hole): 1k maps.
# games: tkw
# budget: 8000 0.4
# maps: 1k
# Every node is one placeable piece: EMPTY at the piece origin (on the ground) + mesh child '<node>_mesh'.  Panel frame:
# the fence line runs along local X, the outrigger (barbed-wire arm) leans to local +Z (= the OUTSIDE of the base; the
# code draws it outward on the N / W sides and inward on E / S — P12 picks the yaw), origin = the panel centre on the line.
#   panel    3 m chain-link panel x -1.5..1.5, y .05..3.2 (code FH 3.2) + top rail + tension wire + 3 barbed strands on the
#            outrigger (3.2 -> 3.62 m up, .35 m out = code quad FH -> FH+.4, .35 out)
#   post     .12 m square steel post 0..3.2 m + outrigger arm to (0, 3.62, .35) (code post box .12 x 3.65): one every 3 m
#   torn     the cut panel at the infiltration hole (code HOLE z -30..-27 on the west fence): chain-link remnants peeled to -Z
#            (inside), the opening is >= 1.6 m wide x 2.1 m high around x 0
#   gate     closed double gate: leaves x -6..6 (y .05..2.9), concrete pillars .3 x .3 x 3.4 at x +-6, top beam y 2.85..2.95,
#            padlocked chain, red sign (code box(-GATE..GATE) at z -FZ): place at (0, 0, -45)
#   barrier  boom barrier: pedestal at x -3.95, rest fork at x 3.3; child node barrier_arm (pivot = hinge [-3.75, 1.015, 0],
#            bar to x 3.6 at y .95..1.08 like code box(-3.6, .95, ..., 3.6, 1.08, ...)): rotation.z > 0 raises the tip.
#            Place at (0, 0, -42.74).
# Materials: base_fence_mat (baked, 1k), chainlink (alpha MASK .5, 256^2 tile = .3 m, galvanised, UV = metres / .3, double-sided),
# barbwire (alpha MASK, crossed ribbon cards, UV u = metres / .25).
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_props as A
from base_props import K, bpy, Vector, PI, bx
import numpy as np

TILE, BTILE = .3, .25          # chain-link texture = .3 m square, barbed-wire strip = .25 m along u
FH = 3.2


def chainlink_tex(n=256, diamonds=6):
    """galvanised chain-link: two families of 45 deg wires (diamond 5 cm), antialiased alpha, fake round-wire shading"""
    P = n / diamonds
    j, i = np.mgrid[0:n, 0:n].astype(np.float64) + .5
    A_ = np.zeros((n, n, 4))
    cov = np.zeros((n, n)); shade = np.zeros((n, n))
    w = 1.6                                     # half wire width in px (~3.7 mm)
    for k, s in enumerate((i + j, i - j)):
        t = np.mod(s, P)
        d = np.minimum(t, P - t) / math.sqrt(2)
        c = np.clip(w - d + .5, 0, 1)
        sh = np.clip(1 - (d / (w + .5)) ** 2, 0, 1) ** .5
        sh = sh * (.85 if k else 1.0)           # the second family sits behind at the crossings
        cov = np.maximum(cov, c); shade = np.maximum(shade, sh * c)
    knot = np.exp(-((np.mod(i + j, P) - 0) ** 2 + 0) / 99) * 0
    rng = np.random.default_rng(7)
    var = .92 + .08 * rng.random((n, n))
    base = np.array([.50, .52, .51])
    col = base[None, None, :] * (.55 + .5 * shade)[..., None] * var[..., None]
    A_[..., :3] = np.clip(col, 0, 1); A_[..., 3] = cov
    return A_


def barbwire_tex(w=256, h=64):
    """two twisted strands along u + 4-point barbs twice per tile (.25 m), alpha strip"""
    j, i = np.mgrid[0:h, 0:w].astype(np.float64) + .5
    u = i / w; v = (j - h / 2)
    cov = np.zeros((h, w)); shade = np.zeros((h, w))
    for ph in (0, PI):
        y = 3.2 * np.sin(2 * PI * u * 8 + ph)
        d = np.abs(v - y)
        c = np.clip(1.4 - d + .5, 0, 1)
        cov = np.maximum(cov, c); shade = np.maximum(shade, c * (.7 + .3 * np.cos(2 * PI * u * 8 + ph)))
    for uc in (.25, .75):                         # barbs: two crossed short wires
        x = (u - uc) * w
        for s in (1, -1):
            d = np.abs(v - s * x * 1.2) / 1.56
            m = (np.abs(x) < 9) & (d < 2.2)
            c = np.clip(1.1 - d + .5, 0, 1) * m
            cov = np.maximum(cov, c); shade = np.maximum(shade, c * .9)
    A_ = np.zeros((h, w, 4))
    col = np.array([.42, .41, .4])[None, None, :] * (.5 + .55 * shade)[..., None]
    A_[..., :3] = np.clip(col, 0, 1); A_[..., 3] = cov
    return A_


def cl_quad(g, name, P, node):
    """chain-link quad with world-scale UVs (u along the first edge, v up)"""
    a = Vector(P[0]); bx_ = Vector(P[1]) - a; by_ = Vector(P[3]) - a
    ex, ey = bx_.normalized(), by_.normalized()
    uv = []
    for p in P:
        d = Vector(p) - a
        uv.append((d.dot(ex) / TILE, d.dot(ey) / TILE))
    return g.mesh(name, P, [(0, 1, 2, 3)], 'chainlink', node=node, uvs=uv)


def strand(g, name, p0, p1, node, wid=.0625):
    """barbed strand = two crossed alpha ribbons from p0 to p1 (u = metres / BTILE)"""
    a, b = Vector(p0), Vector(p1)
    d = (b - a); L = d.length; d.normalize()
    up = Vector((0, 1, 0))
    s1 = d.cross(up).normalized() * (wid / 2)
    s2 = d.cross(s1).normalized() * (wid / 2)
    for k, s in enumerate((s1, s2)):
        P = [tuple(a - s), tuple(b - s), tuple(b + s), tuple(a + s)]
        g.mesh(name, P, [(0, 1, 2, 3)], 'barbwire', node=node, uvs=[(0, 0), (L / BTILE, 0), (L / BTILE, 1), (0, 1)])


def outrigger_strands(g, node, x0, x1):
    for t in (.36, .68, 1.0):
        y, z = FH + .42 * t, .35 * t
        strand(g, 'barb', (x0, y, z), (x1, y, z), node)


def panel(g, node='panel'):
    cl_quad(g, 'mesh', [(-1.5, .05, 0), (1.5, .05, 0), (1.5, FH, 0), (-1.5, FH, 0)], node)
    g.cyl('rail', (-1.5, FH - .03, -.035), (1.5, FH - .03, -.035), .021, 'galv', segs=8, node=node, bevel=0)
    g.cyl('tension', (-1.5, .09, -.01), (1.5, .09, -.01), .0035, 'galv', segs=4, node=node, bevel=0)
    for x in (-.75, .75):
        g.box('tie', (x, FH - .03, -.012), (.006, .026, .012), 'galv', node=node, bevel=0)
    outrigger_strands(g, node, -1.5, 1.5)


def post(g, node='post'):
    bx(g, 'foot', -.14, -.04, -.14, .14, .04, .14, 'footing', node=node, bevel=.012, segs=2)
    bx(g, 'post', -.06, 0, -.06, .06, FH + .02, .06, 'galv', node=node, bevel=.006, segs=2)
    bx(g, 'cap', -.068, FH + .02, -.068, .068, FH + .045, .068, 'galv', node=node, bevel=.006, segs=1)
    A.beam(g, 'arm', (0, FH - .05, .0), (0, FH + .42, .35), .05, .05, 'galv', node=node, bevel=.004)
    bx(g, 'armclamp', -.072, FH - .12, -.072, .072, FH - .04, .072, 'galv', node=node, bevel=.004)
    for y in (.4, 1.6, 2.8):
        bx(g, 'band', -.068, y, -.068, .068, y + .035, .068, 'galv', node=node, bevel=.003)
        g.cyl('boltb', (0, y + .017, -.075), (0, y + .017, -.09), .008, 'galv', segs=6, node=node, bevel=0)
    for t in (.36, .68, 1.0):                   # strand clips on the arm
        g.box('clip', (0, FH + .42 * t, .35 * t), (.03, .012, .012), 'galv', node=node, bevel=0)


def torn(g, node='torn'):
    """chain-link remnants around an irregular cut opening, peeled toward -Z (inside); grid with world UVs"""
    nx, ny = 22, 24
    xs = [-1.5 + 3 * i / nx for i in range(nx + 1)]
    ys = [.05 + (FH - .05) * j / ny for j in range(ny + 1)]
    def rr(x, y):                                # irregular arch from the ground up to ~2.1 m: r < 1 inside the cut
        return ((x - .05 * math.sin(3 * y)) / (.85 + .12 * math.sin(5 * y + 1))) ** 2 + ((y - .1) / 2.05) ** 2
    def peel(x, y):                              # how far a vertex bends toward -Z (inside), strongest near the cut edge
        r = math.sqrt(((x) / .95) ** 2 + ((y - .1) / 2.2) ** 2)
        k = max(0.0, 1.35 - r)
        side = 1 if x > 0 else -1
        return (x + side * .12 * k * k, y - .15 * k * k, -.55 * k ** 1.6)
    keepf = {}
    for j in range(ny):
        for i in range(nx):
            keepf[(i, j)] = rr((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2) >= 1.0
    edge = set()                                 # vertices shared by a kept and a cut face: snapped onto the ragged cut line
    for (i, j), k in keepf.items():
        if k: continue
        for q in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): edge.add(q)
    V, F, UV = [], [], []
    idx = {}
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            px, py = x, y
            if (i, j) in edge and 0 < i < nx and j > 0:
                r = rr(x, y)
                if r > 1e-6:
                    jit = 1.0 + .06 * math.sin(i * 12.9898 + j * 78.233)          # ragged, not a clean ellipse
                    sc = min(1.0, jit / math.sqrt(r)) if r < 1.0 else 1.0
                    px, py = x * sc + (1 - sc) * .05 * math.sin(3 * y), .1 + (y - .1) * sc
            idx[(i, j)] = len(V); V.append(peel(px, py)); UV.append(((px + 1.5) / TILE, (py - .05) / TILE))
    uvs = []
    for j in range(ny):
        for i in range(nx):
            if not keepf[(i, j)]: continue
            f = (idx[(i, j)], idx[(i + 1, j)], idx[(i + 1, j + 1)], idx[(i, j + 1)])
            F.append(f); uvs += [UV[q] for q in f]
    g.mesh('torn', V, F, 'chainlink', node=node, uvs=uvs, smooth=True)
    g.cyl('rail', (-1.5, FH - .03, -.035), (-.2, FH - .06, -.035), .021, 'galv', segs=8, node=node, bevel=0)     # top rail cut and bent
    g.cyl('rail', (.25, FH - .07, -.04), (1.5, FH - .03, -.035), .021, 'galv', segs=8, node=node, bevel=0)
    g.cyl('railend', (-.2, FH - .06, -.035), (-.05, FH - .2, -.12), .021, 'galv', segs=8, node=node, bevel=0)
    g.cyl('tension', (-1.5, .09, -.01), (-.95, .12, -.15), .0035, 'galv', segs=4, node=node, bevel=0)
    g.cyl('tension', (1.5, .09, -.01), (.98, .14, -.18), .0035, 'galv', segs=4, node=node, bevel=0)
    outrigger_strands(g, node, -1.5, 1.5)


def gate(g, node='gate'):
    for sx in (-1, 1):                            # concrete pillars (code box sd*GATE +-.15, 0..FH+.2)
        bx(g, 'pillar', sx * 6 - .15, 0, -.15, sx * 6 + .15, FH + .2, .15, 'pillar', node=node, bevel=.012, segs=2)
        bx(g, 'pcap', sx * 6 - .19, FH + .2, -.19, sx * 6 + .19, FH + .28, .19, 'pillar', node=node, bevel=.015, segs=2)
        bx(g, 'pfoot', sx * 6 - .22, -.03, -.22, sx * 6 + .22, .12, .22, 'pillar', node=node, bevel=.015, segs=1)
        x0, x1 = sx * 5.83, sx * .025             # leaf frame (square tube .06)
        lo, hi = min(x0, x1), max(x0, x1)
        for (xa, xb) in ((lo, lo + .06), (hi - .06, hi)):
            bx(g, 'stile', xa, .05, -.03, xb, 2.9, .03, 'gate_paint', node=node, bevel=.004)
        for y in (.05, 1.45, 2.84):
            bx(g, 'railg', lo, y, -.03, hi, y + .06, .03, 'gate_paint', node=node, bevel=.004)
        A.beam(g, 'brace', (x0 - sx * .03, .11, 0), (x1 + sx * .03, 1.45, 0), .05, .04, 'gate_paint', node=node)
        A.beam(g, 'brace', (x1 + sx * .03, 1.51, 0), (x0 - sx * .03, 2.84, 0), .05, .04, 'gate_paint', node=node)
        for (ya, yb) in ((.11, 1.45), (1.51, 2.84)):
            cl_quad(g, 'infill', [(lo + .06, ya, .005), (hi - .06, ya, .005), (hi - .06, yb, .005), (lo + .06, yb, .005)], node)
        for y in (.45, 2.45):                     # hinges on the pillar
            g.cyl('hinge', (sx * 5.86, y, .0), (sx * 5.86, y + .14, .0), .035, 'gate_dark', segs=10, node=node, bevel=.003)
            bx(g, 'strap', sx * 5.86 - (.0 if sx > 0 else 0), y + .04, -.012, sx * 5.4, y + .1, .012, 'gate_dark', node=node, bevel=.002)
    bx(g, 'beam', -6.2, 2.85, -.05, 6.2, 2.95, .05, 'gate_dark', node=node, bevel=.004)       # code top bar (FH-.35..-.25)
    g.cyl('drop', (.09, .1, .05), (.09, 1.2, .05), .014, 'gate_dark', segs=8, node=node, bevel=0)  # drop rod + latch + padlock
    bx(g, 'latch', -.12, 1.2, .03, .12, 1.26, .06, 'gate_dark', node=node, bevel=.003)
    for k in range(6):
        a = k * PI / 3
        g.ring('chain', (.08 * math.cos(a) * .0, 1.05 + .03 * k, .05), 'x' if k % 2 else 'z', .022, .005, 'gate_dark', node=node, segs=8, rsegs=4)
    bx(g, 'lock', -.035, .9, .035, .035, .98, .07, 'brass_dull', node=node, bevel=.006, segs=2)
    bx(g, 'sign', -.6, 1.75, .04, .6, 2.2, .06, 'sign_red', node=node, bevel=.004)              # red sign plate: 출입금지 / 군사구역
    for x in (-.5, .5):
        g.cyl('sbolt', (x, 1.975, .06), (x, 1.975, .068), .012, 'gate_dark', segs=6, node=node, bevel=0)


def barrier(g, node='barrier'):
    bx(g, 'ped', -4.13, 0, -.18, -3.77, .92, .18, 'barrier_yel', node=node, bevel=.012, segs=2)
    bx(g, 'pedc', -4.16, .92, -.2, -3.74, .97, .2, 'gate_dark', node=node, bevel=.008)
    bx(g, 'pedf', -4.22, -.03, -.24, -3.68, .06, .24, 'pillar', node=node, bevel=.01)
    bx(g, 'rest', 3.26, 0, -.04, 3.34, .93, .04, 'gate_dark', node=node, bevel=.004)
    for sz in (-1, 1):
        bx(g, 'fork', 3.2, .93, sz * .07 - .01, 3.4, 1.12, sz * .07 + .01, 'gate_dark', node=node, bevel=.003)
    bx(g, 'restf', 3.18, -.03, -.12, 3.42, .05, .12, 'pillar', node=node, bevel=.008)
    arm = 'barrier_arm'
    g.cyl('axle', (-3.75, 1.015, -.22), (-3.75, 1.015, .22), .04, 'gate_dark', segs=12, node=arm, bevel=.003)
    xs = [-3.68 + .6 * k for k in range(13)] + [3.6]
    for k in range(len(xs) - 1):
        m = 'barrier_red' if k % 2 == 0 else 'barrier_wht'
        bx(g, 'bar', xs[k], .95, -.06, xs[k + 1], 1.08, .06, m, node=arm, bevel=.006 if k in (0, len(xs) - 2) else 0)
    bx(g, 'cw', -4.45, .9, -.1, -3.85, 1.13, .1, 'gate_dark', node=arm, bevel=.01, segs=2)
    bx(g, 'cwarm', -3.85, .97, -.05, -3.7, 1.06, .05, 'gate_dark', node=arm, bevel=.004)


g = K.Kit('base_fence')
g.define('galv', 'steel', c=(.3, .31, .31), r=.5, m=.85, wc=(.5, .5, .5), wa=.3, g=.8, mb=.06, kind='rust', st=.6, stc=(.11, .05, .02),
         hv=.15, rv=.2)
g.define('footing', 'concrete', c=(.24, .235, .22), mud=.8, mh=.2, st=.5)
g.define('pillar', 'concrete', c=(.3, .29, .27), mud=.7, mh=.5, st=.8, stc=(.09, .085, .075), form=.3, patch=.5)
g.define('gate_paint', 'painted_steel', c=(.05, .062, .04), r=.55, wc=(.3, .29, .27), wa=.75, g=.85, pc=(.17, .07, .03), st=.6, mud=.5, mh=.6)
g.define('gate_dark', 'painted_steel', c=(.03, .031, .03), r=.6, wc=(.25, .12, .05), wa=.6, g=.9, kind='rust', st=.5)
g.define('brass_dull', 'brass', c=(.35, .26, .12), r=.5)
g.define('sign_red', 'paint_red', c=(.36, .025, .02), wa=.45, wc=(.3, .29, .26), g=.7, st=.6, sun=.35, pc=(.25, .24, .22))
g.define('barrier_red', 'paint_red', c=(.42, .03, .02), wa=.45, wc=(.3, .3, .28), g=.65, st=.4, sun=.3, mud=.3, mh=1.0)
g.define('barrier_wht', 'paint_wht', c=(.62, .61, .56), wa=.45, wc=(.3, .3, .28), g=.65, st=.4, sun=.2, mud=.3, mh=1.0)
g.define('barrier_yel', 'painted_steel', c=(.45, .32, .03), wa=.6, wc=(.3, .29, .27), g=.85, st=.5, mud=.6, mh=.5)
g.define('chainlink', 'emissive', c=(0, 0, 0), e=0)
g.define('barbwire', 'emissive', c=(0, 0, 0), e=0)
for nd in ('panel', 'post', 'torn', 'gate', 'barrier'): g.pivot(nd, (0, 0, 0))
g.pivot('barrier_arm', (-3.75, 1.015, 0)); g.nest('barrier_arm', 'barrier')
panel(g); post(g); torn(g); gate(g); barrier(g)
ts, at = A.text_img('fence_sign', ['출입금지', '군사구역'], px=48, stencil=False)
A.decal(g, 'sign_red', ts, (0, 1.975, .061), (1, 0, 0), (0, 1, 0), .9, .9 / at, col=(.75, .73, .66), depth=.01, wear=.4, node='gate')
tb, ab = A.text_img('barrier_t', ['정지'], px=48, stencil=False)
A.decal(g, 'barrier_yel', tb, (-3.95, .55, -.181), (-1, 0, 0), (0, 1, 0), .28, .28 / ab, col=(.03, .03, .03), depth=.01, wear=.4, node='barrier')
g.finish()


def custom():
    cl = A.np_image('chainlink', chainlink_tex())
    bw = A.np_image('barbwire', barbwire_tex())
    A.image_material(g.mats['chainlink'], cl, rough=.45, metal=.85, alpha_clip=.5, double=True)
    A.image_material(g.mats['barbwire'], bw, rough=.5, metal=.8, alpha_clip=.5, double=True)


V3 = [Vector((-.6, -1.0, .35)), Vector((.7, .8, .3)), Vector((-.2, -1.0, .1))]
A.run(g, bake_kw=dict(edge_r=.004, cav_d=.02, ao_d=.3, scale=.2), keep=('chainlink', 'barbwire'), custom=custom,
      groups=[('panel', ['panel', 'post', 'torn'], [-1.5, 0, 1.5], V3[:2]), ('gate', ['gate', 'barrier'], [0, (0, 2.26)], V3[:2])])
