# village_props.py — SKW story 2 village props (mod_village.js): the well (우물, gy(-9.6, 9.4), ROUND .95) and the wooden utility pole
# (전봇대 P1..P4).  Geometry only: no bake, no UVs, no images.  One glTF material 'village_props', drawn with the village.wall material.
# COLOR_0 per corner = R damp / grime (stone, mortar, tin) or the radial fraction on a cut end (0 pith .. 1 bark) · G surface kind / 15 ·
# B per-piece random · A grain axis of the piece (0 = x, .5 = y, 1 = z; wood, rope).
#   kinds (shared with skw/village_wall): 4 field stone  6 hewn wood (well frame)  7 weathered pole wood  8 end grain  9 rusty iron
#          10 rope  11 porcelain  12 galvanised tin  13 lime mortar  14 well water
# games: skw
# budget: 9000 0.05
# maps: 512
# Nodes (EMPTY at the code's local origin + '<node>_mesh'); engine frame = the code's instance frame: +X, +Y up, +Z; origin = gy() ground point.
#   well  fieldstone ring (outer r ~.83, inner ~.62, cap slabs to y ~.86) on a lime-mortar core, dark water at y .12, two crossed A-frames at
#         x +-.95 (feet z +-.42) carrying a log crossbeam at y 2.10, iron-strapped pulley at y 1.86, rope to a hanging tin bucket and to a
#         cleat on the +x front leg, worn flagstones and a standing slab (local -z) round it.  Everything inside the code's ROUND (.95) or flat.
#   pole  tapered creosoted log (r .145 at the ground -> .092 at the top, y -.3 .. 7.42, sloped top cut) with two long drying checks, cross-arm
#         at y 6.98 let into a gain on the +z face (z .11), two flat iron braces, through-bolts, porcelain pin insulators whose wire groove is
#         at (+-.6, 7.08, .11) (the code's wire ends), step bolts, a tin number plate, a guy wire to an anchor at (0, 0, -2.7).
import os, sys, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh
from mathutils import Vector, Matrix, noise

KIND = {'stone': 4, 'wood': 6, 'pwood': 7, 'end': 8, 'iron': 9, 'rope': 10, 'porc': 11, 'tin': 12, 'mortar': 13, 'water': 14}
KN = 15.0
PI = math.pi
L = lambda a, b, t: a + (b - a) * t
META = {}                     # object name -> (axis code 0..1, piece random)
RNG = random.Random(29)


def tag(ob, ax=.5, pid=None):
    META[ob.name] = (ax, RNG.random() * .8 + .1 if pid is None else pid)
    return ob


def axis_code(d):
    d = Vector(d); a = [abs(d.x), abs(d.y), abs(d.z)]
    return (0.0, .5, 1.0)[a.index(max(a))]


