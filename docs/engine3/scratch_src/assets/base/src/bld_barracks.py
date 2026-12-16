"""bld_barracks.py — company barracks, two variants from one generator (tile mode, vertex AO).
  barracks_open   = Barracks 1 (x -50..-22, z 18..27, h 3.5): enterable, south door at x -36 (1.5 m), 8 windows per long
                    side (south: the one in front of the door removed), interior: 10 two-tier bunks, table (intel #3),
                    2 ceiling lamps, linoleum floor, plastered walls (oil-paint dado), ceiling.  Real window openings with
                    glass (interior visible / lit by the engine's interior lights).
  barracks_closed = Barracks 2 (x -50..-22, z -10..-1): solid (one collision box today); windows = glass over lit / dark
                    interior cards (today's lit-window pattern), dummy door panel on the south wall at x -36.
Origin = footprint centre at ground (Barracks 1: (-36, 0, 22.5), Barracks 2: (-36, 0, -5.5)), +Z = north, yaw 0.
Run: run.sh bld_barracks.py open|closed"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_base import *
import kit_bld as KB
TH = KB.TH

OPEN = 'closed' not in sys.argv
CX, CZ = (-36.0, 22.5) if OPEN else (-36.0, -5.5)
K = Kit('barracks_open' if OPEN else 'barracks_closed', mode='tile', seed=21)
HX, HZ, H = 14.0, 4.5, 3.5

# ---- openings exactly as mod_tkwmap.js build(): w(n,on) = [-47.5 + 3.5k, 1.3, on(k)] (world x) -> local x + 36
def wl(on): return [(-47.5 + k * 3.5 - CX, 1.3, 1 if on(k) else 0) for k in range(8)]
if OPEN:
    wins = {'s': [q for q in wl(lambda k: k != 4 and k % 3 != 1) if abs(q[0]) > 1.5], 'n': wl(lambda k: k % 2 == 0)}
    doors = {'s': [(0.0, 1.5)]}
else:
    wins = {'n': wl(lambda k: k % 3 != 2), 's': wl(lambda k: k % 2 == 1)}
    doors = {}

ops = KB.shell(K, HX, HZ, H, doors, wins, interior=OPEN)
for op in ops:
    if op['kind'] == 'win':
        KB.window(K, op, lit_style='glass' if OPEN else 'card')
    else:
        KB.door_frame(K, op)
        KB.door_leaf(K, op, 'door', open_deg=95, hinge='left', inward=True)
        K.anchor('door', (op['u'], 0.0, -HZ - 0.4))

if not OPEN:
    # dummy door panel (today: box x -36.7..-35.3, y 0..2.2, z -10.2..-10.1)
    K.box(-0.7, 0.0, -HZ - 0.2, 0.7, 2.2, -HZ - 0.1, 'wood_door', bev=0.008)
    K.box(-0.78, 0.0, -HZ - 0.15, 0.78, 2.28, -HZ - 0.125, 'metal_green', bev=0.004)
    K.box(0.45, 1.0, -HZ - 0.24, 0.55, 1.05, -HZ - 0.2, 'steel', bev=0.003)
    K.box(-0.45, 0.0, -HZ - 0.55, 0.45, 0.14, -HZ - 0.125, 'concrete_dark', bev=0.015)

# ---- facade dressing: company plate, red slogan board, painted end-wall slogan, stains, cable + lamp bracket
K.decal('sign_b1' if OPEN else 'sign_b2', (-1.6 if OPEN else -1.4, 1.75, -HZ - TH / 2), (0, 0, -1), 0.9, 0.25, mat='sign')
K.box(2.0, 2.32, -HZ - TH / 2 - 0.05, 6.4, 2.98, -HZ - TH / 2, 'red_paint', bev=0.008)
K.decal('banner1' if OPEN else 'banner0', (4.2, 2.65, -HZ - TH / 2 - 0.05), (0, 0, -1), 4.3, 0.62, mat='sign', off=0.003)
for x in (2.2, 6.2):
    K.box(x - 0.03, 2.2, -HZ - TH / 2 - 0.08, x + 0.03, 3.05, -HZ - TH / 2 - 0.02, 'steel_dark', bev=0.003)
K.decal('slogan_w0' if OPEN else 'slogan_w2', (-HX - TH / 2, 2.55, 0.0), (-1, 0, 0), 7.6, 0.95)
K.decal('slogan_w3', (HX + TH / 2, 2.55, 0.0), (1, 0, 0), 7.2, 0.9)
for k, op in enumerate([o for o in ops if o['kind'] == 'win']):
    n = op['n']; c = op['c'] + (TH / 2) * (n[0] + n[2])
    p = (op['u'], 0.62, c) if op['ax'] == 'x' else (c, 0.62, op['u'])
    K.decal('streak%d' % (k % 3), p, n, 0.55, 0.9, off=0.008)
# rain streaks running down from the roof edge (dark) at irregular spacing
rs = K.rng
for n, L, cfun in (((0, 0, -1), 2 * HX, lambda u: (u, None, -HZ - TH / 2)), ((0, 0, 1), 2 * HX, lambda u: (u, None, HZ + TH / 2)),
                   ((-1, 0, 0), 2 * HZ, lambda u: (-HX - TH / 2, None, u)), ((1, 0, 0), 2 * HZ, lambda u: (HX + TH / 2, None, u))):
    u = -L / 2 + 0.6
    while u < L / 2 - 0.6:
        hgt = rs.uniform(0.9, 2.4); w = rs.uniform(0.35, 0.9)
        x, _, z = cfun(u); K.decal('streak2', (x, H - hgt / 2 - 0.02, z), n, w, hgt, off=0.01 + rs.uniform(0, 0.004))
        u += rs.uniform(1.4, 3.2)
for sd, n in (('s', (0, 0, -1)), ('n', (0, 0, 1))):
    for k in range(4):
        x = -10.5 + k * 7.0
        K.decal('splash', (x, 0.62, (HZ + TH / 2) * n[2]), n, 7.0, 0.5, off=0.04)
for sd, n in (('w', (-1, 0, 0)), ('e', (1, 0, 0))):
    for z in (-2.25, 2.25):
        K.decal('splash', ((HX + TH / 2) * n[0], 0.62, z), n, 4.5, 0.5, off=0.04)
# power cable along the south facade on porcelain insulators + entrance lamp bracket (unlit fixture)
zc = -HZ - TH / 2 - 0.06
K.tube([(-HX - 0.1, 3.1, zc), (-6, 3.05, zc), (0, 3.08, zc), (6, 3.05, zc), (HX + 0.1, 3.1, zc)], 0.008, 'black', n=5, caps=False)
for x in (-12, -6, 0, 6, 12):
    K.cyl((x, 3.0, -HZ - TH / 2), (x, 3.0, zc), 0.02, 'steel_dark', n=6)
    K.cyl((x, 3.06, zc), (x, 3.12, zc), 0.025, 'white_paint', n=8)
K.box(-0.1, 2.72, -HZ - TH / 2 - 0.25, 0.1, 2.76, -HZ - TH / 2, 'steel_dark', bev=0.004)
K.cyl((0, 2.76, -HZ - TH / 2 - 0.25), (0, 2.62, -HZ - TH / 2 - 0.25), 0.12, 'metal_green', r1=0.16, n=12)
# roof: vents + antenna stub kept under the 3 % height tolerance
for x in (-9, 0, 9):
    K.cyl((x, H + 0.22, 1.5), (x, H + 0.3, 1.5), 0.09, 'steel', n=10)
    K.cyl((x, H + 0.3, 1.5), (x, H + 0.32, 1.5), 0.13, 'steel_dark', n=10)
K.box(-HX - 0.35, H + 0.22, -HZ - 0.35, -HX - 0.05, H + 0.3, HZ + 0.35, 'concrete', bev=0.01)   # parapet lips
K.box(HX + 0.05, H + 0.22, -HZ - 0.35, HX + 0.35, H + 0.3, HZ + 0.35, 'concrete', bev=0.01)

if OPEN:
    # ---- interior (tag 'int': dropped in the LOD)
    K.grid(-HX + TH / 2, -HZ + TH / 2, HX - TH / 2, HZ - TH / 2, 0.015, 'lino', div=1.0, tag='int')
    K.grid(-HX + TH / 2, -HZ + TH / 2, HX - TH / 2, HZ - TH / 2, H - 0.02, 'ceiling', up=False, div=1.4, tag='int')
    for k in range(6):
        for zz in (19.0, 24.8):
            x = -47.5 + k * 4.2
            if abs(x + 36) < 2.4: continue
            KB.bunk(K, x - CX, zz - CZ)
    KB.table(K, -37.4 - CX, 21.6 - CZ, -34.6 - CX, 23.4 - CZ, 0.78)
    KB.bench(K, -37.3 - CX, 20.95 - CZ, -34.7 - CX, 21.3 - CZ); KB.bench(K, -37.3 - CX, 23.7 - CZ, -34.7 - CX, 24.05 - CZ)
    KB.ceiling_lamp(K, -43 - CX, 3.48, 22.5 - CZ, 'lamp_0'); KB.ceiling_lamp(K, -29 - CX, 3.48, 22.5 - CZ, 'lamp_1')
    # lockers along the end walls, rifle rack, wall posters / roster
    for z in (-3.6, -2.9, -2.2, 1.6, 2.3, 3.0):
        KB.cabinet(K, -HX + TH / 2, z, -HX + TH / 2 + 0.5, z + 0.65, 1.85, drawers=2, face='px')
    for z in (-3.0, -2.2, 2.0):
        KB.cabinet(K, HX - TH / 2 - 0.5, z, HX - TH / 2, z + 0.75, 1.85, drawers=2, face='nx')
    K.box(-3.4, 0.0, HZ - TH / 2 - 0.35, -1.0, 0.08, HZ - TH / 2 - 0.05, 'wood_dark', tag='int', bev=0.005)
    K.box(-3.4, 1.25, HZ - TH / 2 - 0.12, -1.0, 1.32, HZ - TH / 2 - 0.02, 'wood_dark', tag='int', bev=0.005)
    K.decal('poster', (2.0, 1.75, HZ - TH / 2), (0, 0, -1), 0.6, 0.85, mat='sign', tag='int', off=0.004)
    K.decal('roster', (3.0, 1.55, -HZ + TH / 2), (0, 0, 1), 0.5, 0.7, mat='sign', tag='int', off=0.004)
    K.decal('poster', (-HX + TH / 2, 1.8, 0.4), (1, 0, 0), 0.6, 0.85, mat='sign', tag='int', off=0.004)
    # intel #3 '부대 배치도' (deployment chart) on the table: world (-36, .78, 22.5), yaw 3 * .7
    KB.intel_paper(K, 'intel_3', (-36 - CX, 0.78, 22.5 - CZ), 3 * 0.7, 'sheet', 'opmap')


K.finish(replaces=('mod_tkwmap.js build(): bld(-50,18,-22,27,3.5,{hollow,doors s[-36,1.5],wins s/n}) + 10 bunks, table, inLamp x2 (Barracks 1)' if OPEN
                   else 'mod_tkwmap.js build(): bld(-50,-10,-22,-1,3.5,{wins n/s}) solid + dummy door box (Barracks 2)'),
         notes='Origin = footprint centre at ground, +Z north, yaw 0. Walls 0.25 m centred on the footprint lines (outer face at +-14.125 / +-4.625), '
               'roof slab y 3.5-3.72 with 0.35 m overhang. Tile-mode materials (UVs in metres / tile size) + COLOR_0 = baked AO x ground grime '
               '(multiplies baseColor). ' + ('Interior + door part_door (hinge pivot, open 100 deg outward; rotate about Y to animate). '
               'part_intel_3 = intel item #3 (hide when taken). anchor_lamp_0/1 = today M.lamps interior lamps (zone 1). Windows are real openings '
               'with alpha-blended glass; the interior is lit by the engine lights (no emissive windows).' if OPEN else
               'Solid shell: windows show emissive lit cards (today lit pattern) or dark cards behind dark glass.'),
         placements=[[CX, 0, CZ, 0]], expect_bbox=((-14.35, 0, -4.85), (14.35, 3.72, 4.85)), view=(-0.75, 0.33, -1.0) if OPEN else (0.8, 0.33, -1.0),
         lens=35, budget_tris=25000, preview_kw={'dist_k': 0.62 if OPEN else 0.72})
