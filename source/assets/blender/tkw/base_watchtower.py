# base_watchtower.py — TKW night-base wooden watchtower with a searchlight (mod_tkwmap.js build(): tower loop, M.TOWERS): 1k maps.
# games: tkw
# budget: 14000 0.5
# maps: 1k
# Origin = tower centre on the ground, +Y up.  Model = the (-56, -41) tower: the searchlight sits at the local +X+Z corner
# (code o = [tx + sx*1.1, 7.75, tz + sz*1.1], sx = sz = +1 there) and the ladder on the +Z face.  Place the other towers
# with rotation.y so that local (+1.1, +1.1) lands on their inner corner: (-56,-41) 0 · (56,-41) -pi/2 · (-56,41) +pi/2 · (56,41) pi.
# Sizes = code: legs (+-1.3, +-1.3) r .1 -> .08 to 6 m (collision box +-1.45 x 0..6), deck +-1.7 at 6..6.18, parapet to 7.15,
# corner posts +-1.6 to 8.5, rusty corrugated roof 4 x 4 at 8.5 (shallow hip to 8.7), searchlight pole 7.15..7.5.
# Nodes: body (static) · spot_yaw (EMPTY at [1.1, 7.5, 1.1]: yoke + bearing, rotation.y = spot.yaw - towerYaw) ·
#        spot_head (child of spot_yaw, EMPTY at the code spot origin [1.1, 7.75, 1.1]: the .52 m drum lamp, rotation.x = -spot.pit,
#        rest beam = local +Z; lens material spot_lens is emissive: set its emissive intensity 0 when spot.on = 0).
# Empties: pt_spot [1.1, 7.75, 1.1] (= M.spots[i].o in the model frame), pt_guard [-.3, 6.18, -.3] (platform stand point).
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_props as A
from base_props import K, bpy, Vector, PI, bx

g = K.Kit('base_watchtower')
W, WD = 'timber', 'timber_dark'
TW = dict(c=(.13, .11, .085), r=.8, wc=(.26, .24, .2), wr=.88, wa=.55, g=.9, mb=.5, hv=.22, st=.65, stc=(.035, .03, .025), dust=.25,
          sun=.35, patch=.4, patch_f=1.5, rv=.12)                     # weathered grey-brown timber (silvered on the sun side)
g.define(W, 'wood', grain='z', **TW)
g.define('timber_x', 'wood', grain='x', **TW)
g.define('timber_y', 'wood', grain='y', **TW)
g.define(WD, 'wood', c=(.07, .055, .04), r=.82, wc=(.2, .17, .13), wr=.88, wa=.5, g=.95, mb=.5, grain='y', hv=.2, st=.6, stc=(.03, .025, .02))
g.define('footing', 'concrete', c=(.25, .245, .23), mud=.8, mh=.25, st=.5)
g.define('iron', 'painted_steel', c=(.035, .037, .035), r=.6, wc=(.25, .12, .05), wa=.7, g=.95, kind='rust', st=.6, stc=(.09, .045, .02))
g.define('roof_rust', 'corrugated', c=(.2, .19, .17), r=.55, m=.6, wc=(.17, .075, .03), wr=.85, wm=0.0, wa=.55, g=1.0, mb=.15,
         st=.8, stc=(.13, .055, .02), str=.85, hv=.2)
g.define('lamp_olive', 'painted_steel', c=(.05, .06, .035), r=.5, wc=(.33, .32, .3), wa=.7, g=.75, pc=(.17, .07, .03), st=.5, sun=.3)
g.define('spot_lens', 'emissive', c=(.85, .92, 1.0), e=8.0)
D = dict(bevel=.006, segs=1)


def plank(name, p0, p1, w=.16, t=.045, mat=W):
    return A.beam(g, name, p0, p1, w, t, mat, bevel=.005)


