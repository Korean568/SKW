import bpy
sc=bpy.context.scene
sc.render.engine='CYCLES'
for v in ['AgX','Filmic','Standard']:
    try: sc.view_settings.view_transform=v; print("VT ok", v)
    except Exception as e: print("VT fail", v, e)
try: sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; print("OIDN set")
except Exception as e: print("OIDN fail", e)
print("HAS_OIDN", bpy.app.build_options.__dir__() if False else [k for k in dir(bpy.app.build_options) if 'denoise' in k or 'oidn' in k.lower()])
print("OIDN flag", getattr(bpy.app.build_options,'openimagedenoise',None))
