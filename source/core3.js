'use strict';
const T3 = THREE3, TSL = T3.TSL; // ENGINE 3 core: three r187 (vendor/three3.js IIFE) · same G API as core.js (core.js stays frozen for Ship War)
const G = { mods: {}, order: [], errors: [], params: new URLSearchParams(location.search), time: 0, dt: 0, frame: 0, fps: 60, keys: {}, lights: [], modelData: {}, engine: 3, warn3: [], log3: [], legacyHits: {}, pending: new Set() };
window.G = G;
const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
};
const M4 = { // column-major Float32Array(16) — same layout as THREE.Matrix4.elements
  ident: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  persp(fovy, aspect, near) { // reversed-Z, infinite far (legacy maths for modules; three builds its own projection)
    const f = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
    o[0] = f / aspect; o[5] = f; o[11] = -1; o[14] = near; return o;
  },
  ortho(l, r, b, t, n, f) { // standard z 0..1
    const o = new Float32Array(16);
    o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -1 / (f - n);
    o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -n / (f - n); o[15] = 1; return o;
  },
  lookAt(e, t, up) {
    const z = V3.norm(V3.sub(e, t)), x = V3.norm(V3.cross(up, z)), y = V3.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V3.dot(x, e), -V3.dot(y, e), -V3.dot(z, e), 1]);
  },
  invert(m) {
    const o = new Float32Array(16), a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7],
      a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15],
      b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11,
      b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30,
      b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32,
      d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d;
    return o;
  },
  trs(p, yaw = 0, pitch = 0, roll = 0, s = 1) { // T·Ry(yaw)·Rx(-pitch)·Rz(roll)·S · model forward +Z, up +Y, port +X
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    return new Float32Array([
      (cr * cy - sr * sp * sy) * s, sr * cp * s, (-cr * sy - sr * sp * cy) * s, 0,
      (-sr * cy - cr * sp * sy) * s, cr * cp * s, (sr * sy - cr * sp * cy) * s, 0,
      cp * sy * s, sp * s, cp * cy * s, 0, p[0], p[1], p[2], 1]);
  },
  fromDir(p, d, roll = 0, s = 1) { return M4.trs(p, Math.atan2(d[0], d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), roll, s); },
  point: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
};
G.T3 = T3; G.V3 = V3; G.M4 = M4;
G.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
G.lerp = (a, b, t) => a + (b - a) * t;
G.rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
G.err = m => { m = String(m); if (G.errors.length < 40 && !G.errors.includes(m)) { G.errors.push(m); console.error('[SKW]', m); errSoon(); } };
G.L = (ko, en) => { // language: ?lang= > localStorage 'skw-lang' > browser (same rule as mod_i18n, works before it loads)
  let l = G.i18n && G.i18n.lang; const q = G.params.get('lang');
  if (!l && (q === 'en' || q === 'ko')) l = q;
  if (!l) try { const s = localStorage.getItem('skw-lang'); if (s === 'en' || s === 'ko') l = s; } catch (e) { }
  if (!l) l = (navigator.languages && navigator.languages.length ? [...navigator.languages] : [navigator.language || 'ko']).some(x => /^ko/i.test(x)) ? 'ko' : 'en';
  return l === 'en' ? en : ko;
};
{ const u = navigator.userAgent || ''; G.os = /iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/i.test(u) ? 'android' : 'desktop'; }
const esc = s => String(s).replace(/[&<>\x22\x27]/g, c => '&#' + c.charCodeAt(0) + ';'); // quotes as \x escapes (build.js shrinkWgsl tokenizer)
const step = G.params.has('step'), forceGL = G.params.has('gl') && G.params.get('gl') !== '0'; // ?gl=1 → WebGL2 backend
G.diag = () => { // one technical line (error box · fatal screen · shot.js)
  const R = G.R, P = G.pool, hits = Object.values(G.legacyHits).reduce((a, b) => a + b, 0);
  return [navigator.userAgent, G.gpuInfo && `GPU ${G.gpuInfo.name} (${G.gpuInfo.vendor || '?'})`, G.Q && G.Q.name, G.targets && G.targets.w && `${G.targets.w}x${G.targets.h}`,
    G.gpuInfo && G.gpuInfo.backend, 'three r' + T3.REVISION, R && (G.revZ ? 'revZ' : 'stdZ'), G.texLimit && 'tex ' + G.texLimit,
    P && `pool ${P.size}/${P.mode || '?'}`, hits && 'legacy ' + hits, G.tsOn ? 'ts' : G.tsWhy && 'ts-off ' + G.tsWhy, G.mode].filter(Boolean).join(' · ');
};
let cssDone = 0;
const ensureCss = () => { // error box · fatal screen buttons (both template3.html and dev.html)
  if (cssDone || !document.head) return; cssDone = 1;
  const s = document.createElement('style'); document.head.appendChild(s);
  s.textContent = `#skwerr{position:fixed;left:8px;top:8px;z-index:98;max-width:min(480px,calc(100vw - 16px));max-height:60vh;overflow:auto;padding:8px 10px;border:1px solid #a54;border-radius:8px;background:#1a0b0be8;color:#fdd;font:12px/1.45 ui-monospace,monospace;pointer-events:auto;-webkit-user-select:text;user-select:text;overflow-wrap:anywhere}
#skwerr b{color:#ff9a7a}#skwerr ol{margin:4px 0;padding-left:18px}#skwerr small,#fatal small{display:block;margin:4px 0;opacity:.65;font:11px/1.4 ui-monospace,monospace;overflow-wrap:anywhere}
#skwerr button{float:right;margin:-4px -6px 0 8px;font:16px/1 sans-serif;color:#fdd;background:none;border:0;padding:4px 8px;cursor:pointer}
#fatal button{font:inherit;font-weight:600;padding:7px 18px;color:#012;background:#8df;border:0;border-radius:6px;cursor:pointer}
#fatal{overflow:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain;place-items:start center;padding:10px 0;box-sizing:border-box}
#fatal>div{margin:auto 12px;max-width:min(580px,calc(100vw - 24px));max-height:none;overflow:visible;box-sizing:border-box}
@media(max-height:520px){#fatal>div{padding:14px 18px}#fatal h1{font-size:19px;margin-bottom:8px}#fatal ul{margin:6px 0;padding-left:20px}}`;
};
let eb, ebT = 0;
const errBox = () => { // G.errors as a small box (top left) — × closes it, a new error shows it again
  ebT = 0; if (!document.body || G.dead) return; ensureCss();
  if (!eb) { eb = document.createElement('div'); eb.id = 'skwerr'; eb.setAttribute('data-i18n-skip', ''); document.body.appendChild(eb); eb.onclick = e => { if (e.target.dataset.x) eb.style.display = 'none'; }; }
  const dbg = G.params.has('debug') && G.R ? `<br>three r${T3.REVISION} · ${esc(G.gpuInfo && G.gpuInfo.backend)} · tex ${G.texLimit} · revZ ${G.revZ} · dpr ${devicePixelRatio} · ${innerWidth}x${innerHeight}`
    + `<br>legacy: ${esc(JSON.stringify(G.legacyHits))}<br>warn3: ${esc(G.warn3.slice(0, 8).join(' | ').slice(0, 900))}` : '';
  eb.style.display = '';
  eb.innerHTML = `<button data-x="1" aria-label="close">×</button><b>${G.errors.length ? G.L('오류가 발생했습니다', 'Something went wrong') : 'debug'}</b><div>${G.errors.length ? G.L('이 상자를 캡처해서 보내 주시면 고치는 데 큰 도움이 됩니다.', 'Please send a screenshot of this box — it helps us fix it.') : ''}</div>`
    + `<small>${esc(G.diag())}${dbg}</small><ol>${G.errors.slice(0, 6).map(m => `<li>${esc(m.length > 200 ? m.slice(0, 200) + '…' : m)}</li>`).join('')}</ol>`;
};
const errSoon = () => { ebT || (ebT = setTimeout(errBox, 60)); };
const ext = s => /(^|[\s(@])(chrome|moz|safari(-web)?|ms-browser)-extension:|webkit-masked-url:/.test(String(s || '')); // browser-extension scripts are not game errors
const benign = x => !!x && (G.lostWhy && /Instance dropped|external Instance reference|Device (was )?(lost|destroyed)/i.test(x.message || x) || /^(AbortError|NotAllowedError|SecurityError|WrongDocumentError)$/.test(x.name) || /pointer ?lock|exited the lock|fullscreen|ResizeObserver loop|^Script error\.?$/i.test(x.message || x) || ext(x.stack));
addEventListener('error', e => { if (e.message && !benign(e.error) && !benign(e) && !ext(e.filename)) G.err(`${e.message} @${String(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno}`); });
const goneRe = /Instance dropped|external Instance reference/i; // WebGPU instance / device already gone: these rejections can arrive before onDeviceLost
addEventListener('unhandledrejection', e => { const r = e.reason, m = String(r && r.message || r); if (goneRe.test(m) && G.R && G.R.backend && G.R.backend.isWebGPUBackend) { e.preventDefault(); return G.lost('[GPU] ' + m); } if (!benign(r)) G.err('[promise] ' + (r && (r.stack || r.message) || r)); });
G.mode = new URLSearchParams(location.search).get('mode') === 'naval' ? 'naval' : 'story'; // build.js story/TKW branch substitutes 'story'
G.register = (name, mod, mode) => { if (mode && mode !== G.mode) return mod; G.mods[name] = mod; G.order.push(mod); return mod; };
G.ui = document.getElementById('ui');
G.el = (tag, props = {}, parent = G.ui) => { const e = document.createElement(tag); Object.assign(e, props); parent.appendChild(e); return e; };
G.css = t => { G.el('style', { textContent: t }, document.head); };
G.tr = s => s; // mod_i18n replaces it
G.fatal = (title, html, detail) => { // fatal screen: title + tips (HTML) + Reload + one technical line
  G.dead = true; console.error('[SKW fatal]', title, detail || ''); ensureCss(); eb && (eb.style.display = 'none');
  try { G.R && G.R.setAnimationLoop(null); } catch (e) { }
  (document.getElementById('fatal') || G.el('div', { id: 'fatal' }, document.body)).innerHTML = `<div><h1>${title}</h1>${html}<p><button onclick="location.reload()">${G.L('다시 시작', 'Reload')}</button></p>`
    + `${detail ? `<p><code>${esc(String(detail).slice(0, 400))}</code></p>` : ''}${G.errors.length ? `<small>${esc(G.errors.slice(0, 3).join(' | ').slice(0, 600))}</small>` : ''}<small>${esc(G.diag())}</small></div>`;
};
G.gpuTips = () => { // tips when neither WebGPU nor WebGL2 works: this device first (bold), the others below (short)
  const L = G.L, os = G.os;
  if (window.skwDesktop && window.skwDesktop.platform === 'ios') return `<p>${L('이 게임은 <b>WebGPU</b> 또는 <b>WebGL2</b> 가 필요합니다.', 'This game needs <b>WebGPU</b> or <b>WebGL2</b>.')}</p><ul>`
    + L('<li><b>iPhone · iPad</b>: iOS / iPadOS 를 최신 버전으로 업데이트해 주세요 (설정 › 일반 › 소프트웨어 업데이트)</li>'
      + '<li>차단 모드(Lockdown Mode)를 켰다면 이 앱을 예외로 두세요 (설정 › 개인정보 보호 및 보안 › 차단 모드 › 웹 브라우징 구성). 저전력 모드에서는 느려질 수 있습니다</li>'
      + '<li>다른 앱을 닫고 아래 <b>다시 시작</b>을 눌러 보세요. 그래도 안 되면 이 기기에서는 게임을 실행할 수 없습니다</li>',
      '<li><b>iPhone · iPad</b>: update iOS / iPadOS to the latest version (Settings › General › Software Update)</li>'
      + '<li>If Lockdown Mode is on, exclude this app (Settings › Privacy &amp; Security › Lockdown Mode › Configure Web Browsing). Low Power Mode may slow the game down</li>'
      + '<li>Close other apps and tap <b>Reload</b> below. If it still does not work, this device cannot run the game</li>') + '</ul>';
  const T = {
    ios: L('<b>iPhone · iPad</b>: 최신 iOS / iPadOS 의 Safari (설정 › 일반 › 소프트웨어 업데이트). 저전력 모드에서는 느려질 수 있습니다.',
      '<b>iPhone · iPad</b>: Safari on an up-to-date iOS / iPadOS (Settings › General › Software Update). Low Power Mode may slow it down.'),
    android: L('<b>Android</b>: 최신 Chrome (Play 스토어에서 Chrome · Android System WebView 업데이트)',
      '<b>Android</b>: an up-to-date Chrome (update Chrome and Android System WebView in the Play Store)'),
    desktop: L('<b>PC</b>: 최신 <b>Chrome · Edge · Firefox · Safari</b> (WebGPU 가 없으면 WebGL2 로 실행됩니다)',
      '<b>PC</b>: a current <b>Chrome, Edge, Firefox or Safari</b> (it runs on WebGL2 when WebGPU is missing)'),
  };
  const inApp = os === 'ios' ? L('<li>카카오톡 등 다른 앱 안에서 열었다면 Safari 로 열어 주세요</li>', '<li>If you opened this inside another app (KakaoTalk, Instagram…), open it in Safari.</li>') : '';
  const pc = os === 'desktop' ? L('<li>브라우저 설정에서 <b>하드웨어 가속</b> 켜기 → 브라우저 재시작 · 그래픽 드라이버 업데이트 · 주소창 <code>chrome://gpu</code> 에서 WebGL2 · WebGPU 상태 확인</li>',
    '<li>Turn on <b>hardware acceleration</b> in the browser settings and restart it · update the graphics driver · check WebGL2 / WebGPU at <code>chrome://gpu</code></li>') : '';
  const slow = L('<li>느린 기기에서는 설정에서 그래픽 등급을 낮춰 주세요</li>', '<li>On a slow device, lower the graphics tier in the settings</li>');
  return `<p>${L('이 게임은 <b>WebGPU</b> 또는 <b>WebGL2</b> 가 필요합니다.', 'This game needs <b>WebGPU</b> or <b>WebGL2</b>.')}</p><ul><li>${T[os]}</li>${inApp}${pc}${slow}${['ios', 'android', 'desktop'].filter(k => k !== os).map(k => `<li style="opacity:.7">${T[k]}</li>`).join('')}</ul>`;
};

G.TIER_NAMES = ['Very Low', 'Low', 'Medium Low', 'Medium', 'Medium High', 'Medium Super', 'High', 'Super', 'Max', 'Ultra']; // 10 tiers (DESIGN §2.3) · legacy LOW=1 MEDIUM=4 HIGH=7
G.TIERS = (() => {
  const K = 'scale dprCap maxPx msaa shadowRes pcf shadowDist cloudSteps cloudDiv cloudMap bloomLv particles lights aniso ocean refract'.split(' ');
  const K3 = 'aa csm ao aoSamples ssr godrays beams volMush envRes texMax lodBias veg peopleShadowM dof flare heat fxCpuMax spots'.split(' ');
  const A = [ //  scale dpr  maxPx  msaa shRes pcf shD  cStp cDiv cMap bLv  parts  lt an oc rf
    [.75,  1,    1.4e6, 1,    0,    0,  1,    0,   4,   0,    0,  300,   2, 1,  0, 0], // 1 Very Low — phones, UHD 620, SwiftShader (2D cloud layer, no march)
    [.8,   1,    1.5e6, 1,    1024, 1,  1,    14,  3,   0,    3,  800,   3, 2,  0, 0], // 2 Low — 1024 × 1 actors only
    [.9,   1.25, 2e6,   1,    2048, 1,  1,    18,  3,   256,  4,  2000,  4, 4,  1, 0], // 3 Medium Low
    [1,    1.5,  2.4e6, 1,    2048, 2,  1,    22,  3,   256,  5,  3000,  4, 4,  1, 0], // 4 Medium (= legacy MEDIUM)
    [1,    1.75, 3e6,   1,    2048, 2,  1,    28,  2.5, 256,  5,  4500,  5, 8,  1, 0], // 5 Medium High
    [1,    2,    3.6e6, 1,    2048, 2,  1,    36,  2,   512,  6,  7000,  6, 8,  2, 1], // 6 Medium Super
    [1,    2,    4.2e6, 1,    4096, 2,  1,    48,  2,   512,  6,  12000, 6, 8,  2, 1], // 7 High (= legacy HIGH)
    [1.15, 2,    5.6e6, 1,    4096, 2,  1,    56,  2,   512,  7,  16000, 8, 16, 2, 1], // 8 Super
    [1.3,  2,    7.4e6, 1,    6144, 2,  1.25, 64,  2,   768,  7,  20000, 8, 16, 2, 1], // 9 Max
    [1.5,  2,    10e6,  1,    8192, 2,  1.5,  72,  1.5, 1024, 8,  24000, 8, 16, 2, 1], // 10 Ultra
  ], B = [ // aa      csm ao  aoS ssr  god  beam vol envR texMax lod  veg  pSh dof fl ht fxCpu spots
    ['none', 0, 0,  0,  0,   0,   0,   0,  32,  512,  .5,  0,   0,  0,  0, 0, 300,  0],
    ['fxaa', 1, 0,  0,  0,   0,   0,   0,  64,  1024, .6,  .2,  25, 0,  0, 0, 800,  0],
    ['fxaa', 1, 0,  0,  0,   0,   0,   0,  64,  1024, .75, .35, 25, 0,  0, 0, 2000, 1],
    ['smaa', 2, 0,  0,  0,   .25, 0,   0,  128, 1024, .85, .5,  25, 0,  0, 0, 3000, 1],
    ['traa', 2, .5, 8,  0,   .25, 0,   1,  128, 1024, 1,   .6,  25, 0,  0, 0, 4500, 1],
    ['traa', 3, .5, 12, 0,   .5,  0,   1,  256, 2048, 1,   .75, 25, 1,  0, 0, 7000, 2],
    ['traa', 3, .5, 16, 0,   .5,  0,   1,  256, 2048, 1.25, 1,  60, 1,  1, 0, 8000, 2],
    ['traa', 4, 1,  16, .5,  .5,  24,  1,  256, 2048, 1.5, 1.25, 60, 1, 1, 1, 8000, 2],
    ['traa', 4, 1,  20, .5,  .5,  24,  1,  512, 2048, 1.75, 1.5, 60, 1, 1, 1, 8000, 4],
    ['traa', 4, 1,  24, 1,   .5,  32,  1,  512, 2048, 2,   2,   60, 1,  1, 1, 8000, 4],
  ];
  return A.map((r, i) => {
    const o = { name: G.TIER_NAMES[i], tier: i + 1, level: i < 2 ? 0 : i < 5 ? 1 : 2 };
    K.forEach((k, j) => o[k] = r[j]); K3.forEach((k, j) => o[k] = B[i][j]);
    o.clouds = o.level; o.bloom = +(o.bloomLv > 0);
    if (G.mode !== 'story' && o.tier < 5) o.shadowRes = 0; // naval rule kept (naval never runs on core3)
    o.shadows = +(o.shadowRes > 0); if (!o.shadows) o.csm = 0;
    return o;
  });
})();
G.PRESETS = {}; // name → preset; legacy LOW/MEDIUM/HIGH are non-enumerable aliases
G.TIERS.forEach(p => G.PRESETS[p.name] = p);
[['LOW', 1], ['MEDIUM', 4], ['HIGH', 7]].forEach(([k, t]) => Object.defineProperty(G.PRESETS, k, { value: G.TIERS[t - 1], enumerable: false }));
G.tierOf = q => { // 7 · '7' · 'ultra' · 'Medium High' · 'medium_high' · 'Low' (= t2) · 'LOW' (= t1) · 'MEDIUM' (= t4) · 'HIGH' (= t7) → preset | null
  if (q && typeof q === 'object' && q.tier) return G.TIERS[q.tier - 1];
  const s = String(q ?? '').trim(); if (!s) return null;
  if (/^\d+$/.test(s)) return G.TIERS[+s - 1] || null;
  if (/^(LOW|MEDIUM|HIGH)$/.test(s)) return G.PRESETS[s];
  const k = s.toLowerCase().replace(/[\s_-]+/g, '');
  return G.TIERS.find(p => p.name.toLowerCase().replace(/\s+/g, '') === k) || ({ med: G.TIERS[3], vlow: G.TIERS[0], max: G.TIERS[8] })[k] || null;
};
G.tierCap = 10; // cap for automatic picks (mod_touch lowers it); manual picks are not capped

G.env = { indoor: 0, sunAz: 40, sunEl: 26, cloud: .45, haze: .35, sea: .55, windDir: .6, windSpd: 9, fogDen: 1 / 9000, exposure: 1 };
G.sun = { dir: [0, 1, 0], col: [3, 3, 3] };
G.waves = new Float32Array(48); // 6 Gerstner waves: [dirx, dirz, amp, k, ω, Q, phase, 0]
G.envDirty = 1; // sky3 onEnv(): regenerate sky / fog / PMREM when set (sky3 clears it)
G.setEnv = (o = {}) => {
  const e = Object.assign(G.env, o), az = e.sunAz * Math.PI / 180, el = e.sunEl * Math.PI / 180, k = G.clamp(e.sunEl / 35, 0, 1), up = G.clamp(e.sunEl / 4 + .5, 0, 1);
  G.sun.dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  G.sun.col = [G.lerp(2.7, 3.8, k) * up, G.lerp(1.5, 3.5, k) * up, G.lerp(.72, 3.05, k) * up];
  const L = [150, 97, 61, 37, 23, 13], sp = [0, .38, -.45, .8, -.95, 1.35];
  for (let i = 0; i < 6; i++) {
    const kk = 2 * Math.PI / L[i], amp = e.sea * L[i] * .011 * (i < 2 ? 1 : .8), d = e.windDir + sp[i];
    G.waves.set([Math.sin(d), Math.cos(d), amp, kk, Math.sqrt(9.81 * kk), amp > 0 ? .62 / (kk * amp * 6) : 0, i * 1.7, 0], i * 8);
  }
  G.envDirty = 1;
};
G.waveAt = (x, z, t = G.time) => { // water height at world (x,z) (matches the old gerstner shader, one horizontal correction)
  let px = x, pz = z, h = 0; const w = G.waves;
  for (let it = 0; it < 2; it++) {
    let dx = 0, dz = 0; h = 0;
    for (let o = 0; o < 48; o += 8) {
      const th = w[o + 3] * (w[o] * px + w[o + 1] * pz) - w[o + 4] * t + w[o + 6], c = Math.cos(th) * w[o + 5] * w[o + 2];
      dx += w[o] * c; dz += w[o + 1] * c; h += w[o + 2] * Math.sin(th);
    }
    px = x - dx; pz = z - dz;
  }
  return h;
};
G.cloudMap = { view: null, x: 0, z: 0, size: 16000 }; // sky3 cloud-shadow map (texture node in .view) · centre snapped by sky3
G.setCloudMap = (view, size = 16000) => { G.cloudMap.view = view; G.cloudMap.size = size; };
G.addLight = (pos, rgb, intensity = 30, radius = 400, life = .4) => { G.lights.push({ pos: [...pos], rgb, intensity, radius, life, max: life }); };

const hit = k => { G.legacyHits[k] = (G.legacyHits[k] || 0) + 1; }; // null-GPU shim (DESIGN §1.5 step 1): unported modules init + run CPU logic, draw nothing · removed at M5 (gate legacy)
const NULLGPU = (() => {
  const h = { get: (t, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () { } : typeof k === 'symbol' ? undefined : P, apply: () => P, construct: () => P, set: () => true, has: () => true };
  const P = new Proxy(function () { }, h); return P;
})();
for (const [k, v] of [['dev', NULLGPU], ['shader', () => ({})], ['layout', () => ({})], ['bg0', {}], ['bg0s', {}], ['HDR', 'rgba16float'], ['DEPTH', 'depth32float'], ['fmt', 'bgra8unorm']])
  Object.defineProperty(G, k, { configurable: true, enumerable: false, get: () => (hit(k), v), set: () => { } });
for (const [k, v] of [['GPUBufferUsage', { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 }],
  ['GPUTextureUsage', { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 }], ['GPUShaderStage', { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 }], ['GPUMapMode', { READ: 1, WRITE: 2 }]])
  if (typeof globalThis[k] === 'undefined') globalThis[k] = Object.freeze(v); // WebGL2-only browsers: old modules read these constants at init

const { uniform } = TSL;
G.U = { // shared TSL uniform nodes, written once per tick from G.env / G.sun / G.Q (syncEnv)
  sunDir: uniform(new T3.Vector3(0, 1, 0)), sunCol: uniform(new T3.Vector3(3, 3, 3)), fogDen: uniform(1 / 9000), haze: uniform(.35), cloud: uniform(.45),
  wind: uniform(new T3.Vector3(0, 1, 9)), indoor: uniform(0), exposure: uniform(1), time: uniform(0), tier: uniform(4), level: uniform(1), cmap: uniform(new T3.Vector4(0, 0, 1 / 16000, 0)),
};
G.scene = new T3.Scene();
G.camera = new T3.PerspectiveCamera(50, 16 / 9, 1, 30000);
G.zoo = new T3.Group(); G.zoo.name = 'zoo'; G.zoo.visible = false; G.scene.add(G.zoo); // warm-up zoo: one hidden instance per material / geometry variant
G.sunLight = new T3.DirectionalLight(0xffffff, 1); G.sunLight.name = 'sun'; G.scene.add(G.sunLight, G.sunLight.target);
G.hemi = new T3.HemisphereLight(0xb4c6dc, 0x3a342c, .7); G.hemi.name = 'hemi'; G.scene.add(G.hemi); // default ambient until sky3 sets an environment node
G.godLight = G.sunLight;
const defSky = (() => { // built-in background while sky3 is absent / a placeholder: gradient + horizon band + glow toward the light
  const { Fn, vec3, mix, max, pow, dot, normalize, positionWorldDirection, smoothstep, clamp, exp } = TSL;
  return Fn(() => {
    const d = normalize(positionWorldDirection), y = d.y, s = G.U.sunDir, c = G.U.sunCol, k = clamp(max(c.x, max(c.y, c.z)).div(3.5), .08, 1);
    const sky = mix(vec3(.6, .68, .78), vec3(.1, .22, .48), pow(max(y, 0), .5)).add(vec3(.25, .2, .14).mul(exp(y.abs().mul(-28))));
    const glow = pow(max(dot(d, s), 0), 48).mul(vec3(.9, .75, .5));
    return mix(vec3(.13, .12, .1), sky.add(glow), smoothstep(-.03, .01, y)).mul(k);
  })();
})();
G.revZ = false; G.texLimit = 16; G.gpuMs = 0;
G.warm = o => { // register a hidden instance (Object3D / Material / BufferGeometry) for compile at boot, after setQuality, behind segment cards
  if (!o) return o;
  if (o.isObject3D) { if (!o.parent) G.zoo.add(o); }
  return o;
};
G.track = p => { // in-flight work that G.ready / G.test.run must wait for · a rejection is reported once through G.err
  const q = Promise.resolve(p).then(() => { }, e => { G.err('[pending] ' + (e && (e.stack || e.message) || e)); }).finally(() => G.pending.delete(q));
  G.pending.add(q); return p;
};
G.settle = async () => { while (G.pending.size) await Promise.all([...G.pending]); };

G.targets = {};
const hook = (h, ...a) => { for (const m of G.order) if (m[h]) m[h](...a); };
const live = m => m && !m.placeholder; // P01 placeholders (placeholder:1) count as absent → core3 built-in defaults
G.dyn = 1; // dynamic resolution factor (mod_gpu3 quantises it)
G.resize = quiet => {
  const Q = G.Q, T = G.targets, R = G.R, dpr = Math.min(devicePixelRatio || 1, Q.dprCap), vw = Math.max(1, innerWidth), vh = Math.max(1, innerHeight);
  const cw0 = Math.max(16, Math.round(vw * dpr)), ch0 = Math.max(16, Math.round(vh * dpr)), mt = G.maxTex || 8192;
  const s = Math.min(Q.scale * G.dyn, Math.sqrt(Q.maxPx / (cw0 * ch0)) * G.dyn, mt / cw0, mt / ch0), pr = dpr * Math.max(1, s);
  if (R) { if (R.getPixelRatio() !== pr) R.setPixelRatio(pr); R.setSize(vw, vh, false); }
  else if (G.canvas) { G.canvas.width = Math.floor(vw * pr); G.canvas.height = Math.floor(vh * pr); }
  T.cw = Math.max(16, G.canvas ? G.canvas.width : Math.floor(vw * pr)); T.ch = Math.max(16, G.canvas ? G.canvas.height : Math.floor(vh * pr));
  T.s = s; T.w = s < 1 ? Math.max(16, Math.round(cw0 * s) & ~1) : T.cw; T.h = s < 1 ? Math.max(16, Math.round(ch0 * s) & ~1) : T.ch;
  const P = G.mods.post; if (live(P) && P.setScale) P.setScale(Math.min(1, s));
  if (step && G.test.rt) G.test.rt.setSize(T.cw, T.ch);
  if (G.ready && !quiet) hook('onResize');
};
G.setQuality = (name, manual) => { // tier switch: name / number / legacy name (G.tierOf; unknown → Medium) · manual = user pick
  let Q = G.tierOf(name) || G.TIERS[3];
  if (!manual && Q.tier > G.tierCap) Q = G.TIERS[G.clamp(G.tierCap | 0, 1, 10) - 1];
  G.Q = Q; G.qManual = !!manual;
  G.U.tier.value = Q.tier; G.U.level.value = Q.level;
  G.resize(1);
  if (G.ready) { hook('onQuality', Q); hook('onResize'); }
};

G.cam = { pos: [0, 40, -200], target: [0, 10, 0], up: [0, 1, 0], fov: 50 * Math.PI / 180, near: 1 };
G.shadowFocus = [0, 0, 0]; G.shadowRange = 240;
const camKey = new Float64Array(13), camM = { view: new Float32Array(16), proj: new Float32Array(16), viewProj: new Float32Array(16) };
const lookAtInto = (o, e, t, u) => { // M4.lookAt without allocation
  let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0; o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0; o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
  o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); o[15] = 1;
};
const camMats = () => { // G.cam → view / proj / viewProj (cached; rebuilt only when a field changed) — the x, y, w rows equal three's camera
  const c = G.cam, T = G.targets, a = (T.cw || innerWidth || 1) / (T.ch || innerHeight || 1), k = camKey, near = Math.max(.01, c.near || .1), far = c.far ?? 30000;
  const v = [c.pos[0], c.pos[1], c.pos[2], c.target[0], c.target[1], c.target[2], c.up[0], c.up[1], c.up[2], c.fov, near, a, far];
  let same = 1; for (let i = 0; i < 13; i++) if (k[i] !== v[i]) { same = 0; k[i] = v[i]; }
  if (same && c.viewProj === camM.viewProj) return camM;
  lookAtInto(camM.view, c.pos, c.target, c.up);
  const f = 1 / Math.tan(c.fov / 2), p = camM.proj; p.fill(0); p[0] = f / a; p[5] = f; p[10] = -far / (far - near); p[11] = -1; p[14] = -far * near / (far - near);
  const m = camM.viewProj, A = p, B = camM.view;
  for (let col = 0; col < 4; col++) for (let r = 0; r < 4; r++) m[col * 4 + r] = A[r] * B[col * 4] + A[4 + r] * B[col * 4 + 1] + A[8 + r] * B[col * 4 + 2] + A[12 + r] * B[col * 4 + 3];
  c.view = camM.view; c.proj = camM.proj; c.viewProj = camM.viewProj;
  return camM;
};
G.project = p => { // world → CSS px [x, y, w] (w <= 0: behind the camera) · computed on demand from the current G.cam
  const m = camMats().viewProj, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * innerWidth, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * innerHeight, w];
};
const camLast = { fov: 0, near: 0, far: 0, aspect: 0 };
function syncCamera() { // G.cam (game data) → G.camera (THREE.PerspectiveCamera)
  const c = G.cam, cam = G.camera, T = G.targets;
  camMats();
  cam.position.set(c.pos[0], c.pos[1], c.pos[2]); cam.up.set(c.up[0], c.up[1], c.up[2]); cam.lookAt(c.target[0], c.target[1], c.target[2]);
  const fov = c.fov * 180 / Math.PI, near = Math.max(.1, c.near || .1), far = c.far ?? 30000, aspect = (T.cw || 16) / (T.ch || 9);
  if (fov !== camLast.fov || near !== camLast.near || far !== camLast.far || aspect !== camLast.aspect) {
    camLast.fov = cam.fov = fov; camLast.near = cam.near = near; camLast.far = cam.far = far; camLast.aspect = cam.aspect = aspect; cam.updateProjectionMatrix();
  }
  cam.updateMatrixWorld();
}
const tv = new T3.Vector3();
function syncEnv() { // G.env / G.sun → G.U uniforms + sun / moon light
  const e = G.env, U = G.U, s = G.sun, L = G.sunLight;
  U.time.value = G.time; U.fogDen.value = e.fogDen; U.haze.value = e.haze; U.cloud.value = e.cloud; U.indoor.value = e.indoor || 0; U.exposure.value = e.exposure ?? 1;
  U.wind.value.set(Math.sin(e.windDir), Math.cos(e.windDir), e.windSpd);
  const cm = G.cloudMap; U.cmap.value.set(cm.x, cm.z, 1 / cm.size, cm.view ? 1 : 0);
  let d = s.dir, c = s.col; const night = e.sunEl < -2;
  if (night) { const M = G.env.moon || G.tkwMap && G.tkwMap.moon; d = V3.norm(M && M.dir || [-.45, .62, .5]); c = [.048, .056, .08]; }
  U.sunDir.value.set(d[0], d[1], d[2]); U.sunCol.value.set(c[0], c[1], c[2]);
  const m = Math.max(c[0], c[1], c[2], 1e-6), ind = G.clamp(e.indoor || 0, 0, 1);
  L.color.setRGB(c[0] / m, c[1] / m, c[2] / m); L.intensity = m * (1 - ind) * (G.K_SUN ?? 1);
  tv.set(G.shadowFocus[0], G.shadowFocus[1], G.shadowFocus[2]); L.target.position.copy(tv); L.position.set(tv.x + d[0] * 450, tv.y + d[1] * 450, tv.z + d[2] * 450);
  L.target.updateMatrixWorld(); L.updateMatrixWorld();
  G.scene.environmentIntensity = 1 - .88 * ind; G.hemi.intensity = G.envNode ? 0 : .7 * (1 - .88 * ind) * (night ? .25 : 1);
}
function syncLights() { // CPU light list: decay, drop dead, sort (G.lights stays a plain array: tests do .length = 0)
  G.lights = G.lights.filter(l => (l.life -= G.dt) > 0);
  G.lights.sort((a, b) => b.intensity * b.life / b.max - a.intensity * a.life / a.max);
}
function syncShadow() { }

