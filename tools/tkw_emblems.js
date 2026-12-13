/* 제 3차 한국전쟁 부대 마크 → source/mod_tkwemb.js 의 SRC (투명 WebP data URI, 긴 변 256 px · 여백 자름 · 하나 25 KB 이하)
     NODE_PATH=$(npm root -g) node tools/tkw_emblems.js <원본 폴더> [mod_tkwemb.js]
     원본 폴더 (올려 준 그림 — 저장소에 넣지 않음): wolf808.png (제808특수임무대) · sdt.png (군사경찰 특수임무대) · sou.svg (경찰특공대) · cia.svg · fbi.svg
     Chromium (Playwright) 이 그림을 그리고 (SVG 도 브라우저 그대로) 캔버스의 WebP 로 담음 → mod_tkwemb.js 의 `const SRC = {` … `};` 줄만 바꿈 */
const fs = require('fs'), path = require('path');
const dir = process.argv[2], out = process.argv[3] || path.join(__dirname, '..', 'source', 'mod_tkwemb.js');
if (!dir) { console.log('사용법: node tools/tkw_emblems.js <원본 폴더> [mod_tkwemb.js]'); process.exit(2); }
const FILES = [['808', 'wolf808.png'], ['sdt', 'sdt.png'], ['sou', 'sou.svg'], ['cia', 'cia.svg'], ['fbi', 'fbi.svg']], SIDE = 256, MAXB = 25 * 1024; // 쪽 순서 = 무전기 단추 순서
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), p = await b.newPage(); const L = [];
  for (const [k, f] of FILES) {
    const buf = fs.readFileSync(path.join(dir, f)), svg = /\.svg$/i.test(f);
    let ar = 0; if (svg) { const s = buf.toString('utf8'), vb = s.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/), w = s.match(/<svg[^>]*\swidth="([\d.]+)/), h = s.match(/<svg[^>]*\sheight="([\d.]+)/); ar = vb ? vb[1] / vb[2] : w && h ? w[1] / h[1] : 1; } // SVG: 가로세로 비 (viewBox · width/height)
    const url = `data:${svg ? 'image/svg+xml' : 'image/png'};base64,${buf.toString('base64')}`;
    const r = await p.evaluate(async ({ url, ar, SIDE, MAXB }) => {
      const im = new Image(); im.src = url; await im.decode();
      const BIG = 1024, w0 = ar ? (ar >= 1 ? BIG : Math.round(BIG * ar)) : im.naturalWidth, h0 = ar ? (ar >= 1 ? Math.round(BIG / ar) : BIG) : im.naturalHeight; // SVG 는 크게 그린 뒤 줄임
      const c = new OffscreenCanvas(w0, h0), x = c.getContext('2d'); x.drawImage(im, 0, 0, w0, h0);
      const d = x.getImageData(0, 0, w0, h0).data; let x0 = w0, y0 = h0, x1 = -1, y1 = -1;
      for (let y = 0; y < h0; y++) for (let i = 0; i < w0; i++) if (d[(y * w0 + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; } // 여백 자르기 (거의 투명한 칸 무시)
      let cw = x1 - x0 + 1, ch = y1 - y0 + 1, src = c, sx = x0, sy = y0;
      const s = SIDE / Math.max(cw, ch), tw = Math.round(cw * s), th = Math.round(ch * s);
      while (cw * .5 > tw) { const n = new OffscreenCanvas(Math.round(cw / 2), Math.round(ch / 2)), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, sx, sy, cw, ch, 0, 0, n.width, n.height); src = n; sx = sy = 0; cw = n.width; ch = n.height; } // 반씩 줄여 부드럽게
      const e = document.createElement('canvas'); e.width = tw; e.height = th; const q = e.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, sx, sy, cw, ch, 0, 0, tw, th);
      let v = '', qu = .86; for (; qu > .3; qu -= .04) { v = e.toDataURL('image/webp', qu); if (atob(v.split(',')[1]).length <= MAXB) break; }
      return { v, w: tw, h: th, q: +qu.toFixed(2), n: atob(v.split(',')[1]).length, webp: v.startsWith('data:image/webp') };
    }, { url, ar, SIDE, MAXB });
    if (!r.webp) throw new Error('이 Chromium 은 WebP 로 담지 못함');
    console.log(`  ${k.padEnd(4)} ${f.padEnd(12)} ${r.w}×${r.h}  품질 ${r.q}  ${(r.n / 1024).toFixed(1)} KB`); L.push([k, r.v, r.n]);
  }
  await b.close();
  const js = fs.readFileSync(out, 'utf8'), a = js.indexOf('const SRC = {\n'), z = js.indexOf('\n  };', a);
  if (a < 0 || z < 0) throw new Error(out + ' 에 `const SRC = {` … `  };` 줄이 없음');
  fs.writeFileSync(out, js.slice(0, a) + 'const SRC = {\n' + L.map(([k, v]) => `    '${k}': '${v}',`).join('\n') + js.slice(z));
  console.log(`=> ${out}  모두 ${(L.reduce((s, x) => s + x[2], 0) / 1024).toFixed(1)} KB`);
})().catch(e => { console.error(e); process.exit(1); });
