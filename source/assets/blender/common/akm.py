# akm.py — AKM 7.62x39 (G.gunModels.akm; NPC alias 'ak'): viewmodel grade, 2k maps (DESIGN §3.3 "common/akm"; P04b raised 1k -> 2k).
# games: tkw skw
# budget: 32000 0.8
# maps: 2k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.akm.pt (source/mod_guns.js "R.akm = D(", checked by check.js through akm.anchors.json).
# Sight line y .118 runs over the rear-sight notch (z .204) and the front post tip (z .548); pt_eye_rear keeps pt.eye z 0.
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt      bolt-carrier handle, slides -Z ~.11
#   mag       curved magazine: rock about +X through its front lug (rear down ~0.35 rad), then drop
#   selector  safety lever, rotates about +X: 0 = safe (covers the slot), ~ +0.3 rad = 련 (auto), ~ +0.55 rad = 단 (semi) · trigger  rotates about +X
#   charging_handle  carrier handle, nested under bolt (welded to the carrier: no own motion)
#   mag_release  catch paddle ahead of the guard, about +X through its pin, pressed (paddle forward) ~ -0.25 rad
# Real AKM controls (QUALITY §7): bolt carrier + handle, selector/safety lever, mag catch paddle, trigger. NO bolt hold-open (no bolt_catch),
# no forward assist; the stamped receiver cover is removable, not hinged (no dust_cover node) — the selector lever closes the handle slot.
# Ported from the scratch asset pass ($S/assets/guns/src/ak.py) onto lib/skw3.py.
# Real AKM: 880 mm overall (here muzzle .61 -> plate -.292 = 902 mm incl. brake), barrel 415 mm, 3.1 kg, 30-rd steel magazine.
# P04b realism pass (RZ layer from k2.py): black-enamel stamped receiver, blued steel, laminated wood with worn shellac,
# bakelite grip, Korean-style stamped selector marks 련/단 + serials, rear-sight range scale, bolt carrier in a real port,
# carbon at brake / gas block / port, handled polish. Nodes, pivots and empties unchanged.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skw3 as K
import k2 as RZ
from skw3 import fillet, bez, arc, rrect, resample, PI

g = K.Kit('akm', detail=1.0)
g.define('blued', 'blued', c=(.05, .051, .055), r=.42, m=1.0, wc=(.46, .46, .47), wr=.25, wm=1.0, wa=.55, g=.6, mb=.08, kind='brushed', oil=.55)
g.define('paint_blk', 'paint_blk', c=(.026, .026, .027), r=.5, m=0.0, wc=(.38, .38, .39), wr=.28, wm=1.0, wa=.55, g=.65, mb=.1, kind='blast', pc=(.06, .062, .06), pr=.55)
g.define('wood', 'wood', c=(.07, .026, .012), r=.36, m=0.0, wc=(.15, .075, .04), wr=.62, wm=0.0, wa=.6, g=.75, mb=.2, kind='wood', pp=.45, sc=.9, dust=.35)
g.define('plum', 'plum', c=(.085, .028, .02), r=.42, m=0.0, wc=(.15, .065, .045), wr=.35, wm=0.0, wa=.5, g=.7, kind='ribsz', pp=.6)
g.define('mag', 'mag', c=(.04, .04, .039), r=.55, m=0.0, wc=(.42, .42, .43), wr=.3, wm=1.0, wa=.6, pc=(.08, .078, .072), pr=.5, kind='blast')
g.define('steel', 'steel', c=(.17, .17, .175), r=.36, m=1.0, wc=(.55, .55, .56), wr=.25, wm=1.0, wa=.6, g=.55, kind='brushed', oil=.6)
Y = .07

