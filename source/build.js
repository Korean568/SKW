// 단일 HTML 빌드: template.html + core.js + mod_*.js → HTML 한 파일
//   node build.js                     웹판(GitHub Pages) = Ship War(해상 반격 임무)만 → ../shipwar/index.html (저장소 루트 index.html 은 shipwar/ 로 넘기는 안내 쪽)
//   node build.js <출력> --story      스토리 게임 (스토리 1~5 · 영어 지원) — PC판(desktop/)이 이걸로 빌드함. 스토리 게임은 itch.io 에서만 배포 · 엔진 3 (three r187: template3.html + core3.js + ALL3)
//   node build.js <출력> --naval      (폐지) 엔진 3 이후 스토리 + Ship War 를 한 파일로 만들 수 없음 → 'retired' 를 찍고 exit 1
//   node build.js [출력] --tkw        새 게임 제 3차 한국전쟁(Third Korean Wars) → ../third/index.html (웹: korean568.github.io/SKW/third/) · 엔진 3 (template3.html + core3.js + TKW3)
//                                     버전은 tkw-version.json 하나 (웹 · PC · Android · iOS 앱 공용) → 게임 안 G.TKW_LABEL · G.TKW_VERSION (SKW 의 G.LABEL · G.VERSION 은 넣지 않음)
//   --readable 읽기 쉬운 빌드 (디버깅용) · --raw 자기해제 압축 없이 minify 만 · --stubs 없는 모듈을 stubs.js 로 채움 (개발용)
// 기본 빌드는 minify 한 JS 를 gzip + base64 로 담고, 브라우저 내장 DecompressionStream 으로 풀어 실행하는 자기해제 방식 (외부 라이브러리 없음)
const fs = require('fs'), path = require('path'), zlib = require('zlib'), D = __dirname;
const tkw = process.argv.includes('--tkw'); // 제 3차 한국전쟁: 아래 TKW 목록만 (없는 모듈은 건너뜀)
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(D, '..', tkw ? 'third' : 'shipwar', 'index.html'), stubs = process.argv.includes('--stubs'), readable = process.argv.includes('--readable'), raw = process.argv.includes('--raw');
const story = process.argv.includes('--story'), both = process.argv.includes('--naval');
if (both && require.main === module) { console.error('--naval retired: Ship War = default build, stories = --story'); process.exit(1); } // 엔진 3: 스토리는 three, Ship War 는 옛 엔진 그대로 → 둘을 한 파일에 담을 수 없음
const E3 = tkw || story; // 엔진 3 (three r187 + core3.js + vendor/three3.js + 자산 블록) — 기본 빌드(Ship War)는 옛 엔진 그대로 (바이트 단위로 같음)
if (story && !tkw && out === path.join(D, '..', 'shipwar', 'index.html') && require.main === module) { console.error('  --story 는 출력 경로가 필요합니다 (node build.js <출력> --story) — 기본 경로 shipwar/index.html 은 Ship War 자리'); process.exit(1); } // 예전엔 Ship War 파일을 덮어씀
const NAVAL = ['ocean', 'models', 'game', 'ennav'];
const ALL = ['gpu', 'sky', 'post', 'ocean', 'mesh', 'models', 'fx', 'audio', 'i18n', 'logo', 'brand', 'game', 'people', 'guns', 'arms', 'hazard', 'cabin', 'fps', 'village', 'story2', 'palace', 'story3', 'ruins', 'story4', 'grounds', 'story5', 'story', 'credits', 'voice', 'desktop', 'touch', 'net', 'coop', 'lobby', 'en1', 'en2', 'en3', 'en4', 'en5', 'enui', 'enarms', 'ennav', 'ennet'];
const SHARED = ['gpu', 'sky', 'post', 'mesh', 'fx', 'audio', 'i18n', 'enui']; // 언어 모듈은 웹판(Ship War)에도 들어감
const TKW = ['gpu', 'sky', 'post', 'mesh', 'fx', 'audio', 'i18n', 'people', 'guns', 'arms', 'ruins', 'net', 'tkwemb', 'tkw', 'tkwmap', 'tkwbase', 'tkwair', 'tkwnet', 'touch', 'enui', 'enarms', 'entkw', 'entkwair', 'entkwnet']; // 엔진 공용 모듈 + 제 3차 한국전쟁 모듈 (SKW 이야기 · 홈 · 크레딧 · 목소리 · 앱 설정은 넣지 않음) · tkwair 는 tkw · tkwbase 뒤 (하늘 구간 카메라가 이김) · net (SKW 연결 그대로) → tkwnet (신호 번호 tkw3- · 방 · 장면 맞춤) · entkwair 는 entkw 뒤 · tkwemb (부대 마크 그림) 는 tkw 앞
const ALL3 = ['pool', 'gpu3', 'sky3', 'post3', 'mesh3', 'fx3', 'audio', 'i18n', 'logo', 'brand', 'people', 'pmat3', 'gear3', 'guns', 'arms', 'hazard', 'cabin', 'fps', 'village', 'story2', 'palace', 'story3', 'ruins', 'story4', 'grounds', 'story5', 'story', 'credits', 'voice', 'desktop', 'touch', 'net', 'coop', 'lobby', 'en1', 'en2', 'en3', 'en4', 'en5', 'enui', 'engfx', 'enarms', 'ennet']; // 엔진 3 스토리 게임 = dev.html mods=all 의 스크립트 순서 (ALL − NAVAL · gpu sky post mesh fx → *3 · pool 은 core3 바로 뒤 · pmat3 gear3 는 people 뒤 · engfx 는 enui 뒤) — verify_campaign 이 읽음
const TKW3 = ['pool', 'gpu3', 'sky3', 'post3', 'mesh3', 'fx3', 'audio', 'i18n', 'people', 'pmat3', 'gear3', 'guns', 'arms', 'ruins', 'net', 'tkwemb', 'tkw', 'tkwmap', 'tkwbase', 'tkwair', 'tkwnet', 'touch', 'enui', 'engfx', 'enarms', 'entkw', 'entkwair', 'entkwnet']; // 엔진 3 제 3차 한국전쟁 = TKW 와 같은 순서 (같은 치환)
const MODS = tkw ? TKW3 : story ? ALL3 : ALL.filter(m => SHARED.includes(m) || NAVAL.includes(m));
const MODE = E3 ? 'story' : 'naval';
const strip = s => s.replace(/^'use strict';\s*/, '').trimEnd();
const read = f => strip(fs.readFileSync(path.join(D, f), 'utf8'));