let rFirst = 1;
const stepFrame = () => { const R = G.R, nf = R._nodes.nodeFrame; R.info.reset(); nf.update(); R.info.frame = nf.frameId; }; // step mode: what three's rAF would do once per frame
const renderTo = target => {
  const R = G.R, P = G.mods.post;
  if (live(P) && P.render) P.render(target);
  else { R.setRenderTarget(target); R.render(G.scene, G.camera); R.setRenderTarget(null); }
  rFirst = 0;
};
G.tick = dt => {
  if (G.dead) return;
  if (G.paused) dt = 0; // paused: time and update hooks stop, the frame still renders
  G.rawDt = dt; const tk = G.timeK; if (tk > 0 && tk < 1) dt *= tk; // slow motion (Story 5 ending) · dialogue clocks use G.rawDt
  G.dt = dt; G.time += dt; G.frame++; G.rawF = G.frame;
  if (!G.paused) hook('update', dt);
  syncCamera(); syncEnv(); syncLights(); syncShadow();
  hook('prepare');
  if (!G.R || G.lostWhy) return; // lost device (ignored under webdriver): logic keeps running, nothing is submitted
  if (step) stepFrame();
  hook('compute');
  renderTo(step ? testRT() : null);
};
const testRT = () => { // step: offscreen target at canvas size (never present to #c under ?step)
  const T = G.targets;
  if (!G.test.rt) { G.test.rt = new T3.RenderTarget(T.cw, T.ch, { depthBuffer: true }); G.test.rt.texture.name = 'snap'; G.R.setOutputRenderTarget(G.test.rt); }
  return G.test.rt;
};
G.test = {
  async run(n = 1, dt = 1 / 30) { await G.settle(); for (let i = 0; i < n; i++) G.tick(dt); await G.test.snap(); return G.errors; },
  async snap() {
    if (!G.R || G.dead) return G.errors;
    const rt = testRT(), w = rt.width, h = rt.height, gl = !!G.R.backend.isWebGLBackend;
    const src = await G.R.readRenderTargetPixelsAsync(rt, 0, 0, w, h);
    const cv = G.test.cv || (G.test.cv = document.body.insertBefore(Object.assign(document.createElement('canvas'), { id: 'snap' }), G.ui));
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
    const x = cv.getContext('2d'), im = x.createImageData(w, h), d = im.data, rb = w * 4;
    for (let y = 0; y < h; y++) { const o = (gl ? h - 1 - y : y) * rb, q = y * rb; for (let i = 0; i < rb; i += 4) { d[q + i] = src[o + i]; d[q + i + 1] = src[o + i + 1]; d[q + i + 2] = src[o + i + 2]; d[q + i + 3] = 255; } }
    x.putImageData(im, 0, 0);
    return G.errors;
  }
};

