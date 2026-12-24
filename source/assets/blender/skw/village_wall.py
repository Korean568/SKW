# village_wall.py — SKW story 2 village walls (mod_village.js): the execution wall (WALL, 6.4 m) tiled with 1.6 m block-wall modules, and
# the field-stone / mud wall round the back of the village (SW ring, 2.1 m modules).  Geometry only: no bake, no UVs, no images.
# One glTF material 'village_wall'; COLOR_0 per corner = R damp / grime (0..1), G surface kind / 15, B per-piece random (stones),
# A depth of a break below the original face (0 .. 1 = 5 cm; the shader darkens deep chip floors and keeps the rims light).
#   kinds: 0 cement render (lime-washed)  1 cement block (where the render fell off, fresh break)  2 coping / cap concrete  3 footing concrete
#          4 field stone  5 mud mortar  15 render freshly spalled off (the light rim round a chip or a bullet hole)
# E6 (2026-12-24): chips = a wide shallow spall through the render (jagged, crumbs round the rim) + a deeper pocket into the block;
#   bullet holes = a small spalled crater + a narrow deep core; a few crumbled bites on the coping edges.
# games: skw
# budget: 9000 0.07
# maps: 512
# Nodes (EMPTY at the module origin + '<node>_mesh'); engine frame: +X along the wall, +Y up, +Z = the face toward the plaza (code: the
# execution wall's local +Z faces -X world).  Origin = wall centre line at the code's ground point (gy()).
#   wall_a, wall_b  1.6 m module, x -.8..+.8: pier x -.8..-.5 (y to 2.74 with its cap), block panel x -.5..+.8 rendered both sides (z +-.19),
#                   y up to 2.58 with the coping; footing y -.3..+.1, z +-.27.  Chips in the render show the blocks (more on +Z, the
#                   bullet side); b: the top course and coping broken away over ~.5 m.  The code lays a, b, a (turned 180 deg), b (turned)
#                   from -2.4 to +2.4, so the piers stand at both ends and every 1.6 m (the +x panel ends meet at the centre).
#   stone_a         2.1 m module of the back wall (code RECT 1.05 x .3, .75 high): mud core, battered, field stones bedded in both faces,
#                   cap stones on top (the outer face, local +Z, is plain mud render).
import os, sys, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh
from mathutils import Vector, noise

KIND = {'render': 0, 'block': 1, 'cope': 2, 'foot': 3, 'stone': 4, 'mud': 5, 'rbreak': 15}
KN = 15.0
L = lambda a, b, t: a + (b - a) * t


def box(g, x0, y0, z0, x1, y1, z1, mat, node):
    ob = g.box('b', ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), mat, node=node, bevel=0.0, segs=1)
    ob.data.polygons.foreach_set('use_smooth', [False] * len(ob.data.polygons))
    return ob


def _h(p):
    x = math.sin(p.x * 12.9898 + p.y * 78.233 + p.z * 37.719) * 43758.5453
    return x - math.floor(x)


def lump(g, c, r, seed, node, mat, sub=1, amp=.3, jag=0.0, flat=None):
    """noisy icosphere (jag: voronoi steps -> chunky broken outline); flat=f(x, y) -> (z face, sign): the stone face is dressed flat at
    the wall face (a little proud), the rest stays bedded in the mortar"""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    off = Vector((seed * 3.17, seed * 1.93, seed * 2.71))
    for v in bm.verts:
        d = v.co.normalized()
        k = 1 + amp * noise.noise(d * 1.7 + off)
        if jag:
            dist, pts = noise.voronoi(d * 3.0 + off, distance_metric='DISTANCE', exponent=2.5)
            k += jag * (_h(pts[0]) - .5)
        e = Vector((d.x * k, d.z * k, -d.y * k))          # engine-frame unit direction
        q = [c[0] + e.x * r[0], c[1] + e.y * r[1], c[2] + e.z * r[2]]
        if flat:
            zf, sg = flat(q[0], q[1])
            lim = zf + sg * (.012 + .012 * noise.noise(Vector(q) * 9 + off))
            if (q[2] - lim) * sg > 0: q[2] = lim
        v.co = K.g2b(tuple(q))
    return g._mk('l', bm, mat, node, 0.0, 1, smooth=True, angle=50)


def cut(g, target, cutters):
    for c in cutters:
        m = target.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = c; m.material_mode = 'TRANSFER'
        with bpy.context.temp_override(object=target, active_object=target):
            bpy.ops.object.modifier_apply(modifier='b')
        g.drop(c)
    return target


