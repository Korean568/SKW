# k2.py — Daewoo K2 assault rifle (5.56 mm): TKW first-person viewmodel grade, 2k maps (DESIGN §3.3 "common/k2").
# games: tkw skw
# budget: 18000 0.75
# maps: 2k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k2.pt (source/mod_guns.js "R.k2 = D(", checked by check.js through k2.anchors.json).
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt     charging handle + visible bolt carrier, slides -Z ~.09
#   mag      STANAG magazine, drops along -Y (pivot = top of the well)
#   stock    folding stock, folds to the RIGHT about +Y through the hinge (rotate up to ~-180 deg)
#   trigger  rotates about X through its pin · selector  rotates about X through its axle
# Ported from the scratch asset pass ($S/assets/guns/src/k2.py) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import fillet, bez, arc, rrect, resample, PI

g = K.Kit('k2', detail=.8)              # detail scales lathe/cylinder segments (byte budget: ~12 B per triangle after meshopt)
Y = .075            # bore axis height

# ======================================================================= barrel group (parkerized)
g.lathe('barrel', [(.17, .0118), (.386, .0118), (.388, .0104), (.47, .0101), (.53, .0097), (.6, .0090), (.607, .0084), (.616, .0084), (.616, 0)],
        'parker', segs=24, c=(0, Y))
# K2 muzzle device: hollow cylinder with compensator slots on the upper half, closed bottom
fh = g.lathe('flash_hider', [(.607, .0096), (.6085, .0115), (.6575, .0115), (.66, .0104), (.66, .0056), (.6585, .0050), (.622, .0050), (.622, 0)],
             'parker', segs=24, c=(0, Y), bevel=.0004)
for th in (90, 45, 135, 8, 172):
    a = math.radians(th)
    c = g.box('cut', (math.cos(a) * .0112, Y + math.sin(a) * .0112, .6355), (.0013, .004, .0145), 'parker', rz=th - 90)
    g.cut(fh, c)
# front sight / gas block: barrel collar, tower, protective ears, post, bayonet lug, sling swivel
g.lathe('fs_collar', [(.474, .0128), (.4745, .0138), (.5255, .0138), (.526, .0128)], 'parker', segs=28, c=(0, Y), cap=True)
g.prism('fs_tower', fillet([(.476, .074), (.524, .074), (.524, .1), (.517, .1105), (.483, .1105), (.476, .1)], [0, 0, .003, .002, .002, .003]),
        .0122, 'parker', bevel=.0007)
g.lathe('gas_housing', [(.468, .0072), (.47, .0086), (.53, .0086), (.532, .0072)], 'parker', segs=24, c=(0, .103))
for s in (1, -1):
    ear = fillet([(.486, .104), (.514, .104), (.5115, .1465), (.506, .1475), (.494, .1475), (.4885, .1465)], [0, 0, .0015, .001, .001, .0015])
    g.prism('fs_ear', ear, .0013, 'parker', x=s * .0108, bevel=.0004)
g.box('fs_post', (0, .1238, .5), (.00105, .0192, .00105), 'parker', bevel=.0002)
g.cyl('fs_post_base', (0, .108, .5), (0, .113, .5), .0028, 'parker', segs=12)
g.box('bayonet_lug', (0, .0575, .507), (.0045, .0055, .0175), 'parker', bevel=.0005)
g.ring('swivel_f', (0, .047, .489), 'x', .0075, .0012, 'parker')
g.cyl('swivel_f_pin', (-.005, .0545, .489), (.005, .0545, .489), .0018, 'parker', segs=10)
# gas cylinder above the barrel + front regulator
g.lathe('gas_cyl', [(.37, .0058), (.372, .0064), (.47, .0064), (.472, .006)], 'parker', segs=20, c=(0, .103))
g.lathe('gas_reg', [(.531, .0058), (.533, .006), (.541, .006), (.543, .0045), (.543, 0)], 'parker', segs=20, c=(0, .103))
g.box('gas_reg_lever', (.0, .108, .538), (.0012, .0045, .0025), 'parker', bevel=.0002)
g.cyl('fs_crosspin', (-.0125, .088, .51), (.0125, .088, .51), .0016, 'steel', segs=10)
g.cyl('fs_crosspin2', (-.0125, .088, .49), (.0125, .088, .49), .0016, 'steel', segs=10)

