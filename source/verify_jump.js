// 점프 검증 (Space · 걸어서 조작하는 스토리 1~5) — node verify_jump.js [s1 | s2 | s3 | s4 | s5 | en | touch] (인자 없으면 전부)
// 스토리마다: 꼭대기 0.4~0.55 m · 0.8초 안에 착지 · 누르고 있어도 한 번만 · 공중에서 다시 눌러도 없음(2단 점프 없음) · 착지 뒤 다시 누르면 뜀
// · Space 를 누른 채 걸어도 이야기 시계 1배 (빨리 감기 없음) · #sk 건너뛰기 없음 · 장면 그대로
// · 컷신: Space 누르고 있기 = 4배 빨리 감기 · keydown = 건너뛰기 (점프 없음 · G.foot 0) · 컷신에서 누른 채 조작으로 넘어와도 뛰지 않음
// · 스토리 1: 기내 통로 천장(.3 m 까지) · 좌석 사이(없음) · 뒤 객실(떨어진 꼬리 — 꼬리 좌표로 통로 .3 m · 좌석 쪽 없음) · 기내 문으로 뛰어들기(걸을 때처럼 부드럽게) · 바깥(전부) · 앉으면 없음 · 봇이면 없음 · 적이 보는 위치(pl.p)가 올라감
// · 스토리 2: 집 안은 지붕 아래 낮게 · 스토리 3: 무기를 든 호위(s3f) · 스토리 4: 걸어서 조작 중 Space = 점프 · Tab = 건너뛰기 · 빨리 감기 (#sk 'Tab · 건너뛰기 ▸')
// · 스토리 5: 앉으면 없음 · 봇이면 없음 · 적이 쓰는 눈높이(me.eh)가 점프만큼 올라감
// · 터치: 점프 버튼은 걸어서 조작하는 묶음(fps s2 s3 s3f s4 s5)에서만 · 844×390 · 667×375 · 1024×768 에서 화면 안 · 다른 버튼 · HUD 와 겹치지 않음
//   · 누르면 점프 · 스토리 4 의 #sk 는 걸어서 조작 중이면 Tab (Space 아님)
// · 영어: 걸어서 조작하는 장면의 안내 줄마다 'Space jump' (한국어 남지 않음) · 스토리 4 #sk 'Tab · Skip ▸' / 컷신 'Space · Skip ▸'
// 자체 정적 서버(srv.js · 임시 포트) · ?step (G.test.run 대신 STEP — 그리지 않음)
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
// 1.06: 1.05 의 동작으로 고정 — ext=0 (확장 구간 끔) · diff=easy (쉬움 = 1.05 보통과 비트 단위로 같음 · 저장소를 읽지도 쓰지도 않음 · 새 손잡이 수류탄 · RPG · 제압 모두 꺼짐)
const X106 = 'ext=0&diff=easy';
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = k => !only.length || only.includes(k);

