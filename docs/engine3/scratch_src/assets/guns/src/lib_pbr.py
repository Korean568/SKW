# lib_pbr.py — procedural PBR recipes, UV atlas, Cycles bake (mask -> baseColor / ORM / normal),
# glTF material wiring, studio preview render, glb export + gltf-transform compression, manifest.
import bpy, bmesh, math, os, json, time, subprocess, shutil
import numpy as np
from lib_hs import ROOT, GT, FAST, TMP, log, g2b, PI
from mathutils import Vector, Matrix

NOBAKE = {'glass', 'lens', 'amber', 'liquid'}   # transmissive / lens materials keep plain factors


# ----------------------------------------------------------------------------------------------
# tiny node-graph DSL
# ----------------------------------------------------------------------------------------------
class NB:
    def __init__(self, mat):
        self.mat = mat
        self.nt = mat.node_tree
        self.N, self.L = self.nt.nodes, self.nt.links

    def S(self, x):
        return x

    def new(self, typ, **kw):
        n = self.N.new(typ)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def put(self, sock, val):
        if isinstance(val, bpy.types.NodeSocket):
            self.L.new(val, sock)
        elif isinstance(val, (tuple, list)):
            v = list(val)
            if len(sock.default_value) == 4 and len(v) == 3: v.append(1.0)
            sock.default_value = v
        else:
            sock.default_value = val

    def math(self, op, a, b=0.0, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.put(n.inputs[0], a); self.put(n.inputs[1], b)
        return n.outputs[0]

    def add(self, a, b): return self.math('ADD', a, b)
    def mul(self, a, b, clamp=False): return self.math('MULTIPLY', a, b, clamp)
    def sub(self, a, b): return self.math('SUBTRACT', a, b)
    def mx(self, a, b): return self.math('MAXIMUM', a, b)
    def mn(self, a, b): return self.math('MINIMUM', a, b)

    def smooth(self, x, lo, hi, a=0.0, b=1.0):
        n = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', clamp=True)
        self.put(n.inputs['Value'], x); n.inputs['From Min'].default_value = lo; n.inputs['From Max'].default_value = hi
        n.inputs['To Min'].default_value = a; n.inputs['To Max'].default_value = b
        return n.outputs['Result']

    def lin(self, x, lo, hi, a=0.0, b=1.0):
        n = self.new('ShaderNodeMapRange', interpolation_type='LINEAR', clamp=True)
        self.put(n.inputs['Value'], x); n.inputs['From Min'].default_value = lo; n.inputs['From Max'].default_value = hi
        n.inputs['To Min'].default_value = a; n.inputs['To Max'].default_value = b
        return n.outputs['Result']

    def mixf(self, f, a, b):
        n = self.new('ShaderNodeMix'); n.data_type = 'FLOAT'; n.clamp_factor = True
        self.put(n.inputs[0], f); self.put(n.inputs[2], a); self.put(n.inputs[3], b)
        return n.outputs[0]

    def mixc(self, f, a, b, blend='MIX'):
        n = self.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = blend; n.clamp_factor = True
        self.put(n.inputs[0], f); self.put(n.inputs[6], a); self.put(n.inputs[7], b)
        return n.outputs[2]

    def coord(self, scale=(1, 1, 1)):
        tc = self.new('ShaderNodeTexCoord')
        if scale == (1, 1, 1): return tc.outputs['Object']
        mp = self.new('ShaderNodeMapping'); self.L.new(tc.outputs['Object'], mp.inputs['Vector'])
        mp.inputs['Scale'].default_value = scale
        return mp.outputs['Vector']

    def noise(self, vec, scale, detail=4.0, rough=.55, dist=0.0, col=False):
        n = self.new('ShaderNodeTexNoise')
        self.put(n.inputs['Vector'], vec)
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
        return n.outputs['Color'] if col else n.outputs['Fac']

    def voronoi(self, vec, scale, feature='F1', rnd=1.0, out='Distance'):
        n = self.new('ShaderNodeTexVoronoi', feature=feature)
        self.put(n.inputs['Vector'], vec); n.inputs['Scale'].default_value = scale; n.inputs['Randomness'].default_value = rnd
        return n.outputs[out]

    def wave(self, vec, scale, axis='X', dist=0.0, prof='SIN', det=0.0):
        n = self.new('ShaderNodeTexWave', wave_type='BANDS', bands_direction=axis, wave_profile=prof)
        self.put(n.inputs['Vector'], vec); n.inputs['Scale'].default_value = scale
        n.inputs['Distortion'].default_value = dist; n.inputs['Detail'].default_value = det
        return n.outputs['Fac']

    def rgb(self, c):
        n = self.new('ShaderNodeRGB'); n.outputs[0].default_value = (c[0], c[1], c[2], 1)
        return n.outputs[0]

    def sep(self, col):
        n = self.new('ShaderNodeSeparateColor'); self.put(n.inputs[0], col)
        return n.outputs[0], n.outputs[1], n.outputs[2]

    def comb(self, r, g, b):
        n = self.new('ShaderNodeCombineColor'); self.put(n.inputs[0], r); self.put(n.inputs[1], g); self.put(n.inputs[2], b)
        return n.outputs[0]

    def bump(self, h, strength=.3, dist=.0005, normal=None):
        n = self.new('ShaderNodeBump'); self.put(n.inputs['Height'], h)
        n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
        if normal is not None: self.put(n.inputs['Normal'], normal)
        return n.outputs['Normal']

    def vdot(self, a, b):
        n = self.new('ShaderNodeVectorMath', operation='DOT_PRODUCT'); self.put(n.inputs[0], a); self.put(n.inputs[1], b)
        return n.outputs['Value']

    def geo(self, out='Normal'):
        return self.new('ShaderNodeNewGeometry').outputs[out]


# ----------------------------------------------------------------------------------------------
# recipes: each returns dict(col, rough, metal, height, hs (bump strength)) built on shared masks
#   masks: edge (convex wear), cav (small crevice grime), ao (large occlusion) baked once per gun
# ----------------------------------------------------------------------------------------------
RECIPES = {
    # name: base colour (linear), roughness, metallic, wear colour, wear rough, wear metal, wear amount, grime, micro bump, kind
    'polymer':   dict(c=(.026, .026, .027), r=.58, m=0.0, wc=(.11, .11, .105), wr=.45, wm=0.0, wa=.55, g=.6, mb=.15, kind='stipple_fine'),
    'grip':      dict(c=(.03, .03, .032), r=.72, m=0.0, wc=(.09, .09, .088), wr=.5, wm=0.0, wa=.4, g=.7, mb=.6, kind='stipple'),
    'anodized':  dict(c=(.018, .019, .022), r=.34, m=.55, wc=(.62, .62, .63), wr=.3, wm=1.0, wa=.7, g=.5, mb=.08, kind='brushed'),
    'parker':    dict(c=(.055, .057, .053), r=.6, m=.5, wc=(.5, .5, .5), wr=.28, wm=1.0, wa=.8, g=.6, mb=.12, kind='blast'),
    'steel':     dict(c=(.3, .3, .31), r=.32, m=1.0, wc=(.6, .6, .6), wr=.22, wm=1.0, wa=.5, g=.4, mb=.05, kind='brushed'),
    'slide':     dict(c=(.035, .036, .04), r=.42, m=.75, wc=(.4, .4, .41), wr=.28, wm=1.0, wa=.2, g=.6, mb=.08, kind='brushed'),   # pistol slide: blued, light edge wear only (dense serrations)
    'blackened': dict(c=(.012, .012, .013), r=.6, m=.3, wc=(.012, .012, .013), wr=.6, wm=.3, wa=0, g=0, mb=0, kind=''),
    'blued':     dict(c=(.035, .036, .04), r=.4, m=.75, wc=(.55, .55, .56), wr=.25, wm=1.0, wa=.45, g=.6, mb=.08, kind='brushed'),
    'paint_blk': dict(c=(.028, .028, .029), r=.48, m=.1, wc=(.38, .38, .39), wr=.3, wm=1.0, wa=.75, g=.6, mb=.1, kind='blast'),
    'rubber':    dict(c=(.022, .022, .022), r=.88, m=0.0, wc=(.05, .05, .05), wr=.7, wm=0.0, wa=.2, g=.8, mb=.5, kind='stipple'),
    'mag':       dict(c=(.05, .052, .054), r=.48, m=.5, wc=(.6, .6, .6), wr=.3, wm=1.0, wa=.8, g=.6, mb=.1, kind='blast'),
    'wood':      dict(c=(.2, .05, .018), r=.4, m=0.0, wc=(.32, .14, .05), wr=.55, wm=0.0, wa=.7, g=.7, mb=.2, kind='wood'),
    'plum':      dict(c=(.09, .03, .022), r=.45, m=0.0, wc=(.16, .07, .05), wr=.38, wm=0.0, wa=.5, g=.7, mb=.1, kind='ribsz'),
    'olive':     dict(c=(.06, .07, .04), r=.6, m=0.0, wc=(.16, .16, .12), wr=.45, wm=0.0, wa=.55, g=.7, mb=.2, kind='stipple_fine'),
    'red':       dict(c=(.45, .02, .015), r=.45, m=0.0, wc=(.6, .15, .1), wr=.4, wm=0.0, wa=.3, g=.3, mb=.05, kind=''),
    'whitepl':   dict(c=(.62, .62, .6), r=.35, m=0.0, wc=(.75, .75, .73), wr=.3, wm=0.0, wa=.2, g=.4, mb=.03, kind=''),
    'brass':     dict(c=(.75, .55, .25), r=.3, m=1.0, wc=(.9, .75, .45), wr=.2, wm=1.0, wa=.5, g=.5, mb=.03, kind=''),
    'paint_wht': dict(c=(.7, .7, .68), r=.5, m=0.0, wc=(.7, .7, .68), wr=.5, wm=0.0, wa=0, g=.3, mb=0, kind=''),
    'paint_red': dict(c=(.5, .03, .02), r=.5, m=0.0, wc=(.5, .03, .02), wr=.5, wm=0.0, wa=0, g=.3, mb=0, kind=''),
    'checker':   dict(c=(.026, .026, .028), r=.68, m=0.0, wc=(.075, .075, .075), wr=.5, wm=0.0, wa=.45, g=.7, mb=.15, kind='checker'),
    'scope':     dict(c=(.025, .025, .027), r=.38, m=.4, wc=(.55, .55, .56), wr=.3, wm=1.0, wa=.6, g=.4, mb=.06, kind='brushed'),
}


def build_recipe(mat, rec, mask_img, uvname):
    """Builds the procedural network inside mat; returns NB + sockets dict."""
    nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    nb = NB(mat)
    R = RECIPES[rec]
    co = nb.coord()
    # baked masks (R edge, G cavity, B ao)
    ti = nb.new('ShaderNodeTexImage'); ti.image = mask_img; ti.interpolation = 'Linear'
    uv = nb.new('ShaderNodeUVMap'); uv.uv_map = uvname; nb.L.new(uv.outputs[0], ti.inputs[0])
    edge, cav, ao = nb.sep(ti.outputs['Color'])
    # breakup noises
    n1 = nb.noise(co, 55, 8, .62)
    n2 = nb.noise(co, 220, 6, .6)
    n3 = nb.noise(co, 9, 3, .5)
    # wear: edges broken up by noise, suppressed in concave occluded corners
    em = nb.smooth(edge, .1, .42)                                     # convex edges only
    brk = nb.add(nb.mul(n1, .7), nb.mul(n2, .3))                       # chipped, not continuous
    wear = nb.mul(nb.mul(em, nb.smooth(brk, .36, .56)), R['wa'])
    wear = nb.mul(wear, nb.smooth(ao, .55, .85))
    # grime in cavities + broad AO, broken up
    gm = nb.mul(nb.add(nb.smooth(cav, .05, .5), nb.mul(nb.sub(1.0, ao), .6)), nb.add(.35, n3))
    gm = nb.mul(nb.smooth(gm, .1, .9), R['g'])
    # base variation (large-scale tone + fine mottling)
    base = nb.rgb(R['c'])
    tone = nb.add(.86, nb.mul(n3, .28))
    col = nb.mixc(1.0, base, nb.comb(tone, tone, tone), 'MULTIPLY')
    kind = R['kind']
    height = nb.mul(n2, R['mb'] * .6)
    rough = nb.add(R['r'], nb.mul(nb.sub(n1, .5), .14))
    if kind == 'wood':
        # stretched grain along the gun (Blender -Y)
        cg = nb.coord((1.0, .06, 1.0))
        gr = nb.noise(cg, 60, 3, .5, dist=4.0)
        rings = nb.wave(nb.coord((1, .08, 1)), 90, 'X', dist=12.0, prof='SIN', det=2.0)
        g2 = nb.add(nb.mul(gr, .6), nb.mul(rings, .4))
        dark = nb.rgb((R['c'][0] * .45, R['c'][1] * .38, R['c'][2] * .35))
        col = nb.mixc(nb.smooth(g2, .35, .75), col, dark)
        height = nb.add(height, nb.mul(g2, .08))
        rough = nb.add(rough, nb.mul(g2, .1))
    elif kind == 'stipple':
        st = nb.voronoi(co, 900, 'F1')
        height = nb.add(height, nb.mul(nb.smooth(st, 0.0, .9), .6))
        rough = nb.add(rough, nb.mul(st, .06))
    elif kind == 'checker':
        # pyramid checkering: grooves along two diagonal families in the Blender Y/Z (= game z/y) plane, ~1.1 mm pitch
        xyz = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(co, xyz.inputs[0])
        k = 2600.0
        s1 = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(nb.add(xyz.outputs['Y'], xyz.outputs['Z']), k)))
        s2 = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(nb.sub(xyz.outputs['Y'], xyz.outputs['Z']), k)))
        h = nb.mn(s1, s2)
        height = nb.add(height, nb.mul(h, .9))
        rough = nb.add(rough, nb.mul(nb.sub(1.0, h), .08))
        col = nb.mixc(nb.mul(nb.sub(1.0, h), .5), col, nb.rgb((.012, .012, .013)))
    elif kind == 'ribsz':
        # fine vertical grooves (AKM bakelite grip): bands along Blender Y (= game Z), 1.6 mm pitch
        w = nb.wave(co, 196.0, 'Y', prof='SIN')       # period = 2*pi/(20*scale) = 1.6 mm
        height = nb.add(height, nb.mul(nb.smooth(w, .15, .85), .7))
        col = nb.mixc(nb.mul(nb.sub(1.0, nb.smooth(w, .1, .5)), .35), col, nb.rgb((.03, .01, .008)))
    elif kind == 'stipple_fine':
        st = nb.noise(co, 1400, 2, .5)
        height = nb.add(height, nb.mul(st, .25))
    elif kind == 'brushed':
        bco = nb.coord((1.0, .02, 1.0))
        br = nb.noise(bco, 900, 2, .4)
        rough = nb.add(rough, nb.mul(nb.sub(br, .5), .12))
        height = nb.add(height, nb.mul(br, .05))
    elif kind == 'blast':
        bl = nb.noise(co, 2500, 1, .5)
        rough = nb.add(rough, nb.mul(nb.sub(bl, .5), .1))
        height = nb.add(height, nb.mul(bl, .12))
    # fine scratches: thin stretched noise lines -> roughness + slight brightening
    sc = nb.noise(nb.coord((1.0, .03, 1.0)), 380, 2, .5)
    scr = nb.mul(nb.smooth(sc, .68, .74), nb.smooth(n3, .45, .7))
    # compose colour
    grime_c = nb.rgb((.045, .04, .034))
    dust_c = nb.rgb((.16, .145, .12))
    col = nb.mixc(nb.mul(gm, .55), col, grime_c)
    up = nb.smooth(nb.math('MULTIPLY', nb.sep(nb.geo('Normal'))[2], 1.0), .5, 1.0)
    dust = nb.mul(nb.mul(up, nb.smooth(n1, .45, .8)), R['g'] * .3)
    col = nb.mixc(dust, col, dust_c)
    col = nb.mixc(nb.mul(scr, .25 if R['wa'] > 0 else 0), col, nb.rgb(R['wc']))
    col = nb.mixc(wear, col, nb.rgb(R['wc']))
    rough = nb.mixf(gm, rough, .85)
    rough = nb.mixf(nb.mul(scr, .6), rough, R['wr'])
    rough = nb.mixf(wear, rough, R['wr'])
    rough = nb.math('MAXIMUM', nb.math('MINIMUM', rough, .95), .08)
    metal = nb.mixf(wear, R['m'], R['wm'])
    metal = nb.mixf(nb.mul(gm, .7), metal, 0.0)
    height = nb.sub(height, nb.mul(wear, .15))
    return nb, dict(col=col, rough=rough, metal=metal, height=height, ao=ao, hs=.6 if kind == 'stipple' else .45)


