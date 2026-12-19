# k2.py — Daewoo K2 assault rifle (5.56 mm): TKW first-person viewmodel grade, 2k maps (DESIGN §3.3 "common/k2").
# games: tkw skw
# budget: 34000 0.85
# maps: 2k
# Frame (bone 17, arms.md §8.4): origin = right-fist grip centre, +Z muzzle, +Y up, +X = the gun's left. Metres.
# Empties pt_* = G.gunModels.k2.pt (source/mod_guns.js "R.k2 = D(", checked by check.js through k2.anchors.json).
# Moving nodes (EMPTY at the pivot, mesh child '<node>_mesh'):
#   bolt     charging handle + visible bolt carrier, slides -Z ~.09
#   mag      STANAG magazine, drops along -Y (pivot = top of the well)
#   stock    folding stock, folds to the RIGHT about +Y through the hinge (rotate up to ~-180 deg)
#   trigger  rotates about X through its pin · selector  rotates about X through its axle: stops 0 = 안 (safe), +0.44 = 단 (semi),
#            +0.87 = 점 (3-round burst), +1.31 rad = 연 (auto)
#   bolt_catch  left, behind the magwell, rocks about +Z through its roll pin: ~ -0.12 rad = locked (bolt held open), ~ +0.1 = pressed (release)
#   dust_cover  ejection-port cover, hinged at the bottom of the port, about +Z: rest 0 = closed, ~ +2.2 rad = open (pops on the first shot)
#   mag_release  button (right side), pressed = local +X ~ .003
#   charging_handle  nested under bolt (fixed to the carrier on the real K2: reciprocating, AK-style) — no own motion
# Real K2 controls (QUALITY §7): bolt carrier + reciprocating charging handle, bolt catch (last-round hold-open), ejection-port dust
# cover, selector 안/단/점/연, mag release button (right), trigger. NO forward assist (the handle rides on the carrier, so the bolt is
# pushed home by hand) — unlike the M16.
# Real K2: length 980 mm stock open (here muzzle .66 -> pad -.303 = 963 mm + device), barrel 465 mm, 3.26 kg, 30-rd STANAG.
# P04b realism pass: layered materials (RZ section below, also imported by k5/akm/syr/radio/muzzle_cards), stamped
# markings, selector 안/단/점/연, handled-spot polish, carbon at the muzzle / gas port / ejection port, hinged dust cover (node), pt_ej,
# bolt carrier in a real-depth ejection port, handguard vents. Nodes, pivots and empties unchanged (P11 codes against them).
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import fillet, bez, arc, rrect, resample, PI
from mathutils import Vector

# ======================================================================= RZ — realism layer (P04b, QUALITY.md §2–§4)
# Shared by k5 / akm / syr / radio / muzzle_cards through `import k2 as RZ` (the lib stays P04's; see notes P04b.md REQUESTS).
#   RZ.setup(kit, shots=..., fp=..., closeups=[...])   swaps K.build_recipe -> recipe() and K.turntable -> shots()
#   RZ.polish(a, b, r, amt)   handled spots (capsule a..b, engine frame): thinner finish, worn edges, smoother roughness, smudges
#   RZ.carbon(a, b, r, amt)   powder fouling (muzzle, gas port, ejection port)
#   RZ.decal(text, at, n, up, h, mode, col, mats)   stamped / painted / moulded markings, planar projection (PIL atlas)
# recipe() layers per material: per-part (island) + macro value variation, sun fade, finish micro texture, edge wear in 1–2
# stages (finish -> primer/bare), handled polish, cavity grime + oil, carbon, dust (up faces + crevices), directional
# scratches, decals; roughness varies in every layer; metallic 1 only where bare metal shows.
CTX = dict(kit=None, polish=[], carbon=[], decals=[], shots='P04b', fp=None, closeups=[], dust=1.0, grime=1.0, spp=None)
FONTS = dict(sans='/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf', mono='/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',
             ko='/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', thin='/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed.ttf')


def setup(kit, shots='P04b', fp=None, closeups=(), dust=1.0, grime=1.0, spp=None):
    CTX.update(kit=kit, polish=[], carbon=[], decals=[], shots=shots, fp=fp, closeups=list(closeups), dust=dust, grime=grime, spp=spp)
    K.build_recipe = recipe
    K.turntable = shots_render


def polish(a, b, r, amt=1.0): CTX['polish'].append((tuple(a), tuple(b), r, amt))
def carbon(a, b, r, amt=1.0): CTX['carbon'].append((tuple(a), tuple(b), r, amt))


def decal(text, at, n, up, h, mode='engrave', col=(.75, .75, .72), mats=None, font='sans', depth=1.0, band=.004, spacing=0):
    """text marking centred at `at` on a face with outward normal n, text up = up (engine frame); h = cap height (m).
    mode: engrave (cut, grime-filled) | fill (engraved + paint) | paint | raised (moulded) | recess (vents, deep, dark)"""
    CTX['decals'].append(dict(text=text, at=tuple(at), n=tuple(n), up=tuple(up), h=h, mode=mode, col=col, mats=mats, font=font,
                              depth=depth, band=band, spacing=spacing))


EJ = {}            # directed empties (QUALITY §8): name -> dict(dir, extras) — applied after skw3 made the EMPTY objects
_ORIG = {}


def eject(kit, p, d, case, v=None, spin=None, name='pt_ej'):
    """pt_ej: EMPTY at the ejection-port centre p, local +Z = ejection direction d (engine frame), extras for the casing sim (P11b):
    dir (unit, gun frame), case (node in common/casings.glb), v (nominal exit speed m/s), spin (end-over-end tumble, rad/s,
    about the axis dir x bore; case long axis starts parallel to the bore = gun +Z, mouth forward)"""
    kit.empty(name, p)
    dv = Vector(d).normalized()
    ex = dict(dir=[round(c, 4) for c in dv], case=case)
    if v is not None: ex['v'] = v
    if spin is not None: ex['spin'] = spin
    EJ[name] = ex
    if 'empties' not in _ORIG:
        _ORIG['empties'] = K.empties; K.empties = _empties


def _empties(kit):
    objs = _ORIG['empties'](kit)
    for e in objs:
        ex = EJ.get(e.name)
        if not ex: continue
        e.rotation_mode = 'QUATERNION'
        e.rotation_quaternion = Vector(K.g2b(ex['dir'])).to_track_quat('-Y', 'Z')   # Blender -Y = engine +Z
        for k, v in ex.items(): e[k] = v
    return objs


def _atlas(path):
    """render every decal into one grey atlas (PIL) -> [(u0, v0, u1, v1, w_m, h_m)] per decal"""
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
    CAP = 72
    tiles = []
    for d in CTX['decals']:
        f = ImageFont.truetype(FONTS[d['font']], int(CAP * 1.35))
        capb = f.getbbox('H'); cap_px = capb[3] - capb[1]
        dr = ImageDraw.Draw(Image.new('L', (8, 8)))
        bb = dr.multiline_textbbox((0, 0), d['text'], font=f, spacing=d['spacing'] or int(cap_px * .45), align='center')
        pad = 10
        bb = [int(math.floor(bb[0])), int(math.floor(bb[1])), int(math.ceil(bb[2])), int(math.ceil(bb[3]))]
        W, H = bb[2] - bb[0] + 2 * pad, bb[3] - bb[1] + 2 * pad
        im = Image.new('L', (W, H), 0)
        ImageDraw.Draw(im).multiline_text((pad - bb[0], pad - bb[1]), d['text'], fill=255, font=f, spacing=d['spacing'] or int(cap_px * .45), align='center')
        im = im.filter(ImageFilter.GaussianBlur(1.2 if d['mode'] in ('engrave', 'fill', 'raised', 'recess') else .6))
        s = d['h'] / cap_px
        tiles.append((im, W * s, H * s))
    AW = 4096; x = y = rowh = 0; pos = []
    for im, *_ in tiles:
        w, h = im.size
        if x + w > AW: x = 0; y += rowh + 4; rowh = 0
        pos.append((x, y)); x += w + 4; rowh = max(rowh, h)
    AH = max(256, int(math.ceil((y + rowh + 4) / 256.0)) * 256)
    at = Image.new('L', (AW, AH), 0)
    out = []
    for (im, wm, hm), (px, py) in zip(tiles, pos):
        at.paste(im, (px, py)); w, h = im.size
        out.append((px / AW, 1 - (py + h) / AH, (px + w) / AW, 1 - py / AH, wm, hm))
    at.save(path)
    return out


def _vm(nb, op, a, b=None, s=None):
    n = nb.new('ShaderNodeVectorMath', operation=op)
    nb.put(n.inputs[0], tuple(a) if isinstance(a, Vector) else a)
    if b is not None: nb.put(n.inputs[1], tuple(b) if isinstance(b, Vector) else b)
    if s is not None: nb.put(n.inputs[3], s)
    return n.outputs['Value'] if op in ('DOT_PRODUCT', 'DISTANCE', 'LENGTH') else n.outputs['Vector']


def _caps(nb, P, items, noise=None):
    """max over capsule masks (engine-frame a, b, radius, amount) -> float socket (0 if none)"""
    acc = None
    for (a, b, r, amt) in items:
        A, B = K.g2b(a), K.g2b(b)
        AB = B - A
        if AB.length < 1e-6:
            d = _vm(nb, 'DISTANCE', P, A)
        else:
            t = nb.math('DIVIDE', _vm(nb, 'DOT_PRODUCT', _vm(nb, 'SUBTRACT', P, A), AB), AB.length_squared)
            t = nb.math('MINIMUM', nb.math('MAXIMUM', t, 0.0), 1.0)
            C = _vm(nb, 'ADD', _vm(nb, 'SCALE', tuple(AB), s=t), A)
            d = _vm(nb, 'DISTANCE', P, C)
        m = nb.mul(nb.smooth(d, r * .25, r, 1.0, 0.0), amt)
        acc = m if acc is None else nb.mx(acc, m)
    return acc if acc is not None else 0.0


