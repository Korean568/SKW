# tileables.py — 12 seamless 512² ground/material textures for ENGINE 3 (DESIGN §3.3: tex/common/<name>_{c,orm}.webp).
#
#   PYTHONPATH=$S/pydeps312 blender -b --factory-startup --python-use-system-env --python source/assets/blender/lib/tileables.py -- <outdir> [--fast] [--only a,b]
#   (make.js 'tex' runs this through `h`, then encodes every PNG to WebP with sharp into source/assets/tex/common/)
#
# Pure numpy (Blender is only the Python 3.12 + numpy host; nothing is rendered). Every map is periodic by construction:
#   spec()   = spectral synthesis (white noise -> FFT -> 1/f^beta band filter, optionally anisotropic/rotated -> iFFT)
#   worley() = cellular noise on a wrapped jittered grid (F1, F2, cell id)
#   warp()   = periodic domain warp (bilinear lookup with wrap-around)
# so every texture tiles seamlessly in u and v.  Output per material: <name>_c.png (BaseColor, sRGB) and
# <name>_orm.png (R = ambient occlusion, G = roughness, B = metallic; linear).  Detail normals come from the pool's tex.gen.
import os, sys, math, zlib, struct
import numpy as np

N = 512


def _args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = dict(out=None, fast=False, only=None)
    i = 0
    while i < len(a):
        if a[i] == '--fast': o['fast'] = True; i += 1
        elif a[i] == '--only': o['only'] = a[i + 1].split(','); i += 2
        elif o['out'] is None: o['out'] = a[i]; i += 1
        else: i += 1
    return o


# ──────────────────────────────────────────── periodic noise toolkit ────────────────────────────────────────────
def _freq(n):
    f = np.fft.fftfreq(n) * n
    return np.meshgrid(f, f)                  # FX (columns = u), FY (rows = v), integer cycles per tile


def norm(a):
    a = a - a.mean()
    return a / (a.std() + 1e-9)


def unit(a, lo=None, hi=None):
    lo = a.min() if lo is None else lo
    hi = a.max() if hi is None else hi
    return np.clip((a - lo) / (hi - lo + 1e-9), 0, 1)


def spec(seed, beta=2.0, fmin=1.0, fmax=None, aniso=(1.0, 1.0), angle=0.0, n=N):
    """zero-mean unit-std periodic noise with power ~ 1/f^beta between fmin..fmax cycles per tile.
    aniso=(ax, ay) stretches features: ay > ax gives streaks along v (the frequency along v is penalised)."""
    rng = np.random.default_rng(seed)
    W = np.fft.fft2(rng.standard_normal((n, n)))
    FX, FY = _freq(n)
    c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    u, v = (c * FX + s * FY) * aniso[0], (-s * FX + c * FY) * aniso[1]
    f = np.sqrt(u * u + v * v)
    f[0, 0] = 1.0
    A = f ** (-beta / 2)
    A *= 1 / (1 + np.exp(-(f - fmin) * 3))
    if fmax: A *= 1 / (1 + np.exp((f - fmax) / max(fmax * .08, .5)))
    A[0, 0] = 0
    return norm(np.real(np.fft.ifft2(W * A)))


def blur(a, r):
    """periodic gaussian blur, sigma r pixels"""
    FX, FY = _freq(a.shape[0])
    g = np.exp(-2 * (math.pi * r / a.shape[0]) ** 2 * (FX * FX + FY * FY))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def grid(n=N):
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float64)
    return (xx + .5) / n, (yy + .5) / n          # u right, v down, in [0, 1)


def worley(seed, gx, gy=None, jitter=1.0, u=None, v=None):
    """periodic cellular noise on a gx x gy jittered grid -> (F1, F2, cell id) with distances in cell units.
    u, v (optional, in tiles) allow a domain-warped lookup."""
    gy = gy or gx
    rng = np.random.default_rng(seed)
    P = rng.random((gy, gx, 2)) * jitter + (1 - jitter) / 2
    if u is None: u, v = grid()
    X, Y = (u % 1.0) * gx, (v % 1.0) * gy
    cx, cy = np.floor(X).astype(int), np.floor(Y).astype(int)
    d1 = np.full(X.shape, 9.0); d2 = np.full(X.shape, 9.0); ids = np.zeros(X.shape, int)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            jx, jy = cx + ox, cy + oy
            wx, wy = jx % gx, jy % gy
            p = P[wy, wx]
            dx = jx + p[..., 0] - X
            dy = jy + p[..., 1] - Y
            d = np.sqrt(dx * dx + dy * dy)
            idn = wy * gx + wx
            m1 = d < d1
            d2 = np.where(m1, d1, np.minimum(d2, d))
            ids = np.where(m1, idn, ids)
            d1 = np.where(m1, d, d1)
    return d1, d2, ids


