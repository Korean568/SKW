# lib_gun.py — shared helpers for the headless Blender 4.0 weapon generators.
#
# Coordinate convention (all helper arguments are in the GAME frame = bone 17):
#   origin = centre of the right fist on the pistol grip, +Z muzzle, +Y up, +X = the gun's LEFT, metres.
#   Blender is Z-up with the muzzle toward -Y, so game (x, y, z) -> Blender (x, -z, y); the default glTF export
#   (+Y up) then writes exactly the game frame again.
#
# Pipeline per gun (run(gid, build_fn)):
#   build geometry (LOD0) -> booleans/bevel/weighted-normal -> join per group (body / part_*) -> pivots ->
#   one shared UV atlas -> Cycles CPU bake of procedural PBR into baseColor / ORM / normal ->
#   glTF-wired baked material -> export raw glb -> gltf-transform (WebP + meshopt, no simplify/prune) ->
#   Cycles studio preview -> LOD1 (same generator with lod=1, small bake) -> manifest entry.
import bpy, bmesh, math, os, sys, json, time, subprocess, shutil
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                                     # assets/guns
THREE = os.path.dirname(os.path.dirname(ROOT))                   # scratchpad/three
GT = os.path.join(THREE, 'node_modules', '.bin', 'gltf-transform')
PI = math.pi


def gv(x, y, z):
    """game (x left, y up, z fwd) -> Blender vector"""
    return Vector((x, -z, y))


def log(*a):
    sys.stdout.write('[gun] ' + ' '.join(str(x) for x in a) + '\n'); sys.stdout.flush()


# ───────────────────────────── 2D profile helpers ─────────────────────────────
_LOD = [0]      # set by Gun(): LOD1 builds use 1-step fillets and simplified lathe profiles


def dp_simplify(prof, tol):
    """Douglas-Peucker on an open (z, r) profile (keeps first/last and r==0 poles)"""
    if len(prof) < 3: return prof
    a, b = Vector(prof[0]), Vector(prof[-1]); ab = b - a; L2 = max(ab.length_squared, 1e-12)
    best, bi = -1, -1
    for i in range(1, len(prof) - 1):
        p = Vector(prof[i]); t = max(0, min(1, (p - a).dot(ab) / L2)); d = (a + ab * t - p).length
        if d > best: best, bi = d, i
    if best < tol: return [prof[0], prof[-1]]
    return dp_simplify(prof[:bi + 1], tol)[:-1] + dp_simplify(prof[bi:], tol)


def fillet(pts, r, n=4):
    """Round every corner of a closed polygon. r = radius or list per corner (0 = keep sharp)."""
    if _LOD[0]: n = 1
    out = []; N = len(pts)
    for i in range(N):
        rr = r[i] if isinstance(r, (list, tuple)) else r
        P = Vector(pts[i]); A = Vector(pts[i - 1]); B = Vector(pts[(i + 1) % N])
        if rr <= 0:
            out.append(tuple(P)); continue
        ua = (A - P); la = ua.length; ub = (B - P); lb = ub.length
        if la < 1e-9 or lb < 1e-9:
            out.append(tuple(P)); continue
        ua /= la; ub /= lb
        ang = math.acos(max(-1, min(1, ua.dot(ub))))
        if ang > PI - 1e-3:
            out.append(tuple(P)); continue
        d = min(rr / math.tan(ang / 2), la * .45, lb * .45)
        p0 = P + ua * d; p1 = P + ub * d
        for k in range(n + 1):
            t = k / n
            q = p0 * (1 - t) ** 2 + P * 2 * t * (1 - t) + p1 * t * t
            out.append((q.x, q.y))
    return out


def rrect(u0, u1, v0, v1, r, n=3):
    return fillet([(u0, v0), (u1, v0), (u1, v1), (u0, v1)], r, n)


def circle_pts(cu, cv, r, n=16, a0=0.0):
    return [(cu + r * math.cos(a0 + 2 * PI * i / n), cv + r * math.sin(a0 + 2 * PI * i / n)) for i in range(n)]