# ======================================================================= handguard (ribbed round polymer) + rings
RIB = 18
def ribs(th, z):
    if .199 <= z <= .348:
        f = math.cos(RIB * th)
        return 1 + .042 * max(-1, min(1, f * 2.4))
    return 1.0
g.lathe('handguard', [(.184, .0215), (.187, .0284), (.192, .0291), (.199, .0288), (.205, .0288), (.342, .0288), (.348, .0288),
                      (.356, .0291), (.366, .0286), (.372, .0225)], 'polymer', segs=RIB * 4, c=(0, Y), rmod=ribs, bevel=0, a0=PI / RIB / 4)
g.lathe('slip_ring', [(.174, .0262), (.1755, .0312), (.1865, .0312), (.188, .0262)], 'anodized', segs=32, c=(0, Y), bevel=.0006)
g.lathe('hg_cap', [(.37, .0235), (.3715, .0286), (.378, .0286), (.386, .0205), (.386, .0)], 'parker', segs=28, c=(0, Y), bevel=.0005)

# ======================================================================= upper receiver (anodized aluminium)
side = fillet([(-.046, .074), (.176, .074), (.176, .1115), (.169, .1157), (-.031, .1157), (-.046, .1075)], [0, 0, .003, .004, .006, .002])
up = g.prism('upper', side, .03, 'anodized', bevel=.0008)
sect = rrect(.0215, .068, .12, rt=.0095, rb=.0006, n=5)
g.intersect(up, g.loft('upper_x', [(-.06, sect), (.19, sect)], 'anodized'))
g.cut(up, g.box('cut', (-.0225, .0935, .053), (.0042, .0082, .0235), 'anodized'))      # ejection port (right)
g.cut(up, g.box('cut', (-.0225, .1003, .131), (.0032, .0026, .041), 'anodized'))       # charging-handle slot (right)
g.cyl('port_hinge', (-.0213, .0838, .026), (-.0213, .0838, .081), .0011, 'steel', segs=8)
# scope mount base on the receiver top (the T-scope clamps here; its plate bottom is at y .119)
g.prism('scope_base', fillet([(.03, .1150), (.122, .1150), (.122, .1172), (.118, .1192), (.034, .1192), (.03, .1172)], .001), .0095, 'anodized', bevel=.0004)
for z in (.045, .107):
    g.screw('scope_base_screw', (0, .1192, z), (0, 1, 0), .0022, 'steel', h=.0004)
# rear sight: base, protective ears, peep aperture on a stem, windage drum
g.prism('rs_base', fillet([(-.036, .1135), (.024, .1135), (.019, .1225), (-.031, .1225)], .002), .0125, 'anodized', bevel=.0006)
for s in (1, -1):
    g.prism('rs_ear', fillet([(-.027, .12), (.013, .12), (.007, .1515), (-.019, .1515)], [0, 0, .004, .003]), .0013, 'anodized', x=s * .0106, bevel=.0004)
g.lathe('rs_aperture', [(-.0011, .0013), (-.0011, .0049), (.0011, .0049), (.0011, .0013)], 'parker', segs=20, c=(0, .143), closed=True, bevel=.0002)
g.box('rs_stem', (0, .1312, 0), (.0034, .0076, .0011), 'parker', bevel=.0002)
g.cyl('rs_drum', (-.0092, .1265, -.0145), (.0092, .1265, -.0145), .0058, 'grip', segs=24, bevel=.0004)
g.cyl('rs_drum_hub', (-.0099, .1265, -.0145), (.0099, .1265, -.0145), .0025, 'parker', segs=12)

# ======================================================================= lower receiver + magwell + guard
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

