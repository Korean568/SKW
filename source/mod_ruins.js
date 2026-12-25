'use strict';
/* RUINS — 스토리 4 폐허가 된 서강 (회색 새벽, 전투 직후) + 북한군 Mi-8 급 수송 헬기. 월드 공간 m, 분대 엄폐 = 원점, +Z = 대로 앞쪽 */
{
 const RU=G.ruins={ on: false,K: null,S: { heli: 0,rotor: 1,door: 0 },ext: null },S=RU.S;// ext (스토리 5 전용, 기본 null): { heli: 헬기만 그림, pose: {p,yaw,pitch,roll} 그대로, dust: (x,z)=>땅 높이|null }
 const { sin,cos,abs,hypot,PI,min,max,atan2,sqrt,floor,exp,sign }=Math,L=G.lerp,cl=G.clamp,sm=(a,b,x)=>{ x=cl((x-a)/(b-a),0,1); return x*x*(3-2*x); };
 const rnd=G.rng(41);
 // 지면: 차도 0, 보도 +0.15 (|x|>13)
 const terr=(x,z)=>.15*sm(12.92,13.08,abs(x));
 const LZ=[0,0,26],HY=PI/2;// 착륙 지점 · 착륙 방향 (기수 +X, 왼쪽 문이 분대를 봄)
 RU.K={
  start: [.7,0,-.45,0],
  squad: [[-1.5,0,-.3,.06],[2.6,0,-.4,-.08],[-3.6,0,.05,.12],[4.5,0,-.1,-.12],[-5.7,0,-.5,.18]],
  lz: LZ.slice(),meet: [.6,0,5.4],
  crew: [[2.2,0,22.4,PI],[6.6,0,22.7,PI+.15],[-.4,0,22.9,PI-.2],[8.4,0,23.5,PI+.3]]
 };
 RU.ground=(x,z)=>terr(x,z);
  /* 충돌: 회전 상자 [cx,cz,yaw,hx,hz,h] · 원 [x,z,r] */
 const RECT=[],ROUND=[];
 const pushBox=(p,r,b)=>{
  const cx=cl(p[0],b[0],b[1]),cz=cl(p[1],b[2],b[3]),dx=p[0]-cx,dz=p[1]-cz,d=hypot(dx,dz);
  if (d>=r) return;
  if (d>1e-6) { p[0]=cx+dx/d*r; p[1]=cz+dz/d*r; }
  else { const a=[p[0]-b[0],b[1]-p[0],p[1]-b[2],b[3]-p[1]],k=a.indexOf(min(...a)); p[k>>1]+=(k&1?1:-1)*(a[k]+r); }
 };
 const HB={ on: 0,x: 0,z: 0,yaw: 0 };// 착륙한 헬기 동체 상자
 const rects=()=>HB.on?[...RECT,[HB.x+sin(HB.yaw)*1.7,HB.z+cos(HB.yaw)*1.7,HB.yaw,2.1,7,3.1,.3]]:RECT;
 RU.collide=(p,r=.3)=>{
  let x=p[0],z=p[2];
  for (const b of rects()) {
   const c=cos(b[2]),s=sin(b[2]),dx=x-b[0],dz=z-b[1],q=[dx*c-dz*s,dx*s+dz*c];
   if (abs(q[0])>b[3]+r+1||abs(q[1])>b[4]+r+1) continue;
   pushBox(q,r,[-b[3],b[3],-b[4],b[4]]); x=b[0]+q[0]*c+q[1]*s; z=b[1]-q[0]*s+q[1]*c;
  }
  for (const o of ROUND) { const dx=x-o[0],dz=z-o[1],d=hypot(dx,dz),m=o[2]+r; if (d<m&&d>1e-6) { x=o[0]+dx/d*m; z=o[1]+dz/d*m; } }
  return [x,terr(x,z),z];
 };
 const slab=(o,d,b,t)=>{ // 광선-상자 [x0,x1,y0,y1,z0,z1]
  let s0=0,s1=t;
  for (let i=0; i<3&&s0<=s1; i++) { const v=1/(d[i]||1e-9),e=(b[i*2]-o[i])*v,f=(b[i*2+1]-o[i])*v; s0=max(s0,min(e,f)); s1=min(s1,max(e,f)); }
  return s0<=s1&&s0>1e-4?s0:t;
 };
 RU.ray=(o,d,mx=200)=>{
  let t=mx;
  for (const b of rects()) {
   const c=cos(b[2]),s=sin(b[2]),dx=o[0]-b[0],dz=o[2]-b[1];
   t=min(t,slab([dx*c-dz*s,o[1],dx*s+dz*c],[d[0]*c-d[2]*s,d[1],d[0]*s+d[2]*c],[-b[3],b[3],b.length>6?b[6]:0,b[5],-b[4],b[4]],t));
  }
  for (const c of ROUND) { // 원기둥 (높이 2)
   const ox=o[0]-c[0],oz=o[2]-c[1],a=d[0]*d[0]+d[2]*d[2],bb=ox*d[0]+oz*d[2],cc=ox*ox+oz*oz-c[2]*c[2],D=bb*bb-a*cc;
   if (a>1e-9&&D>0) { const s=(-bb-sqrt(D))/a; if (s>1e-4&&s<t&&o[1]+d[1]*s<c[3]) t=s; }
  }
  if (d[1]<-1e-6) { let s=(o[1]-terr(o[0],o[2]))/-d[1]; s=(o[1]-terr(o[0]+d[0]*s,o[2]+d[2]*s))/-d[1]; if (s>0) t=min(t,s); }
  return t;
 };
  /* 형상 도구: 정점 10 float (위치·법선·색·재질) / 인스턴스 20 float (행렬·부분·난수·플래그·w) */
 let V=[],X=[],IN=[]; const B=[];
 const surf=(nu,nv,f,c,m,fl)=>{
  const b=V.length/10,e=.002,g=t=>cl(t,.004,.996);
  for (let j=0; j<=nv; j++) for (let i=0; i<=nu; i++) {
   const u=i/nu,v=j/nv,p=f(u,v),n=V3.norm(V3.cross(V3.sub(f(g(u)+e,g(v)),f(g(u)-e,g(v))),V3.sub(f(g(u),g(v)+e),f(g(u),g(v)-e))));
   V.push(...p,...(fl?V3.mul(n,-1):n),...(c.call?c(p,u,v):c),m);
   if (i<nu&&j<nv) { const q=b+j*(nu+1)+i,r=q+nu+1; X.push(q,r,q+1,q+1,r,r+1); }
  }
 };
 const sp=(t,e)=>sign(t)*abs(t)**(2/e);
 const pill=(c,h,e,col,m,w,nu=12,nv=8)=>surf(nu,nv,(u,v)=>{
  const a=u*2*PI,b=(v-.5)*PI,k=sp(cos(b),e),p=[c[0]+h[0]*k*sp(cos(a),e),c[1]+h[1]*sp(sin(b),e),c[2]+h[2]*k*sp(sin(a),e)];
  return w?w(p):p;
 },col,m,1);
 const blk=(x0,x1,y0,y1,z0,z1,col,m,w,e=10,nu=12,nv=8)=>pill([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2],e,col,m,w,nu,nv);
 // 로프트: 축 Z, 단면 sec(v) → [반폭, 아래 y, 위 y, 지수, z, 중심 x]
 const loft=(nu,nv,sec,col,m,w)=>surf(nu,nv,(u,v)=>{
  const [hw,y0,y1,e,z,cx=0]=sec(v),a=u*2*PI;
  const p=[cx+hw*sp(cos(a),e),(y0+y1)/2+(y1-y0)/2*sp(sin(a),e),z]; return w?w(p):p;
 },col,m);
 const lathe=(c,prof,col,m,nu=14,nv=6,w)=>surf(nu,nv,(u,v)=>{ const [r,y]=prof(v),a=u*2*PI,p=[c[0]+r*cos(a),c[1]+y,c[2]+r*sin(a)]; return w?w(p):p; },col,m,1);
 const tube=(f,r,c,m,n=6,nv=5)=>surf(n,nv,(u,v)=>{ const t=V3.norm(V3.sub(f(v+.01),f(v-.01))),a=V3.norm(V3.cross(t,abs(t[1])>.9?[1,0,0]:[0,1,0])),b=V3.cross(t,a),k=u*2*PI,rr=r.call?r(v):r; return V3.add(f(v),V3.add(V3.mul(a,rr*cos(k)),V3.mul(b,rr*sin(k)))); },c,m);
 // 축이 X 인 바퀴/원판 (중심 c, 반지름 r, 폭 w)
 const wheel=(c,r,w,col,m,nu=16)=>surf(nu,8,(u,v)=>{ const a=u*2*PI,b=v*2*PI,R=r-w*.5; return [c[0]+w*.5*sin(b),c[1]+(R+w*.5*cos(b)*(cos(b)>0?1:.4))*cos(a),c[2]+(R+w*.5*cos(b)*(cos(b)>0?1:.4))*sin(a)]; },col,m);
 const trsS=(p,yaw,sx,sy,sz,pitch=0,roll=0)=>{ const m=M4.trs(p,yaw,pitch,roll,1); for (let i=0; i<3; i++) { m[i]*=sx; m[4+i]*=sy; m[8+i]*=sz; } return m; };
 const ins=(p,yaw=0,part=0,w=0,s=1,pitch=0,roll=0)=>[...M4.trs(p,yaw,pitch,roll,s),part,rnd(),0,w];
 const insM=(m,part=0,w=0)=>[...m,part,rnd(),0,w];
 // fl: 1 그림자 · 2 헬기(동적 인스턴스) · 4 LOW 생략 · 8 LOW 절반
 const bat=(fn,I,fl=1)=>{ const i0=X.length; fn(); const b={ i0,n: X.length-i0,f: IN.length/20,c: I.length,fl }; if (!(fl&2)) for (const q of I) IN.push(...q); B.push(b); return b; };
 const noi=(p,k,s)=>sin(p[0]*k*1.3+s)*sin(p[1]*k*1.7+s*2.1)*sin(p[2]*k*1.1+s*.7)+.5*sin(p[0]*k*2.9+p[2]*k*2.3+s*3.3);
 const rough=(a,k,s)=>p=>{ const n=noi(p,k,s); return [p[0]+a*n,p[1]+a*noi(p,k,s+5),p[2]+a*noi(p,k,s+9)]; };
 // 색
 const CR=[.7,.67,.6],SL=[.55,.54,.51],INN=[.42,.4,.37],RB=[.2,.11,.06],DK=[.05,.05,.05],OD=[.25,.27,.16];
 /* ── 건물: 정면 x=±20, 칸(BW×SH) 인스턴스. s=+1 → 정면이 −X 를 보고 칸이 +Z 로 진행 ── */
 const BW=3.4,SH=2.9,DEP=6.6,WT=.24,FY=.15;
 const BLD=[
  { s: 1,z: -64,n: 8,f: 9,dm: .25 },{ s: 1,z: -30,n: 8,f: 8,dm: .35,cf: [8,8,8,8,8,6,4,3] },
  { s: 1,z: 3,n: 9,f: 12,dm: .4,cf: [12,12,12,11,10,7,5,3,2] },{ s: 1,z: 40,n: 7,f: 4,dm: .55,cf: [4,4,3,2,4,4,3] },{ s: 1,z: 64.5,n: 3,f: 6,dm: .3 },
  { s: -1,z: -66,n: 9,f: 10,dm: .25 },{ s: -1,z: -30,n: 11,f: 10,dm: .3,cf: [9,10,10,10,10,10,10,10,10,9,8] },
  { s: -1,z: 13,n: 5,f: 6,dm: .8,cf: [3,2,1,1,2] },{ s: -1,z: 36,n: 8,f: 14,dm: .3,cf: [14,14,13,12,14,14,11,9] },{ s: -1,z: 64.5,n: 3,f: 5,dm: .4 }
 ];
 const CARS=[[9,-6,.3,0],[-10.5,9,1.8,1],[11,40,-.4,0],[-6.5,46,2.6,0],[-11.4,-12,.1,0],[9.5,3.5,-1.25,0]],BUS=[[-9.6,56,.25]];// 불탄 차 [x,z,방위,w] · 버스 (E3: 땅 셰이더의 그을음 자리도 이 표)
 const WRV=[[0,0],[1,0],[2,1],[0,2],[1,3],[1,0]];// E7 불탄 차 모양 (CARS 순서 · 난수 없음): [glb 차체 0 car_a · 1 car_b · 2 car_c, 자세 0 바로 · 1 뒤집힘 (지붕) · 2 오른쪽 주저앉음 (바퀴 빠짐) · 3 앞 주저앉음]
 const KA=e=>e[1]>=.42,KA2=e=>e[1]<.42,VK=n=>(e,m)=>m?m.v===n:n==='bay_a'?KA(e):n==='bay_a2'?KA2(e):n==='bay_b'||n==='shop';// E9: m = 칸 정보 (mkKit) · 못 찾으면 E2 때 그대로// bay_a · bay_a2 (창틀 뜯긴 칸 + 실외기): 인스턴스 iext.y (이미 뽑은 rnd) 로 나눔
 const SIGN=['행복슈퍼마켓','서강약국','미소분식','한빛부동산','새마을식당','24시 편의점','서강안경원','우리세탁소','서강시청 2km','중앙치킨'];
 /* E9 외벽 다양화 (난수 없음: 건물 · 칸 · 층 번호의 고정 해시) — BST[건물] = t 외벽 (0 칠 · 1 베이지 벽돌 타일 · 2 아래 3층 붉은 벽돌 타일 + 위 칠 · 3 흰 모자이크 타일 · 4 칠 + 띠 색) ·
    bal 발코니 줄 (3층 위) 비율 · gr 방범창 · 판자 (2~3층) 비율 · sh 셔터 내린 가게 비율 · gl 유리 가게 비율 · sg 2층 간판 비율 · vs 세로 간판 비율 */
 const hh=(a,b=0,c=0)=>{ const x=sin(a*127.1+b*311.7+c*74.7+.5)*43758.5453; return x-floor(x); };
 const BST=[{ t: 2,bal: .2,gr: .5,sh: .35,gl: .3,sg: .3,vs: .3 },{ t: 1,bal: .15,gr: .35,sh: .3,gl: .35,sg: .45,vs: .4 },{ t: 3,bal: .5,gr: .3,sh: .25,gl: .4,sg: .35,vs: .3 },{ t: 0,bal: .1,gr: .6,sh: .45,gl: .2,sg: .2,vs: .2 },{ t: 2,bal: .2,gr: .4,sh: .4,gl: .3,sg: .3,vs: .3 },
  { t: 4,bal: .45,gr: .35,sh: .3,gl: .35,sg: .3,vs: .35 },{ t: 1,bal: .3,gr: .4,sh: .35,gl: .3,sg: .45,vs: .45 },{ t: 0,bal: .2,gr: .5,sh: .4,gl: .25,sg: .2,vs: .2 },{ t: 4,bal: .5,gr: .3,sh: .3,gl: .3,sg: .3,vs: .3 },{ t: 3,bal: .3,gr: .4,sh: .4,gl: .3,sg: .3,vs: .3 }];
 const SG2=[[12,'영어수학학원','#1d3f8c','#fff'],[14,'치과의원','#f6f6f2','#1d5fae'],[15,'노래연습장','#5a1f78','#ffd84a']],SGV=['당구장','미용실','한의원','노래방','태권도','부동산','약국','식당'];// E9 아틀라스 칸: 가로 띠 (칸 12 · 14 · 15) · 세로 간판 (칸 20~27, 128×512) — 일반 낱말만
 /* 아이스크림 가게 (제작자 요청): BLD[7] 칸 2 — 서쪽 1층 상가 (정면 x=−20, z 19.8~23.2, LZ 서쪽 약 20 m, 대로를 봄) · 스토리 5 아침 폐허에도 같은 거리로 보임.
    띠 간판 = 아틀라스 칸 10 (크림 바탕 · 왼쪽 G.logo.bara 배지 · 분홍 '아이스크림') · 둥근 돌출 간판 = 칸 11 (배지만, 앞뒤 두 면) · 줄무늬 차양 잔해 · 냉동고 (가게 안).
    rnd() 는 쓰지 않음 (그 칸의 무작위 간판은 뽑은 뒤 지움 → 나머지 배치 그대로) · 충돌 상자 추가 없음. 조절값은 이 표 한 곳 */
 const IC={ b: 7,i: 2,band: 10,badge: 11,soot: .62,sootB: [.02,0],// 건물 · 칸 · 아틀라스 칸 · 그을음 씨앗 (띠 · 돌출 앞/뒤, 셰이더 i.t.y)
  blade: { out: .9,y: 3.05,r: .42,roll: .07,at: .2,arm: .12,sag: .05 },// 돌출 간판: 외벽→중심 m · 중심 높이 (FY 위) · 반지름 · 기울어짐 · 칸 가장자리에서 · 팔 높이 (원 위) · 팔 끝 처짐
  awn: { y: 2.36,out: .75,drop: .3,n: 10,tear: .58,val: .18 },// 차양: 벽 높이 · 앞으로 · 내려감 · 줄 수 · 찢긴 곳 (칸 폭 비율) · 앞 드림 길이
  frz: { x: 1.05,z: -.78,w: 1.05,d: .62,h: .84,yaw: .1,lid: .38 }// 냉동고 (칸 로컬 중심 x, z · 폭 · 깊이 · 높이 · 비틀림 · 뚜껑 열림 rad)
 };
 let icAt=null,icYaw=0;// 가게 칸의 at() · 방위 (건물 루프에서 잡음)
 const iceShop=signs=>{ // 인스턴스를 직접 만듦 (ins/insM 은 rnd() 를 부르므로 쓰지 않음)
  if (!icAt) return;
  const at=icAt,yaw=icYaw,I=(m,w=0,r=IC.soot,pt=1)=>[...m,pt,r,0,w],bl=IC.blade,R=bl.r,A=IC.awn,F=IC.frz;
  const MT=[.16,.15,.14],WH=[.8,.79,.74],PK=[.86,.4,.55],CRM=[.93,.89,.8],GLS=[.05,.06,.07];
  const h1=k=>{ const x=sin(k*12.9898+78.233)*43758.5453; return x-floor(x); };// 고정 해시 (rnd 대신)
  // 띠 간판: 원래 간판 자리 (곧게)
  signs.push(I(trsS(at(IC.i+.07,2.42),yaw,BW*.86,.62,1),IC.band,IC.soot,7));
  // 둥근 돌출 간판: 정면에 수직 (모델 +X = 길 쪽), 앞뒤 두 면 (각자 앞에서 로고가 바로 읽힘) · 살짝 기울어짐
  const yb=yaw-PI/2,C=at(IC.i+bl.at/BW,bl.y,-bl.out),disc=(yw,rl)=>{ const m=trsS([0,0,0],yw,2*R,2*R,2*R,0,rl),p=M4.point(m,[.5,.5,0]); m[12]=C[0]-p[0]; m[13]=C[1]-p[1]; m[14]=C[2]-p[2]; return m; };
  bat(()=>surf(24,3,(u,v)=>[.5+.5*v*cos(u*2*PI),.5+.5*v*sin(u*2*PI),.025],[1,1,1],7,1),[I(disc(yb,bl.roll),IC.badge,IC.sootB[0],7),I(disc(yb+PI,-bl.roll),IC.badge,IC.sootB[1],7)]);
  bat(()=>{ // 테 · 팔 (끝이 처짐) · 버팀대 · 걸이 2 · 벽 판 — 원점 = 외벽면 (간판 중심 높이), +X 길 쪽
   tube(v=>[bl.out+(R+.012)*cos(v*2*PI),(R+.012)*sin(v*2*PI),0],.026,MT,13,6,40);
   const L0=bl.out+R+.06,ay=x=>R+bl.arm-bl.sag*(x/L0)**2;
   tube(v=>[v*L0,ay(v*L0),0],.022,MT,13,6,8);
   tube(v=>[L(.02,bl.out*.55,v),L(-R*.35,ay(bl.out*.55),v),0],.016,MT,13,5,3);
   for (const a of [PI/2+bl.roll+.62,PI/2+bl.roll-.62]) { const x=bl.out+R*cos(a),y=R*sin(a); tube(v=>[x,L(ay(x),y,v),0],.009,MT,13,4,2); }
   blk(-.03,.03,-R*.5,R+bl.arm+.12,-.07,.07,MT,13,0,8,6,4);
  },[I(M4.trs(at(IC.i+bl.at/BW,bl.y,0),yb),0)]);
  // 줄무늬 차양 잔해 (칸 로컬: x 칸 폭, +z 길 쪽): 북쪽은 남아 있고 남쪽은 찢겨 늘어짐 · 앞 막대가 부러져 처짐
  const xa=.45,xb=BW-.04,xt=L(xa,xb,A.tear),fy=v=>A.y-A.drop*v-.04*sin(PI*v),fz=v=>.05+A.out*v;
  bat(()=>{
   for (let k=0; k<A.n; k++) {
    const x0=L(xa,xb,k/A.n),x1=L(xa,xb,(k+1)/A.n),c=k%2?CRM:PK;
    if (x1<=xt+.01) { // 남은 천: 경사면 + 앞 드림 (줄마다 둥근 끝)
     surf(2,5,(u,v)=>[L(x0,x1,u),fy(v),fz(v)],c,13);
     surf(4,2,(u,v)=>[L(x0,x1,u),fy(1)-A.val*v*(.72+.28*sin(PI*u)),fz(1)+.01*v],c,13);
    } else { // 찢긴 천: 벽 쪽에서 늘어진 조각 (아래로 갈수록 좁아짐)
     const n=h1(k),ln=.35+.5*n,w=(x1-x0)*(.55+.4*h1(k+7)),xm=(x0+x1)/2+(h1(k+3)-.5)*.08;
     surf(2,6,(u,v)=>{ const hw=w*.5*(1-.55*v),t=v*ln; return [xm+L(-hw,hw,u)+.05*sin(v*3+k)*v,A.y-.06*v-t*.9,fz(.22)+.12*sin(PI*min(v*1.4,1))-.05*v]; },c,13);
    }
   }
   tube(v=>[L(xa-.04,xb+.02,v),A.y+.05,.05],.035,MT,13,6,4);// 감기 막대 (벽)
   tube(v=>[xa,fy(v),fz(v)],.014,MT,13,5,4);// 북쪽 팔
   tube(v=>[L(xa,xt+.15,v),fy(1),fz(1)],.014,MT,13,5,4);// 앞 막대 (남은 쪽)
   tube(v=>[L(xt+.15,xb-.1,v),fy(1)-.75*v*v,fz(1)-.25*v],.014,MT,13,5,6);// 부러져 처진 앞 막대
   tube(v=>[xb,A.y-.5*v,.05+.32*v-.1*v*v],.014,MT,13,5,4);// 휜 남쪽 팔
  },[I(M4.trs(at(IC.i,0),yaw),0)]);
  // 냉동고 (가게 안, 문턱 바로 뒤): 흰 몸통 · 분홍 띠 · 열린 유리 뚜껑 · 어두운 안
  const hz=(p,a)=>{ const y=p[1]-F.h,z=p[2]+F.d/2; return [p[0],F.h+y*cos(a)+z*sin(a),-F.d/2+z*cos(a)-y*sin(a)]; };
  bat(()=>{
   const w=F.w/2,d=F.d/2,h=F.h;
   blk(-w,w,.07,h,-d,d,WH,13,0,10,12,8);
   blk(-w+.03,w-.03,0,.09,-d+.03,d-.03,[.12,.12,.11],13,0,8,6,3);
   blk(-w+.05,w-.05,h*.56,h*.7,d-.006,d+.012,PK,13,0,12,8,3);
   blk(-w+.05,w-.05,h-.025,h+.004,-d+.05,d-.05,[.04,.04,.04],12,0,8,6,3);
   blk(-w+.01,w-.01,h,h+.045,-d+.01,d-.01,WH,13,p=>hz(p,F.lid),10,10,6);
   blk(-w+.07,w-.07,h+.042,h+.052,-d+.07,d-.07,GLS,12,p=>hz(p,F.lid),10,8,4);
  },[I(M4.trs(at(IC.i+F.x/BW,.16,-F.z),yaw+F.yaw),0)]);
 };
 const build=()=>{
  const bays=[[],[],[]],shop=[],tops=[],hang=[],side=[],heaps=[],chunks=[],signs=[],shut=[],rebar=[],sg9=[];
  for (const b of BLD) {
   const s=b.s,x0=s*20,yaw=-s*PI/2,cf=i=>b.cf?b.cf[i]:b.f,col=floor(rnd()*4);
   const at=(i,y,d=0)=>[x0+s*d,FY+y,s>0?b.z+i*BW:b.z+(b.n-i)*BW];// 칸 i 의 원점 (외벽면)
   for (let i=0; i<b.n; i++) {
    const c=cf(i),ic=b===BLD[IC.b]&&i===IC.i,s0=signs.length;
    if (ic) { icAt=at; icYaw=yaw; }
    for (let j=0; j<c; j++) {
     const r=rnd(),ty=r<b.dm*.35?2:r<b.dm?1:0;
     if (j==0) { shop.push(ins(at(i,0),yaw,1,col)); const k=floor(rnd()*SIGN.length);
      if (rnd()<.75) signs.push(rnd()<.2?insM(trsS(V3.add(at(i,0),[-s*(1.2+rnd()),.05,s*.3]),yaw+(rnd()-.5)*.4,BW*.86,.62,1,-PI/2+.15,(rnd()-.5)*.2),7,k):insM(trsS(at(i+.07,2.42),yaw,BW*.86,.62,1,0,rnd()<.25?-.12:0),7,k));
      if (rnd()<.7) shut.push(insM(trsS(at(i,2.4),yaw,1,.4+rnd()*1.8,1),1,0));
      continue; }
     bays[ty].push(ins(at(i,j*SH),yaw,1,col));
    }
    if (ic) signs.length=s0;// 아이스크림 가게: 이 칸의 무작위 간판은 뽑기만 하고 지움 (rnd 순서 그대로)
    else if (c>2) { // E9 2층 가로 간판 (인방 위 · 3층 띠 아래) · 세로 돌출 간판 (기둥 앞, 2~3층) — 고정 해시만 (rnd 순서 그대로)
     const bi=BLD.indexOf(b),st=BST[bi];
     if (hh(bi,i,43)<st.sg) sg9.push([...trsS(at(i+.07,SH+2.3),yaw,BW*.86,.4,1),7,.3+.4*hh(bi,i,44),0,SG2[floor(hh(bi,i,45)*3)][0]]);
     if (hh(bi,i,47)<st.vs) { const yb=yaw-PI/2,y0=SH+.35,w=.58,h=2.3,o0=at(i+.04,y0),o1=at(i+.04,y0,-w),k=20+floor(hh(bi,i,48)*8),r=.3+.4*hh(bi,i,49);
      sg9.push([...trsS(o0,yb,w,h,.4),7,r,0,k],[...trsS(o1,yb+PI,w,h,.4),7,r,0,k]); }
    }
    tops.push(ins(at(i,c*SH),yaw,1,c<b.f?-1:col));
    if (c<b.f) { // 붕괴: 매달린 슬래브 · 잔해 더미
     hang.push(ins(at(i+.5,c*SH,DEP*.55),yaw,1,0,1,-.3-rnd()*.45,(rnd()-.5)*.2));
     // 옆 칸이 더 높으면 그 슬래브가 옆으로 처져 매달림
     for (const [nb,e] of [[i-1,0],[i+1,1]]) if (nb>=0&&nb<b.n&&cf(nb)>c+1&&rnd()<.8) { const y=(c+1+floor(rnd()*(cf(nb)-c-1)))*SH; hang.push(ins(at(i+e,y,DEP*.5),(s>0)==!e?0:PI,1,0,1,-.5-rnd()*.6,(rnd()-.5)*.3)); }
     const hp=at(i+.5,0,-1.5-rnd());hp[1]=0;heaps.push(insM(trsS(hp,yaw+rnd(),2.6+rnd(),.9+(b.f-c)*.25,2.4+rnd()),1,0));
     ROUND.push([hp[0],hp[2],2,1]);
     for (let k=0; k<5; k++) chunks.push(ins([hp[0]-s*(rnd()*4-.5),.1,hp[2]+(rnd()-.5)*5],rnd()*6,1,floor(rnd()*3),.25+rnd()*.5,rnd()*3,rnd()*3));
    }
   }
   // 옆벽·뒷벽 (월드 상자)
   const zA=b.z,zB=b.z+b.n*BW,hA=cf(s>0?0:b.n-1)*SH,hB=cf(s>0?b.n-1:0)*SH,xi=x0+s*(DEP+.3);
   side.push([x0,xi,zA,hA],[x0,xi,zB,hB]);
   RECT.push([(x0+xi)/2,(zA+zB)/2,0,DEP/2+.4,(zB-zA)/2+.2,b.f*SH]);
  }
  // 칸: 기둥 · 창 아래 벽 · 인방 · 슬래브 띠 · 바닥 · 안벽 · 칸막이
  const room=()=>{
   surf(2,4,(u,v)=>[L(0,BW,u),.16,L(-WT,-DEP,v)],INN,2);
   surf(2,2,(u,v)=>[L(0,BW,u),L(.16,SH-.1,v),-DEP],INN,2);
   surf(4,2,(u,v)=>[0,L(.16,SH-.1,v),L(-WT,-DEP,u)],INN,2);
  };
  const band=()=>blk(-.02,BW+.02,-.1,.17,-WT-.04,.09,SL,3,0,12,8,4);
  bat(()=>{ blk(-.03,.52,0,SH,-WT,0,CR,1); blk(.5,BW,0,.92,-WT,0,CR,1); blk(.5,BW,2.3,SH,-WT,0,CR,1); band(); room();
   for (const x of [.6,BW-.08]) blk(x-.03,x+.03,.92,2.3,-.12,-.06,[.5,.5,.48],8,0,6,4,3); // 섀시 잔여
  },bays[0]).k=[['bay_a',VK('bay_a')],['bay_a2',VK('bay_a2')],['bay_d',VK('bay_d')],['bay_e',VK('bay_e')]];// .k = E2 폐허 키트 노드 (skw/ruins_kit 이 있으면 그 노드로 바꿔 그림 · 인스턴스 그대로)
  bat(()=>{ // 파손 칸: 창 아래 벽 부서짐 · 인방 일부 · 철근
   const j=rough(.05,6,1.3);
   blk(-.03,.52,0,SH,-WT,0,CR,1,j); blk(.5,1.7,0,.82,-WT,0,CR,1,j); blk(1.6,2.4,0,.45,-WT,0,CR,1,j); blk(.5,1.4,2.3,SH,-WT,0,CR,1,j); blk(2.4,BW,2.45,SH,-WT,0,CR,1,j); band(); room();
   for (let k=0; k<5; k++) { const x=1.7+k*.16; tube(v=>[x+.05*v,.5+.45*v*(1+k%2*.4),-.12+.12*v*v],.012,RB,4,4,3); }
   for (let k=0; k<4; k++) { const x=1.45+k*.25; tube(v=>[x,2.3-.35*v,-.1+.1*v*v*(k%2?1:-1)],.012,RB,4,4,3); }
   pill([1.3,.3,-1],[.4,.14,.3],2.5,SL,3,rough(.06,5,2)); pill([2.3,.25,-1.6],[.3,.1,.25],2.5,SL,3,rough(.05,5,4));
  },bays[1]).k=[['bay_b',VK('bay_b')],['bay_f',VK('bay_f')]];
  bat(()=>{ // 벽이 날아간 칸: 기둥 · 슬래브 · 그을린 방 · 바닥 잔해
   blk(-.03,.52,0,SH,-WT,0,CR,1,rough(.06,5,7)); band(); room();
   for (let k=0; k<6; k++) pill([.7+k*.45,.24,-.4-rnd()*1.5],[.25,.1+.06*(k%2),.2],2.4,SL,3,rough(.06,5,k),8,5);
   for (let k=0; k<6; k++) { const x=.7+k*.4; tube(v=>[x,2.85-.4*v,.0-.15*v*v],.012,RB,4,4,3); tube(v=>[x+.1,.17+.25*v,-.05+.1*v],.012,RB,4,4,3); }
  },bays[2]).k='bay_c';
  bat(()=>{ // 1층 상가: 기둥 · 간판 띠 · 어두운 가게 안
   blk(-.03,.42,0,SH,-WT,0,CR,1); blk(.4,BW,2.4,SH,-WT,0,CR,1); room();
   blk(.4,BW,0,.12,-.1,.05,[.4,.4,.38],3,0,8,6,3);
   for (let k=0; k<3; k++) pill([1+k*.9,.35,-2-k*1.2],[.4,.35,.3],6,[.25,.2,.16],13,rough(.04,4,k),8,5); // 진열대
  },shop).k=[['shop',VK('shop')],['shop2',VK('shop2')],['shop3',VK('shop3')]];
  bat(()=>{ band(); surf(2,4,(u,v)=>[L(0,BW,u),.16,L(-WT,-DEP,v)],SL,3); blk(-.03,BW+.03,.17,1.05,-WT,0,CR,1,rough(.02,4,3)); },tops.filter(q=>q[19]>=0)).k='top_ok'; // 옥상 + 난간
  bat(()=>{ band(); surf(3,4,(u,v)=>[L(0,BW,u),.16+.08*sin(u*9)*v,L(-WT,-DEP,v)],SL,3,rough(.04,3,2)); },tops.filter(q=>q[19]<0)).k='top_broken'; // 부서진 꼭대기
  bat(()=>{ // 매달린 슬래브 (경첩 = 원점, +Z 로 뻗음) + 철근
   blk(-BW/2,BW/2,-.1,.12,0,DEP*.85,SL,3,rough(.06,2.2,1),10,10,6);
   for (let k=0; k<9; k++) { const x=-1.5+k*.37; tube(v=>[x+.05*sin(v*7+k),-.02-.3*v*v,-.6*v],.014,RB,4,4,4); }
  },hang).k='hang';
  bat(()=>{ // 셔터 (위에서 내려옴, 골판)
   surf(2,64,(u,v)=>[L(.45,BW-.05,u),-v,-.06+.012*sin(v*40*PI)+.02*sin(u*2.2+v*3)*v],[.42,.42,.4],13);// E9: 골 20 개를 64 줄로 (10 줄이면 골이 모두 같은 위상에 찍혀 평평했음) · 살짝 휨
  },shut);
  iceShop(signs); signs.push(...sg9);
  bat(()=>surf(1,1,(u,v)=>[u,v,.15],[1,1,1],7),signs); // 간판 (아틀라스)
  bat(()=>{ // 잔해 더미 (단위 크기, 비정형)
   surf(32,12,(u,v)=>{ const a=u*2*PI,r=(1-v**1.6*.92)*(1+.18*sin(a*3+1)+.1*sin(a*7)),p=[r*cos(a),v**.8,r*sin(a)]; const n=noi([p[0]*3,p[1]*3,p[2]*3],1.3,2)+.5*noi([p[0]*9,p[1]*9,p[2]*9],1.1,5); return [p[0]*(1+.12*n),p[1]+.1*n*(1-v*.5),p[2]*(1+.12*n)]; },[.5,.46,.4],9,0);
  },heaps).k='heap';
  side.forEach(([xa,xb,z,h])=>{ RECT.push([(xa+xb)/2,z,0,abs(xb-xa)/2,.3,h]); });
  bat(()=>{ for (const [xa,xb,z,h] of side) blk(min(xa,xb)-.1,max(xa,xb)+.1,FY-.1,FY+h+.1,z-.2,z+.2,CR,16,rough(.04,.8,z),8,10,8); },[ins([0,0,0],0,0)]);
  /* 콘크리트 덩어리 3 종 (거리 전체에 흩어짐) */
  for (let k=0; k<150; k++) { const x=(rnd()<.5?-1:1)*(6+rnd()**.6*14),z=-40+rnd()*110; if (abs(z-LZ[2])<16&&abs(x)<15||abs(z)<5&&abs(x)<9) continue; chunks.push(ins([x,terr(x,z),z],rnd()*6,1,floor(rnd()*3),.15+rnd()**2*.6,rnd()*3,rnd()*3)); }
  for (let v=0; v<3; v++) bat(()=>{ pill([0,0,0],[.6,.4,.5],3+v,v==1?[.3,.29,.27]:SL,v==1?9:3,rough(.12,2.5,v*3),10,7); if (v==2) for (let k=0; k<4; k++) tube(t=>[-.3+k*.2,.1+.6*t,.1*sin(t*3+k)],.015,RB,4,4,3); },chunks.filter(q=>q[19]==v),9).k='chunk'+v;
  /* 땅: 가까운 격자 (연석 정렬) + 먼 극좌표 */
  bat(()=>{
   const xs=[],zs=[]; for (let x=-60; x<=60; x+=x<-15||x>14?3:1) { xs.push(x); if (x==-14) xs.push(-13.08,-12.92); if (x==12) xs.push(12.92,13.08); }
   xs.sort((a,b)=>a-b); for (let z=-150; z<=320; z+=2) zs.push(z);
   const b0=V.length/10; for (const z of zs) for (const x of xs) V.push(x,terr(x,z),z,0,1,0,1,1,1,0);
   for (let j=0; j<zs.length-1; j++) for (let i=0; i<xs.length-1; i++) { const q=b0+j*xs.length+i,r=q+xs.length; X.push(q,r,q+1,q+1,r,r+1); }
   surf(120,60,(u,v)=>{ const r=60+3800*v**2,a=u*2*PI,x=sin(a)*r,z=cos(a)*r; return [x,-.4-.3*sin(x*.01)*sin(z*.013),z]; },[1,1,1],0);
   for (const s of [1,-1]) blk(s*13-.1,s*13+.1,-.04,.17,-150,320,[.58,.57,.53],15,0,6,4,2);
  },[ins([0,0,0],0,0)],0);
  /* 모래주머니 진지 (z≈1.1) + 콘크리트 방호벽 */
  const SB=[];
  for (let c=0; c<6; c++) for (let x=-7+(c%2)*.3; x<6.1; x+=.6) { const zz=1.1+.04*sin(x*.4)+.012*x; for (const dz of c<3?[-.18,.18]:[0]) SB.push(ins([x+(rnd()-.5)*.06,.08+c*.148,zz+dz+(rnd()-.5)*.04],(rnd()-.5)*.14,1,0,1,(rnd()-.5)*.06,(rnd()-.5)*.08)); }
  RECT.push([-.5,1.15,0,6.7,.42,1]);
  bat(()=>pill([0,0,0],[.28,.078,.165],4.2,[.37,.35,.26],6,p=>{ const ax=abs(p[0])/.28,k=1+.05*sin(p[0]*23)*sin(p[2]*17); return [p[0]*(1-.06*abs(p[1])/.078),p[1]*k*(1-.35*ax**3)-.02*ax*ax,p[2]*(1-.12*ax**4)*(1+.04*sin(p[0]*11))]; },14,8),SB).k=[['sandbag',KA],['sandbag2',KA2]];
  const JB=[[-8.6,.6,.35],[-10.7,.1,.2],[-12.6,-.9,.5],[8.9,-2.2,-1.1]];
  JB.forEach(q=>RECT.push([q[0],q[1],q[2],1,.32,.82]));
  bat(()=>loft(12,10,v=>{ const z=L(-1,1,v),k=(1-abs(z)**12)**.1; return [.32*k,0,.82,4,z]; },[.62,.6,.55],14,p=>[p[2],p[1],p[0]*(1-.6*sm(.2,.75,p[1]))]),JB.map(q=>ins([q[0],0,q[1]],q[2],1,0)));
  /* 불탄 차 5 + 버스 (차체 로프트 · 빈 창 · 바퀴 테만) */
  const car=(len,wid,top,belt,isBus)=>{
   loft(14,26,v=>{ const t=v,z=L(-len/2,len/2,t),k=(1-abs(2*t-1)**(isBus?14:5))**.25,y1=top(t);
    return [wid*k*(isBus?1:1-.06*sm(belt,y1,y1)),.28,.28+(y1-.28)*k**(isBus?.3:.5),isBus?6:3.4,z]; },(p,u,v)=>{
    const win=p[1]>belt+.05&&p[1]<top(v)-.1&&(isBus?(fract(p[2]/1.2+.1)>.12):abs(p[2]-(len*.08))>.12);
    return win?[.02,.018,.016]:[.19,.14,.105]; },5);// 불탄 차체 (E2: 주황 → 그을린 회갈색, 녹은 셰이더가 얹음)
   for (const z of [-1,1]) for (const x of [-1,1]) wheel([x*(wid-.12),.3,z*(len/2-(isBus?2:.85))],.34,.22,[.05,.045,.04],12,12);
  };
  const fract=x=>x-floor(x);
  bat(()=>car(4.5,.88,t=>.95+.48*sm(.25,.4,t)*(1-sm(.66,.82,t))-.18*sm(.85,1,t),.95,0),CARS.map(c=>ins([c[0],-.05,c[1]],c[2],1,c[3],1,(rnd()-.5)*.03,(rnd()-.5)*.05))).wr=1;// .wr: E3 불탄 차 glb (skw/wrecks) 가 오면 숨김 (충돌 상자는 RECT 그대로)
  CARS.forEach(c=>RECT.push([c[0],c[1],c[2]+PI/2,2.2,.9,1.4]));
  bat(()=>car(11,1.25,t=>3.05,1.35,1),BUS.map(c=>ins([c[0],-.02,c[1]],c[2],1,0,1,0,.04))).wr=2;
  BUS.forEach(c=>RECT.push([c[0],c[1],c[2]+PI/2,5.5,1.3,3]));
  /* 전신주 (콘크리트) · 전선 · 쓰러진 기둥 */
  const POLE=[[14.6,-46],[14.6,-16],[14.6,62],[-14.6,-40],[-14.6,-8],[-14.6,24],[-14.6,52]],FALL=[14.6,36];
  POLE.forEach(p=>ROUND.push([p[0],p[1],.22,9]));
  const pole=()=>{ lathe([0,0,0],v=>[.17-.06*v,v*10],[.55,.54,.5],15,10,3); blk(-1,1,8.9,9.05,-.07,.07,[.5,.5,.48],15,0,8,4,2); for (const x of [-.8,-.3,.3,.8]) pill([x,9.12,0],[.035,.06,.035],2,[.8,.8,.75],8,0,6,4); lathe([.32,7.6,0],v=>[.22,v*.8],[.35,.36,.35],8,10,2); };
  bat(pole,[...POLE.map(p=>ins([p[0],FY,p[1]],0,1)),ins([FALL[0]-.2,.3,FALL[1]],.12,1,0,1,0,1.42)]);
  const wire=(a,b,sag)=>tube(v=>[L(a[0],b[0],v),L(a[1],b[1],v)-sag*4*v*(1-v),L(a[2],b[2],v)],.014,DK,8,4,14);
  bat(()=>{
   const top=(p,o)=>[p[0]+o,9.12,p[1]];
   for (const o of [-.8,-.3,.3,.8]) { wire(top(POLE[0],o),top(POLE[1],o),.8); wire(top(POLE[3],o),top(POLE[4],o),.8); wire(top(POLE[4],o),top(POLE[5],o),.9); wire(top(POLE[5],o),top(POLE[6],o),.9); }
   const ft=[FALL[0]-9.9,.45,FALL[1]+1.2];// 쓰러진 기둥 끝 → 엉킨 전선이 바닥으로
   for (let k=0; k<4; k++) { const a=top(POLE[2],k*.5-.75),c=[ft[0]+k*.3,.3,ft[2]+k*.5]; tube(v=>{ const p=V3.lerp(a,c,v); p[1]=L(a[1],c[1],v**.6)-1.5*sin(v*PI)*(1-v)+.25*sin(v*17+k)*v; p[2]+=.4*sin(v*9+k)*v; return p; },.014,DK,8,4,24); }
   for (let k=0; k<3; k++) tube(v=>[ft[0]-1-v*3.5+.3*sin(v*13+k),.04+.06*abs(sin(v*9+k)),ft[2]+.8*sin(v*5+k*2)],.014,DK,8,4,18);
  },[ins([0,0,0],0,1)],0);
  /* 고가도로 (z≈84): 상판 · 난간 · 교각, 오른쪽 경간 붕괴 */
  const deck=(len)=>{ blk(0,len,-1,0,-8,8,[.6,.58,.54],11,rough(.03,.3,len),14,8,6); for (const s of [1,-1]) blk(0,len,0,1,s*7.85-.15,s*7.85+.15,[.6,.58,.54],11,0,14,8,4); blk(.5,len-.5,-1.6,-1,-5,5,[.5,.49,.46],11,0,10,6,4); };
  const OZ=84,OY=8.2;
  bat(()=>deck(31),[ins([-15.5,OY,OZ],0,1),ins([-46.5,OY,OZ],0,1),ins([-108.5,OY,OZ],0,1),ins([-139.5,OY,OZ],0,1),ins([48,.35,OZ],0,1,0,1,0,atan2(OY-.35,31)),ins([79,OY,OZ],0,1),ins([110,OY,OZ],0,1)]);
  bat(()=>deck(32),[ins([-77.5,OY,OZ],0,1),ins([15.5,OY,OZ],0,1,0,1,0,-atan2(OY-.4,30))]);
  bat(()=>{ blk(-1,1,0,OY-1.6,-1.3,1.3,[.56,.55,.52],11,0,10,8,6); blk(-1.2,1.2,OY-2,OY-1,-6,6,[.56,.55,.52],11,0,10,6,4); },[[-15.5],[15.5],[-46.5],[-77.5],[-108.5],[79],[110]].map(([x])=>ins([x,0,OZ],0,1)));
  [[-15.5],[15.5],[-46.5]].forEach(([x])=>RECT.push([x,OZ,0,1.2,1.5,OY]));
  heaps.push(insM(trsS([46,0,OZ],.3,4,1.6,7),1,0));
  /* 먼 스카이라인: 고층 건물 (부서진 꼭대기) */
  const TW=[[],[]];
  for (let k=0; k<46; k++) {
   const a=(rnd()-.5)*2.4,r=180+rnd()**.7*650,x=sin(a)*r*1.2,z=cos(a)*r+70; if (abs(x)<40&&z<260) continue;
   const h=30+rnd()**1.6*130*(z>300?1:.5);TW[rnd()<.45?1:0].push(insM(trsS([x,-.3,z],rnd()*.6-.3,18+rnd()*22,h,14+rnd()*12),2,rnd()));
  }
  for (let k=0; k<14; k++) { const s=k%2?1:-1,z=100+floor(k/2)*24; TW[k%3?0:1].push(insM(trsS([s*(30+rnd()*6),-.3,z],0,18+rnd()*4,10+rnd()*28,20),2,rnd())); }
  for (let v=0; v<2; v++) bat(()=>surf(24,12,(u,w)=>{ // 단위 타워: 4 면 + 지붕 (v=1: 붕괴한 꼭대기)
   const t=u*4,f=floor(t)%4,q=t-floor(t),pr=[[q-.5,-.5],[.5,q-.5],[.5-q,.5],[-.5,.5-q]][f];
   const lip=w>.92,k=lip?(1-w)/.08:1,top=v?1-.28*(.5+.5*sin(pr[0]*7+pr[1]*5))*sm(-.2,.5,pr[0]+pr[1]):1;
   return [pr[0]*k,lip?top:w/.92*top,pr[1]*k];
  },[.5,.5,.5],10),TW[v],0);
 };
  /* ── 헬기 (Mi-8/17 급): 모델 공간 원점 = 주 로터 축 아래 지면, +Z 기수, +X 좌현(문 쪽) ── */
 const HUB=[0,4.58,.15],TR=[.42,4.3,-14.45];
 const fus=v=>{ // 동체 단면 [반폭, 아래 y, 위 y, 지수, z]
  const z=L(-14.1,8.65,v);
  if (z>6) { const t=(z-6)/2.65,k=sqrt(max(0,1-t**2.3)); return [1.25*k**.85,1.55-.8*k**.75,1.55+(3-1.55)*k*(1-.42*t),3.2-1.1*t,z]; }
  if (z>-2.6) return [1.25,.75,3,3.2,z];
  if (z>-5.4) { const t=(-2.6-z)/2.8; return [1.25-.8*t**1.2,.75+1.27*t**1.4,3-.08*t,3.2-1.2*t,z]; }
  const t=(-5.4-z)/8.7,r=L(.45,.27,t)*(t>.96?sqrt(max(0,1-((t-.96)/.04)**2)):1),c=L(2.47,2.8,t);
  return [r,c-r,c+r,2,z];
 };
 const buildHeli=()=>{
  const MT=[.12,.12,.11],GL=[.04,.05,.06];
  bat(()=>{
   loft(30,96,fus,OD,20);
   // 엔진 덮개 · 흡입구 · 배기관
   loft(20,24,v=>{ const z=L(-5.8,5.05,v),t=v,k=sqrt(max(0,1-((t-.5)/.5)**8)),bk=sm(.45,0,t); return [.98*k*(1-.55*bk),2.75,L(3.98,3.05,bk)*k+2.75*(1-k),3,z]; },OD,20);
   for (const s of [1,-1]) {
    surf(14,6,(u,v)=>{ const a=u*2*PI,r=v<.8?.36+.04*v:.36*sqrt(max(0,1-((v-.8)/.2)**2))+.02; return [s*.52+r*cos(a),3.42+r*sin(a),L(4.3,5.35,v)]; },OD,20);
    pill([s*.52,3.42,5.36],[.2,.2,.08],2,[.08,.08,.08],22,0,10,5);
    tube(v=>[s*(.82+.55*v*v),3.38-.12*v,-.9-1.1*v],v=>.2+.05*v,[.2,.17,.14],26,10,8);
   }
   lathe([HUB[0],3.85,HUB[2]],v=>[.17-.03*v,v*.65],MT,22,10,2);
   // 연료 탱크 · 수평 안정판 · 꼬리 파일론 · 꼬리 끝
   for (const s of [1,-1]) {
    loft(16,14,v=>{ const k=sqrt(max(0,1-(2*v-1)**6)); return [.47*k,1.18-.47*k,1.18+.47*k,2,L(-.1,2.95,v),s*1.74]; },OD,20);
    for (const z of [.4,2.4]) tube(v=>[s*(1.15+.55*v),1.62-.1*v,z],.04,MT,22,5,2);
   }
   surf(16,6,(u,v)=>{ const a=u*2*PI,c=L(.75,.5,abs(v*2-1)); return [L(-1.75,1.75,v),2.55+.04*sin(a)*(1-.5*cos(a)),-12.45+c*.5*cos(a)]; },OD,20);
   surf(16,10,(u,v)=>{ const a=u*2*PI,ch=L(1.35,.75,v),c=[0,L(2.55,4.75,v),L(-13.75,-14.55,v)-(v>.85?.0:0)]; return [.11*(1-.3*v)*sin(a)*(1-.4*cos(a)),c[1],c[2]+ch*.5*cos(a)]; },OD,20);
   pill([.2,TR[1],TR[2]],[.25,.16,.16],3,OD,20,0,10,6);
   // 바퀴: 앞 2 · 주 2, 지지대
   for (const s of [1,-1]) wheel([s*.21,.31,6.45],.31,.18,[.06,.06,.06],23);
   tube(v=>[0,L(1.05,.31,v),L(6.25,6.45,v)],.06,MT,22,6,3); tube(v=>[L(-.25,.25,v),.31,6.45],.04,MT,22,5,2);
   for (const s of [1,-1]) {
    const w=[s*2.08,.5,-.9]; wheel(w,.5,.3,[.06,.06,.06],23,18); pill(w,[.12,.24,.24],2.5,MT,22,0,10,6);
    for (const q of [[s*1.05,.95,-.2],[s*1.05,.95,-1.6],[s*1.45,2.05,-.85]]) tube(v=>V3.lerp(q,[w[0]-s*.18,.52,-.9],v),q[1]>1.5?.09:.06,MT,22,6,3);
   }
   // 항법등 (좌 적 · 우 녹 · 꼬리 백) · 충돌 방지등 (깜박)
   pill([1.76,2.55,-12.45],[.05,.05,.07],2,[3,.1,.05],27,0,6,4); pill([-1.76,2.55,-12.45],[.05,.05,.07],2,[.1,2.6,.6],27,0,6,4);
   pill([0,2.82,-14.12],[.05,.05,.05],2,[2,2,1.8],27,0,6,4);
   pill([0,3.12,-6.6],[.07,.07,.07],2,[4,.15,.05],28,0,6,4); pill([0,.74,1.6],[.07,.06,.07],2,[4,.15,.05],28,0,6,4);
   // 기수 피토관 · 안테나
   for (const s of [1,-1]) tube(v=>[s*.55,1.75,L(7.8,8.9,v)],.02,MT,22,4,2);
   tube(v=>[0,L(2.9,3.6,v),L(-8,-8.6,v)],.015,MT,22,4,2);
  },[1],3);
  // 미닫이 문 (좌현, 열리면 뒤로 미끄러짐)
  bat(()=>{ surf(6,10,(u,v)=>{ const z=L(3.55,4.95,u),y=L(.8,2.62,v),q=abs((y-1.875)/1.125); return [1.25*max(0,1-q**3.2)**(1/3.2)+.035,y,z]; },OD,20); },[1],3);
  // 로터 허브 (회전)
  bat(()=>{ lathe([0,-.12,0],v=>[.5-.15*v,v*.28],MT,22,16,3); for (let k=0; k<5; k++) { const a=k*2*PI/5; tube(v=>[cos(a)*L(.3,.85,v),.06,-sin(a)*L(.3,.85,v)],.08,MT,22,6,2); } lathe([0,.16,0],v=>[.25*(1-v*v),v*.3],MT,22,10,3); },[1],3);
  // 주 로터 깃 (하나, 5 인스턴스) — 셰이더에서 처짐/원추
  bat(()=>surf(10,24,(u,v)=>{ const a=u*2*PI,r=L(.8,10.65,v),ch=.53*(v>.985?.6:1),tw=-.12*v; const cz=ch*.5*cos(a),cy=.035*sin(a)*(1+.4*cos(a)); return [r,cy*cos(tw)+cz*sin(tw),cz*cos(tw)-cy*sin(tw)]; },[.13,.13,.13],24),[1,1,1,1,1],3);
  // 꼬리 로터 (3 깃 + 허브, 축 X)
  bat(()=>{ for (let k=0; k<3; k++) { const b=k*2*PI/3; surf(8,10,(u,v)=>{ const a=u*2*PI,r=L(.18,1.95,v),cz=.13*cos(a),cy=.025*sin(a); return [cy,r*cos(b)-cz*sin(b),r*sin(b)+cz*cos(b)]; },[.15,.15,.14],24); } pill([0,0,0],[.12,.14,.14],2,MT,22,0,8,5); },[1],3);
 };
 const UB=new Float32Array(12),HBUF=new Float32Array(9*20),DBUF=new Float32Array(2*20),PB=new Float32Array(48);// 그리기 상태 (poseHeli · update 가 씀 → prepare 가 Three 객체로 옮김) · UB: 0 시간 1 로터 속도 2 문 3 품질 4 깜박 5 먼지 공기 끔 6 문 뚫기 (ext) 8~11 헬기 x · 고도 · z · 방위
 const PLUME=[[-150,0,560,560,70,64,70,.06],[240,0,380,300,40,40,55,.06],[-26,5,21,130,9,40,26,.03],[30,6,-42,90,7,28,22,0],[-9.6,.9,57,7,1.1,26,3.2,.45],[-10.5,.6,9,5,.6,16,3.6,0]];
 const T3=typeof THREE3!=='undefined'?THREE3:null,NP=72,MI8='common/mi8';// 엔진 3 (THREE3 없으면 CPU 만) · 연기 기둥 하나당 퍼프 칸 (PLUME 개수 ≤ 70) · Mi-8 glb 이름
 const R3={ ready: 0,city: null,heli: null,proc: null,glb: null,disc: [],plume: null,batches: [],mats: null,atlas: null,useGlb: 0,glbWant: 0 };// 엔진 3 객체 (init 에서 한 번 · 매 프레임 새로 만들지 않음)
 RU.r3=R3;// 진단 · 테스트용 (읽기 전용)
 let U3=null;// TSL 유니폼 (kit3)
 RU.onQ=Q=>{ // LOW: fl 4 생략 · fl 8 절반 (개수만 바꿈 → 다시 컴파일 없음) · 키트로 바뀐 배치는 키트 메시에 (절차 배치는 숨긴 채)
  const lo=!(Q&&Q.level); if (R3.x9) for (const m of R3.x9) m.visible=!(lo&&!m.castShadow); for (const b of R3.batches) { const v=!(lo&&b.fl&4); if (b.kit) { b.m3.visible=false; for (const k of b.kit) { k.m.count=lo&&b.fl&8?k.n>>1:k.n; k.m.visible=v; } } else { b.m3.count=lo&&b.fl&8?b.c>>1:b.c; b.m3.visible=v; } }
 };
 const kit3=()=>{ // 재질 4 종: 도시 (InstancedMesh · 칸 iext) · 헬기 (Mesh · 물체별 part) · 로터 원판 · 연기 기둥 — 옛 WGSL fs 를 TSL 로 (같은 색 · 잡음 · 무늬), 빛은 three PBR (해 · PMREM · 점광 · 그림자 · GTAO)
  const S=T3.TSL,{ Fn,If,float,vec2,vec3,vec4,uniform,uniformArray,attribute,varying,mix,select,max,min,abs,fract,floor,sin,cos,exp,pow,sqrt,length,normalize,dot,cross,step,fwidth,atan,round,texture,Discard,output,positionWorld,positionGeometry,positionView,normalViewGeometry,normalWorldGeometry,positionViewDirection,cameraPosition,cameraProjectionMatrix,cameraViewMatrix }=S;
  const GU=G.U||{},TL=G.tsl||null,UT=GU.time||uniform(0),USD=GU.sunDir||uniform(new T3.Vector3(0,1,0)),USC=GU.sunCol||uniform(new T3.Vector3(1,1,1));
  const U=U3={ hk: uniform(new T3.Vector4(0,1e3,0,0)),rs: uniform(1),door: uniform(0),blink: uniform(0),cut: uniform(0),air: uniform(1),wr: uniform(0),
   pp: uniformArray(PLUME.map(()=>new T3.Vector4()),'vec4'),pq: uniformArray(PLUME.map(()=>new T3.Vector4()),'vec4') };// 헬기 x · 고도 · z · 방위 (접지 그늘) · 로터 · 문 · 충돌등 깜박 · 문 뚫기 (ext) · 먼지 공기 · 연기 기둥 (바닥 xyz 높이 / 폭 개수 주기 불빛)
  const nzd=new Uint8Array(65536),r7=G.rng(7); for (let i=0; i<262144; i++) { const v=r7()*256; if (!(i&3)) nzd[i>>2]=v; }// 옛 core.js noiseTex 와 같은 백색 잡음 (G.rng(7) 의 R 채널, 256² 반복 · 선형)
  const nt=new T3.DataTexture(nzd,256,256,T3.RedFormat,T3.UnsignedByteType); nt.wrapS=nt.wrapT=T3.RepeatWrapping; nt.magFilter=nt.minFilter=T3.LinearFilter; nt.generateMipmaps=false; nt.colorSpace=T3.NoColorSpace; nt.name='ruins.noise'; nt.needsUpdate=true;
  const NT=texture(nt),nz=p=>NT.sample(p.mul(.0039)).level(0).x;// 옛 nz(p)
  const C=v=>typeof v==='number'?float(v):v;
  const ss=(a,b,x)=>{ const t=(typeof a==='number'&&typeof b==='number'?C(x).sub(a).mul(1/(b-a)):C(x).sub(a).div(C(b).sub(a))).clamp(0,1); return t.mul(t).mul(t.mul(-2).add(3)); };// smoothstep (e0 > e1 도 옛 WGSL 처럼)
  const fd=(s,px)=>float(s*.35).div(px).sub(.5).clamp(0,1),ln=(x,w,px)=>{ const t=abs(x).sub(w).div(px).clamp(0,1); return float(1).sub(t.mul(t).mul(t.mul(-2).add(3))); };
  const h21=p=>{ const q=fract(p.mul(vec2(123.34,456.21))),r=q.add(dot(q,q.add(45.32))); return fract(r.x.mul(r.y)); };
  const h33=p=>{ const q=fract(p.mul(vec3(.1031,.103,.0973))),r=q.add(dot(q,q.yxz.add(33.33))); return fract(r.xxy.add(r.yxx).mul(r.zyx)); };
  const vn=p=>{ const i=floor(p),f=fract(p),u=f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(h21(i),h21(i.add(vec2(1,0))),u.x),mix(h21(i.add(vec2(0,1))),h21(i.add(vec2(1,1))),u.x),u.y); };
  const fbm4=p0=>{ let p=p0,a=.5,s=float(0); for (let i=0; i<4; i++) { s=s.add(vn(p).mul(a)); p=vec2(p.x.mul(1.6).sub(p.y.mul(1.2)),p.x.mul(1.2).add(p.y.mul(1.6))); a*=.5; } return s; };
  const crack=(q,px)=>{ const c=abs(nz(q).sub(.5)).add(nz(q.mul(7)).mul(.03)); return ln(c.sub(.012),.006,px.mul(.4)).mul(ss(.45,.6,nz(q.mul(.37).add(3)))); };
  const star=(p0,r,rf)=>{ const k1=vec2(.809017,-.587785),k2=vec2(-.809017,-.587785); let p=vec2(abs(p0.x),p0.y); p=p.sub(k1.mul(max(dot(k1,p),0).mul(2))); p=p.sub(k2.mul(max(dot(k2,p),0).mul(2))); p=vec2(abs(p.x),p.y.sub(r));
   const ba=vec2(.587785*rf,.809017*rf-1),h=dot(p,ba).div(dot(ba,ba)).clamp(0,r); return length(p.sub(ba.mul(h))).mul(p.y.mul(ba.x).sub(p.x.mul(ba.y)).sign()); };// 오각별 SDF
  const ambAt=TL?TL.ambAt:N=>vec3(.35,.38,.42).mul(N.y.mul(.35).add(.65)),fogAt=TL?TL.fogAt:(c)=>c,skyBase=TL?TL.skyBase:()=>vec3(.5,.52,.55);// sky3 공용 TSL (없으면 대신)
  const rough=gl=>float(1).sub(pow(gl.clamp(0,1),.6).mul(.94)).clamp(.05,1);// 옛 광택 (Blinn 10+250·gl²) → GGX 거칠기
  const NF=select(dot(normalViewGeometry,positionViewDirection).lessThan(0),normalViewGeometry.negate(),normalViewGeometry);// 옛 셰이더처럼 법선은 늘 카메라 쪽 (양면 · 감김 방향과 무관)
  const mA=attribute('mat','float'),mR=round(varying(mA,'vRuMat')),cA=varying(attribute('color','vec3'),'vRuCol');
  const ground=(P,px)=>{ // 대로: 아스팔트 · 땜질 · 균열 · 차선 · 횡단보도 · 보도 블록 · 먼지 · 폭발 그을음 · 먼 흙 (옛 ground())
   const ax=abs(P.x),a=nz(P.xz.mul(.05)),b=nz(P.xz.mul(.31)).mul(.6).add(nz(P.xz.mul(1.3)).mul(.4)),e=mix(float(.5),nz(P.xz.mul(4.1)),fd(.1,px));
   let c=mix(vec3(.19,.19,.185),vec3(.29,.28,.265),a.mul(.7).add(b.mul(.3))).mul(e.mul(.3).add(.85));
   c=mix(c,vec3(.11,.11,.11),ss(.62,.66,nz(P.xz.mul(.07).add(5))).mul(.8));
   c=c.mul(float(1).sub(crack(P.xz.mul(.18),px).mul(.6)));
   const wear=ss(.25,.6,nz(P.xz.mul(.6).add(2)).mul(.6).add(e.mul(.4))),mky=ln(ax.sub(.22),.07,px);
   let mk=max(mky,max(ln(ax.sub(4.3),.07,px),ln(ax.sub(8.6),.07,px)).mul(step(fract(P.z.div(9)),.42))); mk=max(mk,ln(ax.sub(12.4),.07,px));
   c=mix(c,select(mky.greaterThan(0),vec3(.75,.58,.14),vec3(.8,.78,.72)),mk.mul(wear).mul(.85).mul(step(ax,12.8)));
   const cw=step(36,P.z).mul(step(P.z,41)).mul(step(fract(P.x.div(1.1)),.55)).mul(step(ax,12.5)); c=mix(c,vec3(.78,.77,.72),cw.mul(wear).mul(.8));
   const q=fract(vec2(P.x.div(.3),P.z.div(.3).add(floor(P.x.div(.3)).mul(.5)))),sw=mix(vec3(.42,.36,.33),vec3(.5,.48,.45),step(.5,nz(floor(P.xz.div(.3)).mul(.71)))).mul(b.mul(.3).add(.8));
   c=select(ax.greaterThan(13.05),sw.mul(float(1).sub(max(ln(q.x.sub(.5),.46,px.div(.3)),ln(q.y.sub(.5),.46,px.div(.3))).mul(fd(.3,px)).mul(.35))),c);
   const du=ss(.3,.8,nz(P.xz.mul(.09)).mul(.7).add(nz(P.xz.mul(.4)).mul(.3)).add(ss(10,19,ax).mul(.5))); c=mix(c,vec3(.44,.41,.37).mul(b.mul(.4).add(.8)),du.mul(.75));
   for (const [x,z,r] of [[-5,17,3.2],[7,47,2.6],[-3,-14,2.4],[10,62,3]]) { const d=length(P.xz.sub(vec2(x,z))).div(r),rad=sin(atan(P.z.sub(z),P.x.sub(x)).mul(9).add(nz(P.xz.mul(2)).mul(3))).mul(.5).add(.5);
    c=c.mul(float(1).sub(ss(1.3,.3,d.add(rad.mul(.25))).mul(.85))); c=mix(c,vec3(.03,.03,.03),ss(.55,.2,d)); }
   for (const [x,z,yw,bus,ci] of [...CARS.map((q,i)=>[q[0],q[1],q[2],0,i]),...BUS.map(q=>[q[0],q[1],q[2],1,-1])]) { // E3: 불탄 차 · 버스 밑 그을음 (기름 · 고무가 탄 자국) + 재 · 바퀴 자리 타이어 재 고리 (U.wr = 불탄 차 glb 사용 중: 바퀴 테가 땅에 닿음)
    const d=P.xz.sub(vec2(x,z)),cy=Math.cos(yw),sy=Math.sin(yw),lx=d.x.mul(cy).sub(d.y.mul(sy)),lz=d.x.mul(sy).add(d.y.mul(cy)),hx=bus?2.3:1.65,hz=bus?6.6:3.0;
    const e=length(vec2(lx.div(hx),lz.div(hz))).add(nz(P.xz.mul(1.6).add(x*7)).sub(.5).mul(.55)).add(nz(P.xz.mul(7)).sub(.5).mul(.18));
    c=mix(c,vec3(.025,.023,.021).mul(b.mul(.5).add(.75)),ss(1.15,.55,e).mul(.9)); c=mix(c,vec3(.02),ss(.6,.95,nz(vec2(lx.mul(1.3),lz.mul(.35)).add(x))).mul(ss(1.6,1,e)).mul(.5));// 그을음 · 흘러 번진 기름 자국
    c=mix(c,vec3(.31,.3,.285).mul(nz(P.xz.mul(11)).mul(.45).add(.65)),ss(.8,.35,e).mul(ss(.42,.68,nz(P.xz.mul(2.2).add(z*3)))).mul(.55));
    const wx=bus?1.05:.73,wz=bus?3.5:1.33,wr=length(vec2(abs(lx).sub(wx).mul(1.6),abs(lz).sub(wz))).add(nz(P.xz.mul(9)).sub(.5).mul(.08)),rg=bus?.42:.3,on=U.wr.mul(ci>=0&&WRV[ci][1]===1?0:1);// E7: 뒤집힌 차는 바퀴가 위 (고리 없음)
    c=mix(c,vec3(.012,.011,.01),ss(rg+.3,rg+.04,wr).mul(ss(rg-.04,rg+.06,wr)).mul(on).mul(.55));// 고무가 녹아 번진 검은 테두리
    c=mix(c,vec3(.37,.36,.345).mul(nz(P.xz.mul(14)).mul(.45).add(.68)),ss(rg+.05,rg-.07,wr).mul(ss(.25,.5,nz(P.xz.mul(4.3).add(z)))).mul(on).mul(.9)); c=mix(c,vec3(.02),ss(rg*.55,rg*.3,wr).mul(on).mul(.6));// 타이어 재 (밝은 회백) · 가운데 테가 닿은 자리
    c=mix(c,vec3(.13,.07,.04),ss(.03,.008,abs(wr.sub(rg*.8))).mul(ss(.35,.6,nz(P.xz.mul(5).add(x)))).mul(on).mul(.7));// 강철 벨트 철사 녹 고리
    if (!bus) { const fl=WRV[ci][1]===1,gm=(fl?ss(1.25,.75,e):ss(2.4,1.0,abs(lx)).mul(ss(.84,.98,abs(lx))).mul(ss(1.9,1.1,abs(lz)))).mul(U.wr).mul(ss(.3,.55,nz(P.xz.mul(3.1).add(z))));// E7 유리 알갱이 (강화유리): 문 옆 · 뒤집힌 차는 둘레 전부
     const gc=floor(P.xz.mul(55)),gs=step(.88,h21(gc)).mul(ss(.42,.12,length(fract(P.xz.mul(55)).sub(.5)))),gf=fd(.018,px); c=mix(c,vec3(.56,.62,.6),gm.mul(gs.mul(gf).add(gf.oneMinus().mul(.1))).mul(.85)); }
   }
   const far=ss(60,90,max(ax,abs(P.z.sub(80)).sub(200))); return mix(c,mix(vec3(.3,.28,.25),vec3(.2,.19,.17),a),far);
  };
  const vars=k=>({ al: vec3(.5).toVar(k+'Al'),gl: float(.03).toVar(k+'Gl'),ao: float(1).toVar(k+'Ao'),em: vec3(0).toVar(k+'Em') });// 재질 출력 (색 Fn 끝에서 한 번 씀 → 다른 칸이 읽음)
  const KTM={ concrete: [.231,.221,.196],plaster: [.527,.507,.45],rock: [.131,.122,.106],metal: [.224,.23,.235],canvas: [.122,.113,.067] };
  const kph=m=>{ const d=new Uint8Array(64); for (let i=0; i<16; i++) { for (let j=0; j<3; j++) d[i*4+j]=Math.round(255*m[j]**(1/2.2)); d[i*4+3]=255; } const t=new T3.DataTexture(d,4,4,T3.RGBAFormat,T3.UnsignedByteType); t.wrapS=t.wrapT=T3.RepeatWrapping; t.magFilter=T3.LinearFilter; t.minFilter=T3.LinearMipmapLinearFilter; t.generateMipmaps=true; t.colorSpace=T3.SRGBColorSpace; t.name='ruins.ph'; t.needsUpdate=true; return t; };// 자리표시 (평균색 · 같은 형식)
  const KT=R3.tex={}; for (const k in KTM) KT[k]=texture(kph(KTM[k]));
  const cityCol=V=>Fn(()=>{ // 도시 색 (옛 fs m 0~16)
   const P=positionWorld,o=positionGeometry,m=mR,t=varying(attribute('iext','vec4'),'vRuExt'),px=length(fwidth(P)).add(1e-4).toVar('ruPx'),E=normalize(cameraPosition.sub(P));
   const al=vec3(cA).toVar('ruAl0'),gl=float(.03).toVar('ruGl0'),ao=float(1).toVar('ruAo0'),sk=float(1).toVar('ruSk0');
   const tpl=KT.plaster.sample(vec2(P.x.add(P.z),P.y).mul(.35)).rgb.div(vec3(...KTM.plaster)).toVar('ruTpl');// E2: 옆벽 (m 16) 회반죽 결 (분기 밖에서 읽음)
   If(m.lessThan(.5),()=>{ al.assign(ground(P,px)); // 헬기 접지 그늘 (동체 · 바퀴)
    const hk=U.hk,hd=P.xz.sub(hk.xz),cy=cos(hk.w),sy=sin(hk.w),lx=hd.x.mul(cy).sub(hd.y.mul(sy)),lz=hd.x.mul(sy).add(hd.y.mul(cy)),alt=max(hk.y,0);
    const q=vec2(max(abs(lx).sub(1),0),max(abs(lz.sub(1.5)).sub(6),0)); ao.mulAssign(float(1).sub(ss(alt.mul(.6).add(2.4),0,length(q)).mul(ss(7,.3,alt)).mul(.6)));
    const wq=min(min(length(vec2(abs(lx).sub(2.08),lz.add(.9))),length(vec2(lx,lz.sub(6.45)))),length(vec2(lx.mul(.5),lz.add(14).mul(.3)))); ao.mulAssign(float(1).sub(ss(.75,.12,wq).mul(ss(.6,.05,alt)).mul(.6)));
   }).ElseIf(m.equal(1).or(m.equal(16)),()=>{ // 칠한 콘크리트 외벽: 색 4 종 · 물때 · 그을음 · 총탄 자국 · 벗겨짐
    const pv=t.w.round(),pc=select(m.equal(16),vec3(.6,.58,.54),select(pv.lessThan(.5),vec3(.74,.7,.62),select(pv.lessThan(1.5),vec3(.62,.62,.6),select(pv.lessThan(2.5),vec3(.72,.62,.53),vec3(.56,.6,.63)))));
    const q=vec2(P.x.add(P.z),P.y),n=nz(q.mul(.9)).mul(.5).add(nz(q.mul(3.7)).mul(.3)).add(nz(q.mul(11)).mul(.2).mul(fd(.1,px)));
    al.assign(pc.mul(n.mul(.24).add(.84)));
    al.mulAssign(float(1).sub(ss(.4,.9,nz(vec2(q.x.mul(2.1),q.y.mul(.09)))).mul(ss(.2,.9,nz(q.mul(.13)))).mul(.28)));
    const pe=ss(.6,.64,nz(q.mul(.5).add(7)).mul(.6).add(n.mul(.4))); al.assign(mix(al,vec3(.45,.44,.41).mul(nz(q.mul(6)).mul(.3).add(.8)),pe));
    const so=ss(.5,.85,nz(vec2(q.x.mul(.11),q.y.mul(.05).sub(.3)).add(t.y.mul(3))).mul(.7).add(nz(q.mul(.4)).mul(.3))); al.assign(mix(al,vec3(.035,.03,.028),so.mul(.92)));
    const cl=floor(q.div(.16)),f=fract(q.div(.16)).sub(.5),pk=step(.93,h21(cl)); al.assign(mix(al,al.mul(.35),pk.mul(ss(.22,.05,length(f))).mul(fd(.04,px)))); ao.mulAssign(float(1).sub(pk.mul(ss(.2,.06,length(f))).mul(.5)));
    If(m.equal(16),()=>{ al.mulAssign(mix(vec3(1),tpl,.85)); al.mulAssign(float(1).sub(ln(fract(P.y.sub(.15).div(2.9)).sub(.03),.035,px).mul(.4))); al.mulAssign(float(1).sub(ss(.45,.85,nz(vec2(q.x.mul(.7),P.y.mul(.035)))).mul(ss(.3,.8,nz(q.mul(.07).add(2)))).mul(.45))); });// E2 옆벽: 결 · 층 슬래브 줄 · 긴 빗물 자국
   }).ElseIf(m.equal(2),()=>{ // 실내: 깊을수록 어둡고 그을림
    const dp=o.z.negate(); al.assign(mix(vec3(.4,.37,.33),vec3(.06,.05,.045),ss(.45,.75,nz(P.xz.mul(.5).add(P.y)))).mul(nz(P.xy.mul(3).add(P.zz)).mul(.3).add(.8)));
    ao.assign(mix(float(.18),float(1),exp(dp.mul(-.5)))); sk.assign(ss(2.2,.3,dp));
   }).ElseIf(m.equal(3).or(m.equal(9)),()=>{ // 생 콘크리트 · 잔해
    const q=P.xz.add(P.yy.mul(.7)); al.mulAssign(nz(q.mul(2.3)).mul(nz(q.mul(.8).add(P.y))).mul(.45).add(.7)); al.assign(mix(al,vec3(.34,.32,.3),ss(.6,.8,nz(q.mul(5))).mul(.5)));
    If(m.equal(9),()=>{ al.assign(mix(al,vec3(.29,.27,.25),ss(.4,.7,nz(q.mul(1.3))))); al.mulAssign(step(.7,nz(q.mul(9))).mul(.3).add(.85)); });
   }).ElseIf(m.equal(4),()=>{ al.assign(mix(vec3(.22,.1,.05),vec3(.12,.08,.06),nz(P.xy.mul(30)))); gl.assign(.1); // 철근
   }).ElseIf(m.equal(5),()=>{ // 불탄 차: 녹 · 숯 · 남은 도색
    const q=o.xz.mul(2).add(o.yy),n=nz(q.mul(3)); al.assign(mix(cA,vec3(.06,.05,.045),ss(.4,.7,nz(q).add(float(1).sub(o.y).mul(.2)))));
    al.assign(mix(al,vec3(.3,.15,.075).mul(n.mul(.5).add(.7)),ss(.55,.7,nz(q.mul(1.7).add(4))).mul(.55)));
    If(t.w.greaterThan(.5).and(o.y.lessThan(.9)),()=>{ al.assign(mix(al,vec3(.55,.56,.57),ss(.5,.6,nz(q.mul(.8).add(1))).mul(.6))); });
    If(cA.x.lessThan(.05),()=>{ al.assign(cA); ao.assign(.4); }); gl.assign(.05);
   }).ElseIf(m.equal(6),()=>{ // 모래주머니 천
    const q=o.xz.mul(40); al.mulAssign(sin(q.x).mul(sin(q.y.mul(1.1))).mul(fd(.02,px)).mul(.2).add(.85).mul(nz(P.xz.mul(3).add(P.yy.mul(5))).mul(.35).add(.8))); al.mulAssign(t.y.mul(.3).add(.85));
    al.assign(mix(al,vec3(.3,.27,.2),ss(.5,.8,nz(P.xz.mul(2))).mul(.4)));
   }).ElseIf(m.equal(7),()=>{ // 간판 (아틀라스 1024²: 512×128 칸 2 열 — 0~9 · 10 아이스크림 띠 / 11 = 로고 배지 256² at (512,640))
    const k=t.w.round(),uc=vec2(o.x.clamp(.01,.99),float(1).sub(o.y.clamp(.02,.98))),uv=select(k.equal(11),vec2(512,640).add(vec2(o.x.clamp(.01,.99),float(1).sub(o.y.clamp(.01,.99))).mul(256)).div(vec2(1024,1536)),select(k.greaterThan(19.5),vec2(k.sub(20).add(uc.x).mul(128),uc.y.mul(512).add(1024)).div(vec2(1024,1536)),vec2(k.sub(floor(k.div(2)).mul(2)),floor(k.div(2))).add(uc).div(vec2(2,12))));// E9: 아틀라스 1024×1536 · 칸 20~27 = 세로 간판 (128×512, y 1024~)
    al.assign(texture(R3.atlas,uv).level(0).rgb); If(dot(normalWorldGeometry,E).lessThan(0),()=>{ al.assign(vec3(.25,.24,.22)); });
    const so=ss(.45,.8,nz(o.xy.mul(vec2(3,1)).add(t.y.mul(7)))); al.assign(mix(al,vec3(.04,.035,.03),so.mul(.85))); al.mulAssign(nz(o.xy.mul(9)).mul(.3).add(.75)); gl.assign(.15);
   }).ElseIf(m.equal(8),()=>{ al.mulAssign(nz(P.xy.mul(4)).mul(.3).add(.8)); gl.assign(.15);
   }).ElseIf(m.equal(10),()=>{ // 먼 고층: 창 격자 (대부분 어둡게 깨짐), 그을음
    const q=vec2(P.x.add(P.z),P.y),w=fract(vec2(q.x.div(3.2),q.y.div(3))),wi=step(.18,w.x).mul(step(w.x,.82)).mul(step(.3,w.y)).mul(step(w.y,.85)).mul(fd(3,px)),cl=floor(vec2(q.x.div(3.2),q.y.div(3)));
    al.assign(vec3(.5,.49,.47).mul(nz(cl.mul(.3).add(t.y.mul(9))).mul(.35).add(.75))); al.assign(mix(al,vec3(.06,.06,.065).mul(h21(cl).mul(.6).add(.7)),wi.mul(.9)));
    al.assign(mix(al,vec3(.04,.035,.03),ss(.5,.85,nz(q.mul(.03).add(t.y.mul(5)))).mul(.85)));
   }).ElseIf(m.equal(11).or(m.equal(14)).or(m.equal(15)),()=>{ const q=P.xz.add(P.yy); al.mulAssign(nz(q.mul(1.5)).mul(.3).add(.78).add(nz(q.mul(7)).mul(.1))); al.mulAssign(float(1).sub(ss(.5,.9,nz(vec2(q.x.mul(3),P.y.mul(.3)))).mul(.3)));
    If(m.equal(11),()=>{ al.mulAssign(float(1).sub(crack(q.mul(.4),px).mul(.5))); });
   }).ElseIf(m.equal(12),()=>{ al.assign(vec3(.035,.032,.03).mul(nz(P.xy.mul(20)).mul(.4).add(.8))); gl.assign(.1);
   }).ElseIf(m.equal(13),()=>{ al.mulAssign(nz(P.xy.mul(2).add(P.zz)).mul(.35).add(.75)); gl.assign(.12); al.assign(mix(al,vec3(.05,.04,.035),ss(.4,.8,nz(P.xy.mul(.6).add(P.zz.mul(.4)))).mul(.7))); If(cA.x.lessThan(.3),()=>{ ao.assign(.35); }); });
   If(m.equal(1).or(m.equal(3)).or(m.equal(5)).or(m.equal(9)).or(m.equal(14)).or(m.equal(15)).or(m.equal(16)),()=>{ ao.mulAssign(mix(float(.55),float(1),ss(0,.9,P.y))); });// 지면 접지 AO
   V.al.assign(al.mul(mix(float(.6),float(1),sk))); V.gl.assign(gl); V.ao.assign(ao);
   return vec4(V.al,1);
  })();
  const uPart=uniform(0).onObjectUpdate(({ object })=>object.userData.part||0);// 헬기 부분 (0 동체 · 1 문 · 2 나머지)
  const heliCol=V=>Fn(()=>{ // 헬기 색 (옛 fs m 20~28, 모델 공간 o)
   const P=positionWorld,o=positionGeometry,m=mR,pt=uPart,px=length(fwidth(P)).add(1e-4).toVar('ruHPx');
   const al=vec3(cA).toVar('ruHAl'),gl=float(.03).toVar('ruHGl'),ao=float(1).toVar('ruHAo'),em=vec3(0).toVar('ruHEm');
   If(m.equal(20),()=>{ // 올리브색 도장: 패널선 · 리벳 띠 · 그을음 · 창 · 문 · 붉은 별
    al.assign(vec3(.27,.29,.17).mul(nz(o.xz.mul(3).add(o.yy.mul(2))).mul(.2).add(.88))); gl.assign(.12); al.mulAssign(h21(floor(vec2(o.z.div(1.05),o.y.div(.62))).add(pt.mul(7))).mul(.12).add(.92));
    const fz=fract(o.z.div(1.05)),ps=max(max(ln(fz.sub(.5),.007,px.mul(.6)),ln(o.y.sub(1.3),.006,px.mul(.6))),ln(fract(o.y.div(.62)).sub(.5),.004,px.mul(.6)).mul(.6)).mul(fd(.05,px)); al.mulAssign(float(1).sub(ps.mul(.45)));
    const rv=max(ln(fz.sub(.47),.006,px),ln(fz.sub(.53),.006,px)).mul(ss(.35,.2,abs(fract(o.y.div(.09)).sub(.5)))).mul(fd(.02,px)); al.mulAssign(float(1).sub(rv.mul(.25)));
    al.assign(mix(al,vec3(.17,.15,.1),ss(1.2,.75,o.y).mul(.5).mul(step(abs(o.x),1.4))));
    al.assign(mix(al,vec3(.04,.035,.03),ss(-1,-2.6,o.z).mul(ss(2.9,3.6,o.y)).mul(ss(.3,.9,abs(o.x))).mul(nz(o.xz.mul(4)).mul(.4).add(.6))));
    const cut=U.cut.greaterThan(.5).and(pt.lessThan(.5));// ext: 열린 문 자리 · 객실 안으로 튀어나온 부분은 뚫림 (객실 안이 보임)
    Discard(cut.and(o.x.greaterThan(.5)).and(o.z.lessThan(4.95)).and(o.z.greaterThan(max(float(3.55),float(4.95).sub(U.door.mul(1.45))))).and(o.y.greaterThan(.8)).and(o.y.lessThan(2.62)));
    const qc=abs(o.y.sub(1.875)).div(1.125); Discard(cut.and(o.z.greaterThan(-2.55)).and(o.z.lessThan(5.55)).and(o.y.greaterThan(.9)).and(o.y.lessThan(2.92)).and(abs(o.x).lessThan(pow(max(float(1).sub(pow(qc,3.2)),0),1/3.2).mul(1.25).sub(.05))));
    const ax=abs(o.x),gs=float(0).toVar('ruGlass');
    If(o.z.greaterThan(5.85).and(o.z.lessThan(7.15)).and(o.y.greaterThan(2.08)).and(o.y.lessThan(2.86)).and(ax.greaterThan(.72)),()=>{ gs.assign(float(1).sub(ln(o.z.sub(6.5),.03,px))); });// 조종석 옆창
    If(o.z.greaterThan(6.45).and(o.y.greaterThan(2.25)).and(ax.lessThan(1.05)).and(o.z.lessThan(7.7)),()=>{ gs.assign(max(gs,float(1).sub(ln(o.x,.05,px)).mul(float(1).sub(ln(o.z.sub(6.45),.04,px))))); });// 앞유리
    If(o.z.greaterThan(7.6).and(o.y.greaterThan(1.1)).and(o.y.lessThan(2.25)),()=>{ gs.assign(max(gs,float(1).sub(max(ln(fract(o.z.div(.42)).sub(.5),.04,px),ln(fract(o.x.div(.5)).sub(.5),.03,px))))); });// 유리 기수
    If(o.z.greaterThan(-2.3).and(o.z.lessThan(5.6)).and(ax.greaterThan(1)).and(o.y.greaterThan(1.7)).and(o.y.lessThan(2.6)),()=>{ // 둥근 객실 창
     const zc=round(o.z.sub(.25).div(1.08)).mul(1.08).add(.25),d=length(vec2(o.z.sub(zc),o.y.sub(2.15))),door=o.x.greaterThan(0).and(o.z.greaterThan(3.3)).and(o.z.lessThan(5.1));
     If(door.not().and(zc.lessThan(5.5)),()=>{ gs.assign(max(gs,ss(.215,.2,d))); al.mulAssign(float(1).sub(ln(d.sub(.23),.015,px).mul(.4))); });
    });
    If(gs.greaterThan(.01),()=>{ al.assign(mix(al,vec3(.025,.03,.035),gs)); gl.assign(mix(gl,float(1),gs)); });
    If(o.x.greaterThan(.5).and(o.z.greaterThan(3.55)).and(o.z.lessThan(4.95)).and(o.y.greaterThan(.8)).and(o.y.lessThan(2.62)).and(pt.lessThan(.5)),()=>{ // 좌현 문 개구부: 문이 열리면 어두운 객실
     const fr=float(1).sub(ln(o.z.sub(4.25),.69,px).mul(ln(o.y.sub(1.71),.9,px))); al.assign(mix(vec3(.02,.02,.018).mul(o.y.add(1)),al.mul(.6),fr)); gl.assign(.02); ao.assign(.6); });
    If(pt.equal(1),()=>{ const d=length(vec2(o.z.sub(4.25),o.y.sub(2.15))),w=ss(.215,.2,d); al.assign(mix(al,vec3(.025,.03,.035),w)); gl.assign(mix(gl,float(1),w)); al.mulAssign(float(1).sub(max(ln(o.z.sub(3.57),.02,px),ln(o.z.sub(4.93),.02,px)).mul(.4))); });// 문 판: 둥근 창 · 테두리
    If(o.z.lessThan(-6.5).and(o.z.greaterThan(-10.5)).and(ax.greaterThan(.15)),()=>{ // 꼬리 붐 붉은 별 (흰 원 + 붉은 테)
     const q=vec2(o.z.add(8.5).mul(o.x.sign()),o.y.sub(2.62)),d=length(q),rs=step(d,.56).mul(step(.47,d)),wh=step(d,.47),st=ss(.01,-.01,star(q,.42,.42));
     al.assign(mix(al,vec3(.75,.73,.68),wh)); al.assign(mix(al,vec3(.55,.04,.03),max(rs,st))); });
   }).ElseIf(m.equal(21),()=>{ al.assign(vec3(.03)); gl.assign(1);
   }).ElseIf(m.equal(22),()=>{ al.assign(vec3(.1,.1,.095).mul(nz(o.xz.mul(9)).mul(.3).add(.8))); gl.assign(.25);
   }).ElseIf(m.equal(23),()=>{ al.assign(vec3(.035,.035,.033)); gl.assign(.06);
   }).ElseIf(m.equal(24),()=>{ al.assign(select(o.x.greaterThan(9.9).and(abs(o.y).lessThanEqual(.3)),vec3(.55,.45,.1),vec3(.12,.12,.115))); gl.assign(.2);
   }).ElseIf(m.equal(26),()=>{ al.assign(mix(vec3(.22,.17,.13),vec3(.05,.045,.04),ss(-1,-2,o.z))); gl.assign(.2);
   }).ElseIf(m.equal(27).or(m.equal(28)),()=>{ em.assign(cA.mul(select(m.equal(28),U.blink,float(1)).mul(3).add(.25))); al.assign(vec3(.2)); });
   V.al.assign(al); V.gl.assign(gl); V.ao.assign(ao); V.em.assign(em);
   return vec4(V.al,1);
  })();
  const haze=air=>Fn(()=>{ // 먼지 낀 공기 (전투 직후, 옛 fs 끝) → 안개 (sky3 fogAt)
   const P=positionWorld,E=normalize(cameraPosition.sub(P)),dd=length(P.sub(cameraPosition)),hz=varying(skyBase(normalize(vec3(E.x.negate(),.06,E.z.negate()))),'vRuHz');
   const k=float(1).sub(exp(dd.mul(-.006))).mul(.55).mul(exp(max(P.y,0).mul(-.004))).mul(air);
   return vec4(fogAt(mix(output.rgb,mix(hz,vec3(dot(hz,vec3(.33))),.6).mul(vec3(.72,.66,.6)),k),P),output.a);
  })();
  const pbr=(name,col,V,air)=>{ const mt=new T3.MeshStandardNodeMaterial({ roughness: .9,metalness: 0 }); mt.name=name; mt.side=T3.DoubleSide; mt.colorNode=col; mt.roughnessNode=rough(V.gl); mt.metalnessNode=float(0); mt.aoNode=V.ao; mt.emissiveNode=V.em; mt.normalNode=NF;
   if (TL) { mt.fog=false; mt.outputNode=haze(air); } return mt; };
  const Vc=vars('ruVc'),Vh=vars('ruVh'),city=pbr('ruins.city',cityCol(Vc),Vc,float(1)),heli=pbr('ruins.heli',heliCol(Vh),Vh,U.air);
  { const p=positionGeometry,r=p.x.sub(.8).div(9.85); heli.positionNode=vec3(p.x,p.y.add(select(round(mA).equal(24).and(p.x.greaterThan(1)),mix(float(-.5),float(.18),U.rs).mul(r).mul(r),float(0))),p.z); }// 깃 처짐 (정지) → 원추 (회전)
  const premul=m=>{ m.blending=T3.CustomBlending; m.blendEquation=m.blendEquationAlpha=T3.AddEquation; m.blendSrc=m.blendSrcAlpha=T3.OneFactor; m.blendDst=m.blendDstAlpha=T3.OneMinusSrcAlphaFactor; m.premultipliedAlpha=false; m.transparent=true; m.depthWrite=false; m.fog=false; m.lights=false; m.side=T3.DoubleSide; };
  const uDk=uniform(new T3.Vector4()).onObjectUpdate(({ object })=>object.userData.dk);// 원판: 불투명도 · 깃 수 · 각
  const disc=new T3.MeshBasicNodeMaterial(); disc.name='ruins.disc'; premul(disc);
  disc.outputNode=Fn(()=>{ // 회전 원판: 깃 그림자 줄 · 노란 끝
   const uv=positionGeometry.xz,r=length(uv),th=atan(uv.y,uv.x),x=fract(th.sub(uDk.z).mul(uDk.y).div(6.2832)),st=exp(x.mul(-5)).add(exp(float(1).sub(x).mul(-40)).mul(.5)),w=positionWorld;
   const ok=step(r,1).mul(step(.07,r)),tip=ss(.93,.97,r).mul(ss(1,.98,r)),N0=normalWorldGeometry,N=select(dot(N0,cameraPosition.sub(w)).lessThan(0),N0.negate(),N0);
   const a=max(uDk.x.mul(st.mul(.7).add(.3)).mul(ss(1,.96,r)).mul(ss(.07,.2,r)).mul(r.mul(.4).add(.6)).mul(.6),tip.mul(uDk.x).mul(.45)).mul(ok);
   const c=mix(vec3(.1).mul(ambAt(N).add(USC.mul(max(dot(N,USD),0)).mul(.4))),vec3(.4,.33,.1).mul(ambAt(N).add(USC.mul(.3))),tip.mul(.8));
   return vec4(fogAt(c,w).mul(a),a);
  })();
  const plume=new T3.MeshBasicNodeMaterial(); plume.name='ruins.plume'; premul(plume);
  { const pk=attribute('pk','vec2'),k=pk.x.toInt(),j=pk.y,PP=U.pp.element(k),Q=U.pq.element(k),h=h33(vec3(j,pk.x,3.7)),ph=fract(j.div(Q.y).add(UT.div(Q.z)).add(h.x.mul(.3).div(Q.y)));
   const y=PP.w.mul(pow(ph,.7)),wd=Q.x.mul(pow(ph,.8).mul(1.3).add(.25)),c=PP.xyz.add(vec3(y.mul(.35).mul(ph).add(h.y.sub(.5).mul(wd).mul(.8)),y,h.z.sub(.5).mul(wd).mul(.6).add(y.mul(.12).mul(ph))));
   const sz=Q.x.mul(pow(ph,.7).mul(1.1).add(.45)).mul(h.y.mul(.4).add(.8)),f=normalize(cameraPosition.sub(c)),rr=normalize(cross(vec3(0,1,0),f)),up=cross(f,rr);
   const q0=positionGeometry.xy,an=h.z.mul(6.28).add(UT.mul(.03).mul(h.x.sub(.5))),q=vec2(q0.x.mul(cos(an)).sub(q0.y.mul(sin(an))),q0.x.mul(sin(an)).add(q0.y.mul(cos(an))));
   const live=j.lessThan(Q.y),w=c.add(rr.mul(q.x).add(up.mul(q.y)).mul(sz)),al=ss(0,.05,ph).mul(float(1).sub(ss(.45,1,ph)));
   plume.vertexNode=select(live,cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w,1)),vec4(0,0,2,1));// 상태 없는 퍼프 (인스턴스 번호 + 시간) · 남는 칸은 화면 밖
   const vU=varying(q0,'vRuPu'),vW=varying(w,'vRuPw'),vB=varying(vec4(al,ph,h.x,Q.w),'vRuPb'),vR=varying(rr,'vRuPr'),vUp=varying(up,'vRuPup');
   plume.outputNode=Fn(()=>{ const d=length(vU),n=fbm4(vU.mul(1.6).add(vB.z.mul(17))),a=ss(1,.25,d.add(n.sub(.5).mul(.8))).mul(vB.x).mul(.85).mul(step(d,1));
    const Nn=normalize(vR.mul(vU.x).add(vUp.mul(vU.y)).add(normalize(cameraPosition.sub(vW)).mul(sqrt(max(float(1).sub(d.mul(d)),0)))));
    const sh=mix(float(.035),float(.16),ss(0,.8,vB.y)).mul(n.mul(.5).add(.7)),c0=vec3(sh).mul(ambAt(Nn).mul(1.6).add(USC.mul(max(dot(Nn,USD),0).mul(.75).add(.25)).mul(.55)));
    const fl=ss(vB.w,vB.w.mul(.2),vB.y).mul(step(.001,vB.w)),c=mix(c0,vec3(1,.34,.07).mul(n.mul(1.5).add(1)).mul(float(4).sub(vB.y.mul(3).div(max(vB.w,.01)))),fl);
    return vec4(fogAt(c,vW).mul(a),a); })(); }
  const lamp=k=>{ const m=new T3.MeshBasicNodeMaterial(); m.name='ruins.lamp'+k; m.colorNode=[vec3(3,.1,.05),vec3(.1,2.6,.6),vec3(2,2,1.8),vec3(4,.15,.05).mul(U.blink.mul(3).add(.25))][k]; return m; };// glb 등 빈 노드: 좌 적 · 우 녹 · 백 · 충돌 방지 (깜박)
  /* E2 폐허 키트 재질 (skw/ruins_kit): 정점색 R = 그을음 · G = 종류/15 (0 칠한 외벽 · 1 콘크리트 · 2 실내 · 3 철근 · 4 알루미늄 · 5 유리 · 6 띠 칠 · 7 어둠 · 8 마대 · 9 끈) · B = 조각 난수 · 인스턴스 iext (y 난수 · w 칠 색)
     공용 타일 (concrete · plaster · rock · metal, 세계 좌표 삼면 중 하나) → 세부 (평균 1) · 높이 → 범프 법선 (미분: 텍스처 읽기와 미분은 모두 분기 밖) */
  const kUV=()=>{ const P=positionWorld,N=abs(normalWorldGeometry); return select(N.y.greaterThan(max(N.x,N.z)),P.xz,select(N.x.greaterThan(N.z),P.zy,P.xy)); };// 면 방향 축 투영 (건물은 축 정렬)
  const kDet=(k,uv)=>KT[k].sample(uv).rgb.div(vec3(...KTM[k]));
  const lum=v=>dot(v,vec3(.3,.55,.15));
  /* E9 외벽 다양화 (칸 iext.z 부호, mkKit): fc 정면 칸 (o = 칸 좌표 m) · st 외벽 (BST.t) · fj 층 · bn 이 창이 불탐 · bb 아래 창이 불탐 · bp 기둥 있는 칸 (모서리 깨짐 · 창턱 물때) */
  const e9dec=t=>{ const cz=t.z.round(),fc=step(1023.5,cz),cr=cz.sub(fc.mul(1024)),f8=floor(cr.div(8)),b7=floor(cr.div(128)),b8=floor(cr.div(256));
   return { fc,st: cr.sub(f8.mul(8)),fj: f8.sub(b7.mul(16)),bn: b7.sub(b8.mul(2)).mul(fc),bb: b8.sub(floor(cr.div(512)).mul(2)).mul(fc),bp: floor(cr.div(512)).mul(fc) }; };
  const e9chip=(o,t,bp)=>{ // 기둥 모서리 · 창 둘레 모서리가 깨져 콘크리트가 보임 (모서리까지 거리 < 잡음 폭)
   const dP=max(min(abs(o.x.add(.03)),abs(o.x.sub(.52))),abs(o.z)),dR=max(min(abs(o.y.sub(.92)),abs(o.y.sub(2.3))),abs(o.z)).add(step(o.x,.52).add(step(3.38,o.x)).mul(9));
   const w=nz(vec2(o.y.mul(4.3).add(o.x.mul(3.1)),o.z.mul(5).add(t.y.mul(57)))).pow(3).mul(.085).add(.004); return ss(w.add(.008),w,min(dP,dR)).mul(bp); };
  const e9tile=(q,D,vf)=>{ // 타일 외벽: 1 베이지 벽돌 타일 · 2 붉은 벽돌 타일 (3층까지) · 3 흰 모자이크 (10 cm) — id 타일 번호 · gd 줄눈까지 m
   const ms=D.st.equal(3),tw=select(ms,float(.1),float(.24)),th=select(ms,float(.1),float(.07)),r=floor(q.y.div(th)),xx=q.x.div(tw).add(select(ms,float(0),r.mul(.5)));
   const f=vec2(fract(xx),fract(q.y.div(th))),gd=min(min(f.x,f.x.oneMinus()).mul(tw),min(f.y,f.y.oneMinus()).mul(th));
   return { on: D.fc.mul(vf).mul(select(D.st.equal(1).or(ms).or(D.st.equal(2).and(D.fj.lessThan(2.5))),float(1),float(0))),id: vec2(floor(xx),r),gd }; };
  const kitCol=V=>Fn(()=>{
   const P=positionWorld,o=positionGeometry,c=varying(attribute('color','vec4'),'vRkC'),t=varying(attribute('iext','vec4'),'vRkE'),k=round(c.y.mul(15)).toVar('rkK'),so=c.x;
   const px=length(fwidth(P)).add(1e-4).toVar('rkPx'),Nw=normalWorldGeometry,uv=kUV().toVar('rkUv');
   const tc=kDet('concrete',uv.mul(.55)).toVar('rkTc'),tp=kDet('plaster',uv.mul(.7)).toVar('rkTp'),tr=kDet('rock',uv.mul(1.4)).toVar('rkTr'),tm=kDet('metal',uv.mul(2)).toVar('rkTm');
   const q=vec2(P.x.add(P.z),P.y),n=nz(q.mul(.9)).mul(.5).add(nz(q.mul(3.7)).mul(.3)).add(nz(q.mul(11)).mul(.2).mul(fd(.1,px))).toVar('rkN');
   const al=vec3(.5).toVar('rkAl'),gl=float(.03).toVar('rkGl'),ao=float(1).toVar('rkAo'),mt=float(0).toVar('rkMt'),up=ss(.45,.9,Nw.y);
   const D=e9dec(t),vf=step(abs(Nw.y),.5),sb=round(c.z.mul(10)).toVar('rkSb');
   const dxw=abs(o.x.sub(1.95).add(nz(vec2(o.y.mul(1.7),o.x.mul(.9)).add(t.y.mul(17))).sub(.5).mul(.55))),wy=o.y.mul(.32).add(.7);// E9 불탄 창 위 그을음 기둥: 이 칸 인방 (bn) + 위 칸 창 아래 벽 · 창 (bb), 위로 넓어지며 옅어짐 · 혀 모양
   const plume=max(D.bn.mul(ss(1.9,2.5,o.y)).mul(ss(.95,.4,dxw)),D.bb.mul(ss(2.3,.05,o.y)).mul(ss(wy,wy.mul(.35),dxw))).mul(ss(.25,.65,nz(vec2(o.x.mul(2.3),o.y.mul(.7)).add(t.y.mul(9)))).mul(.55).add(.45)).toVar('rkPl');
   If(k.lessThan(.5).or(k.equal(6).and(sb.lessThan(1.5))),()=>{ // 칠한 외벽 · 띠: 건물 색 4 종 (w) · 회반죽 결 · 물때 · 벗겨짐 → 콘크리트 · 그을음 · 총탄 자국 · 위 면 먼지 · E9: 건물마다 띠 색 · 타일 외벽 · 기둥 색 · 창턱 물때 · 모서리 깨짐 · 그을음 기둥
    const pv=t.w.round(),pc=select(pv.lessThan(-.5),vec3(.6,.58,.54),select(pv.lessThan(.5),vec3(.74,.7,.62),select(pv.lessThan(1.5),vec3(.62,.62,.6),select(pv.lessThan(2.5),vec3(.72,.62,.53),vec3(.56,.6,.63)))));
    const ac=select(pv.lessThan(.5),vec3(.24,.42,.43),select(pv.lessThan(1.5),vec3(.58,.3,.2),select(pv.lessThan(2.5),vec3(.2,.27,.42),vec3(.4,.43,.26))));// st 4 띠 색 (청록 · 테라코타 · 남색 · 올리브)
    const tc6=select(D.st.equal(1),vec3(.4,.31,.24),select(D.st.equal(2),vec3(.82,.8,.76),select(D.st.equal(3),vec3(.36,.44,.52),select(D.st.equal(4),ac,vec3(.8,.79,.75)))));
    const pc4=select(D.st.equal(4).and(o.x.lessThan(.52)).and(o.z.greaterThan(-.25)),pc.mul(vec3(.74,.77,.82)),pc).mul(select(D.st.equal(2),float(1.04),float(1)));// st 4: 기둥만 짙은 칠 (세로 줄)
    al.assign(select(k.equal(6),tc6,pc4.mul(D.fc).add(pc.mul(D.fc.oneMinus()))).mul(mix(vec3(1),tp,.8)).mul(n.mul(.22).add(.87)).mul(t.y.mul(.08).add(.96)));
    If(k.lessThan(.5),()=>{ const T=e9tile(q,D,vf),hv=h21(T.id.add(t.y.mul(7))).toVar('rkTv'),gm=ss(.0048,.0018,T.gd).mul(fd(.011,px)),mis=step(.975,h21(T.id.add(19.1)));// 타일: 장마다 색 · 줄눈 (멀면 평균) · 떨어진 타일 (붙임 모르타르)
     const tcol=select(D.st.equal(1),mix(vec3(.72,.62,.48),vec3(.63,.52,.39),hv),select(D.st.equal(2),mix(vec3(.48,.27,.18),vec3(.39,.21,.15),hv).mul(select(hv.greaterThan(.92),float(.78),float(1))),select(hv.greaterThan(.985),vec3(.55,.62,.7),mix(vec3(.8,.8,.78),vec3(.74,.75,.74),hv))));
     const ta=mix(mix(tcol.mul(mix(vec3(1),tc,.25)),vec3(.52,.5,.47),gm),vec3(.4,.38,.35).mul(tc),mis);
     al.assign(mix(al,ta.mul(n.mul(.12).add(.92)),T.on)); gl.assign(mix(gl,float(.22),T.on.mul(gm.oneMinus()).mul(mis.oneMinus())));
     const sx=min(abs(o.x.sub(.5)),abs(o.x.sub(3.42))),fr=step(-.03,o.z).mul(vf).mul(D.bp);// 창턱 끝 · 창턱 밑 · 띠 밑 빗물 · 그을음 줄
     const sl=ss(.075,0,sx.add(nz(vec2(o.y.mul(3),o.x.mul(40))).mul(.03))).mul(.85).add(ss(.55,.85,nz(vec2(o.x.mul(16).add(t.y.mul(31)),o.y.mul(.7)))).mul(.5)).mul(ss(.12,.88,o.y)).mul(step(o.y,.9));
     const sk=sl.add(ss(.6,.85,nz(vec2(o.x.mul(9).add(t.y.mul(13)),o.y.mul(.6)))).mul(ss(2.25,2.8,o.y)).mul(.6)).mul(fr).clamp(0,1);
     al.assign(mix(al,al.mul(vec3(.5,.47,.43)),sk.mul(.75)));
     const ch=e9chip(o,t,D.bp); al.assign(mix(al,vec3(.43,.41,.38).mul(tc).mul(mix(vec3(1),tr,.5)),ch)); ao.mulAssign(float(1).sub(ch.mul(.3)));
    });
    al.mulAssign(float(1).sub(ss(.4,.9,nz(vec2(q.x.mul(2.1),q.y.mul(.09)))).mul(ss(.2,.9,nz(q.mul(.13)))).mul(.32)));
    const pe=ss(.6,.64,nz(q.mul(.5).add(7)).mul(.6).add(n.mul(.4))); al.assign(mix(al,vec3(.45,.44,.41).mul(tc),pe.mul(.85))); ao.mulAssign(float(1).sub(pe.mul(.15)));
    const sp=ss(.5,.85,nz(vec2(q.x.mul(.11),q.y.mul(.05).sub(.3)).add(t.y.mul(3))).mul(.7).add(nz(q.mul(.4)).mul(.3)));
    al.assign(mix(al,vec3(.035,.03,.028),sp.mul(.88).add(so.mul(.2).mul(nz(q.mul(1.7)))).clamp(0,.92)));
    const cl=floor(q.div(.16)),f=fract(q.div(.16)).sub(.5),pk=step(.94,h21(cl)).mul(step(Nw.y,.5)); al.assign(mix(al,vec3(.2,.19,.17).mul(tc),pk.mul(ss(.22,.05,length(f))).mul(fd(.04,px)))); ao.mulAssign(float(1).sub(pk.mul(ss(.2,.06,length(f))).mul(.5)));
    al.assign(mix(al,vec3(.42,.39,.35).mul(tc),up.mul(.75))); gl.assign(mix(gl.max(.02),float(.02),up));
    al.assign(mix(al,vec3(.032,.028,.025),plume.mul(.93))); gl.assign(mix(gl,float(.02),plume));
   }).ElseIf(k.equal(6),()=>{ // E9 부속 (B = 종류): 2 합판 · 3 빨래 · 4 커튼 · 5 칠한 강철 (방범창 · 난간) · 6 플라스틱 판 · 7 셔터 (골판 · 녹 · 총탄 구멍) · 8 종이
    const hc=h21(floor(P.xz.mul(2.5)).add(floor(P.yy.mul(2.5))).add(t.y.mul(13))),pal=h=>select(h.lessThan(.22),vec3(.82,.8,.76),select(h.lessThan(.36),vec3(.34,.44,.62),select(h.lessThan(.5),vec3(.72,.34,.37),select(h.lessThan(.64),vec3(.78,.67,.3),select(h.lessThan(.8),vec3(.3,.46,.33),vec3(.2,.22,.34))))));
    const dirt=n.mul(.2).add(.85);
    If(sb.lessThan(2.5),()=>{ al.assign(mix(vec3(.45,.38,.29),vec3(.32,.26,.19),nz(vec2(P.x.add(P.z).mul(1.8),P.y.mul(28))))); al.assign(mix(al,vec3(.44,.42,.38),ss(.4,.7,nz(q.mul(1.3))).mul(.45))); gl.assign(.04);
    }).ElseIf(sb.lessThan(3.5),()=>{ al.assign(mix(pal(h21(vec2(floor(o.x.mul(1.7)),t.y.mul(13).add(floor(o.z.mul(3)))))),vec3(.42,.4,.37),.3).mul(nz(o.xy.mul(7).add(o.zz.mul(5))).mul(.22).add(.82))); gl.assign(.02);// 빨래: 조각마다 색 (칸 좌표)
    }).ElseIf(sb.lessThan(4.5),()=>{ al.assign(pal(fract(t.y.mul(3.7))).mul(float(.85).add(sin(o.x.mul(40)).mul(.15))).mul(step(.82,nz(o.xy.mul(25))).mul(.25).add(.9))); al.assign(mix(al,vec3(.06,.05,.045),ss(1.,.3,o.y).mul(.55))); gl.assign(.02);
    }).ElseIf(sb.lessThan(5.5),()=>{ al.assign(select(D.st.equal(1),vec3(.17,.19,.24),select(D.st.equal(3),vec3(.24,.25,.25),select(D.st.equal(2),vec3(.12,.11,.1),vec3(.16,.24,.18)))).mul(tm.mul(.4).add(.6))); al.assign(mix(al,vec3(.27,.13,.07),ss(.55,.78,nz(P.xy.mul(4).add(P.zz.mul(4)))).mul(.75))); gl.assign(.2); mt.assign(.3);
    }).ElseIf(sb.lessThan(6.5),()=>{ al.assign(pal(hc).mul(1.05)); al.assign(mix(al,vec3(.4,.38,.34),up.mul(.6))); gl.assign(.35);
    }).ElseIf(sb.lessThan(7.5),()=>{ const sf=fract(o.y.div(.075)),gv=ss(.16,0,sf).add(ss(.86,1,sf)).mul(fd(.03,px)); al.assign(vec3(.46,.47,.46).mul(tm.mul(.5).add(.5)).mul(ss(.1,.5,sf).mul(.18).add(.82)).mul(float(1).sub(gv.mul(.55)))); ao.mulAssign(float(1).sub(gv.mul(.4)));
     al.assign(mix(al,vec3(.3,.16,.08),ss(.6,.82,nz(vec2(o.x.mul(5),o.y.mul(.5)).add(t.y.mul(11)))).mul(ss(1.2,.1,o.y)).mul(.7)));
     const bc=floor(o.xy.div(.11)),bf=fract(o.xy.div(.11)).sub(.5),bh=step(.975,h21(bc.add(t.y.mul(5)))).mul(step(.8,o.y)).mul(step(o.y,1.9)); al.assign(mix(al,vec3(.015),bh.mul(ss(.18,.1,length(bf))).mul(fd(.03,px))));
     gl.assign(.08); mt.assign(.2);
    }).Else(()=>{ al.assign(vec3(.8,.79,.74).mul(dirt)); gl.assign(.05); });
    al.assign(mix(al,vec3(.035,.03,.027),so.mul(.6).mul(ss(.35,.75,nz(P.xy.mul(1.3).add(P.zz))))));// 그을음 (정점 R)
    al.assign(mix(al,vec3(.032,.028,.025),plume.mul(.85)));
   }).ElseIf(k.equal(1),()=>{ // 깨진 생 콘크리트: 골재 (rock) · 조각마다 밝기 (정점 B) · 몇 조각은 붉은 벽돌 · 먼지 (위 면) · 그을음
    const pv=select(c.z.greaterThan(.05),fract(c.z.add(t.y.mul(.618))),float(.5)); al.assign(vec3(.36,.35,.33).mul(tc).mul(mix(vec3(1),tr,.5)).mul(n.mul(.25).add(.85)).mul(mix(float(.6),float(1.2),pv)));
    al.assign(mix(al,vec3(.3,.13,.08).mul(mix(vec3(1),tr,.4)),step(.9,pv).mul(step(.05,c.z))));// 조각 (B > 0) 만: 조각 · 인스턴스마다 밝기 · 드물게 붉은 벽돌
    al.assign(mix(al,vec3(.04,.036,.032),so.mul(ss(.35,.75,nz(P.xz.mul(1.3).add(P.yy)))).mul(.75)));
    al.assign(mix(al,vec3(.36,.33,.29).mul(tc),up.mul(.4))); gl.assign(.02);
   }).ElseIf(k.equal(2),()=>{ // 실내: 깊을수록 어둡고 그을림 · 바닥 먼지 · 천장
    const dp=o.z.negate().max(0),sx=max(so,D.bn.mul(.95)).mul(.75).add(.25);
    al.assign(mix(vec3(.43,.4,.36),vec3(.07,.06,.05),ss(.4,.75,nz(P.xz.mul(.5).add(P.y))).mul(sx)).mul(mix(vec3(1),tp,.6)).mul(nz(P.xy.mul(3).add(P.zz)).mul(.3).add(.8)));
    al.assign(mix(al,vec3(.33,.31,.28).mul(tc),up.mul(.8))); al.mulAssign(float(1).sub(ss(-.5,-.9,Nw.y).mul(.35)));
    ao.assign(mix(float(.2),float(1),exp(dp.mul(-.45)))); gl.assign(.02);
   }).ElseIf(k.equal(3),()=>{ al.assign(mix(vec3(.2,.09,.045),vec3(.1,.07,.05),nz(P.xy.mul(30).add(P.zz.mul(20)))).mul(tm.mul(.4).add(.6))); gl.assign(.12); mt.assign(.35); // 철근 (녹)
   }).ElseIf(k.equal(4),()=>{ al.assign(vec3(.5,.51,.52).mul(tm).mul(float(1).sub(so.mul(.6)))); al.assign(mix(al,vec3(.4,.38,.34),up.mul(.6))); gl.assign(.35); mt.assign(.55); // 알루미늄 창틀 (흐린 · 먼지)
   }).ElseIf(k.equal(8).or(k.equal(9)),()=>{ // 마대 (삼베 결 · 자루마다 색 · 아래 흙때 · 위 먼지) · 끈
    const tv=kDet('canvas',o.xz.mul(2.2).add(t.y.mul(7))); al.assign(select(k.equal(9),vec3(.25,.22,.16),vec3(.36,.33,.24).mul(mix(vec3(1),tv,.9))).mul(mix(float(.78),float(1.12),t.y)).mul(n.mul(.16).add(.92)));
    al.assign(mix(al,vec3(.16,.14,.11),ss(.0,-.07,o.y).mul(.6))); al.assign(mix(al,vec3(.42,.4,.35),up.mul(.35))); ao.mulAssign(mix(float(.55),float(1),ss(-.08,.02,o.y))); gl.assign(.03);
   }).ElseIf(k.equal(5),()=>{ al.assign(vec3(.02,.022,.025)); gl.assign(mix(float(.95),float(.45),ss(.45,.75,nz(P.xy.mul(2.3).add(P.zz))))); // 유리 (먼지 얼룩)
    If(D.fc.greaterThan(.5).and(o.y.greaterThan(.9)),()=>{ // E9 창마다 (해시): 커튼 · 블라인드 · 하늘 반사 · 금 간 유리
     const ph=h21(vec2(floor(o.x.div(1.43)),t.y.mul(97).add(D.fj.mul(3.1)))),cc=select(fract(ph.mul(7.1)).lessThan(.25),vec3(.55,.48,.36),select(fract(ph.mul(7.1)).lessThan(.5),vec3(.36,.43,.31),select(fract(ph.mul(7.1)).lessThan(.75),vec3(.56,.37,.35),vec3(.33,.39,.5))));
     al.assign(select(ph.lessThan(.3),cc.mul(sin(o.x.mul(38).add(ph.mul(20))).mul(.3).add(.7)).mul(.42),select(ph.lessThan(.45),vec3(.42,.42,.4).mul(step(.45,fract(o.y.mul(16))).mul(.5).add(.5)).mul(step(ph.mul(4).add(.2),o.y.sub(.9))).mul(.7).max(vec3(.02)),select(ph.lessThan(.62),vec3(.1,.11,.125),al))));
     al.assign(mix(al,vec3(.32,.33,.33),crack(o.xy.mul(2.2).add(ph.mul(9)),px).mul(step(.62,ph)).mul(step(ph,.8))));
     al.assign(mix(al,vec3(.03,.028,.025),D.bn.mul(.85)));
    });
   }).ElseIf(k.greaterThan(9.5),()=>{ // E3 불탄 차 · 버스 (skw/wrecks, o = 노드 좌표 m): 10 차체 강판 (R = 열: 남은 도색 → 그을린 물집 → 재 회백 · 녹 · 숯) · 11 맨 강철 · 12 숯 실내 · 13 재 · 14 스프링 철사
    const pr=t.y,mx=o.xz.mul(4.1).add(o.yy.mul(3.3)).add(pr.mul(61)),nb=nz(mx).mul(.5).add(nz(o.xy.mul(12).add(o.zz.mul(9)).add(pr.mul(37))).mul(.32)).add(nz(o.zy.mul(29).add(o.xx.mul(17))).mul(.18)).toVar('rkWn');
    const rust=mix(vec3(.19,.105,.06),vec3(.09,.06,.045),nz(o.zy.mul(7).add(o.xx.mul(5)).add(9))).mul(mix(vec3(1),tm,.5)).toVar('rkWr'),ash=vec3(.36,.35,.335).mul(mix(vec3(1),tr,.6)).toVar('rkWa');
    If(k.equal(10),()=>{
     const b=so.add(nb.sub(.5).mul(.7)).clamp(0,1),pc=select(pr.lessThan(.22),vec3(.62,.62,.6),select(pr.lessThan(.42),vec3(.3,.31,.32),select(pr.lessThan(.6),vec3(.05,.07,.12),select(pr.lessThan(.8),vec3(.24,.06,.05),vec3(.035,.035,.035)))));
     al.assign(mix(pc,vec3(.36,.35,.33),.18).mul(n.mul(.15).add(.92)));// 남은 도색 (흐려짐)
     const rp=nz(vec2(o.z.add(o.x.mul(.73)),o.y.add(o.x.mul(.61))).mul(4.2));// E7: kitNrm 의 울렁임과 같은 무늬 — 골에 그을음 · 마루는 밝게 (흐린 빛에서도 읽힘)
     al.assign(mix(al,vec3(.07,.06,.05).mul(nb.mul(.5).add(.75)),ss(.14,.34,b)));// 물집 · 그을음
     const bl=ss(.5,.7,nz(o.xz.mul(2.2).add(o.yy.mul(1.6)).add(pr.mul(23))).mul(.7).add(up.mul(.25)).add(nb.mul(.15)));// 위 면에 재 회백 반점 (아연 · 하도가 탄 자리)
     al.assign(mix(al,mix(mix(rust,vec3(.045,.038,.033),ss(.48,.72,nb).mul(.72)),ash,bl.mul(.7)),ss(.38,.6,b)));// 녹 갈색 바탕 · 숯 얼룩 · 재 반점
     const vs=ss(.55,.8,nz(vec2(o.z.mul(9).add(o.x.mul(3)),o.y.mul(.8)).add(pr.mul(13)))).mul(ss(.55,.95,o.y)).mul(step(.5,abs(Nw.y).oneMinus()));// 창 위로 번진 그을음 줄
     al.assign(mix(al,vec3(.03,.027,.024),vs.mul(.75).mul(ss(.3,.55,b)))); al.mulAssign(mix(float(.72),float(1.22),rp)); ao.mulAssign(mix(float(.8),float(1),rp));
     const ax=abs(o.x),sd=step(.76,ax).mul(step(.3,o.y)).mul(step(o.y,.97)).mul(step(abs(o.z),2.3)),tp=step(.78,o.y).mul(step(ax,.74));// 문 틈 · 보닛 · 트렁크 선 (승용차)
     const ib=step(.95,c.z),gp=max(max(ln(o.z.sub(.86),.004,px),ln(o.z.add(.05),.004,px)),ln(o.z.add(1.04),.004,px)).mul(sd).add(max(ln(o.z.sub(1.0),.004,px),ln(o.z.add(1.12),.004,px)).mul(tp)).mul(step(abs(o.z),2.3)).mul(ib.oneMinus());// (E7: 버스 옆판 (B .97) 은 뺌)
     const bs=ib.mul(step(1.1,abs(o.x))).mul(step(.45,o.y)).mul(step(o.y,1.31)),bm=max(ln(fract(o.z.add(5.42).div(1.355).add(.5)).sub(.5).mul(1.355),.006,px),ln(o.y.sub(.92),.007,px)).mul(bs);// E7 버스 옆판 이음매 (기둥마다) · 허리 몰딩 선
     al.mulAssign(float(1).sub(gp.add(bm).clamp(0,1).mul(.7))); ao.mulAssign(float(1).sub(gp.add(bm).clamp(0,1).mul(.4)));
     gl.assign(mix(float(.2),float(.02),ss(.25,.5,b))); mt.assign(mix(float(0),float(.12),ss(.5,.8,b)));
    }).ElseIf(k.equal(11).or(k.equal(14)),()=>{ al.assign(mix(rust,vec3(.07,.06,.055),nb.mul(.6)).mul(select(k.equal(14),float(.8),float(1)))); al.assign(mix(al,ash.mul(.8),up.mul(ss(.5,.75,nb)).mul(.6))); gl.assign(.1); mt.assign(.3);
    }).ElseIf(k.equal(12),()=>{ al.assign(vec3(.045,.04,.036).mul(nb.mul(.6).add(.7))); al.assign(mix(al,rust.mul(.7),ss(.6,.8,nb).mul(.5))); al.assign(mix(al,ash.mul(.75),up.mul(ss(.35,.65,nz(o.xz.mul(6).add(pr.mul(5))))).mul(.8))); gl.assign(.02);
    }).ElseIf(k.equal(15),()=>{ const sf=so.add(nb.sub(.5).mul(.5)).clamp(0,1);// E7 녹은 유리 · 길 위 조각: 두꺼운 판 끝처럼 짙은 녹회색 · 그을음 막 (R) · 흰 실투 껍질 · 매끈해서 반짝
     al.assign(mix(vec3(.05,.075,.066),vec3(.15,.18,.165),nb)); al.assign(mix(al,vec3(.028,.026,.024),ss(.5,.85,sf).mul(.8).mul(ss(.15,.3,P.y))));
     al.assign(mix(al,vec3(.38,.44,.41).mul(nb.mul(.5).add(.75)),ss(.15,.06,P.y).mul(.8)));// 길 위 조각: 강화유리 알갱이처럼 밝은 녹백색
     al.assign(mix(al,vec3(.27,.29,.27),ss(.7,.85,nz(o.xz.mul(23).add(o.yy.mul(17)))).mul(.4))); gl.assign(mix(mix(float(.95),float(.62),ss(.06,.15,P.y)),float(.3),ss(.55,.9,sf)));// (차 안 녹은 판은 덜 반짝 — 넓은 판이 해를 통째로 비추면 종이처럼 보임)
    }).Else(()=>{ al.assign(ash.mul(.9).mul(nb.mul(.35).add(.8))); al.assign(mix(al,vec3(.05,.045,.04),step(.72,nz(o.xz.mul(43).add(o.yy.mul(31)))).mul(.6))); gl.assign(0); });// 13 재 (숯 알갱이)
   }).Else(()=>{ al.assign(vec3(.012,.011,.01)); gl.assign(0); });
   ao.mulAssign(mix(float(.6),float(1),ss(0,.9,P.y)));// 지면 접지 AO
   V.al.assign(al); V.gl.assign(gl); V.ao.assign(ao); V.mt.assign(mt);
   return vec4(V.al,1);
  })();
  const kitNrm=Fn(()=>{ // 범프: 높이 (m) = 타일 밝기 · 종류별 세기 → 화면 미분 (Mikkelsen) — 분기 없음
   const c=attribute('color','vec4'),k=round(c.y.mul(15)),uv=kUV();
   const hc=lum(KT.concrete.sample(uv.mul(.55)).rgb),hp=lum(KT.plaster.sample(uv.mul(.7)).rgb),hr=lum(KT.rock.sample(uv.mul(1.4)).rgb);
   const hv=lum(KT.canvas.sample(positionGeometry.xz.mul(2.2)).rgb),hm=lum(KT.metal.sample(uv.mul(2)).rgb);
   const o=positionGeometry,bq=vec2(o.z.add(o.x.mul(.73)),o.y.add(o.x.mul(.61))),oc=nz(bq.mul(4.2)).sub(.5).mul(.034).add(nz(bq.mul(10.5).add(17)).sub(.5).mul(.012)).mul(c.x.mul(.6).add(.4));// E7 열로 늘어난 강판의 울렁임 (oil-canning) · 잔 물결
   const wk=select(k.equal(15),nz(o.xz.mul(25).add(o.yy.mul(19))).mul(.0015),hm.mul(.006).add(hr.mul(.008)).add(select(k.equal(10),oc.add(select(c.z.greaterThan(.95),nz(bq.mul(1.3).add(5)).sub(.5).mul(.035),float(0))),float(0))));// E3: 불탄 강판 = 녹 · 물집 결 · E7: + 울렁임 · 버스 옆판 큰 찌그러짐 · 유리는 매끈
   const te=attribute('iext','vec4'),D=e9dec(te),Nw=normalWorldGeometry,sb=round(c.z.mul(10)),T=e9tile(vec2(positionWorld.x.add(positionWorld.z),positionWorld.y),D,step(abs(Nw.y),.5));// E9: 타일 줄눈 · 깨진 모서리 · 셔터 골 · 합판 결
   const e9=select(k.lessThan(.5),ss(.0048,.0018,T.gd).mul(T.on).mul(-.0025).sub(e9chip(o,te,D.bp).mul(.012)),select(k.equal(6).and(sb.greaterThan(6.5)).and(sb.lessThan(7.5)),sin(o.y.mul(83.8)).mul(.004),select(k.equal(6).and(sb.greaterThan(1.5)).and(sb.lessThan(2.5)),hm.mul(.004),float(0))));
   const h=select(k.equal(8),hv.mul(.02),select(k.equal(1),hc.mul(.02).add(hr.mul(.05)),select(k.lessThan(.5).or(k.equal(6)),hp.mul(.012).add(hc.mul(.006)),select(k.equal(2),hp.mul(.008),select(k.greaterThan(9.5),wk,float(0)))))).add(e9);
   const p=positionView,nv=normalViewGeometry,dpx=p.dFdx(),dpy=p.dFdy(),r1=dpy.cross(nv),r2=nv.cross(dpx),det=dpx.dot(r1),dh=vec2(h.dFdx(),h.dFdy());
   return normalize(det.abs().mul(nv).sub(det.sign().mul(r1.mul(dh.x).add(r2.mul(dh.y)))));
  })();
  const Vk=vars('ruVk'); Vk.mt=float(0).toVar('ruVkMt');
  const kit=new T3.MeshStandardNodeMaterial({ roughness: .9,metalness: 0 }); kit.name='ruins.kit'; kit.colorNode=kitCol(Vk); kit.roughnessNode=rough(Vk.gl); kit.metalnessNode=Vk.mt; kit.aoNode=Vk.ao; kit.normalNode=kitNrm;
  if (TL) { kit.fog=false; kit.outputNode=haze(float(1)); }
  return { city,heli,disc,plume,kit,lamps: [0,1,2,3].map(lamp) };
 };
 const mk3=()=>{ // 그리기 객체: 배치마다 InstancedMesh (같은 build() · rnd() 순서 → 배치 그대로) · 헬기 = 부분마다 Mesh · 로터 원판 2 · 연기 기둥 1
  const M=R3.mats=kit3(),VF=new Float32Array(V),IB=new T3.InterleavedBuffer(VF,10);
  const A={ position: new T3.InterleavedBufferAttribute(IB,3,0),normal: new T3.InterleavedBufferAttribute(IB,3,3),color: new T3.InterleavedBufferAttribute(IB,3,6),mat: new T3.InterleavedBufferAttribute(IB,1,9) };
  const v3=new T3.Vector3(),geo=b=>{ let lo=1e9,hi=-1; for (let i=b.i0; i<b.i0+b.n; i++) { const v=X[i]; if (v<lo) lo=v; if (v>hi) hi=v; }
   const g=new T3.BufferGeometry(); for (const k in A) g.setAttribute(k,A[k]); g.setIndex(new T3.BufferAttribute(Uint32Array.from(X.slice(b.i0,b.i0+b.n)),1));
   const bx=new T3.Box3(),sp=new T3.Sphere(); for (let i=lo; i<=hi; i++) bx.expandByPoint(v3.fromArray(VF,i*10)); bx.getCenter(sp.center); let r=0; for (let i=lo; i<=hi; i++) r=max(r,sp.center.distanceToSquared(v3.fromArray(VF,i*10)));
   sp.radius=sqrt(r)+.01; g.boundingBox=bx; g.boundingSphere=sp; return g; };// 배치의 정점 범위로 경계 (공유 정점 버퍼 전체가 아님)
  const city=R3.city=new T3.Group(); city.name='ruins'; city.matrixAutoUpdate=false; city.visible=false;
  for (const b of B) { if (b.fl&2) continue;
   const g=geo(b),m=new T3.InstancedMesh(g,M.city,b.c),ia=m.instanceMatrix.array,ex=new Float32Array(b.c*4);
   for (let k=0; k<b.c; k++) { const s=(b.f+k)*20; for (let j=0; j<16; j++) ia[k*16+j]=IN[s+j]; for (let j=0; j<4; j++) ex[k*4+j]=IN[s+16+j]; }
   g.setAttribute('iext',new T3.InstancedBufferAttribute(ex,4)); m.computeBoundingSphere(); m.castShadow=!!(b.fl&1); m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='ruins#'+R3.batches.length; b.m3=m; city.add(m); R3.batches.push(b); }
  const heli=R3.heli=new T3.Group(); heli.name='ruins.heli'; heli.matrixAutoUpdate=false; heli.visible=false;
  const proc=R3.proc=new T3.Group(); proc.name='ruins.heli.proc'; proc.matrixAutoUpdate=false; heli.add(proc);
  for (const b of B) { if (!(b.fl&2)) continue; const g=geo(b);
   for (let k=0; k<b.c; k++) { const m=new T3.Mesh(g,M.heli); m.matrixAutoUpdate=false; m.frustumCulled=false; m.castShadow=true; m.receiveShadow=true; m.userData.slot=b.f2+k; m.userData.part=0; m.name='ruins.heli#'+(b.f2+k); proc.add(m); } }
  const dg=new T3.BufferGeometry(); dg.setAttribute('position',new T3.BufferAttribute(new Float32Array([-1,0,-1,1,0,-1,-1,0,1,1,0,1]),3)); dg.setAttribute('normal',new T3.BufferAttribute(new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]),3)); dg.setIndex([0,2,1,1,2,3]);
  for (let k=0; k<2; k++) { const d=new T3.Mesh(dg,M.disc); d.name='ruins.disc'+k; d.matrixAutoUpdate=false; d.frustumCulled=false; d.renderOrder=3; d.visible=false; d.userData.dk=new T3.Vector4(); heli.add(d); R3.disc.push(d); }
  const pg=new T3.InstancedBufferGeometry(),pk=new Float32Array(PLUME.length*NP*2); pg.setAttribute('position',new T3.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),3)); pg.setIndex([0,1,2,2,1,3]);
  for (let k=0; k<PLUME.length; k++) for (let j=0; j<NP; j++) { pk[(k*NP+j)*2]=k; pk[(k*NP+j)*2+1]=j; }
  pg.setAttribute('pk',new T3.InstancedBufferAttribute(pk,2)); pg.instanceCount=PLUME.length*NP;
  const pl=R3.plume=new T3.Mesh(pg,M.plume); pl.name='ruins.plume'; pl.frustumCulled=false; pl.matrixAutoUpdate=false; pl.renderOrder=4; city.add(pl);
  G.scene.add(city,heli);
  G.warm(R3.batches[0].m3); G.warm(proc.children[0]); G.warm(R3.disc[0]); G.warm(pl);// 재질 · 형상 변형 하나씩 (워밍업 zoo)
  R3.ready=1;
 };
 const mkGlb=g=>{ // Mi-8 (A2 common/mi8): body · door · hub · blade×5 · tailrotor 노드 + 등 빈 노드 → 절차 헬기 대신 (모델 공간 = 같은 원점 · +Z 기수)
  if (!g||!g.scene||!R3.ready) return;
  const root=G.assets.clone(MI8); if (!root) return;
  root.name='ruins.mi8'; root.matrixAutoUpdate=false; root.updateMatrixWorld(true);
  const find=n=>{ let o=null; root.traverse(c=>{ if (!o&&c.name===n) o=c; }); return o; },W=new T3.Matrix4(),I=new T3.Matrix4();
  const node=o=>{ if (!o) return null; I.copy(root.matrixWorld).invert(); W.multiplyMatrices(I,o.parent.matrixWorld); const A=W.clone().invert().toArray(),Bm=W.clone().multiply(o.matrix).toArray(); o.matrixAutoUpdate=false; return { o,A,B: Bm }; };// 부모 (모델 공간) → A = 부모⁻¹ · B = 부모 · 노드 바탕 행렬
  const hub=find('hub'),bl=[]; root.traverse(c=>{ if (/^blade/i.test(c.name)&&c.parent&&!/^blade/i.test(c.parent.name)) bl.push(c); }); bl.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  const under=o=>{ for (let p=o.parent; p; p=p.parent) if (p===hub) return 1; return 0; };
  const G3={ root,door: node(find('door')),hub: node(hub),tail: node(find('tailrotor')),blades: bl.map(o=>Object.assign(node(o),{ under: under(o) })) };
  const lg=new T3.SphereGeometry(.07,8,6),lit=[]; root.traverse(c=>{ if (c.isMesh) { c.castShadow=true; c.receiveShadow=true; } else if (c!==root&&!c.children.length&&/light|lamp|nav|beacon|strobe|^lt[_.]/i.test(c.name)) lit.push(c); });
  for (const c of lit) { const n=c.name,k=/beacon|anti|strobe|blink/i.test(n)?3:/left|port|red|[_.]l$/i.test(n)?0:/right|starboard|green|[_.]r$/i.test(n)?1:2,s=new T3.Mesh(lg,R3.mats.lamps[k]); s.name='ruins.mi8.'+n; s.castShadow=false; c.add(s); }
  root.visible=false; R3.heli.add(root); G.warm(root); R3.glb=G3;
 };
 const KITN='skw/ruins_kit',KTN=['concrete','plaster','rock','metal','canvas'];// E2 폐허 키트 · 공용 타일
 /* E9: 칸 인스턴스 행렬 → 건물 · 칸 · 층 (BLD 에서 거꾸로) · 모양 고르기 (고정 해시) · 셰이더 부호 iext.z = 외벽 t + 8·층 + 128 불탄 창 + 256 아래 창이 불탐 + 1024 정면 칸 */
 const TYN={ bay_a: 0,bay_b: 1,bay_c: 2,shop: 3,top_ok: 4,top_broken: 4 },F9=/^(bay_|shop|top_|skirt|litter)/;
 const fl9=(o,rel)=>{ // 양자화 glb 메시 → 노드 좌표 (m) float 형상 (셰이더 o = 칸 좌표 m) — 칸 · 가게 · 꼭대기 · 잔해 띠 · 쓰레기만
  const s=o.geometry,q=new T3.BufferGeometry(); for (const k of ['position','normal','color']) { const a=s.attributes[k]; if (!a) continue; const f=new Float32Array(a.count*a.itemSize); for (let i=0; i<a.count; i++) for (let c=0; c<a.itemSize; c++) f[i*a.itemSize+c]=a.getComponent(i,c); q.setAttribute(k,new T3.BufferAttribute(f,a.itemSize)); }
  if (s.index) q.setIndex(s.index); q.applyMatrix4(rel); return q; };
 const bayOf=(src,i)=>{ const x=src[i*16+12],y=src[i*16+13],z=src[i*16+14];
  for (let bi=0; bi<BLD.length; bi++) { const b=BLD[bi]; if (abs(abs(x)-20)>.01||(x>0)!==(b.s>0)) continue; const u=(z-b.z)/BW,ii=b.s>0?u:b.n-u; if (ii<-.01||ii>b.n-.99) continue; return { bi,i: Math.round(ii),j: Math.round((y-FY)/SH) }; }
  return null; };
 const pickV=(ty,m,e)=>{ const st=BST[m.bi],h=hh(m.bi,m.i,m.j);
  if (ty===0) return m.j>=2&&hh(m.bi,m.i,7)<st.bal?'bay_d':m.j<=2&&h<st.gr?'bay_e':e[1]>=.42?'bay_a':'bay_a2';
  if (ty===1) return h<.5?'bay_f':'bay_b';
  if (ty===3) { if (m.bi===IC.b&&m.i===IC.i) return 'shop'; const r=hh(m.bi,m.i,3); return r<st.sh?'shop2':r<st.sh+st.gl?'shop3':'shop'; }
  return null; };
 const kitMeta=()=>{ const T=new Map(),K=(bi,i,j)=>bi*4096+i*64+j,all=new Map();
  for (const b of R3.batches) { if (!b.k) continue; const n0=typeof b.k==='string'?b.k:b.k[0][0],ty=TYN[n0]; if (ty==null) continue;
   const src=b.m3.instanceMatrix.array,ex=b.m3.geometry.attributes.iext.array,a=[];
   for (let i=0; i<b.c; i++) { const m=bayOf(src,i); if (m) { m.ty=ty; m.w=ex[i*4+3]; m.v=pickV(ty,m,ex.subarray(i*4,i*4+4)); if (ty<4) T.set(K(m.bi,m.i,m.j),m); } a.push(m); }
   all.set(b,a); }
  const burnt=m=>m&&(m.ty===2||m.ty===1&&hh(m.bi,m.i,m.j+.5)<.65||m.v==='bay_a2'&&hh(m.bi,m.i,m.j+.25)<.3||m.ty===3&&m.v!=='shop2'&&hh(m.bi,m.i,.75)<.35)?1:0;
  for (const a of all.values()) for (const m of a) if (m) m.code=BST[m.bi].t+8*min(m.j,15)+128*burnt(m)+256*burnt(T.get(K(m.bi,m.i,m.j-1)))+1024;
  return { all,T,K }; };
 const mkKit=g=>{ // E2 폐허 키트: 태그 붙은 배치 (.k = 노드 | [[노드, iext 조건 (iext, E9 칸 정보)], …]) → 노드 메시의 InstancedMesh (같은 인스턴스 행렬 · iext 그대로, E9: z = 셰이더 부호) · 절차 배치는 숨김 · 없는 노드면 그 배치는 절차 그대로
  if (!g||!g.scene||!R3.ready||!R3.mats||!R3.mats.kit) return;
  g.scene.updateMatrixWorld(true);
  const I=new T3.Matrix4(),W=new T3.Matrix4(),mat=R3.mats.kit,MT=kitMeta(); let nk=0,wm=0;
  for (const b of R3.batches) { if (!b.k) continue;
   const parts=typeof b.k==='string'?[[b.k,null]]:b.k; if (!parts.every(([n])=>g.nodes.get(n))) continue;
   const src=b.m3.instanceMatrix.array,ex=b.m3.geometry.attributes.iext.array,made=[],mt=MT.all.get(b);
   for (const [nn,pick] of parts) { const nd=g.nodes.get(nn),ids=[]; for (let i=0; i<b.c; i++) if (!pick||pick(ex.subarray(i*4,i*4+4),mt&&mt[i])) ids.push(i); if (!ids.length) continue;
    I.copy(nd.matrixWorld).invert(); const ms=[]; nd.traverse(o=>{ if (o.isMesh&&o.geometry) ms.push(o); });
    for (const o of ms) { let rel=new T3.Matrix4().multiplyMatrices(I,o.matrixWorld),gg=new T3.BufferGeometry(); const ea=new Float32Array(ids.length*4);
     if (F9.test(nn)) { gg=fl9(o,rel); rel=new T3.Matrix4(); } else { for (const a in o.geometry.attributes) gg.setAttribute(a,o.geometry.attributes[a]); gg.setIndex(o.geometry.index); }
     ids.forEach((i,j)=>{ for (let q=0; q<4; q++) ea[j*4+q]=ex[i*4+q]; if (mt&&mt[i]) ea[j*4+2]=mt[i].code; }); gg.setAttribute('iext',new T3.InstancedBufferAttribute(ea,4));
     const m=new T3.InstancedMesh(gg,mat,ids.length),ia=m.instanceMatrix.array; ids.forEach((i,j)=>W.fromArray(src,i*16).multiply(rel).toArray(ia,j*16));
     m.castShadow=!!(b.fl&1); m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='ruins.kit.'+nn; m.computeBoundingSphere(); R3.city.add(m); made.push({ m,n: ids.length });
     if (!wm) { wm=1; G.warm(m); } } }
   b.m3.visible=false; b.kit=made; nk++; }
  if (nk) kitExtra(g,MT,mat);
  R3.kit=nk; if (nk&&G.Q) RU.onQ(G.Q);
 };
 const kitExtra=(g,MT,mat)=>{ // E9: 외벽 아래 잔해 띠 (skirt: 위층이 부서진 칸 · 건물 끝) · 연석 / 가게 앞 쓰레기 (litter) — 고정 해시 자리 · 충돌 없음 (낮음) · 절차 판에는 없음
  const out=R3.x9=[],put=(nn,L,shadow)=>{ const nd=g.nodes.get(nn); if (!nd||!L.length) return; const I=new T3.Matrix4().copy(nd.matrixWorld).invert(),W=new T3.Matrix4(),ms=[]; nd.traverse(o=>{ if (o.isMesh&&o.geometry) ms.push(o); });
   for (const o of ms) { const gg=fl9(o,new T3.Matrix4().multiplyMatrices(I,o.matrixWorld)),rel=new T3.Matrix4(),ea=new Float32Array(L.length*4);
    const m=new T3.InstancedMesh(gg,mat,L.length),ia=m.instanceMatrix.array; L.forEach((q,j)=>{ W.fromArray(q[0]).multiply(rel).toArray(ia,j*16); ea.set(q[1],j*4); });
    gg.setAttribute('iext',new T3.InstancedBufferAttribute(ea,4)); m.castShadow=shadow; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='ruins.kit.'+nn; m.computeBoundingSphere(); R3.city.add(m); out.push(m); } };
  const SK=[],LT=[];
  BLD.forEach((b,bi)=>{ const s=b.s,x0=s*20,yaw=-s*PI/2,cf=i=>b.cf?b.cf[i]:b.f,st=BST[bi];
   const at=(i,d=0)=>[x0+s*d,FY,s>0?b.z+i*BW:b.z+(b.n-i)*BW];
   for (let i=0; i<b.n; i++) { if (cf(i)<b.f) continue;// 무너진 칸은 이미 잔해 더미
    let dm=0; for (let j=1; j<4; j++) { const m=MT.T.get(MT.K(bi,i,j)); if (m&&m.ty>0) dm++; }
    const w=(MT.T.get(MT.K(bi,i,1))||{ w: 0 }).w,ed=i===0||i===b.n-1;
    if (dm&&hh(bi,i,21)<.8||ed&&hh(bi,i,22)<b.dm*1.4) SK.push([trsS(at(i+(hh(bi,i,23)-.5)*.25),yaw,.95+.2*hh(bi,i,24),.6+.25*dm+.3*hh(bi,i,25),.75+.4*hh(bi,i,26)),[1,hh(bi,i,27),st.t,w]]);
    else if (hh(bi,i,28)<.35) LT.push([M4.trs(V3.add(at(i+.5,-.9),[0,.0,0]),yaw+hh(bi,i,29)*.6-.3),[1,hh(bi,i,30),st.t,w]]);
   } });
  for (const s of [1,-1]) for (let z=-58; z<74; z+=4.2) { const r=hh(s,z,31); if (r>.6) continue; const side=hh(s,z,32)<.5,x=s*(side?13.55+.35*hh(s,z,33):12.35-.3*hh(s,z,33));
   LT.push([M4.trs([x,side?FY:0,z+hh(s,z,34)*2],hh(s,z,35)*6.28),[1,hh(s,z,36),0,floor(hh(s,z,37)*4)]]); }
  put('skirt',SK,true); put('litter',LT,false);
 };
 const WRN='skw/wrecks';// E3 불탄 차 · 버스
 const mkWreck=g=>{ // E3 (skw/wrecks): 불탄 차 + 실내 · 밑바닥 (cabin) + 앞좌석 2 + 바퀴 테 · 서스펜션 4 · 버스 + 테 4 (×1.45) + 2인 좌석 줄 — 절차 차 · 버스 배치의 인스턴스 행렬 · iext 그대로 (위치 · 방위 · 충돌 상자 그대로), 절차 배치는 숨김 · 없으면 절차 그대로
  // E7: 차마다 WRV (차체 a · b · c + 자세: 뒤집힘 · 옆 / 앞 주저앉음 — 차 좌표 행렬을 인스턴스 행렬 뒤에 곱함) · 녹은 유리 (바로 선 차) · 길 위 유리 조각 (기울기 없이 길 높이)
  if (!g||!g.nodes||!R3.ready||!R3.mats||!R3.mats.kit||R3.wreck) return;
  const cb=R3.batches.find(b=>b.wr===1),bb=R3.batches.find(b=>b.wr===2); if (!cb||!bb||!['car_a','car_b','car_c','cabin','glass','shards','bus','rim','susp','seat','bseat'].every(n=>g.nodes.get(n))) return;
  g.scene.updateMatrixWorld(true);
  const IV=new T3.Matrix4(),R=new T3.Matrix4(),W=new T3.Matrix4(),mat=R3.mats.kit,made=new Map();
  const fgeo=nd=>{ // 노드 메시 → 노드 좌표 (m) 의 float 형상 하나 (glb 는 양자화 · 셰이더 o = 차 좌표)
   IV.copy(nd.matrixWorld).invert(); let o=null; nd.traverse(c=>{ if (!o&&c.isMesh&&c.geometry) o=c; }); if (!o) return null;
   const s=o.geometry,q=new T3.BufferGeometry(); for (const k of ['position','normal','color']) { const a=s.attributes[k]; if (!a) continue; const f=new Float32Array(a.count*a.itemSize); for (let i=0; i<a.count; i++) for (let c=0; c<a.itemSize; c++) f[i*a.itemSize+c]=a.getComponent(i,c); q.setAttribute(k,new T3.BufferAttribute(f,a.itemSize)); }
   if (s.index) q.setIndex(s.index); q.applyMatrix4(R.multiplyMatrices(IV,o.matrixWorld)); return q; };
  const LM=(p,yaw=0,s=1)=>new T3.Matrix4().fromArray(M4.trs(p,yaw,0,0,s));
  const put=(name,b,pairs,shadow,tag)=>{ const q=fgeo(g.nodes.get(name)); if (!q||!pairs.length) return; const n=pairs.length,ex=new Float32Array(n*4),src=b.m3.instanceMatrix.array,sx=b.m3.geometry.attributes.iext.array;// pairs = [인스턴스 번호, 차 좌표 행렬 (없으면 null = 길 높이 · 기울기 없음)]
   const m=new T3.InstancedMesh(q,mat,n),ia=m.instanceMatrix.array; let j=0;
   for (const [i,lm] of pairs) { (lm?W.fromArray(src,i*16).multiply(lm):W.fromArray(M4.trs([CARS[i][0],-.05,CARS[i][1]],CARS[i][2],0,0,1))).toArray(ia,j*16); for (let c=0; c<4; c++) ex[j*4+c]=sx[i*4+c]; j++; }
   q.setAttribute('iext',new T3.InstancedBufferAttribute(ex,4)); m.castShadow=shadow; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='ruins.wreck.'+name+(tag||''); m.computeBoundingSphere(); R3.city.add(m);
   const k=made.get(b)||[]; k.push({ m,n }); made.set(b,k); G.warm(m); };
  const I4=()=>new T3.Matrix4(),PO=[I4(),I4().makeRotationZ(PI).setPosition(0,1.31,0),I4().makeRotationZ(.105).setPosition(0,-.105,0),
   I4().makeTranslation(0,.25,-1.33).multiply(I4().makeRotationX(.053)).multiply(I4().makeTranslation(0,-.25,1.33))];// 자세 (차 좌표): 바로 · 뒤집힘 (y → 1.31 − y, 찌그러진 지붕이 길에) · 오른쪽 문턱이 길에 (6°) · 앞바퀴 축이 14 cm 내려앉음
  const cars=[...Array(cb.c).keys()],pose=i=>PO[(WRV[i]||[0,0])[1]],body=i=>(WRV[i]||[0])[0],on=(i,lm)=>[i,pose(i).clone().multiply(lm)];
  const wl=[[.73,.25,1.33,0],[.73,.25,-1.33,0],[-.73,.25,1.33,PI],[-.73,.25,-1.33,PI]],wheel=k=>LM(wl[k].slice(0,3),wl[k][3]);// 왼쪽 (+x) 테는 그대로 · 오른쪽은 180° (바깥을 봄)
  ['car_a','car_b','car_c'].forEach((n,v)=>put(n,cb,cars.filter(i=>body(i)===v).map(i=>[i,pose(i)]),true));
  put('cabin',cb,cars.map(i=>[i,pose(i)]),false); put('seat',cb,cars.flatMap(i=>[on(i,LM([.38,.36,.12])),on(i,LM([-.38,.36,.12]))]),false);
  put('glass',cb,cars.filter(i=>WRV[i]&&WRV[i][1]!==1).map(i=>[i,pose(i)]),false); put('shards',cb,cars.map(i=>[i,null]),false);
  const P=WRV.map(w=>w[1]); // 바퀴: 앞 주저앉음 = 앞 테는 길에 그대로 (차체만 내려앉아 휠 하우스에 묻힘) · 옆 주저앉음 = 오른쪽 테 빠짐 (서스펜션만 휠 하우스에 매달림)
  put('rim',cb,cars.flatMap(i=>[0,1,2,3].filter(k=>!(P[i]===2&&k>1)).map(k=>P[i]===3&&!(k&1)?[i,wheel(k)]:on(i,wheel(k)))),true);
  put('susp',cb,cars.flatMap(i=>[0,1,2,3].map(k=>P[i]===3&&!(k&1)?[i,wheel(k)]:on(i,wheel(k)))),false);
  const bus=[...Array(bb.c).keys()],bw=(x,y,z,s)=>[LM([x,y,z],0,s),LM([x,y,-z],0,s),LM([-x,y,z],PI,s),LM([-x,y,-z],PI,s)];
  put('bus',bb,bus.map(i=>[i,I4()]),true); for (const n of ['rim','susp']) put(n,bb,bus.flatMap(i=>bw(1.05,.31,3.5,1.45).map(m=>[i,m])),n==='rim','.bus');
  const rows=[]; for (let r=0; r<8; r++) for (const x of [.68,-.68]) if (!(x<0&&r>6)) rows.push(LM([x,.52,-4.3+r*1.02]));// 버스 2인 좌석 (앞문 자리 비움)
  put('bseat',bb,bus.flatMap(i=>rows.map(m=>[i,m])),false,'.bus');
  for (const [b,k] of made) { b.m3.visible=false; b.kit=k; }
  R3.wreck=1; U3.wr.value=1; if (G.Q) RU.onQ(G.Q);
 };
 const putN=(n,R)=>{ if (!n) return; n.o.matrix.fromArray(M4.mul(n.A,M4.mul(R,n.B))); n.o.matrixWorldNeedsUpdate=true; };
 const glbPose=()=>{ // glb 노드: 문 −Z 1.45 · 허브/깃 HUB 축 회전 · 꼬리 로터 TR 축 · 빠르면 깃 숨김 (원판)
  const g=R3.glb,bv=1-sm(.5,.8,H.rs); g.root.matrix.fromArray(H.M); g.root.matrixWorldNeedsUpdate=true;
  putN(g.door,M4.trs([0,0,-1.45*H.door],0));
  const rh=M4.mul(M4.trs(HUB,H.ang),M4.trs([-HUB[0],-HUB[1],-HUB[2]],0)); putN(g.hub,rh);
  for (const b of g.blades) { if (!b.under) putN(b,rh); b.o.visible=bv>=.02; }
  if (g.tail) { putN(g.tail,M4.mul(M4.trs(TR,0,H.tang),M4.trs([-TR[0],-TR[1],-TR[2]],0))); g.tail.o.visible=bv>=.02; }
 };
 const sync3=()=>{ // prepare: CPU 상태 → Three (새 객체 없음 · 렌더러 호출 없음)
  if (!R3.ready) return;
  const ex=RU.ext,ho=!RU.on&&!!(ex&&ex.heli),hv=!!RU.on||ho;
  R3.city.visible=!!RU.on; R3.heli.visible=hv&&!!H.vis;
  if (!hv) return;
  const U=U3; U.rs.value=H.rs; U.door.value=H.door; U.blink.value=UB[4]; U.cut.value=UB[6]; U.air.value=1-UB[5]; U.hk.value.set(UB[8],RU.on?UB[9]:1e3,UB[10],UB[11]);
  const c=G.cam&&G.cam.pos||[0,0,0],cd=hypot(c[0]-H.pos[0],c[1]-H.pos[1]-2,c[2]-H.pos[2]),ug=R3.useGlb=R3.glb&&!(ex&&cd<9)?1:0;// 밖에서 보면 glb · ext 로 헬기 안 (문 뚫기 필요) 이면 절차
  R3.proc.visible=!ug; if (R3.glb) R3.glb.root.visible=!!ug;
  if (ug) glbPose(); else for (const m of R3.proc.children) { const s=m.userData.slot*20; m.matrix.fromArray(HBUF,s); m.userData.part=HBUF[s+16]; m.visible=HBUF[s+15]!==0; m.matrixWorldNeedsUpdate=true; }
  for (let k=0; k<2; k++) { const d=R3.disc[k]; d.matrix.fromArray(DBUF,k*20); d.userData.dk.set(DBUF[k*20+16],DBUF[k*20+17],DBUF[k*20+18],0); d.visible=DBUF[16]>.002; d.matrixWorldNeedsUpdate=true; }
  if (RU.on) for (let k=0; k<PLUME.length; k++) { U.pp.array[k].fromArray(PB,k*4); U.pq.array[k].fromArray(PB,24+k*4); }
 };
 const FONT='"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","NanumGothic",sans-serif';
 let acx=null;// 아틀라스 캔버스 (로고가 늦게 풀리면 칸 10 · 11 만 다시 그림)
 const atlas=()=>{ // 1024×1536 : 간판 10 종 (512×128, 2 열 × 5 행 — 일반 상호, 실존 상표 없음) + 칸 10 아이스크림 띠 (6 행 왼쪽) + 칸 11 로고 배지 256² (512,640) · E9: 칸 12 · 14 · 15 2층 띠 · 칸 20~27 세로 간판 (128×512 at y 1024)
  const cv=document.createElement('canvas'); cv.width=1024; cv.height=1536; const x=acx=cv.getContext('2d');
  const BG=['#1d4f9c','#2f8a3c','#d8d2c0','#b22a22','#e2b51c','#f4f4f0','#25255a','#2a7fae','#1f6d3a','#c4501c'],FG=['#fff','#fff','#c12','#fff','#222','#1d4f9c','#f6d36a','#fff','#fff','#fff'];
  SIGN.forEach((t,k)=>{ const ox=(k%2)*512,oy=floor(k/2)*128;
   x.fillStyle=BG[k]; x.fillRect(ox,oy,512,128); x.strokeStyle='#0005'; x.lineWidth=8; x.strokeRect(ox+4,oy+4,504,120);
   x.fillStyle=FG[k]; x.textAlign='center'; x.textBaseline='middle'; x.font='bold 74px '+FONT;
   x.fillText(t,ox+256,oy+68,470); });
  icCells(x,null);
  SG2.forEach(([k,t,bg,fg])=>{ const ox=(k%2)*512,oy=floor(k/2)*128;
   x.fillStyle=bg; x.fillRect(ox,oy,512,128); x.strokeStyle='#0006'; x.lineWidth=10; x.strokeRect(ox+5,oy+5,502,118);
   x.fillStyle=fg; x.textAlign='center'; x.textBaseline='middle'; x.font='bold 70px '+FONT; x.fillText(t,ox+256,oy+68,470); });
  const VB=['#c8201c','#f4f2ea','#1f5d2e','#3b2a7a','#e7c21c','#1d4f9c','#f4f2ea','#a8301e'],VF=['#fff','#c8201c','#fff','#ffe04a','#222','#fff','#1d8a3c','#fff'];
  SGV.forEach((t,k)=>{ const ox=k*128,oy=1024,ch=[...t],n=ch.length,step=min(150,440/n);
   x.fillStyle=VB[k]; x.fillRect(ox,oy,128,512); x.strokeStyle='#0006'; x.lineWidth=8; x.strokeRect(ox+4,oy+4,120,504);
   x.fillStyle=VF[k]; x.textAlign='center'; x.textBaseline='middle'; x.font='bold '+min(104,step*.9|0)+'px '+FONT;
   ch.forEach((c,i)=>x.fillText(c,ox+64,oy+256+(i-(n-1)/2)*step,112)); });
  return cv;
 };
 const badge=(x,X,Y,w,h,im)=>{ // 로고 배지 (im 없으면 대신: 분홍 원 + 글자)
  if (im) { x.drawImage(im,X,Y,w,h); return; }
  const cx=X+w/2,cy=Y+h/2; x.fillStyle='#fff'; x.beginPath(); x.ellipse(cx,cy,w/2,h/2,0,0,2*PI); x.fill();
  x.fillStyle='#e8679a'; x.beginPath(); x.ellipse(cx,cy,w*.44,h*.44,0,0,2*PI); x.fill();
  x.fillStyle='#fff'; x.textAlign='center'; x.textBaseline='middle'; x.font='bold '+(h*.2|0)+'px '+FONT; x.fillText('아이스크림',cx,cy+h*.02,w*.78);
 };
 const icCells=(x,im)=>{ // 칸 10: 크림 띠 · 위아래 분홍 줄 · 왼쪽 배지 (띠가 가로로 1.18 배 늘어나 보이므로 95×112 로 그려 둥글게) · 분홍 '아이스크림' / 칸 11: 배지만
  const oy=640;
  x.fillStyle='#fdf3e7'; x.fillRect(0,oy,512,128); x.fillStyle='#e8679a'; x.fillRect(0,oy+6,512,9); x.fillRect(0,oy+113,512,9);
  x.strokeStyle='#0004'; x.lineWidth=8; x.strokeRect(4,oy+4,504,120);
  badge(x,16,oy+8,95,112,im);
  x.fillStyle='#e0507f'; x.textAlign='center'; x.textBaseline='middle'; x.font='bold 76px '+FONT; x.fillText('아이스크림',316,oy+68,370);
  x.fillStyle='#fdf3e7'; x.fillRect(512,oy,256,256); badge(x,512,oy,256,256,im);
 };
  /* 헬기 상태 · 경로 (S.heli 0..1): 먼 하늘 → 대로 위 접근 → 감속·기수 들기 → 제자리 회전 → 착지 */
 const HP=[[-190,200,574],[-95,128,294],[-14,58,114],[0,22,30],[0,8.5,5],[0,4.2,.1],[0,0,0]],HS=[0,.2,.42,.62,.78,.9,1];
 const HT=HP.map((p,i)=>{ if (i==HP.length-1) return [0,-12,0]; const a=HP[max(i-1,0)],b=HP[i+1],ds=HS[i+1]-HS[max(i-1,0)]; return V3.mul(V3.sub(b,a),1/ds); });
 const path=s=>{
  s=cl(s,0,1); let i=0; while (i<HS.length-2&&s>HS[i+1]) i++;
  const h=HS[i+1]-HS[i],t=(s-HS[i])/h,t2=t*t,t3=t2*t,a=2*t3-3*t2+1,b=t3-2*t2+t,c=-2*t3+3*t2,d=t3-t2,P0=HP[i],P1=HP[i+1],M0=HT[i],M1=HT[i+1];
  return [0,1,2].map(k=>a*P0[k]+b*h*M0[k]+c*P1[k]+d*h*M1[k]+LZ[k]);
 };
 const wrapA=a=>atan2(sin(a),cos(a));
 const H={ vis: 0,pos: [0,0,0],yaw: 0,pitch: 0,roll: 0,M: M4.ident(),ang: 0,tang: 0,rs: 1,land: 0,dust: 0,was: 0,door: 0 };
 RU.heliPos=()=>H.pos.slice();
 RU.heliM=()=>H.M;
 const poseHeli=(dt)=>{
  const ex=RU.ext,ep=ex&&ex.pose;
  if (ep) poseExt(ep); else poseRU(); const p=H.pos;
  // 로터: 속도 완만히 추종, 각 적분
  H.rs+=(cl(+S.rotor,0,1.2)-H.rs)*min(1,dt*.5); H.ang+=dt*20.5*H.rs; H.tang+=dt*105*H.rs;
  H.door+=(cl(+S.door||0,0,1)-H.door)*min(1,dt*2.5);
  H.vis=1;
  const M=H.M,put=(k,m)=>HBUF.set(m,k*20),hub=M4.mul(M,M4.trs(HUB,H.ang));
  put(0,M); HBUF[16]=0;
  put(1,M4.mul(M,M4.trs([0,0,-1.45*H.door],0))); HBUF[36]=1;
  put(2,hub);
  const bv=1-sm(.5,.8,H.rs);
  for (let k=0; k<5; k++) { const m=M4.mul(M,M4.trs(HUB,H.ang+k*2*PI/5)); if (bv<.02) m.fill(0); put(3+k,m); }
  const tm=M4.mul(M,M4.trs(TR,0,H.tang)); if (bv<.02) tm.fill(0); put(8,tm);
  for (let k=1; k<9; k++) HBUF[k*20+16]=k==1?1:2;
  UB[1]=H.rs; UB[2]=H.door; UB[8]=p[0]; UB[10]=p[2]; UB[11]=H.yaw;
  // 회전 원판: 메인 · 꼬리
  const da=sm(.3,.75,H.rs);
  DBUF.set(M4.mul(M,M4.trs(HUB,H.ang,0,0,10.65)),0); DBUF[16]=da*.8; DBUF[17]=5; DBUF[18]=H.ang;
  DBUF.set(M4.mul(M,M4.trs(TR,0,0,PI/2,1.95)),20); DBUF[36]=da*.7; DBUF[37]=3; DBUF[38]=H.tang;
  // 하강 기류 먼지 (ext.dust 가 있으면 그 땅, 없으면 폐허 땅 — 헬기만 그릴 때는 없음)
  const df=ex&&ex.dust?ex.dust:RU.on?terr:null,gy=df?+df(p[0],p[2])||0:0,alt=p[1]-gy; UB[9]=alt; const k=df?(1-sm(3,24,alt))*sm(.35,.8,H.rs)*(H.land?max(.3,exp(-(G.time-H.land)*.15)):1):0;
  if (G.fx&&k>0) {
   H.dust+=dt*k*[5,10,16][G.Q.level];
   while (H.dust>1) { H.dust--; const a=rnd()*6.283,r=3+rnd()*7,v=5+rnd()*6;
    G.fx.burst('smoke',[p[0]+cos(a)*r,gy+.6,p[2]+sin(a)*r],{ size: .22+rnd()*.25,vel: [cos(a)*v,.8+rnd(),sin(a)*v] }); }
  }
 };
 const poseExt=ep=>{ // 스토리 5: 자세를 그대로 (반동 · 흔들림 없음)
  const q=ep.p||[0,0,0],p=[+q[0]||0,+q[1]||0,+q[2]||0];
  H.yaw=+ep.yaw||0; H.pitch=+ep.pitch||0; H.roll=+ep.roll||0; H.land=0;
  H.pos=p; H.M=M4.trs(p,H.yaw,H.pitch,H.roll,1);
  HB.on=RU.on&&p[1]-terr(p[0],p[2])<.3?1:0; HB.x=p[0]; HB.z=p[2]; HB.yaw=H.yaw;
 };
 const poseRU=()=>{
  const s=cl(+S.heli||0,0,1),p=path(s),e=.004,pa=path(s-e),pb=path(s+e),T=22;
  const vx=pb[0]-pa[0],vz=pb[2]-pa[2],sp=hypot(vx,vz)/(2*e)/T;
  const yv=hypot(vx,vz)>1e-4?atan2(vx,vz):PI,pa2=path(s-2*e),pb2=path(s+2*e),y1=atan2(pa[0]-pa2[0],pa[2]-pa2[2]),y2=atan2(pb2[0]-pb[0],pb2[2]-pb[2]);
  const ys=PI-(PI-HY)*sm(.78,.93,s),wy=sm(.5,.7,s);
  H.yaw=wrapA(yv+wrapA(ys-yv)*wy);
  const yr=wrapA(y2-y1)/(3*e)/T;
  H.roll=cl(-atan2(yr*sp,9.8),-.45,.45)*(1-sm(.55,.7,s));
  H.pitch=-.09*(1-sm(.45,.6,s))+.2*sm(.55,.68,s)*(1-sm(.72,.86,s))+.03*sm(.86,.95,s)*(1-sm(.96,1,s));
  // 착지: 서스펜션 반동 · 제자리 비행 흔들림
  if (s>=.999) { if (!H.land) H.land=G.time; } else H.land=0;
  const tl=H.land?G.time-H.land:0,bo=H.land?-.1*exp(-tl*3.2)*sin(tl*9):0,hv=(sm(.7,.8,s)*(1-sm(.95,1,s)))*S.rotor;
  const tt=G.time;
  p[0]+=hv*.25*sin(tt*.7); p[1]+=hv*.18*sin(tt*1.1+1)+bo; p[2]+=hv*.2*sin(tt*.53+2);
  H.roll+=hv*.025*sin(tt*.9); H.pitch+=hv*.015*sin(tt*.77+1)+(H.land?.012*exp(-tl*3)*sin(tl*8+1):0);
  H.pos=p; H.M=M4.trs(p,H.yaw,H.pitch,H.roll,1);
  HB.on=s>.97?1:0; HB.x=p[0]; HB.z=p[2]; HB.yaw=H.yaw;
 };
  /* 불 · 연기 (불탄 버스·차·건물) */
 const FIRES=[[30,5,-42,.5],[-24,7,22,.6]];
 let smk=0,was=0;
 const heliOnly=()=>!!(RU.ext&&RU.ext.heli);
 RU.ENV={ sunEl: 8,sunAz: 32,cloud: .85,haze: .8,fogDen: 1/1100,cloudBase: 900,cloudTop: 2600,indoor: 0,exposure: 1.15 };
 G.register('ruins',{
  init() {
   try { build(); const h0=B.length; buildHeli(); let k=0; for (let i=h0; i<B.length; i++) { B[i].f2=k; k+=B[i].c; } } catch (e) { G.err('ruins build '+(e.stack||e)); }
   if (T3&&G.scene) {
    try { const cv=atlas(),tx=R3.atlas=new T3.CanvasTexture(cv); tx.flipY=false; tx.colorSpace=T3.SRGBColorSpace; tx.generateMipmaps=false; tx.minFilter=tx.magFilter=T3.LinearFilter; tx.name='ruins.signs'; } catch (e) { G.err('ruins atlas '+e); }
    const cx=acx; acx=null;// 캔버스는 로고를 기다리는 동안만 잡아 둠
    if (G.logo&&G.logo.bara&&G.logo.bara.src&&cx&&R3.atlas) try { // 아이스크림 가게 로고: 풀리면 칸 10 · 11 만 다시 그려 올림
     const im=new Image(),tx=R3.atlas; im.onload=()=>{ try { icCells(cx,im); tx.needsUpdate=true; } catch (e) { G.err('ruins logo '+e); } };
     im.src=G.logo.bara.src;
    } catch (e) { G.err('ruins logo '+e); }
    try { mk3(); } catch (e) { G.err('[3D] ruins '+(e.stack||e)); }
    if (R3.ready&&G.assets&&G.assets.has&&G.assets.has(KITN)) try { G.assets.load([KITN]).then(r=>{ try { mkKit(r&&r[0]); } catch (e) { G.err('[3D] ruins kit '+(e.stack||e)); } }); } catch (e) { G.err('[3D] ruins kit '+e); }// E2 폐허 키트 (없으면 절차 그대로)
    if (R3.ready&&G.assets&&G.assets.has&&G.assets.has(WRN)) try { G.assets.load([WRN]).then(r=>{ try { mkWreck(r&&r[0]); } catch (e) { G.err('[3D] ruins wrecks '+(e.stack||e)); } }); } catch (e) { G.err('[3D] ruins wrecks '+e); }// E3 불탄 차 · 버스 (없으면 절차 그대로)
    if (R3.ready&&R3.tex&&G.assets&&G.assets.load) try { G.assets.load(KTN.map(k=>'common/'+k+'_c')).then(r=>{ (r||[]).forEach((t,i)=>{ if (t&&t.isTexture) R3.tex[KTN[i]].value=t; }); }); } catch (e) { G.err('[3D] ruins tex '+e); }// 공용 타일 (없으면 평균색 자리표시)
    if (R3.ready&&G.assets&&G.assets.has&&G.assets.has(MI8)) { R3.glbWant=1; try { G.assets.load([MI8]).then(r=>{ try { mkGlb(r&&r[0]); } catch (e) { G.err('[3D] ruins mi8 '+(e.stack||e)); } }); } catch (e) { G.err('[3D] ruins mi8 '+e); } }// 없으면 절차 헬기 그대로
   }
   V=X=IN=0;
  },
  onQuality(Q) { RU.onQ(Q); },
  update(dt) {
   const ex=RU.ext,ho=!RU.on&&!!(ex&&ex.heli);
   if (!RU.on&&!ho) { was=0; return; }
   try {
    UB[5]=ho?1:0; UB[6]=ex?1:0;
    if (ho) { if (was!==2) { was=2; H.rs=cl(+S.rotor,0,1.2); H.door=cl(+S.door||0,0,1); } const t=G.time; UB[0]=t; UB[3]=G.Q.level; UB[4]=(t*1.1%1)<.12?1:0; poseHeli(dt); return; } // 헬기만: 환경·불·연기 없음 (처음 한 번 로터·문 상태를 맞춤)
    if (was!==1) { was=1; G.setEnv(RU.ENV); H.rs=cl(+S.rotor,0,1.2); H.door=cl(+S.door||0,0,1); }
    const t=G.time; UB[0]=t; UB[3]=G.Q.level; UB[4]=(t*1.1%1)<.12?1:0;
    poseHeli(dt);
    PLUME.forEach((q,k)=>{ PB.set(q.slice(0,4),k*4); PB.set([q[4],min(q[5],[q[5]*.45,q[5]*.7,q[5]][G.Q.level]|0),q[6],q[7]],24+k*4); });
    // 불: fx 궤적 (fx 의 넓은 점광은 빼고 작은 점광 하나)
    if (G.fx) {
     const n0=G.lights.length;
     for (const f of FIRES) G.fx.trail([f[0],f[1],f[2]],[0,1,0],'fire',dt*.22*f[3]);
     G.lights.length=n0;
     G.addLight([-9.6,2.5,57],[1,.45,.15],5+2*sin(t*13)+sin(t*29),24,dt*1.5);
     if ((smk-=dt)<=0) { smk=[1.4,.8,.5][G.Q.level]; const k=floor(rnd()*4),f=[[-14,1,30],[22,1.5,24],[-17,.5,-6],[8,3,-12]][k]; G.fx.burst('smoke',f,{ size: .35,vel: [.6,1,.2] }); }
    }
   } catch (e) { G.err('[ruins] '+(e.stack||e)); }
  },
  prepare() {
   const ex=RU.ext;
   if ((RU.on||ex&&ex.heli)&&ex&&ex.pose) try { poseHeli(0); } catch (e) { G.err('[ruins] ext '+e); } // 같은 프레임 이야기 쪽 자세로 다시 (헬기 안 카메라와 어긋나지 않게)
   try { sync3(); } catch (e) { G.err('[3D] ruins '+(e.stack||e)); }
  }
 },'story');
}
