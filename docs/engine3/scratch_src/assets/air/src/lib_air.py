# lib_air.py — shared helpers for the headless Blender 4.0 aircraft / vehicle generators (TKW air slice).
#
# Coordinate convention (all helper arguments are in the GAME model frame, same as mod_tkwair.js / guns lib):
#   +Z = nose / forward, +Y = up, +X = port (left), metres. Origin = whatever the game uses for that model.
#   Blender is Z-up, so game (x, y, z) -> Blender (x, -z, y); the default glTF export (+Y up) writes the game frame again.
#
# Pipeline per asset (Asset.run):
#   1. geometry: Part objects (bmesh built in game space, per-face surface id "sid" + texel density "den")
#      -> Bevel (angle) + WeightedNormal modifiers applied per part
#   2. one shared UV atlas for all parts (smart project, islands scaled by density, packed)
#   3. Cycles CPU bakes of *data* only: world position, shading normal, sid, bevel-edge mask, AO
#   4. numpy "texel painter" (per-asset Python function) turns that data into baseColor / ORM / height / emissive
#      (camouflage, panel lines, rivets, hatches, insignia, stencils, wear, dirt, soot, oil streaks ...)
#      height -> tangent-space normal map by finite differences in UV space (seam aware)
#   5. glTF material (baked images, ORM packed, emissive), glass as a separate transparent material
#   6. export raw glb -> gltf-transform (meshopt + WebP, --simplify false, no flatten/join/prune)
#   7. Cycles 960x540 preview, LOD (decimate, interior removed, 512 textures), manifest fragment
import bpy, bmesh, math, os, sys, json, time, subprocess
from contextlib import contextmanager
from mathutils import Vector, Matrix
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                                     # assets/air
THREE = os.path.dirname(os.path.dirname(ROOT))                   # scratchpad/three
GT = os.path.join(THREE, 'node_modules', '.bin', 'gltf-transform')
PI = math.pi
FAST = os.environ.get('AIR_FAST') == '1'                         # quick iteration: low res bakes / preview

E2B = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # game -> Blender
B2E = E2B.inverted()


def gv(x, y=None, z=None):
    """game (x left, y up, z fwd) -> Blender vector"""
    if y is None: x, y, z = x
    return Vector((x, -z, y))


def log(*a):
    sys.stdout.write('[air] ' + ' '.join(str(x) for x in a) + '\n'); sys.stdout.flush()


def V(*a):
    return Vector(a[0] if len(a) == 1 else a)


def trs(p=(0, 0, 0), yaw=0.0, pitch=0.0, roll=0.0, s=1.0):
    """same convention as the engine's M4.trs: T(p) * Ry(yaw) * Rx(-pitch) * Rz(roll) * S"""
    M = Matrix.Translation(Vector(p)) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Rotation(-pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Z')
    if s != 1.0: M = M @ Matrix.Diagonal((s, s, s, 1))
    return M


def from_dir(p, d, roll=0.0):
    d = Vector(d).normalized()
    return trs(p, math.atan2(d.x, d.z), math.atan2(d.y, math.hypot(d.x, d.z)), roll)


def sq(v, e):
    return math.copysign(abs(v) ** (2.0 / e), v)


def span(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


def kf(K, z):
    """Catmull-Rom interpolation of keys [z, v...] (z increasing) — same as mod_tkwair kf()"""
    i = 0
    while i < len(K) - 2 and z > K[i + 1][0]: i += 1
    a, b, c, d = K[max(i - 1, 0)], K[i], K[i + 1], K[min(i + 2, len(K) - 1)]
    t = min(max((z - b[0]) / ((c[0] - b[0]) or 1), 0), 1); t2 = t * t; t3 = t2 * t
    out = []
    for k in range(1, len(b)):
        p0, p1, p2, p3 = a[k], b[k], c[k], d[k]
        out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3))
    return out


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