def cellrand(ids, seed, count):
    return np.random.default_rng(seed).random(count)[ids]


def warp(a, du, dv):
    """sample a at (u + du, v + dv) (offsets in tiles) with wrap-around bilinear lookup"""
    n = a.shape[0]
    u, v = grid(n)
    x = ((u + du) * n - .5) % n
    y = ((v + dv) * n - .5) % n
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    x1, y1 = (x0 + 1) % n, (y0 + 1) % n
    return (a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x1] * fx * (1 - fy) + a[y1, x0] * (1 - fx) * fy + a[y1, x1] * fx * fy)


def ramp(t, stops):
    """t in [0,1] -> colour from [(pos, (r,g,b)), ...] (sRGB 0..1)"""
    t = np.clip(t, 0, 1)
    pos = [p for p, _ in stops]
    return np.stack([np.interp(t, pos, [c[i] for _, c in stops]) for i in range(3)], -1)


def mix(a, b, t):
    t = np.clip(t, 0, 1)
    if a.ndim == 3 and t.ndim == 2: t = t[..., None]
    return a * (1 - t) + b * t


def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def tone(c, k):
    """multiply a colour image by a scalar field k (brightness variation)"""
    return np.clip(c * k[..., None], 0, 1)


def cavity_ao(h, r=3.0, k=2.2, floor=.45):
    """ambient occlusion from the height field: how far a pixel sits below its blurred surroundings"""
    hh = unit(h)
    d = blur(hh, r) - hh
    d2 = blur(hh, r * 4) - hh
    return np.clip(1 - k * np.maximum(d, 0) - k * .5 * np.maximum(d2, 0), floor, 1)


# ──────────────────────────────────────────── the 12 materials ────────────────────────────────────────────
# each returns col (N,N,3 sRGB), rough (N,N), metal (N,N) and height (N,N) (height only drives the AO channel here)
def concrete():
    low = spec(11, 2.6, 1, 24)
    mid = spec(12, 1.6, 6, 90)
    fine = spec(13, .6, 60)
    d1, d2, ids = worley(14, 40)
    pit = 1 - (1 - smooth(d1, .06, .16)) * (cellrand(ids, 15, 1600) < .3)          # 1 = surface, 0 = inside a small air pit
    stain = smooth(spec(16, 3.0, 1, 8), .6, 1.6)
    t = unit(.55 * low + .3 * mid + .15 * fine, -2.6, 2.6)
    col = ramp(t, [(0, (.40, .395, .375)), (.5, (.53, .52, .495)), (1, (.64, .63, .6))])
    col = mix(col, col * np.array([.78, .74, .66]), stain * .55)
    col = tone(col, .82 + .18 * pit)
    h = .35 * low + .35 * mid + .3 * fine - 2.5 * (1 - pit)
    rough = np.clip(.86 + .05 * fine - .06 * stain, 0, 1)
    return col, rough, np.zeros_like(rough), h


def asphalt():
    d1, d2, ids = worley(21, 72)
    r = cellrand(ids, 22, 72 * 72)
    stone = smooth(.42, .3, d1) * (r > .25)
    stone = (1 - smooth(d1, .3, .42)) * (r > .25)
    fine = spec(23, .5, 80)
    low = spec(24, 2.6, 1, 10)
    wear = smooth(low, .2, 1.8)
    binder = np.array([.2, .2, .21])
    sc = .34 + .24 * cellrand(ids, 25, 72 * 72)
    stones = np.stack([sc, sc * .98, sc * .95], -1)
    col = mix(np.broadcast_to(binder, stones.shape).copy(), stones, stone * (.55 + .45 * wear))
    col = tone(col, .9 + .1 * unit(fine) + .12 * wear)
    h = 1.2 * stone + .25 * fine
    rough = np.clip(.9 - .12 * stone * wear + .03 * fine, 0, 1)
    return col, rough, np.zeros_like(rough), h


