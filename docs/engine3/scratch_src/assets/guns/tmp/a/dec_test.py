import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='pistol_raw.glb')
ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
def tris(): return sum(len(p.vertices)-2 for o in bpy.context.scene.objects if o.type=='MESH' for p in o.data.polygons)
print('before', tris(), [ (o.name, len(o.data.polygons)) for o in ms])
act=ms[0]
with bpy.context.temp_override(active_object=act, object=act, selected_objects=ms, selected_editable_objects=ms): bpy.ops.object.join()
o=act
for r in (.17,):
    m=o.modifiers.new('d','DECIMATE'); m.ratio=r; m.use_collapse_triangulate=True
    print('delimit', getattr(m,'delimit',None), 'use_symmetry', m.use_symmetry)
    with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier='d')
    print('after', r, tris())
import bmesh
bm=bmesh.new(); bm.from_mesh(o.data)
print('nonmanifold edges', sum(1 for e in bm.edges if not e.is_manifold), 'boundary', sum(1 for e in bm.edges if e.is_boundary), 'verts', len(bm.verts))
