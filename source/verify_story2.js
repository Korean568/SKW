// 스토리 2 확장 검증 (1.06 · CONTRACT v9 · WP-C) — node verify_story2.js [gather | fail | drag | search | office | routes | resume | en | ext0] (인자 없으면 전부)
//   gather : go('gather') = HOLD 위치 (S.i 8 · 1인칭 · 대사 없음) → 봇 3000걸음에 주민 ≥1 명 → 봇이 5명을 다 데려오면 HOLD 가 풀림 · xwin() 도 (SC[8] · '예!' · '@house' 만 — critique #7)
//   fail   : 도주자를 놓침 → 실패 카드 #s2d (이유) → 다시 하기 = gather 체크포인트 (데려온 주민 그대로) · 작전 구역 밖 8초 → 실패 · 3번째 실패에 '난이도 낮추기'(보통)
//   drag   : 봇 끌기 — 뿌리침(꼭 한 번) → 추격 → 붙잡기 → 처형장 → 선택 장면 · QTE 를 놓치면 뿌리침 · 제한 시간 → 실패
//   search : 집 A 8곳 가운데 6곳을 [E] 수색 · 집 B 는 자루 자리를 수색해야 발견 (봇)
//   office : 관리위원회 문 부수기 → 수색 → 자루 뒤 주민 → 데려가기
//   routes : 고정 경로(길 · 호송 · 도주 · 수색)를 마을 충돌로 걸어 막힘 없음
//   resume : G.story.play(2,{beat,d}) 이어하기 → 그 장면 · 대사 줄 없음 · 모르는 beat 는 처음부터 · 캠페인이면 'skw-cp' 저장
//   en     : 영어 — 새 HUD 글자에 한글 없음 · G.i18n.miss 늘지 않음
//   ext0   : ?ext=0 — gather 없이 1.05 흐름 (go('gather') = square · HOLD 없음)
// 실행: cd source && NODE_PATH=$(npm root -g) node verify_story2.js  (SwiftShader · q=LOW · 한 번에 몇 분)
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,story,voice,desktop,touch,en1,en2,enui,enarms';
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = k => !only.length || only.includes(k);
const GN = +((process.argv.find(a => a.startsWith('--steps=')) || '').slice(8)) || 9000;// gather 봇 걸음 수 상한 (보통 5000 걸음쯤에 다 데려옴)
// 대사창(#dl) 바뀜 기록 (스토리 5 검증과 같은 방법)
const DL = `const dl=document.getElementById('dl');let lastDl=dl.innerHTML;const lines=[];const dlw=()=>{if(dl.style.opacity==='1'&&dl.innerHTML!==lastDl){lastDl=dl.innerHTML;lines.push(dl.textContent);}};`;

