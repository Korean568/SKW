# village_house.py — SKW story 2 North Korean co-op farm cottage (mod_village.js build(): 9 houses + the committee office at s 1.3): 1k maps.
# games: skw
# budget: 40000 1.0
# maps: 1k
# House frame = the code's house space (hw()): origin = house centre on the ground (h.c, terr y), +Z = front (door wall z = HD 2.6),
# +X = the code's local x; walls .26 thick centred on x = +-HW 4.2 / z = +-HD 2.6, wall top WH 2.62, floor FY .32, hipped roof eaves
# x +-4.95 / z +-3.35, ridge x +-1.6 at y ~3.66 (code RX RZ ry()).  Openings, partitions and furniture at the code's HB / SPOT positions.
# Nodes (EMPTY + '<node>_mesh'):
#   walls     shared shell: stone plinth, step stone, lime-washed walls with timber posts/beams, paper lattice windows, door frame +
#             threshold, interior linings, partitions, floor (oiled-paper 장판), ceiling + beams, roof soffit + rafters, chimney, woodpile
#   roof_a    variant A roof covering: grey cement pan tiles, ridge + 4 hip caps, eave fascia (moss/lichen, soot)          (pivot 0)
#   roof_b    variant B roof covering: rusted corrugated iron sheets, ridge cap, stones weighting the sheets              (pivot 0)
#   interior  furniture + props (wardrobe 장롱 + bedding, portrait frames, low table, hearth 부뚜막 + iron pot, water jar, sacks,
#             storage jars, chest + radio, folded bedding, coat + hat on the rail, calendar, cushions, shoes)          (pivot 0)
#   door      plank door leaf; EMPTY at the hinge (.15, FY, HD) = code ins(hw(h,[.15,FY,HD])); leaf +X .9 wide, 1.83 tall; rotate about +Y
#   jar       onggi soy-sauce jar for the 장독대 (code lathe: r ~.36, h .78 + lid), origin = foot centre
# Variant A = walls + roof_a (+ interior + door), variant B = walls + roof_b.  Empties: pt_chimney (smoke), pt_door (= door hinge).
# The second half of this file holds the A4 shared helpers (recipe extension, grids) imported by airliner_cabin.py / palace_set.py.
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'tkw'))
sys.path.insert(0, os.path.join(HERE, '..', 'lib'))
import base_props as A
from base_props import K, bpy, bmesh, Vector, PI, bx

# ──────────────────────────────────────────── A4 shared helpers ────────────────────────────────────────────
_LR = A.layered_recipe


