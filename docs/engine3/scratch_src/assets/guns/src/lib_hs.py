# lib_hs.py — hard-surface geometry helpers for the headless Blender 4.0 gun generators
# (k2, tscope, pistol, ak, syr, radio, ...).  Used together with lib_pbr.py.
#
# Author every coordinate in the GAME gun frame (bone 17): metres, origin = centre of the right fist
# on the pistol grip, +Z toward the muzzle, +Y up, +X = the gun's LEFT side.  g2b() converts to Blender
# (Z up, muzzle toward -Y) so the default glTF export (+Y up) gives back exactly the game frame.
#
# Pipeline per gun:  primitives (bmesh) -> booleans -> Bevel + WeightedNormal (applied) -> join per node
# -> pivots -> one shared UV atlas -> Cycles CPU bake from procedural shader networks
#    (mask pass: edge/cavity/AO; then baseColor, ORM, tangent normal) -> one glTF material
# -> anchors (empties) -> preview render -> glb export -> gltf-transform (meshopt + WebP) -> manifest.
import bpy, bmesh, math, os, sys, json, time
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))      # assets/guns
THREE = os.path.dirname(os.path.dirname(ROOT))                           # scratchpad/three
GT = os.path.join(THREE, 'node_modules', '.bin', 'gltf-transform')
TMP = os.path.join(ROOT, 'tmp', 'a')
PI = math.pi
FAST = os.environ.get('FAST') == '1'      # quick iteration: small bake, low samples
os.makedirs(TMP, exist_ok=True)


def g2b(p):
    """game gun frame (x left, y up, z muzzle) -> Blender (x, -z, y)"""
    return Vector((p[0], -p[2], p[1]))


def log(*a):
    print('[gun]', *a, flush=True)


# ----------------------------------------------------------------------------------------------
# 2-D profile helpers (points are (u, v); side profiles use (z, y))
# ----------------------------------------------------------------------------------------------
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


