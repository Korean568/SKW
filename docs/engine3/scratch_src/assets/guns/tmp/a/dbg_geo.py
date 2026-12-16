import sys, os, runpy
sys.path.insert(0, os.environ['SRC'])
import lib_hs, lib_pbr
orig = lib_hs.Gun.finish_geometry
def fg(self):
    for ob, node, bev, segs in self.objs:
        if len(ob.data.polygons) < 4:
            print('DBG', ob.name, node, len(ob.data.polygons), tuple(round(d, 4) for d in ob.dimensions), [round(v,4) for v in ob.location])
    raise SystemExit
lib_hs.Gun.finish_geometry = fg
runpy.run_path(os.path.join(os.environ['SRC'], os.environ['GUN'] + '.py'), run_name='__main__')