# ======================================================================= barrel, slant brake, front sight, gas block
g.lathe('barrel', [(.2, .0105), (.262, .0105), (.264, .0096), (.44, .0094), (.535, .009), (.566, .0086), (.566, 0)], 'blued', segs=24, c=(0, Y))
br = g.lathe('brake', [(.564, .0098), (.5655, .011), (.61, .011), (.61, .0062), (.595, .006), (.595, 0)], 'blued', segs=28, c=(0, Y), bevel=.0004)
g.cut(br, g.prism('cut', [(.5835, .095), (.63, .095), (.63, .0582), (.6115, .0582)], 0, 'blued', xs=(-.03, .03)))      # slant: lower lip longer
g.cut(br, g.cyl('cut', (0, Y + .006, .574), (0, Y + .02, .574), .0026, 'blued', segs=12))                               # top vent
g.lathe('fs_collar', [(.535, .0122), (.5355, .0132), (.5595, .0132), (.56, .0122)], 'blued', segs=28, c=(0, Y))
g.prism('fs_tower', fillet([(.5365, .07), (.5592, .07), (.5592, .094), (.5535, .1002), (.5422, .1002), (.5365, .094)], [0, 0, .002, .002, .002, .002]), .0088, 'blued', bevel=.0005)
for s in (1, -1):
    g.prism('fs_ear', fillet([(.5395, .094), (.5562, .094), (.5555, .1205), (.5495, .1218), (.5462, .1218), (.5402, .1205)], [0, 0, .0012, .001, .001, .0012]),
            .0014, 'blued', x=s * .0082, bevel=.0003)
g.cyl('fs_post', (0, .099, .5478), (0, .118, .5478), .00115, 'blued', segs=10, bevel=.0001)
g.cyl('fs_post_base', (0, .0985, .5478), (0, .1025, .5478), .0032, 'blued', segs=14)
g.box('bayonet_lug', (0, .0566, .5455), (.004, .0042, .013), 'blued', bevel=.0004)
# gas block with the 45-degree port and the left sling loop
g.lathe('gb_collar', [(.44, .0118), (.4405, .0128), (.4645, .0128), (.465, .0118)], 'blued', segs=28, c=(0, Y))
g.prism('gas_block', fillet([(.4405, .066), (.4648, .066), (.4648, .1035), (.452, .1045), (.4405, .0935)], [.001, .001, .003, .003, .002]), .0108, 'blued', bevel=.0006)
g.ring('sling_f', (.0128, .084, .452), 'x', .0062, .0013, 'blued')
g.lathe('gas_tube', [(.262, .0092), (.39, .0092), (.39, .0096), (.448, .0096)], 'blued', segs=20, c=(0, .094))
for z in (.405, .418, .431):
    for s in (1, -1):
        g.cyl('vent', (s * .0088, .094, z), (s * .0097, .094, z), .0016, 'blackened', segs=8, bevel=0)
# cleaning rod under the barrel
g.cyl('clean_rod', (0, .0525, .232), (0, .0525, .54), .0029, 'blued', segs=10)
g.cyl('clean_rod_head', (0, .0525, .528), (0, .0525, .542), .0037, 'blued', segs=12)

# ======================================================================= wood: upper + lower handguard, retainer bands
g.lathe('upper_wood', [(.262, .0128), (.2665, .0172), (.27, .0178), (.382, .0176), (.386, .0168), (.39, .0124)], 'wood', segs=28, c=(0, .0965), sx=1.1, bevel=.0008)
def lw_rows():
    rows = []
    for z, hw in ((.206, .0205), (.212, .0232), (.235, .0242), (.268, .026), (.31, .026), (.343, .0244), (.362, .0232), (.369, .0205)):
        rows.append((z, rrect(hw, .0368, .0832, rt=.006, rb=.009, n=4)))
    return rows
g.loft('lower_wood', lw_rows(), 'wood', bevel=.0006)
g.loft('lower_band', [(z, rrect(.0238, .0352, .0848, rt=.006, rb=.009, n=4)) for z in (.364, .375)], 'blued', bevel=.0005)
g.lathe('rear_ring', [(.198, .0272), (.1985, .0285), (.2055, .0285), (.206, .0272)], 'blued', segs=32, c=(0, .067), bevel=.0004)

