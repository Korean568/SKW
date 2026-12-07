// 대사 추가 금지 감사 (1.06 · CONTRACT v9) — node verify_nodlg.js  (Node 만 · 브라우저 없음 · 2초 안)
//   a. 대본 배열 5개 (mod_story.js G.STORY · mod_story2~5 의 const SC=[): 주석을 뺀 원본 조각의 sha256 (주 검사) + NARR · LAST · ME 상수 줄 sha256
//      + 보조: 줄 수 66/48/56/36/88 · 자리 표시값(NARR='N' …)으로 계산한 배열의 JSON sha256
//   b. mod_voice.js 의 /*@voice-data*/ … /*@voice-data-end*/ 사이 sha256
//   c. 모듈마다 (주석 뺀 코드에서) say( · .voice.say( · ui.dl.innerHTML · ui.cap.textContent · ui.ttl.textContent 개수 ≤ 기준값
//   d. 기준 커밋과 비교해 새로 생긴 한글 문자열 리터럴(mod_en*.js 밖)을 보여 줌 (실패 아님 — 검토용 · git 이 없으면 건너뜀)
//   기준값: nodlg.golden.json (b4f30bb 에서 잡음). 다시 잡기: node verify_nodlg.js --write [커밋]  (커밋을 주면 git show 로 그 커밋의 파일을 읽음 — 읽기만)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const D = __dirname, GOLD = path.join(D, 'nodlg.golden.json');
const ARR = [[1, 'mod_story.js', 'G.STORY=['], [2, 'mod_story2.js', 'const SC=['], [3, 'mod_story3.js', 'const SC=['], [4, 'mod_story4.js', 'const SC=['], [5, 'mod_story5.js', 'const SC=[']];
const CONSTS = ['NARR', 'LAST', 'ME'];
const PAT = { say: /\bsay\(/g, vsay: /\.voice\.say\(/g, dl: /ui\.dl\.innerHTML/g, cap: /ui\.cap\.textContent/g, ttl: /ui\.ttl\.textContent/g };
const KO = /[가-힣ㄱ-ㆎ]/;
const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const args = process.argv.slice(2), wIdx = args.indexOf('--write'), WRITE = wIdx >= 0, REF = WRITE && args[wIdx + 1] && !args[wIdx + 1].startsWith('--') ? args[wIdx + 1] : null;
const git = a => cp.execFileSync('git', a, { cwd: D, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
const read = f => REF ? git(['show', `${REF}:source/${f}`]) : fs.readFileSync(path.join(D, f), 'utf8');
const listMods = () => REF ? git(['ls-tree', '--name-only', '--full-tree', REF, 'source/']).split('\n').map(s => s.replace(/^source\//, '')).filter(f => /^mod_.*\.js$/.test(f)) : fs.readdirSync(D).filter(f => /^mod_.*\.js$/.test(f));

// 문자열 · 주석을 아는 작은 훑개: 문자열(' " `, 템플릿의 ${…} 안쪽 포함) · 정규식 리터럴은 건너뛰고 // · /* */ 주석은 뺌
const RE_PRE = '(,=:[!&|?{};+-*%<>~^', RE_KW = /\b(return|typeof|case|do|else|in|of|void|yield|delete|throw|new|await)$/;
function reEnd(s, i) { // s[i] === '/' (주석 아님): 정규식이면 닫는 '/' 위치, 나눗셈이면 -1
  let k = i - 1; while (k >= 0 && /\s/.test(s[k])) k--;
  const p = k < 0 ? '' : s[k];
  if (p && !RE_PRE.includes(p) && !(/[A-Za-z_$]/.test(p) && RE_KW.test(s.slice(Math.max(0, k - 9), k + 1)))) return -1;
  let cls = 0;
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === '\\') { j++; continue; }
    if (c === '\n') return -1;
    if (c === '[') cls = 1; else if (c === ']') cls = 0; else if (c === '/' && !cls) return j;
  }
  return -1;
}
function skipStr(s, i) { // s[i] 는 여는 따옴표 → 닫는 따옴표의 위치
  const q = s[i];
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === '\\') { j++; continue; }
    if (q === '`' && c === '$' && s[j + 1] === '{') { j = skipCode(s, j + 2, '}'); continue; }
    if (c === q) return j;
  }
  return s.length - 1;
}
function skipCode(s, i, close) { // 짝 맞는 close 의 위치 (템플릿 보간 안쪽)
  let d = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j], n = s[j + 1];
    if (c === '/' && n === '/') { j = s.indexOf('\n', j); if (j < 0) return s.length; continue; }
    if (c === '/' && n === '*') { j = s.indexOf('*/', j + 2) + 1; if (j <= 0) return s.length; continue; }
    if (c === "'" || c === '"' || c === '`') { j = skipStr(s, j); continue; }
    if (c === '/') { const e = reEnd(s, j); if (e > 0) { j = e; continue; } }
    if (c === '{') d++;
    if (c === close) { if (!d) return j; d--; }
  }
  return s.length;
}
function strip(s) { // 주석 제거 (문자열은 그대로)
  let o = '', i = 0;
  while (i < s.length) {
    const c = s[i], n = s[i + 1];
    if (c === '/' && n === '/') { const j = s.indexOf('\n', i); i = j < 0 ? s.length : j; continue; }
    if (c === '/' && n === '*') { const j = s.indexOf('*/', i + 2); i = j < 0 ? s.length : j + 2; continue; }
    if (c === "'" || c === '"' || c === '`') { const j = skipStr(s, i); o += s.slice(i, j + 1); i = j + 1; continue; }
    if (c === '/') { const e = reEnd(s, i); if (e > 0) { o += s.slice(i, e + 1); i = e + 1; continue; } }
    o += c; i++;
  }
  return o;
}
function arraySlice(src, key) { // key 의 '[' 부터 짝 맞는 ']' 까지 (원본 그대로)
  const a = src.indexOf(key); if (a < 0) return null;
  const st = a + key.length - 1; let d = 0;
  for (let i = st; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) return null; continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i + 2) + 1; if (i <= 0) return null; continue; }
    if (c === "'" || c === '"' || c === '`') { i = skipStr(src, i); continue; }
    if (c === '/') { const e = reEnd(src, i); if (e > 0) { i = e; continue; } }
    if (c === '[') d++;
    if (c === ']' && --d === 0) return src.slice(st, i + 1);
  }
  return null;
}
function measure() {
  const out = { arrays: {}, consts: {}, voice: null, counts: {} };
  for (const [n, f, key] of ARR) {
    const src = read(f), raw = arraySlice(src, key);
    if (!raw) { out.arrays[n] = { file: f, err: 'array not found' }; continue; }
    const body = strip(raw); let arr = null, js = null;
    try { arr = (new Function('NARR', 'api', 'S', 'LAST', 'ME', 'return ' + body))('N', {}, {}, 'L', 'M'); js = sha(JSON.stringify(arr)); } catch (e) { js = 'eval-error ' + e.message; }
    out.arrays[n] = { file: f, len: Array.isArray(arr) ? arr.length : -1, raw: sha(body), json: js };
    for (const c of CONSTS) { const m = strip(src).match(new RegExp(`(^|[\\s;{])const ${c}=('(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*");`)); if (m) out.consts[`${f}:${c}`] = sha(m[2]); }
  }
  const v = read('mod_voice.js'), a = v.indexOf('/*@voice-data*/'), b = v.indexOf('/*@voice-data-end*/');
  out.voice = a >= 0 && b > a ? sha(v.slice(a, b)) : 'markers missing';
  for (const f of listMods().sort()) {
    const s = strip(read(f)), c = {};
    for (const k in PAT) c[k] = (s.match(PAT[k]) || []).length;
    out.counts[f] = c;
  }
  return out;
}

