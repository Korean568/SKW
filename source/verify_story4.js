// 스토리 4 확장 검증 (1.06 · CONTRACT v9 · WP-E 착륙장 방어 'lz') — node verify_story4.js [lz | safe | hold | cp | death | xwin | shop | noext | en]
//   lz    : go('lz') → S.i===XI (idx() 아님) · 대사 줄 수 그대로 · 봇 1500 스텝 동안 처치 > 0 · 화질 LOW 인원 ≤ 30 (critique #12) · 오류 없음
//   safe  : 대치(talk)에서는 방아쇠가 잠김 (쏜 발 0) · 확장 상태 없음 (적 · 폭발물 0)
//   hold  : '!quiet' 뒤 3.4초 → 대본을 붙잡고 lz 로 (S.i 그대로 · 대사 줄 수 그대로)
//   cp    : 들어갈 때 · 공격을 막을 때마다 체크포인트 (탄약 채움 · 헬기 100) · 캠페인(play)이면 'skw-cp' 에 씀 · start({beat:'lz',d}) 로 그 공격부터 · 망가진 d · 모르는 beat → 처음
//   death : 몸 2발 → '전사' 카드 → 다시 하기 (같은 공격) · 헬기 0 → '작전 실패' · 같은 자리 3번째 → '난이도 낮추기' 가 다시 하기(+ Enter 안내) 뒤 · Enter 로 다시 하기
//   xwin  : 남은 공격을 끝내는 훅 → 폐허 수색 (자리 6 · 체크포인트 {w:2,s:1}) → swin (다 찾음) → '수색 완료' → doneT 뒤 3.2초 모으기 → '@end' → 장 넘김 카드 (대본으로 돌아감 · critique #7)
//           · 수색 체크포인트로 go('lz',{cp}) → 곧장 수색 (공격 · 쉼 없음 · 6곳 모두 남음)
//   shop  : 아이스크림 가게 돌출 간판 (칸 11) 이 로고가 풀린 뒤 대체 그림이 아님 (남색 · 파랑 픽셀) — 스크린숏은 scratch 로 (--shot=경로)
//   noext : ?ext=0 → '!quiet' 뒤 곧장 끝 (붙잡지 않음) · go('lz') → intro
//   en    : 영어: 착륙장 HUD · 전사 카드 · 수색 목표 줄 · [E] 안내에 한글 없음
// 헤드리스 SwiftShader · q=LOW · dev.html?mods=all (brand · hazard 포함)
'use strict';
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k);
const shotArg = (process.argv.find(a => a.startsWith('--shot=')) || '').slice(7);
const KO = /[가-힣]/;
const NOBRAND = 'gpu,sky,post,mesh,fx,audio,i18n,logo,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
// 아이스크림 가게 돌출 간판을 정면에서 (G.paused: update 는 멈추고 그리기만 → 손으로 둔 카메라 그대로) · 원 안 픽셀: 남색 · 파랑 / 분홍
const SHOP = `S4.go('lz');await run(3);G.paused=true;const c=G.cam,B=[-19.1,3.2,23.0];c.pos=[-19.0,3.05,19.6];c.target=B.slice();c.up=[0,1,0];c.near=.08;c.fov=.42;
  await G.test.run(1);await G.test.run(1);const cv=document.getElementById('snap'),x=cv.getContext('2d'),q=G.project(B),sx=cv.width/innerWidth,sy=cv.height/innerHeight;
  const q2=G.project([B[0],B[1]+.42,B[2]]),rp=Math.max(4,Math.abs(q2[1]-q[1])*sy*.92),cx=q[0]*sx,cy=q[1]*sy,W=(2*rp)|0;
  const im=x.getImageData(Math.max(0,cx-rp)|0,Math.max(0,cy-rp)|0,W,W).data;let n=0,blue=0,pink=0;
  for(let j=0;j<im.length;j+=4){const px=(j/4)%W,py=((j/4)/W)|0;if(Math.hypot(px-rp,py-rp)>rp)continue;const r=im[j],g=im[j+1],b=im[j+2];n++;if(b>r+25&&b>=g-5)blue++;if(r>g+20&&r>=b-5)pink++;}
  G.paused=false;return {n,blue:blue/n,pink:pink/n,rp,cx,cy,w:cv.width,h:cv.height,logo:!!(G.logo&&G.logo.bara),data:${shotArg ? 'cv.toDataURL()' : 'null'}};`;