# ======================================================================= rear sight (block + leaf + notch)
g.prism('rs_block', fillet([(.198, .08), (.262, .08), (.262, .1035), (.245, .1065), (.21, .1065), (.198, .1035)], [0, 0, .002, .004, .002, .002]), .0108, 'blued', bevel=.0005)
g.prism('rs_leaf', fillet([(.2015, .1063), (.249, .1063), (.249, .1098), (.205, .1098)], .0008), .0058, 'blued', bevel=.0003)
nb = g.prism('rs_notch', fillet([(.2012, .106), (.2072, .106), (.2072, .1212), (.2012, .1212)], .0006), .0058, 'blued', bevel=.0003)
g.cut(nb, g.box('cut', (0, .1212, .204), (.0011, .0032, .006), 'blued'))
g.box('rs_slider', (0, .1105, .228), (.0068, .0028, .0042), 'blued', bevel=.0004)
g.box('rs_gastube_lever', (-.0118, .095, .252), (.0018, .0055, .006), 'blued', bevel=.0004)

# ======================================================================= stamped receiver + dust cover
rx = g.prism('receiver', fillet([(-.0305, .0355), (.198, .0355), (.198, .0935), (-.0305, .0935)], [.002, .001, .001, .002]), .0205, 'paint_blk', bevel=.0007)
g.cut(rx, g.box('cut', (-.0172, .0868, .1), (.0068, .0062, .0285), 'paint_blk'))    # ejection port (right), 8 mm deep pocket - own boolean, it overlaps the slot
cuts = []
for s in (1, -1):
    cuts.append(g.box('cut', (s * .0213, .0665, .168), (.0016, .0072, .0172), 'paint_blk'))  # magwell dimples (both sides)
cuts.append(g.box('cut', (-.0216, .0905, .12), (.0022, .003, .07), 'paint_blk'))           # carrier-handle slot (right)
g.cut_many(rx, cuts)
g.box('carrier_rail', (0, .0368, .17), (.0128, .0018, .03), 'blackened', bevel=0)          # dark magwell mouth
for (z, y) in ((.178, .046), (.19, .046), (.184, .057), (.19, .081), (-.018, .046), (-.006, .046), (-.012, .082)):  # trunnion rivets
    for s in (1, -1):
        g.screw('rivet', (s * .0205, y, z), (s, 0, 0), .0021, 'steel', slot=False, h=.0006)
for z in (.032, .058):             # trigger / hammer pins with the shepherd's-crook ends (left)
    for s in (1, -1):
        g.screw('fcg_pin', (s * .0205, .052, z), (s, 0, 0), .0024, 'steel', slot=False, h=.0005)
g.tube('crook', [(.0212, .052, .032), (.0214, .049, .045), (.0212, .052, .058)], .0007, 'steel')
# dust cover: half-round top with transverse ribs, recoil-spring button at the back
def dc_sec(r):
    pts = [(-.0196, .0905)] + [(math.cos(a) * r * -1, .094 + math.sin(a) * r * .95) for a in [PI * k / 14 for k in range(15)]] + [(.0196, .0905)]
    return [(x, y) for x, y in pts]
rows = []
zs = [-.031, -.028, .03, .034, .036, .04, .042, .046, .048, .052, .054, .058, .06, .064, .066, .07, .195, .198]
rad = [.0185, .0196, .0196, .0196, .0204, .0204, .0196, .0196, .0204, .0204, .0196, .0196, .0204, .0204, .0196, .0196, .0196, .0186]
for z, r in zip(zs, rad):
    rows.append((z, dc_sec(r)))
g.loft('dust_cover', rows, 'paint_blk', bevel=.0004, segs=1)
g.cyl('dc_button', (0, .094, -.031), (0, .094, -.0345), .0042, 'steel', segs=14)
g.box('rear_tang', (0, .066, -.034), (.0182, .028, .0045), 'paint_blk', bevel=.0006)

