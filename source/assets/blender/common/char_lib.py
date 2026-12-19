"""A5 character library (PEOPLE3.md): realistic skinned people on the 18-bone engine skeleton.
Anatomy source: the MakeHuman hm08 base mesh + modelling / macro / expression targets (explicitly released CC0, Sept 2020;
fetched on demand from the makehuman repository into a local cache, never committed). Everything else (repose to our bind
pose, grip hands, clothing, boots, heads, morphs, hair, materials, bakes, export fix-up) is ours.
Works in plain python3 + numpy (geometry) and inside Blender 4.0 (bpy parts are imported lazily)."""
import os, sys, json, math, subprocess, hashlib
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MH_URL = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/'
CACHE = os.environ.get('SKW3_MHCACHE') or os.path.join(os.environ.get('S') or os.path.expanduser('~/.cache'), 'mhcache')
J = np.array([(0, .93, 0), (0, 1.05, 0), (0, 1.24, 0), (0, 1.49, 0), (0, 1.57, .005), (.172, 1.42, 0), (.172, 1.13, 0), (.172, .87, 0), (-.172, 1.42, 0), (-.172, 1.13, 0), (-.172, .87, 0),
              (.09, .93, 0), (.09, .5, 0), (.09, .09, 0), (-.09, .93, 0), (-.09, .5, 0), (-.09, .09, 0), (0, 0, 0)], float)  # mod_people.js J (engine frame, metres)
BONES = ['b00_pelvis', 'b01_waist', 'b02_chest', 'b03_neck', 'b04_head', 'b05_l_shoulder', 'b06_l_elbow', 'b07_l_wrist', 'b08_r_shoulder', 'b09_r_elbow', 'b10_r_wrist',
         'b11_l_hip', 'b12_l_knee', 'b13_l_ankle', 'b14_r_hip', 'b15_r_knee', 'b16_r_ankle', 'b17_weapon']
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, -1]  # glTF joint hierarchy (b17 under the rig root)
YC = 1.635
MORPHS = ['jawOpen', 'blink', 'smile', 'mouthWide', 'browUp', 'browKnit', 'squint', 'faceWide', 'gazeL', 'gazeR', 'gazeU', 'gazeD']


def log(*a):
    print('[char]', *a, flush=True)


# ───────────────────────── MakeHuman data (CC0) ─────────────────────────
def fetch(rel):
    p = os.path.join(CACHE, rel)
    if os.path.exists(p):
        return p
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + '.part'
    r = subprocess.run(['curl', '-sf', '--retry', '3', '-o', tmp, MH_URL + rel])
    if r.returncode != 0:
        raise RuntimeError('fetch failed ' + rel)
    with open(tmp, 'rb') as f:
        head = f.read(900)
    if b'CC0' not in head and not rel.endswith('.json'):
        os.remove(tmp)
        raise RuntimeError('not a CC0 MakeHuman asset: ' + rel)
    os.replace(tmp, p)
    return p


_BASE = None


def base():
    """hm08 base mesh → dict(v (N,3) dm, f (M,4), g group per face, uv (K,2), fuv (M,4), groups {name: vert idx})"""
    global _BASE
    if _BASE is not None:
        return _BASE
    npz = os.path.join(CACHE, 'hm08.npz')
    if os.path.exists(npz):
        d = np.load(npz, allow_pickle=True)
        _BASE = {k: d[k] for k in d.files}
        _BASE['groups'] = _BASE['groups'].item()
        return _BASE
    V, VT, F, FT, G = [], [], [], [], []
    g = None
    for ln in open(fetch('3dobjs/base.obj')):
        if ln.startswith('v '):
            V.append([float(x) for x in ln.split()[1:4]])
        elif ln.startswith('vt '):
            VT.append([float(x) for x in ln.split()[1:3]])
        elif ln.startswith('g '):
            g = ln.split()[1]
        elif ln.startswith('f '):
            t = ln.split()[1:]
            F.append([int(x.split('/')[0]) - 1 for x in t])
            FT.append([int(x.split('/')[1]) - 1 for x in t])
            G.append(g)
    F = np.array(F, np.int32)
    groups = {}
    for gi in sorted(set(G)):
        groups[gi] = np.unique(F[np.array([x == gi for x in G])].ravel())
    _BASE = dict(v=np.array(V), f=F, g=np.array(G), uv=np.array(VT), fuv=np.array(FT, np.int32), groups=groups)
    np.savez(npz, **{**_BASE, 'groups': np.array(groups, dtype=object)})
    return _BASE


_TG = {}


def target(rel):
    """targets/<rel>.target → (idx, delta (n,3)) in dm"""
    if rel in _TG:
        return _TG[rel]
    idx, d = [], []
    for ln in open(fetch('targets/' + rel + '.target')):
        if ln[:1] in '#\n' or not ln.strip():
            continue
        p = ln.split()
        idx.append(int(p[0]))
        d.append([float(x) for x in p[1:4]])
    _TG[rel] = (np.array(idx, np.int64), np.array(d).reshape(-1, 3))
    return _TG[rel]


def add_target(v, rel, w):
    if abs(w) < 1e-6:
        return
    i, d = target(rel)
    if len(i):
        v[i] += d * w


MODS = None


def modifier_file(name, val):
    """'nose-trans-up' style: name = '<group>/<target>' + sign → file. name like 'nose/nose-scale-horiz' with val>0 → -incr"""
    global MODS
    if MODS is None:
        MODS = {}
        for g in json.load(open(fetch('modifiers/modeling_modifiers.json'))):
            for m in g['modifiers']:
                if 'target' in m:
                    key = m['target'] + ('|' + m['min'] + '|' + m['max'] if 'min' in m else '')
                    MODS.setdefault(m['target'], []).append((g['group'], m.get('min'), m.get('max')))
    grp, t = name.split('/') if '/' in name else (None, name)
    # name may carry the axis pair: 'nose-trans:down|up'
    pair = None
    if ':' in t:
        t, pair = t.split(':')
    cands = MODS[t]
    g, lo, hi = cands[0]
    if pair:
        for c in cands:
            if c[1] + '|' + c[2] == pair:
                g, lo, hi = c
    if lo is None:
        return '%s/%s' % (g, t), abs(val)
    return '%s/%s-%s' % (g, t, hi if val > 0 else lo), abs(val)


def human(gender=1.0, age=30, muscle=.5, weight=.5, height=.5, asian=1.0, mods=None, breast=None):
    """MakeHuman macro body (the hm08 macro modifier weights) + modelling modifiers {name: value in [-1, 1]} → verts (dm)"""
    B = base()
    v = B['v'].copy()
    gw = {'male': gender, 'female': 1 - gender}
    a = .5 + max(0, age - 25) / 65 * .5
    aw = {'young': 1 - (a - .5) * 2, 'old': (a - .5) * 2}
    for g, w1 in gw.items():
        for ag, w2 in aw.items():
            if w1 * w2 > 1e-4:
                add_target(v, 'macrodetails/asian-%s-%s' % (g, ag), w1 * w2 * asian)
                add_target(v, 'macrodetails/caucasian-%s-%s' % (g, ag), w1 * w2 * (1 - asian))
    mb = {'minmuscle': max(0, .5 - muscle) * 2, 'averagemuscle': 1 - abs(muscle - .5) * 2, 'maxmuscle': max(0, muscle - .5) * 2}
    wb = {'minweight': max(0, .5 - weight) * 2, 'averageweight': 1 - abs(weight - .5) * 2, 'maxweight': max(0, weight - .5) * 2}
    for g, w1 in gw.items():
        for ag, w2 in aw.items():
            for m, w3 in mb.items():
                for wt, w4 in wb.items():
                    w = w1 * w2 * w3 * w4
                    if w < 1e-4:
                        continue
                    if not (m == 'averagemuscle' and wt == 'averageweight'):
                        add_target(v, 'macrodetails/universal-%s-%s-%s-%s' % (g, ag, m, wt), w)
                    if abs(height - .5) > 1e-3:
                        add_target(v, 'macrodetails/height/%s-%s-%s-%s-%s' % (g, ag, m, wt, 'maxheight' if height > .5 else 'minheight'), w * abs(height - .5) * 2)
    if breast is not None and gender < .5:
        for m, w3 in mb.items():
            for wt, w4 in wb.items():
                w = (1 - gender) * w3 * w4
                if w > 1e-4 and abs(breast - .5) > 1e-3:
                    add_target(v, 'breast/female-young-%s-%s-%scup-averagefirmness' % (m, wt, 'max' if breast > .5 else 'min'), w * abs(breast - .5) * 2)
    for k, val in (mods or {}).items():
        f, w = modifier_file(k, val)
        add_target(v, f, w)
    return v


def joints_mh(v):
    G = base()['groups']
    return {k[6:]: v[ix].mean(0) for k, ix in G.items() if k.startswith('joint-')}


# ───────────────────────── skeleton mapping (MH → engine bind pose) ─────────────────────────
# temp bones for heat weights / repose: (name, head joint, tail joint, final engine bone index)
def temp_bones(jm):
    def mid(a, b, t):
        return jm[a] * (1 - t) + jm[b] * t
    T = []
    pel, sp3, sp1, neck, head = jm['pelvis'], jm['spine-3'], jm['spine-1'], jm['neck'], jm['head']
    chest0 = mid('spine-3', 'spine-1', .45)  # MH spine split → our waist 1.05 / chest 1.24
    T += [('pelvis', jm['spine-4'] * 0 + pel - np.array([0, .9, 0]), sp3, 0), ('waist', sp3, chest0, 1), ('chest', chest0, neck, 2), ('neck', neck, head, 3), ('head', head, jm['head-2'], 4)]
    for s, o in (('l', 0), ('r', 3)):
        T += [(s + '_upperarm', jm[s + '-shoulder'], jm[s + '-elbow'], 5 + o), (s + '_forearm', jm[s + '-elbow'], jm[s + '-hand'], 6 + o),
              (s + '_hand', jm[s + '-hand'], jm[s + '-finger-3-1'], 7 + o)]
        for fi in range(1, 6):
            for ph in range(1, 4):
                T.append(('%s_f%d%d' % (s, fi, ph), jm['%s-finger-%d-%d' % (s, fi, ph)], jm['%s-finger-%d-%d' % (s, fi, ph + 1)], 7 + o))
    for s, o in (('l', 0), ('r', 3)):
        T += [(s + '_thigh', jm[s + '-upper-leg'], jm[s + '-knee'], 11 + o), (s + '_shin', jm[s + '-knee'], jm[s + '-ankle'], 12 + o),
              (s + '_foot', jm[s + '-ankle'], jm[s + '-foot-2'], 13 + o)]
    return T


def heat_weights():
    """per-vertex weights over temp bones (computed once in Blender with bone heat on the average Asian male, cached)"""
    p = os.path.join(CACHE, 'heat_v3.npz')
    if os.path.exists(p):
        d = np.load(p, allow_pickle=True)
        return d['w'], list(d['names'])
    import bpy
    B = base()
    v = human(1.0, 30)
    jm = joints_mh(v)
    TB = temp_bones(jm)
    body = np.where(B['g'] == 'body')[0]
    F = B['f'][body]
    clear_scene()
    me = bpy.data.meshes.new('mh')
    me.from_pydata(v.tolist(), [], F.tolist())
    ob = bpy.data.objects.new('mh', me)
    bpy.context.scene.collection.objects.link(ob)
    ad = bpy.data.armatures.new('t')
    ar = bpy.data.objects.new('t', ad)
    bpy.context.scene.collection.objects.link(ar)
    bpy.context.view_layer.objects.active = ar
    bpy.ops.object.mode_set(mode='EDIT')
    for n, h, t, _ in TB:
        eb = ad.edit_bones.new(n)
        eb.head, eb.tail = tuple(h), tuple(t)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    ar.select_set(True)
    bpy.context.view_layer.objects.active = ar
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    names = [b[0] for b in TB]
    W = np.zeros((len(v), len(names)), np.float32)
    gi = {vg.index: names.index(vg.name) for vg in ob.vertex_groups}
    for vx in me.vertices:
        for g in vx.groups:
            W[vx.index, gi[g.group]] = g.weight
    s = W.sum(1)
    log('heat: %d verts without weights' % int(((s == 0) & np.isin(np.arange(len(v)), np.unique(F))).sum()))
    np.savez(p, w=W, names=np.array(names))
    return W, names


def clear_scene():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)


def rot_between(a, b):
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    c = np.cross(a, b)
    s, d = np.linalg.norm(c), float(np.dot(a, b))
    if s < 1e-9:
        return np.eye(3) if d > 0 else -np.eye(3)
    k = c / s
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    ang = math.atan2(s, d)
    return np.eye(3) + math.sin(ang) * K + (1 - math.cos(ang)) * K @ K


def axis_rot(k, ang):
    k = np.asarray(k, float)
    k = k / np.linalg.norm(k)
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(ang) * K + (1 - math.cos(ang)) * K @ K


def smooth_weights(W, F, it=2, lam=.5):
    """Laplacian smoothing of weight columns over the face graph (keeps sums)"""
    n = len(W)
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]) if F.shape[1] == 4 else np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    deg = np.bincount(e[:, 0], minlength=n).astype(np.float32)
    for _ in range(it):
        acc = np.zeros_like(W)
        np.add.at(acc, e[:, 0], W[e[:, 1]])
        m = deg > 0
        avg = W.copy()
        avg[m] = acc[m] / deg[m, None]
        W = W * (1 - lam) + avg * lam
    return W


def repose(v, grip=.85):
    """MH verts (dm, A-pose) → engine bind pose (m, arms straight down, palms in, fists closed round a Z grip .075 below the
    wrist), every temp bone's head landing on the engine joint. Returns (verts (m), final 18-bone weights (N,18))."""
    W, names = heat_weights()
    jm = {k: x * .1 for k, x in joints_mh(v).items()}
    TB = {t[0]: (t[1] * .1, t[2] * .1, t[3]) for t in temp_bones(joints_mh(v))}
    P = v * .1
    s = (J[0][1] - J[13][1]) / (jm['pelvis'][1] - jm['l-ankle'][1])  # pelvis→ankle height match (MH m → engine m)
    ref = np.array([0, jm['pelvis'][1], jm['pelvis'][2]])
    E = lambda p: (np.asarray(p) - ref) * s + J[0]
    A = {}  # bone → (R, org, tgt, L axial or None, axis): x' = tgt + R @ S(x - org)
    for n, bi in (('pelvis', 0), ('waist', 1), ('chest', 2), ('neck', 3), ('head', 4)):
        org = jm['pelvis'] if n == 'pelvis' else TB[n][0]
        e = E(org)
        A[n] = (np.eye(3), org, np.array([0, J[bi][1], e[2]]) if n != 'pelvis' else J[0].copy(), None, None)
    for side, o in (('l', 0), ('r', 3)):
        sh, el, wr = J[5 + o], J[6 + o], J[7 + o]
        a0, a1, a2 = jm[side + '-shoulder'], jm[side + '-elbow'], jm[side + '-hand']
        Ru = rot_between(a1 - a0, el - sh)
        A[side + '_upperarm'] = (Ru, a0, sh, np.linalg.norm(el - sh) / np.linalg.norm(a1 - a0) / s, (a1 - a0) / np.linalg.norm(a1 - a0))
        Rf = rot_between(a2 - a1, wr - el)
        d = (wr - el) / np.linalg.norm(wr - el)
        t1 = Rf @ (jm[side + '-finger-1-2'] - a2)
        t1 = t1 - d * np.dot(t1, d)
        z = np.array([0, 0, 1.])
        Rt = axis_rot(d, math.atan2(np.dot(np.cross(t1, z), d), np.dot(t1, z))) @ Rf
        A[side + '_forearm'] = (Rt, a1, el, np.linalg.norm(wr - el) / np.linalg.norm(a2 - a1) / s, (a2 - a1) / np.linalg.norm(a2 - a1))
        A[side + '_hand'] = (Rt, a2, wr, None, None)
        for fi in range(1, 6):
            for ph in range(1, 4):
                A['%s_f%d%d' % (side, fi, ph)] = A[side + '_hand']
        hp, kn, an = J[11 + o], J[12 + o], J[13 + o]
        b0, b1, b2 = jm[side + '-upper-leg'], jm[side + '-knee'], jm[side + '-ankle']
        A[side + '_thigh'] = (rot_between(b1 - b0, kn - hp), b0, hp, np.linalg.norm(kn - hp) / np.linalg.norm(b1 - b0) / s, (b1 - b0) / np.linalg.norm(b1 - b0))
        A[side + '_shin'] = (rot_between(b2 - b1, an - kn), b1, kn, np.linalg.norm(an - kn) / np.linalg.norm(b2 - b1) / s, (b2 - b1) / np.linalg.norm(b2 - b1))
        A[side + '_foot'] = (np.eye(3), b2, an, None, None)
    def app(n, x):
        R, org, tgt, L, ax = A[n]
        x = np.atleast_2d(x) - org
        if L is not None:
            al = x @ ax
            x = x + np.outer(al * (L - 1), ax)
        return tgt + (x * s) @ R.T
    out = np.zeros_like(P)
    wsum = np.zeros(len(P))
    for bi, n in enumerate(names):
        m = W[:, bi] > 0
        if m.any():
            out[m] += W[m, bi, None] * app(n, P[m])
            wsum[m] += W[m, bi]
    ok = wsum > 0
    out[ok] /= wsum[ok, None]
    out[~ok] = app('head', P[~ok]) if (~ok).any() else out[~ok]  # helpers (eyes, teeth, tongue, lashes) ride the head bone
    if grip > 0:
        FLEX = {1: (.15, .45, .55), 2: (1.1, 1.35, .85), 3: (1.15, 1.45, .9), 4: (1.2, 1.5, .95), 5: (1.25, 1.55, 1.0)}
        for side, sg in (('l', 1), ('r', -1)):
            for fi in range(1, 6):
                ch = [app(side + '_hand', jm['%s-finger-%d-%d' % (side, fi, k)])[0] for k in range(1, 5)]
                for ph in range(1, 4):
                    ax = np.array([0, 0, 1.]) if fi > 1 else np.array([.5 * sg, .3, 1.])
                    Rk = axis_rot(ax, -FLEX[fi][ph - 1] * grip * sg)
                    w = W[:, [names.index('%s_f%d%d' % (side, fi, q)) for q in range(ph, 4)]].sum(1)
                    m = w > 1e-4
                    piv = ch[ph - 1].copy()
                    out[m] += w[m, None] * ((out[m] - piv) @ Rk.T + piv - out[m])
                    for q in range(ph, 4):
                        ch[q] = piv + Rk @ (ch[q] - piv)
    W18 = np.zeros((len(P), 18), np.float32)
    for bi, n in enumerate(names):
        W18[:, TB[n][2]] += W[:, bi]
    return out, W18


# ───────────────────────── mesh ops (numpy, engine frame) ─────────────────────────
def tris(F):
    F = np.asarray(F)
    return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F


def vnormals(V, F):
    T = tris(F)
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, T[:, k], n)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-12)


def edges(F):
    F = np.asarray(F)
    k = F.shape[1]
    e = np.concatenate([F[:, [i, (i + 1) % k]] for i in range(k)])
    return e


