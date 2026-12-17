# radio.py — handheld military radio (mod_people radio(), mesh group 3): 1k maps.
# games: tkw skw
# budget: 12000 0.3
# maps: 1k
# Frame = bone 17 of the LEFT fist: origin = left-fist centre, +Y up, +Z forward, +X = the bone's left (the speaker face).
# Reference: rounded box y -.075..124 (20 cm), x +-.021, z +-.04; rubber antenna at z -.024, y .12 -> .19 (r .007 -> .0048);
# channel knob at z +.022, y .12..138 (r .0075); speaker on the +X face (y .02..1). Material: olive polymer.
# Empties: pt_antenna_tip, pt_speaker (no code constants; values in radio.anchors.json).
# Moving nodes: knob (rotates about +Y, channel) · ptt (press toward +Z ~1.5 mm).
# Ported from the scratch asset pass ($S/assets/guns/src/radio.py) onto lib/skw3.py.
# P04b realism pass (RZ layer from k2.py): olive drab glass-filled polymer with sun-faded top, scuffed corners worn to the
# darker core colour, grime in the seams, dust; printed / moulded markings (invented model "KRT-77", serial, channel and volume
# scales, keypad legends, PTT label, warning label), aluminium data plate with screws, rubber whip with moulded rings,
# knurled knobs, belt clip with spring, battery-pack seam and latches. No ejection (QUALITY §8: none).
# Real reference: VHF handheld tactical radio, ~200 x 42 x 80 mm, rubber whip ~60-70 mm short antenna. No moving parts beyond knob / ptt.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skw3 as K
import k2 as RZ
from skw3 import fillet, bez, arc, rrect, resample, PI

g = K.Kit('radio', detail=1.0)
g.define('olive', 'olive', c=(.05, .062, .034), r=.58, m=0.0, wc=(.03, .036, .022), wr=.42, wm=0.0, wa=.6, g=.75, mb=.18, kind='stipple_fine',
         fade=.55, dust=.45, sc=.8, pp=.5)
g.define('polymer', 'polymer', c=(.03, .032, .028), r=.6, m=0.0, wc=(.08, .08, .075), wr=.45, wm=0.0, wa=.55, g=.65, kind='stipple_fine', dust=.35)
g.define('rubber', 'rubber', c=(.022, .022, .021), r=.86, m=0.0, wc=(.05, .05, .048), wr=.7, wm=0.0, wa=.25, g=.8, kind='stipple', dust=.5, pol=1)
g.define('alu', 'steel', c=(.42, .42, .4), r=.42, m=1.0, wc=(.6, .6, .58), wr=.25, wm=1.0, wa=.4, g=.6, kind='brushed', dust=.3)
def sec(hx, hz, p=.28, n=28, s=1.0):
    """superellipse section (x, z): rounded-square body outline"""
    out = []
    for k in range(n):
        a = 2 * PI * k / n
        c, si = math.cos(a), math.sin(a)
        out.append((hx * s * math.copysign(abs(c) ** p, c), hz * s * math.copysign(abs(si) ** p, si)))
    return out
HX, HZ = .021, .04
rows = [(-.075, sec(HX - .004, HZ - .006)), (-.0738, sec(HX - .0012, HZ - .0015)), (-.072, sec(HX, HZ)), (.118, sec(HX, HZ)),
        (.1222, sec(HX - .0012, HZ - .0015)), (.124, sec(HX - .004, HZ - .006))]
body = g.vloft('body', rows, 'olive', bevel=0)
# battery seam groove at y -.03 (ring cutter) + recessed front panels
ring = g.vloft('cut', [(-.0312, sec(HX + .004, HZ + .004)), (-.0292, sec(HX + .004, HZ + .004))], 'olive', bevel=0)
g.cut(ring, g.vloft('cut', [(-.033, sec(HX - .0009, HZ - .0009)), (-.0275, sec(HX - .0009, HZ - .0009))], 'olive', bevel=0))
cuts = [ring]
for i in range(9):                                     # speaker grille slots (+X face)
    y = -.018 + i * .0046
    cuts.append(g.box('cut', (HX, y, -.002), (.0018, .00105, .025), 'olive'))
cuts.append(g.box('cut', (HX, .0965, 0), (.0012, .0125, .029), 'olive'))      # display bezel recess
cuts.append(g.box('cut', (HX, .0535, 0), (.0009, .0215, .028), 'olive'))      # keypad recess
g.cut_many(body, cuts)
g.box('display', (HX - .0006, .0965, 0), (.0004, .0105, .0265), 'lens', bevel=0)
g.box('data_plate', (HX + .0002, -.052, 0), (.0004, .0115, .026), 'alu', bevel=.0003)             # riveted aluminium data plate on the battery pack
for (y, z) in ((-.0615, -.0225), (-.0615, .0225), (-.0425, -.0225), (-.0425, .0225)):
    g.cyl('plate_rivet', (HX + .0005, y, z), (HX + .0009, y, z), .0011, 'alu', segs=10, bevel=.0002)
for k in range(5):                                                                              # moulded ribs on the battery pack sides (grip)
    for s in (1, -1):
        g.box('bat_rib', (0, -.068 + k * .0075, s * (HZ - .0002)), (.0145, .0012, .0011), 'olive', bevel=.0004)
g.box('display_frame', (HX - .0010, .0965, 0), (.0004, .0118, .0282), 'blackened', bevel=0)
for r in range(4):                                     # 3 x 4 rubber keypad
    for c in range(3):
        g.box('key', (HX - .0002, .0365 + r * .0095, -.017 + c * .017), (.0012, .0033, .0062), 'rubber', bevel=.0008, segs=2)
