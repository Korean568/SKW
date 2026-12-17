# muzzle_cards.py — muzzle-flash star cards for mod_fx3 (DESIGN §2.1 "muzzle flash = 3 Blender star-card meshes (emissive,
# random roll) + PointLight pulse + smoke puff").
# games: tkw skw
# budget: 400 0.25
# maps: 1k
# Frame: origin = the muzzle (pt_mz of the gun), +Z = the shot direction, +Y up, +X left. Metres, sized for a rifle
# (front star radius .05, side flame .12 long); the game scales per gun (pistol ~.6, akm ~1.15) and rolls about Z.
# Nodes: star0 star1 star2 (EMPTY at the muzzle, mesh child '<node>_mesh'): one flash each, multi-layer (P04b realism pass):
#   front (XY plane, first person): white-hot core card + prong star + a dimmer, bigger gas-plume card further forward (+ sparks)
#   side (planes through the bore, third person): two crossed primary-flame cards + a secondary-flash ball card ahead of the
#   muzzle (Mach-disk hot spot, ragged re-ignition ball) + a fan of unburnt-powder sparks (star0, star2)
# Material 'muzzle_flash': 1024² RGBA atlas (4x4 cells of 256: stars A B C + core / side flames A B C + ball / plumes A B +
# sparks front + sparks side / empty row), straight colour, alpha = coverage;
# baseColorTexture + emissiveTexture (same image), emissive strength 4, alphaMode BLEND, double-sided.  mod_fx3 may swap it
# for its own additive TSL material that reads the same texture (map = .material.map).
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy
import numpy as np

C = 256                   # one atlas cell


def _noise1(seed, n, k=24):
    """smooth periodic 1-D noise over n samples (sum of k random harmonics with 1/f falloff), zero-mean, ~unit"""
    rng = np.random.default_rng(seed)
    x = np.arange(n) / n
    s = np.zeros(n)
    for f in range(1, k + 1):
        s += rng.standard_normal() / f * np.cos(2 * math.pi * f * x + rng.random() * 2 * math.pi)
    return s / (s.std() + 1e-9)


def ramp(t):
    """flash temperature: white core -> yellow -> orange -> deep red edge (straight sRGB colour)"""
    stops = [(0, (.55, .08, .01)), (.3, (1, .32, .05)), (.6, (1, .62, .18)), (.85, (1, .9, .6)), (1, (1, 1, .95))]
    t = np.clip(t, 0, 1)
    return np.stack([np.interp(t, [p for p, _ in stops], [c[i] for _, c in stops]) for i in range(3)], -1)


def star_cell(seed, prongs, lens, sharp, twist=0.0):
    """front view of one flash: core glow + sharp prongs with jagged edges -> (C, C, 4)"""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:C, 0:C].astype(np.float64)
    u, v = (xx + .5) / C * 2 - 1, (yy + .5) / C * 2 - 1
    r = np.sqrt(u * u + v * v)
    th = np.arctan2(v, u)
    lim = .16 + np.zeros_like(r)
    base = rng.random() * 2 * math.pi
    for k in range(prongs):
        a = base + 2 * math.pi * k / prongs + rng.normal() * .12
        L = lens[k % len(lens)] * (.85 + .3 * rng.random())
        d = np.cos(th - a - twist * r)
        lim += L * np.maximum(d, 0) ** sharp
    ang = ((th + math.pi) / (2 * math.pi) * 1024).astype(int) % 1024
    jag = _noise1(seed + 1, 1024, 64)[ang]
    lim *= 1 + .1 * jag
    streak = .75 + .25 * _noise1(seed + 2, 1024, 96)[ang]
    body = np.clip(1 - r / np.maximum(lim, 1e-3), 0, 1) ** 1.3 * streak
    core = np.exp(-(r / .17) ** 2)
    I = np.clip(body * .9 + core, 0, 1)
    a = np.clip(I * 1.4, 0, 1) * (r < .985)
    col = ramp(I ** .8)
    return np.concatenate([col, a[..., None]], -1)


