# aug.py — Steyr AUG A1 5.56 mm bullpup (G.gunModels.aug, SKW story 5 drop): first-person viewmodel grade, 1k maps.
# games: skw
# budget: 26000 0.45
# maps: 1k
# W1 (12-19). Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.aug.pt (source/mod_guns.js "R.aug = D(", checked by check.js through aug.anchors.json).
# Real AUG A1: 790 mm long, 508 mm barrel, olive polymer stock with the full-hand trigger guard, aluminium receiver with the
# integral 1.5x scope + carry handle, folding vertical foregrip on the barrel, translucent 30-rd magazine behind the grip,
# cross-bolt safety, left-side reciprocating cocking handle, no bolt hold-open on the A1 (G4: empty reload = cocking-handle pull).
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt     carrier in the ejection port (right) + cocking handle (left, nested charging_handle), slides -Z ~.08
#   charging_handle  nested under bolt (reciprocates with the carrier) — no own motion
#   mag      translucent magazine + visible rounds, drops along -Y (pivot = top of the well)
#   trigger  rotates about X through its pin · safety  cross-bolt push button, slides along X (authored = fire)
#   mag_release  button behind the magazine (underside), pressed = +X ~ .003 (gear3 default)
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skw3 as K
import k2 as RZ
from skw3 import fillet, superellipse, PI

g = K.Kit('aug', detail=.7)
RZ.slim(); g.small_bevel = .00095
g.define('stock', 'polymer', c=(.052, .058, .036), r=.6, m=0.0, wc=(.11, .115, .085), wr=.5, wm=0.0, wa=.6, g=.65, mb=.14,
         kind='stipple_fine', fade=.55, pp=.5, sc=.9, dust=.5)                                   # Steyr olive green polymer
g.define('grip', 'grip', c=(.05, .056, .035), r=.7, m=0.0, wc=(.1, .1, .08), wr=.55, wm=0.0, wa=.45, kind='stipple', pp=.6, fade=.35)
g.define('anodized', 'anodized', c=(.022, .023, .026), r=.4, m=0.0, wc=(.44, .44, .46), wr=.3, wm=1.0, wa=.5, g=.6, mb=.08,
         kind='brushed', pc=(.07, .071, .075), pr=.42, dust=.32)
g.define('parker', 'parker', c=(.045, .046, .044), r=.5, m=0.0, wc=(.38, .38, .39), wr=.3, wm=1.0, wa=.55, g=.65, mb=.12, kind='blast', oil=.5)
g.define('steel', 'steel', c=(.16, .16, .165), r=.38, m=1.0, wc=(.55, .55, .56), wr=.25, wm=1.0, wa=.6, g=.55, kind='brushed', oil=.6)
g.define('scope', 'scope', c=(.02, .021, .023), r=.42)
g.define('rubber', 'rubber', c=(.02, .02, .02), r=.86, pol=0, sc=.2)
g.define('magglass', 'glass', c=(.42, .44, .43), r=.3, t=.55)                                  # smoky translucent mag body (gear3 fake glass)
g.define('brass', 'brass', c=(.7, .5, .22), r=.32)
g.define('blackpl', 'polymer', c=(.02, .02, .021), r=.6, m=0.0, wc=(.08, .08, .078), wr=.6, wm=0.0, wa=.5, kind='stipple_fine')
Y = .08          # bore axis


def sec(yc, hx, hy, n=24, p=.42):
    return [(x, yc + y) for x, y in superellipse(hx, hy, p, n)]


# ======================================================================= stock shell (olive polymer): butt, action housing, nose under the barrel
rows = [(-.365, sec(.04, .0225, .066)), (-.355, sec(.04, .0245, .0685)), (-.3, sec(.041, .0262, .068)), (-.23, sec(.043, .0268, .066)),
        (-.218, sec(.042, .0268, .065)), (-.205, sec(.026, .0268, .048)), (-.15, sec(.03, .027, .043)), (-.07, sec(.038, .0264, .036)),
        (.0, sec(.044, .0252, .031)), (.07, sec(.05, .024, .026)), (.1, sec(.056, .0215, .02)), (.114, sec(.061, .018, .013))]
st = g.loft('stock', rows, 'stock', bevel=.0012, segs=2)
g.cut(st, g.box('cut', (0, -.005, -.108), (.0138, .03, .0365), 'stock'))                   # magazine well mouth
g.cut(st, g.box('cut', (-.026, .08, -.165), (.006, .0095, .03), 'stock'))                    # ejection port (right)
g.cut(st, g.box('cut', (.026, .08, -.165), (.0034, .0088, .028), 'stock'))                   # left port (blanked by the cover plate)
g.box('port_cover_l', (.0262, .08, -.165), (.0008, .0092, .0285), 'blackpl', bevel=.0003)
for i in range(5):                                                                            # moulded cheek-rest grooves (both sides)
    for s in (1, -1):
        g.box('cheek_groove', (s * .0265, .072 - i * .009, -.29), (.0012, .0012, .05), 'stock', bevel=0)
