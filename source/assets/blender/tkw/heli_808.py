# games: tkw
# budget: 70000 1.15
# maps: 2k
# heli_808.py — HERO: friendly ROK Army transport helicopter (fictional KUH-1 Surion-class, 808th unit) for the TKW heli
# sortie, seen from the door gunner's seat (full cabin interior) and from outside (co-op mates, intro, landing).
# Replaces mod_tkwair.js buildHeli(): 'tka_kh' (hull + cabin), 'tka_kr' (main rotor), 'tka_ktr' (tail rotor).
# The M134 itself is tkw/m134 (drawn at PIV by frame(piv, dw, hu)).
#
# This file ALSO hosts the "air kit" shared by tkw/nka.py, tkw/bomber.py and tkw/ordnance.py (A1 owns no lib file;
# REQUEST in notes/A1.md: move the kit section to blender/lib/air.py).  The asset itself only runs under __main__.
#
# Engine frame (skw3): metres, +X = port (left; the open door + M134 side), +Y up, +Z nose. Origin = cabin floor centre.
# glb layout (skw3 / P04 README): root 'heli_808' -> 'body' (static mesh) · EMPTY 'hub' at HUB (spins about +Y) -> 'hub_mesh'
#   + EMPTY 'blade0..3' (children of hub, pivot = hub centre) -> 'bladeN_mesh' · EMPTY 'tailrotor' at TRH (spins about +X)
#   -> 'tailrotor_mesh' · EMPTY 'door' (sliding door, modelled OPEN as drawn today; +Z 2.15 m = closed) -> 'door_mesh'
#   · pt_* EMPTY anchors (identity rotation) = the mod_tkwair.js constants (check.js compares them to anchors.json, 1 mm).
import os, sys, math, json, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'lib'))
import skw3 as K
import bpy, bmesh
from contextlib import contextmanager
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import numpy as np

PI = math.pi
FAST = K.FAST

# ══════════════════════════════════════════════ AIR KIT ══════════════════════════════════════════════
# Pipeline per asset (run_air):
#   1. geometry: Part objects (bmesh in the engine frame, per-face surface id 'sid' + texel density 'den' + 'nobev' flag)
#   2. one UV atlas (smart project, islands scaled by density, packed), then Bevel (angle) + WeightedNormal applied
#   3. Cycles CPU (2 threads) bakes of DATA only: world position, normal, sid, bevel-edge mask, AO (16 spp)
#   4. numpy texel painter per asset (camouflage, panel lines, rivets, hatches, insignia, stencils, wear, dirt, soot)
#      -> baseColor / ORM / height (-> tangent normal by seam-aware finite differences) / emissive
#   5. one glTF material '<name>_mat' (+ 'glass', alpha blend, double-sided) -> skw3 layout -> skw3.export / stats / turntable
E2B = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # engine -> Blender (x, -z, y) = skw3.g2b


def log(*a):
    print('[air]', *a, flush=True)


def trs(p=(0, 0, 0), yaw=0.0, pitch=0.0, roll=0.0, s=1.0):
    """engine M4.trs: T(p) * Ry(yaw) * Rx(-pitch) * Rz(roll) * S  (engine frame, used with Part.xf)"""
    M = Matrix.Translation(Vector(p)) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Rotation(-pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Z')
    if s != 1.0: M = M @ Matrix.Diagonal((s, s, s, 1))
    return M


def sq(v, e):
    return math.copysign(abs(v) ** (2.0 / e), v)


def span(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


def kf(Kk, z):
    """Catmull-Rom keys [z, v...] — same as mod_tkwair kf()"""
    i = 0
    while i < len(Kk) - 2 and z > Kk[i + 1][0]: i += 1
    a, b, c, d = Kk[max(i - 1, 0)], Kk[i], Kk[i + 1], Kk[min(i + 2, len(Kk) - 1)]
    t = min(max((z - b[0]) / ((c[0] - b[0]) or 1), 0), 1); t2 = t * t; t3 = t2 * t
    return [.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3) for k in range(1, len(b))]


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


class Part:
    """One exported node. node 'body' = static; any other name = moving part (EMPTY at pivot + '<node>_mesh').
    model=True: geometry in the asset (engine) frame; model=False: geometry relative to the pivot."""

    def __init__(self, name, pivot=(0, 0, 0), bevel=0.006, seg=1, angle=38, model=True, parent=None, displace=True):
        self.name, self.pivot, self.model, self.parent, self.displace = name, Vector(pivot), model, parent, displace
        self.bevel, self.seg, self.angle = bevel, seg, angle
        self.bm = bmesh.new()
        self.L_sid = self.bm.faces.layers.int.new('sid')
        self.L_den = self.bm.faces.layers.float.new('den')
        self.L_bev = self.bm.faces.layers.int.new('nobev')
        self.sid, self.den, self.nobev = 1, 1.0, 0
        self.M = Matrix.Identity(4)
        self.Minv = Matrix.Translation(-self.pivot) if model else Matrix.Identity(4)
        self.obj = None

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

    def _frame(self, ax):
        ax = Vector(ax).normalized()
        u = (Vector((0, 1, 0)) if abs(ax.y) < .9 else Vector((1, 0, 0))).cross(ax).normalized()
        return ax, u, ax.cross(u)

    def cyl(self, p0, p1, r0, r1=None, n=16, cap=True, a0=0.0):
        r1 = r0 if r1 is None else r1
        if max(r0, r1) < .03 and not self.nobev:                   # thin rods: smooth-shaded, no chamfers (bevel would double them)
            with self.S(nobev=1): return self.cyl(p0, p1, r0, r1, n, cap, a0)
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
        if max(R) < .03 and not self.nobev:
            with self.S(nobev=1): return self.tube(pts, R, n, cap)
        P = []; prev_u = None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if prev_u is None: _, prev_u, _ = self._frame(t)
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
        """lofted NACA-ish section between root and tip = (le_point, chord_vec, up_vec, thickness_ratio)"""
        def sec(le, ch, up, tr):
            le, ch, up = Vector(le), Vector(ch), Vector(up).normalized(); L = ch.length; pts = []
            us = [(1 - math.cos(i / nchord * PI)) / 2 for i in range(nchord + 1)]
            th = lambda u: 5 * tr * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4) * L
            for u in us: pts.append(le + ch * u + up * th(u))
            for u in reversed(us[1:-1]): pts.append(le + ch * u - up * th(u))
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
        nrm = Vector(nrm).normalized(); c = Vector(c)
        return self.cyl(c - nrm * th / 2, c + nrm * th / 2, r, r, n)

    def build(self, coll):
        """bmesh (pivot-relative, engine axes) -> Blender mesh object at the pivot"""
        me = bpy.data.meshes.new(self.name + '_mesh')
        bm = self.bm
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
        bm.to_mesh(me); bm.free(); self.bm = None
        me.validate(clean_customdata=False)
        me.transform(E2B)
        ob = bpy.data.objects.new(self.name if self.name == 'body' else self.name + '_mesh', me); coll.objects.link(ob)
        ob.matrix_world = Matrix.Translation(E2B @ self.pivot)
        for p in me.polygons: p.use_smooth = True
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(self.angle)
        self.obj = ob
        return ob

    def finish(self):
        """bevel (angle limited, 'nobev' faces excluded) + weighted normals; after the UV atlas so chamfers inherit UVs"""
        ob = self.obj; me = ob.data
        if self.bevel > 0 and len(me.polygons):
            # Blender's Bevel modifier ignores vertex_group unless limit_method == 'VGROUP' (the old ANGLE + vertex group
            # bevelled 'nobev' rods too -> thousands of sliver tris). Angle test + nobev exclusion -> edge bevel weights.
            bm = bmesh.new(); bm.from_mesh(me); lay = bm.faces.layers.int.get('nobev')
            wl = bm.edges.layers.float.get('bevel_weight_edge') or bm.edges.layers.float.new('bevel_weight_edge')
            lim = math.radians(self.angle)
            for e in bm.edges:
                lf = e.link_faces
                ok = len(lf) == 2 and all(f[lay] == 0 for f in lf) and lf[0].normal.angle(lf[1].normal, 0.0) > lim
                e[wl] = 1.0 if ok else 0.0
            bm.to_mesh(me); bm.free()
            b = ob.modifiers.new('Bevel', 'BEVEL'); b.width = self.bevel; b.segments = self.seg
            b.limit_method = 'WEIGHT'; b.harden_normals = True
            b.miter_outer = 'MITER_ARC'; b.use_clamp_overlap = True
        w = ob.modifiers.new('WN', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 50; w.mode = 'FACE_AREA_WITH_ANGLE'
        tr = ob.modifiers.new('tri', 'TRIANGULATE'); tr.keep_custom_normals = True; tr.quad_method = 'BEAUTY'; tr.ngon_method = 'BEAUTY'
        with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
            for mm in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=mm.name)
        g = ob.vertex_groups.get('bev')
        if g: ob.vertex_groups.remove(g)
        me.validate(clean_customdata=False)
        return ob


def tris_of(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


# ───────────── UV atlas ─────────────
NORMAL_GAIN = 2.5                                                  # height (m) -> tangent normal gain for every air asset (1.0 left the maps almost flat)
DEN_BY_SID = {}                                                    # per-asset texel-area multiplier by surface id (heli: hull x3, cabin x.55)


def uv_atlas(objs, margin=0.004):
    """one atlas over all objects: smart project, islands scaled to constant texel density x per-face 'den' (x DEN_BY_SID[sid]), packed"""
    for ob in objs:
        if not ob.data.uv_layers: ob.data.uv_layers.new(name='UVMap')
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs: ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for ob in objs:
        me = ob.data; uv = me.uv_layers.active.data; den = me.attributes['den'].data; sidl = me.attributes['sid'].data
        mw = ob.matrix_world.to_3x3(); co = [mw @ v.co for v in me.vertices]; wa = ua = 0.0
        for p in me.polygons:
            li = list(p.loop_indices); vi = list(p.vertices)
            for k in range(1, len(li) - 1):
                a, b, c = co[vi[0]], co[vi[k]], co[vi[k + 1]]
                wa += ((b - a).cross(c - a)).length / 2
                A, B, C = uv[li[0]].uv, uv[li[k]].uv, uv[li[k + 1]].uv
                ua += abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / 2
        base = math.sqrt(wa / ua) if ua > 0 else 1.0
        for p in me.polygons:
            s = base * math.sqrt(den[p.index].value * DEN_BY_SID.get(sidl[p.index].value, 1.0))
            for li in p.loop_indices: uv[li].uv = uv[li].uv * s
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    try:
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE')
    except TypeError:
        bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


# ───────────── data bakes ─────────────
def _img(name, res, float_buf=False, color='Non-Color'):
    if name in bpy.data.images: bpy.data.images.remove(bpy.data.images[name])
    im = bpy.data.images.new(name, res, res, alpha=True, float_buffer=float_buf)
    im.colorspace_settings.name = color; im.generated_color = (0, 0, 0, 0)
    return im


def _px(im):
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(-1, 4)


def bake_data(objs, res, bmin, bmax, ao_dist=0.6, ao_samples=16, edge_r=0.012, displaced=()):
    """bake position / normal / sid / edge / AO of all objs into one atlas -> dict of numpy arrays (res*res), engine frame"""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
    sc.render.threads_mode = 'FIXED'; sc.render.threads = 2                                   # DESIGN §3.1: 2 threads
    sc.render.bake.margin = 0; sc.render.bake.use_clear = True                    # exact coverage; gutters by dilate() from the own island; sc.render.bake.target = 'IMAGE_TEXTURES'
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
        sc.cycles.filter_width = .01 if name in ('pos', 'nor', 'sid') else 1.5   # point-sample ids: a 1.5 px filter mixes two faces' sid
        t = time.time(); bpy.ops.object.bake(type=kind); log('bake', name, res, '%.1fs' % (time.time() - t))
        R[name] = _px(im); bpy.data.images.remove(im)

    def pos():
        sub = N.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = bmin
        dv = N.new('ShaderNodeVectorMath'); dv.operation = 'DIVIDE'; dv.inputs[1].default_value = ext
        L.new(geo.outputs['Position'], sub.inputs[0]); L.new(sub.outputs[0], dv.inputs[0]); L.new(dv.outputs[0], em.inputs[0])

    def nor():
        m = N.new('ShaderNodeVectorMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = (.5, .5, .5); m.inputs[2].default_value = (.5, .5, .5)
        L.new(geo.outputs['Normal'], m.inputs[0]); L.new(m.outputs[0], em.inputs[0])

    def sid():
        c = N.new('ShaderNodeCombineXYZ'); d1 = N.new('ShaderNodeMath'); d1.operation = 'DIVIDE'; d1.inputs[1].default_value = 255.0
        L.new(att.outputs['Fac'], d1.inputs[0]); L.new(d1.outputs[0], c.inputs[0]); L.new(attd.outputs['Fac'], c.inputs[1]); L.new(c.outputs[0], em.inputs[0])

    def edge():
        bv = N.new('ShaderNodeBevel'); bv.samples = 8; bv.inputs['Radius'].default_value = edge_r
        dp = N.new('ShaderNodeVectorMath'); dp.operation = 'DOT_PRODUCT'
        L.new(bv.outputs[0], dp.inputs[0]); L.new(geo.outputs['Normal'], dp.inputs[1])
        m = N.new('ShaderNodeMath'); m.operation = 'SUBTRACT'; m.inputs[0].default_value = 1.0; L.new(dp.outputs['Value'], m.inputs[1])
        L.new(m.outputs[0], em.inputs[0])

    run('pos', pos); run('nor', nor); run('sid', sid); run('edge', edge, samples=4 if FAST else 8)
    keep = {}
    for i, e in enumerate(displaced):                                 # moving parts far away: no AO between hull and rotor
        keep[e.name] = e.location.copy(); e.location.x += 400 + 60 * i
    bpy.context.view_layer.update()
    run('ao', None, samples=4 if FAST else ao_samples, kind='AO')
    for e in displaced: e.location = keep[e.name]
    bpy.context.view_layer.update()
    for ob in objs:
        ob.data.materials.clear()
        for m in saved[ob.name]: ob.data.materials.append(m)
    bpy.data.materials.remove(mat)
    cov = R['pos'][:, 3] > 0.5
    P = R['pos'][:, :3] * np.array(ext, np.float32) + np.array(bmin, np.float32)
    Pg = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)
    Nb = R['nor'][:, :3] * 2 - 1
    Ng = np.stack([Nb[:, 0], Nb[:, 2], -Nb[:, 1]], 1)
    Ng /= np.maximum(np.linalg.norm(Ng, axis=1, keepdims=True), 1e-6)
    ao = np.clip(R['ao'][:, 0], 0, 1)
    if not FAST:                                                      # no OIDN in the Ubuntu Blender: [1 2 1] blur on the AO
        r = res; A = ao.reshape(r, r); c = cov.reshape(r, r).astype(np.float32)
        for _ in range(2):
            for ax in (0, 1):
                num = np.roll(A * c, 1, ax) + 2 * A * c + np.roll(A * c, -1, ax); den = np.roll(c, 1, ax) + 2 * c + np.roll(c, -1, ax)
                A = np.where(den > 0, num / np.maximum(den, 1e-6), A)
        ao = A.reshape(-1)
    return dict(res=res, cov=cov, P=Pg.astype(np.float32), N=Ng.astype(np.float32),
                sid=np.rint(R['sid'][:, 0] * 255).astype(np.int32), den=R['sid'][:, 1],
                edge=np.clip(R['edge'][:, 0] * 6, 0, 1), ao=ao)


# ───────────── numpy painter toolkit ─────────────
_TBL = np.random.RandomState(1234).rand(1 << 16).astype(np.float32)


def _hash(i, j, k):
    return _TBL[((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) & 0xFFFF]


def vnoise(p):
    fl = np.floor(p); f = p - fl; u = f * f * (3 - 2 * f); i = fl.astype(np.int64)
    x, y, z = i[:, 0], i[:, 1], i[:, 2]; ux, uy, uz = u[:, 0], u[:, 1], u[:, 2]
    L = lambda a, b, t: a + (b - a) * t
    c00 = L(_hash(x, y, z), _hash(x + 1, y, z), ux); c10 = L(_hash(x, y + 1, z), _hash(x + 1, y + 1, z), ux)
    c01 = L(_hash(x, y, z + 1), _hash(x + 1, y, z + 1), ux); c11 = L(_hash(x, y + 1, z + 1), _hash(x + 1, y + 1, z + 1), ux)
    return L(L(c00, c10, uy), L(c01, c11, uy), uz)


def fbm(p, scale=1.0, octaves=4, lac=2.03, gain=0.5, seed=0):
    p = p * scale + seed * 17.13; s = 0; a = 1.0; n = 0
    for k in range(octaves):
        s = s + a * vnoise(p + k * 31.7); n += a; a *= gain; p = p * lac
    return s / n


def cellhash(p, size, seed=0):
    i = np.floor(p / size).astype(np.int64)
    return _hash(i[:, 0] + seed * 7919, i[:, 1] + seed * 104729, i[:, 2])


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t); a = np.asarray(a, np.float32); b = np.asarray(b, np.float32)
    if t.ndim == 1 and (a.ndim == 2 or b.ndim == 2): t = t[:, None]
    return a + (b - a) * t


def srgb2lin(c):
    c = np.asarray(c, np.float32); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin2srgb(c):
    c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def hexc(h):
    """sRGB hex -> linear rgb"""
    h = h.lstrip('#'); return srgb2lin([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]).astype(np.float32)


def line_cov(d, w, ts):
    return np.clip(0.5 + (w * 0.5 - np.abs(d)) / np.maximum(ts, 1e-5), 0, 1)


def plane_lines(P, N, axis, coords, w, ts):
    """grooves where the surface crosses planes P[axis]=c -> (coverage, nearest index, signed distance)"""
    x = P[:, axis]; cs = np.asarray(sorted(coords), np.float32)
    k = np.clip(np.searchsorted(cs, x), 1, len(cs) - 1)
    d0 = x - cs[k - 1]; d1 = cs[k] - x; d = np.minimum(d0, d1); idx = np.where(d0 < d1, k - 1, k)
    s = np.sqrt(np.clip(1 - N[:, axis] ** 2, 0.0, 1))
    c = line_cov(d / np.maximum(s, 0.08), w, ts) * sstep(0.08, 0.3, s)
    return c, idx, np.where(d0 < d1, d0, -d1)


def rivet_rows(P, N, axis, coords, along, off, pitch, r, ts):
    x = P[:, axis]; cs = np.asarray(sorted(coords), np.float32)
    k = np.clip(np.searchsorted(cs, x), 1, len(cs) - 1)
    d = np.where(x - cs[k - 1] < cs[k] - x, x - cs[k - 1], x - cs[k])
    s = np.sqrt(np.clip(1 - N[:, axis] ** 2, 0.0, 1)); d = d / np.maximum(s, .08)
    dd = np.minimum(np.abs(np.abs(d) - off), 1)
    a = (along / pitch) % 1.0; da = np.abs(a - 0.5) * pitch
    rr = np.sqrt(dd * dd + da * da)
    return np.sqrt(np.clip(1 - (rr / r) ** 2, 0, 1)) * sstep(.08, .3, s)


def rect_outline(u, v, u0, u1, v0, v1, w, ts, r=0.0):
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2; hu, hv = (u1 - u0) / 2 - r, (v1 - v0) / 2 - r
    qx = np.abs(u - cu) - hu; qy = np.abs(v - cv) - hv
    sd = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - r
    return line_cov(sd, w, ts), sd


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy or 1e-9
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1)
    return np.hypot(px - ax - t * dx, py - ay - t * dy)


