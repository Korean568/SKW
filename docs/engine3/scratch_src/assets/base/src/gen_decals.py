"""gen_decals.py — procedural decal atlas for the night base (signs, painted slogans, stains, insignia, flag,
portrait, operation map, lit-window card, leaf cards).  Pure PIL + numpy, deterministic (seeded).
Run: python3.12 gen_decals.py   ->  ../tex/decals_base.png (2048², RGBA, sRGB) + decals_base.json (pixel rects)
                                     ../tex/leaf_pine.png (1024², RGBA), leaf_broad.png, grass_card.png
Text is Korean (fictional '후조선' state of the game), drawn with the system Nanum/Noto fonts."""
import os, json, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); TEX = os.path.join(os.path.dirname(HERE), 'tex')
os.makedirs(TEX, exist_ok=True)
FB = '/usr/share/fonts/truetype/nanum/NanumSquareB.ttf'
FEB = next((p for p in ['/usr/share/fonts/truetype/nanum/NanumSquareEB.ttf', '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc',
                        '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', FB] if os.path.exists(p)), FB)
FSERIF = next((p for p in ['/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc', FB] if os.path.exists(p)), FB)
rng = np.random.default_rng(5150)
W = H = 2048
atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
R = {}

def font(path, size, idx=None):
    if path.endswith('.ttc'):
        # KR face index in Noto CJK collections is 1 (JP 0, KR 1, SC 2, TC 3, HK 4)
        return ImageFont.truetype(path, size, index=1)
    return ImageFont.truetype(path, size)