# ----------------------------------------------------------------------------------------------
# UV + bake
# ----------------------------------------------------------------------------------------------
def unwrap(gun, margin=.0035):
    t = time.time()
    meshes = [o for o in gun.scene.objects if o.type == 'MESH']
    for o in gun.scene.objects: o.select_set(False)
    for o in meshes:
        o.select_set(True)
        if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    try:
        bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE')
    except Exception as e:
        log('pack fallback', e); bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')
    log('unwrap', round(time.time() - t, 1), 's')


def _img(name, res, cs, flt=False):
    im = bpy.data.images.new(name, res, res, alpha=False, float_buffer=flt)
    im.colorspace_settings.name = cs
    return im


def _set_target(mats, img):
    for m in mats:
        nt = m.node_tree
        tn = nt.nodes.get('__bake__') or nt.nodes.new('ShaderNodeTexImage')
        tn.name = '__bake__'; tn.image = img
        for n in nt.nodes: n.select = False
        tn.select = True; nt.nodes.active = tn


def _bake(kind, samples, **kw):
    sc = bpy.context.scene
    sc.cycles.samples = samples
    meshes = [o for o in sc.objects if o.type == 'MESH']
    for o in sc.objects: o.select_set(o in meshes)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.bake(type=kind, margin=12 if not FAST else 4, margin_type='EXTEND', use_clear=True, **kw)