def smooth01(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def side_cell(seed):
    """side view of the flame: u = along the shot (muzzle at u = 0), v = across"""
    yy, xx = np.mgrid[0:C, 0:C].astype(np.float64)
    u, v = (xx + .5) / C, (yy + .5) / C * 2 - 1
    w = .08 + .5 * np.sin(math.pi * np.clip(u, 0, 1) ** .55) * (1 - u) ** .35
    ui = (u * C).astype(int).clip(0, C - 1)
    vi = ((v * .5 + .5) * C).astype(int).clip(0, C - 1)
    j = np.where(v > 0, _noise1(seed, C, 14)[ui], _noise1(seed + 7, C, 14)[ui])    # upper / lower edge flicker apart
    w = w * (1 + .16 * j * smooth01(u, .05, .3))
    off = .05 * _noise1(seed + 3, C, 8)[ui]
    d = np.abs(v - off) / np.maximum(w, 1e-3)
    body = np.clip(1 - d, 0, 1) ** 1.2
    heat = np.clip(1 - u * 1.1, 0, 1)
    flow = .8 + .2 * _noise1(seed + 9, C, 40)[vi]                                     # gas streaks along the shot
    tongues = 1 - .3 * np.clip(_noise1(seed + 5, C, 6)[ui], 0, 2) * smooth01(u, .15, .45)
    I = np.clip(body * (.35 + .75 * heat) * tongues * flow + np.exp(-((u / .1) ** 2 + (v / .12) ** 2)), 0, 1)
    a = np.clip(I * 1.5, 0, 1) * (u < .985) * (np.abs(v) < .985)
    return np.concatenate([ramp(I ** .85), a[..., None]], -1)


def core_cell(seed):
    """front view of the white-hot core: tight disc + soft halo + fine radial streaks"""
    yy, xx = np.mgrid[0:C, 0:C].astype(np.float64)
    u, v = (xx + .5) / C * 2 - 1, (yy + .5) / C * 2 - 1
    r = np.sqrt(u * u + v * v); th = np.arctan2(v, u)
    ang = ((th + math.pi) / (2 * math.pi) * 1024).astype(int) % 1024
    rays = np.clip(_noise1(seed, 1024, 200)[ang], 0, None) ** 2 * np.exp(-r * 4.5) * .4 * smooth01(1 - r, 0, .3)
    I = np.clip(np.exp(-(r / .2) ** 2) * 1.2 + np.exp(-(r / .38) ** 2) * .3 + rays, 0, 1) * smooth01(1 - r, 0, .25)
    return np.concatenate([ramp(np.clip(I * 1.1, 0, 1) ** .7), np.clip(I * 1.3, 0, 1)[..., None]], -1)


def plume_cell(seed):
    """front view of the expanding gas plume ahead of the muzzle: lobed, ragged ring, dim orange (drawn further forward)"""
    yy, xx = np.mgrid[0:C, 0:C].astype(np.float64)
    u, v = (xx + .5) / C * 2 - 1, (yy + .5) / C * 2 - 1
    r = np.sqrt(u * u + v * v); th = np.arctan2(v, u)
    ang = ((th + math.pi) / (2 * math.pi) * 1024).astype(int) % 1024
    lobe = .62 + .09 * _noise1(seed, 1024, 10)[ang] + .05 * _noise1(seed + 1, 1024, 60)[ang]
    d = r / np.maximum(lobe, .05)
    ring = np.exp(-((d - .55) / .3) ** 2) * .55 + np.exp(-(d / .35) ** 2) * .4
    rng = np.random.default_rng(seed + 2)
    blot = np.zeros_like(r)
    for _ in range(18):                                   # turbulent hot pockets
        cx, cy, rr = rng.uniform(-.55, .55), rng.uniform(-.55, .55), rng.uniform(.06, .2)
        blot += np.exp(-(((u - cx) ** 2 + (v - cy) ** 2) / rr ** 2)) * rng.uniform(.2, .6)
    I = np.clip(ring * (.7 + .5 * blot) * smooth01(1 - d, 0, .35), 0, 1) * .55
    return np.concatenate([ramp(I * 1.15), np.clip(I * 1.6, 0, 1)[..., None]], -1)


def sparks_cell(seed, side=False):
    """unburnt powder grains: thin bright streaks (front: radial from the centre · side: fanning forward from the muzzle at u = 0)"""
    yy, xx = np.mgrid[0:C, 0:C].astype(np.float64)
    u, v = (xx + .5) / C, (yy + .5) / C
    rng = np.random.default_rng(seed)
    I = np.zeros((C, C))
    for _ in range(34 if side else 40):
        if side:
            a = rng.normal(0, .22); x0, y0 = .02, .5 + rng.normal(0, .03); L = rng.uniform(.35, .95)
            x1, y1 = x0 + L * math.cos(a), y0 + L * math.sin(a)
        else:
            a = rng.uniform(0, 2 * math.pi); r0 = rng.uniform(.08, .35); L = rng.uniform(.15, .5)
            x0, y0 = .5 + r0 * math.cos(a) * .5, .5 + r0 * math.sin(a) * .5
            x1, y1 = .5 + (r0 + L) * math.cos(a) * .5, .5 + (r0 + L) * math.sin(a) * .5
        dx, dy = x1 - x0, y1 - y0; ll = dx * dx + dy * dy + 1e-9
        t = np.clip(((u - x0) * dx + (v - y0) * dy) / ll, 0, 1)
        d = np.sqrt((u - x0 - t * dx) ** 2 + (v - y0 - t * dy) ** 2)
        w = rng.uniform(.0025, .0055)
        I = np.maximum(I, np.exp(-(d / w) ** 2) * (1 - t) ** .6 * rng.uniform(.45, 1.0) * smooth01(t, 0, .08))
    edge = smooth01(np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)), 0, .03)
    I = np.clip(I, 0, 1) * edge
    return np.concatenate([ramp(.45 + .55 * I), np.clip(I * 1.2, 0, 1)[..., None]], -1)


