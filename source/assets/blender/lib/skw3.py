# skw3.py — shared helpers for the ENGINE 3 headless Blender 4.0 asset pipeline (DESIGN §3.1–3.2).
#
# Every asset script (source/assets/blender/<game>/<name>.py) does:
#     import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
#     import skw3 as K
#     k = K.Kit('k2')                    # empty scene, res/games/budget from the script header
#     ... k.lathe(...), k.prism(...), k.pivot('bolt', p), k.anchor('mz', p) ...
#     k.finish()                         # bevel + weighted normals (applied), join per node, pivots, triangulate
#     K.run(k)                           # unwrap -> bake -> empties -> export -> stats (+ turntable on request)
#
# Header lines every script carries (read by make.js and by this lib):
#     # games: tkw skw          which builds embed a common/ asset (sidecar "games")
#     # budget: <tris> <MB>     check.js limits (MiB, after optimisation)
#     # maps: 512|1k|2k         bake size = gltf-transform --texture-size
#
# Coordinates: author everything in the ENGINE frame: metres, +X = left (the asset's port side), +Y up, +Z forward.
#   g2b() maps it to Blender (engine +Z forward = Blender -Y, engine +Y up = Blender +Z, +X = +X); the glTF
#   exporter (export_yup) writes the engine frame back.  Origin = the gameplay pivot (guns: right-fist grip centre).
#
# Invocation (make.js does this through the `h` heavy lock):
#   PYTHONPATH=$S/pydeps312 blender -b --factory-startup --python-use-system-env --python <script> -- <outdir>
#          [--turntable <dir>] [--res <px>] [--fast]
#   writes <outdir>/<name>.glb (raw, PNG textures) + <outdir>/<name>.stats.json; turntable -> <dir>/<name>_{0..3}.png
import bpy, bmesh, math, os, sys, json, time, re
from mathutils import Vector, Matrix

PI = math.pi
VERSION = 1


# ──────────────────────────────────────────── arguments + header ────────────────────────────────────────────
def _args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = dict(out=None, turntable=None, res=None, fast=os.environ.get('SKW3_FAST') == '1', spp=None)
    i = 0
    while i < len(a):
        if a[i] == '--turntable': o['turntable'] = a[i + 1]; i += 2
        elif a[i] == '--res': o['res'] = int(a[i + 1]); i += 2
        elif a[i] == '--spp': o['spp'] = int(a[i + 1]); i += 2
        elif a[i] == '--fast': o['fast'] = True; i += 1
        elif o['out'] is None: o['out'] = a[i]; i += 1
        else: i += 1
    return o


def script_path():
    if '--python' in sys.argv: return os.path.abspath(sys.argv[sys.argv.index('--python') + 1])
    return None


def header(path=None):
    """parse '# games:', '# budget:', '# maps:' lines -> dict(games=[...], tris=int, mb=float, maps=int)"""
    path = path or script_path()
    h = dict(games=['tkw', 'skw'], tris=None, mb=None, maps=1024)
    if not path or not os.path.exists(path): return h
    for ln in open(path, encoding='utf8').read().split('\n')[:40]:
        m = re.match(r'#\s*(games|budget|maps)\s*:\s*(.+)$', ln.strip())
        if not m: continue
        k, v = m.group(1), m.group(2).split('#')[0].strip()
        if k == 'games': h['games'] = v.split()
        elif k == 'budget':
            p = v.split(); h['tris'] = int(p[0]); h['mb'] = float(p[1]) if len(p) > 1 else None
        else: h['maps'] = {'512': 512, '1k': 1024, '2k': 2048, '256': 256, '4k': 4096}.get(v, int(re.sub(r'\D', '', v) or 1024))
    return h


ARGS = _args()
HDR = header()
FAST = ARGS['fast']


def log(*a):
    print('[skw3]', *a, flush=True)


def g2b(p):
    """engine frame (x left, y up, z forward) -> Blender (x, -z, y)"""
    return Vector((p[0], -p[2], p[1]))


def b2g(v):
    """Blender -> engine frame"""
    return (v[0], v[2], -v[1])


# ──────────────────────────────────────────── 2-D profile helpers ────────────────────────────────────────────
def fillet(pts, r, n=4):
    """Round every corner of a closed polygon. r = radius or list of radii per point (0 = sharp)."""
    out, N = [], len(pts)
    rr = r if isinstance(r, (list, tuple)) else [r] * N
    for i in range(N):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % N])
        a, b = (p0 - p1), (p2 - p1)
        la, lb = a.length, b.length
        if rr[i] <= 0 or la < 1e-9 or lb < 1e-9:
            out.append(tuple(p1)); continue
        a.normalize(); b.normalize()
        ang = math.acos(max(-1, min(1, a.dot(b))))
        if ang > PI - 1e-3:
            out.append(tuple(p1)); continue
        t = rr[i] / math.tan(ang / 2)
        t = min(t, la * .45, lb * .45)
        rad = t * math.tan(ang / 2)
        s, e = p1 + a * t, p1 + b * t
        bis = (a + b).normalized()
        c = p1 + bis * (rad / math.sin(ang / 2))
        v0, v1 = s - c, e - c
        a0, a1 = math.atan2(v0.y, v0.x), math.atan2(v1.y, v1.x)
        d = a1 - a0
        while d > PI: d -= 2 * PI
        while d < -PI: d += 2 * PI
        for k in range(n + 1):
            q = a0 + d * k / n
            out.append((c.x + rad * math.cos(q), c.y + rad * math.sin(q)))
    return out


def bez(p0, p1, p2, n=8, end=False):
    """quadratic bezier points p0..p2 (p2 included only if end)"""
    out = []
    for k in range(n + (1 if end else 0)):
        t = k / n
        out.append(((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                    (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]))
    return out


def arc(c, r, a0, a1, n=8, end=True):
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * k / n), c[1] + r * math.sin(a0 + (a1 - a0) * k / n))
            for k in range(n + (1 if end else 0))]


def rrect(hw, y0, y1, rt=.003, rb=.003, n=3, x=0.0):
    """rounded-rectangle cross-section [(x,y)]: half-width hw, y0..y1, top / bottom corner radii"""
    return fillet([(x - hw, y0), (x + hw, y0), (x + hw, y1), (x - hw, y1)], [rb, rb, rt, rt], n)


def resample(sec, n):
    """resample a closed 2-D polygon to n points evenly by arc length (for lofts)"""
    P = [Vector(p) for p in sec]
    L = [0.0]
    for i in range(len(P)):
        L.append(L[-1] + (P[(i + 1) % len(P)] - P[i]).length)
    tot, out, j = L[-1], [], 0
    for k in range(n):
        d = tot * k / n
        while L[j + 1] < d: j += 1
        t = (d - L[j]) / max(L[j + 1] - L[j], 1e-12)
        q = P[j].lerp(P[(j + 1) % len(P)], t)
        out.append((q.x, q.y))
    return out


def superellipse(hx, hz, p=.28, n=28):
    """closed superellipse section [(u, v)] with half sizes hx, hz (p < 1 = squarer)"""
    out = []
    for k in range(n):
        a = 2 * PI * k / n + PI / n
        c, s = math.cos(a), math.sin(a)
        out.append((hx * math.copysign(abs(c) ** p, c), hz * math.copysign(abs(s) ** p, s)))
    return out


# ──────────────────────────────────────────── bevel + weighted normals ────────────────────────────────────────────
def bevel(ob, width=.0008, segs=2, angle=30, harden=True):
    """add a Bevel modifier (angle limit, arc miter, clamp overlap, harden normals). Applied by apply_mods()."""
    m = ob.modifiers.new('Bevel', 'BEVEL')
    m.width = width; m.segments = segs; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle)
    m.harden_normals = harden; m.use_clamp_overlap = True; m.miter_outer = 'MITER_ARC'
    return m


def weighted_normals(ob, weight=50, keep_sharp=True):
    """add a WeightedNormal modifier (face area + angle). Needs mesh.use_auto_smooth (set by Kit)."""
    ob.data.use_auto_smooth = True
    m = ob.modifiers.new('WN', 'WEIGHTED_NORMAL'); m.keep_sharp = keep_sharp; m.weight = weight; m.mode = 'FACE_AREA_WITH_ANGLE'
    return m


def apply_mods(ob):
    with bpy.context.temp_override(object=ob, active_object=ob):
        for mm in list(ob.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mm.name)
            except Exception as e:
                log('modifier fail', ob.name, mm.name, e); ob.modifiers.remove(mm)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = 1.0
    return sc


