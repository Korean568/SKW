# C1 — realistic clothing folds for the A5 bodies (char_rok / char_nk / char_nko / char_nkf / char_suit).
# A fold = a lens-shaped ridge (or crease) along a polyline in limb-cylinder coordinates (θ around the limb / torso axis,
# y up), placed where real garments fold: knee-back compression arcs, crotch whiskers and seat folds, the bunched stack of
# bloused trousers over the boot tops, inner-elbow crescents, armpit fans, back tension diagonals, blousing and gathers at
# the belt, cuff stacks, pressed creases. Every fold is evaluated twice from the same field:
#   · geometry (low poly, before decimation): geo-fraction of each fold along the normal → the silhouette carries the big ones;
#   · high-res bake mesh (Catmull-Clark ×2 of the body + the rest of the field + micro crumple + pocket flap steps + cuff hems),
#     baked selected-to-active into the body's tangent normal map, plus a fold cavity / ridge mask → AO, base darkening, ridge wear.
# Hooks (char_lib): finish_parts → geo(), run_body → make_hi() / bake_hi(). Off unless a body script calls setup().
import math
import numpy as np
import char_lib as C

SPEC = {}      # recipe name → garment dict(type=top|legs|skirt, ...)
NAMES = []     # material id → recipe name
AX = {}        # (recipe, limb) → (axis fn y → (x, z), radius fn y → r) from the low garment (reused by the hi mesh)
FOLDS = {}     # (recipe, limb, side) → folds
ON = False
ss = C.smoothstep


def setup(recipes, spec):
    global ON
    NAMES[:] = [r['name'] for r in recipes]
    SPEC.clear(); SPEC.update(spec)
    AX.clear(); FOLDS.clear(); REC.clear(); REC.update({r['name']: r for r in recipes})
    for r in recipes:  # painted drape / bend noise of the old recipe would fight the real folds → off on these garments
        if r['name'] in spec:
            r['fold'] = r.get('fold', 1) * .12
            r['bends'] = []
    ON = True
    C.CLOTH = __import__(__name__)


# ───────────────────────── fold library (θ in degrees: limbs 0 front, +90 medial, ±180 back; torso 0 front centre, 90 side, 180 back centre) ─────────────────────────
AK, WK = 2.0, 1.3  # global fold depth / width scale (tuned on the renders: depth ~5–10 mm, width 1–1.5 cm read at 2 m)


def F(pts, w, A, geo=.4, crease=False):
    return dict(pts=np.array(pts, float), w=w * WK, A=A * AK, geo=geo, crease=crease)


def arc(rng, th0, th1, y0, sag, w, A, geo, n=7, wob=.0):
    th = np.linspace(th0, th1, n)
    u = np.linspace(-1, 1, n)
    y = y0 + sag * u ** 2 + wob * np.sin(u * 2.3 + rng.uniform(0, 6))
    return F(np.stack([th, y], 1), w, A, geo)


def line(p0, p1, w, A, geo, bow=0.0, n=5):
    p0, p1 = np.array(p0, float), np.array(p1, float)
    t = np.linspace(0, 1, n)[:, None]
    P = p0 + (p1 - p0) * t
    P[:, 1] += bow * np.sin(np.pi * t[:, 0])
    return F(P, w, A, geo)


def stack(rng, y0, y1, n, A, w=.0075, geo=.7, amp=.016, full=True):
    """bunched cloth (bloused trousers over the boots, cuffs): broken zig-zag rings"""
    out = []
    for i in range(n):
        yi = y0 + (y1 - y0) * (i + .5) / n + rng.uniform(-.004, .004)
        ps = rng.uniform(0, 2 * np.pi)
        a0 = rng.uniform(-180, 180)
        k, sg = 0, rng.choice([-1, 1])
        while k < (360 if full else 180):  # Z-folds: diagonal segments of alternating slope, broken apart
            L = rng.uniform(55, 110)
            th = np.linspace(a0 + k, a0 + k + L, 7)
            u = np.linspace(-1, 1, 7)
            y = yi + sg * amp * rng.uniform(.6, 1.3) * u + .3 * amp * np.sin(np.radians(th) * 3 + ps)
            out.append(F(np.stack([th, y], 1), w * rng.uniform(.85, 1.25), A * rng.uniform(.6, 1.15), geo))
            k += L + rng.uniform(-10, 20); sg = -sg
    return out