def ball_cell(seed):
    """side view of the secondary flash: the fuel-rich gas re-igniting ahead of the muzzle as a ragged orange ball (u = along the shot)"""
    yy, xx = np.mgrid[0:C, 0:C].astype(np.float64)
    u, v = (xx + .5) / C, (yy + .5) / C * 2 - 1
    ui = (u * C).astype(int).clip(0, C - 1)
    w = .5 * np.sin(math.pi * np.clip((u - .08) / .9, 0, 1)) ** .8 * (1 + .18 * _noise1(seed, C, 12)[ui])
    d = np.abs(v - .04 * _noise1(seed + 3, C, 6)[ui]) / np.maximum(w, 1e-3)
    rng = np.random.default_rng(seed + 4)
    blot = np.zeros_like(u)
    for _ in range(22):
        cx, cy, rr = rng.uniform(.2, .85), rng.uniform(-.35, .35), rng.uniform(.05, .16)
        blot += np.exp(-(((u - cx) ** 2 + (v - cy) ** 2) / rr ** 2)) * rng.uniform(.2, .7)
    neck = np.exp(-((u / .07) ** 2 + (v / .08) ** 2)) * .8                     # Mach-disk hot spot just ahead of the muzzle
    I = np.clip(np.clip(1 - d, 0, 1) ** 1.4 * (.35 + .6 * blot) * .6 + neck, 0, 1) * (u < .985) * (np.abs(v) < .985)
    return np.concatenate([ramp(I ** .9), np.clip(I * 1.4, 0, 1)[..., None]], -1)


T = 1024                  # atlas size (4x4 cells of 256; the bottom row is empty)
GRID = 4
CELL = {}


def atlas():
    A = np.zeros((T, T, 4))
    def put(key, col, row, img):
        A[row * C:(row + 1) * C, col * C:(col + 1) * C] = img
        CELL[key] = (col / GRID, row / GRID)
    put('star0', 0, 3, star_cell(11, 4, [.75, .62], 7, .0))           # 4 long prongs (flash-hider slots)
    put('star1', 1, 3, star_cell(23, 5, [.7, .5, .62], 6, .25))       # 5 prongs, slight twist
    put('star2', 2, 3, star_cell(37, 7, [.62, .4, .55, .35], 5, .0))  # 7 shorter irregular prongs
    put('core', 3, 3, core_cell(5))
    put('side0', 0, 2, side_cell(41))
    put('side1', 1, 2, side_cell(53))
    put('side2', 2, 2, side_cell(67))
    put('ball', 3, 2, ball_cell(71))
    put('plume0', 0, 1, plume_cell(83))
    put('plume1', 1, 1, plume_cell(97))
    put('sparks', 2, 1, sparks_cell(101))
    put('sparks_side', 3, 1, sparks_cell(113, side=True))
    return A


A = atlas()
g = K.Kit('muzzle_cards')
R, L, W = .05, .12, .036       # front star half size, side flame length / half width (rifle; the game scales per gun)