def recipe(mat, R, mask_img, uvname='UVMap', scale=1.0):
    """A2 layered recipe + A4 families (key 'x4'): tiles · tin · stones · lime · jangpan · marble · gilt · fabric · leather · paper"""
    nb, s = _LR(mat, R, mask_img, uvname, scale)
    x4 = R.get('x4')
    if not x4: return nb, s
    col, rough, height, metal = s['col'], s['rough'], s['height'], s['metal']
    hm = .0004 / max(scale, 1e-3)                                    # metres per height unit (bump distance)
    co = nb.coord()
    xyz = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(co, xyz.inputs[0])
    PX, PY, PZ = xyz.outputs['X'], xyz.outputs['Y'], xyz.outputs['Z']
    c = R['c']
    def F(v): return nb.math('FRACT', v)
    def FL(v): return nb.math('FLOOR', v)
    def hsh(a, b, s_=1.0):                                           # per-cell pseudo random 0..1 from two cell indices
        v = nb.new('ShaderNodeCombineXYZ'); nb.put(v.inputs[0], nb.mul(a, 1.731)); nb.put(v.inputs[1], nb.mul(b, 2.417)); v.inputs[2].default_value = s_
        return nb.voronoi(v.outputs[0], 1.0, 'F1', 1.0, out='Color')
    def attr(name):
        a = nb.new('ShaderNodeAttribute'); a.attribute_name = name
        sx = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(a.outputs['Vector'], sx.inputs[0])
        return sx.outputs['X'], sx.outputs['Y']
    if x4 == 'tiles':                                                 # cement pan tiles: courses along d (from the eave), rolls along t
        d, t = attr('tile')
        P, W = R.get('course', .3), R.get('pitch', .3)
        fd = F(nb.math('DIVIDE', d, P)); ft = F(nb.math('DIVIDE', t, W))
        roll = nb.smooth(nb.math('ABSOLUTE', nb.sub(ft, .5)), .5, .18)          # rounded roll in the middle of each tile width
        step = nb.mul(nb.sub(1.0, fd), .012 / hm)                     # each course overlaps the next one up: 12 mm step
        height = nb.add(height, nb.add(step, nb.mul(roll, .03 / hm)))
        cell = nb.sep(hsh(FL(nb.math('DIVIDE', d, P)), FL(nb.math('DIVIDE', t, W))))[0]
        col = nb.mixc(nb.mul(cell, .5), col, nb.rgb((c[0] * .72, c[1] * .74, c[2] * .76)))
        lap = nb.smooth(fd, .1, .0)                                   # dirt line in each course lap
        col = nb.mixc(nb.mul(lap, .55), col, nb.rgb((.03, .03, .026)))
        lich = nb.mul(nb.smooth(nb.noise(co, 3.0, 5, .65), .58, .7), nb.smooth(nb.noise(co, 25, 3, .6), .35, .6))
        col = nb.mixc(nb.mul(lich, .8), col, nb.rgb((.17, .16, .07)))
        moss = nb.mul(nb.smooth(nb.noise(co, 1.2, 4, .6), .55, .7), nb.add(nb.mul(lap, .6), nb.mul(nb.smooth(d, .9, .1), .6)))
        col = nb.mixc(nb.mul(moss, .85), col, nb.rgb((.035, .05, .018)))
        rough = nb.mixf(moss, rough, .97)
    elif x4 == 'tin':                                                 # corrugated iron: ribs along the slope, sheets .8 x 1.8, rust
        d, t = attr('tile')
        rib = nb.math('SINE', nb.mul(t, 2 * PI / .076))
        height = nb.add(height, nb.mul(rib, .009 / hm))
        sh = nb.sep(hsh(FL(nb.math('DIVIDE', t, .8)), FL(nb.math('DIVIDE', d, 1.8))))
        rk = nb.smooth(sh[0], .2, .9)                                 # how rusty this sheet is
        ft = F(nb.math('DIVIDE', t, .8)); fd = F(nb.math('DIVIDE', d, 1.8))
        lap = nb.mx(nb.smooth(ft, .03, .0), nb.smooth(fd, .025, .0))
        height = nb.add(height, nb.mul(lap, .004 / hm))
        sv = nb.new('ShaderNodeCombineXYZ'); nb.put(sv.inputs[0], nb.mul(t, 9.0)); nb.put(sv.inputs[1], nb.mul(d, .9))
        streak = nb.noise(sv.outputs[0], 1.0, 4, .6)
        rust = nb.mx(nb.smooth(nb.add(nb.mul(streak, .6), nb.mul(rk, .55)), .45, .7), nb.mul(lap, .8))
        rc = nb.mixc(nb.smooth(nb.noise(co, 4, 3, .5), .3, .7), nb.rgb((.13, .045, .015)), nb.rgb((.22, .085, .03)))
        col = nb.mixc(rust, col, rc)
        col = nb.mixc(nb.mul(nb.smooth(rib, .6, 1.0), .25), col, nb.rgb((c[0] * 1.3, c[1] * 1.3, c[2] * 1.3)))
        rough = nb.mixf(rust, rough, .9)
        metal = nb.mixf(rust, R.get('m', .6), 0.0)
    elif x4 == 'stones':                                              # rubble stone in lime mortar (object metres)
        sc = R.get('ss', 3.2)
        cs = nb.coord((sc, sc, sc * 1.6))
        ed = nb.voronoi(cs, 1.0, 'DISTANCE_TO_EDGE')
        vc = nb.voronoi(cs, 1.0, 'F1', 1.0, out='Color')
        mor = nb.smooth(ed, .07, .015)
        bulge = nb.smooth(ed, .0, .3)
        height = nb.add(height, nb.mul(bulge, .02 / hm))
        sv = nb.sep(vc)
        stc = nb.mixc(sv[0], nb.rgb((c[0] * .7, c[1] * .7, c[2] * .68)), nb.rgb((c[0] * 1.25, c[1] * 1.2, c[2] * 1.1)))
        stc = nb.mixc(nb.smooth(sv[1], .7, .9), stc, nb.rgb((c[0] * 1.1, c[1] * .9, c[2] * .7)))
        col = nb.mixc(nb.sub(1.0, mor), nb.rgb(R.get('mc', (.36, .34, .3))), nb.mixc(.5, col, stc))
        rough = nb.mixf(mor, rough, .95)
    elif x4 == 'lime':                                                # lime wash over mud plaster: flaked patches, wash drips
        fl = nb.mul(nb.smooth(nb.noise(co, 1.4, 6, .7), .64, .69), R.get('flake', 1.0))
        fl = nb.mx(fl, nb.mul(nb.smooth(PZ, .75, .35), nb.smooth(nb.noise(co, 3.0, 5, .7), .5, .56)))   # worn low on the wall
        mud = nb.mixc(nb.smooth(nb.noise(co, 6, 4, .6), .3, .7), nb.rgb((.17, .12, .075)), nb.rgb((.25, .19, .12)))
        col = nb.mixc(fl, col, mud)
        height = nb.sub(height, nb.mul(fl, .003 / hm))
        rough = nb.mixf(fl, rough, .95)
        sv = nb.new('ShaderNodeCombineXYZ'); nb.put(sv.inputs[0], nb.mul(PX, 14.0)); nb.put(sv.inputs[1], nb.mul(PY, 14.0)); nb.put(sv.inputs[2], nb.mul(PZ, .6))
        dr = nb.mul(nb.smooth(nb.noise(sv.outputs[0], 1.0, 3, .5), .62, .7), .35)
        col = nb.mixc(dr, col, nb.rgb((c[0] * 1.08, c[1] * 1.08, c[2] * 1.06)))
    elif x4 == 'jangpan':                                             # oiled paper floor: .9 m sheets, honey colour, worn paths
        g_ = R.get('grid', .9)
        gx = nb.math('ABSOLUTE', nb.sub(F(nb.math('DIVIDE', PX, g_)), .5)); gy = nb.math('ABSOLUTE', nb.sub(F(nb.math('DIVIDE', PY, g_)), .5))
        seam = nb.mx(nb.smooth(gx, .494, .4995), nb.smooth(gy, .494, .4995))
        col = nb.mixc(nb.mul(seam, .6), col, nb.rgb((c[0] * .5, c[1] * .42, c[2] * .3)))
        height = nb.sub(height, nb.mul(seam, .0008 / hm))
        cell = nb.sep(hsh(FL(nb.math('DIVIDE', PX, g_)), FL(nb.math('DIVIDE', PY, g_))))[0]
        col = nb.mixc(nb.mul(cell, .35), col, nb.rgb((c[0] * .8, c[1] * .72, c[2] * .55)))
        burn = nb.mul(nb.smooth(nb.noise(co, .8, 3, .5), .55, .75), .6)       # darker scorched band over the flue (ondol)
        col = nb.mixc(burn, col, nb.rgb((c[0] * .55, c[1] * .4, c[2] * .25)))
    elif x4 == 'marble':                                              # veined marble, polished
        vn = nb.noise(nb.coord((1.0, 1.0, 1.0)), R.get('vs', 1.6), 6, .62, dist=R.get('vd', 2.2))
        vein = nb.smooth(nb.math('ABSOLUTE', nb.sub(vn, .5)), .025, .004)
        vn2 = nb.noise(co, R.get('vs', 1.6) * 3.1, 5, .6, dist=3.0)
        vein2 = nb.mul(nb.smooth(nb.math('ABSOLUTE', nb.sub(vn2, .5)), .012, .002), .6)
        vc = R.get('vc', (c[0] * .35, c[1] * .33, c[2] * .32))
        col = nb.mixc(nb.mx(vein, vein2), col, nb.rgb(vc))
        cl_ = nb.mul(nb.smooth(nb.noise(co, .7, 3, .5), .4, .7), .3)
        col = nb.mixc(cl_, col, nb.rgb(R.get('cloud', (c[0] * 1.05, c[1] * 1.0, c[2] * .92))))
        rough = nb.add(rough, nb.mul(vein, .1))
    elif x4 == 'gilt':                                                # gold leaf over red bole: bole shows in rubbed high spots
        rub = nb.mul(nb.mul(nb.smooth(nb.noise(co, 140, 4, .6), .66, .72), .35), R.get('rub', 1.0))
        col = nb.mixc(rub, col, nb.rgb((.2, .06, .03)))
        metal = nb.mixf(rub, metal, .0)
        rough = nb.mixf(rub, rough, .6)
    elif x4 == 'fabric':                                              # woven upholstery: twill + optional pattern stripes/dots
        k = 2 * PI / R.get('wp', .0016)
        w1 = nb.math('SINE', nb.mul(nb.add(PX, PZ), k)); w2 = nb.math('SINE', nb.mul(nb.sub(PY, PZ), k * .9))
        height = nb.add(height, nb.mul(nb.mul(w1, w2), .00025 / hm))
        if R.get('pat'):
            pc, ps = R['pat']
            pv = nb.voronoi(nb.coord((1.0, 1.0, 1.0)), ps, 'F1')
            col = nb.mixc(nb.mul(nb.smooth(pv, .12, .06), .8), col, nb.rgb(pc))
        pil = nb.smooth(nb.noise(co, 300, 2, .5), .6, .8)
        col = nb.mixc(nb.mul(pil, .25), col, nb.rgb((c[0] * 1.35, c[1] * 1.35, c[2] * 1.35)))
    elif x4 == 'leather':
        gr = nb.voronoi(co, R.get('gs', 220), 'DISTANCE_TO_EDGE')
        height = nb.add(height, nb.mul(nb.smooth(gr, .0, .15), .0003 / hm))
        cr = nb.mul(nb.smooth(nb.noise(co, 30, 5, .7), .62, .7), .5)
        col = nb.mixc(cr, col, nb.rgb((c[0] * 1.7 + .02, c[1] * 1.6 + .015, c[2] * 1.5 + .01)))
        rough = nb.mixf(cr, rough, .75)
    elif x4 == 'paper':                                               # 창호지 paper: fibres + water stains + mended patches
        fb = nb.noise(nb.coord((1.0, 1.0, .3)), 90, 4, .7)
        col = nb.mixc(nb.mul(fb, .25), col, nb.rgb((c[0] * .82, c[1] * .8, c[2] * .7)))
        stn = nb.mul(nb.smooth(nb.noise(co, 4.0, 4, .6), .6, .66), .7)
        col = nb.mixc(stn, col, nb.rgb((c[0] * .7, c[1] * .6, c[2] * .4)))
    s.update(col=col, rough=rough, height=height, metal=metal)
    return nb, s


A.layered_recipe = recipe                       # A.install() reads the module global at call time


def surf(g, name, f, nu, nv, mat, node='body', hint=(0, 1, 0), bevel=0.0, segs=1, smooth=True, attr=None):
    """parametric grid f(u, v) -> engine point (u, v in [0, 1]); degenerate rows collapse; faces oriented towards `hint`
    (a vector, or a callable p -> vector for closed-ish shapes); attr(p) -> (a, b) stored as point attribute 'tile'"""
    bm = bmesh.new()
    V = [[bm.verts.new(K.g2b(f(i / nu, j / nv))) for i in range(nu + 1)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            q = [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]]
            try: bm.faces.new(q)
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
    bm.normal_update()
    for fc in bm.faces:
        h = hint(K.b2g(fc.calc_center_median())) if callable(hint) else hint
        if fc.normal.dot(K.g2b(h)) < 0: fc.normal_flip()
    bm.normal_update()
    return _ob(g, name, bm, mat, node, bevel, segs, smooth, attr)


def _ob(g, name, bm, mat, node, bevel, segs, smooth, attr=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); g.scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = smooth
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(35)
    ob.data.materials.append(g.mat(mat))
    if attr:
        at = me.attributes.new('tile', 'FLOAT_VECTOR', 'POINT')
        for v in me.vertices:
            a, b = attr(K.b2g(v.co)); at.data[v.index].vector = (a, b, 0.0)
    g.objs.append([ob, node, bevel, segs])
    return ob


def strip_attrs(g):
    """drop the helper 'tile' attributes before the glTF export (no COLOR_0 / custom attributes in the glb)"""
    for o in g.scene.objects:
        if o.type == 'MESH' and 'tile' in o.data.attributes: o.data.attributes.remove(o.data.attributes['tile'])


def rbox(g, name, x0, y0, z0, x1, y1, z1, mat, node='body', bevel=.004, segs=2, wob=0.0, seed=0.0):
    """axis box with optional hand-made wobble (subdivided so plaster / timber is not CG-straight)"""
    if not wob: return bx(g, name, x0, y0, z0, x1, y1, z1, mat, node=node, bevel=bevel, segs=segs)
    ob = bx(g, name, x0, y0, z0, x1, y1, z1, mat, node=node, bevel=0, segs=1)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    L = max(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .5], cuts=max(1, min(4, int(L / 1.3))), use_grid_fill=True)
    bm.normal_update()
    for v in bm.verts:
        p = K.b2g(v.co)
        d = (math.sin(p[0] * 2.3 + p[1] * 1.7 + seed) + math.sin(p[2] * 1.9 - p[1] * 2.9 + seed * 2)) * wob * .5
        n = v.normal
        v.co += n * d
    bm.to_mesh(ob.data); bm.free(); ob.data.update()
    for o in g.objs:
        if o[0] is ob: o[2] = bevel; o[3] = segs
    return ob