def leg_folds(rng, g):
    """trouser leg; g: stack (y0, y1) or None · suit (pressed crease + break) · s (amplitude scale)"""
    s, o = g.get('s', 1.0), []
    j = lambda a: rng.uniform(-a, a)
    kn = g.get('knee', .5)
    for i in range(3):  # knee back: compression arcs (uneven, tilted), ends rising to the sides of the knee pit
        c = 180 + j(15)
        f = arc(rng, c - rng.uniform(35, 60), c + rng.uniform(35, 60), kn - .045 + i * .032 + j(.006), rng.uniform(.006, .016), rng.uniform(.0055, .007), s * rng.uniform(.004, .006), .5)
        f['pts'][:, 1] += np.linspace(-1, 1, len(f['pts'])) * j(.012)
        o.append(f)
    o.append(line((-50 + j(10), kn + .09 + j(.01)), (40 + j(10), kn + .045 + j(.01)), .009, s * .0024, .3, bow=-.006))  # above the knee front: one soft diagonal
    for i in range(3):  # crotch whiskers: from the inseam up and out toward the hip
        o.append(line((rng.uniform(65, 85), .795 + i * .02 + j(.004)), (rng.uniform(-25, -5), .865 + i * .025 + j(.006)), rng.uniform(.0065, .008), s * rng.uniform(.0032, .0042), .4, bow=.008))
    for i in range(3):  # seat folds under the buttock: from the inseam back, down and out
        o.append(line((rng.uniform(110, 125), .805 - i * .012), (rng.uniform(175, 205) + i * 8, .735 - i * .025 + j(.006)), rng.uniform(.007, .009), s * rng.uniform(.003, .004), .4, bow=-.01))
    for th in (rng.uniform(5, 25), rng.uniform(-45, -25)):  # thigh drape (long, shallow, vertical)
        o.append(line((th, .79), (th + j(8), .6 + j(.02)), .014, s * .0024, .6))
    o.append(line((-85 + j(6), .8), (-80 + j(6), .62), .013, s * .002, .5))
    o.append(line((170 + j(10), kn - .09), (175 + j(10), kn - .25), .012, s * .0018, .4))  # calf back
    if g.get('stack'):
        y0, y1 = g['stack']
        o += stack(rng, y0, y1, g.get('nstack', 4), s * g.get('stackA', .0072), amp=g.get('stack_amp', .016))
        for k in range(2):  # twist diagonals from the shin into the stack
            a = rng.uniform(-60, 60)
            o.append(line((a, y1 + .09), (a + rng.choice([-70, 70]), y1 + .01), .009, s * .003, .4, bow=.005))
    if g.get('suit'):  # pressed front crease + the break over the shoe
        o.append(dict(F([(0, .86), (0, .13)], .0028, s * .0016, .0), crease=False, flat=True))
        o.append(dict(F([(180, .7), (180, .13)], .0028, s * .0012, .0), flat=True))
        for i in range(2):
            o.append(arc(rng, -70 + j(8), 70 + j(8), .135 + i * .035 + j(.005), -.012, .0075, s * .004, .5))
    if g.get('pleats'):
        for th in (25, 45):
            o.append(line((th + j(4), .985), (th + j(6), .925), .005, s * .002, .2))
    return o


def sleeve_folds(rng, g):
    s, o = g.get('s', 1.0), []
    j = lambda a: rng.uniform(-a, a)
    for i in range(4):  # inner elbow crescents (opening toward the elbow pit)
        yc = 1.095 + i * .024 + j(.004)
        sag = .012 if yc > 1.13 else -.01
        o.append(arc(rng, 15 - rng.uniform(50, 70), 15 + rng.uniform(50, 70), yc, sag, rng.uniform(.005, .0062), s * rng.uniform(.0038, .005), .4))
    for y_ in (1.115, 1.148):  # elbow back: faint horizontal
        o.append(arc(rng, 180 - 50, 180 + 50, y_ + j(.004), .006, .007, s * .002, .3))
    for a in (45, 98, 140):  # armpit fan down the inner upper arm
        o.append(line((95 + j(6), 1.345), (a + j(8), 1.235 + j(.015)), .0068, s * .0038, .4, bow=.004))
    o.append(line((-70 + j(10), 1.33), (35 + j(10), 1.235), .01, s * .0024, .3, bow=.008))  # upper-arm twist
    o.append(line((-40 + j(10), 1.065), (40 + j(10), .985), .009, s * .0024, .3))  # forearm
    o.append(line((125 + j(10), 1.05), (200 + j(10), .975), .009, s * .002, .3))
    c = g.get('cuff', .9)
    o += stack(rng, c + .028, c + .075, 2, s * .003, w=.006, geo=.4, amp=.006)
    return o


