# rpg7.py — RPG-7V launcher with the PGO-7 optic (left), wooden heat shield and grips, iron sights. Launcher only: the PG-7V
# rocket is its own asset common/rpg7r (check.js wants pt_mz at the +Z front of the bbox, which a loaded rocket would break).
# games: skw
# budget: 14000 0.4
# maps: 1k
# Frame (bone 17, arms.md §8.4): origin = right-fist centre on the trigger grip, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.rpg7.pt (source/mod_guns.js "R.rpg7 = D(", checked by check.js through rpg7.anchors.json).
# Reference (mod_guns.js R.rpg7 / arms.md §2.5): tube axis y .085, z -.74 (venturi) .. +.21 (muzzle); wooden heat shield
# z -.569..-.226 r .0385; rear grip at z -.15 (h2); PGO-7 on the LEFT (x .06, axis y .165, eyecup to z -.205 = pt_opt).
# Nodes:
#   rocket    EMPTY (no mesh) at the muzzle (0,.085,.21) = pt_rkt: P11 parents a clone of common/rpg7r here while loaded
#             (rpg7r origin = rocket base, +Z nose; hide its 'fins' node while it sits in the tube)
#   trigger   rotates about X through (0,.022,.03)
# Ported from the scratch asset pass ($S/assets/guns/src/rpg7.py, lib_gun API) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import bmesh
from mathutils import Vector
import skw3 as K
from skw3 import fillet, g2b, PI

g = K.Kit('rpg7', detail=.8)
TY = .085     # tube axis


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

def rbox(name, c, size, mat, r=0.0, node='body', bevel=.0006, segs=1):
    """box from full sizes; r rounds the corners of its side (zy) profile"""
    x, y, z = c; sx, sy, sz = size
    if r <= 0: return g.box(name, c, (sx / 2, sy / 2, sz / 2), mat, node=node, bevel=bevel, segs=segs)
    pr = fillet([(z - sz / 2, y - sy / 2), (z + sz / 2, y - sy / 2), (z + sz / 2, y + sy / 2), (z - sz / 2, y + sy / 2)], r, 2)
    return g.prism(name, pr, 0, mat, xs=(x - sx / 2, x + sx / 2), node=node, bevel=bevel, segs=segs)

def knurl(k, a): return lambda th, t, r: r * (1 - a * abs(math.sin(k * th)))


g.define('tube_green', 'painted_steel', c=(.045, .052, .036), r=.5, wa=.7)
g.define('webbing', 'canvas', c=(.05, .055, .036))

# ======================================================================= launch tube with the rear venturi bell and muzzle ring
tp = [(-.74, .0395), (-.74, .045), (-.737, .047), (-.728, .0465), (-.72, .042), (-.69, .035), (-.66, .031), (-.62, .0285), (-.6, .028), (-.585, .028),
      (-.58, .027), (.198, .026), (.2, .028), (.21, .028), (.21, .0215), (.17, .0205), (-.70, .0205), (-.735, .0375)]
lathe2('tube', tp, 'tube_green', c=(0, TY), segs=40, loop=True, bevel=.0005)
lathe2('venturi_rim', [(-.7412, .0442), (-.7412, .0476), (-.7335, .0476), (-.7335, .0442)], 'steel', c=(0, TY), segs=40, loop=True, bevel=.0003)
for zb in (-.598, -.205):
    lathe2('band', [(zb, .028), (zb, .0292), (zb + .009, .0292), (zb + .009, .028)], 'parker', c=(0, TY), segs=40, loop=True, bevel=.0003)

# ======================================================================= wooden heat shield (two halves) + steel clamp bands
hs = [(-.569, .029), (-.566, .036), (-.546, .0385), (-.456, .0375), (-.437, .0372), (-.437, .0355), (-.423, .0355), (-.423, .0372), (-.336, .0368),
      (-.246, .0375), (-.231, .036), (-.226, .029)]
sh = lathe2('heatshield', hs, 'wood', c=(0, TY), segs=40, bevel=.0008)
g.cut_many(sh, [g.box('cut', (s * .039, TY, -.4), (.003, .0008, .18), 'wood') for s in (1, -1)])     # seam between the two halves
for z0, z1 in ((-.574, -.562), (-.437, -.423), (-.232, -.22)):
    lathe2('hsband', [(z0, .0362), (z0 + .001, .0395), (z1 - .001, .0395), (z1, .0362)], 'parker', c=(0, TY), segs=40, bevel=.0003)
    rbox('hsclamp', (-.036, TY - .022, (z0 + z1) / 2), (.008, .012, z1 - z0 + .004), 'parker', r=.002)
    g.screw('hscs', (-.040, TY - .022, (z0 + z1) / 2), (-1, 0, 0), .0022, 'steel')

