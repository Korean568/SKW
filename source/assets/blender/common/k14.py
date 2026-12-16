# k14.py — K14 bolt-action sniper rifle (7.62x51): ribbed suppressor, fluted heavy barrel, octagonal M-LOK forend, round
# action on a polymer chassis, thumbhole stock with cheek riser, integral long-range scope, folding bipod.
# games: skw
# budget: 17000 0.45
# maps: 1k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k14.pt (source/mod_guns.js "R.k14 = D(", checked by check.js through k14.anchors.json).
# Reference (mod_guns.js R.k14 / arms.md §2.5): bore y .07, suppressor z .74–.95 r .0225, fluted barrel z .2–.74, forend
# z .205–.435, top rail z -.03..+.43 (top y .109), scope axis y .137 (eyepiece z -.106, objective z .272), bolt handle on
# the right at z .03, bipod hinge (0,.035,.38) with the legs folded forward under the forend, thumbhole stock to z -.396.
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt      bolt body + shroud + handle, pivot on the bore (0,.07,.03): lift = rotate about local +Z (-1.05 rad), cycle = -Z .08
#   bipod     yoke + pin + knob, hinge (0,.035,.38): unfold = rotate about local X (+1.4 rad swings the legs down)
#   bipod_l / bipod_r   legs, nested under bipod, pivots x +-.013: splay = rotate about local Z
#   mag       5-round box magazine, drops along -Y · trigger  rotates about X through (0,.022,.018)
# Ported from the scratch asset pass ($S/assets/guns/src/k14.py, lib_gun API) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import bmesh
from mathutils import Vector
import skw3 as K
from skw3 import fillet, g2b, PI

g = K.Kit('k14', detail=.8)
BY = .07      # bore axis
SY = .137     # scope axis


# ----------------------------------------------------------------------- helpers (lathe on any axis, superellipse lofts)
def lathe2(name, prof, mat, c=(0, 0), axis=None, segs=24, node='body', bevel=.0006, bsegs=1, rfn=None, loop=False, phase=None):
    """revolve prof [(t, r)] about an axis through (c.x, c.y) along +Z, or along axis=(a, b) (t measured from a).
    r == 0 -> pole; loop=True joins the last ring to the first (hollow tubes: outer then inner radii); rfn(th, t, r) -> r."""
    if axis is None: A, W = Vector((c[0], c[1], 0)), Vector((0, 0, 1))
    else: A = Vector(axis[0]); W = (Vector(axis[1]) - A).normalized()
    up = Vector((0, 1, 0)) if abs(W.y) < .9 else Vector((1, 0, 0))
    U = up.cross(W).normalized(); V = W.cross(U)
    n = g._segs(segs, rfn is None)
    ph = PI / n if phase is None else phase
    bm = bmesh.new(); R = []
    for (t, r) in prof:
        if r <= 1e-7: R.append([bm.verts.new(g2b(A + W * t))]); continue
        ring = []
        for i in range(n):
            th = ph + 2 * PI * i / n
            rr = rfn(th, t, r) if rfn else r
            ring.append(bm.verts.new(g2b(A + U * (rr * math.cos(th)) + V * (rr * math.sin(th)) + W * t)))
        R.append(ring)
    def bridge(P, Q):
        if len(P) == 1 and len(Q) == 1: return
        for i in range(n):
            j = (i + 1) % n
            if len(P) == 1: bm.faces.new((P[0], Q[i], Q[j]))
            elif len(Q) == 1: bm.faces.new((P[i], P[j], Q[0]))
            else: bm.faces.new((P[i], P[j], Q[j], Q[i]))
    for a, b in zip(R, R[1:]): bridge(a, b)
    if loop: bridge(R[-1], R[0])
    else:
        if len(R[0]) > 1: bm.faces.new(R[0])
        if len(R[-1]) > 1: bm.faces.new(R[-1][::-1])
    return g._mk(name, bm, mat, node, bevel, bsegs)

def sp(u, e): return math.copysign(abs(u) ** e, u)
def se_vloft(name, rows, mat, n=16, ex=.35, node='body', bevel=.0006):
    """vertical loft of superellipse sections: rows = [(y, halfW_x, halfD_z, xOff, zOff)]"""
    out = []
    for (y, hw, hd, xo, zo) in rows:
        out.append((y, [(xo + hw * sp(math.cos(2 * PI * i / n + PI / n), ex), zo + hd * sp(math.sin(2 * PI * i / n + PI / n), ex)) for i in range(n)]))
    return g.vloft(name, out, mat, node=node, bevel=bevel, segs=1)