def frames(pts):
    """parallel-transport frames (N, B) along a polyline of engine points"""
    P = [Vector(p) for p in pts]; n = len(P); T = []
    for i in range(n):
        T.append((P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized())
    up = Vector((0, 1, 0)) if abs(T[0].y) < .9 else Vector((0, 0, 1))
    N = T[0].cross(up).normalized(); out = []
    for t in T:
        N = (N - t * N.dot(t)).normalized(); out.append((N, t.cross(N)))
    return P, out


def logm(g, pts, sec, mat, node, endmat='end', caps=(True, True), post=None, smooth=True, angle=62, ax=None):
    """log / timber / rod along engine points; sec(i) -> [(theta, radius), ...] (same count every ring); post(i, k, q) -> q.
    Caps are fans round a centre vertex: corner attribute 'rad' = 0 at the pith .. 1 at the rim (end-grain rings in the shader)."""
    P, F = frames(pts)
    bm = bmesh.new(); lay = bm.loops.layers.float.new('rad'); rings = []
    for i, p in enumerate(P):
        N, B = F[i]; ring = []
        for k, (th, r) in enumerate(sec(i)):
            q = p + N * (r * math.cos(th)) + B * (r * math.sin(th))
            if post: q = post(i, k, q)
            ring.append(bm.verts.new(K.g2b(q)))
        rings.append(ring)
    m = len(rings[0]); faces = []
    for i in range(len(rings) - 1):
        for k in range(m):
            kk = (k + 1) % m
            faces.append(bm.faces.new((rings[i][k], rings[i][kk], rings[i + 1][kk], rings[i + 1][k])))
    for f in faces:
        for lp in f.loops: lp[lay] = 1.0
    for ci, (ring, rev) in enumerate(((rings[0], True), (rings[-1], False))):
        if not caps[ci]: continue
        c = bm.verts.new(sum((v.co for v in ring), Vector()) / m)
        for k in range(m):
            a, b = ring[k], ring[(k + 1) % m]
            f = bm.faces.new((c, b, a) if rev else (c, a, b)); f.material_index = 1
            for lp in f.loops: lp[lay] = 0.0 if lp.vert is c else 1.0
    ob = g._mk('g', bm, mat, node, 0.0, 1, smooth=smooth, angle=angle)
    ob.data.materials.append(g.mat(endmat))
    return tag(ob, axis_code(P[-1] - P[0]) if ax is None else ax)


def circ(r, n, a0=0.0, jit=0.0, seed=0):
    return lambda i: [(a0 + 2 * PI * k / n, r(i) * (1 + jit * noise.noise(Vector((k * .9, i * .7, seed)))) if callable(r) else r * (1 + jit * noise.noise(Vector((k * .9, i * .7, seed))))) for k in range(n)]


def rod(g, pts, r, node, mat='iron', n=4, caps=True):
    """thin round rod (n-sided, smooth all round)"""
    return logm(g, pts, circ(r, n, PI / n), mat, node, endmat=mat, caps=(caps, caps), angle=120)


def rope(g, pts, node, r=.0085):
    return logm(g, pts, circ(r, 4, PI / 4), 'rope', node, endmat='rope', angle=120)


def bar(g, a, b, w, t, node, mat='iron', up=(0, 0, 1)):
    """flat bar from a to b, width w (across, in the plane normal to up), thickness t (along up)"""
    a, b, up = Vector(a), Vector(b), Vector(up).normalized()
    d = (b - a); x = d.normalized(); u = (up - x * up.dot(x)).normalized(); s = x.cross(u)
    V = []
    for e in (a, b):
        for (p, q) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            V.append(e + s * (p * w / 2) + u * (q * t / 2))
    bm = bmesh.new(); vv = [bm.verts.new(K.g2b(v)) for v in V]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        bm.faces.new([vv[i] for i in f])
    return tag(g._mk('f', bm, mat, node, 0.0, 1, smooth=False), axis_code(d))


def nut(g, c, axis, r, h, node, n=6):
    a = Vector(axis).normalized(); c = Vector(c)
    return rod(g, [c - a * h / 2, c + a * h / 2], r, node, n=n)


def stone(g, c, r, seed, node, rot=0.0, sub=1, amp=.25, dress=None, bury=None, mat='stone', tilt=(0.0, 0.0)):
    """noisy icosphere (semi-axes r in its own frame: x tangent, y up, z out), turned rot about +Y then placed at c;
    dress(q) -> q flattens the exposed face, bury(q) -> True drops faces whose corners are all buried (in mortar or the ground)"""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    off = Vector((seed * 3.17, seed * 1.93, seed * 2.71)); cr, sr = math.cos(rot), math.sin(rot)
    Rt = Matrix.Rotation(tilt[0], 3, 'X') @ Matrix.Rotation(tilt[1], 3, 'Z')
    sr0 = random.Random(seed); Rs = Matrix.Rotation(sr0.uniform(0, 6.3), 3, 'X') @ Matrix.Rotation(sr0.uniform(0, 6.3), 3, 'Y') @ Matrix.Rotation(sr0.uniform(0, 6.3), 3, 'Z')
    eng = {}
    for v in bm.verts:                                            # a random turn first: the icosphere's 5/6-fold outline must not line up (honeycomb look)
        d = (Rs @ v.co).normalized(); k = 1 + amp * noise.noise(d * 1.7 + off) + .1 * noise.noise(d * 3.9 + off * 1.3)
        e = Rt @ Vector((d.x * k * r[0], d.z * k * r[1], -d.y * k * r[2]))
        q = Vector((c[0] + e.x * cr + e.z * sr, c[1] + e.y, c[2] - e.x * sr + e.z * cr))
        if dress: q = dress(q)
        eng[v] = q; v.co = K.g2b(q)
    if bury:
        dead = [f for f in bm.faces if all(bury(eng[v]) for v in f.verts)]
        bmesh.ops.delete(bm, geom=dead, context='FACES')
    return tag(g._mk('s', bm, mat, node, 0.0, 1, smooth=True, angle=89), .5, .1 + .8 * ((seed * .6180339) % 1))


def ringm(g, c, axis, R, r, mat, node, segs=10, ax=.5):
    ob = g.ring('l', c, axis, R, r, mat, node=node, segs=segs, rsegs=4)
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons)); ob.data.auto_smooth_angle = math.radians(120)
    return tag(ob, ax)


