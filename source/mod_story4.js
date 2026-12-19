'use strict';
/* STORY 4 — 폐허가 된 서강 : 고혁명의 배신 (대한민국편) · 흐름 · 대치 · 무전 */
{
  const PP=G.people,sin=Math.sin,cos=Math.cos,PI=Math.PI,H=Math.hypot,cl=G.clamp,R=Math.random,mn=Math.min,mx=Math.max,ab=Math.abs;
  const BEATS=['intro','land','approach','talk','radio','lz','end'];
  const XBEATS=['lz'];// 1.06 확장 (CONTRACT v9): 대본 줄이 없는 가상 장면 — 착륙장 방어 · ?ext=0 이면 없음 (고가도로는 이번에 뺌 → 착륙장 5번째 공격으로 대신)
  const NARR='고혁명은 리충성이 죽는 것을 지켜본 후, 리옥선을 죽여야된다고 생각하고 자신을 진심으로 존경하는 부하들과 함께 항복하려고 헬리콥터를 타고 대한민국 서강으로 간다.';
  // 대본: [화자,대사,연출?] / '*' 해설 / '#' 장소 / '!' 연출,대기초 / '?' 관문 / '@' 장면 — 괄호 지문은 연출로만 보여 준다
  const SC=[
    ['@','intro'],['!','card',4.2],['*',NARR],['!','fp',2.4],['#','서강시 · 폐허 — 새벽'],
    ['@','land'],['!','land',2.4],// (헬기가 착륙한다)
    ['김민철','어? 뭐야 북한군의 헬기잖아?','heli'],
    ['마스크 대령','경계하라!','raise'],
    ['?','landed'],['!','door',2.4],
    ['박창원','누가 내립니다!','out'],
    ['@','approach'],['!','walk',0],['?','arrived'],// (고혁명이 특전사들한테 다가온다)
    ['@','talk'],['!','aimko',1.5],// (총을 겨누며)
    ['마스크 대령','당신은 누구요?'],
    ['고혁명','나는 고혁명이라는 조선의 장교요.','calm'],
    ['고혁명','남조선에 항복하러 왔소.'],
    ['고혁명','앞으로 남조선을 적극 지원하겠소.'],
    ['@','radio'],['!','call',2.8],// (리옥선이 무전기로 고혁명에게 연락한다)
    ['리옥선','고혁명 동무, 어디갔소?'],
    ['리옥선','분명 남조선 ㅅㄲ들을 처리하러간다고 하지않았소?'],
    ['고혁명','지금 찾고 있습네다.'],
    ['리옥선','이게 어딜 날 속이려고!'],
    ['리옥선','난 동무가 남조선에 항복한것을 다 안다!'],
    ['고혁명','저는 인민들을 리옥선 동지한테서 구출하기 위해 항복했습네다.'],
    ['리옥선','그렇다면 동무는 특별히 나중에 두개골을 으스러주겠소!'],
    ['고혁명','리옥선 동지, 동무는 남조선을 이길 수 없습네다.'],
    ['리옥선','어디 두고 보라지!'],
    ['!','throw',3.2],// (리옥선이 무전기를 집어던진다)
    ['!','quiet',3.4],
    ['@','end'],['!','end',0],
  ];
  const COL={'김민철':'#8fd0ff','마스크 대령':'#ffb46e','박창원':'#9be38f','고혁명':'#ffc27a','리옥선':'#ff8b7a'};
  const who={'김민철':'me','마스크 대령':'col','박창원':'park','고혁명':'ko','리옥선':'ko'};
  const S={on:0,beat:'',i:0,t:0,nx:0,cm:'fp',ct:0,bk:0,bkT:0,bkR:2,g:null,gt:0,spk:null,lineEnd:0,mv:0,wk:0,fix:null,fixF:0,
    hT:0,hR:0,rotT:1,doorT:0,radio:0,gunT:3,smT:0,cut:null,arr:0,tl:{},env:null};
  const me={p:[0,0,0],o:[0,0,0],yaw:0,pit:0,bob:0,bA:0,aim:0,aimT:0,sw:[0,0],j:{},jo:0};// j 점프 상태 (G.people.hop) · jo 카메라 높이 보정
  const W={sq:[],crew:[]},wait=[],ui={};
  const later=(s,f)=>wait.push([S.t + s,f]);
  const $=id=>document.getElementById(id);
  const ss=(a,b,x)=>{x=cl((x - a)/(b - a),0,1);return x*x*(3 - 2*x);};
  const fw=y=>[sin(y),0,cos(y)];
  const dxz=(a,b)=>H(a[0] - b[0],a[2] - b[2]);
  const yawTo=(a,b)=>Math.atan2(b[0] - a[0],b[2] - a[2]);
  const wrap=a=>Math.atan2(sin(a),cos(a));
  const mix=(a,b,k)=>[a[0] + (b[0] - a[0])*k,a[1] + (b[1] - a[1])*k,a[2] + (b[2] - a[2])*k];
  const AR=()=>G.arms&&G.arms.bind?G.arms:null;// 무기 (G.arms §3.2): 대치 장면이라 방아쇠는 언제나 안전 (Q2) · 줍기 · 교체 · 조준만

  /* ── 폐허 계약 (없으면 대체값) ── */
  const FK={start:[0,0,0,0],squad:[[-1.7,0,.7,0],[1.6,0,.5,0],[-3.1,0,-.5,.2],[3,0,-.4,-.2],[.3,0,-1.7,0]],lz:[0,0,26],meet:[0,0,6.5],
    crew:[[-4,0,23,PI],[4,0,23,PI],[-3.5,0,29,PI],[3.5,0,29,PI]]};
  const FS={heli:0,rotor:1,door:0};
  const RU=()=>G.ruins||{};
  const K=()=>{const k=RU().K;return k&&k.start&&k.lz&&k.meet&&k.squad&&k.squad.length?k:FK;};
  const RS=()=>{const s=RU().S;return s&&typeof s==='object'?s:FS;};
  function rc(f,...a){const v=RU();try {return typeof v[f]==='function'?v[f](...a):undefined;} catch (e){G.err('[story4] ruins.' + f + ' ' + e);}}
  const gnd=(x,z)=>{const y=rc('ground',x,z);return Number.isFinite(y)?y:0;};
  const col=(p,r)=>{const q=rc('collide',p,r);return q&&Number.isFinite(q[0])&&Number.isFinite(q[2])?[q[0],Number.isFinite(q[1])?q[1]:gnd(q[0],q[2]),q[2]]:[p[0],gnd(p[0],p[2]),p[2]];};
  const at=(q,dy=0)=>[q[0],gnd(q[0],q[2]) + dy,q[2]];
  const U=()=>{const k=K(),d=[k.lz[0] - k.start[0],0,k.lz[2] - k.start[2]],n=H(d[0],d[2])||1;return[d[0]/n,0,d[2]/n];};// 분대 → 착륙장 방향
  function hp(){// 헬기 현재 위치 (없으면 대체 궤적: 멀리 상공 → 착륙장)
    const q=rc('heliPos');if(q&&Number.isFinite(q[0])&&Number.isFinite(q[1])) return q;
    const k=K(),u=U(),h=RS().heli||0,e=1 - (1 - h)**2,l=k.lz;
    const a=[l[0] + u[0]*420 + u[2]*160,gnd(l[0],l[2]) + 150,l[2] + u[2]*420 - u[0]*160],b=[l[0] + u[0]*60,gnd(l[0],l[2]) + 30,l[2] + u[2]*60],c=at(l,2);
    return mix(mix(a,b,e),mix(b,c,e),e);
 }
  function door(){// [문간 객실 바닥(지면 +1 m), 뛰어내려 딛는 땅] — 착륙한 헬기 행렬이 있으면 왼쪽 문 (Mi-8, 기체 +X = 바깥)
    const k=K(),l=k.lz,m=k.meet,M=RS().heli>=.999&&rc('heliM');
    if(M&&M.length===16&&H(M[12] - l[0],M[14] - l[2])<1.5){const a=M4.point(M,[1.15,1,4.25]),g=at(M4.point(M,[2.1,0,4.25]));return S.dr=[[a[0],mx(a[1],g[1] + .9),a[2]],g];}
    if(S.dr) return S.dr;
    const d=[m[0] - l[0],0,m[2] - l[2]],n=H(d[0],d[2])||1;
    return[at([l[0] + d[0]/n*1.3,0,l[2] + d[2]/n*1.3],1),at([l[0] + d[0]/n*2.4,0,l[2] + d[2]/n*2.4])];
 }
  const MEET=()=>{const k=K(),[,g]=door(),m=k.meet,d=[g[0] - m[0],0,g[2] - m[2]],n=H(d[0],d[2])||1,r=mn(5.2,n*.4);return at([m[0] + d[0]/n*r,0,m[2] + d[2]/n*r]);};// 빠른 걸음이 끝나는 곳 (만남 지점 5 m 앞)
  function hop(P,a,b,then){// 문간 바닥에 나타나 웅크렸다가 땅으로 내려선 뒤 곧바로 걷는다
    P.vis=true;P.wp=null;P.dp=null;P.face=null;P.p=a.slice();P.yaw=yawTo(a,b);P.pose='stand';P.tgt=null;
    later(.4,()=>P.pose='crouch');
    later(.75,()=>P.dp={t:S.t,d:.4,a:P.p.slice(),b:b.slice()});
    later(1.15,()=>{G.sfx.play('click',{pos:b,gain:.9,rate:.2});G.sfx.play('click',{pos:b,gain:.6,rate:.13});});
    later(1.4,()=>{P.pose='stand';then(P);});
 }
  function koWalk(P){// 손을 보인 채 빠르게 다가오다가 만남 지점 앞에서 걸음을 늦춘다
    const k=K();S.tl.ground=S.t;P.look=at(k.start,1.6);
    walk(P,[MEET()],1.65,Q=>{S.arr=1;S.tl.arrive=S.t;walk(Q,[at(k.meet)],1.3,R=>{S.tl.stop=S.t;R.pose='handsup';R.yaw=yawTo(R.p,k.start);});});P.free=1;
 }

  /* ── 무기 어댑터 · 바닥 총 (§4.5: 엄폐 구역 4.5 m 안, 분대 쪽) ── */
  const DROP4={k2:12,k2c1:3,k2c:12,k2a:12,m16:8,aug:8,akm:6,k7:10,k14:8,rpg7:4,m134:3};
  const free=()=>!!(S.on&&S.cm==='fp'&&S.bk<.5&&!S.cut&&S.beat!=='end'&&G.people.fp.on);
  function adapter(){
    return{story:4,hits:'safe',hud:'lite',onHit:null,onBlast:null,hurtSelf:null,
      eye:()=>[me.p[0],me.p[1] + 1.6 + (me.j.y||0),me.p[2]],fwd:()=>[sin(me.yaw)*cos(me.pit),sin(me.pit),cos(me.yaw)*cos(me.pit)],
      solid:(o,d,m)=>{const t=rc('ray',o,d,m);return Number.isFinite(t)?t:m;},
      ground:(x,z)=>gnd(x,z),collide:(p,r)=>col(p,r),
      me:()=>({p:me.p,yaw:me.yaw,pit:me.pit,mv:S.v||0,cr:0,run:S.run||0,air:me.j.y>0?1:0}),
      recoil:(dp,dy)=>{me.pit=cl(me.pit + dp,-1.3,1.3);me.yaw+=dy;},
      allow:()=>{const f=free()?1:0;return{free:f,fire:0,ads:f,sw:f,use:f,rl:f,util:0};},// 쏘기는 언제나 막힘 → 딸깍 + '지금은 쏠 수 없다' · 1.12 대치 중 4번 칸(수류탄 · 화염병 · 갈고리 · 수갑) 없음
      busyE:()=>false,people:()=>PP.list.map(P=>P.p.slice())};
 }
  function drops4(){
    const a=AR();if(!a||!a.drops) return;
    const k=K(),u=U(),o=me.o,c=[],[,d1]=door(),mt=MEET();
    for(let i=0;i<90;i++){const g=R()*2*PI,r=1.4 + R()*2.6,x=o[0] + sin(g)*r,z=o[2] + cos(g)*r;if((x - o[0])*u[0] + (z - o[2])*u[2]>.6) continue;c.push([x,gnd(x,z),z]);}// 엄폐선 앞으로는 놓지 않음
    const away=[...W.sq.map(P=>[P.p[0],0,P.p[2],1.1]),[k.start[0],0,k.start[2],.9]];
    const path=[[d1,mt,1.5],[mt,at(k.meet),1.5],...W.crew.map(C=>[d1,C.home])];
    a.drops.scatter(c,3,DROP4,{cnt:{},hs:{n:0,cap:1},caps:{k14:1},away,path,gap:1.6});
 }
  function armsOn(){// 시작 · 다시 하기 · 장면 점프: K2C1 30+120 · 새 바닥 배치 (이월 없음 Q6)
    const a=AR();if(!a) return;
    try {a.bind(adapter());a.kit(4);drops4();G.params.get('drops')==='all'&&a.drops.all();} catch (e){G.err('[story4] arms ' + (e.stack||e));}
 }
  function armsStep(dt){// 자유 조작이 아니면 무기 입력은 모두 무시
    const a=AR();if(!a||!a.bound) return;
    const f=free();
    if(S.mode){const ff=f&&!S.dead;if(!ff||S.bot){a.bot=true;for(const q in a.inp) a.inp[q]=0;} else a.bot=false;ff&&S.bot&&S.mode==='foot'&&botFoot4(dt);}// 착륙장: 봇은 스토리 5 처럼 매 프레임 입력을 새로
    else if(!f||S.bot){a.bot=true;if(!f) for(const q in a.inp) a.inp[q]=0;} else a.bot=false;
    a.step(dt);
    for(const it of a.drops.list) it.prop.vis=!S.cut;// 집무실 컷에는 폐허의 바닥 총을 그리지 않는다
 }

  /* ── 인물 ── */
  const add=(k,o)=>PP.add(k,Object.assign({pose:'stand',gun:0},o));
  function walk(P,pts,sp,done,pose){P.wp=pts.map(q=>q.slice());P.sp=sp;P.done=done;P.wpose=pose||'walk';P.pose=P.wpose;P.vis=true;P.stk=0;P.face=null;}
  const chest=P=>{const e=PP.eye(P);return[e[0],e[1] - .3,e[2]];};
  function aimAt(P,T,crouch){P.pose=crouch?'crouch':'aim';P.tgt=T;P.face=T;}
  function low(P){P.pose='stand';P.tgt=null;P.aim=null;}
  function stage(n){// n = 장면 번호: 그 장면 시작 상태를 누적 배치
    const k=K(),rs=RS(),[d0,d1]=door();
    PP.clear();W.sq=[];W.crew=[];wait.length=0;S.fix=null;S.fixF=0;S.radio=0;S.cut=null;
    const nm=['col','park','lee','shin','jb'],kd=['mask','rok','rok','rok','rok'],sd=[3,5,9,11,7],lz=at(k.lz),u=U(),s0=k.start;
    // 분대: 플레이어 앞쪽 · 양옆 모래주머니 뒤 (대령은 왼쪽 앞에 서고, 둘은 무릎쏴) — 플레이어는 한 걸음 뒤
    const LAY=[[-1.05,.55],[1.05,.75],[-2.05,.72],[2.7,.62],[-4.1,.58]];
    k.squad.slice(0,5).forEach((q,i)=>{const o=LAY[i],w=col([s0[0] + u[2]*o[0] + u[0]*o[1],0,s0[2] - u[0]*o[0] + u[2]*o[1]],.3);w[3]=q[3]||0;
      const P=add(kd[i],{p:w,yaw:w[3],gun:'rifle',seed:sd[i],look:at(k.lz,3)});P.home=w;W[nm[i]]=P;W.sq.push(P);});
    W.ko=add('nko',{p:d0,yaw:yawTo(d0,k.meet),seed:23,vis:false});
    (k.crew||[]).slice(0,4).forEach((q,i)=>{const P=add('nk',{p:at(q),yaw:q[3]||yawTo(q,k.meet),gun:'ak',seed:41 + i*5,vis:n>=2,look:at(k.meet,1.5)});P.home=q;W.crew.push(P);});
    rs.heli=n<1?0:n<2?.3:1;rs.rotor=n<2?1:.45;rs.door=n<2?0:1;S.hT=rs.heli;S.hR=0;S.rotT=rs.rotor;S.doorT=rs.door;
    if(n>=1) W.sq.forEach((P,i)=>{P.look=null;});
    S.arr=n>=3?1:0;S.tl={};
    if(n>=2){
      W.sq.forEach((P,i)=>aimAt(P,i===0||i===1?W.ko:W.crew[i % mx(1,W.crew.length)]||W.ko,i===1||i===2));
      W.ko.vis=true;W.ko.p=d1;W.ko.yaw=yawTo(d1,k.meet);W.ko.pose='handsup';W.ko.look=at(k.start,1.6);
    }
    if(n>=3){W.ko.p=at(k.meet);W.ko.yaw=yawTo(k.meet,k.start);}
    if(n>=4){const C=W.col,f=fw(yawTo(C.p,W.ko.p));C.p=col([C.p[0] + f[0]*.35,0,C.p[2] + f[2]*.35],.3);aimAt(C,W.ko);W.ko.pose='stand';W.ko.look=PP.eye(C);}
    // 플레이어: 엄폐물 뒤
    me.o=col([k.start[0] - U()[0]*1.5,0,k.start[2] - U()[2]*1.5],.3);me.p=me.o.slice();me.yaw=k.start[3]!=null?k.start[3]:yawTo(k.start,k.lz);me.pit=-.03;me.aim=me.aimT=0;me.j={};slClr();me.jo=0;
    G.people.fp.on=n>=1?1:0;
 }

  /* ── 연출 ── */
  function act(a){
    const k=K(),rs=RS(),[d0,d1]=door();
    if(a==='card'){S.cm='est';S.ct=0;S.bk=S.bkT=1;ui.t.style.opacity=1;later(3.2,()=>{ui.t.style.opacity=0;S.bkT=0;S.bkR=.5;});S.hT=.3;S.hR=.3/16;}
    if(a==='fp'){S.bkT=1;S.bkR=2.5;later(.45,()=>{S.cm='fp';G.people.fp.on=1;stageFp();S.bkT=0;S.bkR=1.4;ui.h.style.opacity=1;later(8,()=>ui.h.style.opacity=0);});}
    if(a==='land'){S.hT=1;S.hR=.07;S.fix='heli';S.fixF=S.t + 5;W.sq.forEach(P=>P.look=hp());}
    if(a==='heli'){S.fix='heli';S.fixF=S.t + 4;}
    if(a==='raise'){// 경계하라! — 분대가 헬기를 겨눔 (둘은 무릎쏴)
      W.sq.forEach((P,i)=>later(.15 + i*.22,()=>{aimAt(P,'heli',i===1||i===2);G.sfx.play('click',{gain:.35,rate:.6 + R()*.2});}));
   }
    if(a==='door'){S.doorT=1;S.rotT=.45;S.fix=d0;S.fixF=S.t + 4;}
    if(a==='out'){// 고혁명이 문간에 나타나 땅으로 내려서서 곧장 걷는다 · 부하들이 하나씩 뒤따라 내려 헬기 옆으로
      const P=W.ko,n=[d1[0] - d0[0],0,d1[2] - d0[2]],nl=H(n[0],n[2])||1,o=[d1[0] + n[0]/nl*.7,d1[1],d1[2] + n[2]/nl*.7];P.look=at(k.start,1.6);
      hop(P,d0,d1,koWalk);S.fix=P;S.fixF=S.t + 3.5;
      W.sq.forEach((Q,i)=>Q.tgt=i<2?W.ko:Q.tgt);
      W.crew.forEach((C,i)=>{C.vis=false;later(1.5 + i*1.05,()=>hop(C,d0,d1,Q=>{walk(Q,[at(o),Q.home],1.25,R=>{R.yaw=R.home[3]!=null?R.home[3]:yawTo(R.p,k.meet);R.look=at(k.meet,1.5);});Q.free=1;}));});
      later(3.2,()=>W.sq.forEach((Q,i)=>{if(i>1&&W.crew.length) Q.tgt=Q.face=W.crew[i % W.crew.length];}));
   }
    if(a==='walk'){// (고혁명이 특전사들한테 다가온다) — 로터가 잦아들고, 분대가 소총을 다시 확인한다
      const P=W.ko;S.fix=P;S.fixF=S.t + 3;S.rotT=.1;
      later(mx(0,S.lineEnd - S.t) + .6,()=>{S.beat==='approach'&&showDl(0);});// 지난 대사는 걷는 동안 치운다
      if(!P.wp&&!P.dp&&!S.arr) koWalk(P);
      const sq=W.sq;sq[3]&&later(1.8,()=>G.sfx.play('reload',{pos:PP.eye(sq[3]),gain:.8}));
      sq[2]&&later(4.4,()=>{G.sfx.play('click',{pos:PP.eye(sq[2]),gain:.9,rate:.5});later(.14,()=>G.sfx.play('click',{pos:PP.eye(sq[2]),gain:.8,rate:.7}));});
      sq[4]&&later(6.6,()=>G.sfx.play('reload',{pos:PP.eye(sq[4]),gain:.6,rate:.9}));
   }
    if(a==='aimko'){// (총을 겨누며) — 대령이 모래주머니 앞으로 반 걸음 나서며 고혁명을 겨눈다 (벽 너머로 밀려나지 않게 짧게)
      const C=W.col,f=fw(yawTo(C.p,W.ko.p));low(C);
      walk(C,[col([C.p[0] + f[0]*.35,0,C.p[2] + f[2]*.35],.3)],1,Q=>{aimAt(Q,W.ko);G.sfx.play('click',{gain:.5,rate:.55});});
      S.fix=W.ko;S.fixF=S.t + 3;
   }
    if(a==='calm'){const f=Q=>{S.tl.stop=S.tl.stop||S.t;Q.pose='stand';Q.yaw=yawTo(Q.p,k.start);Q.look=PP.eye(W.col);};W.ko.wp?W.ko.done=f:f(W.ko);}// 아직 걷는 중이면 멈춘 뒤에
    if(a==='call'){// 무전: 잡음과 함께 고혁명이 무전기를 귀에 댄다
      S.radio=1;G.sfx.play('click',{gain:.8,rate:1.4});radioFx(.5,.35);
      later(.7,()=>{const P=W.ko,f=fw(P.yaw);P.gun='radio';P.pose='stand';P.look=at([P.p[0] + f[0]*3 + f[2]*1.5,0,P.p[2] + f[2]*3 - f[0]*1.5],.4);});// 고개를 숙이고 듣는다
      S.fix=W.ko;S.fixF=S.t + 3;W.sq.forEach(P=>P.look=PP.eye(W.ko));
   }
    if(a==='throw'){// (리옥선이 무전기를 집어던진다) — 주석궁 집무실 짧은 컷 · 아니면 고혁명의 무전기에서 잡음 폭발
      if(!cut(1)){radioFx(.9,.5);later(.5,()=>{S.radio=0;});later(1,()=>{W.ko.gun=0;W.ko.look=PP.eye(W.col);});}
   }
    if(a==='quiet'){S.radio=0;W.ko.gun=0;W.ko.look=PP.eye(W.col);S.fix=W.ko;S.fixF=S.t + 3;}
    if(a==='end') end();
 }
  function radioFx(g,d){S.rb=S.t + d;S.rg=g;}// 무전 잡음 폭발 (세기, 길이)
  function cut(on){// 리옥선 컷 (G.palace 가 있을 때만)
    const pa=G.palace,o=pa&&pa.K&&pa.K.office,q=o&&o.ok;
    if(on){
      if(!q||!Array.isArray(q)) return false;
      S.cut={ru:G.ruins?G.ruins.on:false,t:S.t};G.ruins&&(G.ruins.on=false);pa.on=true;
      for(const P of PP.list){P.v4=P.vis;P.vis=false;}
      W.okc=add('nkf',{p:[q[0],q[1]||0,q[2]],yaw:q[3]||0,gun:'radio',seed:71});W.okc.look=null;
      S.cm='cut';S.ct=0;G.people.fp.on=0;S.bk=0;
      later(.35,()=>{W.okc&&(W.okc.pose='throw');});
      later(.9,()=>G.sfx.play('hit',{gain:.5,rate:.35}));
      later(1.9,()=>cut(0));
      return true;
   }
    if(!S.cut) return;
    const c=S.cut;S.cut=null;W.okc&&PP.remove(W.okc);W.okc=null;
    pa&&(pa.on=false);G.ruins&&(G.ruins.on=c.ru||true);
    for(const P of PP.list) if(P.v4!=null){P.vis=P.v4;P.v4=null;}
    S.cm='fp';G.people.fp.on=1;radioFx(.9,.45);later(.45,()=>S.radio=0);later(.9,()=>{W.ko.gun=0;});
 }
  function end(){
    S.beat='end';S.nx=1e9;showDl(0);S.radio=0;G.hazard&&G.hazard.clear();document.pointerLockElement&&document.exitPointerLock();
    if(G.story&&G.story.next&&G.story.next(4)) return;// 캠페인: 끝 카드 대신 장 넘김 카드 → 스토리 5 (mod_story)
    const e=ui.end;if(!e) return;
    e.innerHTML='<h2>스토리 4 — 끝</h2><p class=c>폐허가 된 서강 : 고혁명의 배신 · 대한민국편</p><div><button>처음 화면</button> <button>다시 하기</button></div>';
    const b=e.querySelectorAll('button');
    b[0].onclick=()=>{e.style.display='none';G.story&&G.story.title?G.story.title():(stop(),location.reload());};
    b[1].onclick=()=>{e.style.display='none';start();};
    e.style.display='grid';
 }
  function stageFp(){const k=K();me.p=me.o.slice();NG()&&netSpot();me.yaw=yawTo(k.start,k.lz) - .25;me.pit=-.02;S.fix=W.col;S.fixF=S.t + 1.6;}
  function netSpot(){const n=G.coop.pid|0;if(!(n>0)) return;const u=U(),a=((n - 1)%3 - 1)*.9,b=(1 + ((n - 1)/3|0))*.8;me.p=col([me.o[0] + u[2]*a - u[0]*b,me.p[1],me.o[2] - u[0]*a - u[2]*b],.3);}// 온라인 손님: 방장 옆 · 뒤 자기 자리 (엄폐 구역 4.5 m 안)

  /* ── 1인칭 보행 (엄폐물 뒤 몇 m) ── */
  function stepMe(dt){
    const k=G.keys;let f=(k.KeyW||k.ArrowUp?1:0) - (k.KeyS||k.ArrowDown?1:0),s=(k.KeyD||k.ArrowRight?1:0) - (k.KeyA||k.ArrowLeft?1:0);
    if(S.bot){const u=S.t % 12;f=u<1.2?.6:u>6&&u<7.2?-.6:0;}// 봇: 한 걸음 나갔다 돌아옴
    if(f||s) S.wk=1.5;
    const a=AR(),V=a&&a.bound?a.view:null,run=k.ShiftLeft&&!S.bot&&!(V&&(V.nosprint||a.inp.ads))&&f>0;// 총마다 속도 배율 (R10) · 조준 중 Shift 는 숨 참기
    const n=H(f,s)||1,sp=(run?5.6*(V?V.mv:1):1.5*(V?V.mv*(1 - .4*V.ads):1 - .4*me.aim))/n,vx=(sin(me.yaw)*f - cos(me.yaw)*s)*sp,vz=(cos(me.yaw)*f + sin(me.yaw)*s)*sp; // G3 달리기 = 1편 (mod_fps 5.6 m/s × 총 배율)
    const p0=me.p.slice(),m=Math.ceil(dt/.034),h=dt/m;
    for(let i=0;i<m;i++){
      let q=col([me.p[0] + vx*h,me.p[1],me.p[2] + vz*h],.3);const d=dxz(q,me.o);
      if(d>4.5) q=col([me.o[0] + (q[0] - me.o[0])*4.5/d,q[1],me.o[2] + (q[2] - me.o[2])*4.5/d],.3);// 엄폐 구역 밖으로는 나가지 않음
      me.p=q;
   }
    const v=dt>0?dxz(me.p,p0)/dt:0,b0=Math.floor(me.bob/PI);S.v=v;S.run=run?1:0;
    me.bob+=v*dt*4.2;me.bA+=((v>.3?1:0) - me.bA)*mn(1,dt*7);
    if(Math.floor(me.bob/PI)!==b0&&me.bA>.3&&!(me.j.y>0)) G.sfx.play('click',{gain:.5,rate:.16 + R()*.05});// 발소리 (자갈 · 점프 중에는 없음)
 }
  const E=[0,0,0],T=[0,0,0],yp=(e,q)=>{const d=[q[0] - e[0],q[1] - e[1],q[2] - e[2]];return[Math.atan2(d[0],d[2]),Math.atan2(d[1],H(d[0],d[2]))];};
  function camera(dt){
    const c=G.cam,t=G.time,k=K();S.ct+=dt;
    if(S.cm==='est'){// 시작: 폐허 너머로 다가오는 헬기 (분대 뒤에서 망원으로)
      const u=U(),sd=[u[2],0,-u[0]],e=ss(0,18,S.ct),s=k.start,h=hp();
      let p=[s[0] - u[0]*(9 - 3*e) + sd[0]*(4.5 - 1.5*e),0,s[2] - u[2]*(9 - 3*e) + sd[2]*(4.5 - 1.5*e)];p=col(p,.4);p[1]+=2.4 - .6*e + .03*sin(t*.7);
      const d=V3.dist(p,h),tg=mix(h,at(k.lz,5),.05);
      c.pos=p;c.target=tg;c.up=[0,1,0];c.near=.2;c.fov=cl(2*Math.atan(26/d),.17,.95);return;
   }
    if(S.cm==='cut'&&W.okc){// 집무실: 리옥선이 무전기를 내던진다
      const P=W.okc,f=fw(P.yaw),sd=[f[2],0,-f[0]],e=PP.eye(P),w=ss(0,1.9,S.ct);
      c.pos=[P.p[0] + f[0]*2.9 + sd[0]*(.8 - .3*w),P.p[1] + 1.4,P.p[2] + f[2]*2.9 + sd[2]*(.8 - .3*w)];
      c.target=[e[0],e[1] - .25,e[2]];c.up=[0,1,0];c.near=.08;c.fov=.85;return;
   }
    // 1인칭
    let tg=S.mode?null:S.fix==='heli'?hp():S.fix&&(S.fix.p?S.fix.vis!==false&&PP.eye(S.fix):S.fix);// 착륙장: 자동 구도 없음
    if(!tg&&S.spk&&W[S.spk]&&W[S.spk].vis!==false) tg=PP.eye(W[S.spk]);
    if(!tg&&S.beat==='land') tg=W.ko&&W.ko.vis?PP.eye(W.ko):hp();
    if(!tg&&S.beat==='approach'&&W.ko) tg=PP.eye(W.ko);
    const ey=[me.p[0] - cos(me.yaw)*sin(me.bob)*.022*me.bA,me.p[1] + (S.mode?EH():1.6) + me.jo + (ab(cos(me.bob)) - .7)*.04*me.bA,me.p[2] + sin(me.yaw)*sin(me.bob)*.022*me.bA];
    if(tg&&(S.bot||S.mv<0&&S.wk<0||S.t<S.fixF&&S.mv<0)){// 자동 구도: 대상(헬기·고혁명)은 너머에, 대령과 분대는 앞쪽에 — 말하는 분대원 쪽으로 살짝
      let[ty,tp]=yp(ey,tg),r=S.t<S.fixF?1.6:1.1;
      const sp=S.t<S.lineEnd&&W[S.spk],fo=S.fix&&S.fix.p?S.fix:null,C=W.col;
      const A=sp&&sp!==fo&&sp.vis!==false&&W.sq.includes(sp)?sp:C&&C!==fo&&C.vis!==false?C:null;
      if(A){const[ay,ap]=yp(ey,chest(A)),w=A===sp?.5:.32;ty+=cl(wrap(ay - ty)*w,-.5,.5);tp=mn(tp - .04,ap + .26);if(A===sp) r=mn(r,1.2);}
      me.yaw+=wrap(ty - me.yaw)*mn(1,dt*r);me.pit+=(cl(tp,-1,1) - me.pit)*mn(1,dt*r);
   }
    const a=AR(),V=a&&a.bound?a.view:null;// 조준 · 시야 · 반동은 G.arms (R10) — 오른쪽 버튼은 mod_arms 가 읽는다
    S.mv-=dt;S.wk-=dt;if(V) me.aim=V.ads;else me.aim+=(me.aimT - me.aim)*mn(1,dt*5);
    const hv=RS().heli>.5&&RS().heli<1?(1 - ab(RS().heli - .9)*4)*.004:0,sh=mx(0,hv)*sin(t*37);// 하강풍 진동
    const yw=me.yaw + sh*.5,pt=me.pit + sh + (V?V.kick:0);
    T[0]=ey[0] + sin(yw)*cos(pt);T[1]=ey[1] + sin(pt);T[2]=ey[2] + cos(yw)*cos(pt);
    c.pos=ey;c.target=T.slice();c.up=slUp(dt,yw)||[0,1,0];c.near=.08;c.fov=V?1.08*V.fovK:1.08 - .3*me.aim;// G2: 슬라이딩 중 카메라 롤
    const F=G.people.fp;F.kind='rok';F.bob=me.bob;if(!V){F.gun='rifle';F.aim=me.aim;F.kick=0;F.reload=0;}
    me.sw[0]*=.9;me.sw[1]*=.9;F.sway=me.sw;
 }
  function npc(dt){// 인물 이동 · 조준 · 말하기 · 시선
    const h=hp();
    for(const P of PP.list){
      if(P.tgt){const q=P.tgt==='heli'?h:P.tgt.p?chest(P.tgt):P.tgt;P.aim=q;P.face=q;}
      if(P.dp){const D=P.dp,k=cl((S.t - D.t)/D.d,0,1),a=D.a,b=D.b;// 문간에서 땅으로: 짧은 낙하 (살짝 앞으로 뜀)
        P.p=[a[0] + (b[0] - a[0])*k,a[1] + (b[1] - a[1])*k*k + .12*sin(PI*k),a[2] + (b[2] - a[2])*k];if(k>=1) P.dp=null;continue;}
      if(P.face&&!P.wp){const y=yawTo(P.p,P.face);P.yaw+=wrap(y - P.yaw)*mn(1,dt*2.5);}// 몸을 겨눈 쪽으로 천천히
      if(!P.wp) continue;
      if(P===W.ko&&(P.fs=(P.fs||0) + mn(P.sp*dt,.5))>.72){P.fs=0;G.sfx.play('click',{pos:P.p,gain:.45,rate:.15 + R()*.05});}// 자갈 위 발소리
      const w=P.wp[0],dx=w[0] - P.p[0],dz=w[2] - P.p[2],d=H(dx,dz);
      if(d<.08||P.stk>3){if(d>=.08) P.p=at(w);P.wp.shift();P.stk=0;if(!P.wp.length){P.wp=null;P.free=0;P.pose='stand';P.done&&P.done(P);}continue;}// 3 s 막히면 경유점으로
      const s=mn(d,P.sp*dt),q=P.free?at([P.p[0] + dx/d*s,0,P.p[2] + dz/d*s]):col([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.25);
      P.stk=dxz(q,P.p)<s*.3?P.stk + dt:0;P.p=q;
      P.yaw+=wrap(Math.atan2(dx,dz) - P.yaw)*mn(1,dt*5);
   }
    const talking=S.t<S.lineEnd;
    for(const k of ['col','park','ko']) if(W[k]) W[k].talk=talking&&S.spk===k&&S.line!=='리옥선'?1:0;
 }

  /* ── 환경 · 소리 ── */
  function dress(dt){
    const t=G.time,rs=RS(),k=K();
    // 헬기: 진행 · 로터 · 문
    if(S.hR>0&&rs.heli<S.hT) rs.heli=mn(S.hT,rs.heli + dt*S.hR*(1 - .65*ss(.8,1,rs.heli)));
    rs.rotor=(rs.rotor==null?1:rs.rotor) + cl(S.rotT - rs.rotor,-dt*.12,dt*.12);
    rs.door=(rs.door||0) + cl(S.doorT - (rs.door||0),-dt/1.3,dt/1.3);
    if(S.cut) G.setEnv({indoor:.85});// 진행의 새벽이 이긴다: 폐허 모듈이 켜지는 프레임에 자기 환경을 적용하므로 그다음 프레임에 다시 적용
    else if(S.env){const e=G.env,f=S.env;if(e.exposure!==f.exposure||e.sunAz!==f.sunAz||e.sunEl!==f.sunEl||e.cloud!==f.cloud||e.indoor!==0) G.setEnv(f);}
    G.shadowFocus=S.cut&&W.okc?W.okc.p:mix(at(k.start),at(k.lz),.35);G.shadowRange=S.cut?12:30;
    // 먼 연기 기둥
    if(!G.ruins&&G.fx&&G.fx.burst&&!S.cut&&(S.smT-=dt)<0){
      S.smT=.22;const u=U(),l=k.lz;
      for(const [a,b] of [[90,-55],[150,35],[120,95]]) G.fx.burst('smoke',[l[0] + u[0]*a + u[2]*b,gnd(l[0],l[2]) + 2,l[2] + u[2]*a - u[0]*b],{vel:[.9,4,.4],size:1.1});
   }
    // 소리
    if(G.frame % 2===0){
      const h=hp(),d=V3.dist(h,G.cam.pos),near=1/(1 + d/45),r=rs.rotor||0,f=3.6*r*2*PI,on=rs.heli<1||r>.05;
      const chop=.55 + .45*mx(0,sin(t*f))**2;
      G.sfx.loop('engine',on?1:0,{gain:mn(1,(.25 + 1.6*near)*r*chop*(S.cut?.25:1)),rate:.9 + .9*r});
      G.sfx.loop('sea',on?1:0,{gain:mn(.8,2.2*near*near*r*(rs.heli>.8?1:.3)*(S.cut?.2:1)),rate:1.5});// 하강풍
      const rb=S.rb>S.t,rg=rb?S.rg:S.radio&&S.spk==='ko'&&S.line==='리옥선'&&S.t<S.lineEnd?.07:S.radio?.022:0;
      G.sfx.loop('missile',rg>0?1:0,{gain:rg,rate:rb?7:5});// 무전 잡음
   }
    if(!S.cut&&(S.gunT-=dt)<0){// 먼 총성
      S.gunT=3 + R()*7;const a=R()*2*PI,r=260 + R()*400,p=[me.o[0] + sin(a)*r,8,me.o[2] + cos(a)*r],n=1 + (R()*4|0);
      for(let i=0;i<n;i++) later(i*(.09 + R()*.05),()=>G.sfx.play('rifle',{pos:p,gain:.5}));
   }
    const bk=ui.bk;if(bk){S.bk+=cl(S.bkT - S.bk,-dt*S.bkR,dt*S.bkR);bk.style.opacity=S.bk;}
    if(G.frame % 6===0&&G.cam.target) G.sfx.listener(G.cam.pos,V3.norm(V3.sub(G.cam.target,G.cam.pos)));
 }

  /* ══ 1.06 확장 (CONTRACT v9 · WP-E): 착륙장 방어 'lz' ══
     대치의 마지막 '!quiet'(3.4초) 뒤 · '@end' 앞(S.i===XI)에서 대본을 붙잡고 걸어서 싸운다 → 다 이기면 놓아 줌 → '@end' → '!end' → 장 넘김 카드.
     S.i 는 XI 그대로 (목소리 열쇠 's4:'+(S.i−1) 안 움직임) · 새 대사 없음 (목표 줄 · 수 · 표지 · 전사 카드 글자만, 영어는 mod_en4).
     ?ext=0 → 붙잡지 않음 = 1.05 흐름. 대치 장면(안전 어댑터 · 4.5 m · 빨리 감기)은 그대로 — 새 코드는 모두 S.mode / S.xs 뒤에서만 돎.
     조절값은 아래 X4 한 곳. 체크포인트 = 공격 사이마다 G.story.cp(4,'lz',{w,kit,dr}) · 이어하기 = start({beat:'lz',d}) · 다시 하기 = 마지막 체크포인트 */
  const EXT=()=>G.params.get('ext')!=='0';
  const RESUME=['lz'];
  const XI=SC.findIndex(l=>l[0]==='@'&&l[1]==='end');// 34 — 붙잡는 자리 ('!quiet' 다음 줄)
  const dif=(k,d=1)=>G.diff&&G.diff[k]!=null?G.diff[k]:d;
  const lv=()=>G.Q?G.Q.level|0:1;
  const X4={// ── 조절 표 (착륙장 방어 · 한 곳) ──
    waves:[{n:10,r:0},{n:12,r:1}],// 1.06 수정판 (주인: '겁나 어려움' · '2단계까지만 하자'): 공격 5번 → 2번 (저격수 · 박격포 없음) · 14/14/14/17/17 · RPG 0/2/2/3/3 에서 줄임 — 옛 체크포인트의 공격 번호는 2 안으로 (cl)
    // 소총수 n · RPG r (× 난이도 rpg, 쉬움 .5) · 고가도로 저격수 sn · 박격포 mo — 계획 12/12+2/12+2/14+3 × 1.2 + 고가도로 대신 5번째
    cap:[4,5,6],corp:[5,9,12],// 화질 단계(G.Q.level)마다 동시에 살아 있는 적 (+ 난이도 press, 단계 1 이상) · 남길 시신
    lull:12,lull0:5,lullR:4,// 공격 사이 쉼 · 처음 · 다시 하기 / 이어하기 뒤
    spawn:[1.2,1.2],hp:100,sp:3,// 나오는 간격 (1.2 + 1.2R) × (1 − .15 press) · 적 체력 (× 난이도 hp) · 달리기 m/s
    burst:[3,5],gap:[1.4,2],dmg:[5,4],// 연사 발 수 · 연사 사이 (× rof) · 한 발 피해 6 + 5R (× dmg)
    rpg:{tel:3,speed:55,heli:.5,hit:13,cd:[9,13],box:.8,first:[2,4],dev:2.2},// RPG: 무릎 겨눔 (× re) · 로켓 속도 · 헬기를 노릴 확률 · 헬기 피해 (× dmg · 봇 ×.3) · 다시 쏘기까지 · 헬기 상자 여유 · 자리에 서서 첫 겨눔까지 · 헬기를 노린 로켓의 조준 흔들림 (m)
    sn:{p:[6,8.2,76.6],glint:3.2,dmg:30,cd:9},// 고가도로 위 저격수: 반짝 (× re) · 방탄판 피해 (× dmg) · 쉬는 시간 — 1.06 수정판: 서서 쏨 (난간 위로 몸이 드러나 맞힐 수 있음 · 웅크리면 머리 10 cm 만 보여 총알이 난간에 막혔음)
    mo:{p:[-3,0,97],every:18,jit:3,off:[4,9],warn:2.6,R:6,near:1.2,P:25,first:[8,11]},// 박격포 진지 (고가도로 너머): 간격 ± · 떨어지는 곳 (플레이어에서 m, ÷ aim) · 경고 · 반경 · 즉사권 · 방탄판 피해
    nade:{min:6,max:22,camp:5,lost:2,seen:8,wind:.6},// 수류탄 (난이도 nade > 0): 거리 · 한 자리 머문 초 · 안 보인 지 · 마지막 본 지 · 던지는 동작 (× re)
    ally:{share:.15,p:.12,range:45},// 아군 처치 상한 (공격마다 몫) · 세 번째 점사마다 처치 확률 · 사거리
    seek:9,stall:18,lzR:7,clamp:{x:19.5,z0:-6,z1:44},sun:[9,12,13],regroup:3.2,botRetry:1.6,hint:8,bnT:3,
    ko:[7.4,0,2.2],// 고혁명 (권총): 모래주머니 동쪽 끝 너머
    spawn0:{n:[[-4,66],[4,67],[11,63],[-12.5,63],[0,70]],e:[[24.5,35.5],[24.5,38.5]],w:[[-24.5,31.5],[-24.5,34.5]],f:[[-24.5,9],[-24.5,11.5]]},
    posts:{n:[[-6.5,49.5],[-4,48.5],[-12,54],[-7.3,53],[3,52],[11,43.5],[13.5,41.5],[8,42.5],[-1,56],[6,58],[15.5,47],[-15,44]],
      e:[[16.5,37],[16,33.5],[15.5,30],[15.5,23.5]],w:[[-16.5,33],[-15,30.5],[-15.5,38],[-15,26.5]],f:[[-16,11],[-14,7.5],[-12.5,13.5],[-17,9.5]]},
    grp:{n:.55,e:.2,w:.25},// 나오는 쪽 가중치 (측면 f 는 난이도 flank)
    // 1.06 수정판 (주인: '2단계까지만 하자 · 대신 다른 부분 약간 늘리기'): 2번째 공격을 막은 뒤 폐허 수색 — 거의 싸우지 않음 · 새 대사 없음
    //   [E] 를 누르면 hold 초 (keep m 안에 있어야 · 터치 · 봇은 near 안에 들어가면 저절로) · 착륙장에서 가장 먼 sgN 곳은 처음 straggle m 안에 들어올 때 소총수 낙오병 1 (플레이어에서 sd m)
    //   자리 = 적이 이미 서거나 걷는 곳 (posts · spawn0) 또는 그 1~2 m 옆: 북쪽 큰길 (posts.n −1,56 · 15.5,47) · 동쪽 골목 (spawn0.e 사이 1.5 m 길 쪽) · 서쪽 골목 (spawn0.w 사이)
    //   · 아이스크림 가게 앞 (BLD[7] 칸 2 정면 x −20, z 19.8~23.2 — 무너진 칸마다 문 앞에 잔해 더미 (반경 2, 중심 x −18.5~−17.5) 가 있어 정면 1.5 m 는 못 감 → 더미의 길 쪽 x −15.3) · 서쪽 측면 (posts.f −16,11)
    //   clamp = 수색 중 플레이어 범위 (착륙장 clamp 대신 · 충돌은 그대로) · nav = 봇 길 거점 (무릎 높이 광선으로 서로 보이는 것만 이음)
    srch:{hold:3,near:2,keep:2.8,straggle:10,sd:[12,20],sgN:4,toast:2,doneT:2.4,clr:6,clamp:{x:25,z0:-8,z1:60},
      spots:[{p:[-1,56],r:'doc',t:'북한군 문서를 찾았다'},{p:[15.5,47],r:'ammo',t:'탄약 상자를 찾았다'},{p:[23,37],r:'plate',t:'방탄판을 찾았다'},
        {p:[-23,33],r:'radio',t:'무전기를 찾았다'},{p:[-15.3,21.5],r:'med',t:'구급상자를 찾았다'},{p:[-16,11],r:'map',t:'지도를 찾았다'}],// r: ammo G.arms.topUp(4) · plate 예비 방탄판 +1 (3 까지) · med 방탄판 100 · 나머지는 찾기만
      nav:[[6.6,-1.5],[6.6,10],[11.5,21],[11.5,31],[15,37],[2,33],[-9,32],[-14,33],[-11,22],[-12,14],[-14.5,6],[-14.5,-3]]},
  };
  const ON={free:1,fire:1,ads:1,sw:1,use:1,rl:1,util:1},OFF={free:0,fire:0,ads:0,sw:0,use:0,rl:0,util:0},RPA={free:1,fire:0,ads:0,sw:0,use:1,rl:0,util:0};// 방탄판 교체 중: 줍기만 · util (1.12) 4번 칸
  let nid4=0;
  const E4=[],AL4=[],D={lines:0,kills:0,mine:0,ally:0,forced:0,deaths:0,dheli:0,heli:0,rpg:0,rpgTel:0,sn:0,mo:0,nade:0,waves:0,cp:0,maxP:0,dmg:0,win:0,srch:0,found:0,sgs:0,src:{}};// src: 플레이어가 맞은 횟수 (rifle · sn · rocket · shell · nade) · srch 수색 시작 · found 찾은 자리 · sgs 낙오병
  const sub=(a,b)=>[a[0] - b[0],a[1] - b[1],a[2] - b[2]],nrm=a=>{const l=H(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];};
  const rray=(o,d,m)=>{const t=rc('ray',o,d,m);return Number.isFinite(t)?t:m;};
  const los=(a,b)=>{const d=sub(b,a),l=H(d[0],d[1],d[2])||1;return rray(a,[d[0]/l,d[1]/l,d[2]/l],l)>=l - .3;};
  const eyeP=P=>{try {return PP.eye(P);} catch (e){return[P.p[0],P.p[1] + 1.6,P.p[2]];}};
  const chestP=P=>{const e=eyeP(P);return[e[0],e[1] - .3,e[2]];};
  const muz=P=>{try {const m=PP.muzzle(P);return[[m[0],m[1],m[2]],[m[3],m[4],m[5]]];} catch (e){return[eyeP(P),[0,0,1]];}};
  const sfx=(n,o)=>{try {return G.sfx.play(n,o||{});} catch (e){return null;}};
  const fx=(k,p,o)=>{try {G.fx.burst(k,p,o);} catch (e){}};
  const tracer=(o,d,sp)=>{try {G.fx.tracer(o,d,sp,0);} catch (e){}};
  const strip=f=>{const n0=G.lights.length;try {f();} catch (e){}G.lights.length=n0;};// fx 의 넓은 점광은 빼고
  const EH=()=>1.6 - .55*(me.cr||0);
  const eyeMe=()=>[me.p[0],me.p[1] + EH() + (me.j.y||0),me.p[2]];
  const footFree=()=>!!(S.on&&S.mode==='foot'&&!S.dead&&S.bk<.5&&S.cm==='fp'&&!S.cut&&S.beat==='lz');
  const live4=()=>!!(S.on&&S.mode==='foot'&&!S.dead&&S.beat==='lz');
  const capN=()=>(X4.cap[lv()]||6) + (lv()>=1?dif('press',0):0) + (NGH()?G.coop.capAdd(X4.cap[lv()]||6):0);// 온라인: 사람 수만큼 더
  const clampT=()=>S.sr?X4.srch.clamp:X4.clamp;// 수색 중 (끝난 뒤 모으기까지) 은 넓은 범위 — 좁히면 먼 곳에 선 플레이어가 순간 이동함
  const tch=()=>!!(G.touch&&G.touch.on);// 터치: 's5' 줍기 버튼은 바닥 총 안내가 있을 때만 보임 → 수색은 가까이 가면 저절로
  function heliBox(){// 착륙한 헬기 동체 상자 (mod_ruins 와 같음: 기수 쪽 1.7 m 앞 · 길이 ±7 · 너비 ±2.1 · 높이 .3~3.1)
    const k=K(),l=k.lz,M=rc('heliM');let y=PI/2,x=l[0],z=l[2];
    if(M&&M.length===16&&Number.isFinite(M[12])){x=M[12];z=M[14];if(H(M[8],M[10])>.1) y=Math.atan2(M[8],M[10]);}
    return{x:x + sin(y)*1.7,z:z + cos(y)*1.7,y,g:gnd(x,z)};
 }
  function inHeli(p,m=0){const b=heliBox(),c=cos(b.y),s=sin(b.y),dx=p[0] - b.x,dz=p[2] - b.z,u=dx*c - dz*s,v=dx*s + dz*c,h=p[1] - b.g;return ab(u)<=2.1 + m&&ab(v)<=7 + m&&h>=.3 - m&&h<=3.1 + m;}
  const heliC=()=>{const b=heliBox();return[b.x,b.g + 1.8,b.z];};
  const env4={ray:(o,d,m)=>rray(o,d,m),ground:(x,z)=>gnd(x,z),chest:()=>{const e=eyeMe();return[e[0],e[1] - .3,e[2]];},
    hit:b=>{if(!live4()) return;D.src[b.k]=(D.src[b.k]||0) + 1;hurt(b.plate);},live:()=>live4()};// 적 폭발물 (G.hazard): 방탄판 피해 (즉사권은 Infinity = 방탄판을 다 깸 · 방탄판이 없으면 몸 1발) · × dmg 는 hurt 에서

  /* ── 무기 어댑터 (걸어서 전투) · 바닥 총 옮기기 ── */
  function friends(){return[...W.sq,W.ko,...W.crew].filter(Boolean);}
  function rayE(o,d,t){const F=friends(),v=F.map(P=>P.vis);for(const P of F) P.vis=false;let h=null;try {h=PP.ray(o,d,t);} finally {F.forEach((P,i)=>P.vis=v[i]);}return h;}// 아군은 맞지 않음
  function adFoot4(){
    const PS={};// 1.12 갈고리 상태
    return Object.assign(adapter(),{hits:'enemy',eye:eyeMe,
      me:()=>({p:me.p,yaw:me.yaw,pit:me.pit,mv:S.v||0,cr:me.cr||0,run:S.run||0,air:me.j.y>0?1:0}),
      ray:(o,d,t)=>rayE(o,d,t),
      onHit:(P,part,dmg)=>{const e=E4.find(x=>x.P===P);if(!e||P.dead) return 0;S.hm=1;if(e.px) return G.coop.h4(e.nid,dmg,part);if(dmgE(e,dmgP(part,dmg),1)) return 2;P.pose='hit';return 1;},// 온라인 손님: 방장 적의 모습 → 방장에게 '맞혔다'
      onBlast:(p,r,f)=>{if(NGG()){G.coop.b4(p,r,f);return 0;}const k=blastE(p,r,f);if(k) S.hm=1;return k;},
      hurtSelf:(d,b)=>hurt(d,b,1),allow:()=>footFree()?S.pw>0?RPA:ON:OFF,busyE:()=>srNear()>=0||!!(S.sr&&S.sr.a>=0),// 수색 자리에서는 E = 수색 (바닥 총 줍기 · 안내 없음)
      onCuff:P=>{const e=E4.find(x=>x.P===P);if(!e||P.dead||!footFree()) return 0;// 1.12 수갑: 처치로 셈 (공격 처치 수 · 웨이브) · 온라인 손님 = 방장에게 'cf'
        if(e.px){if(!G.coop.cuf||!G.coop.cuf(e.nid)) return 0;S.hm=1;return 1;}
        if(!cuff4(e)) return 0;S.hm=1;return 1;},
      pull:(q,dt)=>{if(!footFree()||!G.cuff) return -1;me.j&&(me.j.v=0);const C=clampT();// 1.12 갈고리: 착륙장 길 범위 · 충돌 그대로
        return G.cuff.pull(PS,q,dt,()=>me.p,(dx,dz)=>{me.p=col([cl(me.p[0] + dx,-C.x,C.x),me.p[1],cl(me.p[2] + dz,C.z0,C.z1)],.3);});}});
 }
  function cuff4(e){if(!e||e.P.dead||e.px) return 0;const P=e.P;P.cuf=1;if(!dmgE(e,1e9,1)){P.cuf=0;return 0;}G.cuff&&G.cuff.on(P);return 1;}// 1.12 수갑 = 처치 (dmgE) + 무릎 꿇린 모습
  const dmgP=(part,dmg)=>part==='head'?999:part==='limb'?dmg*.6:dmg;// 맞은 곳 → 피해 (머리 즉사 · 팔다리 ×.6)
  function blastE(p,r,f){let k=0;for(const e of E4.slice()){if(e.P.dead) continue;const c=chestP(e.P),d=V3.dist(c,p);if(d<r&&los([p[0],p[1] + .3,p[2]],c)&&dmgE(e,f(d),1)) k++;}return k;}// 내 로켓 폭발 (온라인 방장: 손님 로켓도)
  const isUd=id=>{const a=AR();return!!a&&Array.isArray(a.UT)&&a.UT.includes(id);};// 1.12 바닥 유틸리티 (수류탄 · 화염병 · 수갑 — drops.ut, [3] = 개수)
  function keepDrops(){const a=AR();return a&&a.drops?[...a.drops.list,...(a.drops.ut||[])].map(it=>[it.id,it.p.slice(),it.yaw,it.loaded|0,it.res|0]):[];}// 총 다음 유틸리티
  function putDrops(L){// 묶기(bind)는 바닥 총 · 유틸리티를 지우므로 옮겨 다시 놓음 · 체크포인트 사본도 검사 뒤 놓음 (총 12 · 유틸리티 8 까지)
    const a=AR();if(!a||!a.drops||!Array.isArray(L)) return 0;let n=0,ng=0,nu=0;
    for(const q of L.slice(0,40)){if(!Array.isArray(q)||!a.W[q[0]]||!Array.isArray(q[1])||!q[1].slice(0,3).every(Number.isFinite)) continue;
      const u=isUd(q[0]);if(u?nu>=8:ng>=12) continue;
      try {if(a.drops.add(q[0],[q[1][0],q[1][1],q[1][2]],+q[2]||0,u?cl(q[3]|0,1,a.UMAX&&a.UMAX[q[0]]||1):cl(q[3]|0,0,999),u?0:cl(q[4]|0,0,999))){n++;u?nu++:ng++;}} catch (e){}}
    return n;
 }
  const nearDrops=()=>{const L=keepDrops().filter(q=>q[1][2]>-8&&q[1][2]<46&&ab(q[1][0])<22);return[...L.filter(q=>!isUd(q[0])).slice(0,10),...L.filter(q=>isUd(q[0])).slice(0,6)];};// 체크포인트: 총 10 · 유틸리티 6

  /* ── 방탄판 (스토리 5 와 같은 규칙): 재생 없음 · 0 이면 무방비 몸 2발 = 전사 (머리 15% · 앉으면 7%) ── */
  function fresh(){S.plate=100;S.spare=dif('spare',3);S.body=0;S.pw=0;S.dead=0;}
  function hurt(d,body,self){
    if(G.params.has('god')||!live4()||S.sr&&S.sr.done||S.iv>S.t) return;// S.iv: 온라인 손님 집결지 부활 뒤 3초 무적 · 수색을 마친 뒤 (모으기 전 doneT 초) 에는 다치지 않음
    d*=(S.bot?.3:1)*(self?1:dif('dmg'));D.dmg=+(D.dmg + mn(d,100)).toFixed(1);
    S.red=mx(S.red||0,.55);sfx('hit',{gain:.6});
    if(body){S.plate=0;bodyHit(0);} else if(S.plate>0) S.plate=mx(0,S.plate - d);else bodyHit(R()<(me.cr>.5?.07:.15));
 }
  function bodyHit(head){S.body++;S.red=mx(S.red||0,.95);if(head||S.body>=2) die(0);}
  let kF=0;
  function plates(dt){// F (터치 '방탄') · 봇은 10 이하에서 — 2초 동안 사격 · 조준 · 재장전 잠김 → 100 · 예비 −1
    const k=!!G.keys.KeyF,tF=k&&!kF;kF=k;
    if(!footFree()){S.pw=0;return;}
    if((S.bot?S.plate<=10:tF)&&S.pw<=0&&S.spare>0&&S.plate<100){S.pw=2;const a=AR();a&&a.cancel&&a.cancel();sfx('splash',{gain:.4,rate:2});}
    if(S.pw>0&&(S.pw-=dt)<=0){S.pw=0;S.plate=100;S.spare--;S.body=0;sfx('click',{gain:1.4});}
 }
  function die(heli){
    if(S.dead) return;
    S.dead=heli?2:1;NGH()&&G.coop.f4(heli?1:0);S.pw=0;if(!heli) S.plate=0;D.deaths++;heli&&D.dheli++;
    if(NGG()&&!S.hf){down4();return;}// 온라인 손님이 쓰러짐: 실패 아님 → 10초 뒤 집결지 (방장이 쓰러지면 모두 실패 — 그대로)
    G.hazard&&G.hazard.clear();G.sfx.music('off');// 온라인 방장 (f4): 손님도 같은 실패 카드
    document.pointerLockElement&&document.exitPointerLock();// 전사 카드만 (구간이 바뀔 때는 잠금을 풀지 않음)
    const d=ui.d;if(d){d.querySelector('b').textContent=heli?'작전 실패':'전사';d.querySelector('small').textContent=heli?'헬기가 파괴되었다':'김민철 하사가 쓰러졌다';NG()&&cardBack();}
    later(1,()=>{if(!S.dead||!ui.d) return;ui.d.style.display='grid';G.story&&G.story.dhelp&&G.story.dhelp('4:lz:' + S.w,ui.d,retry);});
    if(S.bot) later(X4.botRetry,retry);
 }
  function retry(){if(!S.dead||!S.on||NGG()) return;ui.d&&(ui.d.style.display='none');NGH()&&G.coop.jump4('lz',{cp:S.cpd});go('lz',{cp:S.cpd});}// 온라인: 방장의 실패 = 방장만 다시 하기 → 모두 같은 체크포인트

  /* ── 착륙장: 들어가기 · 공격 · 쉼 · 체크포인트 · 끝 ── */
  function xReset(){// go · stop: 확장 상태 지움 (인물은 stage 의 PP.clear)
    E4.length=0;AL4.length=0;S.mode='';S.xs=0;S.dead=0;S.pw=0;S.w=0;S.wv=null;S.q=[];S.lull=0;S.sg={};S.hh=100;S.hm=0;S.red=0;S.ex=0;S.hintT=0;S.bnT=0;S.moT=0;S.smk=0;S.camp=0;S.cr=0;S.bnv=0;S.sr=null;S.tsT=0;me.cr=0;S.dn=0;S.hx=null;S.iv=0;NG()&&cardBack();
    G.hazard&&G.hazard.clear();
    for(const k of ['g','d','e']) ui[k]&&(ui[k].style.display='none');
    for(const k of ['k','v','bn','f']) ui[k]&&(ui[k].style.opacity=0);
    ui.g&&(ui.g._s=false);ui.v&&(ui.v._o='0');ui.e&&(ui.e._t='');
    for(const m of ui.mk||[]){m.style.display='none';m._t='';m.textContent='';}// 표지 (◆ ✦ ◇) 는 #s4g 밖 (G.ui) — 수색 중 처음 화면으로 나가도 남지 않게
 }
  function allies(){// 분대: LAY 자리 (둘은 무릎쏴) · 고혁명: 권총 · 승무원 4: 헬기 옆 — 모두 죽지 않음
    const k=K(),u=U();AL4.length=0;
    W.sq.forEach((P,i)=>{if(P.home&&!P.wp) P.p=P.home.slice(0,3);P.tgt=null;P.face=null;P.look=null;P.yaw=Math.atan2(u[0],u[2]);AL4.push({P,cr:i===1||i===2,cd:.5 + R(),bn:0,tg:null,scan:R()*.5});});
    const ko=W.ko;if(ko){const q=col(X4.ko,.3);ko.vis=true;ko.gun='pistol';ko.tgt=null;ko.face=null;ko.look=null;ko.talk=0;
      if(dxz(ko.p,q)>.5&&S.xs===1&&!S.jump){walk(ko,[q],2.6,Q=>{Q.pose='aim';},'run');ko.free=0;} else{ko.wp=null;ko.p=q;}AL4.push({P:ko,cr:false,cd:1 + R(),bn:0,tg:null,scan:R()*.5});}
    W.crew.forEach((P,i)=>{P.vis=true;P.gun='ak';P.tgt=null;P.face=null;P.look=null;if(!P.wp&&P.home) P.p=at(P.home);AL4.push({P,cr:i % 2===0,cd:.8 + R(),bn:0,tg:null,scan:R()*.5});});
 }
  function lzEnter(c,jump){// c = 체크포인트 {w,kit,dr[,s]} (다시 하기 · 이어하기 — s:1 = 수색부터) · jump = go 로 들어옴 (붙잡은 대본에서가 아님)
    const a=AR();
    S.beat='lz';S.mode='foot';S.xs=1;S.i=XI;S.nx=0;S.fix=null;S.fixF=0;S.spk=null;S.lineEnd=0;S.cm='fp';S.jump=jump?1:0;showDl(0);G.people.fp.on=1;
    S.radio=0;S.rotT=.1;S.dead=0;S.wv=null;S.q=[];S.sg={};S.hh=100;S.sr=null;// 수색은 아래 srchOn 에서만 (들어올 때 체크포인트에 s 가 묻지 않게)
    G.hazard&&(G.hazard.clear(),G.hazard.owner('s4'));
    if(a) try {
      const keep=jump?null:keepDrops();
      a.bind(adFoot4());
      if(c&&c.kit){a.kit(4);a.restore(c.kit,{floor:true});putDrops(c.dr)||drops4();}
      else if(jump){a.kit(4);drops4();}
      else putDrops(keep);// 대치에서 주운 총 · 바닥 총 그대로
      G.params.get('drops')==='all'&&a.drops.all&&a.drops.all();
   } catch (e){G.err('[story4] lz arms ' + (e.stack||e));}
    fresh();posts();allies();
    const nw=X4.waves.length,sr=!!(c&&c.s===1);// s:1 = 수색 체크포인트 → 공격 · 쉼 없이 곧장 수색 (cl 보다 먼저 — 옛 {w:0..4} 는 그대로 0..nw−1 로)
    S.w=sr?nw:c&&Number.isInteger(c.w)?cl(c.w,0,nw - 1):0;S.lull=c?X4.lullR:X4.lull0;
    S.obj='▸ 고혁명의 헬기를 지켜라';ui.h&&(ui.h.style.opacity=0);
    if(ui.k){ui.k.textContent='WASD 이동 · Shift 달리기 · Space 점프 · C 앉기 · 달리면서 C 슬라이딩 · 왼쪽 클릭 사격 · 오른쪽 클릭 조준 · R 재장전 · E 줍기 · F 방탄판 교체 · 1–4 무기 · T 스코프 · B 사격 모드';ui.k.style.opacity=1;S.hintT=S.t + X4.hint;}
    S.env&&(S.env.sunEl=X4.sun[0] + (X4.sun[1] - X4.sun[0])*S.w/mx(1,nw - 1));
    G.sfx.music('combat');
    if(c) S.cpd=c;else doCp();
    sr&&srchOn(1);
 }
  function doCp(){// 체크포인트: 시작 탄약까지 채움 · 헬기 100 · 저장 (캠페인일 때만 저장소에)
    const a=AR();let kit=null;
    if(a&&a.bound) try {a.topUp(4);kit=a.snap();} catch (e){G.err('[story4] cp ' + e);}
    S.hh=100;const d={w:S.w,kit,dr:nearDrops()};S.sr&&(d.s=1);S.cpd=JSON.parse(JSON.stringify(d));D.cp++;// s:1 = 수색 시작 (w = 공격 수)
    G.story&&G.story.cp&&G.story.cp(4,'lz',d)&&G.story.cpToast&&G.story.cpToast();
 }
  function waveStart(){
    const w=X4.waves[S.w],q=[],nr=Math.round(w.r*mx(.5,dif('rpg',1))),wn=NGH()?G.coop.tot(w.n):w.n;// 온라인: 소총수 × 사람 수 배율
    for(let i=0;i<wn;i++) q.push('r');
    for(let j=0;j<nr;j++) q.splice(mn(q.length,Math.round((j + 1)*wn/(nr + 1)) + j),0,'rpg');// RPG 는 소총수 사이사이에
    S.q=q;S.sg={};S.wv={n:0,k:0,ally:0,tot:q.length + (w.sn?1:0),spT:.5,mo:!!w.mo,t:0};
    if(w.sn) spawnE('sn');
    S.moT=X4.mo.first[0] + R()*(X4.mo.first[1] - X4.mo.first[0]);
    banner('공격 ' + (S.w + 1) + '/' + X4.waves.length);D.waves++;G.sfx.music('combat');
 }
  function waveClear(){
    S.wv=null;S.q=[];S.w++;G.hazard&&G.hazard.clear();
    if(S.w>=X4.waves.length){srchOn(0);return;}// 1.06 수정판: 다 막으면 곧장 끝내지 않고 폐허 수색 → 다 찾으면 lzWin
    S.lull=X4.lull;S.env&&(S.env.sunEl=X4.sun[0] + (X4.sun[1] - X4.sun[0])*S.w/mx(1,X4.waves.length - 1));
    doCp();
 }
  function lzWin(){// 다 막음: 안전 어댑터로 (주운 총 · 바닥 총 그대로) · 분대가 일어섬 → 3.2초 뒤 대본을 놓음 → '@end' → 장 넘김 카드
    S.mode='safe';S.wv=null;S.q=[];D.win=1;G.hazard&&G.hazard.clear();
    const a=AR();if(a&&a.bound) try {const keep=keepDrops();a.bind(adapter());putDrops(keep);} catch (e){G.err('[story4] lz end ' + e);}
    for(const A of AL4){const P=A.P;P.aim=null;P.tgt=null;P.pose='stand';P.look=null;}
    W.ko&&(W.ko.gun=0,W.ko.look=eyeP(W.col||W.ko));
    S.env&&(S.env.sunEl=X4.sun[2]);G.sfx.music('calm');ui.g&&(ui.g.style.display='none',ui.g._s=false);ui.k&&(ui.k.style.opacity=0);
    later(X4.regroup,()=>{if(S.xs===1){S.xs=2;S.nx=S.t;}});
 }
  function xwin(){// 시험 훅: 남은 공격을 모두 끝냄 → 수색으로 (critique #7) · 수색 중이면 swin
    if(S.mode!=='foot'||NGG()) return false;// 온라인 손님: 공격 · 수색 끝은 방장만
    if(S.sr) return swin();
    for(const e of E4) if(!e.P.dead) dmgE(e,999,0);
    S.q=[];S.w=X4.waves.length - 1;S.wv=S.wv||{n:0,k:0,ally:0,tot:0,spT:9,mo:0,t:0};waveClear();return true;
 }
  function banner(t){const b=ui.bn;if(!b) return;b.textContent=t;b.style.opacity=1;S.bnT=S.t + X4.bnT;}
  function toast(t){const f=ui.f;if(!f) return;f.textContent=t;f.style.opacity=1;S.tsT=S.t + X4.srch.toast;}

  /* ── 1.06 수정판: 폐허 수색 (2번째 공격 뒤 · 걸어서 · 같은 무기 어댑터 adFoot4) — 자리 6곳 [E] · 표지 ◇ · 먼 두 곳에 낙오병 하나씩 · 다 찾으면 lzWin ──
     S.sr = {P 자리(충돌 검사) · d 찾음 · sg 낙오병 (0 없음 · 1 아직 · 2 나옴) · k 찾은 수 · a 수색 중인 자리 (−1) · t 진행 초 · done · k0 E 지난 프레임 · 봇 길 N E path pt pT bg} */
  const srObj=()=>'▸ 폐허를 수색하라 (' + S.sr.k + '/' + S.sr.d.length + ')';
  function srchOn(res){// res = 체크포인트(s:1)에서 이어함 (lzEnter 가 kit · 바닥 총 · 방탄판을 이미 되살림) — 새로 들어오면 체크포인트
    const Q=X4.srch,l=K().lz;
    S.wv=null;S.q=[];S.lull=0;S.w=X4.waves.length;G.hazard&&G.hazard.clear();
    const P=Q.spots.map(s=>col([s.p[0],0,s.p[1]],.3)),far=P.map((p,i)=>[dxz(p,l),i]).sort((a,b)=>b[0] - a[0]).slice(0,Q.sgN).map(x=>x[1]);
    S.sr={P,d:P.map(()=>0),sg:P.map((p,i)=>far.includes(i)?1:0),k:0,a:-1,t:0,done:0,k0:1};D.srch=(D.srch||0) + 1;
    S.obj=srObj();banner('폐허 수색');
    S.env&&(S.env.sunEl=X4.sun[2]);G.sfx.music('calm');
    res||doCp();
 }
  function srNear(){// 플레이어 near m 안의 남은 자리 (가장 가까운 것) · 없으면 −1
    const R0=S.sr;if(!R0||R0.done||!footFree()) return -1;
    let b=-1,bd=X4.srch.near;R0.P.forEach((p,i)=>{if(R0.d[i]||NGG()&&R0.cq===i&&S.t - R0.cqT<2) return;const d=dxz(me.p,p);if(d<bd){bd=d;b=i;}});return b;// 온라인 손님: 방금 방장에게 알린 자리는 2초 동안 빼기 (답을 기다림)
 }
  function srchStep(dt){
    const R0=S.sr,Q=X4.srch;if(!R0||R0.done) return;
    const k=!!G.keys.KeyE,e=k&&!R0.k0;R0.k0=k;
    if(!footFree()){R0.a=-1;R0.t=0;return;}
    R0.sg.forEach((s,i)=>{if(s===1&&dxz(me.p,R0.P[i])<Q.straggle){R0.sg[i]=2;sgSpawn();}});// 먼 자리: 처음 다가갈 때 낙오병 하나
    if(R0.a>=0){// 수색 중: 멀어지거나 방탄판 교체면 취소
      if(dxz(me.p,R0.P[R0.a])>Q.keep||S.pw>0){R0.a=-1;R0.t=0;}
      else if((R0.t+=dt)>=Q.hold) NGG()?srClaim(R0.a):srFound(R0.a);// 온라인 손님: 찾음 · 보상은 방장이 정함 (q4 → x4)
      return;
   }
    const b=srNear();
    if(b>=0&&(e||S.bot||tch())&&!(S.pw>0)){R0.a=b;R0.t=0;sfx('click',{gain:.35,rate:.5});}
 }
  function srFound(i){// 보상 · 알림 2초 · 목표 줄 수
    const R0=S.sr,s=X4.srch.spots[i];R0.d[i]=1;R0.k++;R0.a=-1;R0.t=0;D.found=(D.found||0) + 1;NGH()&&(srBy(R0)[i]=G.coop.pid|0);// 온라인 방장: 찾은 사람 (x4 sb)
    srGive(s);
    toast(s.t);sfx('reload',{gain:.55,rate:1.2});S.obj=srObj();
    if(R0.k>=R0.d.length) srDone();
 }
  function srGive(s){// 찾은 사람의 보상 (온라인: 찾은 사람 화면에서만)
    const a=AR();
    if(s.r==='ammo'){if(a&&a.bound) try {a.topUp(4);} catch (x){G.err('[story4] srch ' + x);}}
    else if(s.r==='plate') S.spare=mn(3,(S.spare|0) + 1);
    else if(s.r==='med'){S.plate=100;S.body=0;}
 }
  function srDone(){// 다 찾음: '수색 완료' → doneT 초 뒤 lzWin (안전 어댑터 · 모으기 3.2초 · '@end') — 남은 낙오병은 분대가 처리 · 그동안 다치지 않음
    const R0=S.sr;R0.done=1;R0.a=-1;R0.t=0;banner('수색 완료');G.hazard&&G.hazard.clear();
    for(const e of E4) if(!e.P.dead) dmgE(e,999,0);
    later(X4.srch.doneT,()=>{if(S.sr===R0&&S.mode==='foot'&&!S.dead) lzWin();});
 }
  function swin(){// 시험 훅: 남은 수색 자리를 모두 찾은 것으로 (보상 없음) → '수색 완료' → doneT 초 뒤 모으기 → '@end'
    const R0=S.sr;if(S.mode!=='foot'||!R0||R0.done||NGG()) return false;// 온라인 손님: 수색 끝은 방장만
    R0.d=R0.d.map(()=>1);R0.k=R0.d.length;S.obj=srObj();srDone();return true;
 }
  function sgSpawn(f){// 낙오병 소총수 하나 (spawnE 그대로 — AI · 피해 · 전사 카드 · 방탄판): 적이 이미 서거나 걷는 자리 가운데 플레이어에서 sd m · 안 보이는 곳 먼저 · f = 온라인 방장: 다가간 손님 (t4 · 없으면 나)
    if(NGG()) return;// 온라인 손님: 적은 방장만
    const Q=X4.srch,pe=f?peR(f):eyeMe(),pp=f?f.p:me.p,l=K().lz,L=[];
    for(const T of [X4.spawn0,X4.posts]) for(const g in T) for(const q of T[g]) L.push(q);
    const dd=q=>H(q[0] - pp[0],q[1] - pp[2]),inR=L.filter(q=>dd(q)>=Q.sd[0]&&dd(q)<=Q.sd[1]&&H(q[0] - l[0],q[1] - l[2])>X4.lzR);
    const hid=inR.filter(q=>!los([q[0],gnd(q[0],q[1]) + 1.5,q[1]],pe));
    const C=hid.length?hid:inR.length?inR:L.slice().sort((a,b)=>ab(dd(a) - 16) - ab(dd(b) - 16)).slice(0,1);
    spawnE('r',C[(R()*C.length)|0],f);D.sgs=(D.sgs||0) + 1;
 }
  /* 봇 (수색): 가장 가까운 남은 자리 — 곧장 보이면 그쪽, 아니면 거점(X4.srch.nav) + 자리 그래프의 최단 경로 (무릎 높이 광선 3줄로 이어진 것만) */
  const walkOK=(a,b)=>{const dx=b[0] - a[0],dz=b[2] - a[2],l=H(dx,dz);if(l<.05) return true;const d=[dx/l,0,dz/l];
    for(const o of [0,.25,-.25]) if(rray([a[0] - d[2]*o,.45,a[2] + d[0]*o],d,l)<l - .05) return false;return true;};
  function navPath(N,E,t){// 다익스트라 (노드 ≤ 20) · 시작 = 지금 자리에서 보이는 노드
    const n=N.length,d=N.map(q=>walkOK(me.p,q)?dxz(me.p,q):1e9),pv=N.map(()=>-1),dn=N.map(()=>0);
    for(;;){let u=-1;for(let i=0;i<n;i++) if(!dn[i]&&d[i]<1e9&&(u<0||d[i]<d[u])) u=i;if(u<0||u===t) break;dn[u]=1;
      for(let v=0;v<n;v++) if(!dn[v]&&E[u][v]){const w=d[u] + dxz(N[u],N[v]);if(w<d[v]){d[v]=w;pv[v]=u;}}}
    if(d[t]>=1e9) return null;const p=[];for(let v=t;v>=0;v=pv[v]) p.unshift(v);return p;
 }
  function botNav(){
    const R0=S.sr,Q=X4.srch;if(R0.a>=0) return R0.bg=R0.P[R0.a];// 수색 중: 그 자리에 머묾
    let T=-1,bd=1e9;R0.P.forEach((p,i)=>{if(R0.d[i]) return;const d=dxz(me.p,p);if(d<bd){bd=d;T=i;}});if(T<0) return null;
    const N=R0.N||(R0.N=[...Q.nav.map(q=>col([q[0],0,q[1]],.3)),...R0.P]),t=Q.nav.length + T;
    if(!R0.E) R0.E=N.map((a,i)=>N.map((b,j)=>i!==j&&walkOK(a,b)));
    if(R0.pt!==t||S.t>=R0.pT){R0.pt=t;R0.pT=S.t + 1;R0.path=walkOK(me.p,N[t])?[t]:navPath(N,R0.E,t)||[t];}// 1초마다 다시 (막히면 다른 거점)
    while(R0.path.length>1&&dxz(me.p,N[R0.path[0]])<.8) R0.path.shift();
    return R0.bg=N[R0.path[0]];
 }

  /* ── 적 (스토리 5 battle2 를 옮김 · 자리 = 길가 · 골목 · 측면) ── */
  const POSTS={};
  function posts(){// 자리를 충돌로 검사 (건물 · 더미 안이면 밀려난 곳) · 가게 앞(x −20~−14, z 18~25)은 비움
    for(const g in X4.posts) POSTS[g]=X4.posts[g].map(q=>col([q[0],0,q[1]],.3)).filter(p=>!(p[0]<-14&&p[0]>-20&&p[2]>18&&p[2]<25));
    const o=[me.o[0],me.o[1] + 1.6,me.o[2]];// RPG 사수 자리: 엄폐 자리에 선 플레이어가 볼 수 있는 곳만 (헬기 뒤에 숨어 헬기만 쏘는 일 없게)
    POSTS.rpg=[...POSTS.n,...POSTS.e,...POSTS.w].filter(p=>los([p[0],p[1] + 1.3,p[2]],o));if(!POSTS.rpg.length) POSTS.rpg=POSTS.n;
    return POSTS;
 }
  const goTo=(e,q)=>{e.post=q;e.st='go';e.t=0;e.k0=null;e.sk=.5;e.nst=0;e.sd=0;};
  const holdE=e=>{e.st='hold';e.t=0;e.ht=6 + R()*5;e.bn=0;e.nt=0;e.scan=0;e.cr=e.k==='r'&&R()<.35;};
  function freePost(g){const P=POSTS[g]&&POSTS[g].length?POSTS[g]:POSTS.n,used=new Set(E4.filter(e=>!e.P.dead).map(e=>e.post)),L=P.filter(p=>!used.has(p));return(L.length?L:P)[(R()*(L.length||P.length))|0];}
  function vpost(e,f){// 플레이어가 보이는 빈 자리 (가까운 쪽) · f = 온라인 방장: 이 적이 노리는 손님 {p,pe} (foc4 · null 이면 나)
    const pe=f?f.pe:eyeMe(),pp=f?f.p:me.p,used=new Set(E4.filter(x=>!x.P.dead&&x!==e).map(x=>x.post));let b=null,bd=1e9;
    for(const g in POSTS) if(g!=='rpg'&&(g!=='f'||e.g==='f')) for(const p of POSTS[g]){if(used.has(p)||S.sr&&dxz(p,pp)<X4.srch.clr) continue;const d=dxz(p,e.P.p);if(d<bd&&los([p[0],p[1] + 1.5,p[2]],pe)){bd=d;b=p;}}
    return b;
 }
  function closeIn(e,f){// 플레이어 쪽으로 다가감: 지금 자리와 플레이어 사이, 플레이어에서 8~12 m (충돌로 밀린 곳) · 착륙장 7 m 밖 · f = 온라인 방장: 노리는 손님 (null 이면 나)
    const p=e.P.p,o=f?f.p:me.p,dx=p[0] - o[0],dz=p[2] - o[2],d=H(dx,dz)||1,r=mn(d - 2,8 + R()*4),l=K().lz;if(r<4) return null;
    for(let k=0;k<4;k++){const a=(R() - .5)*.9*k,c=cos(a),s=sin(a),ux=(dx*c - dz*s)/d,uz=(dx*s + dz*c)/d,q=col([o[0] + ux*r,0,o[2] + uz*r],.3);if(dxz(q,l)>X4.lzR&&ab(q[0])<=clampT().x + 2) return q;}
    return null;
 }
  function spawnE(kind,q0,f){// q0 = [x,z] 정한 자리 (수색 낙오병 — 공격 밖이라 S.wv 없음 · 무리 'n') · f = 온라인 방장: 그 낙오병이 노릴 손님 (t4)
    const V=S.wv,pe=eyeMe();if(!V&&!q0) return;
    const vn=V?V.n:E4.length;
    let g='sn';
    if(q0) g='n';
    else if(kind!=='sn'){
      const fl=dif('flank',0);
      if(fl>0&&E4.filter(e=>!e.P.dead&&e.g==='n'&&e.st==='hold').length>=2&&R()<fl) g='f';// 측면 (난이도 flank, 쉬움 0 — 앞쪽이 버티고 있을 때만)
      else{let r=R()*(X4.grp.n + X4.grp.e + X4.grp.w);g=(r-=X4.grp.n)<0?'n':(r-=X4.grp.e)<0?'e':'w';}
   }
    let P;
    if(kind==='sn'){P=add('nk',{p:X4.sn.p.slice(),yaw:yawTo(X4.sn.p,me.p),gun:'k14',seed:900 + vn*13 % 97,pose:'stand'});}
    else{
      const L=q0?[q0]:X4.spawn0[g],ok=L.filter(q=>H(q[0] - me.p[0],q[1] - me.p[2])>=8&&!los([q[0],gnd(q[0],q[1]) + 1.5,q[1]],pe)),q=(ok.length?ok:L)[(R()*(ok.length||L.length))|0];
      P=add('nk',{p:col([q[0],0,q[1]],.3),yaw:yawTo([q[0],0,q[1]],me.p),gun:kind==='rpg'?'rpg7':'ak',seed:600 + (vn*17 + S.w*31) % 997,pose:'run'});
   }
    const e={P,k:kind,g,hp:Math.round(X4.hp*dif('hp')),re:.5,bt:0,nb:0,bn:0,tg:null,scan:0,ht:6,nt:0,lk:null,lkT:-99,rc:X4.rpg.first[0] + R()*(X4.rpg.first[1] - X4.rpg.first[0]),tel:0,gl:0,cd:2,nd:0,nf:0,vf:0,thT:0,t:0,st:'go',post:null,rush:0,rT:0};
    if(kind==='sn'){e.st='hold';e.post=P.p;}
    else if(q0){f&&(e.fp=f.pid);const fo=foc4(e);goTo(e,vpost(e,fo)||closeIn(e,fo)||freePost(g));}// 낙오병: 플레이어가 보이는 자리 (수색 자리 clr m 안은 빼고) · 아니면 8~12 m 앞으로 (온라인 방장: 다가간 손님 쪽)
    else{const ru=dif('rush',0);if(kind==='r'&&ru>0&&R()<ru) e.rush=1;goTo(e,freePost(kind==='rpg'?'rpg':g));}// 돌진 (난이도 rush, 쉬움 0)
    E4.push(e);V&&V.n++;NGH()&&(e.nid=nid4=nid4 % 60000 + 1);// 온라인 방장: 손님에게 보낼 적 번호
 }
  let dK4=0;// 1.12 쓰러진 차례 (purge 는 오래된 시신부터 — 나온 차례면 일찍 나와 방금 쓰러진 적 · 수갑 찬 무릎 모습이 바로 사라짐)
  function dmgE(e,d,byMe){
    if(e.P.dead||e.px) return 0;e.hp-=d;if(e.hp>0) return 0;// e.px = 온라인 손님의 방장 적 모습 (피해 · 처치는 방장)
    const P=e.P,V=S.wv;P.dead=true;P.pose='dead';P.aim=null;e.tel=0;e.gl=0;e.dK=++dK4;
    D.kills++;if(byMe) D.mine++;else D.ally++;if(V){V.k++;byMe||V.ally++;}NGH()&&G.coop.k4(e,byMe);// 온라인 방장: 누가 잡았는지 → 모두
    const a=AR(),lt=dif('loot');
    if(a&&a.drops) try {
      const g=[P.p[0],gnd(P.p[0],P.p[2]),P.p[2]];
      if(e.k==='rpg'){if(!a.drops.list.some(it=>it.id==='rpg7')) a.drops.add('rpg7',g,P.yaw,1,1);}// 한 자루만 바닥에 (중화기 상한 1)
      else if(e.k==='r'&&R()<dif('drop',.35)) a.drops.add('akm',g,P.yaw,Math.round((8 + R()*22|0)*lt),Math.round((R()*30|0)*lt));
   } catch (x){}
    return 1;
 }
  function purge(){// 시신: 착륙장 7 m 안은 바로 · 그 밖은 화질 단계 상한까지 (오래된 것부터)
    const l=K().lz,cap=X4.corp[lv()]||9;let n=0;
    for(const e of E4) if(e.P.dead){if(dxz(e.P.p,l)<X4.lzR) e.rm=1;else n++;}
    if(n>cap) for(const e of E4.filter(e=>e.P.dead&&!e.rm).sort((a,b)=>(a.dK||0) - (b.dK||0))){if(n<=cap) break;e.rm=1;n--;}// 쓰러진 차례로
    for(let i=E4.length - 1;i>=0;i--) if(E4[i].rm){PP.remove(E4[i].P);E4.splice(i,1);}
 }
  const pR=(tg,d)=>{const r=tg.r||{};return cl(.028 + .04*(S.exR&&S.exR[tg.pid]||0),.028,.2)*(r.cr>.5?.6:1)*(r.mv>2.5?.65:1)*(d<8?1.3:d<20?1:d<35?.7:.45)*6/(X4.cap[lv()]||6)*dif('aim');};// 온라인: 손님 명중 (p4 와 같은 식 · 손님의 앉기 · 이동 · 노출)
  const p4=d=>cl(.028 + .04*(S.ex||0),.028,.2)*(me.cr>.5?.6:1)*(S.v>2.5?.65:1)*(d<8?1.3:d<20?1:d<35?.7:.45)*6/(X4.cap[lv()]||6)*dif('aim');// 적 소총 명중 (노출 · 앉기 · 이동 · 거리 · 화질 단계 상한 · 난이도)
  function shotE(e,tg,sup){
    const[o]=muz(e.P),d=V3.dist(o,tg.p);let hit=0;
    if(tg.pl===2&&!sup){hit=R()<pR(tg,d);hit&&G.coop.d4(tg.pid,{dm:X4.dmg[0] + R()*X4.dmg[1]});}// 온라인 방장: 손님을 쏨 → 맞으면 그 손님이 자기 방탄판으로
    else if(tg.pl&&!sup){hit=R()<p4(d);if(hit){D.src.rifle=(D.src.rifle||0) + 1;hurt(X4.dmg[0] + R()*X4.dmg[1]);}}
    else if(tg.a&&R()<.12){tg.a.P.pose='hit';hit=1;}
    const miss=hit?.05:.35 + d*.03,tp=[tg.p[0] + (R() - .5)*miss*2,tg.p[1] + (R() - .6)*miss,tg.p[2] + (R() - .5)*miss*2],dd=nrm(sub(tp,o));
    tracer(o,dd,320);strip(()=>fx('muzzle',o,{size:.025,dir:dd}));G.addLight&&G.addLight(o,[1,.7,.35],2.2,4,.05);sfx('r762',{pos:o,gain:.7});
    if(!hit){const t=rray(o,dd,60);if(t<60) fx('hit',V3.add(o,V3.mul(dd,t)),{size:.12});}
 }
  function rpgAI(e,dt,pe){// 무릎 겨눔 3초 (◆ · 삑) → 로켓 (헬기 70% · 플레이어 30%) — 겨누는 동안 쓰러뜨리면 안 쏨
    const P=e.P,Q=X4.rpg;
    if(e.tel>0){P.aim=e.tp;P.yaw+=wrap(yawTo(P.p,e.tp) - P.yaw)*mn(1,dt*6);
      if((e.tel-=dt)<=0){e.tel=0;e.rc=Q.cd[0] + R()*(Q.cd[1] - Q.cd[0]);const[o]=muz(P);
        if(G.hazard&&G.hazard.rocket(o,e.tp,NGH()?envN(e.tpid):env4,{speed:Q.speed,onImpact:p=>{if(inHeli(p,Q.box)) heliHit(Q.hit*dif('dmg'));NGH()&&boomN('rocket',p,e.tpid);}})){D.rpg++;NGH()&&G.coop.z4({k:'rocket',a:o,b:e.tp,o:{speed:Q.speed}});}P.pose='fire';e.thT=S.t + .4;}// 온라인 방장: 손님도 폭발 피해 · 손님 화면에 같은 로켓 (보기만)
      return 1;}
    if((e.rc-=dt)>0) return 0;
    const ey=eyeP(P),hc=heliC(),hv=sub(hc,ey),hl=H(hv[0],hv[1],hv[2])||1,hd=[hv[0]/hl,hv[1]/hl,hv[2]/hl],ht=rray(ey,hd,hl),hOK=S.hh>0&&inHeli(V3.add(ey,V3.mul(hd,ht)),Q.box);
    let pOK=!S.dead&&los(ey,pe);e.tpid=null;
    if(NGH()){const L=pOK?[{p:pe,d:dxz(pe,ey),pid:null}]:[];for(const r of G.coop.t4()){const c=peR(r);if(dxz(c,ey)<80&&los(ey,c)) L.push({p:c,d:dxz(c,ey),pid:r.pid});}L.sort((a,b)=>a.d - b.d);if(L.length){pOK=true;pe=L[0].p;e.tpid=L[0].pid;}}// 온라인 방장: 가장 가까운 보이는 사람 (나 · 손님)
    const tp=R()<Q.heli?hOK?hc:pOK?pe:null:pOK?pe:hOK?hc:null;tp===hc&&(e.tpid=null);
    if(!tp){e.rc=1;if(++e.nf>=3){e.nf=0;const fo=foc4(e),q=vpost(e,fo)||closeIn(e,fo);q&&goTo(e,q);}return 0;}// 헬기도 플레이어도 안 보이는 자리 → 보이는 곳으로 (온라인 방장: 노리는 사람 쪽)
    e.nf=0;
    e.tp=tp===hc?[hc[0] + (R() - .5)*2*Q.dev,hc[1] + (R() - .5)*Q.dev,hc[2] + (R() - .5)*2*Q.dev]:tp.slice();e.tel=Q.tel*dif('re');D.rpgTel++;sfx('ping',{pos:ey,gain:.9});
    return 1;
 }
  function sniper(e,dt,pe){// 고가도로 위: 반짝 2.4초 (✦) → 보이면 한 발 (방탄판 피해 45 × dmg) → 6초 쉼
    const P=e.P;P.pose='stand';const ey=eyeP(P);// 1.06 수정판: 서 있음 (웅크리면 난간에 가려 맞힐 수 없었음)
    if((e.scan-=dt)<=0){e.scan=.4;e.v=!S.dead&&los(ey,pe);}
    if(e.v){P.aim=pe;P.yaw+=wrap(yawTo(P.p,pe) - P.yaw)*mn(1,dt*4);}
    if(e.gl>0){if(!e.v){e.gl=0;e.cd=2;return 0;}
      if((e.gl-=dt)<=0){e.gl=0;e.cd=X4.sn.cd;const[o]=muz(P),d=nrm(sub(pe,o));tracer(o,d,600);strip(()=>fx('muzzle',o,{size:.03,dir:d}));sfx('k14',{pos:o,gain:.9});D.src.sn=(D.src.sn||0) + 1;hurt(X4.sn.dmg);D.sn++;}
      return 1;}
    if((e.cd-=dt)>0||!e.v) return e.v?1:0;
    e.gl=X4.sn.glint*dif('re');return 1;
 }
  function mortar(){// 고가도로 너머 진지: 플레이어 2~7 m (÷ aim) 안 · 건물 · 더미 안이면 다시 뽑음
    if(!G.hazard||S.dead) return;
    const M=X4.mo;let at=null;
    for(let i=0;i<8&&!at;i++){const g=R()*2*PI,r=(M.off[0] + R()*(M.off[1] - M.off[0]))/dif('aim'),x=me.p[0] + sin(g)*r,z=me.p[2] + cos(g)*r,q=col([x,0,z],.3);if(H(q[0] - x,q[2] - z)<.05) at=[x,gnd(x,z),z];}
    if(!at) return;
    sfx('boomf',{pos:[M.p[0],gnd(M.p[0],M.p[2]) + 1,M.p[2]],gain:.5});
    G.hazard.shell(at,env4,{warn:M.warn,R:M.R,near:M.near,P:M.P})&&D.mo++;
 }
  function enemies(dt){
    const pe=[me.p[0],me.p[1] + EH() + (me.j.y||0) - .1,me.p[2]],supN=dif('sup',0),nd=dif('nade',0);let seen=0,sup=0;
    const RT=NGH()?G.coop.t4():null,sR=RT&&new Set();// 온라인 방장: 손님 (살아 있고 지금 있음) · 노린 손님
    for(const e of E4){
      const P=e.P;if(P.dead) continue;e.t+=dt;
      if(S.dead){P.aim=null;if(e.st==='go') P.pose='aim';continue;}// 쓰러진 뒤: 멈춤
      if(e.k==='sn'){seen|=sniper(e,dt,pe);continue;}
      const fp=RT?fp4(e,RT):me.p;// 온라인 방장: 이 적이 노리는 사람의 발 (돌진 · 다가감) — 혼자 할 때는 나
      if(e.rush&&(e.rT-=dt)<=0){e.rT=1;if(dxz(P.p,fp)>4&&(e.st!=='go'||dxz(e.post,fp)>2)) goTo(e,fp.slice());}// 돌진: 플레이어 4 m 안까지
      if(e.st==='go'){
        const g=e.post;
        if(dxz(P.p,g)<.35||e.t>25||e.rush&&dxz(P.p,fp)<4){holdE(e);continue;}
        if((e.sk-=dt)<=0){e.sk=.5;// 끼임: 2번 → 옆으로 비킴 · 4번 → 그 자리에서 버팀
          if(e.k0&&dxz(P.p,e.k0)<.4){const n=++e.nst;if(n===2){const sg=R()<.5?-1:1;e.sv=[-(g[2] - P.p[2])*sg,(g[0] - P.p[0])*sg];e.sd=.6;}if(n>=4){e.rush=0;holdE(e);continue;}} else e.nst=0;
          e.k0=P.p.slice();}
        const sd=e.sd>0;if(sd) e.sd-=dt;
        const dx=sd?e.sv[0]:g[0] - P.p[0],dz=sd?e.sv[1]:g[2] - P.p[2],d=H(dx,dz)||1e-6,s=sd?X4.sp*dt:mn(d,X4.sp*dt);
        P.p=col([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.28);P.yaw+=wrap(Math.atan2(dx,dz) - P.yaw)*mn(1,dt*8);P.pose='run';P.aim=null;
        continue;
     }
      const ey=eyeP(P);
      if((e.scan-=dt)<=0){
        e.scan=.3 + R()*.2;const o=[];
        if(los(ey,pe)) o.push({pl:1,p:pe});
        if(RT){for(const r of RT){const c=peR(r);if(dxz(c,ey)<80&&los(ey,c)) o.push({pl:2,pid:r.pid,p:c,r});}o.sort((a,b)=>dxz(a.p,ey) - dxz(b.p,ey));}// 온라인 방장: 보이는 손님도 (가까운 사람 먼저)
        let na=0;for(const A of AL4){if(na>=2) break;const c=chestP(A.P);if(V3.dist(c,ey)<40&&R()<.5&&los(ey,c)){o.push({a:A,p:c});na++;}}
        const pk=o.length?o[0].pl&&R()<.6?o[0]:o[(R()*o.length)|0]:null;
        if(pk&&(!e.tg||!!e.tg.pl!==!!pk.pl||e.tg.a!==pk.a||e.tg.pid!==pk.pid)) e.re=(.5 + R()*.6)*dif('re');
        e.tg=pk;RT&&pk&&pk.pl&&(e.fp=pk.pl===2?pk.pid:-1);// 온라인 방장: 노리는 사람 (손님 pid · 나 −1) — 다가감 · 돌진 · 자리 옮김
     }
      if(RT&&e.tg&&e.tg.pl===2){const r=RT.find(x=>x.pid===e.tg.pid);if(r){e.tg.r=r;e.tg.p=peR(r);e.st==='hold'&&sR.add(r.pid);(e.lg||(e.lg={}))[r.pid]=S.t;} else e.tg=null;}// 손님이 쓰러짐 · 나감 → 다시 훑기까지 표적 없음 · e.lg = 그 손님을 마지막으로 본 때 (수류탄)
      if(los4(e,pe)){e.lkT=S.t;e.lk=pe.slice();}
      const tg=e.tg;let busy=0;
      if(e.k==='rpg') busy=rpgAI(e,dt,pe);
      if(tg&&!busy){
        if(tg.pl===1){tg.p=pe;seen=1;}
        P.aim=tg.p;P.look=tg.p;P.yaw+=wrap(yawTo(P.p,tg.p) - P.yaw)*mn(1,dt*6);
        if(e.k==='r'){e.re-=dt;e.bt-=dt;
          if(e.re<=0&&e.bt<=0){if(e.nb<=0) e.nb=X4.burst[0] + (R()*(X4.burst[1] - X4.burst[0] + 1)|0);shotE(e,tg);e.nb--;e.bt=e.nb>0?.1:(e.bn++,(X4.gap[0] + R()*(X4.gap[1] - X4.gap[0]))*dif('rof'));}}
     } else if(!busy&&e.k==='r'&&supN>0&&sup<supN&&e.lk&&S.t - e.lkT<3){// 제압 사격 (난이도 sup): 마지막으로 본 곳에 — 맞지 않음
        sup++;P.aim=e.lk;P.yaw+=wrap(yawTo(P.p,e.lk) - P.yaw)*mn(1,dt*6);e.bt-=dt;
        if(e.bt<=0){if(e.nb<=0) e.nb=3;shotE(e,{p:e.lk},1);e.nb--;e.bt=e.nb>0?.12:(1.4 + R())*dif('rof');}
     } else if(!busy) P.aim=null;
      // 수류탄 (난이도 nade > 0 · 한 목숨에 한 번): 한 자리에 오래 머문 플레이어가 막 숨었을 때
      if(nd>0&&e.k==='r'&&!e.nd&&!(tg&&tg.pl)&&G.hazard&&S.t - e.lkT>=X4.nade.lost&&S.t - e.lkT<=X4.nade.seen&&S.camp>=X4.nade.camp&&G.hazard.nadeOK()){
        const d=dxz(P.p,me.p);
        if(d>=X4.nade.min&&d<=X4.nade.max){e.nd=1;e.thT=S.t + .9;P.pose='throw';const to=me.p.slice();
          later(X4.nade.wind*dif('re'),()=>{if(P.dead||!live4()) return;const h=eyeP(P),no={fuse:dif('fuse',2.5),roll:1};NGH()&&(no.onImpact=p=>boomN('nade',p,null));G.hazard&&G.hazard.nade([h[0],h[1] + .2,h[2]],to,env4,no)&&(D.nade++,NGH()&&G.coop.z4({k:'nade',a:[h[0],h[1] + .2,h[2]],b:to,o:{fuse:no.fuse,roll:1}}));});}// 온라인 방장: 손님도 폭발 피해 · 같은 수류탄 (보기만)
     }
      RT&&nd>0&&e.k==='r'&&!e.nd&&!(tg&&tg.pl)&&e.lg&&G.hazard&&G.hazard.nadeOK()&&nadeG(e,RT);// 온라인 방장: 한 자리에 오래 머문 손님이 막 숨었을 때도 (같은 규칙 · 그 손님 발밑)
      if(S.t>=e.thT) P.pose=e.k==='rpg'?e.tel>0?'crouch':'aim':tg&&e.bt>0&&e.nb>0?e.cr?'crouch':'fire':e.cr?'crouch':'aim';
      if(busy||e.k!=='r') continue;// RPG 는 자리를 rpgAI 가 옮김
      e.ht-=dt;e.nt=tg?0:e.nt + dt;e.pt=tg&&tg.pl?0:(e.pt||0) + dt;
      if(e.pt>X4.seek&&!e.rush){e.pt=0;const fo=foc4(e,RT),q=vpost(e,fo)||closeIn(e,fo);if(q){goTo(e,q);continue;}}// 플레이어를 오래 못 봄 (아군과만 쏘아 댐) → 플레이어가 보이는 곳 · 가까이로 (온라인 방장: 노리는 사람 쪽)
      if(e.nt>dif('rep',2.5)){const fo=foc4(e,RT),q=vpost(e,fo)||(++e.vf>=2?closeIn(e,fo):null);if(q){e.vf=0;goTo(e,q);continue;}e.nt=1;}// 아무도 안 보이면 → 플레이어가 보이는 자리로 · 그런 자리가 없으면 (엎드려 숨음) 두 번째부터 다가옴 — 서로 안 보여 멈춰 있는 일 없게
      if(!e.rush&&(e.ht<=0||e.bn>=3)) goTo(e,freePost(e.g));
   }
    S.ex=seen?mn(5,(S.ex||0) + dt):0;
    if(RT){const X=S.exR||(S.exR={});for(const r of RT) X[r.pid]=sR.has(r.pid)?mn(5,(X[r.pid]||0) + dt):0;}// 손님 노출 (S.ex 와 같은 식)
 }
  const los4=(e,pe)=>!!(e.tg&&e.tg.pl===1);// 이번 훑기에서 플레이어를 봄
  function allyFire(dt){// 아군: 보이는 적에게 3발 점사 · 세 번째 점사마다 12% 처치 (공격마다 몫 15% 까지)
    const V=S.wv;
    for(const A of AL4){
      const P=A.P;if(P.wp||P.dp) continue;
      if((A.scan-=dt)<=0){A.scan=.5 + R()*.2;const ey=eyeP(P);let b=null,bd=X4.ally.range;
        for(const e of E4){if(e.P.dead||e.k==='sn') continue;const c=chestP(e.P),d=V3.dist(c,ey);if(d<bd&&los(ey,c)){bd=d;b=e;}}A.tg=b;}
      const e=A.tg&&!A.tg.P.dead?A.tg:null;
      if(!e||S.dead){P.aim=null;P.pose=A.cr?'crouch':'aim';continue;}
      const c=chestP(e.P);P.aim=c;P.look=c;P.yaw+=wrap(yawTo(P.p,c) - P.yaw)*mn(1,dt*6);
      if((A.cd-=dt)<=0){
        const[o]=muz(P),hit=R()<.1,tp=hit?c:V3.add(c,[(R() - .5)*1.2,(R() - .4)*.8,(R() - .5)*1.2]),d=nrm(sub(tp,o));
        tracer(o,d,340);strip(()=>fx('muzzle',o,{size:.025,dir:d}));sfx(P.gun==='pistol'?'pistol':P.gun==='ak'?'r762':'r556',{pos:o,gain:.5});P.pose=A.cr?'crouch':'fire';
        A.bn++;A.cd=A.bn % 3?.12:1.2 + R()*.8;
        if(A.bn % 3===0&&V&&V.ally<Math.floor(X4.ally.share*V.tot)&&R()<X4.ally.p){fx('hit',c,{size:.1});dmgE(e,999,0);}
     } else if(P.pose==='fire'&&A.cd>.3) P.pose=A.cr?'crouch':'aim';
   }
 }
  function heliHit(d){if(!live4()||S.sr) return;d*=S.bot?.15:1;// 수색 중에는 헬기가 맞지 않음 (RPG 도 없음)// 봇 (시험): 플레이어 ×.3 처럼 헬기는 ×.15 — 봇은 먼 RPG 사수를 사람만큼 빨리 못 잡음
   S.hh=mx(0,S.hh - d);D.heli++;S.hhF=1;sfx('hit',{gain:.5,rate:.5});if(S.hh<=0) die(1);}
  function lzStep(dt){
    if(!S.on||S.beat!=='lz'||!S.mode) return;
    D.maxP=mx(D.maxP,PP.list.length);
    if(S.mode!=='foot') return;
    S.camp=G.hazard&&G.hazard.camper?G.hazard.camper(me.p):0;
    plates(dt);
    if(NGG()){lzGuest(dt);return;}// 온라인 손님: 적 · 공격 · 쉼 · 수색 낙오병은 방장 (적 모습은 mod_coop)
    const V=S.wv;
    if(NGH()) for(const r of G.coop.t4()) camp4(r);// 온라인 방장: 손님마다 머문 자리 기록 (수류탄 규칙)
    if(!S.dead){
      if(S.sr){srchStep(dt);NGH()&&sgN4();}// 수색: 공격 · 쉼 없음 (낙오병만) · 온라인 방장: 손님이 먼 자리에 다가가도 낙오병
      else if(!V){if((S.lull-=dt)<=0) waveStart();}
      else{
        V.t+=dt;const alive=E4.filter(e=>!e.P.dead);
        if(S.q.length&&(V.spT-=dt)<=0&&alive.filter(e=>e.k!=='sn').length<capN()){spawnE(S.q.shift());V.spT=(X4.spawn[0] + R()*X4.spawn[1])*(1 - .15*dif('press',0));}
        if(S.q.length&&V.spT< -X4.stall){V.spT=0;const r=alive.filter(e=>e.k==='r'&&!e.rush).sort((x,y)=>dxz(y.P.p,me.p) - dxz(x.P.p,me.p))[0];if(r){r.rush=1;r.rT=0;D.sr=(D.sr||0) + 1;}}// 상한에 막혀 오래 안 나옴 (남은 적이 숨어 버팀) → 가장 먼 소총수가 다가옴
        if(V.mo&&(S.moT-=dt)<=0){S.moT=X4.mo.every + (R()*2 - 1)*X4.mo.jit;mortar();}
        if(G.story&&G.story.straggle&&G.story.straggle(S.sg,alive,dt,{rush:e=>{e.rush=1;e.rT=0;},kill:e=>{D.forced++;dmgE(e,999,0);},pos:e=>e.P.p,left:S.q.length})===2) D.sg=(D.sg||0) + 1;
        if(!S.q.length&&!E4.some(e=>!e.P.dead)) waveClear();
     }
   }
    enemies(dt);allyFire(dt);purge();
    // 헬기 연기: 많이 맞을수록 진하게
    if(S.hh<70&&(S.smk-=dt)<=0){S.smk=.12 + S.hh/140;const c=heliC();fx('smoke',[c[0],c[1] + 1.5,c[2]],{vel:[.4,2.6,.2],size:.5 + (1 - S.hh/100)*.9});}
 }
  /* ── 스토리 4 전투 (온라인): 방장이 적 (생성 · AI · 공격 · 쉼 · 처치) · 손님은 방장 적의 모습 (E4 의 px) 을 쏘고 '맞혔다' 를 보냄 ──
     적은 보이는 사람 누구든 노림 (방장 · 손님) · 손님을 맞히면 그 손님이 자기 방탄판으로 (d4) · 손님이 쓰러지면 10초 뒤 자기 엄폐 자리에서 다시 (방장이 쓰러지면 모두 실패 — 그대로) */
  const peR=r=>[r.p[0],r.p[1] + 1.5 - .55*(r.cr||0),r.p[2]],chest4=r=>[r.p[0],r.p[1] + 1.25 - .5*(r.cr||0),r.p[2]];// 손님 겨눌 곳 (눈 아래) · 가슴
  function envN(pid){// 방장: 그 사람을 노린 탄 (로켓은 그 사람 가슴 가까이에서 터짐) — 피해는 boomN 이 모두에게
    if(pid==null) return env4;
    return Object.assign({},env4,{chest:()=>{const r=G.coop.t4().find(x=>x.pid===pid);return r?chest4(r):env4.chest();},hit:()=>{}});
 }
  function boomN(k,p,pid){// 방장: 적 폭발물이 터짐 → 반경 안 · 가려지지 않은 손님에게 d4 (손님을 노린 탄이면 나도 — 내 env 를 쓰지 않았으므로)
    const Z=G.hazard,b=Z&&Z.HZ&&Z.HZ.blast[k];if(!b) return;
    const one=c=>{const v=sub(c,p),dd=H(v[0],v[1],v[2]);if(dd>=b.R) return null;const q=[p[0],p[1] + Z.HZ.lift,p[2]],w=sub(c,q),wl=H(w[0],w[1],w[2]);
      if(wl>1e-3&&rray(q,[w[0]/wl,w[1]/wl,w[2]/wl],wl)<wl - Z.HZ.los) return null;const near=dd<b.near;return{near,plate:near?Infinity:b.P*(1 - dd/b.R)**1.5};};
    if(pid!=null&&live4()){const x=one(env4.chest());x&&(D.src[k]=(D.src[k]||0) + 1,hurt(x.plate));}
    for(const r of G.coop.t4()){const x=one(chest4(r));x&&G.coop.d4(r.pid,{k,near:x.near?1:0,pl:x.near?0:+x.plate.toFixed(2)});}
 }
  function foc4(e,RT){// 온라인 방장: 이 적이 노리는 손님 {p 발 · pe 눈 · pid} — 마지막으로 겨눈 사람 (e.fp · 나 = −1 → null) · 아직 없거나 그 손님이 없으면 가장 가까운 사람 (나이면 null) · 혼자 할 때 null
    if(!NGH()) return null;const L=RT||G.coop.t4();
    let r=e.fp!=null&&e.fp>=0?L.find(x=>x.pid===e.fp):null;
    if(!r&&e.fp!==-1){let bd=dxz(e.P.p,me.p);for(const q of L){const d=dxz(e.P.p,q.p);if(d<bd){bd=d;r=q;}}}
    return r?{p:r.p,pe:peR(r),pid:r.pid}:null;
 }
  const fp4=(e,RT)=>{const f=foc4(e,RT);return f?f.p:me.p;};// 노리는 사람의 발 (나 = me.p)
  function camp4(r){// 온라인 방장: 그 손님이 지금 자리 2 m 안에 머문 초 (G.hazard.camper 와 같은 식 · 입력으로 받은 자리를 .25초마다 · 30초까지 · 이야기 시계)
    const C=G.hazard&&G.hazard.HZ&&G.hazard.HZ.camp||{r:2,dt:.25,win:30},M=S.cg||(S.cg={}),c=M[r.pid]||(M[r.pid]=[]);let z=c[c.length - 1];
    if(z&&S.t<z[0]){c.length=0;z=null;}// 시계가 처음으로 (다시 하기 · 장면 점프)
    if(!z||S.t - z[0]>=C.dt){c.push([S.t,r.p[0],r.p[2]]);while (c.length&&S.t - c[0][0]>C.win) c.shift();}
    let t0=S.t;for(let i=c.length - 1;i>=0;i--){const q=c[i];if(H(q[1] - r.p[0],q[2] - r.p[2])>=C.r) break;t0=q[0];}return S.t - t0;
 }
  function nadeG(e,RT){// 온라인 방장: 수류탄 (방장과 같은 규칙) — camp 초 머문 손님 (camp4) 을 lost~seen 초 전에 마지막으로 봄 (e.lg) · 거리 min~max → 그 손님 발밑 · 피해 boomN → d4 · 손님 화면 z4
    const Q=X4.nade,P=e.P;
    for(const r of RT){const s=S.t - (e.lg&&e.lg[r.pid]!=null?e.lg[r.pid]:-1e9),d=dxz(P.p,r.p);if(s<Q.lost||s>Q.seen||camp4(r)<Q.camp||d<Q.min||d>Q.max) continue;
      e.nd=1;e.thT=S.t + .9;P.pose='throw';const to=r.p.slice(),pid=r.pid;
      later(Q.wind*dif('re'),()=>{if(P.dead||!live4()) return;const h=eyeP(P),a=[h[0],h[1] + .2,h[2]],no={fuse:dif('fuse',2.5),roll:1,onImpact:p=>boomN('nade',p,pid)};
        G.hazard&&G.hazard.nade(a,to,envN(pid),no)&&(D.nade++,D.ng=(D.ng||0) + 1,G.coop.z4({k:'nade',a,b:to,o:{fuse:no.fuse,roll:1}}));});
      return 1;}
    return 0;
 }
  const srBy=R0=>R0.by||(R0.by=R0.d.map(()=>-1));// 온라인 방장: 자리마다 찾은 사람 (pid · −1 아직)
  function srClaim(i){const R0=S.sr;R0.a=-1;R0.t=0;R0.cq=i;R0.cqT=S.t;R0.cl=(R0.cl|0)|1<<i;G.coop.q4(i);}// 온라인 손님: hold 초를 채움 → 방장에게 '찾았다' (q4) · 그 자리는 답 (x4) 을 기다리며 2초 동안 다시 하지 않음 · 보상은 답이 온 뒤 (내가 알린 자리만 — cl)
  function srMark(i,pid){// 온라인 방장: 손님이 찾은 자리 (보상은 그 손님 화면에서 — x4 sb) · 알림 · 목표 줄 수 · 다 찾으면 끝
    const R0=S.sr,s=X4.srch.spots[i];R0.d[i]=1;R0.k++;R0.a===i&&(R0.a=-1,R0.t=0);D.found=(D.found||0) + 1;srBy(R0)[i]=pid;
    toast(s.t);sfx('reload',{gain:.55,rate:1.2});S.obj=srObj();
    if(R0.k>=R0.d.length) srDone();
 }
  function srSync(x){// 온라인 손님: 방장이 정한 찾은 자리 (x4 sd 비트 · sb 찾은 사람) → 같은 자리 · 같은 수 · 내가 찾은 자리면 보상 · 방장이 끝내면 (sx) 함께 끝 (혼자 끝내지 않음)
    const R0=S.sr;if(!R0||R0.done) return;let n=0;
    R0.d.forEach((v,i)=>{if(v||!(x.sd>>i&1)) return;const s=X4.srch.spots[i];R0.d[i]=1;R0.k++;n++;R0.a===i&&(R0.a=-1,R0.t=0);R0.cq===i&&(R0.cq=-1);D.found=(D.found||0) + 1;x.sb[i]===G.coop.pid&&R0.cl>>i&1&&srGive(s);toast(s.t);});
    n&&(sfx('reload',{gain:.55,rate:1.2}),S.obj=srObj());
    if(x.sx){R0.d=R0.d.map(()=>1);R0.k=R0.d.length;S.obj=srObj();srDone();}
 }
  function sgN4(){// 온라인 방장: 손님이 먼 수색 자리에 처음 다가가도 낙오병 하나 (방장이 만듦 · 그 손님에게서 sd m · 그 손님을 노림)
    const R0=S.sr,Q=X4.srch;if(!R0||R0.done) return;
    for(const r of G.coop.t4()) R0.P.forEach((p,i)=>{if(R0.sg[i]===1&&dxz(r.p,p)<Q.straggle){R0.sg[i]=2;sgSpawn(r);}});
 }
  const srSt=()=>{const R0=S.sr;let b=0;R0.d.forEach((v,i)=>{v&&(b|=1<<i);});return {sd:b,sb:srBy(R0),sx:R0.done?1:0};};// 방장 x4: 찾은 자리 비트 · 찾은 사람 · 끝
  const tg4=()=>{const L=E4.filter(e=>e.nid&&!e.P.dead&&e.k==='rpg'&&e.tel>0).map(e=>e.nid).slice(0,8);return L.length?{tg:L}:null;};// 방장 x4: 겨누는 RPG 번호 (손님 화면 ◆)
  function cardBack(){const d=ui.d;if(!d) return;const b=d.querySelector('button'),s=d.querySelectorAll('small')[1];b&&(b.style.display='');s&&(s.style.display='');}// 전사 카드: 다시 하기 · Enter 다시 보임
  function down4(){// 온라인 손님이 쓰러짐: 전사 카드 (다시 하기 없음 · 남은 초) → lzGuest 가 10초 뒤 up4
    S.dn=1;S.dnT=S.t;const d=ui.d;if(!d) return;
    d.querySelector('small').textContent='10초 뒤 집결지에서 다시';d.querySelector('button').style.display='none';const s=d.querySelectorAll('small')[1];s&&(s.style.display='none');d.style.display='grid';
 }
  function up4(){// 집결지 (내 엄폐 자리) 에서 다시: 방탄판 100 · 3초 무적
    S.dn=0;S.dead=0;S.plate=100;S.body=0;S.pw=0;S.iv=S.t + 3;me.p=me.o.slice();netSpot();ui.d&&(ui.d.style.display='none');cardBack();
    G.lobby&&G.lobby.toast&&G.lobby.toast('집결지에서 다시 · 3초간 무적');
 }
  function lzGuest(dt){// 온라인 손님: 방장의 공격 · 쉼 · 수색 시작 · 헬기 (S.hx ← x4) 를 따름 · 아군 사격은 보기만 (처치는 방장)
    const x=S.hx;
    if(S.dn){const n=mx(1,Math.ceil(10 - (S.t - S.dnT))) + '초 뒤 집결지에서 다시',s=ui.d&&ui.d.querySelector('small');s&&s.textContent!==n&&(s.textContent=n);if(S.t - S.dnT>=10) up4();}
    else if(S.sr&&!S.dead) srchStep(dt);
    if(x&&!S.sr){
      if(x.sr) srchOn(0);
      else if(x.v){if(!S.wv||S.w!==x.w){S.w=x.w;S.q=[];S.sg={};S.wv={n:0,k:0,ally:0,tot:x.tot,spT:9,mo:0,t:0};banner('공격 ' + (S.w + 1) + '/' + X4.waves.length);D.waves++;G.sfx.music('combat');}S.wv.k=x.k;S.wv.tot=x.tot;}
      else{if(S.wv){S.wv=null;S.q=[];S.w=x.w;G.hazard&&G.hazard.clear();S.env&&(S.env.sunEl=X4.sun[0] + (X4.sun[1] - X4.sun[0])*S.w/mx(1,X4.waves.length - 1));doCp();}S.w=x.w;S.lull=x.l;}
    }
    x&&S.sr&&srSync(x);// 방장이 정한 수색 (찾은 자리 · 수 · 끝)
    const tl=x&&S.t - x.rx<5?x.tg:null;for(const e of E4) if(e.px) e.tel=tl&&!e.P.dead&&tl.includes(e.nid)?1:0;// 방장의 겨누는 RPG → 내 화면 ◆ (5초 넘게 x4 가 없으면 끔)
    x&&(S.hh=x.hh);
    allyFire(dt);
    if(S.hh<70&&(S.smk-=dt)<=0){S.smk=.12 + S.hh/140;const c=heliC();fx('smoke',[c[0],c[1] + 1.5,c[2]],{vel:[.4,2.6,.2],size:.5 + (1 - S.hh/100)*.9});}
 }
  const net4={// mod_coop 스토리 4 전투 블록이 부름
    ids:()=>{const m=new Map();if(!NGH()||S.beat!=='lz'||!S.mode) return m;// 방장: 보낼 적 (살아 있는 것 먼저 · 시신은 최근 12 · 모두 28 까지)
      const L=E4.filter(e=>e.nid&&!e.P.dead).concat(E4.filter(e=>e.nid&&e.P.dead).slice(-12));for(const e of L.slice(0,28)) m.set(e.nid,e.P);return m;},
    state:()=>S.on&&S.beat==='lz'&&S.mode==='foot'?Object.assign({w:S.w,v:S.wv?1:0,k:S.wv?S.wv.k:0,tot:S.wv?S.wv.tot:0,l:Math.ceil(mx(0,S.lull||0)),sr:S.sr?1:0,hh:Math.ceil(S.hh)},S.sr&&srSt(),tg4()):null,// 방장: 공격 상태 (x4) · 수색 (sd sb sx) · 겨누는 RPG (tg)
    x4:m=>{S.hx={w:cl(m.w|0,0,X4.waves.length),v:m.v?1:0,k:mx(0,m.k|0),tot:mx(0,m.tot|0),l:mx(0,+m.l||0),sr:m.sr?1:0,hh:cl(+m.hh||0,0,100),
      sd:(m.sd|0)&65535,sb:Array.isArray(m.sb)?m.sb.slice(0,16).map(v=>v|0):[],sx:m.sx?1:0,tg:Array.isArray(m.tg)?m.tg.slice(0,8).map(v=>v|0):[],rx:S.t};},// 손님 (숫자만)
    sq:(i,pid,p)=>{const R0=S.sr;if(!NGH()||S.mode!=='foot'||S.dead||!R0||R0.done||!Number.isInteger(i)||!(i>=0&&i<R0.d.length)||R0.d[i]||!Array.isArray(p)||!(dxz(p,R0.P[i])<=X4.srch.keep + 1.5)) return 0;srMark(i,pid);return 1;},// 방장: 손님이 찾았다 (q4) — 그 손님의 마지막 자리가 그 자리 keep + 1.5 m 안일 때만 · 방장이 쓰러진 뒤 (실패 카드) 늦게 온 q4 는 버림
    campG:pid=>{const r=NGH()&&G.coop.t4().find(x=>x.pid===pid);return r?camp4(r):-1;},// 시험: 그 손님이 머문 초 (방장)
    nadeT:pid=>{// 시험: 그 손님에게서 min~max m 의 소총수가 3초 전에 그 손님을 봤다고 놓고 수류탄 규칙 (머문 초 · 거리 · 간격) 을 돌림 → 던지면 1
      if(!NGH()||S.mode!=='foot'||!G.hazard||!G.hazard.nadeOK()) return 0;const r=G.coop.t4().find(x=>x.pid===pid);if(!r) return 0;
      const e=E4.find(x=>!x.P.dead&&x.k==='r'&&!x.nd&&dxz(x.P.p,r.p)>=X4.nade.min&&dxz(x.P.p,r.p)<=X4.nade.max);if(!e) return 0;
      (e.lg||(e.lg={}))[pid]=S.t - 3;e.tg=null;return nadeG(e,[r]);},
    pup:(nid,r)=>{// 손님: 방장 적의 모습 (없으면 만듦 — 착륙장 걸어서 전투 · 모으기 중에만)
      if(!S.on||S.beat!=='lz'||!S.mode) return null;let e=E4.find(x=>x.nid===nid);
      if(!e){const P=add('nk',{p:r.p.slice(),yaw:r.yaw,gun:r.gun||'ak',seed:r.seed||600,pose:r.pose||'stand'});e={P,nid,px:1,k:r.gun==='rpg7'?'rpg':'r',hp:100,tel:0,gl:0,st:'hold',fx:{t:0}};E4.push(e);}
      return e.px?e:null;},
    unpup:nid=>{const i=E4.findIndex(x=>x.px&&x.nid===nid);if(i>=0){PP.remove(E4[i].P);E4.splice(i,1);}},
    hit:(nid,dm,part)=>{const e=E4.find(x=>x.nid===nid&&!x.px);if(!e||e.P.dead||S.mode!=='foot') return 0;if(dmgE(e,dmgP(part,dm),1)) return 2;e.P.pose='hit';return 1;},// 방장: 손님이 맞힘 (G.coop.by = 그 손님)
    blast:(p,r,f)=>{const a=AR();return S.mode==='foot'&&a?blastE(p,r,typeof f==='function'?f:a.blastF):0;},// 방장: 손님 로켓 폭발 · 1.12 수류탄 · 화염병 (f = 손님이 보낸 피해 곡선)
    cuff:(nid,by,p)=>{const e=E4.find(x=>x.nid===nid&&!x.px&&!x.P.dead);if(!e||S.mode!=='foot'||!Array.isArray(p)||dxz(e.P.p,p)>3||ab(e.P.p[1] - p[1])>2) return 0;return cuff4(e);},// 1.12 방장: 손님의 수갑 (그 손님의 마지막 자리에서 3 m 안 · G.coop.by = 그 손님)
    k4:(nid,mine,cf)=>{const e=E4.find(x=>x.nid===nid&&x.px);if(e){e.kd=1;e.dK=++dK4;e.P.dead=true;e.P.pose='dead';e.P.aim=null;cf&&(e.cf=1,G.cuff&&G.cuff.on(e.P));}mine&&(S.hm=1);},// 손님: 처치 (내 것이면 표시 · 1.12 cf 수갑 = 무릎 꿇린 모습)
    dmg:m=>{D.nh=(D.nh||0) + 1;m.k?hurt(m.near?Infinity:+m.pl||0):hurt(+m.dm||0);},// 손님: 방장이 보낸 피해 (총탄 · 폭발 — × dmg 는 hurt 에서)
    z4:m=>{if(!G.hazard||!live4()||!Array.isArray(m.a)||!Array.isArray(m.b)) return;const o=Object.assign({},m.o||{},{own:'mirror'}),e=Object.assign({},env4,{hit:()=>{},live:()=>true});
      try {m.k==='nade'?G.hazard.nade(m.a.slice(0,3),m.b.slice(0,3),e,o):G.hazard.rocket(m.a.slice(0,3),m.b.slice(0,3),e,o);} catch (x){G.err('[story4] z4 ' + x);}},// 손님: 같은 폭발물 (보기만)
    onHit:(P,part,dmg)=>adFoot4().onHit(P,part,dmg),// 시험: 내 총알이 그 사람을 맞힘
 };
  function botFoot4(dt){// 봇: 겨누는 RPG > 반짝이는 저격수 > 가장 가까운 보이는 적 · 짧은 연사 · 재장전 · 탄이 모자라면 바닥 총
    const a=AR(),I=a.inp,ey=eyeMe();let b=null,bs=1e9,bd=0;
    for(const e of E4){if(e.P.dead||e.P.vis===false) continue;const c=chestP(e.P),d=V3.dist(c,ey);if(d>95) continue;const s=(e.tel>0?0:e.k==='sn'&&e.gl>0?1:e.k==='rpg'?1.5:2)*1000 + d;if(s<bs){if(los(ey,c)){bs=s;b=e;bd=d;b.av=c;}else if(s + 100<bs){const h=eyeP(e.P);if(los(ey,h)){bs=s + 100;b=e;bd=d;b.av=h;}}}}// 가슴이 보이는 적 먼저 · 머리만 보이면 뒤로
    S.bnv=b?0:(S.bnv||0) + dt;
    if(b){const c=b.av||chestP(b.P),[y,p]=yp(ey,c);me.yaw=y + (R() - .5)*.008;me.pit=p + (R() - .5)*.008;I.fire=S.t % .55<.3?1:0;I.ads=bd>14?1:0;}
    else if(S.sr&&!S.sr.done&&S.sr.bg){const[y]=yp(ey,S.sr.bg);me.yaw=y;me.pit=-.05;}// 수색: 가는 쪽을 봄
    else{const it=botDrop4();if(it){const[y,p]=yp(ey,it.p);me.yaw=y;me.pit=p;}}
    if(a.drops&&a.drops.near&&ammo4(a)<40) I.use=G.frame % 2;
    const id=a.cur,m=a.mag,pl=a.pool;
    if(id&&m===0){if(pl>0) I.rl=1;else{I.fire=0;const s=a.inv.slot,n=s.findIndex(q=>q&&q!==id&&(a.inv.mag[q]|0) + (a.inv.pool[a.W[q].cal]|0)>0);if(n>=0) I.slot=n + 1;}}
 }
  const ammo4=a=>{let n=0;const c={};for(const q of a.inv.slot) if(q){n+=a.inv.mag[q]|0;const k=a.W[q].cal;if(!c[k]){c[k]=1;n+=a.inv.pool[k]|0;}}return n;};
  function botDrop4(){const a=AR();if(!a||!a.drops||ammo4(a)>=40) return null;return a.drops.list.filter(it=>dxz(it.p,me.o)<12).sort((x,y)=>dxz(x.p,me.p) - dxz(y.p,me.p))[0]||null;}
  function botGoal4(){// 폭발물을 피함 → 나를 겨눈 RPG 옆으로 → 바닥 총 → 엄폐 자리 (S.bev: 피하는 중 = 서서 뜀)
    S.bev=1;
    if(G.hazard) for(const q of G.hazard.list()) if(q.t!=null&&q.t<2.5&&dxz(q.p,me.p)<(q.r||5) + 1){const dx=me.p[0] - q.p[0],dz=me.p[2] - q.p[2],d=H(dx,dz)||1;return[me.p[0] + dx/d*5,0,me.p[2] + dz/d*5];}
    for(const e of E4) if(!e.P.dead&&e.tel>0&&e.tp&&dxz(e.tp,me.p)<3){const dx=me.p[0] - e.P.p[0],dz=me.p[2] - e.P.p[2],d=H(dx,dz)||1,sg=me.p[0]>me.o[0]?-1:1;return[me.p[0] - dz/d*4*sg,0,me.p[2] + dx/d*4*sg];}
    if(S.sr&&!S.sr.done){const g=botNav();if(g) return g;}// 수색: 가장 가까운 남은 자리로 (서서 걸음 · 가까이 가면 저절로 수색)
    S.bev=0;const it=botDrop4();return it?it.p:me.o;
 }
  /* G2 슬라이딩 (mod_fps G1 SL 과 같은 규칙 · 같은 키): 달리다가 앉기 키를 새로 누름 → 달리기 × SL.k 에서 앉아 걷기 속도로 줄어듦 (G3: 거리 SL.d) · 방향은 시작할 때 그대로 · 벽에 막히면 멈춤 (충돌은 원래 걸음 그대로)
     다시 쓰기까지 SL.cd · 공중 · 봇 · 달리기 없는 총(M134) · 스코프 조준 중에는 없음 · 앉기 키를 먼저 누르고 달리면 그냥 앉아 걷기 · 슬라이딩 중 Space = 슬라이드 점프 (공중에서 속도 이어 감 · 상한 SL.j × 달리기 · 앉기 키를 뗄 때까지 일어섬)
     me.sl 경과 초 (0 = 아님) · slc 다시 쓰기까지 · sj 슬라이드 점프 공중 속도 [x,z] · slk 일어섬 · slR 카메라 롤 · rn 지난 프레임 달림 — Math.random 은 부르지 않음 */
  // G3 슬라이딩 규칙 (mod_fps · mod_tkwbase · mod_story3/4/5 같은 글): 어디서나 SL.d = 1.6 m · 달리기 × SL.k 로 시작해 앉아 걷기 속도 vc 로 (1 − u)² 곡선으로 줄어듦 (빠르게 튀어 나갔다 부드럽게) · 시간 T = SL.d ÷ (vc + (처음 − vc)/3) (1편 소총 ≈ .48 초) · 프레임마다 거리 곡선 slX 의 차이만큼 (프레임률 무관)
  const SL={d:1.6,k:1.25,cd:.6,j:1.1,roll:.07};
  const slT=(v0,vc)=>SL.d/(vc + (v0 - vc)/3),slX=(t,T,v0,vc)=>{const u=Math.min(1,t/T);return T*(vc*u + (v0 - vc)*(1 - (1 - u)**3)/3);},slS=(t,T,v0,vc)=>{const w=1 - Math.min(1,t/T);return vc + (v0 - vc)*w*w;};
  const slOff=()=>{if(me.sl>0){me.sl=0;me.slc=SL.cd;}me.sj=null;me.rn=0;};
  const slClr=()=>{me.sl=me.slc=me.slR=me.rn=me.slk=0;me.sj=null;me.ck0=0;};
  function slPre(dt,ck,f,s,ok,V,a,rs,cw){// 걸음 전: 시작 · 슬라이드 점프 → 이번 프레임 수평 속도 [vx,vz] (원래 걸음이면 null) · rs 달리기 · cw 앉아 걷기 속도 (총 배율 전)
    const cp=ck&&!me.ck0,mv=V?V.mv:1,air=me.j.y>0||me.j.v>0;me.ck0=ck;if(!ck) me.slk=0;me.slc=mx(0,(me.slc||0) - dt);
    if(me.sl>0&&air){const vc=cw*mv,v=mn(rs*SL.j*mv,slS(me.sl,me.slT,me.slV,vc));me.sj=[me.slD[0]*v,me.slD[1]*v];me.sl=0;me.slc=SL.cd;me.slk=1;}
    if(me.sj&&!air) me.sj=null;
    if(!ok){slOff();return null;}
    const x=sin(me.yaw)*f - cos(me.yaw)*s,z=cos(me.yaw)*f + sin(me.yaw)*s,l=H(x,z);
    if(cp&&me.rn&&!(me.sl>0)&&me.slc<=0&&!air&&f>0&&l>0&&!(V&&(V.nosprint||V.scope&&a.inp.ads))){me.sl=1e-6;me.slD=[x/l,z/l];me.slV=rs*SL.k*mv;me.slT=slT(me.slV,cw*mv);me.slB=0;G.sfx.play('splash',{gain:.35,rate:.5});}
    if(me.sl>0){const vc=cw*mv,T=me.slT,t1=mn(T,me.sl + dt),v=dt>0?(slX(t1,T,me.slV,vc) - slX(me.sl,T,me.slV,vc))/dt:0;me.slU=t1/T;return[me.slD[0]*v,me.slD[1]*v];}
    return me.sj||null;
  }
  function slPost(dt,p0,vv){// 걸음 뒤: 시간 · 2 프레임 동안 30 % 아래로 움직이면 (벽) 멈춤
    if(!(me.sl>0)) return;
    me.slB=dxz(me.p,p0)<H(vv[0],vv[1])*dt*.3?me.slB + 1:0;me.sl+=dt;
    if(me.slU>=1||me.slB>1){me.sl=0;me.slc=SL.cd;}
  }
  const slUp=(dt,yaw)=>{me.slR=(me.slR||0) + ((me.sl>0?SL.roll:0) - (me.slR||0))*mn(1,dt*8);if(me.slR<1e-4){me.slR=0;return null;}const r=me.slR,l=H(r,1);return[cos(yaw)*r/l,1/l,-sin(yaw)*r/l];};// 카메라 살짝 기울임 (mod_fps 와 같은 쪽) · 아니면 null (원래 [0,1,0])
  function stepFoot(dt){// 걸어서 전투 · 끝난 뒤 (모으기): 착륙장 길 (|x| ≤ 19.5 · z −6~44 · 수색부터는 X4.srch.clamp) · C 앉기
    const k=G.keys,p0=me.p.slice(),can=S.mode==='safe'||!S.dead&&S.bk<.6;
    let f=0,s=0,cr=false;
    if(can){f=(k.KeyW||k.ArrowUp?1:0) - (k.KeyS||k.ArrowDown?1:0);s=(k.KeyD||k.ArrowRight?1:0) - (k.KeyA||k.ArrowLeft?1:0);cr=S.mode==='foot'&&!!(k.KeyC||k.ControlLeft);
      if(S.bot){f=s=0;const g=S.mode==='foot'?botGoal4():null;cr=S.mode==='foot'&&!S.bev&&!(S.bnv>3);if(g){const dx=g[0] - me.p[0],dz=g[2] - me.p[2],d=H(dx,dz);if(d>.4){const y=Math.atan2(dx,dz) - me.yaw;f=cos(y);s=-sin(y);}}}}
    if(f||s) S.wk=1.5;
    const a=AR(),V=a&&a.bound?a.view:null,ck=cr,sv=slPre(dt,ck,f,s,S.mode==='foot'&&can&&!S.dead&&!S.bot,V,a,5.6,1.5*.55);cr=ck&&!me.slk||me.sl>0;// G2 슬라이딩 (걸어서 전투만 · 모으기 'safe' 에는 앉기도 없음)
    me.cr=(me.cr||0) + ((cr?1:0) - (me.cr||0))*mn(1,dt*8);
    const run=k.ShiftLeft&&!S.bot&&!(V&&(V.nosprint||a.inp.ads))&&f>0&&!cr;me.rn=run?1:0;
    const n=H(f,s)||1,sp=(run?5.6*(V?V.mv:1):1.5*(V?V.mv*(1 - .4*V.ads):1)*(cr?.55:1))/n,vx=sv?sv[0]:(sin(me.yaw)*f - cos(me.yaw)*s)*sp,vz=sv?sv[1]:(cos(me.yaw)*f + sin(me.yaw)*s)*sp; // G3 달리기 = 1편 (mod_fps 5.6 m/s × 총 배율)
    const m=Math.ceil(dt/.034)||1,h=dt/m,C=clampT();
    for(let i=0;i<m;i++) me.p=col([cl(me.p[0] + vx*h,-C.x,C.x),me.p[1],cl(me.p[2] + vz*h,C.z0,C.z1)],.3);
    sv&&slPost(dt,p0,sv);
    const v=dt>0?dxz(me.p,p0)/dt:0,b0=Math.floor(me.bob/PI);S.v=v;S.run=run?1:0;
    me.bob+=v*dt*4.2;me.bA+=((v>.3&&!(me.sl>0)?1:0) - me.bA)*mn(1,dt*7);
    if(Math.floor(me.bob/PI)!==b0&&me.bA>.3&&!(me.j.y>0)) sfx('click',{gain:.5,rate:.16 + R()*.05});
 }
  function hud4(dt){
    const g=ui.g;if(!g) return;
    const show=!!(S.on&&S.mode==='foot'&&!S.dead&&S.bk<.9);
    if(g._s!==show){g._s=show;g.style.display=show?'block':'none';}// 바뀔 때만 씀 (대치 장면에서는 매 프레임 아무것도 쓰지 않음)
    if(S.hintT&&S.t>S.hintT){S.hintT=0;ui.k.style.opacity=0;}
    S.red=mx(0,(S.red||0) - dt*.8);const vo=S.mode==='foot'?S.red.toFixed(2):'0';if(ui.v._o!==vo){ui.v._o=vo;ui.v.style.opacity=vo;}
    if(ui.bn&&S.bnT&&S.t>S.bnT){S.bnT=0;ui.bn.style.opacity=0;}
    if(ui.f&&S.tsT&&S.t>S.tsT){S.tsT=0;ui.f.style.opacity=0;}// 찾은 물건 알림 (수색)
    if(show){
      if(ui.o._t!==S.obj){ui.o._t=S.obj;ui.o.textContent=S.obj||'';}
      const V=S.wv,n=S.sr?'':V?`<span>북한군</span> <b>${V.k}</b> / ${V.tot}`:`<span>다음 공격까지 ${mx(0,Math.ceil(S.lull))}초</span>`;// 수색: 목표 줄에 수 (n/6)
      if(ui.n._t!==n){ui.n._t=n;ui.n.innerHTML=n;}
      const pv=S.plate,lo=pv<=10,z=pv<=0,hk=(pv + .99|0) + '|' + S.spare + '|' + S.body;
      if(ui.hp._t!==hk){ui.hp._t=hk;ui.hp.className=z?'z':lo?'a':'';
        ui.hp.innerHTML=`<i style="width:${pv.toFixed(1)}%"></i><b>${pv + .99|0}</b><u>${'<s></s>'.repeat(mx(0,S.spare))}${'<s class=e></s>'.repeat(mx(0,3 - S.spare))}</u>${z?`<em>무방비 · 피격 ${S.body}/2</em>`:'<small>방탄판</small>'}`;}
      const pa=S.pw>0?'방탄판 교체 중…':lo?(z?'무방비 — ':'') + (S.spare?'방탄판 교체 [F]':'예비 방탄판 없음'):'';
      if(ui.pa._t!==pa){ui.pa._t=pa;ui.pa.textContent=pa;ui.pa.style.display=pa?'block':'none';ui.pa.className=S.pw>0?'r':S.spare?'':'n';}
      const hh=Math.ceil(S.hh);if(ui.hl._t!==hh){ui.hl._t=hh;ui.hli.style.width=hh + '%';ui.hlt.textContent='헬기 ' + hh + '%';ui.hl.className=hh<35?'lo':'';}
      if(S.hhF){S.hhF=0;ui.hl.classList.remove('f');void ui.hl.offsetWidth;ui.hl.classList.add('f');}
      const hd=S.sr?'none':'';if(ui.hl._d!==hd){ui.hl._d=hd;ui.hl.style.display=hd;}// 수색 중에는 헬기 막대 없음 (맞지 않음)
      const R0=S.sr;let ep='',ew=0;// 수색 [E] 안내 · 진행 막대
      if(R0&&!R0.done){if(R0.a>=0){ep='수색 중…';ew=R0.t/X4.srch.hold;} else if(srNear()>=0) ep=(tch()||S.bot)&&!(S.pw>0)?'수색 중…':'[E] 수색';}
      if(ui.e._t!==ep){ui.e._t=ep;ui.es.textContent=ep;ui.e.style.display=ep?'block':'none';}
      const ewp=(cl(ew,0,1)*100).toFixed(1) + '%';if(ui.eb._w!==ewp){ui.eb._w=ewp;ui.eb.style.width=ewp;}
      const a=AR();ui.x.style.display=a&&a.bound&&a.view.ads>.5?'none':'block';
      S.hm=mx(0,(S.hm||0) - dt*3);ui.hm.style.opacity=S.hm;
   }
    // 표지: 겨누는 RPG (◆) · 반짝이는 저격수 (✦) · 남은 수색 자리 (◇ + 거리 m — 화면 밖 앞쪽이면 가장자리에)
    let j=0;
    if(show) for(const e of E4){
      if(j>=ui.mk.length) break;if(e.P.dead||!(e.tel>0||e.gl>0)) continue;
      const c=chestP(e.P),q=G.project([c[0],c[1] + .9,c[2]]);if(!q||!(q[2]>0)||q[0]<0||q[1]<0||q[0]>innerWidth||q[1]>innerHeight) continue;
      const m=ui.mk[j++],cls='s4mk' + (e.k==='sn'?' sn':'');m.className!==cls&&(m.className=cls);m._t&&(m._t='',m.textContent='');m.style.display='block';m.style.left=(q[0]|0) + 'px';m.style.top=(q[1]|0) + 'px';
   }
    if(show&&S.sr&&!S.sr.done) S.sr.P.forEach((p,i)=>{
      if(S.sr.d[i]||j>=ui.mk.length) return;
      const q=G.project([p[0],p[1] + 1.9,p[2]]);if(!q||!(q[2]>0)) return;
      const m=ui.mk[j++],t=Math.round(dxz(me.p,p)) + ' m';m.className!=='s4mk sr'&&(m.className='s4mk sr');if(m._t!==t){m._t=t;m.textContent=t;}
      m.style.display='block';m.style.left=(cl(q[0],24,innerWidth - 24)|0) + 'px';m.style.top=(cl(q[1],48,innerHeight - 12)|0) + 'px';
   });
    for(;j<ui.mk.length;j++) ui.mk[j].style.display==='none'||(ui.mk[j].style.display='none');
 }

  /* ── 대사 · 자막 ── */
  function showDl(v){ui.dl&&(ui.dl.style.opacity=v?1:0);}
  function say(l){
    D.lines++;const [w,s,a]=l,n=s.length;// D.lines: 시험용 대사 줄 수 (확장 장면에서 늘지 않아야 함)
    if(w==='*'){ui.cap.textContent=s;ui.cap.style.opacity=1;showDl(0);S.nx=S.t + 2.4 + n*.072;later(S.nx - S.t - .4,()=>ui.cap.style.opacity=0);return;}
    if(w==='#'){ui.ttl.textContent=s;ui.ttl.style.opacity=1;later(4.4,()=>ui.ttl.style.opacity=0);S.nx=S.t + .8;return;}
    const rd=w==='리옥선';// 무전 목소리: 이름 칸에 무전 표시, 글자는 지직거리는 무전 문체
    ui.dl.innerHTML=`<b style="color:${COL[w]||'#fff'}">${w}${rd?'<i class=s4r>무전</i>':''}</b>${rd?'<span class=s4q>' + s + '</span>':s}`;showDl(1);
    S.spk=who[w]||null;S.line=w;S.lineEnd=S.t + 1.3 + n*.078;S.nx=S.lineEnd + .5;
    G.voice&&G.voice.say('s4:' + (S.i - 1),s,S,rd);// 녹음된 목소리 (mod_voice): 있으면 lineEnd · nx 를 목소리 끝(+.25 초)까지 늘림 · 무전이면 무전 소리로
    if(rd){G.sfx.play('click',{gain:.7,rate:1.5});radioFx(.18,.12);}
    if(a) act(a);
 }
  const idx=b=>SC.findIndex(l=>l[0]==='@'&&l[1]===b);
  const GT={
    landed:()=>RS().heli>=.999||S.t - S.gt>25,
    arrived:()=>S.arr||W.ko&&!W.ko.wp&&!W.ko.dp&&dxz(W.ko.p,K().meet)<.6&&S.t - S.gt>1.5||S.t - S.gt>40,
 };
  function run(dt){
    S.t+=dt;
    for(let i=wait.length - 1;i>=0;i--) if(S.t>=wait[i][0]){const f=wait[i][1];wait.splice(i,1);f();}
    for(let guard=0;S.on&&S.i<SC.length&&guard<50;guard++){
      if(S.i===XI&&EXT()&&S.xs!==2){if(!S.xs&&S.t>=S.nx) lzEnter(null,0);NGG()&&S.xs===1&&S.mode==='foot'&&!S.dead&&G.coop.gate(4,S.i)&&lzWin();break;}// 온라인 손님: 방장이 착륙장을 끝내면 나도 끝 (적은 방장 — 스토리 4 전투)// 1.06: '!quiet' 뒤 착륙장 방어 — 이기면 S.xs=2 로 놓아 줌
      const l=SC[S.i];
      if(l[0]==='?'){if(S.g!==l[1]){S.g=l[1];S.gt=S.t;}if(!(NGG()?G.coop.gate(4,S.i):GT[l[1]]())) break;S.g=null;S.i++;continue;}// 온라인 손님: 방장이 지난 관문
      if(S.t<S.nx) break;
      if(NGG()&&!G.coop.gate(4,S.i)) break;// 온라인 손님: 방장이 이미 지난 줄까지만
      S.i++;
      if(l[0]==='@'){S.beat=l[1];continue;}
      if(l[0]==='!'){if(l[2]>.5) showDl(0),S.spk=null;act(l[1]);if(S.beat!=='end') S.nx=S.t + l[2];continue;}
      say(l);
   }
 }
  function go(b,o){// 테스트 훅 · 재시작 · 이어하기: 해당 장면 상태로 정확히 점프 (확장 장면 lz 는 붙잡는 자리 XI 로 — idx() 를 쓰지 않음 · ?ext=0 이면 처음)
    let n=BEATS.indexOf(b);if(n<0||XBEATS.includes(b)&&!EXT()) n=0,b='intro';
    init4();if(S.cut) cut(0);
    xReset();S.hf=0;G.hazard&&G.hazard.owner('s4');
    if(b==='end'){stage(4);S.cm='fp';S.beat='end';S.xs=2;armsOn();end();return;}
    if(b==='lz'){stage(4);S.cm='fp';S.bk=S.bkT=0;S.ct=0;stageFp();S.fixF=0;lzEnter(o&&o.cp&&typeof o.cp==='object'&&!Array.isArray(o.cp)?o.cp:null,1);return;}// 대치가 끝난 상태: 분대 · 고혁명 · 승무원 · 착륙한 헬기
    stage(n);S.beat=b;S.i=idx(b);S.nx=0;S.cm=n?'fp':'est';S.bk=S.bkT=n?0:1;S.ct=0;
    if(n) stageFp(),S.fixF=0;
    if(n===1) S.hT=.3;
    armsOn();
 }
  function init4(){// 공통 시작 상태
    const ov=$('ov');ov&&(ov.style.display='none');
    ui.dl=$('dl');ui.cap=$('cap');ui.ttl=$('ttl');ui.bk=$('bk');ui.end=$('end');ui.sk=$('sk');
    for(const e of [ui.cap,ui.ttl]) e&&(e.style.opacity=0);
    ui.end&&(ui.end.style.display='none');ui.t.style.opacity=0;ui.h.style.opacity=0;
    G.cabin&&(G.cabin.on=false);G.village&&(G.village.on=false);G.palace&&(G.palace.on=false);G.ruins&&(G.ruins.on=true);
    S.on=1;S.t=0;S.dr=null;S.lineEnd=0;S.spk=null;S.line='';S.mv=0;S.wk=0;S.bkR=2;S.g=null;S.rb=0;S.radio=0;S.gunT=3;wait.length=0;showDl(0);
    const u=U(),az=Math.atan2(u[0],u[2])*180/PI + 48;// 낮은 해: 헬기 쪽 비스듬히 뒤
    S.env=Object.assign({fogDen:1/1100},RU().ENV,{sunEl:9,sunAz:az,cloud:.95,haze:.85,cloudBase:900,cloudTop:2800,indoor:0,exposure:1.34});// 회색 새벽 · 얼굴이 읽히는 노출
    G.setEnv(S.env);
    G.sfx.init();G.sfx.loop('wind',1,{gain:.35,rate:.55});G.sfx.music('calm');
 }
  function start(o){// o = {beat, d} (이어하기 · CONTRACT v9): RESUME 장면이면 그 체크포인트부터 · 아니면 처음 (또는 ?scene=)
    if(o&&RESUME.includes(o.beat)&&EXT()&&o.d&&typeof o.d==='object'&&!Array.isArray(o.d)){S.st=1;go(o.beat,{cp:o.d});return;}
    const sc=!S.st&&G.params.get('story')==='4'&&G.params.get('scene');S.st=1;go(sc||'intro');
 }
  function stop(){
    if(S.cut) cut(0);
    xReset();
    S.on=0;showDl(0);wait.length=0;G.people.fp.on=0;G.people.fp.kind='rok';G.people.fp.aim=0;
    G.ruins&&(G.ruins.on=false);ui.bk&&(ui.bk.style.opacity=0);ui.t&&(ui.t.style.opacity=0);ui.h&&(ui.h.style.opacity=0);
    for(const l of ['wind','engine','sea','missile']) G.sfx.loop(l,0);
    const a=AR();if(a&&a.bound){a.bot=false;a.unbind();}
 }
  function update(dt){
    if(!S.on) return;
    try {
      // 점프 (Space): 1인칭 자유 조작 중 (봇 · 집무실 컷 · 어두워짐 · 끝 아님) — 그동안 Space 는 빨리 감기 · 건너뛰기가 아님 (그때 건너뛰기 · 빨리 감기는 Tab)
      const ok=free()&&!S.bot&&!S.dead;me.jo=PP.hop(me.j,dt,ok,null,()=>G.sfx.play('click',{gain:.7,rate:.14 + R()*.03}));
      const sl=(G.keys.Space&&!ok||G.keys.Tab)&&S.beat!=='end'&&!S.mode?4:1,sd=dt*(NG()?G.coop.sk(sl,4):sl);// 온라인 손님 = 방장 시계에 맞춤// Space · Tab: 빨리 감기 (착륙장 전투 · 모으기 중에는 없음)
      run(sd);npc(sd);
      if(S.cm==='fp'&&S.bk<.6&&S.mode) stepFoot(dt);else {slOff();if(S.cm==='fp'&&S.bk<.6) stepMe(dt);else S.v=S.run=0;}// G2: 슬라이딩은 stepFoot 에서만
      armsStep(dt);lzStep(dt);
      camera(dt);dress(sd);hud4(dt);
      ui.sk&&(ui.sk.style.display=S.beat!=='end'&&!S.mode&&!NGG()?'block':'none');// 온라인: 건너뛰기는 방장만
   } catch (e){G.err('[story4] ' + (e.stack||e));}
 }
  const NG=()=>!!(G.coop&&G.coop.play),NGG=()=>NG()&&!G.coop.host,NGH=()=>NG()&&G.coop.host;// 온라인 (방 · 손님) — 혼자 할 때는 원래 길 그대로
  const api=G.story4={S,go,start,stop,me,SC,BEATS,XBEATS,RESUME,XI,X4,D,E:E4,AL:AL4,W,retry,xwin,swin,kill:()=>{if(S.mode!=='foot') return 0;S.q=[];let n=0;for(const e of E4) if(!e.P.dead) n+=dmgE(e,999,0);return n;},hurt:(d,b)=>hurt(d,b),heli:{box:heliBox,in:inHeli,hit:d=>heliHit(d)},get on(){return !!S.on;},get bot(){return !!S.bot;},set bot(v){S.bot=!!v;}};
  api.net=Object.assign({},net4,{fail:h=>{if(S.mode!=='foot'||S.dead&&!S.dn) return;S.dn=0;S.dead=0;S.hf=1;die(h?1:0);},clock:t=>{S.t=+t||S.t;},body:()=>({p:me.p,yaw:me.yaw,pit:me.pit,jy:me.j.y||0,mv:S.v||0,run:S.run&&!(me.cr>.5)||me.sl>0?1:0,cr:me.cr||0,dead:S.dead?1:0})});// 온라인 (mod_coop 스토리 4 블록): 내 병사 · 늦게 온 손님 시계 · 적 (net4)
  G.register('story4',{
    init(){
      G.css(`#s4t,#s4h{position:absolute}
#s4t{inset:0;display:grid;place-content:center;text-align:center;color:#ebe4d8;opacity:0;transition:opacity 1.4s}
#s4t small{font:400 max(11px,1.9vh) system-ui;letter-spacing:.55em;color:#a9a196}#s4t b{display:block;font:800 6.4vh system-ui;letter-spacing:.14em;margin:.4em 0;color:#fff}
#s4h{left:5vw;top:17vh;font:400 max(11px,1.6vh) system-ui;color:#c8d0d8;text-shadow:0 1px 4px #000;opacity:0;transition:opacity 1s}
#dl .s4r{display:inline-block;margin-left:.6em;padding:0 .45em;font:700 .8em system-ui;font-style:normal;letter-spacing:.1em;color:#0b0f14;background:#ff8b7acc;border-radius:3px;vertical-align:.1em}
#dl .s4q{color:#ffe2db;letter-spacing:.02em;text-shadow:0 0 6px #ff8b7a55}`);
      // 1.06 착륙장 방어 HUD (스토리 5 걸어서 전투와 같은 모양 · 이름은 s4*) — #s4h(조작 안내)는 터치에서 숨으므로 따로 #s4g
      G.css(`#s4g,#s4k,#s4v,#s4d,.s4mk{position:absolute;pointer-events:none}
#s4g{inset:0;display:none;color:#fff;font-family:system-ui,sans-serif;text-shadow:0 1px 3px #000c}
#s4k{left:5vw;top:17vh;max-width:min(560px,70vw);font:400 max(11px,1.6vh)/1.5 system-ui;color:#c8d0d8;text-shadow:0 1px 4px #000;opacity:0;transition:opacity 1s}
#s4o{position:absolute;left:5vw;top:13vh;font:600 max(13px,2.1vh) system-ui;letter-spacing:.06em;color:#f2e6c4;text-shadow:0 1px 5px #000}
#s4n{position:absolute;left:50%;top:3vh;transform:translateX(-50%);font:600 max(13px,1.9vh) system-ui;letter-spacing:.08em;white-space:nowrap}#s4n span{color:#cdd6e0;font-weight:400}#s4n b{font-size:1.35em}
#s4bn{position:absolute;left:50%;top:21vh;transform:translateX(-50%);font:800 max(22px,4.4vh) system-ui;letter-spacing:.3em;color:#fff;text-shadow:0 2px 10px #000;white-space:nowrap;opacity:0;transition:opacity .8s}
#s4hp,#s4hl{position:absolute;bottom:6vh;width:150px;height:8px;background:#0008;border-radius:4px;box-shadow:0 0 0 1px #fff4}#s4hp{left:4vw}#s4hl{right:4vw;bottom:auto;top:13vh}
#s4hp i,#s4hl i{position:absolute;inset:0 auto 0 0;border-radius:4px}#s4hp i{background:linear-gradient(90deg,#aab3bb,#fff)}#s4hl i{background:linear-gradient(90deg,#8fd0ff,#e8f4ff)}
#s4hl span{position:absolute;bottom:12px;right:0;font:600 15px system-ui;letter-spacing:.12em;white-space:nowrap}#s4hl.lo i{background:linear-gradient(90deg,#ff5a3a,#ffb46e)}#s4hl.lo span{color:#ff8a6a}
#s4hl.f{animation:s4f .45s}@keyframes s4f{0%{box-shadow:0 0 0 3px #ff5a3a,0 0 18px #ff5a3a}}
#s4hp b{position:absolute;bottom:12px;left:0;font-size:30px}#s4hp small{position:absolute;top:13px;left:0;font-size:12px;letter-spacing:.3em;color:#ccd}
#s4hp u{position:absolute;bottom:14px;right:0;display:flex;gap:5px}#s4hp s{width:12px;height:16px;border:2px solid #fff;border-radius:2px 2px 6px 6px;background:#fffc}#s4hp s.e{background:0;opacity:.3}
#s4hp.a i{background:#fb3}#s4hp.a b{color:#fb3}#s4hp.z{box-shadow:0 0 0 2px #fff;animation:s4pu .5s infinite alternate}#s4hp em{position:absolute;top:13px;left:0;white-space:nowrap;font:700 15px system-ui;letter-spacing:.1em;font-style:normal}
#s4a{position:absolute;left:50%;top:30%;transform:translateX(-50%);padding:.3em 1em;border:2px solid #fb3;border-radius:6px;background:#000a;color:#fb3;font:700 24px system-ui;letter-spacing:.12em;white-space:nowrap;display:none;animation:s4pu .45s infinite alternate}#s4a.n{border-color:#fff;color:#fff}#s4a.r{animation:none;border-color:#fff8;color:#fff}@keyframes s4pu{to{opacity:.55}}
#s4x{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#fffc;box-shadow:0 0 2px #000}
#s4hm{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px;border:2px solid #fff;border-width:0 2px;transform:rotate(45deg);opacity:0;clip-path:polygon(0 0,35% 0,35% 100%,0 100%,0 0,100% 0,100% 100%,65% 100%,65% 0)}
.s4mk{display:none;transform:translate(-50%,-100%);font:700 22px/1 system-ui;color:#ff4a3a;text-shadow:0 0 3px #000,0 1px 3px #000;animation:s4bl .3s steps(2) infinite}.s4mk:after{content:'\\25C6'}.s4mk.sn{color:#fff4c0}.s4mk.sn:after{content:'\\2726'}@keyframes s4bl{50%{opacity:.35}}
.s4mk.sr{animation:none;color:#fff;font:600 13px/1.15 system-ui;text-align:center;white-space:nowrap}.s4mk.sr:after{content:none}.s4mk.sr:before{content:'\\25C7';display:block;font:700 22px/1 system-ui}
#s4e{position:absolute;left:50%;top:55%;transform:translateX(-50%);padding:.35em 1.1em .45em;font:600 max(13px,2.1vh) system-ui;letter-spacing:.08em;color:#fff;background:#000b;border:1px solid #fff5;border-radius:4px;white-space:nowrap;overflow:hidden;display:none}#s4e i{position:absolute;left:0;bottom:0;height:3px;width:0;background:#f2e6c4}
#s4f{position:absolute;left:50%;top:40%;transform:translateX(-50%);font:700 max(15px,2.4vh) system-ui;letter-spacing:.1em;color:#ffe9a8;text-shadow:0 1px 5px #000;white-space:nowrap;opacity:0;transition:opacity .4s}
#s4v{inset:0;opacity:0;background:radial-gradient(#a0000000 40%,#a0000044 70%,#7a0000c0)}
#s4d{inset:0;display:none;place-content:center;justify-items:center;background:radial-gradient(#0006,#000d);pointer-events:auto;color:#fff;font-family:system-ui}#s4d b{font-size:clamp(44px,8vw,100px);letter-spacing:.4em;margin-right:-.4em}#s4d small{font-size:16px;color:#bbb}#s4d button.t{font-size:15px;padding:.4em 1.6em;margin-top:1.6em;background:#0000;color:#ddd;border:1px solid #fff6;box-shadow:none}#s4d button{margin:1.2em 0 .6em;padding:.35em 2.4em;font:800 clamp(22px,3vw,40px) system-ui;letter-spacing:.4em;color:#111;background:#fff;border:0;border-radius:8px;cursor:pointer}`);
      ui.t=G.el('div',{id:'s4t',innerHTML:'<small>스토리 4</small><b>폐허가 된 서강 : 고혁명의 배신</b><small>대한민국편</small>'});
      ui.h=G.el('div',{id:'s4h'});for(const t of ['WASD 이동 · 마우스 둘러보기 · 오른쪽 클릭 조준 · Space 점프 · Tab 건너뛰기','Shift 달리기 · E 줍기 · R 재장전 · T 스코프 · B 사격 모드 · 1–4 무기 · 휠 무기 교체']) G.el('div',{textContent:t},ui.h);// 둘째 줄: 무기 (쏘기는 없음 — 이 이야기에서는 쏠 수 없다)
      if(G.params.has('nohud')) ui.h.style.visibility='hidden';
      ui.v=G.el('div',{id:'s4v'});ui.k=G.el('div',{id:'s4k'});
      ui.g=G.el('div',{id:'s4g',innerHTML:'<div id=s4o></div><div id=s4n></div><div id=s4bn></div><div id=s4x></div><div id=s4hm></div><div id=s4hp></div><div id=s4a></div><div id=s4hl><i></i><span></span></div><div id=s4e><span></span><i></i></div><div id=s4f></div>'});// s4e 수색 [E] 안내 · 진행 · s4f 찾은 물건 알림
      for(const [k,id] of [['o','s4o'],['n','s4n'],['bn','s4bn'],['x','s4x'],['hm','s4hm'],['hp','s4hp'],['pa','s4a'],['hl','s4hl'],['e','s4e'],['f','s4f']]) ui[k]=ui.g.querySelector('#' + id);
      ui.hli=ui.hl.querySelector('i');ui.hlt=ui.hl.querySelector('span');ui.es=ui.e.querySelector('span');ui.eb=ui.e.querySelector('i');
      ui.mk=[0,1,2,3,4,5,6,7].map(()=>G.el('div',{className:'s4mk'}));// RPG ◆ · 저격수 ✦ · 수색 자리 ◇ (6)
      ui.d=G.el('div',{id:'s4d',innerHTML:'<b>전사</b><small>김민철 하사가 쓰러졌다</small><button>다시 하기</button><small>Enter</small><button class=t>처음 화면</button>'});// 'dn'(난이도 낮추기)은 G.story.dhelp 가 다시 하기 뒤에 넣음
      ui.d.querySelector('button').onclick=()=>{retry();G.canvas.requestPointerLock&&G.canvas.requestPointerLock();};
      ui.d.querySelector('.t').onclick=()=>{ui.d.style.display='none';G.story&&G.story.title?G.story.title():(stop(),location.reload());};
      addEventListener('keydown',e=>{if(e.code==='Enter'&&S.on&&S.dead&&ui.d.style.display==='grid'){e.preventDefault();retry();}});
      if(G.params.has('nohud')) for(const k of ['g','k']) ui[k].style.visibility='hidden';
      G.canvas.addEventListener('click',()=>{S.on&&S.beat!=='end'&&!S.dead&&G.canvas.requestPointerLock&&G.canvas.requestPointerLock();});
      // 오른쪽 버튼 조준은 G.arms 가 처리한다 (예전 me.aimT 리스너 제거 — 조준 허용은 adapter.allow)
      addEventListener('contextmenu',e=>S.on&&e.preventDefault());
      addEventListener('mousemove',e=>{
        if(!S.on||S.cm!=='fp'||S.dead||!(document.pointerLockElement===G.canvas||e.buttons)) return;
        const a=AR(),k=.0022*(a&&a.bound?a.view.sens:1 - .5*me.aim);me.yaw-=e.movementX*k;me.pit=cl(me.pit - e.movementY*k,-1.3,1.3);S.mv=2.5;
        me.sw[0]=cl(me.sw[0] - e.movementX*.002,-.3,.3);me.sw[1]=cl(me.sw[1] + e.movementY*.002,-.3,.3);
     });
      const sk=$('sk');sk&&sk.addEventListener('click',()=>{if(S.on){S.nx=mn(S.nx,S.t);S.lineEnd=S.t;}});
   },
    update
 },'story');
  G.mode==='story'&&G.order.unshift(G.order.pop());// update 를 앞으로: 인물 · 폐허보다 먼저
}