def se_zloft(name, rows, mat, n=16, ex=.35, node='body', bevel=.0006):
    """loft along Z of superellipse sections: rows = [(z, halfW, halfH, yC, xOff)]"""
    out = []
    for (z, hw, hh, yc, xo) in rows:
        out.append((z, [(xo + hw * sp(math.cos(2 * PI * i / n + PI / n), ex), yc + hh * sp(math.sin(2 * PI * i / n + PI / n), ex)) for i in range(n)]))
    return g.loft(name, out, mat, node=node, bevel=bevel, segs=1)

def rbox(name, c, size, mat, r=0.0, node='body', bevel=.0006, segs=1):
    """box from full sizes; r rounds the corners of its side (zy) profile"""
    x, y, z = c; sx, sy, sz = size
    if r <= 0: return g.box(name, c, (sx / 2, sy / 2, sz / 2), mat, node=node, bevel=bevel, segs=segs)
    pr = fillet([(z - sz / 2, y - sy / 2), (z + sz / 2, y - sy / 2), (z + sz / 2, y + sy / 2), (z - sz / 2, y + sy / 2)], r, 2)
    return g.prism(name, pr, 0, mat, xs=(x - sx / 2, x + sx / 2), node=node, bevel=bevel, segs=segs)

def knurl(k, a): return lambda th, t, r: r * (1 - a * abs(math.sin(k * th)))

def rail(name, z0, z1, y0, mat='anodized', hw=.0106):
    """MIL-STD-1913 rail from y0 (bottom) to y0+.012, cross slots every 10 mm"""
    pr = [(-.0085, y0), (.0085, y0), (.0085, y0 + .0035), (hw, y0 + .0062), (hw, y0 + .0072), (.0082, y0 + .0088), (.0078, y0 + .0088),
          (.0078, y0 + .011), (.0068, y0 + .012), (-.0068, y0 + .012), (-.0078, y0 + .011), (-.0078, y0 + .0088), (-.0082, y0 + .0088),
          (-hw, y0 + .0072), (-hw, y0 + .0062), (-.0085, y0 + .0035)]
    rl = g.loft(name, [(z0, pr), (z1, pr)], mat, bevel=0, segs=1)
    cuts, z = [], z0 + .0074
    while z < z1 - .004:
        cuts.append(g.box('cut', (0, y0 + .0124, z), (.012, .0028, .0026), mat)); z += .01
    g.cut_many(rl, cuts)
    return rl


g.define('webbing', 'canvas', c=(.045, .05, .035))

# ======================================================================= barrel group
# suppressor: mount collar, ribbed body, front cap with bore
spf = [(.732, .0125), (.736, .0175), (.745, .0175), (.748, .021), (.752, .0225)]
z = .77
while z < .925:
    spf += [(z, .0225), (z + .002, .0213), (z + .005, .0213), (z + .007, .0225)]; z += .022
spf += [(.944, .0225), (.95, .019), (.95, .0055), (.94, .0042), (.90, .0042), (.90, 0)]
lathe2('suppressor', spf, 'paint_blk', c=(0, BY), segs=28, bevel=.0005)
lathe2('supp_wrench', [(.752, .0232), (.762, .0232)], 'parker', c=(0, BY), segs=8, phase=0., bevel=.0004)        # wrench flats
fl = lambda th, t, r: r * (1 - .13 * max(0., math.cos(6 * th)) ** 8) if .2545 < t < .6955 else r                      # 6 flutes
lathe2('barrel', [(.198, .0125), (.21, .012), (.25, .01205), (.255, .01205), (.695, .01085), (.70, .0108), (.734, .0105)], 'blued', c=(0, BY),
       segs=36, rfn=fl, bevel=0)
# octagonal free-float forend with M-LOK slots and a front sling cup
oct_r = .0275 / math.cos(PI / 8)
fe = lathe2('forend', [(.203, .021), (.207, oct_r * .93), (.21, oct_r), (.43, oct_r), (.433, oct_r * .93), (.437, .02), (.437, .0132), (.203, .0132)],
            'anodized', c=(0, BY), segs=8, phase=PI / 8, loop=True, bevel=.0009)
mlok = []
for s in (1, -1):
    for k in range(4):
        mlok.append(rbox('cut', (s * .0275, BY, .235 + k * .05), (.008, .007, .032), 'anodized', r=.0034))