# ═════════════════════════════════════════ geometry ═════════════════════════════════════════
class Part:
    """One exported node (body or moving part). Geometry is given in GAME model space by default
    (model=True) and stored relative to the part pivot; rot = 3x3 game-space orientation of the node."""

    def __init__(self, name, pivot=(0, 0, 0), rot=None, bevel=0.006, seg=1, angle=38, model=True, parent=None):
        self.name, self.pivot, self.model, self.parent = name, Vector(pivot), model, parent
        self.rot = Matrix(rot) if rot is not None else Matrix.Identity(3)
        self.bevel, self.seg, self.angle = bevel, seg, angle
        self.bm = bmesh.new()
        self.L_sid = self.bm.faces.layers.int.new('sid')
        self.L_den = self.bm.faces.layers.float.new('den')
        self.L_bev = self.bm.faces.layers.int.new('nobev')
        self.sid, self.den, self.nobev = 1, 1.0, 0
        self.M = Matrix.Identity(4)
        R4 = self.rot.to_4x4(); R4.translation = self.pivot
        self.Minv = R4.inverted() if model else Matrix.Identity(4)
        self.obj = None

    # -- state helpers -------------------------------------------------------------------
    @contextmanager
    def xf(self, M):
        o = self.M; self.M = o @ M
        try: yield
        finally: self.M = o

    @contextmanager
    def S(self, sid=None, den=None, nobev=None):
        o = (self.sid, self.den, self.nobev)
        if sid is not None: self.sid = sid
        if den is not None: self.den = den
        if nobev is not None: self.nobev = nobev
        try: yield
        finally: self.sid, self.den, self.nobev = o

    def v(self, p):
        return self.bm.verts.new(self.Minv @ (self.M @ Vector(p)))

    def f(self, vs):
        try: fa = self.bm.faces.new(vs)
        except ValueError: return None
        fa[self.L_sid] = self.sid; fa[self.L_den] = self.den; fa[self.L_bev] = self.nobev
        return fa

    def fix(self, faces):
        faces = [f for f in faces if f is not None]
        if faces: bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        return faces

    # -- primitives ----------------------------------------------------------------------
    def grid(self, P, wrap=True, flip=False, skip=None, cap=False, V=None):
        """quad surface from rings P[i][j] (i along, j around). Returns (verts grid, faces, skipped set)."""
        if V is None: V = [[self.v(p) for p in ring] for ring in P]
        nj = len(P[0]); F = []; sk = set()
        for i in range(len(P) - 1):
            for j in range(nj if wrap else nj - 1):
                j1 = (j + 1) % nj
                if skip:
                    c = (Vector(P[i][j]) + Vector(P[i][j1]) + Vector(P[i + 1][j1]) + Vector(P[i + 1][j])) * .25
                    if skip(c, i, j): sk.add((i, j)); continue
                q = [V[i][j], V[i][j1], V[i + 1][j1], V[i + 1][j]]
                F.append(self.f(q[::-1] if flip else q))
        if cap:
            F.append(self.f(V[-1][::-1] if flip else V[-1])); F.append(self.f(V[0] if flip else V[0][::-1]))
        return V, F, sk

    def lathe(self, zs, sec, nj, cap=True, skip=None, flip=False, a0=0.0):
        """superellipse lathe along +z: sec(z) -> [halfW, halfH, yc, exp, xc=0] (mod_tkwair lathe())"""
        P = []
        for z in zs:
            s = sec(z); w, h, yc, e = s[:4]; xc = s[4] if len(s) > 4 else 0.0
            P.append([Vector((xc + w * sq(math.cos(a0 + j / nj * 2 * PI), e), yc + h * sq(math.sin(a0 + j / nj * 2 * PI), e), z)) for j in range(nj)])
        V, F, sk = self.grid(P, wrap=True, flip=flip, skip=skip, cap=cap)
        return P, V, F, sk

    def hexa(self, c):
        """closed 8-corner block, corner index bits: 0 x, 1 y, 2 z (mod_tkwair hex())"""
        HF = [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]]
        vs = [self.v(p) for p in c]
        return self.fix([self.f([vs[i] for i in f]) for f in HF])

    def box(self, x0, y0, z0, x1, y1, z1):
        return self.hexa([(x1 if i & 1 else x0, y1 if i & 2 else y0, z1 if i & 4 else z0) for i in range(8)])

    def boxc(self, c, s):
        return self.box(c[0] - s[0] / 2, c[1] - s[1] / 2, c[2] - s[2] / 2, c[0] + s[0] / 2, c[1] + s[1] / 2, c[2] + s[2] / 2)

    def _frame(self, ax):
        ax = Vector(ax).normalized()
        u = (Vector((0, 1, 0)) if abs(ax.y) < .9 else Vector((1, 0, 0))).cross(ax).normalized()
        return ax, u, ax.cross(u)

    def cyl(self, p0, p1, r0, r1=None, n=16, cap=True, a0=0.0):
        r1 = r0 if r1 is None else r1
        p0, p1 = Vector(p0), Vector(p1); ax, u, v = self._frame(p1 - p0)
        ring = lambda p, r: [p + u * (math.cos(a0 + j / n * 2 * PI) * r) + v * (math.sin(a0 + j / n * 2 * PI) * r) for j in range(n)]
        P = [ring(p0, r0), ring(p1, r1)]
        Vv = [[self.v(p) for p in P[0]], [self.v(p) for p in P[1]]]
        _, F, _ = self.grid(P, V=Vv)
        if cap:
            if r1 > 1e-4: F.append(self.f(Vv[1]))
            if r0 > 1e-4: F.append(self.f(Vv[0][::-1]))
        return self.fix(F) if cap else F

    def tube(self, pts, radii, n=12, cap=True):
        """swept circle along a polyline pts with per-point radius"""
        pts = [Vector(p) for p in pts]; R = radii if isinstance(radii, (list, tuple)) else [radii] * len(pts)
        P = []
        prev_u = None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if prev_u is None:
                _, prev_u, _ = self._frame(t)
            u = (prev_u - t * prev_u.dot(t)).normalized(); prev_u = u; v = t.cross(u)
            P.append([p + u * (math.cos(j / n * 2 * PI) * R[i]) + v * (math.sin(j / n * 2 * PI) * R[i]) for j in range(n)])
        V, F, _ = self.grid(P)
        if cap: F.append(self.f(V[-1])); F.append(self.f(V[0][::-1]))
        return self.fix(F) if cap else F

    def ball(self, c, r, n=10, sy=1.0, sz=1.0, sx=1.0):
        c = Vector(c); P = []
        for i in range(1, n):
            t = i / n; z = -math.cos(t * PI); k = math.sin(t * PI)
            P.append([c + Vector((sx * r * k * math.cos(j / (2 * n) * 2 * PI), sy * r * k * math.sin(j / (2 * n) * 2 * PI), sz * r * z)) for j in range(2 * n)])
        V, F, _ = self.grid(P)
        tip0 = self.v(c + Vector((0, 0, -sz * r))); tip1 = self.v(c + Vector((0, 0, sz * r)))
        nj = len(P[0])
        for j in range(nj):
            F.append(self.f([V[0][(j + 1) % nj], V[0][j], tip0]))
            F.append(self.f([V[-1][j], V[-1][(j + 1) % nj], tip1]))
        return self.fix(F)

    def plate(self, ra, rb, ta, tb, th, up=(0, 1, 0)):
        """wing / stabiliser slab: root front/back, tip front/back + thickness (mod_tkwair plate())"""
        up = Vector(up) * (th / 2); ra, rb, ta, tb = map(Vector, (ra, rb, ta, tb))
        return self.hexa([ra - up, ta - up, ra + up, ta + up, rb - up, tb - up, rb + up, tb + up])

    def airfoil(self, root, tip, nchord=10, closed=True):
        """lofted airfoil between sections. root/tip = (le_point, chord_vec, up_vec, thickness_ratio)"""
        def sec(le, ch, up, tr):
            le, ch, up = Vector(le), Vector(ch), Vector(up).normalized(); L = ch.length
            pts = []
            us = [(1 - math.cos(i / nchord * PI)) / 2 for i in range(nchord + 1)]
            th = lambda u: 5 * tr * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4) * L
            for u in us: pts.append(le + ch * u + up * th(u))                      # upper LE->TE
            for u in reversed(us[1:-1]): pts.append(le + ch * u - up * th(u))      # lower TE->LE
            return pts
        P = [sec(*root), sec(*tip)]
        V, F, _ = self.grid(P, wrap=True)
        if closed: F.append(self.f(V[1])); F.append(self.f(V[0][::-1]))
        return self.fix(F)

    def poly_prism(self, pts2, z0, z1, axis='z', at=(0, 0, 0)):
        """extrude a 2D polygon (u,v) along axis between z0..z1 (axis z: (u,v)=(x,y); x: (u,v)=(z,y); y: (u,v)=(x,z))"""
        at = Vector(at)
        def P3(u, v, w):
            if axis == 'z': return at + Vector((u, v, w))
            if axis == 'x': return at + Vector((w, v, u))
            return at + Vector((u, w, v))
        A = [self.v(P3(u, v, z0)) for u, v in pts2]; B = [self.v(P3(u, v, z1)) for u, v in pts2]
        n = len(pts2); F = [self.f([A[j], A[(j + 1) % n], B[(j + 1) % n], B[j]]) for j in range(n)]
        F.append(self.f(B)); F.append(self.f(A[::-1]))
        return self.fix(F)

    def disc(self, c, nrm, r, n=16, th=0.004):
        """thin coin (lights, caps)"""
        nrm = Vector(nrm).normalized(); c = Vector(c)
        return self.cyl(c - nrm * th / 2, c + nrm * th / 2, r, r, n)

    # -- build ---------------------------------------------------------------------------
    def build(self, coll):
        me = bpy.data.meshes.new(self.name)
        bm = self.bm
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
        bm.to_mesh(me); bm.free(); self.bm = None
        me.validate(clean_customdata=False)
        me.transform(E2B)                                   # game -> Blender axes (proper rotation, normals kept)
        ob = bpy.data.objects.new(self.name, me); coll.objects.link(ob)
        R4 = (E2B.to_3x3() @ self.rot @ E2B.to_3x3().inverted()).to_4x4(); R4.translation = E2B @ self.pivot
        ob.matrix_world = R4
        for p in me.polygons: p.use_smooth = True
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(self.angle)
        self.obj = ob
        return ob

    def finish(self):
        """bevel (angle limited, faces flagged nobev excluded) + weighted normals; run AFTER the UV atlas so chamfers inherit UVs"""
        ob = self.obj; me = ob.data
        if self.bevel > 0 and len(me.polygons):
            vg = ob.vertex_groups.new(name='bev')
            nb = me.attributes['nobev'].data
            idx = set()
            for p in me.polygons:
                if nb[p.index].value == 0: idx.update(p.vertices)
            vg.add(list(idx), 1.0, 'REPLACE')
            b = ob.modifiers.new('Bevel', 'BEVEL'); b.width = self.bevel; b.segments = self.seg
            b.limit_method = 'ANGLE'; b.angle_limit = math.radians(self.angle); b.harden_normals = True
            b.miter_outer = 'MITER_ARC'; b.use_clamp_overlap = True; b.vertex_group = 'bev'
            w = ob.modifiers.new('WN', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 50
            with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
                bpy.ops.object.modifier_apply(modifier='Bevel'); bpy.ops.object.modifier_apply(modifier='WN')
            g = ob.vertex_groups.get('bev')
            if g: ob.vertex_groups.remove(g)
            me.validate(clean_customdata=False)
        self.obj = ob
        return ob


def tris_of(ob):
    me = ob.data
    return sum(len(p.vertices) - 2 for p in me.polygons)


def add_anchor(name, p, parent=None, rot=None, coll=None, d=None):
    """named empty 'anchor_<name>'. p / rot / d are in the PARENT's game frame (model frame when parent is the root).
    rot: 3x3 game orientation, or d: direction for the anchor's local +Z"""
    e = bpy.data.objects.new('anchor_' + name, None); e.empty_display_type = 'ARROWS'; e.empty_display_size = .25
    (coll or bpy.context.scene.collection).objects.link(e)
    if d is not None: rot = from_dir((0, 0, 0), d).to_3x3()
    R = rot if rot is not None else Matrix.Identity(3)
    R4 = (E2B.to_3x3() @ Matrix(R) @ E2B.to_3x3().inverted()).to_4x4(); R4.translation = E2B @ Vector(p)
    if parent is not None:
        e.parent = parent; e.matrix_parent_inverse = Matrix.Identity(4); e.matrix_basis = R4
    else:
        e.matrix_world = R4
    return e


def empty(name, coll, p=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); coll.objects.link(e); e.location = E2B @ Vector(p); return e


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.unit_settings.system = 'METRIC'
    return sc


# ═════════════════════════════════════════ UV atlas ═════════════════════════════════════════
def uv_atlas(objs, margin=0.0025):
    """one atlas over all objects: smart project, scale islands by per-face density, pack together"""
    for ob in objs:
        me = ob.data
        if not me.uv_layers: me.uv_layers.new(name='UVMap')
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs: ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    # smart_project normalises each object's islands to its own world scale -> re-scale islands so that
    # uv area / world area is constant across objects and multiplied by the density attribute
    for ob in objs:
        me = ob.data; uv = me.uv_layers.active.data
        den = me.attributes['den'].data
        mw = ob.matrix_world.to_3x3()
        wa = 0.0; ua = 0.0
        co = [mw @ v.co for v in me.vertices]
        for p in me.polygons:
            li = list(p.loop_indices); vi = list(p.vertices)
            for k in range(1, len(li) - 1):
                a, b, c = co[vi[0]], co[vi[k]], co[vi[k + 1]]
                wa += ((b - a).cross(c - a)).length / 2
                A, B, C = uv[li[0]].uv, uv[li[k]].uv, uv[li[k + 1]].uv
                ua += abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / 2
        base = math.sqrt(wa / ua) if ua > 0 else 1.0
        for p in me.polygons:
            s = base * math.sqrt(den[p.index].value)
            for li in p.loop_indices: uv[li].uv = uv[li].uv * s
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    try:
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE')
    except TypeError:
        bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


# ═════════════════════════════════════════ baking ═════════════════════════════════════════
def _img(name, res, float_buf=False, color='Non-Color'):
    if name in bpy.data.images: bpy.data.images.remove(bpy.data.images[name])
    im = bpy.data.images.new(name, res, res, alpha=True, float_buffer=float_buf)
    im.colorspace_settings.name = color
    im.generated_color = (0, 0, 0, 0)
    return im


def _px(im):
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(-1, 4)


def bake_data(objs, res, bmin, bmax, ao_dist=0.6, ao_samples=24, edge_r=0.012, displaced=()):
    """bake position / normal / sid / edge / AO of all objs into one atlas; returns dict of numpy arrays (res*res)"""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    try: sc.cycles.use_denoising = False
    except Exception: pass
    sc.render.bake.margin = 4; sc.render.bake.use_clear = True; sc.render.bake.target = 'IMAGE_TEXTURES'
    if sc.world is None: sc.world = bpy.data.worlds.new('W')
    sc.world.light_settings.distance = ao_dist
    mat = bpy.data.materials.new('BAKE'); mat.use_nodes = True; nt = mat.node_tree; N = nt.nodes; L = nt.links
    for n in list(N): N.remove(n)
    out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); L.new(em.outputs[0], out.inputs[0])
    geo = N.new('ShaderNodeNewGeometry'); att = N.new('ShaderNodeAttribute'); att.attribute_name = 'sid'; att.attribute_type = 'GEOMETRY'
    attd = N.new('ShaderNodeAttribute'); attd.attribute_name = 'den'
    tex = N.new('ShaderNodeTexImage'); N.active = tex; tex.select = True
    saved = {}
    for ob in objs:
        saved[ob.name] = [s.material for s in ob.material_slots]
        ob.data.materials.clear(); ob.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs: ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bmin, bmax = Vector(bmin), Vector(bmax); ext = bmax - bmin
    R = {}

    def run(name, src_fn, samples=1, kind='EMIT'):
        for l in list(em.inputs[0].links): L.remove(l)
        im = _img('bk_' + name, res, float_buf=True); tex.image = im
        if src_fn: src_fn()
        sc.cycles.samples = samples
        t = time.time(); bpy.ops.object.bake(type=kind); log('bake', name, res, '%.1fs' % (time.time() - t))
        R[name] = _px(im)
        bpy.data.images.remove(im)

    def pos():   # (P - bmin)/ext  (Blender world space)
        sub = N.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = bmin
        dv = N.new('ShaderNodeVectorMath'); dv.operation = 'DIVIDE'; dv.inputs[1].default_value = ext
        L.new(geo.outputs['Position'], sub.inputs[0]); L.new(sub.outputs[0], dv.inputs[0]); L.new(dv.outputs[0], em.inputs[0])
    def nor():
        m = N.new('ShaderNodeVectorMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = (.5, .5, .5); m.inputs[2].default_value = (.5, .5, .5)
        L.new(geo.outputs['Normal'], m.inputs[0]); L.new(m.outputs[0], em.inputs[0])
    def sid():
        c = N.new('ShaderNodeCombineXYZ'); d1 = N.new('ShaderNodeMath'); d1.operation = 'DIVIDE'; d1.inputs[1].default_value = 255.0
        L.new(att.outputs['Fac'], d1.inputs[0]); L.new(d1.outputs[0], c.inputs[0]); L.new(attd.outputs['Fac'], c.inputs[1]); L.new(c.outputs[0], em.inputs[0])
    def edge():  # 1 - dot(bevelN, N), amplified
        bv = N.new('ShaderNodeBevel'); bv.samples = 8; bv.inputs['Radius'].default_value = edge_r
        dp = N.new('ShaderNodeVectorMath'); dp.operation = 'DOT_PRODUCT'
        L.new(bv.outputs[0], dp.inputs[0]); L.new(geo.outputs['Normal'], dp.inputs[1])
        m = N.new('ShaderNodeMath'); m.operation = 'SUBTRACT'; m.inputs[0].default_value = 1.0; L.new(dp.outputs['Value'], m.inputs[1])
        L.new(m.outputs[0], em.inputs[0])

    run('pos', pos); run('nor', nor); run('sid', sid); run('edge', edge, samples=8)
    # AO: moving parts are moved far away so they don't occlude each other
    keep = {}
    for i, ob in enumerate(displaced):
        keep[ob.name] = ob.matrix_world.copy(); ob.matrix_world.translation += Vector((400 + 60 * i, 0, 0))
    run('ao', None, samples=ao_samples, kind='AO')
    for ob in displaced: ob.matrix_world = keep[ob.name]
    for ob in objs:
        ob.data.materials.clear()
        for m in saved[ob.name]: ob.data.materials.append(m)
    bpy.data.materials.remove(mat)
    cov = R['pos'][:, 3] > 0.5
    P = R['pos'][:, :3] * np.array(ext, np.float32) + np.array(bmin, np.float32)        # Blender world
    Pg = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)                                      # -> game
    Nb = R['nor'][:, :3] * 2 - 1
    Ng = np.stack([Nb[:, 0], Nb[:, 2], -Nb[:, 1]], 1)
    Ng /= np.maximum(np.linalg.norm(Ng, axis=1, keepdims=True), 1e-6)
    return dict(res=res, cov=cov, P=Pg.astype(np.float32), N=Ng.astype(np.float32),
                sid=np.rint(R['sid'][:, 0] * 255).astype(np.int32), den=R['sid'][:, 1],
                edge=np.clip(R['edge'][:, 0] * 6, 0, 1), ao=np.clip(R['ao'][:, 0], 0, 1))