(async () => {
  const PORT = await require('./srv.js')();
  let bad = 0; const chk = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async q => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }), logs = [];
    p.on('console', m => (m.type() === 'error') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200)));
    p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&mods=all${q}`);
    await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 240000 });
    return [p, logs];
  };
  const T0 = Date.now();
  const need = ['lz', 'safe', 'hold', 'cp', 'death', 'xwin', 'shop'].some(want);
  if (need) {
    const [p, logs] = await open('&diff=normal&lang=ko');
    const ev = s => p.evaluate(`(async()=>{const S4=G.story4,S=S4.S,D=S4.D,A=G.arms;const run=async(n,f)=>{for(let i=0;i<n;i++){f&&f(i);${STEP}await null;}};${s}})()`);
    await ev(`G.story.title&&G.story.title();await null;`);
    if (want('lz')) {
      const r = await ev(`S4.go('lz');const o={i:S.i,xi:S4.XI,beat:S.beat,mode:S.mode,l0:D.lines,k0:D.kills};S4.bot=true;
        await run(1500);S4.bot=false;
        Object.assign(o,{l1:D.lines,kills:D.kills,mine:D.mine,ally:D.ally,waves:D.waves,w:S.w,deaths:D.deaths,maxP:D.maxP,rpg:D.rpg,heli:D.heli,hh:S.hh,shots:A.D.shots,hits:A.D.hits,alive:S4.E.filter(e=>!e.P.dead).length,
          hb:S4.heli.box(),inH:S4.heli.in([1.7,1.8,26]),outH:S4.heli.in([1.7,1.8,20]),err:G.errors.slice(0,5)});return o;`);
      chk(r.i === r.xi && r.xi === 34 && r.beat === 'lz' && r.mode === 'foot', `lz: go('lz') → S.i ${r.i} = XI ${r.xi} (hold index, not idx()) · beat ${r.beat} · mode ${r.mode}`);
      chk(r.l1 === r.l0, `lz: no dialogue lines spoken (D.lines ${r.l0} → ${r.l1})`);
      chk(r.mine > 0 && r.waves >= 1, `lz bot 1500 steps: kills ${r.kills} (player ${r.mine} · allies ${r.ally}) · waves started ${r.waves} (now w${r.w}) · alive ${r.alive} · deaths ${r.deaths} · shots ${r.shots}/${r.hits} hits · RPG ${r.rpg} · heli hits ${r.heli} (${r.hh}%)`);
      chk(r.maxP <= 30, `low: max people in lz at q=LOW ${r.maxP} ≤ 30`);
      chk(r.inH && !r.outH && Math.abs(r.hb.x - 1.7) < 1 && Math.abs(r.hb.z - 26) < 1, `lz: heli box centre (${r.hb.x.toFixed(2)}, ${r.hb.z.toFixed(2)}) yaw ${r.hb.y.toFixed(2)} · inside test ok`);
      chk(!r.err.length, `lz: G.errors ${JSON.stringify(r.err)}`);
    }
    if (want('safe')) {
      const r = await ev(`S4.go('talk');await run(5);S4.bot=true;const s0=A.D.shots;await run(60,()=>{A.inp.fire=1;});S4.bot=false;
        return {beat:S.beat,mode:S.mode,shots:A.D.shots-s0,e:S4.E.length,hz:G.hazard.list().length,i:S.i};`);
      chk(r.beat === 'talk' && !r.mode && r.shots === 0 && r.e === 0 && r.hz === 0, `safe: talk — trigger held 60 steps → ${r.shots} shots · mode '${r.mode}' · enemies ${r.e} · hazards ${r.hz}`);
    }
    if (want('hold')) {
      const r = await ev(`S4.go('radio');await run(3);const l0=D.lines;S.i=S4.XI-1;S.nx=0;S.lineEnd=0;const o={pre:S.i};
        await run(30);o.mid={i:S.i,beat:S.beat,mode:S.mode};await run(60);o.post={i:S.i,beat:S.beat,mode:S.mode,xs:S.xs,cur:A.cur,ko:S4.W.ko.gun};o.dl=D.lines-l0;
        await run(160);o.w=S.wv?S.wv.n:-1;o.err=G.errors.slice(0,3);return o;`);
      chk(r.mid.i === 34 && r.mid.beat === 'radio' && !r.mid.mode, `hold: '!quiet' runs, script waits at S.i ${r.mid.i} (beat ${r.mid.beat}) for 3.4 s`);
      chk(r.post.i === 34 && r.post.beat === 'lz' && r.post.mode === 'foot' && r.post.xs === 1 && r.dl === 0, `hold: → lz at S.i ${r.post.i} · xs ${r.post.xs} · gun ${r.post.cur} · 고혁명 ${r.post.ko} · no new lines (${r.dl})`);
      chk(r.w > 0 && !r.err.length, `hold: wave 1 spawning (${r.w}) · errors ${JSON.stringify(r.err)}`);
    }
    if (want('cp')) {
      const r = await ev(`localStorage.removeItem('skw-cp');const c0=D.cp;S4.go('lz');await run(3);const o={cp0:D.cp-c0,w0:S.cpd&&S.cpd.w,kit:!!(S.cpd&&S.cpd.kit)};
        await run(110);o.wv=!!S.wv;A.inv.pool['556']=3;S4.kill();await run(2);o.after={w:S.w,cp:D.cp-c0,cpdW:S.cpd.w,pool:A.inv.pool['556'],lull:S.lull,hh:S.hh};o.ls0=localStorage.getItem('skw-cp');
        const d=JSON.parse(JSON.stringify(S.cpd));S4.stop();S4.start({beat:'lz',d});await run(2);o.res={beat:S.beat,i:S.i,w:S.w,mode:S.mode,lull:+S.lull.toFixed(2),cur:A.cur};
        S4.stop();S4.start({beat:'lz',d:'x'});await run(2);o.bad1=S.beat;S4.stop();S4.start({beat:'overpass',d:{}});await run(2);o.bad2=S.beat;
        S4.stop();G.story.play(4,{beat:'lz',d});await run(90);o.camp=G.story.camp;o.pw=S.w;S4.kill();await run(2);const ls=localStorage.getItem('skw-cp');o.ls=ls&&JSON.parse(ls);o.get=G.story.cpGet(4);
        G.story.title();await run(2);o.err=G.errors.slice(0,3);return o;`);
      chk(r.cp0 === 1 && r.w0 === 0 && r.kit, `cp: checkpoint on lz entry (D.cp ${r.cp0}, w ${r.w0}, kit snapshot ${r.kit}) · test-hook run writes no storage (${r.ls0 === null})`);
      chk(r.wv && r.after.w === 1 && r.after.cp === 2 && r.after.cpdW === 1 && r.after.pool >= 120 && r.after.hh === 100 && r.after.lull > 11, `cp: wave 1 cleared → w ${r.after.w} · cp ${r.after.cp} · 5.56 pool topped up to ${r.after.pool} · heli ${r.after.hh} · lull ${r.after.lull.toFixed(1)} s`);
      chk(r.res.beat === 'lz' && r.res.i === 34 && r.res.w === 1 && r.res.mode === 'foot' && r.res.lull < 4.1 && !!r.res.cur, `cp: start({beat:'lz',d}) → beat ${r.res.beat} · S.i ${r.res.i} · wave index ${r.res.w} · lull ${r.res.lull} · gun ${r.res.cur}`);
      chk(r.bad1 !== 'lz' && r.bad2 !== 'lz', `cp: malformed d → '${r.bad1}' · unknown beat 'overpass' → '${r.bad2}'`);
      chk(r.camp === 4 && r.pw === 1 && r.ls && r.ls.n === 4 && r.ls.beat === 'lz' && r.ls.d.w === 2 && r.get && r.get.d.w === 2, `cp: campaign play(4,{lz}) → camp ${r.camp} · storage skw-cp ${r.ls && JSON.stringify({ n: r.ls.n, beat: r.ls.beat, w: r.ls.d.w })} · cpGet w ${r.get && r.get.d.w}`);
      chk(!r.err.length, `cp: errors ${JSON.stringify(r.err)}`);
    }
    if (want('death')) {
      const r = await ev(`G.diff.set&&G.diff.set('normal');S4.go('lz');await run(3);const o={};const d=document.getElementById('s4d');
        const kill=async()=>{for(let k=0;k<5&&!S.dead;k++){S4.hurt(0,1);}await run(25);};
        await kill();o.d1={dead:S.dead,show:d.style.display,b:d.querySelector('b').textContent,s:d.querySelector('small').textContent};S4.retry();await run(2);o.r1={dead:S.dead,beat:S.beat,plate:S.plate,w:S.w};
        await run(3);S4.heli.hit(500);await run(25);o.d2={dead:S.dead,b:d.querySelector('b').textContent,s:d.querySelector('small').textContent};
        dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter'}));await run(2);o.r2={dead:S.dead,beat:S.beat,hh:S.hh};
        await run(3);await kill();o.btn=[...d.querySelectorAll('button')].map(x=>(x.className||'')+':'+x.textContent+':'+(x.style.display||''));o.order=[...d.children].map(x=>x.tagName+(x.className?'.'+x.className:''));
        o.dh=G.story.DH['4:lz:0'];S4.retry();await run(2);o.err=G.errors.slice(0,3);return o;`);
      chk(r.d1.dead === 1 && r.d1.show === 'grid' && r.d1.b === '전사' && r.d1.s === '김민철 하사가 쓰러졌다', `death: body hits → card '${r.d1.b}' / '${r.d1.s}' (${r.d1.show})`);
      chk(!r.r1.dead && r.r1.beat === 'lz' && r.r1.plate === 100 && r.r1.w === 0, `death: retry → lz wave ${r.r1.w} · plate ${r.r1.plate}`);
      chk(r.d2.dead === 2 && r.d2.b === '작전 실패' && r.d2.s === '헬기가 파괴되었다' && !r.r2.dead && r.r2.hh === 100, `death: heli 0 → '${r.d2.b}' / '${r.d2.s}' · Enter → retry (heli ${r.r2.hh})`);
      const dn = r.order.indexOf('BUTTON.dn'), rt = r.order.indexOf('BUTTON'), en = r.order.indexOf('SMALL', rt);
      chk(r.dh >= 3 && dn > rt && dn > en && r.btn[0].startsWith(':다시 하기'), `death: 3rd death at 4:lz:0 (${r.dh}) → 'dn' after 다시 하기 + Enter (${r.order.join(' ')})`);
      chk(!r.err.length, `death: errors ${JSON.stringify(r.err)}`);
    }
    if (want('xwin')) {
      const r = await ev(`S4.go('lz');await run(120);const l0=D.lines,o={};o.ok=S4.xwin();await run(2);
        o.sr={mode:S.mode,i:S.i,on:!!S.sr,n:S.sr?S.sr.d.length:0,k:S.sr?S.sr.k:-1,wv:!!S.wv,cps:S.cpd&&S.cpd.s,cpw:S.cpd&&S.cpd.w,hh:S.hh};const cpd=JSON.parse(JSON.stringify(S.cpd));
        o.ok2=S4.swin();await run(Math.ceil(S4.X4.srch.doneT/.05)+3);o.mid={mode:S.mode,i:S.i,xs:S.xs};
        let i=0;for(;i<400&&S.beat!=='end';i++){${STEP}await null;}o.steps=i;await run(3);const e=document.getElementById('end');
        o.end={beat:S.beat,xs:S.xs,i:S.i,card:e&&e.style.display,txt:e&&e.innerText.slice(0,80),tr:G.story.TR&&G.story.TR.n};o.dl=D.lines-l0;o.hz=G.hazard.list().length;
        G.story.title();await run(2);S4.go('lz',{cp:cpd});await run(40);o.res={beat:S.beat,mode:S.mode,on:!!S.sr,k:S.sr?S.sr.k:-1,left:S.sr?S.sr.d.filter(x=>!x).length:-1,wv:!!S.wv,w:S.w,e:S4.E.filter(x=>!x.P.dead).length};
        o.err=G.errors.slice(0,3);G.story.title();await run(2);return o;`);
      chk(r.ok && r.sr.mode === 'foot' && r.sr.on && r.sr.n === 6 && r.sr.k === 0 && !r.sr.wv && r.sr.i === 34 && r.sr.cps === 1 && r.sr.cpw === 2 && r.sr.hh === 100, `xwin: waves won → search (${r.sr.n} spots, found ${r.sr.k}) · mode ${r.sr.mode} · no wave · checkpoint {w:${r.sr.cpw}, s:${r.sr.cps}} · heli ${r.sr.hh}`);
      chk(r.ok2 && r.mid.mode === 'safe' && r.mid.i === 34, `swin: search done → mode ${r.mid.mode} (safe adapter) after doneT · still holding at ${r.mid.i}`);
      chk(r.end.beat === 'end' && r.end.xs === 2 && r.end.i === 36 && r.dl === 0 && r.end.card && r.end.card !== 'none', `xwin: hand-back after ${r.steps} steps → '@end' '!end' (S.i ${r.end.i}) → chapter card '${r.end.card}' ${JSON.stringify(r.end.txt)} · lines +${r.dl} · hazards ${r.hz}`);
      chk(r.res.beat === 'lz' && r.res.mode === 'foot' && r.res.on && r.res.k === 0 && r.res.left === 6 && !r.res.wv && r.res.w === 2 && r.res.e === 0, `xwin: go('lz',{cp:search}) → search again (${r.res.left} left · wave ${r.res.wv} · w ${r.res.w} · enemies ${r.res.e})`);
      chk(!r.err.length, `xwin: errors ${JSON.stringify(r.err)}`);
    }
    if (want('shop')) {
      await p.waitForTimeout(1500);// 로고 PNG 가 풀릴 시간
      const r = await ev(SHOP);
      if (shotArg && r.data) require('fs').writeFileSync(shotArg, Buffer.from(r.data.split(',')[1], 'base64'));
      chk(r.logo && r.n > 200 && r.blue > .04 && r.pink < .25, `shop: blade sign (cell 11) at (${r.cx | 0},${r.cy | 0}) r ${r.rp.toFixed(0)}px of ${r.w}×${r.h} — navy/blue ${(r.blue * 100).toFixed(1)}% · pink ${(r.pink * 100).toFixed(1)}% (logo loaded ${r.logo})`);
      // 대조: brand 모듈 없이 (G.logo.bara 없음) = 대체 배지 (흰 원 + 분홍 원) → 남색이 거의 없어야 이 검사가 로고를 가려냄
      const p2 = await b.newPage({ viewport: { width: 960, height: 540 } });
      await p2.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&lang=ko&mods=${NOBRAND}`);await p2.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 240000 });
      await p2.waitForTimeout(500);
      const f = await p2.evaluate(`(async()=>{const S4=G.story4,S=S4.S;const run=async(n)=>{for(let i=0;i<n;i++){${STEP}await null;}};${SHOP}})()`);await p2.close();
      chk(!f.logo && f.blue < r.blue * .5 && f.pink > r.pink, `shop: control without the logo (fallback badge) — navy/blue ${(f.blue * 100).toFixed(1)}% · pink ${(f.pink * 100).toFixed(1)}%`);
    }
    chk(!logs.length, `console errors: ${JSON.stringify(logs.slice(0, 4))}`);
    await p.close();
  }
  if (want('noext')) {
    const [p, logs] = await open('&diff=normal&ext=0');
    const r = await p.evaluate(`(async()=>{const S4=G.story4,S=S4.S,D=S4.D;const run=async(n)=>{for(let i=0;i<n;i++){${STEP}await null;}};G.story.title&&G.story.title();await null;
      S4.go('lz');await run(2);const o={lz:S.beat,mode:S.mode};S4.go('radio');await run(3);S.i=S4.XI-1;S.nx=0;S.lineEnd=0;let i=0;for(;i<200&&S.beat!=='end';i++){${STEP}await null;}
      o.end={beat:S.beat,i:S.i,mode:S.mode,steps:i,e:S4.E.length};o.err=G.errors.slice(0,3);G.story.title();await run(2);return o;})()`);
    chk(r.lz === 'intro' && !r.mode, `noext: go('lz') with ext=0 → '${r.lz}'`);
    chk(r.end.beat === 'end' && !r.end.mode && r.end.e === 0 && r.end.steps < 90, `noext: '!quiet' → '@end' after ${r.end.steps} steps (no hold, mode '${r.end.mode}', enemies ${r.end.e})`);
    chk(!r.err.length && !logs.length, `noext: errors ${JSON.stringify(r.err.concat(logs).slice(0, 4))}`);
    await p.close();
  }
  if (want('en')) {
    const [p, logs] = await open('&diff=normal&lang=en');
    const r = await p.evaluate(`(async()=>{const S4=G.story4,S=S4.S;const run=async(n)=>{for(let i=0;i<n;i++){${STEP}await null;}};G.story.title&&G.story.title();await null;
      S4.go('lz');await run(4);await new Promise(r=>setTimeout(r,50));const o={lull:document.getElementById('s4g').innerText,k:document.getElementById('s4k').innerText};
      await run(110);await new Promise(r=>setTimeout(r,50));o.hud=document.getElementById('s4g').innerText;
      S.plate=0;S.body=0;await run(2);await new Promise(r=>setTimeout(r,50));o.pl=document.getElementById('s4g').innerText;
      S4.heli.hit(500);await run(25);await new Promise(r=>setTimeout(r,50));o.d=document.getElementById('s4d').innerText;S4.retry();await run(2);
      S4.hurt(0,1);S4.hurt(0,1);await run(25);await new Promise(r=>setTimeout(r,50));o.d2=document.getElementById('s4d').innerText;S4.retry();await run(2);
      S4.xwin();await run(3);await new Promise(r=>setTimeout(r,50));o.sr=document.getElementById('s4g').innerText;S4.me.p=S.sr.P[2].slice();await run(2);await new Promise(r=>setTimeout(r,50));o.sr2=document.getElementById('s4g').innerText;
      o.err=G.errors.slice(0,3);G.story.title();await run(2);return o;})()`);
    const all = [r.lull, r.k, r.hud, r.pl, r.d, r.d2, r.sr, r.sr2].join(' | ');
    chk(!KO.test(all) && /Wave 1\/5|KPA/.test(r.hud) && /Helicopter \d+%/.test(r.hud) && /Mission failed/.test(r.d), `en: lz HUD + cards have no Korean — ${JSON.stringify(all.replace(/\s+/g, ' ').slice(0, 330))}`);
    chk(/Search the ruins \(0\/6\)/.test(r.sr) && /\[E\] Search/.test(r.sr2), `en: search objective + [E] prompt — ${JSON.stringify((r.sr + ' | ' + r.sr2).replace(/\s+/g, ' ').slice(0, 200))}`);
    chk(!r.err.length && !logs.length, `en: errors ${JSON.stringify(r.err.concat(logs).slice(0, 4))}`);
    await p.close();
  }
  await b.close();
  console.log(`${bad ? 'FAILED ' + bad : 'all PASS'} (${((Date.now() - T0) / 1000).toFixed(0)} s)`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
