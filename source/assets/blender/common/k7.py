# k7.py — Daewoo K7 integrally-suppressed 9 mm SMG: finned barrel shroud, long welded suppressor, K1-style box receiver,
# straight 9 mm magazine, A2-style grip, side-folding two-strut skeleton stock.
# games: skw
# budget: 11000 0.32
# maps: 1k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k7.pt (source/mod_guns.js "R.k7 = D(", checked by check.js through k7.anchors.json).
# Reference: arms.md §2.5 (K7 0.054 x 0.275 x 0.772): bore y .065, suppressor z .17..47, 12 cooling fins z .1..172,
# receiver z -.075..105, sight line y .128 (rear aperture z 0, front post z .1), straight mag at z .072.
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt      cocking knob (right) + bolt face in the port, slides -Z ~.06
#   mag       straight 9 mm magazine, drops along -Y (pivot = top of the well)
#   stock     yoke + two struts + butt plate + pad, folds to the RIGHT about +Y through (x -.025, z -.07) (fold = rotate pi)
#   trigger   rotates about X through its pin · selector  rotates about X through its axle
# Ported from the scratch asset pass ($S/assets/guns/src/k7.py) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import fillet, rrect, PI

g = K.Kit('k7', detail=.8)
Y = .065          # bore line
EYE = .128        # sight line

# ======================================================================= barrel shroud with cooling fins + suppressor
prof = [(.096, .0), (.096, .0175), (.1, .022)]
for i in range(12):                                   # 12 turned cooling fins, 5.8 mm pitch
    z0 = .102 + i * .0058
    prof += [(z0, .021), (z0 + .0005, .0245), (z0 + .0027, .0245), (z0 + .0032, .021)]
prof += [(.1735, .021), (.1735, .0185), (.1735, 0)]
g.lathe('fins', prof, 'parker', segs=28, c=(0, Y), bevel=0)
sup = [(.168, .0), (.168, .017), (.1725, .0195), (.175, .021), (.248, .021), (.2485, .0204), (.2505, .0204), (.251, .021),        # weld seams
       (.36, .021), (.3605, .0204), (.3625, .0204), (.363, .021), (.445, .021), (.447, .0215), (.452, .0225), (.4685, .0225),
       (.47, .0212), (.47, .0072), (.4665, .0062), (.4665, 0)]
sp = g.lathe('suppressor', sup, 'parker', segs=32, c=(0, Y), bevel=0)
g.cut_many(sp, [g.box('cut', (s * .0232, Y, .46), (.0025, .012, .0075), 'parker') for s in (1, -1)])   # wrench flats on the end cap
g.ring('sup_band', (0, Y, .175), 'z', .0212, .0008, 'steel', segs=32, rsegs=6)

# ======================================================================= receiver (K1-family box, upper/lower split, ports)
side = fillet([(-.075, .03), (.105, .03), (.105, .098), (.1, .105), (-.068, .105), (-.075, .099)], [.002, .002, .002, .004, .004, .002])
rx = g.prism('receiver', side, .024, 'anodized', bevel=.0008)
sect = rrect(.024, .02, .11, rt=.007, rb=.001, n=4)
g.intersect(rx, g.loft('rx_x', [(-.09, sect), (.12, sect)], 'anodized'))
g.cut(rx, g.box('cut', (-.024, .0832, .046), (.004, .0072, .0185), 'anodized'))                          # ejection port (right)
g.cut_many(rx, [g.box('cut', (s * .024, .0662, .015), (.0009, .0007, .092), 'anodized') for s in (1, -1)])  # upper/lower split line
g.box('port_shadow', (-.0205, .0832, .046), (.0012, .0068, .018), 'blackened', bevel=0)                  # dark bolt seen through the port
g.box('ch_rail', (-.0248, .09, .0), (.0012, .0058, .045), 'anodized', bevel=.0004)                       # cocking-handle channel (right)
for (z, y) in ((-.062, .045), (-.062, .088), (.092, .045), (.016, .048), (.04, .048)):                    # take-down / FCG pins
    for s in (1, -1):
        g.screw('pin', (s * .024, y, z), (s, 0, 0), .0026, 'parker', slot=False, h=.0008)
g.screw('rx_screw', (.024, .088, .07), (1, 0, 0), .0022, 'steel')
g.ring('swivel_f', (.0, .036, .09), 'x', .0065, .0012, 'parker')
g.box('swivel_f_lug', (0, .041, .09), (.004, .0045, .005), 'parker', bevel=.0004)