def dirt():
    low = spec(31, 2.4, 1, 20)
    mid = spec(32, 1.4, 8, 120)
    d1, d2, ids = worley(33, 20)
    clump = 1 - smooth(d1, .2, .9)
    p1, p2, pid = worley(34, 64)
    peb = (1 - smooth(p1, .18, .3)) * (cellrand(pid, 35, 4096) < .22)
    t = unit(.5 * low + .3 * mid + .4 * norm(clump), -2.4, 2.4)
    col = ramp(t, [(0, (.29, .21, .14)), (.5, (.42, .32, .22)), (1, (.53, .42, .3))])
    pc = .38 + .2 * cellrand(pid, 36, 4096)
    col = mix(col, np.stack([pc, pc * .93, pc * .85], -1), peb * .85)
    damp = smooth(spec(37, 3.0, 1, 6), .4, 1.5)
    col = tone(col, 1 - .25 * damp)
    h = .5 * clump + .25 * mid + .9 * peb
    rough = np.clip(.94 - .12 * damp - .08 * peb, 0, 1)
    return col, rough, np.zeros_like(rough), h


def grass():
    blades = sum(spec(41 + i, 1.0, 30, None, aniso=(1, 7), angle=a) for i, a in enumerate((-25, 10, 40, 75, 110, 150))) / 2.45
    low = spec(48, 2.6, 1, 12)
    dry = smooth(spec(49, 3.0, 1, 6), .5, 1.8)
    gap = smooth(-low, .9, 2.0)
    t = unit(blades, -2.4, 2.4)
    green = ramp(t, [(0, (.1, .17, .05)), (.55, (.26, .4, .11)), (1, (.44, .57, .2))])
    straw = ramp(t, [(0, (.25, .21, .1)), (1, (.64, .57, .34))])
    col = mix(green, straw, dry * .75)
    soil = np.broadcast_to(np.array([.2, .15, .1]), col.shape)
    col = mix(col, soil, gap * smooth(-blades, -.5, 1.0) * .8)
    col = tone(col, .88 + .2 * unit(low))
    h = blades + .3 * low - 1.5 * gap
    rough = np.clip(.88 - .1 * smooth(blades, 1.0, 2.5) + .05 * dry, 0, 1)
    return col, rough, np.zeros_like(rough), h


def rock():
    u, v = grid()
    wu, wv = spec(51, 2.4, 1, 16) * .035, spec(52, 2.4, 1, 16) * .035
    d1, d2, ids = worley(53, 6, u=u + wu, v=v + wv)
    crack = 1 - smooth(d2 - d1, .0, .07)
    c1, c2, cid = worley(54, 17, u=u + wu * .6, v=v + wv * .6)
    crack2 = (1 - smooth(c2 - c1, .0, .05)) * .55
    low = spec(55, 2.2, 1, 40)
    fine = spec(56, .8, 40)
    strata = np.sin(2 * math.pi * (3 * v + 2 * u) + 3.0 * spec(57, 2.8, 1, 8)) * .5 + .5
    face = cellrand(ids, 58, 36)
    t = unit(.45 * low + .2 * fine + .35 * norm(strata) + .8 * (face - .5), -2.6, 2.6)
    col = ramp(t, [(0, (.27, .26, .245)), (.5, (.42, .405, .38)), (1, (.58, .56, .53))])
    lich = smooth(spec(59, 1.8, 4, 60), 1.4, 2.4)
    col = mix(col, np.broadcast_to(np.array([.42, .44, .26]), col.shape), lich * .5)
    cr = np.maximum(crack, crack2)
    col = tone(col, 1 - .65 * cr)
    h = .6 * low + .3 * fine + .3 * strata - 2.2 * cr
    rough = np.clip(.8 + .06 * fine + .1 * cr - .05 * lich, 0, 1)
    return col, rough, np.zeros_like(rough), h


def bark():
    u, v = grid()
    ridge = spec(61, 1.5, 2, 60, aniso=(1, 6))
    wv = spec(62, 2.4, 1, 10) * .02
    d1, d2, ids = worley(63, 9, 3, u=u + wv, v=v)
    plate = smooth(d2 - d1, .02, .25)
    fis = 1 - smooth(ridge, -1.6, .2)
    fine = spec(64, .8, 50, aniso=(1, 3))
    t = unit(.6 * norm(plate) + .5 * ridge + .3 * fine, -2.6, 2.6)
    col = ramp(t, [(0, (.17, .135, .11)), (.45, (.31, .26, .21)), (1, (.47, .42, .36))])
    moss = smooth(spec(65, 2.2, 1, 20) + .6 * ridge, 1.6, 2.6)
    col = mix(col, np.broadcast_to(np.array([.2, .26, .1]), col.shape), moss * .45)
    col = tone(col, 1 - .55 * fis * (1 - plate * .5))
    h = 1.2 * plate + .8 * ridge + .2 * fine - 1.0 * fis
    rough = np.clip(.92 - .05 * plate + .03 * fine, 0, 1)
    return col, rough, np.zeros_like(rough), h


