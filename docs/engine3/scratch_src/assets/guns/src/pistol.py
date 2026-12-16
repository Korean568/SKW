# pistol.py — Daewoo K5 (DP51) 9 mm pistol, id 'pistol' (game: G.gunModels.k5; NPC alias 'pistol').
# Game frame (bone 17): origin = right-fist centre on the grip, +Z muzzle, +Y up, +X = gun's left. Metres.
# Reference: arms.md §2.5 — slide z -.05..16 centred y .045 (top .061), grip down to y -.09 raked back to z -.031,
# mz (0,.045,.16), h2 (.03,-.025,.02), sight line y .07 (rear z -.04, front z .14).
# Moving parts: part_slide (translate -Z, ~.045 m recoil), part_hammer and part_trigger (rotate about X), part_mag (drop -Y).
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_hs import Gun, fillet, rrect, log, PI
from lib_pbr import finalize

g = Gun('pistol', res=int(os.environ.get('RES', '1024')))
B = .045        # bore height

# ======================================================================= slide (blued steel) — part_slide
g.pivot('part_slide', (0, B, 0))
sp = fillet([(-.0502, .0302), (.1585, .0302), (.1602, .0322), (.1602, .0565), (.1565, .0608), (-.048, .0612), (-.0502, .0585)],
            [.001, .0015, .0015, .003, .004, .003, .002])
sl = g.prism('slide', sp, .02, 'slide', node='part_slide', bevel=.0006)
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
             .0068, 'blued', node='part_slide', bevel=.0003)
g.cut(rs, g.box('cut', (0, .0685, -.04), (.0015, .0035, .01), 'blued'))
for s in (1, -1):
    g.cyl('rs_dot', (s * .0042, .0662, -.0462), (s * .0042, .0662, -.0468), .0010, 'paint_wht', segs=10, node='part_slide', bevel=0)
g.prism('front_sight', fillet([(.1335, .0598), (.1462, .0598), (.1455, .0701), (.1372, .0701)], [0, 0, .001, .0008]), .0015, 'blued', node='part_slide', bevel=.0002)
g.cyl('fs_dot', (0, .0668, .1338), (0, .0668, .1332), .0010, 'paint_wht', segs=10, node='part_slide', bevel=0)
g.box('extractor', (-.0106, .051, .04), (.0006, .0022, .009), 'blued', node='part_slide', bevel=.0002)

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
g.prism('slide_stop', fillet([(.026, .0262), (.058, .0262), (.0605, .0306), (.05, .0335), (.03, .0333)], .0015), 0, 'blued', xs=(.0106, .0122), bevel=.0003)
g.cyl('slide_stop_pin', (-.0112, .0285, .03), (-.0109, .0285, .03), .0021, 'blued', segs=12)
for s in (1, -1):
    g.prism('safety', fillet([(-.044, .0278), (-.03, .0284), (-.026, .0322), (-.031, .036), (-.044, .0345)], .0012), 0, 'blued',
            xs=(s * .0104, s * .0123) if s > 0 else (-.0123, -.0104), bevel=.0003)
g.cyl('mag_release', (.0104, .0105, -.001), (.0126, .0105, -.001), .0036, 'blued', segs=16)
for (z, y) in ((.03, .022), (-.0442, .0332), (-.031, .0175)):
    for s in (1, -1):
        g.screw('pin', (s * .0107, y, z), (s, 0, 0), .0016, 'steel', slot=False, h=.0004)

# ======================================================================= hammer — part_hammer (rotates about X)
g.pivot('part_hammer', (0, .0332, -.0442))
g.prism('hammer', fillet([(-.0465, .0292), (-.0412, .0302), (-.0428, .0492), (-.0478, .0575), (-.0555, .0565), (-.0538, .0518), (-.0492, .0462), (-.0482, .0352)],
                         [.001, .001, .003, .003, .002, .002, .003, .001]), .0034, 'blued', node='part_hammer', bevel=.0004)
g.cut_many(g.objs[-1][0], [g.box('cut', (0, .0535 + i * .0012, -.0525 + i * .0008), (.005, .0003, .0028), 'blued', rx=-35) for i in range(3)])

# ======================================================================= trigger — part_trigger (rotates about X)
g.pivot('part_trigger', (0, .0222, .0302))
g.prism('trigger', fillet([(.0262, .0238), (.0335, .0238), (.0345, .0158), (.0322, .0078), (.0282, .0028), (.0248, .0038), (.0272, .0092), (.0288, .0162)],
                          [0, 0, .002, .003, .0012, .0012, .003, .002]), .0027, 'blued', node='part_trigger', bevel=.0003)
g.box('trigger_bar', (.0085, .0225, .015), (.0008, .0016, .014), 'blued', node='part_trigger', bevel=0)

# ======================================================================= magazine — part_mag (drops along -Y)
g.pivot('part_mag', (0, .02, zc(.02)))
mrows = [(y, gsec(y, .0093, .0158, .0158, n=16, p=.35)) for y in (.02, sy(-.04), sy(-.0862))]
g.vloft('mag_body', mrows, 'blued', node='part_mag', bevel=.0003)
frows = [(y, gsec(y, w, d, d + .0012, n=20, p=.5)) for (y, w, d) in ((sy(-.0858), .0102, .0185), (sy(-.0878), .0108, .0193), (sy(-.0912), .0104, .0188), (sy(-.0922), .0094, .0176))]
g.vloft('mag_floor', frows, 'polymer', node='part_mag', bevel=.0003)

# ======================================================================= anchors (same as G.gunModels.k5.pt)
g.anchor('mz', (0, .045, .16))
g.anchor('h2', (.03, -.025, .02))
g.anchor('eye_rear', (0, .07, -.04))
g.anchor('eye_front', (0, .07, .14))
g.anchor('gl', (0, .06, .05))
g.anchor('butt', (0, .045, -.05))

g.finish_geometry()
finalize(g, preview_view='right34',
         notes='K5 (k5/pistol). part_slide: translate local -Z up to .045 (recoil/lock back); part_hammer: rotate about +X (cock ~ -0.9 rad); '
               'part_trigger: rotate about +X; part_mag: drop -Y. 3-dot sights sit on the sight line y .07 (pt.eye); grip and magazine are '
               'scaled 0.9 below the fist so the overall height stays at the reference .151.')