def cap_mat(g, ob, mat, axis):
    """second material on the end caps of a cylinder (faces whose normal is along the cylinder axis)"""
    ob.data.materials.append(g.mat(mat))
    a = K.g2b(axis).normalized()
    ob.data.update()
    me = ob.data
    v0 = me.vertices
    for p in me.polygons:
        if abs(p.normal.dot(a)) > .8: p.material_index = 1
    return ob


def hide(names):
    """closeup pre-hook: hide the meshes of the given nodes (returns undo)"""
    def pre():
        hid = []
        for nm in names:
            e = bpy.data.objects.get(nm)
            if e is None: continue
            for o in [e] + list(e.children_recursive):
                if o.type == 'MESH': o.hide_render = True; hid.append(o)
        def undo():
            for o in hid: o.hide_render = False
        return undo
    return pre


def both(*pres):
    def pre():
        us = [p() for p in pres]
        def undo():
            for u in us: u()
        return undo
    return pre


def cylz(g, name, a, b, r, mat, node='body', segs=8, bevel=0.0, r1=None):
    return g.cyl(name, a, b, r, mat, segs=segs, node=node, bevel=bevel, bsegs=1, r1=r1)


# ──────────────────────────────────────────── the house ────────────────────────────────────────────
HW, HD, WH, FY, TH = 4.2, 2.6, 2.62, .32, .26
RX, RZ, YE, RH = 4.95, 3.35, 2.6, 1.08           # eave half extents, eave height, rise to the ridge (code ry: 2.42 + 1.33 at the ridge)


def roof_y(x, z, under=0.0):
    """hipped roof height at plan (x, z): equal pitch on all 4 faces, slight concave sag, upturned eave corners"""
    mz, mx = RZ - abs(z), RX - abs(x)
    m = max(0.0, min(mz, mx))
    v = m / RZ
    y = YE + RH * (v ** 1.22)
    e = abs(mx - mz)                               # distance along the eave from the hip line
    y += .15 * math.exp(-e / 1.1) * (1 - v) ** 2
    return y - under


