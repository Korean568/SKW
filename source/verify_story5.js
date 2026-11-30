// 스토리 5 검증 (주석궁 외부, 폐허가 된 서강시 : 복수) — node verify_story5.js [bot | nogr | beats | death | kshot | slow | title | en | touch]
// 봇으로 끝 카드까지 · 대사 26줄 = story5.txt (괄호 지문 없음) · 전투 숫자 (100 / 구조물 12 · 25 · 2) · 바닥 총 규칙 · 슬로 모션 · K7 한 발 (자동 · 클릭)
// · 전사 → 다시 하기 · 처음 화면 5번째 · 영어 사전 빠짐 없음 · 터치 버튼 묶음 · G.errors · 콘솔 오류. mod_grounds 없이(대체 경로)도 끝까지
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
const MODS5 = 'gpu,sky,post,mesh,fx,audio,i18n,people,guns,arms,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
const NOGR = MODS5.replace('grounds,', '');
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const BEATS = ['intro', 'heli', 'tower', 'b1', 'jump', 'b2', 'door', 'b3', 'final', 'end'];
const ALLOWED = ['k2', 'k2a', 'k2c', 'k14', 'akm', 'rpg7', 'm16', 'aug'];
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = k => !only.length || only.includes(k);

// 대본 대사 26줄: story5.txt (원본 · git 에 올리지 않음) 가 있으면 거기서 읽고, 없으면 아래 사본 — 둘이 다르면 실패
const COPY = [['김민철', '그럼 다들 복수를 시작해봅시다!!'], ['고혁명', '내 타고 온 직승기로 같이 가자우.'], ['이자용', '좋습니다. 가시죠.'], ['마스크 대령', '드디어 복수를 하는군!'],
  ['박창원', '그 tlqkfㅅㄲ들한테 미니건으로 갈겨버릴까? 아니면 단검으로 찔러버릴까?'], ['신영호', '어쨌든 드갑시다!'], ['북측군인', '저기 종간나ㅅㄲ들이다!!'], ['박창원', '큰일 날 뻔 했어.'],
  ['김민철', '감사합니다.'], ['마스크 대령', '너. 미니건 쏴본적 있어?'], ['김민철', '아뇨.'], ['마스크 대령', '그럼 지금 쏴봐.'], ['김민철', '제가요..?'], ['마스크 대령', '그래.'],
  ['박창원', '빨리 해봐, 대령님이 시키셨잖아.'], ['김민철', '옙!'], ['마스크 대령', '김민철! 지금 주석궁 안에 잠입할 사수가 부족하다! 들어갈 수 있는가?'], ['김민철', '예! 들어갈 수 있습니다!'],
  ['마스크 대령', '그럼 내려가세!'], ['마스크 대령', '드가자!!'], ['고혁명', '리옥선은 집무실에 있을 겁네다!'], ['리옥선', '두개골을 으스러주마!!!'], ['김민철', 'tlqkf!'], ['김민철', '탄약이 부족하다!'],
  ['마스크 대령', '여기!'], ['마스크 대령', '윽!']];
function expected() {
  const f = path.join(__dirname, 'story5.txt');
  if (!fs.existsSync(f)) return [COPY, 'built-in copy (story5.txt not present)'];
  const L = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/), HEAD = ['플레이어', '기본총기', '길바닥에서 주워서 쓸 수 있는 무기', '구조물에 달려 있는 총기'];
  let i = 0; for (let k = 0; k < L.length; k++) if (L[k].startsWith('*')) i = k + 1; // 머리말(규칙 '*' 줄) 뒤부터
  const out = [];
  for (const l of L.slice(i)) {
    const m = l.match(/^([^:(*-][^:]*?):\s*(.+)$/); if (!m || HEAD.includes(m[1].trim())) continue;
    for (const part of m[2].split(/\([^)]*\)/)) { const t = part.trim(); if (t) out.push([m[1].trim(), t]); } // 괄호 지문을 빼고, 지문이 끊는 곳에서 나눔
  }
  return [out, 'story5.txt'];
}