g.prism('buttplate', fillet([(-.365, .1055), (-.3735, .1055), (-.3735, -.0245), (-.365, -.0245)], [0, .008, .008, 0]), .0215, 'rubber', bevel=.0012)
g.ring('sling_r', (.0255, .095, -.33), 'x', .0062, .0013, 'parker')
g.screw('butt_screw', (0, .04, -.3738), (0, 0, -1), .0035, 'steel')

# pistol grip (moulded with the stock, finger grooves) + full-hand trigger guard
def gsec(y):
    zc = -.004 + .16 * y
    hw = .0138 - .0016 * max(0, (-.055 - y) / .03)
    df = .0215 + .0026 * math.sin(max(0, min(PI, (y + .07) / .07 * PI * 2))) * .6
    db = .0228
    pts = []
    for k in range(22):
        a = 2 * PI * k / 22
        c, s = math.cos(a), math.sin(a)
        pts.append((hw * math.copysign(abs(c) ** .62, c), zc + (df if s > 0 else db) * math.copysign(abs(s) ** .62, s)))
    return pts
g.vloft('grip', [(y, gsec(y)) for y in (.034, .02, .005, -.01, -.025, -.04, -.055, -.07, -.08, -.087)], 'grip', bevel=.0008)
outer = [(.012, -.082), (.03, -.097), (.098, -.097), (.114, -.084), (.121, -.04), (.122, .05)]
inner = [(.108, .05), (.107, -.04), (.101, -.079), (.092, -.085), (.036, -.085), (.022, -.074)]
g.prism('trigger_guard', fillet(outer + inner, [.003, .008, .008, .006, .008, .002, .002, .008, .005, .003, .008, .003]), .0112, 'stock', bevel=.0012)

# ======================================================================= receiver (aluminium) + integral scope / carry handle
rx = [(z, sec(.088, .0205, .0175, n=20, p=.32)) for z in (-.205, .178)]
rcv = g.loft('receiver', rx, 'anodized', bevel=.0009)
g.cut(rcv, g.box('cut', (.021, .092, .085), (.004, .0028, .055), 'anodized'))               # cocking-handle slot (left)
hp = fillet([(-.188, .1035), (.162, .1035), (.162, .108), (.118, .1335), (-.135, .1335), (-.188, .108)], [0, 0, .006, .01, .01, .006])
hd = g.prism('handle', hp, .0105, 'anodized', bevel=.0012, taper=lambda z, y: 1.0 - .18 * min(1, max(0, (y - .105) / .03)))
g.cut(hd, g.prism('cut', fillet([(-.1, .1035), (.098, .1035), (.086, .1225), (-.088, .1225)], .007), 0, 'anodized', xs=(-.03, .03)))   # hand gap
E = .145
g.lathe('scope_tube', [(-.132, .0175), (-.128, .0192), (-.098, .0192), (-.09, .0152), (.07, .0152), (.085, .0205), (.122, .0212), (.126, .0195), (.126, .0172),
                       (-.132, .0172)], 'scope', segs=32, c=(0, E), closed=True, bevel=.0006)
g.lathe('eyecup', [(-.148, .0168), (-.147, .0192), (-.133, .0198), (-.131, .0176), (-.148, .0176)], 'rubber', segs=28, c=(0, E), closed=True, bevel=.0005)
g.cyl('lens_r', (0, E, -.1465), (0, E, -.1475), .0168, 'lens', segs=28, bevel=0)
g.cyl('lens_f', (0, E, .1235), (0, E, .1245), .0172, 'lens', segs=28, bevel=0)
g.define('lens', 'lens', c=(.03, .04, .05))
g.prism('scope_saddle', fillet([(-.11, .1305), (.09, .1305), (.08, .1345), (-.1, .1345)], .002), .011, 'scope', bevel=.0006)
g.prism('emerg_sight', fillet([(-.06, .1625), (.03, .1625), (.022, .1685), (-.052, .1685)], .0015), .0028, 'scope', bevel=.0004)   # emergency notch / blade on top
g.cut(g.objs[-1][0], g.box('cut', (0, .1685, -.055), (.0012, .0022, .006), 'scope'))

