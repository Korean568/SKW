'use strict';
/* STORY 2 — 북한 마을 : 5일전으로 (조선민주주의인민공화국편) · 흐름 · 1인칭 보행 · 선택 · 엔딩 */
{
  const PP=G.people,sin=Math.sin,cos=Math.cos,PI=Math.PI,H=Math.hypot,cl=G.clamp,R=Math.random,mn=Math.min,ab=Math.abs;
  const BEATS=['square','gather','house','search','found','drag','choice','refuse','execute','burn','end'];
  const XBEATS=['gather'];// 1.06 확장 장면 (CONTRACT v9 — ?ext=0 이면 없음 · verify_campaign 이 BEATS 에서 뺌)
  const LV={square:0,gather:0,house:1,search:2,found:3,drag:4,choice:5,refuse:6,execute:7,burn:8,end:9};// 장면 → stage() 번호 (1.05 의 BEATS 순서 그대로 · gather = square 배치)
  const lv=b=>Object.prototype.hasOwnProperty.call(LV,b)?LV[b]:-1;
  const EXT=()=>G.params.get('ext')!=='0';// 1.06 확장 스위치 (?ext=0 = 1.05 흐름 그대로)
  const RESUME=['gather','house','search','drag'];// 체크포인트 · 이어하기 장면 (컷신 · 대사 줄로는 이어 하지 않음)
  const LAST='남은 배반자들도 다 처리하라우. 마을도 싹다 불태우고.';
  // 대본: [화자,대사,연출?] / '*' 해설 / '#' 장면 제목(괄호 지문) / '!' 연출,대기초 / '?' 조작 관문 / '@' 장면 / '>' 분기
  const SC=[
    ['@','square'],['!','card',4.4],['!','fade',1.6],['#','전쟁이 시작하기 5일 전'],
    ['*','리충성이 국무위원장이 되자마자, 그의 누나 리옥선은 한국과 내통하거나 스파이이거나 무고한데 의심받는 시민들을 처형한다. 당신은 여기서 북한 군인 ‘동무’이다.'],
    ['!','fp',1.4],
    ['리옥선','모든 가주들을 끌어내라우.','haul'],
    ['고혁명','예 알겠습니다 리옥선 동지.'],
    ['고혁명','동무. 저 집에 있는 사람 끌어내라우. 난 이집을 맡겠소.','point'],// (어떤 집을 가르키며) = 연출
    ['!','koB',.2],['동무','예!'],
    ['@','house'],['!','play',0],['?','door'],['!','',.8],
    ['@','search'],['?','search'],
    ['동무','이 집은 빈 것 같습네다.'],// (집을 수색하며) = 조작
    ['고혁명','그럼 나와 함께 이 집을 수색하라우.'],['?','withko'],
    ['@','found'],['!','reveal',.7],['동무','여기 사람 한명있습네다!'],
    ['@','drag'],['?','grab'],['?','wall'],['!','atwall',3.4],
    ['@','choice'],['리옥선','처형하라우.'],['!','choose',0],['?','choice'],['>',()=>S.choice],
    ['@','refuse'],['!','lower',1.4],['리옥선','그럼 배반자와 함께 죽으시오.'],['!','draw',1.8],['!','shotMe',2.6],['리옥선',LAST],['>','burn'],
    ['@','execute'],['!','raise',2.8],['!','shot',3.2],['!','back',1.8],['리옥선',LAST],
    ['@','burn'],['!','burn',14],
    ['@','end'],['!','end',0],
  ];
  const COL={'리옥선':'#ff8b7a','고혁명':'#ffc27a','동무':'#c9d89a'},who={'리옥선':'ok','고혁명':'ko'};
  const S={on:0,beat:'',line:-1,choice:null,sc:0,t:0,i:0,nx:0,cm:'fp',g:null,f:{},walk:0,fix:null,fixF:0,mv:0,spk:null,lineEnd:0,bk:0,bkT:0,bkR:2,ind:0,fireT:0,drag:0,lock:0};
  const me={p:[0,0,0],yaw:0,pit:0,bob:0,bA:0,kick:0,aim:0,aimT:0,st:0,sw:[0,0],j:{},jo:0};// j 점프 상태 (G.people.hop) · jo 카메라 높이 보정
  const W={crowd:[],guards:[],pairs:[]},wait=[],ui={};
  const later=(s,f)=>wait.push([S.t + s,f]);
  const L=(p,rgb,I,r)=>G.addLight(p,rgb,I*4,r,2*Math.max(G.dt,1e-3));// 한 프레임 점광
  const $=id=>document.getElementById(id);

  /* ── 마을 계약 (없으면 대체값: 광장 둘레 6채) ── */
  const FK=(()=>{
    const houses=[],P=(a,r,y=0)=>[sin(a)*r,y,cos(a)*r];
    for(let i=0;i<6;i++){const a=i/6*2*PI + .5;houses.push({door:P(a,14),yaw:a + PI,inside:P(a,16.5),rooms:[P(a,16.5),P(a + .1,18)],hide:[...P(a - .08,18.4),a + PI]});}
    const ring=(n,r,o)=>Array.from({length:n},(_,i)=>{const a=i/n*2*PI + o;return[...P(a,r),a + PI];});
    return{start:[5,0,-7,-.5],ko:[6.2,0,-6.2,-.6],officer:[-1,0,7,PI],wall:[-9,0,2,-PI/2],line:[-3,0,2,-PI/2],houses,A:1,B:2,
      crowd:ring(10,4,.2),guards:ring(6,7.5,.5),fires:houses.flatMap(h=>[[h.inside[0],4,h.inside[2]],[h.door[0],3,h.door[2]]])};
 })();
  const VL=()=>G.village||{};
  const K=()=>{const k=VL().K;return k&&k.houses&&k.houses.length&&k.start?k:FK;};
  function vc(f,...a){const v=VL();try {return typeof v[f]==='function'?v[f](...a):undefined;} catch (e){G.err('[story2] village.' + f + ' ' + e);}}
  const gnd=(x,z)=>{const y=vc('ground',x,z);return Number.isFinite(y)?y:0;};
  const col=(p,r)=>{const q=vc('collide',p,r);return q&&Number.isFinite(q[0])&&Number.isFinite(q[1])?[q[0],q[1],q[2]]:[p[0],gnd(p[0],p[2]),p[2]];};
  const hs=i=>K().houses[i]||K().houses[0];
  const iA=()=>{const k=K();return (k.A|0) % k.houses.length;};
  const iB=()=>{const k=K(),n=k.houses.length,b=(k.B|0) % n;return b===iA()?(b + 1) % n:b;};
  const fw=y=>[sin(y),0,cos(y)];
  const dxz=(a,b)=>H(a[0] - b[0],a[2] - b[2]);
  const yawTo=(a,b)=>Math.atan2(b[0] - a[0],b[2] - a[2]);
  const wrap=a=>Math.atan2(sin(a),cos(a));
  const out=(h,d)=>[h.door[0] + sin(h.yaw)*d,h.door[1],h.door[2] + cos(h.yaw)*d];// 문 앞(밖) d m · 음수 = 안
  const rooms=h=>h.rooms&&h.rooms.length?h.rooms:[h.inside];
  const tour=h=>rooms(h).flatMap(r=>[h.inside,r]);// 방마다 본채를 거쳐 감 (봇)
  const inside=p=>{const i=vc('inside',p);if(Number.isInteger(i)) return i;const k=K();return k.houses.findIndex(h=>dxz(p,h.inside)<3);};
  const at=(q,dy=0)=>[q[0],gnd(q[0],q[2]) + dy,q[2]];
  const doors=()=>{const s=VL().S;return s&&s.doors;};
  function door(i,anim){const d=doors();if(d&&d[i]) return;if(anim&&VL().breakDoor) vc('breakDoor',i);else if(d) d[i]=1;}
  const line=()=>{// 처형 장소: u = 사수→벽 방향, v = 옆
    const k=K(),w=k.wall,l=k.line,u=[w[0] - l[0],0,w[2] - l[2]],n=H(u[0],u[2])||1;u[0]/=n;u[2]/=n;
    return{w,l,u,v:[u[2],0,-u[0]],y:Math.atan2(u[0],u[2])};
 };
  const off=(p,u,a,v,b)=>[p[0] + u[0]*a + v[0]*b,0,p[2] + u[2]*a + v[2]*b];
  /* ── 1.08 온라인 (CONTRACT v10): 방장 = 대본 · 인물 · 모으기/수색/끌기 판정 · 선택 · 실패/다시 하기 · 손님 = 자기 병사 + 같은 대본(방장이 지난 줄까지)
       인물 · 문은 방장 사진으로 (mod_coop) · 손님의 [E] 는 방장에게 부탁 (G.coop.a2) — 혼자 할 때는 NG() 가 false → 모든 갈림길이 원래 식 그대로 ── */
  const NG=()=>!!(G.coop&&G.coop.play),NGG=()=>NG()&&!G.coop.host,NGH=()=>NG()&&G.coop.host;
  const myId=()=>NGG()?G.coop.pid|0:0;
  const a2=m=>{try {G.coop.a2(m);} catch (e){G.err('[story2] a2 ' + e);}};
  // 1.08 온라인: 숨어 있던 사람을 끄는 사람 X.dw (-1 없음 · 0 방장/혼자 · k 손님) — 처형장까지 데려온 사람이 처형/거절을 고름 (혼자 = 언제나 0 → 1.06 그대로)
  const DW=()=>X.dw==null?-1:X.dw|0,drg=()=>!!S.drag||DW()>0||NGG()&&DW()===0;// 손님 화면: 방장(0)이 끌어도 끄는 중
  function dPos(){const w=DW();if(w>0){const o=NG()&&G.coop.who(w);return o?o.p:null;}return me.p;}// 끄는 사람 자리 (손님 = 방장이 받은 자리)
  const chooser=()=>NG()&&DW()>0?DW():0;
  function cUI(){if(S.g==='choice'&&ui.c){const m=chooser()===myId()&&!S.choice&&!X.chs;ui.c.style.display=m?'flex':'none';}}
  function dragStart(by){by|=0;const V=W.vic;if(!V) return;X.dw=by;V.pose='drag';V.look=null;// by = 끄는 사람 (0 = 나 · 온라인 손님은 방장이 받은 부탁)
    if(!by){S.drag=1;S.pr=1;S.fix=null;G.sfx.play('hit',{gain:.15,rate:.4});}
    XON()&&(S.g==='grab'||!X.dg)&&xgrab0();}
  function mine(q,y){// 손님 자리: 방장 자리 뒤로 3명씩 줄지어 (1.3 m · 옆 1.1 m) — 방장 · 혼자는 그대로
    const k=myId();if(!k) return q;
    const row=1 + ((k - 1)/3|0),c=(k - 1) % 3 - 1,f=fw(y),r=[f[2],0,-f[0]],b=1.3*row,s=1.1*c;
    const p=col([q[0] - f[0]*b + r[0]*s,q[1]||0,q[2] - f[2]*b + r[2]*s],.3);return [p[0],p[1],p[2],q[3]];
 }

  /* ── 무기 (G.arms 어댑터 §3.2): 방아쇠는 언제나 안전 (Q2) · 대본 인물은 맞지 않음 · 붙잡은 뒤로는 대본의 AKM (Q3/R8) ── */
  const AR=()=>G.arms&&G.arms.bind?G.arms:null;
  const DROP2={akm:40,k7:6,rpg7:4,m134:3,k14:4,k2:3,k2c1:3,k2c:3,k2a:3,m16:3,aug:3};// Q7: 북한 마을이라 AKM 위주
  const shoot=()=>!!(XON()&&S.on&&!S.dead&&(NGG()?X.rn&&X.rn.P&&!X.rn.P.dead:X.run&&!X.run.P.dead));// 1.08: 도망자가 달아나는 동안만 쏠 수 있음
  const free=()=>!!(S.on&&S.cm==='fp'&&S.walk&&S.bk<.5&&S.g!=='choice'&&!S.drag&&!S.lock&&(!S.pr||shoot())&&G.people.fp.on&&!S.dead&&!(X.frz>0));// 1.06: 실패 카드 · 수색 중(1초)에는 아님
  const fwd3=()=>[sin(me.yaw)*Math.cos(me.pit),sin(me.pit),cos(me.yaw)*Math.cos(me.pit)];
  function adapter(){
    const PS={};// 1.12 갈고리 상태
    return{story:2,hits:'enemy',hud:'lite',onHit:hitRun,onBlast:blast2,hurtSelf:()=>{},// 1.12: 수류탄 · 화염병은 도주자만 · 스토리 2 의 나는 다치지 않음 (그대로)
      eye:()=>[me.p[0],me.p[1] + 1.62 + (me.j.y||0),me.p[2]],fwd:fwd3,// 점프 중이면 올라간 눈
      solid:(o,d,m)=>{const t=vc('ray',o,d,m);return Number.isFinite(t)?t:m;},
      ground:(x,z,y)=>col([x,y||0,z],.01)[1],collide:(p,r)=>col(p,r),
      me:()=>({p:me.p,yaw:me.yaw,pit:me.pit,mv:S.v||0,cr:0,run:S.run||0,air:me.j.y>0?1:0}),
      recoil:(dp,dy)=>{me.pit=cl(me.pit + dp,-1.3,1.3);me.yaw+=dy;},
      allow:()=>{const f=free()?1:0,k=f&&shoot()?1:0;return{free:f,fire:k,ads:f,sw:f,use:f,rl:f,safe:k?0:1,util:k};},// 쏘기는 언제나 막힘 → 딸깍 + '지금은 쏠 수 없다' · 1.12 4번 칸(수류탄 · 화염병 · 갈고리 · 수갑)도 도주자가 달아나는 동안만
      onCuff:cuff2,// 1.12 수갑 = [E] 붙잡기와 같은 길
      pull:(q,dt)=>{if(!free()||!G.cuff) return -1;me.j&&(me.j.v=0);return G.cuff.pull(PS,q,dt,()=>me.p,(dx,dz)=>{me.p=col([me.p[0] + dx,me.p[1],me.p[2] + dz],.3);});},// 1.12 갈고리: 마을 충돌 그대로
      busyE:()=>!!S.itE,// 이야기의 E (문 · 끌기) 가 이긴다 (R6)
      people:()=>PP.list.map(P=>P.p.slice())};
 }
  function drops2(){// 바닥 총 §4.4: 집 A 1 · 집 B 1 (숨은 곳 1.6 m 밖) · 걷는 길 옆 2 — 인물 · 문턱 · 처형장 · 이동 경로 제외
    const a=AR();if(!a||!a.drops) return;
    const k=K(),hA=hs(iA()),hB=hs(iB()),x=line(),hd=hB.hide||hB.inside,jit=q=>[q[0] + (R() - .5)*1.2,0,q[2] + (R() - .5)*1.2];
    const pts=(h,i,f)=>{const c=[];for(const r of rooms(h)) for(let j=0;j<10;j++){const q=jit(r);if(inside(q)===i&&(!f||f(q))) c.push([q[0],col(q,.01)[1],q[2]]);}return c;};
    const cA=pts(hA,iA()),cB=pts(hB,iB(),q=>dxz(q,hd)>=1.6),cR=[];
    for(const [s0,s1] of [[k.start,out(hA,1)],[out(hA,1.4),out(hB,1.4)]]){
      const d=[s1[0] - s0[0],s1[2] - s0[2]],n=H(d[0],d[1])||1,v=[d[1]/n,-d[0]/n];
      for(let t=.1;t<.95;t+=.08) for(const sd of [-1,1]){const r=sd*(1 + R()*1.5),q=[s0[0] + d[0]*t + v[0]*r,0,s0[2] + d[1]*t + v[1]*r];if(inside(q)===-1) cR.push([q[0],col(q,.01)[1],q[2]]);}
   }
    const away=[[k.officer[0],0,k.officer[2],6],...k.crowd.map(q=>[q[0],0,q[2],2]),...k.guards.map(q=>[q[0],0,q[2],2]),[x.l[0],0,x.l[2],5],[x.w[0],0,x.w[2],5],
      ...k.houses.flatMap(h=>[out(h,1.2),out(h,-1.2)]).map(q=>[q[0],0,q[2],1.2]),[hd[0],0,hd[2],2.4]];
    for(const P of PP.list) away.push([P.p[0],0,P.p[2],P===W.vic?2.4:1.2]);// 대본 인물 아래에는 놓지 않는다 (숨은 사람 포함)
    if(XON()){for(const h of [hA,hB]) for(const s of h.spots||[]) away.push([s.p[0],0,s.p[2],1]);for(const d of XV) d.home&&away.push([d.home[0],0,d.home[1],2]);}// 1.06: 수색 자리 · 주민 자리
    const o2=at(off(x.l,x.u,1.6,x.v,2.6)),g2=at(off(x.l,x.u,.2,x.v,-2.8));
    const path=[[k.start,out(hA,1)],[out(hA,1.4),out(hB,1.4)],[out(hB,1.6),x.l],[out(hB,0),out(hB,-1.4)],[out(hB,-1.3),hd],[x.l,x.w,5],
      [W.ko?W.ko.p:k.ko,out(hB,1.4)],[k.officer,o2],[out(hB,1.4),g2],...W.pairs.map(r=>[out(hs(r.h),1.4),r.q])];
    const o={cnt:{},hs:{n:0,cap:1},caps:{k14:1},away,path,gap:1.6};
    a.drops.scatter(cA,1,DROP2,o);a.drops.scatter(cB,1,DROP2,o);a.drops.scatter(cR,2,DROP2,o);
 }
  function armsOn(n,kit){// 시작 · 다시 하기 · 장면 점프: 새 장비(AKM 30+90) · 새 바닥 배치 (이월 없음 Q6) · 1.06: kit = 체크포인트 인벤토리 (G.arms.snap — 시작 탄약까지 채움)
    const a=AR();if(!a) return;
    try {a.bind(adapter());a.kit(2);kit&&XON()&&a.restore&&a.restore(kit,{floor:true,kit:2});S.pr=n>=5?1:0;S.itE=null;drops2();G.params.get('drops')==='all'&&a.drops.all();} catch (e){G.err('[story2] arms ' + (e.stack||e));}
 }
  function armsStep(dt){// 자유 보행이 아니면 무기 입력은 모두 무시 (숫자 · 휠 · 클릭 · E)
    const a=AR();if(!a||!a.bound) return;
    a.present(S.drag||S.pr&&!shoot()?'akm':null);
    const f=free();
    if(!f||S.bot){a.bot=true;if(!f) for(const q in a.inp) a.inp[q]=0;} else a.bot=false;
    a.step(dt);
 }

  /* ── 인물 ── */
  const add=(k,o)=>PP.add(k,Object.assign({pose:'stand',gun:0},o));
  function walk(P,pts,sp,done,pose){P.wp=pts.map(q=>q.slice());P.sp=sp;P.done=done;P.wpose=pose||'walk';P.pose=P.wpose;P.vis=true;P.stk=0;}
  const centre=()=>{const c=K().crowd;let x=0,z=0;for(const q of c){x+=q[0];z+=q[2];}return[x/c.length,.6,z/c.length];};
  function stage(n){// n = 장면 번호: 그 장면 시작 상태를 누적 배치
    const k=K(),A=iA(),B=iB(),Lx=line(),cc=centre();
    PP.clear();W.crowd=[];W.guards=[];W.pairs=[];wait.length=0;
    const d=doors();if(d) d.fill(0);const vs=VL().S;if(vs) vs.fire=0,vs.office=0;S.fireT=0;
    W.ok=add('nkf',{p:at(k.officer),yaw:k.officer[3],seed:71,look:cc});
    const kd=dxz(k.ko,k.start)||1,ks=mn(1,kd)*Math.max(1,2.4/kd);// 고혁명: 플레이어와 2.4 m 이상 (화면을 가리지 않게)
    W.ko=add('nko',{p:at([k.start[0] + (k.ko[0] - k.start[0])*ks,0,k.start[2] + (k.ko[2] - k.start[2])*ks]),yaw:k.ko[3],seed:23});
    k.guards.forEach((q,i)=>W.guards.push(add('nk',{p:at(q),yaw:q[3],gun:'ak',seed:31 + i*3,look:cc})));
    const ph=k.houses.map((h,i)=>i).filter(i=>i!==A&&i!==B).slice(0,4),np=n?0:mn(ph.length,4,k.crowd.length - 2);
    k.crowd.forEach((q,i)=>{
      const P=add('vil',{p:at(q),yaw:q[3],pose:'kneel',seed:101 + i*7});P.look=at(off(q,fw(q[3]),1.4,[0,0,0],0));W.crowd.push(P);
      if(i>=k.crowd.length - np){// 끌려 나올 사람: 집 안에서 대기
        const h=hs(ph[k.crowd.length - 1 - i]),s=add('nk',{p:at(out(h,-.6)),yaw:h.yaw,gun:'ak',seed:61 + i});
        P.p=at(out(h,-.2));P.vis=s.vis=false;P.pose='drag';W.pairs.push({P,s,h:ph[k.crowd.length - 1 - i],q});
     }
   });
    if(n) for(const i of ph) door(i);
    const hb=hs(B),hd=hb.hide||[...hb.inside,hb.yaw + PI];
    W.vic=add('vil',{p:at(hd),yaw:hd[3]||0,pose:'cower',seed:207,vis:n>=3&&n<7});
    if(n>=1){door(B);W.ko.p=at(out(hb,1.4));W.ko.yaw=hb.yaw + .4;}
    if(n>=2) door(A);
    if(n>=3){W.ko.p=at(out(hb,-1.4));W.ko.yaw=yawTo(W.ko.p,hd);W.ko.look=at(hd,.6);}
    if(n>=4) W.vic.look=at(out(hb,0),1.6);
    if(n>=5) atwall(1);
    if(n>=7){PP.remove(W.vic);W.vic=null;}
    // 플레이어
    const nr=rooms(hb).slice().sort((a,b)=>dxz(a,hd) - dxz(b,hd))[0];
    const st=n<1?k.start:n<2?k.start:n<3?[...out(hs(A),-1.1),hs(A).yaw + PI]:n<5?[...nr,yawTo(nr,hd)]:[...Lx.l.slice(0,3),Lx.y];
    const sy=n===1?yawTo(st,hs(A).door):st[3]||0;me.p=at(mine(st,sy));me.yaw=sy;me.pit=-.04;me.aim=me.aimT=0;me.kick=0;S.drag=0;me.j={};me.jo=0;X.dw=-1;X.chs=0;X.sgT=-9;// 온라인 손님: 방장 자리 뒤
    S.walk=n>=1&&n<=4?1:0;S.lock=0;S.fix=null;S.f={};S.vA={};S.inA=S.inB=0;
    G.people.fp.on=n>=1&&n<8?1:0;
 }
  function haul(){// (가주들을 끌어낸다) — 문을 부수고 병사가 한 명씩 광장으로 끌고 온다
    W.pairs.forEach((r,j)=>later(.4 + j*1.6,()=>{
      door(r.h,1);
      later(1,()=>{
        const h=hs(r.h),P=r.P;P.vis=r.s.vis=true;r.s.fol=P;
        walk(P,[out(h,1.4),r.q],1.05,()=>{P.pose='kneel';P.yaw=r.q[3];r.s.fol=null;
          const g=off(r.q,fw(r.q[3]),-1.7,[0,0,0],0);walk(r.s,[g],1.2,Q=>{Q.yaw=r.q[3];Q.look=centre();});},'drag');
     });
   }));
 }
  function atwall(now){// 처형 장소 배치: 벽을 바라보고 무릎 꿇음 (얼굴은 보이지 않음)
    const x=line(),V=W.vic;
    if(V){V.vis=true;V.wp=null;V.p=at(x.w);V.yaw=x.y;V.pose='kneel';V.look=at(off(x.w,x.u,1.2,x.v,0),.3);}
    me.p=at(mine(x.l,x.y));me.yaw=x.y;me.pit=-.12;S.walk=0;S.drag=0;
    const o=at(off(x.l,x.u,1.6,x.v,2.6)),g=at(off(x.l,x.u,.2,x.v,-2.8));
    if(now){W.ok.p=o;W.ok.yaw=yawTo(o,x.l);W.ko.p=g;W.ko.yaw=yawTo(g,x.w);}
    else{walk(W.ok,[o],1.1,P=>P.yaw=yawTo(P.p,x.l));W.ko.wp=null;W.ko.p=at(off(x.l,x.u,-3,x.v,-3));walk(W.ko,[g],1.3,P=>P.yaw=yawTo(P.p,x.w));}
    W.ok.look=me.p;W.ko.look=x.w;
 }

  /* ── 연출 ── */
  function act(a){
    const k=K(),x=line();
    if(a==='card'){S.cm='est';S.bk=S.bkT=1;ui.t.style.opacity=1;later(3.4,()=>ui.t.style.opacity=0);}
    if(a==='fade'){S.bkT=0;S.bkR=.7;}
    if(a==='fp'){S.bk=1;S.bkT=0;S.bkR=1.6;S.cm='fp';G.people.fp.on=1;me.p=at(mine(k.start,k.start[3]));me.yaw=k.start[3];me.pit=-.05;}
    if(a==='haul') haul();
    if(a==='point'){// (어떤 집을 가르키며)
      const P=W.ko,d=at(hs(iA()).door,1.4);P.pose='point';P.look=d;
      later(1.2,()=>{S.fix=d;S.fixF=S.t + 3.2;});
   }
    if(a==='koB'){const h=hs(iB());W.ko.look=null;walk(W.ko,[out(h,1.4)],1.5,P=>{door(iB(),1);P.yaw=h.yaw + .4;P.look=me.p;});S.fix=null;}
    if(a==='play'){S.walk=1;ui.h.style.opacity=1;later(9,()=>ui.h.style.opacity=0);}
    if(a==='reveal'){// (집 곳곳을 수색하다가 사람을 발견한다)
      const V=W.vic,h=hs(iB());if(!V) return;
      V.vis=true;V.look=null;const q=V.p,d=dxz(q,me.p)||1,e=[q[0] + (me.p[0] - q[0])/d*mn(1,d - 1.2),0,q[2] + (me.p[2] - q[2])/d*mn(1,d - 1.2)];// 숨은 곳에서 한 걸음 끌려 나옴
      walk(V,[e],.7,P=>{P.pose='cower';P.yaw=yawTo(P.p,me.p);},'cower');S.fix=at(e,.7);S.fixF=S.t + 2.4;
      walk(W.ko,[out(h,0),out(h,-1.4)],1.4,P=>{P.yaw=yawTo(P.p,V.p);P.look=at(V.p,.6);});
   }
    if(a==='atwall'){S.bkT=1;S.bkR=5;later(.35,()=>{atwall(0);NG()&&(S.pr=1);S.bkT=0;S.bkR=1.2;S.fix=at(x.w,.8);S.fixF=S.t + 3;});}
    if(a==='choose'){// 선택: 음악을 끄고 바람 소리만 · 천천히
      gate('choice');S.lock=1;S.fix=at(x.w,.75);G.sfx.music('off');G.sfx.loop('sea',1,{gain:.12,rate:.4});
      X.chs=0;ui.c.style.display=chooser()===myId()&&!S.choice?'flex':'none';ui.v.style.opacity=1;showDl(0);document.pointerLockElement&&document.exitPointerLock();// 온라인: 고르는 것은 방장만 (손님은 알림)
      NG()&&chooser()!==myId()&&!S.choice&&G.coop.note('choice',chooser()===0);// 다른 사람이 고르는 중 (방장 · 데려온 사람)
   }
    if(a==='lower'){me.aimT=0;S.fix=W.ok;S.fixF=1e9;}
    if(a==='draw'){const P=W.ok;P.gun='pistol';P.pose='aim';P.aim=G.cam.pos.slice();G.sfx.play('click',{gain:.6,rate:.7});}
    if(a==='shotMe'){// (동무는 총에 맞아 죽는다) — 총성과 함께 암전
      S.bk=S.bkT=1;G.sfx.play('gun',{gain:1.4,rate:1.2});G.sfx.play('pistol');G.people.fp.on=0;S.walk=0;showDl(0);
      G.sfx.loop('sea',1,{gain:.05,rate:.3});
   }
    if(a==='raise'){me.aimT=1;S.fix=at(x.w,.85);S.fixF=1e9;}
    if(a==='shot'){// 총성 순간 암전 — 몸은 보여주지 않는다
      S.bk=S.bkT=1;me.kick=1;G.sfx.play('gun',{gain:1.5});G.sfx.play('rifle');
      later(.6,()=>{if(W.vic){PP.remove(W.vic);W.vic=null;}me.aimT=me.aim=0;});
   }
    if(a==='back'){S.bkT=0;S.bkR=.7;S.fix=W.ok;S.fixF=1e9;W.ok.look=me.p;}
    if(a==='burn'){// 마을이 불탄다
      S.fireT=1;S.lock=0;ui.v.style.opacity=0;G.people.fp.on=0;W.ok.pose='stand';W.ok.gun=0;W.ok.aim=null;
      if(W.vic){PP.remove(W.vic);W.vic=null;}
      if(S.cm==='fp'){S.e0=G.cam.pos.slice();S.t0=G.cam.target.slice();}
      S.cm=S.choice==='refuse'?'out':'pull';S.ct=0;
      S.bkT=0;S.bkR=S.choice==='refuse'?.6:2;G.sfx.loop('sea',1,{gain:.35,rate:.7});G.sfx.music('calm');
      for(const P of W.guards){P.look=centre();}
   }
    if(a==='end') end();
 }
  function end(){
    S.beat='end';S.nx=1e9;showDl(0);gate(null);document.pointerLockElement&&document.exitPointerLock();
    if(G.story&&G.story.next&&G.story.next(2)) return;// 캠페인: 끝 카드 대신 장 넘김 카드 → 스토리 3 (mod_story)
    const e=ui.end;if(!e) return;
    e.innerHTML='<h2>스토리 2 — 끝</h2><p class=c>북한 마을 : 5일전으로 · 조선민주주의인민공화국편</p><div><button>처음 화면</button> <button>다시 하기</button></div>';
    const b=e.querySelectorAll('button');
    b[0].onclick=()=>{e.style.display='none';G.story&&G.story.title?G.story.title():(stop(),location.reload());};
    b[1].onclick=()=>{e.style.display='none';start();};
    e.style.display='grid';
 }

  /* ── 조작 관문 (목표 · 표지 · 상호작용) ── */
  const OBJ={door:'저 집 문을 부숴라',search:'집을 수색하라',withko:'고혁명 동무와 함께 저 집을 수색하라',grab:'숨어 있던 사람을 끌어내라',wall:'광장의 처형장으로 끌고 가라'};
  const GT={
    door:()=>S.f.door,
    search:()=>{if(XON()) return !!X.sA&&X.sA.size>=XT.need;const r=rooms(hs(iA()));return Object.keys(S.vA).length>=mn(2,r.length)||S.inA>15;},// 1.06: 8곳 가운데 6곳을 [E] 로 수색
    withko:()=>{const h=hs(iB()),hd=h.hide||h.inside;return inside(me.p)===iB()&&(XON()?!!S.f.found||S.inB>XT.koFall:dxz(me.p,hd)<2.4||S.inB>14);},// 1.06: 숨은 곳(자루)을 수색해야 · 대체 120초
    grab:()=>drg(),// 1.08: 온라인 손님이 끌어도
    wall:()=>{const x=line(),p=dPos();return !!p&&(dxz(p,x.l)<2.8||dxz(p,x.w)<3.6)&&(!XON()||drg()&&!!W.vic&&dxz(W.vic.p,p)<1.5&&!X.run);},// 1.06: 붙잡고 끌고 와야 · 1.08: 끄는 사람 자리 (온라인 손님일 수 있음)
    gather:()=>!!X.win||!!X.T&&nDel()>=X.T.length&&!X.run&&!!W.ko&&dxz(me.p,W.ko.p)<XT.near,// 1.06: 다 데려오고 고혁명 곁으로
    choice:()=>!!S.choice,
 };
  function gate(g){
    S.g=g;S.gt=S.t;const ot=g?XON()?xobj(g):OBJ[g]:null;X.obj=ot;ui.o&&(ui.o.textContent=ot?'▸ ' + ot:'',ui.o.style.opacity=ot?1:0);// 1.06: 목표 줄에 수 · 남은 초
    const A=hs(iA()),B=hs(iB()),x=line(),hd=B.hide||B.inside;
    S.path=g==='door'?[out(A,1)]:g==='search'?[out(A,-.4),out(A,-1.4),...tour(A),A.inside]
      :g==='withko'?[A.inside,out(A,-1.2),out(A,0),out(A,1.4),out(B,1.4),out(B,0),out(B,-1.3),...tour(B),hd]
      :g==='grab'&&W.vic?[W.vic.p.slice()]:g==='wall'?[B.inside,out(B,-1.2),out(B,0),out(B,1.6),x.l]:null;
    S.path=S.path&&S.path.map(q=>q.slice());
    XON()&&xgate(g);
 }
  function mark(){// 목표 표지 (문 · 사람 · 처형장)
    const g=S.g,A=hs(iA()),B=hs(iB());
    let q=g==='door'?A.door:g==='withko'&&inside(me.p)!==iB()?B.door:g==='grab'&&W.vic&&!drg()?W.vic.p:g==='wall'?(NG()&&!drg()&&W.vic&&!X.run&&!X.rn?W.vic.p:line().w):null;
    if(XON()&&(g==='gather'||X.run||X.rn)) q=X.mq||null;// 온라인 손님: X.rn = 방장의 도주자// 1.06: 가까운 주민 · 도주자 · 고혁명
    const m=ui.m;if(!m) return;
    if(!q||S.bk>.5){m.style.display='none';return;}
    const p=G.project([q[0],(q[1]||gnd(q[0],q[2])) + 1.5,q[2]]);
    if(p[2]<=0){m.style.display='none';return;}
    m.style.display='block';m.style.left=p[0] + 'px';m.style.top=p[1] + 'px';m.lastChild.textContent=Math.round(dxz(me.p,q)) + ' m';
 }
  function interact(){// [E] 상호작용 후보
    if(!S.walk) return null;
    if(XON()){const x=xact();if(x!==undefined) return x;}// 1.06: 몸부림 · 붙잡기 · 데려가기 · 수색
    if(S.g==='door'&&!X.sd&&dxz(me.p,out(hs(iA()),.9))<1.8) return ['[E] 문 부수기',()=>{me.kick=1;G.sfx.play('door');if(NGG()){X.sd=1;a2({a:'door'});return;}door(iA(),1);S.f.door=1;}];// 온라인 손님: 방장이 부숨 (문은 사진으로)
    if((S.g==='grab'||NG()&&S.g==='wall'&&!X.run&&!X.rn)&&!drg()&&W.vic&&W.vic.vis&&dxz(me.p,W.vic.p)<2.4){// 1.08 온라인: 누구나 끌 수 있음 (손님 = 방장에게 부탁) · 끄던 사람이 나가면 처형장 가는 길에서 다시 붙잡음
      if(NGG()) return S.t - X.sgT<1.5?null:['[E] 끌고 가기',()=>{X.sgT=S.t;me.kick=.3;a2({a:'grab'});}];
      return ['[E] 끌고 가기',()=>dragStart(0)];
   }
    return null;
 }
  function choose(c){if(S.g!=='choice'||S.choice||chooser()!==myId()) return;// 온라인 (1.08): 데려온 사람만 고름 — 손님은 방장에게 부탁 ('ch') → 방장이 모두에게 (c2)
    if(NGG()){if(X.chs) return;X.chs=1;X.chsT=S.t;ui.c.style.display='none';G.sfx.play('click',{gain:.4,rate:.5});a2({a:'ch',c});return;}
    S.choice=c;ui.c.style.display='none';G.sfx.play('click',{gain:.4,rate:.5});NGH()&&G.coop.c2(c);}// 온라인: 방장만 고름 → 손님에게 (c2)

  /* ── 1인칭 보행 ── */
  function bot(dt){// 자동 진행(테스트): 경로점을 따라 걷는다
    const w=S.path&&S.path[0];if(!w){if(S.g&&S.g!=='choice'&&(S.rp=(S.rp||0) + dt)>2){S.rp=0;gate(S.g);}return 0;}// 경로가 끝났는데 관문이 남으면 다시 계획
    const d=dxz(me.p,w);if(d<(S.path.length>1?.8:.45)){S.path.shift();if(w[4]!==1) S.sc=0;return 0;}
    const a=wrap(yawTo(me.p,w) - me.yaw);me.yaw+=a*mn(1,dt*7);me.pit+=(-.06 - me.pit)*mn(1,dt*3);
    S.bs=(S.bs||0) + dt;if(S.bs>1.2){if(S.bp&&dxz(me.p,S.bp)<.2){const s=S.sd=-(S.sd||1);if(++S.sc>4){S.sc=0;S.path.shift();}else S.path.unshift([me.p[0] - cos(me.yaw)*1.5*s,0,me.p[2] + sin(me.yaw)*1.5*s,0,1]);}S.bs=0;S.bp=me.p.slice();}// 막히면 옆으로 비켜 감
    return ab(a)<.8?1:.15;
 }
  function stepMe(dt){
    const k=G.keys;let f=0,s=0;
    if(S.bot) f=bot(dt);else {f=(k.KeyW||k.ArrowUp?1:0) - (k.KeyS||k.ArrowDown?1:0);s=(k.KeyD||k.ArrowRight?1:0) - (k.KeyA||k.ArrowLeft?1:0);}
    const a=AR(),V=a&&a.bound&&(!S.pr||shoot())?a.view:null,run=!S.drag&&(k.ShiftLeft&&!S.bot||S.bot&&!!X.run)&&!(V&&(V.nosprint||a.inp.ads))&&f>0;// 총마다 속도 배율 (R10) · 조준 중 Shift 는 숨 참기
    const n=H(f,s)||1,sp=(S.drag?1.2:run?3.3:1.75)*(V?V.mv*(1 - .35*V.ads):1)/n,vx=(sin(me.yaw)*f - cos(me.yaw)*s)*sp,vz=(cos(me.yaw)*f + sin(me.yaw)*s)*sp;
    const p0=me.p.slice(),m=Math.ceil(dt/.034),h=dt/m;
    for(let i=0;i<m;i++) me.p=col([me.p[0] + vx*h,me.p[1],me.p[2] + vz*h],.3);
    const v=dt>0?dxz(me.p,p0)/dt:0,b0=Math.floor(me.bob/PI);S.v=v;S.run=run?1:0;
    me.bob+=v*dt*4.2;me.bA+=((v>.3?1:0) - me.bA)*mn(1,dt*7);
    if(Math.floor(me.bob/PI)!==b0&&me.bA>.3&&!(me.j.y>0)) G.sfx.play('click',{gain:.55,rate:.18 + R()*.05});// 발소리 (점프 중에는 없음)
    if(S.drag&&W.vic){// 끌려가는 사람: 0.8 m 앞
      const V=W.vic,q=col([me.p[0] + sin(me.yaw)*.8,me.p[1],me.p[2] + cos(me.yaw)*.8],.25);
      V.p=q;V.yaw+=wrap(me.yaw - V.yaw)*mn(1,dt*8);
   }
    // 방 수색 기록
    const A=iA(),B=iB(),wh=inside(me.p);
    if(wh===A){S.inA+=dt;rooms(hs(A)).forEach((r,i)=>{if(dxz(me.p,r)<1.5) S.vA[i]=1;});}
    if(wh===B) S.inB+=dt;
 }
  const E=[0,0,0],T=[0,0,0];
  function camera(dt){
    const c=G.cam,t=G.time,k=K();
    if(S.cm==='est'){// 시작: 광장 위에서 천천히 내려오는 크레인
      S.ct=(S.ct||0) + dt;const u=mn(S.ct/16,1),e=u*u*(3 - 2*u),s=k.start,b=fw(s[3]),cc=centre();
      E[0]=s[0] - b[0]*(14 - 7*e) + b[2]*4;E[2]=s[2] - b[2]*(14 - 7*e) - b[0]*4;E[1]=gnd(E[0],E[2]) + 10 - 7*e;
      c.pos=E.slice();c.target=[cc[0],cc[1] + .4 - 1.5*(1 - e),cc[2]];c.fov=.78;c.near=.3;c.up=[0,1,0];return;
   }
    if(S.cm==='pull'||S.cm==='out'){// 불타는 마을: 뒤로·위로 빠지는 카메라 / 밖에서 본 마을
      S.ct=(S.ct||0) + dt;const u=mn(S.ct/13,1),e=u*u*(3 - 2*u),cc=[0,2.2,0];
      if(S.cm==='pull'){
        const d=[S.e0[0] - cc[0],0,S.e0[2] - cc[2]],n=H(d[0],d[2])||1,r=7,Ex=cc[0] + d[0]/n*r,Ez=cc[2] + d[2]/n*r,tx=cc[0] - d[0]/n*9,tz=cc[2] - d[2]/n*9;// 광장 위로 올라 맞은편 불타는 집들을 봄
        c.pos=[S.e0[0] + (Ex - S.e0[0])*e,S.e0[1] + (gnd(Ex,Ez) + 11 - S.e0[1])*e,S.e0[2] + (Ez - S.e0[2])*e];
        c.target=[S.t0[0] + (tx - S.t0[0])*e,S.t0[1] + (1.5 - S.t0[1])*e,S.t0[2] + (tz - S.t0[2])*e];
     } else {
        let rr=0,ga=0,gm=0;const an=k.houses.map(h=>Math.atan2(h.inside[0],h.inside[2])).sort((a,b)=>a - b);
        for(const h of k.houses) rr=Math.max(rr,H(h.inside[0],h.inside[2]));
        an.forEach((a,i)=>{const b=i + 1<an.length?an[i + 1]:an[0] + 2*PI;if(b - a>gm){gm=b - a;ga=(a + b)/2;}});// 집 사이 가장 넓은 틈으로 들여다봄
        const a=ga + .15 - S.ct*.01,r=rr + 30 - 5*e,x=sin(a)*r,z=cos(a)*r;
        c.pos=[x,gnd(x,z) + 13 - 2*e,z];c.target=[0,2.5,0];
     }
      c.fov=.8;c.near=.3;c.up=[0,1,0];return;
   }
    // 1인칭
    let tg=S.fix&&(S.fix.p?PP.eye(S.fix):S.fix);
    if(!tg&&!S.walk&&S.spk&&W[S.spk]&&W[S.spk].vis!==false) tg=PP.eye(W[S.spk]);
    const ey=[me.p[0] - cos(me.yaw)*sin(me.bob)*.022*me.bA,me.p[1] + 1.62 + me.jo + (ab(cos(me.bob)) - .7)*.04*me.bA,me.p[2] + sin(me.yaw)*sin(me.bob)*.022*me.bA];
    if(!S.walk) me.bA*=.9;
    if(tg&&(S.lock||S.t<S.fixF||!S.walk&&(S.mv<0||S.bot))){
      const d=[tg[0] - ey[0],tg[1] - ey[1],tg[2] - ey[2]],r=S.lock?.7:1.8;
      me.yaw+=wrap(Math.atan2(d[0],d[2]) - me.yaw)*mn(1,dt*r);me.pit+=(cl(Math.atan2(d[1],H(d[0],d[2])),-1,1) - me.pit)*mn(1,dt*r);
   }
    S.mv-=dt;me.kick=Math.max(0,me.kick - dt*2.2);me.aim+=(me.aimT - me.aim)*mn(1,dt*1.3);
    const a=AR(),V=a&&a.bound?a.view:null;// 무기 시점 (R10): 시야 배율 · 반동 — 대본 조준(me.aim)은 그대로
    const kk=me.kick*me.kick,yw=me.yaw + kk*.03*sin(t*31),pt=me.pit + kk*.09 + (S.lock?.004*sin(t*.7):0) + (V?V.kick:0);
    T[0]=ey[0] + sin(yw)*cos(pt);T[1]=ey[1] + sin(pt);T[2]=ey[2] + cos(yw)*cos(pt);
    c.pos=ey;c.target=T.slice();c.up=[0,1,0];c.near=.08;c.fov=(1.12 - .25*me.aim)*(V?V.fovK:1);
    const F=G.people.fp;F.kind='nk';F.bob=me.bob;// 총 · 조준 · 반동 · 장전은 G.arms 가 쓴다 (붙잡은 뒤로는 present('akm') + 대본 조준)
    if(!V){F.gun='ak';F.aim=me.aim;F.kick=me.kick*.6;}
    else if(S.pr&&!shoot()){F.gun=G.gunModels&&G.gunModels.akm&&Array.isArray(PP.props)?'akm':'ak';F.aim=me.aim;F.kick=me.kick*.6;F.hide=F.scope=F.reload=0;}// 붙잡은 그 프레임부터
    me.sw[0]*=.9;me.sw[1]*=.9;F.sway=me.sw;
 }
  function npc(dt){// 인물 이동 (경로점 · 따라 걷기) · 말하기 · 시선
    for(const P of PP.list){
      if(P.fol){const T2=P.fol;P.vis=T2.vis;P.p=at([T2.p[0] - sin(T2.yaw)*.62,0,T2.p[2] - cos(T2.yaw)*.62]);P.yaw=T2.yaw;P.pose=T2.wp?'escort':'stand';continue;}
      if(!P.wp) continue;
      const w=P.wp[0],dx=w[0] - P.p[0],dz=w[2] - P.p[2],d=H(dx,dz);
      P.stk+=dt;
      if(d<.08||P.stk>8){P.wp.shift();P.stk=0;if(d>=.08) P.p=at(w);if(!P.wp.length){P.wp=null;P.pose=P.wpose==='drag'?'kneel':'stand';P.done&&P.done(P);}continue;}
      const s=mn(d,P.sp*dt),q=col([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.25);P.p=q;
      P.yaw+=wrap(Math.atan2(dx,dz) - P.yaw)*mn(1,dt*6);
   }
    const talking=S.t<S.lineEnd;
    for(const k of ['ok','ko']) if(W[k]){W[k].talk=talking&&S.spk===k?1:0;}
    if(W.ok&&W.ok.pose!=='aim'&&S.cm==='fp') W.ok.look=S.spk==='ok'||S.beat==='choice'?G.cam.pos:W.ok.look;
    if(W.ko&&W.ko.pose==='point'&&S.t>S.lineEnd + .3&&!W.ko.wp) W.ko.pose='stand';
 }
  function dress(dt){// 환경 · 조명 · 소리
    const t=G.time,fp=S.cm==='fp',vs=VL().S;let wi=fp?inside(me.p):-1;if(wi<0&&fp&&XON()&&vc('inOffice',me.p)) wi=9;// 1.06: 관리위원회 안도 실내
    S.ind+=((wi>=0?.8:0) - S.ind)*mn(1,dt*3);
    G.setEnv({indoor:S.ind,exposure:1.2 + .1*S.ind});for(let i=0;i<3;i++) G.sun.col[i]*=.42;// 흐린 날: 구름에 가린 해 (직사광 약하게, 하늘빛 위주)
    G.shadowFocus=fp?me.p:[0,0,0];G.shadowRange=fp?(wi>=0?14:32):45;
    if(wi>=0){const e=G.cam.pos;L([e[0] + sin(me.yaw)*.6,e[1] + .5,e[2] + cos(me.yaw)*.6],[1,.84,.66],.45,4);}// 실내: 약한 채움광 (주광은 마을 셰이더의 문·창 낮빛)
    if(vs){
      if(S.fireT) vs.fire=mn(1,(vs.fire||0) + dt/7);
      const f=vs.fire||0;
      if(f>.02){// 가까운 불 3곳: 주황 점광
        const c=G.cam.pos,fs=(K().fires||[]).slice().sort((a,b)=>V3.dist(a,c) - V3.dist(b,c));
        for(let i=0;i<mn(3,fs.length);i++) L(fs[i],[1,.46,.16],f*(5 + 1.5*sin(t*11 + i*2) + sin(t*23 + i)),15);
     }
   }
    const bk=ui.bk;if(bk){S.bk+=cl(S.bkT - S.bk,-dt*S.bkR,dt*S.bkR);bk.style.opacity=S.bk;}
    if(G.frame % 6===0&&G.cam.target) G.sfx.listener(G.cam.pos,V3.norm(V3.sub(G.cam.target,G.cam.pos)));
 }

  /* ── 대사 · 자막 (스토리 1과 같은 요소) ── */
  function showDl(v){ui.dl&&(ui.dl.style.opacity=v?1:0);}
  function say(l){
    const [w,s,a]=l,n=s.length;
    if(w==='*'){ui.cap.textContent=s;ui.cap.style.opacity=1;showDl(0);S.nx=S.t + 2.2 + n*.07;later(S.nx - S.t - .6,()=>ui.cap.style.opacity=0);return;}
    if(w==='#'){ui.ttl.textContent=s;ui.ttl.style.opacity=1;later(4.4,()=>ui.ttl.style.opacity=0);S.nx=S.t + 1.4;return;}
    ui.dl.innerHTML=`<b style="color:${COL[w]||'#fff'}">${w}</b>${s}`;showDl(1);
    S.spk=who[w]||(w==='동무'?'me':null);S.lineEnd=S.t + 1.2 + n*.075;S.nx=S.lineEnd + .45;
    G.voice&&G.voice.say('s2:' + (S.i - 1),s,S);// 녹음된 목소리 (mod_voice): 있으면 lineEnd · nx 를 목소리 끝(+.25 초)까지 늘림
    if(a) act(a);
 }
  const idx=b=>SC.findIndex(l=>l[0]==='@'&&l[1]===b);
  function run(dt){
    S.t+=dt;
    for(let i=wait.length - 1;i>=0;i--) if(S.t>=wait[i][0]){const f=wait[i][1];wait.splice(i,1);f();}
    for(let guard=0;S.on&&S.i<SC.length&&guard<50;guard++){
      if(S.i===XT.hold&&!S.gd&&XON()){// 1.06 HOLD (대본 줄 없음): 고혁명 '예 알겠습니다' 뒤 · '동무. 저 집에…' 앞 — 마을 주민 모으기가 끝나야 다음 줄
        if(S.t<S.nx) break;
        if(S.g!=='gather') xgo();
        if(!(NGG()?G.coop.gate(2,S.i):GT.gather())) break;// 온라인 손님: 방장이 HOLD 를 지났을 때
        xdone();
     }
      const l=SC[S.i];
      if(l[0]==='?'){if(S.g!==l[1]) gate(l[1]);if(!(NGG()?G.coop.gate(2,S.i)&&(l[1]!=='choice'||!!S.choice):GT[l[1]]())) break;gate(null);S.i++;continue;}// 손님: 방장이 지난 관문 (선택은 방장의 고름을 받은 뒤)
      if(S.t<S.nx) break;
      if(NGG()&&!G.coop.gate(2,S.i)) break;// 손님: 방장이 이미 지난 줄까지만
      S.i++;S.line=S.i - 1;
      if(l[0]==='@'){S.beat=l[1];XON()&&RESUME.includes(l[1])&&xcp(l[1]);continue;}// 1.06: 장면 체크포인트
      if(l[0]==='>'){const b=typeof l[1]==='function'?l[1]():l[1];S.i=mn(SC.length,Math.max(0,idx(b)));continue;}
      if(l[0]==='!'){if(l[2]>.5) showDl(0),S.spk=null;act(l[1]);if(S.beat!=='end') S.nx=S.t + l[2];continue;}
      say(l);
   }
 }
  function go(b,o){// 테스트 훅 · 재시작 · 이어하기: 해당 장면 상태로 정확히 점프 (o.cp = 체크포인트 d — 1.06)
    if(b==='gather'&&!XON()) b='square';
    let n=lv(b);if(n<0) n=0,b='square';
    const xg=b==='gather';// 1.06: gather 는 대본 줄이 없는 HOLD — idx() 대신 HOLD 위치 · 1인칭 바로 (critique #1)
    init2();S.choice=b==='refuse'?'refuse':b==='execute'?'execute':n>=8?(api.botChoice==='refuse'?'refuse':'execute'):null;
    stage(n);S.beat=b;S.i=xg?XT.hold:idx(b);S.nx=0;S.cm=n||xg?'fp':'est';S.bk=S.bkT=0;S.ct=0;
    if(xg){const k=K();G.people.fp.on=1;me.p=at(mine(k.start,k.start[3]));me.yaw=k.start[3];me.pit=-.05;}
    if(n>=6&&n<8){S.lock=1;S.fix=line().w;}
    if(n>=8){S.cm='x';S.e0=at(line().l,1.62);S.t0=at(W.ok.p,1.5);}
    if(n===9){S.fireT=1;const vs=VL().S;vs&&(vs.fire=1);S.cm=S.choice==='refuse'?'out':'pull';S.ct=20;}
    const cd=o&&o.cp&&typeof o.cp==='object'&&!Array.isArray(o.cp)?o.cp:null;
    xinit(b,cd);armsOn(n,cd&&cd.kit);
    XON()&&RESUME.includes(b)&&!xg&&xcp(b);// gather 의 체크포인트는 HOLD 가 시작될 때 (xgo)
 }
  // 제목 카드(#s2t) · 조작 안내(#s2h) · 목표(#s2o) · 선택 장면의 어두운 테두리(#s2v)를 바로 숨김 (CSS 의 서서히 사라짐 .6~2.5초 없이 — 처음 화면 · 다음 이야기 위에 남지 않게). 다음에 보일 때는 CSS 전환 그대로
  function hideNow(){for(const e of [ui.t,ui.h,ui.o,ui.v]) if(e){e.style.transition='none';e.style.opacity=0;void e.offsetWidth;e.style.transition='';}}
  function init2(){// 공통 시작 상태
    const ov=$('ov');ov&&(ov.style.display='none');
    ui.dl=$('dl');ui.cap=$('cap');ui.ttl=$('ttl');ui.bk=$('bk');ui.end=$('end');ui.sk=$('sk');
    for(const e of [ui.cap,ui.ttl]) e&&(e.style.opacity=0);
    ui.end&&(ui.end.style.display='none');ui.c.style.display='none';ui.fd&&(ui.fd.style.display='none');hideNow();// 다시 하기 · 장면 점프: 카드가 떠 있던 채(나중 숨김은 wait 와 함께 지워짐)로 남지 않게 — 'square' 의 card 가 다시 띄움
    G.cabin&&(G.cabin.on=false);G.village&&(G.village.on=true);
    S.on=1;S.t=0;S.lineEnd=0;S.spk=null;S.mv=0;S.choice=null;S.bkR=2;wait.length=0;gate(null);showDl(0);
    G.setEnv({sunEl:11,sunAz:125,cloud:1.6,haze:.7,cloudBase:800,cloudTop:3200,indoor:0,exposure:1.2});// 잿빛 흐린 늦가을 아침: 낮은 해는 구름에 거의 가림
    G.sfx.init();G.sfx.loop('sea',1,{gain:.22,rate:.45});G.sfx.loop('wind',1,{gain:.4});G.sfx.music('calm');
 }
  function start(o){// o = 이어하기 체크포인트 {beat, d} (mod_story cpGet) — RESUME 장면이면 그 자리부터, 아니면 처음부터
    if(o&&typeof o==='object'&&RESUME.includes(o.beat)&&XON()){S.st=1;go(o.beat,{cp:o.d&&typeof o.d==='object'&&!Array.isArray(o.d)?o.d:{}});return;}
    const sc=!S.st&&G.params.get('story')==='2'&&G.params.get('scene');S.st=1;go(sc||'square');
 }
  function stop(){
    S.on=0;gate(null);showDl(0);wait.length=0;G.people.fp.on=0;G.people.fp.kind='rok';G.people.fp.aim=0;
    G.village&&(G.village.on=false);const vs=VL().S;vs&&(vs.fire=0);
    for(const k of ['c','p','m','fd']) ui[k]&&(ui[k].style.display='none');ui.bk&&(ui.bk.style.opacity=0);ui.q&&(ui.q.style.opacity=0);hideNow();
    S.dead=0;X.on=0;X.run=null;X.qte=null;X.dg=null;X.frz=0;// 제목 카드 · 조작 안내 · 목표 · 테두리도 바로 (처음 화면으로 · 장 넘김: 카드를 숨길 later 는 wait 와 함께 지워짐)
    G.sfx.loop('sea',0);G.sfx.loop('wind',0);
    const a=AR();if(a&&a.bound){a.present(null);a.bot=false;a.unbind();}
 }
  function update(dt){
    if(!S.on) return;
    try {
      const s0=(G.keys.Space||G.keys.Tab)&&!S.walk&&S.g!=='choice'?4:1,sd=dt*(NG()?G.coop.sk(s0,2):s0);// Space: 컷신 빨리 감기 · 온라인 손님 = 방장 시계에 맞춤 (자기 Space 는 무시)
      run(sd);npc(sd);
      XON()&&(NGG()?xstepG(dt):xstep(dt));NGH()&&xdragNet(dt);
      NG()&&(S.choice&&ui.c&&ui.c.style.display!=='none'&&(ui.c.style.display='none'),NGG()&&S.g==='choice'&&X.chs&&!S.choice&&S.t - X.chsT>2.5&&(X.chs=0,cUI()));// 1.08: 고른 뒤 단추 숨김 · 손님의 고름이 안 닿으면 다시// 1.06 확장: 실제 dt (빨리 감기와 무관) · 온라인 손님은 판정 없이 보이기만
      if(S.walk&&S.cm==='fp'&&!S.dead&&!(X.frz>0)) stepMe(dt);
      // 점프 (Space): 자유 보행에서만 (끌기 · 선택 · 붙잡은 뒤 · 봇 아님) — 집 안은 지붕(충돌 상자)에서 반자 · 서까래만큼 뺀 높이까지 낮게
      me.jo=PP.hop(me.j,dt,free()&&!S.bot,()=>{const t=vc('ray',[me.p[0],me.p[1] + 1.62,me.p[2]],[0,1,0],1.2);return (Number.isFinite(t)?t:1.2) - .52;},()=>G.sfx.play('click',{gain:.75,rate:.15 + R()*.03}));
      if(!S.walk) S.v=0,S.run=0;
      const it=S.cm==='fp'&&S.bk<.5?interact():null;
      S.itE=it;armsStep(dt);
      ui.p.style.display=it&&!S.bot?'block':'none';if(it) ui.p.textContent=it[0];
      if(it&&(S.eq||S.bot)) it[1]();
      S.eq=0;
      if(S.bot&&S.g==='choice'&&S.t - S.gt>1.5) choose(api.botChoice==='refuse'?'refuse':'execute');
      camera(dt);mark();dress(dt);
      ui.sk&&(ui.sk.style.display=S.beat!=='end'&&!S.walk&&S.g!=='choice'&&!NGG()?'block':'none');// 온라인: 건너뛰기는 방장만
   } catch (e){G.err('[story2] ' + (e.stack||e));}
 }
  /* ══ 1.06 확장 (CONTRACT v9 · WP-C) ═══════════════════════════════════════════════════════════════════
     마을 주민 모으기 'gather' (SC[8] 앞 HOLD — 대본 줄 추가 없음) · 집 A 수색 6/8곳 · 집 B 숨은 곳 [E] 수색 (고혁명은 말없이 장롱 · 부뚜막을 봄)
     · 끌기: 몸부림 QTE 2번 · 문 밖에서 한 번은 꼭 뿌리치고 달아남 → 쫓아가 [E] 붙잡기 · 제한 시간 (추격 중에는 멈춤) · 작전 구역 (80 m · 추격 중 140 m)
     · 실패 카드 #s2d (도주자를 놓침 · 구역을 벗어남 · 시간이 다 됨 — 담담한 암전, 다치지 않음: hits 'safe' 그대로) · 체크포인트 gather · house · search · drag · 이어하기 start(o)
     대사 · 목소리 · 자막 없음: 목표 줄 · [E] 안내 · 알림 · 실패 이유만 (영어 = mod_en2). ?ext=0 이면 모두 꺼짐 (1.05 흐름 그대로)
     시간 창은 × G.diff.re (기준값 = 쉬움). 새 타이머는 실제 dt — Space 빨리 감기(S.walk=0 일 때 ×4)와 무관 (critique #14) */
  const XON=()=>EXT()&&K()!==FK;// 마을 모듈이 있을 때만 (대체 마을에는 자리가 없음)
  const XT={// ── 조절 표 (스토리 2 확장 — 놀이 시험 뒤에는 여기만 고침) ──
    hold:8,near:3,                     // HOLD 위치 = SC 인덱스 (critique #13) · 다 데려온 뒤 고혁명 곁 m
    esc:1.3,wait:5,lag:8,look:70,lookT:4,// 호송 m/s (V2 는 표의 sp) · 플레이어가 이만큼 떨어지면 기다림 · 이만큼이면 달아남 · 딴 데 보는 각(°) · 그 초 (×re)
    run0:3,run1:2.1,runT:15,flee:50,esc0:130,// 도주자 m/s (처음 → runT 초 뒤) · 놓치기까지 초 (×re) · 이 반경을 넘으면 놓침
    grab:1.8,take:2.4,hold3:3,guard:17,qte:1.1,qteAt:[4,8],// [E] 붙잡기 · 데려가기 거리 · 경비병을 기다리는 동안 거리 · 경비병 도착 목표 초 · QTE 창 초 (×re) · 붙잡고 몇 초 뒤 QTE
    bound:80,boundC:140,boundT:8,      // 작전 구역 반경 (추격 중 · 그 뒤 돌아올 때까지 140) · 벗어나 버틸 초
    see:6,area:2,                      // 숨은 주민이 보이는 거리 (시선이 닿아야) · 구역 표지가 나오는 데려온 수
    spot:1.4,srch:1,need:6,koFall:120, // 수색 거리 · 수색 초 · 집 A 수색할 곳 · 집 B 대체 초
    lim:180,brk:4,q1:3,show:60,slip:1, // 끌기 제한 초 (×re · 추격 중 멈춤 — critique #20) · 집 B 문 밖 몇 m 에서 뿌리침 · 붙잡고 몇 초 뒤 QTE #1 · 남은 초를 보일 때 · 뿌리친 뒤 이 초 동안은 다시 붙잡을 수 없음
    stuck:8,botRe:1.6,toast:1.2,       // 막힌 인물 순간 이동 초 (기존 규칙) · 봇 실패 뒤 다시 하기 초 · 알림 초
  };
  const LANE={N:[[3,12],[4.5,17],[6.3,22],[6.8,27.5],[7.5,32]],S:[[0,-10],[.5,-17],[1.5,-22],[3,-28],[3,-34]],W:[[-3,12],[-5,17],[-6.8,22],[-7.2,27],[-8.5,32]]};// 광장 ↔ 마을 밖 (집 사이 · 돌담 틈) [x,z]
  const DRF=[[-8,-12],[-2,-24],[-10,-60],[-30,-120],[-38,-150]];// 끌려가던 사람이 달아나는 길 (남쪽 길 틈 → 논)
  const FLW=[[-5,17],[-6.8,22],[-7.2,27],[-8.5,32],[-20,60],[-50,140]];// 북서쪽으로 달아나는 길
  const XV=[// 데려올 주민 = 군중 칸 3~7 (새 인물 없음) · home [x,z] · esc 호송 경로 (끝에 칸 — post 면 남쪽 초소에서 경비병이 넘겨받음) · flee 달아나는 길 · app 봇이 광장에서 가는 길 · nb 이 경로점을 지나기 전에는 달아나지 않음
    {id:1,slot:3,home:[-8.6,10.4],pose:'stand',esc:[[-4,8]],flee:FLW,app:[]},// 우물가 여자: 순순히
    {id:2,slot:4,home:[6,-46],pose:'stand',sp:1,post:1,esc:[[4,-36],[3,-28]],flee:[[10,-70],[25,-140]],app:LANE.S.concat([[4,-36]])},// 남쪽 밭 노인: 느림 · 남쪽 초소까지
    {id:3,slot:5,home:[-7.9,-22.22],pose:'cower',hide:1,area:[-4.5,-19.5],esc:[[-3,-21],[0,-12]],flee:[[-3,-21],[3,-34],[-10,-60],[-30,-140]],app:[[0,-10],[.5,-17],[-3,-21]]},// 집 4 장독대 뒤: 6 m 안 · 시선
    {id:4,slot:6,home:[16,42],pose:'stand',bolt:16,guard:1,esc:[[7.5,32],[6.8,27.5],[6.3,22],[4.5,17]],flee:[[55,105],[75,140]],app:LANE.N},// 북동쪽 망보는 사람: 16 m 안이면 달아남 → 붙잡고 북쪽 경비병을 기다림
    {id:5,slot:7,office:1,pose:'cower',flee:FLW,nb:4,app:[[-3,14],[-3.5,19],[-3.4,21.4]]},// 관리위원회에 숨어 있는 사람: 문을 부수고 수색
  ];
  const X={},XD={fails:0,retries:0,del:0,srch:0,qte:0,qmiss:0,bolt:0,catch:0};// X = 확장 상태 (go 마다 새로) · XD = 시험용 횟수
  const re=()=>{const v=G.diff&&G.diff.re;return v>0?v:1;};
  const w3=q=>at([q[0],0,q[1]]),cp3=q=>q.slice();
  const OFC=()=>VL().K&&VL().K.office;
  const slotQ=T=>K().crowd[T.d.slot];
  const nDel=()=>X.T?X.T.filter(T=>T.st==='led'||T.st==='done'||T.st==='dead').length:0;// 1.08: 쏘아 죽은 도망자도 끝난 사람
  const mineT=T=>(T.own|0)===myId();// 이 주민을 데려가는 · 붙잡은 사람이 나 (혼자 · 방장 = 0 · 온라인 손님 = 자기 번호)
  const nowS=()=>performance.now()/1000;
  function xpl(){// 방장: 판정에 쓰는 사람들 — 나(0) + 들어와 있는 손님 (온라인 · 자리 비움 · 끊김 제외)
    const L=[{pid:0,p:me.p,yaw:me.yaw}];if(NGH()) for(const r of G.coop.others()) L.push(r);return L;
 }
  function xown(T){if(!T.own) return {pid:0,p:me.p,yaw:me.yaw};return NGH()&&G.coop.who(T.own)||null;}// 주인 자리 (사라졌으면 null)
  function xfree(T){// 주인(손님)이 나감 · 끊김 · 자리 비움: 그 자리에 서서 기다림 → 누구든 다시 데려갈 수 있음
    const P=T.P,hold=T.st==='hold';T.st='home';T.own=0;T.known=1;P.pose='stand';P.look=null;P.wp=null;
    if(X.qte&&X.qte.T===T) X.qte=null;
    if(hold){const g=X.gN;if(g){g.xl=0;g.wp=null;g.fol=null;xgback(g);}}
 }
  const kneelAt=(P,q)=>{P.wp=null;P.done=null;P.p=at(q);P.pose='kneel';P.yaw=q[3];P.look=at(off(q,fw(q[3]),1.4,[0,0,0],0));P.vis=true;};
  const xlos=(P,q=me.p)=>{const e=[q[0],q[1] + 1.62,q[2]],t=[P.p[0],P.p[1] + .7,P.p[2]],d=[t[0] - e[0],t[1] - e[1],t[2] - e[2]],n=H(d[0],d[1],d[2])||1,r=vc('ray',e,[d[0]/n,d[1]/n,d[2]/n],n);return !Number.isFinite(r)||r>=n - .25;};
  const trim=p=>{let k=0,bd=1e9;p.forEach((q,i)=>{const d=dxz(me.p,q);if(d<=bd){bd=d;k=i;}});return p.slice(k);};// 봇 경로: 지금 자리에서 가장 가까운 점부터
  const plen=(a,p)=>{let s=0,q=a;for(const w of p){s+=dxz(q,w);q=w;}return s;};
  function xtoast(t,s){if(!ui.q) return;ui.q.textContent=t;ui.q.style.opacity=t?1:0;X.tq=t?s:0;}
  function xmove(P,r,sp,dt){// 경로 r 을 따라 sp m/s (사람 충돌 0.25) · 막히면 XT.stuck 초 뒤 순간 이동 (npc 와 같은 규칙) → 끝에 닿으면 true
    const w=r[0];if(!w) return true;
    const dx=w[0] - P.p[0],dz=w[2] - P.p[2],d=H(dx,dz);
    if(d<.1){r.shift();P.xs=0;return !r.length;}
    const s=mn(d,sp*dt),q=col([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.25);
    P.xs=dxz(q,P.p)<s*.3?(P.xs||0) + dt:0;
    if(P.xs>XT.stuck){P.p=at(w);r.shift();P.xs=0;return !r.length;}
    P.p=q;P.yaw+=wrap(Math.atan2(dx,dz) - P.yaw)*mn(1,dt*6);return false;
 }

  /* ── 시작 · 체크포인트 ── */
  function xinit(b,d){// go() 마다: 상태 초기화 · gather/square 면 주민 배치 (체크포인트의 데려온 주민은 칸에) · gather 면 끌어내기(haul)도 끝난 상태로
    const ck=X.ck,cpd=X.cpd;for(const k in X) delete X[k];X.ck=ck;X.cpd=cpd;
    S.dead=0;S.gd=lv(b)>0?1:0;ui.q&&(ui.q.style.opacity=0);
    if(!XON()) return;
    G.hazard&&G.hazard.owner&&(G.hazard.clear(),G.hazard.owner('s2'));// 스토리 2 에는 적 폭발물이 없음 — 남은 것 정리
    if(b==='square'||b==='gather'){
      const kept=d&&Array.isArray(d.kept)?d.kept.filter(s=>XV.some(v=>v.slot===(s<0?-s - 1:s))):[];
      xplace(kept);if(b==='gather') hauled();
   }
 }
  function xplace(kept){
    const O=OFC();
    X.T=XV.map(d=>{
      const P=W.crowd[d.slot];if(!P||d.office&&!O) return null;
      const T={d,P,st:'home',known:!(d.hide||d.office)};
      if(kept.includes(d.slot)){kneelAt(P,slotQ(T));T.st='done';T.known=1;return T;}
      if(d.office){const h=O.hide;P.p=col([h[0],0,h[2]],.25);P.yaw=h[3];}
      else{P.p=w3(d.home);P.yaw=yawTo(P.p,[0,0,0]);}
      if(kept.includes(-d.slot - 1)){T.st='dead';T.known=1;P.dead=true;P.pose='dead';P.look=null;P.wp=null;P.vis=true;return T;}// 1.08: 쏘아 죽은 도망자 (체크포인트)
      P.pose=d.pose;P.look=null;P.wp=null;P.vis=!!T.known;return T;
   }).filter(Boolean);
 }
  function hauled(){// 끌어내기가 이미 끝난 배치 (gather 로 바로 갈 때 — SC[6] 'haul' 은 다시 하지 않음)
    for(const r of W.pairs){door(r.h);const P=r.P,s=r.s;s.fol=null;kneelAt(P,r.q);s.vis=true;s.wp=null;s.p=at(off(r.q,fw(r.q[3]),-1.7,[0,0,0],0));s.yaw=r.q[3];s.look=centre();}
 }
  function xcp(b){// 체크포인트: 메모리 (다시 하기) + 캠페인이면 저장소 (G.story.cp → 알림)
    if(!XON()) return;const a=AR(),d={};
    try {if(a&&a.bound&&a.snap) d.kit=a.snap();} catch (e){}
    if(b==='gather') d.kept=X.T?X.T.filter(T=>T.st==='led'||T.st==='done'||T.st==='dead').map(T=>T.st==='dead'?-T.d.slot - 1:T.d.slot):[];// 죽은 사람 = -(칸+1)
    X.ck=b;X.cpd=JSON.parse(JSON.stringify(d));
    const s=G.story;try {if(s&&s.cp&&s.cp(2,b,d)) s.cpToast&&s.cpToast();} catch (e){G.err('[story2] cp ' + e);}
 }
  const xck=()=>{if(X.ck&&RESUME.includes(X.ck)) return X.ck;const n=lv(S.beat);return n>=4?'drag':n>=2?'search':n>=1?'house':'gather';};
  function fail(why){// 실패 카드 (담담한 암전 · 다치지 않음) — 다시 하기 = 마지막 체크포인트
    if(S.dead||!S.on) return;S.dead=1;XD.fails++;ui.fd&&ui.fd.classList.remove('ng');X.dT=0;X.qte=null;X.frz=0;X.fz=null;X.run=null;X.mq=null;S.drag=0;S.fix=null;
    ui.fr&&(ui.fr.textContent=why);ui.fd&&(ui.fd.style.display='grid');S.bkT=.6;S.bkR=1.2;
    ui.p&&(ui.p.style.display='none');ui.m&&(ui.m.style.display='none');xtoast('',0);
    document.pointerLockElement&&document.exitPointerLock();
    try {G.story&&G.story.dhelp&&G.story.dhelp('2:' + xck(),ui.fd,retry);} catch (e){G.err('[story2] dhelp ' + e);}
    NGH()&&G.coop.f2(why);// 온라인: 손님도 같은 실패 카드 (다시 하기는 방장만)
 }
  function retry(){if(!S.dead||NGG()) return;XD.retries++;const b=xck(),d=X.ck===b?X.cpd:null;ui.fd&&(ui.fd.style.display='none');
    NGH()&&G.coop.jump2(b,{cp:{kept:d&&Array.isArray(d.kept)?d.kept:[]}});// 온라인 방장: 손님도 같은 체크포인트로 (장비는 각자)
    go(b,{cp:d||{}});}

  /* ── gather: HOLD 시작 · 끝 ── */
  function xgo(){
    S.beat='gather';S.walk=1;S.cm='fp';G.people.fp.on=1;X.on=1;if(!X.T) xplace([]);
    X.gS=W.guards[6];X.gN=W.guards[5];// 광장 경비병 둘이 남쪽 · 북쪽 초소로
    X.gS&&walk(X.gS,[[1,-12],[.5,-17],[1.5,-22],[3,-28]].map(w3),1.6,P=>{P.yaw=PI;P.look=null;});
    X.gN&&walk(X.gN,[[4.5,17],[6.3,22],[6.8,27.5],[6.5,30]].map(w3),1.6,P=>{P.yaw=.4;P.look=null;});
    ui.h&&(ui.h.style.opacity=1);later(9,()=>ui.h&&(ui.h.style.opacity=0));
    gate('gather');xcp('gather');
 }
  function xdone(){S.gd=1;S.walk=0;X.on=0;X.run=null;X.qte=null;X.mq=null;gate(null);xtoast('',0);for(const g of [X.gS,X.gN]) g&&!g.xl&&xgback(g);}
  function xgback(g){// 경비병: 모으기가 끝났으면 광장 제자리로, 아니면 초소로
    const i=W.guards.indexOf(g),q=K().guards[i];if(!q) return;
    const lane=g===X.gS?LANE.S:LANE.N,post=g===X.gS?[3,-28]:[6.5,30],far=H(g.p[0],g.p[2])>17;
    if(S.gd) walk(g,(far?trim2(g.p,lane.slice().reverse()):[]).map(w3).concat([at(q)]),1.5,P=>{P.yaw=q[3];P.look=centre();});
    else walk(g,(far?[]:lane.slice(0,4)).concat([post]).map(w3),1.6,P=>{P.yaw=g===X.gS?PI:.4;});
 }
  const trim2=(p,L)=>{let k=0,bd=1e9;L.forEach((q,i)=>{const d=H(q[0] - p[0],q[1] - p[2]);if(d<=bd){bd=d;k=i;}});return L.slice(k);};
  function xwin(){// 시험 훅: 모두 데려온 것으로 · 고혁명 곁 조건 없이 HOLD 가 풀림 → SC[8] 부터 대본 그대로
    if(!X.on||!X.T) return false;X.run=null;X.qte=null;
    for(const g of [X.gS,X.gN]) if(g){g.fol=null;g.xl=0;g.wp=null;}
    for(const T of X.T) if(T.st!=='done'){kneelAt(T.P,slotQ(T));T.st='done';}
    X.win=1;return true;
 }

  /* ── 목표 줄 · 경로 (봇) ── */
  function xobj(g){
    if(g==='gather'){
      if(X.run||X.rn) return '도망자를 잡아라';
      if(X.T&&X.T.some(T=>T.st==='hold'&&mineT(T))) return '경비병이 올 때까지 붙잡고 있어라';
      const n=nDel(),N=X.T?X.T.length:XV.length;
      return n<N?`마을 주민을 광장에 모아라 (${n}/${N})`:'고혁명 동무에게 돌아가라';
   }
    if(g==='search') return `${OBJ.search} (${X.sA?mn(X.sA.size,XT.need):0}/${XT.need})`;
    if((g==='wall'||g==='grab')&&(X.dg||X.rn)){
      if(X.run||X.rn) return '도망자를 잡아라';
      if(!X.dg) return OBJ[g];
      const r=Math.ceil(X.dg.lim - X.dg.t);return OBJ[g] + (r<=XT.show?` · ${Math.max(0,r)}초`:'');
   }
    return OBJ[g];
 }
  function xspots(h,keys){// 봇: 집 가운데(문 안)에서 수색 자리를 차례로
    const hub=out(h,-1.2),p=[out(h,1),out(h,0),hub];
    for(const k of keys){const s=(h.spots||[]).find(q=>q.k===k);if(!s) continue;p.push(...s.via,s.p,...s.via.slice().reverse(),hub);}
    return p.map(cp3);
 }
  function xgate(g){
    if(g==='gather') S.path=[];
    if(g==='search'){X.sA=X.sA||new Set();S.path=xspots(hs(iA()),['jar','stove','sacks','wardrobe','chest','bedding']);}
    if(g==='withko'){X.sB=X.sB||new Set();xko();const A=hs(iA()),B=hs(iB());S.path=[out(A,-1.2),out(A,0),out(A,1.4),out(B,1.4)].concat(xspots(B,['jar','sacks'])).map(cp3);}
    if(g==='wall'&&X.dg&&X.dg.back) S.path=trim(X.dg.back).map(cp3);
 }
  function xko(){// 고혁명이 말없이 집 B 의 장롱 · 부뚜막을 살핌 (1.5초씩)
    if(X.koS||!W.ko) return;X.koS=1;const h=hs(iB()),sp=k=>(h.spots||[]).find(s=>s.k===k),a=sp('wardrobe'),b=sp('stove'),hub=out(h,-1.2);if(!a||!b) return;
    const ok=()=>S.g==='withko'&&!S.f.found;
    walk(W.ko,[out(h,0),hub,a.p],1.2,P=>{if(!ok()) return;P.yaw=yawTo(P.p,a.f);P.look=a.f.slice();
      later(1.5,()=>{if(ok()) walk(P,[hub,b.p],1.2,Q=>{if(!ok()) return;Q.yaw=yawTo(Q.p,b.f);Q.look=b.f.slice();later(1.5,()=>{if(ok()) Q.look=me.p;});});});});
 }
  function xhome(){// 봇: 마을 밖이면 가장 가까운 길(LANE)로 광장에 돌아옴
    if(H(me.p[0],me.p[2])<17) return [];
    let L=null,k=0,bd=1e9;for(const n in LANE) LANE[n].forEach((q,i)=>{const d=H(q[0] - me.p[0],q[1] - me.p[2]);if(d<bd){bd=d;L=LANE[n];k=i;}});
    return L.slice(0,k + 1).reverse().map(w3);
 }
  function xbot(){// 봇 계획 (gather): 도주자 → 붙잡고 기다림 → 호송 따라가기 → 가장 가까운 주민 → 고혁명
    if(X.run){xchase();return;}
    if(X.T.some(T=>T.st==='hold'&&mineT(T))){S.path=[];return;}
    const e=X.T.find(T=>T.st==='esc'&&mineT(T));
    if(e){const P=e.P,p=xtrail(e.tr||[]).filter(q=>dxz(q,P.p)>1.6);S.path=p.length?p:dxz(me.p,P.p)>2.2?[P.p.slice()]:[];X.bk=null;return;}// 호송: 주민이 걸어온 자국을 따라 (벽 너머로 질러가지 않음)
    if(X.frz>0) return;
    let T=null,bd=1e9;for(const t of X.T) if(t.st==='home'&&(t.known||t.d.office||t.d.area&&nDel()>=XT.area||t.d.bolt)){const d=dxz(me.p,t.P.p);if(d<bd){bd=d;T=t;}}
    if(!T&&X.T.some(t=>t.st==='home')) T=X.T.find(t=>t.st==='home');
    const vs=VL().S||{},key=T?T.d.id + ':' + (T.known?1:0) + ':' + (vs.office?1:0):nDel()>=X.T.length?'ko':'wait';
    if(key===X.bk&&S.path&&S.path.length) return;X.bk=key;
    const pre=xhome();
    if(!T){S.path=nDel()>=X.T.length&&W.ko?trim(pre.concat([W.ko.p.slice()])):[];return;}
    const d=T.d,O=OFC();
    if(d.office){// 문 앞 → (문을 부순 뒤) 안 → 자루 자리 · 찾았으면 그 사람
      const s=O.spots.find(q=>q.k==='sacks');
      S.path=trim(pre.concat(d.app.map(w3),[out(O,1.2)],vs.office?[out(O,0),out(O,-1.2),...s.via,T.known?T.P.p.slice():s.p]:[]));return;
   }
    S.path=trim(pre.concat(d.app.map(w3),[T.known?T.P.p.slice():w3(d.area&&!T.known?d.area:d.home)]));
 }

  /* ── gather: 주민 · 호송 · 도주 · 붙잡기 ── */
  function xescRoute(T){
    const d=T.d;
    if(d.office){const O=OFC(),s=O.spots.find(q=>q.k==='sacks');return [...(s?s.via:[]),out(O,-1.2),out(O,0),out(O,1.4),w3([-3.4,21.4]),w3([-3.5,19]),w3([-3,14]),slotQ(T)].map(cp3);}
    return [...d.esc.map(w3),...(d.post?[]:[slotQ(T).slice()])];
 }
  function xescort(T,by){const P=T.P;T.own=by|0;T.st='esc';T.lk=0;T.pz=0;T.ri=0;T.r=xescRoute(T);T.tr=[P.p.slice()];P.look=null;P.pose='walk';by||G.sfx.play('click',{gain:.3,rate:.6});}// by = 온라인 손님 번호 (그 사람을 따라감)
  const xtrail=L=>{let k=0,bd=1e9;L.forEach((q,i)=>{const d=dxz(me.p,q);if(d<=bd){bd=d;k=i;}});const r=L.slice(k + 1);while (r.length&&dxz(me.p,r[0])<1) r.shift();return r.map(cp3);};// 봇: 자국 가운데 가장 가까운 점 다음부터 (1 m 안의 점은 건너뜀 — bot() 이 .8 m 안의 점을 지우고 멈추므로)
  function xchase(){const R0=X.run;S.path=xtrail(R0.F.slice(0,R0.j)).concat([R0.P.p.slice()]);}// 봇 추격: 도주자가 지나온 길점 → 도주자
  function xarrive(T){// 호송 끝: 칸에 무릎 · V2 는 남쪽 초소에서 경비병이 넘겨받아 칸까지
    const P=T.P,q=slotQ(T),g=X.gS;
    if(T.d.post&&g){T.st='led';g.xl=1;g.fol=P;walk(P,[[1.5,-22],[.5,-17],[0,-10]].map(w3).concat([at(q)]),1.05,Q=>{kneelAt(Q,q);g.fol=null;g.xl=0;xgback(g);},'walk');}
    else{kneelAt(P,q);T.st='done';}
    xdelivered();
 }
  function xdelivered(){XD.del++;G.sfx.play('click',{gain:.25,rate:.4});xcp('gather');}
  function xbolt(T,F){// 달아남: F = [지금 자리, …달아나는 길]
    const P=T.P;T.rest=T.st==='esc'?T.r:null;T.st='run';P.look=null;XD.bolt++;
    X.run={P,T,F:F.map(cp3),r:F.slice(1).map(cp3),j:1,t:0,lim:XT.flee*re()};
    G.sfx.play('click',{gain:.4,rate:.9});
 }
  function hitRun(P,part){// 1.08 G.arms onHit: 도망자만 — 머리 = 죽음 · 몸 · 팔다리 = 넘어짐 (온라인 손님 = 방장에게 알림)
    if(!P||P.dead) return 0;
    if(NGG()){const r=X.rn;r&&r.P===P&&a2({a:'shot',h:part==='head'?1:0});return 0;}
    const R0=X.run;if(!R0||R0.P!==P) return 0;
    return xshot(part==='head');
 }
  function blast2(p,r,f){// 1.12 수류탄 · 화염병 (G.arms onBlast): 달아나는 사람만 (주민 · 대본 인물 · 친구는 맞지 않음) — 치명(100 이상) = 머리처럼 죽음 · 아니면 넘어짐 (온라인 손님 = 방장에게 'shot')
    const P=NGG()?X.rn&&X.rn.P:X.run&&X.run.P;if(!P||P.dead||!Array.isArray(p)) return 0;
    const c=[P.p[0],P.p[1] + 1.1,P.p[2]],v=[c[0] - p[0],c[1] - p[1],c[2] - p[2]],d=H(v[0],v[1],v[2]);if(!(d<r)) return 0;
    const t=d>.05?vc('ray',p,[v[0]/d,v[1]/d,v[2]/d],d):d;if(Number.isFinite(t)&&t<d - .3) return 0;// 벽 · 집 뒤 = 안 맞음
    const hd=f(d)>=100;if(NGG()){a2({a:'shot',h:hd?1:0});return 0;}
    return xshot(hd)===2?1:0;
 }
  function cuff2(P){// 1.12 수갑 (G.arms onCuff): 달아나는 사람 = [E] 붙잡기와 같은 길 (붙잡은 뒤는 이야기 그대로 — 손들기 · 경비병 · 끌고 가기) · 온라인 손님 = 방장에게 'catch'
    if(!P||P.dead||!free()) return 0;
    if(NGG()){const r=X.rn;if(!r||r.P!==P||!r.ok||dxz(me.p,P.p)>2.6) return 0;me.kick=.5;a2({a:'catch'});return 1;}
    const R0=X.run;if(!R0||R0.P!==P||!(R0.dn||R0.t>=(R0.gr||0))||dxz(me.p,P.p)>2.6) return 0;
    xcatch();return 1;
 }
  function xshot(hd){// 방장 · 혼자: 도주자를 맞힘
    const R0=X.run;if(!R0) return 0;const P=R0.P;XD.shot=(XD.shot||0) + 1;
    if(hd){
      X.run=null;X.mq=null;P.dead=true;P.pose='dead';P.look=null;P.wp=null;XD.kill=(XD.kill||0) + 1;
      if(R0.drag){fail('끌고 갈 사람이 죽었다');return 2;}
      const T=R0.T;T.st='dead';T.own=0;T.rest=null;xcp('gather');return 2;
   }
    if(!R0.dn){R0.dn=1;R0.dt=0;P.pose='stumble';P.wp=null;G.sfx.play('hit',{gain:.2,rate:.6});}
    return 1;
 }
  function xrun(dt){
    const R0=X.run,P=R0.P;
    if(R0.dn){R0.dt=(R0.dt||0) + dt;P.pose=R0.dt<1.4?'stumble':'cower';P.vis=true;P.wp=null;X.mq=P.p;if(S.bot) xchase();return;}// 1.08: 총에 맞아 넘어짐 — 그 자리에서 [E] 로 붙잡기 (달아나는 시간도 멈춤)
    R0.t+=dt;
    const sp=XT.run0 - (XT.run0 - XT.run1)*mn(1,R0.t/XT.runT),n0=R0.r.length;
    P.pose='run';P.vis=true;P.wp=null;
    if(n0) xmove(P,R0.r,sp,dt);
    R0.j+=n0 - R0.r.length;X.mq=P.p;
    if(R0.t>R0.lim||H(P.p[0],P.p[2])>XT.esc0) return fail('도주자를 놓쳤다');
    if(S.bot) xchase();
 }
  function xcatch(by){// [E] 붙잡기: 달아난 길을 거꾸로 (지나온 점은 걸어 본 길 — 벽을 지나지 않음) · by = 붙잡은 온라인 손님 (끌려가던 사람은 방장만)
    const R0=X.run;if(!R0) return;X.run=null;X.mq=null;XD.catch++;
    const P=R0.P,back=R0.F.slice(0,R0.j).reverse().map(cp3);by||(me.kick=.5,G.sfx.play('hit',{gain:.18,rate:.5}));
    if(R0.drag){X.dw=by|0;by||(S.drag=1,S.pr=1);P.pose='drag';P.look=null;const x=line(),q=dPos()||me.p;X.dg.d0=dxz(q,x.l);X.dg.back=back.concat([x.l.slice()]);if(S.bot) S.path=X.dg.back.map(cp3);return;}// 1.08: 붙잡은 사람이 다시 끄는 사람
    const T=R0.T;T.own=by|0;
    if(T.d.guard){T.st='hold';T.ht=0;T.q=0;T.qAt=XT.qteAt[0] + R()*(XT.qteAt[1] - XT.qteAt[0]);T.Fr=R0.r.map(cp3);T.back=back.concat(T.back||[]);P.pose='handsup';xguard(T);}
    else{T.st='esc';T.r=back.concat(T.rest||[]);T.rest=null;T.pz=.8;T.lk=0;T.tr=[P.p.slice()];P.pose='handsup';}
 }
  function xguard(T){// 북쪽 경비병이 붙잡힌 곳으로 (15~20초 안에 닿게 빠르기를 맞춤)
    const g=X.gN,P=T.P;if(!g) return;
    const atPost=dxz(g.p,w3([6.5,30]))<3,pts=(atPost?T.back.slice().reverse():[]).map(cp3),pv=pts.length?pts[pts.length - 1]:g.p,v=[pv[0] - P.p[0],pv[2] - P.p[2]],n=H(v[0],v[1])||1;
    pts.push(at([P.p[0] + v[0]/n*.9,0,P.p[2] + v[1]/n*.9]));
    const sp=cl(plen(g.p,pts)/XT.guard,1.4,3.6);g.xl=1;
    walk(g,pts,sp,Q=>{if(T.st==='hold'&&dxz(Q.p,P.p)<2.5) xlead(T,Q);},sp>2.2?'run':'walk');
 }
  function xlead(T,g){// 경비병이 데리고 칸으로 (기존 끌어내기의 fol)
    const P=T.P,q=slotQ(T);T.st='led';g.fol=P;
    walk(P,T.back.map(cp3).concat(T.d.esc.map(w3),[at(q)]),1.3,Q=>{kneelAt(Q,q);g.fol=null;g.xl=0;xgback(g);},'drag');
    xdelivered();
 }
  function xfound5(by){// 관리위원회 자루 뒤: 숨어 있던 사람이 보임 · by = 찾은 온라인 손님 (방장 카메라는 그대로)
    const T=X.T&&X.T.find(t=>t.d.office);if(!T||T.known) return;const O=OFC(),s=O.spots.find(q=>q.k==='sacks'),h=O.hide,o=by&&NGH()?G.coop.who(by):null;
    T.known=1;const P=T.P;P.vis=true;P.p=col([s.p[0] + (h[0] - s.p[0])*.35,0,s.p[2] + (h[2] - s.p[2])*.35],.25);P.yaw=yawTo(P.p,o?o.p:me.p);P.pose='cower';
    if(by) return;
    S.fix=at(P.p,.7);S.fixF=S.t + 1.2;
 }
  function xgather(dt){
    const n=nDel(),PL=xpl();let near=null,nd=1e9,esc=null;// PL = 나 + 온라인 손님 (혼자면 나만 → 1.06 그대로)
    for(const T of X.T){
      const P=T.P,d=dxz(me.p,P.p);
      if(T.st==='home'){
        if(!T.known&&!T.d.office&&PL.some(o=>dxz(o.p,P.p)<XT.see&&xlos(P,o.p))){T.known=1;P.vis=true;}
        if(T.d.bolt&&!X.run&&PL.some(o=>dxz(o.p,P.p)<T.d.bolt)){xbolt(T,[P.p.slice(),...T.d.flee.map(w3)]);continue;}
        const q=T.known?P.p:T.d.area&&n>=XT.area?w3(T.d.area):T.d.office?out(OFC(),.9):null;
        if(q&&d<nd){nd=d;near=q;}
     } else if(T.st==='esc'){
        const o=xown(T);if(!o){xfree(T);continue;}const od=dxz(o.p,P.p);// 데려가는 사람 (나 · 손님)
        mineT(T)&&(esc=T);
        if(T.pz>0){T.pz-=dt;if(T.pz<=0) P.pose='walk';continue;}
        if(od>XT.wait){P.pose='stand';P.yaw+=wrap(yawTo(P.p,o.p) - P.yaw)*mn(1,dt*3);}
        else{P.pose='walk';const n0=T.r.length;if(xmove(P,T.r,T.d.sp||XT.esc,dt)){xarrive(T);continue;}T.ri+=n0 - T.r.length;const L=T.tr&&T.tr[T.tr.length - 1];L&&dxz(L,P.p)>.6&&T.tr.push(P.p.slice());}
        const a=ab(wrap(yawTo(o.p,P.p) - o.yaw))*180/PI;T.lk=a>XT.look?(T.lk||0) + dt:0;
        if(!X.run&&T.ri>=(T.d.nb||0)&&(od>XT.lag||T.lk>XT.lookT*re())) xbolt(T,[P.p.slice(),...T.d.flee.map(w3)]);
     } else if(T.st==='hold'){
        const o=xown(T);if(!o){xfree(T);continue;}
        T.ht+=dt;P.yaw+=wrap(yawTo(P.p,o.p) - P.yaw)*mn(1,dt*3);
        const again=()=>{if(T.st!=='hold') return;xbolt(T,[P.p.slice(),...T.Fr]);const g=X.gN;if(g){g.wp=null;g.pose='stand';}};
        if(dxz(o.p,P.p)>XT.hold3 + (T.own?1:0)) again();// 온라인 손님이 붙잡음: 받은 자리가 늦으니 1 m 여유 (혼자 = 그대로)
        else if(!T.q&&T.ht>=T.qAt){T.q=1;xqte(again,T.own,T);}
     }
   }
    X.mq=X.run?X.run.P.p:X.T.some(T=>T.st==='hold'&&mineT(T))?null:esc&&esc.st==='esc'?esc.r[esc.r.length - 1]||null:n>=X.T.length?W.ko&&W.ko.p:near;
    if(S.bot) xbot();
 }
  function xnear(sp,set,inn){let b=null,bd=XT.spot;for(const s of sp||[]){if(set.has(s.k)||inn&&!inn(s)) continue;const d=dxz(me.p,s.p);if(d<bd){bd=d;b=s;}}return b;}
  function xsearch(s,set,house){X.frz=XT.srch;X.fz={s,set,house};S.fix=s.f.slice();S.fixF=S.t + XT.srch;XD.srch++;G.sfx.play('click',{gain:.35,rate:.5});G.sfx.play('door',{gain:.12,rate:1.6});}
  function xsearched(){// 수색 1초 끝: 숨은 사람 (집 B 자루 · 관리위원회 자루) 아니면 '비었음'
    const z=X.fz;X.fz=null;S.fix=null;if(!z) return;z.set.add(z.s.k);NGG()&&a2({a:'srch',h:z.house,k:z.s.k});// 온라인 손님: 방장이 셈
    if(z.house==='B'&&z.s.k==='sacks'){S.f.found=1;return;}
    if(z.house==='O'&&z.s.k==='sacks'){xfound5();return;}
    xtoast('비었음',XT.toast);
 }
  function xact(){// [E] 상호작용 (1.06) — 없으면 null, 기존 것(문 · 끌고 가기)에 맡기면 undefined
    if(S.dead||X.frz>0) return null;
    const gu=NGG();// 온라인 손님: 판정은 방장에게 부탁 (a2) — 보이는 것은 방장 상태(X.rn · X.T · X.qte)
    if(X.qte&&(X.qte.own|0)===myId()) return ['[E] 꽉 붙잡기',gu?()=>{X.qte=null;me.kick=.4;a2({a:'qok'});}:xqok];
    if(gu){const r=X.rn;if(r&&r.ok&&r.P&&dxz(me.p,r.P.p)<XT.grab) return ['[E] 붙잡기',()=>{me.kick=.5;a2({a:'catch'});}];}
    else if(X.run&&(X.run.dn||X.run.t>=(X.run.gr||0))&&dxz(me.p,X.run.P.p)<XT.grab) return ['[E] 붙잡기',()=>xcatch()];
    const g=S.g;
    if(g==='gather'){
      if(!X.T||X.run||X.rn||X.T.some(T=>(T.st==='esc'||T.st==='hold')&&mineT(T))) return null;
      for(const T of X.T) if(T.st==='home'&&T.known&&!T.d.bolt&&dxz(me.p,T.P.p)<XT.take) return ['[E] 광장으로 데려가기',gu?()=>a2({a:'take',s:T.d.slot}):()=>xescort(T)];
      const O=OFC(),t5=X.T.find(T=>T.d.office),vs=VL().S||{};
      if(O&&t5&&t5.st==='home'&&!t5.known){
        if(!vs.office) return dxz(me.p,out(O,.9))<1.8?['[E] 문 부수기',()=>{me.kick=1;G.sfx.play('door');gu?a2({a:'office'}):vc('breakOffice');}]:null;
        const s=vc('inOffice',me.p)?xnear(O.spots,X.sO||(X.sO=new Set())):null;return s?['[E] 수색하기',()=>xsearch(s,X.sO,'O')]:null;
     }
      return null;
   }
    if(g==='search'){const s=xnear(hs(iA()).spots,X.sA||(X.sA=new Set()));return s?['[E] 수색하기',()=>xsearch(s,X.sA,'A')]:null;}
    if(g==='withko'){if(S.f.found) return null;const s=inside(me.p)===iB()?xnear(hs(iB()).spots,X.sB||(X.sB=new Set())):null;return s?['[E] 수색하기',()=>xsearch(s,X.sB,'B')]:null;}
    return undefined;
 }
  function xqte(miss,own,T){own|=0;X.qte={t:0,w:XT.qte*re() + (own?.3:0),miss,own,T};own||G.sfx.play('click',{gain:.5,rate:1.4});}// own = 온라인 손님 (그 사람의 [E] · 오가는 시간 .3초 더)
  function xqok(by){X.qte=null;XD.qte++;by||(me.kick=.4,G.sfx.play('hit',{gain:.12,rate:.6}));}

  /* ── drag: 몸부림 · 뿌리침 · 제한 시간 ── */
  function xgrab0(){X.dg={t:0,lim:XT.lim*re(),q1:0,brk:0,q2:0,d0:0,back:null};}
  function xbreak(){// 뿌리치고 달아남 (집 B 안이면 문으로 나가서) — AKM 은 그대로 든 채 (CONTRACT v4)
    const V=W.vic,D=X.dg;if(!V||!D||X.run) return;D.brk=1;S.drag=0;const w=DW();X.dw=-1;
    const B=hs(iB()),pre=inside(V.p)===iB()?[out(B,-.3),out(B,.6),out(B,2)]:[];
    let k=0;if(!pre.length){let bd=1e9;DRF.forEach((q,i)=>{const e=H(q[0] - V.p[0],q[1] - V.p[2]);if(e<bd){bd=e;k=i;}});}
    const F=[V.p.slice(),...pre,...DRF.slice(k).map(w3)];
    X.run={P:V,F,r:F.slice(1).map(cp3),j:1,t:0,lim:XT.flee*re(),drag:1,gr:XT.slip};XD.bolt++;
    V.pose='run';V.look=null;w>0||(me.kick=.8,G.sfx.play('hit',{gain:.3,rate:.7}));
 }
  function xdrag(dt){
    const D=X.dg;if(!W.vic) return;
    if(!X.run){D.t+=dt;if(D.t>=D.lim) return fail('시간이 다 됐다');}
    const p=dPos(),w=DW()>0?DW():0;if(!drg()||X.qte||!p) return;// 1.08: 끄는 사람 (온라인 손님이면 그 사람 자리 · 꽉 붙잡기도 그 사람)
    if(!D.q1&&D.t>=XT.q1){D.q1=1;xqte(()=>{XD.qmiss++;xbreak();},w);}
    else if(!D.brk&&inside(p)!==iB()&&dxz(p,hs(iB()).door)>=XT.brk) xbreak();
    else if(D.brk&&D.d0>0&&!D.q2&&dxz(p,line().l)<=D.d0/2){D.q2=1;xqte(()=>{XD.qmiss++;xbreak();},w);}
 }

  /* ── 매 프레임 (실제 dt) ── */
  function xstep(dt){
    if(X.tq>0&&(X.tq-=dt)<=0&&ui.q) ui.q.style.opacity=0;
    if(S.dead){if(S.bot&&(X.dT=(X.dT||0) + dt)>XT.botRe) retry();return;}
    if(X.frz>0&&(X.frz-=dt)<=0) xsearched();
    if(X.qte&&(X.qte.t+=dt)>X.qte.w){const f=X.qte.miss;X.qte=null;f&&f();}
    if(S.walk&&S.cm==='fp'){// 작전 구역
      const r=H(me.p[0],me.p[2]);if(X.run) X.far=1;else if(r<XT.bound) X.far=0;
      if(r>(X.far?XT.boundC:XT.bound)){X.bt=(X.bt||0) + dt;xtoast(`작전 구역으로 돌아가라 (${Math.max(0,Math.ceil(XT.boundT - X.bt))})`,.3);if(X.bt>=XT.boundT) return fail('작전 구역을 벗어났다');}
      else X.bt=0;
   }
    if(X.run){xrun(dt);if(S.dead) return;}
    if(X.on&&X.T) xgather(dt);
    if(X.dg){if(S.g==='grab'||S.g==='wall') xdrag(dt);else X.dg=null;}
    if(S.g&&!S.dead&&ui.o){const o=xobj(S.g);if(o&&o!==X.obj){X.obj=o;ui.o.textContent='▸ ' + o;ui.o.style.opacity=1;}}
 }
  function xstepG(dt){// 온라인 손님 (1.08): 판정 없음 — 알림 · 수색(1초) · 작전 구역 (밖에 오래 있으면 실패 대신 광장으로) · 표지 · 목표 줄만
    if(X.tq>0&&(X.tq-=dt)<=0&&ui.q) ui.q.style.opacity=0;
    if(S.dead) return;
    if(X.frz>0&&(X.frz-=dt)<=0) xsearched();
    if(S.walk&&S.cm==='fp'){
      const r=H(me.p[0],me.p[2]);if(X.rn) X.far=1;else if(r<XT.bound) X.far=0;
      if(r>(X.far?XT.boundC:XT.bound)){X.bt=(X.bt||0) + dt;xtoast(`작전 구역으로 돌아가라 (${Math.max(0,Math.ceil(XT.boundT - X.bt))})`,.3);
        if(X.bt>=XT.boundT){const k=K();X.bt=0;me.p=at(mine(k.start,k.start[3]));me.yaw=k.start[3];me.j={};xtoast('',0);}}
      else X.bt=0;
   }
    X.mq=X.rn?X.rn.P&&X.rn.P.p||null:X.on&&X.T?xmqG():null;
    if(S.g&&ui.o){const o=xobj(S.g);if(o&&o!==X.obj){X.obj=o;ui.o.textContent='▸ ' + o;ui.o.style.opacity=1;}}
 }
  function xmqG(){// 온라인 손님의 표지: 내가 데려가는 주민의 칸 · 다 모았으면 고혁명 · 아니면 가장 가까운 주민 (host xgather 와 같은 규칙)
    const m=X.T.find(T=>(T.st==='esc'||T.st==='hold')&&mineT(T));
    if(m) return m.st==='hold'?null:m.d.post?w3([3,-28]):slotQ(m);
    const n=nDel();if(n>=X.T.length) return W.ko&&W.ko.p||null;
    let near=null,nd=1e9;
    for(const T of X.T){if(T.st!=='home') continue;const q=T.known?T.P.p:T.d.area&&n>=XT.area?w3(T.d.area):T.d.office?out(OFC(),.9):null;const d=q?dxz(me.p,q):1e9;if(d<nd){nd=d;near=q;}}
    return near;
 }

  /* ── 온라인 (1.08 · mod_coop 이 부름) ── */
  const STN=['home','esc','run','hold','led','done','dead'],FAILS=['도주자를 놓쳤다','작전 구역을 벗어났다','시간이 다 됐다','끌고 갈 사람이 죽었다'];
  function netAct(pid,m){// 방장: 손님의 [E] 부탁 — 관문 · 상태 · 거리를 여기서 다시 확인 (거리는 방장이 받은 그 손님 자리 + 1.5 m 여유)
    if(!S.on||S.dead||!m||typeof m.a!=='string') return;
    const o=NGH()&&G.coop.who(pid);if(!o) return;const p=o.p,vs=VL().S||{};
    if(m.a==='door'){if(S.g==='door'&&!S.f.door&&dxz(p,out(hs(iA()),.9))<3.3){door(iA(),1);S.f.door=1;}return;}
    if(m.a==='grab'){if((S.g==='grab'||S.g==='wall'&&!X.run)&&!drg()&&W.vic&&W.vic.vis&&dxz(p,W.vic.p)<2.4 + 1.5) dragStart(pid);return;}// 1.08: 손님이 끌고 감
    if(m.a==='ch'){if(S.g==='choice'&&!S.choice&&pid===chooser()&&(m.c==='execute'||m.c==='refuse')){S.choice=m.c;ui.c.style.display='none';G.coop.c2(m.c);}return;}// 1.08: 데려온 손님이 고름
    if(!XON()) return;
    if(m.a==='take'){const T=X.T&&X.T.find(t=>t.d.slot===m.s);
      if(S.g==='gather'&&X.on&&T&&T.st==='home'&&T.known&&!T.d.bolt&&!X.run&&!X.T.some(t=>(t.st==='esc'||t.st==='hold')&&(t.own|0)===pid)&&dxz(p,T.P.p)<XT.take + 1.5) xescort(T,pid);return;}
    if(m.a==='catch'){const R0=X.run;if(R0&&(R0.dn||R0.t>=(R0.gr||0))&&dxz(p,R0.P.p)<XT.grab + 2) xcatch(pid);return;}// 붙잡은 뒤 3 m 안 (hold3) · 끌려가던 사람도 (그 손님이 다시 끔)
    if(m.a==='shot'){const R0=X.run;if(R0&&!R0.P.dead&&dxz(p,R0.P.p)<150) xshot(!!m.h);return;}// 1.08: 손님이 도망자를 맞힘 (머리 = 1)
    if(m.a==='qok'){if(X.qte&&X.qte.own===pid) xqok(pid);return;}
    if(m.a==='office'){const O=OFC(),t5=X.T&&X.T.find(t=>t.d.office);if(S.g==='gather'&&X.on&&O&&t5&&t5.st==='home'&&!t5.known&&!vs.office&&dxz(p,out(O,.9))<3.3) vc('breakOffice');return;}
    if(m.a==='srch'){
      const h=m.h==='A'?hs(iA()):m.h==='B'?hs(iB()):m.h==='O'?OFC():null,s=h&&(h.spots||[]).find(q=>q.k===m.k);if(!s||dxz(p,s.p)>XT.spot + 1.5) return;
      if(m.h==='A'&&S.g==='search') (X.sA=X.sA||new Set()).add(s.k);
      else if(m.h==='B'&&S.g==='withko'&&!S.f.found){(X.sB=X.sB||new Set()).add(s.k);s.k==='sacks'&&(S.f.found=1);}
      else if(m.h==='O'&&S.g==='gather'&&X.on&&vs.office){(X.sO=X.sO||new Set()).add(s.k);s.k==='sacks'&&xfound5(pid);}
   }
 }
  function xdragNet(dt){// 1.08 온라인 방장: 손님이 끄는 사람 = 그 사람 0.8 m 앞 (받은 자리 · 방향) · 그 사람이 나가거나 자리를 비우면 2초 뒤 놓아줌 · 고르는 사람이 없어지면 3초 뒤 방장이 고름
    const w=DW();if(w<=0){X.dwL=0;return;}
    if((S.g==='grab'||S.g==='wall')&&W.vic&&!X.run){
      const o=G.coop.who(w);if(!o){if((X.dwL=(X.dwL||0) + dt)>2){X.dw=-1;X.dwL=0;W.vic.pose='cower';}return;}
      X.dwL=0;const V=W.vic;V.p=col([o.p[0] + sin(o.yaw)*.8,me.p[1],o.p[2] + cos(o.yaw)*.8],.25);V.yaw+=wrap(o.yaw - V.yaw)*mn(1,dt*8);return;
   }
    if(S.g==='choice'&&!S.choice){if(G.coop.who(w)) X.dwL=0;else if((X.dwL=(X.dwL||0) + dt)>3){X.dw=-1;X.dwL=0;cUI();}}
 }
  function netClock(t){// 늦게 온 손님: 방장의 대본 시계로 (줄 · 기다림 · 시선 시각을 함께 옮김 — 그래야 줄이 잘리지 않음)
    const d=+t - S.t;if(!(d>0&&d<1e5)) return;
    S.t+=d;S.nx<1e8&&(S.nx+=d);S.lineEnd+=d;S.gt+=d;S.fixF<1e8&&(S.fixF+=d);for(const w of wait) w[0]+=d;
 }
  function netState(){// 방장 → 손님 (바뀔 때 · 2초마다): 주민 [칸, 상태, 보임, 주인] · 도주자 [칸(-1 = 끌려가던 사람), 끌기, 붙잡을 수 있음] · QTE 주인 · 수색한 곳 · 문/발견
    const R0=X.run;
    return {T:X.T?X.T.map(T=>[T.d.slot,Math.max(0,STN.indexOf(T.st)),T.known?1:0,T.own|0]):[],
      rn:R0?[R0.T?R0.T.d.slot:-1,R0.drag?1:0,R0.dn||R0.t>=(R0.gr||0)?1:0]:null,q:X.qte?X.qte.own|0:-1,
      sA:X.sA?[...X.sA]:[],sB:X.sB?[...X.sB]:[],sO:X.sO?[...X.sO]:[],f:(S.f.door?1:0)|(S.f.found?2:0),dw:DW()};
 }
  function netApply(m){// 손님: 방장 상태를 내 거울에 (숫자 · 짧은 이름만 — 이상한 값은 버림)
    if(!S.on||!m) return;
    if(Array.isArray(m.T)&&X.T) for(const r of m.T){if(!Array.isArray(r)) continue;const T=X.T.find(t=>t.d.slot===r[0]);if(!T) continue;T.st=STN[r[1]|0]||'home';T.known=!!r[2];T.own=r[3]|0;}
    const rn=Array.isArray(m.rn)?m.rn:null,rt=rn&&(rn[0]<0?null:X.T&&X.T.find(t=>t.d.slot===rn[0]));
    X.rn=rn?{P:rn[0]<0?W.vic:rt?rt.P:null,drag:!!rn[1],ok:!!rn[2]}:null;
    const k=myId(),q=m.q|0;
    if(k>0&&q===k){if(!X.qte){X.qte={t:0,w:9,own:k};G.sfx.play('click',{gain:.5,rate:1.4});}} else X.qte=null;
    for(const [n,h] of [['sA','A'],['sB','B'],['sO','O']]) if(Array.isArray(m[n])){const st=X[n]||(X[n]=new Set());for(const v of m[n]) typeof v==='string'&&v.length<24&&st.add(v);}
    const f=m.f|0;f&1&&(S.f.door=1);f&2&&(S.f.found=1);
    if(m.dw!=null){const d=m.dw|0,was=DW();X.dw=d;// 끄는 사람 (내가 끌면 느리게 걷고 앞에 끌려옴 — 처형장 뒤에는 고르는 사람)
      if(S.g==='grab'||S.g==='wall'){const mi=d>0&&d===myId();if(mi&&!S.drag){S.drag=1;S.pr=1;S.fix=null;W.vic&&(W.vic.pose='drag',W.vic.look=null);G.sfx.play('hit',{gain:.15,rate:.4});} else if(!mi&&S.drag) S.drag=0;}
      d!==was&&cUI();}
 }
  function netFail(why){// 손님: 방장의 실패 카드 (같은 이유 · 다시 하기는 방장만 — '방장을 기다리는 중')
    if(!S.on||S.dead) return;S.dead=1;X.qte=null;X.frz=0;X.fz=null;S.fix=null;
    ui.fr&&(ui.fr.textContent=FAILS.includes(why)?why:'');ui.fd&&(ui.fd.classList.add('ng'),ui.fd.style.display='grid');S.bkT=.6;S.bkR=1.2;
    ui.p&&(ui.p.style.display='none');ui.m&&(ui.m.style.display='none');xtoast('',0);document.pointerLockElement&&document.exitPointerLock();
 }
  function netIds(){// 대본 인물의 고정 번호 (방장 · 손님이 같은 장면이면 같은 사람): 1 리옥선 · 2 고혁명 · 3 숨은 사람 · 10~ 경비병 · 30~ 군중 · 60~ 끌어내는 병사
    const m=new Map();W.ok&&m.set(1,W.ok);W.ko&&m.set(2,W.ko);W.vic&&m.set(3,W.vic);
    W.guards.forEach((P,i)=>i<20&&m.set(10 + i,P));W.crowd.forEach((P,i)=>i<30&&m.set(30 + i,P));W.pairs.forEach((r,i)=>i<20&&r.s&&m.set(60 + i,r.s));return m;
 }
  function xroutes(){// 시험 (routes): 고정 경로를 [이름, [[x,y,z]…]] 로
    const O=OFC(),A=hs(iA()),B=hs(iB()),r=[];
    for(const n in LANE) r.push(['lane' + n,LANE[n].map(w3)]);
    for(const d of XV){
      if(d.office){const T={d};r.push(['esc5',xescRoute(T)]);r.push(['app5',[...d.app.map(w3),out(O,1.2)]]);r.push(['flee5',[w3([-3,14]),...d.flee.map(w3)]]);continue;}
      r.push(['esc' + d.id,[w3(d.home),...xescRoute({d})]]);r.push(['flee' + d.id,[w3(d.home),...d.flee.map(w3)]]);
      d.app.length&&r.push(['app' + d.id,[...d.app.map(w3),w3(d.home)]]);
   }
    r.push(['drag',[out(B,XT.brk),...DRF.map(w3)]]);r.push(['ledS',[w3([3,-28]),...[[1.5,-22],[.5,-17],[0,-10]].map(w3),at(K().crowd[4])]]);
    r.push(['srchA',xspots(A,['jar','stove','sacks','wardrobe','chest','bedding'])]);r.push(['srchB',xspots(B,['jar','sacks'])]);
    r.push(['guardS',[w3([13.4,-4.5]),...[[1,-12],[.5,-17],[1.5,-22],[3,-28]].map(w3)]]);r.push(['guardN',[w3([2.6,12.6]),...[[4.5,17],[6.3,22],[6.8,27.5],[6.5,30]].map(w3)]]);
    return r;
 }

  // 1.06 시험 훅: retry() 실패 카드의 다시 하기 · xwin() gather 를 바로 끝냄 (대본으로 넘어가는지 확인 — critique #7) · X 확장 상태 · XV 주민 표 · XT 조절 표 · XD 횟수 · W 인물 · routes() 고정 경로들
  const api=G.story2={S,go,start,stop,choose,SC,botChoice:'execute',get on(){return !!S.on;},get bot(){return !!S.bot;},set bot(v){S.bot=!!v;},me,
    retry,xwin,X,XV,XT,XD,W,BEATS,XBEATS,RESUME,routes:xroutes,fail,t:{hit:hitRun,brk:xbreak,shoot},
    net:{act:netAct,state:netState,apply:netApply,fail:netFail,ids:netIds,clock:netClock,body:()=>({p:me.p,yaw:me.yaw,pit:me.pit,jy:me.j.y||0,mv:S.v||0,run:S.run||0})}};// 1.08 온라인 (mod_coop)
  G.register('story2',{
    init(){
      G.css(`#s2o,#s2h,#s2p,#s2m,#s2c,#s2t,#s2v{position:absolute}
#s2o{left:5vw;top:13vh;font:600 max(13px,2.1vh) system-ui;letter-spacing:.06em;color:#f2e6c4;text-shadow:0 1px 5px #000;opacity:0;transition:opacity .6s}
#s2h{left:5vw;top:17vh;font:400 max(11px,1.6vh) system-ui;color:#c8d0d8;text-shadow:0 1px 4px #000;opacity:0;transition:opacity 1s}
#s2p{left:50%;top:60%;transform:translateX(-50%);padding:.35em 1.1em;font:600 max(13px,2.1vh) system-ui;letter-spacing:.08em;color:#fff;background:#000b;border:1px solid #fff5;border-radius:4px;display:none}
#s2m{transform:translate(-50%,-100%);text-align:center;font:600 max(11px,1.4vh) system-ui;color:#f2e6c4cc;text-shadow:0 1px 3px #000;display:none}
#s2m i{display:block;width:.8vh;height:.8vh;margin:0 auto .5vh;border:2px solid #f2e6c4aa;transform:rotate(45deg)}
#s2c{left:50%;bottom:13vh;transform:translateX(-50%);display:none;gap:5vw;pointer-events:auto}
#s2c button{min-width:14vw;padding:.6em 1.8em .5em;font:800 max(22px,3.6vh) system-ui;letter-spacing:.5em;text-indent:.5em;color:#ece6dc;background:#0b0d10d0;border:1px solid #ffffff4d;border-radius:6px;cursor:pointer;transition:background .4s,border-color .4s}
#s2c button:hover{background:#3a0e0ed8;border-color:#ff9a8a99}#s2c small{display:block;font:400 max(11px,1.4vh) system-ui;letter-spacing:.2em;color:#8f989f;margin-top:.4em}
#s2t{inset:0;display:grid;place-content:center;text-align:center;color:#ebe4d8;opacity:0;transition:opacity 1.4s}
#s2t small{font:400 max(11px,1.9vh) system-ui;letter-spacing:.55em;color:#a9a196}#s2t b{display:block;font:800 6.4vh system-ui;letter-spacing:.14em;margin:.4em 0;color:#fff}
#s2v{inset:0;background:radial-gradient(ellipse at 50% 45%,#0000 40%,#000d);opacity:0;transition:opacity 2.5s}
#s2d{position:absolute;inset:0;display:none;place-content:center;justify-items:center;background:radial-gradient(#0006,#000d);pointer-events:auto;color:#fff;font-family:system-ui}#s2d b{font-size:clamp(44px,8vw,100px);letter-spacing:.4em;margin-right:-.4em}#s2d small{font-size:16px;color:#bbb}#s2d button.t{font-size:15px;padding:.4em 1.6em;margin-top:1.6em;background:#0000;color:#ddd;border:1px solid #fff6;box-shadow:none}#s2d button{margin:1.2em 0 .6em;padding:.35em 2.4em;font:800 clamp(22px,3vw,40px) system-ui;letter-spacing:.4em;color:#111;background:#fff;border:0;border-radius:8px;cursor:pointer}
#s2d i.w{display:none;font:400 16px system-ui;color:#ccc;margin-top:1.4em}#s2d.ng i.w{display:block}#s2d.ng>button:not(.t),#s2d.ng>button+small{display:none!important}
#s2q{position:absolute;left:50%;top:27%;transform:translateX(-50%);padding:.3em 1em;font:600 max(13px,2.1vh) system-ui;letter-spacing:.06em;color:#f2e6c4;text-shadow:0 1px 5px #000;opacity:0;transition:opacity .25s;white-space:nowrap}
html.touch #s2d button+small{display:none!important}html[lang=en] #s2d b{font-size:clamp(30px,5.4vw,70px);letter-spacing:.16em;margin-right:-.16em}
html[lang=en] #s2c button{letter-spacing:.18em;text-indent:.18em}html[lang=en] #s2t small{letter-spacing:.3em}html[lang=en] #s2t b{font-size:min(6.4vh,4vw);letter-spacing:.06em}`);
      ui.v=G.el('div',{id:'s2v'});ui.o=G.el('div',{id:'s2o'});ui.h=G.el('div',{id:'s2h'});for(const t of ['WASD 이동 · 마우스 둘러보기 · Shift 달리기 · Space 점프 · E 상호작용','우클릭 조준 · E 줍기 · R 재장전 · T 스코프 · B 사격 모드 · 1–4 무기 · 휠 무기 교체']) G.el('div',{textContent:t},ui.h);// 둘째 줄: 무기 (쏘기는 없음 — 이 이야기에서는 쏠 수 없다)
      ui.p=G.el('div',{id:'s2p'});ui.m=G.el('div',{id:'s2m',innerHTML:'<i></i><span></span>'});
      ui.c=G.el('div',{id:'s2c',innerHTML:'<button>처형<small>1</small></button><button>거절<small>2</small></button>'});
      ui.t=G.el('div',{id:'s2t',innerHTML:'<small>스토리 2</small><b>북한 마을 : 5일전으로</b><small>조선민주주의인민공화국편</small>'});
      const bs=ui.c.querySelectorAll('button');bs[0].onclick=()=>choose('execute');bs[1].onclick=()=>choose('refuse');
      // 1.06: 실패 카드 (#s3d 와 같은 꼴 — 이유 · 다시 하기 · 처음 화면) · 알림 줄 (비었음 · 작전 구역)
      ui.fd=G.el('div',{id:'s2d',innerHTML:'<b>실패</b><small></small><i class=w>방장을 기다리는 중</i><button>다시 하기</button><small>Enter</small><button class=t>처음 화면</button>'});ui.fr=ui.fd.querySelector('small');
      ui.fd.querySelector('button').onclick=()=>{retry();G.canvas.requestPointerLock&&G.canvas.requestPointerLock();};
      ui.fd.querySelector('.t').onclick=()=>{if(NG()&&G.story&&G.story.title){G.story.title();return;}ui.fd.style.display='none';G.story&&G.story.title?G.story.title():stop();};// 온라인: 방 나가기를 묻는 동안 카드 그대로 (취소하면 다시 하기 · 기다림이 남음 · 나가면 stop 이 숨김)
      ui.q=G.el('div',{id:'s2q'});
      if(G.params.has('nohud')) for(const k of ['o','h','p','m']) ui[k].style.visibility='hidden';
      addEventListener('keydown',e=>{
        if(!S.on) return;
        if(e.code==='KeyE') S.eq=1;
        if(e.code==='Enter'&&S.dead){retry();return;}// 1.06 실패 카드
        const d1=e.code==='Digit1'||e.code==='Numpad1',d2=e.code==='Digit2'||e.code==='Numpad2';
        if(!d1&&!d2||e.repeat||S.g!=='choice'||S.t - S.gt<.6) return;// R7: 누르고 있던 1 · 자동 반복 · 선택지가 뜬 직후 .6초는 무시 (숫자는 무기 교체에도 쓰임)
        choose(d1?'execute':'refuse');
     });
      G.canvas.addEventListener('click',()=>{S.on&&S.beat!=='end'&&S.g!=='choice'&&!S.dead&&G.canvas.requestPointerLock&&G.canvas.requestPointerLock();});
      addEventListener('mousemove',e=>{
        if(!S.on||S.cm!=='fp'||S.dead||!(document.pointerLockElement===G.canvas||e.buttons)) return;
        const a=AR(),k=(S.lock?.0009:.0022)*(a&&a.bound&&(!S.pr||shoot())?a.view.sens:1);me.yaw-=e.movementX*k;me.pit=cl(me.pit - e.movementY*k,-1.3,1.3);S.mv=2.5;
        me.sw[0]=cl(me.sw[0] - e.movementX*.002,-.3,.3);me.sw[1]=cl(me.sw[1] + e.movementY*.002,-.3,.3);
     });
      const sk=$('sk');sk&&sk.addEventListener('click',()=>{if(S.on&&!S.walk&&!NGG()){S.nx=Math.min(S.nx,S.t);S.lineEnd=S.t;NGH()&&G.coop.skip(2,S.line);}});// 온라인: 방장만 · 손님도 같은 줄에서 건너뜀
   },
    update
 },'story');
  G.mode==='story'&&G.order.unshift(G.order.pop());// update 를 앞으로: 인물 · 마을보다 먼저
}