# selector lever (left) — rotates about +X through its axle
g.pivot('selector', (.0235, .061, .008))
g.cyl('sel_axle', (.0225, .061, .008), (.0262, .061, .008), .0042, 'parker', segs=16, node='selector')
g.prism('sel_lever', fillet([(.004, .0645), (.012, .0646), (.031, .0688), (.0325, .0645), (.012, .0574), (.004, .0575)], [.002, 0, .002, .002, 0, .002]),
        0, 'parker', xs=(.0255, .0282), node='selector', bevel=.0004)
# trigger — rotates about +X through its pin
g.pivot('trigger', (0, .04, .036))
g.prism('trigger', fillet([(.0322, .037), (.0405, .037), (.0412, .026), (.0392, .0145), (.0355, .0065), (.0312, .0028), (.0292, .0048), (.0328, .0128),
                           (.0348, .0222), (.0342, .031)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0027, 'steel', node='trigger', bevel=.0004)
g.cyl('trigger_pin', (-.0236, .04, .036), (.0236, .04, .036), .0018, 'steel', segs=10)

# ======================================================================= pistol grip (A2 style, stippled polymer)
def grip_sec(y):
    zc = -.005 + .32 * y
    hw = .0142 - .0018 * max(0, (y - .015) / .02) - .0022 * max(0, (-.06 - y) / .02)
    df = .0238 + .0036 * math.exp(-((y + .03) / .009) ** 2) - .0014 * math.exp(-((y + .012) / .006) ** 2)
    db = .0232 - .004 * max(0, (y - .012) / .022) + .0012 * math.exp(-((y + .055) / .012) ** 2)
    pts = []
    for k in range(24):
        a = 2 * PI * k / 24
        c, s = math.cos(a), math.sin(a)
        p = .62
        x = hw * math.copysign(abs(c) ** p, c)
        z = zc + (df if s > 0 else db) * math.copysign(abs(s) ** p, s)
        pts.append((x, z))
    return pts
ys = [.036, .028, .018, .008, -.002, -.012, -.022, -.032, -.042, -.052, -.062, -.07, -.0755, -.0785]
rows = []
for y in ys:
    sec = grip_sec(y)
    if y < -.074:   # rounded bottom: shrink the last sections
        k = .82 if y > -.077 else .55
        zc = -.005 + .32 * y
        sec = [(x * k, zc + (z - zc) * (k + .12)) for x, z in sec]
    rows.append((y, sec))
g.vloft('grip', rows, 'grip', bevel=0)

# ======================================================================= magazine (STANAG, curved) — mag
g.pivot('mag', (0, .035, .105))
def mz(q): return .105 + .03 * q + .012 * q * q
def my(q): return .035 - .135 * q
F = [(mz(i / 12) + .033, my(i / 12)) for i in range(13)]
B = [(mz(i / 12) - .033, my(i / 12)) for i in range(13)]
g.prism('mag', fillet(F + list(reversed(B)), .0015, 2), .0114, 'mag', node='mag', bevel=.0006)
for (o0, o1) in ((-.024, -.014), (.004, .016)):      # pressed stiffening ribs on both sides
    P0 = [(mz(i / 10) + o0, my(i / 10)) for i in range(1, 10)]
    P1 = [(mz(i / 10) + o1, my(i / 10)) for i in range(1, 10)]
    rib = fillet(P0 + list(reversed(P1)), .002, 1)
    g.prism('mag_rib', rib, 0, 'mag', xs=(.0108, .0122), node='mag', bevel=0)
    g.prism('mag_rib', rib, 0, 'mag', xs=(-.0122, -.0108), node='mag', bevel=0)
zb = mz(1.0)
fp = fillet([(zb - .0365, -.0985), (zb + .0385, -.0985), (zb + .0385, -.1062), (zb - .0365, -.1062)], [.001, .002, .002, .001])
g.prism('mag_floor', fp, .0134, 'mag', node='mag', bevel=.0006)

# ======================================================================= charging handle + visible bolt carrier — bolt
g.pivot('bolt', (-.0215, .1003, .12))
g.box('ch_stem', (-.0262, .1003, .12), (.0058, .0022, .0036), 'steel', node='bolt', bevel=.0004)
g.cyl('ch_knob', (-.0305, .1003, .12), (-.0447, .1003, .12), .0054, 'grip', segs=20, node='bolt', bevel=.0008, bsegs=3)
g.box('bolt_face', (-.0182, .0935, .053), (.0012, .0074, .022), 'steel', node='bolt', bevel=.0003)
g.cyl('bolt_lug', (-.0195, .0935, .045), (-.0195, .0935, .062), .0022, 'steel', segs=10, node='bolt')

# ======================================================================= folding stock (solid polymer, folds right) — stock
HP = (-.0245, .075, -.048)            # hinge axis (vertical) on the right side
g.pivot('stock', HP)
for (y0, y1, node) in ((.051, .066, 'body'), (.068, .086, 'stock'), (.088, .101, 'body')):
    g.cyl('hinge_knuckle', (HP[0], y0, HP[2]), (HP[0], y1, HP[2]), .0056, 'parker', segs=18, node=node, bevel=.0005)
g.cyl('hinge_pin', (HP[0], .1005, HP[2]), (HP[0], .1035, HP[2]), .0032, 'steel', segs=14)
g.box('hinge_plate', (-.0213, .076, -.0465), (.0012, .022, .0055), 'parker', bevel=.0004)
stock_prof = fillet([(-.0475, .1045), (-.27, .1088), (-.2895, .1118), (-.2895, -.0118), (-.24, -.0002), (-.18, .0158), (-.12, .0302), (-.07, .0382), (-.0475, .0418)],
                    [.003, .02, .008, .008, .03, .03, .03, .02, .003], 3)
def st_taper(z, y): return 1.0 + min(1, max(0, (-z - .05) / .24)) * .12
stk = g.prism('stock', stock_prof, .019, 'polymer', node='stock', bevel=.0018, segs=2, taper=st_taper)
pocket = fillet([(-.088, .0965), (-.252, .0995), (-.252, .0125), (-.2, .0228), (-.13, .0362), (-.088, .0418)], [.006, .006, .006, .02, .02, .006], 3)
g.cut(stk, g.prism('cut', pocket, 0, 'polymer', xs=(.0183, .05)))
g.cut(stk, g.prism('cut', pocket, 0, 'polymer', xs=(-.05, -.0183)))
pad = g.prism('buttpad', fillet([(-.2885, .1135), (-.3028, .1135), (-.3028, -.0135), (-.2885, -.0135)], [0, .006, .006, 0]), .0218, 'rubber',
              node='stock', bevel=.0012, segs=2)
for i in range(5):
    yy = .012 + i * .02
    g.cut(pad, g.box('cut', (0, yy, -.3032), (.03, .0008, .0014), 'rubber'))
g.screw('pad_screw', (0, .095, -.3029), (0, 0, -1), .0024, 'steel', node='stock')
g.screw('pad_screw2', (0, .006, -.3029), (0, 0, -1), .0024, 'steel', node='stock')
g.ring('swivel_r', (0, -.0045, -.255), 'x', .0072, .0013, 'parker', node='stock')
g.box('swivel_r_base', (0, .0045, -.255), (.004, .003, .006), 'parker', node='stock', bevel=.0004)
g.box('stock_latch', (.0205, .08, -.062), (.0022, .008, .006), 'parker', node='stock', bevel=.0005)
g.box('rx_buffer_plate', (0, .0755, -.0468), (.0236, .03, .0012), 'parker', bevel=.0004)

# ======================================================================= anchors (same as G.gunModels.k2.pt)
g.anchor('mz', (0, .075, .66))
g.anchor('h2', (0, -.005, .27))
g.anchor('eye_rear', (0, .143, 0))
g.anchor('eye_front', (0, .143, .5))
g.anchor('mount', (0, .175, .07))
g.anchor('gl', (0, .118, .06))
g.anchor('butt', (0, .05, -.3))

g.finish()
K.run(g, lod=dict(target=1800))      # k2_lod1: one static mesh in the rest pose for NPCs / props beyond the detail range (arms.md §8.1)
