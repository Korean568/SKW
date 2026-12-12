/*
 * 게임 탭 아이콘(SVG, ../source/template.html 의 <link rel="icon">)을 512x512 PNG 로 바꿔
 * build/icon.png 에 저장한다. electron-builder 가 이 파일로 Windows .ico · macOS .icns · Linux 아이콘을 만든다.
 *
 * 한 번 만들어 커밋해 두면 되므로 빌드 때마다 돌릴 필요는 없다 (아이콘을 바꿨을 때만: npm run icon).
 * Playwright(Chromium) 가 필요하다: npm i -g playwright && npx playwright install chromium
 *
 * 제 3차 한국전쟁: node scripts/make-icon.js --tkw  → build/tkw/icon.svg (+ art.jpg, 홈 화면의 밤의 북한 기지) 에서 4장
 *   icon.png       512x512 RGBA, 둥근 사각형 (모서리 투명) — PC 앱 (electron-builder 의 .ico · .icns · Linux 아이콘)
 *   icon-1024.png  1024x1024 RGB, 꽉 찬 불투명 — iOS AppIcon · Android 스토어 아이콘
 *   icon-fg.png    1024x1024 RGBA, III 표지만 (가운데, 나머지 투명) — Android 적응형 아이콘 앞 층
 *   icon-bg.png    1024x1024 RGB, 밤의 기지 그림만 — Android 적응형 아이콘 뒤 층
 *   만든 PNG 와 원본(icon.svg · art.jpg)을 모두 커밋한다. SKW 아이콘(build/icon.png)은 건드리지 않는다.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
if (process.argv.includes('--tkw')) { tkwIcons(); return; } // 제 3차 한국전쟁 아이콘 (아래 함수 선언들만 씀) — SKW 아이콘은 아래 그대로
const tpl = fs.readFileSync(path.join(ROOT, '..', 'source', 'template.html'), 'utf8');
const m = tpl.match(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/);
if (!m) { console.error('template.html 에서 SVG 아이콘을 찾지 못했습니다'); process.exit(1); }
const svg = decodeURIComponent(m[1]).replace(/^<svg /, '<svg width="512" height="512" ');

let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  console.error('playwright 가 없습니다 (npm i -g playwright 후 NODE_PATH 를 맞추거나 npm i playwright)');
  process.exit(1);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${svg}</body></html>`);
  const out = path.join(ROOT, 'build', 'icon.png');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.locator('svg').screenshot({ path: out, omitBackground: true });
  await browser.close();
  console.log('icon →', out, fs.statSync(out).size, 'bytes');
})().catch((e) => { console.error(e); process.exit(1); });

// ── 제 3차 한국전쟁 아이콘 (--tkw) ─────────────────────────────────────────────
// SVG 를 Chromium 의 canvas 에 그려 픽셀을 받고, PNG 는 여기서 직접 쓴다 (RGB 는 알파 없이 — App Store 는 투명한 아이콘을 받지 않음)
function crcTable() { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; }
function crc32(b) { const T = crc32.t || (crc32.t = crcTable()); let c = -1; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; } // 함수 선언만 (위에서 일찍 돌아가도 쓸 수 있게)
function png(w, h, rgba, alpha) { // rgba: 펴진 RGBA 바이트 → 8비트 RGB(2) 또는 RGBA(6) PNG, 비월 없음
  const ch = alpha ? 4 : 3, row = w * ch + 1, raw = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) raw[y * row + 1 + x * ch + c] = rgba[(y * w + x) * 4 + c];
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length), td = Buffer.concat([Buffer.from(t, 'latin1'), d]); b.writeUInt32BE(d.length, 0); td.copy(b, 4); b.writeUInt32BE(crc32(td), 8 + d.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function tkwIcons() {
  const DIR = path.join(ROOT, 'build', 'tkw');
  const art = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(DIR, 'art.jpg')).toString('base64');
  const src = fs.readFileSync(path.join(DIR, 'icon.svg'), 'utf8').replace(/<!--[^]*?-->/g, '').replace('href="art.jpg"', () => `href="${art}"`);
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) {
    console.error('playwright 가 없습니다 (npm i -g playwright 후 NODE_PATH 를 맞추거나 npm i playwright)');
    process.exit(1);
  }
  // 층 고르기: bg = 그림만 · fg = 표지만 · all = 둘 다 · round = 둥근 모서리로 자름
  const variant = (o) => {
    let s = src;
    if (!o.bg) s = s.replace(/<g id="bg">[^]*?<\/g>/, '');
    if (!o.fg) s = s.replace(/<g id="fg">[^]*<\/g>\s*<\/g>/, '</g>');
    if (o.round) s = s.replace('<g id="all">', '<g id="all" clip-path="url(#rr)">');
    return s;
  };
  const OUT = [
    ['icon.png', 512, { bg: 1, fg: 1, round: 1 }, true],
    ['icon-1024.png', 1024, { bg: 1, fg: 1 }, false],
    ['icon-fg.png', 1024, { fg: 1 }, true],
    ['icon-bg.png', 1024, { bg: 1 }, false],
  ];
  (async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    for (const [name, size, o, alpha] of OUT) {
      const b64 = await page.evaluate(async ({ svg, size }) => {
        const img = new Image(); img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        await img.decode();
        const c = document.createElement('canvas'); c.width = c.height = size;
        const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, size, size);
        const d = g.getImageData(0, 0, size, size).data; let s = '';
        for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000));
        return btoa(s);
      }, { svg: variant(o), size });
      const rgba = Buffer.from(b64, 'base64');
      if (!alpha) for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 255) throw new Error(`${name}: 투명한 픽셀이 있습니다 (불투명이어야 함)`);
      const f = path.join(DIR, name);
      fs.writeFileSync(f, png(size, size, rgba, alpha));
      console.log(`icon → ${f} ${size}x${size} ${alpha ? 'RGBA' : 'RGB'} ${fs.statSync(f).size} bytes`);
    }
    await browser.close();
  })().catch((e) => { console.error(e); process.exit(1); });
}