# ═════════════════════════════════════════ numpy painter toolkit ═════════════════════════════════════════
_TBL = np.random.RandomState(1234).rand(1 << 16).astype(np.float32)


def _hash(i, j, k):
    return _TBL[((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) & 0xFFFF]


def vnoise(p):
    """3D value noise in [0,1], p (n,3)"""
    fl = np.floor(p); f = p - fl; u = f * f * (3 - 2 * f); i = fl.astype(np.int64)
    x, y, z = i[:, 0], i[:, 1], i[:, 2]; ux, uy, uz = u[:, 0], u[:, 1], u[:, 2]
    def L(a, b, t): return a + (b - a) * t
    c00 = L(_hash(x, y, z), _hash(x + 1, y, z), ux); c10 = L(_hash(x, y + 1, z), _hash(x + 1, y + 1, z), ux)
    c01 = L(_hash(x, y, z + 1), _hash(x + 1, y, z + 1), ux); c11 = L(_hash(x, y + 1, z + 1), _hash(x + 1, y + 1, z + 1), ux)
    return L(L(c00, c10, uy), L(c01, c11, uy), uz)


def fbm(p, scale=1.0, octaves=4, lac=2.03, gain=0.5, seed=0):
    p = p * scale + seed * 17.13; s = 0; a = 1.0; n = 0
    for k in range(octaves):
        s = s + a * vnoise(p + k * 31.7); n += a; a *= gain; p = p * lac
    return s / n


def cellhash(p, size, seed=0):
    """random value per 3D cell of given size (digital camo blocks, panel tone)"""
    i = np.floor(p / size).astype(np.int64)
    return _hash(i[:, 0] + seed * 7919, i[:, 1] + seed * 104729, i[:, 2])


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t)
    if a.ndim == 2 and t.ndim == 1: t = t[:, None]
    return a + (b - a) * t