_F = {   # stroke font: unit box (x 0...6, y 0..1), polylines or ('c', cx, cy, r)
    '0': [[(.1, 0), (.5, 0), (.6, .12), (.6, .88), (.5, 1), (.1, 1), (0, .88), (0, .12), (.1, 0)]], '1': [[(.15, .8), (.35, 1), (.35, 0)], [(.1, 0), (.6, 0)]],
    '2': [[(0, 1), (.6, 1), (.6, .5), (0, .5), (0, 0), (.6, 0)]], '3': [[(0, 1), (.6, 1), (.6, 0), (0, 0)], [(.15, .5), (.6, .5)]],
    '4': [[(0, 1), (0, .45), (.6, .45)], [(.45, 1), (.45, 0)]], '5': [[(.6, 1), (0, 1), (0, .55), (.6, .55), (.6, 0), (0, 0)]],
    '6': [[(.6, 1), (0, 1), (0, 0), (.6, 0), (.6, .55), (0, .55)]], '7': [[(0, 1), (.6, 1), (.25, 0)]],
    '8': [[(.1, .54), (.02, .62), (.02, .92), (.1, 1), (.5, 1), (.58, .92), (.58, .62), (.5, .54), (.1, .54), (0, .45), (0, .09), (.1, 0), (.5, 0), (.6, .09), (.6, .45), (.5, .54)]], '9': [[(0, 0), (.6, 0), (.6, 1), (0, 1), (0, .48), (.6, .48)]],
    'A': [[(0, 0), (.3, 1), (.6, 0)], [(.12, .38), (.48, .38)]], 'B': [[(0, 0), (0, 1), (.5, 1), (.55, .75), (.45, .52), (0, .52)], [(.45, .52), (.6, .3), (.5, 0), (0, 0)]],
    'C': [[(.6, 1), (0, 1), (0, 0), (.6, 0)]], 'D': [[(0, 0), (0, 1), (.4, 1), (.6, .75), (.6, .25), (.4, 0), (0, 0)]],
    'E': [[(.6, 1), (0, 1), (0, 0), (.6, 0)], [(0, .5), (.45, .5)]], 'F': [[(.6, 1), (0, 1), (0, 0)], [(0, .5), (.45, .5)]],
    'G': [[(.6, 1), (0, 1), (0, 0), (.6, 0), (.6, .45), (.3, .45)]], 'H': [[(0, 0), (0, 1)], [(.6, 0), (.6, 1)], [(0, .5), (.6, .5)]],
    'I': [[(.3, 0), (.3, 1)], [(.1, 0), (.5, 0)], [(.1, 1), (.5, 1)]], 'J': [[(.6, 1), (.6, 0), (0, 0), (0, .3)]],
    'K': [[(0, 0), (0, 1)], [(.6, 1), (0, .45), (.6, 0)]], 'L': [[(0, 1), (0, 0), (.6, 0)]], 'M': [[(0, 0), (0, 1), (.3, .5), (.6, 1), (.6, 0)]],
    'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]], 'O': [[(0, 0), (.6, 0), (.6, 1), (0, 1), (0, 0)]], 'P': [[(0, 0), (0, 1), (.6, 1), (.6, .5), (0, .5)]],
    'Q': [[(0, 0), (.6, 0), (.6, 1), (0, 1), (0, 0)], [(.35, .25), (.7, -.1)]],
    'R': [[(0, 0), (0, 1), (.6, 1), (.6, .5), (0, .5), (.6, 0)]], 'S': [[(.6, 1), (0, 1), (0, .5), (.6, .5), (.6, 0), (0, 0)]],
    'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'U': [[(0, 1), (0, 0), (.6, 0), (.6, 1)]], 'V': [[(0, 1), (.3, 0), (.6, 1)]],
    'W': [[(0, 1), (.15, 0), (.3, .6), (.45, 0), (.6, 1)]], 'X': [[(0, 0), (.6, 1)], [(0, 1), (.6, 0)]], 'Y': [[(0, 1), (.3, .5), (.6, 1)], [(.3, .5), (.3, 0)]],
    'Z': [[(0, 1), (.6, 1), (0, 0), (.6, 0)]], '-': [[(.1, .5), (.5, .5)]], '.': [('c', .3, .05, .05)], ' ': [],
    '!': [[(.3, 1), (.3, .3)], ('c', .3, .05, .05)], '/': [[(0, 0), (.6, 1)]], '>': [[(0, 1), (.6, .5), (0, 0)]],
    '육': [('c', .5, .8, .15), [(.1, .55), (.9, .55)], [(.35, .55), (.35, .42)], [(.65, .55), (.65, .42)], [(.18, .3), (.82, .3), (.82, 0)]],
    '군': [[(.2, .95), (.8, .95), (.8, .72)], [(.08, .6), (.92, .6)], [(.5, .6), (.5, .42)], [(.22, .32), (.22, .04), (.85, .04)]],
    '八': [[(.4, .9), (.35, .5), (.05, .05)], [(.6, .9), (.68, .45), (.95, .05)]], '一': [[(.05, .5), (.95, .5)]],
}


def text_mask(u, v, s, x0, y0, hgt, stroke=0.13, ts=None, adv=0.85, center=True):
    """stroke text in local 2D coords (u = reader's right, v = up) -> coverage"""
    wch = lambda ch: 1.15 if ord(ch) > 0x2000 else adv
    W = sum(wch(ch) for ch in s) * hgt
    if center: x0 = x0 - W / 2 + (adv - .62) * hgt / 2; y0 = y0 - hgt / 2
    m = np.zeros_like(u); sw = stroke * hgt; cx = x0
    for ch in s:
        g = _F.get(ch, [])
        sel = (u > cx - sw) & (u < cx + hgt * 1.1 + sw) & (v > y0 - sw - .1 * hgt) & (v < y0 + hgt + sw)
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
    a = np.arctan2(u, v); rr = np.hypot(u, v)
    k = (a % (2 * PI / 5)) / (2 * PI / 5); t = np.abs(k - 0.5) * 2
    return rr - (ri * r + (r - ri * r) * t ** 1.6)


def side_uv(P, s):
    """marking coords on the side facing +X (s=1) / -X (s=-1), as a reader standing there sees them: u = right, v = up.
    (reader on the +X side faces -X: right = -Z)"""
    return (-P[:, 2] if s > 0 else P[:, 2]), P[:, 1]


class Paint:
    """texel painter context: data restricted to covered texels + output buffers"""

    def __init__(self, D):
        self.D = D; self.res = D['res']
        self.idx = np.nonzero(D['cov'])[0]; i = self.idx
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
        return np.where((t <= 0) | (t > med * 6), med, t).astype(np.float32)

    def m(self, *sids):
        return np.isin(self.sid, sids)


def height_to_normal(D, Pt, strength=1.0):
    """tangent-space normal map (OpenGL +Y) from per-texel height (metres), seam aware"""
    r = D['res']; cov = D['cov'].reshape(r, r)
    H = np.zeros(r * r, np.float32); H[Pt.idx] = Pt.height; H = H.reshape(r, r)
    P = D['P'].reshape(r, r, 3); lim = np.median(Pt.ts) * 4

    def grad(axis):
        Hp = np.roll(H, -1, axis); Hm = np.roll(H, 1, axis); Pp = np.roll(P, -1, axis); Pm = np.roll(P, 1, axis)
        cp = np.roll(cov, -1, axis); cm = np.roll(cov, 1, axis)
        dp = np.linalg.norm(Pp - P, axis=2); dm = np.linalg.norm(P - Pm, axis=2)
        okp = cp & (dp < lim) & (dp > 1e-6); okm = cm & (dm < lim) & (dm > 1e-6)
        gp = np.where(okp, (Hp - H) / np.maximum(dp, 1e-6), 0); gm = np.where(okm, (H - Hm) / np.maximum(dm, 1e-6), 0)
        n = okp.astype(np.float32) + okm.astype(np.float32)
        return np.where(n > 0, (gp + gm) / np.maximum(n, 1), 0)
    gx = grad(1); gy = grad(0)
    nx, ny = -gx * strength, -gy * strength; nz = np.ones_like(nx)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    out = np.stack([nx / l, ny / l, nz / l], 2) * .5 + .5
    out[~cov] = (.5, .5, 1.0)
    return out.reshape(-1, 3)


def soften(img, cov, r, passes=1):
    """masked separable [1 2 1] blur of an (r*r, c) map inside the covered texels (keeps island edges)"""
    A = img.reshape(r, r, -1).copy(); c = cov.reshape(r, r, 1).astype(np.float32)
    for _ in range(passes):
        for ax in (0, 1):
            num = np.roll(A * c, 1, ax) + 2 * A * c + np.roll(A * c, -1, ax); den = np.roll(c, 1, ax) + 2 * c + np.roll(c, -1, ax)
            A = np.where(den > 0, num / np.maximum(den, 1e-6), A)
    return A.reshape(img.shape)


def dilate(img, cov, it=8):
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


def save_webp(arr, res, path, quality=82):
    """extra texture (liveries) straight to WebP (Blender 4.0 writes WEBP); arr linear rgb -> sRGB"""
    im = _img(os.path.basename(path), res, float_buf=False, color='sRGB')
    a = np.ones((res * res, 4), np.float32); a[:, :3] = lin2srgb(arr[:, :3])
    im.pixels.foreach_set(a.reshape(-1)); im.filepath_raw = path; im.file_format = 'WEBP'
    sc = bpy.context.scene; sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = quality
    sc.render.image_settings.color_mode = 'RGB'
    im.save_render(path, scene=sc)
    bpy.data.images.remove(im)
    return os.path.getsize(path)


def gltf_output_group():
    g = bpy.data.node_groups.get('glTF Material Output')
    if g: return g
    g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g.interface.new_socket('Thickness', in_out='INPUT', socket_type='NodeSocketFloat')
    return g


def make_paint_material(name, imgs, emissive=False, emit_strength=6.0):
    mat = bpy.data.materials.new(name); mat.use_nodes = True; mat.use_backface_culling = True   # single-sided (P04-6)
    nt = mat.node_tree; N = nt.nodes; L = nt.links; bs = N['Principled BSDF']
    def t(im):
        n = N.new('ShaderNodeTexImage'); n.image = im; return n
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
    mat.blend_method = 'BLEND'; mat.shadow_method = 'HASHED'; mat.use_backface_culling = False
    return mat


def make_emissive_material(name, color=(1, .55, .2), strength=8.0):
    """factor-only emissive (flare): base black, KHR_materials_emissive_strength"""
    mat = bpy.data.materials.new(name); mat.use_nodes = True; bs = mat.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (0, 0, 0, 1); bs.inputs['Roughness'].default_value = 1.0
    bs.inputs['Emission Color'].default_value = (*color, 1); bs.inputs['Emission Strength'].default_value = strength
    mat.use_backface_culling = True
    return mat


def export_air(kit, path):
    """skw3.export settings minus TANGENT: three r187 derives the normal-map frame from screen-space derivatives when a mesh
    has no tangent attribute (tangentViewFrame), so tangents are ~12 % of each glb for nothing (A1 cap 4.0 MB)"""
    for o in kit.scene.objects: o.select_set(False)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
                              export_tangents=False, export_image_format='AUTO', export_cameras=False, export_lights=False,
                              export_extras=True, export_animations=False)
    return path