def roof_patches(g, node, mat, under=0.0, hint=1, nu=26, nv=10, attr=True, eps=0.0):
    """4 hip-roof faces (front/back trapezoids, end triangles); attr 'tile' = (distance from the eave, along-eave coordinate)"""
    obs = []
    for s in (1, -1):
        def fz(u, v, s=s):
            z = s * RZ * (1 - v); x = (2 * u - 1) * (RX - RZ * v)
            return (x, roof_y(x, z, under) + eps, z)
        obs.append(surf(g, 'rf', fz, nu, nv, mat, node, hint=(0, hint, 0), attr=(lambda p: (RZ - abs(p[2]), p[0])) if attr else None))
        def fx(u, v, s=s):
            x = s * (RX - RZ * v); z = (2 * u - 1) * RZ * (1 - v)
            return (x, roof_y(x, z, under) + eps, z)
        obs.append(surf(g, 'rf', fx, max(8, nu // 2), nv, mat, node, hint=(0, hint, 0), attr=(lambda p: (RX - abs(p[0]), p[2])) if attr else None))
    return obs


def eave_band(g, node, mat, y0, y1, n=96):
    """vertical fascia band around the eave perimeter between roof_y - y1 and roof_y - y0"""
    P = [(-RX, RZ), (RX, RZ), (RX, -RZ), (-RX, -RZ)]
    pts = []
    for k in range(4):
        a, b = P[k], P[(k + 1) % 4]
        L = math.hypot(b[0] - a[0], b[1] - a[1]); m = max(4, int(L / .35))
        for i in range(m): t = i / m; pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    N = len(pts)
    def f(u, v):
        i = int(round(u * N)) % N
        x, z = pts[i]
        return (x, roof_y(x, z) - (y1 + (y0 - y1) * v), z)
    return surf(g, 'fascia', f, N, 1, mat, node, hint=lambda p: (p[0] / RX * (abs(p[0]) >= RX - 1e-3), 0, p[2] / RZ * (abs(p[2]) >= RZ - 1e-3)) if True else None)


def wall_seg(g, node, axis, c0, a, b, y0, y1, mat_out, mat_in, inner, lin=.015, wob=.012, seed=0.0):
    """wall slab centred on the line (axis 'x' runs along x at z = c0; 'z' along z at x = c0), with an inner paper lining"""
    if b - a < 1e-3 or y1 - y0 < 1e-3: return
    if axis == 'x':
        rbox(g, 'w', a, y0, c0 - TH / 2, b, y1, c0 + TH / 2, mat_out, node=node, bevel=.02, segs=2, wob=wob, seed=seed)
        zi = c0 + inner * (TH / 2 + lin / 2)
        if mat_in: bx(g, 'wl', a + .005, max(y0, FY), zi - lin / 2, b - .005, min(y1, 2.4), zi + lin / 2, mat_in, node=node, bevel=0)
    else:
        rbox(g, 'w', c0 - TH / 2, y0, a, c0 + TH / 2, y1, b, mat_out, node=node, bevel=.02, segs=2, wob=wob, seed=seed)
        xi = c0 + inner * (TH / 2 + lin / 2)
        if mat_in: bx(g, 'wl', xi - lin / 2, max(y0, FY), a + .005, xi + lin / 2, min(y1, 2.4), b - .005, mat_in, node=node, bevel=0)


def wall_run(g, node, axis, c0, a, b, opens, inner, y0=.29, y1=WH, mat_out='lime', mat_in='wallpaper', seed=0.0):
    cuts = sorted(set([a, b] + [o[0] for o in opens] + [o[1] for o in opens]))
    for u0, u1 in zip(cuts[:-1], cuts[1:]):
        um = (u0 + u1) / 2
        spans = [(y0, y1)]
        for (oa, ob, oy0, oy1) in opens:
            if oa <= um <= ob:
                nsp = []
                for (s0, s1) in spans:
                    if oy0 > s0: nsp.append((s0, min(oy0, s1)))
                    if oy1 < s1: nsp.append((max(oy1, s0), s1))
                spans = nsp
        for (s0, s1) in spans: wall_seg(g, node, axis, c0, u0, u1, s0, s1, mat_out, mat_in, inner, seed=seed + u0)


def window(g, node, axis, c0, a, b, y0, y1, out):
    """Korean lattice window (살창) in the opening a..b x y0..y1: jamb frame, 3 x 4 lattice, paper (inside), outer sill board"""
    f, d = .05, .07
    def B(u0, u1, ya, yb, d0, d1, m, bev=.004):
        dd0, dd1 = sorted((c0 + out * d0, c0 + out * d1))
        if axis == 'x': bx(g, 'f', u0, ya, dd0, u1, yb, dd1, m, node=node, bevel=bev)
        else: bx(g, 'f', dd0, ya, u0, dd1, yb, u1, m, node=node, bevel=bev)
    B(a - .02, a + f, y0, y1, -TH / 2, TH / 2 + .02, 'wood_frame'); B(b - f, b + .02, y0, y1, -TH / 2, TH / 2 + .02, 'wood_frame')
    B(a - .02, b + .02, y0, y0 + f, -TH / 2, TH / 2 + .02, 'wood_frame'); B(a - .02, b + .02, y1 - f, y1, -TH / 2, TH / 2 + .02, 'wood_frame')
    B(a - .1, b + .1, y0 - .06, y0, TH / 2 - .04, TH / 2 + .09, 'wood_frame', .008)            # sill board
    B(a - .12, b + .12, y1, y1 + .09, TH / 2 - .02, TH / 2 + .05, 'wood_frame', .006)           # head board
    w, h = b - a - 2 * f, y1 - y0 - 2 * f
    for i in range(1, 4):
        u = a + f + w * i / 4
        B(u - .011, u + .011, y0 + f, y1 - f, .0, .03, 'wood_lattice', .002)
    for j in range(1, 5):
        yy = y0 + f + h * j / 5
        B(a + f, b - f, yy - .011, yy + .011, .0, .03, 'wood_lattice', .002)
    B(a + f, b - f, y0 + f, y1 - f, -.012, -.004, 'paper', 0)
    for k, (yy, frac) in enumerate(((y0 + f + h * .35, .3), (y0 + f + h * .72, .22))):           # mended paper patches (inside)
        u = a + f + w * (.25 + .5 * k)
        B(u - w * frac / 2, u + w * frac / 2, yy - h * .08, yy + h * .08, -.016, -.012, 'paper_patch', 0)


def walls(g, node='walls'):
    # stone plinth 기단 (code pill [0,.13,.05] [4.5,.16,2.95]) + step stone 디딤돌 (code [.6,.08,3.2] [.5,.1,.3])
    rbox(g, 'plinth', -4.5, -.08, -2.9, 4.5, .29, 3.0, 'stone', node=node, bevel=.05, segs=2, wob=.02, seed=1.0)
    bx(g, 'pcap', -4.38, .26, -2.8, 4.38, .3, 2.9, 'cement', node=node, bevel=.012)
    step = rbox(g, 'step', .12, -.04, 2.92, 1.08, .17, 3.48, 'stone_step', node=node, bevel=.05, segs=2, wob=.025, seed=3.0)
    # outer walls (front: window 1 [-3.2,-2.4] door [.15,1.05] window 2 [2.2,3]; back: window 3 [-.6,.2] window 4 [-3.1,-2.4])
    wall_run(g, node, 'x', HD, -HW - TH / 2, HW + TH / 2, [(-3.2, -2.4, 1.12, 1.78), (.15, 1.05, .29, 2.13), (2.2, 3.0, 1.12, 1.78)], -1, seed=.3)
    wall_run(g, node, 'x', -HD, -HW - TH / 2, HW + TH / 2, [(-.6, .2, 1.22, 1.8), (-3.1, -2.4, 1.22, 1.8)], +1, seed=1.7)
    wall_run(g, node, 'z', -HW, -HD + TH / 2, HD - TH / 2, [], +1, seed=2.9)
    wall_run(g, node, 'z', HW, -HD + TH / 2, HD - TH / 2, [], -1, seed=4.1)
    # partitions (code HB: x -1.4 with doorway z .2..1.1 under 2.1 · x 1.8 to z -.6 · z -.6 east of 1.8 with doorway 2.3..3.1 under 2.02)
    for (a, b) in ((-2.5, .2), (1.1, 2.5)): wall_seg(g, node, 'z', -1.4, a, b, FY, 2.4, 'wallpaper', None, 1, wob=.006)
    wall_seg(g, node, 'z', -1.4, .2, 1.1, 2.1, 2.4, 'wallpaper', None, 1, wob=0)
    wall_seg(g, node, 'z', 1.8, -2.5, -.6, FY, 2.4, 'wallpaper', None, 1, wob=.006)
    for (a, b) in ((1.67, 2.3), (3.1, 4.1)): wall_seg(g, node, 'x', -.6, a, b, FY, 2.4, 'wallpaper', None, 1, wob=.006)
    wall_seg(g, node, 'x', -.6, 2.3, 3.1, 2.02, 2.4, 'wallpaper', None, 1, wob=0)
    for (x, z0, z1) in ((-1.4, .2, 1.1),):                                                 # door casings in the partitions
        for z in (z0, z1): bx(g, 'pc', x - .15, FY, z - .04, x + .15, 2.1, z + .04, 'wood_frame', node=node, bevel=.006)
        bx(g, 'pc', x - .15, 2.06, z0 - .04, x + .15, 2.14, z1 + .04, 'wood_frame', node=node, bevel=.006)
    for xx in (2.3, 3.1): bx(g, 'pc', xx - .04, FY, -.75, xx + .04, 2.02, -.45, 'wood_frame', node=node, bevel=.006)
    bx(g, 'pc', 2.26, 1.98, -.75, 3.14, 2.06, -.45, 'wood_frame', node=node, bevel=.006)
    # timber frame: corner posts (code .34 square, y .2..2.6), door posts + lintel (code x .1/1.1, 2.12..2.28), partition-line posts
    for sx in (1, -1):
        for sz in (1, -1):
            rbox(g, 'post', sx * HW - .17, .26, sz * HD - .17, sx * HW + .17, 2.62, sz * HD + .17, 'wood_post', node=node, bevel=.02, segs=2, wob=.008, seed=sx + 2 * sz)
            g.cyl('base', (sx * HW, .25, sz * HD), (sx * HW, .31, sz * HD), .23, 'stone_step', segs=10, node=node, bevel=.01, bsegs=1)
    for x in (-1.4, 1.8):
        for sz in (1, -1):
            rbox(g, 'post', x - .1, .29, sz * HD - .14, x + .1, 2.62, sz * HD + .14, 'wood_post', node=node, bevel=.015, segs=2, wob=.006, seed=x)
    for x in (.1, 1.1): bx(g, 'dpost', x - .07, .25, HD + .02, x + .07, 2.2, HD + .2, 'wood_frame', node=node, bevel=.01, segs=2)
    bx(g, 'dlint', .02, 2.12, HD + .02, 1.18, 2.28, HD + .21, 'wood_frame', node=node, bevel=.01, segs=2)
    bx(g, 'thresh', .1, .29, HD - .13, 1.1, .36, HD + .13, 'wood_post', node=node, bevel=.01, segs=2)          # 문지방
    for (xa, xb) in ((.15, .21), (.99, 1.05)): bx(g, 'jamb', xa, .36, HD - .13, xb, 2.13, HD + .02, 'wood_frame', node=node, bevel=.005)
    bx(g, 'jambh', .15, 2.07, HD - .13, 1.05, 2.13, HD + .02, 'wood_frame', node=node, bevel=.005)
    # wall-plate beams 도리 under the eaves (code tube r .1 at y 2.6, z +-2.76 / x +-4.36)
    for s in (1, -1):
        g.tube('beam', [(-4.5, 2.6, s * (HD + .14)), (0, 2.585, s * (HD + .14)), (4.5, 2.6, s * (HD + .14))], .1, 'wood_beam', node=node, res=10, smooth_path=True)
        g.tube('beam', [(s * (HW + .14), 2.6, -2.95), (s * (HW + .14), 2.6, 2.95)], .095, 'wood_beam', node=node, res=10)
    # windows
    for (a, b) in ((-3.2, -2.4), (2.2, 3.0)): window(g, node, 'x', HD, a, b, 1.12, 1.78, 1)
    for (a, b) in ((-.6, .2), (-3.1, -2.4)): window(g, node, 'x', -HD, a, b, 1.22, 1.8, -1)
    # floor 장판, ceiling (papered) + 3 beams (code y 2.34, z -1.3 / 0 / 1.3)
    bx(g, 'floor', -HW + .13, .29, -HD + .13, HW - .13, FY, HD - .13, 'jangpan', node=node, bevel=0)
    bx(g, 'ceil', -HW + .13, 2.4, -HD + .13, HW - .13, 2.42, HD - .13, 'ceiling', node=node, bevel=0)
    for z in (-1.3, 0, 1.3):
        g.tube('cbeam', [(-HW + .13, 2.34, z), (0, 2.33, z + .02), (HW - .13, 2.34, z)], .065, 'wood_beam', node=node, res=8, smooth_path=True)
    # roof soffit (boards under the rafters), rafters 서까래 + fascia
    roof_patches(g, node, 'soffit', under=.14, hint=-1, nu=18, nv=6, attr=False)
    for x in [-4.4 + .55 * i for i in range(17)]:
        for s in (1, -1):
            z0, z1 = s * (HD - .1), s * (RZ - .04)
            g.cyl('raf', (x, roof_y(x, z0, .2), z0), (x, roof_y(x, z1, .2), z1), .045, 'wood_rafter', segs=7, node=node, bevel=0, bsegs=1)
    for z in (-2.2, -1.65, -1.1, -.55, 0, .55, 1.1, 1.65, 2.2):
        for s in (1, -1):
            x0, x1 = s * (HW - .1), s * (RX - .04)
            g.cyl('raf', (x0, roof_y(x0, z, .2), z), (x1, roof_y(x1, z, .2), z), .045, 'wood_rafter', segs=7, node=node, bevel=0, bsegs=1)
    eave_band(g, node, 'wood_beam', .13, .155)
    # chimney 굴뚝 (mud brick + clay pipe top), just outside the east eave, fed by a low flue from the wall
    cx, cz = HW + .9, -1.6
    rbox(g, 'chim', cx - .19, 0, cz - .19, cx + .19, 2.7, cz + .19, 'mudbrick', node=node, bevel=.03, segs=2, wob=.012, seed=5.0)
    bx(g, 'chimc', cx - .23, 2.7, cz - .23, cx + .23, 2.78, cz + .23, 'cement', node=node, bevel=.015, segs=2)
    g.cyl('chp', (cx, 2.78, cz), (cx, 3.75, cz), .1, 'clay_pipe', segs=12, node=node, bevel=.01, bsegs=1)
    g.cyl('chc', (cx, 3.75, cz), (cx, 3.82, cz), .13, 'clay_pipe', segs=12, node=node, bevel=.01, bsegs=1)
    rbox(g, 'flue', HW + .13, 0, cz - .2, cx - .2, .42, cz + .2, 'mudbrick', node=node, bevel=.03, segs=2, wob=.01, seed=6.0)
    g.anchor('chimney', (cx, 3.84, cz))
    # woodpile 장작 (west wall, code 4 rows x 11 logs, x -4.58, y .25.., z -1.45..1.45)
    import random
    rr = random.Random(7)
    for j in range(4):
        for i in range(11):
            z = -1.45 + i * .29 + (j % 2) * .1
            if z > 1.5: continue
            r = .06 + .025 * rr.random(); x = -HW - .4 + (j % 2) * .02 + (rr.random() - .5) * .08
            y = .06 + r + j * .15
            L = .55 + .12 * rr.random()
            cap_mat(g, g.cyl('log', (x - L / 2, y, z), (x + L / 2, y, z + (rr.random() - .5) * .04), r, 'bark', segs=8, node=node, bevel=0, bsegs=1), 'log_end', (1, 0, 0))
    for z in (-1.6, 1.6): bx(g, 'stake', -HW - .62, 0, z - .03, -HW - .56, 1.0, z + .03, 'wood_rafter', node=node, bevel=.008)
    # porch details: house plate, electric line insulator + bulb fitting over the door, a nail with a hanging string of red peppers
    bx(g, 'plate', 1.45, 1.75, HD + .13, 1.85, 1.95, HD + .145, 'enamel', node=node, bevel=.004)
    g.cyl('ins', (3.6, 2.45, HD + .13), (3.6, 2.45, HD + .25), .03, 'porcelain', segs=8, node=node, bevel=.004, bsegs=1)
    g.tube('wire', [(3.6, 2.45, HD + .25), (3.8, 2.47, HD + .6), (4.6, 2.55, HD + 1.6)], .006, 'cable', node=node, res=4, smooth_path=True)
    g.tube('wire', [(3.6, 2.45, HD + .13), (3.0, 2.5, HD + .135), (1.3, 2.55, HD + .14), (.6, 2.38, HD + .22)], .005, 'cable', node=node, res=4)
    g.cyl('lamp', (.6, 2.38, HD + .22), (.6, 2.3, HD + .22), .025, 'porcelain', segs=8, node=node, bevel=.002, bsegs=1)
    g.ylathe('bulb', [(2.3, .0), (2.29, .02), (2.26, .03), (2.22, .025), (2.2, 0.0)], 'glass_bulb', segs=10, c=(.6, HD + .22), node=node, bevel=0)
    for k in range(9):
        yy = 2.05 - k * .07
        g.ylathe('pep', [(yy + .03, .0), (yy + .02, .018), (yy - .01, .02), (yy - .035, .006), (yy - .045, 0)], 'pepper', segs=7,
                 c=(-1.9 + .015 * math.sin(k * 2), HD + .2 + .02 * math.cos(k * 3)), node=node, bevel=0)
    g.tube('str', [(-1.9, 2.25, HD + .2), (-1.9, 1.4, HD + .2)], .003, 'cable', node=node, res=4)


def roof_a(g, node='roof_a'):
    """grey cement pan tiles; ridge + hip caps; tile-end row along the eave"""
    roof_patches(g, node, 'tile_cement', nu=30, nv=12)
    eave_band(g, node, 'tile_cement_edge', -.01, .135)
    yr = roof_y(0, 0)
    g.tube('ridge', [(-1.72, yr + .02, 0), (0, yr + .005, 0), (1.72, yr + .02, 0)], .12, 'ridge_cement', node=node, res=12, smooth_path=True)
    for x in (-1.6 + .4 * i for i in range(9)):
        g.ring('rr', (x, yr + .02, 0), 'x', .121, .012, 'ridge_cement', node=node, segs=14, rsegs=4)
    for sx in (1, -1):
        g.cyl('rend', (sx * 1.72, yr + .02, 0), (sx * 1.82, yr + .02, 0), .14, 'ridge_cement', segs=14, node=node, bevel=.015, bsegs=1)
        for sz in (1, -1):
            pts = []
            for i in range(9):
                t = i / 8; x = sx * (1.6 + (RX - 1.6) * t); z = sz * RZ * t
                pts.append((x, roof_y(x, z) + .03, z))
            g.tube('hip', pts, .085, 'ridge_cement', node=node, res=6, smooth_path=True)
            e = pts[-1]
            g.cyl('hipend', e, (e[0] + sx * .08, e[1] + .04, e[2] + sz * .06), .1, 'ridge_cement', segs=12, node=node, bevel=.012, bsegs=1)


def roof_b(g, node='roof_b'):
    """rusted corrugated iron: sheets over the same frame, folded ridge cap, stones holding the sheets down"""
    roof_patches(g, node, 'tin', nu=30, nv=10)
    eave_band(g, node, 'tin_edge', -.005, .14)
    yr = roof_y(0, 0)
    pts = [(x, yr + .025, 0) for x in (-1.75, 0, 1.75)]
    surf(g, 'cap', lambda u, v: (-1.75 + 3.5 * u, yr + .03 - .1 * abs(2 * v - 1) ** 1.2, (2 * v - 1) * .22), 8, 6, 'tin', node, attr=lambda p: (p[2] * 3, p[0]))
    for sx in (1, -1):
        for sz in (1, -1):
            def hip(u, v, sx=sx, sz=sz):
                t = u; x = sx * (1.6 + (RX - 1.6) * t); z = sz * RZ * t
                w = (2 * v - 1) * .16
                nx, nz = -sz * RZ, sx * (RX - 1.6); ln = math.hypot(nx, nz); nx, nz = nx / ln, nz / ln
                px, pz = x + nx * w, z + nz * w
                return (px, roof_y(px, pz) + .035 - .02 * abs(2 * v - 1), pz)
            surf(g, 'hipc', hip, 10, 4, 'tin', node, attr=lambda p: (p[1] * 5, p[0] + p[2]))
    import random
    rr = random.Random(11)
    for k in range(9):                                             # rocks weighting the sheets (a poor-village look)
        s = rr.choice((1, -1)); x = (rr.random() * 2 - 1) * 3.6; v = .15 + .6 * rr.random()
        z = s * RZ * (1 - v); x *= (RX - RZ * v) / RX
        r = .09 + .06 * rr.random()
        ob = g.ylathe('rock', [(-r * .6, 0), (-r * .5, r * .8), (0, r), (r * .45, r * .75), (r * .6, 0)], 'rock', segs=8, c=(x, z), node=node, bevel=0)
        g.deform(ob, lambda p, x=x, z=z, y0=roof_y(x, z) + r * .45, k=k: (p[0] + .02 * math.sin(p[1] * 40 + k), p[1] + y0, z + (p[2] - z) * (1 + .25 * math.sin(k))))
    for k in range(2):                                             # an old tyre on the roof
        x, z = (-2.2, 1.4) if k == 0 else (2.6, -1.2)
        g.ring('tyre', (x, roof_y(x, z) + .06, z), 'y', .28, .07, 'rubber_old', node=node, segs=16, rsegs=8)


def interior(g, node='interior'):
    # wardrobe 장롱 (code x -1.3..0.2, FY..2.2, z -2.47..-1.97) with 3 doors, brass hardware, bedding on top
    bx(g, 'wr', -1.3, FY + .08, -2.47, .2, 2.16, -1.97, 'lacquer', node=node, bevel=.008, segs=2)
    bx(g, 'wrt', -1.32, 2.16, -2.47, .22, 2.2, -1.95, 'lacquer', node=node, bevel=.006)
    bx(g, 'wrb', -1.28, FY, -2.45, .18, FY + .08, -2.0, 'lacquer', node=node, bevel=.005)
    for i in range(3):
        x0 = -1.27 + i * .49
        bx(g, 'wrd', x0, FY + .12, -1.975, x0 + .47, 2.12, -1.96, 'lacquer', node=node, bevel=.004)
        for yy in (.55, 1.25, 1.9):
            g.box('hing', (x0 + .015, yy, -1.958), (.012, .03, .002), 'brass_old', node=node, bevel=.001)
        g.cyl('pull', (x0 + .44, 1.25, -1.958), (x0 + .44, 1.25, -1.95), .025, 'brass_old', segs=10, node=node, bevel=.002, bsegs=1)
        g.ring('pr', (x0 + .44, 1.2, -1.948), 'z', .022, .003, 'brass_old', node=node, segs=10, rsegs=4)
    for (x, c) in ((-.9, 'quilt_red'), (-.2, 'quilt_blue'), (-.55, 'quilt_pink')):
        y = 2.28 if c != 'quilt_pink' else 2.4
        bx(g, 'bed', x - .32, y - .07, -2.4, x + .32, y + .07, -2.04, c, node=node, bevel=.04, segs=3)
    # portrait frames (empty, abstract) on the partition, east face
    for z in (-1.55, -.85):
        bx(g, 'pf', -1.27, 1.45, z - .22, -1.24, 2.0, z + .22, 'frame_gilt', node=node, bevel=.006, segs=2)
        bx(g, 'pg', -1.245, 1.5, z - .17, -1.235, 1.95, z + .17, 'picture', node=node, bevel=0)
    # low round table 앉은뱅이 상 (code r .42, top .27..31 above the floor at (.6, .3))
    g.ylathe('tab', [(FY + .27, 0), (FY + .27, .4), (FY + .285, .42), (FY + .31, .415), (FY + .31, 0)], 'table_lacq', segs=28, c=(.6, .3), node=node, bevel=0)
    g.ylathe('apron', [(FY + .22, .36), (FY + .27, .37)], 'table_lacq', segs=24, c=(.6, .3), node=node, bevel=0, cap=False)
    for k in range(4):
        a = k * PI / 2 + PI / 4
        g.cyl('tl', (.6 + math.cos(a) * .3, FY, .3 + math.sin(a) * .3), (.6 + math.cos(a) * .3, FY + .27, .3 + math.sin(a) * .3), .022, 'table_lacq', segs=8, node=node, bevel=0, bsegs=1)
    g.ylathe('bowl', [(FY + .31, 0), (FY + .312, .05), (FY + .35, .075), (FY + .355, .07), (FY + .33, .05)], 'brass_old', segs=14, c=(.5, .25), node=node, bevel=0, cap=False)
    # hearth 부뚜막 (code [3.4,.6,1.95] half [.72,.3,.52]) + cast-iron pot 가마솥 + wooden lid, fire mouth facing -Z (soot)
    rbox(g, 'hearth', 2.68, FY - .02, 1.43, 4.12, .88, 2.47, 'clay', node=node, bevel=.05, segs=2, wob=.015, seed=8.0)
    bx(g, 'hcap', 2.64, .86, 1.4, 4.16, .9, 2.5, 'clay', node=node, bevel=.02, segs=2)
    g.ylathe('pot', [(.6, .02), (.62, .2), (.75, .34), (.87, .4), (.9, .43), (.92, .38), (.95, .36)], 'cast_iron', segs=24, c=(3.4, 1.95), node=node, bevel=0, cap=False)
    g.ylathe('lid', [(.95, .35), (.97, .34), (1.0, .2), (1.02, 0)], 'wood_lid', segs=24, c=(3.4, 1.95), node=node, bevel=0)
    g.cyl('lidh', (3.25, 1.035, 1.95), (3.55, 1.035, 1.95), .02, 'wood_lid', segs=8, node=node, bevel=0, bsegs=1)
    bx(g, 'mouth', 3.15, FY + .02, 1.415, 3.65, .62, 1.44, 'soot', node=node, bevel=.01)
    g.ylathe('ladle', [(.9, .0), (.9, .05), (.93, .06), (.95, 0)], 'wood_lid', segs=10, c=(2.9, 1.7), node=node, bevel=0)
    # water jar 물독 (code (2.55, FY, 2.1) h .62) + storage jars, sacks, box (code SPOT jar/sacks)
    def onggi(x, z, s, y0=FY, nm='jar_in'):
        prof = [(y0, 0), (y0 + .01, .1 * s), (y0 + .1 * s, .19 * s), (y0 + .32 * s, .32 * s), (y0 + .5 * s, .3 * s), (y0 + .6 * s, .2 * s),
                (y0 + .62 * s, .17 * s), (y0 + .64 * s, .18 * s), (y0 + .65 * s, .16 * s)]
        g.ylathe(nm, prof, 'onggi', segs=18, c=(x, z), node=node, bevel=0)
    onggi(2.55, 2.1, .95); onggi(3.75, -1.05, 1.0); onggi(3.85, -.6, .7)
    for (x, y, z, s) in ((2.6, .55, -2.15, 1), (2.65, .55, -1.65, 1), (3.05, .52, -2.05, .95), (2.85, .95, -1.9, .9), (3.1, .5, -1.6, .9)):
        ob = rbox(g, 'sack', x - .22 * s, y - .23 * s, z - .27 * s, x + .22 * s, y + .23 * s, z + .27 * s, 'burlap', node=node, bevel=.09 * s, segs=3)
        g.deform(ob, lambda p, x=x, z=z: (p[0], p[1] + .025 * math.sin(p[0] * 17 + p[2] * 13), p[2]))
    bx(g, 'box', 3.0, FY, -1.35, 3.35, 1.2, -.95, 'wood_box', node=node, bevel=.008, segs=2)
    # small room: folded bedding stack, chest 궤 (code x -2.6..-1.8, FY..78) + radio on it, wall calendar (back wall)
    for i, c in enumerate(('quilt_blue', 'quilt_pink', 'quilt_red')):
        bx(g, 'fold', -4.05, FY + i * .12, -2.38, -3.05, FY + .12 + i * .12, -1.72, c, node=node, bevel=.035, segs=3)
    bx(g, 'chest', -2.6, FY, -2.47, -1.8, .78, -1.95, 'lacquer', node=node, bevel=.008, segs=2)
    for xx in (-2.5, -1.9): g.box('cc', (xx, .5, -1.948), (.035, .2, .003), 'brass_old', node=node, bevel=.001)
    g.box('lock', (-2.2, .65, -1.946), (.04, .05, .004), 'brass_old', node=node, bevel=.002)
    bx(g, 'radio', -2.42, .78, -2.38, -1.98, 1.04, -2.12, 'radio_case', node=node, bevel=.012, segs=2)
    bx(g, 'grill', -2.38, .82, -2.125, -2.18, 1.0, -2.115, 'radio_grill', node=node, bevel=.002)
    g.cyl('knob', (-2.07, .91, -2.12), (-2.07, .91, -2.1), .022, 'bakelite', segs=10, node=node, bevel=.003, bsegs=1)
    bx(g, 'cal', .78, 1.25, -HD + .13, 1.12, 1.75, -HD + .136, 'calendar', node=node, bevel=0)
    # coat rail + padded coat + fur hat (front wall inside), cushions 방석, shoes at the door (outside on the step, inside)
    g.cyl('rail', (-1.05, 2.02, HD - .17), (-.15, 2.02, HD - .17), .015, 'wood_lid', segs=8, node=node, bevel=0, bsegs=1)
    coat = rbox(g, 'coat', -.85, 1.1, HD - .3, -.39, 1.94, HD - .19, 'coat', node=node, bevel=.05, segs=3)
    g.deform(coat, lambda p: (p[0] + .12 * (1.94 - p[1]) * (p[0] + .62) * 1.2, p[1], p[2] + .02 * math.sin(p[1] * 9)))
    g.ylathe('hat', [(1.82, 0), (1.83, .1), (1.88, .12), (1.96, .11), (2.0, .06), (2.01, 0)], 'fur', segs=14, c=(-.28, HD - .23), node=node, bevel=0)
    for (x, c) in ((-.02, 'cushion_red'), (1.22, 'cushion_blue')):
        bx(g, 'cush', x - .26, FY, .04, x + .26, FY + .06, .56, c, node=node, bevel=.025, segs=3)
    for (x, y, z, m) in ((.36, .17, 3.2, 'rubber_old'), (.8, .17, 3.18, 'canvas_shoe'), (.42, FY, 2.2, 'rubber_old')):
        for d in (-.06, .06):
            ob = rbox(g, 'shoe', x + d - .045, y, z - .12, x + d + .045, y + .07, z + .12, m, node=node, bevel=.03, segs=2)
    # bare bulb on a cord from the ceiling
    g.cyl('cord', (.3, 2.4, .3), (.3, 2.05, .3), .004, 'cable', segs=6, node=node, bevel=0, bsegs=1)
    g.cyl('sock', (.3, 2.05, .3), (.3, 1.99, .3), .02, 'bakelite', segs=10, node=node, bevel=.002, bsegs=1)
    g.ylathe('ibulb', [(1.99, .012), (1.97, .028), (1.94, .03), (1.92, .02), (1.91, 0)], 'glass_bulb', segs=10, c=(.3, .3), node=node, bevel=0)


def door(g, node='door'):
    """plank door: 5 vertical boards, 2 battens + brace inside, strap hinges, ring pull outside (code leaf 0..9 x 0..1.83, +-.03)"""
    p0 = (.15, FY, HD)
    def B(n, x0, y0, z0, x1, y1, z1, m, bev=.004, segs=1):
        return bx(g, n, p0[0] + x0, p0[1] + y0, p0[2] + z0, p0[0] + x1, p0[1] + y1, p0[2] + z1, m, node=node, bevel=bev, segs=segs)
    for i in range(5):
        x0 = i * .18
        B('pl', x0 + .002, .0, -.03, x0 + .178, 1.83 - .005 * (i % 2), .03, 'door_wood', .006, 2)
    for y in (.35, 1.45): B('bat', .04, y, -.07, .86, y + .1, -.03, 'door_wood', .006, 2)
    bt = beam_(g, (p0[0] + .1, p0[1] + .45, p0[2] - .05), (p0[0] + .8, p0[1] + 1.45, p0[2] - .05), .09, .04, 'door_wood', node)
    for y in (.38, 1.48):
        B('hin', -.01, y, .03, .42, y + .045, .036, 'iron', .002)
        for xx in (.05, .2, .35): g.cyl('nail', (p0[0] + xx, p0[1] + y + .022, p0[2] + .036), (p0[0] + xx, p0[1] + y + .022, p0[2] + .042), .008, 'iron', segs=6, node=node, bevel=0, bsegs=1)
    g.cyl('ringb', (p0[0] + .75, p0[1] + .95, p0[2] + .03), (p0[0] + .75, p0[1] + .95, p0[2] + .045), .03, 'iron', segs=10, node=node, bevel=.003, bsegs=1)
    g.ring('ring', (p0[0] + .75, p0[1] + .89, p0[2] + .05), 'z', .055, .007, 'iron', node=node, segs=14, rsegs=5)
    B('hasp', .8, .9, .03, .88, 1.0, .037, 'iron', .002)


def beam_(g, p0, p1, w, t, mat, node):
    return A.beam(g, 'br', p0, p1, w, t, mat, node=node, bevel=.005)


def jar(g, node='jar'):
    """onggi soy jar for the 장독대 (code lathe r .1 + .26 sin^.6, h .78, lid .18 r) — origin = foot centre"""
    prof = [(0, 0), (.005, .12), (.08, .2), (.2, .3), (.36, .36), (.52, .34), (.66, .25), (.72, .17), (.745, .165), (.76, .18), (.775, .17), (.78, .15)]
    g.ylathe('jb', prof, 'onggi', segs=28, c=(0, 0), node=node, bevel=0)
    g.ylathe('jl', [(.77, .2), (.79, .205), (.81, .19), (.84, .14), (.86, .07), (.87, 0)], 'onggi', segs=24, c=(0, 0), node=node, bevel=0)
    g.ylathe('jk', [(.865, .03), (.89, .03), (.9, 0)], 'onggi', segs=10, c=(0, 0), node=node, bevel=0)
    for k in range(4):                                           # moulded rope band
        a = k * PI / 2
        g.box('lug', (math.cos(a) * .345, .5, math.sin(a) * .345), (.03, .015, .02), 'onggi', node=node, bevel=.008, ry=-math.degrees(a))


def materials(g):
    st = dict(st=.9, stc=(.06, .05, .035))
    g.define('lime', 'concrete', x4='lime', c=(.52, .5, .45), r=.92, wc=(.3, .27, .22), wa=.2, g=.7, mb=.35, hv=.12, patch=.5, patch_f=.4,
             mud=.85, mh=.75, dust=.15, sun=.1, rv=.08, kind='', **st)
    g.define('wallpaper', 'concrete', x4='paper', c=(.46, .45, .36), r=.85, wa=.1, g=.5, mb=.08, st=.25, stc=(.2, .16, .09), sun=0, dust=0, kind='', hv=.12)
    g.define('ceiling', 'concrete', x4='paper', c=(.5, .48, .4), r=.9, wa=0, g=.45, mb=.05, st=.3, stc=(.22, .17, .1), sun=0, dust=0, kind='')
    g.define('stone', 'concrete', x4='stones', c=(.26, .245, .22), r=.88, wa=.25, g=.85, mb=.5, st=.4, mud=.8, mh=.35, dust=.4, kind='', ss=3.0)
    g.define('stone_step', 'concrete', x4='stones', c=(.3, .29, .27), r=.8, wa=.2, g=.7, mb=.45, st=0, mud=.6, mh=.15, dust=.5, kind='', ss=1.2, mc=(.3, .29, .27))
    g.define('cement', 'concrete', c=(.3, .29, .27), r=.85, wa=.4, g=.85, mb=.55, st=.6, dust=.5, mud=.5, mh=.4)
    g.define('mudbrick', 'concrete', x4='stones', c=(.22, .15, .1), r=.92, wa=.2, g=.8, mb=.6, st=.8, stc=(.03, .025, .02), ss=4.5, mc=(.18, .13, .09),
             kind='', gc=(.02, .018, .016))
    g.define('clay_pipe', 'concrete', c=(.16, .07, .04), r=.75, wa=.3, g=1.0, gc=(.01, .01, .01), st=.9, stc=(.01, .01, .01), mb=.3, kind='')
    W = dict(wa=.55, g=.8, mb=.35, st=.6, stc=(.03, .025, .02), sun=.35, hv=.2, dust=.3)
    g.define('wood_post', 'wood', c=(.07, .045, .028), r=.8, wc=(.2, .17, .13), grain='y', mud=.5, mh=.6, **W)
    g.define('wood_frame', 'wood', c=(.09, .06, .035), r=.78, wc=(.22, .18, .13), grain='y', **W)
    g.define('wood_beam', 'wood', c=(.08, .055, .035), r=.82, wc=(.2, .17, .13), grain='x', **W)
    g.define('wood_rafter', 'wood', c=(.1, .075, .05), r=.85, wc=(.2, .17, .13), grain='z', **W)
    g.define('wood_lattice', 'wood', c=(.12, .085, .05), r=.75, wc=(.25, .2, .14), grain='y', wa=.4, g=.7, mb=.2, st=.3, sun=.2)
    g.define('soffit', 'wood', c=(.11, .08, .05), r=.88, wc=(.18, .14, .1), grain='z', wa=.2, g=.9, mb=.3, st=.5, sun=0, dust=0, hv=.25)
    g.define('door_wood', 'wood', c=(.1, .07, .042), r=.78, wc=(.24, .19, .13), grain='y', wa=.7, g=.75, mb=.4, st=.5, sun=.35, hv=.22, dust=.2, mud=.4, mh=.4)
    g.define('paper', 'canvas', x4='paper', c=(.62, .58, .46), r=.88, wa=0, g=.5, mb=.15, st=.3, stc=(.25, .2, .1), sun=0, dust=.1, kind='')
    g.define('paper_patch', 'canvas', x4='paper', c=(.7, .67, .55), r=.88, wa=0, g=.3, mb=.1, st=0, sun=0, dust=0, kind='')
    g.define('jangpan', 'wood', x4='jangpan', c=(.36, .2, .065), r=.34, wc=(.42, .3, .14), wr=.55, wa=.35, g=.6, mb=.06, kind='', st=0, sun=0, dust=.25, rv=.2)
    g.define('tile_cement', 'concrete', x4='tiles', c=(.2, .2, .195), r=.82, wa=.3, g=.8, mb=.3, st=.6, stc=(.03, .03, .03), dust=.25, sun=.15, hv=.2, kind='', rv=.15)
    g.define('tile_cement_edge', 'concrete', c=(.17, .17, .165), r=.85, wa=.4, g=.9, mb=.4, st=1.0, stc=(.02, .02, .02), kind='')
    g.define('ridge_cement', 'concrete', c=(.22, .215, .205), r=.85, wa=.45, g=.85, mb=.45, st=.8, stc=(.03, .03, .03), dust=.3, kind='concrete')
    g.define('tin', 'corrugated', x4='tin', c=(.2, .2, .2), r=.5, m=.6, wc=(.2, .09, .03), wr=.85, wm=0.0, wa=.3, g=.7, mb=.05, st=.5, stc=(.09, .035, .012),
             kind='', dust=.25, sun=.1)
    g.define('tin_edge', 'corrugated', c=(.12, .06, .03), r=.8, m=.2, wc=(.2, .09, .03), wm=0.0, wa=.4, g=.9, mb=.2, kind='rust', st=.8, stc=(.07, .03, .01))
    g.define('rock', 'concrete', c=(.2, .19, .17), r=.88, wa=.2, g=.8, mb=.6, st=.3, dust=.5, kind='concrete')
    g.define('rubber_old', 'rubber', c=(.025, .025, .024), r=.85, wa=.2, g=.8, dust=.6, dc=(.14, .12, .09), st=.3)
    g.define('bark', 'wood', kind='bark', c=(.09, .07, .05), r=.92, wa=.1, g=.9, mb=.6, bf=14.0, st=0, sun=.2, dust=.3)
    g.define('log_end', 'wood', c=(.34, .24, .14), r=.85, wc=(.4, .3, .2), wa=.3, g=.6, mb=.3, grain='x', st=0, sun=.1)
    g.define('enamel', 'paint_wht', c=(.05, .12, .32), r=.25, wc=(.04, .035, .03), wa=.6, g=.5, mb=.02, st=.6, stc=(.12, .05, .02))
    g.define('porcelain', 'whitepl', c=(.65, .64, .6), r=.2, wa=.1, g=.6, st=.3)
    g.define('cable', 'rubber', c=(.02, .02, .02), r=.6, wa=0, g=.4, st=0, dust=0)
    g.define('pepper', 'whitepl', c=(.28, .02, .012), r=.45, wa=0, g=.4, mb=.3, st=0, kind='stipple', dust=.1, hv=.3)
    g.define('glass_bulb', 'glass', c=(.95, .93, .85), r=.05)
    IN = dict(st=0, sun=0, dust=.1, mud=0)
    g.define('lacquer', 'wood', c=(.06, .018, .01), r=.35, wc=(.16, .08, .04), wr=.5, wa=.45, g=.6, mb=.06, grain='y', **IN)
    g.define('table_lacq', 'wood', c=(.08, .025, .012), r=.32, wc=(.18, .09, .04), wr=.5, wa=.5, g=.55, mb=.05, grain='x', **IN)
    g.define('brass_old', 'brass', c=(.42, .3, .12), r=.42, wc=(.75, .58, .3), wa=.6, g=.7, gc=(.05, .06, .03), **IN)
    g.define('frame_gilt', 'brass', x4='gilt', c=(.5, .36, .14), r=.35, wa=.3, g=.6, **IN)
    g.define('picture', 'whitepl', c=(.38, .4, .42), r=.15, wa=0, g=.3, **IN)
    g.define('clay', 'concrete', c=(.25, .18, .12), r=.9, wa=.25, g=.9, mb=.5, gc=(.015, .013, .012), kind='concrete', st=.4, stc=(.02, .02, .02), sun=0, dust=.2)
    g.define('soot', 'rubber', c=(.012, .011, .01), r=.95, wa=0, g=.2, kind='', st=0, sun=0, dust=0)
    g.define('cast_iron', 'parkerized', c=(.03, .028, .026), r=.62, m=.6, wc=(.12, .06, .03), wm=0.0, wr=.85, wa=.5, g=.8, kind='rust', **IN)
    g.define('wood_lid', 'wood', c=(.25, .17, .09), r=.7, wc=(.35, .27, .17), wa=.5, g=.7, mb=.3, grain='x', **IN)
    g.define('onggi', 'whitepl', c=(.07, .035, .018), r=.22, wc=(.15, .08, .04), wr=.6, wa=.4, g=.7, mb=.12, kind='blotch', st=.4, stc=(.15, .12, .08),
             dust=.55, dc=(.2, .17, .12), hv=.25, sun=.2)
    g.define('burlap', 'canvas', c=(.3, .24, .15), r=.95, wa=.1, g=.7, mb=.6, **IN)
    g.define('wood_box', 'wood', c=(.2, .14, .08), r=.8, wa=.5, g=.8, mb=.35, grain='x', **IN)
    for nm, cc in (('quilt_red', (.32, .03, .03)), ('quilt_blue', (.04, .08, .22)), ('quilt_pink', (.45, .2, .2)), ('cushion_red', (.35, .06, .04)),
                   ('cushion_blue', (.05, .1, .2))):
        g.define(nm, 'canvas', x4='fabric', c=cc, r=.9, wa=.1, g=.5, mb=.2, pat=((cc[0] * 1.8 + .1, cc[1] * 1.8 + .1, cc[2] * 1.5 + .08), 9.0), kind='', **IN)
    g.define('radio_case', 'wood', c=(.13, .07, .035), r=.4, wa=.4, g=.6, grain='x', **IN)
    g.define('radio_grill', 'canvas', c=(.25, .22, .17), r=.9, wa=0, g=.5, **IN)
    g.define('bakelite', 'polymer', c=(.02, .015, .012), r=.4, **IN)
    g.define('calendar', 'whitepl', x4='paper', c=(.6, .58, .52), r=.85, wa=0, g=.3, kind='', **IN)
    g.define('coat', 'canvas', x4='fabric', c=(.07, .075, .05), r=.92, wa=.2, g=.6, mb=.3, kind='', **IN)
    g.define('fur', 'canvas', c=(.1, .08, .06), r=.98, wa=0, g=.4, mb=1.2, kind='stipple', **IN)
    g.define('canvas_shoe', 'canvas', c=(.12, .13, .1), r=.92, wa=.3, g=.8, mud=.8, mh=.1, st=0, sun=0)
    g.define('iron', 'parkerized', c=(.035, .03, .027), r=.65, m=.5, wc=(.15, .07, .03), wm=0.0, wr=.85, wa=.6, g=.8, kind='rust', st=.6, stc=(.12, .05, .02))


def build():
    g = K.Kit('village_house')
    materials(g)
    for nd in ('walls', 'roof_a', 'roof_b', 'interior', 'jar'): g.pivot(nd, (0, 0, 0))
    g.pivot('door', (.15, FY, HD))
    walls(g); roof_a(g); roof_b(g); interior(g); door(g); jar(g)
    plate, a1 = A.text_img('vh_plate', ['5작업반 3호'], px=40, stencil=False)
    A.decal(g, 'enamel', plate, (1.65, 1.85, HD + .146), (1, 0, 0), (0, 1, 0), .36, .36 / a1, col=(.85, .85, .8), depth=.01, wear=.3, node='walls')
    cal, a2 = A.text_img('vh_cal', ['12월', '1 2 3 4 5 6 7', '8 9 10 11 12 13 14', '15 16 17 18 19 20 21'], px=30, stencil=False)
    A.decal(g, 'calendar', cal, (.95, 1.5, -HD + .137), (1, 0, 0), (0, 1, 0), .3, min(.46, .3 / a2), col=(.25, .05, .04), depth=.01, wear=0, node='interior')
    sl, a3 = A.text_img('vh_jar', ['간장'], px=48)
    A.decal(g, 'onggi', sl, (0, .45, .355), (1, 0, 0), (0, 1, 0), .16, .16 / a3, col=(.5, .45, .35), depth=.05, wear=.6, node='jar')
    g.anchor('door', (.15, FY, HD))
    g.finish()

    def custom():
        pass

    def post():
        strip_attrs(g)
    V2 = [Vector((-.55, -1.0, .42)), Vector((.6, .9, .35)), Vector((-.15, -1.0, 1.4)), Vector((.95, -.55, .5))]
    A.run(g, bake_kw=dict(edge_r=.012, cav_d=.04, ao_d=.7, scale=.07), post=post,
          groups=[('a', ['walls', 'roof_a', 'door', 'interior'], None, V2), ('b', ['walls', 'roof_b', 'door'], None, V2[:2]), ('jar', ['jar'], None, V2[:1])],
          close=[('c_door', (.6, 1.3, 2.6), (.15, .15, 1.0), 4.5, 35, hide(['roof_b'])), ('c_corner', (4.2, 1.5, 2.6), (.8, .2, .9), 5.5, 35, hide(['roof_b'])),
                 ('c_roof', (2.5, 3.0, 2.0), (.5, .8, .9), 6.5, 35, hide(['roof_b'])), ('c_roofb', (-2.5, 3.0, -2.0), (-.5, .8, -.9), 6.5, 35, hide(['roof_a'])),
                 ('c_in', (.4, 1.0, -.6), (.45, .35, .85), 2.3, 18, both(hide(['roof_a', 'roof_b']), A.lights_at(g, [(.3, 2.0, .3), (-2.8, 2.0, -.5), (3.0, 2.0, 1.0)], energy=60))),
                 ('c_kit', (3.2, .9, 1.4), (-.6, .5, -.65), 2.2, 20, both(hide(['roof_a', 'roof_b']), A.lights_at(g, [(3.0, 2.0, .5), (2.5, 2.0, -1.5)], energy=60)))])


if __name__ == '__main__':
    build()
