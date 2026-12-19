# m134h.py — M134 7.62 mm minigun, HAND-HELD rig (G.gunModels.m134, SKW story 5 hip gun): first-person viewmodel grade, 1k maps.
# games: skw
# budget: 30000 0.45
# maps: 1k
# W1 (12-19). Not the TKW door gun (tkw/m134.py, origin = pintle): this one follows the loft in mod_guns.js "R.m134 = D(" —
# origin = right-fist centre on the rear pistol grip, barrel cluster axis (0, .02), muzzle .86, top carry handle (h2 / grip2 = (0, .1, .26)).
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   barrels     6 barrels + clamps + rotor, roll about +Z through (0, .02, .6) (gear3 'barrels': S.spin)
#   feed_cover  delinking-feeder cover (left side, hinged on its outer edge along Z): rest 0 = closed, ~ -1.7 rad = open (G4 reload)
#   belt_box    ammunition box (left hip, below the feeder) with the flexible chute stub — swapped off screen in the G4 reload
#   trigger     rotates about X through its pin
# Real M134: 6 x 7.62 mm barrels, electrically driven (24 V battery), 2 000–6 000 rpm, delinking feeder, flexible chute from the box.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skw3 as K
import k2 as RZ
from skw3 import fillet, PI

g = K.Kit('m134h', detail=.65)
RZ.slim(); g.small_bevel = .00095
g.define('housing', 'parker', c=(.04, .042, .04), r=.55, m=0.0, wc=(.45, .45, .44), wr=.3, wm=1.0, wa=1.0, g=.8, mb=.14, kind='blast', oil=.6)
g.define('barrel', 'parker', c=(.05, .05, .052), r=.48, m=0.0, wc=(.5, .5, .5), wr=.28, wm=1.0, wa=.7, g=.6, kind='blast', oil=.4)
g.define('drive', 'paint_blk')
g.define('olive', 'olive', c=(.07, .075, .045))
g.define('grip', 'grip', c=(.026, .026, .027), r=.72, m=0.0, wc=(.07, .07, .068), wr=.55, wm=0.0, wa=.4, kind='stipple', pp=.6, fade=.3)
g.define('steel', 'steel', c=(.16, .16, .165), r=.38, m=1.0, wc=(.55, .55, .56), wr=.25, wm=1.0, wa=.6, g=.55, kind='brushed', oil=.6)
g.define('rubber', 'rubber', c=(.02, .02, .02), r=.86, pol=0, sc=.2)
g.define('brass', 'brass', c=(.7, .5, .22), r=.32)
Y = .02          # barrel-cluster axis

# ======================================================================= receiver / rotor housing (static)
g.lathe('housing', [(.04, .0), (.04, .058), (.046, .066), (.056, .07), (.25, .07), (.262, .066), (.27, .058), (.27, .0)], 'housing', segs=40, c=(0, Y), bevel=.0012)
for z in (.08, .15, .22):
    g.lathe('hring', [(z, .0705), (z + .008, .0715), (z + .016, .0705)], 'housing', segs=40, c=(0, Y), bevel=.0004)
g.lathe('bearing', [(.27, .05), (.284, .05), (.29, .046)], 'steel', segs=36, c=(0, Y), bevel=.0006)
g.box('rearplate', (0, .03, .036), (.058, .062, .006), 'housing', bevel=.002)
for (x, y) in ((.04, .07), (-.04, .07), (.04, -.01), (-.04, -.01)):
    g.screw('rp_screw', (x, y, .0298), (0, 0, -1), .0042, 'steel')
# drive motor on top (right of centre) + clamp bands + power cable
g.lathe('motor', [(.06, .024), (.066, .03), (.22, .03), (.226, .024)], 'drive', segs=24, c=(-.022, .118), bevel=.001)
for z in (.09, .19):
    g.lathe('band', [(z, .0315), (z + .01, .0315)], 'steel', segs=24, c=(-.022, .118), bevel=.0004)