# ───────────── asset driver (skw3 layout) ─────────────
class Asset:
    """name = glb name; build(A) creates Parts / anchors; paint(Paint) fills T.base/rough/metal/height/emit"""

    def __init__(self, name, glass=None, emissive=False, ao_dist=0.6, ao_samples=16, normal_strength=1.0, edge_r=.012, notes='', tt_spp=16):
        self.kit = K.Kit(name)                                  # empty scene; res / games / budget from the script header
        self.name, self.res = name, self.kit.res
        self.glass, self.emissive = glass, emissive
        self.ao_dist, self.ao_samples, self.normal_strength, self.edge_r, self.notes, self.tt_spp = ao_dist, ao_samples, normal_strength, edge_r, notes, tt_spp
        self.parts, self.anchors, self.glass_sids, self.plain = [], [], set(), {}   # plain: sid -> bpy material (factor only)
        self.T = {}; self.t0 = time.time(); self.objs = []; self.empty_of = {}
        self.extra_tex = []                                    # (Paint -> rgb array, path) written after painting
        self.ao_keep = None                                    # sids whose baked AO goes into ORM.r (None = all; set() = none, r = 1)

    def part(self, *a, **k):
        p = Part(*a, **k); self.parts.append(p); return p

    def anchor(self, name, p):
        """gameplay socket EMPTY 'pt_<name>' directly under the root (identity rotation)"""
        self.anchors.append(('pt_' + name if not name.startswith('pt_') else name, tuple(float(v) for v in p)))

    def _layout(self):
        """Blender objects -> skw3 layout: root / body / EMPTY<node> -> <node>_mesh / pt_* empties"""
        sc = self.kit.scene; coll = sc.collection
        root = bpy.data.objects.new(self.name, None); coll.objects.link(root); root.empty_display_size = .2
        self.kit.root = root
        objs = [p.build(coll) for p in self.parts]
        for p in self.parts:                                    # parents first (parts are created parent-first)
            ob = p.obj
            if p.name == 'body':
                ob.parent = root; ob.matrix_world = Matrix.Identity(4)
                self.kit.nodes['body'] = ob; continue
            e = bpy.data.objects.new(p.name, None); coll.objects.link(e); e.empty_display_size = .05
            par = self.empty_of[p.parent] if p.parent else root
            e.parent = par
            pw = (E2B @ Vector(self._pivot_world(p.parent))) if p.parent else Vector((0, 0, 0))
            e.location = E2B @ Vector(self._pivot_world(p.name)) - pw
            ob.parent = e; ob.matrix_parent_inverse = Matrix.Identity(4); ob.matrix_basis = Matrix.Identity(4)
            self.empty_of[p.name] = e; self.kit.nodes[p.name] = ob
            self.kit.pivots[p.name] = tuple(round(v, 6) for v in self._pivot_world(p.name))
        bpy.context.view_layer.update()
        for nm, pos in self.anchors:
            e = bpy.data.objects.new(nm, None); coll.objects.link(e); e.empty_display_size = .03
            e.parent = root; e.location = E2B @ Vector(pos)
            self.kit.empties[nm] = tuple(round(v, 6) for v in pos)
        bpy.context.view_layer.update()
        return objs

    def _pivot_world(self, name):
        p = [q for q in self.parts if q.name == name][0]
        return tuple(p.pivot) if not p.parent else tuple(Vector(self._pivot_world(p.parent)) + p.pivot)

    def run(self, build, paint, after_build=None, extra_shots=None):
        build(self)
        objs = self._layout(); self.objs = objs
        if after_build: after_build(self)
        uv_atlas(objs)
        for p in self.parts: p.finish()
        tris = {ob.name: tris_of(ob) for ob in objs}; self.T['tris'] = sum(tris.values())
        log(self.name, 'tris', tris)
        bb = np.array([list(ob.matrix_world @ v.co) for ob in objs for v in ob.data.vertices])
        bmin, bmax = bb.min(0) - .05, bb.max(0) + .05
        disp = [self.empty_of[p.name] for p in self.parts if p.name != 'body' and p.displace and not p.parent]
        t = time.time()
        D = bake_data(objs, self.res, bmin, bmax, self.ao_dist, self.ao_samples, self.edge_r, displaced=disp)
        self.T['bake_s'] = round(time.time() - t, 1)
        t = time.time(); Pt = Paint(D); log('atlas coverage %.1f%%' % (100 * D['cov'].mean())); paint(Pt)
        nrm = height_to_normal(D, Pt, self.normal_strength * NORMAL_GAIN)
        r = self.res; cov = D['cov']; out = K.ARGS['out'] or os.path.join(os.getcwd(), 'out'); os.makedirs(out, exist_ok=True)

        def full(a, fill):
            o = np.empty((r * r, a.shape[1]), np.float32); o[:] = fill; o[Pt.idx] = a; return dilate(o, cov)
        base = full(Pt.base, (.2, .2, .2))
        ao = np.clip(getattr(Pt, 'ao_final', Pt.ao), 0, 1)
        if self.ao_keep is not None: ao = np.where(Pt.m(*self.ao_keep), ao, 1.0)   # AO map only where the renderer's GTAO can't see (cabins, bays); the
        orm = full(np.stack([ao, np.clip(Pt.rough, .03, 1), np.clip(Pt.metal, 0, 1)], 1), (1, .6, 0))   # exterior keeps its cavity grime in baseColor (WebP bytes)
        orm = soften(orm, cov, r, max(2, r // 340))                     # [1 2 1] passes (sigma ~1.7 texel at 2k, 1.2 at 1k): AO / roughness / metal are
        ro = r                                                          #   low-frequency; texel noise costs WebP bytes (A1 cap 4.0 MB). check.js wants full res.
        imgs = {'base': save_png(self.name + '_basecolor', base, r, os.path.join(out, self.name + '_basecolor.png'), srgb=True),
                'orm': save_png(self.name + '_orm', orm, ro, os.path.join(out, self.name + '_orm.png')),
                'nrm': save_png(self.name + '_normal', nrm, r, os.path.join(out, self.name + '_normal.png'))}
        es = 1.0
        if self.emissive:
            em = full(Pt.emit, (0, 0, 0)); es = max(float(em.max()), 1e-6)
            imgs['emit'] = save_png(self.name + '_emissive', em / es, r, os.path.join(out, self.name + '_emissive.png'), srgb=True)
        for fn, path, q in self.extra_tex:                      # liveries etc. (same UVs)
            arr = full(fn(Pt), (.2, .2, .2)); os.makedirs(os.path.dirname(path), exist_ok=True)
            log('extra tex', path, save_webp(arr, r, path, q), 'B')
        self.T['paint_s'] = round(time.time() - t, 1)
        pm = make_paint_material(self.name + '_mat', imgs, self.emissive, es)
        gm = make_glass_material('glass', **(self.glass or {})) if self.glass_sids else None
        mats = [pm] + ([gm] if gm else []) + list(self.plain.values())
        special = {s: 1 for s in self.glass_sids} if gm else {}
        for k, s in enumerate(self.plain): special[s] = 1 + (1 if gm else 0) + k
        for ob in objs:
            me = ob.data; me.materials.clear()
            sid = np.empty(len(me.polygons), np.int32); me.attributes['sid'].data.foreach_get('value', sid)
            used = sorted(set([0] + [special[s] for s in set(sid.tolist()) if s in special]))
            for mi in used: me.materials.append(mats[mi])
            remap = {m: i for i, m in enumerate(used)}
            mi = np.array([remap.get(special.get(s, 0), 0) for s in sid], np.int32); me.polygons.foreach_set('material_index', mi)
        for ob in objs:                                         # keep custom (weighted) normals through the exporter's validate
            for nm in ('sid', 'den', 'nobev'):                  # by name, one at a time: a held attribute reference goes stale after a remove
                a = ob.data.attributes.get(nm)                  #   (it then pointed at 'material_index' and dropped nka's glass assignment)
                if a is not None: ob.data.attributes.remove(a)
            ob.data.validate(verbose=False, clean_customdata=False)
        glb = os.path.join(out, self.name + '.glb')
        export_air(self.kit, glb)
        st = K.stats(self.kit); st['raw_bytes'] = os.path.getsize(glb); st.update(self.T)
        if K.ARGS['turntable']:
            os.makedirs(K.ARGS['turntable'], exist_ok=True)
            t = time.time(); st['turntable'] = K.turntable(self.kit, os.path.join(K.ARGS['turntable'], self.name), spp=None if FAST else self.tt_spp)
            if extra_shots: st['turntable'] += extra_shots(self, K.ARGS['turntable'])
            st['shots_s'] = round(time.time() - t, 1)
        with open(os.path.join(out, self.name + '.stats.json'), 'w') as f: json.dump(st, f, indent=1)
        print('SKW3_STATS ' + json.dumps(st), flush=True)
        log('DONE', self.name, st['tris'], 'tris', round(time.time() - self.t0, 1), 's')
        return st


def shot(A, path, campos, target, fov=60, size=(640, 360), spp=None, sun=(35, 140), env=1.0, fills=()):
    """extra review render (e.g. the door gunner's view) with a sky + sun, engine-frame camera"""
    sc = A.kit.scene; K._cycles(sc)
    sc.cycles.samples = spp or (6 if FAST else 16); sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .03
    sc.cycles.max_bounces = 4; sc.cycles.transmission_bounces = 4
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.resolution_percentage = 100; sc.render.film_transparent = False
    vt = [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items]
    sc.view_settings.view_transform = 'AgX' if 'AgX' in vt else 'Filmic'
    w = bpy.data.worlds.new('__shot'); sc.world = w; w.use_nodes = True; N = w.node_tree.nodes; L = w.node_tree.links
    for n in list(N): N.remove(n)
    sky = N.new('ShaderNodeTexSky'); sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(sun[0]); sky.sun_rotation = math.radians(sun[1])
    sky.sun_disc = False; bg = N.new('ShaderNodeBackground'); bg.inputs[1].default_value = .25 * env; o = N.new('ShaderNodeOutputWorld')
    L.new(sky.outputs[0], bg.inputs[0]); L.new(bg.outputs[0], o.inputs[0])
    added = []
    ld = bpy.data.lights.new('__sun', 'SUN'); ld.energy = 3.0; ld.angle = math.radians(1.5)
    so = bpy.data.objects.new('__sun', ld); sc.collection.objects.link(so); so.rotation_euler = (math.radians(90 - sun[0]), 0, math.radians(sun[1] + 90)); added.append(so)
    for k, (fp, fe, fc, fr) in enumerate(fills):                                # review-only fill lights (e.g. inside the cabin)
        lf = bpy.data.lights.new('__fill%d' % k, 'POINT'); lf.energy = fe; lf.color = fc; lf.shadow_soft_size = fr
        of = bpy.data.objects.new('__fill%d' % k, lf); sc.collection.objects.link(of); of.location = E2B @ Vector(fp); added.append(of)
    cd = bpy.data.cameras.new('__cam'); cd.angle = math.radians(fov); cd.clip_start = .02; cd.clip_end = 2000
    cam = bpy.data.objects.new('__cam', cd); sc.collection.objects.link(cam); sc.camera = cam; added.append(cam)
    cam.location = E2B @ Vector(campos); d = E2B @ Vector(target) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = path; sc.render.image_settings.file_format = 'PNG'
    t = time.time(); bpy.ops.render.render(write_still=True); log('shot', path, round(time.time() - t, 1), 's')
    for o in added: bpy.data.objects.remove(o)
    return path


def cu_shot(cam, tgt, fov=42, sun=(35, 140)):
    """extra_shots hook: one close-up review render <name>_cu.png (QUALITY §4: 4 angles + 1 close-up)"""
    return lambda A, d: [shot(A, os.path.join(d, A.name + '_cu.png'), cam, tgt, fov, spp=64, sun=sun)]


# ───────────── helicopter building blocks (shared with nka.py) ─────────────
def main_rotor(A, hub, nb, R, chord, sid_hub, sid_blade, hub_r=.32, droop=.012, tip_sweep=.0, den=.35, cap=True, damper=False):
    """node 'hub' at hub (spins about +Y) + blade nodes 'blade0..nb-1' (children of hub, pivot = hub centre).
    Blades along radial directions in XZ, leading edge toward +(Y x r) (engine spin = +yaw)."""
    r = A.part('hub', pivot=hub, bevel=.006, seg=1, angle=40, model=False)
    with r.S(sid_hub, .8):
        r.cyl((0, -.16, 0), (0, .14, 0), hub_r, hub_r * .85, 24)
        if cap: r.cyl((0, .14, 0), (0, .26, 0), hub_r * .6, hub_r * .2, 20)
        r.cyl((0, -.38, 0), (0, -.16, 0), hub_r * .35, hub_r * .4, 16)
        r.cyl((0, -.3, 0), (0, -.24, 0), hub_r * .9, hub_r * .9, 24)
        for k in range(nb):
            with r.xf(trs((0, 0, 0), k * 2 * PI / nb)):
                r.box(-.09, -.07, hub_r * .6, .09, .07, hub_r + .45)
                r.cyl((0, 0, hub_r + .1), (0, 0, hub_r + .3), .075, .075, 12)
                r.box(-.07, -.05, hub_r + .45, .07, .05, hub_r + .85)
                r.box(.07, -.03, hub_r + .2, .16, .0, hub_r + .3)
                r.cyl((.12, -.02, hub_r + .25), (.12, -.26, hub_r * .7), .012, .012, 6)
                if damper: r.cyl((-.12, .0, hub_r * .4), (-.1, .0, hub_r + .5), .03, .03, 8)
    for k in range(nb):
        b = A.part('blade%d' % k, pivot=(0, 0, 0), bevel=.004, seg=1, angle=40, model=False, parent='hub')
        with b.S(sid_blade, den), b.xf(trs((0, 0, 0), k * 2 * PI / nb)):
            c = chord; z0 = hub_r + .8; zt = R - .45; dr = lambda z: -droop * z
            b.airfoil(((c * .3, dr(z0), z0), (-c, 0, 0), (0, 1, 0), .13), ((c * .3, dr(zt), zt), (-c, 0, 0), (0, 1, 0), .1), nchord=8)
            b.airfoil(((c * .3, dr(zt), zt), (-c, 0, 0), (0, 1, 0), .1), ((c * .3 - tip_sweep, dr(R), R), (-c * (.6 if tip_sweep else .95), 0, 0), (0, 1, 0), .09), nchord=8)
    return r


def canopy_hull(b, Kk, zs, cz0, cz1, sill_k, top_k, nb=36, nt=10, ec=1.5, glass_sid=None, inner=None, sc=.94):
    """fuselage lathe (Kk sections) whose top arc between cz0..cz1 is a canopy: above the sill line sill_k [(z, y)..] up to the
    canopy crest top_k [(z, y)..] (exponent ec: low = faceted / boxy). Faces of the canopy arc get glass_sid. inner=(sid_wall,
    sid_ledge): cockpit tub = the hull's own lower arc scaled by sc (exact to the sill) + sill ledges + end bulkheads.
    Returns arc(z, t, off) -> point on the canopy (t 0 = +X sill .. PI = -X sill), for frames."""
    ip = lambda kk, z: float(np.interp(z, [k[0] for k in kk], [k[1] for k in kk]))
    def ring(z, g):
        w, h, yc, e = kf(Kk, z)[:4]
        if g:
            t = max(-.97, min(.97, (ip(sill_k, z) - yc) / h)); a_s = math.asin(math.copysign(abs(t) ** (e / 2), t)); yt, E = ip(top_k, z), ec
        else: a_s, yt, E = 0.0, yc + h, e
        xb, yb = w * sq(math.cos(a_s), e), yc + h * sq(math.sin(a_s), e)
        top = [Vector((xb * sq(math.cos(k / nt * PI), E), yb + (yt - yb) * sq(math.sin(k / nt * PI), E), z)) for k in range(nt + 1)]
        bot = [Vector((w * sq(math.cos(a), e), yc + h * sq(math.sin(a), e), z)) for a in (PI - a_s + (PI + 2 * a_s) * m / nb for m in range(1, nb))]
        return top + bot, (xb, yb, yt, E, yc)
    G = [1 if cz0 - 1e-6 <= z <= cz1 + 1e-6 else 0 for z in zs]
    R = [ring(z, g) for z, g in zip(zs, G)]; P = [r[0] for r in R]; nj = len(P[0])
    V, F, _ = b.grid(P, wrap=True, cap=True)
    if glass_sid is not None:
        for i in range(len(zs) - 1):
            if G[i] and G[i + 1]:
                for j in range(nt):
                    f = F[i * nj + j]
                    if f is not None: f[b.L_sid] = glass_sid
    if inner:
        ci = [i for i, g in enumerate(G) if g]; i0, i1 = ci[0], ci[-1]
        def shrink(p, yc): return Vector((p.x * sc, yc + (p.y - yc) * sc, p.z))
        Q = [[P[i][nt]] + P[i][nt + 1:] + [P[i][0]] for i in range(i0, i1 + 1)]            # -X sill, lower arc, +X sill
        Qi = [[shrink(p, R[i0 + k][1][4]) for p in q] for k, q in enumerate(Q)]
        with b.S(inner[0], 2.0, nobev=1):
            Vi, _, _ = b.grid(Qi, wrap=False, flip=True)
            for k, zz in ((0, 1), (len(Qi) - 1, -1)):                                     # end bulkheads face into the tub
                f = b.f(Vi[k] if zz < 0 else Vi[k][::-1])
                if f is not None:
                    f.normal_update()
                    if f.normal.z * zz < 0: f.normal_flip()
        with b.S(inner[1], 2.0, nobev=1):
            for side in (0, -1):
                for k in range(len(Q) - 1):
                    q = [V[i0 + k][nt if side == 0 else 0], V[i0 + k + 1][nt if side == 0 else 0], Vi[k + 1][side], Vi[k][side]]
                    f = b.f(q)
                    if f is not None:
                        f.normal_update()
                        if f.normal.y < 0: f.normal_flip()
    def arc(z, t, off=0.0):
        g = 1
        (pts, (xb, yb, yt, E, yc)) = ring(z, g)
        p = Vector((xb * sq(math.cos(t), E), yb + (yt - yb) * sq(math.sin(t), E), z))
        if off:
            d = .002; q = Vector((xb * sq(math.cos(t + d), E), yb + (yt - yb) * sq(math.sin(t + d), E), z)) - p
            nrm = Vector((q.y, -q.x, 0)).normalized(); p = p + nrm * off
        return p
    return arc


def canopy_frames(b, arc, zf, zl, tl, r=.02, rl=.016, nseg=14):
    """frame hoops at zf (z list), longitudinal rails at canopy params tl between zl=(z0, z1), sill rails"""
    for z in zf: b.tube([arc(z, t, r * .6) for t in np.linspace(0, PI, nseg)], r, 6, True)
    for t in tl: b.tube([arc(z, t, rl * .6) for z in np.linspace(zl[0], zl[1], 18)], rl, 6, True)


def tail_rotor(A, th, nb, R, chord, sid_hub, sid_blade, side=-1, den=.7):
    """node 'tailrotor' at th, spins about +X (engine: trs(th, 0, trot)); blades in the YZ plane on side x = side"""
    t = A.part('tailrotor', pivot=th, bevel=.003, seg=1, angle=40, model=False)
    s = side
    with t.S(sid_hub, 1.0):
        t.cyl((-s * .08, 0, 0), (s * .1, 0, 0), .1, .085, 16)
        t.cyl((s * .1, 0, 0), (s * .17, 0, 0), .06, .02, 12)
    with t.S(sid_blade, den):
        for k in range(nb):
            with t.xf(Matrix.Rotation(-k * 2 * PI / nb, 4, 'X')):
                t.airfoil(((s * .06, .1, -chord * .3), (0, 0, chord), (1, 0, 0), .12), ((s * .06, R, -chord * .3), (0, 0, chord * .85), (1, 0, 0), .1), nchord=6)
    return t


def weather(T, base, rough, metal, ext, exhausts=(), oil_band=(1.0, 2.2), dust_y=(.1, -.8), chip_k=1.0, soot_len=3.0):
    """shared weathering: exhaust soot plumes ((pos, dir) list), oil streaks, rain marks, dust, AO grime, edge chips"""
    P, N = T.P, T.N; y = P[:, 1]; n = T.n
    for (p0, d) in exhausts:
        p0 = np.asarray(p0, np.float32); d = np.asarray(d, np.float32); d = d / np.linalg.norm(d)
        rel = P - p0; along = rel @ d; perp = np.linalg.norm(rel - along[:, None] * d, axis=1)
        k = np.exp(-(perp / (.15 + np.clip(along, 0, 9) * .1)) ** 2) * (along > -.1) * np.exp(-np.clip(along, 0, 99) / soot_len)
        k = np.clip(k * (.7 + .5 * fbm(P, 3, 2, seed=41)), 0, 1) * ext
        base = base * (1 - .8 * k[:, None]); rough = rough + .15 * k
    oil = sstep(.62, .78, fbm(P * np.array([14, 2.2, .35], np.float32), 1, 4, seed=21)) * sstep(oil_band[0], oil_band[1], y) * ext
    base = base * (1 - .4 * oil[:, None]); rough = rough - .2 * oil
    rain = sstep(.6, .75, fbm(P * np.array([9, .9, 9], np.float32), 1, 3, seed=33)) * ext * (np.abs(N[:, 1]) < .6)
    base = mix(base, base * 1.15, rain * .3)
    dust = sstep(dust_y[0], dust_y[1], y) * (.5 + .5 * fbm(P, 1.3, 3, seed=2)) * ext
    base = mix(base, np.tile(hexc('6b6048'), (n, 1)), np.clip(dust * .5, 0, .6)); rough = rough + dust * .15
    cav = np.clip((1 - T.ao) * 1.1, 0, 1)
    base = base * (1 - .5 * cav[:, None]); rough = rough + .15 * cav
    chip = sstep(.45, .75, T.edge * (.5 + .9 * fbm(P, 18, 3, seed=4)) * chip_k) * ext
    base = mix(base, np.tile(hexc('8c8d88'), (n, 1)), chip * .75); metal = np.maximum(metal, chip * .7); rough = mix(rough, np.full(n, .38, np.float32), chip)
    return base, np.clip(rough, .05, 1), np.clip(metal, 0, 1)


def realism(T, base, rough, metal, h, ext, primer='6c6a45', chip_k=1.0, bleach=.1, streak=1.0, scratch=1.0, mud_y=None, mud_k=1.0,
            smudge=0.0, ground=0.0):
    """QUALITY.md §3 layers on top of an asset's paint (all driven by P / N / edge / AO, ext = painted-exterior mask 0..1):
    sun bleach on up faces, primer halo around the edge chips (same noise as weather()/heli chips), dirt streaks running
    down vertical faces (darker + rougher, from the top of each streak), fine multi-directional scratches (mostly roughness),
    broad roughness breakup + orange-peel micro height, optional mud splatter below mud_y (metres above `ground`) and hand
    smudges (glossy). Returns base, rough, metal, h."""
    P, N = T.P, T.N; y = P[:, 1] - ground; n = T.n; ext = np.asarray(ext, np.float32)
    up = np.clip(N[:, 1], 0, 1) ** 1.5
    lum = base.mean(1, keepdims=True)
    base = mix(base, base * .82 + lum * .18 + .02, up * bleach * (.6 + .4 * fbm(P, 1.7, 3, seed=51)) * ext)
    e = T.edge * (.5 + .9 * fbm(P, 18, 3, seed=4)) * chip_k
    band = sstep(.3, .38, e) * (1 - sstep(.43, .47, e)) * ext
    base = mix(base, np.tile(hexc(primer), (n, 1)), band * .7); rough = mix(rough, np.full(n, .7, np.float32), band * .5)
    vert = sstep(.75, .4, np.abs(N[:, 1]))
    s1 = sstep(.6, .8, fbm(P * np.array([22, .9, 22], np.float32), 1, 3, seed=52))
    s2 = sstep(.55, .75, fbm(P * np.array([6, .35, 6], np.float32), 1, 3, seed=53))
    st = np.clip(s1 * .7 + s2 * .5, 0, 1) * vert * streak * ext * (.4 + .6 * T.ao)
    base = mix(base, base * .55 + hexc('2a261f') * .1, st * .55); rough = rough + st * .1
    sc = np.zeros(n, np.float32)
    for k, d in enumerate(((1, 9, 1), (9, 1, 1), (1, 1, 9), (6, 6, 1))):
        v = fbm(P * np.array(d, np.float32), 14, 2, seed=60 + k)
        sc = np.maximum(sc, sstep(.015, .0, np.abs(v - .5)) * sstep(.55, .7, fbm(P, 2.5, 2, seed=70 + k)))
    sc = sc * scratch * ext
    rough = rough - sc * .18; base = mix(base, base * 1.25 + .01, sc * .35); h -= sc * .00015
    rough = rough + (fbm(P, 3.5, 3, seed=55) - .5) * .12 * ext + (fbm(P, 14, 2, seed=56) - .5) * .04 * ext   # broad + medium only (sub-texel noise is invisible and costs WebP bytes)
    if smudge > 0:
        sm = sstep(.62, .75, fbm(P, 9, 3, seed=58)) * smudge * ext
        rough = rough - sm * .2
    if mud_y is not None:
        drop = sstep(.82, .9, fbm(P, 22, 2, seed=59)) + sstep(.6, .75, fbm(P, 5, 3, seed=61)) * .8
        md = np.clip(drop, 0, 1) * sstep(mud_y, 0.0, y) * mud_k * ext * (N[:, 1] < .7)
        base = mix(base, np.tile(hexc('4a3d2c'), (n, 1)), md * .75); rough = mix(rough, np.full(n, .92, np.float32), md); h += md * .0006
        metal = metal * (1 - md)
    return base, np.clip(rough, .04, 1), np.clip(metal, 0, 1), h


def basic_mats(T, base, rough, metal, table, nz):
    for sid_, colr, rg, mt in table:
        m = T.m(sid_)
        if m.any():
            base[m] = colr * (0.88 + .24 * nz[m, None]); rough[m] = rg + .1 * (nz[m] - .5); metal[m] = mt
    return base, rough, metal


def blend_marking(base, col, a):
    a = np.clip(a, 0, 1)[:, None]; return base * (1 - a) + np.asarray(col, np.float32) * a


LOGO_808 = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ref', '808_logo.png')   # owner's own unit art, used as-is


def load_logo(path=LOGO_808, down=4):
    """RGBA image -> (h, w, 4) float array, top row first, premultiplied box-downsampled (the fur strokes would alias at texel size)"""
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size; px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); bpy.data.images.remove(img)
    px = px.reshape(h, w, 4)[::-1]; hh, ww = h // down, w // down; px = px[:hh * down, :ww * down]
    a = px[..., 3:4]; rgb = (px[..., :3] * a).reshape(hh, down, ww, down, 3).mean((1, 3)); a = a.reshape(hh, down, ww, down, 1).mean((1, 3))
    return np.concatenate([rgb / np.maximum(a, 1e-4), a], 2).astype(np.float32)


def sample_img(L, iu, iv):
    """bilinear sample of L (h, w, c) at iu (0 = left .. 1) / iv (0 = top .. 1); outside -> 0"""
    h, w = L.shape[:2]; fx = iu * w - .5; fy = iv * h - .5
    inside = (iu >= 0) & (iu <= 1) & (iv >= 0) & (iv <= 1)
    x0 = np.clip(np.floor(fx).astype(int), 0, w - 2); y0 = np.clip(np.floor(fy).astype(int), 0, h - 2)
    tx = np.clip(fx - x0, 0, 1)[:, None]; ty = np.clip(fy - y0, 0, 1)[:, None]
    out = (L[y0, x0] * (1 - tx) + L[y0, x0 + 1] * tx) * (1 - ty) + (L[y0 + 1, x0] * (1 - tx) + L[y0 + 1, x0 + 1] * tx) * ty
    return out * inside[:, None]


def paint_logo(base, L, u, v, cu, cv, D, sel, wear, lo=.07, hi=.74, warm=(1.0, .985, .94), ts=None):
    """stencil-paint image L centred at (cu, cv), diameter D, on texels sel (u = reader's right, v = up): the art's own tones,
    compressed into a paint range (lo..hi sRGB, no pure black / white), alpha reduced where wear > 0 (thin / flaked paint)"""
    ii = np.nonzero(sel)[0]
    if not len(ii): return base
    d = (ts[ii] * .5 / D) if ts is not None else 0.0                         # 4 taps across the texel footprint (thin rings alias otherwise)
    s = sum(sample_img(L, (u[ii] - cu) / D + .5 + ox * d, (cv - v[ii]) / D + .5 + oy * d) for ox, oy in ((-1, -1), (1, -1), (-1, 1), (1, 1))) * .25
    col = srgb2lin(np.clip(lo + (hi - lo) * s[:, :3], 0, 1) * np.array(warm, np.float32)).astype(np.float32)
    a = np.clip(s[:, 3], 0, 1) * (1 - wear[ii]) * .96
    base[ii] = base[ii] * (1 - a[:, None]) + col * a[:, None]
    return base


# ══════════════════════════════════════════ heli_808 asset ══════════════════════════════════════════
# code constants (mod_tkwair.js:637, tkwnet name tag) — never change gameplay numbers
HUB, TRH, PIV, EYE, DOOR = (0, 2.62, .3), (-.16, 2.55, -9.95), (1.1, .8, .5), (.46, 1.16, .4), (1.95, -1.12, .45)
SEAT = [(-.84, .47, .95), (-.84, .47, -1.25), (-.84, .47, -.15)]
CAM, FIRE, TAG = (.5, 1.12, -.3), (.6, 2.3, -2.7), (0, 4.2, 0)
GUN_YAW, GUN_PITCH, GUN_LEN = (-1.15, .95), (-.85, .35), .74      # s.ay / s.ap limits, muzzle = piv + dw * .74

HULL, GLASS, RADOME, MDARK, MBARE, RUBBER, BLADE, IWALL, IFLOOR, FABRIC, IFRAME, IPANEL, COCK, SCREEN, LRED, \
    NAVR, NAVG, NAVW, AMMO, EXH, SCREENMESH, NET, BEACON, FLIR, PSEAT, KIT, TAILBLADE, STRAP, BUCKLE = range(1, 30)
INTERIOR = {IWALL, IFLOOR, FABRIC, IFRAME, IPANEL, COCK, SCREEN, LRED, NET, PSEAT, KIT, STRAP, BUCKLE}

HK = [[-9.75, .14, .16, 1.5, 2], [-9.4, .2, .22, 1.48, 2], [-6.8, .32, .34, 1.34, 2], [-4.3, .5, .52, 1.16, 2.2], [-3.4, .92, .92, .92, 2.8],
      [-2.6, 1.17, 1.12, .76, 3.4], [1.8, 1.2, 1.14, .73, 3.4], [2.7, 1.12, 1.08, .74, 3], [3.5, .93, .9, .72, 2.5], [4.15, .62, .62, .63, 2.2],
      [4.6, .2, .24, .54, 2], [4.7, .02, .03, .52, 2]]                 # hull sections from buildHeli() (z, halfW, halfH, yc, exp)
DOOR_SLIDE = 2.15
NJ_HULL = 72                                                       # hull segments around (silhouette round at play distance)
SC_IN = .93

door = lambda c: c[0] > .45 and -.62 < c[2] < 1.55 and -.02 < c[1] < 1.62          # mod_tkwair door() cut-out
rwin = lambda c: c[0] < -.8 and .82 < c[1] < 1.22 and (abs(c[2] - .1) < .32 or abs(c[2] - 1.15) < .3 or abs(c[2] + 1.1) < .3)
lwin = lambda c: c[0] > .8 and .82 < c[1] < 1.22 and abs(c[2] + 1.7) < .3
wscreen = lambda c: 3.2 < c[2] < 4.25 and A_WS < sec_ang(c) < PI - A_WS                   # glass edges follow hull rows (no face staircase)
cwin = lambda c: 2.45 < c[2] < 3.45 and (A82 < sec_ang(c) < A15 or PI - A15 < sec_ang(c) < PI - A82)
glass = lambda c: wscreen(c) or cwin(c) or rwin(c) or lwin(c)


def sec(z, s=1.0):
    w, h, yc, e = kf(HK, z)
    return [w * s, h * s, yc, e]


def sec_ang(c):
    """superellipse parameter angle of a point on (or inside, any scale) the hull section at c.z"""
    w, h, yc, e = sec(c[2]); X, Y = c[0] / w, (c[1] - yc) / h; r = (abs(X) ** e + abs(Y) ** e) ** (1 / e) or 1.0
    return math.atan2(math.copysign(abs(Y / r) ** (e / 2), Y), math.copysign(abs(X / r) ** (e / 2), X))


def ang_y(z, y):
    w, h, yc, e = sec(z); t = max(-1, min(1, (y - yc) / h)); return math.asin(math.copysign(abs(t) ** (e / 2), t))


A_WS, A82, A15 = ang_y(4.0, .95), ang_y(0, .82), ang_y(2.95, 1.5)          # windscreen sill = glare-shield line


def angles(nj=60):
    """superellipse parameters uniform in arc length on the cabin section + exact rows at door / window edges"""
    w, h, yc, e = sec(0)
    A = np.linspace(0, 2 * PI, 2000, endpoint=False)
    pts = np.stack([w * np.sign(np.cos(A)) * np.abs(np.cos(A)) ** (2 / e), yc + h * np.sign(np.sin(A)) * np.abs(np.sin(A)) ** (2 / e)], 1)
    d = np.linalg.norm(np.diff(np.vstack([pts, pts[:1]]), axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(d)])[:-1]
    out = list(np.interp(np.linspace(0, cum[-1], nj, endpoint=False), cum, A))
    extra = []
    for y in (-.02, .82, 1.22, 1.62):
        t = (y - yc) / h; s = math.copysign(abs(t) ** (e / 2), t); a = math.asin(max(-1, min(1, s)))
        extra += [a % (2 * PI), (PI - a) % (2 * PI)]
    sp = 2 * PI / nj
    out = [a for a in out if all(min(abs(a - b), 2 * PI - abs(a - b)) > sp * .35 for b in extra)] + extra
    return sorted(out)


def ring(z, s, A):
    w, h, yc, e = sec(z, s)
    return [Vector((w * sq(math.cos(a), e), yc + h * sq(math.sin(a), e), z)) for a in A]


def clip(P, f):
    """Sutherland–Hodgman: keep f(p) >= 0"""
    out = []
    for i in range(len(P)):
        a, b = P[i - 1], P[i]; fa, fb = f(a), f(b)
        if fb >= 0:
            if fa < 0: t = fa / (fa - fb); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            out.append(b)
        elif fa >= 0:
            t = fa / (fa - fb); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def section_poly(z, s=SC_IN, n=48, ymin=0.0):
    w, h, yc, e = sec(z, s); P = []
    for k in range(n):
        a = k / n * 2 * PI; P.append((w * sq(math.cos(a), e), yc + h * sq(math.sin(a), e)))
    return clip(P, lambda p: p[1] - ymin)


def build_heli(A):
    b = A.part('body', bevel=.008, seg=1, angle=34)
    ZS = span(-9.75, -4.3, 18) + [-4.0, -3.7, -3.4, -3.1, -2.8, -2.5, -2.2, -1.9, -1.6, -1.4, -1.1, -.8, -.62, -.42, -.22, .1, .42, .63, .85,
                                  1.15, 1.45, 1.55, 1.85, 2.2, 2.45, 2.7, 2.95, 3.2, 3.45, 3.7, 3.9, 4.05, 4.2, 4.35, 4.48, 4.58, 4.65, 4.7]
    ZS = sorted(set(round(z, 4) for z in ZS))
    AN = angles(NJ_HULL)
    # ---- outer hull (door cut out, glass faces flagged) ----
    P = [ring(z, 1.0, AN) for z in ZS]
    with b.S(HULL, 1.0, nobev=1):
        Vo, F, sk = b.grid(P, skip=lambda c, i, j: door(c))
        for f in F:
            if f is None: continue
            c = f.calc_center_median()
            if glass(c): f[b.L_sid] = GLASS
            elif c.z > 4.25: f[b.L_sid] = RADOME                  # nose cap ahead of the windscreen (ring edge)
        F.append(b.f(Vo[-1])); F.append(b.f(Vo[0][::-1]))
    # ---- windscreen frame: centre post + aft hoop (glass reads as panes in a frame, not a visor) ----
    def skin(xx, zz, off=.016):
        w, h, yc, e = sec(zz); t = min(abs(xx) / w, .999); yy = yc + h * (1 - t ** e) ** (1 / e)
        nx = math.copysign(t ** (e - 1) / w, xx) if xx else 0.0; ny = ((yy - yc) / h) ** (e - 1) / h; nl = math.hypot(nx, ny)
        return (xx + nx / nl * off, yy + ny / nl * off, zz)
    with b.S(HULL, 2.0):
        b.tube([skin(0.0, zz, .012) for zz in span(3.2, 4.2, 10)], .018, 6, True)
        def rowp(zz, a, off=.012):                                     # hull point at section parameter a (glass edges follow these rows)
            w, h, yc, e = sec(zz); p = Vector((w * sq(math.cos(a), e), yc + h * sq(math.sin(a), e), zz))
            q = Vector((w * sq(math.cos(a + .01), e), yc + h * sq(math.sin(a + .01), e), zz)) - p
            return p + Vector((q.y, -q.x, 0)).normalized() * off
        for a in (A_WS, PI - A_WS): b.tube([rowp(zz, a) for zz in span(3.2, 4.2, 10)], .02, 6, True)   # windscreen sills
        b.tube([rowp(4.2, A_WS + (PI - 2 * A_WS) * k / 16) for k in range(17)], .02, 6, True)              # windscreen front edge
        for zz in (3.21,):
            w, h, yc, e = sec(zz)
            pts = []
            for k in range(25):
                a = .02 + (PI - .04) * k / 24; xx = w * sq(math.cos(a), e)
                if yc + h * sq(math.sin(a), e) > .8: pts.append(skin(xx, zz))
            if len(pts) > 1: b.tube(pts, .02, 6, True)
    # ---- inner shell: cabin (z -2.5..2.2) + cockpit (2.2..3.9); openings skipped, jambs bridge to the outer skin ----
    i0, i1 = ZS.index(-2.5), ZS.index(3.9)
    Pin = [ring(z, SC_IN, AN) for z in ZS[i0:i1 + 1]]
    opening = lambda c: door(c) or glass(c)
    with b.S(IWALL, 2.4, nobev=1):
        Vi, Fi, ski = b.grid(Pin, flip=True, skip=lambda c, i, j: c.y < -.05 or opening(c) or (c.z > 2.25 and c.y < -.02))
        for f in Fi:
            if f is not None and f.calc_center_median().z > 2.2: f[b.L_sid] = COCK
        nj = len(AN); nI = len(Pin)
        is_open = lambda i, j: 0 <= i < nI - 1 and opening((Pin[i][j] + Pin[i][(j + 1) % nj] + Pin[i + 1][(j + 1) % nj] + Pin[i + 1][j]) * .25)
        for (i, j) in ski:
            c = (Pin[i][j] + Pin[i][(j + 1) % nj] + Pin[i + 1][(j + 1) % nj] + Pin[i + 1][j]) * .25
            if not opening(c): continue
            for (a, bb, ni, nj2) in (((i, j), (i, j + 1), i - 1, j), ((i + 1, j), (i + 1, j + 1), i + 1, j),
                                     ((i, j), (i + 1, j), i, j - 1), ((i, j + 1), (i + 1, j + 1), i, j + 1)):
                if is_open(ni, nj2 % nj): continue
                ia, ja = a; ib, jb = bb; ja %= nj; jb %= nj
                q = [Vi[ia][ja], Vi[ib][jb], Vo[ib + i0][jb], Vo[ia + i0][ja]]
                fa = b.f(q)
                if fa is None: continue
                fa.normal_update(); m = (q[0].co + q[1].co) * .5
                if fa.normal.dot(Vector(c) - m) < 0: fa.normal_flip()
                fa[b.L_sid] = IPANEL if door(c) else IFRAME
    # ---- cabin floor, seat tracks, tie-downs ----
    with b.S(IFLOOR, 2.4):
        b.box(-1.0, -.07, -2.5, 1.0, 0, 2.25)
        b.hexa([(-1.0, -.07, 2.25), (1.0, -.07, 2.25), (-1.0, 0, 2.25), (1.0, 0, 2.25), (-.56, -.07, 3.6), (.56, -.07, 3.6), (-.56, 0, 3.6), (.56, 0, 3.6)])
        b.box(.45, -.07, -.62, 1.13, 0, 1.55)
    with b.S(MBARE, 2.4):
        for x in (-.62, .28):
            b.box(x - .025, 0, -2.45, x + .025, .012, 2.15)
        for x in (-.2, .45):
            for z in (-1.8, -.6, .6):
                b.cyl((x, .002, z), (x, .014, z), .035, .035, 8)
        b.box(1.0, -.04, -.66, 1.22, .015, 1.59)                              # door sill wear plate
    # ---- bulkheads ----
    with b.S(IPANEL, 2.2):
        b.poly_prism(section_poly(-2.5, SC_IN - .005), -2.53, -2.47)
        fr = section_poly(2.2, SC_IN - .005)
        for poly in (clip(fr, lambda p: -.42 - p[0]), clip(fr, lambda p: p[0] - .42), clip(clip(clip(fr, lambda p: p[0] + .42), lambda p: .42 - p[0]), lambda p: p[1] - 1.45)):
            b.poly_prism(poly, 2.17, 2.23)
        b.box(-.46, 0, 2.15, -.42, 1.49, 2.25); b.box(.42, 0, 2.15, .46, 1.49, 2.25); b.box(-.46, 1.45, 2.15, .46, 1.49, 2.25)
    # ---- 3 troop seats on the starboard wall (SEAT[]: sit point x -.84, pan top y .47, facing +X), 4-point harness ----
    for (sx, sy, sz) in SEAT:
        xb, xf = -1.04, -.6                                                    # back at the wall, front edge of the pan
        with b.S(FABRIC, 3.0):
            NU, NV = 7, 9                                                       # nylon sling pan + back: sag 7.5 cm / bow 5 cm between the tubes
            pan = lambda dy: [[(lerp(xb + .04, xf, i / NU), sy - .006 - .075 * math.sin(PI * i / NU) * math.sin(PI * j / NV) ** .6 + dy,
                                lerp(sz - .21, sz + .21, j / NV)) for j in range(NV + 1)] for i in range(NU + 1)]
            b.grid(pan(.006), wrap=False); b.grid(pan(-.004), wrap=False, flip=True)                 # top faces up, underside down
            bk = lambda dx: [[(xb + .03 - .05 * math.sin(PI * i / NU) * math.sin(PI * j / NV) ** .6 + dx, lerp(.56, 1.02, i / NU),
                               lerp(sz - .2, sz + .2, j / NV)) for j in range(NV + 1)] for i in range(NU + 1)]
            b.grid(bk(.004), wrap=False, flip=True); b.grid(bk(-.004), wrap=False)                    # front faces +X (cabin), rear -X (wall)
            b.box(xb + .003, 1.04, sz - .1, xb + .03, 1.2, sz + .1)            # head pad
        with b.S(STRAP, 3.4):
            for dz in (-.09, .09):                                              # shoulder straps: over the back top, down the chest
                b.tube([(xb + .035, 1.06, sz + dz * .8), (xb + .06, 1.0, sz + dz), (xb + .08, .78, sz + dz * .9), (xb + .09, .62, sz + dz * .55)], [.004, .004, .004, .004], 4, True)
                b.box(xb + .055, .9, sz + dz - .022, xb + .065, 1.0, sz + dz + .022)
            for dz in (-.17, .17):                                              # lap belt halves hanging over the pan edge
                b.box(xb + .08, sy + .001, sz + dz - .022, xf - .03, sy + .006, sz + dz + .022)
                b.box(xf - .03, sy - .14, sz + dz - .022, xf - .022, sy + .006, sz + dz + .022)
        with b.S(BUCKLE, 3.4):
            b.box(xb + .085, .6, sz - .035, xb + .1, .66, sz + .035)            # rotary buckle
            b.cyl((xb + .1, .63, sz), (xb + .108, .63, sz), .028, .028, 10)
            for dz in (-.17, .17): b.box(xf - .036, sy - .16, sz + dz - .025, xf - .018, sy - .12, sz + dz + .025)
        with b.S(IFRAME, 3.0):
            for zz in (sz - .22, sz + .22):
                b.tube([(xf, sy - .015, zz), (xb + .05, sy - .015, zz), (xb + .02, 1.04, zz)], .013, 6, True)   # side frame
                b.tube([(xf - .02, sy - .02, zz), (xf - .07, .0, zz)], .012, 6, True)                            # front leg
                b.tube([(xb + .02, 1.04, zz), (xb + .06, 1.58, zz)], .01, 6, True)                               # hanger to the ceiling
                b.cyl((xf - .07, .0, zz), (xf - .07, .012, zz), .025, .025, 10)                                     # floor fitting
            b.tube([(xf, sy - .015, sz - .22), (xf, sy - .015, sz + .22)], .013, 6, True)
            b.tube([(xb + .02, 1.04, sz - .22), (xb + .02, 1.04, sz + .22)], .012, 6, True)
    # ---- ceiling: rail, grab handles, cable trays, dome lights (z 0 = red, lit: pt_light_cabin) ----
    with b.S(IFRAME, 2.2):
        b.box(-.6, 1.62, -2.3, .6, 1.66, 2.1)
        for x in (-.42, .42):
            b.tube([(x, 1.6, -2.2), (x, 1.53, -2.1), (x, 1.53, 1.9), (x, 1.6, 2.0)], .016, 8, True)
        for z in (-1.9, -1.0, -.1, .8, 1.7):
            b.box(-.5, 1.6, z - .02, .5, 1.63, z + .02)
    with b.S(MDARK, 2.2):
        for x in (-.75, .75):
            b.box(x - .06, 1.5, -2.4, x + .06, 1.54, 2.1)
        b.tube([(-.82, 1.45, -2.4), (-.84, 1.42, 0), (-.82, 1.45, 2.1)], .018, 6, True)
    with b.S(LRED, 2.0):
        b.cyl((0, 1.6, 0), (0, 1.57, 0), .07, .06, 16)
    with b.S(IFRAME, 2.0):
        for z in (-1.6, 0.0, 1.6):
            b.cyl((0, 1.62, z), (0, 1.6, z), .09, .09, 16)
    with b.S(IPANEL, 2.0):
        for z in (-1.6, 1.6):
            b.cyl((0, 1.6, z), (0, 1.575, z), .07, .06, 16)                    # white dome lights (off)
    # ---- rear bulkhead kit: cargo net, extinguisher, first aid; front bulkhead: ICS box, placards ----
    with b.S(NET, 2.0):
        for k in range(7):
            x = -.75 + k * .25; b.cyl((x, .05, -2.44), (x, 1.45, -2.44), .008, .008, 5, False)
        for k in range(6):
            y = .15 + k * .25; b.cyl((-.8, y, -2.43), (.8, y, -2.43), .008, .008, 5, False)
    with b.S(KIT, 2.8):
        b.cyl((.85, .1, -2.38), (.85, .62, -2.38), .07, .07, 14)
        b.cyl((.85, .62, -2.38), (.85, .7, -2.38), .025, .025, 8)
        b.box(-.95, 1.0, -2.47, -.6, 1.25, -2.35)
        b.box(.55, 1.15, 2.12, .8, 1.35, 2.17)
        b.box(-.8, .9, 2.12, -.5, 1.3, 2.17)
        for k in range(3): b.cyl((-.75 + k * .1, 1.1, 2.12), (-.75 + k * .1, 1.1, 2.05), .008, .008, 6)
    # ---- M134 mount: floor plate, post, yaw bearing just under PIV (the gun's own trunnion block sits on it) ----
    with b.S(MBARE, 3.2):
        b.box(.86, 0, .38, 1.1, .025, .62)
        for (dx, dz) in ((-.1, -.1), (-.1, .1), (.1, -.1), (.1, .1)): b.cyl((.98 + dx, .025, .5 + dz), (.98 + dx, .035, .5 + dz), .012, .012, 8)
        b.cyl((.98, .025, .5), (.98, .5, .5), .045, .04, 16)                  # post
        b.cyl((.98, .02, .5), (.98, .14, .5), .075, .05, 16)                  # post foot
        b.tube([(.98, .47, .5), (1.04, .51, .5), (1.1, .52, .5)], .03, 10, True)   # outrigger arm to the pivot
        b.cyl((1.1, .5, .5), (1.1, .57, .5), .05, .05, 16)                     # yaw bearing
        b.cyl((1.1, .57, .5), (1.1, .61, .5), .022, .022, 12)                  # pintle pin (top at PIV - .19; the M134 cradle sits on it)
        b.cyl((.98, 1.6, .9), (.98, 1.64, .9), .03, .03, 8)                    # gunner strap anchor (ceiling)
    with b.S(STRAP, 2.8):
        b.tube([(.98, 1.6, .9), (.9, 1.3, .7), (.72, 1.0, .35)], .009, 5, True)   # gunner's restraint strap
    with b.S(AMMO, 3.2):
        b.box(.62, 0, .9, .92, .36, 1.3); b.box(.6, .36, .88, .94, .39, 1.32)
        b.tube([(.66, .39, 1.1), (.66, .45, 1.1), (.88, .45, 1.1), (.88, .39, 1.1)], .012, 6, False)
    # ---- cockpit: seats, panel, glare shield, consoles, sticks, MFDs ----
    with b.S(PSEAT, 1.5):
        for x in (.47, -.47):
            b.box(x - .24, .25, 2.62, x + .24, .36, 3.1); b.box(x - .25, .36, 2.5, x + .25, 1.25, 2.62)
            b.box(x - .14, 1.25, 2.52, x + .14, 1.42, 2.6)
            b.box(x - .2, 0, 2.7, x + .2, .25, 3.0)
    with b.S(COCK, 1.5):
        b.box(-.8, .55, 3.55, .8, 1.12, 3.68)
        b.hexa([(-.8, 1.1, 3.5), (.8, 1.1, 3.5), (-.8, 1.16, 3.52), (.8, 1.16, 3.52), (-.52, .92, 4.02), (.52, .92, 4.02), (-.52, .97, 4.02), (.52, .97, 4.02)])
        b.box(-.17, 0, 2.75, .17, .7, 3.55)
        b.box(-.4, 1.56, 2.45, .4, 1.63, 3.1)
        b.box(-.58, 0, 3.6, .58, .55, 3.82)
        for x in (.47, -.47):
            b.cyl((x, 0, 3.15), (x, .62, 3.25), .018, .014, 8); b.cyl((x, .6, 3.24), (x, .68, 3.27), .03, .03, 8)
            sx = .27 * (1 if x > 0 else -1); b.cyl((x + sx, .25, 2.75), (x + sx, .48, 3.05), .02, .02, 8)
    with b.S(SCREEN, 1.8):
        for x in (-.6, -.3, .0, .3, .6):
            b.box(x - .13, .74, 3.545, x + .13, 1.04, 3.552)
    # ---- door tracks, grab handle, steps, handles ----
    with b.S(MBARE, 1.4):
        b.box(1.13, 1.64, -2.85, 1.2, 1.69, 1.62)
        b.box(1.12, -.06, -2.85, 1.24, -.01, 1.62)
        b.tube([(1.12, 1.4, -.7), (1.2, 1.4, -.72), (1.2, 1.0, -.72), (1.12, 1.0, -.7)], .014, 8, False)
    with b.S(HULL, 1.4):
        for s in (1, -1):
            b.box(*((1.17, .02, 2.75, 1.27, .06, 3.05) if s > 0 else (-1.27, .02, 2.75, -1.17, .06, 3.05)))
            b.box(*((1.1, 1.25, 2.3, 1.2, 1.28, 2.42) if s > 0 else (-1.2, 1.25, 2.3, -1.1, 1.28, 2.42)))
    # ---- engine cowl, intakes, exhausts, mast, fairings ----
    CK = [[-2.3, .2, .12, 1.86, 2.5], [-1.6, .62, .32, 1.92, 3], [1.4, .66, .34, 1.92, 3], [2.1, .3, .18, 1.86, 2.5]]
    with b.S(HULL, 1.0):
        b.lathe(span(-2.3, 2.1, 14), lambda z: kf(CK, z), 28, cap=True)
        b.lathe(span(-4.6, -2.0, 6), lambda z: [lerp(.08, .2, smooth(-4.6, -2.2, z)), lerp(.06, .12, smooth(-4.6, -2.2, z)), lerp(1.68, 1.86, smooth(-4.6, -2.2, z)), 2.5], 12, cap=True)
        b.lathe(span(-8.9, -4.4, 8), lambda z: [.075, .06, kf(HK, z)[2] + kf(HK, z)[1] - .01, 2.4], 10, cap=True)
    for s in (1, -1):
        with b.S(MDARK, 1.2):
            b.cyl((s * .44, 1.98, 1.8), (s * .48, 1.98, 1.62), .2, .17, 18)
        with b.S(SCREENMESH, 1.2):
            b.disc((s * .47, 1.98, 1.66), (s * .3, 0, 1), .165, 18, .006)
        with b.S(EXH, 1.2):
            b.cyl((s * .45, 1.95, -1.85), (s * .78, 2.06, -2.65), .15, .18, 18, cap=False)
            for f_ in b.cyl((s * .44, 1.95, -1.82), (s * .76, 2.06, -2.62), .13, .16, 18, cap=False):
                if f_: f_.normal_flip()                                                     # inner wall faces inward
            b.cyl((s * .76, 2.06, -2.62), (s * .74, 2.055, -2.58), .16, .13, 18, cap=False)
            b.disc((s * .5, 1.965, -1.97), (s * .33, .11, -.8), .13, 16, .01)
    with b.S(MDARK, 1.3):
        b.cyl((0, 2.15, .3), (0, 2.25, .3), .14, .13, 16)                       # mast stub (rotating mast is in 'hub')
        b.cyl((0, 2.12, .3), (0, 2.2, .3), .34, .28, 24)                        # stationary swashplate guide
        for k in range(3):
            a = k * 2 * PI / 3; b.box(.27 * math.cos(a) - .02, 2.0, .3 + .27 * math.sin(a) - .02, .27 * math.cos(a) + .02, 2.2, .3 + .27 * math.sin(a) + .02)
    with b.S(HULL, 1.0):
        b.lathe(span(-.35, .95, 8), lambda z: [lerp(.48, .36, abs(z - .3) / .65) * math.sqrt(max(.05, 1 - ((z - .3) / .66) ** 2)), .08, 2.07, 2.4], 20, cap=True)
    # ---- sponsons + main gear, nose gear ----
    for s in (1, -1):
        with b.S(HULL, 1.0):
            b.lathe(span(-1.3, 1.4, 10), lambda zz, s=s: [.3 * math.sqrt(max(.03, 1 - ((zz - .05) / 1.36) ** 4)), .22 * math.sqrt(max(.03, 1 - ((zz - .05) / 1.36) ** 4)) + .02,
                                                         -.22, 2.6, s * 1.28], 16, cap=True)
            b.lathe(span(-1.18, 1.32, 10), lambda zz, s=s: [.2 * math.sqrt(max(.04, 1 - ((zz - .07) / 1.26) ** 4)), .19 * math.sqrt(max(.1, 1 - ((zz - .07) / 1.26) ** 6)),
                                                          -.2, 2.4, s * 1.12], 14, cap=True)          # pylon fairing: hull skin -> sponson
        spr = lambda zz: (.3 * math.sqrt(max(.03, 1 - ((zz - .05) / 1.36) ** 4)), .22 * math.sqrt(max(.03, 1 - ((zz - .05) / 1.36) ** 4)) + .02)
        with b.S(MDARK, 2.4):
            for z0 in (-.62, .72):                                              # tank straps + tensioner blocks
                rx, ry = spr(z0)
                b.lathe([z0 - .028, z0 + .028], lambda zz, rx=rx, ry=ry, s=s: [rx + .008, ry + .008, -.22, 2.6, s * 1.28], 16, cap=True)
                b.box(s * 1.28 - .035, -.22 + ry, z0 - .04, s * 1.28 + .035, -.22 + ry + .03, z0 + .04)
        with b.S(MBARE, 2.8):
            rx, ry = spr(.98); yt = -.22 + ry
            b.cyl((s * 1.34, yt - .02, .98), (s * 1.35, yt + .018, .98), .058, .058, 16)      # gravity filler: ring + cap + lanyard lug
            b.cyl((s * 1.35, yt + .018, .98), (s * 1.35, yt + .03, .98), .045, .04, 16)
            b.box(s * 1.35 - .008, yt + .03, .98 - .03, s * 1.35 + .008, yt + .045, .98 + .03)
            b.cyl((s * 1.3, -.3, -1.22), (s * 1.31, -.36, -1.4), .012, .012, 8)            # vent / drain pipe at the tail
        with b.S(RUBBER, 1.2):
            b.cyl((s * 1.33, -.88, .15), (s * 1.55, -.88, .15), .33, .33, 24)
        with b.S(MBARE, 1.2):
            b.cyl((s * 1.3, -.88, .15), (s * 1.58, -.88, .15), .2, .2, 16)
            b.cyl((s * 1.3, -.36, .15), (s * 1.42, -.86, .15), .055, .05, 12)
            b.cyl((s * 1.25, -.4, -.25), (s * 1.4, -.84, .1), .035, .035, 10)
    with b.S(RUBBER, 1.2):
        for x in (-.1, .1):
            b.cyl((x - .07, -.92, 3.35), (x + .07, -.92, 3.35), .24, .24, 20)
    with b.S(MBARE, 1.2):
        b.cyl((-.2, -.92, 3.35), (.2, -.92, 3.35), .03, .03, 10)
        b.cyl((0, -.35, 3.25), (0, -.9, 3.35), .05, .045, 12)
        b.cyl((-.15, -.4, 3.0), (0, -.75, 3.3), .025, .025, 8)
    # ---- tail: fin, stabilisers with end plates, 90° gearbox fairing, skid ----
    with b.S(HULL, .9):
        b.airfoil(((.0, 1.38, -8.85), (0, 0, -.9), (1, 0, 0), .16), ((0, 3.15, -9.95), (0, 0, -.45), (1, 0, 0), .16), nchord=10)
        b.airfoil(((.0, 3.13, -9.9), (0, 0, -.55), (1, 0, 0), .14), ((0, 3.15, -9.93), (0, 0, -.5), (1, 0, 0), .1), nchord=6)
        for s in (1, -1):
            b.airfoil(((s * .15, 1.42, -8.05), (0, 0, -.7), (0, 1, 0), .11), ((s * 1.6, 1.46, -8.3), (0, 0, -.5), (0, 1, 0), .1), nchord=8)
            b.box(*((1.56, 1.3, -8.85, 1.62, 1.65, -8.2) if s > 0 else (-1.62, 1.3, -8.85, -1.56, 1.65, -8.2)))
        b.lathe(span(-10.25, -9.6, 6), lambda z: [.13 * math.sqrt(max(.02, 1 - ((z + 9.93) / .34) ** 2)), .16 * math.sqrt(max(.02, 1 - ((z + 9.93) / .34) ** 2)), 2.55, 2.2, -.06], 14, cap=True)
    with b.S(MBARE, 1.0):
        b.tube([(0, 1.25, -9.0), (0, 1.0, -9.35), (0, .98, -9.75)], .03, 8, True)
        b.cyl((-.06, 2.55, -9.95), (-.1, 2.55, -9.95), .06, .05, 12)
    # ---- nose: FLIR, pitots, wire cutters, wipers ----
    with b.S(FLIR, 1.5):
        b.cyl((0, -.06, 3.82), (0, -.12, 3.82), .1, .1, 16)
        b.ball((0, -.24, 3.82), .16, 10)
    with b.S(MBARE, 1.5):
        for s in (1, -1):
            b.cyl((s * .6, .5, 4.0), (s * .45, .5, 4.5), .016, .012, 8)
            b.cyl((s * .47, .5, 4.45), (s * .44, .5, 4.85), .008, .006, 6)
        b.hexa([(-.012, 1.6, 3.2), (.012, 1.6, 3.2), (-.012, 1.95, 3.0), (.012, 1.95, 3.0), (-.012, 1.6, 3.32), (.012, 1.6, 3.32), (-.012, 1.95, 3.05), (.012, 1.95, 3.05)])
    with b.S(MDARK, 1.5):
        for x in (-.4, .4):
            b.cyl((x, 1.35, 3.9), (x * 1.05, 1.51, 3.62), .008, .008, 6)
    # ---- antennas, sensors, dispensers, searchlight, lights ----
    with b.S(MDARK, 1.0):
        for z in (-6.0, -7.6):
            yt = kf(HK, z)[2] + kf(HK, z)[1]
            b.hexa([(-.01, yt - .02, z + .2), (.01, yt - .02, z + .2), (-.006, yt + .22, z - .05), (.006, yt + .22, z - .05),
                    (-.01, yt - .02, z - .15), (.01, yt - .02, z - .15), (-.006, yt + .22, z - .12), (.006, yt + .22, z - .12)])
        for z in (-.6, -2.0):
            b.hexa([(-.012, -.36, z + .2), (.012, -.36, z + .2), (-.008, -.58, z - .05), (.008, -.58, z - .05), (-.012, -.36, z - .2), (.012, -.36, z - .2), (-.008, -.58, z - .14), (.008, -.58, z - .14)])
        b.cyl((0, 1.85, 2.8), (.0, 2.2, 2.65), .012, .006, 6)
        b.cyl((0, 2.24, -1.2), (0, 2.28, -1.2), .07, .06, 14)
        for s in (1, -1):
            b.box(*((.95, .05, -3.3, 1.02, .35, -2.9) if s > 0 else (-1.02, .05, -3.3, -.95, .35, -2.9)))
        for p, d in (((.66, .3, 3.85), (1, 0, 1)), ((-.66, .3, 3.85), (-1, 0, 1)), ((.22, 1.15, -9.35), (1, 0, -1)), ((-.22, 1.15, -9.35), (-1, 0, -1))):
            d = Vector(d).normalized(); b.cyl(p, Vector(p) + d * .06, .045, .04, 12)
    with b.S(MBARE, 1.0):
        b.cyl((-.35, -.3, 2.55), (-.35, -.42, 2.55), .1, .1, 16); b.ball((-.35, -.44, 2.55), .1, 8)
    with b.S(NAVR, 1.0): b.ball((1.58, -.2, .9), .04, 6)
    with b.S(NAVG, 1.0): b.ball((-1.58, -.2, .9), .04, 6)
    with b.S(NAVW, 1.0): b.ball((0, 1.55, -10.38), .035, 6)
    with b.S(BEACON, 1.0): b.ball((0, 3.18, -9.85), .05, 6); b.ball((0, -.44, -1.6), .05, 6)
    with b.S(NAVG, 1.0):
        for s in (1, -1):
            b.box(*((.1, 2.3, -9.75, .11, 2.95, -9.68) if s > 0 else (-.11, 2.3, -9.75, -.1, 2.95, -9.68)))
            for z in (-5.2, -7.0):
                y = kf(HK, z)[2]; w = kf(HK, z)[0]
                b.box(*((w - .01, y - .03, z - .3, w + .005, y + .03, z) if s > 0 else (-w - .005, y - .03, z - .3, -w + .01, y + .03, z)))

    # ---- rescue hoist over the door (port), belly cargo hook, boom whip antennas ----
    with b.S(MDARK, 1.4):
        b.tube([(.78, 1.79, 1.66), (1.05, 1.86, 1.66), (1.33, 1.86, 1.66)], .045, 10, True)          # hoist boom (≈0.6 m)
        b.tube([(.8, 1.79, 1.42), (1.05, 1.84, 1.55), (1.3, 1.85, 1.64)], .025, 8, True)             # brace
        b.cyl((1.4, 1.84, 1.48), (1.4, 1.84, 1.86), .11, .11, 20)                                     # hoist drum housing (Ø 0.22)
        b.cyl((1.4, 1.84, 1.86), (1.4, 1.84, 1.9), .085, .07, 16)                                     # motor end cap
        b.box(1.36, 1.68, 1.62, 1.46, 1.74, 1.72)                                                     # cable guide
    with b.S(MBARE, 1.4):
        b.cyl((1.41, 1.68, 1.67), (1.41, 1.5, 1.67), .006, .006, 6)                                   # cable
        b.box(1.385, 1.42, 1.645, 1.435, 1.5, 1.695)                                                  # hook block
        b.tube([(1.41, 1.42, 1.67), (1.41, 1.37, 1.67), (1.41, 1.36, 1.72), (1.41, 1.4, 1.74)], .008, 6, True)   # hook
    with b.S(MDARK, 1.2):
        b.box(-.16, -.47, .12, .16, -.38, .5)                                                         # cargo hook fairing
    with b.S(MBARE, 1.2):
        b.box(-.05, -.53, .26, .05, -.47, .36); b.tube([(0, -.53, .31), (0, -.6, .31), (0, -.6, .38), (0, -.56, .4)], .012, 6, True)
        for z in (-3.3, -5.0):
            yb = kf(HK, z)[2] - kf(HK, z)[1]
            b.cyl((0, yb + .01, z), (0, yb - .38, z - .32), .006, .004, 6)                           # belly whip antennas
        b.cyl((.0, 1.9, -.9), (.0, 1.93, -.9), .05, .045, 12)                                          # GPS puck
    # ══ moving parts ══
    hub = main_rotor(A, HUB, 4, 7.8, .52, MDARK, BLADE, hub_r=.3, droop=.012, den=.33)
    with hub.S(MDARK, .8):
        hub.cyl((0, -.5, 0), (0, -.38, 0), .12, .12, 16)                       # rotating mast down into the stub
    tail_rotor(A, TRH, 4, 1.45, .2, MDARK, TAILBLADE, side=-1, den=.6)
    # sliding door: node in the OPEN position like today (closed = +Z DOOR_SLIDE)
    d = A.part('door', pivot=(1.25, .8, .465 - DOOR_SLIDE), bevel=.006, seg=1, angle=40, displace=False)
    with d.xf(trs((0, 0, -DOOR_SLIDE))):
        with d.S(HULL, 1.3):
            Zd = span(-.66, 1.59, 12); w0, h0, yc0, e0 = sec(0)
            Ad = sorted((a + PI) % (2 * PI) - PI for a in angles(NJ_HULL) if math.cos(a) > 0 and -.04 <= yc0 + h0 * sq(math.sin(a), e0) <= 1.66)
            ring_d = lambda z, off: [Vector((w0 * sq(math.cos(a), e0) + off, yc0 + h0 * sq(math.sin(a), e0), z)) for a in Ad]
            Po = [ring_d(z, .055) for z in Zd]; Pi = [ring_d(z, .02) for z in Zd]
            win = lambda c: -.25 < c.z < .45 and .82 < c.y < 1.3
            Vd, Fd, skd = d.grid(Po, wrap=False, skip=lambda c, i, j: win(c))
            Vdi, Fdi, _ = d.grid(Pi, wrap=False, flip=True, skip=lambda c, i, j: win(c))
            for f in Fdi:
                if f is not None: f[d.L_sid] = IPANEL
            nI, nJ = len(Zd), len(Ad)
            for i in range(nI - 1):
                for j in (0, nJ - 1):
                    q = [Vd[i][j], Vd[i + 1][j], Vdi[i + 1][j], Vdi[i][j]]; d.f(q if j == 0 else q[::-1])
            for i in (0, nI - 1):
                for j in range(nJ - 1):
                    q = [Vd[i][j], Vdi[i][j], Vdi[i][j + 1], Vd[i][j + 1]]; d.f(q if i == 0 else q[::-1])
            for (i, j) in skd:
                for (a, bb, ni, nj2) in (((i, j), (i, j + 1), i - 1, j), ((i + 1, j), (i + 1, j + 1), i + 1, j), ((i, j), (i + 1, j), i, j - 1), ((i, j + 1), (i + 1, j + 1), i, j + 1)):
                    if (ni, nj2) in skd: continue
                    q = [Vd[a[0]][a[1]], Vd[bb[0]][bb[1]], Vdi[bb[0]][bb[1]], Vdi[a[0]][a[1]]]; fa = d.f(q)
                    if fa:
                        fa.normal_update(); cc = (Po[i][j] + Po[i + 1][j + 1]) * .5
                        if fa.normal.dot(cc - (q[0].co + q[1].co) * .5) < 0: fa.normal_flip()
            bmesh.ops.recalc_face_normals(d.bm, faces=d.bm.faces[:])          # closed shell -> consistent outward normals
        with d.S(GLASS, 1.0):
            for (i, j) in skd:
                fg = d.f([Vd[i][j], Vd[i][j + 1], Vd[i + 1][j + 1], Vd[i + 1][j]])
                if fg:
                    fg.normal_update()
                    if fg.normal.x < 0: fg.normal_flip()
        with d.S(MBARE, 1.3):
            d.tube([(1.27, 1.1, 1.3), (1.31, 1.1, 1.3), (1.31, .8, 1.3), (1.27, .8, 1.3)], .012, 8, False)
            for z in (-.55, 1.45):
                d.box(1.12, 1.6, z - .04, 1.2, 1.66, z + .04); d.box(1.12, -.04, z - .04, 1.2, .02, z + .04)
    # ══ anchors (engine frame) — mod_tkwair.js constants ══
    A.anchor('hub', HUB); A.anchor('trh', TRH); A.anchor('piv', PIV); A.anchor('eye', EYE); A.anchor('door', DOOR)
    for i, p in enumerate(SEAT): A.anchor('seat%d' % i, p)
    A.anchor('cam', CAM); A.anchor('fire', FIRE); A.anchor('tag', TAG)
    A.anchor('light_cabin', (0, 1.56, 0))                                     # red dome light (PointLight)
    A.anchor('nav_l', (1.58, -.2, .9)); A.anchor('nav_r', (-1.58, -.2, .9)); A.anchor('nav_tail', (0, 1.55, -10.38))
    A.anchor('beacon', (0, 3.18, -9.85)); A.anchor('beacon_low', (0, -.44, -1.6)); A.anchor('search', (-.35, -.55, 2.55))
    A.anchor('exh_l', (.76, 2.06, -2.62)); A.anchor('exh_r', (-.76, 2.06, -2.62))


def gun_arc_check(A):
    """the M134 arc (yaw -1.15..0.95, pitch -0.85..0.35, barrels to .74 + body back to -.4) must not hit the hull / door frame"""
    ob = A.kit.nodes['body']; dg = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(ob, dg)
    piv = E2B @ Vector(PIV); hits = []; n = 0
    for ay in np.linspace(GUN_YAW[0], GUN_YAW[1], 23):
        for ap in np.linspace(GUN_PITCH[0], GUN_PITCH[1], 13):
            dl = Vector((math.cos(ap) * math.cos(ay), math.sin(ap), math.cos(ap) * math.sin(ay)))
            for off in ((0, 0), (.07, 0), (-.07, 0), (0, .07), (0, -.07)):
                up = Vector((0, 1, 0)); x = up.cross(dl).normalized(); yv = dl.cross(x)
                o = Vector(PIV) + x * off[0] + yv * off[1]
                for a, bb in ((o + dl * .12, o + dl * GUN_LEN), (o - dl * .05, o - dl * .4)):
                    A_, B_ = E2B @ a, E2B @ bb; dv = B_ - A_; n += 1
                    h = bvh.ray_cast(A_, dv.normalized(), dv.length)
                    if h[0] is not None: hits.append((round(ay, 2), round(ap, 2), tuple(round(v, 2) for v in (B2E(h[0])))))
    log('gun arc check: %d rays, %d hits' % (n, len(hits)), hits[:8])
    A.T['gun_arc_rays'] = n; A.T['gun_arc_hits'] = len(hits)


def B2E(v):
    return (v[0], v[2], -v[1])


def paint_heli(T):
    P, N = T.P, T.N; x, y, z = P[:, 0], P[:, 1], P[:, 2]; n = T.n
    base = np.zeros((n, 3), np.float32); rough = np.full(n, .6, np.float32); metal = np.zeros(n, np.float32); h = np.zeros(n, np.float32)
    emit = np.zeros((n, 3), np.float32)
    nz1 = fbm(P, 1.3, 4); nz2 = fbm(P, 7, 3, seed=3); nzf = fbm(P, 40, 2, seed=5)
    ext = T.m(HULL, RADOME)
    # ---- exterior: ROK Army olive drab, low-contrast two-tone, per-panel tone, sun fade ----
    od = hexc('3c4430'); od2 = hexc('2e3527'); belly = hexc('474e3f')
    camo = sstep(.55, .62, fbm(P * np.array([1, .8, .45], np.float32), .55, 3, seed=11))
    c = mix(np.tile(od, (n, 1)), np.tile(od2, (n, 1)), camo * .85)
    c = mix(c, np.tile(belly, (n, 1)), sstep(.0, -.35, y) * .6)
    panel_tone = cellhash(P + np.array([.13, .07, .31], np.float32), .9, 2) * .16 - .08
    c = c * (1 + panel_tone[:, None] + (nz1[:, None] - .5) * .18)
    fade = np.clip(N[:, 1], 0, 1) ** 2 * sstep(.3, .7, fbm(P, 2.2, 3, seed=9)) * .22
    c = mix(c, c * 1.35 + .012, fade)
    base[ext] = c[ext]; rough[ext] = (.58 + .14 * nz2 + panel_tone * .5)[ext]
    rad = T.m(RADOME); base[rad] = hexc('34372f') * (0.9 + .2 * nz1[rad, None]); rough[rad] = .5
    ZP = [-9.2, -8.4, -7.5, -6.6, -5.7, -4.8, -4.15, -3.55, -2.95, -2.5, -1.9, -1.25, -.62, 1.55, 2.2, 2.45, 3.45, 3.95, 4.32, -2.3, -1.6, -.4, .7, 1.4, 2.1]
    lz, _, _ = plane_lines(P, N, 2, ZP, .0045, T.ts); ly, _, _ = plane_lines(P, N, 1, [-.25, .2, 1.68, 1.75, 2.0], .0045, T.ts)
    lx, _, _ = plane_lines(P, N, 0, [-.62, .62, -1.05, 1.05], .0045, T.ts)
    cab = (z > -2.6) & (z < 2.3) & (y > -.3) & (y < 1.7)
    ly = ly * ~(cab & (y > .3) & (y < 1.66))
    seams = np.clip(lz + ly * (z < 4.3) + lx * (y > 1.6), 0, 1) * ext
    ang = np.arctan2(y - .75, x)
    riv = rivet_rows(P, N, 2, [p for p in ZP if p < -2.4 or p > 2.3], ang, .012, .038, .0048, T.ts) + rivet_rows(P, N, 1, [-.25, 1.75], z, .012, .04, .0048, T.ts)
    riv = riv + rivet_rows(P, N, 2, [-2.5, -1.9, -1.25, -.62, 1.55, 2.2, -2.3, -1.6, -.4, .7, 1.4], ang, .012, .04, .0048, T.ts) * ((y > 1.3) | (y < .55))   # cabin frames above / below the window band
    riv = np.clip(riv, 0, 1) * ext
    h -= seams * .0025; h += riv * .0012
    base = base * (1 - (.32 * seams + .12 * riv)[:, None]); rough = rough + .08 * seams           # grime-filled seams read at distance (sub-texel grooves)
    hatch = np.zeros(n, np.float32)

    def side_rect(s, z0, z1, y0, y1, r=.03, fast=True):
        sel = (np.sign(x) == s) & (np.abs(N[:, 0]) > .25)
        oc, sd = rect_outline(z, y, z0, z1, y0, y1, .005, T.ts, r); out = oc * sel
        if fast:
            for cz in (z0 + .035, z1 - .035):
                for cy in (y0 + .035, y1 - .035):
                    rr = np.hypot(z - cz, y - cy); out = np.maximum(out, np.clip(1 - (rr / .008) ** 2, 0, 1) * sel * .7)
        return out
    for s in (1, -1):
        hatch += side_rect(s, 2.45, 3.45, -.2, 1.62, .08); hatch += side_rect(s, 3.66, 4.18, .02, .34, .03)
        hatch += side_rect(s, -1.8, -.55, 1.72, 2.2, .03); hatch += side_rect(s, -.45, 1.3, 1.72, 2.25, .03)
        hatch += side_rect(s, -3.9, -3.3, .5, .95, .03)
        for (z0, y0) in ((2.05, .15), (2.12, .62), (2.18, 1.1)):                     # spring-loaded kick-in steps up to the engine deck
            hatch += side_rect(s, z0, z0 + .16, y0, y0 + .09, .015, False)
        hatch += side_rect(s, -2.35, -1.95, -.15, .35, .02)                          # fuel panel / SPR access
        hatch += side_rect(s, -4.6, -4.2, .9, 1.25, .02)                             # avionics bay
    hatch += side_rect(-1, -.62, 1.55, -.02, 1.62, .05, False)
    h -= np.clip(hatch, 0, 1) * ext * .0028; base = base * (1 - .28 * (np.clip(hatch, 0, 1) * ext)[:, None])
    walk = ext & (N[:, 1] > .7) & (np.abs(x) > .45) & (np.abs(x) < .95) & (z > -1.8) & (z < 1.6)
    base[walk] = hexc('26292a') * (.85 + .3 * nzf[walk, None]); rough[walk] = .85; h += walk * nzf * .0004
    # ---- markings (u = reader's right on each side) ----
    LOGO = load_logo()
    white = hexc('c9c9bf'); black = hexc('141514'); red = hexc('a1161c'); blue = hexc('0d2a6b'); yellow = hexc('c9a020')
    for s in (1, -1):
        sel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .4)
        u, v = side_uv(P, s); zu = lambda zz: -zz if s > 0 else zz            # engine z -> u on this side
        cu, cv, R = zu(-7.35), 1.37, .2                                         # invented low-vis unit badge on the boom (no real insignia, QUALITY §3)
        du, dv = u - cu, v - cv; rr = np.hypot(du, dv); pale = hexc('a9a68c')
        chev = (np.abs(dv - (.28 * R - np.abs(du) * .75)) < .11 * R) & (np.abs(du) < .62 * R)          # inverted chevron (wing)
        bars = (np.abs(dv + .42 * R) < .05 * R) & (np.abs(du) < .36 * R)                                  # rank bar under it
        ring = (rr > .86 * R) & (rr < R)
        cc = np.where((chev | bars | ring)[:, None], pale, hexc('23271d'))
        a = sel * np.clip(.5 + (R - rr) / np.maximum(T.ts, 1e-4), 0, 1) * .92
        base = blend_marking(base, cc, a)
        lw = .35 * sstep(.66, .86, fbm(P, 22, 3, seed=91)) + .25 * sstep(.62, .8, fbm(P * np.array([1, 3, 1], np.float32), 9, 2, seed=92)) + .06
        lsel = ext & (np.sign(x) == s) & (np.abs(N[:, 0]) > .3)
        base = paint_logo(base, LOGO, u, v, zu(-6.05), 1.29, .52, lsel & (np.abs(z + 6.05) < .3), lw, ts=T.ts)    # 808 unit emblem (owner's art), boom
        base = paint_logo(base, LOGO, u, v, zu(3.57), .53, .13, lsel & (np.abs(z - 3.57) < .08), lw * .6, ts=T.ts)  # small one by the nose number
        for txt, uu, vv, hh, cl in (('육군', zu(-3.05), .55, .26, white), ('808', zu(3.96), .53, .2, white), ('ROK ARMY', zu(-5.05), 1.36, .12, black),
                                    ('10-808', zu(-9.55), 2.35, .15, black)):
            t = text_mask(u, v, txt, uu, vv, hh, .15, T.ts) * sel; base = blend_marking(base, cl, t * .93)
        if s < 0:
            t = text_mask(u, v, 'DANGER', zu(-8.6), 1.95, .065, .15, T.ts) * sel; base = blend_marking(base, red, t * .93)
        ra = sel & (np.abs(v - .25) < .03) & (np.abs(u - zu(3.0)) < .22); base[ra] = yellow
    st = ext & (z < -8.55) & (z > -9.05) & (y > 1.2) & (y < 1.7) & (np.abs(N[:, 0]) > .3)
    stripes = ((z * 8 + y * 8) % 1.0) < .5
    base[st] = np.where(stripes[st, None], yellow, black)
    top = ext & (N[:, 1] > .6)
    for (cx, cz) in ((1.0, -8.45), (-1.0, -8.45), (1.33, .1), (-1.33, .1)):
        t = text_mask(x - cx, z - cz, 'NO STEP', 0, 0, .05, .16, T.ts) * top * (np.abs(x - cx) < .3) * (np.abs(z - cz) < .3)
        base = blend_marking(base, black, t * .9)
    # ---- other surfaces ----
    for sid_, colr, rg, mt in ((MDARK, hexc('1f2120'), .45, .5), (MBARE, hexc('7b7f80'), .35, .85), (RUBBER, hexc('111111'), .9, 0), (FLIR, hexc('2c2f2c'), .45, .2),
                               (EXH, hexc('2a2622'), .55, .7), (SCREENMESH, hexc('0d0d0d'), .7, .6), (BLADE, hexc('262926'), .68, .0), (TAILBLADE, hexc('262926'), .62, 0),
                               (AMMO, hexc('3a4129'), .6, 0), (NET, hexc('3f4532'), .9, 0), (IFRAME, hexc('5d615b'), .45, .35), (IPANEL, hexc('7d8477'), .62, 0),
                               (IWALL, hexc('6c7367'), .85, 0), (IFLOOR, hexc('46484a'), .78, 0), (FABRIC, hexc('4e5237'), .92, 0), (COCK, hexc('646a64'), .75, 0),
                               (PSEAT, hexc('545840'), .85, 0), (KIT, hexc('3a4130'), .7, 0), (STRAP, hexc('2f3424'), .88, 0), (BUCKLE, hexc('9a9c9e'), .3, .9),
                               (NAVR, hexc('ff2a20'), .2, 0), (NAVG, hexc('30ff60'), .2, 0), (NAVW, hexc('ffffff'), .2, 0), (BEACON, hexc('ff2020'), .2, 0),
                               (LRED, hexc('ff3020'), .3, 0), (SCREEN, hexc('050806'), .15, 0), (GLASS, hexc('0a0d0f'), .05, 0)):
        m = T.m(sid_)
        if m.any():
            base[m] = colr * (0.88 + .24 * nz2[m, None]); rough[m] = rg + .1 * (nz2[m] - .5); metal[m] = mt
    ck = T.m(COCK)
    if ck.any():                                                               # cockpit: grey walls, matt black glare shield, dark panels with knobs / switches
        ii = np.nonzero(ck)[0]; xx, yy, zz = x[ii], y[ii], z[ii]
        gs = (zz > 3.46) & (yy > .9) & (np.abs(xx) < .85) & (zz < 4.06) & (N[ii, 1] > .3)
        pn = ((zz > 3.5) & (zz < 3.84) & (yy < 1.12) & (np.abs(xx) < .82)) | ((np.abs(xx) < .18) & (zz > 2.7) & (yy < .72)) | ((yy > 1.55) & (np.abs(xx) < .41) & (zz < 3.12))
        base[ii[pn]] = hexc('2a2d2c') * (.9 + .2 * nz2[ii[pn], None]); rough[ii[pn]] = .55
        fu = np.where(np.abs(N[ii, 2]) > .5, xx, xx) / .048; fv = np.where(np.abs(N[ii, 2]) > .5, yy, zz) / .042
        knob = pn & ((N[ii, 2] < -.5) | ((N[ii, 1] > .5) & (np.abs(xx) < .18))) & (np.hypot((fu % 1) - .5, (fv % 1) - .5) < .17) & ~((yy > .73) & (yy < 1.05) & (zz > 3.5))
        base[ii[knob]] = hexc('a3a59c'); rough[ii[knob]] = .4
        base[ii[gs]] = hexc('121313'); rough[ii[gs]] = .95
    ps = T.m(PSEAT)
    if ps.any():                                                               # crew seats: olive cushions on a dark armoured bucket
        ii = np.nonzero(ps)[0]; bucket = (y[ii] < .25) | (np.abs(np.abs(x[ii]) - .47) > .2)
        base[ii[bucket]] = hexc('2e302c'); rough[ii[bucket]] = .6
        qu = np.sin(np.where(N[ii, 1] > .5, z[ii], y[ii]) * 2 * PI / .11); h[ii] += (np.abs(qu) ** .5) * .002 * ~bucket
    for s_ in (1, -1):                                                         # fuel filler: red-yellow ring stencil on the sponson top
        rr_ = np.hypot(x - s_ * 1.345, z - .98); rg_ = ext & (N[:, 1] > .5) & (rr_ > .07) & (rr_ < .09)
        base[rg_] = np.where(((np.arctan2(z - .98, x - s_ * 1.345)[rg_] * 4 / PI) % 2 < 1)[:, None], hexc('a1161c'), hexc('c9a020'))
    ex = T.m(EXH); base[ex] = mix(base[ex], np.tile(hexc('5a4630'), (ex.sum(), 1)), sstep(.4, .8, nz1[ex]) * .5)
    bl = T.m(BLADE)
    if bl.any():
        q = P[bl] - np.array(HUB, np.float32); rad_ = np.hypot(q[:, 0], q[:, 2])
        tip = (rad_ > 7.35) & (rad_ < 7.6); base[np.nonzero(bl)[0][tip]] = yellow
        rd = np.stack([q[:, 0], np.zeros_like(rad_), q[:, 2]], 1) / np.maximum(rad_[:, None], 1e-3); mv = np.cross(np.array([0, 1, 0], np.float32), rd)
        le = (np.sum(N[bl] * mv, 1) > .75) & (rad_ > 2.0)
        ii = np.nonzero(bl)[0][le]; base[ii] = hexc('8d8f8d'); metal[ii] = .9; rough[ii] = .3
    tb = T.m(TAILBLADE)
    if tb.any():
        q = P[tb] - np.array(TRH, np.float32); rad_ = np.hypot(q[:, 1], q[:, 2]); ii = np.nonzero(tb)[0]
        band = ((rad_ > .95) & (rad_ < 1.12)) | (rad_ > 1.3); base[ii[band]] = np.where(((rad_[band] > 1.3))[:, None], hexc('a1161c'), hexc('d0d0c8'))
    rb = T.m(RUBBER)
    if rb.any():                                                               # tyre tread (radial lugs + centre groove) and sidewall lettering ring
        ii = np.nonzero(rb)[0]; nose = z[ii] > 2.5
        zc = np.where(nose, 3.35, .15); yc = np.where(nose, -.92, -.88); xc = np.where(nose, np.sign(x[ii]) * .1, np.sign(x[ii]) * 1.44)
        a = np.arctan2(y[ii] - yc, z[ii] - zc); roll = np.abs(N[ii, 0]) < .5
        lug = (np.sin(a * np.where(nose, 26, 34)) > .2) & roll & (np.abs(x[ii] - xc) > .015)
        h[ii] += lug * .004; base[ii[lug]] *= 1.12
        rr_ = np.hypot(y[ii] - yc, z[ii] - zc); h[ii] -= ((np.abs(rr_ - np.where(nose, .19, .27)) < .006) & ~roll) * .002
    # ---- interior detail ----
    iw = T.m(IWALL)
    if iw.any():                                                               # quilted insulation blankets
        ii = np.nonzero(iw)[0]; a = np.arctan2(y[ii] - .73, x[ii]) * 1.1; zz = z[ii]
        qu = (zz / .32) % 1.0; qv = (a / .3) % 1.0
        pillow = np.sin(qu * PI) ** .5 * np.sin(qv * PI) ** .5
        h[ii] += pillow * .006
        seam = (np.minimum(np.minimum(qu, 1 - qu) * .32, np.minimum(qv, 1 - qv) * .3) < .006)
        base[ii] *= (.86 + .14 * pillow)[:, None]; base[ii[seam]] *= .7
    fl = T.m(IFLOOR)
    if fl.any():
        ii = np.nonzero(fl)[0]
        h[ii] += sstep(.5, .7, fbm(P[ii], 160, 2, seed=8)) * .0005
        path = np.exp(-((x[ii] - .45) / .35) ** 2) * (z[ii] < 1.6)
        base[ii] = mix(base[ii], np.tile(hexc('5a5c58'), (len(ii), 1)), path * sstep(.35, .75, fbm(P[ii], 4, 3, seed=2)) * .6)
        fpl, _, _ = plane_lines(P[ii], N[ii], 2, [-1.6, -.62, .45, 1.55], .004, T.ts[ii]); h[ii] -= fpl * .001
    fb = T.m(FABRIC, STRAP)
    if fb.any():                                                               # woven nylon
        ii = np.nonzero(fb)[0]; w1 = np.sin((z[ii] + y[ii]) * 2 * PI / .006); w2 = np.sin((x[ii] - y[ii]) * 2 * PI / .006)
        h[ii] += (w1 * w2) * .0002
        stc = T.m(FABRIC)[ii] & (np.abs(((z[ii] + .21) % .42) - .21) > .19)    # seat edge stitching
        base[ii[stc]] *= .75
    iw2 = T.m(IWALL, IPANEL)
    if iw2.any():                                                              # boot scuffs + grime toward the floor, hand grime around the door, water stains
        ii = np.nonzero(iw2)[0]; low = sstep(.55, .0, y[ii]) * (.6 + .6 * fbm(P[ii], 3, 3, seed=81))
        st_ = sstep(.62, .78, fbm(P[ii] * np.array([6, .5, 6], np.float32), 1, 3, seed=82)) * .5
        hand = np.exp(-((z[ii] - 1.55) / .25) ** 2 - ((z[ii] + .62) / .25) ** 2 * 0) * (x[ii] > .6) * .5
        g_ = np.clip(low * .55 + st_ * .4 + hand, 0, .75)
        base[ii] = mix(base[ii], base[ii] * .55 + hexc('3a3428') * .2, g_); rough[ii] = rough[ii] + .05 * g_
    fb2 = T.m(FABRIC)
    if fb2.any():                                                              # sun-faded / sweat-darkened seat nylon, hems, tension creases
        ii = np.nonzero(fb2)[0]; base[ii] *= (.8 + .35 * fbm(P[ii], 6, 3, seed=83))[:, None]
        sz_ = np.array([q[2] for q in SEAT], np.float32); k = np.argmin(np.abs(z[ii, None] - sz_[None]), 1); dz = z[ii] - sz_[k]
        pan_ = y[ii] < .55; du = np.where(pan_, (x[ii] + .82) / .22, (y[ii] - .79) / .23)              # -1..1 across the pan / back
        ed = np.minimum(.21 - np.abs(dz), .22 * (1 - np.abs(du)))
        hem = ed < .022; base[ii[hem]] *= .72; h[ii] -= hem * .0015
        crease = np.abs(np.sin((dz * 3 + np.abs(du) * .5) * 2 * PI / .07)) ** 6 * np.clip(1 - ed / .09, 0, 1) * (ed > .022)
        h[ii] += crease * .0025; base[ii] *= (1 - .12 * crease)[:, None]
        web = np.where(pan_, (x[ii] + 1.0) % .095, (y[ii] - .56) % .095) < .013                    # woven webbing bands (gaps between straps)
        base[ii[web]] *= .5; h[ii] -= web * .0018
        sw = sstep(.55, .8, fbm(P[ii], 9, 3, seed=84)) * np.clip(1 - np.abs(dz) / .15, 0, 1) * np.clip(1 - np.abs(du), 0, 1)
        base[ii] *= (1 - .25 * sw)[:, None]
    ip = T.m(IPANEL, KIT)
    if ip.any():                                                               # placards on the bulkheads
        ii = np.nonzero(ip)[0]; fr = (z[ii] > 2.1) & (z[ii] < 2.25); re = (z[ii] < -2.4)
        t = text_mask(-x[ii], y[ii], 'NO SMOKING', .0, 1.6, .035, .16, T.ts[ii]) * fr      # front bulkhead seen from aft (reader faces +Z: right = -X)
        t += text_mask(-x[ii], y[ii], '808', -.62, 1.4, .06, .16, T.ts[ii]) * fr
        t += text_mask(x[ii], y[ii], 'EMERGENCY EXIT', 0, 1.62, .04, .15, T.ts[ii]) * re  # rear bulkhead seen from forward (faces -Z: right = +X)
        base[ii] = mix(base[ii], np.tile(hexc('c8c6b8'), (len(ii), 1)), np.clip(t, 0, 1))
        fa = (x[ii] < -.6) & (x[ii] > -.95) & (y[ii] > 1.0) & (y[ii] < 1.25) & (z[ii] > -2.36)
        cu, cv = x[ii] + .775, y[ii] - 1.125
        cross = fa & (((np.abs(cu) < .03) & (np.abs(cv) < .08)) | ((np.abs(cv) < .03) & (np.abs(cu) < .08)))
        sq_ = fa & (np.abs(cu) < .1) & (np.abs(cv) < .1)
        base[ii[sq_]] = hexc('d8d8d0'); base[ii[cross]] = hexc('b0141a')
    kt = T.m(KIT)
    if kt.any():
        ii = np.nonzero(kt)[0]; ex_ = (np.hypot(x[ii] - .85, z[ii] + 2.38) < .09) & (y[ii] < .72)
        base[ii[ex_]] = hexc('9a1a14'); rough[ii[ex_]] = .35
    am = T.m(AMMO)
    if am.any():                                                               # ammo can stencil on its +X face (reader faces -X: right = -Z)
        ii = np.nonzero(am)[0]; t = text_mask(-z[ii], y[ii], '7.62MM', -1.1, .2, .05, .16, T.ts[ii]) * (x[ii] > .9)
        base[ii] = mix(base[ii], np.tile(hexc('c9b54a'), (len(ii), 1)), t)
    sc = T.m(SCREEN)
    if sc.any():                                                               # MFD pages (emissive)
        ii = np.nonzero(sc)[0]; xs, ys = x[ii], y[ii]
        k = np.clip(np.rint((xs + .6) / .3), 0, 4).astype(int); cx = -.6 + k * .3; lu = -(xs - cx) / .13; lv = (ys - .89) / .15
        border = (np.abs(lu) > .9) | (np.abs(lv) > .88)
        hz = (lv + lu * .12) > 0
        att = np.where(hz[:, None], hexc('1d4f8a'), hexc('5b3a1a')) * 1.0
        att = att + (np.abs(lv + lu * .12) < .02)[:, None] * 1.5 + ((np.abs(lu) < .25) & (np.abs(lv) < .015))[:, None] * np.array([1.5, 1.3, 0], np.float32)
        q3 = np.stack([xs * 30, ys * 30, k * 3.0], 1).astype(np.float32); fq = fbm(q3, 1, 3)
        mp = hexc('041006') + (sstep(.47, .5, fq) * (1 - sstep(.5, .53, fq)))[:, None] * np.array([.2, 1.2, .3], np.float32)
        eng = hexc('020302') + ((np.abs(np.hypot(lu + .45, lv) - .35) < .05) | (np.abs(np.hypot(lu - .45, lv) - .35) < .05))[:, None] * np.array([.2, 1.0, .25], np.float32)
        page = np.where((k == 1) | (k == 3), 0, np.where(k == 2, 1, 2))
        col_ = np.where((page == 0)[:, None], att, np.where((page == 1)[:, None], mp, eng))
        col_ = np.where(border[:, None], 0, col_)
        emit[ii] = col_ * 1.2; base[ii] = hexc('050505'); rough[ii] = .12
    for sid_, e in ((NAVR, (4, .2, .1)), (NAVG, (.2, 4, .6)), (NAVW, (4, 4, 4)), (BEACON, (5, .2, .1)), (LRED, (3.5, .25, .12))):
        emit[T.m(sid_)] = e
    slime = T.m(NAVG) & ((z < -4.0) | (y > 2.2))                              # formation strip lights: dim electroluminescent green, not nav-light bright
    emit[slime] = (.02, .2, .07); base[slime] = hexc('3d4a3c'); rough[slime] = .35
    # ---- weathering ----
    for s in (1, -1):
        ex0 = np.array([s * .76, 2.06, -2.62], np.float32); dz = np.clip(ex0[2] - z, 0, 6)
        lat = np.hypot(x - (ex0[0] + s * dz * .05), (y - (ex0[1] - dz * .07)) * 1.3)
        soot = np.exp(-(lat / (.12 + dz * .09)) ** 2) * (z < ex0[2] + .1) * np.exp(-dz / 3.0) * (.6 + .6 * nz2)
        k_ = np.clip(soot, 0, 1) * ext; base = base * (1 - .75 * k_[:, None]); rough = rough + .15 * k_
    oil = sstep(.62, .78, fbm(P * np.array([14, 2.2, .35], np.float32), 1, 4, seed=21)) * sstep(1.0, 1.9, y) * ext * (z < .5)
    base = base * (1 - .45 * oil[:, None]); rough = rough - .25 * oil
    rain = sstep(.6, .75, fbm(P * np.array([9, .9, 9], np.float32), 1, 3, seed=33)) * ext * (np.abs(N[:, 1]) < .6)
    base = mix(base, base * 1.15, rain * .35)
    dust = sstep(.1, -.7, y) * (.5 + .5 * nz1) * (~T.m(GLASS, SCREEN, LRED, NAVR, NAVG, NAVW, BEACON))
    base = mix(base, np.tile(hexc('6b5f48'), (n, 1)), np.clip(dust * .55, 0, .7)); rough = rough + dust * .2
    cav = np.clip((1 - T.ao) * 1.1, 0, 1) * np.where(T.m(*INTERIOR), .55, 1.0)
    base = base * (1 - .5 * cav[:, None]); rough = rough + .15 * cav
    wear_zone = 1 + 2.5 * ((x > .9) & (z > -1.0) & (z < 1.8) & (y < 1.8)) + 1.5 * (y < -.2)
    chip = sstep(.45, .75, T.edge * (.5 + .9 * fbm(P, 18, 3, seed=4)) * wear_zone) * T.m(HULL, IPANEL, IFRAME, AMMO, KIT, IFLOOR, COCK, PSEAT, RADOME)
    base = mix(base, np.tile(hexc('8c8d88'), (n, 1)), chip * .8); metal = np.maximum(metal, chip * .75); rough = mix(rough, np.full(n, .38, np.float32), chip)
    scr = sstep(.7, .78, fbm(P * np.array([1, 1, 6], np.float32), 30, 2, seed=12)) * (T.m(IFLOOR) | (T.m(HULL) & (y < .1) & (x > .9)))
    base = mix(base, base * 1.6 + .03, scr * .5)
    base, rough, metal, h = realism(T, base, rough, metal, h, ext.astype(np.float32), chip_k=1.0, bleach=.06, mud_y=.9, ground=-1.21, smudge=.3)
    inner = T.m(IFLOOR, IFRAME, IPANEL, AMMO, KIT, PSEAT).astype(np.float32)
    base, rough, metal, h = realism(T, base, rough, metal, h, inner, bleach=0, streak=.25, scratch=1.6, smudge=1.0)
    gl = T.m(GLASS); base[gl] = hexc('0a0d0f'); rough[gl] = .05; metal[gl] = 0
    em = (emit.sum(1) > 0); base[em] = np.maximum(base[em], emit[em] / 6)
    T.base, T.rough, T.metal, T.height, T.emit = base, np.clip(rough, .05, 1), np.clip(metal, 0, 1), h, emit