# ======================================================================= sights (front post/hood on the fin block, rear aperture)
g.prism('fs_block', fillet([(.093, .093), (.117, .093), (.117, .104), (.112, .109), (.098, .109), (.093, .104)], .0015), .013, 'parker', bevel=.0006)
for s in (1, -1):
    g.prism('fs_ear', fillet([(.094, .105), (.116, .105), (.112, .1315), (.098, .1315)], [0, 0, .002, .002]), .0013, 'parker', x=s * .0102, bevel=.0003)
g.box('fs_post', (0, (.109 + EYE) / 2, .1), (.001, (EYE - .109) / 2, .001), 'parker', bevel=.0002)
g.cyl('fs_post_base', (0, .108, .1), (0, .112, .1), .0026, 'parker', segs=12)
g.prism('rs_base', fillet([(-.06, .104), (-.016, .104), (-.018, .112), (-.058, .112)], .0015), .0115, 'anodized', bevel=.0005)
for s in (1, -1):
    g.prism('rs_ear', fillet([(-.022, .111), (-.004, .111), (-.007, .1355), (-.019, .1355)], [0, 0, .003, .003]), .0014, 'anodized', x=s * .0082, bevel=.0003)
g.lathe('rs_aperture', [(-.0035, .0012), (-.0035, .0048), (.0, .0048), (.0, .0012)], 'parker', segs=20, c=(0, EYE), closed=True, bevel=0)
g.box('rs_stem', (0, .1175, -.002), (.0028, .007, .0012), 'parker', bevel=.0002)
g.cyl('rs_drum', (-.011, .114, -.012), (.011, .114, -.012), .0045, 'parker', segs=18, bevel=.0004)

# ======================================================================= lower: magwell, trigger guard, controls
mw = fillet([(.045, .031), (.1, .031), (.1, .004), (.1035, -.002), (.1035, -.006), (.0415, -.006), (.0415, -.002), (.045, .004)], [0, 0, .002, .0015, .0012, .0012, .0015, .002])
mwo = g.prism('magwell', mw, .0158, 'anodized', bevel=.0006, taper=lambda z, y: 1.06 if y < .0 else 1.0)
g.cut(mwo, g.box('cut', (0, -.004, .0725), (.0115, .012, .0215), 'anodized'))
outer = [(.0415, .031), (.0425, .0), (.0385, -.0092), (.0305, -.0118), (.0015, -.0118), (-.0075, -.0082)]
inner = [(-.0025, -.0042), (.0035, -.0074), (.0285, -.0074), (.0342, -.0048), (.0378, .0005), (.0368, .031)]
g.prism('trigger_guard', fillet(outer + inner, [.002, .003, .004, .003, .004, .002, .002, .003, .002, .003, .003, .001]), .0058, 'anodized', bevel=.0007)
g.cyl('mag_release', (.0158, .018, .039), (.0185, .018, .039), .0042, 'parker', segs=16)      # left side, behind the well
g.ring('mag_release_fence', (.0162, .018, .039), 'x', .0058, .001, 'anodized')
g.pivot('selector', (.024, .062, -.03))
g.cyl('sel_axle', (.023, .062, -.03), (.0258, .062, -.03), .0042, 'parker', segs=16, node='selector')
g.prism('sel_lever', fillet([(-.034, .0655), (-.026, .0656), (-.008, .0698), (-.0065, .0655), (-.026, .0584), (-.034, .0585)], [.002, 0, .002, .002, 0, .002]),
        0, 'parker', xs=(.0244, .0265), node='selector', bevel=.0004)
