/* 제 3차 한국전쟁 (TKW) 멀티플레이 검증 — 방장 H + 손님 A (ko) · B (en) · V (다른 버전 → 다시 열기) · S (SKW 페이지) · C (늦게 참가) · 로컬 PeerJS 신호 서버 */
/*   cd source && flock <잠금> env SKW_SIG=<peer · express 를 설치한 폴더 (저장소 밖)> NODE_PATH=$(npm root -g) [TKW_SHOT=<사진 폴더>] [NET_RELAY=1] node verify_tkw_online.js [solo|room|base|flow|heli|nuke|edge|relay|mq] (mq: SKW_MQ=<aedes · ws 폴더> — source/mqsrv.js) (인자 없으면 전부 · NET_RELAY=1 = 모든 손님이 신호 서버 우회로) */
/*   신호 서버 준비 (한 번): mkdir -p <폴더> && cd <폴더> && npm init -y && npm i peer@1.0.2 express */
/* solo: 혼자 하는 TKW 는 연결을 하나도 만들지 않음 (WebSocket · RTCPeerConnection 0 · G.net 'off' · #tkl 숨김 · 세션 저장 없음) + 혼자 끝까지 (기지 → 헬기 → 핵 → 끝 → 크레딧 → 처음 화면) · */
/*       언제나 쉬움 · 시작 장비 (1 K2 · 2 K5 · 3 주먹 · 4 주사기 ∞) · 쏘고 재장전해도 예비 그대로 · 던진 주사기 10 m → 조용히 처치 · 벽 너머로 던지면 벽에 막힘 · 주사기 수 그대로 */
/* room: 방 만들기 · 참가 · 영어 손님 로비 · 다른 버전 거절 · 가득 참 (최대 4명은 TKW 문) · SKW 방과 섞이지 않음 · 내보내기 · 나가기 · 방장이 닫음 */
/* base: 같이 시작 · 모두 시작 장비 K2 · K5 · 북한군 맞춤 (손님은 AI 없음) · 친구 모습 · 꼬리표 · 총알이 친구를 지나감 · 손님 처치 · 주먹 기절 · 주사기 (찌름 · 알아챈 적도 · 수 그대로) · */
/*       손님이 던진 주사기 → 방장 판정 (bj → bk · 다른 손님에게 bd) · 벽 너머로 던지면 막힘 · 시야 · 경보 · 피해 (tdm) · */
/*       총소리 경보 · 정보 · 쓰러짐 → 10초 뒤 친구 곁 · 방장 혼자 쓰러짐 · 탈출 (모두 6 m) · 무전 (누구나) → 헬기 · 실패 → 체크포인트 · 일시정지 · 늦게 참가 · 방장이 나감 */
/* flow: 헬기 → 핵 → 끝 카드 → 크레딧 → 방 화면 (손님은 먼저 기다림) → 다시 시작 */
/* heli: 편대 자리 · 꼬리표 · 손님 문짝 총 (터치) → 방장 판정 (ak) · 친구 총 모습 · 피해 (gn · rk) · 쓰러짐 → 10초 뒤 자리 · 모두 쓰러짐 → 실패 카드 (방장만 단추) · */
/*       다시 하기 (방장) → 모두 · 늦게 참가 (자리) · 착륙 → 탑승 → 모두 성공 → 핵 */
/* nuke: 폭격기 편대 · 꼬리표 · 터치 플레어 단추 · 쓰러짐 → 친구 뒤 · 모두 쓰러짐 → 다시 하기 (방장) · 늦게 참가 (방장 뒤) · 미사일 경고 → 플레어 → 미끼 · */
/*       플레어 없으면 피해 (sm) · 손님 투하 → 모두 같은 폭탄 (by) → 폭발 → 중국 항복 → 크레딧 → 끝 */
/* edge (최대 2명 방): 나갔던 손님이 가득 찬 방에 못 들어옴 · 방장 멈춤 중 마우스는 모으지 않음 · 기다리는 실패 카드 → 방 나가기 (확인) · 늦게 온 카드 중 다시 하기 (기지 · 헬기) · */
/*       늦게 온 카드 중 실패 → 기지 시작 뒤 기다리는 카드 · 격추된 폭격기는 폭탄창 · 투하 없음 · 크레딧 뒤 방장 끊김 → 멈춤 풀림 → 바로 진행 */
/* relay (1.0.2 · 서로 다른 집 인터넷): 실패 까닭 (신호 서버 없음 SIG✗ · 직접 · 우회 모두 막힘 · 대답 없는 신호 서버 ANS✗ · 우회를 모르는 옛 방장 + 진단 줄 · 한국어 · 영어) · 섞인 방 (A 직접 · B 우회 ?netp2p=0 · 영어) · 진단 · 꼬리표 우회/Relay · */
/*       나가기 · 다시 참가 · 내보내기 · 창 닫기 (pagehide) (우회) · 기지: 사진 · 입력 · 핑 · 우회 속도 ≤ 15묶음/초 · 늦게 참가 (우회) · 신호 소켓 한 통 ≤ 4 KB · 말없이 사라진 우회 손님에게 사진 멈춤 ·
         방장이 나감 → 방을 찾을 수 없음 (진단 줄) · NET_RELAY=1 이면 구간마다 손님이 정말 우회인지 (G.net.mode · 방장 peers rl) */
/* 모든 구간 끝: 메시지 ≤ 1100 B · 사진 ≤ 1100 B · 입력 ≤ 64 B · 오류 없음 · 영어 화면에 한글 없음 (한국어 단추 빼고) · localStorage 그대로 */
const { chromium } = require('playwright');
const SIG = process.env.SKW_SIG;
if (!SIG) { console.log('SKW_SIG 가 없습니다 (peer · express 를 설치한 폴더 — 저장소 밖)'); process.exit(2); }
const { ExpressPeerServer } = require(SIG + '/node_modules/peer'), express = require(SIG + '/node_modules/express'), http = require('http');
const FLAGS = require('./flags3').NET_FLAGS; // 엔진 3 SwiftShader 플래그 + 같은 기계 WebRTC (SKW_BACKEND=gl → WebGL2)
const STEP = `{const dt=.05;G.time+=dt;G.dt=G.paused?0:dt;G.frame++;G.lights.length=0;if(!G.paused)for(const m of G.order)m.update&&m.update(dt);for(const k of ['people','tkwbase','tkwair','tkwnet'])G.mods[k]&&G.mods[k].prepare&&G.mods[k].prepare();}`;
const TMODS = 'gpu,sky,post,mesh,fx,audio,i18n,people,guns,arms,ruins,touch,enui,enarms,net,tkwemb,tkw,tkwmap,tkwbase,tkwair,tkwnet,entkw,entkwair,entkwnet';
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k);
const RLY = process.env.NET_RELAY === '1'; // 1.0.2: NET_RELAY=1 → 모든 페이지에 ?netp2p=0 (직접 연결이 안 열림 → 모두 신호 서버 우회 · 같은 검사를 그대로 · 우회 한 통은 4 KB · 속 메시지는 1100 B 로 셈)
const SPY = seed => `(()=>{let s=${seed};const nx=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};Math.random=nx;
  window.__n={ws:0,pc:0,dc:0,big:0,tx:0,wm:0,rf:0};const TE=new TextEncoder(),W=window.WebSocket;window.WebSocket=class extends W{constructor(...a){super(...a);__n.ws++;}send(x){const n=typeof x==='string'?TE.encode(x).length:x.byteLength;n>__n.wm&&(__n.wm=n);
    if(typeof x==='string'&&x.indexOf('"rc":')>0){__n.rf++;n>4096&&__n.big++;try{const p=JSON.parse(x).payload,z=[];if(p.r==='c')for(const m of p.d)z.push(TE.encode(JSON.stringify(m)).length);if(p.r==='b')z.push(atob(p.d).length);for(const k of z){__n.tx++;k>__n.dc&&(__n.dc=k);k>1100&&__n.big++;}}catch(e){}}
    else n>1100&&__n.big++;return super.send(x);}};
  const P=window.RTCPeerConnection;if(P)window.RTCPeerConnection=class extends P{constructor(...a){super(...a);__n.pc++;}};
  const D=window.RTCDataChannel;if(D){const o=D.prototype.send;D.prototype.send=function(x){const n=typeof x==='string'?new TextEncoder().encode(x).length:x.byteLength;__n.tx++;n>__n.dc&&(__n.dc=n);n>1100&&__n.big++;return o.call(this,x);};}})()`;
const OLDNET = f => require('child_process').execSync('git show 0d648b0:source/' + f, { cwd: __dirname, maxBuffer: 1 << 24 }).toString(); // 1.0.4 mq: 옛 게임 (TKW 1.01 = 1.0.3 · SKW 2.12.3 으로 나간 커밋) 의 그 파일
const ADLY = n => `(()=>{const W=window.WebSocket;let q=Promise.resolve();window.__dlyA=${n};window.WebSocket=class extends W{set onmessage(f){super.onmessage=f&&(e=>{if(window.__dlyA>0&&typeof e.data==='string'&&e.data.indexOf('"type":"ANSWER"')>=0){__dlyA--;q=q.then(()=>new Promise(r=>setTimeout(r,5000))).then(()=>f.call(this,e));}else q=q.then(()=>f.call(this,e));});}get onmessage(){return super.onmessage;}};})()`; // 1.0.4 mq: 신호 소켓으로 온 ANSWER 처음 n 통을 5초 늦춤 (받은 차례 그대로)
const SHOT = (process.env.TKW_SHOT || require('path').join(require('os').tmpdir(), 'tkw_online')) + '/'; try { require('fs').mkdirSync(SHOT, { recursive: true }); } catch (e) { } // 화면 사진 폴더 (TKW_SHOT · 저장소 밖)

