// 홈 · 캠페인 검증 — node verify_home.js [home | keys | save | migrate | blocked | chain | s2 | logo | touch | en | ending | cp | shots] [--shots=<폴더>] (인자 없으면 shots 빼고 전부)
// 1.06: 모든 페이지는 &ext=0 (확장 구간 끔 — 1.05 의 장면 흐름) · 난이도는 고정하지 않음 (이 시험이 난이도 줄 · 저장을 봄) · 표는 게임의 G.diff.T 에서 읽음
// 홈: 캠페인 · 온라인 (장 고르기 없음 · 크레딧 버튼은 엔딩을 본 사람만) · 온라인 = 방 만들기 · 참가 (mod_lobby — 여기 묶음에는 없어 '쓸 수 없는 기기' 안내 2.5초) · 캠페인 칸(이어하기 · 처음부터 · 뒤로) · 처음부터 확인 · 키보드(Enter · Esc · Backspace · ↑ ↓ · 누르고 있기)
//   · Esc 는 홈에서 일시정지 메뉴를 열지 않음 · 이어하기: 저장 없으면 숨김 · 있으면 이어 할 스토리 줄 · 새로고침해도 남음 · 0.20 진행 기록(skw-progress)을 옮김 · 저장소가 막혀도 동작
// 캠페인: 장 넘김 카드 1→2 · 2→3(처형 · 거절 두 갈래) · 3→4 · 4→5 (4초 · Space · Enter · 클릭 · 탭 · 처음 .4초와 자동 반복은 무시 · 일시정지 중 멈춤 · 처음 화면으로 · 장면 점프 = 취소)
//   · 스토리 5 크레딧 → 끝 카드 = 처음 화면만 · 이어하기 기록 지움
// 로고: 홈 · 크레딧의 <img> (mod_logo 그림 그대로 · 800×612) · 다른 것과 겹치지 않음 (1920×1080 · 1280×720 · 1024×768 · 터치 844×390 · 667×375 · 한국어 · 영어 · 업데이트 알림 — 등장 애니메이션 없이 잼)
// 배치: 홈 · 온라인 안내 · 캠페인 칸 · 확인을 오가도 제목 · 로고가 그대로 · 이어하기 줄은 ',' ':' 뒤에서만 줄 바꿈 · 장 넘김 카드가 뜨면 끝낸 스토리 다음 번호를 저장
// 터치: 버튼 44px (언어는 누르는 자리 44px) · 겹침 없음 (업데이트 알림은 언어 버튼 위) · Android 뒤로 · 탭으로 장 넘김 · 영어(G.i18n.miss 비어 있음) · G.errors · 콘솔 오류 없음
// 엔딩을 본 사람(ending): 엔딩 전에는 크레딧 없음 · 난이도 줄은 처음부터 (1.06 Option B: 쉬움 · 보통 — 저장된 어려움은 보통으로 · 설정의 어려움 버튼 숨김) → 스토리 5 크레딧이 시작되면 크레딧 · 어려움이 열림(크레딧 도중에 나가도) · 새로고침 · 처음부터 · 캠페인 끝에도 그대로
//   · 홈의 크레딧: Enter 로 열어도 같은 눌림으로 건너뛰지 않음 · Esc · Enter · 버튼 · 끝까지 · 마우스 → 홈 그대로 (고른 버튼 · 저장 · 음악 calm · 남는 막 없음 · 끝 카드 없음) · 누르고 있는 키 무시 · Android 뒤로 = 건너뛰기
//   · 난이도 줄: 캠페인 칸은 이어하기/처음부터에서 시작 · ↑ 로 줄 · ← → · Enter · ◂ ▸ 클릭 · 저장(새로고침) · 보통 = 배율 정확히 1 · 설정 줄(처음 화면 · 게임 중 일시정지 → 설정) · 저장소가 막혀도 이번 실행 동안
// cp (1.06 셸만): 체크포인트 'skw-cp' — cpGet (그 스토리의 저장일 때만 · 망가진 값은 버리고 저장소에서도 지움) · 이어하기 아랫줄 ' · 체크포인트' · 시험 훅(캠페인 아님)의 cp 는 저장소에 쓰지 않음
//   · 이어하기 = 캠페인(camp) → cp 가 저장소에 · 다른 스토리 번호는 거부 · 알림 1.6초 · 장 넘김 카드 · 처음부터(확인 — 취소면 그대로) · 캠페인 끝(done)이 지움 · 처음 화면 = 캠페인 끝남 · 영어 ' · Checkpoint'
// shots: 홈 · 캠페인 칸 · 확인 · 온라인 안내 · 장 넘김 카드 · 크레딧 로고 · 엔딩을 본 홈 · 캠페인 칸(난이도) · 홈에서 연 크레딧 스크린숏 (deviceScaleFactor 1, --shots 폴더에 — 저장소 안에 두지 말 것)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms,ennet';
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const args = process.argv.slice(2), only = args.filter(a => !a.startsWith('--'));
const want = k => only.length ? only.includes(k) : k !== 'shots';
const SHOTS = (args.find(a => a.startsWith('--shots=')) || '').slice(8);
const KO = /[가-힣ㄱ-ㆎ]/;
// 페이지 안 도우미: 상자 · 보임 · 겹침 · 키 · 홈 상태
const LIB = `const $q=s=>document.querySelector(s),$a=s=>[...document.querySelectorAll(s)],H=G.story.H;
  const R=e=>{if(!e)return null;const q=e.getBoundingClientRect();return {l:Math.round(q.left),t:Math.round(q.top),r:Math.round(q.right),b:Math.round(q.bottom),w:Math.round(q.width),h:Math.round(q.height)};};
  const vis=e=>{if(!e||!e.isConnected)return false;const c=getComputedStyle(e);if(c.display==='none'||c.visibility==='hidden')return false;let p=e;while(p&&p!==document.body){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.02)return false;p=p.parentElement;}const q=e.getBoundingClientRect();return q.width>0&&q.height>0;};
  const hit=(a,b)=>a&&b&&a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b;
  const K=(c,rp,t)=>dispatchEvent(new KeyboardEvent(t||'keydown',{code:c,key:c==='Space'?' ':c,repeat:!!rp,bubbles:true,cancelable:true}));
  const fc=()=>{const e=$q('#ov .f');return e?e.className.replace(/ ?\\bf\\b/,''):'';};
  const shown=e=>!!e&&e.style.display!=='none'&&vis(e);
  const st=()=>({s1:G.story.S.on,on:[2,3,4,5].filter(n=>G['story'+n]&&G['story'+n].on),ov:getComputedStyle($q('#ov')).display,end:getComputedStyle($q('#end')).display,card:!!$q('#end .tr')&&$q('#end').style.display==='grid',save:G.story.saved(),tr:G.story.TR.n,view:H.v,cf:H.cf,menu:G.desktop?G.desktop.menu:'',paused:!!G.paused});
  const run=n=>{for(let i=0;i<n;i++)${STEP}};
  // 홈에 보이는 낱낱의 것 (겹침 검사): 제목 · 버튼 · 안내 · 앱 줄 · 언어 · 로고 · 버전 · 업데이트 알림 · 터치 안내 + 성능 알약
  const parts=()=>['#ov h1','#ov .hm button','#ov .mn','#ov .sp>button','#ov .sp>.df','#ov .cf p','#ov .cf button','#ov .dkb button','#ov .k','#ov .tk','#ov .lng','#ov img.lg','#ov .dkv','#ov .dkup','#perf>div:first-child'].flatMap(s=>$a(s)).filter(vis).map(e=>({k:(e.className||e.tagName).toString().slice(0,12),...R(e)}));
  const clash=L=>{const o=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++)if(hit(L[i],L[j]))o.push(L[i].k+'×'+L[j].k);return o;};
  const toast=()=>{const o=$q('#ov');let t=$q('#ov .dkup');if(!t){t=document.createElement('div');t.className='dkup';t.innerHTML='<b>새 버전 0.21 준비됨</b><small>지금 적용하면 처음 화면으로 돌아갑니다</small><button>지금 적용</button><i title=닫기>×</i>';o.appendChild(t);}t.style.animation='none';return t;};
  // 제목 · 로고 자리 (홈 · 온라인 안내 · 캠페인 칸 · 확인을 오가도 그대로여야 함)
  const hdr=()=>{const g=e=>{const q=R(e);return q?q.l+','+q.t:'';};return [g($q('#ov h1')),g($q('#ov img.lg'))].join(' ');};
  // 이어하기 아랫줄: 조각(쉼표 · 쌍점 뒤에서 끊음)이 한 줄에 들어가면 그 안에서는 줄이 바뀌지 않음 (줄이 ':' 로 시작하지 않음 · 'Seogang / City' 없음) · 글자는 CH 그대로
  const ctl=()=>{const sm=$q('#ov .ct small'),cw=sm.getBoundingClientRect().width,lh=parseFloat(getComputedStyle(sm).lineHeight),sp=$a('#ov .ct small span').map(e=>{const q=e.getBoundingClientRect();return {t:e.textContent,w:Math.round(q.width),h:Math.round(q.height),y:Math.round(q.top)};});
    return {txt:sm.textContent,sp,lines:new Set(sp.map(x=>x.y)).size,bad:sp.filter(x=>x.h>lh*1.5&&x.w<cw-2).map(x=>x.t).concat(sp.filter(x=>/^[:,]/.test(x.t)).map(x=>x.t))};};`;
// 영어 화면 글자 (언어 버튼처럼 data-i18n-skip 인 곳은 뺌)
const TXT = `const txt=r=>{let s='';const w=document.createTreeWalker(r,5,{acceptNode:n=>n.nodeType===1&&(n.hasAttribute('data-i18n-skip')||/^(STYLE|SCRIPT)$/.test(n.tagName))?2:1});while(w.nextNode()){const n=w.currentNode;if(n.nodeType===3&&n.parentElement&&vis(n.parentElement))s+=n.nodeValue+' ';}return s.replace(/\\s+/g,' ').trim();};`;