def heli_shots(A, d):
    """door gunner's views (first person) for the review"""
    out = []
    cabin_fill = (((0, 1.4, 0), 6, (1, .35, .25), .3), ((.2, 1.3, -1.6), 22, (1, .97, .92), .4), ((.2, 1.3, 1.5), 16, (1, .97, .92), .4))
    for suf, cam, tgt, fov, env, spp, fl in (('cabin', (.46, 1.16, .55), (-1.0, .75, .1), 84, 2.0, 160, cabin_fill),
                                             ('door_ext', (4.2, 1.6, 2.6), (.4, .7, .1), 50, 1.0, 64, cabin_fill[1:]),
                                             ('cu', (4.6, 1.5, 6.4), (.5, .9, 2.3), 42, 1.0, 64, ()),
                                             ('side_port', (6.5, 1.6, -4.5), (0, 1.3, -5.6), 45, 1.0, 48, ())):
        out.append(shot(A, os.path.join(d, '%s_%s.png' % (A.name, suf)), cam, tgt, fov, spp=spp, env=env, fills=fl))
    for suf, cam, tgt, fov in (('beauty_fl', (9.0, 2.6, 11.0), (0, .9, -.8), 40), ('beauty_rr', (-11.0, 3.4, -8.5), (0, 1.1, -2.6), 40),
                               ('cockpit', (2.6, 2.3, 7.4), (0, .9, 3.3), 34), ('emblem', (2.4, 1.55, -5.3), (.3, 1.29, -6.05), 26)):   # owner's pictures
        out.append(shot(A, os.path.join(d, '%s_%s.png' % (A.name, suf)), cam, tgt, fov, size=(960, 540), spp=56, sun=(32, 120)))
    return out


if __name__ == '__main__':
    A = Asset('heli_808', emissive=True, glass=dict(tint=(.08, .09, .095), alpha=.11, rough=.02), ao_dist=.7, ao_samples=12, tt_spp=40)
    A.glass_sids = {GLASS}
    A.ao_keep = (INTERIOR - {COCK, PSEAT, SCREEN}) | {AMMO, MBARE}         # cockpit seen through glass: no baked AO (reads black in-engine)
    DEN_BY_SID.update({HULL: 3.0, RADOME: 3.0, BLADE: 1.6, TAILBLADE: 1.4, IWALL: .55, IFLOOR: .6, FABRIC: .6, STRAP: .5, BUCKLE: .5, IFRAME: .55,
                       IPANEL: .6, KIT: .6, NET: .4, AMMO: .6, PSEAT: .8, COCK: .8})
    A.run(build_heli, paint_heli, after_build=gun_arc_check, extra_shots=heli_shots)