def torso_folds(rng, g):
    """one side of a top (θ 0 front centre → 180 back centre)"""
    s, o = g.get('s', 1.0), []
    j = lambda a: rng.uniform(-a, a)
    for a, y_ in ((55, 1.18), (88, 1.15), (122, 1.17)):  # armpit fan
        o.append(line((90 + j(4), 1.315), (a + j(6), y_ + j(.01)), .0075, s * .004, .4, bow=.004))
    o.append(line((150 + j(5), 1.37), (112 + j(5), 1.25), .01, s * .0032, .3, bow=.006))  # back tension (shoulder blade → armpit)
    o.append(line((162 + j(5), 1.31), (122 + j(5), 1.21), .011, s * .0026, .3, bow=.006))
    o.append(line((42 + j(5), 1.385), (30 + j(5), 1.24), .012, s * .0016, .3))  # chest drape
    o.append(line((62 + j(5), 1.21), (28 + j(5), 1.1), .012, s * .0018, .3, bow=.006))
    yb = g.get('belt')
    if yb:
        for k in range(2):  # blousing over the belt: soft overhang rolls + short vertical gathers
            o.append(arc(rng, k * 92 + j(5), k * 92 + 88 + j(5), yb + .04 + j(.004), j(.006), .011, s * .005, .8, wob=.004))
        a = rng.uniform(4, 12)
        while a < 178:
            o.append(line((a, yb + .03), (a + j(4), yb + rng.uniform(.065, .1)), rng.uniform(.0045, .006), s * rng.uniform(.0022, .0032), .3))
            a += rng.uniform(10, 17)
        for y_ in (yb + .075, yb + .105):  # lower back
            o.append(arc(rng, 130, 180, y_ + j(.005), j(.008), .009, s * .0026, .4))
        if g.get('below'):  # tunic skirt under the belt: gathers fanning out over the hips
            a = rng.uniform(4, 14)
            while a < 176:
                o.append(line((a, yb - .03), (a + j(6), yb - rng.uniform(.09, .15)), rng.uniform(.006, .008), s * rng.uniform(.0025, .0035), .4))
                a += rng.uniform(14, 22)
    elif g.get('below'):  # jacket without a belt: soft drape at the waist and over the hips
        for k in range(3):
            o.append(arc(rng, 20 + k * 55, 60 + k * 55, 1.06 + j(.01), j(.01), .012, s * .0025, .4))
        for a in (30, 75, 120, 160):
            o.append(line((a + j(6), .97), (a + j(8), .87), .009, s * .0022, .4))
    return o


def skirt_folds(rng, g):
    s, o = g.get('s', 1.0), []
    a = rng.uniform(-10, 10)
    while a < 350:
        y0 = rng.uniform(.84, .9)
        o.append(dict(line((a, y0), (a + rng.uniform(-6, 6), .54), rng.uniform(.012, .018), s * rng.uniform(.004, .0065), .75, n=6), taper='down'))
        a += rng.uniform(20, 30)
    return o


# ───────────────────────── evaluation ─────────────────────────
def limb_weights(name, X, W):
    """(n, 5) soft membership: torso · arm L · arm R · leg L · leg R"""
    t = SPEC[name]['type']
    L = np.zeros((len(X), 5))
    if t == 'legs':
        L[:, 3] = ss(-.015, .015, X[:, 0]); L[:, 4] = 1 - L[:, 3]
    elif t == 'skirt':
        L[:, 0] = 1
    else:
        L[:, 1] = W[:, 5:8].sum(1); L[:, 2] = W[:, 8:11].sum(1)
        L[:, 1:3] = np.clip(L[:, 1:3], 0, 1)
        L[:, 0] = np.clip(1 - L[:, 1] - L[:, 2], 0, 1)
    return L


def axes(name, limb, X, sel):
    k = (name, limb)
    if k not in AX:
        if sel.sum() < 30:
            return None
        if limb == 0:
            ax = C.axis_of(X, sel)
            fx = lambda y, ax=ax: (np.zeros_like(np.asarray(y, float)), ax(y)[1])
        else:
            fx = C.axis_of(X, sel)
        Q = X[sel]
        cx, cz = fx(Q[:, 1])
        r = np.hypot(Q[:, 0] - cx, Q[:, 2] - cz)
        ys = np.arange(Q[:, 1].min(), Q[:, 1].max() + .02, .02)
        rr = np.array([np.median(r[np.abs(Q[:, 1] - y) < .02]) if (np.abs(Q[:, 1] - y) < .02).sum() > 3 else np.nan for y in ys])
        ok = ~np.isnan(rr)
        ys, rr = ys[ok], rr[ok]
        AX[k] = (fx, lambda y, ys=ys, rr=rr: np.interp(y, ys, rr))
    return AX[k]


