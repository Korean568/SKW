# k5.py — Daewoo K5 (DP51) 9 mm pistol (G.gunModels.k5; NPC alias 'pistol'): TKW viewmodel grade, 2k maps.
# games: tkw skw
# budget: 22000 0.6
# maps: 1k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k5.pt (source/mod_guns.js "R.k5 = D(", checked by check.js through k5.anchors.json).
# Grip + magazine below the fist are scaled 0.9 so the overall height stays at the reference .151 (sights on y .07).
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   slide    translate local -Z up to .045 (recoil / locked back)
#   mag      drops along -Y
#   hammer   rotates about +X (cocked ~ -0.9 rad) · trigger  rotates about +X
#   slide_stop  about +X through its pin, ~ -0.1 rad = up (locks the slide back on the last round) · rest down
#   safety   ambidextrous frame safety, about +X through the shaft: rest 0 = safe (안), ~ +0.45 rad = fire
#   mag_release  button (left), pressed = local -X ~ .0025
# Real K5 controls (QUALITY §7): slide, slide_stop, hammer (exposed), frame safety (ambi), mag release button, trigger. No bolt catch / fwd assist.
# Ported from the scratch asset pass ($S/assets/guns/src/pistol.py) onto lib/skw3.py.
# Real K5 (DP51): 190 mm long, 128 mm high, 105 mm barrel, 800 g, 13-rd double-stack 9 mm magazine.
# maps 1k (P04 3 MiB cap): the pistol's surface is ~1/4 of the K2's, so 1k keeps a texel density >= the K2's at 2k.
# P04b realism pass (RZ layer from k2.py): black-oxide slide with holster wear on the edges and muzzle, anodised alloy frame,
# checkered polymer panels, stamped slide / frame markings, carbon at the muzzle and port. Nodes, pivots and empties unchanged.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skw3 as K
import k2 as RZ
from skw3 import fillet, bez, arc, rrect, resample, PI

g = K.Kit('k5', detail=1.0)
g.define('slide', 'slide', c=(.042, .043, .047), r=.4, m=1.0, wc=(.4, .4, .42), wr=.22, wm=1.0, wa=.55, g=.6, mb=.08, kind='brushed', pw=.22, var=.07, oil=.5)   # black oxide; holster wear stays on edges / muzzle end (no clouds)
g.define('blued', 'blued', c=(.045, .046, .05), r=.4, m=1.0, wc=(.46, .46, .48), wr=.22, wm=1.0, wa=.5, g=.6, kind='brushed', oil=.5)
g.define('anodized', 'anodized', c=(.022, .023, .026), r=.44, m=0.0, wc=(.46, .46, .48), wr=.3, wm=1.0, wa=.5, g=.6, mb=.08, kind='brushed', pc=(.07, .071, .075), pr=.42)
g.define('checker', 'checker', c=(.024, .024, .026), r=.66, m=0.0, wc=(.07, .07, .07), wr=.5, wm=0.0, wa=.45, g=.7, kind='checker', pp=.55)
g.define('steel', 'steel', c=(.17, .17, .175), r=.36, m=1.0, wc=(.55, .55, .56), wr=.25, wm=1.0, wa=.6, g=.55, kind='brushed', oil=.6)
B = .045        # bore height

# ======================================================================= slide (blued steel) — part_slide
g.pivot('slide', (0, B, 0))
sp = fillet([(-.0502, .0302), (.1585, .0302), (.1602, .0322), (.1602, .0565), (.1565, .0608), (-.048, .0612), (-.0502, .0585)],
            [.001, .0015, .0015, .003, .004, .003, .002])
sl = g.prism('slide', sp, .02, 'slide', node='slide', bevel=.0006)
g.intersect(sl, g.loft('slide_x', [(-.06, rrect(.0105, .028, .064, rt=.0055, rb=.0006, n=4)), (.17, rrect(.0105, .028, .064, rt=.0055, rb=.0006, n=4))], 'blued'))
cuts = []
for i in range(10):                     # rear serrations, both sides
    z = -.0455 + i * .0026
    for s in (1, -1):
        cuts.append(g.box('cut', (s * .0112, .0455, z), (.0013, .0112, .00062), 'blued'))
