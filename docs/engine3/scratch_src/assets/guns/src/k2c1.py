# k2c1.py — Daewoo K2C1 (ROK Army upgrade of the K2): quad Picatinny handguard with polymer covers, vertical foregrip,
# flat-top upper with flip-up rear sight, folding hinge + buffer tube + adjustable skeleton stock.
# Game frame (bone 17): origin = right-fist centre on the grip, +Z muzzle, +Y up, +X = gun's left. Metres.
# Reference: arms.md §2.5 / mod_guns.js R.k2c1 — muzzle .685, gas tube from .4, quad rail z .22..4 (half-size .029),
# side covers .25..37, foregrip at z .265 (y .047 -> -.056, r .015), top rail z -.03..2 at y .116, hinge z -.067..-.049,
# buffer tube z -.06..-.165 r .0145 (y .07), skeleton stock to z -.276, rubber pad to -.298 (13 cm), sight line y .145.
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_hs import Gun, fillet, rrect, PI
from lib_pbr import finalize
import lib_k2fam as K

g = Gun('k2c1', res=int(os.environ.get('RES', '1024')))
Y = .075
EYE = .145

K.front(g, Y=Y, mz=.685, g0=.4, post_top=EYE)
K.upper(g, top=.110, z1=.2)
K.lower(g)
K.grip(g)
K.mag(g)
K.charging(g, x1=-.0345)

# ======================================================================= flat-top: receiver rail + flip-up rear sight
K.pic_rail(g, -.03, .2, .110 - Y, 0)
g.prism('rs_base', fillet([(.006, .1148), (.036, .1148), (.034, .1225), (.008, .1225)], .0012), .0095, 'anodized', bevel=.0005)
for s in (1, -1):
    g.prism('rs_wing', fillet([(.01, .121), (.032, .121), (.029, .1505), (.014, .1505)], [0, 0, .003, .003]), .0012, 'anodized', x=s * .0082, bevel=.0003)
g.lathe('rs_aperture', [(.0195, .0012), (.0195, .0045), (.0215, .0045), (.0215, .0012)], 'parker', segs=20, c=(0, EYE), closed=True, bevel=0)
g.box('rs_stem', (0, .1322, .0205), (.003, .0088, .001), 'parker', bevel=.0002)
g.cyl('rs_knob', (-.0095, .1255, .0205), (-.0135, .1255, .0205), .0042, 'grip', segs=16, bevel=.0004)

# ======================================================================= quad rail handguard + covers + foregrip
QZ0, QZ1, QH = .22, .4, .0235
oct_ = fillet([(-QH, Y - QH), (QH, Y - QH), (QH, Y + QH), (-QH, Y + QH)], .006, 2)
qb = g.loft('quad_body', [(QZ0, oct_), (QZ1, oct_)], 'anodized', bevel=.0007, segs=1)
g.cut_many(qb, [g.box('cut', (s * QH, Y + dy, z), (.003, .0042, .009), 'anodized', rz=45 if dy > 0 else -45)
                for z in (.236, .384) for s in (1, -1) for dy in (.0165, -.0165)])                   # corner vents
for ang in (0, 180):
    K.pic_rail(g, QZ0 + .002, QZ1 - .002, QH, ang, Y=Y)
for ang in (90, -90):      # side rails: only the ends show, the middle sits inside the polymer covers
    K.pic_rail(g, QZ0 + .002, .252, QH, ang, Y=Y)
    K.pic_rail(g, .368, QZ1 - .002, QH, ang, Y=Y)
g.lathe('quad_cap', [(QZ1, .021), (QZ1 + .001, .024), (QZ1 + .008, .024), (QZ1 + .011, .0175), (QZ1 + .011, 0)], 'anodized', segs=28, c=(0, Y), bevel=.0005)
g.lathe('barrel_nut', [(.2, .0175), (.201, .0205), (.22, .0205), (.22, .0175)], 'anodized', segs=24, c=(0, Y), bevel=.0004)
for s in (1, -1):          # polymer rail covers on both sides (ribbed)
    cv = g.prism('rail_cover', fillet([(.25, Y - .017), (.37, Y - .017), (.37, Y + .017), (.25, Y + .017)], .004), 0, 'polymer',
                 xs=(QH + .0015, .033) if s > 0 else (-.033, -(QH + .0015)), bevel=.0007, segs=1)
    g.cut_many(cv, [g.box('cut', (s * .033, Y + dy, .31), (.0014, .0011, .052), 'polymer') for dy in (-.0095, -.0032, .0032, .0095)])
# vertical foregrip on the bottom rail (rubberised), clamp block
def circ(r, n=20, z=.265):
    return [(math.cos(2 * PI * k / n) * r, z + math.sin(2 * PI * k / n) * r) for k in range(n)]