def laplace(X, F, movable=None, it=10, lam=.5, mu=-.53, pin=None):
    """Taubin λ/μ smoothing (no shrink). movable: bool per vertex"""
    e = edges(F)
    e = np.concatenate([e, e[:, ::-1]])
    n = len(X)
    deg = np.bincount(e[:, 0], minlength=n).astype(float)
    deg[deg == 0] = 1
    mv = np.ones(n, bool) if movable is None else movable
    X = X.copy()
    for i in range(it * 2):
        acc = np.zeros_like(X)
        np.add.at(acc, e[:, 0], X[e[:, 1]])
        d = acc / deg[:, None] - X
        f = lam if i % 2 == 0 else mu
        X[mv] += f * d[mv]
        if pin is not None:
            X = pin(X)
    return X


def boundary(F):
    """boundary edges (directed as in the faces) → list of ordered vertex loops"""
    e = edges(F)
    key = np.sort(e, 1)
    u, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    be = e[cnt[inv.ravel()] == 1]
    nxt = {int(a): int(b) for a, b in be}
    loops, seen = [], set()
    for a in list(nxt):
        if a in seen:
            continue
        lp, c = [], a
        while c not in seen and c in nxt:
            seen.add(c)
            lp.append(c)
            c = nxt[c]
        if len(lp) > 2:
            loops.append(lp)
    return loops


def submesh(F, fmask):
    """faces subset → (vids, faces remapped)"""
    Fs = np.asarray(F)[fmask]
    vids, inv = np.unique(Fs.ravel(), return_inverse=True)
    return vids, inv.reshape(Fs.shape)


class Part:
    """one mesh piece: V (n,3) engine m, F (m,3|4), W (n,18) weights, mat (m,) material id per face, uv optional"""
    def __init__(self, V, F, W, mat, name=''):
        self.V, self.F, self.W = np.asarray(V, float), np.asarray(F, np.int64), np.asarray(W, np.float32)
        self.mat = np.full(len(self.F), mat, np.int32) if np.isscalar(mat) else np.asarray(mat, np.int32)
        self.name = name

    def tris(self):
        if self.F.shape[1] == 3:
            return self
        T = tris(self.F)
        return Part(self.V, T, self.W, np.concatenate([self.mat, self.mat]), self.name)


def join(parts):
    V, F, W, M, o = [], [], [], [], 0
    for p in parts:
        p = p.tris()
        V.append(p.V); F.append(p.F + o); W.append(p.W); M.append(p.mat); o += len(p.V)
    return Part(np.concatenate(V), np.concatenate(F), np.concatenate(W), np.concatenate(M))


def nearest_weights(Q, P, W, k=4):
    """weights for new points Q from the k nearest body vertices P (inverse distance)"""
    out = np.zeros((len(Q), W.shape[1]), np.float32)
    for i0 in range(0, len(Q), 2048):
        q = Q[i0:i0 + 2048]
        d = ((q[:, None, :] - P[None, :, :]) ** 2).sum(-1)
        idx = np.argpartition(d, k, axis=1)[:, :k]
        dd = np.take_along_axis(d, idx, 1)
        w = 1 / (np.sqrt(dd) + 1e-4)
        w /= w.sum(1, keepdims=True)
        out[i0:i0 + 2048] = (W[idx] * w[..., None]).sum(1)
    return out


def limit4(W):
    W = W.copy()
    if W.shape[1] > 4:
        idx = np.argsort(-W, 1)[:, 4:]
        np.put_along_axis(W, idx, 0, 1)
    W[W < .01] = 0
    s = W.sum(1, keepdims=True)
    s[s == 0] = 1
    return W / s


def shell(P, N, F, fmask, off, W, smooth=8, min_off=.002, hem=.0025, mat=1, name='shell', mu=0.0, lam=.5, proxy=12):
    """cloth shell over the body faces fmask: offset along normals by off (scalar or fn(X, W) per vertex), then pure
    Laplacian 'tension' smoothing against a Taubin-smoothed collision proxy of the skin (nipples, abs, toes melt away;
    valleys get bridged), kept min_off above the proxy; boundary loops slide only along the normal and get an inward hem."""
    vids, Fs = submesh(F, fmask)
    base = P[vids]
    if proxy:
        lp0 = boundary(Fs)
        mv0 = np.ones(len(vids), bool)
        if lp0:
            mv0[np.unique(np.concatenate([np.array(l) for l in lp0]))] = False  # openings stay where the mask put them
        base = laplace(base, Fs, it=proxy, lam=.5, mu=-.53, movable=mv0)
    nb = vnormals(base, Fs)
    o = off(P[vids], W[vids]) if callable(off) else np.full(len(vids), off)
    mo = min_off(P[vids], W[vids]) if callable(min_off) else np.full(len(vids), min_off)
    X = base + nb * np.maximum(o, mo)[:, None]
    lps = boundary(Fs)
    bl = np.unique(np.concatenate([np.array(l) for l in lps])) if lps else np.zeros(0, int)
    def pin(Y):
        d = ((Y - base) * nb).sum(1)
        d = np.maximum(d, mo)
        lo = ((Y - base) * nb).sum(1) < mo
        Y[lo] += nb[lo] * (mo - ((Y - base) * nb).sum(1))[lo][:, None]
        if len(bl):
            Y[bl] = base[bl] + nb[bl] * d[bl][:, None]
        return Y
    if smooth:
        X = laplace(X, Fs, it=smooth, pin=pin, lam=lam, mu=mu)
    for lp in boundary(Fs):  # level openings (cuffs, hems): the loop's ragged triangle edge becomes one clean cut
        lp = np.array(lp)
        neck = X[lp, 1].mean() > 1.35  # the neck opening is level in y + .25 z (lower in front), not in y
        kk = (lambda Q: Q[:, 1] + .25 * Q[:, 2]) if neck else (lambda Q: Q[:, 1])
        if np.ptp(kk(X[lp])) < .07 and len(lp) > 6:
            yl = np.median(kk(X[lp]))
            X[lp, 1] += yl - kk(X[lp])
            ring = np.unique(Fs[np.isin(Fs, lp).any(1)].ravel())
            ring = ring[~np.isin(ring, lp)]
            up = -1 if neck else (1 if kk(X[ring]).mean() > yl else -1)  # a neck opening's garment always hangs below it
            X[ring, 1] += np.maximum(up * (yl - kk(X[ring])) + .006, 0) * up  # first row stays clear of the cut (no folded slivers)
    parts = [Part(X, Fs, W[vids], mat, name)]
    if hem:
        Xn = vnormals(X, Fs)
        for lp in boundary(Fs):
            lp = np.array(lp)
            inner = X[lp] - Xn[lp] * hem
            n0 = len(X)
            q = []
            m = len(lp)
            for i in range(m):
                a, b = i, (i + 1) % m
                q.append([lp[b], lp[a], n0 + a, n0 + b])
            Vh = np.concatenate([X, inner])
            parts.append(Part(Vh, np.array(q), np.concatenate([W[vids], W[vids][lp]]), mat, name + '_hem'))
    return parts, vids, X


def compact(p):
    used = np.unique(p.F.ravel())
    remap = np.full(len(p.V), -1)
    remap[used] = np.arange(len(used))
    return Part(p.V[used], remap[p.F], p.W[used], p.mat, p.name)


# ───────────────────────── bodies ─────────────────────────
MALE = dict(gender=1.0, age=30, muscle=.62, weight=.5, height=.5)  # one base per sex so every head fits every body
FEMALE = dict(gender=0.0, age=28, muscle=.5, weight=.48, height=.5, breast=.45)
NECK_CUT = 1.448  # head/body seam: neck_k(p) > NECK_CUT is head (base of the neck, under every collar)


def neck_k(Q):
    """seam level: y + .25 z (the neck base is lower in front: jugular notch, higher at the back: C7), rising fast beside the neck (|x| > 5.5 cm) so the shoulders stay body"""
    return Q[..., 1] + .25 * Q[..., 2] - 1.2 * np.maximum(np.abs(Q[..., 0]) - .055, 0)
_BODY = {}


def base_body(female=False):
    k = 'f' if female else 'm'
    if k in _BODY:
        return _BODY[k]
    prm = dict(FEMALE if female else MALE)
    v = human(**prm)
    P, W18 = repose(v)
    B = base()
    F = B['f'][B['g'] == 'body']
    used = np.isin(np.arange(len(P)), F.ravel())
    ax = np.abs(P[:, 0])
    yt = 1.5 - .3 * (ax - .07) - .4 * np.maximum(np.abs(P[:, 2] + .01) - .05, 0)  # trapezius line: neck base → acromion
    over = used & (ax > .07) & (P[:, 1] < 1.565) & (P[:, 1] > 1.38) & (P[:, 1] > yt) & (np.abs(P[:, 2]) < .12)
    if over.any():  # the arm repose leaves the shoulder tops up in the air (hump under every garment) → onto the trapezius line
        P = P.copy()
        P[over, 1] = yt[over] + (P[over, 1] - yt[over]) * .12
    N = vnormals(P, F)
    W18 = limit4(smooth_weights(W18, F, 2, .4))
    _BODY[k] = dict(P=P, F=F, N=N, W=W18, v=v)
    return _BODY[k]


def face_info(P, F, W):
    c = P[F].mean(1)
    dom = W[F].sum(1).argmax(1)
    return c, dom


ARM = {5, 6, 7, 8, 9, 10}
LEG = {11, 12, 13, 14, 15, 16}
HAND = {7, 10}


# ───────────────────────── Blender side ─────────────────────────
def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = dict(out=None, turntable=None, res=None, nobake=False, fast=False, only=None)
    i = 0
    while i < len(a):
        if a[i] == '--turntable': o['turntable'] = a[i + 1]; i += 2
        elif a[i] == '--res': o['res'] = int(a[i + 1]); i += 2
        elif a[i] == '--only': o['only'] = a[i + 1]; i += 2
        elif a[i] == '--nobake': o['nobake'] = True; i += 1
        elif a[i] == '--fast': o['fast'] = True; i += 1
        elif o['out'] is None: o['out'] = a[i]; i += 1
        else: i += 1
    return o


def b(V):
    V = np.asarray(V, float)
    return np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)


def make_obj(name, part, mats=None, coll=None, smooth=True):
    import bpy
    p = part.tris()
    me = bpy.data.meshes.new(name)
    me.from_pydata(b(p.V).tolist(), [], p.F.tolist())
    me.update()
    if smooth:
        me.shade_smooth() if hasattr(me, 'shade_smooth') else [setattr(pl, 'use_smooth', True) for pl in me.polygons]
    ob = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(ob)
    if mats is not None:
        for m in mats:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', p.mat.astype(np.int32))
    if p.W is not None and p.W.shape[1] == 18:
        W = limit4(p.W)
        for bi, bn in enumerate(BONES):
            nz = np.nonzero(W[:, bi])[0]
            if bi == 17:
                continue
            vg = ob.vertex_groups.new(name=bn)
            for v in nz:
                vg.add([int(v)], float(W[v, bi]), 'REPLACE')
    return ob


def rig(name='rig'):
    import bpy
    ad = bpy.data.armatures.new(name)
    ar = bpy.data.objects.new(name, ad)
    bpy.context.scene.collection.objects.link(ar)
    bpy.context.view_layer.objects.active = ar
    bpy.ops.object.mode_set(mode='EDIT')
    E = {}
    for i, bn in enumerate(BONES):
        eb = ad.edit_bones.new(bn)
        h = b(J[i:i + 1])[0]
        eb.head = tuple(h)
        eb.tail = tuple(h + np.array([0, 0, .05]))
        eb.roll = 0
        if PARENT[i] >= 0:
            eb.parent = E[PARENT[i]]
        eb.use_deform = i != 17
        E[i] = eb
    bpy.ops.object.mode_set(mode='OBJECT')
    return ar


def bind(ob, ar):
    ob.parent = ar
    m = ob.modifiers.new('arm', 'ARMATURE')
    m.object = ar


def root_empty(name):
    import bpy
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    return e


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def decimate(ob, target, keep=True):
    """collapse decimation to ~target triangles (keeps UVs, vertex groups, material borders); keep: protect the hands"""
    import bpy
    n = tri_count(ob)
    if n <= target:
        return ob
    m = ob.modifiers.new('dec', 'DECIMATE')
    m.ratio = target / n
    m.use_collapse_triangulate = True
    m.use_symmetry = True
    m.symmetry_axis = 'X'
    hv = [ob.vertex_groups.get(g) for g in ('b07_l_wrist', 'b10_r_wrist')]
    if keep and all(hv) and 'keep' not in ob.vertex_groups:  # hands / fingers keep their detail (gloves, grip)
        kg = ob.vertex_groups.new(name='keep')
        for v in ob.data.vertices:
            w = sum(g.weight for g in v.groups if g.group in (hv[0].index, hv[1].index))
            if w > .3:
                kg.add([v.index], 1.0, 'REPLACE')
    if 'keep' in ob.vertex_groups:
        m.vertex_group = 'keep'; m.invert_vertex_group = True; m.vertex_group_factor = 8.0
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.scene.objects:
        o.select_set(o == ob)
    bpy.ops.object.modifier_apply(modifier='dec')
    if 'keep' in ob.vertex_groups:
        ob.vertex_groups.remove(ob.vertex_groups['keep'])
    return ob


def dup(ob, name):
    import bpy
    o2 = ob.copy()
    o2.data = ob.data.copy()
    o2.name = name
    o2.data.name = name
    bpy.context.scene.collection.objects.link(o2)
    return o2


def smart_uv(objs, margin=.004, angle=60):
    import bpy
    for o in bpy.context.scene.objects:
        o.select_set(o in objs)
    for o in objs:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    try:
        bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE')
    except Exception:
        bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


def lib3():
    sys.path.insert(0, os.path.join(HERE, '..', 'lib'))
    import skw3
    return skw3


def export(root, out_glb, objs):
    import bpy
    for o in bpy.context.scene.objects:
        o.select_set(o in objs or o == root)
    bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                              export_skins=True, export_morph=True, export_morph_normal=False, export_morph_tangent=False,
                              export_animations=False, export_texcoords=True, export_normals=True, export_tangents=False,
                              export_materials='EXPORT', export_image_format='AUTO', export_def_bones=False, export_extras=True,
                              export_rest_position_armature=True, export_all_influences=False, export_lights=False, export_cameras=False, export_colors=False)
    log('exported', out_glb, os.path.getsize(out_glb))