for a in (-1, 1):                               # legs on concrete footings with steel shoes
    for b in (-1, 1):
        g.cyl('leg', (a * 1.3, .3, b * 1.3), (a * 1.3, 6.0, b * 1.3), .1, 'timber_y', segs=12, bevel=.006, r1=.082)
        bx(g, 'foot', a * 1.3 - .22, -.05, b * 1.3 - .22, a * 1.3 + .22, .22, b * 1.3 + .22, 'footing', bevel=.02, segs=2)
        bx(g, 'shoe', a * 1.3 - .13, .22, b * 1.3 - .13, a * 1.3 + .13, .42, b * 1.3 + .13, 'iron', bevel=.006)
        for k in range(2):
            g.cyl('bolt', (a * 1.3 + (-.135 if k else .135) * (1 if a > 0 else 1), .34, b * 1.3), (a * 1.3 + (-.15 if k else .15), .34, b * 1.3), .014, 'iron', segs=6, bevel=0)
for y0, y1 in ((.55, 3.1), (3.1, 5.8)):         # X bracing on the -Z, +X, -X faces (the ladder face +Z gets girts only)
    for k, (s0, s1) in enumerate(((-1, 1), (1, -1))):
        o = .02 * k
        plank('brace', (s0 * 1.3, y0, -1.39 - o), (s1 * 1.3, y1, -1.39 - o))
        plank('brace', (1.39 + o, y0, s0 * 1.3), (1.39 + o, y1, s1 * 1.3))
        plank('brace', (-1.39 - o, y0, s0 * 1.3), (-1.39 - o, y1, s1 * 1.3))
for y in (.55, 3.1, 5.8):                       # girts
    bx(g, 'girt', -1.44, y - .08, -1.44, 1.44, y + .08, -1.37, 'timber_x', **D); bx(g, 'girt', -1.44, y - .08, 1.37, 1.44, y + .08, 1.44, 'timber_x', **D)
    bx(g, 'girt', -1.44, y - .08, -1.37, -1.37, y + .08, 1.37, W, **D); bx(g, 'girt', 1.37, y - .08, -1.37, 1.44, y + .08, 1.37, W, **D)
for x in (-1.3, 0, 1.3):                        # deck joists + planks (code box +-1.7, 6..6.18)
    bx(g, 'joist', x - .07, 5.88, -1.72, x + .07, 6.06, 1.72, WD, **D)
for k in range(17):
    z = -1.7 + k * .2
    bx(g, 'deck', -1.72, 6.06, z + .006, 1.72, 6.18, z + .194, 'timber_x', bevel=.005, segs=1)
bx(g, 'hatch', .25, 6.18, .95, .95, 6.195, 1.62, 'iron', bevel=.003)
for (x0, z0, x1, z1) in ((-1.7, -1.7, 1.7, -1.6), (-1.7, 1.6, 1.7, 1.7), (-1.7, -1.6, -1.6, 1.6), (1.6, -1.6, 1.7, 1.6)):
    for k in range(4):                          # parapet boards 6.18..7.15 + top rail
        y = 6.2 + k * .235
        bx(g, 'board', x0, y + .008, z0, x1, y + .228, z1, 'timber_x' if x1 - x0 > 1 else W, bevel=.005, segs=1)
    thin_x = x1 - x0 < .2
    bx(g, 'toprail', x0 - (.025 if thin_x else 0), 7.1, z0 - (0 if thin_x else .025), x1 + (.025 if thin_x else 0), 7.17, z1 + (0 if thin_x else .025), WD, **D)
for a in (-1, 1):                               # corner posts to the roof + knee braces
    for b in (-1, 1):
        bx(g, 'cpost', a * 1.6 - .055, 6.18, b * 1.6 - .055, a * 1.6 + .055, 8.5, b * 1.6 + .055, WD, **D)
        plank('knee', (a * 1.6, 7.85, b * 1.6), (a * 1.6, 8.44, b * 1.05), w=.08, t=.05, mat=WD)
        plank('knee', (a * 1.6, 7.85, b * 1.6), (a * 1.05, 8.44, b * 1.6), w=.08, t=.05, mat=WD)
for (x0, z0, x1, z1) in ((-1.66, -1.66, 1.66, -1.54), (-1.66, 1.54, 1.66, 1.66), (-1.66, -1.54, -1.54, 1.54), (1.54, -1.54, 1.66, 1.54)):
    bx(g, 'plate', x0, 8.4, z0, x1, 8.5, z1, WD, **D)