(async () => {
  const PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async q => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }), logs = [];
    p.on('console', m => (m.type() === 'error') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&mods=${MODS}${q}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 }); return [p, logs];
  };
  const t0 = Date.now();
  const needMain = ['gather', 'fail', 'drag', 'search', 'office', 'routes', 'resume'].some(want);
  if (needMain) {
    const [p, logs] = await open('&lang=ko');
    if (want('gather')) {
      const r = await p.evaluate(`(async()=>{const S2=G.story2,S=S2.S,X=S2.X,o={};${DL}
        G.story2.start();S2.go('gather');${STEP}dlw();
        o.i0=S.i;o.beat0=S.beat;o.cm=S.cm;o.fp=G.people.fp.on;o.walk=S.walk;o.g=S.g;o.obj=document.getElementById('s2o').textContent;o.T=X.T.map(T=>T.st);
        S2.bot=true;let i=0;o.maxP=0;o.objs=new Set();const del0=S2.XD.del;let mid=0;
        for(;i<${GN};i++){${STEP}dlw();if(i%20===0)await null;o.maxP=Math.max(o.maxP,G.people.list.length);o.objs.add(document.getElementById('s2o').textContent);if(S.dead)o.died=(o.died||0)+1;
          if(i===2999){o.del3=S2.XD.del-del0;o.i3=S.i;o.lines3=lines.length;}
          if(S.i===8)mid=lines.length;else{o.natural=i;break;}}// 봇이 다 데려오고 고혁명 곁에 서면 HOLD 가 스스로 풀림
        o.del=S2.XD.del-del0;o.st=X.T.map(T=>T.d.id+':'+T.st);o.linesMid=mid;o.objs=[...o.objs].slice(0,12);o.XD=JSON.parse(JSON.stringify(S2.XD));
        S2.bot=false;let j=0;
        for(;j<1500&&S.beat!=='house';j++){G.keys.Space=!S.walk;${STEP}dlw();if(j%20===0)await null;}
        G.keys.Space=false;o.j=j;o.beatEnd=S.beat;o.lines=lines.slice(mid);
        // 시험 훅 xwin(): 곧바로 대본으로 넘어감 (critique #7)
        const n0=lines.length;S2.go('gather');${STEP}dlw();o.win=S2.xwin();let k=0;
        for(;k<1500&&S.beat!=='house';k++){G.keys.Space=!S.walk;${STEP}dlw();if(k%20===0)await null;}
        G.keys.Space=false;o.k=k;o.beatW=S.beat;o.iW=S.i;o.gd=S.gd;o.linesW=lines.slice(n0);o.errs=G.errors.slice();return o;})()`);
      console.log('  gather:', JSON.stringify({ i0: r.i0, T: r.T, del3: r.del3, del: r.del, st: r.st, XD: r.XD, maxP: r.maxP, died: r.died, natural: r.natural, objs: r.objs }));
      const two = L => L.length === 2 && /동무\. 저 집에 있는 사람 끌어내라우/.test(L[0]) && /예!/.test(L[1]);
      say(r.i0 === 8 && r.beat0 === 'gather' && r.cm === 'fp' && r.fp === 1 && r.walk === 1 && r.g === 'gather', `go('gather') = HOLD index 8, first-person, free walk, gate 'gather' (i ${r.i0}, cm ${r.cm}, walk ${r.walk}, g ${r.g})`);
      say(/^▸ 마을 주민을 광장에 모아라 \(0\/5\)$/.test(r.obj), `objective '${r.obj}'`);
      say(r.del3 >= 1 && r.i3 === 8 && r.lines3 === 0, `bot delivered ${r.del3} villager(s) in 3000 steps (≥1), still in the hold, no dialogue line`);
      say(r.natural != null && r.del === 5 && r.linesMid === 0, `bot finishes the whole gather itself (5/5 at step ${r.natural}) — no dialogue line during the hold`);
      say(r.beatEnd === 'house' && two(r.lines), `hold released → script resumes: exactly SC[8] and SC[10], then '@house' (${r.j} steps) ${JSON.stringify(r.lines)}`);
      say(r.win === true && r.beatW === 'house' && r.iW > 11 && r.gd === 1 && two(r.linesW), `xwin() hands control back to the script: SC[8] · SC[10] · '@house' (${r.k} steps, S.i ${r.iW}) ${JSON.stringify(r.linesW)}`);
      say(r.maxP <= 40, `people ≤ 40 (max ${r.maxP})`);
      say(!r.errs.length, `G.errors empty (${r.errs.slice(0, 3).join(' | ')})`);
    }
    if (want('fail')) {
      const r = await p.evaluate(`(async()=>{const S2=G.story2,S=S2.S,X=S2.X,me=S2.me,o={};const fd=document.getElementById('s2d');G.canvas.requestPointerLock=()=>{};
        G.story2.start();S2.go('gather');S2.bot=false;${STEP}const del0=S2.XD.del;
        const T1=X.T.find(T=>T.d.id===1),P=T1.P;
        me.p=[P.p[0]+1.2,P.p[1],P.p[2]];me.yaw=Math.atan2(P.p[0]-me.p[0],P.p[2]-me.p[2]);S.eq=1;${STEP}o.esc=T1.st;
        for(let i=0;i<600&&T1.st==='esc';i++){const w=T1.r[0]||P.p,dx=w[0]-P.p[0],dz=w[2]-P.p[2],n=Math.hypot(dx,dz)||1;me.p=[P.p[0]-dx/n*2,P.p[1],P.p[2]-dz/n*2];me.yaw=Math.atan2(dx,dz);${STEP}if(i%20===0)await null;}
        o.t1=T1.st;o.del=S2.XD.del-del0;
        // V4 가 달아남 → 놓침
        const T4=X.T.find(T=>T.d.id===4);me.p=[T4.P.p[0]-10,0,T4.P.p[2]-8];${STEP}${STEP}o.run=!!X.run&&X.run.P===T4.P;o.objRun=document.getElementById('s2o').textContent;
        T4.P.p=[100,0,100];${STEP}
        o.dead=S.dead;o.fd=fd.style.display;o.why=fd.querySelector('small').textContent;o.lock=!!document.pointerLockElement;
        // 다시 하기 (버튼) → gather 체크포인트: V1 은 칸에 그대로
        fd.querySelector('button').click();${STEP}
        o.dead2=S.dead;o.fd2=fd.style.display;o.beat2=S.beat;o.i2=S.i;o.kept=X.T.filter(T=>T.st==='done').map(T=>T.d.id);o.obj2=document.getElementById('s2o').textContent;
        const q=G.village.K.crowd[3],T1b=X.T.find(T=>T.d.id===1);o.atSlot=Math.hypot(T1b.P.p[0]-q[0],T1b.P.p[2]-q[2])<.2&&T1b.P.pose==='kneel';
        // 작전 구역 밖 8초 → 실패
        me.p=[0,0,86];let i=0;for(;i<200&&!S.dead;i++){me.p=[0,0,86];${STEP}}o.bi=i;o.why2=fd.querySelector('small').textContent;o.toast=document.getElementById('s2q').textContent;
        // 3번째 실패 → 난이도 낮추기 (보통)
        S2.retry();${STEP}S2.fail('도주자를 놓쳤다');o.lv=G.diff.lv;const dn=fd.querySelector('button.dn');o.dn=!!dn&&dn.style.display!=='none';o.first=fd.querySelector('button')&&!fd.querySelector('button').classList.contains('dn');
        o.dh=JSON.parse(JSON.stringify(G.story.DH));S2.retry();${STEP}o.dead3=S.dead;o.errs=G.errors.slice();return o;})()`);
      console.log('  fail:', JSON.stringify(r));
      say(r.esc === 'esc' && r.t1 === 'done' && r.del === 1, `V1 escorted to the square (state ${r.t1}, delivered ${r.del})`);
      say(r.run && /도망자를 잡아라/.test(r.objRun), `V4 bolts when approached (objective '${r.objRun}')`);
      say(r.dead === 1 && r.fd === 'grid' && r.why === '도주자를 놓쳤다' && !r.lock, `escape → fail card #s2d '${r.why}'`);
      say(!r.dead2 && r.fd2 === 'none' && r.beat2 === 'gather' && r.i2 === 8 && r.kept.join() === '1' && r.atSlot, `retry → gather checkpoint keeps the delivered villager kneeling at slot 3 (kept ${r.kept}, obj '${r.obj2}')`);
      say(r.why2 === '작전 구역을 벗어났다' && r.bi >= 150 && r.bi <= 175, `leaving the area: fail after the 8 s countdown (${r.bi} steps, '${r.why2}')`);
      say(r.lv === 'easy' || (r.dn && r.first), `3rd fail at the same checkpoint shows '난이도 낮추기' after the retry button (lv ${r.lv}, dn ${r.dn}, DH ${JSON.stringify(r.dh)})`);
      say(!r.dead3 && !r.errs.length, `errors [] (${r.errs.slice(0, 3).join(' | ')})`);
    }
    if (want('drag')) {
      const r = await p.evaluate(`(async()=>{const S2=G.story2,S=S2.S,X=S2.X,me=S2.me,o={};${DL}
        G.story2.start();S2.go('drag');S2.bot=true;const XD0=JSON.parse(JSON.stringify(S2.XD));let i=0,pr=1,chase=0,dg=0,maxR=0;
        for(;i<4000&&S.g!=='choice'&&!S.dead;i++){${STEP}dlw();if(i%20===0)await null;if(X.dg)dg=1;if(X.run){chase=1;pr&=S.pr?1:0;maxR=Math.max(maxR,Math.hypot(me.p[0],me.p[2]));}}
        const d=k=>S2.XD[k]-XD0[k];o.i=i;o.g=S.g;o.beat=S.beat;o.dead=S.dead;o.dg=dg;o.chase=chase;o.pr=pr;o.bolt=d('bolt');o.catch=d('catch');o.qte=d('qte');o.lines=lines.slice();o.maxR=+maxR.toFixed(1);
        // QTE 를 놓치면 뿌리침
        S2.go('drag');S2.bot=false;${STEP}const V=S2.W.vic;me.p=[V.p[0]+.9,V.p[1],V.p[2]];me.yaw=Math.atan2(V.p[0]-me.p[0],V.p[2]-me.p[2]);S.eq=1;${STEP}${STEP}o.drag=S.drag;
        const m0=S2.XD.qmiss;let k=0;for(;k<120&&!X.run;k++){${STEP}}o.k=k;o.qmiss=S2.XD.qmiss-m0;o.run2=!!X.run&&X.run.drag===1;o.drag2=S.drag;
        // 제한 시간 (추격이 아닐 때) → 실패
        X.run=null;S.drag=1;X.dg.t=X.dg.lim-.01;${STEP}${STEP}o.why=document.querySelector('#s2d small').textContent;o.dead2=S.dead;S2.retry();${STEP}
        o.errs=G.errors.slice();return o;})()`);
      console.log('  drag:', JSON.stringify(r));
      say(r.g === 'choice' && !r.dead && r.dg && r.chase && r.bolt >= 1 && r.catch >= 1 && r.qte >= 1, `bot: grab → QTE → forced breakaway → chase → catch → wall → choice (${r.i} steps, bolt ${r.bolt}, catch ${r.catch}, qte ${r.qte}, max r ${r.maxR})`);
      say(r.pr === 1, `story AKM stays presented during the chase (S.pr)`);
      say(r.lines.length === 1 && /처형하라우/.test(r.lines[0]), `only the scripted choice line plays (${JSON.stringify(r.lines)})`);
      say(r.drag === 1 && r.qmiss === 1 && r.run2 && !r.drag2 && r.k >= 70 && r.k <= 100, `missed QTE #1 → breakaway (${r.k} steps after the grab)`);
      say(r.dead2 === 1 && r.why === '시간이 다 됐다', `drag time limit → fail '${r.why}'`);
      say(!r.errs.length, `errors [] (${r.errs.slice(0, 3).join(' | ')})`);
    }
    if (want('search')) {
      const r = await p.evaluate(`(async()=>{const S2=G.story2,S=S2.S,X=S2.X,o={};${DL}
        G.story2.start();S2.go('search');S2.bot=true;const s0=S2.XD.srch;let i=0,objs=new Set(),toast=0,nA=0;
        for(;i<3000&&S.g!=='grab'&&!S.dead;i++){${STEP}dlw();if(i%20===0)await null;objs.add(document.getElementById('s2o').textContent);if(document.getElementById('s2q').style.opacity==='1'&&document.getElementById('s2q').textContent==='비었음')toast=1;if(X.sA)nA=X.sA.size;}
        o.i=i;o.beat=S.beat;o.nA=nA;o.nB=X.sB?X.sB.size:0;o.found=!!S.f.found;o.srch=S2.XD.srch-s0;o.toast=toast;o.objs=[...objs];o.lines=lines.slice();o.inB=+S.inB.toFixed(1);o.errs=G.errors.slice();return o;})()`);
      console.log('  search:', JSON.stringify(r));
      say(r.beat === 'drag' && r.nA >= 6 && r.found && r.nB >= 1 && r.toast, `house A: ${r.nA}/8 spots searched, house B: found at the sacks after ${r.nB} spots (${r.i} steps, ${r.srch} searches, inB ${r.inB} s < 120)`);
      say(r.objs.some(t => /^▸ 집을 수색하라 \(6\/6\)$/.test(t)) && r.objs.some(t => /^▸ 집을 수색하라 \(0\/6\)$/.test(t)), `search objective counts 0/6 → 6/6`);
      say(r.lines.length === 3 && /빈 것 같습네다/.test(r.lines[0]) && /여기 사람 한명있습네다/.test(r.lines[2]), `script lines unchanged (${r.lines.length})`);
      say(!r.errs.length, `errors [] (${r.errs.slice(0, 3).join(' | ')})`);
    }
    if (want('office')) {
      const r = await p.evaluate(`(async()=>{const S2=G.story2,S=S2.S,X=S2.X,me=S2.me,V=G.village,o={};const pr=()=>{const e=document.getElementById('s2p');return e.style.display==='block'?e.textContent:'';};
        G.story2.start();S2.go('gather');S2.bot=false;${STEP}const O=V.K.office,T=X.T.find(t=>t.d.office);o.vis0=T.P.vis;
        const out=d=>[O.door[0]+Math.sin(O.yaw)*d,O.door[1],O.door[2]+Math.cos(O.yaw)*d];
        me.p=out(1.2);me.yaw=O.yaw+Math.PI;${STEP}o.p1=pr();S.eq=1;${STEP}o.open=V.S.office;
        const s=O.spots.find(q=>q.k==='sacks');me.p=s.p.slice();${STEP}o.p2=pr();S.eq=1;${STEP}for(let i=0;i<30;i++){${STEP}}o.known=T.known;o.vis=T.P.vis;
        me.p=[T.P.p[0]+.8,T.P.p[1],T.P.p[2]];${STEP}o.p3=pr();S.eq=1;${STEP}o.st=T.st;o.inOff=V.inOffice(me.p);o.errs=G.errors.slice();return o;})()`);
      console.log('  office:', JSON.stringify(r));
      say(r.vis0 === false && r.p1 === '[E] 문 부수기' && r.open === 1, `office door: '[E] 문 부수기' breaks it (open ${r.open})`);
      say(r.p2 === '[E] 수색하기' && r.known === 1 && r.vis === true && r.p3 === '[E] 광장으로 데려가기' && r.st === 'esc', `search the sacks → hidden villager found → escort (${r.st})`);
      say(!r.errs.length, `errors [] (${r.errs.slice(0, 3).join(' | ')})`);
    }
    if (want('routes')) {
      const r = await p.evaluate(`(()=>{G.story2.start();G.story2.go('gather');${STEP}const V=G.village,col=(q,r)=>V.collide([q[0],q[1]||0,q[2]],r),f=q=>q.map(x=>+(+x).toFixed(2));
        V.S.office=1;V.S.doors[V.K.A]=1;V.S.doors[V.K.B]=1;
        const sim=(pts,rad)=>{let P=col(pts[0],rad);const out=[];for(let i=1;i<pts.length;i++){const w=pts[i];let stk=0;for(;;){const dx=w[0]-P[0],dz=w[2]-P[2],d=Math.hypot(dx,dz);if(d<.12)break;if(stk>1.5){if(d>.8)out.push([i,f(P),f(w),+d.toFixed(2)]);P=[w[0],0,w[2]];break;}
          const s=Math.min(d,.065),q=col([P[0]+dx/d*s,P[1],P[2]+dz/d*s],rad);if(Math.hypot(q[0]-P[0],q[2]-P[2])<s*.3)stk+=.05;P=q;}}return out;};
        const o={};for(const [n,pts] of G.story2.routes()){const e=sim(pts,/^srch/.test(n)?.3:.25);if(e.length)o[n]=e;}o.n=G.story2.routes().length;V.S.office=0;return o;})()`);
      const n = r.n; delete r.n;
      say(!Object.keys(r).length, `${n} fixed routes walk through the village collision without getting stuck ${Object.keys(r).length ? JSON.stringify(r) : ''}`);
    }
    if (want('resume')) {
      const r = await p.evaluate(`(async()=>{const S2=G.story2,S=S2.S,o={};${DL}
        try{localStorage.removeItem('skw-cp');}catch(e){}
        G.story.play(2,{beat:'drag',d:{}});${STEP}dlw();o.beat=S.beat;o.g=S.g;o.camp=G.story.camp;o.cp=G.story.cpGet(2);
        G.story.play(2,{beat:'choice',d:{}});${STEP}o.beatJunk=S.beat;o.cmJunk=S.cm;
        G.story.play(2,{beat:'gather',d:{kept:[3,4,99],kit:{v:7}}});${STEP}dlw();o.beatG=S.beat;o.iG=S.i;o.kept=S2.X.T.filter(T=>T.st==='done').map(T=>T.d.slot);o.cpG=G.story.cpGet(2);
        o.lines=lines.slice();G.story.title&&G.story.title();o.errs=G.errors.slice();return o;})()`);
      console.log('  resume:', JSON.stringify(r));
      say(r.beat === 'drag' && r.g === 'grab' && r.camp === 2 && r.cp && r.cp.beat === 'drag', `play(2,{beat:'drag'}) resumes at drag and stores the checkpoint (${JSON.stringify(r.cp && r.cp.beat)})`);
      say(r.beatJunk === 'square' && r.cmJunk === 'est', `a non-resume beat starts the story from the beginning`);
      say(r.beatG === 'gather' && r.iG === 8 && r.kept.join() === '3,4' && r.cpG && r.cpG.beat === 'gather' && JSON.stringify(r.cpG.d.kept) === '[3,4]', `gather resume keeps valid slots only (${r.kept}) and re-saves the checkpoint`);
      say(r.lines.length === 0, `no dialogue line on resume (${r.lines.length})`);
      say(!r.errs.length, `errors [] (${r.errs.slice(0, 3).join(' | ')})`);
    }
    const errs = await p.evaluate(() => G.errors.slice());
    say(!logs.length && !errs.length, `console errors: ${logs.length} ${logs.slice(0, 3).join(' | ')}`);
    await p.close();
  }
  if (want('en')) {
    const [p, logs] = await open('&lang=en');
    const r = await p.evaluate(`(async()=>{const S2=G.story2,S=S2.S,X=S2.X,o={},KO=/[가-힣]/,m0=G.i18n.miss.size,txt=id=>document.getElementById(id).textContent;await new Promise(r=>setTimeout(r,50));
      G.story2.start();S2.go('gather');${STEP}await new Promise(r=>setTimeout(r,30));o.o1=txt('s2o');
      S2.go('search');${STEP}${STEP}await new Promise(r=>setTimeout(r,30));o.o2=txt('s2o');
      const A=G.village.K.houses[G.village.K.A],sp=A.spots.find(s=>s.k==='jar');S2.me.p=sp.p.slice();${STEP}await new Promise(r=>setTimeout(r,30));o.p=txt('s2p');S.eq=1;${STEP}for(let i=0;i<24;i++){${STEP}}await new Promise(r=>setTimeout(r,30));o.q=txt('s2q');
      S2.go('drag');${STEP}const V=S2.W.vic;S2.me.p=[V.p[0]+.9,V.p[1],V.p[2]];S.eq=1;${STEP}${STEP}X.dg.t=X.dg.lim-30;${STEP}await new Promise(r=>setTimeout(r,30));o.o3=txt('s2o');
      S2.fail('시간이 다 됐다');await new Promise(r=>setTimeout(r,30));o.fd=document.getElementById('s2d').innerText.replace(/\\s+/g,' ');S2.retry();
      // 봇으로 모으기 · 끌기를 끝까지 (새 글자가 모두 한 번씩 나옴) · 작전 구역 알림 · 실패 이유 셋
      const seen=new Set(),grab=()=>{for(const id of ['s2o','s2p','s2q']){const t=txt(id);t&&seen.add(t);}};
      S2.go('gather');S2.bot=true;for(let i=0;i<9000&&S.i===8;i++){${STEP}if(i%10===0){await null;grab();}}
      S2.go('drag');for(let i=0;i<4000&&S.g!=='choice';i++){${STEP}if(i%10===0){await null;grab();}}S2.bot=false;
      S2.go('gather');${STEP}S2.me.p=[0,0,86];${STEP}await new Promise(r=>setTimeout(r,30));o.bt=txt('s2q');
      o.why=[];for(const w of ['도주자를 놓쳤다','작전 구역을 벗어났다','시간이 다 됐다']){S2.go('gather');${STEP}S2.fail(w);await new Promise(r=>setTimeout(r,30));o.why.push(document.querySelector('#s2d small').textContent);}S2.retry();
      o.seen=[...seen];
      o.miss=[...G.i18n.miss].slice(m0);o.ko=[o.o1,o.o2,o.p,o.q,o.o3,o.fd,o.bt,...o.why,...o.seen].filter(t=>KO.test(t));o.errs=G.errors.slice();return o;})()`);
    console.log('  en:', JSON.stringify(r));
    say(/Gather the villagers in the square \(0\/5\)/.test(r.o1) && /Search the house \(0\/6\)/.test(r.o2) && r.p === '[E] Search' && r.q === 'Empty' && /Drag them to the execution ground in the square · 30 s/.test(r.o3) && /Failed/.test(r.fd) && /Time ran out/.test(r.fd), `EN HUD: '${r.o1}' · '${r.o2}' · '${r.p}' · '${r.q}' · '${r.o3}' · '${r.fd}'`);
    say(r.bt === 'Return to the operation area (8)' && r.why.join('|') === 'The runner got away|You left the operation area|Time ran out', `EN toast '${r.bt}' · fail reasons ${JSON.stringify(r.why)}`);
    say(!r.ko.length && !r.miss.length, `no Hangul in new HUD nodes, G.i18n.miss did not grow over a full bot gather + drag (${r.seen.length} HUD texts) (${JSON.stringify(r.ko)} ${JSON.stringify(r.miss)})`);
    say(!r.errs.length && !logs.length, `errors [] (${r.errs.concat(logs).slice(0, 3).join(' | ')})`);
    await p.close();
  }
  if (want('ext0')) {
    const [p, logs] = await open('&ext=0&lang=ko');
    const r = await p.evaluate(`(async()=>{const S2=G.story2,S=S2.S,o={},seen=new Set();
      G.story2.start();S2.go('gather');${STEP}o.beat0=S.beat;o.cm0=S.cm;S2.bot=true;let i=0;
      for(;i<1500&&S.beat!=='house';i++){G.keys.Space=!S.walk;${STEP}seen.add(S.g||'');if(i%20===0)await null;}
      G.keys.Space=false;o.i=i;o.beat=S.beat;o.g=[...seen];o.T=!!S2.X.T;o.dl=document.getElementById('s2d').style.display;
      S2.go('search');${STEP}o.obj=document.getElementById('s2o').textContent;o.errs=G.errors.slice();return o;})()`);
    console.log('  ext0:', JSON.stringify(r));
    say(r.beat0 === 'square' && r.cm0 === 'est' && r.beat === 'house' && !r.g.includes('gather') && !r.T, `ext=0: go('gather') = square, no gather hold, reaches 'house' (${r.i} steps, gates ${r.g.join(',')})`);
    say(r.obj === '▸ 집을 수색하라', `ext=0: 1.05 search objective '${r.obj}'`);
    say(!r.errs.length && !logs.length, `errors [] (${r.errs.concat(logs).slice(0, 3).join(' | ')})`);
    await p.close();
  }
  await b.close();
  console.log(`${bad ? 'FAILED ' + bad : 'ALL PASS'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  process.exit(bad ? 1 : 0);
})();
