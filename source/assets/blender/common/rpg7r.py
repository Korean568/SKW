# rpg7r.py — PG-7V rocket for the RPG-7: sustainer tail with nozzle ring, olive warhead (ogive + cone), piezo nose probe,
# six stabiliser fins (deployed). Used loaded (parented to common/rpg7 node 'rocket', fins hidden) and in flight (mod_arms).
# games: skw
# budget: 4000 0.12
# maps: 512
# Frame: origin = rocket base (the plane that sits at the RPG-7 muzzle when loaded), +Z nose, +Y up. Metres.
# Empties pt_* = G.gunModels.rpg7r.pt (source/mod_guns.js "R.rpg7r = {", checked by check.js through rpg7r.anchors.json): pt_mz = nose tip.
# Nodes: body (tail inside the launcher tube when loaded, z -.16..0; warhead z 0..+.393)
#        fins  six stabiliser fins around the tail (z -.15..-.10): hide while loaded, show in flight (pivot = base)
# Ported from the scratch asset pass ($S/assets/guns/src/rpg7.py rocket()) onto lib/skw3.py.
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import bmesh
from mathutils import Vector
import skw3 as K
from skw3 import g2b, PI

g = K.Kit('rpg7r', detail=.8)


def lathe2(name, prof, mat, c=(0, 0), axis=None, segs=24, node='body', bevel=.0006, bsegs=1, rfn=None, loop=False, phase=None):
    """revolve prof [(t, r)] about an axis through (c.x, c.y) along +Z, or along axis=(a, b) (t measured from a); r == 0 -> pole"""
    if axis is None: A, W = Vector((c[0], c[1], 0)), Vector((0, 0, 1))
    else: A = Vector(axis[0]); W = (Vector(axis[1]) - A).normalized()
    up = Vector((0, 1, 0)) if abs(W.y) < .9 else Vector((1, 0, 0))
    U = up.cross(W).normalized(); V = W.cross(U)
    n = g._segs(segs, rfn is None)
    ph = PI / n if phase is None else phase
    bm = bmesh.new(); R = []
    for (t, r) in prof:
        if r <= 1e-7: R.append([bm.verts.new(g2b(A + W * t))]); continue
        R.append([bm.verts.new(g2b(A + U * (r * math.cos(ph + 2 * PI * i / n)) + V * (r * math.sin(ph + 2 * PI * i / n)) + W * t)) for i in range(n)])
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


g.define('khaki', 'olive', c=(.085, .09, .05), r=.55, wa=.5)
g.define('band_y', 'paint_red', c=(.55, .4, .03), r=.5)

# ======================================================================= sustainer: tail, nozzle ring, neck
z0 = 0.0
lathe2('rk_tail', [(z0 - .16, 0), (z0 - .16, .012), (z0 - .155, .0165), (z0, .0185)], 'parker', segs=24)
lathe2('rk_neck', [(z0, .0185), (z0 + .004, .0195), (z0 + .085, .0198), (z0 + .09, .0205), (z0 + .1, .0205)], 'parker', segs=28, bevel=.0004)
for k in range(6):       # sustainer nozzles around the neck
    a = 2 * PI * k / 6 + PI / 6
    p = Vector((.0205 * math.sin(a) * .98, .0205 * math.cos(a) * .98, z0 + .06))
    d = Vector((math.sin(a), math.cos(a), -.66)).normalized()
    lathe2('rk_noz', [(0, .0032), (.003, .0032), (.003, .0018), (.0005, .0018), (.0005, 0)], 'steel', axis=(p, p + d * .003), segs=10, bevel=0)
lathe2('rk_band', [(z0 + .02, .0201), (z0 + .03, .0201)], 'steel', segs=28, bevel=0)

# ======================================================================= warhead (olive), black body band, yellow HEAT band, nose probe
wh = [(z0 + .095, .0205), (z0 + .1, .022), (z0 + .12, .03), (z0 + .14, .0365), (z0 + .16, .0405), (z0 + .185, .0425), (z0 + .205, .0425),
      (z0 + .215, .0418), (z0 + .225, .041), (z0 + .29, .0300), (z0 + .35, .0145), (z0 + .362, .0105), (z0 + .368, .009)]
lathe2('rk_warhead', wh, 'khaki', segs=40, bevel=.0004)
lathe2('rk_ring', [(z0 + .2045, .0428), (z0 + .2155, .0428)], 'paint_blk', segs=40, bevel=0)
lathe2('rk_yband', [(z0 + .232, .0396), (z0 + .24, .0384)], 'band_y', segs=40, bevel=0)
lathe2('rk_tip', [(z0 + .366, .0092), (z0 + .37, .0085), (z0 + .375, .0072), (z0 + .378, .0072), (z0 + .382, .0058), (z0 + .388, .0045),
                  (z0 + .392, .0028), (z0 + .393, 0)], 'steel', segs=20, bevel=0)

# ======================================================================= stabiliser fins (deployed) — node fins
g.pivot('fins', (0, 0, 0))
for k in range(6):
    a = 2 * PI * k / 6
    ca, sa = math.cos(a), math.sin(a)
    q = [(.012 * sa + r * sa, .012 * ca + r * ca, z0 + zz) for (r, zz) in [(.0, -.15), (.055, -.13), (.058, -.105), (.0, -.10)]]
    nrm = (ca, -sa, 0)
    rows = [[(p[0] + nrm[0] * s, p[1] + nrm[1] * s, p[2]) for p in q] for s in (-.0008, .0008)]
    bm = bmesh.new()
    A = [bm.verts.new(g2b(p)) for p in rows[0]]; B = [bm.verts.new(g2b(p)) for p in rows[1]]
    bm.faces.new(A); bm.faces.new(B[::-1])
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((A[i], A[j], B[j], B[i]))
    g._mk('fin', bm, 'parker', 'fins', 0, 1)

# ======================================================================= socket (= G.gunModels.rpg7r.pt)
g.anchor('mz', (0, 0, .39))

g.finish()
K.run(g, bake_kw=dict(edge_r=.0008, cav_d=.003, ao_d=.02))
