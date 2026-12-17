// 온라인 (1.07 · 1단계 = 로비 + 스토리 1 같이 · 1.08 · 2단계 = 스토리 2) 검증 — 방장 H + 손님 G1 · G2 (각자 다른 브라우저 문맥) · 로컬 PeerJS 신호 서버
//   SKW_SIG=<peer 를 설치한 폴더 (저장소 밖)> NODE_PATH=<playwright> [NET_RELAY=1] node verify_online.js [solo | p3 | s2 | s3 | s4 | s5 | relay | mq] (mq: SKW_MQ=<aedes · ws 폴더> — source/mqsrv.js) (인자 없으면 전부 · NET_RELAY=1 = 모든 손님이 신호 서버 우회로)
//   신호 서버 준비 (한 번): mkdir -p /tmp/skw-sig && cd /tmp/skw-sig && npm init -y && npm i peer@1.0.2 express
// solo: 혼자 하는 캠페인은 연결을 하나도 만들지 않음 (WebSocket · RTCPeerConnection 0 · G.net 'off' · #nl 숨김 · G.coop.on false)
// p3:   방 만들기 · 참가 · 버전 다른 손님 거절 · 시작(보통 · 같은 그래픽 등급) · 대사 줄 막기(손님 ≤ 방장) · 건너뛰기는 방장만 ·
//       전투: 적 번호가 같음 · 손님 봇이 맞힌 적은 방장이 처리(처치 수 = 사람별 합) · 방장이 보낸 총탄 피해 · 예비 없이 쓰러짐 → 10초 뒤 집결지 ·
//       모두 쓰러짐 → 모두 다시 · 방장 일시정지 → 손님도 멈춤 · 손님 일시정지 → 자리 비움 (방장은 그대로) · 구간 (배너 같음) · 끝 카드 (같은 숫자) ·
//       장 넘김 → 모두 함께 스토리 2 → 스토리 2 끝 카드 → 모두 방으로 · 저장소(localStorage) 그대로 · 오류 없음 · 메시지 ≤ 1100 B · 영어 손님 화면에 한글 없음
// s2:   시작할 이야기 = 스토리 2 · 대사 줄 막기 · 북한군 모습 · 인물 · 문 맞춤 · 손님이 주민을 데려감 (방장이 판정) · 자리 비움 → 놓아줌 ·
//       손님 가까이에서 달아남 → 손님이 붙잡음 · 꽉 붙잡기 (손님 [E]) · 늦게 참가 (지금 장면) · 문 부수기 · 수색 (손님) · 실패 카드 · 다시 하기 ·
//       선택은 방장만 (손님 알림 · 같은 갈래) · 빨리 감기 맞춤 · 끝 카드 → 모두 방으로 · 메시지 ≤ 1100 B · 오류 없음
// relay: 2.12.3 서로 다른 집 인터넷 — 실패 까닭 (신호 서버 없음 SIG✗ · 직접 · 우회 모두 막힘 'both' · 대답 없는 신호 서버 'noans' + 진단 줄 · 한국어 · 영어) · 섞인 방 (A 직접 · B 우회 ?netp2p=0 · 영어) · 진단 · 방 꼬리표 우회/Relay ·
//       나가기 · 다시 참가 · 내보내기 · 창 닫기 (pagehide) (우회) · 전투: 사진 · 입력 · ctl (피해 · 핑) · 우회 사진 ≤ 15묶음/초 · 늦게 참가 (우회) · 신호 소켓 한 통 ≤ 4 KB ·
//       말없이 사라진 우회 손님에게 사진 멈춤 · 방장이 닫음 → 방을 찾을 수 없음 (진단 줄) · NET_RELAY=1 이면 참가 · 늦게 참가 때 손님이 정말 우회인지 (G.net.mode · 방장 peers rl)
const { chromium } = require('playwright');
const SIG = process.env.SKW_SIG;
if (!SIG) { console.log('SKW_SIG 가 없습니다 (peer · express 를 설치한 폴더 — 저장소 밖)'); process.exit(2); }
const { ExpressPeerServer } = require(SIG + '/node_modules/peer'), express = require(SIG + '/node_modules/express'), http = require('http');
const FLAGS = require('./flags3').NET_FLAGS; // 엔진 3 SwiftShader 플래그 + 같은 기계 WebRTC (SKW_BACKEND=gl → WebGL2)
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people&&G.mods.people.prepare&&G.mods.people.prepare();G.mods.coop&&G.mods.coop.prepare&&G.mods.coop.prepare();G.mods.lobby&&G.mods.lobby.prepare&&G.mods.lobby.prepare();}`;
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k);
const OLDNET = f => require('child_process').execSync('git show 0d648b0:source/' + f, { cwd: __dirname, maxBuffer: 1 << 24 }).toString();// 2.12.4 mq: 옛 게임 (SKW 2.12.3 · TKW 1.01 = 1.0.3 으로 나간 커밋) 의 그 파일 — 옛 게임과 함께 되는지
const ADLY = n => `(()=>{const W=window.WebSocket;let q=Promise.resolve();window.__dlyA=${n};window.WebSocket=class extends W{set onmessage(f){super.onmessage=f&&(e=>{if(window.__dlyA>0&&typeof e.data==='string'&&e.data.indexOf('"type":"ANSWER"')>=0){__dlyA--;q=q.then(()=>new Promise(r=>setTimeout(r,5000))).then(()=>f.call(this,e));}else q=q.then(()=>f.call(this,e));});}get onmessage(){return super.onmessage;}};})()`;// 2.12.4 mq: 신호 소켓으로 온 ANSWER 처음 n 통을 5초 늦춤 (받은 차례는 그대로 — 느린 인터넷)
const RLY = process.env.NET_RELAY === '1';// 2.12.3: NET_RELAY=1 → 모든 페이지에 ?netp2p=0 (직접 연결이 안 열림 → 모두 신호 서버 우회 · 같은 검사를 그대로)
const SPY = seed => `(()=>{let s=${seed};const nx=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};Math.random=nx;
  window.__n={ws:0,pc:0,dc:0,big:0,tx:0,wm:0,rf:0};const W=window.WebSocket;window.WebSocket=class extends W{constructor(...a){super(...a);__n.ws++;}};
  const TE=new TextEncoder(),ws0=W.prototype.send;W.prototype.send=function(x){if(typeof x==='string'){const n=TE.encode(x).length;n>__n.wm&&(__n.wm=n);if(x.indexOf('"rc":')>0){__n.rf++;n>4096&&__n.big++;try{const p=JSON.parse(x).payload,z=[];if(p.r==='c')for(const m of p.d)z.push(TE.encode(JSON.stringify(m)).length);if(p.r==='b')z.push(atob(p.d).length);for(const k of z){__n.tx++;k>__n.dc&&(__n.dc=k);k>1100&&__n.big++;}}catch(e){}}}return ws0.call(this,x);};
  const P=window.RTCPeerConnection;if(P)window.RTCPeerConnection=class extends P{constructor(...a){super(...a);__n.pc++;}};
  const D=window.RTCDataChannel;if(D){const o=D.prototype.send;D.prototype.send=function(x){const n=typeof x==='string'?new TextEncoder().encode(x).length:x.byteLength;__n.tx++;n>__n.dc&&(__n.dc=n);n>1100&&__n.big++;return o.call(this,x);};}})()`;

// ── 1.12 끝에서 끝까지 (손님 A 의 진짜 무기 엔진 G.arms) — 페이지 안 도우미: me 내 몸 (스토리 1 · 4 · 5) · aim 그 점을 봄 · px 방장 적의 모습 · chest 가슴 (G.arms.pts — 광선이 맞히는 관절) ·
//    spot L m 앞 빈자리 (무릎 · 가슴 · 눈 높이 막힘 없음 · 바닥 높이 비슷) · hookAim 갈고리가 3.5 ~ 12 m 앞에 걸리고 가는 길이 트인 방향
const E2H = () => {
  const { sin, cos, atan2, hypot, PI } = Math;
  window.__e2 = {
    me() { return G.fps && G.fps.on ? G.fps.pl : G.coop.sn === 4 ? G.story4.me : G.story5.me; },
    aim(q) { const a = G.arms.A, e = a.eye(), m = this.me(), d = [q[0] - e[0], q[1] - e[1], q[2] - e[2]]; m.yaw = atan2(d[0], d[2]); m.pit = atan2(d[1], hypot(d[0], d[2])); return +hypot(d[0], d[1], d[2]).toFixed(2); },
    px(n) {
      if (G.fps && G.fps.on) { const e = G.fps.E().find(x => x.nid === n); return e ? e.P : null; }
      if (G.coop.sn === 4) { const e = G.story4.E.find(x => x.nid === n && x.px); return e ? e.P : null; }
      const e = G.story5.net.PXM.get(n); return e ? e.P : null;
    },
    chest(n) { const P = this.px(n), q = P ? G.arms.pts(P) : []; return q.length ? q[0].slice(0, 3) : null; },
    dirs(pf) { const L = (pf || []).slice(); for (let i = 0; i < 32; i++) L.push(i / 32 * PI * 2); return L; },
    clear(g, L) { const a = G.arms.A, m = this.me(), d = [sin(g), 0, cos(g)]; let t = L + 1; for (const h of [.4, 1.2, 1.55]) t = Math.min(t, a.solid([m.p[0], m.p[1] + h, m.p[2]], d, L + 1)); return t; },
    spot(L, pf) {
      const a = G.arms.A, m = this.me();
      for (const g of this.dirs(pf)) { if (this.clear(g, L + .6) < L + .6) continue; const x = m.p[0] + sin(g) * L, z = m.p[2] + cos(g) * L, y = a.ground(x, z, m.p[1]); if (!Number.isFinite(y) || Math.abs(y - m.p[1]) > .3) continue; return [x, y, z, g]; }
      return null;
    },
    hookAim(pf) {
      const a = G.arms.A, m = this.me(), e = a.eye();
      for (const p of [-.3, -.22, -.15, -.08, 0]) for (const g of this.dirs(pf)) {
        const f = [sin(g) * cos(p), sin(p), cos(g) * cos(p)], t = a.solid(e, f, 35); if (!(t < 35)) continue;
        const hd = t * cos(p); if (hd < 3.5 || hd > 12 || this.clear(g, hd) < hd - .5) continue;
        m.yaw = g; m.pit = p; return { g: +g.toFixed(3), p, hd: +hd.toFixed(2) };
      }
      return null;
    },
  };
};
const FXS = () => { window.__fk = []; window.__fx1 = window.__fx1 || G.arms.fx; const o = window.__fx1; G.arms.fx = function (m) { const r = o.apply(this, arguments); __fk.push(m.k + (m.u ? ':' + m.u : '') + '=' + r); return r; }; };// 받은 보이기만 기록 (원래 fx 그대로 부름)
const FXR = () => { if (window.__fx1) G.arms.fx = window.__fx1; };
const HL = () => (G.fps && G.fps.on ? G.fps.E().filter(x => !x.proxy) : G.coop.sn === 4 ? G.story4.E.filter(x => !x.px) : [...G.story5.E2, ...G.story5.EX].filter(x => !x.hench)).filter(e => !e.P.dead && e.nid && e.P.vis !== false).map(e => e.nid);// 방장: 살아 있는 적 번호
const PLACE = ([n, q]) => { const L = G.fps && G.fps.on ? G.fps.E().filter(x => !x.proxy) : G.coop.sn === 4 ? G.story4.E.filter(x => !x.px) : [...G.story5.E2, ...G.story5.EX], e = L.find(x => x.nid === n && !x.P.dead); if (!e) return 0; e.P.M = null; e.P.p = [q[0], q[1], q[2]]; e.P.yaw = q[3] + Math.PI; return 1; };// 방장: 그 적을 그 자리로 (A 쪽을 봄)
const HST = n => { const L = G.fps && G.fps.on ? G.fps.E().filter(x => !x.proxy) : G.coop.sn === 4 ? G.story4.E.filter(x => !x.px) : [...G.story5.E2, ...G.story5.EX], e = L.find(x => x.nid === n), Q = e && e.P._q, PL = G.people.list; return e ? { hp: +(+e.hp || 0).toFixed(1), dead: !!e.P.dead, cuf: e.P.cuf | 0, kneel: !!Q && PL.includes(Q) && !PL.includes(e.P) && Q.pose } : null; };
const KN = n => { const P = __e2.px(n), Q = P && P._q, L = G.people.list; return P ? [!!P.dead, P.cuf | 0, !!Q && L.includes(Q) && !L.includes(P) && Q.pose] : 'gone'; };// 손님: 그 적의 모습이 무릎 꿇린 쌍둥이
const SLOTS_T = () => {// 칸 규칙: 진짜 바닥 줍기 (drops.add → grab) · 1번 칸이 비면 숨김 (HUD 글자 · slots · 1 을 눌러도 안 됨) · 3번이 비면 주먹 · 되돌림
  const a = G.arms, s0 = a.snap(), m = __e2.me(), L = () => a.inv.slot.map(x => x || '').join(), tx = () => a.hud().replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  const r = { k: L() }, p = m.p.slice();
  a.drops.grab(a.drops.add('k2', p, 0, 30, 30)); r.r2 = L();
  a.drops.grab(a.drops.add('rpg7', p, 0, 1, 2)); r.rp = L(); r.fl = a.drops.list.filter(x => x.pl).map(x => x.id).join(); r.h0 = tx();
  r.rs = a.restore({ v: 2, k: a.kitN, slot: [null, 'k7', null, null], cur: 1, mag: { k7: 30 }, pool: { 9: 60 }, ut: a.ut, uc: 'nade' });
  r.h1 = tx(); r.k1 = a.dbg.sel(0); r.k3 = a.dbg.sel(2); r.cur = a.cur; r.h3 = tx(); r.sl = a.slots().map(q => (q.hide ? '~' : '') + q.t).join('|');
  for (const x of a.drops.list.filter(x => x.pl)) a.drops.remove(x);
  r.back = a.restore(s0) && L(); return r;
};

(async () => {
  const t0 = Date.now();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const app = express(), hs = http.createServer(app); app.use('/', ExpressPeerServer(hs, { path: '/' }));
  await new Promise(r => hs.listen(0, '127.0.0.1', r)); const SP = hs.address().port;
  const PORT = await require('./srv.js')();
  const b = await chromium.launch({ args: FLAGS });
  const pages = [];
  const open = async (q = '', seed = 1, sig = true, x = {}) => {// x: {old: 옛 2.12.3 mod_net 으로 (OLDNET) · init: 페이지 앞에 넣을 글}
    const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.logs = [];
    p.on('console', m => m.type() === 'error' && p.logs.push(m.text())); p.on('pageerror', e => p.logs.push('PE ' + e.message));
    if (x.old) await p.route('**/source/mod_net.js', r => r.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: OLDNET('mod_net.js') }));
    await p.addInitScript(SPY(seed)); x.init && await p.addInitScript(x.init);
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&desktop&q=LOW&mods=all${/lang=/.test(q) ? '' : '&lang=ko'}${sig ? `&netsig=ws://127.0.0.1:${SP}/peerjs&netice=none` : ''}${q}${RLY && sig && !/netp2p=/.test(q) ? '&netp2p=0' : ''}${pages.length ? '&noassets=1' : ''}`); // 엔진 3: 구간의 첫 페이지만 Blender 모델 · 나머지는 ?noassets=1
    await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    await p.evaluate('window.__st=()=>' + STEP);
    process.env.SKW_DBG && await p.evaluate(() => { const bad = v => typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).some(bad) : false;
      for (const k in G.sfx) { const f = G.sfx[k]; if (typeof f === 'function') G.sfx[k] = (...a) => { if (a.some(bad)) (G.errors || (G.errors = [])).push('DBG sfx.' + k + ' ' + JSON.stringify(a).slice(0, 200) + ' ' + new Error().stack.split('\n').slice(2, 7).join(' <- ')); return f(...a); }; } });
    pages.push(p); return p;
  };
  const ev = (p, f, a) => p.evaluate(f, a);
  const ffSet = async (L, f) => { if (!RLY) return ''; await sleep(500); let k = 0; for (; k < 60; k++) { const t = await Promise.all(L.map(p => ev(p, f))); if (t.every(x => Math.abs(x - t[0]) < 2.5)) break; for (const p of L.slice(1)) await step(p, 1); } return ` · NET_RELAY 손님 따라잡기 ${k}프레임`; };// NET_RELAY=1: 빨리 감기 뒤 (시험은 실제 시간보다 몇 배 빨리 돌림 · 우회 사진은 15묶음/초) 방장은 멈춘 채 손님 시계가 따라올 때까지
  const rlChk = async (L, tag) => { if (!RLY) return; const r = await Promise.all(L.map(async p => [/netp2p=0/.test(p.url()), await ev(p, () => G.net.state !== 'room' ? '-' : G.net.role === 'host' ? 'H' + G.net.peers().filter(q => q.st !== 'conn').map(q => q.rl ? 'r' : 'p').join('') : G.net.mode)])); const g = r.filter(x => x[0] && x[1] !== '-' && x[1][0] !== 'H'), h = r.filter(x => x[0] && x[1][0] === 'H'); if (g.length || h.some(x => x[1].length > 1)) say(g.every(x => x[1] === 'relay') && h.every(x => !/p/.test(x[1])), `${tag} NET_RELAY: 손님은 정말 우회 (G.net.mode · 방장 peers rl) ` + JSON.stringify(r.map(x => x[1]))); };// ?netp2p 를 무시하는 코드면 여기서 걸림
  const netIn = async p => { if (!RLY) return; const e = Date.now() + 30000; while (Date.now() < e && !(await ev(p, () => G.net.state === 'room'))) await sleep(100); };// NET_RELAY=1: 늦게 온 손님이 우회로 방에 들 때까지 (직접 연결 7초를 기다림) 게임 시간을 멈춰 둠 — 방장 장면이 그 사이에 지나가지 않게
  const step = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) __st(); }, n);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const errs = async p => [...p.logs, ...(await ev(p, () => (G.errors || []).map(String)))].filter(s => !/favicon|WebGPU|GPU|Autoplay|AudioContext/i.test(s));
  /* 1.12 끝에서 끝까지: 손님 A 가 진짜 무기 엔진으로 (G.arms.dbg.use · punch · sel · 바닥 줍기) → 방장이 판정 (방장 적의 피해 · 처치 · 수갑 · 처치 몫) · B 는 보이기만 (G.arms.fx)
     방장 적을 A 곁으로 옮김 (PLACE) → 방장 한 프레임 (사진) → 손님 몇 프레임 (모습이 따라옴) → A 가 그 모습의 가슴을 보고 씀 · o: slots fist punch cuff nade molo hook · pf = 먼저 볼 방향 (스토리 1 통로) */
  const armsE2E = async (H, A, B, tag, o = {}) => {
    const L3 = [H, A, B], pa = await ev(A, () => G.coop.pid), pf = o.pf || [], used = [];
    await Promise.all([A, B].map(p => ev(p, E2H))); await Promise.all(L3.map(p => ev(p, FXS)));
    await ev(A, () => { window.__s0 = G.arms.snap(); window.__bt = G.arms.bot; const m = __e2.me(); window.__m0 = [m.p.slice(), m.yaw, m.pit]; G.arms.kit(G.arms.kitN); G.arms.bot = false; for (const k in G.arms.inp) G.arms.inp[k] = 0; });// 그 스토리 시작 장비로 (앞 시험의 봇이 주운 총 · 쓴 유틸리티 · 남은 봇 입력 없이) — 끝나면 장비 · 자리 (갈고리로 옮겨진) 되돌림
    const kc = () => ev(H, p => G.coop.kc[p] | 0, pa), fk = p => ev(p, () => __fk.splice(0));
    const rnd = async (k = 2, n = 2) => { for (let i = 0; i < k; i++) { for (const p of L3) await step(p, n); await sleep(40); } };
    const sync = async () => { await step(H, 1); await sleep(40); await step(A, 6); await step(B, 6); await sleep(20); };
    const pick = async () => { for (let k = 0; k < 80; k++) { const h = (await ev(H, HL)).filter(n => !used.includes(n)); const g = await ev(A, h => h.filter(n => !!__e2.chest(n)), h); if (g.length) { used.push(g[0]); return g[0]; } await rnd(1, 3); } return 0; };
    const put = async (n, d, f) => {// 방장 적을 A 앞 그 자리로 → 사진 (50 ms 마다 · 실제 시계) 이 A 모습에 닿을 때까지 (방장은 1프레임씩 · 매번 다시 놓음)
      const q = await ev(A, ([d, f]) => __e2.spot(d, f), [d, f]); if (!q) return null;
      for (let k = 0; k < 25; k++) {
        if (!(await ev(H, PLACE, [n, q]))) return null;
        await sync(); const c = await ev(A, n => __e2.chest(n), n);
        if (c && Math.hypot(c[0] - q[0], c[2] - q[2]) < .6) return q.map(v => +v.toFixed(2));
        await sleep(30);
      }
      return null;
    };
    const dir = d => ev(A, ([d, f]) => { const s = __e2.spot(d, f); return s ? s[3] : null; }, [d, pf]);
    if (o.slots) {
      const r = await ev(A, SLOTS_T);
      say(r.k === 'k2c1,k7,,' && r.r2 === 'k2c1,k7,k2,' && r.rp === 'k2c1,k7,rpg7,' && /k2/.test(r.fl) && /\|1 K2C1\|/.test(r.h0) && /\|2 K7\|/.test(r.h0) && /\|3 RPG-7\|/.test(r.h0) && /\|4 수류탄 ×\d\|/.test(r.h0)
        && r.rs === true && !/\|1 /.test(r.h1) && /\|2 K7\|/.test(r.h1) && /\|3 주먹\|/.test(r.h1) && r.k1 === 0 && r.k3 === 1 && r.cur === 'fist' && /\|주먹\|/.test(r.h3) && /^~—\|K7\|주먹\|수류탄 ×\d$/.test(r.sl) && r.back === r.k,
        tag + ' 1.12 칸 규칙 (손님 · 진짜 바닥 줍기): 소총 둘째 → 3번 · RPG-7 → 3번 (소총은 바닥) · 1번이 비면 HUD · 고르기에서 숨김 · 3번이 비면 주먹 ' + JSON.stringify(r));
    }
    if (o.fist) {
      const c = await ev(A, () => (G.arms.dbg.sel(2), G.arms.cur)); await rnd(4);
      const fa = await Promise.all([H, B].map(p => ev(p, pid => { const P = G.coop.D.AV.get(pid), r = G.coop.D.RP.get(pid); return P ? [P.gun, r && r.gun] : null; }, pa)));
      say(c === 'fist' && fa.every(x => x && x[0] === 0 && x[1] === 'none'), tag + ' 1.12 진짜 주먹 (빈 3번 칸): G.arms.cur fist → 친구 모습 총 없음 ' + JSON.stringify([c, fa]));
    }
    let n1 = 0, h1 = null;
    if (o.punch) {
      n1 = await pick(); const q = n1 && await put(n1, 1.3, pf), h0 = await ev(H, HST, n1);
      const r = await ev(A, n => { const c = __e2.chest(n); if (!c) return null; const d = __e2.aim(c), a = G.arms, D0 = a.D.punch; a.dbg.sel(2); return { d, r: a.dbg.punch(), n: a.D.punch - D0, cur: a.cur }; }, n1);
      await step(A, 1); await sleep(350); h1 = await ev(H, HST, n1); await rnd(2); const bf = await fk(B);// 스토리 5 손님 명중은 프레임마다 묶어 보냄 (h5) → A 한 프레임
      say(!!q && !!r && r.r >= 1 && r.n === 1 && r.cur === 'fist' && !!h0 && !h0.dead && !!h1 && (h1.dead || h0.hp - h1.hp > 15) && bf.includes('pu=1'), tag + ' 1.12 손님 주먹 (진짜 엔진) → 방장 적 피해 · B 는 휘두름 소리만 ' + JSON.stringify({ n1, q, r, h0, h1, bf }));
    }
    if (o.cuff) {
      const n = n1 && h1 && !h1.dead ? n1 : await pick();
      const q = n && await put(n, 1.3, pf), k0 = await kc();
      const r = await ev(A, n => { const c = __e2.chest(n); if (!c) return null; const d = __e2.aim(c), a = G.arms, u0 = a.ut.cuff, c0 = a.D.cuffs; const r = a.dbg.use('cuff'); return { d, r, u: [u0, a.ut.cuff], c: a.D.cuffs - c0 }; }, n);
      await sleep(400); const h = await ev(H, HST, n), k1 = await kc(); await rnd(3, 3);
      const g = await Promise.all([A, B].map(p => ev(p, KN, n)));
      say(!!q && !!r && r.r === 'cuff' && r.u[1] === r.u[0] - 1 && r.c === 1 && !!h && h.dead && h.cuf === 1 && h.kneel === 'kneel' && k1 === k0 + 1 && g.every(x => x !== 'gone' && x[0] && x[1] === 1 && x[2] === 'kneel'),
        tag + ' 1.12 손님 수갑 (진짜 엔진 · 2.2 m 광선) → 방장 판정 · 처치 · A 몫 · 모두 무릎 ' + JSON.stringify({ n, q, r, h, k: [k0, k1], g }));
    }
    if (o.nade) {
      const n = await pick(), g = await dir(2.5);
      const t = await ev(A, g => { const m = __e2.me(), a = G.arms; m.yaw = g; m.pit = -1.5; const u0 = a.ut.nade; return { r: a.dbg.use('nade'), u: [u0, a.ut.nade] }; }, g);
      for (let i = 0; i < 26; i++) { await step(A, 1); if (await ev(A, () => { const q = G.arms.dbg.ustate().pj.find(x => x.own); return !q || q.rest; })) break; }
      const gp = await ev(A, () => { const q = G.arms.dbg.ustate().pj.find(x => x.own); return q ? q.p : null; });
      const q = n && await put(n, 1.1, [g + Math.PI]), k0 = await kc(), h0 = await ev(H, HST, n);
      let bx = 0; for (let i = 0; i < 40 && !bx; i++) { await step(A, 1); bx = await ev(A, () => !G.arms.dbg.ustate().pj.some(x => x.own) && G.arms.D.blasts); }
      await sleep(400); const h = await ev(H, HST, n), k1 = await kc(); await rnd(2); const bf = await fk(B), hf = await fk(H);
      say(t.r === 'throw' && t.u[1] === t.u[0] - 1 && !!gp && !!q && bx > 0 && !!h0 && !h0.dead && !!h && h.dead && k1 === k0 + 1 && bf.includes('t:nade=1') && bf.includes('x=1') && hf.includes('x=1'),
        tag + ' 1.12 손님 수류탄 (진짜 엔진 · 2.5초 신관) → 방장 적 처치 · A 몫 · B · 방장은 날아감 · 폭발 모습만 ' + JSON.stringify({ n, g, t, gp, q, h0, h, k: [k0, k1], bf, hf }));
    }
    if (o.molo) {
      const n = await pick(), g = await dir(2.5), q = n && await put(n, 1.5, [g + Math.PI]), h0 = await ev(H, HST, n);
      const t = await ev(A, g => { const m = __e2.me(), a = G.arms; m.yaw = g; m.pit = -1.5; const u0 = a.ut.molo, k0 = a.D.ticks; return { r: a.dbg.use('molo'), u: [u0, a.ut.molo], k0 }; }, g);
      await step(A, 3); const fr = await ev(A, () => G.arms.dbg.ustate().fires.filter(f => f.own).length);
      for (let i = 0; i < 12 && (await ev(A, k0 => G.arms.D.ticks - k0, t.k0)) < 3; i++) await step(A, 4);
      await step(A, 2); await sleep(400); const h = await ev(H, HST, n), tk = await ev(A, k0 => G.arms.D.ticks - k0, t.k0);// 불 0.5초마다 → 3번 넘게 탈 때까지 · 마지막 명중을 보냄 (h5 묶음)
      await ev(A, () => G.arms.util.off()); await rnd(2);
      const bf = await fk(B), bfi = await ev(B, () => G.arms.dbg.ustate().fires.filter(f => !f.own).length), dm = h0 && h ? +(h0.hp - h.hp).toFixed(1) : -1;
      say(t.r === 'throw' && t.u[1] === t.u[0] - 1 && fr === 1 && tk >= 3 && !!q && !!h0 && !h0.dead && !!h && (h.dead ? h0.hp <= 12 * tk + .5 : dm >= 24 && Math.abs(dm / 12 - Math.round(dm / 12)) < .03) && bf.includes('t:molo=1') && bf.includes('f=1') && bfi >= 1,
        tag + ' 1.12 손님 화염병 (진짜 엔진 · 0.5초마다 12) → 방장 적이 여러 번 탐 · B 는 불 모습 ' + JSON.stringify({ n, g, t, fr, tk, q, h0, h, dm, bf, bfi }));
    }
    if (o.hook) {
      const ha = await ev(A, f => __e2.hookAim(f), pf);
      const r = ha && await ev(A, () => { const m = __e2.me(), a = G.arms; window.__p0 = m.p.slice(); window.__D0 = [a.D.hooks, a.D.pulls]; return { r: a.dbg.use('hook'), on: a.pulling }; });
      for (let i = 0; i < 50 && (await ev(A, () => G.arms.pulling)); i++) await step(A, 1);
      const h = await ev(A, () => { const m = __e2.me(), a = G.arms; return { mv: +Math.hypot(m.p[0] - __p0[0], m.p[2] - __p0[2]).toFixed(2), d: [a.D.hooks - __D0[0], a.D.pulls - __D0[1]], ut: a.ut.hook, on: a.pulling, p: m.p.map(v => +v.toFixed(2)) }; });
      await rnd(4, 2); const hp = await ev(H, pid => { const r = G.coop.D.RP.get(pid); return r ? r.p.map(v => +v.toFixed(2)) : null; }, pa), bf = await fk(B);
      say(!!ha && !!r && r.r === 'hook' && r.on && h.d[0] === 1 && h.d[1] === 1 && !h.on && h.ut === 1 && h.mv >= Math.min(2.2, ha.hd - 1.3) && !!hp && Math.hypot(hp[0] - h.p[0], hp[2] - h.p[2]) < .6 && bf.includes('h=1') && bf.includes('h0=1'),
        tag + ' 1.12 손님 갈고리 (진짜 엔진 · A.pull) → A 가 끌려감 · 방장이 새 자리를 봄 · B 는 줄 모습 ' + JSON.stringify({ ha, r, h, hp, bf }));
    }
    await ev(A, () => { G.arms.util.off(); G.arms.restore(__s0); G.arms.bot = __bt; const m = __e2.me(); m.p = __m0[0]; m.yaw = __m0[1]; m.pit = __m0[2]; }); await Promise.all(L3.map(p => ev(p, FXR))); await rnd(3, 2);
  };

  // ── solo: 연결 없음 ──
  if (want('solo')) {
    const p = await open('&bot', 7, false);
    await ev(p, () => { G.story.play(1); });
    await step(p, 40); await ev(p, () => G.story.go('fight')); await step(p, 600);
    const r = await ev(p, () => ({ ws: __n.ws, pc: __n.pc, st: G.net.state, nl: getComputedStyle(document.getElementById('nl')).display, on: G.coop.on, fon: G.fps.on, k: G.fps.S.kills, ss: Object.keys(sessionStorage) }));
    say(r.ws === 0 && r.pc === 0 && r.st === 'off' && r.nl === 'none' && r.on === false && r.fon && !r.ss.includes('skw-net'), 'solo: 연결 없음 ' + JSON.stringify(r));
    const e = await errs(p); say(!e.length, 'solo: 오류 없음 ' + e.slice(0, 3).join(' | '));
    await p.context().close(); pages.length = 0;
  }

  if (want('p3')) {
    const H = await open('', 11), A = await open('', 22), B = await open('&lang=en', 33);
    const P3 = [H, A, B];
    const ls0 = await Promise.all(P3.map(p => ev(p, () => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])))));
    const round = async (n = 4) => { for (const p of P3) await step(p, n); await sleep(4); };
    const until = async (f, ms, n = 4) => { const e = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > e) return null; await round(n); } };
    const all = f => Promise.all(P3.map(p => ev(p, f)));

    // 방 만들기
    await H.click('#ov .mt'); await H.click('#nl [data-a=create]');
    const code = await until(() => ev(H, () => G.net.state === 'room' && G.lobby.scr === 'room' && G.net.code), 8000);
    const hn = await ev(H, () => ({ ws: __n.ws, pc: __n.pc, cd: document.querySelector('#nl .cd').textContent }));
    say(/^[2-9A-HJKMNP-Z]{6}$/.test(code || '') && hn.cd === code && hn.ws === 1 && hn.pc === 0, '방 만들기: 코드 ' + code + ' ' + JSON.stringify(hn));
    // 참가 (G1 한국어 · G2 영어)
    for (const p of [A, B]) { await p.click('#ov .mt'); await p.click('#nl [data-a=join]'); await p.fill('#nl input', code.toLowerCase()); await p.click('#nl [data-a=go]'); }
    const ro = await until(async () => { const r = await all(() => (G.net.room.roster || []).map(x => x.cs + ':' + x.st).join(',')); return r.every(x => x === '알파:ok,브라보:ok,찰리:ok') && r; }, 15000);
    say(!!ro, '참가: 참가자 ' + JSON.stringify(ro || await all(() => G.net.room.roster)));
    await rlChk(P3, 'p3 참가');
    const pcs = await all(() => __n.pc); say(pcs[0] === 2 && pcs[1] === 1 && pcs[2] === 1, '참가: 연결 수 ' + pcs);
    await until(() => ev(A, () => G.lobby.scr === 'room' && document.querySelectorAll('#nl li').length === 3), 5000);
    const lt = await ev(A, () => document.getElementById('nl').innerText);
    say(/방장이 시작하기를 기다리는 중/.test(lt) && /알파/.test(lt) && /브라보/.test(lt) && /나/.test(lt), '손님 방 화면: ' + lt.replace(/\n+/g, ' / ').slice(0, 160));
    // 버전이 다른 손님
    const V = await open('&netver=9.9.9', 44);
    await V.click('#ov .mt'); await V.click('#nl [data-a=join]'); await V.fill('#nl input', code); await V.click('#nl [data-a=go]');
    let vt = ''; for (let i = 0; i < 40 && !/버전이 달라/.test(vt); i++) { await sleep(250); vt = await ev(V, () => document.getElementById('nl').innerText); }
    say(/버전이 달라 참가할 수 없습니다/.test(vt) && /9\.9\.9/.test(vt) && (await ev(H, () => __n.pc)) === 2, '버전 다름: ' + vt.replace(/\n+/g, ' / ').slice(0, 200));
    await V.context().close(); pages.splice(pages.indexOf(V), 1);
    // 시작: 보통
    await H.click('#nl [data-a=lv][data-v=normal]'); await round(2);
    const sd = await ev(H, () => document.querySelector('#nl [data-a=start]').disabled); say(sd === false, '시작 버튼: 3명이면 누를 수 있음');
    await H.click('#nl [data-a=start]');
    const st = await until(async () => { const r = await all(() => ({ on: G.story.S.on, lv: G.diff.lv, pin: G.diff.pinned, ql: G.coop.QL, sc: G.coop.scope, nl: G.lobby.scr })); return r.every(x => x.on && x.sc === 1 && x.nl === '') && r; }, 10000);
    say(!!st && st.every(x => x.lv === 'normal' && x.pin && x.ql === st[0].ql), '시작: 모두 스토리 1 · 보통 고정 · 같은 등급 ' + JSON.stringify(st));
    // 대사 줄: 손님은 방장보다 앞서지 않음 · 방장이 멈추면 따라잡음
    let gate = 1, mx = 0;
    for (let r = 0; r < 50; r++) { await round(4); const i = await all(() => G.story.S.i); mx = Math.max(mx, i[0]); if (i[1] > i[0] || i[2] > i[0]) gate = 0; }
    const iEnd = await all(() => G.story.S.i);
    say(gate && mx > 0, '대사 줄 막기: 손님 ≤ 방장 (방장 줄 ' + mx + ') ' + iEnd);
    const sk = await all(() => { const e = document.getElementById('sk'); return e ? e.style.display : 'x'; });
    say(sk[1] === 'none' && sk[2] === 'none', '건너뛰기 버튼: 손님은 숨김 ' + JSON.stringify(sk));
    for (let r = 0; r < 120; r++) await round(4);
    const said = await all(() => (G.voice && G.voice.D && G.voice.D.said ? G.voice.D.said.map(x => Array.isArray(x) ? x[0] : x.k || x) : []));
    const pre = (a, h) => a.every((x, i) => JSON.stringify(x) === JSON.stringify(h[i]));
    say(said[0].length >= 2 && said[1].length >= 1 && pre(said[1], said[0]) && pre(said[2], said[0]), '음성: 손님도 같은 줄 같은 순서 ' + JSON.stringify(said.map(x => x.length)) + ' · 대사 줄 ' + (await all(() => G.story.S.i)));
    // 전투로 (시험 훅: 방장이 장면을 넘김 → 손님도)
    await ev(H, () => G.coop.test.jump('fight'));
    const fon = await until(async () => { const r = await all(() => G.fps.on && G.coop.D.K.H !== undefined); return r.every(Boolean); }, 10000);
    say(!!fon, '전투: 모두 전투 시작');
    await until(async () => { const r = await all(() => G.fps.E().filter(e => !e.P.dead).length); return r[0] >= 3 && r[1] === r[0] && r[2] === r[0]; }, 15000);
    const ids = await all(() => G.fps.E().filter(e => !e.P.dead).map(e => e.nid).sort((a, b) => a - b).join());
    say(ids[0] && ids[1] === ids[0] && ids[2] === ids[0], '전투: 살아 있는 적 번호가 같음 ' + JSON.stringify(ids));
    const spn = await all(() => G.fps.pl.p.map(v => Math.round(v * 100) / 100));
    say(JSON.stringify(spn[0]) !== JSON.stringify(spn[1]) && JSON.stringify(spn[1]) !== JSON.stringify(spn[2]), '전투: 시작 자리가 서로 다름 ' + JSON.stringify(spn));
    // 손님 봇이 적을 맞힘 → 방장이 처리
    await ev(A, () => { G.fps.bot = true; G.params.set && G.params.set('god', ''); });
    const kc = await until(async () => { const k = await ev(H, () => G.coop.kc[1] || 0); return k >= 3 && k; }, 120000, 6);
    await ev(A, () => { G.fps.bot = false; }); await sleep(150); await round(2); await sleep(150); await round(1);
    const kk = await all(() => [G.coop.kc[1] || 0, G.fps.S.kills]);
    say(kc >= 3 && kk[1][0] === kk[0][0] && kk[1][1] === kk[0][1], '손님 처치: 방장이 셈 ' + JSON.stringify(kk));
    await ev(A, () => { G.fps.bot = false; G.params.delete && G.params.delete('god'); });
    const dmgSpy = await ev(A, () => { const n = G.fps.net, o = n.damage; window.__dm = 0; n.damage = function () { __dm++; return o.apply(this, arguments); }; return 1; });
    // 방장이 보낸 총탄 피해 (손님 G1 만)
    await round(2);
    const p0 = await all(() => G.fps.S.plate);
    await ev(H, () => G.coop.test.shoot(1, 10)); await sleep(150); await round(1);
    const p1 = await all(() => G.fps.S.plate);
    say(Math.abs((p0[1] - p1[1]) - 12) < .6 && p1[0] === p0[0], '총탄 피해: 손님 방탄판 ' + p0[1].toFixed(1) + ' → ' + p1[1].toFixed(1) + ' (보통 ×1.2) · 방장 그대로');
    // ── 1.12 (스토리 1): PROTO 6 · 4번 칸 허용 · 갈고리 (손님 혼자 움직이고 방장이 봄) · 손님 수갑 'cf' (방장 판정 · 처치로 셈 · 모두 무릎 꿇린 모습) · 폭발 곡선 (명중 한도와 따로) · 보이기만 'u' · 주먹 = 총 없는 친구 모습 ──
    await Promise.all([H, A, B].map(p => ev(p, () => G.params.set && G.params.set('god', ''))));
    const allA = (f, a, L = P3) => Promise.all(L.map(p => ev(p, f, a)));
    const pv = await all(() => [G.net.PROTO, typeof G.cuff, typeof G.coop.cuf]);
    say(pv.every(x => x[0] === 6 && x[1] === 'object' && x[2] === 'function'), '1.12 PROTO 6 · G.cuff · G.coop.cuf ' + JSON.stringify(pv));
    const al = await ev(A, () => { const a = G.arms.dbg.ad(); return [a.story, a.allow().util, typeof a.pull, typeof a.onCuff]; });
    say(al[0] === 1 && al[1] === 1 && al[2] === 'function' && al[3] === 'function', '1.12 스토리 1 어댑터: util 1 · pull · onCuff ' + JSON.stringify(al));
    const pu = await ev(A, () => {// 통로를 따라 뒤로 3 m → 1 (.8 m 앞) · 바깥 남은 엔진 가운데로 → 엔진에 막힘 −1 (뚫고 안 들어감) · 자리 되돌림
      const C = G.cabin, F = G.fps, a = G.arms.dbg.ad(), l = C.l(F.pl.p), p0 = F.pl.p.slice(), q = C.w([0, l[1], l[2] - 3]), L = [];
      let r = 0; for (let i = 0; i < 40 && !r; i++) { r = a.pull(q, .05); L.push(r); }
      const d = Math.hypot(F.pl.p[0] - q[0], F.pl.p[2] - q[2]), mv = Math.hypot(F.pl.p[0] - p0[0], F.pl.p[2] - p0[2]), vy = F.pl.vy;
      const p1 = F.pl.p.slice(), e = C.w([-5.9, -1.6, 3]); F.pl.p[0] = e[0] + 3.2; F.pl.p[2] = e[2]; let k = 0, n = 0; for (; n < 40 && !k; n++) k = a.pull([e[0], p1[1], e[2]], .05);
      const b = [k, n, +Math.hypot(F.pl.p[0] - e[0], F.pl.p[2] - e[2]).toFixed(2)]; F.pl.p[0] = p1[0]; F.pl.p[2] = p1[2];
      return { r, n: L.length, d: +d.toFixed(2), mv: +mv.toFixed(2), vy, b, p: F.pl.p.map(v => +v.toFixed(2)) };
    });
    say(pu.r === 1 && pu.d <= .81 && pu.mv > 1.5 && pu.vy === 0 && pu.b[0] === -1 && pu.b[1] < 20 && pu.b[2] > 1.75, '1.12 갈고리 (스토리 1 손님): 통로 3 m → 도착 · 엔진에 막히면 −1 (뚫고 안 들어감) ' + JSON.stringify(pu));
    for (let i = 0; i < 4; i++) { await round(2); await sleep(60); }
    const hpA = await ev(H, () => { const r = G.coop.D.RP.get(1); return r ? r.p.map(v => +v.toFixed(2)) : null; });
    say(!!hpA && Math.hypot(hpA[0] - pu.p[0], hpA[2] - pu.p[2]) < .5, '1.12 갈고리: 방장이 손님의 새 자리를 봄 ' + JSON.stringify([hpA, pu.p]));
    // 손님 수갑: 방장 적을 A 곁(1.2 m)으로 → A 가 그 적의 모습에 onCuff → 'cf' → 방장 확인 → 처치 (A 몫) · 쌍둥이 무릎 · 총알이 지나감
    const kq0 = await ev(H, () => [G.coop.kc[1] | 0, G.fps.S.kills]);
    const cn = await ev(A, () => { const x = G.fps.E().find(e => e.proxy && !e.P.dead && e.nid); return x ? x.nid : 0; });
    const tpo = await ev(H, n => { const e = G.fps.E().find(x => x.nid === n && !x.P.dead), r = G.coop.D.RP.get(1); if (!e || !r) return 0; e.P.M = null; e.P.p = [r.p[0] + 1.2, r.p[1], r.p[2]]; return 1; }, cn);
    const cr = await ev(A, n => { const x = G.fps.E().find(e => e.nid === n); return x ? G.arms.dbg.ad().onCuff(x.P) : -9; }, cn);
    await sleep(300);
    const ch = await ev(H, n => { const e = G.fps.E().find(x => x.nid === n), P = e && e.P, Q = P && P._q, L = G.people.list; return P ? { dead: P.dead, cuf: P.cuf, tw: !!Q && L.includes(Q) && !L.includes(P), pose: Q && Q.pose, gun: Q && Q.gun, kc: G.coop.kc[1] | 0, k: G.fps.S.kills } : null; }, cn);
    say(!!cn && tpo === 1 && cr === 1 && !!ch && ch.dead && ch.cuf === 1 && ch.tw && ch.pose === 'kneel' && ch.gun === 0 && ch.kc === kq0[0] + 1 && ch.k === kq0[1] + 1, '1.12 손님 수갑 (스토리 1): 방장 판정 · 처치 수 · A 몫 · 무릎 꿇린 쌍둥이 ' + JSON.stringify([cn, tpo, cr, kq0, ch]));
    for (let i = 0; i < 3; i++) { await round(3); await sleep(60); }
    const cg = await allA(n => { const x = G.fps.E().find(e => e.nid === n), P = x && x.P, Q = P && P._q, L = G.people.list; return P ? [P.dead, P.cuf, !!Q && L.includes(Q) && !L.includes(P), Q && Q.pose, G.coop.kc[1] | 0] : null; }, cn);
    say(cg.every(x => x && x[0] && x[1] === 1 && x[2] && x[3] === 'kneel' && x[4] === ch.kc), '1.12 수갑: 모든 화면에서 무릎 꿇린 모습 · 같은 표 ' + JSON.stringify(cg));
    const rh = await ev(H, n => { const P = G.fps.E().find(e => e.nid === n).P, Q = P._q, e = G.people.eye(Q), o = [e[0] + 1.5, e[1] - .3, e[2]], h = G.people.ray(o, [-1, 0, 0], 3); return [!!Q._ok, h ? h.P === Q : false, G.cuff.live(P)]; }, cn);
    say(rh[0] && !rh[1] && !rh[2], '1.12 수갑 찬 적: 총알이 지나감 · 살아 있는 적 아님 ' + JSON.stringify(rh));
    // 폭발 곡선: A 가 명중 알림 70번 (한도 60 을 씀) → 화염병 5번 · RPG · 표 곡선 → 방장 F.net.blast 가 모두 받음 (곡선 그대로)
    await sleep(400);
    await ev(H, () => { const n = G.fps.net, o = n.blast; window.__bl = []; n.blast = function (p, r, f) { __bl.push([+r.toFixed(2), f ? +f(1).toFixed(1) : null]); return o.apply(this, arguments); }; });
    await ev(A, () => {
      for (let i = 0; i < 70; i++) G.net.send(0, { t: 'hit', ep: G.coop.ep, nid: 65000, dm: 1, part: 'body' });
      const a = G.arms.dbg.ad(), p = G.fps.pl.p, q = [p[0], p[1] + 1, p[2] + 2];
      for (let i = 0; i < 5; i++) a.onBlast(q, 3.5, () => 12);
      a.onBlast(q, 7, G.arms.blastF); a.onBlast(q, 5, d => 100 - d * 10);
    });
    await sleep(400);
    const bl = await ev(H, () => __bl);
    say(bl.length === 7 && bl.slice(0, 5).every(x => x[0] === 3.5 && x[1] === 12) && bl[5][0] === 7 && Math.abs(bl[5][1] - 360) < .6 && bl[6][0] === 5 && Math.abs(bl[6][1] - 90) < .6, '1.12 손님 폭발: 화염병 불 5번 모두 (명중 한도와 따로) · RPG · 곡선 그대로 ' + JSON.stringify(bl));
    // 보이기만 'u': A 의 G.arms.onFx → 방장 · B 의 G.arms.fx (A 모습 자리) · 모양이 틀리면 버림 · 방장 것 → 모두
    await all(() => { window.__fx = []; window.__fx0 = G.arms.fx; G.arms.fx = (m, p, k) => __fx.push([m.k, m.u || '', Array.isArray(typeof p === 'function' ? p() : p) && k === 'p' + (m.k === 'x' ? 0 : 1) ? 1 : 0]); });// 1.12: 그 사람 모습 자리 = 함수 (줄이 따라감) · key = 'p' + 보낸 사람
    const of = await ev(A, () => { const f = G.arms.onFx; if (typeof f !== 'function') return 0; f({ k: 't', u: 'nade', p: [1, 2, 3], v: [0, 1, 0] }); f({ k: 'zz', p: [0, 0, 0] }); f({ k: 't', u: 'x'.repeat(40), p: [0, 0, 0] }); f({ k: 'h', a: [0, 0, 0], b: { x: 1 } }); return 1; });
    await sleep(300);
    await ev(H, () => G.arms.onFx && G.arms.onFx({ k: 'x', p: [1, 1, 1] }));
    await sleep(300);
    const fx = await all(() => __fx);
    say(of === 1 && JSON.stringify(fx[0]) === '[["t","nade",1]]' && JSON.stringify(fx[1]) === '[["x","",1]]' && JSON.stringify(fx[2]) === '[["t","nade",1],["x","",1]]', '1.12 보이기만 u: A → 방장 · B · 방장 → 모두 (틀린 모양 버림) ' + JSON.stringify(fx));
    await all(() => { G.arms.fx = __fx0; });
    // 주먹 · 4번 칸 → 친구 모습은 총 없음 ('none') → 총으로 돌아오면 다시 총
    const nf = await ev(A, () => { try { window.__cd = Object.getOwnPropertyDescriptor(G.arms, 'cur'); Object.defineProperty(G.arms, 'cur', { get: () => 'fist', configurable: true, enumerable: true }); return 1; } catch (e) { return 0; } });
    for (let i = 0; i < 4; i++) { await round(2); await sleep(60); }
    const ng = await allA(() => { const P = G.coop.D.AV.get(1), r = G.coop.D.RP.get(1); return P ? [P.gun, r && r.gun] : null; }, undefined, [H, B]);
    await ev(A, () => { Object.defineProperty(G.arms, 'cur', __cd); });
    for (let i = 0; i < 4; i++) { await round(2); await sleep(60); }
    const ng2 = await allA(() => { const P = G.coop.D.AV.get(1); return P ? !!G.people.gid(P.gun) : null; }, undefined, [H, B]);
    say(nf === 1 && ng.every(x => x && x[0] === 0 && x[1] === 'none') && ng2.every(x => x === true), '1.12 주먹 → 친구 모습 총 없음 · 총 → 다시 총 ' + JSON.stringify([ng, ng2]));
    // 1.12 끝에서 끝까지 (스토리 1 · 손님 A 의 진짜 무기 엔진): 칸 규칙 · 주먹 · 수갑 · 수류탄 · 화염병 · 갈고리 — 먼저 통로 방향
    const ais = await ev(A, () => { const C = G.cabin, l = C.l(G.fps.pl.p), a = C.w([0, l[1], l[2] + 1]), b = C.w([0, l[1], l[2]]), g = Math.atan2(a[0] - b[0], a[2] - b[2]); return [g, g + Math.PI]; });
    await armsE2E(H, A, B, 'p3', { slots: 1, fist: 1, punch: 1, cuff: 1, nade: 1, molo: 1, hook: 1, pf: ais });
    await Promise.all([H, A, B].map(p => ev(p, () => G.params.delete && G.params.delete('god'))));
    // 손님 일시정지 → 자리 비움 (방장은 그대로)
    await ev(A, () => G.desktop.pause()); await sleep(300); await round(3); await sleep(200); await round(1);
    const aw = await ev(H, () => [G.paused, !!(G.coop.D.RP.get(1) || {}).away]); const ap = await ev(A, () => G.paused);
    say(!aw[0] && aw[1] === true && ap === false, '손님 일시정지: 방장 안 멈춤 · 자리 비움 · 손님 세상은 그대로 ' + JSON.stringify([aw, ap]));
    await ev(A, () => G.desktop.resume(1)); await sleep(300); await round(3);
    // 방장 일시정지 → 모두 멈춤
    await ev(H, () => G.desktop.pause()); await sleep(200);
    await until(async () => (await Promise.all([A, B].map(p => ev(p, () => document.getElementById('nlh').classList.contains('on'))))).every(Boolean), 5000);
    const hp = await all(() => [G.paused, document.getElementById('nlh').classList.contains('on')]);
    say(hp.every(x => x[0]) && hp[1][1] && hp[2][1], '방장 일시정지: 모두 멈춤 · 손님에게 안내 ' + JSON.stringify(hp));
    const hpT = await ev(B, () => document.getElementById('nlh').innerText);
    await ev(H, () => G.desktop.resume(1)); await sleep(200); await round(4);
    const hr = await all(() => G.paused); say(hr.every(x => !x), '방장 다시: 모두 움직임 ' + hr);
    // 예비 없이 쓰러짐 → 10초 뒤 집결지
    await Promise.all([H, B].map(p => ev(p, () => G.params.set && G.params.set('god', ''))));// 기다리는 동안 다른 사람은 적에게 안 쓰러짐 (시험 대상 = 손님 A 만)
    await ev(A, () => { G.fps.S.spare = 0; G.fps.die(); });
    await round(8);
    const cd = await ev(A, () => document.getElementById('fd').innerText);
    say(/초 뒤 집결지에서 다시/.test(cd), '쓰러짐 카드: ' + cd.replace(/\n+/g, ' / '));
    const rs = await until(() => ev(A, () => !G.fps.pl.dead && G.fps.S.spare === 0 && G.fps.S.plate === 100), 30000);
    const others = await Promise.all([H, B].map(p => ev(p, () => G.fps.pl.dead)));
    say(!!rs && others.every(x => !x), '10초 뒤 집결지에서 다시 (예비 0) · 다른 사람은 그대로');
    await Promise.all([H, B].map(p => ev(p, () => G.params.delete && G.params.delete('god'))));
    if (!rs) console.log('DIAG', JSON.stringify(await ev(A, () => { const K = G.coop.D.K, F = G.fps; return { dead: F.pl.dead, spare: F.S.spare, plate: F.S.plate, wait: K.wait, wt: K.wt, kills: F.S.kills, total: F.S.total, on: F.on, paused: G.paused, sn: K.sn, rp: [...G.coop.D.RP.values()].map(r => [r.pid, r.fps, r.dead, r.away, Math.round(performance.now() - r.ts)]) }; })), JSON.stringify(others));
    // 모두 쓰러짐 → 모두 다시
    const ep0 = await ev(H, () => G.coop.ep);
    for (const p of P3) await ev(p, () => { G.fps.S.spare = 0; G.fps.die(); });
    const wp = await until(async () => { const r = await all(() => [G.coop.ep, G.fps.on && !G.fps.pl.dead]); return r.every(x => x[0] === ((ep0 + 1) & 255) && x[1]) && r; }, 30000);
    say(!!wp, '모두 쓰러짐 → 모두 다시 (ep ' + ep0 + ' → ' + (wp ? wp[0][0] : '?') + ')');
    // 늦게 온 사람: 시작한 방 → 방장 '참가 요청' → 들어오게 하기 → 지금 전투로 바로 (대사 줄 없음)
    const C = await open('', 55);
    await C.click('#ov .mt'); await C.click('#nl [data-a=join]'); await C.fill('#nl input', code); await C.click('#nl [data-a=go]');
    const lb = await until(() => ev(H, () => !![...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기')), 15000);
    const cw = await ev(C, () => document.getElementById('nl').innerText);
    say(lb && /이미 시작한 방입니다/.test(cw), '늦게 참가: 방장에게 참가 요청 · 손님은 기다림 ' + cw.replace(/\n+/g, ' / ').slice(0, 120));
    await ev(H, () => [...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기').click()); await netIn(C);
    let lj = null; for (let i = 0; i < 300 && !lj; i++) { await round(4); await step(C, 4); await sleep(4); lj = await ev(C, () => G.fps.on && G.coop.play && G.story.S.on && { seg: G.fps.seg, said: G.voice && G.voice.D ? G.voice.D.said.length : -1, nl: G.lobby.scr, beat: G.story.S.beat }); }
    for (let i = 0; i < 20; i++) { await round(4); await step(C, 4); await sleep(4); }
    let ci = null; for (let i = 0; i < 40; i++) { ci = await Promise.all([H, C].map(p => ev(p, () => G.fps.E().filter(e => !e.P.dead).map(e => e.nid).sort((a, b) => a - b).join()))); if (ci[0] === ci[1]) break; await round(2); await step(C, 2); await sleep(30); }// 방금 나온 적은 다음 사진에서 같아짐
    const ing = await ev(H, () => [...G.coop.D.K.ing].sort().join());
    say(!!lj && lj.seg === 'fight' && lj.said === 0 && lj.nl === '' && ci[0] === ci[1] && ing === '0,1,2,3', '늦게 참가: 들어오게 하기 → 지금 전투 · 대사/목소리 0 · 같은 적 ' + JSON.stringify([lj, ci, ing]));
    await rlChk([H, C], '늦게 참가');
    const ce = await errs(C); say(!ce.length, '늦게 참가: 오류 없음 ' + ce.slice(0, 3).join(' | '));
    await ev(C, () => G.net.leave('leave')); await sleep(300); await round(2);
    say((await ev(H, () => [...G.coop.D.K.ing].sort().join())) === '0,1,2', '늦게 온 사람이 나감 → 방장 목록에서 빠짐');
    await C.context().close(); pages.splice(pages.indexOf(C), 1);
    // 구간: 방장 segWin (전투 → 꼬리 → 사수 → 승리)
    await round(4);
    await ev(H, () => G.fps.segWin()); const t1 = await until(async () => { const r = await all(() => G.fps.seg + '|' + (document.getElementById('fe') || {}).textContent); return r[0] === 'tail|1차 공격 격퇴' && r[1] === r[0] && r[2] === 'tail|First assault repelled' && r; }, 10000);
    say(!!t1, '구간: 꼬리 · 배너 같음 ' + JSON.stringify(t1));
    const tt = await all(() => G.fps.S.total); say(tt[0] === tt[1] && tt[0] === tt[2] && tt[0] > 20, '꼬리 적 수 (3명 배율) 같음 ' + tt);
    await ev(H, () => G.fps.segWin()); const t2 = await until(async () => { const r = await all(() => G.fps.seg); return r.every(x => x === 'defend') && r; }, 10000);
    say(!!t2, '구간: 사수');
    await ev(H, () => G.fps.segWin());
    const card = await until(async () => { const r = await all(() => { const e = document.getElementById('end'); return e && e.style.display === 'grid' ? e.innerText.replace(/\s+/g, ' ') : ''; }); return r.every(Boolean) && r; }, 30000);
    say(!!card && card[1] === card[0], '끝 카드: 같은 숫자 ' + JSON.stringify(card && card.map(s => s.slice(0, 80))));
    // 장 넘김 → 모두 함께 스토리 2 (1.08) → 스토리 2 끝으로 (시험 훅) → 끝 카드 → 모두 방으로
    await round(10); await ev(H, () => document.getElementById('end').click());
    const s2on = await until(async () => { const r = await all(() => [G.story2.on, G.coop.sn, G.coop.play, G.lobby.scr]); return r.every(x => x[0] && x[1] === 2 && x[2] && x[3] === '') && r; }, 15000);
    say(!!s2on, '장 넘김 → 모두 함께 스토리 2 ' + JSON.stringify(s2on));
    await round(6); await ev(H, () => G.coop.test.jump('end'));
    const c2 = await until(async () => { const r = await all(() => { const e = document.getElementById('end'); return e && e.style.display === 'grid' ? e.innerText.replace(/\s+/g, ' ') : ''; }); return r.every(Boolean) && r; }, 20000);
    say(!!c2 && /스토리 2/.test(c2[0]), '스토리 2 끝 카드: 모두 ' + JSON.stringify(c2 && c2.map(x => x.slice(0, 40))));
    await round(10); await ev(H, () => document.getElementById('end').click());
    const s3on = await until(async () => { const r = await all(() => [!!G.story3.on, G.coop.sn, G.coop.play]); return r.every(x => x[0] && x[1] === 3 && x[2]) && r; }, 15000);
    say(!!s3on, '장 넘김 → 모두 함께 스토리 3 (1.09) ' + JSON.stringify(s3on));
    await round(6); await ev(H, () => G.coop.advance(6));// 마지막 스토리 뒤처럼: 모두 방으로
    const back = await until(async () => { const r = await all(() => [G.lobby.scr, G.coop.play, G.coop.scope]); return r.every(x => x[0] === 'room' && !x[1] && x[2] === 0) && r; }, 15000);
    say(!!back, '장 넘김 → 모두 방 화면 ' + JSON.stringify(back));
    const kt = await ev(H, () => document.getElementById('nl').innerText); say(/사살/.test(kt), '방 화면: 사람별 사살 ' + kt.replace(/\n+/g, ' / ').slice(0, 200));
    // 영어 손님: 로비 · 알림에 한글 없음
    const en = await ev(B, () => [document.getElementById('nl').innerText, document.getElementById('nlt').innerText, [...G.i18n.miss].filter(k => /방|참가|사살|나가기|자리|연결|난이도|프로토콜|알파|브라보|찰리/.test(k))]);
    say(!/[가-힣]/.test(en[0] + en[1]) && !en[2].length, '영어: 한글 없음 ' + JSON.stringify(en).slice(0, 300));
    // 메시지 크기 · 저장소 · 오류
    const nn = await all(() => __n); say(nn.every(x => x.big === 0), '메시지 ≤ 1100 B (최대 ' + nn.map(x => x.dc) + ')');
    const ls1 = await Promise.all(P3.map(p => ev(p, () => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])))));
    say(ls1.every((x, i) => x === ls0[i]), '저장소(localStorage) 그대로');
    say((await ev(A, () => __dm)) === 0, '손님 쪽에서 적 피해 계산 0번');
    // 방장이 나감 → 손님은 메뉴 + 안내
    await ev(H, () => G.net.leave('leave'));
    const cl = await until(async () => { const r = await Promise.all([A, B].map(p => ev(p, () => G.net.state === 'off' && G.lobby.scr === 'menu' && document.getElementById('nl').innerText))); return r.every(Boolean) && r; }, 8000);
    say(!!cl && /방장이 방을 닫았습니다/.test(cl[0]), '방장이 닫음 → 손님 안내 ' + JSON.stringify(cl && cl.map(s => s.replace(/\n+/g, ' / ').slice(0, 80))));
    for (const p of P3) { const e = await errs(p); say(!e.length, '오류 없음 ' + e.slice(0, 4).join(' | ')); }
    console.log('INFO 방장 일시정지 안내 (영어): ' + hpT.replace(/\n+/g, ' / '));
  }
  if (want('s2')) {
    const H = await open('', 61), A = await open('', 62), B = await open('&lang=en', 63);
    const P3 = [H, A, B];
    const round = async (n = 4, L = P3) => { for (const p of L) await step(p, n); await sleep(4); };
    const until = async (f, ms, n = 4, L = P3) => { const e = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > e) return null; await round(n, L); } };
    const all = (f, a, L = P3) => Promise.all(L.map(p => ev(p, f, a)));
    const HOUSE = () => { const k = G.village.K, n = k.houses.length, a = (k.A | 0) % n, b0 = (k.B | 0) % n, B = b0 === a ? (b0 + 1) % n : b0; return { A: a, B, hA: k.houses[a], hB: k.houses[B] }; };
    await H.click('#ov .mt'); await H.click('#nl [data-a=create]');
    const code = await until(() => ev(H, () => G.net.state === 'room' && G.lobby.scr === 'room' && G.net.code), 8000);
    for (const p of [A, B]) { await p.click('#ov .mt'); await p.click('#nl [data-a=join]'); await p.fill('#nl input', code); await p.click('#nl [data-a=go]'); }
    await until(async () => (await all(() => (G.net.room.roster || []).filter(x => x.st === 'ok').length)).every(n => n === 3), 15000);
    // 시작할 이야기: 스토리 2
    await H.click('#nl [data-a=st][data-v="2"]'); await round(2);
    const gs = await until(async () => { const r = await Promise.all([A, B].map(p => ev(p, () => document.getElementById('nl').innerText))); return /시작할 이야기 · 스토리 2/.test(r[0]) && /Start at · Story 2/.test(r[1]) && r; }, 6000);
    say(!!gs, 's2 방: 시작할 이야기 = 스토리 2 (손님 화면 · 영어) ' + JSON.stringify(gs && gs.map(x => x.replace(/\n+/g, ' / ').slice(0, 120))));
    await H.click('#nl [data-a=start]');
    const st = await until(async () => { const r = await all(() => ({ on: G.story2.on, sn: G.coop.sn, sc: G.coop.scope, nl: G.lobby.scr, s1: G.story.S.on })); return r.every(x => x.on && x.sn === 2 && x.sc === 2 && x.nl === '' && !x.s1) && r; }, 10000);
    say(!!st, 's2 시작: 모두 스토리 2 ' + JSON.stringify(st));
    // 대사 줄: 손님 ≤ 방장 · 빨리 감기 (방장 Space) 는 손님도
    let gate = 1, mx = 0;
    await ev(H, () => { G.keys.Space = true; });
    for (let r = 0; r < 60; r++) { await round(4); const i = await all(() => G.story2.S.i); mx = Math.max(mx, i[0]); if (i[1] > i[0] || i[2] > i[0]) gate = 0; }
    await ev(H, () => { G.keys.Space = false; });
    const ff = await ffSet(P3, () => G.story2.S.t);
    const ti = await all(() => [G.story2.S.i, +G.story2.S.t.toFixed(1)]);
    say(gate && mx >= 5 && ti.every(x => Math.abs(x[1] - ti[0][1]) < 3), 's2 대사 줄 막기 · 빨리 감기 맞춤: 손님 ≤ 방장 (줄 · 시계) ' + JSON.stringify(ti) + ff);
    const av = await all(() => [...G.coop.D.AV.values()].map(P => P._k + ':' + (P.vis ? 1 : 0)).join());
    say(av.every(x => x === 'nk:1,nk:1'), 's2 친구 모습: 북한군 · 보임 ' + JSON.stringify(av));
    const sk = await all(() => { const e = document.getElementById('sk'); return e ? e.style.display : 'x'; });
    say(sk[1] === 'none' && sk[2] === 'none', 's2 건너뛰기: 손님은 숨김 ' + JSON.stringify(sk));
    // 모으기로 (시험 훅)
    await ev(H, () => G.coop.test.jump('gather'));
    const gt = await until(async () => { const r = await all(() => G.story2.S.g + '|' + G.story2.S.walk); return r.every(x => x === 'gather|1') && r; }, 15000);
    say(!!gt, 's2 모으기: 모두 gather · 걷기 ' + JSON.stringify(gt));
    await round(8); await sleep(250); await round(12, [A, B]);// 방장은 멈춘 채 (사진만 감) → 손님이 따라잡은 뒤 비교 (걷는 인물의 시간 차 빼기)
    const pp = await all(() => { const W = G.story2.W; return [W.ok, W.ko, W.guards[5], W.crowd[3]].map(P => P.p.map(v => +v.toFixed(2))); });
    const dd = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[2] - b[i][2])));
    say(dd(pp[1], pp[0]) < .6 && dd(pp[2], pp[0]) < .6, 's2 인물 자리 맞춤 (최대 ' + dd(pp[1], pp[0]).toFixed(2) + ' · ' + dd(pp[2], pp[0]).toFixed(2) + ' m)');
    const meP = await all(() => G.story2.me.p.map(v => +v.toFixed(1)));
    say(JSON.stringify(meP[0]) !== JSON.stringify(meP[1]) && JSON.stringify(meP[1]) !== JSON.stringify(meP[2]), 's2 시작 자리: 서로 다름 ' + JSON.stringify(meP));
    // 손님 A 가 우물가 주민(칸 3)을 데려감 → 방장이 판정 · 주민이 A 를 따라 걸음
    await ev(A, () => { const S2 = G.story2, T = S2.X.T.find(t => t.d.slot === 3), P = T.P; S2.me.p = [P.p[0] + 1.2, P.p[1], P.p[2] + .4]; S2.me.yaw = Math.atan2(P.p[0] - S2.me.p[0], P.p[2] - S2.me.p[2]); });
    await round(2); await sleep(200); await round(1);
    const pr = await ev(A, () => { const it = document.getElementById('s2p'); return it.style.display + '|' + it.textContent; });
    await ev(A, () => { G.story2.S.eq = 1; }); await round(1); await sleep(200); await round(2);
    const tk = await ev(H, () => { const T = G.story2.X.T.find(t => t.d.slot === 3); return [T.st, T.own]; });
    const tkA = await until(async () => { const r = await ev(A, () => { const T = G.story2.X.T.find(t => t.d.slot === 3); return [T.st, T.own]; }); return r[0] === 'esc' && r; }, 4000);
    say(/광장으로 데려가기/.test(pr) && tk[0] === 'esc' && tk[1] === 1 && !!tkA && tkA[1] === 1, 's2 손님이 데려감: 안내 ' + pr + ' · 방장 ' + JSON.stringify(tk) + ' · 손님 거울 ' + JSON.stringify(tkA));
    const v0 = await ev(H, () => G.story2.W.crowd[3].p.slice());
    for (let i = 0; i < 6; i++) { await ev(A, () => { const S2 = G.story2, P = S2.W.crowd[3]; S2.me.yaw = Math.atan2(P.p[0] - S2.me.p[0], P.p[2] - S2.me.p[2]); }); await round(4); }
    const v1 = await ev(H, () => [G.story2.W.crowd[3].p.slice(), G.story2.W.crowd[3].pose, G.story2.X.T.find(t => t.d.slot === 3).st]);
    say(Math.hypot(v1[0][0] - v0[0], v1[0][2] - v0[2]) > .5 && v1[2] === 'esc', 's2 주민이 손님을 따라 걸음 ' + JSON.stringify(v1.slice(1)) + ' ' + Math.hypot(v1[0][0] - v0[0], v1[0][2] - v0[2]).toFixed(2) + ' m');
    // 손님 A 자리 비움 → 방장이 놓아줌 (그 자리에서 기다림)
    await ev(A, () => G.desktop.pause()); await sleep(300); await round(2); await sleep(300); await round(2);
    const rl = await until(() => ev(H, () => { const T = G.story2.X.T.find(t => t.d.slot === 3); return T.st === 'home' && T.own === 0 && T.known && [T.st, T.own]; }), 6000, 2);
    say(!!rl, 's2 손님 자리 비움 → 주민을 놓아줌 ' + JSON.stringify(rl));
    await ev(A, () => G.desktop.resume(1)); await sleep(200); await round(2);
    // 늦게 참가 (모으기 중): 들어오게 하기 → 지금 장면 (gather) · 스토리 2
    const C = await open('', 64);
    await C.click('#ov .mt'); await C.click('#nl [data-a=join]'); await C.fill('#nl input', code); await C.click('#nl [data-a=go]');
    const lb = await until(() => ev(H, () => !![...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기')), 15000);
    lb && await ev(H, () => [...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기').click()); await netIn(C);
    const P4 = [H, A, B, C];
    const lj = await until(() => ev(C, () => G.story2.on && G.coop.sn === 2 && G.story2.S.beat === 'gather' && G.story2.S.g === 'gather' && G.lobby.scr === '' && [G.story2.S.beat, G.story2.S.i]), 20000, 4, P4);
    await round(6, P4);
    const cav = await ev(H, () => [...G.coop.D.AV.values()].length);
    say(!!lj && cav === 3, 's2 늦게 참가: 지금 장면 (모으기) ' + JSON.stringify(lj) + ' · 방장이 보는 친구 ' + cav);
    await rlChk(P4, 's2 늦게 참가');
    await ev(C, () => G.net.leave('leave')); await sleep(300); await round(2);
    await C.context().close(); pages.splice(pages.indexOf(C), 1);
    // 손님 B 가 다가가면 망보는 주민(칸 6)이 달아남 → B 가 붙잡음 → 경비병을 기다리는 동안 꽉 붙잡기 (B 의 [E])
    await ev(B, () => { const S2 = G.story2; S2.me.p = [14, 0, 30]; });
    const rn = await until(() => ev(H, () => { const R0 = G.story2.X.run; return R0 && R0.T && R0.T.d.slot === 6 && 'run'; }), 6000, 2);
    const rnB = await until(() => ev(B, () => !!G.story2.X.rn && G.story2.X.rn.P === G.story2.W.crowd[6] && document.getElementById('s2o').textContent), 4000, 2);
    say(!!rn && /Catch the runner|도망자/.test(rnB || ''), 's2 손님 가까이에서 달아남 · 손님 목표 줄 ' + JSON.stringify(rnB));
    await round(16, [H]);
    for (let i = 0; i < 3; i++) { await ev(B, () => { const S2 = G.story2, P = S2.W.crowd[6]; S2.me.p = [P.p[0] + .6, P.p[1], P.p[2]]; }); await round(1, [B]); await sleep(120); }
    await ev(B, () => { const S2 = G.story2, P = S2.W.crowd[6]; S2.me.p = [P.p[0] + .6, P.p[1], P.p[2]]; S2.S.eq = 1; }); await round(1, [B]); await sleep(250);
    const ct = await ev(H, () => { const T = G.story2.X.T.find(t => t.d.slot === 6); return [T.st, T.own, !G.story2.X.run]; });
    say(ct[0] === 'hold' && ct[1] === 2 && ct[2], 's2 손님이 붙잡음 (방장 판정) ' + JSON.stringify(ct));
    const qB = await until(() => ev(B, () => !!G.story2.X.qte && document.getElementById('s2p').textContent), 15000, 4);
    await ev(B, () => { G.story2.S.eq = 1; }); await round(1, [B]); await sleep(250); await round(1);
    const qH = await ev(H, () => [G.story2.X.qte ? 'qte' : 'none', G.story2.X.T.find(t => t.d.slot === 6).st, G.story2.XD.qte]);
    say(!!qB && /Hold on|꽉 붙잡기/.test(qB) && qH[0] === 'none' && qH[1] === 'hold' && qH[2] >= 1, 's2 꽉 붙잡기 (손님 [E]) ' + JSON.stringify([qB, qH]));
    const led = await until(() => ev(H, () => { const T = G.story2.X.T.find(t => t.d.slot === 6); return (T.st === 'led' || T.st === 'done') && T.st; }), 60000, 6);
    say(!!led, 's2 경비병이 데려감 → ' + led);
    // 집으로 (시험 훅): 손님 A 가 집 A 문을 부숨 → 모두 같은 문 · 다음 관문
    await ev(H, () => G.coop.test.jump('house'));
    await until(async () => (await all(() => G.story2.S.g)).every(x => x === 'door'), 20000);
    const hA = await ev(A, HOUSE);
    await ev(A, h => { const S2 = G.story2, d = h.hA.door, y = h.hA.yaw; S2.me.p = [d[0] + Math.sin(y) * .9, d[1], d[2] + Math.cos(y) * .9]; }, hA);
    await round(1, [A]); await sleep(200); await round(1, [A]);
    const dp = await ev(A, () => document.getElementById('s2p').textContent);
    await ev(A, () => { G.story2.S.eq = 1; }); await round(1, [A]); await sleep(250); await round(3);
    const dr = await until(async () => { const r = await all(i => G.village.S.doors[i], hA.A); return r.every(x => x === 1) && r; }, 6000);
    const sg = await until(async () => { const r = await all(() => G.story2.S.g); return r.every(x => x === 'search') && r; }, 20000);
    say(/문 부수기/.test(dp) && !!dr && !!sg, 's2 손님이 문을 부숨 → 모두 같은 문 · 수색 관문 ' + JSON.stringify([dp, dr, sg]));
    // 손님 B 가 집 A 의 한 곳을 수색 → 방장이 셈 (수색한 곳 목록 · 목표 줄 수)
    const sp = hA.hA.spots[0];
    await ev(B, q => { const S2 = G.story2; S2.me.p = q.p.slice(); }, sp); await round(1, [B]); await sleep(150); await round(1, [B]);
    await ev(B, () => { G.story2.S.eq = 1; }); await round(26, [B]); await sleep(250); await round(2);
    const sh = await ev(H, () => [...(G.story2.X.sA || [])]);
    const so = await until(() => ev(A, k => { const t = document.getElementById('s2o').textContent; return G.story2.X.sA && G.story2.X.sA.has(k) && /\(1\/6\)/.test(t) && t; }, sp.k), 4000);// 목표 줄은 받은 다음 프레임에 바뀜
    say(sh.includes(sp.k) && /\(1\/6\)/.test(so || ''), 's2 손님 수색: 방장이 셈 ' + JSON.stringify([sh, so]));
    // 실패 카드 (방장) → 손님도 (다시 하기 없음 · 방장을 기다림) → 방장 다시 하기 → 모두 체크포인트
    await ev(H, () => G.story2.fail('시간이 다 됐다'));
    const fc = await until(async () => { const r = await all(() => { const d = document.getElementById('s2d'); return d.style.display === 'grid' && [d.classList.contains('ng'), d.innerText.replace(/\s+/g, ' ')]; }); return r.every(Boolean) && r; }, 5000, 2);
    say(!!fc && !fc[0][0] && fc[1][0] && fc[2][0] && /방장을 기다리는 중/.test(fc[1][1]) && !/다시 하기/.test(fc[1][1]) && /Waiting for the host/.test(fc[2][1]), 's2 실패 카드: 모두 · 손님은 방장을 기다림 ' + JSON.stringify(fc));
    await ev(H, () => G.story2.retry());
    const rt = await until(async () => { const r = await all(() => [document.getElementById('s2d').style.display, G.story2.S.dead, G.story2.S.beat]); return r.every(x => x[0] === 'none' && !x[1]) && r; }, 8000, 2);
    say(!!rt && rt.every(x => x[2] === rt[0][2]), 's2 다시 하기: 모두 같은 체크포인트 ' + JSON.stringify(rt));
    // 1.08: 손님 A 가 숨어 있던 사람을 끌고 처형장까지 → A 만 고름 (방장 · B 는 '데려온 사람이 고르는 중') → 처형 → 모두 같은 갈래
    await ev(H, () => G.coop.test.jump('drag'));
    const gg = await until(async () => { const r = await all(() => G.story2.S.g); return r.every(x => x === 'grab') && r; }, 20000);
    const apid = await ev(A, () => G.coop.pid);
    await ev(A, () => { const S2 = G.story2, v = S2.W.vic.p; S2.me.p = [v[0] + .9, v[1], v[2]]; }); await round(1, [A]); await sleep(200); await round(1, [A]);
    const gp = await ev(A, () => document.getElementById('s2p').textContent);
    await ev(A, () => { G.story2.S.eq = 1; }); await round(1, [A]); await sleep(250); await round(3);
    const dw = await until(async () => { const h = await ev(H, () => [G.story2.X.dw, G.story2.S.drag]), a = await ev(A, () => [G.story2.X.dw, G.story2.S.drag]); return h[0] === apid && !h[1] && a[0] === apid && a[1] === 1 && [h, a]; }, 6000);
    say(/끌고 가기/.test(gp) && !!gg && !!dw, 's2 손님이 끌고 감: 방장 X.dw = 손님 · 손님만 느리게 끎 ' + JSON.stringify([gp, dw]));
    // 1.08: 끌려가던 사람이 뿌리치고 달아남 → 손님 B 가 쏨 (몸) → 방장: 넘어짐 · 손님 A 가 붙잡아 다시 끎
    await ev(H, () => { const D = G.story2.X.dg; if (D) { D.q1 = 1; D.q2 = 1; } G.story2.t.brk(); });
    const rn0 = await until(async () => { const r = await all(() => [!!(G.story2.X.run || G.story2.X.rn), G.story2.t.shoot()]); return r.every(x => x[0] && x[1]) && r; }, 6000);
    await ev(B, () => G.story2.t.hit(G.story2.W.vic, 'body')); await round(2); await sleep(250); await round(2);
    const dn = await until(async () => { const h = await ev(H, () => { const R = G.story2.X.run; return R && R.dn ? G.story2.W.vic.pose : null; }), b = await ev(B, () => !!(G.story2.X.rn && G.story2.X.rn.ok)); return h && b && [h, b]; }, 6000);
    await ev(A, () => { const S2 = G.story2, v = S2.W.vic.p; S2.me.p = [v[0] + .9, v[1], v[2]]; }); await round(1, [A]); await sleep(200); await round(1, [A]);
    const cp2 = await ev(A, () => document.getElementById('s2p').textContent);
    await ev(A, () => { G.story2.S.eq = 1; }); await round(1, [A]); await sleep(250); await round(3);
    const rc = await until(async () => { const h = await ev(H, () => [G.story2.X.dw, !!G.story2.X.run, G.story2.W.vic.pose]); return h[0] === apid && !h[1] && h[2] === 'drag' && h; }, 6000);
    say(!!rn0 && !!dn && /붙잡기/.test(cp2) && !!rc, 's2 도망자 쏘기: 모두 쏠 수 있음 · 손님이 맞힘 → 넘어짐 → 손님이 붙잡아 다시 끎 ' + JSON.stringify([rn0, dn, cp2, rc]));
    // 1.12: 다시 뿌리침 → 4번 칸은 달아나는 동안만 · 손님 B 의 화염병 (G.arms onBlast) → 방장: 넘어짐 · 손님 A 의 수갑 (onCuff) = [E] 붙잡기와 같은 길 → 다시 끎 · 그 뒤 4번 칸 닫힘
    const u0 = await ev(B, () => { const a = G.arms.dbg.ad(); return a && a.story === 2 ? a.allow().util : 'x'; });
    await ev(H, () => { const D = G.story2.X.dg; if (D) { D.q1 = 1; D.q2 = 1; } G.story2.t.brk(); });
    const rn2 = await until(async () => { const r = await all(() => !!(G.story2.X.run || (G.story2.X.rn && G.story2.X.rn.P))); return r.every(Boolean) && r; }, 6000);
    const u1 = await until(() => ev(B, () => { const a = G.arms.dbg.ad(); return a && a.story === 2 && a.allow().util === 1 && [typeof a.onCuff, typeof a.pull]; }), 4000, 2);
    const bl2 = await ev(B, () => { const a = G.arms.dbg.ad(), P = G.story2.W.vic; return a.onBlast([P.p[0] + 1, P.p[1] + .4, P.p[2]], 3.5, () => 12); });
    await round(2); await sleep(250); await round(2);
    const dn2 = await until(async () => { const h = await ev(H, () => { const R = G.story2.X.run; return R && R.dn ? G.story2.W.vic.pose : null; }), a = await ev(A, () => !!(G.story2.X.rn && G.story2.X.rn.ok)); return h && a && h; }, 6000);
    await ev(A, () => { const S2 = G.story2, v = S2.W.vic.p; S2.me.p = [v[0] + .9, v[1], v[2]]; }); await round(1, [A]); await sleep(200); await round(1, [A]);
    const cf2 = await ev(A, () => G.arms.dbg.ad().onCuff(G.story2.W.vic)); await round(1, [A]); await sleep(250); await round(3);
    const rc2 = await until(async () => { const h = await ev(H, () => [G.story2.X.dw, !!G.story2.X.run, G.story2.W.vic.pose]); return h[0] === apid && !h[1] && h[2] === 'drag' && h; }, 6000);
    const u2 = await until(() => ev(B, () => { const a = G.arms.dbg.ad(); return a && a.allow().util === 0 && 'closed'; }), 4000, 2);
    say(u0 === 0 && !!rn2 && !!u1 && bl2 === 0 && !!dn2 && cf2 === 1 && !!rc2 && !!u2, '1.12 s2 4번 칸: 달아나는 동안만 · 손님 화염병 → 넘어짐 · 손님 수갑 → 다시 끎 ' + JSON.stringify([u0, rn2, u1, bl2, dn2, cf2, rc2, u2]));
    await ev(H, () => { const D = G.story2.X.dg; if (D) { D.q1 = 1; D.brk = 1; D.q2 = 1; } });// 시험: 몸부림 · 뿌리침 없이 (끌기 판정만)
    // A 가 처형장 앞으로 (끌려오는 사람은 방장 화면에서도 A 앞 0.8 m)
    await ev(A, () => { const S2 = G.story2, q = S2.S.path[S2.S.path.length - 1]; S2.me.p = [q[0] + .3, q[1] || 0, q[2]]; }); await round(2, [A]); await sleep(300); await round(4);
    const fol = await ev(H, () => { const V = G.story2.W.vic, o = G.coop.who(G.story2.X.dw); return o ? +Math.hypot(V.p[0] - o.p[0], V.p[2] - o.p[2]).toFixed(2) : -1; });
    await ev(H, () => { G.keys.Space = true; });
    const ch2 = await until(async () => { const r = await all(() => G.story2.S.g === 'choice' && document.getElementById('s2c').style.display); return r.every(Boolean) && r; }, 40000, 6);
    await ev(H, () => { G.keys.Space = false; });
    const nt2 = await Promise.all([H, B].map(p => ev(p, () => document.getElementById('nlt').innerText)));
    await ev(H, () => { G.story2.choose('refuse'); }); await ev(B, () => { G.story2.choose('refuse'); }); await round(2);
    const ign = await all(() => G.story2.S.choice);
    say(fol > 0 && fol < 1.5 && !!ch2 && ch2[0] === 'none' && ch2[1] === 'flex' && ch2[2] === 'none' && /데려온 사람이 고르는 중/.test(nt2[0]) && /The one who brought them is choosing/.test(nt2[1]) && ign.every(x => x === null),
      's2 데려온 손님만 고름 (방장 · 다른 손님은 알림 · 그들의 고름은 무시) ' + JSON.stringify([fol, ch2, nt2, ign]));
    await ev(A, () => document.querySelectorAll('#s2c button')[0].click());
    const cx = await until(async () => { const r = await all(() => [G.story2.S.choice, document.getElementById('s2c').style.display]); return r.every(x => x[0] === 'execute' && x[1] === 'none') && r; }, 8000);
    say(!!cx, 's2 데려온 손님이 처형 → 모두 같은 갈래 ' + JSON.stringify(cx));
    // 선택: 방장만 (손님 버튼 없음 · 알림) → 거절 → 모두 같은 갈래 → 불타는 마을 → 끝 카드
    await ev(H, () => G.coop.test.jump('choice'));
    const ch = await until(async () => { const r = await all(() => G.story2.S.g === 'choice' && document.getElementById('s2c').style.display); return r.every(Boolean) && r; }, 30000);
    const nt = await Promise.all([A, B].map(p => ev(p, () => document.getElementById('nlt').innerText)));
    await ev(A, () => { G.story2.choose('execute'); });
    say(!!ch && ch[0] === 'flex' && ch[1] === 'none' && ch[2] === 'none' && /방장이 고르는 중/.test(nt[0]) && /The host is choosing/.test(nt[1]) && (await ev(A, () => G.story2.S.choice)) === null, 's2 선택: 방장만 · 손님 알림 ' + JSON.stringify([ch, nt]));
    await ev(H, () => G.story2.choose('refuse'));
    const cg = await until(async () => { const r = await all(() => [G.story2.S.choice, G.story2.S.beat]); return r.every(x => x[0] === 'refuse' && (x[1] === 'refuse' || x[1] === 'burn' || x[1] === 'end')) && r; }, 20000);
    say(!!cg, 's2 선택: 모두 같은 갈래 (거절) ' + JSON.stringify(cg));
    await ev(H, () => { G.keys.Space = true; });
    const ec = await until(async () => { const r = await all(() => { const e = document.getElementById('end'); return e && e.style.display === 'grid' ? e.innerText.replace(/\s+/g, ' ') : ''; }); return r.every(Boolean) && r; }, 90000, 6);
    await ev(H, () => { G.keys.Space = false; });
    say(!!ec, 's2 끝 카드: 모두 ' + JSON.stringify(ec && ec.map(x => x.slice(0, 50))));
    await round(10); await ev(H, () => document.getElementById('end').click());
    const back = await until(async () => { const r = await all(() => [G.coop.sn, G.coop.play, G.story2.on, !!(G.story3 && G.story3.on)]); return r.every(x => x[0] === 3 && x[1] && !x[2] && x[3]) && r; }, 15000);
    say(!!back, 's2 장 넘김 → 모두 함께 스토리 3 ' + JSON.stringify(back));
    const nn = await all(() => __n); say(nn.every(x => x.big === 0), 's2 메시지 ≤ 1100 B (최대 ' + nn.map(x => x.dc) + ')');
    const en = await ev(B, () => [document.getElementById('nl').innerText, [...G.i18n.miss].filter(k => /시작할|고르는|기다리는|이야기/.test(k))]);
    say(!/[가-힣]/.test(en[0]) && !en[1].length, 's2 영어: 한글 없음 ' + JSON.stringify(en).slice(0, 200));
    for (const p of P3) { const e = await errs(p); say(!e.length, 's2 오류 없음 ' + e.slice(0, 4).join(' | ')); }
    for (const p of P3) await p.context().close(); pages.length = 0;
  }
  if (want('s3')) {// 스토리 3 (주석궁) 온라인: 대본 줄 막기 · 빨리 감기 · 친구 모습 · 장면 건너뛰기 (방장) · 다시 하기
    const H = await open('', 71), A = await open('', 72), B = await open('&lang=en', 73);
    const P3 = [H, A, B];
    const round = async (n = 4, L = P3) => { for (const p of L) await step(p, n); await sleep(4); };
    const until = async (f, ms, n = 4, L = P3) => { const e = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > e) return null; await round(n, L); } };
    const all = (f, a, L = P3) => Promise.all(L.map(p => ev(p, f, a)));
    await H.click('#ov .mt'); await H.click('#nl [data-a=create]');
    const code = await until(() => ev(H, () => G.net.state === 'room' && G.lobby.scr === 'room' && G.net.code), 8000);
    for (const p of [A, B]) { await p.click('#ov .mt'); await p.click('#nl [data-a=join]'); await p.fill('#nl input', code); await p.click('#nl [data-a=go]'); }
    await until(async () => (await all(() => (G.net.room.roster || []).filter(x => x.st === 'ok').length)).every(n => n === 3), 15000);
    await H.click('#nl [data-a=st][data-v="3"]'); await round(2);
    const gs = await until(async () => { const r = await Promise.all([A, B].map(p => ev(p, () => document.getElementById('nl').innerText))); return /시작할 이야기 · 스토리 3/.test(r[0]) && /Start at · Story 3/.test(r[1]) && r; }, 6000);
    say(!!gs, 's3 방: 시작할 이야기 = 스토리 3 (손님 화면 · 영어) ' + JSON.stringify(gs && gs.map(x => x.replace(/\n+/g, ' / ').slice(0, 120))));
    await H.click('#nl [data-a=start]');
    const st = await until(async () => { const r = await all(() => ({ on: G.story3.on, sn: G.coop.sn, sc: G.coop.scope, nl: G.lobby.scr, s1: G.story.S.on, s2: G.story2.on })); return r.every(x => x.on && x.sn === 3 && x.sc === 3 && x.nl === '' && !x.s1 && !x.s2) && r; }, 10000);
    say(!!st, 's3 시작: 모두 스토리 3 ' + JSON.stringify(st));
    let gate = 1, mx = 0;
    await ev(H, () => { G.keys.Space = true; });
    for (let r = 0; r < 60; r++) { await round(4); const i = await all(() => G.story3.S.i); mx = Math.max(mx, i[0]); if (i[1] > i[0] || i[2] > i[0]) gate = 0; }
    await ev(H, () => { G.keys.Space = false; });
    const ff = await ffSet(P3, () => G.story3.S.t);
    const ti = await all(() => [G.story3.S.i, +G.story3.S.t.toFixed(1)]);
    say(gate && mx >= 5 && ti.every(x => Math.abs(x[1] - ti[0][1]) < 3), 's3 대사 줄 막기 · 빨리 감기 맞춤: 손님 ≤ 방장 (줄 · 시계) ' + JSON.stringify(ti) + ff);
    const av = await all(() => [...G.coop.D.AV.values()].map(P => P._k + ':' + (P.vis ? 1 : 0)).join());
    say(av.every(x => x === 'suit:1,suit:1'), 's3 친구 모습: 보임 ' + JSON.stringify(av));
    const sk = await all(() => { const e = document.getElementById('sk'); return e ? e.style.display : 'x'; });
    say(sk[1] === 'none' && sk[2] === 'none', 's3 건너뛰기: 손님은 숨김 ' + JSON.stringify(sk));
    // 호위 장면으로 (시험 훅 · 방장): 모두 같은 장면 · 손님은 방장이 지난 줄까지만
    await ev(H, () => G.coop.test.jump('escort'));
    const es = await until(async () => { const r = await all(() => G.story3.S.beat); return r.every(x => x === 'escort') && r; }, 15000);
    say(!!es, 's3 장면 넘김 (방장 → 모두): escort ' + JSON.stringify(es));
    await round(20);
    const ig = await all(() => G.story3.S.i); say(ig[1] <= ig[0] && ig[2] <= ig[0], 's3 escort 줄: 손님 ≤ 방장 ' + JSON.stringify(ig));
    // 손님이 움직이면 방장 화면의 친구 모습도 따라감
    const gp = await ev(A, () => { const m = G.story3.me; m.p = [m.p[0] + 3, m.p[1], m.p[2] + 2]; return m.p.slice(); });
    await round(4); await sleep(200); await round(6);
    const gq = await ev(A, () => G.story3.me.p.slice()), hv = await ev(H, () => { const P = [...G.coop.D.AV.values()].find(P => P._av === 1); return P && P.p.slice(); });
    say(!!hv && Math.hypot(hv[0] - gq[0], hv[2] - gq[2]) < 1, 's3 손님 자리 → 방장 화면 친구 모습 ' + JSON.stringify([gp, gq, hv]));
    // 방장 전사 → 모두 실패 카드 · 손님 다시 하기는 무시 · 방장 다시 하기 → 모두 같은 체크포인트 (escort)
    await ev(H, () => G.story3.dif.hurt(999)); await round(2); await sleep(200); await round(2);
    const fc = await until(async () => { const r = await all(() => [G.story3.S.dead, document.getElementById('s3d').style.display]); return r.every(x => x[0] && x[1] === 'grid') && r; }, 6000);
    await ev(A, () => document.querySelector('#s3d button').click()); await round(2);
    const fa = await ev(A, () => [G.story3.S.dead, document.getElementById('s3d').style.display]);
    say(!!fc && fa[0] && fa[1] === 'grid', 's3 실패 카드: 모두 · 손님 다시 하기 무시 ' + JSON.stringify([fc, fa]));
    await ev(H, () => document.querySelector('#s3d button').click());
    const rt = await until(async () => { const r = await all(() => [G.story3.S.dead, document.getElementById('s3d').style.display, G.story3.S.beat]); return r.every(x => !x[0] && x[1] === 'none' && x[2] === 'escort') && r; }, 8000);
    say(!!rt, 's3 다시 하기 (방장): 모두 같은 체크포인트 ' + JSON.stringify(rt));
    // ── 1.10 전투: 방장이 적을 가짐 (손님 = 대리) · 손님 처치 → 방장 · 손님 몫 · 적 총탄 → 그 손님 · 손님 쓰러짐 → 10초 뒤 다시 (방장 게임은 그대로) ──
    const keep = () => ev(H, () => { G.story3.me.hp = 100; G.story3.S.khp = 100; });// 시험 중 방장 · 리충성은 쓰러지지 않게 (모두 실패 카드 방지)
    await ev(H, () => { G.keys.Space = true; });
    const fi = await until(async () => { await keep(); const r = await all(() => [G.story3.S.fight, G.story3.ph, G.story3.S.ko]); return r.every(x => x[0] && x[1] === 'rear' && x[2]) && r; }, 20000);
    await ev(H, () => { G.keys.Space = false; });
    say(!!fi, 's3 전투: 모두 rear 단계 · 고혁명 조작 ' + JSON.stringify(fi));
    const liveL = p => ev(p, () => G.story3.E.filter(e => !e.P.dead).map(e => ({ n: e.nid, px: e.px ? 1 : 0, l: +e.life.toFixed(2), p: e.P.p.map(v => +v.toFixed(2)) })));
    const se = await until(async () => { await keep(); const r = await Promise.all(P3.map(liveL)); return r[0].length >= 2 && r[1].length === r[0].length && r[2].length === r[0].length && r; }, 30000);
    for (let i = 0; i < 8; i++) { await round(4, [A, B]); await sleep(60); }// 방장은 멈춤 (사진은 계속) → 손님 대리가 방장 자리로
    const sh = await liveL(H), sg = await Promise.all([A, B].map(liveL));
    const near = (g) => sh.length >= 2 && g.length === sh.length && sh.every(h => { const x = g.find(y => y.n === h.n); return x && Math.hypot(x.p[0] - h.p[0], x.p[1] - h.p[1], x.p[2] - h.p[2]) < 1; });
    say(!!se && near(sg[0]) && near(sg[1]), 's3 전투: 손님도 같은 적 (수 · 번호 · 자리 1 m 안) ' + JSON.stringify([sh.length, sh.slice(0, 3), sg[0].slice(0, 3)]));
    const ai = await all(() => { const E = G.story3.E; return { n: E.length, own: E.filter(e => !e.px).length, px: E.filter(e => e.px).length, life: Math.max(0, ...E.map(e => e.life)), nid: E.every(e => e.nid > 0) }; });
    say(ai[0].own === ai[0].n && ai[0].nid && ai.slice(1).every(x => x.own === 0 && x.px > 0 && x.life === 0), 's3 전투: 손님은 적 AI · 등장 없음 (모두 대리 · life 0) ' + JSON.stringify(ai));
    const vp = await all(() => { const P = G.story3.W.me; return P && P.vis ? P.p.map(v => +v.toFixed(1)) : null; });
    say(vp.every(v => v && Math.hypot(v[0] - vp[0][0], v[2] - vp[0][2]) < 1), 's3 전투: 리충성 = 방장 것 (같은 자리) ' + JSON.stringify(vp));
    // 손님 A 가 대리 적의 머리를 쏨 (방장은 멈춘 채) → 방장이 처치 · A 몫
    const kc0 = await ev(H, () => [G.coop.kc[1] | 0, G.story3.S.kills]);
    let shot = null;
    for (let k = 0; k < 6 && !shot; k++) {
      const r = await ev(A, () => {
        const s = G.story3, m = s.me, x = s.E.find(e => e.px && !e.P.dead && e.P.vis !== false && e.P._ok); if (!x) return null;
        const h = G.people.eye(x.P);
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)], o = [h[0] + d[0] * 3, h[1], h[2] + d[2] * 3], t = G.palace.ray(h, d, 3.2);
          if (Number.isFinite(t) && t < 3.1) continue;
          m.p = [o[0], h[1] - 1.62, o[2]]; m.j = {}; m.yaw = Math.atan2(h[0] - o[0], h[2] - o[2]); m.pit = 0;
          return { nid: x.nid, f: G.arms.dbg.fire(1) };
        }
        return null;
      });
      await sleep(150); await round(1, [A]); await sleep(150);
      const kc = await ev(H, () => G.coop.kc[1] | 0);
      if (r && kc > kc0[0]) shot = r;
    }
    await sleep(200); await round(2);
    const kk = await all(() => [G.coop.kc[1] | 0, G.story3.S.kills]);
    say(!!shot && kk[0][0] === kc0[0] + 1 && kk[0][1] === kc0[1] + 1 && kk[1][0] === kk[0][0] && kk[2][0] === kk[0][0], 's3 손님 처치: 방장이 피해 · 처치 수 · 손님 몫 (모두 같은 표) ' + JSON.stringify([shot, kc0, kk]));
    const pd = await all(n => { const x = G.story3.E.find(e => e.nid === n); return x ? x.P.dead : 'gone'; }, shot && shot.nid);
    say(pd.every(x => x === true || x === 'gone'), 's3 손님 처치: 모든 화면에서 그 적이 쓰러짐 ' + JSON.stringify(pd));
    // 적 총탄 → 그 손님 (A 를 적 가까이에 둠 · 방장은 살아 있게)
    await ev(A, () => { const n = G.story3.net, o = n.hurt; window.__h3 = 0; n.hurt = d => { __h3++; return o(d); }; });
    const ah = await until(async () => { await keep(); const r = await ev(A, () => [__h3, Math.round(G.story3.me.hp), G.story3.S.dn | 0]); return r[0] > 0 && r; }, 40000);
    say(!!ah && (ah[1] < 100 || ah[2] === 1), 's3 적 총탄 → 손님 (방장이 맞힘 → 그 손님의 hurt) ' + JSON.stringify(ah));
    // 손님 쓰러짐 → 방장 게임 그대로 · 방장 적은 노리지 않음 · 10초 뒤 다시
    await ev(A, () => { for (let i = 0; i < 4 && !G.story3.S.dn; i++) G.story3.net.hurt(60); });
    await round(2); await sleep(150); await round(2);
    const dn = await ev(A, () => { const f = document.getElementById('s3d'), s = f.querySelectorAll('small'); return { dn: G.story3.S.dn, dead: G.story3.S.dead, card: f.style.display, btn: f.querySelector('button').style.display, t: s[1].textContent, hp: G.story3.me.hp }; });
    const hd = await ev(H, () => ({ dead: G.story3.S.dead, card: document.getElementById('s3d').style.display, rd: !!(G.coop.D.RP.get(1) || {}).dead, ps: G.coop.ps3().map(r => r.pid) }));
    say(dn.dn === 1 && !dn.dead && dn.card === 'grid' && dn.btn === 'none' && /초 뒤 집결지에서 다시/.test(dn.t) && !hd.dead && hd.card === 'none' && hd.rd && !hd.ps.includes(1), 's3 손님 쓰러짐: 카드 (남은 초) · 방장 게임 그대로 · 노리지 않음 ' + JSON.stringify([dn, hd]));
    const up = await until(async () => { await keep(); const r = await ev(A, () => ({ dn: G.story3.S.dn, hp: G.story3.me.hp, card: document.getElementById('s3d').style.display, btn: document.getElementById('s3d').querySelector('button').style.display })); return !r.dn && r; }, 30000, 8);
    say(!!up && up.hp === 100 && up.card === 'none' && up.btn === '', 's3 손님 쓰러짐 → 10초 뒤 다시 (체력 100) ' + JSON.stringify(up));
    const ph = await until(async () => { await keep(); const r = await all(() => [G.story3.ph, G.story3.X.wv, Math.round(G.story3.S.khp)]); return r.every(x => x[0] === r[0][0] && x[1] === r[0][1]) && r; }, 8000);
    say(!!ph, 's3 전투: 단계 · 공세 수 같음 (방장 x3) ' + JSON.stringify(ph));
    // ── 1.11 공유: 리충성 따라가기 · 관문 · 경로점 (누구든) · 보이기만 'v3' · 'h3' 거리 확인 · 늦게 참가 · 1.05 단검 모드 ──
    const god = () => Promise.all([A, B].map(p => ev(p, () => { G.story3.S.iv = 1e9; })));// 시험 중 손님은 다치지 않게 (따라갈 사람 · 자리 시험이 쓰러짐으로 흔들리지 않게)
    const setP = (p, q) => ev(p, q => { const m = G.story3.me; m.p = q.slice(); m.j = {}; }, q);
    const off = (R, d, s) => [R[0] + d[0] * s, R[1], R[2] + d[2] * s];
    const j3 = async (b, o, ph) => { await ev(H, a => G.coop.test.jump(a[0], a[1] || undefined), [b, o || null]); return until(async () => { await keep(); await god(); const r = await all(() => [G.story3.S.beat, G.story3.ph]); return r.every(x => x[0] === b && (!ph || x[1] === ph)) && r; }, 15000); };
    const vl = () => ev(H, () => G.story3.net.vl.pid);
    const foe = async () => {// 방장의 살아 있는 적 (③ 의 단검 시험이 리충성 곁으로 옮긴 적을 다 잡아 공세가 끝났으면 rear 체크포인트로 다시 — 다음 시험의 전제)
      const n = () => ev(H, () => G.story3.E.filter(e => !e.P.dead && e.nid && e.x && e.k === 'me').length);
      if (await until(async () => { await keep(); await god(); return (await n()) > 0; }, 4000, 2, [H])) return 1;
      await j3('escort', { cp: { ph: 'rear' } }, 'rear');
      return !!(await until(async () => { await keep(); await god(); return (await n()) > 0; }, 15000, 4));
    };
    // ① 리충성 = 가장 가까운 사람 (방장이 고름 · 3 m 넘게 더 가까운 채 1초가 지나야 바꿈 · 자리 비움 → 다른 사람)
    const j1 = await j3('escort', { cp: { ph: 'rear' } }, 'rear');
    await round(4);
    const geo = await ev(H, () => { const R = G.story3.W.me.p.slice(), c = [R[0], R[1] + 1.1, R[2]], free = (d, m) => { const t = G.palace.ray(c, d, m); return !(Number.isFinite(t) && t < m - .2); };
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, v = [Math.sin(a), 0, Math.cos(a)]; if (free(v, 10) && free([-v[0], 0, -v[2]], 6)) return { R, d: v }; }
      return { R, d: null }; });
    await ev(A, () => G.desktop.pause()); await ev(B, () => G.desktop.pause()); await round(2);
    await setP(H, off(geo.R, geo.d || [1, 0, 0], 2.2));
    const l0 = await until(async () => { await keep(); return (await vl()) === 0; }, 6000, 2, [H]);
    const R1 = await ev(H, () => G.story3.W.me.p.slice());
    await setP(A, off(R1, geo.d || [1, 0, 0], -.4)); await ev(A, () => G.desktop.resume(1)); await round(2, [A]); await sleep(200);
    let hy = 1; for (let i = 0; i < 10; i++) { await keep(); await round(4, [H]); await sleep(10); if ((await vl()) !== 0) hy = 0; }// 1.8 m 더 가까움 (< 3 m) → 2초 동안 그대로
    await setP(H, off(R1, geo.d || [1, 0, 0], 9.5));
    let f0 = -1, n0 = 0;
    for (let i = 0; i < 40 && f0 < 0; i++) { await keep(); const r = await ev(H, () => [G.story3.net.vl.pid, G.story3.W.me.p.slice()]); if (r[0] === 1) { f0 = n0; break; } await setP(A, off(r[1], geo.d || [1, 0, 0], -.4)); await sleep(60); await round(2, [H]); n0 += 2; }
    const R2 = await ev(H, () => G.story3.W.me.p.slice()), Ap = off(R2, geo.d || [1, 0, 0], -5);
    await setP(A, Ap); await sleep(150);
    for (let i = 0; i < 12; i++) { await keep(); await round(4, [H]); await sleep(10); }
    const fl = await ev(H, a => { const s = G.story3, R = s.W.me.p; return { pid: s.net.vl.pid, dA: +Math.hypot(R[0] - a[0], R[2] - a[2]).toFixed(2), dH: +Math.hypot(R[0] - s.me.p[0], R[2] - s.me.p[2]).toFixed(2) }; }, Ap);
    await ev(A, () => G.desktop.pause()); await round(2, [A]); await sleep(150);
    const aw = await until(async () => { await keep(); return (await vl()) === 0; }, 5000, 2, [H]);
    await ev(A, () => G.desktop.resume(1)); await ev(B, () => G.desktop.resume(1)); await round(2);
    say(!!j1 && !!geo.d && !!l0 && hy && f0 >= 16 && f0 <= 40 && fl.pid === 1 && fl.dA < 3.3 && fl.dH > 6 && !!aw, 's3 ① 리충성 = 가장 가까운 사람 (방장이 고름): 1.8 m 차이는 그대로 · 3 m 넘게 1초 → 손님 (' + f0 + ' 프레임) · 그 손님을 따라감 · 자리 비움 → 방장 ' + JSON.stringify({ l0, hy, f0, fl, aw }));
    // ③ 보이기만 'v3': 리충성 투척단검 · 적 총탄 자국 · 저격수 반짝 → 손님 화면 (피해 없음)
    const vc0 = await ev(A, () => Object.assign({}, G.story3.net.vc));
    const v3a = await until(async () => {
      await keep(); await god();
      await ev(H, () => { const s = G.story3, R = s.W.me.p, c = [R[0], R[1] + 1.4, R[2]], e = s.E.find(x => !x.P.dead && x.P.vis !== false && x.x); if (!e) return 0;
        for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)], t = G.palace.ray(c, d, 4.5); if (Number.isFinite(t) && t < 4.4) continue; e.P.p = [R[0] + d[0] * 4, R[1], R[2] + d[2] * 4]; s.S.vkT = 0; return 1; }
        return 0; });
      await round(2, [H]); await sleep(130); await round(2, [H, A]);
      const v = await ev(A, () => G.story3.net.vc); return v.n > vc0.n && v.h > vc0.h && v;
    }, 30000, 2, [H, A]);
    await foe();
    const gl = await until(async () => {
      await keep(); await god();
      await ev(H, () => { const e = G.story3.E.find(x => x.x && !x.P.dead && x.k === 'me' && x.st === 1 && x.ty !== 'sn'); if (e) { e.ty = 'sn'; e.gl = 0; e.t = 1.25; e.fb = 0; } });
      await round(2, [H]); await sleep(130); await round(2, [H, A]);
      const v = await ev(A, () => G.story3.net.vc); return v.g > vc0.g && v;
    }, 30000, 4, [H, A]);
    const mrk = await ev(A, () => G.story3.kn.fl.length);
    say(!!v3a && !!gl, 's3 ③ 보이기만 v3 → 손님: 리충성 단검 · 총탄 자국 · 저격수 반짝 ' + JSON.stringify({ v0: vc0, v3a, gl, fl: mrk }));
    // ⑥ 'h3' 거리 확인: 손님의 마지막 자리에서 150 m 넘는 적은 무시 (시야는 보지 않음)
    await ev(H, () => { const n = G.story3.net, o = n.hit; window.__h3L = []; n.hit = (...a) => { const e = G.story3.E.find(x => x.nid === a[0]), h0 = e ? e.P.hp : null, r = o(...a); __h3L.push({ nid: a[0], k: a[1], dm: a[2], by: a[4], h0, h1: e ? (e.P.dead ? -1 : e.P.hp) : null, r }); return r; }; });
    await foe(); for (let i = 0; i < 4; i++) { await keep(); await round(2); await sleep(40); }// 손님 A 의 그 적 모습까지
    const tg = await ev(H, () => { const e = G.story3.E.find(x => !x.P.dead && x.nid); return e ? e.nid : 0; });
    const Ap0 = await ev(A, () => G.story3.me.p.slice());
    await setP(A, [Ap0[0] + 200, Ap0[1], Ap0[2]]); await sleep(300);
    await ev(A, n => G.coop.h3(n, 'g', 150, 'head'), tg); await sleep(300);
    const fr = await ev(H, n => ({ L: __h3L.length, dead: !!(G.story3.E.find(x => x.nid === n) || { P: { dead: 1 } }).P.dead }), tg);
    await setP(A, Ap0); await sleep(300);
    await ev(A, n => G.coop.h3(n, 'g', 150, 'head'), tg); await sleep(300);
    const nr = await ev(H, () => ({ L: __h3L.length, last: __h3L[__h3L.length - 1] }));
    say(tg > 0 && fr.L === 0 && !fr.dead && nr.L === 1 && nr.last.r === 2 && nr.last.by === 1, 's3 ⑥ h3 거리: 200 m 밖 손님의 명중은 무시 · 곁으로 오면 처리 ' + JSON.stringify({ tg, fr, nr }));
    // ④ 늦게 참가: 방장 실패 카드 중 → 기다림 · 방장 다시 하기 → 바로 그 단계 · 같은 적 · 리충성 곁 (다음 이야기를 기다리지 않음)
    await ev(H, () => G.story3.dif.hurt(999)); await round(2);
    const C = await open('', 75), P4 = [H, A, B, C];
    await C.click('#ov .mt'); await C.click('#nl [data-a=join]'); await C.fill('#nl input', code); await C.click('#nl [data-a=go]');
    const lb = await until(() => ev(H, () => !![...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기')), 15000, 2);
    lb && await ev(H, () => [...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기').click());
    const cw = await until(() => ev(C, () => !G.coop.play && !G.story3.on && /합류/.test(document.getElementById('nl').innerText) && document.getElementById('nl').innerText.replace(/\n+/g, ' / ').slice(0, 100)), 15000, 4, P4);
    const hdd = await ev(H, () => G.story3.S.dead);
    say(!!cw && hdd === 1, 's3 ④ 늦게 참가 (방장 실패 카드 중): 기다림 ' + JSON.stringify([cw, hdd]));
    await ev(H, () => document.querySelector('#s3d button').click());
    const lj = await until(async () => { await keep(); const r = await all(() => [!!(G.story3.on && G.coop.sn === 3 && G.lobby.scr === '' && G.coop.play), G.story3.S.beat, G.story3.ph, G.story3.S.ko, G.story3.S.dead], undefined, P4); return r.every(x => x[0] && x[1] === r[0][1] && x[2] === r[0][2] && x[3] === r[0][3] && !x[4]) && r[0][2] && r; }, 20000, 4, P4);
    const cp0 = await ev(C, () => G.story3.me.p.slice()), vr = await ev(H, () => G.story3.W.me.p.slice());
    let cn = null; for (let i = 0; i < 40; i++) { await keep(); cn = await Promise.all([H, C].map(p => ev(p, () => G.story3.E.filter(e => !e.P.dead).map(e => e.nid).sort((a, b) => a - b).join()))); if (cn[0] && cn[0] === cn[1]) break; await round(2, P4); await sleep(30); }
    const cr = await all(() => G.story3.S.i, undefined, [H, C]), cing = await ev(H, () => [...G.coop.D.K.ing].sort().join());
    const cd = Math.hypot(cp0[0] - vr[0], cp0[2] - vr[2]);
    say(!!lj && cd < 4 && cn[0] && cn[0] === cn[1] && cr[1] <= cr[0] && cing === '0,1,2,3', 's3 ④ 늦게 참가: 방장 다시 하기 → 바로 지금 단계 (' + (lj && lj[0][2]) + ') · 리충성 곁 ' + cd.toFixed(1) + ' m · 같은 적 · 줄 ≤ 방장 ' + JSON.stringify([lj && lj.map(x => x.slice(1)), cn, cr, cing]));
    await rlChk([H, C], 's3 ④ 늦게 참가');
    const ce = await errs(C); say(!ce.length, 's3 ④ 늦게 참가: 오류 없음 ' + ce.slice(0, 3).join(' | '));
    const cnn = await ev(C, () => __n); say(cnn.big === 0, 's3 ④ 늦게 참가: 메시지 ≤ 1100 B (최대 ' + cnn.dc + ')');
    await ev(C, () => G.net.leave('leave')); await sleep(300); await round(2);
    await C.context().close(); pages.splice(pages.indexOf(C), 1);
    // ── 1.12 (스토리 3 · ④ 다시 하기 뒤 새 적이 있을 때 · ② 의 장면 점프 앞 — 처치 하나가 단계를 넘겨도 다음 시험에 영향 없음): 4번 칸 · 바꾸기 켬 · 손님 수갑 'cf' (방장 판정 · 처치 · 모두 무릎) · 손님 폭발 'b3' (명중 한도와 따로 · 곡선 그대로) · 갈고리 (궁 충돌) ──
    const ap3 = await ev(A, () => { const m = G.story3.me; return [m.p.slice(), m.yaw, m.pit]; });// 1.12 수갑 시험이 A 를 적 곁으로 옮김 → 갈고리 시험 뒤 되돌림 (② 호위 경로점 · 관문은 '누가 앞서 있나' 를 봄)
    const a3 = await ev(A, () => { const a = G.arms.dbg.ad(); return a ? [a.story, a.allow().util, a.allow().sw, typeof a.pull, typeof a.onCuff] : null; });
    say(!!a3 && a3[0] === 3 && a3[1] === 1 && a3[2] === 1 && a3[3] === 'function' && a3[4] === 'function', '1.12 s3 어댑터: util 1 · 바꾸기 1 · pull · onCuff ' + JSON.stringify(a3));
    const kq3 = await ev(H, () => [G.coop.kc[1] | 0, G.story3.S.kills]);
    let c3 = null, c3n = 0;
    for (let k = 0; k < 30 && !c3; k++) {
      const n = await ev(A, () => {
        const s = G.story3, m = s.me, x = s.E.find(e => e.px && !e.P.dead && e.P.vis !== false && e.P._ok); if (!x) return 0;
        const h = G.people.eye(x.P);
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)], t = G.palace.ray(h, d, 1.6);
          if (Number.isFinite(t) && t < 1.5) continue;
          m.p = [x.P.p[0] + d[0] * 1.2, x.P.p[1], x.P.p[2] + d[2] * 1.2]; m.j = {}; return x.nid;
        }
        return 0;
      });
      if (!n) { await keep(); await god(); await round(4); await sleep(60); continue; }// 적이 아직 없으면 방장 공세를 기다림
      await round(1, [A]); await sleep(250);
      const ok = await ev(A, n => { const x = G.story3.E.find(e => e.nid === n); return x && !x.P.dead ? G.arms.dbg.ad().onCuff(x.P) : 0; }, n);
      await sleep(350);
      const hc = await ev(H, n => { const e = G.story3.E.find(x => x.nid === n), P = e && e.P, Q = P && P._q, L = G.people.list; return P ? { dead: P.dead, cuf: P.cuf, tw: !!Q && L.includes(Q) && !L.includes(P), pose: Q && Q.pose, kc: G.coop.kc[1] | 0, k: G.story3.S.kills } : null; }, n);
      if (ok && hc && hc.dead) { c3 = hc; c3n = n; }
    }
    say(!!c3 && c3.cuf === 1 && c3.tw && c3.pose === 'kneel' && c3.kc === kq3[0] + 1 && c3.k === kq3[1] + 1, '1.12 s3 손님 수갑: 방장 판정 · 처치 수 · A 몫 · 무릎 꿇린 쌍둥이 ' + JSON.stringify([c3n, kq3, c3]));
    for (let i = 0; i < 3; i++) { await round(3); await sleep(60); }
    const cg3 = await all(n => { const x = G.story3.E.find(e => e.nid === n), P = x && x.P, Q = P && P._q, L = G.people.list; return P ? [P.dead, P.cuf, !!Q && L.includes(Q) && !L.includes(P), Q && Q.pose, G.coop.kc[1] | 0] : 'gone'; }, c3n);
    say(!!c3 && cg3.every(x => x === 'gone' || x[0] && x[1] === 1 && x[2] && x[3] === 'kneel' && x[4] === c3.kc) && cg3.slice(1).every(x => x !== 'gone'), '1.12 s3 수갑: 모든 화면에서 무릎 꿇린 모습 · 같은 표 ' + JSON.stringify(cg3));
    // 폭발 곡선: A 가 명중 알림 70번 → 화염병 5번 · RPG · 표 곡선 (하늘 40 m — 적은 맞지 않음) → 방장 G.story3.net.blast 가 모두 받음
    await sleep(1800);
    await ev(H, () => { const n = G.story3.net, o = n.blast; window.__b3 = []; n.blast = function (p, r, f, by) { __b3.push([+r.toFixed(2), f ? +f(1).toFixed(1) : null, by]); return o.apply(this, arguments); }; });
    const bs3 = await ev(A, () => {
      for (let i = 0; i < 70; i++) G.net.send(0, { t: 'h3', ep: G.coop.ep, nid: 65000, k: 'g', dm: 1, part: 'body' });
      const a = G.arms.dbg.ad(), p = G.story3.me.p, q = [p[0], p[1] + 40, p[2]], r = [];
      for (let i = 0; i < 5; i++) r.push(a.onBlast(q, 3.5, () => 12));
      r.push(a.onBlast(q, 7, G.arms.blastF), a.onBlast(q, 5, d => 100 - d * 10)); return r;
    });
    await sleep(400);
    const b3 = await ev(H, () => __b3);
    say(bs3.every(x => x === 0) && b3.length === 7 && b3.slice(0, 5).every(x => x[0] === 3.5 && x[1] === 12 && x[2] === 1) && b3[5][0] === 7 && Math.abs(b3[5][1] - 360) < .6 && b3[6][0] === 5 && Math.abs(b3[6][1] - 90) < .6, '1.12 s3 손님 폭발 b3: 화염병 5번 모두 (명중 한도와 따로) · RPG · 곡선 그대로 · A 몫 ' + JSON.stringify([bs3, b3]));
    // 갈고리: 궁 충돌로 더듬어 트인 쪽 (3.5 m 가 막힘 없이) → 3 m 당김 = 1 · 막힌 쪽 (충돌이 멈추는 벽) 너머 → −1 · 벽을 지나지 않음
    const pl3 = await ev(A, () => {
      const m = G.story3.me, a = G.arms.dbg.ad(), p0 = m.p.slice(), R = { op: null, wl: null };
      const probe1 = (s0, d) => { const c = a.collide(s0, .3); if (Math.hypot(c[0] - s0[0], c[2] - s0[2]) > .02) return null; let q = c; for (let i = 0; i < 45; i++) { const n = a.collide([q[0] + d[0] * .1, q[1], q[2] + d[2] * .1], .3), f = (n[0] - q[0]) * d[0] + (n[2] - q[2]) * d[2]; if (f < .02) { const x = q[0] - s0[0], z = q[2] - s0[2]; return { b: x * d[0] + z * d[2], s: Math.abs(x * d[2] - z * d[0]) }; } q = n; } return { b: 99, s: 0 }; };
      const probe = d => { const c = probe1(p0, d); if (!c || c.b > 4) return c || { b: 0, s: 9 }; for (const o of [-.7, .7]) { const r = probe1([p0[0] + d[2] * o, p0[1], p0[2] - d[0] * o], d); if (!r || Math.abs(r.b - c.b) > .3 || r.s > .1) return { b: c.b, s: 9 }; } return c; };// 막힌 쪽 = 양옆 .7 m 줄도 같은 거리에서 막힘 (넓은 벽 — 작은 상자 · 기둥은 돌아 나감)
      for (let i = 0; i < 32 && !(R.op && R.wl); i++) {
        const ang = i / 32 * Math.PI * 2, d = [Math.sin(ang), 0, Math.cos(ang)], pr = probe(d);
        if (!R.op && pr.b > 4) { m.p = p0.slice(); const q = [p0[0] + d[0] * 3, p0[1], p0[2] + d[2] * 3]; let k = 0, n = 0; for (; n < 40 && !k; n++) k = a.pull(q, .05); R.op = [k, n, +Math.hypot(m.p[0] - q[0], m.p[2] - q[2]).toFixed(2)]; }
        else if (!R.wl && pr.b > .3 && pr.b < 4.3 && pr.s < .1) { m.p = p0.slice(); const q = [p0[0] + d[0] * (pr.b + 2), p0[1], p0[2] + d[2] * (pr.b + 2)]; let k = 0, n = 0; for (; n < 60 && !k; n++) k = a.pull(q, .05); const x = m.p[0] - p0[0], z = m.p[2] - p0[2]; R.wl = [k, n, +pr.b.toFixed(2), +(x * d[0] + z * d[2]).toFixed(2)]; }
      }
      m.p = p0; return R;
    });
    say(!!pl3.op && pl3.op[0] === 1 && pl3.op[2] <= .81 && !!pl3.wl && pl3.wl[0] === -1 && pl3.wl[3] < pl3.wl[2] + .5, '1.12 s3 갈고리: 트인 쪽 도착 · 벽 너머는 −1 (벽 앞에서 멈춤 — 지났다면 목표 .8 m 앞까지 감) ' + JSON.stringify(pl3));
    await ev(A, o => { const m = G.story3.me; m.p = o[0]; m.yaw = o[1]; m.pit = o[2]; m.j = {}; }, ap3); for (let i = 0; i < 3; i++) { await keep(); await god(); await round(3); await sleep(40); }
    // ② 호위 경로점: 손님이 앞서가면 방장이 그 자리를 셈 · 방장은 그대로 · 아무도 끌려오지 않음 · 손님도 같은 경로점 (x3)
    const j2 = await j3('escort', { cp: { ph: 'esc1' } }, 'esc1');
    await round(4);
    const e0 = await ev(H, () => ({ ki: G.story3.S.ki, kend: G.story3.S.kend, p: G.story3.me.p.slice(), path: G.palace.K.path.map(q => q.slice()) }));
    await setP(B, e0.p); for (let i = 0; i < 4; i++) { await keep(); await god(); await round(4); }
    const ki1 = await ev(H, () => G.story3.S.ki);
    const tq = e0.path[Math.min(ki1 + 2, e0.kend)];
    const dg2 = ki1 + 2 <= e0.kend ? null : await all(() => G.story3.me.p.map(v => +v.toFixed(1)));// 실패 때만: 그때 모두의 자리
    await setP(A, [tq[0], e0.p[1], tq[2]]); await sleep(150);
    const ek = await until(async () => { await keep(); await god(); const r = await all(() => [G.story3.S.ki, G.story3.me.p.slice()]); return r[0][0] >= ki1 + 2 && r[1][0] === r[0][0] && r; }, 10000);
    const ep = ek && ek[0][1], ap = ek && ek[1][1];
    say(!!j2 && ki1 <= e0.ki + 1 && !!ek && Math.hypot(ep[0] - e0.p[0], ep[2] - e0.p[2]) < .3 && Math.hypot(ap[0] - tq[0], ap[2] - tq[2]) < .6, 's3 ② 호위 경로점: 손님이 앞서가면 열림 (방장 그대로 · 손님 안 끌려옴 · 손님도 같은 경로점) ' + JSON.stringify({ ki0: e0.ki, ki1, kend: e0.kend, ek: ek && ek.map(x => x[0]) }) + (dg2 ? ' ' + JSON.stringify({ at: dg2, path: e0.path.map(q => q.map(v => +v.toFixed(1))), j2: !!j2 }) : ''));
    // ② 집무실 문 (고혁명 조작): 모두 멀리 → 관문만 열림 · 리충성은 그대로 → 손님이 문 앞 → 리충성이 들어감 → 관문 지남 (방장은 멀리)
    const j4 = await j3('escort2', { cp: { ph: 'c2' } }, 'c2');
    const o0 = await ev(H, () => { const k = G.palace.K, P = k.path, d = k.office.door, c = k.office.centre; let b = null; for (let i = P.length - 1; i >= 0 && !b; i--) if (Math.hypot(P[i][0] - d[0], P[i][2] - d[2]) > 9) b = P[i].slice(); const l = Math.hypot(c[0] - d[0], c[2] - d[2]) || 1; return { far: b, out: [d[0] - (c[0] - d[0]) / l * 1.5, 0, d[2] - (c[2] - d[2]) / l * 1.5] }; });
    for (const p of [H, A, B]) await setP(p, o0.far);
    for (let i = 0; i < 20; i++) { await keep(); await god(); await round(4); }
    await ev(H, () => G.story3.xwin());
    const og = await until(async () => { await keep(); await god(); return (await ev(H, () => G.story3.S.g)) === 'office'; }, 10000);
    for (let i = 0; i < 6; i++) { await keep(); await round(4); }
    await ev(H, q => { const L = G.story3.W.me; L.p = q.slice(); L.wp = null; }, o0.far);// 리충성도 문에서 9 m 넘게 (따라가는 사람은 방장 · 문 앞 손님이 아님)
    const w0 = await ev(H, () => { const d = G.palace.K.office.door, L = G.story3.W.me.p; return [G.story3.S.win, G.story3.S.g, +Math.hypot(L[0] - d[0], L[2] - d[2]).toFixed(2)]; });
    await setP(A, o0.out); await sleep(150);
    const ww = await until(async () => { await keep(); await god(); const r = await ev(H, () => { const d = G.palace.K.office.door, L = G.story3.W.me.p; return [G.story3.S.win, G.story3.me.p.slice(), +Math.hypot(L[0] - d[0], L[2] - d[2]).toFixed(2)]; }); return r[0] > 0 && r; }, 8000);
    const wg = await until(async () => { await keep(); await god(); const r = await ev(H, () => [G.story3.S.g, G.story3.S.beat, +(G.story3.S.t - G.story3.S.win).toFixed(2)]); return r[0] !== 'office' && r; }, 25000);
    const wd = ww && Math.hypot(ww[1][0] - o0.far[0], ww[1][2] - o0.far[2]);
    say(!!j4 && !!og && w0[0] === 0 && w0[1] === 'office' && w0[2] > 6 && !!ww && wd < .3 && ww[2] < 5.5 && !!wg && wg[2] < 12, 's3 ② 집무실 문 (고혁명 조작): 손님이 문 앞 → 리충성이 그 손님 뒤로 (문 ' + (ww && ww[2]) + ' m) · 걸어 들어감 → 관문 지남 (' + (wg && wg[2]) + '초 · 15초 옮김 전) · 방장은 멀리 그대로 ' + JSON.stringify({ w0, ww: ww && ww[0], wd, wg }));
    // ② 회의실 관문 ('?leave'): 손님 A 가 먼저 나가면 열림 → '!storm' 에서 아직 안의 방장 · 브라보는 문 밖으로 (닫히는 문에 갇히지 않음) · A 는 그대로
    const mc = await ev(H, () => G.palace.K.meet.centre.slice());// 점프 전에 손님을 회의실 안으로: 방장은 손님의 새 자리(50 ms 마다)가 오기 전 지난 자리로 '누가 나갔나' 를 봄 → 복도의 옛 자리면 관문이 바로 열림
    await setP(A, [mc[0] + .6, mc[1], mc[2]]); await setP(B, [mc[0] - .6, mc[1], mc[2]]); await sleep(300);
    const jl = await j3('leave');
    const m0 = await ev(H, () => { const m = G.palace.K.meet, c = m.centre, d = m.doors, l = Math.hypot(d[0] - c[0], d[2] - c[2]) || 1, o = [(d[0] - c[0]) / l, 0, (d[2] - c[2]) / l]; return { o, d: d.slice(), a: [d[0] + o[0] * 2.4, G.story3.me.p[1], d[2] + o[2] * 2.4], i: G.story3.S.i }; });
    const ot = (p, m) => (p[0] - m.d[0]) * m.o[0] + (p[2] - m.d[2]) * m.o[2];
    const lj0 = await all(() => [G.story3.S.beat, G.story3.S.g, G.story3.S.i, G.story3.me.p.map(v => +v.toFixed(1)), G.palace.room(G.story3.me.p)]);
    const li = await until(async () => { await keep(); await god(); const r = await all(() => [G.story3.S.g, G.story3.me.p.slice()]); return r[0][0] === 'leave' && r.every(x => ot(x[1], m0) < .5) && r; }, 10000);
    const lj1 = li ? null : await all(() => [G.story3.S.beat, G.story3.S.g, G.story3.S.i, G.story3.me.p.map(v => +v.toFixed(1)), G.palace.room(G.story3.me.p), G.story3.S.ko, G.story3.S.walk]);// 실패 때만
    await setP(A, m0.a); await sleep(150);
    const ls = await until(async () => { await keep(); await god(); const r = await all(() => [G.story3.S.beat, G.story3.me.p.slice(), G.palace.room(G.story3.me.p)]); return r.every(x => x[0] === 'storm') && r; }, 15000);
    for (let i = 0; i < 6; i++) { await keep(); await round(4); await sleep(30); }
    const la = await all(() => [G.story3.me.p.slice(), G.palace.room(G.story3.me.p), +((G.palace.S.doors || {}).meet || 0).toFixed(2)]);
    const lo = la.map(x => +ot(x[0], m0).toFixed(2)), lam = Math.hypot(la[1][0][0] - m0.a[0], la[1][0][2] - m0.a[2]);
    say(!!jl && !!li && !!ls && lo[0] > 1.2 && lo[2] > 1.2 && la[0][1] !== 'meet' && la[2][1] !== 'meet' && lam < .6, 's3 ② 회의실 관문: 손님이 먼저 나가면 열림 → 안의 방장 · 브라보는 문 밖으로 (갇히지 않음) · 먼저 나간 손님은 그대로 ' + JSON.stringify({ jl: !!jl, li: !!li, ls: !!ls, lo, rm: la.map(x => x[1]), dm: la.map(x => x[2]), lam: +lam.toFixed(2) }) + (li ? '' : ' ' + JSON.stringify({ m0, lj0, lj1 })));
    // ⑤ 1.05 단검 모드 (?ext=0) 온라인: 고혁명 AI = 방장 것 (손님 화면이 따라 그림) · 손님 단검 · 투척단검 명중 → 'h3' s · t → 방장이 같은 피해 · 고혁명은 누구든 7 m 안이면 나아감 · 집무실 관문은 누구든
    await all(() => G.params.set('ext', '0'));
    await ev(H, () => G.coop.test.jump('escort'));
    const x0 = await until(async () => { await keep(); await god(); const r = await all(() => [G.story3.S.beat, G.story3.S.fight, G.story3.S.ko, G.story3.ph]); return r.every(x => x[0] === 'escort' && x[1] === 1 && !x[2] && x[3] == null) && r; }, 30000);
    const xe = await until(async () => { await keep(); await god(); const r = await all(() => G.story3.E.filter(e => !e.P.dead).map(e => e.nid).sort((a, b) => a - b).join()); return r[0] && r[1] === r[0] && r[2] === r[0] && r; }, 30000);
    for (let i = 0; i < 6; i++) { await round(4, [A]); await sleep(40); }
    const ka = await Promise.all([H, A].map(p => ev(p, () => { const P = G.story3.W.ko; return { p: P.p.map(v => +v.toFixed(2)), vis: P.vis, own: G.story3.E.filter(e => !e.px).length, px: G.story3.E.filter(e => e.px).length }; })));
    say(!!x0 && !!xe && ka[0].vis && ka[1].vis && Math.hypot(ka[0].p[0] - ka[1].p[0], ka[0].p[2] - ka[1].p[2]) < 1 && ka[1].own === 0 && ka[1].px > 0 && ka[0].px === 0, 's3 ⑤ ext=0: 1.05 호위 · 고혁명 AI 는 방장 것 (손님 화면 같은 자리) · 손님은 적 대리만 ' + JSON.stringify({ xe, ka }));
    const stb = await until(async () => {
      await keep(); await god();
      const r = await ev(A, () => { const s = G.story3, m = s.me, x = s.E.find(e => e.px && !e.P.dead && e.P.vis !== false && e.P._ok); if (!x) return null;
        const c = G.people.eye(x.P);
        for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)], t = G.palace.ray(c, d, 1.4); if (Number.isFinite(t) && t < 1.3) continue;
          m.p = [c[0] + d[0] * 1.1, x.P.p[1], c[2] + d[2] * 1.1]; m.j = {}; m.yaw = Math.atan2(c[0] - m.p[0], c[2] - m.p[2]); m.pit = 0; s.kn.cd = 0; s.stab(); return x.nid; }
        return null; });
      await sleep(200);
      const L = await ev(H, () => __h3L.filter(x => x.k === 's' && x.by === 1));
      return r && L.length && [r, L[L.length - 1]];
    }, 20000, 2);
    const thr = await until(async () => {
      await keep(); await god();
      const r = await ev(A, () => { const s = G.story3, m = s.me, x = s.E.find(e => e.px && !e.P.dead && e.P.vis !== false && e.P._ok); if (!x) return null;
        const c = G.people.eye(x.P), q = [c[0], c[1] - .35, c[2]];
        for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)], t = G.palace.ray(q, d, 4.3); if (Number.isFinite(t) && t < 4.2) continue;
          m.p = [c[0] + d[0] * 4, x.P.p[1], c[2] + d[2] * 4]; m.j = {}; const e = [m.p[0], m.p[1] + m.eh, m.p[2]];
          m.yaw = Math.atan2(q[0] - e[0], q[2] - e[2]); m.pit = Math.atan2(q[1] - e[1], Math.hypot(q[0] - e[0], q[2] - e[2])); s.kn.n = 6; s.kn.cd = 0; s.kn.ta = 0; s.toss(); return x.nid; }
        return null; });
      for (let i = 0; i < 5; i++) { await round(4, [A]); await sleep(20); }
      await sleep(200);
      const L = await ev(H, () => __h3L.filter(x => x.k === 't' && x.by === 1));
      return r && L.length && [r, L[L.length - 1]];
    }, 20000, 2);
    const okH = x => !!x && x[1].r > 0 && (x[1].h1 === -1 || x[1].h0 - x[1].h1 >= x[1].dm - .01);
    say(okH(stb) && stb[1].dm >= 55 && okH(thr) && thr[1].dm >= 60, 's3 ⑤ ext=0: 손님 단검 (h3 s) · 투척단검 (h3 t) → 방장이 같은 피해 ' + JSON.stringify({ stb: stb && stb[1], thr: thr && thr[1] }));
    const k0 = await ev(H, () => ({ ki: G.story3.S.ki, kend: G.story3.S.kend, far: G.palace.K.meet.centre.slice() }));
    await setP(H, k0.far); await setP(B, k0.far); await round(4, [H]);
    k0.far = await ev(H, () => G.story3.me.p.slice());
    const kp = await until(async () => {
      await keep(); await god();
      await ev(H, () => { for (const e of G.story3.E) if (!e.P.dead) { e.P.dead = true; e.P.hp = 0; e.P.pose = 'dead'; } });
      const ko = await ev(H, () => G.story3.W.ko.p.slice()); await setP(A, ko); await sleep(60);
      const r = await ev(H, () => [G.story3.S.ki, G.story3.me.p.slice()]); return r[0] > k0.ki && r;
    }, 20000, 4, [H, A]);
    say(!!kp && k0.ki <= k0.kend && Math.hypot(kp[1][0] - k0.far[0], kp[1][2] - k0.far[2]) < .3, 's3 ⑤ ext=0 호위: 방장 · 브라보가 멀어도 손님이 곁에 있으면 고혁명이 나아감 ' + JSON.stringify({ k0: k0.ki, ke: k0.kend, kp: kp && kp[0], hp: kp && kp[1].map(v => +v.toFixed(2)), far: k0.far.map(v => +v.toFixed(2)) }));
    await ev(H, () => G.coop.test.jump('office'));
    const xo = await until(async () => { await keep(); await god(); const r = await all(() => G.story3.S.beat); return r.every(x => x === 'office') && (await ev(H, () => G.story3.S.g)) === 'office' && r; }, 15000);
    for (let i = 0; i < 4; i++) { await keep(); await round(4); }
    const xf = await ev(H, () => ({ g: G.story3.S.g, i: G.story3.S.i, p: G.story3.me.p.slice(), oc: G.palace.K.office.centre.slice() }));
    await setP(A, xf.oc); await sleep(150);
    const xg = await until(async () => { await keep(); await god(); const r = await ev(H, () => [G.story3.S.g, G.story3.S.i, G.story3.me.p.slice(), G.palace.room(G.story3.me.p)]); return r[0] !== 'office' && r; }, 10000);
    say(!!xo && xf.g === 'office' && !!xg && xg[1] > xf.i && Math.hypot(xg[2][0] - xf.p[0], xg[2][2] - xf.p[2]) < .3 && xg[3] !== 'office', 's3 ⑤ ext=0 집무실 관문: 손님이 들어가면 열림 (방장은 밖에 그대로) ' + JSON.stringify({ xf: [xf.g, xf.i], xg: xg && [xg[0], xg[1], xg[3]] }));
    await all(() => { G.params.delete('ext'); G.story3.S.iv = 0; });
    const nn = await all(() => __n); say(nn.every(x => x.big === 0), 's3 메시지 ≤ 1100 B (최대 ' + nn.map(x => x.dc) + ')');
    for (const p of P3) { const e = await errs(p); say(!e.length, 's3 오류 없음 ' + e.slice(0, 4).join(' | ')); }
    for (const p of P3) await p.context().close(); pages.length = 0;
  }
  if (want('s4')) {// 스토리 4 (폐허 서강): 방에서 스토리 4 로 시작 · 대사 줄 막기 · 친구 모습 · 장면 맞춤 · 스토리 3 → 4 장 넘김 · 늦게 참가 · 끝 → 방
    const H = await open('', 71), A = await open('', 72), B = await open('&lang=en', 73);
    const P3 = [H, A, B];
    const round = async (n = 4, L = P3) => { for (const p of L) await step(p, n); await sleep(4); };
    const until = async (f, ms, n = 4, L = P3) => { const e = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > e) return null; await round(n, L); } };
    const all = (f, a, L = P3) => Promise.all(L.map(p => ev(p, f, a)));
    await H.click('#ov .mt'); await H.click('#nl [data-a=create]');
    const code = await until(() => ev(H, () => G.net.state === 'room' && G.lobby.scr === 'room' && G.net.code), 8000);
    for (const p of [A, B]) { await p.click('#ov .mt'); await p.click('#nl [data-a=join]'); await p.fill('#nl input', code); await p.click('#nl [data-a=go]'); }
    await until(async () => (await all(() => (G.net.room.roster || []).filter(x => x.st === 'ok').length)).every(n => n === 3), 15000);
    await H.click('#nl [data-a=st][data-v="4"]'); await round(2);
    const gs = await until(async () => { const r = await Promise.all([A, B].map(p => ev(p, () => document.getElementById('nl').innerText))); return /시작할 이야기 · 스토리 4/.test(r[0]) && /Start at · Story 4/.test(r[1]) && r; }, 6000);
    say(!!gs, 's4 방: 시작할 이야기 = 스토리 4 (손님 화면 · 영어) ' + JSON.stringify(gs && gs.map(x => x.replace(/\n+/g, ' / ').slice(0, 120))));
    await H.click('#nl [data-a=start]');
    const st = await until(async () => { const r = await all(() => ({ on: G.story4.on, sn: G.coop.sn, sc: G.coop.scope, nl: G.lobby.scr, s1: G.story.S.on, s2: G.story2.on })); return r.every(x => x.on && x.sn === 4 && x.sc === 4 && x.nl === '' && !x.s1 && !x.s2) && r; }, 10000);
    say(!!st, 's4 시작: 모두 스토리 4 ' + JSON.stringify(st));
    let gate = 1, mx = 0;
    await ev(H, () => { G.keys.Tab = true; });
    for (let r = 0; r < 60; r++) { await round(4); const i = await all(() => G.story4.S.i); mx = Math.max(mx, i[0]); if (i[1] > i[0] || i[2] > i[0]) gate = 0; }
    await ev(H, () => { G.keys.Tab = false; });
    const ff = await ffSet(P3, () => G.story4.S.t);
    const ti = await all(() => [G.story4.S.i, +G.story4.S.t.toFixed(1), G.story4.S.beat]);
    say(gate && mx >= 5 && ti.every(x => Math.abs(x[1] - ti[0][1]) < 3), 's4 대사 줄 막기 · 빨리 감기 맞춤: 손님 ≤ 방장 (줄 · 시계) ' + JSON.stringify(ti) + ff);
    await ev(H, () => G.coop.test.jump('approach'));
    const jp = await until(async () => { const r = await all(() => G.story4.S.beat + '|' + G.story4.S.cm); return r.every(x => x === 'approach|fp') && r; }, 15000);
    say(!!jp, 's4 장면 맞춤 (시험 훅 jump): 모두 approach ' + JSON.stringify(jp));
    const sp4 = await all(() => G.story4.me.p.map(v => +v.toFixed(1)));
    say(new Set(sp4.map(p => JSON.stringify(p))).size === 3, 's4 시작 자리: 서로 다름 ' + JSON.stringify(sp4));
    await ev(A, () => { const m = G.story4.me; m.p = [m.p[0] + 2, m.p[1], m.p[2] + 1]; }); await round(8); await sleep(200); await round(8);
    const av = await all(() => [...G.coop.D.AV.values()].map(P => P._k + ':' + (P.vis ? 1 : 0)).join());
    const ap = await Promise.all([H, B].map(p => ev(p, pid => { const P = G.coop.D.AV.get(pid); return P ? P.p.map(v => +v.toFixed(1)) : null; }, 1)));
    const am = await ev(A, () => G.story4.me.p.map(v => +v.toFixed(1)));
    say(av.every(x => x === 'rok:1,rok:1') && ap.every(p => p && Math.hypot(p[0] - am[0], p[2] - am[2]) < .8), 's4 친구 모습: 국군 · 보임 · 손님 A 자리 ' + JSON.stringify([av, ap, am]));
    const sk = await all(() => { const e = document.getElementById('sk'); return e ? e.style.display : 'x'; });
    say(sk[1] === 'none' && sk[2] === 'none', 's4 건너뛰기: 손님은 숨김 ' + JSON.stringify(sk));
    // 스토리 3 → 4 장 넘김 (방장 advance 4): 모두 함께 스토리 4 처음 (keep)
    await ev(H, () => { G.story.title(1); G.coop.advance(4); });
    const ad = await until(async () => { const r = await all(() => [G.story4.on, G.coop.sn, G.story4.S.beat, G.coop.play]); return r.every(x => x[0] && x[1] === 4 && x[2] === 'intro' && x[3]) && r; }, 10000);
    say(!!ad, 's4 장 넘김 (스토리 3 → 4): 모두 함께 ' + JSON.stringify(ad));
    await ev(H, () => G.coop.test.jump('talk')); await until(async () => (await all(() => G.story4.S.beat)).every(x => x === 'talk'), 15000);
    // 늦게 참가: 지금 장면 (talk)
    const C = await open('', 74);
    await C.click('#ov .mt'); await C.click('#nl [data-a=join]'); await C.fill('#nl input', code); await C.click('#nl [data-a=go]');
    const lb = await until(() => ev(H, () => !![...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기')), 15000);
    lb && await ev(H, () => [...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기').click()); await netIn(C);
    const P4 = [H, A, B, C];
    const lj = await until(() => ev(C, () => G.story4.on && G.coop.sn === 4 && G.story4.S.beat === 'talk' && G.lobby.scr === '' && [G.story4.S.beat, G.story4.S.i]), 20000, 4, P4);
    await round(6, P4);
    const cav = await ev(H, () => [...G.coop.D.AV.values()].length);
    say(!!lj && cav === 3, 's4 늦게 참가: 지금 장면 (talk) ' + JSON.stringify(lj) + ' · 방장이 보는 친구 ' + cav);
    await rlChk(P4, 's4 늦게 참가');
    await ev(C, () => G.net.leave('leave')); await sleep(300); await round(2);
    await C.context().close(); pages.splice(pages.indexOf(C), 1);
    // 착륙장 (적은 아직 각자): 방장 실패 카드 → 손님도 · 손님 다시 하기는 안 됨 → 방장 다시 하기 → 모두 같은 체크포인트
    await ev(H, () => G.coop.test.jump('lz'));
    const lz = await until(async () => { const r = await all(() => G.story4.S.beat + '|' + G.story4.S.mode); return r.every(x => x === 'lz|foot') && r; }, 15000);
    await ev(H, () => G.story4.net.fail(0)); await round(6); await sleep(200); await round(70);
    const fc = await until(async () => { const r = await all(() => [document.getElementById('s4d').style.display, G.story4.S.dead]); return r.every(x => x[0] === 'grid' && x[1]) && r; }, 8000, 6);
    await ev(A, () => G.story4.retry()); await round(4);
    const ga = await ev(A, () => G.story4.S.dead);
    await ev(H, () => G.story4.retry());
    const rt = await until(async () => { const r = await all(() => [document.getElementById('s4d').style.display, G.story4.S.dead, G.story4.S.beat, G.story4.S.mode]); return r.every(x => x[0] === 'none' && !x[1] && x[2] === 'lz' && x[3] === 'foot') && r; }, 10000);
    say(!!lz && !!fc && !!ga && !!rt, 's4 착륙장 실패 카드: 모두 · 손님은 다시 하기 못함 · 방장 다시 하기 → 모두 착륙장 ' + JSON.stringify([lz, fc, ga, rt]));
    // 착륙장 전투 (1.10 · 방장이 적): 손님 = 방장 적의 모습 · 손님 명중 → 방장 처치 (손님 몫) · 적이 손님을 쏨 → 그 손님 방탄판 · 손님 쓰러짐 → 10초 뒤 집결지 (방장 그대로)
    await ev(H, () => G.params.set('god', '')); await ev(B, () => G.params.set('god', ''));
    const eq = await until(async () => {
      const h = await ev(H, () => G.story4.E.filter(e => !e.P.dead && e.nid).map(e => [e.nid, e.P.p[0], e.P.p[2]]));
      if (h.length < 3) return null;
      const g = await Promise.all([A, B].map(p => ev(p, () => G.story4.E.filter(e => !e.P.dead).map(e => [e.nid, e.P.p[0], e.P.p[2], e.px ? 1 : 0]))));
      const ok = g.every(L => L.length === h.length && L.every(x => x[3] && h.some(y => y[0] === x[0] && Math.hypot(y[1] - x[1], y[2] - x[2]) < 1)));
      return ok && [h.length, h.map(x => x[0]).join(), g.map(L => L.length)];
    }, 40000, 2);
    say(!!eq, 's4 전투: 손님 = 방장 적 (수 · 번호 · 자리 1 m 안) ' + JSON.stringify(eq));
    const ai = await Promise.all([A, B].map(p => ev(p, () => ({ loc: G.story4.E.filter(e => !e.px).length, q: G.story4.S.q.length, wv: !!G.story4.S.wv, k: G.story4.S.wv ? G.story4.S.wv.tot : 0 }))));
    const hw = await ev(H, () => G.story4.S.wv && G.story4.S.wv.tot);
    say(ai.every(x => x.loc === 0 && x.q === 0 && x.wv && x.k === hw), 's4 전투: 손님은 적을 만들지 않음 (모두 방장 모습 · 공격 수 = 방장) ' + JSON.stringify([ai, hw]));
    const kc0 = await ev(H, () => G.coop.kc[1] || 0);
    const tn = await ev(A, () => { const e = G.story4.E.find(x => x.px && !x.P.dead); return e ? (G.story4.net.onHit(e.P, 'head', 40), e.nid) : 0; });
    const kd = await until(async () => { const r = await ev(H, n => { const e = G.story4.E.find(x => x.nid === n); return [G.coop.kc[1] || 0, !e || e.P.dead]; }, tn); const g = await ev(A, n => { const e = G.story4.E.find(x => x.nid === n); return !e || e.P.dead; }, tn); return tn && r[0] === kc0 + 1 && r[1] && g && [kc0, r, g]; }, 8000, 2);
    const kb = await ev(B, () => G.coop.kc[1] || 0);
    say(!!kd && kb === kc0 + 1, 's4 전투: 손님 명중 → 방장이 처치 · 손님 A 몫 (모두 같은 표) ' + JSON.stringify([tn, kd, kb]));
    // ── 1.12 (스토리 4 착륙장): 4번 칸 · 손님 수갑 'cf' (방장 판정 · 처치 · 모두 무릎) · 손님 폭발 'b4' z 곡선 (명중 한도와 따로) · 갈고리 (길 범위 · 충돌) ──
    const P3s4 = [H, A, B];
    const a4 = await ev(A, () => { const a = G.arms.dbg.ad(); return a ? [a.story, a.allow().util, typeof a.pull, typeof a.onCuff] : null; });
    say(!!a4 && a4[0] === 4 && a4[1] === 1 && a4[2] === 'function' && a4[3] === 'function', '1.12 s4 어댑터: util 1 · pull · onCuff ' + JSON.stringify(a4));
    const kq4 = await ev(H, () => G.coop.kc[1] || 0);
    let c4 = null, c4n = 0; const t4 = [];
    for (let k = 0; k < 8 && !c4; k++) {
      const n = await ev(A, () => { const e = G.story4.E.find(x => x.px && !x.P.dead && x.P.vis !== false); return e ? e.nid : 0; });
      if (!n) { await round(2); continue; }
      const ap = await ev(A, () => G.story4.me.p.slice());// 적은 길 범위 밖 먼 곳에서 오고 A 는 범위 안 (z ≤ 44) — A 가 가는 대신 방장 적을 A 옆 1.2 m 로
      await ev(H, PLACE, [n, [ap[0] + 1.2, ap[1], ap[2], -Math.PI / 2]]); await round(1); await sleep(250);
      const ok = await ev(A, n => { const e = G.story4.E.find(x => x.nid === n), s = G.story4.S; return e && !e.P.dead ? [G.arms.dbg.ad().onCuff(e.P), s.mode, s.dead ? 1 : 0, s.cm, s.beat, G.story4.me.p.map(v => +v.toFixed(1)), e.P.p.map(v => +v.toFixed(1))] : 0; }, n);
      await sleep(350);
      const hc = await ev(H, ([n, pa]) => { const e = G.story4.E.find(x => x.nid === n), P = e && e.P, Q = P && P._q, L = G.people.list, r = G.coop.D.RP.get(pa); return P ? { dead: P.dead, cuf: P.cuf, tw: !!Q && L.includes(Q) && !L.includes(P), pose: Q && Q.pose, kc: G.coop.kc[1] || 0, hp: P.p.map(v => +v.toFixed(1)), rp: r && r.p && r.p.map(v => +v.toFixed(1)) } : null; }, [n, 1]);
      t4.push([n, ok, hc]);
      if (ok && ok[0] && hc && hc.dead) { c4 = hc; c4n = n; }
    }
    say(!!c4 && c4.cuf === 1 && c4.tw && c4.pose === 'kneel' && c4.kc === kq4 + 1, '1.12 s4 손님 수갑: 방장 판정 · A 몫 · 무릎 꿇린 쌍둥이 ' + JSON.stringify([c4n, kq4, c4]) + (c4 ? '' : ' ' + JSON.stringify(t4)));
    for (let i = 0; i < 3; i++) { await round(3); await sleep(60); }
    const cg4 = await Promise.all(P3s4.map(p => ev(p, n => { const x = G.story4.E.find(e => e.nid === n), P = x && x.P, Q = P && P._q, L = G.people.list; return P ? [P.dead, P.cuf, !!Q && L.includes(Q) && !L.includes(P), Q && Q.pose, G.coop.kc[1] || 0] : 'gone'; }, c4n)));
    say(!!c4 && cg4.every(x => x !== 'gone' && x[0] && x[1] === 1 && x[2] && x[3] === 'kneel' && x[4] === c4.kc), '1.12 s4 수갑: 모든 화면에서 무릎 꿇린 모습 · 같은 표 ' + JSON.stringify(cg4));
    // 폭발 곡선: 명중 알림 70번 → 화염병 5번 · RPG · 표 곡선 (하늘 40 m) → 방장 G.story4.net.blast 가 모두 받음
    await sleep(1800);
    await ev(H, () => { const n = G.story4.net, o = n.blast; window.__b4 = []; n.blast = function (p, r, f) { __b4.push([+r.toFixed(2), f ? +f(1).toFixed(1) : null, G.coop.by]); return o.apply(this, arguments); }; });
    await ev(A, () => {
      for (let i = 0; i < 70; i++) G.net.send(0, { t: 'h4', ep: G.coop.ep, nid: 65000, dm: 1, part: 'body' });
      const a = G.arms.dbg.ad(), p = G.story4.me.p, q = [p[0], p[1] + 40, p[2]];
      for (let i = 0; i < 5; i++) a.onBlast(q, 3.5, () => 12);
      a.onBlast(q, 7, G.arms.blastF); a.onBlast(q, 5, d => 100 - d * 10);
    });
    await sleep(400);
    const b4 = await ev(H, () => __b4);
    say(b4.length === 7 && b4.slice(0, 5).every(x => x[0] === 3.5 && x[1] === 12 && x[2] === 1) && b4[5][0] === 7 && Math.abs(b4[5][1] - 360) < .6 && b4[6][0] === 5 && Math.abs(b4[6][1] - 90) < .6, '1.12 s4 손님 폭발 b4: 화염병 5번 모두 (명중 한도와 따로) · RPG · 곡선 그대로 · A 몫 ' + JSON.stringify(b4));
    // 갈고리: 트인 쪽 3 m → 1 · 길 범위 밖 목표 → 범위 끝에서 −1 (범위를 넘지 않음)
    const pl4 = await ev(A, () => {
      const s = G.story4, m = s.me, a = G.arms.dbg.ad(), C = s.S.sr ? s.X4.srch.clamp : s.X4.clamp, R = { op: null, cl: null };
      m.p = [0, m.p[1], 20]; m.p = a.collide(m.p, .3); const p0 = m.p.slice(), e = [p0[0], p0[1] + 1, p0[2]];
      for (let i = 0; i < 32 && !R.op; i++) {
        const ang = i / 32 * Math.PI * 2, d = [Math.sin(ang), 0, Math.cos(ang)];
        if (a.solid(e, d, 6) < 5.9 || a.solid([e[0], e[1] - .7, e[2]], d, 6) < 5.9) continue;
        const q = [p0[0] + d[0] * 3, p0[1], p0[2] + d[2] * 3]; let k = 0, n = 0; for (; n < 40 && !k; n++) k = a.pull(q, .05); R.op = [k, n, +Math.hypot(m.p[0] - q[0], m.p[2] - q[2]).toFixed(2)];
      }
      m.p = [C.x - 1, p0[1], 20]; m.p = a.collide(m.p, .3); let k = 0, n = 0; for (; n < 60 && !k; n++) k = a.pull([C.x + 8, p0[1], 20], .05);
      R.cl = [k, n, +m.p[0].toFixed(2), C.x]; m.p = p0; return R;
    });
    say(!!pl4.op && pl4.op[0] === 1 && pl4.op[2] <= .81 && pl4.cl[0] === -1 && pl4.cl[2] <= pl4.cl[3] + .01, '1.12 s4 갈고리: 트인 쪽 도착 · 길 범위 끝에서 −1 ' + JSON.stringify(pl4));
    // 1.12 끝에서 끝까지 (스토리 4 착륙장 · 손님 A 의 진짜 무기 엔진 — 시험 동안 A 도 다치지 않음): 주먹 · 수갑 · 수류탄 → 방장 판정
    await ev(A, () => G.params.set('god', ''));
    await armsE2E(H, A, B, 's4', { fist: 1, punch: 1, cuff: 1, nade: 1 });
    await ev(A, () => G.params.delete('god'));
    await ev(A, () => { const S = G.story4.S; S.plate = 100; S.spare = 3; const m = G.story4.me; m.p = [1, m.p[1], 38]; });
    const sh = await until(async () => { const r = await ev(A, () => { const S = G.story4.S, m = G.story4.me; S.spare = 3; S.plate < 40 && (S.plate = 100); m.p[2] < 34 && (m.p = [1, m.p[1], 38]); return [G.story4.D.nh || 0, G.story4.D.src.rifle || 0, +S.plate.toFixed(1), S.dead]; }); return r[0] > 0 && r; }, 60000, 4);
    const hs = await ev(H, () => [G.story4.S.dead, G.story4.S.plate]);
    say(!!sh && sh[1] === 0 && !hs[0], 's4 전투: 적이 손님 A 를 쏨 → 방장이 보낸 피해 (손님 쪽 적 사격 없음) ' + JSON.stringify([sh, hs]));
    await ev(A, () => { G.story4.hurt(0, 1); G.story4.hurt(0, 1); }); await round(2);
    const dn = await ev(A, () => { const d = document.getElementById('s4d'); return [G.story4.S.dead, G.story4.S.dn, d.style.display, d.querySelector('button').style.display, d.querySelector('small').textContent]; });
    const hd = await ev(H, () => [G.story4.S.dead, document.getElementById('s4d').style.display]);
    const deadA = () => Promise.all([H, B].map(p => ev(p, () => { const r = G.coop.D.RP.get(1); return r ? !!r.dead : null; })));
    const df = await until(async () => { const r = await deadA(); return r.every(x => x === true) && r; }, 6000, 2);// 1.11: 쓰러진 손님 A → 방장 (입력) · 손님 B (사진 쓰러짐 비트)
    const up = await until(async () => { const r = await ev(A, () => [G.story4.S.dead, G.story4.S.dn, G.story4.S.plate, document.getElementById('s4d').style.display]); return !r[0] && !r[1] && r[2] === 100 && r[3] === 'none' && r; }, 30000, 8);
    const du = await until(async () => { const r = await deadA(); return r.every(x => x === false) && r; }, 6000, 2);
    say(!!df && !!du, 's4 쓰러짐 비트 (1.11): 방장 · 손님 B 가 손님 A 의 쓰러짐을 봄 → 일어나면 꺼짐 ' + JSON.stringify([df, du]));
    const hu = await ev(H, () => [G.story4.S.dead, G.story4.S.mode, document.getElementById('s4d').style.display]);
    say(dn[0] === 1 && dn[1] === 1 && dn[2] === 'grid' && dn[3] === 'none' && /초 뒤 집결지에서 다시/.test(dn[4]) && !hd[0] && hd[1] === 'none' && !!up && !hu[0] && hu[1] === 'foot', 's4 전투: 손님 쓰러짐 → 10초 뒤 집결지 (방장은 계속) ' + JSON.stringify([dn, hd, up, hu]));
    // ── 1.11 (스토리 4 나머지 공유): RPG ◆ · 머무는 손님에게 수류탄 · 수색은 방장이 정함 ──
    await ev(A, () => G.params.set('god', ''));
    await ev(H, () => G.coop.test.jump('lz', { cp: { w: 1 } }));// 2번째 공격 (RPG 1)
    const lz2 = await until(async () => { const r = await all(() => G.story4.S.beat + '|' + G.story4.S.mode + '|' + G.story4.S.w); return r.every(x => x === 'lz|foot|1') && r; }, 15000);
    const rq = await until(() => ev(H, () => { const S = G.story4.S; if (!S.wv) return false; const i = S.q.indexOf('rpg'); i > 0 && (S.q.splice(i, 1), S.q.unshift('rpg')); return S.q[0] === 'rpg' || G.story4.E.some(e => e.k === 'rpg'); }), 30000, 4);// 시험: RPG 를 먼저 나오게
    const tl = await until(async () => {
      const h = await ev(H, () => { const S = G.story4.S, E = G.story4.E, r = E.find(e => e.k === 'rpg' && !e.P.dead); S.hh = 100; if (!r) { S.q[0] !== 'rpg' && S.q.unshift('rpg'); const a = E.filter(e => !e.P.dead && e.k === 'r'); a.length >= 4 && G.story4.net.hit(a[0].nid, 999, 'head'); return 0; }
        r.hp = Math.max(r.hp, 1e6); return r.tel > 0 ? r.nid : 0; });// 시험: RPG 가 아군 사격에 먼저 쓰러지지 않게 · 헬기는 100 으로 · 자리가 없으면 소총수 하나를 치움
      if (!h) return null;
      const g = await Promise.all([A, B].map(p => ev(p, n => { const e = G.story4.E.find(x => x.px && x.nid === n); if (!e) return null; const m = G.story4.me, y = [m.p[0], m.p[1] + 1.6, m.p[2]], c = e.P.p;
        m.yaw = Math.atan2(c[0] - y[0], c[2] - y[2]); m.pit = Math.atan2(c[1] + 1.2 - y[1], Math.hypot(c[0] - y[0], c[2] - y[2]));
        const pj = G.project; G.project = () => [innerWidth / 2, innerHeight / 3, 1]; try { __st(); } finally { G.project = pj; }// STEP 은 viewProj 를 갱신하지 않음 → 투영만 화면 안으로 놓고 표지 길을 1 틱 돌림
        return [e.tel, [...document.querySelectorAll('.s4mk')].filter(d => d.style.display === 'block' && d.className === 's4mk').length]; }, h)));
      return g.every(x => x && x[0] > 0 && x[1] > 0) && [h, g];
    }, 90000, 2);
    const tf = tl && await until(async () => { const h = await ev(H, n => { const e = G.story4.E.find(x => x.nid === n); return !e || e.P.dead || !(e.tel > 0); }, tl[0]); const g = await Promise.all([A, B].map(p => ev(p, n => { const e = G.story4.E.find(x => x.px && x.nid === n); return !e || !(e.tel > 0); }, tl[0]))); return h && g.every(Boolean) && [h, g]; }, 15000, 2);
    await ev(H, () => { for (const e of G.story4.E) e.hp > 1e5 && (e.hp = 100); G.story4.S.hh = 100; });// 시험 보호를 풂
    say(!!lz2 && !!rq && !!tl && !!tf, 's4 RPG ◆ (1.11): 방장 RPG 가 겨눔 → 손님 A · B 의 같은 적 모습에 ◆ (화면 표지) → 쏘거나 쓰러지면 꺼짐 ' + JSON.stringify([lz2, tl, tf]));
    // 머무는 손님 A → 소총수가 A 발밑에 수류탄 → A 만 다침 (d4 'nade') · B · 방장은 아님 · A 화면에 같은 수류탄 (z4)
    await Promise.all([A, B].map(p => ev(p, () => { window.__d4 = []; const n = G.story4.net, o = n.dmg; n.dmg = function (m) { __d4.push(m.k || 'b'); return o.apply(this, arguments); }; })));
    await ev(A, () => { const m = G.story4.me; m.p = [0, m.p[1], 34]; G.story4.S.plate = 100; });
    const at = await until(() => ev(H, () => { const r = G.coop.D.RP.get(1); return !!r && Math.hypot(r.p[0], r.p[2] - 34) < 1.5; }), 5000, 1);// 방장이 A 의 새 자리를 받을 때까지
    await round(2);
    const c0 = at ? await ev(H, () => G.story4.net.campG(1)) : -1, n0 = await ev(H, () => G.story4.D.ng || 0), z0 = await ev(A, () => G.hazard.D.nade);// z0 = 던지기 전 (거울 수류탄은 던질 때 셈)
    const th = await until(() => ev(H, ng => { const t = G.story4.net.nadeT(1); return (G.story4.D.ng || 0) > ng && [t, +G.story4.net.campG(1).toFixed(1), G.story4.D.ng]; }, n0), 90000, 4);// 시험 훅: 3초 전에 A 를 봤다고 놓고 규칙을 돌림 (머문 초 · 거리 · 간격은 실제 규칙)
    const h0 = await ev(H, () => G.story4.D.src.nade || 0);
    await Promise.all([A, B].map(p => ev(p, () => { __d4.length = 0; })));
    const nh = th && await until(() => ev(A, () => __d4.includes('nade') && [__d4.slice(-4), G.hazard.D.nade]), 20000, 2);
    await round(20);
    const nb = await ev(B, () => __d4.filter(k => k === 'nade').length), nH = await ev(H, () => [G.story4.D.src.nade || 0, G.story4.S.dead]);
    say(c0 >= 0 && c0 < 5 && !!th && th[1] >= 5 && !!nh && nh[1] > z0 && nb === 0 && nH[0] === h0 && !nH[1], 's4 수류탄 (1.11): 5초 넘게 머문 손님 A 발밑 → A 만 폭발 피해 (B · 방장 아님) · A 화면에 같은 수류탄 ' + JSON.stringify([c0, th, nh, z0, nb, nH, h0]));
    // 수색: 방장이 정함 — A 가 찾음 (E 3초) → 방장 · B 도 같은 자리 · 같은 수 · 보상은 A 만 · B 혼자 끝내기 안 됨 · 방장이 끝내면 함께 끝
    await ev(H, () => G.story4.xwin());
    const so = await until(async () => { const r = await all(() => { const s = G.story4.S.sr; return s ? [s.k, s.d.length, s.done] : null; }); return r.every(x => x && x[0] === 0 && x[1] === 6 && !x[2]) && r; }, 10000, 2);
    const qd = await ev(H, () => { const S = G.story4.S, R0 = S.sr, d0 = S.dead; S.dead = 1; let v; try { v = G.story4.net.sq(0, 1, R0.P[0].slice()); } finally { S.dead = d0; } return [v, R0.d[0], R0.k, S.mode, d0]; });// 방장이 쓰러진 사이 늦게 온 q4 (같은 틱 안에서 S.dead 를 잠깐 놓고 되돌림)
    say(!!qd && qd[0] === 0 && qd[1] === 0 && qd[2] === 0 && qd[3] === 'foot' && !qd[4], 's4 수색 (1.11): 방장이 쓰러진 뒤 늦게 온 손님 q4 는 버림 (찾은 자리 · 수 그대로) ' + JSON.stringify(qd));
    const si = 2, sg0 = await ev(H, i => [G.story4.S.sr.sg[i], G.story4.D.sgs || 0], si), sp0 = await all(() => G.story4.S.spare);
    await ev(A, i => { const S = G.story4.S, m = G.story4.me; S.spare = 1; const q = S.sr.P[i]; m.p = [q[0], m.p[1], q[2]]; G.keys.KeyE = false; }, si); await round(4);
    await ev(A, () => { G.keys.KeyE = true; });
    const fs = await until(async () => { const r = await all(i => { const S = G.story4.S, s = S.sr; return s && s.d[i] ? [s.k, s.d.join(''), S.obj, S.spare] : null; }, si); return r.every(Boolean) && r; }, 20000, 2);
    await ev(A, () => { G.keys.KeyE = false; });
    const sg1 = await ev(H, () => G.story4.D.sgs || 0), loc = await ev(A, () => G.story4.E.filter(e => !e.px).length);
    say(!!so && !!fs && fs.every(x => x[0] === 1 && x[1] === fs[0][1] && x[2] === fs[0][2]) && fs[1][3] === 2 && fs[0][3] === sp0[0] && fs[2][3] === sp0[2] && (sg0[0] !== 1 || sg1 > sg0[1]) && loc === 0,
      's4 수색 (1.11): 손님 A 가 찾은 자리 → 방장 · B 도 찾음 · 같은 수 · 보상은 A 만 · 낙오병은 방장 ' + JSON.stringify([fs, sp0, sg0, sg1, loc]));
    const bw = await ev(B, () => [G.story4.swin(), G.story4.S.sr.done]); await round(4);
    const bd = await all(() => G.story4.S.sr.done);
    await ev(H, () => G.story4.swin());
    const sx = await until(async () => { const r = await all(() => { const s = G.story4.S.sr; return s && s.done && s.k === 6 && G.story4.S.obj; }); return r.every(Boolean) && r; }, 6000, 1);
    const sw = await until(async () => { const r = await all(() => G.story4.S.mode); return r.every(x => x === 'safe') && r; }, 15000, 2);
    say(bw[0] === false && !bw[1] && bd.every(x => !x) && !!sx && new Set(sx).size === 1 && !!sw, 's4 수색 끝 (1.11): 손님은 혼자 끝내지 않음 · 방장이 끝내면 모두 끝 (6/6) → 모두 모으기 ' + JSON.stringify([bw, bd, sx, sw]));
    await ev(H, () => G.params.delete('god')); await ev(B, () => G.params.delete('god')); await ev(A, () => G.params.delete('god'));
    // 끝 → 장 넘김 카드 (모두) → 방장 넘김 → 모두 함께 스토리 5 (1.09)
    await ev(H, () => G.coop.test.jump('end'));
    const ec = await until(async () => { const r = await all(() => { const e = document.getElementById('end'); return e && e.style.display === 'grid' ? e.innerText.replace(/\s+/g, ' ') : ''; }); return r.every(Boolean) && r; }, 30000, 6);
    say(!!ec, 's4 끝 카드: 모두 ' + JSON.stringify(ec && ec.map(x => x.slice(0, 50))));
    await round(10); await ev(H, () => document.getElementById('end').click());
    const back = await until(async () => { const r = await all(() => [G.coop.sn, G.coop.play, !!G.story5.on, G.story4.on]); return r.every(x => x[0] === 5 && x[1] && x[2] && !x[3]) && r; }, 15000);
    say(!!back, 's4 장 넘김 → 모두 함께 스토리 5 ' + JSON.stringify(back));
    const nn = await all(() => __n); say(nn.every(x => x.big === 0), 's4 메시지 ≤ 1100 B (최대 ' + nn.map(x => x.dc) + ')');
    for (const p of P3) { const e = await errs(p); say(!e.length, 's4 오류 없음 ' + e.slice(0, 4).join(' | ')); }
    for (const p of P3) await p.context().close(); pages.length = 0;
  }
  if (want('s5')) {
    const H = await open('', 71), A = await open('', 72), B = await open('&lang=en', 73);
    const P3 = [H, A, B];
    const round = async (n = 4, L = P3) => { for (const p of L) await step(p, n); await sleep(4); };
    const until = async (f, ms, n = 4, L = P3) => { const e = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > e) return null; await round(n, L); } };
    const all = (f, a, L = P3) => Promise.all(L.map(p => ev(p, f, a)));
    await H.click('#ov .mt'); await H.click('#nl [data-a=create]');
    const code = await until(() => ev(H, () => G.net.state === 'room' && G.lobby.scr === 'room' && G.net.code), 8000);
    for (const p of [A, B]) { await p.click('#ov .mt'); await p.click('#nl [data-a=join]'); await p.fill('#nl input', code); await p.click('#nl [data-a=go]'); }
    await until(async () => (await all(() => (G.net.room.roster || []).filter(x => x.st === 'ok').length)).every(n => n === 3), 15000);
    await H.click('#nl [data-a=st][data-v="5"]'); await round(2);
    const gs = await until(async () => { const r = await Promise.all([A, B].map(p => ev(p, () => document.getElementById('nl').innerText))); return /시작할 이야기 · 스토리 5/.test(r[0]) && /Start at · Story 5/.test(r[1]) && r; }, 6000);
    say(!!gs, 's5 방: 시작할 이야기 = 스토리 5 (손님 화면 · 영어) ' + JSON.stringify(gs && gs.map(x => x.replace(/\n+/g, ' / ').slice(0, 120))));
    await H.click('#nl [data-a=start]');
    const st = await until(async () => { const r = await all(() => ({ on: G.story5.on, sn: G.coop.sn, sc: G.coop.scope, nl: G.lobby.scr, s1: G.story.S.on })); return r.every(x => x.on && x.sn === 5 && x.sc === 5 && x.nl === '' && !x.s1) && r; }, 10000);
    say(!!st, 's5 시작: 모두 스토리 5 ' + JSON.stringify(st));
    let gate = 1, mx = 0;
    await ev(H, () => { G.keys.Space = true; });
    for (let r = 0; r < 60; r++) { await round(4); const i = await all(() => G.story5.S.i); mx = Math.max(mx, i[0]); if (i[1] > i[0] || i[2] > i[0]) gate = 0; }
    await ev(H, () => { G.keys.Space = false; });
    const ff = await ffSet(P3, () => G.story5.S.t);
    const ti = await all(() => [G.story5.S.i, +G.story5.S.t.toFixed(1), G.story5.S.beat]);
    say(gate && mx >= 5 && ti.every(x => Math.abs(x[1] - ti[0][1]) < 3), 's5 대사 줄 막기 · 빨리 감기 맞춤: 손님 ≤ 방장 (줄 · 시계) ' + JSON.stringify(ti) + ff);
    const av = await all(() => [...G.coop.D.AV.values()].map(P => P._k + ':' + (P.vis ? 1 : 0)).join());
    say(av.every(x => x === 'rok:1,rok:1'), 's5 친구 모습: 국군 · 보임 ' + JSON.stringify(av));
    const sk = await all(() => { const e = document.getElementById('sk'); return e ? e.style.display : 'x'; });
    say(sk[1] === 'none' && sk[2] === 'none', 's5 건너뛰기: 손님은 숨김 ' + JSON.stringify(sk));
    // 장면 점프 (방장 다시 하기와 같은 길) → 모두 같은 장면 · 손님 걷기 (도보)
    await ev(H, () => G.coop.test.jump('b2'));
    const jb = await until(async () => { const r = await all(() => G.story5.S.beat); return r.every(x => x === 'b2') && r; }, 15000);
    say(!!jb, 's5 장면 점프: 모두 b2 ' + JSON.stringify(jb));
    await all(() => { G.story5.S.inv = 1e9; });// 1.10: 적이 모두를 쏨 — 시험 동안 쓰러지지 않게 (전투 시험에서 A 만 풂)
    await round(20);
    const meP = await all(() => G.story5.me.p.map(v => +v.toFixed(1)));
    await ev(A, () => { const m = G.story5.me; m.p = [m.p[0] + 1.5, m.p[1], m.p[2] + .5]; }); await round(4); await sleep(150); await round(4);
    const seen = await ev(H, () => { const P = [...G.coop.D.AV.values()].find(P => P._av === 1); return P ? P.p.map(v => +v.toFixed(1)) : null; });
    const aP = await ev(A, () => G.story5.me.p.map(v => +v.toFixed(1)));
    say(!!seen && Math.hypot(seen[0] - aP[0], seen[2] - aP[2]) < 1, 's5 방장이 보는 손님 A 자리 = A 의 자리 ' + JSON.stringify([seen, aP, meP]));
    // 늦게 참가: 지금 장면 (b2)
    const C = await open('', 74);
    await C.click('#ov .mt'); await C.click('#nl [data-a=join]'); await C.fill('#nl input', code); await C.click('#nl [data-a=go]');
    const lb = await until(() => ev(H, () => !![...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기')), 15000);
    lb && await ev(H, () => [...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기').click()); await netIn(C);
    const P4 = [H, A, B, C];
    const lj = await until(() => ev(C, () => G.story5.on && G.coop.sn === 5 && G.story5.S.beat === 'b2' && G.lobby.scr === '' && [G.story5.S.beat, G.story5.S.i]), 20000, 4, P4);
    await round(6, P4);
    const cav = await ev(H, () => [...G.coop.D.AV.values()].length);
    say(!!lj && cav === 3, 's5 늦게 참가: 지금 장면 (b2) ' + JSON.stringify(lj) + ' · 방장이 보는 친구 ' + cav);
    await rlChk(P4, 's5 늦게 참가');
    await ev(C, () => G.net.leave('leave')); await sleep(300); await round(2);
    await C.context().close(); pages.splice(pages.indexOf(C), 1);
    // 1.10 공유 전투: 방장이 적 (나오기 · AI) · 손님은 방장 사진의 모습 · 손님 명중 → 방장 처치 (손님 몫) · 적 총탄 → 그 손님 피해 · 손님 쓰러짐 → 10초 뒤 집결지
    const G2L = [A, B];
    const hLive = () => ev(H, () => [...G.story5.E2, ...G.story5.EX].filter(e => !e.P.dead && e.nid).length);
    await until(async () => (await hLive()) >= 3, 30000);
    await sleep(150); for (let i = 0; i < 8; i++) { await round(4, G2L); await sleep(60); }// 방장은 멈춤 → 손님 모습이 방장의 마지막 사진에 맞춤
    const hE = await ev(H, () => [...G.story5.E2, ...G.story5.EX].filter(e => !e.P.dead).map(e => [e.nid, e.P.p[0], e.P.p[2]]));
    const gE = await all(() => [...G.story5.net.PXM].filter(([, e]) => !e.P.dead && !e.kd).map(([n, e]) => [n, e.P.p[0], e.P.p[2]]), undefined, G2L);
    const sh = gE.map(L => { let ok = 0, w = 0; for (const h of hE) { const g = L.find(x => x[0] === h[0]); if (g) { const d = Math.hypot(g[1] - h[1], g[2] - h[2]); w = Math.max(w, d); d < 1 && ok++; } } return [L.length, ok, +w.toFixed(2)]; });
    say(hE.length >= 3 && sh.every(x => x[0] === hE.length && x[1] === hE.length), 's5 같은 적: 손님 모습 수 · 자리 = 방장 (1 m 안) — 방장 ' + hE.length + ' · 손님 [수, 맞음, 최대 m] ' + JSON.stringify(sh));
    const ai = await all(() => ({ n: G.story5.S.b2.n, own: [...G.story5.E, ...G.story5.E2, ...G.story5.EX].filter(e => !e.px && !e.hench).length, t: [...G.story5.E2, ...G.story5.EX].filter(e => e.t > 0).length }), undefined, G2L);
    say(ai.every(x => x.n === 0 && x.own === 0 && x.t === 0), 's5 손님: 적 나오기 · AI 없음 (모두 방장 사진의 모습) ' + JSON.stringify(ai));
    const pa = await ev(A, () => G.coop.pid);
    const k0 = await all(p => G.coop.kc[p] | 0, pa);
    const tg = await ev(A, () => { const e = [...G.story5.net.PXM.values()].find(e => !e.P.dead && !e.kd && !e.hench); if (!e) return null; return [e.nid, G.story5.net.ad('foot').onHit(e.P, 'head', 40), e.P.dead]; });
    const kd = tg && await until(async () => { const h = await ev(H, ([n, p]) => { const e = [...G.story5.E2, ...G.story5.EX].find(x => x.nid === n); return { dead: !e || e.P.dead, kc: G.coop.kc[p] | 0, b2: G.story5.S.b2.kills, xk: G.story5.XS.k }; }, [tg[0], pa]); return h.dead && h.kc > k0[0] && h; }, 6000);
    await round(6); await sleep(100); await round(6);
    const gK = await all(([n, p]) => { const e = G.story5.net.PXM.get(n); return { dead: !!(e && e.P.dead), kc: G.coop.kc[p] | 0, b2: G.story5.S.b2.kills, xk: G.story5.XS.k }; }, [tg && tg[0], pa], G2L);
    say(!!tg && tg[1] === 1 && !tg[2] && !!kd && gK.every((g, i) => g.dead && g.kc === k0[i + 1] + 1 && g.b2 === kd.b2 && g.xk === kd.xk), 's5 손님 명중 → 방장이 처치 (그 손님 몫 · 숫자 같음) ' + JSON.stringify({ tg, k0, kd, gK }));
    // ── 1.12 (스토리 5 걸어서 전투): 4번 칸 · 손님 화염병 → 'h5' 로 방장 피해 · 손님 수갑 'cf' (방장 판정 · 처치 · 모두 무릎) · 갈고리 (방장이 새 자리를 봄) ──
    const ap5 = await ev(A, () => { const m = G.story5.me; return [m.p.slice(), m.yaw, m.pit]; });// 1.12 시험 (수갑 · 갈고리) 이 A 를 적 곁으로 옮김 → 끝나면 되돌림 (뒤의 '적이 A 를 쏨' 은 처음 자리에서)
    const a5 = await ev(A, () => { const a = G.story5.net.ad('foot'); return [a.story, a.allow().util, typeof a.pull, typeof a.onCuff]; });
    say(a5[0] === 5 && a5[1] === 1 && a5[2] === 'function' && a5[3] === 'function', '1.12 s5 어댑터: util 1 · pull · onCuff ' + JSON.stringify(a5));
    await until(async () => (await hLive()) >= 2, 30000);
    for (let i = 0; i < 4; i++) { await round(4, G2L); await sleep(60); }
    const mo = await ev(A, () => {
      const e = [...G.story5.net.PXM.values()].find(e => !e.P.dead && !e.kd && !e.hench); if (!e) return null;
      const h = G.people.eye(e.P), c = [h[0], h[1] - .3, h[2]], a = G.story5.net.ad('foot');
      let p = null; for (let i = 0; i < 8 && !p; i++) { const ang = i / 8 * Math.PI * 2, d = [Math.sin(ang), 0, Math.cos(ang)]; if (a.solid(c, d, .8) >= .79) p = [c[0] + d[0] * .7, c[1], c[2] + d[2] * .7]; }
      return p ? { nid: e.nid, p } : null;
    });
    const mh0 = mo && await ev(H, n => { const e = [...G.story5.E2, ...G.story5.EX].find(x => x.nid === n); return e ? e.hp : null; }, mo.nid);
    const mr = mo && await ev(A, o => G.story5.net.ad('foot').onBlast(o.p, 3.5, () => 12), mo);
    await round(8, [A]); await sleep(300);
    const mh1 = mo && await ev(H, n => { const e = [...G.story5.E2, ...G.story5.EX].find(x => x.nid === n); return e ? [e.hp, e.P.dead] : null; }, mo.nid);
    say(!!mo && mr === 0 && typeof mh0 === 'number' && !!mh1 && (mh1[1] || Math.abs(mh0 - mh1[0] - 12) < .2), '1.12 s5 손님 화염병 → h5 → 방장 피해 12 ' + JSON.stringify([mo && mo.nid, mr, mh0, mh1]));
    const kq5 = await ev(H, p => G.coop.kc[p] | 0, pa);
    let c5 = null, c5n = 0;
    for (let k = 0; k < 8 && !c5; k++) {
      const n = await ev(A, () => { const e = [...G.story5.net.PXM.values()].find(e => !e.P.dead && !e.kd && !e.hench && e.P.vis !== false); if (!e) return 0; const m = G.story5.me; m.p = [e.P.p[0] + 1.2, e.P.p[1], e.P.p[2]]; return e.nid; });
      if (!n) { await round(2); continue; }
      await round(1, [A]); await sleep(250);
      const ok = await ev(A, n => { const e = G.story5.net.PXM.get(n); return e && !e.P.dead ? G.story5.net.ad('foot').onCuff(e.P) : 0; }, n);
      await sleep(350);
      const hc = await ev(H, ([n, p]) => { const e = [...G.story5.E2, ...G.story5.EX].find(x => x.nid === n), P = e && e.P, Q = P && P._q, L = G.people.list; return P ? { dead: P.dead, cuf: P.cuf, tw: !!Q && L.includes(Q) && !L.includes(P), pose: Q && Q.pose, kc: G.coop.kc[p] | 0 } : null; }, [n, pa]);
      if (ok && hc && hc.dead) { c5 = hc; c5n = n; }
    }
    say(!!c5 && c5.cuf === 1 && c5.tw && c5.pose === 'kneel' && c5.kc === kq5 + 1, '1.12 s5 손님 수갑: 방장 판정 · A 몫 · 무릎 꿇린 쌍둥이 ' + JSON.stringify([c5n, kq5, c5]));
    for (let i = 0; i < 3; i++) { await round(4, G2L); await sleep(80); }
    const cg5 = await all(([n, p]) => { const e = G.story5.net.PXM.get(n), P = e && e.P, Q = P && P._q, L = G.people.list; return P ? [P.dead, P.cuf, !!Q && L.includes(Q) && !L.includes(P), Q && Q.pose, G.coop.kc[p] | 0] : 'gone'; }, [c5n, pa], G2L);
    say(!!c5 && cg5.every(x => x !== 'gone' && x[0] && x[1] === 1 && x[2] && x[3] === 'kneel' && x[4] === c5.kc), '1.12 s5 수갑: 손님 화면에서도 무릎 꿇린 모습 · 같은 표 ' + JSON.stringify(cg5));
    // 갈고리: 트인 쪽 3 m → 1 · 방장이 손님의 새 자리를 봄
    const pl5 = await ev(A, () => {
      const m = G.story5.me, a = G.story5.net.ad('foot'), p0 = m.p.slice(), e = [p0[0], p0[1] + 1, p0[2]];
      for (let i = 0; i < 32; i++) {
        const ang = i / 32 * Math.PI * 2, d = [Math.sin(ang), 0, Math.cos(ang)];
        if (a.solid(e, d, 6) < 5.9 || a.solid([e[0], e[1] - .7, e[2]], d, 6) < 5.9) continue;
        const q = [p0[0] + d[0] * 3, p0[1], p0[2] + d[2] * 3]; let k = 0, n = 0; for (; n < 40 && !k; n++) k = a.pull(q, .05);
        return [k, n, +Math.hypot(m.p[0] - q[0], m.p[2] - q[2]).toFixed(2), m.p.map(v => +v.toFixed(2))];
      }
      return null;
    });
    for (let i = 0; i < 4; i++) { await round(2, G2L); await sleep(80); }
    const hp5 = await ev(H, p => { const r = G.coop.D.RP.get(p); return r ? r.p.map(v => +v.toFixed(2)) : null; }, pa);
    say(!!pl5 && pl5[0] === 1 && pl5[2] <= .81 && !!hp5 && Math.hypot(hp5[0] - pl5[3][0], hp5[2] - pl5[3][2]) < .6, '1.12 s5 갈고리: 트인 쪽 도착 · 방장이 새 자리를 봄 ' + JSON.stringify([pl5, hp5]));
    await ev(A, o => { const m = G.story5.me; m.p = o[0]; m.yaw = o[1]; m.pit = o[2]; }, ap5); for (let i = 0; i < 4; i++) { await round(2, G2L); await sleep(60); }
    const ms = await ev(H, () => G.coop.mates5().map(m => m.pid).sort().join());
    await ev(A, () => { G.story5.S.inv = 0; });
    const p0 = await all(() => [G.story5.S.plate, G.story5.D.pl.n], undefined, G2L);
    await ev(H, p => G.coop.x5('d5', { k: 'b', dm: 10 }, p), pa);
    const p1 = await until(async () => { const r = await all(() => [G.story5.S.plate, G.story5.D.pl.n], undefined, G2L); return r[0][1] > p0[0][1] && r; }, 5000);
    say(/^\d+,\d+$/.test(ms) && !!p1 && p1[0][0] < p0[0][0] && p1[1][1] === p0[1][1], 's5 적 총탄 → 그 손님만 피해 (손님의 hurt · 방장이 노리는 손님 ' + ms + ') ' + JSON.stringify([p0, p1]));
    const rs = await until(async () => { const r = await ev(A, () => G.story5.D.pl.n); return r > p1[0][1] && r; }, 20000, 4);
    const dg5 = rs ? '' : ' ' + JSON.stringify(await ev(H, p => { const r = G.coop.D.RP.get(p), S = G.story5; return { r: r && [r.p.map(v => +v.toFixed(1)), r.dead, r.eh, r.cr], m5: G.coop.mates5().map(m => m.pid), ph: S.S.ph || S.S.mode, E: [...S.E2, ...S.EX].filter(e => !e.P.dead).slice(0, 12).map(e => [e.nid, e.hench ? 1 : 0, +Math.hypot(e.P.p[0] - r.p[0], e.P.p[2] - r.p[2]).toFixed(1), e.vis ? 1 : 0, e.lw, e.st || e.s || e.mode || '', e.P.M ? 1 : 0]) }; }, pa));// 실패 때만: 방장 적의 상태
    say(!!rs, 's5 방장의 적이 손님 A 를 쏨 (A 피격 수 ' + p1[0][1] + ' → ' + rs + ')' + dg5);
    await ev(A, () => { G.story5.S.inv = 1e9; });// 1.11 바닥 총: 방장만 굴림 → 'l5' 모두 같은 총 (번호 · 자리) · 손님은 굴리지 않음 · 손님 A [E] → 'p5' → 방장 확인 → 'q5' 모두 치움 · A 만 가짐
    await all(() => { window.__dr = G.diff.drop; G.diff.drop = 1; });// 손님도 1: 손님이 굴리면 반드시 보임
    const hd0 = await ev(H, () => [...G.story5.net.HD5.keys()]);
    const nl0 = await all(() => G.arms.drops.list.filter(it => !it.n5).length, undefined, G2L);
    const tl = await ev(A, () => { const e = [...G.story5.net.PXM.values()].find(e => !e.P.dead && !e.kd && !e.hench); return e ? [e.nid, G.story5.net.ad('foot').onHit(e.P, 'head', 40)] : null; });
    const ld = tl && await until(() => ev(H, h0 => { const q = [...G.story5.net.HD5].find(([i]) => !h0.includes(i)); return !!q && G.arms.drops.list.includes(q[1]) && [q[0], q[1].id, q[1].p.map(v => +v.toFixed(2))]; }, hd0), 8000);
    const gl = ld && await until(async () => { const r = await all(i => { const q = G.story5.net.SD5.get(i); return q && q.it && G.arms.drops.list.includes(q.it) ? [q.it.id, q.it.p.map(v => +v.toFixed(2))] : null; }, ld[0], G2L); return r.every(Boolean) && r; }, 6000);
    await round(10);
    const nl1 = await all(() => G.arms.drops.list.filter(it => !it.n5).length, undefined, G2L);
    say(!!ld && ld[1] === 'akm' && !!gl && gl.every(g => g[0] === ld[1] && Math.hypot(g[1][0] - ld[2][0], g[1][1] - ld[2][1], g[1][2] - ld[2][2]) < .05) && nl1.every((n, i) => n === nl0[i]), 's5 바닥 총: 방장만 굴림 → 모두 같은 총 · 자리 (손님 굴림 없음) ' + JSON.stringify({ tl, ld, gl, nl0, nl1 }));
    const dp = ld && ld[2], did = ld && ld[0];
    dp && await ev(A, p => { const m = G.story5.me; m.p = [p[0] + .3, p[1], p[2]]; }, dp);
    const near = dp && await until(() => ev(H, ([pid, p]) => { const m = G.coop.mates5().find(m => m.pid === pid); return !!m && Math.hypot(m.p[0] - p[0], m.p[2] - p[2]) < 1.5; }, [pa, dp]), 6000);
    const inv0 = await all(() => G.arms.inv.slot.includes('akm'));
    const pk = near && await until(async () => {
      await ev(A, () => { G.keys.KeyE = true; }); await step(A, 2); await ev(A, () => { G.keys.KeyE = false; });
      const r = await all(i => { const n = G.story5.net; return { h: n.HD5.has(i), s: n.SD5.has(i), f: G.arms.drops.list.some(it => it.n5 === i), akm: G.arms.inv.slot.includes('akm') }; }, did);
      return r.every(x => !x.h && !x.s && !x.f) && r[1].akm && r;
    }, 10000);
    await ev(A, () => { G.keys.KeyE = false; });
    await all(() => { G.diff.drop = window.__dr; });
    const dpk = pk ? '' : ' ' + JSON.stringify(await ev(A, i => { const a = G.arms, n = a.drops.near, it = a.drops.list.find(x => x.n5 === i), m = G.story5.me, al = a.A && a.A.allow(); return { me: m.p.map(v => +v.toFixed(2)), it: it && [it.id, it.p.map(v => +v.toFixed(2)), it.seen], near: n && [n.id, n.n5, n.u ? 1 : 0], ut: a.drops.ut.map(x => [x.id, +Math.hypot(x.p[0] - m.p[0], x.p[2] - m.p[2]).toFixed(1)]).filter(x => x[1] < 2), al: al && [al.use, al.free], busy: !!(a.A && a.A.busyE && a.A.busyE()), cur: a.cur, slot: a.inv.slot }; }, did));// 실패 때만
    say(!!pk && !inv0[1] && !pk[0].akm && !pk[2].akm, 's5 바닥 총: 손님 A [E] → 방장 확인 → 모두 치움 · A 만 가짐 ' + JSON.stringify({ near, inv0, pk }) + dpk);
    // 1.12 끝에서 끝까지 (스토리 5 걸어서 전투 · 손님 A 의 진짜 무기 엔진): 주먹 · 수갑 · 화염병 (h5) · 갈고리 → 방장 판정 (적이 A 를 쏘는 시험 · 바닥 총 시험 뒤 — 적 · A 자리를 흩뜨리지 않게)
    await armsE2E(H, A, B, 's5', { punch: 1, cuff: 1, molo: 1, hook: 1 });
    // 손님 쓰러짐: 방장 판은 그대로 · 10초 뒤 방장 곁에서 다시 (방탄판 100 · 3초 무적)
    await ev(A, () => { const S = G.story5.S; S.inv = 0; S.plate = 0; S.spare = 0; S.body = 1; S.hcd = 0; G.story5.hurt(5); });
    await round(30); await sleep(150); await round(2);// 방장: A 의 입력(쓰러짐)이 온 뒤의 프레임
    const dw = await ev(A, () => { const d = document.getElementById('s5d'), b = d && d.querySelector('button'), s = d && d.querySelectorAll('small')[1]; return { dead: G.story5.S.dead, card: d && d.style.display, btn: b && b.style.display, txt: s && s.textContent }; });
    const hd = await ev(H, p => ({ dead: G.story5.S.dead, beat: G.story5.S.beat, m: G.coop.mates5().some(m => m.pid === p) }), pa);
    say(dw.dead === 1 && dw.card === 'grid' && dw.btn === 'none' && /초 뒤 집결지에서 다시/.test(dw.txt) && !hd.dead && !hd.m, 's5 손님 쓰러짐: 방장 판 그대로 · 다시 하기 대신 집결지 초읽기 ' + JSON.stringify([dw, hd]));
    const up = await until(async () => { const r = await ev(A, () => { const S = G.story5.S; return !S.dead && { plate: S.plate, inv: +(S.inv - S.t).toFixed(1), card: document.getElementById('s5d').style.display, p: G.story5.me.p.slice() }; }); return r; }, 30000, 8);
    const hp = await ev(H, () => G.story5.me.p.slice());
    say(!!up && up.plate === 100 && up.inv > 0 && up.card === 'none' && Math.hypot(up.p[0] - hp[0], up.p[2] - hp[2]) < 4, 's5 손님 10초 뒤 방장 곁에서 다시 ' + JSON.stringify(up && { plate: up.plate, inv: up.inv, card: up.card, d: +Math.hypot(up.p[0] - hp[0], up.p[2] - hp[2]).toFixed(1) }));
    await ev(A, () => { G.story5.S.inv = 1e9; });
    // 1번째 전투 (헬기 문 M134): 같은 적 · 손님 명중 → 방장 kill1 (그 손님 몫 · 처치 수 같음)
    await ev(H, () => G.coop.test.jump('b1'));
    const j1 = await until(async () => { const r = await all(() => G.story5.S.beat); return r.every(x => x === 'b1') && r; }, 15000);
    await all(() => { G.story5.S.inv = 1e9; });
    await until(() => ev(H, () => G.story5.E.filter(e => !e.P.dead && e.nid).length >= 4), 30000);
    await sleep(150); for (let i = 0; i < 8; i++) { await round(4, G2L); await sleep(60); }
    const h1 = await ev(H, () => G.story5.E.filter(e => !e.P.dead).map(e => [e.nid, e.P.p[0], e.P.p[2]]));
    const g1 = await all(() => [...G.story5.net.PXM].filter(([, e]) => !e.P.dead && !e.kd && G.story5.E.includes(e)).map(([n, e]) => [n, e.P.p[0], e.P.p[2], e.P.vis ? 1 : 0]), undefined, G2L);
    const s1 = g1.map(L => { let ok = 0; for (const h of h1) { const g = L.find(x => x[0] === h[0]); g && Math.hypot(g[1] - h[1], g[2] - h[2]) < 1 && ok++; } return [L.length, ok, L.filter(x => x[3]).length]; });
    const n1 = await all(() => [G.story5.S.b1.n, G.story5.E.filter(e => !e.px).length], undefined, G2L);
    say(!!j1 && h1.length >= 4 && s1.every(x => x[0] === h1.length && x[1] === h1.length) && n1.every(x => x[0] === 0 && x[1] === 0), 's5 1번째 전투: 같은 적 (수 · 자리 · 손님 나오기 없음) — 방장 ' + h1.length + ' · 손님 [수, 맞음, 보임] ' + JSON.stringify([s1, n1]));
    const kb0 = await all(p => [G.coop.kc[p] | 0, G.story5.S.b1.kills], pa);
    const t1 = await ev(A, () => { const b = G.story5.net.body().p, e = [...G.story5.net.PXM.values()].find(e => !e.P.dead && !e.kd && G.story5.E.includes(e) && Math.hypot(e.P.p[0] - b[0], e.P.p[1] - b[1], e.P.p[2] - b[2]) < 140); return e ? [e.nid, G.story5.net.ad('b1').onHit(e.P, 'body', 2000)] : null; });
    const kb = t1 && await until(async () => { const h = await ev(H, ([n, p]) => { const e = G.story5.E.find(x => x.nid === n); return { dead: !e || e.P.dead, kc: G.coop.kc[p] | 0, k: G.story5.S.b1.kills }; }, [t1[0], pa]); return h.dead && h.kc > kb0[0][0] && h; }, 6000);
    await round(6); await sleep(100); await round(6);
    const gb = await all(([n, p]) => { const e = G.story5.net.PXM.get(n); return { dead: !!(e && e.P.dead), kc: G.coop.kc[p] | 0, k: G.story5.S.b1.kills }; }, [t1 && t1[0], pa], G2L);
    const hk = await ev(H, () => G.story5.S.b1.kills);
    say(!!t1 && t1[1] === 1 && !!kb && gb.every((g, i) => g.dead && g.kc === kb0[i + 1][0] + 1 && g.k === hk), 's5 1번째 전투: 손님 명중 → 방장 처치 (그 손님 몫 · 숫자 같음) ' + JSON.stringify({ t1, kb, gb, hk }));
    const lg5 = async (L, on) => { await all(on => { if (on) { const o = G.coop.x5, n = G.story5.net, q = n.on; window.__x5L = []; window.__onL = []; window.__x5o = o; window.__ono = q; G.coop.x5 = (t, m, p) => { __x5L.push([t, m, p]); return o(t, m, p); }; n.on = (t, m) => { t === 'd5' && __onL.push(m); return q(t, m); }; } else if (window.__x5o) { G.coop.x5 = __x5o; G.story5.net.on = __ono; window.__x5o = null; } }, on, L); };// 시험: 방장이 보낸 · 손님이 받은 'd5' 기록
    const gun = await until(() => ev(A, () => G.story5.S.cm === 'gun' && G.story5.S.mode === 'gun'), 10000);// 1.11 적 로켓: 방장이 쓰러져 있어도 → 손님 A 의 헬기 문 가까이에서 터지면 A 피해 (r5 → 'd5' 18+ · 방장 문과 무관)
    await lg5(P3, 1);
    await ev(H, () => { G.story5.S.dead = 1; });
    const rn0 = await ev(A, () => G.story5.D.pl.n);
    const rq = await ev(H, pid => { const r = G.coop.D.RP.get(pid); if (!r || !Array.isArray(r.p)) return null; const tg = [r.p[0], r.p[1] + .75, r.p[2]], ad = G.story5.net.ad('b1'); let o = null; for (let k = 0; k < 16 && !o; k++) { const a = k * Math.PI / 8, d = [Math.sin(a) * .9, -.42, Math.cos(a) * .9], l = Math.hypot(...d), u = d.map(v => v / l); ad.solid(tg, u, 30) >= 29.5 && (o = tg.map((v, i) => v + u[i] * 30)); } if (!o) return null; const n0 = G.hazard.D.rocket; G.story5.net.rk(o, tg); return [tg.map(v => +v.toFixed(1)), G.hazard.D.rocket - n0]; }, pa);
    await ev(A, () => { const S = G.story5.S; S.inv = 0; S.hcd = 0; S.plate = 100; S.body = 0; });// 쏜 뒤에 풂 (날아오는 동안의 총탄은 방탄판이 받음)
    const rk = rq && await until(async () => { const h = await ev(H, pid => __x5L.filter(([t, m, p]) => t === 'd5' && p === pid && m.k === 'b' && m.dm >= 18).length, pa), g = await ev(A, () => [__onL.filter(m => m.k === 'b' && m.dm >= 18).length, G.story5.D.pl.n]); return h > 0 && g[0] > 0 && g[1] > rn0 && [h, g, rn0]; }, 8000);
    const rd = !rk && await ev(H, pid => ({ d5: __x5L.filter(x => x[0] === 'd5').map(x => [x[2], x[1].k, x[1].dm]).slice(-8), m: G.coop.mates5().map(m => m.pid), hz: G.hazard.D, rp: (G.coop.D.RP.get(pid) || {}).p }), pa);
    await ev(H, () => { G.story5.S.dead = 0; });
    await ev(A, () => { const S = G.story5.S; S.inv = 1e9; S.plate = 100; S.body = 0; });
    await lg5(P3, 0);
    say(!!gun && !!rq && rq[1] === 1 && !!rk, 's5 적 로켓: 방장이 쓰러져 있어도 → 손님 A 의 헬기 문 피해 (r5 · 방장 피해 없음) ' + JSON.stringify({ rq, rk, rd }));
    const same5 = async (b, need, ids = []) => {// 1.11 같은 적: 증원군 (b1b) · 옥상 · 집무실 복도 (c2) · 리옥선의 부하 (b3 — 64001 · 64002)
      await ev(H, b => G.coop.test.jump(b), b);
      const jb = await until(async () => { const r = await all(() => G.story5.S.beat); return r.every(x => x === b) && r; }, 15000);
      await all(() => { G.story5.S.inv = 1e9; });
      const hn = await until(() => ev(H, ([n, ids]) => { const L = [...G.story5.E, ...G.story5.E2, ...G.story5.EX].filter(e => !e.P.dead && e.nid); return L.length >= n && ids.every(i => L.some(e => e.nid === i)); }, [need, ids]), 60000);
      await sleep(150); for (let i = 0; i < 8; i++) { await round(4, G2L); await sleep(60); }
      const hh = await ev(H, () => [...G.story5.E, ...G.story5.E2, ...G.story5.EX].filter(e => !e.P.dead && e.nid).map(e => [e.nid, e.P.p[0], e.P.p[2]]));
      const gg = await all(() => [...G.story5.net.PXM].filter(([, e]) => !e.P.dead && !e.kd).map(([n, e]) => [n, e.P.p[0], e.P.p[2]]), undefined, G2L);
      const sm = gg.map(L => { let ok = 0, w = 0; for (const h of hh) { const g = L.find(x => x[0] === h[0]); if (g) { const d = Math.hypot(g[1] - h[1], g[2] - h[2]); w = Math.max(w, d); d < 1 && ok++; } } return [L.length, ok, +w.toFixed(2), ids.every(i => L.some(x => x[0] === i))]; });
      say(!!jb && !!hn && hh.length >= need && sm.every(x => x[0] === hh.length && x[1] === hh.length && x[3]), 's5 같은 적 (' + b + '): 손님 모습 수 · 자리 = 방장 — 방장 ' + hh.length + ' · 손님 [수, 맞음, 최대 m, 번호] ' + JSON.stringify(sm));
    };
    await same5('b1b', 3);
    await same5('rooftop', 2);
    // 확장 구간 (sweep · EX): 같은 적 · 손님 명중 → 방장 처치 · 구간 처치 수 같음
    await ev(H, () => G.coop.test.jump('sweep'));
    const jx = await until(async () => { const r = await all(() => G.story5.S.beat); return r.every(x => x === 'sweep') && r; }, 15000);
    await all(() => { G.story5.S.inv = 1e9; });
    const xl = await until(() => ev(H, () => G.story5.EX.filter(e => !e.P.dead && e.nid).length >= 2), 40000);
    await sleep(150); for (let i = 0; i < 8; i++) { await round(4, G2L); await sleep(60); }
    const hx = await ev(H, () => G.story5.EX.filter(e => !e.P.dead).map(e => [e.nid, e.P.p[0], e.P.p[2]]));
    const gx = await all(() => [...G.story5.net.PXM].filter(([, e]) => !e.P.dead && !e.kd && G.story5.EX.includes(e)).map(([n, e]) => [n, e.P.p[0], e.P.p[2]]), undefined, G2L);
    const sx = gx.map(L => { let ok = 0; for (const h of hx) { const g = L.find(x => x[0] === h[0]); g && Math.hypot(g[1] - h[1], g[2] - h[2]) < 1 && ok++; } return [L.length, ok]; });
    const ox = await all(() => G.story5.EX.filter(e => !e.px).length, undefined, G2L);
    const kx0 = await ev(H, p => G.coop.kc[p] | 0, pa);
    const tx = await ev(A, () => { const e = [...G.story5.net.PXM.values()].find(e => !e.P.dead && !e.kd && G.story5.EX.includes(e)); return e ? [e.nid, G.story5.net.ad('foot').onHit(e.P, 'head', 40)] : null; });
    const kx = tx && await until(async () => { const h = await ev(H, ([n, p]) => { const e = G.story5.EX.find(x => x.nid === n); return { dead: !e || e.P.dead, kc: G.coop.kc[p] | 0, xk: G.story5.XS.k }; }, [tx[0], pa]); return h.dead && h.kc > kx0 && h; }, 6000);
    await round(6); await sleep(100); await round(6);
    const hxk = await ev(H, () => G.story5.XS.k), gxk = await all(() => G.story5.XS.k, undefined, G2L);
    say(!!jx && !!xl && sx.every(x => x[0] === hx.length && x[1] === hx.length) && ox.every(n => n === 0) && !!kx && gxk.every(k => k === hxk), 's5 확장 구간 (sweep): 같은 적 · 손님 처치 → 방장 · 처치 수 같음 ' + JSON.stringify({ n: hx.length, sx, ox, tx, kx, hxk, gxk }));
    const pb = await ev(B, () => G.coop.pid);// 1.11 수류탄: 방장이 안 보여도 (쓰러짐) 손님을 본 적 → '봄' (vis5 · 마지막에 본 사람 = 손님) → 시야를 잃고 손님이 머물면 그 손님에게 → 터짐 → 그 손님 피해 ('d5' z)
    await until(() => ev(H, () => G.story5.EX.filter(e => !e.P.dead && e.nid && !e.nd && !(e.thr > 0) && e.st !== 'go').length > 0), 30000);
    const gq = await ev(H, () => { const ad = G.story5.net.ad('foot'); for (const e of G.story5.EX) { if (e.P.dead || !e.nid || e.nd || e.thr > 0 || e.st === 'go') continue; const p = e.P.p; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, d = [Math.sin(a), 0, Math.cos(a)]; if (ad.solid([p[0], p[1] + 1.5, p[2]], d, 11) >= 10.9 && ad.solid([p[0], p[1] + .4, p[2]], d, 11) >= 10.9) { const x = p[0] + d[0] * 9, z = p[2] + d[2] * 9, s = [d[2] * .9, -d[0] * .9]; return { nid: e.nid, p: p.slice(), T: [x, ad.ground(x, z), z], T2: [x + s[0], ad.ground(x + s[0], z + s[1]), z + s[1]] }; } } } return null; });
    gq && await ev(A, T => { G.story5.me.p = T.slice(); }, gq.T);
    gq && await ev(B, T => { G.story5.me.p = T.slice(); G.story5.S.inv = 1e9; }, gq.T2);
    await ev(H, () => { G.story5.S.dead = 1; });// 방장은 적에게 안 보임 (die 없이 — 카드 · 다시 하기 없음)
    const sw = gq && await until(() => ev(H, ([n, L]) => { const e = G.story5.EX.find(x => x.nid === n); return !!e && !e.P.dead && e.vis && L.includes(e.lw) && [e.lw, +G.story5.S.t.toFixed(1)]; }, [gq.nid, [pa, pb]]), 10000);
    for (let i = 0; sw && i < 30; i++) await round(4);// 손님이 5초 넘게 머묾 (방장 CP5)
    await lg5(P3, 1);
    const gn0 = await all(() => G.story5.D.pl.n, undefined, G2L);
    const ho = sw && await ev(H, ([n, p]) => { const e = G.story5.EX.find(x => x.nid === n); if (!e) return 0; Object.assign(e, { st: 'hold', t: 0, rt: null, nt: 0, bn: 0, ht: 1e9, rush: 0 }); e.P.p = p.slice(); window.__sp = G.diff.sup; G.diff.sup = 2; return 1; }, [gq.nid, gq.p]);// 그 적은 처음 자리 p 에 섬 (돌진 · 옮기기 없음) · 제압 사격 켬 (보통 = 2)
    const sv = ho && await until(() => ev(H, ([n, L]) => { const e = G.story5.EX.find(x => x.nid === n); return !!e && e.vis && L.includes(e.lw) && e.lw; }, [gq.nid, [pa, pb]]), 6000);// p 에서 손님을 다시 봄 (vis5 의 '봄' 갈래)
    const lq = sv && await ev(H, ([n, p]) => {// 가림 자리 Q: 손님 둘과 (40 m 안) 동료가 눈높이에서 안 보임 · 땅 높이 비슷 · 막힌 곳 아님 (먼저 p 에서 트인 길) → 그 적을 Q 로 (손님은 그대로 머묾)
      const e = G.story5.EX.find(x => x.nid === n), ad = G.story5.net.ad('foot'); if (!e) return null;
      const M = G.coop.mates5().map(m => [m.p[0], m.p[1] + m.eh - .1, m.p[2]]), A = G.story5.AX.filter(a => !a.P.dead).map(a => [a.P.p[0], a.P.p[1] + 1.25, a.P.p[2]]);
      const ln = (o, t) => { const d = [t[0] - o[0], t[1] - o[1], t[2] - o[2]], l = Math.hypot(...d) || 1; return [ad.solid(o, d.map(v => v / l), l), l]; }, hid = (x, y, z, g) => [1.1, 1.4, 1.75].every(h => { const [t, l] = ln([x, y + h, z], g); return t < l - .5; }), f = { y: 0, c: 0, o: 0, m: 0, a: 0 };
      for (const op of [1, 0]) for (const r of [2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 18, 21, 24, 27, 30]) for (let k = 0; k < 36; k++) {
        const a = k * Math.PI / 18, x = p[0] + Math.sin(a) * r, z = p[2] + Math.cos(a) * r, y = ad.ground(x, z);
        if (!(Math.abs(y - p[1]) < 1.2)) { f.y++; continue; } const c = ad.collide([x, y, z], .3); if (Math.hypot(c[0] - x, c[2] - z) > .05) { f.c++; continue; }
        if (op) { const [t0, l0] = ln([p[0], p[1] + 1, p[2]], [x, y + 1, z]); if (t0 < l0 - .05) { f.o++; continue; } }
        if (!M.every(g => hid(x, y, z, g))) { f.m++; continue; }
        if (!A.every(g => Math.hypot(g[0] - x, g[2] - z) > 42 || hid(x, y, z, g))) { f.a++; continue; }
        const v = !!e.vis, l1 = e.lost ?? -99; e.bn = 0; e.P.p = [x, y, z]; return { q: [x, y, z].map(v => +v.toFixed(1)), r, op, v, l1 };
      }
      return { q: null, f, M: M.map(g => g.map(v => +v.toFixed(1))), A: A.map(g => +Math.hypot(g[0] - p[0], g[2] - p[2]).toFixed(1)) };
    }, [gq.nid, gq.p]);
    const ls = lq && lq.q && await until(() => ev(H, ([n, l1]) => { const e = G.story5.EX.find(x => x.nid === n), S = G.story5.S, me = G.story5.me; if (!e || e.vis || !(e.lost > l1)) return null; const m = G.coop.mates5().find(m => m.pid === e.lw), g = m && [m.p[0], m.p[1] + m.eh - .1, m.p[2]], h = [me.p[0], me.p[1] + me.eh - .1, me.p[2]], d = (a, b) => +Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]).toFixed(2); return { lost: e.lost, lw: e.lw, lk: g && e.lkp ? d(e.lkp, g) : -1, lh: e.lkp ? d(e.lkp, h) : -1, dt: +(S.t - e.lost).toFixed(2) }; }, [gq.nid, lq.l1]), 4000);// 실제 scan → vis5 의 놓친 갈래: e.lost = 그때 · e.lkp = 마지막에 본 손님의 눈 (방장 눈 아님)
    const sp = ls && await until(() => ev(H, n => { const e = G.story5.EX.find(x => x.nid === n), S = G.story5.S; if (!e) return null; const dl = S.t - e.lost; return (e.sup === 1 || dl > 1.5) && { sup: e.sup | 0, sb: e.sb | 0, aim: e.sb > 0 ? e.P.aim === e.lkp : null, dl: +dl.toFixed(2), nd: e.nd | 0 }; }, gq.nid), 4000);// 제압 사격 (xSup): 놓친 자리 e.lkp 에 한 연사
    const bk = sp && await ev(H, ([n, p]) => { const e = G.story5.EX.find(x => x.nid === n), S = G.story5.S; if (!e) return null; e.P.p = p.slice(); e.scan = 1e9; e.tg = null; e.bn = 0; window.__nd = G.diff.nade; G.diff.nade = .01; return { nd: e.nd | 0, dl: +(S.t - e.lost).toFixed(2) }; }, [gq.nid, gq.p]);// 다시 트인 자리 p 로 (다시 보지 않음 — 수류탄이 막히지 않게) · 시각은 손대지 않음
    const gt = bk && !bk.nd && await until(() => ev(H, n => { const e = G.story5.EX.find(x => x.nid === n), S = G.story5.S; if (!e || e.nd !== 1) return null; return { nd: e.nd, ng: e.ng, thr: +(e.thr || 0).toFixed(2), lost: e.lost, dl: +(S.t - e.lost).toFixed(2), m: G.coop.mates5().map(m => [m.pid, +Math.hypot(m.p[0] - e.P.p[0], m.p[2] - e.P.p[2]).toFixed(1)]), st: e.st }; }, gq.nid), 8000);// 놓친 지 2초 (실제 시간) → 마지막에 본 손님에게 (nt5 · camp5)
    const gi = gt && gt.nd === 1 ? [pa, pb].indexOf(gt.ng) : -1;
    gi >= 0 && await ev(G2L[gi], () => { const S = G.story5.S; S.inv = 0; S.plate = 100; S.body = 0; });// 던진 뒤 그 손님만 무적 풂
    const gz = gi >= 0 && await until(async () => { const h = await ev(H, () => __x5L.filter(([t, m]) => t === 'd5' && m.k === 'z').map(x => x[2])), g = await all(() => [__onL.filter(m => m.k === 'z').length, G.story5.D.pl.n], undefined, G2L); return h.includes(gt.ng) && g[gi][0] > 0 && g[gi][1] > gn0[gi] && { h, g }; }, 12000);
    const gd = gi >= 0 && !gz && await ev(H, () => ({ d5: __x5L.filter(x => x[0] === 'd5').map(x => [x[2], x[1].k]).slice(-8), m: G.coop.mates5().map(m => m.pid), hz: G.hazard.D }));
    await ev(H, n => { G.story5.S.dead = 0; window.__nd !== undefined && (G.diff.nade = window.__nd); window.__sp !== undefined && (G.diff.sup = window.__sp); const e = G.story5.EX.find(x => x.nid === n); e && (e.scan = 0); }, gq && gq.nid);
    await all(() => { const S = G.story5.S; S.inv = 1e9; S.plate = 100; S.body = 0; }, undefined, G2L);
    await lg5(P3, 0);
    say(!!gq && !!sw && !!sv && !!lq && !!lq.q && lq.v && !!ls && ls.lk >= 0 && ls.lk < .3 && !!sp && sp.sup === 1 && !!gt && gt.dl >= 1.99 && gt.lost === ls.lost && gt.ng === ls.lw && gi >= 0 && !!gz, 's5 적 수류탄: 방장이 안 보여도 → 본 손님을 가림 뒤에서 놓침 (vis5 실제 갈래 · 놓친 자리 = 그 손님 눈 · 제압 사격) → 2초 뒤 그 손님에게 (nt5) → 그 손님 피해 (z5) ' + JSON.stringify({ gq: gq && gq.nid, sw, sv, lq, ls, sp, bk, gt, gz, gd }));
    await same5('c2', 2);
    await same5('b3', 2, [64001, 64002]);
    // 1.09 결말: 방장의 K7 결과 (e5) → 손님도 같은 결말 · 손님 혼자는 결정 못 함
    const gk = await ev(A, () => { G.story5.endPick('bad'); return G.story5.S.endK; });
    await ev(H, () => G.coop.e5('good')); await round(2); await sleep(200); await round(2);
    const ek = await until(async () => { const r = await all(() => G.story5.S.endK, undefined, [A, B]); return r.every(x => x === 'good') && r; }, 6000);
    say(gk === null && !!ek, 's5 결말: 방장 결과 → 손님 같은 결말 (손님 혼자 결정 없음) ' + JSON.stringify([gk, ek]));
    // 끝 → 모두 방으로 (스토리 5 = 마지막 온라인 이야기)
    await ev(H, () => G.coop.test.jump('end'));
    const eb = await until(async () => { const r = await all(() => G.story5.S.beat); return r.every(x => x === 'end') && r; }, 15000);
    say(!!eb, 's5 끝: 모두 end ' + JSON.stringify(eb));
    const back = await until(async () => { const r = await all(() => [G.lobby.scr, G.coop.play, G.story5.on]); return r.every(x => x[0] === 'room' && !x[1] && !x[2]) && r; }, 30000, 8);
    const rn5 = await ev(A, () => document.getElementById('nlt').innerText);
    say(!!back && !/다음 이야기는 다음 업데이트에서/.test(rn5), 's5 끝 카드 → 모두 방 (마지막 이야기 · 다음 이야기 알림 없음) ' + JSON.stringify(back));
    const nn = await all(() => __n); say(nn.every(x => x.big === 0), 's5 메시지 ≤ 1100 B (최대 ' + nn.map(x => x.dc) + ')');
    const en = await ev(B, () => document.getElementById('nl').innerText);
    say(!/[가-힣]/.test(en), 's5 영어: 한글 없음 ' + JSON.stringify(en).slice(0, 160));
    for (const p of P3) { const e = await errs(p); say(!e.length, 's5 오류 없음 ' + e.slice(0, 4).join(' | ')); }
    for (const p of P3) await p.context().close(); pages.length = 0;
  }
  // ── relay: 2.12.3 서로 다른 집 인터넷 — 직접 연결이 안 열리는 손님 (?netp2p=0) 은 신호 서버를 거쳐 감 · 진단 줄 · 실패 까닭 (H · A 는 직접 연결을 켜 둠 — NET_RELAY=1 이어도 섞인 방) ──
  if (want('relay')) {
    const dp = await new Promise(r => { const s = http.createServer().listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => r(q)); }); });// 닫힌 포트 = 신호 서버에 닿지 않음
    const qs = http.createServer(), wq = new (require(SIG + '/node_modules/ws').WebSocketServer)({ server: qs }); wq.on('connection', w => w.send('{"type":"OPEN"}'));// 대답 없는 신호 서버 (OPEN 만 · 아무것도 전하지 않음) = 방장 게임이 응답하지 않음
    await new Promise(r => qs.listen(0, '127.0.0.1', r)); const qp = qs.address().port;
    const H = await open('&netp2p=1', 71), E = await open(`&netsig=ws://127.0.0.1:${dp}/peerjs&netice=none`, 76, false), E2 = await open(`&lang=en&netsig=ws://127.0.0.1:${dp}/peerjs&netice=none`, 78, false);
    let LL = [H, E, E2];
    const round = async (n = 2) => { for (const p of LL) await step(p, n); await sleep(4); };
    const until = async (f, ms, n = 2) => { const e = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > e) return null; await round(n); } };
    const all = f => Promise.all(LL.map(p => ev(p, f)));
    const nl = p => ev(p, () => document.getElementById('nl').innerText.replace(/\n+/g, ' / '));
    const joinUI = async (p, c, menu) => { if (!menu) await p.click('#ov .mt'); await p.click('#nl [data-a=join]'); await p.fill('#nl input', c); await p.click('#nl [data-a=go]'); };
    const RO = () => (G.net.room.roster || []).map(x => x.cs + ':' + x.st + (x.rl ? ':rl' : '')).join(','), rost = () => ev(H, RO);
    const ids = L => Promise.all(L.map(p => ev(p, () => G.fps.E().filter(e => !e.P.dead).map(e => e.nid).sort((a, b) => a - b).join())));
    const shut = async (...L) => { for (const p of L) { await p.context().close(); pages.splice(pages.indexOf(p), 1); } };
    await H.click('#ov .mt'); await H.click('#nl [data-a=create]');
    const code = await until(() => ev(H, () => G.net.state === 'room' && G.lobby.scr === 'room' && G.net.code), 8000);
    say(/^[2-9A-HJKMNP-Z]{6}$/.test(code || ''), 'relay 방 만들기 ' + code);
    // 실패 까닭 ① 신호 서버에 닿지 않음 (E 한국어 · E2 영어)
    await joinUI(E, 'ABCDEF'); await joinUI(E2, 'ABCDEF');
    const et = await until(async () => { const t = await nl(E); return /신호 서버에 닿지 않습니다/.test(t) && t; }, 15000);
    say(!!et && /다른 인터넷\(휴대폰 핫스팟 등\)/.test(et) && /SIG pj✗ mq– ANS– P2P– RLY– · host 0 · srflx 0 · relay 0/.test(et) && (await ev(E, () => G.net.state)) === 'off', 'relay 실패 ① 신호 서버 없음 → 알림 · 진단 줄 SIG✗ ' + (et || await nl(E)).slice(0, 220));
    const et2 = await until(async () => { const t = await nl(E2); return /signaling server/.test(t) && t; }, 15000);
    say(!!et2 && /Can't reach the signaling server/.test(et2) && /school or office network/.test(et2) && /SIG pj✗ mq– ANS– P2P– RLY– · host 0 · srflx 0 · relay 0/.test(et2) && !/[가-힣]/.test(et2), 'relay 실패 ① 영어 · 한글 없음 ' + (et2 || await nl(E2)).slice(0, 220));
    const ee = [...await errs(E), ...await errs(E2)].filter(s => !/WebSocket connection to|ERR_CONNECTION_REFUSED/.test(s));
    say(!ee.length, 'relay 실패 ① 페이지 오류 없음 ' + ee.slice(0, 3).join(' | '));
    await shut(E, E2);
    // ② 직접 · 우회 모두 막힘 (F 한국어 · F2 영어 ?netp2p=0&netrelay=0 → 참가 시간 30초) · ③ 방장 게임이 응답하지 않음 (N 영어 · 대답 없는 신호 서버) — 셋 모두 같은 30초 안에
    const F = await open('&netp2p=0&netrelay=0', 77), F2 = await open('&lang=en&netp2p=0&netrelay=0', 79), N = await open(`&lang=en&netsig=ws://127.0.0.1:${qp}/peerjs&netice=none&netp2p=0`, 80, false);
    LL = [H, F, F2, N];
    const tf = Date.now(); await joinUI(F, code); await joinUI(F2, code); await joinUI(N, 'ABCDEF');
    const ft = await until(async () => { const t = await Promise.all([F, F2, N].map(nl)); return /모두 실패했습니다/.test(t[0]) && /relay connection failed/.test(t[1]) && /not answering/.test(t[2]) && t; }, 50000), fs = (Date.now() - tf) / 1000;
    const [f1, f2, f3] = ft || await Promise.all([F, F2, N].map(nl));
    say(!!ft && /직접 연결과 우회 연결 모두 실패했습니다/.test(f1) && /휴대폰 핫스팟/.test(f1) && /SIG pj✓ mq– ANS✓\(pj\) P2P✗ RLY– · host 0 · srflx 0 · relay 0/.test(f1) && fs > 28 && fs < 45, `relay 실패 ② 직접 · 우회 모두 막힘 → 알림 · 진단 줄 (${fs.toFixed(1)}초) ` + f1.slice(0, 240));
    say(/Both the direct and the relay connection failed/.test(f2) && /phone hotspot/.test(f2) && /SIG pj✓ mq– ANS✓\(pj\) P2P✗ RLY– · host 0 · srflx 0 · relay 0/.test(f2) && !/[가-힣]/.test(f2), 'relay 실패 ② 영어 · 한글 없음 ' + f2.slice(0, 240));
    say(/The host's game is not answering/.test(f3) && /still has the game open/.test(f3) && /SIG pj✓ mq– ANS✗ P2P– RLY– · host 0 · srflx 0 · relay 0/.test(f3) && !/[가-힣]/.test(f3), 'relay 실패 ③ 대답 없는 신호 서버 → 방장 게임이 응답하지 않음 · 영어 · ANS✗ ' + f3.slice(0, 240));
    const r1 = await until(async () => { const r = await rost(); return r === '알파:ok' && r; }, 5000);
    say(!!r1 && (await ev(H, () => G.net.peers().length)) === 0, 'relay 실패한 손님은 방장 참가자에서 빠짐 ' + (r1 || await rost()));
    const fe = [...await errs(F), ...await errs(F2), ...await errs(N)];
    say(!fe.length, 'relay 실패 ②③ 페이지 오류 없음 ' + fe.slice(0, 3).join(' | '));
    await shut(F, F2, N); wq.close(); qs.close();
    // 섞인 방: A 직접 · B 우회 (영어)
    const A = await open('&netp2p=1', 72), B = await open('&lang=en&netp2p=0', 73); LL = [H, A, B];
    await joinUI(A, code);
    const ra = await until(async () => (await rost()) === '알파:ok,브라보:ok', 15000);
    const tb = Date.now(); await joinUI(B, code);
    const rb = await until(async () => { const r = await all(RO); return r.every(x => x === '알파:ok,브라보:ok,찰리:ok:rl') && r; }, 30000), bs = (Date.now() - tb) / 1000;
    say(!!ra && !!rb && bs > 6 && bs < 16, `relay 참가: A 직접 · B 우회 (B ${bs.toFixed(1)}초 = 직접 연결을 7초 기다린 뒤) ` + JSON.stringify(rb || await all(RO)));
    const dg = await all(() => [G.net.mode, G.net.dline()]), hp = await ev(H, () => G.net.peers().map(p => p.pid + ':' + (p.rl ? 'rl' : 'p2p') + ':' + p.open).join());
    say(dg[0][0] === '' && dg[1][0] === 'p2p' && /^SIG pj✓ mq– ANS✓\(pj\) P2P✓ RLY– · host [1-9]/.test(dg[1][1]) && dg[2][0] === 'relay' && dg[2][1] === 'SIG pj✓ mq– ANS✓(pj) P2P✗ RLY✓ · host 0 · srflx 0 · relay 0' && hp === '1:p2p:1,2:rl:1', 'relay 진단: A 직접 · B 우회 · 방장 peers ' + JSON.stringify([dg, hp]));
    await until(async () => (await all(() => G.lobby.scr === 'room' && document.querySelectorAll('#nl li').length === 3)).every(Boolean), 5000);
    const tg = await all(() => [...document.querySelectorAll('#nl li')].map(l => l.innerText.replace(/\s+/g, ' ').trim()));
    const one = (L, re, who) => { const m = L.filter(s => re.test(s)); return m.length === 1 && who.test(m[0]); };
    say(one(tg[0], /우회/, /찰리/) && one(tg[1], /우회/, /찰리/) && one(tg[2], /Relay/, /Charlie/), 'relay 방 화면 꼬리표: 찰리 우회 (B 영어 Relay) ' + JSON.stringify(tg));
    const be = await nl(B); say(!/[가-힣]/.test(be), 'relay 영어 방 화면: 한글 없음 ' + be.slice(0, 160));
    // 우회 손님 C (델타): 나가기 → 다시 참가 (같은 자리) → 내보내기
    const C = await open('&netp2p=0', 74); LL = [H, A, B, C];
    await joinUI(C, code);
    const c1 = await until(async () => (await rost()) === '알파:ok,브라보:ok,찰리:ok:rl,델타:ok:rl' && (await ev(C, () => G.net.mode)) === 'relay', 30000);
    const tl = Date.now(); await C.click('#nl [data-a=leave]');
    const c2 = await until(async () => (await rost()) === '알파:ok,브라보:ok,찰리:ok:rl', 5000), ls = (Date.now() - tl) / 1000;
    say(!!c1 && !!c2 && ls < 3 && (await ev(C, () => G.net.state)) === 'off', `relay 나가기 (우회 손님 델타) → 방장이 바로 앎 (${ls.toFixed(1)}초) ` + await rost());
    await joinUI(C, code, true);
    const c3 = await until(async () => (await rost()) === '알파:ok,브라보:ok,찰리:ok:rl,델타:ok:rl', 30000);
    say(!!c3, 'relay 다시 참가 (우회 · 같은 자리 델타) ' + await rost());
    await H.click('#nl li button[data-a=kick][data-p="3"]');
    const ck = await until(async () => { const t = await nl(C); return (await ev(C, () => G.net.state)) === 'off' && /내보내졌습니다/.test(t) && t; }, 6000);
    const c4 = await until(async () => (await rost()) === '알파:ok,브라보:ok,찰리:ok:rl', 3000);
    say(!!ck && !!c4, 'relay 내보내기 (우회 손님) → 내보내졌습니다 · 방장 참가자 3명 ' + (ck || await nl(C)).slice(0, 120));
    // 우회 손님 X 가 창을 닫음 (pagehide → 'x') → 방장이 바로 앎 (직접 연결이 닫히는 것처럼)
    const X = await open('&netp2p=0', 81); LL = [H, A, B, X];
    await joinUI(X, code);
    const x1 = await until(async () => (await rost()) === '알파:ok,브라보:ok,찰리:ok:rl,델타:ok:rl' && (await ev(X, () => G.net.mode)) === 'relay', 30000);
    const tx0 = Date.now(); pages.splice(pages.indexOf(X), 1); await X.close({ runBeforeUnload: true }); LL = [H, A, B];
    const x2 = await until(async () => (await rost()) === '알파:ok,브라보:ok,찰리:ok:rl', 5000), xs = (Date.now() - tx0) / 1000;
    say(!!x1 && !!x2 && xs < 3, `relay 우회 손님 창 닫기 → 방장이 바로 앎 (pagehide 'x' · ${xs.toFixed(1)}초) ` + await rost()); try { await X.context().close(); } catch (e) { }
    LL = [H, A, B];
    // 전투: 사진 (방장 → B) · 입력 (B → 방장) · ctl (피해 · 핑) · 우회 속도
    await H.click('#nl [data-a=lv][data-v=normal]'); await round(2); await H.click('#nl [data-a=start]');
    const sg = await until(async () => (await all(() => G.story.S.on && G.coop.scope === 1 && G.lobby.scr === '')).every(Boolean), 20000, 4);
    await ev(H, () => G.coop.test.jump('fight'));
    const fo = await until(async () => (await all(() => G.fps.on && G.coop.D.K.H !== undefined)).every(Boolean), 20000, 4);
    const sm = await until(async () => { const r = await ids(LL); return r[0] && r[0].split(',').length >= 3 && r[1] === r[0] && r[2] === r[0] && r; }, 25000, 4);
    say(!!sg && !!fo && !!sm, 'relay 전투: 모두 시작 · B (우회) 도 같은 적 번호 = 사진이 옴 ' + JSON.stringify(sm));
    await round(4); const bp = await ev(B, () => G.fps.pl.p.map(v => +v.toFixed(2))); await sleep(500);
    const hr = await ev(H, () => { const r = G.coop.D.RP.get(2); return r && r.p.map(v => +v.toFixed(2)); });
    say(!!hr && Math.hypot(hr[0] - bp[0], hr[2] - bp[2]) < .3, 'relay 입력: 방장이 B (우회) 자리를 봄 ' + JSON.stringify([bp, hr]));
    const p0 = await ev(B, () => G.fps.S.plate); await ev(H, () => G.coop.test.shoot(2, 10)); await sleep(400); await round(1);
    const p1 = await ev(B, () => G.fps.S.plate), rtb = await ev(B, () => G.net.rtt(0));
    say(Math.abs((p0 - p1) - 12) < .6 && rtb > 0, `relay ctl: 방장 총탄 피해 → B 방탄판 ${p0.toFixed(1)} → ${p1.toFixed(1)} · B 핑 ${rtb.toFixed(1)} ms`);
    await ev(H, () => { window.__ib = 0; G.net.onSnap((b, pid) => { pid === 2 && __ib++; }); });
    const s0 = await ev(H, () => G.net.peers().find(p => p.pid === 2).rs), tr = Date.now(); await sleep(3000);
    const s1 = await ev(H, () => [G.net.peers().find(p => p.pid === 2).rs, __ib]), dtr = (Date.now() - tr) / 1000, sr = (s1[0] - s0) / dtr, ir = s1[1] / dtr;
    say(sr <= 15.5 && sr >= 4 && ir <= 15.5 && ir >= 4, `relay 우회 속도 (≤ 15묶음/초 · 펌프는 20번/초): 방장 → B 사진 ${sr.toFixed(1)}/초 · B → 방장 입력 ${ir.toFixed(1)}/초`);
    // 늦게 참가 (우회 D · 델타 자리)
    const D = await open('&netp2p=0', 75); LL = [H, A, B, D];
    await joinUI(D, code);
    const lb = await until(() => ev(H, () => !![...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기')), 15000, 4);
    lb && await ev(H, () => [...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기').click());
    const lj = await until(() => ev(D, () => G.fps.on && G.coop.play && G.net.mode === 'relay' && G.net.dline()), 40000, 4);
    let di = []; for (let i = 0; i < 60; i++) { di = await ids([H, D]); if (di[0] && di[0] === di[1]) break; await round(2); await sleep(30); }
    const hp2 = await ev(H, () => G.net.peers().map(p => p.pid + ':' + (p.rl ? 'rl' : 'p2p')).join());
    say(!!lb && !!lj && /^SIG pj✓ mq– ANS✓\(pj\) P2P✗ RLY✓/.test(lj) && !!di[0] && di[0] === di[1] && hp2 === '1:p2p,2:rl,3:rl', 'relay 늦게 참가 (우회): 참가 요청 → 들어오게 하기 → 지금 전투 · 같은 적 ' + JSON.stringify([lj, di, hp2]));
    const nn = await all(() => [__n.big, __n.wm, __n.rf, __n.dc, G.net.D.wsMax]);
    say(nn.every(x => x[0] === 0 && x[1] <= 4096 && x[4] <= 4096) && nn[0][2] > 0 && nn[2][2] > 0 && nn[3][2] > 0 && nn[1][2] === 0, 'relay 신호 소켓 한 통 ≤ 4 KB · 속 메시지 ≤ 1100 B · 직접 손님 A 는 우회 0 [big · 소켓 최대 · 우회 통 · 메시지 최대 · D.wsMax] ' + JSON.stringify(nn));
    // 우회 손님 D 가 말없이 사라짐 (앱이 죽음 · pagehide 없음): 4초 뒤 '연결 끊김' → D 에게는 사진을 보내지 않음 (공개 신호 서버를 아낌) · B 는 그대로
    await shut(D); LL = [H, A, B];
    const lo = await until(() => ev(H, () => (G.net.peers().find(p => p.pid === 3) || {}).st === 'lost'), 15000, 2);
    const z0 = await ev(H, () => [G.net.peers().find(p => p.pid === 3).rs, G.net.peers().find(p => p.pid === 2).rs]); for (let i = 0; i < 30; i++) { await round(1); await sleep(100); }
    const z1 = await ev(H, () => { const p = G.net.peers().find(p => p.pid === 3); return p ? [p.rs, G.net.peers().find(p => p.pid === 2).rs, p.st] : null; });
    say(!!lo && !!z1 && z1[0] === z0[0] && z1[1] > z0[1], 'relay 우회 손님이 말없이 사라짐 → 연결 끊김 → 그 손님에게 사진 멈춤 · B 는 그대로 ' + JSON.stringify([z0, z1]));
    // 방장이 닫음 → 직접 · 우회 손님 모두 · 그 방에 다시 참가 → 방을 찾을 수 없음 (진단 줄)
    await Promise.all([A, B].map(p => ev(p, () => { window.__cw = ''; G.net.on('closed', w => { __cw = w; }); })));
    const tc = Date.now(); await ev(H, () => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 80 ? 4000 : ms, ...a); try { G.net.leave('leave'); } finally { window.setTimeout = st; } });// 방장 신호 소켓을 4초 더 열어 둠 (보통 80ms — 그 사이에 온 참가 제안)
    await joinUI(C, code, true); LL = [A, B, C];
    const cc = await until(async () => { const t = await nl(C); return /방장이 방을 닫았습니다/.test(t) && t; }, 3500);
    say(!!cc && !/SIG/.test(cc) && Date.now() - tc < 4000, 'relay 방장이 막 나간 방 (옛 신호 소켓) → 참가 제안에 방이 닫힘 · 방장이 방을 닫았습니다 ' + (cc || await nl(C)).slice(0, 120));
    const hc = await until(async () => { const r = await Promise.all([A, B].map(p => ev(p, () => __cw === 'close' && G.net.state === 'off' && document.getElementById('nl').innerText))); return r.every(t => t && /방장이 방을 닫았습니다|The host closed the room/.test(t)) && r; }, 8000);
    say(!!hc, 'relay 방장이 닫음 → A (직접) · B (우회) 모두 알림 ' + JSON.stringify(hc && hc.map(t => t.split('\n').slice(0, 2).join(' / '))));
    LL = [C]; while (Date.now() - tc < 5000) await round(2); await joinUI(C, code, true);// 방장 소켓이 서버에서 사라진 뒤
    const cn = await until(async () => { const t = await nl(C); return /방을 찾을 수 없습니다/.test(t) && t; }, 15000);
    say(!!cn && /SIG pj✓ mq– ANS– P2P– RLY– · host 0/.test(cn), 'relay 사라진 방 → 방을 찾을 수 없습니다 · 진단 줄 ' + (cn || await nl(C)).slice(0, 160));
    const be2 = await nl(B); say(!/[가-힣]/.test(be2), 'relay 영어 알림: 한글 없음 ' + be2.slice(0, 120));
    for (const p of [H, A, B, C]) { const e = await errs(p); say(!e.length, 'relay 오류 없음 ' + e.slice(0, 3).join(' | ')); }
    for (const p of pages) await p.context().close(); pages.length = 0;
  }
  if (want('mq')) {// 2.12.4 신호 길 여럿 ('방장 게임이 응답하지 않아요' 고침): 로컬 MQTT 중개 서버 (SKW_MQ) · PeerJS 가 방장에게 아무것도 전하지 않음 → MQTT 로 참가 · MQTT 없음 → PeerJS 그대로 · 좀비 방장 소켓 → 자기 확인 · 같은 제안 → 손님 하나 · 옛 게임 (2.12.3) 과 함께 · MQTT 우회 · 방장 신호 길 한 줄 (한국어 · 영어)
    let MQ = null, MQ2 = null;
    try { MQ = await require('./mqsrv.js')(process.env.SKW_MQ); MQ2 = await require('./mqsrv.js')(process.env.SKW_MQ); } catch (e) { say(false, 'mq 로컬 MQTT 중개 서버 (SKW_MQ=<aedes · ws 폴더>) ' + e.message); }
    if (MQ && MQ2) {
      const M = `&netmq=${MQ.url}&netp2p=1`, dp = await new Promise(r => { const s = http.createServer().listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => r(q)); }); });// dp: 닫힌 포트 = MQTT 중개 서버에 닿지 않음
      const MD = `&netmq=ws://127.0.0.1:${dp}/mqtt&netp2p=1`;
      let LL = [];
      const round = async (n = 1) => { for (const p of LL) await step(p, n); await sleep(30); };
      const until = async (f, ms) => { const e = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > e) return null; await round(); } };
      const nl = p => ev(p, () => document.getElementById('nl').innerText.replace(/\n+/g, ' / '));
      const joinUI = async (p, c) => { await p.click('#ov .mt'); await p.click('#nl [data-a=join]'); await p.fill('#nl input', c); await p.click('#nl [data-a=go]'); };
      const mkUI = async p => { await p.click('#ov .mt'); await p.click('#nl [data-a=create]'); return until(() => ev(p, () => G.net.state === 'room' && G.lobby.scr === 'room' && G.net.code), 10000); };
      const RO = () => (G.net.room.roster || []).map(x => x.cs + ':' + x.st + (x.rl ? ':rl' : '')).join(',');
      const inRoom = (p, n) => until(() => ev(p, n => G.net.state === 'room' && (G.net.room.roster || []).length === n && G.net.dline(), n), 35000);
      const shut = async (...L) => { for (const p of L) { LL = LL.filter(q => q !== p); const i = pages.indexOf(p); i >= 0 && pages.splice(i, 1); try { await p.context().close(); } catch (e) { } } };
      const dg = p => ev(p, () => G.net.diag());
      const ok = async (L, tag) => { for (const p of L) { const e = (await errs(p)).filter(s => !/WebSocket connection to|ERR_CONNECTION_REFUSED|net::ERR/.test(s)); say(!e.length, tag + ' 오류 없음 ' + e.slice(0, 3).join(' | ')); } };
      // (a) PeerJS 서버는 방장 소켓에 OFFER 를 넘기지만 방장 게임에 닿지 않음 (?netbh=pj — 소켓은 열린 채 · EXPIRE 없음 = 실제 신고 'SIG✓ ANS✗') → 손님은 MQTT 로 참가 (한국어 A · 영어 A2)
      const H = await open(M + '&netbh=pj', 91), A = await open(M, 92), A2 = await open(M + '&lang=en', 93); LL = [H, A, A2];
      const code = await mkUI(H);
      const ta = Date.now(); await joinUI(A, code); const ja = await inRoom(A, 2), sa = (Date.now() - ta) / 1000;
      await joinUI(A2, code); const ja2 = await inRoom(A2, 3);
      const hd = await dg(H), a2t = await nl(A2);
      say(!!ja && /^SIG pj✓ mq✓ ANS✓\(mq\) P2P✓ RLY–/.test(ja) && sa < 10 && !!ja2 && /ANS✓\(mq\)/.test(ja2) && hd.oin === 2 && (await ev(H, RO)) === '알파:ok,브라보:ok,찰리:ok', `mq (a) PeerJS 가 방장에게 아무것도 전하지 않음 → MQTT 로 참가 (A ${sa.toFixed(1)}초 · 영어 A2) · 방장 in ${hd.oin} ` + JSON.stringify([ja, ja2]));
      say(!/[가-힣]/.test(a2t) && /Waiting for the host/.test(a2t), 'mq (a) 영어 방 화면 한글 없음 ' + a2t.slice(0, 140));
      const hl = await ev(H, () => / · in 2$/.test(G.net.dline()) && document.querySelector('#nl p.hs').style.display === 'none');
      say(hl, 'mq (a) 방장 진단 줄 끝 in 2 (받은 제안) · 신호 길 한 줄 숨김 ' + await ev(H, () => G.net.dline()));
      // (d) 같은 제안: 손님 D 가 처음 ANSWER 를 버림 → 4초 뒤 같은 제안 (같은 연결 번호) → 방장은 저장한 답을 다시 · 손님은 하나 · RTCPeerConnection 하나
      const D = await open(M, 94); LL = [H, A, A2, D]; await ev(D, () => G.net.T.drop('ANSWER', 1));
      const pc0 = await ev(H, () => __n.pc), td = Date.now(); await joinUI(D, code); const jd = await inRoom(D, 4), sd = (Date.now() - td) / 1000;
      const [hd2, dd2, pc1] = [await dg(H), await dg(D), await ev(H, () => __n.pc)];
      say(!!jd && sd > 3.5 && sd < 12 && dd2.ors >= 1 && hd2.odup >= 1 && hd2.oin === 3 && pc1 - pc0 === 1 && (await ev(H, () => G.net.peers().length)) === 3, `mq (d) 같은 제안 다시 → 저장한 답 · 손님 하나 (${sd.toFixed(1)}초 · 손님 ors ${dd2.ors} · 방장 odup ${hd2.odup} · in ${hd2.oin} · 새 pc ${pc1 - pc0})`);
      await ok([H, A, A2, D], 'mq (a)(d)'); await shut(H, A, A2, D);
      // (b) MQTT 중개 서버에 닿지 않음 → PeerJS 그대로 · (c) 방장 PeerJS 소켓이 좀비 (서버는 넘기는데 방장에게 안 옴) → 자기 확인이 잡아 다시 연결 → 다음 손님 참가
      const H2 = await open(MD, 95), B = await open(MD, 96); LL = [H2, B];
      const code2 = await mkUI(H2); await joinUI(B, code2); const jb = await inRoom(B, 2);
      say(!!jb && /^SIG pj✓ mq✗ ANS✓\(pj\) P2P✓ RLY–/.test(jb), 'mq (b) MQTT 없음 → PeerJS 로 참가 ' + jb);
      const sp = await until(() => ev(H2, () => { const h = G.net.diag().hs; return h && h[0].sp >= 0 ? 'sp' + h[0].sp : ''; }), 15000);
      await ev(H2, () => G.net.T.zombie('pj'));
      const C = await open(MD, 97); LL = [H2, B, C];
      const tc = Date.now(); await joinUI(C, code2); const jc = await inRoom(C, 3), sc = (Date.now() - tc) / 1000, hc = await dg(H2), cc = await dg(C);
      say(!!sp && !!jc && sc < 25 && hc.rd >= 1 && hc.spm >= 1 && cc.ors >= 1, `mq (c) 좀비 방장 소켓 → 자기 확인 놓침 → 다시 연결 → 손님 C 참가 (${sc.toFixed(1)}초 · 방장 rd ${hc.rd} · spm ${hc.spm} · C ors ${cc.ors}) ` + JSON.stringify(hc.hs));
      // (e) 옛 게임 (2.12.3 mod_net): 옛 손님 O → 새 방장 H2 · 새 손님 N1 → 옛 방장 OH · 새 손님 N2 (답이 5초 늦음 → 다시 보낸 제안을 옛 방장은 '다시 참가' 로 봄 → 다른 답 → 새 연결 번호로 한 번 더)
      const O = await open('&netp2p=1', 98, true, { old: 1 }); LL = [H2, B, C, O];
      await joinUI(O, code2); const jo = await inRoom(O, 4);
      say(!!jo && /^SIG✓ ANS✓ P2P✓/.test(jo), 'mq (e) 옛 손님 (2.12.3) → 새 방장 ' + jo);
      await ok([H2, B, C, O], 'mq (b)(c)(e)'); await shut(H2, B, C, O);
      const OH = await open('&netp2p=1', 99, true, { old: 1 }), N1 = await open(M, 100), N2 = await open('&netmq=none&netp2p=1', 101, true, { init: ADLY(2) }); LL = [OH, N1, N2];
      const code3 = await mkUI(OH); await joinUI(N1, code3); const jn1 = await inRoom(N1, 2);
      const t2 = Date.now(); await joinUI(N2, code3); const jn2 = await inRoom(N2, 3), s2 = (Date.now() - t2) / 1000, n2 = await dg(N2);
      say(!!jn1 && /^SIG pj✓ mq✓ ANS✓\(pj\) P2P✓/.test(jn1) && !!jn2 && n2.heal === 1 && n2.ors >= 1 && (await ev(OH, RO)) === '알파:ok,브라보:ok,찰리:ok', `mq (e) 새 손님 → 옛 방장 (N1) · 늦은 답 → 옛 방장의 다른 답 → 새 연결로 한 번 더 (N2 ${s2.toFixed(1)}초 · heal ${n2.heal} · ors ${n2.ors}) ` + JSON.stringify([jn1, jn2]));
      await ok([OH, N1, N2], 'mq (e) 옛 방장'); await shut(OH, N1, N2);
      // (g) MQTT 로만 우회 (PeerJS 없음 · 손님 직접 연결 막힘): 참가 · ctl (핑) · 사진 · 한 통 ≤ 4 KB
      const RH = await open(`&netmq=${MQ.url}&netpj=0&netp2p=1`, 102), RG = await open(`&netmq=${MQ.url}&netpj=0&netp2p=0&lang=en`, 103); LL = [RH, RG];
      const code4 = await mkUI(RH); const tg = Date.now(); await joinUI(RG, code4); const jg = await inRoom(RG, 2), sg = (Date.now() - tg) / 1000;
      await ev(RG, () => { window.__sb = 0; G.net.onSnap(() => { __sb++; }); });
      for (let i = 0; i < 20; i++) { await ev(RH, () => G.net.sendB(1, new Uint8Array(900).buffer)); await sleep(100); }
      await until(async () => (await ev(RG, () => G.net.rtt(0))) > 0, 5000);
      const rg = await ev(RG, () => [G.net.mode, G.net.rtt(0), __sb, G.net.D.wsMax]), rh = await ev(RH, () => [G.net.peers().map(p => p.pid + ':' + (p.rl ? 'rl' : 'p2p')).join(), G.net.D.wsMax]);
      say(!!jg && /^SIG pj– mq✓ ANS✓\(mq\) P2P✗ RLY✓/.test(jg) && rg[0] === 'relay' && rg[1] > 0 && rg[2] >= 5 && rh[0] === '1:rl' && rg[3] <= 4096 && rh[1] <= 4096, `mq (g) MQTT 로만 우회: 참가 ${sg.toFixed(1)}초 · 핑 · 사진 · 한 통 ≤ 4 KB ` + JSON.stringify([jg, rg, rh, MQ.n]));
      await ok([RH, RG], 'mq (g)'); await shut(RH, RG);
      // (f) 방장 신호 길 한 줄: W (한국어 · PeerJS + MQ2) · W2 (영어 · MQ2 만) → MQ2 가 꺼짐 → W '하나를 다시 잇는 중' · W2 '끊겨 다시 잇는 중 · 지금은 못 들어옴'
      const W = await open(`&netmq=${MQ2.url}&netp2p=1`, 104), W2 = await open(`&netmq=${MQ2.url}&netpj=0&netp2p=1&lang=en`, 105); LL = [W, W2];
      await mkUI(W); await mkUI(W2);
      await until(async () => (await Promise.all([W, W2].map(p => ev(p, () => G.net.diag().hs.every(x => x.up))))).every(Boolean), 8000);
      await MQ2.close();
      const hs = await until(async () => { const t = await Promise.all([W, W2].map(p => ev(p, () => { const e = document.querySelector('#nl p.hs'); return e && e.style.display !== 'none' ? e.innerText : ''; }))); return t[0] && t[1] && t; }, 20000);
      say(!!hs && /신호 연결 하나를 다시 잇는 중입니다 pj✓ m0✗ · in 0/.test(hs[0]) && /Lost the signaling server, reconnecting · Friends can't join right now m0✗ · in 0/.test(hs[1]) && !/[가-힣]/.test(await nl(W2)), 'mq (f) 방장 신호 길 한 줄 (한국어 · 영어) ' + JSON.stringify(hs));
      await ok([W, W2], 'mq (f)'); await shut(W, W2);
      await MQ.close();
    }
  }
  await b.close(); hs.close();
  console.log(`${bad ? 'FAIL' : 'all PASS'} (${((Date.now() - t0) / 1000) | 0}s)`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