# ----------------------------------------------------------------------------------------------
# the Gun builder
# ----------------------------------------------------------------------------------------------
class Gun:
    def __init__(self, gid, res=1024):
        self.id, self.res = gid, (256 if FAST else res)
        self.t0 = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.objs = []            # [object, node, bevel, segs]
        self.anchors = {}         # name -> (x,y,z) game frame
        self.pivots = {'body': (0, 0, 0)}
        self.mats = {}
        self.notes = []

    # ---------- object plumbing ----------
    def _mk(self, name, bm, mat, node, bevel, segs, smooth=True):
        me = bpy.data.meshes.new(name)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
        bm.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(name, me)
        self.scene.collection.objects.link(ob)
        for p in me.polygons:
            p.use_smooth = smooth
        me.use_auto_smooth = True
        me.auto_smooth_angle = math.radians(30)
        ob.data.materials.append(self.mat(mat))
        self.objs.append([ob, node, bevel, segs])
        return ob

    def mat(self, name):
        if name not in self.mats:
            m = bpy.data.materials.new(name)
            m.use_nodes = True
            self.mats[name] = m
        return self.mats[name]

    def pivot(self, node, p):
        self.pivots[node] = tuple(p)

    def anchor(self, name, p):
        self.anchors[name] = tuple(round(v, 5) for v in p)

    # ---------- primitives ----------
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

    def lathe(self, name, prof, mat, segs=32, c=(0, 0), node='body', bevel=.0006, bsegs=2, sx=1.0, sy=1.0,
              rmod=None, cap=True, a0=0.0, closed=False):
        """Revolve prof [(z, r)...] around an axis parallel to Z through (x,y)=c.
        rmod(theta, z) -> radius multiplier (ribs, flutes).  sx/sy = elliptical section.
        closed=True joins the last profile ring back to the first (washers, rings)."""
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
        """Box centre c, half sizes hs (game frame); rotations in degrees: rx pitch (+ = front up),
        ry yaw about Y, rz roll about Z."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=2.0)
        R = Matrix.Rotation(math.radians(rz), 3, 'Z') @ Matrix.Rotation(math.radians(ry), 3, 'Y') @ Matrix.Rotation(math.radians(-rx), 3, 'X')
        for v in bm.verts:
            p = R @ Vector((v.co.x * hs[0], v.co.y * hs[1], v.co.z * hs[2]))
            v.co = g2b((c[0] + p.x, c[1] + p.y, c[2] + p.z))
        return self._mk(name, bm, mat, node, bevel, segs)

    def cyl(self, name, a, b, r, mat, segs=16, node='body', bevel=.0004, bsegs=2, r1=None):
        """Cylinder (or cone with r1) between game points a and b."""
        A, Bv = g2b(a), g2b(b)
        d = Bv - A
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=(r if r1 is None else r1), depth=d.length)
        q = d.to_track_quat('Z', 'Y')
        M = Matrix.Translation((A + Bv) / 2) @ q.to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        return self._mk(name, bm, mat, node, bevel, bsegs)

    def tube(self, name, pts, r, mat, node='body', res=8, closed=False, bevel=0.0):
        """Round tube through game points (wires, rods, swivel loops)."""
        cu = bpy.data.curves.new(name + '_c', 'CURVE')
        cu.dimensions = '3D'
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
        """torus (swivel loops, rings): centre c, axis 'x'|'y'|'z' in game frame."""
        pts = []
        for k in range(segs):
            a = 2 * PI * k / segs
            u, v = R * math.cos(a), R * math.sin(a)
            p = {'x': (0, u, v), 'y': (u, 0, v), 'z': (u, v, 0)}[axis]
            pts.append((c[0] + p[0], c[1] + p[1], c[2] + p[2]))
        return self.tube(name, pts, r, mat, node=node, res=rsegs, closed=True)

    def screw(self, name, c, axis, r, mat='steel', node='body', h=.0010, slot=True):
        """Screw / pin head sitting on a surface at c; axis = outward direction (game frame)."""
        ax = Vector(axis).normalized()
        a = Vector(c); b = a + ax * h
        self.cyl(name, tuple(a - ax * .0015), tuple(b), r, mat, segs=14, node=node, bevel=min(.0004, r * .3))
        if slot and r > .0016:
            # slot across the head = thin dark box sunk into it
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
        if len(target.data.polygons) == 0:          # exact boolean collapsed (self-intersecting cutters) -> fail loudly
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
        """duplicate an object mirrored across the gun's centre plane (x -> -x)"""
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
        """apply fn((x,y,z) game) -> (x,y,z) game to every vertex"""
        for v in ob.data.vertices:
            p = v.co
            v.co = g2b(fn((p.x, p.z, -p.y)))
        ob.data.update()

    def setmat(self, ob, mat):
        ob.data.materials.clear(); ob.data.materials.append(self.mat(mat))

    # ---------- finishing ----------
    def finish_geometry(self):
        """apply bevels + weighted normals, join per node, set node pivots, parent to the root."""
        t = time.time()
        for ob, node, bev, segs in self.objs:
            if bev and bev > 0:
                m = ob.modifiers.new('Bevel', 'BEVEL')
                m.width = bev; m.segments = segs; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(30)
                m.harden_normals = True; m.use_clamp_overlap = True; m.miter_outer = 'MITER_ARC'
            wn = ob.modifiers.new('WN', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 50
            with bpy.context.temp_override(object=ob, active_object=ob):
                for mm in list(ob.modifiers):
                    try:
                        bpy.ops.object.modifier_apply(modifier=mm.name)
                    except Exception as e:
                        log('modifier fail', ob.name, mm.name, e); ob.modifiers.remove(mm)
        big = sorted(((sum(len(p.vertices) - 2 for p in o.data.polygons), o.name) for o, *_ in self.objs), reverse=True)[:14]
        log('top tris', big)
        nodes = {}
        for ob, node, *_ in self.objs:
            nodes.setdefault(node, []).append(ob)
        self.root = bpy.data.objects.new(self.id, None)
        self.scene.collection.objects.link(self.root)
        self.nodes = {}
        for node, obs in nodes.items():
            act = obs[0]
            if len(obs) > 1:
                with bpy.context.temp_override(active_object=act, object=act, selected_objects=obs, selected_editable_objects=obs):
                    bpy.ops.object.join()
            act.data.name = node + '_mesh'
            pv = g2b(self.pivots.get(node, (0, 0, 0)))
            act.data.transform(Matrix.Translation(-pv))
            if node == 'body':
                act.name = node; act.parent = self.root
            else:
                # moving part: an EMPTY named part_<x> sits exactly at the pivot (unit scale); the mesh is its child
                # at identity, so mesh quantisation (meshopt) can never move the pivot.
                e = bpy.data.objects.new(node, None); self.scene.collection.objects.link(e)
                e.location = pv; e.parent = self.root
                act.name = node + '_mesh'; act.location = (0, 0, 0); act.parent = e
            tr = act.modifiers.new('tri', 'TRIANGULATE'); tr.keep_custom_normals = True; tr.quad_method = 'BEAUTY'; tr.ngon_method = 'BEAUTY'
            with bpy.context.temp_override(object=act, active_object=act):
                bpy.ops.object.modifier_apply(modifier='tri')
            self.nodes[node] = act
        self.objs = []
        log('geometry', round(time.time() - t, 1), 's', self.tris(), 'tris')

    def tris(self, objs=None):
        n = 0
        for ob in (objs or self.scene.objects):
            if ob.type == 'MESH':
                n += sum(len(p.vertices) - 2 for p in ob.data.polygons)
        return n

    def add_anchors(self):
        self.anchor_objs = []
        for name, p in self.anchors.items():
            e = bpy.data.objects.new('anchor_' + name, None)
            e.empty_display_size = .01
            self.scene.collection.objects.link(e)
            e.location = g2b(p)
            e.parent = self.root
            self.anchor_objs.append(e)