for a in (-1, 1):                               # rafters along the hips
    for b in (-1, 1):
        plank('rafter', (a * 1.95, 8.47, b * 1.95), (0, 8.66, 0), w=.07, t=.06, mat=WD)


def roof():
    """shallow corrugated hip (8.5 at the eaves -> 8.7 at the centre): 4 triangular faces of sheet with ridges every 7.6 cm
    running down the slope, flat underside, hip caps"""
    E, Y0, Y1, P, AMP = 2.0, 8.52, 8.72, .076, .011
    V, F = [], []
    for side in range(4):
        n = int(2 * E / P * 4)
        cols = []
        for i in range(n + 1):
            u = -E + 2 * E * i / n
            h = AMP * math.sin(2 * PI * u / P)
            zt = -abs(u)                         # hip line end (towards the centre)
            ye = Y0 + h; yt = Y0 + (Y1 - Y0) * (E - abs(u)) / E + h * (abs(u) / E)
            pe, pt = (u, ye, -E - .03), (u, yt, zt)
            R = A.Ry(side * PI / 2)
            pe = tuple(R @ Vector(pe)); pt = tuple(R @ Vector(pt))
            cols.append((len(V), len(V) + 1)); V += [pe, pt]
        for i in range(n):
            a0, a1 = cols[i]; b0, b1 = cols[i + 1]
            F.append((a0, b0, b1, a1))
    g.mesh('roof', V, F, 'roof_rust', bevel=0, smooth=False)
    V2 = [(-E - .03, Y0 - .012, -E - .03), (E + .03, Y0 - .012, -E - .03), (E + .03, Y0 - .012, E + .03), (-E - .03, Y0 - .012, E + .03), (0, Y1 - .012, 0)]
    g.mesh('roofu', V2, [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)], 'roof_rust', bevel=0)
    for a in (-1, 1):
        for b in (-1, 1):
            g.cyl('hip', (a * (E + .03), Y0 + .012, b * (E + .03)), (0, Y1 + .014, 0), .03, 'roof_rust', segs=6, bevel=0)
    for (p0, p1) in (((-E - .04, -E - .04), (E + .04, -E - .04)), ((E + .04, -E - .04), (E + .04, E + .04)), ((E + .04, E + .04), (-E - .04, E + .04)), ((-E - .04, E + .04), (-E - .04, -E - .04))):
        g.cyl('drip', (p0[0], Y0 - .005, p0[1]), (p1[0], Y0 - .005, p1[1]), .016, 'roof_rust', segs=6, bevel=0)


roof()
for x in (-.22, .22):                           # ladder on the +Z face (code rungs at x +-.2, z 1.35)
    bx(g, 'lrail', x - .035, 0, 1.47, x + .035, 6.22, 1.55, 'timber_y', **D)
for k in range(12):
    g.cyl('rung', (-.21, .32 + k * .5, 1.51), (.21, .32 + k * .5, 1.51), .022, WD, segs=6, bevel=0)
g.cyl('spole', (1.1, 6.18, 1.1), (1.1, 7.5, 1.1), .075, 'iron', segs=10, bevel=.004)        # searchlight pole + cable + box
bx(g, 'jbox', 1.45, 6.5, .85, 1.58, 6.82, 1.08, 'lamp_olive', bevel=.012, segs=2)
g.tube('cable', [(1.52, 6.5, .96), (1.52, 6.26, .96), (1.37, 6.02, 1.36), (1.36, .45, 1.36)], .012, 'iron', res=6)
g.tube('cable2', [(1.5, 6.82, 1.0), (1.3, 7.0, 1.1), (1.17, 7.3, 1.12)], .01, 'iron', res=6, smooth_path=True)
bx(g, 'phone', -1.56, 6.78, -1.02, -1.38, 6.97, -.76, 'lamp_olive', bevel=.012, segs=2)          # field telephone + sandbags
for k in range(3):
    g.box('sbag', (-1.25 + k * .55, 6.33, -1.35), (.26, .15, .2), 'sandbag', bevel=.05, segs=2)

