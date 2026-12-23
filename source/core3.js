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
const DEV_SRC = document.currentScript && document.currentScript.src || '', DEV = /\/core3\.js([?#]|$)/.test(DEV_SRC); // dev.html loads core3.js by URL (assets fetched next to it) · builds eval the code (assets are embedded blocks)
G.diag = () => { // one technical line (error box · fatal screen · shot.js)
  const R = G.R, P = G.pool, hits = Object.values(G.legacyHits).reduce((a, b) => a + b, 0);
  return [navigator.userAgent, G.gpuInfo && `GPU ${G.gpuInfo.name} (${G.gpuInfo.vendor || '?'})`, G.Q && G.Q.name, G.targets && G.targets.w && `${G.targets.w}x${G.targets.h}`,
    G.gpuInfo && G.gpuInfo.backend, 'three r' + T3.REVISION, R && (G.revZ ? 'revZ' : 'stdZ'), G.texLimit && 'tex ' + G.texLimit,
    P && `pool ${P.size}/${P.mode || '?'}`, hits && 'legacy ' + hits, G.tsOn ? 'ts' : G.tsWhy && 'ts-off ' + G.tsWhy, G.lostWhy && (gone ? 'lost' : 'lost?'), G.mode].filter(Boolean).join(' · ');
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
  G.dead = true; console.error('[SKW fatal]', title, detail || ''); ensureCss(); eb && (eb.style.display = 'none'); loadUI();
  try { G.R && G.R.setAnimationLoop(null); } catch (e) { }
  (document.getElementById('fatal') || G.el('div', { id: 'fatal' }, document.body)).innerHTML = `<div><h1>${title}</h1>${html}<p><button onclick="location.reload()">${G.L('다시 시작', 'Reload')}</button></p>`
    + `${detail ? `<p><code>${esc(String(detail).slice(0, 400))}</code></p>` : ''}${G.errors.length ? `<small>${esc(G.errors.slice(0, 3).join(' | ').slice(0, 600))}</small>` : ''}<small>${esc(G.diag())}</small></div>`;
};
G.gpuTips = () => { // tips when neither WebGPU nor WebGL2 works: this device first (bold), the others below (short)
  const L = G.L, os = G.os;
  if (window.skwDesktop && window.skwDesktop.platform === 'ios') return `<p>${L('이 게임은 <b>WebGPU</b> 가 필요합니다.', 'This game needs <b>WebGPU</b>.')}</p><ul>`
    + L('<li><b>iPhone · iPad</b>: iOS / iPadOS <b>26 이상</b>이 필요합니다 (설정 › 일반 › 소프트웨어 업데이트)</li>'
      + '<li>차단 모드(Lockdown Mode)를 켰다면 이 앱을 예외로 두세요 (설정 › 개인정보 보호 및 보안 › 차단 모드 › 웹 브라우징 구성). 저전력 모드에서는 느려질 수 있습니다</li>'
      + '<li>다른 앱을 닫고 아래 <b>다시 시작</b>을 눌러 보세요. 그래도 안 되면 이 기기에서는 게임을 실행할 수 없습니다</li>',
      '<li><b>iPhone · iPad</b>: needs iOS / iPadOS <b>26 or later</b> (Settings › General › Software Update)</li>'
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
const mkSun = () => { const L = new T3.DirectionalLight(0xffffff, 1); L.name = 'sun'; L.shadow.bias = -.0002; L.shadow.camera.near = 1; L.shadow.camera.far = 900; return L; };
G.sunLight = mkSun(); G.scene.add(G.sunLight, G.sunLight.target); // sun by day, moon at night (syncEnv) · replaced by setQuality when the shadow setup changes (three caches the shadow node per light)
G.hemi = new T3.HemisphereLight(0xb4c6dc, 0x3a342c, .7); G.hemi.name = 'hemi'; G.scene.add(G.hemi); // default ambient until sky3 sets an environment node
G.envNode = null;
G.setEnvNode = node => { G.envNode = node || null; G.scene.environmentNode = G.envNode; return node; }; // sky3: PMREM / environment node of the sky (G.hemi goes to 0 while set)
let csm = null, csmFar = 0, godSet = null; // CSMShadowNode when Q.csm > 1
Object.defineProperty(G, 'godLight', { configurable: true, enumerable: true, get: () => godSet || (csm && csm.lights.length ? csm.lights[csm.lights.length - 1] : G.sunLight), set: v => { godSet = v || null; } }); // godrays light: CSM far cascade (after the first shadow render) or the sun · a module may set its own
G.K_LIGHT = 25; // point-light scale: three intensity = I·K_LIGHT·(life/max)² with decay 2 (≈ the old (1−d/r)² falloff at 5 m) · tuned in polish
G.K_SUN = 1; // sun / moon intensity multiplier (polish)
G.lightPool = []; // fixed PointLight pool (Q.lights, created in setQuality; unused → intensity 0)
G.spots = []; // shadowed SpotLight pool for modules to aim (Q.spots: 1 on t3–5, 2 on t6–8, 4 on t9–10; ≤ 2 at texLimit ≤ 16) · unused → intensity 0 (shadow not updated)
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
G.track = p => { // in-flight work that G.ready / G.test.run must wait for · a rejection is reported once through G.err
  const q = Promise.resolve(p).then(() => { }, e => { G.err('[pending] ' + (e && (e.stack || e.message) || e)); }).finally(() => G.pending.delete(q));
  G.pending.add(q); return p;
};
G.settle = async () => { while (G.pending.size) await Promise.all([...G.pending]); };
G.wdReset = () => { }; // WebGPU watchdog: give the GPU up to 60 s again (compile bursts: boot · setQuality · warm-up · segment cards) · replaced by the live loop on WebGPU
const tsS = { n: 0, bad: 0, same: 0, last: -1 };
G.tsOff = why => { if (!G.tsOn) return; G.tsOn = false; G.gpuMs = 0; G.tsWhy = why; console.info('[SKW] GPU 타이머 사용 안 함:', why); }; // distrusted GPU timer → FPS-based dynamic resolution (mod_gpu3)
G.tsFeed = m => { // one GPU frame time (ms) → G.gpuMs (EMA .1) · 0 / negative / absurd values or a constant value turn the timer off (core.js rule) · tests feed fake values
  tsS.n++;
  if (!(m > 0 && m < 500)) { if (++tsS.bad >= 30 && tsS.bad * 2 > tsS.n) G.tsOff('invalid ' + m); return; }
  tsS.same = m === tsS.last && m >= .3 ? tsS.same + 1 : 0; tsS.last = m;
  if (tsS.same >= 120) return G.tsOff('constant ' + m);
  G.gpuMs += (m - G.gpuMs) * (G.gpuMs ? .1 : 1);
};

let wGeo = null, wMat = null, rt64 = null, warmQ = Promise.resolve(), zooGen = 0, warmedGen = -1, gone = 0; // gone: the device / context is really gone (G.lost) → no more GPU work
const zooOf = new WeakMap(), zooL = []; // source (Object3D · Material · BufferGeometry) → its zoo entry {c, pairs} · zooL: Object3D entries (re-synced at every warm-up)
const zooAdd = (src, c, pairs) => { // zoo copies are never culled (compileAsync and the warm frame only see what is projected), always visible (lights stay off: they would change the light setup the pipelines are built for)
  const old = zooOf.get(src); if (old) { G.zoo.remove(old.c); const i = zooL.indexOf(old); i >= 0 && zooL.splice(i, 1); }
  c.traverse(x => { x.frustumCulled = false; x.visible = !x.isLight; });
  const e = { c, pairs }; zooOf.set(src, e); pairs && zooL.push(e); G.zoo.add(c); zooGen++; return e;
};
const zooSync = () => { // linked copies follow their source: geometry · material · skeleton · morph weights · instance buffers · userData (node uniforms read it) · shadow flags → number of changes
  let n = 0;
  for (const e of zooL) for (const [s, c] of e.pairs) {
    if (c.geometry !== s.geometry && s.geometry) { c.geometry = s.geometry; n++; }
    if (c.material !== s.material && s.material) { c.material = s.material; n++; }
    if (c.castShadow !== s.castShadow || c.receiveShadow !== s.receiveShadow) { c.castShadow = s.castShadow; c.receiveShadow = s.receiveShadow; n++; }
    if (s.isSkinnedMesh && c.skeleton !== s.skeleton) { c.skeleton = s.skeleton; c.bindMode = s.bindMode; c.bindMatrix.copy(s.bindMatrix); c.bindMatrixInverse.copy(s.bindMatrixInverse); n++; }
    if (s.isInstancedMesh && (c.instanceMatrix !== s.instanceMatrix || c.instanceColor !== s.instanceColor || c.morphTexture !== s.morphTexture)) { c.instanceMatrix = s.instanceMatrix; c.instanceColor = s.instanceColor; c.morphTexture = s.morphTexture; n++; }
    if (s.morphTargetInfluences && c.morphTargetInfluences !== s.morphTargetInfluences) { c.morphTargetInfluences = s.morphTargetInfluences; c.morphTargetDictionary = s.morphTargetDictionary; n++; }
    c.userData = s.userData;
  }
  return n;
};
G.warm = o => { // register one hidden instance of a material / geometry variant: Object3D (a linked copy — o itself is never moved or changed; call again after adding / removing children) · Material (on a tiny plane) · BufferGeometry (with a plain material) → o
  if (!o) return o;
  if (o.isMaterial) { if (!zooOf.has(o)) zooAdd(o, new T3.Mesh(wGeo || (wGeo = new T3.PlaneGeometry(.01, .01)), o)); }
  else if (o.isBufferGeometry) { if (!zooOf.has(o)) zooAdd(o, new T3.Mesh(o, wMat || (wMat = new T3.MeshStandardNodeMaterial()))); }
  else if (o.isObject3D) {
    for (let p = o; p; p = p.parent) if (p === G.zoo) return o;
    const src = []; o.traverse(x => { src.push(x); }); const ud = src.map(x => x.userData); let c;
    for (const x of src) x.userData = {}; // Object3D.copy JSON-clones userData (throws on cycles, turns Matrix4 into plain objects) · the copy shares the source's userData instead (zooSync)
    try { c = o.clone(); } catch (e) { G.err('[warm] ' + (e && e.message || e)); return o; } finally { src.forEach((x, i) => { x.userData = ud[i]; }); }
    const cs = []; c.traverse(y => { cs.push(y); });
    zooAdd(o, c, cs.length === src.length ? cs.map((y, i) => [src[i], y]) : []); zooSync(); // shares the instance buffers right away (no second copy on the GPU)
  }
  return o;
};
const warmRun = async () => { // compileAsync(zoo) + one 64×64 offscreen frame through the real post pipeline with the zoo visible (G.tick hides the zoo for its own frames)
  zooSync(); warmedGen = zooGen;
  const R = G.R; if (!R || G.dead || gone || step && G.Q.tier <= 1) return; // skipped under ?step&q=LOW
  G.wdReset(); syncCamera(); G.zoo.visible = true;
  try {
    await R.compileAsync(G.zoo, G.camera, G.scene);
    if (step) testRT(); // compile against the output target the stepped frames use
    const rt = rt64 || (rt64 = new T3.RenderTarget(64, 64, { depthBuffer: true })), P = G.mods.post;
    if (live(P) && P.render) P.render(rt, { warm: true });
    else { R.setRenderTarget(rt); R.render(G.scene, G.camera); R.setRenderTarget(null); }
  } catch (e) { G.lostWhy || G.err('[warm] ' + (e && (e.stack || e.message) || e)); }
  finally { G.zoo.visible = false; G.wdReset(); }
};
G.warmAsync = () => G.track(warmQ = warmQ.then(warmRun)); // boot · after every setQuality · modules behind segment cards (await it) · runs one at a time, never rejects

const A3 = { list: null, bytes: new Map(), res: new Map(), jobs: new Map(), total: 0, done: 0, loader: null }; // G.assets state (DESIGN §1.4)
const noAssets = G.params.has('noassets') && G.params.get('noassets') !== '0';
const aBlock = n => document.getElementById('a:' + n); // build: <script type="application/octet-stream" id="a:tkw/heli_808">BASE64</script>
const aGame = () => G.TKW_VERSION || G.mods.tkw ? 'tkw' : 'skw'; // dev asset filter: which game this page is
const aDevKind = n => { // dev: 'glb' | 'tex' | null from assets/list.json, with the build's rule (common/ names only when their sidecar lists this game, <game>/ names only for this game)
  const L = A3.list, d = String(n).split('/')[0]; if (!L || d !== 'common' && d !== aGame()) return null;
  const g = L.games[n]; if (g && !g.includes(aGame())) return null;
  return L.glb.includes(n) ? 'glb' : L.tex.includes(n) ? 'tex' : null;
};
const aListP = DEV && !noAssets ? fetch(new URL('assets/list.json', DEV_SRC)).then(r => r.ok ? r.json() : null).catch(() => null) // GET assets/list.json (srv.js) · 404 / error = no assets
  .then(j => { A3.list = { glb: j && j.glb || [], tex: j && j.tex || [], games: j && j.games || {} }; }) : Promise.resolve();
function loadUI() { // #load3 (template3.html / dev.html): asset progress during boot, removed when ready or dead
  const el = document.getElementById('load3'); if (!el) return;
  if (G.ready || G.dead) return el.remove();
  el.textContent = G.L('불러오는 중', 'Loading') + (A3.total ? ` · ${A3.done} / ${A3.total}` : '');
}
const b64 = s => { s = s.trim(); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const t = atob(s), m = t.length, o = new Uint8Array(m); for (let i = 0; i < m; i++) o[i] = t.charCodeAt(i); return o; };
const webpSize = b => { // [w, h] from the RIFF header (VP8 / VP8L / VP8X) · [0, 0] if unknown
  if (b.length < 30 || b[8] !== 0x57 || b[9] !== 0x45 || b[10] !== 0x42 || b[11] !== 0x50) return [0, 0];
  const c = String.fromCharCode(b[12], b[13], b[14], b[15]);
  if (c === 'VP8X') return [1 + (b[24] | b[25] << 8 | b[26] << 16), 1 + (b[27] | b[28] << 8 | b[29] << 16)];
  if (c === 'VP8L') return [1 + ((b[22] & 0x3F) << 8 | b[21]), 1 + ((b[24] & 0xF) << 10 | b[23] << 2 | (b[22] & 0xC0) >> 6)];
  if (c === 'VP8 ') return [(b[26] | b[27] << 8) & 0x3FFF, (b[28] | b[29] << 8) & 0x3FFF];
  return [0, 0];
};
const aLoader = () => { // one GLTFLoader for every asset · MeshoptDecoder on max(1, pool size − 1) workers · main thread when the pool runs inline (no worker that never answers)
  if (A3.loader) return A3.loader;
  const l = new T3.GLTFLoader(), M = T3.MeshoptDecoder, P = G.pool;
  if (M && M.supported) { if (P && P.mode === 'workers') try { M.useWorkers(Math.max(1, (P.size | 0) - 1)); } catch (e) { } l.setMeshoptDecoder(M); }
  return A3.loader = l;
};
const texLim = () => { const Q = G.Q || {}; return (Q.tier <= 4 || G.touch && G.touch.on || G.os !== 'desktop') && Q.texMax || 0; }; // decode downscale (DESIGN §1.4 · decision 21): Q.texMax on t ≤ 4, touch, phones / tablets · 0 = full size
const fitBmp = async (img, lim, o) => { // ImageBitmap / image → ImageBitmap with max(w, h) ≤ lim (null when it already fits)
  const w = img && img.width, h = img && img.height; if (!(lim > 0 && Math.max(w, h) > lim)) return null;
  const k = lim / Math.max(w, h); return createImageBitmap(img, { ...o, resizeWidth: Math.max(1, Math.round(w * k)), resizeHeight: Math.max(1, Math.round(h * k)), resizeQuality: 'high' });
};
const gltfFit = async (scene, lim) => { // textures embedded in a glb (WebP via GLTFLoader's ImageBitmapLoader) → downscaled like G.assets.tex · one resize per shared Source
  if (!lim || typeof createImageBitmap !== 'function') return;
  const src = new Map();
  scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isCompressedTexture && !t.isRenderTargetTexture && t.source) (src.get(t.source) || src.set(t.source, new Set()).get(t.source)).add(t); } });
  await Promise.all([...src].map(async ([s, ts]) => {
    const img = s.data; let b2 = null;
    try { b2 = await fitBmp(img, lim, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { return; } // keep the full-size image if this browser cannot resize
    if (!b2) return;
    s.data = b2; img.close && img.close(); for (const t of ts) t.needsUpdate = true;
  }));
};
const aV = new T3.Vector3(), aQ = new T3.Quaternion();
const aGltf = async (n, b) => {
  const g = await aLoader().parseAsync(b.byteOffset === 0 && b.byteLength === b.buffer.byteLength ? b.buffer : b.slice().buffer, '');
  const scene = g.scene || g.scenes && g.scenes[0]; if (!scene) throw new Error('glb has no scene');
  await gltfFit(scene, texLim());
  scene.name = scene.name || n; scene.updateMatrixWorld(true);
  const nodes = new Map(), empties = {};
  scene.traverse(o => {
    for (const k of [o.name, o.userData && o.userData.name]) if (k && !nodes.has(k)) nodes.set(k, o);
    if (o !== scene && o.type === 'Object3D' && o.name) { o.getWorldPosition(aV); o.getWorldQuaternion(aQ); const e = { p: [aV.x, aV.y, aV.z], q: [aQ.x, aQ.y, aQ.z, aQ.w] }, k = o.userData && o.userData.name || o.name; empties[k] = e; if (k !== o.name) empties[o.name] = e; } // Blender empties (pt_mz, pt_grip.L …) in asset space · Blender name and three's sanitized name
  });
  return { name: n, scene, nodes, anims: g.animations || [], empties, bbox: new T3.Box3().setFromObject(scene) };
};
const aTex = async (n, b) => { // WebP → ImageBitmap → Texture (downscaled to Q.texMax on t ≤ 4 and on touch devices) · _c / _color / _albedo = sRGB, the rest (orm, normal, mask) linear
  const blob = new Blob([b], { type: 'image/webp' }), o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, Q = G.Q || {};
  const lim = texLim(), [w, h] = webpSize(b), big = lim && Math.max(w, h) > lim;
  let bmp = await createImageBitmap(blob, big ? { ...o, resizeWidth: Math.max(1, Math.round(w * lim / Math.max(w, h))), resizeHeight: Math.max(1, Math.round(h * lim / Math.max(w, h))), resizeQuality: 'high' } : o);
  if (lim && !w) { const b2 = await fitBmp(bmp, lim, o); if (b2) { bmp.close(); bmp = b2; } } // header not understood: resize after decode
  const t = new T3.Texture(bmp); t.name = n; t.flipY = false; t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = Math.max(1, Q.aniso || 1);
  t.colorSpace = /_(c|col|color|albedo|basecolor|diffuse)$/i.test(n) ? T3.SRGBColorSpace : T3.NoColorSpace; t.needsUpdate = true;
  return t;
};
const aBytes = async n => { // bytes of a build block, gunzipped when the build packed it (data-z="gzip": glb only, base64 of meshopt bytes gzips poorly) · cached · dev → null (fetched by aJob)
  let b = G.assets.bytes(n); if (b || DEV || noAssets) return b;
  const el = aBlock(n); if (!el) return null;
  b = new Uint8Array(await new Response(new Blob([b64(el.textContent)]).stream().pipeThrough(new DecompressionStream(el.dataset.z))).arrayBuffer());
  A3.bytes.set(n, b); el.textContent = ''; el.remove(); return b;
};
const aJob = n => {
  if (!G.assets.has(n)) return Promise.resolve(null); // missing asset / ?noassets=1 → null: the module keeps its procedural fallback
  let j = A3.jobs.get(n); if (j) return j;
  A3.total++; loadUI();
  j = (async () => {
    try {
      const kind = DEV ? aDevKind(n) : null; let b = await aBytes(n);
      if (!b && DEV) { const r = await fetch(new URL(`assets/${kind}/${n}.${kind === 'tex' ? 'webp' : 'glb'}`, DEV_SRC)); if (!r.ok) throw new Error('HTTP ' + r.status); b = new Uint8Array(await r.arrayBuffer()); A3.bytes.set(n, b); }
      const glb = b[0] === 0x67 && b[1] === 0x6C && b[2] === 0x54 && b[3] === 0x46, webp = b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50; // 'glTF' · 'RIFF….WEBP'
      const r = glb ? await aGltf(n, b) : webp ? await aTex(n, b) : null;
      if (!r) throw new Error('not a glb / webp');
      A3.res.set(n, r); return r;
    } catch (e) { G.err(`[assets] ${n}: ${e && e.message || e}`); return null; }
    finally { A3.done++; loadUI(); }
  })();
  A3.jobs.set(n, j); return j;
};
G.assets = { // DESIGN §1.4 · names 'common/k2' · 'tkw/heli_808' · 'common/concrete_c' (glb and webp share one name space)
  has: n => !noAssets && !!(A3.bytes.has(n) || A3.res.has(n) || (DEV ? aDevKind(n) : aBlock(n))),
  bytes(n) { // Uint8Array, sync from the embedded block (cached; block text dropped after decode) · dev, and gzip blocks (data-z): only after load() decoded it
    if (noAssets) return null;
    let b = A3.bytes.get(n); if (b || DEV) return b || null;
    const el = aBlock(n); if (!el || el.dataset.z) return null;
    b = b64(el.textContent); el.textContent = ''; el.remove(); A3.bytes.set(n, b); return b;
  },
  load: names => G.track(Promise.all([].concat(names || []).map(aJob))), // → Promise<[gltf | Texture | null per name]> · idempotent · in G.pending (G.ready / G.test.run wait for it)
  gltf: n => { const r = A3.res.get(n); return r && r.scene ? r : null; }, // {name, scene, nodes: Map(name → Object3D), anims, empties: {pt_x: {p:[x,y,z], q:[x,y,z,w]}}, bbox: Box3} after load
  clone: n => { const r = A3.res.get(n); return r && r.scene ? T3.SkeletonUtils.clone(r.scene) : null; }, // init / segment start only, never per frame
  tex: n => { const r = A3.res.get(n); return r && r.isTexture ? r : null; }, // Texture after load
  names: () => noAssets ? [] : DEV ? (A3.list ? [...A3.list.glb, ...A3.list.tex].filter(aDevKind) : []) : [...new Set([...A3.bytes.keys(), ...[...document.querySelectorAll('script[type="application/octet-stream"][id^="a:"]')].map(s => s.id.slice(2))])].sort(),
  stats: () => ({ total: A3.total, done: A3.done, loaded: A3.res.size }),
};

G.targets = {};
const hook = (h, ...a) => { for (const m of G.order) if (m[h]) m[h](...a); };
const live = m => m && !m.placeholder; // P01 placeholders (placeholder:1) count as absent → core3 built-in defaults
G.dyn = 1; // dynamic resolution factor (mod_gpu3 quantises it)
G.resize = quiet => {
  const Q = G.Q, T = G.targets, R = G.R, dpr = Math.min(devicePixelRatio || 1, Q.dprCap), vw = Math.max(1, innerWidth), vh = Math.max(1, innerHeight);
  const cw0 = Math.max(16, Math.round(vw * dpr)), ch0 = Math.max(16, Math.round(vh * dpr)), mt = G.maxTex || 8192;
  const s = Math.min(Q.scale * G.dyn, Math.sqrt(Q.maxPx / (cw0 * ch0)) * G.dyn, mt / cw0, mt / ch0), P = G.mods.post, ps = live(P) && P.setScale;
  const pr = dpr * (ps ? Math.max(1, s) : Math.max(.25, s)); // s > 1 supersample through the pixel ratio · s < 1 → post3 setScale (without post3 the canvas itself shrinks)
  if (R) { if (R.getPixelRatio() !== pr) R.setPixelRatio(pr); R.setSize(vw, vh, false); }
  else if (G.canvas) { G.canvas.width = Math.floor(vw * pr); G.canvas.height = Math.floor(vh * pr); }
  T.cw = Math.max(16, G.canvas ? G.canvas.width : Math.floor(vw * pr)); T.ch = Math.max(16, G.canvas ? G.canvas.height : Math.floor(vh * pr));
  T.s = s; T.w = ps && s < 1 ? Math.max(16, Math.round(cw0 * s) & ~1) : T.cw; T.h = ps && s < 1 ? Math.max(16, Math.round(ch0 * s) & ~1) : T.ch;
  if (ps) P.setScale(Math.min(1, s));
  if (step && G.test.rt) G.test.rt.setSize(T.cw, T.ch);
  if (G.ready && !quiet) hook('onResize');
};
const setLights = Q => { // fixed pools per tier: PointLights (Q.lights) · shadowed SpotLights (Q.spots, ≤ 2 at texLimit ≤ 16) — counts change only here
  const nP = Math.max(0, Q.lights | 0), nS = Q.shadows ? Math.min(Q.spots | 0, G.texLimit <= 16 ? 2 : 4) : 0, P = G.lightPool, S = G.spots;
  while (P.length > nP) { const L = P.pop(); G.scene.remove(L); L.dispose(); }
  while (P.length < nP) { const L = new T3.PointLight(0xffffff, 0, 400, 2); L.name = 'pool' + P.length; P.push(L); G.scene.add(L); }
  while (S.length > nS) { const L = S.pop(); G.scene.remove(L, L.target); L.dispose(); }
  while (S.length < nS) {
    const L = new T3.SpotLight(0xffffff, 0, 120, .35, .4, 2); L.name = 'spot' + S.length; L.castShadow = true;
    L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -.0002; L.shadow.normalBias = .03; L.shadow.autoUpdate = false; S.push(L); G.scene.add(L, L.target);
  }
  for (const L of S) L.shadow.radius = Q.pcf || 1;
};
let shKey = '';
const setShadow = Q => { // sun shadow per tier: off · one ortho map (texel-snapped in syncShadow) · CSMShadowNode (Q.csm > 1)
  const on = !!(Q.shadows && Q.shadowRes > 0), res = on ? Math.min(Q.shadowRes, G.maxTex || 8192) : 0, nc = on && Q.csm > 1 ? Math.min(Q.csm, G.texLimit <= 16 ? 3 : 4) : 0, key = `${on}|${nc}|${res}`;
  if (key !== shKey) {
    if (shKey) { // three caches the shadow node per light → a new shadow setup needs a new sun (same colour / intensity / colorNode)
      const old = G.sunLight, L = mkSun();
      L.color.copy(old.color); L.intensity = old.intensity; L.colorNode = old.colorNode || null; L.position.copy(old.position); L.target.position.copy(old.target.position);
      if (csm) { for (const n of csm._shadowNodes || []) n.dispose(); csm = null; } // CSMShadowNode.dispose() does not free the cascade maps
      G.scene.remove(old, old.target); old.dispose(); G.sunLight = L; G.scene.add(L, L.target);
    }
    shKey = key;
    const L = G.sunLight; L.castShadow = on;
    if (on) L.shadow.mapSize.set(res, res);
    if (nc) {
      const mf = (G.shadowRange || 240) * (Q.shadowDist || 1) * 4; L.shadow.camera.far = mf * 2.5 + 400; L.shadow.bias = -.00005; // cascades clone this shadow at their first build (bias × cascade index)
      csm = new T3.CSMShadowNode(L, { cascades: nc, maxFar: mf, mode: 'practical', lightMargin: 200 }); csm.fade = true; L.shadow.shadowNode = csm; csmFar = mf;
    }
  }
  G.sunLight.shadow.radius = Q.pcf || 1;
  if (csm) for (const c of csm.lights) c.shadow.radius = Q.pcf || 1;
};
G.setQuality = (name, manual) => { // tier switch: name / number / legacy name (G.tierOf; unknown → Medium) · manual = user pick · rebuilds light pools + shadow maps, then warms the new variants
  let Q = G.tierOf(name) || G.TIERS[3];
  if (!manual && Q.tier > G.tierCap) Q = G.TIERS[G.clamp(G.tierCap | 0, 1, 10) - 1];
  G.Q = Q; G.qManual = !!manual;
  G.U.tier.value = Q.tier; G.U.level.value = Q.level;
  G.wdReset(); setLights(Q); setShadow(Q);
  G.resize(1);
  if (G.ready) { hook('onQuality', Q); hook('onResize'); G.warmAsync(); }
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
    if (csm && csm.camera) csm.updateFrustums(); // cascade splits follow the per-segment near / far
  }
  cam.updateMatrixWorld();
}
function syncEnv() { // G.env / G.sun → G.U uniforms + sun / moon light
  const e = G.env, U = G.U, s = G.sun, L = G.sunLight;
  U.time.value = G.time; U.fogDen.value = e.fogDen; U.haze.value = e.haze; U.cloud.value = e.cloud; U.indoor.value = e.indoor || 0; U.exposure.value = e.exposure ?? 1;
  U.wind.value.set(Math.sin(e.windDir), Math.cos(e.windDir), e.windSpd);
  const cm = G.cloudMap; U.cmap.value.set(cm.x, cm.z, 1 / cm.size, cm.view ? 1 : 0);
  let d = s.dir, c = s.col; const night = e.sunEl < -2;
  if (night) { const M = G.env.moon || G.tkwMap && G.tkwMap.moon; d = V3.norm(M && M.dir || [-.45, .62, .5]); c = [.048, .056, .08]; }
  U.sunDir.value.set(d[0], d[1], d[2]); U.sunCol.value.set(c[0], c[1], c[2]);
  const m = Math.max(c[0], c[1], c[2], 1e-6), ind = G.clamp(e.indoor || 0, 0, 1);
  const I = m * (1 - ind) * (G.K_SUN ?? 1);
  L.color.setRGB(c[0] / m, c[1] / m, c[2] / m); L.intensity = m < .02 || I < .02 ? 0 : I; // dark sun / moon / indoor: intensity 0 (syncShadow stops its map) · no recompile
  G.scene.environmentIntensity = 1 - .88 * ind; G.hemi.intensity = G.envNode ? 0 : .7 * (1 - .88 * ind) * (night ? .25 : 1);
}
const white = [1, 1, 1], lightOrder = (a, b) => b.intensity * b.life / b.max - a.intensity * a.life / a.max;
function syncLights() { // CPU light list: decay, drop dead (in place: G.lights stays the same plain array, tests do .length = 0), sort → top Q.lights into the fixed PointLight pool
  const A = G.lights, P = G.lightPool, K = G.K_LIGHT; let n = 0;
  for (let i = 0; i < A.length; i++) { const l = A[i]; if ((l.life -= G.dt) > 0) A[n++] = l; }
  A.length = n; if (n > 1) A.sort(lightOrder);
  for (let i = 0; i < P.length; i++) {
    const L = P[i], l = A[i];
    if (!l) { L.intensity = 0; continue; }
    const f = l.max > 0 ? l.life / l.max : 1, c = l.rgb || white;
    L.position.set(l.pos[0], l.pos[1], l.pos[2]); L.color.setRGB(c[0], c[1], c[2]); L.distance = l.radius || 400; L.intensity = (l.intensity ?? 30) * K * f * f;
  }
}
const sx = new T3.Vector3(), sy = new T3.Vector3(), sz = new T3.Vector3(), sUp = new T3.Vector3();
function syncShadow() { // sun placement + shadow camera: texel-snapped ortho box around G.shadowFocus (±Range·Q.shadowDist) · CSM: splits to maxFar · dark sun / unused spots: maps not updated
  const L = G.sunLight, sh = L.shadow, Q = G.Q, d = G.U.sunDir.value, f = G.shadowFocus;
  sz.copy(d).normalize(); sUp.set(0, Math.abs(sz.y) > .99 ? 0 : 1, Math.abs(sz.y) > .99 ? 1 : 0);
  if (csm) {
    const mf = (G.shadowRange || 240) * (Q.shadowDist || 1) * 4;
    if (mf !== csmFar) { csmFar = csm.maxFar = mf; if (csm.camera) csm.updateFrustums(); }
    L.target.position.set(f[0], f[1], f[2]); L.position.set(f[0] + sz.x * 450, f[1] + sz.y * 450, f[2] + sz.z * 450);
    for (const c of csm.lights) { const s = c.shadow, cc = s.camera; s.normalBias = (cc.right - cc.left) / s.mapSize.width * .7; }
  } else if (L.castShadow) {
    const R = (G.shadowRange || 240) * (Q.shadowDist || 1), res = sh.mapSize.width || 1024, tx = 2 * R / res, cam = sh.camera;
    sx.crossVectors(sUp, sz).normalize(); sy.crossVectors(sz, sx); // shadow camera basis (Matrix4.lookAt with up = sUp): snap the focus in x / y to whole texels
    const fx = Math.round((f[0] * sx.x + f[1] * sx.y + f[2] * sx.z) / tx) * tx, fy = Math.round((f[0] * sy.x + f[1] * sy.y + f[2] * sy.z) / tx) * tx, fz = f[0] * sz.x + f[1] * sz.y + f[2] * sz.z;
    L.target.position.set(sx.x * fx + sy.x * fy + sz.x * fz, sx.y * fx + sy.y * fy + sz.y * fz, sx.z * fx + sy.z * fy + sz.z * fz);
    L.position.copy(L.target.position).addScaledVector(sz, 450); cam.up.copy(sUp);
    if (cam.right !== R) { cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.updateProjectionMatrix(); }
    sh.normalBias = tx * .7;
  } else { L.target.position.set(f[0], f[1], f[2]); L.position.set(f[0] + sz.x * 450, f[1] + sz.y * 450, f[2] + sz.z * 450); }
}
function shadowUpd() { // after the prepare hooks (modules switch their spots there): a map renders in the same frame its light turns on · dark sun / unused spots: maps not updated
  const L = G.sunLight, lit = L.intensity > 0; L.shadow.autoUpdate = lit;
  if (csm) for (const c of csm.lights) c.shadow.autoUpdate = lit;
  for (const s of G.spots) s.shadow.autoUpdate = s.intensity > 0;
}

let rFirst = 1;
const stepFrame = () => { const R = G.R, nf = R._nodes.nodeFrame; R.info.reset(); nf.update(); nf.time = G.time; nf.deltaTime = G.dt; R.info.frame = nf.frameId; }; // step mode: what three's rAF would do once per frame · TSL time / deltaTime from the stepped clock (deterministic shots)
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
  shadowUpd();
  if (!G.R || gone) return; // device / context really gone (ignored under webdriver): logic keeps running, nothing is submitted · a watchdog guess keeps rendering
  if (step) stepFrame();
  const zv = G.zoo.visible; G.zoo.visible = false; // a warm-up may be in flight (live setQuality · G.warmAsync during play): only its own 64×64 frame draws the zoo
  try { hook('compute'); renderTo(step ? testRT() : null); } finally { G.zoo.visible = zv; }
};
const testRT = () => { // step: offscreen target at canvas size (never present to #c under ?step)
  const T = G.targets;
  if (!G.test.rt) { G.test.rt = new T3.RenderTarget(T.cw, T.ch, { depthBuffer: true }); G.test.rt.texture.name = 'snap'; G.R.setOutputRenderTarget(G.test.rt); }
  return G.test.rt;
};
G.test = {
  async run(n = 1, dt = 1 / 30) { await G.settle(); for (let i = 0; i < n; i++) G.tick(dt); await G.test.snap(); return G.errors; },
  async snap() {
    if (!G.R || G.dead || gone) return G.errors;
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
G.lost = (why, guess) => { // device lost: reload once, guidance only within 30 s · ignored under navigator.webdriver unless ?losttest (core.js semantics) · guess = watchdog (the device may be fine: an ignored guess keeps rendering)
  if (!guess) gone = 1; // a real loss stops GPU work even when ignored (G.tick · snap · warm-up · GPU timer)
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
    consoleRoute(); loadUI();
    G.bindCanvas(document.getElementById('c'));
    G.onCanvas('webglcontextlost', e => { e.preventDefault(); G.lost('[GPU] WebGL context lost'); }); // WebGL2 backend (three also reports it through onDeviceLost; G.lost runs once)
    addEventListener('keydown', e => { G.keys[e.code] = 1; if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); });
    addEventListener('keyup', e => { G.keys[e.code] = 0; });
    addEventListener('blur', () => { G.keys = {}; });
    G.setEnv();
    let A = null;
    if (!forceGL && navigator.gpu) try { A = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance', featureLevel: 'compatibility' }); } catch (e) { A = null; }
    if (!A && window.skwDesktop && window.skwDesktop.platform === 'ios') // iOS app: iOS 26+ only, so every real device has WebGPU — no WebGL2 fallback (the Simulator's WebGL2 loses its context at the first cube render)
      return G.fatal(G.L('WebGPU 를 사용할 수 없습니다', 'WebGPU not available'), tip, navigator.gpu ? 'requestAdapter() → null' : 'navigator.gpu 없음');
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
    R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFShadowMap; // PCF with shadow.radius = Q.pcf · castShadow per light is fixed per tier (setQuality)
    const g = live(G.mods.gpu) && G.mods.gpu.detect ? await G.mods.gpu.detect(A, R) : null;
    G.gpuInfo = Object.assign({ name: wg ? (A && A.info && (A.info.description || A.info.device || A.info.vendor)) || 'WebGPU' : 'WebGL2', vendor: A && A.info && A.info.vendor || '', tier: 'Medium' }, g || {});
    G.gpuInfo.backend = wg ? 'webgpu' : 'webgl2';
    fills();
    const q = G.tierOf(G.params.get('q'));
    G.setQuality(q || G.gpuInfo.tier, !!q);
    await aListP; // dev: assets/list.json before the modules ask G.assets.has()
    for (const m of G.order) m.init && await m.init();
    await G.settle();
    if (!G.scene.backgroundNode && !G.scene.background) G.scene.backgroundNode = defSky;
    await G.warmAsync(); await G.settle(); // warm-up zoo: every registered variant compiled + one 64×64 frame before the first real frame
    G.ready = true; loadUI(); hook('onQuality', G.Q); hook('onResize');
    if (zooGen !== warmedGen || zooSync()) { await G.warmAsync(); await G.settle(); } // variants the boot-time onQuality / onResize registered (or re-pointed) are warm before the first frame
    let rz = 0;
    addEventListener('resize', () => { if (step) G.dead || G.resize(); else rz = 1; });
    G.params.has('debug') && errSoon();
    await new Promise(r => setTimeout(r, 0));
    if (step) return;
    if (wg) { // watchdog (core.js rule, WebGPU only, never under ?step): counted 2 s checks while visible · 60 s after a compile burst until the GPU answers once, then 12 s
      let wp = 0, wn = 0, armed = 0, gen = 0;
      G.wdReset = () => { wn = 0; armed = 0; gen++; };
      setInterval(() => {
        if (G.dead || G.lostWhy || document.hidden) { wn = 0; return; }
        if (!wp) { wp = 1; wn = 0; const my = gen; dev.queue.onSubmittedWorkDone().then(() => { wp = 0; armed = armed || +(my === gen); }, () => { wp = 0; }); }
        else if (++wn > (armed ? 6 : 30)) G.lost(`watchdog: onSubmittedWorkDone >${wn * 2}s${armed ? '' : ' (compile)'}`, 1);
      }, 2000);
    }
    let last = -1, tsBusy = 0;
    const tsDone = v => { tsBusy = 0; const r = v[0], c = v[1]; if (G.tsOn && r !== undefined) G.tsFeed(r + (c || 0)); }, tsFail = () => { tsBusy = 0; };
    R.setAnimationLoop(t => {
      if (G.dead || !(t > 0)) return;
      const raw = last < 0 ? 1 / 60 : (t - last) / 1000; last = t; if (raw <= 0) return;
      G.fps += (1 / raw - G.fps) * .06;
      if (rz) { rz = 0; try { G.resize(); } catch (e) { G.err(e.stack || e); } }
      try { G.tick(Math.min(raw, .05)); } catch (e) { G.err(e.stack || e); }
      if (G.tsOn && !tsBusy && !(G.frame & 3) && !gone) { tsBusy = 1; Promise.all([R.resolveTimestampsAsync('render'), R.resolveTimestampsAsync('compute')]).then(tsDone, tsFail); } // G.gpuMs: last frame's render + compute GPU time, every 4th frame
    });
  } catch (e) { console.error(e); G.fatal(G.L('초기화 실패', 'Initialization failed'), G.L('<p>계속되면 이 화면을 캡처해서 보내 주세요.</p>', '<p>If this keeps happening, please send a screenshot of this screen.</p>') + tip, e && (e.stack || e.message) || e); }
};
