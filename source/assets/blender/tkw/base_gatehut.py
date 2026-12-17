# base_gatehut.py — TKW south-gate guard hut (mod_tkwmap.js build(): bld(6,-43.5,9.5,-40.5,2.8,{wins: w [-42,1.4,1], n [7.75,1.4,1]}),
# inLamp(7.75, 2.75, -42)): 1k maps.
# games: tkw
# budget: 14000 0.4
# maps: 1k
# Local frame: origin = footprint centre on the ground (code (7.75, 0, -42)), x +-1.75, z +-1.5, h 2.8, +Z north; place at (7.75, 0, -42).
# Code kept: walls .25 centred on the lines, roof slab +.35 overhang 2.8..3.02, two lit windows 1.4 x 1.0 at sill 1.05: west wall (faces
# the gate road) at z 0 and north wall at x 0.  The code hut is solid: the door (south wall, x .55, .8 x 2.0) is a closed leaf.
# Nodes: body (static: shell, glass, interior seen through the windows: desk, chair, field telephone, log book, cot, stove, poster;
#        'STOP / 정지' sign post at the road corner).  Empties: pt_lamp [0, 2.5, 0] (code inLamp light p) · pt_guard [-2.4, 0, -.6].
# Materials: base_gatehut_mat (baked), win_lit (warm, emissive 1.2, alpha .45), lamp_tube (emissive).
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_props as A
import base_barracks as B
from base_props import K, bpy, Vector, PI, bx

HX, HZ, HH = 1.75, 1.5, 2.8


