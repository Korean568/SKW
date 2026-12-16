"""lib_base.py — shared kit for the TKW night-base assets (headless Blender 4.0).

Everything is written in GAME coordinates: metres, +Y up, +Z = the object's forward (north for the
base layout), exactly the numbers mod_tkwmap.js uses.  g2b() converts to Blender (x, -z, y); the glTF
exporter (+Y up) converts back, so glTF/three.js coordinates == game coordinates.

Pipeline per asset (Kit.finish):
  primitives -> one bmesh per (part, bevel, tag) -> Bevel (angle, harden normals) -> join per part ->
  WeightedNormal -> materials:
     mode 'atlas': smart-UV + pack all parts into one atlas; Cycles CPU bakes baseColor / normal /
                   ORM (AO+rough+metal) / emissive from the procedural networks in lib_mats.py
     mode 'tile' : big buildings; world-scale UVs on tileable 1024² sets (baked once into ../tex)
                   embedded at 512², plus Cycles AO + height grime baked into vertex colours (COLOR_0)
  -> anchors (EMPTY "anchor_<name>") + parts ("part_<name>", pivot = node origin) -> GLB ->
  LOD (interior/detail dropped + decimate to <=20 % tris) -> Cycles preview -> gltf-transform
  (meshopt + WebP, --simplify false, keeps nodes) -> manifest fragment.
Deterministic: no unseeded randomness anywhere (random.Random(seed) only).
"""
import bpy, bmesh, math, os, sys, json, time, random, subprocess, shutil
from mathutils import Vector, Matrix
import numpy as np

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(SRC)
THREE = os.path.dirname(os.path.dirname(OUT))
GT = os.path.join(THREE, 'node_modules', '.bin', 'gltf-transform')
TEX = os.path.join(OUT, 'tex')
for d in ('glb', 'preview', 'tex', 'tmp', 'tmp/manifest', 'tmp/bake'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)

PI = math.pi
def g2b(p): return Vector((p[0], -p[2], p[1]))
def b2g(v): return (v[0], v[2], -v[1])
def vsub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def vadd(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def vmul(a, s): return (a[0] * s, a[1] * s, a[2] * s)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    l = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)
def lerp(a, b, t): return a + (b - a) * t

# ---- game-space matrices (mathutils, applied to game coordinates) ----
def T(x, y, z): return Matrix.Translation((x, y, z))
def Ry(a): return Matrix.Rotation(a, 4, 'Y')   # yaw: (0,0,1) -> (sin a, 0, cos a)  == three.js rotation.y
def Rx(a): return Matrix.Rotation(a, 4, 'X')   # pitch: (0,0,1) -> (0, -sin a, cos a)
def Rz(a): return Matrix.Rotation(a, 4, 'Z')
def S(x, y=None, z=None):
    y = x if y is None else y; z = x if z is None else z
    return Matrix.Diagonal((x, y, z, 1))
def mp(M, p):
    v = M @ Vector((p[0], p[1], p[2]))
    return (v[0], v[1], v[2])
def mdir(M, d):
    v = M.to_3x3() @ Vector(d)
    return (v[0], v[1], v[2])

def newell(pts):
    nx = ny = nz = 0.0
    for i in range(len(pts)):
        a = pts[i]; b = pts[(i + 1) % len(pts)]
        nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1])
    return (nx, ny, nz)

def auto_uv(p, n):
    """Planar metre UVs: vertical faces u = 'right' as seen from outside, v = height; horizontal u=x, v=-z."""
    ax, ay, az = abs(n[0]), abs(n[1]), abs(n[2])
    if ay > 0.7 * max(ax, az) and ay >= max(ax, az):
        return (p[0], -p[2] if n[1] > 0 else p[2])
    r = norm(cross((-n[0], 0.0, -n[2]), (0, 1, 0)))  # right = (-n) x up
    return (dot(p, r), p[1])


class Geo:
    """Polygon soup with shared vertices per primitive; faces carry a material name and metre UVs."""
    def __init__(self):
        self.V = []; self.F = []
    def v(self, p):
        self.V.append((float(p[0]), float(p[1]), float(p[2]))); return len(self.V) - 1
    def face(self, idx, mat, uvs=None, nrm=None, flip=False):
        pts = [self.V[i] for i in idx]
        if nrm is not None:
            if dot(newell(pts), nrm) < 0: idx = list(reversed(idx)); pts = list(reversed(pts)); uvs = list(reversed(uvs)) if uvs else None
        elif flip:
            idx = list(reversed(idx)); pts = list(reversed(pts)); uvs = list(reversed(uvs)) if uvs else None
        if uvs is None:
            n = norm(newell(pts)); uvs = [auto_uv(p, n) for p in pts]
        self.F.append((tuple(idx), mat, tuple(tuple(u) for u in uvs)))