# ======================================================================= fire-control group, trigger grip (right fist at the origin), rear grip (h2)
g.prism('fcg', fillet([(-.045, .029), (.05, .029), (.058, .045), (.05, .064), (-.04, .064), (-.05, .05)], .004, 3), .0125, 'parker', bevel=.0008)
for zs in (-.03, .035):
    g.screw('fcs', (-.0125, .055, zs), (-1, 0, 0), .0022, 'steel')
lathe2('safety', [(0, .004), (.004, .004), (.005, 0)], 'steel', axis=((-.0125, .045, -.012), (-.018, .045, -.012)), segs=12, bevel=0)
lathe2('safety_l', [(0, .004), (.004, .004), (.005, 0)], 'steel', axis=((.0125, .045, -.012), (.018, .045, -.012)), segs=12, bevel=0)
rbox('hammer', (0, .068, -.035), (.012, .01, .03), 'parker', r=.003)
for zc in (-.04, .045):
    lathe2('tclamp', [(zc - .006, .0262), (zc - .006, .0285), (zc + .006, .0285), (zc + .006, .0262)], 'parker', c=(0, TY), segs=40, loop=True, bevel=.0003)
fg = [(.045, .016, .021, 0, .004), (.03, .0155, .022, 0, .002), (.0, .016, .022, 0, -.002), (-.03, .0162, .0225, 0, -.004), (-.06, .016, .022, 0, -.004),
      (-.09, .0155, .0215, 0, -.005), (-.108, .0148, .021, 0, -.006), (-.116, .0125, .0175, 0, -.006)]
se_vloft('grip_front', fg, 'wood', n=20, ex=.6, bevel=0)
se_vloft('grip_rear', [(r[0] + .01, r[1], r[2], 0, r[4] - .15) for r in fg[1:]], 'wood', n=20, ex=.6, bevel=0)
g.prism('rear_block', fillet([(-.175, .052), (-.125, .052), (-.125, .064), (-.175, .064)], .003, 2), .012, 'parker', bevel=.0006)
for zc, yb in ((.0, -.116), (-.15, -.106)):
    lathe2('gcap', [(0, .0), (0, .012), (.004, .0135), (.006, .012), (.006, 0)], 'parker', axis=((0, yb + .004, zc - .006), (0, yb - .002, zc - .006)), segs=16)
g.pivot('trigger', (0, .022, .03))
g.prism('trigger', fillet([(.0245, .028), (.0285, .012), (.0245, -.001), (.016, -.0085), (.0115, -.0055), (.019, .0005), (.0225, .012), (.019, .028)],
                          [0, .004, .004, .002, .002, .004, .004, 0], 3), .0028, 'steel', node='trigger', bevel=.0004)
g.tube('guard', [(0, .03, .062), (0, .006, .064), (0, -.006, .05), (0, -.008, .02), (0, .005, .008)], .0032, 'parker', res=6, smooth_path=True)

# ======================================================================= iron sights: folding front post (z .18) + rear leaf (z .02)
g.prism('fsight_base', fillet([(.165, .112), (.195, .112), (.192, .121), (.168, .121)], .002, 2), .009, 'parker', bevel=.0005)
g.prism('fsight', fillet([(.176, .118), (.186, .118), (.184, .15), (.178, .15)], .0012, 2), .0028, 'parker', bevel=.0004)
g.cyl('fs_pin', (-.01, .116, .18), (.01, .116, .18), .0028, 'steel', segs=10)
g.prism('rsight', fillet([(.008, .11), (.038, .11), (.036, .124), (.012, .135), (.008, .132)], .002, 2), .008, 'parker', bevel=.0005)
g.box('rnotch', (0, .133, .012), (.004, .002, .0015), 'parker', bevel=.0003)