fg_rows = [(Y - QH - .0048, circ(.0132)), (Y - QH - .0075, circ(.0148)), (.012, circ(.0148)), (.0, circ(.0142)), (-.012, circ(.0148)),
           (-.028, circ(.0151)), (-.046, circ(.0152)), (-.052, circ(.0145)), (-.0558, circ(.0118)), (-.0562, circ(.008))]
fg = g.vloft('foregrip', fg_rows, 'grip', bevel=0)
g.box('fg_clamp', (0, Y - QH - .0068, .265), (.0128, .0032, .019), 'anodized', bevel=.0006)
g.screw('fg_screw', (-.0128, Y - QH - .0068, .265), (-1, 0, 0), .0024, 'steel')

# ======================================================================= hinge + buffer tube + skeleton stock — part_stock (folds right)
HP = (-.0245, .075, -.058)
g.pivot('part_stock', HP)
g.prism('hinge_block', fillet([(-.0475, .052), (-.0465, .052), (-.0465, .1), (-.0475, .1)], 0), .0235, 'parker', bevel=.0006)
for (y0, y1, node) in ((.051, .066, 'body'), (.068, .086, 'part_stock'), (.088, .101, 'body')):
    g.cyl('hinge_knuckle', (HP[0], y0, HP[2]), (HP[0], y1, HP[2]), .0056, 'parker', segs=18, node=node, bevel=.0005)
g.cyl('hinge_pin', (HP[0], .1005, HP[2]), (HP[0], .1035, HP[2]), .0032, 'steel', segs=14)
g.prism('hinge_rear', fillet([(-.067, .053), (-.049, .053), (-.049, .1), (-.067, .1)], .003), .0235, 'parker', node='part_stock', bevel=.0007)
g.lathe('castle_nut', [(-.075, .0162), (-.0745, .0178), (-.0665, .0178), (-.066, .0162)], 'parker', segs=24, c=(0, .07), bevel=.0004)
g.lathe('buffer_tube', [(-.06, .0145), (-.162, .0145), (-.165, .0132), (-.165, 0)], 'anodized', segs=28, c=(0, .07), bevel=.0005)
outer = fillet([(-.145, .093), (-.272, .0955), (-.272, -.0275), (-.255, -.0305), (-.15, .0215), (-.145, .03)], [.004, .006, .004, .01, .006, .004], 4)
stk = g.prism('stock', outer, .0175, 'polymer', node='part_stock', bevel=.0014, segs=2, taper=lambda z, y: 1.0 + min(1, max(0, (-z - .15) / .12)) * .08)
g.cut(stk, g.prism('cut', fillet([(-.207, .0665), (-.254, .0665), (-.254, -.0055), (-.207, .0142)], .006, 4), 0, 'polymer', xs=(-.05, .05)))
g.cut(stk, g.prism('cut', fillet([(-.166, .051), (-.197, .051), (-.197, .0065), (-.166, .0215)], .005, 4), 0, 'polymer', xs=(-.05, .05)))   # front window
g.cut(stk, g.cyl('cut', (0, .07, -.14), (0, .07, -.2), .0149, 'polymer', segs=24))         # tube channel
g.cut_many(stk, [g.box('cut', (s * .0182, .0815, -.21), (.0012, .006, .044), 'polymer') for s in (1, -1)])   # cheek-bar flutes
g.box('adj_lever', (0, .0505, -.172), (.0045, .0052, .016), 'parker', node='part_stock', bevel=.0005)
g.ring('sling_r', (-.0186, .0, -.262), 'x', .0065, .0013, 'parker', node='part_stock')
pad = g.prism('buttpad', fillet([(-.2715, .0905), (-.298, .0905), (-.298, -.0415), (-.2715, -.0415)], [0, .006, .006, 0]), .0205, 'rubber',
              node='part_stock', bevel=.0012, segs=1)
g.cut_many(pad, [g.box('cut', (0, -.025 + i * .02, -.2983), (.03, .0008, .0014), 'rubber') for i in range(6)])

# ======================================================================= anchors (same as G.gunModels.k2c1.pt)
g.anchor('mz', (0, .075, .685))
g.anchor('h2', (0, -.005, .265))
g.anchor('eye_rear', (0, EYE, 0))
g.anchor('eye_front', (0, EYE, .5))
g.anchor('mount', (0, .175, .07))
g.anchor('gl', (0, .12, .06))
g.anchor('butt', (0, .024, -.29))

g.finish_geometry()
finalize(g, preview_view='right34',
         notes='K2C1: stock (hinge + buffer tube + skeleton stock + pad) folds RIGHT about +Y through part_stock; part_charging_handle '
               '(with the visible bolt carrier) slides -Z; part_trigger/part_selector rotate about X; part_mag drops -Y. Flat-top rail '
               'z -.03..2 (T-scope: root at anchor_mount). Front post and flip-up aperture on the sight line y .145.')
