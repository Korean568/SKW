// 테스트 도구용 로컬 MQTT 중개 서버 (개발 전용 · 2.12.4 · TKW 1.0.4 두 번째 신호 길): MQTT 3.1.1 over WebSocket (하위 규약 'mqtt') — aedes + ws 를 저장소 밖 폴더에서 불러옴
//   SKW_MQ=<aedes · ws 를 설치한 폴더> (한 번: mkdir -p <폴더> && cd <폴더> && npm init -y && npm i aedes@0.51 ws) → require('./mqsrv.js')(SKW_MQ) = {url, port, n: {conn, pub}, close()}
const http = require('http');
module.exports = dir => new Promise((res, rej) => {
  let A, W; try { A = require(dir + '/node_modules/aedes'); W = require(dir + '/node_modules/ws'); } catch (e) { return rej(new Error('SKW_MQ 폴더에 aedes · ws 가 없습니다 (' + dir + ')')); }
  const br = (A.Aedes ? new A.Aedes() : A()), n = { conn: 0, pub: 0 }, hs = http.createServer(), wss = new W.WebSocketServer({ server: hs, handleProtocols: p => (p.has ? p.has('mqtt') : p.includes('mqtt')) ? 'mqtt' : false });
  br.on('publish', (p, c) => { c && n.pub++; });
  wss.on('connection', ws => { n.conn++; br.handle(W.createWebSocketStream(ws)); });
  hs.listen(0, '127.0.0.1', () => { const port = hs.address().port; res({ port, url: `ws://127.0.0.1:${port}/mqtt`, n, close: () => new Promise(r => { for (const c of wss.clients) try { c.terminate(); } catch (e) { } wss.close(); br.close(() => hs.close(() => r())); }) }); });
});