def _weave(threads, twill=False, seed=0):
    u, v = grid()
    X, Y = u * threads, v * threads
    ix, iy = np.floor(X).astype(int), np.floor(Y).astype(int)
    fx, fy = X - ix, Y - iy
    jitter = spec(seed, 1.6, 2, threads) * .06
    prof_w = np.sin(math.pi * np.clip(fx + jitter, 0, 1)) ** .6
    prof_f = np.sin(math.pi * np.clip(fy - jitter, 0, 1)) ** .6
    over = ((ix + iy) % 2 == 0) if not twill else (((ix + iy) % 4) < 2)
    alongw = np.sin(math.pi * fy) if not twill else np.sin(math.pi * ((fy + (ix % 4) * .25) % 1))
    alongf = np.sin(math.pi * fx)
    h = np.where(over, prof_w * (.7 + .3 * alongw), prof_f * (.7 + .3 * alongf))
    return h, over


def canvas():
    h, over = _weave(96, seed=71)
    fib = spec(72, .6, 100, aniso=(1, 4))
    low = spec(73, 2.6, 1, 10)
    blot = smooth(spec(74, 2.8, 1, 8), .7, 1.9)
    t = unit(.55 * h + .12 * fib + .1 * low, -.3, 1.1)
    col = ramp(t, [(0, (.27, .26, .19)), (.5, (.4, .385, .3)), (1, (.5, .48, .39))])
    col = tone(col, 1 - .12 * blot)
    rough = np.clip(.9 + .04 * fib - .03 * blot, 0, 1)
    return col, rough, np.zeros_like(rough), h * 1.4 + .15 * fib


def wood():
    u, v = grid()
    wwarp = spec(81, 2.4, 1, 14, aniso=(6, 1)) * .9 + spec(82, 1.6, 2, 30, aniso=(4, 1)) * .25
    rings = np.sin(2 * math.pi * (18 * v + wwarp)) * .5 + .5
    late = smooth(rings, .55, .95)
    pores = spec(83, .9, 30, None, aniso=(14, 1))
    knot_d = np.sqrt(((u - .3 + .5) % 1 - .5) ** 2 / .5 + ((v - .62 + .5) % 1 - .5) ** 2 * 6)
    knot = 1 - smooth(knot_d, .015, .06)
    low = spec(84, 2.6, 1, 8, aniso=(4, 1))
    t = unit(.65 * late + .15 * norm(pores) * .3 + .2 * unit(low), 0, 1)
    col = ramp(t, [(0, (.52, .36, .22)), (.55, (.42, .27, .15)), (1, (.28, .17, .09))])
    col = mix(col, np.broadcast_to(np.array([.18, .11, .06]), col.shape), knot * .85)
    col = tone(col, .93 + .07 * unit(pores))
    h = -.6 * late + .25 * pores - .5 * knot
    rough = np.clip(.62 + .08 * late + .04 * pores, 0, 1)
    return col, rough, np.zeros_like(rough), h


def plaster():
    low = spec(91, 2.8, 1, 10)
    mid = spec(92, 1.8, 4, 60)
    fine = spec(93, .5, 90)
    trowel = spec(94, 2.0, 3, 40, aniso=(1, 3.5), angle=35)
    t = unit(.3 * low + .25 * mid + .2 * fine + .25 * trowel, -2.6, 2.6)
    col = ramp(t, [(0, (.66, .64, .6)), (.5, (.76, .745, .71)), (1, (.83, .82, .79))])
    stain = smooth(spec(95, 3.0, 1, 6), .9, 2.0)
    col = mix(col, col * np.array([.86, .83, .76]), stain * .5)
    h = .3 * mid + .4 * fine + .4 * trowel
    rough = np.clip(.86 + .04 * fine - .04 * smooth(trowel, .5, 2), 0, 1)
    return col, rough, np.zeros_like(rough), h


def marble():
    u, v = grid()
    T = spec(101, 3.2, 1, 6) * 1.3 + spec(102, 2.2, 3, 20) * .22
    vein = 1 - smooth(np.abs(np.sin(math.pi * (2 * u + 1 * v) + T * .9)), .0, .1)
    T2 = spec(103, 3.0, 1, 8) * 1.2 + spec(106, 2.0, 4, 24) * .2
    vein2 = (1 - smooth(np.abs(np.sin(math.pi * (2 * u - 4 * v) + T2 * .8)), .0, .05)) * .6
    cloud = spec(104, 2.6, 1, 16)
    t = unit(cloud, -2.6, 2.6)
    col = ramp(t, [(0, (.78, .775, .76)), (.6, (.87, .865, .85)), (1, (.93, .925, .91))])
    vc = np.broadcast_to(np.array([.42, .43, .45]), col.shape)
    col = mix(col, vc, np.maximum(vein, vein2) * (.75 + .25 * unit(spec(105, 1.6, 2, 30))))
    h = cloud * .2 - .4 * vein
    rough = np.clip(.2 + .05 * unit(cloud) + .08 * vein, 0, 1)
    return col, rough, np.zeros_like(rough), h


