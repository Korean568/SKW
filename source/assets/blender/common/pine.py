# pine.py — two Korean conifers for the TKW / SKW forests (mod_tkwmap.js trees: 520 instances, scale s = .89 .. 2.06): 512 maps.
# games: tkw skw
# budget: 11000 .55
# maps: 512
# Reference height 8.4 m at scale 1 (code: three stacked cones to 8.4 s m, trunk 2.5 s m, base r .18 s) -> place with uniform scale s.
# Species a = Korean red pine (Pinus densiflora: grey furrowed lower bark, orange flaking upper bark, bare lower trunk, irregular
#             layered crown from ~40 % of the height, bright yellow-green paired needles 8-12 cm);
# species b = Korean fir / spruce-like conical conifer (Abies holophylla: dark grey bark, dense whorled crown to 1.2 m, dark blue-green).
# Nodes (EMPTY at the trunk foot, mesh child '<node>_mesh'): pine_a_lod0 (~4k tris) · pine_a_lod1 (~500) · pine_a_card (impostor:
#   3 crossed quads, RGBA atlas rendered from lod0) · pine_b_lod0 · pine_b_lod1 · pine_b_card.  Show one per tree (lod0 < ~35 m,
#   lod1 < ~120 m, card beyond; pool cull.inst does the pick).  Materials: pine_mat (baked bark), needles_a / needles_b (alpha MASK,
#   double-sided, normals bent outward from the crown centre), pine_card (impostor atlas: a = left half, b = right half; MASK).
import os, sys, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tkw'))
import base_props as A
from base_props import K, bpy, bmesh, Vector, Matrix, PI
import numpy as np

H = 8.4
L = lambda a, b, t: a + (b - a) * t


# ──────────────────────────────────────────── needle textures (numpy) ────────────────────────────────────────────
def needle_tex(sp, n=512, seed=3):
    """branchlet card: twig up the middle, needles fanning out (a: long paired, yellow-green; b: short dense, blue-green)"""
    rng = np.random.default_rng(seed)
    cov = np.zeros((n, n)); col = np.zeros((n, n, 3))
    def seg(p0, p1, w, c):
        x0, y0 = min(p0[0], p1[0]) - w - 1, min(p0[1], p1[1]) - w - 1
        x1, y1 = max(p0[0], p1[0]) + w + 1, max(p0[1], p1[1]) + w + 1
        x0, y0 = max(int(x0), 0), max(int(y0), 0); x1, y1 = min(int(x1) + 1, n), min(int(y1) + 1, n)
        if x1 <= x0 or y1 <= y0: return
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64) + .5
        d = np.array(p1, float) - np.array(p0, float); L2 = max(d @ d, 1e-9)
        t = np.clip(((xx - p0[0]) * d[0] + (yy - p0[1]) * d[1]) / L2, 0, 1)
        dist = np.hypot(xx - (p0[0] + t * d[0]), yy - (p0[1] + t * d[1]))
        ww = w * (1 - .55 * t)                                   # needles taper to the tip
        a = np.clip(ww - dist + .5, 0, 1)
        sh = .75 + .25 * np.clip(1 - dist / (ww + .5), 0, 1)
        m = a > cov[y0:y1, x0:x1]
        cov[y0:y1, x0:x1] = np.maximum(cov[y0:y1, x0:x1], a)
        cc = np.array(c)[None, None, :] * sh[..., None]
        col[y0:y1, x0:x1][m] = cc[m]
    if sp == 'a':
        base, tip = np.array([.05, .085, .03]), np.array([.12, .17, .05])   # darker, less yellow (P. densiflora reads dark green at distance)
        nlen, nw, step, spread = .24 * n, 1.3, 1.5, .6                   # P. densiflora: 8-12 cm paired needles, thin
    else:
        base, tip = np.array([.03, .06, .04]), np.array([.06, .1, .065])
        nlen, nw, step, spread = .13 * n, 1.8, 1.4, 1.05
    for br in range(5):                                          # main twig + four side twigs
        if br == 0: p0, p1 = (n * .5, n * .98), (n * .5, n * .06)
        else:
            s = 1 if br % 2 else -1; o = .0 if br < 3 else .2
            p0, p1 = (n * .5, n * (.5 + o + (.08 if s < 0 else 0))), (n * (.5 + s * (.32 - o * .4)), n * (.18 + o + (.1 if s < 0 else 0)))
        P0, P1 = np.array(p0), np.array(p1)
        D = P1 - P0; Ln = np.linalg.norm(D); D /= Ln; Nrm = np.array([-D[1], D[0]])
        k = 0.0
        while k < Ln:
            t = k / Ln
            q = P0 + D * k
            for sgn in (1, -1):
                for _ in range(4 if sp == 'a' else 2):
                    ang = sgn * ((rng.uniform(.22, 1.15) if sp == 'a' else spread + rng.normal(0, .18))) * (1 - .35 * t)  # a: brush-like tufts (random fan), b: flat two-ranked fir spray
                    dirv = D * math.cos(ang) + Nrm * math.sin(ang)
                    ln = nlen * (.75 + .35 * rng.random()) * (.6 + .5 * (1 - abs(t - .55)))
                    c = base + (tip - base) * min(1, t * 1.3) * (.7 + .3 * rng.random())
                    c = c * (.8 + .4 * rng.random())
                    if rng.random() < .04: c = np.array([.16, .1, .04])          # a few dead brown needles (real crowns are never uniformly green)
                    if sp == 'a' and t < .25: continue                           # red pine: bare twig base, needles crowd the outer part
                    seg(q, q + dirv * ln, nw, c)
            k += step * (.7 + .6 * rng.random())
        seg(P0, P1, 2.4 if br == 0 else 1.6, (.06, .035, .02))
    out = np.zeros((n, n, 4)); out[..., :3] = srgb(col); out[..., 3] = cov
    return dilate(out[::-1].copy())


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def dilate(a, it=12):
    """push colour into transparent texels (no dark halos when mip-mapped / filtered); alpha unchanged"""
    rgb = a[..., :3].copy(); w = (a[..., 3] > .02).astype(np.float64)
    for _ in range(it):
        s = np.zeros_like(rgb); n = np.zeros_like(w)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            s += np.roll(np.roll(rgb * w[..., None], dy, 0), dx, 1); n += np.roll(np.roll(w, dy, 0), dx, 1)
        fill = (w == 0) & (n > 0)
        rgb[fill] = s[fill] / n[fill][:, None]; w = np.maximum(w, fill.astype(np.float64))
    a = a.copy(); a[..., :3] = rgb
    return a