def ylathe(g, prof, mat, node, segs=16, c=(0, 0), deform=None):
    ob = g.ylathe('y', prof, mat, segs=segs, c=c, node=node, bevel=0.0, cap=False)
    if deform:
        for v in ob.data.vertices: v.co = K.g2b(deform(Vector(K.b2g(v.co))))
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons)); ob.data.auto_smooth_angle = math.radians(50)
    return tag(ob)


# ──────────────────────────────────────────── the well ────────────────────────────────────────────
RO, RI, RC_O, RC_I, TOP = .83, .615, .80, .645, .86


def well(g, node='well'):
    rng = random.Random(41)
    # lime-mortar core (closed ring): outer .80, inner .645, a rounded top under the cap slabs; the inside wall goes down to the water
    prof = [(-.14, RC_I), (-.14, RC_O), (.70, RC_O), (.75, .785), (.765, .72), (.75, .66), (.70, RC_I), (-.14, RC_I)]
    tag(g.ylathe('core', prof, 'mortar', segs=24, node=node, bevel=0.0, cap=False))
    ylathe(g, [(.0, 0.0), (.0, .66), (.12, .66), (.12, 0.0)], 'water', node, segs=16)
    # outer face: 3 courses of field stones, dressed flush (a little proud), the backs buried in the core
    def dress_o(q, s):
        rho = math.hypot(q.x, q.z); lim = RO + .014 * noise.noise(q * 7 + Vector((s, 0, 0)))
        if rho > lim: f = (lim + (rho - lim) * .3) / rho; q.x *= f; q.z *= f          # rounded field stone, only its crown worn back
        return q
    bury_o = lambda q: math.hypot(q.x, q.z) < RC_O - .012 or q.y < -.07
    k = 0
    for ci, (y0, y1) in enumerate(((-.07, .20), (.20, .47), (.47, .745))):
        a = rng.uniform(0, 2 * PI); a_end = a + 2 * PI - .05
        while a < a_end - .1:
            w = rng.uniform(.24, .44) if ci < 2 else rng.uniform(.2, .34)
            da = min(w / RO, a_end - a); h = (y1 - y0) * rng.uniform(.86, 1.0)
            ac = a + da / 2; yc = (y0 + y1) / 2 + rng.uniform(-.015, .015)
            stone(g, (math.sin(ac) * (RC_O + .01), yc, math.cos(ac) * (RC_O + .01)), (da * RO * .55, h * .56, .085), 600 + k, node, rot=ac,
                  amp=.2, dress=lambda q, s=k: dress_o(q, s), bury=bury_o, tilt=(rng.uniform(-.05, .05), rng.uniform(-.12, .12)))
            k += 1; a += da + rng.uniform(.008, .03)
    # inside, the top course only (seen from above; the shaft below is plain mortar going dark and wet)
    def dress_i(q, s):
        rho = math.hypot(q.x, q.z); lim = RI - .01 * noise.noise(q * 7 + Vector((s, 1, 0)))
        if rho < lim: f = (lim - (lim - rho) * .3) / max(rho, 1e-4); q.x *= f; q.z *= f
        return q
    bury_i = lambda q: math.hypot(q.x, q.z) > RC_I + .012
    a = rng.uniform(0, 2 * PI); a_end = a + 2 * PI - .05
    while a < a_end - .1:
        w = rng.uniform(.22, .34); da = min(w / RI, a_end - a); ac = a + da / 2
        stone(g, (math.sin(ac) * (RC_I - .01), .62, math.cos(ac) * (RC_I - .01)), (da * RI * .55, .1, .08), 700 + k, node, rot=ac + PI, amp=.2,
              dress=lambda q, s=k: dress_i(q, s), bury=bury_i)
        k += 1; a += da + rng.uniform(.01, .03)
    # cap slabs: worn flat tops (people lean and set buckets on them), slightly uneven heights
    n = 12; a0 = rng.uniform(0, 1)
    for i in range(n):
        ac = a0 + 2 * PI * (i + rng.uniform(-.08, .08)) / n; top = TOP + rng.uniform(-.012, .01)
        def dress_c(q, top=top, s=i):
            lim = top + .006 * noise.noise(q * 9 + Vector((0, s, 0)))
            if q.y > lim: q.y = lim + (q.y - lim) * .2
            return q
        stone(g, (math.sin(ac) * .725, top - .045, math.cos(ac) * .725), (2 * PI * .725 / n * .58, .065, .17), 760 + i, node, rot=ac, amp=.26,
              dress=dress_c, bury=lambda q: q.y < .745 and RC_I + .01 < math.hypot(q.x, q.z) < RC_O - .01, tilt=(rng.uniform(-.04, .04), rng.uniform(-.06, .06)))
    # worn flagstones round the ring (not on the A-frame feet), a big standing slab on the -z side, packing stones at the feet
    feet = [math.atan2(sx * .95, sz * .42) for sx in (1, -1) for sz in (1, -1)]
    a = .0; i = 0
    while a < 2 * PI - .25:
        w = rng.uniform(.34, .5); da = w / 1.1; ac = a + da / 2
        near_foot = any(abs((ac - f + PI) % (2 * PI) - PI) < .3 for f in feet)
        slab = abs((ac - PI + PI) % (2 * PI) - PI) < .5          # -z: the standing slab goes there
        if not near_foot and not slab and rng.random() < .85:
            top = rng.uniform(.018, .035); rr = rng.uniform(1.03, 1.12)
            stone(g, (math.sin(ac) * rr, top - .035, math.cos(ac) * rr), (w * .5, .05, rng.uniform(.17, .22)), 800 + i, node, rot=ac, amp=.24,
                  dress=lambda q, t=top: Vector((q.x, min(q.y, t + .004 * noise.noise(q * 11) + .15 * max(0.0, q.y - t)), q.z)), bury=lambda q: q.y < -.045)
            i += 1
        a += da + rng.uniform(.02, .06)
    stone(g, (0, -.01, -1.16), (.46, .07, .27), 850, node, amp=.16, dress=lambda q: Vector((q.x, min(q.y, .045 + .004 * noise.noise(q * 9)), q.z)),
          bury=lambda q: q.y < -.05)
    for j, (sx, sz) in enumerate((sx, sz) for sx in (1, -1) for sz in (1, -1)):
        for t in range(2):
            ang = rng.uniform(0, 2 * PI)
            stone(g, (sx * .95 + math.cos(ang) * .1, .0, sz * .43 + math.sin(ang) * .1), (.075, .05, .06), 870 + j * 2 + t, node, rot=ang, amp=.3,
                  bury=lambda q: q.y < -.04)
    # A-frames: two crossed hewn legs per side, a tie, rope lashing at the crotch
    sq = lambda r0, r1, n=8, seed=0: (lambda i, n=n: [(PI / n + 2 * PI * kk / n, L(r0, r1, i / 5.0) * (1 + .06 * noise.noise(Vector((kk, i, seed))))) for kk in range(n)])
    for s in (1, -1):
        for zz in (.42, -.42):
            a, b = Vector((s * .95, -.14, zz)), Vector((s * .95, 2.07, math.copysign(.035, zz)))      # legs meet under the beam
            pts = [a.lerp(b, t) + Vector((.012 * math.sin(t * 3 + zz * 5 + s), 0, .01 * math.sin(t * 5 + s))) for t in (0, .2, .4, .6, .8, 1)]
            logm(g, pts, sq(.056, .046, 8, s * 3 + zz), 'wood', node)
        logm(g, [(s * .95 + .045 * s, .86, -.33), (s * .95 + .045 * s, .87, .33)], circ(.032, 7, 0, .05, s), 'wood', node)
        for dx in (-.035, .035):
            ringm(g, (s * .95 + dx, 2.075, 0), 'x', .082, .0095, 'rope', node)
    # crossbeam (log with bark-less hewn faces, cut ends visible) resting in the crotches
    logm(g, [(x, 2.10 + .012 * math.sin(x * 2.1), .004 * math.cos(x * 3)) for x in (-1.13, -.56, 0, .56, 1.13)],
         lambda i: [(PI / 9 + 2 * PI * kk / 9, .062 * (1 + .07 * noise.noise(Vector((kk * .8, i, 5))))) for kk in range(9)], 'wood', node)
    # pulley: iron strap round the beam, two cheek plates, grooved wooden sheave, axle bolt
    ringm(g, (0, 2.10, 0), 'x', .071, .0075, 'iron', node, segs=12, ax=0.0)
    for zc in (.029, -.029):
        bar(g, (0, 2.06, zc), (0, 1.83, zc), .045, .006, node, up=(0, 0, 1))
    tag(g.lathe('p', [(-.018, .088), (-.016, .1), (-.006, .086), (.006, .086), (.016, .1), (.018, .088)], 'wood', segs=14, c=(0, 1.86), node=node, bevel=0.0), 1.0)
    rod(g, [(0, 1.86, -.04), (0, 1.86, .04)], .009, node, n=6)
    nut(g, (0, 1.86, .038), (0, 0, 1), .014, .008, node)
    # rope: over the sheave, down to the bucket, the other strand to a cleat on the +x front leg, tail hanging
    RR = .094
    over = [(-RR * math.cos(t), 1.86 + RR * math.sin(t), 0) for t in (0.0, .5, 1.0, 1.57, 2.14, 2.64, PI)]
    rope(g, [(-RR, 1.27, 0), (-RR, 1.55, 0)] + over[:1] + over[1:-1] + [(RR, 1.86, 0)], node)
    lz = .42 - .385 * (1.02 + .14) / 2.21
    rope(g, [(RR, 1.86, 0), (.89, 1.04, lz)], node)
    ringm(g, (.95, 1.02, lz), 'y', .064, .0095, 'rope', node)
    rope(g, [(.99, 1.0, lz + .03), (1.0, .85, lz + .05), (.985, .68, lz + .06)], node)
    # tin bucket hanging from the rope: tapered, rolled rim, dented, wire bail, tilted a little on the bail
    bx = -RR; tilt = math.radians(5)
    dents = [(1.1, .86, .018, .05), (3.9, .97, .012, .04), (5.3, .8, .01, .035)]
    def bucket_def(q):
        lx, ly, lz2 = q.x - bx, q.y, q.z; th = math.atan2(lz2, lx); r = math.hypot(lx, lz2)
        d = 0.0
        for (a, yy, dd, ww) in dents:
            da = (th - a + PI) % (2 * PI) - PI
            d += dd * math.exp(-((da * .13) ** 2 + (ly - yy) ** 2) / (ww * ww))
        if r > 1e-4: lx *= (r - d) / r; lz2 *= (r - d) / r
        y0 = 1.05; yy = ly - y0                                   # tilt about the bail axis (x) through the ears
        lz3 = lz2 * math.cos(tilt) - yy * math.sin(tilt); yy2 = lz2 * math.sin(tilt) + yy * math.cos(tilt)
        return Vector((lx + bx, yy2 + y0, lz3))
    ylathe(g, [(.765, 0.0), (.765, .112), (.772, .116), (.9, .13), (1.034, .144), (1.044, .1505), (1.05, .143), (1.04, .139),
               (.9, .125), (.778, .109), (.778, 0.0)], 'tin', node, segs=16, c=(bx, 0), deform=bucket_def)
    for sx in (1, -1):
        bar(g, bucket_def(Vector((bx + sx * .147, 1.0, 0))), bucket_def(Vector((bx + sx * .147, 1.045, 0))), .022, .004, node, up=(1, 0, 0))
    bail = [(bx + .15 * math.cos(t), 1.04 + .225 * math.sin(t), 0) for t in (0.0, .5, 1.0, 1.35, 1.57, 1.79, 2.14, 2.64, PI)]   # hangs plumb
    rod(g, bail, .0035, node, n=4)