g.cut_many(sl, cuts)
g.cut(sl, g.box('cut', (-.004, .0585, .036), (.0085, .0065, .0165), 'blued'))           # ejection port (top right)
g.cut(sl, g.cyl('cut', (0, B, .15), (0, B, .17), .0071, 'blued', segs=24))              # muzzle opening
g.cut(sl, g.cyl('cut', (0, .0345, .152), (0, .0345, .17), .0034, 'blued', segs=16))     # guide-rod opening
# sights (3-dot): rear dovetail block with notch, front blade
rs = g.prism('rear_sight', fillet([(-.0465, .0598), (-.0338, .0598), (-.0338, .0672), (-.0355, .0703), (-.0465, .0703)], [0, .0005, .001, .001, .0008]),
             .0068, 'blued', node='slide', bevel=.0003)
g.cut(rs, g.box('cut', (0, .0685, -.04), (.0015, .0035, .01), 'blued'))
for s in (1, -1):
    g.cyl('rs_dot', (s * .0042, .0662, -.0462), (s * .0042, .0662, -.0468), .0010, 'paint_wht', segs=10, node='slide', bevel=0)
g.prism('front_sight', fillet([(.1335, .0598), (.1462, .0598), (.1455, .0701), (.1372, .0701)], [0, 0, .001, .0008]), .0015, 'blued', node='slide', bevel=.0002)
g.cyl('fs_dot', (0, .0668, .1338), (0, .0668, .1332), .0010, 'paint_wht', segs=10, node='slide', bevel=0)
g.box('extractor', (-.0106, .051, .04), (.0006, .0022, .009), 'blued', node='slide', bevel=.0002)

# ======================================================================= barrel + guide rod (body)
g.lathe('barrel', [(.0, .0068), (.158, .0068), (.1603, .0062), (.1603, .0046), (.154, .0044), (.154, 0)], 'steel', segs=24, c=(0, B), bevel=.0002)
g.box('barrel_hood', (0, .0545, .036), (.0068, .0045, .017), 'steel', bevel=.0005)
g.lathe('guide_rod', [(.1, .0026), (.1585, .0026), (.1595, .002), (.1595, 0)], 'steel', segs=14, c=(0, .0345), bevel=.0002)

# ======================================================================= frame (black anodised alloy)
fr = fillet([(-.047, .0308), (.1555, .0308), (.1555, .0235), (.1495, .0185), (.052, .0185), (.046, .0215), (.0, .0222), (-.03, .0215), (-.05, .0222), (-.0565, .0262), (-.053, .0296)],
            [0, 0, .002, .003, .002, .002, .004, .006, .004, .003, .002])
g.prism('frame', fr, .0108, 'anodized', bevel=.0007)
g.box('frame_rail_cut', (0, .0312, .055), (.0098, .0006, .095), 'blackened', bevel=0)        # dark gap line under the slide
# trigger guard (strip polygon: outer path, then inner path back)
outer = [(.0495, .021), (.0528, .0045), (.0494, -.0024), (.0425, -.0049), (.0145, -.0049), (.0055, -.001)]
inner = [(.0085, .0036), (.0155, -.0011), (.0412, -.0011), (.0462, .0006), (.0486, .005), (.0458, .0195)]
g.prism('trigger_guard', fillet(outer + inner, [.001, .004, .004, .003, .006, .001, .001, .005, .002, .003, .003, .001]), .0052, 'anodized', bevel=.0006)
for z in (.064, .074, .084, .094):     # accessory-free dust cover: subtle grip grooves under the front
    g.box('dc_groove', (0, .0183, z), (.006, .0004, .0012), 'blackened', bevel=0)

# grip: frame core (front/back straps) + raised checkered panels
def zc(y): return -.008 + .26 * y
def gsec(y, hw, df, db, n=20, p=.55):
    pts = []
    for k in range(n):
        a = 2 * PI * k / n
        c, s = math.cos(a), math.sin(a)
        pts.append((hw * math.copysign(abs(c) ** p, c), zc(y) + (df if s > 0 else db) * math.copysign(abs(s) ** p, s)))
    return pts
SY = .9     # grip + magazine below the fist scaled to fit the reference height (.151 with sights on y .07)
def sy(y): return y * SY if y < 0 else y
ys = [sy(y) for y in (.03, .02, .008, -.004, -.016, -.028, -.04, -.052, -.064, -.075, -.083, -.0875)]
rows = []
for y in ys:
    df = .0185 + .0012 * math.exp(-((y + .03) / .02) ** 2)
    db = .0195 + .0018 * max(0, (y - .0) / .03) + .0028 * math.exp(-((y + .045) / .02) ** 2) - .0012 * math.exp(-((y - .012) / .01) ** 2)
    hw = .0104 if y > sy(-.084) else .0094
    rows.append((y, gsec(y, hw, df, db)))