G.warn3Allow = ['WebGPU is not available, running under WebGL2 backend', 'Unable to use reversed depth buffer']; // the visual check asserts G.warn3 ⊆ this list
const msg3 = a => a.map(x => typeof x === 'string' ? x : x && x.message ? x.message : x && x.isStackTrace ? '' : (() => { try { return JSON.stringify(x); } catch (e) { return String(x); } })()).filter(Boolean).join(' ');
const put3 = (L, m) => { if (L.length < 60 && !L.includes(m)) L.push(m); };
const route3 = (type, ...a) => { // three's console → G.warn3 / G.log3 (never printed) · errors → G.err('[3D] …') with GPU masked so test filters cannot hide them
  const m = msg3(a).slice(0, 600);
  if (type === 'error') G.err('[3D] ' + m.replace(/WebGPU|GPU/gi, 'w-gpu'));
  else put3(type === 'warn' ? G.warn3 : G.log3, m);
};
const is3 = a => typeof a[0] === 'string' && (a[0].startsWith('THREE.') || /WebGPURenderer|\bTSL\b/.test(a[0]));
let conDone = 0;
const consoleRoute = () => {
  if (conDone) return; conDone = 1;
  T3.setConsoleFunction(route3);
  const w = console.warn.bind(console), e = console.error.bind(console);
  console.warn = (...a) => is3(a) ? route3('warn', ...a) : w(...a);
  console.error = (...a) => is3(a) ? route3('error', ...a) : e(...a);
};