(async () => {
  const PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const [EXP, src] = expected();
  say(EXP.length === 26 && EXP[0][0] === '김민철' && EXP[0][1] === '그럼 다들 복수를 시작해봅시다!!' && JSON.stringify(EXP) === JSON.stringify(COPY), `script: ${EXP.length} spoken lines from ${src}`);
  const b = await chromium.launch({ args: FLAGS });
  const open = async (q, mods = MODS5, vp = { width: 960, height: 540 }) => {
    const p = await b.newPage({ viewport: vp }), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&mods=${mods}${q}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 }); return [p, logs];
  };
  // 처음부터 끝 카드까지 봇 (대사창 · 장면 · 바닥 총 · 인원 기록)
  const BOT = `(async()=>{${STEP}
    const S5=G.story5,S=S5.S,A=G.arms;G.story.begin(5);S5.bot=true;
    const o={beats:[],bt:{},dom:[],paren:0,caps:[],maxP:0,drops:{},dropBad:[],rpgMax:0,m134:0,timeKmin:1};let last='',lastDl='',i=0,seen=new Set(),rpg=0,lay=null;
    for(;i<30000;i++){
      G.keys.Space=!S.mode&&!S.walk&&S.g!=='kshot'&&S.beat!=='end';
      ${STEP}
      await null;
      if(S.beat!==last){o.beats.push(S.beat);o.bt[S.beat]=+S.t.toFixed(1);last=S.beat;}
      const d=document.getElementById('dl');
      if(d.style.opacity==='1'&&d.innerHTML!==lastDl){lastDl=d.innerHTML;const w=d.querySelector('b');o.dom.push([w?w.textContent:'',d.textContent.slice(w?w.textContent.length:0)]);}
      if(/[()]/.test(d.textContent))o.paren++;
      const c=document.getElementById('cap');c&&c.style.opacity==='1'&&c.textContent&&o.caps.push(c.textContent);
      if(S.beat==='b1')o.maxP=Math.max(o.maxP,G.people.list.length);
      if(S.beat==='b2'&&S.mode==='foot'&&lay!==S5.D.deaths){lay=S5.D.deaths;rpg=0;}
      for(const it of A.drops.list){if(seen.has(it))continue;seen.add(it);o.drops[it.id]=(o.drops[it.id]||0)+1;if(it.id==='m134')o.m134++;
        if(!it.pl&&!${JSON.stringify(ALLOWED)}.includes(it.id))o.dropBad.push(it.id);if(!it.pl&&it.id==='rpg7')o.rpgMax=Math.max(o.rpgMax,++rpg);}
      o.timeKmin=Math.min(o.timeKmin,G.timeK||1);
      if(S.beat==='end'&&document.getElementById('end').style.display==='grid'){o.end=document.getElementById('end').innerText;break;}
    }
    G.keys.Space=false;o.steps=i;o.t=+S.t.toFixed(1);o.D=JSON.parse(JSON.stringify(S5.D));o.timeK=G.timeK;o.errs=G.errors.slice();o.armsShots=A.D.shots;
    return o;})()`;
  const botCheck = (r, logs, tag, nstruct) => {
    const D = r.D, ord = BEATS.every((x, k) => r.beats.indexOf(x) === k) && r.beats.length === BEATS.length;
    const dur = { b1: +(r.bt.jump - r.bt.b1).toFixed(1), b2: +(r.bt.door - r.bt.b2).toFixed(1), b3: +(r.bt.final - r.bt.b3).toFixed(1) };
    say(ord && /스토리 5 — 끝|Story 5 — The End/.test(r.end || ''), `${tag} reaches the end card, beats in order: ${r.beats.join(' ')} (${r.steps} steps, story ${r.t} s, battles ${JSON.stringify(dur)})`);
    say(JSON.stringify(D.lines) === JSON.stringify(EXP), `${tag} D.lines = script (${D.lines.length}/26)`);
    say(JSON.stringify(r.dom) === JSON.stringify(EXP) && r.paren === 0, `${tag} #dl shows exactly the 26 lines, never '(' or ')' (dom ${r.dom.length}, paren hits ${r.paren})` + (JSON.stringify(r.dom) === JSON.stringify(EXP) ? '' : ' ' + JSON.stringify(r.dom.filter((x, k) => JSON.stringify(x) !== JSON.stringify(EXP[k])).slice(0, 3))));
    say(D.b1.kills === 100 && D.b1.sd === nstruct && D.b1.forced === 0 && D.b1.shots > 0 && D.b1.hits > 0 && D.b2.kills === 25 && D.b2.shots > 0 && D.b2.hits > 0 && D.b3.kills === 2,
      `${tag} counters b1 ${JSON.stringify(D.b1)} · b2 ${JSON.stringify(D.b2)} · b3 ${JSON.stringify(D.b3)} · deaths ${D.deaths}`);
    say(!r.dropBad.length && r.m134 === 0 && r.rpgMax <= 1, `${tag} floor guns ⊆ allowed, no M134, RPG-7 ≤ 1 per layout: ${JSON.stringify(r.drops)}`);
    say(D.tkMin <= .3 && r.timeKmin <= .3 && (r.timeK === 1 || r.timeK == null), `${tag} slow motion tkMin ${D.tkMin} · G.timeK min ${r.timeKmin} → ${r.timeK} at the end`);
    say(r.maxP <= 40, `${tag} people during b1 ≤ 40 on LOW: ${r.maxP} (D.b1.maxP ${D.b1.maxP})`);
    say(!r.errs.length && !logs.length, `${tag} no errors ${JSON.stringify(r.errs)} ${JSON.stringify(logs.slice(0, 3))}`);
  };

  // a) 봇 (mod_grounds 있음)
  if (want('bot')) { const [p, logs] = await open('&lang=ko'); botCheck(await p.evaluate(BOT), logs, 'bot', 12); await p.close(); }
  // b) mod_grounds 없이 (대체 상수 · 평지 · 구 판정)
  if (want('nogr')) {
    const [p, logs] = await open('&lang=ko', NOGR); const r = await p.evaluate(BOT); const n = await p.evaluate(() => G.grounds ? -1 : 12);
    botCheck(r, logs, 'no-grounds', n); await p.close();
  }
  // c) 장면 점프 (go) — 장면 모듈 상태
  if (want('beats')) {
    const [p, logs] = await open('&lang=ko');
    const r = await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,o={};
      for(const b of ${JSON.stringify(BEATS)}){S5.go(b);for(let i=0;i<40;i++){${STEP}}const R=G.ruins,P=G.palace,Gr=G.grounds;
        o[b]={beat:S5.S.beat,ruins:!!R.on,ext:R.ext?!!R.ext.heli:null,grounds:!!Gr.on,palace:!!P.on,hole:!!(P.S&&P.S.hole),blown:!!(P.S&&P.S.doors&&P.S.doors.blown),cm:S5.S.cm,mode:S5.S.mode};}
      o.errs=G.errors.slice();return o;})()`);
    const ok = BEATS.every(x => r[x].beat === x || x === 'end')
      && ['intro', 'heli'].every(x => r[x].ruins) && ['tower', 'b1', 'jump'].every(x => r[x].grounds && !r[x].ruins && r[x].ext === true)
      && ['b2', 'door'].every(x => r[x].palace && r[x].hole) && ['b3', 'final'].every(x => r[x].palace && r[x].blown);
    say(ok && !r.errs.length && !logs.length, 'go(beat) staging: ' + JSON.stringify(r));
    await p.close();
  }
  // d) 전사 → 다시 하기 (1번째: Enter · 2번째: 버튼) · 다시 깐 바닥 총
  if (want('death')) {
    const [p, logs] = await open('&lang=ko');
    let r = await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S;S5.bot=false;S5.go('b1');for(let j=0;j<30;j++){${STEP}}
      S.b1.kills=7;S5.D.b1.kills=7;S5.D.b1.sd=1;let i=0;for(;i<6000&&!S.dead;i++){S.hp=Math.min(S.hp,.5);${STEP}}const deadAt=i;for(let j=0;j<25;j++){${STEP}}const card=getComputedStyle(document.getElementById('s5d')).display,txt=document.getElementById('s5d').innerText;
      document.querySelector('#s5d button').click();for(let j=0;j<3;j++){${STEP}}
      return {deadAt,card,txt,beat:S.beat,dead:S.dead,kills:S.b1.kills,D:S5.D.b1,hp:S.hp,cur:G.arms.cur,alive:G.grounds.alive(),after:getComputedStyle(document.getElementById('s5d')).display,errs:G.errors.slice()};})()`);
    say(r.card === 'grid' && /전사/.test(r.txt) && r.beat === 'b1' && !r.dead && r.kills === 0 && r.D.kills === 0 && r.D.sd === 0 && r.hp === 100 && r.cur === 'm134' && r.alive === 12 && r.after === 'none' && !r.errs.length,
      'b1 death card → 다시 하기: ' + JSON.stringify(r));
    r = await p.evaluate(`(()=>{const S5=G.story5,S=S5.S;S5.bot=false;S5.go('b2');for(let j=0;j<10;j++){${STEP}}const L0=G.arms.drops.list.map(d=>d.id);
      for(let j=0;j<60;j++){${STEP}}let i=0;for(;i<8000&&!S.dead;i++){S.hp=Math.min(S.hp,.5);${STEP}}const deadAt=i;for(let j=0;j<25;j++){${STEP}}const card=getComputedStyle(document.getElementById('s5d')).display;
      dispatchEvent(new KeyboardEvent('keydown',{code:'Enter'}));for(let j=0;j<3;j++){${STEP}}const L1=G.arms.drops.list.map(d=>d.id);
      return {deadAt,card,beat:S.beat,dead:S.dead,kills:S.b2.kills,D:S5.D.b2,L0,L1,slot:G.arms.inv.slot.slice(),after:getComputedStyle(document.getElementById('s5d')).display,errs:G.errors.slice()};})()`);
    const okL = L => L.length === 4 && L.every(x => ALLOWED.includes(x)) && L.filter(x => x === 'rpg7').length <= 1 && L.filter(x => x === 'k14').length <= 1;
    say(r.card === 'grid' && r.beat === 'b2' && !r.dead && r.kills === 0 && r.D.kills === 0 && okL(r.L0) && okL(r.L1) && r.after === 'none' && !r.slot.includes('m134') && !r.errs.length,
      'b2 death card → Enter retry, drops re-laid: ' + JSON.stringify(r));
    say(!logs.length, 'death: no console errors ' + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }
  // e) K7 한 발: 입력 없으면 6초 뒤 자동 · 클릭(mousedown 0)이면 바로
  if (want('kshot')) {
    const [p, logs] = await open('&lang=ko');
    let r = await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S;S5.bot=false;S5.go('final');let i=0,t0=-1,raw0=0;
      for(;i<4000;i++){${STEP}if(S.g==='kshot'&&t0<0){t0=S.t;raw0=performance.now();}if(t0>=0&&S.t-t0>=7)break;}
      const prompt=getComputedStyle(document.getElementById('s5p')).display,kf=S.kf,ks=S5.D.kshot,gun=G.people.fp.gun;
      for(i=0;i<3000&&document.getElementById('end').style.display!=='grid';i++){${STEP}}
      return {kf:!!kf,kshot:ks,gun,okDead:!!S5.W.ok.dead,end:document.getElementById('end').style.display,timeK:G.timeK,tk:S.tk,lines:S5.D.lines.length,errs:G.errors.slice()};})()`);
    say(r.kf && r.kshot && r.kshot.auto === 1 && r.kshot.t >= 5.9 && r.kshot.t < 6.4 && r.gun === 'k7' && r.okDead && r.end === 'grid' && (r.timeK === 1 || r.timeK == null) && !r.errs.length, 'kshot automatic after 6 s, then end card: ' + JSON.stringify(r));
    r = await p.evaluate(`(()=>{const S5=G.story5,S=S5.S;S5.bot=false;S5.go('final');let i=0;for(;i<4000&&S.g!=='kshot';i++){${STEP}}
      for(let j=0;j<10;j++){${STEP}}const shown=getComputedStyle(document.getElementById('s5p')).display,k=document.getElementById('s5p').dataset.k;
      dispatchEvent(new MouseEvent('mousedown',{button:0}));for(let j=0;j<30;j++){${STEP}}const okDead=!!S5.W.ok.dead;
      for(i=0;i<3000&&document.getElementById('end').style.display!=='grid';i++){${STEP}}
      return {kshot:S5.D.kshot,shown,k,okDead,end:document.getElementById('end').style.display,endTxt:document.getElementById('end').innerText,timeK:G.timeK,beat:S.beat,errs:G.errors.slice()};})()`);
    say(r.kshot && r.kshot.auto === 0 && r.shown !== 'none' && r.k === 'Enter' && r.okDead && r.end === 'grid' && /스토리 5 — 끝/.test(r.endTxt) && r.timeK === 1 && !r.errs.length && !logs.length, 'kshot via click → end card: ' + JSON.stringify(r) + ' ' + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }
  // f) 슬로 모션을 실제 G.tick 으로: G.dt = .05·S.tk · 대사 시계(S.t)는 그대로 .05
  if (want('slow')) {
    const [p, logs] = await open('&lang=ko');
    await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S;S5.bot=true;S5.go('final');for(let i=0;i<600&&!(S.tk<.3);i++){${STEP}}})()`);
    const r = await p.evaluate(`(async()=>{const S=G.story5.S,o=[];for(let k=0;k<4;k++){const t0=S.t,k0=G.timeK;await G.test.run(1,.05);o.push({tk:S.tk,k0,dt:G.dt,raw:G.rawDt,rawF:G.rawF===G.frame,dS:+(S.t-t0).toFixed(6),timeK:G.timeK});}return {o,errs:G.errors.slice()};})()`);
    const ok = r.o.every(x => x.tk < .3 && x.k0 < .3 && Math.abs(x.dt - .05 * x.k0) < 1e-6 && Math.abs(x.timeK - x.tk) < 1e-9 && x.raw === .05 && x.rawF && Math.abs(x.dS - .05) < 1e-6);
    say(ok && !r.errs.length && !logs.length, 'slow motion under the real G.tick (G.dt = .05·timeK, story clock raw): ' + JSON.stringify(r.o[0]) + ' ×' + r.o.length);
    await p.close();
  }
  // g) 처음 화면: 5번째 이야기 · begin(5) · title() 로 깨끗하게 · ?story=5&scene=b2 · 일시정지 이름
  if (want('title')) {
    let [p, logs] = await open('&lang=ko&desktop');
    let r = await p.evaluate(`(()=>{${STEP}G.story.title();const o={};o.n=document.querySelectorAll('#ov .ch>div').length;o.t5=document.querySelectorAll('#ov .ch>div')[4].innerText;
      G.story.pick(5);o.sel=document.querySelectorAll('#ov .ch>div')[4].className;G.story.begin(5);o.on=G.story5.on;o.ov=document.getElementById('ov').style.display;
      for(let i=0;i<20;i++){${STEP}}G.desktop.pause();o.pause=document.querySelector('#dk')?document.querySelector('#dk').innerText.split('\\n').find(l=>/스토리 5/.test(l))||'':'';G.desktop.resume();
      G.story5.go('final');for(let i=0;i<200&&!(G.story5.S.tk<.5);i++){${STEP}}o.tkMid=G.timeK;
      G.story.title();const P=G.palace.S;
      Object.assign(o,{off:!G.story5.on,grounds:!!G.grounds.on,ext:G.ruins.ext,timeK:G.timeK,bound:!!G.arms.bound,blown:!!(P.doors&&P.doors.blown),hole:P.hole,cabin:G.cabin.on,ovd:document.getElementById('ov').style.display,
        palace:!!G.palace.on,ruins:!!G.ruins.on,kit:[G.grounds.kit.cabin.on,...G.grounds.kit.chutes.map(c=>c.on),...G.grounds.kit.charges.map(c=>c.on),...G.grounds.kit.ropes.map(c=>c.on)].some(Boolean),
        hud:getComputedStyle(document.getElementById('s5h')).display,errs:G.errors.slice()});
      // 키보드: 5 → 고름 · 아래 화살표는 5 다음 1
      dispatchEvent(new KeyboardEvent('keydown',{code:'Digit5'}));o.d5=document.querySelectorAll('#ov .ch>div')[4].className;dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowDown'}));o.wrap=document.querySelectorAll('#ov .ch>div')[0].className;
      return o;})()`);
    say(r.n === 5 && /스토리 5 — 주석궁 외부, 폐허가 된 서강시 : 복수/.test(r.t5) && r.sel === 'on' && r.on && r.ov === 'none' && /스토리 5 — 주석궁 외부/.test(r.pause) && r.tkMid < 1
      && r.off && !r.grounds && r.ext == null && !(r.timeK < 1) && !r.bound && !r.blown && r.hole == null && r.cabin === true && r.ovd === 'grid' && !r.palace && !r.ruins && !r.kit && r.hud === 'none'
      && r.d5 === 'on' && r.wrap === 'on' && !r.errs.length && !logs.length, 'title: 5 chapters, begin(5), pause name, title() cleans up: ' + JSON.stringify(r) + ' ' + JSON.stringify(logs.slice(0, 3)));
    // PC 처음 화면(?desktop): 5개 챕터 · 버튼 · 조작 안내가 PC판 기본 창(1280×720)과 흔한 창 크기 안에 다 들어감
    for (const [w, h] of [[1280, 720], [1366, 768], [1536, 730], [1920, 1080], [960, 540]]) {
      await p.setViewportSize({ width: w, height: h });
      const q = await p.evaluate(() => { const ov = document.getElementById('ov'), L = [...ov.querySelectorAll('*')].filter(e => e.offsetParent && e.getBoundingClientRect().height > 0).map(e => e.getBoundingClientRect());
        return { top: Math.min(...L.map(r => r.top)) | 0, bottom: Math.max(...L.map(r => r.bottom)) | 0, h: innerHeight }; });
      say(q.top >= 0 && q.bottom <= q.h, `PC title ${w}×${h} fits: ` + JSON.stringify(q));
    }
    await p.close();
    [p, logs] = await open('&lang=ko&story=5&scene=b2');
    r = await p.evaluate(`(()=>{for(let i=0;i<20;i++){${STEP}}return {on:G.story5.on,beat:G.story5.S.beat,mode:G.story5.S.mode,palace:!!G.palace.on,ov:document.getElementById('ov').style.display,errs:G.errors.slice()};})()`);
    say(r.on && r.beat === 'b2' && r.palace && r.ov === 'none' && !r.errs.length && !logs.length, '?story=5&scene=b2 boots straight into battle 2: ' + JSON.stringify(r));
    await p.close();
  }
  // h) 영어: 모든 장면 · HUD · 과열 · 전사 카드 · 시한폭탄 · 쏴라 · 끝 카드 · 처음 화면 · 일시정지 이름 → G.i18n.miss 비어 있음
  if (want('en')) {
    const [p, logs] = await open('&lang=en&desktop');
    const r = await p.evaluate(`(async()=>{${STEP}await null;G.story.title();await null;G.story.begin(5);const S5=G.story5,S=S5.S,o={dl:[],ttl:[]};S5.bot=true;
      const run=async(n,f)=>{for(let i=0;i<n;i++){f&&f(i);${STEP}await null;const d=document.getElementById('dl');d.style.opacity==='1'&&o.dl.push(d.textContent);const t=document.getElementById('ttl');t.style.opacity==='1'&&t.textContent&&o.ttl.push(t.textContent);}};
      for(const b of ${JSON.stringify(BEATS)}){S5.go(b);await run(b==='final'?400:120,()=>{G.keys.Space=!S.mode&&!S.walk&&S.g!=='kshot';});}
      G.keys.Space=false;
      S5.bot=false;S5.go('b1');await run(30);S.heat=1;S.oh=1;await run(10);o.oh=document.getElementById('s5ht').innerText;o.hud=document.getElementById('s5h').innerText;
      S.hp=.5;for(let i=0;i<400&&!S.dead;i++){S.hp=Math.min(S.hp,.5);${STEP}await null;}await run(25);o.death=document.getElementById('s5d').innerText;S5.retry();await run(3);
      S5.go('door');for(let i=0;i<4000&&!(S.cd>0)&&S.beat==='door';i++){if(S.g==='atDoor'){S5.me.p=[19.2,0,55.4];}${STEP}await null;}await run(20);o.cd=document.getElementById('s5c').innerText;
      S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}await null;}await run(5);o.p=document.getElementById('s5p').innerText;
      S5.fire();for(let i=0;i<3000&&document.getElementById('end').style.display!=='grid';i++){${STEP}await null;}o.end=document.getElementById('end').innerText;
      G.story.title();await null;await run(2);o.title=document.querySelectorAll('#ov .ch>div')[4].innerText;
      G.story.begin(5);await run(2);G.desktop.pause();await null;o.pause=document.getElementById('dk')?document.getElementById('dk').innerText.split('\\n').find(l=>/Story 5/.test(l))||'':'';G.desktop.resume();await null;
      G.story.title();await null;
      o.miss=[...G.i18n.miss];o.errs=G.errors.slice();o.dl=[...new Set(o.dl)];o.ttl=[...new Set(o.ttl)];return o;})()`);
    const ko = s => /[가-힣ㄱ-ㆎ]/.test(s);
    const okUI = /OVERHEAT/.test(r.oh) && /Killed in Action/.test(r.death) && /Time bomb/.test(r.cd) && /Shoot!/.test(r.p) && /Story 5 — The End/.test(r.end) && /Story 5 — Outside the Presidential Palace/.test(r.title) && /Story 5/.test(r.pause);
    say(!r.miss.length && okUI && r.dl.length >= 20 && !r.dl.some(ko) && !r.ttl.some(ko) && !ko(r.hud + r.death + r.cd + r.p + r.end + r.title) && !r.errs.length && !logs.length,
      `English: G.i18n.miss ${JSON.stringify(r.miss)} · ${r.dl.length} lines, e.g. ${JSON.stringify(r.dl.slice(4, 6))} · titles ${JSON.stringify(r.ttl)} · UI ${JSON.stringify({ oh: r.oh, death: r.death, cd: r.cd, p: r.p, end: r.end, title: r.title, pause: r.pause })}` + (r.errs.length || logs.length ? ' ' + JSON.stringify([r.errs, logs.slice(0, 3)]) : ''));
    await p.close();
  }
  // i) 터치: 문 기관총 s5g · 걸어서 s5 · K7 s5k · 컷신 '' (버튼 보임/숨김)
  if (want('touch')) {
    const [p, logs] = await open('&lang=ko&touch', MODS5, { width: 844, height: 390 });
    const r = await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S,T=G.touch;S5.bot=false;const o={};
      const vis=()=>[...document.querySelectorAll('#tc .b.v')].map(e=>e.dataset.a).filter(Boolean).sort().join(' ');
      const at=(k)=>{G.mods.touch.prepare();const c=T.ctx();o[k]={set:c.set,move:c.move,look:c.look,btn:vis()};};
      S5.go('intro');for(let i=0;i<60;i++){${STEP}}at('intro');
      S5.go('b1');for(let i=0;i<20;i++){${STEP}}at('b1');
      S5.go('b2');for(let i=0;i<20;i++){${STEP}}at('b2');
      S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}${STEP}at('kshot');o.pk=document.getElementById('s5p').dataset.k;
      S5.bot=true;at('bot');return o;})()`);
    say(r.intro.set === '' && !r.intro.move && r.b1.set === 's5g' && /\bfire\b/.test(r.b1.btn) && /\baim\b/.test(r.b1.btn) && !r.b1.move && r.b1.look
      && r.b2.set === 's5' && r.b2.move === 1 && /\bfire\b/.test(r.b2.btn) && /\breload\b/.test(r.b2.btn) && /\bcrouch\b/.test(r.b2.btn) && !/\bplate\b/.test(r.b2.btn)
      && r.kshot.set === 's5k' && r.kshot.btn === 'fire' && r.pk === 'Enter' && r.bot.set === '' && !logs.length, 'touch sets: ' + JSON.stringify(r));
    // 5개 챕터 처음 화면이 짧은 가로 화면(844×390 · 667×375)에 다 들어감
    for (const [w, h] of [[844, 390], [667, 375]]) {
      await p.setViewportSize({ width: w, height: h });
      const q = await p.evaluate(`(()=>{G.story.title();const L=[...document.querySelectorAll('#ov .ch>div')].map(e=>e.getBoundingClientRect()),ov=document.getElementById('ov');return {n:L.length,bottom:Math.max(...L.map(r=>r.bottom))|0,top:Math.min(...L.map(r=>r.top))|0,h:innerHeight,scroll:ov.scrollHeight>ov.clientHeight+1};})()`);
      say(q.n === 5 && q.bottom <= q.h && q.top >= 0, `touch title ${w}×${h}: 5 chapters within the screen ` + JSON.stringify(q));
    }
    await p.close();
  }
  await b.close();
  console.log(bad ? `=== ${bad} FAILED ===` : '=== ALL PASS ===');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
