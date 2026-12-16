# tscope.py — 3.5x T-scope (K2 optic) as a separate attachment glb.
# ORIGIN = the gun's anchor_mount (K2: (0, .175, .07)); place this glb's root there, no rotation.
# Matches mod_people scope(): optic axis 2 cm below the mount point (K2 gun-frame y .155), objective bell
# z .092..120, tube r .0135, eyepiece z -.138..-.105, rings at z .03 / -.058, mount down to the K2 receiver top
# (gun y .1157 -> local y -.0593).  Game frame axes: +Z muzzle, +Y up, +X gun's left.
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_hs import Gun, fillet, rrect, PI
from lib_pbr import finalize

g = Gun('tscope', res=int(os.environ.get('RES', '1024')))
A = -.02                    # optic axis height (local)
RT = -.056                  # top of the K2 scope mount base, gun y .119 (local)

# ---- optical body: objective bell, tube, power ring, ocular bell, rubber eyecup
g.lathe('body', [(.1205, .0182), (.1195, .0221), (.112, .0222), (.094, .0222), (.091, .0214), (.065, .0139), (.062, .0136),
                 (-.073, .0136), (-.076, .0142), (-.083, .0168), (-.103, .0181), (-.107, .0183)], 'scope', segs=40, c=(0, A), bevel=.0006)
g.lathe('obj_ring', [(.1206, .0186), (.1225, .0186), (.1225, .0196), (.1206, .0203)], 'scope', segs=40, c=(0, A), bevel=.0003)
g.lathe('power_ring', [(-.09, .0186), (-.0895, .0192), (-.0805, .0192), (-.08, .0186)], 'grip', segs=40, c=(0, A), bevel=.0003,
        rmod=lambda th, z: 1 + .03 * (1 if math.cos(30 * th) > 0 else 0) if -.0893 < z < -.0807 else 1)
g.lathe('eyecup', [(-.106, .0172), (-.107, .0188), (-.128, .0196), (-.137, .0205), (-.1385, .0198), (-.1385, .0158), (-.131, .0152), (-.111, .0150)],
        'rubber', segs=36, c=(0, A), bevel=.0006, cap=False, closed=True)
g.lathe('lens_obj', [(.1195, .0182), (.1175, .0)], 'lens', segs=32, c=(0, A), bevel=0)
g.lathe('lens_eye', [(-.106, .0150), (-.104, .0)], 'lens', segs=32, c=(0, A), bevel=0)
# ---- turrets: elevation on top, windage on the right, with caps and knurled skirts
g.lathe('turret_base', [(-.026, .0), (-.026, .0158), (-.002, .0158), (-.002, 0)], 'scope', segs=32, c=(0, A), bevel=.0005)
g.cyl('turret_e', (0, A + .012, -.014), (0, A + .0245, -.014), .0098, 'scope', segs=28, bevel=.0005)
g.cyl('turret_e_cap', (0, A + .0245, -.014), (0, A + .0275, -.014), .0088, 'grip', segs=28, bevel=.0004)
g.cyl('turret_w', (-.012, A, -.014), (-.0245, A, -.014), .0098, 'scope', segs=28, bevel=.0005)
g.cyl('turret_w_cap', (-.0245, A, -.014), (-.0275, A, -.014), .0088, 'grip', segs=28, bevel=.0004)
g.box('turret_e_mark', (0, A + .0277, -.014), (.0006, .0003, .006), 'paint_wht', bevel=0)
g.box('turret_w_mark', (-.0277, A, -.014), (.0003, .006, .0006), 'paint_wht', bevel=0)
# ---- rings (split caps with screws) and the rail clamp mount
for z in (.03, -.058):
    g.lathe('ring', [(z - .0085, .0136), (z - .0085, .0168), (z + .0085, .0168), (z + .0085, .0136)], 'anodized', segs=36, c=(0, A), bevel=.0005,
            cap=False, closed=True)
    g.prism('ring_leg', fillet([(z - .0085, A - .01), (z + .0085, A - .01), (z + .0085, -.042), (z - .0085, -.042)], .001), .0105, 'anodized', bevel=.0005)
    for s in (1, -1):
        g.box('ring_ear', (s * .0172, A, z), (.0022, .0028, .0085), 'anodized', bevel=.0004)
        for dz in (-.0045, .0045):
            g.screw('ring_screw', (s * .0194, A, z + dz), (s, 0, 0), .0019, 'steel')
# base plate sitting on the receiver top, clamp block on the left with two thumb nuts
base = fillet([(-.074, RT), (.048, RT), (.048, -.0455), (.04, -.041), (-.066, -.041), (-.074, -.0455)], [0, 0, .002, .003, .003, .002])
g.prism('base', base, .0128, 'anodized', bevel=.0008)
g.prism('base_clamp', fillet([(-.068, RT - .006), (.042, RT - .006), (.042, -.047), (-.068, -.047)], .002), 0, 'anodized', xs=(.0118, .0172), bevel=.0006)
for z in (-.04, .015):
    g.cyl('thumbnut', (.0172, -.052, z), (.0245, -.052, z), .0068, 'grip', segs=20, bevel=.0006)
    g.cyl('thumbnut_cap', (.0245, -.052, z), (.0262, -.052, z), .0045, 'anodized', segs=16)
for z in (-.06, .03):
    g.screw('base_screw', (0, -.041, z), (0, 1, 0), .0022, 'steel')

g.anchor('mount', (0, 0, 0))
g.anchor('eye_rear', (0, A, -.1385))
g.anchor('eye_front', (0, A, .1225))
g.finish_geometry()
finalize(g, preview_view='right34', notes='T-scope attachment: put the root at the gun anchor_mount (K2 (0,.175,.07)); optic axis local y -.02 '
         '(= K2 gun y .155, as mod_people scope()). eye_rear = eyecup rim, eye_front = objective rim.')