# ======================================================================= selector (right) — part_selector
g.pivot('selector', (-.0215, .087, .05))
g.prism('selector', fillet([(.045, .0815), (.104, .0845), (.109, .0745), (.127, .0745), (.128, .0855), (.142, .0865), (.1435, .0928), (.138, .0958), (.05, .0918), (.043, .0878)],
                           [.003, .002, .002, .002, .002, .002, .002, .003, .002, .003]), 0, 'paint_blk', xs=(-.0241, -.0213), node='selector', bevel=.0004)
g.cyl('sel_axle', (-.0212, .087, .05), (-.0245, .087, .05), .0034, 'steel', segs=14, node='selector')

# ======================================================================= bolt carrier handle — bolt
g.pivot('bolt', (-.0212, .0905, .148))
g.cyl('carrier', (-.0062, .0868, .06), (-.0062, .0868, .118), .0086, 'steel', segs=28, node='bolt', bevel=.0005)      # bolt carrier seen in the port
g.cyl('bolt_head', (-.0062, .0868, .118), (-.0062, .0868, .131), .0058, 'steel', segs=24, node='bolt', bevel=.0004)
g.box('extractor', (-.0118, .0868, .123), (.0009, .0022, .0068), 'steel', node='bolt', bevel=.0002)
g.box('carrier_side', (-.0182, .0905, .132), (.0012, .0034, .016), 'steel', node='bolt', bevel=.0003)
# carrier handle: welded to the carrier on the real AKM (reciprocates) — charging_handle is nested under bolt, no own motion
g.pivot('charging_handle', (-.0232, .0905, .148))
g.nest('charging_handle', 'bolt')
g.box('ch_stem', (-.0232, .0905, .148), (.003, .0034, .0042), 'steel', node='charging_handle', bevel=.0004)
g.cyl('ch_knob', (-.0255, .0912, .148), (-.0281, .0915, .1475), .0058, 'steel', segs=20, node='charging_handle', bevel=.0007, bsegs=3, r1=.0052)

# ======================================================================= trigger guard, trigger, mag catch
outer = [(.0735, .036), (.0762, .0035), (.0712, -.0048), (.0622, -.0072), (.0125, -.0072), (.0015, -.0022)]
inner = [(.0055, .0032), (.0135, -.0032), (.0605, -.0032), (.0668, -.0014), (.0712, .0038), (.0688, .036)]
g.prism('trigger_guard', fillet(outer + inner, [.001, .004, .004, .003, .006, .002, .002, .005, .002, .003, .003, .001]), .0052, 'paint_blk', bevel=.0006)
g.prism('tg_ext', fillet([(.0735, .036), (.1, .036), (.1, .0318), (.076, .0318)], [.001, .001, .001, .001]), .0052, 'paint_blk', bevel=.0004)   # guard front strap carrying the catch
for x in (.0058, -.0058):
    g.box('mc_ear', (x, .0322, .1), (.0011, .0036, .0042), 'paint_blk', bevel=.0003)
g.cyl('mc_pin', (-.0072, .0322, .1), (.0072, .0322, .1), .0011, 'steel', segs=10)
# magazine catch paddle (between the guard and the magazine, AK pattern) — mag_release: about +X through its pin, pressed = ~ -0.25 rad
g.pivot('mag_release', (0, .0322, .1))
mc = g.prism('mag_release', fillet([(.0975, .0352), (.1035, .0352), (.1048, .0215), (.1038, .0168), (.0992, .0158), (.0962, .0192), (.0968, .0285)], [.001, .001, .0015, .0015, .0015, .002, .001]),
             .0044, 'blued', node='mag_release', bevel=.0004)
