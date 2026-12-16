import sys, os, runpy
sys.path.insert(0, os.environ['SRC'])
import lib_hs
from mathutils import Vector
def fg(self):
    rows = []
    for ob, node, bev, segs in self.objs:
        vs = [ob.matrix_world @ v.co for v in ob.data.vertices]
        if not vs: continue
        # blender (x, y, z) -> game (x, z, -y)
        xs = [v.x for v in vs]; ys = [v.z for v in vs]; zs = [-v.y for v in vs]
        rows.append((ob.name, min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)))
    for k, lab in ((1, 'xmin'), (2, 'xmax'), (3, 'ymin'), (4, 'ymax'), (5, 'zmin'), (6, 'zmax')):
        r = sorted(rows, key=lambda r: r[k], reverse=(k % 2 == 0))[:3]
        print('EXT', lab, [(n, round(v[k - 1 + 1] if False else v[k], 4)) for n, *_ in [r_ for r_ in r] for v in [r_ for r_ in r if r_[0] == n][:1]])
    raise SystemExit
lib_hs.Gun.finish_geometry = fg
runpy.run_path(os.path.join(os.environ['SRC'], os.environ['GUN'] + '.py'), run_name='__main__')