def bake(gun, edge_r=.0012):
    """Mask pass, then baseColor / ORM / normal.  Replaces procedural materials with one glTF material."""
    t0 = time.time()
    sc = gun.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.cycles.use_denoising = False
    sc.render.bake.margin = 12
    res = gun.res
    uvname = 'UVMap'
    mats = [m for k, m in gun.mats.items() if k not in NOBAKE and m.users > 0]
    # --- pass 0: masks (edge from Bevel-node normal deviation, small-radius cavity, broad AO) ---
    mask = _img(gun.id + '_mask', res, 'Non-Color', flt=True)
    for m in mats:
        nt = m.node_tree
        for n in list(nt.nodes): nt.nodes.remove(n)
        nb = NB(m)
        bev = nb.new('ShaderNodeBevel', samples=8); bev.inputs['Radius'].default_value = edge_r
        gN = nb.geo('Normal')
        d = nb.vdot(bev.outputs['Normal'], gN)
        edge = nb.lin(nb.sub(1.0, d), .004, .12)
        ao1 = nb.new('ShaderNodeAmbientOcclusion', samples=8, only_local=False); ao1.inputs['Distance'].default_value = .004
        ao2 = nb.new('ShaderNodeAmbientOcclusion', samples=12, only_local=False); ao2.inputs['Distance'].default_value = .03
        cav = nb.sub(1.0, ao1.outputs['AO'])
        em = nb.new('ShaderNodeEmission'); nb.put(em.inputs['Color'], nb.comb(edge, cav, ao2.outputs['AO']))
        out = nb.new('ShaderNodeOutputMaterial'); nb.L.new(em.outputs[0], out.inputs['Surface'])
    _set_target(mats, mask)
    t = time.time(); _bake('EMIT', 4 if FAST else 24); log('bake mask', round(time.time() - t, 1), 's')
    # --- build recipes ---
    socks = {}
    for k, m in gun.mats.items():
        if k in NOBAKE or m.users == 0: continue
        nb, s = build_recipe(m, k, mask, uvname)
        em = nb.new('ShaderNodeEmission')
        bs = nb.new('ShaderNodeBsdfPrincipled')
        nb.put(bs.inputs['Base Color'], s['col']); nb.put(bs.inputs['Roughness'], s['rough']); nb.put(bs.inputs['Metallic'], s['metal'])
        nrm = nb.bump(s['height'], s['hs'], .0004)
        nb.put(bs.inputs['Normal'], nrm)
        out = nb.new('ShaderNodeOutputMaterial')
        socks[k] = (nb, s, em, bs, out)
    imgs = {}
    for pas in ('base', 'orm', 'normal'):
        cs = 'sRGB' if pas == 'base' else 'Non-Color'
        img = imgs[pas] = _img(gun.id + '_' + pas, res, cs)
        for k, (nb, s, em, bs, out) in socks.items():
            for l in list(out.inputs['Surface'].links): nb.L.remove(l)
            if pas == 'base':
                nb.put(em.inputs['Color'], s['col']); nb.L.new(em.outputs[0], out.inputs['Surface'])
            elif pas == 'orm':
                nb.put(em.inputs['Color'], nb.comb(s['ao'], s['rough'], s['metal'])); nb.L.new(em.outputs[0], out.inputs['Surface'])
            else:
                nb.L.new(bs.outputs[0], out.inputs['Surface'])
        _set_target([m for k, m in gun.mats.items() if k in socks], img)
        t = time.time()
        if pas == 'normal': _bake('NORMAL', 1 if FAST else 4, normal_space='TANGENT')
        else: _bake('EMIT', 1 if FAST else 4)
        log('bake', pas, round(time.time() - t, 1), 's')
    gun.imgs = imgs
    # --- the single glTF material ---
    gm = bpy.data.materials.new(gun.id + '_mat'); gm.use_nodes = True
    nb = NB(gm); nt = gm.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nb.new('ShaderNodeBsdfPrincipled'); out = nb.new('ShaderNodeOutputMaterial'); nb.L.new(bs.outputs[0], out.inputs['Surface'])
    tb = nb.new('ShaderNodeTexImage'); tb.image = imgs['base']; nb.L.new(tb.outputs['Color'], bs.inputs['Base Color'])
    to = nb.new('ShaderNodeTexImage'); to.image = imgs['orm']
    sp = nb.new('ShaderNodeSeparateColor'); nb.L.new(to.outputs['Color'], sp.inputs[0])
    nb.L.new(sp.outputs['Green'], bs.inputs['Roughness']); nb.L.new(sp.outputs['Blue'], bs.inputs['Metallic'])
    grp = gltf_settings_group()
    gn = nb.new('ShaderNodeGroup'); gn.node_tree = grp; nb.L.new(sp.outputs['Red'], gn.inputs['Occlusion'])
    tn = nb.new('ShaderNodeTexImage'); tn.image = imgs['normal']
    nm = nb.new('ShaderNodeNormalMap'); nm.uv_map = uvname; nb.L.new(tn.outputs['Color'], nm.inputs['Color']); nb.L.new(nm.outputs[0], bs.inputs['Normal'])
    for ob in sc.objects:
        if ob.type != 'MESH': continue
        for i, slot in enumerate(ob.material_slots):
            if slot.material and slot.material.name in socks:
                ob.material_slots[i].material = gm
    gun.gmat = gm
    consolidate_slots(sc)
    # plain transmissive / lens materials
    for k in NOBAKE:
        if k in gun.mats and gun.mats[k].users: plain_material(gun.mats[k], k)
    # save textures as PNG for inspection
    for k, im in imgs.items():
        im.filepath_raw = os.path.join(TMP, '%s_%s.png' % (gun.id, k)); im.file_format = 'PNG'; im.save()
    log('bake total', round(time.time() - t0, 1), 's')