class Kit:
    """One asset.  Build with the primitive methods (game coords), then finish()."""
    def __init__(self, aid, mode='atlas', tex=1024, seed=1):
        self.id = aid; self.mode = mode; self.tex = tex
        self.rng = random.Random(seed)
        self.geos = {}            # (part, bev, tag) -> Geo
        self.parts = {'root': {'pivot': (0, 0, 0), 'parent': None}}
        self.anchors = []         # (name, pos, part)
        self.organic = set()      # (part, tag) shaded fully smooth (sandbags, rocks, foliage)
        self.t0 = time.time()
        reset_scene()

    # ---------- bookkeeping ----------
    def part(self, name, pivot, parent='root'):
        self.parts[name] = {'pivot': tuple(pivot), 'parent': parent}
    def anchor(self, name, p, part='root'):
        self.anchors.append((name, tuple(p), part))
    def G(self, part='root', bev=0.0, tag=None):
        k = (part, round(bev, 4), tag)
        if k not in self.geos: self.geos[k] = Geo()
        return self.geos[k]

    # ---------- primitives ----------
    def box(self, x0, y0, z0, x1, y1, z1, mat, part='root', bev=0.01, tag=None, M=None, mats=None, skip=()):
        """Axis-aligned box (optionally transformed by game matrix M).  mats: per-face override dict
        {'px','nx','py','ny','pz','nz'} -> material.  skip: faces not emitted (e.g. 'ny' for bottoms)."""
        g = self.G(part, bev, tag)
        x0, x1 = min(x0, x1), max(x0, x1); y0, y1 = min(y0, y1), max(y0, y1); z0, z1 = min(z0, z1), max(z0, z1)
        P = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        if M is not None: P = [mp(M, p) for p in P]
        I = [g.v(p) for p in P]
        c = tuple(sum(p[k] for p in P) / 8 for k in range(3))
        F = {'nz': (0, 1, 2, 3), 'pz': (4, 5, 6, 7), 'ny': (0, 1, 5, 4), 'py': (3, 2, 6, 7), 'nx': (0, 3, 7, 4), 'px': (1, 2, 6, 5)}
        for k, f in F.items():
            if k in skip: continue
            pts = [P[i] for i in f]; fc = tuple(sum(p[j] for p in pts) / 4 for j in range(3))
            g.face([I[i] for i in f], (mats or {}).get(k, mat), nrm=vsub(fc, c))
        return I

    def boxc(self, cx, cy, cz, sx, sy, sz, mat, **kw):
        """Box by centre + size (y = bottom if kw 'base'), i.e. boxc(x, y0, z, w, h, d)."""
        return self.box(cx - sx / 2, cy, cz - sz / 2, cx + sx / 2, cy + sy, cz + sz / 2, mat, **kw)

    def obox(self, M, sx, sy, sz, mat, **kw):
        """Box of size (sx,sy,sz) centred at the origin of game matrix M."""
        return self.box(-sx / 2, -sy / 2, -sz / 2, sx / 2, sy / 2, sz / 2, mat, M=M, **kw)

    def quad(self, a, b, c, d, mat, part='root', uvs=None, nrm=None, two=False, tag=None, bev=0.0):
        g = self.G(part, bev, tag)
        I = [g.v(p) for p in (a, b, c, d)]
        g.face(I, mat, uvs, nrm=nrm)
        if two:
            I2 = [g.v(p) for p in (a, b, c, d)]
            n = newell([a, b, c, d]) if nrm is None else nrm
            g.face(I2, mat, uvs, nrm=vmul(n, -1))

    def mesh(self, verts, faces, mat, part='root', M=None, uvs=None, bev=0.0, tag=None, mats=None):
        """Generic mesh: verts (game), faces = index tuples (CCW = outward).  uvs: per face list or None."""
        g = self.G(part, bev, tag)
        if M is not None: verts = [mp(M, p) for p in verts]
        I = [g.v(p) for p in verts]
        for k, f in enumerate(faces):
            g.face([I[i] for i in f], (mats[k] if mats else mat), uvs[k] if uvs else None)
        return I

    def revolve(self, prof, n, mat, M=None, part='root', bev=0.0, tag=None, cap0=True, cap1=True, a0=0.0, mats=None, smooth=True):
        """Lathe a profile [(r, y), ...] around local +Y (then transform by M).  UV u = arc metres, v = profile metres."""
        g = self.G(part, bev, tag)
        M = M or Matrix.Identity(4)
        rings = []
        for (r, y) in prof:
            ring = []
            for k in range(n):
                a = a0 + 2 * PI * k / n
                ring.append(g.v(mp(M, (r * math.sin(a), y, r * math.cos(a)))))
            rings.append(ring)
        vacc = [0.0]
        for i in range(1, len(prof)):
            vacc.append(vacc[-1] + math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]))
        for i in range(len(prof) - 1):
            r0, y0 = prof[i]; r1, y1 = prof[i + 1]
            if r0 < 1e-6 and r1 < 1e-6: continue
            rm = max(r0, r1, 1e-3)
            for k in range(n):
                k1 = (k + 1) % n
                am = a0 + 2 * PI * (k + .5) / n
                rad = mdir(M, (math.sin(am), 0, math.cos(am)))
                ax = mdir(M, (0, 1, 0))
                dn = (r0 - r1) / max(1e-6, math.hypot(r0 - r1, y1 - y0))
                want = norm(vadd(rad, vmul(ax, dn * (1 if y1 >= y0 else -1))))
                if y1 < y0: want = vmul(want, 1)
                u0 = 2 * PI * rm * k / n; u1 = 2 * PI * rm * (k + 1) / n
                idx = [rings[i][k], rings[i][k1], rings[i + 1][k1], rings[i + 1][k]]
                uvs = [(u0, vacc[i]), (u1, vacc[i]), (u1, vacc[i + 1]), (u0, vacc[i + 1])]
                if r0 < 1e-6: idx = [rings[i][k], rings[i + 1][k1], rings[i + 1][k]]; uvs = [uvs[0], uvs[2], uvs[3]]
                elif r1 < 1e-6: idx = [rings[i][k], rings[i][k1], rings[i + 1][k]]; uvs = [uvs[0], uvs[1], uvs[3]]
                g.face(idx, (mats[i] if mats else mat), uvs, nrm=want)
        cen_ax = mdir(M, (0, 1, 0))
        if cap0 and prof[0][0] > 1e-6:
            r = prof[0][0]; uvs = [(r * math.sin(a0 + 2 * PI * k / n), r * math.cos(a0 + 2 * PI * k / n)) for k in range(n)]
            g.face(list(rings[0]), (mats[0] if mats else mat), uvs, nrm=vmul(cen_ax, -1 if prof[-1][1] >= prof[0][1] else 1))
        if cap1 and prof[-1][0] > 1e-6:
            r = prof[-1][0]; uvs = [(r * math.sin(a0 + 2 * PI * k / n), r * math.cos(a0 + 2 * PI * k / n)) for k in range(n)]
            g.face(list(rings[-1]), (mats[-1] if mats else mat), uvs, nrm=vmul(cen_ax, 1 if prof[-1][1] >= prof[0][1] else -1))

    def cyl(self, p0, p1, r0, mat, r1=None, n=12, cap=True, **kw):
        """Cylinder/cone between two game points."""
        r1 = r0 if r1 is None else r1
        a = Vector(p0); b = Vector(p1); ax = (b - a); L = ax.length; ax.normalize()
        up = Vector((0, 1, 0))
        q = up.rotation_difference(ax) if (up - ax).length > 1e-6 else None
        R = q.to_matrix().to_4x4() if q else Matrix.Identity(4)
        if (up + ax).length < 1e-6: R = Rx(PI)
        M = Matrix.Translation(a) @ R
        self.revolve([(r0, 0), (r1, L)], n, mat, M=M, cap0=cap, cap1=cap, **kw)

    def tube(self, pts, r, mat, n=6, part='root', bev=0.0, tag=None, caps=True):
        """Tube along a polyline (pipes, wires, cables)."""
        g = self.G(part, bev, tag)
        P = [Vector(p) for p in pts]
        rings = []; prev = None
        for i, p in enumerate(P):
            if i == 0: t = (P[1] - P[0])
            elif i == len(P) - 1: t = (P[-1] - P[-2])
            else: t = (P[i + 1] - P[i - 1])
            t.normalize()
            if prev is None:
                ref = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
                nn = t.cross(ref).normalized()
            else:
                nn = (prev - t * prev.dot(t)).normalized()
            prev = nn; bb = t.cross(nn)
            rings.append([g.v(tuple(p + (nn * math.cos(2 * PI * k / n) + bb * math.sin(2 * PI * k / n)) * r)) for k in range(n)])
        acc = 0.0
        for i in range(len(P) - 1):
            seg = (P[i + 1] - P[i]).length
            for k in range(n):
                k1 = (k + 1) % n
                c0 = Vector(g.V[rings[i][k]]) + Vector(g.V[rings[i][k1]]) + Vector(g.V[rings[i + 1][k]]) + Vector(g.V[rings[i + 1][k1]])
                c0 /= 4; ax = (P[i] + P[i + 1]) / 2
                u0 = 2 * PI * r * k / n; u1 = 2 * PI * r * (k + 1) / n
                g.face([rings[i][k], rings[i][k1], rings[i + 1][k1], rings[i + 1][k]], mat,
                       [(u0, acc), (u1, acc), (u1, acc + seg), (u0, acc + seg)], nrm=tuple(c0 - ax))
            acc += seg
        if caps:
            t0 = tuple(P[0] - P[1]); t1 = tuple(P[-1] - P[-2])
            g.face(list(rings[0]), mat, None, nrm=t0); g.face(list(rings[-1]), mat, None, nrm=t1)

    def prism(self, poly, depth, mat, M=None, part='root', bev=0.0, tag=None, mats=None, center=False):
        """Extrude a 2D polygon (local x,y; CCW) along local +Z by depth.  mats: (cap_mat, side_mat)."""
        g = self.G(part, bev, tag)
        M = M or Matrix.Identity(4)
        z0, z1 = (-depth / 2, depth / 2) if center else (0, depth)
        A = [g.v(mp(M, (x, y, z0))) for x, y in poly]; B = [g.v(mp(M, (x, y, z1))) for x, y in poly]
        cm, sm = (mats or (mat, mat))
        nz = mdir(M, (0, 0, 1))
        g.face(B, cm, [(x, y) for x, y in poly], nrm=nz)
        g.face(A, cm, [(-x, y) for x, y in poly], nrm=vmul(nz, -1))
        n = len(poly); acc = 0.0
        cx = sum(p[0] for p in poly) / n; cy = sum(p[1] for p in poly) / n
        for i in range(n):
            j = (i + 1) % n
            L = math.hypot(poly[j][0] - poly[i][0], poly[j][1] - poly[i][1])
            ex, ey = poly[j][0] - poly[i][0], poly[j][1] - poly[i][1]
            out = (ey, -ex)  # right normal of a CCW edge = outward
            want = mdir(M, (out[0], out[1], 0))
            g.face([A[i], A[j], B[j], B[i]], sm, [(acc, z0), (acc + L, z0), (acc + L, z1), (acc, z1)], nrm=want)
            acc += L

    def wall(self, axis, c, u0, u1, y0, y1, th, mat, openings=(), du=1.0, vbreaks=(), part='root', bev=0.012, tag=None, mat_in=None, mat_reveal=None):
        """Solid wall slab with rectangular openings, as one clean manifold grid (good for bevel + vertex AO).
        axis 'x': runs along x at z=c (normal ±z); axis 'z': runs along z at x=c (normal ±x).
        openings: [(a0, a1, b0, b1)] in (u, y).  mat_in: material of the -w face (inside), default mat."""
        g = self.G(part, bev, tag)
        U = {u0, u1}; Vv = {y0, y1}
        for a0, a1, b0, b1 in openings: U |= {a0, a1}; Vv |= {b0, b1}
        k = 1
        while u0 + k * du < u1 - 0.05: U.add(round(u0 + k * du, 4)); k += 1
        for vb in vbreaks:
            if y0 < vb < y1: Vv.add(vb)
        U = sorted(U); Vv = sorted(Vv)
        def solid(i, j):
            if i < 0 or j < 0 or i >= len(U) - 1 or j >= len(Vv) - 1: return False
            um = (U[i] + U[i + 1]) / 2; vm = (Vv[j] + Vv[j + 1]) / 2
            for a0, a1, b0, b1 in openings:
                if a0 < um < a1 and b0 < vm < b1: return False
            return True
        def pos(u, v, w): return (u, v, c + w) if axis == 'x' else (c + w, v, u)
        nW = (0, 0, 1) if axis == 'x' else (1, 0, 0)
        nU = (1, 0, 0) if axis == 'x' else (0, 0, 1)
        cache = {}
        def vid(i, j, s):
            key = (i, j, s)
            if key not in cache: cache[key] = g.v(pos(U[i], Vv[j], (th / 2) if s else (-th / 2)))
            return cache[key]
        mi = mat_in or mat; mr = mat_reveal or mat
        for i in range(len(U) - 1):
            for j in range(len(Vv) - 1):
                if not solid(i, j): continue
                g.face([vid(i, j, 1), vid(i + 1, j, 1), vid(i + 1, j + 1, 1), vid(i, j + 1, 1)], mat, nrm=nW)
                g.face([vid(i, j, 0), vid(i + 1, j, 0), vid(i + 1, j + 1, 0), vid(i, j + 1, 0)], mi, nrm=vmul(nW, -1))
                if not solid(i - 1, j):
                    g.face([vid(i, j, 0), vid(i, j + 1, 0), vid(i, j + 1, 1), vid(i, j, 1)], mr, nrm=vmul(nU, -1))
                if not solid(i + 1, j):
                    g.face([vid(i + 1, j, 0), vid(i + 1, j + 1, 0), vid(i + 1, j + 1, 1), vid(i + 1, j, 1)], mr, nrm=nU)
                if not solid(i, j - 1):
                    g.face([vid(i, j, 0), vid(i + 1, j, 0), vid(i + 1, j, 1), vid(i, j, 1)], mr, nrm=(0, -1, 0))
                if not solid(i, j + 1):
                    g.face([vid(i, j + 1, 0), vid(i + 1, j + 1, 0), vid(i + 1, j + 1, 1), vid(i, j + 1, 1)], mr, nrm=(0, 1, 0))

    def grid(self, x0, z0, x1, z1, y, mat, up=True, div=1.0, part='root', tag=None, bev=0.0):
        """Subdivided horizontal quad (floors/ceilings: vertices for vertex-AO)."""
        g = self.G(part, bev, tag)
        nx = max(1, int(round((x1 - x0) / div))); nz = max(1, int(round((z1 - z0) / div)))
        I = [[g.v((lerp(x0, x1, i / nx), y, lerp(z0, z1, j / nz))) for j in range(nz + 1)] for i in range(nx + 1)]
        for i in range(nx):
            for j in range(nz):
                g.face([I[i][j], I[i + 1][j], I[i + 1][j + 1], I[i][j + 1]], mat, nrm=(0, 1 if up else -1, 0))

    def pdecal(self, region, c, n, w, h, up=(0, 1, 0), rot=0.0, opacity=1.0, depth=0.06):
        """Projected decal baked into the atlas (atlas mode): painted stencils / labels / insignia."""
        n = norm(n); r = norm(cross(vmul(n, -1), up)); u = cross(n, r)
        if rot:
            cr, sr = math.cos(rot), math.sin(rot)
            r, u = vadd(vmul(r, cr), vmul(u, sr)), vadd(vmul(u, cr), vmul(r, -sr))
        if not hasattr(self, 'pdecals'): self.pdecals = []
        self.pdecals.append(dict(region=region, c=c, n=n, r=r, u=u, w=w, h=h, opacity=opacity, depth=depth))

    def decal(self, region, c, n, w, h, mat='decal', part='root', tag=None, up=(0, 1, 0), off=0.006, rot=0.0):
        """Flat decal quad (atlas region) centred at c on a surface with outward normal n."""
        import lib_mats as LM
        n = norm(n); r = norm(cross(vmul(n, -1), up)); u = cross(n, r)
        if rot:
            cr, sr = math.cos(rot), math.sin(rot)
            r, u = vadd(vmul(r, cr), vmul(u, sr)), vadd(vmul(u, cr), vmul(r, -sr))
        p0 = vadd(c, vmul(n, off))
        P = [vadd(vadd(p0, vmul(r, sx * w / 2)), vmul(u, sy * h / 2)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        g = self.G(part, 0.0, tag)
        I = [g.v(p) for p in P]
        g.face(I, mat, LM.decal_uv(region))

    # ---------- finish ----------
    def finish(self, **kw):
        return finish(self, **kw)


# =====================================================================================
#  scene
# =====================================================================================
def reset_scene():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.node_groups, bpy.data.cameras, bpy.data.lights):
        for x in list(coll):
            try: coll.remove(x)
            except Exception: pass
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 1
    sc.cycles.use_denoising = False
    sc.render.threads_mode = 'AUTO'
    if sc.world is None: sc.world = bpy.data.worlds.new('World')
    sc.world.use_nodes = True
    sc.world.light_settings.distance = 1.0


def _select(objs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or (objs[0] if objs else None)


def tri_count(objs):
    n = 0
    for o in objs:
        if o.type == 'MESH':
            n += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return n


def build_objects(K):
    import lib_mats as LM
    coll = bpy.context.scene.collection
    raw = {}
    for (part, bev, tag), geo in K.geos.items():
        if not geo.F: continue
        piv = K.parts[part]['pivot']
        bm = bmesh.new()
        vs = [bm.verts.new(g2b(vsub(p, piv))) for p in geo.V]
        uvl = bm.loops.layers.uv.new('uvm')
        mats = []
        for idx, mat, uvs in geo.F:
            if len(set(idx)) < 3: continue
            try: f = bm.faces.new([vs[i] for i in idx])
            except ValueError: continue
            if mat not in mats: mats.append(mat)
            f.material_index = mats.index(mat); f.smooth = True
            for kk, lp in enumerate(f.loops): lp[uvl].uv = uvs[kk]
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        name = f'{K.id}__{part}__{tag}__{bev}'
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        for m in mats: me.materials.append(LM.get_material(m, K))
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(35)
        ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
        if bev > 0:
            md = ob.modifiers.new('bev', 'BEVEL'); md.width = bev; md.segments = 2 if bev >= 0.02 else 1
            md.limit_method = 'ANGLE'; md.angle_limit = math.radians(30); md.harden_normals = True; md.use_clamp_overlap = True
            md.miter_outer = 'MITER_ARC'
            _select([ob]); bpy.ops.object.modifier_apply(modifier='bev')
        raw.setdefault((part, tag), []).append(ob)
    objs = {}
    for (part, tag), obs in raw.items():
        _select(obs, obs[0])
        if len(obs) > 1: bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = (f'{K.id}_body' if part == 'root' else f'part_{part}') + (f'_{tag}' if tag else '')
        ob.data.name = ob.name
        ob['tag'] = tag or ''
        if (part, tag) in K.organic:
            ob.data.auto_smooth_angle = math.radians(180)
        else:
            md = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 50; md.mode = 'FACE_AREA'
            _select([ob]); bpy.ops.object.modifier_apply(modifier='wn')
        md = ob.modifiers.new('tri', 'TRIANGULATE'); md.min_vertices = 5; md.keep_custom_normals = True
        md.quad_method = 'BEAUTY'; md.ngon_method = 'BEAUTY'
        _select([ob]); bpy.ops.object.modifier_apply(modifier='tri')
        objs.setdefault(part, []).append(ob)
    return objs


def hierarchy(K, objs):
    """Root EMPTY '<id>' at the origin; meshes, parts and anchors as children (part origin = pivot)."""
    coll = bpy.context.scene.collection
    root = bpy.data.objects.new(K.id, None); root.empty_display_size = 0.3; coll.objects.link(root)
    pnode = {'root': root}
    def ensure(part):
        if part in pnode: return pnode[part]
        info = K.parts[part]; par = ensure(info['parent'])
        if part in objs:
            node = [o for o in objs[part] if not o.get('tag')]
            node = node[0] if node else objs[part][0]
        else:
            node = bpy.data.objects.new(f'part_{part}', None); node.empty_display_size = 0.15; coll.objects.link(node)
        node.parent = par
        ppiv = K.parts[info['parent']]['pivot'] if info['parent'] else (0, 0, 0)
        node.location = g2b(vsub(info['pivot'], ppiv))
        pnode[part] = node
        return node
    for part in K.parts: ensure(part)
    for part, obs in objs.items():
        node = pnode[part]
        for o in obs:
            if o is node: continue
            o.parent = node if part != 'root' else root
            if part == 'root': o.location = (0, 0, 0)
            else: o.location = (0, 0, 0)
    for name, p, part in K.anchors:
        e = bpy.data.objects.new(f'anchor_{name}', None); e.empty_display_size = 0.1; coll.objects.link(e)
        e.parent = pnode[part]
        e.location = g2b(vsub(p, K.parts[part]['pivot']))
    bpy.context.view_layer.update()
    return root


def all_children(root):
    out = []
    def rec(o):
        out.append(o)
        for c in o.children: rec(c)
    rec(root)
    return out


# =====================================================================================
#  baking
# =====================================================================================
def new_image(name, size, data=False, alpha=False):
    if name in bpy.data.images: bpy.data.images.remove(bpy.data.images[name])
    img = bpy.data.images.new(name, size, size, alpha=alpha, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    img.generated_color = (0.5, 0.5, 1, 1) if data else (0, 0, 0, 1)
    return img

def img_np(img):
    a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32); img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)

def np_img(img, arr):
    img.pixels.foreach_set(arr.astype(np.float32).ravel()); img.update()

def save_png(img, path):
    img.filepath_raw = path; img.file_format = 'PNG'; img.save()


def bake_pass(objs, mats, channel, img, btype='EMIT', samples=1, margin=6):
    """Rewire every procedural material so 'channel' drives an Emission shader, bake into img."""
    import lib_mats as LM
    sc = bpy.context.scene; sc.cycles.samples = samples
    sc.render.bake.target = 'IMAGE_TEXTURES'; sc.render.bake.margin = margin; sc.render.bake.use_clear = True
    for m in mats:
        LM.route(m, channel)
        nt = m.node_tree
        tn = nt.nodes.get('BAKE_TARGET') or nt.nodes.new('ShaderNodeTexImage'); tn.name = 'BAKE_TARGET'
        tn.image = img; nt.nodes.active = tn
        uvn = nt.nodes.get('BAKE_UV') or nt.nodes.new('ShaderNodeUVMap'); uvn.name = 'BAKE_UV'; uvn.uv_map = 'bake'
        nt.links.new(uvn.outputs[0], tn.inputs[0])
    # materials on these objects that are not baked (separate ones) still need an active image node
    dummy = bpy.data.images.get('BAKE_DUMMY') or bpy.data.images.new('BAKE_DUMMY', 8, 8)
    for o in objs:
        for m in o.data.materials:
            if m is None or m in mats: continue
            nt = m.node_tree
            tn = nt.nodes.get('BAKE_TARGET') or nt.nodes.new('ShaderNodeTexImage'); tn.name = 'BAKE_TARGET'
            tn.image = dummy; nt.nodes.active = tn
    _select(objs, objs[0])
    t = time.time()
    if btype == 'NORMAL': bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', margin=margin, use_clear=True)
    elif btype == 'AO': bpy.ops.object.bake(type='AO', margin=margin, use_clear=True)
    else: bpy.ops.object.bake(type='EMIT', margin=margin, use_clear=True)
    return time.time() - t


def unwrap_atlas(objs, separate_mats, margin=0.004):
    for o in objs:
        me = o.data
        if 'bake' not in me.uv_layers: me.uv_layers.new(name='bake')
        me.uv_layers.active = me.uv_layers['bake']
        me.uv_layers['bake'].active_render = True
    _select(objs, objs[0])
    bpy.ops.object.mode_set(mode='EDIT')
    for o in objs:
        bm = bmesh.from_edit_mesh(o.data)
        for f in bm.faces:
            mn = o.data.materials[f.material_index].name if o.data.materials else ''
            f.select = mn not in separate_mats
        bmesh.update_edit_mesh(o.data)
    bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


def atlas_bake(K, objs, size):
    """Bake every non-separate material on objs into one atlas set; returns the final material."""
    import lib_mats as LM
    allm = []
    for o in objs:
        for m in o.data.materials:
            if m and m not in allm: allm.append(m)
    sep = [m.name for m in allm if LM.spec(m.name).get('separate')]
    bm_ = [m for m in allm if m.name not in sep]
    unwrap_atlas(objs, sep)
    tag = K.id
    tim = {}
    # 1) masks evaluated once: convex edges (full res) + ambient occlusion (half res, upscaled)
    eim = bpy.data.images['EDGE_' + tag]
    tim['edge'] = bake_pass(objs, bm_, 'edgeraw', eim, samples=3)
    aim = bpy.data.images['AO_' + tag]
    tim['aoraw'] = bake_pass(objs, bm_, 'aoraw', aim, samples=4)
    d_ = os.path.join(OUT, 'tmp', 'bake')
    save_png(eim, os.path.join(d_, f'{tag}_dbg_edge.png')); save_png(aim, os.path.join(d_, f'{tag}_dbg_ao.png'))
    base = new_image(f'{tag}_basecolor', size, alpha=any(LM.spec(m.name).get('alpha_clip') for m in bm_))
    tim['base'] = bake_pass(objs, bm_, 'color', base, samples=1)
    rgh = new_image(f'{tag}_r', size, data=True); tim['rough'] = bake_pass(objs, bm_, 'rough', rgh)
    met = new_image(f'{tag}_m', size, data=True); tim['metal'] = bake_pass(objs, bm_, 'metal', met)
    emi = None
    if any(LM.spec(m.name).get('emit') for m in bm_):
        emi = new_image(f'{tag}_emissive', size); tim['emit'] = bake_pass(objs, bm_, 'emit', emi)
    cav = new_image(f'{tag}_cav', size, data=True); tim['cav'] = bake_pass(objs, bm_, 'ao', cav)
    nrm = new_image(f'{tag}_normal', size, data=True); tim['normal'] = bake_pass(objs, bm_, 'bsdf', nrm, btype='NORMAL')
    if any(LM.spec(m.name).get('alpha_clip') for m in bm_):
        alp = new_image(f'{tag}_a', size, data=True); tim['alpha'] = bake_pass(objs, bm_, 'alpha', alp)
        b = img_np(base); b[..., 3] = img_np(alp)[..., 0]; np_img(base, b)
    A = img_np(aim)[..., 0] * img_np(cav)[..., 0]
    A = 0.25 + 0.75 * A  # keep AO gentle (engine adds SSAO)
    orm = new_image(f'{tag}_orm', size, data=True)
    arr = np.stack([A, img_np(rgh)[..., 0], img_np(met)[..., 0], np.ones_like(A)], -1)
    np_img(orm, arr)
    d = os.path.join(OUT, 'tmp', 'bake'); paths = {}
    for k, im in (('basecolor', base), ('normal', nrm), ('orm', orm), ('emissive', emi)):
        if im is None: continue
        p = os.path.join(d, f'{tag}_{k}.png'); save_png(im, p); paths[k] = p
    print('BAKE', K.id, json.dumps({k: round(v, 1) for k, v in tim.items()}))
    estr = max([LM.spec(m.name).get('estr', 0) for m in bm_] + [0])
    fm = LM.make_textured(f'M_{K.id}', paths, estr=estr, alpha_clip=any(LM.spec(m.name).get('alpha_clip') for m in bm_),
                          double=any(LM.spec(m.name).get('double') for m in bm_))
    # replace materials; separate materials keep their own (UVs from uvm / tile size)
    for o in objs:
        me = o.data
        old = [m.name for m in me.materials]
        newmats = [fm] + [LM.get_final(n, K) for n in old if n in sep]
        remap = [0 if n not in sep else 1 + [x for x in old if x in sep].index(n) for n in old]
        uvm = me.uv_layers['uvm']; bk = me.uv_layers['bake']
        for p in me.polygons:
            if old and old[p.material_index] in sep:
                T_ = LM.spec(old[p.material_index]).get('T', 1.0); Tu, Tv = (T_, T_) if not isinstance(T_, (tuple, list)) else T_
                for li in p.loop_indices: u, v = uvm.data[li].uv; bk.data[li].uv = (u / Tu, v / Tv)
            p.material_index = remap[p.material_index] if old else 0
        me.materials.clear()
        for m in newmats: me.materials.append(m)
        me.uv_layers.remove(me.uv_layers['uvm'])
        me.uv_layers['bake'].name = 'UVMap'
    return paths


def tile_assign(K, objs):
    """Tile mode: UVMap = uvm / T(material); final materials = tileable texture sets (+ vertex AO)."""
    import lib_mats as LM
    for o in objs:
        me = o.data
        uvm = me.uv_layers['uvm']
        tl = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            n = me.materials[p.material_index].name
            T_ = LM.spec(n).get('T', 1.0); Tu, Tv = (T_, T_) if not isinstance(T_, (tuple, list)) else T_
            for li in p.loop_indices:
                u, v = uvm.data[li].uv; tl.data[li].uv = (u / Tu, v / Tv)
        me.uv_layers.remove(me.uv_layers['uvm'])
        me.uv_layers.active = me.uv_layers['UVMap']


def vertex_ao(K, objs, dist=1.2, samples=32, grime=True):
    """Cycles AO baked into COLOR_0 (+ grime toward the ground) — multiplies baseColor in three.js."""
    sc = bpy.context.scene
    sc.world.light_settings.distance = dist; sc.cycles.samples = samples
    sc.render.bake.target = 'VERTEX_COLORS'
    for o in objs:
        me = o.data
        ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        me.color_attributes.active_color = ca
    _select(objs, objs[0])
    t = time.time()
    bpy.ops.object.bake(type='AO')
    sc.render.bake.target = 'IMAGE_TEXTURES'
    rng = random.Random(7)
    for o in objs:
        me = o.data; ca = me.color_attributes['Col']
        mw = o.matrix_world
        n = len(ca.data); arr = np.empty(n * 4, dtype=np.float32); ca.data.foreach_get('color', arr); arr = arr.reshape(n, 4)
        ys = np.empty(n, dtype=np.float32); xs = np.empty(n, dtype=np.float32)
        lv = [l.vertex_index for l in me.loops]
        co = np.array([tuple(mw @ me.vertices[i].co) for i in range(len(me.vertices))], dtype=np.float32)
        pos = co[lv]
        h = pos[:, 2]  # blender z == game y
        ao = arr[:, 0]
        ao = 0.35 + 0.65 * ao
        if grime:
            g = np.clip(h / 0.9, 0, 1); g = g * g * (3 - 2 * g)
            ao = ao * (0.72 + 0.28 * g)
            ao = ao * (0.93 + 0.07 * np.sin(pos[:, 0] * 0.9 + pos[:, 1] * 1.3) * np.cos(pos[:, 0] * 0.37))
        arr[:, 0] = arr[:, 1] = arr[:, 2] = np.clip(ao, 0, 1); arr[:, 3] = 1
        ca.data.foreach_set('color', arr.ravel())
    print('VAO', K.id, round(time.time() - t, 1))


# =====================================================================================
#  LOD, preview, export, compress, manifest
# =====================================================================================
def export_glb(root, path, tangents=True):
    objs = all_children(root)
    _select(objs, root)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_tangents=tangents, export_colors=True, export_extras=False, export_cameras=False,
                              export_lights=False, export_image_format='AUTO', export_animations=False, export_skins=False,
                              export_morph=False)
    return path


