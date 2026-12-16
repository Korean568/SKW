# syr.py — cyanide syringe (id 'syr', defined in mod_tkwbase.js l.35-48 with the mod_guns conventions).
# Game frame: origin = right-fist centre, +Z = needle direction, +Y up, +X = left. Metres.
# Reference: plunger head z -.062..-.055 r .012, rod -.055..-.004, finger flange -.007..001 (.042 x .014),
# barrel z 0..113 r .0095 tapering to a luer tip r .0032, liquid from the stopper forward, needle .113 -> .17 (r .0014 -> .0009).
# The thrown dart is drawn at 1.8x scale by the game (M4.fromDir(..., 1.8)) — nothing to do here.
# Moving parts: part_plunger (head + rod + stopper, slides +Z to inject), part_liquid (scale its Z; pivot = its front end).
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_hs import Gun, fillet, rrect, PI
from lib_pbr import finalize

g = Gun('syr', res=int(os.environ.get('RES', '1024')))

# ---- glass barrel: real wall thickness (outer r .0095, inner r .0082), conical front, luer tip, rear lip
g.lathe('barrel_glass', [(-.0005, .0082), (-.0005, .0098), (.0015, .0098), (.0025, .0095), (.1, .0095), (.106, .0062), (.1085, .0042), (.1085, .0012),
                         (.104, .0012), (.1, .0042), (.0985, .0082)], 'glass', segs=40, closed=True, bevel=0)
# graduation marks printed on the glass (major every 10 mm, minor every 5 mm) on the right side (-X) facing the viewer
for i in range(0, 19):
    z = .008 + i * .005
    L = .0035 if i % 2 == 0 else .002
    g.box('grad', (-.00958, .0, z), (.00012, L / 2, .00022), 'paint_blk', bevel=0)
for i in range(0, 10):
    z = .008 + i * .01
    g.box('grad_dot', (-.00958, .0032, z), (.00012, .00035, .00035), 'paint_blk', bevel=0)
# ---- liquid (amber) from the stopper face forward — part_liquid, pivot at its FRONT end so a Z scale empties it toward the needle
g.pivot('part_liquid', (0, 0, .0985))
g.lathe('liquid', [(.0072, .0080), (.0985, .0080), (.0985, 0)], 'amber', segs=32, node='part_liquid', bevel=0)
g.lathe('liquid_tip', [(.0985, .0080), (.1035, .0040), (.1035, 0)], 'amber', segs=24, bevel=0)
# ---- needle hub (translucent-green luer lock) + steel needle with a bevelled tip
g.lathe('hub', [(.1035, .0028), (.1045, .0046), (.1085, .0052), (.112, .0049), (.1155, .0026), (.118, .0016), (.118, 0)], 'olive', segs=20, bevel=.0002)
for k in range(4):
    a = PI / 4 + k * PI / 2
    g.box('hub_fin', (math.cos(a) * .0052, math.sin(a) * .0052, .1075), (.0006, .0006, .0028), 'olive', rz=math.degrees(a), bevel=0)
nd = g.lathe('needle', [(.116, .0011), (.165, .00085), (.1715, .00085), (.1715, 0)], 'steel', segs=10, bevel=0)
g.cut(nd, g.box('cut', (0, .004, .1715), (.004, .004, .006), 'steel', rx=72))
# ---- finger flange (white polypropylene, oval with flats)
fl = [(math.cos(a) * .0202, math.sin(a) * .0072) for a in [2 * PI * k / 32 for k in range(32)]]
g.loft('flange', [(-.0072, fl), (.001, fl)], 'whitepl', bevel=.0006)
# ---- plunger: thumb press, cross-section rod, black rubber stopper — part_plunger slides +Z
g.pivot('part_plunger', (0, 0, -.004))
g.lathe('thumb', [(-.062, .0105), (-.0617, .012), (-.0556, .012), (-.0552, .0098), (-.0545, .0042), (-.0545, 0)], 'red', segs=32, node='part_plunger', bevel=.0004)
for (hx, hy) in ((.0034, .0007), (.0007, .0034)):
    g.box('rod_fin', (0, 0, -.0295), (hx, hy, .0255), 'whitepl', node='part_plunger', bevel=.0002)
g.lathe('rod_disc', [(-.0045, .0072), (-.0035, .0072)], 'whitepl', segs=24, node='part_plunger', bevel=.0002)
g.lathe('stopper', [(-.0036, .0058), (-.0035, .0081), (-.0018, .0082), (-.0010, .0075), (.0012, .0075), (.002, .0082), (.0048, .0082),
                    (.0068, .0076), (.0074, .004), (.0076, 0)], 'rubber', segs=32, node='part_plunger', bevel=0)

g.anchor('mz', (0, 0, .17))
g.anchor('c', (0, 0, .06))
g.anchor('h2', (.17, -.11, -.1))
g.anchor('gl', (0, 0, .07))
g.finish_geometry()
finalize(g, preview_view='right34', notes='Syringe (syr). Glass barrel (KHR transmission) + amber liquid; pt.r = .012 (centre-to-floor). '
         'part_plunger slides +Z up to ~.09 to inject; part_liquid: scale Z (pivot at its front end) to empty. '
         'The thrown dart is drawn by the game at 1.8x scale.')