def consolidate_slots(sc):
    """merge duplicate material slots (after the baked material replaced many procedural ones)"""
    for ob in sc.objects:
        if ob.type != 'MESH': continue
        mats = [sl.material for sl in ob.material_slots]
        uniq = []
        for m in mats:
            if m not in uniq: uniq.append(m)
        if len(uniq) == len(mats): continue
        remap = [uniq.index(m) for m in mats]
        idx = [0] * len(ob.data.polygons); ob.data.polygons.foreach_get('material_index', idx)
        idx = [remap[i] for i in idx]
        ob.data.materials.clear()
        for m in uniq: ob.data.materials.append(m)
        ob.data.polygons.foreach_set('material_index', idx); ob.data.update()


def gltf_settings_group():
    g = bpy.data.node_groups.get('glTF Material Output')
    if g: return g
    g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g.interface.new_socket('Thickness', in_out='INPUT', socket_type='NodeSocketFloat')
    return g


def plain_material(m, kind):
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs['Surface'])
    I = bs.inputs
    if kind == 'glass':
        I['Base Color'].default_value = (.92, .95, .96, 1); I['Roughness'].default_value = .05; I['Transmission Weight'].default_value = 1.0; I['IOR'].default_value = 1.5
    elif kind == 'lens':
        I['Base Color'].default_value = (.02, .035, .05, 1); I['Roughness'].default_value = .02; I['Metallic'].default_value = .0
        I['Coat Weight'].default_value = 1.0; I['Specular IOR Level'].default_value = 1.0
    elif kind in ('amber', 'liquid'):
        I['Base Color'].default_value = (.85, .45, .08, 1); I['Roughness'].default_value = .08; I['Transmission Weight'].default_value = 1.0; I['IOR'].default_value = 1.34