# ──────────────────────────────────────────── tree builder ────────────────────────────────────────────
def trunk(g, node, mat, pts, r0, r1, segs=10):
    """tapered trunk / branch along a polyline (rings perpendicular to the path, slight noise in the radius)"""
    P = [Vector(p) for p in pts]
    n = len(P)
    V, F = [], []
    prev = None
    for i in range(n):
        T = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
        if prev is None:
            up = Vector((1, 0, 0)) if abs(T.x) < .9 else Vector((0, 0, 1))
            Nv = T.cross(up).normalized()
        else:
            Nv = (prev - T * prev.dot(T)).normalized()
        prev = Nv
        B = T.cross(Nv).normalized()
        t = i / max(1, n - 1)
        r = L(r0, r1, t ** .8)
        for k in range(segs):
            a = 2 * PI * k / segs
            rr = r * (1 + .06 * math.sin(3 * a + i * 1.7))
            V.append(tuple(P[i] + Nv * (rr * math.cos(a)) + B * (rr * math.sin(a))))
    for i in range(n - 1):
        for k in range(segs):
            kk = (k + 1) % segs
            F.append((i * segs + k, i * segs + kk, (i + 1) * segs + kk, (i + 1) * segs + k))
    F.append(tuple(range(segs - 1, -1, -1))); F.append(tuple((n - 1) * segs + k for k in range(segs)))
    ob = g.mesh('trunk', V, F, mat, node=node, smooth=True)
    A._fix_normals(ob)
    return ob


ACC = {}


def flush(g):
    """one mesh per (node, material) for all needle clumps (thousands of tiny objects make finish() crawl)"""
    for (node, mat), (V, F, UV) in ACC.items():
        g.mesh('clumps', V, F, mat, node=node, uvs=UV, smooth=False)
    ACC.clear()


def cluster(g, node, mat, p, d, size, rng, nq=2, droop=0.0):
    """needle clump at p pointing along d: nq crossed alpha quads (branchlet texture), base at p - d * .15 size"""
    d = Vector(d).normalized()
    up = Vector((0, 1, 0))
    side = d.cross(up)
    if side.length < .1: side = Vector((1, 0, 0))
    side.normalize()
    w, h = size * .75, size
    V, F, UV = ACC.setdefault((node, mat), ([], [], []))
    base = Vector(p) - d * (h * .12)
    for q in range(nq):
        a = q * PI / nq + rng.uniform(-.3, .3)
        s2 = (side * math.cos(a) + d.cross(side).normalized() * math.sin(a)).normalized()
        tip = base + d * h + Vector((0, -droop * h, 0))
        P = [base - s2 * (w / 2), base + s2 * (w / 2), tip + s2 * (w / 2), tip - s2 * (w / 2)]
        k = len(V); V += [tuple(x) for x in P]; F.append((k, k + 1, k + 2, k + 3))
        UV += [(0, 0), (1, 0), (1, 1), (0, 1)]


