// 난이도 검증 (1.06 · CONTRACT v9) — node verify_diff.js [gate | same | scale | live | safe | survive] [--gold] (인자 없으면 전부)
// 표 T 는 늘 게임에서 읽음 (G.diff.T — 숫자를 이 파일에 다시 적지 않음). 모든 페이지는 &ext=0 (1.06 확장 구간은 꺼짐 = 1.05 의 장면 흐름)
// gate: 고르기 Option B — 난이도 줄은 처음 실행부터 (캠페인 칸) · 엔딩 전에는 쉬움 · 보통 (저장된 'hard' = 보통으로 씀 · 저장은 그대로) · 엔딩 뒤에는 셋 다 (망가진 값 = 보통)
//   · set() 은 고를 수 있는 단계만 · 저장 · step(±1) 은 고를 수 있는 단계를 돎 · 주소 ?diff= 는 시험용 고정 (저장소를 읽지도 쓰지도 않음 · 엔딩 전에도 어려움) — 바꾸면 고정이 풀림
// same: 쉬움 = 1.05 의 보통 (비트 단위) — ① T.easy 가 1.05 의 숫자 그대로 + 새 손잡이(flank · nade · sup · rush · rpg)는 모두 0 (fuse 2.5)
//   ② 스토리 1 · 3 · 5 의 피해 · 명중 확률 · 반응 지연 함수(게임이 쓰는 바로 그 함수: G.fps.dif · G.story3.dif · G.story5.dif)를 1.05 의 식과 === 로 (고정 &diff=easy · 저장된 쉬움 둘 다)
//     (반응 지연은 Math.random 을 정해 둔 값으로: 페이지 스크립트보다 먼저 감싼 Math.random 의 대기열 __RQ)
//   ③ 난수 지문 (CONTRACT v8 · 비판 #5): 페이지 시작부터 씨앗을 정한 Math.random 으로, 같은 자리에서 시작한 장면을 정해진 프레임만큼 돌리며
//     Math.random 을 부른 수 · 프레임별 순서 해시(부른 모듈 포함) · 효과(G.fx) · 소리(G.sfx.play) 순서 해시 · 끝난 뒤 사람 전부의 자리 · 자세 해시를 1.05 에서 잰 값(GOLD)과 비교
//     — 스토리 5 2번째 전투 600 프레임 (가만히 있는 플레이어 · 방탄판을 매 프레임 채움) · 스토리 1 총격전 600 프레임 (가만히) · 스토리 1 총격전 2400 프레임 (봇)
//     mod_audio 의 Math.random 은 실제 시간(AudioContext) 따라 불리므로 따로 원래 난수로 (세지 않음) · 그동안 적 폭발물 없음 (G.hazard.list() 늘 비어 있음 · 수류탄 · 박격포 · 로켓 · 폭발 수 0)
//     GOLD 는 b4f30bb(= 0317988) 에서 잰 값 — 2번째 전투 600 · 총격전 600 은 1.05(a00ef5b)의 보통과도 같음 (총격전 2400 은 bc8b1cf 의 시신 치우는 순서 때문에 사람 자리만 다름)
//     --gold: 지문을 출력만 (새 기준을 잴 때 — 1.05 동작을 일부러 바꾼 때만)
// scale: 쉬움 · 보통 · 어려움 = 1.05 값 × 표의 배율 (피해 dmg · 명중 aim · 반응 re — === 비교) · 자기 로켓 피해(스토리 5)는 그대로 · 다른 손잡이도 표 그대로
// live: 세 단계 모두, 실제 적 사격으로 받은 한 발의 피해가 난이도 배율대로 — 스토리 1 총격전 · 스토리 3 호위(봇) · 스토리 5 헬기 문(대공포 포함) · 2번째 · 3번째 전투
//   (총탄만 재므로 새 손잡이 nade · rpg · sup · rush · flank 는 이 시험에서 0 — 폭발물이 같은 프레임에 섞이지 않게)
// safe: 어려움에서도 각본은 그대로 — 스토리 5 컷신 · K7 · 끝(면역) · 결말 → 끝 카드 · 스토리 3 위험 장면(맞지 않음) · 스토리 2 · 4 (피해 없음) 오류 없음
// survive: 어려움에서 봇이 스토리 1 총격전을 끝까지 (ext=0 → 50명에서 끝 · 전사하면 카드의 다시 하기) · 스토리 5 헬기 문 전투(M134 · 움직일 수 없음)는 죽지 않고 · 받은 피해 기록
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const ARGS = process.argv.slice(2), only = ARGS.filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k), GOLDW = ARGS.includes('--gold');
// 1.05 의 숫자 (= 1.06 의 쉬움 — mod_story DT 주석 · CONTRACT v9) · 새 손잡이의 '꺼짐' 값
const OLD105 = { dmg: 1, aim: 1, re: 1, rof: 1, hp: 1, spare: 3, plate: .15, loot: 1, drop: .35, regen: [5, 22], hcd: .7, press: 0, capb: [4, 5, 6], ally: 10, rep: 2.5, hold: 1 };
const OFF = { flank: 0, nade: 0, fuse: 2.5, sup: 0, rush: 0, rpg: 0 };
// 난수 지문 기준 (--gold 로 잰 값 — 0317988 · b4f30bb 에서 같음, s5b2 · s1camp 는 1.05 a00ef5b 의 보통과도 같음): n Math.random 수 · h 프레임별 순서(모듈 포함) · v 효과 · 소리 순서 (fx/sfx 543 · 1732 · 6922번) · s 사람 자리 · 자세 · np 사람 수
const GOLD = {
  s5b2: { n: 1252, h: 'f951c1df', v: 'c77a3f76', s: '9d3ff206', np: 17 },
  s1camp: { n: 2418, h: '8ab08c9f', v: 'edf820d5', s: '2026ec46', np: 22 },
  s1bot: { n: 9474, h: '5b3d5b64', v: '6113f05f', s: '994dd641', np: 29 },
};
// Math.random: 페이지 스크립트보다 먼저 감쌈 (모듈이 읽어 두는 R=Math.random 이 이 함수) — ① 대기열 __RQ 가 있으면 그 값 ② 아니면 씨앗을 정한 난수 (G.rng 와 같은 식 · 페이지마다 같은 순서)
//   ③ 기록 중(__RS.rec(1))에는 부른 모듈을 스택에서 읽어 세고 순서 해시 — mod_audio 는 원래 난수로 (음악 시퀀서가 실제 시간에 따라 부름)
const RNG = `(()=>{const o=Math.random;window.__RQ=[];let s=1906,rec=0;const T={n:0,m:{},h:0,f:0,a:0};
  const nx=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  window.__RS={T,seed(v){s=v|0;},rec(v){rec=v?1:0;if(rec)Object.assign(T,{n:0,m:{},h:0x811c9dc5|0,f:0,a:0});}};
  Math.random=function(){if(__RQ.length)return __RQ.shift();if(!rec)return nx();
    const L=Error.stackTraceLimit;Error.stackTraceLimit=2;const st=new Error().stack;Error.stackTraceLimit=L;
    const ln=String(st).split('\\n')[2]||'',mm=ln.match(/mod_(\\w+)\\.js/),k=mm?mm[1]:/core\\.js/.test(ln)?'core':'x';
    if(k==='audio'){T.a++;return o();}
    T.n++;T.m[k]=(T.m[k]||0)+1;let h=T.h;const q=T.f+k;for(let i=0;i<q.length;i++){h^=q.charCodeAt(i);h=Math.imul(h,16777619);}T.h=h;return nx();};})();`;
