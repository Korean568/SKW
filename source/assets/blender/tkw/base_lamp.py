# base_lamp.py — TKW night-base street lamp (mod_tkwmap.js lampPost(x, z, {h})): 6 m and 4 m poles, 512 maps.
# games: tkw
# budget: 6000 0.3
# maps: 512
# Nodes (EMPTY at the pole foot = code (x, 0, z), mesh child '<node>_mesh'; no yaw: the arm points +X like the code):
#   lamp6   pole r .07 to 6 m, outreach arm to +X, sodium luminaire  (code lampPost default h 6)
#   lamp4   the same on a 4 m pole (code lampPost(..., {h: 4}) at the HQ entrance)
# Empties: pt_light6 [.46, 5.7, 0] and pt_light4 [.46, 3.7, 0] = the code light position M.lamps p (x + .46, h - .3, z).
# Materials: base_lamp_mat (baked), lamp_glow = the refractor bowl under the head (emissive sodium orange, strength 6:
# P12 dims it with the lamp state), lamp_lens (dark glass rim, factor material).
# Collision (code): box +-.12 around the pole to h; the arm / head are not solid.
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_props as A
from base_props import K, bpy, Vector, PI, bx


def lamp(g, node, h):
    P = 'pole_paint'
    bx(g, 'footing', -.2, -.05, -.2, .2, .08, .2, 'footing', node=node, bevel=.015, segs=2)
    g.ylathe('flange', [(.08, .13), (.095, .13), (.1, .11), (.14, .09)], 'pole_dark', segs=16, node=node, bevel=0)
    for k in range(4):                                      # anchor bolts
        a = PI / 4 + k * PI / 2
        g.cyl('bolt', (.1 * math.cos(a), .085, .1 * math.sin(a)), (.1 * math.cos(a), .125, .1 * math.sin(a)), .013, 'pole_dark', segs=6, node=node, bevel=0)
    g.ylathe('pole', [(.09, .078), (1.2, .074), (h - .6, .062), (h - .35, .06)], P, segs=16, node=node, bevel=0, cap=False)
    g.ylathe('door', [(.55, .0795), (.95, .0795)], 'pole_dark', segs=16, node=node, bevel=0, cap=False)   # handhole cover band
    g.box('hatch', (0, .75, -.077), (.035, .16, .006), 'pole_dark', node=node, bevel=.003)
    g.ylathe('collar', [(h - .36, .068), (h - .3, .068)], 'pole_dark', segs=16, node=node, bevel=0, cap=False)
    pts = [(0, h - .36, 0), (0, h - .15, 0), (.06, h - .04, 0), (.2, h + .02, 0), (.34, h + .02, 0)]     # outreach arm (code arm h-.05..h+.05)
    g.tube('arm', pts, .033, P, node=node, res=8, smooth_path=True)
    A.beam(g, 'gusset', (0, h - .55, 0), (.16, h - .02, 0), .012, .06, P, node=node, bevel=.003)
    g.cyl('cap', (0, h - .36, 0), (0, h - .3, 0), .066, 'pole_dark', segs=16, node=node, bevel=.004)
    x0, x1, y0, y1 = .28, .64, h - .12, h - .04                 # luminaire housing (code head x .3-.62, y h-.14..h-.05, z +-.14)
    rows = []
    for (x, s) in ((x0, .55), (x0 + .03, .85), (x0 + .1, 1.0), (x1 - .08, 1.0), (x1 - .02, .8), (x1, .5)):
        sec = []
        for k in range(12):
            a = 2 * PI * k / 12
            c, si = math.cos(a), math.sin(a)
            sec.append((.14 * s * math.copysign(abs(c) ** .5, c), (y0 + y1) / 2 + .045 * s * math.copysign(abs(si) ** .6, si) + (.012 if si > 0 else 0)))
        rows.append((x, sec))
    hs = g.mesh('housing', *_xloft(rows), 'lamp_housing', node=node, bevel=0, smooth=True)
    A._fix_normals(hs)
    g.cyl('spigot', (.26, h + .02, 0), (.32, h + .0, 0), .036, 'lamp_housing', segs=12, node=node, bevel=.003)
    g.box('rim', ((x0 + x1) / 2 + .02, y0 - .004, 0), (.155, .008, .118), 'lamp_lens', node=node, bevel=.004, segs=1)
    bowl = []
    for (x, s) in ((x0 + .045, .7), (x0 + .08, 1.0), (x1 - .06, 1.0), (x1 - .03, .7)):
        sec = []
        for k in range(10):
            a = PI + PI * k / 9
            sec.append((.105 * s * math.cos(a), y0 - .008 + .035 * s * math.sin(a)))
        bowl.append((x, sec))
    bv, bf = _xloft(bowl, closed=True)
    g.mesh('bowl', bv, bf, 'lamp_glow', node=node, bevel=0, smooth=True)
    g.box('jbox', (-.1, 2.6, 0), (.03, .11, .07), 'pole_dark', node=node, bevel=.008, segs=2)   # junction box + conduit
    g.cyl('conduit', (-.1, .1, 0), (-.1, 2.49, 0), .014, 'pole_dark', segs=6, node=node, bevel=0)
    for y in (.6, 1.4, 2.2):
        g.cyl('strap', (-.105, y, 0), (-.105, y + .025, 0), .02, 'pole_dark', segs=6, node=node, bevel=0)