// 페이지 안 도구: ST(n) 프레임 · kd 키 이벤트(core.js · mod_story 의 keydown 그대로) · RUN 키 순서대로 누르며 점프 기록 · JT 기본 점프 묶음 · CT 컷신 · CR 앉기
const LIB = `(()=>{
  window.ST=n=>{for(let i=0;i<n;i++)${STEP}};
  window.kd=(c,v)=>document.dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code:c,key:c==='Space'?' ':c,bubbles:true,cancelable:true}));
  window.__skN=0;const sk=document.getElementById('sk');sk&&sk.addEventListener('click',()=>window.__skN++,true);
  const r3=v=>+v.toFixed(3);
  // X = {jy 땅 위 높이, jv 위로 속도, tm 이야기 시계, bt 장면, ex 적이 쓰는 눈 높이 보정(있으면)}
  window.RUN=(ev,N)=>{
    const c0=G.cam.pos[1],b0=X.bt();let pv=X.jv();const r={take:0,t1:0,peak:0,land:null,cam:0,camMax:-9,foot:1,ex:null};
    for(let i=0;i<N;i++){
      for(const [c,v] of ev[i]||[])kd(c,v);
      ST(1);
      const y=X.jy(),v=X.jv();
      if(v>0&&v-pv>1){r.take++;if(r.land==null)r.t1++;}// 떠오름 = 위로 속도가 한 프레임에 1 m/s 넘게 늚 (중력은 줄이기만 — 프레임당 .49 · 착지는 0 으로)
      if(y>r.peak){r.peak=y;X.ex&&(r.ex=r3(X.ex()));}
      r.cam=Math.max(r.cam,G.cam.pos[1]-c0);r.camMax=Math.max(r.camMax,G.cam.pos[1]);
      if(r.take&&r.land==null&&v===0&&y<.002)r.land=+((i+1)*.05).toFixed(2);
      r.foot=Math.min(r.foot,G.foot|0);pv=v;
    }
    r.peak=r3(r.peak);r.cam=r3(r.cam);r.camMax=r3(r.camMax);r.beat=b0===X.bt()?1:b0+'→'+X.bt();return r;
  };
  window.JT=()=>{const o={};ST(6);o.foot=G.foot|0;const s0=window.__skN;
    o.one=RUN({0:[['Space',1]],30:[['Space',0]]},34);// 1.5초 누르고 있기: 한 번만
    o.dbl=RUN({0:[['Space',1]],3:[['Space',0]],5:[['Space',1]],7:[['Space',0]],18:[['Space',1]],20:[['Space',0]]},34);// 공중(.3초)에서 다시 누름 → 없음 · 착지 뒤(.95초) → 다시 뜀
    ST(4);const t0=X.tm(),w=X.wk||'KeyW';
    o.walk=RUN({0:[[w,1],['Space',1]]},40);kd('Space',0);kd(w,0);o.walk.rate=+((X.tm()-t0)/2).toFixed(3);// 걸으며 Space 2초: 1배 · 한 번만
    o.sk=window.__skN-s0;ST(14);return o;};
  window.CT=()=>{const o={},sk=document.getElementById('sk'),t0=X.tm();let foot=0,jm=0;
    G.keys.Space=1;for(let i=0;i<20;i++){ST(1);foot=Math.max(foot,G.foot|0);jm=Math.max(jm,X.jy());}// 누르고 있기 (keydown 없이 — 건너뛰기 없이 빨리 감기만)
    G.keys.Space=0;ST(1);o.rate=+(X.tm()-t0-.05).toFixed(2);o.foot=foot;o.jm=r3(jm);
    o.vis=sk.style.display;o.lbl=sk.textContent;const n0=window.__skN;kd('Space',1);kd('Space',0);o.skip=window.__skN-n0;return o;};
  window.CR=()=>{const o={};kd('KeyC',1);ST(10);o.foot=G.foot|0;o.on=RUN({0:[['Space',1]],2:[['Space',0]]},12);kd('KeyC',0);ST(12);o.off=RUN({0:[['Space',1]],2:[['Space',0]]},16);return o;};
  window.HELD=(N)=>{G.keys.Space=1;let i=0;for(;i<N&&G.foot!==1;i++)ST(1);const o={got:G.foot|0,steps:i};o.r=RUN({},10);G.keys.Space=0;ST(2);return o;};// 컷신에서 Space 를 누른 채 조작으로 → 뛰지 않음
  window.TAP=()=>RUN({0:[['Space',1]],2:[['Space',0]]},16);
  return 1;})()`;