const UNLOCK = lv => `try{localStorage.setItem('skw-ending','1');${lv ? `localStorage.setItem('skw-diff',${JSON.stringify(lv)});` : ''}}catch(e){}`;
const STORE = lv => `try{localStorage.setItem('skw-diff',${JSON.stringify(lv)});}catch(e){}`;
const LIB = `const run=n=>{for(let i=0;i<n;i++)${STEP}};const m3=()=>[G.diff.dmg,G.diff.aim,G.diff.re];
  const knobs=lv=>{const t=G.diff.T[lv],bad=[];for(const k in t)if(JSON.stringify(G.diff[k])!==JSON.stringify(t[k]))bad.push(k);return bad;};
  const calm=()=>Object.assign(G.diff,{nade:0,rpg:0,sup:0,rush:0,flank:0});`;
// 지문: 씨앗 · 시계를 정하고 setup → n 프레임 (매 프레임 pre) — 효과 · 소리 호출을 감싸 순서 해시 · 적 폭발물 목록 · 계수 · 끝난 뒤 사람 전부
const TRACE = `const trace=(nf,setup,pre,sum)=>{G.time=100;G.frame=5000;__RS.seed(20061);__RS.rec(1);const T=__RS.T,HZ=G.hazard&&!G.hazard.stub?G.hazard:null,H0=HZ?Object.assign({},HZ.D):{};let hzMax=0,hv=0x811c9dc5|0,nv=0;
  const hadd=(h,q)=>{for(let i=0;i<q.length;i++){h^=q.charCodeAt(i);h=Math.imul(h,16777619);}return h;},wr=[];
  const wrap=(o,k,tag)=>{if(!o||typeof o[k]!=='function')return;const f=o[k];wr.push([o,k,f]);o[k]=function(a){nv++;hv=hadd(hv,T.f+tag+(typeof a==='string'?a:''));return f.apply(this,arguments);};};
  for(const k of ['burst','tracer','trail','emit'])wrap(G.fx,k,k);wrap(G.sfx,'play','sfx');
  try{setup();for(let i=0;i<nf;i++){T.f=i+1;pre();${STEP}if(HZ)hzMax=Math.max(hzMax,HZ.list().length);}}finally{__RS.rec(0);for(const [o,k,f] of wr)o[k]=f;}
  let h=0x811c9dc5|0;for(const P of G.people.list)h=hadd(h,P.kind+':'+P.pose+':'+(P.dead?1:0)+':'+(P.vis===false?0:1)+':'+P.p.map(v=>v.toFixed(4)).join(','));
  const hd={};if(HZ)for(const k of ['nade','shell','rocket','boom','hit'])if((HZ.D[k]|0)!==(H0[k]|0))hd[k]=(HZ.D[k]|0)-(H0[k]|0);
  return {n:T.n,m:Object.fromEntries(Object.entries(T.m).sort()),h:(T.h>>>0).toString(16),v:(hv>>>0).toString(16),nv,s:(h>>>0).toString(16),np:G.people.list.length,aud:T.a,hz:!!HZ,hzMax,hd,sum:sum(),lv:G.diff.lv,pin:G.diff.pinned,errs:G.errors.slice()};};`;

