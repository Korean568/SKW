// 스토리 1 확장 검증 (1.06 · WP-B) — node verify_s1.js [segs | cp | knobs | ext0 | en | fend] (인자 없으면 전부) · NODE_PATH 에 playwright
// segs: 구간이 이어짐 (전투 → '1차 공격 격퇴' → 꼬리 → '꼬리 동체 확보' → 사수 → 승리 → 끝 카드(장 넘김) '증원 북한군 n / 96')
//       · go('tail') · go('defend') = 대본 끝(HOLD)에서 바로 전투 — 봇이 1500 걸음 동안 처치 · 대사 없음 (#dl 0 · G.voice.say 0) · 오류 없음
// cp:   체크포인트 — onSeg 가 메모리 체크포인트(G.story.cpm)를 남김 (꼬리 · 사수 · 공격 4) · 이어하기 start({beat,d}) = 그 자리 · 예비 방탄판 없이 전사 → 체크포인트부터 (stop 없이)
// ext0: ?ext=0 = 1.05 흐름 (꼬리 · 사수 없음: go('tail') = 전투 · 50명 = 승리 · 끝 카드에 '증원' 없음)
// en:   영어: 목표 줄 · 배너 (G.i18n)
// fend: 1.06 핫픽스 — 보통 · 어려움의 50명 전투가 끝까지 감 (봇 · 무적 · 씨앗을 정한 Math.random): 예전에는 흙더미 뒤 RPG 사수(로켓 3발 그대로)가 기내의 플레이어를
//       끝내 못 보고 영원히 버텨 48~49명에서 멈춤 (캠페인 시험 보통 &ext=0 · 이 씨앗들은 고치기 전 600초 안에 못 끝냄) → 20초 못 보면 들어옴 (X.rpg.blind) + 전투에도 남은 적 몰이 (쉬움 제외)
//       + X.rpg.blind 를 끈 판: 그래도 남은 적 몰이(G.story.straggle — 20초 돌진)로 끝남 · 90초 강제 처치 없이 (돌진한 적이 동체 밖 벽에 붙어 머리만 한쪽으로 보이는 자리에 서 버리지 않음 — 플레이어도 가슴을 봐야 멈춤)
// knobs: 보통 · 어려움 (봇 · 피해 있음 · 전사하면 부활): 전투 · 꼬리 · 사수에서 RPG 사수(AK 없음) · 수류탄 · 오류 없음 / 쉬움: RPG · 수류탄 · 측면 · 제압 · 돌진 = 없음
//        + 봇 없이 가만히 선 플레이어(무적): 꼬리 구간의 RPG 사수가 무릎 자세로 겨눈 뒤(X.rpg.wind × G.diff.re) 로켓을 쏨 — 봇은 RPG 사수를 먼저 쏘므로
//          봇 전투의 로켓 수는 운에 달림 (겨누는 중에 죽으면 0) → 로켓 검사는 여기서 (쉬움: 꼬리 수비도 AK → 사수 · 로켓 0)
//        (쉬움 전투가 1.05 와 비트 단위로 같은지는 Math.random 순서 비교가 필요 — 기준 트리가 있어야 해서 여기서는 하지 않음 · A2 verify_diff same)
const { chromium } = require('playwright');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];
const STEP = `{const dt=.05;G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);G.mods.people&&G.mods.people.prepare&&G.mods.people.prepare();}`;
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k);
const N = +(process.argv.find(a => a.startsWith('--n=')) || '--n=1500').slice(4);// 봇 걸음 수 (구간마다)
// fend: 페이지 스크립트보다 먼저 감싼 Math.random (모듈이 읽어 두는 R=Math.random) — __seed(v) 로 씨앗 (verify_diff 와 같은 식)
const RNG = `(()=>{let s=1;const nx=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};window.__seed=v=>{s=v|0;};Math.random=nx;})()`;
const LIB = `const step=n=>{for(let i=0;i<n;i++)${STEP}};const $=id=>document.getElementById(id);const F=G.fps,ST=G.story.S;
  const vs=[];if(G.voice&&!G.voice.__w){const o=G.voice.say;G.voice.say=function(){vs.push([...arguments].slice(0,1));return o.apply(this,arguments);};G.voice.__w=vs;}
  const HOLD=G.STORY.findIndex(l=>l[0]==='!'&&l[1]==='hold'),tick=()=>new Promise(r=>setTimeout(r,0));// tick: i18n MutationObserver 가 글자를 바꿀 틈
  const st=()=>({hold:HOLD,on:F.on,seg:F.seg,beat:ST.beat,i:ST.i,k:F.S.kills,tot:F.S.total,wave:F.S.wave,dead:F.S.dead,ct:$('ct')&&$('ct').textContent,fe:$('fe')&&$('fe').textContent});`;