def folds_for(name, limb, side):
    k = (name, limb, side)
    if k not in FOLDS:
        g = SPEC[name]
        rng = np.random.default_rng([sum(map(ord, name)), limb, side + 2, g.get('seed', 7)])
        if g['type'] == 'legs':
            f = leg_folds(rng, g)
        elif g['type'] == 'skirt':
            f = skirt_folds(rng, g)
        elif limb == 0:
            f = torso_folds(rng, g)
        else:
            f = sleeve_folds(rng, dict(g, cuff=g.get('cuff', .9)))
        FOLDS[k] = f
    return FOLDS[k]


def wrap(a):
    return (a + np.pi) % (2 * np.pi) - np.pi


def eval_set(th, y, R, folds):
    """th (rad), y, R(y) radius fn → (H full, H geo) for one fold set"""
    H = np.zeros(len(th)); Hg = np.zeros(len(th))
    for f in folds:
        P = f['pts']
        w = f['w']
        thc = math.radians(float(np.mean(P[:, 0])))
        sel = (y > P[:, 1].min() - 3 * w) & (y < P[:, 1].max() + 3 * w)
        if not sel.any():
            continue
        idx = np.nonzero(sel)[0]
        r_v = R(y[idx])
        sv = wrap(th[idx] - thc) * r_v
        yv = y[idx]
        pr = R(P[:, 1])
        ps = wrap(np.radians(P[:, 0]) - thc) * pr
        py = P[:, 1]
        seg = np.hypot(np.diff(ps), np.diff(py))
        Ltot = seg.sum() + 1e-9
        cum = np.concatenate([[0], np.cumsum(seg)])
        best = np.full(len(idx), 1e9); tb = np.zeros(len(idx))
        for k in range(len(seg)):
            ax_, ay_ = ps[k], py[k]
            dx_, dy_ = ps[k + 1] - ax_, py[k + 1] - ay_
            l2 = dx_ * dx_ + dy_ * dy_ + 1e-12
            u = np.clip(((sv - ax_) * dx_ + (yv - ay_) * dy_) / l2, 0, 1)
            d = np.hypot(sv - ax_ - u * dx_, yv - ay_ - u * dy_)
            m = d < best
            best[m] = d[m]; tb[m] = (cum[k] + u[m] * seg[k]) / Ltot
        if f.get('taper') == 'down':
            e = ss(0, .25, tb) ** .7
            we = w * (.6 + .9 * tb)
        elif f.get('flat'):
            e = ss(0, .04, tb) * ss(1, .96, tb)
            we = np.full(len(tb), w)
        else:
            e = np.sin(np.pi * np.clip(tb, 0, 1)) ** .6
            we = w * (.35 + .65 * e)
        u = best / we
        h = f['A'] * e * (-np.exp(-4 * u * u) if f.get('crease') else np.exp(-2.2 * u * u) - .45 * np.exp(-9 * (u - 1.15) ** 2))  # rounded crest, sharper valleys either side
        H[idx] += h; Hg[idx] += f['geo'] * h
    return H, Hg


def field(name, X, W):
    """fold height (m, along the outward normal) of garment `name` at points X with weights W → (H, Hgeo)"""
    g = SPEC[name]
    Lw = limb_weights(name, X, W)
    H = np.zeros(len(X)); Hg = np.zeros(len(X))
    for limb in range(5):
        wl = Lw[:, limb]
        if wl.max() < .02:
            continue
        a = axes(name, limb, X, wl > .9)
        if a is None:
            continue
        fx, fr = a
        cx, cz = fx(X[:, 1])
        dx, dz = X[:, 0] - cx, X[:, 2] - cz
        sides = [(1, ss(-.012, .012, X[:, 0])), (-1, ss(.012, -.012, X[:, 0]))] if limb == 0 and g['type'] != 'skirt' else [(1 if limb in (1, 3) else -1, None)] if limb else [(0, None)]
        for sd, sw in sides:
            m = (wl > .02) if sw is None else (wl > .02) & (sw > .01)
            if not m.any():
                continue
            if limb == 0 and g['type'] != 'skirt':
                th = np.arctan2(np.abs(dx[m]), dz[m])
            elif limb == 0:
                th = np.arctan2(dx[m], dz[m])
            else:
                th = np.arctan2(-sd * dx[m], dz[m])
            h, hg = eval_set(th, X[m, 1], fr, folds_for(name, limb, sd))
            k = wl[m] * (1 if sw is None else sw[m])
            H[m] += k * h; Hg[m] += k * hg
    # broad drape: soft irregular undulation everywhere (hanging cloth: elongated along y), part of it geometric
    dA, dg = g.get('drape', (.0042 if g['type'] in ('legs', 'skirt') else .003, .55))
    sc = (16, 4.5, 16) if g['type'] != 'top' else (14, 7, 14)
    n1 = vnoise(X, sc, 3); n2 = vnoise(X, (sc[0] * 2.1, sc[1] * 2.3, sc[2] * 2.1), 4)
    rdg = (1 - np.abs(vnoise(X, (sc[0] * 1.4, sc[1] * 1.2, sc[2] * 1.4), 5))) ** 3
    dr = g.get('s', 1.0) * dA * (.55 * n1 + .25 * n2 + .6 * (rdg - .3))
    H += dr; Hg += dg * dr
    # calm zones: collar seat, under the belt, the opening edges handled by the builders
    calm = np.ones(len(X))
    if g['type'] == 'top':
        calm *= ss(1.405, 1.37, X[:, 1] + .25 * X[:, 2])
        if g.get('belt'):
            calm *= 1 - np.exp(-((X[:, 1] - g['belt']) / .026) ** 8)
    if g['type'] == 'legs' and g.get('boot'):
        calm *= ss(g['boot'] - .005, g['boot'] + .02, X[:, 1])
    if g['type'] == 'legs' and g.get('belt'):
        calm *= 1 - np.exp(-((X[:, 1] - g['belt']) / .028) ** 8)
    for (c, hs) in g.get('calm', []):
        calm *= 1 - np.exp(-(((X - np.array(c)) / np.array(hs)) ** 2).sum(1) ** 4)
    lim = .016
    return lim * np.tanh(H * calm / lim), lim * np.tanh(Hg * calm / lim)