def fabric():
    h, over = _weave(128, twill=True, seed=111)
    fuzz = spec(112, .4, 120)
    low = spec(113, 2.6, 1, 10)
    t = unit(.6 * h + .15 * fuzz + .08 * low, -.4, 1.2)
    col = ramp(t, [(0, (.3, .31, .33)), (.5, (.42, .43, .45)), (1, (.52, .53, .55))])
    rough = np.clip(.93 + .03 * fuzz, 0, 1)
    return col, rough, np.zeros_like(rough), h * 1.2 + .1 * fuzz


def metal():
    brush = spec(121, .8, 40, None, aniso=(1, 30))
    scr = sum(np.maximum(spec(122 + i, .3, 60, None, aniso=(1, 60), angle=a) - 2.4, 0) for i, a in enumerate((8, 35, 70, 115, 160)))
    low = spec(128, 2.6, 1, 10)
    grime = smooth(low, .6, 2.2)
    r1, r2, rid = worley(129, 10)
    rust = (1 - smooth(r1 + .25 * spec(130, 1.8, 4, 60), .1, .28)) * (cellrand(rid, 131, 100) < .12)
    base = np.broadcast_to(np.array([.56, .57, .58]), brush.shape + (3,)).copy()
    col = tone(base, .92 + .05 * brush + .25 * np.minimum(scr, 1))
    col = mix(col, col * np.array([.62, .6, .57]), grime * .35)
    rc = ramp(unit(spec(132, 1.2, 8, 100)), [(0, (.22, .1, .04)), (1, (.48, .25, .1))])
    col = mix(col, rc, rust)
    metal_ = np.clip(1 - rust - .3 * grime, 0, 1)
    rough = np.clip(.38 + .05 * brush - .12 * np.minimum(scr, 1) + .3 * grime + .5 * rust, 0, 1)
    h = .1 * brush - .5 * np.minimum(scr, 1) + .6 * rust - .2 * grime
    return col, rough, metal_, h


MATERIALS = dict(concrete=concrete, asphalt=asphalt, dirt=dirt, grass=grass, rock=rock, bark=bark, canvas=canvas,
                 wood=wood, plaster=plaster, marble=marble, fabric=fabric, metal=metal)


# ──────────────────────────────────────────── PNG out ────────────────────────────────────────────
def png(path, img):
    """8-bit RGB PNG writer (no Blender colour management involved)"""
    a = np.clip(np.round(img * 255), 0, 255).astype(np.uint8)
    h, w = a.shape[:2]
    raw = b''.join(b'\x00' + a[y].tobytes() for y in range(h))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def seam_error(a):
    """mean step across the wrap seams vs. inside the tile (should be ~1)"""
    inside = np.abs(np.diff(a, axis=1)).mean() + np.abs(np.diff(a, axis=0)).mean()
    seam = np.abs(a[:, 0] - a[:, -1]).mean() + np.abs(a[0, :] - a[-1, :]).mean()
    return seam / max(inside, 1e-9)


def main():
    o = _args()
    out = o['out'] or os.path.join(os.getcwd(), 'tex_out')
    os.makedirs(out, exist_ok=True)
    for name, fn in MATERIALS.items():
        if o['only'] and name not in o['only']: continue
        col, rough, met, h = fn()
        ao = cavity_ao(h)
        orm = np.stack([blur(ao, .9), blur(rough, .9), blur(met, .6)], -1)     # sub-texel ORM noise is invisible but costs WebP bytes
        png(os.path.join(out, name + '_c.png'), col)
        png(os.path.join(out, name + '_orm.png'), orm)
        lum = col.mean(-1)
        print('[tex] %-9s c %.3f..%.3f mean %.3f  rough %.2f  ao %.2f  seam %.2f' % (name, lum.min(), lum.max(), lum.mean(), rough.mean(), ao.mean(), seam_error(lum)), flush=True)
    print('[tex] DONE', out, flush=True)


if __name__ == '__main__':
    main()