def compress(src, dst, tex_size=2048):
    cmd = [GT, 'optimize', src, dst, '--compress', 'meshopt', '--texture-compress', 'webp', '--simplify', 'false',
           '--flatten', 'false', '--join', 'false', '--instance', 'false', '--palette', 'false', '--prune', 'false',
           '--texture-size', str(tex_size)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0: print('GT FAIL', r.stdout[-2000:], r.stderr[-2000:])
    return os.path.getsize(dst)


def make_lod(K, root, ratio_target=0.19, tex=256):
    meshes = [o for o in all_children(root) if o.type == 'MESH']
    t0 = tri_count(meshes)
    for o in meshes:
        if o.get('tag') in ('int', 'det'): bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in all_children(root) if o.type == 'MESH']
    for it in range(4):
        cur = tri_count(meshes)
        if cur <= ratio_target * t0 * 1.05 or cur < 60: break
        r = max(0.02, ratio_target * t0 / cur)
        for o in meshes:
            if sum(len(p.vertices) - 2 for p in o.data.polygons) < 24: continue
            if it == 0:
                md = o.modifiers.new('pl', 'DECIMATE'); md.decimate_type = 'DISSOLVE'; md.angle_limit = math.radians(4)
                md.delimit = {'MATERIAL', 'UV'}
                _select([o]); bpy.ops.object.modifier_apply(modifier='pl')
            md = o.modifiers.new('dc', 'DECIMATE'); md.decimate_type = 'COLLAPSE'; md.ratio = min(1.0, r if it else min(1.0, r * 1.15)); md.use_collapse_triangulate = True
            _select([o]); bpy.ops.object.modifier_apply(modifier='dc')
            try: bpy.context.view_layer.objects.active = o; bpy.ops.mesh.customdata_custom_splitnormals_clear()
            except Exception: pass
            o.data.use_auto_smooth = True; o.data.auto_smooth_angle = math.radians(40)
    for im in bpy.data.images:
        if im.size[0] > tex and im.users: im.scale(tex, tex)
    return tri_count(meshes)


