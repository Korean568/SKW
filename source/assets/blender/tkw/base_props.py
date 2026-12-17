# base_props.py — TKW night-base props (mod_tkwmap.js build(): crate(), drum(), sandbags(), the generator box): 1k maps.
# games: tkw
# budget: 20000 0.6
# maps: 1k
# Nodes (EMPTY at the placement origin = footprint centre on the ground, + mesh child '<node>_mesh'; +Z = front):
#   crate       1.2 m wooden crate (code crate(x, z, s, h=s, yaw)): place at (x, 0, z), rotation.y = yaw, uniform scale s/1.2
#   crate_tall  two 1.2 m crates stacked (code h = 2.4, s = 1.2): scale 1
#   drum        200 l steel drum, olive (code drum(x, z, C.ol): cyl r .3, h .9)   drum_rust = the same drum, rusty (C.rust)
#   sandbag     one filled bag .58 (x) x .34 (y) x .64 (z) = one box of code sandbags(); sandbag_b = a second shape for variety
#               (place every bag of a sandbags() wall at (u + .29, r * .35, 0) in the wall frame, alternate the two nodes)
#   generator   diesel generator set in a 3 x 3 x 2.6 m enclosure (code box(20.5, 0, -10.5, 23.5, 2.6, -7.5)) at (22, 0, -9);
#               radiator end = +Z, control panel on -X; the exhaust stack rises to 3.0 m (collision stays the 2.6 m box)
# This file also hosts the shared A2 helpers (run with keep-out materials, beams, replication), imported by the other A2
# scripts as `import base_props as A` (the asset itself is built only under __main__).
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh, json, time
from mathutils import Vector, Matrix

PI = math.pi


# ──────────────────────────────────────────── shared A2 helpers ────────────────────────────────────────────
def beam(g, name, p0, p1, w, t, mat, node='body', bevel=.004, segs=1, up=(0, 1, 0)):
    """box of width w (across, perpendicular to up) and thickness t (along up x dir) from p0 to p1 (planks, braces, rails)"""
    a, b = Vector(p0), Vector(p1)
    d = (b - a).normalized()
    u = Vector(up)
    if abs(d.dot(u.normalized())) > .97: u = Vector((1, 0, 0)) if abs(d.x) < .9 else Vector((0, 0, 1))
    x = d.cross(u).normalized() * (w / 2)
    y = x.cross(d).normalized() * (t / 2)
    vs = []
    for e in (a, b):
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vs.append(tuple(e + x * sx + y * sy))
    F = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    ob = g.mesh(name, vs, F, mat, node=node, bevel=bevel, segs=segs)
    _fix_normals(ob)
    return ob


def bx(g, name, x0, y0, z0, x1, y1, z1, mat, node='body', bevel=.004, segs=1):
    """axis box from corner to corner (engine frame)"""
    return g.box(name, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (abs(x1 - x0) / 2, abs(y1 - y0) / 2, abs(z1 - z0) / 2), mat,
                 node=node, bevel=bevel, segs=segs)


def _fix_normals(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def quad_mesh(g, name, P, mat, node='body', uv=None, smooth=False):
    """one quad (engine points, CCW seen from the front) with optional UVs"""
    return g.mesh(name, P, [(0, 1, 2, 3)], mat, node=node, uvs=uv, smooth=smooth)


def split_keep(g, mats):
    """move faces that use one of `mats` out of every kit mesh into hidden '__keep' objects (excluded from unwrap + bake,
    so their hand-made UVs and materials survive).  Returns [(keep, src)] for rejoin()."""
    out = []
    if not mats: return out
    for ob in list(g.meshes()):
        idx = {i for i, m in enumerate(ob.data.materials) if m and m.name in mats}
        if not idx: continue
        cp = ob.copy(); cp.data = ob.data.copy(); g.scene.collection.objects.link(cp)
        cp.name = '__keep_' + ob.name; cp.parent = ob.parent; cp.matrix_world = ob.matrix_world.copy()
        for o, drop_kept in ((ob, True), (cp, False)):
            bm = bmesh.new(); bm.from_mesh(o.data)
            kill = [f for f in bm.faces if (f.material_index in idx) == drop_kept]
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.to_mesh(o.data); bm.free(); o.data.update()
        nm = ob.name
        if len(ob.data.polygons) == 0: ob.name = '__empty_' + nm          # keep-only node: invisible to unwrap / bake
        out.append((cp, ob, nm))
    return out


def rejoin(kept):
    for cp, ob, nm in kept:
        if len(ob.data.polygons) == 0:                 # the node had only keep faces: the copy becomes the node mesh
            dn = ob.data.name; par = ob.parent
            me = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
            cp.name = nm; cp.data.name = dn; cp.parent = par
            continue
        with bpy.context.temp_override(active_object=ob, object=ob, selected_objects=[ob, cp], selected_editable_objects=[ob, cp]):
            bpy.ops.object.join()


def linked_copy(g, src, name, parent, M=None):
    """object sharing src's mesh data (glTF: one mesh, several nodes)"""
    o = bpy.data.objects.new(name, src.data); g.scene.collection.objects.link(o)
    o.parent = parent
    if M is not None: o.matrix_world = M
    return o


def join_copies(g, src, mats_engine, keep_src=True):
    """add transformed copies of mesh object src (engine-frame 4x4 matrices about the engine origin) and join them into src
    (UVs and the baked material are shared, i.e. the copies reuse src's atlas area).  Mirrors (det < 0) are fine."""
    C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # engine -> blender
    Ci = C.inverted()
    obs = []
    base = src.matrix_world.copy()
    for M in mats_engine:
        o = src.copy(); o.data = src.data.copy(); g.scene.collection.objects.link(o)
        o.parent = None
        o.matrix_world = C @ M @ Ci @ base
        obs.append(o)
    with bpy.context.temp_override(active_object=src, object=src, selected_objects=[src] + obs, selected_editable_objects=[src] + obs):
        bpy.ops.object.join()
    return src


def T(x, y, z): return Matrix.Translation((x, y, z))
def Ry(a): return Matrix.Rotation(a, 4, 'Y')            # engine yaw (rotation.y): +Z -> (sin a, 0, cos a)
def Sx(): return Matrix.Diagonal((-1, 1, 1, 1))          # mirror x -> -x


def node_obj(name):
    return bpy.data.objects.get(name)


def emissive(m, col, strength, base=(0, 0, 0)):
    """plain glTF emissive factor material (KHR_materials_emissive_strength when > 1)"""
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs['Surface'])
    bs.inputs['Base Color'].default_value = (*base, 1); bs.inputs['Roughness'].default_value = .35
    bs.inputs['Emission Color'].default_value = (*col, 1); bs.inputs['Emission Strength'].default_value = strength


def factor(m, col, rough=.5, metal=0.0, alpha=1.0, blend=False, double=False, coat=0.0):
    """plain factor material (glass panes, lenses)"""
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs['Surface'])
    bs.inputs['Base Color'].default_value = (*col, 1); bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal; bs.inputs['Alpha'].default_value = alpha
    if coat: bs.inputs['Coat Weight'].default_value = coat
    m.blend_method = 'BLEND' if blend else 'OPAQUE'
    m.use_backface_culling = not double


def image_material(m, img, rough=.6, metal=0.0, alpha_clip=None, double=True, orm=None, normal=None, emit=None):
    """textured material from numpy/packed images: baseColor (+alpha MASK), optional ORM + normal (same UVs)"""
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs['Surface'])
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
    nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
    if alpha_clip is not None:
        nt.links.new(tx.outputs['Alpha'], bs.inputs['Alpha'])
        m.blend_method = 'CLIP'; m.alpha_threshold = alpha_clip
    if orm is not None:
        to = nt.nodes.new('ShaderNodeTexImage'); to.image = orm
        sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(to.outputs['Color'], sp.inputs[0])
        nt.links.new(sp.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bs.inputs['Metallic'])
        gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = K.gltf_settings_group(); nt.links.new(sp.outputs['Red'], gn.inputs['Occlusion'])
    else:
        bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
    if normal is not None:
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = normal
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
    if emit is not None:
        bs.inputs['Emission Color'].default_value = (*emit[0], 1); bs.inputs['Emission Strength'].default_value = emit[1]
    m.use_backface_culling = not double
    try: m.shadow_method = 'CLIP' if alpha_clip is not None else 'OPAQUE'
    except Exception: pass