def species_a(g, node, lod, rng):
    """Korean red pine: leaning, gently S-curved trunk, bare to ~3 m, layered irregular crown to 8.4 m"""
    T = []
    for i in range(13):
        t = i / 12
        T.append((.25 * math.sin(t * 2.2) * t, H * .985 * t, .12 * math.sin(t * 3.1 + .5) * t))
    trunk(g, node, 'bark_a', T, .2, .045, segs=10 if lod == 0 else 6)
    g.cyl('flare', (0, -.05, 0), (0, .45, 0), .3, 'bark_a', segs=10 if lod == 0 else 6, node=node, r1=.19, bevel=0)
    tpos = lambda y: Vector((.25 * math.sin(y / H * 2.2) * y / H, y, .12 * math.sin(y / H * 3.1 + .5) * y / H))
    nb_ = 17 if lod == 0 else 9
    for i in range(nb_):
        t = i / (nb_ - 1)
        y = L(3.2, 7.7, t ** .9) + rng.uniform(-.15, .15)
        az = i * 2.39996 + rng.uniform(-.4, .4)
        el = math.radians(L(18, 48, t) + rng.uniform(-8, 8))             # elevation above horizontal
        ln = (2.5 * (1 - t ** 1.6) + .7) * rng.uniform(.8, 1.15)
        d = Vector((math.cos(az) * math.cos(el), math.sin(el), math.sin(az) * math.cos(el)))
        p0 = tpos(y)
        mid = p0 + d * ln * .55 + Vector((0, -.15 * ln * (1 - t), 0))
        p1 = p0 + d * ln + Vector((0, .1 * ln, 0))
        if lod == 0:
            trunk(g, node, 'bark_a', [tuple(p0), tuple(mid), tuple(p1)], .07 * (1 - .5 * t) + .02, .015, segs=5)
            for k in range(6):                                          # side twigs, each with clumps, layered "pads"
                u = L(.3, 1.0, k / 5)
                q = p0.lerp(mid, min(1, u * 2)) if u < .5 else mid.lerp(p1, (u - .5) * 2)
                az2 = az + (1 if k % 2 else -1) * rng.uniform(.6, 1.2)
                d2 = Vector((math.cos(az2), rng.uniform(.15, .45), math.sin(az2))).normalized()
                for m in range(5):                                      # tufts ~.5 m (real red-pine needle brushes 25-40 cm) along the twig
                    dm = (d2 + Vector((rng.uniform(-.35, .35), .55 + rng.uniform(-.2, .3), rng.uniform(-.35, .35)))).normalized()
                    cluster(g, node, 'needles_a', tuple(q + d2 * (.13 * m) + Vector((0, rng.uniform(-.05, .08), 0))), tuple(dm),
                            rng.uniform(.42, .62), rng, nq=2, droop=.05)
            for m in range(4):
                cluster(g, node, 'needles_a', tuple(p1 - d * .12 * m), tuple((d + Vector((rng.uniform(-.3, .3), .9, rng.uniform(-.3, .3)))).normalized()), rng.uniform(.6, .8), rng, nq=3)
        else:
            trunk(g, node, 'bark_a', [tuple(p0), tuple(p1)], .06, .02, segs=3)
            for m in range(4):
                q = p0.lerp(p1, L(.45, 1.0, m / 3))
                cluster(g, node, 'needles_a', tuple(q), tuple((d + Vector((0, .7, 0))).normalized()), rng.uniform(1.7, 2.2), rng, nq=3)
    top = tpos(H * .97)
    for m in range(6 if lod == 0 else 3):
        a = m * 2.1
        cluster(g, node, 'needles_a', tuple(top + Vector((0, -.25, 0))), (math.cos(a) * .5, 1.0, math.sin(a) * .5), .9 if lod == 0 else 1.4, rng, nq=2)