# ----------------------------------------------------------------------------------------------
# preview render (Cycles, 960x540, procedural studio)
# ----------------------------------------------------------------------------------------------
def studio_preview(gun, path, view='right34', samples=None, res=(960, 540), extra_hide=()):
    sc = gun.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.cycles.samples = samples or (16 if FAST else 64)
    try:
        sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    try: sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception: pass
    # bounds
    mn, mxv = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in sc.objects:
        if o.type != 'MESH' or o.name in extra_hide: continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w)); mxv = Vector(map(max, mxv, w))
    ctr = (mn + mxv) / 2; size = (mxv - mn).length
    # world: dark studio gradient (reads as a cyclorama) — reflections come mostly from the softboxes
    wd = bpy.data.worlds.new('studio'); sc.world = wd; wd.use_nodes = True
    nt = wd.node_tree; N = nt.nodes; L = nt.links
    bg = N['Background']; tc = N.new('ShaderNodeTexCoord'); sepx = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Generated'], sepx.inputs[0])
    rp = N.new('ShaderNodeValToRGB'); L.new(sepx.outputs['Z'], rp.inputs[0])
    rp.color_ramp.elements[0].position = .45; rp.color_ramp.elements[0].color = (.012, .012, .014, 1)
    rp.color_ramp.elements[1].position = .8; rp.color_ramp.elements[1].color = (.16, .17, .19, 1)
    L.new(rp.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = .5
    # floor: dark satin so the gun's silhouette and a soft reflection read
    bpy.ops.mesh.primitive_plane_add(size=30, location=(ctr.x, ctr.y, mn.z - .004))
    floor = bpy.context.active_object; floor.name = '__floor'
    fm = bpy.data.materials.new('__floor'); fm.use_nodes = True
    fb = fm.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (.02, .021, .024, 1); fb.inputs['Roughness'].default_value = .5
    floor.data.materials.append(fm)
    def area(name, loc, energy, size, color=(1, 1, 1), sy=None):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.color = color
        if sy: ld.shape = 'RECTANGLE'; ld.size = size; ld.size_y = sy
        else: ld.size = size
        lo = bpy.data.objects.new(name, ld); sc.collection.objects.link(lo); lo.location = loc
        d = ctr - Vector(loc); lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return lo
    s = max(size, .3)
    area('key', ctr + Vector((-.15, .25, 1.6)) * s, 18 * s * s, 1.0 * s, (1, .96, .9), sy=.5 * s)    # big top-front softbox
    area('fill', ctr + Vector((-1.4, -1.1, .15)) * s, 3 * s * s, 1.4 * s, (.85, .92, 1))
    area('rimL', ctr + Vector((.8, 1.2, .5)) * s, 30 * s * s, .25 * s, (1, 1, 1), sy=1.2 * s)       # strip lights behind: edge highlights
    area('rimR', ctr + Vector((-.6, 1.4, .9)) * s, 22 * s * s, .25 * s, (.9, .95, 1), sy=1.2 * s)
    area('kick', ctr + Vector((1.2, -1.2, .9)) * s, 8 * s * s, .8 * s, (1, .95, .9))
    # camera
    cd = bpy.data.cameras.new('cam'); cd.lens = 60
    cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    dirs = {'right34': Vector((-1.0, -.62, .42)), 'left34': Vector((1.0, -.62, .42)), 'right': Vector((-1, -.02, .05)), 'left': Vector((1, -.02, .05)),
            'front34': Vector((-.6, -1.0, .35)), 'rear34': Vector((-.7, .9, .45))}
    dv = dirs.get(view, dirs['right34']).normalized()
    # fit: iterate the distance until the projected bounding box fills ~86% of the frame (width or height)
    from bpy_extras.object_utils import world_to_camera_view
    corners = [Vector((x, y, z)) for x in (mn.x, mxv.x) for y in (mn.y, mxv.y) for z in (mn.z, mxv.z)]
    dist = size * 2
    for _ in range(12):
        cam.location = ctr + dv * dist
        cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.view_layer.update()
        ext = max(max(abs(p.x - .5), abs(p.y - .5)) for p in (world_to_camera_view(sc, cam, c) for c in corners))
        dist *= ext / .43
    sc.render.filepath = path
    sc.render.image_settings.file_format = 'PNG'
    t = time.time(); bpy.ops.render.render(write_still=True); log('preview', path, round(time.time() - t, 1), 's')
    # clean up preview objects so export stays pure
    for o in list(sc.objects):
        if o.name.startswith('__floor') or o.type in ('LIGHT', 'CAMERA'):
            bpy.data.objects.remove(o)


# ----------------------------------------------------------------------------------------------
# export + compression + manifest
# ----------------------------------------------------------------------------------------------
def export(gun, path, objs=None):
    for o in gun.scene.objects: o.select_set(False)
    sel = objs is not None
    if sel:
        for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=sel, export_apply=True, export_yup=True,
                              export_tangents=True, export_image_format='AUTO', export_cameras=False, export_lights=False,
                              export_extras=False, export_animations=False)
    return path


