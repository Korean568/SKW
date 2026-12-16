"""bld_hq.py — command post / HQ (지휘소) with full interior (tile mode, vertex AO).
Footprint x -12..12, z 14..28, h 3.8 (mod_tkwmap.js M.HQ).  Origin = (0, 0, 21) world, +Z north, yaw 0.
Rooms exactly as today: corridor along the south (z 14..19.5), inner wall z 19.5 (0.16 thick, doors x -8/0/8, 1.2 m),
partitions x = +-4 -> intel room (W), comms room (centre), Ko Seon-ok's office (E).  Doors S (x 0, 1.6 m), E and W (z 16.6, 1.4 m).
Interior seen through the doors and windows: plastered walls with oil-paint dado, linoleum, red carpet in the office,
furniture at today's coordinates (+ extra dressing that stays inside today's collision boxes or is non-solid).
Intel items #0-#2 are part_intel_0..2 (hide when taken).  Lamps = anchor_lamp_0..4 (today's M.lamps, zone 2)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_base import *
import kit_bld as KB
TH = KB.TH

CX, CZ = 0.0, 21.0
K = Kit('hq', mode='tile', seed=31)
HX, HZ, H = 12.0, 7.0, 3.8
L = lambda x, z: (x - CX, z - CZ)          # world -> local
wn = lambda a: (a, 1.4, 1)
doors = {'s': [(0.0, 1.6)], 'e': [(16.6 - CZ, 1.4)], 'w': [(16.6 - CZ, 1.4)]}
wins = {'s': [(-8, 1.4, 1), (-4, 1.4, 0), (4, 1.4, 1), (8, 1.4, 1)], 'n': [wn(-8), wn(0), wn(8)], 'w': [wn(23.5 - CZ)], 'e': [wn(23.5 - CZ)]}
ops = KB.shell(K, HX, HZ, H, doors, wins, mat='concrete_beige', interior=True)
for op in ops:
    if op['kind'] == 'win': KB.window(K, op, lit_style='glass')
    else: KB.door_frame(K, op)
# doors: south double door (open inward), east/west single (open inward)
sop = [o for o in ops if o['kind'] == 'door' and o['side'] == 's'][0]
for hinge, nm in (('left', 'door_s_l'), ('right', 'door_s_r')):
    o2 = dict(sop); o2['w'] = 0.8 + 0.06; o2['u'] = sop['u'] - 0.37 if hinge == 'left' else sop['u'] + 0.37
    KB.door_leaf(K, o2, nm, open_deg=80, hinge=hinge, inward=True)
for sd in ('e', 'w'):
    op = [o for o in ops if o['kind'] == 'door' and o['side'] == sd][0]
    KB.door_leaf(K, op, 'door_' + sd, open_deg=85, hinge='left' if sd == 'e' else 'right', inward=True)
K.anchor('door_s', (0.0, 0.0, -HZ - 0.4)); K.anchor('door_e', (HX + 0.4, 0, 16.6 - CZ)); K.anchor('door_w', (-HX - 0.4, 0, 16.6 - CZ))

# ---- entrance: red sign board 5.2 x 0.7 (today box x -2.6..2.6, y 2.6..3.3, z 13.8..13.88) with gold frame + lamp brackets
zs = 13.8 - CZ
K.box(-2.6, 2.6, zs - 0.03, 2.6, 3.3, zs + 0.08, 'red_paint', bev=0.01)
K.decal('sign_hq', (0, 2.95, zs - 0.03), (0, 0, -1), 5.16, 0.66, mat='sign', off=0.003)
for x in (-2.75, 2.75):
    K.box(x - 0.04, 2.9, zs - 0.4, x + 0.04, 2.95, zs + 0.08, 'steel_dark', bev=0.004)
    K.cyl((x, 2.95, zs - 0.4), (x, 2.82, zs - 0.4), 0.09, 'metal_green', r1=0.13, n=10)
# canopy is part of door_frame(); flanking slogan boards
for x, reg in ((-7.0, 'banner0'), (7.0, 'banner2')):
    K.box(x - 2.1, 2.45, -HZ - TH / 2 - 0.05, x + 2.1, 3.05, -HZ - TH / 2, 'red_paint', bev=0.008)
    K.decal(reg, (x, 2.75, -HZ - TH / 2 - 0.05), (0, 0, -1), 4.1, 0.56, mat='sign', off=0.003)
K.decal('slogan_w1', (-HX - TH / 2, 2.85, 0.0), (-1, 0, 0), 7.0, 0.85)
K.decal('slogan_w2', (HX + TH / 2, 2.85, 0.0), (1, 0, 0), 7.0, 0.85)
rs = K.rng
for n, Ln, cfun in (((0, 0, -1), 2 * HX, lambda u: (u, -HZ - TH / 2)), ((0, 0, 1), 2 * HX, lambda u: (u, HZ + TH / 2)),
                    ((-1, 0, 0), 2 * HZ, lambda u: (-HX - TH / 2, u)), ((1, 0, 0), 2 * HZ, lambda u: (HX + TH / 2, u))):
    u = -Ln / 2 + 0.6
    while u < Ln / 2 - 0.6:
        hg = rs.uniform(0.8, 2.2); w = rs.uniform(0.3, 0.8); x, z = cfun(u)
        K.decal('streak2', (x, H - hg / 2 - 0.02, z), n, w, hg, off=0.01 + rs.uniform(0, 0.004)); u += rs.uniform(1.5, 3.4)
    for k in range(int(Ln // 6) + 1):
        uu = -Ln / 2 + 3 + k * 6
        if uu > Ln / 2 - 1: break
        x, z = cfun(uu); K.decal('splash', (x, 0.6, z), n, 6.0, 0.5, off=0.04)
for k, op in enumerate([o for o in ops if o['kind'] == 'win']):
    n = op['n']; c = op['c'] + (TH / 2) * (n[0] + n[2])
    p = (op['u'], 0.62, c) if op['ax'] == 'x' else (c, 0.62, op['u'])
    K.decal('streak%d' % (k % 2), p, n, 0.5, 0.85, off=0.008)
# roof: vents, cable conduit to the comms room
for x, z in ((-8, 3), (0, 5), (8, 3), (0, -4)):
    K.cyl((x, H + 0.22, z), (x, H + 0.3, z), 0.09, 'steel', n=10); K.cyl((x, H + 0.3, z), (x, H + 0.32, z), 0.13, 'steel_dark', n=10)
K.tube([(0.5, H + 0.26, 5.5), (0.5, H + 0.26, HZ + 0.3), (0.5, H - 0.2, HZ + 0.3), (0.5, 1.4, HZ + 0.3)], 0.025, 'black', n=6)
K.box(-HX - 0.35, H + 0.22, -HZ - 0.35, -HX - 0.05, H + 0.3, HZ + 0.35, 'concrete_beige', bev=0.01)
K.box(HX + 0.05, H + 0.22, -HZ - 0.35, HX + 0.35, H + 0.3, HZ + 0.35, 'concrete_beige', bev=0.01)

# =============================== interior (tag 'int') ===============================
I = 'int'
K.grid(-HX + TH / 2, -HZ + TH / 2, HX - TH / 2, HZ - TH / 2, 0.015, 'lino', div=1.0, tag=I)
K.grid(-HX + TH / 2, -HZ + TH / 2, HX - TH / 2, HZ - TH / 2, H - 0.02, 'ceiling', up=False, div=1.5, tag=I)
zi = 19.5 - CZ
K.wall('x', zi, -HX + TH / 2, HX - TH / 2, 0.0, H - 0.02, 0.16, 'plaster_int', openings=[(x - 0.6, x + 0.6, 0.0, 2.25) for x in (-8, 0, 8)],
       du=1.0, vbreaks=(1.05, 2.25), mat_in='plaster_int', mat_reveal='plaster_int', tag=I, bev=0.006)
for x in (-4, 4):
    K.wall('z', x, zi + 0.08, HZ - TH / 2, 0.0, H - 0.02, 0.16, 'plaster_int', du=1.0, vbreaks=(1.05, 2.25), mat_in='plaster_int', mat_reveal='plaster_int', tag=I, bev=0.006)
for x in (-8, 0, 8):   # inner door frames + leaves open into the rooms
    K.box(x - 0.66, 0, zi - 0.1, x - 0.6, 2.28, zi + 0.1, 'metal_green', tag=I, bev=0.004); K.box(x + 0.6, 0, zi - 0.1, x + 0.66, 2.28, zi + 0.1, 'metal_green', tag=I, bev=0.004)
    K.box(x - 0.66, 2.25, zi - 0.1, x + 0.66, 2.31, zi + 0.1, 'metal_green', tag=I, bev=0.004)
    M = T(x - 0.58, 0, zi + 0.08) @ Ry(-math.radians(80))
    K.box(0, 0.02, -0.02, 1.14, 2.2, 0.02, 'wood_door', tag=I, M=M, bev=0.006)
    K.box(1.0, 1.0, 0.02, 1.06, 1.04, 0.07, 'steel', tag=I, M=M, bev=0.003)
# skirting boards
for (x0, z0, x1, z1) in ((-HX + TH / 2, -HZ + TH / 2, HX - TH / 2, -HZ + TH / 2 + 0.02), (-HX + TH / 2, zi - 0.1, HX - TH / 2, zi - 0.08), (-HX + TH / 2, HZ - TH / 2 - 0.02, HX - TH / 2, HZ - TH / 2)):
    K.box(x0, 0, z0, x1, 0.1, z1, 'wood_dark', tag=I)
lamps = [((-6, 16.8), 'lamp_0'), ((6, 16.8), 'lamp_1'), ((-8, 23.8), 'lamp_2'), ((0, 23.8), 'lamp_3'), ((8, 23.8), 'lamp_4')]
for (x, z), nm in lamps:
    KB.ceiling_lamp(K, x, 3.75, z - CZ, nm, mat='emit_cool' if nm == 'lamp_3' else 'lamp_glass')

# --- corridor: 2 metal benches/boxes (today 1.4 x 0.6 x 0.9), portrait + slogans, notice board, extinguishers
for x0 in (-11.2, 9.8):
    KB.cabinet(K, x0, 14.6 - CZ, x0 + 1.4, 15.2 - CZ, 0.9, mat='metal_grey', drawers=2, face='pz')
K.box(-2.0, 1.2, zi - 0.1, -1.0, 1.9, zi - 0.08, 'wood_dark', tag=I, bev=0.004)
K.decal('roster', (-1.5, 1.55, zi - 0.1), (0, 0, -1), 0.45, 0.62, mat='sign', tag=I, off=0.004)
K.decal('poster', (2.6, 1.6, zi - 0.08), (0, 0, -1), 0.55, 0.78, mat='sign', tag=I, off=0.004)
K.decal('banner1', (0.0, 2.75, zi - 0.08), (0, 0, -1), 2.8, 0.42, mat='sign', tag=I, off=0.004)
K.decal('portrait', (-5.5, 2.0, zi - 0.08), (0, 0, -1), 0.7, 0.77, mat='sign', tag=I, off=0.01)
for x in (-11.6, 11.6):
    K.cyl((x, 0.0, zi - 0.3), (x, 0.55, zi - 0.3), 0.08, 'red_paint', n=10, tag=I); K.cyl((x, 0.55, zi - 0.3), (x, 0.62, zi - 0.3), 0.03, 'black', n=6, tag=I)

# --- intel room (W): table 3.2 x 2.2 x .8, wall operation map 5.5 x 1.7 on the west wall, 3 filing cabinets, chairs
KB.table(K, -9.6, 22.8 - CZ, -6.4, 25.0 - CZ, 0.8)
K.box(-11.875, 0.85, 0.0 - 0.05, -11.84, 2.65, 5.5 + 0.05, 'wood_dark', tag=I, bev=0.004)
g = K.G('root', 0.0, I)
import lib_mats as LM
mq = [(-11.83, 0.9, 5.5), (-11.83, 0.9, 0.0), (-11.83, 2.6, 0.0), (-11.83, 2.6, 5.5)]
g.face([g.v(p) for p in mq], 'sign', LM.decal_uv('opmap'), nrm=(1, 0, 0))
for k in range(3):
    KB.cabinet(K, -11.8, 26.4 - 0.9 * k - CZ, -11.2, 27.2 - 0.9 * k - CZ, 1.8, mat='metal_grey', drawers=4, face='px')
for x, z, yaw in ((-8.8, 2.0 - 0.45 + 0.0, 0.0), (-7.2, 1.35, 0.1), (-8.0, 4.4, math.pi)):
    KB.chair(K, x, z, yaw, mat='wood_dark', h=0.95)
KB.intel_paper(K, 'intel_0', L(-8.2, 23.9)[:1] + (0.8,) + L(-8.2, 23.9)[1:], 0.0, 'map', 'opmap')

# --- comms room (centre): radio desk 5.6 x 1.1 x .82, two equipment stacks with dials + 6 LEDs, table, chairs
KB.table(K, -2.8, 26.6 - CZ, 2.8, 27.7 - CZ, 0.82, mat='metal_grey')
for x0, x1 in ((-2.6, -0.4), (0.4, 2.6)):
    K.box(x0, 0.82, 27.1 - CZ, x1, 1.4, 27.6 - CZ, 'steel_dark', tag=I, bev=0.006)
    for k in range(4):
        xx = x0 + 0.3 + k * (x1 - x0 - 0.6) / 3
        K.cyl((xx, 0.98, 27.1 - CZ), (xx, 0.98, 27.07 - CZ), 0.035, 'black', n=10, tag=I)
        K.cyl((xx, 1.25, 27.1 - CZ), (xx, 1.25, 27.085 - CZ), 0.05, 'white_paint', n=10, tag=I)
    K.box(x0 + 0.1, 1.4, 27.15 - CZ, x0 + 0.8, 1.62, 27.55 - CZ, 'metal_green', tag=I, bev=0.006)
for k in range(6):
    K.box(-2.3 + k * 0.8, 1.1, 27.088 - CZ, -2.2 + k * 0.8, 1.16, 27.1 - CZ, 'emit_green' if k % 2 else 'emit_amber', tag=I)
K.cyl((2.4, 1.62, 27.4 - CZ), (2.4, 3.0, 27.4 - CZ), 0.01, 'steel', n=5, tag=I)
K.box(-0.25, 0.82, 26.7 - CZ, 0.25, 0.9, 27.0 - CZ, 'black', tag=I, bev=0.01)   # headset / handset base
KB.table(K, -1.0, 23.5 - CZ, 1.0, 25.0 - CZ, 0.78)
for x, z, yaw in ((-1.4, 26.0 - CZ, math.pi), (1.4, 26.0 - CZ, math.pi), (0.0, 22.9 - CZ, 0.0)):
    KB.chair(K, x, z, yaw, mat='wood_dark', h=0.95)
KB.intel_paper(K, 'intel_1', (0.0, 0.78, 24.3 - CZ), 0.7, 'device', 'roster')

# --- Ko Seon-ok's office (E): dark desk, black chair, wall flag 4 x 1.9, portrait 1.0 x 1.1, standing flag, red carpet, safe
K.box(4.6, 0.016, 1.2, 10.8, 0.03, 6.4, 'red_paint', tag=I, bev=0.0)
KB.table(K, 6.6, 24.4 - CZ, 9.4, 25.6 - CZ, 0.8, mat='wood_dark')
K.box(6.7, 0.0, 24.45 - CZ, 9.3, 0.7, 24.6 - CZ, 'wood_dark', tag=I, bev=0.004)   # modesty panel
KB.chair(K, 8.0, 26.4 - CZ, math.pi, mat='black', h=1.1)
K.box(7.0, 0.8, 25.1 - CZ, 7.35, 0.9, 25.4 - CZ, 'black', tag=I, bev=0.01)        # telephone
K.cyl((9.0, 0.8, 25.3 - CZ), (9.0, 1.15, 25.3 - CZ), 0.012, 'steel', n=6, tag=I)  # desk lamp
K.cyl((9.0, 1.15, 25.3 - CZ), (9.0, 1.08, 25.18 - CZ), 0.08, 'metal_green', r1=0.06, n=10, tag=I)
fq = [(10.0, 1.0, 27.86 - CZ), (6.0, 1.0, 27.86 - CZ), (6.0, 2.9, 27.86 - CZ), (10.0, 2.9, 27.86 - CZ)]
g.face([g.v(p) for p in fq], 'sign', LM.decal_uv('flag'), nrm=(0, 0, -1))
pq = [(4.09, 1.5, 22.8 - CZ), (4.09, 1.5, 21.8 - CZ), (4.09, 2.6, 21.8 - CZ), (4.09, 2.6, 22.8 - CZ)]
K.box(4.08, 1.48, 21.78 - CZ, 4.12, 2.62, 22.82 - CZ, 'wood_dark', tag=I)
g.face([g.v((p[0] + 0.035, p[1], p[2])) for p in pq], 'sign', LM.decal_uv('portrait'), nrm=(1, 0, 0))
K.cyl((11, 0.0, 26.8 - CZ), (11, 2.3, 26.8 - CZ), 0.03, 'steel', n=8, tag=I); K.cyl((11, 2.3, 26.8 - CZ), (11, 2.36, 26.8 - CZ), 0.05, 'yellow_paint', n=8, tag=I)
K.cyl((11, 0.0, 26.8 - CZ), (11, 0.05, 26.8 - CZ), 0.2, 'steel_dark', n=12, tag=I)
fl = [(11, 1.3, 26.8 - CZ), (11, 1.3, 25.4 - CZ), (11, 2.25, 25.4 - CZ), (11, 2.25, 26.8 - CZ)]
K.quad(*fl, 'flag', uvs=LM.decal_uv('flag', ((1, 0), (0, 0), (0, 1), (1, 1))), nrm=(1, 0, 0), two=True, tag=I)
KB.cabinet(K, 10.9, 1.2, 11.75, 2.0, 1.2, mat='steel_dark', drawers=1, face='nx')     # safe
K.box(4.2, 0.0, 6.4, 6.2, 2.0, 6.85, 'wood_dark', tag=I, bev=0.006)                 # bookshelf
for k in range(4):
    K.box(4.25, 0.35 + k * 0.42, 6.38, 6.15, 0.37 + k * 0.42, 6.4, 'wood_dark', tag=I)
    for j in range(9):
        K.box(4.3 + j * 0.2, 0.37 + k * 0.42, 6.45, 4.42 + j * 0.2, 0.62 + k * 0.42 - 0.03 * (j % 3), 6.75, ['red_paint', 'olive_dark', 'white_paint'][(j + k) % 3], tag=I)
KB.intel_paper(K, 'intel_2', (8.0, 0.8, 25.0 - CZ), 1.4, 'folder', 'banner2')

K.finish(replaces='mod_tkwmap.js build(): HQ bld(M.HQ, h 3.8, hollow, doors s/e/w, wins) + inner wall z 19.5, partitions x +-4, '
                  'intel room / comms room / office furniture, 5 inLamps, op map (m16), wall + standing flag (m10), portrait (m15), sign box',
         notes='Origin = HQ footprint centre (0,0,21) at ground, +Z north, yaw 0. Walls 0.25 centred on footprint lines; inner walls 0.16. '
               'Tile-mode materials + COLOR_0 (baked AO x ground grime). Parts: door_s_l/door_s_r/door_e/door_w (hinge pivots, open inward), '
               'intel_0..2 (hide when taken). Anchors: lamp_0..4 = M.lamps (zone 2) light positions; door_* = outside each doorway; intel_* = pickup points. '
               'Windows: alpha-blended glass (interior visible). Interior tagged for LOD removal.',
         placements=[[CX, 0, CZ, 0]], expect_bbox=((-12.35, 0, -7.35), (12.35, 4.02, 7.35)), view=(0.85, 0.42, -1.0), lens=35,
         budget_tris=25000, preview_kw={'dist_k': 0.7})
