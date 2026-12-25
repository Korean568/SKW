'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process'); // 엔진 3 크기 관문 (DESIGN §1.3 · §3.3) — node tools/sizegate.js --projected | --html <file> [--html <file2>]
const REPO = path.join(__dirname, '..'), SRC = path.join(REPO, 'source');
const { ALL3, TKW3, assets3, block3, CAP } = require(path.join(SRC, 'build.js')); // 같은 자산 규칙 (공용 = 곁 파일 games) · 같은 한도
const MB = 1 << 20, UPD = { html: 32 * MB, gz: 16 * MB }; // 설치된 Android · iOS 앱의 업데이트 한도 (Updater.java · Updater.swift: 16 << 20 gz · 32 << 20 HTML)
const PKG = [ // 꾸러미별 자산 이름 (DESIGN §3.3) · 한도 MiB — 위에서부터 처음 맞는 것
  ['P04', 3.0, /^(glb\/common\/(k2|k5|akm|syr|radio|muzzle_cards|casings)|tex\/common\/(?!gear_|mi8|pine).*)$/],
  ['A1', 4.8, /^(glb|tex)\/tkw\/(heli_808|m134|bomber|nka|cna|sam|aa_site|ordnance|cnbase_hangar|livery_|patch_)/],
  ['A2', 4.0, /^((glb|tex)\/tkw\/base_|(glb|tex)\/common\/(mi8|pine))/],
  ['A4', 3.0, /^(glb|tex)\/skw\/(airliner_cabin|village_house|palace_set|ruins_kit|hedge|wrecks|village_wall|village_props|palace_trim)/], // E2 (2026-12-21): 폐허 키트 · 생울타리 (스토리 4 · 5) · E3 (2026-12-22): 불탄 차 · 마을 담 (스토리 4 · 2) · E6 (2026-12-24): 우물 · 전봇대 (스토리 2) · E8 (2026-12-25): 궁 복도 장식 (스토리 3)
  ['A5', 3.65, /^(glb|tex)\/common\/char_/], // 사실적인 사람 (PEOPLE3.md) · 2026-12-16
  ['W1', 1.85, /^(glb|tex)\/common\/(k2a|k2c|m16|aug|bds|m134h)$/], // W1 사실적인 총 (SKW 만: K2A K2C M16 AUG 백두산 손에 든 M134) · 2026-12-19 · A3 보다 먼저 (m16 · aug 이름이 겹침)
  ['A3', 3.0, /^((glb|tex)\/common\/(gear_|k14|k2c1|k7|rpg7|m16|k1|aug)|(glb|tex)\/skw\/)/], // 장비 + SKW 총 (common/ 또는 skw/) · 2026-12-16 사실감 기준으로 한도 올림
];
const a = process.argv.slice(2), mb = n => (n / MB).toFixed(2), pad = (s, n) => String(s).padEnd(n), lpad = (s, n) => String(s).padStart(n);
const b64 = n => Math.ceil(n / 3) * 4;
let bad = 0;
const row = (ok, ...c) => { if (!ok) bad++; console.log(c.join('  ') + (ok ? '  ok' : '  OVER')); };
if (a.includes('--projected')) projected();
for (let i = a.indexOf('--html'); i >= 0; i = a.indexOf('--html', i + 1)) html(a[i + 1]);
if (!a.includes('--projected') && !a.includes('--html')) { console.log('사용: node tools/sizegate.js --projected | --html <file>'); process.exit(2); }
process.exit(bad ? 1 : 0);