# ───────────────────────────── material recipes ─────────────────────────────
# Each recipe makes a Cycles node graph with four "channel" outputs (color, rough, metal, ao) + a bump normal.
# The bake step re-routes the material output to an Emission shader per channel.
RECIPES = {
    # name: dict(base, rough, metal, var, rvar, edge(color, rough, metal), ew(edge width lo,hi), grime, bump, bs(scale), bstr)
    'park':      dict(base=(.050, .052, .050), rough=.58, metal=.75, var=.25, rvar=.12, edge=((.42, .42, .41), .28, 1.), ew=(.025, .11), grime=.55, bump='cast', bs=1., bstr=.10),
    'anod':      dict(base=(.032, .033, .036), rough=.42, metal=.85, var=.15, rvar=.08, edge=((.55, .56, .58), .25, 1.), ew=(.03, .12), grime=.45, bump='fine', bs=1., bstr=.06),
    'gunmetal':  dict(base=(.085, .087, .092), rough=.33, metal=1., var=.22, rvar=.10, edge=((.50, .50, .50), .20, 1.), ew=(.03, .12), grime=.6, bump='brushed', bs=1., bstr=.05),
    'steel':     dict(base=(.30, .30, .31), rough=.30, metal=1., var=.18, rvar=.10, edge=((.62, .62, .62), .18, 1.), ew=(.03, .12), grime=.5, bump='brushed', bs=1., bstr=.04),
    'blued':     dict(base=(.030, .032, .040), rough=.30, metal=.9, var=.2, rvar=.08, edge=((.45, .45, .46), .22, 1.), ew=(.03, .12), grime=.5, bump='fine', bs=1., bstr=.04),
    'polymer':   dict(base=(.030, .031, .032), rough=.62, metal=0., var=.25, rvar=.10, edge=((.075, .075, .075), .45, 0.), ew=(.03, .14), grime=.5, bump='poly', bs=1., bstr=.10),
    'polyod':    dict(base=(.055, .060, .040), rough=.62, metal=0., var=.25, rvar=.10, edge=((.11, .11, .09), .45, 0.), ew=(.03, .14), grime=.5, bump='poly', bs=1., bstr=.10),
    'stipple':   dict(base=(.028, .029, .030), rough=.70, metal=0., var=.25, rvar=.08, edge=((.06, .06, .06), .5, 0.), ew=(.03, .14), grime=.5, bump='stipple', bs=1., bstr=.55),
    'rubber':    dict(base=(.020, .020, .021), rough=.88, metal=0., var=.2, rvar=.05, edge=((.04, .04, .04), .8, 0.), ew=(.04, .2), grime=.4, bump='fine', bs=1., bstr=.15),
    'rubchk':    dict(base=(.022, .022, .023), rough=.85, metal=0., var=.2, rvar=.05, edge=((.04, .04, .04), .7, 0.), ew=(.04, .2), grime=.4, bump='check', bs=1., bstr=.6),
    'polyblk':   dict(base=(.012, .0125, .013), rough=.52, metal=0., var=.22, rvar=.10, edge=((.055, .055, .056), .42, 0.), ew=(.03, .14), grime=.45, bump='poly', bs=1., bstr=.10),
    'gripblk':   dict(base=(.013, .0135, .014), rough=.62, metal=0., var=.2, rvar=.08, edge=((.05, .05, .05), .5, 0.), ew=(.03, .16), grime=.45, bump='check', bs=1.4, bstr=.4),
    'pblack':    dict(base=(.017, .018, .019), rough=.46, metal=.0, var=.25, rvar=.12, edge=((.45, .45, .44), .3, 1.), ew=(.02, .09), grime=.6, bump='paint', bs=1., bstr=.07),
    'pod':       dict(base=(.060, .066, .042), rough=.55, metal=.0, var=.25, rvar=.12, edge=((.40, .40, .38), .3, 1.), ew=(.02, .09), grime=.6, bump='paint', bs=1., bstr=.07),
    'khaki':     dict(base=(.062, .068, .036), rough=.55, metal=.0, var=.22, rvar=.12, edge=((.40, .40, .38), .3, 1.), ew=(.02, .09), grime=.6, bump='paint', bs=1., bstr=.06),
    'wood':      dict(base=(.105, .036, .014), rough=.36, metal=0., var=.0, rvar=.08, edge=((.17, .085, .04), .55, 0.), ew=(.03, .14), grime=.6, bump='wood', bs=1., bstr=.12),
    'webbing':   dict(base=(.045, .050, .030), rough=.92, metal=0., var=.25, rvar=.05, edge=((.07, .075, .05), .9, 0.), ew=(.05, .2), grime=.4, bump='fabric', bs=1., bstr=.35),
    'red':       dict(base=(.30, .015, .012), rough=.45, metal=0., var=.15, rvar=.05, edge=((.40, .08, .06), .35, 0.), ew=(.03, .14), grime=.4, bump='fine', bs=1., bstr=.05),
    'lens':      dict(base=(.004, .006, .012), rough=.04, metal=0., var=.0, rvar=.0, edge=((.004, .006, .012), .04, 0.), ew=(.5, .6), grime=.0, bump='none', bs=1., bstr=0.),
    'brass':     dict(base=(.55, .37, .12), rough=.30, metal=1., var=.2, rvar=.1, edge=((.75, .58, .30), .2, 1.), ew=(.03, .12), grime=.5, bump='fine', bs=1., bstr=.03),
    'copper':    dict(base=(.55, .25, .14), rough=.32, metal=1., var=.2, rvar=.1, edge=((.75, .45, .30), .2, 1.), ew=(.03, .12), grime=.5, bump='fine', bs=1., bstr=.03),
    'white':     dict(base=(.55, .55, .52), rough=.5, metal=0., var=.1, rvar=.05, edge=((.6, .6, .6), .5, 0.), ew=(.5, .6), grime=.3, bump='none', bs=1., bstr=0.),
    'yellow':    dict(base=(.55, .40, .03), rough=.5, metal=0., var=.15, rvar=.05, edge=((.6, .5, .3), .4, 0.), ew=(.03, .12), grime=.4, bump='paint', bs=1., bstr=.03),
}