g.box('motor_saddle', (-.02, .093, .14), (.02, .006, .08), 'housing', bevel=.0012)
g.tube('cable', [(-.022, .118, .06), (-.03, .12, .0), (-.05, .08, -.06), (-.06, -.05, -.08), (-.04, -.2, -.05)], .0065, 'rubber', res=8, smooth_path=True)
# gun-control unit on the right side
g.box('gcu', (-.072, .03, .15), (.012, .032, .06), 'housing', bevel=.002)
for z in (.11, .19):
    g.screw('gcu_screw', (-.084, .05, z), (-1, 0, 0), .003, 'steel')
# delinking feeder (left side) with the hinged feed cover — feed_cover
g.box('feeder', (.082, .012, .11), (.022, .042, .085), 'housing', bevel=.0025)
g.box('feed_tray', (.084, .056, .11), (.018, .002, .075), 'steel', bevel=.0005)
for i in range(7):                                                                            # 7.62 links + rounds lying in the tray
    z = .05 + i * .02
    g.cyl('tray_round', (.068, .061, z), (.1, .061, z), .0042, 'brass', segs=10, bevel=0)
g.pivot('feed_cover', (.106, .058, .11))
g.box('feed_cover', (.084, .064, .11), (.023, .0028, .086), 'housing', node='feed_cover', bevel=.0012)
g.box('fc_latch', (.06, .064, .11), (.003, .004, .02), 'steel', node='feed_cover', bevel=.0005)
for z in (.05, .11, .17):
    g.cyl('fc_hinge', (.106, .058, z - .012), (.106, .058, z + .012), .0032, 'steel', segs=12, bevel=.0003)
g.box('fc_rib', (.084, .0678, .11), (.016, .0012, .07), 'housing', node='feed_cover', bevel=.0004)
# flexible chute from the feeder bottom to the belt box (body: stays with the gun)
pts = [(.085, -.03, .12), (.095, -.09, .09), (.1, -.15, .05), (.1, -.2, .02)]
g.tube('chute', pts, .022, 'olive', res=10, smooth_path=True)
for p in pts[1:-1]:
    g.cyl('chute_ring', (p[0], p[1] + .004, p[2]), (p[0], p[1] - .004, p[2]), .025, 'steel', segs=12, bevel=.0005)
# ammunition box (belt_box): canvas-covered steel box on the hip, swapped off screen during the reload
g.pivot('belt_box', (.1, -.21, .0))
g.box('belt_box', (.1, -.28, -.01), (.045, .07, .1), 'olive', node='belt_box', bevel=.004)
g.box('box_lid', (.1, -.208, -.01), (.047, .004, .102), 'housing', node='belt_box', bevel=.0015)
g.box('box_handle', (.1, -.198, -.01), (.006, .006, .04), 'steel', node='belt_box', bevel=.001)
for z in (-.08, .06):
    g.box('box_strap', (.1, -.28, z), (.046, .071, .006), 'rubber', node='belt_box', bevel=.0008)

# ======================================================================= rear pistol grip + trigger + top carry handle (grip2)
def gsec(y):
    zc = -.004 + .3 * y
    pts = []
    for k in range(20):
        a = 2 * PI * k / 20
        c, s = math.cos(a), math.sin(a)
        pts.append((.0145 * math.copysign(abs(c) ** .6, c), zc + (.0235 if s > 0 else .024) * math.copysign(abs(s) ** .6, s)))
    return pts
g.vloft('grip', [(y, gsec(y)) for y in (.03, .018, .0, -.02, -.04, -.06, -.072, -.08)], 'grip', bevel=.0008)
g.box('grip_frame', (0, .035, .02), (.016, .012, .024), 'housing', bevel=.0015)
guard = fillet([(.018, .02), (.024, -.012), (.032, -.03), (.05, -.03), (.052, .02)], [0, .004, .006, .004, 0])
g.prism('trigger_guard', guard + [(.046, .02), (.046, -.024), (.034, -.024), (.03, -.01), (.024, .02)], .005, 'housing', bevel=.0006)
g.pivot('trigger', (0, .016, .034))
g.prism('trigger', fillet([(.03, .017), (.038, .017), (.04, .006), (.036, -.006), (.031, -.012), (.03, -.006), (.033, .004)], [0, 0, .002, .003, .001, .002, .002]),
        .0045, 'steel', node='trigger', bevel=.0004)