def build():
    g = K.Kit('base_gatehut')
    g.define('plaster', 'concrete', c=(.46, .43, .35), r=.9, wc=(.28, .27, .25), wa=.3, g=.75, mb=.45, st=.8, stc=(.11, .1, .085),
             hv=.12, patch=.6, patch_f=1.2, mud=.7, mh=.8, dust=.15, sun=.12, rv=.1)
    g.define('plinth', 'concrete', c=(.2, .2, .19), r=.92, wa=.3, g=.85, mb=.6, st=.5, mud=.9, mh=.5, form=.15)
    g.define('concrete', 'concrete', c=(.3, .29, .27), r=.9, wa=.35, g=.8, mb=.6, st=.6, stc=(.08, .075, .065), dust=.3, form=.3)
    g.define('roof_felt', 'rubber', c=(.035, .034, .032), r=.82, wa=0, g=.6, mb=.4, kind='blast', dust=.6, dc=(.11, .1, .085), st=0, hv=.2)
    g.define('galv', 'steel', c=(.3, .31, .31), r=.45, m=.9, wa=.3, g=.8, mb=.06, kind='rust', st=.6, stc=(.12, .06, .03))
    g.define('frame', 'painted_steel', c=(.17, .19, .15), r=.65, m=0.0, wc=(.2, .14, .08), wr=.8, wm=0.0, wa=.85, g=.8, mb=.2,
             kind='wood', grain='y', pc=(.28, .24, .18), st=.3)
    g.define('sill', 'concrete', c=(.32, .31, .29), r=.88, wa=.4, g=.85, mb=.5, st=.8, stc=(.07, .065, .055))
    g.define('inwall', 'concrete', c=(.11, .16, .12), r=.75, wa=.3, wc=(.3, .3, .28), g=.6, mb=.2, st=.15, sun=0, dust=0,
             vgrad=(1.18, 1.22, (.48, .46, .4)), hv=.08)
    g.define('ceiling', 'concrete', c=(.5, .48, .43), r=.9, wa=0, g=.5, mb=.2, st=.1, sun=0, dust=0)
    g.define('floor', 'concrete', c=(.22, .2, .18), r=.8, wa=.3, g=.8, mb=.3, st=0, sun=0, dust=.4, oil=.2)
    g.define('door_wood', 'wood', c=(.12, .14, .1), r=.6, wc=(.25, .17, .1), wa=.7, g=.7, mb=.3, grain='y', pc=(.22, .16, .1), st=.25)
    g.define('desk', 'wood', c=(.18, .1, .05), r=.55, wc=(.3, .2, .1), wa=.6, g=.7, mb=.3, grain='x', st=0, sun=0)
    g.define('steel', 'painted_steel', c=(.05, .06, .045), r=.5, wa=.5, g=.6, st=0, sun=0)
    g.define('phone', 'polymer', c=(.03, .035, .025), r=.5, wa=.3, g=.5, st=0, sun=0)
    g.define('paper', 'paint_wht', c=(.55, .52, .45), r=.85, g=.4, st=0, sun=0)
    g.define('blanket', 'canvas', c=(.06, .07, .045), r=.95, wa=.1, g=.5, st=0, sun=0, dust=0)
    g.define('stove', 'painted_steel', c=(.02, .02, .02), r=.7, m=.3, wa=.4, wc=(.15, .07, .03), g=.9, st=0, sun=0)
    g.define('sign_wht', 'paint_wht', c=(.6, .58, .52), r=.6, wa=.5, wc=(.25, .24, .22), g=.7, st=.5, sun=.3)
    g.define('sign_red', 'paint_red', c=(.38, .025, .02), r=.6, wa=.5, wc=(.25, .24, .22), g=.7, st=.5, sun=.3)
    g.define('cable', 'rubber', c=(.02, .02, .02), r=.6)
    for m_ in ('win_lit', 'lamp_tube'): g.define(m_, 'emissive')
    W0, W1 = 1.05, 2.05
    B.wall_run(g, 'body', 'x', -HZ, -HX - .125, HX + .125, HH, [(.15, .95, 0.0, 2.0)], 'plaster', 'inwall', +1)      # south: door
    B.wall_run(g, 'body', 'x', HZ, -HX - .125, HX + .125, HH, [(-.7, .7, W0, W1)], 'plaster', 'inwall', -1)          # north window
    B.wall_run(g, 'body', 'z', -HX, -HZ + .125, HZ - .125, HH, [(-.7, .7, W0, W1)], 'plaster', 'inwall', +1)         # west window
    B.wall_run(g, 'body', 'z', HX, -HZ + .125, HZ - .125, HH, [], 'plaster', 'inwall', -1)
    B.window_frame(g, 'body', 'x', HZ, 0, 1.4, W0, W1, +1)
    B.window_frame(g, 'body', 'z', -HX, 0, 1.4, W0, W1, -1)
    B.pane(g, 'body', 'x', HZ, 0, 1.4, W0, W1, 'win_lit', out_sign=1)
    B.pane(g, 'body', 'z', -HX, 0, 1.4, W0, W1, 'win_lit', out_sign=-1)
    bx(g, 'roof', -HX - .35, HH, -HZ - .35, HX + .35, HH + .22, HZ + .35, 'concrete', bevel=.02, segs=2)
    bx(g, 'felt', -HX - .3, HH + .22, -HZ - .3, HX + .3, HH + .245, HZ + .3, 'roof_felt', bevel=.01)
    for sx in (-1, 1):
        bx(g, 'drip', sx * (HX + .35) - .015, HH + .16, -HZ - .37, sx * (HX + .35) + .015, HH + .27, HZ + .37, 'galv', bevel=.004)
    for sz in (-1, 1):
        bx(g, 'drip', -HX - .37, HH + .16, sz * (HZ + .35) - .015, HX + .37, HH + .27, sz * (HZ + .35) + .015, 'galv', bevel=.004)
    bx(g, 'plinth', -HX - .19, 0, -HZ - .19, HX + .19, .4, -HZ - .12, 'plinth', bevel=.01)
    bx(g, 'plinth', -HX - .19, 0, HZ + .12, HX + .19, .4, HZ + .19, 'plinth', bevel=.01)
    bx(g, 'plinth', -HX - .19, 0, -HZ - .12, -HX - .12, .4, HZ + .12, 'plinth', bevel=.01)
    bx(g, 'plinth', HX + .12, 0, -HZ - .12, HX + .19, .4, HZ + .12, 'plinth', bevel=.01)
    bx(g, 'leaf', .17, .02, -HZ - .03, .93, 1.98, -HZ + .03, 'door_wood', bevel=.01, segs=2)                       # closed door + frame
    for y in (.25, .95, 1.6):
        bx(g, 'drail', .2, y, -HZ - .05, .9, y + .1, -HZ - .03, 'door_wood', bevel=.006)
    g.box('knob', (.82, 1.0, -HZ - .07), (.018, .05, .018), 'galv', bevel=.005)
    for sx in (.15, .95):
        bx(g, 'df', sx - .04, 0, -HZ - .14, sx + .04, 2.06, -HZ + .14, 'frame', bevel=.006)
    bx(g, 'df', .11, 2.0, -HZ - .14, .99, 2.07, -HZ + .14, 'frame', bevel=.006)
    bx(g, 'step', .0, 0, -HZ - .55, 1.1, .14, -HZ - .12, 'concrete', bevel=.015, segs=2)
    g.box('blk', (.55, 2.3, -HZ - .19), (.1, .065, .055), 'galv', bevel=.012, segs=2)                              # bulkhead lamp
    g.cyl('blkg', (.55, 2.3, -HZ - .245), (.55, 2.3, -HZ - .26), .05, 'lamp_tube', segs=12, bevel=0)
    bx(g, 'hsign', -HX - .2, 2.3, -.55, -HX - .14, 2.62, .55, 'sign_wht', bevel=.006)                               # '초소' sign
    g.tube('wire', [(HX + .3, 3.4, -HZ + .3), (HX + .14, 2.9, -HZ - .14), (.9, 2.6, -HZ - .14), (.6, 2.38, -HZ - .2)], .009, 'cable', res=4)
    g.cyl('ins', (HX + .3, 3.0, -HZ + .3), (HX + .3, 3.5, -HZ + .3), .03, 'galv', segs=8, bevel=0)                  # service mast
    g.cyl('spole', (-2.45, 0, -1.85), (-2.45, 2.15, -1.85), .035, 'steel', segs=10, bevel=0)                         # STOP sign post
    g.cyl('sdisc', (-2.45, 2.15, -1.88), (-2.45, 2.15, -1.84), .32, 'sign_red', segs=24, bevel=.005)
    g.cyl('sbase', (-2.45, 0, -1.85), (-2.45, .12, -1.85), .2, 'concrete', segs=12, bevel=.01)
    bx(g, 'floor', -HX + .145, 0, -HZ + .145, HX - .145, .03, HZ - .145, 'floor', bevel=0)
    bx(g, 'ceil', -HX + .145, HH - .04, -HZ + .145, HX - .145, HH - .02, HZ - .145, 'ceiling', bevel=0)
    bx(g, 'desk', -.7, .74, .75, .7, .78, 1.33, 'desk', bevel=.008)                                                 # desk under the N window
    for sx in (-1, 1):
        bx(g, 'dped', sx * .62 - .08, 0, .78, sx * .62 + .08, .74, 1.3, 'desk', bevel=.006)
    bx(g, 'chair', -.22, .44, .15, .22, .48, .55, 'desk', bevel=.006)
    bx(g, 'chairb', -.2, .48, .12, .2, .95, .15, 'desk', bevel=.006)
    for (x, z) in ((-.19, .18), (.19, .18), (-.19, .52), (.19, .52)):
        bx(g, 'cleg', x - .018, 0, z - .018, x + .018, .44, z + .018, 'steel', bevel=0)
    bx(g, 'phone', .2, .78, 1.0, .42, .88, 1.25, 'phone', bevel=.01, segs=2)
    g.box('handset', (.31, .9, 1.12), (.11, .02, .03), 'phone', bevel=.01)
    bx(g, 'book', -.4, .78, .95, -.1, .8, 1.18, 'paper', bevel=.003)
    bx(g, 'cot', .55, .3, -1.25, 1.45, .36, .55, 'blanket', bevel=.02, segs=2)                                      # cot along the east wall
    for (x, z) in ((.58, -1.2), (1.42, -1.2), (.58, .5), (1.42, .5)):
        g.cyl('cotl', (x, 0, z), (x, .3, z), .015, 'steel', segs=6, bevel=0)
    g.ylathe('stove', [(0, .0), (0, .18), (.04, .2), (.6, .2), (.64, .17), (.68, .0)], 'stove', segs=12, c=(-1.25, -1.05), bevel=0)
    g.cyl('pipe', (-1.25, .68, -1.05), (-1.25, HH - .02, -1.05), .05, 'stove', segs=8, bevel=0)
    bx(g, 'poster', -.3, 1.3, -HZ + .14, .3, 1.75, -HZ + .15, 'paper', bevel=0)
    bx(g, 'lampb', -.45, HH - .1, -.12, .45, HH - .04, .12, 'galv', bevel=.006)
    bx(g, 'lampt', -.42, HH - .105, -.09, .42, HH - .1, .09, 'lamp_tube', bevel=0)
    t1, a1 = A.text_img('hut_sign', ['초 소'], px=56, stencil=False)
    A.decal(g, 'sign_wht', t1, (-HX - .2, 2.46, 0), (0, 0, 1), (0, 1, 0), .9, .9 / a1, col=(.05, .05, .05), depth=.04, wear=.4)
    t2, a2 = A.text_img('stop', ['정지', 'STOP'], px=48, stencil=False)
    A.decal(g, 'sign_red', t2, (-2.45, 2.15, -1.885), (-1, 0, 0), (0, 1, 0), .42, .42 / a2, col=(.8, .78, .72), depth=.02, wear=.3)
    for (c, u) in (((-HX - .126, .9, -HZ + .1), (0, 0, 1)), ((-HX - .126, .9, HZ - .1), (0, 0, 1))):
        A.decal(g, 'plaster', None, c, u, (0, 1, 0), .5, 1.8, col=(.5, .04, .03), col2=(.62, .6, .55), kind='stripes', n=6, depth=.05, wear=.45)
    g.anchor('lamp', (0, 2.5, 0)); g.anchor('guard', (-2.4, 0, -.6))
    g.finish()

    def custom():
        nt = g.mats['win_lit']
        A.factor(nt, (.5, .4, .3), rough=.1, metal=0.0, alpha=.45, blend=True)
        bs = [n for n in nt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        bs.inputs['Emission Color'].default_value = (1.0, .66, .35, 1); bs.inputs['Emission Strength'].default_value = 1.2
        A.emissive(g.mats['lamp_tube'], (1.0, .9, .75), 3.0, base=(.8, .8, .75))

    V = [Vector((-1.0, -.6, .35)), Vector((.8, .7, .35)), Vector((-.6, .8, .3)), Vector((.3, -1.0, .5))]
    A.run(g, bake_kw=dict(edge_r=.008, cav_d=.04, ao_d=.6, scale=.08), keep=('win_lit', 'lamp_tube'), custom=custom,
          turntable_kw=dict(views=V), close=[('c_win', (-1.75, 1.6, 0), (-1.0, .15, -.3), 3.2, 35, A.lights_at(g, [(0, 2.4, 0)], 80))])


if __name__ == '__main__':
    build()