# ──────────────────────────────────────────── the pole ────────────────────────────────────────────
def pole(g, node='pole'):
    rng = random.Random(77)
    Y0, Y1, NR = -.3, 7.42, 14
    ys = [L(Y0, Y1, i / (NR - 1)) for i in range(NR)]
    ys[-1] = Y1
    rad = lambda y: .145 - .053 * (y - Y0) / (Y1 - Y0)
    checks = [(.7, .012, 1.0, 6.6), (3.4, .008, 2.2, 7.2)]       # centres stay between two of the 12 base angles (ring order fixed)       # (theta, depth, y0, y1): long drying checks, wandering a little
    def sec(i):
        y = ys[i]; out = []
        base = [2 * PI * k / 12 for k in range(12)]
        th_all = []
        for th in base: th_all.append((th, 0.0))
        for (tc, dep, a, b) in checks:
            tcy = tc + .12 * math.sin(y * .9 + tc)
            fd = dep * math.sin(PI * min(1, max(0, (y - a) / (b - a)))) ** .5
            w = .028 + fd * .6
            th_all += [(tcy - w, 0.0), (tcy, fd), (tcy + w, 0.0)]
        th_all.sort(key=lambda t: t[0])
        r0 = rad(y)
        for th, d in th_all:
            r = r0 * (1 + .035 * noise.noise(Vector((math.cos(th) * 2, y * .6, math.sin(th) * 2)))) - d
            out.append((th, r))
        return out
    # the ring vertex count must match: the 2 checks always add 3 verts each (depth 0 outside their span)
    def post(i, k, q):
        q = q + Vector((.025 * math.sin(ys[i] * .35), 0, .018 * math.sin(ys[i] * .21 + 1)))   # slight bow
        if i == NR - 1: q.y += .35 * (q.x - .025 * math.sin(ys[i] * .35))                   # sloped top cut (sheds rain)
        return q
    logm(g, [(0, y, 0) for y in ys], sec, 'pwood', node, caps=(False, True), post=post, angle=60, ax=.5)
    bow = lambda y: Vector((.025 * math.sin(y * .35), 0, .018 * math.sin(y * .21 + 1)))
    pr = lambda y: rad(y)
    # cross-arm: squared timber let into a gain on the +z face, y 6.98, x +-.8
    YA, ZA = 6.98, .11
    ha, hb, ch = .043, .046, .011                                 # half depth (z, frame N) · half height (y, frame -B) · arris chamfer
    pts8 = [(ha, hb - ch), (ha - ch, hb), (-(ha - ch), hb), (-ha, hb - ch), (-ha, -(hb - ch)), (-(ha - ch), -hb), (ha - ch, -hb), (ha, -(hb - ch))]
    pol = sorted(((math.atan2(-y, z) % (2 * PI), math.hypot(z, y)) for z, y in pts8))
    sqs2 = lambda i: [(t, r * (1 + .025 * noise.noise(Vector((t * 2, i, 9))))) for t, r in pol]
    c = bow(YA)
    logm(g, [(x + c.x, YA + .006 * math.sin(x * 4), ZA + c.z) for x in (-.8, -.4, 0, .4, .8)], sqs2, 'pwood', node, angle=40, ax=0.0)
    # braces: flat iron straps from the arm underside to the pole front, bolts
    for s in (1, -1):
        a = Vector((s * .42 + c.x, YA - .03, ZA + c.z + .046)); b = bow(6.52) + Vector((s * .02, 6.52, pr(6.52) - .004))
        bar(g, a, b, .032, .006, node, up=(0, 0, 1))
        nut(g, a + Vector((0, 0, .008)), (0, 0, 1), .011, .01, node)
        nut(g, b + Vector((0, 0, .006)), (0, 0, 1), .011, .01, node)
    cb = bow(YA)
    rod(g, [(cb.x, YA, -pr(YA) - .03), (cb.x, YA, ZA + .065)], .008, node, n=6)
    for zc, r in ((ZA + .05, .018), (-pr(YA) - .012, .02)):
        tag(bar(g, (cb.x, YA, zc - .003), (cb.x, YA, zc + .003), .05, .05, node, up=(0, 1, 0)), 1.0)
        nut(g, (cb.x, YA, zc + (.008 if zc > 0 else -.008)), (0, 0, 1), .014, .012, node)
    # pins + porcelain insulators: wire groove (neck) centred on y 7.08 at x +-.6, z ZA
    for s in (1, -1):
        x = s * .6 + c.x
        rod(g, [(x, YA + .03, ZA + c.z), (x, 7.05, ZA + c.z)], .009, node, n=6)
        ylathe(g, [(7.03, .0), (7.03, .04), (7.036, .064), (7.05, .058), (7.066, .042), (7.073, .033), (7.087, .033),
                   (7.099, .042), (7.124, .039), (7.145, .02), (7.152, 0.0)], 'porc', node, segs=10, c=(x, ZA + c.z))
        ringm(g, (x, 7.08, ZA + c.z), 'y', .034, .0022, 'iron', node)
    # step bolts (alternate sides), a tin number plate, a few nails
    for j, y in enumerate((2.9, 3.35, 3.8, 4.25, 4.7, 5.15)):
        s = 1 if j % 2 else -1; b = bow(y); r = pr(y)
        rod(g, [(b.x + s * (r - .03), y, b.z), (b.x + s * (r + .13), y, b.z), (b.x + s * (r + .15), y + .035, b.z)], .009, node, n=5)
    b = bow(1.85); r = pr(1.85)
    bar(g, (b.x - .05, 1.85, b.z + r - .006), (b.x + .05, 1.85, b.z + r - .006), .12, .004, node, mat='tin', up=(0, 0, 1))
    for (dx, dy) in ((-.038, .045), (.038, -.045)):
        nut(g, (b.x + dx, 1.85 + dy, b.z + r + .004), (0, 0, 1), .005, .004, node)
    # guy wire: collar round the pole under the arm, wire to an anchor rod at (0, 0, -2.7), a porcelain strain insulator, anchor stones
    yg = 6.72; bg = bow(yg); rg = pr(yg)
    ringm(g, (bg.x, yg, bg.z), 'y', rg + .006, .006, 'iron', node, segs=12)
    A = Vector((0, .2, -2.62)); top = Vector((bg.x, yg - .02, bg.z - rg - .004))
    m = top.lerp(A, .62)
    rod(g, [top, m + (top - A).normalized() * .05], .005, node, n=4)
    rod(g, [m - (top - A).normalized() * .05, A], .005, node, n=4)
    d = (top - A).normalized()
    tag(stone(g, tuple(m), (.03, .028, .03), 900, node, mat='porc', amp=.1), .5)
    rod(g, [A, A - d * .55], .011, node, n=5)
    for j in range(3):
        ang = j * 2.1 + .4
        stone(g, (math.cos(ang) * .14, .0, -2.72 + math.sin(ang) * .12), (.09, .05, .08), 910 + j, node, rot=ang, amp=.3, bury=lambda q: q.y < -.04)


