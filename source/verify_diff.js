// 난이도 검증 — node verify_diff.js [gate | same | scale | live | safe | survive] (인자 없으면 전부)
// gate: 엔딩을 안 봤으면 G.diff 는 늘 보통(배율 1) · set 무시 · 저장된 'skw-diff' 도 무시 / 엔딩을 봤으면 저장된 난이도로 시작 (망가진 값 = 보통)
// same: 보통 = 예전 숫자와 비트 단위로 같음 — 스토리 1 · 3 · 5 의 피해 · 명중 확률 · 반응 지연 함수(게임이 쓰는 바로 그 함수: G.fps.dif · G.story3.dif · G.story5.dif)를 예전 식과 === 로 비교
//   (반응 지연은 Math.random 을 정해 둔 값으로: 페이지 스크립트보다 먼저 감싼 Math.random 의 대기열 __RQ)
// scale: 쉬움 · 어려움 = 예전 값 × 표의 배율 (피해 dmg · 명중 aim · 반응 re) · 자기 로켓 피해(스토리 5)는 그대로
// live: 실제 적 사격으로 받은 한 발의 피해가 난이도 배율대로 — 스토리 1 총격전 · 스토리 3 호위(봇) · 스토리 5 헬기 문(대공포 포함) · 2번째 · 3번째 전투
// safe: 어려움에서도 각본은 그대로 — 스토리 5 컷신 · K7 · 끝(면역) · 결말 → 끝 카드 · 스토리 3 위험 장면(맞지 않음) · 스토리 2 · 4 (피해 없음) 오류 없음
// survive: 어려움에서 봇이 스토리 1 총격전(피해 감소 없는 봇)과 스토리 5 헬기 문 전투(M134 · 움직일 수 없음)를 끝까지 · 받은 피해 기록
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,people,guns,arms,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k);
const T = { easy: { dmg: .5, aim: .65, re: 1.4 }, normal: { dmg: 1, aim: 1, re: 1 }, hard: { dmg: 1.6, aim: 1.3, re: .75 } };
// Math.random 대기열: 모듈이 읽어 두는 R=Math.random 이 이 함수가 되도록 페이지 스크립트보다 먼저 (대기열이 비면 원래 난수)
const RNG = `(()=>{const o=Math.random;window.__RQ=[];Math.random=function(){return __RQ.length?__RQ.shift():o();};})();`;
const UNLOCK = lv => `try{localStorage.setItem('skw-ending','1');${lv ? `localStorage.setItem('skw-diff',${JSON.stringify(lv)});` : ''}}catch(e){}`;
const LIB = `const run=n=>{for(let i=0;i<n;i++)${STEP}};const m3=()=>[G.diff.dmg,G.diff.aim,G.diff.re];`;