g.vloft('grip_core', rows, 'anodized', bevel=.0004)
prow = []
for y in [sy(v) for v in (.018, .008, -.004, -.016, -.028, -.04, -.052, -.064, -.074, -.079)]:
    k = 1.0 if y > sy(-.077) else .9
    prow.append((y, gsec(y, .0124, .0145 * k, .0158 * k, n=20, p=.45)))
gp = g.vloft('grip_panels', prow, 'checker', bevel=.0006)
for s in (1, -1):
    g.screw('panel_screw', (s * .0119, sy(-.026), zc(sy(-.026)) + .001), (s, 0, 0), .0028, 'steel', h=.0005)

# controls on the left (+X): slide stop, ambidextrous safety/decocker, mag release; pins
# slide stop (left): pivots on its cross pin above the front of the trigger guard, thumb pad + notch lug at the rear end
#   slide_stop: rotates about +X through the pin, ~ -0.1 rad = up (slide locked back on the last round); rest = down
g.cyl('slide_stop_pin', (-.0112, .0285, .054), (-.0108, .0285, .054), .0019, 'blued', segs=12)                 # pin end on the right side
g.pivot('slide_stop', (.0114, .0285, .054))
ss = g.prism('slide_stop', fillet([(.0585, .0262), (.0585, .0312), (.05, .0318), (.036, .0318), (.031, .0342), (.0265, .0332), (.0255, .0292), (.03, .0262)],
                                  [.002, .002, .001, .001, .0015, .0015, .0015, .001]), 0, 'blued', xs=(.0106, .0122), node='slide_stop', bevel=.0003)
g.cut_many(ss, [g.box('cut', (.0124, .0318, .0278 + i * .0012), (.0004, .0026, .00028), 'blued') for i in range(4)])   # serrated thumb pad
g.cyl('slide_stop_hub', (.0106, .0285, .054), (.0124, .0285, .054), .0026, 'blued', segs=14, node='slide_stop', bevel=.0002)
# ambidextrous frame safety at the rear (both levers + cross shaft) — safety: about +X through the shaft, ~ +0.45 rad = fire (down), rest = safe
g.pivot('safety', (0, .0318, -.0395))
g.cyl('safety_shaft', (-.0122, .0318, -.0395), (.0122, .0318, -.0395), .0018, 'steel', segs=12, node='safety')
for s in (1, -1):
    sf = g.prism('safety', fillet([(-.0445, .0284), (-.0375, .0278), (-.026, .0306), (-.0248, .0334), (-.0262, .0358), (-.031, .0362), (-.0445, .035)], [.0012, .002, .0015, .0012, .0012, .002, .0012]), 0, 'blued',
                 xs=(.0104, .0123) if s > 0 else (-.0123, -.0104), node='safety', bevel=.0003)
    g.cut_many(sf, [g.box('cut', (s * .0124, .0334, -.0292 + i * .0011), (.0004, .0026, .00026), 'blued') for i in range(3)])
# magazine release button (left, behind the trigger guard) — mag_release: pressed = -X translation ~ .0025
g.pivot('mag_release', (.0115, .0105, -.001))
g.cyl('mag_release', (.0104, .0105, -.001), (.0126, .0105, -.001), .0036, 'blued', segs=18, node='mag_release', bevel=.0003)
g.cut_many(g.objs[-1][0], [g.box('cut', (.0127, .0105 + d, -.001), (.0003, .00028, .004), 'blued') for d in (-.0018, -.0006, .0006, .0018)])
for (z, y) in ((.03, .022), (-.0442, .0332), (-.031, .0175)):
    for s in (1, -1):
        g.screw('pin', (s * .0107, y, z), (s, 0, 0), .0016, 'steel', slot=False, h=.0004)

# ======================================================================= hammer — part_hammer (rotates about X)
g.pivot('hammer', (0, .0332, -.0442))
g.prism('hammer', fillet([(-.0465, .0292), (-.0412, .0302), (-.0428, .0492), (-.0478, .0575), (-.0555, .0565), (-.0538, .0518), (-.0492, .0462), (-.0482, .0352)],
                         [.001, .001, .003, .003, .002, .002, .003, .001]), .0034, 'blued', node='hammer', bevel=.0004)
g.cut_many(g.objs[-1][0], [g.box('cut', (0, .0535 + i * .0012, -.0525 + i * .0008), (.005, .0003, .0028), 'blued', rx=-35) for i in range(3)])

