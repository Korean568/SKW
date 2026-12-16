import bpy
print("OIDN", bpy.app.build_options.openimagedenoise if hasattr(bpy.app.build_options,'openimagedenoise') else '?')
print([n for n in dir(bpy.app.build_options) if not n.startswith('_')])
