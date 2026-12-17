# syr.py — cyanide syringe (G.gunModels.syr, defined in source/mod_tkwbase.js with the mod_guns conventions): 1k maps.
# games: tkw
# budget: 8000 0.25
# maps: 1k
# Frame: origin = right-fist centre, +Z = needle direction, +Y up, +X = left. Metres.
# Glass barrel (KHR transmission, not baked) + amber liquid; pt.r = .012 (centre-to-floor). The thrown dart is drawn by the
# game at 1.8x scale (M4.fromDir(..., 1.8)) — nothing to do here.
# Empties pt_* = G.gunModels.syr.pt incl. pt_c (checked by check.js through syr.anchors.json).
# Moving nodes: plunger (head + rod + stopper, slides +Z up to ~.09 to inject) · liquid (scale Z; pivot = its front end).
# Ported from the scratch asset pass ($S/assets/guns/src/syr.py) onto lib/skw3.py.
# P04b realism pass (RZ layer from k2.py): reusable 10 mL glass Luer-lock syringe — polypropylene flange / rod with moulding
# seams and a grip-ribbed flange, nickel-plated brass Luer lock collar with knurl, stainless needle, printed graduations with
# numbers on a frosted print band, rubber stopper with sealing ribs, handling smudges, a strip of tape label on the flange.
# Real 10 mL glass syringe: barrel 19 mm OD, 100 mm scale, needle 21G (0.8 mm) x 50 mm. No ejection (QUALITY §8: none).
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skw3 as K
import k2 as RZ
from skw3 import fillet, bez, arc, rrect, resample, PI

g = K.Kit('syr', detail=1.0)
g.define('whitepl', 'whitepl', c=(.6, .6, .57), r=.38, m=0.0, wc=(.66, .66, .63), wr=.3, wm=0.0, wa=.25, g=.55, mb=.05, kind='stipple_fine', dust=.25, tint=(.55, .52, .44))
g.define('red', 'red', c=(.36, .025, .018), r=.36, m=0.0, wc=(.5, .1, .07), wr=.3, wm=0.0, wa=.35, g=.5, kind='stipple_fine')
g.define('steel', 'steel', c=(.55, .55, .56), r=.2, m=1.0, wc=(.75, .75, .76), wr=.14, wm=1.0, wa=.4, g=.45, kind='brushed')
g.define('nickel', 'steel', c=(.5, .49, .46), r=.24, m=1.0, wc=(.68, .62, .5), wr=.2, wm=1.0, wa=.55, g=.6, kind='brushed', oil=.4)
g.define('print', 'paint_blk', c=(.012, .012, .014), r=.55, m=0.0, wc=(.5, .5, .48), wr=.4, wm=0.0, wa=.15, g=.2, kind='', dust=.1)
g.define('frost', 'whitepl', c=(.5, .52, .5), r=.6, m=0.0, wc=(.55, .56, .55), wr=.5, wm=0.0, wa=.15, g=.4, kind='stipple_fine', dust=.15)
g.define('tape', 'whitepl', c=(.52, .48, .36), r=.7, m=0.0, wc=(.6, .56, .44), wr=.6, wm=0.0, wa=.5, g=.8, kind='stipple_fine', dust=.4)
# ---- glass barrel: real wall thickness (outer r .0095, inner r .0082), conical front, luer tip, rear lip
g.lathe('barrel_glass', [(-.0005, .0082), (-.0005, .0098), (.0015, .0098), (.0025, .0095), (.1, .0095), (.106, .0062), (.1085, .0042), (.1085, .0012),
                         (.104, .0012), (.1, .0042), (.0985, .0082)], 'glass', segs=40, closed=True, bevel=0)
# graduation marks printed on the glass (major every 10 mm, minor every 5 mm) on the right side (-X) facing the viewer
# frosted print band (enamel fired onto the glass) carrying the scale: 1 mL major lines + numbers, 0.2 mL minor lines
PA = [-.42 + .84 * k / 8 for k in range(9)]
g.mesh('print_band', [(-.00958 * math.cos(a), .00958 * math.sin(a), z) for z in (.0065, .1012) for a in PA],
       [(k + 9, k + 10, k + 1, k) for k in range(8)], 'frost', smooth=True)
for i in range(0, 51):
    z = .008 + i * .0018
    L = .0042 if i % 5 == 0 else .0022
    g.box('grad', (-.00966, -.0008 + L / 2 - .0021, z), (.00008, L / 2, .00011), 'print', bevel=0)
# ---- liquid (amber) from the stopper face forward — part_liquid, pivot at its FRONT end so a Z scale empties it toward the needle
g.pivot('liquid', (0, 0, .0985))
g.lathe('liquid', [(.0072, .0080), (.0985, .0080), (.0985, 0)], 'amber', segs=32, node='liquid', bevel=0)
g.lathe('liquid_tip', [(.0985, .0080), (.1035, .0040), (.1035, 0)], 'amber', segs=24, bevel=0)
# ---- needle hub (translucent-green luer lock) + steel needle with a bevelled tip
g.lathe('hub', [(.1035, .0028), (.1045, .0046), (.1085, .0052), (.112, .0049), (.1155, .0026), (.118, .0016), (.118, 0)], 'olive', segs=20, bevel=.0002)
for k in range(4):
    a = PI / 4 + k * PI / 2
    g.box('hub_fin', (math.cos(a) * .0052, math.sin(a) * .0052, .1075), (.0006, .0006, .0028), 'olive', rz=math.degrees(a), bevel=0)
