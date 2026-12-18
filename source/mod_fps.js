'use strict';
/* FPS — 추락한 여객기 안팎의 1인칭 총격전: 플레이어 이동·사격 · 북한군 지휘(50명) · 아군 4명 · 전투 HUD */
{
  const C=G.cabin,PP=G.people,R=Math.random,{sin,cos,atan2,hypot,min,max,abs,PI}=Math,cl=G.clamp;
  // 추락 시 뒤쪽 동체의 상대 변환 (mod_cabin 과 같은 상수) — 뒤 동체 바닥 높이 계산용
  const TZ=-6.45,TR=M4.mul(M4.trs([-.5,.85,TZ-1.3],.1,.03,-.16),M4.trs([0,-1,-TZ])),TRI=M4.invert(TR);
  const AR=G.arms; // 무기 · 탄약 · 사격 · 바닥 총은 mod_arms (이 모듈은 적 · 아군 · 방탄판 · 피해 · HUD 틀)
  const dif=(k,d=1)=>G.diff&&G.diff[k]!=null?G.diff[k]:d; // 난이도 (mod_story 의 G.diff · d = 1.05 의 값 = 쉬움): dmg 적 총탄 피해 · aim 적 명중 확률 · re 적 반응 지연 · rof 연사 쉬는 시간 · hp 적 체력 · spare 예비 방탄판 · plate 시신 방탄판 확률 · loot 시신 탄약 · press 적 +n · hold 버티는 시간
  const NG=()=>!!(G.coop&&G.coop.on),NH=()=>!NG()||G.coop.host,QL=()=>NG()?G.coop.QL:G.Q.level; // 1.07 온라인: 방 안 · 방장(또는 혼자) · 방 전체 등급 — 혼자 할 때는 모든 갈림길이 원래 식 그대로
  const k106=()=>dif('rpg',0)>0||dif('flank',0)>0||dif('rush',0)>0||dif('nade',0)>0||dif('sup',0)>0; // 1.06 새 적 행동이 켜진 난이도 (쉬움 = 모두 0 → 1.05 전투 그대로 · 난수를 뽑기 전에 봄)
  const ONA={free:1,fire:1,ads:1,sw:1,use:1,rl:1,util:1},RPA={free:1,fire:0,ads:0,sw:0,use:1,rl:0,util:0},OFFA={free:0,fire:0,ads:0,sw:0,use:0,rl:0,util:0}; // util (1.12): 4번 칸 (수류탄 · 화염병 · 갈고리 · 수갑)
  /* ── 1.12 수갑 · 갈고리 (스토리 1 ~ 5 공용 G.cuff — 이 모듈은 모든 이야기 빌드에 있음)
     수갑 on(P): 이야기의 처치 길을 먼저 그대로 (P.dead → 처치 수 · 공격 · 목표 · 정리 모두 처치와 같음) + P.cuf → PP.list 의 그 자리를 무릎 꿇린 쌍둥이 Q 로 바꿔 그림 (손은 등 뒤 · 총 없음 · 같은 얼굴)
       Q 는 이야기의 적 목록에 없음 → 적 · 아군이 노리지 않음 · 총알은 지나감 (PP.ray 감쌈) · PP.remove(P) 는 Q 도 지움 · 온라인 대리는 P.cuf 만 켜면 sync 가 바꿈 · 다시 살아나면 되돌림
     갈고리 pull(s,q,dt,pos,mv): 목표 xz 쪽으로 16 m/s (.1 m 씩 그 이야기의 충돌 mv(dx,dz)) · .8 m 앞에서 멈춤 → 1 · 0.2초 동안 기대의 5% 도 못 가면 → -1 · 가는 중 0 (s = 어댑터마다의 상태) */
  const CF=(()=>{
    const CQ=new Map(),L=PP.list,rm0=PP.remove,ray0=PP.ray;
    function twin(P,i){
      const o={};for(const k in P) if(k[0]!=='_'&&typeof P[k]!=='function') o[k]=P[k];
      Object.assign(o,{p:P.p.slice(),pose:'kneel',dead:false,aim:null,look:null,talk:0,gun:0,hands:null,lay:0,cuf:0,wp:null});
      const Q=PP.add(P.kind,o);L.pop();L[i]=Q;
      if(P._cp&&P._cp!=='dead'&&P._a&&Q._a){Q._a.set(P._a);Q._cp=P._cp;} // 서 있던 자세에서 무릎으로 (.8초 블렌드) · 시신 · 처음 보는 대리는 바로 무릎
      Q._cs=P;P._q=Q;CQ.set(P,Q);return Q;
    }
    function on(P){if(!P) return false;P.cuf=1;P.aim=P.look=null;if(P.dead&&!P._q){const i=L.indexOf(P);i>=0&&twin(P,i);}return true;}
    function sync(){
      for(let i=0;i<L.length;i++){const P=L[i];if(!P.cuf||P._cs) continue;
        if(!P.dead){P.cuf=0;continue;}
        if(P._q){const j=L.indexOf(P._q);if(j<0) L[i]=P._q;else{L.splice(i,1);i--;}continue;} // 이야기가 P 를 다시 넣음 → 쌍둥이 하나만
        twin(P,i);}
      for(const [P,Q] of CQ){const j=L.indexOf(Q);
        if(j<0){CQ.delete(P);P._q=null;continue;} // 장면을 새로 (PP.clear)
        if(!P.cuf||!P.dead){const k=L.indexOf(P);k<0?L[j]=P:L.splice(j,1);CQ.delete(P);P._q=null;P.dead||(P.cuf=0);continue;}
        const p=P.p;Q.p[0]=p[0];Q.p[1]=p[1];Q.p[2]=p[2];Q.yaw=P.yaw;Q.M=P.M;Q.vis=P.vis;}
    }
    PP.remove=function(P){rm0.call(PP,P);const Q=P&&P._q;if(Q){rm0.call(PP,Q);CQ.delete(P);P._q=null;}};
    PP.ray=function(){// 수갑 찬 사람(쌍둥이)은 총알이 지나감
      if(!CQ.size) return ray0.apply(PP,arguments);
      const s=[];for(const Q of CQ.values()){s.push(Q.vis);Q.vis=false;}
      try {return ray0.apply(PP,arguments);} finally {let i=0;for(const Q of CQ.values()) Q.vis=s[i++];}
    };
    function pull(s,q,dt,pos,mv){
      if(!s||!Array.isArray(q)||!Number.isFinite(q[0])||!Number.isFinite(q[2])) return -1;
      if(!(dt>0)) return 0;
      const t=G.time;if(!s.q||t-s.t>.3||hypot(q[0]-s.q[0],q[2]-s.q[2])>.5) s.b=0;s.q=[q[0],q[1],q[2]];s.t=t; // 새 목표 · .3초 넘게 안 부름 → 처음부터
      let p=pos();const dx=q[0]-p[0],dz=q[2]-p[2],d=hypot(dx,dz);
      if(d<=.8){s.b=0;return 1;}
      const w=min(d-.8,16*dt),n=max(1,Math.ceil(w/.1)),ux=dx/d*w/n,uz=dz/d*w/n,x0=p[0],z0=p[2];
      for(let i=0;i<n;i++) mv(ux,uz);
      p=pos();
      if(hypot(q[0]-p[0],q[2]-p[2])<=.8+1e-6){s.b=0;return 1;}
      if(hypot(p[0]-x0,p[2]-z0)<w*.05){if((s.b=(s.b||0)+dt)>=.2-1e-9) return -1;} else s.b=0;
      return 0;
    }
    return {on,sync,pull,CQ,live:P=>!!P&&!P.dead&&!P.cuf};
  })();
  G.cuff=CF;
  const DROP1={k2:12,k2c1:4,k2c:10,k2a:10,m16:10,aug:8,akm:6,k7:8,k14:6,rpg7:4,m134:3}; // 바닥 총 가중치 (§4.2 · 중화기 1개 · K14 1개)
  /* ── 1.06 확장 조절 표 (CONTRACT v9 · WP-B — 구간 fight → tail → defend · 새 적 행동). 수 · 시간은 모두 여기 (플레이 테스트 뒤 표만 고침) ──
     좌표: t = 꼬리 좌표(뒤 동체 · M4.point(TR,·)) · p = 평면 좌표(앞 동체) · m0/m1 = 꼬리에 가장 가까운 흙더미 둘 뒤 */
  const X={
    fight:{cp:25,rpgAt:[20,38,44],rk:3},// k1 체크포인트 처치 수 · RPG 사수 등장 번호 (앞에서 round(2·rpg) 개 — 쉬움 0) · 사수당 로켓
    tail:{wait:3,cap:[7,9,10],rein:6,after:8,gap:[6,9],rk:2,drops:2,inZ:-9,hm:2.5,// 시작 전 쉼 · 살아 있는 적 상한(LOW·MED·HIGH, +press) · 증원 수 · 증원은 수비 n 명 처치 뒤 · 증원 간격 · 사수 로켓 · 뒤 통로 바닥 총 · '안' = 꼬리 z < inZ · 바깥 자리 버티기 배율
      def:[[0,-12.2,2,'t'],[3.5,-7.5,1,'p'],[1.05,-12.24,1,'t'],[3.2,-17,1,'o'],[0,-13.8,2,'t','rpg'],[-3.5,-7.5,1,'p'],[-1.05,-12.24,1,'t'],
        [-3.2,-17,1,'o'],[0,-9.6,1,'t'],[0,0,1,'m0'],[2.6,-20.5,2,'o'],[0,0,1,'m1'],[-2.6,-20.5,2,'o'],[-1.2,-14.4,1,'t']]},// 수비 14 [x,z,자세(1 웅크림 · 2 서서),자리,종류]
    def:{waves:[12,14,14,17,19],cap:[8,10,12],wait:45,brk:12,far:[50,70],farFrom:3,farN:3,rpgFrom:2,rk:2,cpWave:4,dusk:[30,12,.15]},// 공격 5번 (계획 10/12/12/14/16 × ≈1.19 — 비판 #11) · 상한 · 복귀 대기 최대 · 쉬는 초 · 먼 고리 m · 먼 고리는 공격 3부터 3번째마다 · RPG 는 공격 2부터 1명 · 로켓 · 중간 체크포인트 공격 · 해질녘 [초, 해 높이, 노출 +]
    rpg:{wind:.8,gap:[5,8],err:[.6,1.8],speed:45,rl:1.4,blind:20},// 사수: 겨누기 초(× re) · 로켓 사이 초 · 빗나감 m (÷ aim) · 로켓 속도 · 다시 장전 모습 · 플레이어를 못 본 채 이 초가 지나면 흙더미를 떠나 들어옴 (꼬리 수비 stay 제외)
    nade:{camp:5,lost:2,seen:8,d:[6,22],wind:.6,short:1.5,apex:[1.2,3]},// 수류탄: 플레이어가 머문 초 · 시선 잃은 지 ≥ · 본 지 ≤ · 거리 · 던지기 초(× re) · 짧게 겨눔 m · 꼭대기(기내 · 바깥)
    sup:{lost:3,n:[3,5],gap:.11},// 제압 사격: 시선 잃은 지 < 초 · 한 번 발 수 · 발 사이
    rush:{d:4,hold:2,re:.5},// 돌진: 이 거리에서 멈춰 쏨 · 버티는 초 · 경로 다시 잡기
    banner:2.5,rally:{tail:[0,-2.5],defend:[0,1.6]},// 배너 초 · 부활 지점 (평면 x,z)
    posts:{tail:[[0,4.9,1,0],[0,3.55,0,0],[.06,-5,1,PI],[-.06,-5.75,1,PI]]}// 꼬리 구간 아군: 앞 2 그대로 · 2 명은 절단부에서 뒤를 봄
  };
  const D={ht:0,mh:100,pk:0,seg:{},get sh(){return AR.D.shots;}}; // 검증용 통계 · seg[구간] = {kills,t,deaths}
  const S={hp:100,ammo:0,mag:0,kills:0,total:50,alive:0,plate:100,spare:3,body:0,dead:0,scope:0,wave:0}; // hp = 방탄판 HP · wave = 사수 구간 공격 번호
  // core 는 G.fps 를 프레임률 숫자로도 쓴다 → 접근자로 두 역할
  const F={on:false,bot:G.params.has('bot'),S,start,stop,revive,die:()=>F.on&&!pl.dead&&die(),rate:+G.fps||60,D,valueOf(){return this.rate;},toFixed(n){return this.rate.toFixed(n);}};
  Object.defineProperty(G,'fps',{get:()=>F,set:v=>{if(typeof v==='number'&&v===v)F.rate=v;},configurable:true});
  const pl={p:[0,0,0],yaw:0,pit:0,vy:0,cr:0,bob:0,bobA:0,ins:1,ads:0,hurt:9,ex:0,sw:[0,0],dead:0,end:0,mv:0,run:0,air:0,rp:0,iv:0,bn:0,bt:0,sl:0,slc:0,sj:null,slk:0,slR:0,ck0:0}; // sl 슬라이딩 경과 초 (0 = 아님) · slc 다시 쓰기까지 · sj 슬라이드 점프 속도 · slR 카메라 롤 (G1)
  // G3 슬라이딩 규칙 (mod_fps · mod_tkwbase · mod_story3/4/5 같은 글): 어디서나 SL.d = 1.6 m · 달리기 × SL.k 로 시작해 앉아 걷기 속도 vc 로 (1 − u)² 곡선으로 줄어듦 (빠르게 튀어 나갔다 부드럽게) · 시간 T = SL.d ÷ (vc + (처음 − vc)/3) (1편 소총 ≈ .48 초) · 프레임마다 거리 곡선 slX 의 차이만큼 (프레임률 무관)
  const slT=(v0,vc)=>SL.d/(vc + (v0 - vc)/3),slX=(t,T,v0,vc)=>{const u=Math.min(1,t/T);return T*(vc*u + (v0 - vc)*(1 - (1 - u)**3)/3);},slS=(t,T,v0,vc)=>{const w=1 - Math.min(1,t/T);return vc + (v0 - vc)*w*w;};
  const SL={d:1.6,k:1.25,cd:.6,j:1.1,roll:.07}; // G1 슬라이딩: 거리 m (G3) · 시작 속도 (× 달리기) · 다시 쓰기까지 · 슬라이드 점프 상한 (× 달리기) · 카메라 롤 rad
  F.pl=pl;F.E=()=>E; // 테스트 훅: 플레이어 상태 · 적 목록
  F.dif={hurt:dm=>hurt(dm),pHit:d=>pHit(d),react:()=>react()}; // 테스트 훅 (verify_diff): 적 총탄 피해 · 명중 확률 · 반응 지연 — 게임이 쓰는 바로 그 함수
  const inp={f:0,s:0,run:0,cr:0,use:0},mouse={dx:0,dy:0};
  let fires=[],kp={},E=[],A=[],posts=[],routes={},occ={},dir={t:0,n:0},o0={},ui={},hud={t:0,hm:0,dd:0,dA:0},T=0;
  let sg={id:'fight'},ck=null,dropC=null,ent=null,sun0=34; // 1.06: 지금 구간 · 마지막 체크포인트(없음 = 전투 시작 k0) · 바닥 총 수(cnt · hs) · 입구 · 해질녘 전 해 높이
  Object.defineProperty(F,'seg',{get:()=>sg.id,enumerable:true});
  const v3=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],nrm=a=>{const l=hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l];};
  const fwd=(y,p)=>[sin(y)*cos(p),sin(p),cos(y)*cos(p)];
  const wp=P=>P.M?C.w(P.p):P.p; // 인물 발 위치 (월드)

  /* ── 지형: 바닥 높이 · 충돌 · 광선 ── */
  const plane=(M,x,z)=>{const o=M4.point(M,[0,0,0]);return o[1]-(M[4]*(x-o[0])+M[6]*(z-o[2]))/M[5];};
  function floorAt(x,z,y){ // 월드 xz 의 바닥 높이 → [y, 구역: 0 바깥 · 1 앞 객실 · 2 뒤 객실]
    const l=C.l([x,y,z]);
    if(abs(l[0])<1.64&&l[2]>TZ-1.3&&l[2]<14.98)return[plane(C.M,x,z),1];
    const q=M4.point(TRI,l);
    if(abs(q[0])<1.64&&q[2]>-14.98&&q[2]<=TZ)return[plane(M4.mul(C.M,TR),x,z),2];
    return[C.ground(x,z),0];
  }
  const BOX=()=>C.K.cover.slice(8); // 엔진·날개 잔해 (흙더미는 지형이라 넘어감)
  function move(p,dx,dz,r){ // 수평 이동 + 충돌 → p 갱신
    let x=p[0]+dx,z=p[2]+dz;
    const l=C.l([x,p[1],z]);
    if(abs(l[0])<2.6&&l[2]>-23&&l[2]<21){
      const c=C.collide([l[0],0,l[2]],r),q=M4.point(TRI,c);
      if(abs(c[0])<2.06&&c[2]>15.2)c[0]=c[0]<0?-2.07:2.07; // 막힌 기수
      if(abs(q[0])<2.06&&q[2]<-15.2){q[0]=q[0]<0?-2.07:2.07;const b=M4.point(TR,q);c[0]=b[0];c[2]=b[2];} // 막힌 꼬리
      const w=C.w([c[0],l[1],c[2]]);x=w[0];z=w[2];
    }
    for(const b of BOX()){ // 잔해 상자 밀어내기
      const cx=cl(x,b[0]-b[3],b[0]+b[3]),cz=cl(z,b[2]-b[5],b[2]+b[5]),d=hypot(x-cx,z-cz);
      if(d<r&&d>1e-5){x=cx+(x-cx)/d*r;z=cz+(z-cz)/d*r;}
      else if(d<=1e-5)x=b[0]+(x>b[0]?1:-1)*(b[3]+r);
    }
    const e=C.w([-5.9,-1.6,3]),d=hypot(x-e[0],z-e[2]); // 남은 오른쪽 엔진
    if(d<1.6+r){x=e[0]+(x-e[0])/d*(1.6+r);z=e[2]+(z-e[2])/d*(1.6+r);}
    p[0]=x;p[2]=z;
  }
  function cabRay(o,d,mx){const l=C.l(o),e=C.l(v3(o,d));return C.ray(l,[e[0]-l[0],e[1]-l[1],e[2]-l[2]],mx);}
  function boxRay(o,d,t){
    for(const b of BOX()){
      let s0=0,s1=t;
      for(let i=0;i<3&&s0<=s1;i++){const v=1/(d[i]||1e-9),e=(b[i]-b[i+3]-o[i])*v,f=(b[i]+b[i+3]-o[i])*v;s0=max(s0,min(e,f));s1=min(s1,max(e,f));}
      if(s0<=s1&&s0>0)t=s0;
    }
    return t;
  }
  function gndRay(o,d,t){ // 지면 행진 (기내 바닥 아래는 객실 광선이 먼저 막음)
    if(d[1]>.02)return t;
    for(let s=.4,k=0;s<t&&k<90;s+=.5+s*.04,k++){
      const x=o[0]+d[0]*s,z=o[2]+d[2]*s;
      if(o[1]+d[1]*s<C.ground(x,z))return s;
    }
    return t;
  }
  const solid=(o,d,mx)=>gndRay(o,d,boxRay(o,d,cabRay(o,d,mx)));
  function los(a,b){const d=V3.sub(b,a),L=hypot(...d);return solid(a,nrm(d),L)>=L-.1;}

  /* ── 경로: 평면 좌표 [x, z, 멈춤(1 웅크림 · 2 서서)] ── */
  const RT={
    hole:[[5.4,2.7,1],[3.2,2.9],[1.15,2.9,1]],
    fl:[[3.8,16],[3.4,14.45],[.9,14.45],[.05,14.2],[.05,11.2,2],[0,7.6,1]],
    fr:[[-3.8,16],[-3.4,14.45],[-.9,14.45],[-.05,14.2],[-.05,11.2,2],[0,7.6,1]],
    bl:[[4.6,-7.4],[2.6,-7.2],[0,-7.1],[0,-5.4,2],[0,-3,1]],
    br:[[-4.6,-7.4],[-2.8,-7.2],[0,-7.1],[0,-5.4,2],[0,-3,1]]
  };
  function route(sp,fam){ // fam: 정해 둔 경로 (1.06 뒤쪽 등장 = 'bl'/'br' — 없으면 1.05 그대로)
    const l=C.l(sp),k=fam||(l[0]>0?(l[2]>12?'fl':l[2]<-5?'bl':R()<.55?'hole':R()<.5?'fl':'bl'):(l[2]>-2&&R()<.7?'fr':'br'));
    const pts=RT[k].map(a=>{const w=C.w([a[0],0,a[1]]);return{p:[w[0],0,w[2]],st:a[2]||0,key:k+a[1],ins:abs(a[0])<1.7};});
    if(R()<.65){ // 가는 길의 흙더미 뒤에 먼저 숨는다
      let best=null,bd=9;
      for(const b of C.K.cover.slice(0,8)){
        const d=hypot(b[0]-sp[0],b[2]-sp[2])+hypot(b[0]-pts[0].p[0],b[2]-pts[0].p[2])-hypot(sp[0]-pts[0].p[0],sp[2]-pts[0].p[2]);
        if(d<bd){bd=d;best=b;}
      }
      if(best){const n=nrm([best[0],0,best[2]]);pts.unshift({p:[best[0]+n[0]*1.9,0,best[2]+n[2]*1.9],st:1,key:'m'+best[0],out:1});}
    }
    return pts;
  }

  /* ── 시작 · 종료 ── */
  function start(o={}){ // o: pos · yaw · allies · total · onEnd · onRetry · cp (1 = 1.05 체크포인트 표시 | {seg,k,kills,wave,kit,drops} 이어하기) · seg ('fight'|'tail'|'defend') · ext (50명 뒤 구간을 잇는가) · onSeg(구간, 체크포인트 d)
    stop();o0=o;T=0;
    Object.assign(D,{ht:0,mh:100,pk:0,seg:{}});Object.assign(S,{hp:100,plate:100,spare:dif('spare',3),body:0,dead:0,scope:0,kills:0,total:o.total||50,alive:0,wave:0}); // 예비 방탄판: 난이도 (쉬움 3 · 보통 2 · 어려움 1 — 줍기 최대 3 은 그대로)
    const c=ckOk(o.cp),seg=SEGS.includes(o.seg)?o.seg:c?c.seg:'fight';sg={id:'fight'};ck=null;ent=null;dropC=c&&c.drops||{cnt:{},hs:{n:0,cap:1}};
    const s=o.pos||C.w([0,0,2]);
    Object.assign(pl,{p:[s[0],s[1],s[2]],yaw:o.yaw??-PI/2,pit:-.04,vy:0,cr:0,ads:0,hurt:9,ex:0,dead:0,end:0,rp:0,iv:0,bn:0,bt:0,ended:0,bot:null,rt:0,lt:-9,sl:0,slc:0,sj:null,slk:0,slR:0});
    pl.p[1]=floorAt(pl.p[0],pl.p[2],pl.p[1]+1)[0];kp.Space=1; // 컷신에서 누른 채 넘어온 Space 로는 뛰지 않음 (새로 눌러야 점프)
    dir={t:0,n:0};occ={};E=[];fires=[];ui.fd.style.display='none';ui.fdK='';ui.fdB.style.display='';hud.msg=o.cp&&typeof o.cp!=='object'?['체크포인트 — 전투 시작부터 다시',3.5]:c&&c.kit?['체크포인트부터 다시',3.5]:null;
    // 아군: 앞 2명 · 뒤 2명 (플레이어가 밀면 비켜 줌)
    posts=POST0;
    A=(o.allies||[]).slice(0,4).map((P,i)=>{
      if(!P.M){P.p=C.l(P.p);P.M=C.M;}
      if(P.p[1]>.25)P.p[1]=0;
      P.gun=P.gun||'rifle';P.pose='stand';P.dead=false;P.vis=true;
      return{P,post:posts[i%4],t:R(),tg:null,bt:0,bn:0,cd:1+R()};
    });
    F.on=true;ui.fh.style.display=G.params.has('nohud')?'none':'block';ui.fe.style.opacity=0;hud.feT=0;
    AR.bind(adapter());AR.kit(1);AR.bot=F.bot;drops1(); // 시작 장비 K2C1 + K7 기관단총 · 바닥 총 (다시 하기 = 새 배치)
    G.params.get('drops')==='all'&&AR.drops.all();
    PP.fp.on=1;
    G.sfx.music('combat');G.sfx.loop('wind',1,{gain:.2});
    if(G.hazard){G.hazard.clear();G.hazard.owner('s1');} // 적 폭발물: 스토리 1 소유 (끝 · 처음 화면 · 다른 스토리 = 터져도 피해 없음)
    sun0=G.env&&G.env.sunEl!=null?G.env.sunEl:34;
    if(seg!=='fight'){D.seg.fight={kills:o.total||50,t:0,deaths:0};seg==='defend'&&(D.seg.tail={kills:TOT.tail,t:0,deaths:0});} // 이어하기 · 시험 훅: 앞 구간은 끝난 것
    if(c&&c.kit)AR.restore(c.kit,{floor:true}); // 체크포인트의 무기 (시작 장비 총의 예비 탄은 시작 때만큼 이상)
    if(seg!=='fight')dropsT(); // 꼬리 뒤 통로 바닥 총 2
    beginSeg(seg,c||(seg!=='fight'?{}:null)); // 1.05 전투 = beginSeg('fight', null): 난수를 뽑지 않음
    if(c||seg!=='fight')ck=mkCk(c?c.k:0,1);
    NG()&&G.coop.fpsStart(o); // 온라인: 손님은 적 모습(대리)을 새로
  }
  function stop(){
    if(!F.on)return;
    F.on=false;AR.unbind();PP.fp.on=PP.fp.hide=PP.fp.scope=0;for(const e of E)PP.remove(e.P);E=[];A=[];
    ui.fh&&(ui.fh.style.display='none');G.sfx.loop('wind',0);
    G.hazard&&G.hazard.clear(); // 남은 수류탄 · 로켓은 터지지 않음
    if(sg.dk>0){sg.dk=0;G.setEnv({sunEl:sun0});} // 해질녘 되돌림
    try{document.exitPointerLock&&document.pointerLockElement&&document.exitPointerLock();}catch(e){}
  }
  function finish(){ // 승리만 (전사는 부활로 이어진다)
    if(pl.end)return;pl.end=T+3;finFx();
  }
  function finFx(){hud.feT=0;ui.fe.innerHTML='<b>북한군 제압 완료</b><small>추락 현장을 지켜냈다</small>';ui.fe.style.opacity=1;} // (온라인 손님은 방장이 끝낼 때 배너만)
  /* ── 방탄판 · 피해 · 전사 · 부활 ── */
  const inF=()=>fires.some(f=>f[3]>G.time&&hypot(f[0]-pl.p[0],f[2]-pl.p[2])<1.25&&pl.p[1]<f[1]+2&&pl.p[1]>f[1]-1.6); // 불 1.25 m 안
  const safe=()=>G.params.has('god')||pl.dead||T<pl.iv;
  function bodyHit(head){S.body++;hud.fl=1;if(head||S.body>=2)die();}
  function hurt(dm){ // 적 총탄: 방탄판이 받는다 (난이도 dmg 배율) → 0 이면 머리(즉사) 또는 몸(2발 사망) — 자기 로켓(hurtSelf) · 불은 난이도와 무관
    if(safe())return;D.ht++;hud.dd=hud.fl=1;G.sfx.play('hit',{gain:.6});
    if(S.plate>0)S.plate=max(0,S.plate-dm*dif('dmg'));else bodyHit(R()<(pl.cr>.5?.07:.15));
    D.mh=min(D.mh,S.plate);
  }
  function die(){
    pl.dead=T;S.dead=1;S.plate=0;pl.rp=0;G.sfx.play('hit',{gain:1,rate:.5});
    try{document.pointerLockElement&&document.exitPointerLock();}catch(e){}
    const ds=D.seg[sg.id];ds&&ds.deaths++;
    try{G.story&&G.story.dhelp&&G.story.dhelp('1:'+sg.id+':'+(ck?ck.k:0),ui.fd,retry);}catch(e){G.err('fps dhelp: '+e);} // 같은 체크포인트 3번째 전사부터 '난이도 낮추기' (쉬움 제외 · 다시 하기 뒤)
  }
  function revive(){ // 예비 방탄판 1개를 써서 제자리(기내) 또는 구간 집결점(아군 사이)에서 부활 · 3초 무적. 예비가 없으면 체크포인트부터 다시
    if(!F.on||!pl.dead)return;
    if(S.spare<=0&&!segDone())return NG()?G.coop.wait1():retry(); // 온라인: 10초 뒤 집결지 (누군가 서 있으면) · 모두 쓰러지면 방장이 모두 체크포인트부터
    if(!pl.ins||inF()){const s=rally();pl.p=[s[0],floorAt(s[0],s[2],s[1]+1)[0],s[2]];pl.yaw=s[3];}
    Object.assign(pl,{dead:0,iv:T+3,pit:-.04,vy:0,bn:0});Object.assign(S,{hp:100,plate:100,spare:max(0,S.spare-1),body:0,dead:0});
    ui.fd.style.display='none';hud.msg=['방탄판 1개로 부활 · 3초간 무적',T+3];G.sfx.play('click');
    if(segDone())segEnd();
  }
  function respawn(off){ // 온라인: 예비 방탄판 없이 집결지(+ 자리 차이)에서 · 3초 무적 (예비는 그대로 0)
    if(!F.on||!pl.dead)return false;
    const s=rally(),x=s[0]+off[0],z=s[2]+off[2];pl.p=[x,floorAt(x,z,s[1]+1)[0],z];pl.yaw=s[3];
    Object.assign(pl,{dead:0,iv:T+3,pit:-.04,vy:0,bn:0});Object.assign(S,{hp:100,plate:100,body:0,dead:0});
    ui.fd.style.display='none';ui.fdK='';ui.fdB.style.display='';hud.msg=['집결지에서 다시 · 3초간 무적',T+3];G.sfx.play('click');return true;
  }
  function retry(){ui.fd.style.display='none';G.sfx.play('click');pl.rt=1;} // 체크포인트 (다음 프레임 update 에서): k0 = 전투 시작 — 이야기 onRetry 가 장면을 다시 세움 (없으면 같은 설정으로 다시 시작) · 그 밖 = 이 모듈 안에서 되살림 (restoreCk)
  const card=()=>{ // 전사 카드: 부활(예비 방탄판 1개) 또는 체크포인트부터 다시
    if(NG()){if(S.spare<=0&&!segDone()){ui.fdK='';return G.coop.card(ui.fdB,ui.fdN);}ui.fdB.style.display='';} // 온라인: 예비가 없으면 집결지까지 남은 초
    const rt=S.spare<=0&&!segDone(),k=rt+'|'+S.spare+'|'+!!ck;if(ui.fdK===k)return;ui.fdK=k;
    ui.fdB.textContent=rt?'다시 하기':'부활';
    ui.fdN.textContent=rt?(ck?'예비 방탄판이 없다 · 체크포인트부터 다시':'예비 방탄판이 없다 · 체크포인트(전투 시작)부터 다시'):S.spare>0?'예비 방탄판 1개를 써서 부활 · 남는 예비 방탄판 '+(S.spare-1)+'개':'';
  };

  /* ── 적 지휘: 살아 있는 적 6~9명 유지, 보이지 않는 곳에서 등장 ── */
  function spawn(far,rpg){ // 등장 지점(C.K.spawn)에서 → 경로(route). 1.06 (쉬움은 모두 꺼져 난수를 더 뽑지 않음): 뒤쪽 등장 flank · RPG 사수 · 돌진 rush · 먼 고리 far(사수 구간)
    const eye=v3(pl.p,[0,1.6,0]),fl=dif('flank',0);let K=C.K.spawn,fam=null;
    if(fl>0&&front()>=2&&R()<fl){const f=fwd(pl.yaw,0),B=K.filter(c=>f[0]*(c[0]-pl.p[0])+f[2]*(c[2]-pl.p[2])<0);if(B.length){K=B;fam=1;}} // 플레이어 등 뒤 등장 → 꼬리 절단부 경로
    if(rpg==null){const rk=dif('rpg',0);rpg=rk>0&&sg.id==='fight'&&X.fight.rpgAt.slice(0,Math.round(2*rk)).includes(dir.n);}
    let sp=null;
    for(let k=0;k<12&&!sp;k++){const c=K[(R()*K.length)|0];if(k>9||!(NG()?G.coop.anyLos(v3(c,[0,1.5,0]),los):los(eye,v3(c,[0,1.5,0]))))sp=c;} // 온라인: 누구에게도 안 보이는 곳
    let p0=sp;if(far){const a=R()*2*PI,r=X.def.far[0]+R()*(X.def.far[1]-X.def.far[0]),o=C.w([0,0,0]);p0=[o[0]+sin(a)*r,0,o[2]+cos(a)*r];p0[1]=C.ground(p0[0],p0[2]);} // 먼 고리 → 가까운 등장 지점부터
    const P=PP.add('nk',{p:[p0[0]+R()*2-1,p0[1],p0[2]+R()*2-1],pose:'run',gun:rpg?'rpg7':'ak',seed:100+dir.n*7});
    P.p[1]=C.ground(P.p[0],P.p[2]);
    const path=rpg?coverPath(sp):route(far?sp:P.p,fam&&(C.l(sp)[0]>0?'bl':'br'));
    if(far)path.unshift({p:[sp[0],0,sp[2]],st:0,key:'far',out:1});
    const e={P,path,wi:0,st:'go',t:0,tg:null,re:0,bn:0,bt:0,nb:0,hp:Math.round(100*dif('hp')),stuck:0,slot:[0,0],key:''}; // 체력 × 난이도 hp (머리 999 는 그대로)
    const ru=dif('rush',0);if(ru>0&&!rpg&&R()<ru)e.rush=1; // 곧장 플레이어에게 (4 m 에서 쏨)
    if(rpg){e.k='rpg';e.rk=sg.id==='fight'?X.fight.rk:X.def.rk;}
    E.push(e);
    dir.n++;
  }
  const front=()=>{const f=fwd(pl.yaw,0);let n=0;for(const e of E)if(!e.P.dead&&e.st==='hold'&&f[0]*(e.P.p[0]-pl.p[0])+f[2]*(e.P.p[2]-pl.p[2])>0)n++;return n;}; // 앞에서 버티는 적 수
  function coverPath(sp){ // RPG 사수: 가는 길의 흙더미 뒤(현장 반대쪽)에서 버팀 — 로켓을 다 쓰면 route 로 들어옴
    let best=C.K.cover[0],bd=1e9;const c0=C.w([0,0,0]);
    for(const b of C.K.cover.slice(0,8)){const d=hypot(b[0]-sp[0],b[2]-sp[2])+hypot(b[0]-c0[0],b[2]-c0[2])*.5;if(d<bd){bd=d;best=b;}}
    const n=nrm([best[0]-c0[0],0,best[2]-c0[2]]);
    return[{p:[best[0]+n[0]*1.9,0,best[2]+n[2]*1.9],st:1,key:'r'+best[0],out:1}];
  }
  function director(dt){
    S.alive=E.filter(e=>!e.P.dead).length;
    if(NG()?G.coop.allDown():pl.dead)return; // 죽어 있는 동안에는 새 적이 나오지 않는다 (온라인: 모두 쓰러졌을 때)
    if(sg.id==='tail')return dirTail(dt);
    if(sg.id==='defend')return dirDef(dt);
    dir.t-=dt;
    const pr=dif('press',0),w0=min(9+(QL()>0?pr:0),6+pr+(S.kills/12|0)),want=NG()?w0+G.coop.extra(w0,QL()):w0; // 난이도 press: 적 +n (LOW 는 9명을 넘지 않음) · 온라인: 사람 수만큼 더
    if(dir.n<S.total&&S.alive<want&&dir.t<=0){spawn();dir.t=(dir.n<6?.35:1+R())/(NG()?G.coop.rate():1);}
    if(k106())strag(E.filter(e=>!e.P.dead),S.total-dir.n,dt); // (1.06 핫픽스 · 쉬움은 부르지 않음 = 1.05 그대로) 남은 적 몰이: 마지막 적(흙더미 뒤 RPG 사수 등)이 밖에서 버텨 50명이 끝나지 않는 일 막기 — 다 나온 뒤에만 (left)
  }
  const chest=P=>{const e=PP.eye(P);return[e[0],e[1]-.3,e[2]];};
  const free=e=>{e.rs&&occ[e.key]--;e.rs=0;}; // 잡아 둔 자리 반납 (가다 죽거나 · 막혀 다음 지점으로 가도 — 안 돌려주면 줄이 꼬리 뒤 밖까지 밀려 끝까지 숨어 버림)
  function slotPos(e,w){ // 같은 자리의 여러 명은 플레이어 반대쪽으로 줄을 선다
    free(e);const n=occ[w.key]=(occ[w.key]||0)+1;e.key=w.key;e.rs=1;
    if(n<2)return w.p.slice();
    const l=C.l(w.p),k=n-1;
    if(w.ins){if(abs(l[0])<.3)l[2]+=(l[2]>C.l(pl.p)[2]?1:-1)*k*1.05;else l[2]+=(k%2?.7:-.7)*((k+1)>>1);}
    else l[0]+=(k%2?1.3:-1.3)*((k+1)>>1)*(l[0]<0?-1:1)*.7,l[2]+=(k%2?1.2:-1.2)*((k+1)>>1);
    const p=C.w(l);return[p[0],0,p[2]];
  }
  function enemy(e,dt){
    const P=e.P;if(P.dead)return;
    e.t+=dt;
    const w=e.path[e.wi],fz=floorAt(P.p[0],P.p[2],P.p[1]+.8);
    P.p[1]+=(fz[0]-P.p[1])*min(1,dt*(fz[0]>P.p[1]?7:12));
    if(e.st==='go'){
      if(e.rush&&rushGo(e,dt))return; // (1.06) 돌진 (어려움 rush · 남은 적 몰이): 플레이어 쪽 경유점 · 4 m 안 + 시선이면 멈춰 쏨
      const tgt=e.goal||(e.goal=w.st?slotPos(e,w):w.p),d=[tgt[0]-P.p[0],0,tgt[2]-P.p[2]],L=hypot(d[0],d[2]);
      const sp=fz[1]?1.7:3.3;
      P.pose=fz[1]?'walk':'run';P.aim=null;
      if(L<.15||e.t>14){ // 도착 (또는 막힘 → 다음 지점)
        e.goal=null;e.t=0;
        if(w.st&&L<.5&&!e.rush){e.st='hold';e.ht=(4+R()*5)*dif('hold')*(w.hm||1)+(e.wi===e.path.length-1?1e9:0);e.cpose=w.st===1?'crouch':'aim';e.bn=0;} // w.hm: 꼬리 바깥 자리는 더 오래 버팀 (1.06)
        else{free(e);e.wi=min(e.wi+1,e.path.length-1);}
      }else{
        const ox=P.p[0],oz=P.p[2],s=min(L,sp*dt);
        if(fz[1])move(P.p,d[0]/L*s,d[2]/L*s,.2);else{P.p[0]+=d[0]/L*s;P.p[2]+=d[2]/L*s;}
        P.yaw=atan2(P.p[0]-ox,P.p[2]-oz)||P.yaw;
        P.look=v3(P.p,[sin(P.yaw)*5,1.6,cos(P.yaw)*5]);
      }
      return;
    }
    // hold: 표적 탐색 → 반응 지연 → 점사 → 일정 시간 뒤 자리 이동
    if(e.k)return rpgHold(e,dt); // (1.06) RPG 사수 (쉬움의 기존 전투에는 없음)
    e.ht-=dt;e.bt-=dt;
    const eye=PP.eye(P);
    if((e.scan=(e.scan||0)-dt)<=0){
      e.scan=.3+R()*.2;
      let pick;
      if(NG())pick=G.coop.pick(e,eye,los,A,chest,AR); // 온라인: 보이는 사람 모두 (가장 가까운 사람 먼저) · 아군
      else{
      const pe=v3(pl.p,[0,1.55-.55*pl.cr,0]),opts=[];
      if(!pl.dead&&los(eye,pe)){opts.push({pl:1,p:pe});e.seen=T;} // seen: 플레이어를 마지막으로 본 때 (수류탄 판단)
      for(const a of A){const c=chest(a.P);if(hypot(...V3.sub(c,eye))<40&&los(eye,c))opts.push({a,p:c});}
      pick=opts.length?(opts[0].pl&&R()<(AR.quiet?.35:.65)?opts[0]:opts[(R()*opts.length)|0]):null; // K7 소음기: 덜 눈에 띈다
      }
      if(pick&&(!e.tg||!!e.tg.pl!==!!pick.pl||e.tg.a!==pick.a||e.tg.pid!==pick.pid))e.re=react(); // 반응 지연 0.5~1.1초 (× 난이도 re)
      if(e.tg&&e.tg.pl&&!(pick&&pick.pl)){e.lost=T;e.lkp=e.tg.p.slice();e.sp=0;} // 플레이어를 놓침 → 제압 사격 (1.06)
      e.tg=pick;
    }
    if(e.thr>0){P.aim=null;if((e.thr-=dt)<=0)throwN(e);return;} // (1.06) 수류탄 던지는 중 (쏘지 않음)
    const tg=e.tg;
    if(tg){
      if(tg.pl===2)tg.p=G.coop.chest(tg.pid);else if(tg.pl)tg.p=v3(pl.p,[0,1.5-.55*pl.cr,0]);
      P.aim=tg.p;P.look=tg.p;P.yaw+=cl(atan2(tg.p[0]-P.p[0],tg.p[2]-P.p[2])-P.yaw+(abs(atan2(tg.p[0]-P.p[0],tg.p[2]-P.p[2])-P.yaw)>PI?(P.yaw>0?2*PI:-2*PI):0),-4*dt,4*dt);
      e.re-=dt;
      if(e.re<=0&&e.bt<=0){
        if(e.nb<=0){e.nb=3+(R()*4|0);}
        shotE(e,tg);e.nb--;e.bt=e.nb>0?.1:(e.bn++,(.7+R()*1.3)*dif('rof'));
      }
    }else{P.aim=null;
      if(e.sb>0||e.lkp&&!e.sp){const sp=dif('sup',0);if(sp>0&&(e.sb>0||T-e.lost<X.sup.lost&&supN()<(QL()?sp:min(sp,2))))supE(e,dt);} // (1.06) 제압 사격 (보이기만 · 명중 없음 — 쉬움 0)
    }
    P.pose=tg&&e.bt>0&&e.nb>0||e.sb>0?'fire':e.cpose;
    if(e.ht<=0||(e.bn>=3&&e.wi<e.path.length-1)){free(e);e.st='go';e.t=0;e.wi=min(e.wi+1,e.path.length-1);e.bn=0;}
  }
  function rushGo(e,dt){ // 돌진: .5초마다 플레이어 쪽 경유점(navTo) · 4 m 안 + 서로 보임 → 2초 버티며 쏨 (다시 돌진)
    const P=e.P,pl=NG()?G.coop.near(e.P.p):F.pl; // 온라인: 가장 가까운 사람에게
    if(!pl.dead&&hypot(pl.p[0]-P.p[0],pl.p[2]-P.p[2])<X.rush.d&&los(PP.eye(P),v3(pl.p,[0,1.4,0]))&&los(v3(pl.p,[0,1.5-.55*pl.cr,0]),chest(P))){free(e);e.st='hold';e.ht=X.rush.hold;e.cpose='aim';e.bn=0;e.goal=null;return true;} // 플레이어도 가슴을 볼 수 있어야 멈춤 — 기체 밖 벽에 붙은 적은 머리만 동체 곡면 안으로 들어가 한쪽으로만 보여 (좌석 높이 아래 가슴은 가려짐) 거기 서 버림
    if((e.rg=(e.rg||0)-dt)<=0||!e.goal){e.rg=X.rush.re;e.goal=navTo(P.p,pl.p);}
    return false;
  }
  const supN=()=>{let n=0;for(const e of E)if(!e.P.dead&&e.sb>0)n++;return n;};
  function supE(e,dt){ // 제압 사격: 마지막으로 본 자리에 점사 한 번 — 예광탄 · 탄착 · 소리만 (피해 판정 없음)
    if(!(e.sb>0)){e.sb=X.sup.n[0]+(R()*(X.sup.n[1]-X.sup.n[0]+1)|0);e.sp=1;e.sbt=0;}
    const P=e.P;P.aim=e.lkp;P.look=e.lkp;
    if((e.sbt-=dt)>0)return;
    e.sbt=X.sup.gap;e.sb--;
    const m=PP.muzzle(P),o=[m[0],m[1],m[2]],tp=[e.lkp[0]+(R()-.5)*1.6,e.lkp[1]+(R()-.6)*.8,e.lkp[2]+(R()-.5)*1.6],dd=nrm(V3.sub(tp,o));
    G.fx.tracer(o,dd,320,0);G.fx.burst('muzzle',o,{size:.025,dir:dd});G.addLight(o,[1,.7,.35],2.5,4,.05);G.sfx.play('r762',{pos:o,gain:.7});
    const t=solid(o,dd,60);if(t<60)G.fx.burst('hit',v3(o,dd,t),{size:.12});
  }
  function rpgHold(e,dt){ // RPG 사수: 플레이어만 노림 — 보이면 무릎 자세로 .8초 × re 겨눈 뒤 로켓 (AK 점사 없음) · 다 쓰면('rpg0') 경로를 따라 들어오기만 (쏘지 않음)
    const P=e.P,eye=PP.eye(P);e.bt-=dt;e.ht-=dt;
    if(e.rl>0&&(e.rl-=dt)<=0)P.loaded=e.rk>0?1:0;
    if((e.scan=(e.scan||0)-dt)<=0){e.scan=.35;if(NG()){const q=G.coop.vis1(eye,los);if(q&&!e.tg)e.re=react();q&&(e.tq=q.pid);e.tg=q;}else{const pe=v3(pl.p,[0,1.4-.5*pl.cr,0]),s=!pl.dead&&los(eye,pe);if(s&&!e.tg)e.re=react();e.tg=s?{pl:1,p:pe}:null;}} // 온라인: 가장 가까운 보이는 사람
    const tg=e.tg;e.bl=tg||e.wd>0?0:(e.bl||0)+dt; // 플레이어를 못 본 시간 (흙더미 뒤 사수는 기내의 플레이어를 끝내 못 볼 수 있음)
    if(e.wd>0){P.pose='kneel';P.aim=P.look=v3(NG()?G.coop.pp(e.tq).p:pl.p,[0,1.3,0]);if((e.wd-=dt)<=0){rpgFire(e);e.bt=X.rpg.gap[0]+R()*(X.rpg.gap[1]-X.rpg.gap[0]);}return;}
    if(tg){P.aim=P.look=tg.p;P.yaw=atan2(tg.p[0]-P.p[0],tg.p[2]-P.p[2]);e.re-=dt;
      if(e.k==='rpg'&&e.rk>0&&e.re<=0&&e.bt<=0){e.wd=X.rpg.wind*dif('re');P.pose='kneel';return;}
    }else P.aim=null;
    P.pose=e.cpose;
    if(e.k==='rpg'&&(e.rk<=0&&!(e.rl>0)||!e.stay&&e.bl>X.rpg.blind)){e.k='rpg0';if(e.stay)return;free(e);e.path=route(P.p);e.wi=0;e.st='go';e.t=0;e.goal=null;return;} // 로켓을 다 씀 · 20초 동안 플레이어를 못 봄 → 들어옴 (꼬리 수비 stay = 자기 경로 그대로 · 못 봐도 제자리)
    if(e.k==='rpg0'&&e.rush&&e.ht<=0){free(e);e.st='go';e.t=0;e.goal=null;return;} // 몰이(돌진): 2초 뒤 다시 플레이어 쪽으로 (제자리에 남지 않게)
    if(e.k==='rpg0'&&e.ht<=0&&e.wi<e.path.length-1){free(e);e.st='go';e.t=0;e.wi++;}
  }
  function rpgFire(e){ // 로켓 (G.hazard): 가슴 둘레 빗나감 .6~1.8 m ÷ aim · 'rpgl' · 연기 — 폭발 피해는 hzHit
    const P=e.P,m=PP.muzzle(P),from=[m[0],m[1],m[2]],ev=NG()?G.coop.env(e.tq):hzEnv,c=ev.chest(); // 온라인: 고른 사람의 가슴
    const r=(X.rpg.err[0]+R()*(X.rpg.err[1]-X.rpg.err[0]))/dif('aim'),a=R()*2*PI,to=[c[0]+sin(a)*r,c[1]+(R()-.5)*r*.4,c[2]+cos(a)*r];
    if(G.hazard&&G.hazard.rocket(from,to,ev,{speed:X.rpg.speed})){e.rk--;P.loaded=0;e.rl=X.rpg.rl;}
  }
  function throwN(e){ // 수류탄: 플레이어 발밑보다 조금 앞에 (굴러서 지나감) · 기내는 꼭대기 1.2 m · 막히면 굴림
    const pl=NG()?G.coop.pp(e.tq):F.pl,P=e.P,h=v3(PP.eye(P),[0,.25,0]),d=[pl.p[0]-P.p[0],0,pl.p[2]-P.p[2]],L=hypot(d[0],d[2])||1,s=min(X.nade.short,L*.3); // 온라인: 가장 오래 머문 사람에게
    G.hazard&&G.hazard.nade(h,[pl.p[0]-d[0]/L*s,null,pl.p[2]-d[2]/L*s],NG()?G.coop.env(e.tq):hzEnv,{apex:pl.ins?X.nade.apex[0]:X.nade.apex[1],roll:1});
  }
  function hazards(){ // (1.06 · 쉬움 nade 0 = 안 함) 수류탄 판단: 플레이어가 한 자리 5초 이상 · 2초 넘게 시선을 잃었고 8초 안에 본 적 · 6~22 m · 적 한 명당 한 번
    if(!(dif('nade',0)>0)||!G.hazard||(NG()?G.coop.allDown():pl.dead)||pl.end)return;
    const H=G.hazard,cm=NG()?G.coop.camp():null,pp=cm||pl; // 온라인: 한 자리에 가장 오래 머문 사람
    if((cm?cm.t:H.camper(pl.p))<X.nade.camp||!H.nadeOK()||E.some(e=>e.thr>0))return;
    let best=null,bd=1e9;
    for(const e of E){
      if(e.P.dead||e.st!=='hold'||e.nd||e.k||!(e.seen>0))continue;
      const ls=T-e.seen,d=hypot(e.P.p[0]-pp.p[0],e.P.p[2]-pp.p[2]);
      if(ls<X.nade.lost||ls>X.nade.seen||d<X.nade.d[0]||d>X.nade.d[1])continue;
      if(d<bd){bd=d;best=e;}
    }
    if(best){best.thr=X.nade.wind*dif('re');best.nd=1;best.P.pose='throw';cm&&(best.tq=cm.pid);}
  }
  const hzEnv={ray:(o,d,mx)=>solid(o,d,mx),ground:(x,z)=>floorAt(x,z,pl.p[1]+.6)[0],chest:()=>v3(pl.p,[0,1.25-.5*pl.cr,0]),hit:b=>hzHit(b),live:()=>F.on&&!pl.dead&&!pl.end};
  function hzHit(b){ // 적 폭발물 피해: 즉사권 = 방탄판 0 + 몸 1발 (자기 로켓과 같은 규칙) · 그 밖 = 방탄판 피해 × 난이도 dmg
    if(safe())return;D.ht++;hud.dd=hud.fl=1;hud.dA=atan2(b.p[0]-pl.p[0],b.p[2]-pl.p[2]);G.sfx.play('hit',{gain:.8});
    if(b.near){S.plate=0;bodyHit(0);}else if(S.plate>0)S.plate=max(0,S.plate-b.plate*dif('dmg'));else bodyHit(0);
    D.mh=min(D.mh,S.plate);
  }
  const react=()=>(.5+R()*.6)*dif('re');
  const pHit=d=>cl(.035+pl.ex*.045,.035,.26)*(pl.cr>.5?.6:1)*(pl.mv>3?.65:1)*(d<7?1.3:d>22?.55:1)*dif('aim'); // 플레이어 명중 확률 (노출 · 앉기 · 이동 · 거리) × 난이도 aim
  function shotE(e,tg){ // 적 사격: 명중은 확률(노출 시간이 길수록 정확), 예광탄은 항상 보인다
    const m=PP.muzzle(e.P),o=[m[0],m[1],m[2]],d=hypot(...V3.sub(tg.p,o));
    let hit=0;
    if(tg.pl===2)hit=G.coop.shoot(e,tg,d,dif); // 온라인: 다른 사람 (가려지면 빗나감 · 맞으면 그 사람에게 피해)
    else if(tg.pl){
      const acc=pHit(d);
      hit=R()<acc;
      if(hit){hurt(6+R()*6);hud.dA=atan2(o[0]-pl.p[0],o[2]-pl.p[2]);}
    }else if(R()<.12){tg.a.P.pose='hit';hit=1;}
    const miss=hit?.05:.35+d*.03,tp=[tg.p[0]+(R()-.5)*miss*2,tg.p[1]+(R()-.6)*miss,tg.p[2]+(R()-.5)*miss*2];
    const dd=nrm(V3.sub(tp,o));
    G.fx.tracer(o,dd,320,0);G.fx.burst('muzzle',o,{size:.025,dir:dd});
    G.addLight(o,[1,.7,.35],2.5,4,.05);G.sfx.play('r762',{pos:o,gain:.7}); // 북한군 AKM
    if(!hit){const t=solid(o,dd,60);if(t<60)G.fx.burst('hit',v3(o,dd,t),{size:.12});}
  }
  function kill(e,head){
    const P=e.P;P.pose='dead';P.dead=true;P.aim=null;e.ammo=Math.round((20+(R()*30|0))*dif('loot'));e.td=T;e.pl=R()<dif('plate',.15);e.gun=1; // 방탄판 확률 · 탄약 배율 = 난이도 (쉬움 15% · ×1) · AKM 은 총째로 가져가기 전까지 시신에 남는다
    if(e.k){e.gun=0;e.ammo=0;P.loaded=0;e.thr=0;} // RPG 사수 시신: RPG 도 AK 도 없음 (방탄판은 확률대로)
    free(e);S.kills++;
    const ds=D.seg[sg.id];ds&&(ds.kills=S.kills);
    NG()&&G.coop.kill(e,head); // 온라인: 누가 잡았는지 · 시신의 것 (손님마다 따로 줍기)
    const dead=E.filter(x=>x.P.dead).sort((a,b)=>(a.td||0)-(b.td||0)),cap=QL()?22:9; // 시신 수 제한 (LOW 는 적게) · 1.12: 쓰러진 차례로 (E 차례면 일찍 나와 방금 쓰러진 적 — 수갑 찬 무릎 모습 — 이 먼저 사라질 수 있음)
    if(dead.length>cap){const o=dead.find(x=>!x.pl&&!(x.ammo>0))||dead.find(x=>!x.pl)||dead[0];PP.remove(o.P);E.splice(E.indexOf(o),1);} // 이미 뒤진 시신(방탄판 · 탄약 없음)부터 치움 → 다음은 방탄판 없는 것 → 가장 오래된 것 (LOW 에서 안 주운 방탄판이 사라지지 않게)
    if(sg.id==='fight'&&!sg.k1&&o0.onSeg&&S.kills>=X.fight.cp&&!segDone()){sg.k1=1;ck=mkCk(1);} // (1.06) 체크포인트 k1: 25명 (이야기가 부른 전투만 — 시험이 직접 부른 start 는 1.05 그대로)
    if(segDone()&&!(NG()?G.coop.allDown():pl.dead))segEnd(); // 죽어 있는 동안 아군이 끝내도 승리는 부활 뒤에 (전사 화면을 덮지 않게)
  }
  function cuffE(e){if(!e||e.P.dead)return 0;e.P.cuf=1;kill(e,false);CF.on(e.P);return 1;} // 1.12 수갑: 처치와 같은 길 (처치 수 · 체크포인트 · 구간 끝) + 무릎 꿇린 모습
  function damage(e,dmg,part){
    if(e.P.dead)return;
    e.hp-=part==='head'?999:part==='limb'?dmg*.6:dmg;
    if(e.hp<=0)kill(e,part==='head');else{e.P.pose='hit';e.re=max(e.re,.3*dif('re'));} // 맞고 멈칫 .3초 × 난이도 re
  }

  /* ── 아군: 엄폐 자리에서 보이는 적을 쏜다 (죽지 않음) ── */
  function ally(a,dt){
    const P=a.P,q=a.post,lp=C.l(pl.p);
    // 플레이어가 가까이 오면 옆 좌석 열 사이(다리 공간)로 비켜 선다
    const yield_=abs(lp[2]-q[1])<1&&abs(lp[0])<.6,rz=11.6-Math.round((11.6-q[1])/.8)*.8+.42,tx=yield_?.62:q[0];
    const tz=yield_?rz:q[1],dx=tx-P.p[0],dz=tz-P.p[2];
    if(abs(dz)>.3&&abs(P.p[0])>.15&&!yield_){P.p[0]+=cl(-P.p[0],-2*dt,2*dt);P.pose='walk';return;}
    if(hypot(dx,dz)>.08){const L=hypot(dx,dz),s=min(L,(L>1?2.4:1.5)*dt);P.p[0]+=dx/L*s;P.p[2]+=dz/L*s;if(L>.3){P.pose=L>1?'run':'walk';P.yaw=atan2(dx,dz);P.aim=null;return;}}
    if((a.t-=dt)<=0){ // 표적 고르기
      a.t=.5;const eye=PP.eye(P);let best=null,bd=45;
      for(const e of E){if(e.P.dead||e.P.vis===false)continue;const c=chest(e.P),d=hypot(...V3.sub(c,eye));if(d<bd&&los(eye,c)){bd=d;best=e;}}
      if(best!==a.tg)a.cd=max(a.cd,.4);a.tg=best;
    }
    const e=a.tg&&!a.tg.P.dead?a.tg:null;
    if(e){
      const c=chest(e.P),l=C.l(c);P.aim=c;P.look=c;P.yaw=atan2(l[0]-P.p[0],l[2]-P.p[2]);
      a.cd-=dt;
      if(a.cd<=0){ // 3발 점사
        const m=PP.muzzle(P),o=[m[0],m[1],m[2]],h=R()<.1,tp=h?c:v3(c,[(R()-.5)*1.2,(R()-.4)*.8,(R()-.5)*1.2]),d=nrm(V3.sub(tp,o));
        G.fx.tracer(o,d,340,0);G.fx.burst('muzzle',o,{size:.025,dir:d});G.addLight(o,[1,.75,.4],2,4,.05);G.sfx.play('r556',{pos:o,gain:.6}); // 아군 K2
        if(h){damage(e,40,'body');G.fx.burst('hit',c,{size:.1});}
        a.bn=(a.bn||0)+1;a.cd=a.bn%3?.12:.9+R()*1.2;P.pose='fire';
      }else if(a.cd>.3)P.pose=q[2]?'crouch':'aim';
    }else{P.aim=null;P.look=null;P.pose=q[2]?'crouch':'stand';P.yaw+=((q[3]||0)-P.yaw)*min(1,dt*3);}
  }

  /* ── 1.06 구간 (CONTRACT v9 · WP-B): fight(50) → '1차 공격 격퇴' → tail(꼬리 동체 탈환 20) → '꼬리 동체 확보' → defend(복귀 · 공격 5번) → finish
     구간 바꿈은 stop 없이 (포인터 고정 · 일시정지 메뉴 그대로). o0.ext 가 없으면(?ext=0 · 시험이 직접 부른 start) 50명 = 승리 (1.05) ── */
  const SEGS=['fight','tail','defend'],POST0=[[0,4.9,1,0],[0,3.55,0,0],[0,-.85,1,PI],[0,.5,0,PI]];
  const TOT={tail:X.tail.def.length+X.tail.rein,defend:X.def.waves.reduce((a,b)=>a+b,0)},cum=w=>X.def.waves.slice(0,max(0,w)).reduce((a,b)=>a+(NG()?G.coop.tot(b):b),0);
  const reinN=()=>NG()?max(X.tail.rein,G.coop.tot(TOT.tail)-X.tail.def.length):X.tail.rein,totN=id=>NG()?id==='tail'?X.tail.def.length+reinN():cum(X.def.waves.length):TOT[id]; // 온라인: 꼬리 증원 · 공격마다 적 수 × 사람 수 배율
  const capOf=c=>{const l=NG()?G.coop.QL|0:G.Q?G.Q.level|0:0;return c[min(2,l)]+(l>0?dif('press',0):0)+(NG()?G.coop.capAdd(c[min(2,l)]):0);}; // 온라인: 사람 수만큼 더 // 살아 있는 적 상한 (LOW · MEDIUM · HIGH) + press (LOW 제외)
  const pw=(x,z)=>C.w([x,0,z]),tw=(x,z)=>C.w(M4.point(TR,[x,0,z])),tq=p=>M4.point(TRI,C.l(p)); // 평면 → 월드 · 꼬리 → 월드 · 월드 → 꼬리
  const zone=p=>floorAt(p[0],p[2],p[1]+.9)[1],h2=(a,b)=>hypot(a[0]-b[0],a[2]-b[2]),gp=p=>[p[0],floorAt(p[0],p[2],p[1]+.5)[0],p[2]];
  const inTail=()=>NG()?G.coop.any(p=>p.ins===2&&tq(p.p)[2]<X.tail.inZ):pl.ins===2&&tq(pl.p)[2]<X.tail.inZ; // 온라인: 누구든 안에 들어가면 // 뒤 객실 안쪽 (꼬리 z < −9)
  const segDone=()=>S.kills>=S.total;
  const segD=(p,a,b)=>{const dx=b[0]-a[0],dz=b[2]-a[2],L=dx*dx+dz*dz||1,t=cl(((p[0]-a[0])*dx+(p[2]-a[2])*dz)/L,0,1);return hypot(p[0]-a[0]-dx*t,p[2]-a[2]-dz*t);};
  function ents(){ // 동체 출입구 [밖, 안, 안쪽 구역] (월드 — 구간 동안 기체는 그대로): 폭발 구멍 · 절단부 양쪽 · 앞문 둘 · 뒷문 둘
    return ent||(ent=[[pw(3.4,2.9),pw(1,2.9),1],[pw(2.8,-7.2),pw(0,-7),1],[pw(-2.8,-7.2),pw(0,-7),1],[pw(3.6,14.45),pw(.9,14.45),1],[pw(-3.6,14.45),pw(-.9,14.45),1],
      [tw(3.6,-14.45),tw(.9,-14.45),2],[tw(-3.6,-14.45),tw(-.9,-14.45),2]]);
  }
  function navTo(p,t){ // p 에서 t 로 가는 다음 월드 경유점 — 구역(0 바깥 · 1 앞 객실 · 2 뒤 객실): 객실 안은 통로 · 앞↔뒤는 절단부 · 안↔밖은 가까운 출입구
    const a=zone(p),b=zone(t);
    if(a===b){
      if(!a)return t;
      const L=a===1?C.l:tq,to=a===1?pw:tw,lp=L(p),lt=L(t);
      if(abs(lp[0])>.4&&abs(lp[2]-lt[2])>.8)return to(0,lp[2]); // 좌석 사이 → 통로 먼저
      if(abs(lt[0])>.4&&abs(lp[2]-lt[2])>.8)return to(0,lt[2]); // 통로를 따라 그 줄까지
      return t;
    }
    if(a&&b)return a===1?(C.l(p)[2]>-5.6?navTo(p,pw(0,-6.1)):tw(0,-7.9)):(tq(p)[2]<-7.3?navTo(p,tw(0,-7)):pw(0,-5.4));
    let best=null,bd=1e9;
    for(const q of ents()){if(a&&q[2]!==a)continue;const c=(a?h2(p,q[1])+h2(q[0],t):h2(p,q[0])+h2(q[1],t)+(q[2]!==b?2:0))+h2(q[0],q[1]);if(c<bd){bd=c;best=q;}}
    if(!a)return segD(p,best[0],best[1])<.7?best[1]:best[0]; // 밖 → 출입구 밖 → 안
    return segD(p,best[1],best[0])<.7?best[0]:navTo(p,best[1]); // 안 → 출입구 안(통로로) → 밖
  }
  function goal(){ // 목표 지점 (#om 표지 · 봇 · F.nav): 꼬리 구간 = 뒤 객실 끝 (안에 들어가면 없음) · 사수 구간 복귀 = 앞 객실 (돌아오면 없음)
    if(sg.id==='tail')return inTail()?null:tw(0,-12.6);
    if(sg.id==='defend'&&sg.ph==='ret')return pl.ins===1&&C.l(pl.p)[2]>0?null:pw(0,1.6); // (표지는 각자 자기 자리 기준)
    return null;
  }
  F.nav=()=>{const g=F.on&&!pl.dead?goal():null;return g?navTo(pl.p,g):null;}; // 시험 훅 · 봇: 다음 월드 경유점 | null
  function objT(){ // #ct 아랫줄 (목표) — 전투는 1.05 그대로
    if(sg.id==='tail')return S.kills>=S.total?'꼬리 동체 안으로 들어가라':'꼬리 동체를 되찾아라';
    if(sg.id==='defend')return sg.ph==='ret'?'추락 현장으로 복귀':sg.ph==='brk'?`다음 공격 ${max(1,Math.ceil(sg.bt))}초`:`추락 현장을 지켜라 · 공격 ${sg.wave}/${X.def.waves.length}`;
    return'북한군을 제압하라';
  }
  function rally(id=sg.id){ // 부활 · 체크포인트 지점 [x,y,z,yaw] (월드): fight = o.pos (1.05) · tail 평면 (0,−2.5) 뒤를 봄 · defend 평면 (0,1.6)
    const y0=o0.yaw??-PI/2;
    if(id==='fight'){const s=o0.pos||C.w([0,0,2]);return[s[0],s[1],s[2],y0];}
    const q=X.rally[id],w=pw(q[0],q[1]);return[w[0],w[1],w[2],id==='tail'?y0+PI:y0];
  }
  function ckOk(c){ // 체크포인트 d 검사 (이어하기 · 망가진 값은 기본값 — 무기는 G.arms.restore 가 검사)
    if(!c||typeof c!=='object'||Array.isArray(c))return null;
    const num=(v,a,b)=>Number.isFinite(+v)?cl(Math.round(+v),a,b):a,dr=c.drops&&typeof c.drops==='object'?c.drops:{},cnt={};
    if(dr.cnt&&typeof dr.cnt==='object')for(const k in dr.cnt)if(DROP1[k])cnt[k]=num(dr.cnt[k],0,99);
    return{seg:SEGS.includes(c.seg)?c.seg:null,k:num(c.k,0,9),kills:num(c.kills,0,999),wave:num(c.wave,0,9),kit:c.kit&&typeof c.kit==='object'&&!Array.isArray(c.kit)?c.kit:null,drops:{cnt,hs:{n:num(dr.hs&&dr.hs.n,0,9),cap:1}}};
  }
  function mkCk(k,quiet){ // 체크포인트 (메모리) — quiet 가 아니면 이야기에 알림 (o.onSeg → G.story.cp · 알림)
    const c={seg:sg.id,k:k|0,kills:S.kills,wave:sg.wave|0,kit:AR.snap(),drops:JSON.parse(JSON.stringify(dropC))};
    NG()&&G.coop.host&&G.coop.emit('ckp',{seg:sg.id,k:k|0,kills:S.kills,wave:sg.wave|0}); // 온라인: 손님도 각자 자기 무기로 체크포인트
    if(!quiet&&o0.onSeg)try{o0.onSeg(sg.id,JSON.parse(JSON.stringify(c)));}catch(e){G.err('fps onSeg: '+(e.stack||e));}
    return c;
  }
  function beginSeg(id,c){ // 구간 시작 · 되살림. c = 체크포인트 {k,kills,wave} | {} (새로) | null (1.05 전투 시작 — 바꾸는 것 없음 · 난수 없음)
    sg={id,x:!!o0.ext,t:0,dk:sg.dk||0,st:{}};S.wave=0; // st: 남은 적 몰이 상태 (전투 · 꼬리 · 공격마다 새로)
    D.seg[id]=D.seg[id]||{kills:0,t:0,deaths:0};
    if(id==='fight'){
      S.total=o0.total||50;
      if(c){S.kills=cl(c.kills|0,0,S.total-1);dir={t:0,n:S.kills};sg.k1=c.k>=1||S.kills>=X.fight.cp;}
      D.seg.fight.kills=S.kills;return;
    }
    S.total=totN(id);S.kills=0;dir={t:0,n:0};sg.st={};
    posts=id==='tail'?X.posts.tail:POST0;A.forEach((a,i)=>a.post=posts[i%4]);
    if(id==='tail'){sg.di=0;sg.ri=0;sg.dt=c&&c.kit?.5:X.tail.wait;sg.rt=0;}
    else{
      sg.ph='ret';sg.rw=0;sg.wave=0;
      const w=c?min(c.k|0,X.def.waves.length):0;
      if(w>=X.def.cpWave){S.kills=dir.n=cum(w-1);sg.ph='brk';sg.bt=3;sg.wave=w-1;sg.skip=w;sg.dk=1;} // 중간 체크포인트: 공격 w 직전 (해질녘 끝)
    }
    D.seg[id].kills=S.kills;
  }
  function segEnd(){ if(!NH())return; // (온라인 손님: 끝은 방장이) 구간 처치 수를 채움: 1.05 전투 · 사수 구간 = 승리 · 확장 전투 · 꼬리 = 다음 구간 (다음 update 에서 — 무기 처리 도중이 아니게)
    if(sg.id==='defend'||sg.id==='fight'&&!sg.x)return finish();
    sg.adv=1;
  }
  function advance(){ // 다음 구간 (꼬리는 플레이어가 뒤 객실 안에 들어가야 — 시험 훅 segWin 은 무시)
    if(sg.id==='fight'||sg.id==='tail'&&(inTail()||sg.force))G.hazard&&G.hazard.clear(); // 구간 끝: 남은 폭발물 없앰
    if(sg.id==='fight'){banner('1차 공격 격퇴');beginSeg('tail',{});NG()&&G.coop.emit('seg',{id:'tail'});AR.topUp();dropsT();ck=mkCk(0);return;}
    if(sg.id==='tail'&&(inTail()||sg.force)){banner('꼬리 동체 확보');beginSeg('defend',{});NG()&&G.coop.emit('seg',{id:'defend'});AR.topUp();ck=mkCk(0);}
  }
  function segUI(id){ // 온라인 손님: 방장이 구간을 바꿈 → 같은 배너 · 구간 · 장전 (적은 방장이)
    if(!F.on||sg.id===id)return;G.hazard&&G.hazard.clear();
    if(id==='tail'){banner('1차 공격 격퇴');beginSeg('tail',{});AR.topUp();dropsT();}
    else if(id==='defend'){banner('꼬리 동체 확보');beginSeg('defend',{});AR.topUp();}
  }
  function banner(t){ui.fe.innerHTML=`<b>${t}</b>`;ui.fe.style.opacity=1;hud.feT=T+X.banner;} // #fe 배너 (2.5초 · finish 와 같은 자리)
  function restoreCk(c){ // 체크포인트부터 다시 (§4.2 · stop 없이): 방탄판 100 + 예비(난이도) · 그때의 무기(시작 장비 총 예비 ≥ 시작) · 바닥 총 다시(그때의 수) · 아군 자리 · 적 · 시신 치움 · 처치 · 공격 되돌림
    G.hazard&&G.hazard.clear();
    for(const e of E)PP.remove(e.P);E=[];occ={};fires=[];
    dropC=JSON.parse(JSON.stringify(c.drops));AR.drops.clear();AR.restore(c.kit,{floor:true});
    const s=rally(c.seg),o=NG()?G.coop.roff(c.seg):[0,0,0];s[0]+=o[0];s[2]+=o[2];Object.assign(pl,{p:[s[0],floorAt(s[0],s[2],s[1]+1)[0],s[2]],yaw:s[3],pit:-.04,vy:0,cr:0,dead:0,end:0,ended:0,iv:T+3,rp:0,bn:0,bt:0,ex:0,ins:zone(s),sl:0,slc:0,sj:null,slk:0,slR:0});
    Object.assign(S,{hp:100,plate:100,spare:dif('spare',3),body:0,dead:0});
    beginSeg(c.seg,c);ck=c;
    drops1();c.seg!=='fight'&&dropsT();
    for(const a of A){const q=a.post;a.P.p=[q[0],0,q[1]];a.P.yaw=q[3]||0;a.tg=null;a.P.pose=q[2]?'crouch':'stand';}
    ui.fd.style.display='none';ui.fdK='';ui.fdB.style.display='';ui.fe.style.opacity=0;hud.feT=0;hud.msg=['체크포인트부터 다시',T+3];
  }
  function dropsT(){ // 꼬리 구간: 뒤 통로 바닥 총 2 (수 · 중화기 상한은 dropC 공유)
    const c=[];for(let z=-7.6;z>=-12;z-=.55){const w=tw(.04,z);w[1]=floorAt(w[0],w[2],w[1]+.6)[0];c.push(w);}
    AR.drops.scatter(c,X.tail.drops,DROP1,{cnt:dropC.cnt,hs:dropC.hs,gap:1.6,frame:adapter().frame,away:PP.list.map(P=>{const w=wp(P);return[w[0],0,w[2],1.2];}),yaw:()=>(R()<.5?0:PI)+.1});
  }
  function mound(j){ // 꼬리에서 j 번째로 가까운 흙더미의 바깥쪽 (꼬리 반대편 1.6 m)
    const c=tw(0,-14),M=C.K.cover.slice(0,8).map(b=>[h2(b,c),b]).sort((a,b)=>a[0]-b[0]),b=M[min(j,M.length-1)][1],n=nrm([b[0]-c[0],0,b[2]-c[2]]),p=[b[0]+n[0]*1.6,0,b[2]+n[2]*1.6];
    p[1]=C.ground(p[0],p[2]);return p;
  }
  function spawnT(i){ // 꼬리 구간 적 i: 수비(X.tail.def — 플레이어에게 안 보이면 제자리, 보이면 뒷문 밖에서 걸어 들어감) · i ≥ 14 증원 (뒷문 → 통로)
    const t=X.tail,eye=v3(pl.p,[0,1.6,0]),W=(p,st,key,o)=>Object.assign({p:[p[0],0,p[2]],st,key,ins:zone(p)>0},o);
    let p0,path,kind='';
    if(i<t.def.length){
      const d=t.def[i],m=d[3][0]==='m'?mound(+d[3][1]):null,post=gp(m||(d[3]==='p'?pw(d[0],d[1]):tw(d[0],d[1])));
      const sd=(m?tq(m)[0]:d[0])>=0?1:-1,door=[tw(sd*3.6,-14.45),tw(sd*.9,-14.45)],vis=los(eye,v3(post,[0,1.5,0]));
      kind=d[4]&&dif('rpg',0)>0?d[4]:''; // RPG 사수: 쉬움(rpg 0)은 AK 수비
      if(d[3]==='t')path=vis?[W(door[0],0,'do'+sd),W(door[1],0,'di'+sd),W(post,d[2],'t'+i)]:[W(post,d[2],'t'+i)];
      else path=[W(post,d[2],'t'+i,{hm:t.hm}),...(d[3]==='p'?[W(pw(sd*2.6,-7.2),0,'bo'+sd),W(pw(0,-7.1),0,'bi'),W(tw(0,-8.6),1,'tb')]:[W(door[0],0,'do'+sd),W(door[1],0,'di'+sd),W(tw(sd*.7,-14.2),1,'tv'+sd)])];
      p0=vis?gp(tw(sd*4,-16)):post;
    }else{
      const sd=i%2?1:-1;p0=gp(tw(sd*4,-16));
      path=[W(tw(sd*3.4,-14.45),0,'do'+sd),W(tw(sd*.9,-14.45),0,'di'+sd),W(tw(0,i%2?-11:-12.6),i%2?1:2,'tr'+i%2)];
    }
    const P=PP.add('nk',{p:p0.slice(),pose:'run',gun:kind?'rpg7':'ak',seed:300+i*7});
    const e={P,path,wi:0,st:'go',t:0,tg:null,re:0,bn:0,bt:0,nb:0,hp:Math.round(100*dif('hp')),stuck:0,slot:[0,0],key:''};
    if(kind){e.k='rpg';e.rk=t.rk;e.stay=1;}
    E.push(e);dir.n++;
  }
  function strag(al,left,dt){ // 남은 적 몰이 (G.story.straggle): 살아 있는 적 ≤ 3 · 처치 없이 20초 → 돌진 + ▼ · 90초 → 처치
    G.story&&G.story.straggle&&G.story.straggle(sg.st,al,dt,{rush:e=>{e.rush=1;e.k&&(e.k='rpg0',e.wd=0);if(e.st==='hold'){free(e);e.st='go';e.t=0;}e.goal=null;},kill:e=>kill(e),pos:e=>e.P.p,left});
  }
  function dirTail(dt){ // 꼬리 구간: 수비 14 → (수비 8명 처치 뒤) 증원 6 · 살아 있는 적 상한
    const t=X.tail,al=E.filter(e=>!e.P.dead),cap=capOf(t.cap);
    sg.dt-=dt;sg.rt-=dt;
    if(sg.di<t.def.length){if(sg.dt<=0&&al.length<cap){spawnT(sg.di++);sg.dt=.4;}}
    else if(sg.ri<reinN()&&S.kills>=t.after&&al.length<cap&&sg.rt<=0){spawnT(t.def.length+sg.ri++);sg.rt=t.gap[0]+R()*(t.gap[1]-t.gap[0]);}
    strag(al,t.def.length-sg.di+reinN()-sg.ri,dt);
  }
  function dirDef(dt){ // 사수 구간: 앞 객실로 돌아오면(또는 45초) 공격 1~5 · 사이 12초 · 공격 2부터 RPG 1 · 공격 3부터 3번째마다 먼 고리 · 남은 적 몰이
    const d=X.def;
    if(sg.ph==='ret'){sg.rw+=dt;if((NG()?G.coop.any(p=>p.ins===1&&C.l(p.p)[2]>0):pl.ins===1&&C.l(pl.p)[2]>0)||sg.rw>=d.wait)wave(1);return;} // 온라인: 누구든 돌아오면
    if(sg.ph==='brk'){if((sg.bt-=dt)<=0)wave(sg.wave+1);return;}
    const end=cum(sg.wave),al=E.filter(e=>!e.P.dead);
    dir.t-=dt;
    if(dir.n<end&&al.length<capOf(d.cap)&&dir.t<=0){const k=dir.n-cum(sg.wave-1),rq=dif('rpg',0);spawn(sg.wave>=d.farFrom&&k%d.farN===d.farN-1,sg.wave>=d.rpgFrom&&rq>0&&(k===1||rq>1&&k===6));dir.t=k<4?.45:.8+R()*.8;}
    strag(al,end-dir.n,dt);
    if(S.kills>=end&&sg.wave<d.waves.length){sg.ph='brk';sg.bt=d.brk;}
  }
  function wave(w){ // 공격 w: 시작 장비 총 예비 탄 ≥ 시작 · 공격 4 = 중간 체크포인트 (되살린 그 공격은 다시 쓰지 않음)
    sg.ph='wave';sg.wave=S.wave=w;sg.st={};dir.t=0;AR.topUp();
    if(w===X.def.cpWave&&sg.skip!==w)ck=mkCk(w);
    sg.skip=0;
  }
  F.rein=()=>D.seg.tail||D.seg.defend?{k:(D.seg.tail?D.seg.tail.kills:0)+(D.seg.defend?D.seg.defend.kills:0),n:NG()?totN('tail')+totN('defend'):TOT.tail+TOT.defend}:null; // 끝 카드 '증원 북한군 n / 96' (확장 흐름일 때만)
  F.X=X;F.ck=()=>ck&&JSON.parse(JSON.stringify(ck));
  F.segWin=()=>{ // 시험 훅: 지금 구간을 끝냄 (살아 있는 적 처치 · 처치 수 = 구간 전체 · 꼬리 안 조건 무시) → 이야기 흐름대로 다음 구간 · 승리
    if(!F.on||pl.end)return null;
    if(pl.dead){pl.dead=0;Object.assign(S,{dead:0,plate:100,body:0});ui.fd.style.display='none';}
    for(const e of E)if(!e.P.dead){e.P.dead=true;e.P.pose='dead';e.P.aim=null;e.ammo=0;e.gun=0;free(e);}
    if(sg.id==='tail'){sg.di=X.tail.def.length;sg.ri=reinN();}
    if(sg.id==='defend'){sg.wave=S.wave=X.def.waves.length;sg.ph='wave';}
    S.kills=S.total;dir.n=S.total;sg.force=1;const ds=D.seg[sg.id];ds&&(ds.kills=S.kills);
    segEnd();return sg.id;
  };
  F.net={ // 1.07 온라인 (mod_coop): 방장 = 적 · 아군 · 구간 · 처치 수 · 손님 = 자기 몸 · 무기 · 줍기 · 방장이 보낸 피해
    get T(){return T;},get sg(){return sg;},get A(){return A;},solid,los,floor:floorAt,env:hzEnv,
    damage:(e,dm,part)=>damage(e,dm,part), // 방장: 손님이 맞힌 적
    blast:(p,r,f)=>{const g=typeof f==='function'?f:AR.blastF;let k=0;for(const e of E){if(e.P.dead)continue;const c=chest(e.P),d=hypot(...V3.sub(c,p));if(d<r&&los(p,c)){damage(e,g(d),'body');e.P.dead&&k++;}}return k;}, // 방장: 손님의 RPG · 수류탄 · 화염병 (f = 손님이 보낸 피해 곡선 · 없으면 RPG)
    cuff:(nid,by,p)=>{const e=E.find(x=>x.nid===nid&&!x.P.dead&&!x.proxy);if(!F.on||!e||!Array.isArray(p))return 0;const w=wp(e.P);if(hypot(w[0]-p[0],w[2]-p[2])>3||abs(w[1]-p[1])>2)return 0;return cuffE(e);}, // 1.12 방장: 손님의 수갑 (그 손님의 마지막 자리에서 3 m 안 · G.coop.by = 그 손님)
    hurt:(dm,a)=>{if(safe())return;hurt(dm);hud.dA=a;}, // 손님: 방장이 보낸 적 총탄
    hz:b=>hzHit(b),hm:v=>{hud.hm=v;},
    retry:()=>{if(F.on){pl.dead||(pl.dead=T,S.dead=1);retry();}}, // 방장: 모두 쓰러짐 → 체크포인트
    restore:()=>{if(!F.on||!ck)return false;pl.rt=0;restoreCk(ck);return true;}, // 손님: 방장과 같은 체크포인트 (자기 무기)
    mk:k=>{if(F.on)ck=mkCk(k);},respawn:off=>respawn(off),segUI:id=>segUI(id),
    fin:()=>{if(!F.on||pl.end)return;if(pl.dead){pl.dead=0;S.dead=0;ui.fd.style.display='none';}pl.end=T+40;finFx();} // 손님: 방장이 이김 → 배너 (끝 카드는 방장의 'end' 가 — 숫자 같게 · 40초는 방장이 사라졌을 때만)
  };

  /* ── 플레이어 ── */
  function adapter(){ // mod_arms 스토리 1 어댑터 (§3.2)
    const PS={}; // 1.12 갈고리 상태
    return {story:1,hits:'enemy',hud:'fps',eye:()=>G.cam.pos,fwd:()=>fwd(pl.yaw,pl.pit),solid,me:()=>pl,
      ground:(x,z,y)=>floorAt(x,z,(y??pl.p[1])+.6)[0],
      collide:(p,r)=>{const q=[p[0],p[1],p[2]];move(q,0,0,r);return q;},
      ray:(o,d,t)=>{for(const x of A)x.P.vis=false;const h=PP.ray(o,d,t);for(const x of A)x.P.vis=true;return h;}, // 아군 오사 없음
      onHit:(P,part,dmg)=>{const e=E.find(x=>x.P===P);if(!e)return 0;if(NG()&&!G.coop.host){hud.hm=1;return G.coop.claim(e,dmg,part);}NG()&&(G.coop.by=G.coop.pid);damage(e,dmg,part);hud.hm=e.P.dead?2:1;if(e.P.dead){D.pk++;return 2;}return 1;}, // 온라인 손님: 방장에게 '맞혔다'
      onBlast:(p,r,f)=>{if(NG()&&!G.coop.host)return G.coop.blast(p,r,f);NG()&&(G.coop.by=G.coop.pid);let k=0;for(const e of E){if(e.P.dead)continue;const c=chest(e.P),d=hypot(...V3.sub(c,p));if(d<r&&los(p,c)){damage(e,f(d),'body');e.P.dead&&(k++,D.pk++);}}if(k)hud.hm=2;return k;},
      hurtSelf:(dm,body)=>{ // 로켓 폭발 · 후폭풍: 방탄판 피해 (2.5 m 안: 방탄판 0 + 몸 1발)
        if(safe())return;D.ht++;hud.dd=hud.fl=1;G.sfx.play('hit',{gain:.8});
        if(body){S.plate=0;bodyHit(0);}else if(S.plate>0)S.plate=max(0,S.plate-dm);else bodyHit(0);D.mh=min(D.mh,S.plate);},
      allow:()=>pl.dead||pl.end?OFFA:pl.rp>0?RPA:ONA,busyE:()=>!!hud.pkN||hud.eT===T,people:()=>PP.list.map(wp),
      onCuff:P=>{const e=E.find(x=>x.P===P);if(!e||P.dead||pl.dead||pl.end)return 0; // 1.12 수갑: 처치로 셈 (온라인 손님 = 방장에게 'cf')
        if(NG()&&!G.coop.host){if(typeof G.coop.cuf!=='function'||!G.coop.cuf(e.nid))return 0;hud.hm=1;return 1;}
        NG()&&(G.coop.by=G.coop.pid);if(!cuffE(e))return 0;hud.hm=2;D.pk++;return 1;},
      pull:(q,dt)=>{if(pl.dead||pl.end)return -1;pl.vy=0;return CF.pull(PS,q,dt,()=>pl.p,(dx,dz)=>move(pl.p,dx,dz,.22));}, // 1.12 갈고리: 기내 벽 · 잔해 · 엔진 충돌 그대로 · 당기는 동안 vy 0
      targets:()=>{const o=[];for(const e of E)AR.pts(e.P,o);return o;}, // M134 자석 조준: 살아 있는 적의 몸통 · 머리 (mod_arms)
      frame:p=>{const z=floorAt(p[0],p[2],p[1]+.6)[1];return z===1?C.M:z===2?M4.mul(C.M,TR):null;}}; // 기내 바닥 기울기를 따른다
  }
  function drops1(){ // 바닥 총 (§4.3): 기내 2~3 · 바깥 나머지 (모두 7) — 엄폐물 · 엔진 · 아군 자리 · 시작점 · 등장 지점 · 사람(1.2 m) 근처 제외
    const c0=C.w([0,0,0]),hz=C.K.hole[2],inn=[],out=[];
    for(let z=-13.5;z<=13;z+=.9){ // 기내: 통로 가운데 (좌석과 .3 m 이상 · 통로 방향으로 눕힘)
      if(z>-7.5&&z<-5)continue;const x=.05+(R()-.5)*.14;if(abs(z-hz)<1.4)continue; // 폭발 구멍 줄 제외
      const w=z<-6.45?C.w(M4.point(TR,[x,0,z])):C.w([x,0,z]);w[1]=floorAt(w[0],w[2],w[1]+.6)[0];inn.push(w);
    }
    for(let i=0;i<60;i++){const a=R()*2*PI,r=5+R()*17,x=c0[0]+sin(a)*r,z=c0[2]+cos(a)*r;if(!floorAt(x,z,C.ground(x,z)+.6)[1])out.push([x,C.ground(x,z),z]);}
    const eg=C.w([-5.9,-1.6,3]),s=o0.pos||C.w([0,0,2]),away=[[eg[0],0,eg[2],2.4],[s[0],0,s[2],2.5],...posts.map(q=>{const w=C.w([q[0],0,q[1]]);return[w[0],0,w[2],1.2];}),...C.K.spawn.map(p=>[p[0],0,p[2],5]),...PP.list.map(P=>{const w=wp(P);return[w[0],0,w[2],1.2];})];
    const ok=p=>!C.K.cover.some(b=>abs(p[0]-b[0])<b[3]+.6&&abs(p[2]-b[2])<b[5]+.6&&p[1]<b[1]+b[4]+.6)&&abs(C.ground(p[0]+.5,p[2])-C.ground(p[0]-.5,p[2]))<.35&&abs(C.ground(p[0],p[2]+.5)-C.ground(p[0],p[2]-.5))<.35;
    const okIn=p=>!C.K.cover.some(b=>abs(p[0]-b[0])<b[3]+.6&&abs(p[2]-b[2])<b[5]+.6&&p[1]<b[1]+b[4]+.6);
    const o={cnt:dropC.cnt,hs:dropC.hs,away,frame:AR.drops&&adapter().frame},k=2+(R()<.5?1:0); // 수 · 중화기 상한: dropC (체크포인트에 저장 → 다시 뿌릴 때 그대로)
    const a=AR.drops.scatter(inn,k,DROP1,{...o,ok:okIn,yaw:()=>(R()<.5?0:PI)+(R()-.5)*.35});
    AR.drops.scatter(out,7-a.length,DROP1,{...o,ok});
  }
  const has556=()=>AR.inv.slot.some(k=>k&&AR.W[k].cal==='556'),own=k=>AR.inv.slot.includes(k);
  function offer(e){ // 시신이 다음 E 로 줄 것: 'pl' 방탄판 · 'am' 탄약(+빈 칸이면 AKM) · 'sw' AKM 으로 바꾸기
    const P=AR.inv.pool,C2=AR.CAP;
    if(e.pl&&S.spare<3)return'pl';
    if(e.ammo>0&&((P['762r']|0)<C2['762r']||has556()&&(P['556']|0)<C2['556']||own('k7')&&(P['9']|0)<C2['9']||e.gun&&!own('akm')&&AR.canTake('akm')==='free'))return'am';
    if(e.gun&&!own('akm')&&AR.canTake('akm')==='swap')return'sw';
    return'';
  }
  function pickups(use){ // 쓰러진 적의 방탄판 · 탄창 · AKM — E 로만 (밟아서 줍지 않음)
    let near=null,nd=2.4;
    for(const e of E)if(e.P.dead&&T-e.td>.6&&offer(e)){const d=hypot(e.P.p[0]-pl.p[0],e.P.p[2]-pl.p[2]);if(d<nd&&abs(e.P.p[1]-pl.p[1])<1.3){nd=d;near=e;}}
    if(near)near.of=offer(near);
    if(near&&use&&!pl.dead){ // 이 E 는 시신이 씀 → 같은 프레임 바닥 총 줍기 없음 (busyE · 한 번 누름 = 한 가지)
      const of=near.of;hud.eT=T;
      if(of==='pl'||of==='am'){
        const pt=near.pl&&S.spare<3;let tk=0;if(pt){S.spare++;near.pl=0;}
        if(near.ammo>0&&(!pt||offer(near)==='am')){ // 탄약: 7.62×39 · 5.56 총이 있으면 +30 · K7 이 있으면 +15 · 주무기 칸이 비었으면 AKM 째로
          AR.addPool('762r',near.ammo);has556()&&AR.addPool('556',30);own('k7')&&AR.addPool('9',15);near.ammo=0;
          if(near.gun&&!own('akm')&&AR.canTake('akm')==='free'){AR.take('akm',30,0);tk=1;near.gun=0;near.P.gun=0;hud.msg=[AR.st.msg,T+2.5];}
        }
        tk||G.sfx.play('pick');hud.pk=1.2;hud.pkT=pt?'방탄판 +1':'탄창 획득!'; // AKM 을 가져가면 take() 가 소리를 냄
      }else if(of==='sw'){AR.take('akm',30,0);near.gun=0;near.P.gun=0;hud.pk=1.2;hud.pkT='';}
      return null;
    }
    return near;
  }

  function botThink(dt){ // 테스트용 자동 플레이어 (빈 총이면 봇만 다른 총으로 바꿈)
    const b=pl.bot||(pl.bot={t:0,tg:null,idle:0,sh:0}),eye=G.cam.pos,I=AR.inp,id=AR.cur,w=AR.W[id]||{},iv=AR.inv;
    Object.assign(inp,{f:0,s:0,run:0,cr:0,use:0,pf:S.plate<=10&&S.spare>0});
    Object.assign(I,{fire:0,ads:0,rl:0,use:0,mode:0,scope:w.sc===1&&!iv.scope[id]?1:0,slot:0,wh:0,breath:0});
    if(pl.dead){T-pl.dead>2&&revive();return;}
    if((b.t-=dt)<=0){
      b.t=.25;let best=null,bd=sg.id==='fight'?60:100,br=bd; // (1.06) 새 구간은 100 m · RPG 사수 먼저 (거리 절반으로 셈)
      for(const e of E){if(e.P.dead)continue;const c=chest(e.P),d0=hypot(...V3.sub(c,eye)),d=e.k==='rpg'?d0*.5:d0;if(d<bd&&los(eye,c)){bd=d;br=d0;best=e;}}
      b.tg=best;b.td=br;
    }
    const left=k=>k&&(iv.mag[k]|0)+(iv.pool[AR.W[k].cal]|0)>0;
    if(!left(id)){const s=iv.slot.findIndex(left);s>=0&&(I.slot=s+1);}
    else if(id==='rpg7'&&b.tg&&b.td<9&&!AR.rocket){const s=iv.slot.findIndex(k=>k&&k!=='rpg7'&&left(k));s>=0&&(I.slot=s+1);} // 가까운 적에게는 로켓을 쏘지 않는다 (1.12: RPG-7 은 3번 칸)
    else if(id!=='rpg7'&&iv.slot[2]==='rpg7'&&left('rpg7')&&b.tg&&b.td>14&&AR.st.sw<=0&&AR.st.rl<=0)I.slot=3; // 먼 적에게는 다시 로켓
    const m=AR.mag;
    if(b.tg&&!b.tg.P.dead){
      b.idle=0;const c=chest(b.tg.P),d=V3.sub(c,eye),ty=atan2(d[0],d[2]),tp=atan2(d[1],hypot(d[0],d[2]));
      let dy=ty-pl.yaw;dy-=Math.round(dy/(2*PI))*2*PI;
      pl.yaw+=cl(dy,-5*dt,5*dt);pl.pit+=cl(tp-pl.pit,-4*dt,4*dt);
      I.ads=1;inp.cr=hypot(...d)>8&&id!=='m134'?1:0;
      const err=abs(dy)+abs(tp-pl.pit),md=w.md&&w.md[iv.mode[id]|0];
      if(err<.05+AR.spread()&&(m>0||id==='m134')&&!(id==='rpg7'&&b.td<9)){b.sh-=dt;if(md==='auto'||md==='spin'||b.sh<=0){I.fire=1;b.sh=.22;}}
      if(m===0&&id!=='rpg7'||id==='rpg7'&&m===0&&!AR.rocket)I.rl=1;
    }else{
      b.idle+=dt;if(m<(w.mag||30)*.5)I.rl=1;
      const lp=C.l(pl.p);let goal=null,pd=9;
      for(const e of E)if(e.P.dead&&(e.ammo>0&&(iv.pool['762r']|0)<90||e.pl&&S.spare<3)&&abs(e.P.p[1]-pl.p[1])<1){const d=hypot(e.P.p[0]-pl.p[0],e.P.p[2]-pl.p[2]);if(d<pd){pd=d;goal=e.P.p;inp.use=1;}}
      const nv=!goal&&b.idle>2.5&&sg.id!=='fight'?F.nav():null; // (1.06) 목표(절단부 → 뒤 객실 · 복귀)로
      if(nv)goal=nv;
      else if(!goal&&b.idle>2.5){ // 가장 가까운 적 쪽으로 통로를 따라 이동 (꼬리 구간은 출입구 · 절단부를 지나서)
        let ne=null,nd=1e9;for(const e of E)if(!e.P.dead){const d=hypot(e.P.p[0]-pl.p[0],e.P.p[2]-pl.p[2]);if(d<nd){nd=d;ne=e;}}
        if(ne&&sg.id==='tail'){goal=navTo(pl.p,ne.P.p);if(h2(goal,pl.p)<.5)goal=null;}
        else if(ne){const l=C.l(ne.P.p);goal=C.w([abs(lp[0])>.4?0:cl(l[0],-.1,.1),0,cl(l[2],-5,13)]);if(abs(goal[2]-pl.p[2])+abs(goal[0]-pl.p[0])<.5)goal=null;}
      }
      if(goal){const d=[goal[0]-pl.p[0],goal[2]-pl.p[2]];let dy=atan2(d[0],d[1])-pl.yaw;if(sg.id!=='fight')dy-=Math.round(dy/(2*PI))*2*PI;pl.yaw+=cl(dy,-3*dt,3*dt);pl.pit*=.9;inp.f=1;} // 새 구간: 짧은 쪽으로 돌기
    }
    if(pl.bn>.1)inp.f=-1; // 불에서 물러난다
    const hz=G.hazard&&G.hazard.list().find(h=>h.t!=null&&h.t<2&&h2(h.p,pl.p)<6); // (1.06) 곧 터질 수류탄 · 포탄 6 m 안 → 반대쪽으로 달림 (조준은 그대로)
    if(hz){const a=nrm([pl.p[0]-hz.p[0],0,pl.p[2]-hz.p[2]]),fx=sin(pl.yaw),fz=cos(pl.yaw);inp.f=a[0]*fx+a[2]*fz;inp.s=-a[0]*fz+a[2]*fx;inp.run=inp.f>.3?1:0;inp.cr=0;b.ev=(b.ev||0)+1;}
  }

  function player(dt){
    const K=G.keys,V=AR.view,tap=c=>{const v=K[c]&&!kp[c];kp[c]=K[c];return v;},tF=tap('KeyF'),tN=tap('Enter'),tJ=tap('Space');
    if(F.bot)AR.bot=true,botThink(dt); // 봇은 G.arms.inp 를 직접 채운다 (테스트는 G.arms.bot 만 켜서 입력을 줄 수 있음)
    else Object.assign(inp,{f:(K.KeyW?1:0)-(K.KeyS?1:0),s:(K.KeyD?1:0)-(K.KeyA?1:0),run:K.ShiftLeft||K.ShiftRight?1:0,cr:K.KeyC||K.ControlLeft?1:0,use:K.KeyE,pf:tF});
    if(pl.dead&&tN&&!F.bot)revive();
    // 시점 (배율만큼 감도 ↓)
    const ms=.0022*V.sens,sk=.0015*(1-V.ovA*.7);
    pl.yaw-=mouse.dx*ms;pl.pit=cl(pl.pit-mouse.dy*ms,-1.35,1.35);pl.sw=[cl(pl.sw[0]*.85-mouse.dx*sk,-.12,.12),cl(pl.sw[1]*.85+mouse.dy*sk,-.12,.12)];mouse.dx=mouse.dy=0;
    // 이동 (총마다 속도 배율 · M134 는 달리기 없음 · 조준 중 Shift 는 숨 참기)
    const ck=!!inp.cr,cp=ck&&!pl.ck0;pl.ck0=ck;if(!ck)pl.slk=0;pl.slc=max(0,(pl.slc||0)-dt); // G1 슬라이딩: C 새로 누름 · slk 슬라이드 점프 뒤 C 를 뗄 때까지 서 있음 · slc 다시 쓰기까지
    const fx=sin(pl.yaw),fz=cos(pl.yaw),mx=fx*inp.f-fz*inp.s,mz=fz*inp.f+fx*inp.s; // +X 가 왼쪽: 오른쪽(D) = (-cos, sin)
    const ml=hypot(mx,mz),ox=pl.p[0],oz=pl.p[2];
    if(cp&&pl.run&&!pl.sl&&pl.slc<=0&&!pl.vy&&!pl.dead&&!pl.end&&!F.bot&&!V.nosprint&&!(V.scope&&AR.inp.ads)&&ml>0){pl.sl=1e-6;pl.slD=[mx/ml,mz/ml];pl.slV=5.6*SL.k*V.mv;pl.slT=slT(pl.slV,3.1*.5*V.mv);pl.slB=0;G.sfx.play('splash',{gain:.35,rate:.5});} // 달리다가 C → 슬라이딩 (M134 는 달리기가 없어 못 함)
    pl.cr+=((ck&&!pl.slk||pl.sl?1:0)-pl.cr)*min(1,dt*10);
    const run=inp.run&&inp.f>0&&!AR.inp.ads&&!V.nosprint&&!pl.sl&&(F.bot||pl.cr<.3),spd=(run?5.6:3.1*(1-pl.cr*.5)*(1-V.ads*.35))*V.mv; // 앉은 채로는 달리지 않음 (슬라이딩이 끝나면 앉아 걷기)
    pl.run=run?1:0;pl.air=pl.vy?1:0;if(pl.sj&&!pl.vy)pl.sj=null;
    if(pl.sl){ // 슬라이딩 SL.d m (G3): 달리기 × SL.k → 앉아 걷기 속도로 줄어듦 · 방향은 시작할 때 그대로 · 벽에 막히면 멈춤 (충돌 · 비탈 · 계단은 원래 코드)
      const vc=3.1*.5*V.mv,T=pl.slT,t1=min(T,pl.sl+dt),v=dt>0?(slX(t1,T,pl.slV,vc)-slX(pl.sl,T,pl.slV,vc))/dt:0,dx=pl.slD[0]*v*dt,dz=pl.slD[1]*v*dt;
      if(!pl.dead)move(pl.p,dx,dz,.22);pl.slB=hypot(pl.p[0]-ox,pl.p[2]-oz)<hypot(dx,dz)*.3?pl.slB+1:0;pl.sl+=dt;
      if(pl.sl>=T||pl.slB>1||pl.dead||pl.end){pl.sl=0;pl.slc=SL.cd;}
    }else if(pl.sj){if(!pl.dead)move(pl.p,pl.sj[0]*dt,pl.sj[1]*dt,.22);} // 슬라이드 점프: 공중에서는 그 속도 그대로 (상한 SL.j × 달리기)
    else if(ml>0&&!pl.dead)move(pl.p,mx/ml*spd*dt,mz/ml*spd*dt,.22);
    for(const a of A){const w=wp(a.P),d=hypot(pl.p[0]-w[0],pl.p[2]-w[2]);if(d<.35&&d>1e-4)move(pl.p,(pl.p[0]-w[0])/d*(.35-d),(pl.p[2]-w[2])/d*(.35-d),.22);} // 아군과 겹치지 않게 (아군이 비켜 줌)
    pl.mv=hypot(pl.p[0]-ox,pl.p[2]-oz)/dt;
    const fz2=floorAt(pl.p[0],pl.p[2],pl.p[1]+.9);pl.ins=fz2[1];
    // 점프 (Space): 새로 누른 것만 · 땅에서만 (2단 점프 없음) · 앉았거나 C 를 누르고 있으면 안 됨 · 전사 · 끝 · 봇 아님 — 3.1 m/s → 꼭대기 .49 m (G.people.hop 과 같은 값)
    //   충돌은 수평이라 넘을 수 있는 곳은 그대로 · 기내는 천장(통로 2.1 m · 좌석 위는 선반)에 머리가 닿지 않게: 통로 .3 m · 좌석 사이 없음
    //   뒤 객실(구역 2)은 꼬리 좌표(TRI)로 통로를 잼 — 떨어진 꼬리는 옆으로 .5 m · 비틀려 있어 앞 객실 x 로는 통로가 좌석으로 잡힘
    const ok=!pl.dead&&!pl.end&&!F.bot&&(!inp.cr&&pl.cr<.3||pl.sl>0),hc=pl.ins?abs((pl.ins===2?M4.point(TRI,C.l(pl.p)):C.l(pl.p))[0])<.45?.3:0:9;G.foot=ok?1:0;
    if(tJ&&ok&&hc>.05&&pl.vy<=0&&pl.vy>-1.5&&pl.p[1]<=fz2[0]+.05){pl.vy=min(3.1,Math.sqrt(19.6*hc));
      if(pl.sl){const vc=3.1*.5*V.mv,v=min(5.6*SL.j*V.mv,slS(pl.sl,pl.slT,pl.slV,vc));pl.sj=[pl.slD[0]*v,pl.slD[1]*v];pl.sl=0;pl.slc=SL.cd;pl.slk=1;}} // 슬라이딩 중 점프: 속도를 이어 감 (상한) · C 를 뗄 때까지 일어섬
    if(fz2[0]>pl.p[1]&&(pl.vy<=0||fz2[0]>pl.p[1]+.25)){pl.p[1]=min(fz2[0],pl.p[1]+max(.05,(fz2[0]-pl.p[1]))*min(1,dt*9));pl.vy=0;} // 문턱·구멍으로 올라서기 (뛰어오르는 중이면 낮은 턱은 아래 max 가 바닥 위로 · 높은 턱(기내 문 등)은 걸을 때처럼 부드럽게 — 한 프레임에 튀지 않게)
    else{ // 낙하 · 점프: 정확한 포물선 (프레임률 무관) · 착지하면 카메라가 살짝 내려앉고 발소리
      const v0=pl.vy;pl.p[1]=max(fz2[0],pl.p[1]+pl.vy*dt-4.9*dt*dt);pl.vy-=9.8*dt;
      if(pl.p[1]>fz2[0]+hc){pl.p[1]=fz2[0]+hc;pl.vy=min(pl.vy,0);}
      if(pl.p[1]<=fz2[0]){pl.vy=0;if(v0<-1.5){pl.lt=T;G.sfx.play('click',{gain:.7,rate:.14+R()*.03});}}
    }
    pl.bob+=pl.mv*dt*(run?1.5:1.9);pl.bobA+=((pl.mv>.3&&!pl.sl?min(1,pl.mv/4):0)-pl.bobA)*min(1,dt*8);
    // 시신 줍기 (E 우선순위: 방탄판 > 시신 > 바닥 총) → 무기 (mod_arms)
    const pk=pickups(inp.use&&!pl.use0);pl.use0=inp.use;hud.pkN=pk;
    AR.step(dt);pl.ads=V.ads;
    // 방탄판: 재생 없음 · F 교체 2초 (사격 불가)
    if(inp.pf&&pl.rp<=0&&!pl.dead&&S.spare>0&&S.plate<100){pl.rp=2;AR.cancel();G.sfx.play('splash',{gain:.4,rate:2});}
    if(pl.rp>0&&(pl.rp-=dt)<=0){pl.rp=0;S.plate=100;S.spare--;S.body=0;G.sfx.play('click',{gain:1.4});}
    // 불: 1.25 m 안 → 방탄판 15/초, 방탄판 0 이면 1.2초마다 몸 피격
    const bz=!pl.dead&&inF()?1:0;
    pl.bn+=(bz-pl.bn)*min(1,dt*6);
    if(bz&&!safe()){
      if(S.plate>0){S.plate=max(0,S.plate-15*dt);D.mh=min(D.mh,S.plate);}else if((pl.bt+=dt)>1.2){pl.bt=0;bodyHit(0);}
      if((pl.bs=(pl.bs||0)-dt)<=0){pl.bs=.5;G.sfx.play('hit',{gain:.4,rate:.45});}
    }
    S.hp=S.plate;S.scope=V.scope;S.mag=AR.mag;S.ammo=AR.pool;
    // 카메라
    pl.slR=(pl.slR||0)+((pl.sl?SL.roll:0)-(pl.slR||0))*min(1,dt*8);const rl=pl.slR+(V.roll||0); // 슬라이딩: 카메라 살짝 기울임 · 반동 화면 롤 (mod_arms view.roll)
    const dk=pl.dead?min(1,(T-pl.dead)/1.1):0,eh=1.62-.62*pl.cr-1.1*dk*dk-.06*sin(PI*min(1,(T-pl.lt)/.24)),b=pl.bobA*(1-pl.ads*.8); // 착지 뒤 .24초 살짝 내려앉음
    const eye=[pl.p[0]+cos(pl.yaw)*sin(pl.bob)*.025*b,pl.p[1]+eh+abs(cos(pl.bob))*.045*b,pl.p[2]-sin(pl.yaw)*sin(pl.bob)*.025*b];
    const f=fwd(pl.yaw+dk*.5,(pl.pit+V.kick)*(1-dk)+dk*.25);
    if(V.push)for(let i=0;i<3;i++)eye[i]-=f[i]*V.push; // RPG 후폭풍: 카메라가 뒤로 밀렸다 돌아옴
    G.cam.pos=eye;G.cam.target=v3(eye,f);G.cam.up=dk||rl?nrm([cos(pl.yaw)*(dk*.9+rl),1,-sin(pl.yaw)*(dk*.9+rl)]):[0,1,0];G.cam.near=.08;
    G.cam.fov=(1.13+(run?.06:0))*V.fovK;
    const fp=PP.fp; // 광학 조준경으로 볼 때는 1인칭 모델을 숨긴다 (총 · 조준 · 반동 · 장전은 mod_arms 가 쓴다)
    Object.assign(fp,{on:pl.dead||V.hide?0:1,bob:pl.bob,sway:pl.sw});if(pl.rp>0)fp.reload=1-pl.rp/2;
    // 노출 시간: 적에게 보일수록 명중률 상승
    let seen=0;for(const e of E)if(e.st==='hold'&&e.tg&&e.tg.pl===1)seen=1;
    pl.ex=seen?min(5,pl.ex+dt*(AR.quiet?.5:1)):max(0,pl.ex-dt*2);
  }

  /* ── 조명 · 환경 ── */
  function env(dt){
    const ins=pl.ins?1:0;
    pl.envK=(pl.envK??ins)+(ins-(pl.envK??ins))*min(1,dt*3);
    if(sg.id==='defend'&&!(sg.dk>=1))sg.dk=min(1,(sg.dk||0)+dt/X.def.dusk[0]); // (1.06) 사수 구간 해질녘: 30초 동안 해 34° → 12° · 노출 ×1.15 (여기서 — 매 프레임 노출을 쓰므로)
    const dk=sg.dk||0;
    G.setEnv(dk>0?{indoor:pl.envK,exposure:(1-pl.envK*.38)*(1+X.def.dusk[2]*dk),sunEl:sun0+(X.def.dusk[1]-sun0)*dk}:{indoor:pl.envK,exposure:1-pl.envK*.38});
    G.shadowFocus=G.cam.pos;G.shadowRange=ins?26:70;
    if(ins){ // 비상등: 카메라 앞뒤 천장 (주로 인물을 비춤)
      const l=C.l(G.cam.pos),fl=.55+.45*(sin(T*19)>-.85);
      G.addLight(C.w([0,1.95,l[2]+2.2]),[1,.9,.76],5*fl,6,.05);
      G.addLight(C.w([0,1.95,l[2]-2.6]),[1,.9,.76],4*fl,6,.05);
    }
    G.sfx.listener(G.cam.pos,fwd(pl.yaw,pl.pit));
  }

  /* ── HUD (텍스트는 5Hz, 조준선·피격 표시는 매 프레임 스타일 한두 개만) ── */
  function hudUp(dt){
    hud.hm=max(0,hud.hm-dt*4);hud.dd=max(0,hud.dd-dt*.9);hud.pk=max(0,(hud.pk||0)-dt);hud.fl=max(0,(hud.fl||0)-dt*2.5);
    const px=AR.spread()/(G.cam.fov/2)*innerHeight/2+4,sp=Math.round(px*2)/2;
    if(sp!==hud.sp){hud.sp=sp;ui.xh.style.setProperty('--s',sp+'px');}
    ui.xh.style.opacity=pl.ads>.6||pl.dead?0:1;
    ui.hm.style.opacity=min(1,hud.hm);ui.hm.style.transform=`rotate(45deg) scale(${hud.hm>1?1.5:1})`;
    ui.dd.style.opacity=hud.dd;ui.dd.style.transform=`rotate(${(pl.yaw-hud.dA)*180/PI}deg)`;
    let pm=null,pd=15;for(const e of E)if(e.pl&&e.P.dead){const d=hypot(e.P.p[0]-pl.p[0],e.P.p[2]-pl.p[2]);if(d<pd){pd=d;pm=e.P.p;}} // 근처 방탄판
    const q=pm&&S.spare<3&&!pl.dead&&G.project(v3(pm,[0,.5,0]));ui.pm.style.display=q&&q[2]>0?'block':'none';q&&(ui.pm.style.transform=`translate(${q[0]|0}px,${q[1]|0}px)`);
    if(hud.feT&&T>=hud.feT){hud.feT=0;pl.end||(ui.fe.style.opacity=0);} // (1.06) 구간 배너 끝
    const og=hud.og=pl.dead||pl.end?null:goal(),nv=og&&navTo(pl.p,og),oq=nv&&G.project(v3(nv,[0,1.3,0])); // (1.06) 목표 표지 ▼ + m (절단부 → 뒤 객실 · 복귀)
    if(oq&&oq[2]>0){ui.om.style.display='block';ui.om.style.transform=`translate(${oq[0]|0}px,${oq[1]|0}px)`;}else if(ui.om.style.display!=='none')ui.om.style.display='none';
    ui.bv.style.opacity=pl.bn*(.8+.2*sin(T*23));ui.vg.style.opacity=max(hud.fl,S.plate>0||pl.dead?0:.5);
    if((hud.t-=dt)>0)return;hud.t=.2;
    ui.am.innerHTML=AR.hud(); // 장전 / 예비 · 이름 · 모드 · 스코프 · 4칸 (mod_arms)
    const lo=S.plate<=10,z=S.plate<=0; // 방탄판 HUD
    ui.hp.className=z?'z':lo?'a':'';
    ui.hp.innerHTML=`<i style="width:${S.plate}%"></i><b>${S.plate+.99|0}</b><u>${'<s></s>'.repeat(S.spare)}${'<s class=e></s>'.repeat(3-S.spare)}</u>${z?`<em>무방비 · 피격 ${S.body}/2</em>`:'<small>방탄판</small>'}`;
    ui.ct.innerHTML=`북한군 <b>${S.kills}</b> / ${S.total}<small>${objT()}</small>`;
    if(hud.og){const t=Math.round(h2(pl.p,hud.og))+' m';ui.om.textContent!==t&&(ui.om.textContent=t);}
    const pa=pl.dead?'':pl.rp>0?'방탄판 교체 중…':lo?(z?'무방비 — ':'')+(S.spare?'방탄판 교체 [F]':'예비 방탄판 없음'):'';
    ui.pa.textContent=pa;ui.pa.style.display=pa?'block':'none';ui.pa.className=pl.rp>0?'r':S.spare?'':'n';
    pl.dead&&card();ui.fd.style.display=pl.dead&&T-pl.dead>1?'grid':'none';
    const ms=hud.msg&&T<hud.msg[1]?hud.msg[0]:'',np=hud.pkN&&hud.pkN.pl&&S.spare<3;
    const n=hud.pkN,cp=n?(np?'[E] 방탄판 줍기':n.of==='sw'?'[E] AKM 소총(으)로 바꾸기':n.gun&&!own('akm')&&AR.canTake('akm')==='free'?'[E] AKM 소총·탄창 줍기':'[E] 탄창 줍기'):''; // 다음 E 가 할 일
    const pr=pl.dead?'':ms||cp||(hud.pk>0&&hud.pkT)||AR.prompt;
    ui.pr.textContent=pr;
    ui.lk.style.display=F.bot||pl.end||pl.dead||document.pointerLockElement===G.canvas||G.params.has('step')?'none':'block';
  }

  function update(dt){
    CF.sync(); // 1.12 수갑 찬 사람 → 무릎 꿇린 모습 (스토리 1 ~ 5 · 온라인 대리도)
    if(!F.on)return;
    if(pl.rt){pl.rt=0;try{ck?restoreCk(ck):o0.onRetry?o0.onRetry():start({...o0,cp:1});}catch(e){G.err('fps retry: '+(e.stack||e));}return;} // k0(전투 시작) = 이야기가 다시 세움 · 그 밖의 체크포인트 = 이 모듈 안에서
    try{
      T+=dt;fires=fires.filter(f=>f[3]>G.time);
      if(!pl.end||T<pl.end){
        player(dt);
        if(NH()){ // 적 · 아군 · 폭발물 · 구간은 방장(또는 혼자)만 — 손님은 방장이 보낸 모습
        NG()&&(G.coop.hs=1,G.coop.by=-1);
        director(dt);
        for(const e of E)enemy(e,dt);
        for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){ // 서로 겹치지 않게
          const a=E[i].P,b=E[j].P;if(a.dead||b.dead)continue;
          const dx=a.p[0]-b.p[0],dz=a.p[2]-b.p[2],d=hypot(dx,dz);
          if(d<.55&&d>1e-4){const k=(.55-d)/d*.5;if(E[i].st==='go'){a.p[0]+=dx*k;a.p[2]+=dz*k;}if(E[j].st==='go'){b.p[0]-=dx*k;b.p[2]-=dz*k;}}
        }
        NG()&&(G.coop.by=-1);
        for(const a of A)ally(a,dt);
        hazards(); // (1.06) 적 수류탄 판단 (쉬움 = 안 함)
        if(sg.adv&&!(NG()?G.coop.allDown():pl.dead)&&!pl.end)advance(); // (1.06) 다음 구간
        NG()&&(G.coop.hs=0);
        }
        const ds=D.seg[sg.id];ds&&(ds.t+=dt);
      }else if(pl.end&&!pl.ended){pl.ended=1;const cb=o0.onEnd;cb?(cb(true),F.on&&stop()):0;return;}
      if(pl.end){player(0.0001);}
      env(dt);hudUp(dt);
    }catch(e){G.err('fps: '+(e.stack||e));}
  }

  G.register('fps',{
    init(){
      G.css(`#fh{position:absolute;inset:0;display:none;color:#fff;font-family:system-ui,'Malgun Gothic',sans-serif;text-shadow:0 1px 3px #000c}
#xh{position:absolute;left:50%;top:50%;--s:6px;transition:opacity .1s}#xh i{position:absolute;background:#fffd;box-shadow:0 0 2px #000}
#xh i:nth-child(1),#xh i:nth-child(2){width:2px;height:7px;left:-1px}#xh i:nth-child(1){top:calc(-7px - var(--s))}#xh i:nth-child(2){top:var(--s)}
#xh i:nth-child(3),#xh i:nth-child(4){height:2px;width:7px;top:-1px}#xh i:nth-child(3){left:calc(-7px - var(--s))}#xh i:nth-child(4){left:var(--s)}
#hm{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px;border:2px solid #fff;border-width:0 2px;transform:rotate(45deg) scaleY(1);opacity:0;clip-path:polygon(0 0,35% 0,35% 100%,0 100%,0 0,100% 0,100% 100%,65% 100%,65% 0)}
#am{position:absolute;right:4vw;bottom:5vh;text-align:right;font-size:22px;color:#cde}#am b{font-size:46px;color:#fff;font-weight:700}#am small{display:block;font-size:14px;letter-spacing:.15em;color:#bcd;text-shadow:0 0 2px #000,0 1px 3px #000}
#hp{position:absolute;left:4vw;bottom:6vh;width:150px;height:8px;background:#0008;border-radius:4px;box-shadow:0 0 0 1px #fff4}#hp i{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#aab3bb,#fff);border-radius:4px}#hp b{position:absolute;bottom:12px;left:0;font-size:30px}
#hp small{position:absolute;top:13px;left:0;font-size:12px;letter-spacing:.3em;color:#ccd}#hp u{position:absolute;bottom:14px;right:0;display:flex;gap:5px}#hp s{width:12px;height:16px;border:2px solid #fff;border-radius:2px 2px 6px 6px;background:#fffc}#hp s.e{background:0;opacity:.3}
#hp.a i{background:#fb3}#hp.a b{color:#fb3}#hp.z{box-shadow:0 0 0 2px #fff;animation:pu .5s infinite alternate}#hp em{position:absolute;top:13px;left:0;white-space:nowrap;font:700 15px system-ui;letter-spacing:.1em}
#pa{position:absolute;left:50%;top:30%;transform:translateX(-50%);padding:.3em 1em;border:2px solid #fb3;border-radius:6px;background:#000a;color:#fb3;font:700 24px system-ui;letter-spacing:.12em;display:none;animation:pu .45s infinite alternate}#pa.n{border-color:#fff;color:#fff}#pa.r{animation:none;border-color:#fff8;color:#fff}@keyframes pu{to{opacity:.55}}
#pm{position:absolute;left:-30px;top:-34px;width:60px;text-align:center;font:700 12px system-ui;display:none;text-shadow:0 0 2px #000,0 1px 3px #000}#pm:after{content:'▼';display:block;font-size:14px}
#om{position:absolute;left:-30px;top:-36px;width:60px;text-align:center;font:700 13px system-ui;color:#9fe3ff;display:none;text-shadow:0 0 2px #000,0 1px 3px #000;pointer-events:none}#om:after{content:'▼';display:block;font-size:18px;line-height:1}
#bv{position:absolute;inset:0;opacity:0;background:radial-gradient(#ff600000 35%,#ff6a0040 70%,#ff3c00b0);box-shadow:inset 0 0 20vmin 5vmin #ff5a00b0}
#fd{position:absolute;inset:0;display:none;place-content:center;justify-items:center;background:radial-gradient(#0006,#000d);pointer-events:auto}#fd b{font-size:clamp(44px,8vw,100px);letter-spacing:.4em;margin-right:-.4em}#fd small{font-size:16px;color:#bbb}#fd small.n{margin-top:1.1em;color:#fc6}#fd button.t{font-size:15px;padding:.4em 1.6em;margin-top:1.6em;background:#0000;color:#ddd;border:1px solid #fff6;box-shadow:none}#fd button{margin:1.2em 0 .6em;padding:.35em 2.4em;font:800 clamp(24px,3.4vw,44px) system-ui;letter-spacing:.5em;color:#111;background:#fff;border:0;border-radius:8px;cursor:pointer;box-shadow:0 0 40px #fff6}
#ct{position:absolute;left:50%;top:3.5vh;transform:translateX(-50%);text-align:center;font-size:19px;letter-spacing:.06em}#ct b{font-size:26px;color:#fc6}#ct small{display:block;font-size:14px;color:#bcd;letter-spacing:.2em}
#pr{position:absolute;left:50%;top:62%;transform:translateX(-50%);font-size:18px;color:#fe9;text-shadow:0 0 2px #000,0 0 2px #000,0 1px 3px #000}
#dd{position:absolute;inset:0;background:radial-gradient(ellipse 34% 22% at 50% 0,#fffa,#fff0);opacity:0}
#vg{position:absolute;inset:0;box-shadow:inset 0 0 18vmin 4vmin #fffa;opacity:0}
#lk{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);padding:.6em 1.4em;background:#000a;border-radius:8px;font-size:17px;text-align:center}#lk small{display:block;color:#abc;font-size:13px;margin-top:.3em}
#fe{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);text-align:center;opacity:0;transition:opacity 1.2s}#fe b{display:block;font-size:clamp(28px,4.5vw,56px);color:#fd7;letter-spacing:.12em}#fe small{font-size:18px;color:#ddd}`);
      ui.fh=G.el('div',{id:'fh'});
      ui.xh=G.el('div',{id:'xh',innerHTML:'<i></i><i></i><i></i><i></i>'},ui.fh);
      for(const k of['bv','pm','om','hm','am','hp','ct','pr','pa','dd','vg','lk','fe','fd'])ui[k]=G.el('div',{id:k},ui.fh); // om (1.06): 목표 표지
      ui.pm.textContent='방탄판';ui.fd.innerHTML='<b>전사</b><small>김민철 하사가 쓰러졌다</small><small class=n></small><button>부활</button><small>Enter</small><button class=t>처음 화면</button>';
      ui.fdB=ui.fd.querySelector('button');ui.fdN=ui.fd.querySelector('.n');
      ui.fdB.onclick=()=>{revive();G.canvas.requestPointerLock&&G.canvas.requestPointerLock();};
      ui.fd.querySelector('.t').onclick=()=>{ui.fd.style.display='none';G.story&&G.story.title&&G.story.title();}; // 처음 화면으로
      if(G.fx){ // 불 위치 수집: trail('fire') 0.3초 · burst('explosion') 1.5초
        const fx=G.fx,tr=fx.trail,bu=fx.burst,rec=(p,t)=>{if(!F.on||!p)return;for(const f of fires)if(hypot(f[0]-p[0],f[1]-p[1],f[2]-p[2])<.4)return f[3]=G.time+t;fires.push([p[0],p[1],p[2],G.time+t]);};
        fx.trail=function(p,v,k){k==='fire'&&rec(p,.3);return tr.apply(this,arguments);};
        fx.burst=function(k,p){k==='explosion'&&rec(p,1.5);return bu.apply(this,arguments);};
      }
      ui.lk.innerHTML='화면을 클릭하면 조준이 시작됩니다<small>WASD 이동 · Shift 달리기 · Space 점프 · C 앉기 · 달리면서 C 슬라이딩 · 좌클릭 사격 · 우클릭 조준 · R 재장전 · E 줍기 · F 방탄판 교체 · T 스코프 · B 사격 모드 · 1–4 무기 · 휠 무기 교체</small>';
      G.canvas.addEventListener('click',()=>{F.on&&!F.bot&&G.canvas.requestPointerLock&&G.canvas.requestPointerLock();});
      addEventListener('mousemove',e=>{if(F.on&&document.pointerLockElement===G.canvas){mouse.dx+=e.movementX;mouse.dy+=e.movementY;}});
      addEventListener('contextmenu',e=>F.on&&e.preventDefault());
    },
    update
  },'story');
  G.mode==='story'&&G.order.unshift(G.order.pop()); // story 다음, people·cabin 보다 먼저 update
}
