// 스토리 5 검증 (주석궁 외부, 폐허가 된 서강시 : 복수) — node verify_story5.js [bot | nogr | beats | death | kshot | slow | title | en | touch | finale | plates | m134]
// 봇으로 끝 카드까지 · 대사 26줄 = story5.txt (괄호 지문 없음) · 전투 숫자 (100 / 구조물 12 · 25 · 2) · 바닥 총 규칙 · 슬로 모션 · K7 한 발 (자동 · 클릭)
// · 전사 → 다시 하기 · 처음 화면 5번째 · 영어 사전 빠짐 없음 · 터치 버튼 묶음 · G.errors · 콘솔 오류. mod_grounds 없이(대체 경로)도 끝까지
// · 결말(finale): 리옥선이 쓰러진 뒤 김민철이 심장을 부여잡음 (실제 G.tick · 슬로 모션 중 실제 시간 3초 · Space 로 못 줄임) → 쓰러짐 (손이 화면 아래로 빠짐) → 3인칭: 김민철 가까이에서 시작해 리옥선까지 두 시신 (16:9 · 4:3 iPad · 가림 없음 · 다른 시신보다 크게) → 끝 카드 · 건너뛰기 · 마지막 총이 K7 이어도 빈 소총
// · 방탄판 (스토리 1 과 같음: HUD · F 교체 2초 · 예비 3 · 무방비 몸 2발 → 전사 → 다시 하기) · M134 자석 조준 (일부러 6° 빗겨 쏴도 명중)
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
    say(dur.b1 > 0 && dur.b1 < 250, `${tag} battle 1 with the OP M134 takes ${dur.b1} s (was ~350–400 s) · plates ${JSON.stringify(D.pl)}`);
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
      S.b1.kills=7;S5.D.b1.kills=7;S5.D.b1.sd=1;let i=0;for(;i<6000&&!S.dead;i++){S.plate=0;S.spare=0;${STEP}}const deadAt=i,body=S.body;for(let j=0;j<25;j++){${STEP}}const card=getComputedStyle(document.getElementById('s5d')).display,txt=document.getElementById('s5d').innerText;
      document.querySelector('#s5d button').click();for(let j=0;j<3;j++){${STEP}}const pl={plate:S.plate,spare:S.spare,body:S.body,hcd:S.hcd},o={beat:S.beat,dead:S.dead,kills:S.b1.kills,D:{...S5.D.b1},cur:G.arms.cur,alive:G.grounds.alive(),after:getComputedStyle(document.getElementById('s5d')).display};
      const n0=S5.D.pl.n;for(let j=0;j<600&&!S.dead;j++){${STEP}} // 다시 하기 뒤 30초: 피해를 다시 받음 (S5-GUN-1 — 예전에는 지난 시도의 마지막 피격 시각까지 무적)
      return {deadAt,body,card,txt,...o,pl,hitsAfter:S5.D.pl.n-n0,errs:G.errors.slice()};})()`);
    say(r.card === 'grid' && /전사/.test(r.txt) && r.beat === 'b1' && !r.dead && r.body >= 1 && r.kills === 0 && r.D.kills === 0 && r.D.sd === 0 && r.pl.plate === 100 && r.pl.spare === 3 && r.pl.body === 0 && r.pl.hcd === 0 && r.hitsAfter > 0 && r.cur === 'm134' && r.alive === 12 && r.after === 'none' && !r.errs.length,
      'b1 unprotected → body hits → death card → 다시 하기 (plates 100 + 3 spares, hits register again after the retry): ' + JSON.stringify(r));
    r = await p.evaluate(`(()=>{const S5=G.story5,S=S5.S;S5.bot=false;S5.go('b2');for(let j=0;j<10;j++){${STEP}}const L0=G.arms.drops.list.map(d=>d.id);
      for(let j=0;j<60;j++){${STEP}}let i=0;for(;i<8000&&!S.dead;i++){S.plate=0;S.spare=0;${STEP}}const deadAt=i;for(let j=0;j<25;j++){${STEP}}const card=getComputedStyle(document.getElementById('s5d')).display;
      dispatchEvent(new KeyboardEvent('keydown',{code:'Enter'}));for(let j=0;j<3;j++){${STEP}}const L1=G.arms.drops.list.map(d=>d.id);
      return {deadAt,card,beat:S.beat,dead:S.dead,kills:S.b2.kills,D:S5.D.b2,L0,L1,plate:S.plate,spare:S.spare,slot:G.arms.inv.slot.slice(),after:getComputedStyle(document.getElementById('s5d')).display,errs:G.errors.slice()};})()`);
    const okL = L => L.length === 4 && L.every(x => ALLOWED.includes(x)) && L.filter(x => x === 'rpg7').length <= 1 && L.filter(x => x === 'k14').length <= 1;
    say(r.card === 'grid' && r.beat === 'b2' && !r.dead && r.kills === 0 && r.D.kills === 0 && okL(r.L0) && okL(r.L1) && r.plate === 100 && r.spare === 3 && r.after === 'none' && !r.slot.includes('m134') && !r.errs.length,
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
      return {kf:!!kf,kshot:ks,gun,okDead:!!S5.W.ok.dead,end:document.getElementById('end').style.display,timeK:G.timeK,tk:S.tk,lines:S5.D.lines.length,clutch:S5.D.clutch,end3:S5.D.end3,errs:G.errors.slice()};})()`);
    say(r.kf && r.kshot && r.kshot.auto === 1 && r.kshot.t >= 5.9 && r.kshot.t < 6.4 && r.gun === 'k7' && r.okDead && r.end === 'grid' && (r.timeK === 1 || r.timeK == null) && r.clutch && r.clutch.dur >= 2.95 && r.end3 && !r.errs.length, 'kshot automatic after 6 s (no input: touch), clutch + 3rd-person ending, then end card: ' + JSON.stringify(r));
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
      for(let k=0;k<10;k++){S.plate=0;S.spare=0;S.body=0;S.hcd=0;S5.hurt(5);if(!S.dead)break;S5.retry();await run(30);} // 첫 발(무방비)이 머리(15%)면 다시 — 1번째 전투는 맞은 뒤 .7초 동안 더 맞지 않으므로 한 스텝 뒤 HUD 를 읽음
      await run(1);o.plate=document.getElementById('s5hp').innerText+' | '+document.getElementById('s5a').innerText;
      for(let i=0;i<400&&!S.dead;i++){S.plate=0;S.spare=0;i%20||S5.hurt(5);${STEP}await null;}await run(25);o.death=document.getElementById('s5d').innerText;S5.retry();await run(3);
      S5.go('door');for(let i=0;i<4000&&!(S.cd>0)&&S.beat==='door';i++){if(S.g==='atDoor'){S5.me.p=[19.2,0,55.4];}${STEP}await null;}await run(20);o.cd=document.getElementById('s5c').innerText;
      S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}await null;}await run(5);o.p=document.getElementById('s5p').innerText;
      S5.fire();for(let i=0;i<3000&&document.getElementById('end').style.display!=='grid';i++){${STEP}await null;}o.end=document.getElementById('end').innerText;
      G.story.title();await null;await run(2);o.title=document.querySelectorAll('#ov .ch>div')[4].innerText;
      G.story.begin(5);await run(2);G.desktop.pause();await null;o.pause=document.getElementById('dk')?document.getElementById('dk').innerText.split('\\n').find(l=>/Story 5/.test(l))||'':'';G.desktop.resume();await null;
      G.story.title();await null;
      o.miss=[...G.i18n.miss];o.errs=G.errors.slice();o.dl=[...new Set(o.dl)];o.ttl=[...new Set(o.ttl)];return o;})()`);
    const ko = s => /[가-힣ㄱ-ㆎ]/.test(s);
    const okUI = /OVERHEAT/.test(r.oh) && /Armor/.test(r.hud) && /Exposed · hits [01]\/2/.test(r.plate) && /Exposed — No spare plates/.test(r.plate) && /Killed in Action/.test(r.death) && /Time bomb/.test(r.cd) && /Shoot!/.test(r.p) && /Story 5 — The End/.test(r.end) && /Story 5 — Outside the Presidential Palace/.test(r.title) && /Story 5/.test(r.pause);
    say(!r.miss.length && okUI && r.dl.length >= 20 && !r.dl.some(ko) && !r.ttl.some(ko) && !ko(r.hud + r.plate + r.death + r.cd + r.p + r.end + r.title) && !r.errs.length && !logs.length,
      `English: G.i18n.miss ${JSON.stringify(r.miss)} · ${r.dl.length} lines, e.g. ${JSON.stringify(r.dl.slice(4, 6))} · titles ${JSON.stringify(r.ttl)} · UI ${JSON.stringify({ oh: r.oh, plate: r.plate, death: r.death, cd: r.cd, p: r.p, end: r.end, title: r.title, pause: r.pause })}` + (r.errs.length || logs.length ? ' ' + JSON.stringify([r.errs, logs.slice(0, 3)]) : ''));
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
      S.plate=5;for(let i=0;i<6;i++){${STEP}}G.mods.touch.prepare();o.plateHl=document.querySelector('#tc .b[data-a=plate]').classList.contains('hl'); // 10 이하 · 예비 있음 → 강조
      {const b=document.querySelector('#tc .b[data-a=plate]'),q=b.getBoundingClientRect(),t=new Touch({identifier:7,target:b,clientX:q.x+q.width/2,clientY:q.y+q.height/2});b.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[t],changedTouches:[t]}));
        for(let i=0;i<3;i++){${STEP}}b.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[t]}));o.plateTap=S.pw>0;for(let i=0;i<45;i++){${STEP}}o.plateTap=o.plateTap&&S.plate===100&&S.spare===2;}
      S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}${STEP}at('kshot');o.pk=document.getElementById('s5p').dataset.k;
      S5.bot=true;at('bot');return o;})()`);
    say(r.intro.set === '' && !r.intro.move && r.b1.set === 's5g' && /\bfire\b/.test(r.b1.btn) && /\baim\b/.test(r.b1.btn) && /\bplate\b/.test(r.b1.btn) && !r.b1.move && r.b1.look
      && r.b2.set === 's5' && r.b2.move === 1 && /\bfire\b/.test(r.b2.btn) && /\breload\b/.test(r.b2.btn) && /\bcrouch\b/.test(r.b2.btn) && /\bplate\b/.test(r.b2.btn) && r.plateTap && r.plateHl
      && r.kshot.set === 's5k' && r.kshot.btn === 'fire' && r.pk === 'Enter' && r.bot.set === '' && !logs.length, 'touch sets: ' + JSON.stringify(r));
    // 5개 챕터 처음 화면이 짧은 가로 화면(844×390 · 667×375)에 다 들어감
    for (const [w, h] of [[844, 390], [667, 375]]) {
      await p.setViewportSize({ width: w, height: h });
      const q = await p.evaluate(`(()=>{G.story.title();const L=[...document.querySelectorAll('#ov .ch>div')].map(e=>e.getBoundingClientRect()),ov=document.getElementById('ov');return {n:L.length,bottom:Math.max(...L.map(r=>r.bottom))|0,top:Math.min(...L.map(r=>r.top))|0,h:innerHeight,scroll:ov.scrollHeight>ov.clientHeight+1};})()`);
      say(q.n === 5 && q.bottom <= q.h && q.top >= 0, `touch title ${w}×${h}: 5 chapters within the screen ` + JSON.stringify(q));
    }
    await p.close();
  }
  // j) 결말: 부여잡기 3초 (실제 G.tick · 슬로 모션 · Space 눌러도) → 쓰러짐 → 3인칭 두 시신 → 끝 카드 · 건너뛰기 · S5-FID-2
  if (want('finale')) {
    const [p, logs] = await open('&lang=ko');
    // 시야(절두체) 판정: G.cam 으로 직접 (STEP 은 viewProj 를 갱신하지 않음) · 화면 가장자리 6% 안쪽
    const INF = `const inF=q=>{const c=G.cam,f=[c.target[0]-c.pos[0],c.target[1]-c.pos[1],c.target[2]-c.pos[2]],l=Math.hypot(...f),F=f.map(v=>v/l),R0=[F[1]*c.up[2]-F[2]*c.up[1],F[2]*c.up[0]-F[0]*c.up[2],F[0]*c.up[1]-F[1]*c.up[0]],rl=Math.hypot(...R0),Rt=R0.map(v=>v/rl),U=[Rt[1]*F[2]-Rt[2]*F[1],Rt[2]*F[0]-Rt[0]*F[2],Rt[0]*F[1]-Rt[1]*F[0]],v=[q[0]-c.pos[0],q[1]-c.pos[1],q[2]-c.pos[2]],z=v[0]*F[0]+v[1]*F[1]+v[2]*F[2];if(z<=.05)return null;
      const ty=Math.tan((c.fov||1)/2),tx=ty*innerWidth/innerHeight,x=(v[0]*Rt[0]+v[1]*Rt[1]+v[2]*Rt[2])/z/tx,y=(v[0]*U[0]+v[1]*U[1]+v[2]*U[2])/z/ty;return Math.abs(x)<.94&&Math.abs(y)<.94?[+x.toFixed(2),+y.toFixed(2)]:false;};
      const los=q=>{const o=G.cam.pos,d=[q[0]-o[0],q[1]-o[1],q[2]-o[2]],l=Math.hypot(...d),t=G.palace.ray(o,d.map(v=>v/l),l);return !(t<l-.35);};`;
    // 3인칭 결말 표본 (.5초마다): 몸 관절 6개(골반 · 머리 · 두 발 · 두 손)가 화면 94% 안인지 · 화면 위 크기(span, 세로 반 높이 단위) · K7 · 가림 · 1인칭 · 대사 · 건너뛰기 안내
    const E3S = `const e3=[],J6=[0,17,13,16,7,10],NM=['me3','ok','col','ko','lee','ha','hb','shin'],jt=(P,j)=>[P._j[j*3],P._j[j*3+1],P._j[j*3+2]],all=P=>J6.every(j=>inF(jt(P,j)));
      for(let i=0;i<400&&document.getElementById('end').style.display!=='grid';i++){${STEP}
        if(S.cm==='end3'&&S.bk<.5&&i%10===0){const sp={};for(const k of NM){const P=W[k];if(!P||!P._j)continue;const q=J6.map(j=>inF(jt(P,j))).filter(Boolean);let m=0;for(const a of q)for(const b of q)m=Math.max(m,Math.hypot((a[0]-b[0])*innerWidth/innerHeight,a[1]-b[1]));sp[k]=+m.toFixed(2);}
          const M=S5.W.k7p&&S5.W.k7p.M,me=W.me3,ok=W.ok;
          e3.push({u:+(S.t-S.e3.t).toFixed(1),me:all(me),ok:all(ok),sp,k7:M?!!inF([M[12],M[13],M[14]]):false,k7h:M?+Math.min(...[7,10].map(j=>Math.hypot(M[12]-jt(me,j)[0],M[14]-jt(me,j)[2]))).toFixed(2):null,
            los:[los([me._j[0],me._j[1]+.15,me._j[2]]),los([ok._j[0],ok._j[1]+.15,ok._j[2]])],fp:F.on,tk:G.timeK,slow:+document.getElementById('s5m').style.opacity,dl:document.getElementById('dl').style.opacity,paren:/[()]/.test(document.getElementById('dl').textContent),sk:getComputedStyle(document.getElementById('sk')).display});}}`;
    // R2: 처음엔 김민철이 화면에서 가장 크고 (K7 이 손 옆 · 화면 안) → 움직이는 내내 김민철 전신 · 마지막 2초 남짓은 리옥선 전신도 → 끝에서 둘이 다른 시신보다 큼 · 가림 없음 · 1인칭 꺼짐 · 슬로 모션 끝 · 대사 · 건너뛰기 안내 없음
    const e3say = (r, tag) => {
      const E = r.e3, f = E[0] || {}, l = E[E.length - 1] || {}, big = (x, ks) => Object.keys(x.sp).every(k => ks.includes(k) || ks.every(q => x.sp[q] > x.sp[k]));
      const bad = E.filter(x => !(x.me && x.los[0] && (x.u < 6 || x.ok && x.los[1]) && x.fp === 0 && x.tk === 1 && x.slow === 0 && x.dl !== '1' && !x.paren && x.sk === 'none'));
      const ok = E.length >= 10 && !bad.length && f.u < 1.5 && f.k7 && f.k7h < .5 && big(f, ['me3']) && l.u >= 7 && l.ok && big(l, ['me3', 'ok']);
      say(ok && r.me3 && r.me3.kind === 'rok' && r.me3.dead && r.me3.pose === 'dead' && r.me3.vis && r.me3.d < .5 && r.okDead && r.endT >= 7.5 && r.end === 'grid' && r.timeK === 1 && !r.errs.length,
        `R2 3rd-person ending ${tag}: starts close on 김민철 (largest on screen ${JSON.stringify(f.sp)}, K7 ${f.k7h} m from his hand and in frame), his whole body in frame at all ${E.length} samples, 리옥선's whole body from 6 s on, ends with the two of them largest ${JSON.stringify(l.sp)} · unoccluded · no dialogue · no skip hint → end card (lying ${r.me3 && r.me3.d} m from where he stood)` + (bad.length ? ' BAD ' + JSON.stringify(bad.slice(0, 2)) : '') + (r.errs.length ? ' ' + JSON.stringify(r.errs) : ''));
    };
    let r = await p.evaluate(`(async()=>{${STEP}${INF}G.story.begin(5);const S5=G.story5,S=S5.S,W=S5.W,F=G.people.fp;S5.bot=false;S5.go('final');
      for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}
      const heart=[],play=G.sfx.play;G.sfx.play=(n,o)=>{n==='heart'&&heart.push(+S.t.toFixed(2));return play(n,o);};
      S5.fire();const o={raw:0,tkC:[],fp2:null,okDeadT:null,okDeadRaw:null,clRaw:null,dieRaw:null};
      // 실제 G.tick (.1 초): 대사 시계 S.t 는 실제 시간, 세계는 G.timeK 배 — 부여잡는 동안 Space 를 누르고 있어도 3초
      for(let i=0;i<200&&S.die==null;i++){
        if(S.cl!=null)G.keys.Space=true;
        await G.test.run(1,.1);o.raw=+(o.raw+.1).toFixed(2);
        if(W.ok.dead&&o.okDeadRaw==null){o.okDeadRaw=o.raw;o.okDeadT=+S.t.toFixed(2);}
        if(S.cl!=null&&o.clRaw==null){o.clRaw=o.raw;o.clT=+S.cl.toFixed(2);o.okWorld=+(S.wt-S.okW).toFixed(2);o.okPose=W.ok.pose;}
        if(S.cl!=null&&S.die==null){o.tkC.push(G.timeK);
          if(o.fp2==null&&S.t-S.cl>=2){const c=G.cam,d=[c.target[0]-c.pos[0],c.target[1]-c.pos[1],c.target[2]-c.pos[2]];
            o.fp2={u:+(S.t-S.cl).toFixed(2),on:F.on,cl:+F.cl.toFixed(2),body:F.body,gun:F.gun,lower:F.lower,pitch:+Math.atan2(d[1],Math.hypot(d[0],d[2])).toFixed(2),vig:+getComputedStyle(document.getElementById('s5e')).opacity,
              sk:getComputedStyle(document.getElementById('sk')).display,k7floor:!!W.k7p&&G.people.props.includes(W.k7p),mouse:0};
            const y0=S5.me.yaw;dispatchEvent(new MouseEvent('mousemove',{movementX:300,buttons:1}));o.fp2.mouse=+(S5.me.yaw-y0).toFixed(3);}}
      }
      G.keys.Space=false;o.dieRaw=o.raw;o.dieT=+S.t.toFixed(2);o.heart=heart;o.D=S5.D.clutch;o.fpAfter=null;
      // 쓰러짐 → 3인칭 (빠른 STEP) · 1인칭 손 · 몸통은 고개가 들리며 화면 아래로 빠진 뒤 꺼짐 (한 프레임에 사라지지 않게)
      for(let i=0;i<200&&!(S.cm==='end3'&&S.bk<.3);i++){${STEP}if(i===6)o.fpMid=F.on;if(i===26)o.fpAfter=F.on;}
      ${E3S}const t0=S.e3.t,endT=+(S.t-t0).toFixed(1),P=W.me3;
      Object.assign(o,{e3,endT,end:document.getElementById('end').style.display,me3:P&&{kind:P.kind,dead:P.dead,pose:P.pose,vis:P.vis,d:+Math.hypot(P.p[0]-S5.me.p[0],P.p[2]-S5.me.p[2]).toFixed(2)},
        okDead:W.ok.dead,end3:S5.D.end3,timeK:G.timeK,errs:G.errors.slice()});
      G.sfx.play=play;return o;})()`);
    const dur = +(r.dieRaw - r.clRaw).toFixed(2), tkMax = Math.max(...r.tkC);
    say(r.okDeadRaw != null && r.clRaw > r.okDeadRaw && r.okWorld >= .7 && r.okPose === 'dead' && dur >= 2.9 && dur <= 3.15 && tkMax < .3 && r.D && Math.abs(r.D.dur - 3) < .12 && r.heart.length >= 3,
      `R1 clutch starts after 리옥선 is down (dead at raw ${r.okDeadRaw}s, clutch at raw ${r.clRaw}s, ${r.okWorld}s world later), lasts ${dur}s wall-clock with Space held (G.timeK ≤ ${tkMax} throughout), heartbeats ${JSON.stringify(r.heart)} · D ${JSON.stringify(r.D)}`);
    const f2 = r.fp2 || {};
    say(f2.on === 1 && f2.cl > .95 && f2.body === 1 && f2.gun === 0 && f2.lower === 1 && f2.pitch < -.8 && f2.vig > .5 && f2.sk === 'none' && f2.k7floor && f2.mouse === 0 && r.fpMid === 1 && r.fpAfter === 0,
      'R1 first person at +2 s: K7 dropped (on the floor), left hand on the chest, body shown, looking down, vision darkened, no skip hint, mouse look locked; collapse: still on at +0.3 s (slides out of view), off by +1.3 s: ' + JSON.stringify(f2) + ' fpMid ' + r.fpMid + ' fpAfter ' + r.fpAfter);
    e3say(r, '960×540');
    // R2 4:3 (iPad 1024×768 · 터치): 같은 결말 — 화면 비율에 맞춰 시야가 넓어져 두 시신이 잘리지 않음
    {const [p2, logs2] = await open('&lang=ko&touch', MODS5, { width: 1024, height: 768 });
      const r2 = await p2.evaluate(`(()=>{${STEP}${INF}G.story.begin(5);const S5=G.story5,S=S5.S,W=S5.W,F=G.people.fp;S5.bot=false;S5.go('final');
        for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}S5.fire();for(let i=0;i<4000&&!(S.cm==='end3'&&S.bk<.3);i++){${STEP}}
        ${E3S}const P=W.me3;return {e3,endT:+(S.t-S.e3.t).toFixed(1),end:document.getElementById('end').style.display,me3:{kind:P.kind,dead:P.dead,pose:P.pose,vis:P.vis,d:+Math.hypot(P.p[0]-S5.me.p[0],P.p[2]-S5.me.p[2]).toFixed(2)},okDead:W.ok.dead,timeK:G.timeK,errs:G.errors.slice()};})()`);
      e3say(r2, '1024×768 touch');say(!logs2.length, 'finale 4:3: no console errors ' + JSON.stringify(logs2.slice(0, 3)));await p2.close();}
    // 건너뛰기 (Space 를 계속 누름): 부여잡기는 그대로 3초, 3인칭 장면은 빨리 · 끝 카드까지 깨지지 않음
    r = await p.evaluate(`(()=>{const S5=G.story5,S=S5.S;S5.bot=false;S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}S5.fire();let n3=0,i=0;
      for(;i<4000&&document.getElementById('end').style.display!=='grid';i++){G.keys.Space=true;${STEP}if(S.cm==='end3')n3++;}G.keys.Space=false;
      return {steps:i,n3,dur:S5.D.clutch&&S5.D.clutch.dur,end:document.getElementById('end').style.display,beat:S.beat,me3:!!S5.W.me3,timeK:G.timeK,errs:G.errors.slice()};})()`);
    say(r.end === 'grid' && r.beat === 'end' && r.me3 && r.n3 > 20 && r.n3 < 80 && Math.abs(r.dur - 3) < .12 && r.timeK === 1 && !r.errs.length, 'skip key held through the finale: clutch still 3 s, ending fast-forwarded (' + r.n3 + ' steps), end card: ' + JSON.stringify(r));
    // 다시 하기 → 결말 상태가 남지 않음 (1인칭 몸통 · 시신 · 바닥 K7)
    r = await p.evaluate(`(()=>{document.querySelectorAll('#end button')[1].click();const S5=G.story5,S=S5.S,F=G.people.fp;for(let j=0;j<5;j++){${STEP}}
      return {beat:S.beat,cl:S.cl,e3:S.e3,me3:S5.W.me3,k7:G.people.props.some(q=>q.id==='k7'),Fcl:F.cl,Fbody:F.body,vig:+getComputedStyle(document.getElementById('s5e')).opacity,errs:G.errors.slice()};})()`);
    say(r.beat === 'intro' && r.cl == null && r.e3 == null && r.me3 == null && !r.k7 && !r.Fcl && !r.Fbody && r.vig === 0 && !r.errs.length, 'end card → 다시 하기 clears the finale state: ' + JSON.stringify(r));
    // S5-FID-2: 3번째 전투를 K7 (또는 RPG-7) 로 끝내도 결말은 빈 소총 → 대령의 K7
    r = await p.evaluate(`(()=>{const S5=G.story5,S=S5.S,A=G.arms,o={};S5.bot=false;
      for(const g of ['k7','rpg7','akm']){S5.go('b3');for(let j=0;j<10;j++){${STEP}}if(!A.inv.slot.includes(g))A.dbg.give(g);A.inv.cur=A.inv.slot.indexOf(g);for(let j=0;j<3;j++){${STEP}}const held=A.cur;
        S.b3.kills=2;for(const e of S5.E2)e.P.dead=true;for(let j=0;j<40&&S.beat!=='final';j++){${STEP}}for(let j=0;j<10;j++){${STEP}}const g0=G.people.fp.gun;
        for(let j=0;j<4000&&S.cl==null;j++){if(S.g==='kshot'&&!S.kf)S5.fire();${STEP}}o[g]={held,final:g0,colGives:S5.W.col.gun};}
      o.errs=G.errors.slice();return o;})()`);
    say(r.k7.held === 'k7' && r.k7.final === 'k2c1' && r.rpg7.held === 'rpg7' && r.rpg7.final === 'k2c1' && r.akm.held === 'akm' && r.akm.final === 'akm' && !r.errs.length,
      'S5-FID-2 finale shows an empty rifle (not the K7 / RPG-7 held at the end of battle 3): ' + JSON.stringify(r));
    say(!logs.length, 'finale: no console errors ' + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }
  // k) 방탄판 (mod_fps 와 같은 규칙): 1·2·3번째 전투 HUD · F 교체 2초 (재장전 취소 · 사격 잠김) · 예비 3 → 2 · 무방비 몸 2발 → 전사 → 다시 하기 = 100 + 예비 3
  //    + 검토 고침: 3번째 전투 다시 하기 · 장면 점프의 부하 A 는 AKM 으로 쏜다 (S5-GUN-3) · 구조물 폭발이 시신 정리(splice)로 적을 건너뛰지 않음 (S5-GUN-2)
  if (want('plates')) {
    const [p, logs] = await open('&lang=ko');
    const r = await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S,A=G.arms,o={};S5.bot=false;const run=n=>{for(let i=0;i<n;i++){${STEP}}};
      const hud=()=>{const h=document.getElementById('s5hp'),a=document.getElementById('s5a');return {show:getComputedStyle(document.getElementById('s5h')).display,txt:h.innerText.replace(/\\s+/g,' '),pips:h.querySelectorAll('s:not(.e)').length,empty:h.querySelectorAll('s.e').length,cls:h.className,pa:a.style.display==='block'?a.innerText:''};};
      G.params.set('god','1');for(const b of ['b1','b2','b3']){S5.go(b);run(b==='b3'?100:30);o[b]={...hud(),plate:S.plate,spare:S.spare,mode:S.mode};}G.params.delete('god'); // HUD 만 봄: 시작 1.5초 안의 무작위 피격(1번째 전투)으로 100 이 아니게 되지 않게
      // 2번째 전투: 재장전 중 F → 재장전 취소 · 사격 잠김 · '방탄판 교체 중…' → 2초 → 100 · 예비 2
      S5.go('b2');run(30);S.plate=37;A.inv.mag[A.cur]=5;G.keys.KeyR=true;run(1);G.keys.KeyR=false;run(2);const rl0=A.st.rl;
      G.keys.KeyF=true;run(1);G.keys.KeyF=false;const t0=S.t;o.swap={rl0:+rl0.toFixed(2),rl:A.st.rl,pw:+S.pw.toFixed(2),lock:A.view.lock,pa:hud().pa};run(19);o.swap.mid={plate:S.plate,spare:S.spare,pa:hud().pa};
      let i=0;for(;i<40&&S.pw>0;i++)run(1);o.swap.done={t:+(S.t-t0).toFixed(2),plate:S.plate,spare:S.spare,pw:S.pw,lock:A.view.lock,pips:hud().pips,pa:hud().pa};
      // 무방비: 몸 1발 → '무방비 · 피격 1/2' · 2발 → 전사 (머리 판정은 고정해서)
      S.plate=0;run(2);o.bare0=hud();for(let k=0;k<10;k++){S5.hurt(9);if(!S.dead)break;S5.retry();run(30);S.plate=0;run(2);} // 첫 발이 머리(15%)면 다시
      run(2);o.bare1={...hud(),body:S.body,dead:S.dead};S5.hurt(9);o.dead=S.dead;run(25);
      o.card=getComputedStyle(document.getElementById('s5d')).display;document.querySelector('#s5d button').click();run(3);o.retry={beat:S.beat,plate:S.plate,spare:S.spare,body:S.body,dead:S.dead,...hud()};
      // 1번째 전투: F 교체 중에는 M134 도 쏘지 않음
      S5.go('b1');run(30);S.plate=50;G.keys.KeyF=true;run(1);G.keys.KeyF=false;o.b1swap={pw:+S.pw.toFixed(2),lock:A.view.lock,fire:A.dbg.ad().allow().fire};run(41);o.b1swap.done={plate:S.plate,spare:S.spare,lock:A.view.lock};
      // S5-GUN-3: 3번째 전투로 바로 · 다시 하기 → 부하 둘 다 AKM · 실제로 쏨
      S5.go('b3');let fa=0;for(let i=0;i<300;i++){S5.me.p=[19,0,61.4];S.plate=100;${STEP}if(S5.W.ha.pose==='fire')fa++;}o.hench={ha:S5.W.ha.gun,hb:S5.W.hb.gun,haFired:fa}; // 문 안으로 들어선 플레이어를 봄
      // S5-GUN-2: 시신 상한까지 채운 뒤 구조물 폭발 반경 안의 적 6명 → 6명 모두
      S5.go('b1');run(400);const E=S5.E,ad=A.dbg.ad();let g=0;while(E.filter(e=>e.P.dead).length<12&&g++<80){const e=E.find(e=>!e.P.dead);if(!e)run(20);else ad.onHit(e.P,'head',999,e.P.p);}
      run(200);const live=E.filter(e=>!e.P.dead).slice(0,6),st=G.grounds.K.structs[0];live.forEach((e,k)=>{e.P.p=[st.p[0]+Math.sin(k)*1.6,st.p[1],st.p[2]+Math.cos(k)*1.6];});
      ad.onHit({st:st.id,p:st.p.slice()},'body',1e6,st.p.slice());o.blast={n:live.length,dead:live.filter(e=>e.P.dead).length,corpses:E.filter(e=>e.P.dead).length};
      o.errs=G.errors.slice();return o;})()`);
    const H = r.b1, ok3 = ['b1', 'b2', 'b3'].every(b => r[b].show === 'block' && /방탄판/.test(r[b].txt) && /^100/.test(r[b].txt) && r[b].pips === 3 && r[b].empty === 0 && r[b].plate === 100 && r[b].spare === 3);
    say(ok3, 'plates HUD in battles 1·2·3 (bar · 100 · 3 spare pips · 방탄판): ' + JSON.stringify({ b1: r.b1, b2: r.b2, b3: r.b3 }));
    const sw = r.swap;
    say(sw.rl0 > 0 && sw.rl === 0 && sw.pw > 1.9 && sw.lock === 1 && /방탄판 교체 중/.test(sw.pa) && sw.mid.plate === 37 && sw.mid.spare === 3 && sw.done.t >= 1.95 && sw.done.t <= 2.1 && sw.done.plate === 100 && sw.done.spare === 2 && sw.done.lock === 0 && sw.done.pips === 2 && !sw.done.pa,
      'F swap: cancels the reload, locks the trigger, 2 s, plate 100, spares 3 → 2: ' + JSON.stringify(sw));
    say(r.bare0.cls === 'z' && /무방비 · 피격 0\/2/.test(r.bare0.txt) && /무방비 — 방탄판 교체/.test(r.bare0.pa) && r.bare1.body === 1 && !r.bare1.dead && /피격 1\/2/.test(r.bare1.txt) && r.dead === 1 && r.card === 'grid'
      && r.retry.beat === 'b2' && !r.retry.dead && r.retry.plate === 100 && r.retry.spare === 3 && r.retry.body === 0 && r.retry.pips === 3,
      'plate 0 → body hit 1/2 → 2/2 = death card → retry resets plates: ' + JSON.stringify({ bare0: r.bare0, bare1: r.bare1, dead: r.dead, card: r.card, retry: r.retry }));
    say(r.b1swap.pw > 1.9 && r.b1swap.lock === 1 && r.b1swap.fire === 0 && r.b1swap.done.plate === 100 && r.b1swap.done.spare === 2 && r.b1swap.done.lock === 0, 'F swap at the door gun (M134 locked for 2 s): ' + JSON.stringify(r.b1swap));
    say(r.hench.ha === 'akm' && r.hench.hb === 'akm' && r.hench.haFired > 0, 'S5-GUN-3 battle 3 entered directly: henchman A holds an AKM and fires: ' + JSON.stringify(r.hench));
    say(r.blast.n >= 4 && r.blast.dead === r.blast.n, 'S5-GUN-2 structure blast with the corpse cap full kills every enemy in range: ' + JSON.stringify(r.blast));
    say(!r.errs.length && !logs.length, 'plates: no errors ' + JSON.stringify(r.errs) + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }
  // l) M134 '개사기': 일부러 6° 빗겨 조준해도 (원뿔 9° 안) 탄이 가장 가까운 적으로 — 표적을 죽지 않게 두고 명중률 · 자석 끄면 · 12° (원뿔 밖) · 실제 처치 속도
  if (want('m134')) {
    const [p, logs] = await open('&lang=ko');
    const r = await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S,A=G.arms,E=S5.E,PE=G.people.eye;S5.bot=false;S5.go('b1');for(let i=0;i<300;i++){${STEP}}
      for(const s of G.grounds.K.structs)G.grounds.wreck(s.id); // 병사만 (구조물도 원뿔 안의 표적이 됨)
      Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>G.canvas}); // 사람처럼: 마우스 왼쪽 버튼 (봇 아님)
      const ad=A.dbg.ad(),loc=v=>{const M=S.HM;return[M[0]*v[0]+M[1]*v[1]+M[2]*v[2],M[4]*v[0]+M[5]*v[1]+M[6]*v[2],M[8]*v[0]+M[9]*v[1]+M[10]*v[2]];};
      const run=(sec,off,tank)=>{const s0=A.D.shots,h0=A.D.hits,m0=A.D.mg,k0=S.b1.kills;let ang=0,an=0,down=0;dispatchEvent(new MouseEvent('mousedown',{button:2}));
        for(let i=0;i<sec/.05;i++){S.heat=0;S.oh=0;for(const e of E)if(!e.P.dead)e.hp=tank?1e9:Math.min(e.hp,60);
          const ey=ad.eye();let b=null,bd=1e9;
          for(const e of E){if(e.P.dead||e.P.vis===false)continue;const h=PE(e.P),c=[h[0],h[1]-.3,h[2]],v=[c[0]-ey[0],c[1]-ey[1],c[2]-ey[2]],L=Math.hypot(...v);if(L>120)continue;const d=v.map(x=>x/L);if(ad.solid(ey,d,L)<L-.3)continue;
            const l=loc(d),ry=Math.atan2(l[0],l[2])-Math.PI/2,rp=Math.asin(l[1]);if(Math.abs(ry)>.95||rp<-1.05||rp>.2)continue;if(L<bd){bd=L;b={c,ry,rp};}}
          if(b){S.ry=b.ry+off/Math.cos(b.rp);S.rp=b.rp;}if(!!b!==!!down){down=b?1:0;dispatchEvent(new MouseEvent(b?'mousedown':'mouseup',{button:0}));} // 표적이 있을 때만 방아쇠 (오른쪽 버튼으로 회전은 유지)
          ${STEP}
          if(b&&A.st.spin>=1){const f=ad.fwd(),v=[b.c[0]-ey[0],b.c[1]-ey[1],b.c[2]-ey[2]],L=Math.hypot(...v);ang+=Math.acos(Math.min(1,(f[0]*v[0]+f[1]*v[1]+f[2]*v[2])/L));an++;}}
        dispatchEvent(new MouseEvent('mouseup',{button:0}));dispatchEvent(new MouseEvent('mouseup',{button:2}));for(let i=0;i<30;i++){${STEP}}
        const sh=A.D.shots-s0,hi=A.D.hits-h0;return {shots:sh,hits:hi,hr:+(hi/Math.max(1,sh)).toFixed(3),mg:A.D.mg-m0,aimErrDeg:+(ang/Math.max(1,an)*57.3).toFixed(2),kills:S.b1.kills-k0};};
      const o={};o.assist6=run(12,.105,1);const mg=A.W.m134.mg;A.W.m134.mg=0;o.noAssist6=run(12,.105,1);A.W.m134.mg=mg;o.assist12=run(8,.21,1);o.kill6=run(20,.105,0);
      o.dmg=A.W.m134.dmg;o.spinUp=A.D.spinUp;o.errs=G.errors.slice();return o;})()`);
    const a = r.assist6, n = r.noAssist6;
    say(a.shots > 300 && a.hr >= .9 && a.aimErrDeg >= 5 && a.aimErrDeg <= 7 && n.hr < .35 && r.assist12.hr < a.hr && r.dmg >= 60,
      `M134 aim assist, aim deliberately ${a.aimErrDeg}° off (immortal targets): hits/shots ${a.hits}/${a.shots} = ${a.hr} · assist off ${n.hits}/${n.shots} = ${n.hr} · 12° off (outside the cone) ${r.assist12.hr}: ` + JSON.stringify(r));
    const k6 = r.kill6, mgr = +(k6.hits / Math.max(1, k6.mg)).toFixed(3);
    say(k6.kills >= 8 && k6.mg >= 10 && mgr >= .8, `M134 kills with 6° aim error (20 s, real damage ${r.dmg}, trigger only while a soldier is in reach): ${k6.kills} soldiers · rounds steered by the magnet ${k6.mg}, hits ${k6.hits} = ${mgr} of them (all rounds: ${k6.hits}/${k6.shots} = ${k6.hr} — after a kill the next rounds fly along the 6°-off aim until another soldier is in the cone, so that ratio depends on where the targets happen to be)`);
    say(!r.errs.length && !logs.length, 'm134: no errors ' + JSON.stringify(r.errs) + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }
  await b.close();
  console.log(bad ? `=== ${bad} FAILED ===` : '=== ALL PASS ===');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
