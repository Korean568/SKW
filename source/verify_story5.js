// 스토리 5 검증 (주석궁 외부, 폐허가 된 서강시 : 복수) — node verify_story5.js [bot | nogr | beats | death | b2ai | kshot | slow | title | en | touch | finale | plates | m134 | look360 | credits | ext] (인자 없으면 전부)
// 1.06: 기존 묶음은 1.05 흐름 그대로 (&ext=0 · &diff=easy = 1.05 보통) · 'ext' = 확장 구간 (b1b · rooftop · sweep · c2 — 봇 900걸음 진행 · 사람 수 · 오류 · 대본으로 되돌려 줌 · 체크포인트 · 이어하기)
// 봇으로 끝 카드까지 · 대사 26줄 = story5.txt (괄호 지문 없음) · 전투 숫자 (100 / 구조물 12 · 25 · 2) · 바닥 총 규칙 · 슬로 모션 · K7 한 발 (자동 · 클릭)
// · 전사 → 다시 하기 · 홈(캠페인 · 온라인 — 장 고르기 없음) · 영어 사전 빠짐 없음 · 터치 버튼 묶음 · G.errors · 콘솔 오류. mod_grounds 없이(대체 경로)도 끝까지
// · 결말(finale) — 결말 둘 (1.12): R1 배드엔딩 (K7 빗나감 · 입력 없음) = 리옥선이 장전을 마치고 쏨 → 김민철이 심장을 부여잡음 (실제 G.tick · 슬로 모션 중 실제 시간 3초 · Space 로 못 줄임) → 쓰러짐 (손이 화면 아래로 빠짐) → 크레딧 → 조선민주주의인민공화국 승리 · R2 해피엔딩 (머리 · 몸통) = 리옥선 사망 · 부여잡기 없음 → 3인칭: K7 을 든 채 선 김민철 가까이에서 시작해 리옥선까지 (16:9 · 4:3 iPad · 가림 없음 · 다른 시신보다 크게) → 크레딧 → 대한민국 승리 · 건너뛰기 · 마지막 총이 K7 이어도 빈 소총 · 다시 시작(start) 하면 결말 상태가 남지 않음
// · 방탄판 (스토리 1 과 같음: HUD · F 교체 2초 · 예비 3 · 무방비 몸 2발 → 전사 → 다시 하기) · M134 자석 조준 (일부러 6° 빗겨 쏴도 명중)
// · 엔딩 크레딧(credits): 3인칭 결말 뒤 → 크레딧 → 끝 카드(처음 화면만 · 이어하기 기록 지움) · 내용(이야기 5편 = G.story.CH · 개발사 로고 그림 그대로 · 등장인물 · 쓰러진 이들 · 무기 · 만든 방법 · 영감을 받은 작품 · 감사) · 마지막 줄까지 · 4배 빨리 · Esc/Enter/버튼
//   · 영어(한국어 없음) · 터치 배치 · 크레딧이 시작되면 엔딩을 본 것 → 홈에 '크레딧' 버튼 (홈에서 연 크레딧은 verify_home.js ending) · 음악 'credits' → 꺼짐 · 정리(다시 시작 · 처음 화면 · 장면 점프 · 언어) · 오류 없음
//   · 저절로 끝날 때 밝은 장면이 한 프레임도 비치지 않음 · Android 뒤로 가기 = 일시정지 · 세로 화면 멈춤 · 영어 홈 버튼 한 줄
//   (홈 · 캠페인 칸 · 이어하기 · 장 넘김(캠페인)은 verify_home.js)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { FLAGS } = require('./flags3'); // 엔진 3 SwiftShader 플래그 (SKW_BACKEND=gl → WebGL2)
const MODS5 = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
const NOGR = MODS5.replace('grounds,', '');
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const AIM = `const aim=(S5,part)=>{const O=S5.W.ok,e=G.people.eye(O),q=part==='head'?[e[0],e[1],e[2]]:[e[0],e[1]-.3,e[2]],c=G.cam.pos,d=[q[0]-c[0],q[1]-c[1],q[2]-c[2]];S5.me.yaw=Math.atan2(d[0],d[2]);S5.me.pit=Math.atan2(d[1],Math.hypot(d[0],d[2]));};`; // 결말 K7: 김민철의 시선을 리옥선의 몸통(눈 − .3 m) · 머리로 (사람의 K7 조준은 따라가지 않음 — STEP 한 번 뒤 카메라가 그쪽)
// 장면 목록은 mod_story5.js 에서 읽음 (BEATS · XBEATS) — 기존 묶음은 1.05 장면 (확장 장면 빼고 · &ext=0)
const SRC5 = fs.readFileSync(path.join(__dirname, 'mod_story5.js'), 'utf8'), arr5 = n => JSON.parse(SRC5.match(new RegExp('const ' + n + '=(\\[[^\\]]*\\])'))[1].replace(/'/g, '"'));
const ALLB = arr5('BEATS'), XBEATS = arr5('XBEATS'), BEATS = ALLB.filter(b => !XBEATS.includes(b));
const ALLOWED = ['k2', 'k2a', 'k2c', 'k14', 'akm', 'rpg7', 'm16', 'aug'];
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = k => !only.length || only.includes(k);

// 대본 대사 26줄: story5.txt (원본 · git 에 올리지 않음) 가 있으면 거기서 읽고, 없으면 아래 사본 — 둘이 다르면 실패
const COPY = [['김민철', '그럼 다들 복수를 시작해봅시다!!'], ['고혁명', '내 타고 온 직승기로 같이 가자우.'], ['이자용', '좋습니다. 가시죠.'], ['마스크 대령', '드디어 복수를 하는군!'],
  ['박창원', '그 t***fㅅㄲ들한테 미니건으로 갈겨버릴까? 아니면 단검으로 찔러버릴까?'], ['신영호', '어쨌든 드갑시다!'], ['북측군인', '저기 종간나ㅅㄲ들이다!!'], ['박창원', '큰일 날 뻔 했어.'],
  ['김민철', '감사합니다.'], ['마스크 대령', '너. 미니건 쏴본적 있어?'], ['김민철', '아뇨.'], ['마스크 대령', '그럼 지금 쏴봐.'], ['김민철', '제가요..?'], ['마스크 대령', '그래.'],
  ['박창원', '빨리 해봐, 대령님이 시키셨잖아.'], ['김민철', '옙!'], ['마스크 대령', '김민철! 지금 주석궁 안에 잠입할 사수가 부족하다! 들어갈 수 있는가?'], ['김민철', '예! 들어갈 수 있습니다!'],
  ['마스크 대령', '그럼 내려가세!'], ['마스크 대령', '드가자!!'], ['고혁명', '리옥선은 집무실에 있을 겁네다!'], ['리옥선', '두개골을 으스러주마!!!'], ['김민철', 't***f!'], ['김민철', '탄약이 부족하다!'],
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
  const open = async (q, mods = MODS5, vp = { width: 960, height: 540 }, po = {}) => {
    const p = await b.newPage(Object.assign({ viewport: vp }, po)), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    const qx = (/[?&]ext=/.test(q) ? '' : '&ext=0') + (/[?&]diff=/.test(q) ? '' : '&diff=easy');// 1.05 흐름 · 1.05 보통 = 1.06 쉬움 (기존 검사의 숫자 그대로)
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&mods=${mods}${q}${qx}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 }); return [p, logs];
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
      if(S.beat==='credits'&&G.credits.on)o.cred=1;
      if(S.beat==='end'&&document.getElementById('end').style.display==='grid'){o.end=document.getElementById('end').innerText;break;}
    }
    G.keys.Space=false;o.steps=i;o.t=+S.t.toFixed(1);o.D=JSON.parse(JSON.stringify(S5.D));o.timeK=G.timeK;o.errs=G.errors.slice();o.armsShots=A.D.shots;
    return o;})()`;
  const botCheck = (r, logs, tag, nstruct) => {
    const D = r.D, ord = BEATS.every((x, k) => r.beats.indexOf(x) === k) && r.beats.length === BEATS.length;
    const dur = { b1: +(r.bt.jump - r.bt.b1).toFixed(1), b2: +(r.bt.door - r.bt.b2).toFixed(1), b3: +(r.bt.final - r.bt.b3).toFixed(1) };
    say(ord && r.cred === 1 && /대한민국 승리|Republic of Korea wins/.test(r.end || ''), `${tag} reaches the end card through the ending credits, beats in order: ${r.beats.join(' ')} (${r.steps} steps, story ${r.t} s, battles ${JSON.stringify(dur)})`);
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
      && ['b2', 'door'].every(x => r[x].palace && r[x].hole) && ['b3', 'final', 'credits'].every(x => r[x].palace && r[x].blown) && r.credits.cm === 'cred';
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
  // d2) 2번째 전투 북한군 AI (플레이어 신고: 기둥 · 문틀에 대고 제자리 뛰기, 아무도 못 보는 자리에서 멍하니 서 있기)
  //   플레이어가 홀 몇 자리에 서 있고(무적 · 쏘지 않음) 25초 산 적은 쓰러뜨려 새로 나오게, 자리마다 50초 (고정 난수)
  //   · 'go' 중 1초 동안 1 m 도 못 간 구간 없음 (예전: 경계에서 곧장 ↔ 경로점을 오가며 최대 30초) · 표적 없는 'hold' 3.2초 이하 (예전 ~9초) · 걷는 영역 밖 없음 · 플레이어에게 실제로 쏨
  if (want('b2ai')) {
    const [p, logs] = await open('&lang=ko');
    const r = await p.evaluate(`(()=>{let sd=7;Math.random=()=>{sd=(sd+0x6D2B79F5)>>>0;let t=sd;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
      ${STEP}G.story.begin(5);const S5=G.story5,S=S5.S,dxz=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),o={n:0,jam:0,jamAt:'',idle:0,idleAt:'',out:0,tg:0,hold:0,fire:0,spots:[]};G.params.set('god','1');S5.bot=false;
      for(const spot of [[18.4,0,32],[14,0,35],[15.8,0,25.4]]){
        S5.go('b2');const T=new Map();let f0=o.fire;
        for(let i=0;i<1000;i++){
          S5.me.p=spot.slice();S.b2.n=Math.min(S.b2.n,20);S.b2.kills=Math.min(S.b2.kills,20);
          const pre=S5.E2.filter(e=>!e.hench&&!e.P.dead).map(e=>[e,e.st]);
          ${STEP}
          for(const [e,st0] of pre){
            if(e.P.dead)continue;let r=T.get(e);if(!r){T.set(e,r={h:[],jam:0,idle:0,born:S.t});o.n++;}
            const q=e.P.p,c=G.palace.collide(q,.27);if(Math.hypot(c[0]-q[0],c[2]-q[2])>.05)o.out++;
            if(st0==='go'&&e.st==='go'){r.h.push(q.slice());if(r.h.length>21)r.h.shift();if(r.h.length>20&&dxz(r.h[0],q)<1){r.jam+=.05;if(r.jam>o.jam){o.jam=+r.jam.toFixed(2);o.jamAt=q.map(v=>+v.toFixed(1))+' → '+e.post;}}else r.jam=0;}
            else {r.h.length=0;r.jam=0;}
            if(e.st==='hold'){o.hold+=.05;if(e.tg){o.tg+=.05;r.idle=0;if(e.tg.pl&&e.P.pose==='fire')o.fire+=.05;}else{r.idle+=.05;if(r.idle>o.idle){o.idle=+r.idle.toFixed(2);o.idleAt=q.map(v=>+v.toFixed(1))+'';}}}else r.idle=0;
          }
          for(const e of S5.E2){const r=T.get(e);if(r&&!e.hench&&!e.P.dead&&S.t-r.born>25)G.arms.dbg.ad().onHit(e.P,'head',999,e.P.p);}
        }
        o.spots.push(+(o.fire-f0).toFixed(1));
      }
      G.params.delete('god');o.tg=+(o.tg/Math.max(1,o.hold)).toFixed(2);o.hold=+o.hold.toFixed(1);o.fire=+o.fire.toFixed(1);o.errs=G.errors.slice();return o;})()`);
    say(r.n >= 30 && r.jam === 0 && r.idle <= 3.2 && r.out === 0 && r.tg >= .7 && r.spots.every(x => x > 0) && !r.errs.length && !logs.length,
      `b2 enemy AI over 3 × 50 s: ${r.n} soldiers · no 1 s stretch of 'go' under 1 m (worst extra ${r.jam} s ${r.jamAt}) · idle hold ≤ 3.2 s (${r.idle} s ${r.idleAt}) · off-walkable ${r.out} · hold with a target ${r.tg} · firing at the player per spot ${JSON.stringify(r.spots)} s ` + JSON.stringify(r.errs) + JSON.stringify(logs.slice(0, 3)));
    await p.close();
  }
  // e) K7 한 발 — 결말 둘 (G2 · 1.12): 리옥선의 장전(RL 3.5 초)이 끝나기 전에 머리 · 몸통을 맞히면 해피엔딩 (3인칭 결말 → 대한민국 승리) ·
  //    팔다리 · 빗나감 · 입력 없음(자동 사격 없음 — 사람의 K7 조준은 따라가지 않음, 봇만) = 배드엔딩 (부여잡기 → 쓰러짐 → 크레딧 → 조선민주주의인민공화국 승리)
  if (want('kshot')) {
    const [p, logs] = await open('&lang=ko');
    const END = `end:document.getElementById('end').style.display,endTxt:document.getElementById('end').innerText,timeK:G.timeK,beat:S.beat,errs:G.errors.slice()`;
    // R1 (배드엔딩) 입력 없음 (터치에서 손을 뗌): 쏘지 않음 → 3.5 초에 'bad' → 장전을 마친 리옥선이 쏨 → 부여잡기 3 초 → 크레딧 → 끝 카드 (3인칭 결말 없음)
    let r = await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S;for(const k of ['kshot','clutch','end3','endK'])delete S5.D[k];S5.bot=false;S5.go('final');let i=0,bad=null,shown=null,gun=null;
      for(;i<4000&&S.cl==null;i++){${STEP}if(S.g==='kshot'&&shown==null&&S.t-S.gt>.5){shown=getComputedStyle(document.getElementById('s5p')).display;gun=G.people.fp.gun;}if(S.endK&&bad==null)bad=+(S.t-S.gt).toFixed(2);}
      const okAlive=!S5.W.ok.dead,hitMe=S.hitMe;for(i=0;i<4000&&document.getElementById('end').style.display!=='grid';i++){${STEP}}
      return {kf:!!S.kf,kshot:S5.D.kshot||null,endK:S5.D.endK,bad,shown,gun,okAlive,hitMe,okDead:!!S5.W.ok.dead,clutch:S5.D.clutch||null,end3:S5.D.end3||null,e3:S.e3,me3:!!S5.W.me3,${END}};})()`);
    say(!r.kf && !r.kshot && r.endK === 'bad' && r.bad >= 3.45 && r.bad < 3.65 && r.shown === 'block' && r.gun === 'k7' && r.okAlive && r.hitMe && !r.okDead && r.clutch && r.clutch.dur >= 2.95 && !r.end3 && r.e3 == null && !r.me3
      && r.end === 'grid' && /조선민주주의인민공화국 승리/.test(r.endTxt) && r.timeK === 1 && !r.errs.length,
      'kshot R1 no input (touch, no tap): no automatic shot, bad ending at 3.5 s → 리옥선 shoots, clutch 3 s, no 3rd-person ending → DPRK end card: ' + JSON.stringify(r));
    // R2 (해피엔딩) 리옥선의 몸통을 겨누고 클릭(mousedown 0): 몸통 명중 → 리옥선 사망 · 부여잡기 없음 → 3인칭 결말 (김민철은 K7 을 든 채 섬) → 크레딧 → 대한민국 승리
    r = await p.evaluate(`(()=>{${AIM}const S5=G.story5,S=S5.S;for(const k of ['kshot','clutch','end3','endK'])delete S5.D[k];S5.bot=false;S5.go('final');let i=0;for(;i<4000&&S.g!=='kshot';i++){${STEP}}
      for(let j=0;j<10;j++){${STEP}}const shown=getComputedStyle(document.getElementById('s5p')).display,k=document.getElementById('s5p').dataset.k;
      for(let j=0;j<3;j++){aim(S5,'body');${STEP}}
      dispatchEvent(new MouseEvent('mousedown',{button:0}));for(let j=0;j<30;j++){${STEP}}const okDead=!!S5.W.ok.dead;
      let n3=0;for(i=0;i<4000&&document.getElementById('end').style.display!=='grid';i++){${STEP}if(S.cm==='end3')n3++;}const P=S5.W.me3;
      return {kshot:S5.D.kshot,endK:S5.D.endK,shown,k,okDead,clutch:S5.D.clutch||null,cl:S.cl,end3:!!S5.D.end3,n3,me3:P&&{dead:!!P.dead,pose:P.pose,gun:P.gun},${END}};})()`);
    say(r.kshot && r.kshot.auto === 0 && /^(body|head)$/.test(r.kshot.part) && r.endK === 'good' && r.shown !== 'none' && r.k === 'Enter' && r.okDead && !r.clutch && r.cl == null && r.end3 && r.n3 > 20
      && r.me3 && !r.me3.dead && r.me3.gun === 'k7' && r.end === 'grid' && /대한민국 승리/.test(r.endTxt) && r.timeK === 1 && !r.errs.length,
      'kshot R2 aimed click (body) → happy ending: 리옥선 dies, no clutch, 3rd-person ending (김민철 standing with the K7) → ROK end card: ' + JSON.stringify(r));
    // R1 (배드엔딩) 클릭했지만 빗나감 (리옥선에게서 .5 rad 옆): 'miss' → 'bad' → 부여잡기 → 끝 카드 조선민주주의인민공화국 승리
    r = await p.evaluate(`(()=>{${AIM}const S5=G.story5,S=S5.S;for(const k of ['kshot','clutch','end3','endK'])delete S5.D[k];S5.bot=false;S5.go('final');let i=0;for(;i<4000&&S.g!=='kshot';i++){${STEP}}
      for(let j=0;j<10;j++){${STEP}}for(let j=0;j<3;j++){aim(S5,'body');S5.me.yaw+=.5;${STEP}}
      dispatchEvent(new MouseEvent('mousedown',{button:0}));for(let j=0;j<30;j++){${STEP}}const okAlive=!S5.W.ok.dead;
      for(i=0;i<4000&&document.getElementById('end').style.display!=='grid';i++){${STEP}}
      return {kshot:S5.D.kshot,endK:S5.D.endK,okAlive,clutch:S5.D.clutch||null,end3:!!S5.D.end3,${END}};})()`);
    say(r.kshot && r.kshot.auto === 0 && r.kshot.part === 'miss' && r.endK === 'bad' && r.okAlive && r.clutch && r.clutch.dur >= 2.95 && !r.end3 && r.end === 'grid' && /조선민주주의인민공화국 승리/.test(r.endTxt) && r.timeK === 1 && !r.errs.length && !logs.length,
      'kshot R1 click that misses → bad ending (clutch, DPRK end card): ' + JSON.stringify(r) + ' ' + JSON.stringify(logs.slice(0, 3)));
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
  // g) 홈: 캠페인 · 온라인 (장 고르기 없음) · 이어하기 줄 = 스토리 5 제목 · begin(5) · title() 로 깨끗하게 (캠페인 칸 닫힘) · ?story=5&scene=b2 · 일시정지 이름
  if (want('title')) {
    let [p, logs] = await open('&lang=ko&desktop');
    let r = await p.evaluate(`(()=>{${STEP}G.story.title();const o={};o.ch=document.querySelectorAll('#ov .ch').length;o.hm=[...document.querySelectorAll('#ov .hm button')].filter(e=>e.style.display!=='none').map(e=>e.firstChild.nodeValue);
      G.story.save(5);document.querySelector('#ov .sg').click();o.t5=document.querySelector('#ov .ct').innerText;G.story.save(0);G.story.begin(5);o.on=G.story5.on;o.ov=document.getElementById('ov').style.display;
      for(let i=0;i<20;i++){${STEP}}G.desktop.pause();o.pause=document.querySelector('#dk')?document.querySelector('#dk').innerText.split('\\n').find(l=>/스토리 5/.test(l))||'':'';G.desktop.resume();
      G.story5.go('final');for(let i=0;i<200&&!(G.story5.S.tk<.5);i++){${STEP}}o.tkMid=G.timeK;
      G.story.title();const P=G.palace.S;
      Object.assign(o,{off:!G.story5.on,grounds:!!G.grounds.on,ext:G.ruins.ext,timeK:G.timeK,bound:!!G.arms.bound,blown:!!(P.doors&&P.doors.blown),hole:P.hole,cabin:G.cabin.on,ovd:document.getElementById('ov').style.display,
        palace:!!G.palace.on,ruins:!!G.ruins.on,kit:[G.grounds.kit.cabin.on,...G.grounds.kit.chutes.map(c=>c.on),...G.grounds.kit.charges.map(c=>c.on),...G.grounds.kit.ropes.map(c=>c.on)].some(Boolean),
        hud:getComputedStyle(document.getElementById('s5h')).display,view:G.story.H.v,sp:getComputedStyle(document.querySelector('#ov .sp')).visibility,errs:G.errors.slice()});
      // 키보드: 숫자(예전 장 고르기)는 아무 일 없음 · 아래 화살표는 캠페인 → 온라인 → 캠페인
      for(const d of [1,2,3,4,5])dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+d}));for(let i=0;i<2;i++){${STEP}}o.digit={s1:G.story.S.on,s5:G.story5.on,view:G.story.H.v,ov:document.getElementById('ov').style.display};
      const fc=()=>(document.querySelector('#ov .f')||{}).className;dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowDown'}));o.d1=fc();dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowDown'}));o.wrap=fc();
      return o;})()`);
    say(r.ch === 0 && JSON.stringify(r.hm) === JSON.stringify(['캠페인', '온라인']) && /이어하기/.test(r.t5) && /스토리 5 — 주석궁 외부, 폐허가 된 서강시 : 복수/.test(r.t5) && r.on && r.ov === 'none' && /스토리 5 — 주석궁 외부/.test(r.pause) && r.tkMid < 1
      && r.off && !r.grounds && r.ext == null && !(r.timeK < 1) && !r.bound && !r.blown && r.hole == null && r.cabin === true && r.ovd === 'grid' && r.view === 'home' && r.sp === 'hidden' && !r.palace && !r.ruins && !r.kit && r.hud === 'none'
      && !r.digit.s1 && !r.digit.s5 && r.digit.view === 'home' && r.digit.ov === 'grid' && r.d1 === 'mt f' && r.wrap === 'sg f' && !r.errs.length && !logs.length, 'title: home 캠페인 · 온라인 (no chapter list · digits do nothing), 이어하기 line names Story 5, begin(5), pause name, title() cleans up and closes the Campaign panel: ' + JSON.stringify(r) + ' ' + JSON.stringify(logs.slice(0, 3)));
    // PC 홈(?desktop): 캠페인 · 온라인 · 설정 줄 · 조작 안내 · 로고 / 캠페인 칸(이어하기 줄) 이 PC판 기본 창(1280×720)과 흔한 창 크기 안에 다 들어감
    for (const [w, h] of [[1280, 720], [1366, 768], [1536, 730], [1920, 1080], [960, 540]]) {
      await p.setViewportSize({ width: w, height: h });
      const q = await p.evaluate(`(()=>{const fit=()=>{const ov=document.getElementById('ov'),L=[...ov.querySelectorAll('*')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height>0).map(e=>e.getBoundingClientRect());
        return {top:Math.min(...L.map(r=>r.top))|0,bottom:Math.max(...L.map(r=>r.bottom))|0,right:Math.max(...L.map(r=>r.right))|0};};
        G.story.title();const a=fit();G.story.save(5);G.story.title();document.querySelector('#ov .sg').click();const b=fit();G.story.save(0);G.story.title();return {home:a,single:b,w:innerWidth,h:innerHeight};})()`);
      say([q.home, q.single].every(x => x.top >= 0 && x.bottom <= q.h && x.right <= q.w), `PC home ${w}×${h} fits (home · Campaign panel): ` + JSON.stringify(q));
    }
    // 엔딩을 본 뒤(크레딧 버튼 · 난이도 줄 — 홈 · 캠페인 칸이 한 줄씩 길어짐)에도 같은 창 크기 안에 다 들어감
    await p.evaluate(() => G.story.done());
    for (const [w, h] of [[1280, 720], [1366, 768], [1536, 730], [1920, 1080], [960, 540]]) {
      await p.setViewportSize({ width: w, height: h });
      const q = await p.evaluate(`(()=>{const fit=()=>{const ov=document.getElementById('ov'),L=[...ov.querySelectorAll('*')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height>0).map(e=>e.getBoundingClientRect());
        return {top:Math.min(...L.map(r=>r.top))|0,bottom:Math.max(...L.map(r=>r.bottom))|0,right:Math.max(...L.map(r=>r.right))|0};};
        G.story.save(5);G.story.title();const a=fit();a.cd=document.querySelector('#ov .cd').offsetHeight;document.querySelector('#ov .sg').click();const b=fit();b.df=document.querySelector('#ov .df').offsetHeight;G.story.save(0);G.story.title();return {home:a,single:b,w:innerWidth,h:innerHeight};})()`);
      say([q.home, q.single].every(x => x.top >= 0 && x.bottom <= q.h && x.right <= q.w) && q.home.cd > 0 && q.single.df > 0, `PC home ${w}×${h} fits after the ending (home with 크레딧 · Campaign panel with 난이도): ` + JSON.stringify(q));
    }
    await p.close();
    [p, logs] = await open('&lang=ko&story=5&scene=b2');
    r = await p.evaluate(`(()=>{for(let i=0;i<20;i++){${STEP}}return {on:G.story5.on,beat:G.story5.S.beat,mode:G.story5.S.mode,palace:!!G.palace.on,ov:document.getElementById('ov').style.display,errs:G.errors.slice()};})()`);
    say(r.on && r.beat === 'b2' && r.palace && r.ov === 'none' && !r.errs.length && !logs.length, '?story=5&scene=b2 boots straight into battle 2: ' + JSON.stringify(r));
    await p.close();
    // 주소 장면 점프로 결말에 바로 가면(?story=5&scene=end · credits) 캠페인을 마친 것이 아님: 엔딩을 본 표시가 켜지지 않고 이어하기 저장도 그대로 → 같은 실행에서 캠페인으로 들어온 스토리 5 는 평소대로
    for (const sc of ['end', 'credits']) {
      const q = await b.newPage({ viewport: { width: 960, height: 540 } }), lg = [];
      q.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && lg.push(m.text().slice(0, 200))); q.on('pageerror', e => lg.push('pageerror ' + e.message));
      await q.addInitScript(() => { try { localStorage.setItem('skw-campaign', '3'); } catch (e) { } });
      await q.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&mods=${MODS5}&lang=ko&story=5&scene=${sc}`); await q.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
      const h = await q.evaluate(`(()=>{for(let i=0;i<20;i++){${STEP}}const o={beat:G.story5.S.beat,cr:G.credits.on,end:document.getElementById('end').style.display,ending:localStorage.getItem('skw-ending'),save:localStorage.getItem('skw-campaign'),seen:G.story.seen()};
        G.story.title();G.story.play(5);G.story5.go('credits');for(let i=0;i<3;i++){${STEP}}o.camp={cr:G.credits.on,ending:localStorage.getItem('skw-ending'),save:G.story.saved(),seen:G.story.seen()};o.errs=G.errors.slice();return o;})()`);
      say((sc === 'end' ? h.beat === 'end' && h.end === 'grid' : h.cr) && h.ending === null && h.save === '3' && h.seen === 0 && h.camp.cr && h.camp.ending === '1' && h.camp.save === 0 && h.camp.seen === 1 && !h.errs.length && !lg.length,
        `?story=5&scene=${sc} (URL jump) does not count as finishing the campaign: no ending flag, save 3 kept · then Story 5 from the campaign (play 5) → credits unlock as usual: ` + JSON.stringify(h));
      await q.close();
    }
  }
  // h) 영어: 모든 장면 · HUD · 과열 · 전사 카드 · 시한폭탄 · 쏴라 · 끝 카드 · 처음 화면 · 일시정지 이름 → G.i18n.miss 비어 있음
  if (want('en')) {
    const [p, logs] = await open('&lang=en&desktop');
    const r = await p.evaluate(`(async()=>{${STEP}${AIM}await null;G.story.title();await null;G.story.begin(5);const S5=G.story5,S=S5.S,o={dl:[],ttl:[]};S5.bot=true;
      const run=async(n,f)=>{for(let i=0;i<n;i++){f&&f(i);${STEP}await null;const d=document.getElementById('dl');d.style.opacity==='1'&&o.dl.push(d.textContent);const t=document.getElementById('ttl');t.style.opacity==='1'&&t.textContent&&o.ttl.push(t.textContent);}};
      for(const b of ${JSON.stringify(BEATS)}){S5.go(b);await run(b==='final'?400:120,()=>{G.keys.Space=!S.mode&&!S.walk&&S.g!=='kshot';});}
      G.keys.Space=false;
      S5.bot=false;S5.go('b1');await run(30);S.heat=1;S.oh=1;await run(10);o.oh=document.getElementById('s5ht').innerText;o.hud=document.getElementById('s5h').innerText;
      for(let k=0;k<10;k++){S.plate=0;S.spare=0;S.body=0;S.hcd=0;S5.hurt(5);if(!S.dead)break;S5.retry();await run(30);} // 첫 발(무방비)이 머리(15%)면 다시 — 1번째 전투는 맞은 뒤 .7초 동안 더 맞지 않으므로 한 스텝 뒤 HUD 를 읽음
      await run(1);o.plate=document.getElementById('s5hp').innerText+' | '+document.getElementById('s5a').innerText;
      for(let i=0;i<400&&!S.dead;i++){S.plate=0;S.spare=0;i%20||S5.hurt(5);${STEP}await null;}await run(25);o.death=document.getElementById('s5d').innerText;S5.retry();await run(3);
      S5.go('door');for(let i=0;i<4000&&!(S.cd>0)&&S.beat==='door';i++){if(S.g==='atDoor'){S5.me.p=[19.2,0,55.4];}${STEP}await null;}await run(20);o.cd=document.getElementById('s5c').innerText;
      S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}await null;}await run(5);o.p=document.getElementById('s5p').innerText;
      for(let j=0;j<3;j++){aim(S5,'body');${STEP}}S5.fire();for(let i=0;i<3000&&document.getElementById('end').style.display!=='grid';i++){${STEP}await null;}o.end=document.getElementById('end').innerText;
      G.story.save(5);G.story.title();await null;document.querySelector('#ov .sg').click();await null;await run(2);o.title=document.querySelector('#ov .ct').innerText;G.story.save(0);
      G.story.begin(5);await run(2);G.desktop.pause();await null;o.pause=document.getElementById('dk')?document.getElementById('dk').innerText.split('\\n').find(l=>/Story 5/.test(l))||'':'';G.desktop.resume();await null;
      G.story.title();await null;
      o.miss=[...G.i18n.miss];o.errs=G.errors.slice();o.dl=[...new Set(o.dl)];o.ttl=[...new Set(o.ttl)];return o;})()`);
    const ko = s => /[가-힣ㄱ-ㆎ]/.test(s);
    const okUI = /OVERHEAT/.test(r.oh) && /Armor/.test(r.hud) && /Exposed · hits [01]\/2/.test(r.plate) && /Exposed — No spare plates/.test(r.plate) && /Killed in Action/.test(r.death) && /Time bomb/.test(r.cd) && /Shoot!/.test(r.p) && /^Republic of Korea wins/.test(r.end) && /Story 5 — Outside the Presidential Palace/.test(r.title) && /Story 5/.test(r.pause);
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
    // 홈(캠페인 · 온라인)이 짧은 가로 화면(844×390 · 667×375)에 다 들어감 · 손가락 44px 이상 (자세한 배치는 verify_home.js)
    for (const [w, h] of [[844, 390], [667, 375]]) {
      await p.setViewportSize({ width: w, height: h });
      const q = await p.evaluate(`(()=>{G.story.title();const L=[...document.querySelectorAll('#ov .hm button')].filter(e=>e.style.display!=='none').map(e=>e.getBoundingClientRect()),ov=document.getElementById('ov');return {n:L.length,bottom:Math.max(...L.map(r=>r.bottom))|0,top:Math.min(...L.map(r=>r.top))|0,hMin:Math.min(...L.map(r=>r.height))|0,h:innerHeight,scroll:ov.scrollHeight>ov.clientHeight+1};})()`);
      say(q.n === 2 && q.bottom <= q.h && q.top >= 0 && q.hMin >= 44, `touch home ${w}×${h}: 캠페인 · 온라인 within the screen, ≥44 px ` + JSON.stringify(q));
    }
    await p.close();
  }
  // j) 결말 둘 (G2 · 1.12) — R1 배드엔딩 (빗나감): 장전을 마친 리옥선이 쏨 → 부여잡기 3초 (실제 G.tick · 슬로 모션 · Space 눌러도) → 쓰러짐 → 크레딧 → 조선민주주의인민공화국 승리 (3인칭 결말 없음)
  //    R2 해피엔딩 (몸통 명중): 리옥선 사망 · 부여잡기 없음 → 3인칭 결말 (김민철이 K7 을 든 채 서서 · 리옥선까지) → 크레딧 → 대한민국 승리
  if (want('finale')) {
    const [p, logs] = await open('&lang=ko');
    // 시야(절두체) 판정: G.cam 으로 직접 (STEP 은 viewProj 를 갱신하지 않음) · 화면 가장자리 6% 안쪽
    const INF = `const inF=q=>{const c=G.cam,f=[c.target[0]-c.pos[0],c.target[1]-c.pos[1],c.target[2]-c.pos[2]],l=Math.hypot(...f),F=f.map(v=>v/l),R0=[F[1]*c.up[2]-F[2]*c.up[1],F[2]*c.up[0]-F[0]*c.up[2],F[0]*c.up[1]-F[1]*c.up[0]],rl=Math.hypot(...R0),Rt=R0.map(v=>v/rl),U=[Rt[1]*F[2]-Rt[2]*F[1],Rt[2]*F[0]-Rt[0]*F[2],Rt[0]*F[1]-Rt[1]*F[0]],v=[q[0]-c.pos[0],q[1]-c.pos[1],q[2]-c.pos[2]],z=v[0]*F[0]+v[1]*F[1]+v[2]*F[2];if(z<=.05)return null;
      const ty=Math.tan((c.fov||1)/2),tx=ty*innerWidth/innerHeight,x=(v[0]*Rt[0]+v[1]*Rt[1]+v[2]*Rt[2])/z/tx,y=(v[0]*U[0]+v[1]*U[1]+v[2]*U[2])/z/ty;return Math.abs(x)<.94&&Math.abs(y)<.94?[+x.toFixed(2),+y.toFixed(2)]:false;};
      const los=q=>{const o=G.cam.pos,d=[q[0]-o[0],q[1]-o[1],q[2]-o[2]],l=Math.hypot(...d),t=G.palace.ray(o,d.map(v=>v/l),l);return !(t<l-.35);};`;
    // 3인칭 결말 표본 (.5초마다): 몸 관절 6개(골반 · 머리 · 두 발 · 두 손)가 화면 94% 안인지 · 화면 위 크기(span, 세로 반 높이 단위) · 가림 · 1인칭 · 대사 · 건너뛰기 안내
    const E3S = `const e3=[],J6=[0,17,13,16,7,10],NM=['me3','ok','col','ko','lee','ha','hb','shin'],jt=(P,j)=>[P._j[j*3],P._j[j*3+1],P._j[j*3+2]],all=P=>J6.every(j=>inF(jt(P,j)));
      for(let i=0;i<400&&S.beat!=='credits'&&document.getElementById('end').style.display!=='grid';i++){${STEP}
        if(S.cm==='end3'&&S.bk<.5&&i%10===0){const sp={};for(const k of NM){const P=W[k];if(!P||!P._j)continue;const q=J6.map(j=>inF(jt(P,j))).filter(Boolean);let m=0;for(const a of q)for(const b of q)m=Math.max(m,Math.hypot((a[0]-b[0])*innerWidth/innerHeight,a[1]-b[1]));sp[k]=+m.toFixed(2);}
          const me=W.me3,ok=W.ok;
          e3.push({u:+(S.t-S.e3.t).toFixed(1),me:all(me),ok:all(ok),sp,
            los:[los([me._j[0],me._j[1]+.15,me._j[2]]),los([ok._j[0],ok._j[1]+.15,ok._j[2]])],fp:F.on,tk:G.timeK,slow:+document.getElementById('s5m').style.opacity,dl:document.getElementById('dl').style.opacity,paren:/[()]/.test(document.getElementById('dl').textContent),sk:getComputedStyle(document.getElementById('sk')).display});}}`;
    // R2: 처음엔 김민철 가까이 (화면 높이의 반 이상) → 움직이는 내내 김민철 전신 · 6초부터 리옥선 전신도 → 끝에서 둘 다 화면 안 · 가림 없음 · 1인칭 꺼짐 · 슬로 모션 끝 · 대사 · 건너뛰기 안내 없음
    //     김민철은 살아서 서 있음 (K7 을 손에 · 쓰러지지 않음 · 서 있던 자리) · 리옥선 사망 · 부여잡기 없음
    const e3say = (r, tag) => {
      const E = r.e3, f = E[0] || {}, l = E[E.length - 1] || {};
      const bad = E.filter(x => !(x.me && x.los[0] && (x.u < 6 || x.ok && x.los[1]) && x.fp === 0 && x.tk === 1 && x.slow === 0 && x.dl !== '1' && !x.paren && x.sk === 'none'));
      const ok = E.length >= 10 && !bad.length && f.u < 1.5 && f.sp.me3 >= .5 && l.u >= 7 && l.ok && l.sp.me3 >= .3 && l.sp.ok >= .4; // 선 김민철은 위에서 내려다보면 짧게 보임 → '가장 큼'(누운 시신일 때의 옛 결말) 대신 크기 하한
      say(ok && r.kshot && /^(body|head)$/.test(r.kshot.part) && r.endK === 'good' && !r.clutch && r.me3 && r.me3.kind === 'rok' && !r.me3.dead && r.me3.pose !== 'dead' && r.me3.gun === 'k7' && r.me3.vis && r.me3.d < .5 && r.okDead && r.endT >= 7.5 && r.cred && r.end !== 'grid' && r.timeK === 1 && !r.errs.length,
        `R2 happy ending ${tag} (${r.kshot && r.kshot.part} hit, no clutch): 3rd person starts close on 김민철 standing with the K7 (span ${JSON.stringify(f.sp)}), his whole body in frame at all ${E.length} samples, 리옥선's whole body from 6 s on, ends with the two of them in frame ${JSON.stringify(l.sp)} · unoccluded · no dialogue · no skip hint → ending credits after ${r.endT} s (end card later) (${r.me3 && r.me3.d} m from where he stood)` + (bad.length ? ' BAD ' + JSON.stringify(bad.slice(0, 2)) : '') + (r.errs.length ? ' ' + JSON.stringify(r.errs) : '') + (ok ? '' : ' ' + JSON.stringify({ kshot: r.kshot, endK: r.endK, clutch: r.clutch, me3: r.me3, okDead: r.okDead, n: E.length, f, l })));
    };
    // 해피엔딩까지: K7 단계 → 리옥선의 몸통을 겨눔 (STEP 세 번) → 쏨 → 3인칭 결말이 밝아질 때까지 → 표본
    const R2 = `${STEP}${INF}${AIM}G.story.begin(5);const S5=G.story5,S=S5.S,W=S5.W,F=G.people.fp;for(const k of ['kshot','clutch','end3','endK'])delete S5.D[k];S5.bot=false;S5.go('final');
      for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}for(let j=0;j<3;j++){aim(S5,'body');${STEP}}S5.fire();
      for(let i=0;i<4000&&!(S.cm==='end3'&&S.bk<.3);i++){${STEP}}
      ${E3S}const P=W.me3;return {e3,endT:+(S.t-S.e3.t).toFixed(1),end:document.getElementById('end').style.display,cred:S.beat==='credits'&&G.credits.on,me3:P&&{kind:P.kind,dead:P.dead,pose:P.pose,gun:P.gun,vis:P.vis,d:+Math.hypot(P.p[0]-S5.me.p[0],P.p[2]-S5.me.p[2]).toFixed(2)},
        kshot:S5.D.kshot,endK:S5.D.endK,clutch:S5.D.clutch||null,okDead:W.ok.dead,timeK:G.timeK,errs:G.errors.slice()};`;
    // R1: 빗나가게 쏨 (리옥선에게서 .5 rad 옆) → 실제 G.tick (.1 초): 대사 시계 S.t 는 실제 시간, 세계는 G.timeK 배 — 부여잡는 동안 Space 를 누르고 있어도 3초
    let r = await p.evaluate(`(async()=>{${STEP}${AIM}G.story.begin(5);const S5=G.story5,S=S5.S,W=S5.W,F=G.people.fp;for(const k of ['kshot','clutch','end3','endK'])delete S5.D[k];S5.bot=false;S5.go('final');
      for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}for(let j=0;j<3;j++){aim(S5,'body');S5.me.yaw+=.5;${STEP}}
      const heart=[],play=G.sfx.play;G.sfx.play=(n,o)=>{n==='heart'&&heart.push(+S.t.toFixed(2));return play(n,o);};
      S5.fire();const o={raw:0,tkC:[],fp2:null,hitRaw:null,clRaw:null,dieRaw:null};
      for(let i=0;i<200&&S.die==null;i++){
        if(S.cl!=null)G.keys.Space=true;
        await G.test.run(1,.1);o.raw=+(o.raw+.1).toFixed(2);
        if(S.hitMe&&o.hitRaw==null)o.hitRaw=o.raw;
        if(S.cl!=null&&o.clRaw==null){o.clRaw=o.raw;o.clT=+S.cl.toFixed(2);o.okDead=!!W.ok.dead;o.okPose=W.ok.pose;}
        if(S.cl!=null&&S.die==null){o.tkC.push(G.timeK);
          if(o.fp2==null&&S.t-S.cl>=2){const c=G.cam,d=[c.target[0]-c.pos[0],c.target[1]-c.pos[1],c.target[2]-c.pos[2]];
            o.fp2={u:+(S.t-S.cl).toFixed(2),on:F.on,cl:+F.cl.toFixed(2),body:F.body,gun:F.gun,lower:F.lower,pitch:+Math.atan2(d[1],Math.hypot(d[0],d[2])).toFixed(2),vig:+getComputedStyle(document.getElementById('s5e')).opacity,
              sk:getComputedStyle(document.getElementById('sk')).display,k7floor:!!W.k7p&&G.people.props.includes(W.k7p),mouse:0};
            const y0=S5.me.yaw;dispatchEvent(new MouseEvent('mousemove',{movementX:300,buttons:1}));o.fp2.mouse=+(S5.me.yaw-y0).toFixed(3);}}
      }
      G.keys.Space=false;o.dieRaw=o.raw;o.dieT=+S.t.toFixed(2);o.heart=heart;o.D=S5.D.clutch;o.kshot=S5.D.kshot;o.endK=S5.D.endK;o.fpAfter=null;
      // 쓰러짐 (빠른 STEP) · 1인칭 손 · 몸통은 고개가 들리며 화면 아래로 빠진 뒤 꺼짐 (한 프레임에 사라지지 않게) → 검은 화면 위 크레딧 → 끝 카드
      let cred=0;for(let i=0;i<4000&&document.getElementById('end').style.display!=='grid';i++){${STEP}if(i===6)o.fpMid=F.on;if(i===26)o.fpAfter=F.on;if(S.cm==='end3')o.cm3=1;if(G.credits.on)cred++;}
      Object.assign(o,{cred,e3:S.e3,me3:!!W.me3,okDeadEnd:!!W.ok.dead,end:document.getElementById('end').style.display,endTxt:document.getElementById('end').innerText,timeK:G.timeK,errs:G.errors.slice()});
      G.sfx.play=play;return o;})()`);
    const dur = +(r.dieRaw - r.clRaw).toFixed(2), tkMax = Math.max(...r.tkC);
    say(r.kshot && r.kshot.part === 'miss' && r.endK === 'bad' && r.hitRaw >= 3.3 && r.clRaw >= r.hitRaw && !r.okDead && dur >= 2.9 && dur <= 3.15 && tkMax < .3 && r.D && Math.abs(r.D.dur - 3) < .12 && r.heart.length >= 3,
      `R1 bad ending (K7 missed): 리옥선 alive, finishes the reload and shoots (hit ${r.hitRaw}s after the shot — RL 3.5 s reload + .42 s), clutch at raw ${r.clRaw}s (리옥선 ${r.okPose}), lasts ${dur}s wall-clock with Space held (G.timeK ≤ ${tkMax} throughout), heartbeats ${JSON.stringify(r.heart)} · D ${JSON.stringify(r.D)}`);
    const f2 = r.fp2 || {};
    say(f2.on === 1 && f2.cl > .95 && f2.body === 1 && f2.gun === 0 && f2.lower === 1 && f2.pitch < -.8 && f2.vig > .5 && f2.sk === 'none' && f2.k7floor && f2.mouse === 0 && r.fpMid === 1 && r.fpAfter === 0,
      'R1 first person at +2 s: K7 dropped (on the floor), left hand on the chest, body shown, looking down, vision darkened, no skip hint, mouse look locked; collapse: still on at +0.3 s (slides out of view), off by +1.3 s: ' + JSON.stringify(f2) + ' fpMid ' + r.fpMid + ' fpAfter ' + r.fpAfter);
    say(r.e3 == null && !r.me3 && !r.cm3 && !r.okDeadEnd && r.cred > 20 && r.end === 'grid' && /조선민주주의인민공화국 승리/.test(r.endTxt) && r.timeK === 1 && !r.errs.length,
      `R1 after the collapse: no 3rd-person ending (S.e3 ${JSON.stringify(r.e3)}), 리옥선 still alive, ending credits (${r.cred} steps) → DPRK end card ${JSON.stringify(r.endTxt)}` + (r.errs.length ? ' ' + JSON.stringify(r.errs) : ''));
    r = await p.evaluate(`(()=>{${R2}})()`);
    e3say(r, '960×540');
    // R2 4:3 (iPad 1024×768 · 터치): 같은 결말 — 화면 비율에 맞춰 시야가 넓어져 두 사람이 잘리지 않음
    {const [p2, logs2] = await open('&lang=ko&touch', MODS5, { width: 1024, height: 768 });
      const r2 = await p2.evaluate(`(()=>{${R2}})()`);
      e3say(r2, '1024×768 touch');say(!logs2.length, 'finale 4:3: no console errors ' + JSON.stringify(logs2.slice(0, 3)));await p2.close();}
    // 건너뛰기 (Space 를 계속 누름): 해피엔딩 — 3인칭 장면은 빨리 · 부여잡기 없음 · 대한민국 승리 / 배드엔딩 — 부여잡기는 그대로 3초 · 조선민주주의인민공화국 승리 · 끝 카드까지 깨지지 않음
    r = await p.evaluate(`(()=>{${AIM}const S5=G.story5,S=S5.S,o={};
      for(const g of ['good','bad']){for(const k of ['kshot','clutch','end3','endK'])delete S5.D[k];S5.bot=false;S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}
        for(let j=0;j<3;j++){aim(S5,'body');g==='bad'&&(S5.me.yaw+=.5);${STEP}}S5.fire();let n3=0,i=0;
        for(;i<4000&&document.getElementById('end').style.display!=='grid';i++){G.keys.Space=true;${STEP}if(S.cm==='end3')n3++;}G.keys.Space=false;
        o[g]={steps:i,n3,endK:S5.D.endK,dur:S5.D.clutch?S5.D.clutch.dur:null,end:document.getElementById('end').style.display,endTxt:document.getElementById('end').innerText.split('\\n')[0],beat:S.beat,me3:!!S5.W.me3,timeK:G.timeK};
        if(g==='good')document.getElementById('end').style.display='none';}
      o.errs=G.errors.slice();return o;})()`);
    {const g = r.good || {}, b = r.bad || {};
      say(g.endK === 'good' && g.end === 'grid' && g.beat === 'end' && g.me3 && g.n3 > 20 && g.n3 < 80 && g.dur == null && /대한민국 승리/.test(g.endTxt) && g.timeK === 1
        && b.endK === 'bad' && b.end === 'grid' && b.beat === 'end' && b.n3 === 0 && Math.abs(b.dur - 3) < .12 && /조선민주주의인민공화국 승리/.test(b.endTxt) && b.timeK === 1 && !r.errs.length,
        'skip key held through the finale: happy ending fast-forwarded (' + g.n3 + ' 3rd-person steps, no clutch) → ROK card · bad ending clutch still 3 s → DPRK card: ' + JSON.stringify(r));}
    // 끝 카드는 처음 화면 하나뿐 (캠페인) · 스토리 5 를 다시 시작(start — 시험 훅)하면 결말 상태가 남지 않음 (1인칭 몸통 · 시신 · 바닥 K7)
    r = await p.evaluate(`(()=>{const nb=document.querySelectorAll('#end button').length;document.getElementById('end').style.display='none';G.story5.start();const S5=G.story5,S=S5.S,F=G.people.fp;for(let j=0;j<5;j++){${STEP}}
      if(nb!==1)G.errors.push('end card buttons '+nb);
      return {beat:S.beat,cl:S.cl,e3:S.e3,me3:S5.W.me3,k7:G.people.props.some(q=>q.id==='k7'),Fcl:F.cl,Fbody:F.body,vig:+getComputedStyle(document.getElementById('s5e')).opacity,errs:G.errors.slice()};})()`);
    say(r.beat === 'intro' && r.cl == null && r.e3 == null && r.me3 == null && !r.k7 && !r.Fcl && !r.Fbody && r.vig === 0 && !r.errs.length, 'end card has only 처음 화면 · restarting Story 5 clears the finale state: ' + JSON.stringify(r));
    // S5-FID-2: 3번째 전투를 K7 (또는 RPG-7) 로 끝내도 결말은 빈 소총 → 대령의 K7
    r = await p.evaluate(`(()=>{const S5=G.story5,S=S5.S,A=G.arms,o={};S5.bot=false;
      for(const g of ['k7','rpg7','akm']){S5.go('b3');for(let j=0;j<10;j++){${STEP}}if(!A.inv.slot.includes(g))A.dbg.give(g);A.inv.cur=A.inv.slot.indexOf(g);for(let j=0;j<3;j++){${STEP}}const held=A.cur;
        S.b3.kills=2;for(const e of S5.E2)e.P.dead=true;for(let j=0;j<40&&S.beat!=='final';j++){${STEP}}for(let j=0;j<10;j++){${STEP}}const g0=G.people.fp.gun;
        for(let j=0;j<4000&&S.cl==null&&!S.e3;j++){if(S.g==='kshot'&&!S.kf)S5.fire();${STEP}}o[g]={held,final:g0,colGives:S5.W.col.gun};}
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
  // l2) 시점 한 바퀴 (look360): 헬기 좌석 · 문 쪽에 서서(ride) · 낙하산(chute) · 문 사수(gun) · 스토리 1 좌석 — 좌우 한계 없음 (예전 ±1.6 · ±1.9 · ±1 · ±1.15 · ±2.2) · 위아래 한계는 그대로
  //   · 자동 구도(고정 대상 · 말하는 사람)는 짧은 쪽으로 (π 를 지나서) · 문 사수: 선회 한계 ±1.15 를 넘으면 손을 뗌 — 총(소품)은 한계에 남고 1인칭 총 · 조준점 없음 · 사격 · 조준 막힘
  //   (동체 쪽으로는 한 발도 안 나감) → 한계 안으로 돌아오면 다시 잡음 · 한 번에 크게 돌려도 총은 시점이 넘어간 쪽 한계에 · 봇은 한계 안 · 착지: 낙하산에서 보던 쪽 그대로 (홱 돌지 않음)
  //   · PC판 일시정지 → '계속하기' 클릭 · Enter = 포인터 다시 고정 (시점 조작 바로) · Esc 로 닫으면 고정 없음 → 캔버스 클릭 = 고정
  if (want('look360')) {
    let [p, logs] = await open('&lang=ko');
    let r = await p.evaluate(`(()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S,A=G.arms,o={},PI=Math.PI,ab=Math.abs,wr=a=>Math.atan2(Math.sin(a),Math.cos(a));S5.bot=false;
      Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>G.canvas}); // 포인터 고정 상태의 마우스
      const mv=(x,y)=>dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y||0}));
      const camY=()=>{const c=G.cam;return Math.atan2(c.target[0]-c.pos[0],c.target[2]-c.pos[2]);};
      const rot=v=>{const M=S.HM;return[M[0]*v[0]+M[4]*v[1]+M[8]*v[2],M[1]*v[0]+M[5]*v[1]+M[9]*v[2],M[2]*v[0]+M[6]*v[1]+M[10]*v[2]];};// 헬기 → 월드 (회전)
      const lyaw=v=>{const M=S.HM,l=[M[0]*v[0]+M[1]*v[1]+M[2]*v[2],M[8]*v[0]+M[9]*v[1]+M[10]*v[2]];return wr(Math.atan2(l[0],l[1])-PI/2);};// 월드 방향 → 헬기 좌우 (0 = 문 밖)
      const hold=()=>{S.nx=S.t+99;S.fix=null;S.fixF=0;S.plate=100;S.heat=0;S.oh=0;}; // 대본 · 고정 대상 멈춤 (시점만 시험)
      const sweep=(n,dx,each)=>{let acc=0,pv=camY(),mx=0,out=0;for(let i=0;i<n;i++){hold();mv(dx);${STEP}const y=camY();acc+=wr(y-pv);pv=y;mx=Math.max(mx,ab(S.ry));if(ab(S.ry)>PI+1e-9)out++;each&&each();}return {turn:+ab(acc).toFixed(2),maxRy:+mx.toFixed(3),out,cm:S.cm};};
      const pitch=()=>{hold();mv(0,-9000);${STEP}const hi=S.rp;hold();mv(0,9000);${STEP}const lo=S.rp;hold();mv(0,2000);${STEP}return [+lo.toFixed(3),+hi.toFixed(3)];};
      const auto=()=>{S.ry=-3;S.rp=0;let mn=9;// 뒤(−3)를 보다 손을 놓음 → 반대쪽 뒤(+3)의 대상 (헬기와 함께 움직임): π 를 지나 짧게 (앞을 지나 6 rad 돌지 않음)
        for(let i=0;i<50;i++){const e=G.cam.pos,w=rot([Math.sin(PI/2+3),0,Math.cos(PI/2+3)]);S.nx=S.t+99;S.fix=[e[0]+w[0]*6,e[1]+w[1]*6,e[2]+w[2]*6];S.fixF=S.t+1;S.mv=-1;${STEP}mn=Math.min(mn,ab(S.ry));}return {minAbs:+mn.toFixed(2),end:+S.ry.toFixed(2)};};
      for(const [k,b] of [['seat','tower'],['door','jump']]){S5.go(b);for(let i=0;i<5;i++){hold();${STEP}}const q=sweep(80,-60);q.pitch=pitch();q.rc=S.rc.slice();q.auto=auto();o[k]=q;}
      // 낙하산: 한 바퀴 · 위아래 · 손을 놓으면 짧은 쪽으로 진행 방향 · 뒤를 보며 착지 → 시점이 그대로
      S5.go('jump');let i=0;for(;i<2000&&S.cm!=='chute';i++){${STEP}}for(let j=0;j<20;j++){S.mv=9;${STEP}}
      o.chute=sweep(80,-60);o.chute.pitch=pitch();
      S.ry=2.9;let mono=1,pa=ab(S.ry);for(let j=0;j<20;j++){S.mv=-1;${STEP}if(S.ry<0||ab(S.ry)>pa+1e-9)mono=0;pa=ab(S.ry);}o.chute.back={mono,end:+S.ry.toFixed(2)};
      let land=null;for(i=0;i<3000&&S.cm==='chute';i++){S.mv=9;S.ry=3;const y0=camY();${STEP}if(S.cm!=='chute')land={cm:S.cm,turn:+ab(wr(camY()-y0)).toFixed(3)};}o.land=land;
      // 문 사수 M134
      S5.go('b1');for(let j=0;j<40&&S.mode!=='gun';j++){S.plate=100;${STEP}}for(let j=0;j<20;j++){hold();${STEP}}// 1번째 전투 시작 연출까지 → 대본 멈춤
      const ad=A.dbg.ad(),gy=()=>lyaw(ad.fwd()),xh=()=>getComputedStyle(document.getElementById('s5x')).display,g={maxGun:0,hoF:0,hoBad:[],onBad:0,prop:[9,0]};
      const chk=()=>{g.maxGun=Math.max(g.maxGun,ab(gy()));const al=ad.allow();
        if(S.ho){g.hoF++;const M=S5.W.gun.M,py=ab(lyaw([M[8],M[9],M[10]]));g.prop=[Math.min(g.prop[0],py),Math.max(g.prop[1],py)];if(G.people.fp.on||!S5.W.gun.vis||al.fire||al.ads||xh()!=='none')g.hoBad.push(+S.ry.toFixed(2));}
        else if(ab(S.ry)>1.15+1e-9||!G.people.fp.on||S5.W.gun.vis||!al.fire||xh()==='none')g.onBad++;};
      S.ry=1;S.pu=0;hold();${STEP}g.det=[];for(let j=0;j<12;j++){hold();mv(-20);${STEP}g.det.push(S.ho?'off':+S.ry.toFixed(3)+(ad.allow().fire?'':'x'));} // 한계에서 걸림: .044 rad 씩 밀기
      g.sweep=sweep(80,-60,chk);g.prop=g.prop.map(x=>+x.toFixed(3));g.maxGun=+g.maxGun.toFixed(3);
      dispatchEvent(new MouseEvent('mousedown',{button:0}));let s0=A.D.shots,sOn=0,sOff=0,maxShot=0; // 방아쇠를 당긴 채 한 바퀴 반
      for(let j=0;j<160;j++){hold();mv(-30);${STEP}const ds=A.D.shots-s0;s0=A.D.shots;if(S.ho)sOff+=ds;else sOn+=ds;if(ds)maxShot=Math.max(maxShot,ab(gy()));}
      dispatchEvent(new MouseEvent('mouseup',{button:0}));for(let j=0;j<10;j++){hold();${STEP}}
      Object.assign(g,{sOn,sOff,maxShot:+maxShot.toFixed(3)});
      S.ry=.3;hold();${STEP}g.back={ho:S.ho,fp:G.people.fp.on,prop:!!S5.W.gun.vis,fire:ad.allow().fire,xh:xh(),gun:+gy().toFixed(3)};
      S5.bot=true;let bHo=0,b0=A.D.shots;for(let j=0;j<300;j++){S.plate=100;${STEP}if(S.ho)bHo++;}S5.bot=false;g.bot={ho:bHo,shots:A.D.shots-b0,ry:+S.ry.toFixed(2)};
      // 한 번에 크게 돌림 (±1 → ±3.6: π 를 지나 반대 부호로 감싸임) → 총은 시점이 넘어간 쪽 한계에 남음 (반대쪽 한계로 건너뛰지 않음)
      const flick=s=>{S.ry=0;hold();${STEP}S.ry=s;S.pu=0;hold();${STEP}mv(-s*2.6/(.0022*(A.bound?A.view.sens:1)));hold();${STEP}const M=S5.W.gun.M;return [S.ho,+S.ry.toFixed(2),+lyaw([M[8],M[9],M[10]]).toFixed(3),+gy().toFixed(3)];};
      g.flick=[flick(1),flick(-1)];S.ry=0;hold();${STEP}
      o.gun=g;
      // 스토리 1 좌석 (여객기): 한 바퀴 · 고정 대상은 짧은 쪽으로
      G.story.title();G.story.go('talk');const S1=G.story.S,h1=()=>{S1.nx=S1.t+99;S1.fix=null;S1.spk=null;};for(let j=0;j<5;j++){h1();${STEP}}
      let acc=0,pv=camY();for(let j=0;j<80;j++){h1();mv(-60);${STEP}const y=camY();acc+=wr(y-pv);pv=y;}
      S1.yaw=-3;let m1=9;for(let j=0;j<50;j++){S1.nx=S1.t+99;S1.spk=null;S1.fix=[-.5+6*Math.sin(3),1.2,2.04+6*Math.cos(3)];S1.mv=-1;${STEP}m1=Math.min(m1,ab(S1.yaw));}
      o.s1={cm:S1.cm,turn:+ab(acc).toFixed(2),auto:{minAbs:+m1.toFixed(2),end:+S1.yaw.toFixed(2)}};G.story.title();
      o.errs=G.errors.slice();return o;})()`);
    const full = q => q.turn > 2 * Math.PI + .5 && q.maxRy > 3 && !q.out;
    const near = (a, b) => Math.abs(a - b) < .012, shortWay = (q, end) => q.minAbs > 2.6 && Math.abs(Math.atan2(Math.sin(q.end - end), Math.cos(q.end - end))) < .35;
    for (const [k, rc, was] of [['seat', [-.7, .5], 1.6], ['door', [-1.1, .4], 1.9]]) {
      const q = r[k];
      say(q.cm === 'ride' && full(q) && near(q.pitch[0], rc[0]) && near(q.pitch[1], rc[1]) && shortWay(q.auto, 3),
        `look360 helicopter ${k} (ride): the mouse turns the view all the way round (${q.turn} rad of camera turn, |S.ry| up to ${q.maxRy} — was clamped to ±${was}) · pitch still ${JSON.stringify(q.pitch)} · auto-framing from behind (-3) to a target behind (+3) goes the short way through π (min |S.ry| ${q.auto.minAbs}, ends ${q.auto.end}): ` + JSON.stringify(q));
    }
    const c = r.chute, L = r.land;
    say(c.cm === 'chute' && full(c) && near(c.pitch[0], -1.3) && near(c.pitch[1], 1.1) && c.back.mono && Math.abs(c.back.end) < 1.5 && L && L.cm === 'fp' && L.turn < .2,
      `look360 parachute: full turn (${c.turn} rad, |S.ry| up to ${c.maxRy} — was ±1) · pitch ${JSON.stringify(c.pitch)} · mouse idle → back to the heading the short way (${JSON.stringify(c.back)}) · landing while looking back keeps the view (camera turn on the landing frame ${L && L.turn} rad — was a ${'π'} snap): ` + JSON.stringify({ c, L }));
    const g = r.gun;
    const det = g.det, held = det.slice(3, 9);
    say(full(g.sweep) && g.maxGun <= 1.15 + 1e-6 && g.hoF > 20 && !g.hoBad.length && !g.onBad && near(g.prop[0], 1.15) && near(g.prop[1], 1.15) && held.every(x => x === '1.15') && det[11] === 'off',
      `look360 door gun: the view turns all the way round (${g.sweep.turn} rad, |S.ry| up to ${g.sweep.maxRy}) but the M134 stays inside its traverse (max |gun yaw| ${g.maxGun} ≤ 1.15) — at the stop the view catches with the gun (still firing) until pushed .3 rad further ${JSON.stringify(det)}, then the gunner lets go (${g.hoF} frames: mounted prop left at the stop ${JSON.stringify(g.prop)}, no first-person gun, no crosshair, fire/ADS blocked; bad frames ${JSON.stringify(g.hoBad.slice(0, 5))} / ${g.onBad})`);
    say(g.sOn > 20 && g.sOff === 0 && g.maxShot <= 1.15 + 1e-6 && g.back.ho === 0 && g.back.fp === 1 && !g.back.prop && g.back.fire === 1 && g.back.xh === 'block' && Math.abs(g.back.gun - .3) < .01 && g.bot.ho === 0 && g.bot.shots > 50,
      `look360 door gun, trigger held through 1.5 turns: ${g.sOn} rounds with the hands on, ${g.sOff} while let go (gun yaw at any shot ≤ ${g.maxShot}) — never into the airframe · back inside the traverse the gunner grabs it again ${JSON.stringify(g.back)} · b1 bot stays inside (let-go frames ${g.bot.ho}, ${g.bot.shots} rounds)`);
    const fl = g.flick;
    say(fl[0][0] === 1 && fl[0][1] < -2 && near(fl[0][2], 1.15) && near(fl[0][3], 1.15) && fl[1][0] === 1 && fl[1][1] > 2 && near(fl[1][2], -1.15) && near(fl[1][3], -1.15),
      `look360 door gun, one huge mouse move past the stop and on through the back (view wraps to the other sign): the gun stays at the stop on the side the view left by ([let go, view, prop yaw, gun yaw] ${JSON.stringify(fl)})`);
    say(r.s1.cm === 'seat' && r.s1.turn > 2 * Math.PI + .5 && shortWay(r.s1.auto, 3), `look360 Story 1 airliner seat: full turn (${r.s1.turn} rad — was ±2.2) · auto-look to a target behind goes the short way ${JSON.stringify(r.s1.auto)}`);
    say(!r.errs.length && !logs.length, 'look360: no errors ' + JSON.stringify(r.errs) + JSON.stringify(logs.slice(0, 3)));
    await p.close();
    // PC판 일시정지 → 계속하기: 포인터 다시 고정 (실제 클릭 · 키)
    [p, logs] = await open('&lang=ko&desktop');
    await p.evaluate(`(()=>{${STEP}G.story.begin(5);G.story5.bot=false;G.story5.go('b2');for(let i=0;i<20;i++){${STEP}}})()`);
    const st = () => p.evaluate(() => ({ lock: document.pointerLockElement === G.canvas, menu: G.desktop.menu, paused: !!G.paused }));
    const pl = {}, W2 = 300;
    await p.mouse.click(480, 270); await p.waitForTimeout(W2); pl.click = await st();
    await p.evaluate(() => G.desktop.pause()); await p.waitForTimeout(W2); pl.pause = await st();
    const rb = await p.evaluate(() => { const q = document.querySelector('#dk [data-a=resume]').getBoundingClientRect(); return [q.left + 10, q.top + q.height / 2]; });
    await p.mouse.click(rb[0], rb[1]); await p.waitForTimeout(W2); pl.resumeClick = await st();
    await p.evaluate(() => G.desktop.pause()); await p.waitForTimeout(W2); await p.keyboard.press('Enter'); await p.waitForTimeout(W2); pl.resumeEnter = await st();
    await p.evaluate(() => G.desktop.pause()); await p.waitForTimeout(600); await p.keyboard.press('Escape'); await p.waitForTimeout(W2); pl.resumeEsc = await st();
    await p.mouse.click(480, 270); await p.waitForTimeout(W2); pl.clickAgain = await st();
    const errs = await p.evaluate(() => G.errors.slice());
    say(pl.click.lock && !pl.pause.lock && pl.pause.menu === 'pause' && pl.resumeClick.lock && !pl.resumeClick.paused && pl.resumeEnter.lock && !pl.resumeEnter.menu && !pl.resumeEsc.lock && !pl.resumeEsc.menu && !pl.resumeEsc.paused && pl.clickAgain.lock && !errs.length && !logs.length,
      `look360 pointer lock (PC pause menu): canvas click locks · 계속하기 by click or Enter re-locks at once (mouse look without another click) · closing with Esc leaves it unlocked, the next canvas click locks: ${JSON.stringify(pl)} ${JSON.stringify(errs)} ${JSON.stringify(logs.slice(0, 3))}`);
    await p.close();
  }
  // m) 엔딩 크레딧 (mod_credits): 3인칭 결말 뒤 → 크레딧 → 끝 카드 · 내용 · 스크롤 · 4배 · 건너뛰기 · 끝 카드 버튼 · 영어 · 터치 · 처음 화면 '크레딧' · 음악 · 정리
  if (want('credits')) {
    const KO = /[가-힣ㄱ-ㆎ]/;
    const VIS = `const vis=id=>{const e=document.getElementById(id);if(!e)return false;const c=getComputedStyle(e);return c.display!=='none'&&c.visibility!=='hidden'&&+c.opacity>.02;};`;
    let [p, logs] = await open('&lang=ko&desktop');
    // 1) 실제 흐름 (해피엔딩 — 리옥선의 몸통을 겨눠 K7): K7 → 리옥선 사망 → 암전 → 3인칭 결말(8.4초) → 크레딧 (검은 화면에서) · HUD · 대사 · 건너뛰기 안내 · 일시정지 · 포인터 고정 없음
    let r = await p.evaluate(`(()=>{${STEP}${VIS}${AIM}G.story.begin(5);const S5=G.story5,S=S5.S,C=G.credits;S5.bot=false;S5.go('final');let lk=0;const rq=G.canvas.requestPointerLock;G.canvas.requestPointerLock=()=>{lk++;};
      for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}for(let j=0;j<3;j++){aim(S5,'body');${STEP}}S5.fire();let t3=null,tc=null,i=0;
      for(;i<4000&&!(S.beat==='credits'&&C.on);i++){${STEP}if(S.cm==='end3'&&t3==null)t3=S.t;}tc=S.t;
      const o={gap:+(tc-t3).toFixed(2),cm:S.cm,beat:S.beat,on:C.on,from:C.S.from,music:G.sfx.mode(),bk:+document.getElementById('bk').style.opacity,fd:+getComputedStyle(C.el.querySelector('.fd')).opacity};
      for(let j=0;j<60;j++){${STEP}}G.canvas.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      Object.assign(o,{lock:lk,hud:vis('s5h'),dl:vis('dl'),ttl:vis('ttl'),sk:vis('sk'),hint:vis('s5k'),wh:vis('wh'),p:vis('s5p'),menu:G.desktop.menu,timeK:G.timeK,crCls:document.documentElement.classList.contains('cred'),
        z:+getComputedStyle(C.el).zIndex,inFront:document.elementFromPoint(innerWidth/2,innerHeight/2).closest('#cr')!==null,bkAfter:+document.getElementById('bk').style.opacity,errs:G.errors.slice()});
      G.canvas.requestPointerLock=rq;return o;})()`);
    say(r.gap >= 8.3 && r.gap <= 8.6 && r.cm === 'cred' && r.on && r.from === 's5' && r.music === 'credits' && r.fd > .9 && !r.hud && !r.dl && !r.ttl && !r.sk && !r.hint && !r.wh && !r.p && r.lock === 0 && r.menu === '' && r.timeK === 1 && r.crCls && r.inFront && r.bkAfter < .2 && !r.errs.length,
      `credits start ${r.gap} s after the 3rd-person ending shot begins (from black), music 'credits', scene keeps rendering behind (#bk ${r.bkAfter}), no HUD · dialogue · titles · skip hint · hints · pointer lock: ` + JSON.stringify(r));
    // 2) 내용: 섹션 · 이야기 5편 = 처음 화면 글자 · 등장인물 · 쓰러진 이들(대본) · 무기(게임 표시 이름) · 만든 방법 · 영감을 받은 작품(고지 글자 그대로) · 마지막 줄
    r = await p.evaluate(`(async()=>{const C=G.credits,el=C.el,T=q=>[...el.querySelectorAll(q)].map(e=>e.textContent.trim()),im=el.querySelector('.st img.ck');im&&await im.decode().catch(()=>0); // 그림(data URI)은 비동기로 풀림
      return {gv:[...el.querySelectorAll('section.gv h4, section.gv img.pv')].map(e=>e.alt||e.textContent.trim()),h3:T('h3'),h4:T('h4'),vr:T('.v small'),vn:T('.v b'),ch:T('.c'),ov:G.story.CH.map(c=>c[0]),who:T('.r b'),meta:T('.r small'),w:T('.w span'),m:T('.m'),n:T('.n'),lg:[...el.querySelectorAll('.lg b,.lg small')].map(e=>e.textContent).join(' '),
        last:el.querySelector('.col').lastElementChild.querySelector('p').textContent,cr:(el.querySelector('.ty small')||{}).textContent,ck:(()=>{const v=el.querySelector('.st img.ck'),b=v&&v.getBoundingClientRect();return v?{alt:v.alt,nw:v.naturalWidth,nh:v.naturalHeight,same:v.getAttribute('src')===G.logo.clkky.src,png:/^data:image\\/png;base64,/.test(v.getAttribute('src')),w:Math.round(b.width),h:Math.round(b.height),want:Math.round(Math.min(innerWidth*.3,innerHeight*.4,400)),first:el.querySelector('.col section')===v.closest('section'),svg:!!el.querySelector('svg')}:null;})(),arms:Object.keys(G.arms.W).map(k=>G.arms.W[k].n),
        iw:(()=>{const s=el.querySelector('section.iw');return s?{item:(s.querySelector('.m')||{}).textContent,lc:(s.querySelector('.lc')||{}).textContent,last:s.nextElementSibling===el.querySelector('.ty')}:null;})()};})()`);
    const FALL = ['김전부 일병', '김준호 국무위원장', '마을 사람들', '고위간부들', '리충성 최고령도자', '북측군인', '신영호 상병', '이자용 병장', '고혁명', '마스크 대령', '리옥선', '김민철 하사'];
    const iF = r.h3.indexOf('쓰러진 이들'), nCast = r.who.length - FALL.length, fallen = r.who.slice(nCast);
    const CK = { h3: JSON.stringify(r.h3) === JSON.stringify(['개발사', '총괄', '프로그래밍 · 그래픽 · 사운드', '성우', '연출', '제공', '이야기', '등장인물', '쓰러진 이들', '등장 무기', '만든 방법', '영감을 받은 작품']) && iF === 8,
      // 만든 사람들 (제작자가 보내 준 크레딧 그대로 — 이름의 * 그대로): 성우 [역할 → 이름]
      voice: JSON.stringify(r.vr) === JSON.stringify(['김민철 하사', '마스크 대령', '박창원 / 신영호', '김전부', '이자용 / 고혁명', '리충성', '리옥선', '뉴스 앵커', '고위간부들', '북한병사들'])
        && JSON.stringify(r.vn) === JSON.stringify(['권*현', '신*우', '권*민', '김*민', '김*윤', '조*준', '신*우', '김*윤', '김*윤, 신*우, 조*준', '김*민']),
      // 영감을 받은 작품: 만든 방법 다음 · 마지막 카드(.ty) 앞 마지막 섹션 — 작품 이름 줄 + 고지 문구(제작자가 정한 글자 그대로)
      inspired: !!r.iw && r.iw.last && r.iw.item === 'Call of Duty: Modern Warfare 4' && r.iw.lc === '본 게임은 〈콜 오브 듀티: 모던 워페어〉 시리즈에서 영감을 받아 제작된 비상업적 독립 창작물이며, 원작 제작사(Activision)와는 무관합니다. 언급된 모든 상표 및 저작권은 각 원저작권자에게 있습니다.',
      // 개발사 CLKKY STUDIO: 첫 섹션 · 로고 = 보내 준 그림 그대로 (mod_logo 의 PNG 800×612 · 다시 그린 벡터 없음) · 예전과 같은 크기 min(30vw,40vh,400px) · 마지막 카드 저작권 줄
      studio: !!r.ck && r.ck.alt === 'CLKKY STUDIO' && r.ck.nw === 800 && r.ck.nh === 612 && r.ck.same && r.ck.png && Math.abs(r.ck.w - r.ck.want) <= 1 && Math.abs(r.ck.h - r.ck.w * 612 / 800) <= 2 && r.ck.first && !r.ck.svg && r.cr === '© 2026 CLKKY STUDIO',
      logo: r.lg === 'SECOND KOREAN WARS 제 2차 한국전쟁', names: JSON.stringify(r.n) === JSON.stringify(['조*준', 'Claude Code (Anthropic)', '조*준', '조*준']) && JSON.stringify(r.gv) === JSON.stringify(['해킹 방지 프로그램 제공', 'CLKKY ADMIN STUDIO', '아이스크림 가게 로고 제공', '김도윤의 구름 바라']),
      chapters: r.ch.length === 5 && JSON.stringify(r.ch) === JSON.stringify(r.ov), fallen: JSON.stringify(fallen) === JSON.stringify(FALL),
      cast: ['김민철 하사', '마스크 대령', '박창원 중위', '이자용 병장', '신영호 상병', '김전부 일병', '리충성 최고령도자', '동무', '리옥선', '고혁명', '고위간부들', '북측군인', '뉴스 앵커'].every(n => r.who.slice(0, nCast).includes(n)),
      player: r.meta[0] === '플레이어스토리 1 · 4 · 5' && r.meta.filter(m => m.startsWith('플레이어')).length === 3 && !/[()]/.test(r.meta.join('')),
      // 나오는 이야기: 이름 있는 인물은 대본에 그 이야기에서 이름이 나올 때만 (스토리 4 대본에는 이자용 · 신영호가 없음) · 뉴스 · 해설로만 언급되면 덧붙임
      stories: r.meta[r.who.indexOf('이자용 병장')] === '스토리 1 · 5' && r.meta[r.who.indexOf('신영호 상병')] === '스토리 1 · 5' && r.meta[r.who.indexOf('리충성 최고령도자')] === '플레이어스토리 3스토리 1 · 2 · 4 는 뉴스 · 해설로만 언급'
        && r.meta[r.who.indexOf('김준호 국무위원장')] === '스토리 1뉴스 속보로만 전해짐' && r.meta[r.who.indexOf('북측군인')] === '스토리 5',
      arms: ['K2C1 소총', 'K7 기관단총', 'K14 저격소총', 'AKM 소총', 'RPG-7', 'M134 미니건', 'AUG A1 소총', 'M16 소총'].every(n => r.w.includes(n)) && r.w.every(n => r.arms.includes(n) || n === '투척단검 · 단검'),
      made: r.m.some(x => /WebGPU/.test(x)) && r.m.includes('로고 그림 · 목소리 녹음 말고는 그림 · 소리 · 글꼴 파일 없이 HTML 한 파일') && r.m.includes('모델은 Blender 스크립트로, 텍스처 · 음악 · 효과음은 코드로 만들었습니다') && !r.m.includes('그림 · 소리 · 글꼴 파일 없이 HTML 한 파일') && r.m.some(x => x === 'PC (Electron) · Android (AndroidX WebKit) · iOS · 브라우저'), last: r.last === '플레이해 주셔서 감사합니다' };
    say(Object.values(CK).every(Boolean),
      (Object.values(CK).every(Boolean) ? '' : 'BAD ' + Object.keys(CK).filter(k => !CK[k]).join(',') + ' · ') + `credits content: studio ${JSON.stringify(r.ck)} '${r.cr}' · sections ${JSON.stringify(r.h3)} · chapters = G.story.CH ${r.ch.length}/5 · made ${JSON.stringify(r.m)} · cast ${nCast} (groups ${JSON.stringify(r.h4)}) · in memory ${JSON.stringify(fallen)} · weapons ${JSON.stringify(r.w)} · inspired by ${JSON.stringify(r.iw)} · last line '${r.last}'`);
    // 3) 스크롤: 처음엔 글자 기둥이 화면 아래 · 마지막 줄이 화면 가운데에서 멈춤 (HOLD) · 레이아웃은 매 프레임 재지 않음 · 4배 빨리 (Space · Tab · 누르고 있기) · 정상 속도 전체 길이 70~90초
    r = await p.evaluate(`(()=>{const C=G.credits,S=C.S,K=C.K,el=C.el,ty=el.querySelector('.ty'),lg=el.querySelector('.lg'),o={len:K.len};
      const st=n=>{for(let i=0;i<n;i++){${STEP}}};const box=e=>{const q=e.getBoundingClientRect();return [Math.round(q.top),Math.round(q.bottom)];};
      G.story5.go('credits');st(2);o.lg0=box(lg);o.m0=C.D.measures;
      const t0=S.t;G.keys.Space=true;st(20);G.keys.Space=false;o.ffSpace=+(S.t-t0).toFixed(2);
      const t1=S.t;G.keys.Tab=true;st(20);G.keys.Tab=false;o.ffTab=+(S.t-t1).toFixed(2);
      const t2=S.t;el.querySelector('.bg').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));st(20);dispatchEvent(new PointerEvent('pointerup'));o.ffHold=+(S.t-t2).toFixed(2);
      const t3=S.t;st(20);o.ff1=+(S.t-t3).toFixed(2);
      // 스크롤 끝 + 멈춤 중간: 마지막 줄 가운데가 화면 가운데
      st(Math.round((K.SCROLL+K.HOLD/2-S.t)/.05));o.tyMid=box(ty);o.lgEnd=box(lg);o.h=innerHeight;o.mN=C.D.measures-o.m0;o.music=G.sfx.mode();o.on=C.on;
      return o;})()`);
    const mid = (r.tyMid[0] + r.tyMid[1]) / 2;
    say(r.lg0[0] >= r.h * .85 && Math.abs(mid - r.h / 2) < r.h * .06 && r.lgEnd[1] < 0 && r.ffSpace >= 3.9 && r.ffTab >= 3.9 && r.ffHold >= 3.9 && Math.abs(r.ff1 - 1) < .01 && r.len >= 90 && r.len <= 110 && r.mN === 0 && r.on && r.music === 'credits',
      `credits scroll from below the screen to the last line held at the centre (${mid}/${r.h / 2}), ${r.len} s at normal speed, 4× with Space ${r.ffSpace} · Tab ${r.ffTab} · press-and-hold ${r.ffHold} (1 s of steps), no re-measure while rolling: ` + JSON.stringify(r));
    // 3b) 성능: 실제 애니메이션 프레임 60개 동안 스크롤해도 레이아웃이 매 프레임 생기지 않음 (transform 만) — 같은 장면(3인칭 결말 끝)에서 크레딧 없이 잰 값과 비교
    {
      const cdp = await p.context().newCDPSession(p); await cdp.send('Performance.enable');
      const met = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
      const raf = `new Promise(res=>{let n=0;const f=()=>{${STEP}if(++n<60)requestAnimationFrame(f);else res(G.credits.S.t);};requestAnimationFrame(f);})`;
      const run = async on => { await p.evaluate(`(()=>{G.story5.go('credits');for(let i=0;i<40;i++){${STEP}}${on ? '' : 'G.credits.stop();G.story5.S.crDone=0;'}})()`); const a = await met(), t0 = await p.evaluate(() => G.credits.S.t), t1 = await p.evaluate(raf), b2 = await met();
        return { layout: b2.LayoutCount - a.LayoutCount, style: b2.RecalcStyleCount - a.RecalcStyleCount, dt: +(t1 - t0).toFixed(2) }; };
      const off = await run(0), on = await run(1);
      const ms = await p.evaluate(`(()=>{const C=G.mods.credits,t=performance.now();for(let i=0;i<400;i++)C.update(.05);return +((performance.now()-t)/400).toFixed(4);})()`);
      say(on.dt > 2.9 && on.layout <= off.layout + 4 && ms < .3, `credits scroll costs no per-frame layout: 60 animation frames rolling → LayoutCount +${on.layout} (same scene without credits +${off.layout}) · style recalcs ${on.style}/${off.style} · credits update ${ms} ms per frame`);
      await cdp.detach();
    }
    // 4) 끝까지(정상 속도) → 검은 화면 → 끝 카드 · 음악 꺼짐 · 끝 카드 버튼은 처음 화면 하나 (캠페인 끝 — 이어하기 기록 지움) · 다시 시작(start 훅) 하면 남는 것 없음
    r = await p.evaluate(`(()=>{const C=G.credits,S5=G.story5,S=S5.S,o={};G.story.save(5);G.story5.go('credits');${STEP}${STEP}o.save0=G.story.saved();let i=2,fdEnd=0,uiEnd=1,seen=0,flash=[];
      for(;i<4000&&document.getElementById('end').style.display!=='grid';i++){${STEP}if(C.on){seen=1;fdEnd=+getComputedStyle(C.el.querySelector('.fd')).opacity;uiEnd=+getComputedStyle(C.el.querySelector('.ui')).opacity;}
        else if(seen){const bk=+document.getElementById('bk').style.opacity;if(bk<.95&&document.getElementById('end').style.display!=='grid')flash.push([i,+bk.toFixed(2)]);}}
      Object.assign(o,{secs:+(i*.05).toFixed(1),fdEnd,uiEnd,flash,beat:S.beat,on:C.on,music:G.sfx.mode(),bk:+document.getElementById('bk').style.opacity,end:document.getElementById('end').innerText.replace(/\\s+/g,' '),ends:C.D.ends.slice(-1)[0],cls:document.documentElement.classList.contains('cred'),crDisp:getComputedStyle(C.el).display});
      o.btns=[...document.querySelectorAll('#end button')].map(e=>e.textContent);o.save=G.story.saved();
      document.querySelectorAll('#end button')[0].click();for(let j=0;j<3;j++){${STEP}}o.title={ov:document.getElementById('ov').style.display,on:S5.on,music:G.sfx.mode(),cr:C.on,view:G.story.H.v};
      document.querySelector('#ov .sg').click();o.title.ct=document.querySelector('#ov .ct').style.display;G.story.title();
      G.story.save(5);G.story.begin(5);S5.go('credits');for(let j=0;j<40;j++){${STEP}}C.skip();for(let j=0;j<3;j++){${STEP}}o.end2=document.getElementById('end').style.display;o.save2=G.story.saved();
      document.getElementById('end').style.display='none';S5.start();for(let j=0;j<3;j++){${STEP}}o.retry={beat:S.beat,on:S5.on,cr:C.on,music:G.sfx.mode(),cls:document.documentElement.classList.contains('cred'),timeK:G.timeK};
      o.errs=G.errors.slice();return o;})()`);
    say(r.secs >= 90 && r.secs <= 112 && r.fdEnd > .95 && r.uiEnd < .05 && !r.flash.length && r.beat === 'end' && !r.on && r.music === 'off' && r.bk > .95 && /대한민국 승리/.test(r.end) && JSON.stringify(r.btns) === '["처음 화면"]' && !/다시 하기/.test(r.end) && r.save0 === 0 && r.save === 0 && r.save2 === 0 && r.ends.skip === 0 && !r.cls && r.crDisp === 'none'
      && r.title.ov === 'grid' && !r.title.on && r.title.music === 'calm' && !r.title.cr && r.title.view === 'home' && r.title.ct === 'none' && r.end2 === 'grid' && r.retry.beat === 'intro' && r.retry.on && !r.retry.cr && r.retry.music === 'calm' && !r.retry.cls && r.retry.timeK === 1 && !r.errs.length,
      `credits roll to the end at normal speed (${r.secs} s) → black (no lit frame between the fade and the card) → end card (music off, only 처음 화면, campaign save cleared when the credits start) · 처음 화면 → home (Campaign panel: no 이어하기) · restart → Story 5 intro, nothing left over: ` + JSON.stringify(r));
    // 5) 건너뛰기: Esc (PC판: 일시정지 메뉴가 아니라 건너뛰기) · Enter · '건너뛰기 ▸' 버튼 → 끝 카드
    r = await p.evaluate(`(()=>{const C=G.credits,S5=G.story5,S=S5.S,o={};
      const one=f=>{S5.go('credits');for(let j=0;j<60;j++){${STEP}}f();for(let j=0;j<3;j++){${STEP}}return {end:document.getElementById('end').style.display,beat:S.beat,on:C.on,menu:G.desktop.menu,paused:!!G.paused,music:G.sfx.mode(),skip:(C.D.ends.slice(-1)[0]||{}).skip};};
      o.esc=one(()=>dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true,cancelable:true})));
      o.enter=one(()=>dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true,cancelable:true})));
      o.btn=one(()=>C.el.querySelector('.sk').click());o.btnTxt=C.el.querySelector('.sk').textContent;
      // 건너뛴 키를 누르고 있기: 자동 반복(repeat)이 끝 카드 위 일시정지 메뉴를 열지 않음 → 손을 떼면 Esc 는 다시 평소대로
      const K=(t,c,rp)=>dispatchEvent(new KeyboardEvent(t,{code:c,repeat:!!rp,bubbles:true,cancelable:true}));
      S5.go('credits');for(let j=0;j<60;j++){${STEP}}K('keydown','Escape');for(let j=0;j<2;j++){${STEP}}for(let n=0;n<4;n++){K('keydown','Escape',1);${STEP}}
      o.held={menu:G.desktop.menu,paused:!!G.paused,end:document.getElementById('end').style.display,beat:S.beat};K('keyup','Escape');
      o.errs=G.errors.slice();return o;})()`);
    say(['esc', 'enter', 'btn'].every(k => r[k].end === 'grid' && r[k].beat === 'end' && !r[k].on && r[k].menu === '' && !r[k].paused && r[k].skip === 1 && r[k].music === 'off') && /건너뛰기 ▸/.test(r.btnTxt)
      && r.held.menu === '' && !r.held.paused && r.held.end === 'grid' && r.held.beat === 'end' && !r.errs.length,
      'skip to the end card with Esc (not the pause menu) · Enter · the 건너뛰기 ▸ button · holding Esc (auto-repeat) does not open the pause menu: ' + JSON.stringify(r));
    // 6) 스토리 5 크레딧을 본 뒤(엔딩을 봄): 홈에 크레딧 버튼 (캠페인 · 온라인 아래 — 앱 줄은 설정 · 게임 종료 그대로) · 지금까지의 크레딧은 모두 스토리 5 에서 (from 's5') · 옛 미리 보기 버튼(.cr)은 없음
    r = await p.evaluate(`(()=>{G.story.title();for(let j=0;j<3;j++){${STEP}}const cd=document.querySelector('#ov .hm .cd');return {old:!!document.querySelector('#ov .cr'),seen:G.story.seen(),cd:!!cd&&cd.style.display!=='none'&&cd.offsetHeight>0,hm:[...document.querySelectorAll('#ov .hm button')].filter(e=>e.style.display!=='none').map(e=>e.firstChild.nodeValue),row:[...document.querySelectorAll('#ov .dkb button')].map(e=>e.textContent),from:G.credits.D.ends.map(e=>e.from),errs:G.errors.slice()};})()`);
    say(!r.old && r.seen === 1 && r.cd && JSON.stringify(r.hm) === JSON.stringify(['캠페인', '온라인', '크레딧']) && JSON.stringify(r.row) === JSON.stringify(['설정', '게임 종료']) && r.from.every(f => f === 's5') && !r.errs.length,
      'after the Story 5 credits the ending counts as seen → home 캠페인 · 온라인 · 크레딧 (app row 설정 · 게임 종료 unchanged) · every roll so far came from Story 5: ' + JSON.stringify({ old: r.old, seen: r.seen, hm: r.hm, row: r.row, from: [...new Set(r.from)] }));
    // 7) 정리: 크레딧 중 처음 화면으로(일시정지 메뉴) · 장면 점프(전사 뒤 다시 하기 경로 = go) · 언어 바꾸기 → 남는 것 없음
    r = await p.evaluate(`(()=>{const C=G.credits,S5=G.story5,o={};G.story.begin(5);
      S5.go('credits');for(let j=0;j<40;j++){${STEP}}G.desktop.pause();G.desktop.toTitle();for(let j=0;j<3;j++){${STEP}}
      o.title={on:C.on,cls:document.documentElement.classList.contains('cred'),disp:getComputedStyle(C.el).display,music:G.sfx.mode(),ov:document.getElementById('ov').style.display,timeK:G.timeK,s5:S5.on,view:G.story.H.v};
      G.story.begin(5);S5.go('credits');for(let j=0;j<40;j++){${STEP}}S5.go('b2');for(let j=0;j<3;j++){${STEP}}o.jump={on:C.on,beat:S5.S.beat,cm:S5.S.cm,music:G.sfx.mode(),disp:getComputedStyle(C.el).display};
      S5.go('credits');for(let j=0;j<200;j++){${STEP}}const m0=C.D.measures,t0=C.S.t;G.i18n.set('en');for(let j=0;j<3;j++){${STEP}}o.en={m:C.D.measures-m0,ko:/[가-힣]/.test(C.el.innerText),t:+(C.S.t-t0).toFixed(2)};G.i18n.set('ko');for(let j=0;j<3;j++){${STEP}}o.ko=/Cast/.test(C.el.innerText)?'en left':'ok';
      S5.go('end');for(let j=0;j<3;j++){${STEP}}o.endJump={on:C.on,end:document.getElementById('end').style.display};
      o.errs=G.errors.slice();return o;})()`);
    say(!r.title.on && !r.title.cls && r.title.disp === 'none' && r.title.music === 'calm' && r.title.ov === 'grid' && r.title.view === 'home' && r.title.timeK === 1 && !r.title.s5 && !r.jump.on && r.jump.beat === 'b2' && r.jump.cm === 'fp' && r.jump.music === 'combat' && r.jump.disp === 'none'
      && r.en.m >= 1 && !r.en.ko && r.ko === 'ok' && !r.endJump.on && r.endJump.end === 'grid' && !r.errs.length,
      'no leftovers: 처음 화면 from the pause menu · scene jump (retry path) · go(end) · language switch mid-roll re-measures: ' + JSON.stringify(r));
    say(!logs.length, 'credits (ko · desktop): no console errors ' + JSON.stringify(logs.slice(0, 3)));
    await p.close();
    // 8) mod_grounds 없이(대체 경로) · 크레딧 모듈 없이(바로 끝 카드) — 둘 다 해피엔딩 (몸통을 겨눠 K7)
    {
      let [q, lg] = await open('&lang=ko', NOGR);
      let s2 = await q.evaluate(`(()=>{${STEP}${AIM}G.story.begin(5);const S5=G.story5,S=S5.S;S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}for(let j=0;j<3;j++){aim(S5,'body');${STEP}}S5.fire();let c=0,i=0;
        for(;i<5000&&document.getElementById('end').style.display!=='grid';i++){G.keys.Space=S.beat==='credits';${STEP}if(S.beat==='credits'&&G.credits.on)c=1;}G.keys.Space=false;return {c,beat:S.beat,errs:G.errors.slice()};})()`);
      say(s2.c && s2.beat === 'end' && !s2.errs.length && !lg.length, 'credits without mod_grounds (fallback path): finale → credits → end card ' + JSON.stringify(s2) + JSON.stringify(lg.slice(0, 2)));
      await q.close();
      [q, lg] = await open('&lang=ko', MODS5.replace('credits,', ''));
      s2 = await q.evaluate(`(()=>{${STEP}${AIM}G.story.begin(5);const S5=G.story5,S=S5.S;S5.go('final');for(let i=0;i<4000&&S.g!=='kshot';i++){${STEP}}for(let j=0;j<3;j++){aim(S5,'body');${STEP}}S5.fire();let i=0;
        for(;i<4000&&document.getElementById('end').style.display!=='grid';i++){${STEP}}const o={secs:+(i*.05).toFixed(1),beat:S.beat,seen:G.story.seen()};G.story.title();for(let j=0;j<3;j++){${STEP}}
        return {...o,btn:!!document.querySelector('#ov .cr,#ov .cd'),cr:G.story.credits(),df:document.querySelector('#ov .df').style.display!=='none',errs:G.errors.slice()};})()`);
      say(s2.beat === 'end' && s2.secs < 30 && s2.seen === 1 && !s2.btn && s2.cr === false && s2.df && !s2.errs.length && !lg.length, 'without mod_credits: the finale goes straight to the end card (ending seen → 난이도 row, but no 크레딧 button on the home and credits() refuses) ' + JSON.stringify(s2) + JSON.stringify(lg.slice(0, 2)));
      await q.close();
    }
    // 9) 영어: 크레딧 글자 · 홈의 앱 줄 — 한국어 없음 · G.i18n.miss 비어 있음
    [p, logs] = await open('&lang=en&desktop');
    r = await p.evaluate(`(()=>{${STEP}G.story.title();for(let j=0;j<3;j++){${STEP}}const o={btn:[...document.querySelectorAll('#ov .dkb button')].map(e=>e.textContent).join(' · ')};G.story.begin(5);G.story5.go('credits');for(let j=0;j<10;j++){${STEP}}
      const el=G.credits.el;o.txt=el.innerText;o.all=el.textContent;o.h3=[...el.querySelectorAll('h3')].map(e=>e.textContent);o.ch=[...el.querySelectorAll('.c')].map(e=>e.textContent);o.meta=[...el.querySelectorAll('.r small')].slice(0,3).map(e=>e.textContent);
      o.who=[...el.querySelectorAll('.r b')].slice(0,3).map(e=>e.textContent);o.w=[...el.querySelectorAll('.w span')].map(e=>e.textContent);o.last=el.querySelector('.ty p').textContent;o.cr=el.querySelector('.ty small').textContent;o.sk=el.querySelector('.sk').textContent;
      o.all2=[...el.querySelectorAll('.r b')].map(e=>e.textContent);o.lgs=getComputedStyle(el.querySelector('.lg small')).display;o.side=[...el.querySelectorAll('.c span')].map(e=>e.innerText);
      o.iw=[...el.querySelectorAll('section.iw .m,section.iw .lc')].map(e=>e.textContent);
      o.miss=[...G.i18n.miss];o.errs=G.errors.slice();return o;})()`);
    say(!KO.test(r.all) && !KO.test(r.btn) && !r.miss.length && r.btn === 'Settings · Quit Game' && r.h3.join('|') === 'Developer|Executive|Programming · Graphics · Sound|Voice Cast|Direction|Contributors|Chapters|Cast|In Memory|Weapons|How It Was Made|Inspired by'
      && r.all.includes('One HTML file — no image, sound or font files apart from the logos and the voice recordings') && !/Production Support|studio logo/.test(r.all)
      && JSON.stringify(r.iw) === JSON.stringify(['Call of Duty: Modern Warfare 4', 'This is an independent, non-commercial fan project inspired by the Call of Duty: Modern Warfare series. It is not affiliated with, endorsed, or sponsored by Activision. All trademarks and copyrights belong to their respective owners.'])
      && /^Story 1 — Seogang City/.test(r.ch[0]) && r.side[0] === 'Republic of Korea' && r.side.length === 5 && r.lgs === 'none' && r.all2.includes("Ri Ok-seon's guards") && r.who[0] === 'Staff Sgt. Kim Min-cheol' && r.meta[0] === 'PlayerStories 1 · 4 · 5' && r.w.includes('K7 SMG') && r.w.includes('Throwing knives · Dagger') && r.last === 'Thank you for playing' && r.cr === '© 2026 CLKKY STUDIO' && /Skip ▸/.test(r.sk) && !r.errs.length && !logs.length,
      `English credits: no Korean left (G.i18n.miss ${JSON.stringify(r.miss)}) · logo subtitle hidden (${r.lgs}) · ${JSON.stringify({ btn: r.btn, h3: r.h3, ch0: r.ch[0], side: r.side, who: r.who, meta: r.meta, iw: r.iw, last: r.last, sk: r.sk })}`);
    await p.close();
    // 10) 터치 (휴대폰 가로 844×390 · 667×375 · 4:3 iPad): 건너뛰기 버튼 크기 · 자리(안전 영역 안) · 안내와 겹치지 않음 · 홈 버튼(크레딧 없음) · 손가락 탭 · 누르고 있기
    for (const [w, h] of [[844, 390], [667, 375], [1024, 768]]) {
      [p, logs] = await open('&lang=ko&touch&desktop', MODS5, { width: w, height: h }, { hasTouch: true });
      r = await p.evaluate(`(()=>{${STEP}G.story.title();for(let j=0;j<3;j++){${STEP}}const R=e=>{if(!e)return null;const q=e.getBoundingClientRect();return {l:Math.round(q.left),t:Math.round(q.top),r:Math.round(q.right),b:Math.round(q.bottom),w:Math.round(q.width),h:Math.round(q.height)};};
        const o={cr:!!document.querySelector('#ov .cr')||document.querySelector('#ov .cd').style.display!=='none',hm:[...document.querySelectorAll('#ov .hm button,#ov .dkb button')].filter(e=>e.style.display!=='none').map(R),lng:R(document.querySelector('#ov .lng')),lg:R(document.querySelector('#ov .lg'))};
        G.story.begin(5);G.story5.go('credits');for(let j=0;j<10;j++){${STEP}}G.mods.touch.prepare&&G.mods.touch.prepare();const el=G.credits.el;
        o.sk=R(el.querySelector('.sk'));o.hn=R([...el.querySelectorAll('.hn')].find(e=>e.offsetParent));o.hnTxt=[...el.querySelectorAll('.hn')].find(e=>e.offsetParent).textContent;o.kbd=getComputedStyle(el.querySelector('.sk kbd')).display;
        o.col=R(el.querySelector('.col'));o.vw=innerWidth;o.vh=innerHeight;o.set=G.touch.C.set;o.tcBtns=[...document.querySelectorAll('#tc .b.v')].map(e=>e.dataset.a);return o;})()`);
      const ov = (a, b) => a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
      const box4 = [...r.hm, r.lng, r.lg].filter(Boolean), okT = !r.cr && r.hm.length >= 3 && r.hm.every(b => b.h >= 44 && b.b <= r.vh && b.r <= r.vw && b.t >= 0 && b.l >= 0) && box4.every((a, i) => box4.every((c, j) => i === j || !ov(a, c))) && (!r.lng || r.lng.b <= r.vh + 8);
      const okS = r.sk.w >= 46 && r.sk.h >= 46 && r.sk.r <= r.vw - 10 && r.sk.b <= r.vh - 8 && r.sk.l >= 0 && r.sk.t >= 0 && !ov(r.sk, r.hn) && r.hn.l >= 0 && r.kbd === 'none' && /화면을 누르고 있으면/.test(r.hnTxt) && r.col.l >= 16 && r.col.r <= r.vw - 16 && r.set === '' && !r.tcBtns.filter(a => a !== 'pause').length;
      say(okT && okS, `touch ${w}×${h}: home buttons 캠페인 · 온라인 · app row ${JSON.stringify(r.hm)} (≥44 px, on screen, clear of each other, the language toggle and the logo ${JSON.stringify(r.lg)}, no 크레딧), credits skip button ${JSON.stringify(r.sk)} (≥46 px, inside the safe margins, clear of the hint ${JSON.stringify(r.hn)}), column ${r.col.l}–${r.col.r} of ${r.vw}, no touch combat buttons`);
      // 손가락: 화면을 누르고 있기 = 4배 · 건너뛰기 버튼 탭 = 끝 카드
      const t0 = await p.evaluate(() => G.credits.S.t);
      await p.touchscreen.tap(w / 2, h / 2); // 짧은 탭은 건너뛰지 않음
      const box = await p.evaluate(() => { const q = G.credits.el.querySelector('.bg'); q.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); return 1; });
      const ff = await p.evaluate(`(()=>{const t=G.credits.S.t;for(let j=0;j<20;j++){${STEP}}const d=G.credits.S.t-t;dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch'}));const t2=G.credits.S.t;for(let j=0;j<20;j++){${STEP}}return [+d.toFixed(2),+(G.credits.S.t-t2).toFixed(2),G.credits.on];})()`);
      const sk = await p.evaluate(() => { const q = G.credits.el.querySelector('.sk').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
      await p.touchscreen.tap(sk[0], sk[1]);
      const after = await p.evaluate(`(()=>{for(let j=0;j<3;j++){${STEP}}return {on:G.credits.on,end:document.getElementById('end').style.display,errs:G.errors.slice()};})()`);
      say(box && ff[0] >= 3.9 && Math.abs(ff[1] - 1) < .01 && ff[2] && !after.on && after.end === 'grid' && !after.errs.length && !logs.length, `touch ${w}×${h}: press-and-hold ×4 (${ff[0]} s per 1 s), release ×1 (${ff[1]}), tap 건너뛰기 → end card: ` + JSON.stringify(after) + JSON.stringify(logs.slice(0, 2)));
      if (w === 844) {
        // Android 뒤로 가기 (앱이 window.skwBack 호출 · false = 앱 종료 안내): 홈 = false · 캠페인 칸 · 처음부터 확인 = 닫기(true) · 스토리 5 크레딧 = 일시정지 메뉴 (다른 장면과 같음)
        const bb = await p.evaluate(`(()=>{G.story.title();for(let j=0;j<3;j++){${STEP}}const H=G.story.H,o={home:window.skwBack()};
          document.querySelector('#ov .sg').click();o.sp=window.skwBack();o.v1=H.v;
          G.story.save(3);G.story.title();document.querySelector('#ov .sg').click();document.querySelector('#ov .nw').click();o.cf0=H.cf;o.cf=window.skwBack();o.cf1={cf:H.cf,v:H.v};o.sp2=window.skwBack();o.v2=H.v;G.story.save(0);
          G.story.begin(5);G.story5.go('credits');for(let j=0;j<10;j++){${STEP}}o.s5={ret:window.skwBack(),menu:G.desktop.menu,on:G.credits.on,paused:!!G.paused};G.desktop.resume();return o;})()`);
        // 세로로 돌림 ("가로로 돌려 주세요" 화면): 스토리 5 크레딧도 멈춤 (G.desktop.hold → G.paused · 실제 G.tick) → 가로로 돌리면 이어서
        await p.setViewportSize({ width: h, height: w }); await p.waitForTimeout(400);
        const rot = await p.evaluate(`(async()=>{const t=G.credits.S.t;await G.test.run(20,.05);return {por:G.touch.portrait(),paused:!!G.paused,d:+(G.credits.S.t-t).toFixed(2),on:G.credits.on};})()`);
        await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400);
        const rot2 = await p.evaluate(`(async()=>{const t=G.credits.S.t;await G.test.run(20,.05);const o={por:G.touch.portrait(),paused:!!G.paused,d:+(G.credits.S.t-t).toFixed(2),on:G.credits.on};G.credits.skip();for(let j=0;j<3;j++){${STEP}}o.end=document.getElementById('end').style.display;o.errs=G.errors.slice();return o;})()`);
        say(bb.home === false && bb.sp === true && bb.v1 === 'home' && bb.cf0 === 1 && bb.cf === true && bb.cf1.cf === 0 && bb.cf1.v === 'single' && bb.sp2 === true && bb.v2 === 'home'
          && bb.s5.ret === true && bb.s5.menu === 'pause' && bb.s5.on && bb.s5.paused && rot.por && rot.paused && rot.d === 0 && rot.on && !rot2.por && !rot2.paused && Math.abs(rot2.d - 1) < .01 && rot2.end === 'grid' && !rot2.errs.length,
          `touch ${w}×${h}: Android back — home → false (exit prompt) · confirm → Campaign panel → home (true) · opens the pause menu over Story 5 credits · portrait holds Story 5 credits: ` + JSON.stringify({ bb, rot, rot2 }));
      }
      if (w === 667) {
        // 영어 · 앱(설정 · 게임 종료): 휴대폰 좁은 화면에서도 버튼 한 줄 (한국어와 같음) · 오른쪽 칸의 로고와 겹치지 않음
        const row = await p.evaluate(`(()=>{G.i18n.set('en');G.story.title();for(let j=0;j<3;j++){${STEP}}const b=[...document.querySelectorAll('#ov .dkb button')].map(e=>{const q=e.getBoundingClientRect();return [e.textContent,Math.round(q.top),Math.round(q.right),Math.round(q.height)];});
          const lg=document.querySelector('#ov .lg');const L=lg?Math.round(lg.getBoundingClientRect().left):innerWidth;G.i18n.set('ko');return {b,lg:L,vw:innerWidth};})()`);
        say(row.b.length === 2 && JSON.stringify(row.b.map(x => x[0])) === '["Settings","Quit Game"]' && new Set(row.b.map(x => x[1])).size === 1 && row.b.every(x => x[3] >= 44 && x[2] < row.lg), `touch ${w}×${h} English home: Settings · Quit Game on one row (≥44 px, left of the logo at ${row.lg}): ` + JSON.stringify(row.b));
      }
      await p.close();
    }
    // 11) 음악: G.sfx.music('credits') 가 소리를 냄 (오프라인 렌더) · 조용함 (전투 음악보다 작음) · 다른 음악도 그대로
    [p, logs] = await open('&lang=ko');
    r = await p.evaluate(async () => {
      const rms = async m => { const c = new OfflineAudioContext(1, 44100 * 12, 44100); G.sfx.use(c); G.sfx.music(m, .01); G.sfx.tick(0, 11); const b = await c.startRendering(), d = b.getChannelData(0); let s = 0, pk = 0; for (let i = 44100 * 2; i < d.length; i++) { s += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); } return { rms: +Math.sqrt(s / (d.length - 44100 * 2)).toFixed(4), pk: +pk.toFixed(3), mode: G.sfx.mode() }; };
      return { credits: await rms('credits'), calm: await rms('calm'), combat: await rms('combat'), errs: G.errors.slice() };
    });
    say(r.credits.rms > .003 && r.credits.mode === 'credits' && r.credits.rms < r.combat.rms && r.credits.pk < .9 && r.calm.rms > 0 && r.combat.rms > 0 && !r.errs.length && !logs.length,
      `music 'credits' (offline render, 70 BPM minor): rms ${r.credits.rms} · peak ${r.credits.pk} — quieter than combat (${r.combat.rms}); calm ${r.calm.rms} · combat still play`);
    await p.close();
  }
  // x) 1.06 확장 구간 (보통 · LOW): 대본 자리(XQ) · 장면 점프 → 봇 900걸음 (처치 진행 · 사람 ≤ 40 · 오류 없음 · 대사 없음)
  //    → xwin() 뒤 대본으로 되돌려 줌 (b1b → jump → 착지 뒤 rooftop · rooftop → b2 · sweep → door → c2 · c2 → '?atDoor') · 전사 → 체크포인트에서 다시 · 이어하기 · ?ext=0 이면 없음
  if (want('ext')) {
    const [p, logs] = await open('&lang=ko&ext=1&diff=normal');
    const r = await p.evaluate(`(async()=>{${STEP}G.story.begin(5);const S5=G.story5,S=S5.S,XS=S5.XS,o={seg:{},errs:[]};
      const run=async(n,stop)=>{let i=0;for(;i<n;i++){G.keys.Space=!S.mode&&!S.walk&&S.g!=='kshot'&&S.beat!=='end';${STEP}if(i%25===0)await null;if(stop&&stop())break;}G.keys.Space=false;return i;};
      o.at=S5.XQ.map(q=>[q.name,q.at,S5.SC[q.at][0],S5.SC[q.at][1]]);
      // 대본 자리에서 시작 (1번째 전투 관문을 넘기면 다음 줄 '!b1end' 앞에서 증원군) · ?ext=0 이면 바로 '!b1end'
      S5.bot=true;S5.go('b1');await run(20);for(const e of S5.E)if(!e.P.dead){e.P.dead=true;e.P.pose='dead';}S.b1.kills=100;S.b1.n=100;S.b1.sd=99;for(const s of (G.grounds&&G.grounds.K?G.grounds.K.structs:[]))G.grounds.wreck&&G.grounds.wreck(s.id);
      await run(200,()=>XS.on);o.entry={on:XS.on,name:XS.name,beat:S.beat,i:S.i,obj:S.obj};
      G.params.set('ext','0');S5.go('b1');await run(20);S.b1.kills=100;S.b1.n=100;S.b1.sd=99;const sq0=[];await run(400,()=>{if(sq0[sq0.length-1]!==S.beat)sq0.push(S.beat);return S.beat==='jump';});
      o.ext0={seq:sq0,on:XS.on,go:(S5.go('sweep'),S.beat)};G.params.set('ext','1');
      const HB={b1b:()=>S.beat==='rooftop'&&XS.on,rooftop:()=>S.beat==='b2',sweep:()=>S.beat==='c2'&&XS.on,c2:()=>S.g==='atDoor'};
      for(const b of ${JSON.stringify(XBEATS)}){
        const L0=S5.D.lines.length;S5.bot=true;S5.go(b);await run(2);
        const q=S5.XQ.find(x=>x.name===b),x={beat:S.beat,i:S.i,at:q.at,on:XS.on,cp:XS.cp&&XS.cp.beat,mode:S.mode,obj:S.obj};
        if(b==='b1b'){G.params.set('god','1');S5.bot=false;await run(600);G.params.delete('god');S5.bot=true;x.rockets=G.hazard.D.rocket;x.rhit=G.hazard.D.hit;}// RPG 사수: 사격하지 않는 30초 동안 로켓이 헬기 문으로
        let maxP=0,kmax=0,deaths=S5.D.deaths,lines=S5.D.lines.length;
        for(let i=0;i<900;i++){${STEP}maxP=Math.max(maxP,G.people.list.length);kmax=Math.max(kmax,XS.k);if(i%25===0)await null;}
        Object.assign(x,{kmax,maxP,w:XS.w,n:XS.n,deaths:S5.D.deaths-deaths,newLines:S5.D.lines.length-lines,D:S5.D.x[b]&&{...S5.D.x[b]},hz:G.hazard.D&&{...G.hazard.D}});
        if(b==='sweep'){// 전사 → 그 구간의 체크포인트에서 (봇은 1.6초 뒤 저절로 다시 하기)
          S.plate=0;S.spare=0;S5.hurt(5);S5.hurt(5);const dead=S.dead;await run(60,()=>!S.dead&&XS.on&&XS.k===0);x.retry={dead,beat:S.beat,on:XS.on,k:XS.k,dsp:getComputedStyle(document.getElementById('s5d')).display};
        }
        const seq=[];S5.xwin();const n=await run(b==='b1b'?3000:1500,()=>{if(seq[seq.length-1]!==S.beat)seq.push(S.beat);return HB[b]();});
        x.hand={ok:HB[b](),seq,steps:n,g:S.g,lines:S5.D.lines.slice(L0).map(l=>l[1])};
        o.seg[b]=x;
      }
      // 1번째 전투 처치 50 체크포인트에서 다시 (이어하기 · 다시 하기와 같은 길): 미리 세운 8명 없음 · 처치 50 · 부서진 구조물 그대로 · 장면 시작(act)의 k 0 이 덮지 않음
      S5.bot=false;S5.go('b1',{cp:{k:1,kills:50,wrecked:['aa1','tw1','nope']}});await run(30);o.b1k={kills:S.b1.kills,n:S.b1.n,sd:S.b1.sd,pre:S5.E.filter(e=>e.st==='hold'&&!e.xs).length,cp:XS.cp&&[XS.cp.beat,XS.cp.d.k],live:S.b1.live,beat:S.beat};
      // 2번째 전투 (보통): 측면 우회 · 수류탄 · 제압 사격 손잡이가 켜진 채 진행 · 25명 뒤 대본 자리에서 수색으로
      S5.bot=true;S5.go('b2');await run(1200,()=>S.beat==='sweep');o.b2={kills:S.b2.kills,beat:S.beat,on:XS.on,supN:XS.supN,i:S.i};
      o.lines=S5.D.lines.slice();
      // 이어하기: 캠페인 체크포인트 {beat:'c2'} → c2 · ?ext=0 이면 처음부터
      S5.stop();G.story.begin(5,{beat:'c2',d:{k:0}});await run(3);o.res1={beat:S.beat,on:XS.on};
      G.params.set('ext','0');S5.stop();G.story.begin(5,{beat:'c2',d:{k:0}});await run(3);o.res0={beat:S.beat,on:XS.on};G.params.set('ext','1');
      o.errs=G.errors.slice();return o;})()`);
    const C = new Set(COPY.map(l => l[1]));
    say(JSON.stringify(r.at) === JSON.stringify([['b1b', 33, '!', 'b1end'], ['rooftop', 41, '!', 'plant'], ['sweep', 49, '@', 'door'], ['c2', 51, '!', 'toDoor']]), 'ext: XQ hold points sit before the script rows ' + JSON.stringify(r.at));
    say(r.entry.on && r.entry.name === 'b1b' && r.entry.beat === 'b1b' && r.entry.i === 33 && /증원군/.test(r.entry.obj), 'ext: battle 1 gate → the script waits at "!b1end" and the reinforcements start ' + JSON.stringify(r.entry));
    say(!r.ext0.seq.includes('b1b') && r.ext0.seq.includes('jump') && !r.ext0.on && r.ext0.go === 'intro', 'ext=0: no reinforcements (1.05 flow) · go(sweep) → intro ' + JSON.stringify(r.ext0));
    for (const b of XBEATS) {
      const x = r.seg[b];
      say(x.beat === b && x.on && x.i === x.at && x.cp === b && x.kmax > 0 && x.maxP <= 40 && x.newLines === 0 && (b !== 'b1b' || x.rockets > 0), `ext ${b}: go → held at SC ${x.at}, checkpoint, bot 900 steps → kills ${x.kmax} (wave ${x.w + 1}, spawned ${x.n}), people ≤ 40 (${x.maxP}), no new lines` + (b === 'b1b' ? `, RPG rockets ${x.rockets} (hits ${x.rhit})` : '') + ` · ${JSON.stringify({ mode: x.mode, obj: x.obj, deaths: x.deaths, D: x.D, hz: x.hz })}`);
      say(x.hand.ok && x.hand.lines.every(l => C.has(l)), `ext ${b}: xwin → hands control back to the script: ${x.hand.seq.join(' → ')} in ${x.hand.steps} steps (g ${x.hand.g}) · script lines only ${JSON.stringify(x.hand.lines)}`);
      if (x.retry) say(x.retry.dead && x.retry.beat === b && x.retry.on && x.retry.k === 0 && x.retry.dsp === 'none', `ext ${b}: death → retry from its checkpoint ${JSON.stringify(x.retry)}`);
    }
    say(r.b1k.kills === 50 && r.b1k.n >= 50 && r.b1k.sd === 2 && r.b1k.pre === 0 && r.b1k.cp[0] === 'b1' && r.b1k.cp[1] === 1 && r.b1k.live === 1 && r.b1k.beat === 'b1', 'ext: battle 1 checkpoint at 50 kills restores kills · wrecked structures, no pre-placed soldiers, keeps k 1 ' + JSON.stringify(r.b1k));
    say(r.b2.kills > 0 && (r.b2.beat === 'b2' || r.b2.beat === 'sweep' && r.b2.on && r.b2.i === 49), 'ext: battle 2 on normal (flank · grenades · suppression knobs) progresses and hands over to the sweep at SC 49 ' + JSON.stringify(r.b2));
    say(r.res1.beat === 'c2' && r.res1.on && r.res0.beat === 'intro' && !r.res0.on, 'ext: resume checkpoint {beat:c2} → c2 (ext=0 → intro) ' + JSON.stringify([r.res1, r.res0]));
    say(r.lines.every(l => C.has(l[1])) && !r.errs.length && !logs.length, `ext: D.lines only script lines (${r.lines.length}) · no errors ${JSON.stringify(r.errs.slice(0, 3))} ${JSON.stringify(logs.slice(0, 3))}`);
    await p.close();
  }
  await b.close();
  console.log(bad ? `=== ${bad} FAILED ===` : '=== ALL PASS ===');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
