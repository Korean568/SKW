"""lib_mats.py — procedural PBR material library (Cycles node networks) for the base kit.

Each material is a Python function fn(b, c) -> dict(color, rough, metal, height, emit, alpha, ao) built
with the tiny node DSL `NB`.  The same function is evaluated in two coordinate contexts:
  * atlas: c.P = world position (Blender metres), c.UV = 'uvm' metre UVs, c.H = height above ground,
           c.ao()/c.edge() = Cycles AO-node cavity / convex-edge masks (dirt in creases, chipped edges)
  * tile : c.P/c.W = 4D torus mapping of the 0..1 plane UV (perfectly seamless 4D noise),
           c.UV = (u*Tu, v*Tv) metres; H/ao/edge are constants.  Periodic patterns use periods dividing T.
The tile mode is baked once per material into ../tex/<name>_{basecolor,normal,orm}.png (1024²).
Colours: written as sRGB hex-ish tuples and converted to linear (srgb()).
"""
import bpy, math, os, json
import lib_base as LB

PI = math.pi
SPECS = {}
OUTS = {}            # material name -> output sockets (for bake rerouting)
_IMG = {}

def srgb(c):
    return tuple(((x / 255.0) if x > 1.0 else x) ** 2.2 for x in c[:3])

def reg(name, fn=None, **kw):
    kw['fn'] = fn; SPECS[name] = kw

def spec(name):
    n = name[2:] if name.startswith(('F_', 'P_')) else name
    return SPECS.get(n, {})