(async () => {
  const PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  let T = null; const M3 = lv => [T[lv].dmg, T[lv].aim, T[lv].re]; // 난이도 표 (G.diff.T — 첫 페이지에서 읽음)
  const open = async (q, vp = { width: 1280, height: 720 }, po = {}, init) => {
    const p = await b.newPage(Object.assign({ viewport: vp, deviceScaleFactor: 1 }, po)), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    if (init) await p.addInitScript(init);
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&ext=0&mods=${MODS}${q}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    await p.evaluate(`(async()=>{for(let i=0;i<3;i++)${STEP};const im=document.querySelector('#ov img.lg');im&&await im.decode().catch(()=>0);})()`);
    if (!T) T = await p.evaluate(() => G.diff && G.diff.T ? JSON.parse(JSON.stringify(G.diff.T)) : null);
    return [p, logs];
  };
  const ev = (p, body) => p.evaluate(`(async()=>{${LIB}${TXT}${body}})()`);

  // 1) 홈: 캠페인 · 온라인 · 앱 줄 · 온라인 안내 2.5초 · 캠페인 칸(저장 없음) · 뒤로 · 처음부터 → 스토리 1 (저장 1) · 처음 화면으로 → 홈(캠페인 칸 닫힘) · 이어하기 줄
  if (want('home')) {
    const [p, logs] = await open('&lang=ko&desktop');
    const r = await ev(p, `const o={};const nf=()=>$q('#ov .mn').classList.contains('on');
      o.hm=$a('#ov .hm button').filter(e=>e.style.display!=='none').map(e=>e.firstChild.nodeValue.trim());o.hid={cd:!!$q('#ov .hm .cd')&&!shown($q('#ov .hm .cd')),df:$q('#ov .sp .df').style.display!=='none',seen:G.story.seen()};o.tag=$q('#ov .mt small')?$q('#ov .mt small').textContent:null;o.row=$a('#ov .dkb button').map(e=>e.textContent);
      o.old={ch:!!$q('#ov .ch'),cr:!!$q('#ov .cr'),start:$a('#ov button').some(e=>/시 작/.test(e.textContent)),credits:/크레딧/.test($q('#ov').innerText),badge:!!$q('#ov .tb,#ov a[href]')||/GAMETOPIA/i.test($q('#ov').textContent)};
      o.v0={view:H.v,hm:vis($q('#ov .hm')),sp:vis($q('#ov .sp')),f:fc(),mt:+getComputedStyle($q('#ov .mt')).opacity};
      $q('#ov .mn').style.transition='none';$q('#ov .mt').click();o.mn={on:nf(),op:+getComputedStyle($q('#ov .mn')).opacity,txt:$q('#ov .mn').textContent,view:H.v,s:st()};run(40);o.mn.at2=nf();run(12);o.mn.at26=nf();
      $q('#ov .sg').click();o.sp={view:H.v,df:shown($q('#ov .df')),dv:$q('#ov .df b').textContent,hm:vis($q('#ov .hm')),dkb:vis($q('#ov .dkb')),ct:vis($q('#ov .ct')),nw:vis($q('#ov .nw')),bk:vis($q('#ov .sp .bk')),cf:vis($q('#ov .cf')),f:fc(),nwTxt:$q('#ov .nw').textContent,bkTxt:$q('#ov .sp .bk').textContent};
      $q('#ov .sp .bk').click();o.back={view:H.v,hm:vis($q('#ov .hm')),f:fc()};
      $q('#ov .sg').click();$q('#ov .nw').click();o.nw={...st(),beat:G.story.S.beat,ls:localStorage.getItem('skw-campaign')};run(10);
      G.story.title();o.ttl={...st(),sp:vis($q('#ov .sp')),music:G.sfx.mode()};$q('#ov .sg').click();o.ttl.ct=vis($q('#ov .ct'));o.ttl.ctl=$q('#ov .ct small').textContent;o.ttl.f=fc();
      o.errs=G.errors.slice();return o;`);
    say(JSON.stringify(r.hm) === '["캠페인","온라인"]' && r.hid.cd && r.hid.df === true && r.hid.seen === 0 && r.tag === null && JSON.stringify(r.row) === '["설정","게임 종료"]' && !r.old.ch && !r.old.cr && !r.old.start && !r.old.credits && !r.old.badge
      && r.v0.view === 'home' && r.v0.hm && !r.v0.sp && r.v0.f === 'sg' && r.v0.mt === 1, 'home: 캠페인 · 온라인(1.07: 흐림 · 준비 중 꼬리표 없음) · 앱 줄 설정 · 게임 종료 · no chapter list / 시 작 / GAMETOPIA badge · 크레딧 button hidden before the ending · 난이도 row present from the first launch (1.06): ' + JSON.stringify({ hm: r.hm, hid: r.hid, tag: r.tag, row: r.row, old: r.old, v0: r.v0 }));
    say(r.mn.on && r.mn.op > .9 && r.mn.txt === '이 기기에서는 쓸 수 없습니다' && r.mn.view === 'home' && !r.mn.s.s1 && !r.mn.s.on.length && r.mn.s.ov === 'grid' && r.mn.at2 && !r.mn.at26, '온라인 (온라인 모듈이 없는 묶음 = 쓸 수 없는 기기): does not navigate, shows 이 기기에서는 쓸 수 없습니다 for ~2.5 s (방 화면은 verify_online): ' + JSON.stringify(r.mn));
    say(r.sp.view === 'single' && r.sp.df && r.sp.dv === '보통' && !r.sp.hm && !r.sp.dkb && !r.sp.ct && r.sp.nw && r.sp.bk && !r.sp.cf && r.sp.f === 'nw' && r.sp.nwTxt === '처음부터' && r.sp.bkTxt === '◂ 뒤로' && r.back.view === 'home' && r.back.hm && r.back.f === 'sg',
      'Campaign panel without a save: 난이도 ◂ 보통 ▸ · 처음부터 (highlighted) · ◂ 뒤로 (no 이어하기, no app row) · 뒤로 → home: ' + JSON.stringify({ sp: r.sp, back: r.back }));
    say(r.nw.s1 === 1 && r.nw.beat === 'cruise' && r.nw.ov === 'none' && r.nw.save === 1 && r.nw.ls === '1' && !r.nw.cf && r.ttl.view === 'home' && !r.ttl.sp && r.ttl.ov === 'grid' && r.ttl.music === 'calm' && r.ttl.ct && r.ttl.ctl === '스토리 1 — 서강시 : 전쟁의 시작' && r.ttl.f === 'ct' && !r.errs.length && !logs.length,
      '처음부터 (no save) starts Story 1 at once and saves 1 · 처음 화면 → home with the panel closed · 이어하기 now shows 스토리 1: ' + JSON.stringify({ nw: r.nw, ttl: r.ttl, errs: r.errs, logs: logs.slice(0, 3) }));
    await p.close();
  }

  // 2) 키보드: Enter = 캠페인 · 누르고 있는 Enter(자동 반복)는 아무 일 없음 · Esc · Backspace = 뒤로 · 홈의 Esc 는 일시정지 메뉴가 아님 · 숫자 1~5 없음 · ↑ ↓ · 확인(취소에서 시작)
  if (want('keys')) {
    const [p, logs] = await open('&lang=ko&desktop');
    const r = await ev(p, `const o={};
      K('Enter');o.e1={view:H.v};for(let n=0;n<4;n++){K('Enter',1);run(1);}o.e1.rep={...st(),view:H.v};
      K('Escape');o.esc1={view:H.v};for(let n=0;n<3;n++){K('Escape',1);run(1);}K('Escape');run(2);o.esc2=st();
      K('Enter');K('Backspace');o.bs=st();
      for(const d of [1,2,3,4,5])K('Digit'+d);run(2);o.dig={...st(),f:fc()};
      K('ArrowDown');o.ad=fc();K('Enter');o.mn=$q('#ov .mn').classList.contains('on')&&H.v==='home';K('ArrowUp');o.au=fc();K('ArrowUp');o.au2=fc();K('ArrowDown');
      // 저장 4: 이어하기에서 시작 · ↓ 처음부터 · ↓ 뒤로 · ↓ 다시 이어하기 · Enter = 스토리 4
      G.story.save(4);G.story.title();K('Enter');o.s4={f:fc(),ctl:$q('#ov .ct small').textContent};K('ArrowDown');o.s4.f1=fc();K('ArrowDown');o.s4.f2=fc();K('ArrowDown');o.s4.f3=fc();K('ArrowDown');o.s4.f4=fc();K('Enter');run(3);o.s4.after={...st(),beat:G.story4.S.beat};
      for(let n=0;n<4;n++){K('Enter',1);run(1);}o.s4.held=st();
      // 처음부터 확인: 취소에서 시작 · Enter(취소) · Esc · ↑ 시작 → 스토리 1 · 저장 1
      G.story.title();K('Enter');K('ArrowDown');o.cf={f:fc()};K('Enter');o.cf.open={cf:H.cf,f:fc(),txt:$q('#ov .cf p').textContent,btn:$a('#ov .cf button').map(e=>e.textContent),ct:vis($q('#ov .ct')),nw:vis($q('#ov .nw'))};
      K('Enter');o.cf.cancel={cf:H.cf,view:H.v,f:fc(),save:G.story.saved()};K('Enter');K('Escape');o.cf.esc={cf:H.cf,view:H.v};K('Enter');for(let n=0;n<3;n++)K('Enter',1);o.cf.rep={cf:H.cf,s1:G.story.S.on};
      K('ArrowUp');o.cf.up=fc();K('Enter');run(3);o.cf.go={...st(),beat:G.story.S.beat};
      o.errs=G.errors.slice();return o;`);
    say(r.e1.view === 'single' && r.e1.rep.view === 'single' && !r.e1.rep.s1 && !r.e1.rep.on.length && r.esc1.view === 'home' && r.esc2.view === 'home' && r.esc2.menu === '' && !r.esc2.paused && r.esc2.ov === 'grid'
      && r.bs.view === 'home' && r.dig.view === 'home' && !r.dig.s1 && !r.dig.on.length && r.dig.f === 'sg',
      'keys: Enter on home = 캠페인 · held Enter (repeat) does nothing · Esc / Backspace = back · Esc on home opens no pause menu · Digit1–5 do nothing: ' + JSON.stringify({ e1: r.e1, esc1: r.esc1, esc2: r.esc2, bs: r.bs, dig: r.dig }));
    say(r.ad === 'mt' && r.mn && r.au === 'sg' && r.au2 === 'mt', 'keys: ↑ ↓ move the highlight (wraps) · Enter on 온라인 = the note (no online module here): ' + JSON.stringify({ ad: r.ad, mn: r.mn, au: r.au, au2: r.au2 }));
    say(r.s4.f === 'ct' && r.s4.ctl === '스토리 4 — 폐허가 된 서강 : 고혁명의 배신' && r.s4.f1 === 'nw' && r.s4.f2 === 'bk' && r.s4.f3 === 'df' && r.s4.f4 === 'ct' && JSON.stringify(r.s4.after.on) === '[4]' && r.s4.after.beat === 'intro' && r.s4.after.ov === 'none' && r.s4.after.save === 4 && !r.s4.after.s1
      && JSON.stringify(r.s4.held.on) === '[4]', 'keys with a save (Story 4): Campaign panel starts on 이어하기 · ↓ 처음부터 · 뒤로 · wraps to the 난이도 row · ↓ 이어하기 · Enter = 이어하기 → Story 4 from its start (save kept): ' + JSON.stringify(r.s4));
    const c = r.cf;
    say(c.f === 'nw' && c.open.cf === 1 && c.open.f === 'cn' && c.open.txt === '이어하기 기록(스토리 4)이 지워집니다. 처음부터 시작할까요?' && JSON.stringify(c.open.btn) === '["시작","취소"]' && !c.open.ct && !c.open.nw
      && c.cancel.cf === 0 && c.cancel.view === 'single' && c.cancel.f === 'nw' && c.cancel.save === 4 && c.esc.cf === 0 && c.esc.view === 'single' && c.rep.cf === 1 && !c.rep.s1 && c.up === 'cy'
      && c.go.s1 === 1 && c.go.beat === 'cruise' && !c.go.on.length && c.go.save === 1 && !r.errs.length && !logs.length,
      'keys: 처음부터 with a Story 4 save asks first (starts on 취소) · Enter on 취소 / Esc close it (save kept) · held Enter does nothing · ↑ 시작 + Enter → Story 1, save 1: ' + JSON.stringify(c) + (r.errs.length || logs.length ? ' ' + JSON.stringify([r.errs, logs.slice(0, 3)]) : ''));
    await p.close();
  }

  // 3) 저장: 처음부터 → 장 넘김 → 스토리 2 저장 → 새로고침 → 이어하기(스토리 2) → 스토리 2 처음 · 처음부터 확인 → 취소 / 시작 · 저장 1 이면 확인 없음
  if (want('save')) {
    const [p, logs] = await open('&lang=ko&desktop');
    const a = await ev(p, `const o={fresh:{save:G.story.saved(),ls:localStorage.getItem('skw-campaign')}};$q('#ov .sg').click();o.fresh.ct=vis($q('#ov .ct'));$q('#ov .nw').click();run(5);
      G.story.go('end');run(90);o.s2={...st(),ls:localStorage.getItem('skw-campaign')};return o;`);
    await p.reload(); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    const r = await ev(p, `run(3);const o={boot:{...st(),ls:localStorage.getItem('skw-campaign')}};$q('#ov .sg').click();o.sp={ct:vis($q('#ov .ct')),ctl:$q('#ov .ct small').textContent,f:fc()};
      $q('#ov .ct').click();run(3);o.go={...st(),beat:G.story2.S.beat,village:!!G.village.on};
      G.story.title();$q('#ov .sg').click();$q('#ov .nw').click();o.ask={cf:H.cf,txt:$q('#ov .cf p').textContent,s:st()};$q('#ov .cn').click();o.cancel={cf:H.cf,view:H.v,save:G.story.saved()};
      $q('#ov .nw').click();$q('#ov .cy').click();run(3);o.yes={...st(),beat:G.story.S.beat};
      G.story.title();$q('#ov .sg').click();$q('#ov .nw').click();run(3);o.one={...st()};// 저장 1: 지울 것이 없음 → 확인 없이 바로
      o.errs=G.errors.slice();return o;`);
    say(a.fresh.save === 0 && a.fresh.ls === null && !a.fresh.ct && JSON.stringify(a.s2.on) === '[2]' && a.s2.save === 2 && a.s2.ls === '2' && r.boot.save === 2 && r.boot.ls === '2' && r.boot.ov === 'grid' && r.boot.view === 'home'
      && r.sp.ct && r.sp.ctl === '스토리 2 — 북한 마을 : 5일전으로' && r.sp.f === 'ct' && JSON.stringify(r.go.on) === '[2]' && r.go.beat === 'square' && r.go.village && r.go.ov === 'none' && r.go.save === 2,
      'save: fresh = no 이어하기 · campaign reaches Story 2 → saved 2 · survives a reload · 이어하기 (스토리 2 line) starts Story 2 from the beginning: ' + JSON.stringify({ a, boot: r.boot, sp: r.sp, go: r.go }));
    say(r.ask.cf === 1 && /스토리 2/.test(r.ask.txt) && !r.ask.s.s1 && r.cancel.cf === 0 && r.cancel.view === 'single' && r.cancel.save === 2 && r.yes.s1 === 1 && r.yes.beat === 'cruise' && r.yes.save === 1
      && r.one.s1 === 1 && !r.one.cf && r.one.save === 1 && !r.errs.length && !logs.length,
      'save: 처음부터 over a Story 2 save → confirm (취소 keeps it · 시작 → Story 1, save 1) · a Story 1 save starts without asking: ' + JSON.stringify({ ask: r.ask, cancel: r.cancel, yes: r.yes, one: r.one, errs: r.errs, logs: logs.slice(0, 3) }));
    await p.close();
  }

  // 3b) 0.20 진행 기록 옮기기: 옛 'skw-progress'(끝낸 스토리 배열)만 있으면 이어하기 = 가장 큰 번호 + 1 · 스토리 5 를 끝냈으면 저장 없음 · 망가진 값은 버림
  //     · 새 저장('skw-campaign')이 이미 있으면 그대로 · 어느 경우든 옛 기록은 지움 (페이지마다 새 저장소 — 넣는 것은 처음 한 번만)
  if (want('migrate')) {
    const out = [];
    for (const [old, cur, exp, end] of [['[1,2]', null, 3, 0], ['[3]', null, 4, 0], ['[1,2,3,4]', null, 5, 0], ['[1,2,3,4,5]', null, 0, 1], ['[5]', null, 0, 1], ['[1,2]', '4', 4, 0], ['[1,2,3,4,5]', '3', 3, 1], ['[5]', '2', 2, 1], ['[]', null, 0, 0], ['oops', null, 0, 0], ['[4,"5"]', null, 0, 1]]) {
      const init = `try{if(!sessionStorage.getItem('skw-mig-test')){sessionStorage.setItem('skw-mig-test','1');localStorage.setItem('skw-progress',${JSON.stringify(old)});${cur ? `localStorage.setItem('skw-campaign',${JSON.stringify(cur)});` : ''}}}catch(e){}`;
      const [p, logs] = await open('&lang=ko&desktop', undefined, {}, init);
      const r = await ev(p, `const o={save:G.story.saved(),ls:localStorage.getItem('skw-campaign'),left:localStorage.getItem('skw-progress'),end:localStorage.getItem('skw-ending'),seen:G.story.seen(),cd:shown($q('#ov .cd'))};$q('#ov .sg').click();o.ct=vis($q('#ov .ct'));o.df=shown($q('#ov .df'));o.lv=G.diff.lv;o.errs=G.errors.slice();return o;`);
      out.push({ old, cur, exp, endW: end, ...r, logs: logs.slice(0, 2) });
      await p.close();
    }
    say(out.every(c => c.save === c.exp && c.ls === (c.exp ? String(c.exp) : null) && c.left === null && c.ct === !!c.exp && !c.errs.length && !c.logs.length),
      'migrate: 0.20 skw-progress → 이어하기 = highest finished + 1 (none after Story 5) · an existing skw-campaign wins · old key removed: ' + JSON.stringify(out.map(c => [c.old, c.cur, c.exp, c.save, c.ls, c.left === null ? 'gone' : c.left, c.ct, c.errs, c.logs])));
    say(out.every(c => c.end === (c.endW ? '1' : null) && c.seen === c.endW && c.cd === !!c.endW && c.df === true && c.lv === 'normal'),
      'migrate: Story 5 in the 0.20 list (with or without an existing skw-campaign) = ending seen → skw-ending set before the old key goes, 크레딧 button shown · no 5 = nothing unlocked · 난이도 row (보통) always there (1.06): ' + JSON.stringify(out.map(c => [c.old, c.cur, c.end, c.seen, c.cd, c.df, c.lv])));
  }

  // 4) 저장소가 막힘 (localStorage 접근이 예외): 홈 · 캠페인 칸(처음부터만) · 시작 · 이번 실행 동안은 이어하기 · 장 넘김 → 오류 없음
  if (want('blocked')) {
    const [p, logs] = await open('&lang=ko&desktop', undefined, {}, () => { Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } }); });
    const r = await ev(p, `const o={};try{localStorage.length;o.ls='open';}catch(e){o.ls='blocked';}
      o.home={...st(),hm:vis($q('#ov .hm'))};$q('#ov .sg').click();o.sp={ct:vis($q('#ov .ct')),nw:vis($q('#ov .nw'))};$q('#ov .nw').click();run(5);o.s1=st();
      G.story.go('end');run(90);o.s2=st();G.story.title();$q('#ov .sg').click();o.mem={ct:vis($q('#ov .ct')),ctl:$q('#ov .ct small').textContent};$q('#ov .ct').click();run(3);o.cont=st();
      o.errs=G.errors.slice();return o;`);
    say(r.ls === 'blocked' && r.home.ov === 'grid' && r.home.hm && !r.sp.ct && r.sp.nw && r.s1.s1 === 1 && JSON.stringify(r.s2.on) === '[2]' && r.s2.save === 2 && r.mem.ct && r.mem.ctl === '스토리 2 — 북한 마을 : 5일전으로' && JSON.stringify(r.cont.on) === '[2]'
      && !r.errs.length && !logs.length, 'storage blocked: home works, Campaign panel shows only 처음부터, Story 1 → chapter card → Story 2, 이어하기 kept in memory for this session, no errors: ' + JSON.stringify(r) + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }

  // 5) 캠페인 장 넘김: 1→2 (4초 · 처음 .4초와 자동 반복 무시) · 2→3 (Space) · 3→4 (Esc = 일시정지 메뉴 · 멈춤 → Enter) · 4→5 (클릭) · 취소(처음 화면으로 · 장면 점프) · 스토리 5 끝 카드
  if (want('chain')) {
    const [p, logs] = await open('&lang=ko&desktop', { width: 960, height: 540 });
    const r = await ev(p, `const o={};const scn=()=>({cabin:!!G.cabin.on,village:!!G.village.on,palace:!!G.palace.on,ruins:!!G.ruins.on,grounds:!!G.grounds.on,timeK:G.timeK,ext:G.ruins.ext==null?null:1,bound:!!G.arms.bound});
      const card=()=>({h2:($q('#end .tr h2')||{}).textContent,nx:($q('#end .tr .nx b')||{}).textContent,ns:($q('#end .tr .ns')||{}).textContent,pl:($q('#end .tr .nx p')||{}).textContent,ts:($q('#end .tr .ts')||{}).textContent});
      const until=(f,max)=>{let i=0;for(;i<max&&!f();i++)run(1);return +(i*.05).toFixed(2);};
      $q('#ov .sg').click();$q('#ov .nw').click();run(3);
      // 1→2
      G.story.go('end');o.c1={...st(),...card(),win:G.story.S.win,beat:G.story.S.beat,sk:getComputedStyle($q('#sk')).display};
      K('Enter');run(2);o.c1.early=st().card;K('Space',1);K('Enter',1);run(2);o.c1.rep=st().card;
      o.c1.t=+(G.story.TR.t).toFixed(2)+until(()=>G.story2.on,200);o.c1.after={...st(),...scn(),beat:G.story2.S.beat,music:G.sfx.mode(),keys:Object.keys(G.keys).filter(k=>G.keys[k])};
      G.desktop.pause();o.c1.pause=$q('#dk').innerText.split('\\n').find(l=>/스토리 2/.test(l))||'';G.desktop.resume();
      // 2→3: 새로 누른 Space
      G.story2.go('end');run(2);o.c2={...st(),...card()};run(8);G.keys.Space=true;K('Space');run(1);o.c2.after={...st(),...scn(),beat:G.story3.S.beat};G.keys.Space=false;K('Space',0,'keyup');
      // 3→4: Esc = 일시정지 메뉴 (끝난 스토리 3 이 카드 뒤에서 켜져 있음) · 일시정지 동안 실제 G.tick 으로 5초 → 그대로 · 풀고 Enter
      G.story3.go('end');run(2);o.c3={...st(),...card()};run(8);K('Escape');o.c3.esc={menu:G.desktop.menu,paused:!!G.paused};const t0=G.story.TR.t;await G.test.run(100,.05);o.c3.held={tr:G.story.TR.n,dt:+(G.story.TR.t-t0).toFixed(3),card:st().card};
      G.desktop.resume();K('Enter');run(1);o.c3.after={...st(),...scn(),beat:G.story4.S.beat};
      // 4→5: 카드 클릭
      G.story4.go('end');run(10);o.c4={...st(),...card()};$q('#end').click();run(1);o.c4.after={...st(),...scn(),beat:G.story5.S.beat};
      // 취소: 일시정지 메뉴 → 처음 화면으로 (장 넘김 없음) · 장면 점프 (다시 시작 길)
      G.story.title();G.story.begin(4);G.story4.go('end');run(5);o.x1s=G.story.saved();G.desktop.pause();G.desktop.toTitle();run(100);o.x1=st();$q('#ov .sg').click();o.x1.ctl=$q('#ov .ct small').textContent;$q('#ov .sp .bk').click();
      G.story.begin(2);G.story2.go('end');run(3);o.x2={card:st().card};G.story2.go('square');run(100);o.x2.after={...st(),beat:G.story2.S.beat};
      // 스토리 5 끝: 크레딧(이어하기 기록 지움) → 끝 카드 = 처음 화면만 → 홈 (캠페인 칸: 처음부터만)
      G.story.title();G.story.play(5);run(3);o.c5={save0:G.story.saved()};G.story5.go('credits');run(3);o.c5.cr={on:G.credits.on,save:G.story.saved()};G.credits.skip();run(3);
      o.c5.end={...st(),btn:$a('#end button').map(e=>e.textContent),h2:($q('#end h2')||{}).textContent};$q('#end button').click();run(3);o.c5.home=st();$q('#ov .sg').click();o.c5.ct=vis($q('#ov .ct'));o.c5.nw=vis($q('#ov .nw'));
      o.errs=G.errors.slice();return o;`);
    const c1 = r.c1, A = c1.after;
    say(c1.card && c1.h2 === '스토리 1 — 끝' && c1.nx === '스토리 2 — 북한 마을 : 5일전으로' && c1.ns === '조선민주주의인민공화국편' && c1.pl === '플레이어: 북한 군인(동무) · AKM 소총' && c1.ts === 'Space · 건너뛰기 ▸' && c1.win === true && c1.beat === 'end' && c1.s1 === 1 && c1.sk === 'none'
      && c1.early && c1.rep && c1.t >= 3.95 && c1.t <= 4.15 && c1.save === 2, 'chain 1→2: card (save already 2) 스토리 1 — 끝 + next chapter (CH title · 편 · player line) · fresh Enter in the first .4 s and held keys (repeat) do not skip · switches after ' + c1.t + ' s: ' + JSON.stringify(c1).slice(0, 600));
    say(JSON.stringify(A.on) === '[2]' && !A.s1 && A.beat === 'square' && A.ov === 'none' && A.end === 'none' && !A.card && A.save === 2 && !A.cabin && A.village && !A.palace && !A.ruins && !A.grounds && A.timeK === 1 && A.music === 'calm' && !A.keys.length && /스토리 2 — 북한 마을/.test(c1.pause),
      'chain 1→2: Story 2 starts exactly like begin(2) (only Story 2 on, Story 1 off, village scene, save 2, keys cleared, pause menu names Story 2): ' + JSON.stringify({ A, pause: c1.pause }));
    say(r.c2.card && r.c2.h2 === '스토리 2 — 끝' && r.c2.nx === '스토리 3 — 북한 주석궁 : 다시 지금 북한으로' && JSON.stringify(r.c2.after.on) === '[3]' && r.c2.after.beat === 'meet' && r.c2.after.palace && !r.c2.after.village && r.c2.after.save === 3,
      'chain 2→3: a fresh Space skips the card → Story 3 (palace, save 3): ' + JSON.stringify(r.c2));
    say(r.c3.card && r.c3.h2 === '스토리 3 — 끝' && r.c3.nx === '스토리 4 — 폐허가 된 서강 : 고혁명의 배신' && r.c3.esc.menu === 'pause' && r.c3.esc.paused && r.c3.held.tr === 3 && r.c3.held.dt === 0 && r.c3.held.card
      && JSON.stringify(r.c3.after.on) === '[4]' && r.c3.after.beat === 'intro' && r.c3.after.ruins && !r.c3.after.palace && r.c3.after.save === 4,
      'chain 3→4: Esc on the card opens the pause menu, the card waits while paused (5 s of real G.tick), Enter skips → Story 4 (save 4): ' + JSON.stringify(r.c3));
    say(r.c4.card && r.c4.h2 === '스토리 4 — 끝' && r.c4.nx === '스토리 5 — 주석궁 외부, 폐허가 된 서강시 : 복수' && JSON.stringify(r.c4.after.on) === '[5]' && r.c4.after.beat === 'intro' && r.c4.after.save === 5 && r.c4.after.ruins,
      'chain 4→5: a click on the card skips → Story 5 (save 5): ' + JSON.stringify(r.c4));
    say(r.x1s === 5 && r.x1.save === 5 && r.x1.ctl === '스토리 5 — 주석궁 외부, 폐허가 된 서강시 : 복수' && r.x2.card && r.c2.save === 3 && r.c3.save === 4 && r.c4.save === 5,
      'chain save: the finished chapter is saved when its card appears (card 2→3 save 3 · 3→4 save 4 · 4→5 save 5) · 처음 화면으로 from a card keeps it → 이어하기 = the next story: ' + JSON.stringify({ x1s: r.x1s, x1: r.x1, c2: r.c2.save, c3: r.c3.save, c4: r.c4.save }));
    say(r.x1.ov === 'grid' && r.x1.view === 'home' && !r.x1.tr && !r.x1.on.length && !r.x1.s1 && r.x1.end === 'none' && r.x2.card && JSON.stringify(r.x2.after.on) === '[2]' && r.x2.after.beat !== 'end' && !r.x2.after.tr,
      'chain cancel: 처음 화면으로 from the pause menu during a card stays on the home · a scene jump (restart) cancels the pending switch: ' + JSON.stringify({ x1: r.x1, x2: r.x2 }));
    const c5 = r.c5;
    say(c5.save0 === 5 && c5.cr.on && c5.cr.save === 0 && c5.end.end === 'grid' && !c5.end.card && c5.end.h2 === '스토리 5 — 끝' && JSON.stringify(c5.end.btn) === '["처음 화면"]' && c5.home.ov === 'grid' && c5.home.view === 'home' && !c5.home.on.length && !c5.ct && c5.nw
      && !r.errs.length && !logs.length, 'Story 5: credits clear the save · final card has only 처음 화면 → home, Campaign panel offers only 처음부터: ' + JSON.stringify(c5) + (r.errs.length || logs.length ? ' ' + JSON.stringify([r.errs, logs.slice(0, 3)]) : ''));
    await p.close();
  }

  // 6) 스토리 2 의 두 갈래(처형 · 거절) — 둘 다 대본의 결말 → 장 넘김 → 스토리 3 (실제 진행, Space 빨리 감기)
  if (want('s2')) {
    for (const ch of ['execute', 'refuse']) {
      const [p, logs] = await open('&lang=ko&desktop', { width: 960, height: 540 });
      const r = await ev(p, `G.story.save(2);G.story.title();$q('#ov .sg').click();$q('#ov .ct').click();run(3);const S2=G.story2,S=S2.S,o={start:st()};S2.go('${ch}');const beats=[];let last='',i=0;
        for(;i<4000&&!st().card;i++){G.keys.Space=true;run(1);if(S.beat!==last){beats.push(S.beat);last=S.beat;}}G.keys.Space=false;
        o.beats=beats;o.choice=S.choice;o.t=+(i*.05).toFixed(1);o.card={...st(),txt:$q('#end').innerText.replace(/\\s+/g,' ')};let j=0;for(;j<200&&!G.story3.on;j++)run(1);o.after={...st(),beat:G.story3.S.beat,t:+(j*.05).toFixed(2)};
        o.errs=G.errors.slice();return o;`);
      say(JSON.stringify(r.start.on) === '[2]' && r.choice === ch && r.beats.includes('burn') && r.beats.includes('end') && /스토리 2 — 끝/.test(r.card.txt) && /스토리 3 — 북한 주석궁/.test(r.card.txt) && JSON.stringify(r.after.on) === '[3]' && r.after.beat === 'meet' && r.after.save === 3
        && r.after.t >= 3.9 && r.after.t <= 4.2 && !r.errs.length && !logs.length, `Story 2 ${ch} branch is a scripted ending → chapter card → Story 3 (beats ${r.beats.join(' ')}, ${r.t} s of steps): ` + JSON.stringify({ card: r.card.txt, after: r.after, errs: r.errs, logs: logs.slice(0, 3) }));
      await p.close();
    }
  }

  // 7) 로고: 홈 <img> (G.logo.clkky 그대로 · 800×612 · 너비 min(150px,16vw)) · 홈 · 캠페인 칸 · 확인 · 업데이트 알림과 겹치지 않음 (PC 1920×1080 · 1280×720 · 1024×768 · 한국어 · 영어) · 크레딧 로고
  if (want('logo')) {
    for (const lang of ['ko', 'en']) for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768]]) {
      const [p, logs] = await open(`&lang=${lang}&desktop`, { width: w, height: h });
      const r = await ev(p, `const im=$q('#ov img.lg'),o={img:{nw:im.naturalWidth,nh:im.naturalHeight,alt:im.alt,same:im.getAttribute('src')===G.logo.clkky.src,png:/^data:image\\/png;base64,/.test(im.getAttribute('src')),vis:vis(im),w:R(im).w,h:R(im).h,want:Math.round(Math.min(150,innerWidth*.16))}};
        const chk=()=>{const L=parts();return {n:L.length,clash:clash(L),out:L.filter(x=>x.l<0||x.t<0||x.r>innerWidth||x.b>innerHeight).map(x=>x.k),hd:hdr()};};
        o.home0=chk();$q('#ov .sg').click();o.single0=chk();$q('#ov .sp .bk').click();
        G.story.save(3);G.story.title();o.home=chk();$q('#ov .mn').style.transition='none';$q('#ov .mt').click();o.note=chk();$q('#ov .sg').click();o.single=chk();$q('#ov .nw').click();o.confirm=chk();$q('#ov .cn').click();o.back=chk();
        o.ct=[1,2,3,4,5].map(n=>{G.story.save(n);G.story.title();$q('#ov .sg').click();const t=G.story.CH[n-1][0],i=t.lastIndexOf(' · ');return {n,want:G.tr(i<0?t:t.slice(0,i)),...ctl()};});
        G.story.save(0);G.story.title();toast();o.toast=chk();
        G.story.begin(5);G.story5.go('credits');run(3);const ck=G.credits.el.querySelector('img.ck');await ck.decode().catch(()=>0);o.cr={nw:ck.naturalWidth,alt:ck.alt,same:ck.getAttribute('src')===G.logo.clkky.src,w:R(ck).w,want:Math.round(Math.min(innerWidth*.3,innerHeight*.4,400)),made:[...G.credits.el.querySelectorAll('.m')].map(e=>e.textContent)[2]};
        // 엔딩을 본 뒤 (위 크레딧이 켬): 홈 = 캠페인 · 온라인 · 크레딧 · 캠페인 칸 = 난이도 줄 + 이어하기 · 처음부터 · 뒤로 · 확인
        G.story.save(3);G.story.title();o.homeE=chk();o.homeE.cd=vis($q('#ov .cd'));$q('#ov .sg').click();o.singleE=chk();o.singleE.df=vis($q('#ov .df'));$q('#ov .nw').click();o.confirmE=chk();$q('#ov .cn').click();G.story.save(0);
        o.miss=[...G.i18n.miss];o.errs=G.errors.slice();return o;`);
      const I = r.img, views = ['home0', 'single0', 'home', 'note', 'single', 'confirm', 'back', 'toast', 'homeE', 'singleE', 'confirmE'];
      say(r.home0.hd === r.single0.hd && ['note', 'single', 'confirm', 'back'].every(v => r[v].hd === r.home.hd) && r.toast.hd === r.home0.hd && r.homeE.hd === r.singleE.hd && r.homeE.hd === r.confirmE.hd && r.homeE.cd && r.singleE.df,
        `logo ${lang} ${w}×${h}: title · logo stay put when switching home · 온라인 note · Campaign panel · confirm · back (and when the update toast appears; and after the ending with 크레딧 · 난이도 shown): ` + JSON.stringify(views.map(v => [v, r[v].hd])));
      say(r.ct.every(c => c.txt === c.want && !c.bad.length && c.sp.length >= 2), `logo ${lang} ${w}×${h}: 이어하기 line = CH title (no 편), lines break only after ':' / ',' (no line starts with ':'; a piece wraps only when it is wider than the button): ` + JSON.stringify(r.ct.map(c => [c.n, c.lines, c.bad, c.sp.map(x => x.t + '@' + x.y)])));
      say(I.nw === 800 && I.nh === 612 && I.alt === 'CLKKY STUDIO' && I.same && I.png && I.vis && Math.abs(I.w - I.want) <= 1 && Math.abs(I.h - I.w * 612 / 800) <= 2 && views.every(v => r[v].n >= 7 && !r[v].clash.length && !r[v].out.length)
        && r.cr.nw === 800 && r.cr.alt === 'CLKKY STUDIO' && r.cr.same && Math.abs(r.cr.w - r.cr.want) <= 1 && r.cr.made === (lang === 'ko' ? '로고 그림 · 목소리 녹음 말고는 그림 · 소리 · 글꼴 파일 없이 HTML 한 파일' : 'One HTML file — no image, sound or font files apart from the logos and the voice recordings')
        && !r.miss.length && !r.errs.length && !logs.length,
        `logo ${lang} ${w}×${h}: home <img> = G.logo.clkky (800×612, ${I.w}×${I.h} px), nothing overlaps or leaves the screen (home · 온라인 note · Campaign panel · confirm · update toast), credits logo ${r.cr.w} px: ` + JSON.stringify(views.map(v => [v, r[v].n, r[v].clash, r[v].out])) + (r.errs.length || logs.length || r.miss.length ? ' ' + JSON.stringify([r.miss, r.errs, logs.slice(0, 3)]) : ''));
      await p.close();
    }
  }

  // 8) 터치 (휴대폰 가로 844×390 · 667×375 · 4:3 1024×768 · 태블릿 1280×720 · 앱 줄): 버튼 44px 이상 · 겹침 없음 · 화면 안 · Android 뒤로 · 탭으로 장 넘김 · 한국어 · 영어
  if (want('touch')) {
    for (const lang of ['ko', 'en']) for (const [w, h] of [[844, 390], [667, 375], [1024, 768], [1280, 720]]) {
      const [p, logs] = await open(`&lang=${lang}&touch&desktop`, { width: w, height: h }, { hasTouch: true });
      const r = await ev(p, `const o={};
        // 누르는 자리: 보이는 버튼 · 언어의 가운데가 그 자신 · 언어는 위아래 ±21px 도 그 자신 (보이는 크기가 작아도 44px)
        const own=(e,x,y)=>{const h=document.elementFromPoint(x,y);return !!h&&(h===e||e.contains(h));};
        const taps=()=>{const o=[];for(const e of $a('#ov button,#ov .lng span').filter(vis)){const q=e.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+q.height/2,k=(e.className||e.textContent).trim().slice(0,12);
          if(!own(e,x,y))o.push(k+':centre');if(q.height<44&&!e.matches('button')&&!(own(e,x,y-21)&&own(e,x,y+21)))o.push(k+':'+Math.round(q.height));}return o;};
        const chk=()=>{const L=parts(),B=$a('#ov button').filter(e=>vis(e)&&!e.closest('.dkup')).map(e=>({k:e.className||e.textContent,...R(e)}));return {n:L.length,clash:clash(L),out:L.filter(x=>x.l<0||x.t<0||x.r>innerWidth||x.b>innerHeight).map(x=>x.k),small:B.filter(x=>x.h<44).map(x=>x.k+':'+x.h).concat(taps()),hd:hdr()};};
        o.home=chk();$q('#ov .mn').style.transition='none';$q('#ov .mt').click();o.note=chk();
        o.back={home:window.skwBack()};$q('#ov .sg').click();o.single0=chk();o.back.sp=window.skwBack();o.back.v=H.v;
        G.story.save(3);G.story.title();o.home3=chk();$q('#ov .sg').click();o.single=chk();$q('#ov .nw').click();o.confirm=chk();o.back.cf=window.skwBack();o.back.cfv=[H.cf,H.v];
        o.ct=[1,2,3,4,5].map(n=>{G.story.save(n);G.story.title();$q('#ov .sg').click();const t=G.story.CH[n-1][0],i=t.lastIndexOf(' · ');return {n,want:G.tr(i<0?t:t.slice(0,i)),...ctl()};});
        G.story.save(0);G.story.title();toast();o.toast=chk();o.toastX=(()=>{const t=R($q('#ov .dkup')),i=R($q('#ov .dkup i'));return i.l>=t.l&&i.r<=t.r&&i.t>=t.t&&i.b<=t.b;})();$q('#ov .sg').click();o.toastSp=chk();$q('#ov .dkup').remove();G.story.title();
        // 엔딩을 본 뒤: 홈 크레딧 · 캠페인 칸 난이도 줄(◂ ▸ 44px) · 확인 · Android 뒤로 = 홈에서 연 크레딧 건너뛰기 (앱 종료 안내 아님)
        G.story.done();G.story.save(3);G.story.title();o.homeE=chk();o.homeE.cd=vis($q('#ov .cd'));$q('#ov .sg').click();o.singleE=chk();o.singleE.df=vis($q('#ov .df'));o.singleE.dfb=$a('#ov .df button').map(e=>R(e)).map(q=>q.w+'x'+q.h);
        $q('#ov .nw').click();o.confirmE=chk();$q('#ov .cn').click();G.story.save(0);
        G.story.title();o.back.crd={open:G.story.credits()};run(2);o.back.crd.on0=G.credits.on;o.back.crd.ret=window.skwBack();run(2);Object.assign(o.back.crd,{on:G.credits.on,ov:$q('#ov').style.display,view:H.v,music:G.sfx.mode(),from:(G.credits.D.ends.slice(-1)[0]||{}).from});o.back.home2=window.skwBack();
        G.story.play(1);run(3);G.story.go('end');run(10);await null;const ts=$q('#end .tr .ts');o.card={ts:R(ts),tsTxt:ts.textContent,vw:innerWidth,vh:innerHeight,back:window.skwBack(),menu:G.desktop.menu};G.desktop.resume();
        o.miss=[...G.i18n.miss];o.errs=G.errors.slice();return o;`);
      await p.touchscreen.tap(w / 2, h / 2); // 장 넘김 카드를 손가락으로 톡
      const t = await ev(p, `run(2);return st();`);
      const views = ['home', 'note', 'single0', 'home3', 'single', 'confirm', 'toast', 'toastSp', 'homeE', 'singleE', 'confirmE'], C = r.card, cr = r.back.crd;
      say(r.home.hd === r.note.hd && r.home.hd === r.single0.hd && r.home3.hd === r.single.hd && r.home3.hd === r.confirm.hd && r.toast.hd === r.toastSp.hd && r.toastX && r.ct.every(c => c.txt === c.want && !c.bad.length)
        && r.homeE.hd === r.singleE.hd && r.homeE.hd === r.confirmE.hd && r.homeE.cd && r.singleE.df,
        `touch ${lang} ${w}×${h}: title · logo stay put across home · note · Campaign panel · confirm (and with the update toast, its × inside it: ${r.toastX}; and after the ending with 크레딧 · 난이도 ${JSON.stringify(r.singleE.dfb)}), 이어하기 line breaks only after ':' / ',': ` + JSON.stringify({ hd: views.map(v => [v, r[v].hd]), ct: r.ct.map(c => [c.n, c.lines, c.bad]) }));
      say(views.every(v => r[v].n >= 5 && !r[v].clash.length && !r[v].out.length && !r[v].small.length) && r.back.home === false && r.back.sp === true && r.back.v === 'home' && r.back.cf === true && JSON.stringify(r.back.cfv) === '[0,"single"]'
        && C.ts.w >= 46 && C.ts.h >= 46 && C.ts.r <= C.vw - 10 && C.ts.b <= C.vh - 8 && C.tsTxt === (lang === 'ko' ? '건너뛰기 ▸' : 'Skip ▸') && C.back === true && C.menu === 'pause'
        && cr.open === true && cr.on0 && cr.ret === true && !cr.on && cr.ov === 'grid' && cr.view === 'home' && cr.music === 'calm' && cr.from === 'home' && r.back.home2 === false
        && JSON.stringify(t.on) === '[2]' && !t.card && !r.miss.length && !r.errs.length && !logs.length,
        `touch ${lang} ${w}×${h}: home · note · Campaign panel · confirm · update toast — buttons ≥44 px (language: tap area ≥44 px), no overlap (toast clear of the language toggle and help), on screen · Android back (home false · panel/confirm close · home credits skip → home) · chapter card skip ${JSON.stringify(C.ts)} + Android back = pause · tap → Story 2: `
        + JSON.stringify(views.map(v => [v, r[v].n, r[v].clash, r[v].out, r[v].small])) + ' ' + JSON.stringify({ back: r.back, after: t }) + (r.errs.length || logs.length || r.miss.length ? ' ' + JSON.stringify([r.miss, r.errs, logs.slice(0, 3)]) : ''));
      await p.close();
    }
  }

  // 9) 영어: 홈 · 온라인 안내 · 캠페인 칸 · 확인 · 장 넘김 카드 1→2 · 4→5 · 끝 카드 — 한국어 없음 · G.i18n.miss 비어 있음
  if (want('en')) {
    const [p, logs] = await open('&lang=en&desktop');
    const r = await ev(p, `const o={};const ov=$q('#ov');o.home=txt(ov);$q('#ov .mn').style.transition='none';$q('#ov .mt').click();o.note=$q('#ov .mn').textContent;
      G.story.save(3);G.story.title();$q('#ov .sg').click();await null;o.single=txt(ov);o.ct=$q('#ov .ct').innerText.replace(/\\s+/g,' ');$q('#ov .nw').click();await null;o.confirm=txt(ov);// await: 사전(MutationObserver)은 마이크로태스크에서 바꿈
      const et=()=>$q('#end').innerText.replace(/\\s+/g,' ').trim();
      $q('#ov .cy').click();run(3);G.story.go('end');run(20);await null;o.c1=et();G.story.TR.t=1;$q('#end').click();run(2);o.s2=G.story2.on;
      G.story.title();G.story.begin(4);G.story4.go('end');run(20);await null;o.c4=et();G.story.TR.t=1;$q('#end').click();run(2);o.s5=G.story5.on;G.story5.go('end');run(2);await null;o.fin=et();
      // 캠페인 칸이 열린 채 언어를 바꾸면 이어하기 줄도 바뀜 (사전이 아니라 ctl() 이 다시 씀)
      G.story.save(3);G.story.title();$q('#ov .sg').click();G.i18n.set('ko');await null;o.swKo=$q('#ov .ct small').textContent;G.i18n.set('en');await null;o.swEn=$q('#ov .ct small').textContent;
      G.story.title();await null;o.home2=txt(ov);
      // 엔딩을 본 뒤: 크레딧 버튼 · 난이도 줄 (보통 = Medium — 자막 크기와 같은 말) · 설정 줄
      G.story.done();G.story.title();await null;o.homeE=txt(ov);$q('#ov .sg').click();await null;const dft=()=>$q('#ov .df').innerText.replace(/\\s+/g,' ').trim();o.df=[dft()];
      for(const l of ['hard','easy','normal']){G.diff.set(l);await null;o.df.push(dft());}o.singleE=txt(ov);o.aria=$a('#ov .df button').map(e=>e.getAttribute('aria-label'));
      G.desktop.settings('title');await null;o.set=$q('#dk [data-k=dif]').previousElementSibling.textContent+' | '+$q('#dk [data-k=dif]').innerText.replace(/\\s+/g,' ');G.desktop.back();
      G.story.credits();run(3);await null;o.cr=G.credits.el.innerText.replace(/\\s+/g,' ').slice(0,60);G.credits.skip();run(2);await null;
      o.miss=[...G.i18n.miss];o.errs=G.errors.slice();return o;`);
    const all = [r.home, r.note, r.single, r.confirm, r.c1, r.c4, r.fin, r.home2, r.homeE, r.singleE, r.set, r.cr].join(' | ');
    say(!KO.test(all) && !r.miss.length && /Campaign/.test(r.home) && /Online/.test(r.home) && !/Coming soon/.test(r.home) && /Settings/.test(r.home) && /Graphics settings/.test(r.home) && /Select · Esc Back/.test(r.home)
      && r.note === 'Not available on this device' && r.ct === 'Continue Story 3 — The Presidential Palace: Back to the Present' && /New Game/.test(r.single) && /◂ Back/.test(r.single)
      && /Your saved progress \(Story 3\) will be erased\. Start a new game\?/.test(r.confirm) && /Start Cancel/.test(r.confirm)
      && /^Story 1 — The End KPA killed 0 \/ 50 Next Chapter Story 2 — A North Korean Village: Five Days Earlier Democratic People's Republic of Korea Player: KPA soldier \(Comrade\) · AKM rifle Space · Skip ▸$/.test(r.c1)
      && /Story 4 — The End Next Chapter Story 5 — Outside the Presidential Palace, Seogang in Ruins: Revenge Republic of Korea Player: Staff Sgt\. Kim Min-cheol · K2C1 rifle · K7 SMG/.test(r.c4)
      && /^Story 5 — The End .* Title Screen$/.test(r.fin) && r.s2 && r.s5 && !/Credits|Difficulty/.test(r.home) && !/Credits|Hard/.test(r.single) && /Difficulty ◂ Medium ▸ Continue New Game ◂ Back/.test(r.single) && /Campaign Online Credits/.test(r.homeE)
      && JSON.stringify(r.df) === JSON.stringify(['Difficulty ◂ Medium ▸', 'Difficulty ◂ Hard ▸', 'Difficulty ◂ Easy ▸', 'Difficulty ◂ Medium ▸']) && JSON.stringify(r.aria) === '["Lower difficulty","Raise difficulty"]' && r.set === 'Difficulty | Easy Medium Hard' && r.swKo === '스토리 3 — 북한 주석궁 : 다시 지금 북한으로' && r.swEn === 'Story 3 — The Presidential Palace: Back to the Present' && !r.errs.length && !logs.length,
      'English: home · 온라인 note · Campaign panel · confirm · chapter cards · final card have no Korean (G.i18n.miss ' + JSON.stringify(r.miss) + '): ' + JSON.stringify(r) + (logs.length ? ' ' + JSON.stringify(logs.slice(0, 3)) : ''));
    await p.close();
  }

  // 11) 엔딩을 본 사람: 크레딧 버튼 · 어려움 — 엔딩 전에는 크레딧 없음 · 난이도 줄은 쉬움 · 보통 (1.06 Option B: 저장된 어려움은 보통으로 · 설정의 어려움 버튼 숨김) → 스토리 5 크레딧이 시작되면(도중에 나가도) 켜짐 · 새로고침 · 처음부터 · 캠페인 끝에도 그대로
  //     · 홈의 크레딧 (키보드 · 버튼 · 끝까지 · 마우스) → 홈 그대로 · 난이도 줄 (키보드 · 클릭 · 저장) · 설정 줄 (처음 화면 · 게임 중) · 저장소가 막혀도
  if (want('ending')) {
    const pre = `try{if(!sessionStorage.getItem('skw-e-test')){sessionStorage.setItem('skw-e-test','1');localStorage.setItem('skw-diff','hard');}}catch(e){}`;
    let [p, logs] = await open('&lang=ko&desktop', undefined, {}, pre);
    let r = await ev(p, `const o={};const lv=()=>({lv:G.diff.lv,m:[G.diff.dmg,G.diff.aim,G.diff.re],on:G.diff.on,ls:localStorage.getItem('skw-diff')});
      // a) 엔딩 전
      o.off={seen:G.story.seen(),end:localStorage.getItem('skw-ending'),cd:shown($q('#ov .cd')),txt:/크레딧/.test($q('#ov').innerText),...lv()};
      G.diff.set('hard');o.off.setH=[G.diff.lv,localStorage.getItem('skw-diff')];G.diff.set('easy');o.off.setE=[G.diff.lv,localStorage.getItem('skw-diff')];G.diff.step(1);o.off.set=G.diff.lv;o.off.cr=G.story.credits();o.off.crOn=G.credits.on;
      $q('#ov .sg').click();o.off.df=shown($q('#ov .df'));o.off.f=fc();o.off.items=$a('#ov .sp>[data-f]').filter(e=>e.style.display!=='none').map(e=>e.className.replace(/ ?\\bf\\b/,''));
      K('ArrowLeft');K('ArrowRight');o.off.lr=G.diff.lv;K('ArrowUp');o.off.up=fc();K('ArrowRight');o.off.r1=G.diff.lv;K('ArrowRight');o.off.r2=G.diff.lv;K('ArrowLeft');o.off.l1=G.diff.lv;K('ArrowLeft');o.off.l2=G.diff.lv;K('ArrowDown');
      G.desktop.settings('title');o.off.row=vis($q('#dk [data-k=dif]'));o.off.hb=vis($q('#dk [data-k=dif] [data-v=hard]'));G.desktop.back();$q('#ov .sp .bk').click();K('ArrowDown');K('ArrowDown');o.off.wrap=fc();
      // b) 스토리 5 결말 → 크레딧이 시작되는 순간 켜짐 → 크레딧 도중 처음 화면으로 (일시정지 메뉴)
      G.story.save(4);G.story.begin(5);G.story5.go('credits');run(3);o.on={cr:G.credits.on,from:G.credits.S.from,end:localStorage.getItem('skw-ending'),seen:G.story.seen(),save:G.story.saved(),...lv()};
      G.desktop.pause();G.desktop.toTitle();run(3);o.home={...st(),cr:G.credits.on,cd:shown($q('#ov .cd')),hm:$a('#ov .hm button').filter(e=>e.style.display!=='none').map(e=>e.firstChild.nodeValue.trim()),f:fc()};
      K('ArrowDown');K('ArrowDown');o.home.f2=fc();K('ArrowDown');o.home.wrap=fc();K('ArrowUp');o.home.up=fc();
      // c) 난이도 줄: 캠페인 칸은 처음부터(저장 없음)에서 시작 · ↑ = 난이도 줄 · ← → · 자동 반복 무시 · Enter = 다음 (어려움 다음 쉬움) · 클릭 ◂ ▸ · 줄의 나머지
      $q('#ov .sg').click();o.sp={df:shown($q('#ov .df')),dv:$q('#ov .df b').textContent,f:fc(),items:$a('#ov .sp>[data-f]').filter(e=>e.style.display!=='none').map(e=>e.className.replace(/ ?\\bf\\b/,''))};
      K('ArrowUp');o.sp.up=fc();const seq=[];const rec=()=>seq.push([G.diff.lv,$q('#ov .df b').textContent,localStorage.getItem('skw-diff'),G.diff.dmg,G.diff.aim,G.diff.re]);
      K('ArrowRight');rec();K('ArrowRight',1);rec();K('ArrowRight');rec();K('Enter');rec();K('Enter',1);rec();K('ArrowLeft');rec();
      $q('#ov .df .du').click();rec();$q('#ov .df .dd').click();rec();$q('#ov .df b').click();rec();$q('#ov .df span').click();rec();o.sp.seq=seq;o.sp.view=H.v;o.sp.s1=G.story.S.on;
      K('ArrowDown');o.sp.down=fc();K('ArrowUp');G.diff.set('normal');o.sp.normal={lv:G.diff.lv,exact:Object.keys(G.diff.T.normal).every(k=>JSON.stringify(G.diff[k])===JSON.stringify(G.diff.T.normal[k])),ls:localStorage.getItem('skw-diff')};
      G.diff.set('hard');K('Escape');o.sp.esc={view:H.v,f:fc()};
      // d) 홈의 크레딧 (저장 3 · 고른 버튼 크레딧): Enter 로 열어도 같은 눌림으로 건너뛰지 않음 · 누르고 있는 Enter 무시 · Esc = 건너뛰기 → 홈 그대로 · 누르고 있는 Esc 무시
      G.story.save(3);G.story.title();run(2);const e0=G.credits.D.ends.length;K('ArrowDown');K('ArrowDown');o.cr={f:fc(),open:{}};
      K('Enter');Object.assign(o.cr.open,{on:G.credits.on,from:G.credits.S.from,cls:G.credits.el.className,disp:getComputedStyle(G.credits.el).display,cred:document.documentElement.classList.contains('cred'),ov:$q('#ov').style.display,music:G.sfx.mode(),bg:getComputedStyle(G.credits.el.querySelector('.bg')).backgroundColor});
      run(40);for(let n=0;n<3;n++){K('Enter',1);run(1);}o.cr.mid={on:G.credits.on,t:+G.credits.S.t.toFixed(2),ov:$q('#ov').style.display,s1:G.story.S.on};
      K('Escape');run(1);for(let n=0;n<3;n++){K('Escape',1);run(1);}K('Escape',0,'keyup');
      const after=()=>({...st(),f:fc(),cr:G.credits.on,cred:document.documentElement.classList.contains('cred'),disp:getComputedStyle(G.credits.el).display,music:G.sfx.mode(),cd:shown($q('#ov .cd')),lv:G.diff.lv});
      o.cr.esc=after();
      // 다시 Enter (고른 버튼 그대로 크레딧) → 건너뛰기 버튼 · 마우스 클릭으로 열기 → 새 Enter = 건너뛰기 · 끝까지 (저절로)
      K('Enter');run(5);o.cr.again=G.credits.on;G.credits.el.querySelector('.sk').click();run(1);o.cr.btn=after();
      $q('#ov .cd').click();run(5);o.cr.mouse=G.credits.on;K('Enter');run(1);K('Enter',0,'keyup');o.cr.enter=after();
      G.story.credits();run(2);G.credits.S.t=G.credits.K.len-.3;run(10);o.cr.end=after();
      o.cr.ends=G.credits.D.ends.slice(e0).map(e=>e.from+':'+e.skip);
      // e) 시작이 막히는 때: 스토리 진행 중 · 이미 크레딧 중
      G.story.begin(3);o.cr.busy=G.story.credits();G.story.title();run(2);o.cr.busyOn=G.credits.on;
      o.errs=G.errors.slice();return o;`);
    const O = r.off, N = r.on, Hm = r.home, P = r.sp, C = r.cr;
    say(O.seen === 0 && O.end === null && !O.cd && !O.txt && O.lv === 'normal' && JSON.stringify(O.m) === JSON.stringify(M3('normal')) && O.on === true && O.ls === 'hard' && JSON.stringify(O.setH) === '["normal","hard"]' && JSON.stringify(O.setE) === '["easy","easy"]' && O.set === 'normal'
      && O.cr === false && !O.crOn && O.df && O.f === 'nw' && JSON.stringify(O.items) === '["df","nw","bk"]' && O.lr === 'normal' && O.up === 'df' && O.r1 === 'easy' && O.r2 === 'normal' && O.l1 === 'easy' && O.l2 === 'normal' && O.row && !O.hb && O.wrap === 'sg',
      'ending: before the ending there is no 크레딧 button and credits() is refused; the 난이도 row is there from the start (Campaign panel 난이도 · 처음부터 · 뒤로, focus on 처음부터) and cycles 쉬움 ⇄ 보통 only (a stored 어려움 plays as 보통 and stays stored, set(hard) refused, the settings row hides 어려움): ' + JSON.stringify(O));
    say(N.cr && N.from === 's5' && N.end === '1' && N.seen === 1 && N.save === 0 && N.lv === 'normal' && JSON.stringify(N.m) === JSON.stringify(M3('normal')) && N.ls === 'normal' && !Hm.cr && Hm.ov === 'grid' && Hm.view === 'home' && JSON.stringify(Hm.hm) === '["캠페인","온라인","크레딧"]' && Hm.cd
      && Hm.f === 'sg' && Hm.f2 === 'cd' && Hm.wrap === 'sg' && Hm.up === 'cd',
      'ending: unlocked the moment Story 5 hands over to the credits (skw-ending=1, campaign save cleared, the chosen skw-diff kept — 1.06) · leaving mid-roll → home 캠페인 · 온라인 · 크레딧 (↑ ↓ wrap over three): ' + JSON.stringify({ N, Hm }));
    const DN = { easy: '쉬움', normal: '보통', hard: '어려움' }, row = lv => [lv, DN[lv], lv, ...M3(lv)];
    const want = ['hard', 'hard', 'easy', 'normal', 'normal', 'easy', 'normal', 'easy', 'normal', 'hard'].map(row);
    say(P.df && P.dv === '보통' && P.f === 'nw' && JSON.stringify(P.items) === '["df","nw","bk"]' && P.up === 'df' && JSON.stringify(P.seq) === JSON.stringify(want) && P.view === 'single' && !P.s1 && P.down === 'nw' && P.normal.lv === 'normal' && P.normal.exact && P.normal.ls === 'normal' && P.esc.view === 'home',
      'ending: Campaign panel 난이도 ◂ 보통 ▸ above 처음부터 (focus starts on 처음부터, ↑ reaches the row) · → / ← / Enter (wraps over three) / ◂ ▸ / row clicks change it at once and save skw-diff · held keys ignored · 보통 = exactly G.diff.T.normal: ' + JSON.stringify(P));
    const home = x => x.ov === 'grid' && x.view === 'home' && !x.cr && !x.cred && x.disp === 'none' && x.end === 'none' && !x.card && x.save === 3 && !x.s1 && !x.on.length && x.menu === '' && !x.paused && x.music === 'calm' && x.cd && x.lv === 'hard';
    say(C.f === 'cd' && C.open.on && C.open.from === 'home' && C.open.cls === 'on h' && C.open.disp === 'block' && C.open.cred && C.open.ov === 'none' && C.open.music === 'credits' && /^rgba\(5, 8, 12, 0\.9/.test(C.open.bg)
      && C.mid.on && C.mid.t > 1.5 && C.mid.ov === 'none' && !C.mid.s1 && home(C.esc) && C.esc.f === 'cd' && C.again && home(C.btn) && C.mouse && home(C.enter) && home(C.end)
      && JSON.stringify(C.ends) === '["home:1","home:1","home:1","home:0"]' && C.busy === false && !C.busyOn && !r.errs.length && !logs.length,
      'ending: home 크레딧 — Enter opens the full roll over a dark backdrop (the same press does not skip it, held Enter ignored), Esc / 건너뛰기 / a fresh Enter / the end return to the home exactly as it was (view, highlighted 크레딧, save 3, 난이도, music calm, no #cr / html.cred / end card / pause menu; held Esc ignored) · refused while a story runs: ' + JSON.stringify(C) + (r.errs.length || logs.length ? ' ' + JSON.stringify([r.errs, logs.slice(0, 3)]) : ''));
    // f) 새로고침: 엔딩 표시 · 난이도(어려움) 그대로 → 처음부터 → 처음 화면 · 캠페인 끝(done)에도 그대로 · 설정 줄 (처음 화면 · 게임 중 일시정지 → 설정: 바로 적용)
    await p.reload(); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    r = await ev(p, `run(3);const o={boot:{seen:G.story.seen(),lv:G.diff.lv,m:[G.diff.dmg,G.diff.aim,G.diff.re],cd:shown($q('#ov .cd')),save:G.story.saved()}};$q('#ov .sg').click();o.boot.dv=$q('#ov .df b').textContent;o.boot.f=fc();
      $q('#ov .nw').click();$q('#ov .cy').click();run(3);o.nw={s1:G.story.S.on,save:G.story.saved()};G.story.title();run(2);o.nw.cd=shown($q('#ov .cd'));o.nw.seen=G.story.seen();
      G.story.done();G.story.title();o.done={seen:G.story.seen(),end:localStorage.getItem('skw-ending'),cd:shown($q('#ov .cd')),lv:G.diff.lv,save:G.story.saved()};
      const seg=()=>$a('#dk [data-k=dif] button').filter(e=>e.classList.contains('on')).map(e=>e.dataset.v).join();
      G.desktop.settings('title');o.set={row:vis($q('#dk [data-k=dif]')),label:vis($q('#dk [data-k=dif]').previousElementSibling),first:$q('#dk .g>span').textContent,on:seg(),btn:$a('#dk [data-k=dif] button').map(e=>e.textContent)};
      $q('#dk [data-k=dif] [data-v=easy]').click();o.set.easy={lv:G.diff.lv,on:seg(),ls:localStorage.getItem('skw-diff'),dmg:G.diff.dmg};G.desktop.back();$q('#ov .sg').click();o.set.dv=$q('#ov .df b').textContent;$q('#ov .sp .bk').click();
      G.story.begin(5);G.story5.go('b2');run(5);G.desktop.pause();o.play={menu:G.desktop.menu};G.desktop.settings('pause');o.play.row=vis($q('#dk [data-k=dif]'));o.play.on=seg();
      $q('#dk [data-k=dif] [data-v=hard]').click();o.play.hard={lv:G.diff.lv,on:seg(),dmg:G.diff.dmg};G.desktop.back();G.desktop.resume();
      const S5=G.story5,S=S5.S;S.plate=100;S.spare=3;S.body=0;const pl0=S.plate;S5.hurt(10);o.play.hit=+(pl0-S.plate).toFixed(3);G.story.title();run(2);
      o.errs=G.errors.slice();return o;`);
    say(r.boot.seen === 1 && r.boot.lv === 'hard' && JSON.stringify(r.boot.m) === JSON.stringify(M3('hard')) && r.boot.cd && r.boot.save === 3 && r.boot.dv === '어려움' && r.boot.f === 'ct'
      && r.nw.s1 === 1 && r.nw.save === 1 && r.nw.cd && r.nw.seen === 1 && r.done.seen === 1 && r.done.end === '1' && r.done.cd && r.done.lv === 'hard' && r.done.save === 0,
      'ending: survives a reload (크레딧 · 난이도 어려움 · save 3 → Campaign panel starts on 이어하기), 처음부터 and the campaign end (done) — the flag is never cleared: ' + JSON.stringify({ boot: r.boot, nw: r.nw, done: r.done }));
    say(r.set.row && r.set.label && r.set.first === '난이도' && r.set.on === 'hard' && JSON.stringify(r.set.btn) === '["쉬움","보통","어려움"]' && r.set.easy.lv === 'easy' && r.set.easy.on === 'easy' && r.set.easy.ls === 'easy' && r.set.easy.dmg === T.easy.dmg && r.set.dv === '쉬움'
      && r.play.menu === 'pause' && r.play.row && r.play.on === 'easy' && r.play.hard.lv === 'hard' && r.play.hard.on === 'hard' && r.play.hard.dmg === T.hard.dmg && r.play.hit === +(10 * T.hard.dmg).toFixed(3) && !r.errs.length && !logs.length,
      'ending: 설정 shows 난이도 쉬움 · 보통 · 어려움 first (from the title and from the pause menu during Story 5), a click applies at once (next hit in battle 2: 10 → 10 × T.hard.dmg plate on 어려움) and the Campaign panel follows: ' + JSON.stringify({ set: r.set, play: r.play, errs: r.errs, logs: logs.slice(0, 3) }));
    await p.close();
    // g) 저장소가 막힘: 엔딩 · 난이도는 이번 실행 동안만 (오류 없음)
    [p, logs] = await open('&lang=ko&desktop', undefined, {}, () => { Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } }); });
    r = await ev(p, `const o={s0:G.story.seen(),cd0:shown($q('#ov .cd'))};G.story.done();G.story.title();o.s1=G.story.seen();o.cd1=shown($q('#ov .cd'));G.diff.set('hard');o.lv=G.diff.lv;o.dmg=G.diff.dmg;
      $q('#ov .sg').click();o.dv=$q('#ov .df b').textContent;$q('#ov .sp .bk').click();o.cr=G.story.credits();run(3);G.credits.skip();run(2);o.after={ov:$q('#ov').style.display,on:G.credits.on};o.errs=G.errors.slice();return o;`);
    say(r.s0 === 0 && !r.cd0 && r.s1 === 1 && r.cd1 && r.lv === 'hard' && r.dmg === T.hard.dmg && r.dv === '어려움' && r.cr === true && r.after.ov === 'grid' && !r.after.on && !r.errs.length && !logs.length,
      'ending: storage blocked → the flag and 난이도 live in memory for this run (no errors): ' + JSON.stringify(r) + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }

  // 12) 1.06 체크포인트 셸 ('skw-cp' — 스토리의 start(o) · 체크포인트 자리는 각 스토리 묶음이 봄): cpGet · 망가진 값 · 아랫줄 · 시험 훅은 저장 안 함 · 캠페인(이어하기)은 저장 · 알림 · 장 넘김 카드 · 처음부터(확인) · done · 처음 화면 · 영어
  if (want('cp')) {
    const CP = n => JSON.stringify({ v: 1, n, beat: 'hall', d: { k: 1 } });
    const init = `try{if(!sessionStorage.getItem('skw-cp-test')){sessionStorage.setItem('skw-cp-test','1');localStorage.setItem('skw-campaign','3');localStorage.setItem('skw-cp',${JSON.stringify(CP(3))});}}catch(e){}`;
    const [p, logs] = await open('&lang=ko&desktop', undefined, {}, init);
    const r = await ev(p, `const o={},C=()=>localStorage.getItem('skw-cp'),reopen=()=>{$q('#ov .sp .bk').click();$q('#ov .sg').click();},cpx=()=>{const e=$q('#ov .ct small .cpx');return e?e.textContent:'';};
      // a) 부팅: 저장 3 + 체크포인트 3 → cpGet · 이어하기 아랫줄 ' · 체크포인트' (다른 스토리 번호는 null)
      $q('#ov .sg').click();o.boot={save:G.story.saved(),get:G.story.cpGet(),get3:G.story.cpGet(3),get2:G.story.cpGet(2),camp:G.story.camp,f:fc(),ctl:$q('#ov .ct small').textContent,cpx:cpx()};
      // b) 망가진 값: 버림 (null) · 저장소에서도 지움 · 아랫줄에서 빠짐
      o.junk=[];for(const j of ['oops','null','[]','7',${JSON.stringify(JSON.stringify({ v: 2, n: 3, beat: 'hall', d: {} }))},${JSON.stringify(CP(2))},${JSON.stringify(JSON.stringify({ v: 1, n: 3, beat: '', d: {} }))},${JSON.stringify(JSON.stringify({ v: 1, n: 3, beat: 'x'.repeat(41), d: {} }))},${JSON.stringify(JSON.stringify({ v: 1, n: 3, beat: 'hall', d: [1] }))},${JSON.stringify(JSON.stringify({ v: 1, n: 3, beat: 'hall', d: 'x' }))},${JSON.stringify(JSON.stringify({ v: 1, n: 3, beat: 7, d: {} }))}]){
        localStorage.setItem('skw-cp',j);reopen();o.junk.push([j.slice(0,24),G.story.cpGet(),C(),cpx()]);}
      // c) 시험 훅 (캠페인이 아님): cp 는 메모리에만 — 저장소 · 이어하기 그대로
      o.hook={w:G.story.cp(3,'esc1',{k:2}),ls:C(),mem:G.story.cpm,get:G.story.cpGet(),bad:[G.story.cp(0,'x',{}),G.story.cp(6,'x',{}),G.story.cp(3,'',{}),G.story.cp(3,7,{})]};
      // d) 캠페인: 이어하기 (체크포인트 있음) → play(3, cpGet) → camp 3 → cp 가 저장소에 · 다른 스토리 번호는 거부 · JSON 이 안 되는 d 는 거부 (예외 없음) · 알림 1.6초
      localStorage.setItem('skw-cp',${JSON.stringify(CP(3))});reopen();o.camp={cpx:cpx()};$q('#ov .ct').click();run(3);
      Object.assign(o.camp,{camp:G.story.camp,s3:G.story3.on,save:G.story.saved()});
      o.camp.w=G.story.cp(3,'esc1',{k:5,kit:G.arms.snap()});o.camp.ls=JSON.parse(C()||'null');o.camp.get=G.story.cpGet();
      o.camp.w4=G.story.cp(4,'lz',{});o.camp.ls4=JSON.parse(C()||'null').n;
      G.story.cpToast();o.camp.t0=$q('#cpt').classList.contains('on');run(20);o.camp.t1=$q('#cpt').classList.contains('on');run(20);o.camp.t2=$q('#cpt').classList.contains('on');
      // e) 장 넘김 카드 (스토리 3 끝) → 지움 · 저장 4 → 처음 화면 = 캠페인 끝 (cp 는 저장소에 쓰지 않음)
      o.card={ok:G.story.next(3),ls:C(),save:G.story.saved(),get:G.story.cpGet()};G.story.title();run(2);o.card.camp=G.story.camp;o.card.w=G.story.cp(4,'lz',{});o.card.ls2=C();
      // f) 처음부터: 저장 1 + 체크포인트 → 확인 (취소 = 그대로) → 시작 = 지우고 스토리 1
      G.story.save(1);localStorage.setItem('skw-cp',${JSON.stringify(JSON.stringify({ v: 1, n: 1, beat: 'k1', d: {} }))});G.story.title();$q('#ov .sg').click();o.nw={cpx:cpx()};$q('#ov .nw').click();o.nw.cf=H.cf;o.nw.txt=$q('#ov .cf p').textContent;
      $q('#ov .cn').click();o.nw.cancel={cf:H.cf,ls:!!C(),save:G.story.saved()};$q('#ov .nw').click();$q('#ov .cy').click();run(3);o.nw.go={s1:G.story.S.on,ls:C(),save:G.story.saved(),camp:G.story.camp};G.story.title();run(2);
      // g) 캠페인 끝 (done) → 지움 · 영어 아랫줄
      G.story.save(2);localStorage.setItem('skw-cp',${JSON.stringify(JSON.stringify({ v: 1, n: 2, beat: 'gather', d: {} }))});G.story.title();$q('#ov .sg').click();o.en={ko:cpx()};
      G.i18n.set('en');reopen();o.en.en=cpx();o.en.miss=[...(G.i18n.miss||[])].filter(x=>/체크포인트/.test(x));G.i18n.set('ko');
      G.story.done();o.done={ls:C(),save:G.story.saved(),get:G.story.cpGet(2)};G.story.title();o.errs=G.errors.slice();return o;`);
    const J = r.junk.filter(j => j[1] !== null || j[2] !== null || j[3]);
    say(r.boot.save === 3 && JSON.stringify(r.boot.get) === '{"beat":"hall","d":{"k":1}}' && JSON.stringify(r.boot.get3) === JSON.stringify(r.boot.get) && r.boot.get2 === null && r.boot.camp === 0 && r.boot.f === 'ct' && r.boot.cpx === '· 체크포인트' && /^스토리 3/.test(r.boot.ctl) && r.junk.length === 11 && !J.length,
      'cp: a stored checkpoint for the saved story → cpGet {beat, d} and 이어하기 line + \' · 체크포인트\' (another story number → null) · junk (bad JSON, v≠1, other story, empty / 41-char / non-string beat, array / string d) is dropped and removed from storage: ' + JSON.stringify({ boot: r.boot, bad: J }));
    const h = r.hook, c = r.camp;
    say(h.w === false && h.ls === null && h.mem && h.mem.beat === 'esc1' && h.mem.camp === false && h.get === null && h.bad.every(x => x === false)
      && c.cpx === '· 체크포인트' && c.camp === 3 && c.s3 && c.save === 3 && c.w === true && c.ls && c.ls.v === 1 && c.ls.n === 3 && c.ls.beat === 'esc1' && c.ls.d.k === 5 && c.ls.d.kit && c.ls.d.kit.v === 1 && c.get.beat === 'esc1'
      && c.w4 === false && c.ls4 === 3 && c.t0 && c.t1 && !c.t2,
      'cp: a test-hook run keeps checkpoints in memory only (storage untouched, bad n / beat refused) · 이어하기 = campaign run (camp 3) → cp() writes {v:1,n,beat,d} with the G.arms snapshot · another story number is refused · toast ≈1.6 s: ' + JSON.stringify({ hook: h, camp: { ...c, ls: c.ls && { n: c.ls.n, beat: c.ls.beat, k: c.ls.d.k } } }));
    const d = r.card, n = r.nw;
    say(d.ok === true && d.ls === null && d.save === 4 && d.get === null && d.camp === 0 && d.w === false && d.ls2 === null
      && n.cpx === '· 체크포인트' && n.cf === 1 && /스토리 1/.test(n.txt) && n.cancel.cf === 0 && n.cancel.ls && n.cancel.save === 1 && n.go.s1 === 1 && n.go.ls === null && n.go.save === 1 && n.go.camp === 1
      && r.en.ko === '· 체크포인트' && r.en.en === '· Checkpoint' && !r.en.miss.length && r.done.ls === null && r.done.save === 0 && r.done.get === null && !r.errs.length && !logs.length,
      'cp: the chapter card clears it (save 4) · 처음 화면 ends the campaign run (cp no longer stored) · 처음부터 over a Story 1 checkpoint asks first (취소 keeps it, 시작 clears it and starts Story 1 as a campaign run) · done() clears it · EN line \' · Checkpoint\': ' + JSON.stringify({ card: d, nw: n, en: r.en, done: r.done, errs: r.errs, logs: logs.slice(0, 3) }));
    await p.close();
  }

  // 10) 스크린숏 (사람이 보고 확인): --shots=<폴더> · deviceScaleFactor 1
  if (want('shots')) {
    const dir = SHOTS || path.join(require('os').tmpdir(), 'skw-home-shots'); fs.mkdirSync(dir, { recursive: true });
    const snap = async (p, name) => { await p.evaluate(`(async()=>{await G.test.run(2);})()`); await p.waitForTimeout(1300); await p.screenshot({ path: path.join(dir, name + '.png') }); };
    const VIEWS = [['home', ''], ['single', `G.story.save(3);G.story.title();$q('#ov .sg').click();`], ['confirm', `G.story.save(3);G.story.title();$q('#ov .sg').click();$q('#ov .nw').click();`],
      ['multi', `G.story.save(0);G.story.title();$q('#ov .mt').click();`], ['card', `G.story.save(0);G.story.play(1);run(3);G.story.go('end');run(3);`],
      // 크레딧: 개발사 로고가 화면 가운데에 오는 때로 (스크롤은 처음엔 일정한 속도: 진행 = t / (SCROLL - DEC/2))
      ['credits', `G.story.begin(5);G.story5.go('credits');run(3);{const C=G.credits,S=C.S,ck=C.el.querySelector('img.ck');await ck.decode().catch(()=>0);run(1);const c=ck.offsetTop+ck.offsetHeight/2;S.t=(innerHeight/2-c-S.y0)/(S.y1-S.y0)*(C.K.SCROLL-C.K.DEC/2);run(1);}`],
      // 엔딩을 본 뒤: 홈(크레딧) · 캠페인 칸(난이도 · 이어하기) · 확인 · 홈에서 연 크레딧(로고가 가운데) → 건너뛴 뒤 홈 · 게임 중 일시정지 → 설정(난이도 줄)
      ['home-ending', `G.story.done();G.story.save(3);G.story.title();`], ['single-ending', `G.story.done();G.story.save(3);G.story.title();$q('#ov .sg').click();G.diff.set('hard');`],
      ['confirm-ending', `G.story.done();G.story.save(3);G.story.title();$q('#ov .sg').click();$q('#ov .nw').click();`],
      ['credits-home', `G.diff.set('normal');G.story.save(3);G.story.title();K('ArrowDown');K('ArrowDown');K('Enter');run(3);{const C=G.credits,S=C.S,ck=C.el.querySelector('img.ck');await ck.decode().catch(()=>0);run(1);const c=ck.offsetTop+ck.offsetHeight/2;S.t=(innerHeight/2-c-S.y0)/(S.y1-S.y0)*(C.K.SCROLL-C.K.DEC/2);run(1);}`],
      ['home-after-credits', `K('Escape');run(1);K('Escape',0,'keyup');`],
      ['settings-play', `G.story.begin(5);G.story5.go('b2');run(5);G.desktop.pause();G.desktop.settings('pause');`, `G.desktop.back();G.desktop.resume();G.story.title();`]];
    const SIZES = [[1920, 1080, ''], [1280, 720, ''], [1024, 768, ''], [844, 390, 'touch'], [667, 375, 'touch']];
    let n = 0;
    for (const lang of ['ko', 'en']) for (const [w, h, t] of SIZES) {
      const [p, logs] = await open(`&lang=${lang}&desktop${t ? '&touch' : ''}`, { width: w, height: h }, t ? { hasTouch: true } : {});
      for (const [v, js, after] of VIEWS) {
        if ((v === 'credits' || v === 'credits-home' || v === 'home-after-credits') && t && w === 667) continue;
        await ev(p, js + `run(2);const im=$q('#cr.on img.ck')||$q('#ov img.lg');im&&await im.decode().catch(()=>0);`); await snap(p, `${v}-${lang}-${w}x${h}`); n++;
        if (v === 'card' || v === 'credits') await ev(p, `G.story.title();run(2);`);
        if (after) await ev(p, after + `run(2);`);
      }
      const e = await p.evaluate(() => G.errors.slice()); say(!e.length && !logs.length, `shots ${lang} ${w}×${h}: no errors ` + JSON.stringify([e, logs.slice(0, 3)]));
      await p.close();
    }
    console.log(`  ${n} screenshots → ${dir}`);
  }

  await b.close();
  console.log(bad ? `=== ${bad} FAILED ===` : '=== ALL PASS ===');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
