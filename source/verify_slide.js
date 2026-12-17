// G1 반동 · 슬라이딩 검증 — node verify_slide.js [skw | recoil | pose | tkw] (인자 없으면 전부) · 자체 정적 서버(srv.js) · ?step (그리지 않음 · 로직만)
// skw (스토리 1 · mod_fps): 달리다가 C → 슬라이딩 (거리 · 시간 창 · 시작 속도 ≈ 1.25 × 달리기 · 끝 속도 = 앉아 걷기 · 눈높이 낮아짐 · 카메라 롤) · 다시 쓰기까지 .6초 ·
//   C 를 먼저 누르고 달리면 없음 (앉은 채로는 달리지 않음) · M134 는 없음 (달리기 없음) · 슬라이드 점프 (속도 이어 감 · 상한) · 벽에 막히면 멈춤 · 안내 줄 (한국어 · 영어)
// recoil (mod_arms): 무기마다 10발 뒤 조준 흔들림 (예전 = 봇 경로 · 새 = 스프링) 표 · 놓으면 0 으로 돌아감 · 같은 무늬 (결정적) · Math.random 부르는 수 그대로 · 봇 경로는 예전 식 그대로 · 1인칭 모델 스프링 (view.rk) 0 으로
// pose (mod_people): 'slide' 자세 — 골반이 낮고 몸이 뒤로 · 왼발이 앞 · 왼손이 바닥 쪽 · 캡슐(총알)이 관절을 따라감
// tkw (TKW 기지 · mod_tkwbase): 슬라이딩 거리 · 다시 쓰기 · 함께 하기 깃발 (달림 16 + 앉음 128 — 예전 친구는 앉음으로 봄)
const { chromium } = require('playwright');
const { FLAGS } = require('./flags3');
const X106 = 'ext=0&diff=easy';
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
const TMODS = 'gpu,sky,post,mesh,fx,audio,i18n,people,guns,arms,ruins,touch,enui,enarms,net,tkwemb,tkw,tkwmap,tkwbase,tkwair,tkwnet,entkw,entkwair,entkwnet';
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k);
const J = o => JSON.stringify(o);
const LIB = `(()=>{
  window.STd=(dt,n=1)=>{for(let i=0;i<n;i++){G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);for(const k of ['people','tkwbase','tkwair','tkwnet'])G.mods[k]&&G.mods[k].prepare&&G.mods[k].prepare();}};
  window.ST=n=>STd(.05,n);
  window.r3=v=>+(+v).toFixed(3);
  return 1;})()`;