def nearest(Q, P):
    """index of the nearest P point for every Q point (chunked brute force)"""
    out = np.zeros(len(Q), np.int64)
    for i0 in range(0, len(Q), 1024):
        d = ((Q[i0:i0 + 1024, None, :] - P[None, :, :]) ** 2).sum(-1)
        out[i0:i0 + 1024] = d.argmin(1)
    return out


def collide(q, o, ylo, yhi, gap, outer):
    """keep garment q `gap` outside (outer=True) / inside (outer=False) garment o in the band ylo..yhi: q moves along its
    normal (push smoothed over q's mesh so no dents or steps) → new q"""
    sel = (q.V[:, 1] > ylo) & (q.V[:, 1] < yhi)
    so = (o.V[:, 1] > ylo - .03) & (o.V[:, 1] < yhi + .03)
    if sel.sum() < 4 or so.sum() < 4:
        return q
    Nq = C.vnormals(q.V, q.F)
    iq = np.nonzero(sel)[0]
    P = o.V[so]
    j = nearest(q.V[iq], P)
    d = ((q.V[iq] - P[j]) * Nq[iq]).sum(1) * (1 if outer else -1)
    near = np.linalg.norm(q.V[iq] - P[j], axis=1) < .03  # a far 'nearest' vertex (other side of a boot, the crotch bridge) says nothing
    push = np.zeros(len(q.V)); push[iq] = np.clip(gap - d, 0, .012) * near
    e = C.edges(q.F); e = np.concatenate([e, e[:, ::-1]])
    deg = np.bincount(e[:, 0], minlength=len(q.V)).astype(float); deg[deg == 0] = 1
    for _ in range(6):  # spread: max with the neighbours' mean (no pits next to pushed vertices)
        acc = np.zeros(len(q.V)); np.add.at(acc, e[:, 0], push[e[:, 1]])
        push = np.maximum(push, acc / deg * .85)
    C.log('cloth collide', q.name, 'over' if outer else 'in', o.name, int((push > 1e-4).sum()), 'verts, max', round(float(push.max()) * 1000, 1), 'mm')
    return C.Part(q.V + Nq * (push * (1 if outer else -1))[:, None], q.F, q.W, q.mat, q.name)