def preview(K, root, path, view=(1.0, 0.55, 1.25), lens=40, samples=None, sun=(35, 210), focus=None, dist_k=1.0, night=False, fit=None):
    sc = bpy.context.scene
    objs = [o for o in all_children(root) if o.type == 'MESH']
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    if fit: mn, mx = Vector(g2b(fit[0])), Vector(g2b(fit[1])); mn, mx = Vector(map(min, mn, mx)), Vector(map(max, mn, mx))
    ctr = (mn + mx) / 2; rad = (mx - mn).length / 2
    if focus: ctr = g2b(focus)
    # ground
    gm = bpy.data.meshes.new('pv_ground'); bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=max(60, rad * 8)); bm.to_mesh(gm); bm.free()
    g = bpy.data.objects.new('pv_ground', gm); sc.collection.objects.link(g); g.location = (ctr.x, ctr.y, -0.002)
    import lib_mats as LM
    gm.materials.append(LM.preview_ground())
    cam = bpy.data.cameras.new('pv_cam'); cam.lens = lens; cam.clip_end = 2000
    co = bpy.data.objects.new('pv_cam', cam); sc.collection.objects.link(co); sc.camera = co
    d = Vector(g2b(norm(view)))
    fov = 2 * math.atan(18 / lens * 540 / 960)
    dist = rad / math.sin(fov / 2) * 0.82 * dist_k
    co.location = ctr + d * dist
    co.rotation_euler = (ctr - co.location).to_track_quat('-Z', 'Y').to_euler()
    # world + sun
    w = sc.world; nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld'); bg = nt.nodes.new('ShaderNodeBackground')
    sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(sun[0]); sky.sun_rotation = math.radians(sun[1])
    sky.sun_disc = False; sky.altitude = 200; sky.air_density = 1.2; sky.dust_density = 1.5
    nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.18 if not night else 0.004
    nt.links.new(bg.outputs[0], out.inputs[0])
    ld = bpy.data.lights.new('pv_sun', 'SUN'); ld.energy = 3.2 if not night else 0.05; ld.angle = math.radians(3); ld.color = (1, 0.95, 0.88)
    lo = bpy.data.objects.new('pv_sun', ld); sc.collection.objects.link(lo)
    lo.rotation_euler = (math.radians(90 - sun[0]), 0, math.radians(sun[1] + 180))
    extra = []
    for o in all_children(root):   # interior lamps of the asset -> point lights so interiors read in the preview
        if o.name.startswith('anchor_lamp') or o.name.startswith('anchor_light'):
            pl = bpy.data.lights.new('pv_l', 'POINT'); pl.energy = 60 if not night else 120; pl.color = (1, 0.8, 0.6); pl.shadow_soft_size = 0.15
            po = bpy.data.objects.new('pv_l', pl); sc.collection.objects.link(po); po.location = o.matrix_world.translation; extra.append(po)
    sc.render.resolution_x = 960; sc.render.resolution_y = 540; sc.render.resolution_percentage = 100
    sc.cycles.use_denoising = False
    samples = samples or int(os.environ.get('PV_SPP', '28'))   # shared 4-core box: keep previews cheap
    sc.cycles.samples = samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.03
    sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 4.0
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Base Contrast' if not night else 'None'
    sc.view_settings.exposure = 0.0 if not night else 1.5
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True)
    print('PREVIEW', K.id, round(time.time() - t, 1), 's')
    for o in [g, co, lo] + extra: bpy.data.objects.remove(o, do_unlink=True)