# ------------------------------------------------------------------------- node DSL
class NB:
    def __init__(self, mat):
        self.m = mat; self.nt = mat.node_tree; self.N = self.nt.nodes; self.L = self.nt.links; self.x = 0
    def node(self, t, **props):
        n = self.N.new(t); self.x += 1; n.location = (-200 - (self.x % 40) * 40, (self.x // 40) * -300)
        for k, v in props.items(): setattr(n, k, v)
        return n
    def link(self, a, b): self.L.new(a, b)
    def s(self, v):
        """socket or constant -> socket"""
        if isinstance(v, (int, float)):
            n = self.node('ShaderNodeValue'); n.outputs[0].default_value = float(v); return n.outputs[0]
        if isinstance(v, tuple) and len(v) in (3, 4):
            n = self.node('ShaderNodeRGB'); n.outputs[0].default_value = (v[0], v[1], v[2], 1); return n.outputs[0]
        return v
    def inp(self, sock, v):
        if isinstance(v, (int, float)): sock.default_value = float(v)
        elif isinstance(v, tuple):
            if len(sock.default_value) == 4 and len(v) == 3: sock.default_value = (v[0], v[1], v[2], 1)
            else: sock.default_value = v
        else: self.link(v, sock)
    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        n = self.node('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.inp(n.inputs[0], a); self.inp(n.inputs[1], b)
        if len(n.inputs) > 2: self.inp(n.inputs[2], c)
        return n.outputs[0]
    def add(self, a, b): return self.math('ADD', a, b)
    def sub(self, a, b): return self.math('SUBTRACT', a, b)
    def mul(self, a, b, clamp=False): return self.math('MULTIPLY', a, b, clamp=clamp)
    def madd(self, a, b, c): return self.math('MULTIPLY_ADD', a, b, c)
    def fract(self, a): return self.math('FRACT', a)
    def absf(self, a): return self.math('ABSOLUTE', a)
    def sin(self, a): return self.math('SINE', a)
    def mn(self, a, b): return self.math('MINIMUM', a, b)
    def mx(self, a, b): return self.math('MAXIMUM', a, b)
    def pw(self, a, b): return self.math('POWER', a, b)
    def floor(self, a): return self.math('FLOOR', a)
    def clamp(self, a): return self.math('ADD', a, 0.0, clamp=True)
    def inv(self, a): return self.math('SUBTRACT', 1.0, a)
    def mr(self, x, a, b, c=0.0, d=1.0, smooth=True):
        n = self.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR', clamp=True)
        self.inp(n.inputs['Value'], x); n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = b
        n.inputs['To Min'].default_value = c; n.inputs['To Max'].default_value = d
        return n.outputs['Result']
    def lerpf(self, f, a, b):
        n = self.node('ShaderNodeMix', data_type='FLOAT', clamp_factor=True)
        self.inp(n.inputs[0], f); self.inp(n.inputs[2], a); self.inp(n.inputs[3], b); return n.outputs[0]
    def mix(self, f, A, B, blend='MIX'):
        n = self.node('ShaderNodeMix', data_type='RGBA', blend_type=blend, clamp_factor=True)
        self.inp(n.inputs[0], f); self.inp(n.inputs[6], A); self.inp(n.inputs[7], B); return n.outputs[2]
    def cmul(self, A, f):
        return self.mix(1.0, A, self.gray(f) if not isinstance(f, tuple) else f, 'MULTIPLY')
    def gray(self, f):
        n = self.node('ShaderNodeCombineColor'); self.inp(n.inputs[0], f); self.inp(n.inputs[1], f); self.inp(n.inputs[2], f); return n.outputs[0]
    def ramp(self, f, stops):
        n = self.node('ShaderNodeValToRGB'); cr = n.color_ramp
        while len(cr.elements) < len(stops): cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p; cc = srgb(c) if max(c[:3]) > 1.0 or len(c) == 3 else c; e.color = (cc[0], cc[1], cc[2], 1)
        self.inp(n.inputs[0], f); return n.outputs[0]
    def sep(self, v):
        n = self.node('ShaderNodeSeparateXYZ'); self.inp(n.inputs[0], v); return n.outputs[0], n.outputs[1], n.outputs[2]
    def comb(self, x, y, z=0.0):
        n = self.node('ShaderNodeCombineXYZ'); self.inp(n.inputs[0], x); self.inp(n.inputs[1], y); self.inp(n.inputs[2], z); return n.outputs[0]
    def vmul(self, v, s):
        n = self.node('ShaderNodeVectorMath', operation='MULTIPLY'); self.inp(n.inputs[0], v)
        if isinstance(s, tuple): n.inputs[1].default_value = s
        else: self.inp(n.inputs[1], s)
        return n.outputs[0]
    def noise(self, P, W, scale, detail=3.0, rough=0.55, wofs=0.0, distort=0.0):
        n = self.node('ShaderNodeTexNoise', noise_dimensions='4D')
        self.inp(n.inputs['Vector'], P); self.inp(n.inputs['W'], self.add(W, wofs) if wofs else W)
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
        n.inputs['Distortion'].default_value = distort
        return n.outputs['Fac']
    def vor(self, P, W, scale, rand=1.0, wofs=0.0, feature='F1', out='Distance'):
        n = self.node('ShaderNodeTexVoronoi', voronoi_dimensions='4D', feature=feature)
        self.inp(n.inputs['Vector'], P); self.inp(n.inputs['W'], self.add(W, wofs) if wofs else W)
        n.inputs['Scale'].default_value = scale; n.inputs['Randomness'].default_value = rand
        return n.outputs[out] if out != 'Color' else n.outputs['Color']
    def img(self, name, uv=None, nonc=False, extension='REPEAT', interp='Linear'):
        n = self.node('ShaderNodeTexImage'); n.image = load_image(name, nonc); n.extension = extension; n.interpolation = interp
        if uv is not None: self.inp(n.inputs[0], uv)
        return n


class Ctx:
    pass


def load_image(path, nonc=False):
    key = (path, nonc)
    if key in _IMG and _IMG[key].name in bpy.data.images: return _IMG[key]
    p = path if os.path.isabs(path) else os.path.join(LB.TEX, path)
    im = bpy.data.images.load(p, check_existing=True)
    im.colorspace_settings.name = 'Non-Color' if nonc else 'sRGB'
    _IMG[key] = im
    return im


def ctx_atlas(b):
    c = Ctx(); c.mode = 'atlas'
    g = b.node('ShaderNodeNewGeometry')
    c.P = g.outputs['Position']; c.W = b.s(3.7)
    uv = b.node('ShaderNodeUVMap', uv_map='uvm'); c.UV = uv.outputs[0]
    x, y, z = b.sep(c.P); c.H = z; c.Nz = b.sep(g.outputs['Normal'])[2]; c.N = g.outputs['Normal']
    # AO / convex-edge masks: evaluated ONCE by dedicated bake passes ('aoraw', 'edgeraw') into images
    # (AO_<asset>, EDGE_<asset>) that the material then samples with the bake UVs -> colour bakes need 1 spp.
    aon = b.node('ShaderNodeAmbientOcclusion', samples=16, only_local=False); aon.inputs['Distance'].default_value = 0.35
    edn = b.node('ShaderNodeAmbientOcclusion', samples=16, inside=True, only_local=True); edn.inputs['Distance'].default_value = 0.03
    c.aoraw = aon.outputs['AO']; c.edgeraw = edn.outputs['AO']
    aid = K_CUR.id if K_CUR is not None else 'x'
    sz = K_CUR.tex if K_CUR is not None else 1024
    for nm in ('AO_' + aid, 'EDGE_' + aid):
        if nm not in bpy.data.images:
            im = bpy.data.images.new(nm, sz, sz); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (1, 1, 1, 1)
    buv = b.node('ShaderNodeUVMap', uv_map='bake')
    ai = b.node('ShaderNodeTexImage'); ai.image = bpy.data.images['AO_' + aid]; b.link(buv.outputs[0], ai.inputs[0])
    ei = b.node('ShaderNodeTexImage'); ei.image = bpy.data.images['EDGE_' + aid]; b.link(buv.outputs[0], ei.inputs[0])
    aos = ai.outputs['Color']; eds = b.mr(ei.outputs['Color'], 0.95, 0.55)
    c.ao = lambda d=0.35: aos
    c.edge = lambda d=0.03: eds
    def aniso(su, sv):
        return b.vmul(c.P, (su, su, sv)), c.W
    c.aniso = aniso
    c.uvsep = lambda: b.sep(c.UV)[:2]
    return c


def ctx_tile(b, T):
    c = Ctx(); c.mode = 'tile'
    Tu, Tv = (T, T) if not isinstance(T, (tuple, list)) else T
    uv = b.node('ShaderNodeUVMap', uv_map='UVMap')
    u, v, _ = b.sep(uv.outputs[0])
    au = b.mul(u, 2 * PI); av = b.mul(v, 2 * PI)
    Ru, Rv = Tu / (2 * PI), Tv / (2 * PI)
    c.P = b.comb(b.mul(b.math('COSINE', au), Ru), b.mul(b.math('SINE', au), Ru), b.mul(b.math('COSINE', av), Rv))
    c.W = b.mul(b.math('SINE', av), Rv)
    c.UV = b.comb(b.mul(u, Tu), b.mul(v, Tv), 0.0)
    c.H = b.s(1.6); c.Nz = b.s(0.0)
    c.ao = lambda d=0.35: b.s(1.0)
    c.edge = lambda d=0.03: b.s(0.0)
    def aniso(su, sv):
        P = b.vmul(c.P, (su, su, sv)); W = b.mul(c.W, sv); return P, W
    c.aniso = aniso
    c.uvsep = lambda: b.sep(c.UV)[:2]
    return c


def wire_principled(b, o):
    P = b.N.get('Principled BSDF') or b.node('ShaderNodeBsdfPrincipled')
    out = b.N.get('Material Output') or b.node('ShaderNodeOutputMaterial')
    b.inp(P.inputs['Base Color'], o['color']); b.inp(P.inputs['Roughness'], o['rough']); b.inp(P.inputs['Metallic'], o['metal'])
    if o.get('alpha') is not None: b.inp(P.inputs['Alpha'], o['alpha'])
    if o.get('emit') is not None:
        b.inp(P.inputs['Emission Color'], o['emit']); P.inputs['Emission Strength'].default_value = o.get('estr', 1.0)
    if o.get('height') is not None:
        bp = b.node('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1.0; bp.inputs['Distance'].default_value = o.get('hscale', 1.0)
        b.inp(bp.inputs['Height'], o['height']); b.link(bp.outputs['Normal'], P.inputs['Normal'])
    b.link(P.outputs[0], out.inputs['Surface'])
    em = b.node('ShaderNodeEmission'); em.name = 'BAKE_EMIT'
    return P, out, em


def build_proc(name, mode, T=None):
    """Create the procedural Blender material 'name' (P_<name> in tile mode)."""
    sp = SPECS[name]
    mname = name if mode == 'atlas' else 'P_' + name
    if mname in bpy.data.materials: return bpy.data.materials[mname]
    m = bpy.data.materials.new(mname); m.use_nodes = True
    b = NB(m)
    for n in list(b.N):
        if n.type not in ('BSDF_PRINCIPLED', 'OUTPUT_MATERIAL'): b.N.remove(n)
    c = ctx_atlas(b) if mode == 'atlas' else ctx_tile(b, T or sp.get('T', 1.0))
    o = sp['fn'](b, c)
    if mode == 'atlas' and K_CUR is not None and getattr(K_CUR, 'pdecals', None) and not sp.get('nodecal'):
        o['color'] = apply_pdecals(b, c, b.s(o['color']), K_CUR.pdecals)
    for k, d in (('rough', 0.8), ('metal', 0.0), ('ao', 1.0)):
        if o.get(k) is None: o[k] = d
    o['color'] = b.s(o['color']); o['rough'] = b.s(o['rough']); o['metal'] = b.s(o['metal']); o['ao'] = b.s(o['ao'])
    o['emit'] = b.s(o['emit']) if o.get('emit') is not None else b.s((0.0, 0.0, 0.0))
    o['alpha'] = b.s(o['alpha']) if o.get('alpha') is not None else b.s(1.0)
    if o.get('height') is None: o['height'] = None
    Pn, out, em = wire_principled(b, o)
    OUTS[mname] = {'color': o['color'], 'rough': o['rough'], 'metal': o['metal'], 'emit': o['emit'], 'alpha': o['alpha'], 'ao': o['ao'],
                   'P': Pn, 'out': out, 'em': em}
    if mode == 'atlas': OUTS[mname].update(aoraw=c.aoraw, edgeraw=c.edgeraw)
    if sp.get('alpha_clip'): m.blend_method = 'CLIP'
    if sp.get('double'): m.use_backface_culling = False
    return m


K_CUR = None

def apply_pdecals(b, c, col, decals):
    """Composite projected decal-atlas regions over the colour (atlas bakes only)."""
    global _DR
    if _DR is None: _DR = json.load(open(os.path.join(LB.TEX, 'decals_base.json')))
    W, H = _DR['size']
    for d in decals:
        x0, y0, x1, y1 = _DR['rects'][d['region']]
        u0, u1, v0, v1 = (x0 + 1) / W, (x1 - 1) / W, 1 - (y1 - 1) / H, 1 - (y0 + 1) / H
        cb = LB.g2b(d['c']); rb = LB.g2b(d['r']); ub = LB.g2b(d['u']); nb = LB.g2b(d['n'])
        vs = b.node('ShaderNodeVectorMath', operation='SUBTRACT'); b.link(c.P, vs.inputs[0]); vs.inputs[1].default_value = tuple(cb)
        def dotc(vec):
            n_ = b.node('ShaderNodeVectorMath', operation='DOT_PRODUCT'); b.link(vs.outputs[0], n_.inputs[0]); n_.inputs[1].default_value = tuple(vec)
            return n_.outputs['Value']
        s_ = b.add(b.math('DIVIDE', dotc(rb), d['w']), 0.5); t_ = b.add(b.math('DIVIDE', dotc(ub), d['h']), 0.5)
        dn = b.node('ShaderNodeVectorMath', operation='DOT_PRODUCT'); b.link(c.N, dn.inputs[0]); dn.inputs[1].default_value = tuple(nb)
        m1 = b.mr(dn.outputs['Value'], 0.55, 0.8)
        m2 = b.mr(b.absf(dotc(nb)), d['depth'], d['depth'] * 0.5)
        inr = b.mul(b.mul(b.math('GREATER_THAN', s_, 0.0), b.math('LESS_THAN', s_, 1.0)), b.mul(b.math('GREATER_THAN', t_, 0.0), b.math('LESS_THAN', t_, 1.0)))
        uv = b.comb(b.add(b.mul(s_, u1 - u0), u0), b.add(b.mul(t_, v1 - v0), v0), 0.0)
        im = b.img(DEC, uv=uv, extension='CLIP')
        a_ = b.mul(b.mul(b.mul(im.outputs['Alpha'], m1), b.mul(m2, inr)), d['opacity'])
        col = b.mix(a_, col, im.outputs['Color'])
    return col


def route(m, ch):
    o = OUTS.get(m.name)
    if o is None: return
    nt = m.node_tree
    if ch == 'bsdf':
        nt.links.new(o['P'].outputs[0], o['out'].inputs['Surface']); return
    nt.links.new(o[ch], o['em'].inputs['Color']); o['em'].inputs['Strength'].default_value = 1.0
    nt.links.new(o['em'].outputs[0], o['out'].inputs['Surface'])


def get_material(name, K):
    """Material put on faces while building: procedural (atlas mode) / placeholder (tile mode)."""
    if name not in SPECS: raise KeyError('unknown material ' + name)
    sp = SPECS[name]
    global K_CUR
    K_CUR = K
    if K.mode == 'atlas' and not sp.get('separate'):
        return build_proc(name, 'atlas')
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m


# ------------------------------------------------------------------------- final (exported) materials
def gltf_output_group():
    ng = bpy.data.node_groups.get('glTF Material Output')
    if ng: return ng
    ng = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    ng.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    ng.interface.new_socket(name='Thickness', in_out='INPUT', socket_type='NodeSocketFloat')
    return ng


def make_textured(mname, paths, estr=0.0, alpha_clip=False, double=False, vcol=False, blend=False, factors=None):
    """Principled material wired the way the glTF exporter understands (baseColor, ORM, normal, emissive)."""
    if mname in bpy.data.materials: return bpy.data.materials[mname]
    m = bpy.data.materials.new(mname); m.use_nodes = True
    b = NB(m); P = b.N['Principled BSDF']; f = factors or {}
    if 'basecolor' in paths:
        bi = b.img(paths['basecolor'])
        col = bi.outputs['Color']
        if vcol:
            va = b.node('ShaderNodeVertexColor', layer_name='Col')
            col = b.mix(1.0, col, va.outputs['Color'], 'MULTIPLY')
        b.link(col, P.inputs['Base Color'])
        if alpha_clip or blend: b.link(bi.outputs['Alpha'], P.inputs['Alpha'])
    else:
        P.inputs['Base Color'].default_value = (*f.get('color', (0.5, 0.5, 0.5)), 1)
        if vcol:
            va = b.node('ShaderNodeVertexColor', layer_name='Col')
            b.link(b.mix(1.0, (*f.get('color', (0.5, 0.5, 0.5)),), va.outputs['Color'], 'MULTIPLY'), P.inputs['Base Color'])
    if 'orm' in paths:
        oi = b.img(paths['orm'], nonc=True); sc = b.node('ShaderNodeSeparateColor'); b.link(oi.outputs['Color'], sc.inputs[0])
        b.link(sc.outputs['Green'], P.inputs['Roughness']); b.link(sc.outputs['Blue'], P.inputs['Metallic'])
        g = b.node('ShaderNodeGroup'); g.node_tree = gltf_output_group(); b.link(sc.outputs['Red'], g.inputs['Occlusion'])
    else:
        P.inputs['Roughness'].default_value = f.get('rough', 0.8); P.inputs['Metallic'].default_value = f.get('metal', 0.0)
    if 'normal' in paths:
        ni = b.img(paths['normal'], nonc=True); nm = b.node('ShaderNodeNormalMap'); b.link(ni.outputs['Color'], nm.inputs['Color'])
        b.link(nm.outputs['Normal'], P.inputs['Normal'])
    if 'emissive' in paths and estr > 0:
        ei = b.img(paths['emissive']); b.link(ei.outputs['Color'], P.inputs['Emission Color']); P.inputs['Emission Strength'].default_value = estr
    elif f.get('emit'):
        P.inputs['Emission Color'].default_value = (*f['emit'], 1); P.inputs['Emission Strength'].default_value = f.get('estr', 1.0)
    if 'alpha' in f and 'basecolor' not in paths: P.inputs['Alpha'].default_value = f['alpha']
    if alpha_clip: m.blend_method = 'CLIP'; m.alpha_threshold = 0.5
    if blend: m.blend_method = 'BLEND'; m.show_transparent_back = False
    if double: m.use_backface_culling = False
    else: m.use_backface_culling = True
    return m


def tile_paths(name, size=1024, embed=512):
    """Bake (once, cached) the tileable set for material 'name' into ../tex and return 512² embed copies."""
    sp = SPECS[name]
    out = {}
    need = ['basecolor', 'normal', 'orm'] + (['emissive'] if sp.get('emit') else [])
    full = {k: os.path.join(LB.TEX, f'{name}_{k}.png') for k in need}
    if not all(os.path.exists(p) for p in full.values()) or os.environ.get('REBAKE_TILES') == '1':
        bake_tile(name, size)
    emb = os.path.join(LB.OUT, 'tmp', 'tex%d' % embed); os.makedirs(emb, exist_ok=True)
    for k, p in full.items():
        q = os.path.join(emb, os.path.basename(p))
        if not os.path.exists(q) or os.path.getmtime(q) < os.path.getmtime(p):
            from PIL import Image
            Image.open(p).resize((embed, embed), Image.LANCZOS).save(q)
        out[k] = q
    return out


def bake_tile(name, size=1024):
    """Bake the procedural network on a Tu x Tv metre plane with torus-mapped 4D noise -> seamless set."""
    import bmesh as _bm
    sp = SPECS[name]; T = sp.get('T', 1.0); Tu, Tv = (T, T) if not isinstance(T, (tuple, list)) else T
    me = bpy.data.meshes.new('tilebake_' + name); bm = _bm.new()
    vs = [bm.verts.new(v) for v in ((0, 0, 0), (Tu, 0, 0), (Tu, Tv, 0), (0, Tv, 0))]
    f = bm.faces.new(vs); uvl = bm.loops.layers.uv.new('UVMap')
    for lp, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): lp[uvl].uv = uv
    bm.to_mesh(me); bm.free()
    me.uv_layers.new(name='bake'); me.uv_layers['bake'].active = True
    for i, (a, bb) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): pass
    ob = bpy.data.objects.new('tilebake_' + name, me); bpy.context.scene.collection.objects.link(ob)
    # copy UVMap to bake (identical 0..1)
    for li in range(len(me.loops)): me.uv_layers['bake'].data[li].uv = me.uv_layers['UVMap'].data[li].uv
    m = build_proc(name, 'tile', T); me.materials.append(m)
    imgs = {}
    def im(k, data): imgs[k] = LB.new_image(f'tile_{name}_{k}', size, data=data, alpha=(k == 'basecolor' and bool(sp.get('alpha_clip') or sp.get('blend')))); return imgs[k]
    LB.bake_pass([ob], [m], 'color', im('basecolor', False), margin=0)
    LB.bake_pass([ob], [m], 'rough', im('r', True), margin=0)
    LB.bake_pass([ob], [m], 'metal', im('m', True), margin=0)
    LB.bake_pass([ob], [m], 'ao', im('a', True), margin=0)
    if sp.get('alpha_clip') or sp.get('blend'):
        LB.bake_pass([ob], [m], 'alpha', im('al', True), margin=0)
        bc = LB.img_np(imgs['basecolor']); bc[..., 3] = LB.img_np(imgs['al'])[..., 0]; LB.np_img(imgs['basecolor'], bc)
    if sp.get('emit'): LB.bake_pass([ob], [m], 'emit', im('emissive', False), margin=0)
    LB.bake_pass([ob], [m], 'bsdf', im('normal', True), btype='NORMAL', margin=0)
    import numpy as np
    orm = LB.new_image(f'tile_{name}_orm', size, data=True)
    LB.np_img(orm, np.stack([LB.img_np(imgs['a'])[..., 0], LB.img_np(imgs['r'])[..., 0], LB.img_np(imgs['m'])[..., 0], np.ones((size, size), np.float32)], -1))
    for k, img in (('basecolor', imgs['basecolor']), ('normal', imgs['normal']), ('orm', orm), ('emissive', imgs.get('emissive'))):
        if img is not None: LB.save_png(img, os.path.join(LB.TEX, f'{name}_{k}.png'))
    bpy.data.objects.remove(ob, do_unlink=True)
    print('TILE', name, 'baked')


def get_final(name, K):
    """Exported material for tile-mode faces / separate materials in atlas mode."""
    n = name[2:] if name.startswith('F_') else name
    sp = SPECS[n]; mname = 'F_' + n
    if mname in bpy.data.materials: return bpy.data.materials[mname]
    kind = sp.get('kind', 'proc')
    vcol = (K.mode == 'tile')
    if kind == 'const':
        return make_textured(mname, {}, double=sp.get('double', False), vcol=vcol, blend=sp.get('blend', False),
                             factors={'color': srgb(sp['color']), 'rough': sp.get('rough', 0.5), 'metal': sp.get('metal', 0.0),
                                      'emit': srgb(sp['emitc']) if sp.get('emitc') else None, 'estr': sp.get('estr', 1.0), 'alpha': sp.get('alpha', 1.0)})
    if kind == 'image':
        src = sp['image']; emb = sp.get('emb', 1024)
        q = os.path.join(LB.OUT, 'tmp', 'tex%d' % emb, os.path.basename(src)); os.makedirs(os.path.dirname(q), exist_ok=True)
        if not os.path.exists(q) or os.path.getmtime(q) < os.path.getmtime(src):
            from PIL import Image
            im_ = Image.open(src)
            if im_.size[0] > emb: im_ = im_.resize((emb, emb), Image.LANCZOS)
            im_.save(q)
        paths = {'basecolor': q}
        m = make_textured(mname, paths, estr=sp.get('estr', 0), alpha_clip=sp.get('alpha_clip', False), double=sp.get('double', False),
                          vcol=vcol and not sp.get('novcol'), blend=sp.get('blend', False),
                          factors={'rough': sp.get('rough', 0.8), 'metal': sp.get('metal', 0.0)})
        if sp.get('estr'):
            P = m.node_tree.nodes['Principled BSDF']
            img = [n_ for n_ in m.node_tree.nodes if n_.type == 'TEX_IMAGE'][0]
            m.node_tree.links.new(img.outputs['Color'], P.inputs['Emission Color']); P.inputs['Emission Strength'].default_value = sp['estr']
        return m
    paths = tile_paths(n, embed=sp.get('emb', 512))
    return make_textured(mname, paths, estr=sp.get('estr', 0), alpha_clip=sp.get('alpha_clip', False), double=sp.get('double', False), vcol=vcol and not sp.get('novcol'))


def preview_ground():
    if 'pv_ground' in bpy.data.materials: return bpy.data.materials['pv_ground']
    m = bpy.data.materials.new('pv_ground'); m.use_nodes = True; b = NB(m)
    P = b.N['Principled BSDF']
    tc = b.node('ShaderNodeTexCoord')
    n1 = b.node('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 0.6; n1.inputs['Detail'].default_value = 6
    b.link(tc.outputs['Object'], n1.inputs['Vector'])
    c = b.ramp(n1.outputs['Fac'], [(0.3, (70, 64, 54)), (0.7, (96, 88, 72))])
    b.link(c, P.inputs['Base Color']); P.inputs['Roughness'].default_value = 0.95
    return m


# =========================================================================================
#  MATERIAL DEFINITIONS
# =========================================================================================
def _grime(b, c, col, k=1.0, hband=1.0):
    """Darken towards the ground + in creases (atlas only)."""
    g = b.mr(c.H, 0.0, hband, 1.0 - 0.35 * k, 1.0)
    col = b.cmul(col, g)
    col = b.cmul(col, b.lerpf(0.6 * k, 1.0, c.ao(0.4)))
    return col


def m_concrete(b, c, tint=(118, 115, 108), tint2=(92, 90, 86), joints=0.75, ties=True):
    big = b.noise(c.P, c.W, 0.45, 4, 0.6)
    mid = b.noise(c.P, c.W, 3.0, 4, 0.55, wofs=11)
    fine = b.noise(c.P, c.W, 38.0, 2, 0.6, wofs=23)
    pores = b.vor(c.P, c.W, 55.0, wofs=5)
    pore = b.mr(pores, 0.0, 0.12, 1.0, 0.0)
    pore = b.mul(pore, b.mr(b.noise(c.P, c.W, 8, 2, 0.5, wofs=31), 0.45, 0.65))
    Ps, Ws = c.aniso(1.0, 0.12)
    streak = b.mr(b.noise(Ps, Ws, 1.6, 4, 0.6, wofs=41), 0.45, 0.75)
    col = b.mix(b.mr(big, 0.3, 0.7), srgb(tint2), srgb(tint))
    col = b.cmul(col, b.lerpf(fine, 0.86, 1.08))
    col = b.mix(b.mul(streak, 0.45), col, srgb((70, 68, 62)))
    col = b.mix(b.mul(b.mr(mid, 0.55, 0.8), 0.3), col, srgb((132, 122, 98)))  # efflorescence / lime wash
    col = b.cmul(col, b.lerpf(pore, 1.0, 0.55))
    u, v = c.uvsep()
    jl = b.mr(b.absf(b.sub(b.fract(b.math('DIVIDE', v, joints)), 0.5)), 0.49, 0.5) if joints else b.s(0.0)
    h = b.add(b.mul(fine, 0.0012), b.mul(pore, -0.0018))
    h = b.add(h, b.mul(jl, -0.0025))
    if ties:
        # formwork tie holes every 0.6 m on the joint rows +0.375
        du = b.sub(b.fract(b.math('DIVIDE', u, 0.6)), 0.5); dv = b.sub(b.fract(b.math('DIVIDE', b.add(v, joints / 2), joints)), 0.5)
        r = b.math('SQRT', b.add(b.mul(b.mul(du, du), 0.36), b.mul(b.mul(dv, dv), joints * joints)))
        tie = b.mr(r, 0.018, 0.012)
        h = b.add(h, b.mul(tie, -0.006)); col = b.cmul(col, b.lerpf(tie, 1.0, 0.45))
    col = b.cmul(col, b.lerpf(jl, 1.0, 0.7))
    col = _grime(b, c, col)
    rough = b.lerpf(fine, 0.82, 0.96)
    return dict(color=col, rough=rough, metal=0.0, height=h, ao=b.lerpf(pore, 1.0, 0.6))

def m_concrete_beige(b, c):
    paint = (150, 138, 112)
    base = m_concrete(b, c, tint=(110, 108, 100), joints=0)
    peel = b.mr(b.noise(c.P, c.W, 1.4, 5, 0.65, wofs=60), 0.62, 0.66)
    big = b.noise(c.P, c.W, 0.5, 3, 0.6, wofs=61)
    pc = b.mix(b.mr(big, 0.3, 0.7), srgb((134, 122, 98)), srgb(paint))
    Ps, Ws = c.aniso(1.0, 0.15)
    pc = b.mix(b.mul(b.mr(b.noise(Ps, Ws, 1.8, 4, 0.6, wofs=62), 0.5, 0.8), 0.5), pc, srgb((96, 86, 70)))
    pc = _grime(b, c, pc)
    col = b.mix(peel, pc, base['color'])
    h = b.add(base['height'], b.mul(b.inv(peel), 0.0008))
    return dict(color=col, rough=b.lerpf(peel, 0.7, 0.92), height=h, ao=base['ao'])

def m_plaster_int(b, c):
    u, v = c.uvsep()
    low = b.mr(v, 1.24, 1.25, 1.0, 0.0, smooth=False)
    stripe = b.mul(b.mr(v, 1.235, 1.245), b.mr(v, 1.275, 1.265))
    n = b.noise(c.P, c.W, 2.0, 4, 0.6)
    fine = b.noise(c.P, c.W, 30.0, 2, 0.5, wofs=3)
    upper = b.mix(b.mr(n, 0.4, 0.8), srgb((196, 192, 178)), srgb((170, 164, 146)))
    lower = b.mix(b.mr(n, 0.4, 0.7), srgb((96, 128, 108)), srgb((84, 112, 96)))
    scuff = b.mul(b.mr(b.noise(c.P, c.W, 6, 3, 0.6, wofs=9), 0.62, 0.7), b.mr(v, 0.6, 0.1))
    lower = b.mix(scuff, lower, srgb((120, 114, 100)))
    col = b.mix(low, upper, lower)
    col = b.mix(stripe, col, srgb((92, 38, 30)))
    col = b.cmul(col, b.lerpf(fine, 0.93, 1.04))
    return dict(color=col, rough=b.lerpf(low, 0.88, 0.38), height=b.mul(fine, 0.0006))

def m_ceiling(b, c):
    n = b.noise(c.P, c.W, 1.2, 4, 0.6); st = b.mr(b.noise(c.P, c.W, 0.8, 5, 0.7, wofs=4), 0.6, 0.7)
    col = b.mix(b.mr(n, 0.3, 0.8), srgb((186, 182, 168)), srgb((160, 154, 138)))
    col = b.mix(b.mul(st, 0.6), col, srgb((140, 120, 86)))
    return dict(color=col, rough=0.92, height=b.mul(b.noise(c.P, c.W, 25, 2, 0.5, wofs=7), 0.0005))

def m_lino(b, c):
    u, v = c.uvsep()
    iu = b.floor(b.math('DIVIDE', u, 0.6)); iv = b.floor(b.math('DIVIDE', v, 0.6))
    chk = b.math('FLOORED_MODULO', b.add(iu, iv), 2.0)
    gu = b.absf(b.sub(b.fract(b.math('DIVIDE', u, 0.6)), 0.5)); gv = b.absf(b.sub(b.fract(b.math('DIVIDE', v, 0.6)), 0.5))
    seam = b.mx(b.mr(gu, 0.493, 0.499), b.mr(gv, 0.493, 0.499))
    n = b.noise(c.P, c.W, 4.0, 4, 0.6); wear = b.mr(b.noise(c.P, c.W, 0.7, 3, 0.6, wofs=5), 0.5, 0.75)
    col = b.mix(chk, srgb((104, 62, 40)), srgb((128, 96, 60)))
    col = b.cmul(col, b.lerpf(n, 0.85, 1.08))
    col = b.mix(b.mul(wear, 0.5), col, srgb((120, 108, 88)))
    col = b.cmul(col, b.lerpf(seam, 1.0, 0.45))
    return dict(color=col, rough=b.lerpf(wear, 0.32, 0.6), height=b.mul(seam, -0.0012))

def _corrugated(b, c, paint, rust_amt, metal_clean, period_count=16):
    u, v = c.uvsep()
    per = 1.2 / period_count
    ridge = b.sin(b.mul(b.math('DIVIDE', u, per), 2 * PI))
    Ps, Ws = c.aniso(1.0, 0.18)
    streak = b.noise(Ps, Ws, 2.2, 5, 0.65, wofs=3)
    blot = b.noise(c.P, c.W, 1.5, 5, 0.62, wofs=8)
    rustm = b.mr(b.add(b.mul(blot, 0.7), b.mul(streak, 0.5)), 0.62 - rust_amt * 0.5, 0.7 - rust_amt * 0.5)
    pit = b.noise(c.P, c.W, 60, 2, 0.6, wofs=13)
    rc = b.ramp(b.noise(c.P, c.W, 6, 4, 0.6, wofs=21), [(0.3, (70, 34, 16)), (0.55, (120, 58, 24)), (0.75, (150, 84, 40))])
    pc = b.cmul(paint, b.lerpf(b.noise(c.P, c.W, 3, 3, 0.5, wofs=5), 0.85, 1.08))
    pc = b.mix(b.mul(b.mr(streak, 0.55, 0.8), 0.6), pc, srgb((84, 62, 44)))
    col = b.mix(rustm, pc, rc)
    col = b.cmul(col, b.lerpf(b.mul(b.add(ridge, 1), 0.5), 0.8, 1.0))
    col = _grime(b, c, col, 0.8, 0.6)
    h = b.add(b.mul(ridge, 0.009), b.mul(b.mul(pit, rustm), 0.0009))
    return dict(color=col, rough=b.lerpf(rustm, 0.42, 0.9), metal=b.lerpf(rustm, metal_clean, 0.0), height=h)

def m_corr_rust(b, c): return _corrugated(b, c, srgb((78, 88, 70)), 0.75, 0.0)
def m_corr_grey(b, c): return _corrugated(b, c, srgb((128, 130, 128)), 0.25, 0.55)
def m_corr_roof(b, c): return _corrugated(b, c, srgb((92, 90, 86)), 0.55, 0.3)

def m_metal_paint(b, c, paint=(48, 64, 44), chip=0.6, rust=0.4):
    n = b.noise(c.P, c.W, 2.5, 4, 0.6); fine = b.noise(c.P, c.W, 40, 2, 0.5, wofs=3)
    e = c.edge(0.025)
    chipm = b.mr(b.add(b.mul(b.noise(c.P, c.W, 9, 4, 0.7, wofs=6), 1.0), b.mul(e, 0.6)), 0.95 - chip * 0.3, 1.0 - chip * 0.3)
    Ps, Ws = c.aniso(1.0, 0.15)
    streak = b.mr(b.noise(Ps, Ws, 3.0, 4, 0.6, wofs=9), 0.6, 0.8)
    col = b.cmul(srgb(paint), b.lerpf(n, 0.82, 1.1))
    col = b.mix(b.mul(streak, rust), col, srgb((96, 52, 26)))
    bare = b.mix(b.mr(b.noise(c.P, c.W, 12, 3, 0.6, wofs=12), 0.4, 0.6), srgb((120, 118, 112)), srgb((110, 60, 30)))
    col = b.mix(chipm, col, bare)
    col = _grime(b, c, col, 0.7, 0.7)
    return dict(color=col, rough=b.lerpf(chipm, b.lerpf(fine, 0.48, 0.62), 0.55), metal=b.lerpf(chipm, 0.0, 0.6),
                height=b.add(b.mul(b.inv(chipm), 0.0004), b.mul(fine, 0.0002)))

def m_wood_planks(b, c, tint=(108, 92, 70), w=0.2, along='u', painted=None):
    u, v = c.uvsep()
    a, cross_ = (u, v) if along == 'u' else (v, u)
    idx = b.floor(b.math('DIVIDE', cross_, w))
    rnd = b.noise(b.comb(idx, b.mul(idx, 1.37), 0.0), 0.0, 3.1, 0, 0.5)
    gap = b.mr(b.absf(b.sub(b.fract(b.math('DIVIDE', cross_, w)), 0.5)), 0.47, 0.495)
    Pg = b.comb(b.mul(a, 0.6), b.add(b.mul(cross_, 14.0), b.mul(idx, 7.0)), b.mul(idx, 3.3))
    grain = b.noise(Pg, c.W, 6.0, 6, 0.7, distort=0.4)
    ring = b.sin(b.mul(b.add(b.mul(grain, 12), b.mul(cross_, 30)), 1.0))
    col = b.cmul(srgb(tint), b.lerpf(rnd, 0.7, 1.15))
    col = b.cmul(col, b.lerpf(b.mul(b.add(ring, 1), 0.5), 0.78, 1.05))
    weather = b.mr(b.noise(c.P, c.W, 1.5, 4, 0.6, wofs=4), 0.45, 0.75)
    col = b.mix(b.mul(weather, 0.45), col, srgb((110, 106, 98)))
    if painted:
        pm = b.mr(b.noise(c.P, c.W, 4, 5, 0.65, wofs=40), 0.38, 0.42)
        pcol = b.cmul(srgb(painted), b.lerpf(b.noise(c.P, c.W, 2, 3, 0.5, wofs=41), 0.85, 1.05))
        col = b.mix(pm, col, pcol)
    col = b.cmul(col, b.lerpf(gap, 1.0, 0.25))
    col = _grime(b, c, col, 0.8, 0.5)
    h = b.add(b.mul(grain, 0.0012), b.mul(gap, -0.004))
    return dict(color=col, rough=b.lerpf(grain, 0.75, 0.92), height=h)

def m_wood_dark(b, c):
    u, v = c.uvsep()
    g = b.noise(b.comb(b.mul(u, 0.8), b.mul(v, 18.0), 0.0), c.W, 4.0, 6, 0.7, distort=0.3)
    col = b.mix(g, srgb((44, 24, 14)), srgb((78, 44, 24)))
    col = b.cmul(col, b.lerpf(b.mul(c.edge(0.02), 1.0), 1.0, 1.6))
    return dict(color=col, rough=b.lerpf(g, 0.32, 0.45), height=b.mul(g, 0.0004))

def m_roof_tar(b, c):
    u, v = c.uvsep()
    seam = b.mr(b.fract(b.math('DIVIDE', v, 1.0)), 0.0, 0.03, 1.0, 0.0)
    n = b.noise(c.P, c.W, 2.0, 4, 0.6); grav = b.vor(c.P, c.W, 90.0, wofs=2)
    gr = b.mr(grav, 0.0, 0.25, 1.0, 0.0)
    col = b.mix(b.mr(n, 0.3, 0.7), srgb((30, 30, 30)), srgb((46, 44, 42)))
    col = b.mix(b.mul(gr, 0.18), col, srgb((70, 68, 64)))
    pud = b.mr(b.noise(c.P, c.W, 0.5, 3, 0.6, wofs=7), 0.55, 0.75)
    col = b.mix(b.mul(pud, 0.25), col, srgb((36, 34, 32)))
    return dict(color=col, rough=b.lerpf(pud, 0.9, 0.7), height=b.add(b.mul(gr, 0.0015), b.mul(seam, 0.003)))

def m_canvas(b, c, tint=(70, 72, 46)):
    u, v = c.uvsep()
    wu = b.sin(b.mul(u, 2 * PI / 0.004)); wv = b.sin(b.mul(v, 2 * PI / 0.004))
    weave = b.mul(b.add(wu, wv), 0.25)
    n = b.noise(c.P, c.W, 1.8, 5, 0.6); st = b.mr(b.noise(c.P, c.W, 0.9, 4, 0.6, wofs=3), 0.58, 0.72)
    col = b.cmul(srgb(tint), b.lerpf(n, 0.78, 1.1))
    col = b.mix(b.mul(st, 0.5), col, srgb((56, 50, 36)))
    fade = b.mr(b.noise(c.P, c.W, 0.6, 3, 0.6, wofs=9), 0.5, 0.8)
    col = b.mix(b.mul(fade, 0.35), col, srgb((120, 116, 90)))
    col = _grime(b, c, col, 0.6, 0.8)
    folds = b.mul(b.noise(c.P, c.W, 1.2, 3, 0.5, wofs=17), 0.004)
    return dict(color=col, rough=0.95, height=b.add(b.mul(weave, 0.0003), folds))

def m_olive(b, c, paint=(66, 74, 44)):
    o = m_metal_paint(b, c, paint=paint, chip=0.55, rust=0.35)
    dust = b.mr(c.H, 1.2, 0.2)
    dust = b.mul(dust, b.mr(b.noise(c.P, c.W, 3, 4, 0.6, wofs=50), 0.35, 0.65))
    col = b.mix(b.mul(dust, 0.7), o['color'], srgb((116, 100, 76)))
    up = b.mr(c.Nz, 0.5, 0.95)
    col = b.mix(b.mul(up, b.mul(b.mr(b.noise(c.P, c.W, 5, 3, 0.6, wofs=51), 0.4, 0.7), 0.45)), col, srgb((120, 108, 86)))
    return dict(color=col, rough=b.lerpf(dust, o['rough'], 0.92), metal=o['metal'], height=o['height'])

def m_rubber(b, c):
    n = b.noise(c.P, c.W, 20, 3, 0.6)
    col = b.cmul(srgb((22, 22, 22)), b.lerpf(n, 0.85, 1.15))
    mud = b.mul(b.mr(c.H, 0.5, 0.05), b.mr(b.noise(c.P, c.W, 4, 4, 0.6, wofs=3), 0.35, 0.6))
    col = b.mix(mud, col, srgb((84, 72, 54)))
    return dict(color=col, rough=b.lerpf(mud, 0.82, 0.95), height=b.mul(n, 0.0005))

def m_steel(b, c, tint=(150, 150, 148), rough=0.38):
    n = b.noise(c.P, c.W, 6, 4, 0.6); rs = b.mr(b.noise(c.P, c.W, 3, 5, 0.65, wofs=4), 0.62, 0.72)
    col = b.cmul(srgb(tint), b.lerpf(n, 0.85, 1.05))
    col = b.mix(rs, col, srgb((100, 56, 30)))
    col = b.cmul(col, b.lerpf(0.5, 1.0, c.ao(0.2)))
    return dict(color=col, rough=b.lerpf(rs, b.lerpf(n, rough - 0.08, rough + 0.12), 0.85), metal=b.lerpf(rs, 1.0, 0.1),
                height=b.mul(b.mul(rs, b.noise(c.P, c.W, 50, 2, 0.5, wofs=7)), 0.0006))

def m_steel_dark(b, c): return m_metal_paint(b, c, paint=(30, 32, 30), chip=0.4, rust=0.25)
def m_red_paint(b, c): return m_metal_paint(b, c, paint=(150, 20, 16), chip=0.5, rust=0.2)
def m_white_paint(b, c): return m_metal_paint(b, c, paint=(200, 198, 186), chip=0.5, rust=0.25)
def m_yellow_paint(b, c): return m_metal_paint(b, c, paint=(200, 160, 30), chip=0.6, rust=0.25)

def m_crate_wood(b, c):
    o = m_wood_planks(b, c, tint=(112, 86, 56), w=0.15, along='u', painted=(60, 64, 44))
    return o

def m_sandbag(b, c):
    u, v = c.uvsep()
    wu = b.sin(b.mul(u, 2 * PI / 0.006)); wv = b.sin(b.mul(v, 2 * PI / 0.006))
    n = b.noise(c.P, c.W, 3, 5, 0.6); dirt = b.mr(b.noise(c.P, c.W, 1.2, 4, 0.6, wofs=3), 0.45, 0.8)
    col = b.cmul(srgb((126, 110, 80)), b.lerpf(n, 0.8, 1.1))
    col = b.mix(b.mul(dirt, 0.6), col, srgb((84, 72, 54)))
    col = b.cmul(col, b.lerpf(0.75, 1.0, c.ao(0.15)))
    col = _grime(b, c, col, 0.6, 0.5)
    return dict(color=col, rough=0.97, height=b.add(b.mul(b.add(wu, wv), 0.00035), b.mul(n, 0.002)))

def m_chainlink(b, c):
    u, v = c.uvsep()
    s = 0.0625  # 8 diamonds per 0.5 m tile
    a = b.math('DIVIDE', b.add(u, v), s * 1.41421); bb = b.math('DIVIDE', b.sub(u, v), s * 1.41421)
    da = b.absf(b.sub(b.fract(a), 0.5)); db = b.absf(b.sub(b.fract(bb), 0.5))
    wire = b.mx(b.mr(da, 0.42, 0.47), b.mr(db, 0.42, 0.47))
    n = b.noise(c.P, c.W, 8, 3, 0.6); rs = b.mr(b.noise(c.P, c.W, 3, 4, 0.6, wofs=3), 0.6, 0.75)
    col = b.mix(rs, b.cmul(srgb((150, 152, 148)), b.lerpf(n, 0.8, 1.1)), srgb((110, 64, 34)))
    return dict(color=col, rough=b.lerpf(rs, 0.45, 0.8), metal=b.lerpf(rs, 0.85, 0.2), alpha=wire,
                height=b.mul(wire, 0.002))

def m_bark(b, c):
    Ps, Ws = c.aniso(2.5, 0.35)
    cr = b.vor(Ps, Ws, 4.0, wofs=1, feature='DISTANCE_TO_EDGE')
    n = b.noise(c.P, c.W, 6, 5, 0.6, wofs=2)
    plate = b.mr(cr, 0.0, 0.08)
    col = b.mix(plate, srgb((40, 26, 18)), b.mix(b.mr(n, 0.3, 0.7), srgb((110, 64, 40)), srgb((134, 92, 64))))
    return dict(color=col, rough=0.9, height=b.add(b.mul(plate, 0.012), b.mul(n, 0.003)))

def m_rock(b, c):
    n = b.noise(c.P, c.W, 1.2, 6, 0.62); f = b.noise(c.P, c.W, 12, 4, 0.6, wofs=3)
    cr = b.vor(c.P, c.W, 2.5, wofs=4, feature='DISTANCE_TO_EDGE')
    crack = b.mr(cr, 0.0, 0.03, 1.0, 0.0)
    col = b.mix(b.mr(n, 0.3, 0.75), srgb((84, 82, 78)), srgb((128, 124, 116)))
    col = b.cmul(col, b.lerpf(f, 0.8, 1.1))
    lich = b.mul(b.mr(b.noise(c.P, c.W, 3, 4, 0.6, wofs=8), 0.6, 0.68), b.mr(c.Nz, 0.2, 0.8)) if c.mode == 'atlas' else b.mr(b.noise(c.P, c.W, 3, 4, 0.6, wofs=8), 0.62, 0.7)
    col = b.mix(b.mul(lich, 0.8), col, srgb((96, 104, 64)))
    col = b.cmul(col, b.lerpf(crack, 1.0, 0.4))
    col = b.cmul(col, b.lerpf(0.6, 1.0, c.ao(0.5)))
    return dict(color=col, rough=b.lerpf(f, 0.75, 0.92), height=b.add(b.add(b.mul(n, 0.03), b.mul(f, 0.006)), b.mul(crack, -0.01)))

# ---- terrain sets (T = 4 m) ----
def m_dirt(b, c):
    n = b.noise(c.P, c.W, 0.6, 6, 0.6); f = b.noise(c.P, c.W, 14, 3, 0.6, wofs=3)
    peb = b.vor(c.P, c.W, 22, wofs=5); pb = b.mul(b.mr(peb, 0.0, 0.18, 1.0, 0.0), b.mr(b.noise(c.P, c.W, 3, 2, 0.5, wofs=6), 0.5, 0.65))
    col = b.mix(b.mr(n, 0.3, 0.75), srgb((84, 70, 54)), srgb((112, 96, 74)))
    col = b.cmul(col, b.lerpf(f, 0.85, 1.08))
    col = b.mix(b.mul(pb, 0.8), col, srgb((120, 114, 104)))
    rut = b.mr(b.noise(c.P, c.W, 1.5, 4, 0.6, wofs=9), 0.62, 0.7)
    col = b.mix(b.mul(rut, 0.5), col, srgb((60, 50, 40)))
    return dict(color=col, rough=b.lerpf(rut, 0.94, 0.75), height=b.add(b.add(b.mul(n, 0.02), b.mul(f, 0.004)), b.mul(pb, 0.008)),
                ao=b.lerpf(pb, 1.0, 0.8))

def m_gravel(b, c):
    v1 = b.vor(c.P, c.W, 28, wofs=1); v2 = b.vor(c.P, c.W, 47, wofs=2)
    st = b.mx(b.mr(v1, 0.0, 0.35, 1.0, 0.0), b.mr(v2, 0.0, 0.32, 1.0, 0.0))
    cc = b.vor(c.P, c.W, 28, wofs=1, out='Color')
    col = b.mix(st, srgb((58, 54, 48)), b.mix(b.sep(cc)[0], srgb((104, 100, 94)), srgb((150, 142, 128))))
    col = b.cmul(col, b.lerpf(b.noise(c.P, c.W, 0.8, 4, 0.6, wofs=3), 0.8, 1.1))
    return dict(color=col, rough=b.lerpf(st, 0.95, 0.75), height=b.mul(st, 0.012), ao=b.lerpf(st, 0.55, 1.0))

def m_asphalt(b, c):
    n = b.noise(c.P, c.W, 0.8, 5, 0.6); agg = b.vor(c.P, c.W, 160, wofs=1); ag = b.mr(agg, 0.0, 0.3, 1.0, 0.0)
    col = b.mix(b.mr(n, 0.3, 0.8), srgb((34, 34, 34)), srgb((52, 51, 49)))
    col = b.mix(b.mul(ag, 0.4), col, srgb((96, 92, 88)))
    cr = b.vor(c.P, c.W, 0.9, wofs=4, feature='DISTANCE_TO_EDGE'); crack = b.mul(b.mr(cr, 0.0, 0.012, 1.0, 0.0), b.mr(b.noise(c.P, c.W, 1.2, 3, 0.6, wofs=7), 0.5, 0.6))
    col = b.cmul(col, b.lerpf(crack, 1.0, 0.35))
    patch = b.mr(b.noise(c.P, c.W, 0.35, 3, 0.6, wofs=10), 0.64, 0.66)
    col = b.mix(b.mul(patch, 0.7), col, srgb((26, 26, 26)))
    oil = b.mr(b.noise(c.P, c.W, 0.9, 4, 0.6, wofs=11), 0.66, 0.74)
    col = b.mix(b.mul(oil, 0.5), col, srgb((16, 16, 16)))
    return dict(color=col, rough=b.lerpf(oil, b.lerpf(ag, 0.82, 0.7), 0.45), height=b.add(b.mul(ag, 0.0015), b.mul(crack, -0.004)))

def m_parade(b, c):
    o = m_concrete(b, c, tint=(128, 124, 116), joints=0, ties=False)
    u, v = c.uvsep()
    gu = b.absf(b.sub(b.fract(b.math('DIVIDE', u, 4.0)), 0.5)); gv = b.absf(b.sub(b.fract(b.math('DIVIDE', v, 4.0)), 0.5))
    joint = b.mx(b.mr(gu, 0.497, 0.4995), b.mr(gv, 0.497, 0.4995))
    col = b.cmul(o['color'], b.lerpf(joint, 1.0, 0.3))
    return dict(color=col, rough=o['rough'], height=b.add(o['height'], b.mul(joint, -0.006)), ao=b.lerpf(joint, 1.0, 0.5))

def m_grass(b, c):
    n = b.noise(c.P, c.W, 0.5, 5, 0.6); f = b.noise(c.P, c.W, 30, 3, 0.7, wofs=3)
    Ps, Ws = c.aniso(1.0, 1.0)
    bl = b.vor(c.P, c.W, 90, wofs=4, feature='DISTANCE_TO_EDGE'); blade = b.mr(bl, 0.0, 0.06)
    col = b.mix(b.mr(n, 0.3, 0.75), srgb((46, 62, 28)), srgb((74, 86, 40)))
    dry = b.mr(b.noise(c.P, c.W, 1.1, 4, 0.6, wofs=6), 0.55, 0.75)
    col = b.mix(b.mul(dry, 0.6), col, srgb((110, 98, 62)))
    col = b.cmul(col, b.lerpf(f, 0.75, 1.15))
    col = b.cmul(col, b.lerpf(blade, 0.6, 1.0))
    soil = b.mr(b.noise(c.P, c.W, 2.0, 4, 0.6, wofs=8), 0.68, 0.74)
    col = b.mix(b.mul(soil, 0.7), col, srgb((70, 58, 44)))
    return dict(color=col, rough=0.9, height=b.add(b.mul(blade, 0.006), b.mul(f, 0.004)), ao=b.lerpf(blade, 0.7, 1.0))

def m_forest(b, c):
    n = b.noise(c.P, c.W, 0.5, 5, 0.6)
    Pn = b.vmul(c.P, (1.0, 1.0, 1.0))
    nd = b.vor(c.P, c.W, 40, wofs=2, feature='DISTANCE_TO_EDGE'); ndl = b.mr(nd, 0.0, 0.05)
    nd2 = b.vor(c.P, c.W, 63, wofs=3, feature='DISTANCE_TO_EDGE'); ndl2 = b.mr(nd2, 0.0, 0.05)
    col = b.mix(b.mr(n, 0.3, 0.75), srgb((62, 40, 24)), srgb((110, 72, 40)))
    col = b.cmul(col, b.lerpf(b.mn(ndl, ndl2), 0.55, 1.05))
    moss = b.mr(b.noise(c.P, c.W, 0.9, 4, 0.6, wofs=8), 0.62, 0.72)
    col = b.mix(b.mul(moss, 0.7), col, srgb((50, 62, 30)))
    cone = b.mr(b.vor(c.P, c.W, 3, wofs=9), 0.0, 0.04, 1.0, 0.0)
    col = b.mix(cone, col, srgb((90, 60, 34)))
    return dict(color=col, rough=0.93, height=b.add(b.mul(b.mn(ndl, ndl2), 0.004), b.add(b.mul(n, 0.012), b.mul(cone, 0.02))))

# ---- register ----
reg('concrete', m_concrete, T=3.0, needs_ao=True)
reg('concrete_dark', lambda b, c: m_concrete(b, c, tint=(90, 88, 84), tint2=(70, 68, 64)), T=3.0, needs_ao=True, emb=256)
reg('concrete_beige', m_concrete_beige, T=3.0, needs_ao=True)
reg('plaster_int', m_plaster_int, T=(2.0, 4.0))
reg('ceiling', m_ceiling, T=2.0, emb=256)
reg('lino', m_lino, T=1.2)
reg('corr_rust', m_corr_rust, T=1.2, needs_ao=True)
reg('corr_grey', m_corr_grey, T=1.2, needs_ao=True)
reg('corr_roof', m_corr_roof, T=1.2, needs_ao=True)
reg('metal_green', lambda b, c: m_metal_paint(b, c), T=1.0, needs_ao=True, emb=256)
reg('metal_grey', lambda b, c: m_metal_paint(b, c, paint=(96, 100, 98), chip=0.4, rust=0.35), T=1.0, needs_ao=True, emb=256)
reg('metal_blue', lambda b, c: m_metal_paint(b, c, paint=(52, 70, 92), chip=0.5, rust=0.3), T=1.0, needs_ao=True, emb=256)
reg('wood_planks', m_wood_planks, T=2.0, needs_ao=True)
reg('wood_door', lambda b, c: m_wood_planks(b, c, tint=(96, 70, 46), w=0.12, along='v', painted=(60, 76, 58)), T=(1.2, 2.4), needs_ao=True, emb=256)
reg('wood_dark', m_wood_dark, T=1.0, needs_ao=True, emb=256)
reg('wood_raw', lambda b, c: m_wood_planks(b, c, tint=(120, 96, 66), w=0.25, along='u'), T=2.0, needs_ao=True, emb=256)
reg('roof_tar', m_roof_tar, T=4.0)
reg('canvas', m_canvas, T=1.0, needs_ao=True, double=True, emb=256)
reg('olive', m_olive, T=1.0, needs_ao=True, emb=256)
reg('olive_dark', lambda b, c: m_olive(b, c, paint=(46, 52, 32)), T=1.0, needs_ao=True, emb=256)
reg('rubber', m_rubber, T=1.0, emb=256)
reg('steel', m_steel, T=1.0, needs_ao=True, emb=256)
reg('steel_dark', m_steel_dark, T=1.0, needs_ao=True, emb=256)
reg('red_paint', m_red_paint, T=1.0, needs_ao=True, emb=256)
reg('white_paint', m_white_paint, T=1.0, needs_ao=True, emb=256)
reg('yellow_paint', m_yellow_paint, T=1.0, needs_ao=True, emb=256)
reg('crate_wood', m_crate_wood, T=1.2, needs_ao=True, emb=256)
reg('sandbag', m_sandbag, T=1.0, needs_ao=True, emb=256)
reg('chainlink', m_chainlink, T=0.5, alpha_clip=True, double=True, separate=True)
reg('bark', m_bark, T=(1.0, 2.0))
reg('rock', m_rock, T=4.0, needs_ao=True)
reg('dirt', m_dirt, T=4.0); reg('gravel', m_gravel, T=2.0); reg('asphalt', m_asphalt, T=4.0)
reg('parade', m_parade, T=8.0); reg('grass', m_grass, T=4.0); reg('forest', m_forest, T=4.0)
# constants
reg('glass_dark', lambda b, c: dict(color=srgb((6, 7, 8)), rough=0.06, metal=0.0), kind='const', color=(6, 7, 8), rough=0.06)
reg('glass_clear', None, kind='const', color=(20, 24, 26), rough=0.05, alpha=0.28, blend=True, separate=True)
reg('black', lambda b, c: dict(color=srgb((14, 14, 14)), rough=0.6), kind='const', color=(14, 14, 14), rough=0.6)
reg('emit_warm', lambda b, c: dict(color=srgb((250, 230, 200)), rough=0.3, emit=srgb((255, 168, 90)), estr=6.0), kind='const', color=(250, 230, 200), rough=0.3, emitc=(255, 168, 90), estr=6.0, emit=True)
reg('emit_cool', lambda b, c: dict(color=srgb((240, 245, 250)), rough=0.3, emit=srgb((210, 232, 255)), estr=5.0), kind='const', color=(240, 245, 250), rough=0.3, emitc=(210, 232, 255), estr=5.0, emit=True)
reg('emit_green', lambda b, c: dict(color=srgb((60, 200, 80)), rough=0.3, emit=srgb((60, 255, 90)), estr=5.0), kind='const', color=(60, 200, 80), rough=0.3, emitc=(60, 255, 90), estr=5.0, emit=True)
reg('emit_red', lambda b, c: dict(color=srgb((220, 40, 30)), rough=0.3, emit=srgb((255, 50, 20)), estr=5.0), kind='const', color=(220, 40, 30), rough=0.3, emitc=(255, 50, 20), estr=5.0, emit=True)
reg('emit_amber', lambda b, c: dict(color=srgb((230, 170, 40)), rough=0.3, emit=srgb((255, 170, 30)), estr=5.0), kind='const', color=(230, 170, 40), rough=0.3, emitc=(255, 170, 30), estr=5.0, emit=True)
reg('lamp_glass', lambda b, c: dict(color=srgb((250, 240, 220)), rough=0.15, emit=srgb((255, 200, 140)), estr=8.0), kind='const', color=(250, 240, 220), rough=0.15, emitc=(255, 200, 140), estr=8.0, emit=True)
# decal atlas based (explicit UVs = atlas coordinates)
DEC = os.path.join(LB.TEX, 'decals_base.png')
def _dec_fn(alpha=False, emit=0.0, rough=0.7):
    def fn(b, c):
        n = b.img(DEC, uv=c.UV, extension='CLIP')
        o = dict(color=n.outputs['Color'], rough=rough, metal=0.0)
        if alpha: o['alpha'] = n.outputs['Alpha']
        if emit: o['emit'] = n.outputs['Color']; o['estr'] = emit
        return o
    return fn
reg('decal', _dec_fn(alpha=True), kind='image', image=DEC, blend=True, separate=True, T=1.0, rough=0.75, novcol=True)
reg('sign', _dec_fn(), kind='image', image=DEC, T=1.0, rough=0.6)
reg('flag', _dec_fn(rough=0.9), kind='image', image=DEC, T=1.0, rough=0.9, double=True, separate=True, novcol=True)
reg('window_lit', _dec_fn(emit=2.2), kind='image', image=DEC, T=1.0, rough=0.1, estr=2.2, emit=True, novcol=True)
reg('leaf_pine', None, kind='image', emb=512, image=os.path.join(LB.TEX, 'leaf_pine.png'), alpha_clip=True, double=True, separate=True, T=1.0, rough=0.85, novcol=True)
reg('leaf_broad', None, kind='image', emb=512, image=os.path.join(LB.TEX, 'leaf_broad.png'), alpha_clip=True, double=True, separate=True, T=1.0, rough=0.8, novcol=True)
reg('grass_card', None, kind='image', emb=512, image=os.path.join(LB.TEX, 'grass_card.png'), alpha_clip=True, double=True, separate=True, T=1.0, rough=0.9, novcol=True)

_DR = None
def decal_uv(region, corners_uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    """UVs (Blender convention, v up) of a decal-atlas region for a quad given in local 0..1 corner coords."""
    global _DR
    if _DR is None: _DR = json.load(open(os.path.join(LB.TEX, 'decals_base.json')))
    W, H = _DR['size']; x0, y0, x1, y1 = _DR['rects'][region]
    e = 1.5
    u0, u1 = (x0 + e) / W, (x1 - e) / W; v0, v1 = 1 - (y1 - e) / H, 1 - (y0 + e) / H
    return [(lerp(u0, u1, a), lerp(v0, v1, b_)) for a, b_ in corners_uv]

def lerp(a, b, t): return a + (b - a) * t
