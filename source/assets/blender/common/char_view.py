# A5 review renders (char_view.js writes the posed static glbs + jobs.json): blender -b --factory-startup --python char_view.py -- jobs.json
# views: full = front / 3-4 / side / back full body · face = front + 3-4 + side head close-ups · q34 = one 3-4 full view (pose sheet)
import bpy, sys, json, math, os, time
from mathutils import Vector

J = json.load(open(sys.argv[sys.argv.index('--') + 1]))
SPP, SIZE = J.get('spp', 32), J.get('size', 512)


def log(*a):
    print('[view]', *a, flush=True)


def studio(sc):
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SPP
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = .03
    sc.cycles.use_denoising = False  # this Blender build has no OIDN
    sc.cycles.filter_width = 1.2
    sc.cycles.max_bounces = 6
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.06, .065, .075, 1); bg.inputs['Strength'].default_value = .5
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, -.002))
    fm = bpy.data.materials.new('floor'); fm.use_nodes = True
    p = fm.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (.09, .085, .08, 1); p.inputs['Roughness'].default_value = .8
    bpy.context.active_object.data.materials.append(fm)

    def area(name, loc, energy, size, color):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size; ld.color = color
        lo = bpy.data.objects.new(name, ld); sc.collection.objects.link(lo); lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 1.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    area('key', (-1.6, -2.2, 2.6), 140, 1.4, (1, .95, .88))  # soft daylight key, front-right of the character
    area('fill', (2.2, -1.6, 1.2), 35, 2.0, (.8, .88, 1))
    area('rim', (.6, 2.4, 2.4), 90, .8, (1, 1, 1))
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 1.5; sun.angle = .2
    so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(-35))


def fix_mats():
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        p = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not p:
            continue
        nm = m.name.lower()
        if 'skin' in nm:
            p.inputs['Subsurface Weight'].default_value = .3
            p.inputs['Subsurface Radius'].default_value = (1.0, .35, .2)
            p.inputs['Subsurface Scale'].default_value = .012
        if any(k in nm for k in ('hair', 'lash', 'brow')):
            m.blend_method = 'CLIP'


VIEWS = {  # name: (camera dir from target, target, ortho height or lens, distance)
    'front': ((0, -1, .02), (0, 0, .88), 50, 3.1), 'q34': ((-.7, -.72, .1), (0, 0, .88), 50, 3.1), 'side': ((-1, 0, .02), (0, 0, .88), 50, 3.1),
    'back': ((.15, 1, .05), (0, 0, .88), 50, 3.1),
    'face': ((0, -1, .02), (0, -.03, 1.62), 85, .85), 'face34': ((-.62, -.78, .06), (0, -.03, 1.62), 85, .85), 'faceside': ((-1, -.05, .02), (0, -.02, 1.62), 85, .85),
}
SETS = {'full': ['front', 'q34', 'side', 'back'], 'face': ['face', 'face34', 'faceside'], 'q34': ['q34'], 'all': ['front', 'q34', 'side', 'back', 'face', 'face34', 'faceside']}


def shoot(sc, cam, view, path):
    if view.startswith('c_'):  # c_<name>=dx,dy,dz,tx,ty,tz,lens,dist (engine frame: x left, y up, z forward)
        q = [float(v) for v in view.split('=')[1].split(',')]
        VIEWS[view] = ((q[0], -q[2], q[1]), (q[3], -q[5], q[4]), q[6], q[7])
        path = path.replace(view, view.split('=')[0])
    d, t, lens, dist = VIEWS[view]
    d = Vector(d).normalized(); t = Vector(t)
    cam.data.lens = lens
    cam.location = t + d * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    full = view in ('front', 'q34', 'side', 'back')
    sc.render.resolution_x, sc.render.resolution_y = (SIZE * 3 // 4, SIZE) if full else (SIZE, SIZE)
    sc.render.filepath = path
    t0 = time.time(); bpy.ops.render.render(write_still=True); log(path, round(time.time() - t0, 1), 's')


for job in J['jobs']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    studio(sc)
    bpy.ops.import_scene.gltf(filepath=job['glb'])
    fix_mats()
    for o in sc.objects:
        if o.type == 'MESH' and o.data.polygons:
            o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    cd.clip_start = .02
    for v in SETS.get(job['views'], job['views'].split('+')):
        shoot(sc, cam, v, '%s_%s.png' % (job['prefix'], v))