def anchor_table(K, root):
    out = {}
    for o in all_children(root):
        if o.name.startswith('anchor_'):
            p = o.matrix_world.translation
            out[o.name[7:]] = [round(x, 4) for x in b2g(p)]
    return out


def bbox_game(root):
    mn = [1e9] * 3; mx = [-1e9] * 3
    for o in all_children(root):
        if o.type != 'MESH': continue
        for v in o.data.vertices:
            w = b2g(o.matrix_world @ v.co)
            for k in range(3): mn[k] = min(mn[k], w[k]); mx[k] = max(mx[k], w[k])
    return [round(x, 3) for x in mn], [round(x, 3) for x in mx]


def finish(K, replaces='', notes='', placements=None, view=(1.0, 0.55, 1.25), lens=40, preview_kw=None, expect_bbox=None,
           budget_tris=25000, budget_bytes=2_000_000, lod=True, tex_lod=256, ao_dist=0.6, vao=True, extra=None):
    import lib_mats as LM
    K.ao_dist = ao_dist
    objs_by = build_objects(K)
    objs = [o for v in objs_by.values() for o in v]
    root = hierarchy(K, objs_by)
    if K.mode == 'atlas':
        atlas_bake(K, objs, K.tex)
    else:
        tile_assign(K, objs)
        for o in objs:
            for i, m in enumerate(o.data.materials):
                o.data.materials[i] = LM.get_final(m.name, K)
        if vao: vertex_ao(K, objs)
    tris = tri_count(objs)
    bb = bbox_game(root)
    raw = os.path.join(OUT, 'tmp', f'{K.id}_raw.glb')
    export_glb(root, raw, tangents=(K.mode == 'atlas'))
    pv = os.path.join(OUT, 'preview', f'{K.id}.png')
    if os.environ.get('NOPREVIEW') != '1':
        preview(K, root, pv, view=view, lens=lens, **(preview_kw or {}))
    anchors = anchor_table(K, root)
    parts = sorted([o.name[5:] for o in all_children(root) if o.name.startswith('part_') and not o.name.endswith(('_int', '_det'))])
    glb = os.path.join(OUT, 'glb', f'{K.id}.glb')
    nbytes = compress(raw, glb)
    entry = {'id': K.id, 'file': f'glb/{K.id}.glb', 'tris': tris, 'bytes': nbytes, 'bbox': {'min': bb[0], 'max': bb[1]},
             'anchors': anchors, 'parts': parts, 'replaces': replaces, 'notes': notes, 'mode': K.mode,
             'materials': sorted({m.name for o in objs for m in o.data.materials if m})}
    if placements is not None: entry['placements'] = placements
    if expect_bbox is not None:
        emn, emx = expect_bbox; dev = []
        for k in range(3):
            es = emx[k] - emn[k]; gs = bb[1][k] - bb[0][k]
            dev.append(round((gs - es) / es * 100, 2) if es > 1e-6 else 0)
        entry['bbox_expected'] = {'min': list(emn), 'max': list(emx), 'size_dev_pct': dev}
    if lod:
        lt = make_lod(K, root, tex=tex_lod)
        rawl = os.path.join(OUT, 'tmp', f'{K.id}_lod1_raw.glb'); export_glb(root, rawl, tangents=(K.mode == 'atlas'))
        gl = os.path.join(OUT, 'glb', f'{K.id}_lod1.glb'); lb = compress(rawl, gl)
        entry.update({'lod': f'glb/{K.id}_lod1.glb', 'lod_tris': lt, 'lod_bytes': lb, 'lod_ratio': round(lt / max(1, tris), 3)})
    if extra: entry.update(extra)
    entry['budget_ok'] = tris <= budget_tris and nbytes <= budget_bytes and (not lod or entry['lod_ratio'] <= 0.2)
    entry['build_s'] = round(time.time() - K.t0, 1)
    with open(os.path.join(OUT, 'tmp', 'manifest', f'{K.id}.json'), 'w') as f: json.dump(entry, f, indent=1)
    print('ENTRY', json.dumps(entry))
    return entry