YAW, HEAD = 'spot_yaw', 'spot_head'               # searchlight: yaw yoke + pitching drum lamp
O = (1.1, 7.75, 1.1)
g.pivot(YAW, (1.1, 7.5, 1.1)); g.pivot(HEAD, O); g.nest(HEAD, YAW)
g.cyl('bear', (1.1, 7.48, 1.1), (1.1, 7.56, 1.1), .14, 'iron', segs=16, node=YAW, bevel=.006)
for a in (-1, 1):
    bx(g, 'yoke', 1.1 + a * .33 - .028, 7.54, 1.1 - .05, 1.1 + a * .33 + .028, 7.82, 1.1 + .05, 'iron', node=YAW, bevel=.006)
bx(g, 'yokeb', 1.1 - .36, 7.54, 1.1 - .05, 1.1 + .36, 7.6, 1.1 + .05, 'iron', node=YAW, bevel=.006)
prof = [(-.31, .0), (-.31, .14), (-.29, .2), (-.24, .245), (-.16, .26), (.18, .26), (.2, .275), (.25, .275), (.255, .262)]
g.lathe('drum', [(O[2] + z, r) for (z, r) in prof], 'lamp_olive', segs=24, c=(O[0], O[1]), node=HEAD, bevel=0)
g.lathe('lens', [(O[2] + .248, .258), (O[2] + .252, .0)], 'spot_lens', segs=24, c=(O[0], O[1]), node=HEAD, bevel=0, cap=False)
g.lathe('ring', [(O[2] + .2, .29), (O[2] + .262, .29)], 'iron', segs=24, c=(O[0], O[1]), node=HEAD, bevel=0, cap=False)
for a in (-1, 1):
    g.cyl('trun', (O[0] + a * .255, O[1], O[2]), (O[0] + a * .31, O[1], O[2]), .05, 'iron', segs=10, node=HEAD, bevel=.004)
bx(g, 'handle', O[0] - .035, O[1] + .27, O[2] - .14, O[0] + .035, O[1] + .3, O[2] + .14, 'iron', node=HEAD, bevel=.004)
for z in (-.12, .12):
    bx(g, 'hpost', O[0] - .02, O[1] + .255, O[2] + z - .02, O[0] + .02, O[1] + .28, O[2] + z + .02, 'iron', node=HEAD, bevel=0)
for k in range(4):
    bx(g, 'vent', O[0] - .16, O[1] - .15 + k * .09, O[2] - .318, O[0] + .16, O[1] - .13 + k * .09, O[2] - .305, 'iron', node=HEAD, bevel=0)
g.define('sandbag', 'canvas', c=(.24, .2, .125), r=.93, wa=.3, g=.85, mb=.55)
tn, an = A.text_img('tw_num', ['감시초소 2'], px=48)
A.decal(g, 'timber_x', tn, (0, 6.55, -1.705), (-1, 0, 0), (0, 1, 0), .9, .9 / an, col=(.62, .6, .52), depth=.03, wear=.5)
td, ad = A.text_img('tw_dng', ['위험', 'DANGER'], px=48)
A.decal(g, 'lamp_olive', td, (1.585, 6.66, .965), (0, 0, -1), (0, 1, 0), .2, .2 / ad, col=(.7, .55, .08), depth=.01, wear=.3)
g.anchor('spot', O)
g.anchor('guard', (-.3, 6.18, -.3))
g.finish()


def custom():
    A.emissive(g.mats['spot_lens'], (.85, .92, 1.0), 8.0, base=(.6, .62, .65))


A.run(g, bake_kw=dict(edge_r=.008, cav_d=.04, ao_d=.6, scale=.12), keep=('spot_lens',), custom=custom,
      groups=[('a', ['body', 'spot_yaw'], None, [Vector((-1.0, -.7, .35)), Vector((.8, .9, .45)), Vector((-.25, -1.0, -.3)), Vector((-.4, -.6, 1.2))])])