# ──────────────────────────────────────────── block wall module ────────────────────────────────────────────
def wall(g, node, var):
    rng = random.Random(17 + var * 5)
    ZR = .19
    box(g, -.8, -.3, -.27, .8, .1, .27, 'foot', node)
    pier = box(g, -.8, -.05, -.25, -.5, 2.66, .25, 'render', node)
    cap = box(g, -.83, 2.66, -.28, -.47, 2.72, .28, 'cope', node)
    panel = box(g, -.5, .08, -ZR, .8, 2.5, ZR, 'render', node)
    cope = box(g, -.51, 2.5, -.225, .8, 2.58, .225, 'cope', node)
    # render chips: shallow broken-outline pockets (fracture faces = block); clusters at chest height on +Z (bullets), a few low / high
    holes = []
    spots = ([(.05, 1.35, 1, .2, .16), (.45, 1.05, 1, .14, .2), (-.25, .55, 1, .2, .12), (.6, 2.15, 1, .16, .12), (.25, 1.75, -1, .22, .16), (-.2, 1.2, -1, .12, .1)] if var == 0 else
             [(.35, 1.4, 1, .24, .18), (-.15, 1.0, 1, .13, .15), (.55, .45, 1, .18, .12), (-.3, 1.9, 1, .12, .1), (.4, .9, -1, .2, .2), (0.0, 2.0, -1, .15, .12)])
    for k, (x, y, s, rx, ry) in enumerate(spots):      # spall through the render (wide, shallow, jagged) -> deeper pocket into the block -> crumbs on the rim
        sd = 300 + k + var * 20
        holes.append(lump(g, (x, y, s * ZR), (rx * 1.15, ry * 1.15, .02), sd, node, 'rbreak', sub=2 if s > 0 else 1, amp=.3, jag=.75))
        holes.append(lump(g, (x + rng.uniform(-.2, .2) * rx, y + rng.uniform(-.2, .2) * ry, s * ZR), (rx * .62, ry * .62, .06 + .02 * rng.random()), sd + 50, node, 'block',
                          sub=2 if (s > 0 and rx > .15) else 1, amp=.32, jag=.6))
        for j in range(2 if s > 0 else 1):
            a = rng.uniform(0, 2 * math.pi); f = rng.uniform(1.0, 1.25)
            holes.append(lump(g, (x + math.cos(a) * rx * f, y + math.sin(a) * ry * f, s * ZR), (rng.uniform(.018, .035), rng.uniform(.015, .03), .012), sd + 70 + j, node,
                              'rbreak', sub=1, amp=.35, jag=.6))
    for j in range(7):                                  # bullet holes: small spalled crater + narrow deep core (most on the +Z bullet side, chest height)
        s = 1 if j < 5 else -1
        x, y = rng.uniform(-.42, .72), rng.uniform(.75, 1.95)
        r = rng.uniform(.03, .05)
        holes.append(lump(g, (x, y, s * ZR), (r, r * rng.uniform(.8, 1.1), .011), 380 + j + var * 20, node, 'rbreak', sub=1, amp=.3, jag=.7))
        holes.append(lump(g, (x, y, s * ZR), (.012, .012, .05), 390 + j + var * 20, node, 'block', sub=1, amp=.2))
    if var == 1:      # broken top: the last course + coping knocked off over ~.5 m (jagged stepped edge)
        holes.append(lump(g, (.15, 2.62, 0), (.32, .2, .4), 360, node, 'block', sub=2, amp=.2, jag=.6))
    cut(g, panel, holes)
    if var == 1:
        cut(g, cope, [lump(g, (.15, 2.62, 0), (.33, .2, .4), 360, node, 'block', sub=2, amp=.2, jag=.6)])
    cut(g, pier, [lump(g, (-.5, 1.25 + .5 * var, .25), (.07, .14, .07), 330 + var, node, 'block', sub=1, amp=.3, jag=.4)])
    cut(g, cope, [lump(g, (-.1 + .5 * var, 2.58, -.225), (.12, .05, .05), 340 + var, node, 'cope', sub=1, amp=.3, jag=.4),
                  lump(g, (.55 - .9 * var, 2.5, .225), (.09, .04, .045), 344 + var, node, 'cope', sub=1, amp=.35, jag=.5),
                  lump(g, (-.35 + .7 * var, 2.58, .225), (.06, .035, .035), 346 + var, node, 'cope', sub=1, amp=.35, jag=.5)])
    return panel


# ──────────────────────────────────────────── stone + mud wall module ────────────────────────────────────────────
def stones(g, node='stone_a'):
    rng = random.Random(51)
    # mud core: battered (top narrower), slightly humped top
    V, F = [], []
    for x in (-1.06, 1.06):
        for (y, z) in ((-.1, -.29), (-.1, .29), (.62, .2), (.62, -.2)):
            V.append((x, y, z))
    F = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    ob = g.mesh('core', V, F, 'mud', node=node)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    # face stones bedded in the mud, faces dressed flush (a little proud): 3 courses on the village side (-Z; the back is plain mud),
    # cap stones on top
    zf = lambda y: .29 - (y + .1) * .13
    k = 0
    for s, rows, keep in ((-1, ((.09, .25), (.38, .22)), .97),):
        for ci, (yc, h) in enumerate(rows):
            x = -1.06 + rng.uniform(0, .12) * (ci % 2)
            while x < 1.0:
                w = rng.uniform(.26, .42)
                if rng.random() < keep:
                    xc = min(x + w * .5, 1.04 - w * .45)
                    lump(g, (xc, yc + rng.uniform(-.015, .015), s * (zf(yc) - .025)), (w * .68, h * .72, .09), 400 + k, node, 'stone', sub=1, amp=.22,
                         flat=lambda qx, qy, s=s: (s * zf(qy), s))
                    k += 1
                x += w + rng.uniform(-.01, .015)
    x = -1.0
    while x < .95:
        w = rng.uniform(.26, .36)
        lump(g, (min(x + w * .5, .95), .63, rng.uniform(-.03, .03)), (w * .52, .07, .2), 500 + k, node, 'stone', sub=1, amp=.25)
        k += 1; x += w + .01