def quad(name, P, cell, node, flip=False):
    u0, v0 = CELL[cell]
    e, s = .003, 1.0 / GRID
    uv = [(u0 + e, v0 + e), (u0 + s - e, v0 + e), (u0 + s - e, v0 + s - e), (u0 + e, v0 + s - e)]
    if flip: uv = [(a, 2 * v0 + s - b) for a, b in uv]
    g.mesh(name, P, [(0, 1, 2, 3)], 'muzzle_flash', node=node, uvs=uv, smooth=False)


def front(name, cell, node, r, z, roll=0.0):
    c, s_ = math.cos(math.radians(roll)), math.sin(math.radians(roll))
    P = [(x * c - y * s_, x * s_ + y * c, z) for (x, y) in ((-r, -r), (r, -r), (r, r), (-r, r))]
    quad(name, P, cell, node)


def side(name, cell, node, w, z0, z1, ang, flip=False):
    """card in the plane through the bore axis at angle ang (deg) from the YZ plane"""
    a = math.radians(ang); ex, ey = math.sin(a), math.cos(a)
    quad(name, [(-w * ex, -w * ey, z0), (-w * ex, -w * ey, z1), (w * ex, w * ey, z1), (w * ex, w * ey, z0)], cell, node, flip=flip)


# each flash = 4 layers: white-hot core + prong star (front) · primary flame tongues (2 crossed side cards) · secondary flash
# ball / plume ahead of the muzzle (dimmer, bigger) · a spray of unburnt powder sparks (star0 + star2)
for i in range(3):
    node = 'star%d' % i
    g.pivot(node, (0, 0, 0))
    z = .004 + .002 * i
    wi = W * (1.0, .85, 1.12)[i]
    Li = L * (1.0, .9, .8)[i]
    front(node + '_front', 'star%d' % i, node, R, z)
    front(node + '_core', 'core', node, R * .55, z - .002, roll=20 * i)
    front(node + '_plume', 'plume%d' % (i % 2), node, R * (1.35, 1.15, 1.5)[i], .035 + .01 * i, roll=45 + 30 * i)
    side(node + '_side_y', 'side%d' % i, node, wi, 0, Li, 0, flip=i == 1)                     # YZ plane
    side(node + '_side_x', 'side%d' % ((i + 1) % 3), node, wi, 0, Li, 90, flip=i != 1)       # XZ plane
    side(node + '_ball', 'ball', node, wi * (1.5, 1.25, 1.7)[i], .01, Li * (1.55, 1.4, 1.7)[i], 45 + 90 * (i % 2), flip=i == 2)
    if i != 1:
        front(node + '_sparks', 'sparks', node, R * 1.8, z + .006, roll=60 * i)
        side(node + '_sparks_side', 'sparks_side', node, Li * .5, 0, Li * 1.6, 135 - 90 * (i // 2), flip=i == 2)
g.finish()

# hand-made material: straight-colour RGBA atlas -> base colour + alpha + emission (no bake)
img = bpy.data.images.new('muzzle_flash', T, T, alpha=True)
img.colorspace_settings.name = 'sRGB'
img.alpha_mode = 'STRAIGHT'
img.pixels.foreach_set(A.astype(np.float32).reshape(-1))
img.pack()
m = g.mats['muzzle_flash']
m.blend_method = 'BLEND'
m.use_backface_culling = False
try: m.shadow_method = 'NONE'
except Exception: pass
nt = m.node_tree
for n in list(nt.nodes): nt.nodes.remove(n)
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
nt.links.new(tx.outputs['Alpha'], bs.inputs['Alpha'])
nt.links.new(tx.outputs['Color'], bs.inputs['Emission Color'])
bs.inputs['Emission Strength'].default_value = 4.0
bs.inputs['Roughness'].default_value = 1.0
nt.links.new(bs.outputs[0], out.inputs['Surface'])


def spread():
    """review shots only: put the three flashes side by side (after the export)"""
    for i, nm in enumerate(('star0', 'star1', 'star2')):
        e = bpy.data.objects.get(nm)
        if e: e.location.x += (i - 1) * .16


K.run(g, bake_kw=False, before_turntable=spread, turntable_kw=dict(views=[K.Vector((-1, -.15, .25)), K.Vector((0, 1, .05)), K.Vector((-1, -1, .5)), K.Vector((-.2, -1, 1.2))]))