# ──────────────────────────────────────────── kinds -> COLOR_0 ────────────────────────────────────────────
def damp(node, p, kk):
    x, y, z = p
    n = noise.noise(Vector((x * 3.1, y * 2.2, z * 3.1)))
    if node == 'well':
        if kk == KIND['mortar'] and math.hypot(x, z) < RC_I + .02: return max(0.0, min(1.0, .9 - (y - .12) * 1.1 + .15 * n))   # the shaft: wet low down
        if kk == KIND['tin']: return max(0.0, min(1.0, .6 - (y - .77) * 2.5 + .3 * n))
        if kk == KIND['stone'] and y < .07: return max(0.0, min(1.0, .2 + .2 * n))                                         # flagstones: worn dry tops
        return max(0.0, min(1.0, .6 - y * 1.4 + .25 * n))
    if kk == KIND['pwood']: return max(0.0, min(1.0, .7 - y * .45 + .2 * n))
    return max(0.0, min(1.0, .5 - y * 2 + .25 * n))


def encode(g):
    one = bpy.data.materials.new('village_props'); one.use_nodes = True; one.use_backface_culling = True
    for node, ob in g.nodes.items():
        me = ob.data
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        names = [m.name.split('.')[0] if m else 'stone' for m in me.materials]
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        pid, axa, rad = me.attributes.get('pid'), me.attributes.get('ax'), me.attributes.get('rad')
        for p in me.polygons:
            nm = names[p.material_index] if p.material_index < len(names) else 'stone'
            kk = KIND.get(nm, 4)
            pv = pid.data[p.index].value if pid else .5
            av = axa.data[p.index].value if axa else .5
            for li in p.loop_indices:
                co = K.b2g(me.vertices[me.loops[li].vertex_index].co)
                r = rad.data[li].value if (rad and kk == KIND['end']) else damp(node, co, kk)
                ca.data[li].color = (r, kk / KN, pv, av)
        me.color_attributes.active_color = ca
        try: me.color_attributes.render_color_index = me.color_attributes.find('Col')
        except Exception: pass
        for a in ('pid', 'ax', 'rad'):
            at = me.attributes.get(a)
            if at: me.attributes.remove(at)
        me.materials.clear(); me.materials.append(one)


