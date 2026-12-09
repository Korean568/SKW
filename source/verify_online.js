// 온라인 (1.07 · 1단계 = 로비 + 스토리 1 같이) 검증 — 방장 H + 손님 G1 · G2 (각자 다른 브라우저 문맥) · 로컬 PeerJS 신호 서버
//   SKW_SIG=<peer 를 설치한 폴더 (저장소 밖)> NODE_PATH=<playwright> node verify_online.js [solo | p3] (인자 없으면 전부)
//   신호 서버 준비 (한 번): mkdir -p /tmp/skw-sig && cd /tmp/skw-sig && npm init -y && npm i peer@1.0.2 express
// solo: 혼자 하는 캠페인은 연결을 하나도 만들지 않음 (WebSocket · RTCPeerConnection 0 · G.net 'off' · #nl 숨김 · G.coop.on false)
// p3:   방 만들기 · 참가 · 버전 다른 손님 거절 · 시작(보통 · 같은 그래픽 등급) · 대사 줄 막기(손님 ≤ 방장) · 건너뛰기는 방장만 ·
//       전투: 적 번호가 같음 · 손님 봇이 맞힌 적은 방장이 처리(처치 수 = 사람별 합) · 방장이 보낸 총탄 피해 · 예비 없이 쓰러짐 → 10초 뒤 집결지 ·
//       모두 쓰러짐 → 모두 다시 · 방장 일시정지 → 손님도 멈춤 · 손님 일시정지 → 자리 비움 (방장은 그대로) · 구간 (배너 같음) · 끝 카드 (같은 숫자) ·
//       장 넘김 → 모두 방으로 · 저장소(localStorage) 그대로 · 오류 없음 · 메시지 ≤ 1100 B · 영어 손님 화면에 한글 없음
const { chromium } = require('playwright');
const SIG = process.env.SKW_SIG;
if (!SIG) { console.log('SKW_SIG 가 없습니다 (peer · express 를 설치한 폴더 — 저장소 밖)'); process.exit(2); }
const { ExpressPeerServer } = require(SIG + '/node_modules/peer'), express = require(SIG + '/node_modules/express'), http = require('http');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required', '--allow-loopback-in-peer-connection'];
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people&&G.mods.people.prepare&&G.mods.people.prepare();G.mods.coop&&G.mods.coop.prepare&&G.mods.coop.prepare();G.mods.lobby&&G.mods.lobby.prepare&&G.mods.lobby.prepare();}`;
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k);
const SPY = seed => `(()=>{let s=${seed};const nx=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};Math.random=nx;
  window.__n={ws:0,pc:0,dc:0,big:0,tx:0};const W=window.WebSocket;window.WebSocket=class extends W{constructor(...a){super(...a);__n.ws++;}};
  const P=window.RTCPeerConnection;if(P)window.RTCPeerConnection=class extends P{constructor(...a){super(...a);__n.pc++;}};
  const D=window.RTCDataChannel;if(D){const o=D.prototype.send;D.prototype.send=function(x){const n=typeof x==='string'?new TextEncoder().encode(x).length:x.byteLength;__n.tx++;n>__n.dc&&(__n.dc=n);n>1100&&__n.big++;return o.call(this,x);};}})()`;

(async () => {
  const t0 = Date.now();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const app = express(), hs = http.createServer(app); app.use('/', ExpressPeerServer(hs, { path: '/' }));
  await new Promise(r => hs.listen(0, '127.0.0.1', r)); const SP = hs.address().port;
  const PORT = await require('./srv.js')();
  const b = await chromium.launch({ args: FLAGS });
  const pages = [];
  const open = async (q = '', seed = 1, sig = true) => {
    const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.logs = [];
    p.on('console', m => m.type() === 'error' && p.logs.push(m.text())); p.on('pageerror', e => p.logs.push('PE ' + e.message));
    await p.addInitScript(SPY(seed));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&desktop&q=LOW&mods=all${/lang=/.test(q) ? '' : '&lang=ko'}${sig ? `&netsig=ws://127.0.0.1:${SP}/peerjs&netice=none` : ''}${q}`);
    await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    await p.evaluate('window.__st=()=>' + STEP);
    pages.push(p); return p;
  };
  const ev = (p, f, a) => p.evaluate(f, a);
  const step = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) __st(); }, n);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const errs = async p => [...p.logs, ...(await ev(p, () => (G.errors || []).map(String)))].filter(s => !/favicon|WebGPU|GPU|Autoplay|AudioContext/i.test(s));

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
    await ev(A, () => { G.fps.S.spare = 0; G.fps.die(); });
    await round(8);
    const cd = await ev(A, () => document.getElementById('fd').innerText);
    say(/초 뒤 집결지에서 다시/.test(cd), '쓰러짐 카드: ' + cd.replace(/\n+/g, ' / '));
    const rs = await until(() => ev(A, () => !G.fps.pl.dead && G.fps.S.spare === 0 && G.fps.S.plate === 100), 30000);
    const others = await Promise.all([H, B].map(p => ev(p, () => G.fps.pl.dead)));
    say(!!rs && others.every(x => !x), '10초 뒤 집결지에서 다시 (예비 0) · 다른 사람은 그대로');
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
    await ev(H, () => [...document.querySelectorAll('#nlt button')].find(b => b.textContent === '들어오게 하기').click());
    let lj = null; for (let i = 0; i < 300 && !lj; i++) { await round(4); await step(C, 4); await sleep(4); lj = await ev(C, () => G.fps.on && G.coop.play && G.story.S.on && { seg: G.fps.seg, said: G.voice && G.voice.D ? G.voice.D.said.length : -1, nl: G.lobby.scr, beat: G.story.S.beat }); }
    for (let i = 0; i < 20; i++) { await round(4); await step(C, 4); await sleep(4); }
    const ci = await Promise.all([H, C].map(p => ev(p, () => G.fps.E().filter(e => !e.P.dead).map(e => e.nid).sort((a, b) => a - b).join())));
    const ing = await ev(H, () => [...G.coop.D.K.ing].sort().join());
    say(!!lj && lj.seg === 'fight' && lj.said === 0 && lj.nl === '' && ci[0] === ci[1] && ing === '0,1,2,3', '늦게 참가: 들어오게 하기 → 지금 전투 · 대사/목소리 0 · 같은 적 ' + JSON.stringify([lj, ci, ing]));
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
    // 장 넘김 → 모두 방으로 (방장이 카드를 넘김)
    await round(10); await ev(H, () => document.getElementById('end').click());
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
  await b.close(); hs.close();
  console.log(`${bad ? 'FAIL' : 'all PASS'} (${((Date.now() - t0) / 1000) | 0}s)`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