const canvasL = []; // [type, fn, opts] listeners that follow the canvas when it is replaced (G.onCanvas)
G.onCanvas = (type, fn, opts) => { canvasL.push([type, fn, opts]); G.canvas && G.canvas.addEventListener(type, fn, opts); };
G.bindCanvas = c => { // the one owner of the game canvas: G.canvas, canvas listeners, pointer lock
  const old = G.canvas;
  if (old && old !== c) {
    if (document.pointerLockElement === old) try { document.exitPointerLock(); } catch (e) { }
    for (const [t, f, o] of canvasL) old.removeEventListener(t, f, o);
    if (old.parentNode) old.parentNode.replaceChild(c, old);
  }
  G.canvas = c;
  if (old !== c) for (const [t, f, o] of canvasL) c.addEventListener(t, f, o);
  return c;
};
let leaving = 0;
addEventListener('pagehide', () => { leaving = 1; });
addEventListener('pageshow', e => { leaving = 0; if (e.persisted) location.reload(); });
G.lost = why => { // device lost: reload once, guidance only within 30 s · ignored under navigator.webdriver unless ?losttest (core.js semantics)
  if (leaving || G.lostWhy) return; G.lostWhy = String(why || '?');
  if (navigator.webdriver && !G.params.has('losttest')) return console.warn('[SKW] GPU 장치 잃음 (자동화 브라우저라 무시):', G.lostWhy);
  G.fatal(G.L('GPU 장치 연결이 끊어졌습니다', 'Lost the connection to the GPU'), G.os === 'desktop'
    ? G.L('<p>아래 <b>다시 시작</b>을 누르거나 페이지를 새로고침(F5) 해 주세요.</p>', '<p>Press <b>Reload</b> below or reload the page (F5).</p>')
    : G.L('<p>아래 <b>다시 시작</b>을 눌러 주세요. 그래도 안 되면 브라우저(앱)를 완전히 닫았다가 다시 열어 주세요.</p>', '<p>Tap <b>Reload</b> below. If that does not help, close the browser (app) completely and open it again.</p>'), G.lostWhy);
  const t = Date.now(); let prev = 0;
  try { prev = +sessionStorage.skw_r || 0; } catch (e) { }
  try { prev = Math.max(prev, +(history.state && history.state.skw_r) || 0); } catch (e) { }
  if (t - prev < 3e4) return;
  const go = () => {
    if (document.hidden) return;
    try { sessionStorage.skw_r = t; } catch (e) { }
    try { history.replaceState(Object.assign({}, history.state, { skw_r: t }), ''); } catch (e) { }
    location.reload();
  };
  go(); addEventListener('visibilitychange', go);
};