# ======================================================================= barrel group: collar, barrel, foregrip, flash hider
g.lathe('barrel_collar', [(.172, .0172), (.174, .0198), (.208, .0198), (.21, .0162)], 'parker', segs=28, c=(0, Y), bevel=.0006)
for i in range(4):                                                                             # barrel-change grip flutes on the collar
    a = i * PI / 2 + PI / 4
    g.box('collar_flute', (math.cos(a) * .0198, Y + math.sin(a) * .0198, .191), (.0016, .0016, .012), 'parker', rz=math.degrees(a), bevel=0)
g.lathe('barrel', [(.2, .0112), (.24, .0112), (.245, .0104), (.37, .0096), (.385, .0096), (.385, 0)], 'parker', segs=24, c=(0, Y), bevel=.0003)
g.lathe('gas_block', [(.236, .0128), (.238, .0142), (.262, .0142), (.264, .0128)], 'parker', segs=24, c=(0, Y), bevel=.0004)
g.lathe('gas_cyl', [(.212, .0052), (.214, .0058), (.258, .0058), (.26, .0052)], 'parker', segs=16, c=(-.012, Y + .012), bevel=.0003)
fh = g.lathe('flash_hider', [(.38, .0104), (.382, .0118), (.425, .0118), (.43, .011), (.43, .0058), (.428, .0052), (.39, .0052), (.39, 0)], 'parker',
             segs=24, c=(0, Y), bevel=.0004)
g.cut_many(fh, [g.box('cut', (math.cos(math.radians(th)) * .0116, Y + math.sin(math.radians(th)) * .0116, .411), (.0013, .004, .0145), 'parker', rz=th - 90)
                for th in (90, 30, 150, -30, -150, -90)])                                     # open prongs, six slots
# folding vertical foregrip (hinged on the barrel clamp) — h2 = (0, -.015, .16)
g.lathe('fg_clamp', [(.146, .0128), (.147, .0168), (.174, .0168), (.175, .0128)], 'blackpl', segs=28, c=(0, Y), bevel=.0006)
g.box('fg_hinge', (0, .058, .16), (.0095, .008, .014), 'blackpl', bevel=.0008)
def fsec(y):
    zc = .16 + .1 * (y + .015)
    k = 1 + .06 * math.sin((y + .07) / .11 * PI * 3) * (y < .03)
    return [(x * k, zc + z * k) for x, z in superellipse(.0128, .0158, .5, 20)]
g.vloft('foregrip', [(y, fsec(y)) for y in (.052, .04, .025, .01, -.005, -.02, -.035, -.05, -.062, -.068)], 'grip', bevel=.0008)
g.cyl('fg_pin', (-.0105, .058, .16), (.0105, .058, .16), .0024, 'steel', segs=12)