def col(*c):
    return np.array(c, np.float32)


def srgb2lin(c):
    c = np.asarray(c, np.float32); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin2srgb(c):
    c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def hexc(h):
    """sRGB hex -> linear rgb"""
    h = h.lstrip('#'); return srgb2lin([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def line_cov(d, w, ts):
    """anti-aliased coverage of a line of width w at distance d (texel size ts)"""
    return np.clip(0.5 + (w * 0.5 - np.abs(d)) / np.maximum(ts, 1e-5), 0, 1)


def plane_lines(P, N, axis, coords, w, ts, jitter=None):
    """grooves where the surface crosses planes P[axis]=c (c in coords); returns coverage and nearest-plane index"""
    x = P[:, axis]; cs = np.asarray(sorted(coords), np.float32)
    k = np.clip(np.searchsorted(cs, x), 1, len(cs) - 1)
    d0 = x - cs[k - 1]; d1 = cs[k] - x; d = np.minimum(d0, d1); idx = np.where(d0 < d1, k - 1, k)
    s = np.sqrt(np.clip(1 - N[:, axis] ** 2, 0.0, 1))          # surface crossing angle -> true seam width
    c = line_cov(d / np.maximum(s, 0.08), w, ts) * sstep(0.08, 0.3, s)
    return c, idx, np.where(d0 < d1, d0, -d1)


def rivet_rows(P, N, axis, coords, along, off, pitch, r, ts):
    """dome rivets on rows parallel to plane lines (offset 'off' each side), 'along' = per-texel arc coordinate"""
    x = P[:, axis]; cs = np.asarray(sorted(coords), np.float32)
    k = np.clip(np.searchsorted(cs, x), 1, len(cs) - 1)
    d = np.where(x - cs[k - 1] < cs[k] - x, x - cs[k - 1], x - cs[k])
    s = np.sqrt(np.clip(1 - N[:, axis] ** 2, 0.0, 1)); d = d / np.maximum(s, .08)
    dd = np.minimum(np.abs(np.abs(d) - off), 1)
    a = (along / pitch) % 1.0; da = np.abs(a - 0.5) * pitch
    rr = np.sqrt(dd * dd + da * da)
    h = np.clip(1 - (rr / r) ** 2, 0, 1)
    return np.sqrt(h) * sstep(.08, .3, s)


def rect_mask(u, v, u0, u1, v0, v1):
    return (u >= u0) & (u <= u1) & (v >= v0) & (v <= v1)


def rect_outline(u, v, u0, u1, v0, v1, w, ts, r=0.0):
    """anti-aliased outline of a (rounded) rectangle in local 2D coords"""
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2; hu, hv = (u1 - u0) / 2 - r, (v1 - v0) / 2 - r
    qx = np.abs(u - cu) - hu; qy = np.abs(v - cv) - hv
    sd = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - r
    return line_cov(sd, w, ts), sd


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy or 1e-9
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1)
    return np.hypot(px - ax - t * dx, py - ay - t * dy)


# ---- stroke font (unit box: x 0..1 (width .62), y 0..1), polylines / ('c', cx, cy, r) circles ----
_F = {
    '0': [[(0, 0), (.6, 0), (.6, 1), (0, 1), (0, 0)]], '1': [[(.15, .8), (.35, 1), (.35, 0)], [(.1, 0), (.6, 0)]],
    '2': [[(0, 1), (.6, 1), (.6, .5), (0, .5), (0, 0), (.6, 0)]], '3': [[(0, 1), (.6, 1), (.6, 0), (0, 0)], [(.15, .5), (.6, .5)]],
    '4': [[(0, 1), (0, .45), (.6, .45)], [(.45, 1), (.45, 0)]], '5': [[(.6, 1), (0, 1), (0, .55), (.6, .55), (.6, 0), (0, 0)]],
    '6': [[(.6, 1), (0, 1), (0, 0), (.6, 0), (.6, .55), (0, .55)]], '7': [[(0, 1), (.6, 1), (.25, 0)]],
    '8': [[(0, 0), (.6, 0), (.6, 1), (0, 1), (0, 0)], [(0, .52), (.6, .52)]], '9': [[(0, 0), (.6, 0), (.6, 1), (0, 1), (0, .48), (.6, .48)]],
    'A': [[(0, 0), (.3, 1), (.6, 0)], [(.12, .38), (.48, .38)]], 'B': [[(0, 0), (0, 1), (.5, 1), (.55, .75), (.45, .52), (0, .52)], [(.45, .52), (.6, .3), (.5, 0), (0, 0)]],
    'C': [[(.6, 1), (0, 1), (0, 0), (.6, 0)]], 'D': [[(0, 0), (0, 1), (.4, 1), (.6, .75), (.6, .25), (.4, 0), (0, 0)]],
    'E': [[(.6, 1), (0, 1), (0, 0), (.6, 0)], [(0, .5), (.45, .5)]], 'F': [[(.6, 1), (0, 1), (0, 0)], [(0, .5), (.45, .5)]],
    'G': [[(.6, 1), (0, 1), (0, 0), (.6, 0), (.6, .45), (.3, .45)]], 'H': [[(0, 0), (0, 1)], [(.6, 0), (.6, 1)], [(0, .5), (.6, .5)]],
    'I': [[(.3, 0), (.3, 1)], [(.1, 0), (.5, 0)], [(.1, 1), (.5, 1)]], 'K': [[(0, 0), (0, 1)], [(.6, 1), (0, .45), (.6, 0)]],
    'L': [[(0, 1), (0, 0), (.6, 0)]], 'M': [[(0, 0), (0, 1), (.3, .5), (.6, 1), (.6, 0)]], 'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]],
    'O': [[(0, 0), (.6, 0), (.6, 1), (0, 1), (0, 0)]], 'P': [[(0, 0), (0, 1), (.6, 1), (.6, .5), (0, .5)]],
    'R': [[(0, 0), (0, 1), (.6, 1), (.6, .5), (0, .5), (.6, 0)]], 'S': [[(.6, 1), (0, 1), (0, .5), (.6, .5), (.6, 0), (0, 0)]],
    'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'U': [[(0, 1), (0, 0), (.6, 0), (.6, 1)]], 'V': [[(0, 1), (.3, 0), (.6, 1)]],
    'W': [[(0, 1), (.15, 0), (.3, .6), (.45, 0), (.6, 1)]], 'X': [[(0, 0), (.6, 1)], [(0, 1), (.6, 0)]], 'Y': [[(0, 1), (.3, .5), (.6, 1)], [(.3, .5), (.3, 0)]],
    'Z': [[(0, 1), (.6, 1), (0, 0), (.6, 0)]], '-': [[(.1, .5), (.5, .5)]], '.': [('c', .3, .05, .05)], ' ': [],
    '!': [[(.3, 1), (.3, .3)], ('c', .3, .05, .05)], '/': [[(0, 0), (.6, 1)]],
    # Hangul blocks used on ROK aircraft (width 1.0)
    '육': [('c', .5, .8, .15), [(.1, .55), (.9, .55)], [(.35, .55), (.35, .42)], [(.65, .55), (.65, .42)], [(.18, .3), (.82, .3), (.82, 0)]],
    '군': [[(.2, .95), (.8, .95), (.8, .72)], [(.08, .6), (.92, .6)], [(.5, .6), (.5, .42)], [(.22, .32), (.22, .04), (.85, .04)]],
    '八': [[(.4, .9), (.35, .5), (.05, .05)], [(.6, .9), (.68, .45), (.95, .05)]], '一': [[(.05, .5), (.95, .5)]],
}


def text_mask(u, v, s, x0, y0, hgt, stroke=0.13, ts=None, adv=0.85, center=True):
    """stroke text in local 2D coords (u right, v up); returns coverage"""
    wch = lambda ch: 1.15 if ord(ch) > 0x2000 else adv
    W = sum(wch(ch) for ch in s) * hgt
    if center: x0 = x0 - W / 2 + (adv - .62) * hgt / 2; y0 = y0 - hgt / 2
    m = np.zeros_like(u); sw = stroke * hgt
    cx = x0
    for ch in s:
        g = _F.get(ch, [])
        sel = (u > cx - sw) & (u < cx + hgt * 1.1 + sw) & (v > y0 - sw) & (v < y0 + hgt + sw)
        if sel.any():
            uu, vv = u[sel], v[sel]; dmin = np.full(uu.shape, 9.0, np.float32)
            for st in g:
                if st and st[0] == 'c':
                    _, ccx, ccy, r = st
                    dmin = np.minimum(dmin, np.abs(np.hypot(uu - (cx + ccx * hgt), vv - (y0 + ccy * hgt)) - r * hgt))
                else:
                    for (ax, ay), (bx, by) in zip(st[:-1], st[1:]):
                        dmin = np.minimum(dmin, seg_dist(uu, vv, cx + ax * hgt, y0 + ay * hgt, cx + bx * hgt, y0 + by * hgt))
            tsx = ts[sel] if ts is not None else 0.003
            m[sel] = np.maximum(m[sel], line_cov(dmin, sw, tsx))
        cx += wch(ch) * hgt
    return m


def star_sd(u, v, r, ri=0.382):
    """signed distance-ish to a 5 point star (point up), negative inside"""
    a = np.arctan2(u, v); rr = np.hypot(u, v)
    k = (a % (2 * PI / 5)) / (2 * PI / 5)                     # 0..1 between two tips
    t = np.abs(k - 0.5) * 2                                     # 1 at tips, 0 at valleys
    # radius of star edge along this angle (piecewise linear in polar approx)
    re = ri * r + (r - ri * r) * t ** 1.6
    return rr - re


def local2d(P, c, e1, e2):
    d = P - np.asarray(c, np.float32)
    return d @ np.asarray(e1, np.float32), d @ np.asarray(e2, np.float32)


class Paint:
    """texel painter context: data arrays restricted to covered texels + output buffers"""

    def __init__(self, D):
        self.D = D; self.res = D['res']
        self.idx = np.nonzero(D['cov'])[0]
        i = self.idx
        self.P, self.N, self.sid, self.edge, self.ao = D['P'][i], D['N'][i], D['sid'][i], D['edge'][i], D['ao'][i]
        n = len(i); self.n = n
        self.base = np.full((n, 3), .2, np.float32); self.rough = np.full(n, .6, np.float32); self.metal = np.zeros(n, np.float32)
        self.height = np.zeros(n, np.float32); self.emit = np.zeros((n, 3), np.float32)
        self.ts = self._texel_size()

    def _texel_size(self):
        r = self.res; P = self.D['P'].reshape(r, r, 3)
        dx = np.linalg.norm(P[:, 1:] - P[:, :-1], axis=2); dy = np.linalg.norm(P[1:] - P[:-1], axis=2)
        dx = np.pad(dx, ((0, 0), (0, 1)), mode='edge'); dy = np.pad(dy, ((0, 1), (0, 0)), mode='edge')
        t = np.minimum(dx, dy).reshape(-1)[self.idx]
        med = np.median(t[t > 0]) if np.any(t > 0) else 0.005
        t = np.where((t <= 0) | (t > med * 6), med, t)
        return t.astype(np.float32)

    def m(self, *sids):
        return np.isin(self.sid, sids)


def height_to_normal(D, Pt, strength=1.0):
    """tangent-space normal map (OpenGL +Y) from per-texel height (metres) by seam-aware finite differences"""
    r = D['res']; cov = D['cov'].reshape(r, r)
    H = np.zeros(r * r, np.float32); H[Pt.idx] = Pt.height; H = H.reshape(r, r)
    P = D['P'].reshape(r, r, 3)
    def grad(axis):
        Hp = np.roll(H, -1, axis); Hm = np.roll(H, 1, axis); Pp = np.roll(P, -1, axis); Pm = np.roll(P, 1, axis)
        cp = np.roll(cov, -1, axis); cm = np.roll(cov, 1, axis)
        dp = np.linalg.norm(Pp - P, axis=2); dm = np.linalg.norm(P - Pm, axis=2)
        lim = np.median(Pt.ts) * 4
        okp = cp & (dp < lim) & (dp > 1e-6); okm = cm & (dm < lim) & (dm > 1e-6)
        gp = np.where(okp, (Hp - H) / np.maximum(dp, 1e-6), 0); gm = np.where(okm, (H - Hm) / np.maximum(dm, 1e-6), 0)
        n = okp.astype(np.float32) + okm.astype(np.float32)
        return np.where(n > 0, (gp + gm) / np.maximum(n, 1), 0)
    gx = grad(1); gy = grad(0)                                   # image x = +u, image row (Blender bottom-up) = +v
    nx, ny = -gx * strength, -gy * strength; nz = np.ones_like(nx)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    out = np.stack([nx / l, ny / l, nz / l], 2) * .5 + .5
    out[~cov] = (.5, .5, 1.0)
    return out.reshape(-1, 3)


def dilate(img, cov, it=8):
    """push colours into uncovered texels (beyond bake margin) to avoid black bleeding at mip levels"""
    r = int(math.sqrt(len(cov))); A = img.reshape(r, r, -1).copy(); c = cov.reshape(r, r).copy()
    for _ in range(it):
        acc = np.zeros_like(A); n = np.zeros((r, r), np.float32)
        for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)):
            acc += np.roll(A * c[..., None], sh, ax); n += np.roll(c, sh, ax)
        new = (~c) & (n > 0)
        A[new] = acc[new] / n[new][:, None]; c = c | new
    return A.reshape(img.shape)


