// 테스트 도구용 내장 정적 서버 (개발 전용): 스크래치패드 루트를 임시 포트로 제공 → 별도 서버 프로세스가 필요 없음
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', png: 'image/png', css: 'text/css', glb: 'model/gltf-binary', webp: 'image/webp', wasm: 'application/wasm', gz: 'application/gzip' };
const ASSETS = path.join(__dirname, 'assets'), LIST = path.join(ASSETS, 'list.json'); // GET /source/assets/list.json = 엔진 3 dev 자산 목록 (core3 G.assets 가 읽음 · 받지 못하면 자산 없음)
const list = () => { // {glb:['common/k2','tkw/heli_808'…], tex:['common/concrete_c'…], games:{'common/k2':['tkw','skw'], 'tkw/heli_808':['tkw']…}} — build.js assets3 와 같은 규칙 (공용은 곁 파일 <name>.json 의 games, 없으면 두 게임)
  const o = { glb: [], tex: [], games: {} };
  for (const [kind, ext] of [['glb', '.glb'], ['tex', '.webp']]) {
    const K = path.join(ASSETS, kind); if (!fs.existsSync(K)) continue;
    for (const dir of fs.readdirSync(K).filter(d => fs.statSync(path.join(K, d)).isDirectory()).sort()) for (const f of fs.readdirSync(path.join(K, dir)).filter(f => f.endsWith(ext)).sort()) {
      const name = f.slice(0, -ext.length), id = dir + '/' + name; let g = dir === 'common' ? null : [dir];
      if (!g) { try { const j = JSON.parse(fs.readFileSync(path.join(K, dir, name + '.json'), 'utf8')); if (Array.isArray(j.games)) g = j.games.map(String); } catch (e) { } } // 곁 파일 없음 · 깨짐 → 두 게임 (build.js 는 깨진 곁 파일이면 빌드 실패)
      o[kind].push(id); o.games[id] = g || ['tkw', 'skw'];
    }
  }
  return JSON.stringify(o);
};
module.exports = () => new Promise(res => {
  const s = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (f === LIST) { let j; try { j = list(); } catch (e) { j = '{"glb":[],"tex":[],"games":{}}'; } r.writeHead(200, { 'content-type': MIME.json, 'cache-control': 'no-store' }); return r.end(j); }
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : d); });
  });
  s.listen(0, '127.0.0.1', () => { s.unref(); res(s.address().port); });
});