def _decals(nb, P, N, matname):
    """per-mode decal masks for this material -> dict(mode -> [(alpha, d)])"""
    out = {}
    img = CTX.get('atlas_img')
    for d, rect in zip(CTX['decals'], CTX.get('atlas_rects', [])):
        if d['mats'] and matname not in d['mats']: continue
        n = Vector(d['n']).normalized(); up = Vector(d['up']); up = (up - n * up.dot(n)).normalized()
        rt = (-n).cross(up)
        O, Rb, Ub, Nb = K.g2b(d['at']), K.g2b(rt), K.g2b(up), K.g2b(n)
        u0, v0, u1, v1, wm, hm = rect
        dv = _vm(nb, 'SUBTRACT', P, O)
        u = nb.add(nb.math('DIVIDE', _vm(nb, 'DOT_PRODUCT', dv, Rb), wm), .5)
        v = nb.add(nb.math('DIVIDE', _vm(nb, 'DOT_PRODUCT', dv, Ub), hm), .5)
        ins = nb.mul(nb.mul(nb.math('GREATER_THAN', u, 0.0), nb.math('LESS_THAN', u, 1.0)), nb.mul(nb.math('GREATER_THAN', v, 0.0), nb.math('LESS_THAN', v, 1.0)))
        dep = nb.math('ABSOLUTE', _vm(nb, 'DOT_PRODUCT', dv, Nb))
        face = nb.smooth(_vm(nb, 'DOT_PRODUCT', N, Nb), .35, .65)
        band = nb.smooth(dep, d['band'] * .6, d['band'], 1.0, 0.0)
        cx = nb.new('ShaderNodeCombineXYZ')
        nb.put(cx.inputs[0], nb.add(nb.mul(u, u1 - u0), u0)); nb.put(cx.inputs[1], nb.add(nb.mul(v, v1 - v0), v0))
        ti = nb.new('ShaderNodeTexImage'); ti.image = img; ti.interpolation = 'Cubic'; ti.extension = 'CLIP'
        nb.L.new(cx.outputs[0], ti.inputs[0])
        a = nb.mul(nb.mul(nb.sep(ti.outputs['Color'])[0], ins), nb.mul(face, band))
        out.setdefault(d['mode'], []).append((a, d))
    return out


def recipe(mat, R, mask_img, uvname='UVMap', scale=1.0):
    """layered PBR network on the baked masks (R edge, G cavity, B AO) -> (nb, dict(col, rough, metal, height, ao, hs))"""
    nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    nb = K.NB(mat); S = scale
    if CTX['decals'] and CTX.get('atlas_img') is None:
        kit = CTX['kit']; path = os.path.join(K.ARGS['out'] or os.getcwd(), kit.id + '_decals.png')
        CTX['atlas_rects'] = _atlas(path)
        im = K.bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color'; CTX['atlas_img'] = im
    co = nb.coord()
    geo = nb.new('ShaderNodeNewGeometry')
    P, N, isl = geo.outputs['Position'], geo.outputs['Normal'], geo.outputs['Random Per Island']
    nz = nb.sep(N)[2]
    ti = nb.new('ShaderNodeTexImage'); ti.image = mask_img; ti.interpolation = 'Linear'
    uv = nb.new('ShaderNodeUVMap'); uv.uv_map = uvname; nb.L.new(uv.outputs[0], ti.inputs[0])
    edge, cav, ao = nb.sep(ti.outputs['Color'])
    nmac = nb.noise(co, 2.5 * S, 3, .5)
    n1 = nb.noise(co, 55 * S, 8, .62)
    n2 = nb.noise(co, 230 * S, 5, .6)
    n3 = nb.noise(co, 11 * S, 3, .5)
    kind = R['kind']
    pol = _caps(nb, P, CTX['polish']) if R.get('pol', 1) else 0.0
    car = _caps(nb, P, CTX['carbon']) if R.get('car', 1) else 0.0
    # ---- base colour: per-part batch tint + macro value variation + mid tone, optional sun fade on top faces
    var, iv = R.get('var', .14), R.get('isl', .1)
    tone = nb.mul(nb.mul(nb.add(1 - var, nb.mul(nmac, 2 * var)), nb.add(1 - iv, nb.mul(isl, 2 * iv))), nb.add(.94, nb.mul(n3, .12)))
    col = nb.mixc(1.0, nb.rgb(R['c']), nb.comb(tone, tone, tone), 'MULTIPLY')
    if R.get('tint'):
        col = nb.mixc(nb.mul(nb.smooth(nb.noise(co, 4 * S, 2, .5), .45, .7), .5), col, nb.rgb(R['tint']))
    if R.get('fade'):
        fd = nb.mul(nb.mul(nb.smooth(nz, .2, .95), nb.smooth(nmac, .3, .8)), R['fade'])
        c0 = R['c']; col = nb.mixc(fd, col, nb.rgb((c0[0] * 1.9 + .012, c0[1] * 1.9 + .012, c0[2] * 1.85 + .01)))
    height = nb.mul(n2, R['mb'] * .5)
    rough = nb.add(R['r'], nb.add(nb.mul(nb.sub(n1, .5), .12), nb.mul(nb.sub(isl, .5), .1)))
    hs = .45
    # ---- finish micro texture (normal map) by kind
    if kind == 'wood':
        gr = nb.noise(nb.coord((1.0, .35, .04)), 70 * S, 4, .55, dist=3.0)   # grain runs along the stock / handguard (+Z)
        rings = nb.wave(nb.coord((1, .5, .06)), 85 * S, 'X', dist=10.0, prof='SIN', det=2.0)
        pores = nb.noise(nb.coord((1.0, 1.0, .1)), 900 * S, 2, .5)
        g2 = nb.add(nb.mul(gr, .55), nb.mul(rings, .45))
        c0 = R['c']
        col = nb.mixc(nb.smooth(g2, .3, .8), col, nb.rgb((c0[0] * .42, c0[1] * .34, c0[2] * .3)))
        col = nb.mixc(nb.mul(nb.smooth(pores, .62, .75), .35), col, nb.rgb((c0[0] * .3, c0[1] * .25, c0[2] * .22)))
        height = nb.add(height, nb.add(nb.mul(g2, .1), nb.mul(nb.smooth(pores, .6, .75), -.12)))
        rough = nb.add(rough, nb.mul(nb.sub(g2, .5), .14))
    elif kind == 'stipple':
        st = nb.voronoi(co, 1100 * S, 'F1')
        st2 = nb.noise(co, 2200 * S, 1, .5)
        height = nb.add(height, nb.add(nb.mul(nb.smooth(st, 0.0, .85), .6), nb.mul(st2, .15)))
        rough = nb.add(rough, nb.mul(st, .08)); hs = .6
    elif kind == 'checker':
        xyz = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(co, xyz.inputs[0])
        k = 2400.0 * S
        s1 = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(nb.add(xyz.outputs['Y'], xyz.outputs['Z']), k)))
        s2 = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(nb.sub(xyz.outputs['Y'], xyz.outputs['Z']), k)))
        h = nb.smooth(nb.mn(s1, s2), .05, .6)
        height = nb.add(height, nb.mul(h, .9))
        rough = nb.add(rough, nb.mul(nb.sub(1.0, h), .1))
        col = nb.mixc(nb.mul(nb.sub(1.0, h), .45), col, nb.rgb((.01, .01, .011))); hs = .6
    elif kind == 'ribsz':
        w = nb.wave(co, 196.0 * S, 'Y', prof='SIN')
        height = nb.add(height, nb.mul(nb.smooth(w, .15, .85), .7))
        col = nb.mixc(nb.mul(nb.sub(1.0, nb.smooth(w, .1, .5)), .35), col, nb.rgb((R['c'][0] * .4, R['c'][1] * .35, R['c'][2] * .35)))
    elif kind == 'stipple_fine':
        st = nb.noise(co, 1500 * S, 2, .5)
        height = nb.add(height, nb.mul(st, .3))
        rough = nb.add(rough, nb.mul(nb.sub(st, .5), .08))
    elif kind == 'brushed':
        br = nb.noise(nb.coord((1.0, .02, 1.0)), 1000 * S, 2, .4)
        rough = nb.add(rough, nb.mul(nb.sub(br, .5), .1))
        height = nb.add(height, nb.mul(br, .05))
    elif kind == 'blast':
        bl = nb.noise(co, 1700 * S, 1, .5)
        sp = nb.smooth(nb.noise(co, 700 * S, 2, .5), .62, .72)
        rough = nb.add(rough, nb.mul(nb.sub(bl, .5), .1))
        col = nb.mixc(nb.mul(sp, .25), col, nb.rgb((R['c'][0] * 1.5, R['c'][1] * 1.5, R['c'][2] * 1.45)))
        height = nb.add(height, nb.mul(bl, .12))
    elif kind == 'cast':
        pit = nb.voronoi(co, 600 * S, 'F1')
        height = nb.add(height, nb.mul(nb.smooth(pit, .0, .3), .25))
        rough = nb.add(rough, nb.mul(nb.sub(pit, .3), .1))
    # ---- edge wear (stage 1: finish thinned, stage 2: bare substrate), stronger at handled spots
    em = nb.smooth(edge, .07, .38)
    brk = nb.add(nb.add(nb.mul(n1, .62), nb.mul(n2, .38)), nb.mul(pol, .22))
    w1 = nb.mul(nb.mul(em, nb.smooth(brk, .36, .55)), R['wa'])
    w1 = nb.mn(nb.mul(w1, nb.smooth(ao, .45, .85)), 1.0)
    pw = nb.mul(nb.mul(pol, nb.smooth(n1, .38, .62)), R.get('pw', .55))
    wear = nb.mx(w1, pw)
    bare = nb.mul(wear, nb.smooth(nb.add(brk, nb.mul(em, .35)), .6, .78)) if R.get('pc') else wear
    if R.get('pc'):
        col = nb.mixc(wear, col, nb.rgb(R['pc']))
        rough = nb.mixf(wear, rough, R.get('pr', .7))
    # ---- cavity grime + oil
    gm = nb.mul(nb.add(nb.smooth(cav, .04, .45), nb.mul(nb.sub(1.0, ao), .65)), nb.add(.3, n3))
    gm = nb.mul(nb.smooth(gm, .1, .9), R['g'] * CTX['grime'])
    oil = nb.mul(nb.mul(gm, nb.smooth(n2, .42, .62)), R.get('oil', .35))
    col = nb.mixc(nb.mul(gm, .6), col, nb.rgb(R.get('gc', (.03, .026, .021))))
    col = nb.mixc(nb.mul(oil, .4), col, nb.rgb((.012, .011, .009)))
    rough = nb.mixf(nb.mul(gm, .7), rough, .82)
    rough = nb.mixf(oil, rough, .2)
    # ---- scratches (two directions) + smudges near handled spots
    s1 = nb.noise(nb.coord((1.0, .025, 1.0)), 320 * S, 2, .5)
    mp = nb.new('ShaderNodeMapping'); nb.L.new(co, mp.inputs['Vector'])
    mp.inputs['Rotation'].default_value = (0.4, 0.9, 0.7); mp.inputs['Scale'].default_value = (1.0, .03, 1.0)
    s2 = nb.noise(mp.outputs['Vector'], 260 * S, 2, .5)
    scr = nb.mx(nb.smooth(s1, .705, .735), nb.mul(nb.smooth(s2, .71, .74), .8))
    scr = nb.mul(nb.mul(scr, nb.add(nb.smooth(n3, .42, .68), nb.mul(pol, .6))), R.get('sc', .6))
    col = nb.mixc(nb.mul(scr, .4), col, nb.rgb(R['wc']))
    rough = nb.mixf(nb.mul(scr, .55), rough, R['wr'])
    smudge = nb.mul(nb.smooth(nb.noise(co, 140 * S, 3, .55, dist=.6), .5, .72), pol)
    rough = nb.sub(rough, nb.mul(smudge, R.get('sm', .12)))
    rough = nb.mixf(nb.mul(pol, R.get('pp', .35)), rough, nb.mul(R['r'], .55))
    # ---- wear colour / bare metal
    col = nb.mixc(bare, col, nb.rgb(R['wc']))
    rough = nb.mixf(bare, rough, nb.add(R['wr'], nb.mul(nb.sub(n2, .5), .12)))
    metal = nb.mixf(bare, R['m'], R['wm'])
    metal = nb.mixf(nb.mul(scr, .5), metal, R['wm'])
    height = nb.sub(height, nb.add(nb.mul(wear, .14), nb.mul(scr, .07)))
    # ---- carbon fouling (sooty, matte, dielectric) — breaks up with noise, streaks along the bore
    if CTX['carbon'] and R.get('car', 1):
        cb = nb.mul(car, nb.smooth(nb.add(nb.mul(n1, .5), nb.mul(nb.noise(nb.coord((1.0, .15, 1.0)), 40 * S, 3, .5), .5)), .25, .6))
        col = nb.mixc(nb.mul(cb, .9), col, nb.rgb((.014, .013, .012)))
        rough = nb.mixf(cb, rough, .78)
        metal = nb.mixf(cb, metal, 0.0)
    # ---- dust: top faces + dry dust caught in crevices
    dmax = R.get('dust', .3) * CTX['dust']
    up = nb.smooth(nz, .3, 1.0)
    dust = nb.mul(nb.add(nb.mul(nb.mul(up, nb.smooth(n1, .45, .8)), .55), nb.mul(nb.mul(gm, nb.smooth(n3, .45, .7)), .5)), dmax)
    col = nb.mixc(dust, col, nb.rgb(R.get('dc', (.16, .145, .118))))
    rough = nb.mixf(dust, rough, .93)
    metal = nb.mixf(dust, metal, 0.0)
    metal = nb.mixf(nb.mul(gm, .6), metal, 0.0)
    # ---- decals
    for mode, items in _decals(nb, P, N, mat.name).items():
        for a, d in items:
            dep = d['depth']
            if mode in ('engrave', 'fill'):
                height = nb.sub(height, nb.mul(a, .55 * dep))
                col = nb.mixc(nb.mul(a, .5), col, nb.rgb((.02, .018, .016)))
                rough = nb.mixf(nb.mul(a, .5), rough, .75)
            if mode in ('fill', 'paint'):
                chip = nb.smooth(n2, .62, .74)
                pa = nb.mul(a, nb.sub(1.0, nb.mul(chip, .8)))
                col = nb.mixc(pa, col, nb.rgb(d['col']))
                rough = nb.mixf(pa, rough, .55)
                metal = nb.mixf(pa, metal, 0.0)
                if mode == 'paint': height = nb.add(height, nb.mul(pa, .04))
            if mode == 'raised':
                height = nb.add(height, nb.mul(a, .45 * dep))
                col = nb.mixc(nb.mul(a, .25), col, nb.rgb(d['col']))
            if mode == 'recess':
                height = nb.sub(height, nb.mul(a, 1.2 * dep))
                col = nb.mixc(nb.mul(a, .8), col, nb.rgb((.006, .006, .006)))
                rough = nb.mixf(a, rough, .85)
    rough = nb.math('MAXIMUM', nb.math('MINIMUM', rough, .96), .07)
    metal = nb.math('MAXIMUM', nb.math('MINIMUM', metal, 1.0), 0.0)
    return nb, dict(col=col, rough=rough, metal=metal, height=height, ao=ao, hs=hs)