class NB:
    """tiny node-graph builder"""
    def __init__(self, mat):
        self.nt = mat.node_tree; self.N = self.nt.nodes; self.L = self.nt.links; self.x = 0

    def n(self, t, **kw):
        nd = self.N.new(t); self.x += 1; nd.location = (self.x * 40 % 1600, -(self.x * 40 // 1600) * 300)
        for k, v in kw.items():
            if k.startswith('i_'):
                key = k[2:]; key = int(key) if key.isdigit() else key.replace('_', ' ')
                nd.inputs[key].default_value = v
            else:
                setattr(nd, k, v)
        return nd

    def l(self, a, b):
        self.L.new(a, b)

    def math(self, op, a, b=None, clamp=False):
        nd = self.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): nd.inputs[i].default_value = v
            else: self.l(v, nd.inputs[i])
        return nd.outputs[0]

    def maprange(self, v, a, b, c=0., d=1., clamp=True):
        nd = self.n('ShaderNodeMapRange', clamp=clamp)
        nd.inputs['From Min'].default_value = a; nd.inputs['From Max'].default_value = b
        nd.inputs['To Min'].default_value = c; nd.inputs['To Max'].default_value = d
        self.l(v, nd.inputs['Value']); return nd.outputs['Result']

    def mix(self, fac, a, b, blend='MIX'):
        nd = self.n('ShaderNodeMixRGB', blend_type=blend)
        for sock, v in ((nd.inputs['Fac'], fac), (nd.inputs['Color1'], a), (nd.inputs['Color2'], b)):
            if isinstance(v, (int, float)): sock.default_value = v
            elif isinstance(v, tuple): sock.default_value = (*v, 1) if len(v) == 3 else v
            else: self.l(v, sock)
        return nd.outputs['Color']

    def noise(self, vec, scale, detail=4., rough=.55, dim='3D', distort=0.):
        nd = self.n('ShaderNodeTexNoise', noise_dimensions=dim)
        nd.inputs['Scale'].default_value = scale; nd.inputs['Detail'].default_value = detail
        nd.inputs['Roughness'].default_value = rough; nd.inputs['Distortion'].default_value = distort
        self.l(vec, nd.inputs['Vector']); return nd


def make_material(name, kind, **over):
    R = dict(RECIPES[kind]); R.update(over)
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = NB(m); b.N.clear()
    out = b.n('ShaderNodeOutputMaterial'); out.target = 'ALL'
    tc = b.n('ShaderNodeTexCoord'); obj = tc.outputs['Object']
    # stretched coordinates (grain along the gun axis = Blender Y)
    stretch = b.n('ShaderNodeMapping'); stretch.inputs['Scale'].default_value = (1., .06, 1.); b.l(obj, stretch.inputs['Vector'])
    geo = b.n('ShaderNodeNewGeometry')
    bev = b.n('ShaderNodeBevel', samples=8); bev.inputs['Radius'].default_value = .0016
    # ---- edge mask (curvature from bevel normal) with a broken-up wear pattern
    dot = b.n('ShaderNodeVectorMath', operation='DOT_PRODUCT'); b.l(bev.outputs['Normal'], dot.inputs[0]); b.l(geo.outputs['Normal'], dot.inputs[1])
    curv = b.math('SUBTRACT', 1., dot.outputs['Value'])
    emask = b.maprange(curv, R['ew'][0], R['ew'][1])
    nz_w = b.noise(obj, 90., 6., .65)
    brk = b.maprange(nz_w.outputs['Fac'], .38, .62)
    edge = b.math('MULTIPLY', emask, brk, clamp=True)
    # scratches: thin stretched noise lines on large faces
    scr = b.noise(stretch.outputs['Vector'], 260., 3., .5)
    scr_m = b.maprange(scr.outputs['Fac'], .70, .74)
    nz_big = b.noise(obj, 9., 3., .5)
    scr_m = b.math('MULTIPLY', scr_m, b.maprange(nz_big.outputs['Fac'], .55, .7), clamp=True)
    wear = b.math('MAXIMUM', edge, b.math('MULTIPLY', scr_m, .55))
    # ---- cavity grime (AO)
    ao_s = b.n('ShaderNodeAmbientOcclusion', samples=12, only_local=False); ao_s.inputs['Distance'].default_value = .012
    grime = b.math('MULTIPLY', b.math('SUBTRACT', 1., ao_s.outputs['AO']), R['grime'], clamp=True)
    ao_b = b.n('ShaderNodeAmbientOcclusion', samples=16, only_local=False); ao_b.inputs['Distance'].default_value = .035
    ao_out = b.maprange(ao_b.outputs['AO'], 0., 1., .18, 1.)
    # ---- base colour variation
    nz_c = b.noise(obj, 30., 5., .6)
    v = b.maprange(nz_c.outputs['Fac'], .3, .7, 1 - R['var'], 1 + R['var'])
    base = R['base']
    if R['bump'] == 'wood':
        wv = b.n('ShaderNodeTexWave', wave_type='BANDS', bands_direction='X', wave_profile='SIN')
        wv.inputs['Scale'].default_value = 14.; wv.inputs['Distortion'].default_value = 9.; wv.inputs['Detail'].default_value = 3.
        wv.inputs['Detail Scale'].default_value = 2.; b.l(stretch.outputs['Vector'], wv.inputs['Vector'])
        fine = b.noise(stretch.outputs['Vector'], 220., 6., .6)
        g = b.math('MULTIPLY', wv.outputs['Fac'], fine.outputs['Fac'])
        cr = b.n('ShaderNodeValToRGB'); b.l(g, cr.inputs['Fac'])
        cr.color_ramp.elements[0].position = .05; cr.color_ramp.elements[0].color = (base[0] * .45, base[1] * .38, base[2] * .35, 1)
        cr.color_ramp.elements[1].position = .65; cr.color_ramp.elements[1].color = (base[0] * 1.35, base[1] * 1.3, base[2] * 1.15, 1)
        col = cr.outputs['Color']; grain_h = g
    else:
        col = b.mix(1., (*base, 1), v, 'MULTIPLY')
    col = b.mix(wear, col, (*R['edge'][0], 1))
    gcol = (.012, .011, .009, 1)
    col = b.mix(b.math('MULTIPLY', grime, .8), col, gcol)
    # dust in cavities (lighter, very subtle on dark guns)
    col = b.mix(b.math('MULTIPLY', b.math('MULTIPLY', grime, b.maprange(nz_big.outputs['Fac'], .45, .7)), .35), col, (.09, .085, .075, 1))
    # ---- roughness / metallic
    nz_r = b.noise(obj, 55., 4., .6)
    rr = b.n('ShaderNodeMix', data_type='FLOAT'); b.l(wear, rr.inputs[0])
    b.l(b.maprange(nz_r.outputs['Fac'], .3, .7, R['rough'] - R['rvar'], R['rough'] + R['rvar']), rr.inputs[2]); rr.inputs[3].default_value = R['edge'][1]
    rough = b.math('ADD', rr.outputs[0], b.math('MULTIPLY', grime, .25), clamp=True)
    mm = b.n('ShaderNodeMix', data_type='FLOAT'); b.l(wear, mm.inputs[0]); mm.inputs[2].default_value = R['metal']; mm.inputs[3].default_value = R['edge'][2]
    metal = b.math('MULTIPLY', mm.outputs[0], b.math('SUBTRACT', 1., b.math('MULTIPLY', grime, .5)), clamp=True)
    # ---- bump height
    s = R['bs']; h = None; bstr = R['bstr']; dist = .001
    t = R['bump']
    if t == 'fine':
        h = b.noise(obj, 700. * s, 6., .6).outputs['Fac']
    elif t == 'cast':
        h = b.math('ADD', b.noise(obj, 420. * s, 6., .65).outputs['Fac'], b.math('MULTIPLY', b.noise(obj, 90. * s, 3., .5).outputs['Fac'], .5))
    elif t == 'brushed':
        st2 = b.n('ShaderNodeMapping'); st2.inputs['Scale'].default_value = (1., .01, 1.); b.l(obj, st2.inputs['Vector'])
        h = b.noise(st2.outputs['Vector'], 1500. * s, 4., .6).outputs['Fac']
    elif t == 'poly':
        h = b.math('ADD', b.noise(obj, 900. * s, 4., .6).outputs['Fac'], b.math('MULTIPLY', b.noise(obj, 120. * s, 2., .5).outputs['Fac'], .4))
    elif t == 'paint':
        h = b.math('ADD', b.noise(obj, 300. * s, 5., .55).outputs['Fac'], b.math('MULTIPLY', wear, -.6))
        dist = .0012
    elif t == 'stipple':
        vo = b.n('ShaderNodeTexVoronoi', feature='F1', distance='EUCLIDEAN'); vo.inputs['Scale'].default_value = 650. * s; vo.inputs['Randomness'].default_value = .9
        b.l(obj, vo.inputs['Vector'])
        h = b.math('ADD', b.math('POWER', vo.outputs['Distance'], .6), b.math('MULTIPLY', b.noise(obj, 1600., 3., .5).outputs['Fac'], .25))
    elif t == 'check':
        sep = b.n('ShaderNodeSeparateXYZ'); b.l(obj, sep.inputs[0])
        k = 2 * PI / .0022 * s
        a1 = b.math('SINE', b.math('MULTIPLY', b.math('ADD', b.math('ADD', sep.outputs[0], sep.outputs[1]), sep.outputs[2]), k * .7))
        a2 = b.math('SINE', b.math('MULTIPLY', b.math('SUBTRACT', b.math('ADD', sep.outputs[0], sep.outputs[1]), sep.outputs[2]), k * .7))
        h = b.math('MINIMUM', b.math('ABSOLUTE', a1), b.math('ABSOLUTE', a2))
        dist = .0006
    elif t == 'wood':
        h = b.math('ADD', b.math('MULTIPLY', grain_h, .7), b.math('MULTIPLY', b.noise(obj, 600., 4., .6).outputs['Fac'], .2))
        dist = .0006
    elif t == 'fabric':
        sep = b.n('ShaderNodeSeparateXYZ'); b.l(obj, sep.inputs[0])
        w1 = b.math('SINE', b.math('MULTIPLY', b.math('ADD', sep.outputs[0], sep.outputs[1]), 2 * PI / .0016))
        w2 = b.math('SINE', b.math('MULTIPLY', b.math('SUBTRACT', sep.outputs[1], sep.outputs[2]), 2 * PI / .0016))
        h = b.math('ADD', b.math('MULTIPLY', w1, w2), b.math('MULTIPLY', b.noise(obj, 300., 3., .6).outputs['Fac'], .6))
        dist = .0006
    bump = b.n('ShaderNodeBump'); bump.inputs['Strength'].default_value = bstr; bump.inputs['Distance'].default_value = dist
    b.l(bev.outputs['Normal'], bump.inputs['Normal'])
    if h is not None: b.l(h, bump.inputs['Height'])
    else: bump.inputs['Strength'].default_value = 0.
    # ---- shaders
    bsdf = b.n('ShaderNodeBsdfPrincipled')
    b.l(col, bsdf.inputs['Base Color']); b.l(rough, bsdf.inputs['Roughness']); b.l(metal, bsdf.inputs['Metallic'])
    b.l(bump.outputs['Normal'], bsdf.inputs['Normal'])
    emi = b.n('ShaderNodeEmission'); emi.inputs['Strength'].default_value = 1.
    orm = b.n('ShaderNodeCombineColor')
    b.l(ao_out, orm.inputs[0]); b.l(rough, orm.inputs[1]); b.l(metal, orm.inputs[2])
    b.l(bsdf.outputs[0], out.inputs['Surface'])
    m['ch'] = 1
    m['_nodes'] = json.dumps({'col': col.node.name, 'col_sock': col.name, 'orm': orm.name, 'emi': emi.name, 'bsdf': bsdf.name, 'out': out.name})
    return m


def set_channel(m, ch):
    """route a procedural material's output to the given bake channel: 'col' | 'orm' | 'nrm' | 'shade'"""
    info = json.loads(m['_nodes']); N = m.node_tree.nodes; L = m.node_tree.links
    out = N[info['out']]; emi = N[info['emi']]; bsdf = N[info['bsdf']]
    for lk in list(out.inputs['Surface'].links): L.remove(lk)
    for lk in list(emi.inputs['Color'].links): L.remove(lk)
    if ch == 'col':
        L.new(N[info['col']].outputs[info['col_sock']], emi.inputs['Color']); L.new(emi.outputs[0], out.inputs['Surface'])
    elif ch == 'orm':
        L.new(N[info['orm']].outputs[0], emi.inputs['Color']); L.new(emi.outputs[0], out.inputs['Surface'])
    else:
        L.new(bsdf.outputs[0], out.inputs['Surface'])


# ───────────────────────────── the builder ─────────────────────────────
class Gun:
    def __init__(self, gid, lod=0):
        self.id = gid; self.lod = lod; _LOD[0] = lod
        self.items = []          # [obj, group, settings]
        self.cutters = []
        self.mats = {}
        self.anchors = {}        # name -> game xyz
        self.pivots = {}         # part -> game xyz
        self.parent_of = {}      # part -> parent part
        self.notes = []
        self.keep = {}           # part -> material (not baked; e.g. glass / translucent polymer)

    # -- segment count by LOD
    def S(self, n):
        return max(6, int(round(n * .34))) if self.lod else n

    def mat(self, kind):
        if kind not in self.mats:
            self.mats[kind] = make_material('M_' + kind, kind)
        return self.mats[kind]

    def keep_material(self, part, name, color, rough=.25, transmission=.0, ior=1.5, alpha=1.):
        """a simple non-baked glTF material for one whole part (translucent polymer, glass)"""
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
        b.inputs['Transmission Weight'].default_value = transmission; b.inputs['IOR'].default_value = ior
        if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.blend_method = 'BLEND'
        self.keep[part] = m; return m

    def anchor(self, name, xyz):
        self.anchors[name] = [float(v) for v in xyz]

    def part(self, name, pivot, parent=None):
        self.pivots[name] = tuple(pivot)
        if parent: self.parent_of[name] = parent

    # -- object registration
    def _reg(self, name, me, mat, part, bevel, seg, angle, smooth=True):
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        if part == '__cut__':
            self.cutters.append(ob); ob.hide_render = True; return ob
        me.materials.append(self.keep[part] if part in self.keep else self.mat(mat))
        for p in me.polygons: p.use_smooth = smooth
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(angle)
        self.items.append([ob, part, dict(bevel=bevel, seg=seg, angle=angle, cuts=[])])
        return ob

    def _bm_obj(self, name, bm, mat, part, bevel, seg, angle, smooth=True):
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        return self._reg(name, me, mat, part, bevel, seg, angle, smooth)

    def cut(self, target, cutter):
        for it in self.items:
            if it[0] is target: it[2]['cuts'].append(cutter); return
        raise KeyError(target.name)

    # -- frames
    @staticmethod
    def _frame(a, b):
        """basis for a lathe whose local z runs from game point a toward b"""
        a = Vector(a); w = (Vector(b) - a); L = w.length; w.normalize()
        up = Vector((0, 1, 0)) if abs(w.y) < .9 else Vector((1, 0, 0))
        u = up.cross(w).normalized(); v = w.cross(u)
        return a, u, v, w, L

    # -- primitives ---------------------------------------------------------
    def lathe(self, name, prof, mat, c=(0., 0.), seg=24, part=None, loop=False, rfn=None, phase=None,
              bevel=.0006, bseg=1, angle=34, axis=None, smooth=True):
        """Solid of revolution. prof = [(z, r), ...] along +Z through (c.x, c.y) or along axis=(a, b) (z measured from a).
        r == 0 -> pole vertex. loop=True joins the last ring to the first (hollow tubes: outer then inner radii)."""
        seg = self.S(seg)
        if self.lod and not loop and len(prof) > 3: prof = dp_simplify(list(prof), .0025)
        if phase is None: phase = PI / seg
        if axis is None:
            O = Vector((c[0], c[1], 0.)); U = Vector((1, 0, 0)); V = Vector((0, 1, 0)); W = Vector((0, 0, 1))
        else:
            O, U, V, W, _ = self._frame(*axis)
        bm = bmesh.new(); rings = []
        for (z, r) in prof:
            if r <= 1e-7:
                p = O + W * z; rings.append([bm.verts.new(gv(*p))]); continue
            ring = []
            for i in range(seg):
                t = phase + 2 * PI * i / seg
                rr = rfn(t, z, r) if rfn else r
                p = O + U * (rr * math.cos(t)) + V * (rr * math.sin(t)) + W * z
                ring.append(bm.verts.new(gv(*p)))
            rings.append(ring)

        def bridge(A, B):
            if len(A) == 1 and len(B) == 1: return
            if len(A) == 1:
                for i in range(seg): bm.faces.new((A[0], B[i], B[(i + 1) % seg]))
            elif len(B) == 1:
                for i in range(seg): bm.faces.new((A[i], A[(i + 1) % seg], B[0]))
            else:
                for i in range(seg):
                    j = (i + 1) % seg; bm.faces.new((A[i], A[j], B[j], B[i]))
        for i in range(len(rings) - 1): bridge(rings[i], rings[i + 1])
        if loop: bridge(rings[-1], rings[0])
        else:
            if len(rings[0]) > 1: bm.faces.new(rings[0])
            if len(rings[-1]) > 1: bm.faces.new(rings[-1][::-1])
        return self._bm_obj(name, bm, mat, part, bevel, bseg, angle, smooth)

    def tube(self, name, z0, z1, r, mat, c=(0., 0.), seg=24, rin=None, **kw):
        if rin: return self.lathe(name, [(z0, rin), (z0, r), (z1, r), (z1, rin)], mat, c=c, seg=seg, loop=True, **kw)
        return self.lathe(name, [(z0, r), (z1, r)], mat, c=c, seg=seg, **kw)

    def cyl(self, name, a, b, r, mat, seg=12, r1=None, **kw):
        L = (Vector(b) - Vector(a)).length
        return self.lathe(name, [(0., r), (L, r if r1 is None else r1)], mat, seg=seg, axis=(a, b), **kw)

    def prism(self, name, pts, d0, d1, mat, plane='zy', part=None, bevel=.0008, bseg=1, angle=34, smooth=True, taper=None):
        """Extrude a closed 2D polygon. plane 'zy': pts=(z,y), extruded along x from d0 to d1;
        'xy': pts=(x,y) along z; 'xz': pts=(x,z) along y. taper=(s0,s1) scales the polygon about its centroid at each end."""
        def P(u, v, d):
            if plane == 'zy': return gv(d, v, u)
            if plane == 'xy': return gv(u, v, d)
            return gv(u, d, v)
        cu = sum(p[0] for p in pts) / len(pts); cv = sum(p[1] for p in pts) / len(pts)
        def sc(p, s): return (cu + (p[0] - cu) * s, cv + (p[1] - cv) * s)
        s0, s1 = taper if taper else (1., 1.)
        bm = bmesh.new()
        A = [bm.verts.new(P(*sc(p, s0), d0)) for p in pts]; B = [bm.verts.new(P(*sc(p, s1), d1)) for p in pts]
        n = len(pts)
        bm.faces.new(A); bm.faces.new(B[::-1])
        for i in range(n):
            j = (i + 1) % n; bm.faces.new((A[i], A[j], B[j], B[i]))
        return self._bm_obj(name, bm, mat, part, bevel, bseg, angle, smooth)

    def box(self, name, c, size, mat, r=0.0, **kw):
        """axis-aligned box (game coords), optional rounded vertical-section corners r (in the zy plane)"""
        x, y, z = c; sx, sy, sz = size
        pts = rrect(z - sz / 2, z + sz / 2, y - sy / 2, y + sy / 2, r, 2) if r > 0 else [(z - sz / 2, y - sy / 2), (z + sz / 2, y - sy / 2), (z + sz / 2, y + sy / 2), (z - sz / 2, y + sy / 2)]
        return self.prism(name, pts, x - sx / 2, x + sx / 2, mat, 'zy', **kw)

    def loft(self, name, secs, mat, part=None, bevel=.0006, bseg=1, angle=34, smooth=True, cap=True):
        """loft between closed sections of equal vertex count; secs = list of lists of game xyz points"""
        bm = bmesh.new(); R = [[bm.verts.new(gv(*p)) for p in s] for s in secs]; n = len(secs[0])
        for a, b in zip(R[:-1], R[1:]):
            for i in range(n):
                j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
        if cap: bm.faces.new(R[0]); bm.faces.new(R[-1][::-1])
        return self._bm_obj(name, bm, mat, part, bevel, bseg, angle, smooth)

    def vloft(self, name, rows, mat, n=16, ex=.35, part=None, **kw):
        """vertical loft of superellipse sections (grips, magazines). rows = [(y, halfW_x, halfD_z, xOff, zOff)]"""
        n = self.S(n) if self.lod else n
        secs = []
        for r in rows:
            y, hw, hd = r[0], r[1], r[2]; xo = r[3] if len(r) > 3 else 0.; zo = r[4] if len(r) > 4 else 0.
            s = []
            for i in range(n):
                t = 2 * PI * i / n + PI / n; c, sn = math.cos(t), math.sin(t)
                s.append((xo + hw * math.copysign(abs(c) ** ex, c), y, zo + hd * math.copysign(abs(sn) ** ex, sn)))
            secs.append(s)
        return self.loft(name, secs, mat, part=part, **kw)

    def zloft(self, name, rows, mat, n=16, ex=.35, part=None, **kw):
        """loft along Z of superellipse sections: rows = [(z, halfW, halfH, yC, xOff)]"""
        n = self.S(n) if self.lod else n
        secs = []
        for r in rows:
            z, hw, hh, yc = r[0], r[1], r[2], r[3]; xo = r[4] if len(r) > 4 else 0.
            e = r[5] if len(r) > 5 else ex
            s = []
            for i in range(n):
                t = 2 * PI * i / n + PI / n; c, sn = math.cos(t), math.sin(t)
                s.append((xo + hw * math.copysign(abs(c) ** e, c), yc + hh * math.copysign(abs(sn) ** e, sn), z))
            secs.append(s)
        return self.loft(name, secs, mat, part=part, **kw)

    def sweep(self, name, pts, r, mat, seg=10, smooth=True, part=None, ext=0., res=8, bevel=0., angle=40, tilt=0.):
        """tube along a 3D path (game points). Bezier (auto handles) when smooth, else polyline with mitred corners."""
        cu = bpy.data.curves.new(name + '_cu', 'CURVE'); cu.dimensions = '3D'
        cu.bevel_mode = 'ROUND'; cu.bevel_depth = r; cu.bevel_resolution = max(0, self.S(seg) // 4 - 1); cu.extrude = ext
        cu.use_fill_caps = True; cu.resolution_u = max(2, res if not self.lod else res // 3)
        if smooth:
            sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
            for bp, p in zip(sp.bezier_points, pts):
                bp.co = gv(*p); bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.tilt = tilt
        else:
            sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
            for q, p in zip(sp.points, pts): q.co = (*gv(*p), 1.); q.tilt = tilt
        tmp = bpy.data.objects.new(name + '_tmp', cu); bpy.context.collection.objects.link(tmp)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
        bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
        me.name = name
        return self._reg(name, me, mat, part, bevel, 1, angle, smooth=True)

    def torus(self, name, c, R, r, mat, axis='z', seg=24, rseg=8, part=None, **kw):
        seg = self.S(seg); rseg = max(4, self.S(rseg)) if self.lod else rseg
        bm = bmesh.new(); rings = []
        for i in range(seg):
            a = 2 * PI * i / seg; ring = []
            for j in range(rseg):
                b = 2 * PI * j / rseg
                p = [(R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)]
                if axis == 'z': q = (p[0], p[1], p[2])
                elif axis == 'x': q = (p[2], p[0], p[1])
                else: q = (p[0], p[2], p[1])
                ring.append(bm.verts.new(gv(c[0] + q[0], c[1] + q[1], c[2] + q[2])))
            rings.append(ring)
        for i in range(seg):
            A = rings[i]; B = rings[(i + 1) % seg]
            for j in range(rseg):
                k = (j + 1) % rseg; bm.faces.new((A[j], A[k], B[k], B[j]))
        return self._bm_obj(name, bm, mat, part, kw.get('bevel', 0.), 2, 40)

    def band(self, name, pts, hw, hh, mat, n=60, sec=12, ex=.3, rib=None, part=None, up=(1, 0, 0), **kw):
        """loft a superellipse section (half sizes hw along 'up', hh across) along a Catmull-Rom path of game points.
        rib(s, t) -> scale factor (s = arc fraction 0..1) for corrugated chutes."""
        P = [Vector(p) for p in pts]
        if self.lod: n = max(6, n // 4); sec = 8
        def cr(i, t):
            p0 = P[max(i - 1, 0)]; p1 = P[i]; p2 = P[min(i + 1, len(P) - 1)]; p3 = P[min(i + 2, len(P) - 1)]
            return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
        S = []
        for k in range(n + 1):
            u = k / n * (len(P) - 1); i = min(int(u), len(P) - 2); S.append(cr(i, u - i))
        side = Vector(up); secs = []
        for k, p in enumerate(S):
            tng = (S[min(k + 1, n)] - S[max(k - 1, 0)]).normalized()
            side = (side - tng * side.dot(tng)).normalized(); nrm = tng.cross(side)
            f = rib(k / n) if rib else 1.
            s = []
            for i in range(sec):
                t = 2 * PI * i / sec + PI / sec; c, sn = math.cos(t), math.sin(t)
                a = hw * f * math.copysign(abs(c) ** ex, c); b2 = hh * f * math.copysign(abs(sn) ** ex, sn)
                q = p + side * a + nrm * b2; s.append((q.x, q.y, q.z))
            secs.append(s)
        return self.loft(name, secs, mat, part=part, **kw)

    def screw(self, name, c, normal, r, mat='steel', part=None, h=.0012, slot=True):
        """a small screw/pin head sitting on a surface: c = game point on the surface, normal = game direction"""
        if self.lod: return None
        n = Vector(normal).normalized(); a = Vector(c) - n * .0005; b = Vector(c) + n * h
        return self.lathe(name, [(0., r), (h * .55, r), (h + .0005, r * .7), (h + .0005, 0.)], mat, seg=10, axis=(a, b), part=part, bevel=0.)

    # ───────────────────────────── finishing ─────────────────────────────
    def finish(self):
        """apply cutters/bevel/weighted normals, join per group, set pivots, parent under root"""
        allobs = [it[0] for it in self.items] + self.cutters
        bpy.ops.object.select_all(action='DESELECT')
        for ob in allobs: ob.select_set(True)
        bpy.context.view_layer.objects.active = allobs[0]
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.002, area_weight=0., correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        groups = {}
        for ob, part, st in self.items:
            for c in st['cuts']:
                m = ob.modifiers.new('cut', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = c
            if st['bevel'] and not self.lod:
                m = ob.modifiers.new('bev', 'BEVEL'); m.width = st['bevel']; m.segments = st['seg']
                m.limit_method = 'ANGLE'; m.angle_limit = math.radians(st['angle']); m.harden_normals = True
                m.miter_outer = 'MITER_ARC'; m.use_clamp_overlap = True
            if not self.lod:
                m = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 50; m.mode = 'FACE_AREA_WITH_ANGLE'
            m = ob.modifiers.new('tri', 'TRIANGULATE'); m.min_vertices = 5; m.keep_custom_normals = True; m.ngon_method = 'BEAUTY'
            groups.setdefault(part or 'body', []).append(ob)
        dg = bpy.context.evaluated_depsgraph_get(); dg.update()
        for ob, part, st in self.items:
            if not ob.modifiers: continue
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
            old = ob.data; ob.modifiers.clear(); ob.data = me; bpy.data.meshes.remove(old)
        for c in self.cutters:
            bpy.data.objects.remove(c, do_unlink=True)
        stats = []
        for ob, part, st in self.items:
            ob.data.calc_loop_triangles(); stats.append((len(ob.data.loop_triangles), ob.name))
        stats.sort(reverse=True); self.obj_tris = stats
        log('top tris', ' '.join('%s:%d' % (n, t) for t, n in stats[:18]))
        root = bpy.data.objects.new(self.id, None); bpy.context.collection.objects.link(root)
        root.empty_display_size = .05
        self.root = root; self.meshes = {}
        # every moving part = an EMPTY "part_<name>" at its pivot (the node the game rotates/translates) with the mesh
        # as an identity child "<name>_mesh" — gltf-transform quantization may rewrite mesh-node TRS, never the empty's.
        self.nodes = {}
        for g, obs in groups.items():
            ob0 = obs[0]
            if len(obs) > 1:
                with bpy.context.temp_override(active_object=ob0, selected_editable_objects=obs, selected_objects=obs):
                    bpy.ops.object.join()
            pv = gv(*self.pivots.get(g, (0, 0, 0)))
            if g == 'body':
                ob0.name = self.id + '_body'; ob0.data.name = ob0.name; ob0.parent = root
            else:
                ob0.name = g + '_mesh'; ob0.data.name = ob0.name
                ob0.data.transform(Matrix.Translation(-pv)); ob0.location = (0, 0, 0)
                e = bpy.data.objects.new('part_' + g, None); bpy.context.collection.objects.link(e)
                e.empty_display_size = .02; e.location = pv; ob0.parent = e; self.nodes[g] = e
            self.meshes[g] = ob0
        for g, e in self.nodes.items():
            par = self.parent_of.get(g)
            if par and par in self.nodes:
                P = self.nodes[par]; e.parent = P; e.location = e.location - P.location
            else:
                e.parent = root
        for nm, p in self.anchors.items():
            e = bpy.data.objects.new('anchor_' + nm, None); bpy.context.collection.objects.link(e)
            e.empty_display_size = .01; e.location = gv(*p); e.parent = root
        bpy.context.view_layer.update()

    def tris(self):
        t = 0
        for ob in self.meshes.values():
            ob.data.calc_loop_triangles(); t += len(ob.data.loop_triangles)
        return t

    # -- UV atlas for all meshes together
    def unwrap(self):
        obs = [ob for k, ob in self.meshes.items() if k not in self.keep]
        bpy.ops.object.select_all(action='DESELECT')
        for ob in obs: ob.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.average_islands_scale()
        bpy.ops.uv.pack_islands(rotate=True, margin=.004)
        bpy.ops.object.mode_set(mode='OBJECT')

    # -- bake procedural materials into one texture set
    def bake(self, res=1024, samples=16, tag=''):
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
        sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.render.bake.margin = max(4, res // 128); sc.render.bake.margin_type = 'EXTEND'
        sc.render.threads_mode = 'AUTO'
        obs = [ob for k, ob in self.meshes.items() if k not in self.keep]
        bpy.ops.object.select_all(action='DESELECT')
        for ob in obs: ob.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        imgs = {}
        for ch, cs in (('col', 'sRGB'), ('orm', 'Non-Color'), ('nrm', 'Non-Color')):
            img = bpy.data.images.new('%s%s_%s' % (self.id, tag, ch), res, res, alpha=False)
            img.colorspace_settings.name = cs
            if ch == 'nrm': img.generated_color = (.5, .5, 1., 1.)
            imgs[ch] = img
        mats = [m for k, m in self.mats.items() if not k.startswith('keep_')]
        for ch in ('col', 'orm', 'nrm'):
            for m in mats:
                set_channel(m, ch)
                N = m.node_tree.nodes
                tn = N.get('BAKE_IMG') or N.new('ShaderNodeTexImage'); tn.name = 'BAKE_IMG'; tn.image = imgs[ch]
                N.active = tn; tn.select = True
            t0 = time.time()
            if ch == 'nrm': bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', use_clear=True, margin=sc.render.bake.margin)
            else: bpy.ops.object.bake(type='EMIT', use_clear=True, margin=sc.render.bake.margin)
            log('bake', ch, res, '%.1fs' % (time.time() - t0))
            p = os.path.join(ROOT, 'tex', imgs[ch].name + '.png')
            imgs[ch].filepath_raw = p; imgs[ch].file_format = 'PNG'; imgs[ch].save()
        for m in mats: set_channel(m, 'shade')
        self.imgs = imgs
        return imgs

    def final_material(self):
        m = bpy.data.materials.new(self.id + '_pbr'); m.use_nodes = True
        b = NB(m); b.N.clear()
        out = b.n('ShaderNodeOutputMaterial'); bsdf = b.n('ShaderNodeBsdfPrincipled')
        tc = b.n('ShaderNodeTexImage', image=self.imgs['col']); to = b.n('ShaderNodeTexImage', image=self.imgs['orm']); tnm = b.n('ShaderNodeTexImage', image=self.imgs['nrm'])
        sep = b.n('ShaderNodeSeparateColor'); nm = b.n('ShaderNodeNormalMap')
        b.l(tc.outputs['Color'], bsdf.inputs['Base Color']); b.l(to.outputs['Color'], sep.inputs[0])
        b.l(sep.outputs[1], bsdf.inputs['Roughness']); b.l(sep.outputs[2], bsdf.inputs['Metallic'])
        b.l(tnm.outputs['Color'], nm.inputs['Color']); b.l(nm.outputs['Normal'], bsdf.inputs['Normal'])
        # glTF occlusion (R of the same ORM image) via the exporter's custom group node
        ng = bpy.data.node_groups.get('glTF Material Output')
        if ng is None:
            ng = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
            ng.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        gn = b.n('ShaderNodeGroup'); gn.node_tree = ng
        b.l(sep.outputs[0], gn.inputs['Occlusion'])
        b.l(bsdf.outputs[0], out.inputs['Surface'])
        for k, ob in self.meshes.items():
            if k in self.keep:
                me = ob.data; me.materials.clear(); me.materials.append(self.keep[k]); continue
            me = ob.data; me.materials.clear(); me.materials.append(m)
            for p in me.polygons: p.material_index = 0
        self.final = m
        return m

    def export(self, path):
        bpy.ops.object.select_all(action='DESELECT')
        self.root.select_set(True)
        for ob in self.root.children_recursive: ob.select_set(True)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                                  export_tangents=True, export_image_format='AUTO', export_cameras=False, export_lights=False,
                                  export_extras=False, export_animations=False)
        return os.path.getsize(path)


# ───────────────────────────── preview render ─────────────────────────────
def studio_preview(gun, path, w=960, h=540, samples=96, view='34'):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.cycles.use_denoising = False          # this Blender build has no OpenImageDenoise
    sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .006
    sc.cycles.filter_width = 1.2; sc.cycles.max_bounces = 6
    try:
        sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        try: sc.view_settings.view_transform = 'Filmic'
        except Exception: pass
    sc.view_settings.exposure = -0.35
    # bounds of the gun (Blender coords)
    mn = Vector((1e9, 1e9, 1e9)); mx = -mn
    for ob in gun.meshes.values():
        for c in ob.bound_box:
            p = ob.matrix_world @ Vector(c); mn = Vector(map(min, mn, p)); mx = Vector(map(max, mx, p))
    ctr = (mn + mx) / 2; size = (mx - mn).length
    # world: soft studio gradient (bright top, dark floor)
    wd = bpy.data.worlds.new('studio'); sc.world = wd; wd.use_nodes = True
    b = NB(wd); b.N.clear()
    out = b.n('ShaderNodeOutputWorld'); bg = b.n('ShaderNodeBackground'); tc = b.n('ShaderNodeTexCoord')
    sep = b.n('ShaderNodeSeparateXYZ'); b.l(tc.outputs['Generated'], sep.inputs[0])
    cr = b.n('ShaderNodeValToRGB'); b.l(sep.outputs[2], cr.inputs['Fac'])
    cr.color_ramp.elements[0].position = .42; cr.color_ramp.elements[0].color = (.035, .037, .04, 1)
    cr.color_ramp.elements[1].position = .62; cr.color_ramp.elements[1].color = (.55, .57, .6, 1)
    b.l(cr.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = .35; b.l(bg.outputs[0], out.inputs[0])
    # floor
    bpy.ops.mesh.primitive_plane_add(size=20, location=(ctr.x, ctr.y, mn.z - .002))
    fl = bpy.context.active_object; fm = bpy.data.materials.new('floor'); fm.use_nodes = True
    fb = fm.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (.035, .036, .038, 1); fb.inputs['Roughness'].default_value = .55
    fl.data.materials.append(fm)
    # softboxes
    def area(name, loc, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size; ld.color = color; ld.shape = 'RECTANGLE'; ld.size_y = size * .5
        lo = bpy.data.objects.new(name, ld); sc.collection.objects.link(lo); lo.location = loc
        d = (ctr - Vector(loc)); lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return lo
    k = max(size, .3)
    area('key', ctr + Vector((-1.2, -0.9, 1.6)) * k, 260 * k * k, 1.6 * k)
    area('fill', ctr + Vector((1.4, -1.2, .5)) * k, 70 * k * k, 2.0 * k, (.9, .95, 1.))
    area('rim', ctr + Vector((.3, 1.8, 1.0)) * k, 220 * k * k, 1.2 * k, (1., .97, .92))
    area('top', ctr + Vector((0, 0, 2.2)) * k, 90 * k * k, 2.5 * k)
    # camera: 3/4 from the gun's right-front (Blender -X side), slightly above
    cd = bpy.data.cameras.new('cam'); cd.lens = 70; cd.sensor_width = 36
    cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    if view == '34':
        dirv = Vector((-.78, -.42, .40)).normalized()
    elif view == 'side':
        dirv = Vector((-1, -.02, .12)).normalized()
    else:
        dirv = Vector(view).normalized()
    dist = size * 1.85 * (50 / 70) * 1.6
    cam.location = ctr + dirv * dist
    cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = path
    t0 = time.time(); bpy.ops.render.render(write_still=True); log('preview', path, '%.1fs' % (time.time() - t0))


# ───────────────────────────── compression + manifest ─────────────────────────────
def compress(raw, out, normal_q=95, q=85):
    t1 = raw + '.t1.glb'; t2 = raw + '.t2.glb'
    def run(*a):
        r = subprocess.run([GT, *a], capture_output=True, text=True)
        if r.returncode: log('gltf-transform FAIL', a, r.stdout[-800:], r.stderr[-800:]); raise SystemExit(1)
    run('webp', raw, t1, '--slots', 'normalTexture', '--quality', str(normal_q))
    run('webp', t1, t2, '--formats', 'png', '--quality', str(q))
    run('meshopt', t2, out, '--level', 'high')
    for f in (t1, t2): os.remove(f)
    return os.path.getsize(out)


def manifest_update(entry):
    p = os.path.join(ROOT, 'manifest.json')
    data = []
    if os.path.exists(p):
        try: data = json.load(open(p))
        except Exception: data = []
    data = [e for e in data if e.get('id') != entry['id']] + [entry]
    order = ['m134', 'k14', 'rpg7', 'rpg7r', 'k2', 'tscope', 'k5', 'akm', 'syr', 'radio', 'k2c1', 'k2c', 'k2a', 'k7', 'm16', 'aug', 'bds', 'knife', 'nade', 'molo', 'cuff', 'hook', 'rope', 'fist']
    data.sort(key=lambda e: order.index(e['id']) if e['id'] in order else 99)
    with open(p, 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(e, separators=(',', ':')) for e in data) + '\n]\n')


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)


def run(gid, build, res=1024, res1=512, notes='', preview=True, extra=None):
    """full pipeline for one gun; build(g) fills a Gun (respecting g.lod)"""
    T0 = time.time(); argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    fast = 'fast' in argv            # fast = skip LOD1/compress (preview iteration)
    res = int(os.environ.get('GUN_RES', res))
    if 'lod1' in argv:               # rebuild only the LOD1 glb, then refresh the manifest entry from the glb files
        reset(); g1 = Gun(gid, 1); build(g1); g1.finish(); log('tris1', g1.tris())
        g1.unwrap(); g1.bake(res=res1, samples=8, tag='_lod1'); g1.final_material()
        raw1 = os.path.join(ROOT, 'raw', gid + '_lod1.glb'); g1.export(raw1); compress(raw1, os.path.join(ROOT, 'glb', gid + '_lod1.glb'), normal_q=90, q=80)
        sys.path.insert(0, os.path.join(ROOT, 'tools')); import manifest_glb
        e = manifest_glb.entry(gid)
        if extra: e.update(extra)
        manifest_update(e); log('DONE lod1', gid, e['tris1']); return
    reset(); g = Gun(gid, 0); build(g); g.finish()
    tris0 = g.tris(); log('tris0', tris0)
    g.unwrap(); g.bake(res=res, samples=int(os.environ.get('GUN_SPP', 16)))
    g.final_material()
    raw = os.path.join(ROOT, 'raw', gid + '.glb'); out = os.path.join(ROOT, 'glb', gid + '.glb')
    g.export(raw)
    by = compress(raw, out) if not fast else os.path.getsize(raw)
    log('glb', out, by)
    anchors = dict(g.anchors); parts = sorted('part_' + p for p in g.meshes if p != 'body')
    pivots = {'part_' + k: [round(v, 4) for v in g.pivots[k]] for k in g.pivots if k in g.meshes}
    if preview:
        studio_preview(g, os.path.join(ROOT, 'preview', gid + '.png'), samples=int(os.environ.get('GUN_PSPP', 96)))
    tris1 = None; f1 = None
    if not fast:
        reset(); g1 = Gun(gid, 1); build(g1); g1.finish(); tris1 = g1.tris(); log('tris1', tris1)
        g1.unwrap(); g1.bake(res=res1, samples=8, tag='_lod1'); g1.final_material()
        raw1 = os.path.join(ROOT, 'raw', gid + '_lod1.glb'); f1 = gid + '_lod1.glb'
        g1.export(raw1); compress(raw1, os.path.join(ROOT, 'glb', f1), normal_q=90, q=80)
        entry = dict(id=gid, file='glb/%s.glb' % gid, lod1='glb/' + f1, tris0=tris0, tris1=tris1, bytes=by,
                     bytes1=os.path.getsize(os.path.join(ROOT, 'glb', f1)),
                     anchors={k: [round(v, 4) for v in p] for k, p in anchors.items()}, parts=parts, pivots=pivots, notes=notes)
        if extra: entry.update(extra)
        manifest_update(entry)
    log('DONE', gid, 'tris0', tris0, 'tris1', tris1, 'bytes', by, '%.0fs' % (time.time() - T0))


# ───────────────────────────── shared parts ─────────────────────────────
def picatinny(g, name, z0, z1, y0, mat='anod', hw=.0106, part=None, x=0.):
    """MIL-STD-1913 rail: dovetail base from y0 (bottom) + teeth every 10 mm (5.2 mm slots). Top = y0 + .012."""
    base = [(x - .0085, y0), (x + .0085, y0), (x + .0085, y0 + .0035), (x + hw, y0 + .0062), (x + hw, y0 + .0072), (x + .0082, y0 + .0088),
            (x - .0082, y0 + .0088), (x - hw, y0 + .0072), (x - hw, y0 + .0062), (x - .0085, y0 + .0035)]
    g.prism(name, base, z0, z1, mat, plane='xy', part=part, bevel=.0003)
    if g.lod:
        g.box(name + '_t', (x, y0 + .0104, (z0 + z1) / 2), (.0156, .0032, z1 - z0 - .002), mat, part=part, bevel=0.); return
    z = z0 + .0026; k = 0
    tooth = [(x - .0078, y0 + .0086), (x + .0078, y0 + .0086), (x + .0078, y0 + .0110), (x + .0068, y0 + .012), (x - .0068, y0 + .012), (x - .0078, y0 + .0110)]
    while z + .0048 <= z1 - .001:
        g.prism('%s_t%d' % (name, k), tooth, z, z + .0048, mat, plane='xy', part=part, bevel=.00025); z += .01; k += 1
