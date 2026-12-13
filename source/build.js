// 단일 HTML 빌드: template.html + core.js + mod_*.js → HTML 한 파일
//   node build.js                     웹판(GitHub Pages) = Ship War(해상 반격 임무)만 → ../shipwar/index.html (저장소 루트 index.html 은 shipwar/ 로 넘기는 안내 쪽)
//   node build.js <출력> --story      스토리 게임 (스토리 1~5 · 영어 지원) — PC판(desktop/)이 이걸로 빌드함. 스토리 게임은 itch.io 에서만 배포
//   node build.js <출력> --naval      개발용: 스토리 + Ship War 모두 (?mode=naval 로 Ship War)
//   node build.js [출력] --tkw        새 게임 제 3차 한국전쟁(Third Korean Wars) → ../third/index.html (웹: korean568.github.io/SKW/third/) — 위 빌드들의 모듈 목록은 그대로
//                                     버전은 tkw-version.json 하나 (웹 · PC · Android · iOS 앱 공용) → 게임 안 G.TKW_LABEL · G.TKW_VERSION (SKW 의 G.LABEL · G.VERSION 은 넣지 않음)
//   --readable 읽기 쉬운 빌드 (디버깅용) · --raw 자기해제 압축 없이 minify 만 · --stubs 없는 모듈을 stubs.js 로 채움 (개발용)
// 기본 빌드는 minify 한 JS 를 gzip + base64 로 담고, 브라우저 내장 DecompressionStream 으로 풀어 실행하는 자기해제 방식 (외부 라이브러리 없음)
const fs = require('fs'), path = require('path'), zlib = require('zlib'), D = __dirname;
const tkw = process.argv.includes('--tkw'); // 제 3차 한국전쟁: 아래 TKW 목록만 (없는 모듈은 건너뜀)
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(D, '..', tkw ? 'third' : 'shipwar', 'index.html'), stubs = process.argv.includes('--stubs'), readable = process.argv.includes('--readable'), raw = process.argv.includes('--raw');
const story = process.argv.includes('--story'), both = process.argv.includes('--naval');
const NAVAL = ['ocean', 'models', 'game', 'ennav'];
const ALL = ['gpu', 'sky', 'post', 'ocean', 'mesh', 'models', 'fx', 'audio', 'i18n', 'logo', 'brand', 'game', 'people', 'guns', 'arms', 'hazard', 'cabin', 'fps', 'village', 'story2', 'palace', 'story3', 'ruins', 'story4', 'grounds', 'story5', 'story', 'credits', 'voice', 'desktop', 'touch', 'net', 'coop', 'lobby', 'en1', 'en2', 'en3', 'en4', 'en5', 'enui', 'enarms', 'ennav', 'ennet'];
const SHARED = ['gpu', 'sky', 'post', 'mesh', 'fx', 'audio', 'i18n', 'enui']; // 언어 모듈은 웹판(Ship War)에도 들어감
const TKW = ['gpu', 'sky', 'post', 'mesh', 'fx', 'audio', 'i18n', 'people', 'guns', 'arms', 'ruins', 'net', 'tkwemb', 'tkw', 'tkwmap', 'tkwbase', 'tkwair', 'tkwnet', 'touch', 'enui', 'enarms', 'entkw', 'entkwair', 'entkwnet']; // 엔진 공용 모듈 + 제 3차 한국전쟁 모듈 (SKW 이야기 · 홈 · 크레딧 · 목소리 · 앱 설정은 넣지 않음) · tkwair 는 tkw · tkwbase 뒤 (하늘 구간 카메라가 이김) · net (SKW 연결 그대로) → tkwnet (신호 번호 tkw3- · 방 · 장면 맞춤) · entkwair 는 entkw 뒤 · tkwemb (부대 마크 그림) 는 tkw 앞
const MODS = tkw ? TKW : both ? ALL : story ? ALL.filter(m => !NAVAL.includes(m)) : ALL.filter(m => SHARED.includes(m) || NAVAL.includes(m));
const MODE = tkw ? 'story' : both ? null : story ? 'story' : 'naval';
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

let code = read('core.js'); const rep = [['core', Buffer.byteLength(code)]];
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
if (stubs) code += '\n\n' + read('stubs.js');
code += '\n\nG.boot();';
let html = fs.readFileSync(path.join(D, 'template.html'), 'utf8');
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