# ───────────────────────── materials (procedural → baked) ─────────────────────────
def recipe(nb, R):
    """procedural layered PBR for one material id → dict(col, rough, metal, height, hs). Coordinates are the ENGINE frame
    (x left, y up, z forward) taken from Blender object coords; every bind-pose limb hangs vertically, so limb seams and
    bend wrinkles are written in (x, y, z) directly."""
    co = nb.new('ShaderNodeTexCoord').outputs['Object']
    sx = nb.new('ShaderNodeSeparateXYZ')
    nb.L.new(co, sx.inputs[0])
    ex, ey, ez = sx.outputs[0], sx.outputs[2], nb.mul(sx.outputs[1], -1.0)
    vec = lambda x, y, z: nb.comb(x, y, z)
    k = R.get('kind', 'cloth')
    base = R['col']
    n_big = nb.noise(co, 3.5, 3, .5)
    n_mid = nb.noise(co, 18, 4, .55)
    n_fine = nb.noise(co, 160, 3, .6)
    gn = nb.geo('Normal')
    gsx = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(gn, gsx.inputs[0])
    up = gsx.outputs[2]  # world z = engine y (bind pose, identity object)
    h = nb.mul(n_fine, .0)
    col = nb.rgb(base)
    rough = R.get('rough', .8)
    metal = R.get('metal', 0.0)
    alpha = None
    if k in ('cloth', 'quilt', 'wool', 'denim', 'knit'):
        # drape: long vertical folds + random crumple
        st = nb.new('ShaderNodeMapping'); nb.L.new(co, st.inputs['Vector']); st.inputs['Scale'].default_value = (28, 28, 5)
        drape = nb.noise(st.outputs[0], 1.0, 3, .5)
        h = nb.add(nb.mul(drape, .55 * R.get('fold', 1)), nb.mul(n_mid, .25 * R.get('fold', 1)))
        for (jy, w, xlo, amp, per) in R.get('bends', []):
            amp, per = amp * .6, per * 1.5  # softer, wider bend folds (narrow ones read as stripes in the 1k atlas)
            band = nb.math('SINE', nb.add(nb.add(nb.mul(ey, 2 * math.pi / per), nb.mul(n_mid, 7.0)), nb.add(nb.mul(n_big, 9.0), nb.mul(ex, 40.0))))
            band = nb.mul(band, nb.add(.25, nb.mul(nb.smooth(nb.noise(co, 9.0, 2, .5), .38, .66), .75)))  # folds break up, not stripes
            env = nb.math('EXPONENT', nb.mul(nb.math('POWER', nb.div(nb.sub(ey, jy), w) if hasattr(nb, 'div') else nb.mul(nb.sub(ey, jy), 1.0 / w), 2.0), -1.0))
            m = nb.smooth(nb.math('ABSOLUTE', ex), xlo, xlo + .01) if xlo > 0 else 1.0
            h = nb.add(h, nb.mul(nb.mul(band, env), nb.mul(m, amp)))
        # seams: grooves + double stitch rows
        sm = 0.0
        for sd in R.get('seams', []):
            d = seam_dist(nb, sd, ex, ey, ez)
            g = nb.smooth(d, .0035, .0005)
            stl = nb.mul(nb.smooth(nb.math('ABSOLUTE', nb.sub(d, .0045)), .0011, .0003), nb.smooth(nb.math('FRACT', nb.mul(nb.add(nb.add(ex, ey), ez), 260.0)), .3, .45))
            h = nb.sub(h, nb.mul(g, .9))
            h = nb.add(h, nb.mul(stl, .25))
            sm = nb.mx(sm, nb.mx(g, stl)) if sm != 0.0 else nb.mx(g, stl)
        if k == 'quilt':
            q = nb.math('ABSOLUTE', nb.sub(nb.math('FRACT', nb.mul(ey, 1 / .065)), .5))
            h = nb.add(h, nb.mul(nb.smooth(q, .02, .18), 1.6))
        # colour layers: big fade · repaint/sun bleach on top faces · cavity darkening of seams · dirt low + knees/elbows · dust on up faces
        col = nb.mixc(nb.mul(n_big, R.get('var', .25)), col, nb.rgb([c * 1.35 for c in base]))
        col = nb.mixc(nb.mul(nb.smooth(up, .3, .9), .25), col, nb.rgb([min(1, c * 1.3 + .015) for c in base]))
        if R.get('camo'):
            col = camo(nb, co, col, R['camo'])
        if sm != 0.0:
            col = nb.mixc(nb.mul(sm, .35), col, nb.rgb([c * .55 for c in base]))
        dirt = nb.mul(nb.smooth(ey, .45, .08), R.get('dirt', .4))
        for (cy, cr) in R.get('dirt_spots', []):
            dirt = nb.mx(dirt, nb.mul(nb.math('EXPONENT', nb.mul(nb.math('POWER', nb.mul(nb.sub(ey, cy), 1 / cr), 2.0), -1.0)), nb.mul(nb.smooth(ez, -.01, .06), R.get('dirt', .4) * 1.3)))
        dirt = nb.mul(dirt, nb.smooth(n_mid, .3, .7))
        col = nb.mixc(nb.mul(dirt, .8), col, nb.rgb(R.get('dirt_col', (.16, .13, .1))))
        dust = nb.mul(nb.smooth(up, .55, .95), nb.mul(nb.smooth(n_fine, .4, .7), R.get('dust', .15)))
        col = nb.mixc(dust, col, nb.rgb((.32, .29, .25)))
        rough = nb.add(nb.add(R.get('rough', .82), nb.mul(nb.sub(n_mid, .5), .12)), nb.mul(dirt, .1))
    elif k == 'leather':
        cr = nb.voronoi(co, 700, 'F1', 1.0)
        h = nb.add(nb.mul(cr, .05), nb.mul(n_mid, .12))
        for (jy, w, amp) in R.get('creases', []):
            band = nb.math('SINE', nb.add(nb.mul(ey, 2 * math.pi / .009), nb.mul(n_mid, 6.0)))
            env = nb.math('EXPONENT', nb.mul(nb.math('POWER', nb.mul(nb.sub(ey, jy), 1 / w), 2.0), -1.0))
            h = nb.add(h, nb.mul(nb.mul(band, env), amp))
        scuff = nb.mul(nb.smooth(n_mid, .55, .75), R.get('wear', .4))
        col = nb.mixc(scuff, col, nb.rgb([min(1, c * 2.2 + .03) for c in base]))
        mud = nb.mul(nb.smooth(ey, .07, .02), nb.mul(nb.smooth(n_mid, .35, .6), R.get('mud', .6)))
        col = nb.mixc(mud, col, nb.rgb((.12, .1, .075)))
        dust = nb.mul(nb.smooth(up, .4, .9), nb.mul(nb.smooth(n_fine, .35, .7), R.get('dust', .4)))
        col = nb.mixc(dust, col, nb.rgb((.3, .27, .23)))
        rough = nb.add(nb.add(R.get('rough', .45), nb.mul(scuff, .2)), nb.add(nb.mul(mud, .4), nb.mul(dust, .3)))
        if R.get('laces'):
            lc = laces(nb, ex, ey, ez, R['laces'])
            h = nb.add(h, nb.mul(lc, 2.0))
            col = nb.mixc(nb.smooth(lc, .2, .5), col, nb.rgb(R.get('lace_col', (.03, .03, .03))))
            rough = nb.mixf(nb.smooth(lc, .2, .5), rough, .85)
        if R.get('sole'):
            sole = nb.smooth(ey, R['sole'] + .004, R['sole'])
            tread = nb.mul(nb.math('SINE', nb.mul(nb.add(ez, nb.mul(ex, .3)), 2 * math.pi / .012)), sole)
            h = nb.add(h, nb.mul(tread, 1.5))
            col = nb.mixc(sole, col, nb.rgb((.03, .03, .028)))
            rough = nb.mixf(sole, rough, .9)
    elif k == 'skin':
        h = nb.add(nb.mul(nb.voronoi(co, 1400, 'F1', 1.0), .3), nb.mul(n_fine, .3))
        col = nb.mixc(nb.mul(n_mid, .3), col, nb.rgb([c * 1.1 for c in base]))
        col = nb.mixc(nb.mul(nb.smooth(n_big, .4, .7), .25), col, nb.rgb((base[0] * 1.12, base[1] * .9, base[2] * .88)))
        rough = nb.add(R.get('rough', .55), nb.mul(nb.sub(n_mid, .5), .15))
    elif k == 'face':
        h, col, rough = face_layers(nb, R, co, ex, ey, ez, n_big, n_mid, n_fine)
    elif k == 'eye':
        h, col, rough = eye_layers(nb, R, ex, ey, ez, n_fine)
    elif k == 'teeth':
        gum = nb.smooth(nb.math('ABSOLUTE', nb.sub(ey, R['my'])), .004, .009)
        col = nb.mixc(gum, nb.rgb((.62, .58, .5)), nb.rgb((.45, .18, .17)))
        col = nb.mixc(nb.mul(n_mid, .3), col, nb.rgb((.5, .45, .35)))
        rough = nb.add(.28, nb.mul(gum, .2))
        h = nb.mul(nb.math('ABSOLUTE', nb.math('SINE', nb.mul(ex, 2 * math.pi / .0085))), .4)
    elif k == 'tongue':
        col = nb.mixc(nb.mul(n_fine, .4), nb.rgb((.42, .14, .13)), nb.rgb((.55, .25, .22)))
        rough = .38
        h = nb.mul(n_fine, .6)
    elif k == 'hair':
        h, col, rough, alpha = hair_layers(nb, R, co, ex, ey, ez, n_mid, n_fine)
    elif k == 'lash':
        st = nb.noise(nb.comb(nb.mul(ex, 2600.0), nb.mul(ey, 90.0), nb.mul(ez, 90.0)), 1.0, 2, .5)
        alpha = nb.smooth(st, .47, .6)
        col = nb.rgb(R.get('hair', (.02, .017, .015)))
        rough = .5
        h = nb.mul(st, .3)
    elif k == 'brow':
        uvo = nb.new('ShaderNodeTexCoord').outputs['UV']
        us = nb.new('ShaderNodeSeparateXYZ'); nb.L.new(uvo, us.inputs[0])
        cu, cv = R['cell']
        u = nb.mul(nb.sub(us.outputs[0], cu), 1 / .14)
        v = nb.mul(nb.sub(us.outputs[1], cv), 1 / .14)
        # hairs slant up-outward at the head, flatten along the tail
        sl = nb.add(nb.mul(u, 1.0), nb.mul(v, nb.mixf(u, .9, .25)))
        st = nb.noise(nb.comb(nb.mul(sl, 70.0), nb.mul(v, 3.0), 0.0), 1.0, 2, .5)
        dens = nb.mul(nb.mul(nb.smooth(nb.math('ABSOLUTE', nb.sub(v, .5)), .5, .18), nb.smooth(u, .0, .12)), nb.smooth(u, 1.0, .8))
        dens = nb.mul(dens, .8 * R.get('brow_dens', 1.0))
        alpha = nb.smooth(nb.sub(st, nb.mul(nb.sub(1.0, dens), .5)), .3, .42)
        col = nb.mixc(nb.mul(st, .4), nb.rgb(R.get('hair', (.02, .017, .015))), nb.rgb([c * 1.8 for c in R.get('hair', (.02, .017, .015))]))
        rough = .5
        h = nb.mul(st, .4)
    elif k == 'knit':
        az = nb.math('ARCTAN2', ex, ez)
        rib = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(az, 2 * math.pi / .045)))
        loops = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(nb.add(ey, nb.mul(rib, .0008)), 2 * math.pi / .0032)))
        h = nb.add(nb.mul(nb.smooth(rib, .15, .6), .8), nb.mul(loops, .3))
        fuzz = nb.noise(co, 900, 2, .5)
        col = nb.mixc(nb.mul(nb.add(nb.mul(nb.sub(1.0, nb.smooth(rib, .1, .5)), .5), nb.mul(fuzz, .3)), 1.0), nb.rgb(base), nb.rgb([c * .55 for c in base]))
        col = nb.mixc(nb.mul(nb.smooth(n_mid, .55, .8), .3), col, nb.rgb([c * 1.6 + .01 for c in base]))
        rough = .9
    elif k == 'web':
        rib = nb.math('ABSOLUTE', nb.math('SINE', nb.mul(nb.add(ey, nb.mul(n_fine, .002)), 2 * math.pi / .0025)))
        h = nb.mul(rib, .6)
        col = nb.mixc(nb.mul(n_mid, .3), col, nb.rgb([c * 1.4 for c in base]))
        rough = nb.add(R.get('rough', .7), nb.mul(n_mid, .1))
    elif k == 'metal':
        h = nb.mul(n_fine, .2)
        rough = nb.add(R.get('rough', .35), nb.mul(n_mid, .25))
    elif k == 'rubber':
        h = nb.mul(n_mid, .4)
        rough = R.get('rough', .8)
    # pockets: raised panel + flap + stitched outline in the normal map (geometry volume comes from bulge())
    for pk in R.get('pockets', []):
        hs0, hs1 = pk['hs']; fh = pk.get('flap', .02); cc = pk['c']
        dc = dict(shape='rect', c=cc, hs=(hs0, hs1), axis=pk.get('axis', 'z'), zs=pk.get('zs', 1), zmin=pk.get('zmin', .0))
        m = decal(nb, dc, ex, ey, ez)
        inner = decal(nb, dict(dc, hs=(hs0 - .004, hs1 - .004)), ex, ey, ez)
        fl = decal(nb, dict(dc, c=(cc[0], cc[1] + hs1 - fh / 2 + .004, cc[2]), hs=(hs0 + .004, fh / 2)), ex, ey, ez) if fh else 0.0
        h = nb.add(h, nb.mul(m, .7))
        h = nb.sub(h, nb.mul(nb.sub(m, inner), .45))
        col = nb.mixc(nb.mul(nb.sub(m, inner), .35), col, nb.rgb([q * .55 for q in base]))
        if fh:
            h = nb.add(h, nb.mul(fl, .8))
            col = nb.mixc(nb.mul(fl, .12), col, nb.rgb([q * 1.15 for q in base]))
    # decals (patches, tabs, insignia): list of masks → colour
    for dc in R.get('decals', []):
        m = decal(nb, dc, ex, ey, ez)
        col = nb.mixc(m, col, nb.rgb(dc['col']))
        if 'rough' in dc:
            rough = nb.mixf(m, rough, dc['rough'])
        if 'metal' in dc:
            metal = nb.mixf(m, metal, dc['metal'])
        if dc.get('raise'):
            h = nb.add(h, nb.mul(m, dc['raise']))
    return dict(col=col, rough=rough, metal=metal, height=h, hs=R.get('hs', .35), alpha=alpha)


def seam_dist(nb, sd, ex, ey, ez):
    """distance (m) from a seam: ('y', y0) horizontal ring at height y0 · ('ang', cx, cz, deg, ylo, yhi) vertical seam
    along a limb/torso around centre (cx, cz) at angle deg (0 = +z front, 90 = +x) · ('x', x0, zsign) vertical line"""
    t = sd[0]
    if t == 'y':
        d = nb.math('ABSOLUTE', nb.sub(ey, sd[1]))
        if len(sd) > 2:
            d = nb.add(d, nb.mul(nb.smooth(nb.math('ABSOLUTE', ex), sd[2], sd[2] + .005), 1.0)) if sd[2] > 0 else d
        return d
    if t == 'ang':
        _, cx, cz, deg, ylo, yhi = sd
        a = math.radians(deg)
        dx, dz = nb.sub(ex, cx), nb.sub(ez, cz)
        # signed distance to the half-plane through the axis at angle a (projected): |(-cos a) dx + (sin a) dz| on the side facing a
        d = nb.math('ABSOLUTE', nb.add(nb.mul(dx, math.cos(a)), nb.mul(dz, -math.sin(a))))
        facing = nb.smooth(nb.add(nb.mul(dx, math.sin(a)), nb.mul(dz, math.cos(a))), -.005, .01)
        inside = nb.mul(nb.smooth(ey, ylo - .005, ylo), nb.smooth(ey, yhi + .005, yhi))
        return nb.add(d, nb.mul(nb.sub(1.0, nb.mul(facing, inside)), 1.0))
    return nb.add(nb.mul(ex, 0.0), 1.0)


def decal(nb, dc, ex, ey, ez):
    """rectangle / circle / strip masks on the body (engine coords). dc: {shape, c (x,y,z-side), hs (hx, hy), side: +1/-1 for x}"""
    s = dc.get('shape', 'rect')
    c = dc.get('c', (0, 0, 0))
    ax = dc.get('axis', 'z')  # projection axis: 'z' front/back (uses x,y), 'x' side (uses z,y)
    u = nb.sub(ez, c[2]) if ax == 'x' else nb.sub(ex, c[0])
    v = nb.sub(ey, c[1])
    if s == 'rect':
        m = nb.mul(nb.smooth(nb.math('ABSOLUTE', u), dc['hs'][0] + .0008, dc['hs'][0]), nb.smooth(nb.math('ABSOLUTE', v), dc['hs'][1] + .0008, dc['hs'][1]))
    elif s == 'circle':
        r = nb.math('SQRT', nb.add(nb.mul(u, u), nb.mul(v, v)))
        m = nb.smooth(r, dc['hs'][0] + .0008, dc['hs'][0])
    elif s == 'plane':  # strap / band: |a·x + b·y + c·z − d| < w (no side gating)
        a_, b_, c_, d_ = dc['pl']
        q = nb.math('ABSOLUTE', nb.sub(nb.add(nb.add(nb.mul(ex, a_), nb.mul(ey, b_)), nb.mul(ez, c_)), d_))
        m = nb.smooth(q, dc['hs'][0] + .0008, dc['hs'][0])
        if 'xgate' in dc:  # only beyond |x| > xgate on that side (an arm)
            g = dc['xgate']
            m = nb.mul(m, nb.smooth(nb.mul(ex, 1.0 if g > 0 else -1.0), abs(g) - .005, abs(g)))
        return m
    else:
        m = nb.mul(nb.smooth(nb.math('ABSOLUTE', v), dc['hs'][1] + .0008, dc['hs'][1]), 1.0)
    # side gating
    if ax == 'x':
        m = nb.mul(m, nb.smooth(nb.mul(ex, float(np.sign(c[0]) or 1)), abs(c[0]) - .02, abs(c[0])))
    else:
        m = nb.mul(m, nb.smooth(nb.mul(ez, float(dc.get('zs', 1))), dc.get('zmin', .0), dc.get('zmin', .0) + .01))
    return m


def laces(nb, ex, ey, ez, L):
    """criss-cross laces on a boot front: L = (cx, ylo, yhi)"""
    cx, ylo, yhi = L
    u = nb.sub(nb.math('ABSOLUTE', ex), cx)
    inside = nb.mul(nb.mul(nb.smooth(ey, ylo, ylo + .005), nb.smooth(ey, yhi, yhi - .005)), nb.smooth(ez, .0, .02))
    a = nb.math('FRACT', nb.mul(nb.add(ey, nb.mul(u, 1.0)), 1 / .016))
    bb = nb.math('FRACT', nb.mul(nb.sub(ey, nb.mul(u, 1.0)), 1 / .016))
    xm = nb.smooth(nb.math('ABSOLUTE', u), .016, .012)
    l1 = nb.smooth(nb.math('ABSOLUTE', nb.sub(a, .5)), .16, .08)
    l2 = nb.smooth(nb.math('ABSOLUTE', nb.sub(bb, .5)), .16, .08)
    return nb.mul(nb.mul(nb.mx(l1, l2), xm), inside)


def camo(nb, co, col, C):
    """pixel camo: C = list of (rgb, threshold) layered on snapped noise"""
    sn = nb.new('ShaderNodeVectorMath', operation='SNAP')
    nb.L.new(co, sn.inputs[0])
    sn.inputs[1].default_value = (C.get('px', .012),) * 3
    for i, (rgb, th, sc) in enumerate(C['layers']):
        n = nb.noise(sn.outputs[0], sc, 2, .5)
        n2 = nb.noise(nb.add(sn.outputs[0], (i * 7.3, i * 3.1, 0)) if False else sn.outputs[0], sc * 2.7, 2, .5)
        m = nb.smooth(nb.add(nb.mul(n, .7), nb.mul(n2, .3)), th, th + .01)
        col = nb.mixc(m, col, nb.rgb(rgb))
    return col