# ======================================================================= controls
g.pivot('safety', (0, .045, .03))                                                             # cross-bolt safety through the stock above the grip
g.cyl('safety', (-.0285, .045, .03), (.0285, .045, .03), .0042, 'blackpl', segs=18, node='safety', bevel=.0005)
g.ring('safety_ring_r', (-.0262, .045, .03), 'x', .0049, .0008, 'paint_red')                  # red band = fire (right side)
g.pivot('trigger', (0, .036, .038))
g.prism('trigger', fillet([(.035, .037), (.044, .037), (.046, .024), (.043, .011), (.038, .003), (.033, .0005), (.031, .003), (.036, .011),
                           (.039, .022), (.038, .031)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0032, 'blackpl', node='trigger', bevel=.0004)
g.cyl('trigger_pin', (-.0236, .036, .038), (.0236, .036, .038), .0018, 'steel', segs=10)
g.pivot('mag_release', (0, .002, -.152))
g.box('mag_release', (0, .002, -.152), (.0118, .0042, .0055), 'blackpl', node='mag_release', bevel=.0008)

# ======================================================================= bolt carrier (right port) + cocking handle (left, nested)
g.pivot('bolt', (0, .08, -.165))
g.cyl('carrier', (-.012, .08, -.2), (-.012, .08, -.13), .0105, 'steel', segs=24, node='bolt', bevel=.0005)
g.cyl('bolt_head', (-.012, .08, -.13), (-.012, .08, -.118), .0068, 'steel', segs=20, node='bolt', bevel=.0004)
g.box('extractor', (-.0192, .08, -.124), (.0009, .0024, .0072), 'steel', node='bolt', bevel=.0002)
g.pivot('charging_handle', (.026, .092, .12))
g.nest('charging_handle', 'bolt')
g.box('ch_stem', (.0235, .092, .12), (.0045, .0022, .004), 'steel', node='charging_handle', bevel=.0004)
g.cyl('ch_knob', (.026, .092, .12), (.041, .092, .124), .0058, 'blackpl', segs=20, node='charging_handle', bevel=.0008)

# ======================================================================= translucent magazine with the rounds inside — mag
g.pivot('mag', (0, .045, -.108))
def mz(q): return -.108 + .028 * q * q
def my(q): return .045 - .19 * q
F = [(mz(i / 12) + .0335, my(i / 12)) for i in range(13)]
B = [(mz(i / 12) - .0335, my(i / 12)) for i in range(13)]
g.prism('mag', fillet(F + list(reversed(B)), .0035, 2), .0122, 'magglass', node='mag', bevel=.0006)
for o0, o1 in ((-.027, -.022), (.021, .026)):                                                  # moulded ribs (both sides)
    P0 = [(mz(i / 10) + o0, my(i / 10)) for i in range(2, 10)]
    P1 = [(mz(i / 10) + o1, my(i / 10)) for i in range(2, 10)]
    rb = fillet(P0 + list(reversed(P1)), .002, 1)
    g.prism('mag_rib', rb, 0, 'magglass', xs=(.0118, .0134), node='mag', bevel=0)
    g.prism('mag_rib', rb, 0, 'magglass', xs=(-.0134, -.0118), node='mag', bevel=0)
zb = mz(1.0)
g.prism('mag_floor', fillet([(zb - .037, -.1415), (zb + .037, -.1415), (zb + .037, -.1505), (zb - .037, -.1505)], [.002, .003, .003, .002]), .0142, 'blackpl',
        node='mag', bevel=.0007)
for i in range(13):                                                                           # double-stack 5.56 rounds (case + bullet), seen through the body
    q = (i + .6) / 15
    y = my(q) + .004
    x = .0042 if i % 2 else -.0042
    z0 = mz(q) - .028
    g.lathe('round', [(z0, .0046), (z0 + .036, .0046), (z0 + .041, .0032), (z0 + .044, .0028), (z0 + .044, 0)], 'brass', segs=10, c=(x, y), node='mag', bevel=0)
    g.lathe('round_tip', [(z0 + .044, .0028), (z0 + .052, .0024), (z0 + .057, .0006), (z0 + .057, 0)], 'brass', segs=10, c=(x, y), node='mag', bevel=0)
g.box('follower', (0, my(.92), mz(.92)), (.0095, .003, .029), 'blackpl', node='mag', bevel=.0006)

# ======================================================================= anchors (same as G.gunModels.aug.pt)
g.anchor('mz', (0, .08, .43))
g.anchor('h2', (0, -.015, .16))
g.anchor('eye_rear', (0, .145, -.1))
g.anchor('eye_front', (0, .145, .1))
g.anchor('gl', (0, .165, .03))
g.anchor('butt', (0, .04, -.365))
RZ.eject(g, (-.026, .08, -.165), (-1.0, .28, -.05), 'case_556', v=4.5, spin=140)

RZ.setup(g, fp=dict(eye=(.09, .2, -.3), at=(-.012, .07, .4), fov=64.7), dust=.5,
         closeups=[dict(eye=(.18, .06, -.12), at=(0, .02, -.1), fov=34, w=640, h=480), dict(eye=(-.16, .14, -.05), at=(0, .1, -.1), fov=34, w=640, h=480)])
RZ.polish((0, .0, .0), (0, -.07, -.012), .022, .8)                # pistol grip
RZ.polish((0, -.09, .03), (0, -.09, .1), .016, .6)                # bottom of the guard
RZ.polish((0, -.02, .16), (0, -.06, .156), .018, .7)              # foregrip
RZ.polish((.035, .092, .122), (.035, .092, .122), .01, 1.0)       # cocking knob
RZ.polish((0, .12, -.08), (0, .12, .08), .02, .6)                 # carry handle bar
RZ.polish((0, .1, -.3), (0, .1, -.24), .03, .45)                  # cheek weld
RZ.polish((0, .045, .03), (0, .045, .03), .008, 1.0)              # safety ends
RZ.carbon((0, .08, .39), (0, .08, .432), .025, 1.0)
RZ.carbon((-.026, .08, -.18), (-.026, .08, -.15), .014, .8)
RZ.decal('STEYR-DAIMLER-PUCH AG\nAUG  5.56mm', (.0207, .088, .02), (1, 0, 0), (0, 1, 0), .0026, 'engrave', mats=['anodized'], font='sans', band=.008)
RZ.decal('AUG', (.027, .045, -.31), (1, 0, 0), (0, 1, 0), .008, 'raised', (.05, .055, .035), mats=['stock'], font='sans', band=.011)
RZ.decal('S', (.0269, .045, .012), (1, 0, 0), (0, 1, 0), .003, 'fill', (.62, .62, .58), mats=['stock'], font='sans', band=.004)
g.finish()
K.run(g, bake_kw=dict(orm_soften=3), lod=dict(target=1200))
