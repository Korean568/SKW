// 대사 목소리 검증 (mod_voice) — node verify_voice.js [data | decode | lines | real | stops | mix | settings] (인자 없으면 전부)
//   data     녹음 줄 108개 (스토리 1 36 · 2 11 · 3 19 · 4 16 · 5 26): 키마다 대본(G.STORY · G.storyN.SC)의 그 줄과 화자 · 대사가 같음 · 해설 · 장면 제목 · 괄호 지문 없음 ·
//            녹음이 없는 대사 줄 없음 (스토리 5 SC[50] 은 같은 성우의 다른 대사에서 잘라 이음) · 스프라이트 안 클립이 겹치지 않음 · MP3 합계 2 MB 아래
//   decode   브라우저에서 스프라이트 5개 디코드 · 길이 = 데이터 len · 클립마다 [시작, 시작 + 길이] 안에 소리 · 사이 틈은 무음 · 앞뒤 여백이 작음 (클립 길이가 맞음)
//   lines    스토리 1~5 (스토리 2 는 처형 · 거절 두 갈래)를 봇으로 끝까지 (?step): 녹음 줄마다 그 줄에서 정확히 한 번 시작 (대사칸 = 녹음 대사) · 목소리가 끝날 때까지
//            대사칸이 보이고 다음 줄은 클립 끝 + .25 초 뒤 (S.t) · lineEnd ≥ 클립 끝 · 끊김 · 소리 없이 지나감 없음 · 목소리 동안 음악 덕킹 (켬 → 끔)
//   real     실제 루프(requestAnimationFrame · G.tick)로 스토리 1 객실 대화: AudioContext 시계로 다음 줄이 클립이 끝난 뒤에 · 음성 버스에 실제 소리
//   stops    건너뛰기(#sk) · 빨리 감기(Space 누름) · 일시정지(멈춤 → 이어서) · 처음 화면 · 다시 하기 · 장 넘김 카드 · 크레딧 · 전사 → 목소리 끊김 ·
//            스토리 5 결말 슬로 모션(G.timeK < 1, 실제 G.tick) 중에도 재생 속도 1 · 끊기지 않음
//   mix      오프라인 렌더: 전체 볼륨 0 → 목소리 무음 · 음성 크기 .5 → -6 dB · 덕킹 = 음악 -5 dB · 무전(스토리 4 리옥선)은 저역이 빠짐 · 클리핑 없음
//   settings PC판 설정: '음성' 줄이 '소리 크기' 바로 다음 · 바꾸면 G.voice · 저장 · 새로고침 뒤 그대로 · 영어 'Voice' · 영어여도 한국어 목소리 (자막만 영어)
'use strict';
const { chromium } = require('playwright');
const { FLAGS } = require('./flags3'); // 엔진 3 SwiftShader 플래그 (SKW_BACKEND=gl → WebGL2)
// 1.06: 1.05 의 동작으로 고정 — ext=0 (확장 구간 끔) · diff=easy (쉬움 = 1.05 보통과 비트 단위로 같음 · 저장소를 읽지도 쓰지도 않음 · 새 손잡이 수류탄 · RPG · 제압 모두 꺼짐)
const X106 = 'ext=0&diff=easy';
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people.prepare&&G.mods.people.prepare();}`;
const COUNT = { 1: 36, 2: 11, 3: 19, 4: 16, 5: 26 };
const IGN = /CONTEXT_LOST|404|Failed to load|GPU 장치 잃음 \(자동화 브라우저라 무시\)/; // 자동화 브라우저(swiftshader)의 장치 잃음은 게임이 스스로 무시한다고 알림
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = k => !only.length || only.includes(k);
// 페이지 안: AudioContext 를 만들고 스프라이트 5개를 디코드 (끝날 때까지 기다림)
const DECODE = `G.sfx.init();for(const n of [1,2,3,4,5])G.voice.load(n);{const t0=performance.now();while(G.voice.busy&&performance.now()-t0<15000)await new Promise(r=>setTimeout(r,20));}`;

(async () => {
  const PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async (q, vp = { width: 960, height: 540 }) => {
    const p = await b.newPage({ viewport: vp }), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !IGN.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/source/dev.html?q=LOW&${X106}&mods=${MODS}${q}`, { waitUntil: 'domcontentloaded', timeout: 240000 }); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 }); return [p, logs];
  };

  // 1) 데이터 ↔ 대본
  if (want('data')) {
    const [p, logs] = await open('&step&lang=ko');
    const r = await p.evaluate(() => {
      const V = G.voice.V, o = { n: {}, bad: [], unv: [], over: [], bytes: 0, keys: Object.keys(G.voice.K).length, rows: 0, paren: [] };
      for (const n of [1, 2, 3, 4, 5]) {
        const SC = n === 1 ? G.STORY : G['story' + n].SC, T = V[n].t; o.n[n] = T.length; o.rows += T.length;
        o.bytes += atob(V[n].b).length;
        T.forEach(([k, s, d, w, x], j) => {
          const i = +k.split(':')[1], l = SC[i];
          if (k.split(':')[0] !== 's' + n || !l || l[0] !== w || l[1] !== x || /^[*#@!?>]$/.test(w)) o.bad.push([k, w, x, l && l[0], l && l[1]]);
          if (/[()]/.test(x)) o.paren.push(k);
          if (!(d > .25) || j && s < T[j - 1][1] + T[j - 1][2] + .1 || s + d > V[n].len) o.over.push(k);
        });
        SC.forEach((l, i) => { if (typeof l[0] === 'string' && typeof l[1] === 'string' && !/^[*#@!?>]$/.test(l[0]) && !G.voice.K['s' + n + ':' + i]) o.unv.push(['s' + n + ':' + i, l[0], l[1]]); });
      }
      return o;
    });
    say(JSON.stringify(r.n) === JSON.stringify(COUNT) && r.keys === 108 && r.rows === 108, `108 recorded lines, one key each: per story ${JSON.stringify(r.n)} · keys ${r.keys}`);
    say(!r.bad.length && !r.paren.length, `every key = that script line (same speaker · same text, a dialogue line — no narration, scene title or parenthesised action): bad ${JSON.stringify(r.bad.slice(0, 4))} · paren ${JSON.stringify(r.paren)}`);
    say(!r.unv.length, `every dialogue line has a clip (s5:50 spliced from the same actor's other takes): unrecorded ${JSON.stringify(r.unv)}`);
    say(!r.over.length, `clips in each sprite are in order with ≥ .1 s gaps and inside the sprite: ${JSON.stringify(r.over)}`);
    say(r.bytes > 1e6 && r.bytes < 2 * 1024 * 1024, `MP3 total ${r.bytes} B (${(r.bytes / 1048576).toFixed(2)} MiB, budget 2 MB)`);
    say(!logs.length, `no console errors ${JSON.stringify(logs.slice(0, 3))}`);
    await p.close();
  }

  // 2) 디코드 · 클립 경계
  if (want('decode')) {
    const [p, logs] = await open('&step&lang=ko');
    const r = await p.evaluate(`(async()=>{${DECODE}
      const o={dec:G.voice.D.dec,st:{},bad:[],lead:0,trail:0};
      for(const n of [1,2,3,4,5]){
        const B=G.voice.B[n];o.st[n]=B&&B.st;if(!B||!B.b)continue;const d=B.b.getChannelData(0),sr=B.b.sampleRate,sh=B.sh;
        const pk=(a,z)=>{let m=0;for(let i=Math.max(0,a*sr|0);i<Math.min(d.length,z*sr|0);i++)m=Math.max(m,Math.abs(d[i]));return m;};
        for(const [k,s,du] of G.voice.V[n].t){const a=s+sh,z=a+du;let f=-1,l=-1;for(let i=a*sr|0;i<z*sr;i++)if(Math.abs(d[i])>.01){if(f<0)f=i;l=i;}
          const x={k,pk:+pk(a,z).toFixed(3),pre:+pk(a-.1,a-.02).toFixed(4),post:+pk(z+.02,z+.1).toFixed(4),lead:+(f/sr-a).toFixed(3),trail:+(z-l/sr).toFixed(3)};
          o.lead=Math.max(o.lead,x.lead);o.trail=Math.max(o.trail,x.trail);
          if(!(x.pk>.1&&x.pre<.005&&x.post<.005&&x.lead>=0&&x.lead<=.25&&x.trail>=0&&x.trail<=.35))o.bad.push(x);}
      }
      return o;})()`);
    const V = await p.evaluate(() => Object.fromEntries([1, 2, 3, 4, 5].map(n => [n, G.voice.V[n].len])));
    const lenOK = [1, 2, 3, 4, 5].every(n => r.dec[n] && !r.dec[n].err && Math.abs(r.dec[n].len - V[n]) < .03 && Math.abs(r.dec[n].sh) < .02 && r.st[n] === 2);
    say(lenOK, `5 sprites decode in the browser (decodeAudioData), decoded length = data len, decoder offset < 20 ms: ${JSON.stringify(r.dec)}`);
    say(!r.bad.length, `every clip has sound inside [start, start+len], silence in the gaps around it, edge margins lead ≤ ${r.lead} s · trail ≤ ${r.trail} s: ${JSON.stringify(r.bad.slice(0, 4))}`);
    say(!logs.length, `no console errors ${JSON.stringify(logs.slice(0, 3))}`);
    await p.close();
  }

  // 3) 스토리마다 줄 하나에 클립 하나 (봇 · ?step)
  if (want('lines')) {
    for (const [n, ch] of [[1], [2, 'execute'], [2, 'refuse'], [3], [4], [5]]) {
      const [p, logs] = await open('&step&lang=ko');
      const r = await p.evaluate(`(async()=>{${DECODE}
        const n=${n},ch=${JSON.stringify(ch || '')},V=G.voice,D=V.D,K=V.K,dl=document.getElementById('dl'),log=[],duck=[],vis=[];let retry=0,lastT=-1,i=0;
        const sv=V.say;V.say=(k,s,S,fx)=>{const t=S.t,d=sv.call(V,k,s,S,fx);if(K[k])log.push({k,t,d,le:S.lineEnd,nx:S.nx,dl:dl.textContent,op:dl.style.opacity,fx:!!fx,on:V.on});return d;};
        const dk=G.sfx.duck;G.sfx.duck=v=>{duck.push(v);return dk(v);};
        if(n===2)G.story2.botChoice=ch;
        if(n===1)G.story.start();else G.story.begin(n);
        const M=n===1?null:G['story'+n],S=n===1?G.story.S:M.S;if(M)M.bot=true;
        for(;i<40000;i++){
          if(n===1&&G.fps.on)G.fps.bot=true;
          ${STEP}
          if(i%60===0)await null;
          if(S.t<lastT)retry++;lastT=S.t;
          const c=V.cur;if(c&&S.t<c.st+c.d-1e-6&&(dl.style.opacity!=='1'||!dl.textContent.endsWith(K[c.k].s))&&vis.length<10)vis.push({k:c.k,t:+S.t.toFixed(2),op:dl.style.opacity,dl:dl.textContent.slice(0,30)});
          if(n===1?(S.beat==='end'&&!G.fps.on):(S.beat==='end'||!M.on))break;
          if(G.story.TR.n)break;
        }
        const SC=n===1?G.STORY:M.SC,at=b=>SC.findIndex(l=>l[0]==='@'&&l[1]===b);let ex=[-1,-1];
        if(n===2){const a=at(ch==='execute'?'refuse':'execute');let z=SC.findIndex((l,j)=>j>a&&l[0]==='@');if(z<0)z=SC.length;ex=[a,z];}
        const wantK=Object.keys(K).filter(k=>k.startsWith('s'+n+':')&&!(+k.split(':')[1]>=ex[0]&&+k.split(':')[1]<ex[1])).sort((a,b)=>+a.split(':')[1]- +b.split(':')[1]);
        return {i,beat:S.beat,retry,log,duck,vis,want:wantK,start:D.start.slice(),said:D.said.slice(),miss:D.miss.slice(),cut:D.cut.slice(),end:D.end.length,errs:G.errors.slice(0,4)};
      })()`);
      const tag = `story ${n}${ch ? ' ' + ch : ''}`;
      const L = r.log, seq = L.map(x => x.k);
      // 줄 사이: 다음 녹음 줄은 앞 클립 끝 + .25 초 뒤 (다시 하기로 S.t 가 뒤로 간 곳은 빼고) · lineEnd · nx 가 클립 끝을 덮음
      const gap = [], cover = [];
      for (let j = 0; j < L.length; j++) {
        const x = L[j]; if (!(x.le >= x.t + x.d - 1e-6 && x.nx >= x.t + x.d + .25 - 1e-6 && x.d > 0)) cover.push(x.k);
        if (j && L[j].t >= L[j - 1].t && L[j].t < L[j - 1].t + L[j - 1].d + .25 - 1e-6) gap.push([L[j - 1].k, L[j].k, +(L[j].t - L[j - 1].t).toFixed(2), L[j - 1].d]);
      }
      const once = !r.retry ? JSON.stringify(seq) === JSON.stringify(r.want) : r.want.every(k => seq.includes(k));
      say(once && r.start.length === r.said.length && JSON.stringify(r.start) === JSON.stringify(r.said) && !r.miss.length && r.want.length === (n === 2 ? (ch === 'refuse' ? 10 : 9) : COUNT[n]),
        `${tag}: each recorded line starts its clip exactly once, at that line (${seq.length} clips, expected ${r.want.length}${r.retry ? ` · ${r.retry} retries` : ''}) · silent misses ${r.miss.length}${once ? '' : ' · got ' + JSON.stringify(seq.slice(0, 8)) + ' want ' + JSON.stringify(r.want.slice(0, 8))}`);
      const textOK = await p.evaluate(L => L.every(x => x.dl.endsWith(G.voice.K[x.k].s) && x.dl.startsWith(G.voice.K[x.k].w) && x.op === '1'), L);
      say(textOK && !r.vis.length, `${tag}: the dialogue box shows that line (speaker + text) when its clip starts and stays up until the clip ends: ${JSON.stringify(r.vis.slice(0, 3))}`);
      say(!gap.length && !cover.length, `${tag}: next recorded line ≥ clip end + .25 s (story clock), lineEnd ≥ clip end, nx ≥ clip end + .25 s: gaps ${JSON.stringify(gap.slice(0, 3))} · cover ${JSON.stringify(cover.slice(0, 3))}`);
      const cutOK = !r.cut.length || r.retry && r.cut.every(c => c[1] === 'retry' || c[1] === 'dead');
      say(cutOK && r.end + r.cut.length === r.start.length, `${tag}: no clip cut before its end (${r.end} ended · cut ${JSON.stringify(r.cut.slice(0, 4))})`);
      const dk = r.duck, dOK = dk.length >= 2 * L.length && dk.every((v, j) => v === (j % 2 ? 0 : 1)) && dk[dk.length - 1] === 0;
      say(dOK, `${tag}: music · ambience duck on while each clip plays and back after (${dk.length} switches)`);
      if (n === 4) { const rd = L.filter(x => x.fx).map(x => x.k), ok = L.every(x => x.fx === x.dl.startsWith('리옥선')); say(ok && rd.length === 6, `story 4: Ri Ok-seon's 6 radio lines play through the radio filter: ${JSON.stringify(rd)}`); }
      say(!r.errs.length && !logs.length, `${tag}: no errors (steps ${r.i}, beat ${r.beat}) ${JSON.stringify(r.errs)} ${JSON.stringify(logs.slice(0, 3))}`);
      await p.close();
    }
  }

  // 4) 실제 루프: AudioContext 시계로 다음 줄이 클립 끝 뒤 · 음성 버스에 소리
  if (want('real')) {
    // 엔진 3: SwiftShader 에서 객실 한 프레임 ≈ 1–2 초 (G-VIS s1cabin) → 실제 루프 1 fps · 대화 시계(프레임당 .05 초 상한)가 실제 시간의 1/20 → 6줄이 90초 안에 오지 않고 '늦지 않음' 도 공짜로 통과
    //   → 장면만 숨기고(G.scene.visible = false · 작은 창) 실제 루프(requestAnimationFrame · G.tick · 후처리 · 소리)는 그대로 — 대화 시계가 실제 시간을 따라가야 이 시험이 뜻이 있음 (fps ≥ 15 도 확인)
    const [p, logs] = await open('&lang=ko', { width: 320, height: 180 });
    const r = await p.evaluate(`(async()=>{${DECODE}
      const V=G.voice,ac=G.sfx.ctx(),an=new AnalyserNode(ac,{fftSize:1024}),buf=new Float32Array(1024);G.sfx.vbus().connect(an);
      const log=[],lv={},fr=[];const sv=V.say;
      V.say=(k,s,S,fx)=>{const a=ac.currentTime,d=sv.call(V,k,s,S,fx),c=V.cur;log.push({k,a:+a.toFixed(3),d,at:c&&c.k===k&&c.at!=null?+c.at.toFixed(3):null,rec:!!V.K[k]});return d;};
      G.story.start();G.story.go('talk');G.scene.visible=false;const t0=performance.now();let f0=G.frame;
      await new Promise(res=>{const loop=()=>{an.getFloatTimeDomainData(buf);let m=0;for(const x of buf)m=Math.max(m,Math.abs(x));const c=V.cur;
        if(c&&c.at!=null&&ac.currentTime>c.at+.15&&ac.currentTime<c.at+c.d-.1)lv[c.k]=Math.max(lv[c.k]||0,m);
        if(log.filter(x=>x.rec).length>=6||performance.now()-t0>90000)return res();requestAnimationFrame(loop);};requestAnimationFrame(loop);});
      return {log,lv,fps:+((G.frame-f0)/((performance.now()-t0)/1000)).toFixed(1),state:ac.state,cut:V.D.cut.slice(),miss:V.D.miss.slice(),errs:G.errors.slice(0,4)};})()`);
    const L = r.log, late = [];
    for (let j = 1; j < L.length; j++) if (L[j - 1].rec && L[j - 1].at != null && L[j].a < L[j - 1].at + L[j - 1].d) late.push([L[j - 1].k, L[j].k, +(L[j].a - L[j - 1].at - L[j - 1].d).toFixed(3)]);
    const rec = L.filter(x => x.rec), loud = rec.slice(0, -1).filter(x => (r.lv[x.k] || 0) > .02);
    say(rec.length >= 6 && r.fps >= 15 && rec.every(x => x.at != null) && !late.length && !r.cut.length && !r.miss.length && r.state === 'running',
      `real loop (${r.fps} fps): ${rec.length} clips started on time, the next line came only after each clip ended (AudioContext clock): ${JSON.stringify(L.map(x => [x.k, x.a, x.at, x.d]).slice(0, 7))} · early ${JSON.stringify(late)}`);
    say(loud.length === rec.length - 1, `voice bus carries sound while each clip plays: peaks ${JSON.stringify(r.lv)}`);
    say(!r.errs.length && !logs.length, `real loop: no errors ${JSON.stringify(r.errs)} ${JSON.stringify(logs.slice(0, 3))}`);
    await p.close();
  }

  // 5) 끊김 · 일시정지 · 슬로 모션
  if (want('stops')) {
    const [p, logs] = await open('&step&lang=ko&desktop');
    // 목소리가 날 때까지 진행 (?step) → f() → 한 프레임 → 마지막 끊김 까닭
    // (스프라이트는 스토리마다 그때 디코드 — 실제 루프처럼 디코드 중에는 이벤트 루프에 양보)
    const UNTIL = `const sleep=ms=>new Promise(r=>setTimeout(r,ms));const until=async()=>{for(let i=0;i<4000&&!G.voice.on;i++){if(G.voice.busy){await sleep(10);i--;continue;}${STEP}}return G.voice.on;};
      const last=()=>{const c=G.voice.D.cut;return c.length?c[c.length-1]:['',''];};`;
    const r = await p.evaluate(`(async()=>{${DECODE}${UNTIL}
      const o={},V=G.voice,ac=G.sfx.ctx(),an=new AnalyserNode(ac,{fftSize:1024}),buf=new Float32Array(1024);G.sfx.vbus().connect(an);
      const lvl=async ms=>{await new Promise(r=>setTimeout(r,ms));an.getFloatTimeDomainData(buf);let m=0;for(const x of buf)m=Math.max(m,Math.abs(x));return +m.toFixed(4);};
      // 목소리가 날 때까지 진행 → (실제 시간 .3 초 — 클립 한가운데) → f() → 몇 프레임 → 끊긴 클립 · 까닭 · 지금 클립 · .25 초 뒤 음성 버스
      const one=async(name,f,step=1)=>{const k=(await until())&&V.cur.k;await sleep(300);f();for(let i=0;i<step;i++){${STEP}}const c=V.cur,l=last();o[name]={k,cutK:l[0],why:l[1],now:c?c.k:null,on:V.on,lv:await lvl(250)};};
      G.story.start();G.story.go('talk');
      await one('skip',()=>document.getElementById('sk').click());
      await one('hurry',()=>{G.keys.Space=true;},2);G.keys.Space=false;
      // 일시정지: update 훅이 멈추므로 prepare 에서 (실제 G.tick 과 같음) → 풀면 멈춘 자리부터
      {await until();const k=V.cur.k,lv0=await lvl(500);G.desktop.pause();G.mods.voice.prepare();const c1=V.cur,lv1=await lvl(250);G.desktop.resume();${STEP}const c2=V.cur,lv2=await lvl(80);
        o.pause={k,lv0,paused:c1&&c1.p,off:c1&&+c1.off.toFixed(2),lv1,resumed:c2&&!c2.p&&V.on,at:c2&&c2.at!=null&&+(ac.currentTime-c2.at).toFixed(2),lv2,n:[V.D.pause,V.D.resume]};}
      await one('home',()=>G.desktop.toTitle());
      G.story.start();G.story.go('talk');
      await one('card',()=>G.story.go('end'));
      G.story.title();G.story.begin(2);G.story2.bot=true;
      await one('retry',()=>G.story2.go('square'));
      G.story.title();G.story.begin(3);G.story3.bot=true;
      await one('dead',()=>{G.story3.S.dead=1;});
      G.story.title();G.story.begin(5);G.story5.go('final');
      await one('credits',()=>G.credits.play({from:'s5'}));
      G.credits.stop();G.story.title();
      o.errs=G.errors.slice(0,4);return o;})()`);
    const W = { skip: 'skip', hurry: 'hurry', home: 'title', card: 'card', retry: 'retry', dead: 'dead', credits: 'credits' };
    for (const [k, why] of Object.entries(W)) {
      const x = r[k], ok = !!x && !!x.k && x.cutK === x.k && x.why === why && (k === 'skip' ? x.now !== x.k : !x.now && !x.on && x.lv < .002); // 건너뛰기: 다음 줄이 바로 시작 (그 줄의 목소리)
      say(ok, `${k}: the playing clip stops (${x && x.k} → '${x && x.why}'${k === 'skip' ? `, next line ${x && x.now} starts` : `, voice bus ${x && x.lv}`})`);
    }
    const P = r.pause;
    say(P && P.lv0 > .01 && P.paused === 1 && P.off > .1 && P.lv1 < .002 && P.resumed && Math.abs(P.at - P.off) < .25 && P.lv2 > .005 && P.n[0] === 1 && P.n[1] === 1,
      `pause: clip stops in place (${P && P.k} at ${P && P.off} s, bus ${P && P.lv0} → ${P && P.lv1}) and resumes from there on unpause (bus ${P && P.lv2}): ${JSON.stringify(P)}`);
    // 슬로 모션: 실제 G.tick (rawDt · timeK) — 스토리 5 결말 리옥선 '두개골을 으스러주마!!!'
    const s = await p.evaluate(`(async()=>{const V=G.voice,o={tk:1,rate:[],k:null,cut0:V.D.cut.length,end0:V.D.end.length};G.story.begin(5);G.story5.go('final');
      for(let i=0;i<900;i++){G.tick(1/30);if(i%5===0)await null;const c=V.cur;if(c){o.k=c.k;o.tk=Math.min(o.tk,G.timeK);c.rate!=null&&o.rate.push(c.rate);}else if(o.k)break;}
      o.cut=V.D.cut.slice(o.cut0);o.end=V.D.end.slice(o.end0);o.errs=G.errors.slice(0,4);G.story.title();return o;})()`);
    say(s.k === 's5:62' && s.tk < .5 && s.rate.length > 5 && s.rate.every(x => x === 1) && !s.cut.length && s.end.includes('s5:62'),
      `slow motion (G.timeK ${s.tk}): '${s.k}' plays at rate 1 to its end, not cut (${s.rate.length} frames · cut ${JSON.stringify(s.cut)})`);
    // 위 슬로 모션 루프는 G.tick(그리기 포함)을 쉬지 않고 부름 (await null = 마이크로태스크뿐 · 끝은 스토리 시계라 실제 시간과 무관) → 0.4초 만에 프레임 ~170개가 GPU(swiftshader)
    // 큐에 쌓이고, 그걸 그리는 데 부하에 따라 1~5분. 페이지를 닫아도 GPU 프로세스는 그 일을 계속해서 다음 페이지('mix')의 goto 가 load 에서 멈춤 (120초 초과로 실패하던 까닭)
    // → 닫기 전에 GPU 큐가 빌 때까지 기다림 (최대 600초 · 걸린 시간을 적음) · 엔진 3: G.R.backend (WebGPU device.queue · WebGL2 gl.finish) — 옛 엔진의 G.dev 는 없음
    const td = Date.now(), drained = await Promise.race([p.evaluate(async () => { const b = G.R && G.R.backend; if (b && b.device) await b.device.queue.onSubmittedWorkDone(); else if (b && b.gl) b.gl.finish(); return 1; }), new Promise(res => setTimeout(() => res(0), 600000))]);
    say(!r.errs.length && !s.errs.length && !logs.length, `stops: no errors ${JSON.stringify(r.errs.concat(s.errs))} ${JSON.stringify(logs.slice(0, 3))} (GPU queue ${drained ? 'drained' : 'NOT drained'} in ${((Date.now() - td) / 1000).toFixed(1)} s before closing)`);
    await p.close();
  }

  // 6) 오프라인 렌더: 볼륨 · 덕킹 · 무전
  if (want('mix')) {
    const [p, logs] = await open('&step&lang=ko');
    const r = await p.evaluate(`(async()=>{${DECODE}
      const sr=48000,T=3;
      const ren=async f=>{const oc=new OfflineAudioContext(1,sr*T,sr);G.sfx.use(oc);f();const b=await oc.startRendering();return b.getChannelData(0);};
      const rms=(d,a,z)=>{let s=0,n=0;for(let i=a*sr|0;i<Math.min(d.length,z*sr|0);i++){s+=d[i]*d[i];n++;}return Math.sqrt(s/n);};
      const pk=d=>d.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
      // 대역 에너지: 렌더한 소리를 다시 4단 필터(48 dB/oct)에 통과시켜 (오프라인) — [[종류, Hz], …]
      const band=async(d,F)=>{const oc=new OfflineAudioContext(1,d.length,sr),bf=oc.createBuffer(1,d.length,sr);bf.copyToChannel(d,0);let n=new AudioBufferSourceNode(oc,{buffer:bf});const s=n;
        for(const [type,f] of F)for(let j=0;j<4;j++)n=n.connect(new BiquadFilterNode(oc,{type,frequency:f,Q:.7}));n.connect(oc.destination);s.start();const o=(await oc.startRendering()).getChannelData(0);
        let a=0;for(let i=0;i<d.length;i++)a+=o[i]*o[i];return a;};
      const o={};
      const v1=await ren(()=>{G.voice.volume(1);G.voice.play('s1:8');});o.v1=rms(v1,.3,2.5);o.pk=pk(v1);
      o.m0=rms(await ren(()=>{G.sfx.volume(0);G.voice.play('s1:8');}),.3,2.5);
      o.vh=rms(await ren(()=>{G.voice.volume(.5);G.voice.play('s1:8');}),.3,2.5);G.voice.volume(1);
      o.c0=rms(await ren(()=>{G.sfx.music('combat',.001);G.sfx.tick(0,T);}),.5,2.9);
      o.c1=rms(await ren(()=>{G.sfx.music('combat',.001);G.sfx.tick(0,T);G.sfx.duck(1);}),.5,2.9);
      const rd=await ren(()=>G.voice.play('s4:24',1)),dry=await ren(()=>G.voice.play('s4:24'));o.pkR=pk(rd);o.rR=rms(rd,.1,2.5);o.rD=rms(dry,.1,2.5);
      // 가운데(900 Hz ~ 2 kHz) 대비 저역(< 200 Hz) · 고역(> 5 kHz)이 마른 목소리보다 얼마나 줄었나 (dB)
      const rel=async(F)=>10*Math.log10((await band(rd,F)/await band(rd,[['highpass',900],['lowpass',2000]]))/(await band(dry,F)/await band(dry,[['highpass',900],['lowpass',2000]])));
      o.lo=+(await rel([['lowpass',200]])).toFixed(1);o.hi=+(await rel([['highpass',5000]])).toFixed(1);
      o.errs=G.errors.slice(0,4);return o;})()`);
    const db = x => +(20 * Math.log10(x)).toFixed(2);
    say(r.v1 > .02 && r.m0 < 1e-4 && Math.abs(db(r.vh / r.v1) + 6.02) < .5 && r.pk < 1, `master volume applies to the voice (volume 0 → rms ${r.m0.toExponential(1)}), voice slider .5 → ${db(r.vh / r.v1)} dB, peak ${r.pk.toFixed(3)} (rms ${db(r.v1)} dBFS)`);
    say(Math.abs(db(r.c1 / r.c0) + 5) < 1.5, `duck: music ${db(r.c1 / r.c0)} dB while a voice plays`);
    say(r.lo < -12 && r.hi < -12 && r.pkR < 1 && Math.abs(db(r.rR / r.rD)) < 3,
      `radio voice (story 4 Ri Ok-seon, band-limited): below 200 Hz ${r.lo} dB · above 5 kHz ${r.hi} dB relative to dry (against 0.9–2 kHz), level ${db(r.rR / r.rD)} dB vs dry, peak ${r.pkR.toFixed(3)}`);
    say(!r.errs.length && !logs.length, `mix: no errors ${JSON.stringify(r.errs)} ${JSON.stringify(logs.slice(0, 3))}`);
    await p.close();
  }

  // 7) 설정 '음성' · 영어
  if (want('settings')) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !IGN.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    const go = async q => { await p.goto(`http://localhost:${PORT}/source/dev.html?q=LOW&step&desktop&${X106}&mods=${MODS}${q}`, { waitUntil: 'domcontentloaded', timeout: 240000 }); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 }); };
    await go('&lang=ko');
    const a = await p.evaluate(() => {
      G.desktop.settings('title'); const row = document.querySelector('#dk [data-k=voice]'), lab = row && row.previousElementSibling, prev = lab && lab.previousElementSibling;
      const o = { label: lab && lab.textContent, prev: prev && prev.dataset.k, out0: row && row.querySelector('output').textContent, vol0: G.voice.vol };
      const inp = row.querySelector('input'); inp.value = 40; inp.dispatchEvent(new Event('input', { bubbles: true }));
      o.vol = G.voice.vol; o.out = row.querySelector('output').textContent; o.ls = JSON.parse(localStorage.getItem('skw-desktop-settings') || '{}').voice; G.desktop.back(); return o;
    });
    say(a.label === '음성' && a.prev === 'vol' && a.out0 === '100 %' && a.vol0 === 1 && a.vol === .4 && a.out === '40 %' && a.ls === .4, `settings row '음성' right after '소리 크기', 100 % by default; slider 40 → G.voice ${a.vol}, saved ${a.ls}: ${JSON.stringify(a)}`);
    await go('&lang=ko');
    const b2 = await p.evaluate(() => { G.desktop.settings('title'); const row = document.querySelector('#dk [data-k=voice]'), o = { vol: G.voice.vol, inp: row.querySelector('input').value, out: row.querySelector('output').textContent }; G.desktop.back(); return o; });
    say(b2.vol === .4 && b2.inp === '40' && b2.out === '40 %', `voice volume persists across a reload like the other settings: ${JSON.stringify(b2)}`);
    await go('&lang=en');
    const e = await p.evaluate(`(async()=>{G.desktop.settings('title');const lab=document.querySelector('#dk [data-k=voice]').previousElementSibling.textContent;G.desktop.back();
      ${DECODE}G.story.start();G.story.go('talk');let i=0;for(;i<4000&&!G.voice.on;i++){${STEP}}const c=G.voice.cur;await new Promise(r=>setTimeout(r,50));const dl=document.getElementById('dl').textContent;// 사전은 글자가 바뀐 뒤 (MutationObserver)
      const o={lab,k:c&&c.k,ko:c&&G.voice.K[c.k].s,dl,hangul:/[가-힣]/.test(dl),lang:G.lang};
      const inp=document.querySelector('#dk [data-k=voice] input');inp.value=100;inp.dispatchEvent(new Event('input',{bubbles:true}));G.story.title();o.errs=G.errors.slice(0,4);return o;})()`);
    say(e.lab === 'Voice' && e.lang === 'en' && e.k && /[가-힣]/.test(e.ko) && e.dl && !e.hangul, `English: row label '${e.lab}', the Korean recording plays ('${e.k}' ${e.ko}) under the English subtitle '${e.dl}'`);
    say(!e.errs.length && !logs.length, `settings: no errors ${JSON.stringify(e.errs)} ${JSON.stringify(logs.slice(0, 3))}`);
    await ctx.close();
  }

  await b.close();
  console.log(bad ? `\n${bad} FAIL` : '\nALL PASS');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