def species_b(g, node, lod, rng):
    """Korean fir: straight trunk, whorls every ~.42 m from 1.2 m, branches horizontal-drooping, conical dense crown"""
    trunk(g, node, 'bark_b', [(0, 0, 0), (0, H * .5, .02), (0, H, 0)], .18, .03, segs=10 if lod == 0 else 6)
    g.cyl('flare', (0, -.05, 0), (0, .35, 0), .26, 'bark_b', segs=10 if lod == 0 else 6, node=node, r1=.17, bevel=0)
    y = 1.2
    wh = 0
    step = .42 if lod == 0 else .85
    while y < H - .5:
        t = (y - 1.2) / (H - 1.7)
        ln = (2.35 * (1 - t) ** 1.05 + .25) * rng.uniform(.9, 1.08)
        nbr = 5 if lod == 0 else 4
        for i in range(nbr):
            az = 2 * PI * i / nbr + wh * .7 + rng.uniform(-.25, .25)
            el = math.radians(L(-6, 22, t) + rng.uniform(-5, 5))
            d = Vector((math.cos(az) * math.cos(el), math.sin(el), math.sin(az) * math.cos(el)))
            p0 = Vector((0, y, 0)); p1 = p0 + d * ln + Vector((0, -.18 * ln * (1 - t), 0))
            if lod == 0:
                trunk(g, node, 'bark_b', [tuple(p0), tuple(p0.lerp(p1, .5) + Vector((0, .04, 0))), tuple(p1)], .045 * (1 - .6 * t) + .012, .01, segs=4)
                nc = max(2, int(ln / .38))
                for m in range(nc):
                    q = p0.lerp(p1, L(.25, 1.0, m / max(1, nc - 1)))
                    for sgn in (-1, 1):
                        dd = (d + d.cross(Vector((0, 1, 0))).normalized() * sgn * .7 + Vector((0, .1, 0))).normalized()
                        cluster(g, node, 'needles_b', tuple(q), tuple(dd), rng.uniform(.62, .82) * (1 - .3 * t), rng, nq=2, droop=.06)
                cluster(g, node, 'needles_b', tuple(p1), tuple((d + Vector((0, .2, 0))).normalized()), .8 * (1 - .3 * t), rng, nq=3)
            else:
                cluster(g, node, 'needles_b', tuple(p0.lerp(p1, .25)), tuple((d + Vector((0, .08, 0))).normalized()), ln * 1.1 + .45, rng, nq=3, droop=.08)
        y += step * rng.uniform(.9, 1.1); wh += 1
    for m in range(3):
        cluster(g, node, 'needles_b', (0, H - .75, 0), (math.cos(m * 2.1) * .2, 1, math.sin(m * 2.1) * .2), 1.0, rng, nq=2)


def card(g, node, u0, u1, w, h):
    """impostor: 3 vertical quads crossed at 60 deg, UV = the species' half of the atlas"""
    V, F, UV = [], [], []
    for q in range(3):
        a = q * PI / 3
        s = Vector((math.cos(a), 0, math.sin(a))) * (w / 2)
        P = [(-s.x, 0, -s.z), (s.x, 0, s.z), (s.x, h, s.z), (-s.x, h, -s.z)]
        k = len(V); V += P; F.append((k, k + 1, k + 2, k + 3))
        UV += [(u0, 0), (u1, 0), (u1, 1), (u0, 1)]
    return g.mesh('card', V, F, 'pine_card', node=node, uvs=UV, smooth=False)


def foliage_normals(ob, mats, centre_y=5.0):
    """bend the needle-card normals outward from the crown axis (soft volumetric shading instead of flat cards)"""
    me = ob.data
    ids = {i for i, m in enumerate(me.materials) if m and m.name in mats}
    if not ids: return
    me.calc_normals_split()
    ln = [Vector(l.normal) for l in me.loops]
    for p in me.polygons:
        if p.material_index not in ids: continue
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            out = Vector((v.x, v.y, (v.z - centre_y) * .6 + 1.2))       # Blender frame: z up
            if out.length < 1e-6: out = Vector((0, 0, 1))
            ln[li] = (out.normalized() * .8 + Vector((0, 0, .2))).normalized()
    me.use_auto_smooth = True
    me.normals_split_custom_set([tuple(v) for v in ln])