def np_image(name, A, srgb=True):
    """numpy (H, W, 4) float [0..1] -> packed Blender image (bottom row first, as Blender stores it)"""
    import numpy as np
    h, w = A.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    img.alpha_mode = 'STRAIGHT'
    img.pixels.foreach_set(np.ascontiguousarray(A, dtype=np.float32).reshape(-1))
    img.pack()
    return img


def review(g, groups, size=512):
    """review shots per node group: [(suffix, [node names], dx list or None, views or None)] -> <name>_<suffix>_<i>.png;
    the group's EMPTYs are laid out along X (after the export), every other mesh is hidden."""
    out = []
    for suf, names, dx, views in groups:
        keep = set()
        for nm in names:
            e = bpy.data.objects.get(nm)
            if e is None: continue
            keep.add(e)
            for c in e.children_recursive: keep.add(c)
        moved = []
        for i, nm in enumerate(names):
            e = bpy.data.objects.get(nm)
            if e is not None and dx:
                d = dx[i] if isinstance(dx[i], (tuple, list)) else (dx[i], 0.0)     # (engine x, engine z)
                e.location.x += d[0]; e.location.y -= d[1]; moved.append((e, d))
        hid = []
        for o in list(g.scene.objects):
            if o.type == 'MESH' and not o.name.startswith('__') and o not in keep:
                hid.append((o, o.name)); o.name = '__hide_' + o.name; o.hide_render = True
        bpy.context.view_layer.update()
        out += K.turntable(g, os.path.join(K.ARGS['turntable'], g.id + '_' + suf), size=size, views=views)
        for o, nm in hid: o.name = nm; o.hide_render = False
        for e, d in moved: e.location.x -= d[0]; e.location.y += d[1]
    return out


def run(g, bake_kw=None, keep=(), custom=None, post=None, lod=None, turntable_kw=None, before_turntable=None, extra_stats=None, groups=None,
        close=None):
    """K.run with keep-out materials: faces using `keep` materials skip unwrap + bake (hand-made UVs/materials, set by
    custom() after the bake); post() runs after the bake (replication / mirroring of baked masters, extra nodes)."""
    out = K.ARGS['out'] or os.path.join(os.getcwd(), 'out')
    os.makedirs(out, exist_ok=True)
    kept = split_keep(g, set(keep))
    install(g)
    if bake_kw is not False:
        K.unwrap(g, margin=max(.0035, 4.0 / g.res))
        K.bake(g, **(bake_kw or {}))
    rejoin(kept)
    if custom: custom()
    if post: post()
    K.empties(g)
    if lod: K.lod1(g, **lod)
    glb = os.path.join(out, g.id + '.glb')
    K.export(g, glb)
    st = K.stats(g); st['raw_bytes'] = os.path.getsize(glb)
    if extra_stats: st.update(extra_stats())
    if K.ARGS['turntable']:
        os.makedirs(K.ARGS['turntable'], exist_ok=True)
        if before_turntable: before_turntable()
        if os.environ.get('A2_CLOSE_ONLY') == '1': st['turntable'] = []
        elif groups: st['turntable'] = review(g, groups)
        else: st['turntable'] = K.turntable(g, os.path.join(K.ARGS['turntable'], g.id), **(turntable_kw or {}))
        if close: st['turntable'] += closeups(g, close)
    with open(os.path.join(out, g.id + '.stats.json'), 'w') as f: json.dump(st, f, indent=1)
    print('SKW3_STATS ' + json.dumps(st), flush=True)
    K.log('DONE', g.id, st['tris'], 'tris', st['seconds'], 's')
    return st


def lights_at(g, pts, energy=150, col=(1, .85, .65)):
    """review helper: point lights at engine points; returns an undo() for closeups()"""
    def pre():
        obs = []
        for p in pts:
            ld = bpy.data.lights.new('__pl', 'POINT'); ld.energy = energy; ld.color = col; ld.shadow_soft_size = .3
            o = bpy.data.objects.new('__pl', ld); g.scene.collection.objects.link(o); o.location = K.g2b(p); obs.append(o)
        def undo():
            for o in obs: bpy.data.objects.remove(o)
        return undo
    return pre


def closeups(g, shots, size=512, spp=40, sun=(.45, .75, .5)):
    """close-up review renders: shots = [(suffix, centre (engine), view direction from the centre (engine), distance m, lens mm)]
    -> <turntable dir>/<name>_<suffix>.png; outdoor-ish light: sun + sky gradient + ground plane at y 0."""
    sc = g.scene
    K._cycles(sc)
    sc.cycles.samples = spp; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .03
    sc.render.resolution_x = sc.render.resolution_y = size
    vt = [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items]
    sc.view_settings.view_transform = 'AgX' if 'AgX' in vt else 'Filmic'
    added = []
    wd = bpy.data.worlds.new('__sky'); sc.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.4, .48, .6, 1); bg.inputs['Strength'].default_value = .8
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -.002)); fl = bpy.context.active_object; fl.name = '__floor'; added.append(fl)
    fm = bpy.data.materials.new('__floorc'); fm.use_nodes = True
    fb = fm.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (.09, .085, .075, 1); fb.inputs['Roughness'].default_value = .9
    fl.data.materials.append(fm)
    ld = bpy.data.lights.new('__sun', 'SUN'); ld.energy = 3.2; ld.angle = math.radians(2.5); ld.color = (1, .95, .88)
    lo = bpy.data.objects.new('__sun', ld); sc.collection.objects.link(lo); added.append(lo)
    lo.rotation_euler = (-K.g2b(sun)).to_track_quat('-Z', 'Y').to_euler()
    cd = bpy.data.cameras.new('__cam'); cam = bpy.data.objects.new('__cam', cd); sc.collection.objects.link(cam); sc.camera = cam; added.append(cam)
    out = []
    for sh in shots:
        suf, ctr, dv, dist, lens = sh[:5]
        undo = sh[5]() if len(sh) > 5 and sh[5] else None
        cd.lens = lens; cd.clip_start = .02; cd.clip_end = 2000
        c = K.g2b(ctr); d = K.g2b(dv).normalized()
        cam.location = c + d * dist
        cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
        p = os.path.join(K.ARGS['turntable'], '%s_%s.png' % (g.id, suf))
        sc.render.filepath = p; sc.render.image_settings.file_format = 'PNG'
        t = time.time(); bpy.ops.render.render(write_still=True); K.log('closeup', p, round(time.time() - t, 1), 's')
        out.append(p)
        if undo: undo()
    for o in added: bpy.data.objects.remove(o)
    return out


def spread(names, dx=None, dz=0.0):
    """review shots only (after the export): lay node EMPTYs out side by side along X"""
    xs = 0.0
    for i, nm in enumerate(names):
        e = bpy.data.objects.get(nm)
        if not e: continue
        if dx is None:
            e.location.x += xs; xs += 2.0
        else:
            e.location.x += dx[i]; e.location.y += -dz * (i % 2)


# ──────────────────────────────────────────── A2 layered materials (QUALITY.md §2–3) ────────────────────────────────────────────
# A local replacement for skw3.build_recipe (installed by run() below; the shared lib stays untouched): base finish + hue / value
# variation, repaint patches, sun bleach, primer-then-metal edge chipping, cavity grime, dust on up faces, rain / rust streaks
# running down, mud splash low on the object, oil, scratches, roughness variation, aircraft panel seams + rivet rows and baked
# stencils / decals (Hangul + Latin text from Blender's Noto Sans CJK, hazard stripes, arrows).  Extra recipe keys (all optional):
#   pc primer colour · hv hue/value variation · tint patch tint · patch repaint patches · sun bleach · st streaks (stc colour)
#   mud (mh height m) · dust · oil · rv roughness variation · grain 'x'|'y'|'z' wood grain axis (engine) · panels (frame, stringer m)
#   rivet pitch m · bd bump distance m per height unit · wet glossy low band
CUR = {'kit': None}
CJK = '/usr/share/blender/datafiles/fonts/Noto Sans CJK Regular.woff2'