def compress(src, dst, normal_q=95):
    """WebP textures first (base/ORM q85, normal q<normal_q>), then meshopt (quantize + EXT_meshopt_compression) LAST,
    because a later gltf-transform pass would write the geometry back uncompressed.  Never simplify."""
    t1 = src.replace('.glb', '_w1.glb'); t2 = src.replace('.glb', '_w2.glb')
    def run(*a):
        r = subprocess.run([GT, *a], capture_output=True, text=True)
        if r.returncode: log('gltf-transform FAIL', a, r.stdout[-400:], r.stderr[-400:]); raise SystemExit(1)
    run('webp', src, t1, '--slots', '{baseColorTexture,metallicRoughnessTexture,occlusionTexture}', '--quality', '85')
    run('webp', t1, t2, '--slots', 'normalTexture', '--quality', str(normal_q))
    run('meshopt', t2, dst, '--level', 'high')
    for f in (t1, t2): os.remove(f)
    return os.path.getsize(dst)


def manifest_put(entry):
    p = os.path.join(ROOT, 'manifest.json')
    data = []
    if os.path.exists(p):
        try: data = json.load(open(p))
        except Exception: data = []
    data = [d for d in data if d.get('id') != entry['id']] + [entry]
    order = ['k2', 'tscope', 'pistol', 'ak', 'syr', 'radio', 'k2c1', 'k1', 'k7']
    data.sort(key=lambda d: order.index(d['id']) if d['id'] in order else 99)
    with open(p, 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(d, separators=(',', ':')) for d in data) + '\n]\n')