# ---- review renders: 4 orbit views (as skw3.turntable) + first-person view + close-ups -> <dir>/<CTX.shots>/<name>_<i>.png
def shots_render(kit, prefix, size=512, spp=None, views=None, light=1.0):
    bpy = K.bpy
    sc = kit.scene
    K._cycles(sc)
    base_spp = CTX['spp'] or spp or (8 if K.FAST else 40)
    sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02
    sc.cycles.max_bounces = 6; sc.cycles.transmission_bounces = 8
    sc.render.resolution_percentage = 100; sc.render.film_transparent = False
    vt = [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items]
    sc.view_settings.view_transform = 'AgX' if 'AgX' in vt else 'Filmic'
    try: sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception: pass
    shown = [o for o in kit.meshes() if not o.name.endswith('_lod1')]
    for o in kit.meshes(): o.hide_render = o not in shown
    mn, mxv = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in shown:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, w)); mxv = Vector(map(max, mxv, w))
    ctr = (mn + mxv) / 2; size_m = max((mxv - mn).length, .05)
    added = []
    wd = bpy.data.worlds.new('__studio'); sc.world = wd; wd.use_nodes = True
    nt = wd.node_tree; Nn = nt.nodes; L = nt.links
    bg = Nn['Background']; tc = Nn.new('ShaderNodeTexCoord'); sepx = Nn.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Generated'], sepx.inputs[0])
    rp = Nn.new('ShaderNodeValToRGB'); L.new(sepx.outputs['Z'], rp.inputs[0])
    rp.color_ramp.elements[0].position = .45; rp.color_ramp.elements[0].color = (.014, .014, .016, 1)
    rp.color_ramp.elements[1].position = .8; rp.color_ramp.elements[1].color = (.26, .27, .29, 1)
    L.new(rp.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = .7 * light
    bpy.ops.mesh.primitive_plane_add(size=max(30, size_m * 20), location=(ctr.x, ctr.y, mn.z - .004 * max(1, size_m)))
    floor = bpy.context.active_object; floor.name = '__floor'; added.append(floor)
    fm = bpy.data.materials.new('__floor'); fm.use_nodes = True
    fb = fm.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (.03, .031, .033, 1); fb.inputs['Roughness'].default_value = .55
    floor.data.materials.append(fm)

    def area(name, loc, energy, sz, color=(1, 1, 1), sy=None):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy * light; ld.color = color
        if sy: ld.shape = 'RECTANGLE'; ld.size = sz; ld.size_y = sy
        else: ld.size = sz
        lo = bpy.data.objects.new('__' + name, ld); sc.collection.objects.link(lo); lo.location = loc
        d = ctr - Vector(loc); lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); added.append(lo)
    s = max(size_m, .3)
    area('key', ctr + Vector((-.15, .25, 1.6)) * s, 18 * s * s, 1.0 * s, (1, .96, .9), sy=.5 * s)
    area('fill', ctr + Vector((-1.4, -1.1, .15)) * s, 4 * s * s, 1.4 * s, (.85, .92, 1))
    area('fill2', ctr + Vector((1.4, -1.1, .25)) * s, 3 * s * s, 1.4 * s, (.9, .94, 1))
    area('rimL', ctr + Vector((.8, 1.2, .5)) * s, 30 * s * s, .25 * s, (1, 1, 1), sy=1.2 * s)
    area('rimR', ctr + Vector((-.6, 1.4, .9)) * s, 22 * s * s, .25 * s, (.9, .95, 1), sy=1.2 * s)
    area('kick', ctr + Vector((1.2, -1.2, .9)) * s, 8 * s * s, .8 * s, (1, .95, .9))
    cd = bpy.data.cameras.new('__cam'); cd.clip_start = .002; cd.clip_end = size_m * 100
    cam = bpy.data.objects.new('__cam', cd); sc.collection.objects.link(cam); sc.camera = cam; added.append(cam)
    from bpy_extras.object_utils import world_to_camera_view
    corners = []
    for o in shown:
        vs = o.data.vertices; step = max(1, len(vs) // 600)
        corners += [o.matrix_world @ vs[i].co for i in range(0, len(vs), step)]
    out = []
    d0 = os.path.join(os.path.dirname(prefix), CTX['shots']); os.makedirs(d0, exist_ok=True)
    pre = os.path.join(d0, os.path.basename(prefix))
    jobs = [dict(dir=v) for v in (views or K.VIEWS)]
    if CTX['fp']: jobs.append(dict(CTX['fp'], w=CTX['fp'].get('w', 960), h=CTX['fp'].get('h', 540)))
    jobs += [dict(c) for c in CTX['closeups']]
    for i, jb in enumerate(jobs):
        sc.render.resolution_x = jb.get('w', size); sc.render.resolution_y = jb.get('h', size)
        sc.cycles.samples = jb.get('spp', base_spp)
        if 'dir' in jb:
            cd.lens = 60; cd.sensor_fit = 'AUTO'
            dv = Vector(jb['dir']).normalized(); dist = size_m * 2
            for _ in range(12):
                cam.location = ctr + dv * dist
                cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
                bpy.context.view_layer.update()
                ext = max(max(abs(p.x - .5), abs(p.y - .5)) for p in (world_to_camera_view(sc, cam, c) for c in corners))
                dist *= ext / .46
        else:
            cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(jb.get('fov', 40))
            cam.location = K.g2b(jb['eye'])
            cam.rotation_euler = (K.g2b(jb['at']) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        p = '%s_%d.png' % (pre, i)
        sc.render.filepath = p; sc.render.image_settings.file_format = 'PNG'
        t = K.time.time(); bpy.ops.render.render(write_still=True); K.log('turntable', p, round(K.time.time() - t, 1), 's')
        out.append(p)
    for o in added: bpy.data.objects.remove(o)
    for o in kit.meshes(): o.hide_render = False
    return out


# ======================================================================= W1 variants (same parts, same node names / pivots as the K2)
# k2a / k2c / m16 scripts call build(VAR[...]); dF moves the front sight + handguard end, dM the muzzle (m, + = forward).
VAR = {
    'k2':  dict(name='k2', detail=1.0, dF=0.0, dM=0.0, m16=False, rail=False, hgrail=False, dot=False, stock='k2', pad=0.0, lod=1800, soft=2,
                pt=dict(mz=(0, .075, .66), h2=(0, -.005, .27), eye=(.143, 0, .5), mount=(0, .175, .07), gl=(0, .118, .06), butt=-.3)),
    # K2A (2010s ROK upgrade): flat-top Picatinny receiver rail ahead of the K2 rear sight, clamp-on rails on the handguard, thicker pad
    'k2a': dict(name='k2a', detail=.62, dF=-.02, dM=.01, rail=True, hgrail=True, pad=.01, lod=1500, soft=3,
                pt=dict(mz=(0, .075, .67), h2=(0, -.005, .3), eye=(.143, 0, .48), mount=(0, .175, .07), gl=(0, .12, .06), butt=-.31)),
    # K2C carbine: 310 mm barrel, short handguard, full-length top rail with a tube red-dot, collapsible skeleton stock on a buffer tube
    'k2c': dict(name='k2c', detail=.62, dF=-.06, dM=-.12, rail=True, dot=True, stock='tele', lod=1500, soft=3,
                pt=dict(mz=(0, .075, .54), h2=(0, -.005, .29), eye=(.155, 0, .1), mount=(0, .175, .07), gl=(0, .12, .06), butt=-.29)),
    # M16A2: 20 in barrel, A-frame front sight, carry handle with the A2 rear sight, T charging handle, forward assist, brass deflector,
    # fixed A2 stock with trapdoor buttplate (lower / grip / STANAG / bolt catch are the same AR pattern as the K2)
    'm16': dict(name='m16', detail=.62, dF=.05, dM=.05, m16=True, stock='a2', lod=1500, soft=3,
                pt=dict(mz=(0, .075, .71), h2=(0, -.012, .33), eye=(.157, 0, .55), mount=(0, .21, .07), gl=(0, .17, .05), butt=-.295)),
}


def _export_nt(kit, path, skins=False, anim=False):
    """skw3.export minus TANGENT (three derives the frame from the UV derivatives) — W1 SKW guns (html / gzip caps)"""
    import bpy
    for o in kit.scene.objects: o.select_set(False)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
                              export_tangents=False, export_image_format='AUTO', export_cameras=False, export_lights=False,
                              export_extras=True, export_animations=False)
    return path


def slim():
    """W1: smaller glb for the SKW-only guns (no tangent stream; same look in three r187)"""
    K.export = _export_nt


def pic_rail(g, z0, z1, r, ang=0.0, Y=.075, node='body', mat='anodized'):
    """MIL-STD-1913 rail along Z, base at distance r from the bore (0, Y), facing ang (deg: 0 up, 90 right (-X), -90 left, 180 down)"""
    a = math.radians(ang); ca, sa = math.cos(a), math.sin(a)
    loc = [(-.008, 0), (.008, 0), (.008, .0012), (.0106, .0026), (.0106, .0036), (.0094, .0048), (-.0094, .0048), (-.0106, .0036), (-.0106, .0026), (-.008, .0012)]
    def T(px, py): return (-(px * ca - (py + r) * sa), Y + px * sa + (py + r) * ca)
    sec = [T(px, py) for px, py in loc]
    rl = g.loft('pic_rail', [(z0, sec), (z1, sec)], mat, node=node, bevel=0, segs=1)
    cuts, z = [], z0 + .006
    while z < z1 - .004:
        px, py = T(0, .0048)
        cuts.append(g.box('cut', (px, py, z), (.012, .0022, .00265), mat, rz=-ang))
        z += .01
    g.cut_many(rl, cuts)
    return rl


def materials(g, V=None):
    """K2 finishes: black-grey anodised aluminium receivers (worn to bare alloy), parkerised steel, flat black polymer"""
    g.define('anodized', 'anodized', c=(.021, .022, .025), r=.4, m=0.0, wc=(.44, .44, .46), wr=.3, wm=1.0, wa=.5, g=.6, mb=.08,
             kind='brushed', pc=(.07, .071, .075), pr=.42, dust=.32)
    g.define('parker', 'parker', c=(.04, .042, .039), r=.56, m=0.0, wc=(.38, .38, .39), wr=.3, wm=1.0, wa=.55, g=.65, mb=.12,
             kind='blast', pc=(.085, .085, .08), pr=.5, oil=.5)
    g.define('polymer', 'polymer', c=(.024, .024, .025), r=.62, m=0.0, wc=(.085, .084, .08), wr=.8, wm=0.0, wa=.55, g=.6, mb=.15,
             kind='stipple_fine', fade=.45, pp=.5, sc=.8, dust=.4)
    g.define('grip', 'grip', c=(.026, .026, .027), r=.72, m=0.0, wc=(.07, .07, .068), wr=.55, wm=0.0, wa=.4, kind='stipple', pp=.6, fade=.3)
    g.define('steel', 'steel', c=(.16, .16, .165), r=.38, m=1.0, wc=(.55, .55, .56), wr=.25, wm=1.0, wa=.6, g=.55, kind='brushed', oil=.6)
    g.define('mag', 'mag', c=(.03, .031, .034), r=.5, m=0.0, wc=(.46, .46, .48), wr=.3, wm=1.0, wa=.55, pc=(.075, .076, .08), pr=.45, kind='blast')
    g.define('rubber', 'rubber', c=(.02, .02, .02), r=.86, pol=0, sc=.2)
    if V and V['m16']:   # M16A2: greyer Colt anodising (A2 "grey" upper / lower), parkerised barrel, glossier A2 furniture
        g.define('anodized', 'anodized', c=(.034, .035, .038), r=.44, m=0.0, wc=(.46, .46, .48), wr=.3, wm=1.0, wa=.6, g=.65, mb=.1,
                 kind='brushed', pc=(.085, .086, .09), pr=.46, dust=.4)
        g.define('polymer', 'polymer', c=(.02, .02, .021), r=.5, m=0.0, wc=(.09, .09, .088), wr=.7, wm=0.0, wa=.6, g=.6, mb=.12,
                 kind='stipple_fine', fade=.5, pp=.45, sc=1.0, dust=.45)
    if V and V['dot']:
        g.define('scope', 'scope', c=(.02, .021, .023), r=.42)
        g.define('lens', 'lens', c=(.04, .02, .012))


def realism(g, V=None):
    """K2: handled spots, fouling, markings, review cameras"""
    V = V or VAR['k2']; F, M = V['dF'], V['dM']
    setup(g, fp=dict(eye=(.085, .19, -.14), at=(-.012, .085, .5), fov=64.7), dust=.45,
              closeups=[dict(eye=(.17, .085, .07), at=(.022, .062, .07), fov=28, w=640, h=480),
                        dict(eye=(.13, .16, .76), at=(0, .095, .56), fov=32, w=640, h=480),
                        dict(eye=(-.16, .13, .05), at=(-.02, .09, .07), fov=30, w=640, h=480)])
    polish((0, .02, .012), (0, -.07, -.02), .022, .8)              # pistol grip
    polish((-.038, .1003, .12), (-.038, .1003, .12), .013, 1.0)    # charging-handle knob
    polish((.028, .064, .02), (.028, .064, .02), .016, 1.0)        # selector lever
    polish((-.025, .0505, .0675), (-.025, .0505, .0675), .011, .9) # mag release
    polish((.025, .066, .0635), (.025, .066, .0635), .009, .9)     # bolt-catch release pad
    polish((0, .045, .215), (0, .045, .34 + F), .032, .7)              # handguard underside (support hand)
    polish((0, -.004, .11), (0, -.004, .11), .03, .55)             # magwell mouth (mag changes)
    polish((0, .015, .036), (0, .015, .036), .01, .8)              # trigger face
    polish((0, .1, -.12), (0, .1, -.25), .025, .45)                # cheek weld on the stock comb
    polish((0, -.07, .12), (0, -.1, .14), .02, .5)                 # magazine floor / lower body (handling)
    carbon((0, .075, .6 + M), (0, .075, .664 + M), .03, 1.0)               # flash hider (soot blown out of the slots)
    carbon((0, .103, .535 + F), (0, .103, .545 + F), .013, .7)             # gas regulator
    carbon((-.016, .0935, .045), (-.016, .0935, .075), .014, .8)   # ejection port + bolt face (inside the port)
    carbon((-.0232, .0931, .068), (-.0232, .0931, .08), .01, .45)  # dust cover front edge (brass / gas flash)
    W, RED = (.62, .62, .58), (.45, .05, .03)
    if V['name'] != 'k2': return realism_var(g, V, W, RED)
    for (txt, a, c) in (('안', 15, W), ('단', -10, W), ('점', -35, W), ('연', -60, RED)):   # selector: safe / semi / 3-burst / auto
        r = math.radians(a)
        decal(txt, (.0237, .061 + .026 * math.sin(r), .008 + .026 * math.cos(r)), (1, 0, 0), (0, 1, 0), .0038, 'fill', c, mats=['anodized'], font='ko')
    decal('K2 소총   5.56mm\n제조번호 87-034172', (.0172, .0195, .109), (1, 0, 0), (0, 1, 0), .0029, 'fill', (.3, .3, .29), mats=['anodized'], font='ko', band=.006)
    decal('대한민국', (.0217, .0955, .094), (1, 0, 0), (0, 1, 0), .0026, 'engrave', mats=['anodized'], font='ko')
    decal('034172', (.0217, .0955, -.012), (1, 0, 0), (0, 1, 0), .0022, 'engrave', mats=['anodized'], font='mono')
    decal('5.56MM  30RD', (.0116, -.0325, .118), (1, 0, 0), (0, -.297, -.955), .0034, 'engrave', mats=['mag'], font='sans', band=.003)
    decal('K2', (.0215, .082, -.2), (1, 0, 0), (0, 1, 0), .006, 'raised', (.04, .04, .04), mats=['polymer'], font='sans', band=.008)


def realism_var(g, V, W, RED):
    """W1: markings of the variants (K2A / K2C: K2 Hangul selector + their model stamp · M16A2: Colt roll marks, SAFE SEMI BURST)"""
    n = V['name']
    if n == 'm16':
        for (txt, a) in (('SAFE', 15), ('SEMI', -30), ('BURST', -75)):
            r = math.radians(a)
            decal(txt, (.0237, .061 + .03 * math.sin(r), .008 + .03 * math.cos(r)), (1, 0, 0), (0, 1, 0), .0026, 'fill', W, mats=['anodized'], font='sans', band=.004)
        decal('COLT\nM16A2\nCAL 5.56MM', (.0172, .0195, .109), (1, 0, 0), (0, 1, 0), .0028, 'engrave', mats=['anodized'], font='sans', band=.011)
        decal('9014283', (.0217, .0485, .14), (1, 0, 0), (0, 1, 0), .0022, 'engrave', mats=['anodized'], font='mono')
        decal('5.56MM  30RD', (.0116, -.0325, .118), (1, 0, 0), (0, -.297, -.955), .0034, 'engrave', mats=['mag'], font='sans', band=.003)
        polish((0, .112, -.05), (0, .112, -.05), .012, 1.0)       # T charging handle
        polish((-.03, .098, -.03), (-.03, .098, -.03), .01, 1.0)   # forward assist knob
        polish((0, .176, .02), (0, .176, .09), .016, .7)           # carry handle top (carried by it)
        return
    for (txt, a, c) in (('안', 15, W), ('단', -10, W), ('점', -35, W), ('연', -60, RED)):
        r = math.radians(a)
        decal(txt, (.0237, .061 + .026 * math.sin(r), .008 + .026 * math.cos(r)), (1, 0, 0), (0, 1, 0), .0038, 'fill', c, mats=['anodized'], font='ko')
    m = 'K2A' if n == 'k2a' else 'K2C'
    decal(m + ' 소총   5.56mm\n제조번호 ' + ('14-' if n == 'k2a' else '09-') + '102877', (.0172, .0195, .109), (1, 0, 0), (0, 1, 0), .0029, 'fill', (.3, .3, .29), mats=['anodized'], font='ko', band=.006)
    decal('대한민국', (.0217, .0955, .094 if not V['rail'] else .02), (1, 0, 0), (0, 1, 0), .0026, 'engrave', mats=['anodized'], font='ko')
    decal('5.56MM  30RD', (.0116, -.0325, .118), (1, 0, 0), (0, -.297, -.955), .0034, 'engrave', mats=['mag'], font='sans', band=.003)
    if V['stock'] == 'k2': decal(m, (.0215, .082, -.2), (1, 0, 0), (0, 1, 0), .006, 'raised', (.04, .04, .04), mats=['polymer'], font='sans', band=.008)
    polish((0, .12, .03), (0, .12, .16), .012, .5)                 # rail edges (optics on / off)


def stock_k2(g, P=0.0):
    """K2 folding stock (solid polymer, folds right) — stock · P = extra recoil-pad thickness (K2A)"""
    HP = (-.0245, .075, -.048)            # hinge axis (vertical) on the right side
    g.pivot('stock', HP)
    for (y0, y1, node) in ((.051, .066, 'body'), (.068, .086, 'stock'), (.088, .101, 'body')):
        g.cyl('hinge_knuckle', (HP[0], y0, HP[2]), (HP[0], y1, HP[2]), .0056, 'parker', segs=18, node=node, bevel=.0005)
    g.cyl('hinge_pin', (HP[0], .1005, HP[2]), (HP[0], .1035, HP[2]), .0032, 'steel', segs=14)
    g.box('hinge_plate', (-.0213, .076, -.0465), (.0012, .022, .0055), 'parker', bevel=.0004)
    stock_prof = fillet([(-.0475, .1045), (-.27, .1088), (-.2895, .1118), (-.2895, -.0118), (-.24, -.0002), (-.18, .0158), (-.12, .0302), (-.07, .0382), (-.0475, .0418)],
                        [.003, .02, .008, .008, .03, .03, .03, .02, .003], 3)
    def st_taper(z, y): return 1.0 + min(1, max(0, (-z - .05) / .24)) * .12
    stk = g.prism('stock', stock_prof, .019, 'polymer', node='stock', bevel=.0018, segs=2, taper=st_taper)
    pocket = fillet([(-.088, .0965), (-.252, .0995), (-.252, .0125), (-.2, .0228), (-.13, .0362), (-.088, .0418)], [.006, .006, .006, .02, .02, .006], 3)
    g.cut(stk, g.prism('cut', pocket, 0, 'polymer', xs=(.0183, .05)))
    g.cut(stk, g.prism('cut', pocket, 0, 'polymer', xs=(-.05, -.0183)))
    pad = g.prism('buttpad', fillet([(-.2885, .1135), (-.3028 - P, .1135), (-.3028 - P, -.0135), (-.2885, -.0135)], [0, .006, .006, 0]), .0218, 'rubber',
                  node='stock', bevel=.0012, segs=2)
    for i in range(5):
        yy = .012 + i * .02
        g.cut(pad, g.box('cut', (0, yy, -.3032 - P), (.03, .0008, .0014), 'rubber'))
    g.screw('pad_screw', (0, .095, -.3029 - P), (0, 0, -1), .0024, 'steel', node='stock')
    g.screw('pad_screw2', (0, .006, -.3029 - P), (0, 0, -1), .0024, 'steel', node='stock')
    g.ring('swivel_r', (0, -.0045, -.255), 'x', .0072, .0013, 'parker', node='stock')
    g.box('swivel_r_base', (0, .0045, -.255), (.004, .003, .006), 'parker', node='stock', bevel=.0004)
    g.box('stock_latch', (.0205, .08, -.062), (.0022, .008, .006), 'parker', node='stock', bevel=.0005)
    g.box('rx_buffer_plate', (0, .0755, -.0468), (.0236, .03, .0012), 'parker', bevel=.0004)


def stock_tele(g):
    """K2C: hinge + buffer tube + collapsible skeleton stock (as the K2C1's), folds right — stock"""
    HP = (-.0245, .075, -.058)
    g.pivot('stock', HP)
    g.prism('hinge_block', fillet([(-.0525, .052), (-.0465, .052), (-.0465, .1), (-.0525, .1)], 0), .0235, 'parker', bevel=.0006)
    for (y0, y1, node) in ((.051, .066, 'body'), (.068, .086, 'stock'), (.088, .101, 'body')):
        g.cyl('hinge_knuckle', (HP[0], y0, HP[2]), (HP[0], y1, HP[2]), .0056, 'parker', segs=18, node=node, bevel=.0005)
    g.cyl('hinge_pin', (HP[0], .1005, HP[2]), (HP[0], .1035, HP[2]), .0032, 'steel', segs=14)
    g.prism('hinge_rear', fillet([(-.067, .053), (-.053, .053), (-.053, .1), (-.067, .1)], .003), .0235, 'parker', node='stock', bevel=.0007)
    g.lathe('castle_nut', [(-.075, .0162), (-.0745, .0178), (-.0665, .0178), (-.066, .0162)], 'parker', segs=24, c=(0, .07), node='stock', bevel=.0004)
    for i in range(6):
        a = i * PI / 3
        g.box('castle_notch', (math.cos(a) * .0178, .07 + math.sin(a) * .0178, -.0705), (.0012, .0012, .003), 'blackened', node='stock', bevel=0)
    g.lathe('buffer_tube', [(-.067, .0145), (-.162, .0145), (-.165, .0132), (-.165, 0)], 'anodized', segs=28, c=(0, .07), node='stock', bevel=.0005)
    for z in [-.1 - .011 * i for i in range(6)]:                                                   # position holes along the tube bottom
        g.box('tube_hole', (0, .0556, z), (.0022, .0008, .0022), 'blackened', node='stock', bevel=0)
    outer = fillet([(-.145, .093), (-.272, .0955), (-.272, -.0275), (-.255, -.0305), (-.15, .0215), (-.145, .03)], [.004, .006, .004, .01, .006, .004], 3)
    stk = g.prism('stockbody', outer, .0175, 'polymer', node='stock', bevel=.0014, segs=2, taper=lambda z, y: 1.0 + min(1, max(0, (-z - .15) / .12)) * .08)
    g.cut(stk, g.prism('cut', fillet([(-.207, .0665), (-.254, .0665), (-.254, -.0055), (-.207, .0142)], .006, 3), 0, 'polymer', xs=(-.05, .05)))
    g.cut(stk, g.prism('cut', fillet([(-.166, .051), (-.197, .051), (-.197, .0065), (-.166, .0215)], .005, 3), 0, 'polymer', xs=(-.05, .05)))
    g.cut(stk, g.cyl('cut', (0, .07, -.14), (0, .07, -.2), .0149, 'polymer', segs=24))
    g.cut_many(stk, [g.box('cut', (s * .0182, .0815, -.21), (.0012, .006, .044), 'polymer') for s in (1, -1)])
    g.box('adj_lever', (0, .0505, -.172), (.0045, .0052, .016), 'parker', node='stock', bevel=.0005)
    g.ring('sling_r', (-.0186, .0, -.262), 'x', .0065, .0013, 'parker', node='stock')
    pad = g.prism('buttpad', fillet([(-.2715, .0905), (-.29, .0905), (-.29, -.0415), (-.2715, -.0415)], [0, .006, .006, 0]), .0205, 'rubber',
                  node='stock', bevel=.0012, segs=1)
    g.cut_many(pad, [g.box('cut', (0, -.025 + i * .02, -.2903), (.03, .0008, .0014), 'rubber') for i in range(6)])


def stock_a2(g):
    """M16A2 fixed stock (body): solid A2 butt, receiver-extension cap, checkered buttplate with the trapdoor, rear swivel"""
    prof = fillet([(-.046, .1035), (-.27, .1085), (-.283, .1105), (-.283, -.0145), (-.235, -.0035), (-.16, .0225), (-.1, .0395), (-.06, .0475), (-.046, .052)],
                  [.002, .02, .006, .006, .03, .03, .03, .015, .002], 3)
    g.prism('stock', prof, .0205, 'polymer', bevel=.0018, segs=2, taper=lambda z, y: 1.0 + min(1, max(0, (-z - .06) / .2)) * .1)
    g.box('stock_seam', (0, .046, -.17), (.0232, .0004, .11), 'blackened', bevel=0)              # moulding parting line (both halves)
    g.screw('stock_screw', (0, .095, -.2875), (0, 0, -1), .003, 'steel')
    bp = g.prism('buttplate', fillet([(-.283, .1125), (-.296, .1125), (-.296, -.0165), (-.283, -.0165)], [0, .007, .007, 0]), .0232, 'polymer',
                 bevel=.0012, segs=2)
    cuts = [g.box('cut', (0, .01 + i * .0045, -.2965), (.025, .0007, .0012), 'polymer', rx=0) for i in range(0, 20, 2)]
    g.cut_many(bp, cuts)                                                                            # A2 checkering (horizontal grooves)
    g.prism('trapdoor', fillet([(-.2958, .062), (-.2972, .062), (-.2972, .028), (-.2958, .028)], 0), .011, 'polymer', bevel=.0003)
    g.cyl('trapdoor_hinge', (-.0105, .066, -.296), (.0105, .066, -.296), .0018, 'steel', segs=10)
    g.ring('swivel_r', (0, -.019, -.255), 'x', .0072, .0013, 'parker')
    g.box('swivel_r_base', (0, -.009, -.255), (.004, .004, .006), 'parker', bevel=.0004)


def bolt_k2_handle(g):
    """K2 charging handle: fixed to the carrier (reciprocates, AK-style) — nested under bolt, no own motion"""
    g.pivot('charging_handle', (-.0262, .1003, .12))
    g.nest('charging_handle', 'bolt')
    g.box('ch_stem', (-.0262, .1003, .12), (.0058, .0022, .0036), 'steel', node='charging_handle', bevel=.0004)
    g.cyl('ch_knob', (-.0305, .1003, .12), (-.0447, .1003, .12), .0054, 'grip', segs=24, node='charging_handle', bevel=.0008, bsegs=3)
    for i in range(6):                                                                     # grip grooves around the knob
        a = i * PI / 3
        g.box('ch_knob_groove', (-.0385, .1003 + .0055 * math.sin(a), .12 + .0055 * math.cos(a)), (.0048, .0004, .0004), 'grip', node='charging_handle', bevel=0)


def build(V=None):
    V = dict(VAR['k2'], **(V or {}))
    F, M, m16 = V['dF'], V['dM'], V['m16']
    g = K.Kit(V['name'], detail=V['detail'])
    if V['name'] != 'k2': slim(); g.small_bevel = .00095      # W1: sub-mm bevels single-chamfer (SKW html / gzip caps)
    materials(g, V)
    Y = .075            # bore axis height

    # ======================================================================= barrel group (parkerized)
    g.lathe('barrel', [(.17, .0118), (.386 + F, .0118), (.388 + F, .0104), (.47 + F, .0101 + .0008 * m16), (.53 + F, .0097 + .0008 * m16), (.6 + M, .0090), (.607 + M, .0084), (.616 + M, .0084), (.616 + M, 0)],
            'parker', segs=24, c=(0, Y))
    # K2 muzzle device: hollow cylinder with compensator slots on the upper half, closed bottom
    fh = g.lathe('flash_hider', [(z + M, r) for z, r in [(.607, .0096), (.6085, .0115), (.6575, .0115), (.66, .0104), (.66, .0056), (.6585, .0050), (.622, .0050), (.622, 0)]],
                 'parker', segs=24, c=(0, Y), bevel=.0004)
    for th in (90, 45, 135, 8, 172):
        a = math.radians(th)
        c = g.box('cut', (math.cos(a) * .0112, Y + math.sin(a) * .0112, .6355 + M), (.0013, .004, .0145), 'parker', rz=th - 90)
        g.cut(fh, c)
    # front sight / gas block: barrel collar, tower, protective ears, post, bayonet lug, sling swivel
    Z = .5 + F                                          # front sight centre
    g.lathe('fs_collar', [(z + F, r) for z, r in [(.474, .0128), (.4745, .0138), (.5255, .0138), (.526, .0128)]], 'parker', segs=28, c=(0, Y), cap=True)
    if m16:   # M16A2 front sight base: A-frame (triangle from the side), protective wings with the square post between them
        tri = g.prism('fs_tower', fillet([(Z - .026, .074), (Z + .024, .074), (Z + .024, .094), (Z + .0045, .1505), (Z - .0045, .1505), (Z - .026, .1)],
                                         [0, 0, .004, .002, .002, .005]), .0122, 'parker', bevel=.0008,
                      taper=lambda z, y: 1.0 - .42 * min(1, max(0, (y - .092) / .058)))
        g.cut(tri, g.box('cut', (0, .148, Z), (.0046, .012, .02), 'parker'))                    # slot between the wings
        g.cut(tri, g.prism('cut', fillet([(Z - .012, .106), (Z + .009, .106), (Z + .002, .127), (Z - .006, .127)], .002), 0, 'parker', xs=(-.02, .02)))   # lightening window
        g.box('fs_post', (0, .1505, Z), (.0011, .0068, .0011), 'parker', bevel=.0002)
        g.cyl('fs_detent', (0, .137, Z - .0015), (0, .144, Z - .0015), .0024, 'steel', segs=12)
        g.cyl('gas_tube', (0, .0975, .3 + F), (0, .0975, Z - .024), .0024, 'steel', segs=10)
    else:
        g.prism('fs_tower', fillet([(.476 + F, .074), (.524 + F, .074), (.524 + F, .1), (.517 + F, .1105), (.483 + F, .1105), (.476 + F, .1)], [0, 0, .003, .002, .002, .003]),
                .0122, 'parker', bevel=.0007)
        g.lathe('gas_housing', [(z + F, r) for z, r in [(.468, .0072), (.47, .0086), (.53, .0086), (.532, .0072)]], 'parker', segs=24, c=(0, .103))
        for s in (1, -1):
            ear = fillet([(.486 + F, .104), (.514 + F, .104), (.5115 + F, .1465), (.506 + F, .1475), (.494 + F, .1475), (.4885 + F, .1465)], [0, 0, .0015, .001, .001, .0015])
            g.prism('fs_ear', ear, .0013, 'parker', x=s * .0108, bevel=.0004)
        g.box('fs_post', (0, .1238, Z), (.00105, .0192, .00105), 'parker', bevel=.0002)
        g.cyl('fs_post_base', (0, .108, Z), (0, .113, Z), .0028, 'parker', segs=12)
        # gas cylinder above the barrel + front regulator
        g.lathe('gas_cyl', [(z + F, r) for z, r in [(.37, .0058), (.372, .0064), (.47, .0064), (.472, .006)]], 'parker', segs=20, c=(0, .103))
        g.lathe('gas_reg', [(z + F, r) for z, r in [(.531, .0058), (.533, .006), (.541, .006), (.543, .0045), (.543, 0)]], 'parker', segs=20, c=(0, .103))
        g.box('gas_reg_lever', (.0, .108, .538 + F), (.0012, .0045, .0025), 'parker', bevel=.0002)
    g.box('bayonet_lug', (0, .0575, .507 + F), (.0045, .0055, .0175), 'parker', bevel=.0005)
    g.ring('swivel_f', (0, .047, .489 + F), 'x', .0075, .0012, 'parker')
    g.cyl('swivel_f_pin', (-.005, .0545, .489 + F), (.005, .0545, .489 + F), .0018, 'parker', segs=10)
    g.cyl('fs_crosspin', (-.0125, .088, .51 + F), (.0125, .088, .51 + F), .0016, 'steel', segs=10)
    g.cyl('fs_crosspin2', (-.0125, .088, .49 + F), (.0125, .088, .49 + F), .0016, 'steel', segs=10)

    # ======================================================================= handguard (ribbed round polymer) + rings
    RIB = 18
    HS = (.188 + F) / .188
    def hz(z): return .184 + (z - .184) * HS
    def ribs(th, z):
        if hz(.199) <= z <= hz(.348):
            f = math.cos(RIB * th)
            return 1 + .042 * max(-1, min(1, f * 2.4))
        return 1.0
    cv = []
    hg = g.lathe('handguard', [(hz(z), r) for z, r in [(.184, .0215), (.187, .0284), (.192, .0291), (.199, .0288), (.205, .0288), (.342, .0288), (.348, .0288),
                          (.356, .0291), (.366, .0286), (.372, .0225)]], 'polymer', segs=RIB * 4, c=(0, Y), rmod=ribs, bevel=0, a0=PI / RIB / 4)
    for th in (52, 128):                                  # vent pockets in two rows on the upper sides
        for z in [hz(z) for z in (.226, .252, .278, .304, .330)]:
            a = math.radians(th)
            cv.append(g.box('cut', (math.cos(a) * .0292, Y + math.sin(a) * .0292, z), (.0017, .0042, .0072), 'polymer', rz=th - 90, bevel=0))
    g.cut_many(hg, cv)
    g.lathe('slip_ring', [(.174, .0262), (.1755, .0312), (.1865, .0312), (.188, .0262)], 'anodized', segs=32, c=(0, Y), bevel=.0006)
    g.lathe('hg_cap', [(z + F, r) for z, r in [(.37, .0235), (.3715, .0286), (.378, .0286), (.386, .0205), (.386, .0)]], 'parker', segs=28, c=(0, Y), bevel=.0005)
    if m16:   # delta ring: tapered weld ring + spring cover in front of the receiver
        g.lathe('delta_ring', [(.17, .0225), (.171, .0302), (.18, .0322), (.186, .0322), (.187, .029)], 'anodized', segs=32, c=(0, Y), bevel=.0006)
    if V['hgrail']:   # clamp-on rail sections on the ribbed handguard (top, both sides) + clamp bands
        for ang, z0, z1 in ((0, hz(.21), hz(.34)), (90, hz(.25), hz(.33)), (-90, hz(.25), hz(.33))):
            pic_rail(g, z0, z1, .0286, ang)
        for z in (hz(.215), hz(.335)):
            g.lathe('rail_clamp', [(z - .003, .0291), (z - .0025, .0302), (z + .0025, .0302), (z + .003, .0291)], 'parker', segs=32, c=(0, Y), bevel=.0003)

    # ======================================================================= upper receiver (anodized aluminium)
    side = fillet([(-.046, .074), (.176, .074), (.176, .1115), (.169, .1157), (-.031, .1157), (-.046, .1075)], [0, 0, .003, .004, .006, .002])
    up = g.prism('upper', side, .03, 'anodized', bevel=.0008)
    sect = rrect(.0215, .068, .12, rt=.0095, rb=.0006, n=5)
    g.intersect(up, g.loft('upper_x', [(-.06, sect), (.19, sect)], 'anodized'))
    g.cut(up, g.box('cut', (-.0185, .0935, .053), (.0085, .0082, .0235), 'anodized'))      # ejection port (right), 8.5 mm deep pocket
    if not m16: g.cut(up, g.box('cut', (-.0225, .1003, .131), (.0032, .0026, .041), 'anodized'))       # charging-handle slot (right)
    else: g.cut(up, g.box('cut', (0, .1125, -.03), (.0052, .0042, .022), 'anodized'))                  # M16: T-handle channel in the receiver top
    g.cyl('port_hinge', (-.0226, .0838, .0262), (-.0226, .0838, .0808), .0010, 'steel', segs=10)                # dust-cover hinge rod (spring inside)
    for z in (.0258, .0812):
        g.box('port_hinge_lug', (-.0222, .0836, z), (.0012, .0018, .0012), 'anodized', bevel=.0003)
    # dust cover (spring-loaded, hinged at the bottom of the port) — dust_cover: closed at rest, opens about +Z (top swings out, ~ +2.2 rad)
    g.pivot('dust_cover', (-.0226, .0838, .0535))
    g.box('dust_cover_plate', (-.0226, .0931, .0535), (.00042, .0082, .0248), 'anodized', node='dust_cover', bevel=.00025)
    g.box('dust_cover_rib', (-.0232, .0985, .0535), (.0003, .0011, .0236), 'anodized', node='dust_cover', bevel=.0002)       # stiffening rib pressed into the cover
    g.box('dust_cover_lip', (-.0219, .1008, .0535), (.0005, .0006, .0236), 'anodized', node='dust_cover', bevel=.0002)       # top lip that clips into the receiver
    g.box('dust_cover_detent', (-.0221, .1003, .0712), (.0006, .0012, .0015), 'steel', node='dust_cover', bevel=.0002)
    for z in (.0285, .0395, .0505, .0615, .0725):                                                                               # rolled hinge knuckles
        g.cyl('dust_cover_knuckle', (-.0226, .0838, z - .0045), (-.0226, .0838, z + .0045), .0016, 'anodized', segs=12, node='dust_cover', bevel=.0002)
    if V['rail']:   # flat-top Picatinny section on the receiver top (K2A ahead of the rear sight · K2C full length with the red dot)
        pic_rail(g, .03 if not V['dot'] else -.042, .17, .1157 - Y, 0)
        for z in ((.05, .14) if not V['dot'] else (-.02, .06, .14)):
            g.screw('rail_screw', (.0108, .1185, z), (1, 0, 0), .0019, 'steel', h=.0004)
    elif not m16:
        # scope mount base on the receiver top (the T-scope clamps here; its plate bottom is at y .119)
        g.prism('scope_base', fillet([(.03, .1150), (.122, .1150), (.122, .1172), (.118, .1192), (.034, .1192), (.03, .1172)], .001), .0095, 'anodized', bevel=.0004)
        for z in (.045, .107):
            g.screw('scope_base_screw', (0, .1192, z), (0, 1, 0), .0022, 'steel', h=.0004)
    if V['dot']:     # K2C: tube red-dot (30 mm class) on a cantilever mount — eye line y .155, rear lens z .0, front .1
        E = .155
        g.prism('dot_mount', fillet([(.008, .1205), (.088, .1205), (.084, .1335), (.012, .1335)], .002), .0105, 'anodized', bevel=.0005)
        for z in (.02, .07):
            g.cyl('dot_clamp_bolt', (-.0125, .126, z), (.0125, .126, z), .0028, 'steel', segs=12)
        g.lathe('dot_tube', [(z, r) for z, r in [(.0, .0158), (.002, .0172), (.018, .0172), (.022, .0152), (.078, .0152), (.082, .0172), (.098, .0172), (.1, .0158), (.1, .0135), (.0, .0135)]],
                'scope', segs=32, c=(0, E), closed=True, bevel=.0005)
        g.cyl('dot_turret', (0, E + .012, .05), (0, E + .0225, .05), .0078, 'scope', segs=20, bevel=.0005)
        g.cyl('dot_turret_w', (-.012, E, .05), (-.0225, E, .05), .0078, 'scope', segs=20, bevel=.0005)
        g.cyl('dot_lens_r', (0, E, .0015), (0, E, .0025), .0135, 'lens', segs=28, bevel=0)
        g.cyl('dot_lens_f', (0, E, .0975), (0, E, .0985), .0135, 'lens', segs=28, bevel=0)
    elif not m16:
        # rear sight: base, protective ears, peep aperture on a stem, windage drum
        g.prism('rs_base', fillet([(-.036, .1135), (.024, .1135), (.019, .1225), (-.031, .1225)], .002), .0125, 'anodized', bevel=.0006)
        for s in (1, -1):
            g.prism('rs_ear', fillet([(-.027, .12), (.013, .12), (.007, .1515), (-.019, .1515)], [0, 0, .004, .003]), .0013, 'anodized', x=s * .0106, bevel=.0004)
        g.lathe('rs_aperture', [(-.0011, .0013), (-.0011, .0049), (.0011, .0049), (.0011, .0013)], 'parker', segs=20, c=(0, .143), closed=True, bevel=.0002)
        g.box('rs_stem', (0, .1312, 0), (.0034, .0076, .0011), 'parker', bevel=.0002)
        g.cyl('rs_drum', (-.0092, .1265, -.0145), (.0092, .1265, -.0145), .0058, 'grip', segs=24, bevel=.0004)
        g.cyl('rs_drum_hub', (-.0099, .1265, -.0145), (.0099, .1265, -.0145), .0025, 'parker', segs=12)
    if m16:          # carry handle (forged with the upper) + A2 rear sight: dual aperture, windage knob (right), elevation wheel
        ch = g.prism('carry_handle', fillet([(-.04, .1150), (.112, .1150), (.112, .121), (.096, .1765), (-.006, .1765), (-.022, .1705), (-.04, .1705)],
                                            [0, 0, .004, .004, .003, .003, .002]), .0098, 'anodized', bevel=.0008)
        g.cut(ch, g.prism('cut', fillet([(.012, .1245), (.088, .1245), (.084, .1665), (.016, .1665)], .005), 0, 'anodized', xs=(-.02, .02)))   # hand hole
        g.cut(ch, g.box('cut', (0, .1765, .05), (.0018, .0012, .042), 'anodized'))                        # mount groove on top
        g.cut(ch, g.box('cut', (0, .163, -.021), (.0058, .0105, .0135), 'anodized'))                      # rear-sight slot open on top: the two protective ears
        g.lathe('rs_aperture', [(-.0011, .0012), (-.0011, .0052), (.0011, .0052), (.0011, .0012)], 'parker', segs=20, c=(0, .157), closed=True, bevel=.0002)
        g.box('rs_leaf', (0, .1505, -.022), (.0055, .0018, .0011), 'parker', bevel=.0002)
        g.cyl('rs_windage', (-.0098, .158, -.022), (-.0168, .158, -.022), .0064, 'grip', segs=20, bevel=.0004)
        g.cyl('rs_windage_hub', (-.0168, .158, -.022), (-.0176, .158, -.022), .0026, 'parker', segs=12)
        g.cyl('rs_elev', (0, .1215, -.024), (0, .1345, -.024), .0118, 'grip', segs=28, bevel=.0005)
        for i in range(14):                                                                                # knurled elevation wheel
            a = i * 2 * PI / 14
            g.box('rs_elev_k', (math.cos(a) * .0118, .128, -.024 + math.sin(a) * .0118), (.0007, .0058, .0007), 'grip', bevel=0)
        g.screw('ch_screw', (0, .1765, .095), (0, 1, 0), .0034, 'steel', h=.0008)
        # forward assist (right, behind the port) — fwd_assist: plunger tap +Z
        g.cyl('fa_housing', (-.0195, .0955, .004), (-.027, .0975, -.026), .0072, 'anodized', segs=24, bevel=.0006)
        g.pivot('fwd_assist', (-.027, .0975, -.026))
        g.cyl('fa_knob', (-.027, .0975, -.026), (-.0295, .0982, -.036), .0068, 'parker', segs=24, node='fwd_assist', bevel=.0006)
        g.cut_many(g.objs[-1][0], [g.box('cut', (-.0292 + .0069 * math.cos(i * PI / 5), .0982 + .0069 * math.sin(i * PI / 5), -.034), (.0006, .0006, .004), 'parker')
                                   for i in range(10)])
        # brass deflector bump behind the ejection port
        g.prism('deflector', fillet([(.011, .0855), (.0275, .0855), (.0275, .108), (.011, .1035)], [.002, .003, .004, .002]), 0, 'anodized', xs=(-.0272, -.0205), bevel=.0006)

    # ======================================================================= lower receiver + magwell + guard
    low = fillet([(-.046, .0748), (.176, .0748), (.176, .059), (.165, .051), (.157, .036), (.06, .036), (.03, .0345), (-.022, .0345), (-.037, .045), (-.046, .059)],
                 [0, 0, .003, .004, .003, .002, .002, .006, .004, .003])
    g.prism('lower', low, .0235, 'anodized', bevel=.0008)
    mw = fillet([(.057, .037), (.161, .037), (.161, .007), (.1655, .0005), (.1655, -.0045), (.0545, -.0045), (.0545, .0005), (.059, .007)],
                [0, 0, .002, .002, .0015, .0015, .002, .002])
    mwo = g.prism('magwell', mw, .0168, 'anodized', bevel=.0007, taper=lambda z, y: 1.07 if y < .004 else 1.0)
    g.cut(mwo, g.box('cut', (0, -.004, .11), (.0128, .012, .036), 'anodized'))   # mouth of the well (mag sits inside)
    outer = [(.0665, .036), (.0675, .0), (.0635, -.0092), (.0555, -.0118), (.0265, -.0118), (.0175, -.0082)]
    inner = [(.0225, -.0042), (.0285, -.0074), (.0535, -.0074), (.0592, -.0048), (.0628, .0005), (.0618, .036)]
    g.prism('trigger_guard', fillet(outer + inner, [.002, .003, .004, .003, .004, .002, .002, .003, .002, .003, .003, .001]), .0058, 'anodized', bevel=.0007)
    for z in (-.034, .168):
        for s in (1, -1):
            g.screw('pin', (s * .0235, .062, z), (s, 0, 0), .0033, 'parker', slot=False, h=.0009)
    # magazine release button (right side) — mag_release: pressed = +X translation ~ .003
    g.pivot('mag_release', (-.025, .0505, .0675))
    g.cyl('mag_release', (-.0232, .0505, .0675), (-.0268, .0505, .0675), .0045, 'parker', segs=20, node='mag_release', bevel=.0004)
    g.cut_many(g.objs[-1][0], [g.box('cut', (-.0269, .0505 + d, .0675), (.0003, .0003, .005), 'parker') for d in (-.0024, -.0012, 0, .0012, .0024)])   # checkered face
    g.ring('mag_release_fence', (-.0237, .0505, .0675), 'x', .0063, .0011, 'anodized')
    # bolt catch (left, behind the magwell, AR pattern: rocks about a longitudinal roll pin) — bolt_catch: +Z rotation ~ +0.1 rad = top
    # paddle pressed in (bolt released), ~ -0.12 rad = locked (bolt held open on the last round)
    for z in (.0505, .0765):
        g.box('bc_boss', (.0243, .0605, z), (.0012, .0042, .0022), 'anodized', bevel=.0005)
    g.cyl('bc_rollpin', (.0247, .0605, .0475), (.0247, .0605, .0795), .00105, 'steel', segs=10)
    g.pivot('bolt_catch', (.0247, .0605, .0635))
    g.prism('bolt_catch', fillet([(.0545, .0478), (.0725, .0478), (.0738, .0605), (.0728, .0712), (.0548, .0712), (.0534, .0605)], [.0015, .0015, .001, .0015, .0015, .001]),
            0, 'parker', xs=(.0237, .0257), node='bolt_catch', bevel=.0004)
    g.cut_many(g.objs[-1][0], [g.box('cut', (.0259, .0655 + i * .0013, .0636), (.0006, .00032, .0084), 'parker') for i in range(4)])   # serrations on the upper (release) pad
    g.cyl('bc_hub', (.0237, .0605, .0545), (.0237, .0605, .0725), .0021, 'parker', segs=12, node='bolt_catch', bevel=.0003)
    g.screw('lower_screw', (.0235, .046, .145), (1, 0, 0), .0022, 'steel')
    g.screw('lower_screw2', (-.0235, .046, .145), (-1, 0, 0), .0022, 'steel')

    # selector lever (left) — rotates about +X through its axle
    g.pivot('selector', (.0235, .061, .008))
    g.cyl('sel_axle', (.0225, .061, .008), (.0262, .061, .008), .0042, 'parker', segs=16, node='selector')
    g.prism('sel_lever', fillet([(.004, .0645), (.012, .0646), (.031, .0688), (.0325, .0645), (.012, .0574), (.004, .0575)], [.002, 0, .002, .002, 0, .002]),
            0, 'parker', xs=(.0255, .0282), node='selector', bevel=.0004)
    # trigger — rotates about +X through its pin
    g.pivot('trigger', (0, .04, .036))
    g.prism('trigger', fillet([(.0322, .037), (.0405, .037), (.0412, .026), (.0392, .0145), (.0355, .0065), (.0312, .0028), (.0292, .0048), (.0328, .0128),
                               (.0348, .0222), (.0342, .031)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0027, 'steel', node='trigger', bevel=.0004)
    g.cyl('trigger_pin', (-.0236, .04, .036), (.0236, .04, .036), .0018, 'steel', segs=10)

    # ======================================================================= pistol grip (A2 style, stippled polymer)
    def grip_sec(y):
        zc = -.005 + .32 * y
        hw = .0142 - .0018 * max(0, (y - .015) / .02) - .0022 * max(0, (-.06 - y) / .02)
        df = .0238 + .0036 * math.exp(-((y + .03) / .009) ** 2) - .0014 * math.exp(-((y + .012) / .006) ** 2)
        db = .0232 - .004 * max(0, (y - .012) / .022) + .0012 * math.exp(-((y + .055) / .012) ** 2)
        pts = []
        for k in range(24):
            a = 2 * PI * k / 24
            c, s = math.cos(a), math.sin(a)
            p = .62
            x = hw * math.copysign(abs(c) ** p, c)
            z = zc + (df if s > 0 else db) * math.copysign(abs(s) ** p, s)
            pts.append((x, z))
        return pts
    ys = [.036, .028, .018, .008, -.002, -.012, -.022, -.032, -.042, -.052, -.062, -.07, -.0755, -.0785]
    rows = []
    for y in ys:
        sec = grip_sec(y)
        if y < -.074:   # rounded bottom: shrink the last sections
            k = .82 if y > -.077 else .55
            zc = -.005 + .32 * y
            sec = [(x * k, zc + (z - zc) * (k + .12)) for x, z in sec]
        rows.append((y, sec))
    g.vloft('grip', rows, 'grip', bevel=0)

    # ======================================================================= magazine (STANAG, curved) — mag
    g.pivot('mag', (0, .035, .105))
    def mz(q): return .105 + .03 * q + .012 * q * q
    def my(q): return .035 - .135 * q
    F = [(mz(i / 12) + .033, my(i / 12)) for i in range(13)]
    B = [(mz(i / 12) - .033, my(i / 12)) for i in range(13)]
    g.prism('mag', fillet(F + list(reversed(B)), .0015, 2), .0114, 'mag', node='mag', bevel=.0006)
    for (o0, o1) in ((-.024, -.014), (.004, .016)):      # pressed stiffening ribs on both sides
        P0 = [(mz(i / 10) + o0, my(i / 10)) for i in range(1, 10)]
        P1 = [(mz(i / 10) + o1, my(i / 10)) for i in range(1, 10)]
        rib = fillet(P0 + list(reversed(P1)), .002, 1)
        g.prism('mag_rib', rib, 0, 'mag', xs=(.0108, .0122), node='mag', bevel=0)
        g.prism('mag_rib', rib, 0, 'mag', xs=(-.0122, -.0108), node='mag', bevel=0)
    zb = mz(1.0)
    fp = fillet([(zb - .0365, -.0985), (zb + .0385, -.0985), (zb + .0385, -.1062), (zb - .0365, -.1062)], [.001, .002, .002, .001])
    g.prism('mag_floor', fp, .0134, 'mag', node='mag', bevel=.0006)

    # ======================================================================= charging handle + visible bolt carrier — bolt
    g.pivot('bolt', (-.0215, .1003, .12))
    if m16:   # AR-15 T charging handle (rear top, non-reciprocating) + latch — charging_handle: own node, pulled -Z
        g.pivot('charging_handle', (0, .1125, -.046))
        g.box('ch_bar', (0, .1118, -.026), (.0042, .0026, .022), 'parker', node='charging_handle', bevel=.0004)
        g.box('ch_t', (0, .1125, -.0505), (.0168, .0032, .0032), 'anodized', node='charging_handle', bevel=.0008)
        g.box('ch_latch', (.0118, .1135, -.047), (.0045, .0022, .0045), 'parker', node='charging_handle', bevel=.0005)
    else:
        bolt_k2_handle(g)
    g.cyl('carrier', (-.0098, .0935, -.002), (-.0098, .0935, .07), .0088, 'steel', segs=28, node='bolt', bevel=.0005)          # bolt carrier seen in the port
    g.box('carrier_rail', (-.0098, .0935, .03), (.0072, .0094, .03), 'steel', node='bolt', bevel=.0004)
    g.cyl('bolt_head', (-.0098, .0935, .07), (-.0098, .0935, .0835), .0062, 'steel', segs=24, node='bolt', bevel=.0004)
    g.box('extractor', (-.0158, .0935, .074), (.0009, .0024, .0075), 'steel', node='bolt', bevel=.0002)
    g.cyl('cam_pin', (-.0098, .0935, .052), (-.0192, .0935, .052), .0028, 'steel', segs=14, node='bolt', bevel=.0003)
    if not m16: g.box('ch_link', (-.0205, .1003, .1), (.0012, .0022, .024), 'steel', node='bolt', bevel=.0003)

    if V['stock'] == 'k2': stock_k2(g, V['pad'])
    elif V['stock'] == 'tele': stock_tele(g)
    else: stock_a2(g)

    # ======================================================================= anchors (same as G.gunModels.<id>.pt)
    P = V['pt']
    for k in ('mz', 'h2', 'mount', 'gl'):
        g.anchor(k, P[k])
    g.anchor('eye_rear', (0, P['eye'][0], P['eye'][1]))
    g.anchor('eye_front', (0, P['eye'][0], P['eye'][2]))
    g.anchor('butt', (0, .05, P['butt']))
    # casing ejection (QUALITY §8, addition): port centre on the receiver skin, right (-X), slightly up and back like the AR pattern
    eject(g, (-.0215, .0935, .053), (-1.0, .32, -.22), 'case_556', v=4.5, spin=140)

    realism(g, V)
    g.finish()
    K.run(g, bake_kw=dict(orm_soften=V['soft']), lod=dict(target=V['lod']))      # orm_soften 2: P04 3 MiB cap · k2_lod1: one static mesh in the rest pose for NPCs / props beyond the detail range (arms.md §8.1)


if __name__ == '__main__':
    build()
