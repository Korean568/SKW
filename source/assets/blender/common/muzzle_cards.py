# muzzle_cards.py — muzzle-flash star cards for mod_fx3 (DESIGN §2.1 "muzzle flash = 3 Blender star-card meshes (emissive,
# random roll) + PointLight pulse + smoke puff").
# games: tkw skw
# budget: 200 0.08
# maps: 512
# Frame: origin = the muzzle (pt_mz of the gun), +Z = the shot direction, +Y up, +X left. Metres, sized for a rifle
# (front star radius .05, side flame .12 long); the game scales per gun (pistol ~.6, akm ~1.15) and rolls about Z.
# Nodes: star0 star1 star2 (EMPTY at the muzzle, mesh child '<node>_mesh'): one flash each = a front star card (XY plane,
# seen from behind the gun in first person) + two crossed side cards (YZ and XZ planes, seen from the side / third person).
# Material 'muzzle_flash': 512² RGBA atlas (2x2 cells: star A, star B, star C, side flame), straight colour, alpha = coverage;
# baseColorTexture + emissiveTexture (same image), emissive strength 4, alphaMode BLEND, double-sided.  mod_fx3 may swap it
# for its own additive TSL material that reads the same texture (map = .material.map).
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy
import numpy as np

T = 512                   # atlas size (2x2 cells of 256)
C = T // 2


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


def atlas():
    A = np.zeros((T, T, 4))
    A[C:, :C] = star_cell(11, 4, [.75, .62], 7, .0)         # star0 (top-left in UV: v 0.5..1, u 0..0.5): 4 long prongs
    A[C:, C:] = star_cell(23, 5, [.7, .5, .62], 6, .25)     # star1 (top-right): 5 prongs, slight twist
    A[:C, :C] = star_cell(37, 7, [.62, .4, .55, .35], 5, .0)  # star2 (bottom-left): 7 shorter irregular prongs
    A[:C, C:] = side_cell(41)                               # side flame (bottom-right)
    return A


g = K.Kit('muzzle_cards')
CELL = {0: (0, .5), 1: (.5, .5), 2: (0, 0), 'side': (.5, 0)}     # lower-left UV corner of each 0.5 x 0.5 cell
R, L, W = .05, .12, .036       # front star half size, side flame length / half width


def quad(name, P, cell, node, flip=False):
    u0, v0 = CELL[cell]
    e = .004
    uv = [(u0 + e, v0 + e), (u0 + .5 - e, v0 + e), (u0 + .5 - e, v0 + .5 - e), (u0 + e, v0 + .5 - e)]
    if flip: uv = [(a, 2 * v0 + .5 - b) for a, b in uv]
    g.mesh(name, P, [(0, 1, 2, 3)], 'muzzle_flash', node=node, uvs=uv, smooth=False)


for i in range(3):
    node = 'star%d' % i
    g.pivot(node, (0, 0, 0))
    z = .004 + .002 * i
    quad(node + '_front', [(-R, -R, z), (R, -R, z), (R, R, z), (-R, R, z)], i, node)
    wi = W * (1.0, .85, 1.12)[i]
    Li = L * (1.0, .9, .8)[i]
    quad(node + '_side_y', [(0, -wi, 0), (0, -wi, Li), (0, wi, Li), (0, wi, 0)], 'side', node, flip=i == 1)   # YZ plane
    quad(node + '_side_x', [(-wi, 0, 0), (-wi, 0, Li), (wi, 0, Li), (wi, 0, 0)], 'side', node, flip=i != 1)  # XZ plane
g.finish()

# hand-made material: straight-colour RGBA atlas -> base colour + alpha + emission (no bake)
A = atlas()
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
