'use strict';
/* COOP (1.07 · 온라인 = 친구와 함께 캠페인) — 게임 쪽 연결 (통신은 mod_net · 화면은 mod_lobby). 친구는 늘 같은 편 (서로 맞지 않음)
   방장(0번)이 이야기 · 적 · 아군 · 폭발물 · 처치를 맡고, 손님은 자기 병사만 (이동 · 사격 · 방탄판 · HUD)
   1단계 = 스토리 1 전체 (컷신 · 전투 50 · 꼬리 · 사수 · 장 넘김 카드) → 카드 뒤 모두 방(로비)으로
   컷신: 모두 같은 대본을 돌리되 손님은 방장이 이미 지난 줄까지만 (gate) · 손님 시계는 방장 쪽으로 ×0.8~1.25 로 맞춤 (말하는 중에는 끊지 않음)
     건너뛰기 · 빨리 감기는 방장만 (방장이 건너뛴 줄을 손님도 같은 줄에서 건너뜀) · 대사 · 목소리는 각자 기존 코드가 그대로
   전투: 방장만 적을 만들고 움직임 → 손님에게 20번/초 상태 사진(snap 바이너리) · 손님은 그 사진으로 적 모습(대리)을 만들어 쏨
     손님의 명중 = 방장에게 'hit' (방장이 피해 · 처치 · 누가 잡았는지) · 적 총탄 · 폭발이 손님을 맞히면 방장이 그 손님에게 'dmg'
     바닥 총 · 시신의 방탄판 · 탄약은 사람마다 따로 (각자 줍기 — 서로 뺏지 않음)
   쓰러짐: 예비 방탄판으로 부활 (혼자와 같음) · 없으면 10초 뒤 집결지 (누군가 서 있을 때) · 모두 쓰러지면 2초 뒤 모두 체크포인트부터
   사람 수(N)에 따라: 전투 50 그대로 · 동시에 나오는 적 · 꼬리 · 사수 적 수가 늘어남 (적 체력 · 명중 · 피해는 그대로) · 난이도 · 그래픽 등급(시뮬레이션)은 방 전체가 같음
   2단계 (1.08) = 스토리 2 (마을): 방장이 대본 · 인물 · 모으기/수색/끌기 판정 · 선택 · 실패/다시 하기 · 손님은 자기 병사 (북한군 모습) + 같은 대본 (방장이 지난 줄까지)
     인물 · 문 · 관리위원회 문 · 선택은 방장 사진 (sn 2 · 인물 번호 = G.story2.net.ids) · 모으기 상태는 'x2' · 손님의 [E] (수색 · 데려가기 · 붙잡기 · 문 · 꽉 붙잡기) = 'a2' 부탁 → 방장이 다시 확인
     처형/거절은 방장만 고름 ('c2') · 실패 카드는 모두 ('s2f') · 다시 하기는 방장 → 모두 같은 체크포인트 (go jump s:2) · 스토리 1 장 넘김 → 함께 스토리 2 · 스토리 2 장 넘김 → 방으로
   스토리 5 (주석궁 외부): 방장이 대본 · 손님은 같은 대본 (방장이 지난 줄까지 · 관문 · 확장 구간도 방장이 지나면) · 내 병사 = 국군 아바타 (sn 5) · 다시 하기 · 장면 점프 = 'go' jump s:5 · 늦게 참가 = 지금 장면 · 결말은 같은 대본 · 끝 카드 6초 뒤 모두 방으로 (마지막 온라인 이야기)
   혼자 할 때: K.on=false → 모든 갈림길이 원래 식 그대로 (연결 · 타이머 없음)
   G.coop = {on, play, host, pid, N, NS, QL, ep, scope, by, hs, kc, lv, at(k), seat(), gate(n,i), sk(x), skip(n,row), emit(t,m), advance(n), …} · 시험 훅 G.coop.test (?step · localhost) */
{
  const PP=G.people,{hypot,min,max,abs,sin,cos,atan2,PI,round,sqrt}=Math,cl=G.clamp,R=Math.random;
  const tst=G.params.has('step')||/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const SEAT=[[13,'D'],[13,'E'],[13,'F'],[12,'D'],[12,'E'],[12,'F'],[14,'E'],[14,'F'],[15,'D'],[15,'E']];// 좌석 (0번 = 김민철 13D 그대로 · 분대 · 승객 자리 피함)
  const STAND=[1.55,2.4,3.95,-1.45,5.75,-2.25,6.55,-3.05,7.35,-3.85];// 선 자리 · 전투 시작 자리 (통로 x 0 · 기체 z — 0번 = 1.05 그대로)
  const POSE=['stand','walk','run','aim','fire','crouch','kneel','dead','hit','throw','stumble','sit','brace','sleep','handsup','cower','drag','grip','escort','held','point','salute','shake'];
  const pIdx=s=>{const i=POSE.indexOf(s);return i<0?0:i;};
  let GUN=null;const guns=()=>GUN||(GUN=['',...Object.keys(G.arms&&G.arms.W||{}).sort(),'rifle','ak','pistol','none']);// 'none' (1.12): 주먹 · 4번 칸 (총 없이 든 손)
  const gIdx=s=>{const i=guns().indexOf(s||'');return i<0?0:i;},gName=i=>guns()[i]||'';
  const gCur=()=>{const A=G.arms,c=A&&A.cur,w=c&&A.W&&A.W[c];return !c?'':w&&!w.nog?c:'none';};// 1.12 내 손: 총 이름 · 주먹 · 수류탄 · 화염병 · 갈고리 · 수갑 = 'none' (mod_arms W 의 자리 표시 항목 nog 은 총이 아님)
  const avG=(r,d)=>r.gun==='none'?0:r.gun||d;// 1.12 친구 모습의 총: 'none' = 총 없음
  const AV0=900,QM=50,ALLY=65001;// 손님 모습 얼굴 seed · 위치 1/50 m · 아군 번호
  const SEG={fight:1,tail:2,defend:3},SEGN=['','fight','tail','defend'],PH={ret:0,brk:1,wave:2},PHN=['ret','brk','wave'];
  const K={on:false,play:false,host:false,pid:-1,N:1,NS:1,QL:0,ep:0,scope:0,by:-1,hs:0,lv:'normal',kc:{},H:null,row:-1,lastRow:-1,skq:[],away:0,hp:0,wipeT:0,wt:0,wait:0,ing:new Set(),lost:0,wjoin:0,
    sn:1,st0:1,sk2:1,x2j:'',x2t:0};// sn = 지금 같이 하는 스토리 · st0 = 방에서 고른 시작 스토리 · sk2 = 방장 스토리 2 빨리 감기 · x2j/x2t = 마지막으로 보낸 모으기 상태
  const MAXS=5;// 온라인으로 함께할 수 있는 마지막 스토리 (1.09: 1 ~ 5 · 스토리 5 = 마지막 · 끝나면 모두 방으로)
  const ONS=[1,2,3,4,5];// 온라인으로 붙은 스토리 (방 고르기)
  const RP=new Map(),AV=new Map(),G2=new Map(),RM=new Map(),PX=new Map(),GONE=new Set(),KQ=new Map(),R2=new Map();// 다른 사람 상태 · 모습 · 방장: 손님 정보 · 손님: 받은 인물 기록 · 적 대리 · 지운 번호 · 대리 전 처치 · 스토리 2 인물 기록
  let pxE=null,nidSeq=0,prevN=new Set(),seq=0,iseq=0,lastSeq=-1,cache=null,cacheT=-1,shots=0,shotT=-9;
  const NETOK=()=>!!G.net;
  const S1=()=>G.story&&G.story.S,FP=()=>G.fps&&typeof G.fps.start==='function'?G.fps:null,FN=()=>{const F=FP();return F&&F.net;};
  const S2=()=>G.story2&&G.story2.on&&G.story2.net?G.story2:null,CS=()=>{const s=SX()||X5();return s?s.S:S1();};// 지금 대본 (줄 · 시계)
  const S3=()=>G.story3&&G.story3.on&&G.story3.net?G.story3:null,S4=()=>G.story4&&G.story4.on&&G.story4.net?G.story4:null;// 스토리 3 (주석궁) · 4 (폐허 서강)
  const SX=()=>K.sn===2?S2():K.sn===3?S3():K.sn===4?S4():null,XS=SX;// 자기 병사를 보내는 스토리 모듈 (2 · 3 · 4 — 5 는 X5)
  function body2(){const b=SX().net.body();return {p:[b.p[0],b.p[1] + b.jy,b.p[2]],yaw:b.yaw,pit:b.pit,cr:b.cr||0,ins:0,mv:b.mv,dead:!!b.dead,ads:G.arms&&G.arms.inp&&G.arms.inp.ads?1:0,run:b.run};}// 스토리 2 · 3 · 4 내 병사 (점프 높이 포함)
  function body3(){return body2();}
  /* ── 스토리 5 (주석궁 외부 · 온라인): 방장이 대본 · 손님은 같은 대본 (방장이 지난 줄까지) · 내 병사 = 아바타 (국군 모습) · 결말은 방장의 결과를 같은 대본으로 봄 · 끝나면 모두 방으로 ── */
  const S5=()=>G.story5&&G.story5.on&&G.story5.net?G.story5:null,X5=()=>K.sn===5&&S5();// 지금 함께 하는 스토리 5
  function body5(){const b=S5().net.body();return {p:[b.p[0],b.p[1],b.p[2]],yaw:b.yaw,pit:b.pit,cr:b.cr||0,ins:0,mv:b.mv,dead:!!b.dead,ads:G.arms&&G.arms.inp&&G.arms.inp.ads?1:0,run:b.run,fp:b.fp};}// 스토리 5 내 병사 (발 자리)
  function lateGo5(pid){const s5=S5(),S=s5.S;sd(pid,goMsg({late:1,s:5,beat:S.beat||'intro',kc:K.kc,st:S.t}));K.ing.add(pid);ingSend();}// 스토리 5 에 늦게 들어옴: 방장의 지금 장면부터
  const now=()=>performance.now();
  const bc=m=>G.net&&G.net.bcast(m),sd=(pid,m)=>G.net&&G.net.send(pid,m);
  const ros=()=>G.net&&G.net.room&&G.net.room.roster||[];

  /* ── 자리 (스토리 1 무대) ── */
  function at(k){const s=K.pid>0&&K.pid<10?K.pid:0,z=STAND[s];
    if(k==='stand') return s?[0,1.62,z]:[0,1.62,1.55];
    if(k==='spawn') return s?[0,0,z]:[0,0,1.6];
    if(k==='eye') return s?[0,1.62,z]:[0,1.62,1.6];
    return [0,0,0];}
  const seat=()=>SEAT[K.pid>0&&K.pid<10?K.pid:0];
  function roff(seg){// 집결지 · 체크포인트 자리 차이 (평면 x,z → 월드): 전투 = 자기 시작 자리라 0
    if(seg==='fight'||K.pid<=0) return [0,0,0];
    const k=K.pid,C=G.cabin,a=C.w([(k % 3 - 1)*.6,0,-(k/3|0)*.7]),o=C.w([0,0,0]);return [a[0]-o[0],0,a[2]-o[2]];
  }

  /* ── 사람들 ── */
  const me=()=>{const F=FP(),p=F&&F.pl;return p?{pid:K.pid,p:p.p,cr:p.cr,ins:p.ins,dead:!!p.dead,away:K.away,fps:F.on,eh:1.62-.62*p.cr,mv:p.mv,me:1,pl:p}:null;};
  const fresh=r=>!!r&&now()-r.ts<(tst?1500:400);
  function present(r){// 적이 노릴 수 있음 · 쓰러짐 확인에 셈 (자리 비움 · 끊김 · 아직 안 들어옴 제외)
    if(!r||r.away||!r.fps||!fresh(r)) return false;
    const q=ros().find(x=>x.pid===r.pid);return !!q&&q.st==='ok'&&(!K.host||K.ing.has(r.pid));
  }
  function here2(r){// 방장 (스토리 2): 판정에 셈 — 지금 마을에 있고 자리를 비우지 않음 (3초 안에 입력 · 끊긴 · 나간 사람 제외)
    if(!r||r.away||!r.fps||!(now()-r.ts<3000)||!K.ing.has(r.pid)) return false;
    const q=ros().find(x=>x.pid===r.pid);return !!q&&q.st==='ok';
  }
  function players(){// 방장: [나(0)] + 들어온 손님 (살아 있고 지금 전투 중)
    const L=[];const m=me();if(m&&m.fps&&!m.away) L.push(m);
    for(const r of RP.values()) if(present(r)) L.push(r);
    return L;
  }
  const chestOf=pid=>{if(pid===K.pid||pid==null){const m=me();return m?[m.p[0],m.p[1]+1.25-.5*m.cr,m.p[2]]:[0,0,0];}const r=RP.get(pid);return r?[r.p[0],r.p[1]+1.25-.5*r.cr,r.p[2]]:chestOf(K.pid);};// 없는 사람 → 나 (방장)
  const eyeOf=r=>[r.p[0],r.p[1]+(r.eh||1.55),r.p[2]];
  function pp(pid){if(pid===K.pid||pid==null) return FP().pl;const r=RP.get(pid);return r&&present(r)?r:FP().pl;}// 적이 노리는 사람 (없으면 방장)
  function nPresent(){let n=1;for(const r of RP.values()){const q=ros().find(x=>x.pid===r.pid);if(q&&q.st==='ok'&&K.ing.has(r.pid)&&!r.away) n++;}return min(10,n);}
  function allDown(){// 방장: 전투에 있는 모든 사람이 쓰러짐 (자리 비움 · 끊긴 사람 제외)
    const F=FP();if(!F||!F.on) return false;
    if(!F.pl.dead) return false;
    for(const r of RP.values()) if(present(r)&&!r.dead) return false;
    return true;
  }
  function allOut(){// 방장: 다시 하기 조건 — 모두 쓰러졌고 아무도 예비 방탄판으로 일어날 수 없음 (손님 입력이 4초 안에 왔으면 셈)
    const F=FP();if(!F||!F.on||!F.pl.dead||!K.wait) return false;
    for(const r of RP.values()){if(r.away||!r.fps||!(now()-r.ts<4000)||!K.ing.has(r.pid)) continue;const q=ros().find(x=>x.pid===r.pid);if(!q||q.st!=='ok') continue;if(!r.dead||!r.wait) return false;}
    return true;
  }
  function anyUp(){// 나 말고 서 있는 사람이 있는가 (집결지 부활 조건)
    for(const r of RP.values()) if(r.fps&&fresh(r)&&!r.dead&&!r.away) return true;
    return false;
  }
  const any=f=>{const m=me();if(m&&f(m)) return true;for(const r of RP.values()) if(r.fps&&fresh(r)&&f(r)) return true;return false;};

  /* ── 사람 수 배율 ── */
  const fN=()=>min(3,1+.35*(K.NS-1));
  const tot=x=>K.NS>1?round(x*fN()):x;
  const extra=(base,QL)=>K.NS>1?max(0,min(round(1.5*(K.NS-1)),(QL?20:14)-base)):0;
  const rate=()=>K.NS>1?sqrt(K.NS):1;
  const capAdd=c=>K.NS>1?round(c*(min(2,1+.25*(K.NS-1))-1)):0;

  /* ── 적이 고르는 표적 (방장) ── */
  function pick(e,eye,los,A,chest,AR){
    const F=FP(),pl=F.pl,opts=[];
    const ps=[];
    if(!pl.dead&&!K.away){const pe=[pl.p[0],pl.p[1]+1.55-.55*pl.cr,pl.p[2]];if(los(eye,pe)) ps.push({pl:1,p:pe,pid:K.pid,q:AR.quiet,d:hypot(pe[0]-eye[0],pe[2]-eye[2])});}
    for(const r of RP.values()){if(!present(r)||r.dead) continue;const c=[r.p[0],r.p[1]+1.5-.55*r.cr,r.p[2]];if(hypot(c[0]-eye[0],c[2]-eye[2])<80&&los(eye,eyeOf(r))) ps.push({pl:2,p:c,pid:r.pid,q:r.quiet,d:hypot(c[0]-eye[0],c[2]-eye[2])});}
    ps.sort((a,b)=>a.d-b.d);opts.push(...ps);
    if(ps.length) e.seen=F.net.T;
    for(const a of A){const c=chest(a.P);if(hypot(...V3.sub(c,eye))<40&&los(eye,c)) opts.push({a,p:c});}
    const k=opts.length?(opts[0].pl&&R()<(opts[0].q?.35:.65)?opts[0]:opts[(R()*opts.length)|0]):null;
    if(k&&k.pl) e.tq=k.pid;
    return k;
  }
  function vis1(eye,los){// RPG 사수: 가장 가까운 보이는 사람
    let b=null,bd=1e9;
    for(const r of players()){if(r.dead) continue;const pe=[r.p[0],r.p[1]+1.4-.5*r.cr,r.p[2]],d=hypot(pe[0]-eye[0],pe[2]-eye[2]);if(d<bd&&los(eye,pe)){bd=d;b={pl:r.me?1:2,pid:r.pid,p:pe};}}
    return b;
  }
  function near(p){// 돌진: 가장 가까운 사람
    let b=FP().pl,bd=1e9;for(const r of players()){if(r.dead) continue;const d=hypot(r.p[0]-p[0],r.p[2]-p[2]);if(d<bd){bd=d;b=r.me?r.pl:r;}}return b;
  }
  function anyLos(c,los){for(const r of players()) if(los(eyeOf(r.me?{p:r.p,eh:1.6}:r),c)) return true;return false;}
  function camp(){// 수류탄: 한 자리에 가장 오래 머문 사람 {pid,p,t}
    const H=G.hazard,F=FP();let b={pid:K.pid,p:F.pl.p,t:F.pl.dead?0:H.camper(F.pl.p)};
    for(const r of RP.values()){if(!present(r)||r.dead) continue;const t=campT(r);if(t>b.t) b={pid:r.pid,p:r.p,t};}
    return b;
  }
  function campT(r){const c=r.cs||(r.cs=[]),t=now()/1000,z=c[c.length - 1];if(!z||t-z[0]>=.25){c.push([t,r.p[0],r.p[2]]);while (c.length&&t-c[0][0]>30) c.shift();}
    let t0=t;for(let i=c.length - 1;i>=0;i--){const s=c[i];if(hypot(s[1]-r.p[0],s[2]-r.p[2])>=2) break;t0=s[0];}return t-t0;}
  function env(pid){// 폭발물: 그 사람을 노린 탄 (로켓은 그 사람 가슴 가까이에서 터짐 · 피해는 boom 이 모두에게)
    const F=FN();if(pid===K.pid||pid==null) return F.env;
    return Object.assign({},F.env,{chest:()=>chestOf(pid),pid});
  }

  /* ── 적 사격이 다른 사람을 맞힘 (방장) ── */
  function shoot(e,tg,d,dif){
    const r=RP.get(tg.pid);if(!present(r)||r.dead) return 0;
    const F=FN();if(!F.los(PP.eye(e.P),eyeOf(r))) return 0;// 엄폐 뒤 = 빗나감
    const acc=cl(.035+(r.ex||0)*.045,.035,.26)*(r.cr>.5?.6:1)*(r.mv>3?.65:1)*(d<7?1.3:d>22?.55:1)*dif('aim');
    if(R()>=acc) return 0;
    const m=PP.muzzle(e.P);sd(r.pid,{t:'dmg',ep:K.ep,k:'b',dm:6+R()*6,from:[m[0],m[1],m[2]]});return 1;
  }
  function boom(k,o,p){// 적 폭발물이 터짐 (방장): 반경 안 · 가려지지 않은 사람 모두 (나 = 바로 · 손님 = dmg)
    const H=G.hazard,F=FN();if(!F||!FP().on||H.owner()!=='s1') return;
    const b=Object.assign({},H.HZ.blast[k],o.R!=null&&{R:o.R},o.near!=null&&{near:o.near},o.P!=null&&{P:o.P});
    const one=(c,f)=>{const v=[c[0]-p[0],c[1]-p[1],c[2]-p[2]],dd=hypot(...v);if(dd>=b.R) return;
      const q=[p[0],p[1]+H.HZ.lift,p[2]],w=[c[0]-q[0],c[1]-q[1],c[2]-q[2]],wl=hypot(...w);
      if(wl>1e-3&&F.solid(q,[w[0]/wl,w[1]/wl,w[2]/wl],wl)<wl-H.HZ.los) return;
      const near=dd<b.near;f({k,p:p.slice(),d:dd,near,plate:near?null:b.P*(1-dd/b.R)**1.5});};
    const pl=FP().pl;if(!pl.dead&&!pl.end&&!K.away) one(chestOf(K.pid),x=>F.hz(Object.assign(x,{plate:x.near?Infinity:x.plate})));
    for(const r of RP.values()) if(present(r)&&!r.dead) one(chestOf(r.pid),x=>sd(r.pid,{t:'dmg',ep:K.ep,k:'hz',b:x}));
  }
  // 폭발물 만들 때 (방장 · 스토리 1 적 시뮬레이션 안에서만): 손님에게 같은 탄을 보여 줌 (피해 없는 거울) · 피해는 boom
  if(G.hazard) for(const k of ['nade','rocket']){
    const f0=G.hazard[k];
    G.hazard[k]=function(a,b,e,o){
      if(!(K.on&&K.play&&K.host&&K.hs)) return f0.apply(this,arguments);
      o=o||{};const o2=Object.assign({},o,{onImpact:p=>{o.onImpact&&o.onImpact(p);boom(k,o2,p);}}),e2=Object.assign({},e,{hit:()=>{}});
      const q=f0.call(this,a,b,e2,o2);
      if(q){const oo={};for(const x in o) typeof o[x]==='number'||typeof o[x]==='boolean'?oo[x]=o[x]:0;bc({t:'hz',ep:K.ep,k,a:[...a].slice(0,3),b:[b[0],b[1]==null?null:b[1],b[2]],o:oo,pid:e&&e.pid!=null?e.pid:K.pid});}
      return q;
    };
  }

  /* ── 모습 (다른 사람) ── */
  const clear0=PP.clear,ray0=PP.ray;
  PP.clear=function(){clear0.call(PP);if(AV.size) for(const P of AV.values()) PP.list.unshift(P);};// 장면을 새로 세워도 친구 모습은 남음 (맨 앞 = 그리기 상한 안)
  PP.ray=function(){// 친구 모습은 총알이 지나감 (서로 맞지 않음)
    if(!AV.size) return ray0.apply(PP,arguments);
    const s=[];for(const P of AV.values()){s.push(P.vis);P.vis=false;}
    try {return ray0.apply(PP,arguments);} finally {let i=0;for(const P of AV.values()) P.vis=s[i++];}
  };
  function avSync(){
    const want=new Set(),kd=K.sn===2?'nk':K.sn===3?'suit':'rok',gk=K.sn===2?'akm':K.sn===3?'pistol':'k2c1';// 스토리 2 = 북한군 모습 (AKM) · 3 = 양복 (권총)
    if(K.play) for(const r of ros()) if(r.pid!==K.pid&&K.ing.has(r.pid)) want.add(r.pid);
    for(const [pid,P] of AV) if(!want.has(pid)||P._k!==kd){PP.remove(P);AV.delete(pid);want.has(pid)||tags.del(pid);}
    for(const pid of want) if(!AV.has(pid)){const P=PP.add(kd,{p:[0,0,0],yaw:0,pose:K.sn===1||K.sn===3?'sit':'stand',gun:gk,seed:AV0 + 13*pid});P.vis=false;P._av=pid;P._k=kd;AV.set(pid,P);}
  }
  const wrp=a=>atan2(sin(a),cos(a));
  function avPose(dt){
    const S=S1(),F=FP(),C=G.cabin;if(!S) return;
    if(K.sn>=2&&K.sn<=5){// 스토리 2 ~ 5: 그 사람이 보낸 자리 그대로 (컷신 자리도 각자 — 방장 뒤 줄)
      const on=!!(K.sn===5?S5():SX());
      for(const [pid,P] of AV){
        const r=RP.get(pid);if(!on||!r||!r.fps||!fresh(r)){P.vis=false;continue;}
        if(P.M){P.M=null;}sm(P.p,r.p,dt,12);P.yaw=P._fy=P._fy==null?r.yaw:P._fy + wrp(r.yaw-P._fy)*min(1,dt*14);
        const f=[sin(r.yaw)*cos(r.pit),sin(r.pit),cos(r.yaw)*cos(r.pit)],e=[r.p[0],r.p[1]+1.55,r.p[2]];
        P.gun=avG(r,K.sn===2?'akm':K.sn===3?'pistol':'k2c1');P.vis=true;P.dead=false;P.pose=r.dead?'dead':r.cr>.5&&r.run?'slide':r.run?'run':(r.mv||0)>.6?'walk':r.ads?'aim':'stand';// 쓰러진 친구 = 쓰러진 모습 (1.11: 스토리 2 ~ 5)
        P.aim=!r.dead&&(r.ads||r.fire)?[e[0]+f[0]*20,e[1]+f[1]*20,e[2]+f[2]*20]:null;P.look=[e[0]+f[0]*5,e[1]+f[1]*5,e[2]+f[2]*5];
        r.fire&&!r.dead&&fireFx(P,P._fx||(P._fx={t:0}),dt,/pistol|bds/.test(P.gun)?'pistol':'rifle');// 친구가 쏘는 모습 (보기만 · 1.11: 스토리 2 ~ 5)
      }
      return;
    }
    for(const [pid,P] of AV){
      const r=RP.get(pid),inF=F&&F.on&&r&&r.fps&&fresh(r);
      if(inF){
        if(P.M){P.M=null;P.p=r.p.slice();}
        sm(P.p,r.p,dt,12);P.yaw=P._fy=P._fy==null?r.yaw:P._fy + wrp(r.yaw-P._fy)*min(1,dt*14);
        const f=[sin(r.yaw)*cos(r.pit),sin(r.pit),cos(r.yaw)*cos(r.pit)],e=[r.p[0],r.p[1]+(r.eh||1.5),r.p[2]];
        P.gun=avG(r,'k2c1');P.vis=true;P.dead=!!r.dead;
        P.pose=r.dead?'dead':r.cr>.5&&r.run?'slide':r.fire?'fire':r.ads?'aim':r.cr>.5?'crouch':r.run?'run':r.mv>.6?'walk':'stand';
        P.aim=r.dead||!(r.fire||r.ads)?null:[e[0]+f[0]*20,e[1]+f[1]*20,e[2]+f[2]*20];P.look=r.dead?null:[e[0]+f[0]*5,e[1]+f[1]*5,e[2]+f[2]*5];
        r.fire&&!r.dead&&fireFx(P,P._fx||(P._fx={t:0}),dt,'r556');
      } else if(S.on&&S.cm!=='title'&&C){
        P._fy=null;P.M=C.M;P.dead=false;P.aim=null;P.look=null;P.vis=true;P.gun='k2c1';
        if(S.cm==='stand'||S.cm==='fps'){P.p=[0,0,STAND[pid]||1];P.yaw=.55;P.pose='stand';}
        else {const s=C.seat(...SEAT[pid]||SEAT[1]);P.p=s.p.slice();P.yaw=0;P.pose=S.sh>.8?'brace':'sit';}
      } else P.vis=false;
    }
  }
  function sm(p,t,dt,k){const d=hypot(t[0]-p[0],t[1]-p[1],t[2]-p[2]);if(d>4){p[0]=t[0];p[1]=t[1];p[2]=t[2];return;}const a=min(1,dt*k);p[0]+=(t[0]-p[0])*a;p[1]+=(t[1]-p[1])*a;p[2]+=(t[2]-p[2])*a;}
  function fireFx(P,s,dt,snd){// 쏘는 모습 (손님 화면의 적 · 아군 · 친구): 예광탄 · 총구 불꽃 · 소리 — 보기만 (피해는 방장이)
    if(!P._ok||!P.aim||!G.fx) return;
    if((s.t-=dt)>0) return;s.t=.11 + R()*.09;
    const m=PP.muzzle(P),o=[m[0],m[1],m[2]],a=P.aim,d=hypot(a[0]-o[0],a[1]-o[1],a[2]-o[2])||1,ms=.35 + d*.03;
    const tp=[a[0]+(R()-.5)*ms*2,a[1]+(R()-.6)*ms,a[2]+(R()-.5)*ms*2],dl=hypot(tp[0]-o[0],tp[1]-o[1],tp[2]-o[2])||1,dd=[(tp[0]-o[0])/dl,(tp[1]-o[1])/dl,(tp[2]-o[2])/dl];
    try {G.fx.tracer(o,dd,320,0);G.fx.burst('muzzle',o,{size:.025,dir:dd});G.addLight(o,[1,.7,.35],2.5,4,.05);G.sfx.play(snd,{pos:o,gain:.6});} catch (e){}
  }

  /* ── 호출 부호 꼬리표 (전투 · 선 자세) ── */
  const tags={el:null,m:new Map(),
    get(pid){if(!this.el){G.css(`#cst{position:absolute;inset:0;pointer-events:none;overflow:hidden}#cst div{position:absolute;left:0;top:0;transform:translate(-999px,0);font:700 12px system-ui;letter-spacing:.12em;color:#bfe6ff;text-shadow:0 0 2px #000,0 1px 3px #000;white-space:nowrap}#cst div i{font-style:normal;color:#ffd27a;margin-left:.5em}#cst div.dn{color:#ff9a8a}`);this.el=G.el('div',{id:'cst'});}
      let t=this.m.get(pid);if(!t){t=G.el('div',{},this.el);G.el('span',{textContent:G.net?G.net.cs(pid):String(pid)},t);t._i=G.el('i',{textContent:'자리 비움'},t);t._i.style.display='none';this.m.set(pid,t);}return t;},
    del(pid){const t=this.m.get(pid);t&&t.remove();this.m.delete(pid);},
    hide(){for(const t of this.m.values()) t.style.transform='translate(-999px,0)';}};
  function tagDraw(){
    const S=S1(),F=FP(),s2=SX(),s5=X5(),show=K.play&&(s5?s5.S.bk<.5:s2?s2.S.cm==='fp'&&s2.S.bk<.5:S&&(F&&F.on||S.cm==='stand'));
    if(!show){tags.hide();return;}
    for(const [pid,P] of AV){
      const t=tags.get(pid);let s=null;
      if(P.vis!==false&&P._ok){const e=PP.eye(P);s=G.project([e[0],e[1]+.42,e[2]]);}
      if(!s||!(s[2]>0)){t.style.transform='translate(-999px,0)';continue;}
      t.style.transform=`translate(${(s[0]-30).toFixed(0)}px,${(s[1]-10).toFixed(0)}px)`;
      const r=RP.get(pid),aw=!!(r&&r.away);aw!==t._aw&&(t._aw=aw,t._i.style.display=aw?'':'none');
      const dn=!!(r&&r.dead);dn!==t._dn&&(t._dn=dn,t.classList.toggle('dn',dn));
    }
  }

  /* ── 바이너리: 상태 사진 (방장 → 손님) · 입력 (손님 → 방장) ── */
  const I16=v=>max(-32767,min(32767,round(v*QM))),YB=a=>((round(a/(2*PI)*256) % 256)+256) % 256,BY=b=>b/256*2*PI;
  function header(v,o,pc){
    const S=CS(),F=FP(),sx=SX(),s2=K.sn===2&&sx,s5=X5(),fo=!sx&&!s5&&!!(F&&F.on),sg=fo&&F.net?F.net.sg:null;
    v.setUint8(0,0x53);v.setUint8(1,K.ep);v.setUint16(2,seq,true);v.setUint8(4,pc);
    v.setUint8(5,(G.paused||document.hidden?1:0)|(fo?2:0)|(S&&S.on?4:0)|(fo&&F.pl.end?8:0));
    v.setUint16(6,S?min(65535,S.i):0,true);v.setFloat32(8,S?S.t:0,true);v.setUint8(12,K.skL||1);
    v.setUint8(13,(fo?SEG[F.seg]||0:0)|((sg&&PH[sg.ph]||0)<<4));
    if(s2){// 스토리 2: 부순 문 (집 번호 비트) · 관리위원회 문 · 방장의 선택 (1 처형 · 2 거절)
      const vs=G.village&&G.village.S||{},d=vs.doors||[];let m=0;for(let i=0;i<16;i++) d[i]&&(m|=1<<i);
      v.setUint16(14,m,true);v.setUint8(16,vs.office?1:0);v.setUint8(17,s2.S.choice==='execute'?1:s2.S.choice==='refuse'?2:0);v.setUint8(18,0);
    } else {v.setUint16(14,fo?F.S.kills:0,true);v.setUint16(16,fo?F.S.total:0,true);v.setUint8(18,sg?sg.wave|0:0);}
    v.setFloat32(20,sg&&sg.bt||0,true);v.setFloat32(24,o[0],true);v.setFloat32(28,o[1],true);v.setFloat32(32,o[2],true);
    v.setUint8(38,sx||s5?K.sn:1);// 스토리 번호 (1 ~ 5)
  }
  function build(){// 이번 틱의 공통 기록 (손님마다 다시 만들지 않음)
    const s2=K.sn===3?null:SX();
    if(s2){// 스토리 2 · 4: 원점 0 (마을 좌표 ±150 m) · 사람 = 나 + 손님 · 인물 = 대본 인물 (고정 번호)
      const P=[],L=[],b=body2();
      P.push({pid:K.pid,f:(b.dead?1:0)|(K.away?2:0)|(shotT>now()-150?4:0)|(b.ads?8:0)|(b.run?16:0)|32,p:b.p,yaw:b.yaw,pit:b.pit,gun:gCur()||(K.sn===2?'akm':'k2c1'),cr:K.sn===4&&b.run&&b.cr>.5?b.cr:0,ins:0});// G2: 스토리 4 앉음은 예전처럼 안 보냄 — 슬라이딩(달림 + 앉음)일 때만 (친구 화면 'slide' 자세)
      for(const r of RP.values()) if(r.fps&&fresh(r)&&K.ing.has(r.pid)) P.push({pid:r.pid,f:(r.dead?1:0)|(r.away?2:0)|(r.fire?4:0)|(r.ads?8:0)|(r.run?16:0)|32,p:r.p,yaw:r.yaw,pit:r.pit,gun:r.gun,cr:K.sn===4&&r.run&&r.cr>.5?r.cr:0,ins:0});
      for(const [nid,Q] of s2.net.ids()) L.push({nid,P:Q});
      return {o:[0,0,0],P,L,sgm:[]};
    }
    if(K.sn===3&&S3()){// 스토리 3: 사람 = 나 + 손님 · 1.10 적 · 리충성 · 고혁명 = 방장 것 (L)
      const P=[],b=body3();
      P.push({pid:K.pid,f:(b.dead?1:0)|(K.away?2:0)|(shotT>now()-150?4:0)|(b.ads?8:0)|(b.run?16:0)|32,p:b.p,yaw:b.yaw,pit:b.pit,gun:gCur()||'pistol',cr:b.cr,ins:0});
      for(const r of RP.values()) if(r.fps&&fresh(r)&&K.ing.has(r.pid)) P.push({pid:r.pid,f:(r.dead?1:0)|(r.away?2:0)|(r.fire?4:0)|(r.ads?8:0)|(r.run?16:0)|32,p:r.p,yaw:r.yaw,pit:r.pit,gun:r.gun,cr:r.cr||0,ins:0});
      const sgm=[],st=G.story&&G.story.SG;if(st&&st.f>=G.frame-2) for(const p of st.L||[]) sgm.length<3&&p&&sgm.push(p);// 남은 적 ▼ 표지 (방장의 몰이)
      return {o:[0,0,0],P,L:L3(),sgm};
    }
    if(X5()){const P=[],b=body5();// 스토리 5: 원점 0 · 사람 = 나 + 손님 · 적 = 방장 (1.10 — 인물은 각자 대본)
      P.push({pid:K.pid,f:(b.dead?1:0)|(K.away?2:0)|(shotT>now()-150?4:0)|(b.ads?8:0)|(b.run?16:0)|32,p:b.p,yaw:b.yaw,pit:b.pit,gun:gCur()||'k2c1',cr:b.cr,ins:0});
      for(const r of RP.values()) if(r.fps&&fresh(r)&&K.ing.has(r.pid)) P.push({pid:r.pid,f:(r.dead?1:0)|(r.away?2:0)|(r.fire?4:0)|(r.ads?8:0)|(r.run?16:0)|32,p:r.p,yaw:r.yaw,pit:r.pit,gun:r.gun,cr:r.cr||0,ins:0});
      return {o:[0,0,0],P,L:s5L(),sgm:[]};
    }
    const F=FP(),fo=!!(F&&F.on),o=G.cabin?G.cabin.w([0,0,0]).map(x=>round(x)):[0,0,0],L=[],P=[];
    if(fo){
      const pl=F.pl;
      P.push({pid:K.pid,f:(pl.dead?1:0)|(K.away?2:0)|(shotT>now()-150?4:0)|(F.pl.ads>.5?8:0)|(pl.run||pl.sl?16:0)|32|(K.wait?64:0),p:pl.p,yaw:pl.yaw,pit:pl.pit,gun:gCur(),cr:pl.cr,ins:pl.ins});
      for(const r of RP.values()) if(r.fps&&fresh(r)&&K.ing.has(r.pid)) P.push({pid:r.pid,f:(r.dead?1:0)|(r.away?2:0)|(r.fire?4:0)|(r.ads?8:0)|(r.run?16:0)|32|(r.wait?64:0)|(r.quiet?128:0),p:r.p,yaw:r.yaw,pit:r.pit,gun:r.gun,cr:r.cr,ins:r.ins});
      const E=F.E(),A=F.net.A;
      for(const e of E){const Q=e.P;if(!e.nid) continue;if(Q.dead&&(seq + e.nid) % 10) continue;L.push({nid:e.nid,P:Q});}
      A.forEach((a,i)=>L.push({nid:ALLY + i,P:a.P}));
    }
    const sgm=[];const st=G.story&&G.story.SG;if(fo&&st&&st.f>=G.frame-2) for(const p of st.L||[]) sgm.length<3&&p&&sgm.push(p);// 남은 적 ▼ 표지 (자리)
    return {o,P,L,sgm};
  }
  function snapper(pid){
    const t=now();if(!cache||t-cacheT>25){cache=build();cacheT=t;seq=(seq + 1)&65535;}
    const {o,P,L,sgm}=cache,out=[];
    let buf=new ArrayBuffer(1100),v=new DataView(buf),n=40,np=0,ne=0;
    const head=()=>{v.setUint8(37,sgm.length);for(const x of sgm){v.setInt16(n,I16(x[0]-o[0]),true);v.setInt16(n+2,I16(x[1]-o[1]),true);v.setInt16(n+4,I16(x[2]-o[2]),true);n+=6;}};
    head();
    const PL=P.filter(x=>x.pid!==pid);
    for(const r of PL){
      v.setUint8(n,r.pid);v.setUint8(n+1,r.f);v.setInt16(n+2,I16(r.p[0]-o[0]),true);v.setInt16(n+4,I16(r.p[1]-o[1]),true);v.setInt16(n+6,I16(r.p[2]-o[2]),true);
      v.setUint8(n+8,YB(r.yaw));v.setInt8(n+9,max(-127,min(127,round(r.pit/1.4*127))));v.setUint8(n+10,gIdx(r.gun));v.setUint8(n+11,(min(15,round((r.cr||0)*15)))|((r.ins&3)<<4));n+=12;np++;
    }
    const fin=()=>{v.setUint8(19,np);v.setUint8(36,ne);out.push(buf.slice(0,n));};
    for(const x of L){
      const Q=x.P,M=!!Q.M,aim=K.sn!==2&&Q.aim&&!Q.dead,sz=14+(aim?6:0);// 스토리 2 인물의 조준은 손님 쪽 대본이 (보내지 않음)
      if(n+sz>1100){fin();if(out.length>=3) break;buf=new ArrayBuffer(1100);v=new DataView(buf);n=40;np=0;ne=0;head();}
      const b=M?[0,0,0]:o;
      v.setUint16(n,x.nid,true);v.setUint8(n+2,(Q.dead?1:0)|(Q.vis!==false?2:0)|(aim?4:0)|(M?8:0)|(Q.dead&&Q.cuf?16:0));v.setUint8(n+3,pIdx(Q.pose));// 16 (1.12): 수갑
      v.setInt16(n+4,I16(Q.p[0]-b[0]),true);v.setInt16(n+6,I16(Q.p[1]-b[1]),true);v.setInt16(n+8,I16(Q.p[2]-b[2]),true);v.setUint8(n+10,YB(Q.yaw||0));
      v.setUint16(n+11,(Q.seed|0)&65535,true);n+=13;
      v.setUint8(n,gIdx(Q.gun===0?'':Q.gun));n+=1;
      if(aim){v.setInt16(n,I16(Q.aim[0]-o[0]),true);v.setInt16(n+2,I16(Q.aim[1]-o[1]),true);v.setInt16(n+4,I16(Q.aim[2]-o[2]),true);n+=6;}
      ne++;
    }
    fin();
    const c=out.length;out.forEach((b,i)=>header(new DataView(b),o,(i<<4)|c));// 머리 (np · ne · 표지 수 칸은 건드리지 않음)
    return out;
  }
  function decode(buf){// 손님: 상태 사진 → K.H · RP · RM
    const v=new DataView(buf);if(buf.byteLength<40||v.getUint8(0)!==0x53) return;
    if(v.getUint8(1)!==K.ep) return;
    const sq=v.getUint16(2,true);if(lastSeq>=0&&((sq - lastSeq)&65535)>32768) return;// 늦게 온 옛 사진
    lastSeq=sq;
    const fl=v.getUint8(5),sgb=v.getUint8(13),o=[v.getFloat32(24,true),v.getFloat32(28,true),v.getFloat32(32,true)];
    const H=K.H||(K.H={});
    const sn=[2,3,4,5].includes(v.getUint8(38))?v.getUint8(38):1;
    Object.assign(H,{paused:!!(fl&1),fps:!!(fl&2),on:!!(fl&4),fin:!!(fl&8),row:v.getUint16(6,true),st:v.getFloat32(8,true),sk:v.getUint8(12)||1,seg:SEGN[sgb&15]||'',ph:PHN[sgb>>4]||'ret',
      kills:v.getUint16(14,true),total:v.getUint16(16,true),wave:v.getUint8(18),bt:v.getFloat32(20,true),rx:now(),sn,
      doors:sn===2?v.getUint16(14,true):0,office:sn===2?v.getUint8(16)&1:0,ch:sn===2?v.getUint8(17):0});
    if(H.row>K.row) K.row=H.row;
    let n=40;const ns=v.getUint8(37),np=v.getUint8(19),ne=v.getUint8(36);
    H.sgm=[];for(let i=0;i<ns;i++){H.sgm.push([o[0]+v.getInt16(n,true)/QM,o[1]+v.getInt16(n+2,true)/QM,o[2]+v.getInt16(n+4,true)/QM]);n+=6;}
    for(let i=0;i<np&&n+12<=buf.byteLength;i++){
      const pid=v.getUint8(n),f=v.getUint8(n+1),r=RP.get(pid)||{pid,p:[0,0,0]},op=r.p,ot=r.ts;
      r.p=[o[0]+v.getInt16(n+2,true)/QM,o[1]+v.getInt16(n+4,true)/QM,o[2]+v.getInt16(n+6,true)/QM];
      if(ot&&op){const dt2=max(.02,(now()-ot)/1000);r.mv=(r.mv||0)*.5 + .5*min(12,hypot(r.p[0]-op[0],r.p[2]-op[2])/dt2);}// 걷는 빠르기 (모습의 걷기 · 서기)
      r.yaw=BY(v.getUint8(n+8));r.pit=v.getInt8(n+9)/127*1.4;r.gun=gName(v.getUint8(n+10));
      const c=v.getUint8(n+11);r.cr=(c&15)/15;r.ins=(c>>4)&3;
      Object.assign(r,{dead:!!(f&1),away:!!(f&2),fire:!!(f&4),ads:!!(f&8),run:!!(f&16),fps:!!(f&32),wait:!!(f&64),quiet:!!(f&128),ts:now(),eh:1.62-.62*r.cr});
      RP.set(pid,r);n+=12;
    }
    for(let i=0;i<ne&&n+14<=buf.byteLength;i++){
      const nid=v.getUint16(n,true),f=v.getUint8(n+2),M=!!(f&8),b=M?[0,0,0]:o;
      const r={nid,dead:!!(f&1),vis:!!(f&2),M,cuf:!!(f&16),pose:POSE[v.getUint8(n+3)]||'stand',p:[b[0]+v.getInt16(n+4,true)/QM,b[1]+v.getInt16(n+6,true)/QM,b[2]+v.getInt16(n+8,true)/QM],yaw:BY(v.getUint8(n+10)),seed:v.getUint16(n+11,true),gun:gName(v.getUint8(n+13)),aim:null};
      n+=14;
      if(f&4){r.aim=[o[0]+v.getInt16(n,true)/QM,o[1]+v.getInt16(n+2,true)/QM,o[2]+v.getInt16(n+4,true)/QM];n+=6;}
      if(sn!==1){r.ts=now();R2.set(nid,r);} else if(!GONE.has(nid)) RM.set(nid,r);
    }
  }
  function inputer(){// 손님 → 방장 (20번/초)
    const b=new ArrayBuffer(26),v=new DataView(b),F=FP(),s2=K.play&&SX(),s5=K.play&&X5(),fo=!!(s2||s5||F&&F.on&&K.play),pl=s2?body2():s5?body5():fo?F.pl:null;// 스토리 2 ~ 5 = 내 병사
    iseq=(iseq + 1)&65535;v.setUint8(0,0x49);v.setUint8(1,K.ep);v.setUint16(2,iseq,true);
    if(pl){
      v.setFloat32(4,pl.p[0],true);v.setFloat32(8,pl.p[1],true);v.setFloat32(12,pl.p[2],true);
      v.setUint16(16,round((wrp(pl.yaw)+PI)/(2*PI)*65535),true);v.setInt16(18,round(cl(pl.pit,-1.5,1.5)*10000),true);
      v.setUint8(20,min(15,round(pl.cr*15))|((pl.ins&3)<<4));v.setUint8(21,min(255,round((pl.mv||0)*20)));
      v.setUint8(23,gIdx(gCur()));v.setUint8(24,round((1.62-.62*pl.cr)*100));
    }
    v.setUint8(22,(pl&&pl.dead?1:0)|(pl&&pl.ads>.5?2:0)|(shotT>now()-150?4:0)|(K.away?8:0)|(pl&&(pl.run||pl.sl)?16:0)|(fo?32:0)|(G.arms&&G.arms.quiet?64:0)|(K.wait?128:0));
    return b;
  }
  function onInput(buf,pid){// 방장: 손님 입력
    const v=new DataView(buf);if(buf.byteLength<26||v.getUint8(0)!==0x49) return;
    const r=RP.get(pid)||{pid,p:[0,0,0],ex:0};RP.set(pid,r);
    const f=v.getUint8(22);r.ts=now();r.away=!!(f&8);
    if(v.getUint8(1)!==K.ep){r.fps=false;return;}// 다른 판의 입력 (다시 하기 직후)
    r.fps=!!(f&32);if(!r.fps) return;
    const p3=[v.getFloat32(4,true),v.getFloat32(8,true),v.getFloat32(12,true)];if(!p3.every(x=>isFinite(x)&&Math.abs(x)<1e5)) return;// 이상한 위치(NaN · 너무 멂)는 버림
    r.p=p3;r.yaw=v.getUint16(16,true)/65535*2*PI - PI;r.pit=cl(v.getInt16(18,true)/10000,-1.5,1.5);
    const c=v.getUint8(20);r.cr=(c&15)/15;r.ins=(c>>4)&3;r.mv=v.getUint8(21)/20;r.gun=gName(v.getUint8(23));r.eh=v.getUint8(24)/100;
    Object.assign(r,{dead:!!(f&1),ads:!!(f&2),fire:!!(f&4),run:!!(f&16),quiet:!!(f&64),wait:!!(f&128)});
  }
  function onBin(buf,from){if(K.host) onInput(buf,from);else decode(buf);}

  /* ── 손님: 적 대리 · 아군 ── */
  function proxies(dt){
    const F=FP();if(!F||!F.on){if(PX.size) clearPx();return;}
    const E=F.E(),A=F.net.A,T=F.net.T;
    if(pxE!==E){for(const x of PX.values()) PP.remove(x.P);PX.clear();pxE=E;}// 전투를 새로 · 체크포인트부터 (적 목록이 새 배열)
    for(const [nid,r] of RM){
      if(nid>=ALLY){const a=A[nid-ALLY];if(!a) continue;const P=a.P;sm(P.p,r.p,dt,10);P.yaw=P.yaw + wrp(r.yaw-P.yaw)*min(1,dt*12);P.pose=r.pose;P.aim=r.aim?C2L(P,r.aim):null;P.look=P.aim;P.vis=r.vis;
        r.pose==='fire'&&fireFx(P,a._fx||(a._fx={t:0}),dt,'r556');continue;}
      let x=PX.get(nid);
      if(!x){
        const P=PP.add('nk',{p:r.p.slice(),yaw:r.yaw,pose:r.pose,gun:r.gun||'ak',seed:r.seed});
        x={P,nid,proxy:1,hp:100,pl:0,ammo:0,gun:0,td:T-1,st:'',fx:{t:0}};
        const k=KQ.get(nid);if(k){Object.assign(x,{pl:k.pl,ammo:k.ammo,gun:k.gun,td:T,cf:k.cf});KQ.delete(nid);}
        PX.set(nid,x);E.push(x);
      }
      const P=x.P;sm(P.p,r.p,dt,12);P.yaw=P.yaw + wrp(r.yaw-P.yaw)*min(1,dt*14);
      if(!x.kd){P.pose=r.pose;P.dead=r.dead;}else {P.pose='dead';P.dead=true;}
      P.cuf=P.dead&&(x.cf||r.cuf)?1:0;// 1.12 수갑 → 무릎 꿇린 모습 (G.cuff)
      P.vis=r.vis;P.aim=r.aim;P.look=r.aim;
      !P.dead&&r.pose==='fire'&&fireFx(P,x.fx,dt,r.gun==='rpg7'?'r556':'r762');
    }
    // 방장이 지운 사람 (시신 정리 · 다시 하기)
    for(const [nid,x] of PX) if(!RM.has(nid)){PP.remove(x.P);PX.delete(nid);const i=E.indexOf(x);i>=0&&E.splice(i,1);}
  }
  const C2L=(P,w)=>w;// 아군 조준점: 월드 그대로 (사람 모듈이 월드로 읽음)
  function clearPx(){const F=FP();const E=F?F.E():[];for(const x of PX.values()){PP.remove(x.P);const i=E.indexOf(x);i>=0&&E.splice(i,1);}PX.clear();RM.clear();}

  /* ── 손님: 쏨 · 맞힘 (방장에게 알림) ── */
  function claim(e,dmg,part){
    if(!e||!e.nid||e.P.dead) return 0;
    const pl=FP().pl;sd(0,{t:'hit',ep:K.ep,nid:e.nid,dm:+dmg.toFixed(2),part,eye:[pl.p[0],pl.p[1]+1.5,pl.p[2]]});
    return 1;
  }
  function blast(p,r,f){sd(0,Object.assign({t:'blast',ep:K.ep,p:[p[0],p[1],p[2]],r},zo(f,r)));return 0;}// 1.12 z: 피해 곡선 (수류탄 · 화염병)
  /* ── 1.12 폭발 피해 곡선 (손님 → 방장): 없음 = RPG (G.arms.blastF) · 숫자 = 고정 (화염병) · 8칸 표 = 0 ~ r 직선 보간 ── */
  function fzE(f,r){
    if(typeof f!=='function'||!(r>0)) return undefined;const B=G.arms&&G.arms.blastF,q=[];
    for(let i=0;i<8;i++){const v=+f(r*i/7);q.push(Number.isFinite(v)?+cl(v,0,1000).toFixed(1):0);}
    if(typeof B==='function'&&q.every((v,i)=>abs(v - cl(B(r*i/7),0,1000))<.6)) return undefined;
    return q.every(v=>v===q[0])?q[0]:q;
  }
  const zo=(f,r)=>{const z=fzE(f,r);return z===undefined?null:{z};};
  function fzD(z,r){// 방장: 받은 곡선 → 함수 (모양이 틀리면 RPG)
    if(typeof z==='number'&&z>=0&&z<=1000) return ()=>z;
    if(Array.isArray(z)&&z.length===8&&z.every(v=>typeof v==='number'&&v>=0&&v<=1000)&&r>0){const q=z.slice();return d=>{const u=cl(d/r*7,0,7),i=min(6,u|0);return q[i] + (q[i+1] - q[i])*(u - i);};}
    return G.arms&&G.arms.blastF||null;
  }
  const bb=new Map(),ub=new Map();// 방장: 사람마다 폭발 · 수갑 한도 (초당 6 · 한 번에 10) · 보이기만 한도 (초당 12 · 한 번에 20) — 명중 한도(60)와 따로 (화염병 불이 총탄에 밀려 버려지지 않게)
  const bucket=(M,pid,cap,rt)=>{const t=now()/1000,b=M.get(pid)||{n:cap,t};b.n=min(cap,b.n + (t-b.t)*rt);b.t=t;M.set(pid,b);if(b.n<1) return false;b.n--;return true;};
  const bRate=pid=>bucket(bb,pid,10,6),uRate=pid=>bucket(ub,pid,20,12);
  /* ── 1.12 보이기만 'u': G.arms.onFx (내 던지기 · 갈고리 · 터짐 · 불) → 다른 사람 화면의 G.arms.fx(m, 그 사람 모습 자리) — 손님 → 방장 → 나머지 · 방장 → 모두 ── */
  const UK=new Set(['t','x','f','h','h0','pu']);
  function uOk(m){// 모양: k + 숫자 · 짧은 이름 · 수 3개까지의 배열만 · 6칸 · 200 B 미만 (아니면 버림)
    if(!m||typeof m!=='object'||Array.isArray(m)||!UK.has(m.k)) return null;const o={k:m.k};let n=0;
    for(const x in m){if(x==='k') continue;if(++n>6||!/^[a-z0-9]{1,4}$/i.test(x)) return null;const v=m[x];
      if(typeof v==='number'){if(!Number.isFinite(v)||abs(v)>1e5) return null;o[x]=v;}
      else if(typeof v==='string'){if(!/^[a-z0-9]{1,8}$/i.test(v)) return null;o[x]=v;}
      else if(typeof v==='boolean') o[x]=v;
      else if(Array.isArray(v)){if(v.length>3||!v.every(q=>typeof q==='number'&&Number.isFinite(q)&&abs(q)<1e5)) return null;o[x]=v.slice();}
      else return null;}
    return JSON.stringify(o).length<200?o:null;
  }
  function fxIn(m,pid){// 받은 것을 보임 (G.arms.fx 가 있을 때만 — 없으면 아무것도 안 함) · 그 사람 모습의 발 자리 = 함수 (줄이 따라감) · key = 그 사람 (줄 'h' · 'h0' 짝)
    K.ufx=(K.ufx||0) + 1;const A=G.arms;if(!A||typeof A.fx!=='function') return;
    const at=()=>{const P=AV.get(pid),r=RP.get(pid);return P&&P.vis!==false?P.p:r&&r.p?r.p:null;};
    try {A.fx(m,at,'p' + pid);} catch (e){G.err('[coop] fx ' + (e.stack||e));}
  }

  function fxOut(m){// G.arms.onFx: 내가 한 것 → 다른 사람에게 (한도 · 모양 확인)
    if(!K.on||!K.play) return;const q=uOk(m);if(!q||!uRate(K.pid)) return;
    K.host?bc({t:'u',ep:K.ep,pid:K.pid,m:q}):sd(0,{t:'u',ep:K.ep,m:q});
  }
  function cuf(nid){// 1.12 손님 → 방장: 이 적에게 수갑 (방장이 다시 확인 → 처치 'kill' · 'k3' · 'k4' · 'k5' 에 cf · 사진 깃발 16)
    if(!K.on||!K.play||K.host||!(nid>0)) return 0;const t=now();if(t - (K.cfT||0)<200) return 0;K.cfT=t;
    sd(0,{t:'cf',ep:K.ep,nid:nid|0});return 1;
  }
  const tb=new Map();// 방장: 사람마다 명중 알림 한도 (초당 60)
  function okRate(pid){const t=now()/1000,b=tb.get(pid)||{n:60,t};b.n=min(60,b.n + (t-b.t)*60);b.t=t;tb.set(pid,b);if(b.n<1) return false;b.n--;return true;}

  /* ── 방장: 이야기 · 전투 상태 보내기 · 받기 ── */
  function nidOf(e){return e.nid||(e.nid=(nidSeq=nidSeq % 60000 + 1));}
  function hostTick(dt){
    const F=FP(),S=CS(),s2=K.sn===2&&S2(),s3=K.sn===3&&S3(),s4=K.sn===4&&S4();
    K.skL=s2||s3?K.sk2||1:s4?K.sk4||1:S&&S.on&&(G.keys.Space||G.keys.Tab)&&S.cm!=='fps'?4:1;
    if(S&&S.i!==K.lastRow){K.lastRow=S.i;bc({t:'row',ep:K.ep,i:S.i});}
    s3&&(x3s(),l3s());// 스토리 3 전투 상태 (단계 · 공세 · 리충성 체력) · 1.11 늦게 온 사람
    if(s2){// 스토리 2: 모으기 상태 (바뀔 때 · 2초마다) · 늦게 온 사람은 지금 장면으로 바로 (끝 카드 · 실패 카드 중에는 기다림)
      const st=s2.net.state(),j=JSON.stringify(st),t=now();
      if(j!==K.x2j||t-K.x2t>2000){K.x2j=j;K.x2t=t;bc(Object.assign({t:'x2',ep:K.ep},st));}
      for(const [pid,g] of G2) if(g.late&&g.ok){if(s2.S.beat!=='end'&&!s2.S.dead){g.late=0;lateGo2(pid);} else if(!g.told){g.told=1;sd(pid,{t:'lwait',s:2});}}
    } else if(s4){// 스토리 4 블록: 늦게 온 사람은 방장의 지금 장면으로 (끝 카드 중에는 기다림)
      x4Send(s4);// 스토리 4 전투: 공격 상태
      for(const [pid,g] of G2) if(g.late&&g.ok){if(s4.S.beat!=='end'){g.late=0;sd(pid,goMsg({late:1,s:4,beat:s4.S.beat||'intro',kc:K.kc,st:s4.S.t}));K.ing.add(pid);ingSend();} else if(!g.told){g.told=1;sd(pid,{t:'lwait',s:4});}}
    } else if(X5()){const s5=X5();// 스토리 5: 늦게 온 사람은 지금 장면으로 · 끝 카드 뒤 모두 방으로 (마지막 온라인 스토리 — 크레딧은 각자 화면에서)
      for(const [pid,g] of G2) if(g.late&&g.ok){if(s5.S.beat!=='end'&&s5.S.beat!=='credits'&&!s5.S.dead){g.late=0;lateGo5(pid);} else if(!g.told){g.told=1;sd(pid,{t:'lwait',s:5});}}
      if(s5.S.beat==='end'){if((K.e5=(K.e5||0) + dt)>6){K.e5=0;G.story.title(1);advance(6);}} else K.e5=0;
    } else if(F&&F.on){
      const E=F.E(),cur=new Set();for(const e of E) cur.add(nidOf(e));
      const rm=[];for(const n of prevN) if(!cur.has(n)) rm.push(n);prevN=cur;
      rm.length&&bc({t:'prm',ep:K.ep,L:rm});
      for(const r of RP.values()){// 노출: 버티는 적이 그 사람을 노리면 명중률이 오름 (혼자 할 때 pl.ex 와 같은 식)
        let seen=0;for(const e of E) if(e.st==='hold'&&e.tg&&e.tg.pl===2&&e.tg.pid===r.pid) {seen=1;break;}
        r.ex=seen?min(5,(r.ex||0)+dt*(r.quiet?.5:1)):max(0,(r.ex||0)-dt*2);
      }
      if(F.pl.end&&!K.fin){K.fin=1;bc({t:'fin',ep:K.ep});}
      // 모두 쓰러짐 → 2초 뒤 모두 체크포인트부터 (체크포인트 없음 = 전투 시작부터)
      if(!F.pl.end&&allOut()){if((K.wipeT+=dt)>=2) wipe();} else K.wipeT=0;
      // 늦게 들어온 사람: 전투 중일 때 그 자리로
      for(const [pid,g] of G2) if(g.late&&g.ok){g.late=0;lateGo(pid);}
    } else {prevN.clear();K.fin=0;for(const [pid,g] of G2) if(g.late&&g.ok&&!g.told){g.told=1;sd(pid,{t:'lwait'});}}
  }
  function wipe(){
    const F=FP(),ck=F.ck();K.wipeT=0;K.ep=(K.ep + 1)&255;K.wt=0;
    toast('모두 쓰러졌다 · 체크포인트부터 다시');
    if(ck){bc({t:'retry',ep:K.ep,seg:ck.seg,k:ck.k});}
    else {bc(goMsg({k0:1}));K.lastRow=-1;}
    F.net.retry();
  }
  function kcSafe(o){const r={};for(let i=0;i<10;i++){const v=+o[i];v>0&&v<1e5&&(r[i]=v|0);}return r;}// 받은 표: 0~9 번 · 숫자만
  function goMsg(x){return Object.assign({t:'go',ep:K.ep,n:1,diff:K.lv,QL:K.QL,N:K.NS,s:K.sn},x);}
  function lateGo(pid){// 시작한 판에 들어옴: 지금 구간으로 바로 (대본 줄을 읽지 않는 길 — k ≥ 1)
    const F=FP(),ck=F.ck(),sg=F.net.sg;
    sd(pid,goMsg({late:1,beat:F.seg,kc:K.kc,cp:{seg:F.seg,k:max(1,ck?ck.k:1),kills:F.S.kills,wave:sg.wave|0}}));
    K.ing.add(pid);ingSend();
  }
  function lateGo2(pid){// 스토리 2 에 늦게 들어옴: 방장의 지금 장면부터 (데려온 주민 · 선택 포함) — 그다음은 사진 · 'x2' 가 맞춤
    const s2=S2(),S=s2.S,X=s2.X,kept=X.T?X.T.filter(T=>T.st==='led'||T.st==='done'||T.st==='dead').map(T=>T.st==='dead'?-T.d.slot - 1:T.d.slot):[];
    sd(pid,goMsg({late:1,s:2,beat:S.beat||'square',kc:K.kc,cp:{kept},ch:S.choice||'',st:S.t}));// st = 방장 대본 시계 (손님 시계를 맞춤)
    K.ing.add(pid);ingSend();K.x2j='';
  }
  const ingSend=()=>bc({t:'ing',L:[...K.ing]});
  function start(){// 방장: 시작 (로비 버튼)
    if(!K.host||K.play) return false;
    const L=ros().filter(r=>r.st==='ok');
    let ql=G.Q?G.Q.level|0:0;for(const r of L) if(r.pid) {const g=G2.get(r.pid);g&&g.ql!=null&&(ql=min(ql,g.ql));}
    K.QL=ql;K.NS=min(10,L.length);K.ep=(K.ep + 1)&255;K.ing=new Set(L.map(r=>r.pid));K.kc={};
    for(const g of G2.values()){g.late=0;g.told=0;}
    K.sn=K.st0>=1&&K.st0<=MAXS?K.st0|0:1;
    G.net.setRoom('play');bc(goMsg({}));ingSend();
    begin1(undefined,K.sn);
    return true;
  }
  function begin1(o,n){// n = 스토리 (1 ~ MAXS)
    K.sn=n>=2&&n<=MAXS?n|0:1;K.e5=0;K.play=true;K.scope=K.sn;K.lastRow=-1;K.row=-1;K.H=null;K.skq=[];K.wait=0;K.fin=0;K.wipeT=0;K.awayM=0;K.sk2=1;K.sk4=1;K.x2j='';K.x2t=0;lastSeq=-1;GONE.clear();clearPx();R2.clear();
    G.diff&&G.diff.pin&&G.diff.pin(K.lv);
    G.lobby&&G.lobby.game();
    avSync();
    G.story.title(1);G.story.begin(K.sn,o);
  }
  function advance(n){// 장 넘김 카드가 끝남 (방장): 다음 이야기도 온라인이면 모두 함께 (사살 수는 이어서) · 아니면 모두 방으로
    if(!K.host) return;
    if(K.play&&n>=2&&n<=MAXS&&ONS.includes(n)){K.ep=(K.ep + 1)&255;K.sn=n;for(const g of G2.values()) g.told=0;bc(goMsg({s:n,keep:1}));begin1(undefined,n);return;}
    bc({t:'lobbyret',ep:K.ep,n});room(n>5?'':undefined);// 스토리 5 뒤 = 캠페인 끝 (다음 이야기 알림 없음)
  }
  function room(note){
    K.play=false;K.scope=0;K.wait=0;K.H=null;clearPx();R2.clear();avSync();tags.hide();G.paused=false;G.arms&&G.arms.onFx===fxOut&&(G.arms.onFx=null);
    K.host&&G.net.setRoom('lobby');
    G.lobby&&G.lobby.room(note===undefined?'다음 이야기는 다음 업데이트에서 함께할 수 있습니다':note);
  }

  /* ── 손님: 시계 맞추기 · 줄 막기 ── */
  const D0=.1;
  function hostSt(){const H=K.H;if(!H) return null;if(H.paused) return H.st;return H.st + (G.params.has('step')?0:H.sk*(now()-H.rx)/1000) - D0;}
  function sk(local,n){// mod_story · mod_story2 (n 2): 이번 프레임 시계 배율 (방장 = 자기 Space · 손님 = 방장 배율 × 맞춤)
    if(K.host){(n===2||n===3)&&(K.sk2=local);n===4&&(K.sk4=local);return local;}
    const H=K.H,S=CS();if(!H||!S) return 1;
    const t=hostSt(),err=t - S.t;
    return H.sk*cl(1 + err/2,.8,1.25);
  }
  function gate(n,i){return K.host||i<K.row;}
  function steer(){
    const S=CS(),H=K.H;if(!S||!S.on||!H||S.cm==='fps'||(H.sn||1)!==K.sn) return;
    const t=hostSt(),err=t - S.t;
    if(err>2&&S.t>=(S.lineEnd||0)&&S.nx>S.t) S.t=min(t,S.nx);// 말하는 중이 아닐 때만 건너뜀
    if(err>6&&S.t<(S.lineEnd||0)){S.nx=min(S.nx,S.t);S.lineEnd=S.t;}// 많이 늦음: 건너뛰기 버튼과 같은 것
    for(let j=K.skq.length - 1;j>=0;j--){const r=K.skq[j];if(S.line===r){S.nx=min(S.nx,S.t);S.lineEnd=S.t;K.skq.splice(j,1);} else if(S.line>r) K.skq.splice(j,1);}
  }
  function skip(n,row){K.host&&((n|0)||1)===K.sn&&bc({t:'skip',ep:K.ep,row});}// 지금 같이 하는 스토리의 줄만
  const SEGO=['fight','tail','defend'];
  function s2Apply(dt){// 손님 (스토리 2): 방장의 문 · 관리위원회 문 · 선택 · 대본 인물 자리/자세/보임 (내 대본이 움직인 뒤 덮어씀 — 시선 · 말하기는 내 대본)
    const s2=S2(),H=K.H,t=now();if(!s2||!s2.S.on) return;
    if(H&&H.sn===2&&t-H.rx<1500){
      const V=G.village,vs=V&&V.S;
      if(vs){for(let i=0;i<16;i++) if(H.doors>>i&1&&!vs.doors[i]) V.breakDoor(i);if(H.office&&!vs.office) V.breakOffice();}
      if(H.ch&&!s2.S.choice) s2.S.choice=H.ch===2?'refuse':'execute';
    }
    for(const [nid,P] of s2.net.ids()){
      const r=R2.get(nid);if(!r||t-r.ts>1500||s2.S.drag&&P===s2.W.vic) continue;// 내가 끄는 사람은 내 앞 (내 화면 그대로)
      const q=P._s2||(P._s2={p:r.p.slice(),y:r.yaw});
      sm(q.p,r.p,dt,10);q.y+=wrp(r.yaw-q.y)*min(1,dt*12);
      P.p=q.p.slice();P.yaw=q.y;P.pose=r.pose;P.vis=r.vis;P.gun=r.gun||0;
    }
  }
  function guestTick(dt){
    const F=FP(),H=K.H;
    steer();
    if(K.sn===2){s2Apply(dt);return;}
    if(K.sn===3){g3(dt);return;}// 스토리 3 전투: 방장 적 · 리충성 → 내 화면 대리
    if(K.sn===4){s4Apply(dt);return;}// 스토리 4 전투: 방장 적 모습
    if(K.sn===5) return;// 스토리 5: 전투는 s5Tick (매 프레임 · 방장 · 손님)
    if(F&&F.on&&H&&H.fps&&H.seg!==F.seg&&SEGO.indexOf(H.seg)>SEGO.indexOf(F.seg)&&now()-(H.rx||0)<500){const N1=FN();N1&&N1.segUI(H.seg);}// 놓친 구간 바뀜 (앞으로만)
    if(F&&F.on&&H&&H.fps&&H.seg===F.seg){// 같은 구간의 사진만 (구간 바꿈 ctl 보다 늦게 온 예전 사진은 무시)
      F.S.kills=H.kills;H.total&&(F.S.total=H.total);
      const sg=F.net.sg;if(sg.id==='defend'){sg.ph=H.ph;sg.wave=F.S.wave=H.wave;sg.bt=H.bt;}
      H.sgm&&H.sgm.length&&G.story.sgShow&&G.story.sgShow(H.sgm);
    }
    proxies(dt);
  }

  /* ── 쓰러짐: 예비 방탄판 없음 → 10초 뒤 집결지 (누군가 서 있으면) ── */
  function wait1(){if(!K.wait){K.wait=1;K.wt=0;}}
  function card(b,n){wait1();b.style.display='none';const t=anyUp()?`${max(1,Math.ceil(10 - K.wt))}초 뒤 집결지에서 다시`:'다른 사람을 기다리는 중';n.textContent!==t&&(n.textContent=t);}
  function waitTick(dt){
    const F=FP();if(!F||!F.on||!K.wait) return;
    if(!F.pl.dead){K.wait=0;return;}
    K.wt+=dt;
    if(K.wt>=10&&anyUp()&&F.S.kills<F.S.total){K.wait=0;F.net.respawn(roff(F.seg));}
  }

  /* ── ctl 메시지 ── */
  const H_={
    me(m,from){if(!K.host) return;const g=G2.get(from)||{};g.ql=max(0,min(2,m.ql|0));G2.set(from,g);},// 그래픽 등급 0~2
    hit(m,from){
      if(!K.host||m.ep!==K.ep||!okRate(from)) return;
      const F=FP();if(!F||!F.on) return;const e=F.E().find(x=>x.nid===m.nid);if(!e||e.P.dead) return;
      const dm=+m.dm;if(!(dm>0&&dm<=500)) return;
      const part=m.part==='head'||m.part==='limb'?m.part:'body';
      K.by=from;try {F.net.damage(e,dm,part);} finally {K.by=-1;}
    },
    blast(m,from){
      if(!K.host||m.ep!==K.ep||!bRate(from)) return;const F=FP();if(!F||!F.on||!Array.isArray(m.p)||m.p.length!==3) return;
      const p=m.p.map(Number),r=+m.r||7;if(!p.every(isFinite)||!(r>0)||far4(from,p)) return;// 1.12: 그 손님에게서 150 m 넘으면 버림
      const f=fzD(m.z,r);K.by=from;try {F.net.blast(p,min(10,r),f);} finally {K.by=-1;}
    },
    cf(m,from){// 1.12 방장: 손님의 수갑 {nid} — 들어와 있고 쓰러지지 않은 손님 · 한도 · 그 이야기가 적 · 거리(3 m) 확인 → 처치 몫은 그 손님
      if(!K.host||!m||m.ep!==K.ep||!K.play||from==null||!bRate(from)) return;const r=RP.get(from),nid=m.nid|0;if(!present(r)||r.dead||!r.p||!(nid>0)) return;
      const s=K.sn===1?FN():K.sn===3?S3()&&S3().net:K.sn===4?S4()&&S4().net:K.sn===5?X5()&&S5().net:null;if(!s||typeof s.cuff!=='function') return;
      K.by=from;try {s.cuff(nid,from,r.p.slice());} finally {K.by=-1;}
    },
    u(m,from){// 1.12 보이기만 (던진 수류탄 · 화염병 · 갈고리 줄 · 터짐 · 불): 방장 = 손님 것을 보이고 나머지에게 · 손님 = 방장이 보낸 것 (pid = 그 사람)
      if(!m||m.ep!==K.ep||!K.play) return;
      if(K.host){if(from==null||from===K.pid||!uRate(from)) return;const q=uOk(m.m);if(!q) return;fxIn(q,from);bc({t:'u',ep:K.ep,pid:from,m:q},from);return;}
      if(from!==0) return;const pid=m.pid|0,q=uOk(m.m);if(!q||pid===K.pid||pid<0||pid>9) return;fxIn(q,pid);
    },
    st(m,from){if(!K.host) return;const r=RP.get(from);r&&(r.away=!!m.away);},
    // ── 손님이 받음 ──
    go(m){
      if(K.host) return;
      const sn=(m.s|0)>=2&&(m.s|0)<=MAXS?m.s|0:1;
      K.ep=m.ep&255;K.QL=max(0,min(2,m.QL|0));K.NS=m.N|0||1;K.lv=m.diff||'normal';lastSeq=-1;GONE.clear();RM.clear();R2.clear();clearPx();K.wait=0;K.fin=0;
      if(m.k0&&K.play){K.row=-1;K.H=null;K.skq=[];G.story.go('fight');G.story.S.cp=1;return;}
      if(m.jump&&K.play){K.row=-1;K.H=null;K.skq=[];
        if(sn===2){const s2=S2();if(!s2||K.sn!==2) return;// 스토리 2 다시 하기: 같은 체크포인트 · 데려온 주민 (장비는 내 체크포인트 것)
          const b=String(m.jump),X=s2.X,c=m.o&&m.o.cp,d={kept:c&&Array.isArray(c.kept)?c.kept.filter(Number.isInteger):[]};X.ck===b&&X.cpd&&X.cpd.kit&&(d.kit=X.cpd.kit);
          try {s2.go(b,{cp:d});} catch (e){G.err('[coop] go2 ' + e);}return;}
        if(sn===3){const s3=S3();if(!s3||K.sn!==3) return;try {s3.go(String(m.jump),m.o||undefined);} catch (e){G.err('[coop] go3 ' + e);}return;}// 스토리 3 다시 하기: 같은 장면
        if(sn===4){const s4=S4();s4&&K.sn===4&&s4.go(String(m.jump),m.o||{});return;}// 스토리 4
        if(sn===5){const s5=S5();s5&&K.sn===5&&s5.go(String(m.jump),m.o||{});return;}// 스토리 5 다시 하기 · 장면 점프: 같은 장면
        G.story.go(m.jump,m.o);return;}
      m.late||m.keep||(K.kc={});// 새 판 (늦게 들어온 사람 · 다음 이야기는 방장의 표를 이어 받음 — kc)
      m.late&&m.kc&&typeof m.kc==='object'&&(K.kc=kcSafe(m.kc));
      K.ing=new Set(m.ing||[...K.ing,K.pid]);K.ing.add(K.pid);
      if(sn===3&&go3(m)) return;// 1.11 스토리 3: 늦게 참가 = 지금 장면 · 아직 안 들어온 사람의 다시 하기는 무시
      if(sn===2){
        begin1(undefined,2);
        if(m.late){const s2=S2();if(s2) try {const c=m.cp;s2.go(typeof m.beat==='string'?m.beat:'square',{cp:{kept:c&&Array.isArray(c.kept)?c.kept.filter(Number.isInteger):[]}});(m.ch==='execute'||m.ch==='refuse')&&(s2.S.choice=m.ch);typeof m.st==='number'&&s2.net.clock(m.st);} catch (e){G.err('[coop] late2 ' + e);}}
        return;
      }
      if(sn>2){begin1(undefined,sn);// 스토리 3 ~ 5: 늦게 왔으면 방장의 지금 장면 · 시계부터 (스토리 3 은 처음부터)
        const s4=sn===4&&S4();if(m.late&&s4) try {typeof m.beat==='string'&&m.beat!=='intro'&&s4.go(m.beat);typeof m.st==='number'&&s4.net.clock(m.st);} catch (e){G.err('[coop] late4 ' + e);}
        if(m.late&&sn===5){const s5=S5();if(s5) try {typeof m.beat==='string'&&s5.go(m.beat);typeof m.st==='number'&&s5.net.clock(m.st);} catch (e){G.err('[coop] late5 ' + e);}}
        return;}
      begin1(m.beat?{beat:m.beat,d:m.cp}:undefined,1);
    },
    x2(m){if(!K.host&&m.ep===K.ep&&K.sn===2){const s2=S2();s2&&s2.net.apply(m);}},// 스토리 2 모으기 상태
    c2(m){if(!K.host&&m.ep===K.ep&&K.sn===2){const s2=S2();s2&&(m.c==='execute'||m.c==='refuse')&&!s2.S.choice&&(s2.S.choice=m.c);}},// 방장이 고름
    s3f(m){if(!K.host&&m.ep===K.ep&&K.sn===3){const s3=S3();s3&&s3.net.fail(m.k|0);}},// 스토리 3 실패 카드 (방장)
    e5(m){if(!K.host&&m.ep===K.ep&&K.sn===5){const s5=S5();s5&&s5.endPick&&s5.endPick(m.k==='good'?'good':'bad',1);}},// 스토리 5 결말 (방장의 K7 결과 → 같은 결말)
    s4f(m){if(!K.host&&m.ep===K.ep&&K.sn===4){const s4=S4();s4&&s4.net.fail(m.h?1:0);}},// 스토리 4 실패 카드 (방장)
    s2f(m){if(!K.host&&m.ep===K.ep&&K.sn===2){const s2=S2();s2&&s2.net.fail(String(m.why||''));}},// 실패 카드
    a2(m,from){// 방장: 손님의 [E] 부탁 (스토리 2) — 판정은 mod_story2 가 다시 확인
      if(!K.host||m.ep!==K.ep||!K.play||K.sn!==2||!okRate(from)) return;const s2=S2();s2&&s2.net.act(from,m);
    },
    ing(m){if(!K.host){K.ing=new Set(m.L||[]);K.ing.add(K.pid);avSync();}},
    row(m){if(!K.host&&m.ep===K.ep&&m.i>K.row) K.row=m.i;},
    skip(m){if(!K.host&&m.ep===K.ep) K.skq.push(m.row|0);},
    lwait(m){if(!K.host) G.lobby&&G.lobby.waitJoin(!!m&&m.s===2);},
    end(m){if(!K.host&&m.ep===K.ep&&K.play){const rn=m.rn&&typeof m.rn==='object'?{k:max(0,m.rn.k|0),n:max(0,m.rn.n|0)}:null;try {G.story.end(!!m.win,{k:max(0,m.k|0),rn});} catch (e){G.err('[coop] end ' + e);}}},// 숫자만 (끝 카드는 innerHTML)
    fin(m){if(!K.host&&m.ep===K.ep){const F=FN();F&&F.fin();}},
    lobbyret(m){if(!K.host&&(!K.play||m.ep==null||m.ep===K.ep)){G.story.title(1);room((m.n|0)>5?'':undefined);}},// 기다리던 사람(아직 안 들어옴)은 ep 와 상관없이
    lobby(m){if(!K.host){K.lv=m.diff||K.lv;K.st0=ONS.includes(m.st|0)?m.st|0:1;G.lobby&&G.lobby.refresh();}},
    pause(m){if(!K.host){K.hp=m.on?1:0;K.hpWhy=m.why;}},
    seg(m){if(!K.host&&m.ep===K.ep){const F=FN();F&&F.segUI(m.id);}},
    ckp(m){if(!K.host&&m.ep===K.ep){const F=FP();if(F&&F.on){F.S.kills=m.kills|0;F.net.sg.wave=m.wave|0;F.net.mk(m.k|0);}}},
    retry(m){
      if(K.host) return;K.ep=m.ep&255;lastSeq=-1;RM.clear();clearPx();GONE.clear();K.wait=0;
      const F=FN();if(!F||!F.restore()){G.story.go('fight');G.story.S.cp=1;}
    },
    wipe(){if(!K.host) toast('모두 쓰러졌다 · 체크포인트부터 다시');},
    dmg(m){
      if(K.host||m.ep!==K.ep) return;const F=FP();if(!F||!F.on||F.pl.dead) return;
      if(m.k==='b'){const f=m.from||F.pl.p;F.net.hurt(+m.dm||0,atan2(f[0]-F.pl.p[0],f[2]-F.pl.p[2]));}
      else if(m.k==='hz'&&m.b){const b=m.b;F.net.hz({k:b.k,p:b.p,d:b.d,near:!!b.near,plate:b.near?Infinity:+b.plate||0});}
    },
    kill(m,from){
      if(m.ep!==K.ep||K.host&&from!=null) return;// 방장은 자기 kill() 만 셈 (손님이 보낸 kill 은 버림)
      m.by>=0&&(K.kc[m.by]=(K.kc[m.by]||0)+1);
      if(K.host) return;
      const x=PX.get(m.nid),F=FN(),T=F?F.T:0;
      if(x){x.kd=1;x.P.dead=true;x.P.pose='dead';x.P.aim=null;Object.assign(x,{pl:m.pl?1:0,ammo:m.ammo|0,gun:m.gun?1:0,td:T,cf:m.cf?1:0});m.cf&&G.cuff&&G.cuff.on(x.P);}
      else KQ.set(m.nid,{pl:m.pl?1:0,ammo:m.ammo|0,gun:m.gun?1:0,cf:m.cf?1:0});
      m.by===K.pid&&F&&F.hm(2);
    },
    prm(m){if(K.host||m.ep!==K.ep) return;for(const n of m.L||[]){GONE.add(n);RM.delete(n);KQ.delete(n);}},
    hz(m){
      if(K.host||m.ep!==K.ep||!G.hazard) return;const F=FN();if(!F||!FP().on) return;
      const tp=m.pid|0,e=Object.assign({},F.env,{hit:()=>{}},tp!==K.pid&&{chest:()=>chestOf(tp)}),o=Object.assign({},m.o||{},{own:'mirror'});// 거울: 노린 사람(나 · 다른 사람 모습) 가까이에서 터짐
      try {m.k==='nade'?G.hazard.nade(m.a,m.b,e,o):G.hazard.rocket(m.a,m.b,e,o);} catch (x){G.err('[coop] hz ' + x);}
    },
  };
  /* ── 스토리 3 전투 (1.10 · 주석궁): 방장이 적 · 리충성 · 고혁명 AI 를 돌림 → 사진 L (번호 = G.story3.net.ids · 리충성 65010 · 고혁명 65011) · 손님은 대리만 (AI · 등장 없음)
     손님 명중 'h3' {nid,k g권총/s단검/t투척,dm,part} → 방장이 같은 식으로 피해 · 처치는 그 손님 몫 ('k3' → K.kc) · 적 총탄이 손님을 맞히면 그 손님에게 'd3' (그 손님의 hurt)
     단계 · 공세 · 리충성 체력 · 호위 경로점 = 'x3' (바뀔 때 · 2초마다) · 손님이 쓰러지면 10초 뒤 리충성(방장) 곁에서 다시 (mod_story3 · 방장이 죽거나 리충성이 쓰러지면 모두 실패 카드 — 그대로) ── */
  function L3(){const s3=S3();if(!s3||!s3.net.ids) return [];return s3.net.ids().map(([nid,P])=>({nid,P}));}// 방장 사진: 리충성 · 고혁명 먼저 · 40 까지
  function x3s(){const s3=S3();if(!s3||!s3.S.on||!s3.net.state) return;v3s();const st=s3.net.state(),j=JSON.stringify(st),t=now(),ph=st.ph!==K.x3p||st.sg!==K.x3g;
    if(j!==K.x3j&&(ph||t-K.x3t>150)||t-K.x3t>2000){K.x3j=j;K.x3t=t;K.x3p=st.ph;K.x3g=st.sg;bc(Object.assign({t:'x3',ep:K.ep},st));}}// 바뀐 단계 · 구간은 바로 · 체력 같은 건 .15초에 한 번
  function g3(dt){// 손님: 방장의 적 · 리충성 · 고혁명 → 내 화면 (자리 · 방향 · 자세 · 쓰러짐 · 사격 불꽃) · 1.5초 넘게 안 오면 지움
    const s3=S3();if(!s3||!s3.S.on||!s3.net.px) return;const N=s3.net,t=now();
    K.x3&&K.x3.ep===K.ep&&N.apply(K.x3);
    const H=K.H;H&&H.sn===3&&H.sgm&&H.sgm.length&&t-H.rx<500&&G.story.sgShow&&G.story.sgShow(H.sgm);// 방장의 남은 적 ▼ 표지
    for(const [nid,r] of R2){
      if(t-r.ts>1500){R2.delete(nid);continue;}
      const P=N.px(nid,r);if(!P) continue;const q=P._g3||(P._g3={fx:{t:0}});
      sm(P.p,r.p,dt,12);P.yaw+=wrp(r.yaw-P.yaw)*min(1,dt*14);P.pose=r.pose;P.dead=r.dead;P.cuf=r.dead&&r.cuf?1:0;P.vis=r.vis;P.aim=r.aim;P.look=r.aim;r.gun&&(P.gun=r.gun);// 1.12 cuf: 수갑
      !P.dead&&r.pose==='fire'&&fireFx(P,q.fx,dt,r.gun==='pistol'||r.gun==='bds'?'pistol':'rifle');
    }
    N.gc(n=>R2.has(n));
  }
  function h3(nid,k,dm,part){if(K.on&&K.play&&!K.host&&K.sn===3&&nid) sd(0,{t:'h3',ep:K.ep,nid,k,dm:+(+dm).toFixed(2),part});return 1;}// 손님 → 방장: 맞혔다
  function b3(p,r,f){if(K.on&&K.play&&!K.host&&K.sn===3&&Array.isArray(p)) sd(0,Object.assign({t:'b3',ep:K.ep,p:[p[0],p[1],p[2]],r},zo(f,r)));return 0;}// 1.12 손님 → 방장: 수류탄 · 화염병 폭발 (z 피해 곡선)
  function d3(pid,dm,o){if(K.on&&K.host&&K.play&&K.sn===3) sd(pid,{t:'d3',ep:K.ep,dm:+(+dm).toFixed(2),from:o?[+o[0].toFixed(2),+o[1].toFixed(2),+o[2].toFixed(2)]:null});return 1;}// 방장 → 그 손님: 총탄 피해
  function k3(e,by){if(!K.on||!K.host||!K.play||K.sn!==3||!e||!e.nid) return;const m={t:'k3',ep:K.ep,nid:e.nid,by};e.P&&e.P.cuf&&(m.cf=1);H_.k3(m);bc(m);}// 방장: 처치 (누가 잡았는지 · 1.12 cf 수갑)
  function ps3(){const L=[];if(!K.on||!K.host||!K.play||K.sn!==3) return L;for(const r of RP.values()) if(present(r)&&!r.dead) L.push({pid:r.pid,p:r.p,cr:r.cr||0,yaw:r.yaw||0});return L;}// 방장: 적이 노릴 수 있는 손님 (들어와 있고 쓰러지지 않음)
  function at3(pid){const r=RP.get(pid);return r&&r.p?r.p.slice():null;}// 그 사람의 마지막 자리 (손님: 방장 = 0)
  /* 1.11: 늦게 온 사람은 방장의 지금 장면 · 단계로 바로 (끝 카드 · 실패 카드 중에만 'lwait') · 보이기만 'v3' (리충성 투척단검 · 저격수 반짝 · 적 총탄 자국 — 모아서 .1초에 한 번) · 'h3' 는 그 손님 자리에서 150 m 안의 적만 */
  function lateGo3(pid){const s3=S3();sd(pid,goMsg(Object.assign({late:1,s:3,kc:K.kc},s3.net.lj())));K.ing.add(pid);ingSend();K.x3j='';K.x3t=0;}// 방장: 장면 · 단계 · 고혁명 조작 · 리충성 자리 · 시계 · 대본 줄 (그다음은 사진 · 'x3' 가 맞춤)
  function l3s(){const s3=S3();if(!s3||!s3.net.lj) return;for(const [pid,g] of G2) if(g.late&&g.ok){if(s3.S.beat!=='end'&&!s3.S.dead){g.late=0;lateGo3(pid);} else if(!g.told){g.told=1;sd(pid,{t:'lwait',s:3});}}}// 방장: 늦게 온 사람 (끝 · 실패 카드 → 기다림 · 다시 하기 뒤 바로)
  function go3(m){// 손님 'go' (스토리 3): 늦게 참가 = 방장의 장면 · 단계 · 시계 (지난 대본 줄은 건너뜀 — skq) · 아직 안 들어온 사람에게 온 다시 하기(jump)는 무시 (방장이 곧 늦게 참가로 부름)
    if(m.jump) return true;if(!m.late) return false;
    begin1(undefined,3);const s3=S3();if(!s3||!s3.net.late) return true;
    try {s3.net.late(m.beat,m.o,!!m.ko,m.p,m.st);const r=m.row|0;for(let i=s3.S.i;i<r&&K.skq.length<200;i++) K.skq.push(i);} catch (e){G.err('[coop] late3 ' + e);}
    return true;
  }
  function v3(k,x){if(!K.on||!K.host||!K.play||K.sn!==3) return;const q=K.v3q&&K.v3q.ep===K.ep?K.v3q:(K.v3q={ep:K.ep,n:[],g:[],h:[]}),L=q[k];L&&L.length<(k==='h'?16:k==='n'?3:6)&&L.push(x);}// 방장 → 손님 (보기만): 'n' 단검 [자리, 속도, 방향] · 'g' 반짝 (적 번호) · 'h' 자국 [x,y,z]
  function v3s(){const q=K.v3q,t=now();if(!q||!(q.n.length||q.g.length||q.h.length)||t-(K.v3t||0)<100) return;K.v3t=t;K.v3q=null;q.ep===K.ep&&bc({t:'v3',ep:K.ep,n:q.n,g:q.g,h:q.h});}// .1초에 한 번 (단검 3 · 반짝 6 · 자국 16 → ≤ 1100 B)
  Object.assign(H_,{
    h3(m,from){// 방장: 손님의 명중 (한도 · 피해 상한 확인 → 스토리 3 의 같은 식)
      if(!K.host||m.ep!==K.ep||K.sn!==3||!okRate(from)) return;const s3=S3();if(!s3||!s3.net.hit) return;
      const k=m.k==='s'||m.k==='t'?m.k:'g',dm=+m.dm,part=m.part==='head'||m.part==='limb'?m.part:'body';if(!(dm>0&&dm<=(k==='g'?200:100))) return;
      const r=RP.get(from),q=s3.net.at&&s3.net.at(m.nid|0);if(!r||!r.p||!q||hypot(q[0]-r.p[0],q[1]-r.p[1],q[2]-r.p[2])>150) return;// 1.11: 그 손님의 마지막 자리에서 150 m 넘는 적은 무시 (시야는 보지 않음 — 지연 때문에 진짜 명중을 버리게 됨)
      s3.net.hit(m.nid|0,k,dm,part,from);
    },
    d3(m){if(K.host||m.ep!==K.ep||K.sn!==3) return;const s3=S3();s3&&s3.net.hurt&&s3.net.hurt(+m.dm||0);},// 손님: 방장이 보낸 총탄 → 내 hurt
    b3(m,from){// 1.12 방장: 손님의 폭발 (한도 · 자리 · 150 m 확인 → 스토리 3 의 같은 식 · 처치는 그 손님 몫)
      if(!K.host||!m||m.ep!==K.ep||K.sn!==3||!K.play||!bRate(from)||!Array.isArray(m.p)||m.p.length!==3) return;const s3=S3(),p=m.p.map(Number),r=+m.r||7;
      if(!s3||!s3.net.blast||!p.every(isFinite)||!(r>0)||far4(from,p)) return;const f=fzD(m.z,r);if(!f) return;
      K.by=from;try {s3.net.blast(p,min(10,r),f,from);} finally {K.by=-1;}
    },
    k3(m,from){if(m.ep!==K.ep||K.host&&from!=null) return;m.by>=0&&m.by<10&&(K.kc[m.by]=(K.kc[m.by]||0) + 1);if(!K.host&&m.by===K.pid){const s3=S3();s3&&s3.net.mk&&s3.net.mk();}},// 처치 표 (사람별)
    x3(m){if(!K.host&&m.ep===K.ep&&K.sn===3) K.x3=m;},// 손님: 방장 전투 상태 (매 프레임 g3 가 맞춤)
    v3(m,from){if(K.host||from!==0||!m||m.ep!==K.ep||K.sn!==3) return;const s3=S3();s3&&s3.net.v3&&s3.net.v3(m);},// 1.11 손님: 보이기만 (단검 · 반짝 · 자국)
  });
  function emit(t,m){// mod_story · mod_fps 가 부름 (방장만 보냄)
    if(!K.on||!K.host||!K.play) return;
    if(t==='end'){bc(Object.assign({t:'end',ep:K.ep},m));return;}
    if(t==='seg'||t==='ckp'){bc(Object.assign({t,ep:K.ep},m));return;}
  }
  function kill(e){// mod_fps kill() (방장): 누가 잡았는지 · 시신의 것 (손님은 각자 줍기)
    if(!K.on||!K.host||!K.play) return;
    const m={t:'kill',ep:K.ep,nid:nidOf(e),by:K.by,pl:e.pl?1:0,ammo:e.ammo|0,gun:e.gun?1:0};e.P.cuf&&(m.cf=1);// 1.12 cf: 수갑
    H_.kill(m);bc(m);
  }
  function fpsStart(){// mod_fps start() 끝: 손님은 적 대리를 새로
    if(!K.on||!K.play) return;
    if(!K.host){RM.clear();clearPx();}
    else {prevN.clear();K.NS=max(K.NS,1);}
  }

  /* ── 일시정지 · 자리 비움 ── */
  function onPause(v){
    v||(K.awayM=0);
    if(!K.on||!K.play) return;
    if(K.host){bc({t:'pause',on:v?1:0,why:'menu'});return;}
    K.awayM=v?1:0;
  }
  document.addEventListener('visibilitychange',()=>{
    if(K.on&&K.play&&K.host) bc({t:'pause',on:document.hidden||G.paused?1:0,why:document.hidden?'away':'menu'});
    if(K.on&&K.play&&!K.host) K.away=K.awayM||document.hidden?1:0;// 손님: 탭이 뒤에 있으면 화면 갱신(update)이 멈춤 → 펌프(입력)가 이 값을 보냄
  });

  /* ── 알림 · 방 나가기 확인 ── */
  const toast=(s,b)=>G.lobby&&G.lobby.toast(s,b);
  function ask(cb){if(!K.on) return false;G.lobby&&G.lobby.confirm(K.host,()=>{G.net.leave('leave');});return true;}

  /* ── 연결 이벤트 ── */
  function wire(){
    const N=G.net;
    N.setSnapper(pid=>K.play&&K.host?snapper(pid):null);
    N.setInputer(()=>K.play&&!K.host?inputer():null);
    N.onSnap(onBin);
    for(const t in H_) N.on(t,(m,from)=>{try {H_[t](m,from);} catch (e){G.err('[coop] ' + t + ' ' + (e.stack||e));}});
    N.on('state',s=>{
      const on=s==='room';
      if(on&&!K.on){K.on=true;K.host=N.role==='host';K.pid=N.pid;K.ep=0;K.kc={};K.st0=1;K.sn=1;K.lost=0;K.awayM=0;K.away=0;K.lv=G.diff?G.diff.lv:'normal';RP.clear();G2.clear();K.ing=new Set([K.pid]);
        K.host||N.send(0,{t:'me',ql:G.Q?G.Q.level|0:0});}
    });
    N.on('closed',(why,was)=>{
      const wasPlay=K.play;
      K.on=false;K.play=false;K.scope=0;K.host=false;K.H=null;K.wait=0;K.hp=0;K.lost=0;K.awayM=0;K.away=0;
      for(const P of AV.values()) PP.remove(P);AV.clear();for(const pid of [...tags.m.keys()]) tags.del(pid);
      clearPx();RP.clear();G2.clear();G.arms&&G.arms.onFx===fxOut&&(G.arms.onFx=null);
      G.diff&&G.diff.unpin&&G.diff.unpin();
      if(wasPlay){try {G.desktop&&typeof G.desktop.toTitle==='function'?G.desktop.toTitle():G.story&&G.story.title();} catch (e){G.err('[coop] ' + e);}G.paused=false;}
      G.lobby&&G.lobby.closed(why,was,wasPlay);
    });
    N.on('join',pid=>{// 방장: 손님이 들어옴 (시작한 판이면 다음 안전한 자리에서)
      if(!K.host) return;const g=G2.get(pid)||{};g.ok=1;G2.set(pid,g);N.send(pid,{t:'lobby',diff:K.lv,st:K.st0});// 난이도 · 시작 스토리 (방 화면)
      if(K.play){g.late=1;g.told=0;K.ing.delete(pid);toast(N.cs(pid) + ' 참가');}
    });
    N.on('leave',pid=>{if(!K.host) return;RP.delete(pid);G2.delete(pid);if(K.ing.delete(pid)){ingSend();}K.play&&toast(N.cs(pid) + ' 나감');});
    N.on('lost',pid=>{K.play&&toast(N.cs(pid) + ' 연결 끊김 · 기다리는 중');});
    N.on('room',()=>{if(!K.host){for(const pid of [...RP.keys()]) if(!ros().some(r=>r.pid===pid)) RP.delete(pid);}avSync();});
    N.on('hostlost',()=>{K.lost=1;});N.on('hostback',()=>{K.lost=0;});
  }

  /* ── 매 프레임 ── */
  function update(dt){
    if(!K.on||!K.play) return;
    try {
      const F=FP();if((F&&F.on||(SX()||X5()))&&G.arms&&G.arms.D.shots!==shots){shots=G.arms.D.shots;shotT=now();}// 내가 쏨 → 친구 화면 총구 불꽃 (스토리 1 ~ 5)
      K.away=K.host?0:(K.awayM||document.hidden?1:0);
      K.N=K.host?nPresent():ros().length;
      if(K.host) hostTick(dt);else guestTick(dt);
      X5()&&s5Tick(dt);// 스토리 5 전투 (1.10)
      waitTick(dt);
      avSync();avPose(dt);
      X5()&&av5();// 스토리 5: 헬기 문 사수 동안 친구 모습 숨김 (1.11)
      G.arms&&G.arms.onFx!==fxOut&&(G.arms.onFx=fxOut);// 1.12 보이기만 'u' (내 던지기 · 갈고리 · 불)
      G.cuff&&G.cuff.sync();// 1.12 이번 프레임에 수갑 찬 대리 → 바로 무릎 꿇린 모습 (그리기 전에)
    } catch (e){G.err('[coop] ' + (e.stack||e));}
  }
  function prepare(){
    if(!K.on||!K.play) return;
    try {
      if(!K.host) G.paused=!!(K.hp||K.H&&K.H.paused&&K.H.on||K.lost);// 손님: 방장이 멈추면 멈춤 · 내 메뉴로는 세상이 멈추지 않음 (자리 비움)
      tagDraw();
    } catch (e){G.err('[coop] ' + (e.stack||e));}
  }

  // 이야기 'title' 감싸기: 손님 · 방장이 스스로 '처음 화면'을 누르면 방을 나갈지 먼저 물음 (안의 정리용 title(1) 은 그대로)
  function wrapTitle(){
    const st=G.story;if(!st||st._cw) return;st._cw=1;const t0=st.title;
    st.title=function(q){if(K.on&&K.play&&!q){ask();return;}return t0.apply(this,arguments);};
  }

  G.coop={get on(){return K.on;},get play(){return K.play;},get host(){return K.host;},get guest(){return K.on&&!K.host;},get pid(){return K.pid;},
    get N(){return K.N;},get NS(){return K.NS;},get QL(){return K.QL;},get ep(){return K.ep;},get scope(){return K.scope;},get kc(){return K.kc;},
    get by(){return K.by;},set by(v){K.by=v;},get hs(){return K.hs;},set hs(v){K.hs=v;},get lv(){return K.lv;},get waiting(){return !!K.wait;},
    get hostPaused(){return !!(K.hp||K.H&&K.H.paused&&K.H.on);},get hostLost(){return !!K.lost;},get away(){return !!K.away;},
    setLv(l){if(!K.host||!(G.diff&&G.diff.T&&G.diff.T[l])) return;if(l==='hard'&&G.story&&G.story.seen()!==1) return;K.lv=l;bc({t:'lobby',diff:l,st:K.st0});},
    setSt(n){if(!K.host||K.play||!(n>=1&&n<=MAXS&&ONS.includes(n))) return;K.st0=n|0;bc({t:'lobby',diff:K.lv,st:K.st0});},get st0(){return K.st0;},get sn(){return K.sn;},MAXS,ONS,
    // 스토리 2 (1.08)
    a2(m){if(K.on&&K.play&&!K.host&&K.sn===2&&m&&typeof m==='object') sd(0,Object.assign({},m,{t:'a2',ep:K.ep}));},
    c2(c){K.on&&K.host&&K.play&&bc({t:'c2',ep:K.ep,c});},
    f4(h){K.on&&K.host&&K.play&&K.sn===4&&bc({t:'s4f',ep:K.ep,h});},jump4(b,o){if(!K.on||!K.host||!K.play) return;K.ep=(K.ep + 1)&255;bc(goMsg({jump:b,o,s:4}));K.lastRow=-1;},// 스토리 4 블록: 실패 카드 · 다시 하기
    f2(why){K.on&&K.host&&K.play&&bc({t:'s2f',ep:K.ep,why});},
    f3(k){K.on&&K.host&&K.play&&K.sn===3&&bc({t:'s3f',ep:K.ep,k:k?1:0});},jump3(b,o){if(!K.on||!K.host||!K.play||K.sn!==3) return;K.ep=(K.ep + 1)&255;bc(goMsg({jump:b,o,s:3}));K.lastRow=-1;},// 스토리 3: 실패 카드 · 다시 하기 (방장 → 모두)
    e5(k){K.on&&K.host&&K.play&&K.sn===5&&bc({t:'e5',ep:K.ep,k});},// 스토리 5 결말 결과 (방장 → 모두)
    jump5(b,o){if(!K.on||!K.host||!K.play||K.sn!==5) return;K.ep=(K.ep + 1)&255;bc(goMsg({jump:b,o,s:5}));K.lastRow=-1;},// 스토리 5 방장 다시 하기 → 손님도 같은 체크포인트
    jump2(b,o){if(!K.on||!K.host||!K.play) return;K.ep=(K.ep + 1)&255;bc(goMsg({jump:b,o,s:2}));K.lastRow=-1;K.x2j='';},
    who(pid){const r=RP.get(pid);return here2(r)?{pid,p:r.p,yaw:r.yaw}:null;},
    h3,d3,k3,ps3,at3,v3,b3,cuf,// 1.12 b3 폭발 · cuf 수갑 (손님 → 방장) · 1.10 스토리 3 전투 (손님 명중 · 손님 피해 · 처치 · 노릴 손님 · 사람 자리) · 1.11 보이기만 'v3'
    others(){const L=[];for(const r of RP.values()) here2(r)&&L.push({pid:r.pid,p:r.p,yaw:r.yaw});return L;},
    note(k,h){k==='choice'&&toast(h===false?'데려온 사람이 고르는 중':'방장이 고르는 중');},// h = 방장이 고름 (1.08: 아니면 데려온 사람)
    at,seat,roff,gate,sk,skip,emit,advance,start,kill,fpsStart,claim,blast,shoot,pick,vis1,near,anyLos,camp,env,pp,chest:chestOf,
    allDown,any,extra,rate,capAdd,tot,wait1,card,onPause,ask,
    D:{RP,AV,RM,PX,G2,K},
    test:tst?{
      jump(b,o){if(!K.host) return;if(K.sn===3&&S3()){K.ep=(K.ep + 1)&255;bc(goMsg({jump:b,o,s:3}));K.lastRow=-1;S3().go(b,o);return;}if(K.sn===4&&S4()){G.coop.jump4(b,o||{});S4().go(b,o||{});return;}if(K.sn===2&&S2()){G.coop.jump2(b,o||{});S2().go(b,o||{});return;}if(X5()){K.ep=(K.ep + 1)&255;bc(goMsg({jump:b,o:o||{},s:5}));K.lastRow=-1;S5().go(b,o||{});return;}K.ep=(K.ep + 1)&255;bc(goMsg({jump:b,o}));K.lastRow=-1;G.story.go(b,o);},
      shoot(pid,dm){if(!K.host) return;const F=FP();const r=RP.get(pid);if(!r||!F.on) return 0;sd(pid,{t:'dmg',ep:K.ep,k:'b',dm,from:[r.p[0]+3,r.p[1]+1.5,r.p[2]]});return 1;},
      down(){const F=FP();F&&F.on&&F.die();},
      tp(p){const F=FP();if(F&&F.on){F.pl.p=p.slice();}}
    }:null};
  /* ── 스토리 4 전투 (착륙장 · 방장이 적): 적 목록 = G.story4.net.ids() (사진 L · 손님 R2) → 손님 E4 의 모습 (px) · 손님 명중 'h4' · 로켓 폭발 'b4' → 방장이 피해 · 처치 'k4' (누가)
       적이 손님을 맞힘 → 그 손님에게 'd4' (총탄 · 폭발) · 공격 상태 'x4' (공격 · 처치 수 · 쉼 · 수색 · 헬기) · 적 폭발물 거울 'z4' (보기만) ── */
  const s4c=()=>K.on&&K.play&&K.sn===4;
  function t4(){const L=[];if(!(s4c()&&K.host)) return L;for(const r of RP.values()) if(present(r)&&!r.dead) L.push({pid:r.pid,p:r.p.slice(),cr:r.cr||0,mv:r.mv||0});return L;}// 방장: 적이 노릴 수 있는 손님
  function x4Send(s4){const st=s4.net.state&&s4.net.state();if(!st) return;const j=JSON.stringify(st),t=now();if(j!==K.x4j||t-(K.x4t||0)>2000){K.x4j=j;K.x4t=t;bc(Object.assign({t:'x4',ep:K.ep},st));}}
  function s4Apply(dt){// 손님: 방장 적 → 내 E4 의 모습 (자리 · 몸 방향 · 자세 · 조준 · 총 · 쓰러짐 · 총구 불꽃) · 사진에서 빠진 적 (시신 정리 · 다시 하기) 은 지움
    const s4=S4(),H=K.H;if(!s4||!s4.net.pup) return;
    const ok=!!(H&&H.sn===4&&now()-H.rx<1500&&s4.S.beat==='lz'&&s4.S.mode);
    for(const e of s4.E.slice()) if(e.px){const r=R2.get(e.nid);if(!ok||!r||H.rx-r.ts>400) s4.net.unpup(e.nid);}
    if(!ok) return;
    for(const [nid,r] of R2){if(H.rx-r.ts>400) continue;const e=s4.net.pup(nid,r);if(!e) continue;
      const P=e.P;sm(P.p,r.p,dt,12);P.yaw+=wrp(r.yaw-P.yaw)*min(1,dt*14);P.vis=r.vis;r.gun&&(P.gun=r.gun);
      if(e.kd||r.dead){P.dead=true;P.pose='dead';P.aim=null;P.look=null;P.cuf=e.cf||r.cuf?1:0;} else {P.dead=false;P.cuf=0;P.pose=r.pose;P.aim=r.aim;P.look=r.aim;}// 1.12 cuf: 수갑
      !P.dead&&r.pose==='fire'&&r.gun!=='rpg7'&&fireFx(P,e.fx||(e.fx={t:0}),dt,'r762');
    }
  }
  Object.assign(G.coop,{t4,
    d4(pid,m){s4c()&&K.host&&sd(pid,Object.assign({t:'d4',ep:K.ep},m));},// 방장 → 맞은 손님
    h4(nid,dm,part){if(s4c()&&!K.host&&nid) sd(0,{t:'h4',ep:K.ep,nid,dm:+(+dm).toFixed(2),part});return 1;},// 손님 → 방장: 맞혔다 (표시는 맞힘 · 처치는 k4)
    b4(p,r,f){s4c()&&!K.host&&sd(0,Object.assign({t:'b4',ep:K.ep,p:[p[0],p[1],p[2]],r},zo(f,r)));},// 1.12 z: 피해 곡선
    k4(e,byMe){if(!(s4c()&&K.host)||!e.nid) return;const m={t:'k4',ep:K.ep,nid:e.nid,by:byMe?K.by>=0?K.by:K.pid:-1};e.P.cuf&&(m.cf=1);H_.k4(m);bc(m);},// 누가 잡았는지 (방장 0 · 손님 pid · 아군/정리 −1) · 1.12 cf 수갑
    z4(m){s4c()&&K.host&&bc(Object.assign({t:'z4',ep:K.ep},m));},
    q4(i){s4c()&&!K.host&&Number.isInteger(i)&&sd(0,{t:'q4',ep:K.ep,i});}});// 1.11 손님 → 방장: 수색 자리 i 를 찾았다 (방장이 자리 · 거리 확인 → x4 sd 찾은 자리 비트 · sb 찾은 사람 · sx 끝 · tg 겨누는 RPG ◆)
  function far4(from,p){const r=RP.get(from);return !r||!r.p||!Array.isArray(p)||!(hypot(p[0]-r.p[0],p[1]-r.p[1],p[2]-r.p[2])<=150);}// 1.11 방장: 손님의 마지막 자리에서 150 m 넘음 (또는 자리 모름) → 그 알림은 버림 (시선 검사 없음)
  Object.assign(H_,{
    h4(m,from){if(!K.host||m.ep!==K.ep||!s4c()||!okRate(from)) return;const s4=S4();if(!s4||!s4.net.hit) return;const dm=+m.dm;if(!(dm>0&&dm<=500)) return;
      const e=s4.E.find(x=>x.nid===(m.nid|0)&&!x.px);if(!e||far4(from,e.P.p)) return;// 1.11: 그 적이 손님에게서 150 m 넘으면 버림
      const part=m.part==='head'||m.part==='limb'?m.part:'body';K.by=from;try {s4.net.hit(m.nid|0,dm,part);} finally {K.by=-1;}},
    b4(m,from){if(!K.host||m.ep!==K.ep||!s4c()||!bRate(from)||!Array.isArray(m.p)||m.p.length!==3) return;const s4=S4(),p=m.p.map(Number),r=+m.r||7;if(!s4||!p.every(isFinite)||!(r>0)||far4(from,p)) return;// 1.11: 폭발점이 150 m 넘으면 버림 · 1.12 폭발 한도 (명중 한도와 따로)
      const f=fzD(m.z,r);K.by=from;try {s4.net.blast(p,min(10,r),f);} finally {K.by=-1;}},
    q4(m,from){if(!K.host||m.ep!==K.ep||!s4c()||!okRate(from)||!Number.isInteger(m.i)||m.i<0||m.i>15) return;const s4=S4(),r=RP.get(from);if(!s4||!s4.net.sq||!present(r)||r.dead) return;s4.net.sq(m.i,from,r.p.slice());},// 1.11 방장: 손님의 수색 (자리 · 그 손님의 마지막 자리 확인은 mod_story4)
    k4(m,from){if(m.ep!==K.ep||K.host&&from!=null) return;m.by>=0&&m.by<10&&(K.kc[m.by]=(K.kc[m.by]||0)+1);if(K.host) return;const s4=S4();s4&&s4.net.k4&&s4.net.k4(m.nid|0,m.by===K.pid,!!m.cf);},
    d4(m){if(K.host||m.ep!==K.ep||K.sn!==4) return;const s4=S4();s4&&s4.net.dmg&&s4.net.dmg(m);},
    x4(m){if(K.host||m.ep!==K.ep||K.sn!==4) return;const s4=S4();s4&&s4.net.x4&&s4.net.x4(m);},
    z4(m){if(K.host||m.ep!==K.ep||K.sn!==4) return;const s4=S4();s4&&s4.net.z4&&s4.net.z4(m);},
  });


  /* ── 스토리 5 전투 ── (1.10) 방장이 적 (나오기 · AI · 사격 · 처치 · 관문) · 손님은 방장 사진(L)의 적 모습 · 명중은 방장에게
     'h5' 손님 → 방장: 모은 명중 {L:[[번호, 피해]], S:[[구조물, 피해]]} (G.coop.by = 그 손님 → 처치 · K.kc 는 그 손님)
     'k5' 처치 {nid, by, f} · 'c5' 숫자 (바뀔 때 · 2초마다) · 'd5' 손님 피해 (그 손님에게만) · 'v5' 보이기만 (대공포 · 로켓 · 수류탄)
     1.11 바닥 총: 'l5' 방장 → 모두 (적이 떨군 총 · 번호) · 'p5' 손님 → 방장 (줍겠다 · G.coop.by) · 'q5' 방장 → 모두 (누가 주웠는지 · i 0 = 비움) — 판정은 mod_story5
     적 번호 · 피해 규칙 · 쓰러짐(10초 뒤 방장 곁)은 mod_story5 의 온라인 전투 절 */
  const s5L=()=>{const s=S5();return s&&s.net.L&&K.host?s.net.L():[];};
  let m5f=-1,m5L=[];
  function mates5(){// 방장: 적이 노릴 수 있는 손님 (들어와 있고 · 살아 있고 · 자리 비움 아님) — 프레임마다 한 번
    if(!K.host||!K.play) return [];if(m5f===G.frame) return m5L;m5f=G.frame;m5L=[];
    for(const r of RP.values()) if(present(r)&&!r.dead&&r.p) m5L.push({pid:r.pid,p:r.p,eh:r.eh||1.55,cr:r.cr||0,mv:r.mv||0});
    return m5L;
  }
  function x5(t,m,pid){// mod_story5 → 보냄 (손님은 'h5' 만 · 방장은 모두에게 또는 한 사람에게)
    if(!K.on||!K.play||!X5()) return;const q=Object.assign({},m,{t,ep:K.ep});
    if(!K.host){(t==='h5'||t==='p5')&&sd(0,q);return;}// 손님 → 방장: 명중 · 바닥 총 줍기
    if(t==='k5'&&q.by>=0) K.kc[q.by]=(K.kc[q.by]||0) + 1;
    pid!=null?sd(pid,q):bc(q);
  }
  function s5Tick(dt){
    const s=S5();if(!s||!s.net.on) return;
    if(K.host){const j=JSON.stringify(s.net.cnt()),t=now();if(j!==K.c5j||t - (K.c5t||0)>2000){K.c5j=j;K.c5t=t;bc(Object.assign({t:'c5',ep:K.ep},JSON.parse(j)));}return;}
    s.net.px(R2,dt);
  }
  const g5=(m,from)=>!K.host&&from===0&&m&&m.ep===K.ep&&!!X5();// 손님: 지금 판의 방장 메시지
  for(const t of ['h5','p5']) H_[t]=(m,from)=>{if(!K.host||from==null||!m||m.ep!==K.ep||!X5()||!okRate(from)) return;K.by=from;try {S5().net.on(t,m);} finally {K.by=-1;}};// 손님 → 방장 (그 손님 = G.coop.by)
  H_.k5=(m,from)=>{if(!g5(m,from)) return;m.by>=0&&(K.kc[m.by]=(K.kc[m.by]||0) + 1);S5().net.on('k5',m);};
  for(const t of ['c5','d5','v5','l5','q5']) H_[t]=(m,from)=>{g5(m,from)&&S5().net.on(t,m);};
  function av5(){const s=S5();if(s&&s.S.cm==='gun') for(const P of AV.values()) P.vis=false;}// 헬기 문 사수 (1번째 전투 · 증원군): 친구는 모두 제 헬기 문 → 내 시점과 겹침 · 모습 · 꼬리표 숨김
  Object.assign(G.coop,{x5,mates5,up5:anyUp});
  G.register('coop',{
    init(){wrapTitle();if(NETOK()) wire();},
    update,prepare
  },'story');
}
