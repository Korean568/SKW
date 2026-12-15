// 빌드 검증 (스토리 게임): node verify.js [서버 루트(이 폴더의 한 단계 위) 기준 경로 — 먼저 npm run build:story 로 source/story.html 을 만들고 source/story.html 을 넘김]
// 등급 전환·리사이즈 · 스토리 1 처음부터 끝까지 진행(총격전은 자동 플레이) → 장 넘김 카드 → 스토리 2 · 패배 경로 · 실시간 루프와 홈(Enter = 캠페인 → Enter = 처음부터) · WebGPU 미지원 안내
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
// 빌드의 오프닝 <script src="clkky-opening.js"> 는 배포 때 HTML 옆에 놓이는 파일 — source/story.html 옆에는 없어 404 콘솔 오류가 됨 → 저장소 맨 위의 실제 파일로 응답 (verify_campaign 과 같은 방식)
const ROOT = path.join(__dirname, '..'), OPENING = path.join(ROOT, 'clkky-opening.js');
const { FLAGS } = require('./flags3'); // 엔진 3 SwiftShader 플래그 (SKW_BACKEND=gl → WebGL2)
// 1.06: 1.05 의 동작으로 고정 — ext=0 (확장 구간 끔: 스토리 1 은 50명에서 끝) · diff=easy (쉬움 = 1.05 보통과 비트 단위로 같음 · 저장소를 읽지도 쓰지도 않음 · 새 손잡이 수류탄 · RPG · 제압 모두 꺼짐)
const X106 = 'ext=0&diff=easy';
const STEP = `const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();`;
(async () => {
  const PORT = await require('./srv.js')(), U = `http://localhost:${PORT}/${process.argv[2] || 'index.html'}`;
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async (q, vp = { width: 960, height: 540 }) => { const p = await b.newPage({ viewport: vp }), logs = []; await p.route(u => u.pathname.endsWith('/clkky-opening.js') && !fs.existsSync(path.join(ROOT, decodeURIComponent(u.pathname))), r => r.fulfill({ path: OPENING, contentType: 'text/javascript; charset=utf-8' })); p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(U + (q || '?') + (q ? '&' : '') + X106 + (/lang=/.test(q) ? '' : '&lang=ko')); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 }); return [p, logs]; };
  { const [p, logs] = await open('?step&q=HIGH');
    const r = await p.evaluate(async () => { for (const q of ['HIGH', 'LOW', 'MEDIUM', 'HIGH']) { G.setQuality(q, 1); await G.test.run(2); } G.dyn = .7; G.resize(); await G.test.run(2); G.dyn = 1; G.resize(); await G.test.run(2); return G.errors; });
    say(!r.length && !logs.length, 'preset switch + resize: ' + JSON.stringify(r) + ' ' + JSON.stringify(logs)); await p.close(); }
  { const [p, logs] = await open('?step&q=LOW'); // 전체 진행 (로직만, 0.05초 단계)
    const r = await p.evaluate(`(()=>{const beats=[];let last='',i=0;G.story.start();for(;i<30000;i++){if(G.fps.on)G.fps.bot=true;${STEP}const b=G.story.S.beat;if(b!==last){beats.push(b+'@'+(i*.05|0));last=b}if(b==='end'&&!G.fps.on)break}
      const win=G.story.S.win,card=document.querySelector('#end .tr')&&document.getElementById('end').style.display==='grid'?document.getElementById('end').innerText.replace(/\\s+/g,' '):'';let j=0;for(;j<200&&!(G.story2&&G.story2.on);j++){${STEP}}
      return {beats,win,S:G.fps.S,card,next:{after:+(j*.05).toFixed(2),s2:!!(G.story2&&G.story2.on),s1:G.story.S.on,end:document.getElementById('end').style.display,ov:document.getElementById('ov').style.display,save:G.story.saved()},errs:G.errors}})()`);
    say(r.win === true && r.S.kills === r.S.total && /스토리 1 — 끝/.test(r.card) && /스토리 2 — 북한 마을/.test(r.card) && r.next.s2 && !r.next.s1 && r.next.after >= 3.9 && r.next.after <= 4.2 && r.next.end === 'none' && r.next.ov === 'none' && r.next.save === 2 && !r.errs.length && !logs.length, 'full story + bot fight → chapter card → Story 2: ' + JSON.stringify(r)); await p.close(); }
  { const [p, logs] = await open('?step&q=LOW'); // 가만히 있으면 전사 → '전사' 카드 (패배 엔딩 없음: 부활 · 처음 화면) → 부활하면 새 방탄판으로 계속
    const r = await p.evaluate(`(()=>{let i=0,card=false;G.story.start();G.story.go('fight');for(;i<12000&&!card;i++){G.fps.bot=false;${STEP}card=/전사/.test(document.body.innerText)}const t=i*.05|0,on=G.fps.on;G.fps.revive();${STEP}return {t,card,on,revived:!G.fps.S.dead&&G.fps.S.plate===100,cardAfter:/전사/.test(document.body.innerText),errs:G.errors}})()`);
    say(r.card && r.on && r.revived && !r.cardAfter && !r.errs.length && !logs.length, 'defeat path (death card + revive): ' + JSON.stringify(r)); await p.close(); }
  { let p, logs, lost = 0; // 실시간 루프 + 시작 버튼 (헤드리스 SwiftShader 는 가끔 첫 프레임에 장치를 잃음 → 재시도)
    for (let k = 0; k < 6; k++) { [p, logs] = await open('', { width: 1280, height: 720 }); let ok = 0;
      for (let i = 0; i < 25 && !ok; i++) { await p.waitForTimeout(1000); ok = await p.evaluate(() => window.G && G.ready && !G.dead && G.frame > 20).catch(() => 0); }
      if (ok) break; lost++; await p.close(); }
    const f0 = await p.evaluate(() => G.frame); await p.keyboard.press('Enter'); await p.waitForTimeout(800); // 홈: Enter = 캠페인 (캠페인 칸이 열림)
    const v = await p.evaluate(() => ({ view: G.story.H.v, on: !!G.story.S.on })); await p.keyboard.press('Enter'); await p.waitForTimeout(6000); // 캠페인 칸: 저장 없음 → Enter = 처음부터
    const s = await p.evaluate(() => ({ frame: G.frame, beat: G.story.S.beat, on: !!G.story.S.on, dead: !!G.dead, save: G.story.saved(), errs: G.errors }));
    say(s.frame > f0 && v.view === 'single' && !v.on && s.on && s.save === 1 && !s.dead && !s.errs.length, `realtime start: Enter → Campaign panel ${JSON.stringify(v)} → Enter → Story 1 (device-loss retries ${lost}): ` + JSON.stringify(s) + ' ' + JSON.stringify(logs.slice(0, 3))); await p.close(); }
  await b.close();
  { const b2 = await chromium.launch({ args: ['--disable-gpu', '--disable-features=WebGPU'] }), p = await b2.newPage(); await p.goto(U + (U.includes('?') ? '&' : '?') + 'nogpu'); await p.waitForFunction(() => !!((document.getElementById('fatal') || {}).innerText || '').trim(), null, { timeout: 30000 }).catch(() => 0); await p.waitForTimeout(300); // 엔진 3: WebGL2 로 돌아가므로 '못 돌림' 안내는 ?nogpu 로 (예전 엔진도 ?nogpu 를 앎) · 큰 빌드는 #fatal 이 나올 때까지 기다림
    const t = await p.evaluate(() => (document.getElementById('fatal') || {}).innerText || ''); say(/WebGPU/.test(t), 'unsupported message: ' + t.replace(/\s+/g, ' ').slice(0, 80)); await b2.close(); }
  console.log(bad ? `=== ${bad} FAILED ===` : '=== ALL PASS ==='); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