const CODE = {
  1: `(()=>{const o={},St=G.story,S=St.S;St.title(1);St.begin(1);
    St.go('talk');ST(4);window.X={jy:()=>0,jv:()=>0,tm:()=>S.t,bt:()=>S.beat};o.cut=CT();
    G.keys.Space=1;St.go('fight');ST(14);const F=G.fps,pl=F.pl,C=G.cabin;F.bot=false;o.on=F.on;
    let y0=pl.p[1];Object.assign(X,{jy:()=>pl.p[1]-y0,jv:()=>pl.vy});o.held={got:G.foot|0,steps:14,r:RUN({},10)};G.keys.Space=0;ST(2);
    const put=l=>{const q=C.w(l);pl.p[0]=q[0];pl.p[2]=q[2];ST(8);y0=pl.p[1];};
    put([0,0,1.6]);o.aisle=TAP();o.aisle.ins=pl.ins;// 기내 통로: 천장 → .3 m 까지
    put([1.05,0,1.6]);o.seat=TAP();o.seat.ins=pl.ins;// 좌석 사이: 없음
    const TZ=-6.45,TR=M4.mul(M4.trs([-.5,.85,TZ-1.3],.1,.03,-.16),M4.trs([0,-1,-TZ])),putT=q=>{const w=C.w(M4.point(TR,q));pl.p=[w[0],w[1]+.5,w[2]];ST(12);y0=pl.p[1];};// 떨어진 뒤 객실 (mod_fps 의 TR · 꼬리 좌표)
    putT([0,0,-9]);o.tail=TAP();o.tail.ins=pl.ins;putT([1,0,-9]);o.tailSeat=TAP();o.tailSeat.ins=pl.ins;// 뒤 객실 통로: .3 m · 좌석 쪽: 없음
    const door=jf=>{const w=C.w([1.78,0,14.45]);pl.p=[w[0],C.ground(w[0],w[2]),w[2]];ST(16);let m=0;// 기내 문(바닥이 .86 m 높음)으로 뛰어들기: 한 프레임에 튀어 오르지 않음 (걸어 들어갈 때처럼 부드럽게)
      for(let i=0;i<14;i++){if(!i&&jf)kd('Space',1);if(i===2)kd('Space',0);if(i===jf){const q=C.w([1.5,0,14.45]);pl.p[0]=q[0];pl.p[2]=q[2];}const a=pl.p[1];ST(1);m=Math.max(m,pl.p[1]-a);}return +m.toFixed(3);};
    o.door={walk:door(0),jump:door(2)};
    put([6,0,1.6]);o.out=pl.ins;X.ex=()=>pl.p[1]-y0;o.j=JT();// 바깥: 전부 (적은 pl.p 로 조준 · 시야)
    y0=pl.p[1];o.cr=CR();
    F.bot=true;ST(2);o.botFoot=G.foot|0;o.bot=TAP();F.bot=false;
    o.errs=G.errors.slice();return o;})()`,
  2: `(()=>{const o={},S2=G.story2,S=S2.S,me=S2.me;G.story.title(1);G.story.begin(2);S2.bot=false;
    S2.go('square');ST(4);window.X={jy:()=>me.j.y||0,jv:()=>me.j.v||0,tm:()=>S.t,bt:()=>S.beat};o.cut=CT();
    S2.go('house');o.held=HELD(40);
    o.j=JT();
    const K=G.village.K,h=K.houses[((K.A|0)+1)%K.houses.length];me.p=h.inside.slice();ST(6);// 다른 집 안: 지붕 아래 낮게
    const e=[me.p[0],me.p[1]+1.62,me.p[2]],t=G.village.ray(e,[0,1,0],5);o.roof=+(e[1]+t).toFixed(3);o.floor=+me.p[1].toFixed(3);
    o.house=TAP();o.errs=G.errors.slice();return o;})()`,
  3: `(()=>{const o={},S3=G.story3,S=S3.S,me=S3.me;G.story.title(1);G.story.begin(3);S3.bot=false;
    S3.go('meet');ST(4);window.X={jy:()=>me.j.y||0,jv:()=>me.j.v||0,tm:()=>S.t,bt:()=>S.beat};o.cut=CT();
    S3.go('leave');o.held=HELD(80);
    o.j=JT();
    S3.go('escort');ST(6);o.arm=S.arm;o.esc=TAP();// 무기를 든 호위 (s3f)
    o.errs=G.errors.slice();return o;})()`,
  4: `(()=>{const o={},S4=G.story4,S=S4.S,me=S4.me,sk=document.getElementById('sk');G.story.title(1);G.story.begin(4);S4.bot=false;
    S4.go('intro');ST(4);window.X={jy:()=>me.j.y||0,jv:()=>me.j.v||0,tm:()=>S.t,bt:()=>S.beat};o.cut=CT();
    S4.go('approach');o.held=HELD(40);
    o.vis=sk.style.display;o.lbl=sk.textContent;
    o.j=JT();
    const t0=S.t;G.keys.Tab=1;ST(20);G.keys.Tab=0;ST(1);o.tab=+(S.t-t0-.05).toFixed(2);// Tab 누르고 있기 = 4배
    const n0=window.__skN;kd('Tab',1);kd('Tab',0);o.tabSkip=window.__skN-n0;ST(2);// Tab = 건너뛰기
    S4.go('approach');ST(4);S4.bot=true;ST(2);o.botFoot=G.foot|0;const t1=S.t;G.keys.Space=1;ST(10);G.keys.Space=0;o.botRate=+((S.t-t1)/.5).toFixed(2);o.botJ=me.j.y||0;S4.bot=false;// 봇: 예전 그대로 Space = 빨리 감기
    o.errs=G.errors.slice();return o;})()`,
  5: `(()=>{const o={},S5=G.story5,S=S5.S,me=S5.me;G.story.title(1);G.story.begin(5);S5.bot=false;
    S5.go('intro');ST(4);window.X={jy:()=>me.j.y||0,jv:()=>me.j.v||0,tm:()=>S.t,bt:()=>S.beat};o.cut=CT();
    S5.go('b2');o.held=HELD(60);
    X.ex=()=>me.eh-(1.6-.55*me.cr);// 적의 조준 · 시야(eyeMe · me.eh)가 점프만큼 올라감
    o.j=JT();o.cr=CR();
    S5.bot=true;ST(2);o.botFoot=G.foot|0;o.bot=TAP();S5.bot=false;
    o.dead=S.dead;o.errs=G.errors.slice();return o;})()`,
};