# battery latches on both sides, side buttons, belt clip on the back (-X)
for s in (1, -1):
    g.box('latch', (0, -.0305, s * (HZ + .0004)), (.011, .0035, .0012), 'polymer', bevel=.0005)
g.box('side_btn', (0, .088, -(HZ + .0006)), (.006, .004, .0016), 'rubber', bevel=.0008)
g.box('clip_plate', (-(HX + .0032), .005, 0), (.0011, .055, .015), 'polymer', bevel=.0008, segs=2)
g.box('clip_spring', (-(HX + .0012), .057, 0), (.0012, .006, .012), 'steel', bevel=.0004)
for (y, z) in ((-.06, -.03), (-.06, .03), (.11, -.03), (.11, .03)):
    g.screw('screw', (HX, y, z), (1, 0, 0), .0018, 'steel', h=.0004)
# ---- PTT (push-to-talk) bar on the -Z side — part_ptt
g.pivot('ptt', (0, .05, -HZ))
g.box('ptt', (0, .05, -(HZ + .0018)), (.0105, .021, .0022), 'rubber', node='ptt', bevel=.0012, segs=3)
# ---- top: antenna connector + rubber whip, channel knob (part_knob), volume knob
g.cyl('ant_base', (0, .1225, -.024), (0, .131, -.024), .0078, 'steel', segs=20, bevel=.0005)
g.cyl('ant_nut', (0, .131, -.024), (0, .1345, -.024), .0068, 'steel', segs=6, bevel=.0004)
ant = [(.1345, .0066)]
for k in range(6):                                                                              # moulded grip rings on the rubber whip
    y0, rr = .1395 + k * .0078, .0066 - k * .00028
    ant += [(y0, rr), (y0 + .001, rr + .0005), (y0 + .003, rr + .0005), (y0 + .004, rr)]
ant += [(.186, .0049)]
g.ylathe('antenna', ant, 'rubber', segs=18, c=(0, -.024), bevel=0, cap=False)
g.cyl('ant_tip', (0, .186, -.024), (0, .1905, -.024), .0049, 'rubber', segs=18, bevel=.0012, r1=.0036)
g.pivot('knob', (0, .124, .022))
knob = g.cyl('knob', (0, .1222, .022), (0, .1385, .022), .0078, 'polymer', segs=24, node='knob', bevel=.0008, bsegs=2)
g.cut_many(knob, [g.box('cut', (math.cos(a) * .0081, .132, .022 + math.sin(a) * .0081), (.0009, .0075, .0009), 'polymer', ry=-math.degrees(a))
                  for a in [2 * PI * k / 12 for k in range(12)]])
g.box('knob_mark', (0, .1388, .022 + .004), (.0008, .0004, .003), 'paint_wht', node='knob', bevel=0)
g.cyl('vol', (0, .1222, .0005), (0, .1305, .0005), .0058, 'polymer', segs=20, bevel=.0006)

g.anchor('antenna_tip', (0, .1905, -.024))

RZ.setup(g, fp=dict(eye=(.12, .16, -.15), at=(0, .04, 0), fov=45),
         closeups=[dict(eye=(.11, .05, .05), at=(.02, .06, 0), fov=40, w=640, h=480), dict(eye=(.06, .2, .08), at=(0, .12, 0), fov=40, w=640, h=480)])
RZ.polish((HX, .05, -HZ), (HX, .05, -HZ), .02, .8)                  # PTT corner (thumb)
RZ.polish((0, -.07, 0), (0, .118, 0), .03, .35)                     # all-over handling
RZ.polish((0, .13, .022), (0, .13, .022), .01, 1.0)                 # channel knob
RZ.polish((0, .126, .0005), (0, .126, .0005), .008, .9)             # volume knob
RZ.polish((HX, .0535, 0), (HX, .0535, 0), .02, .6)                  # keypad
RZ.decal('KRT-77', (HX, .0815, 0), (1, 0, 0), (0, 1, 0), .0034, 'paint', (.5, .5, .44), mats=['olive'], font='sans', band=.002)
RZ.decal('무전기 KRT-77  VHF 30-88MHz\n제조번호 0091734  1999. 4.\n국방 - 주의: 안테나 연결 후 송신', (HX + .0006, -.052, 0), (1, 0, 0), (0, 1, 0), .0019, 'engrave', mats=['alu'], font='ko', band=.0015)
RZ.decal('채널', (.009, .1242, .022), (0, 1, 0), (0, 0, 1), .0022, 'paint', (.55, .55, .48), mats=['olive'], font='ko', band=.0015)
RZ.decal('음량', (.009, .1242, .0005), (0, 1, 0), (0, 0, 1), .0022, 'paint', (.55, .55, .48), mats=['olive'], font='ko', band=.0015)
RZ.decal('송신 PTT', (0, .05, -(HZ + .0002)), (0, 0, -1), (0, 1, 0), .0028, 'raised', mats=['olive'], font='ko', band=.002)
for r in range(4):                   # seen from +X the viewer's right is -Z: 1 2 3 left to right
    for c in range(3):
        RZ.decal('123456789*0#'[r * 3 + c] if r < 3 else '*0#'[c], (HX + .001, .0365 + (3 - r) * .0095, .017 - c * .017), (1, 0, 0), (0, 1, 0), .0034, 'paint',
                 (.6, .6, .55), mats=['rubber'], font='sans', band=.0015)
g.anchor('speaker', (HX, .0, -.002))
g.finish()
K.run(g, lod=dict(target=500))      # radio_lod1: one static mesh in the rest pose for NPCs / props beyond the detail range (arms.md §8.1)
