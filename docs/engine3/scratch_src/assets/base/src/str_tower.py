"""str_tower.py — wooden watchtower with a rotating searchlight (4 at M.TOWERS (+-56, +-41)).
Model frame = the tower at (-56,-41) (inner corner towards +x,+z, ladder on the +z side).  Place the others with yaw:
  (-56,-41): 0   (56,-41): -pi/2   (-56,41): +pi/2   (56,41): pi   (local (1.1,1.1) -> each tower's inner corner).
Dimensions as mod_tkwmap.js: legs at (+-1.3,+-1.3) r .1->.08 to 6 m, platform +-1.7 at 6..6.18, railing to 7.15,
corner posts +-1.6 to 8.5, rusty roof 4 x 4 at 8.5..8.7, searchlight pole at (1.1, 7.15..7.5, 1.1), light origin (1.1, 7.75, 1.1).
Searchlight: part_searchlight_yaw (pivot (1.1,7.5,1.1), rotation.y = spot.yaw - towerYaw) > part_searchlight_head
(pivot (1.1,7.75,1.1), rotation.x = -spot.pit; rest = beam along local +Z).  anchor_spot = today's spot origin."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_base import *

K = Kit('watchtower', mode='atlas', tex=1024, seed=51)
W = 'wood_raw'
# legs (slightly weathered round timbers) on concrete footings
for a in (-1, 1):
    for b in (-1, 1):
        K.cyl((a * 1.3, 0, b * 1.3), (a * 1.3, 6.0, b * 1.3), 0.1, W, r1=0.085, n=10)
        K.box(a * 1.3 - 0.22, 0, b * 1.3 - 0.22, a * 1.3 + 0.22, 0.25, b * 1.3 + 0.22, 'concrete', bev=0.02)
        K.box(a * 1.3 - 0.13, 0.25, b * 1.3 - 0.13, a * 1.3 + 0.13, 0.4, b * 1.3 + 0.13, 'steel_dark', bev=0.006)
# cross bracing (planks) on the 3 outer sides + horizontal girts; ladder side (+z) gets girts only
def plank(p0, p1, w=0.16, t=0.045, mat=W):
    a = Vector(p0); b = Vector(p1); d = b - a; L = d.length
    z = d.normalized(); ref = Vector((0, 1, 0)) if abs(z.y) < 0.95 else Vector((1, 0, 0))
    x = ref.cross(z).normalized(); y = z.cross(x)
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = (a + b) / 2
    K.obox(M, w, t, L, mat, bev=0.006)
for y0, y1 in ((0.5, 3.1), (3.1, 5.8)):
    for side in ('-z', '+x', '-x'):
        for k, (s0, s1) in enumerate(((-1, 1), (1, -1))):
            if side == '-z': plank((s0 * 1.3, y0, -1.38 - 0.02 * k), (s1 * 1.3, y1, -1.38 - 0.02 * k))
            if side == '+x': plank((1.38 + 0.02 * k, y0, s0 * 1.3), (1.38 + 0.02 * k, y1, s1 * 1.3))
            if side == '-x': plank((-1.38 - 0.02 * k, y0, s0 * 1.3), (-1.38 - 0.02 * k, y1, s1 * 1.3))
for y in (0.5, 3.1, 5.8):
    K.box(-1.42, y - 0.08, -1.42, 1.42, y + 0.08, -1.36, W, bev=0.006); K.box(-1.42, y - 0.08, 1.36, 1.42, y + 0.08, 1.42, W, bev=0.006)
    K.box(-1.42, y - 0.08, -1.36, -1.36, y + 0.08, 1.36, W, bev=0.006); K.box(1.36, y - 0.08, -1.36, 1.42, y + 0.08, 1.36, W, bev=0.006)
# platform: joists + plank deck (today box +-1.7, 6..6.18)
for x in (-1.3, 0, 1.3):
    K.box(x - 0.07, 5.9, -1.7, x + 0.07, 6.06, 1.7, W, bev=0.008)
for k in range(17):
    z = -1.7 + k * 0.2
    K.box(-1.7, 6.06, z + 0.005, 1.7, 6.18, z + 0.195, W, bev=0.006)
K.box(0.6, 6.17, 0.9, 1.3, 6.185, 1.6, 'steel_dark', bev=0.0)   # hatch plate at the ladder
# parapet boards (today 4 boxes 0.1 thick, 6.18..7.15) built from horizontal boards + top rail
for (x0, z0, x1, z1) in ((-1.7, -1.7, 1.7, -1.6), (-1.7, 1.6, 1.7, 1.7), (-1.7, -1.6, -1.6, 1.6), (1.6, -1.6, 1.7, 1.6)):
    for k in range(4):
        y = 6.18 + k * 0.235
        K.box(x0, y + 0.01, z0, x1, y + 0.225, z1, W, bev=0.006)
    K.box(x0 - 0.02 * (x1 - x0 < 0.2), 7.1, z0 - 0.02 * (z1 - z0 < 0.2), x1 + 0.02 * (x1 - x0 < 0.2), 7.18, z1 + 0.02 * (z1 - z0 < 0.2), W, bev=0.008)
# corner posts to the roof (today +-1.6, 0.1 square, 6.18..8.5) + knee braces
for a in (-1, 1):
    for b in (-1, 1):
        K.box(a * 1.6 - 0.05, 6.18, b * 1.6 - 0.05, a * 1.6 + 0.05, 8.5, b * 1.6 + 0.05, W, bev=0.008)
        plank((a * 1.6, 7.9, b * 1.6), (a * 1.6, 8.45, b * 1.0), w=0.08, t=0.05)
        plank((a * 1.6, 7.9, b * 1.6), (a * 1.0, 8.45, b * 1.6), w=0.08, t=0.05)
for (x0, z0, x1, z1) in ((-1.65, -1.65, 1.65, -1.55), (-1.65, 1.55, 1.65, 1.65), (-1.65, -1.55, -1.55, 1.55), (1.55, -1.55, 1.65, 1.55)):
    K.box(x0, 8.42, z0, x1, 8.52, z1, W, bev=0.006)
# roof: rusty corrugated sheet 4 x 4, shallow hip (8.5 at eaves -> 8.7 centre) + edge trim
rv = [(-2, 8.5, -2), (2, 8.5, -2), (2, 8.5, 2), (-2, 8.5, 2), (0, 8.7, 0)]
K.mesh(rv, [(1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)], 'corr_rust')
K.mesh([(-2, 8.47, -2), (2, 8.47, -2), (2, 8.47, 2), (-2, 8.47, 2)], [(0, 1, 2, 3)], 'corr_rust')
for (x0, z0, x1, z1) in ((-2.0, -2.0, 2.0, -1.97), (-2.0, 1.97, 2.0, 2.0), (-2.0, -1.97, -1.97, 1.97), (1.97, -1.97, 2.0, 1.97)):
    K.box(x0, 8.45, z0, x1, 8.52, z1, 'steel_dark', bev=0.003)
for a in (-1, 1):
    for b in (-1, 1):
        K.tube([(a * 2.0, 8.5, b * 2.0), (0, 8.7, 0)], 0.025, 'steel_dark', n=5, caps=False)
# ladder on the +z side (today rungs at x +-.2, z 1.35, y k+.5)
for x in (-0.22, 0.22):
    K.box(x - 0.035, 0.0, 1.33, x + 0.035, 6.2, 1.41, W, bev=0.006)
for k in range(12):
    K.cyl((-0.2, 0.3 + k * 0.5, 1.37), (0.2, 0.3 + k * 0.5, 1.37), 0.022, W, n=6)
# searchlight pole + cable + junction box
K.cyl((1.1, 6.18, 1.1), (1.1, 7.5, 1.1), 0.09, 'steel_dark', n=10)
K.box(1.42, 6.5, 0.85, 1.58, 6.8, 1.05, 'olive_dark', bev=0.01)
K.tube([(1.5, 6.5, 0.95), (1.5, 6.25, 0.95), (1.32, 6.0, 1.32), (1.32, 0.3, 1.32)], 0.012, 'black', n=5)
# field telephone on the parapet
K.box(-1.55, 6.75, -1.0, -1.35, 6.95, -0.75, 'olive_dark', bev=0.01)
# ---- searchlight: yaw yoke + pitching drum lamp (0.5 m)
K.part('searchlight_yaw', (1.1, 7.5, 1.1))
K.cyl((1.1, 7.5, 1.1), (1.1, 7.56, 1.1), 0.14, 'steel_dark', n=14, part='searchlight_yaw')
for a in (-1, 1):
    K.box(1.1 + a * 0.33 - 0.03, 7.53, 1.1 - 0.05, 1.1 + a * 0.33 + 0.03, 7.82, 1.1 + 0.05, 'steel_dark', part='searchlight_yaw', bev=0.006)
K.box(1.1 - 0.36, 7.53, 1.1 - 0.05, 1.1 + 0.36, 7.58, 1.1 + 0.05, 'steel_dark', part='searchlight_yaw', bev=0.006)
K.part('searchlight_head', (1.1, 7.75, 1.1), parent='searchlight_yaw')
hp = 'searchlight_head'
K.revolve([(0.0, -0.3), (0.16, -0.3), (0.24, -0.22), (0.26, -0.1), (0.26, 0.2), (0.28, 0.21), (0.28, 0.25)], 16, 'olive_dark',
          M=T(1.1, 7.75, 1.1) @ Rx(math.pi / 2), part=hp, cap0=False, cap1=False)
K.revolve([(0.27, 0.235), (0.0, 0.235)], 16, 'lamp_glass', M=T(1.1, 7.75, 1.1) @ Rx(math.pi / 2), part=hp, cap0=False, cap1=False)
for a in (-1, 1):
    K.cyl((1.1 + a * 0.26, 7.75, 1.1), (1.1 + a * 0.31, 7.75, 1.1), 0.05, 'steel', n=10, part=hp)
K.box(1.1 - 0.04, 7.98, 1.1 - 0.15, 1.1 + 0.04, 8.02, 1.1 + 0.15, 'steel', part=hp, bev=0.004)   # handle
for k in range(5):
    K.box(1.1 - 0.2, 7.75 - 0.2 + k * 0.1, 1.1 - 0.3, 1.1 + 0.2, 7.75 - 0.18 + k * 0.1, 1.1 - 0.29, 'steel_dark', part=hp)  # rear vents
K.anchor('spot', (1.1, 7.75, 1.1), part=hp)
K.anchor('spot_lens', (1.1, 7.75, 1.1 + 0.26), part=hp)
K.anchor('guard', (-0.3, 6.18, -0.3))
K.pdecal('star_red', (0, 6.7, -1.72), (0, 0, -1), 0.55, 0.55, opacity=0.9)
K.pdecal('num_veh%d' % 3, (-1.72, 6.7, 0.0), (-1, 0, 0), 0.9, 0.38, opacity=0.85)
K.finish(replaces='mod_tkwmap.js build(): watchtower loop (4 legs cyl, platform/railing/posts/roof boxes, ladder rungs, searchlight pole) + spot origin; '
                  'searchlight housing did not exist (beam origin only)',
         notes='Origin = tower centre at ground, +Z = towards the ladder. Model is the (-56,-41) tower; yaws: (-56,-41) 0, (56,-41) -pi/2, (-56,41) +pi/2, (56,41) pi. '
               'part_searchlight_yaw: rotation.y = spot.yaw - towerYaw; part_searchlight_head: rotation.x = -spot.pit (rest beam = local +Z). '
               'anchor_spot = today M.spots[i].o (pivot); anchor_spot_lens = lens centre; anchor_guard = platform guard stand (y 6.18). '
               'Lens material is emissive (KHR emissive strength 8): set emissiveIntensity 0 when spot.on = 0.',
         placements=[[-56, 0, -41, 0.0], [56, 0, -41, -math.pi / 2], [-56, 0, 41, math.pi / 2], [56, 0, 41, math.pi]],
         expect_bbox=((-2, 0, -2), (2, 8.7, 2)), view=(1.0, 0.35, 0.9), lens=40, preview_kw={'dist_k': 0.85})