def attrs(g):
    """per object: face attributes pid (piece random) + ax (grain axis), corner attribute rad (1 where not set) — they survive the joins"""
    for ob, *_ in g.objs:
        me = ob.data; ax, pv = META.get(ob.name, (.5, RNG.random() * .8 + .1))
        for nm, val in (('pid', pv), ('ax', ax)):
            a = me.attributes.get(nm) or me.attributes.new(nm, 'FLOAT', 'FACE')
            for d in a.data: d.value = val
        if not me.attributes.get('rad'):
            a = me.attributes.new('rad', 'FLOAT', 'CORNER')
            for d in a.data: d.value = 1.0


def build():
    g = K.Kit('village_props')
    for nm, c in (('stone', (.42, .4, .37)), ('wood', (.33, .27, .2)), ('pwood', (.25, .21, .17)), ('end', (.5, .43, .33)), ('iron', (.2, .12, .08)),
                  ('rope', (.45, .38, .26)), ('porc', (.75, .74, .7)), ('tin', (.45, .46, .45)), ('mortar', (.5, .48, .43)), ('water', (.02, .025, .025))):
        m = g.mat(nm); m.diffuse_color = (*c, 1)
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs: bs.inputs['Base Color'].default_value = (*c, 1)
    well(g); pole(g)
    attrs(g)
    g.finish(angle=40)
    for n, ob in g.nodes.items(): K.log('node', n, len(ob.data.polygons))
    return g


def preview(g, out):
    sc = g.scene; K._cycles(sc); sc.cycles.samples = 16
    sc.render.resolution_x, sc.render.resolution_y = 900, 900
    g.nodes['pole'].parent.location = (2.6, 0, 0)
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .6, 1)
    wd.node_tree.nodes['Background'].inputs[1].default_value = .6
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = 4; lo = bpy.data.objects.new('sun', ld); sc.collection.objects.link(lo)
    lo.rotation_euler = (math.radians(55), 0, math.radians(-160))
    cd = bpy.data.cameras.new('c'); cd.lens = 35; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
    for k, (loc, tgt) in enumerate((((2.2, -2.6, 1.7), (0, 0, .9)), ((.6, -.9, 1.5), (0, .1, .7)), ((4.2, -1.4, 6.7), (2.6, -.1, 6.95)), ((5.5, -6, 3), (2.6, 0, 3.4)))):
        cam.location = loc; cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, 'vp_%d.png' % k); bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    g = build()
    if os.environ.get('VP_PREVIEW'):
        preview(g, os.environ['VP_PREVIEW'])
    else:
        encode(g)
        K.run(g, bake_kw=False)