def _g2bv(v): return K.g2b(v)


def decal(g, mat, img, c, u, v, w, h, col=(.8, .78, .7), depth=.03, wear=.35, node='body', rough=None, kind='img', n=6, col2=None):
    """bake a stencil into material `mat`: image alpha (np_image / text_img) centred at engine point c, axes u (right) and v
    (up) as engine unit vectors, size w x h metres, colour col; only faces within `depth` of the plane and facing along u x v.
    kind 'stripes' = n diagonal hazard stripes (col / black) without an image."""
    pv = g.pivots.get(node, (0, 0, 0))
    cc = (c[0] - pv[0], c[1] - pv[1], c[2] - pv[2])
    U, V = Vector(u).normalized(), Vector(v).normalized()
    N = U.cross(V).normalized()
    if not hasattr(g, 'decals'): g.decals = {}
    g.decals.setdefault(mat, []).append(dict(img=img, c=_g2bv(cc), u=_g2bv(U), v=_g2bv(V), n=_g2bv(N), w=w, h=h, col=col,
                                              depth=depth, wear=wear, rough=rough, kind=kind, ns=n, col2=col2))


def _rast(tris, W, H, ss=2):
    """rasterise 2-D triangles (pixel coords, y down) to a coverage mask (H, W) with ss x ss supersampling"""
    import numpy as np
    Wf, Hf = W * ss, H * ss
    m = np.zeros((Hf, Wf), dtype=bool)
    for (a, b, c) in tris:
        P = np.array([a, b, c], dtype=np.float64) * ss
        x0, y0 = np.floor(P.min(0)).astype(int); x1, y1 = np.ceil(P.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, Wf - 1), min(y1, Hf - 1)
        if x1 < x0 or y1 < y0: continue
        yy, xx = np.mgrid[y0:y1 + 1, x0:x1 + 1].astype(np.float64) + .5
        (ax, ay), (bx_, by), (cx, cy) = P
        d = (by - cy) * (ax - cx) + (cx - bx_) * (ay - cy)
        if abs(d) < 1e-12: continue
        l1 = ((by - cy) * (xx - cx) + (cx - bx_) * (yy - cy)) / d
        l2 = ((cy - ay) * (xx - cx) + (ax - cx) * (yy - cy)) / d
        ins = (l1 >= 0) & (l2 >= 0) & (l1 + l2 <= 1)
        m[y0:y1 + 1, x0:x1 + 1] |= ins
    return m.reshape(H, ss, W, ss).mean(axis=(1, 3))