(async () => {
  const t0 = Date.now();
  let bad = 0; const chk = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const app = express(), hs = http.createServer(app); app.use('/', ExpressPeerServer(hs, { path: '/' }));
  await new Promise(r => hs.listen(0, '127.0.0.1', r)); const SP = hs.address().port;
  const PORT = await require('./srv.js')();
  const b = await chromium.launch({ args: FLAGS });
  const ev = (p, f, a) => p.evaluate(f, a);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let live = [];
  const open = async (name, o = {}) => {
    const vw = o.vw || { width: 1280, height: 720 }, c = await b.newContext({ deviceScaleFactor: 1, viewport: vw }), p = await c.newPage(); p.logs = []; p.nm = name; p.ctx = c;
    p.on('console', m => m.type() === 'error' && p.logs.push(m.text())); p.on('pageerror', e => p.logs.push('PE ' + e.message));
    if (o.old) for (const f of ['mod_net.js', 'mod_tkwnet.js']) await p.route('**/source/' + f, r => r.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: OLDNET(f) })); // 1.0.4 mq: 옛 게임 (1.01 = 1.0.3) 의 연결 모듈
    await p.addInitScript(SPY(o.seed || 1)); o.init && await p.addInitScript(o.init);
    const q = `?step&desktop&q=LOW&lang=${o.lang || 'ko'}${o.sig === false ? '' : `&netsig=ws://127.0.0.1:${SP}/peerjs&netice=none`}&mods=${o.mods || TMODS}${o.q || ''}${RLY && o.sig !== false && !/netp2p=/.test(o.q || '') ? '&netp2p=0' : ''}${live.length ? '&noassets=1' : ''}`; // 엔진 3: 구간의 첫 페이지만 Blender 모델 · 나머지는 ?noassets=1
    await p.goto(`http://127.0.0.1:${PORT}/source/dev.html${q}`);
    await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    await p.evaluate('window.__st=()=>' + STEP);
    p.ls0 = await ev(p, () => JSON.stringify(Object.assign({}, localStorage)));
    live.push(p); return p;
  };
  const close = async (...L) => { for (const p of L) { if (!p) continue; live = live.filter(x => x !== p); try { await p.ctx.close(); } catch (e) { } } };
  const step = (p, n = 1) => p.evaluate(n => { for (let i = 0; i < n; i++) __st(); }, n);
  const tick = async (L, k = 1, n = 1, ms = 60) => { for (let i = 0; i < k; i++) { for (const p of L) await step(p, n); await sleep(ms); } };
  const until = async (L, p, f, a, lim = 200, n = 1) => { for (let i = 0; i < lim; i++) { const v = await ev(p, f, a); if (v) return v; await tick(L, 1, n); } return ev(p, f, a); };
  const untilAll = async (L, f, a, lim = 200, n = 1) => { for (let i = 0; i < lim; i++) { const v = await Promise.all(L.map(p => ev(p, f, a))); if (v.every(Boolean)) return true; await tick(L, 1, n); } return false; };
  const errs = async p => [...p.logs, ...(await ev(p, () => (G.errors || []).map(String)))].filter(s => !/favicon|WebGPU|GPU|Autoplay|AudioContext/i.test(s));
  const hangul = p => ev(p, () => { const t = document.body.innerText.replace(/한국어/g, ''); const m = t.match(/[^\n]*[가-힣][^\n]*/g); return m ? m.slice(0, 4) : null; });
  const enScan = async (p, where) => { const h = await hangul(p); chk(!h, `영어 화면에 한글 없음 (${where})${h ? ' ' + JSON.stringify(h) : ''}`); };
  const shot = async (p, f) => { try { await p.screenshot({ path: SHOT + f }); } catch (e) { } };
  const render = (p, n = 1) => p.evaluate(n => G.test.run(n, .05).then(() => 1), n);
  /* 화면 조작 */
  const panelMp = p => ev(p, () => { document.querySelector('#ov [data-p=home] [data-a=mp]').click(); return 1; });
  const click = (p, sel) => ev(p, s => { const e = document.querySelector(s); if (!e) return 0; e.click(); return 1; }, sel);
  const mk = async (p, L) => { await panelMp(p); await click(p, '#ov [data-p=mp] [data-a=mk]'); return until(L, p, () => G.net.state === 'room' && G.net.role === 'host' && G.tkwNet.ui.scr === 'room' && G.net.code, null, 200); };
  const jn = async (p, code, L, wait = true) => {
    await panelMp(p); await click(p, '#ov [data-p=mp] [data-a=jn]');
    await ev(p, c => { const i = document.querySelector('#tklc'); i.value = c; i.dispatchEvent(new Event('input')); document.querySelector('#tkl [data-a=jgo]').click(); return 1; }, code);
    const r = wait ? await until(L, p, () => G.net.state === 'room' && G.tkwNet.ui.scr === 'room', null, 200) : 1;
    if (RLY && wait && r && /netp2p=0/.test(p.url())) { const m = await ev(p, () => G.net.mode); m !== 'relay' && chk(false, `NET_RELAY: ${p.nm} 참가 = '${m}' (우회여야 함)`); } // 참가할 때마다 (틀릴 때만 줄을 씀)
    return r;
  };
  const scrTxt = (p, s) => ev(p, s => { const e = document.querySelector(`#tkl section[data-s=${s}]`); return e && e.classList.contains('v') ? e.innerText : ''; }, s);
  const roster = p => ev(p, () => [...document.querySelectorAll('#tkl section[data-s=room] li')].map(l => l.innerText.replace(/\s+/g, ' ').trim()));
  const pid = p => ev(p, () => G.net.pid);
  const ends = async (L, tag) => { // 구간 끝 공통 검사
    for (const p of L) {
      const r = await ev(p, () => ({ big: __n.big, sm: G.tkwNet ? G.tkwNet.D.snapMax : 0, im: G.tkwNet ? G.tkwNet.D.inMax : 0, ls: JSON.stringify(Object.assign({}, localStorage)) }));
      chk(r.big === 0, `${tag} ${p.nm}: 1100 B 넘는 메시지 없음 (${r.big})`);
      chk(r.sm <= 1100 && r.im <= 64, `${tag} ${p.nm}: 사진 ≤ 1100 B · 입력 ≤ 64 B (${r.sm} · ${r.im})`);
      chk(r.ls === p.ls0, `${tag} ${p.nm}: localStorage 그대로`);
      const e = await errs(p); chk(!e.length, `${tag} ${p.nm}: 오류 없음${e.length ? ' ' + JSON.stringify(e.slice(0, 3)) : ''}`);
    }
    if (RLY) { // NET_RELAY=1: ?netp2p=0 페이지의 손님은 정말 우회 · 그런 방장의 손님도 모두 우회 (?netp2p 를 무시하는 코드면 여기서 걸림)
      const r = await Promise.all(L.map(async p => [p.nm, /netp2p=0/.test(p.url()), await ev(p, () => G.net.state !== 'room' ? '-' : G.net.role === 'host' ? 'H' + G.net.peers().filter(q => q.st !== 'conn').map(q => q.rl ? 'r' : 'p').join('') : G.net.mode)]));
      const g = r.filter(x => x[1] && x[2] !== '-' && x[2][0] !== 'H'), h = r.filter(x => x[1] && x[2][0] === 'H');
      if (g.length || h.some(x => x[2].length > 1)) chk(g.every(x => x[2] === 'relay') && h.every(x => !/p/.test(x[2])), `${tag}: NET_RELAY 손님 모두 우회 (${JSON.stringify(r.map(x => x[0] + ':' + x[2]))})`); // 방에 손님이 있는 구간만
    }
  };
  const SPOT = ({ d, wall, post, not }) => { // 던지기 자리: 살아 있는 보초 i 에서 d m (뒤부터 둘레) · wall = 눈 → 몸 사이에 벽 · 아니면 훤히 보이고 다른 사람이 줄에 없음
    const E = G.tkwBase.dbg.E(), M = G.tkwMap, ok = e => !e.P.dead && e.st !== 'dead' && e.st !== 'ko';
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (!ok(e) || (not || []).includes(i) || (post && e.mode !== 'post')) continue; const b = [e.P.p[0], e.P.p[1] + 1.15, e.P.p[2]];
      for (let k = 0; k < 24; k++) for (const dd of d) {
        const a = (e.mode === 'post' ? e.hy : e.P.yaw) + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, q = [e.P.p[0] + Math.sin(a) * dd, 0, e.P.p[2] + Math.cos(a) * dd]; q[1] = M.ground(q[0], q[2]);
        const c = q.slice(); M.collide(c, .35); if (Math.hypot(c[0] - q[0], c[2] - q[2]) > .01) continue;
        const eye = [q[0], q[1] + 1.62, q[2]], dv = V3.sub(b, eye), L = Math.hypot(...dv), t = M.solid(eye, V3.mul(dv, 1 / L), L);
        const ax = b[0] - q[0], az = b[2] - q[2], l2 = ax * ax + az * az, near = o => { const u = Math.max(0, Math.min(1, ((o.P.p[0] - q[0]) * ax + (o.P.p[2] - q[2]) * az) / l2)); return Math.hypot(q[0] + ax * u - o.P.p[0], q[2] + az * u - o.P.p[2]) < 1.2; };
        if (E.some((o, j) => j !== i && ok(o) && near(o))) continue; // 줄 위에 다른 보초
        if (wall ? t > 1.2 && t < L - 1.2 : t >= L - .05 && M.see(eye, b)) { if (e.mode !== 'post') e.wait = 9; return { i, p: q, yaw: Math.atan2(b[0] - q[0], b[2] - q[2]), L: +L.toFixed(1), t: +t.toFixed(1), m: e.mode }; } // 걷는 보초는 잠깐 멈춤 (그 자리에서 둘러봄)
      }
    }
    return null;
  };
  /* 부대 마크 (mod_tkwemb): 역할 카드에 나온 마크 기록 · 무전 알림 상태 */
  const embSpy = p => ev(p, () => { if (window.__ec) return 1; window.__ec = []; window.__ct = []; new MutationObserver(rs => { for (const r of rs) for (const n of r.addedNodes) if (n.nodeType === 1 && (n.matches('img.tke-c') || n.matches('.tke-cw'))) { n.matches('img.tke-c') ? __ec.push(n) : __ec.push(...n.querySelectorAll('img.tke-c')); const c = document.querySelector('#tkcard'); __ct.push({ t: [...c.children].filter(d => !d.matches('.tke-cw')).map(d => d.textContent).join(' / '), cls: c.className.replace(/\b(v|in)\b/g, '').trim(), sp: c.querySelectorAll('.b span').length }); } }).observe(document.querySelector('#tkcard'), { childList: true }); return 1; }); // __ct: 마크가 있는 카드 (역할 카드) 의 글 줄 · 클래스 · 큰 제목 조각 수
  const embCards = p => ev(p, () => (window.__ec || []).map(n => n.dataset.emb + '|' + n.alt + '|' + n.naturalWidth).join(',')); // 마크|alt|그림 너비 (나온 순서)
  const EMK = ['808:제808특수임무대 (808SMU)', 'sdt:군사경찰 특수임무대 (SDT)', 'cia:미국 중앙정보국 (CIA)'], EME = ['808:808th Special Mission Unit (808SMU)', 'sdt:Military Police Special Duty Team (SDT)', 'cia:U.S. Central Intelligence Agency (CIA)']; // 무전 부대 세 개 (단추 순서)
  const UN = (L, i) => L[i].split(':')[1], BTN = L => L.map((x, i) => (i + 1) + ' ' + UN(L, i)).join(' / '); // 부대 이름 · 무전기 단추 글자 '1 이름 / 2 …'
  const HUK = UN(EMK, 0) + ' · ' + UN(EMK, 1), HUE = UN(EME, 0) + ' · ' + UN(EME, 1); // 헬기: 제808특수임무대 와 함께 움직이는 군사경찰 특수임무대 (역할 카드 큰 제목 · 구간 제목 · 크레딧 이야기 줄)
  const HCK = ['역할 변경', HUK, '헬리콥터 탑승'].join(' / '), HCE = ['Role Change', HUE, 'Boarding the Helicopter'].join(' / '); // 헬기 역할 카드 글 줄 (멀티플레이는 뒤에 호출 부호)
  const EMBH = en => new RegExp('^808\\|' + (en ? UN(EME, 0) + ' emblem' : UN(EMK, 0) + ' 마크').replace(/[()]/g, '\\$&') + '\\|256,sdt\\|' + (en ? UN(EME, 1) + ' emblem' : UN(EMK, 1) + ' 마크').replace(/[()]/g, '\\$&') + '\\|[1-9]\\d+$'); // 헬기 역할 카드 마크 두 개 (늑대 + SDT)
  const EMBC = en => 'cia|' + (en ? UN(EME, 2) + ' emblem' : UN(EMK, 2) + ' 마크') + '|256'; // 핵 역할 카드 (CIA 요원) 의 CIA 마크
  const NOOLD = p => ev(p, () => !/\b(FBI|SOU)\b|경찰특공대/i.test(document.body.innerText + ' ' + [...document.querySelectorAll('img[data-emb]')].map(m => m.dataset.emb + ' ' + m.alt).join(' ') + ' ' + G.tkwEmb.units.join(' '))); // 없어진 부대 흔적 없음 (화면 글 · 마크 · 부대 목록)
  const NU = EMK.length, OKS = EMK.map(() => 'ok').join(); // 부대 수 · 칸이 모두 채워진 모습
  const RADK = ['무전기로 제808특수임무대(808SMU)와 군사경찰 특수임무대(SDT)와 미국 중앙정보국(CIA)을 호출하라', '숫자 1~3 또는 눌러서 호출', '호출 0/3'], RADE = ['Use the radio to call the 808th Special Mission Unit (808SMU), the Military Police SDT and the U.S. CIA', 'Press 1–3 or tap to call', 'Called 0/3']; // 목표 · 무전기 안내 · 호출 수
  const radHud = p => ev(p, () => ({ t: [document.querySelector('#tko p').textContent, document.querySelector('#tbr small').textContent, document.querySelector('#tko small').textContent], b: [...document.querySelectorAll('#tbr button')].map(b => b.querySelector('kbd').textContent + ' ' + b.querySelector('span').textContent).join(' / ') })); // 무전 단계 HUD 글자 · 단추
  const cardTxt = p => ev(p, () => { const c = document.querySelector('#tkcard'); return c && c.classList.contains('v') ? { t: c.innerText.replace(/\s+/g, ' ').trim(), n: c.querySelectorAll('nav button').length } : null; });

  try {
    /* ───────── solo ───────── */
    if (want('solo')) {
      const P = await open('P', { sig: false });
      await panelMp(P); await click(P, '#ov [data-p=mp] [data-a=go]');
      const ok = await until([P], P, () => G.tkwBase.on && G.tkwBase.live() && !G.tkw.busy, null, 200, 2); // 카드가 걷힐 때까지 (그 전에 끝내면 혼자 진행이 기다리지 않음)
      chk(ok, 'solo: 멀티플레이 → 바로 진행 → 기지 시작');
      const r = await ev(P, () => ({ ws: __n.ws, pc: __n.pc, st: G.net.state, tkl: getComputedStyle(document.querySelector('#tkl')).display, ss: Object.keys(sessionStorage), on: G.tkwNet.inRoom, net: G.tkwBase.dbg.state().net }));
      chk(r.ws === 0 && r.pc === 0 && r.st === 'off', `solo: 연결 없음 (ws ${r.ws} · pc ${r.pc} · ${r.st})`);
      chk(r.tkl === 'none' && !r.on && r.net === '', `solo: #tkl 숨김 · G.tkwNet.on 거짓 · 기지는 혼자 (${r.tkl})`);
      chk(!r.ss.includes('tkw-net') && !r.ss.includes('skw-net'), `solo: 세션 저장 없음 (${JSON.stringify(r.ss)})`);
      /* 언제나 쉬움 · 시작 장비 · 무한 탄창 · 던지는 주사기 (혼자) */
      const ez = await ev(P, () => [G.tkwBase.EZ.see, G.tkwBase.EZ.calm, G.tkwAir.EZ.sm.join('/'), G.tkwAir.EZ.rk]);
      chk(ez.join() === '0.8,25,14/6,5', `solo: 난이도 언제나 쉬움 (시야 ×${ez[0]} · 경보 ${ez[1]}초 · 미사일 ${ez[2]} · 로켓 ${ez[3]})`);
      const ld = await ev(P, () => { const s = G.arms.dbg.state(); return { slot: s.slot.join(), id: s.id, syr: s.ut.syr, sl: G.arms.slots().map(x => x.t).join('|'), hud: document.querySelector('#wh').innerText.replace(/\s+/g, ' ') }; });
      chk(ld.slot === 'k2,k5,,' && ld.id === 'k2' && ld.syr > 0 && /^K2\|K5\|주먹\|주사기 ×∞$/.test(ld.sl) && /∞/.test(ld.hud), `solo: 시작 장비 1 K2 · 2 K5 · 3 주먹 · 4 주사기 ∞ · 손에 K2 · HUD ∞ (${JSON.stringify(ld)})`);
      await ev(P, () => { const S = G.tkwMap.START; G.tkwBase.dbg.place(S.p.slice(), S.yaw); return 1; }); await tick([P], 4, 1);
      const am = {}; for (const [sl, id] of [[0, 'k2'], [1, 'k5']]) {
        const a0 = await ev(P, ([sl, id]) => { const a = G.arms; a.dbg.sel(sl); const c = a.W[id].cal, p0 = a.inv.pool[c] | 0, n = a.dbg.fire(60); return { n, p0, c, m: a.inv.mag[id] | 0 }; }, [sl, id]);
        await ev(P, () => { G.keys.KeyR = true; }); await tick([P], 2, 1); await ev(P, () => { G.keys.KeyR = false; });
        const a1 = await until([P], P, ([id, c]) => G.arms.st.rl > 0 ? 0 : { m: G.arms.inv.mag[id] | 0, p: G.arms.inv.pool[c] | 0, hud: document.querySelector('#wh').innerText.replace(/\s+/g, ' ') }, [id, a0.c], 80, 1);
        am[id] = { ...a0, ...a1 };
      }
      chk(am.k2.n === 30 && am.k2.m === 30 && am.k2.p === am.k2.p0 && am.k5.n > 5 && am.k5.m >= am.k5.n && am.k5.p === am.k5.p0 && / \/ ∞/.test(am.k5.hud), `solo: K2 · K5 탄창을 비우고 R → 다시 가득 · 예비 그대로 · HUD ∞ (${JSON.stringify(am)})`);
      await ev(P, () => G.tkwBase.dbg.calm());
      const throwAt = async (p, L, sp, me) => { // 자리 sp 로 가서 보초 sp.i 몸을 겨눠 던짐 → 처치 기다림
        await ev(p, sp => { G.tkwBase.dbg.place(sp.p, sp.yaw); return 1; }, sp); await tick(L, 4, 1);
        const s0 = await ev(p, () => G.arms.inv.ut.syr), r = await ev(p, i => G.tkwBase.dbg.syr(i), sp.i), fl = await ev(p, () => G.tkwBase.dbg.darts().length);
        return { r, s0, fl };
      };
      let sp = await ev(P, SPOT, { d: [10, 9, 11, 8, 12], post: 1 }) || await ev(P, SPOT, { d: [10, 9, 11, 8, 12] });
      chk(!!sp, `solo: 10 m 던질 자리 찾음 (${JSON.stringify(sp)})`);
      if (sp) {
        await ev(P, i => G.tkwBase.dbg.see(i, 0, false), sp.i);
        const t1 = await throwAt(P, [P], sp);
        const dead = await until([P], P, i => G.tkwBase.dbg.E()[i].st === 'dead', sp.i, 30);
        const z = await ev(P, i => ({ lg: G.tkwBase.dbg.log().join(), syr: G.arms.inv.ut.syr, st: G.tkwBase.dbg.E()[i].st, pose: G.tkwBase.dbg.E()[i].P.pose, al: G.tkwBase.S.alarm, nt: document.querySelector('#tkn').textContent }), sp.i);
        chk(t1.r === 'syrt' && t1.fl >= 1 && dead && z.lg.includes(`dk:${sp.i}:0`) && z.pose === 'dead' && z.syr === t1.s0, `solo: 던진 주사기 ${sp.L} m → 보초 ${sp.i} 조용히 처치 · 주사기 ${t1.s0} → ${z.syr} (${t1.r} · ${z.st} · 경보 ${z.al} · ${z.nt})`);
        await ev(P, i => G.tkwBase.dbg.see(i, 0, null), sp.i);
        await render(P, 1); await shot(P, 'solo_syr_kill.png');
      }
      await ev(P, () => G.tkwBase.dbg.calm());
      const sw = await ev(P, SPOT, { d: [9, 10, 8, 11, 12, 7], wall: 1 });
      chk(!!sw, `solo: 벽 너머 던질 자리 찾음 (${JSON.stringify(sw)})`);
      if (sw) {
        await ev(P, i => G.tkwBase.dbg.see(i, 0, false), sw.i);
        const t2 = await throwAt(P, [P], sw); await tick([P], 30, 1);
        const z = await ev(P, i => ({ st: G.tkwBase.dbg.E()[i].st, lg: G.tkwBase.dbg.log().filter(x => x.startsWith('dk:')).join(), d: G.tkwBase.dbg.darts() }), sw.i);
        chk(t2.r === 'syrt' && z.st !== 'dead' && !z.lg.includes(`dk:${sw.i}:`) && z.d.some(q => q.rest && q.d < sw.L - .5), `solo: 벽 너머로 던진 주사기는 벽에 막힘 → 보초 ${sw.i} 살아 있음 (${t2.r} · ${z.st} · 벽 ${sw.t} m / ${sw.L} m · ${JSON.stringify(z.d)})`);
        await ev(P, i => G.tkwBase.dbg.see(i, 0, null), sw.i);
      }
      await tick([P], 70, 1);
      chk(await ev(P, () => G.tkwBase.dbg.darts().length === 0), 'solo: 떨어진 주사기는 몇 초 뒤 사라짐');
      await ev(P, () => G.tkwBase.dbg.calm());
      await ev(P, () => { G.tkwBase.dbg.all(); const X = G.tkwMap.EXTRACT; G.tkwBase.dbg.tp(X[0], X[2]); });
      chk(await until([P], P, () => G.tkwBase.S.phase === 'radio', null, 60), 'solo: 정보 5개 → 탈출 → 무전');
      await embSpy(P);
      chk(await ev(P, n => document.querySelectorAll('#tbr h4 .tke-s img[data-emb]').length === n && [...document.querySelectorAll('#tbr .tke-s i')].every(i => !i.className), NU), `solo: 무전기 창 제목 줄에 부대 마크 칸 ${NU}개 (모두 흐림)`);
      const rh = await radHud(P);
      chk(rh.t.join('|') === RADK.join('|') && rh.b === BTN(EMK), `solo: 목표 · 안내 숫자 1~3 · 호출 0/3 · 단추 세 개 (${JSON.stringify(rh)})`);
      chk(await NOOLD(P), 'solo: 무전 화면에 없어진 부대 (FBI · SOU) 흔적 없음');
      await shot(P, 'solo_radio3.png');
      const tapK = async (p, k, n = 1) => { await ev(p, k => { G.keys[k] = true; return 1; }, k); await step(p, 1); await ev(p, k => { G.keys[k] = false; return 1; }, k); await step(p, n); }; // 키 한 번 누름 (G.keys)
      for (const k of ['Digit4', 'Digit5', 'Numpad4', 'Numpad5']) await tapK(P, k);
      const k45 = await ev(P, () => [G.tkwBase.S.rc, G.tkwBase.S.radio.join(), document.querySelectorAll('#tke .p, #tbr button.ing').length, (G.errors || []).length].join('|'));
      chk(k45 === '-1|0,0,0|0|0', `solo: 무전 단계에서 키 4 · 5 (숫자판도) 는 아무 일 없음 (${k45})`);
      await tapK(P, 'Digit1');
      chk(await ev(P, () => G.tkwBase.S.rc === 0 && G.tkwBase.S.radio.join() === '1,0,0'), 'solo: 키 1 → 제808특수임무대 호출');
      const sp0 = await ev(P, () => { const e = document.querySelector('#tke .p'), m = e && e.querySelector('img'); return e ? [m.dataset.emb, m.alt, e.querySelector('b').textContent, document.querySelector('#tbr .tke-s i').className] : null; });
      chk(sp0 && sp0.join() === ['808', UN(EMK, 0) + ' 마크', UN(EMK, 0), 'ing'].join(), `solo: 호출하면 늑대 마크 알림 (${JSON.stringify(sp0)})`);
      const sl0 = await ev(P, () => { const b = G.tkwEmb.radio.dbg().box[0], x = document.querySelector('#tbx').getBoundingClientRect(), cx = x.left + x.width / 2, cy = x.top + x.height / 2, ov = s => { const e = document.querySelector(s), r = e && e.offsetParent && e.getBoundingClientRect(); return !!r && b[0] < r.right && r.left < b[2] && b[1] < r.bottom && r.top < b[3]; }; return { b, vw: innerWidth + 'x' + innerHeight, fit: b[0] >= 8 && b[1] >= 8 && b[2] <= innerWidth - 8 && b[3] <= innerHeight - 8, d: Math.round(Math.max(b[0] - cx, cx - b[2], b[1] - cy, cy - b[3])), hud: ['#tbr', '#tko', '#tbh'].filter(ov) }; });
      chk(sl0.d >= 40 && !sl0.hud.length && sl0.fit, `solo: 알림이 조준점 둘레 40 px · 무전기 창 · 목표 · 체력 HUD 를 가리지 않음 (${JSON.stringify(sl0)})`); // 1280x720: 무전기 창 왼쪽은 조준점에 걸림 → 창 아래
      await tick([P], 8, 4, 20);
      for (let i = 1; i < NU; i++) { await ev(P, i => G.tkwBase.dbg.call(i), i); await tick([P], 8, 4, 20); }
      const se = await until([P], P, k => G.tkwEmb.radio.dbg().slots.join() === k ? G.tkwEmb.radio.dbg() : 0, OKS, 40, 1);
      chk(se && se.shown.join() === '1,1,1' && se.log.join() === EMK.join(), `solo: 세 부대 마크 알림 한 번씩 → 칸 3개 채움 (${JSON.stringify(se && [se.shown, se.slots, se.log])})`);
      const so = await ev(P, () => { const R = G.tkwEmb.radio; R.reset(); const z = R.dbg(); R.call(2); R.call(1); const a = R.dbg(); R.ok(2); R.ok(1); R.ok(0); return { z: [z.shown.join(''), z.log.length, z.slots.join()].join('|'), on: a.on.join(), fly: a.fly.join() }; }); // 손님 사진 순서: CIA 응답과 SDT 호출이 한 사진에 (호출 먼저)
      const so2 = await until([P], P, k => { const d = G.tkwEmb.radio.dbg(); return !d.on.length && d.slots.join() === k ? d : 0; }, OKS, 40, 1);
      chk(so.z === '000|0|,,' && so.on === 'cia,sdt' && so.fly === 'cia' && so2 && so2.shown.join() === '0,1,1' && so2.log.join() === [EMK[2], EMK[1]].join(), `solo: reset 은 기록도 새로 · 다음 호출은 앞 알림 (응답이 늦게 와도) 을 바로 칸으로 · 겹치지 않음 (${JSON.stringify([so, so2 && [so2.shown, so2.slots, so2.log]])})`);
      if (process.env.DBG) console.log(JSON.stringify(await ev(P, () => [G.tkwBase.dbg.state(), G.tkw.seg, document.querySelector('#tkcard').innerText])));
      chk(await until([P], P, () => G.tkw.seg === 'heli' && G.tkwAir.on, null, 200, 2), 'solo: 세 부대 호출 → 헬기 구간');
      chk(EMBH(0).test(await embCards(P)), `solo: 헬기 역할 카드에 늑대 마크 + SDT 마크 (${await embCards(P)})`);
      const hc = await ev(P, () => __ct[0]);
      chk(hc && hc.t === HCK && hc.cls === 'u2' && hc.sp === 2, `solo: 헬기 역할 카드 = 제808특수임무대 (808SMU) · 군사경찰 특수임무대 (SDT) (${JSON.stringify(hc)})`);
      const ht = await until([P], P, () => { const t = [...document.querySelectorAll('#tkat0 > *')].map(e => e.textContent); return +getComputedStyle(document.querySelector('#tkat0')).opacity > 0 && t[0] ? t : 0; }, null, 120, 1);
      chk(ht && ht.join(' / ') === [HUK, '새 주둔지 · 헬기 출격', '제 3차 한국전쟁'].join(' / '), `solo: 헬기 구간 제목에 두 부대 (${JSON.stringify(ht)})`);
      const cb = await ev(P, () => G.people.list.filter(q => q.kind === 'rok' && q.pose === 'sit').map(q => +q.vr || 0).sort().join());
      chk(cb === '0,3', `solo: 헬기 객실 대원 둘 = 제808특수임무대 + 군사경찰 특수임무대 (흰 완장 vr 3) (${cb})`);
      if (process.env.DBG) console.log(JSON.stringify(await ev(P, () => [G.tkwBase.dbg.state(), G.tkw.seg, G.tkwAir.on, document.querySelector('#tkcard').innerText, G.errors])));
      await ev(P, () => G.tkwAir.dbg.jump('land'));
      chk(await until([P], P, () => G.tkw.seg === 'nuke' && G.tkwAir.on, null, 600, 4), 'solo: 착륙 → 핵 구간');
      chk((await embCards(P)).split(',')[2] === EMBC(0) && (await ev(P, () => __ct[1] && __ct[1].t)) === '역할 변경 / CIA 요원', `solo: 핵 역할 카드 CIA 요원 + 미국 중앙정보국 (CIA) 마크 (${await embCards(P)})`);
      await ev(P, () => G.tkwAir.dbg.jump('boom'));
      chk(await until([P], P, () => G.tkw.cr === 1, null, 900, 4), 'solo: 핵 → 끝 카드 → 크레딧');
      const cu = await ev(P, () => [...document.querySelectorAll('#tkc .tke-u span')].map(s => s.querySelector('img').dataset.emb + ':' + s.querySelector('b').textContent).join());
      chk(cu === EMK.join() && (await embCards(P)).split(',').length === 3, `solo: 크레딧 등장인물에 부대 마크 줄 · 끝 카드에는 마크 없음 (${cu})`);
      const cs = await ev(P, () => [...document.querySelectorAll('#tkc p.c')].map(e => e.textContent));
      chk(cs[1] === '헬기 출격 · ' + HUK && await NOOLD(P), `solo: 크레딧 이야기 줄 헬기 출격 · 두 부대 · 없어진 부대 없음 (${JSON.stringify(cs)})`);
      await click(P, '#tkc .sk');
      chk(await until([P], P, () => !G.tkw.cr && getComputedStyle(document.querySelector('#ov')).display !== 'none', null, 50), 'solo: 크레딧 건너뛰기 → 처음 화면');
      const r2 = await ev(P, () => ({ ws: __n.ws, pc: __n.pc }));
      chk(r2.ws === 0 && r2.pc === 0, 'solo: 끝까지 연결 없음');
      await ends([P], 'solo'); await close(P);
    }

    /* ───────── room ───────── */
    if (want('room')) {
      const H = await open('H', { q: '&tkwmax=3' }), A = await open('A', { seed: 2 }), B = await open('B', { lang: 'en', seed: 3 });
      let L = [H, A, B];
      const code = await mk(H, L);
      chk(/^[0-9A-Z]{6}$/.test(code || ''), `room: 방 만들기 → 코드 6자리 (${code})`);
      let t = await scrTxt(H, 'room'), ro = await roster(H);
      chk(ro.length === 1 && /알파/.test(ro[0]) && /방장/.test(ro[0]) && /나/.test(ro[0]), `room: 참가자 알파 [방장][나] (${JSON.stringify(ro)})`);
      chk(t.includes('최대 3명 · 모두 같은 편'), 'room: 최대 3명 · 모두 같은 편');
      await shot(H, 'lobby_room_ko.png');
      chk(!!(await jn(A, code, L)), 'room: A 참가 → 방 화면');
      chk(await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 2, null, 100), 'room: H 참가자 2명');
      ro = await roster(A); chk(ro.length === 2 && /알파/.test(ro[0]) && /브라보/.test(ro[1]), `room: A 참가자 알파 · 브라보 (${JSON.stringify(ro)})`);
      chk(!!(await jn(B, code, L)), 'room: B (영어) 참가');
      await until(L, B, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 3, null, 100);
      t = await ev(B, () => document.querySelector('#tkl').innerText);
      chk(['Room Code', 'Alpha', 'Bravo', 'Charlie', 'Host', 'Me'].every(w => t.includes(w)), `room: B 로비 영어 (${t.replace(/\s+/g, ' ').slice(0, 160)})`);
      await enScan(B, '로비'); await shot(B, 'lobby_room_en.png');
      const ss = await Promise.all([H, A].map(p => ev(p, () => Object.keys(sessionStorage)))); // 실제 키 (getItem 은 바꾼 이름으로 감)
      chk(ss.every(x => x.includes('tkw-net') && !x.includes('skw-net')), `room: 세션 저장 tkw-net 만 (${JSON.stringify(ss)})`);
      /* 다른 버전 · 가득 참 */
      let V = await open('V', { q: '&netver=9.9.9', seed: 4 });
      await jn(V, code, [...L, V], false);
      await until([...L, V], V, () => G.tkwNet.ui.scr === 'msg', null, 150);
      t = await scrTxt(V, 'msg'); chk(t.includes('버전이 달라 참가할 수 없어요') && t.includes('방장 dev · 내 게임 9.9.9'), `room: 다른 버전 거절 (${t.replace(/\s+/g, ' ')})`);
      await shot(V, 'lobby_msg_ko.png');
      await close(V); V = await open('V', { seed: 5 });
      await jn(V, code, [...L, V], false);
      await until([...L, V], V, () => G.tkwNet.ui.scr === 'msg', null, 150);
      t = await scrTxt(V, 'msg'); chk(t.includes('방이 가득 찼어요 (최대 4명)'), `room: 가득 참 (${t.replace(/\s+/g, ' ')})`);
      /* SKW 와 섞이지 않음 */
      const S = await open('S', { mods: 'gpu,sky,post,mesh,fx,audio,i18n,net', seed: 6 });
      const sc = await ev(S, () => G.net.create().then(r => G.net.code, e => 'E' + (e && e.why)));
      chk(/^[0-9A-Z]{6}$/.test(sc), `room: SKW 페이지 방 (${sc})`);
      await ev(V, () => { document.querySelector('#tkl [data-a=ok]').click(); });
      await jn(V, sc, [...L, V, S], false);
      await until([...L, V, S], V, () => G.tkwNet.ui.scr === 'msg', null, 250);
      t = await scrTxt(V, 'msg'); chk(t.includes('방을 찾을 수 없어요'), `room: TKW 페이지 → SKW 방 = 방을 찾을 수 없어요 (${t.replace(/\s+/g, ' ')})`);
      await ev(S, () => G.net.leave('leave'));
      const sj = await ev(S, c => G.net.join(c).then(() => 'ok', e => e && e.why), code);
      chk(sj === 'nf', `room: SKW 페이지 → TKW 방 = nf (${sj})`);
      await close(V, S);
      /* 내보내기 · 나가기 · 닫기 */
      const pb = await pid(B);
      await ev(H, q => { const b = document.querySelector(`#tkl li button[data-p="${q}"]`); b && b.click(); }, pb);
      await until(L, B, () => G.tkwNet.ui.scr === 'msg', null, 150);
      t = await scrTxt(B, 'msg'); const bs = await ev(B, () => G.net.state);
      chk(t.includes('You were removed from the room') && bs === 'off', `room: 내보내기 → B 'You were removed from the room' · off (${t.replace(/\s+/g, ' ')} · ${bs})`);
      await enScan(B, '내보내짐'); await shot(B, 'lobby_msg_en.png');
      await ev(H, () => { window.__toasts = []; const t = document.querySelector('#tkt'); new MutationObserver(() => __toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); });
      await click(A, '#tkl section[data-s=room] [data-a=leave]'); await click(A, '#tkl section[data-s=cf] [data-a=yes]');
      chk(await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 1, null, 150), 'room: A 나가기 → H 참가자 줄어듦');
      const ts = await ev(H, () => __toasts.join('|')); chk(/브라보 나감/.test(ts), `room: H 알림 '브라보 나감' (${ts})`);
      chk(!!(await jn(A, code, L)), 'room: A 다시 참가');
      await click(H, '#tkl section[data-s=room] [data-a=leave]'); await click(H, '#tkl section[data-s=cf] [data-a=yes]');
      await until(L, A, () => G.tkwNet.ui.scr === 'msg', null, 150);
      t = await scrTxt(A, 'msg'); chk(t.includes('방장이 방을 닫았어요'), `room: 방장 나가기 → A '방장이 방을 닫았어요' (${t.replace(/\s+/g, ' ')})`);
      /* 참가 화면 모습 (ko · en · 터치) */
      await ev(A, () => document.querySelector('#tkl [data-a=ok]').click()); await panelMp(A); await click(A, '#ov [data-p=mp] [data-a=jn]'); await shot(A, 'lobby_join_ko.png');
      await ev(B, () => document.querySelector('#tkl [data-a=ok]').click()); await panelMp(B); await click(B, '#ov [data-p=mp] [data-a=jn]'); await shot(B, 'lobby_join_en.png'); await enScan(B, '참가 화면');
      await ends(L, 'room'); await close(...L);
    }

    /* ───────── base · flow 공통: 새 방 (H · A · B) → 시작 → 모두 기지 ───────── */
    const room3 = async () => {
      const H = await open('H'), A = await open('A', { seed: 2 }), B = await open('B', { lang: 'en', seed: 3 }), L = [H, A, B];
      const code = await mk(H, L); await jn(A, code, L); await jn(B, code, L);
      await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 3, null, 100);
      return { H, A, B, L, code };
    };
    const startBase = async (H, L, B) => {
      await click(H, '#tkl section[data-s=room] [data-a=start]');
      let bc = '';
      for (let i = 0; i < 80 && !bc; i++) { const c = await cardTxt(B); if (c && /Player/.test(c.t)) bc = c.t; await tick(L, 1, 1); }
      const ok = await untilAll(L, () => G.tkw.seg === 'base' && G.tkwBase.on && G.tkwBase.live() && !G.tkw.busy, null, 250);
      return { ok, bc };
    };
    const POS = ([i, d]) => { const e = G.tkwBase.dbg.E()[i], P = e.P, y = e.tw >= 0 ? P.yaw : e.hy, p = [P.p[0] + Math.sin(y) * d, 0, P.p[2] + Math.cos(y) * d]; return [p, Math.atan2(P.p[0] - p[0], P.p[2] - p[2])]; }; // 보초 i 의 앞(+d) · 뒤(-d) 자리 · 그쪽을 보는 방향
    const placeAt = (p, [q, y]) => ev(p, ([q, y]) => { G.tkwBase.dbg.place(q, y); return 1; }, [q, y]);
    const safe = (p, k) => ev(p, k => { const S = G.tkwMap.START; G.tkwBase.dbg.place([S.p[0] - 1.6 * k, 0, S.p[2] + .8 * k], S.yaw); return 1; }, k); // 숲속 시작점 (북한군과 멀리)
    const calm = H => ev(H, () => { if (G.tkwBase.S.alarm) G.tkwBase.dbg.calm(); for (const e of G.tkwBase.dbg.E()) if (e.st === 'alert' || e.st === 'body' || e.st === 'sus') { e.st = e.mode === 'route' || e.mode === 'pp' ? 'patrol' : 'post'; e.sus = 0; e.path = null; } return 1; });
    const freeze = async (H, G2) => { await step(H, 1); await sleep(300); for (const g of G2) await step(g, 3); }; // 방장 멈춤 → 사진이 손님에게 닿음
    const gpos = p => ev(p, () => G.tkwBase.dbg.E().map(e => e.P.p.slice()));
    const homeP = H => ev(H, () => { for (const e of G.tkwBase.dbg.E()) if (e.mode === 'post' && !e.P.dead && e.st !== 'ko') { e.P.p = e.home.slice(); e.P.yaw = e.look = e.hy; e.path = null; e.st = 'post'; } return 1; }); // 경보 뒤 제자리로 걸어가는 보초를 바로 제자리에 (던지기 · 찌르기 시험)

    if (want('base')) {
      let { H, A, B, L, code } = await room3();
      const r0 = await startBase(H, L, B);
      chk(r0.ok, 'base: 시작 → 카드 → 세 페이지 모두 기지');
      chk(r0.bc.includes('Player · NIS Agent · Charlie'), `base: B 카드 'Player · NIS Agent · Charlie' (${r0.bc})`);
      const [pa, pb] = [await pid(A), await pid(B)];
      await tick(L, 30, 2);
      const ld = await Promise.all(L.map(p => ev(p, () => { const s = G.arms.dbg.state(); return [s.slot.join(), s.id, G.arms.slots().map(x => x.t).join('|')].join(' '); })));
      chk(ld.every(x => x === 'k2,k5,, k2 K2|K5|주먹|주사기 ×∞'), `base: 세 페이지 모두 시작 장비 K2 · K5 · 주먹 · 주사기 ∞ (${JSON.stringify(ld)})`);
      /* 북한군 맞춤 · 손님 AI 없음 */
      await freeze(H, [A, B]);
      const [gh, ga] = [await gpos(H), await gpos(A)], dmax = Math.max(...gh.map((q, i) => Math.hypot(q[0] - ga[i][0], q[2] - ga[i][2])));
      chk(dmax < .5, `base: 북한군 자리 A = H (가장 큰 차이 ${dmax.toFixed(3)} m)`);
      const ck0 = await ev(A, () => G.tkwBase.dbg.E().map(e => e.ck)); await tick(L, 10, 2);
      const ck1 = await ev(A, () => G.tkwBase.dbg.E().map(e => e.ck));
      chk(JSON.stringify(ck0) === JSON.stringify(ck1), 'base: 손님 북한군은 think 를 돌지 않음 (ck 그대로)');
      /* 친구 모습 · 꼬리표 */
      const av = await Promise.all(L.map(p => ev(p, () => G.tkwNet.av.list.length)));
      chk(av.every(n => n === 2), `base: 친구 모습 2명씩 (${av})`);
      const th = await ev(H, () => G.tkwNet.dbg.state().tags.map(q => G.tkwNet.cs(q)).sort().join());
      chk(th === '브라보,찰리', `base: H 꼬리표 브라보 · 찰리 (${th})`);
      await safe(H, 0); await safe(A, 2); await safe(B, 5); await tick(L, 8, 2);
      await ev(B, () => { const M = G.tkwNet.mates(), c = [0, 1, 2].map(k => M.reduce((s, m) => s + m.p[k], 0) / M.length), me = G.tkwBase.dbg.me; me.yaw = Math.atan2(c[0] - me.p[0], c[2] - me.p[2]); me.pit = -.05; });
      await tick(L, 4, 1); await render(B, 2); // 화면 위치 (G.project) 는 그린 뒤에 맞음
      const tb = await ev(B, () => [...document.querySelectorAll('#tkg div')].filter(d => d.style.display !== 'none').map(d => d.innerText).join('|'));
      chk(/Alpha/.test(tb) && /Bravo/.test(tb), `base: B 꼬리표 Alpha · Bravo (${tb})`);
      await shot(B, 'game_tags_en.png'); await enScan(B, '기지');
      /* 주먹 기절 (보초 0 뒤 · 못 봄) */
      await placeAt(A, await ev(H, POS, [0, -1.2])); await tick(L, 6, 1);
      await ev(H, q => G.tkwBase.dbg.see(0, q, false), pa); await calm(H);
      const pu = await ev(A, () => { G.arms.dbg.sel(2); G.tkwBase.dbg.aimAt(0, 'body'); return G.arms.dbg.punch(); });
      chk(await until(L, H, () => G.tkwBase.dbg.E()[0].st === 'ko', null, 30), `base: 주먹 → 보초 0 기절 (H st ${await ev(H, () => G.tkwBase.dbg.E()[0].st)} · 주먹 ${pu})`);
      await ev(H, q => G.tkwBase.dbg.see(0, q, null), pa);
      /* 주사기 찌름 (보초 1 뒤) · 수 그대로 */
      await calm(H); await placeAt(A, await ev(H, POS, [1, -1.2])); await tick(L, 6, 1);
      const s0 = await ev(A, () => { document.querySelector('#tkn').textContent = ''; return G.arms.inv.ut.syr; }), sr = await ev(A, () => G.tkwBase.dbg.syr(1));
      chk(await until(L, H, () => G.tkwBase.dbg.E()[1].st === 'dead', null, 30), `base: 주사기 → 보초 1 처치 (${sr})`);
      await tick(L, 3, 1);
      const lgA = await ev(A, () => G.tkwBase.dbg.log().join()), s1 = await ev(A, () => G.arms.inv.ut.syr), tn1 = await ev(A, () => document.querySelector('#tkn').textContent);
      chk(sr === 'syr' && lgA.includes(`bk:1:syr:${pa}`) && s1 === s0, `base: bk how=syr by=A · 주사기 ${s0} → ${s1} (줄지 않음)`);
      chk(!/조용히 처치/.test(tn1), `base: 손님 찌르기 성공 알림은 한 번만 (mod_arms) — bk 가 #tkn 에 또 띄우지 않음 ('${tn1}')`);
      /* 방장이 거절한 찌르기 (이미 쓰러진 보초 1) → bn → 손님 화면의 '조용히 처치' 를 지우고 바로잡음 */
      await ev(A, () => { const s = G.arms.st; s.msg = '조용히 처치'; s.msgT = 1e9; G.tkwNet.send('bs', { i: 1 }); return 1; });
      const bn = await until(L, A, () => G.tkwBase.dbg.log().includes('bn:syr') ? [G.arms.st.msg, G.arms.st.msgT, document.querySelector('#tkn').textContent] : 0, null, 30);
      chk(bn && bn[0] !== '조용히 처치' && bn[1] === 0 && bn[2] === '지금은 처치할 수 없다' && (await ev(H, q => G.tkwBase.dbg.log().join(), pa)).includes(`bs-no:1:${pa}`), `base: 거절된 찌르기 → bn → '조용히 처치' 지움 · '지금은 처치할 수 없다' (${JSON.stringify(bn)})`);
      /* 총알이 친구 모습을 지나감: H → (A) → 보초 9 */
      const [p9] = await ev(H, POS, [9, -6]), [m9] = await ev(H, POS, [9, -3]);
      await placeAt(H, [p9, await ev(H, () => G.tkwBase.dbg.E()[9].hy)]); await placeAt(A, [m9, 0]); await safe(B, 5);
      chk(await until(L, H, q => { const P = G.tkwNet.av.list.find(x => x._av === q); return P && Math.hypot(P.p[0] - G.tkwBase.dbg.E()[9].P.p[0], P.p[2] - G.tkwBase.dbg.E()[9].P.p[2]) < 3.5; }, pa, 60), 'base: H 에서 A 모습이 보초 9 앞');
      const sh9 = await ev(H, () => { G.arms.dbg.sel(1); let k = 0, w = []; for (let i = 0; i < 3 && G.tkwBase.dbg.E()[9].st !== 'dead'; i++) { G.arms.st.ads = 1; G.arms.st.spr = 0; G.tkwBase.dbg.aimAt(9, 'head'); const c = G.cam, d = V3.norm(V3.sub(c.target, c.pos)), r = G.people.ray(c.pos, d); w.push(r ? (r.P === G.tkwBase.dbg.E()[9].P ? 'g9' : r.P._av != null ? 'av' : 'x') + ':' + r.part + ':' + r.t.toFixed(2) : '-', G.tkwMap.solid(c.pos, d, 20).toFixed(2), G.arms.cur); k += G.arms.dbg.fire(1); } return k + ' ' + w.join(','); });
      const st9 = await ev(H, () => [G.tkwBase.dbg.E()[9].st, G.tkwBase.S.hp]);
      chk(/^\d+ g9:/.test(sh9) && !/av:/.test(sh9) && (st9[0] === 'dead' || st9[0] === 'alert'), `base: H 사격이 A 모습을 지나 보초 9 를 맞힘 (${st9} · ${sh9})`);
      /* 손님 처치 (보초 11 뒤에서 머리 — 앞에서는 겨눈 총 · 팔이 머리를 가림) */
      await calm(H); await safe(H, 0); await placeAt(A, await ev(H, POS, [11, -5])); await tick(L, 8, 1);
      const sa = await ev(A, () => { G.arms.dbg.sel(1); const w = []; for (let i = 0; i < 3 && !G.tkwBase.dbg.log().some(x => x.startsWith('bk:11:')); i++) { G.arms.st.ads = 1; G.arms.st.spr = 0; G.tkwBase.dbg.aimAt(11, 'head'); const c = G.cam, d = V3.norm(V3.sub(c.target, c.pos)), r = G.people.ray(c.pos, d); w.push(r ? (r.P === G.tkwBase.dbg.E()[11].P ? 'g11' : 'x') + ':' + r.part : '-'); G.arms.dbg.fire(1); } return w.join(); });
      chk(await until(L, H, () => G.tkwBase.dbg.E()[11].st === 'dead', null, 10), `base: A 머리 사격 → H 보초 11 처치 (0.5초 안 · ${sa} · H ${await ev(H, () => G.tkwBase.dbg.log().slice(-4).join() + ' drop ' + G.tkwNet.D.drop + ' ' + G.tkwBase.dbg.E()[11].st)} · A ${await ev(A, () => G.arms.cur + ' ' + JSON.stringify(G.arms.D.kw || {}))})`);
      await tick(L, 4, 1);
      const pz = await Promise.all([A, B].map(p => ev(p, () => [G.tkwBase.dbg.E()[11].P.pose, G.tkwBase.dbg.log().join()])));
      chk(pz.every(x => x[0] === 'dead' && x[1].includes(`bk:11:dead:${pa}`)), `base: A · B 인형 쓰러짐 · bk by=A (${JSON.stringify(pz.map(x => x[0]))})`);
      /* 시야 · 경보 · 피해 */
      await calm(H); await safe(H, 0); await safe(B, 5);
      await ev(A, () => { window.__tdm = []; const h = G.tkwBase.net.hurt; G.tkwBase.net.hurt = (d, k) => { __tdm.push(k); return h(d, k); }; });
      await placeAt(A, await ev(H, POS, [5, 4])); await tick(L, 4, 1);
      const sv = await until(L, H, q => { const e = G.tkwBase.dbg.E()[5]; return e.sv & 1 << q && e.tg === q ? 1 : 0; }, pa, 80);
      chk(!!sv, 'base: 보초 5 가 A 를 봄 (sv 에 A · tg = A)');
      chk(await until(L, H, () => G.tkwBase.S.alarm === 1, null, 120), 'base: 경보');
      chk(await untilAll([A, B], () => G.tkwBase.S.alarm === 1, null, 20), 'base: A · B 사진 경보');
      const hit = await until(L, A, () => window.__tdm.length && G.tkwBase.S.hp < 100 ? __tdm.join() : 0, null, 300, 2);
      chk(hit && /^g/.test(hit), `base: 보초가 쏨 → A tdm k=g · 체력 줆 (${hit} · ${await ev(A, () => Math.round(G.tkwBase.S.hp))})`);
      await safe(A, 2); await calm(H); await tick(L, 4, 1);
      /* 총소리 경보 (A 가 하늘로 쏨) */
      chk(await ev(H, () => G.tkwBase.S.alarm === 0), 'base: 경보 해제됨');
      await placeAt(A, await ev(H, POS, [11, -20])); await tick(L, 6, 1);
      await ev(A, () => { G.arms.dbg.sel(1); const me = G.tkwBase.dbg.me; me.pit = 1.2; const c = G.cam, e = [me.p[0], me.p[1] + 1.62, me.p[2]]; c.pos = e; c.target = [e[0], e[1] + 5, e[2] + .5]; return G.arms.dbg.fire(1); });
      chk(await until(L, H, () => G.tkwBase.S.alarm === 1, null, 20), 'base: A 총소리 → H 경보');
      await safe(A, 2); await calm(H); await tick(L, 3, 1);
      /* 알아챈 보초도 찌름 (앞에서 · 방장이 A 를 보게 함) */
      await calm(H); await homeP(H); await tick(L, 2, 1); await placeAt(A, await ev(H, POS, [6, 1.2])); await tick(L, 6, 1); // 앞에서 (뒤는 지휘소 벽)
      await ev(H, q => G.tkwBase.dbg.see(6, q, true), pa); await tick(L, 2, 1);
      const r1 = await ev(A, () => G.tkwBase.dbg.syr(6));
      chk(r1 === 'syr' && await until(L, H, () => G.tkwBase.dbg.E()[6].st === 'dead', null, 30), `base: 알아챈 보초 6 도 주사기로 처치 (${r1} · H ${await ev(H, () => G.tkwBase.dbg.E()[6].st)})`);
      chk(await ev(A, s => G.arms.inv.ut.syr === s, s1), 'base: 주사기 수 그대로');
      await ev(H, q => G.tkwBase.dbg.see(6, q, null), pa); await calm(H);
      /* 손님이 던진 주사기 (10 m) → 방장 판정 → 처치 · B 에도 날아가는 모습 */
      await homeP(H); await tick(L, 2, 1);
      const gs = await ev(H, SPOT, { d: [10, 9, 11, 8, 12], post: 1, not: [] }) || await ev(H, SPOT, { d: [10, 9, 11, 8, 12], not: [] });
      chk(!!gs, `base: 손님 던질 자리 찾음 (${JSON.stringify(gs)})`);
      if (gs) {
        await safe(H, 0); await safe(B, 5); await ev(H, ([i, q]) => G.tkwBase.dbg.see(i, q, false), [gs.i, pa]);
        await placeAt(A, [gs.p, gs.yaw]); await tick(L, 8, 1);
        const sg0 = await ev(A, () => G.arms.inv.ut.syr), rg = await ev(A, i => G.tkwBase.dbg.syr(i), gs.i);
        const dg = await until(L, H, i => G.tkwBase.dbg.E()[i].st === 'dead', gs.i, 40);
        await tick(L, 4, 1);
        const zh = await ev(H, () => G.tkwBase.dbg.log().join()), za = await ev(A, () => [G.tkwBase.dbg.log().join(), G.arms.inv.ut.syr, document.querySelector('#tkn').textContent]), zb = await ev(B, () => G.tkwBase.dbg.log().join());
        chk(rg === 'syrt' && dg && zh.includes(`bj:${pa}`) && zh.includes(`dk:${gs.i}:${pa}`), `base: A 가 ${gs.L} m 던짐 → H 판정 bj → 보초 ${gs.i} 처치 (${rg} · H ${zh.split(',').slice(-4).join(' ')})`);
        chk(za[0].includes(`bk:${gs.i}:syrt:${pa}`) && za[1] === sg0 && /조용히 처치/.test(za[2]), `base: A 에 bk how=syrt · 주사기 ${sg0} → ${za[1]} · 알림 (${za[2]})`);
        chk(zb.includes(`bd:${pa}`) && zb.includes(`bk:${gs.i}:syrt:${pa}`), `base: B 에 날아가는 주사기 (bd) · 처치 (bk) (${zb.split(',').slice(-4).join(' ')})`);
        await ev(H, ([i, q]) => G.tkwBase.dbg.see(i, q, null), [gs.i, pa]);
      }
      /* 손님이 벽 너머로 던짐 → 방장 다트가 벽에 막힘 */
      await calm(H); await homeP(H); await tick(L, 2, 1);
      const gw = await ev(H, SPOT, { d: [9, 10, 8, 11, 12, 7], wall: 1, not: [] });
      if (gw) {
        await ev(H, ([i, q]) => G.tkwBase.dbg.see(i, q, false), [gw.i, pa]);
        await placeAt(A, [gw.p, gw.yaw]); await tick(L, 8, 1);
        const rw = await ev(A, i => G.tkwBase.dbg.syr(i), gw.i); await tick(L, 20, 1);
        const zw = await ev(H, i => [G.tkwBase.dbg.E()[i].st, G.tkwBase.dbg.log().filter(x => x.startsWith('bj')).slice(-1).join()], gw.i);
        chk(rw === 'syrt' && zw[0] !== 'dead', `base: A 가 벽 너머로 던짐 → 보초 ${gw.i} 살아 있음 (${rw} · ${zw} · 벽 ${gw.t} m / ${gw.L} m)`);
        await ev(H, ([i, q]) => G.tkwBase.dbg.see(i, q, null), [gw.i, pa]);
      } else chk(false, 'base: 손님 벽 너머 자리 찾음');
      await calm(H);
      await safe(A, 2); await calm(H); await tick(L, 3, 1);
      /* 손님 던지기 둘이 한꺼번에 도착 (전송 흔들림 · 방장 프레임 멈춤 — 같은 S.t) → 방장 양동이 (실제 시간) 가 둘 다 받음 */
      await tick(L, 70, 1); // 벽 다트 사라짐 · 양동이 다시 참
      const jpp = await ev(A, () => { const p = G.tkwBase.dbg.me.p, h = [p[0], p[1] + 1.4, p[2]]; G.tkwNet.send('bj', { p: h, v: [0, -34, 0] }); G.tkwNet.send('bj', { p: h, v: [0, -34, 0] }); return p.slice(); }); // 발밑으로 (아무도 안 맞음)
      const jdn = await until(L, H, ([q, p]) => { const n = G.tkwBase.dbg.darts().filter(d => d.by === q && d.own && Math.hypot(d.p[0] - p[0], d.p[2] - p[2]) < .8).length; return n >= 2 ? n : 0; }, [pa, jpp], 20);
      const jlg = await ev(H, () => G.tkwBase.dbg.log().slice(-6).join());
      chk(jdn >= 2 && !jlg.includes(`bj-no:${pa}`), `base: 손님 던지기 둘이 한꺼번에 와도 방장이 둘 다 받음 (다트 ${jdn} · ${jlg})`);
      /* 정보 */
      const it = await ev(H, () => { const i = G.tkwMap.items.find(q => !q.got); return { k: i.k, p: i.p }; }), n0 = await Promise.all([A, B].map(p => ev(p, () => G.tkwBase.S.intel.length)));
      await placeAt(A, [[it.p[0] + .8, 0, it.p[2]], -Math.PI / 2]); await tick(L, 6, 1);
      await ev(A, k => G.tkwBase.dbg.takeK(k), it.k);
      chk(await until(L, H, k => G.tkwMap.items.find(q => q.k === k).got, it.k, 20), 'base: A [E] → H 정보 획득');
      await tick(L, 3, 1);
      const ni = await Promise.all([A, B].map(p => ev(p, () => [G.tkwBase.S.intel.length, document.querySelector('#tkn').textContent])));
      chk(ni[0][0] === n0[0] + 1 && ni[1][0] === n0[1] + 1 && /중요정보 획득/.test(ni[0][1]) && /Intel/i.test(ni[1][1]), `base: A · B 정보 +1 · 알림 (${JSON.stringify(ni)})`);
      await enScan(B, '정보 알림');
      await safe(A, 2); await calm(H);
      /* 손님 쓰러짐 → 10초 뒤 친구 곁 (B 도 같이 — 영어 알림) */
      await tick(L, 2, 1);
      await ev(H, ([a, b]) => { G.tkwNet.dbg.hurtP(a, 999); G.tkwNet.dbg.hurtP(b, 999); }, [pa, pb]);
      await tick(L, 3, 1);
      const dn = await ev(A, () => document.querySelector('#tkd').innerText.replace(/\s+/g, ' '));
      chk(/쓰러졌다/.test(dn) && /10초 뒤 친구 곁에서 다시/.test(dn), `base: A 쓰러짐 알림 (${dn})`);
      const dnb = await ev(B, () => document.querySelector('#tkd').innerText.replace(/\s+/g, ' '));
      chk(/You are down/.test(dnb), `base: B 쓰러짐 알림 영어 (${dnb})`); await enScan(B, '쓰러짐');
      await render(A); await shot(A, 'game_down_ko.png');
      chk(await ev(H, () => !G.tkwNet.failShown && G.tkwBase.S.dead === 0), 'base: 방장이 서 있으면 실패 아님');
      let inv = 0; const fA = () => ev(H, q => { const m = G.tkwNet.mate(q); return m ? m.f : 0; }, pa);
      for (let i = 0; i < 70; i++) { await tick(L, 1, 3, 40); if (await fA() & 32) inv++; } // 10.5초 (게임 시계)
      const rv = await ev(A, () => { const S = G.tkwBase.S, me = G.tkwBase.dbg.me, d = Math.min(...G.tkwNet.mates().map(m => Math.hypot(m.raw[0] - me.p[0], m.raw[2] - me.p[2]))); return { dead: S.dead, hp: Math.round(S.hp), d: +d.toFixed(2) }; });
      chk(rv.dead === 0 && rv.hp === 100 && rv.d < 3, `base: A 10초 뒤 친구 곁에서 다시 (${JSON.stringify(rv)})`);
      let fe = 32; for (let i = 0; i < 40 && fe; i++) { await tick(L, 1, 3, 40); fe = await fA() & 32; if (fe) inv++; } // 무적 3초가 끝날 때까지
      chk(inv >= 1 && fe === 0, `base: H 에서 A 무적 비트 32 잠깐 → 꺼짐 (보임 ${inv}번)`);
      /* 방장 혼자 쓰러짐 → 실패 아님 · 10초 뒤 다시 */
      await safe(H, 0); await safe(A, 2); await safe(B, 5); await tick(L, 2, 1);
      await ev(H, () => G.tkwBase.dbg.hurt(999));
      chk(await ev(H, () => !!G.tkwBase.S.dead), 'base: 방장 쓰러짐');
      await tick(L, 50, 2, 40);
      chk(await ev(H, () => !G.tkwNet.failShown && !document.querySelector('#tkcard').classList.contains('v')), 'base: 손님이 서 있으면 실패 카드 없음');
      chk(await until(L, H, () => G.tkwBase.S.dead === 0 && Math.round(G.tkwBase.S.hp) === 100, null, 60, 3), 'base: 방장 10초 뒤 다시');
      /* 탈출 (모두 6 m 안) */
      await until(L, H, () => ['lift', 'gone'].includes(G.tkwBase.S.sgo), null, 500, 3); // 고선옥 헬기가 뜬 뒤 (떠남 알림이 탈출 알림을 덮지 않게 — 지휘소 가까이에서 시험하면 일찍 걸어감)
      await ev(H, () => { for (const e of G.tkwBase.dbg.E()) { e.st = 'dead'; e.P.dead = true; } G.tkwBase.dbg.calm(); G.tkwBase.dbg.all(); const X = G.tkwMap.EXTRACT; G.tkwBase.dbg.place([X[0], 0, X[2]], 0); }); // 북한군을 치움 (탈출 · 무전만 봄)
      await tick(L, 12, 2);
      const ex = await ev(H, () => [G.tkwBase.S.phase, document.querySelector('#tko small').textContent, document.querySelector('#tkn').textContent]);
      chk(ex[0] === 'escape' && ex[1] === '탈출 지점까지 0 m · 1/3명' && ex[2] === '모두 탈출 지점에 모여야 해요', `base: 혼자 탈출 지점 → 기다림 (${JSON.stringify(ex)})`);
      const exb = await ev(B, () => document.querySelector('#tko small').textContent); chk(/^Extraction point: \d+ m · 1\/3$/.test(exb), `base: B 탈출 줄 영어 (${exb})`);
      for (const [p, k] of [[A, 1], [B, 2]]) await ev(p, k => { const X = G.tkwMap.EXTRACT; G.tkwBase.dbg.place([X[0] + k, 0, X[2]], 0); }, k);
      chk(await untilAll(L, () => G.tkwBase.S.phase === 'radio', null, 60), 'base: 모두 모임 → 세 페이지 무전');
      /* 무전: A · B · H (부대 세 개) */
      for (const p of L) await embSpy(p);
      for (const p of L) { const h = await radHud(p), en = p === B; chk(h.t.join('|') === (en ? RADE : RADK).join('|') && h.b === BTN(en ? EME : EMK), `base: ${p.nm} 무전 목표 · 안내 1~3 · 호출 0/3 · 단추 세 개${en ? ' (영어)' : ''} (${JSON.stringify(h)})`); }
      await enScan(B, '무전');
      await ev(B, () => { G.tkwNet.send('bc', { i: 3 }); G.tkwNet.send('bc', { i: 4 }); return 1; }); await ev(A, () => { G.tkwBase.dbg.callR(4); return 1; }); await tick(L, 8, 2); // 1.00 손님처럼 4 · 5번 부대 요청
      const bx = await ev(H, () => [G.tkwBase.S.radio.length, G.tkwBase.S.radio.join(), G.tkwBase.S.rc, document.querySelectorAll('#tbr button').length, document.querySelectorAll('#tbr button.ing, #tbr button.ok').length].join('|'));
      chk(bx === '3|0,0,0|-1|3|0', `base: 방장은 없는 부대 번호 요청 (bc 3 · 4) 을 버림 (${bx})`);
      let rr = true;
      for (const [p, i] of [[A, 0], [B, 1], [H, 2]]) { await until(L, p, i => G.tkwBase.S.rc < 0 && !G.tkwBase.S.radio[i], i, 40); await ev(p, i => G.tkwBase.dbg.callR(i), i); rr = rr && !!(await until(L, H, i => G.tkwBase.S.radio[i] === 2, i, 60, 2)); } // 부르는 쪽 사진이 '호출 중 없음' 일 때
      chk(rr, 'base: 누구나 무전 (A · B · H)');
      const rb = await until(L, B, () => G.tkwBase.S.radio.join() === '2,2,2' && document.querySelectorAll('#tbr button.ok').length === 3, null, 20); chk(!!rb, `base: B 무전 단추 사진대로 (${await ev(B, () => G.tkwBase.S.radio.join())})`);
      for (const p of L) { // 부대 마크 알림: 누가 부르든 세 페이지 모두 (B 영어)
        const e = await until(L, p, k => G.tkwEmb.radio.dbg().slots.join() === k ? G.tkwEmb.radio.dbg() : 0, OKS, 40, 1), en = p === B;
        chk(e && e.shown.length === NU && e.shown.every(x => x >= 1) && e.log.slice(0, NU).join() === (en ? EME : EMK).join() && e.alt[0] === (en ? UN(EME, 0) + ' emblem' : UN(EMK, 0) + ' 마크'), `base: ${p.nm} 호출마다 부대 마크 알림 → 칸 3개 채움${en ? ' (영어)' : ''} (${JSON.stringify(e && [e.shown, e.slots, e.log, e.alt[0]])})`);
      }
      chk(await untilAll(L, () => G.tkw.seg === 'heli', null, 250, 2), 'base: 호출 완료 → 모두 헬기 구간');
      for (const p of L) { const c = await embCards(p), t = await ev(p, () => __ct[0]), en = p === B; chk(EMBH(en).test(c) && t && t.t.startsWith((en ? HCE : HCK) + ' / ') && t.cls === 'u2', `base: ${p.nm} 헬기 역할 카드에 늑대 + SDT 마크 · 두 부대 이름${en ? ' (영어)' : ''} (${c} · ${JSON.stringify(t)})`); }
      /* 실패 → 체크포인트에서 다시 */
      await ev(H, () => G.tkwNet.dbg.go('base'));
      chk(await untilAll(L, () => G.tkw.seg === 'base' && G.tkwBase.live() && !G.tkw.busy, null, 250), 'base: go(base) → 모두 기지');
      await tick(L, 35, 2);
      const ep0 = await ev(H, () => G.tkwNet.ep);
      await ev(H, () => G.tkwBase.dbg.fail());
      chk(await until(L, H, () => document.querySelector('#tkcard nav button') ? 1 : 0, null, 80), 'base: 모두 쓰러짐 → 방장 실패 카드');
      const fc = await Promise.all(L.map(p => cardTxt(p)));
      chk(fc[0] && fc[0].n === 2, `base: 방장 카드 단추 2개 (${JSON.stringify(fc[0])})`);
      chk(fc[1] && fc[1].n === 1 && fc[1].t.includes('방장이 다시 시작하기를 기다리는 중') && fc[1].t.includes('방 나가기'), `base: A 기다리는 카드 + 방 나가기 (${JSON.stringify(fc[1])})`);
      chk(fc[2] && fc[2].n === 1 && fc[2].t.includes('Waiting for the host to restart') && fc[2].t.includes('Leave Room'), `base: B 기다리는 카드 영어 (${JSON.stringify(fc[2])})`);
      await enScan(B, '실패 카드');
      await click(B, '#tkcard nav button[data-i="0"]');
      const cfB = await until(L, B, () => { const c = document.querySelector('#tkcard'); return /Leave the room\?/.test(c.innerText) && c.querySelectorAll('nav button').length === 2 ? c.innerText.replace(/\s+/g, ' ') : 0; }, null, 40);
      chk(!!cfB, `base: B Leave Room → 확인 카드 영어 (${cfB})`); await enScan(B, '나가기 확인 카드');
      await click(B, '#tkcard nav button[data-i="1"]');
      chk(await until(L, B, () => /Waiting for the host to restart/.test(document.querySelector('#tkcard').innerText) && G.net.state === 'room', null, 40), 'base: B 돌아가기 → 기다리는 카드');
      await click(H, '#tkcard nav button[data-i="0"]');
      chk(await untilAll(L, () => !document.querySelector('#tkcard').classList.contains('v') && G.tkwBase.live(), null, 80), 'base: 체크포인트에서 다시 → 카드 닫힘 · 모두 다시');
      const ep1 = await Promise.all(L.map(p => ev(p, () => G.tkwNet.ep)));
      chk(ep1.every(e => e === ((ep0 + 1) & 255)), `base: ep +1 (${ep0} → ${ep1})`);
      const dcp = await Promise.all(L.map(p => ev(p, () => { const c = G.tkwBase.cp(), me = G.tkwBase.dbg.me; return +Math.hypot(me.p[0] - c.p[0], me.p[2] - c.p[2]).toFixed(2); })));
      chk(dcp.every(d => d < 4), `base: 모두 체크포인트 4 m 안 (${dcp})`);
      /* 일시정지 */
      await tick(L, 5, 1);
      await ev(A, () => G.desktop.pause());
      chk(await until(L, H, q => { const m = G.tkwNet.mate(q); return m && m.away; }, pa, 10), 'base: A 일시정지 → H 에서 A 자리 비움 (0.5초 안)');
      const tH0 = await ev(H, () => G.tkwBase.S.t); await tick(L, 5, 1);
      const pa0 = await ev(A, () => [G.paused, G.tkwBase.S.t]), tH1 = await ev(H, () => G.tkwBase.S.t);
      chk(pa0[0] === false && tH1 > tH0, `base: A 세계는 그대로 · H 시간 흐름 (${pa0[0]} · ${tH0.toFixed(2)} → ${tH1.toFixed(2)})`);
      await ev(A, () => G.desktop.resume()); await tick(L, 3, 1);
      await ev(H, () => G.desktop.pause()); await tick(L, 4, 1);
      const pzA = await Promise.all([A, B].map(p => ev(p, () => [G.paused, G.tkwBase.S.t, document.querySelector('#tkw').innerText])));
      await tick(L, 5, 1);
      const pzB = await Promise.all([A, B].map(p => ev(p, () => G.tkwBase.S.t)));
      chk(pzA.every(x => x[0] === true) && pzB.every((t, i) => t === pzA[i][1]), `base: H 일시정지 → A · B 멈춤 (${JSON.stringify(pzA.map(x => x[0]))})`);
      chk(pzA[0][2].includes('방장이 일시정지했어요') && pzA[1][2].includes('The host paused the game'), `base: #tkw 방장이 일시정지했어요 (${pzA.map(x => x[2]).join(' | ')})`);
      await render(A); await shot(A, 'game_hostpaused_ko.png'); await enScan(B, '방장 일시정지');
      await ev(H, () => G.desktop.resume()); await tick(L, 4, 1);
      const rs = await Promise.all(L.map(p => ev(p, () => G.paused)));
      chk(rs.every(x => x === false), `base: H 다시 → 모두 다시 (${rs})`);
      await render(H); await shot(H, 'game_chips_ko.png');
      /* 늦게 참가 */
      const C = await open('C', { seed: 7 }); L = [H, A, B, C];
      await ev(C, () => { window.__busy = []; const w = document.querySelector('#tkl section[data-s=busy] .w'); new MutationObserver(() => __busy.push(w.textContent)).observe(w, { childList: true, characterData: true, subtree: true }); });
      await jn(C, code, L, false);
      chk(await until(L, C, () => G.tkw.seg === 'base' && G.tkwBase.live() && !G.tkw.busy, null, 300), 'base: C 늦게 참가 → 기지');
      const cb = await ev(C, () => __busy.join('|')); chk(cb.includes('이미 시작한 방이에요 · 곧 들어가요'), `base: C 기다림 줄 (${cb})`);
      const pc = await pid(C);
      const cn = await ev(C, () => { const me = G.tkwBase.dbg.me; return +Math.min(...G.tkwNet.mates().map(m => Math.hypot(m.raw[0] - me.p[0], m.raw[2] - me.p[2]))).toFixed(2); });
      chk(cn < 3, `base: C 친구 곁 (${cn} m)`);
      let ci = 0; for (let i = 0; i < 40; i++) { const f = await ev(H, q => { const m = G.tkwNet.mate(q); return m ? m.f : 0; }, pc); if (f & 32) ci++; else if (ci) break; await tick(L, 1, 2, 40); }
      chk(ci >= 1, `base: H 에서 C 무적 비트 32 (${ci}번)`);
      await freeze(H, [C]);
      const [gh2, gc2] = [await gpos(H), await gpos(C)], dm2 = Math.max(...gh2.map((q, i) => Math.hypot(q[0] - gc2[i][0], q[2] - gc2[i][2])));
      chk(dm2 < .5, `base: C 북한군 인형 = H (${dm2.toFixed(3)} m)`);
      chk(await ev(H, () => G.tkwNet.D.late) === 1, 'base: D.late = 1');
      await ends(L, 'base');
      /* 방장이 나감 */
      await ev(H, () => G.tkwNet.leave());
      const G3 = [A, B, C];
      chk(await untilAll(G3, () => { const c = document.querySelector('#tkcard'); return c.classList.contains('v') && /방이 닫혔어요|The room was closed/.test(c.innerText) && /방장이 나갔어요|The host left/.test(c.innerText); }, null, 150), 'base: 방장 나감 → 손님 카드 방이 닫혔어요 · 방장이 나갔어요');
      for (const p of G3) await click(p, '#tkcard nav button');
      chk(await untilAll(G3, () => G.net.state === 'off' && getComputedStyle(document.querySelector('#ov [data-p=mp]')).display !== 'none', null, 60), 'base: 확인 → 멀티플레이 화면 · off');
      await enScan(B, '방 닫힘');
      await close(...L);
    }

    /* ───────── flow ───────── */
    if (want('flow')) {
      const { H, A, B, L } = await room3();
      chk((await startBase(H, L, B)).ok, 'flow: 시작 → 모두 기지');
      await ev(H, () => G.tkwNet.dbg.go('heli'));
      chk(await untilAll(L, () => G.tkw.seg === 'heli' && G.tkwAir.on, null, 250, 2), 'flow: go(heli) → 모두 헬기');
      const htB = await until(L, B, () => { const t = [...document.querySelectorAll('#tkat0 > *')].map(e => e.textContent); return +getComputedStyle(document.querySelector('#tkat0')).opacity > 0 && t[0] ? t : 0; }, null, 120, 1);
      chk(htB && htB.join(' / ') === [HUE, 'New Base · Helicopter Sortie', 'Third Korean Wars'].join(' / '), `flow: B 헬기 구간 제목에 두 부대 (영어) (${JSON.stringify(htB)})`);
      await enScan(B, '헬기');
      await ev(H, () => G.tkwAir.dbg.jump('land'));
      for (const p of L) await embSpy(p);
      chk(await untilAll(L, () => G.tkw.seg === 'nuke' && G.tkwAir.on, null, 600, 3), 'flow: 방장 착륙 → 모두 핵');
      for (const p of L) { const c = await embCards(p); chk(c === EMBC(p === B), `flow: ${p.nm} 핵 역할 카드에 미국 중앙정보국 (CIA) 마크 (${c})`); }
      await enScan(B, '핵');
      await ev(H, () => G.tkwAir.dbg.jump('boom'));
      chk(await untilAll(L, () => G.tkw.cr === 1, null, 900, 3), 'flow: 방장 핵 → 끝 카드 → 모두 크레딧');
      const cuB = await ev(B, () => [...document.querySelectorAll('#tkc .tke-u span')].map(s => s.querySelector('img').alt + ':' + s.querySelector('b').textContent).join(' / '));
      chk(cuB === EME.map(x => { const n = x.split(':')[1]; return n + ' emblem:' + n; }).join(' / '), `flow: B 크레딧 부대 마크 줄 영어 (${cuB})`);
      const csB = await ev(B, () => [...document.querySelectorAll('#tkc p.c')].map(e => e.textContent));
      chk(csB[1] === 'Helicopter Sortie · ' + HUE && await NOOLD(B), `flow: B 크레딧 이야기 줄 Helicopter Sortie · 두 부대 (영어) · 없어진 부대 없음 (${JSON.stringify(csB)})`);
      await enScan(B, '크레딧');
      await click(A, '#tkc .sk');
      chk(await until(L, A, () => G.tkwNet.ui.scr === 'room' && /방장이 시작하기를 기다리는 중/.test(document.querySelector('#tkl section[data-s=room] .wt').innerText), null, 60), 'flow: A 크레딧 건너뛰기 → 방 화면 (방장이 시작하기를 기다리는 중)');
      await click(H, '#tkc .sk');
      chk(await untilAll(L, () => !G.tkw.cr && G.tkwNet.ui.scr === 'room' && G.net.room.st === 'lobby', null, 100), 'flow: H 건너뛰기 → tback → 모두 방 화면 · lobby');
      await enScan(B, '방 화면 (돌아옴)');
      chk((await startBase(H, L, B)).ok, 'flow: 다시 시작 → 모두 기지');
      await ends(L, 'flow'); await close(...L);
    }

    /* ───────── heli · nuke (레인 B) 공통: 새 방 (H · A ko · B en 터치 844×390) → 시작 → 기지 → 하늘 구간 ───────── */
    const roomAir = async () => {
      const H = await open('H'), A = await open('A', { seed: 2 }), B = await open('B', { lang: 'en', seed: 3, q: '&touch', vw: { width: 844, height: 390 } }), L = [H, A, B];
      const code = await mk(H, L); await jn(A, code, L); await jn(B, code, L);
      await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 3, null, 100);
      return { H, A, B, L, code };
    };
    const AS = p => ev(p, () => { const S = G.tkwAir.dbg.S; return S ? { seg: S.seg, ph: S.ph, hp: Math.round(S.hp), dn: !!S.dn, xf: !!S.xf, p: S.p.slice(), card: !!S.card, n: S.n | 0, bomb: S.bomb ? S.bomb.by : null } : null; });
    const tkac = p => ev(p, () => { const c = document.querySelector('#tkac'); return c && getComputedStyle(c).display !== 'none' ? { t: c.innerText.replace(/\s+/g, ' ').trim(), btn: getComputedStyle(c.querySelector('button')).display !== 'none' } : null; });
    const alog = p => ev(p, () => G.tkwAir.dbg.log().join(','));
    const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const tdmSpy = p => ev(p, () => { window.__tdm = []; const N = G.tkwAir.net; if (!N.__h) { N.__h = N.hurt; N.hurt = (d, k) => { __tdm.push(k + ':' + d); return N.__h(d, k); }; } return 1; }); // 받은 피해 (tdm) 기록
    const airGo = async (H, L, seg) => { await ev(H, s => G.tkwNet.dbg.go(s), seg); return untilAll(L, s => G.tkw.seg === s && G.tkwAir.on && G.tkwAir.net.live() && !G.tkw.busy, seg, 300, 2); };
    const allDown = async (H, L, pids) => { // 모두 격추 → 방장 실패 카드 (다시 하기) · 손님 기다리는 카드
      await ev(H, q => { G.tkwNet.dbg.hurtP(G.net.pid, 500, 'gn'); for (const p of q) G.tkwNet.dbg.hurtP(p, 500, 'gn'); }, pids);
      return until(L, H, () => G.tkwAir.dbg.S.xf, null, 80);
    };

    if (want('heli')) {
      const { H, A, B, L, code } = await roomAir();
      chk((await startBase(H, L, B)).ok, 'heli: 시작 → 모두 기지');
      const [pa, pb] = [await pid(A), await pid(B)];
      chk(await airGo(H, L, 'heli'), 'heli: go(heli) → 모두 헬기 (멀티플레이 갈래 · net.live)');
      /* 편대 자리 (모든 화면이 같은 식) · 친구 헬기 꼬리표 */
      await tick(L, 4, 1); await freeze(H, [A, B]);
      const sA = await AS(A), sH = await ev(H, q => [G.tkwAir.dbg.slot(q), G.tkwAir.dbg.S.p.slice(), G.tkwAir.dbg.S.ph], pa), sB = await AS(B), sHB = await ev(H, q => G.tkwAir.dbg.slot(q), pb);
      const dA = d3(sA.p, sH[0]), dB = d3(sB.p, sHB), gap = d3(sH[0], sH[1]);
      chk(dA < 5 && dB < 5 && gap > 15, `heli: A · B 헬기 = 방장이 계산한 편대 자리 (A ${dA.toFixed(2)} m · B ${dB.toFixed(2)} m · 편대장과 ${gap.toFixed(1)} m · ${sH[2]})`);
      chk(await until(L, H, q => G.tkwNet.dbg.state().tags.sort().join() === q, [pa, pb].sort().join(), 20), `heli: H 꼬리표 = A · B 헬기 (${await ev(H, () => G.tkwNet.dbg.state().tags.join())})`);
      chk(await until(L, H, () => G.tkwAir.dbg.S.ph === 'fly', null, 200, 2) && await untilAll([A, B], () => G.tkwAir.dbg.S.ph === 'fly', null, 40), 'heli: 이륙 → 모두 fly (손님 단계 = 방장 사진)');
      await tick(L, 6, 1); await render(B, 2);
      const tb = await ev(B, () => [...document.querySelectorAll('#tkg div')].filter(d => d.style.display !== 'none').map(d => d.innerText).join('|'));
      chk(/Alpha/.test(tb) && /Bravo/.test(tb), `heli: B 꼬리표 Alpha · Bravo (${tb})`);
      const tf = await ev(B, () => { const b = document.querySelector('#tkaT [data-a=fire]'); return !!b && b.classList.contains('v'); });
      chk(tf, 'heli: B 터치 사격 단추 보임');
      await enScan(B, '헬기'); await shot(B, 'air_heli_touch_en.png'); await render(A, 2); await shot(A, 'air_heli_ko.png');
      /* 터치 사격 → 방장 화면에 B 의 총 (쏜 수) */
      const n0 = await ev(H, q => G.tkwNet.mate(q).shots, pb);
      await ev(B, () => { const b = document.querySelector('#tkaT [data-a=fire]'), r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })); return 1; });
      await tick(L, 14, 1);
      const nB = await AS(B), n1 = await ev(H, q => G.tkwNet.mate(q).shots, pb);
      await ev(B, () => { const b = document.querySelector('#tkaT [data-a=fire]'); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 })); return 1; });
      chk(nB.n > 0 && n1 !== n0, `heli: B 터치 사격 → B 쏨 (${nB.n}) · H 가 B 총을 봄 (쏜 수 ${n0} → ${n1})`);
      /* 방장 적 → 손님 인형 (AI 없음) · A 명중 → 방장 격추 판정 → 모두 ak by=A */
      await ev(H, () => G.tkwAir.dbg.force(-1)); // 적이 쏘지 않게 (이 검사 동안)
      const id = await ev(H, () => G.tkwAir.dbg.spawn('nkt').id);
      chk(await until(L, A, q => G.tkwAir.dbg.ids().includes(q), id, 40) && await ev(A, () => G.tkwAir.dbg.E.every(e => e.ib && !e.sta)), `heli: 방장 적 ${id} → A 인형 (AI 없음)`);
      let killed = false, fireSeen = false;
      for (let i = 0; i < 400 && !killed; i++) {
        await ev(A, q => { const d = G.tkwAir.dbg.aimAt(q); G.tkwAir.dbg.fire(d && d < 850); return d; }, id); await tick(L, 1, 1);
        const r = await ev(H, ([q, a]) => [!G.tkwAir.dbg.ids().includes(q), !!(G.tkwNet.mate(a) || {}).fire], [id, pa]); killed = r[0]; fireSeen = fireSeen || r[1];
      }
      await ev(A, () => G.tkwAir.dbg.fire(0)); await tick(L, 4, 1);
      const lk = await Promise.all(L.map(alog));
      chk(killed && lk.every(s => s.includes(`ak:${id}:${pa}`)), `heli: A 사격 → 방장 격추 → 모두 ak by=A (${killed} · ${lk.map(s => s.split(',').filter(x => x.startsWith('ak')).join(' ')).join(' | ')})`);
      chk(fireSeen, 'heli: H 가 A 사격을 봄 (mate.fire)');
      const hn = await ev(H, () => G.tkwAir.dbg.log().filter(x => x.startsWith('ah-no')).length); chk(hn === 0, `heli: 거절된 명중 없음 (${hn})`);
      /* 적이 A 를 노림 → tdm (gn · rk) */
      await until(L, A, () => !G.tkwAir.dbg.S.dn && !G.tkwNet.invOn, null, 260);
      await tdmSpy(A); await ev(H, q => { G.tkwAir.dbg.force(q); G.tkwAir.dbg.spawn('nka'); G.tkwAir.dbg.spawn('cna'); }, pa);
      const hit = await until(L, A, () => window.__tdm.length && G.tkwAir.dbg.S.hp < 100 ? __tdm.join() : 0, null, 600, 1);
      chk(hit && /^(gn|rk):/.test(hit), `heli: 적이 A 를 노림 → tdm gn · rk → 체력 줆 (${hit} · ${(await AS(A)).hp})`);
      await ev(H, () => G.tkwAir.dbg.force(-1));
      /* 격추 → 알림 → 10초 뒤 편대 자리 (무적 3초) */
      await until(L, A, () => !G.tkwAir.dbg.S.dn && !G.tkwNet.invOn, null, 260);
      await ev(H, q => G.tkwNet.dbg.hurtP(q, 500, 'gn'), pa);
      chk(await until(L, A, () => G.tkwAir.dbg.S.dn && G.tkwNet.dbg.state().down, null, 30), 'heli: A 격추 (dn) · 알림');
      const dt0 = await ev(A, () => document.querySelector('#tkd').innerText.replace(/\s+/g, ' '));
      chk(/헬기가 격추되었다/.test(dt0) && /초 뒤 다시 합류/.test(dt0), `heli: A 알림 (${dt0})`);
      chk(await until(L, H, q => { const m = G.tkwNet.mate(q); return m && m.down && !G.tkwNet.dbg.state().tags.includes(q); }, pa, 30), 'heli: H 화면 A 격추 (mate.down · 헬기 · 꼬리표 없음)');
      chk(await until(L, A, () => !G.tkwAir.dbg.S.dn && G.tkwAir.dbg.S.hp === 100 && G.tkwNet.invOn, null, 260, 1), 'heli: 10초 뒤 A 다시 합류 (체력 100 · 무적 3초)');
      await freeze(H, [A, B]);
      const rj = d3((await AS(A)).p, await ev(H, q => G.tkwAir.dbg.slot(q), pa)); chk(rj < 5, `heli: 다시 합류 = 편대 자리 (${rj.toFixed(2)} m)`);
      /* 모두 격추 → 실패 (방장 카드 + 다시 하기 · 손님 기다림) → 다시 하기 (방장만) */
      await until(L, A, () => !G.tkwNet.invOn, null, 80);
      chk(await allDown(H, L, [pa, pb]), 'heli: 모두 격추 1.7초 → 방장 실패');
      const cH = await tkac(H); chk(!!cH && /임무 실패/.test(cH.t) && /헬기가 격추되었다/.test(cH.t) && cH.btn, `heli: H 카드 '임무 실패 · 헬기가 격추되었다' + 다시 하기 (${JSON.stringify(cH)})`);
      chk(await untilAll([A, B], () => G.tkwAir.dbg.S.xf, null, 40), 'heli: 손님 실패 카드');
      const cA = await tkac(A), cB = await tkac(B);
      chk(!!cA && /방장이 다시 시작하기를 기다리는 중/.test(cA.t) && !cA.btn, `heli: A 카드 '방장이 다시 시작하기를 기다리는 중' (단추 없음) (${JSON.stringify(cA)})`);
      chk(!!cB && /Mission Failed/.test(cB.t) && /Waiting for the host to restart/.test(cB.t) && !cB.btn, `heli: B 카드 영어 (${JSON.stringify(cB)})`);
      await enScan(B, '헬기 실패'); await shot(B, 'air_heli_fail_en.png'); await shot(H, 'air_heli_fail_ko.png');
      const ep0 = await ev(H, () => G.tkwNet.ep);
      await click(H, '#tkac button');
      chk(await untilAll(L, e => G.tkwNet.ep !== e && G.tkwAir.dbg.S.ph === 'fly' && !G.tkwAir.dbg.S.xf && !G.tkwAir.dbg.S.dn && G.tkwAir.dbg.S.hp === 100 && getComputedStyle(document.querySelector('#tkac')).display === 'none', ep0, 60), 'heli: H 다시 하기 → 모두 헬기 처음부터 (fly · 체력 100 · 카드 닫힘)');
      /* 늦게 참가 → 내 편대 자리 */
      const C = await open('C', { seed: 7 }), L4 = [H, A, B, C];
      await jn(C, code, L4, false);
      chk(await until(L4, C, () => G.tkw.seg === 'heli' && G.tkwAir.on && G.tkwAir.net.live() && !G.tkw.busy, null, 300), 'heli: C 늦게 참가 → 헬기');
      const pc = await pid(C);
      await tick(L4, 6, 1); await freeze(H, [A, B, C]);
      const dC = d3((await AS(C)).p, await ev(H, q => G.tkwAir.dbg.slot(q), pc)), lt = await alog(H);
      chk(dC < 5 && lt.includes(`late:${pc}`), `heli: C 편대 자리 (${dC.toFixed(2)} m · late:${pc})`);
      /* 착륙 → 맴돌기 · 탑승 → 모두 작전 성공 → 모두 핵 */
      await ev(H, () => G.tkwAir.dbg.jump('land'));
      chk(await untilAll(L4, () => /^(board|lift|done)$/.test(G.tkwAir.dbg.S.ph), null, 500, 2), 'heli: 방장 착륙 → 모두 탑승 단계');
      await freeze(H, [A, B, C]);
      const hv = await AS(A), hs = await ev(H, q => G.tkwAir.dbg.slot(q), pa);
      chk(d3(hv.p, hs) < 5 && hv.p[1] > 30 + (await ev(H, () => G.tkwAir.dbg.S.p[1])), `heli: A 는 착륙장 옆 하늘에서 맴돎 (${d3(hv.p, hs).toFixed(2)} m)`);
      chk(await untilAll(L4, () => { const c = document.querySelector('#tkac'); return getComputedStyle(c).display !== 'none' && /작전 성공|Mission Success/.test(c.innerText) && G.tkwAir.dbg.S.boarded; }, null, 300, 2), 'heli: 모두 요원 탑승 · 작전 성공 카드');
      await shot(B, 'air_heli_ok_en.png'); await enScan(B, '헬기 성공');
      chk(await untilAll(L4, () => G.tkw.seg === 'nuke' && G.tkwAir.on, null, 600, 3), 'heli: 방장 끝 → 모두 핵');
      await ends(L4, 'heli'); await close(...L4);
    }

    if (want('nuke')) {
      const { H, A, B, L, code } = await roomAir();
      chk((await startBase(H, L, B)).ok, 'nuke: 시작 → 모두 기지');
      const [pa, pb] = [await pid(A), await pid(B)];
      chk(await airGo(H, L, 'nuke'), 'nuke: go(nuke) → 모두 핵 (멀티플레이 갈래 · net.live)');
      chk(await untilAll(L, () => G.tkwAir.dbg.S.ph === 'fly', null, 200, 2), 'nuke: 모두 조종 시작 (fly)');
      const st = await Promise.all(L.map(AS)), sep = Math.min(d3(st[0].p, st[1].p), d3(st[0].p, st[2].p), d3(st[1].p, st[2].p));
      chk(sep > 200, `nuke: 자리마다 출발점 (가장 가까운 두 대 ${sep.toFixed(0)} m)`);
      chk(await until(L, H, q => G.tkwNet.dbg.state().tags.sort().join() === q, [pa, pb].sort().join(), 30), `nuke: H 꼬리표 = A · B 폭격기 (${await ev(H, () => G.tkwNet.dbg.state().tags.join())})`);
      const tfl = await ev(B, () => { const b = document.querySelector('#tkaT [data-a=flare]'); return !!b && b.classList.contains('v'); });
      chk(tfl, 'nuke: B 터치 플레어 단추 보임');
      await tick(L, 4, 1); await render(B, 2); await shot(B, 'air_nuke_touch_en.png'); await enScan(B, '핵');
      /* B 격추 → 알림 → 친구 뒤를 따라감 */
      await ev(H, q => G.tkwNet.dbg.hurtP(q, 500, 'fk'), pb);
      chk(await until(L, B, () => G.tkwAir.dbg.S.dn && G.tkwNet.dbg.state().down, null, 30), 'nuke: B 격추 (dn) · 알림');
      const dtB = await ev(B, () => document.querySelector('#tkd').innerText.replace(/\s+/g, ' '));
      chk(/shot down/i.test(dtB), `nuke: B 알림 영어 (${dtB})`); await enScan(B, '핵 격추');
      await tick(L, 4, 1);
      const rd = await ev(B, () => { const S = G.tkwAir.dbg.S; return Math.min(...G.tkwNet.mates().filter(m => m.inSeg && !m.down).map(m => Math.hypot(m.p[0] - S.p[0], m.p[1] - S.p[1], m.p[2] - S.p[2]))); });
      chk(rd > 200 && rd < 330, `nuke: B 는 친구 뒤를 따라감 (${rd.toFixed(0)} m)`);
      /* 모두 격추 → 실패 → 다시 하기 */
      chk(await allDown(H, L, [pa]), 'nuke: 모두 격추 1.7초 → 방장 실패');
      const cH = await tkac(H); chk(!!cH && /임무 실패/.test(cH.t) && /폭격기가 격추되었다/.test(cH.t) && cH.btn, `nuke: H 카드 '임무 실패 · 폭격기가 격추되었다' + 다시 하기 (${JSON.stringify(cH)})`);
      chk(await untilAll([A, B], () => G.tkwAir.dbg.S.xf && !G.tkwNet.dbg.state().down, null, 40), 'nuke: 손님 실패 카드 (알림 닫힘)');
      const cB = await tkac(B); chk(!!cB && /Waiting for the host to restart/.test(cB.t) && !cB.btn, `nuke: B 카드 영어 (${JSON.stringify(cB)})`);
      const ep0 = await ev(H, () => G.tkwNet.ep);
      await ev(H, () => { G.keys.Enter = true; return 1; }); await step(H, 1); await ev(H, () => { G.keys.Enter = false; return 1; });
      chk(await untilAll(L, e => G.tkwNet.ep !== e && G.tkwAir.dbg.S.ph === 'fly' && !G.tkwAir.dbg.S.xf && !G.tkwAir.dbg.S.dn && getComputedStyle(document.querySelector('#tkac')).display === 'none', ep0, 60), 'nuke: H Enter (다시 하기) → 모두 폭격기 처음부터');
      /* 늦게 참가 → 방장 뒤 폭격기 */
      const C = await open('C', { seed: 7 }), L4 = [H, A, B, C];
      await jn(C, code, L4, false);
      chk(await until(L4, C, () => G.tkw.seg === 'nuke' && G.tkwAir.on && G.tkwAir.net.live() && !G.tkw.busy, null, 300), 'nuke: C 늦게 참가 → 핵');
      chk(await until(L4, C, () => G.tkwAir.dbg.log().includes('late:place'), null, 60), 'nuke: C 방장 뒤에 자리 잡음');
      const dHC = await ev(C, () => { const m = G.tkwNet.mate(0), S = G.tkwAir.dbg.S; return Math.hypot(m.p[0] - S.p[0], m.p[2] - S.p[2]); });
      chk(dHC < 1200, `nuke: C 폭격기가 방장 가까이 (${dHC.toFixed(0)} m)`);
      /* 미사일 → A · 플레어 → 속음 · 플레어 없으면 → 맞음 (sm) */
      await until(L4, A, () => !G.tkwNet.invOn, null, 80); await tdmSpy(A);
      await ev(H, q => G.tkwAir.dbg.sam(q, 2500), pa);
      chk(await until(L4, A, () => G.tkwAir.dbg.PJ.some(m => m.k === 'sam' && m.npid === G.net.pid && !m.dec) && G.tkwAir.dbg.S.warn > 0, null, 40), 'nuke: 방장 미사일 → A 를 노림 (A 경보)');
      await ev(A, () => G.tkwAir.dbg.flare());
      chk(await until(L4, H, q => G.tkwAir.dbg.log().includes(`decoy:${q}`), pa, 40), 'nuke: A 플레어 → 방장 미사일이 속음 (decoy)');
      chk(await until(L4, A, () => G.tkwAir.dbg.PJ.filter(m => m.k === 'sam').every(m => m.dec || m.npid !== G.net.pid), null, 20), 'nuke: A 경보 꺼짐 (속은 미사일)');
      chk(await until(L4, B, q => G.tkwAir.dbg.FL.some(f => f.pid === q), pa, 20), 'nuke: B 화면에 A 플레어');
      await tick(L4, 40, 1); await ev(A, () => { window.__tdm.length = 0; });
      await ev(H, q => G.tkwAir.dbg.sam(q, 1500), pa);
      const sm = await until(L4, A, () => window.__tdm.find(x => /^sm:/.test(x)) || 0, null, 200);
      chk(/^sm:(14|6)$/.test(sm || ''), `nuke: 플레어 없이 → 미사일 명중 tdm sm 14 · 6 (쉬움) (${sm} · 체력 ${(await AS(A)).hp})`);
      /* A 조준 · 투하 → 방장 확인 → 모두 투하 (by=A) → 폭발 → 중국 항복 → 끝 → 크레딧 */
      chk(await ev(H, () => G.tkwAir.net.joinable()), 'nuke: 투하 전 늦게 참가 가능');
      await ev(A, () => G.tkwAir.dbg.align()); await tick(L4, 3, 1);
      await ev(A, () => G.tkwAir.dbg.drop());
      chk(await untilAll(L4, q => { const S = G.tkwAir.dbg.S; return S.ph === 'drop' && S.bomb && S.bomb.by === q; }, pa, 40), `nuke: A 투하 → 방장 확인 → 모두 투하 by=A (${await alog(H)})`);
      chk(!(await ev(H, () => G.tkwAir.net.joinable())), 'nuke: 투하 뒤 늦게 참가 없음');
      chk(await untilAll(L4, () => /^(boom|done)$/.test(G.tkwAir.dbg.S.ph), null, 400, 4), 'nuke: 모두 폭발');
      chk(await untilAll(L4, () => { const c = document.querySelector('#tkac'); return getComputedStyle(c).display !== 'none' && /중국 항복|China Surrenders/.test(c.innerText); }, null, 400, 4), 'nuke: 모두 중국 항복 카드');
      await shot(B, 'air_nuke_ok_en.png'); await enScan(B, '핵 성공');
      chk(await untilAll(L4, () => G.tkw.cr === 1, null, 900, 4), 'nuke: 방장 끝 → 끝 카드 → 모두 크레딧');
      await ends(L4, 'nuke'); await close(...L4);
    }

    /* ───────── edge (리뷰 고침 · 최대 2명 방 H · A, 가득 참은 D) ───────── */
    if (want('edge')) {
      const H = await open('H', { q: '&tkwmax=2' }), A = await open('A', { seed: 2, q: '&touch' }), D = await open('D', { seed: 8 }); let L = [H, A, D];
      await ev(A, () => { window.__nr = []; window.__nf = []; const T = G.tkw, r = T.netRetry, f = T.netFail; T.netRetry = (s, c) => { __nr.push(s + ':' + +(s === 'base' ? G.tkwBase.on : G.tkwAir.on)); return r(s, c); }; T.netFail = s => { const c = document.querySelector('#tkcard'); __nf.push(s + ':' + +(c.classList.contains('in') && /플레이어|역할 변경/.test(c.innerText))); return f(s); }; return 1; }); // 다시 하기 · 실패가 왔을 때 구간이 켜져 있었나 · 장면 카드가 떠 있었나
      const code = await mk(H, L);
      /* 최대 인원: 나갔던 손님 (같은 탭) 은 가득 찬 방에 못 들어옴 */
      await jn(A, code, L);
      await click(A, '#tkl section[data-s=room] [data-a=leave]'); await click(A, '#tkl section[data-s=cf] [data-a=yes]');
      await until(L, H, () => G.net.peers().length === 0, null, 100);
      chk(!!(await jn(D, code, L)), 'edge: A 나감 → D 참가 (2/2)');
      await jn(A, code, L, false);
      await until(L, A, () => G.tkwNet.ui.scr === 'msg', null, 150);
      let t = await scrTxt(A, 'msg'); const np = await ev(H, () => G.net.peers().length), h3 = await ev(H, () => document.querySelector('#tkl section[data-s=room] h3').textContent);
      chk(t.includes('방이 가득 찼어요') && np === 1 && h3 === '참가자 2/2', `edge: 나갔던 A 가 다시 와도 가득 찬 방에는 못 들어옴 (${t.replace(/\s+/g, ' ')} · ${h3})`);
      await click(A, '#tkl section[data-s=msg] [data-a=ok]');
      await click(D, '#tkl section[data-s=room] [data-a=leave]'); await click(D, '#tkl section[data-s=cf] [data-a=yes]');
      await until(L, H, () => G.net.peers().length === 0, null, 100);
      await ends([D], 'edge'); await close(D); L = [H, A];
      chk(!!(await jn(A, code, L)), 'edge: 자리가 나면 A 다시 참가');
      await click(H, '#tkl section[data-s=room] [data-a=start]');
      chk(await untilAll(L, () => G.tkw.seg === 'base' && G.tkwBase.on && G.tkwBase.live() && !G.tkw.busy, null, 250), 'edge: 시작 → 둘 다 기지');
      await tick(L, 10, 2);
      /* 방장 멈춤 중 손님 마우스 (A 는 고정한 척) → 모으지 않음 */
      await ev(H, () => G.desktop.pause()); await tick(L, 3, 1);
      const y0 = await ev(A, () => { Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => G.canvas }); const y = G.tkwBase.dbg.me.yaw; for (let i = 0; i < 3; i++) dispatchEvent(new MouseEvent('mousemove', { movementX: 300, movementY: 120 })); return [G.paused, y]; });
      await ev(H, () => G.desktop.resume()); await tick(L, 4, 1);
      const y1 = await ev(A, () => { delete document.pointerLockElement; return [G.paused, G.tkwBase.dbg.me.yaw]; }), dy = Math.abs(Math.atan2(Math.sin(y1[1] - y0[1]), Math.cos(y1[1] - y0[1])));
      chk(y0[0] === true && y1[0] === false && dy < .05, `edge: 방장 멈춤 중 A 마우스는 모으지 않음 → 다시 움직여도 시점이 튀지 않음 (${y0[0]} → ${y1[0]} · ${dy.toFixed(3)} rad)`);
      /* 기다리는 실패 카드 → 방 나가기 → 확인 (돌아가기 먼저) */
      await ev(H, () => G.tkwBase.dbg.fail());
      chk(await until(L, A, () => { const c = document.querySelector('#tkcard'); return c.classList.contains('v') && /방장이 다시/.test(c.innerText) && c.querySelectorAll('nav button').length === 1; }, null, 80), 'edge: A 기다리는 실패 카드 + 방 나가기 단추 하나');
      await click(A, '#tkcard nav button[data-i="0"]');
      const cq = await until(L, A, () => { const c = document.querySelector('#tkcard'), b = c.querySelectorAll('nav button'); return c.classList.contains('v') && /방을 나갈까요/.test(c.innerText) && b.length === 2 && b[1].classList.contains('f') ? c.innerText.replace(/\s+/g, ' ') : 0; }, null, 40);
      chk(!!cq, `edge: 방 나가기 → 확인 카드 (돌아가기에 먼저 맞춤) (${cq})`);
      await click(A, '#tkcard nav button[data-i="1"]');
      chk(await until(L, A, () => { const c = document.querySelector('#tkcard'); return /방장이 다시/.test(c.innerText) && c.querySelectorAll('nav button').length === 1 && G.net.state === 'room'; }, null, 40), 'edge: 돌아가기 → 다시 기다리는 카드 (방에 그대로)');
      await click(A, '#tkcard nav button[data-i="0"]'); await until(L, A, () => /방을 나갈까요/.test(document.querySelector('#tkcard').innerText), null, 40);
      await click(A, '#tkcard nav button[data-i="0"]');
      chk(await until(L, A, () => G.net.state === 'off' && !G.tkw.on && !G.paused && getComputedStyle(document.querySelector('#ov [data-p=mp]')).display !== 'none', null, 60), 'edge: 확인 → A 방에서 나감 · 멀티플레이 화면');
      chk(await until(L, H, () => G.net.peers().length === 0, null, 60), 'edge: H 손님 0명');
      await click(H, '#tkcard nav button[data-i="0"]');
      chk(await until(L, H, () => !document.querySelector('#tkcard').classList.contains('v') && G.tkwBase.live(), null, 80), 'edge: H 혼자 체크포인트에서 다시');
      await tick(L, 6, 2);
      /* 늦게 온 카드 중 (구간 시작 전) */
      const lateCard = async seg => { // A 늦게 참가 → 장면 카드 · 구간은 아직 (기지 0.7초 · 헬기 2.3초 안)
        await jn(A, code, L, false);
        for (let i = 0; i < 800; i++) { if (await ev(A, s => G.tkwNet.play && G.tkwNet.seg === s && G.tkw.busy && !(s === 'base' ? G.tkwBase.on : G.tkwAir.on) ? 1 : 0, seg)) return true; await step(H, 1); await step(A, 1); await sleep(10); }
        return false;
      };
      const leaveA = async () => { await ev(A, () => G.tkwNet.leave()); await until(L, H, () => G.net.peers().length === 0, null, 80); };
      await ev(A, () => { __nr.length = __nf.length = 0; });
      chk(await lateCard('base'), 'edge: A 늦게 참가 → 기지 카드 (시작 전)');
      await ev(H, () => G.tkwNet.retry('base', G.tkwBase.cp()));
      chk(await until(L, A, () => G.tkw.seg === 'base' && G.tkwBase.on && G.tkwBase.live() && !G.tkw.busy, null, 150), `edge: 카드 중 방장 다시 하기 → A 기지 시작 (${await ev(A, () => __nr.join())})`);
      const e1 = await Promise.all(L.map(p => ev(p, () => G.tkwNet.ep))), pa = await pid(A);
      chk(e1[0] === e1[1] && (await ev(A, () => __nr.join())) === 'base:0' && await until(L, H, q => { const m = G.tkwNet.mate(q); return m && m.inSeg; }, pa, 40), `edge: 같은 판 (${e1}) · 구간 시작 전에 받음 · H 에서 A 구간 안`);
      /* 늦게 온 카드 중 실패 → 카드가 걷힌 뒤 기다리는 카드 (겹치지 않음) */
      await leaveA();
      await ev(A, () => { __nr.length = __nf.length = 0; });
      chk(await lateCard('base'), 'edge: A 다시 늦게 참가 → 기지 카드');
      await ev(H, () => { G.tkwBase.dbg.fail(); return 1; }); await step(H, 40); // 방장 혼자 쓰러짐 → 1.7초 → 실패 (손님은 아직 구간 밖)
      chk(await until(L, A, () => { const c = document.querySelector('#tkcard'); return G.tkwBase.on && c.classList.contains('v') && /방장이 다시/.test(c.innerText) && c.querySelectorAll('nav button').length === 1; }, null, 150), `edge: 카드 중 실패 → A 기지 시작 뒤 기다리는 카드 (${await ev(A, () => __nf.join())})`);
      chk((await ev(A, () => __nf.join())) === 'base:1,base:0', `edge: 실패는 장면 카드 중에 받음 → 카드가 걷힐 때 보임 (${await ev(A, () => __nf.join())})`);
      await click(H, '#tkcard nav button[data-i="0"]');
      chk(await untilAll(L, () => !document.querySelector('#tkcard').classList.contains('v') && G.tkwBase.live(), null, 80), 'edge: 방장 다시 하기 → 둘 다 기지');
      /* 헬기: 늦게 온 카드 중 다시 하기 */
      chk(await airGo(H, L, 'heli'), 'edge: go(heli) → 둘 다 헬기');
      await ev(H, () => G.tkwAir.dbg.force(-1)); await leaveA(); // 혼자 남은 방장이 격추되어 실패하지 않게 (적이 쏘지 않음)
      await ev(A, () => { __nr.length = __nf.length = 0; });
      chk(await lateCard('heli'), 'edge: A 늦게 참가 → 헬기 카드 (시작 전)');
      await ev(H, () => G.tkwNet.retry('heli'));
      chk(await until(L, A, () => G.tkw.seg === 'heli' && G.tkwAir.on && G.tkwAir.net.live() && !G.tkw.busy, null, 200), `edge: 카드 중 방장 다시 하기 → A 헬기 시작 (${await ev(A, () => __nr.join())})`);
      const e2 = await Promise.all(L.map(p => ev(p, () => G.tkwNet.ep))), pa2 = await pid(A);
      chk(e2[0] === e2[1] && (await ev(A, () => __nr.join())) === 'heli:0' && await until(L, H, q => { const m = G.tkwNet.mate(q); return m && m.inSeg; }, pa2, 60), `edge: 헬기 같은 판 (${e2}) · H 에서 A 구간 안`);
      /* 핵: 격추된 방장 (키보드) · 손님 (터치) 은 폭탄창 · 투하 없음 — 다른 한 명은 살아 있음 */
      chk(await airGo(H, L, 'nuke'), 'edge: go(nuke) → 둘 다 핵');
      chk(await untilAll(L, () => G.tkwAir.dbg.S.ph === 'fly', null, 200, 2), 'edge: 둘 다 fly');
      await until(L, H, () => !G.tkwNet.invOn, null, 80); await ev(H, () => G.tkwAir.dbg.align()); await step(H, 2);
      await ev(H, () => G.tkwNet.dbg.hurtP(0, 500, 'fk')); await tick(L, 3, 1);
      const pr0 = await ev(H, () => [!!G.tkwAir.dbg.S.dn, getComputedStyle(document.querySelector('#tkap')).display]);
      const key = async (p, k, n) => { await ev(p, k => { G.keys[k] = true; return 1; }, k); await step(p, 1); await ev(p, k => { G.keys[k] = false; return 1; }, k); await step(p, n); };
      await key(H, 'KeyB', 40); const bw = await ev(H, () => [!!G.tkwAir.dbg.S.bayW, +G.tkwAir.dbg.S.bay.toFixed(2)]); // 폭탄창이 열릴 시간 (1.6초)
      await key(H, 'Space', 2); await key(H, 'Enter', 2); await ev(H, () => { G.tkwAir.dbg.drop(); return 1; }); await step(H, 2);
      const dd = await ev(H, () => { const S = G.tkwAir.dbg.S; return { dn: !!S.dn, ph: S.ph, bomb: !!S.bomb, al: !!S.aligned, nb: G.tkwAir.dbg.log().some(x => x.startsWith('nb:')) }; });
      chk(pr0[0] && pr0[1] === 'none', `edge: 격추된 방장: 폭탄창 · 투하 안내 없음 (${JSON.stringify(pr0)})`);
      chk(!bw[0] && bw[1] < .05 && dd.dn && dd.ph === 'run' && !dd.bomb && !dd.al && !dd.nb, `edge: 격추된 방장 B → 폭탄창 그대로 닫힘 · Space · Enter · 투하 → 아무 일 없음 (${JSON.stringify(bw)} ${JSON.stringify(dd)})`);
      chk(await ev(A, () => !G.tkwAir.dbg.S.bomb && !G.tkwAir.dbg.log().some(x => x.startsWith('nb:'))), 'edge: A 화면에도 폭탄 없음');
      chk(await until(L, H, () => !G.tkwAir.dbg.S.dn && !G.tkwNet.invOn, null, 300, 3), 'edge: 방장 10초 뒤 다시 출격');
      await until(L, A, () => !G.tkwNet.invOn, null, 80); await ev(A, () => G.tkwAir.dbg.align()); await tick(L, 3, 1);
      const tb0 = await ev(A, () => ['bay', 'drop', 'flare'].filter(a => document.querySelector(`#tkaT [data-a=${a}]`).classList.contains('v')).join());
      await ev(H, q => G.tkwNet.dbg.hurtP(q, 500, 'fk'), pa2); await tick(L, 3, 1);
      const tb1 = await ev(A, () => [!!G.tkwAir.dbg.S.dn, getComputedStyle(document.querySelector('#tkap')).display, ['bay', 'drop', 'flare'].filter(a => document.querySelector(`#tkaT [data-a=${a}]`).classList.contains('v')).join()]);
      await ev(A, () => { G.tkwAir.dbg.drop(); return 1; }); await tick(L, 3, 1);
      const nd = await ev(A, () => G.tkwAir.dbg.log().filter(x => x === 'nd').length);
      chk(tb0 && tb1[0] && tb1[1] === 'none' && tb1[2] === '' && nd === 0, `edge: 격추된 손님 (터치): 단추 ${tb0} → 없음 · 안내 없음 · 투하 요청 없음 (${JSON.stringify(tb1)} · nd ${nd})`);
      /* 크레딧 뒤 방 화면에서 방장 끊김 → 멈춤 풀림 → 바로 진행 */
      await ev(H, () => G.tkwNet.dbg.go('end'));
      chk(await untilAll(L, () => G.tkw.cr === 1, null, 300, 2), 'edge: go(end) → 둘 다 크레딧');
      await click(A, '#tkc .sk');
      chk(await until(L, A, () => G.tkwNet.ui.scr === 'room' && G.tkwNet.play && !G.tkw.on && !G.tkw.cr, null, 60), 'edge: A 크레딧 건너뛰기 → 방 화면 (방장 기다림)');
      await ends(L, 'edge');
      await ev(H, () => { RTCDataChannel.prototype.send = function () { }; const o = WebSocket.prototype.send; WebSocket.prototype.send = function (x) { if (typeof x === 'string' && x.indexOf('"rc":') > 0) return; return o.call(this, x); }; return 1; }); // 방장이 조용해짐 (태블릿이 잠듦 · 우회 한 통도)
      let pz = false; for (let i = 0; i < 160 && !pz; i++) { await step(A, 1); await sleep(50); pz = await ev(A, () => G.tkwNet.hostLost && G.paused); }
      chk(pz, 'edge: 4초 뒤 A hostlost → 멈춤 (prepare)');
      await ev(H, () => { G.net.leave('leave', true); return 1; });
      chk(await until([A], A, () => G.net.state === 'off' && G.tkwNet.ui.scr === 'msg', null, 700), 'edge: 방장 연결 끊김 → A 알림');
      const lo = await ev(A, () => [G.paused, document.querySelector('#tkl section[data-s=msg] h2').textContent]);
      chk(lo[0] === false && lo[1] === '방장과 연결이 끊겼어요', `edge: 방이 끝나면 A 멈춤 풀림 (${JSON.stringify(lo)})`);
      await click(A, '#tkl section[data-s=msg] [data-a=ok]'); await panelMp(A); await click(A, '#ov [data-p=mp] [data-a=go]');
      chk(await until([A], A, () => G.tkwBase.on && G.tkwBase.live() && !G.tkw.busy, null, 200, 2), 'edge: 그 뒤 바로 진행 → 기지');
      const st0 = await ev(A, () => G.tkwBase.S.t); await tick([A], 10, 1);
      const st1 = await ev(A, () => [G.paused, G.tkwBase.S.t, G.net.state]);
      chk(st1[0] === false && st1[1] > st0 && st1[2] === 'off', `edge: 혼자 진행이 멈추지 않음 (${st0.toFixed(2)} → ${st1[1].toFixed(2)} · ${st1[2]})`);
      const ea = await errs(A); chk(!ea.length, `edge A: 오류 없음${ea.length ? ' ' + JSON.stringify(ea.slice(0, 3)) : ''}`);
      await close(...L);
    }
    /* ───────── relay (1.0.2 · 서로 다른 집 인터넷): 직접 연결이 안 열리는 손님 (?netp2p=0) 은 신호 서버를 거쳐 감 · 진단 줄 · 실패 까닭 (H · A 는 직접 연결을 켜 둠 — NET_RELAY=1 이어도 섞인 방) ───────── */
    if (want('relay')) {
      const dp = await new Promise(r => { const s = http.createServer().listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => r(q)); }); }); // 닫힌 포트 = 신호 서버에 닿지 않음
      const qs = http.createServer(), wq = new (require(SIG + '/node_modules/ws').WebSocketServer)({ server: qs }); wq.on('connection', w => w.send('{"type":"OPEN"}')); // 대답 없는 신호 서버 (OPEN 만 · 아무것도 전하지 않음) = 방장 게임이 응답하지 않음
      await new Promise(r => qs.listen(0, '127.0.0.1', r)); const qp = qs.address().port;
      const H = await open('H', { q: '&netp2p=1' }), E = await open('E', { sig: false, seed: 9, q: `&netsig=ws://127.0.0.1:${dp}/peerjs&netice=none` }), E2 = await open('E2', { lang: 'en', sig: false, seed: 11, q: `&netsig=ws://127.0.0.1:${dp}/peerjs&netice=none` });
      let L = [H, E, E2];
      const liN = p => ev(p, () => document.querySelectorAll('#tkl section[data-s=room] li').length);
      const peersH = () => ev(H, () => G.net.peers().map(p => p.pid + ':' + (p.rl ? 'rl' : 'p2p') + ':' + p.open).join());
      const one = (R, re, who) => { const m = R.filter(s => re.test(s)); return m.length === 1 && who.test(m[0]); };
      const t1 = s => s.replace(/\s+/g, ' ');
      const code = await mk(H, L);
      chk(/^[0-9A-Z]{6}$/.test(code || ''), `relay: 방 만들기 (${code})`);
      /* 실패 까닭 ① 신호 서버에 닿지 않음 (E 한국어 · E2 영어) */
      await jn(E, 'ABCDEF', L, false); await jn(E2, 'ABCDEF', L, false);
      await until(L, E, () => G.tkwNet.ui.scr === 'msg', null, 150); await until(L, E2, () => G.tkwNet.ui.scr === 'msg', null, 150);
      let t = await scrTxt(E, 'msg');
      chk(t.includes('신호 서버에 닿지 않아요') && t.includes('다른 인터넷(휴대폰 핫스팟 등)') && t.includes('SIG pj✗ mq– ANS– P2P– RLY– · host 0 · srflx 0 · relay 0') && (await ev(E, () => G.net.state)) === 'off', `relay: 실패 ① 신호 서버 없음 → 알림 · 진단 줄 SIG✗ (${t1(t)})`);
      t = await scrTxt(E2, 'msg');
      chk(t.includes("Can't reach the signaling server") && t.includes('school or office network') && t.includes('SIG pj✗ mq– ANS– P2P– RLY– · host 0 · srflx 0 · relay 0'), `relay: 실패 ① 영어 (${t1(t)})`);
      await enScan(E2, '실패 ① 신호 서버 없음');
      const ee = [...await errs(E), ...await errs(E2)].filter(s => !/WebSocket connection to|ERR_CONNECTION_REFUSED/.test(s));
      chk(!ee.length, `relay: 실패 ① 페이지 오류 없음${ee.length ? ' ' + JSON.stringify(ee.slice(0, 3)) : ''}`);
      await close(E, E2);
      /* ② 직접 · 우회 모두 막힘 (F 한국어 · F2 영어 ?netp2p=0&netrelay=0 → 참가 시간 30초) · ③ 방장 게임이 응답하지 않음 (N 영어 · 대답 없는 신호 서버) ·
         ④ 우회를 모르는 방장 (O ?netrelay=0 — 옛 1.0.0 처럼 '?' 에 답이 없음 · R 우회를 부탁) — 넷 모두 같은 30초 안에 */
      const F = await open('F', { seed: 10, q: '&netp2p=0&netrelay=0' }), F2 = await open('F2', { lang: 'en', seed: 12, q: '&netp2p=0&netrelay=0' }), N = await open('N', { lang: 'en', sig: false, seed: 13, q: `&netsig=ws://127.0.0.1:${qp}/peerjs&netice=none&netp2p=0` });
      const O = await open('O', { seed: 14, q: '&netrelay=0' }), R = await open('R', { seed: 15, q: '&netp2p=0' }), FL = [F, F2, N, R];
      L = [H, O, ...FL];
      const code2 = await mk(O, L);
      const tf = Date.now(); await jn(F, code, L, false); await jn(F2, code, L, false); await jn(N, 'ABCDEF', L, false); await jn(R, code2, L, false);
      for (let i = 0; i < 500 && !(await Promise.all(FL.map(p => ev(p, () => G.tkwNet.ui.scr === 'msg')))).every(Boolean); i++) await tick(L, 1, 1, 100);
      const fs = (Date.now() - tf) / 1000, ft = await Promise.all(FL.map(p => scrTxt(p, 'msg')));
      chk(ft[0].includes('직접 연결과 우회 연결 모두 실패했어요') && ft[0].includes('휴대폰 핫스팟') && ft[0].includes('SIG pj✓ mq– ANS✓(pj) P2P✗ RLY– · host 0 · srflx 0 · relay 0') && fs > 28 && fs < 45, `relay: 실패 ② 직접 · 우회 모두 막힘 → 알림 · 진단 줄 (${fs.toFixed(1)}초 · ${t1(ft[0])})`);
      chk(ft[1].includes('Both the direct and the relay connection failed') && ft[1].includes('phone hotspot') && ft[1].includes('SIG pj✓ mq– ANS✓(pj) P2P✗ RLY– · host 0 · srflx 0 · relay 0'), `relay: 실패 ② 영어 (${t1(ft[1])})`);
      chk(ft[2].includes("The host's game is not answering") && ft[2].includes('still has the game open') && ft[2].includes('SIG pj✓ mq– ANS✗ P2P– RLY– · host 0 · srflx 0 · relay 0'), `relay: 실패 ③ 대답 없는 신호 서버 → 방장 게임이 응답하지 않음 · 영어 · ANS✗ (${t1(ft[2])})`);
      chk(ft[3].includes('방장 게임이 우회 연결을 몰라요') && ft[3].includes('최신 버전으로 업데이트') && ft[3].includes('SIG pj✓ mq– ANS✓(pj) P2P✗ RLY✗ · host 0 · srflx 0 · relay 0'), `relay: 실패 ④ 우회를 모르는 방장 (옛 1.0.0 처럼) → 방장도 최신 버전으로 · RLY✗ (${t1(ft[3])})`);
      await enScan(F2, '실패 ② 모두 막힘'); await enScan(N, '실패 ③ 응답 없음');
      chk(await until([H], H, () => G.net.peers().length === 0 && document.querySelectorAll('#tkl section[data-s=room] li').length === 1, null, 60) && await until([O], O, () => G.net.peers().length === 0, null, 60), 'relay: 실패한 손님은 방장 참가자에서 빠짐 (H · O)');
      const fe = []; for (const p of [O, ...FL]) fe.push(...await errs(p));
      chk(!fe.length, `relay: 실패 ②③④ 페이지 오류 없음${fe.length ? ' ' + JSON.stringify(fe.slice(0, 3)) : ''}`);
      await close(O, ...FL); wq.close(); qs.close();
      /* 섞인 방: A 직접 · B 우회 (영어) */
      const A = await open('A', { seed: 2, q: '&netp2p=1' }), B = await open('B', { lang: 'en', seed: 3, q: '&netp2p=0' }); L = [H, A, B];
      chk(!!(await jn(A, code, L)), 'relay: A (직접) 참가');
      const tb = Date.now(), jb = await jn(B, code, L), bs = (Date.now() - tb) / 1000;
      chk(!!jb && bs > 6 && bs < 20, `relay: B (우회) 참가 (${bs.toFixed(1)}초 = 직접 연결을 7초 기다린 뒤)`);
      const dg = await Promise.all(L.map(p => ev(p, () => [G.net.mode, G.net.dline()]))), hp = await peersH();
      chk(dg[0][0] === '' && dg[1][0] === 'p2p' && /^SIG pj✓ mq– ANS✓\(pj\) P2P✓ RLY– · host [1-9]/.test(dg[1][1]) && dg[2][0] === 'relay' && dg[2][1] === 'SIG pj✓ mq– ANS✓(pj) P2P✗ RLY✓ · host 0 · srflx 0 · relay 0' && hp === '1:p2p:1,2:rl:1', `relay: 진단 A 직접 · B 우회 · 방장 peers (${JSON.stringify([dg, hp])})`);
      for (const p of L) await until(L, p, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 3, null, 100);
      const tg = await Promise.all(L.map(roster));
      chk(one(tg[0], /우회/, /찰리/) && one(tg[1], /우회/, /찰리/) && one(tg[2], /Relay/, /Charlie/), `relay: 방 화면 꼬리표 찰리 우회 (B 영어 Relay) (${JSON.stringify(tg)})`);
      await enScan(B, '우회 로비'); await shot(B, 'lobby_relay_en.png');
      /* 우회 손님 C (델타): 나가기 → 다시 참가 (같은 자리) → 내보내기 */
      const C = await open('C', { seed: 4, q: '&netp2p=0' }); L = [H, A, B, C];
      chk(!!(await jn(C, code, L)) && (await ev(C, () => G.net.mode)) === 'relay' && await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 4, null, 100), 'relay: C (우회) 참가');
      const tl = Date.now(); await click(C, '#tkl section[data-s=room] [data-a=leave]'); await click(C, '#tkl section[data-s=cf] [data-a=yes]');
      const lv = await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 3 && G.net.peers().length === 2, null, 60), ls = (Date.now() - tl) / 1000;
      chk(lv && ls < 3 && (await ev(C, () => G.net.state)) === 'off', `relay: C (우회) 나가기 → 방장이 바로 앎 (${ls.toFixed(1)}초)`);
      chk(!!(await jn(C, code, L)) && (await pid(C)) === 3 && await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 4, null, 100), 'relay: C 다시 참가 (우회 · 같은 자리 3)');
      await ev(H, () => { const b = document.querySelector('#tkl li button[data-p="3"]'); b && b.click(); });
      await until(L, C, () => G.tkwNet.ui.scr === 'msg', null, 150); t = await scrTxt(C, 'msg');
      chk(t.includes('방에서 내보내졌어요') && !t.includes('SIG') && (await ev(C, () => G.net.state)) === 'off' && await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 3, null, 60), `relay: C (우회) 내보내기 → 방에서 내보내졌어요 · 방장 참가자 3명 (${t.replace(/\s+/g, ' ')})`);
      /* 우회 손님 X 가 창을 닫음 (pagehide → 'x') → 방장이 바로 앎 (직접 연결이 닫히는 것처럼) */
      const X = await open('X', { seed: 6, q: '&netp2p=0' }); L = [H, A, B, X];
      chk(!!(await jn(X, code, L)) && (await ev(X, () => G.net.mode)) === 'relay' && await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 4, null, 100), 'relay: X (우회) 참가');
      const tx0 = Date.now(); live = live.filter(p => p !== X); await X.close({ runBeforeUnload: true }); L = [H, A, B];
      const xg = await until(L, H, () => document.querySelectorAll('#tkl section[data-s=room] li').length === 3 && G.net.peers().length === 2, null, 60), xs = (Date.now() - tx0) / 1000;
      chk(xg && xs < 3, `relay: X (우회) 창 닫기 → 방장이 바로 앎 (pagehide 'x' · ${xs.toFixed(1)}초)`); try { await X.ctx.close(); } catch (e) { }
      /* 기지: 사진 (방장 → B) · 입력 (B → 방장) · 핑 · 우회 속도 */
      const r0 = await startBase(H, L, B);
      chk(r0.ok && /Player/.test(r0.bc), `relay: 같이 시작 → 모두 기지 (B 카드 ${r0.bc.slice(0, 40)})`);
      await calm(H); await freeze(H, [A, B]);
      const [gh, gb] = [await gpos(H), await gpos(B)], dm = Math.max(...gh.map((q, i) => Math.hypot(q[0] - gb[i][0], q[2] - gb[i][2])));
      chk(dm < .5, `relay: B (우회) 북한군 인형 = H (${dm.toFixed(3)} m) = 사진이 옴`);
      const pb = await pid(B); await tick(L, 3, 1);
      const bq = await ev(B, () => G.tkwBase.dbg.me.p.map(v => +v.toFixed(2))); await sleep(500);
      const hq = await ev(H, q => { const m = G.tkwNet.mate(q); return m && m.raw ? m.raw.map(v => +v.toFixed(2)) : null; }, pb);
      chk(!!hq && Math.hypot(hq[0] - bq[0], hq[2] - bq[2]) < .3, `relay: 방장이 B (우회) 자리를 봄 = 입력이 옴 (${JSON.stringify([bq, hq])})`);
      const rtb = await ev(B, () => G.net.rtt(0)); chk(rtb > 0, `relay: B 핑 (ctl 양쪽) ${rtb.toFixed(1)} ms`);
      await ev(H, q => { window.__ib = 0; G.net.onSnap((b, p) => { p === q && __ib++; }); }, pb);
      const s0 = await ev(H, q => G.net.peers().find(p => p.pid === q).rs, pb), tr = Date.now(); await sleep(3000);
      const s1 = await ev(H, q => [G.net.peers().find(p => p.pid === q).rs, __ib], pb), dtr = (Date.now() - tr) / 1000, sr = (s1[0] - s0) / dtr, ir = s1[1] / dtr;
      chk(sr <= 15.5 && sr >= 4 && ir <= 15.5 && ir >= 4, `relay: 우회 속도 ≤ 15묶음/초 (펌프는 20번/초) 방장 → B 사진 ${sr.toFixed(1)}/초 · B → 방장 입력 ${ir.toFixed(1)}/초`);
      /* 늦게 참가 (우회 D · 델타 자리) */
      const D = await open('D', { seed: 5, q: '&netp2p=0' }); L = [H, A, B, D];
      await jn(D, code, L, false);
      chk(await until(L, D, () => G.tkw.seg === 'base' && G.tkwBase.live() && !G.tkw.busy, null, 400), 'relay: D (우회) 늦게 참가 → 기지');
      const dd = await ev(D, () => [G.net.mode, G.net.dline()]), hp2 = await peersH();
      await freeze(H, [D]);
      const [gh2, gd2] = [await gpos(H), await gpos(D)], dm2 = Math.max(...gh2.map((q, i) => Math.hypot(q[0] - gd2[i][0], q[2] - gd2[i][2])));
      chk(dd[0] === 'relay' && /^SIG pj✓ mq– ANS✓\(pj\) P2P✗ RLY✓/.test(dd[1]) && hp2 === '1:p2p:1,2:rl:1,3:rl:1' && dm2 < .5, `relay: D 우회 · 북한군 인형 = H (${JSON.stringify([dd, hp2])} · ${dm2.toFixed(3)} m)`);
      const nn = await Promise.all(L.map(p => ev(p, () => [__n.big, __n.wm, __n.rf, __n.dc, G.net.D.wsMax])));
      chk(nn.every(x => x[0] === 0 && x[1] <= 4096 && x[4] <= 4096) && nn[0][2] > 0 && nn[2][2] > 0 && nn[3][2] > 0 && nn[1][2] === 0, `relay: 신호 소켓 한 통 ≤ 4 KB · 속 메시지 ≤ 1100 B · 직접 손님 A 는 우회 0 [big · 소켓 최대 · 우회 통 · 메시지 최대 · D.wsMax] (${JSON.stringify(nn)})`);
      await ends(L, 'relay');
      /* 우회 손님 D 가 말없이 사라짐 (앱이 죽음 · pagehide 없음): 4초 뒤 '연결 끊김' → 그 손님에게는 사진을 보내지 않음 (공개 신호 서버를 아낌) */
      const pd = await pid(D); live = live.filter(p => p !== D); await D.ctx.close(); L = [H, A, B];
      const lo = await until(L, H, q => (G.net.peers().find(p => p.pid === q) || {}).st === 'lost', pd, 200);
      const z0 = await ev(H, q => G.net.peers().find(p => p.pid === q).rs, pd); await tick(L, 30, 1, 100);
      const z1 = await ev(H, q => { const p = G.net.peers().find(p => p.pid === q); return p ? [p.rs, p.st] : null; }, pd), zb = await ev(H, q => G.net.peers().find(p => p.pid === q).rs, pb);
      chk(!!lo && !!z1 && z1[0] === z0 && zb > 0, `relay: D (우회) 말없이 사라짐 → 연결 끊김 → D 에게 사진 멈춤 · B 는 그대로 (${JSON.stringify([z0, z1, zb])})`);
      /* 방장이 나감 → 직접 · 우회 손님 모두 카드 · 그 방에 다시 참가 → 방을 찾을 수 없음 (진단 줄) */
      await click(C, '#tkl section[data-s=msg] [data-a=ok]');
      const tc = Date.now(); await ev(H, () => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 80 ? 4000 : ms, ...a); try { G.tkwNet.leave(); } finally { window.setTimeout = st; } }); // 방장 신호 소켓을 4초 더 열어 둠 (보통 80ms — 그 사이에 온 참가 제안)
      await jn(C, code, [C], false);
      await until([C], C, () => G.tkwNet.ui.scr === 'msg', null, 55); t = await scrTxt(C, 'msg');
      chk(t.includes('방이 닫혔어요') && !t.includes('SIG') && Date.now() - tc < 4000, `relay: 방장이 막 나간 방 (옛 신호 소켓) → 참가 제안에 방이 닫힘 (${t.replace(/\s+/g, ' ')})`);
      const G3 = [A, B];
      chk(await untilAll(G3, () => { const c = document.querySelector('#tkcard'); return c.classList.contains('v') && /방이 닫혔어요|The room was closed/.test(c.innerText) && /방장이 나갔어요|The host left/.test(c.innerText); }, null, 150), 'relay: 방장 나감 → A (직접) · B (우회) 카드 방이 닫혔어요');
      await enScan(B, '방 닫힘 카드');
      while (Date.now() - tc < 5000) await sleep(100);
      await click(C, '#tkl section[data-s=msg] [data-a=ok]'); await jn(C, code, [C], false); // 방장 소켓이 서버에서 사라진 뒤
      await until([C], C, () => G.tkwNet.ui.scr === 'msg', null, 250); t = await scrTxt(C, 'msg');
      chk(t.includes('방을 찾을 수 없어요') && t.includes('SIG pj✓ mq– ANS– P2P– RLY– · host 0'), `relay: 사라진 방 → 방을 찾을 수 없어요 · 진단 줄 (${t.replace(/\s+/g, ' ')})${t ? '' : ' ' + JSON.stringify(await ev(C, () => [G.net.state, G.tkwNet.ui.scr, G.net.dline(), document.querySelector('#tkl').innerText.slice(0, 200), G.net.D.errs]))}`);
      const ec = await errs(C); chk(!ec.length, `relay C: 오류 없음${ec.length ? ' ' + JSON.stringify(ec.slice(0, 3)) : ''}`);
      await close(H, A, B, C, D);
    }
    if (want('mq')) { // 1.0.4 신호 길 여럿 ('방장 게임이 응답하지 않아요' 고침): 로컬 MQTT 중개 서버 (SKW_MQ) — SKW verify_online mq 와 같은 일을 TKW 번호 (tkw3) · 화면으로
      let MQ = null, MQ2 = null;
      try { MQ = await require('./mqsrv.js')(process.env.SKW_MQ); MQ2 = await require('./mqsrv.js')(process.env.SKW_MQ); } catch (e) { chk(false, 'mq: 로컬 MQTT 중개 서버 (SKW_MQ=<aedes · ws 폴더>) ' + e.message); }
      if (MQ && MQ2) {
        const M = `&netmq=${MQ.url}&netp2p=1`, dp = await new Promise(r => { const s = http.createServer().listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => r(q)); }); }), MD = `&netmq=ws://127.0.0.1:${dp}/mqtt&netp2p=1`;
        const inRoom = (L, p, n) => until(L, p, n => G.net.state === 'room' && G.tkwNet.ui.scr === 'room' && (G.net.room.roster || []).length === n && G.net.dline(), n, 300);
        const dg = p => ev(p, () => G.net.diag());
        const ok = async (L, tag) => { for (const p of L) { const e = (await errs(p)).filter(s => !/WebSocket connection to|ERR_CONNECTION_REFUSED|net::ERR/.test(s)); chk(!e.length, `${tag} ${p.nm}: 오류 없음${e.length ? ' ' + JSON.stringify(e.slice(0, 3)) : ''}`); } };
        const hsT = p => ev(p, () => { const e = document.querySelector('#tkl section[data-s=room] p.hs'); return e && e.style.display !== 'none' ? e.innerText.replace(/\s+/g, ' ') : ''; });
        /* (a) PeerJS 가 방장 소켓에 넘기지만 방장 게임에 닿지 않음 (?netbh=pj · EXPIRE 없음 = 실제 신고) → MQTT 로 참가 (A 한국어 · A2 영어) · (d) 같은 제안 다시 → 손님 하나 */
        const H = await open('H', { seed: 31, q: M + '&netbh=pj' }), A = await open('A', { seed: 32, q: M }), A2 = await open('A2', { lang: 'en', seed: 33, q: M }); let L = [H, A, A2];
        const code = await mk(H, L);
        const ta = Date.now(); await jn(A, code, L, false); const ja = await inRoom(L, A, 2), sa = (Date.now() - ta) / 1000;
        await jn(A2, code, L, false); const ja2 = await inRoom(L, A2, 3), hd = await dg(H);
        chk(!!ja && /^SIG pj✓ mq✓ ANS✓\(mq\) P2P✓ RLY–/.test(ja) && sa < 12 && /ANS✓\(mq\)/.test(ja2 || '') && hd.oin === 2 && / · in 2$/.test(await ev(H, () => G.net.dline())) && !(await hsT(H)), `mq: (a) PeerJS 가 방장에게 아무것도 전하지 않음 → MQTT 로 참가 (A ${sa.toFixed(1)}초 · 영어 A2 · 방장 in ${hd.oin}) ${JSON.stringify([ja, ja2])}`);
        await enScan(A2, 'mq 방 화면 (MQTT 로 참가)');
        const D = await open('D', { seed: 34, q: M }); L = [H, A, A2, D]; await ev(D, () => G.net.T.drop('ANSWER', 1));
        const pc0 = await ev(H, () => __n.pc), td = Date.now(); await jn(D, code, L, false); const jd = await inRoom(L, D, 4), sd = (Date.now() - td) / 1000;
        const [hd2, dd2, pc1] = [await dg(H), await dg(D), await ev(H, () => __n.pc)];
        chk(!!jd && sd > 3.5 && sd < 14 && dd2.ors >= 1 && hd2.odup >= 1 && hd2.oin === 3 && pc1 - pc0 === 1 && (await ev(H, () => G.net.peers().length)) === 3, `mq: (d) 같은 제안 다시 → 저장한 답 · 손님 하나 (${sd.toFixed(1)}초 · ors ${dd2.ors} · odup ${hd2.odup} · in ${hd2.oin} · 새 pc ${pc1 - pc0})`);
        await ok(L, 'mq (a)(d)'); await close(H, A, A2, D);
        /* (b) MQTT 에 닿지 않음 → PeerJS 그대로 · (c) 좀비 방장 PeerJS 소켓 → 자기 확인 → 다시 연결 → 다음 손님 · (e) 옛 손님 (1.0.3) → 새 방장 */
        const H2 = await open('H2', { seed: 35, q: MD }), B = await open('B', { seed: 36, q: MD }); L = [H2, B];
        const code2 = await mk(H2, L); await jn(B, code2, L, false); const jb = await inRoom(L, B, 2);
        chk(!!jb && /^SIG pj✓ mq✗ ANS✓\(pj\) P2P✓ RLY–/.test(jb), `mq: (b) MQTT 없음 → PeerJS 로 참가 (${jb})`);
        const sp = await until(L, H2, () => { const h = G.net.diag().hs; return h && h[0].sp >= 0 ? 'sp' + h[0].sp : ''; }, null, 200);
        await ev(H2, () => G.net.T.zombie('pj'));
        const C = await open('C', { seed: 37, q: MD }); L = [H2, B, C];
        const tc = Date.now(); await jn(C, code2, L, false); const jc = await inRoom(L, C, 3), sc = (Date.now() - tc) / 1000, hc = await dg(H2), cc = await dg(C);
        chk(!!sp && !!jc && sc < 25 && hc.rd >= 1 && hc.spm >= 1 && cc.ors >= 1, `mq: (c) 좀비 방장 소켓 → 자기 확인 놓침 → 다시 연결 → C 참가 (${sc.toFixed(1)}초 · rd ${hc.rd} · spm ${hc.spm} · C ors ${cc.ors}) ${JSON.stringify(hc.hs)}`);
        const O = await open('O', { seed: 38, q: '&netp2p=1', old: 1 }); L = [H2, B, C, O];
        await jn(O, code2, L, false); const jo = await inRoom(L, O, 4);
        chk(!!jo && /^SIG✓ ANS✓ P2P✓/.test(jo), `mq: (e) 옛 손님 (1.0.3) → 새 방장 (${jo})`);
        await ok(L, 'mq (b)(c)(e)'); await close(H2, B, C, O);
        /* (e) 새 손님 → 옛 방장 (1.0.3): N1 그대로 · N2 답이 5초 늦음 → 다시 보낸 제안에 옛 방장이 다른 답 → 새 연결 번호로 한 번 더 */
        const OH = await open('OH', { seed: 39, q: '&netp2p=1', old: 1 }), N1 = await open('N1', { seed: 40, q: M }), N2 = await open('N2', { lang: 'en', seed: 41, q: '&netmq=none&netp2p=1', init: ADLY(2) }); L = [OH, N1, N2];
        const code3 = await mk(OH, L); await jn(N1, code3, L, false); const jn1 = await inRoom(L, N1, 2);
        const t2 = Date.now(); await jn(N2, code3, L, false); const jn2 = await inRoom(L, N2, 3), s2 = (Date.now() - t2) / 1000, n2 = await dg(N2);
        chk(!!jn1 && /^SIG pj✓ mq✓ ANS✓\(pj\) P2P✓/.test(jn1) && !!jn2 && n2.heal === 1 && n2.ors >= 1 && (await ev(OH, () => G.net.peers().length)) === 2, `mq: (e) 새 손님 → 옛 방장 (N1) · 늦은 답 → 새 연결로 한 번 더 (N2 ${s2.toFixed(1)}초 · heal ${n2.heal} · ors ${n2.ors}) ${JSON.stringify([jn1, jn2])}`);
        await ok(L, 'mq (e) 옛 방장'); await close(OH, N1, N2);
        /* (g) MQTT 로만 우회 (PeerJS 없음 · 손님 직접 연결 막힘 · 영어): 참가 · 방 꼬리표 Relay · 핑 · 사진 · 한 통 ≤ 4 KB */
        const RH = await open('RH', { seed: 42, q: `&netmq=${MQ.url}&netpj=0&netp2p=1` }), RG = await open('RG', { lang: 'en', seed: 43, q: `&netmq=${MQ.url}&netpj=0&netp2p=0` }); L = [RH, RG];
        const code4 = await mk(RH, L); const tg = Date.now(); await jn(RG, code4, L, false); const jg = await inRoom(L, RG, 2), sg = (Date.now() - tg) / 1000;
        await ev(RG, () => { window.__sb = 0; G.net.onSnap(() => { __sb++; }); });
        for (let i = 0; i < 20; i++) { await ev(RH, () => G.net.sendB(1, new Uint8Array(900).buffer)); await sleep(100); }
        await until(L, RG, () => G.net.rtt(0) > 0, null, 80);
        const rg = await ev(RG, () => [G.net.mode, G.net.rtt(0), __sb, G.net.D.wsMax]), rh = await ev(RH, () => [G.net.peers().map(p => p.pid + ':' + (p.rl ? 'rl' : 'p2p')).join(), G.net.D.wsMax]), tgR = await roster(RG);
        chk(!!jg && /^SIG pj– mq✓ ANS✓\(mq\) P2P✗ RLY✓/.test(jg) && rg[0] === 'relay' && rg[1] > 0 && rg[2] >= 5 && rh[0] === '1:rl' && rg[3] <= 4096 && rh[1] <= 4096 && tgR.some(s => /Relay/.test(s)), `mq: (g) MQTT 로만 우회 (${sg.toFixed(1)}초 · 핑 · 사진 · 한 통 ≤ 4 KB · 꼬리표) ${JSON.stringify([jg, rg, rh, tgR])}`);
        await enScan(RG, 'mq MQTT 우회 방 화면');
        await ok(L, 'mq (g)'); await close(RH, RG);
        /* (f) 방장 신호 길 한 줄: W (한국어 · PeerJS + MQ2) · W2 (영어 · MQ2 만) → MQ2 꺼짐 */
        const W = await open('W', { seed: 44, q: `&netmq=${MQ2.url}&netp2p=1` }), W2 = await open('W2', { lang: 'en', seed: 45, q: `&netmq=${MQ2.url}&netpj=0&netp2p=1` }); L = [W, W2];
        await mk(W, L); await mk(W2, L);
        await untilAll(L, () => G.net.diag().hs.every(x => x.up), null, 100);
        await MQ2.close();
        await untilAll(L, () => { const e = document.querySelector('#tkl section[data-s=room] p.hs'); return e && e.style.display !== 'none'; }, null, 250);
        const hs = [await hsT(W), await hsT(W2)];
        chk(/신호 연결 하나를 다시 잇는 중이에요 pj✓ m0✗ · in 0/.test(hs[0]) && /Lost the signaling server, reconnecting · Friends can't join right now m0✗ · in 0/.test(hs[1]), `mq: (f) 방장 신호 길 한 줄 (한국어 · 영어) ${JSON.stringify(hs)}`);
        await enScan(W2, 'mq 방장 신호 길 한 줄');
        await ok(L, 'mq (f)'); await close(W, W2);
        await MQ.close();
      }
    }
  } catch (e) { bad++; console.log('FAIL 예외 ' + (e.stack || e)); }
  for (const p of live) { try { await p.ctx.close(); } catch (e) { } }
  await b.close(); hs.close();
  console.log(`${bad ? 'FAIL' : 'PASS'} 전체 (${bad} 실패 · ${((Date.now() - t0) / 1000).toFixed(0)}초)`);
  process.exit(bad ? 1 : 0);
})();
