import bpy
sc=bpy.context.scene
sc.render.engine='CYCLES'
print("DENOISERS", [e.identifier for e in sc.cycles.bl_rna.properties['denoiser'].enum_items])
print("BAKE TARGET", [e.identifier for e in sc.render.bake.bl_rna.properties['target'].enum_items])
print("VIEW", [e.identifier for e in sc.view_settings.bl_rna.properties['view_transform'].enum_items])
import io_scene_gltf2; print("GLTF", io_scene_gltf2.bl_info['version'])
op = bpy.ops.export_scene.gltf.get_rna_type()
print("EXPORT PROPS", [p.identifier for p in op.properties if 'color' in p.identifier or 'tang' in p.identifier or 'image' in p.identifier or 'webp' in p.identifier.lower()])
m=bpy.data.materials.new('x'); m.use_nodes=True
p=m.node_tree.nodes['Principled BSDF']; print("PRINC", [i.name for i in p.inputs])
n=m.node_tree.nodes.new('ShaderNodeMix'); print("MIX", [(i.name,i.type) for i in n.inputs], [(o.name,o.type) for o in n.outputs])
n=m.node_tree.nodes.new('ShaderNodeTexNoise'); print("NOISE", [i.name for i in n.inputs], n.bl_rna.properties.keys()[-6:])
n=m.node_tree.nodes.new('ShaderNodeTexVoronoi'); print("VOR", [i.name for i in n.inputs],[o.name for o in n.outputs])
n=m.node_tree.nodes.new('ShaderNodeMath'); print("MATHOPS", [e.identifier for e in n.bl_rna.properties['operation'].enum_items])
ng=bpy.data.node_groups.new('t','ShaderNodeTree'); print("IFACE", hasattr(ng,'interface'))
import bmesh; bm=bmesh.new(); print("BEVLAYER", hasattr(bm.edges.layers,'bevel_weight'))