g.box('arm_switch', (.017, .047, .02), (.003, .004, .006), 'paint_red', bevel=.0006)
g.tube('carry_handle', [(0, .088, .16), (0, .135, .19), (0, .135, .3), (0, .088, .32)], .0105, 'housing', res=12, smooth_path=True)
g.lathe('handle_grip', [(.2, .0128), (.205, .0142), (.285, .0142), (.29, .0128)], 'rubber', segs=20, c=(0, .135), bevel=.0006)
for z in (.16, .32):
    g.box('handle_foot', (0, .088, z), (.012, .006, .014), 'housing', bevel=.0012)

# ======================================================================= barrel cluster (node 'barrels', pivot (0, .02, .6): rolls about +Z)
g.pivot('barrels', (0, Y, .6))
B = 'barrels'
g.lathe('rotor', [(.29, .062), (.3, .066), (.38, .066), (.39, .058), (.39, .0)], 'housing', segs=40, c=(0, Y), node=B, bevel=.001)
for i in range(6):
    a = i * PI / 3 + PI / 6
    x, y = .032 * math.cos(a), Y + .032 * math.sin(a)
    g.lathe('barrel', [(.38, .0105), (.6, .0098), (.82, .0092), (.86, .0092), (.86, .0052), (.855, .0045), (.855, 0)], 'barrel', segs=14, c=(x, y), node=B, bevel=.0003)
g.lathe('clamp_mid', [(.596, .0425), (.6, .045), (.616, .045), (.62, .0425)], 'steel', segs=36, c=(0, Y), node=B, bevel=.0006)
fc = g.lathe('clamp_front', [(.79, .046), (.794, .05), (.852, .05), (.858, .046), (.858, .0)], 'barrel', segs=36, c=(0, Y), node=B, bevel=.0008)
g.cut_many(fc, [g.cyl('cut', (.032 * math.cos(i * PI / 3 + PI / 6), Y + .032 * math.sin(i * PI / 3 + PI / 6), .85),
                      (.032 * math.cos(i * PI / 3 + PI / 6), Y + .032 * math.sin(i * PI / 3 + PI / 6), .87), .0062, 'barrel', segs=12) for i in range(6)])
for i in range(6):
    a = i * PI / 3
    g.box('clamp_bolt', (.047 * math.cos(a), Y + .047 * math.sin(a), .82), (.004, .004, .008), 'steel', rz=math.degrees(a), node=B, bevel=.0006)

# ======================================================================= anchors (same as G.gunModels.m134.pt)
g.anchor('mz', (0, .02, .86))
g.anchor('h2', (0, .1, .26))
g.anchor('grip2', (0, .1, .26))
g.anchor('gl', (0, .15, .2))
g.anchor('eye_rear', (0, .2, 0))
g.anchor('eye_front', (0, .2, .5))
g.anchor('butt', (0, .02, -.03))

RZ.setup(g, fp=dict(eye=(.12, .2, -.25), at=(-.02, .03, .5), fov=64.7), dust=.6,
         closeups=[dict(eye=(.3, .15, .05), at=(.06, .0, .12), fov=34, w=640, h=480)])
RZ.polish((0, .135, .2), (0, .135, .29), .02, .7)                 # carry handle
RZ.polish((0, .0, .0), (0, -.07, -.02), .022, .8)                 # rear grip
RZ.polish((.084, .066, .06), (.084, .066, .16), .02, .8)          # feed cover (opened every reload)
RZ.carbon((0, Y, .84), (0, Y, .865), .055, 1.0)                   # muzzle clamp + barrel ends
RZ.carbon((-.04, Y - .05, .2), (-.04, Y - .05, .26), .03, .5)     # case ejection chute (right bottom)
RZ.decal('MINIGUN M134  7.62MM\nGENERAL ELECTRIC', (-.0845, .03, .15), (-1, 0, 0), (0, 1, 0), .0034, 'engrave', mats=['housing'], font='sans', band=.01)
RZ.decal('7.62 LINKED', (.1455, -.28, -.01), (1, 0, 0), (0, 1, 0), .009, 'paint', (.62, .6, .4), mats=['olive'], font='sans', band=.012)
g.finish()
K.run(g, bake_kw=dict(orm_soften=3), lod=dict(target=1200))