# ======================================================================= PGO-7 optic on the LEFT (+X) + side mount
ox, oy = .06, .165
rbox('mount_rail', (.031, .094, -.12), (.012, .016, .08), 'parker', r=.003)
g.prism('bracket', fillet([(-.15, .086), (-.09, .086), (-.09, .154), (-.15, .154)], .004, 2), 0, 'parker', xs=(ox - .029, ox - .015), bevel=.0007)
lathe2('pgo_body', [(-.172, .0145), (-.17, .0165), (-.166, .0195), (-.078, .0195), (-.075, .0205), (-.07, .0225), (-.046, .0225), (-.043, .019), (-.043, .0)],
       'paint_blk', c=(ox, oy), segs=36, bevel=.0005)
lathe2('pgo_lens', [(-.0428, 0), (-.0428, .0162)], 'lens', c=(ox, oy), segs=32, bevel=0)
lathe2('eyecup', [(-.205, .0), (-.205, .0155), (-.204, .0205), (-.2, .0215), (-.19, .019), (-.178, .016), (-.17, .015), (-.17, 0)], 'rubber', c=(ox, oy), segs=32, bevel=0)
lathe2('elev_knob', [(0, 0), (0, .0078), (.012, .0078), (.014, .0068), (.014, 0)], 'paint_blk', axis=((ox, oy + .016, -.12), (ox, oy + .03, -.12)), segs=20,
       rfn=knurl(10, .07))
lathe2('side_knob', [(0, 0), (0, .007), (.009, .007), (.01, 0)], 'paint_blk', axis=((ox + .018, oy, -.105), (ox + .028, oy, -.105)), segs=18, rfn=knurl(9, .07))
lathe2('lamp_cap', [(0, 0), (0, .0055), (.009, .0055), (.01, 0)], 'paint_blk', axis=((ox, oy - .018, -.13), (ox, oy - .028, -.13)), segs=16)
for zs in (-.14, -.1):
    g.screw('brs', (ox - .0145, .11, zs), (1, 0, 0), .0025, 'steel')
lathe2('clamp_lever', [(0, .0045), (.03, .0035), (.032, 0)], 'parker', axis=((.037, .094, -.1), (.055, .07, -.1)), segs=10)

# ======================================================================= sling (left side) with swivels
def sling_path(n=40):
    P = [Vector(p) for p in [(.033, .07, -.42), (.042, -.02, -.36), (.044, -.075, -.22), (.042, -.07, -.05), (.04, -.02, .1), (.034, .07, .16)]]
    def cr(i, t):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[min(i + 1, len(P) - 1)], P[min(i + 2, len(P) - 1)]
        return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
    return [cr(min(int(k / n * (len(P) - 1)), len(P) - 2), k / n * (len(P) - 1) - min(int(k / n * (len(P) - 1)), len(P) - 2)) for k in range(n + 1)]
S = sling_path()
rows = []
for k, p in enumerate(S):
    tg = (S[min(k + 1, len(S) - 1)] - S[max(k - 1, 0)]).normalized()
    side = Vector((1, 0, 0)); side = (side - tg * side.dot(tg)).normalized(); nr = tg.cross(side)
    rows.append([(p + side * a + nr * b) for (a, b) in ((-.0018, -.015), (.0018, -.015), (.0018, .015), (-.0018, .015))])
bm = bmesh.new()
RV = [[bm.verts.new(g2b(q)) for q in r] for r in rows]
for a, b in zip(RV, RV[1:]):
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((a[i], a[j], b[j], b[i]))
bm.faces.new(RV[0]); bm.faces.new(RV[-1][::-1])
g._mk('sling', bm, 'webbing', 'body', 0, 1)
for zs in (-.42, .16):
    g.ring('swivel', (.031, .07, zs), 'x', .007, .0018, 'steel', segs=14, rsegs=6)

# ======================================================================= sockets (= G.gunModels.rpg7.pt) + rocket socket
g.anchor('mz', (0, TY, .21))
g.anchor('h2', (0, -.045, -.152))
g.anchor('eye_rear', (0, .165, -.2))
g.anchor('eye_front', (0, .165, -.045))
g.anchor('opt', (.06, .165, -.205))
g.anchor('rkt', (0, TY, .21))
g.anchor('gl', (0, .12, -.3))
g.anchor('butt', (0, 0, -.74))
g.empty('rocket', (0, TY, .21))

g.finish()
K.run(g, lod=dict(target=1500))      # rpg7_lod1: one static mesh in the rest pose