def build():
    g = K.Kit('pine')
    g.define('bark_a', 'wood', c=(.075, .06, .05), r=.88, m=0.0, wc=(.12, .1, .08), wa=.0, g=.85, mb=.6, kind='bark', bf=7.0, bd=.01,
             vgrad=(3.5, 6.0, (.36, .14, .06)), st=.3, dust=0, sun=.1, hv=.18, rv=.08, hs=.9)
    g.define('bark_b', 'wood', c=(.06, .058, .055), r=.86, m=0.0, wc=(.1, .1, .09), wa=.0, g=.85, mb=.5, kind='bark', bf=12.0, bd=.008,
             st=.25, dust=0, sun=.1, hv=.15, rv=.08, hs=.8)
    for m_ in ('needles_a', 'needles_b', 'pine_card'): g.define(m_, 'emissive')
    for sp in ('a', 'b'):
        for lod in (0, 1):
            nd = 'pine_%s_lod%d' % (sp, lod)
            g.pivot(nd, (0, 0, 0))
            (species_a if sp == 'a' else species_b)(g, nd, lod, random.Random(11 + lod * 7 + (0 if sp == 'a' else 100)))
        g.pivot('pine_%s_card' % sp, (0, 0, 0))
    flush(g)
    card(g, 'pine_a_card', 0.0, .5, H * 1.02, H * 1.02)
    card(g, 'pine_b_card', .5, 1.0, H * 1.02, H * 1.02)
    g.finish()

    def custom():
        na = A.np_image('needles_a', needle_tex('a', seed=3))
        nbm = A.np_image('needles_b', needle_tex('b', seed=5))
        A.image_material(g.mats['needles_a'], na, rough=.62, metal=0.0, alpha_clip=.45, double=True)
        A.image_material(g.mats['needles_b'], nbm, rough=.66, metal=0.0, alpha_clip=.45, double=True)
        for o in g.scene.objects:
            if o.type == 'MESH' and o.name.endswith('_mesh'):
                foliage_normals(o, ('needles_a', 'needles_b'), centre_y=5.2)
        imp = impostor_atlas()
        A.image_material(g.mats['pine_card'], imp, rough=.8, metal=0.0, alpha_clip=.4, double=True)

    def impostor_atlas(W=512, Hh=512):
        """render lod0 of each species from the side (orthographic, transparent film, white sky = baked AO) -> RGBA atlas"""
        sc = g.scene
        K._cycles(sc)
        sc.cycles.samples = 24; sc.render.film_transparent = True
        sc.render.resolution_x, sc.render.resolution_y = W, Hh
        sc.view_settings.view_transform = 'Standard'
        wd = bpy.data.worlds.new('__imp'); sc.world = wd; wd.use_nodes = True
        wd.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 1, 1, 1)
        wd.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
        cd = bpy.data.cameras.new('__ic'); cd.type = 'ORTHO'; cd.ortho_scale = H * 1.02
        cam = bpy.data.objects.new('__ic', cd); sc.collection.objects.link(cam); sc.camera = cam
        cam.location = (0, -40, H * 1.02 / 2); cam.rotation_euler = (PI / 2, 0, 0)
        shown = {}
        out = np.zeros((Hh, W, 4), dtype=np.float32)
        hw = W // 2
        for i, sp in enumerate(('a', 'b')):
            keep = bpy.data.objects['pine_%s_lod0' % sp]
            for o in g.scene.objects:
                if o.type == 'MESH': o.hide_render = not (o.parent is keep)
            cd.ortho_scale = H * 1.02
            sc.render.resolution_x = W
            p = os.path.join(K.ARGS['out'] or '.', '__imp_%s.png' % sp)
            sc.render.filepath = p; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
            cam.data.shift_x = 0
            sc.render.pixel_aspect_x = 1
            cd.sensor_fit = 'VERTICAL'
            bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(p)
            a = np.empty(W * Hh * 4, dtype=np.float32); im.pixels.foreach_get(a)
            a = a.reshape(Hh, W, 4)
            a = (a[:, 0::2] + a[:, 1::2]) * .5                                   # 512 x 512 render -> 256 x 512 tile (8.6 m square)
            out[:, i * hw:(i + 1) * hw] = a
            bpy.data.images.remove(im)
        for o in g.scene.objects:
            if o.type == 'MESH': o.hide_render = False
        bpy.data.objects.remove(cam)
        sc.render.film_transparent = False
        out[..., :3] *= .72                                                 # the render is lit by a white sky; the game lights the card again -> remove most of the baked light
        img = A.np_image('pine_card', dilate(out))
        return img

    V2 = [Vector((-1.0, -.5, .2)), Vector((.5, 1.0, .05))]
    A.run(g, bake_kw=dict(edge_r=.01, cav_d=.04, ao_d=.4, scale=.4), keep=('needles_a', 'needles_b', 'pine_card'), custom=custom,
          groups=[('a', ['pine_a_lod0', 'pine_a_lod1', 'pine_a_card'], [-6.5, 0, 6.5], V2),
                  ('b', ['pine_b_lod0', 'pine_b_lod1', 'pine_b_card'], [-6.5, 0, 6.5], V2)])


if __name__ == '__main__':
    build()
