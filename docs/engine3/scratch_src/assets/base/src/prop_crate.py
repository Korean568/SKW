"""prop_crate.py — wooden military ammunition crate (1.2 m cube) and the 2-high stack (1.2 x 1.2 x 2.4).
Replaces mod_tkwmap.js crate(x, z, s, h, yaw): box -s/2..s/2 x 0..h with a darker band at 45-55 % height.
Origin = footprint centre on the ground, +Z = crate front (stencil side), yaw = (x*7) % 1.5 as today.
Importer: crate  -> scale uniformly by s/1.2 ;  crate_tall -> used where h = 2.4 (s = 1.2), scale 1.
Run: blender -b --factory-startup --python-use-system-env --python prop_crate.py -- [tall]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_base import *

TALL = 'tall' in sys.argv
K = Kit('crate_tall' if TALL else 'crate', mode='atlas', tex=1024, seed=11)
s = 1.2; hs = s / 2

def crate(y0, h, k):
    """One crate (h tall) standing at y0; k = variant index (decal choice)."""
    e = 0.025   # batten thickness
    K.box(-hs + e, y0 + 0.012, -hs + e, hs - e, y0 + h - 0.012, hs - e, 'crate_wood', bev=0.004)
    # battens: vertical corner posts + top/bottom rails on every side
    for sx in (-1, 1):
        for sz in (-1, 1):
            K.box(sx * hs - (0.1 if sx > 0 else 0), y0, sz * hs - (0.1 if sz > 0 else 0), sx * hs + (0 if sx > 0 else 0.1), y0 + h, sz * hs + (0 if sz > 0 else 0.1), 'crate_wood', bev=0.006)
    for yy in (y0, y0 + h - 0.09):
        for sz in (-1, 1):
            K.box(-hs + 0.1, yy, sz * hs - (0.0 if sz > 0 else -0.0) - (e if sz > 0 else 0), hs - 0.1, yy + 0.09, sz * hs + (0 if sz > 0 else e), 'crate_wood', bev=0.005)
        for sx in (-1, 1):
            K.box(sx * hs - (e if sx > 0 else 0), yy, -hs + 0.1, sx * hs + (0 if sx > 0 else e), yy + 0.09, hs - 0.1, 'crate_wood', bev=0.005)
    # diagonal braces on the two side faces (x)
    for sx in (-1, 1):
        L = math.hypot(s - 0.2, h - 0.18); a = math.atan2(h - 0.18, s - 0.2)
        M = T(sx * (hs + 0.004), y0 + h / 2, 0) @ Rx(a)
        K.obox(M, 0.03, 0.08, L, 'crate_wood', bev=0.004)
    # lid battens
    for xx in (-0.3, 0.3):
        K.box(xx - 0.05, y0 + h - 0.012, -hs + 0.1, xx + 0.05, y0 + h + 0.008, hs - 0.1, 'crate_wood', bev=0.004)
    # steel strap = today's darker middle band (45-55 %), with buckle
    ym = y0 + h * 0.5
    K.box(-hs - 0.006, ym - 0.025, -hs - 0.006, hs + 0.006, ym + 0.025, hs + 0.006, 'steel_dark', bev=0.002, skip=('py', 'ny'))
    K.box(-0.05, ym - 0.035, hs + 0.004, 0.05, ym + 0.035, hs + 0.016, 'steel_dark', bev=0.003)
    # corner brackets
    for sx in (-1, 1):
        for sz in (-1, 1):
            for yy in (y0 + 0.01, y0 + h - 0.13):
                K.box(sx * hs - (0.12 if sx > 0 else -0.004) , yy, sz * (hs + 0.004) - 0.002, sx * hs + (0.004 if sx > 0 else 0.12), yy + 0.12, sz * (hs + 0.004) + 0.002, 'steel', bev=0.0015)
                K.box(sx * (hs + 0.004) - 0.002, yy, sz * hs - (0.12 if sz > 0 else -0.004), sx * (hs + 0.004) + 0.002, yy + 0.12, sz * hs + (0.004 if sz > 0 else 0.12), 'steel', bev=0.0015)
    # rope handles with wooden cleats on both x sides
    for sx in (-1, 1):
        x = sx * (hs + 0.035)
        K.box(sx * hs - (0 if sx > 0 else 0.016), y0 + h * 0.68, -0.22, sx * hs + (0.016 if sx > 0 else 0), y0 + h * 0.68 + 0.06, 0.22, 'crate_wood', bev=0.005)
        pts = [(sx * (hs + 0.03), y0 + h * 0.7, -0.17 + 0.34 * t) if 0 < t < 1 else (sx * (hs + 0.02), y0 + h * 0.71, -0.17 + 0.34 * t) for t in [i / 8 for i in range(9)]]
        pts = [(sx * (hs + 0.012 + 0.004 * math.sin(math.pi * t)), y0 + h * 0.66 - 0.09 * math.sin(math.pi * t), -0.17 + 0.34 * t) for t in [i / 10 for i in range(11)]]
        K.tube(pts, 0.011, 'canvas', n=6)
    # stencils (projected into the atlas)
    regs = ['num_veh%d' % (k % 5), 'star_red']
    K.pdecal(regs[0], (0, y0 + h * 0.72, hs), (0, 0, 1), 0.62, 0.26, opacity=0.9)
    K.pdecal('star_red', (0, y0 + h * 0.27, hs), (0, 0, 1), 0.28, 0.28, opacity=0.85)
    K.pdecal('sign_nofire', (0.0, y0 + h * 0.27, -hs), (0, 0, -1), 0.36, 0.14, opacity=1.0)
    K.pdecal('num_veh%d' % ((k + 2) % 5), (0, y0 + h + 0.008, 0.0), (0, 1, 0), 0.5, 0.21, up=(0, 0, -1), opacity=0.75)

if TALL:
    crate(0.0, 1.2, 0); crate(1.2, 1.2, 1)
else:
    crate(0.0, 1.2, 0)

H = 2.4 if TALL else 1.2
K.finish(replaces='mod_tkwmap.js crate(): box(-s/2,0,-s/2,s/2,h,s/2) wood (m 3) + darker band box at 45-55 % h',
         notes='Origin = footprint centre at ground, +Z = stencil front. Place at today crate(x,z,s,h,yaw): position (x,0,z), rotation.y = yaw, '
               + ('scale 1 (tall stack where h = 2.4).' if TALL else 'uniform scale s/1.2 (s = 1.1 ... 1.4).')
               + ' Bounds incl. battens/handles exceed the collision box by <= 4 cm per side.',
         placements=([[-48.6, 0, -34.2, (-48.6 * 7) % 1.5], [-20, 0, -30, (-20 * 7) % 1.5], [29.4, 0, -24.3, (29.4 * 7) % 1.5]] if TALL else
                     [[q[0], 0, q[1], (q[0] * 7) % 1.5, q[2] / 1.2] for q in [[-50, -34, 1.2], [-44, -23, 1.4], [-42.5, -23.3, 1.1], [-30, -37, 1.3], [-20, -28.6, 1.2],
                      [10, -24, 1.3], [28, -24.5, 1.2], [26, -14, 1.2], [-8, -26, 1.2], [-17, 15, 1.1], [16, 15, 1.2], [-53, 2, 1.2], [52, 14, 1.3], [52, -20, 1.2], [-26, -15, 1.2]]]),
         expect_bbox=((-0.6, 0, -0.6), (0.6, H, 0.6)), view=(1.0, 0.75, 1.3), lens=50, budget_tris=25000)