for k in range(3):
    mlok.append(g.prism('cut', fillet([(.229 + k * .06, BY - .0315), (.261 + k * .06, BY - .0315), (.261 + k * .06, BY - .0235), (.229 + k * .06, BY - .0235)], .0034, 2),
                        0, 'anodized', xs=(-.0035, .0035)))
g.cut_many(fe, mlok)
lathe2('qd_cup', [(0, 0), (0, .0062), (.006, .0062), (.006, 0)], 'parker', axis=((.026, BY - .008, .41), (.032, BY - .008, .41)), segs=16)
lathe2('nut', [(.188, .0185), (.205, .0185)], 'parker', c=(0, BY), segs=12, phase=0., bevel=.0005)

# ======================================================================= receiver (round action), ejection port, rail
rc = lathe2('receiver', [(-.026, .0185), (-.022, .0225), (.19, .0225), (.192, .02), (.192, .0), (-.026, 0)], 'blued', c=(0, BY), segs=32, bevel=.0005)
g.cut(rc, rbox('cut', (-.018, BY + .006, .068), (.016, .02, .06), 'blued', r=.004))
g.box('port_shadow', (-.0105, BY + .004, .068), (.0012, .0085, .028), 'blackened', bevel=0)
rbox('lug', (0, BY - .021, .18), (.03, .008, .012), 'parker', r=.002)
rail('rail', -.03, .43, .097)

# ======================================================================= bolt: body in the port + handle + oversize knob + shroud
g.pivot('bolt', (0, BY, .03))
lathe2('bolt_body', [(-.03, .0095), (.12, .0095), (.122, .008)], 'steel', c=(0, BY), segs=20, node='bolt', bevel=0)
lathe2('bolt_shroud', [(-.05, 0), (-.05, .012), (-.046, .0155), (-.03, .0155), (-.026, .014), (-.026, 0)], 'blued', c=(0, BY), segs=24, node='bolt')
lathe2('cock_ind', [(0, .0032), (.006, .0032), (.007, .0025), (.007, 0)], 'red', axis=((0, BY, -.05), (0, BY, -.057)), segs=10, node='bolt', bevel=0)
g.cyl('bolt_handle', (-.006, BY + .002, .03), (-.05, .057, .03), .0045, 'blued', segs=12, r1=.0038, node='bolt')
lathe2('bolt_knob', [(0, .004), (.002, .0075), (.006, .0095), (.016, .0095), (.02, .0075), (.022, 0)], 'parker', axis=((-.048, .058, .03), (-.068, .047, .03)),
       segs=20, node='bolt', rfn=lambda th, t, r: r * (1 - .06 * (abs(math.sin(8 * th)) ** 2)), bevel=0)

# ======================================================================= 5-round magazine, trigger, guard, chassis
g.pivot('mag', (0, .045, .065))
se_vloft('mag', [(.046, .0125, .0235, 0, .066), (-.055, .0125, .0235, 0, .068), (-.058, .0135, .025, 0, .068), (-.064, .0115, .022, 0, .068)], 'mag',
         n=16, ex=.25, node='mag')
rbox('mag_rib', (.0128, -.005, .068), (.0012, .08, .006), 'mag', r=.0005, node='mag', bevel=0)
rbox('mag_rib2', (-.0128, -.005, .068), (.0012, .08, .006), 'mag', r=.0005, node='mag', bevel=0)
g.screw('mag_base', (0, -.064, .068), (0, -1, 0), .0035, 'steel', node='mag')
g.pivot('trigger', (0, .022, .018))
g.prism('trigger', fillet([(.0205, .031), (.0255, .016), (.0225, .0), (.014, -.0085), (.0095, -.0065), (.016, .0005), (.0185, .016), (.016, .031)],
                          [0, .004, .004, .002, .002, .004, .004, 0], 3), .0026, 'steel', node='trigger', bevel=.0004)
g.tube('guard', [(0, .032, .05), (0, .004, .052), (0, -.009, .04), (0, -.011, .0), (0, -.006, -.012), (0, .02, -.018)], .0034, 'anodized', res=6, smooth_path=True)
g.prism('chassis', fillet([(.205, .041), (.205, .060), (-.024, .060), (-.024, .03), (-.005, .028), (.042, .028), (.042, .035), (.094, .035), (.12, .04)],
                          [.002, .003, .004, .006, .006, .002, .002, .003, .003], 3), .0205, 'polymer', bevel=.002, segs=2)

