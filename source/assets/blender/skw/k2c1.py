# k2c1.py — Daewoo K2C1 (ROK Army upgrade of the K2): quad Picatinny handguard with ribbed polymer covers, vertical
# foregrip, flat-top upper with flip-up rear sight, folding hinge + buffer tube + adjustable skeleton stock.
# games: skw
# budget: 15000 0.42
# maps: 1k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k2c1.pt (source/mod_guns.js "R.k2c1 = D(", checked by check.js through k2c1.anchors.json).
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt      charging handle + visible bolt face in the port, slides -Z ~.09
#   mag       STANAG magazine, drops along -Y (pivot = top of the well)
#   stock     hinge knuckle + buffer tube side + skeleton stock + pad, folds to the RIGHT about +Y through the hinge
#   trigger   rotates about X through its pin · selector  rotates about X through its axle
# Ported from the scratch asset pass ($S/assets/guns/src/k2c1.py + lib_k2fam.py) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import fillet, rrect, PI

g = K.Kit('k2c1', detail=.8)
Y = .075          # bore axis
EYE = .145        # sight line

# ======================================================================= barrel, compensator, front-sight tower, gas system
MZ, G0 = .685, .4
d = MZ - .66
g.lathe('barrel', [(.17, .0118), (.386, .0118), (.388, .0104), (.47, .0101), (.53, .0097), (.6 + d, .0090), (.607 + d, .0084), (.616 + d, .0084), (.616 + d, 0)],
        'parker', segs=24, c=(0, Y))
fh = g.lathe('flash_hider', [(z + d, r) for z, r in [(.607, .0096), (.6085, .0115), (.6575, .0115), (.66, .0104), (.66, .0056), (.6585, .0050), (.622, .0050), (.622, 0)]],
             'parker', segs=24, c=(0, Y), bevel=.0004)
g.cut_many(fh, [g.box('cut', (math.cos(math.radians(th)) * .0112, Y + math.sin(math.radians(th)) * .0112, .6355 + d), (.0013, .004, .0145), 'parker', rz=th - 90)
                for th in (90, 45, 135, 8, 172)])
e = EYE - .143
g.lathe('fs_collar', [(.474, .0128), (.4745, .0138), (.5255, .0138), (.526, .0128)], 'parker', segs=28, c=(0, Y), cap=True)
g.prism('fs_tower', fillet([(.476, .074), (.524, .074), (.524, .1), (.517, .1105), (.483, .1105), (.476, .1)], [0, 0, .003, .002, .002, .003]),
        .0122, 'parker', bevel=.0007)
g.lathe('gas_housing', [(.468, .0072), (.47, .0086), (.53, .0086), (.532, .0072)], 'parker', segs=24, c=(0, .103))
for s in (1, -1):
    ear = fillet([(.486, .104), (.514, .104), (.5115, .1465 + e), (.506, .1475 + e), (.494, .1475 + e), (.4885, .1465 + e)], [0, 0, .0015, .001, .001, .0015])
    g.prism('fs_ear', ear, .0013, 'parker', x=s * .0108, bevel=.0004)
g.box('fs_post', (0, (.1046 + EYE) / 2, .5), (.00105, (EYE - .1046) / 2, .00105), 'parker', bevel=.0002)
g.cyl('fs_post_base', (0, .108, .5), (0, .113, .5), .0028, 'parker', segs=12)
g.box('bayonet_lug', (0, .0575, .507), (.0045, .0055, .0175), 'parker', bevel=.0005)
g.ring('swivel_f', (0, .047, .489), 'x', .0075, .0012, 'parker')
g.cyl('swivel_f_pin', (-.005, .0545, .489), (.005, .0545, .489), .0018, 'parker', segs=10)
g.lathe('gas_cyl', [(G0, .0058), (G0 + .002, .0064), (.47, .0064), (.472, .006)], 'parker', segs=20, c=(0, .103))
g.lathe('gas_reg', [(.531, .0058), (.533, .006), (.541, .006), (.543, .0045), (.543, 0)], 'parker', segs=20, c=(0, .103))
g.box('gas_reg_lever', (.0, .108, .538), (.0012, .0045, .0025), 'parker', bevel=.0002)
g.cyl('fs_crosspin', (-.0125, .088, .51), (.0125, .088, .51), .0016, 'steel', segs=10)
g.cyl('fs_crosspin2', (-.0125, .088, .49), (.0125, .088, .49), .0016, 'steel', segs=10)