(async () => {
  const t0 = Date.now();
  const PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async (q = '', init) => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }), logs = [];
    if (init) await p.addInitScript(init);
    p.on('console', m => m.type() === 'error' && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200)));
    p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&mods=all${/lang=/.test(q) ? '' : '&lang=ko'}${q}`);
    await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 240000 });
    await p.evaluate(`(()=>{for(let i=0;i<3;i++)${STEP}})()`);
    return [p, logs];
  };
  const ev = (p, body) => p.evaluate(`(async()=>{${LIB}${body}})()`);
  const J = o => JSON.stringify(o);

  if (want('segs') || want('cp')) {
    const [p, logs] = await open('&god');
    if (want('segs')) {
      // 1) 흐름 (시험 훅 segWin = 지금 구간을 끝냄): 전투 → 꼬리 → 사수 → 승리 → 끝 카드
      const r = await ev(p, `const o={};G.story.go('fight');step(12);o.a=st();
        F.segWin();step(6);o.b=st();o.cpB=G.story.cpm;
        F.segWin();step(6);o.c=st();o.cpC=G.story.cpm;
        F.segWin();step(2);o.d=st();step(80);o.e={beat:ST.beat,on:F.on,end:$('end').style.display,txt:$('end').textContent};
        o.errs=G.errors.slice();G.story.title();step(2);return o;`);
      say(r.a.on && r.a.seg === 'fight' && r.a.beat === 'fight' && r.a.tot === 50 && /북한군 0 \/ 50북한군을 제압하라/.test(r.a.ct),
        'segs: go(fight) = 1.05 fight (seg fight · 50 · objective line unchanged): ' + J(r.a));
      say(r.b.on && r.b.seg === 'tail' && r.b.beat === 'tail' && r.b.tot === 20 && r.b.k === 0 && /1차 공격 격퇴/.test(r.b.fe) && /꼬리 동체를 되찾아라/.test(r.b.ct) && r.cpB && r.cpB.beat === 'tail' && r.cpB.d.k === 0,
        'segs: 50 kills → banner 1차 공격 격퇴 → tail (20) · beat tail · checkpoint tail: ' + J([r.b, r.cpB && { beat: r.cpB.beat, k: r.cpB.d.k }]));
      say(r.c.on && r.c.seg === 'defend' && r.c.beat === 'defend' && r.c.tot === 76 && /꼬리 동체 확보/.test(r.c.fe) && /추락 현장으로 복귀|공격 1\/5/.test(r.c.ct) && r.cpC && r.cpC.beat === 'defend',
        'segs: tail done → banner 꼬리 동체 확보 → defend (76 · return to the crash site, or wave 1 at once when already in the front cabin) · checkpoint defend: ' + J([r.c, r.cpC && r.cpC.beat]));
      say(r.d.on && /북한군 제압 완료/.test(r.d.fe) && r.e.beat === 'end' && !r.e.on && r.e.end === 'grid' && /스토리 1 — 끝/.test(r.e.txt) && /사살한 북한군 50 \/ 50/.test(r.e.txt) && /증원 북한군 96 \/ 96/.test(r.e.txt) && /다음 이야기/.test(r.e.txt) && !r.errs.length,
        'segs: hand-back — defend done → finish → end() → chapter card (KPA killed 50/50 · reinforcements 96/96 · next story): ' + J([r.d.fe, r.e, r.errs]));

      // 2) 봇: go('tail') · go('defend') — 대본 끝에서 바로 (대사 다시 없음) · 처치가 늘어남
      for (const sgN of ['tail', 'defend']) {
        const t1 = Date.now();
        const q = await ev(p, `const o={};G.story.go('${sgN}');F.bot=true;vs.length=0;step(2);o.a=st();o.hold=G.STORY[ST.i-1];
          let ph=[],n=0;const K=()=>F.D.seg['${sgN}']?F.D.seg['${sgN}'].kills:0;
          for(;n<${N};n++){${STEP};if(n%250===0)ph.push([F.seg,F.S.kills,F.S.wave,+F.pl.p[0].toFixed(1),+F.pl.p[2].toFixed(1)]);}
          o.k=K();o.b=st();o.dl=getComputedStyle($('dl')).opacity;
          // 넘겨주기 (critique #7): 봇이 끝까지 — 꼬리 → 사수 구간 · 사수 → 승리 → end() → 장 넘김 카드 (최대 ${N * 8} 걸음 — 남은 적 몰이 90초 포함)
          const done=()=>'${sgN}'==='tail'?F.seg!=='tail':ST.beat==='end';
          for(;n<${N * 8}&&!done();n++){${STEP};if(n%500===0)ph.push([F.seg,F.S.kills,F.S.wave,+F.pl.p[0].toFixed(1),+F.pl.p[2].toFixed(1)]);}
          o.n=n;o.done=done();o.c=st();o.endT=$('end').style.display==='grid'?$('end').textContent.slice(0,60):'';
          o.ph=ph;o.ds=JSON.parse(JSON.stringify(F.D.seg));o.vs=vs.length;o.ht=F.D.ht;
          o.errs=G.errors.slice();F.bot=false;G.story.title();step(2);return o;`);
        say(q.a.on && q.a.seg === sgN && q.a.beat === sgN && q.a.i === q.a.hold + 1 && J(q.hold) === '["!","hold",0]' && q.k > 0 && q.dl === '0' && q.vs === 0 && !q.errs.length,
          `segs: go(${sgN}) starts at the script's end (hold · no lines replayed) · bot ${N} steps → ${sgN} kills ${q.k} · no dialogue (#dl 0 · voice.say 0): ` + J({ a: q.a, b: q.b, errs: q.errs }));
        say(q.done && (sgN === 'tail' ? q.c.seg === 'defend' && q.c.beat === 'defend' : /증원 북한군/.test(q.endT)) && q.vs === 0 && !q.errs.length,
          `segs: bot hands back — ${sgN === 'tail' ? 'tail → defend' : 'defend → finish → end → chapter card'} in ${q.n} steps (${(q.n * .05 / 60).toFixed(1)} game-min · ${((Date.now() - t1) / 1000).toFixed(0)}s wall): ` + J({ c: q.c, endT: q.endT, seg: q.ds, ph: q.ph }));
      }
    }
    if (want('cp')) {
      // 3) 이어하기 start({beat,d}) · 사수 공격 4 · 전투 25 · 전사 → 체크포인트부터 다시 (stop 없이 · 구간 그대로)
      const r = await ev(p, `const o={};
        G.story.title();G.story.start({beat:'defend',d:{seg:'defend',k:4}});step(3);o.d4=st();o.ph=F.ck();
        G.story.title();G.story.start({beat:'fight',d:{seg:'fight',k:1,kills:30}});step(3);o.f1=st();
        G.story.title();G.story.start({beat:'fight',d:{k:0}});step(12);o.f0=st();
        G.story.title();G.story.start({beat:'tail',d:{seg:'tail',k:0,kills:0,kit:{junk:1}}});step(30);o.t0=st();
        F.S.spare=0;F.die();step(30);o.card=$('fd').style.display;o.cardT=$('fd').textContent;F.revive();step(2);o.rt=st();o.rtOn=F.on;
        G.story.title();G.story.start({beat:'nope',d:{}});step(2);o.bad={beat:ST.beat,on:F.on};
        o.errs=G.errors.slice();G.story.title();step(2);return o;`);
      say(r.d4.on && r.d4.seg === 'defend' && r.d4.beat === 'defend' && r.d4.k === 40 && r.d4.i === r.d4.hold + 1,
        'cp: resume defend k4 → break before wave 4 (kills 40 = waves 1–3): ' + J(r.d4));
      say(r.f1.on && r.f1.seg === 'fight' && r.f1.k === 30 && r.f1.i === r.f1.hold + 1, 'cp: resume fight k1 → 30 kills kept, starts at the script end (no battle-cry replay): ' + J(r.f1));
      say(r.f0.on && r.f0.seg === 'fight' && r.f0.k === 0 && r.f0.i <= r.f0.hold, 'cp: resume fight k0 → 1.05 path (go fight): ' + J(r.f0));
      say(r.t0.on && r.t0.seg === 'tail' && r.card === 'grid' && /다시 하기/.test(r.cardT) && /체크포인트부터 다시/.test(r.cardT), 'cp: resume tail · no spare plates → death card: ' + J([r.t0, r.card, r.cardT]));
      say(r.rtOn && r.rt.seg === 'tail' && !r.rt.dead && r.rt.k === 0, 'cp: retry → restarts the tail checkpoint in-module (no stop): ' + J(r.rt));
      say(r.bad.beat === 'cruise' && !r.bad.on && !r.errs.length, 'cp: unknown beat → story from the start · no errors: ' + J([r.bad, r.errs]));
    }
    say(!logs.length, 'segs/cp: no console errors: ' + J(logs.slice(0, 5)));
    await p.close();
  }

  if (want('knobs')) {
    for (const lv of ['easy', 'normal', 'hard']) {
      const [p, logs] = await open('&diff=' + lv);
      const r = await ev(p, `const o={lv:G.diff.lv,seg:{}};const H=G.hazard,cnt={rocket:0,nade:0};
        for(const k in cnt){const f=H[k];H[k]=function(){const v=f.apply(this,arguments);v&&cnt[k]++;return v;};}
        const rpgE=new Set(),gun={};
        for(const sgN of ['fight','tail','defend']){G.story.go(sgN);F.bot=true;let n=0;
          for(;n<${N};n++){${STEP};if(F.pl.dead&&n%40===39)F.revive();for(const e of F.E()){if(e.k)rpgE.add(e);}}
          o.seg[sgN]={k:F.D.seg[sgN]?F.D.seg[sgN].kills:0,deaths:F.D.seg[sgN]?F.D.seg[sgN].deaths:0,ht:F.D.ht,on:F.on};F.bot=false;}
        o.rpg=rpgE.size;o.rpgAk=[...rpgE].filter(e=>e.P.gun==='ak').length;o.cnt={...cnt};
        // 봇 없이 · 무적(G.params god — 전사 · 체크포인트 다시 하기로 사수가 바뀌지 않게): 꼬리 구간 → 첫 로켓까지 (최대 600 걸음 = 30초 · 보통 ≈165 걸음)
        cnt.rocket=0;G.params.set('god','1');G.story.go('tail');const iE=new Set();let wd0=0,n=0;
        for(;n<600&&!cnt.rocket;n++){${STEP};for(const e of F.E())if(e.k){iE.add(e);if(e.wd>0&&!wd0)wd0=e.wd;}}
        G.params.delete('god');o.idle={n,rocket:cnt.rocket,rpg:iE.size,ak:[...iE].filter(e=>e.P.gun!=='rpg7').length,wd0:+wd0.toFixed(3),wind:+(F.X.rpg.wind*G.diff.re).toFixed(3)};
        o.errs=G.errors.slice();G.story.title();step(2);return o;`);
      const quiet = r.rpg === 0 && r.cnt.rocket === 0 && r.cnt.nade === 0, I = r.idle;
      say(r.lv === lv && (lv === 'easy' ? r.seg.fight.k > 0 && quiet && I.rpg === 0 && I.rocket === 0 : r.rpg > 0 && r.rpgAk === 0 && I.rpg > 0 && I.ak === 0 && I.rocket > 0 && I.wd0 === I.wind && I.wind > 0) && Object.values(r.seg).every(s => s.k > 0) && !r.errs.length && !logs.length,
        `knobs ${lv}: ${lv === 'easy' ? 'no RPG carriers · rockets · grenades in the fight, none in the tail with an idle player' : `RPG carriers in the bot fight (never an AK · bot-run rockets ${r.cnt.rocket}, luck-dependent) · idle player in the tail: a carrier kneels ${I.wd0} s (= wind × re ${I.wind}) and fires a rocket (step ${I.n})`} · kills in every segment · no errors: ` + J({ ...r, logs: logs.slice(0, 3) }));
      await p.close();
    }
  }

  if (want('ext0')) {
    const [p, logs] = await open('&ext=0');
    const r = await ev(p, `const o={};G.story.go('tail');step(12);o.a=st();F.segWin();step(80);o.e={beat:ST.beat,txt:$('end').textContent};o.seg=Object.keys(F.D.seg);o.rein=F.rein();
      G.story.title();G.story.start({beat:'defend',d:{seg:'defend',k:4}});step(12);o.r=st();
      o.errs=G.errors.slice();G.story.title();return o;`);
    say(r.a.on && r.a.seg === 'fight' && r.a.beat === 'fight' && r.a.tot === 50 && r.e.beat === 'end' && !/증원/.test(r.e.txt) && /사살한 북한군 50 \/ 50/.test(r.e.txt) && r.rein === null && J(r.seg) === '["fight"]'
      && r.r.seg === 'fight' && r.r.k === 0 && !r.errs.length && !logs.length,
      'ext0: ?ext=0 → no tail/defend (go tail = fight · 50 = win · no reinforcements line · resume defend = fight start): ' + J([r.a, r.e, r.seg, r.r, r.errs, logs.slice(0, 3)]));
    await p.close();
  }

  if (want('en')) {
    const [p, logs] = await open('&god&lang=en');
    const r = await ev(p, `const o={};G.story.go('tail');step(6);await tick();o.t=[$('ct').textContent];F.segWin();step(6);await tick();o.fe=$('fe').textContent;o.d=[$('ct').textContent];
      F.segWin();step(80);await tick();o.end=$('end').textContent;o.errs=G.errors.slice();G.story.title();return o;`);
    say(/Retake the tail section/.test(r.t[0]) && /Tail section secured/.test(r.fe) && /Return to the crash site|Hold the crash site · Wave 1\/5/.test(r.d[0]) && /KPA reinforcements/.test(r.end) && !/[가-힣]/.test(r.t[0] + r.fe + r.d[0]) && !r.errs.length && !logs.length,
      'en: objective lines · banner · end-card line are English: ' + J([r.t, r.fe, r.d, r.end.slice(0, 160), r.errs, logs.slice(0, 3)]));
    await p.close();
  }
  if (want('fend')) {
    for (const [lv, ext, seed, nb] of [['normal', 0, 3], ['hard', 0, 2], ['normal', 1, 4], ['normal', 0, 3, 1]]) {
      const [p, logs] = await open(`&god&diff=${lv}&ext=${ext}`, RNG);
      const r = await ev(p, `const o={lv:G.diff.lv};let rush=0,forced=0;const s0=G.story.straggle;
        G.story.straggle=function(st){const m0=st&&st.m,m=s0.apply(this,arguments);if(m===1&&m0!==1)rush++;if(m===2)forced++;return m;};
        const b0=F.X.rpg.blind;${nb ? 'F.X.rpg.blind=1e9;' : ''}__seed(${seed});G.story.go('fight');F.bot=true;const came=new Set(),done=()=>${ext}?F.seg!=='fight':ST.beat==='end';let n=0;
        for(;n<12000&&!done();n++){${STEP};for(const e of F.E())if(e.k==='rpg0'&&e.rk>0)came.add(e);}
        o.n=n;o.done=done();o.k=F.D.seg.fight?F.D.seg.fight.kills:0;o.st=st();o.came=came.size;o.rush=rush;o.forced=forced;
        o.live=F.E().filter(e=>!e.P.dead).map(e=>[e.k||'ak',e.st,e.rk,e.P.p.map(v=>+v.toFixed(1))]);
        F.X.rpg.blind=b0;G.story.straggle=s0;F.bot=false;o.errs=G.errors.slice();G.story.title();step(2);return o;`);
      say(r.lv === lv && r.done && r.k === 50 && (ext ? r.st.seg === 'tail' : r.st.beat === 'end') && (!nb || r.rush > 0 && r.forced === 0) && !r.errs.length && !logs.length,
        `fend ${lv} ext=${ext} (seed ${seed}${nb ? ' · carrier blind rule OFF → straggle rush must end it, no 90 s force-kill' : ''}): the 50-kill fight ends (${ext ? 'tail starts' : 'win → end'}) in ${r.n} steps (${(r.n * .05).toFixed(0)} game-s · limit 600) · carriers that came in with rockets left ${r.came} · straggle rush ${r.rush} · forced ${r.forced}: ` + J({ st: r.st, live: r.live, errs: r.errs, logs: logs.slice(0, 3) }));
      await p.close();
    }
  }
  await b.close();
  console.log(`${bad ? 'FAILED ' + bad : 'ALL PASS'} · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