(async () => {
  const T0 = Date.now(), PORT = await require('./srv.js')();
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS });
  const open = async q => {
    const p = await b.newPage({ viewport: { width: 640, height: 360 } }), logs = [];
    p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/CONTEXT_LOST|404|Failed to load/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=LOW&noassets=1${q}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    await p.evaluate(LIB); return [p, logs];
  };

  if (want('skw') || want('recoil') || want('pose')) {
    const [p, logs] = await open(`&lang=ko&${X106}&god&mods=${MODS}`);
    await p.evaluate(`(()=>{const St=G.story;St.title(1);St.begin(1);St.go('fight');ST(14);G.fps.bot=false;G.arms.bot=false;ST(2);
      const C=G.cabin,pl=G.fps.pl,a=C.w([6,0,1.6]),b=C.w([7,0,1.6]);window.OUT={p:a,yaw:Math.atan2(b[0]-a[0],b[2]-a[2])};
      window.PUT=(l,yaw)=>{const q=C.w(l||[6,0,1.6]);pl.p=[q[0],pl.p[1],q[2]];pl.yaw=yaw??OUT.yaw;pl.pit=0;pl.vy=0;pl.sl=0;pl.slc=0;pl.sj=null;for(const k of ['KeyW','ShiftLeft','KeyC','ControlLeft','Space'])G.keys[k]=0;ST(10);};
      window.KEY=(k,v)=>{G.keys[k]=v?1:0;};
      return 1;})()`);

    if (want('skw')) {
      const r = await p.evaluate(`(()=>{const pl=G.fps.pl,F=G.fps,o={};PUT();
        const run=(n,rec)=>{const L=[];for(let i=0;i<n;i++){const x=pl.p[0],z=pl.p[2];ST(1);L.push({sl:pl.sl>0?1:0,v:r3(Math.hypot(pl.p[0]-x,pl.p[2]-z)/.05),cr:r3(pl.cr),run:pl.run,eye:r3(G.cam.pos[1]-pl.p[1]),up:r3(Math.hypot(G.cam.up[0],G.cam.up[2]))});}return L;};
        KEY('KeyW',1);KEY('ShiftLeft',1);const pre=run(20);o.vRun=pre[19].v;o.runFlag=pre[19].run;
        const p0=pl.p.slice();KEY('KeyC',1);const L=run(26);const n=L.filter(x=>x.sl).length,k1=L.findIndex(x=>!x.sl);
        o.n=n;o.T=r3(n*.05);o.first=L[0];o.peak=Math.max(...L.map(x=>x.v));o.endV=L[k1]?L[k1].v:0;o.crEnd=L[n-1].cr;o.eyeMin=Math.min(...L.map(x=>x.eye));o.upMax=Math.max(...L.slice(0,n).map(x=>x.up));o.runDuring=Math.max(...L.slice(0,n).map(x=>x.run));
        let d=0;{const q=L.slice(0,n);d=q.reduce((s,x)=>s+x.v*.05,0);}o.dist=r3(d);
        o.after=L.slice(n,26).map(x=>x.v);o.crWalk=r3(3.1*.5*G.arms.view.mv);
        KEY('KeyC',0);ST(1);KEY('KeyC',1);const cd=run(4);o.cooldownBlocked=cd.every(x=>!x.sl);KEY('KeyC',0);
        run(14);KEY('KeyC',1);const again=run(3);o.again=again.some(x=>x.sl);KEY('KeyC',0);run(20);
        PUT();KEY('KeyC',1);run(6);KEY('KeyW',1);KEY('ShiftLeft',1);const hc=run(20);o.crouchFirst={slide:hc.some(x=>x.sl),run:Math.max(...hc.map(x=>x.run)),v:hc[19].v};
        KEY('KeyC',0);KEY('KeyW',0);KEY('ShiftLeft',0);
        PUT();KEY('KeyW',1);KEY('ShiftLeft',1);run(14);KEY('KeyC',1);run(4);const vs=Math.hypot(pl.slD[0],pl.slD[1])&&pl.sl>0;KEY('Space',1);const jj=run(18);KEY('Space',0);
        o.sjump={was:!!vs,vy:jj[0]?r3(pl.vy):0,air:jj.slice(0,8).map(x=>x.v),cap:r3(5.6*1.1*G.arms.view.mv),after:jj.slice(-3).map(x=>x.v)};KEY('KeyC',0);KEY('KeyW',0);KEY('ShiftLeft',0);run(10);
        G.arms.give('m134',1);ST(12);PUT();KEY('KeyW',1);KEY('ShiftLeft',1);run(14);KEY('KeyC',1);const mg=run(10);o.m134={slide:mg.some(x=>x.sl),run:Math.max(...mg.map(x=>x.run)),nosprint:G.arms.view.nosprint};
        KEY('KeyC',0);KEY('KeyW',0);KEY('ShiftLeft',0);run(4);
        G.arms.give('k2c1',1);ST(12);
        {const C=G.cabin,a=C.w([0,0,1.6]),b=C.w([0,0,2.6]);PUT([0,0,-2],Math.atan2(b[0]-a[0],b[2]-a[2]));KEY('KeyW',1);KEY('ShiftLeft',1);run(10);KEY('KeyC',1);const w=run(20);o.cabin={n:w.filter(x=>x.sl).length,ins:pl.ins};KEY('KeyC',0);KEY('KeyW',0);KEY('ShiftLeft',0);run(4);}
        o.errs=G.errors.slice();return o;})()`);
      say(r.runFlag === 1 && r.vRun > 5 && r.first.sl === 1, `skw: sprint ${r.vRun} m/s → C starts a slide on the same frame ` + J({ run: r.runFlag, first: r.first }));
      say(r.T >= .65 && r.T <= .85 && r.dist >= 2.6 && r.dist <= 4.2, `skw: slide lasts ${r.T} s (.65–.85) over ${r.dist} m (2.6–4.2)`);
      say(r.peak >= 6.4 && r.peak <= 7.4 && r.endV <= r.crWalk + .05 && r.runDuring === 0, `skw: speed ${r.peak} m/s (≈1.25 × 5.6) → ${r.endV} m/s (crouch walk ${r.crWalk}) · pl.run 0 while sliding (can shoot)`);
      say(r.crEnd > .95 && r.eyeMin < 1.1 && r.upMax > .04, `skw: camera lowered to crouch (cr ${r.crEnd}, eye ${r.eyeMin} m) with a roll (up tilt ${r.upMax})`);
      say(r.cooldownBlocked && r.again, `skw: no new slide within .6 s (${r.cooldownBlocked}) · slides again after the cooldown (${r.again})`);
      say(!r.crouchFirst.slide && r.crouchFirst.run === 0 && r.crouchFirst.v < 2, `skw: holding C then sprinting = crouch walk, no slide ` + J(r.crouchFirst));
      say(r.sjump.was && r.sjump.vy > 2 && r.sjump.air.every(v => v <= r.sjump.cap + .05) && Math.max(...r.sjump.air) > 5.4 && r.sjump.after.every(v => v < 6), `skw: slide-jump keeps momentum (air ${J(r.sjump.air)} ≤ cap ${r.sjump.cap}) then normal ` + J(r.sjump));
      say(!r.m134.slide && r.m134.run === 0 && r.m134.nosprint === 1, `skw: M134 cannot slide (no sprint) ` + J(r.m134));
      say(r.cabin.n >= 1 && r.cabin.n <= 16, `skw: slide inside the cabin aisle uses the normal collision (${r.cabin.n} frames, zone ${r.cabin.ins})`);
      const h = await p.evaluate(`(()=>{const t=document.querySelector('#lk small');return {ko:t?t.textContent:'',en:G.L?G.L('WASD 이동 · Shift 달리기 · Space 점프 · C 앉기 · 달리면서 C 슬라이딩 · 좌클릭 사격 · 우클릭 조준 · R 재장전 · E 줍기 · F 방탄판 교체 · T 스코프 · B 사격 모드 · 1–4 무기 · 휠 무기 교체'):''};})()`);
      const en = require('fs').readFileSync(__dirname + '/mod_en1.js', 'utf8');
      say(/C 앉기 · 달리면서 C 슬라이딩/.test(h.ko) && /C crouch · C while sprinting: slide/.test(en) && en.includes("'WASD 이동 · Shift 달리기 · Space 점프 · C 앉기 · 달리면서 C 슬라이딩 · 좌클릭"), `skw: help line '${(h.ko.match(/C 앉기[^·]*· [^·]*/) || [''])[0]}' + English 'C crouch · C while sprinting: slide'`);
      say(!r.errs.length, 'skw: no G.errors ' + J(r.errs.slice(0, 3)));
    }

    if (want('recoil')) {
      const r = await p.evaluate(`(()=>{const A=G.arms,pl=G.fps.pl,o={tab:{},det:null};PUT();
        const IDS=['k2c1','k2','k2c','k2a','m16','aug','akm','k7','k5','k14','rpg7','m134'];
        const shots=(id,n,bot,ads)=>{A.bot=bot;A.give(id,1);A.dbg.sel(A.inv.slot.indexOf(id));A.st.sw=0;ST(30);pl.pit=0;pl.yaw=OUT.yaw;ST(2);if(ads){A.st.ads=1;}
          const w=A.W[id],dt=Math.max(.02,w.rate),p0=pl.pit,y0=pl.yaw,seq=[];
          for(let i=0;i<n;i++){A.inv.mag[id]=w.mag;if(ads)A.st.ads=1;A.dbg.fire(1);STd(dt);seq.push([r3(pl.pit-p0),r3(pl.yaw-y0)]);}
          const d10=Math.hypot(pl.pit-p0,pl.yaw-y0);STd(.05,20);const d1s=Math.hypot(pl.pit-p0,pl.yaw-y0);A.st.ads=0;A.bot=false;
          return {d10:+d10.toFixed(4),d1s:+d1s.toFixed(4),seq};};
        for(const id of IDS){const n=id==='rpg7'?1:id==='k14'?3:10,old=shots(id,n,true,0),nw=shots(id,n,false,0),oa=shots(id,n,true,1),na=shots(id,n,false,1);
          o.tab[id]={n,oldHip:old.d10,newHip:nw.d10,oldAds:oa.d10,newAds:na.d10,old1s:old.d1s,new1s:nw.d1s};}
        const a1=shots('akm',10,false,0).seq,a2=shots('akm',10,false,0).seq;o.det={same:J(a1)===J(a2),a1:a1.slice(0,4)};
        A.give('k2c1',1);A.dbg.sel(A.inv.slot.indexOf('k2c1'));ST(30);A.bot=false;
        const rc=A.view.rc,vk=A.view.rk;let m=0;for(let i=0;i<8;i++){A.inv.mag.k2c1=30;A.dbg.fire(1);STd(.072);m=Math.max(m,rc.p,vk.z);}
        o.mid={rc:r3(rc.p),vz:r3(vk.z),vp:r3(vk.p),fpRk:G.people.fp.rk===vk};STd(.05,30);o.rest={p:rc.p,y:rc.y,vp:rc.vp,z:+vk.z.toFixed(5),pk:+vk.p.toFixed(5),r:+vk.r.toFixed(5)};
        let n=0;const R0=Math.random;Math.random=function(){n++;return R0.apply(this,arguments);};
        const cnt=bot=>{A.bot=bot;n=0;A.inv.mag.k2c1=30;A.dbg.fire(1);const c=n;STd(.05,10);return c;};
        o.rand={human:cnt(false),bot:cnt(true),m134h:0,m134b:0};A.give('m134',1);A.dbg.sel(A.inv.slot.indexOf('m134'));ST(30);
        const cm=bot=>{A.bot=bot;n=0;A.inv.mag.m134=500;A.dbg.fire(1);const c=n;STd(.05,10);return c;};o.rand.m134h=cm(false);o.rand.m134b=cm(true);
        A.give('k2c1',1);A.dbg.sel(A.inv.slot.indexOf('k2c1'));ST(30);
        Math.random=()=>.75;A.bot=true;pl.pit=0;const y0=pl.yaw;A.inv.mag.k2c1=30;A.dbg.fire(1);o.legacy={dp:pl.pit,dy:pl.yaw-y0,want:[A.W.k2c1.kick,(.75-.5)*A.W.k2c1.kick*.7]};Math.random=R0;A.bot=false;ST(20);
        o.errs=G.errors.slice();return o;})()`);
      const T = r.tab, rows = Object.entries(T).map(([id, t]) => `${id}(${t.n}) hip ${t.oldHip}→${t.newHip} ads ${t.oldAds}→${t.newAds} rest ${t.old1s}→${t.new1s}`);
      console.log('INFO recoil drift (rad, |Δaim| after N shots at the fire rate, no mouse; old = previous instant kick, new = spring; rest = 1 s after release):\n  ' + rows.join('\n  '));
      const ok = Object.values(T).every(t => t.newHip >= t.oldHip * .55 && t.newHip <= t.oldHip * 1.35 + .004 && t.new1s <= t.newHip * .1 + .002 && t.old1s >= t.oldHip * .9);
      say(ok, 'recoil: per-weapon climb during a burst within 55–135 % of the old kick (difficulty kept) · recovers to ≤ 10 % within 1 s (old: stayed)');
      say(Object.values(T).every(t => t.newAds <= t.newHip + 1e-9), 'recoil: ADS reduces the camera recoil for every weapon');
      say(r.det.same, 'recoil: AKM 10-shot pattern is identical twice from rest (deterministic hash, no Math.random) ' + J(r.det.a1));
      say(r.mid.rc > .02 && r.mid.vz > .005 && r.mid.fpRk && r.rest.p === 0 && r.rest.y === 0 && r.rest.vp === 0 && Math.abs(r.rest.z) < 1e-3 && Math.abs(r.rest.pk) < 1e-3 && Math.abs(r.rest.r) < 1e-3, 'recoil: camera spring view.rc + viewmodel spring view.rk (= G.people.fp.rk) kick then return to 0 ' + J({ mid: r.mid, rest: r.rest }));
      say(r.rand.human === r.rand.bot && r.rand.m134h === r.rand.m134b, `recoil: Math.random calls per shot unchanged (K2C1 ${r.rand.human}/${r.rand.bot} · M134 ${r.rand.m134h}/${r.rand.m134b} human/bot)`);
      say(Math.abs(r.legacy.dp - r.legacy.want[0]) < 1e-12 && Math.abs(r.legacy.dy - r.legacy.want[1]) < 1e-12, 'recoil: test-bot path = the old instant kick formula ' + J(r.legacy));
      say(!r.errs.length, 'recoil: no G.errors ' + J(r.errs.slice(0, 3)));
    }

    if (want('pose')) {
      const r = await p.evaluate(`(()=>{const PP=G.people,pl=G.fps.pl,q=G.cabin.w([10,0,1.6]),P=PP.add('rok',{p:[q[0],pl.p[1],q[2]],yaw:0,pose:'slide',gun:'k2',seed:5}),S=PP.add('rok',{p:[q[0]+3,pl.p[1],q[2]],yaw:0,pose:'stand',gun:'k2',seed:6});
        ST(30);const j=P._j,y=P.p[1],o={ok:!!P._ok,pelvis:r3(j[1]-y),head:r3(j[52]-y),standHead:r3(S._j[52]-S.p[1])};
        const L=(i)=>[r3(j[i]-P.p[0]),r3(j[i+1]-y),r3(j[i+2]-P.p[2])];o.j=[];for(let i=0;i<j.length;i+=3)o.j.push(L(i));
        const e=[P.p[0],y+.25,P.p[2]-3],h=PP.ray(e,[0,0,1],6);o.hit=h&&h.P===P?h.part:'';const hs=PP.ray([S.p[0],y+.25,S.p[2]-3],[0,0,1],6);o.standLow=hs&&hs.P===S?hs.part:'';
        PP.remove(P);PP.remove(S);o.errs=G.errors.slice();return o;})()`);
      say(r.ok && r.pelvis < .45 && r.head < 1.15 && r.head < r.standHead - .4, `pose: 'slide' — pelvis ${r.pelvis} m · head ${r.head} m (standing ${r.standHead} m)`);
      say(r.hit !== '', `pose: bullet capsules follow the slide joints (ray at .25 m hits '${r.hit}', standing body at .25 m: '${r.standLow || 'miss'}')`);
      say(!r.errs.length, 'pose: no G.errors ' + J(r.errs.slice(0, 3)));
    }
    say(!logs.length, 'skw page: no console warnings / errors ' + J(logs.slice(0, 3)));
    await p.close();
  }

  if (want('tkw')) {
    const [p, logs] = await open(`&desktop&lang=ko&mods=${TMODS}&tkw=base`);
    const ok = await p.evaluate(`(()=>{for(let i=0;i<600&&!(G.tkwBase.on&&G.tkwBase.live()&&!G.tkw.busy);i++)ST(1);return G.tkwBase.on&&G.tkwBase.live()&&!G.tkw.busy;})()`);
    say(ok, 'tkw: base started (solo)');
    const r = await p.evaluate(`(()=>{const B=G.tkwBase,me=B.dbg.me,o={},S=G.tkwMap.START,K=(k,v)=>{G.keys[k]=v?1:0;};B.dbg.calm();
      const put=()=>{B.dbg.place(S.p.slice(),S.yaw);me.sl=0;me.slc=0;me.sj=null;for(const k of ['KeyW','ShiftLeft','KeyC','ControlLeft','Space'])K(k,0);ST(10);};
      const run=n=>{const L=[];for(let i=0;i<n;i++){const x=me.p[0],z=me.p[2];ST(1);const R={p:[0,0,0],x:new Uint8Array(6),f:0,sh:0};B.net.self(R);L.push({sl:me.sl>0?1:0,v:r3(Math.hypot(me.p[0]-x,me.p[2]-z)/.05),cr:r3(me.cr),run:me.run,f:R.f|0});}return L;};
      put();K('KeyW',1);K('ShiftLeft',1);const pre=run(16);o.vRun=pre[15].v;K('ControlLeft',1);const L=run(24);const n=L.filter(x=>x.sl).length;
      o.n=n;o.T=r3(n*.05);o.dist=r3(L.slice(0,n).reduce((s,x)=>s+x.v*.05,0));o.peak=Math.max(...L.map(x=>x.v));o.flags=L.slice(0,n).map(x=>x.f&144);o.flagAfter=L[n+2]?L[n+2].f&144:-1;
      K('ControlLeft',0);ST(1);K('ControlLeft',1);o.cd=run(4).every(x=>!x.sl);K('ControlLeft',0);K('KeyW',0);K('ShiftLeft',0);run(4);
      o.errs=G.errors.slice();return o;})()`);
    say(r.vRun > 5 && r.T >= .65 && r.T <= .85 && r.dist >= 2.4 && r.dist <= 4.2 && r.peak >= 6.2 && r.peak <= 7.1, `tkw: sprint ${r.vRun} m/s → Ctrl slide ${r.T} s over ${r.dist} m (peak ${r.peak} m/s ≈ 1.25 × 5.4)`);
    say(r.flags.slice(3).every(f => f === 144) && r.flagAfter !== 144 && r.cd, `tkw: co-op self flags while sliding = run 16 + crouch 128 (old peers show crouch) · no new slide within the cooldown ` + J({ f: r.flags, after: r.flagAfter, cd: r.cd }));
    say(!r.errs.length && !logs.length, 'tkw: no G.errors / console errors ' + J([...r.errs, ...logs].slice(0, 3)));
    await p.close();
  }
  await b.close();
  console.log(`${bad ? 'FAILED ' + bad : 'ALL PASS'} (${((Date.now() - T0) / 1000).toFixed(0)} s)`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
