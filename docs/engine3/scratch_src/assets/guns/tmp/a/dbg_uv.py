import bpy, bmesh, sys, math
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
for ob in bpy.data.objects:
    if ob.type != 'MESH': continue
    me = ob.data; uv = me.uv_layers.active.data
    bad = 0; nanv = 0; badbox = [9,9,9,-9,-9,-9]
    for p in me.polygons:
        a = [uv[li].uv for li in p.loop_indices]
        area = abs((a[1].x-a[0].x)*(a[2].y-a[0].y)-(a[2].x-a[0].x)*(a[1].y-a[0].y))
        if area < 1e-10 or any(math.isnan(c) for v in a for c in v):
            bad += 1
            c = ob.matrix_world @ p.center
            for i in range(3): badbox[i] = min(badbox[i], c[i]); badbox[i+3] = max(badbox[i+3], c[i])
    for v in me.vertices:
        if any(math.isnan(c) for c in v.co): nanv += 1
    print('DBG', ob.name, len(me.polygons), 'zeroUV', bad, 'nanV', nanv, [round(x,3) for x in badbox])