g.lathe('luer_collar', [(.1032, .0054), (.1034, .0062), (.1088, .0062), (.109, .0055)], 'nickel', segs=28, bevel=.0002,
        rmod=lambda th, z: 1 + .035 * max(0, math.cos(th * 18)) if .104 < z < .1085 else 1.0)          # knurled Luer-lock collar
nd = g.lathe('needle', [(.116, .0011), (.165, .00085), (.1715, .00085), (.1715, 0)], 'steel', segs=10, bevel=0)
g.cut(nd, g.box('cut', (0, .004, .1715), (.004, .004, .006), 'steel', rx=72))
# ---- finger flange (white polypropylene, oval with flats)
fl = [(math.cos(a) * .0202, math.sin(a) * .0072) for a in [2 * PI * k / 32 for k in range(32)]]
g.loft('flange', [(-.0072, fl), (.001, fl)], 'whitepl', bevel=.0006)
for s in (1, -1):                                                                                  # finger grip ribs on the flange face
    for k in range(5):
        g.box('flange_rib', (s * (.0118 + k * .0016), 0, .0013), (.00035, .0052 - k * .0004, .0003), 'whitepl', bevel=.0001)
g.box('tape_label', (0, .0073, -.003), (.0105, .0003, .0036), 'tape', bevel=.0002)                  # paper tape strip on the flange edge
# ---- plunger: thumb press, cross-section rod, black rubber stopper — part_plunger slides +Z
g.pivot('plunger', (0, 0, -.004))
g.lathe('thumb', [(-.062, .0105), (-.0617, .012), (-.0556, .012), (-.0552, .0098), (-.0545, .0042), (-.0545, 0)], 'red', segs=32, node='plunger', bevel=.0004)
for (hx, hy) in ((.0034, .0007), (.0007, .0034)):
    g.box('rod_fin', (0, 0, -.0295), (hx, hy, .0255), 'whitepl', node='plunger', bevel=.0002)
g.lathe('rod_disc', [(-.0045, .0072), (-.0035, .0072)], 'whitepl', segs=24, node='plunger', bevel=.0002)
g.box('rod_seam', (0, 0, -.0295), (.0036, .00012, .0255), 'whitepl', node='plunger', bevel=0)          # moulding seam along the rod fins
g.lathe('stopper', [(-.0036, .0058), (-.0035, .0081), (-.0018, .0082), (-.0010, .0075), (.0012, .0075), (.002, .0082), (.0048, .0082),
                    (.0068, .0076), (.0074, .004), (.0076, 0)], 'rubber', segs=32, node='plunger', bevel=0)

g.anchor('mz', (0, 0, .17))
g.anchor('c', (0, 0, .06))
g.anchor('h2', (.17, -.11, -.1))
g.anchor('gl', (0, 0, .07))
g.anchor('eye_rear', (0, .07, -.04))     # pt.eye / pt.butt copied from the pistol defaults in mod_tkwbase.js (sockets only)
g.anchor('eye_front', (0, .07, .14))
g.anchor('butt', (0, 0, -.02))

RZ.setup(g, fp=dict(eye=(.06, .1, -.2), at=(-.01, 0, .08), fov=50),
         closeups=[dict(eye=(-.07, .03, .07), at=(0, 0, .06), fov=36, w=640, h=480), dict(eye=(-.05, .03, .15), at=(0, 0, .11), fov=30, w=640, h=480)])
RZ.polish((0, 0, -.058), (0, 0, -.058), .012, .9)                   # thumb press
RZ.polish((.015, 0, -.003), (-.015, 0, -.003), .008, .8)            # flange (fingers)
RZ.polish((0, 0, .106), (0, 0, .106), .006, .7)                     # Luer collar (twisted on / off)
for i in range(1, 11):                                                # scale numbers next to every 1 mL line
    RZ.decal(str(i), (-.00958, .0024, .008 + i * .009), (-1, 0, 0), (0, 1, 0), .0013, 'paint', (.012, .012, .014), mats=['frost'], font='thin', band=.0012)
RZ.decal('10 mL   유리 주사기', (0, -.0073, -.003), (0, -1, 0), (0, 0, -1), .0016, 'raised', (.55, .55, .52), mats=['whitepl'], font='ko', band=.0015)
RZ.decal('NO. 7  0.4mg/kg', (0, .0077, -.003), (0, 1, 0), (1, 0, 0), .0019, 'paint', (.06, .05, .12), mats=['tape'], font='sans', band=.0012)
RZ.decal('LOT 2291', (.0035, 0, -.03), (1, 0, 0), (0, 1, 0), .0012, 'raised', mats=['whitepl'], font='sans', band=.0012)
g.finish()
K.run(g)