(async () => {
  const PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  let T = null; // G.diff.T (첫 페이지에서 읽음)
  const open = async (init, q = '&lang=ko&desktop') => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.addInitScript(RNG + (init || ''));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&ext=0&mods=${MODS}${q}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    await p.evaluate(`(()=>{for(let i=0;i<3;i++)${STEP}})()`);
    if (!T) T = await p.evaluate(() => G.diff && G.diff.T ? JSON.parse(JSON.stringify(G.diff.T)) : null);
    return [p, logs];
  };
  const ev = (p, body) => p.evaluate(`(async()=>{${LIB}${body}})()`);
  const M3 = lv => [T[lv].dmg, T[lv].aim, T[lv].re];

  // 1) 문 (Option B): 엔딩 전 = 쉬움 · 보통 (저장된 hard 는 보통으로) · 엔딩 뒤 = 셋 다 · ?diff= 고정
  if (want('gate')) {
    const cases = [ // [이름, 초기화, 주소, 기대 단계, 엔딩을 봄, 고정]
      ['fresh', '', '', 'normal', false, false], ['stored-hard', STORE('hard'), '', 'normal', false, false], ['stored-easy', STORE('easy'), '', 'easy', false, false], ['stored-junk', STORE('insane'), '', 'normal', false, false],
      ['unlocked', UNLOCK(''), '', 'normal', true, false], ['unlocked-hard', UNLOCK('hard'), '', 'hard', true, false], ['unlocked-easy', UNLOCK('easy'), '', 'easy', true, false], ['unlocked-junk', UNLOCK('insane'), '', 'normal', true, false],
      ['pin-hard-locked', STORE('easy'), '&diff=hard', 'hard', false, true], ['pin-easy-unlocked', UNLOCK('hard'), '&diff=easy', 'easy', true, true], ['pin-junk', STORE('easy'), '&diff=insane', 'easy', false, false]];
    const out = [];
    for (const [k, init, q, exp, unl, pin] of cases) {
      const [p, logs] = await open(init, '&lang=ko&desktop' + q);
      const r = await ev(p, `const L=()=>localStorage.getItem('skw-diff'),o={lv:G.diff.lv,m:m3(),kb:knobs(G.diff.lv),on:G.diff.on,hok:G.diff.hardOK,pin:G.diff.pinned,ls0:L()};
        document.querySelector('#ov .sg').click();const df=document.querySelector('#ov .sp .df');o.df=!!df&&df.style.display!=='none'&&getComputedStyle(df).visibility!=='hidden';o.dv=(document.querySelector('#ov .df b')||{}).textContent;document.querySelector('#ov .sp .bk').click();
        G.diff.set('hard');o.setH=[G.diff.lv,L(),G.diff.pinned];G.diff.set('bogus');o.bogus=G.diff.lv;G.diff.set('easy');o.setE=[G.diff.lv,L(),G.diff.pinned,knobs('easy').length];
        G.diff.step(1);o.st1=G.diff.lv;G.diff.step(1);o.st2=G.diff.lv;G.diff.step(-1);o.st3=G.diff.lv;o.errs=G.errors.slice();return o;`);
      const storedNow = init.includes("'skw-diff'") ? (init.match(/'skw-diff',"(\w+)"/) || [])[1] : null;
      const ok = r.lv === exp && r.m.join() === M3(exp).join() && !r.kb.length && r.on === true && r.hok === unl && r.pin === pin && r.ls0 === (storedNow || null) && r.df && r.dv === { easy: '쉬움', normal: '보통', hard: '어려움' }[exp]
        && r.setH[0] === (unl ? 'hard' : exp) && (unl ? r.setH[1] === 'hard' && !r.setH[2] : r.setH[1] === r.ls0 && r.setH[2] === pin) && r.bogus === r.setH[0]
        && r.setE[0] === 'easy' && r.setE[1] === 'easy' && !r.setE[2] && !r.setE[3] && r.st1 === 'normal' && r.st2 === (unl ? 'hard' : 'easy') && r.st3 === 'normal' && !r.errs.length && !logs.length;
      out.push({ ...r, k, ok, exp, logs: logs.slice(0, 2) });
      await p.close();
    }
    say(out.every(c => c.ok), 'gate (Option B): 난이도 row in the Single panel from the first launch · before the ending 쉬움 / 보통 only (a stored hard plays as 보통, storage kept; set(hard) refused) · after the ending all three (junk = 보통) · set() saves skw-diff · step() cycles the selectable levels · ?diff= pins without touching storage (hard allowed before the ending) and set() unpins · every knob = G.diff.T[lv]: '
      + JSON.stringify(out.map(c => [c.k, c.ok ? 'ok' : 'BAD', c.lv, c.pin, c.ls0, c.df, c.setH, c.setE, c.st1, c.st2, c.kb, c.errs, c.logs])));
  }

  // 2) 쉬움 = 1.05 의 보통 (비트 단위)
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
    // ① 표: 쉬움 = 1.05 의 숫자 + 새 손잡이 꺼짐 · ② 식 (고정 · 저장된 쉬움)
    for (const [k, init, q] of [['pinned ?diff=easy', '', '&diff=easy'], ['stored 쉬움, ending not seen', STORE('easy'), '']]) {
      const [p, logs] = await open(init, '&lang=ko&desktop' + q);
      const r = await ev(p, `const lv0={lv:G.diff.lv,m:m3(),pin:G.diff.pinned,kb:knobs('easy'),easy:G.diff.T.easy};` + SAME.replace('return o;', 'o.lv0=lv0;return o;'));
      const s1 = r.s1, s3 = r.s3, s5 = r.s5, E = r.lv0.easy, tab = Object.keys(OLD105).filter(x => JSON.stringify(E[x]) !== JSON.stringify(OLD105[x])).concat(Object.keys(OFF).filter(x => E[x] !== OFF[x]));
      say(r.lv0.lv === 'easy' && r.lv0.pin === !!q && !r.lv0.kb.length && !tab.length && r.lv0.m.join() === '1,1,1' && s1.on && eqAll(s1.p) && eqAll(s1.h) && eqAll(s1.r) && eqAll(s3.p) && eqAll(s3.h) && eqAll(s3.r) && s5.mode === 'foot' && eqAll(s5.p1) && eqAll(s5.p2) && s5.aa[0] === s5.aa[1] && eqAll(s5.h) && eqAll(s5.r)
        && !r.errs.length && !logs.length,
        `same (${k}): 쉬움 = the 1.05 table (${Object.keys(OLD105).length} numbers) with every new knob off (flank · nade · sup · rush · rpg 0, fuse 2.5) and bit-identical to the old formulas — Story 1 hit chance ×${s1.p.length} · plate damage ×${s1.h.length} · reaction ×${s1.r.length}, Story 3 hit chance (player .3 / bot .18) · HP damage · reaction, Story 5 b1 p1 ×${s5.p1.length} · AA .35 · b2/b3 p2 ×${s5.p2.length} · plate damage (bot, own rocket) · reaction: `
        + JSON.stringify({ lv0: { lv: r.lv0.lv, pin: r.lv0.pin, m: r.lv0.m, kb: r.lv0.kb }, table: tab.length ? tab.map(x => [x, E[x]]) : 'ok', s1h: s1.h, s3h: s3.h, s5h: s5.h, s1r: s1.r, s5r: s5.r, bad: [...s1.p, ...s5.p1, ...s5.p2].filter(([a, b]) => a !== b).slice(0, 3), errs: r.errs, logs: logs.slice(0, 2) }));
      await p.close();
    }
    // ③ 난수 지문: 새 페이지마다 (페이지 시작부터 같은 씨앗) — 고정 쉬움 · ext=0 (b4f30bb 처럼 저장된 쉬움도 같이 적어 둠: 고정이 이김)
    const TR = [
      ['s5b2', 600, `G.story.begin(5);G.story5.go('b2');`, `const S=G.story5.S;S.plate=100;S.body=0;S.spare=3;S.dead=0;`, `const S=G.story5.S;return {beat:S.beat,mode:S.mode,kills:S.b2&&S.b2.kills,spawned:S.b2&&S.b2.n,plate:S.plate};`, 'Story 5 battle 2, camping player'],
      ['s1camp', 600, `G.story.go('fight');`, `const S=G.fps.S;S.plate=100;S.body=0;S.spare=3;`, `const F=G.fps;return {beat:G.story.S.beat,on:F.on,kills:F.S.kills,hits:F.D&&F.D.ht};`, 'Story 1 fight, camping player'],
      ['s1bot', 2400, `G.story.go('fight');G.fps.bot=true;`, `const S=G.fps.S;S.plate=100;S.body=0;S.spare=3;`, `const F=G.fps;return {beat:G.story.S.beat,on:F.on,kills:F.S.kills,hits:F.D&&F.D.ht};`, 'Story 1 fight, bot'],
    ];
    const got = {};
    for (const [k, nf, setup, pre, sum, what] of TR) {
      const [p, logs] = await open(STORE('easy'), '&lang=ko&desktop&diff=easy');
      const r = await ev(p, `${TRACE}return trace(${nf},()=>{${setup}},()=>{${pre}},()=>{${sum}});`);
      got[k] = { n: r.n, h: r.h, v: r.v, s: r.s, np: r.np };
      const g = GOLD[k], diff = g ? Object.keys(g).filter(x => g[x] != null && g[x] !== r[x]) : ['no gold'];
      const hzOk = r.hz && r.hzMax === 0 && !Object.keys(r.hd).length;
      if (GOLDW) console.log(`GOLD ${k}: ${JSON.stringify(got[k])}  (m ${JSON.stringify(r.m)} · fx/sfx ${r.nv} · audio ${r.aud} · ${JSON.stringify(r.sum)})`);
      else say(r.lv === 'easy' && !diff.length && hzOk && !r.errs.length && !logs.length,
        `same rng ${k} (${what}, ${nf} frames, 쉬움 · ext=0): Math.random calls ${r.n} · per-frame order ${r.h} · fx/sfx order ${r.v} (${r.nv}) · people ${r.np} at ${r.s} = 1.05 (b4f30bb) fingerprint${diff.length ? ' — DIFFERS in ' + diff.join(',') + ' (gold ' + JSON.stringify(g) + ')' : ''} · enemy explosives none (G.hazard list max ${r.hzMax}, counters ${JSON.stringify(r.hd)}${r.hz ? '' : ', G.hazard MISSING'}): `
        + JSON.stringify({ m: r.m, sum: r.sum, lv: r.lv, pin: r.pin, errs: r.errs.slice(0, 3), logs: logs.slice(0, 3) }));
      await p.close();
    }
    if (GOLDW) console.log('GOLD = ' + JSON.stringify(got));
  }

  // 3) 쉬움 · 보통 · 어려움 = 1.05 값 × 배율 (같은 순서로 곱한 값과 ===) · 자기 로켓은 그대로 · 바꾸면 바로 (같은 페이지에서 set)
  if (want('scale')) {
    const [p, logs] = await open(UNLOCK('normal'));
    const r = await ev(p, `const out={};
      for(const lv of ['easy','hard','normal']){G.diff.set(lv);const k=G.diff,o=out[lv]={lv:k.lv,m:m3(),kb:knobs(lv),s1:{},s3:{},s5:{}};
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
    for (const lv of ['easy', 'normal', 'hard']) {
      const o = r[lv], t = T[lv], all = [...o.s1.p, ...o.s1.h, ...o.s1.r, ...o.s3.p, ...o.s3.h, ...o.s3.r, ...o.s5.p1, ...o.s5.aa, ...o.s5.p2, ...o.s5.h, ...o.s5.self, ...o.s5.r];
      say(o.lv === lv && o.m.join() === M3(lv).join() && !o.kb.length && eqAll(all) && (lv === 'easy') === (o.s1.h[0][0] === 94) && !r.errs.length && !logs.length,
        `scale ${lv} (dmg ×${t.dmg} · aim ×${t.aim} · re ×${t.re}, every knob = G.diff.T.${lv}): Story 1 hit chance / plate damage / reaction, Story 3 hit chance (player · bot) / HP damage / reaction, Story 5 p1 · AA · p2 / plate damage / reaction = 1.05 value × factor (${all.length} values, ===) · own rocket damage unscaled: `
        + JSON.stringify({ s1h: o.s1.h, s3h: o.s3.h, s5h: o.s5.h, self: o.s5.self, s1p: o.s1.p[0], s5aa: o.s5.aa[0], kb: o.kb, bad: all.filter(([a, b]) => a !== b).slice(0, 4) }));
    }
    await p.close();
  }

  // 4) 실제 적 사격: 한 발의 피해 = 기본 범위 × dmg (스토리 1 6~12 · 3 9~14 × 봇 .35 · 5 헬기 문 보병 3~6 / 대공포 8~12 · 2번째 6~11 · 3번째 8~12) — 방탄판 · HP 를 매 프레임 채워 죽지 않게
  //    총탄만 잼: 새 손잡이(수류탄 · RPG · 제압 · 돌진 · 측면)는 0 (calm) — 폭발 피해가 같은 프레임에 섞이지 않게
  if (want('live')) {
    for (const lv of ['hard', 'normal', 'easy']) {
      const [p, logs] = await open(UNLOCK(lv));
      const r = await ev(p, `calm();const o={lv:G.diff.lv,dmg:G.diff.dmg};
        // 스토리 1: 서 있는 플레이어 (봇 아님) · 맞은 프레임의 방탄판 감소
        G.story.go('fight');run(2);const F=G.fps,S1=F.S;o.s1=[];for(let i=0;i<2400&&o.s1.length<4;i++){S1.plate=100;S1.body=0;S1.spare=3;const h0=F.D.ht;${STEP}if(F.D.ht===h0+1)o.s1.push(+(100-S1.plate).toFixed(3));if(i%100===0)await null;}
        // 스토리 3: 호위 (봇 — 피해 .35) · 맞은 프레임의 HP 감소. 호위 한 번에 맞는 수가 운에 따라 0~4 발이라 두 발이 안 되면 호위를 처음부터 다시 (세 번까지 · 판정은 그대로)
        G.story.begin(3);calm();const S3=G.story3,s3=S3.S;S3.bot=true;o.s3=[];o.s3n=0;for(;o.s3n<3&&o.s3.length<2;o.s3n++){S3.go('escort');for(let i=0;i<4000&&o.s3.length<4&&!['office','ambush','shot','end'].includes(s3.beat);i++){G.keys.Space=!s3.walk;S3.me.hp=100;s3.dead=0;const t0=S3.me.ht;${STEP}if(S3.me.ht!==t0)o.s3.push(+(100-S3.me.hp).toFixed(3));if(i%100===0)await null;}}G.keys.Space=false;S3.bot=false;
        // 스토리 5: 헬기 문 (서 있는 사수) · 2번째 · 3번째 전투 (서 있는 플레이어 · 3번째는 문간) — D.pl 의 한 발 기록
        G.story.title();G.story.begin(5);const S5=G.story5,S=S5.S,D=S5.D.pl;o.s5={};
        for(const [bt,max] of [['b1',3600],['b2',2400],['b3',2400]]){calm();S5.go(bt);run(2);const L=o.s5[bt]=[];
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
      o.hz=G.hazard&&G.hazard.list?G.hazard.list().length:0;o.errs=G.errors.slice();return o;`);
    say(r.lv === 'hard' && r.tower[0] === '' && r.tower[1] === 100 && r.tower[3] === 0 && r.k7[0] === 'k7' && r.k7[1] === 100 && r.k7[3] === 0 && r.end[0] === 'end' && r.end[1] === 100 && r.end[3] === 0 && r.end[5] === 0 && /스토리 5 — 끝/.test(r.end[6])
      && r.danger.hp === 100 && !r.danger.dead && r.danger.th >= 1 && r.s24.every(x => x[2]) && !r.hz && !r.errs.length && !logs.length,
      'safe on 어려움: Story 5 cutscene (tower) · K7 moment · end stay immune, the scripted finale still reaches the end card with no death; Story 3 danger beat (th enemies) never hurts; Stories 2 · 4 run (no player damage path); no enemy explosive left at the title: ' + JSON.stringify(r) + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }

  // 6) 어려움에서도 끝까지: 스토리 1 총격전 (봇 — 피해 감소 없음 · ext=0 이라 50명에서 끝 · 예비 방탄판이 없어 전사하면 카드의 다시 하기를 누름) · 스토리 5 헬기 문 전투 (봇 — 움직일 수 없는 M134 자리 · 죽지 않음)
  if (want('survive')) {
    let [p, logs] = await open(UNLOCK('hard'), '&lang=ko&bot');
    let r = await ev(p, `const o={lv:G.diff.lv};G.story.start();G.story.go('fight');const F=G.fps;let i=0,deaths=0,wd=0,retry=0;
      for(;i<36000;i++){if(F.on)F.bot=true;${STEP}if(F.S.dead&&!wd)deaths++;wd=F.S.dead;
        if(F.S.dead&&i%20===0){const c=document.getElementById('fd'),bt=c&&c.style.display==='grid'&&c.querySelector('button:not(.t):not(.dn)');if(bt){bt.click();retry++;}}
        if(G.story.S.beat==='end'&&!F.on)break;if(i%200===0)await null;}
      Object.assign(o,{secs:+(i*.05).toFixed(0),beat:G.story.S.beat,win:G.story.S.win,kills:F.S.kills,deaths,retry,hits:F.D.ht,hz:G.hazard&&G.hazard.D?{nade:G.hazard.D.nade,rocket:G.hazard.D.rocket,hit:G.hazard.D.hit}:null,errs:G.errors.slice()});return o;`);
    say(r.lv === 'hard' && r.beat === 'end' && r.win === true && r.kills === 50 && !r.errs.length && !logs.length, `survive 어려움 Story 1 (ext=0): the bot (no damage reduction in Story 1) wins the 50-kill fight in ${r.secs} s (${r.deaths} deaths, ${r.retry} card retries, ${r.hits} hits taken, enemy explosives ${JSON.stringify(r.hz)}): ` + JSON.stringify(r));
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