def geo(parts):
    """finish_parts hook: real fold geometry (geo fraction) on the garment shells (hem strips follow via sync_hems),
    then layered garments are kept apart (tunic over the trousers, trousers inside the boot shafts)"""
    out = []
    for q in parts:
        nm = NAMES[int(q.mat[0])] if len(q.mat) and int(q.mat[0]) < len(NAMES) else None
        if nm in SPEC and not q.name.endswith('_hem') and len(q.V) > 100 and q.name in SPEC[nm].get('parts', (nm,)):
            g = SPEC[nm]
            if 'hems' not in g:  # garment openings → cuff stack height + folded hems (sleeve ends; trouser ends when not in boots)
                Lw = limb_weights(nm, q.V, q.W); g['hems'] = []
                for k in ((1, 2) if g['type'] == 'top' else (3, 4) if g['type'] == 'legs' else ()):
                    sel = Lw[:, k] > .9
                    if sel.sum() > 20:
                        cy = float(q.V[sel, 1].min()); g['cuff'] = cy; g['hems'].append((cy, 1))
            if g['type'] == 'legs':  # crotch front: the shell still traced the anatomy (a bulge) → let the cloth bridge it
                V = q.V
                reg = (np.abs(V[:, 0]) < .065) & (V[:, 1] > .74) & (V[:, 1] < .93) & (V[:, 2] > .0)
                if reg.sum() > 10:
                    q = C.Part(C.laplace(V, q.F, movable=reg, it=25, lam=.6, mu=-.4), q.F, q.W, q.mat, q.name)
            _, Hg = field(nm, q.V, q.W)
            N = C.vnormals(q.V, q.F)
            q = C.Part(q.V + N * (Hg * SPEC[nm].get('geo', 1.0))[:, None], q.F, q.W, q.mat, q.name)
            if g['type'] == 'legs' and 'boot' in g:  # bloused hem: not a level ring — it droops in lobes and puffs unevenly round the shaft
                V = q.V.copy(); Lw = limb_weights(nm, V, q.W)
                for k, sg in ((3, 1), (4, -1)):
                    sel = Lw[:, k] > .5
                    if sel.sum() < 20:
                        continue
                    cy = float(V[sel, 1].min()); ring = sel & (V[:, 1] < cy + .02)
                    cx, cz = V[ring, 0].mean(), V[ring, 2].mean()
                    th = np.arctan2(V[:, 2] - cz, (V[:, 0] - cx) * sg)
                    d = ss(cy + .045, cy, V[:, 1]) * Lw[:, k]
                    ph = .7 * k
                    drop = .0075 * d * (.55 + .45 * np.sin(2 * th + ph)) * (1 + .5 * (V[:, 2] < cz))
                    V[:, 1] -= drop
                    V += N * (.0035 * d * np.sin(3 * th + 2.1 * ph))[:, None]
                q = C.Part(V, q.F, q.W, q.mat, q.name)
        out.append(q)
    byname = {}
    for k, q in enumerate(out):
        if not q.name.endswith('_hem'):
            byname.setdefault(q.name, []).append(k)
    for nm, g in SPEC.items():
        for (other, ylo, yhi, gap, outer) in g.get('layers', []):
            me_ = byname.get(g.get('parts', (nm,))[0]); ot = byname.get(other)
            if me_ and ot:
                o = C.Part(np.concatenate([out[k].V for k in ot]), np.zeros((0, 3), np.int64), np.zeros((sum(len(out[k].V) for k in ot), 18)), 0, other)
                out[me_[0]] = collide(out[me_[0]], o, ylo, yhi, gap, outer)
    return out


# ───────────────────────── high-res bake mesh ─────────────────────────
def vnoise(X, sc, seed=0):
    """smooth 3D value noise (−1..1) at points X scaled by sc = (sx, sy, sz)"""
    Q = X * np.asarray(sc, float) + seed * 17.13
    i = np.floor(Q).astype(np.int64); f = Q - i
    f = f * f * (3 - 2 * f)
    def h(a, b, c):
        n = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791)
        n = (n ^ (n >> 13)) * 1274126177
        return ((n & 0xffff) / 32767.5) - 1.0
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * h(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz)
    return out


def detail(name, X, W, R):
    """hi-only detail (m): micro crumple · pocket panels and flap steps · cuff / trouser hems (+ stitch grooves)"""
    g = SPEC[name]
    s = g.get('s', 1.0)
    h = s * (.0007 * vnoise(X, (28, 9, 28), 1) + .00035 * vnoise(X, (70, 30, 70), 2))
    for pk in R.get('pockets', []):
        cc, (hu, hv), fh = pk['c'], pk['hs'], pk.get('flap', .02)
        if pk.get('axis', 'z') == 'x':
            u, gate = X[:, 2] - cc[2], ss(abs(cc[0]) - .03, abs(cc[0]) - .01, X[:, 0] * np.sign(cc[0]))
        else:
            u, gate = X[:, 0] - cc[0], ss(.0, .015, X[:, 2] * pk.get('zs', 1))
        v = X[:, 1] - cc[1]
        box = lambda a, b, e=.0012: ss(a + e, a - e, np.abs(u)) * ss(b + e, b - e, np.abs(v))
        h += gate * (.0012 * box(hu, hv) - .0006 * (box(hu - .0035, hv - .0035, .0006) - box(hu - .0045, hv - .0045, .0006)))
        if fh:
            fv = v - (hv - fh / 2 + .004)
            fl = ss(hu + .0044, hu + .0028, np.abs(u)) * ss(fh / 2 + .0008, fh / 2 - .0008, np.abs(fv))
            h += gate * fl * (.0016 + .0008 * ss(-fh / 2, fh / 2, fv))
    for (y0, side) in g.get('hems', []):  # (opening height, +1 hem above it) → folded hem band, stitch groove
        d = (X[:, 1] - y0) * side
        band = ss(-.002, .002, d) * ss(.019, .016, d)
        h += .0011 * band - .0005 * np.exp(-((d - .014) / .0012) ** 2)
    return h