# ──────────────────────────────────────────── the Kit builder ────────────────────────────────────────────
class Kit:
    """Procedural hard-surface builder. All coordinates in the engine frame (see top of file).

    node   : objects with the same node name are joined into one mesh. 'body' = static mesh (child of the root);
             any other node = a moving part: an EMPTY named <node> at its pivot (k.pivot) with the mesh '<node>_mesh'
             as an identity child (meshopt quantisation may rewrite mesh-node TRS, never the empty's).
    empties: k.empty('pt_mz', p) / k.anchor('mz', p) (= 'pt_mz') -> named EMPTY under the root (sockets, gameplay anchors).
    mat    : a material name; preset names (PRESETS) work directly, k.define(name, preset, **over) makes variants.
    """

    def __init__(self, name, res=None, detail=1.0):
        self.id = name
        self.res = res or ARGS['res'] or HDR['maps']
        if FAST: self.res = min(self.res, 256)
        self.detail = detail      # < 1: fewer lathe/cylinder segments and single-segment bevels below small_bevel
        self.small_bevel = .0007
        self.t0 = time.time()
        self.scene = reset()
        self.objs = []            # [object, node, bevel, segs]
        self.empties = {}         # name -> (x,y,z) engine frame
        self.pivots = {'body': (0, 0, 0)}
        self.mats = {}            # name -> bpy material
        self.matdef = {}          # name -> (preset, overrides)
        self.nodes = {}
        self.root = None
        self.games = HDR['games']

    # ---------- materials ----------
    def define(self, name, preset, **over):
        """material variant: k.define('hull', 'painted_steel', c=(.06,.07,.05))"""
        self.matdef[name] = (preset, over)
        return name

    def mat(self, name):
        if name not in self.mats:
            m = bpy.data.materials.new(name); m.use_nodes = True
            m.use_backface_culling = True   # glTF doubleSided false: every kit solid is closed with outward normals (cards opt out)
            self.mats[name] = m
        return self.mats[name]

    # ---------- object plumbing ----------
    def _segs(self, n, ok=True):
        if not ok or self.detail == 1.0 or n < 10: return n
        return max(8, int(round(n * self.detail / 2)) * 2)

    def _mk(self, name, bm, mat, node, bevel_w, segs, smooth=True, angle=30):
        me = bpy.data.meshes.new(name)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
        bm.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(name, me)
        self.scene.collection.objects.link(ob)
        for p in me.polygons: p.use_smooth = smooth
        me.use_auto_smooth = True
        me.auto_smooth_angle = math.radians(angle)
        ob.data.materials.append(self.mat(mat))
        self.objs.append([ob, node, bevel_w, segs])
        return ob

    def pivot(self, node, p):
        self.pivots[node] = tuple(p)

    def empty(self, name, p):
        self.empties[name] = tuple(round(float(v), 6) for v in p)

    def anchor(self, name, p):
        """gameplay socket: EMPTY 'pt_<name>' (check.js compares it with the code constant)"""
        self.empty(name if name.startswith('pt_') else 'pt_' + name, p)

    # ---------- primitives ----------
    def mesh(self, name, verts, faces, mat, node='body', bevel=0.0, segs=1, smooth=False, uvs=None):
        """raw mesh: verts in the engine frame, faces = index tuples; uvs = per-loop list of (u,v) (optional)"""
        bm = bmesh.new()
        V = [bm.verts.new(g2b(v)) for v in verts]
        F = [bm.faces.new([V[i] for i in f]) for f in faces]
        if uvs is not None:
            lay = bm.loops.layers.uv.new('UVMap'); k = 0
            for f in F:
                for lp in f.loops: lp[lay].uv = uvs[k]; k += 1
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(name, me); self.scene.collection.objects.link(ob)
        for p in me.polygons: p.use_smooth = smooth
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(30)
        ob.data.materials.append(self.mat(mat))
        self.objs.append([ob, node, bevel, segs])
        return ob

    def prism(self, name, prof, hw, mat, x=0.0, node='body', bevel=.0008, segs=2, taper=None, xs=None):
        """Side-profile polygon prof [(z,y)...] extruded across X (half-width hw, centred at x).
        taper(z,y) -> scale of hw at that profile point.  xs=(x0,x1) gives an explicit X extent."""
        bm = bmesh.new()
        Q = [prof[0]]
        for p in prof[1:]:
            if (Vector(p) - Vector(Q[-1])).length > 1e-6: Q.append(p)
        if (Vector(Q[0]) - Vector(Q[-1])).length < 1e-6: Q.pop()
        A, B = [], []
        for (z, y) in Q:
            s = taper(z, y) if taper else 1.0
            if xs: x0, x1 = xs
            else: x0, x1 = x - hw * s, x + hw * s
            A.append(bm.verts.new(g2b((x0, y, z))))
            B.append(bm.verts.new(g2b((x1, y, z))))
        n = len(Q)
        bm.faces.new(A)
        bm.faces.new(list(reversed(B)))
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((A[i], A[j], B[j], B[i]))
        return self._mk(name, bm, mat, node, bevel, segs)

    def hprism(self, name, prof, y0, y1, mat, node='body', bevel=.0008, segs=2):
        """Top-view polygon prof [(x,z)...] extruded along Y from y0 to y1 (plates, slabs, floors)."""
        bm = bmesh.new()
        A = [bm.verts.new(g2b((x, y0, z))) for (x, z) in prof]
        B = [bm.verts.new(g2b((x, y1, z))) for (x, z) in prof]
        n = len(prof)
        bm.faces.new(A); bm.faces.new(list(reversed(B)))
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((A[i], A[j], B[j], B[i]))
        return self._mk(name, bm, mat, node, bevel, segs)

    def lathe(self, name, prof, mat, segs=32, c=(0, 0), node='body', bevel=.0006, bsegs=2, sx=1.0, sy=1.0,
              rmod=None, cap=True, a0=0.0, closed=False):
        """Revolve prof [(z, r)...] around an axis parallel to Z through (x,y)=c.
        rmod(theta, z) -> radius multiplier (ribs, flutes).  sx/sy = elliptical section.
        closed=True joins the last profile ring back to the first (washers, rings)."""
        segs = self._segs(segs, rmod is None)
        bm = bmesh.new()
        rings = []
        for (z, r) in prof:
            ring = []
            for k in range(segs):
                th = a0 + 2 * PI * k / segs
                m = rmod(th, z) if rmod else 1.0
                rr = max(r * m, 0.0)
                ring.append(bm.verts.new(g2b((c[0] + rr * math.cos(th) * sx, c[1] + rr * math.sin(th) * sy, z))))
            rings.append(ring)
        nr = len(rings)
        for i in range(nr if closed else nr - 1):
            i2 = (i + 1) % nr
            for k in range(segs):
                kk = (k + 1) % segs
                q = (rings[i][k], rings[i][kk], rings[i2][kk], rings[i2][k])
                if len(set(q)) < 3: continue
                try: bm.faces.new(q)
                except ValueError: pass
        if cap and not closed:
            if prof[0][1] > 1e-6: bm.faces.new(list(reversed(rings[0])))
            if prof[-1][1] > 1e-6: bm.faces.new(rings[-1])
        return self._mk(name, bm, mat, node, bevel, bsegs)

    def ylathe(self, name, prof, mat, segs=32, c=(0, 0), node='body', bevel=.0006, bsegs=2, sx=1.0, sz=1.0, cap=True):
        """Revolve prof [(y, r)...] around a vertical axis through (x,z)=c (posts, knobs, drums standing up)."""
        segs = self._segs(segs)
        bm = bmesh.new(); rings = []
        for (y, r) in prof:
            rings.append([bm.verts.new(g2b((c[0] + r * math.cos(2 * PI * k / segs) * sx, y, c[1] + r * math.sin(2 * PI * k / segs) * sz)))
                          for k in range(segs)])
        for i in range(len(rings) - 1):
            for k in range(segs):
                kk = (k + 1) % segs
                q = (rings[i][k], rings[i][kk], rings[i + 1][kk], rings[i + 1][k])
                if len(set(q)) < 3: continue
                try: bm.faces.new(q)
                except ValueError: pass
        if cap:
            if prof[0][1] > 1e-6: bm.faces.new(rings[0])
            if prof[-1][1] > 1e-6: bm.faces.new(list(reversed(rings[-1])))
        return self._mk(name, bm, mat, node, bevel, bsegs)

    def loft(self, name, rows, mat, node='body', bevel=.0006, segs=2, cap=True):
        """rows = [(z, [(x,y), ...]), ...] — every section has the same point count."""
        bm = bmesh.new()
        rings = [[bm.verts.new(g2b((x, y, z))) for (x, y) in sec] for (z, sec) in rows]
        n = len(rings[0])
        for i in range(len(rings) - 1):
            for k in range(n):
                kk = (k + 1) % n
                bm.faces.new((rings[i][k], rings[i][kk], rings[i + 1][kk], rings[i + 1][k]))
        if cap:
            bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
        return self._mk(name, bm, mat, node, bevel, segs)

    def vloft(self, name, rows, mat, node='body', bevel=.0006, segs=2, cap=True):
        """vertical loft: rows = [(y, [(x,z), ...]), ...] (grips, magazines, bodies standing up)."""
        bm = bmesh.new()
        rings = [[bm.verts.new(g2b((x, y, z))) for (x, z) in sec] for (y, sec) in rows]
        n = len(rings[0])
        for i in range(len(rings) - 1):
            for k in range(n):
                kk = (k + 1) % n
                bm.faces.new((rings[i][k], rings[i][kk], rings[i + 1][kk], rings[i + 1][k]))
        if cap:
            bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
        return self._mk(name, bm, mat, node, bevel, segs)

    def box(self, name, c, hs, mat, node='body', bevel=.0006, segs=2, rx=0.0, ry=0.0, rz=0.0):
        """Box centre c, half sizes hs (engine frame); rotations in degrees: rx pitch (+ = front up),
        ry yaw about Y, rz roll about Z."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=2.0)
        R = Matrix.Rotation(math.radians(rz), 3, 'Z') @ Matrix.Rotation(math.radians(ry), 3, 'Y') @ Matrix.Rotation(math.radians(-rx), 3, 'X')
        for v in bm.verts:
            p = R @ Vector((v.co.x * hs[0], v.co.y * hs[1], v.co.z * hs[2]))
            v.co = g2b((c[0] + p.x, c[1] + p.y, c[2] + p.z))
        return self._mk(name, bm, mat, node, bevel, segs)

    def cyl(self, name, a, b, r, mat, segs=16, node='body', bevel=.0004, bsegs=2, r1=None):
        """Cylinder (or cone with r1) between engine points a and b."""
        segs = self._segs(segs)
        A, Bv = g2b(a), g2b(b)
        d = Bv - A
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=(r if r1 is None else r1), depth=d.length)
        q = d.to_track_quat('Z', 'Y')
        M = Matrix.Translation((A + Bv) / 2) @ q.to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        return self._mk(name, bm, mat, node, bevel, bsegs)

    def tube(self, name, pts, r, mat, node='body', res=8, closed=False, bevel=0.0, smooth_path=False):
        """Round tube through engine points (wires, rods, loops, cables). smooth_path = Bezier (auto handles)."""
        cu = bpy.data.curves.new(name + '_c', 'CURVE')
        cu.dimensions = '3D'
        if smooth_path:
            sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
            for bp, p in zip(sp.bezier_points, pts):
                bp.co = g2b(p); bp.handle_left_type = bp.handle_right_type = 'AUTO'
            cu.resolution_u = 6
        else:
            sp = cu.splines.new('POLY')
            sp.points.add(len(pts) - 1)
            for i, p in enumerate(pts):
                v = g2b(p); sp.points[i].co = (v.x, v.y, v.z, 1)
        sp.use_cyclic_u = closed
        cu.bevel_depth = r
        cu.bevel_resolution = max(0, res // 4 - 1)
        cu.use_fill_caps = True
        tmp = bpy.data.objects.new(name + '_t', cu)
        self.scene.collection.objects.link(tmp)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
        bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
        bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        return self._mk(name, bm, mat, node, bevel, 2)

    def ring(self, name, c, axis, R, r, mat, node='body', segs=20, rsegs=8):
        """torus (swivel loops, rings): centre c, axis 'x'|'y'|'z' in the engine frame."""
        segs = self._segs(segs)
        pts = []
        for k in range(segs):
            a = 2 * PI * k / segs
            u, v = R * math.cos(a), R * math.sin(a)
            p = {'x': (0, u, v), 'y': (u, 0, v), 'z': (u, v, 0)}[axis]
            pts.append((c[0] + p[0], c[1] + p[1], c[2] + p[2]))
        return self.tube(name, pts, r, mat, node=node, res=rsegs, closed=True)

    def screw(self, name, c, axis, r, mat='steel', node='body', h=.0010, slot=True):
        """Screw / pin / rivet head sitting on a surface at c; axis = outward direction (engine frame)."""
        ax = Vector(axis).normalized()
        a = Vector(c); b = a + ax * h
        self.cyl(name, tuple(a - ax * .0015), tuple(b), r, mat, segs=12 if r < .003 else 16, node=node, bevel=min(.0004, r * .3), bsegs=1)
        if slot and r > .0016:
            perp = Vector((0, 1, 0)) if abs(ax.y) < .9 else Vector((0, 0, 1))
            third = ax.cross(perp)
            hs = [abs(ax[i]) * .00045 + abs(perp[i]) * r * .85 + abs(third[i]) * r * .13 for i in range(3)]
            self.box(name + '_slot', tuple(b), tuple(hs), 'blackened', node=node, bevel=0)

    # ---------- booleans / edits ----------
    def _bool(self, target, other, op):
        m = target.modifiers.new('b', 'BOOLEAN')
        m.operation = op; m.solver = 'EXACT'; m.object = other
        with bpy.context.temp_override(object=target, active_object=target):
            bpy.ops.object.modifier_apply(modifier='b')
        self.drop(other)
        if len(target.data.polygons) == 0:
            raise RuntimeError('boolean %s emptied %s' % (op, target.name))
        return target

    def cut(self, target, cutter): return self._bool(target, cutter, 'DIFFERENCE')

    def cut_many(self, target, cutters):
        """join many cutters into one object, then a single boolean difference (serrations, grooves, slots)"""
        act = cutters[0]
        if len(cutters) > 1:
            rest = cutters[1:]
            self.objs = [o for o in self.objs if not any(o[0] is r for r in rest)]
            with bpy.context.temp_override(active_object=act, object=act, selected_objects=cutters, selected_editable_objects=cutters):
                bpy.ops.object.join()
        return self._bool(target, act, 'DIFFERENCE')

    def union(self, target, other): return self._bool(target, other, 'UNION')

    def intersect(self, target, other): return self._bool(target, other, 'INTERSECT')

    def drop(self, ob):
        self.objs = [o for o in self.objs if o[0] != ob]
        me = ob.data
        bpy.data.objects.remove(ob)
        if me and me.users == 0: bpy.data.meshes.remove(me)

    def mirror_x(self, ob, name=None):
        """duplicate an object mirrored across the centre plane (x -> -x)"""
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.transform(bm, matrix=Matrix.Scale(-1, 4, Vector((1, 0, 0))), verts=bm.verts)
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name or (ob.name + '_m')); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = True
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(30)
        for m in ob.data.materials: me.materials.append(m)
        o2 = bpy.data.objects.new(name or (ob.name + '_m'), me)
        self.scene.collection.objects.link(o2)
        src = [o for o in self.objs if o[0] == ob][0]
        self.objs.append([o2, src[1], src[2], src[3]])
        return o2

    def deform(self, ob, fn):
        """apply fn((x,y,z) engine) -> (x,y,z) engine to every vertex"""
        for v in ob.data.vertices:
            v.co = g2b(fn(b2g(v.co)))
        ob.data.update()

    def setmat(self, ob, mat):
        ob.data.materials.clear(); ob.data.materials.append(self.mat(mat))

    # ---------- finishing ----------
    def finish(self, angle=30):
        """apply bevels + weighted normals, join per node, set node pivots, parent to the root, triangulate."""
        t = time.time()
        for ob, node, bev, segs in self.objs:
            if self.detail < 1.0 and bev and bev < self.small_bevel: segs = 1      # sub-0.7 mm bevels: one chamfer + hardened normals reads the same
            if bev and bev > 0: bevel(ob, bev, segs, angle)
            weighted_normals(ob)
            apply_mods(ob)
        big = sorted(((sum(len(p.vertices) - 2 for p in o.data.polygons), o.name) for o, *_ in self.objs), reverse=True)[:14]
        log('top tris', big)
        nodes = {}
        for i, (ob, node, *_) in enumerate(self.objs):
            ob.name = '__o%d' % i                     # free every part name, so node empties get their exact names
            nodes.setdefault(node, []).append(ob)
        self.root = bpy.data.objects.new(self.id, None)
        self.scene.collection.objects.link(self.root)
        self.root.empty_display_size = .05
        for node, obs in nodes.items():
            act = obs[0]
            if len(obs) > 1:
                with bpy.context.temp_override(active_object=act, object=act, selected_objects=obs, selected_editable_objects=obs):
                    bpy.ops.object.join()
            act.data.name = node + '_mesh'
            pv = g2b(self.pivots.get(node, (0, 0, 0)))
            act.data.transform(Matrix.Translation(-pv))
            if node == 'body':
                act.name = 'body'; act.parent = self.root
            else:
                e = bpy.data.objects.new(node, None); self.scene.collection.objects.link(e)
                e.location = pv; e.parent = self.root; e.empty_display_size = .02
                act.name = node + '_mesh'; act.location = (0, 0, 0); act.parent = e
            tr = act.modifiers.new('tri', 'TRIANGULATE'); tr.keep_custom_normals = True; tr.quad_method = 'BEAUTY'; tr.ngon_method = 'BEAUTY'
            apply_mods(act)
            self.nodes[node] = act
        for nd, e in list(self.nodes.items()):
            par = self.pivots.get('__parent_' + nd)
            if par and par in self.nodes and nd != 'body':
                pe = self.nodes[par].parent; ce = self.nodes[nd].parent
                w = ce.matrix_world.copy(); ce.parent = pe; ce.matrix_world = w
        self.objs = []
        log('geometry', round(time.time() - t, 1), 's', self.tris(), 'tris')

    def nest(self, child, parent):
        """make moving part <child> follow moving part <parent> (e.g. bipod legs under the bipod)"""
        self.pivots['__parent_' + child] = parent

    def meshes(self):
        return [o for o in self.scene.objects if o.type == 'MESH' and not o.name.startswith('__')]

    def tris(self, objs=None):
        n = 0
        for ob in (self.meshes() if objs is None else objs):
            if ob.type == 'MESH':
                n += sum(len(p.vertices) - 2 for p in ob.data.polygons)
        return n


# ──────────────────────────────────────────── PBR presets (bake recipes) ────────────────────────────────────────────
# c base colour (linear) · r roughness · m metallic · wc/wr/wm wear colour/rough/metal · wa wear amount · g grime ·
# mb micro-bump · kind = pattern family.  Material names that match a preset can be used directly; k.define() for variants.
PRESETS = {
    # ---- the 10 documented presets (DESIGN §3.2)
    'painted_steel': dict(c=(.06, .066, .05), r=.52, m=.0, wc=(.42, .42, .41), wr=.3, wm=1.0, wa=.75, g=.65, mb=.1, kind='blast'),
    'parkerized':    dict(c=(.055, .057, .053), r=.6, m=.5, wc=(.5, .5, .5), wr=.28, wm=1.0, wa=.8, g=.6, mb=.12, kind='blast'),
    'polymer':       dict(c=(.026, .026, .027), r=.58, m=0.0, wc=(.11, .11, .105), wr=.45, wm=0.0, wa=.55, g=.6, mb=.15, kind='stipple_fine'),
    'rubber':        dict(c=(.022, .022, .022), r=.88, m=0.0, wc=(.05, .05, .05), wr=.7, wm=0.0, wa=.2, g=.8, mb=.5, kind='stipple'),
    'wood':          dict(c=(.2, .05, .018), r=.4, m=0.0, wc=(.32, .14, .05), wr=.55, wm=0.0, wa=.7, g=.7, mb=.2, kind='wood'),
    'canvas':        dict(c=(.09, .09, .055), r=.9, m=0.0, wc=(.16, .15, .11), wr=.92, wm=0.0, wa=.35, g=.75, mb=.45, kind='weave'),
    'concrete':      dict(c=(.30, .29, .27), r=.86, m=0.0, wc=(.42, .41, .38), wr=.9, wm=0.0, wa=.5, g=.8, mb=.6, kind='concrete'),
    'corrugated':    dict(c=(.32, .33, .33), r=.45, m=.85, wc=(.24, .13, .06), wr=.85, wm=0.0, wa=.55, g=.85, mb=.15, kind='rust'),
    'glass':         dict(nobake=True),
    'ram':           dict(c=(.045, .048, .05), r=.72, m=.15, wc=(.11, .115, .12), wr=.6, wm=.3, wa=.35, g=.55, mb=.12, kind='blotch'),
    # ---- weapon / gear finishes
    'parker':    dict(c=(.055, .057, .053), r=.6, m=.5, wc=(.5, .5, .5), wr=.28, wm=1.0, wa=.8, g=.6, mb=.12, kind='blast'),
    'grip':      dict(c=(.03, .03, .032), r=.72, m=0.0, wc=(.09, .09, .088), wr=.5, wm=0.0, wa=.4, g=.7, mb=.6, kind='stipple'),
    'anodized':  dict(c=(.018, .019, .022), r=.34, m=.55, wc=(.62, .62, .63), wr=.3, wm=1.0, wa=.7, g=.5, mb=.08, kind='brushed'),
    'steel':     dict(c=(.3, .3, .31), r=.32, m=1.0, wc=(.6, .6, .6), wr=.22, wm=1.0, wa=.5, g=.4, mb=.05, kind='brushed'),
    'slide':     dict(c=(.035, .036, .04), r=.42, m=.75, wc=(.4, .4, .41), wr=.28, wm=1.0, wa=.2, g=.6, mb=.08, kind='brushed'),
    'blackened': dict(c=(.012, .012, .013), r=.6, m=.3, wc=(.012, .012, .013), wr=.6, wm=.3, wa=0, g=0, mb=0, kind=''),
    'blued':     dict(c=(.035, .036, .04), r=.4, m=.75, wc=(.55, .55, .56), wr=.25, wm=1.0, wa=.45, g=.6, mb=.08, kind='brushed'),
    'paint_blk': dict(c=(.028, .028, .029), r=.48, m=.1, wc=(.38, .38, .39), wr=.3, wm=1.0, wa=.75, g=.6, mb=.1, kind='blast'),
    'mag':       dict(c=(.05, .052, .054), r=.48, m=.5, wc=(.6, .6, .6), wr=.3, wm=1.0, wa=.8, g=.6, mb=.1, kind='blast'),
    'plum':      dict(c=(.09, .03, .022), r=.45, m=0.0, wc=(.16, .07, .05), wr=.38, wm=0.0, wa=.5, g=.7, mb=.1, kind='ribsz'),
    'olive':     dict(c=(.06, .07, .04), r=.6, m=0.0, wc=(.16, .16, .12), wr=.45, wm=0.0, wa=.55, g=.7, mb=.2, kind='stipple_fine'),
    'red':       dict(c=(.45, .02, .015), r=.45, m=0.0, wc=(.6, .15, .1), wr=.4, wm=0.0, wa=.3, g=.3, mb=.05, kind=''),
    'whitepl':   dict(c=(.62, .62, .6), r=.35, m=0.0, wc=(.75, .75, .73), wr=.3, wm=0.0, wa=.2, g=.4, mb=.03, kind=''),
    'brass':     dict(c=(.75, .55, .25), r=.3, m=1.0, wc=(.9, .75, .45), wr=.2, wm=1.0, wa=.5, g=.5, mb=.03, kind=''),
    'paint_wht': dict(c=(.7, .7, .68), r=.5, m=0.0, wc=(.7, .7, .68), wr=.5, wm=0.0, wa=0, g=.3, mb=0, kind=''),
    'paint_red': dict(c=(.5, .03, .02), r=.5, m=0.0, wc=(.5, .03, .02), wr=.5, wm=0.0, wa=0, g=.3, mb=0, kind=''),
    'checker':   dict(c=(.026, .026, .028), r=.68, m=0.0, wc=(.075, .075, .075), wr=.5, wm=0.0, wa=.45, g=.7, mb=.15, kind='checker'),
    'scope':     dict(c=(.025, .025, .027), r=.38, m=.4, wc=(.55, .55, .56), wr=.3, wm=1.0, wa=.6, g=.4, mb=.06, kind='brushed'),
    # ---- not baked: plain glTF factors (transmission / lens / emissive)
    'lens':      dict(nobake=True),
    'amber':     dict(nobake=True),
    'liquid':    dict(nobake=True),
    'emissive':  dict(nobake=True),
}


def _rec(kit, name):
    """resolve a material name to its recipe dict (preset + overrides)"""
    if name in kit.matdef:
        base, over = kit.matdef[name]
        r = dict(PRESETS[base]); r.update(over); r['_preset'] = base
        return r
    if name in PRESETS:
        r = dict(PRESETS[name]); r['_preset'] = name
        return r
    log('unknown material', name, '-> polymer'); r = dict(PRESETS['polymer']); r['_preset'] = 'polymer'
    return r


class NB:
    """tiny shader-node DSL"""
    def __init__(self, mat):
        self.mat = mat
        self.nt = mat.node_tree
        self.N, self.L = self.nt.nodes, self.nt.links

    def new(self, typ, **kw):
        n = self.N.new(typ)
        for k, v in kw.items(): setattr(n, k, v)
        return n

    def put(self, sock, val):
        if isinstance(val, bpy.types.NodeSocket):
            self.L.new(val, sock)
        elif isinstance(val, (tuple, list)):
            v = list(val)
            if len(sock.default_value) == 4 and len(v) == 3: v.append(1.0)
            sock.default_value = v
        else:
            sock.default_value = val

    def math(self, op, a, b=0.0, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.put(n.inputs[0], a); self.put(n.inputs[1], b)
        return n.outputs[0]

    def add(self, a, b): return self.math('ADD', a, b)
    def mul(self, a, b, clamp=False): return self.math('MULTIPLY', a, b, clamp)
    def sub(self, a, b): return self.math('SUBTRACT', a, b)
    def mx(self, a, b): return self.math('MAXIMUM', a, b)
    def mn(self, a, b): return self.math('MINIMUM', a, b)

    def smooth(self, x, lo, hi, a=0.0, b=1.0):
        n = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', clamp=True)
        self.put(n.inputs['Value'], x); n.inputs['From Min'].default_value = lo; n.inputs['From Max'].default_value = hi
        n.inputs['To Min'].default_value = a; n.inputs['To Max'].default_value = b
        return n.outputs['Result']

    def lin(self, x, lo, hi, a=0.0, b=1.0):
        n = self.new('ShaderNodeMapRange', interpolation_type='LINEAR', clamp=True)
        self.put(n.inputs['Value'], x); n.inputs['From Min'].default_value = lo; n.inputs['From Max'].default_value = hi
        n.inputs['To Min'].default_value = a; n.inputs['To Max'].default_value = b
        return n.outputs['Result']

    def mixf(self, f, a, b):
        n = self.new('ShaderNodeMix'); n.data_type = 'FLOAT'; n.clamp_factor = True
        self.put(n.inputs[0], f); self.put(n.inputs[2], a); self.put(n.inputs[3], b)
        return n.outputs[0]

    def mixc(self, f, a, b, blend='MIX'):
        n = self.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = blend; n.clamp_factor = True
        self.put(n.inputs[0], f); self.put(n.inputs[6], a); self.put(n.inputs[7], b)
        return n.outputs[2]

    def coord(self, scale=(1, 1, 1)):
        tc = self.new('ShaderNodeTexCoord')
        if tuple(scale) == (1, 1, 1): return tc.outputs['Object']
        mp = self.new('ShaderNodeMapping'); self.L.new(tc.outputs['Object'], mp.inputs['Vector'])
        mp.inputs['Scale'].default_value = scale
        return mp.outputs['Vector']

    def noise(self, vec, scale, detail=4.0, rough=.55, dist=0.0, col=False):
        n = self.new('ShaderNodeTexNoise')
        self.put(n.inputs['Vector'], vec)
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
        return n.outputs['Color'] if col else n.outputs['Fac']

    def voronoi(self, vec, scale, feature='F1', rnd=1.0, out='Distance'):
        n = self.new('ShaderNodeTexVoronoi', feature=feature)
        self.put(n.inputs['Vector'], vec); n.inputs['Scale'].default_value = scale; n.inputs['Randomness'].default_value = rnd
        return n.outputs[out]

    def wave(self, vec, scale, axis='X', dist=0.0, prof='SIN', det=0.0):
        n = self.new('ShaderNodeTexWave', wave_type='BANDS', bands_direction=axis, wave_profile=prof)
        self.put(n.inputs['Vector'], vec); n.inputs['Scale'].default_value = scale
        n.inputs['Distortion'].default_value = dist; n.inputs['Detail'].default_value = det
        return n.outputs['Fac']

    def rgb(self, c):
        n = self.new('ShaderNodeRGB'); n.outputs[0].default_value = (c[0], c[1], c[2], 1)
        return n.outputs[0]

    def sep(self, col):
        n = self.new('ShaderNodeSeparateColor'); self.put(n.inputs[0], col)
        return n.outputs[0], n.outputs[1], n.outputs[2]

    def comb(self, r, g, b):
        n = self.new('ShaderNodeCombineColor'); self.put(n.inputs[0], r); self.put(n.inputs[1], g); self.put(n.inputs[2], b)
        return n.outputs[0]

    def bump(self, h, strength=.3, dist=.0005, normal=None):
        n = self.new('ShaderNodeBump'); self.put(n.inputs['Height'], h)
        n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
        if normal is not None: self.put(n.inputs['Normal'], normal)
        return n.outputs['Normal']

    def vdot(self, a, b):
        n = self.new('ShaderNodeVectorMath', operation='DOT_PRODUCT'); self.put(n.inputs[0], a); self.put(n.inputs[1], b)
        return n.outputs['Value']

    def geo(self, out='Normal'):
        return self.new('ShaderNodeNewGeometry').outputs[out]


def build_recipe(mat, R, mask_img, uvname='UVMap', scale=1.0):
    """procedural PBR network on top of the baked masks (R edge, G cavity, B AO) -> dict(col, rough, metal, height, ao, hs).
    scale = world-size multiplier of the pattern (1 = gun scale; ~0.05 for buildings)."""
    nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    nb = NB(mat)
    S = scale
    co = nb.coord()
    ti = nb.new('ShaderNodeTexImage'); ti.image = mask_img; ti.interpolation = 'Linear'
    uv = nb.new('ShaderNodeUVMap'); uv.uv_map = uvname; nb.L.new(uv.outputs[0], ti.inputs[0])
    edge, cav, ao = nb.sep(ti.outputs['Color'])
    n1 = nb.noise(co, 55 * S, 8, .62)
    n2 = nb.noise(co, 220 * S, 6, .6)
    n3 = nb.noise(co, 9 * S, 3, .5)
    em = nb.smooth(edge, .1, .42)
    brk = nb.add(nb.mul(n1, .7), nb.mul(n2, .3))
    wear = nb.mul(nb.mul(em, nb.smooth(brk, .36, .56)), R['wa'])
    wear = nb.mul(wear, nb.smooth(ao, .55, .85))
    gm = nb.mul(nb.add(nb.smooth(cav, .05, .5), nb.mul(nb.sub(1.0, ao), .6)), nb.add(.35, n3))
    gm = nb.mul(nb.smooth(gm, .1, .9), R['g'])
    base = nb.rgb(R['c'])
    tone = nb.add(.86, nb.mul(n3, .28))
    col = nb.mixc(1.0, base, nb.comb(tone, tone, tone), 'MULTIPLY')
    kind = R['kind']
    height = nb.mul(n2, R['mb'] * .6)
    rough = nb.add(R['r'], nb.mul(nb.sub(n1, .5), .14))
    if kind == 'wood':
        cg = nb.coord((1.0, .06, 1.0))
        gr = nb.noise(cg, 60 * S, 3, .5, dist=4.0)
        rings = nb.wave(nb.coord((1, .08, 1)), 90 * S, 'X', dist=12.0, prof='SIN', det=2.0)
        g2 = nb.add(nb.mul(gr, .6), nb.mul(rings, .4))
        dark = nb.rgb((R['c'][0] * .45, R['c'][1] * .38, R['c'][2] * .35))
        col = nb.mixc(nb.smooth(g2, .35, .75), col, dark)
        height = nb.add(height, nb.mul(g2, .08))
        rough = nb.add(rough, nb.mul(g2, .1))
    elif kind == 'stipple':
        st = nb.voronoi(co, 900 * S, 'F1')
        height = nb.add(height, nb.mul(nb.smooth(st, 0.0, .9), .6))
        rough = nb.add(rough, nb.mul(st, .06))
    elif kind == 'checker':
        xyz = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(co, xyz.inputs[0])
        k = 2600.0 * S
        s1 = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(nb.add(xyz.outputs['Y'], xyz.outputs['Z']), k)))
        s2 = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(nb.sub(xyz.outputs['Y'], xyz.outputs['Z']), k)))
        h = nb.mn(s1, s2)
        height = nb.add(height, nb.mul(h, .9))
        rough = nb.add(rough, nb.mul(nb.sub(1.0, h), .08))
        col = nb.mixc(nb.mul(nb.sub(1.0, h), .5), col, nb.rgb((.012, .012, .013)))
    elif kind == 'ribsz':
        w = nb.wave(co, 196.0 * S, 'Y', prof='SIN')
        height = nb.add(height, nb.mul(nb.smooth(w, .15, .85), .7))
        col = nb.mixc(nb.mul(nb.sub(1.0, nb.smooth(w, .1, .5)), .35), col, nb.rgb((.03, .01, .008)))
    elif kind == 'stipple_fine':
        st = nb.noise(co, 1400 * S, 2, .5)
        height = nb.add(height, nb.mul(st, .25))
    elif kind == 'brushed':
        bco = nb.coord((1.0, .02, 1.0))
        br = nb.noise(bco, 900 * S, 2, .4)
        rough = nb.add(rough, nb.mul(nb.sub(br, .5), .08))
        height = nb.add(height, nb.mul(br, .05))
    elif kind == 'blast':
        bl = nb.noise(co, 1600 * S, 1, .5)
        rough = nb.add(rough, nb.mul(nb.sub(bl, .5), .06))
        height = nb.add(height, nb.mul(bl, .1))
    elif kind == 'weave':
        xyz = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(co, xyz.inputs[0])
        k = 2 * PI / (.0012 / S)
        w1 = nb.math('SINE', nb.mul(nb.add(xyz.outputs['X'], xyz.outputs['Y']), k))
        w2 = nb.math('SINE', nb.mul(nb.sub(xyz.outputs['Y'], xyz.outputs['Z']), k))
        h = nb.add(nb.mul(w1, w2), nb.mul(n2, .6))
        height = nb.add(height, nb.mul(h, .4))
        col = nb.mixc(nb.mul(nb.smooth(n1, .3, .8), .4), col, nb.rgb((R['c'][0] * .7, R['c'][1] * .7, R['c'][2] * .6)))
    elif kind == 'concrete':
        pits = nb.voronoi(co, 380 * S, 'F1')
        height = nb.add(height, nb.mul(nb.smooth(pits, .0, .25), .5))
        col = nb.mixc(nb.mul(nb.smooth(nb.noise(co, 4 * S, 4, .6), .4, .75), .5), col, nb.rgb((R['c'][0] * .7, R['c'][1] * .7, R['c'][2] * .68)))
    elif kind == 'rust':
        rs = nb.noise(co, 25 * S, 6, .65, dist=1.5)
        streak = nb.noise(nb.coord((1.0, 1.0, .08)), 40 * S, 3, .5)
        rm = nb.mul(nb.smooth(nb.add(nb.mul(rs, .7), nb.mul(streak, .3)), .55, .75), R['g'])
        col = nb.mixc(rm, col, nb.rgb((.16, .07, .025)))
        rough = nb.mixf(rm, rough, .85)
        height = nb.add(height, nb.mul(rm, .2))
    elif kind == 'blotch':
        bl = nb.noise(co, 6 * S, 3, .5)
        col = nb.mixc(nb.mul(nb.smooth(bl, .45, .65), .35), col, nb.rgb((R['c'][0] * 1.35, R['c'][1] * 1.35, R['c'][2] * 1.3)))
        rough = nb.add(rough, nb.mul(nb.sub(bl, .5), .1))
    sc = nb.noise(nb.coord((1.0, .03, 1.0)), 380 * S, 2, .5)
    scr = nb.mul(nb.smooth(sc, .68, .74), nb.smooth(n3, .45, .7))
    grime_c = nb.rgb((.045, .04, .034))
    dust_c = nb.rgb((.16, .145, .12))
    col = nb.mixc(nb.mul(gm, .55), col, grime_c)
    up = nb.smooth(nb.math('MULTIPLY', nb.sep(nb.geo('Normal'))[2], 1.0), .5, 1.0)
    dust = nb.mul(nb.mul(up, nb.smooth(n1, .45, .8)), R['g'] * .3)
    col = nb.mixc(dust, col, dust_c)
    col = nb.mixc(nb.mul(scr, .25 if R['wa'] > 0 else 0), col, nb.rgb(R['wc']))
    col = nb.mixc(wear, col, nb.rgb(R['wc']))
    rough = nb.mixf(gm, rough, .85)
    rough = nb.mixf(nb.mul(scr, .6), rough, R['wr'])
    rough = nb.mixf(wear, rough, R['wr'])
    rough = nb.math('MAXIMUM', nb.math('MINIMUM', rough, .95), .08)
    metal = nb.mixf(wear, R['m'], R['wm'])
    metal = nb.mixf(nb.mul(gm, .7), metal, 0.0)
    height = nb.sub(height, nb.mul(wear, .15))
    return nb, dict(col=col, rough=rough, metal=metal, height=height, ao=ao, hs=.6 if kind == 'stipple' else .45)


# ──────────────────────────────────────────── UV + bake ────────────────────────────────────────────
def unwrap(kit, margin=.0035, angle=58):
    """one shared UV atlas for every mesh (smart project + concave pack)."""
    t = time.time()
    meshes = kit.meshes()
    for o in kit.scene.objects: o.select_set(False)
    for o in meshes:
        o.select_set(True)
        if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    try:
        bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE')
    except Exception as e:
        log('pack fallback', e); bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')
    log('unwrap', round(time.time() - t, 1), 's')


def _img(name, res, cs, flt=False):
    im = bpy.data.images.new(name, res, res, alpha=False, float_buffer=flt)
    im.colorspace_settings.name = cs
    return im


def _set_target(mats, img):
    for m in mats:
        nt = m.node_tree
        tn = nt.nodes.get('__bake__') or nt.nodes.new('ShaderNodeTexImage')
        tn.name = '__bake__'; tn.image = img
        for n in nt.nodes: n.select = False
        tn.select = True; nt.nodes.active = tn


def _bake(kit, kind, samples, **kw):
    sc = kit.scene
    sc.cycles.samples = samples
    meshes = kit.meshes()
    for o in sc.objects: o.select_set(o in meshes)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.bake(type=kind, margin=max(4, kit.res // 128), margin_type='EXTEND', use_clear=True, **kw)


def denoise(img, passes=2):
    """OpenImageDenoise is not built into the Ubuntu Blender 4.0, so the AO/edge masks get a separable
    [1 2 1] blur per pass (bake margins are extended first, so island borders do not bleed)."""
    try:
        import numpy as np
    except Exception:
        log('denoise skipped (no numpy)'); return
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32); img.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)
    for _ in range(passes):
        for ax in (0, 1):
            a[..., :3] = (np.roll(a[..., :3], 1, ax) + 2 * a[..., :3] + np.roll(a[..., :3], -1, ax)) * .25
    img.pixels.foreach_set(a.reshape(-1)); img.update()


def _cycles(sc, threads=2):
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.cycles.use_denoising = False
    sc.render.threads_mode = 'FIXED'; sc.render.threads = threads


def bake(kit, res=None, ao_spp=16, edge_r=.0012, cav_d=.004, ao_d=.03, scale=1.0, normal=True, orm_soften=1):
    """Cycles CPU bake (2 threads): pass 0 masks (R edge from the Bevel-node normal, G small-radius cavity,
    B broad AO; ao_spp samples + denoise), then baseColor / ORM / tangent normal from the presets.
    Replaces the procedural materials with ONE glTF material '<name>_mat' (+ plain non-baked ones).
    For large assets pass edge_r/cav_d/ao_d in metres of that asset (e.g. .01/.03/.4 for a building) and scale≈.05.
    orm_soften = [1 2 1] blur passes per 1k of map size on the ORM map (sub-texel roughness noise is invisible but costs
    WebP bytes: k2 ORM at 2k 213 -> 171 KB); 0 = off."""
    t0 = time.time()
    sc = kit.scene
    _cycles(sc)
    res = res or kit.res
    uvname = 'UVMap'
    recs = {k: _rec(kit, k) for k in kit.mats}
    mats = [m for k, m in kit.mats.items() if not recs[k].get('nobake') and m.users > 0]
    mask = _img(kit.id + '_mask', res, 'Non-Color', flt=True)
    for m in mats:
        nt = m.node_tree
        for n in list(nt.nodes): nt.nodes.remove(n)
        nb = NB(m)
        bev = nb.new('ShaderNodeBevel', samples=8); bev.inputs['Radius'].default_value = edge_r
        d = nb.vdot(bev.outputs['Normal'], nb.geo('Normal'))
        edge = nb.lin(nb.sub(1.0, d), .004, .12)
        ao1 = nb.new('ShaderNodeAmbientOcclusion', samples=8, only_local=False); ao1.inputs['Distance'].default_value = cav_d
        ao2 = nb.new('ShaderNodeAmbientOcclusion', samples=12, only_local=False); ao2.inputs['Distance'].default_value = ao_d
        cav = nb.sub(1.0, ao1.outputs['AO'])
        em = nb.new('ShaderNodeEmission'); nb.put(em.inputs['Color'], nb.comb(edge, cav, ao2.outputs['AO']))
        out = nb.new('ShaderNodeOutputMaterial'); nb.L.new(em.outputs[0], out.inputs['Surface'])
    _set_target(mats, mask)
    t = time.time(); _bake(kit, 'EMIT', 4 if FAST else ao_spp); log('bake mask', res, round(time.time() - t, 1), 's')
    denoise(mask)
    socks = {}
    for k, m in kit.mats.items():
        if recs[k].get('nobake') or m.users == 0: continue
        nb, s = build_recipe(m, recs[k], mask, uvname, scale)
        em = nb.new('ShaderNodeEmission')
        bs = nb.new('ShaderNodeBsdfPrincipled')
        nb.put(bs.inputs['Base Color'], s['col']); nb.put(bs.inputs['Roughness'], s['rough']); nb.put(bs.inputs['Metallic'], s['metal'])
        nrm = nb.bump(s['height'], s['hs'], .0004 / max(scale, 1e-3))
        nb.put(bs.inputs['Normal'], nrm)
        out = nb.new('ShaderNodeOutputMaterial')
        socks[k] = (nb, s, em, bs, out)
    imgs = {}
    passes = ('base', 'orm', 'normal') if normal else ('base', 'orm')
    for pas in passes:
        cs = 'sRGB' if pas == 'base' else 'Non-Color'
        img = imgs[pas] = _img(kit.id + '_' + pas, res, cs)
        for k, (nb, s, em, bs, out) in socks.items():
            for l in list(out.inputs['Surface'].links): nb.L.remove(l)
            if pas == 'base':
                nb.put(em.inputs['Color'], s['col']); nb.L.new(em.outputs[0], out.inputs['Surface'])
            elif pas == 'orm':
                nb.put(em.inputs['Color'], nb.comb(s['ao'], s['rough'], s['metal'])); nb.L.new(em.outputs[0], out.inputs['Surface'])
            else:
                nb.L.new(bs.outputs[0], out.inputs['Surface'])
        _set_target([m for k, m in kit.mats.items() if k in socks], img)
        t = time.time()
        if pas == 'normal': _bake(kit, 'NORMAL', 1 if FAST else 4, normal_space='TANGENT')
        else: _bake(kit, 'EMIT', 1 if FAST else 4)
        if pas == 'orm' and orm_soften: denoise(img, max(1, res // 1024) * orm_soften)
        log('bake', pas, round(time.time() - t, 1), 's')
    kit.imgs = imgs
    gm = bpy.data.materials.new(kit.id + '_mat'); gm.use_nodes = True; gm.use_backface_culling = True   # single-sided (doubleSided false)
    nb = NB(gm); nt = gm.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nb.new('ShaderNodeBsdfPrincipled'); out = nb.new('ShaderNodeOutputMaterial'); nb.L.new(bs.outputs[0], out.inputs['Surface'])
    tb = nb.new('ShaderNodeTexImage'); tb.image = imgs['base']; nb.L.new(tb.outputs['Color'], bs.inputs['Base Color'])
    to = nb.new('ShaderNodeTexImage'); to.image = imgs['orm']
    sp = nb.new('ShaderNodeSeparateColor'); nb.L.new(to.outputs['Color'], sp.inputs[0])
    nb.L.new(sp.outputs['Green'], bs.inputs['Roughness']); nb.L.new(sp.outputs['Blue'], bs.inputs['Metallic'])
    gn = nb.new('ShaderNodeGroup'); gn.node_tree = gltf_settings_group(); nb.L.new(sp.outputs['Red'], gn.inputs['Occlusion'])
    if normal:
        tn = nb.new('ShaderNodeTexImage'); tn.image = imgs['normal']
        nm = nb.new('ShaderNodeNormalMap'); nm.uv_map = uvname; nb.L.new(tn.outputs['Color'], nm.inputs['Color']); nb.L.new(nm.outputs[0], bs.inputs['Normal'])
    for ob in sc.objects:
        if ob.type != 'MESH': continue
        for i, slot in enumerate(ob.material_slots):
            if slot.material and slot.material.name in socks:
                ob.material_slots[i].material = gm
    kit.gmat = gm
    consolidate_slots(sc)
    for k, m in kit.mats.items():
        if recs[k].get('nobake') and m.users: plain_material(m, recs[k])
    log('bake total', round(time.time() - t0, 1), 's')
    return imgs


def consolidate_slots(sc):
    """merge duplicate material slots (after the baked material replaced many procedural ones)"""
    for ob in sc.objects:
        if ob.type != 'MESH': continue
        mats = [sl.material for sl in ob.material_slots]
        uniq = []
        for m in mats:
            if m not in uniq: uniq.append(m)
        if len(uniq) == len(mats): continue
        remap = [uniq.index(m) for m in mats]
        idx = [0] * len(ob.data.polygons); ob.data.polygons.foreach_get('material_index', idx)
        idx = [remap[i] for i in idx]
        ob.data.materials.clear()
        for m in uniq: ob.data.materials.append(m)
        ob.data.polygons.foreach_set('material_index', idx); ob.data.update()


def gltf_settings_group():
    g = bpy.data.node_groups.get('glTF Material Output')
    if g: return g
    g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g.interface.new_socket('Thickness', in_out='INPUT', socket_type='NodeSocketFloat')
    return g


def plain_material(m, R):
    """glTF factor-only materials: glass (KHR transmission + ior), lens (clearcoat), amber/liquid, emissive"""
    kind = R.get('_preset', m.name)
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs['Surface'])
    I = bs.inputs
    c = R.get('c')
    if kind == 'glass':
        I['Base Color'].default_value = (*(c or (.92, .95, .96)), 1); I['Roughness'].default_value = R.get('r', .05)
        I['Transmission Weight'].default_value = R.get('t', 1.0); I['IOR'].default_value = 1.5     # t < 1: smoky / translucent plastic (W1 AUG mag)
    elif kind == 'lens':
        I['Base Color'].default_value = (*(c or (.02, .035, .05)), 1); I['Roughness'].default_value = .02
        I['Coat Weight'].default_value = 1.0
    elif kind in ('amber', 'liquid'):
        I['Base Color'].default_value = (*(c or (.85, .45, .08)), 1); I['Roughness'].default_value = .08
        I['Transmission Weight'].default_value = 1.0; I['IOR'].default_value = 1.34
    elif kind == 'emissive':
        I['Base Color'].default_value = (0, 0, 0, 1)
        I['Emission Color'].default_value = (*(c or (1, .6, .2)), 1); I['Emission Strength'].default_value = R.get('e', 4.0)


# ──────────────────────────────────────────── empties, LOD, export ────────────────────────────────────────────
def empties(kit):
    """create the named EMPTY objects (k.empty / k.anchor) under the root, positions in the engine frame."""
    kit.empty_objs = []
    for name, p in kit.empties.items():
        e = bpy.data.objects.new(name, None)
        e.empty_display_size = .01
        kit.scene.collection.objects.link(e)
        e.location = g2b(p)
        e.parent = kit.root
        kit.empty_objs.append(e)
    return kit.empty_objs


def lod1(kit, target=2000, min_island=.0075):
    """add node '<name>_lod1' (arms.md §8.4 "LODs as *_lod1"): every LOD0 mesh joined in its rest pose, tiny islands
    dropped, collapse-decimated to ~target tris; same material/UVs (no extra textures), no moving parts.
    The root then holds '<name>_lod0' (body + every moving-part node), '<name>_lod1' and the pt_* empties;
    renderers show one of the two groups (NPCs / props far away: lod1)."""
    sc = kit.scene
    src = [o for o in kit.meshes()]
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    for o in src:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        bm2 = bmesh.new(); bm2.from_mesh(me)
        tmp = bpy.data.meshes.new('t'); bm2.to_mesh(tmp); bm2.free()
        bm.from_mesh(tmp); bpy.data.meshes.remove(tmp); bpy.data.meshes.remove(me)
    bm.faces.ensure_lookup_table()
    seen, kill = set(), []
    for f in bm.faces:
        if f.index in seen: continue
        isl, stack = [], [f]; seen.add(f.index)
        while stack:
            q = stack.pop(); isl.append(q)
            for e in q.edges:
                for nf in e.link_faces:
                    if nf.index not in seen: seen.add(nf.index); stack.append(nf)
        vs = [v.co for q in isl for v in q.verts]
        d = (Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs))) - Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))).length
        if d < min_island: kill.extend(isl)
    bmesh.ops.delete(bm, geom=list(set(kill)), context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.00015)
    me = bpy.data.meshes.new(kit.id + '_lod1_mesh'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(kit.id + '_lod1', me); sc.collection.objects.link(ob)
    ob.data.materials.clear()
    for m in src[0].data.materials: ob.data.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    cur = kit.tris([ob])
    for _ in range(6):
        if cur <= target: break
        m = ob.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = max(.02, target / cur * .97); m.use_collapse_triangulate = True
        apply_mods(ob); cur = kit.tris([ob])
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(40)
    g0 = bpy.data.objects.new(kit.id + '_lod0', None); sc.collection.objects.link(g0); g0.parent = kit.root
    for ch in list(kit.root.children):
        if ch is g0 or ch.type == 'EMPTY' and ch.name.startswith('pt_'): continue
        w = ch.matrix_world.copy(); ch.parent = g0; ch.matrix_world = w
    ob.parent = kit.root
    log('lod1', cur, 'tris')
    return ob


def export(kit, path, skins=False, anim=False):
    """glTF exporter with the DESIGN §3.1 settings (PNG images; make.js does the single WebP encode)."""
    for o in kit.scene.objects: o.select_set(False)
    kw = dict(filepath=path, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
              export_tangents=True, export_image_format='AUTO', export_cameras=False, export_lights=False,
              export_extras=True, export_animations=anim)
    if skins:
        kw.update(export_skins=True, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True)
    bpy.ops.export_scene.gltf(**kw)
    return path


# ──────────────────────────────────────────── turntable (review shots) ────────────────────────────────────────────
VIEWS = [Vector((-1.0, -.62, .42)), Vector((1.0, -.62, .42)), Vector((-1.0, .55, .3)), Vector((-.35, -1.0, .75))]


def turntable(kit, prefix, size=512, spp=None, views=None, light=1.0):
    """4 review PNGs (<prefix>_{0..3}.png, size^2) with low-spp Cycles in a neutral studio: right 3/4, left 3/4,
    rear 3/4, front-top.  Studio objects are removed again afterwards."""
    sc = kit.scene
    _cycles(sc)
    sc.cycles.samples = spp or (8 if FAST else 48)
    sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02
    sc.cycles.max_bounces = 6; sc.cycles.transmission_bounces = 8
    sc.render.resolution_x = sc.render.resolution_y = size; sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    vt = [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items]
    sc.view_settings.view_transform = 'AgX' if 'AgX' in vt else 'Filmic'
    try: sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception: pass
    mn, mxv = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    show1 = os.environ.get('SKW3_SHOW_LOD1') == '1'
    shown = [o for o in kit.meshes() if o.name.endswith('_lod1') == show1]
    for o in kit.meshes():
        o.hide_render = o not in shown
    for o in shown:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w)); mxv = Vector(map(max, mxv, w))
    ctr = (mn + mxv) / 2; size_m = max((mxv - mn).length, .05)
    added = []
    wd = bpy.data.worlds.new('__studio'); sc.world = wd; wd.use_nodes = True
    nt = wd.node_tree; N = nt.nodes; L = nt.links
    bg = N['Background']; tc = N.new('ShaderNodeTexCoord'); sepx = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Generated'], sepx.inputs[0])
    rp = N.new('ShaderNodeValToRGB'); L.new(sepx.outputs['Z'], rp.inputs[0])
    rp.color_ramp.elements[0].position = .45; rp.color_ramp.elements[0].color = (.012, .012, .014, 1)
    rp.color_ramp.elements[1].position = .8; rp.color_ramp.elements[1].color = (.2, .21, .23, 1)
    L.new(rp.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = .6 * light
    bpy.ops.mesh.primitive_plane_add(size=max(30, size_m * 20), location=(ctr.x, ctr.y, mn.z - .004 * max(1, size_m)))
    floor = bpy.context.active_object; floor.name = '__floor'; added.append(floor)
    fm = bpy.data.materials.new('__floor'); fm.use_nodes = True
    fb = fm.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (.025, .026, .028, 1); fb.inputs['Roughness'].default_value = .5
    floor.data.materials.append(fm)

    def area(name, loc, energy, sz, color=(1, 1, 1), sy=None):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy * light; ld.color = color
        if sy: ld.shape = 'RECTANGLE'; ld.size = sz; ld.size_y = sy
        else: ld.size = sz
        lo = bpy.data.objects.new('__' + name, ld); sc.collection.objects.link(lo); lo.location = loc
        d = ctr - Vector(loc); lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        added.append(lo)
    s = max(size_m, .3)
    area('key', ctr + Vector((-.15, .25, 1.6)) * s, 18 * s * s, 1.0 * s, (1, .96, .9), sy=.5 * s)
    area('fill', ctr + Vector((-1.4, -1.1, .15)) * s, 4 * s * s, 1.4 * s, (.85, .92, 1))
    area('rimL', ctr + Vector((.8, 1.2, .5)) * s, 30 * s * s, .25 * s, (1, 1, 1), sy=1.2 * s)
    area('rimR', ctr + Vector((-.6, 1.4, .9)) * s, 22 * s * s, .25 * s, (.9, .95, 1), sy=1.2 * s)
    area('kick', ctr + Vector((1.2, -1.2, .9)) * s, 8 * s * s, .8 * s, (1, .95, .9))
    cd = bpy.data.cameras.new('__cam'); cd.lens = 60; cd.clip_start = max(.001, size_m * .01); cd.clip_end = size_m * 100
    cam = bpy.data.objects.new('__cam', cd); sc.collection.objects.link(cam); sc.camera = cam; added.append(cam)
    from bpy_extras.object_utils import world_to_camera_view
    corners = []
    for o in shown:
        vs = o.data.vertices
        step = max(1, len(vs) // 600)
        corners += [o.matrix_world @ vs[i].co for i in range(0, len(vs), step)]
    out = []
    for i, dv in enumerate(views or VIEWS):
        dv = dv.normalized(); dist = size_m * 2
        for _ in range(12):
            cam.location = ctr + dv * dist
            cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
            bpy.context.view_layer.update()
            ext = max(max(abs(p.x - .5), abs(p.y - .5)) for p in (world_to_camera_view(sc, cam, c) for c in corners))
            dist *= ext / .46
        p = '%s_%d.png' % (prefix, i)
        sc.render.filepath = p; sc.render.image_settings.file_format = 'PNG'
        t = time.time(); bpy.ops.render.render(write_still=True); log('turntable', p, round(time.time() - t, 1), 's')
        out.append(p)
    for o in added: bpy.data.objects.remove(o)
    for o in kit.meshes(): o.hide_render = False
    return out


# ──────────────────────────────────────────── standard finalize ────────────────────────────────────────────
def stats(kit):
    """the line make.js reads: tris (LOD0 only), nodes, empties (engine frame), maps, games, budget"""
    lod1_tris = kit.tris([o for o in kit.meshes() if o.name.endswith('_lod1')])
    st = dict(name=kit.id, tris=kit.tris() - lod1_tris, tris_lod1=lod1_tris or None, res=kit.res, games=kit.games,
              budget=dict(tris=HDR['tris'], mb=HDR['mb']), maps=HDR['maps'],
              nodes=sorted(o.name for o in kit.scene.objects if not o.name.startswith('__')),
              empties={k: list(v) for k, v in kit.empties.items()}, pivots={k: list(v) for k, v in kit.pivots.items() if not k.startswith('__')},
              seconds=round(time.time() - kit.t0, 1), skw3=VERSION, blender=bpy.app.version_string)
    return st


def run(kit, bake_kw=None, lod=None, turntable_kw=None, skins=False, before_turntable=None):
    """unwrap -> bake -> empties -> (lod1) -> export <out>/<name>.glb -> <out>/<name>.stats.json -> (turntable).
    bake_kw=False keeps the script's own materials and UVs (no unwrap, no bake)."""
    out = ARGS['out'] or os.path.join(os.getcwd(), 'out')
    os.makedirs(out, exist_ok=True)
    if bake_kw is not False:
        unwrap(kit)
        bake(kit, **(bake_kw or {}))
    empties(kit)
    if lod: lod1(kit, **lod)
    glb = os.path.join(out, kit.id + '.glb')
    export(kit, glb, skins=skins)
    st = stats(kit); st['raw_bytes'] = os.path.getsize(glb)
    if ARGS['turntable']:
        os.makedirs(ARGS['turntable'], exist_ok=True)
        if before_turntable: before_turntable()
        st['turntable'] = turntable(kit, os.path.join(ARGS['turntable'], kit.id), **(turntable_kw or {}))
    with open(os.path.join(out, kit.id + '.stats.json'), 'w') as f: json.dump(st, f, indent=1)
    print('SKW3_STATS ' + json.dumps(st), flush=True)
    log('DONE', kit.id, st['tris'], 'tris', st['seconds'], 's')
    return st