def bake_set(objs, recipes, res, name, passes=('ao', 'base', 'orm', 'normal'), ao=None, spp=4, ao_spp=16, alpha=False):
    """bake the procedural recipes of every material slot of objs (slot material name → recipe) into images
    <name>_base (sRGB, RGBA when alpha) · <name>_orm (R AO, G roughness, B metal) · <name>_normal (tangent, procedural bump).
    Mesh objects not in objs are hidden from the bake. ao: reuse an AO image (same UVs) instead of baking one."""
    import bpy, time
    K3 = lib3()
    sc = bpy.context.scene
    K3._cycles(sc)
    t0 = time.time()
    hidden = []
    for o in sc.objects:
        if o.type == 'MESH' and o not in objs and not o.hide_render:
            o.hide_render = True; hidden.append(o)
    mats = []
    for o in objs:
        for s_ in o.material_slots:
            if s_.material and s_.material not in mats:
                mats.append(s_.material)
    def img(n, cs, a=False):
        im = bpy.data.images.new(name + '_' + n, res, res, alpha=a, float_buffer=False)
        im.colorspace_settings.name = cs
        return im
    def target(im):
        for m in mats:
            nt = m.node_tree
            tn = nt.nodes.get('__bake__') or nt.nodes.new('ShaderNodeTexImage')
            tn.name = '__bake__'
            tn.image = im
            for n in nt.nodes:
                n.select = False
            tn.select = True
            nt.nodes.active = tn
    def run(kind, samples, **kw):
        sc.cycles.samples = samples
        for o in sc.objects:
            o.select_set(o in objs)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.bake(type=kind, margin=max(4, res // 128), margin_type='EXTEND', use_clear=True, **kw)
    socks = {}
    for m in mats:
        m.use_nodes = True
        nt = m.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        nb = K3.NB(m)
        s_ = recipe(nb, recipes[m.name])
        em = nb.new('ShaderNodeEmission')
        bs = nb.new('ShaderNodeBsdfPrincipled')
        nb.put(bs.inputs['Base Color'], s_['col']); nb.put(bs.inputs['Roughness'], s_['rough']); nb.put(bs.inputs['Metallic'], s_['metal'])
        nb.put(bs.inputs['Normal'], nb.bump(s_['height'], s_['hs'], recipes[m.name].get('bd', .0025)))
        out = nb.new('ShaderNodeOutputMaterial')
        socks[m.name] = (nb, s_, em, bs, out)
    imgs = {}
    if 'ao' in passes:
        ao = img('ao', 'Non-Color')
        target(ao)
        t = time.time(); run('AO', ao_spp); log('bake ao', name, res, round(time.time() - t, 1), 's')
        K3.denoise(ao, 2)
    imgs['ao'] = ao
    todo = [p_ for p_ in ('base', 'orm', 'normal') if p_ in passes] + (['alpha'] if alpha else [])
    for pas in todo:
        im = imgs[pas] = img(pas, 'sRGB' if pas == 'base' else 'Non-Color', a=(pas == 'base' and alpha))
        for mn, (nb, s_, em, bs, out) in socks.items():
            for l in list(out.inputs['Surface'].links):
                nb.L.remove(l)
            if pas == 'base':
                nb.put(em.inputs['Color'], s_['col']); nb.L.new(em.outputs[0], out.inputs['Surface'])
            elif pas == 'orm':
                nb.put(em.inputs['Color'], nb.comb(0.0, s_['rough'], s_['metal'])); nb.L.new(em.outputs[0], out.inputs['Surface'])
            elif pas == 'alpha':
                a_ = s_['alpha'] if s_.get('alpha') is not None else 1.0
                nb.put(em.inputs['Color'], nb.comb(a_, a_, a_)); nb.L.new(em.outputs[0], out.inputs['Surface'])
            else:
                nb.L.new(bs.outputs[0], out.inputs['Surface'])
        target(im)
        t = time.time()
        run('NORMAL', spp, normal_space='TANGENT') if pas == 'normal' else run('EMIT', spp)
        log('bake', name, pas, round(time.time() - t, 1), 's')
    n4 = res * res * 4
    A = None
    if ao is not None:
        A = np.empty(ao.size[0] * ao.size[1] * 4, np.float32); ao.pixels.foreach_get(A); A = A.reshape(-1, 4)
        if len(A) != res * res:
            A = None
    if 'orm' in imgs and A is not None:
        O = np.empty(n4, np.float32); imgs['orm'].pixels.foreach_get(O); O = O.reshape(-1, 4)
        O[:, 0] = np.clip(A[:, 0] * .85 + .15, 0, 1)
        imgs['orm'].pixels.foreach_set(O.ravel()); imgs['orm'].update()
        K3.denoise(imgs['orm'], max(1, res // 1024))
    if 'base' in imgs:
        Bc = np.empty(n4, np.float32); imgs['base'].pixels.foreach_get(Bc); Bc = Bc.reshape(-1, 4)
        if A is not None:
            Bc[:, :3] *= (A[:, :1] * .35 + .65)
        if 'alpha' in imgs:
            Al = np.empty(n4, np.float32); imgs['alpha'].pixels.foreach_get(Al)
            Bc[:, 3] = Al.reshape(-1, 4)[:, 0]
            bpy.data.images.remove(imgs.pop('alpha'))
        imgs['base'].pixels.foreach_set(Bc.ravel()); imgs['base'].update()
    for o in hidden:
        o.hide_render = False
    log('bake set', name, round(time.time() - t0, 1), 's')
    return imgs


ALPHA_CLS = ('hair', 'lash', 'brow')


def final_material(mn, imgs):
    """glTF material reading the atlas images (base[, alpha], orm, normal); alpha-tested (MASK .5, double sided) for hair / lash / brow"""
    import bpy
    K3 = lib3()
    gm = bpy.data.materials.new(mn); gm.use_nodes = True
    gm['cls'] = mn  # glTF extras: keeps materials of different classes apart through gltf-transform dedup
    cut = any(c in mn.lower() for c in ALPHA_CLS)
    gm.use_backface_culling = not cut
    nb = K3.NB(gm); nt = gm.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    bs = nb.new('ShaderNodeBsdfPrincipled'); out = nb.new('ShaderNodeOutputMaterial'); nb.L.new(bs.outputs[0], out.inputs['Surface'])
    tb = nb.new('ShaderNodeTexImage'); tb.image = imgs['base']; nb.L.new(tb.outputs['Color'], bs.inputs['Base Color'])
    if cut:
        nb.L.new(tb.outputs['Alpha'], bs.inputs['Alpha'])
        gm.blend_method = 'CLIP'; gm.alpha_threshold = .5
        if hasattr(gm, 'shadow_method'):
            gm.shadow_method = 'CLIP'
    if 'orm' in imgs:
        to = nb.new('ShaderNodeTexImage'); to.image = imgs['orm']
        sp = nb.new('ShaderNodeSeparateColor'); nb.L.new(to.outputs['Color'], sp.inputs[0])
        nb.L.new(sp.outputs['Green'], bs.inputs['Roughness']); nb.L.new(sp.outputs['Blue'], bs.inputs['Metallic'])
        gn = nb.new('ShaderNodeGroup'); gn.node_tree = K3.gltf_settings_group(); nb.L.new(sp.outputs['Red'], gn.inputs['Occlusion'])
    if 'normal' in imgs:
        tn = nb.new('ShaderNodeTexImage'); tn.image = imgs['normal']
        nm = nb.new('ShaderNodeNormalMap'); nm.uv_map = 'UVMap'; nb.L.new(tn.outputs['Color'], nm.inputs['Color']); nb.L.new(nm.outputs[0], bs.inputs['Normal'])
    return gm


def assign_finals(objs, recipes, imgs, finals=None, suffix=''):
    """replace bake slots by one material per output class (recipe 'out', default cloth_<name>) sharing imgs"""
    finals = {} if finals is None else finals
    for o in objs:
        me = o.data
        idx = np.zeros(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', idx)
        names = [recipes[s_.material.name].get('out', 'cloth_' + s_.material.name) + suffix if s_.material else 'cloth' for s_ in o.material_slots]
        uniq = sorted(set(names[i] for i in np.unique(idx))) if len(idx) else []
        me.materials.clear()
        for u in uniq:
            if u not in finals:
                finals[u] = final_material(u, imgs)
            me.materials.append(finals[u])
        if len(idx):
            lut = np.array([uniq.index(nm) if nm in uniq else 0 for nm in names], np.int32)
            me.polygons.foreach_set('material_index', lut[idx])
    return finals


def bake_atlas(objs, recipes, res, name, spp=4, ao_spp=16, ao_d=.06, alpha=None):
    """bodies: one atlas for every slot of objs, then one glTF material per shading class (P10c keys on the name: skin / eye /
    hair / brow / lash / leather / boot / glove / belt / rubber / metal / else cloth), all sharing the atlas"""
    imgs = bake_set(objs, recipes, res, name, spp=spp, ao_spp=ao_spp, alpha=bool(alpha))
    return assign_finals(objs, recipes, imgs), imgs


def flat_material(name, col=(.5, .5, .5), rough=.8):
    import bpy
    m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*col, 1); bs.inputs['Roughness'].default_value = rough
    return m


def stats_line(d):
    print('SKW3_STATS ' + json.dumps(d), flush=True)


# ───────────────────────── body builder ─────────────────────────
def gauss(x, c, w):
    return np.exp(-((x - c) / w) ** 2)


def regions(b):
    P, F, W = b['P'], b['F'], b['W']
    c, dom = face_info(P, F, W)
    R = dict(c=c, dom=dom)
    R['head'] = neck_k(c) > NECK_CUT
    R['hand'] = np.isin(dom, [7, 10]) & (c[:, 1] < .92)
    R['arm'] = np.isin(dom, list(ARM)) & ~R['hand']
    R['leg'] = ~R['head'] & ~R['arm'] & ~R['hand']
    kq = c[:, 1] + .25 * c[:, 2]
    nk_ = (kq > NECK_CUT + .02) & (kq < NECK_CUT + .045) & (np.abs(c[:, 0]) < .08)
    zc = (c[nk_][:, 2].max() + c[nk_][:, 2].min()) / 2
    R['neckhole'] = R['head'] | ((kq > NECK_CUT - .03) & (np.hypot(c[:, 0], c[:, 2] - zc) < .1))  # shirts / tunics stop here: round opening under the collar
    return R


def patch(P, N, F, fmask, W, raise_=.006, mat=1, smooth=4, name='patch'):
    """raised patch (pocket, kneepad, flap) over the faces fmask of a surface: offset + walls back to the surface"""
    vids, Fs = submesh(F, fmask)
    base = P[vids]
    nb = vnormals(base, Fs) if N is None else N[vids]
    X = base + nb * raise_
    if smooth:
        lps = boundary(Fs)
        bl = np.unique(np.concatenate([np.array(l) for l in lps])) if lps else np.zeros(0, int)
        mv = np.ones(len(vids), bool); mv[bl] = False
        X = laplace(X, Fs, movable=mv, it=smooth, lam=.5, mu=-.53)
    parts = [Part(X, Fs, W[vids], mat, name)]
    for lp in boundary(Fs):
        lp = np.array(lp)
        n0 = len(X)
        q = [[lp[(i + 1) % len(lp)], lp[i], n0 + i, n0 + (i + 1) % len(lp)] for i in range(len(lp))]
        inner = base[lp] - nb[lp] * .002
        parts.append(Part(np.concatenate([X, inner]), np.array(q), np.concatenate([W[vids], W[vids][lp]]), mat, name + '_wall'))
    return parts


def surface_rect(Vs, Fs, center, axis, hu, hv, side=None):
    """faces of a surface whose centroid falls in a rectangle: axis 'z' → (x, y) window on the front/back, 'x' → (z, y) on a side"""
    c = Vs[Fs].mean(1)
    if axis == 'z':
        m = (abs(c[:, 0] - center[0]) < hu) & (abs(c[:, 1] - center[1]) < hv) & ((c[:, 2] > center[2]) if (side or 1) > 0 else (c[:, 2] < center[2]))
    else:
        m = (abs(c[:, 2] - center[2]) < hu) & (abs(c[:, 1] - center[1]) < hv) & ((c[:, 0] > center[0]) if center[0] > 0 else (c[:, 0] < center[0]))
    return m


def band(Vs, Fs, Ws, y0, y1, off, mat, name='band', xmax=None):
    """belt: the faces of a surface between heights y0..y1, pushed out by off, closed top and bottom (a solid strap)"""
    c = Vs[Fs].mean(1)
    m = (c[:, 1] > y0) & (c[:, 1] < y1)
    if xmax is not None:
        m &= abs(c[:, 0]) < xmax
    return patch(Vs, None, Fs, m, Ws, raise_=off, mat=mat, smooth=6, name=name)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def boot_part(b, R, mat, top=.235, name='boots', ease=.009, welt=.005, sole=.024):
    """combat boots (both feet): data-driven loft — per station along the foot (z) the body foot's centre / half-width /
    height + ease, as a superellipse with a flat sole at y = 0, a 5 mm welt below `sole`, a rounded toe box; plus the
    shaft (ellipse around the ankle/shin up to `top`) with a padded collar. Toes / ankles of the body vanish. → (parts, X)"""
    P, W = b['P'], b['W']
    T = tris(b['F'])
    bw = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.7, .15, .15], [.15, .7, .15], [.15, .15, .7]])
    lowT = T[P[T].mean(1)[:, 1] < top + .05]
    Pd = (P[lowT][:, None, :, :] * bw[None, :, :, None]).sum(2).reshape(-1, 3)  # dense surface samples (the shin has few vertices)
    out, allX = [], []
    for sx in (1, -1):
        ft = (P[:, 1] < .11) & (np.sign(P[:, 0]) == sx) & (np.abs(P[:, 0]) > .02)
        Q = P[ft]
        z0, z1 = Q[:, 2].min() - .014, Q[:, 2].max() + .028
        ns, na = 26, 28
        zs = np.linspace(z0, z1, ns)
        cx, hw, ht = np.zeros(ns), np.zeros(ns), np.zeros(ns)
        for i, z in enumerate(zs):
            sl = Q[np.abs(Q[:, 2] - z) < .02]
            if len(sl) < 3:
                sl = Q[np.argsort(np.abs(Q[:, 2] - z))[:12]]
            cx[i] = (sl[:, 0].max() + sl[:, 0].min()) / 2
            hw[i] = (sl[:, 0].max() - sl[:, 0].min()) / 2 + ease
            ht[i] = sl[:, 1].max() + ease
        k = np.array([1, 2, 3, 2, 1.0]); k /= k.sum()
        for arr in (cx, hw, ht):
            arr[:] = np.convolve(np.pad(arr, 2, mode='edge'), k, mode='valid')
        t = (zs - z0) / (z1 - z0)
        ht = np.minimum(ht, .055 + .09 * smoothstep(.95, .45, t))  # toe box ~5.5 cm, instep rising to the ankle
        hw *= np.sqrt(np.clip(1 - ((t - .5) / .5) ** 8, .02, 1))  # rounded heel / toe in plan view
        V = []
        for i in range(ns):
            for j in range(na):
                a = 2 * np.pi * j / na
                ca, sa = np.cos(a), np.sin(a)
                e = 2.6 if sa > 0 else 6.0  # rounder upper, boxy sole
                r = (abs(ca) ** e + abs(sa) ** e) ** (-1 / e)
                xx, yy = r * ca, r * sa  # unit superellipse
                yv = ht[i] / 2 + yy * ht[i] / 2
                w = hw[i] + (welt if yv < sole else 0)
                V.append([cx[i] + xx * w, max(yv, 0.0), zs[i] + (-.004 if i == 0 else .004 if i == ns - 1 else 0)])
        V = np.array(V)
        F = [[i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j] for i in range(ns - 1) for j in range(na)]
        c0, c1 = V[:na].mean(0), V[-na:].mean(0)
        o = len(V); V = np.vstack([V, c0, c1])
        F += [[o, (j + 1) % na, j] for j in range(na)] + [[o + 1, (ns - 1) * na + j, (ns - 1) * na + (j + 1) % na] for j in range(na)]
        T = []
        for f in F:
            T += [f] if len(f) == 3 else [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]
        foot = Part(V, np.array(T), nearest_weights(V, P, W), mat, name)
        # shaft: ellipses around the leg from the ankle to `top` (+ padded collar)
        ys = np.linspace(.1, top, 8)
        Vs = []
        for yv in ys:
            L = Pd[(np.abs(Pd[:, 1] - max(yv, .15)) < .008) & (np.abs(Pd[:, 0] - sx * J[13][0]) < .07) & (np.abs(Pd[:, 2]) < .09)]
            cxs, czs = (L[:, 0].max() + L[:, 0].min()) / 2, (L[:, 2].max() + L[:, 2].min()) / 2
            rx, rz = (L[:, 0].max() - L[:, 0].min()) / 2 + ease, (L[:, 2].max() - L[:, 2].min()) / 2 + ease
            for j in range(na):
                a = 2 * np.pi * j / na
                Vs.append([cxs + rx * np.cos(a), yv, czs + rz * np.sin(a)])
        Vs = np.array(Vs)
        nr = len(ys)
        Fs = []
        for i in range(nr - 1):
            for j in range(na):
                q = [i * na + j, (i + 1) * na + j, (i + 1) * na + (j + 1) % na, i * na + (j + 1) % na]
                Fs += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        o = len(Vs); Vs = np.vstack([Vs, Vs[-na:] * [1, 1, 1] - np.array([0, .012, 0])])  # inner lip of the collar
        for j in range(na):
            q = [(nr - 1) * na + j, o + j, o + (j + 1) % na, (nr - 1) * na + (j + 1) % na]
            Fs += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        Vs[o:, 0] = Vs[(nr - 1) * na:(nr - 1) * na + na, 0] * .94 + (Vs[o:, 0].mean()) * .06
        out += [foot, Part(Vs, np.array(Fs), nearest_weights(Vs, P, W), mat, name + '_shaft')]
        allX.append(V)
    return out, None, np.vstack(allX)


def collar_part(b, R, mat, h=.038, off=.011, name='collar', below=.014, flare=.004):
    """stand-up collar over the head/body seam (hides the neck edge of every head): clean ring around the neck"""
    P, W = b['P'], b['W']
    k = P[:, 1] + .25 * P[:, 2]
    nk_ = (k > NECK_CUT + .02) & (k < NECK_CUT + .045) & (np.abs(P[:, 0]) < .08)  # the neck itself → its axis
    zc = (P[nk_][:, 2].max() + P[nk_][:, 2].min()) / 2
    sel = (k > NECK_CUT - below - .02) & (k < NECK_CUT + h + .01) & (np.hypot(P[:, 0], P[:, 2] - zc) < .078)
    lv = np.linspace(NECK_CUT - below, NECK_CUT + h, 5)
    return [ring_band(P, lv, off, (0, zc), mat, P, W, name, tilt=-.25, flare=np.linspace(flare, 0, 5), sel=sel, thick=.005)]


def collar_on(b, X, mat, h=.036, below=.012, ease=.013, name='collar'):
    """stand collar on a garment's neck opening: a clean ring around the neck (+ ease), level in y + .25 z (low in front,
    high at the back); the garment's opening is gathered in to the collar's bottom edge (a sewn seam, no ragged hem).
    → (parts, X with the gathered opening)"""
    P, W = b['P'], b['W']
    k = P[:, 1] + .25 * P[:, 2]
    nk_ = (k > NECK_CUT + .02) & (k < NECK_CUT + .045) & (np.abs(P[:, 0]) < .08)
    zc = (P[nk_][:, 2].max() + P[nk_][:, 2].min()) / 2
    lv = np.linspace(NECK_CUT - below, NECK_CUT + h, 5)
    nn = (k > NECK_CUT + .015) & (k < NECK_CUT + .04) & (np.hypot(P[:, 0], P[:, 2] - zc) < .074) & (np.hypot(P[:, 0], P[:, 2] - zc) > .035)  # the neck's own cross-section
    Qn = P[nn]; kn = k[nn]
    Q = np.vstack([Qn + np.outer(l - kn, [0, 1, 0]) for l in lv])  # the same cross-section at every collar level
    ring = ring_band(Q, lv, ease, (0, zc), mat, P, W, name, tilt=-.25, thick=.005, dk=.03, flare=np.linspace(.012, 0, 5))
    # collar bottom radius per direction (first ring of the band) → gather the garment opening onto it
    nth = 48
    R0 = np.hypot(ring.V[:nth, 0], ring.V[:nth, 2] - zc)
    A = np.linspace(-np.pi, np.pi, nth, endpoint=False)
    X = X.copy()
    kx = X[:, 1] + .25 * X[:, 2]
    dx, dz = X[:, 0], X[:, 2] - zc
    r = np.hypot(dx, dz); th = np.arctan2(dz, dx)
    rc = np.interp(th, A, R0, period=2 * np.pi) - .002
    t = smoothstep(NECK_CUT - below - .05, NECK_CUT - below, kx) * smoothstep(.15, .115, r)
    rn = r + (np.minimum(r, rc) - r) * t
    X[:, 0] = rn * np.cos(th); X[:, 2] = zc + rn * np.sin(th)
    r0 = np.interp(th, A, R0, period=2 * np.pi)
    cap = (NECK_CUT - below) - .25 * X[:, 2] + .85 * np.maximum(rn - r0, 0) + .002  # yoke: from the collar's bottom edge the cloth slopes up to the shoulders
    X[:, 1] -= np.maximum(X[:, 1] - cap, 0) * ((rn < .22) & (X[:, 1] > 1.3))  # no ragged flaps of the opening standing above the collar
    return [ring], X


def _collar_old(b, R, mat, h=.04, off=.009, name='collar', below=.022):
    P, F, N, W = b['P'], b['F'], b['N'], b['W']
    c = R['c']
    k = c[:, 1] - .25 * c[:, 2]
    m = (k > NECK_CUT - below) & (k < NECK_CUT + h - .25 * np.clip(c[:, 2] / .06, 0, 1) * .015) & ~R['arm'] & ~R['hand']
    o = lambda X, Wv: off + .004 * smoothstep(NECK_CUT - below, NECK_CUT - below + .02, X[:, 1] - .25 * X[:, 2])
    parts, vids, X = shell(P, N, F, m, o, W, smooth=10, min_off=off * .8, mat=mat, name=name, proxy=10, hem=.003)
    return parts


def bulge(X, Nx, center, axis, hu, hv, amp, soft=.012):
    """smooth rectangular bulge along the normal (pocket volume without jagged mesh edges; the crisp outline is in the normal map)"""
    c = np.asarray(center, float)
    u = (X[:, 2] - c[2]) if axis == 'x' else (X[:, 0] - c[0])
    v = X[:, 1] - c[1]
    side = (np.sign(c[0]) * X[:, 0] > abs(c[0]) - .05) if axis == 'x' else ((X[:, 2] - c[2]) * (1 if c[2] >= 0 else -1) > 0)
    m = smoothstep(hu + soft, hu - soft * .3, np.abs(u)) * smoothstep(hv + soft, hv - soft * .3, np.abs(v)) * side
    return X + Nx * (amp * m)[:, None]


def cap_part(center, size, normal, mat, P, W, name='pad', seg=14, ring=7, bone=None):
    """hard shell cap (knee / elbow pad): an ellipsoid segment centred at `center` bulging along `normal`; skinned like the
    nearest body vertices (or 100 % to `bone`)"""
    nrm = np.asarray(normal, float); nrm /= np.linalg.norm(nrm)
    up = np.array([0, 1, 0.0]); t1 = np.cross(up, nrm); t1 /= np.linalg.norm(t1); t2 = np.cross(nrm, t1)
    V, F = [], []
    for i in range(ring + 1):
        a = (math.pi / 2) * i / ring
        for j in range(seg):
            ph = 2 * math.pi * j / seg
            r = math.sin(a)
            V.append(np.asarray(center) + t1 * size[0] * r * math.cos(ph) + t2 * size[1] * r * math.sin(ph) + nrm * size[2] * (math.cos(a) - .15))
    for i in range(ring):
        for j in range(seg):
            F.append([i * seg + j, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg, i * seg + (j + 1) % seg])
    o = len(V)  # rim turned in (thickness)
    for j in range(seg):
        V.append(V[ring * seg + j] - nrm * .006)
        F.append([ring * seg + j, o + j, o + (j + 1) % seg, ring * seg + (j + 1) % seg])
    V = np.array(V)
    if bone is None:
        Wv = nearest_weights(V, P, W)
    else:
        Wv = np.zeros((len(V), 18), np.float32); Wv[:, bone] = 1
    return Part(V, tris(np.array(F)), Wv, mat, name)


def drape(X, sel, cx, k=.25, y0=None, nth=40, dy=.01):
    """gravity drape: cloth hangs from the widest point above instead of following the body in — around a vertical axis
    (cx = (x, z) or fn(y) → (x, z)), for the vertices `sel`: radius ≥ (radius higher up) − k·(drop). → new X"""
    X = X.copy()
    idx = np.nonzero(sel)[0]
    if not len(idx):
        return X
    Q = X[idx]
    c = np.array([cx(v) for v in Q[:, 1]]) if callable(cx) else np.tile(np.asarray(cx, float), (len(Q), 1))
    dxz = Q[:, [0, 2]] - c
    rho = np.linalg.norm(dxz, axis=1) + 1e-9
    th = ((np.arctan2(dxz[:, 1], dxz[:, 0]) + np.pi) / (2 * np.pi) * nth).astype(int) % nth
    ytop = Q[:, 1].max() if y0 is None else y0
    yb = np.clip(((ytop - Q[:, 1]) / dy).astype(int), 0, None)
    ny = yb.max() + 1
    M = np.zeros((nth, ny))
    np.maximum.at(M, (th, yb), rho)
    T = M.copy()
    for j in range(1, ny):
        T[:, j] = np.maximum(T[:, j], T[:, j - 1] - k * dy)
    for _ in range(2):  # neighbouring directions share the hang (no stripes)
        T = np.maximum(T, (np.roll(T, 1, 0) + np.roll(T, -1, 0)) / 2 * .995)
    r2 = np.maximum(rho, T[th, yb])
    X[idx, 0] = c[:, 0] + dxz[:, 0] / rho * r2
    X[idx, 2] = c[:, 1] + dxz[:, 1] / rho * r2
    return X


def axis_of(X, sel, dy=.02):
    """vertical axis through the selected vertices: fn(y) → (x, z) centroid of their slab (interpolated)"""
    Q = X[sel]
    ys = np.arange(Q[:, 1].min(), Q[:, 1].max() + dy, dy)
    cs = []
    for y in ys:
        sl = Q[np.abs(Q[:, 1] - y) < dy]
        cs.append(((sl[:, 0].max() + sl[:, 0].min()) / 2, (sl[:, 2].max() + sl[:, 2].min()) / 2) if len(sl) > 3 else (np.nan, np.nan))
    cs = np.array(cs)
    ok = ~np.isnan(cs[:, 0])
    ys, cs = ys[ok], cs[ok]
    k = np.ones(5) / 5
    cs = np.stack([np.convolve(np.pad(cs[:, i], 2, mode='edge'), k, mode='valid') for i in (0, 1)], 1)
    return lambda y: (np.interp(y, ys, cs[:, 0]), np.interp(y, ys, cs[:, 1]))


def drape_garment(X, F, Wv, parts_spec, it=4):
    """drape() for torso / sleeves / legs by bone weights, then a light Taubin pass (openings fixed)"""
    for (bones, ylo, yhi, side, k) in parts_spec:
        sel = (Wv[:, bones].sum(1) > .5) & (X[:, 1] > ylo) & (X[:, 1] < yhi)
        if side:
            sel &= np.sign(X[:, 0]) == side
        if sel.sum() < 10:
            continue
        X = drape(X, sel, axis_of(X, sel), k=k)
    lp = boundary(F)
    mv = np.ones(len(X), bool)
    if lp:
        mv[np.unique(np.concatenate([np.array(l) for l in lp]))] = False
    return laplace(X, F, movable=mv, it=it, lam=.5, mu=-.53)


def ring_band(Q, levels, off, center, mat, P, W, name='band', tilt=0.0, nth=48, thick=.004, flare=None, dk=.008, sel=None, mono=False):
    """clean closed band around a body part (belt, collar, cuff): for each level k (y − tilt·z) the outermost radius of the
    surface points Q per direction + off (+ flare[i]); top and bottom lips turned in by `thick`. center = (x, z)."""
    Q = Q if sel is None else Q[sel]
    c = np.asarray(center, float)
    kq = Q[:, 1] - tilt * Q[:, 2]
    d = Q[:, [0, 2]] - c
    rho = np.linalg.norm(d, axis=1)
    th = np.arctan2(d[:, 1], d[:, 0])
    A = np.linspace(-np.pi, np.pi, nth, endpoint=False)
    rows = []
    for i, kv in enumerate(levels):
        m = np.abs(kq - kv) < dk
        r = np.full(nth, np.nan)
        for j, a in enumerate(A):
            da = np.abs((th[m] - a + np.pi) % (2 * np.pi) - np.pi)
            mm = da < (2 * np.pi / nth) * 1.5
            if mm.any():
                r[j] = rho[m][mm].max()
        ok = ~np.isnan(r)
        if ok.sum() < 3:
            rows.append(rows[-1] if rows else np.full(nth, .05))
            continue
        r = np.interp(np.arange(nth), np.nonzero(ok)[0], r[ok], period=nth)
        r = np.convolve(np.pad(r, 2, mode='wrap'), np.ones(5) / 5, mode='valid')
        r = r + off + (flare[i] if flare is not None else 0)
        rows.append(r)
    rows = np.array(rows)
    rows = np.maximum(rows, rows.mean(0) * 0 + rows)  # (kept explicit: no inward kinks)
    if mono:  # C1: a hanging skirt never narrows below its widest level (levels top → down)
        rows = np.maximum.accumulate(rows, axis=0)
    V = []
    for i, kv in enumerate(levels):
        for j, a in enumerate(A):
            x, z = c[0] + rows[i, j] * np.cos(a), c[1] + rows[i, j] * np.sin(a)
            V.append([x, kv + tilt * z, z])
    n = len(levels)
    for i in (0, n - 1):  # lips
        for j, a in enumerate(A):
            r = rows[i, j] - thick
            x, z = c[0] + r * np.cos(a), c[1] + r * np.sin(a)
            V.append([x, levels[i] + tilt * z, z])
    V = np.array(V)
    T = []
    def quad(a, b_, c_, d_):
        T.extend([[a, b_, c_], [a, c_, d_]])
    for i in range(n - 1):
        for j in range(nth):
            j2 = (j + 1) % nth
            quad(i * nth + j, i * nth + j2, (i + 1) * nth + j2, (i + 1) * nth + j)
    b0, b1 = n * nth, (n + 1) * nth
    for j in range(nth):
        j2 = (j + 1) % nth
        quad(b0 + j, b0 + j2, j2, j)  # bottom lip
        quad((n - 1) * nth + j, (n - 1) * nth + j2, b1 + j2, b1 + j)  # top lip
    T = np.array(T)
    if levels[-1] > levels[0]:
        T = T[:, ::-1]  # outward winding
    return Part(V, T, nearest_weights(V, P, W), mat, name)


def bridge(X, sel, front=True, depth=.03, wx=.11):
    """flatten the crotch / seat valley: points of the garment in `sel` are pushed out to a smooth panel spanning the
    front-most (or back-most) points of each height slab within |x| < wx"""
    X = X.copy()
    idx = np.nonzero(sel)[0]
    for y in np.unique(np.round(X[idx, 1] / .01)):
        sl = idx[np.abs(X[idx, 1] / .01 - y) < .6]
        if len(sl) < 4:
            continue
        sx = X[sl]
        side = np.abs(sx[:, 0]) > .05
        if not side.any():
            continue
        lim = sx[side, 2].max() if front else sx[side, 2].min()
        tgt = lim - (1 if front else -1) * depth * (sx[:, 0] / wx) ** 2
        mid = np.abs(sx[:, 0]) < .05  # the fly panel lies flat over the bump
        X[sl, 2] = np.where(mid, tgt, np.maximum(sx[:, 2], tgt) if front else np.minimum(sx[:, 2], tgt))
    return X


def rbox(center, hs, mat, P, W, name='box', n=6.0, seg=16, ring=10, bone=None):
    """rounded box (superellipsoid, exponent n): pouches, holsters, buckles — skinned like the nearest body vertices"""
    V, F = [], []
    for i in range(ring + 1):
        th = math.pi * i / ring
        for j in range(seg):
            ph = 2 * math.pi * j / seg
            d = np.array([math.sin(th) * math.cos(ph), math.cos(th), math.sin(th) * math.sin(ph)])
            r = (np.abs(d) ** n).sum() ** (-1 / n)
            V.append(np.asarray(center) + d * r * np.asarray(hs))
    for i in range(ring):
        for j in range(seg):
            F.append([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j])
    V = np.array(V)
    if bone is None:
        Wv = nearest_weights(V, P, W)
    else:
        Wv = np.zeros((len(V), 18), np.float32); Wv[:, bone] = 1
    return compact(Part(V, tris(np.array(F)), Wv, mat, name))


def fold_disp(X, Nx, specs):
    """geometric folds along the normal: specs = [(axis_center y, width, period, amp, x_sel(fn X→0..1) or None, phase)]"""
    d = np.zeros(len(X))
    for (cy, w, per, amp, sel, ph) in specs:
        env = np.exp(-((X[:, 1] - cy) / w) ** 2)
        s = sel(X) if sel is not None else 1.0
        d += amp * env * s * (np.sin(X[:, 1] * 2 * np.pi / per + ph + 9 * X[:, 0] + 5 * X[:, 2]) * .7 + .3)
    return X + Nx * d[:, None]


CLOTH = None  # char_cloth (C1 folds) once a body script calls char_cloth.setup()


def finish_parts(parts):
    if CLOTH is not None:
        parts = CLOTH.geo(parts)
    return compact(join(sync_hems(parts)))


def torso_weights(X, Wp):
    """garment torso below the armpit follows the chest / waist only: arm-bone weight there drags a long thin fold up the
    side seam when the arm is raised (hands up, salute) → fade it out from the armpit (y 1.3) to 1.2"""
    W = np.array(Wp, dtype=float, copy=True)
    a = W[:, 5:11].sum(1)
    k = np.where(a < .5, smoothstep(1.2, 1.31, X[:, 1]), 1.0)
    cut = W[:, 5:11] * (1 - k)[:, None]
    W[:, 5:11] -= cut
    W[:, 2] += cut.sum(1)
    return W


def sync_hems(parts):
    """a shell's '<name>_hem' strips were made from the shell as it left shell(): re-seat them on the garment's final shape
    (drape · folds · collar gather moved the openings since) → no stray hem lines floating where the opening used to be"""
    main = {q.name: q for q in parts if not q.name.endswith('_hem')}
    out = []
    for q in parts:
        m = main.get(q.name[:-4]) if q.name.endswith('_hem') else None
        if m is not None and len(m.V) < len(q.V) and q.F.shape[1] == 4:
            n0 = len(m.V)
            V = q.V.copy()
            hem = float(np.median(np.linalg.norm(V[q.F[:, 2]] - V[q.F[:, 1]], axis=1)))
            V[:n0] = m.V
            Xn = vnormals(m.V, m.F)
            V[q.F[:, 2]] = m.V[q.F[:, 1]] - Xn[q.F[:, 1]] * hem
            Wq = np.array(q.W, copy=True); Wq[:n0] = m.W; Wq[q.F[:, 2]] = m.W[q.F[:, 1]]
            q = Part(V, q.F, Wq, q.mat, q.name)
        out.append(q)
    return out


def keep_faces(ob, fn):
    """delete faces where fn(face_center_engine, dominant_bone) is False"""
    import bpy, bmesh
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    dl = bm.verts.layers.deform.active
    gi = {vg.index: BONES.index(vg.name) for vg in ob.vertex_groups}
    kill = []
    for f in bm.faces:
        acc = np.zeros(18)
        for v in f.verts:
            if dl is not None:
                for g, w in v[dl].items():
                    acc[gi[g]] += w
        c = f.calc_center_median()
        if not fn(np.array([c.x, c.z, -c.y]), int(acc.argmax())):
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(me); bm.free()
    return ob


def run_body(name, build, recipes, lod0=16000, res=None, nodes_extra=(), variants=None, arms=True):
    """build(C) → dict(node → Part) with 'body' (+ 'body_f', part nodes). Material ids index `recipes` (list of dicts with
    'name'). Writes <out>/<name>.glb + stats line. Bake skipped with --nobake (flat colours, pipeline test)."""
    import bpy
    A = args()
    out = A['out'] or os.path.join(os.environ.get('S', '/tmp'), 'tmp', 'a5')
    os.makedirs(out, exist_ok=True)
    res = A['res'] or res or 1024
    clear_scene()
    nodes = build()
    mats = [flat_material(r['name'], r['col'], r.get('rough', .8)) for r in recipes]
    root = root_empty(name)
    ar = rig()
    ar.parent = root
    objs = {}
    for n, part in nodes.items():
        ob = make_obj(n, part, mats)
        bind(ob, ar)
        objs[n] = ob
    his = {n: CLOTH.make_hi(objs[n]) for n in ('body', 'body_f') if n in objs} if CLOTH is not None and not A['nobake'] else {}  # C1: fold bake mesh
    for n, ob in objs.items():
        tgt = lod0 if n in ('body', 'body_f') else max(300, int(lod0 * .12))
        decimate(ob, tgt)
    bodies = [n for n in ('body', 'body_f') if n in objs]
    smart_uv(list(objs.values()))
    vimgs = {}
    if not A['nobake']:
        RD = {r['name']: r for r in recipes}
        imgs = bake_set(list(objs.values()), RD, res, name, spp=1 if A['fast'] else 4, ao_spp=4 if A['fast'] else 16)
        for n, hi in his.items():
            CLOTH.bake_hi(objs[n], hi, imgs, RD, res)
            bpy.data.objects.remove(hi)
        for vr, ov in (variants or {}).items():  # look variants (P.vr): same geometry and ORM / normal, own base colour
            RV = {k: dict(r, **ov.get(k, {})) for k, r in RD.items()}
            vimgs[vr] = bake_set([objs[n] for n in bodies], RV, res, '%s_v%d' % (name, vr), passes=('base',), ao=imgs['ao'], spp=1 if A['fast'] else 4)
        if res >= 1024:  # AO / roughness / normal detail of cloth reads the same from half-res maps at game distance (base colour stays full) → ~200 KB less
            imgs['normal'].scale(res // 2, res // 2); imgs['normal'].name = name + '_nrm_half'
            q = 4 if CLOTH is not None else 2  # C1: AO / roughness are low-frequency (the fold cavities are also in the 1k base) → quarter res pays for the fold normal map
            imgs['orm'].scale(res // q, res // q); imgs['orm'].name = name + ('_orm_q' if q == 4 else '_orm_half')
        assign_finals(list(objs.values()), RD, imgs)
    for n in bodies:
        l1 = dup(objs[n], n + '_lod1')
        decimate(l1, int(tri_count(objs[n]) * .33), keep=False)
        objs[n + '_lod1'] = l1
    if 'body' in objs and arms:  # first-person arms only for the kinds a player wears (rok)
        fp = dup(objs['body'], 'arms_fp')
        keep_faces(fp, lambda c, dom: dom in ARM or (abs(c[0]) > .13 and c[1] > 1.3))
        objs['arms_fp'] = fp
    for vr, vi in vimgs.items():  # body_v<vr> (+ _lod1, arms_fp_v<vr>): duplicates whose vertex data gltf-transform dedups into the body's
        for n in ['body', 'body_lod1', 'arms_fp']:
            if n not in objs:
                continue
            nv = n.replace('body', 'body_v%d' % vr) if n.startswith('body') else 'arms_fp_v%d' % vr
            o2 = objs[n].copy(); o2.name = nv  # C1: linked duplicate (shares the mesh → the exporter splits it identically → gltf-transform dedups every accessor), materials on the object
            bpy.context.scene.collection.objects.link(o2)
            for slot in o2.material_slots:
                m0 = slot.material
                mn = m0.name + '_v%d' % vr
                mv = bpy.data.materials.get(mn) or final_material(mn, dict(base=vi['base'], orm=imgs['orm'], normal=imgs['normal']))
                slot.link = 'OBJECT'; slot.material = mv
            objs[nv] = o2
    for ob in objs.values():
        ob.parent = ar
    glb = os.path.join(out, name + '.glb')
    export(root, glb, list(objs.values()) + [ar])
    st = dict(name=name, res=res, blender=bpy.app.version_string, skw3=1, tris={n: tri_count(o) for n, o in objs.items()})
    log('tris', st['tris'])
    stats_line(st)
    return objs


# ───────────────────────── heads ─────────────────────────
EXPR = 'expression/units/caucasian/'
HEAD_MAT = ['skin', 'eye', 'teeth', 'tongue', 'lash', 'brow']  # material ids of a head Part


def head_region(P, F):
    c = P[F].mean(1)
    k = neck_k(c)
    rr = np.hypot(c[:, 0], c[:, 2] - .019)  # from the neck axis (collar_on: zc ≈ .019)
    return (k > NECK_CUT - .012) & ((rr < .088) | (k > NECK_CUT + .035))  # neck cylinder only (no bib over the trapezius), 1.2 cm under the collar line


def eyeball(center, r, seg=18, ring=12):
    V, Fq = [], []
    for i in range(ring + 1):
        th = math.pi * i / ring
        for j in range(seg):
            ph = 2 * math.pi * j / seg
            d = np.array([math.sin(th) * math.sin(ph), math.cos(th), math.sin(th) * math.cos(ph)])  # pole on +y; front = +z handled by rotate
            V.append(d)
    V = np.array(V)
    R = axis_rot([1, 0, 0], math.pi / 2)  # pole → +z (front = cornea)
    V = V @ R.T
    for i in range(ring):
        for j in range(seg):
            a, b2, c2, d2 = i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j
            Fq.append([a, d2, c2, b2])
    z = V[:, 2]
    bulge = np.where(z > .82, (z - .82) / .18, 0) ** 1.5 * .09  # cornea dome
    V = V * (1 + bulge)[:, None]
    return center + V * r, np.array(Fq)


def head_build(spec, female=False, ptris=6000, lod=0):
    """→ (Part head: skin (proxy topology) + eyes + teeth + tongue + lashes, morph deltas {name: (n,3)}, landmarks)"""
    B = base()
    G = B['groups']
    bb = base_body(female)
    pr = head_proxy(ptris)
    prm = dict(FEMALE if female else MALE)
    if spec.get('age'):
        prm['age'] = spec['age']
    v_id = human(**prm, mods=dict(spec.get('mods', {})))
    P_id, _ = repose(v_id)
    P0, v0 = bb['P'], bb['v']
    t = np.clip((P0[:, 1] + .25 * P0[:, 2] - (NECK_CUT - .01)) / .07, 0, 1)
    t = t * t * (3 - 2 * t)
    P = P0 + (P_id - P0) * t[:, None]  # identity only above the collar: every head fits every body's neck hole
    s = (J[0][1] - J[13][1]) / ((v0[G['joint-pelvis']].mean(0)[1] - v0[G['joint-l-ankle']].mean(0)[1]) * .1)
    Vs = proxy_apply(P, pr)
    Ns = vnormals(Vs, pr['F'])
    Vs = Vs + Ns * pr['off'][:, None]
    kq = neck_k(Vs)  # the neck tucks into every collar: below the collar top pull the skin toward the neck axis
    rim = (kq > NECK_CUT + .015) & (kq < NECK_CUT + .04) & (np.abs(Vs[:, 0]) < .07)
    if rim.any():
        zc = (Vs[rim, 2].max() + Vs[rim, 2].min()) / 2
        tq = np.clip((NECK_CUT + .045 - kq) / .05, 0, 1) ** 1.5 * .28
        Vs = Vs.copy(); Vs[:, 0] *= 1 - tq; Vs[:, 2] = zc + (Vs[:, 2] - zc) * (1 - tq)
        # no skin shelf where the neck meets the trapezius: below the collar top the neck stays the neck's own cylinder
        zn = .019  # neck axis (as collar_on / head_region)
        dz = Vs[:, 2] - zn; rr_ = np.hypot(Vs[:, 0], dz); th_ = np.arctan2(dz, Vs[:, 0])
        band = (kq > NECK_CUT + .085) & (kq < NECK_CUT + .1) & (rr_ < .08)
        A_ = np.linspace(-np.pi, np.pi, 24, endpoint=False); Rr = np.full(24, np.nan)
        for j, a in enumerate(A_):
            mm = band & (np.abs((th_ - a + np.pi) % (2 * np.pi) - np.pi) < .15)
            if mm.any():
                Rr[j] = np.median(rr_[mm])
        ok = ~np.isnan(Rr)
        if ok.sum() > 6:
            Rr = np.interp(np.arange(24), np.nonzero(ok)[0], Rr[ok], period=24)
            Rt = np.interp(th_, A_, Rr, period=2 * np.pi)
            w = smoothstep(NECK_CUT + .095, NECK_CUT + .08, kq) * (rr_ > Rt) * (rr_ < .1)
            rn_ = rr_ + (Rt - rr_) * w
            if os.environ.get("A5DBG"): print("neckclamp", round(zn, 3), np.round(Rr, 3).tolist(), int((w > 0).sum()))
            Vs[:, 0] = rn_ * np.cos(th_); Vs[:, 2] = zn + rn_ * np.sin(th_)
    Fs = pr['F']
    lps = [np.array(l) for l in boundary(Fs)]  # the neck's open bottom edge → one clean, level ring under the collar
    if lps:
        lp = min(lps, key=lambda l: Vs[l, 1].mean())
        Vs = Vs.copy()
        kl = NECK_CUT - .008
        Vs[lp, 1] += kl - (Vs[lp, 1] + .25 * Vs[lp, 2])
        zc0 = .019
        d = Vs[lp][:, [0, 2]] - [0, zc0]; r = np.linalg.norm(d, axis=1, keepdims=True)
        rn = np.minimum(r, .068); Vs[lp, 0] = d[:, 0] * (rn / r)[:, 0]; Vs[lp, 2] = zc0 + d[:, 1] * (rn / r)[:, 0]
        ring = np.unique(Fs[np.isin(Fs, lp).any(1)].ravel()); ring = ring[~np.isin(ring, lp)]
        kr = Vs[ring, 1] + .25 * Vs[ring, 2]
        Vs[ring, 1] += np.maximum(kl + .007 - kr, 0)
        d = Vs[ring][:, [0, 2]] - [0, zc0]; r = np.linalg.norm(d, axis=1, keepdims=True)
        rn = np.minimum(r, .072); Vs[ring, 0] = d[:, 0] * (rn / r)[:, 0]; Vs[ring, 2] = zc0 + d[:, 1] * (rn / r)[:, 0]
    Ws = proxy_apply(bb['W'], pr)
    hv, hf, hm = [], [], []
    o = len(Vs)
    HG = () if lod else (('helper-upper-teeth', 2), ('helper-lower-teeth', 2), ('helper-tongue', 3), ('helper-l-eyelashes-2', 4), ('helper-r-eyelashes-2', 4), ('helper-l-eyelashes-1', 4), ('helper-r-eyelashes-1', 4))
    for g, mi in HG:
        Fh = tris(B['f'][B['g'] == g])
        vi, inv = np.unique(Fh.ravel(), return_inverse=True)
        hv.append(vi); hf.append(inv.reshape(Fh.shape) + o); hm.append(np.full(len(Fh), mi)); o += len(vi)
    hvi = np.concatenate(hv) if hv else np.zeros(0, np.int64)
    V = np.concatenate([Vs, P[hvi]])
    F = np.concatenate([Fs] + hf).astype(np.int64)
    mat = np.concatenate([np.zeros(len(Fs), int)] + hm)
    W = np.concatenate([Ws, bb['W'][hvi]])
    keep = np.zeros(18); keep[[2, 3, 4]] = 1
    W = W * keep
    W[W.sum(1) < 1e-6, 4] = 1
    W = W / W.sum(1, keepdims=True)
    def unit(names, w=1.0):
        d = np.zeros_like(v0)
        for n in names:
            i, dd = target(n)
            d[i] += dd * w
        d = d * s * .1
        return np.concatenate([proxy_apply(d, pr), d[hvi]])
    M = {}
    M['jawOpen'] = unit([EXPR + 'mouth-open'])
    M['blink'] = unit([EXPR + 'eye-left-closure', EXPR + 'eye-right-closure'])
    M['browUp'] = unit([EXPR + 'eyebrows-left-up', EXPR + 'eyebrows-right-up'])
    M['browKnit'] = unit([EXPR + 'eyebrows-left-down', EXPR + 'eyebrows-right-down'])
    M['squint'] = unit([EXPR + 'eye-left-slit', EXPR + 'eye-right-slit'])
    M['mouthWide'] = unit([modifier_file('mouth-scale-horiz', 1)[0]], .8)
    # smile (built here): lip corners up + back, cheeks up, nasolabial fold deepens
    mz = P[G['helper-upper-teeth']]
    my = mz[:, 1].min() + .001
    mzf = V[(abs(V[:, 0]) < .004) & (abs(V[:, 1] - my) < .01), 2].max() if ((abs(V[:, 0]) < .004) & (abs(V[:, 1] - my) < .01)).any() else .1
    d = np.zeros_like(V)
    ax = abs(V[:, 0])
    corner = np.exp(-(((ax - .024) / .014) ** 2 + ((V[:, 1] - my) / .016) ** 2)) * (V[:, 2] > mzf - .05)
    cheek = np.exp(-(((ax - .038) / .018) ** 2 + ((V[:, 1] - (my + .03)) / .018) ** 2)) * (V[:, 2] > mzf - .06)
    d[:, 1] += corner * .006 + cheek * .003
    d[:, 0] += np.sign(V[:, 0]) * corner * .004
    d[:, 2] += -corner * .003 + cheek * .002
    d[len(Vs):] = 0
    M['smile'] = d
    eyes = []
    for sd in ('l', 'r'):
        ev = P[G['helper-%s-eye' % sd]]
        cen = (ev.min(0) + ev.max(0)) / 2
        r = (ev.max(0) - ev.min(0)).mean() / 2 * .93
        EV, EF = eyeball(cen, r, *((10, 7) if lod else (18, 12)))
        eyes.append((cen, r, EV, tris(EF)))
    n0 = len(V)
    EV = np.concatenate([e[2] for e in eyes])
    EF = np.concatenate([eyes[0][3], eyes[1][3] + len(eyes[0][2])]) + n0
    We = np.zeros((len(EV), 18)); We[:, 4] = 1
    V2 = np.concatenate([V, EV]); F2 = np.concatenate([F, EF]); W2 = np.concatenate([W, We])
    mat2 = np.concatenate([mat, np.full(len(EF), 1)])
    for k in list(M):
        M[k] = np.concatenate([M[k], np.zeros((len(EV), 3))])
    def gaze(axv, ang):
        d = np.zeros_like(V2)
        o = n0
        for cen, r, ev, ef in eyes:
            R = axis_rot(axv, ang)
            d[o:o + len(ev)] = (ev - cen) @ R.T + cen - ev
            o += len(ev)
        return d
    M['gazeL'] = gaze([0, 1, 0], math.radians(28))
    M['gazeR'] = gaze([0, 1, 0], -math.radians(28))
    M['gazeU'] = gaze([1, 0, 0], -math.radians(20))
    M['gazeD'] = gaze([1, 0, 0], math.radians(22))
    fwm = np.clip((V2[:, 1] - 1.47) / .05, 0, 1) * np.clip((YC + .03 - V2[:, 1]) / .05, 0, 1) * np.clip((V2[:, 2] + .03) / .05, 0, 1)  # cheeks + jaw, not the cranium (hair fits)
    M['faceWide'] = np.stack([V2[:, 0] * .09 * fwm, 0 * V2[:, 0], 0 * V2[:, 0]], 1)
    lm = dict(eyes=[(e[0], e[1]) for e in eyes], mouth_y=my, mouth_z=mzf, nskin=len(Vs))
    return Part(V2, F2, W2, mat2, 'head'), M, lm


def head_proxy(target_tris=6000):
    """our reduced head topology (computed once in Blender, cached): decimate the MH head skin with the face protected, then
    map every kept vertex to a triangle of the MH mesh (barycentric, like a MakeHuman proxy) so identity + expression
    targets transfer: V_proxy = Σ w_k · V_mh[i_k] + offset · normal. → dict(F (m,3), idx (n,3), w (n,3), off (n,))"""
    p = os.path.join(CACHE, 'headproxy_v4_%d.npz' % target_tris)
    if os.path.exists(p):
        d = np.load(p)
        return {k: d[k] for k in d.files}
    import bpy, bmesh
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    B = base()
    bb = base_body(False)
    P = bb['P']
    Fb = B['f'][B['g'] == 'body']
    hm = head_region(P, Fb)
    vids, Fs = submesh(Fb, hm)
    V = P[vids]
    T = tris(Fs)
    clear_scene()
    me = bpy.data.meshes.new('h')
    me.from_pydata(b(V).tolist(), [], Fs.tolist())
    ob = bpy.data.objects.new('h', me)
    bpy.context.scene.collection.objects.link(ob)
    # protect: face front (eyes, nose, mouth, ears) → vertex group weight 1
    vg = ob.vertex_groups.new(name='keep')
    hy = V[:, 1] - YC
    face = ((V[:, 2] > .035) & (hy < .045) & (hy > -.11)) | (abs(V[:, 0]) > .066) & (hy > -.06) & (hy < .03)
    for i in np.nonzero(face)[0]:
        vg.add([int(i)], 1.0, 'REPLACE')
    for i in np.nonzero(~face)[0]:
        vg.add([int(i)], .15, 'REPLACE')
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = target_tris / len(T)
    m.vertex_group = 'keep'
    m.vertex_group_factor = 4.0
    m.use_symmetry = True
    m.symmetry_axis = 'X'
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier='d')
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    Vd = np.array([(v.co.x, v.co.z, -v.co.y) for v in bm.verts])
    Fd = np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    tree = BVHTree.FromPolygons([tuple(x) for x in V.tolist()], T.tolist())
    Nn = vnormals(V, Fs)
    idx = np.zeros((len(Vd), 3), np.int64); w = np.zeros((len(Vd), 3)); off = np.zeros(len(Vd))
    for i, q in enumerate(Vd):
        loc, nrm, fi, dist = tree.find_nearest(Vector(q))
        a, b2, c2 = T[fi]
        A_, B_, C_ = V[a], V[b2], V[c2]
        l = np.array(loc)
        v0, v1, v2 = B_ - A_, C_ - A_, l - A_
        d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01
        bv = (d11 * d20 - d01 * d21) / den if den else 0
        cv = (d00 * d21 - d01 * d20) / den if den else 0
        idx[i] = vids[[a, b2, c2]]
        w[i] = [1 - bv - cv, bv, cv]
        off[i] = (q - l) @ np.array(nrm)
    np.savez(p, F=Fd, idx=idx, w=w, off=off)
    log('head proxy', len(Vd), 'verts', len(Fd), 'tris')
    return dict(F=Fd, idx=idx, w=w, off=off)


def proxy_apply(X, pr):
    """MH-indexed per-vertex array (positions or deltas) → proxy vertices (barycentric, no offset)"""
    return (X[pr['idx']] * pr['w'][..., None]).sum(1)


def gauss2(nb, ex, ey, cx, cy, wx, wy, symx=True):
    u = nb.math('ABSOLUTE', ex) if symx else ex
    a = nb.mul(nb.sub(u, cx), 1 / wx)
    c = nb.mul(nb.sub(ey, cy), 1 / wy)
    return nb.math('EXPONENT', nb.mul(nb.add(nb.mul(a, a), nb.mul(c, c)), -1.0))


def face_layers(nb, R, co, ex, ey, ez, n_big, n_mid, n_fine):
    """skin of a head: mid Korean tone (P10c tints per person), redness (cheeks, nose, ears, lips), beard shadow + stubble,
    painted brows under the cards, lid lines, under-eye tone, lips, pores + age lines in the bump, scalp shading"""
    ey0, my, mz = R['eye_y'], R['my'], R['mz']
    base = R['col']
    front = nb.smooth(ez, mz - .07, mz - .03)
    col = nb.rgb(base)
    col = nb.mixc(nb.mul(n_big, .35), col, nb.rgb((base[0] * 1.08, base[1] * .97, base[2] * .95)))
    col = nb.mixc(nb.mul(n_mid, .25), col, nb.rgb((base[0] * .93, base[1] * .9, base[2] * .9)))
    red = nb.add(nb.mul(gauss2(nb, ex, ey, .04, ey0 - .03, .018, .02), .55 * R.get('blush', 1)), nb.mul(gauss2(nb, ex, ey, 0, ey0 - .045, .008, .012, False), .4))
    red = nb.mul(red, front)
    ear = nb.smooth(nb.math('ABSOLUTE', ex), .062, .07)
    red = nb.mx(red, nb.mul(ear, .45))
    col = nb.mixc(red, col, nb.rgb((base[0] * 1.12, base[1] * .78, base[2] * .76)))
    # under-eye: slightly darker / cooler
    ue = nb.mul(gauss2(nb, ex, ey, .032, ey0 - .013, .013, .006), front)
    col = nb.mixc(nb.mul(ue, .35), col, nb.rgb((base[0] * .82, base[1] * .74, base[2] * .76)))
    # beard shadow + stubble (men): jaw · chin · upper lip, fading up the cheeks
    if R.get('beard', 0) > 0:
        bz = nb.mul(nb.smooth(ey, my + .02, my + .002), nb.smooth(ez, -.03, .0))
        lip_gap = nb.sub(1.0, nb.mul(nb.smooth(nb.math('ABSOLUTE', nb.sub(ey, my)), .011, .006), nb.smooth(nb.math('ABSOLUTE', ex), .03, .022)))
        ul = nb.mul(nb.smooth(nb.math('ABSOLUTE', nb.sub(ey, my + .014)), .009, .004), nb.smooth(nb.math('ABSOLUTE', ex), .03, .02))
        chin_neck = nb.smooth(ey, my - .085, my - .06)
        beard = nb.mul(nb.mul(nb.mx(bz, ul), lip_gap), chin_neck)
        dots = nb.smooth(nb.voronoi(co, 2200, 'F1', 1.0), .25, .1)
        bmask = nb.mul(beard, R['beard'])
        col = nb.mixc(nb.mul(bmask, .55), col, nb.rgb((base[0] * .62, base[1] * .64, base[2] * .7)))
        col = nb.mixc(nb.mul(nb.mul(bmask, dots), .6), col, nb.rgb((.03, .028, .026)))
    # painted brows (cards add the volume), hair-direction strokes
    bx = nb.math('ABSOLUTE', ex)
    arch = nb.add(ey0 + R.get('brow_dy', .021), nb.mul(nb.math('POWER', nb.mul(nb.sub(bx, .03), 1 / .022), 2.0), -.004))
    brow = nb.mul(nb.mul(nb.smooth(nb.math('ABSOLUTE', nb.sub(ey, arch)), R.get('brow_w', .0042), .0018), nb.mul(nb.smooth(bx, .009, .014), nb.smooth(bx, .056, .048))), front)
    strokes = nb.smooth(nb.noise(nb.comb(nb.mul(ex, 900.0), nb.mul(ey, 220.0), 0.0), 1.0, 2, .5), .35, .6)
    col = nb.mixc(nb.mul(brow, nb.add(.3, nb.mul(strokes, .3))), col, nb.rgb(R.get('hair', (.02, .017, .015))))
    # lid line + double-lid crease, lash line
    for (cen, r) in R['eyes']:
        sgn = 1 if cen[0] > 0 else -1
        d = nb.math('SQRT', nb.add(nb.add(nb.math('POWER', nb.sub(ex, cen[0]), 2.0), nb.math('POWER', nb.sub(ey, cen[1]), 2.0)), nb.math('POWER', nb.sub(ez, cen[2]), 2.0)))
        rim = nb.mul(nb.smooth(d, r * 1.35, r * 1.08), nb.smooth(ez, cen[2] + r * .2, cen[2] + r * .5))
        col = nb.mixc(nb.mul(rim, .16), col, nb.rgb((base[0] * .75, base[1] * .64, base[2] * .64)))
    # lips
    lx = nb.math('ABSOLUTE', ex)
    lw = nb.smooth(lx, R.get('lip_w', .025), R.get('lip_w', .025) - .006)
    up = nb.mul(nb.smooth(ey, my + .0085, my + .006), nb.smooth(ey, my - .0005, my + .001))
    lo = nb.mul(nb.smooth(ey, my - .0115, my - .008), nb.smooth(ey, my + .0005, my - .0005))
    lips = nb.mul(nb.mul(nb.mx(up, lo), lw), nb.smooth(ez, mz - .02, mz - .008))
    col = nb.mixc(nb.mul(lips, .85), col, nb.rgb(R.get('lip', (base[0] * .95, base[1] * .55, base[2] * .55))))
    # scalp under the hair (dark roots / buzz-cut stubble), from the per-vertex hair mask 'hm' the head builder writes
    if R.get('scalp', 0):
        at = nb.new('ShaderNodeAttribute', attribute_name='hm').outputs['Fac']
        sc = nb.mul(nb.smooth(at, .05, .6), R['scalp'])
        sd = nb.smooth(nb.voronoi(co, 2600, 'F1', 1.0), .3, .1)
        col = nb.mixc(nb.mul(sc, .45), col, nb.rgb((base[0] * .6, base[1] * .58, base[2] * .6)))
        col = nb.mixc(nb.mul(nb.mul(sc, sd), .5), col, nb.rgb(R.get('hair', (.02, .017, .015))))
    # bump: pores, fine wrinkles; age: forehead lines, crow's feet
    pores = nb.voronoi(co, 1500, 'F1', 1.0)
    h = nb.add(nb.mul(pores, .5), nb.mul(n_fine, .25))
    age = R.get('age_lines', .3)
    fl = nb.mul(nb.mul(nb.math('SINE', nb.mul(nb.add(ey, nb.mul(n_mid, .004)), 2 * math.pi / .0065)), nb.mul(nb.smooth(ey, ey0 + .025, ey0 + .035), nb.smooth(ey, ey0 + .07, ey0 + .055))), nb.mul(front, age))
    cf = nb.mul(nb.math('SINE', nb.mul(nb.add(nb.mul(ey, 1.0), nb.mul(nb.math('ABSOLUTE', ex), .4)), 2 * math.pi / .004)), nb.mul(gauss2(nb, ex, ey, .058, ey0, .008, .01), age))
    h = nb.add(h, nb.mul(nb.add(fl, cf), 1.2))
    rough = nb.add(nb.add(.56, nb.mul(nb.sub(n_mid, .5), .14)), nb.mul(lips, -.12))
    tz = nb.mul(nb.add(gauss2(nb, ex, ey, 0, ey0 - .03, .01, .02, False), gauss2(nb, ex, ey, 0, ey0 + .04, .03, .02, False)), front)
    rough = nb.sub(rough, nb.mul(tz, .12))
    return h, col, rough


def eye_layers(nb, R, ex, ey, ez, n_fine):
    """eyeball: sclera with pink corners + veins, dark-brown iris with fibres, pupil, limbal ring (both eyes via |x|)"""
    (cen, r) = R['eyes'][0]
    u = nb.sub(nb.math('ABSOLUTE', ex), abs(cen[0]))
    v = nb.sub(ey, cen[1])
    w = nb.sub(ez, cen[2])
    rad = nb.math('SQRT', nb.add(nb.mul(u, u), nb.mul(v, v)))
    front = nb.smooth(w, r * .5, r * .8)
    iris_r, pup_r = r * .56, r * .2
    iris = nb.mul(nb.smooth(rad, iris_r + .0004, iris_r - .0003), front)
    pup = nb.mul(nb.smooth(rad, pup_r + .0003, pup_r - .0002), front)
    ang = nb.math('ARCTAN2', v, u)
    fib = nb.noise(nb.comb(nb.mul(ang, 6.0), nb.mul(rad, 900.0), 0.0), 1.0, 3, .6)
    scl = nb.mixc(nb.smooth(nb.math('ABSOLUTE', u), r * .3, r * .9), nb.rgb((.5, .47, .44)), nb.rgb((.47, .35, .32)))
    veins = nb.mul(nb.smooth(nb.noise(nb.comb(nb.mul(ang, 4.0), nb.mul(rad, 300.0), 0.0), 1.0, 6, .7), .62, .7), nb.smooth(rad, r * .55, r * .9))
    scl = nb.mixc(nb.mul(veins, .5), scl, nb.rgb((.55, .2, .18)))
    ir = nb.mixc(fib, nb.rgb((.035, .02, .012)), nb.rgb((.11, .065, .03)))
    ir = nb.mixc(nb.smooth(rad, iris_r * .7, iris_r * .98), ir, nb.rgb((.02, .013, .009)))
    col = nb.mixc(iris, scl, ir)
    col = nb.mixc(pup, col, nb.rgb((.004, .004, .004)))
    h = nb.mul(nb.mul(nb.smooth(rad, iris_r, iris_r * .9), front), -.6)
    rough = nb.mixf(front, .2, .04)
    return h, col, rough


# ───────────────────────── head assembly: brows, hair, UVs, export ─────────────────────────
def _near3(Q, X):
    """3 nearest X (2D xy) for each Q → idx (n,3), inverse-distance weights (n,3)"""
    d = ((Q[:, None, :2] - X[None, :, :2]) ** 2).sum(-1)
    idx = np.argsort(d, 1)[:, :3]
    dd = np.sqrt(np.take_along_axis(d, idx, 1)) + 1e-5
    w = 1 / dd
    return idx, w / w.sum(1, keepdims=True)


def brow_cards(V, nskin, Fs, lm, spec, cols=9):
    """eyebrow alpha cards: per side `cols` columns × 3 rows following the brow arch, 1.2 mm over the skin; attached to the
    skin through the 3 nearest skin vertices (front faces) so identity + morphs carry them. → V (n,3), F, idx, w, uv"""
    Vs = V[:nskin]
    Ns = vnormals(Vs, Fs)
    ey = np.mean([e[0][1] for e in lm['eyes']])
    ex = np.mean([abs(e[0][0]) for e in lm['eyes']])
    front = np.nonzero(Ns[:, 2] > .3)[0]
    dy, bw = spec.get('brow_dy', .021), spec.get('brow_w', 1.0)
    Q, uv = [], []
    for sg in (1, -1):
        for i in range(cols):
            t = i / (cols - 1)
            x = ex - .021 + .047 * t
            arch = ey + dy + .005 * (1 - ((t - .55) / .5) ** 2) - .003 * max(0, t - .75) / .25 * spec.get('brow_drop', 1)
            hw = (.0048 - .0026 * t) * bw
            for j in range(3):
                Q.append([sg * x, arch + (j - 1) * hw, 0]); uv.append([t, j / 2])
    Q = np.array(Q)
    idx, w = _near3(Q, Vs[front])
    idx = front[idx]
    P = (Vs[idx] * w[..., None]).sum(1)
    Nn = (Ns[idx] * w[..., None]).sum(1)
    Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
    P = P + Nn * .0012
    F = []
    for s in range(2):
        o = s * cols * 3
        for i in range(cols - 1):
            for j in range(2):
                a, b2, c2, d2 = o + i * 3 + j, o + (i + 1) * 3 + j, o + (i + 1) * 3 + j + 1, o + i * 3 + j + 1
                F += [[a, b2, c2], [a, c2, d2]] if s == 0 else [[a, c2, b2], [a, d2, c2]]
    return P, np.array(F), idx, w, np.array(uv)


HAIR = {  # style → (hairline offsets above the eye line by |azimuth| table, thickness top/sides/back, length below the ear, extras)
    'cap': dict(hl=[(0, .058), (.8, .045), (1.25, -.005), (1.7, -.015), (2.3, -.05), (3.2, -.058)], top=.0022, side=.0018, back=.0018),
    'buzz': dict(hl=[(0, .058), (.8, .045), (1.25, -.008), (1.7, -.018), (2.3, -.052), (3.2, -.06)], top=.005, side=.0032, back=.0032),
    'crop': dict(hl=[(0, .056), (.8, .044), (1.25, -.008), (1.7, -.018), (2.3, -.052), (3.2, -.06)], top=.013, side=.0045, back=.004),
    'side': dict(hl=[(0, .052), (.8, .042), (1.25, -.01), (1.7, -.02), (2.3, -.055), (3.2, -.062)], top=.017, side=.006, back=.0055, part=.022, fringe=.006),
    'older': dict(hl=[(0, .072), (.45, .078), (.8, .05), (1.25, -.008), (1.7, -.018), (2.3, -.05), (3.2, -.058)], top=.007, side=.004, back=.004),
    'bob': dict(hl=[(0, .056), (.8, .04), (1.25, -.06), (1.7, -.085), (2.3, -.09), (3.2, -.09)], top=.018, side=.012, back=.014, flare=.25, fringe=.004, ear=1),
    'back': dict(hl=[(0, .057), (.8, .043), (1.25, -.012), (1.7, -.03), (2.3, -.062), (3.2, -.07)], top=.007, side=.0045, back=.006, ear=1),
    'perm': dict(hl=[(0, .055), (.8, .04), (1.25, -.03), (1.7, -.05), (2.3, -.065), (3.2, -.07)], top=.024, side=.018, back=.02, flare=.12, ear=1, curl=.004),
}


def hair_mask(V, Fs, lm, style):
    """skin faces under the hair (proxy topology) + per-vertex hairline distance (m, + inside)"""
    S = HAIR[style]
    ey = np.mean([e[0][1] for e in lm['eyes']])
    c = V[Fs].mean(1)
    def hl(P):
        az = np.abs(np.arctan2(P[:, 0], P[:, 2] - .0))
        tb = np.array(S['hl'])
        return ey + np.interp(az, tb[:, 0], tb[:, 1])
    dv = V[:, 1] - hl(V)
    m = c[:, 1] > hl(c) - .012  # shell reaches 1.2 cm past the hairline: the alpha iso-line (not the triangle edge) draws it
    if not S.get('ear'):  # short men's cuts: ears stay free
        ear = (abs(c[:, 0]) > .066) & (c[:, 2] > -.035) & (c[:, 2] < .025) & (c[:, 1] < ey + .012)
        m &= ~ear
    return m, dv


def hair_build(V, Fs, nskin, lm, style, name='hair'):
    """strand-shell hair over the head skin (proxy topology): region from the hairline table, thickness profile (top / sides /
    back), side part, fringe, flare below the ears for long cuts; edge verts thin out (alpha fade baked from vertex attr).
    → Part (mat 0) with attr 'e' (0 at the hairline … 1 inside) in Part.extra"""
    S = HAIR[style]
    Vs = V[:nskin]
    m, dv = hair_mask(Vs, Fs, lm, style)
    vids, F = submesh(Fs, m)
    X = Vs[vids]
    N = vnormals(Vs, Fs)[vids]
    ey = np.mean([e[0][1] for e in lm['eyes']])
    top = np.clip((X[:, 1] - (ey + .03)) / .06, 0, 1)
    back = np.clip(-X[:, 2] / .06, 0, 1) * (1 - top)
    th = S['side'] + (S['top'] - S['side']) * top + (S['back'] - S['side']) * back
    if S.get('part'):
        th += S['part'] * np.clip((X[:, 0] + .02) / .05, 0, 1) * top * .3  # volume swept to the right of a left part
    if S.get('fringe'):
        th += S['fringe'] * np.clip((X[:, 2] - .04) / .03, 0, 1) * top
    if S.get('flare'):
        th += S['flare'] * np.clip((ey - .02 - X[:, 1]), 0, None)
    # hairline distance (graph-free: height above the line, scaled) → edge factor; thickness fades to ~1 mm at the edge
    rng = np.random.default_rng(int(abs(X[:, 0].sum()) * 1e4) % 9973)
    def field(Q, f, k=4):  # smooth random field ≈ ±1 (sum of random plane waves)
        d = rng.normal(size=(k, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; ph = rng.uniform(0, 6.28, k)
        return np.sin(Q @ d.T * f + ph).sum(1) / np.sqrt(k / 2)
    e = np.clip((dv[vids] + .002 + .006 * field(X, 230)) / .014, 0, 1)  # broken hairline (tufts and gaps, not a drawn line)
    th = th * (1 + .35 * np.clip(field(X, 75), -1.5, 1.5) * np.clip(th / .006, 0, 1))  # clumps: lumpy, not a moulded cap
    th = .0012 + (th - .0012) * (e ** .6)
    H = X + N * th[:, None]
    if S.get('curl'):
        rng = np.random.default_rng(7)
        H = H + N * (np.sin(X[:, 0] * 420 + rng.uniform(0, 6.28)) * np.sin(X[:, 1] * 380) * np.sin(X[:, 2] * 400))[:, None] * S['curl'] * e[:, None]
    lps = boundary(F)
    bl = np.unique(np.concatenate([np.array(l) for l in lps])) if lps else np.zeros(0, int)
    mv = np.ones(len(H), bool); mv[bl] = False
    H = laplace(H, F, movable=mv, it=6, lam=.5, mu=-.53)
    if S['top'] >= .007:  # loose outer strand shell: alpha-tested strands over the body of the hair → broken, see-through silhouette
        n = len(H)
        Nh = vnormals(H, F)
        fz = (.003 + .004 * top) * (1 + .5 * np.abs(field(X, 140))) * np.clip(e * 1.5, 0, 1)
        H = np.concatenate([H, H + Nh * fz[:, None]])
        F = np.concatenate([F, F + n])
        e = np.concatenate([e, e * .7])
    W = np.zeros((len(H), 18)); W[:, 4] = 1
    p = Part(H, F, W, 0, name)
    p.extra = dict(e=e)
    return p


def bun_build():
    """hair_bun (pm bit 4): coiled bun at the back of the head (ellipsoid + coil ridges) with a short tail of hair into it"""
    seg, ring = 20, 12
    V, F = [], []
    for i in range(ring + 1):
        th = math.pi * i / ring
        for j in range(seg):
            ph = 2 * math.pi * j / seg
            V.append([math.sin(th) * math.cos(ph), math.cos(th), math.sin(th) * math.sin(ph)])
    V = np.array(V)
    for i in range(ring):
        for j in range(seg):
            F.append([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j])
    ang = np.arctan2(V[:, 2], V[:, 0])
    coil = 1 + .06 * np.sin(ang * 3 + V[:, 1] * 9)
    V = V * coil[:, None] * np.array([.036, .03, .026]) + np.array([0, YC - .005, -.112])
    W = np.zeros((len(V), 18)); W[:, 4] = 1
    p = Part(V, tris(np.array(F)), W, 0, 'hair_bun')
    p.extra = dict(e=np.ones(len(V)))
    return p


def balaclava_build(V, Fs, nskin, lm, off=.0035, name='balaclava'):
    """knit balaclava over the whole head skin except an eye opening (mask kind): shell + rolled opening rim"""
    Vs = V[:nskin]
    ey = np.mean([e[0][1] for e in lm['eyes']])
    ex = np.mean([abs(e[0][0]) for e in lm['eyes']])
    c = Vs[Fs].mean(1)
    hole = (c[:, 2] > .03) & (abs(c[:, 0]) < ex + .03) & (abs(c[:, 1] - ey) < .017)
    m = ~hole & (neck_k(c) > NECK_CUT - .01)
    vids, F = submesh(Fs, m)
    X = Vs[vids]
    N = vnormals(Vs, Fs)[vids]
    H = X + N * off
    H = laplace(H, F, it=8, lam=.5, mu=-.53)  # knit bridges the nose / lips hollows
    W = np.zeros((len(H), 18)); W[:, 4] = 1
    low = H[:, 1] < NECK_CUT + .03
    W[low, 4] = .5; W[low, 3] = .5
    p = Part(H, F, W, 0, name)
    p.extra = dict(e=np.ones(len(H)))
    return p


def hair_layers(nb, R, co, ex, ey, ez, n_mid, n_fine):
    """strand shells: strands radiate from the crown (polar coords), clumps, root darkening, grey for age; alpha = strands that
    thin out toward the hairline (vertex attr 'e': 0 at the edge, 1 inside)"""
    cx, cy, cz = R.get('crown', (0.0, YC + .085, -.035))
    dx, dy, dz = nb.sub(ex, cx), nb.sub(ey, cy), nb.sub(ez, cz)
    az = nb.math('ARCTAN2', dx, dz)
    rr = nb.math('SQRT', nb.add(nb.add(nb.mul(dx, dx), nb.mul(dy, dy)), nb.mul(dz, dz)))
    pol = nb.math('ARCCOSINE', nb.math('MINIMUM', nb.math('MAXIMUM', nb.math('DIVIDE', dy, nb.add(rr, 1e-4)), -1.0), 1.0))
    sp = nb.math('SINE', pol)
    q = nb.comb(nb.mul(nb.mul(az, sp), R.get('freq', 260.0)), nb.mul(pol, 9.0), 0.0)
    st = nb.noise(q, 1.0, 3, .6)
    clump = nb.noise(nb.comb(nb.mul(nb.mul(az, sp), 28.0), nb.mul(pol, 2.0), 0.0), 1.0, 2, .5)
    hc = R.get('hair', (.02, .017, .015))
    col = nb.mixc(nb.mul(st, .7), nb.rgb([c * .55 for c in hc]), nb.rgb([c * 2.4 + .004 for c in hc]))
    col = nb.mixc(nb.mul(clump, .4), col, nb.rgb([c * .7 for c in hc]))
    if R.get('grey', 0):
        g = nb.mul(nb.smooth(n_fine, .3, .7), R['grey'])
        col = nb.mixc(g, col, nb.rgb((.32, .31, .3)))
    at = nb.new('ShaderNodeAttribute', attribute_name='e').outputs['Fac']
    alpha = nb.smooth(nb.sub(st, nb.mul(nb.sub(1.0, at), .9)), .18, .3)
    col = nb.mixc(nb.mul(nb.sub(1.0, at), .6), col, nb.rgb([c * .5 for c in hc]))
    h = nb.add(nb.mul(st, .7), nb.mul(clump, .3))
    rough = nb.add(.55, nb.mul(st, .12))
    return h, col, rough, alpha


HEAD_REC = ['face', 'eye', 'teeth', 'tongue', 'lash', 'brow', 'knit']  # Part mat ids of a head
HEAD_OUT = {'face': 'skin_head', 'eye': 'eye', 'teeth': 'eye', 'tongue': 'eye', 'lash': 'lash', 'brow': 'lash', 'knit': 'cloth_balaclava'}
CELLS = {'skin': (0, 0, .86, 1.0), 'skin_face': (.0, .0, .6, .6), 'skin_l': (.0, .61, .39, .39), 'skin_r': (.4, .61, .39, .39), 'eye': (.86, .86, .14, .14), 'mouth': (.86, .72, .14, .14), 'lash': (.86, .58, .14, .14), 'brow': (.86, .44, .14, .14)}
TONE = (.44, .305, .23)  # mid Korean skin tone (P10c tints per person from X[0].z)


def head_full(spec, lod=0):
    """head Part (skin + eyes + mouth + lashes + brow cards [+ balaclava]) with morphs, landmarks, brow uv, hair mask per vertex"""
    female = spec.get('female', False)
    part, M, lm = head_build(spec, female, ptris=2400 if lod else 6000, lod=lod)
    ns = lm['nskin']
    nF = int((part.mat == 0).sum())
    Fs = part.F[:nF]
    lm['Fs'] = Fs
    extra_uv = None
    if not lod:
        BV, BF, bi, bw, buv = brow_cards(part.V, ns, Fs, lm, spec)
        o = len(part.V)
        Wb = (part.W[bi] * bw[..., None]).sum(1)
        part = Part(np.concatenate([part.V, BV]), np.concatenate([part.F, BF + o]), np.concatenate([part.W, Wb]), np.concatenate([part.mat, np.full(len(BF), 5)]), part.name)
        for k in M:
            M[k] = np.concatenate([M[k], (M[k][bi] * bw[..., None]).sum(1)])
        extra_uv = (o, buv)
    hm = np.zeros(len(part.V))
    if spec.get('hair'):
        _, dv = hair_mask(part.V[:ns], Fs, lm, spec['hair'])
        hm[:ns] = np.clip((dv + .004) / .012, 0, 1)
    if spec.get('mask'):
        bp = balaclava_build(part.V, Fs, ns, lm)
        c = part.V[Fs].mean(1)
        ey = np.mean([e[0][1] for e in lm['eyes']]); ex = np.mean([abs(e[0][0]) for e in lm['eyes']])
        hole = (c[:, 2] > .03) & (abs(c[:, 0]) < ex + .03) & (abs(c[:, 1] - ey) < .017)
        cover = ~hole & (neck_k(c) > NECK_CUT - .01)
        vids, _ = submesh(Fs, cover)
        o = len(part.V)
        keepF = np.ones(len(part.F), bool); keepF[:nF] = ~cover  # skin under the knit is dropped (no poke-through, fewer tris)
        lm['cover'] = cover
        part = Part(np.concatenate([part.V, bp.V]), np.concatenate([part.F[keepF], bp.F + o]), np.concatenate([part.W, bp.W]), np.concatenate([part.mat[keepF], np.full(len(bp.F), 6)]), part.name)
        for k in M:
            M[k] = np.concatenate([M[k], M[k][vids]])
        hm = np.concatenate([hm, np.zeros(len(bp.V))])
        lm['keepF'] = keepF
    return part, M, lm, extra_uv, hm


def head_uv(ob, part, lm, extra_uv, cache=True):
    """per-face-corner UVs of the LOD0 head topology (identical for every head → cached): skin smart-projected into the big
    cell, eyes planar (both eyes share texels), mouth / lashes smart-projected into small cells, brow cards analytic"""
    import bpy
    me = ob.data
    nF = len(part.F)
    key = os.path.join(CACHE, 'headuv_v20_%d.npz' % nF)
    if cache and os.path.exists(key):
        return np.load(key)['uv']
    mat = part.mat
    cF = part.V[part.F].mean(1)
    T = part.V[part.F]; nz = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); nz = nz[:, 2] / (np.linalg.norm(nz, axis=1) + 1e-12)
    front = (mat == 0) & (cF[:, 2] > .052) & (nz > .2) & (cF[:, 1] > 1.5 + .5 * np.maximum(np.abs(cF[:, 0]) - .03, 0)) & (cF[:, 1] < 1.725) & (np.abs(cF[:, 0]) < .058)  # the face gets ~45 % of the skin texels
    # hidden skin (eye sockets behind the balls, inner lips, nostrils) would overlap the outer face in the spherical projection
    from mathutils.bvhtree import BVHTree
    fi = np.where(front)[0]
    tree = BVHTree.FromPolygons([tuple(map(float, v)) for v in part.V], [tuple(map(int, f)) for f in part.F[fi]])
    ctr = np.array([0, 1.615, -.045])
    hid_ = np.zeros(len(fi), bool)
    for k, c in enumerate(cF[fi]):
        dvec = (c - ctr) / np.linalg.norm(c - ctr)
        hid_[k] = tree.ray_cast(tuple(map(float, c + dvec * .0008)), tuple(map(float, dvec)), .06)[0] is not None
    Nf = np.cross(T[fi, 1] - T[fi, 0], T[fi, 2] - T[fi, 0]); Nf /= np.linalg.norm(Nf, axis=1)[:, None] + 1e-12
    Dv = cF[fi] - ctr; Dv /= np.linalg.norm(Dv, axis=1)[:, None]
    hid_ |= (Nf * Dv).sum(1) < .3  # inner lips / socket walls run along the projection rays (they fold over the face)
    Vf = part.V[np.unique(part.F[fi])]; gx, gy = np.floor(Vf[:, 0] / .002).astype(int), np.floor(Vf[:, 1] / .002).astype(int)
    zmax = {}
    for a_, b_, z_ in zip(gx, gy, Vf[:, 2]):
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                zmax[(a_ + i, b_ + j)] = max(zmax.get((a_ + i, b_ + j), -1), z_)
    hid_ |= np.array([c[2] < zmax.get((int(np.floor(c[0] / .002)), int(np.floor(c[1] / .002))), -1) - .01 for c in cF[fi]])  # mouth roof / sockets behind the lips and lids
    front[fi[hid_]] = False
    fi = np.where(front)[0]  # what still overlaps in the projection (folds at the jaw line) → the inner face leaves the island
    Pq = part.V[part.F[fi]] - ctr
    G = np.stack([np.arctan2(Pq[..., 0], Pq[..., 2]), np.arctan2(Pq[..., 1], np.hypot(Pq[..., 0], Pq[..., 2]))], -1)
    Dq = np.linalg.norm(Pq, axis=2)
    lo_ = G.reshape(-1, 2).min(0); res = 900
    G = (G - lo_) / (G.reshape(-1, 2).max(0) - lo_).max() * res
    zb = np.full((res + 2, res + 2), -1.0); ib = np.full((res + 2, res + 2), -1)
    px = []
    for k in range(len(fi)):
        a, b_, c_ = G[k]
        x0, y0 = np.floor(G[k].min(0)).astype(int); x1, y1 = np.ceil(G[k].max(0)).astype(int)
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        den = (b_[1] - c_[1]) * (a[0] - c_[0]) + (c_[0] - b_[0]) * (a[1] - c_[1])
        if abs(den) < 1e-12:
            px.append(None); continue
        l1 = ((b_[1] - c_[1]) * (xs - c_[0]) + (c_[0] - b_[0]) * (ys - c_[1])) / den
        l2 = ((c_[1] - a[1]) * (xs - c_[0]) + (a[0] - c_[0]) * (ys - c_[1])) / den
        l3 = 1 - l1 - l2
        ins = (l1 >= -1e-6) & (l2 >= -1e-6) & (l3 >= -1e-6)
        X_, Y_ = np.floor(xs[ins]).astype(int), np.floor(ys[ins]).astype(int)
        dep = l1[ins] * Dq[k, 0] + l2[ins] * Dq[k, 1] + l3[ins] * Dq[k, 2]
        px.append((X_, Y_, dep))
        for xx, yy, dd in zip(X_, Y_, dep):
            if dd > zb[yy, xx]:
                zb[yy, xx] = dd; ib[yy, xx] = k
    lose = np.zeros(len(fi), bool)
    for k, q in enumerate(px):
        if q is not None and len(q[0]):
            X_, Y_, dep = q
            lose[k] = ((ib[Y_, X_] != k) & (zb[Y_, X_] > dep + .002)).any()
    front[fi[lose]] = False
    groups = [(front, 'skin_face', True), ((mat == 0) & ~front & (cF[:, 0] > 0), 'skin_l', True), ((mat == 0) & ~front & (cF[:, 0] <= 0), 'skin_r', True), ((2, 3), 'mouth', True), ((4,), 'lash', True)]
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    UV = np.zeros((nF, 3, 2))
    mat = part.mat
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.scene.objects:
        o.select_set(o == ob)
    for mids, cell, uni in groups:
        sel = mids if isinstance(mids, np.ndarray) else np.isin(mat, mids)
        if not sel.any():
            continue
        bpy.ops.object.mode_set(mode='OBJECT')
        me.polygons.foreach_set('select', sel)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_mode(type='FACE')
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        a = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', a)
        g = a.reshape(nF, 3, 2)[sel]
        if cell == 'skin_face':  # one spherical-projected island around the face centre → no seams, fills its cell
            P = part.V[part.F[sel]] - np.array([0, 1.615, -.045])
            g = np.stack([np.arctan2(P[..., 0], P[..., 2]), np.arctan2(P[..., 1], np.hypot(P[..., 0], P[..., 2]))], -1)
        lo, hi = g.reshape(-1, 2).min(0), g.reshape(-1, 2).max(0)
        u0, v0, du, dv = CELLS[cell]
        sc = np.array([du, dv]) / (hi - lo)
        if uni:
            sc[:] = sc.min()
        UV[sel] = (g - lo) * sc * .985 + np.array([u0, v0]) + .0005
    # eyes: planar front projection around each eye centre
    sel = mat == 1
    if sel.any():
        P = part.V[part.F[sel]]
        u0, v0, du, dv = CELLS['eye']
        cen = np.array([e[0] for e in lm['eyes']]); r = np.mean([e[1] for e in lm['eyes']])
        side = np.where(P[..., 0].mean(1) > 0, 0, 1)
        c = cen[side][:, None, :]
        UV[sel, :, 0] = u0 + du * (.5 + (np.abs(P[..., 0]) - np.abs(c[..., 0])) / (2.3 * r))
        UV[sel, :, 1] = v0 + dv * (.5 + (P[..., 1] - c[..., 1]) / (2.3 * r))
    if extra_uv is not None:
        o, buv = extra_uv
        sel = mat == 5
        u0, v0, du, dv = CELLS['brow']
        q = buv[part.F[sel] - o]
        UV[sel] = np.array([u0, v0]) + q * np.array([du, dv]) * .97 + .002
    if cache:
        np.savez(key, uv=UV)
    return UV


def set_uv(ob, UV):
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    me.uv_layers[0].data.foreach_set('uv', UV.reshape(-1).astype(np.float32))


def set_attr(ob, name, val):
    me = ob.data
    at = me.color_attributes.new(name=name, type='FLOAT_COLOR', domain='POINT')
    c = np.repeat(np.asarray(val, np.float32)[:, None], 4, 1); c[:, 3] = 1
    at.data.foreach_set('color', c.ravel())


def add_keys(ob, part, M):
    if not M:
        return
    ob.shape_key_add(name='Basis')
    for k in MORPHS + ['bulk']:
        if k in M:
            kb = ob.shape_key_add(name=k, from_mix=False)
            kb.data.foreach_set('co', b(part.V + M[k]).ravel().astype(np.float32))


def transfer_uv(dst, src):
    import bpy
    if not dst.data.uv_layers:
        dst.data.uv_layers.new(name='UVMap')
    m = dst.modifiers.new('dt', 'DATA_TRANSFER')
    m.object = src
    m.use_loop_data = True
    m.data_types_loops = {'UV'}
    m.loop_mapping = 'POLYINTERP_NEAREST'
    m.islands_precision = .5
    bpy.context.view_layer.objects.active = dst
    for o in bpy.context.scene.objects:
        o.select_set(o == dst)
    bpy.ops.object.modifier_apply(modifier='dt')


def head_recipes(spec, lm, hid):
    ey = float(np.mean([e[0][1] for e in lm['eyes']]))
    eyes = [(tuple(map(float, e[0])), float(e[1])) for e in lm['eyes']]
    hc = spec.get('hair_col', (.02, .017, .015))
    tone = tuple(np.array(TONE) * np.array(spec.get('tone', (1, 1, 1))))
    R = {}
    R['face_' + hid] = dict(name='face_' + hid, kind='face', out='skin_head', col=tone, eye_y=ey, my=float(lm['mouth_y']), mz=float(lm['mouth_z']), eyes=eyes,
                            beard=spec.get('beard', 0 if spec.get('female') else .5), hair=hc, brow_dy=spec.get('brow_dy', .021), brow_w=.0042 * spec.get('brow_w', 1.0),
                            scalp=spec.get('scalp', .8 if spec.get('hair') in ('buzz', 'cap', 'crop', 'older') else .5), age_lines=spec.get('age_lines', np.clip((spec.get('age', 30) - 22) / 40, .05, 1)),
                            lip_w=.025 if not spec.get('female') else .024, lip=spec.get('lip'), blush=spec.get('blush', 1.0), hs=.3)
    if R['face_' + hid]['lip'] is None:
        del R['face_' + hid]['lip']
    R['eye_' + hid] = dict(name='eye_' + hid, kind='eye', out='eye', col=(.6, .6, .6), eyes=eyes, hs=.2)
    R['teeth_' + hid] = dict(name='teeth_' + hid, kind='teeth', out='eye', col=(.6, .58, .5), my=float(lm['mouth_y']), hs=.1)
    R['tongue_' + hid] = dict(name='tongue_' + hid, kind='tongue', out='eye', col=(.45, .15, .14), hs=.2)
    R['lash_' + hid] = dict(name='lash_' + hid, kind='lash', out='lash', col=hc, hair=hc, hs=.1)
    R['brow_' + hid] = dict(name='brow_' + hid, kind='brow', out='lash', col=hc, hair=hc, cell=CELLS['brow'][:2], brow_dens=spec.get('brow_dens', 1.0), hs=.1)
    R['knit_' + hid] = dict(name='knit_' + hid, kind='knit', out='cloth_balaclava', col=spec.get('knit_col', (.018, .018, .02)), hs=.5)
    return R


_MREF = {}


def share_morphs(sp, part, M, lod):
    """every head of one sex (same topology) uses the first head's morph deltas → char_check shares the accessors (bytes once)"""
    if not M or sp.get('own_morphs'):
        return M
    k = (lod, bool(sp.get('female')), len(part.V))
    if k not in _MREF:
        _MREF[k] = M
        return M
    R = dict(_MREF[k])
    for n in M:
        if n not in R:
            R[n] = M[n]
    return R


def run_heads(fname, heads, extras=(), hair_res=1024):
    """heads: list of spec dicts (id, female, age, mods, beard, hair style, hair_col, grey, res, mask, …) →
    <out>/<fname>.glb with head_<id>, head_<id>_lod1, hair_<id> (+ extras: 'cap' → hair_short_cap, 'bun' → hair_bun,
    'balaclava'). Heads share one UV layout; each head bakes its own base colour; normal + ORM come from the first head of
    each sex (masters; a masked head is its own master); hair / extras share one alpha-tested atlas."""
    import bpy
    A = args()
    out = A['out'] or os.path.join(os.environ.get('S', '/tmp'), 'tmp', 'a5')
    os.makedirs(out, exist_ok=True)
    head_proxy(6000); head_proxy(2400)  # both proxies before the scene exists (a first-time proxy build resets the scene)
    clear_scene()
    root = root_empty(fname)
    ar = rig()
    ar.parent = root
    objs, recs, hobjs, hrecs = {}, {}, [], {}
    built = []
    for sp in heads:
        hid = sp['id']
        part, M, lm, xuv, hm = head_full(sp)
        R = head_recipes(sp, lm, hid)
        recs.update(R)
        mats = [flat_material(n + '_' + hid) for n in HEAD_REC]
        ob = make_obj('head_' + hid, part, mats)
        bind(ob, ar)
        if 'keepF' in lm:
            pf, _, lmf, xf, _ = head_full(dict(sp, mask=False))
            obt = make_obj('_uvtmp', pf, None)
            UV0 = head_uv(obt, pf, lmf, xf)
            bpy.data.objects.remove(obt)
            nb_ = int((part.mat == 6).sum())
            UV = np.concatenate([UV0[lm['keepF']], UV0[:len(lm['Fs'])][lm['cover']]])
        else:
            UV = head_uv(ob, part, lm, xuv)
        set_uv(ob, UV)
        set_attr(ob, 'hm', hm)
        M = share_morphs(sp, part, M, 0)
        add_keys(ob, part, M)
        objs[ob.name] = ob
        built.append((sp, ob, part, lm))
        if sp.get('hair'):
            hp = hair_build(part.V, lm['Fs'], lm['nskin'], lm, sp['hair'], 'hair_' + hid)
            hr = 'hairmat_' + hid
            hrecs[hr] = dict(name=hr, kind='hair', out='hair', col=sp.get('hair_col', (.02, .017, .015)), hair=sp.get('hair_col', (.02, .017, .015)), grey=sp.get('grey', 0), hs=.25)
            ho = make_obj('hair_' + hid, hp, [flat_material(hr)])
            set_attr(ho, 'e', hp.extra['e'])
            bind(ho, ar)
            hobjs.append(ho)
        log('head', hid, tri_count(ob), 'tris')
    # extras on the first male / female head
    m0 = next((x for x in built if not x[0].get('female')), built[0])
    f0 = next((x for x in built if x[0].get('female')), None)
    for ex in extras:
        if ex == 'cap':
            sp, ob, part, lm = m0
            hp = hair_build(part.V, lm['Fs'], lm['nskin'], lm, 'cap', 'hair_short_cap')
        elif ex == 'bun':
            hp = bun_build()
        elif ex == 'balaclava':
            sp, ob, part, lm = m0
            hp = balaclava_build(part.V, lm['Fs'], lm['nskin'], lm)
        hr = 'xmat_' + ex
        hrecs[hr] = dict(name=hr, kind='knit' if ex == 'balaclava' else 'hair', out='cloth_balaclava' if ex == 'balaclava' else 'hair',
                         col=(.018, .018, .02) if ex == 'balaclava' else (.02, .017, .015), hair=(.02, .017, .015), hs=.3)
        ho = make_obj(hp.name, hp, [flat_material(hr)])
        set_attr(ho, 'e', hp.extra['e'])
        bind(ho, ar)
        hobjs.append(ho)
    # bake: masters first (all passes), then the other heads' base colour on the master's AO
    masters = {}
    for sp, ob, part, lm in built:
        hid = sp['id']
        key = 'mask_' + hid if sp.get('mask') else ('f' if sp.get('female') else 'm')
        res = 1024
        if A['nobake']:
            continue
        if key not in masters:
            imgs = bake_set([ob], recs, res, 'head_' + hid, spp=1 if A['fast'] else 4, ao_spp=4 if A['fast'] else 24, alpha=True)
            masters[key] = imgs
        else:
            imgs = bake_set([ob], recs, res, 'head_' + hid, passes=('base',), ao=masters[key]['ao'], spp=1 if A['fast'] else 4, alpha=True)
            imgs['orm'], imgs['normal'] = masters[key]['orm'], masters[key]['normal']
        if sp.get('res', 1024) < res:
            imgs['base'].scale(sp['res'], sp['res'])
        assign_finals([ob], recs, imgs, suffix='_' + hid)
    for k, im in masters.items():
        im['normal'].scale(512, 512)
        im['orm'].scale(256, 256)
    # LOD1: own (coarser) proxy topology, UVs transferred from LOD0, same materials
    l1uv = {}
    for sp, ob, part, lm in built:
        hid = sp['id']
        p1, M1, lm1, _, _ = head_full(sp, lod=1)
        ms = {m.name.split('_')[0]: m for m in ob.data.materials}
        mats = []
        for n in HEAD_REC:
            cls = HEAD_OUT[n].split('_')[0]
            mats.append(next((m for m in ob.data.materials if m.name.startswith(HEAD_OUT[n])), ob.data.materials[0]))
        o1 = make_obj('head_' + hid + '_lod1', p1, mats)
        nl = len(o1.data.loops)
        if nl in l1uv:  # one UV layout for every LOD1 head (same proxy topology) → identical vertex splits → shared morphs
            if not o1.data.uv_layers:
                o1.data.uv_layers.new(name='UVMap')
            o1.data.uv_layers[0].data.foreach_set('uv', l1uv[nl])
        else:
            transfer_uv(o1, ob)
            l1uv[nl] = np.zeros(nl * 2, np.float32); o1.data.uv_layers[0].data.foreach_get('uv', l1uv[nl])
        bind(o1, ar)
        M1 = share_morphs(sp, p1, M1, 1)
        add_keys(o1, p1, M1)
        objs[o1.name] = o1
        log('head lod1', hid, tri_count(o1), 'tris')
    if hobjs:
        smart_uv(hobjs, margin=.006)
        if not A['nobake']:
            himgs = bake_set(hobjs, hrecs, hair_res, fname + '_hair', passes=('base', 'orm', 'normal'), spp=1 if A['fast'] else 4, alpha=True)
            himgs['orm'].scale(hair_res // 4, hair_res // 4)
            himgs['normal'].scale(hair_res // 2, hair_res // 2)
            assign_finals(hobjs, hrecs, himgs)
    allo = list(objs.values()) + hobjs
    for o in allo:
        o.parent = ar
    glb = os.path.join(out, fname + '.glb')
    export(root, glb, allo + [ar])
    st = dict(name=fname, res=1024, blender=bpy.app.version_string, skw3=1, tris={o.name: tri_count(o) for o in allo})
    log('tris', st['tris'])
    stats_line(st)
    return objs