if (WRITE) {
  const m = measure(); m.base = REF || 'worktree'; m.at = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(GOLD, JSON.stringify(m, null, 1) + '\n');
  console.log('wrote ' + GOLD + ' (base ' + m.base + ')');
  process.exit(0);
}

let bad = 0; const say = (ok, msg) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const g = JSON.parse(fs.readFileSync(GOLD, 'utf8')), m = measure(), LEN = { 1: 66, 2: 48, 3: 56, 4: 36, 5: 88 };
// a. 대본 배열
for (const [n, f] of ARR) {
  const x = m.arrays[n], y = g.arrays[n];
  say(!!x && !x.err && x.raw === y.raw, `a. story ${n} script array (${f}) raw source unchanged (comments stripped)` + (x && x.raw !== y.raw ? ` — got ${x.err || x.raw.slice(0, 12)} want ${y.raw.slice(0, 12)}` : ''));
  say(!!x && x.len === LEN[n] && x.len === y.len && x.json === y.json, `a. story ${n} rows ${x && x.len} (want ${LEN[n]}) · JSON hash ${x && x.json === y.json ? 'same' : 'CHANGED'}`);
}
for (const k in g.consts) say(m.consts[k] === g.consts[k], `a. const ${k} unchanged`);
// b. 목소리 데이터
say(m.voice === g.voice, 'b. mod_voice.js voice data block unchanged');
// c. 대사 · 자막 쓰는 곳 수
const over = [];
for (const f in m.counts) { const gc = g.counts[f] || {}; for (const k in PAT) if (m.counts[f][k] > (gc[k] | 0)) over.push(`${f} ${k} ${m.counts[f][k]} > ${gc[k] | 0}`); }
say(!over.length, 'c. no new dialogue/subtitle call sites (say( · .voice.say( · ui.dl.innerHTML · ui.cap/ttl.textContent ≤ golden per module)' + (over.length ? ': ' + over.join(' · ') : ''));
// d. 새 한글 문자열 (보고만)
try {
  const base = g.base && g.base !== 'worktree' ? g.base : 'HEAD', lits = [];
  const scan = (f, lines) => { for (const [ln, t] of lines) { const s = strip(t); for (const q of s.match(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g) || []) if (KO.test(q)) lits.push(`${f}:${ln} ${q.length > 90 ? q.slice(0, 90) + '…' : q}`); } };
  const diff = git(['diff', '--unified=0', '--no-color', base, '--', '.']);
  let f = null, ln = 0, add = [];
  const flush = () => { f && !/^mod_en/.test(f) && /\.js$/.test(f) && !/^verify_/.test(f) && scan(f, add); add = []; };
  for (const l of diff.split('\n')) {
    if (l.startsWith('+++ ')) { flush(); f = l.slice(4).replace(/^b\/(source\/)?/, ''); continue; }
    const h = l.match(/^@@ -\S+ \+(\d+)/); if (h) { ln = +h[1]; continue; }
    if (l.startsWith('+') && !l.startsWith('+++')) add.push([ln++, l.slice(1)]);
  }
  flush();
  for (const u of git(['ls-files', '--others', '--exclude-standard', '--', '.']).split('\n').filter(x => /\.js$/.test(x) && !/^(mod_en|verify_)/.test(path.basename(x)))) {
    const t = fs.readFileSync(path.join(D, u), 'utf8').split('\n').map((s, i) => [i + 1, s]); scan(path.basename(u) + ' (new)', t);
  }
  console.log(`INFO d. new Hangul string literals outside mod_en*.js vs ${base}: ${lits.length}${lits.length ? '\n  ' + lits.join('\n  ') : ''}`);
} catch (e) { console.log('INFO d. skipped (git diff unavailable: ' + String(e.message || e).split('\n')[0] + ')'); }

console.log(bad ? `\n${bad} FAIL` : '\nall PASS');
process.exit(bad ? 1 : 0);