# ======================================================================= upper receiver (flat-top), ejection port, charging-handle slot
TOP, Z1 = .110, .2
side = fillet([(-.046, .074), (Z1, .074), (Z1, TOP - .0042), (Z1 - .007, TOP), (-.031, TOP), (-.046, TOP - .0082)], [0, 0, .003, .004, .006, .002])
up = g.prism('upper', side, .03, 'anodized', bevel=.0008)
sect = rrect(.0215, .068, .12, rt=.0095, rb=.0006, n=5)
g.intersect(up, g.loft('upper_x', [(-.06, sect), (.21, sect)], 'anodized'))
g.cut(up, g.box('cut', (-.0225, .0935, .053), (.0042, .0082, .0235), 'anodized'))      # ejection port (right)
g.cut(up, g.box('cut', (-.0225, .1003, .131), (.0032, .0026, .041), 'anodized'))       # charging-handle slot (right)
g.cyl('port_hinge', (-.0213, .0838, .026), (-.0213, .0838, .081), .0011, 'steel', segs=8)
g.box('port_shadow', (-.0198, .0935, .053), (.001, .0076, .0228), 'blackened', bevel=0)  # dark chamber seen through the port
g.box('fwd_assist', (-.0205, .0905, .02), (.0045, .006, .01), 'anodized', bevel=.0008)
g.cyl('fwd_assist_btn', (-.024, .0905, .016), (-.0285, .0905, .016), .0044, 'parker', segs=14, bevel=.0006)


def pic_rail(z0, z1, r, ang=0.0, cx=0.0, slots=True, node='body', mat='anodized'):
    """MIL-STD-1913 rail along Z: base at distance r from (cx, Y), facing direction ang (deg: 0 up, 90 right(-X), -90 left, 180 down)."""
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    loc = [(-.008, 0), (.008, 0), (.008, .0012), (.0106, .0026), (.0106, .0036), (.0094, .0048), (-.0094, .0048), (-.0106, .0036), (-.0106, .0026), (-.008, .0012)]
    def T(px, py): return (cx + px * ca - (py + r) * sa, Y + px * sa + (py + r) * ca)
    sec = [T(px, py) for px, py in loc]
    rl = g.loft('pic_rail', [(z0, sec), (z1, sec)], mat, node=node, bevel=0, segs=1)    # edges come from the baked bevel mask
    if slots:
        cuts = []
        z = z0 + .006
        while z < z1 - .004:
            px, py = T(0, .0048)
            cuts.append(g.box('cut', (px, py, z), (.012, .0022, .00265), mat, rz=ang))
            z += .01
        g.cut_many(rl, cuts)
    return rl


# ======================================================================= lower receiver, magwell, guard, controls
low = fillet([(-.046, .0748), (.176, .0748), (.176, .059), (.165, .051), (.157, .036), (.06, .036), (.03, .0345), (-.022, .0345), (-.037, .045), (-.046, .059)],
             [0, 0, .003, .004, .003, .002, .002, .006, .004, .003])
g.prism('lower', low, .0235, 'anodized', bevel=.0008)
mw = fillet([(.057, .037), (.161, .037), (.161, .007), (.1655, .0005), (.1655, -.0045), (.0545, -.0045), (.0545, .0005), (.059, .007)],
            [0, 0, .002, .002, .0015, .0015, .002, .002])
mwo = g.prism('magwell', mw, .0168, 'anodized', bevel=.0007, taper=lambda z, y: 1.07 if y < .004 else 1.0)
g.cut(mwo, g.box('cut', (0, -.004, .11), (.0128, .012, .036), 'anodized'))   # mouth of the well (mag sits inside)
outer = [(.0665, .036), (.0675, .0), (.0635, -.0092), (.0555, -.0118), (.0265, -.0118), (.0175, -.0082)]
inner = [(.0225, -.0042), (.0285, -.0074), (.0535, -.0074), (.0592, -.0048), (.0628, .0005), (.0618, .036)]
g.prism('trigger_guard', fillet(outer + inner, [.002, .003, .004, .003, .004, .002, .002, .003, .002, .003, .003, .001]), .0058, 'anodized', bevel=.0007)
for z in (-.034, .168):
    for s in (1, -1):
        g.screw('pin', (s * .0235, .062, z), (s, 0, 0), .0033, 'parker', slot=False, h=.0009)