// WGSL 축약: 주석 제거, 공백 접기, 구두점 주변 공백 제거 (+/- 가 연달아 붙어 ++/-- 가 되지 않게 보호)
const minWgsl = s => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ')
  .replace(/ ?([{}()\[\];,:=*\/<>&|!%@]) ?/g, '$1').replace(/([^+\-]) ?([+\-]) ?(?=[^+\-])/g, '$1$2').trim();
// JS 를 훑어 WGSL 이 든 템플릿 리터럴만 찾아 축약 (${...} 보간 부분은 그대로 둠)
function shrinkWgsl(src) {
  let o = '', i = 0, n = src.length, cnt = 0;
  const str = q => { let j = i + 1; while (j < n && src[j] !== q) j += src[j] === '\\' ? 2 : 1; o += src.slice(i, j + 1); i = j + 1; };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const j = src.indexOf('\n', i); o += src.slice(i, j < 0 ? n : j); i = j < 0 ? n : j; }
    else if (c === '/' && d === '*') { const j = src.indexOf('*/', i) + 2; o += src.slice(i, j); i = j; }
    else if (c === '"' || c === "'") str(c);
    else if (c === '`') {
      const parts = []; let j = i + 1, t = '';
      while (j < n && src[j] !== '`') {
        if (src[j] === '\\') { t += src.slice(j, j + 2); j += 2; }
        else if (src[j] === '$' && src[j + 1] === '{') { let k = j + 2, dep = 1; while (dep) { if (src[k] === '{') dep++; if (src[k] === '}') dep--; k++; } parts.push(t, src.slice(j, k)); t = ''; j = k; }
        else t += src[j++];
      }
      parts.push(t);
      const all = parts.filter((_, k) => !(k & 1)).join(' ');
      // 보간(${...}) 경계의 줄바꿈은 유지 — 끼워 넣는 조각이 // 주석으로 끝나도 뒤 코드가 주석에 먹히지 않게
      const edge = (p, re, on) => on && re.test(p) ? (/\n/.test(p.match(re)[0]) ? '\n' : ' ') : '';
      if (/@(vertex|fragment|compute)\b|\bfn \w+\s*\(|@group\(|\b(vec[234][fiu]|mat\dx\df)\(|\b(let|var) \w+\s*[:=]/.test(all)) { cnt++; o += '`' + parts.map((p, k) => k & 1 ? p : edge(p, /^\s+/, k) + minWgsl(p) + edge(p, /\s+$/, k < parts.length - 1)).join('') + '`'; }
      else o += src.slice(i, j + 1);
      i = j + 1;
    } else { o += c; i++; }
  }
  return [o, cnt];
}

// 자기해제 래퍼 (브라우저에서 실행, 게임 코드보다 먼저). z = gzip+base64 게임 코드.
// 풀기·실행이 실패하면 (DecompressionStream 없음 = WebGPU 도 없는 옛 브라우저, 또는 실행 중 예외) 언어·기기에 맞는 안내와 오류 내용을 화면에 표시.
// 언어 규칙은 mod_i18n 과 같음: ?lang= > localStorage 'skw-lang' > 브라우저 언어 (한국어가 아니면 영어)
function unpack(z) {
  const fail = e => {
    const n = navigator, u = n.userAgent || '', q = new URLSearchParams(location.search).get('lang'); let s;
    try { s = localStorage.getItem('skw-lang'); } catch (x) { }
    const en = (q === 'en' || q === 'ko' ? q : s === 'en' || s === 'ko' ? s : (n.languages && n.languages.length ? [...n.languages] : [n.language || 'ko']).some(l => /^ko/i.test(l)) ? 'ko' : 'en') === 'en';
    const os = /iPhone|iPad|iPod/.test(u) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1) ? 0 : /Android/i.test(u) ? 1 : 2, L = (k, e) => en ? e : k;
    const T = [L('<b>iPhone · iPad</b>: iOS / iPadOS <b>26 이상</b>의 Safari (저전력 모드에서는 느려질 수 있음)', '<b>iPhone · iPad</b>: Safari on iOS / iPadOS <b>26 or later</b> (Low Power Mode may slow it down)'),
      L('<b>Android</b>: Android <b>12 이상</b> + 최신 Chrome · Android System WebView', '<b>Android</b>: Android <b>12 or later</b> with an up-to-date Chrome / Android System WebView'),
      L('<b>PC</b>: 최신 Chrome · Edge, 또는 Safari 26 이상', '<b>PC</b>: a current Chrome or Edge, or Safari 26 or later')];
    const old = e === 0, h = String(e && (e.stack || e.message) || e).replace(/[&<>]/g, c => '&#' + c.charCodeAt(0) + ';').slice(0, 400);
    document.body.insertAdjacentHTML('beforeend', `<div id=fatal><div><h1>${old ? L('이 브라우저에서는 실행할 수 없습니다', 'This browser cannot run the game') : L('게임을 시작하지 못했습니다', 'The game could not start')}</h1>`
      + `<p>${old ? L('<b>WebGPU</b> 를 지원하는 브라우저가 필요합니다.', 'It needs a browser with <b>WebGPU</b>.') : L('다시 시작을 눌러 보세요. 계속되면 이 화면을 캡처해서 보내 주세요.', 'Try Reload. If it keeps happening, please send a screenshot of this screen.')}</p>`
      + `<ul><li>${T[os]}</li>${T.filter((_, i) => i !== os).map(t => `<li style="opacity:.7">${t}</li>`).join('')}</ul>`
      + `<p><button onclick="location.reload()" style="font:inherit;padding:7px 18px;border:0;border-radius:6px;background:#8df;color:#012">${L('다시 시작', 'Reload')}</button></p>`
      + `<p style="opacity:.65;font:11px/1.4 monospace;overflow-wrap:anywhere">${old ? 'no DecompressionStream' : h}<br>${u.replace(/</g, '')}</p></div></div>`);
  };
  (async () => {
    if (!self.DecompressionStream) throw 0;
    (0, eval)(await new Response(new Blob([Uint8Array.from(atob(z), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  })().catch(fail);
}

function unpack3(z) { // 엔진 3 (스토리 · TKW) 자기해제 래퍼: Uint8Array.fromBase64 (없으면 for 루프 — atob+Uint8Array.from 보다 40배 빠름) → DecompressionStream → (0,eval) · 안내 0 = WebGPU 도 WebGL2 도 없음
  const fail = e => {
    const n = navigator, u = n.userAgent || '', q = new URLSearchParams(location.search).get('lang'); let s;
    try { s = localStorage.getItem('skw-lang'); } catch (x) { }
    const en = (q === 'en' || q === 'ko' ? q : s === 'en' || s === 'ko' ? s : (n.languages && n.languages.length ? [...n.languages] : [n.language || 'ko']).some(l => /^ko/i.test(l)) ? 'ko' : 'en') === 'en';
    const os = /iPhone|iPad|iPod/.test(u) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1) ? 0 : /Android/i.test(u) ? 1 : 2, L = (k, e) => en ? e : k;
    const T = [L('<b>iPhone · iPad</b>: iOS / iPadOS <b>16.4 이상</b>의 Safari (저전력 모드에서는 느려질 수 있음)', '<b>iPhone · iPad</b>: Safari on iOS / iPadOS <b>16.4 or later</b> (Low Power Mode may slow it down)'),
      L('<b>Android</b>: 최신 Chrome · Android System WebView', '<b>Android</b>: an up-to-date Chrome / Android System WebView'),
      L('<b>PC</b>: 최신 Chrome · Edge · Firefox, 또는 Safari 16.4 이상', '<b>PC</b>: a current Chrome, Edge or Firefox, or Safari 16.4 or later')];
    const old = e === 0, h = String(e && (e.stack || e.message) || e).replace(/[&<>]/g, c => '&#' + c.charCodeAt(0) + ';').slice(0, 400);
    document.body.insertAdjacentHTML('beforeend', `<div id=fatal><div><h1>${old ? L('이 브라우저는 게임을 실행할 수 없습니다 (WebGPU 또는 WebGL2 필요)', 'This browser cannot run the game (needs WebGPU or WebGL2)') : L('게임을 시작하지 못했습니다', 'The game could not start')}</h1>`
      + `<p>${old ? L('<b>WebGPU</b> 또는 <b>WebGL2</b> 를 지원하는 최신 브라우저가 필요합니다.', 'It needs a current browser with <b>WebGPU</b> or <b>WebGL2</b>.') : L('다시 시작을 눌러 보세요. 계속되면 이 화면을 캡처해서 보내 주세요.', 'Try Reload. If it keeps happening, please send a screenshot of this screen.')}</p>`
      + `<ul><li>${T[os]}</li>${T.filter((_, i) => i !== os).map(t => `<li style="opacity:.7">${t}</li>`).join('')}</ul>`
      + `<p><button onclick="location.reload()" style="font:inherit;padding:7px 18px;border:0;border-radius:6px;background:#8df;color:#012">${L('다시 시작', 'Reload')}</button></p>`
      + `<p style="opacity:.65;font:11px/1.4 monospace;overflow-wrap:anywhere">${old ? (self.DecompressionStream ? 'no WebGPU / WebGL2' : 'no DecompressionStream') : h}<br>${u.replace(/</g, '')}</p></div></div>`);
  };
  (async () => {
    if (!self.DecompressionStream || !(navigator.gpu || self.WebGL2RenderingContext)) throw 0;
    let b = Uint8Array.fromBase64 ? Uint8Array.fromBase64(z) : null;
    if (!b) { const t = atob(z), m = t.length; b = new Uint8Array(m); for (let i = 0; i < m; i++) b[i] = t.charCodeAt(i); }
    (0, eval)(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  })().catch(fail);
}
function hideLoad3() { // 게임 코드 끝 (G.boot() 앞) 에 붙임 → 압축 · --raw · --readable 모든 엔진 3 빌드에서 #load3 (불러오는 중) 을 G.ready · G.dead 때 지움 (dev.html 도 같은 규칙) — core3 이 글자를 바꾸거나 먼저 지워도 됨
  const l = document.getElementById('load3'), h = () => { if (!l.isConnected) return; if (G.ready || G.dead) l.remove(); else requestAnimationFrame(h); };
  if (l) requestAnimationFrame(h);
}
const MB = 1 << 20, CAP = { assets: 18.0 * MB, html: 26 * MB, gz: 15.75 * MB }; // 엔진 3 크기 한도 (2026-12-22 앱 업데이트 한도 가까이 올림 · gz 16 MB 아래 0.25 MB 여유) (MiB — 앱 업데이트 한도 16 MB gz · 32 MB HTML 과 같은 단위) · 넘으면 빌드 실패 (DESIGN §1.3)
function assets3(game) { // 엔진 3 자산: assets/glb/{common,<game>}/*.glb + assets/tex/{common,<game>}/*.webp → [{id:'tkw/heli_808', file, bytes, kind}] (id 순서)
  const A = path.join(D, 'assets'), list = [], seen = new Map();
  for (const [kind, ext] of [['glb', '.glb'], ['tex', '.webp']]) for (const dir of ['common', game]) {
    const d = path.join(A, kind, dir); if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter(f => f.endsWith(ext)).sort()) {
      const name = f.slice(0, -ext.length), id = dir + '/' + name;
      if (!/^[A-Za-z0-9_.-]+$/.test(name)) throw new Error(`자산 이름은 영문 · 숫자 · _ . - 만: ${kind}/${dir}/${f}`);
      if (dir === 'common') { const g = games3(path.join(d, name + '.json')); if (g && !g.includes(game)) continue; } // 공용: 곁 파일 <name>.json 의 "games" 에 이 게임이 있을 때만 (곁 파일이나 games 가 없으면 두 게임 모두)
      if (seen.has(id)) throw new Error(`자산 이름이 겹칩니다: ${seen.get(id)} · ${kind}/${dir}/${f} (블록 id a:${id} 는 하나만)`);
      seen.set(id, `${kind}/${dir}/${f}`);
      list.push({ id, kind, file: path.join(d, f), bytes: fs.statSync(path.join(d, f)).size });
    }
  }
  return list.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
function games3(f) { // 곁 파일의 games 목록 (없으면 null = 모든 게임) · 깨진 JSON 은 빌드 실패
  if (!fs.existsSync(f)) return null;
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`자산 곁 파일을 읽지 못했습니다: ${path.relative(path.join(D, '..'), f)} — ${e.message}`); }
  return Array.isArray(j && j.games) ? j.games.map(String) : null;
}
const ZMIN = .97; // 자산 블록 gzip: 3 % 넘게 줄 때만 (glb 의 meshopt 기하 ~35 % · WebP 는 그대로라 base64 만)
function block3(a, d = fs.readFileSync(a.file)) { // 자산 블록 본문 {b64, z, sha}: glb = base64(gzip(glb)) + data-z="gzip" (core3 G.assets 가 DecompressionStream 으로 풂) — base64 로 바꾼 뒤엔 바깥 gzip 이 meshopt 바이트의 중복을 잘 못 찾아서, 미리 gzip 하면 HTML ~3.7 MB · gzip(HTML) ~0.7 MB 줄어듦 · sha = 원본 파일
  const z = a.kind === 'glb' ? zlib.gzipSync(d, { level: 9 }) : null, gz = !!z && z.length < d.length * ZMIN;
  return { b64: (gz ? z : d).toString('base64'), z: gz ? 'gzip' : '', sha: require('crypto').createHash('sha256').update(d).digest('hex') };
}
module.exports = { ALL3, TKW3, assets3, block3, CAP }; // tools/sizegate.js 가 같은 규칙을 씀 (require 하면 빌드는 돌지 않음)
if (require.main !== module) return;

if (E3 && !fs.existsSync(path.join(D, 'core3.js'))) { console.error('  source/core3.js 가 없습니다 (P02) — 엔진 3 빌드를 할 수 없음'); process.exit(1); }
const CORE = E3 ? 'core3' : 'core'; // 엔진 3: core3.js (G.boot · G.assets · three 렌더러)
let code = read(CORE + '.js'); const rep = [[CORE, Buffer.byteLength(code)]];
if (MODE) code = code.replace(/G\.mode = new URLSearchParams[^;]*;/, `G.mode = '${MODE}';`);
console.log(`  빌드: ${tkw ? '제 3차 한국전쟁 (Third Korean Wars)' : both ? '스토리 + Ship War (개발용)' : story ? '스토리 게임 (PC판)' : 'Ship War (웹판)'}`);
// 스토리 게임의 버전: 게임 안에 G.LABEL (사람에게 보이는 0.xx) · G.VERSION (내부 semver, 자동 업데이트 비교용) 을 넣는다
//   → 어떤 껍데기(PC 옛 앱 · Android · 브라우저)로 띄워도 게임이 스스로 버전을 안다. 값은 desktop/package.json 의 skwLabel · version
//   --label=0.13 으로 덮어쓰기. Ship War 웹판에는 넣지 않는다
if (MODE !== 'naval' && !tkw) { // 제 3차 한국전쟁은 SKW 앱 버전을 넣지 않음
  let pkg = {}; try { pkg = JSON.parse(fs.readFileSync(path.join(D, '..', 'desktop', 'package.json'), 'utf8')); } catch (e) { }
  const arg = process.argv.find(a => a.startsWith('--label=')), label = arg ? arg.slice(8) : pkg.skwLabel, ver = pkg.version;
  const ok = v => typeof v === 'string' && /^[0-9A-Za-z.+-]{1,24}$/.test(v);
  if (ok(label)) code += `\nG.LABEL = ${JSON.stringify(label)};`;
  if (ok(ver)) code += `\nG.VERSION = ${JSON.stringify(ver)};`;
  if (pkg.skwLock === true) code += `\nG.LOCKED = true;`; // 받기 잠금 (desktop/package.json 의 "skwLock") → mod_desktop 의 업데이트 · 새 앱 받기 버튼이 회색 '곧 열려요'
  console.log(`  버전: ${ok(label) ? label : '(표시 번호 없음)'} (내부 ${ok(ver) ? ver : '-'})${pkg.skwLock === true ? ' · 받기 잠금' : ''}`);
}
// 제 3차 한국전쟁의 버전: tkw-version.json 의 label (보이는 1.00) · version (내부 semver, 앱 자동 업데이트 비교용) → G.TKW_LABEL · G.TKW_VERSION
//   홈 화면 왼쪽 아래 v1.00 과 온라인 버전 표('tkw1:' + label)에 쓰인다 → 틀린 파일이면 빌드를 멈춘다.
//   G.VERSION 을 쓰지 않는 까닭: mod_net 이 G.VERSION 으로 방을 가르면 1.0.0 · 1.0.1 처럼 같은 1.00 끼리도 못 만나므로 (mod_net 은 SKW 와 공용이라 고치지 않음)
if (tkw) {
  const f = path.join(D, 'tkw-version.json'); let v;
  try { v = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('source/tkw-version.json 을 읽지 못했습니다: ' + e.message); }
  const version = String(v && v.version || ''), label = String(v && v.label || '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`source/tkw-version.json 의 version 은 1.0.0 꼴이어야 합니다: '${version}'`);
  if (!/^\d+\.\d\d$/.test(label)) throw new Error(`source/tkw-version.json 의 label 은 1.00 꼴이어야 합니다: '${label}'`);
  code += `\nG.TKW_LABEL = ${JSON.stringify(label)};\nG.TKW_VERSION = ${JSON.stringify(version)};`;
  console.log(`  TKW 버전: ${label} (내부 ${version})`);
}
for (const m of MODS) {
  if (!fs.existsSync(path.join(D, `mod_${m}.js`))) { console.log(`  (없음) mod_${m}.js`); continue; }
  const s = read(`mod_${m}.js`); code += '\n\n' + s; rep.push([m, Buffer.byteLength(s)]);
}
if (stubs) code += '\n\n' + read(E3 ? 'stubs3.js' : 'stubs.js');
if (E3) code += `\n\n(${hideLoad3})();`; // 엔진 3: #load3 지우기 (빌드 방식과 상관없이 게임 코드 안)
code += '\n\nG.boot();';
let html = fs.readFileSync(path.join(D, E3 ? 'template3.html' : 'template.html'), 'utf8');
// 웹판(GitHub Pages) = Ship War: 탭 제목 · 아이콘을 Ship War으로 바꾼다 (스토리 게임 · PC판 아이콘은 template.html 그대로 — desktop/scripts/make-icon.js 가 거기서 만든다)
if (MODE === 'naval') {
  const icon = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='6' fill='#0b2140'/><rect y='20' width='32' height='12' fill='#1b4f7a'/><path d='M3 19h26l-3 5H6z' fill='#a7b2bd'/><rect x='13' y='13' width='7' height='6' fill='#c3ccd5'/><rect x='16' y='8' width='1.6' height='5' fill='#c3ccd5'/><rect x='6' y='16' width='5' height='3' fill='#c3ccd5'/><path d='M3 27c3-1.5 6 1.5 9 0s6 1.5 9 0 6 1.5 9 0' stroke='#8fc1e3' stroke-width='1.4' fill='none'/></svg>";
  html = html.replace(/<title>[^<]*<\/title>/, '<title>Ship War · Second Korean Wars</title>')
    .replace('src="clkky-opening.js"', 'src="../clkky-opening.js"')// shipwar/ 폴더 안 → 오프닝은 저장소 루트의 것
    .replace(/<link rel="icon" href="[^"]*">/, () => '<link rel="icon" href="data:image/svg+xml,' + encodeURIComponent(icon) + '">');
}
// 제 3차 한국전쟁: 탭 제목 · 아이콘 · 오프닝(저장소 루트의 것, 게임 이름 tkw)
if (tkw) {
  const icon = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='6' fill='#070b12'/><circle cx='16' cy='16' r='10.5' fill='none' stroke='#c9302c' stroke-width='2'/><path d='M16 3v7M16 22v7M3 16h7M22 16h7' stroke='#e8edf2' stroke-width='2'/><text x='16' y='20' font-family='Arial' font-weight='700' font-size='11' text-anchor='middle' fill='#e8edf2'>III</text></svg>";
  html = html.replace(/<title>[^<]*<\/title>/, '<title>Third Korean Wars · 제 3차 한국전쟁</title>')
    .replace('src="clkky-opening.js" data-game="skw"', 'src="../clkky-opening.js" data-game="tkw"')
    .replace(/<link rel="icon" href="[^"]*">/, () => '<link rel="icon" href="data:image/svg+xml,' + encodeURIComponent(icon) + '">');
}
const srcKB = Buffer.byteLength(code) / 1024; let rawKB = 0;
if (E3) build3(); else { // ↓ 기본 빌드 (Ship War · 옛 엔진) — 바이트 단위로 예전과 같음 (gate sw)
if (readable) html = html.replace('/*__CODE__*/', () => "'use strict';\n" + code);
else {
  let esbuild; try { esbuild = require('esbuild'); } catch (e) { esbuild = require(path.join(D, '..', 'tools', 'node_modules', 'esbuild')); }
  const [w, cnt] = shrinkWgsl(code);
  let js = esbuild.transformSync(`(()=>{'use strict';${w}\n})();`, { minify: true, target: 'es2022', legalComments: 'none' }).code.trim();
  rawKB = Buffer.byteLength(js) / 1024;
  // 자기해제: gzip → base64 를 풀어 eval (래퍼는 아래 unpack 함수를 minify 해서 씀)
  if (!raw) js = esbuild.transformSync(`(${unpack})("__Z__")`, { minify: true, target: 'es2020', charset: 'utf8' }).code.trim().replace('"__Z__"', () => `"${zlib.gzipSync(Buffer.from(js), { level: 9 }).toString('base64')}"`);
  const css = (_, s) => '<style>' + esbuild.transformSync(s, { loader: 'css', minify: true }).code.trim();
  html = html.replace(/<style>([^]*?)(?=<\/style>)/, css).replace(/>\s+</g, '><').replace('/*__CODE__*/', () => js).replace(/<script>\s+/, '<script>').replace(/\s+<\/script>/, '</script>');
  console.log(`  WGSL 템플릿 ${cnt}개 축약`);
}
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html);
for (const [k, v] of rep) console.log(`  ${k.padEnd(8)} ${(v / 1024).toFixed(1)} KB`);
const b = Buffer.byteLength(html);
console.log(`=> ${out}  ${(b / 1024).toFixed(1)} KB (${b} bytes)${readable ? ' 읽기용' : raw ? ' (압축 안 함)' : ` 자기해제 압축 · 풀린 JS ${rawKB.toFixed(1)} KB`} · 소스 ${srcKB.toFixed(1)} KB · gzip ${(zlib.gzipSync(html, { level: 9 }).length / 1024).toFixed(1)} KB`);
}
function build3() { // 엔진 3 (--story · --tkw): payload = vendor/three3.js + '\n' + minify(shrinkWgsl(게임 코드)) → gzip → base64 → unpack3 · 자산은 코드 밖 블록 (DESIGN §1.2 · §1.3)
  const fail = m => { console.error('  빌드 실패: ' + m); process.exit(1); };
  const T3F = path.join(D, 'vendor', 'three3.js');
  if (!fs.existsSync(T3F)) fail('source/vendor/three3.js 가 없습니다 (node source/vendor/build-three3.js)');
  const three = fs.readFileSync(T3F, 'utf8').trimEnd(); // shrinkWgsl · 다시 minify 하지 않음 (// 가 든 URL · GLSL #define 이 깨짐)
  if (!/^var THREE3=/m.test(three)) fail('source/vendor/three3.js 에 var THREE3= 가 없습니다');
  if (/<\/script/i.test(three)) fail('source/vendor/three3.js 에 </script 가 있습니다');
  const game = tkw ? 'tkw' : 'skw', A = (() => { try { return assets3(game); } catch (e) { fail(e.message); } })(), aRaw = A.reduce((t, a) => t + a.bytes, 0);
  const mb = n => (n / MB).toFixed(2) + ' MB';
  console.log(`  엔진 3: three r${(three.match(/three@0\.(\d+)\.\d+/) || [])[1] || '?'} (vendor/three3.js ${(Buffer.byteLength(three) / 1024).toFixed(1)} KB) · 자산 ${A.length}개 (glb ${A.filter(a => a.kind === 'glb').length} · webp ${A.filter(a => a.kind === 'tex').length}) ${mb(aRaw)} / 한도 ${mb(CAP.assets)}`);
  if (aRaw > CAP.assets) fail(`자산 ${mb(aRaw)} > ${mb(CAP.assets)} (${game}) — tools/sizegate.js --projected 로 꾸러미별 크기 확인`);
  const blocks = A.map(a => { const k = block3(a); return `<script type="application/octet-stream" id="a:${a.id}" data-sha="${k.sha}"${k.z ? ` data-z="${k.z}"` : ''}>${k.b64}</script>`; }).join('');
  let esbuild; try { esbuild = require('esbuild'); } catch (e) { esbuild = require(path.join(D, '..', 'tools', 'node_modules', 'esbuild')); }
  let slot = blocks;
  if (readable) { slot += '<script>' + three + '</script>'; html = html.replace('/*__CODE__*/', () => "'use strict';\n" + code); }
  else {
    const [w, cnt] = shrinkWgsl(code);
    let js = esbuild.transformSync(`(()=>{'use strict';${w}\n})();`, { minify: true, target: 'es2022', legalComments: 'none' }).code.trim();
    rawKB = Buffer.byteLength(js) / 1024;
    js = three + '\n' + js;
    if (!raw) js = esbuild.transformSync(`(${unpack3})("__Z__")`, { minify: true, target: 'es2020', charset: 'utf8' }).code.trim().replace('"__Z__"', () => `"${zlib.gzipSync(Buffer.from(js), { level: 9 }).toString('base64')}"`);
    const css = (_, s) => '<style>' + esbuild.transformSync(s, { loader: 'css', minify: true }).code.trim();
    html = html.replace(/<style>([^]*?)(?=<\/style>)/, css).replace(/>\s+</g, '><').replace('/*__CODE__*/', () => js).replace(/<script>\s+/, '<script>').replace(/\s+<\/script>/, '</script>');
    console.log(`  WGSL 템플릿 ${cnt}개 축약`);
  }
  if (!html.includes('<!--__ASSETS__-->')) fail('template3.html 에 <!--__ASSETS__--> 자리가 없습니다');
  html = html.replace('<!--__ASSETS__-->', () => slot); // 자산 블록은 코드 <script> 앞 (#load3 뒤) — 압축 · 정규식 처리 뒤에 넣음
  const b = Buffer.byteLength(html), gz = zlib.gzipSync(html, { level: 9 }).length;
  if (b > CAP.html) fail(`HTML ${mb(b)} > ${mb(CAP.html)}`);
  if (gz > CAP.gz) fail(`gzip(HTML) ${mb(gz)} > ${mb(CAP.gz)}`);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html);
  for (const [k, v] of rep) console.log(`  ${k.padEnd(8)} ${(v / 1024).toFixed(1)} KB`);
  console.log(`=> ${out}  ${(b / 1024).toFixed(1)} KB (${b} bytes)${readable ? ' 읽기용' : raw ? ' (압축 안 함)' : ` 자기해제 압축 · 풀린 JS ${rawKB.toFixed(1)} KB + three3`} · 소스 ${srcKB.toFixed(1)} KB · gzip ${(gz / 1024).toFixed(1)} KB · 한도 HTML ${mb(CAP.html)} · gzip ${mb(CAP.gz)}`);
}