g.cut_many(mc, [g.box('cut', (0, .0172 + i * .0016, .0966 - i * .00012), (.005, .00035, .0004), 'blued') for i in range(5)])   # grooved finger face
g.pivot('trigger', (0, .0365, .045))
g.prism('trigger', fillet([(.0412, .037), (.0492, .037), (.0502, .0262), (.0478, .0142), (.0438, .0058), (.0402, .0042), (.0382, .0068), (.0425, .0142),
                           (.0445, .0252), (.0436, .033)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0028, 'steel', node='trigger', bevel=.0004)

# ======================================================================= plum bakelite grip (18 deg, vertical grooves)
def zc(y): return -.008 + .3 * y
def gsec(y, hw, df, db, n=22, p=.6):
    out = []
    for k in range(n):
        a = 2 * PI * k / n
        c, s = math.cos(a), math.sin(a)
        out.append((hw * math.copysign(abs(c) ** p, c), zc(y) + (df if s > 0 else db) * math.copysign(abs(s) ** p, s)))
    return out
rows = []
for y in (.036, .028, .016, .004, -.008, -.02, -.032, -.044, -.056, -.064, -.0695, -.0728):
    hw = .0138 + .0008 * max(0, (-y - .02) / .04) - (.003 if y < -.069 else 0)
    df = .0205 + .002 * max(0, (-y) / .07)
    db = .0215 + .0025 * max(0, (-y) / .07)
    k = .78 if y < -.07 else 1
    rows.append((y, gsec(y, hw * k, df * k, db * k)))
g.vloft('grip', rows, 'plum', bevel=.0004)
g.cyl('grip_screw', (0, -.0732, zc(-.072)), (0, -.0742, zc(-.072)), .0035, 'steel', segs=14)

# ======================================================================= curved magazine — part_mag (rocks about +X at its front lug)
g.pivot('mag', (0, .035, .178))
def m(q):
    a = q * .8
    return .14 + .085 * (1 - math.cos(a)) / .303, .035 - .175 * math.sin(a) / .717, .0325 + .004 * q
F = [(m(i / 16)[0] + m(i / 16)[2], m(i / 16)[1]) for i in range(17)]
B = [(m(i / 16)[0] - m(i / 16)[2], m(i / 16)[1]) for i in range(17)]
g.prism('mag', fillet(F + list(reversed(B)), .0018, 2), .0132, 'mag', node='mag', bevel=.0006)
for (o0, o1) in ((-.022, -.012), (.0, .009), (.018, .0255)):          # stamped stiffening ribs (3 per side)
    P0 = [(m(i / 12)[0] + o0, m(i / 12)[1]) for i in range(1, 12)]
    P1 = [(m(i / 12)[0] + o1, m(i / 12)[1]) for i in range(1, 12)]
    rib = fillet(P0 + list(reversed(P1)), .002, 1)
    for s in (1, -1):
        g.prism('mag_rib', rib, 0, 'mag', xs=(.0126, .0141) if s > 0 else (-.0141, -.0126), node='mag', bevel=0)
zb, yb, hb = m(1.0)
fpp = fillet([(zb - hb - .003, yb + .003), (zb + hb + .004, yb + .003), (zb + hb + .004, yb - .0045), (zb - hb - .003, yb - .0045)], [.001, .002, .002, .001])
g.prism('mag_floor', fpp, .0148, 'mag', node='mag', bevel=.0006)
g.box('mag_front_lug', (0, .039, .1745), (.004, .004, .0035), 'mag', node='mag', bevel=.0003)
g.box('mag_rear_lug', (0, .036, .108), (.0065, .006, .0022), 'mag', node='mag', bevel=.0003)

# ======================================================================= fixed wooden stock + steel butt plate
sp = fillet([(-.029, .0952), (-.08, .0862), (-.2805, .0832), (-.2848, .0832), (-.2848, -.0172), (-.24, -.0062), (-.08, .0302), (-.029, .0368)],
            [.003, .03, .004, .002, .002, .05, .03, .003], 5)
def st_taper(z, y): return 1.0 + min(1, max(0, (-z - .03) / .25)) * .05
stk = g.prism('stock', sp, .0198, 'wood', bevel=.0018, segs=2, taper=st_taper)
bp = g.prism('butt_plate', fillet([(-.2842, .0852), (-.2922, .0852), (-.2922, -.0192), (-.2842, -.0192)], [0, .003, .003, 0]), .0216, 'blued', bevel=.0008)
g.cut(bp, g.box('cut', (0, .035, -.2925), (.012, .02, .0006), 'blued'))      # trap-door outline
for yy in (.075, -.008):
    g.screw('bp_screw', (0, yy, -.2922), (0, 0, -1), .0026, 'steel')
g.ring('sling_r', (.0215, .018, -.245), 'x', .0065, .0014, 'blued')
g.box('sling_r_base', (.0205, .022, -.245), (.0012, .006, .0085), 'blued', bevel=.0003)

# ======================================================================= anchors (same as G.gunModels.akm.pt)
g.anchor('mz', (0, .07, .61))
g.anchor('h2', (0, -.01, .3))
g.anchor('eye_rear', (0, .118, 0))
g.anchor('eye_front', (0, .118, .55))
g.anchor('mount', (0, .175, .07))
g.anchor('gl', (0, .108, .08))
g.anchor('butt', (0, .04, -.285))
# casing ejection (QUALITY §8, addition): port centre on the receiver skin, AKM throws its steel cases up-right and far
RZ.eject(g, (-.024, .0868, .1), (-.78, .6, -.05), 'case_762x39', v=6.5, spin=110)

RZ.setup(g, fp=dict(eye=(.075, .19, -.26), at=(-.005, .085, .42), fov=64.7),
         closeups=[dict(eye=(.17, .08, .08), at=(.02, .065, .08), fov=30, w=640, h=480),
                   dict(eye=(.12, .15, .70), at=(0, .085, .52), fov=34, w=640, h=480),
                   dict(eye=(-.16, .12, .14), at=(-.02, .08, .12), fov=30, w=640, h=480)])
RZ.polish((0, .02, .0), (0, -.065, -.03), .024, .85)             # grip
RZ.polish((-.027, .0912, .148), (-.027, .0912, .148), .012, 1.0) # carrier-handle knob
RZ.polish((-.0225, .088, .13), (-.0225, .088, .13), .016, 1.0)   # selector lever tip
RZ.polish((0, .045, .22), (0, .045, .35), .034, .75)             # lower handguard (support hand)
RZ.polish((0, .03, .175), (0, .03, .12), .02, .6)                # magwell
RZ.polish((0, .019, .1), (0, .019, .1), .008, .9)                # mag catch paddle
RZ.polish((0, -.09, .21), (0, -.13, .24), .025, .5)              # magazine lower body
RZ.polish((0, .085, -.1), (0, .085, -.24), .025, .45)            # stock comb (cheek)
RZ.polish((0, .02, .044), (0, .02, .044), .01, .8)               # trigger
RZ.carbon((0, .07, .56), (0, .07, .612), .02, 1.0)               # slant brake
RZ.carbon((0, .094, .40), (0, .094, .465), .014, .75)            # gas block + tube vents
RZ.carbon((-.02, .0868, .085), (-.02, .0868, .125), .017, .8)    # ejection port
RZ.decal('련', (-.0207, .0775, .136), (-1, 0, 0), (0, 1, 0), .0045, 'engrave', mats=['paint_blk'], font='ko')   # selector: auto / single
RZ.decal('단', (-.0207, .0645, .136), (-1, 0, 0), (0, 1, 0), .0045, 'engrave', mats=['paint_blk'], font='ko')
RZ.decal('68 № 14271', (.0207, .082, .006), (1, 0, 0), (0, 1, 0), .0032, 'engrave', mats=['paint_blk'], font='sans')
RZ.decal('271', (.0, .1135, .1), (0, 1, 0), (0, 0, 1), .0028, 'engrave', mats=['paint_blk'], font='sans', band=.003)
RZ.decal('П 1 2 3 4 5 6 7 8 9 10', (0, .1099, .2255), (0, 1, 0), (1, 0, 0), .0021, 'fill', (.7, .7, .66), mats=['blued'], font='sans', band=.0015)
RZ.decal('7.62', (.0142, -.03, .2), (1, 0, 0), (0, 1, 0), .004, 'engrave', mats=['mag'], font='sans', band=.003)
g.finish()
K.run(g, lod=dict(target=1800))      # akm_lod1: one static mesh in the rest pose for NPCs / props beyond the detail range (arms.md §8.1)