g.cyl('mag_release', (-.0232, .0505, .0675), (-.0268, .0505, .0675), .0045, 'parker', segs=18)
g.ring('mag_release_fence', (-.0237, .0505, .0675), 'x', .0063, .0011, 'anodized')
g.prism('bolt_catch', fillet([(.128, .057), (.15, .057), (.153, .066), (.13, .0705)], .0015), 0, 'parker', xs=(.0232, .0262), bevel=.0004)
g.screw('lower_screw', (.0235, .046, .145), (1, 0, 0), .0022, 'steel')
g.screw('lower_screw2', (-.0235, .046, .145), (-1, 0, 0), .0022, 'steel')

g.pivot('selector', (.0235, .061, .008))
g.cyl('sel_axle', (.0225, .061, .008), (.0262, .061, .008), .0042, 'parker', segs=16, node='selector')
g.prism('sel_lever', fillet([(.004, .0645), (.012, .0646), (.031, .0688), (.0325, .0645), (.012, .0574), (.004, .0575)], [.002, 0, .002, .002, 0, .002]),
        0, 'parker', xs=(.0255, .0282), node='selector', bevel=.0004)
g.pivot('trigger', (0, .04, .036))
g.prism('trigger', fillet([(.0322, .037), (.0405, .037), (.0412, .026), (.0392, .0145), (.0355, .0065), (.0312, .0028), (.0292, .0048), (.0328, .0128),
                           (.0348, .0222), (.0342, .031)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0027, 'steel', node='trigger', bevel=.0004)
g.cyl('trigger_pin', (-.0236, .04, .036), (.0236, .04, .036), .0018, 'steel', segs=10)


# ======================================================================= A2-style pistol grip (finger ridge, backstrap swell)
def grip_sec(y):
    zc = -.005 + .32 * y
    hw = .0142 - .0018 * max(0, (y - .015) / .02) - .0022 * max(0, (-.06 - y) / .02)
    df = .0238 + .0036 * math.exp(-((y + .03) / .009) ** 2) - .0014 * math.exp(-((y + .012) / .006) ** 2)
    db = .0232 - .004 * max(0, (y - .012) / .022) + .0012 * math.exp(-((y + .055) / .012) ** 2)
    pts = []
    for k in range(20):
        a = 2 * PI * k / 20
        c, s = math.cos(a), math.sin(a)
        x = hw * math.copysign(abs(c) ** .62, c)
        z = zc + (df if s > 0 else db) * math.copysign(abs(s) ** .62, s)
        pts.append((x, z))
    return pts
rows = []
for y in [.036, .028, .018, .008, -.002, -.012, -.022, -.032, -.042, -.052, -.062, -.07, -.0755, -.0785]:
    sec = grip_sec(y)
    if y < -.074:
        k = .82 if y > -.077 else .55
        zc = -.005 + .32 * y
        sec = [(x * k, zc + (z - zc) * (k + .12)) for x, z in sec]
    rows.append((y, sec))
g.vloft('grip', rows, 'grip', bevel=0)

# ======================================================================= STANAG magazine (curved, ribbed) — mag
g.pivot('mag', (0, .035, .105))
def mz(q): return .105 + .03 * q + .012 * q * q
def my(q): return .035 - .135 * q
F = [(mz(i / 12) + .033, my(i / 12)) for i in range(13)]
B = [(mz(i / 12) - .033, my(i / 12)) for i in range(13)]
g.prism('mag', fillet(F + list(reversed(B)), .0015, 2), .0114, 'mag', node='mag', bevel=.0006)
for (o0, o1) in ((-.024, -.014), (.004, .016)):
    P0 = [(mz(i / 10) + o0, my(i / 10)) for i in range(1, 10)]
    P1 = [(mz(i / 10) + o1, my(i / 10)) for i in range(1, 10)]
    rib = fillet(P0 + list(reversed(P1)), .002, 1)
    g.prism('mag_rib', rib, 0, 'mag', xs=(.0108, .0122), node='mag', bevel=0)
    g.prism('mag_rib', rib, 0, 'mag', xs=(-.0122, -.0108), node='mag', bevel=0)
zb = mz(1.0)
g.prism('mag_floor', fillet([(zb - .0365, -.0985), (zb + .0385, -.0985), (zb + .0385, -.1062), (zb - .0365, -.1062)], [.001, .002, .002, .001]),
        .0134, 'mag', node='mag', bevel=.0006)

# ======================================================================= charging handle + bolt face — bolt
g.pivot('bolt', (-.0215, .1003, .12))
g.box('ch_stem', (-.0262, .1003, .12), (.0058, .0022, .0036), 'steel', node='bolt', bevel=.0004)
g.cyl('ch_knob', (-.0305, .1003, .12), (-.0345, .1003, .12), .0054, 'grip', segs=20, node='bolt', bevel=.0008, bsegs=3)
g.box('bolt_face', (-.0182, .0935, .053), (.0012, .0074, .022), 'steel', node='bolt', bevel=.0003)
g.cyl('bolt_lug', (-.0195, .0935, .045), (-.0195, .0935, .062), .0022, 'steel', segs=10, node='bolt')

# ======================================================================= flat-top rail + flip-up rear sight (aperture on the sight line)
pic_rail(-.03, .2, TOP - Y, 0)
g.prism('rs_base', fillet([(.006, .1148), (.036, .1148), (.034, .1225), (.008, .1225)], .0012), .0095, 'anodized', bevel=.0005)
for s in (1, -1):
    g.prism('rs_wing', fillet([(.01, .121), (.032, .121), (.029, .1505), (.014, .1505)], [0, 0, .003, .003]), .0012, 'anodized', x=s * .0082, bevel=.0003)
g.lathe('rs_aperture', [(.0195, .0012), (.0195, .0045), (.0215, .0045), (.0215, .0012)], 'parker', segs=20, c=(0, EYE), closed=True, bevel=0)
g.box('rs_stem', (0, .1322, .0205), (.003, .0088, .001), 'parker', bevel=.0002)
g.cyl('rs_knob', (-.0095, .1255, .0205), (-.0135, .1255, .0205), .0042, 'grip', segs=16, bevel=.0004)

# ======================================================================= quad rail handguard + polymer covers + vertical foregrip
QZ0, QZ1, QH = .22, .4, .0235
oct_ = fillet([(-QH, Y - QH), (QH, Y - QH), (QH, Y + QH), (-QH, Y + QH)], .006, 2)
qb = g.loft('quad_body', [(QZ0, oct_), (QZ1, oct_)], 'anodized', bevel=.0007, segs=1)
g.cut_many(qb, [g.box('cut', (s * QH, Y + dy, z), (.003, .0042, .009), 'anodized', rz=45 if dy > 0 else -45)
                for z in (.236, .384) for s in (1, -1) for dy in (.0165, -.0165)])                   # corner vents
for ang in (0, 180):
    pic_rail(QZ0 + .002, QZ1 - .002, QH, ang)
for ang in (90, -90):      # side rails: only the ends show, the middle sits under the polymer covers
    pic_rail(QZ0 + .002, .252, QH, ang)
    pic_rail(.368, QZ1 - .002, QH, ang)
g.lathe('quad_cap', [(QZ1, .021), (QZ1 + .001, .024), (QZ1 + .008, .024), (QZ1 + .011, .0175), (QZ1 + .011, 0)], 'anodized', segs=28, c=(0, Y), bevel=.0005)
g.lathe('barrel_nut', [(.2, .0175), (.201, .0205), (.22, .0205), (.22, .0175)], 'anodized', segs=24, c=(0, Y), bevel=.0004)
for s in (1, -1):
    cv = g.prism('rail_cover', fillet([(.25, Y - .017), (.37, Y - .017), (.37, Y + .017), (.25, Y + .017)], .004), 0, 'polymer',
                 xs=(QH + .0015, .033) if s > 0 else (-.033, -(QH + .0015)), bevel=.0007, segs=1)
    g.cut_many(cv, [g.box('cut', (s * .033, Y + dy, .31), (.0014, .0011, .052), 'polymer') for dy in (-.0095, -.0032, .0032, .0095)])
def circ(r, n=18, z=.265):
    return [(math.cos(2 * PI * k / n) * r, z + math.sin(2 * PI * k / n) * r) for k in range(n)]
g.vloft('foregrip', [(Y - QH - .0048, circ(.0132)), (Y - QH - .0075, circ(.0148)), (.012, circ(.0148)), (.0, circ(.0142)), (-.012, circ(.0148)),
                     (-.028, circ(.0151)), (-.046, circ(.0152)), (-.052, circ(.0145)), (-.0558, circ(.0118)), (-.0562, circ(.008))], 'grip', bevel=0)
g.box('fg_clamp', (0, Y - QH - .0068, .265), (.0128, .0032, .019), 'anodized', bevel=.0006)
g.screw('fg_screw', (-.0128, Y - QH - .0068, .265), (-1, 0, 0), .0024, 'steel')

# ======================================================================= hinge + buffer tube + skeleton stock — stock (folds right)
HP = (-.0245, .075, -.058)
g.pivot('stock', HP)
g.prism('hinge_block', fillet([(-.0475, .052), (-.0465, .052), (-.0465, .1), (-.0475, .1)], 0), .0235, 'parker', bevel=.0006)
for (y0, y1, node) in ((.051, .066, 'body'), (.068, .086, 'stock'), (.088, .101, 'body')):
    g.cyl('hinge_knuckle', (HP[0], y0, HP[2]), (HP[0], y1, HP[2]), .0056, 'parker', segs=18, node=node, bevel=.0005)
g.cyl('hinge_pin', (HP[0], .1005, HP[2]), (HP[0], .1035, HP[2]), .0032, 'steel', segs=14)
g.prism('hinge_rear', fillet([(-.067, .053), (-.049, .053), (-.049, .1), (-.067, .1)], .003), .0235, 'parker', node='stock', bevel=.0007)
g.lathe('castle_nut', [(-.075, .0162), (-.0745, .0178), (-.0665, .0178), (-.066, .0162)], 'parker', segs=24, c=(0, .07), node='stock', bevel=.0004)
g.lathe('buffer_tube', [(-.067, .0145), (-.162, .0145), (-.165, .0132), (-.165, 0)], 'anodized', segs=28, c=(0, .07), node='stock', bevel=.0005)
outer = fillet([(-.145, .093), (-.272, .0955), (-.272, -.0275), (-.255, -.0305), (-.15, .0215), (-.145, .03)], [.004, .006, .004, .01, .006, .004], 3)
stk = g.prism('stockbody', outer, .0175, 'polymer', node='stock', bevel=.0014, segs=2, taper=lambda z, y: 1.0 + min(1, max(0, (-z - .15) / .12)) * .08)
g.cut(stk, g.prism('cut', fillet([(-.207, .0665), (-.254, .0665), (-.254, -.0055), (-.207, .0142)], .006, 3), 0, 'polymer', xs=(-.05, .05)))
g.cut(stk, g.prism('cut', fillet([(-.166, .051), (-.197, .051), (-.197, .0065), (-.166, .0215)], .005, 3), 0, 'polymer', xs=(-.05, .05)))   # front window
g.cut(stk, g.cyl('cut', (0, .07, -.14), (0, .07, -.2), .0149, 'polymer', segs=24))         # tube channel
g.cut_many(stk, [g.box('cut', (s * .0182, .0815, -.21), (.0012, .006, .044), 'polymer') for s in (1, -1)])   # cheek-bar flutes
g.box('adj_lever', (0, .0505, -.172), (.0045, .0052, .016), 'parker', node='stock', bevel=.0005)
g.ring('sling_r', (-.0186, .0, -.262), 'x', .0065, .0013, 'parker', node='stock')
pad = g.prism('buttpad', fillet([(-.2715, .0905), (-.29, .0905), (-.29, -.0415), (-.2715, -.0415)], [0, .006, .006, 0]), .0205, 'rubber',
              node='stock', bevel=.0012, segs=1)
g.cut_many(pad, [g.box('cut', (0, -.025 + i * .02, -.2903), (.03, .0008, .0014), 'rubber') for i in range(6)])

# ======================================================================= sockets (= G.gunModels.k2c1.pt)
g.anchor('mz', (0, .075, .685))
g.anchor('h2', (0, -.005, .265))
g.anchor('eye_rear', (0, EYE, 0))
g.anchor('eye_front', (0, EYE, .5))
g.anchor('mount', (0, .175, .07))
g.anchor('gl', (0, .12, .06))
g.anchor('butt', (0, .024, -.29))

g.finish()
K.run(g, lod=dict(target=1700))      # k2c1_lod1: one static mesh in the rest pose (NPCs / props beyond the detail range)
