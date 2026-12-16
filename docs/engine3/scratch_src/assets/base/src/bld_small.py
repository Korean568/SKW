"""bld_small.py — smaller base buildings, one generator per variant:
  warehouse_a : Warehouse A, x 15..25, z -34..-28, h 3.2, rusty corrugated metal (origin (20,0,-31))
  warehouse_b : Warehouse B, x 31..41, z -36..-30, h 3.2, grey galvanised (origin (36,0,-33))
  gatehut     : gate guard hut, x 6..9.5, z -43.5..-40.5, h 2.8, lit windows W + N, interior lamp (origin (7.75,0,-42))
  tent        : command tent (intel #5) at (45,0,-26): 4 poles (+-2.4, +-2), gable canvas roof 5.4 x 4.6, eaves 2.5, ridge 3.2,
                table, radio box, hanging lamp (atlas mode)
All: origin = footprint centre at ground, +Z north, yaw 0 (as placed today).  Run: run.sh bld_small.py <variant>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_base import *
import kit_bld as KB
TH = KB.TH
V = sys.argv[-1] if sys.argv[-1] in ('warehouse_a', 'warehouse_b', 'gatehut', 'tent') else 'warehouse_a'

if V.startswith('warehouse'):
    A = V == 'warehouse_a'
    CX, CZ = (20.0, -31.0) if A else (36.0, -33.0)
    K = Kit(V, mode='tile', seed=41 if A else 42)
    HX, HZ, H = 5.0, 3.0, 3.2
    wm = 'corr_rust' if A else 'corr_grey'
    KB.shell(K, HX, HZ, H, {}, {}, mat=wm, interior=False, roof=False, plinth='concrete_dark', plinth_h=0.3, du=0.6)
    # low gable roof of corrugated sheet (ridge along x, eaves 3.2 -> ridge 3.42 = today's slab top), 0.35 overhang
    ox, oz = HX + 0.35, HZ + 0.35
    for sz in (-1, 1):
        K.mesh([(-ox, H, sz * oz), (ox, H, sz * oz), (ox, H + 0.22, 0), (-ox, H + 0.22, 0)], [(0, 1, 2, 3) if sz < 0 else (3, 2, 1, 0)], 'corr_rust' if A else 'corr_roof')
        K.mesh([(-ox, H - 0.04, sz * oz), (ox, H - 0.04, sz * oz), (ox, H + 0.18, 0), (-ox, H + 0.18, 0)], [(3, 2, 1, 0) if sz < 0 else (0, 1, 2, 3)], 'steel_dark')
        K.box(-ox, H - 0.04, sz * oz - 0.02, ox, H + 0.02, sz * oz + 0.02, 'steel_dark', bev=0.004)
    for sx in (-1, 1):   # gable ends closed with flashing
        K.mesh([(sx * HX * 1.0 + sx * 0.125, H, -HZ - 0.125), (sx * HX + sx * 0.125, H, HZ + 0.125), (sx * HX + sx * 0.125, H + 0.2, 0)], [(0, 1, 2) if sx < 0 else (2, 1, 0)], wm)
        K.box(sx * ox - 0.02, H - 0.02, -oz, sx * ox + 0.02, H + 0.2, oz, 'steel_dark', bev=0.004)
    K.box(-ox, H + 0.2, -0.08, ox, H + 0.24, 0.08, 'steel_dark', bev=0.006)   # ridge cap
    # steel columns (C-sections) every 2.5 m + corner posts
    for x in (-5.0, -2.5, 0.0, 2.5, 5.0):
        for sz in (-1, 1):
            z = sz * (HZ + 0.125)
            K.box(x - 0.08, 0.3, z - (0.06 if sz > 0 else 0) - 0.0, x + 0.08, H, z + (0.06 if sz > 0 else 0) - (0.06 if sz < 0 else 0), 'olive_dark' if A else 'metal_grey', bev=0.006)
    for z in (-1.5, 1.5):
        for sx in (-1, 1):
            x = sx * (HX + 0.125)
            K.box(x - (0 if sx > 0 else 0.06), 0.3, z - 0.08, x + (0.06 if sx > 0 else 0), H, z + 0.08, 'olive_dark' if A else 'metal_grey', bev=0.006)
    # sliding door on the north face (towards the road) + top rail + personnel door on the east gable
    zn = HZ + 0.125
    K.box(-2.3, 2.72, zn, 2.9, 2.82, zn + 0.12, 'steel_dark', bev=0.006)
    K.part('door_slide', (-0.6, 0.05, zn + 0.1))
    K.box(-2.2, 0.05, zn + 0.06, 1.0, 2.7, zn + 0.12, wm, part='door_slide', bev=0.01)
    for x0, x1, y0, y1 in ((-2.2, 1.0, 0.05, 0.15), (-2.2, 1.0, 2.6, 2.7), (-2.2, -2.1, 0.05, 2.7), (0.9, 1.0, 0.05, 2.7), (-0.65, -0.55, 0.05, 2.7)):
        K.box(x0, y0, zn + 0.12, x1, y1, zn + 0.16, 'metal_grey' if not A else 'olive_dark', part='door_slide', bev=0.004)
    K.mesh([(-2.15, 0.15, zn + 0.125), (-0.65, 2.6, zn + 0.125), (-0.55, 2.6, zn + 0.125), (-2.1, 0.15, zn + 0.125)], [(0, 1, 2, 3)], 'metal_grey', part='door_slide')
    K.box(0.6, 1.0, zn + 0.16, 0.7, 1.4, zn + 0.2, 'steel', part='door_slide', bev=0.004)
    for x in (-1.8, 0.6):
        K.cyl((x, 2.76, zn + 0.17), (x, 2.76, zn + 0.21), 0.05, 'steel_dark', n=10, part='door_slide')
    K.anchor('door', (-0.6, 0, zn + 0.6))
    xe = HX + 0.125
    K.box(xe, 0.05, -0.5, xe + 0.06, 2.15, 0.5, 'metal_grey' if not A else 'olive_dark', bev=0.006)
    K.box(xe + 0.06, 1.0, 0.3, xe + 0.1, 1.08, 0.4, 'steel', bev=0.003)
    K.box(xe, 0.0, -0.65, xe + 0.5, 0.14, 0.65, 'concrete_dark', bev=0.015)
    # louvre vents high on the gables
    for sx in (-1, 1):
        for k in range(4):
            K.box(sx * (HX + 0.125) - 0.03, 2.35 + k * 0.1, -0.5, sx * (HX + 0.125) + 0.03, 2.4 + k * 0.1, 0.5, 'steel_dark', bev=0.004,
                  M=T(0, 0, 0) @ Matrix.Identity(4))
    # markings
    K.decal('num_big%d' % (0 if A else 1), (3.3, 1.6, zn + 0.002), (0, 0, 1), 1.2, 1.2, off=0.02)
    K.decal('sign_nofire', (-3.6, 1.6, zn), (0, 0, 1), 0.8, 0.32, mat='sign', off=0.025)
    K.decal('sign_noentry', (HX + 0.125, 1.65, 1.3), (1, 0, 0), 0.8, 0.32, mat='sign', off=0.03)
    rs = K.rng
    for n, Ln, cf in (((0, 0, 1), 10, lambda u: (u, zn)), ((0, 0, -1), 10, lambda u: (u, -zn)), ((1, 0, 0), 6, lambda u: (HX + 0.125, u)), ((-1, 0, 0), 6, lambda u: (-HX - 0.125, u))):
        u = -Ln / 2 + 0.5
        while u < Ln / 2 - 0.5:
            hg = rs.uniform(1.0, 2.6); x, z = cf(u)
            K.decal('streak%d' % (0 if A else 2), (x if n[0] == 0 else x, H - hg / 2 - 0.05, z), n, rs.uniform(0.4, 1.0), hg, off=0.03 + rs.uniform(0, 0.005))
            u += rs.uniform(0.9, 2.2)
    K.finish(replaces=f'mod_tkwmap.js build(): bld({"15,-34,25,-28" if A else "31,-36,41,-30"},3.2,{{col:{"C.rust" if A else "[.3,.3,.28]"}, m:2, wins:{{}}}}) solid warehouse',
             notes='Origin = footprint centre at ground, +Z north, yaw 0. Walls 0.25 centred on the footprint lines, low gable roof up to 3.42 (= today slab top), '
                   '0.35 overhang. part_door_slide translates along x (pivot = door centre bottom). Tile-mode + COLOR_0 vertex AO.',
             placements=[[CX, 0, CZ, 0]], expect_bbox=((-5.35, 0, -3.35), (5.35, 3.42, 3.35)), view=(-0.9, 0.38, 1.0), lens=35, preview_kw={'dist_k': 0.85})

elif V == 'gatehut':
    CX, CZ = 7.75, -42.0
    K = Kit('gatehut', mode='tile', seed=43)
    HX, HZ, H = 1.75, 1.5, 2.8
    ops = KB.shell(K, HX, HZ, H, {'e': [(0.0, 0.9)]}, {'w': [(0.0, 1.4, 1)], 'n': [(0.0, 1.4, 1)]}, mat='concrete', interior=True, du=0.5, gutters=False)
    for op in ops:
        if op['kind'] == 'win': KB.window(K, op, lit_style='glass')
        else:
            KB.door_frame(K, op); KB.door_leaf(K, op, 'door', open_deg=0, hinge='left')
    K.anchor('door', (HX + 0.5, 0, 0))
    # red/white hazard band + signs (facing the road on the west)
    for k in range(7):
        z0 = -1.6 + k * 0.46
        K.box(-HX - 0.155, 0.45, z0, -HX - 0.125, 0.75, z0 + 0.23, 'red_paint', bev=0.0)
        K.box(-HX - 0.155, 0.45, z0 + 0.23, -HX - 0.125, 0.75, min(z0 + 0.46, 1.6), 'white_paint', bev=0.0)
    K.decal('sign_stop', (-HX - 0.125, 2.35, 0.0), (-1, 0, 0), 1.3, 0.5, mat='sign', off=0.03)
    K.decal('sign_guard', (0.0, 2.45, -HZ - 0.125), (0, 0, -1), 0.9, 0.35, mat='sign', off=0.03)
    K.decal('streak2', (-1.0, 2.0, -HZ - 0.125), (0, 0, -1), 0.5, 1.4, off=0.01); K.decal('streak2', (HX + 0.125, 2.0, -0.9), (1, 0, 0), 0.5, 1.2, off=0.01)
    K.box(-0.12, 2.82 + 0.22, -0.12, 0.12, 3.0 + 0.04, 0.12, 'metal_grey', bev=0.006)   # roof siren/lamp housing (unlit)
    # interior: desk with field telephone + log book, stool, rifle rack, stove, lamp (today inLamp(7.75,2.75,-42, zone 3))
    I = 'int'
    K.grid(-HX + TH / 2, -HZ + TH / 2, HX - TH / 2, HZ - TH / 2, 0.015, 'concrete_dark', div=0.5, tag=I)
    K.grid(-HX + TH / 2, -HZ + TH / 2, HX - TH / 2, HZ - TH / 2, H - 0.02, 'ceiling', up=False, div=0.7, tag=I)
    KB.table(K, -HX + 0.15, -0.6, -HX + 0.85, 0.6, 0.78)
    K.box(-HX + 0.3, 0.78, -0.35, -HX + 0.55, 0.88, -0.05, 'olive_dark', tag=I, bev=0.01)
    K.box(-HX + 0.3, 0.78, 0.1, -HX + 0.6, 0.81, 0.4, 'white_paint', tag=I, bev=0.004)
    KB.chair(K, -0.3, 0.0, -math.pi / 2, mat='wood_dark', h=0.5)
    K.box(0.9, 0.0, HZ - 0.45, 1.5, 1.4, HZ - 0.15, 'wood_dark', tag=I, bev=0.006)
    K.cyl((0.9, 0.0, -0.9), (0.9, 0.6, -0.9), 0.22, 'steel_dark', n=12, tag=I)
    K.cyl((0.9, 0.6, -0.9), (0.9, H - 0.02, -0.9), 0.06, 'steel_dark', n=8, tag=I)
    K.decal('poster', (0.4, 1.6, HZ - 0.125), (0, 0, -1), 0.45, 0.62, mat='sign', tag=I, off=0.004)
    KB.ceiling_lamp(K, 0.0, H - 0.05, 0.0, 'lamp_0')
    K.finish(replaces='mod_tkwmap.js build(): bld(6,-43.5,9.5,-40.5,2.8,{wins w[-42,1.4,1], n[7.75,1.4,1]}) solid + inLamp(7.75,2.75,-42,zone 3)',
             notes='Origin = footprint centre (7.75,0,-42) at ground, +Z north, yaw 0. Solid in collision today; modelled hollow so the lit interior '
                   'reads through the W/N windows (alpha glass). anchor_lamp_0 = today lamp (zone 3, I 1.6, r 4). part_door (closed, hinge pivot) on the east wall.',
             placements=[[CX, 0, CZ, 0]], expect_bbox=((-2.1, 0, -1.85), (2.1, 3.02, 1.85)), view=(-1.0, 0.45, 0.8), lens=40, preview_kw={'dist_k': 0.95})

else:  # tent
    CX, CZ = 45.0, -26.0
    K = Kit('tent', mode='atlas', tex=1024, seed=44)
    # poles (today cyl r .05 h 2.5 at +-2.4, +-2) + ridge pole + eave poles
    for a in (-1, 1):
        for b in (-1, 1):
            K.cyl((a * 2.4, 0, b * 2.0), (a * 2.4, 2.5, b * 2.0), 0.05, 'olive_dark', n=10, bev=0.0)
            K.cyl((a * 2.4, 0, b * 2.0), (a * 2.4, 0.06, b * 2.0), 0.1, 'steel_dark', n=10)
    for b in (-2.15, 2.15):
        K.cyl((0, 0, b), (0, 3.15, b), 0.05, 'olive_dark', n=10)
    K.cyl((0, 3.12, -2.3), (0, 3.12, 2.3), 0.045, 'olive_dark', n=8)
    # canvas roof: subdivided, sagging between poles, slight edge scallop; rolled side flaps under the eaves
    nu, nv = 12, 16
    for side in (-1, 1):
        V_ = []; F_ = []
        for i in range(nu + 1):
            for j in range(nv + 1):
                t = i / nu; s = j / nv
                x = side * 2.7 * t; z = -2.3 + 4.6 * s
                y = 3.2 - 0.7 * t
                sag = 0.07 * math.sin(math.pi * t) * (0.6 + 0.4 * math.sin(math.pi * s) ** 2) + 0.03 * math.sin(math.pi * s * 2) ** 2 * t
                y -= sag
                if i == nu: y -= 0.03 * math.sin(math.pi * s * 4) ** 2
                V_.append((x, y, z))
        for i in range(nu):
            for j in range(nv):
                a0 = i * (nv + 1) + j
                f = (a0, a0 + 1, a0 + nv + 2, a0 + nv + 1)
                F_.append(f if side < 0 else f[::-1])
        K.mesh(V_, F_, 'canvas', tag='cloth')
    K.organic.add(('root', 'cloth'))
    for a in (-1, 1):
        K.tube([(a * 2.62, 2.42, -2.3), (a * 2.62, 2.42, 2.3)], 0.09, 'canvas', n=10, tag='cloth')
    # gable end triangles (half-open: canvas from ridge down to 2.65)
    for b in (-1, 1):
        K.mesh([(-0.9, 2.86, b * 2.3), (0.9, 2.86, b * 2.3), (0, 3.18, b * 2.3)], [(0, 1, 2) if b > 0 else (2, 1, 0)], 'canvas', tag='cloth')
    # furniture: table (tx+-1, tz+-.6, .78), radio box (1.6..2.3, 1.3..1.8, 1.1), crates, field chairs, lamp (light at y 2.3)
    KB.table(K, -1.0, -0.6, 1.0, 0.6, 0.78, mat='wood_raw', tag=None)
    K.box(1.6, 0, 1.3, 2.3, 1.1, 1.8, 'olive_dark', bev=0.015)
    K.box(1.65, 0.75, 1.28, 2.25, 1.0, 1.3, 'black', bev=0.004)
    for k in range(4):
        K.cyl((1.75 + k * 0.14, 0.88, 1.28), (1.75 + k * 0.14, 0.88, 1.25), 0.025, 'steel', n=8)
    K.cyl((2.2, 1.1, 1.7), (2.2, 2.3, 1.7), 0.008, 'steel', n=5)
    for x, z, y in ((-1.9, 1.4, 0.0),):
        K.box(x - 0.45, 0, z - 0.3, x + 0.45, 0.5, z + 0.3, 'crate_wood', bev=0.01); K.box(x - 0.4, 0.5, z - 0.25, x + 0.35, 0.92, z + 0.25, 'crate_wood', bev=0.01)
    for x, z in ((-0.4, -1.0), (0.5, 1.0)):
        K.box(x - 0.2, 0.42, z - 0.2, x + 0.2, 0.46, z + 0.2, 'canvas', bev=0.01)
        for a in (-1, 1):
            K.cyl((x + a * 0.18, 0, z - 0.18), (x - a * 0.18, 0.44, z + 0.18), 0.012, 'steel_dark', n=5)
    K.cyl((0, 3.1, 0), (0, 2.42, 0), 0.006, 'black', n=4)
    K.box(-0.15, 2.32, -0.15, 0.15, 2.4, 0.15, 'lamp_glass')
    K.cyl((0, 2.4, 0), (0, 2.46, 0), 0.17, 'metal_green', r1=0.05, n=12)
    K.anchor('lamp_0', (0, 2.3, 0))
    KB.intel_paper(K, 'intel_4', (0.0, 0.78, 0.0), 4 * 0.7, 'folder', 'roster')
    K.pdecal('star_pla', (0, 0.6, 1.3), (0, 0, -1), 0.3, 0.3)
    K.finish(replaces='mod_tkwmap.js build(): command tent at (45,-26): 4 cyl poles, 2 canvas roof quads (m 8), table, radio box, lamp (M.lamps zn 0, I 2, r 8)',
             notes='Origin = tent centre (45,0,-26) at ground, +Z north, yaw 0. Atlas-baked. part_intel_4 = intel item #5 (index 4, hide when taken). '
                   'anchor_lamp_0 = today lamp position (0,2.3,0).',
             placements=[[CX, 0, CZ, 0]], expect_bbox=((-2.7, 0, -2.3), (2.7, 3.2, 2.3)), view=(1.0, 0.45, -1.1), lens=40, preview_kw={'dist_k': 0.95})