# ----------------------------------------------------------------------------------------------
# LOD1: decimated single mesh, base + ORM at 256 px (no normal map), same anchors
# ----------------------------------------------------------------------------------------------
def make_lod1(gun, path, target=2300, keep=()):
    sc = gun.scene
    meshes = [o for o in sc.objects if o.type == 'MESH']
    # parts listed in keep stay separate nodes (e.g. a rocket that must hide); others are joined into 'lod1'
    keep = [n for n in keep if n in sc.objects]
    join = [o for o in meshes if o.name not in keep]
    act = [o for o in join if o.name == 'body'][0] if any(o.name == 'body' for o in join) else join[0]
    with bpy.context.temp_override(active_object=act, object=act, selected_objects=join, selected_editable_objects=join):
        bpy.ops.object.join()
    act.name = 'lod1'
    for o in list(sc.objects):
        if o.type == 'EMPTY' and o.name.startswith('part_') and o.name not in keep: bpy.data.objects.remove(o)
    allm = [act] + [sc.objects[n] for n in keep if n in sc.objects]
    import bmesh as _bm
    for o in allm:
        bm = _bm.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
        seen, kill = set(), []
        for f in bm.faces:
            if f.index in seen: continue
            isl, stack = [], [f]; seen.add(f.index)
            while stack:
                q = stack.pop(); isl.append(q)
                for e in q.edges:
                    for nf in e.link_faces:
                        if nf.index not in seen: seen.add(nf.index); stack.append(nf)
            vs = [v.co for q in isl for v in q.verts]
            d = (Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs))) - Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))).length
            if d < .0075: kill.extend(isl)
        _bm.ops.delete(bm, geom=list(set(kill)), context='FACES')
        bm.to_mesh(o.data); bm.free()
    for o in allm:     # weld + plain normals first: custom split normals block the collapse decimator
        with bpy.context.temp_override(object=o, active_object=o):
            try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
            except Exception as e: log('clear normals', e)
        bm = _bm.new(); bm.from_mesh(o.data)
        _bm.ops.remove_doubles(bm, verts=bm.verts, dist=.00015)
        bm.to_mesh(o.data); bm.free()
    cur = gun.tris(allm)
    for it in range(6):
        if cur <= target: break
        for o in allm:
            m = o.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = max(.02, target / cur * .97)
            m.use_collapse_triangulate = True
            with bpy.context.temp_override(object=o, active_object=o):
                bpy.ops.object.modifier_apply(modifier='dec')
        cur = gun.tris(allm)
    for o in allm:
        with bpy.context.temp_override(object=o, active_object=o):
            try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
            except Exception as e: log('clear normals', e)
        o.data.use_auto_smooth = True; o.data.auto_smooth_angle = math.radians(40)
    # small textures, no normal map
    m = gun.gmat.copy(); m.name = gun.id + '_lod1_mat'
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type == 'NORMAL_MAP': nt.nodes.remove(n)
        elif n.type == 'TEX_IMAGE':
            if n.image.name.endswith('_normal'): nt.nodes.remove(n); continue
            im = n.image.copy(); im.name = n.image.name + '_256'; im.scale(256, 256); n.image = im
    for o in allm:
        for i, sl in enumerate(o.material_slots):
            if sl.material == gun.gmat: o.material_slots[i].material = m
    gun.root.name = gun.id + '_lod1'
    export(gun, path)
    return cur