# ======================================================================= thumbhole stock + grip + cheek riser + butt pad + monopod
C = [(-.012, .061), (-.036, .089), (-.30, .092), (-.372, .095), (-.374, -.097), (-.34, -.103), (-.11, -.104), (-.05, -.113), (-.04, -.094),
     (-.08, -.077), (-.27, -.071), (-.302, -.048), (-.298, .022), (-.268, .047), (-.075, .046), (-.042, .036), (-.03, .045)]
rad = [.004, .025, .03, .008, .004, .008, .03, .01, .008, .02, .025, .02, .02, .025, .02, .006, .004]
st = g.prism('stock', fillet(C, rad, 4), .0205, 'polymer', bevel=.003, segs=2)
g.cut_many(st, [g.prism('cut', fillet([(-.318, -.068), (-.358, -.074), (-.358, .072), (-.318, .066)], .008, 3), 0, 'polymer',
                        xs=(.0185, .03) if s > 0 else (-.03, -.0185)) for s in (1, -1)])                        # lightening recesses
se_vloft('grip', [(.045, .0135, .021, 0, -.004), (.02, .0145, .024, 0, -.011), (-.01, .0155, .026, 0, -.018), (-.04, .016, .027, 0, -.024),
                  (-.07, .0158, .026, 0, -.030), (-.095, .0148, .024, 0, -.034), (-.106, .0132, .022, 0, -.036), (-.110, .012, .019, 0, -.036)],
         'grip', n=20, ex=.45, bevel=0)
g.prism('cheek', fillet([(-.125, .096), (-.262, .096), (-.262, .108), (-.25, .113), (-.135, .113), (-.125, .107)], .004, 3), .016, 'polymer', bevel=.0025, segs=2)
for zc in (-.15, -.235):
    g.cyl('cpost', (0, .088, zc), (0, .097, zc), .0042, 'steel', segs=12)
lathe2('cknob', [(0, 0), (0, .0065), (.008, .0065), (.009, 0)], 'parker', axis=((-.021, .085, -.19), (-.031, .085, -.19)), segs=16, rfn=knurl(6, .1))
g.prism('spacer', fillet([(-.372, .094), (-.38, .094), (-.38, -.097), (-.372, -.097)], .003, 2), .0215, 'anodized', bevel=.0008)
g.prism('buttpad', fillet([(-.38, .094), (-.392, .093), (-.396, .07), (-.396, -.075), (-.392, -.098), (-.38, -.099)], .006, 3), .023, 'rubber', bevel=.003, segs=2)
lathe2('monopod', [(0, .008), (.022, .008), (.024, .0065), (.026, 0)], 'parker', axis=((0, -.094, -.30), (0, -.12, -.30)), segs=16)
lathe2('mono_ring', [(0, .0105), (.007, .0105)], 'rubber', axis=((0, -.098, -.30), (0, -.105, -.30)), segs=16, rfn=knurl(9, .08), bevel=0)
lathe2('qd_rear', [(0, 0), (0, .0062), (.005, .0062), (.005, 0)], 'parker', axis=((.0205, -.08, -.33), (.0255, -.08, -.33)), segs=16)

# ======================================================================= scope: tube, bells, lenses, turrets, rings
sc = [(-.106, .0175), (-.104, .0205), (-.098, .0225), (-.072, .0225), (-.07, .0215), (-.06, .0215), (-.058, .0225), (-.042, .0225), (-.035, .0175), (-.03, .015),
      (.152, .015), (.17, .0235), (.18, .0265), (.262, .0275), (.27, .028), (.272, .0255), (.272, .023), (.266, .0225), (.266, .0)]
