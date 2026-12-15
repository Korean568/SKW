// 테스트 도구용 내장 정적 서버 (개발 전용): 스크래치패드 루트를 임시 포트로 제공 → 별도 서버 프로세스가 필요 없음
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', png: 'image/png', css: 'text/css', glb: 'model/gltf-binary', webp: 'image/webp', wasm: 'application/wasm', gz: 'application/gzip' };
const LIST = path.join(__dirname, 'assets', 'list.json'); // GET /source/assets/list.json = 엔진 3 dev 자산 목록 (core3 G.assets 가 읽음 · 받지 못하면 자산 없음 · 500 = 빌드도 실패할 자산 오류)
const list = () => { // {glb:['common/k2','tkw/heli_808'…], tex:['common/concrete_c'…], games:{'common/k2':['tkw','skw'], 'tkw/heli_808':['tkw']…}} — build.js assets3 를 그대로 씀 (common · tkw · skw 폴더만 · 곁 파일 games · 이름 규칙 · 같은 id 금지) → dev 와 빌드가 같은 자산 · 같은 오류
  const { assets3 } = require(path.join(__dirname, 'build.js')), o = { glb: [], tex: [], games: {} }; // require 해도 빌드는 돌지 않음
  for (const g of ['tkw', 'skw']) for (const x of assets3(g)) { if (!o.games[x.id]) { o[x.kind].push(x.id); o.games[x.id] = []; } o.games[x.id].push(g); }
  o.glb.sort(); o.tex.sort();
  return JSON.stringify(o);
};
module.exports = () => new Promise(res => {
  const s = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (f === LIST) { let j, st = 200; try { j = list(); } catch (e) { st = 500; j = JSON.stringify({ error: e.message, glb: [], tex: [], games: {} }); console.error('[srv] source/assets/list.json: ' + e.message); } r.writeHead(st, { 'content-type': MIME.json, 'cache-control': 'no-store' }); return r.end(j); } // 빌드가 실패할 자산 (깨진 곁 파일 · 나쁜 이름 · 같은 id) → 500 + {error} (dev 에서도 바로 보이게)
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : d); });
  });
  s.listen(0, '127.0.0.1', () => { s.unref(); res(s.address().port); });
});