# ======================================================================= trigger — part_trigger (rotates about X)
g.pivot('trigger', (0, .0222, .0302))
g.prism('trigger', fillet([(.0262, .0238), (.0335, .0238), (.0345, .0158), (.0322, .0078), (.0282, .0028), (.0248, .0038), (.0272, .0092), (.0288, .0162)],
                          [0, 0, .002, .003, .0012, .0012, .003, .002]), .0027, 'blued', node='trigger', bevel=.0003)
g.box('trigger_bar', (.0085, .0225, .015), (.0008, .0016, .014), 'blued', node='trigger', bevel=0)

# ======================================================================= magazine — part_mag (drops along -Y)
g.pivot('mag', (0, .02, zc(.02)))
mrows = [(y, gsec(y, .0093, .0158, .0158, n=16, p=.35)) for y in (.02, sy(-.04), sy(-.0862))]
g.vloft('mag_body', mrows, 'blued', node='mag', bevel=.0003)
frows = [(y, gsec(y, w, d, d + .0012, n=20, p=.5)) for (y, w, d) in ((sy(-.0858), .0102, .0185), (sy(-.0878), .0108, .0193), (sy(-.0912), .0104, .0188), (sy(-.0922), .0094, .0176))]
g.vloft('mag_floor', frows, 'polymer', node='mag', bevel=.0003)

# ======================================================================= anchors (same as G.gunModels.k5.pt)
g.anchor('mz', (0, .045, .16))
g.anchor('h2', (.03, -.025, .02))
g.anchor('eye_rear', (0, .07, -.04))
g.anchor('eye_front', (0, .07, .14))
g.anchor('gl', (0, .06, .05))
g.anchor('butt', (0, .045, -.05))
# casing ejection (QUALITY §8, addition): top-right port in the slide (rest position), 9 mm cases fly up, back and to the right
RZ.eject(g, (-.006, .0622, .036), (-.45, .78, -.43), 'case_9mm', v=3.5, spin=160)

RZ.setup(g, fp=dict(eye=(.07, .14, -.32), at=(-.005, .035, .25), fov=64.7),
         closeups=[dict(eye=(.13, .06, .07), at=(.01, .045, .06), fov=34, w=640, h=480),
                   dict(eye=(-.1, .1, .02), at=(-.005, .05, .04), fov=36, w=640, h=480),
                   dict(eye=(.03, .1, -.17), at=(0, .06, -.02), fov=30, w=640, h=480)])
RZ.polish((0, .052, -.04), (0, .052, .16), .03, .3)               # holster wear along the whole slide
RZ.polish((0, .045, .16), (0, .045, .16), .02, .9)                # muzzle end (holster mouth)
RZ.polish((0, .062, -.048), (0, .062, -.03), .014, .5)            # rear serrations / sights (racking)
RZ.polish((0, -.02, .0), (0, -.07, -.02), .022, .7)               # grip
RZ.polish((.012, .033, -.028), (.012, .033, -.028), .01, 1.0)      # safety lever
RZ.polish((.012, .032, .03), (.012, .032, .03), .008, .9)         # slide stop pad
RZ.polish((.012, .0105, -.001), (.012, .0105, -.001), .008, .9)   # mag release
RZ.polish((0, .015, .03), (0, .015, .03), .009, .8)               # trigger
RZ.polish((0, .022, .15), (0, .02, .1), .015, .6)                 # frame dust cover front
RZ.carbon((0, .045, .155), (0, .045, .162), .011, 1.0)            # muzzle crown
RZ.carbon((-.005, .058, .025), (-.005, .058, .05), .012, .7)      # ejection port
RZ.decal('K5  9mm', (.0107, .0455, .085), (1, 0, 0), (0, 1, 0), .0034, 'fill', (.42, .42, .4), mats=['slide'], font='sans', band=.003)
RZ.decal('권총 제조번호 91-008314', (.0109, .0255, .09), (1, 0, 0), (0, 1, 0), .0019, 'engrave', mats=['anodized'], font='ko', band=.0025)
RZ.decal('008314', (-.0107, .0455, .12), (-1, 0, 0), (0, 1, 0), .0022, 'engrave', mats=['slide'], font='mono', band=.003)
RZ.decal('안', (.0112, .0365, -.022), (1, 0, 0), (0, 1, 0), .0026, 'fill', (.62, .62, .58), mats=['anodized'], font='ko', band=.0025)
RZ.decal('●', (.0112, .0255, -.03), (1, 0, 0), (0, 1, 0), .0022, 'paint', (.45, .04, .03), mats=['anodized'], font='sans', band=.0025)
g.finish()
K.run(g, lod=dict(target=900))      # k5_lod1: one static mesh in the rest pose for NPCs / props beyond the detail range (arms.md §8.1)