def _xloft(rows, closed=True):
    """loft along +X: rows = [(x, [(z, y), ...])] -> (verts, faces) for Kit.mesh (engine frame)"""
    V, F = [], []
    n = len(rows[0][1])
    for (x, sec) in rows:
        for (z, y) in sec: V.append((x, y, z))
    for i in range(len(rows) - 1):
        for k in range(n if closed else n - 1):
            kk = (k + 1) % n
            F.append((i * n + k, i * n + kk, (i + 1) * n + kk, (i + 1) * n + k))
    if closed:
        F.append(tuple(range(n - 1, -1, -1))); F.append(tuple((len(rows) - 1) * n + k for k in range(n)))
    return V, F


g = K.Kit('base_lamp')
g.define('pole_paint', 'painted_steel', c=(.09, .1, .085), r=.55, wc=(.2, .1, .045), wr=.85, wm=0.0, wa=.7, g=.9, mb=.12, kind='rust',
         st=.7, stc=(.1, .045, .02), mud=.6, mh=.6, hv=.15, pc=(.17, .07, .03))
g.define('pole_dark', 'painted_steel', c=(.035, .037, .035), r=.6, wc=(.22, .1, .045), wa=.6, g=.9, mb=.1, kind='rust', st=.6)
g.define('lamp_housing', 'painted_steel', c=(.13, .135, .13), r=.45, wc=(.35, .34, .32), wa=.55, g=.75, mb=.08, st=.6, stc=(.05, .045, .04))
g.define('footing', 'concrete', c=(.26, .25, .23), mud=.8, mh=.15, st=.4)
g.define('lamp_glow', 'emissive', c=(1.0, .62, .3), e=6.0)
g.define('lamp_lens', 'emissive', c=(0, 0, 0), e=0.0)
for nd, h in (('lamp6', 6.0), ('lamp4', 4.0)):
    g.pivot(nd, (0, 0, 0))
    lamp(g, nd, h)
tn, an = A.text_img('lamp_num', ['17'], px=48, stencil=False)
for nd, h in (('lamp6', 6.0), ('lamp4', 4.0)):
    A.decal(g, 'pole_paint', tn, (0, 1.8, .074), (1, 0, 0), (0, 1, 0), .09 * an, .09, col=(.65, .62, .5), depth=.02, wear=.4, node=nd)
g.anchor('light6', (.46, 5.7, 0))
g.anchor('light4', (.46, 3.7, 0))
g.finish()


def custom():
    A.emissive(g.mats['lamp_glow'], (1.0, .62, .3), 6.0, base=(.8, .7, .55))
    A.factor(g.mats['lamp_lens'], (.03, .03, .032), rough=.15, metal=0.0)


V2 = [Vector((-1.0, -.55, .35)), Vector((.5, 1.0, .1)), Vector((-.2, -1.0, -.25))]
A.run(g, bake_kw=dict(edge_r=.004, cav_d=.02, ao_d=.25, scale=.3), keep=('lamp_glow', 'lamp_lens'), custom=custom,
      groups=[('pair', ['lamp6', 'lamp4'], [-.6, .6], V2)])