# ──────────────────────────────────────────── kinds -> COLOR_0 ────────────────────────────────────────────
def damp(node, p, k):
    x, y, z = p
    if node == 'stone_a': return max(0.0, min(1.0, .55 - y * .7 + .25 * noise.noise(Vector((x * 2, y * 3, z * 2)))))
    d = 1 - min(1.0, max(0.0, (y - .05) / .55)) + .25 * noise.noise(Vector((x * 3.1, y * 2.2, z)))
    return max(0.0, min(1.0, d))


BOXES = [((-.5, .08, -.19), (.8, 2.5, .19)), ((-.8, -.05, -.25), (-.5, 2.66, .25)), ((-.51, 2.5, -.225), (.8, 2.58, .225))]


def cavity(node, p, kk):
    """depth of a break face below the original module surface (inside distance to the nearest face of the box it was cut from), 0..1 = 0..5 cm"""
    if node == 'stone_a' or kk not in (1, 15): return 0.0
    d = 0.0
    for lo, hi in BOXES:
        e = min(min(p[i] - lo[i], hi[i] - p[i]) for i in range(3))
        d = max(d, e)
    return max(0.0, min(1.0, d / .05))


def encode(g):
    one = bpy.data.materials.new('village_wall'); one.use_nodes = True; one.use_backface_culling = True
    for node, ob in g.nodes.items():
        me = ob.data
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        names = [m.name.split('.')[0] if m else 'render' for m in me.materials]
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        pid = me.attributes.get('pid')
        for p in me.polygons:
            nm = names[p.material_index] if p.material_index < len(names) else 'render'
            kk = KIND.get(nm, 0)
            pv = pid.data[p.index].value if pid else 0.0
            for li in p.loop_indices:
                co = K.b2g(me.vertices[me.loops[li].vertex_index].co)
                ca.data[li].color = (damp(node, co, kk), kk / KN, pv, cavity(node, co, kk))
        me.color_attributes.active_color = ca
        try: me.color_attributes.render_color_index = me.color_attributes.find('Col')
        except Exception: pass
        if pid: me.attributes.remove(pid)
        me.materials.clear(); me.materials.append(one)


def build():
    g = K.Kit('village_wall')
    for nm, c in (('render', (.62, .6, .55)), ('block', (.45, .44, .41)), ('cope', (.5, .49, .46)), ('foot', (.4, .39, .37)), ('stone', (.42, .4, .37)), ('mud', (.36, .29, .21)),
                  ('rbreak', (.66, .64, .6))):
        m = g.mat(nm); m.diffuse_color = (*c, 1)
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs: bs.inputs['Base Color'].default_value = (*c, 1)
    wall(g, 'wall_a', 0); wall(g, 'wall_b', 1); stones(g)
    rng = random.Random(9)
    for ob, *_ in g.objs:
        a = ob.data.attributes.new('pid', 'FLOAT', 'FACE'); v = .1 + .8 * rng.random() if ob.name.startswith('l') else 0.0
        for d in a.data: d.value = v
    g.finish(angle=40)
    for n, ob in g.nodes.items(): K.log('node', n, len(ob.data.polygons))
    return g


def preview(g, out):
    sc = g.scene; K._cycles(sc); sc.cycles.samples = 16
    sc.render.resolution_x, sc.render.resolution_y = 1400, 700
    for n, loc in (('wall_a', (-.8, 0, 0)), ('wall_b', (.8, 0, 0)), ('stone_a', (0, -3, 0))):
        g.nodes[n].parent.location = loc
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .6, 1)
    wd.node_tree.nodes['Background'].inputs[1].default_value = .6
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = 4; lo = bpy.data.objects.new('sun', ld); sc.collection.objects.link(lo)
    lo.rotation_euler = (math.radians(55), 0, math.radians(-160))
    cd = bpy.data.cameras.new('c'); cd.lens = 30; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
    for k, (loc, tgt) in enumerate((((1.5, -4.5, 1.8), (0, 0, 1.3)), ((-2, 4, 2.5), (0, 0, 1.4)), ((1.8, -1.1, 1.0), (0, -3, .3)))):
        cam.location = loc; cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, 'vw_%d.png' % k); bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    g = build()
    if os.environ.get('VW_PREVIEW'):
        preview(g, os.environ['VW_PREVIEW'])
    else:
        encode(g)
        K.run(g, bake_kw=False)