lathe2('scope', sc, 'scope', c=(0, SY), segs=40, bevel=.0005)
lathe2('lens_f', [(.2662, .0), (.2662, .0226)], 'lens', c=(0, SY), segs=40, bevel=0)
lathe2('eyepiece', [(-.1062, .0), (-.1062, .0176), (-.102, .0182), (-.102, .0)], 'lens', c=(0, SY), segs=32, bevel=0)
lathe2('mag_ring', [(-.068, .0225), (-.066, .0236), (-.050, .0236), (-.048, .0225)], 'rubber', c=(0, SY), segs=40, rfn=knurl(14, .025), bevel=0)
lathe2('eyecup', [(-.098, .0226), (-.096, .0234), (-.082, .0234), (-.08, .0226)], 'rubber', c=(0, SY), segs=40, bevel=0)
se_zloft('saddle', [(.04, .012, .012, SY, 0), (.046, .0185, .0185, SY, 0), (.094, .0185, .0185, SY, 0), (.1, .012, .012, SY, 0)], 'scope', n=24, ex=.3)
lathe2('t_elev_base', [(0, .0095), (.004, .0095)], 'scope', axis=((0, SY + .017, .07), (0, SY + .021, .07)), segs=24)
lathe2('t_elev', [(0, .011), (.009, .011), (.0095, .0105), (.0095, 0)], 'scope', axis=((0, SY + .021, .07), (0, SY + .0305, .07)), segs=32, rfn=knurl(16, .045))
lathe2('t_wind_base', [(0, .0095), (.004, .0095)], 'scope', axis=((-.017, SY, .07), (-.021, SY, .07)), segs=24)
lathe2('t_wind', [(0, .0105), (.008, .0105), (.009, .0095), (.009, 0)], 'scope', axis=((-.021, SY, .07), (-.03, SY, .07)), segs=32, rfn=knurl(16, .045))
lathe2('t_par', [(0, .0085), (.009, .0085), (.0095, .0075), (.0095, 0)], 'scope', axis=((.017, SY, .07), (.0265, SY, .07)), segs=24, rfn=knurl(16, .045))
for k in range(12):      # elevation index marks (white)
    a = 2 * PI * k / 12
    g.box('emk', (.0108 * math.sin(a), SY + .0282, .07 + .0108 * math.cos(a)), (.0004, .0013, .0004), 'paint_wht', bevel=0)
g.box('wmk', (-.0262, SY + .0105, .07), (.003, .0003, .0004), 'paint_wht', bevel=0)
for zr in (.02, .12):
    lathe2('ring', [(zr - .008, .0152), (zr - .008, .0172), (zr - .006, .0186), (zr + .006, .0186), (zr + .008, .0172), (zr + .008, .0152)],
           'scope', c=(0, SY), segs=32, loop=True, bevel=.0004)
    g.loft('rbase', [(zr - .008, fillet([(-.012, .109), (.012, .109), (.0095, .128), (-.0095, .128)], .002, 2)),
                     (zr + .008, fillet([(-.012, .109), (.012, .109), (.0095, .128), (-.0095, .128)], .002, 2))], 'scope', bevel=.0006, segs=1)
    rbox('rclamp', (.0135, .106, zr), (.006, .012, .014), 'scope', r=.002)
    g.screw('rcs', (.0165, .106, zr), (1, 0, 0), .0032, 'steel', h=.0016)
    for s in (1, -1):
        g.screw('rtop', (s * .012, SY + .0168, zr), (s * .55, 1, 0), .0022, 'steel')

# ======================================================================= bipod (folded under the forend)
g.pivot('bipod', (0, .035, .38))
rbox('bip_mount', (0, .036, .38), (.026, .016, .022), 'parker', r=.003)
rbox('bip_yoke', (0, .033, .38), (.036, .01, .016), 'parker', r=.003, node='bipod')
g.cyl('bip_pin', (-.02, .033, .38), (.02, .033, .38), .0035, 'steel', segs=12, node='bipod')
lathe2('bip_knob', [(0, 0), (0, .006), (.007, .006), (.008, 0)], 'parker', axis=((0, .028, .385), (0, .018, .385)), segs=14, node='bipod', rfn=knurl(5, .1))
for s, pn in ((1, 'bipod_l'), (-1, 'bipod_r')):
    x = s * .013
    g.pivot(pn, (x, .035, .38)); g.nest(pn, 'bipod')
    g.cyl('leg_up', (x, .033, .388), (x, .031, .505), .0062, 'parker', segs=14, node=pn)
    g.cyl('leg_lo', (x, .031, .49), (x, .030, .578), .0046, 'steel', segs=12, node=pn)
    lathe2('foot', [(0, 0), (0, .0062), (.006, .0065), (.009, .004), (.009, 0)], 'rubber', axis=((x, .030, .576), (x, .030, .585)), segs=14, node=pn)
    lathe2('leg_col', [(0, .0072), (.008, .0072)], 'parker', axis=((x, .031, .49), (x, .031, .498)), segs=14, node=pn)

# ======================================================================= sockets (= G.gunModels.k14.pt)
g.anchor('mz', (0, BY, .95))
g.anchor('h2', (0, -.01, .3))
g.anchor('eye_rear', (0, SY, -.1))
g.anchor('eye_front', (0, SY, .27))
g.anchor('gl', (0, .17, .05))
g.anchor('bip', (0, .035, .38))
g.anchor('butt', (0, 0, -.38))

g.finish()
K.run(g, lod=dict(target=1800))      # k14_lod1: one static mesh in the rest pose