const fills = () => { // boot-time façades only when no module provided them (P01 placeholders): same shapes as the old stubs.js
  if (!G.meshes) G.meshes = {};
  if (!G.addMesh) G.addMesh = (name, verts, meta = {}) => { G.meshes[name] = { verts, count: verts.length / 10, lod: meta.lod || verts.length / 10, q: [], n: 0 }; G.modelData[name] = { verts, ...meta }; };
  if (!G.draw) G.draw = () => { };
  if (!G.fx) G.fx = { burst() { }, trail() { }, tracer() { }, emit() { } };
  if (!G.post) G.post = { flash() { } };
};
const glProbe = () => { // throwaway WebGL2 context: available? EXT_clip_control? (so three never prints a fallback warning)
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2');
    if (!gl) return null;
    const r = { clip: !!gl.getExtension('EXT_clip_control'), units: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) };
    const lc = gl.getExtension('WEBGL_lose_context'); lc && lc.loseContext(); return r;
  } catch (e) { return null; }
};
const mkRenderer = async (canvas, A, glp) => { // A = WebGPU adapter (null → WebGL2)
  const wg = !!A, lim = wg ? { maxSampledTexturesPerShaderStage: A.limits.maxSampledTexturesPerShaderStage, maxSamplersPerShaderStage: A.limits.maxSamplersPerShaderStage } : undefined;
  const R = new T3.WebGPURenderer({ canvas, antialias: false, alpha: false, forceWebGL: !wg, reversedDepthBuffer: wg || !!(glp && glp.clip), trackTimestamp: wg && !step, powerPreference: 'high-performance', requiredLimits: lim });
  R._getFallback = null; // core3 owns the fallback (fresh canvas + forceWebGL)
  if (wg && G.params.has('gpufail')) R.backend.init = async () => { canvas.getContext('webgpu'); throw new Error('?gpufail: WebGPU init forced to fail'); }; // debug: test the retry path
  await R.init();
  return R;
};