def make_hi(ob, levels=2):
    """Catmull-Clark copy of the (pre-decimation) body with the rest of the fold field + detail → hi object (hidden)"""
    import bpy
    hi = C.dup(ob, ob.name + '_hi')
    for m in list(hi.modifiers):
        hi.modifiers.remove(m)
    hi.parent = None
    sm = hi.modifiers.new('ss', 'SUBSURF'); sm.levels = levels; sm.render_levels = levels; sm.quality = 3
    bpy.context.view_layer.objects.active = hi
    for o in bpy.context.scene.objects:
        o.select_set(o == hi)
    bpy.ops.object.modifier_apply(modifier='ss')
    me = hi.data
    n = len(me.vertices)
    co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    X = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)  # Blender → engine
    W = np.zeros((n, 18), np.float32)
    gi = {vg.index: C.BONES.index(vg.name) for vg in hi.vertex_groups if vg.name in C.BONES}
    for v in me.vertices:
        for g_ in v.groups:
            k = gi.get(g_.group)
            if k is not None:
                W[v.index, k] = g_.weight
    pm = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', pm)
    loops = np.empty(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', loops)
    ps = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get('loop_start', ps)
    pt = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get('loop_total', pt)
    slot = [s_.material.name if s_.material else '' for s_ in hi.material_slots]
    vm = np.full(n, -1)
    for k in range(4):
        ok = pt > k
        vm[loops[ps[ok] + k]] = pm[ok]
    e = np.concatenate([np.stack([loops[ps[pt > k] + k], loops[ps[pt > k] + (k + 1) % pt[pt > k]]], 1) for k in range(4)])
    nrm = np.empty(n * 3); me.vertices.foreach_get('normal', nrm); nrm = nrm.reshape(-1, 3)
    N = np.stack([nrm[:, 0], nrm[:, 2], -nrm[:, 1]], 1)
    D = np.zeros(n)
    RD = REC
    for si, mn in enumerate(slot):
        base = mn.split('.')[0]
        if base not in SPEC:
            continue
        sel = vm == si
        if not sel.any():
            continue
        H, Hg = field(base, X[sel], W[sel])
        D[sel] = H - Hg * SPEC[base].get('geo', 1.0) + detail(base, X[sel], W[sel], RD.get(base, {}))
    X2 = X + N * D[:, None]
    co2 = np.stack([X2[:, 0], -X2[:, 2], X2[:, 1]], 1)
    me.vertices.foreach_set('co', co2.ravel()); me.update()
    # fold cavity / ridge mask from the full fold height (H + detail) high-passed over the mesh
    e = np.concatenate([e, e[:, ::-1]])
    deg = np.bincount(e[:, 0], minlength=n).astype(float); deg[deg == 0] = 1
    Ht = np.zeros(n)
    for si, mn in enumerate(slot):
        base = mn.split('.')[0]
        if base in SPEC:
            sel = vm == si
            if sel.any():
                Ht[sel] = field(base, X[sel], W[sel])[0] + detail(base, X[sel], W[sel], RD.get(base, {}))
    B = Ht.copy()
    for _ in range(14):
        acc = np.zeros(n); np.add.at(acc, e[:, 0], B[e[:, 1]]); B = .5 * B + .5 * acc / deg
    hp = Ht - B
    cav = np.clip(-hp / .0025, 0, 1); rid = np.clip(hp / .003, 0, 1)
    ca = me.color_attributes.new('cav', 'FLOAT_COLOR', 'POINT')
    col = np.stack([cav, rid, np.zeros(n), np.ones(n)], 1).astype(np.float32)
    ca.data.foreach_set('color', col.ravel())
    hi.hide_render = True
    C.log('cloth hi', n, 'verts', 'max fold', round(float(np.abs(D).max()) * 1000, 1), 'mm')
    return hi


REC = {}


def bake_hi(low, hi, imgs, RD, res):
    """selected-to-active: hi folds → low normal map (cloth faces only, via a baked mask) · cavity / ridge → AO + base"""
    import bpy
    K3 = C.lib3()
    sc = bpy.context.scene
    hid = [o for o in sc.objects if o.type == 'MESH' and o not in (low, hi) and not o.hide_render]
    for o in hid:
        o.hide_render = True
    hi.hide_render = False
    def img(nm, cs='Non-Color'):
        im = bpy.data.images.new(low.name + '_' + nm, res, res, alpha=False, float_buffer=False); im.colorspace_settings.name = cs
        return im
    def target(mats, im):
        for m in mats:
            nt = m.node_tree
            tn = nt.nodes.get('__bake__') or nt.nodes.new('ShaderNodeTexImage')
            tn.name = '__bake__'; tn.image = im
            for nd in nt.nodes:
                nd.select = False
            tn.select = True; nt.nodes.active = tn
    def emat(nm, val=None, attr=None):
        m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree
        for nd in list(nt.nodes):
            nt.nodes.remove(nd)
        em = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial')
        if attr:
            at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = attr; at.attribute_type = 'GEOMETRY'
            nt.links.new(at.outputs['Color'], em.inputs['Color'])
        else:
            em.inputs['Color'].default_value = (val, val, val, 1)
        nt.links.new(em.outputs[0], out.inputs['Surface'])
        return m
    def run(kind, sel2act, **kw):
        sc.cycles.samples = 4 if kind == 'NORMAL' else 1
        for o in sc.objects:
            o.select_set(o is low or (sel2act and o is hi))
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type=kind, margin=max(4, res // 128), margin_type='EXTEND', use_clear=True, use_selected_to_active=sel2act,
                            cage_extrusion=.009, max_ray_distance=.022, **kw)
    def pix(im):
        a = np.empty(res * res * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(-1, 4)
    # 1 · mask of the folded cloth on the low atlas
    lmats = [s_.material for s_ in low.material_slots]
    m1, m0 = emat('__m1', 1.0), emat('__m0', 0.0)
    for s_ in low.material_slots:
        s_.material = m1 if (s_.material and s_.material.name.split('.')[0] in SPEC) else m0
    Mi = img('mask'); target([m1, m0], Mi); run('EMIT', False)
    for s_, m in zip(low.material_slots, lmats):
        s_.material = m
    # 2 · normals from the hi mesh (its slots still hold the recipe materials, BSDF + procedural bump linked)
    N2 = img('n2'); target(lmats, N2)
    hm = [s_.material for s_ in hi.material_slots]
    t0 = __import__('time').time()
    run('NORMAL', True, normal_space='TANGENT')
    C.log('cloth bake normal', round(__import__('time').time() - t0, 1), 's')
    # 3 · cavity / ridge
    mc = emat('__cav', attr='cav')
    for s_ in hi.material_slots:
        s_.material = mc
    CV = img('cav'); target(lmats, CV); run('EMIT', True)
    for s_, m in zip(hi.material_slots, hm):
        s_.material = m
    M = pix(Mi)[:, 0:1]
    M = np.clip((M - .1) / .8, 0, 1)
    n1, n2 = pix(imgs['normal']), pix(N2)
    v1, v2 = n1[:, :3] * 2 - 1, n2[:, :3] * 2 - 1
    ok = (np.linalg.norm(v2, axis=1) > .5) & (v2[:, 2] > .05)
    v = np.where(ok[:, None], v1 * (1 - M) + v2 * M, v1)
    v /= np.linalg.norm(v, axis=1, keepdims=True) + 1e-9
    n1[:, :3] = v * .5 + .5
    imgs['normal'].pixels.foreach_set(n1.ravel()); imgs['normal'].update()
    cv = pix(CV)
    cav, rid = cv[:, 0] * M[:, 0] * ok, cv[:, 1] * M[:, 0] * ok
    if imgs.get('ao') is not None and imgs['ao'].size[0] == res:
        A = pix(imgs['ao']); A[:, :3] *= (1 - .45 * cav)[:, None]; imgs['ao'].pixels.foreach_set(A.ravel()); imgs['ao'].update()
    if 'orm' in imgs:
        O = pix(imgs['orm']); O[:, 0] *= (1 - .4 * cav); O[:, 1] = np.clip(O[:, 1] + .04 * cav - .03 * rid, 0, 1)
        imgs['orm'].pixels.foreach_set(O.ravel()); imgs['orm'].update()
    if 'base' in imgs:
        Bc = pix(imgs['base']); Bc[:, :3] *= (1 - .22 * cav)[:, None]; Bc[:, :3] += (Bc[:, :3] * .06 + .0015) * rid[:, None]
        imgs['base'].pixels.foreach_set(np.clip(Bc, 0, 1).ravel()); imgs['base'].update()
    for o in hid:
        o.hide_render = False
    hi.hide_render = True
    for im in (Mi, N2, CV):
        bpy.data.images.remove(im)
    C.log('cloth folds baked', round(float(M.mean()), 3), 'of the atlas')