def noise2(w, h, scale, oct=4, seed=0):
    g = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(oct):
        s = max(2, int(scale * 2 ** o)); n = g.random((s + 1, s + 1)).astype(np.float32)
        im = Image.fromarray((n * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        out += np.asarray(im, np.float32) / 255 * amp; tot += amp; amp *= 0.5
    return out / tot

def weather(img, amount=0.35, seed=1, flake=0.0):
    """Fade + chip a decal: multiplies alpha with noise (painted on rough concrete)."""
    a = np.asarray(img).astype(np.float32)
    n = noise2(img.width, img.height, 6, 5, seed); f = noise2(img.width, img.height, 40, 2, seed + 9)
    k = np.clip((n - amount * 0.6) * 2.2 + 0.3, 0, 1) * np.clip(0.75 + 0.5 * f, 0, 1)
    if flake: k *= (noise2(img.width, img.height, 25, 3, seed + 3) > flake).astype(np.float32) * 0.6 + 0.4
    a[..., 3] *= np.clip(k, 0, 1)
    a[..., :3] *= (0.82 + 0.18 * f[..., None])
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def put(name, img, x, y):
    atlas.alpha_composite(img, (x, y)); R[name] = [x, y, x + img.width, y + img.height]

def text_img(w, h, txt, fpath, size, fill, bg=None, border=None, pad=0.08, stroke=0, stroke_fill=None, spacing=0):
    im = Image.new('RGBA', (w, h), bg or (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if border: d.rectangle([border[1] // 2, border[1] // 2, w - 1 - border[1] // 2, h - 1 - border[1] // 2], outline=border[0], width=border[1])
    f = font(fpath, size)
    while True:
        bb = d.textbbox((0, 0), txt, font=f, stroke_width=stroke)
        if bb[2] - bb[0] <= w * (1 - 2 * pad) and bb[3] - bb[1] <= h * (1 - 2 * pad) or size < 10: break
        size -= 4; f = font(fpath, size)
    bb = d.textbbox((0, 0), txt, font=f, stroke_width=stroke)
    d.text(((w - (bb[2] - bb[0])) / 2 - bb[0], (h - (bb[3] - bb[1])) / 2 - bb[1]), txt, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    return im

def star(d, cx, cy, ro, ri, fill, rot=-math.pi / 2):
    pts = []
    for k in range(10):
        r = ro if k % 2 == 0 else ri; a = rot + k * math.pi / 5
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    d.polygon(pts, fill=fill)

RED = (168, 22, 18, 255); YEL = (236, 196, 64, 255); WHT = (232, 228, 214, 255); BLK = (24, 22, 20, 255)
y = 0
# ---- painted wall slogans (white paint on concrete), 2048 x 180 each
for i, s in enumerate(['자력갱생 간고분투', '경계를 철저히 하자!', '총대로 조국을 지키자', '후조선 만세!']):
    im = text_img(1024, 128, s, FEB, 110, (236, 232, 220, 255), pad=0.05)
    put(f'slogan_w{i}', weather(im, 0.45, 10 + i, flake=0.35), (i % 2) * 1024, (i // 2) * 132)
y = 264
# ---- red banners with yellow text (boards), 1024 x 150
for i, s in enumerate(['일심단결', '후조선 만세!', '명령은 곧 법이다']):
    im = text_img(680, 100, s, FEB, 80, YEL, bg=RED, border=((120, 14, 10, 255), 8), pad=0.1)
    put(f'banner{i}', weather(im, 0.1, 30 + i), i * 684, y)
y = 368
# ---- HQ sign (5.2 x 0.7 m) red board, gold serif text with star
im = text_img(1036, 140, '★ 지 휘 소 ★', FSERIF, 112, YEL, bg=RED, border=(YEL, 6), pad=0.08)
put('sign_hq', weather(im, 0.05, 40), 0, y)
# small plates
put('sign_b1', weather(text_img(500, 140, '제1중대 막사', FB, 90, BLK, bg=WHT, border=(BLK, 8)), 0.1, 41), 1040, y)
put('sign_b2', weather(text_img(500, 140, '제2중대 막사', FB, 90, BLK, bg=WHT, border=(BLK, 8)), 0.1, 42), 1544, y)
y = 512
put('sign_stop', weather(text_img(512, 200, '정지! 신분확인', FEB, 110, BLK, bg=(226, 186, 40, 255), border=(BLK, 12)), 0.12, 43), 0, y)
put('sign_nofire', weather(text_img(512, 200, '화기엄금', FEB, 130, (190, 20, 16, 255), bg=WHT, border=((190, 20, 16, 255), 12)), 0.12, 44), 512, y)
put('sign_noentry', weather(text_img(512, 200, '출입금지', FEB, 130, WHT, bg=RED, border=(WHT, 10)), 0.12, 45), 1024, y)
put('sign_guard', weather(text_img(512, 200, '초  소', FEB, 140, WHT, bg=(30, 60, 36, 255), border=(WHT, 10)), 0.12, 46), 1536, y)
y = 716
# ---- big stencil numbers for warehouses (256 x 256), vehicle numbers (512 x 128)
for i, s in enumerate(['1', '2']):
    put(f'num_big{i}', weather(text_img(256, 256, s, FEB, 230, WHT, pad=0.02), 0.4, 50 + i, flake=0.3), i * 256, y)
for i, s in enumerate(['3-27', '4-15', '5-28', '2-09', '7-31']):
    put(f'num_veh{i}', weather(text_img(300, 128, s, FEB, 110, WHT, pad=0.04), 0.25, 60 + i), 512 + (i % 5) * 300, y)
y = 976
# ---- insignia: KPA-style red star with white border (vehicles), PLA star 八一, ROK taegeuk roundel
im = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
star(d, 128, 136, 124, 50, WHT); star(d, 128, 136, 100, 40, (176, 18, 16, 255))
put('star_red', weather(im, 0.12, 70), 0, y)
im = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
star(d, 128, 136, 124, 50, (230, 190, 40, 255)); star(d, 128, 136, 104, 42, (190, 20, 18, 255))
d.text((128, 140), '八一', font=font(FB, 54), fill=(230, 190, 40, 255), anchor='mm')
put('star_pla', weather(im, 0.12, 71), 256, y)
im = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.ellipse([6, 6, 250, 250], fill=WHT); d.pieslice([30, 30, 226, 226], 180, 360, fill=(200, 30, 40, 255)); d.pieslice([30, 30, 226, 226], 0, 180, fill=(20, 60, 140, 255))
d.ellipse([30, 79, 128, 177], fill=(200, 30, 40, 255)); d.ellipse([128, 79, 226, 177], fill=(20, 60, 140, 255))
put('roundel_rok', im, 512, y)
# ---- fictional 후조선 flag (3.4 x 2.2): dark red, navy bands w/ pinstripes, gold ring, light disc, black star
fw, fh = 680, 440
im = Image.new('RGBA', (fw, fh), (120, 14, 16, 255)); d = ImageDraw.Draw(im)
bh = int(fh * 0.16)
for yy in (0, fh - bh):
    d.rectangle([0, yy, fw, yy + bh], fill=(18, 26, 62, 255))
d.rectangle([0, bh, fw, bh + 8], fill=(214, 206, 186, 255)); d.rectangle([0, fh - bh - 8, fw, fh - bh], fill=(214, 206, 186, 255))
cx, cy, rr = int(fw * 0.36), fh // 2, int(fh * 0.25)
d.ellipse([cx - rr - 12, cy - rr - 12, cx + rr + 12, cy + rr + 12], fill=(214, 168, 48, 255))
d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(226, 220, 204, 255))
star(d, cx, cy + 6, rr * 0.92, rr * 0.37, (16, 14, 14, 255))
fl = np.asarray(im).astype(np.float32); n = noise2(fw, fh, 8, 4, 77)
fl[..., :3] *= (0.86 + 0.14 * n[..., None]); put('flag', Image.fromarray(fl.astype(np.uint8)), 768, y)
y = 1236
# ---- portrait (1.0 x 1.1): gold frame + faceless dark silhouette
im = Image.new('RGBA', (300, 330), (150, 112, 40, 255)); d = ImageDraw.Draw(im)
d.rectangle([10, 10, 289, 319], outline=(214, 172, 70, 255), width=8); d.rectangle([30, 30, 269, 299], fill=(176, 166, 140, 255))
d.ellipse([105, 70, 195, 170], fill=(40, 36, 34, 255)); d.pieslice([60, 160, 240, 380], 180, 360, fill=(36, 34, 36, 255))
d.rectangle([30, 270, 269, 299], fill=(36, 34, 36, 255))
put('portrait', weather(im, 0.02, 80), 0, y)
# ---- operation map (5.5 x 1.7): parchment, green patches, blue river, red marks
mw, mh = 1100, 340
pm = np.ones((mh, mw, 4), np.float32) * 255; n = noise2(mw, mh, 5, 5, 81)
pm[..., 0] = 214 * (0.85 + 0.15 * n); pm[..., 1] = 198 * (0.85 + 0.15 * n); pm[..., 2] = 150 * (0.82 + 0.18 * n)
g = noise2(mw, mh, 4, 4, 82) > 0.55; pm[g, 0] *= 0.62; pm[g, 1] *= 0.86; pm[g, 2] *= 0.58
im = Image.fromarray(pm.astype(np.uint8)); d = ImageDraw.Draw(im)
pts = [(0, 210)] + [(x, 210 + 40 * math.sin(x * 0.012) + 20 * math.sin(x * 0.041)) for x in range(0, mw, 20)]
d.line(pts, fill=(40, 90, 170, 255), width=9)
for k in range(12): d.line([(k * 100, 0), (k * 100, mh)], fill=(90, 80, 60, 120), width=1)
for k in range(4): d.line([(0, k * 100), (mw, k * 100)], fill=(90, 80, 60, 120), width=1)
d.ellipse([640, 80, 760, 200], outline=(200, 20, 20, 255), width=8)
for x0, y0 in ((200, 120), (380, 250), (850, 150)):
    d.polygon([(x0, y0), (x0 + 60, y0 - 20), (x0 + 50, y0 + 10)], fill=(200, 20, 20, 255))
d.line([(150, 300), (420, 180), (700, 140)], fill=(20, 20, 160, 255), width=6)
d.rectangle([2, 2, mw - 3, mh - 3], outline=(60, 50, 40, 255), width=4)
put('opmap', im, 600, 1580)
# ---- lit window card (blinds/curtains + warm light), 280 x 216; dark interior card
im = Image.new('RGBA', (280, 216), (255, 196, 120, 255)); d = ImageDraw.Draw(im)
gx = np.linspace(0, 1, 280); gy = np.linspace(0, 1, 216)
a = np.asarray(im).astype(np.float32); a[..., :3] *= (0.55 + 0.45 * np.exp(-((gx[None, :] - 0.5) ** 2) * 6) * (1 - 0.5 * gy[:, None]))[..., None]
im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im)
d.rectangle([0, 0, 64, 216], fill=(150, 60, 38, 255)); d.rectangle([216, 0, 280, 216], fill=(150, 60, 38, 255))
for k in range(0, 64, 9): d.line([(k, 0), (k + 3, 216)], fill=(110, 40, 26, 255), width=3); d.line([(216 + k, 0), (219 + k, 216)], fill=(110, 40, 26, 255), width=3)
d.rectangle([0, 0, 280, 18], fill=(90, 36, 22, 255))
d.rectangle([132, 0, 148, 216], fill=(60, 40, 28, 255)); d.rectangle([0, 100, 280, 112], fill=(60, 40, 28, 255))
put('window_lit', im, 300, 1236)
im = Image.new('RGBA', (280, 216), (40, 36, 30, 255)); d = ImageDraw.Draw(im)
d.rectangle([132, 0, 148, 216], fill=(20, 18, 16, 255)); d.rectangle([0, 100, 280, 112], fill=(20, 18, 16, 255))
put('window_dark', im, 300, 1456)
y = 1764
# ---- propaganda poster (portrait) + notice board paper
im = Image.new('RGBA', (180, 255), (196, 30, 24, 255)); d = ImageDraw.Draw(im)
d.polygon([(0, 255), (90, 90), (180, 255)], fill=(230, 190, 60, 255)); star(d, 90, 66, 45, 18, (240, 230, 210, 255))
d.text((90, 226), '총폭탄 정신', font=font(FEB, 26), fill=(250, 245, 230, 255), anchor='mm')
put('poster', weather(im, 0.1, 90), 0, y)
im = Image.new('RGBA', (180, 255), (226, 220, 200, 255)); d = ImageDraw.Draw(im)
d.text((90, 24), '근 무 표', font=font(FB, 24), fill=BLK, anchor='mm')
for k in range(8): d.line([(14, 52 + k * 26), (166, 52 + k * 26)], fill=(60, 60, 60, 255), width=2)
for k in range(4): d.line([(14 + k * 50, 52), (14 + k * 50, 234)], fill=(60, 60, 60, 255), width=2)
put('roster', weather(im, 0.05, 91), 180, y)
# ---- stains (alpha grunge): rust streaks, water streaks, ground splash band
for i in range(3):
    w_, h_ = 180, 600; n = noise2(w_, h_, 3, 5, 100 + i); col = np.zeros((h_, w_, 4), np.float32)
    xs = np.linspace(-1, 1, w_)[None, :]; ys = np.linspace(0, 1, h_)[:, None]
    streak = np.exp(-(xs * (2.5 + 2 * noise2(w_, h_, 1.5, 2, 110 + i))) ** 2) * (1 - ys) ** 1.3
    fine = noise2(w_, h_, 30, 2, 120 + i) * np.clip(noise2(w_ * 1, h_, 12, 3, 130 + i) * 2 - 0.5, 0, 1)
    al = np.clip(streak * (0.5 + 0.8 * n) * (0.6 + 0.6 * fine), 0, 1) * 0.85
    c = (92, 48, 24) if i < 2 else (40, 38, 34)
    col[..., 0], col[..., 1], col[..., 2], col[..., 3] = c[0], c[1], c[2], al * 255
    put(f'streak{i}', Image.fromarray(col.astype(np.uint8)), 1460 + i * 185, 976)
w_, h_ = 700, 120; n = noise2(w_, h_, 10, 5, 140); ys = np.linspace(0, 1, h_)[:, None]
al = np.clip((ys ** 1.5) * (0.4 + 0.9 * n) * 1.1, 0, 1)
col = np.zeros((h_, w_, 4), np.float32); col[..., 0], col[..., 1], col[..., 2], col[..., 3] = 58, 50, 38, al * 230
put('splash', Image.fromarray(col.astype(np.uint8)), 360, 1924)
w_, h_ = 256, 256; n = noise2(w_, h_, 4, 5, 150); xs = np.linspace(-1, 1, w_)[None, :]; ys = np.linspace(-1, 1, h_)[:, None]
al = np.clip((1 - np.sqrt(xs ** 2 + ys ** 2)) * 1.4 * (0.4 + n), 0, 1)
col = np.zeros((h_, w_, 4), np.float32); col[..., 0], col[..., 1], col[..., 2], col[..., 3] = 14, 12, 10, al * 220
put('oilspot', Image.fromarray(col.astype(np.uint8)), 1710, 1580)
atlas.save(os.path.join(TEX, 'decals_base.png'))
json.dump({'size': [W, H], 'rects': R}, open(os.path.join(TEX, 'decals_base.json'), 'w'), indent=1)
print('decals', len(R), 'max', max(r[2] for r in R.values()), max(r[3] for r in R.values()))
for a in R:
    for b in R:
        ra, rb = R[a], R[b]
        if a < b and ra[0] < rb[2] and rb[0] < ra[2] and ra[1] < rb[3] and rb[1] < ra[3]: print('OVERLAP', a, b)

# =========================== foliage cards ===========================
def needle_card(seed, size=1024):
    """Pine needle spray card: several twigs with dense needle tufts.  RGBA (alpha = needles)."""
    g = random.Random(seed)
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for twig in range(5):
        x0 = size * (0.1 + 0.8 * twig / 4); y0 = size * 0.98
        ang = -math.pi / 2 + g.uniform(-0.35, 0.35); L = size * g.uniform(0.55, 0.85)
        pts = [(x0 + math.cos(ang) * L * t + math.sin(t * 3 + twig) * 12, y0 + math.sin(ang) * L * t) for t in np.linspace(0, 1, 30)]
        d.line(pts, fill=(70, 46, 30, 255), width=7)
        for i, (px, py) in enumerate(pts[3:]):
            t = i / len(pts)
            for k in range(9):
                a = ang + g.choice((-1, 1)) * g.uniform(0.35, 1.1); l = size * g.uniform(0.05, 0.1) * (1.1 - 0.5 * t)
                c = g.uniform(0.75, 1.15)
                col = (int(34 * c), int(58 * c), int(28 * c), 255)
                d.line([(px, py), (px + math.cos(a) * l, py + math.sin(a) * l)], fill=col, width=g.choice((2, 3)))
    return im

def broad_card(seed, size=1024):
    g = random.Random(seed)
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.line([(size * 0.5, size), (size * 0.5, size * 0.1)], fill=(80, 60, 40, 255), width=8)
    for k in range(70):
        t = g.uniform(0.1, 0.95); px = size * 0.5 + g.uniform(-0.38, 0.38) * size * (1 - t * 0.6); py = size * (1 - t * 0.9)
        r = size * g.uniform(0.035, 0.06); a = g.uniform(0, math.pi * 2); c = g.uniform(0.7, 1.2)
        col = (int(52 * c), int(84 * c), int(30 * c), 255)
        pts = [(px + math.cos(a + s) * r * (1.6 if abs(s) < 0.1 or abs(s - math.pi) < 0.1 else 0.7), py + math.sin(a + s) * r * (1.6 if abs(s) < 0.1 or abs(s - math.pi) < 0.1 else 0.7)) for s in np.linspace(0, 2 * math.pi, 12)]
        d.polygon(pts, fill=col)
        d.line([(px, py), (size * 0.5, py + 20)], fill=(70, 60, 36, 255), width=2)
    return im

def grass_card(seed, size=512):
    g = random.Random(seed)
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for k in range(140):
        x = g.uniform(0.05, 0.95) * size; h = g.uniform(0.35, 0.98) * size; lean = g.uniform(-0.25, 0.25) * size
        c = g.uniform(0.6, 1.25); dry = g.random() < 0.3
        col = (int((92 if dry else 58) * c), int((86 if dry else 88) * c), int((46 if dry else 34) * c), 255)
        pts = [(x + lean * (t ** 2), size - h * t) for t in np.linspace(0, 1, 8)]
        d.line(pts, fill=col, width=g.choice((2, 3, 4)))
    return im

for nm, fn, sz in (('leaf_pine', needle_card, 1024), ('leaf_broad', broad_card, 1024), ('grass_card', grass_card, 512)):
    im = fn(3, sz)
    a = np.asarray(im).astype(np.float32)
    # dilate colour into transparent texels so mip/alpha-test edges do not go black
    rgb = Image.fromarray(a[..., :3].astype(np.uint8)); al = a[..., 3]
    blur = np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32)
    wsum = blur[..., 3:4] / 255 + 1e-4
    fill = blur[..., :3] / wsum
    out = np.where(al[..., None] > 10, a[..., :3], fill)
    out = np.concatenate([np.clip(out, 0, 255), al[..., None]], -1)
    Image.fromarray(out.astype(np.uint8)).save(os.path.join(TEX, f'{nm}.png'))
print('cards ok')