def save_png(name, arr, res, path, srgb=False):
    im = _img(name, res, float_buf=False, color='sRGB' if srgb else 'Non-Color')
    a = np.ones((res * res, 4), np.float32); a[:, :arr.shape[1]] = arr
    if srgb: a[:, :3] = lin2srgb(a[:, :3])
    im.pixels.foreach_set(a.reshape(-1)); im.filepath_raw = path; im.file_format = 'PNG'; im.save()
    return im


# ═════════════════════════════════════════ materials ═════════════════════════════════════════
def gltf_output_group():
    g = bpy.data.node_groups.get('glTF Material Output')
    if g: return g
    g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g.interface.new_socket('Thickness', in_out='INPUT', socket_type='NodeSocketFloat')
    return g


def make_paint_material(name, imgs, emissive=False, emit_strength=6.0):
    mat = bpy.data.materials.new(name); mat.use_nodes = True; nt = mat.node_tree; N = nt.nodes; L = nt.links
    bs = N['Principled BSDF']
    t = lambda im: (lambda n: (setattr(n, 'image', im), n)[1])(N.new('ShaderNodeTexImage'))
    tb = t(imgs['base']); L.new(tb.outputs['Color'], bs.inputs['Base Color'])
    to = t(imgs['orm']); sp = N.new('ShaderNodeSeparateColor'); L.new(to.outputs['Color'], sp.inputs[0])
    L.new(sp.outputs['Green'], bs.inputs['Roughness']); L.new(sp.outputs['Blue'], bs.inputs['Metallic'])
    tn = t(imgs['nrm']); nm = N.new('ShaderNodeNormalMap'); L.new(tn.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs['Normal'], bs.inputs['Normal'])
    go = N.new('ShaderNodeGroup'); go.node_tree = gltf_output_group(); L.new(sp.outputs['Red'], go.inputs['Occlusion'])
    if emissive:
        te = t(imgs['emit']); L.new(te.outputs['Color'], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = emit_strength
    return mat


def make_glass_material(name, tint=(0.02, 0.03, 0.035), alpha=0.35, rough=0.04):
    mat = bpy.data.materials.new(name); mat.use_nodes = True; bs = mat.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (*tint, 1); bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = 0.0; bs.inputs['Alpha'].default_value = alpha
    bs.inputs['Specular IOR Level'].default_value = 0.8
    mat.blend_method = 'BLEND'; mat.shadow_method = 'HASHED'; mat.use_backface_culling = False
    return mat


# ═════════════════════════════════════════ preview render ═════════════════════════════════════════
def preview(path, cam_pos, target, fov=40, res=(960, 540), samples=48, sun_el=32, sun_az=135, ground=0.0, ground_col=(0.20, 0.21, 0.16), extra=None, views=()):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16 if FAST else samples
    sc.cycles.use_denoising = False; sc.cycles.filter_width = 1.2; sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 2; sc.cycles.transmission_bounces = 2; sc.cycles.transparent_max_bounces = 8
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 4.0; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.02
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    try: sc.view_settings.look = 'AgX - Base Contrast' if sc.view_settings.view_transform == 'AgX' else 'Medium High Contrast'
    except Exception: pass
    sc.render.film_transparent = False
    w = sc.world or bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; N = w.node_tree.nodes; L = w.node_tree.links
    for n in list(N): N.remove(n)
    sky = N.new('ShaderNodeTexSky'); sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(sun_el); sky.sun_rotation = math.radians(sun_az)
    sky.altitude = 300; sky.air_density = 1.0; sky.dust_density = 1.0; sky.sun_disc = False
    bg = N.new('ShaderNodeBackground'); bg.inputs[1].default_value = 0.22; o = N.new('ShaderNodeOutputWorld')
    L.new(sky.outputs[0], bg.inputs[0]); L.new(bg.outputs[0], o.inputs[0])
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.2; sun.angle = math.radians(1.5)
    so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(90 - sun_el), 0, math.radians(sun_az + 90))
    if ground is not None:
        bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, ground)); gp = bpy.context.active_object; gp.name = 'preview_ground'
        gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gb = gm.node_tree.nodes['Principled BSDF']
        nz = gm.node_tree.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.6; nz.inputs['Detail'].default_value = 8
        rp = gm.node_tree.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*[c * .7 for c in ground_col], 1); rp.color_ramp.elements[1].color = (*[c * 1.25 for c in ground_col], 1)
        gm.node_tree.links.new(nz.outputs['Fac'], rp.inputs[0]); gm.node_tree.links.new(rp.outputs[0], gb.inputs['Base Color'])
        gb.inputs['Roughness'].default_value = 0.95; gp.data.materials.append(gm)
    cam = bpy.data.cameras.new('cam'); cam.angle = math.radians(fov); cam.clip_start = 0.02; cam.clip_end = 5000
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = gv(*cam_pos)
    d = gv(*target) - co.location; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    if extra: extra()
    sc.render.image_settings.file_format = 'PNG'
    for k, (suf, cp, tg, fv) in enumerate([('', cam_pos, target, fov)] + list(views)):
        cam.angle = math.radians(fv); co.location = gv(*cp)
        d = gv(*tg) - co.location; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = path.replace('.png', suf + '.png'); sc.cycles.samples = (16 if FAST else samples) if k == 0 else (8 if FAST else 20)
        t = time.time(); bpy.ops.render.render(write_still=True); log('preview', os.path.basename(sc.render.filepath), '%.1fs' % (time.time() - t))
    # clean up so that later exports don't include preview objects
    for ob in (so, co): bpy.data.objects.remove(ob)
    gp = bpy.data.objects.get('preview_ground')
    if gp: bpy.data.objects.remove(gp)


