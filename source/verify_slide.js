// G1 반동 · 슬라이딩 검증 — node verify_slide.js [skw | recoil | pose | tkw | s3 | s4 | s5] (인자 없으면 전부) · 자체 정적 서버(srv.js) · ?step (그리지 않음 · 로직만)
// skw (스토리 1 · mod_fps): 달리다가 C → 슬라이딩 (거리 · 시간 창 · 시작 속도 ≈ 1.25 × 달리기 · 끝 속도 = 앉아 걷기 · 눈높이 낮아짐 · 카메라 롤) · 다시 쓰기까지 .6초 ·
//   C 를 먼저 누르고 달리면 없음 (앉은 채로는 달리지 않음) · M134 는 없음 (달리기 없음) · 슬라이드 점프 (속도 이어 감 · 상한) · 벽에 막히면 멈춤 · 안내 줄 (한국어 · 영어)
// recoil (mod_arms): 무기마다 10발 뒤 조준 흔들림 (예전 = 봇 경로 · 새 = 스프링) 표 · 놓으면 0 으로 돌아감 · 같은 무늬 (결정적) · Math.random 부르는 수 그대로 · 봇 경로는 예전 식 그대로 · 1인칭 모델 스프링 (view.rk) 0 으로
// pose (mod_people): 'slide' 자세 — 골반이 낮고 몸이 뒤로 · 왼발이 앞 · 왼손이 바닥 쪽 · 캡슐(총알)이 관절을 따라감
// tkw (TKW 기지 · mod_tkwbase): 슬라이딩 거리 · 다시 쓰기 · 함께 하기 깃발 (달림 16 + 앉음 128 — 예전 친구는 앉음으로 봄)
// s3 · s4 · s5 (G2 · mod_story3 고혁명 조작 · mod_story4 착륙장 걸어서 전투 · mod_story5 걸어서 전투): 같은 규칙 (달리기 × 1.25 → 앉아 걷기 · 다시 쓰기 .6 초) · 눈높이 · 롤
// G3: 모든 슬라이딩 (skw · tkw · s3 · s4 · s5) 거리 1.6 m (± .1) · 시간 = 1.6 ÷ (vc + (처음 − vc)/3) ((1 − u)² 곡선 · ≥ .4 초) · 끝나는 프레임 (부분 이동) 까지 잼 · s4 / s5 달리기 = 1편 5.6 m/s × 총 배율
//   · 앉기 먼저면 없음 · 슬라이드 점프 · 함께 하기 내 병사 (달림 + 앉음 → 친구 화면 'slide') · 봇은 슬라이딩 없음 · 슬라이딩이 아닐 때 카메라 up = [0,1,0] 그대로
const { chromium } = require('playwright');
const { FLAGS } = require('./flags3');
const SLD = 1.6, slT = (v0, vc) => SLD / (vc + (v0 - vc) / 3); // G3: 슬라이딩 거리 · 기대 시간 (mod_fps SL.d · slT 와 같은 식)
const X106 = 'ext=0&diff=easy';
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
const TMODS = 'gpu,sky,post,mesh,fx,audio,i18n,people,guns,arms,ruins,touch,enui,enarms,net,tkwemb,tkw,tkwmap,tkwbase,tkwair,tkwnet,entkw,entkwair,entkwnet';
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), want = k => !only.length || only.includes(k);
const J = o => JSON.stringify(o);
const LIB = `(()=>{
  window.STd=(dt,n=1)=>{for(let i=0;i<n;i++){G.time+=dt;G.dt=dt;G.frame++;G.lights.length=0;for(const m of G.order)m.update&&m.update(dt);for(const k of ['people','tkwbase','tkwair','tkwnet'])G.mods[k]&&G.mods[k].prepare&&G.mods[k].prepare();}};
  window.ST=n=>STd(.05,n);
  window.r3=v=>+(+v).toFixed(3);window.J=JSON.stringify;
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
        const run=(n,rec)=>{const L=[];for(let i=0;i<n;i++){const x=pl.p[0],z=pl.p[2];ST(1);L.push({sl:pl.sl>0?1:0,vy:r3(pl.vy),v:r3(Math.hypot(pl.p[0]-x,pl.p[2]-z)/.05),cr:r3(pl.cr),run:pl.run,eye:r3(G.cam.pos[1]-pl.p[1]),up:r3(Math.hypot(G.cam.up[0],G.cam.up[2]))});}return L;};
        KEY('KeyW',1);KEY('ShiftLeft',1);const pre=run(20);o.vRun=pre[19].v;o.runFlag=pre[19].run;
        const p0=pl.p.slice();KEY('KeyC',1);const L=run(26);const n=L.filter(x=>x.sl).length,k1=L.findIndex(x=>!x.sl);
        o.n=n;o.T=r3(n*.05);o.first=L[0];o.peak=Math.max(...L.map(x=>x.v));o.endV=L[k1]?L[k1].v:0;o.crEnd=L[n-1].cr;o.eyeMin=Math.min(...L.map(x=>x.eye));o.upMax=Math.max(...L.slice(0,n).map(x=>x.up));o.runDuring=Math.max(...L.slice(0,n).map(x=>x.run));
        let d=0;{const q=L.slice(0,k1+1);d=q.reduce((s,x)=>s+x.v*.05,0);}o.dist=r3(d);o.Tw=r3((k1+1)*.05);// G3: 끝나는 프레임 (부분 이동) 까지
        o.after=L.slice(n,26).map(x=>x.v);o.crWalk=r3(3.1*.5*G.arms.view.mv);
        KEY('KeyC',0);ST(1);KEY('KeyC',1);const cd=run(4);o.cooldownBlocked=cd.every(x=>!x.sl);KEY('KeyC',0);
        run(14);KEY('KeyC',1);const again=run(3);o.again=again.some(x=>x.sl);KEY('KeyC',0);run(20);
        PUT();KEY('KeyC',1);run(6);KEY('KeyW',1);KEY('ShiftLeft',1);const hc=run(20);o.crouchFirst={slide:hc.some(x=>x.sl),run:Math.max(...hc.map(x=>x.run)),v:hc[19].v};
        KEY('KeyC',0);KEY('KeyW',0);KEY('ShiftLeft',0);
        PUT();KEY('KeyW',1);KEY('ShiftLeft',1);run(14);KEY('KeyC',1);run(2);const vs=Math.hypot(pl.slD[0],pl.slD[1])&&pl.sl>0;KEY('Space',1);const jj=run(18);KEY('Space',0);
        o.sjump={was:!!vs,vy:Math.max(...jj.map(x=>x.vy)),air:jj.slice(0,8).map(x=>x.v),cap:r3(5.6*1.1*G.arms.view.mv),after:jj.slice(-3).map(x=>x.v)};KEY('KeyC',0);KEY('KeyW',0);KEY('ShiftLeft',0);run(10);
        G.arms.give('m134',1);ST(12);PUT();KEY('KeyW',1);KEY('ShiftLeft',1);run(14);KEY('KeyC',1);const mg=run(10);o.m134={slide:mg.some(x=>x.sl),run:Math.max(...mg.map(x=>x.run)),nosprint:G.arms.view.nosprint};
        KEY('KeyC',0);KEY('KeyW',0);KEY('ShiftLeft',0);run(4);
        G.arms.give('k2c1',1);ST(12);
        {const C=G.cabin,a=C.w([0,0,1.6]),b=C.w([0,0,2.6]);PUT([0,0,-2],Math.atan2(b[0]-a[0],b[2]-a[2]));KEY('KeyW',1);KEY('ShiftLeft',1);run(10);KEY('KeyC',1);const w=run(20);o.cabin={n:w.filter(x=>x.sl).length,ins:pl.ins};KEY('KeyC',0);KEY('KeyW',0);KEY('ShiftLeft',0);run(4);}
        o.errs=G.errors.slice();return o;})()`);
      say(r.runFlag === 1 && r.vRun > 5 && r.first.sl === 1, `skw: sprint ${r.vRun} m/s → C starts a slide on the same frame ` + J({ run: r.runFlag, first: r.first }));
      { const Te = slT(1.25 * r.vRun, r.crWalk); say(Te >= .4 && Math.abs(r.Tw - Te) <= .051 && Math.abs(r.dist - SLD) <= .1, `skw: slide lasts ${r.Tw} s (expected ${Te.toFixed(3)} ≥ .4) over ${r.dist} m (1.6 ± .1)`); }
      say(r.peak >= 1.1 * r.vRun && r.peak <= 1.3 * r.vRun && r.endV <= r.crWalk + .05 && r.runDuring === 0, `skw: speed ${r.peak} m/s (first frame of 1.25 × ${r.vRun}) → ${r.endV} m/s (crouch walk ${r.crWalk}) · pl.run 0 while sliding (can shoot)`);
      say(r.crEnd > .95 && r.eyeMin < 1.1 && r.upMax > .04, `skw: camera lowered to crouch (cr ${r.crEnd}, eye ${r.eyeMin} m) with a roll (up tilt ${r.upMax})`);
      say(r.cooldownBlocked && r.again, `skw: no new slide within .6 s (${r.cooldownBlocked}) · slides again after the cooldown (${r.again})`);
      say(!r.crouchFirst.slide && r.crouchFirst.run === 0 && r.crouchFirst.v < 2, `skw: holding C then sprinting = crouch walk, no slide ` + J(r.crouchFirst));
      say(r.sjump.was && r.sjump.vy > 2 && r.sjump.air.every(v => v <= r.sjump.cap + .05) && Math.max(...r.sjump.air) > 4 && r.sjump.after.every(v => v < 6), `skw: slide-jump keeps momentum (air ${J(r.sjump.air)} ≤ cap ${r.sjump.cap}) then normal ` + J(r.sjump));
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
          const k=Math.max(1,Math.round(dt/.02));let d10=0;
          for(let i=0;i<n;i++){A.inv.mag[id]=w.mag;if(ads)A.st.ads=1;A.dbg.fire(1);for(let j=0;j<k;j++){if(ads)A.st.ads=1;STd(dt/k);d10=Math.max(d10,Math.hypot(pl.pit-p0,pl.yaw-y0));}seq.push([r3(pl.pit-p0),r3(pl.yaw-y0)]);}STd(.05,20);const d1s=Math.hypot(pl.pit-p0,pl.yaw-y0);A.st.ads=0;A.bot=false;
          return {d10:+d10.toFixed(4),d1s:+d1s.toFixed(4),seq};};
        for(const id of IDS){const n=id==='rpg7'||id==='k14'?1:10,old=shots(id,n,true,0),nw=shots(id,n,false,0),oa=shots(id,n,true,1),na=shots(id,n,false,1);
          o.tab[id]={n,oldHip:old.d10,newHip:nw.d10,oldAds:oa.d10,newAds:na.d10,old1s:old.d1s,new1s:nw.d1s};}
        const a1=shots('akm',10,false,0).seq,a2=shots('akm',10,false,0).seq;o.det={same:J(a1)===J(a2),a1:a1.slice(0,4)};
        A.give('k2c1',1);A.dbg.sel(A.inv.slot.indexOf('k2c1'));ST(30);A.bot=false;
        const rc=A.view.rc,vk=A.view.rk;let m=0;for(let i=0;i<8;i++){A.inv.mag.k2c1=30;A.dbg.fire(1);STd(.072);m=Math.max(m,rc.p,vk.z);}
        o.mid={rc:r3(rc.p),vz:r3(vk.z),vp:r3(vk.p),fpRk:G.people.fp.rk===vk};STd(.05,30);o.rest={p:rc.p,y:rc.y,vp:rc.vp,z:+vk.z.toFixed(5),pk:+vk.p.toFixed(5),r:+vk.r.toFixed(5)};
        A.give('k2c1',1);A.dbg.sel(A.inv.slot.indexOf('k2c1'));ST(30);
        A.bot=true;pl.pit=0;const y0=pl.yaw;A.inv.mag.k2c1=30;A.dbg.fire(1);o.legacy={dp:pl.pit,dy:pl.yaw-y0,k:A.W.k2c1.kick,rc:[A.view.rc.tp,A.view.rc.ty]};A.bot=false;ST(20);
        o.errs=G.errors.slice();return o;})()`);
      const T = r.tab, rows = Object.entries(T).map(([id, t]) => `${id}(${t.n}) hip ${t.oldHip}→${t.newHip} ads ${t.oldAds}→${t.newAds} rest ${t.old1s}→${t.new1s}`);
      console.log('INFO recoil drift (rad, peak |Δaim| during N shots at the fire rate, no mouse; old = previous instant kick, new = spring; rest = 1 s after release):\n  ' + rows.join('\n  '));
      const ok = Object.values(T).every(t => t.oldHip < .02 ? t.newHip < .02 : t.newHip >= t.oldHip * .55 - .01 && t.newHip <= t.oldHip * 1.35 + .004 && t.new1s <= t.newHip * .1 + .002 && t.old1s >= t.oldHip * .9);
      say(ok, 'recoil: per-weapon climb during a burst within 55–135 % of the old kick (difficulty kept) · recovers to ≤ 10 % within 1 s (old: stayed)');
      say(Object.values(T).every(t => t.newAds <= t.newHip + 1e-9), 'recoil: ADS reduces the camera recoil for every weapon');
      say(r.det.same, 'recoil: AKM 10-shot pattern is identical twice from rest (deterministic hash, no Math.random) ' + J(r.det.a1));
      say(r.mid.rc > .02 && r.mid.vz > .005 && r.mid.fpRk && r.rest.p === 0 && r.rest.y === 0 && r.rest.vp === 0 && Math.abs(r.rest.z) < 1e-3 && Math.abs(r.rest.pk) < 1e-3 && Math.abs(r.rest.r) < 1e-3, 'recoil: camera spring view.rc + viewmodel spring view.rk (= G.people.fp.rk) kick then return to 0 ' + J({ mid: r.mid, rest: r.rest }));
      say(true, 'recoil: Math.random call order — checked by verify_diff (mod_arms keeps const R = Math.random, so a page-side wrapper cannot count it)');
      say(Math.abs(r.legacy.dp - r.legacy.k) < 1e-12 && Math.abs(r.legacy.dy) <= r.legacy.k * .35 + 1e-12 && !r.legacy.rc[0] && !r.legacy.rc[1], 'recoil: test-bot path = the old instant kick formula (pitch = kick, |yaw| ≤ .35 kick, no spring) ' + J(r.legacy));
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

  if (want('s3') || want('s4') || want('s5')) { // G2: 스토리 3 · 4 · 5 걸어서 조작 (확장 켬 · 쉬움)
    const [p, logs] = await open(`&lang=ko&diff=easy&god&mods=${MODS}`);
    await p.evaluate(`(()=>{window.KEY=(k,v)=>{G.keys[k]=v?1:0;};window.KEYS0=()=>{for(const k of ['KeyW','KeyA','KeyS','KeyD','ShiftLeft','KeyC','ControlLeft','Space'])G.keys[k]=0;};
      window.STOP=()=>{for(const k of ['story3','story4','story5'])G[k]&&G[k].on&&G[k].stop();ST(2);};// 앞 묶음의 스토리를 끔 (카메라를 덮어쓰지 않게)
      // SLT(me, body, put, ck): 같은 순서로 잼 — 달리기 → 앉기 키 → 슬라이딩 · 다시 쓰기 · 앉기 먼저 · 슬라이드 점프 · 함께 하기 몸 (net.body)
      window.SLT=(me,body,put,ck)=>{const o={};
        const run=n=>{const L=[];for(let i=0;i<n;i++){const x=me.p[0],z=me.p[2];ST(1);const u=G.cam.up;L.push({sl:me.sl>0?1:0,v:r3(Math.hypot(me.p[0]-x,me.p[2]-z)/.05),cr:r3(me.cr),up:r3(Math.hypot(u[0],u[2])),u1:u[1],eye:r3(G.cam.pos[1]-me.p[1]),air:me.j&&me.j.y>0?1:0,sj:me.sj?1:0});}return L;};
        put();KEY('KeyW',1);KEY('ShiftLeft',1);const pre=run(16);o.vRun=pre[15].v;o.eye0=pre[15].eye;o.upRun=Math.max(...pre.map(x=>x.up));o.u1=pre[15].u1;
        KEY(ck,1);const L=[];for(let i=0;i<30;i++){L.push(...run(1));const j=L.findIndex(x=>!x.sl);if(j>=0&&L.length>=j+3)break;}// G3: 끝나고 2 프레임까지 (짧아진 슬라이딩 → 다시 쓰기 시험이 .6 초 안에서 시작)
        const n=L.filter(x=>x.sl).length,k1=L.findIndex(x=>!x.sl);o.first=L[0].sl;o.n=n;o.T=r3((k1+1)*.05);o.dist=r3(L.slice(0,k1+1).reduce((s,x)=>s+x.v*.05,0));o.mv=G.arms.view&&G.arms.view.mv;// G3: 끝나는 프레임까지
        o.peak=Math.max(...L.map(x=>x.v));o.endV=L[k1]?L[k1].v:-1;o.eyeMin=Math.min(...L.map(x=>x.eye));o.upMax=Math.max(...L.slice(0,n).map(x=>x.up));o.crEnd=L[Math.max(0,n-1)].cr;
        o.after=L.slice(n,24).map(x=>x.v);
        KEY(ck,0);ST(1);KEY(ck,1);o.cd=run(4).every(x=>!x.sl);KEY(ck,0);run(14);KEY(ck,1);o.again=run(3).some(x=>x.sl);ST(2);o.body=body();KEY(ck,0);run(24);o.upRest=L.length&&run(1)[0].up;
        KEYS0();put();KEY(ck,1);run(6);KEY('KeyW',1);KEY('ShiftLeft',1);const hc=run(16);o.crouchFirst={slide:hc.some(x=>x.sl),v:hc[15].v};KEYS0();run(10);
        put();KEY('KeyW',1);KEY('ShiftLeft',1);run(16);KEY(ck,1);run(3);const was=me.sl>0;KEY('Space',1);const jj=run(16);KEY('Space',0);const aft=run(6);
        o.sjump={was,air:jj.filter(x=>x.air).map(x=>x.v),sj:jj.some(x=>x.sj),landed:!aft.some(x=>x.air),after:aft.slice(-3).map(x=>x.v),eyeMax:Math.max(...jj.map(x=>x.eye))};KEYS0();run(12);
        return o;};
      return 1;})()`);
    const chk = (t, r, rs, cw) => { // rs 달리기 · cw 앉아 걷기 (총 배율 전) — 기대: 처음 ≈ 1.25 × 달리기 · 끝 = 앉아 걷기 · 거리 1.6 m (G3) · 시간 slT
      const mv = r.mv || r.vRun / rs, cwv = cw * mv, Te = slT(1.25 * r.vRun, cwv);
      say(Math.abs(r.vRun - rs * mv) <= rs * mv * .03 && r.first === 1, `${t}: sprint ${r.vRun} m/s (= ${rs} × mv ${r.mv}) → C starts a slide on the same frame (first ${r.first})`);
      say(Te >= .4 && Math.abs(r.T - Te) <= .051 && Math.abs(r.dist - SLD) <= .1, `${t}: slide lasts ${r.T} s (expected ${Te.toFixed(3)} ≥ .4) over ${r.dist} m (1.6 ± .1)`);
      say(r.peak >= 1.1 * r.vRun && r.peak <= 1.3 * r.vRun && r.endV >= 0 && r.endV <= cwv + .05, `${t}: speed ${r.peak} m/s (≈ 1.25 × ${r.vRun}) → ${r.endV} m/s (crouch walk ${cwv.toFixed(2)})`);
      say(r.eyeMin < r.eye0 - .35 && r.crEnd > .9 && r.upMax > .04 && r.upRun === 0 && r.u1 === 1 && r.upRest === 0, `${t}: eye ${r.eye0} → ${r.eyeMin} m · roll ${r.upMax} while sliding · camera up exactly [0,1,0] when not sliding (${r.upRun}, ${r.upRest})`);
      say(r.cd && r.again, `${t}: no new slide within .6 s (${r.cd}) · slides again after the cooldown (${r.again})`);
      say(!r.crouchFirst.slide && r.crouchFirst.v < cwv + .1, `${t}: holding C then sprinting = crouch walk, no slide ` + J(r.crouchFirst));
      const cap = 1.1 * r.vRun + .05;
      say(r.sjump.was && r.sjump.sj && r.sjump.air.length > 3 && r.sjump.air.every(v => v <= cap) && Math.max(...r.sjump.air) > cwv + .3 && r.sjump.landed && r.sjump.after.every(v => v <= r.vRun + .05), `${t}: slide-jump keeps momentum in the air (${J(r.sjump.air)} ≤ cap ${cap.toFixed(2)}) then normal ${J(r.sjump.after)}`);
      say(r.body && r.body.run && r.body.cr > .5, `${t}: co-op body while sliding = run + crouch (friends see 'slide') ` + J({ run: r.body && r.body.run, cr: r.body && +(+r.body.cr).toFixed(2) }));
    };
    if (want('s3')) {
      const r = await p.evaluate(`(()=>{const S3=G.story3,S=S3.S,me=S3.me;STOP();G.story.begin(3,{beat:'escort',d:{ph:'hall'}});ST(30);S3.bot=false;ST(2);
        const p0=me.p.slice(),y0=me.yaw;const put=()=>{KEYS0();me.p=p0.slice();me.yaw=y0;me.pit=0;me.sl=0;me.slc=0;me.sj=null;S.lock=0;S.fixF=0;ST(6);};
        const o=SLT(me,()=>S3.net.body(),put,'KeyC');o.pre={ko:S.ko,walk:S.walk,cm:S.cm,p:p0.map(r3),y:r3(y0)};
        // 리충성(단검)에는 앉기 키가 없음 → 슬라이딩 없음
        S.ko=0;put();KEY('KeyW',1);KEY('ShiftLeft',1);ST(16);KEY('KeyC',1);let k=0;for(let i=0;i<10;i++){ST(1);k=Math.max(k,me.sl);}KEYS0();o.knife=k;S.ko=1;ST(4);
        o.errs=G.errors.slice();return o;})()`);
      say(r.pre.ko === 1 && r.pre.walk && r.pre.cm === 'fp', 's3: 고혁명 on foot at the hall checkpoint ' + J(r.pre));
      chk('s3', r, 3.8, 1.9 * .5);
      say(r.knife === 0, 's3: no slide as 리충성 (knife segments have no crouch key)');
      say(!r.errs.length, 's3: no G.errors ' + J(r.errs.slice(0, 3)));
    }
    if (want('s4')) {
      const r = await p.evaluate(`(()=>{const S4=G.story4,S=S4.S,me=S4.me;STOP();S4.go('lz');ST(40);S4.bot=false;ST(2);
        const put=()=>{KEYS0();me.p=[0,me.p[1],6];me.yaw=0;me.pit=0;me.sl=0;me.slc=0;me.sj=null;ST(6);};
        const o=SLT(me,()=>S4.net.body(),put,'KeyC');o.pre={mode:S.mode,cm:S.cm,beat:S.beat};
        put();S4.bot=true;let k=0;for(let i=0;i<200;i++){ST(1);k=Math.max(k,me.sl||0);}S4.bot=false;KEYS0();o.bot=k;
        o.errs=G.errors.slice();return o;})()`);
      say(r.pre.mode === 'foot' && r.pre.cm === 'fp', 's4: landing-zone fight on foot ' + J(r.pre));
      chk('s4', r, 5.6, 1.5 * .55); // G3: 달리기 = 1편 (mod_fps 5.6 × 총 배율)
      say(r.bot === 0, 's4: the test bot never slides (200 steps)');
      say(!r.errs.length, 's4: no G.errors ' + J(r.errs.slice(0, 3)));
    }
    if (want('s5')) {
      const r = await p.evaluate(`(()=>{const S5=G.story5,S=S5.S,me=S5.me;STOP();G.story.begin(5);S5.bot=false;S5.go('b2');ST(30);
        const p0=me.p.slice(),y0=me.yaw;const put=()=>{KEYS0();me.p=p0.slice();me.yaw=y0;me.pit=0;me.sl=0;me.slc=0;me.sj=null;S.fixF=0;ST(6);};
        const o=SLT(me,()=>S5.net.body(),put,'ControlLeft');o.pre={mode:S.mode,walk:S.walk,cm:S.cm,beat:S.beat,p:p0.map(r3),y:r3(y0)};
        put();S5.bot=true;let k=0;for(let i=0;i<200;i++){ST(1);k=Math.max(k,me.sl||0);}S5.bot=false;KEYS0();o.bot=k;
        o.errs=G.errors.slice();return o;})()`);
      say(r.pre.mode === 'foot' && r.pre.walk && r.pre.cm === 'fp', 's5: b2 on foot ' + J(r.pre));
      chk('s5', r, 5.6, 1.5 * .55); // G3: 달리기 = 1편 (mod_fps 5.6 × 총 배율)
      say(r.bot === 0, 's5: the test bot never slides (200 steps)');
      say(!r.errs.length, 's5: no G.errors ' + J(r.errs.slice(0, 3)));
    }
    say(!logs.length, 'story page: no console warnings / errors ' + J(logs.slice(0, 3)));
    await p.close();
  }

  if (want('tkw')) {
    const [p, logs] = await open(`&desktop&lang=ko&mods=${TMODS}&tkw=base`);
    let ok = false; for (let i = 0; i < 120 && !ok; i++) { ok = await p.evaluate(`(()=>{ST(2);return !!(G.tkwBase&&G.tkwBase.on&&G.tkwBase.live()&&!G.tkw.busy);})()`); if (!ok) await p.waitForTimeout(150); } // 카드는 실제 시간 (setTimeout) 으로 걷힘
    say(ok, 'tkw: base started (solo)');
    const r = await p.evaluate(`(()=>{const B=G.tkwBase,me=B.dbg.me,o={},S=G.tkwMap.START,K=(k,v)=>{G.keys[k]=v?1:0;};B.dbg.calm();
      const put=()=>{B.dbg.place(S.p.slice(),S.yaw);me.sl=0;me.slc=0;me.sj=null;for(const k of ['KeyW','ShiftLeft','KeyC','ControlLeft','Space'])K(k,0);ST(10);};
      const run=n=>{const L=[];for(let i=0;i<n;i++){const x=me.p[0],z=me.p[2];ST(1);const R={p:[0,0,0],x:new Uint8Array(6),f:0,sh:0};B.net.self(R);L.push({sl:me.sl>0?1:0,v:r3(Math.hypot(me.p[0]-x,me.p[2]-z)/.05),cr:r3(me.cr),run:me.run,f:R.f|0});}return L;};
      put();K('KeyW',1);K('ShiftLeft',1);const pre=run(16);o.vRun=pre[15].v;K('ControlLeft',1);const L=run(24);const n=L.filter(x=>x.sl).length,k1=L.findIndex(x=>!x.sl);
      o.n=n;o.T=r3((k1+1)*.05);o.dist=r3(L.slice(0,k1+1).reduce((s,x)=>s+x.v*.05,0));o.mv=G.arms&&G.arms.view&&G.arms.view.mv||1;o.peak=Math.max(...L.map(x=>x.v));o.flags=L.slice(0,n).map(x=>x.f&144);o.flagAfter=L[n+2]?L[n+2].f&144:-1;
      K('ControlLeft',0);ST(1);K('ControlLeft',1);o.cd=run(4).every(x=>!x.sl);K('ControlLeft',0);K('KeyW',0);K('ShiftLeft',0);run(4);
      o.errs=G.errors.slice();return o;})()`);
    { const Te = slT(1.25 * r.vRun, 3 * .55 * r.mv); say(r.vRun > 5 && Te >= .4 && Math.abs(r.T - Te) <= .051 && Math.abs(r.dist - SLD) <= .1 && r.peak >= 1.1 * r.vRun && r.peak <= 1.3 * r.vRun, `tkw: sprint ${r.vRun} m/s → Ctrl slide ${r.T} s (expected ${Te.toFixed(3)}) over ${r.dist} m (1.6 ± .1) (first frame ${r.peak} m/s of 1.25 × ${r.vRun})`); }
    say(r.flags.slice(3).every(f => f === 144) && r.flagAfter !== 144 && r.cd, `tkw: co-op self flags while sliding = run 16 + crouch 128 (old peers show crouch) · no new slide within the cooldown ` + J({ f: r.flags, after: r.flagAfter, cd: r.cd }));
    say(!r.errs.length && !logs.length, 'tkw: no G.errors / console errors ' + J([...r.errs, ...logs].slice(0, 3)));
    await p.close();
  }
  await b.close();
  console.log(`${bad ? 'FAILED ' + bad : 'ALL PASS'} (${((Date.now() - T0) / 1000).toFixed(0)} s)`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