def finalize(gun, *, preview_view='right34', parts=(), notes='', lod_keep=(), edge_r=.0012, normal_q=95, compare=None):
    """unwrap -> bake -> anchors -> preview -> export -> compress -> LOD1 -> manifest"""
    unwrap(gun)
    bake(gun, edge_r=edge_r)
    gun.add_anchors()
    tris0 = gun.tris()
    prev = os.path.join(ROOT, 'preview', gun.id + '.png')
    studio_preview(gun, prev, view=preview_view)
    raw = os.path.join(TMP, gun.id + '_raw.glb')
    export(gun, raw)
    out = os.path.join(ROOT, 'glb', gun.id + '.glb')
    size0 = compress(raw, out, normal_q)
    # LOD1
    raw1 = os.path.join(TMP, gun.id + '_lod1_raw.glb')
    tris1 = make_lod1(gun, raw1, keep=lod_keep)
    out1 = os.path.join(ROOT, 'glb', gun.id + '_lod1.glb')
    size1 = compress(raw1, out1, normal_q)
    entry = dict(id=gun.id, file='glb/%s.glb' % gun.id, lod1='glb/%s_lod1.glb' % gun.id, tris0=tris0, tris1=tris1,
                 bytes=size0, bytes_lod1=size1, anchors={k: list(v) for k, v in gun.anchors.items()},
                 parts=sorted(n for n in gun.nodes if n.startswith('part_')),
                 pivots={k: list(v) for k, v in gun.pivots.items() if k.startswith('part_')}, notes=notes)
    manifest_put(entry)
    log('DONE', gun.id, 'tris0', tris0, 'tris1', tris1, 'bytes', size0, size1, 'total', round(time.time() - gun.t0, 1), 's')
    return entry