# ═════════════════════════════════════════ export ═════════════════════════════════════════
def export_glb(path, objs):
    # the exporter calls mesh.validate() with clean_customdata=True, which would drop custom (weighted) normals
    # of any mesh it has to fix -> fix them here first while keeping custom data
    for ob in objs:
        if ob.type == 'MESH' and ob.data.validate(verbose=False, clean_customdata=False):
            log('validate fixed', ob.name, 'again:', ob.data.validate(clean_customdata=False))
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs: ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_yup=True,
                              export_image_format='AUTO', export_texcoords=True, export_normals=True, export_tangents=False,
                              export_materials='EXPORT', export_cameras=False, export_lights=False, export_extras=False,
                              export_animations=False)
    return os.path.getsize(path)


def compress(raw, out, tex_size=2048):
    cmd = [GT, 'optimize', raw, out, '--compress', 'meshopt', '--texture-compress', 'webp', '--simplify', 'false',
           '--flatten', 'false', '--join', 'false', '--instance', 'false', '--palette', 'false', '--prune', 'false',
           '--texture-size', str(tex_size)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: log('gltf-transform FAILED', r.stdout[-800:], r.stderr[-800:])
    return os.path.getsize(out) if os.path.exists(out) else -1


# ═════════════════════════════════════════ asset driver ═════════════════════════════════════════
class Asset:
    """aid: asset id; build(asset) creates Parts/anchors; paint(Paint) fills buffers."""

    def __init__(self, aid, res=1024, glass=None, emissive=False, emit_strength=6.0, ao_dist=0.6, ao_samples=24, normal_strength=1.0,
                 lod_ratio=0.18, lod_drop_sids=(), replaces='', notes='', legacy=None):
        self.aid, self.res = aid, (min(res, 512) if FAST else res)
        self.glass, self.emissive, self.emit_strength = glass, emissive, emit_strength
        self.ao_dist, self.ao_samples, self.normal_strength = ao_dist, (8 if FAST else ao_samples), normal_strength
        self.lod_ratio, self.lod_drop_sids, self.replaces, self.notes, self.legacy = lod_ratio, set(lod_drop_sids), replaces, notes, legacy or {}
        self.parts, self.anchors, self.glass_sids = [], [], set()
        self.root = None; self.coll = None; self.T = {}; self.t0 = time.time()

    def part(self, *a, **k):
        p = Part(*a, **k); self.parts.append(p); return p

    def anchor(self, name, p, parent=None, rot=None, d=None):
        self.anchors.append((name, p, parent, rot, d))

    def run(self, build, paint, preview_args, lod=True):
        sc = reset(); self.coll = sc.collection
        build(self)
        self.root = empty(self.aid, self.coll)
        objs = []
        for p in self.parts:
            ob = p.build(self.coll); objs.append(ob)
        byname = {p.name: p for p in self.parts}
        for p in self.parts:                 # parts with a parent part: pivot/rot are in the parent's local game frame
            if p.parent is None:
                mw = p.obj.matrix_world.copy(); p.obj.parent = self.root; p.obj.matrix_world = mw
            else:
                loc = p.obj.matrix_world.copy(); p.obj.parent = byname[p.parent].obj
                p.obj.matrix_parent_inverse = Matrix.Identity(4); p.obj.matrix_basis = loc
        bpy.context.view_layer.update()
        anchor_objs = []
        bpy.context.view_layer.update()
        for name, pos, parent, rot, d in self.anchors:
            par = self.root if parent is None else byname[parent].obj
            anchor_objs.append(add_anchor(name, pos, par, rot, self.coll, d))
        # UV atlas on the un-bevelled meshes, then bevel + weighted normals (chamfers inherit UVs)
        uv_atlas(objs)
        for p in self.parts: p.finish()
        self.T['geometry_s'] = round(time.time() - self.t0, 1)
        tris = {ob.name: tris_of(ob) for ob in objs}; self.T['tris'] = sum(tris.values()); self.T['tris_by_part'] = tris
        log(self.aid, 'tris', tris)
        bb = np.array([list(ob.matrix_world @ v.co) for ob in objs for v in ob.data.vertices])
        bmin, bmax = bb.min(0) - .05, bb.max(0) + .05
        moving = [ob for ob in objs if ob.name.startswith('part_')]
        t = time.time()
        D = bake_data(objs, self.res, bmin, bmax, self.ao_dist, self.ao_samples, displaced=moving)
        self.T['bake_s'] = round(time.time() - t, 1)
        t = time.time()
        Pt = Paint(D); log('atlas coverage %.1f%%' % (100 * D['cov'].mean())); paint(Pt)
        nrm = height_to_normal(D, Pt, self.normal_strength)
        self.T['paint_s'] = round(time.time() - t, 1)
        r = self.res; cov = D['cov']
        def full(a, fill):
            o = np.empty((r * r, a.shape[1]), np.float32); o[:] = fill; o[Pt.idx] = a; return dilate(o, cov)
        base = full(Pt.base, (.2, .2, .2))
        orm = full(np.stack([np.clip(Pt.ao_final if hasattr(Pt, 'ao_final') else Pt.ao, 0, 1), np.clip(Pt.rough, .03, 1), np.clip(Pt.metal, 0, 1)], 1), (1, .6, 0))
        tdir = os.path.join(ROOT, 'tex'); os.makedirs(tdir, exist_ok=True)
        imgs = {'base': save_png(self.aid + '_basecolor', base, r, os.path.join(tdir, self.aid + '_basecolor.png'), srgb=True),
                'orm': save_png(self.aid + '_orm', orm, r, os.path.join(tdir, self.aid + '_orm.png')),
                'nrm': save_png(self.aid + '_normal', nrm, r, os.path.join(tdir, self.aid + '_normal.png'))}
        if self.emissive:
            em = full(Pt.emit, (0, 0, 0)); mx = max(float(em.max()), 1e-6)
            imgs['emit'] = save_png(self.aid + '_emissive', em / mx, r, os.path.join(tdir, self.aid + '_emissive.png'), srgb=True)
            self.emit_strength = mx
        pm = make_paint_material(self.aid + '_paint', imgs, self.emissive, self.emit_strength)
        gm = make_glass_material(self.aid + '_glass', **(self.glass or {})) if self.glass_sids else None
        gs = np.array(sorted(self.glass_sids), np.int32)
        for ob in objs:
            me = ob.data; me.materials.clear(); me.materials.append(pm)
            if gm is not None:
                me.materials.append(gm)
                sid = np.empty(len(me.polygons), np.int32); me.attributes['sid'].data.foreach_get('value', sid)
                mi = np.isin(sid, gs).astype(np.int32); me.polygons.foreach_set('material_index', mi)
        # preview + export
        pdir = os.path.join(ROOT, 'preview'); os.makedirs(pdir, exist_ok=True)
        if preview_args is not None and not os.environ.get('NOPREV'):
            preview(os.path.join(pdir, self.aid + '.png'), **preview_args)
        allobjs = [self.root] + objs + anchor_objs
        raw = os.path.join(ROOT, 'raw', self.aid + '.glb'); os.makedirs(os.path.dirname(raw), exist_ok=True)
        self.T['raw_bytes'] = export_glb(raw, allobjs)
        out = os.path.join(ROOT, 'glb', self.aid + '.glb'); os.makedirs(os.path.dirname(out), exist_ok=True)
        self.T['bytes'] = compress(raw, out, r)
        # LOD: drop interior sids, decimate, small textures
        lod_file = None
        if lod:
            self._lod_drop(objs)
            for ob in objs:
                d = ob.modifiers.new('Dec', 'DECIMATE'); d.ratio = self.lod_ratio; d.use_collapse_triangulate = True
                with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
                    bpy.ops.object.modifier_apply(modifier='Dec')
            self.T['lod_tris'] = sum(tris_of(ob) for ob in objs)
            rawl = os.path.join(ROOT, 'raw', self.aid + '_lod.glb'); export_glb(rawl, allobjs)
            lod_file = 'glb/%s_lod.glb' % self.aid
            self.T['lod_bytes'] = compress(rawl, os.path.join(ROOT, lod_file), 512)
        anchors = {}
        bpy.context.view_layer.update()
        for e in anchor_objs:
            p = B2E @ e.matrix_world.translation; anchors[e.name[7:]] = [round(p.x, 4), round(p.y, 4), round(p.z, 4)]
        man = dict(id=self.aid, file='glb/%s.glb' % self.aid, lod=lod_file, tris=self.T['tris'], lod_tris=self.T.get('lod_tris'),
                   bytes=self.T['bytes'], lod_bytes=self.T.get('lod_bytes'), raw_bytes=self.T['raw_bytes'], texture=r,
                   anchors=anchors, parts=[ob.name for ob in objs if ob.name.startswith('part_')],
                   nodes=[self.aid] + [ob.name for ob in objs], legacy=self.legacy, replaces=self.replaces, notes=self.notes,
                   bounds_game=self._bounds(objs), timing=self.T, preview=preview_args)
        mdir = os.path.join(ROOT, 'raw', 'manifest'); os.makedirs(mdir, exist_ok=True)
        json.dump(man, open(os.path.join(mdir, self.aid + '.json'), 'w'), indent=1)
        self.T['total_s'] = round(time.time() - self.t0, 1)
        log('DONE', self.aid, json.dumps(self.T))
        return man

    def _bounds(self, objs):
        # bounds of the static body at rest (exclude rotors) in game space, as measured for tkwair.md
        out = {}
        for ob in objs:
            bb = np.array([list(B2E @ (ob.matrix_world @ v.co)) for v in ob.data.vertices])
            if len(bb): out[ob.name] = [np.round(bb.min(0), 3).tolist(), np.round(bb.max(0), 3).tolist()]
        return out

    def _lod_drop(self, objs):
        if not self.lod_drop_sids: return
        for ob in objs:
            me = ob.data; bm = bmesh.new(); bm.from_mesh(me)
            L = bm.faces.layers.int.get('sid')
            kill = [f for f in bm.faces if f[L] in self.lod_drop_sids]
            if kill: bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.to_mesh(me); bm.free()