g.pivot('trigger', (0, .035, .011))
g.prism('trigger', fillet([(.0072, .032), (.0155, .032), (.0162, .021), (.0142, .0095), (.0105, .0015), (.0062, -.0022), (.0042, -.0002), (.0078, .0078),
                           (.0098, .0172), (.0092, .026)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0027, 'steel', node='trigger', bevel=.0004)
g.cyl('trigger_pin', (-.0242, .035, .011), (.0242, .035, .011), .0018, 'steel', segs=10)


def grip_sec(y):                         # A2-style grip (finger ridge, backstrap swell), K2 family
    zc = -.005 + .32 * y
    hw = .0142 - .0018 * max(0, (y - .015) / .02) - .0022 * max(0, (-.06 - y) / .02)
    df = .0238 + .0036 * math.exp(-((y + .03) / .009) ** 2) - .0014 * math.exp(-((y + .012) / .006) ** 2)
    db = .0232 - .004 * max(0, (y - .012) / .022) + .0012 * math.exp(-((y + .055) / .012) ** 2)
    pts = []
    for k in range(20):
        a = 2 * PI * k / 20
        c, s = math.cos(a), math.sin(a)
        pts.append((hw * math.copysign(abs(c) ** .62, c), zc + (df if s > 0 else db) * math.copysign(abs(s) ** .62, s)))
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

# ======================================================================= cocking handle (right side) — bolt, slides -Z
g.pivot('bolt', (-.0248, .09, .032))
g.box('ch_stem', (-.0255, .09, .032), (.0015, .0028, .004), 'steel', node='bolt', bevel=.0004)
g.cyl('ch_knob', (-.0262, .09, .032), (-.0284, .09, .032), .0052, 'grip', segs=18, node='bolt', bevel=.0006)
g.box('bolt_face', (-.0195, .0832, .046), (.0012, .0058, .016), 'steel', node='bolt', bevel=.0003)

# ======================================================================= straight 9 mm magazine — mag, drops -Y
g.pivot('mag', (0, .03, .072))
mrows = []
for (y, hx, hz, zc) in ((.03, .011, .02, .072), (-.14, .0105, .02, .075)):
    mrows.append((y, fillet([(-hx, zc - hz), (hx, zc - hz), (hx, zc + hz), (-hx, zc + hz)], .0022, 3)))
g.vloft('mag', mrows, 'mag', node='mag', bevel=.0005, segs=1)
for s in (1, -1):          # pressed stiffening rib on both sides
    g.prism('mag_rib', fillet([(.068, .0), (.075, .0), (.078, -.118), (.071, -.118)], .0025, 2), 0, 'mag',
            xs=(.0103, .0116) if s > 0 else (-.0116, -.0103), node='mag', bevel=0, segs=1)
g.prism('mag_floor', fillet([(.0515, -.139), (.0985, -.139), (.0985, -.1472), (.0515, -.1472)], [.001, .002, .002, .001]), .012, 'mag', node='mag', bevel=.0006)

# ======================================================================= hinge + skeleton stock — stock folds right about +Y
HP = (-.025, .06, -.07)
g.pivot('stock', HP)
g.prism('hinge_plate', fillet([(-.08, .033), (-.074, .033), (-.074, .1), (-.08, .1)], .001), .0215, 'parker', bevel=.0005)
for (y0, y1, node) in ((.034, .05, 'body'), (.052, .07, 'stock'), (.072, .088, 'body')):
    g.cyl('hinge_knuckle', (HP[0], y0, -.081), (HP[0], y1, -.081), .0036, 'parker', segs=16, node=node, bevel=.0004)
g.cyl('hinge_pin_head', (HP[0], .088, -.081), (HP[0], .091, -.081), .0026, 'steel', segs=12)
g.prism('stock_yoke', fillet([(-.094, .028), (-.083, .028), (-.083, .095), (-.094, .095)], .003), .016, 'parker', node='stock', bevel=.0007)
g.prism('stock_latch', fillet([(-.1, .047), (-.093, .047), (-.093, .062), (-.1, .062)], .0012), .006, 'steel', x=.012, node='stock', bevel=.0004)
g.cyl('strut_top', (0, .084, -.09), (0, .065, -.274), .006, 'parker', segs=14, node='stock', bevel=.0006)
g.cyl('strut_bot', (0, .036, -.09), (0, -.023, -.272), .006, 'parker', segs=14, node='stock', bevel=.0006)
g.cyl('strut_brace', (0, .073, -.2), (0, .012, -.2), .0042, 'parker', segs=12, node='stock', bevel=.0004)
bp = g.prism('butt_plate', fillet([(-.266, .084), (-.2985, .086), (-.2985, -.0435), (-.266, -.041)], [.003, .004, .004, .003], 3), .018, 'polymer',
             node='stock', bevel=.0012, segs=2)
g.cut_many(bp, [g.box('cut', (s * .018, .02, -.282), (.0016, .042, .0085), 'polymer') for s in (1, -1)])     # side pockets
pad = g.prism('butt_pad', fillet([(-.2975, .0835), (-.302, .0835), (-.302, -.041), (-.2975, -.041)], [0, .0035, .0035, 0]), .0155, 'rubber',
              node='stock', bevel=.001, segs=1)
g.cut_many(pad, [g.box('cut', (0, -.03 + i * .018, -.3022), (.02, .0008, .0012), 'rubber') for i in range(7)])
g.ring('sling_r', (.0, -.03, -.262), 'x', .006, .0012, 'parker', node='stock')

# ======================================================================= sockets (= G.gunModels.k7.pt)
g.anchor('mz', (0, .065, .47))
g.anchor('h2', (0, -.01, .2))
g.anchor('eye_rear', (0, EYE, 0))
g.anchor('eye_front', (0, EYE, .1))
g.anchor('gl', (0, .108, .03))
g.anchor('butt', (0, .02, -.3))

g.finish()
K.run(g, lod=dict(target=1400))      # k7_lod1: one static mesh in the rest pose