(async () => {
  const PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async (init, q = '&lang=ko&desktop') => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.addInitScript(RNG + (init || ''));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&mods=${MODS}${q}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    await p.evaluate(`(()=>{for(let i=0;i<3;i++)${STEP}})()`);
    return [p, logs];
  };
  const ev = (p, body) => p.evaluate(`(async()=>{${LIB}${body}})()`);

  // 1) 문: 엔딩 전 = 늘 보통 · 엔딩 뒤 = 저장된 난이도
  if (want('gate')) {
    const cases = [['none', '', 'normal', false], ['stored-only', `try{localStorage.setItem('skw-diff','hard');}catch(e){}`, 'normal', false], ['unlocked', UNLOCK(''), 'normal', true], ['unlocked-hard', UNLOCK('hard'), 'hard', true], ['unlocked-easy', UNLOCK('easy'), 'easy', true], ['unlocked-junk', UNLOCK('insane'), 'normal', true]];
    const out = [];
    for (const [k, init, exp, expOn] of cases) {
      const [p, logs] = await open(init);
      const r = await ev(p, `const o={lv:G.diff.lv,m:m3(),on:G.diff.on};G.diff.set('hard');o.set=G.diff.lv;G.diff.set('bogus');o.bogus=G.diff.lv;o.ls=localStorage.getItem('skw-diff');o.errs=G.errors.slice();return o;`);
      out.push({ k, exp, expOn, ...r, logs: logs.slice(0, 2) });
      await p.close();
    }
    say(out.every(c => c.lv === c.exp && c.on === c.expOn && c.m.join() === [T[c.exp].dmg, T[c.exp].aim, T[c.exp].re].join()
      && (c.on ? c.set === 'hard' && c.bogus === 'hard' && c.ls === 'hard' : c.set === 'normal' && c.bogus === 'normal') && !c.errs.length && !c.logs.length),
      'gate: not unlocked → always 보통 ×1 (set() and a stored skw-diff ignored) · unlocked → boots on the stored level (junk = 보통), set() saves skw-diff, unknown levels ignored: ' + JSON.stringify(out.map(c => [c.k, c.lv, c.m, c.on, c.set, c.bogus, c.ls, c.errs, c.logs])));
  }

  // 2) 보통 = 예전 숫자 그대로 (엔딩 전 · 엔딩 뒤 보통 둘 다): 예전 식과 === 비교
  const SAME = `const o={};const rnd=(a,b)=>a+Math.random()*(b-a);
    // 스토리 1: 명중 확률 (노출 · 앉기 · 이동 · 거리) · 피해 (방탄판) · 반응 지연
    G.story.go('fight');run(3);const F=G.fps,pl=F.pl,S1=F.S;o.s1={on:F.on,p:[],h:[],r:[]};
    for(let i=0;i<40;i++){pl.ex=rnd(0,5);pl.cr=i%3?0:1;pl.mv=i%4?1:4;const d=[3,6.9,7,15,22,22.1,40][i%7];
      const old=G.clamp(.035+pl.ex*.045,.035,.26)*(pl.cr>.5?.6:1)*(pl.mv>3?.65:1)*(d<7?1.3:d>22?.55:1);o.s1.p.push([F.dif.pHit(d),old]);}
    pl.cr=0;pl.mv=0;pl.ex=0;for(const dm of [6,7.3,11.99,12]){S1.plate=100;S1.body=0;F.dif.hurt(dm);o.s1.h.push([S1.plate,Math.max(0,100-dm)]);}
    S1.plate=5;F.dif.hurt(9.5);o.s1.h.push([S1.plate,0]);S1.plate=100;
    for(const q of [0,.37,.999]){__RQ.push(q);o.s1.r.push([F.dif.react(),.5+q*.6]);}
    // 스토리 3: 'me' 적의 명중 확률 (봇 .18) · 피해 (HP · 봇 .35) · 반응 지연
    G.story.begin(3);const S3=G.story3;S3.go('escort');run(3);o.s3={p:[[S3.dif.pHit(),.3]],h:[],r:[]};S3.bot=true;o.s3.p.push([S3.dif.pHit(),.18]);
    for(const d of [9,11.7,13.99]){S3.me.hp=100;S3.S.dead=0;S3.dif.hurt(d);o.s3.h.push([S3.me.hp,100-d*.35]);}S3.bot=false;
    for(const d of [9,11.7,13.99]){S3.me.hp=100;S3.dif.hurt(d);o.s3.h.push([S3.me.hp,100-d*1]);}S3.me.hp=100;
    for(const q of [0,.42,.999]){__RQ.push(q);o.s3.r.push([S3.dif.react(),1.1+q*.6]);}
    // 스토리 5: 헬기 문 보병(p1 · CAPA) · 대공포 · 2·3번째 전투(p2) · 피해 (방탄판 · 봇 .3 · 자기 로켓) · 반응 지연 (b1 .4 · b2/b3 .5)
    G.story.title();G.story.begin(5);const S5=G.story5,S=S5.S,me=S5.me;S5.go('b2');run(5);const lvq=G.Q?G.Q.level|0:1,CAPA=[10,16,24];o.s5={mode:S.mode,p1:[],p2:[],aa:[S5.dif.pAA(),.35],h:[],r:[]};
    for(const d of [20,46.6,70,140,300])o.s5.p1.push([S5.dif.p1(d),.028*G.clamp(70/d,.5,1.5)*CAPA[0]/(CAPA[lvq]||16)]);
    for(let i=0;i<40;i++){S.ex=i%5?rnd(0,5):0;me.cr=i%3?0:1;S.v=i%4?1:3;const d=[3,6.9,7,15,22,22.1,40][i%7],base=i%2?.06:.035;
      o.s5.p2.push([S5.dif.p2(base,d),G.clamp(base+.045*(S.ex||0),base,.24)*(me.cr>.5?.6:1)*(S.v>2.5?.65:1)*(d<7?1.3:d>22?.55:1)]);}
    me.cr=0;S.v=0;S.ex=0;
    for(const [d,bot,self] of [[6,0,0],[10.3,0,0],[8.7,1,0],[25,0,1],[90,0,1]]){S.plate=100;S.body=0;S.dead=0;S.bot=!!bot;S5.dif.hurt(d,0,self);o.s5.h.push([S.plate,Math.max(0,100-d*(bot?.3:1))]);}S.bot=false;S.plate=100;
    for(const [lo,q] of [[.4,0],[.4,.55],[.5,.3],[.5,.999]]){__RQ.push(q);o.s5.r.push([S5.dif.react(lo),lo+q*.6]);}
    G.story.title();o.errs=G.errors.slice();return o;`;
  const eqAll = L => L.every(([a, b]) => a === b);
  if (want('same')) {
    for (const [k, init] of [['not unlocked', ''], ['unlocked, 보통', UNLOCK('normal')]]) {
      const [p, logs] = await open(init);
      const r = await ev(p, `const lv0={lv:G.diff.lv,m:m3(),on:G.diff.on};` + SAME.replace('return o;', 'o.lv0=lv0;return o;'));
      const s1 = r.s1, s3 = r.s3, s5 = r.s5;
      say(r.lv0.lv === 'normal' && r.lv0.m.join() === '1,1,1' && s1.on && eqAll(s1.p) && eqAll(s1.h) && eqAll(s1.r) && eqAll(s3.p) && eqAll(s3.h) && eqAll(s3.r) && s5.mode === 'foot' && eqAll(s5.p1) && eqAll(s5.p2) && s5.aa[0] === s5.aa[1] && eqAll(s5.h) && eqAll(s5.r)
        && !r.errs.length && !logs.length,
        `same (${k}): 보통 is bit-identical to the old formulas — Story 1 hit chance ×${s1.p.length} · plate damage ×${s1.h.length} · reaction ×${s1.r.length}, Story 3 hit chance (player .3 / bot .18) · HP damage · reaction, Story 5 b1 p1 ×${s5.p1.length} · AA .35 · b2/b3 p2 ×${s5.p2.length} · plate damage (bot, own rocket) · reaction: `
        + JSON.stringify({ lv0: r.lv0, s1h: s1.h, s3h: s3.h, s5h: s5.h, s1r: s1.r, s5r: s5.r, bad: [...s1.p, ...s5.p1, ...s5.p2].filter(([a, b]) => a !== b).slice(0, 3), errs: r.errs, logs: logs.slice(0, 2) }));
      await p.close();
    }
  }

  // 3) 쉬움 · 어려움 = 예전 값 × 배율 (같은 순서로 곱한 값과 ===) · 자기 로켓은 그대로 · 바꾸면 바로 (같은 페이지에서 set)
  if (want('scale')) {
    const [p, logs] = await open(UNLOCK('normal'));
    const r = await ev(p, `const out={};
      for(const lv of ['easy','hard','normal']){G.diff.set(lv);const k=G.diff,o=out[lv]={lv:k.lv,m:m3(),s1:{},s3:{},s5:{}};
        G.story.go('fight');run(2);const F=G.fps,pl=F.pl,S1=F.S;pl.ex=2;pl.cr=0;pl.mv=0;
        o.s1.p=[15,5,30].map(d=>[F.dif.pHit(d),(G.clamp(.035+pl.ex*.045,.035,.26)*1*1*(d<7?1.3:d>22?.55:1))*k.aim]);
        o.s1.h=[6,10,12].map(dm=>{S1.plate=100;S1.body=0;F.dif.hurt(dm);return [S1.plate,Math.max(0,100-dm*k.dmg)];});S1.plate=100;
        o.s1.r=[0,.5,.999].map(q=>{__RQ.push(q);return [F.dif.react(),(.5+q*.6)*k.re];});
        G.story.begin(3);const S3=G.story3;S3.go('escort');run(2);S3.bot=false;o.s3.p=[[S3.dif.pHit(),.3*k.aim]];S3.bot=true;o.s3.p.push([S3.dif.pHit(),.18*k.aim]);
        o.s3.h=[9,14].map(d=>{S3.me.hp=100;S3.dif.hurt(d);return [S3.me.hp,100-d*.35*k.dmg];});S3.bot=false;o.s3.h.push(...[9,14].map(d=>{S3.me.hp=100;S3.dif.hurt(d);return [S3.me.hp,100-d*1*k.dmg];}));S3.me.hp=100;
        o.s3.r=[0,.5].map(q=>{__RQ.push(q);return [S3.dif.react(),(1.1+q*.6)*k.re];});
        G.story.title();G.story.begin(5);const S5=G.story5,S=S5.S,me=S5.me,lvq=G.Q?G.Q.level|0:1,CAPA=[10,16,24];S5.go('b2');run(5);me.cr=0;S.v=0;S.ex=1;
        o.s5.p1=[30,70,200].map(d=>[S5.dif.p1(d),.028*G.clamp(70/d,.5,1.5)*CAPA[0]/(CAPA[lvq]||16)*k.aim]);o.s5.aa=[[S5.dif.pAA(),.35*k.aim]];
        o.s5.p2=[[.035,10],[.06,5],[.035,30]].map(([b,d])=>[S5.dif.p2(b,d),G.clamp(b+.045*S.ex,b,.24)*1*1*(d<7?1.3:d>22?.55:1)*k.aim]);
        o.s5.h=[[6,0],[11,0],[9,1]].map(([d,bot])=>{S.plate=100;S.body=0;S.bot=!!bot;S5.dif.hurt(d);return [S.plate,Math.max(0,100-d*((bot?.3:1)*k.dmg))];});S.bot=false;
        o.s5.self=[25,60].map(d=>{S.plate=100;S.body=0;S5.dif.hurt(d,0,1);return [S.plate,100-d];});S.plate=100;
        o.s5.r=[[.4,.2],[.5,.8]].map(([lo,q])=>{__RQ.push(q);return [S5.dif.react(lo),(lo+q*.6)*k.re];});
        G.story.title();}
      out.errs=G.errors.slice();return out;`);
    for (const lv of ['easy', 'hard', 'normal']) {
      const o = r[lv], t = T[lv], all = [...o.s1.p, ...o.s1.h, ...o.s1.r, ...o.s3.p, ...o.s3.h, ...o.s3.r, ...o.s5.p1, ...o.s5.aa, ...o.s5.p2, ...o.s5.h, ...o.s5.self, ...o.s5.r];
      say(o.lv === lv && o.m.join() === [t.dmg, t.aim, t.re].join() && eqAll(all) && (lv === 'normal' || o.s1.h[0][0] !== 94) && !r.errs.length && !logs.length,
        `scale ${lv} (dmg ×${t.dmg} · aim ×${t.aim} · re ×${t.re}): Story 1 hit chance / plate damage / reaction, Story 3 hit chance (player · bot) / HP damage / reaction, Story 5 p1 · AA · p2 / plate damage / reaction = old value × factor (${all.length} values, ===) · own rocket damage unscaled: `
        + JSON.stringify({ s1h: o.s1.h, s3h: o.s3.h, s5h: o.s5.h, self: o.s5.self, s1p: o.s1.p[0], s5aa: o.s5.aa[0], bad: all.filter(([a, b]) => a !== b).slice(0, 4) }));
    }
    await p.close();
  }

  // 4) 실제 적 사격: 한 발의 피해 = 기본 범위 × dmg (스토리 1 6~12 · 3 9~14 × 봇 .35 · 5 헬기 문 보병 3~6 / 대공포 8~12 · 2번째 6~11 · 3번째 8~12) — 방탄판 · HP 를 매 프레임 채워 죽지 않게
  if (want('live')) {
    for (const lv of ['hard', 'easy']) {
      const [p, logs] = await open(UNLOCK(lv));
      const r = await ev(p, `const o={lv:G.diff.lv,dmg:G.diff.dmg};
        // 스토리 1: 서 있는 플레이어 (봇 아님) · 맞은 프레임의 방탄판 감소
        G.story.go('fight');run(2);const F=G.fps,S1=F.S;o.s1=[];for(let i=0;i<2400&&o.s1.length<4;i++){S1.plate=100;S1.body=0;S1.spare=3;const h0=F.D.ht;${STEP}if(F.D.ht===h0+1)o.s1.push(+(100-S1.plate).toFixed(3));if(i%100===0)await null;}
        // 스토리 3: 호위 (봇 — 피해 .35) · 맞은 프레임의 HP 감소. 호위 한 번에 맞는 수가 운에 따라 0~4 발이라 두 발이 안 되면 호위를 처음부터 다시 (세 번까지 · 판정은 그대로)
        G.story.begin(3);const S3=G.story3,s3=S3.S;S3.bot=true;o.s3=[];o.s3n=0;for(;o.s3n<3&&o.s3.length<2;o.s3n++){S3.go('escort');for(let i=0;i<4000&&o.s3.length<4&&!['office','ambush','shot','end'].includes(s3.beat);i++){G.keys.Space=!s3.walk;S3.me.hp=100;s3.dead=0;const t0=S3.me.ht;${STEP}if(S3.me.ht!==t0)o.s3.push(+(100-S3.me.hp).toFixed(3));if(i%100===0)await null;}}G.keys.Space=false;S3.bot=false;
        // 스토리 5: 헬기 문 (서 있는 사수) · 2번째 · 3번째 전투 (서 있는 플레이어 · 3번째는 문간) — D.pl 의 한 발 기록
        G.story.title();G.story.begin(5);const S5=G.story5,S=S5.S,D=S5.D.pl;o.s5={};
        for(const [bt,max] of [['b1',3600],['b2',2400],['b3',2400]]){S5.go(bt);run(2);const L=o.s5[bt]=[];
          for(let i=0;i<max&&L.length<3&&S.beat===bt;i++){S.plate=100;S.body=0;S.spare=3;S.dead=0;if(bt==='b3')S5.me.p=[19,0,61.4];const n0=D.n,v0=D[bt];${STEP}if(D.n===n0+1)L.push(+(D[bt]-v0).toFixed(1));if(i%100===0)await null;}}/* 3번째: 집무실 문간에 서 있음 (부하가 보는 자리 — 봇이 가는 곳) */
        G.story.title();o.errs=G.errors.slice();return o;`);
      const k = T[lv].dmg, inR = (L, lo, hi, tol = .051) => L.every(v => v >= lo * k - tol && v <= hi * k + tol);
      const b1 = r.s5.b1.every(v => v >= 3 * k - .051 && v <= 6 * k + .051 || v >= 8 * k - .051 && v <= 12 * k + .051);
      say(r.lv === lv && r.s1.length >= 2 && inR(r.s1, 6, 12, 1e-9) && r.s3.length >= 2 && inR(r.s3, 9 * .35, 14 * .35, .002) && r.s5.b1.length >= 1 && b1 && r.s5.b2.length >= 2 && inR(r.s5.b2, 6, 11) && r.s5.b3.length >= 1 && inR(r.s5.b3, 8, 12) && !r.errs.length && !logs.length,
        `live ${lv}: real enemy fire lands with ×${k} damage — Story 1 plate ${JSON.stringify(r.s1)} (6–12 ×${k}) · Story 3 HP ${JSON.stringify(r.s3)} (bot: 9–14 ×.35 ×${k} · escort runs ${r.s3n}) · Story 5 b1 ${JSON.stringify(r.s5.b1)} (3–6 / AA 8–12 ×${k}) · b2 ${JSON.stringify(r.s5.b2)} (6–11 ×${k}) · b3 ${JSON.stringify(r.s5.b3)} (8–12 ×${k})`
        + (r.errs.length || logs.length ? ' ' + JSON.stringify([r.errs, logs.slice(0, 3)]) : ''));
      await p.close();
    }
  }

  // 5) 각본은 어려움에서도 그대로: 스토리 5 면역 (컷신 · K7 · 끝) · 결말 → 끝 카드 · 스토리 3 위험 장면 · 스토리 2 · 4 는 피해 없음
  if (want('safe')) {
    const [p, logs] = await open(UNLOCK('hard'));
    const r = await ev(p, `const o={lv:G.diff.lv};G.story.begin(5);const S5=G.story5,S=S5.S;
      const tryHit=()=>{S.plate=100;S.body=0;const n=S5.D.pl.n;S5.hurt(50);S5.hurt(50,1);return [S.plate,S.body,S5.D.pl.n-n,S.dead];};
      S5.go('tower');run(5);o.tower=[S.mode,...tryHit()];
      S5.bot=true;S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}if(i%200===0)await null;}${STEP}o.k7=[S.mode,...tryHit()];
      let i=0;for(;i<4000&&document.getElementById('end').style.display!=='grid';i++){G.keys.Space=S.beat==='credits';${STEP}if(i%200===0)await null;}G.keys.Space=false;
      o.end=[S.beat,...tryHit(),S5.D.deaths,document.getElementById('end').innerText.replace(/\\s+/g,' ').slice(0,20)];S5.bot=false;G.story.title();
      G.story.begin(3);const S3=G.story3,s3=S3.S;S3.go('call');let mn=100,ths=0,n=0;for(let i=0;i<400&&s3.beat==='call';i++,n++){${STEP}mn=Math.min(mn,S3.me.hp);ths=Math.max(ths,S3.E.filter(e=>e.k==='th'&&!e.P.dead).length);if(i%100===0)await null;}o.danger={hp:mn,dead:s3.dead,th:ths,beat:s3.beat,secs:+(n*.05).toFixed(1)};G.story.title();
      o.s24=[];for(const n of [2,4]){G.story.begin(n);const st=G['story'+n];st.bot=true;for(let i=0;i<600;i++){G.keys.Space=!st.S.walk;${STEP}if(i%200===0)await null;}G.keys.Space=false;o.s24.push([n,st.on,st.S.beat]);/* 스토리 4 는 봇이 600 스텝 안에 끝까지 갈 수 있음 (끝 → 장 넘김 카드) */st.bot=false;G.story.title();}
      o.errs=G.errors.slice();return o;`);
    say(r.lv === 'hard' && r.tower[0] === '' && r.tower[1] === 100 && r.tower[3] === 0 && r.k7[0] === 'k7' && r.k7[1] === 100 && r.k7[3] === 0 && r.end[0] === 'end' && r.end[1] === 100 && r.end[3] === 0 && r.end[5] === 0 && /스토리 5 — 끝/.test(r.end[6])
      && r.danger.hp === 100 && !r.danger.dead && r.danger.th >= 1 && r.s24.every(x => x[2]) && !r.errs.length && !logs.length,
      'safe on 어려움: Story 5 cutscene (tower) · K7 moment · end stay immune, the scripted finale still reaches the end card with no death; Story 3 danger beat (th enemies) never hurts; Stories 2 · 4 run (no player damage path): ' + JSON.stringify(r) + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }

  // 6) 어려움에서도 끝까지: 스토리 1 총격전 (봇 — 피해 감소 없음) · 스토리 5 헬기 문 전투 (봇 — 움직일 수 없는 M134 자리)
  if (want('survive')) {
    let [p, logs] = await open(UNLOCK('hard'), '&lang=ko&bot');
    let r = await ev(p, `const o={lv:G.diff.lv};G.story.start();G.story.go('fight');const F=G.fps;let i=0,deaths=0,wd=0;
      for(;i<30000;i++){if(F.on)F.bot=true;${STEP}if(F.S.dead&&!wd)deaths++;wd=F.S.dead;if(G.story.S.beat==='end'&&!F.on)break;if(i%200===0)await null;}
      Object.assign(o,{secs:+(i*.05).toFixed(0),beat:G.story.S.beat,win:G.story.S.win,kills:F.S.kills,deaths,hits:F.D.ht,errs:G.errors.slice()});return o;`);
    say(r.lv === 'hard' && r.beat === 'end' && r.win === true && r.kills === 50 && !r.errs.length && !logs.length, `survive 어려움 Story 1: the bot (no damage reduction in Story 1) wins the 50-kill fight in ${r.secs} s (${r.deaths} deaths, ${r.hits} hits taken): ` + JSON.stringify(r));
    await p.close();
    [p, logs] = await open(UNLOCK('hard'));
    r = await ev(p, `const o={lv:G.diff.lv};G.story.begin(5);const S5=G.story5,S=S5.S;S5.bot=true;S5.go('b1');let i=0;
      for(;i<40000&&S.beat==='b1';i++){${STEP}if(i%200===0)await null;}
      Object.assign(o,{secs:+(i*.05).toFixed(0),beat:S.beat,deaths:S5.D.deaths,hits:S5.D.pl.n,taken:S5.D.pl.b1,raw:+(S5.D.pl.b1/.3).toFixed(1),sw:S5.D.pl.sw,kills:S5.D.b1.kills,sd:S5.D.b1.sd,errs:G.errors.slice()});return o;`);
    say(r.lv === 'hard' && r.beat !== 'b1' && r.deaths === 0 && r.raw < 400 && !r.errs.length && !logs.length,
      `survive 어려움 Story 5 battle 1 (door M134, the player cannot move): the bot clears it in ${r.secs} s without dying — ${r.hits} hits; a player without the bot's ×.3 would have taken ≈ ${r.raw} plate damage of the 400 (100 + 3 spares): ` + JSON.stringify(r));
    await p.close();
  }

  await b.close();
  console.log(bad ? `=== ${bad} FAILED ===` : '=== ALL PASS ===');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