def text_img(name, lines, px=48, pad=6, stencil=True):
    """white-on-transparent text image (np_image) from Blender's CJK font; returns (img, aspect w/h).  stencil=True cuts
    the thin bridges a spray stencil leaves (horizontal 1 px gaps at 45 % height)."""
    import numpy as np
    f = None
    for fo in bpy.data.fonts:
        if fo.filepath == CJK: f = fo
    if f is None: f = bpy.data.fonts.load(CJK)
    rows = []
    for ln in (lines if isinstance(lines, (list, tuple)) else [lines]):
        cu = bpy.data.curves.new('__txt', 'FONT'); cu.body = ln; cu.font = f; cu.align_x = 'CENTER'
        ob = bpy.data.objects.new('__txt', cu); bpy.context.scene.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces)
        T = [[(l.vert.co.x, l.vert.co.y) for l in fc.loops] for fc in bm.faces]
        bm.free(); bpy.data.meshes.remove(me); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
        if not T: continue
        xs = [p[0] for t in T for p in t]
        x0, x1 = min(xs), max(xs)
        sc = px / .78                                 # cap height ~ .72 em
        W = int((x1 - x0) * sc) + 2 * pad; H = px + 2 * pad
        tris = [[((p[0] - x0) * sc + pad, H - pad - (p[1] + .08) * sc) for p in t] for t in T]
        rows.append(_rast(tris, W, H))
    W = max(r.shape[1] for r in rows); H = sum(r.shape[0] for r in rows)
    A_ = np.zeros((H, W)); y = 0
    for r in rows:
        x = (W - r.shape[1]) // 2; A_[y:y + r.shape[0], x:x + r.shape[1]] = r; y += r.shape[0]
    if stencil:
        for y0 in range(0, H, px + 2 * pad):
            yb = y0 + pad + int(px * .55)
            A_[yb:yb + max(1, px // 24), :] *= .0
    out = np.ones((H, W, 4)); out[..., 3] = A_
    return np_image(name, out[::-1].copy()), W / H


def poly_img(name, polys, W=128, H=128):
    """white shapes on transparent: polys = list of convex polygons in [0,1]^2 (x right, y up)"""
    import numpy as np
    tris = []
    for P in polys:
        Q = [(x * W, (1 - y) * H) for (x, y) in P]
        for k in range(1, len(Q) - 1): tris.append((Q[0], Q[k], Q[k + 1]))
    m = _rast(tris, W, H)
    out = np.ones((H, W, 4)); out[..., 3] = m
    return np_image(name, out[::-1].copy())


def layered_recipe(mat, R, mask_img, uvname='UVMap', scale=1.0):
    """A2 replacement of skw3.build_recipe: same contract (returns nb, dict(col, rough, metal, height, ao, hs))."""
    nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    nb = K.NB(mat)
    S = scale
    co = nb.coord()
    ti = nb.new('ShaderNodeTexImage'); ti.image = mask_img; ti.interpolation = 'Linear'
    uv = nb.new('ShaderNodeUVMap'); uv.uv_map = uvname; nb.L.new(uv.outputs[0], ti.inputs[0])
    edge, cav, ao = nb.sep(ti.outputs['Color'])
    xyz = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(co, xyz.inputs[0])
    PX, PY, PZ = xyz.outputs['X'], xyz.outputs['Y'], xyz.outputs['Z']   # Blender object frame: Z up
    nz = nb.sep(nb.geo('Normal'))[2]
    up = nb.smooth(nz, .35, .95)
    side = nb.sub(1.0, nb.smooth(nb.math('ABSOLUTE', nz), .5, .9))
    n1 = nb.noise(co, 55 * S, 8, .62)                 # wear breakup (scaled like the lib)
    n2 = nb.noise(co, 220 * S, 6, .6)                 # micro
    n3 = nb.noise(co, 9 * S, 3, .5)                   # mid tone
    nl = nb.noise(co, .35, 3, .55)                    # large-scale (metres): faded panels, dirt fields
    nm = nb.noise(co, 2.2, 4, .55)                    # medium (metres)
    kind = R.get('kind', '')
    c = R['c']
    # ---------- base colour: hue/value variation + patches + sun bleach
    base = nb.rgb(c)
    hv = R.get('hv', .14)
    tone = nb.add(1.0 - hv, nb.mul(nb.add(nb.mul(nl, .65), nb.mul(n3, .35)), 2 * hv))
    col = nb.mixc(1.0, base, nb.comb(tone, tone, tone), 'MULTIPLY')
    tint = R.get('tint', (c[0] * 1.12, c[1] * 1.04, c[2] * .86))
    col = nb.mixc(nb.mul(nb.smooth(nb.noise(co, .6, 2, .5), .45, .7), hv * 2.2), col, nb.rgb(tint))
    if R.get('patch', 0):
        vc = nb.voronoi(co, R.get('patch_f', .7), 'F1', 1.0, out='Color')
        pr = nb.sep(vc)[0]
        pm = nb.mul(nb.smooth(pr, .72, .76), R['patch'])
        col = nb.mixc(pm, col, nb.rgb((c[0] * 1.18 + .005, c[1] * 1.14 + .005, c[2] * 1.06)))
        pm2 = nb.mul(nb.smooth(pr, .18, .14), R['patch'] * .8)
        col = nb.mixc(pm2, col, nb.rgb((c[0] * .78, c[1] * .8, c[2] * .82)))
    for (cc_, fq, lo, hi, off) in R.get('camo', ()):          # disruptive camouflage: hard-edged low-frequency noise fields
        tc_ = nb.new('ShaderNodeTexCoord'); mp_ = nb.new('ShaderNodeMapping'); nb.L.new(tc_.outputs['Object'], mp_.inputs['Vector'])
        mp_.inputs['Location'].default_value = (off * 13.1, off * 7.3, off * 3.7); mp_.inputs['Scale'].default_value = (1, 1, 1.6)
        cn = nb.noise(mp_.outputs['Vector'], fq, 3, .5, dist=.35)
        cm = nb.smooth(cn, lo, hi)
        col = nb.mixc(cm, col, nb.mixc(1.0, nb.rgb(cc_), nb.comb(tone, tone, tone), 'MULTIPLY'))
    if R.get('vgrad'):                                     # vertical colour gradient (object z): e.g. red-pine bark grey below, orange above
        z0, z1, c2 = R['vgrad']
        vg = nb.smooth(nb.add(PZ, nb.mul(nb.sub(nm, .5), (z1 - z0) * .5)), z0, z1)
        col = nb.mixc(vg, col, nb.mixc(1.0, nb.rgb(c2), nb.comb(tone, tone, tone), 'MULTIPLY'))
    if R.get('belly'):                                     # two-tone: light underside on down-facing faces
        bm_ = nb.smooth(nz, -.25, -.6)
        col = nb.mixc(bm_, col, nb.mixc(1.0, nb.rgb(R['belly']), nb.comb(tone, tone, tone), 'MULTIPLY'))
    sun = R.get('sun', .2)
    if sun:
        lum = (c[0] + c[1] + c[2]) / 3
        col = nb.mixc(nb.mul(nb.mul(up, nb.smooth(nl, .25, .75)), sun), col,
                      nb.rgb((c[0] * .6 + lum * .55 + .02, c[1] * .6 + lum * .55 + .02, c[2] * .6 + lum * .55 + .018)))
    height = nb.mul(n2, R['mb'] * .6)
    rv = R.get('rv', .16)
    rough = nb.add(R['r'], nb.add(nb.mul(nb.sub(nl, .5), rv * 1.4), nb.mul(nb.sub(n1, .5), rv * .8)))
    # ---------- material families (micro detail through height + colour)
    if kind == 'wood':
        ax = R.get('grain', 'z')
        st_ = {'x': (.05, 1, 1), 'y': (1, 1, .05), 'z': (1, .05, 1)}[ax]          # Blender frame: engine y = B z, engine z = B y
        cg = nb.coord(st_)
        gr = nb.noise(cg, 45 * S, 4, .55, dist=3.0)
        rings = nb.wave(cg, 70 * S, 'X' if ax != 'x' else 'Y', dist=10.0, prof='SIN', det=2.0)
        g2 = nb.add(nb.mul(gr, .6), nb.mul(rings, .4))
        dark = nb.rgb((c[0] * .5, c[1] * .44, c[2] * .4))
        col = nb.mixc(nb.mul(nb.smooth(g2, .35, .75), .8), col, dark)
        height = nb.add(height, nb.mul(g2, .25))
        rough = nb.add(rough, nb.mul(g2, .08))
        knot = nb.voronoi(nb.coord((st_[0] * 3, st_[1] * 3, st_[2] * 3)), 3.0 * S * 20, 'F1')
        km = nb.smooth(knot, .06, .02)
        col = nb.mixc(nb.mul(km, .7), col, nb.rgb((c[0] * .3, c[1] * .25, c[2] * .22)))
        height = nb.sub(height, nb.mul(km, .2))
    elif kind == 'concrete':
        pits = nb.voronoi(co, 140, 'F1')
        height = nb.add(height, nb.mul(nb.smooth(pits, .0, .25), .45))
        height = nb.add(height, nb.mul(nm, .25))
        col = nb.mixc(nb.mul(nb.smooth(nb.noise(co, 1.5, 4, .6), .4, .75), .45), col, nb.rgb((c[0] * .72, c[1] * .72, c[2] * .7)))
        if R.get('form'):                          # formwork board lines (horizontal) every `form` m
            fl = nb.math('ABSOLUTE', nb.sub(nb.math('FRACT', nb.add(nb.math('DIVIDE', PZ, R['form']), .5)), .5))
            fm = nb.mul(nb.smooth(nb.mul(fl, R['form']), .006, .0015), .7)
            height = nb.sub(height, nb.mul(fm, .5)); col = nb.mixc(nb.mul(fm, .3), col, nb.rgb((c[0] * .6, c[1] * .6, c[2] * .58)))
        crack = nb.math('ABSOLUTE', nb.sub(nb.noise(co, 1.1, 6, .6, dist=.4), .5))
        cm = nb.mul(nb.smooth(crack, .012, .004), nb.smooth(nb.noise(co, .5, 2, .5), .55, .7))
        height = nb.sub(height, nb.mul(cm, .6)); col = nb.mixc(nb.mul(cm, .6), col, nb.rgb((c[0] * .4, c[1] * .4, c[2] * .4)))
    elif kind == 'rust':
        rs = nb.noise(co, 25 * S, 6, .65, dist=1.5)
        streak = nb.noise(nb.coord((1.0, 1.0, .08)), 40 * S, 3, .5)
        rm = nb.mul(nb.smooth(nb.add(nb.mul(rs, .7), nb.mul(streak, .3)), .5, .72), R['g'])
        col = nb.mixc(rm, col, nb.mixc(nb.smooth(nm, .3, .7), nb.rgb((.16, .065, .022)), nb.rgb((.24, .11, .04))))
        rough = nb.mixf(rm, rough, .88)
        height = nb.add(height, nb.mul(rm, .25))
    elif kind == 'weave':
        k = 2 * PI / .0035
        w1 = nb.math('SINE', nb.mul(nb.add(PX, PY), k)); w2 = nb.math('SINE', nb.mul(nb.sub(PY, PZ), k))
        h = nb.add(nb.mul(w1, w2), nb.mul(n2, .6))
        height = nb.add(height, nb.mul(h, .3))
        col = nb.mixc(nb.mul(nb.smooth(n1, .3, .8), .4), col, nb.rgb((c[0] * .7, c[1] * .7, c[2] * .6)))
    elif kind == 'blast':
        bl = nb.noise(co, 900, 1, .5)
        rough = nb.add(rough, nb.mul(nb.sub(bl, .5), .06)); height = nb.add(height, nb.mul(bl, .08))
    elif kind == 'brushed':
        br = nb.noise(nb.coord((1.0, .02, 1.0)), 900 * S, 2, .4)
        rough = nb.add(rough, nb.mul(nb.sub(br, .5), .08)); height = nb.add(height, nb.mul(br, .05))
    elif kind == 'stipple_fine':
        height = nb.add(height, nb.mul(nb.noise(co, 1400 * S, 2, .5), .25))
    elif kind == 'stipple':
        st = nb.voronoi(co, 900 * S, 'F1')
        height = nb.add(height, nb.mul(nb.smooth(st, 0.0, .9), .6)); rough = nb.add(rough, nb.mul(st, .06))
    elif kind == 'blotch':
        bl = nb.noise(co, 6 * S, 3, .5)
        col = nb.mixc(nb.mul(nb.smooth(bl, .45, .65), .35), col, nb.rgb((c[0] * 1.35, c[1] * 1.35, c[2] * 1.3)))
    elif kind == 'bark':                                  # furrowed plates, elongated vertically (object z)
        bc = nb.coord((1.0, 1.0, .35))
        f1 = nb.voronoi(bc, R.get('bf', 9.0), 'DISTANCE_TO_EDGE')
        fur = nb.smooth(f1, .0, .12)
        fl = nb.noise(bc, 30, 4, .6)
        height = nb.add(height, nb.add(nb.mul(fur, .9), nb.mul(fl, .25)))
        col = nb.mixc(nb.mul(nb.sub(1.0, fur), .75), col, nb.rgb((c[0] * .3, c[1] * .28, c[2] * .26)))
        col = nb.mixc(nb.mul(nb.smooth(fl, .55, .75), .4), col, nb.rgb((c[0] * 1.4, c[1] * 1.3, c[2] * 1.2)))
        rough = nb.add(rough, nb.mul(nb.sub(1.0, fur), .08))
    elif kind == 'needles':
        height = nb.add(height, nb.mul(nb.noise(nb.coord((1, 1, .2)), 300, 2, .5), .4))
    # ---------- aircraft panel seams + rivet rows (engine z frames, engine y stringers)
    if R.get('panels'):
        fs, ss = R['panels']
        dz = nb.mul(nb.math('ABSOLUTE', nb.sub(nb.math('FRACT', nb.add(nb.math('DIVIDE', PY, fs), .5)), .5)), fs)
        dy = nb.mul(nb.math('ABSOLUTE', nb.sub(nb.math('FRACT', nb.add(nb.math('DIVIDE', PZ, ss), .5)), .5)), ss)
        seam = nb.mx(nb.smooth(dz, .006, .002), nb.mul(nb.smooth(dy, .006, .002), side))
        height = nb.sub(height, nb.mul(seam, 1.2))
        col = nb.mixc(nb.mul(seam, .6), col, nb.rgb((c[0] * .35, c[1] * .35, c[2] * .33)))
        if R.get('rivet'):
            rp = R['rivet']
            ry = nb.mul(nb.math('ABSOLUTE', nb.sub(nb.math('FRACT', nb.add(nb.math('DIVIDE', PZ, rp), .5)), .5)), rp)
            rz = nb.mul(nb.math('ABSOLUTE', nb.sub(nb.math('FRACT', nb.add(nb.math('DIVIDE', PY, rp), .5)), .5)), rp)
            d1 = nb.math('SQRT', nb.add(nb.mul(nb.sub(dz, .018), nb.sub(dz, .018)), nb.mul(ry, ry)))
            d2 = nb.math('SQRT', nb.add(nb.mul(nb.sub(dy, .018), nb.sub(dy, .018)), nb.mul(rz, rz)))
            riv = nb.mx(nb.smooth(d1, .0055, .0025), nb.mul(nb.smooth(d2, .0055, .0025), side))
            height = nb.add(height, nb.mul(riv, .5))
            rough = nb.sub(rough, nb.mul(riv, .08))
    # ---------- wear: primer band then bare metal (edge mask x breakup), scratches
    em = nb.smooth(edge, .08, .4)
    brk = nb.add(nb.mul(n1, .7), nb.mul(n2, .3))
    wa = R['wa']
    wear = nb.mul(nb.mul(em, nb.smooth(brk, .4, .58)), wa)
    wear = nb.mul(wear, nb.smooth(ao, .5, .85))
    if R.get('pc'):
        prim = nb.mul(nb.mul(nb.smooth(edge, .04, .3), nb.smooth(brk, .3, .48)), wa)
        prim = nb.mul(prim, nb.smooth(ao, .45, .8))
        col = nb.mixc(prim, col, nb.rgb(R['pc']))
        rough = nb.mixf(prim, rough, min(.95, R['r'] + .12))
        height = nb.sub(height, nb.mul(prim, .12))
    sc = nb.noise(nb.coord((1.0, .03, 1.0)), 380 * S, 2, .5)
    sc2 = nb.noise(nb.coord((.03, 1.0, 1.0)), 300 * S, 2, .5)
    scr = nb.mx(nb.mul(nb.smooth(sc, .68, .73), nb.smooth(n3, .45, .7)), nb.mul(nb.smooth(sc2, .7, .74), nb.smooth(nm, .5, .7)))
    # ---------- grime, streaks, dust, mud, oil
    g_ = R['g']
    gm = nb.mul(nb.add(nb.smooth(cav, .05, .5), nb.mul(nb.sub(1.0, ao), .7)), nb.add(.35, n3))
    gm = nb.mul(nb.smooth(gm, .1, .9), g_)
    grime_c = nb.rgb(R.get('gc', (.04, .035, .028)))
    col = nb.mixc(nb.mul(gm, .62), col, grime_c)
    st = R.get('st', .35)
    if st:
        sn = nb.noise(nb.coord((1.0, 1.0, .05)), 9.0, 4, .6)
        sn2 = nb.noise(nb.coord((1.0, 1.0, .12)), 3.0, 3, .5)
        stm = nb.mul(nb.mul(nb.smooth(nb.add(nb.mul(sn, .7), nb.mul(sn2, .3)), .5, .72), side), st)
        stm = nb.mul(stm, nb.add(.4, nb.mul(nb.smooth(nl, .3, .7), .6)))
        col = nb.mixc(stm, col, nb.rgb(R.get('stc', (.05, .043, .035))))
        rough = nb.mixf(nb.mul(stm, .5), rough, R.get('str', min(.95, R['r'] + .1)))
    dust = nb.mul(nb.mul(up, nb.smooth(nb.add(nb.mul(n1, .5), nb.mul(nl, .5)), .35, .75)), R.get('dust', g_ * .35))
    col = nb.mixc(dust, col, nb.rgb(R.get('dc', (.2, .18, .145))))
    rough = nb.mixf(dust, rough, .92)
    if R.get('mud'):
        mh = R.get('mh', .6)
        low = nb.smooth(PZ, mh, mh * .15)
        spl = nb.smooth(nb.add(nb.mul(nb.noise(co, 14, 5, .7), .6), nb.mul(nm, .4)), .45, .6)
        mm = nb.mul(nb.mx(nb.mul(low, spl), nb.mul(nb.smooth(PZ, mh * .3, 0.0), .9)), R['mud'])
        col = nb.mixc(mm, col, nb.mixc(nb.smooth(nm, .3, .7), nb.rgb((.085, .066, .045)), nb.rgb((.14, .115, .08))))
        rough = nb.mixf(mm, rough, .9); height = nb.add(height, nb.mul(mm, .2))
    if R.get('oil'):
        om = nb.mul(nb.mul(nb.smooth(nb.noise(co, 3.5, 3, .6), .58, .7), nb.add(nb.smooth(cav, .1, .5), nb.mul(side, .3))), R['oil'])
        col = nb.mixc(om, col, nb.rgb((.012, .011, .01)))
        rough = nb.mixf(om, rough, .2)
    col = nb.mixc(nb.mul(scr, .3 if wa > 0 else 0), col, nb.rgb(R['wc']))
    col = nb.mixc(wear, col, nb.rgb(R['wc']))
    rough = nb.mixf(gm, rough, .88)
    rough = nb.mixf(nb.mul(scr, .6), rough, R['wr'])
    rough = nb.mixf(wear, rough, R['wr'])
    # ---------- decals / stencils (paint layer: under the chips, over the base)
    for d in (getattr(CUR['kit'], 'decals', {}) or {}).get(mat.name, []):
        dv = nb.new('ShaderNodeVectorMath', operation='SUBTRACT'); nb.L.new(co, dv.inputs[0]); dv.inputs[1].default_value = d['c']
        du = nb.add(nb.math('DIVIDE', nb.vdot(dv.outputs[0], tuple(d['u'])), d['w']), .5)
        dvv = nb.add(nb.math('DIVIDE', nb.vdot(dv.outputs[0], tuple(d['v'])), d['h']), .5)
        dep = nb.math('ABSOLUTE', nb.vdot(dv.outputs[0], tuple(d['n'])))
        face = nb.smooth(nb.vdot(nb.geo('Normal'), tuple(d['n'])), .55, .8)
        inside = nb.mul(nb.mul(nb.lin(du, 0, .0001), nb.lin(du, 1, .9999)), nb.mul(nb.lin(dvv, 0, .0001), nb.lin(dvv, 1, .9999)))
        msk = nb.mul(nb.mul(nb.smooth(dep, d['depth'], d['depth'] * .5), face), inside)
        if d['kind'] == 'stripes':
            sv = nb.math('FRACT', nb.mul(nb.add(nb.mul(du, d['w'] / d['h']), dvv), d['ns'] * .5))
            a = nb.smooth(sv, .48, .52)
            dc = nb.mixc(a, nb.rgb(d['col']), nb.rgb(d.get('col2') or (.02, .02, .02)))
        else:
            it = nb.new('ShaderNodeTexImage'); it.image = d['img']; it.extension = 'CLIP'; it.interpolation = 'Linear'
            nb.L.new(nb.new('ShaderNodeCombineXYZ').outputs[0], it.inputs[0])
            cx = it.inputs[0].links[0].from_node; nb.put(cx.inputs[0], du); nb.put(cx.inputs[1], dvv)
            a = it.outputs['Alpha']; dc = nb.rgb(d['col'])
        spray = nb.smooth(nb.noise(co, 160, 3, .6), .25, .55)
        wo = nb.sub(1.0, nb.mul(nb.smooth(nb.add(nb.mul(n1, .6), nb.mul(n2, .4)), .5, .68), d['wear']))
        am = nb.mul(nb.mul(nb.mul(msk, a), wo), nb.add(.55, nb.mul(spray, .45)))
        am = nb.mul(am, nb.sub(1.0, wear))
        col = nb.mixc(am, col, dc)
        if d['rough'] is not None: rough = nb.mixf(am, rough, d['rough'])
    if R.get('wet'):
        wm = nb.mul(nb.smooth(PZ, .25, 0.0), R['wet'])
        rough = nb.mixf(wm, rough, .25); col = nb.mixc(nb.mul(wm, .4), col, nb.rgb((c[0] * .55, c[1] * .55, c[2] * .55)))
    rough = nb.math('MAXIMUM', nb.math('MINIMUM', rough, .96), .06)
    metal = nb.mixf(wear, R['m'], R['wm'])
    metal = nb.mixf(nb.mul(nb.add(gm, dust), .7), metal, 0.0)
    height = nb.sub(height, nb.mul(wear, .15))
    if R.get('bd'): height = nb.mul(height, R['bd'] / (.0004 / max(S, 1e-3)))   # bd = bump depth m per height unit (skw3.bake's Bump distance is .0004 / scale)
    hs = R.get('hs', .6 if kind == 'stipple' else .5)
    return nb, dict(col=col, rough=rough, metal=metal, height=height, ao=ao, hs=hs)


def install(g):
    """use the layered recipe for this kit's bake (skw3.bake looks build_recipe up at call time)"""
    CUR['kit'] = g
    if not hasattr(K, '_lib_build_recipe'): K._lib_build_recipe = K.build_recipe
    K.build_recipe = layered_recipe


# ──────────────────────────────────────────── the props ────────────────────────────────────────────
def crate(g, node, y0=0.0, s=1.2, h=1.2, k=0):
    """one plank crate s x h x s standing at y0 (engine frame, footprint centre at x=z=0)"""
    hs, e = s / 2, .022                      # half size, board thickness
    bx(g, 'core', -hs + e, y0 + .015, -hs + e, hs - e, y0 + h - .015, hs - e, 'crate_in', node=node, bevel=0)
    nb = 5
    bh = (h - .03) / nb
    for side in range(4):                    # horizontal boards on the 4 walls (5 mm gaps)
        for i in range(nb):
            ya, yb = y0 + .015 + i * bh + .0025, y0 + .015 + (i + 1) * bh - .0025
            j = (i * 7 + side * 3 + k) % 5 * .002
            if side == 0: bx(g, 'bd', -hs + e, ya, hs - e, hs - e, yb, hs + j * 0, 'crate_wood', node=node, bevel=.003)
            if side == 1: bx(g, 'bd', -hs + e, ya, -hs, hs - e, yb, -hs + e, 'crate_wood', node=node, bevel=.003)
            if side == 2: bx(g, 'bd', hs - e, ya, -hs + e, hs, yb, hs - e, 'crate_wood_z', node=node, bevel=.003)
            if side == 3: bx(g, 'bd', -hs, ya, -hs + e, -hs + e, yb, hs - e, 'crate_wood_z', node=node, bevel=.003)
    for i in range(5):                       # lid boards (along Z)
        w = (s - 2 * e) / 5
        xa = -hs + e + i * w + .0025
        bx(g, 'lid', xa, y0 + h - .015 - e, -hs + e, xa + w - .005, y0 + h, hs - e, 'crate_wood_z', node=node, bevel=.003)
    t = .024                                 # battens: vertical corners, top/bottom rails, darker middle band (code 45-55 %)
    for sx in (-1, 1):
        for sz in (-1, 1):
            bx(g, 'post', sx * (hs - .09), y0, sz * hs, sx * (hs + t), y0 + h, sz * (hs + t), 'crate_wood_y', node=node, bevel=.005)
            bx(g, 'post', sx * hs, y0, sz * (hs - .09), sx * (hs + t), y0 + h, sz * hs, 'crate_wood_y', node=node, bevel=.005)
    for (ya, yb, m) in ((y0, y0 + .085, 'crate_wood'), (y0 + h - .085, y0 + h, 'crate_wood'), (y0 + h * .45, y0 + h * .55, 'crate_band')):
        bx(g, 'rail', -hs + .09, ya, hs, hs - .09, yb, hs + t, m, node=node, bevel=.004)
        bx(g, 'rail', -hs + .09, ya, -hs - t, hs - .09, yb, -hs, m, node=node, bevel=.004)
        bx(g, 'rail', hs, ya, -hs + .09, hs + t, yb, hs - .09, m, node=node, bevel=.004)
        bx(g, 'rail', -hs - t, ya, -hs + .09, -hs, yb, hs - .09, m, node=node, bevel=.004)
    for xx in (-.33, .33):                   # lid battens
        bx(g, 'lidb', xx - .045, y0 + h, -hs + .02, xx + .045, y0 + h + .022, hs - .02, 'crate_wood_z', node=node, bevel=.004)
    for sx in (-1, 1):                       # rope handles through wooden cleats on the X sides
        x = sx * (hs + t)
        bx(g, 'cleat', x - (0 if sx > 0 else .03), y0 + h * .66, -.2, x + (.03 if sx > 0 else 0), y0 + h * .66 + .05, -.12, 'crate_wood', node=node, bevel=.004)
        bx(g, 'cleat', x - (0 if sx > 0 else .03), y0 + h * .66, .12, x + (.03 if sx > 0 else 0), y0 + h * .66 + .05, .2, 'crate_wood', node=node, bevel=.004)
        pts = [(x + sx * (.03 + .012 * math.sin(PI * u)), y0 + h * .685 - .1 * math.sin(PI * u) ** 1.5, -.16 + .32 * u) for u in (0, .2, .5, .8, 1)]
        g.tube('rope', pts, .011, 'rope', node=node, res=6, smooth_path=False)
    for sx in (-1, 1):                       # steel corner caps on the top corners
        for sz in (-1, 1):
            bx(g, 'cap', sx * (hs + t + .003), y0 + h - .1, sz * (hs + t + .003), sx * (hs - .07), y0 + h + .004, sz * (hs - .07), 'steel_cap', node=node, bevel=.002)


def drum(g, node, mat):
    """200 l steel drum (OD .585 x .89) with rolling hoops, chimes, recessed lid with two bungs"""
    prof = [(0.0, .272), (.004, .284), (.011, .2925), (.022, .2925), (.03, .2865)]
    for yc in (.297, .593):                  # rolling hoops
        prof += [(yc - .013, .2865), (yc - .006, .2935), (yc + .006, .2935), (yc + .013, .2865)]
    prof += [(.86, .2865), (.868, .2925), (.879, .2925), (.886, .284), (.89, .276), (.888, .268), (.878, .264)]
    g.ylathe('drum', prof, mat, segs=24, node=node, bevel=0)
    g.ylathe('lid', [(.876, .265), (.879, .0)], mat, segs=24, node=node, bevel=0, cap=False)
    g.ylathe('bot', [(.003, 0.0), (.006, .27)], mat, segs=16, node=node, bevel=0, cap=False)
    for (x, z, r) in ((.17, .05, .032), (-.17, -.03, .018)):    # bungs
        g.cyl('bung', (x, .876, z), (x, .893, z), r, 'steel_cap', segs=12, node=node, bevel=.002)
        g.cyl('bung', (x, .893, z), (x, .899, z), r * .6, 'steel_cap', segs=6, node=node, bevel=.001)


def sandbag(g, node, var=0):
    """filled burlap/poly bag .58 (x) x .34 (y) x .64 (z), tied flap at -Z (soft pillow from a lofted superellipse)"""
    import random
    rnd = random.Random(31 + var)
    rows = []
    N = 14
    for k in range(N + 1):
        t = k / N                                # 0 = -Z end (tied), 1 = +Z end
        z = -.32 + .64 * t
        e = math.sin(PI * min(1, t * 1.05 + .0)) if t < .5 else math.sin(PI * t)
        a = .55 + .45 * math.sin(PI * t) ** .45
        hx = .29 * (.86 + .14 * a); hy = .17 * a
        sec = []
        M = 14
        for j in range(M):
            th = 2 * PI * j / M
            c, s = math.cos(th), math.sin(th)
            x = hx * math.copysign(abs(c) ** .55, c)
            y = hy * math.copysign(abs(s) ** .75, s)
            y = y - (.035 * (1 - (x / hx) ** 2) * (t * (1 - t)) * 4 if s > 0 else 0)   # top sags between the ends
            sec.append((x, y + hy * (1 if s < 0 else 1)))
        rows.append((z, sec))
    rows = [(z, [(x, y) for (x, y) in sec]) for (z, sec) in rows]
    ob = g.loft('bag', rows, 'sandbag', node=node, bevel=0)
    ph = rnd.random() * 6
    def fn(p):
        x, y, z = p
        w = .012 * math.sin(7 * x + 5 * z + ph) + .008 * math.sin(13 * z - 4 * x + ph * 2)
        sq = 1 - .06 * (y / .34)                 # flatter top under the row above
        lean = .02 * (var - .5) * (y / .34)
        return (x * (1 + .04 * math.sin(3 * z + ph)) + lean, max(0.0, y * sq + w * (y / .34)), z)
    g.deform(ob, fn)
    pts = [(0, .16, -.335), (.04, .17, -.37), (-.02, .18, -.4)]   # tied neck + folded flap
    g.cyl('neck', (0, .16, -.31), (0, .165, -.36), .05, 'sandbag', segs=8, node=node, bevel=0, r1=.035)
    g.box('flap', (0, .12, -.4), (.11, .012, .045), 'sandbag', node=node, bevel=.005, segs=1, rx=-25)
    g.ring('tie', (0, .162, -.35), 'z', .038, .006, 'rope', node=node, segs=8, rsegs=4)


def generator(g, node='generator'):
    """skid-mounted diesel generator set in a louvred steel enclosure, 3 x 3 x 2.6 m (radiator end +Z)"""
    P, D = 'gen_paint', 'gen_dark'
    for sx in (-1, 1):                                     # skid rails (C channels) + cross members + lifting eyes
        bx(g, 'skid', sx * 1.32 - .1, 0, -1.5, sx * 1.32 + .1, .18, 1.5, D, node=node, bevel=.008)
        for sz in (-1, 1):
            g.ring('eye', (sx * 1.32, .26, sz * 1.38), 'x', .06, .015, D, node=node, segs=8, rsegs=4)
    for z in (-1.2, 0, 1.2):
        bx(g, 'cross', -1.3, .02, z - .07, 1.3, .16, z + .07, D, node=node, bevel=.006)
    bx(g, 'tank', -1.15, .18, -1.3, 1.15, .42, 1.3, D, node=node, bevel=.02, segs=2)      # base fuel tank
    bx(g, 'body', -1.45, .42, -1.45, 1.45, 2.38, 1.45, P, node=node, bevel=.025, segs=2)   # enclosure
    bx(g, 'roof', -1.5, 2.38, -1.5, 1.5, 2.46, 1.5, P, node=node, bevel=.015, segs=2)
    bx(g, 'roofc', -1.3, 2.46, -1.3, 1.3, 2.5, 1.3, P, node=node, bevel=.02, segs=2)       # crowned roof
    for sx in (-1, 1):                                     # side doors with louvres (both X sides)
        x = sx * 1.45
        for zc in (-.68, .68):
            bx(g, 'door', x - (0 if sx > 0 else .02), .55, zc - .62, x + (.02 if sx > 0 else 0), 2.24, zc + .62, P, node=node, bevel=.008)
            for i in range(8):
                y = 1.3 + i * .1
                g.box('louvre', (x + sx * .035, y, zc), (.03, .012, .5), D, node=node, bevel=0, rz=sx * 35)
            for yy in (.8, 1.9):
                bx(g, 'hinge', x + (0 if sx > 0 else -.03), yy, zc - .64, x + (.03 if sx > 0 else 0), yy + .1, zc - .6, 'steel_cap', node=node, bevel=0)
            g.box('handle', (x + sx * .04, 1.3, zc + .5 * (1 if zc > 0 else -1)), (.02, .09, .015), 'steel_cap', node=node, bevel=.004)
    z = 1.45                                               # radiator grille (+Z end)
    bx(g, 'gframe', -1.2, .6, z, 1.2, 2.2, z + .04, D, node=node, bevel=.008)
    for i in range(15):
        bx(g, 'gslat', -1.12, .68 + i * .1, z + .02, 1.12, .7 + i * .1 + .03, z + .07, D, node=node, bevel=0)
    bx(g, 'gbar', -.02, .62, z + .02, .02, 2.18, z + .075, D, node=node, bevel=.003)
    z = -1.45                                              # air inlet louvres (-Z end)
    for i in range(12):
        g.box('lv', (0, .75 + i * .11, z - .03), (1.15, .014, .035), D, node=node, bevel=0, rx=35)
    for x in (-1,):
        bx(g, 'cab', x * 1.45 - .3, 1.0, -.4, x * 1.45, 1.95, .4, P, node=node, bevel=.012, segs=2)    # control panel box on -X
        bx(g, 'cabd', x * 1.45 - .315, 1.05, -.36, x * 1.45 - .3, 1.9, .36, P, node=node, bevel=.004)
        for i, (yy, zz) in enumerate(((1.7, -.2), (1.7, .05), (1.7, .25), (1.45, -.2), (1.45, .05))):
            g.cyl('gauge', (x * 1.45 - .315, yy, zz), (x * 1.45 - .335, yy, zz), .045, 'steel_cap', segs=12, node=node, bevel=0)
            g.cyl('glass', (x * 1.45 - .334, yy, zz), (x * 1.45 - .337, yy, zz), .036, 'gauge_face', segs=12, node=node, bevel=0)
        g.box('switch', (x * 1.45 - .33, 1.25, .15), (.02, .05, .03), 'gauge_face', node=node, bevel=.004)
        g.box('plate', (x * 1.45 - .318, 1.82, .1), (.004, .04, .16), 'steel_cap', node=node, bevel=.001)
    g.tube('conduit', [(-1.5, 1.05, -.2), (-1.58, .9, -.2), (-1.6, .5, -.25), (-1.6, .1, -.6)], .03, D, node=node, res=6)
    g.tube('conduit', [(-1.5, 1.05, .2), (-1.62, .88, .22), (-1.66, .4, .5), (-1.66, .08, 1.0)], .025, D, node=node, res=6)
    g.cyl('muffler', (.6, 2.72, -.9), (.6, 2.72, .5), .2, 'exhaust', segs=16, node=node, bevel=.01)     # roof silencer + stack
    for zz in (-.6, .2):
        bx(g, 'saddle', .42, 2.5, zz - .05, .78, 2.6, zz + .05, D, node=node, bevel=.006)
    g.tube('pipe', [(.6, 2.72, -.9), (.6, 2.72, -1.05), (.6, 2.85, -1.12), (.6, 3.0, -1.12)], .07, 'exhaust', node=node, res=8, smooth_path=False)
    g.cyl('cap', (.6, 3.0, -1.12), (.6, 3.04, -1.02), .095, 'exhaust', segs=16, node=node, bevel=.004)
    g.cyl('filler', (-.9, 2.5, .9), (-.9, 2.58, .9), .07, 'steel_cap', segs=16, node=node, bevel=.005)
    g.cyl('vent', (.9, 2.5, .9), (.9, 2.64, .9), .05, D, segs=12, node=node, bevel=.004)
    g.cyl('ventc', (.9, 2.64, .9), (.9, 2.68, .9), .085, D, segs=12, node=node, bevel=.004)
    bx(g, 'plate', -.3, 2.0, 1.49, .3, 2.12, 1.5, 'steel_cap', node=node, bevel=.002)


def build():
    g = K.Kit('base_props')
    WD = dict(c=(.1, .1, .06), r=.74, wc=(.3, .22, .13), wr=.82, wa=.75, g=.8, mb=.35, pc=(.24, .17, .09), hv=.18, st=.5, stc=(.04, .035, .025),
              dust=.45, mud=.5, mh=.35, sun=.25)
    g.define('crate_wood', 'wood', grain='x', **WD)                              # olive-painted ammunition boxes, paint worn to the wood
    g.define('crate_wood_z', 'wood', grain='z', **WD)
    g.define('crate_wood_y', 'wood', grain='y', **WD)
    g.define('crate_in', 'wood', c=(.05, .035, .02), r=.85, wa=0, g=.9, mb=.1)
    g.define('crate_band', 'wood', c=(.05, .05, .03), r=.7, wc=(.25, .18, .1), wa=.6, g=.8, mb=.3, grain='x', pc=(.2, .14, .08))
    g.define('steel_cap', 'painted_steel', c=(.05, .052, .05), r=.5, wc=(.35, .33, .3), wa=.85, g=.75, kind='rust', st=.4, stc=(.1, .05, .02))
    g.define('rope', 'canvas', c=(.2, .17, .11), r=.92, wa=.1, g=.6, mb=.6, st=0)
    g.define('drum_olive', 'painted_steel', c=(.05, .06, .032), r=.52, wc=(.32, .3, .27), wa=.7, g=.8, mb=.12, pc=(.18, .07, .035),
             st=.55, stc=(.03, .025, .02), oil=.55, mud=.5, mh=.25, dust=.4, hv=.18, sun=.3)
    g.define('drum_rust', 'corrugated', c=(.1, .055, .028), r=.78, m=.25, wc=(.22, .11, .05), wr=.9, wm=0.0, wa=.6, g=1.0, mb=.3,
             st=.6, stc=(.06, .025, .01), oil=.3, mud=.5, mh=.25, hv=.25)
    g.define('sandbag', 'canvas', c=(.2, .17, .105), r=.94, wc=(.28, .24, .16), wa=.3, g=.9, mb=.55, mud=.8, mh=.22, dust=.6, hv=.22,
             st=.3, stc=(.08, .065, .045), sun=.25)
    g.define('gen_paint', 'painted_steel', c=(.045, .055, .032), r=.55, wc=(.34, .33, .3), wa=.75, g=.85, mb=.12, pc=(.17, .07, .03),
             st=.7, stc=(.025, .02, .016), oil=.5, mud=.55, mh=.5, dust=.4, hv=.15, patch=.6, patch_f=1.0, sun=.3)
    g.define('gen_dark', 'painted_steel', c=(.022, .024, .022), r=.6, wc=(.3, .3, .3), wa=.6, g=.9, mb=.1, oil=.6, st=.5)
    g.define('exhaust', 'corrugated', c=(.06, .04, .028), r=.8, m=.3, wc=(.16, .08, .04), wm=0.0, wa=.4, g=1.0, mb=.2, gc=(.008, .008, .008),
             st=.6, stc=(.01, .01, .01))
    g.define('gauge_face', 'whitepl', c=(.55, .55, .5), r=.25)
    for n in ('crate', 'drum', 'drum_rust', 'sandbag', 'sandbag_b', 'generator'): g.pivot(n, (0, 0, 0))
    crate(g, 'crate')
    drum(g, 'drum', 'drum_olive'); drum(g, 'drum_rust', 'drum_rust')
    sandbag(g, 'sandbag', 0); sandbag(g, 'sandbag_b', 1)
    generator(g)
    t3, a3 = text_img('st_crate', ['탄약 7.62', '1-24-37'], px=48)
    decal(g, 'crate_wood', t3, (0, .78, .625), (1, 0, 0), (0, 1, 0), .62, .62 / a3, col=(.62, .6, .5), node='crate', depth=.04, wear=.5)
    t4, a4 = text_img('st_crate2', ['중량 38kg'], px=48)
    decal(g, 'crate_wood_z', t4, (.625, .3, 0), (0, 0, -1), (0, 1, 0), .5, .5 / a4, col=(.62, .6, .5), node='crate', depth=.04, wear=.5)
    t5, a5 = text_img('st_drum', ['디젤유', '200L'], px=48)
    for nd, m_ in (('drum', 'drum_olive'), ('drum_rust', 'drum_rust')):
        decal(g, m_, t5, (0, .45, .29), (1, 0, 0), (0, 1, 0), .34, .34 / a5, col=(.66, .6, .3), node=nd, depth=.12, wear=.55)
    t6, a6 = text_img('st_plate', ['발전기 30kW', '제조 1987'], px=40, stencil=False)
    decal(g, 'steel_cap', t6, (0, 2.06, 1.501), (1, 0, 0), (0, 1, 0), .5, .5 / a6, col=(.02, .02, .02), node='generator', depth=.01, wear=.3)
    t1, a1 = text_img('st_gen', ['위험 고압', 'DANGER 380V'], px=48)
    decal(g, 'gen_paint', t1, (1.47, 1.95, .68), (0, 0, -1), (0, 1, 0), .9, .9 / a1, col=(.72, .62, .1), node='generator')
    decal(g, 'gen_dark', None, (0, .3, 1.47), (-1, 0, 0), (0, 1, 0), 2.3, .2, col=(.75, .55, .05), kind='stripes', n=16, node='generator')
    g.finish()

    def tall():                              # crate_tall = two linked copies of the crate mesh (no extra bytes), top one turned 90 deg
        src = bpy.data.objects['crate_mesh']
        e = bpy.data.objects.new('crate_tall', None); g.scene.collection.objects.link(e); e.parent = g.root; e.empty_display_size = .1
        a = linked_copy(g, src, 'crate_tall_mesh', e)
        b = linked_copy(g, src, 'crate_tall_top', e); b.location = (0, 0, 1.2); b.rotation_euler = (0, 0, PI / 2)
    V2 = [Vector((-.45, -1.0, .42)), Vector((.6, .9, .35))]
    run(g, bake_kw=dict(edge_r=.006, cav_d=.03, ao_d=.35, scale=.25), post=tall,
        groups=[('crates', ['crate', 'crate_tall'], [-.8, .8], V2), ('small', ['drum', 'drum_rust', 'sandbag', 'sandbag_b'], [-.95, -.3, .4, 1.1], V2),
                ('generator', ['generator'], None, V2)])


if __name__ == '__main__':
    build()