(async () => {
  const T0 = Date.now(), PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async (q, vp) => {
    const p = await b.newPage({ viewport: vp }), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&${X106}&mods=${MODS}${q}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    await p.evaluate(LIB); return [p, logs];
  };
  const J = r => JSON.stringify(r);
  // 기본 점프 묶음 판정
  const jt = (n, j, walkAll = 1) => {
    say(j.foot === 1 && j.one.take === 1 && j.one.t1 === 1 && j.one.peak >= .4 && j.one.peak <= .55 && j.one.land != null && j.one.land <= .8 && j.one.cam >= .35 && j.one.beat === 1,
      `S${n} jump: one take-off while held 1.5 s, apex ${j.one.peak} m (0.4–0.55), camera +${j.one.cam} m, back on the ground at ${j.one.land} s (≤0.8) ` + J(j.one));
    say(j.dbl.t1 === 1 && j.dbl.take === 2 && j.dbl.peak <= .55 && j.dbl.land != null && j.dbl.land <= .8,
      `S${n} no double jump: pressing again in the air does nothing (take-offs before landing ${j.dbl.t1}), pressing after landing jumps again (total ${j.dbl.take}) ` + J(j.dbl));
    say(j.walk.take === 1 && Math.abs(j.walk.rate - 1) < .02 && (!walkAll || j.walk.foot === 1) && j.walk.beat === 1 && j.sk === 0,
      `S${n} walking 2 s with Space held: story clock ×${j.walk.rate} (no fast-forward), one jump, #sk clicks ${j.sk}, scene unchanged ` + J(j.walk));
  };
  const ct = (n, c, lbl = 'Space · 건너뛰기 ▸') => say(c.rate >= 3.9 && c.rate <= 4.1 && c.foot === 0 && c.jm === 0 && c.vis === 'block' && c.skip === 1 && c.lbl === lbl,
    `S${n} cutscene: Space held = ×${c.rate} fast-forward, no jump (G.foot ${c.foot}, height ${c.jm}), Space keydown skips (${c.skip} click on '${c.lbl}') ` + J(c));
  const held = (n, h) => say(h.got === 1 && h.r.take === 0 && h.r.peak === 0, `S${n} Space held from the cutscene into walking (${h.steps} steps): no jump until pressed again ` + J(h));
  const noErr = (n, r) => say(!r.errs.length, `S${n} G.errors empty ` + J(r.errs.slice(0, 3)));

  if ([1, 2, 3, 4, 5].some(n => want('s' + n))) {
    const [p, logs] = await open('&lang=ko', { width: 960, height: 540 });
    if (want('s1')) {
      const r = await p.evaluate(CODE[1]);
      ct(1, r.cut); held(1, r.held);
      say(r.on && r.aisle.ins && r.aisle.take === 1 && r.aisle.peak >= .2 && r.aisle.peak <= .31 && r.aisle.land <= .8, `S1 cabin aisle: capped under the ceiling, apex ${r.aisle.peak} m (≤0.3) ` + J(r.aisle));
      say(r.seat.ins && r.seat.take === 0 && r.seat.peak === 0, `S1 between the seats (under the overhead bins): no jump ` + J(r.seat));
      say(r.tail.ins === 2 && r.tail.take === 1 && r.tail.peak >= .2 && r.tail.peak <= .31 && r.tailSeat.ins === 2 && r.tailSeat.take === 0, `S1 rear cabin (torn-off tail, measured in tail space): aisle apex ${r.tail.peak} m (≤0.3), seat side no jump ` + J({ tail: r.tail, seat: r.tailSeat }));
      say(r.door.jump > 0 && r.door.jump <= r.door.walk + .01, `S1 jumping into the raised cabin door climbs as smoothly as walking in (largest one-frame rise ${r.door.jump} m, walking ${r.door.walk} m)`);
      say(r.out === 0, `S1 outside the wreck (floorAt zone ${r.out})`);
      jt(1, r.j);
      say(r.j.one.ex >= .4, `S1 enemies aim at the raised player (pl.p +${r.j.one.ex} m at the apex)`);
      say(r.cr.foot === 0 && r.cr.on.take === 0 && r.cr.off.take === 1, `S1 crouched (C held): no jump · standing again: jumps ` + J(r.cr));
      say(r.botFoot === 0 && r.bot.take === 0, `S1 bot driving: no jump ` + J(r.bot));
      noErr(1, r);
    }
    if (want('s2')) {
      const r = await p.evaluate(CODE[2]);
      ct(2, r.cut); held(2, r.held); jt(2, r.j);
      say(r.house.take === 1 && r.house.peak > .05 && r.house.peak <= .3 && r.house.camMax < r.roof - .3, `S2 inside a house (floor ${r.floor}, roof ${r.roof}): low hop ${r.house.peak} m, camera top ${r.house.camMax} stays below the rafters ` + J(r.house));
      noErr(2, r);
    }
    if (want('s3')) {
      const r = await p.evaluate(CODE[3]);
      ct(3, r.cut); held(3, r.held); jt(3, r.j);
      say(r.arm === 1 && r.esc.take === 1 && r.esc.peak >= .4 && r.esc.peak <= .55, `S3 armed escort (s3f): jump ${r.esc.peak} m ` + J(r.esc));
      noErr(3, r);
    }
    if (want('s4')) {
      const r = await p.evaluate(CODE[4]);
      ct(4, r.cut); held(4, r.held); jt(4, r.j);
      say(r.vis === 'block' && r.lbl === 'Tab · 건너뛰기 ▸', `S4 on foot: #sk stays visible and reads '${r.lbl}'`);
      say(r.tab >= 3.9 && r.tab <= 4.1 && r.tabSkip === 1, `S4 on foot: Tab held = ×${r.tab} fast-forward, Tab keydown skips (${r.tabSkip})`);
      say(r.botFoot === 0 && r.botRate >= 3.9 && r.botJ === 0, `S4 bot driving: Space still fast-forwards ×${r.botRate}, no jump`);
      noErr(4, r);
    }
    if (want('s5')) {
      const r = await p.evaluate(CODE[5]);
      ct(5, r.cut); held(5, r.held); jt(5, r.j);
      say(Math.abs(r.j.one.ex - r.j.one.peak) < .01, `S5 enemies aim at the raised eye: me.eh +${r.j.one.ex} m at the apex (jump ${r.j.one.peak})`);
      say(r.cr.foot === 0 && r.cr.on.take === 0 && r.cr.off.take === 1, `S5 crouched (C held): no jump · standing again: jumps ` + J(r.cr));
      say(r.botFoot === 0 && r.bot.take === 0, `S5 bot driving: no jump ` + J(r.bot));
      say(!r.dead, 'S5 still alive after the jump tests');
      noErr(5, r);
    }
    say(!logs.length, 'desktop: no console errors ' + J(logs.slice(0, 3)));
    await p.close();
  }

  if (want('en')) { // 영어: 조작 안내의 'Space jump' · 스토리 4 건너뛰기 'Tab · Skip ▸'
    const [p, logs] = await open('&lang=en', { width: 960, height: 540 });
    const r = await p.evaluate(`(async()=>{const o={},w=()=>new Promise(f=>setTimeout(f,30)),t=id=>{const e=document.getElementById(id);return e?e.textContent:null;};// 사전은 MutationObserver → 한 번 양보한 뒤 읽음
      G.story.title(1);G.story.begin(1);G.story.go('fight');ST(14);await w();o.lk=t('lk');o.home=document.querySelector('#ov .k').textContent;
      G.story.title(1);G.story.begin(2);G.story2.go('house');ST(4);await w();o.s2h=t('s2h');
      G.story.title(1);G.story.begin(3);G.story3.go('escort');ST(4);await w();o.s3h=t('s3h');o.s3n=t('s3n');
      G.story.title(1);G.story.begin(4);G.story4.bot=false;G.story4.go('approach');ST(8);await w();o.s4h=t('s4h');o.sk4=t('sk');
      G.story4.go('intro');ST(4);await w();o.sk4c=t('sk');
      G.story.title(1);G.story.begin(5);G.story5.bot=false;G.story5.go('b2');ST(20);await w();o.s5k=t('s5k');
      o.errs=G.errors.slice();return o;})()`);
    const sj = s => /Space jump/.test(s || '') && !/[가-힣]/.test(s || '');
    say(sj(r.lk) && sj(r.home) && sj(r.s2h) && sj(r.s3h) && sj(r.s3n) && /Space jump · Tab skip/.test(r.s4h || '') && sj(r.s5k),
      'en: every on-foot help line says "Space jump" (no Korean left) ' + J({ lk: r.lk, s2h: r.s2h, s3h: r.s3h, s3n: r.s3n, s4h: r.s4h, s5k: r.s5k }));
    say(r.sk4 === 'Tab · Skip ▸' && r.sk4c === 'Space · Skip ▸', `en: Story 4 skip button reads '${r.sk4}' on foot, '${r.sk4c}' in the cutscene`);
    say(!r.errs.length && !logs.length, 'en: no G.errors / console errors ' + J([...r.errs, ...logs].slice(0, 3)));
    await p.close();
  }

  if (want('touch')) {
    const [p, logs] = await open('&lang=ko&touch', { width: 844, height: 390 });
    await p.evaluate(`(()=>{
      const R=e=>{const q=e.getBoundingClientRect();return [q.left,q.top,q.right,q.bottom].map(v=>+v.toFixed(1));};
      const vis=e=>{if(!e)return false;const s=getComputedStyle(e),q=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0&&q.width>0&&q.height>0;};
      window.LAY=()=>{G.mods.touch.prepare();const j=document.querySelector('#tc .b[data-a=jump]'),a=R(j),o={set:G.touch.C.set,v:vis(j),r:a,vw:innerWidth,vh:innerHeight,dim:j.classList.contains('dim')};
        o.in=a[0]>=0&&a[1]>=0&&a[2]<=innerWidth&&a[3]<=innerHeight;
        o.ov=[...document.querySelectorAll('#tc .b,#sk,#wh,#am,#tcj,#dl,#whp,#pr,#s2p,#s3p,#s5p,#s5a,#s5ht,#s5hp,#s3hp,#s2o,#s3o,#s5o')].filter(e=>e!==j&&vis(e)).filter(e=>{const b=R(e);return a[0]<b[2]+2&&b[0]<a[2]+2&&a[1]<b[3]+2&&b[1]<a[3]+2;}).map(e=>e.dataset.a||e.id);
        return o;};
      window.TT=(el,ph)=>{const q=el.getBoundingClientRect(),t=new Touch({identifier:9,target:el,clientX:q.x+q.width/2,clientY:q.y+q.height/2});
        el.dispatchEvent(new TouchEvent(ph==='s'?'touchstart':'touchend',{bubbles:true,cancelable:true,touches:ph==='s'?[t]:[],changedTouches:[t]}));};
      return 1;})()`);
    const SETS = [
      ['fps', `G.story.title(1);G.story.begin(1);G.story.go('fight');ST(14);G.fps.bot=false;ST(2);`],
      ['s2', `G.story.title(1);G.story.begin(2);G.story2.bot=false;G.story2.go('house');ST(8);`],
      ['s3', `G.story.title(1);G.story.begin(3);G.story3.bot=false;G.story3.go('leave');for(let i=0;i<120&&!G.story3.S.walk;i++)ST(1);ST(2);`],
      ['s3f', `G.story3.go('escort');ST(6);`],
      ['s4', `G.story.title(1);G.story.begin(4);G.story4.bot=false;G.story4.go('approach');ST(8);`],
      ['s5', `G.story.title(1);G.story.begin(5);G.story5.bot=false;G.story5.go('b2');ST(20);`],
      ['s5g', `G.story5.go('b1');ST(20);`],
    ];
    const VPS = [[844, 390], [667, 375], [1024, 768]];
    for (const [set, go] of SETS) {
      await p.setViewportSize({ width: 844, height: 390 });
      await p.evaluate(`(()=>{${go}return 1;})()`);
      const out = [];
      for (const [w, h] of VPS) { await p.setViewportSize({ width: w, height: h }); out.push(await p.evaluate('LAY()')); }
      const on = set !== 's5g';
      say(out.every(o => o.set === set && o.v === on && (!on || o.in && !o.ov.length && !o.dim)),
        `touch ${set}: jump button ${on ? 'visible, on screen, clear of every other button / HUD' : 'hidden'} at 844×390 · 667×375 · 1024×768 ` + J(out.map(o => ({ vp: o.vw + '×' + o.vh, set: o.set, v: o.v, r: o.r, ov: o.ov, dim: o.dim }))));
      if (set === 's5') { // 버튼을 누르면 점프 (Space tap)
        const r = await p.evaluate(`(async()=>{const me=G.story5.me,j=document.querySelector('#tc .b[data-a=jump]');let m=0;TT(j,'s');for(let i=0;i<3;i++){ST(1);m=Math.max(m,me.j.y||0);}TT(j,'e');for(let i=0;i<16;i++){ST(1);m=Math.max(m,me.j.y||0);}
          await new Promise(f=>setTimeout(f,200));G.mods.touch.prepare();ST(1);const space=!!G.keys.Space;// tap = 두 프레임 · 140 ms 이상 누른 뒤 뗌 (실제 시간 · 터치 모듈의 prepare 가 뗌)
          kd('KeyC',1);ST(10);G.mods.touch.prepare();const dim=j.classList.contains('dim');kd('KeyC',0);ST(10);
          return {peak:+m.toFixed(3),space,dimCrouched:dim};})()`);
        say(r.peak >= .4 && r.peak <= .55 && !r.space && r.dimCrouched, `touch s5: tapping 점프 jumps ${r.peak} m, Space released afterwards, button dims while crouched ` + J(r));
      }
      if (set === 's4') { // 걸어서 조작 중 #sk = Tab (Space 는 점프)
        const r = await p.evaluate(`(()=>{const sk=document.getElementById('sk'),o={vis:sk.style.display,txt:sk.textContent,foot:G.foot};const n0=window.__skN;
          TT(sk,'s');o.tab=G.keys.Tab|0;o.space=G.keys.Space|0;o.skip=window.__skN-n0;ST(2);TT(sk,'e');o.tabUp=G.keys.Tab|0;return o;})()`);
        say(r.vis === 'block' && r.txt === '건너뛰기 ▸' && r.foot === 1 && r.tab === 1 && r.space === 0 && r.skip === 1 && r.tabUp === 0, `touch s4 on foot: 건너뛰기 sends Tab (skip ${r.skip}), never Space ` + J(r));
      }
    }
    const sd = await p.evaluate(`document.querySelector('#tc .b[data-a=jump]').dataset.s`);
    say(sd === 'fps s2 s3 s3f s4 s5', `touch jump button sets '${sd}' (not s5g · s5k · cutscenes)`);
    const errs = await p.evaluate('G.errors.slice()');
    say(!errs.length && !logs.length, 'touch: no G.errors / console errors ' + J([...errs, ...logs].slice(0, 3)));
    await p.close();
  }
  await b.close();
  console.log(`${bad ? 'FAILED ' + bad : 'ALL PASS'} (${((Date.now() - T0) / 1000).toFixed(0)} s)`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
