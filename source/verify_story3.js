// 스토리 3 확장 검증 (1.06 · WP-D · 계획 §7.3) — NODE_PATH=$(npm root -g) node verify_story3.js [phases | full | cp | ko | en | low] (인자 없으면 전부)
//   phases: go('escort') + 봇 → 단계 rear → esc1 이상 (2400 걸음 안) · ?ext=0 이면 1.05 그대로 (단계 · 체크포인트 없음)
//           + 대본으로 돌아감 (비평 #7): xwin() 으로 rear → esc1 → hall → 관문 → '@escort2' 대사 (기존 34 · 35 줄) → stairs → esc2 → c2 → '@office' (arrive · 관문 office)
//   cp:     이어하기 {beat:'escort', d:{ph:'hall'}} → hall 에서 (대사 0 · 목소리 0) · 망가진 체크포인트 → 처음부터 · 전사 → 다시 하기 = 같은 단계 (단검 6 · 체력 100)
//           · 캠페인 실행(play)만 'skw-cp' 에 씀 · 단계가 바뀌면 체크포인트 알림
//   ko:     고혁명 체력 → '실패' 카드 (고혁명이 쓰러졌다) · 다시 하기 · 리충성 전사 카드 글자 복귀 · 같은 단계 3번째 → '난이도 낮추기' (dhelp) · 회복 (6초 뒤 초당 8)
//   en:     영어 — 목표 줄 · 공세 수 · 고혁명 막대 · 실패 카드에 한글 없음, G.i18n.miss 에 새 글자 없음
//   low:    LOW 에서 1.06 적 동시 ≤ 5 · 시신 ≤ 6 · 인원 ≤ 40 (phases 의 봇 진행에서 잼)
//   모두: G.errors · 콘솔 오류 없음. 대략 3~5분 (SwiftShader · q=LOW · 화면 그리기 없이 update 만 돌림)
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,palace,story3,story,voice,touch,en3,enui';
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people&&G.mods.people.prepare&&G.mods.people.prepare();}`;
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = k => !only.length || only.includes(k);
// 쪽 안 공용: step(n, stop?) — 매 걸음 대사 줄(S.line 이 말하는 줄) · #dl 이 보인 횟수 · 목소리 호출 · 단계 변화를 셈
const LIB = `const S3=G.story3,S=S3.S,X=S3.X,SC=S3.SC,me=S3.me,kn=S3.kn,E=S3.E;
  window.__vs=window.__vs||(()=>{const a=[];if(G.voice&&G.voice.say){const o=G.voice.say;G.voice.say=function(k){a.push(k);return o.apply(this,arguments);};}return a;})();
  const spoken=i=>i>=0&&i<SC.length&&!['@','!','?'].includes(SC[i][0]);
  const T={lines:[],dl:0,ph:[],vs:0};let pl=-1,pd='',pp=S3.ph;
  const reset=()=>{T.lines=[];T.dl=0;T.ph=[];T.vs=window.__vs.length;pl=S.line;pd=document.getElementById('dl').innerHTML;pp=S3.ph;};
  const watch=()=>{if(S.line!==pl){pl=S.line;spoken(pl)&&T.lines.push(pl);}const d=document.getElementById('dl');if(d&&d.style.opacity==='1'&&d.innerHTML!==pd){pd=d.innerHTML;T.dl++;}if(S3.ph!==pp){pp=S3.ph;T.ph.push(pp);}};
  const step=(n,f)=>{for(let i=0;i<n;i++){${STEP};watch();if(f&&f(i))return i+1;}return n;};
  const vsN=()=>window.__vs.length-T.vs;
  const KO=/[가-힣ㄱ-ㆎ]/;`;

(async () => {
  const t0 = Date.now();
  const PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async q => {
    const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }), p = await ctx.newPage(), logs = [];
    p.on('console', m => m.type() === 'error' && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200)));
    p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&mods=${MODS}${q}`);
    await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 240000 });
    return [p, logs, ctx];
  };
  const errs = async (p, logs, tag) => { const g = await p.evaluate(() => G.errors.slice()); say(!g.length && !logs.length, `${tag}: G.errors ${JSON.stringify(g.slice(0, 3))} · console ${JSON.stringify(logs.slice(0, 3))}`); };

  if (want('phases') || want('full') || want('cp') || want('ko') || want('low')) {
    const [p, logs] = await open('&lang=ko');
    console.log(`loaded in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    const base = await p.evaluate(`(()=>{${LIB};return {X:typeof S3.xwin,XB:S3.XBEATS,PH:S3.PH3,lv:G.Q.level,diff:G.diff.lv,hz:!!G.hazard&&!G.hazard.stub};})()`);
    say(base.X === 'function' && JSON.stringify(base.PH) === JSON.stringify(['rear', 'esc1', 'hall', 'stairs', 'esc2', 'c2']) && Array.isArray(base.XB) && !base.XB.length && base.lv === 0, `hooks: PH3 ${base.PH.join(' ')} · XBEATS [] (no new beats) · LOW level ${base.lv} · diff ${base.diff} · hazard ${base.hz}`);

    if (want('phases') || want('low')) {
      // 봇: go('escort') → 대사 2줄 (기존) → fight1 → rear → esc1 …
      const r = await p.evaluate(`(()=>{${LIB};
        G.story.begin(3);S3.go('escort');S3.bot=true;reset();
        const o={maxA:0,maxD:0,maxP:0,minK:100,deaths:0,kfall:0,kills0:S.kills,sp:0};let dead=0;
        const n=step(2400,i=>{
          const a=E.filter(e=>e.x&&!e.P.dead).length,d=E.filter(e=>e.P.dead).length;o.maxA=Math.max(o.maxA,a);if(X.ph)o.maxD=Math.max(o.maxD,d);o.maxP=Math.max(o.maxP,G.people.list.length);
          if(X.cfg&&X.cfg.kh)o.minK=Math.min(o.minK,S.khp);
          if(S.dead&&!dead){o.deaths++;if(X.down)o.kfall++;}dead=S.dead;
          return T.ph.includes('hall')&&i>1600;
        });
        o.steps=n;o.ph=T.ph;o.lines=T.lines;o.kills=S.kills-o.kills0;o.cur=S3.ph;o.beat=S.beat;o.cpm=G.story.cpm;o.errs=G.errors.slice();
        S3.bot=false;return o;})()`);
      if (want('phases')) {
        const iE = r.ph.indexOf('esc1');
        say(r.ph[0] === 'rear' && iE > 0, `bot from go('escort'): phases ${r.ph.join(' → ')} (${r.steps} steps · kills ${r.kills} · deaths ${r.deaths} (Ko fell ${r.kfall}) · now ${r.cur}/${r.beat})`);
        say(JSON.stringify(r.lines) === '[29,30]', `only the existing escort lines were spoken (S.line ${JSON.stringify(r.lines)})`);
        say(r.cpm && r.cpm.n === 3 && r.cpm.beat === 'escort' && r.cpm.d && PH(r.cpm.d.ph) && !r.cpm.camp, `checkpoint in memory only (test hook): ${JSON.stringify(r.cpm)}`);
        console.log(`INFO Ko HP min ${r.minK.toFixed(1)} during holds (enemies shooting Ko)`);
      }
      if (want('low')) say(r.maxA <= 5 && r.maxD <= 6 && r.maxP <= 40, `LOW caps: 1.06 enemies alive max ${r.maxA} (≤ 5) · corpses in holds max ${r.maxD} (≤ 6) · people max ${r.maxP} (≤ 40)`);
    }
    if (want('full')) {
      // 봇으로 두 구간 전부 (go('escort') → '@office'): 단계별 시간 · 전사 · 고혁명 최저 체력 — 막힘(soft-lock) 없는지
      const f = await p.evaluate(`(()=>{${LIB};
        G.story.begin(3);S3.go('escort');S3.bot=true;reset();const o={t:{},k:{},deaths:0,kfall:0};let ph=null,t0=0,dead=0;
        const n=step(24000,()=>{
          if(S3.ph!==ph){if(ph)o.t[ph]=(o.t[ph]||0)+ +(S.t-t0).toFixed(1);ph=S3.ph;t0=S.t;}
          if(X.cfg&&X.cfg.kh)o.k[X.ph]=Math.min(o.k[X.ph]??100,+S.khp.toFixed(1));
          if(S.dead&&!dead){o.deaths++;if(X.down)o.kfall++;}dead=S.dead;
          return S.beat==='office'&&S.g==='office';});
        o.n=n;o.ph=T.ph.filter(Boolean);o.beat=S.beat;o.lines=T.lines;S3.bot=false;return o;})()`);
      say(f.beat === 'office' && ['rear', 'esc1', 'hall', 'stairs', 'esc2', 'c2'].every(x => f.ph.includes(x)), `full bot run reaches '@office': ${f.n} steps · phases ${f.ph.join(' ')} · seconds ${JSON.stringify(f.t)} · deaths ${f.deaths} (Ko fell ${f.kfall}) · Ko HP min ${JSON.stringify(f.k)} · lines ${JSON.stringify(f.lines)}`);
    }
    if (want('phases')) {
      // ?ext=0 → 1.05: fight1 은 호위 웨이브 그대로, 단계 · 체크포인트 없음
      const z = await p.evaluate(`(()=>{${LIB};G.params.set('ext','0');G.story.cpClear();
        S3.go('escort');reset();step(260);const o={ph:S3.ph,fight:S.fight,waves:Object.keys(S.waves).length,E:E.length,cpm:G.story.cpm,lines:T.lines.slice(),i:S.i,ki:S.ki};
        S3.go('escort',{cp:{ph:'hall'}});o.r=S.i;o.rb=S.beat;step(2);o.rph=S3.ph;
        G.params.delete('ext');return o;})()`);
      say(z.ph === null && z.fight === 1 && z.waves + z.E > 0 && z.cpm === null && JSON.stringify(z.lines) === '[29,30]' && z.i === 32 && z.rph === null && z.r === 28, `ext=0: 1.05 escort ${JSON.stringify(z)} (fight ${z.fight}, waves left ${z.waves}, enemies ${z.E}, gate S.i ${z.i}, no phase, no checkpoint; go(…,{cp}) ignored → S.i ${z.r} ${z.rb})`);
      // 대본으로 돌아감 (비평 #7): 모든 단계를 xwin 으로 끝내며 다음 대본 줄 · 장면이 시작되는지
      const h = await p.evaluate(`(()=>{${LIB};
        S3.go('escort',{cp:{ph:'rear'}});reset();step(3);const o={start:[S.beat,S.i,S3.ph],seq:[],lines:[]};
        const win=(want,max)=>{const ok=S3.xwin();const n=step(max,()=>S3.ph===want||want==='office'&&S.beat==='office'&&S.g==='office');o.seq.push([want,ok,n,S3.ph,S.beat,S.i]);return n<max||S3.ph===want;};
        o.ok=[win('esc1',5),win('hall',5)];
        o.ok.push(win('stairs',900));// hall 끝 → 관문 → '@escort2' (기존 대사 34 · 35) → fight2 → stairs
        o.e2=[S.beat,S.i];o.cpm2=G.story.cpm;
        o.ok.push(win('esc2',5),win('c2',5),win('office',200));
        o.end=[S.beat,S.i,S.g,S.fight,S3.ph,S.segDone];o.lines=T.lines;o.dl=T.dl;o.vs=vsN();return o;})()`);
      say(h.start[0] === 'escort' && h.start[1] === 32 && h.start[2] === 'rear', `resume rear: beat ${h.start[0]}, S.i ${h.start[1]} (the '?seg' gate after '!fight1'), phase ${h.start[2]}`);
      say(h.ok.every(Boolean) && h.e2[0] === 'escort2' && h.cpm2 && h.cpm2.beat === 'escort2' && h.cpm2.d.ph === 'stairs', `hand-back chain rear→esc1→hall→[gate, '@escort2' lines]→stairs→esc2→c2→'@office': ${h.seq.map(s => s[0] + (s[3] === s[0] || s[4] === s[0] ? '✓' : '✗') + '/' + s[2]).join(' ')}`);
      say(h.end[0] === 'office' && h.end[2] === 'office' && h.end[3] === 0 && h.end[4] === null, `c2 ends → script resumes: beat ${h.end[0]}, S.i ${h.end[1]}, gate ${h.end[2]} (arrive ran: fight ${h.end[3]})`);
      say(JSON.stringify(h.lines) === '[34,35]' && h.vs <= 2, `only the existing '@escort2' lines played between the segments (S.line ${JSON.stringify(h.lines)}, #dl ${h.dl}, voice ${h.vs})`);
    }
    if (want('cp')) {
      const c = await p.evaluate(`(()=>{${LIB};
        const o={};G.story.begin(3,{beat:'escort',d:{ph:'hall'}});reset();step(30);
        o.a=[S.beat,S.i,S3.ph,S.khp,kn.n,me.hp,document.getElementById('s3o').textContent,getComputedStyle(document.getElementById('s3xw')).display,document.getElementById('s3w').textContent];
        o.al=[T.lines.length,T.dl,vsN()];o.ko=[+(Math.hypot(S3.W.ko.p[0]-19,S3.W.ko.p[2]-37.5)).toFixed(2),+(Math.hypot(me.p[0]-S3.W.ko.p[0],me.p[2]-S3.W.ko.p[2])).toFixed(2)];
        o.junk=[[{beat:'escort',d:{ph:'zzz'}}],[{beat:'office',d:{ph:'hall'}}],[{beat:'escort2',d:{ph:'hall'}}],[{beat:'escort',d:[1]}],[{beat:'escort'}],['x']].map(a=>{G.story.begin(3,...a);step(1);return S.beat+'/'+S3.ph;});
        // 전사 → 다시 하기 = 같은 단계
        G.story.begin(3,{beat:'escort2',d:{ph:'c2'}});step(40);kn.n=2;S3.dif.hurt(1000);step(2);reset();
        const fd=document.getElementById('s3d');o.d=[S.dead,fd.style.display,fd.querySelector('b').textContent];
        fd.querySelector('button').click();step(3);
        o.r=[S.dead,fd.style.display,S3.ph,S.beat,S.i,kn.n,me.hp,S.khp,E.filter(e=>e.P.dead).length,T.lines.length,vsN()];
        // 캠페인(play)만 저장소에 · 단계가 바뀌면 알림
        G.story.cpClear();G.story.play(3,{beat:'escort',d:{ph:'esc1'}});step(3);
        const rd=()=>{try{return JSON.parse(localStorage.getItem('skw-cp'));}catch(e){return null;}};
        o.p1=[G.story.camp,S3.ph,rd(),document.getElementById('cpt')&&document.getElementById('cpt').classList.contains('on')];
        S3.xwin();step(2);o.p2=[S3.ph,rd(),document.getElementById('cpt')&&document.getElementById('cpt').classList.contains('on'),JSON.stringify(G.story.cpGet(3))];
        G.story.title();o.p3=[G.story.camp,S3.on];G.story.cpClear();G.story.save(0);
        return o;})()`);
      say(c.a[0] === 'escort' && c.a[1] === 32 && c.a[2] === 'hall' && c.a[3] === 100 && c.a[4] === 6 && c.a[5] === 100 && /고혁명을 엄호하라/.test(c.a[6]) && c.a[7] === 'flex' && /^공세 \d+ \/ 7$/.test(c.a[8]), `resume {escort, hall}: ${JSON.stringify(c.a)} · Ko ${c.ko[0]} m from path[7], player ${c.ko[1]} m behind`);
      say(c.al[0] === 0 && c.al[1] === 0 && c.al[2] === 0, `resume plays no line (S.line spoken ${c.al[0]}, #dl ${c.al[1]}, voice ${c.al[2]})`);
      say(c.junk.every(j => j === 'meet/null'), `junk / wrong-segment checkpoints start from the beginning: ${c.junk.join(' ')}`);
      say(c.d[0] === 1 && c.d[1] === 'grid' && c.d[2] === '전사' && c.r[0] === 0 && c.r[1] === 'none' && c.r[2] === 'c2' && c.r[3] === 'escort2' && c.r[4] === 37 && c.r[5] === 6 && c.r[6] === 100 && c.r[7] === 100 && c.r[8] === 0 && c.r[9] === 0 && c.r[10] === 0, `death in c2 → 다시 하기 → c2 again: ${JSON.stringify(c.d)} → ${JSON.stringify(c.r)}`);
      say(c.p1[0] === 3 && c.p1[1] === 'esc1' && c.p1[2] && c.p1[2].v === 1 && c.p1[2].n === 3 && c.p1[2].beat === 'escort' && c.p1[2].d.ph === 'esc1' && !c.p1[3] && c.p2[0] === 'hall' && c.p2[1].d.ph === 'hall' && c.p2[2] && c.p2[3] === '{"beat":"escort","d":{"ph":"hall"}}' && c.p3[0] === 0, `campaign run writes skw-cp (resume esc1: no toast ${!c.p1[3]}) → hall: ${JSON.stringify(c.p2[1])} toast ${c.p2[2]} · title() ends camp ${c.p3[0]}`);
    }
    if (want('ko')) {
      const k = await p.evaluate(`(()=>{${LIB};
        G.diff.set('normal');for(const key in G.story.DH) delete G.story.DH[key];
        const o={};G.story.begin(3,{beat:'escort',d:{ph:'hall'}});step(5);
        const fd=document.getElementById('s3d'),card=()=>[S.dead,fd.style.display,fd.querySelector('b').textContent,fd.querySelector('small').textContent,!!(fd.querySelector('button.dn')&&fd.querySelector('button.dn').style.display!=='none')];
        for(const e of E) if(!e.P.dead){e.P.dead=true;e.P.hp=0;}X.q.length=0;S.khp=100;S3.koHurt(10);o.h=[+S.khp.toFixed(1)];step(20);o.h.push(+S.khp.toFixed(1));X.kht=X.t-10;step(20);o.h.push(+S.khp.toFixed(1));
        S3.koHurt(200);step(2);o.c1=card();o.ko=[S3.W.ko.pose,X.down,G.story.DH['3:1:hall']];
        fd.querySelector('button').click();step(3);o.r1=[S.dead,S3.ph,S.khp,S3.W.ko.pose,X.down];
        S3.dif.hurt(1000);step(2);o.c2=card();fd.querySelector('button').click();step(3);
        S3.koHurt(200);step(2);o.c3=card();o.n3=G.story.DH['3:1:hall'];
        fd.querySelector('button.dn').click();step(3);o.r3=[S.dead,S3.ph,G.diff.lv,fd.style.display];
        G.diff.set('normal');return o;})()`);
      say(k.h[0] === 90 && k.h[1] === 90 && k.h[2] > 90 && k.h[2] <= 100, `Ko HP: hit 10 → ${k.h[0]}, 1 s later ${k.h[1]} (no regen before 6 s), after 6 s +1 s → ${k.h[2]} (8/s)`);
      say(k.c1[0] === 1 && k.c1[1] === 'grid' && k.c1[2] === '실패' && k.c1[3] === '고혁명이 쓰러졌다' && !k.c1[4] && k.ko[0] === 'dead' && k.ko[2] === 1, `Ko falls → card ${JSON.stringify(k.c1.slice(1, 4))} · Ko pose ${k.ko[0]} · dhelp count ${k.ko[2]}`);
      say(k.r1[0] === 0 && k.r1[1] === 'hall' && k.r1[2] === 100 && k.r1[3] !== 'dead' && k.r1[4] === 0, `다시 하기 → hall again with Ko HP 100: ${JSON.stringify(k.r1)}`);
      say(k.c2[2] === '전사' && k.c2[3] === '리충성이 쓰러졌다' && !k.c2[4], `player death after a Ko fall shows the 1.05 card text: ${JSON.stringify(k.c2.slice(2, 4))}`);
      say(k.n3 === 3 && k.c3[4] && k.r3[0] === 0 && k.r3[1] === 'hall' && k.r3[2] === 'easy' && k.r3[3] === 'none', `3rd death at 3:1:hall → '난이도 낮추기' shown → click: level ${k.r3[2]}, back in ${k.r3[1]}`);
    }
    await errs(p, logs, 'ko page');
  }
  if (want('en')) {
    const [p, logs] = await open('&lang=en');
    const e = await p.evaluate(`(async()=>{${LIB};const idle=()=>new Promise(r=>setTimeout(r,30));// 번역은 MutationObserver (마이크로태스크) → 읽기 전에 양보
      const m0=new Set(G.i18n.miss);G.story.begin(3,{beat:'escort',d:{ph:'hall'}});step(60);await idle();
      const o={obj:document.getElementById('s3o').textContent,w:document.getElementById('s3xw').innerText.replace(/\\s+/g,' ')};
      S3.koHurt(200);step(2);await idle();const fd=document.getElementById('s3d');o.card=[fd.querySelector('b').textContent,fd.querySelector('small').textContent];
      fd.querySelector('button').click();step(2);G.story.begin(3,{beat:'escort2',d:{ph:'stairs'}});step(5);await idle();o.obj2=document.getElementById('s3o').textContent;
      o.miss=[...G.i18n.miss].filter(x=>!m0.has(x));return o;})()`);
    const ko = s => /[가-힣ㄱ-ㆎ]/.test(s);
    say(!ko(e.obj) && /Cover Ko Hyeok-myeong/.test(e.obj) && !ko(e.w) && /Wave \d+ \/ 7/.test(e.w) && /Ko Hyeok-myeong/.test(e.w) && !ko(e.card.join(' ')) && e.card[0] === 'Failed' && !ko(e.obj2) && /Secure the stair landing/.test(e.obj2) && !e.miss.length,
      `EN: objective "${e.obj}" · HUD "${e.w}" · card ${JSON.stringify(e.card)} · stairs "${e.obj2}" · new i18n misses ${JSON.stringify(e.miss)}`);
    await errs(p, logs, 'en page');
  }
  await b.close();
  console.log(`\n${bad ? bad + ' FAIL' : 'all PASS'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
function PH(x) { return ['rear', 'esc1', 'hall', 'stairs', 'esc2', 'c2'].includes(x); }