function projected() { // 커밋할 자산 (디스크에 있는 것 = 빌드가 담는 것) + 코드 어림 → 꾸러미별 · 게임별
  let tracked = new Set(); try { tracked = new Set(execFileSync('git', ['ls-files', 'source/assets'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean)); } catch (e) { }
  const games = { tkw: assets3('tkw'), skw: assets3('skw') }, all = new Map();
  for (const g in games) for (const x of games[g]) all.set(x.kind + '/' + x.id, x);
  console.log(`sizegate --projected · 자산 ${all.size}개 (MiB · 한도 DESIGN §3.3)`);
  console.log(pad('pkg', 6) + pad('files', 7) + lpad('MB', 7) + lpad('cap', 7));
  const used = new Set();
  for (const [p, cap, re] of PKG) {
    const L = [...all].filter(([k]) => !used.has(k) && re.test(k)); L.forEach(([k]) => used.add(k));
    const n = L.reduce((t, [, x]) => t + x.bytes, 0);
    row(n <= cap * MB, pad(p, 4), lpad(L.length, 5), lpad(mb(n), 5), lpad(cap.toFixed(2), 5));
  }
  const rest = [...all].filter(([k]) => !used.has(k)), rn = rest.reduce((t, [, x]) => t + x.bytes, 0);
  row(!rest.length, pad('none', 4), lpad(rest.length, 5), lpad(mb(rn), 5), lpad((0).toFixed(2), 5)); // §3.3 이름표에 없는 자산 = 한도 0 (어느 꾸러미 한도에도 안 잡히고 빠져나가지 않게) → 이름을 고치거나 PKG 이름표를 고칠 때까지 exit 1
  if (rest.length) console.log(`(꾸러미 없음 — DESIGN §3.3 이름이 아님: 파일 이름이나 tools/sizegate.js 의 PKG 를 고치기) ${rest.length}개: ${rest.map(([k]) => k).join(' ')}`);
  const loose = [...all.values()].filter(x => !tracked.has(path.relative(REPO, x.file).split(path.sep).join('/')));
  if (loose.length) console.log(`(아직 커밋 안 됨) ${loose.length}개: ${loose.map(x => x.kind + '/' + x.id).join(' ')}`);
  const T3 = path.join(SRC, 'vendor', 'three3.js'), three = fs.existsSync(T3) ? fs.readFileSync(T3) : Buffer.alloc(0);
  console.log('\n' + pad('game', 6) + lpad('assets', 8) + lpad('cap', 7) + lpad('code', 8) + lpad('html≈', 8) + lpad('cap', 7) + lpad('gzip≈', 8) + lpad('cap', 7) + '   (code = b64(gzip(three3 + 소스 그대로)) · minify 전이라 조금 큼)');
  for (const g in games) {
    const core = ['core3.js', 'core.js'].find(f => fs.existsSync(path.join(SRC, f)));
    const src = [core, ...(g === 'tkw' ? TKW3 : ALL3).map(m => `mod_${m}.js`)].filter(f => f && fs.existsSync(path.join(SRC, f))).map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
    const code = b64(zlib.gzipSync(Buffer.concat([three, Buffer.from('\n' + src)]), { level: 9 }).length) + 6000; // + 래퍼 · 템플릿
    const A = games[g], raw = A.reduce((t, x) => t + x.bytes, 0), blocks = A.map(x => block3(x).b64); // 빌드와 같은 블록 (glb = base64(gzip))
    const htmlN = blocks.reduce((t, s) => t + s.length + 110, 0) + code, gz = zlib.gzipSync(blocks.join(''), { level: 6 }).length + code * 1.01;
    row(raw <= CAP.assets && htmlN <= CAP.html && gz <= CAP.gz, pad(g, 4), lpad(mb(raw), 6), lpad(mb(CAP.assets), 5), lpad(mb(code), 6), lpad(mb(htmlN), 6), lpad(mb(CAP.html), 5), lpad(mb(gz), 6), lpad(mb(CAP.gz), 5));
  }
}
function html(f) { // 실제 빌드 결과: HTML · gzip(HTML) 를 빌드 한도 (22 / 15.5) 와 앱 업데이트 한도 (32 / 16) 에 대어 봄
  if (!f || !fs.existsSync(f)) { console.log(`sizegate --html: 파일 없음 ${f}`); bad++; return; }
  const h = fs.readFileSync(f), gz = zlib.gzipSync(h, { level: 9 }).length, s = h.toString('latin1');
  let n = 0, blk = 0; for (const m of s.matchAll(/<script type="application\/octet-stream" id="a:[^"]+"[^>]*>([^<]*)<\/script>/g)) { n++; blk += m[1].length; }
  console.log(`sizegate --html ${f}\n  자산 블록 ${n}개 ${mb(blk)} MB (base64) · 나머지 ${mb(h.length - blk)} MB`);
  row(h.length <= CAP.html, '  HTML      ', lpad(mb(h.length), 6), '/ 빌드 한도', mb(CAP.html));
  row(gz <= CAP.gz, '  gzip(HTML)', lpad(mb(gz), 6), '/ 빌드 한도', mb(CAP.gz));
  row(h.length <= UPD.html, '  HTML      ', lpad(mb(h.length), 6), '/ 앱 업데이트 한도', mb(UPD.html));
  row(gz <= UPD.gz, '  gzip(HTML)', lpad(mb(gz), 6), '/ 앱 업데이트 한도', mb(UPD.gz));
}