G.boot = async () => {
  const tip = G.gpuTips();
  try {
    const glp = G.params.has('nogpu') ? null : glProbe();
    if (G.params.has('nogpu') || !navigator.gpu && !glp)
      return G.fatal(G.L('WebGPU · WebGL2 를 사용할 수 없습니다', 'WebGPU / WebGL2 not available'), (isSecureContext ? '' : G.L('<p><b>보안 연결(https 또는 localhost)</b>에서만 WebGPU 가 켜집니다.</p>', '<p>WebGPU only works over a <b>secure connection (https or localhost)</b>.</p>')) + tip, G.params.has('nogpu') ? 'nogpu' : 'no WebGPU adapter, no webgl2');
    consoleRoute();
    G.bindCanvas(document.getElementById('c'));
    addEventListener('keydown', e => { G.keys[e.code] = 1; if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); });
    addEventListener('keyup', e => { G.keys[e.code] = 0; });
    addEventListener('blur', () => { G.keys = {}; });
    G.setEnv();
    let A = null;
    if (!forceGL && navigator.gpu) try { A = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance', featureLevel: 'compatibility' }); } catch (e) { A = null; }
    let R;
    try { R = await mkRenderer(G.canvas, A, glp); }
    catch (e) {
      if (!A) throw e;
      G.initErr = String(e && e.message || e);
      const c = document.createElement('canvas'); c.id = 'c'; G.bindCanvas(c); // a canvas that called getContext('webgpu') can never give webgl2
      A = null; R = await mkRenderer(c, null, glp);
    }
    G.R = R; G.adapter = A;
    if (!(R._animation && R._animation.setContext && R._nodes && R._nodes.nodeFrame && R.info && R.info.reset)) throw new Error('three r' + T3.REVISION + ': private Animation / NodeFrame API changed (core3 stepFrame)');
    if (step) R._animation.setContext({ requestAnimationFrame: () => 1, cancelAnimationFrame() { } }); // no rAF ever under ?step (three's render() starts its own loop)
    const wg = !!R.backend.isWebGPUBackend, dev = R.backend.device, gl = R.backend.gl;
    G.revZ = !!R.reversedDepthBuffer;
    G.texLimit = wg ? dev.limits.maxSampledTexturesPerShaderStage : gl ? gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) : 16;
    G.maxTex = wg ? dev.limits.maxTextureDimension2D : gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 8192;
    G.tsOn = wg && !step && !!R.backend.trackTimestamp;
    R.onDeviceLost = i => G.lost(`[GPU] ${i && i.api || ''} ${i && i.message || ''}${i && i.reason ? ' (' + i.reason + ')' : ''}`);
    const g = live(G.mods.gpu) && G.mods.gpu.detect ? await G.mods.gpu.detect(A, R) : null;
    G.gpuInfo = Object.assign({ name: wg ? (A && A.info && (A.info.description || A.info.device || A.info.vendor)) || 'WebGPU' : 'WebGL2', vendor: A && A.info && A.info.vendor || '', tier: 'Medium' }, g || {});
    G.gpuInfo.backend = wg ? 'webgpu' : 'webgl2';
    fills();
    const q = G.tierOf(G.params.get('q'));
    G.setQuality(q || G.gpuInfo.tier, !!q);
    for (const m of G.order) m.init && await m.init();
    await G.settle();
    if (!G.scene.backgroundNode && !G.scene.background) G.scene.backgroundNode = defSky;
    G.ready = true; hook('onQuality', G.Q); hook('onResize');
    let rz = 0;
    addEventListener('resize', () => { if (step) G.dead || G.resize(); else rz = 1; });
    G.params.has('debug') && errSoon();
    await new Promise(r => setTimeout(r, 0));
    if (step) return;
    let last = -1;
    R.setAnimationLoop(t => {
      if (G.dead || !(t > 0)) return;
      const raw = last < 0 ? 1 / 60 : (t - last) / 1000; last = t; if (raw <= 0) return;
      G.fps += (1 / raw - G.fps) * .06;
      if (rz) { rz = 0; try { G.resize(); } catch (e) { G.err(e.stack || e); } }
      try { G.tick(Math.min(raw, .05)); } catch (e) { G.err(e.stack || e); }
    });
  } catch (e) { console.error(e); G.fatal(G.L('초기화 실패', 'Initialization failed'), G.L('<p>계속되면 이 화면을 캡처해서 보내 주세요.</p>', '<p>If this keeps happening, please send a screenshot of this screen.</p>') + tip, e && (e.stack || e.message) || e); }
};
