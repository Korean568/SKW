"""str_fence.py — perimeter fence kit (mod_tkwmap.js FX 60, FZ 45, FH 3.2; posts every 3 m).
Variants (run.sh str_fence.py <variant>):
  fence_panel      one 3 m bay: chain-link x -1.5..1.5, y .05..3.2 in the plane z = 0, 3 barbed strands on the outrigger
                   (towards local +Z = today's nrm, rising to y 3.6 at z .35), tension wires.  NO posts.
  fence_panel_torn the hole bay (M.HOLE (-60,0,-28.5)): torn remnants + peeled flap bent inwards (-Z), passage clear below ~2.2 m
  fence_post       one post (0.12 sq, to 3.65) with the outrigger arm towards +Z, footing collar
  gate_main        main gate at (0,0,-45): concrete pillars x +-6 (0.3 sq, 3.4), top rail 2.85..2.95, slogan plate,
                   two leaves part_gate_l / part_gate_r (hinges at x -+5.85, rotation.y opens; closed = 0)
  boom_barrier     red/white boom at (0,0,-42.74): arm x -3.35..3.6, y .95..1.08, part_boom_arm pivot (-3.4,1.015,0), rotation.z > 0 raises
  barrier_jersey   2 m concrete jersey barrier (new prop, no counterpart today)
Placement of panels/posts: for each run (a -> b) with nrm = (-(bz-az)/L, 0, (bx-ax)/L): yaw = atan2(nrm.x, nrm.z);
panel centre = bay midpoint, post = each post point (local +X runs along a -> b)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_base import *
VARS = ('fence_panel', 'fence_panel_torn', 'fence_post', 'gate_main', 'boom_barrier', 'barrier_jersey')
V = sys.argv[-1] if sys.argv[-1] in VARS else 'fence_panel'
FH = 3.2
R = random.Random(7)


def strand(K, p0, p1, sag=0.02, barbs=0.22, r=0.0032, part='root'):
    """Barbed wire: two twisted wires (one tube, wavy) + 4-point barbs (crossed two-sided quads)."""
    a = Vector(p0); b = Vector(p1); L = (b - a).length; n = max(6, int(L / 0.12))
    d = (b - a).normalized(); side = d.cross(Vector((0, 1, 0))).normalized(); up = side.cross(d)
    pts = []
    for k in range(n + 1):
        t = k / n; p = a.lerp(b, t) - Vector((0, 1, 0)) * sag * 4 * t * (1 - t)
        ph = t * L / 0.05 * PI
        pts.append(tuple(p + side * math.cos(ph) * 0.0025 + up * math.sin(ph) * 0.0025))
    K.tube(pts, r, 'steel_dark', n=4, part=part, caps=False)
    m = int(L / barbs)
    for k in range(m):
        t = (k + 0.5) / m; c = a.lerp(b, t) - Vector((0, 1, 0)) * sag * 4 * t * (1 - t)
        rot = R.uniform(0, PI)
        for j in range(2):
            ang = rot + j * PI / 2
            v = side * math.cos(ang) + up * math.sin(ang)
            e = 0.022
            K.quad(tuple(c - v * e - d * 0.002), tuple(c + v * e - d * 0.002), tuple(c + v * e + d * 0.002), tuple(c - v * e + d * 0.002),
                   'steel_dark', part=part, two=True)


def chain_grid(K, x0, x1, y0, y1, fz, nx=6, ny=6, mat='chainlink'):
    """Chain-link sheet sampled on a grid; fz(x, y) -> z (bulge / peel)."""
    V_ = [(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    verts = [(x, y, fz(x, y)) for x, y in V_]
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    uvs = [[(V_[f][0] / 0.5, V_[f][1] / 0.5) for f in face] for face in faces]
    K.mesh(verts, faces, mat, uvs=None)


def outrigger_strands(K, x0=-1.5, x1=1.5):
    for t in (0.33, 0.66, 1.0):
        y = FH + 0.4 * t + 0.0; z = 0.35 * t
        strand(K, (x0, y, z), (x1, y, z), sag=0.015 + 0.01 * t)
    for y in (0.12, FH - 0.03):   # tension wires
        K.tube([(x0, y, 0.012), (x1, y, 0.012)], 0.0035, 'steel', n=4, caps=False)


if V == 'fence_panel':
    K = Kit(V, mode='atlas', tex=512, seed=61)
    bul = lambda x, y: 0.035 * math.sin(PI * (x + 1.5) / 3) * math.sin(PI * (y - 0.05) / 3.15)
    chain_grid(K, -1.5, 1.5, 0.05, FH, bul)
    outrigger_strands(K)
    for y in (0.6, 1.6, 2.6):   # tie wires to the posts
        for x in (-1.47, 1.47):
            K.tube([(x, y, -0.03), (x, y, 0.03)], 0.004, 'steel', n=4)
    K.finish(replaces='mod_tkwmap.js build() fence run(): per-bay chain-link quad + outrigger quad',
             notes='One 3 m bay centred on the bay midpoint; local +X along the run, +Z = outrigger side (today nrm: north/west outward, east/south inward). '
                   'yaw = atan2(nrm.x, nrm.z).  Chain-link = alpha-clip material (use alphaToCoverage with MSAA to keep it from shimmering).',
             expect_bbox=((-1.5, 0.05, 0), (1.5, 3.6, 0.35)), view=(0.8, 0.25, 1.0), lens=50, preview_kw={'dist_k': 0.9},
             budget_tris=4000, budget_bytes=400_000)

elif V == 'fence_panel_torn':
    K = Kit(V, mode='atlas', tex=512, seed=62)
    # jagged hole outline: remnants = left strip, right strip, top strip; peeled flap hinged at the left strip, bent inwards (-Z)
    def jag(n, a, b, amp):
        return [a + (b - a) * k / n + (R.uniform(-amp, amp) if 0 < k < n else 0) for k in range(n + 1)]
    # top strip: from a jagged lower edge (~2.35..2.75) up to FH; hangs slightly outward
    xs = jag(8, -1.5, 1.5, 0.05); ys = [2.75 - 0.35 * math.sin(PI * (x + 1.5) / 3) + R.uniform(-0.08, 0.08) for x in xs]
    for i in range(8):
        P = [(xs[i], ys[i], 0.06 * math.sin(PI * (xs[i] + 1.5) / 3) * (FH - ys[i]) / 1.0), (xs[i + 1], ys[i + 1], 0.06 * math.sin(PI * (xs[i + 1] + 1.5) / 3)),
             (xs[i + 1], FH, 0.0), (xs[i], FH, 0.0)]
        K.mesh(P, [(0, 1, 2, 3)], 'chainlink')
    # right strip x 1.18..1.5 with jagged inner edge, bottom part curled outwards (+Z)
    ysr = jag(6, 0.05, ys[-1], 0.0)
    for j in range(6):
        y0, y1 = ysr[j], ysr[j + 1]
        xa = 1.2 + R.uniform(-0.06, 0.06); xb = 1.2 + R.uniform(-0.06, 0.06)
        cz0 = 0.25 * max(0, 1 - y0 / 1.2) ** 2; cz1 = 0.25 * max(0, 1 - y1 / 1.2) ** 2
        K.mesh([(xa, y0, cz0), (1.5, y0, 0), (1.5, y1, 0), (xb, y1, cz1)], [(0, 1, 2, 3)], 'chainlink')
    # left: narrow strip + peeled flap (rotated about x = -1.38 by up to -75 deg, curling)
    ysl = jag(6, 0.05, ys[0], 0.0)
    for j in range(6):
        y0, y1 = ysl[j], ysl[j + 1]
        K.mesh([(-1.5, y0, 0), (-1.38, y0, 0), (-1.38, y1, 0), (-1.5, y1, 0)], [(0, 1, 2, 3)], 'chainlink')
    nx, ny = 5, 6
    fl = []
    for j in range(ny + 1):
        y = 0.25 + 1.75 * j / ny
        for i in range(nx + 1):
            s = 0.75 * i / nx * (1 - 0.35 * (y - 0.25) / 1.75)          # flap narrows to the top
            ang = -math.radians(20 + 55 * (1 - (y - 0.25) / 1.75)) * (0.4 + 0.6 * i / nx)   # bent most at the bottom
            fl.append((-1.38 + s * math.cos(ang), y + 0.08 * math.sin(PI * i / nx), s * math.sin(ang)))
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    K.mesh(fl, faces, 'chainlink')
    # cut tension wire ends, bent
    K.tube([(-1.5, 0.12, 0.012), (-1.2, 0.13, 0.0), (-1.0, 0.25, -0.15)], 0.0035, 'steel', n=4, caps=False)
    K.tube([(1.5, 0.12, 0.012), (1.25, 0.12, 0.05), (1.05, 0.3, 0.22)], 0.0035, 'steel', n=4, caps=False)
    for t in (0.33, 0.66, 1.0):
        strand(K, (-1.5, FH + 0.4 * t, 0.35 * t), (1.5, FH + 0.4 * t, 0.35 * t), sag=0.03 + 0.03 * t)
    K.tube([(-1.5, FH - 0.03, 0.012), (1.5, FH - 0.03, 0.012)], 0.0035, 'steel', n=4, caps=False)
    K.finish(replaces='mod_tkwmap.js build(): HOLE bay (missing panel) + torn flap quad on the west fence',
             notes='Place at M.HOLE (-60,0,-28.5) with yaw -pi/2 (local +X -> world +z, local +Z -> west/outward). Passage clear below ~2.2 m; '
                   'flap peeled inwards (local -Z) like today. Same conventions as fence_panel.',
             placements=[[-60, 0, -28.5, -math.pi / 2]],
             expect_bbox=((-1.5, 0.05, 0), (1.5, 3.6, 0.35)), view=(-0.8, 0.25, -1.0), lens=50, preview_kw={'dist_k': 0.9},
             budget_tris=4000, budget_bytes=400_000)

elif V == 'fence_post':
    K = Kit(V, mode='atlas', tex=512, seed=63)
    K.box(-0.06, 0, -0.06, 0.06, FH + 0.45, 0.06, 'metal_grey', bev=0.006)
    K.box(-0.07, FH + 0.45, -0.07, 0.07, FH + 0.47, 0.07, 'steel_dark', bev=0.004)          # cap
    K.cyl((0, 0, 0), (0, 0.08, 0), 0.15, 'concrete', r1=0.13, n=10)                           # footing collar
    # outrigger arm (angle steel) towards +Z: from the post face at FH-0.05 to (0.36 out, FH+0.42)
    a = Vector((0, FH - 0.05, 0.06)); b = Vector((0, FH + 0.42, 0.38)); d = b - a; L = d.length
    z = d.normalized(); x = Vector((1, 0, 0)); y = z.cross(x)
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = (a + b) / 2
    K.obox(M, 0.045, 0.006, L, 'metal_grey', bev=0.0); K.obox(M @ T(0, 0.02, 0), 0.006, 0.045, L, 'metal_grey', bev=0.0)
    for t in (0.33, 0.66, 1.0):   # wire clips
        p = Vector((0, FH + 0.4 * t, 0.35 * t))
        K.box(p.x - 0.03, p.y - 0.012, p.z - 0.01, p.x + 0.03, p.y + 0.012, p.z + 0.01, 'steel', bev=0.0)
    for y in (0.12, 1.1, 2.1, FH - 0.03):
        K.box(-0.075, y - 0.02, -0.075, 0.075, y + 0.02, 0.075, 'steel', bev=0.003)     # band clamps
    K.finish(replaces='mod_tkwmap.js build() fence post() boxes (0.12 sq, 0..3.65)',
             notes='Post at each run point (n+1 per run), same yaw as the run panels (outrigger arm towards local +Z).',
             expect_bbox=((-0.06, 0, -0.06), (0.06, 3.65, 0.06)), view=(0.8, 0.3, 1.0), lens=60, preview_kw={'dist_k': 1.0},
             budget_tris=1500, budget_bytes=200_000)

elif V == 'gate_main':
    K = Kit(V, mode='atlas', tex=1024, seed=64)
    for sx in (-1, 1):
        x = sx * 6.0
        K.box(x - 0.15, 0, -0.15, x + 0.15, 3.28, 0.15, 'concrete_dark', bev=0.015)
        K.box(x - 0.18, 3.28, -0.18, x + 0.18, 3.4, 0.18, 'concrete_dark', bev=0.015)
        K.box(x - 0.2, 0, -0.2, x + 0.2, 0.3, 0.2, 'concrete_dark', bev=0.015)
        for y in (0.3, 0.9):   # red/white guard bands at the base
            K.box(x - 0.152, y, -0.152, x + 0.152, y + 0.3, 0.152, 'red_paint' if y < 0.5 else 'white_paint', bev=0.004)
        K.pdecal('star_red', (x, 2.35, -0.15), (0, 0, -1), 0.26, 0.26)
        K.pdecal('star_red', (x, 2.35, 0.15), (0, 0, 1), 0.26, 0.26)
        for y in (0.45, 1.5, 2.55):   # hinge pins
            K.cyl((x - sx * 0.15, y - 0.06, 0), (x - sx * 0.15, y + 0.06, 0), 0.025, 'steel_dark', n=8)
    # top rail + slogan plate (red board, white letters) on the south side
    K.box(-6.0, FH - 0.35, -0.05, 6.0, FH - 0.25, 0.05, 'metal_green', bev=0.006)
    K.box(-2.3, FH - 0.25, -0.03, 2.3, 3.36, 0.03, 'red_paint', bev=0.006)
    K.pdecal('banner1', (0, 3.105, -0.03), (0, 0, -1), 4.3, 0.45)
    for x in (-2.0, 2.0):
        K.box(x - 0.03, FH - 0.25, -0.02, x + 0.03, 3.36, 0.02, 'steel_dark', bev=0.0)
    # leaves: frame tubes, lower sheet with star, upper vertical bars, diagonal brace, latch + drop rod, caster wheel
    for sx, nm in ((-1, 'gate_l'), (1, 'gate_r')):
        hx = sx * 5.85
        K.part(nm, (hx, 0, 0))
        def X(u): return sx * u      # u = distance from the centre line (0) to the hinge (5.85)
        fr = 'metal_green'
        K.box(X(0.03), 0.08, -0.03, X(5.82), 0.14, 0.03, fr, part=nm, bev=0.006)
        K.box(X(0.03), 2.76, -0.03, X(5.82), 2.82, 0.03, fr, part=nm, bev=0.006)
        K.box(X(0.03), 1.3, -0.03, X(5.82), 1.36, 0.03, fr, part=nm, bev=0.006)
        for u in (0.03, 2.9, 5.76):
            K.box(X(u), 0.08, -0.03, X(u + 0.06), 2.82, 0.03, fr, part=nm, bev=0.006)
        K.box(X(0.09), 0.14, -0.006, X(5.76), 1.3, 0.006, 'metal_green', part=nm, bev=0.0)        # sheet
        for u0 in (0.09, 2.96):
            K.pdecal('star_red', (X(u0 + 1.4), 0.75, -0.007), (0, 0, -1), 0.8, 0.8, opacity=0.95)
            K.pdecal('star_red', (X(u0 + 1.4), 0.75, 0.007), (0, 0, 1), 0.8, 0.8, opacity=0.95)
        k = 0; u = 0.2
        while u < 5.7:
            if abs(u - 2.93) > 0.08:
                K.box(X(u - 0.012), 1.36, -0.012, X(u + 0.012), 2.76, 0.012, 'metal_green', part=nm, bev=0.0)
            u += 0.16
        # diagonal brace (hinge-bottom -> centre-top of the lower bay)
        a = Vector((X(5.76), 0.14, 0)); b = Vector((X(0.09), 1.3, 0)); d = b - a
        z = d.normalized(); y = Vector((0, 0, 1)); x = y.cross(z)
        M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = (a + b) / 2 + Vector((0, 0, -0.02 * 1))
        K.obox(M, 0.05, 0.02, d.length, fr, part=nm, bev=0.004)
        for y in (0.45, 1.5, 2.55):
            K.box(X(5.6), y - 0.04, -0.035, X(5.85), y + 0.04, 0.035, 'steel_dark', part=nm, bev=0.004)
        K.cyl((X(0.12), 0.0, -0.06), (X(0.12), 1.0, -0.06), 0.012, 'steel', part=nm, n=6)          # drop rod
        if sx < 0:
            K.box(X(0.0), 1.0, -0.06, X(0.18), 1.12, 0.06, 'steel_dark', part=nm, bev=0.006)          # latch box
        K.cyl((X(0.35), 0.05, -0.05), (X(0.35), 0.05, 0.05), 0.05, 'rubber', part=nm, n=10)        # caster
        K.box(X(0.31), 0.05, -0.04, X(0.39), 0.1, 0.04, 'steel_dark', part=nm, bev=0.0)
        K.anchor(nm + '_handle', (X(0.25), 1.15, -0.08), part=nm)
    K.anchor('gate_centre', (0, 0, 0))
    K.finish(replaces='mod_tkwmap.js build(): gate leaves (2 quads), pillars (conD boxes), top rail (met box) at z -45',
             notes='Origin (0,0,-45), yaw 0, +Z = into the base. part_gate_l hinge (-5.85,0,0), part_gate_r hinge (5.85,0,0); '
                   'closed = rotation 0; open inwards with part_gate_l.rotation.y = -a, part_gate_r.rotation.y = +a (a up to ~1.5).',
             placements=[[0, 0, -45, 0.0]],
             expect_bbox=((-6.15, 0, -0.15), (6.15, 3.4, 0.15)), view=(0.45, 0.22, -1.0), lens=40, preview_kw={'dist_k': 0.75},
             budget_tris=12000)

elif V == 'boom_barrier':
    K = Kit(V, mode='atlas', tex=512, seed=65)
    K.box(-3.62, 0, -0.2, -3.18, 0.12, 0.2, 'concrete_dark', bev=0.01)
    K.box(-3.6, 0.12, -0.17, -3.2, 0.92, 0.17, 'red_paint', bev=0.012)
    K.box(-3.6, 0.12, -0.171, -3.2, 0.3, 0.171, 'yellow_paint', bev=0.004)
    K.box(-3.62, 0.92, -0.19, -3.18, 0.96, 0.19, 'steel_dark', bev=0.006)
    K.cyl((-3.4, 1.015, -0.19), (-3.4, 1.015, 0.19), 0.06, 'steel_dark', n=10)
    K.box(3.28, 0, -0.12, 3.52, 0.08, 0.12, 'concrete_dark', bev=0.006)
    K.box(3.34, 0.08, -0.05, 3.46, 0.88, 0.05, 'white_paint', bev=0.006)
    K.box(3.34, 0.45, -0.051, 3.46, 0.65, 0.051, 'red_paint', bev=0.003)
    for sz in (-1, 1):
        K.box(3.34, 0.88, sz * 0.05 - 0.012, 3.46, 0.97, sz * 0.05 + 0.012, 'steel_dark', bev=0.003)   # fork
    K.part('boom_arm', (-3.4, 1.015, 0))
    x = -3.35; k = 0
    while x < 3.6 - 1e-6:
        x1 = min(3.6, x + 0.6)
        K.box(x, 0.95, -0.06, x1, 1.08, 0.06, 'red_paint' if k % 2 == 0 else 'white_paint', part='boom_arm', bev=0.012)
        x = x1; k += 1
    K.box(-3.62, 0.97, -0.08, -3.45, 1.06, 0.08, 'steel_dark', part='boom_arm', bev=0.006)      # counterweight
    K.box(-0.21, 0.52, -0.012, 0.21, 0.94, 0.012, 'white_paint', part='boom_arm', bev=0.004)     # STOP plate
    for xx in (-0.15, 0.15):
        K.box(xx - 0.01, 0.94, -0.01, xx + 0.01, 0.95, 0.01, 'steel_dark', part='boom_arm', bev=0.0)
    K.pdecal('sign_stop', (0, 0.73, -0.013), (0, 0, -1), 0.4, 0.4, opacity=1.0, depth=0.02)
    K.pdecal('sign_stop', (0, 0.73, 0.013), (0, 0, 1), 0.4, 0.4, opacity=1.0, depth=0.02)
    K.finish(replaces='mod_tkwmap.js build(): boom bar box x -3.6..3.6, y .95..1.08, z -42.8..-42.68 (red)',
             notes='Origin (0,0,-42.74), yaw 0. part_boom_arm pivot (-3.4,1.015,0): rotation.z = +a raises the arm (a up to ~1.4). '
                   'Housing x -3.62..-3.18 and rest post at x 3.4 are new (stay inside the old bar length).',
             placements=[[0, 0, -42.74, 0.0]],
             expect_bbox=((-3.6, 0.95, -0.06), (3.6, 1.08, 0.06)), view=(0.55, 0.3, -1.0), lens=45, preview_kw={'dist_k': 0.8},
             budget_tris=4000, budget_bytes=400_000)

elif V == 'barrier_jersey':
    K = Kit(V, mode='atlas', tex=512, seed=66)
    prof = [(-0.3, 0.0), (0.3, 0.0), (0.3, 0.08), (0.17, 0.33), (0.09, 0.81), (-0.09, 0.81), (-0.17, 0.33), (-0.3, 0.08)]
    M = T(-1.0, 0, 0) @ Ry(PI / 2)   # profile in local (z, y); extrude along +x
    K.prism([(-z, y) for z, y in prof], 2.0, 'concrete', M=M, bev=0.02)
    K.box(-1.0, 0.0, -0.31, 1.0, 0.0, 0.31, 'concrete', bev=0.0)
    for x in (-0.6, 0.6):
        K.tube([(x - 0.08, 0.81, 0), (x - 0.08, 0.88, 0), (x + 0.08, 0.88, 0), (x + 0.08, 0.81, 0)], 0.012, 'steel_dark', n=6)
    for sz in (-1, 1):
        for x in (-0.75, 0.0, 0.75):
            K.box(x - 0.12, 0.36, sz * 0.165, x + 0.12, 0.5, sz * 0.165 + sz * 0.005, 'yellow_paint', bev=0.0)
    K.pdecal('streak1', (0, 0.45, -0.2), (0, 0.3, -1), 1.6, 0.8, opacity=0.6)
    K.finish(replaces='none (new prop: checkpoint / road-block barrier)',
             notes='Origin = footprint centre at ground, local +X along the barrier.', placements=[],
             expect_bbox=((-1.0, 0, -0.3), (1.0, 0.88, 0.3)), view=(0.8, 0.4, -1.0), lens=50, preview_kw={'dist_k': 0.95},
             budget_tris=3000, budget_bytes=300_000)
