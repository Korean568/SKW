import bpy, sys
print("BUILD", bpy.app.version_string, bpy.app.build_options.openimagedenoise if hasattr(bpy.app.build_options,'openimagedenoise') else '?')
try:
    import PIL; print("PIL", PIL.__version__)
except Exception as e: print("noPIL", e)
import numpy; print("np", numpy.__version__)
print(sys.path)
