'use strict';
/* VILLAGE — 스토리 2 북한 협동농장 마을 (늦가을 아침). 월드 공간, 광장 중심 = 원점, 지면 ≈ 0 */
{
 const VL=G.village={ on: false,K: null,S: { doors: [],fire: 0 } },S=VL.S;
 const { sin,cos,abs,hypot,PI,min,max,atan2,sqrt,floor }=Math,L=G.lerp,cl=G.clamp,sm=(a,b,x)=>{ x=cl((x-a)/(b-a),0,1); return x*x*(3-2*x); };
 const rnd=G.rng(23);
  /* 지형: 평평한 광장·마당 → 남쪽 논·밭 → 계단식 구릉 → 먼 산 */
 const terr=(x,z)=>{
  const r=hypot(x,z),a=atan2(x,z),so=max(0,-z/(r+1e-3));
  let h=.1*sin(x*.21+.5)*sin(z*.17)+.06*sin(x*.53+z*.31);
  h+=sm(40,160,r)*(-.5+1.2*sin(x*.013+z*.009));
  const h0=L(70,260,so),hl=sm(h0,h0+380,r)*(26+16*sin(a*3+1)+9*sin(a*7+r*.01)),tr=2.2;
  const q=hl/tr,f=q-floor(q);h+=L(hl,(floor(q)+sm(.75,1,f))*tr,sm(h0+380,h0,r)*.85);
  h+=sm(500,2400,r)*(170+120*sin(a*4+1.3)+70*sin(a*9+.4)+40*sin(a*17))*(1+.5*sin(r*.004+a*2));
  return h;
 };
  /* 집 배치: 광장을 둘러싼 9채 + 관리위원회 건물 */
 const FY=.32,HW=4.2,HD=2.6,WH=2.62;
 const HA=[35,62,118,146,214,242,270,298,326],HR=[21.5,21,21,22,22,21.4,20.5,21,22];
 const H=[];
 const mkH=(a,R,s,yj)=>{ const x=sin(a)*R,z=cos(a)*R,yaw=atan2(-x,-z)+yj; H.push({ c: [x,terr(x,z),z],yaw,s,cs: cos(yaw),sn: sin(yaw) }); };
 HA.forEach((d,i)=>mkH(d*PI/180+(rnd()-.5)*.05,HR[i],1,(rnd()-.5)*.14));
 mkH(0,26,1.3,0); // 관리위원회 (목록 밖, 문 고정)
 const NH=HA.length;
 const hw=(h,p)=>[h.c[0]+(p[0]*h.cs+p[2]*h.sn)*h.s,h.c[1]+p[1]*h.s,h.c[2]+(-p[0]*h.sn+p[2]*h.cs)*h.s]; // 집 → 월드
 const hl=(h,x,z)=>{ const dx=x-h.c[0],dz=z-h.c[2]; return [(dx*h.cs-dz*h.sn)/h.s,(dx*h.sn+dz*h.cs)/h.s]; }; // 월드 → 집 (x,z)
 const gy=(x,z,y=0)=>[x,terr(x,z)+y,z];
 const WALL=[17.2,0,-PI/2];// 처형 벽 (x,z,yaw): 면이 −X(광장) 쪽
 const yawTo=(a,b)=>atan2(b[0]-a[0],b[2]-a[2]);
 const OFF=gy(0,11.5),ST=gy(-11,-2.2),KO=gy(-10.2,-1.1);
 VL.K={
  start: [...ST,yawTo(ST,OFF)],ko: [...KO,yawTo(KO,OFF)],officer: [...OFF,PI],
  wall: [...gy(16.35,0),-PI/2],line: [...gy(10.35,0),PI/2],
  houses: H.slice(0,NH).map(h=>({ door: hw(h,[.6,FY,HD]),yaw: h.yaw,inside: hw(h,[.3,FY,.6]),rooms: [[.3,FY,.6],[-2.8,FY,.2],[3,FY,-1.6]].map(p=>hw(h,p)),hide: [...hw(h,[3.65,FY,-2.1]),h.yaw] })),
  A: 7,B: 6,
  crowd: [],guards: [[-6.6,6,PI/2],[6.6,6,-PI/2],[-6.2,2,PI/2],[6.2,2,-PI/2],[-2.6,12.6,PI],[2.6,12.6,PI],[13.4,-4.5,-PI/2],[13.4,4.5,-PI/2]].map(([x,z,y])=>[...gy(x,z),y]),
  fires: []
 };
 for (const z of [4,5.6]) for (let i=0; i<6; i++) VL.K.crowd.push([...gy(-4+i*1.6+(z>5?.8:0)-.4,z),0]);
  /* 1.06 (WP-C · 스토리 2 확장): 수색 자리 8곳 (집 공간 [서는 곳 x,z · 볼 곳 x,y,z · 실내?]) · 관리위원회(H[9]) 문 · 수색 자리 — 기존 NH 고리는 그대로 (critique #8) */
 const SPOT=[['wardrobe',[-.55,-1.4],[-.55,1.2,-2.2],1],['bedding',[-3.4,-1.3],[-3.55,.45,-2.05],1],['chest',[-2.2,-1.4],[-2.2,.6,-2.2],1],['stove',[3.3,1.1],[3.4,.8,1.95],1],
  ['jar',[2.5,1.4],[2.55,.5,2.1],1],['sacks',[2.6,-1.0],[2.8,.55,-1.9],1],['woodpile',[-5.4,.8],[-4.7,.7,0],0],['terrace',[5.5,1.0],[5.3,.45,.8],0]];
 const SVIA={bedding:[[-.9,.65],[-2.1,.65]],chest:[[-.9,.65],[-2.1,.65]],sacks:[[2.7,-.2]],woodpile:[[.6,4.1],[-5.4,4.1]],terrace:[[.6,4.1],[5.6,4.1]]};// 집 가운데(실내) · 문 앞(실외)에서 가는 길
 const hp=(h,io,x,z)=>{ if (io) return hw(h,[x,FY,z]); const q=hw(h,[x,0,z]); return gy(q[0],q[2]); };// 실내 = 마루 높이 · 실외 = 지면
 const spots=(h,inOnly)=>SPOT.filter(s=>!inOnly||s[3]).map(([k,p,f,io])=>({ k,p: hp(h,io,p[0],p[1]),f: hw(h,f),io,via: (SVIA[k]||[]).map(q=>hp(h,io,q[0],q[1])) }));
 VL.K.houses.forEach((K,i)=>{ K.spots=spots(H[i]); });
 { const h=H[NH]; VL.K.office={ door: hw(h,[.6,FY,HD]),yaw: h.yaw,inside: hw(h,[.3,FY,.6]),rooms: [[.3,FY,.6],[-2.8,FY,.2],[3,FY,-1.6]].map(p=>hw(h,p)),hide: [...hw(h,[3.65,FY,-2.1]),h.yaw],spots: spots(h,1) }; }
 S.office=0;
 const FL=[[-1.1,3.75,0],[1.3,3.75,0]];
 H.forEach((h,k)=>FL.forEach(p=>VL.K.fires.push(hw(h,p))));
 for (let i=0; i<NH; i++) S.doors[i]=0;
  /* 충돌 상자 (집 공간 [x0,x1,z0,z1,y0,y1]) */
 const HB=[[-4.33,.15,2.47,2.73,0,WH],[1.05,4.33,2.47,2.73,0,WH],[-4.33,4.33,-2.73,-2.47,0,WH],[-4.33,-4.07,-2.73,2.73,0,WH],[4.07,4.33,-2.73,2.73,0,WH],
  [-1.53,-1.27,-2.6,.2,0,2.4],[-1.53,-1.27,1.1,2.6,0,2.4],[1.67,1.93,-2.6,-.6,0,2.4],[1.8,2.3,-.73,-.47,0,2.4],[3.1,4.2,-.73,-.47,0,2.4],
  [-1.3,.2,-2.47,-1.96,0,2.2],[2.7,4.1,1.4,2.45,0,.9],[.25,.95,-.05,.65,0,.62],[2.35,3.3,-2.4,-1.4,0,1.3],[3.45,4.1,-1.35,-.75,0,.9],[-2.6,-1.8,-2.47,-1.95,0,.8],
  [-4.85,-4.33,-1.6,1.6,0,1.3],[-4.95,4.95,-3.35,3.35,2.62,3.7]];
 const DB=[.15,1.05,2.47,2.73,0,2.2];
 const ROUND=[],RECT=[]; // 원 [x,z,r], 월드 상자 [cx,cz,yaw,hx,hz,h]
 const pushBox=(p,r,b)=>{ // 2D 상자 밀어내기 (p=[x,z])
  const cx=cl(p[0],b[0],b[1]),cz=cl(p[1],b[2],b[3]),dx=p[0]-cx,dz=p[1]-cz,d=hypot(dx,dz);
  if (d>=r) return;
  if (d>1e-6) { p[0]=cx+dx/d*r; p[1]=cz+dz/d*r; }
  else { const a=[p[0]-b[0],b[1]-p[0],p[1]-b[2],b[3]-p[1]],k=a.indexOf(min(...a)); p[k>>1]+=(k&1?1:-1)*(a[k]+r); }
 };
 VL.inside=p=>{ for (let i=0; i<NH; i++) { const q=hl(H[i],p[0],p[2]); if (abs(q[0])<HW-.13&&abs(q[1])<HD-.13) return i; } return -1; };
 VL.inOffice=p=>{ const q=hl(H[NH],p[0],p[2]); return abs(q[0])<HW-.13&&abs(q[1])<HD-.13; };// 1.06: 관리위원회 안 (inside() 는 그대로 집 0~8만)
 const shut=i=>!(i<NH?S.doors[i]:i===NH&&S.office);// 문이 닫혀 있음 (관리위원회 = S.office · 1.06)
 VL.ground=(x,z)=>terr(x,z);
 VL.collide=(p,r=.3)=>{
  let x=p[0],z=p[2],y=terr(x,z);
  for (let i=0; i<H.length; i++) {
   const h=H[i],dx=x-h.c[0],dz=z-h.c[2]; if (dx*dx+dz*dz>(8*h.s)**2) continue;
   const q=hl(h,x,z),rr=r/h.s;
   for (let k=0; k<HB.length-1; k++) pushBox(q,rr,HB[k]);
   if (shut(i)) pushBox(q,rr,DB);
   x=h.c[0]+(q[0]*h.cs+q[1]*h.sn)*h.s; z=h.c[2]+(-q[0]*h.sn+q[1]*h.cs)*h.s;
   if (abs(q[0])<HW&&abs(q[1])<HD) y=h.c[1]+FY*h.s; else if (abs(q[0])<4.45&&abs(q[1])<3.3) y=max(y,h.c[1]+.28*h.s*sm(3.3,2.85,abs(q[1]))*sm(4.45,4.3,abs(q[0])));
  }
  for (const b of RECT) {
   const c=cos(b[2]),s=sin(b[2]),dx=x-b[0],dz=z-b[1],q=[dx*c-dz*s,dx*s+dz*c];
   if (abs(q[0])>b[3]+r+1||abs(q[1])>b[4]+r+1) continue;
   pushBox(q,r,[-b[3],b[3],-b[4],b[4]]); x=b[0]+q[0]*c+q[1]*s; z=b[1]-q[0]*s+q[1]*c;
  }
  for (const c of ROUND) { const dx=x-c[0],dz=z-c[1],d=hypot(dx,dz),m=c[2]+r; if (d<m&&d>1e-6) { x=c[0]+dx/d*m; z=c[1]+dz/d*m; } }
  return [x,y,z];
 };
 const slab=(o,d,b,t)=>{ // 광선-상자 [x0,x1,y0,y1,z0,z1] (축 순서 x,y,z)
  let s0=0,s1=t;
  for (let i=0; i<3&&s0<=s1; i++) { const v=1/(d[i]||1e-9),e=(b[i*2]-o[i])*v,f=(b[i*2+1]-o[i])*v; s0=max(s0,min(e,f)); s1=min(s1,max(e,f)); }
  return s0<=s1&&s0>1e-4?s0:t;
 };
 VL.ray=(o,d,mx=200)=>{
  let t=mx;
  for (let i=0; i<H.length; i++) {
   const h=H[i],q=hl(h,o[0],o[2]),e=[(d[0]*h.cs-d[2]*h.sn)/h.s,d[1]/h.s,(d[0]*h.sn+d[2]*h.cs)/h.s],O=[q[0],(o[1]-h.c[1])/h.s,q[1]];
   const bx=b=>{ t=min(t,slab(O,e,[b[0],b[1],b[4],b[5],b[2],b[3]],t)); };
   HB.forEach(bx); if (shut(i)) bx(DB);
  }
  for (const b of RECT) {
   const c=cos(b[2]),s=sin(b[2]),dx=o[0]-b[0],dz=o[2]-b[1];
   t=min(t,slab([dx*c-dz*s,o[1]-terr(b[0],b[1]),dx*s+dz*c],[d[0]*c-d[2]*s,d[1],d[0]*s+d[2]*c],[-b[3],b[3],0,b[5],-b[4],b[4]],t));
  }
  // 지면: 거친 행진 + 이분법
  let s=0,prev=o[1]-terr(o[0],o[2]);
  if (prev>0) for (let k=0; k<400&&s<t; k++) {
   const st=max(.25,prev*.5),n=s+st,y=o[1]+d[1]*n-terr(o[0]+d[0]*n,o[2]+d[2]*n);
   if (y<0) { let a=s,b=n; for (let j=0; j<8; j++) { const m=(a+b)/2; (o[1]+d[1]*m-terr(o[0]+d[0]*m,o[2]+d[2]*m)<0)?b=m:a=m; } t=min(t,a); break; }
   s=n; prev=y;
  }
  return t;
 };
  /* 문 부수기 애니메이션 */
 const DA=new Float32Array(16),DT=new Float32Array(16).fill(-1);
 VL.breakDoor=i=>{
  if (!(i>=0&&i<NH)) return; const K=VL.K.houses[i]; S.doors[i]=1; DT[i]=0;
  try {
   const p=V3.add(K.door,[0,1.1,0]);
   G.fx&&(G.fx.burst('hit',p,{ size: .35 }),G.fx.burst('smoke',p,{ size: .18,vel: [0,.3,0] }));
   G.sfx&&G.sfx.play&&(G.sfx.play('crash',{ pos: p,gain: .55,rate: 2.2 }),G.sfx.play('gun',{ pos: p,gain: .5,rate: .45 }));
  } catch (e) { G.err('village.breakDoor '+e); }
 };
 VL.breakOffice=()=>{ // 1.06: 관리위원회 문 (스토리 2 확장 — 집 목록 밖이라 따로)
  S.office=1; DT[NH]=0;
  try {
   const p=V3.add(VL.K.office.door,[0,1.3,0]);
   G.fx&&(G.fx.burst('hit',p,{ size: .35 }),G.fx.burst('smoke',p,{ size: .18,vel: [0,.3,0] }));
   G.sfx&&G.sfx.play&&(G.sfx.play('crash',{ pos: p,gain: .55,rate: 2.2 }),G.sfx.play('gun',{ pos: p,gain: .5,rate: .45 }));
  } catch (e) { G.err('village.breakOffice '+e); }
 };
  /* 형상: 정점 10 float (위치·법선·색·재질) / 인스턴스 20 float (행렬·부분·난수·집 번호·w) */
 let V=[],X=[],IN=[]; const B=[];
 const surf=(nu,nv,f,c,m,fl)=>{
  const b=V.length/10,e=.002,g=t=>cl(t,.004,.996);
  for (let j=0; j<=nv; j++) for (let i=0; i<=nu; i++) {
   const u=i/nu,v=j/nv,p=f(u,v),n=V3.norm(V3.cross(V3.sub(f(g(u)+e,g(v)),f(g(u)-e,g(v))),V3.sub(f(g(u),g(v)+e),f(g(u),g(v)-e))));
   V.push(...p,...(fl?V3.mul(n,-1):n),...(c.call?c(p,u,v):c),m);
   if (i<nu&&j<nv) { const q=b+j*(nu+1)+i,r=q+nu+1; X.push(q,r,q+1,q+1,r,r+1); }
  }
 };
 const sp=(t,e)=>Math.sign(t)*abs(t)**(2/e);
 // 초타원체 (e 클수록 모서리가 각진 둥근 상자)
 const pill=(c,h,e,col,m,w,nu=12,nv=8)=>surf(nu,nv,(u,v)=>{
  const a=u*2*PI,b=(v-.5)*PI,k=sp(cos(b),e),p=[c[0]+h[0]*k*sp(cos(a),e),c[1]+h[1]*sp(sin(b),e),c[2]+h[2]*k*sp(sin(a),e)];
  return w?w(p):p;
 },col,m,1);
 const blk=(x0,x1,y0,y1,z0,z1,col,m,w,e=22)=>pill([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2],e,col,m,w,20,12);
 // 회전체: prof(v) → [반지름, 높이]
 const lathe=(c,prof,col,m,nu=16,nv=12,w)=>surf(nu,nv,(u,v)=>{ const [r,y]=prof(v),a=u*2*PI,p=[c[0]+r*cos(a),c[1]+y,c[2]+r*sin(a)]; return w?w(p):p; },col,m,1);
 const tube=(f,r,c,m,n=6,nv=5)=>surf(n,nv,(u,v)=>{ const t=V3.norm(V3.sub(f(v+.01),f(v-.01))),a=V3.norm(V3.cross(t,abs(t[1])>.9?[1,0,0]:[0,1,0])),b=V3.cross(t,a),k=u*2*PI,rr=r.call?r(v):r; return V3.add(f(v),V3.add(V3.mul(a,rr*cos(k)),V3.mul(b,rr*sin(k)))); },c,m);
 const ins=(p,yaw=0,part=0,flag=0,w=0,s=1,pitch=0,roll=0)=>[...M4.trs(p,yaw,pitch,roll,s),part,rnd(),flag,w];
 const bat=(fn,I,fl=1)=>{ const i0=X.length; fn(); const b={ i0,n: X.length-i0,f: IN.length/20,c: I.length,fl }; for (const q of I) IN.push(...q); B.push(b); return b; };
 const wob=(k=.015)=>p=>{ p[0]+=k*sin(p[1]*3.1+p[2]*2.3); p[2]+=k*sin(p[1]*2.7+p[0]*1.9); return p; };
 // 색
 const PL=[.78,.75,.68],WD=[.2,.14,.09],ST2=[.42,.4,.37],JAR=[.32,.17,.08],IRON=[.07,.065,.06];
 const RX=4.95,RZ=3.35,ry=(x,z)=>{ const a=abs(z)/RZ,b=max(0,(abs(x)-1.6)/(RX-1.6)),q=(a**8+b**8)**.125; return 2.42+(1-q)*1.33-.1*cos(x/RX*PI/2)*(1-q)+.13*q**7-.05*sin(abs(x)/RX*PI)*q**4; };
 const build=()=>{
    /* 집 본체 (10 인스턴스): 기단·벽·창·문틀·지붕·실내 */
  const HI=H.map((h,k)=>ins(h.c,h.yaw,1,k,0,h.s));
  bat(()=>{
   pill([0,.13,.05],[4.5,.16,2.95],8,ST2,4,wob(.03),20,10); // 기단 돌
   pill([.6,.08,3.2],[.5,.1,.3],4,ST2,4); // 디딤돌
   const fw=(x0,x1,y0,y1)=>blk(x0,x1,y0,y1,HD-.13,HD+.13,PL,1,wob());
   const bw=(x0,x1,y0,y1)=>blk(x0,x1,y0,y1,-HD-.13,-HD+.13,PL,1,wob());
   // 앞벽: 창1 [-3.2,-2.4] 문 [.15,1.05] 창2 [2.2,3]
   fw(-4.33,-3.15,.2,WH); fw(-2.45,.2,.2,WH); fw(1.0,2.25,.2,WH); fw(2.95,4.33,.2,WH);
   for (const [a,b] of [[-3.2,-2.4],[2.2,3]]) { fw(a-.05,b+.05,.2,1.12); fw(a-.05,b+.05,1.78,WH); }
   fw(.1,1.1,2.13,WH);
   // 뒷벽: 창3 [-.6,.2] 창4 [-3.1,-2.4]
   bw(-4.33,-3.05,.2,WH); bw(-2.45,-.55,.2,WH); bw(.15,4.33,.2,WH);
   for (const [a,b] of [[-.6,.2],[-3.1,-2.4]]) { bw(a-.05,b+.05,.2,1.22); bw(a-.05,b+.05,1.8,WH); }
   for (const s of [1,-1]) blk(s*HW-.13,s*HW+.13,.2,WH,-HD-.1,HD+.1,PL,1,wob());
   // 내벽
   const iw=(x0,x1,z0,z1,y0=.3,y1=2.42)=>blk(x0,x1,y0,y1,z0,z1,PL,1);
   iw(-1.53,-1.27,-2.5,.2); iw(-1.53,-1.27,1.1,2.5); iw(-1.53,-1.27,.15,1.15,2.1);
   iw(1.67,1.93,-2.5,-.6); iw(1.8,2.3,-.73,-.47); iw(3.1,4.1,-.73,-.47); iw(2.25,3.15,-.73,-.47,2.02);
   // 바닥 · 천장 · 서까래
   surf(16,10,(u,v)=>[L(-4.1,4.1,u),FY,L(2.5,-2.5,v)],[.62,.44,.17],5);
   surf(8,6,(u,v)=>[L(-4.1,4.1,u),2.4,L(-2.5,2.5,v)],[.55,.5,.42],1);
   for (const z of [-1.3,0,1.3]) tube(v=>[L(-4.1,4.1,v),2.34,z+.02*sin(v*9)],.065,WD,2,6,6);
   // 들보 · 기둥 (짙은 나무)
   for (const s of [1,-1]) {
    tube(v=>[L(-4.45,4.45,v),2.6-.03*sin(v*PI),s*(HD+.16)],.1,WD,2,6,8);
    tube(v=>[s*(HW+.16),2.6,L(-2.85,2.85,v)],.1,WD,2,6,6);
    for (const z of [1,-1]) blk(s*HW-.17,s*HW+.17,.2,2.6,z*HD-.17,z*HD+.17,WD,2,wob(.01),6);
   }
   for (const x of [.1,1.1]) blk(x-.07,x+.07,.25,2.2,HD+.02,HD+.2,WD,2,0,6);
   blk(.02,1.18,2.12,2.28,HD+.02,HD+.21,WD,2,0,6);
   // 창: 틀 + 창호지
   const win=(a,b,y0,y1,z)=>{
    const s=Math.sign(z);
    blk(a-.08,b+.08,y0-.08,y0+.02,z-.15,z+.2*s+.02,WD,2,0,6); blk(a-.08,b+.08,y1-.02,y1+.07,z-.15,z+.15,WD,2,0,6);
    for (const x of [a,b]) blk(x-.05,x+.05,y0,y1,z-.15,z+.15,WD,2,0,6);
    surf(1,1,(u,v)=>[L(a,b,u),L(y0,y1,v),z],[.8,.77,.68],7);
   };
   win(-3.2,-2.4,1.12,1.78,HD); win(2.2,3,1.12,1.78,HD); win(-.6,.2,1.22,1.8,-HD); win(-3.1,-2.4,1.22,1.8,-HD);
   // 우진각 지붕: 위·아래 면 + 테두리 (처짐·처마 들림)
   const rp=(u,v,d)=>{ const x=L(-RX,RX,u),z=L(-RZ,RZ,v); return [x,ry(x,z)-d,z]; };
   surf(36,20,(u,v)=>rp(u,v,0),[.35,.35,.34],3);
   surf(18,10,(u,v)=>rp(u,v,.13),[.3,.24,.18],2,1);
   const per=u=>{ const t=u*4%4,k=t|0,f=t-k; return [[L(-RX,RX,f),RZ],[RX,L(RZ,-RZ,f)],[L(RX,-RX,f),-RZ],[-RX,L(-RZ,RZ,f)]][k]; };
   surf(64,1,(u,v)=>{ const [x,z]=per(u); return [x,ry(x,z)-.13*v,z]; },[.28,.27,.26],3);
   // 용마루
   tube(v=>{ const x=L(-1.75,1.75,v); return [x,ry(x,0)+.04,0]; },.1,[.3,.3,.3],3,8,8);
   // 서까래 끝 (처마 아래)
   for (let x=-4.4; x<4.5; x+=.55) for (const s of [1,-1]) pill([x,ry(x,s*2.95)-.17,s*2.95],[.05,.05,.4],3,WD,2,0,6,4);
   // 굴뚝 (옆, 흙벽돌)
   lathe([HW+.6,0,-1.6],v=>[.2-.04*v+.03*(v>.95),v*3.6],[.38,.3,.24],4,10,4);
   // 장작 더미 (왼쪽 벽)
   for (let j=0; j<4; j++) for (let i=0; i<11; i++) pill([-HW-.38+(j%2)*.02,.25+j*.16+(i%2)*.02,-1.45+i*.29+(j%2)*.1],[.32,.075,.075],2.4,[.36,.27,.18],9,0,8,5);
   /* 실내 가구 */
   blk(-1.3,.2,FY,2.2,-2.47,-1.97,[.3,.11,.05],2,0,8); // 장롱
   for (const x of [-1.0,-.55,-.1]) pill([x+.15,1.35,-1.95],[.03,.02,.02],2,[.6,.45,.2],12,0,6,4);
   const bed=[[.62,.06,.08],[.12,.22,.45],[.75,.7,.55]];
   for (const [x,c] of [[-.9,bed[0]],[-.2,bed[1]]]) pill([x,2.28,-2.22],[.32,.075,.18],3,c,13,0,10,6); // 장롱 위 이불
   // 초상 액자 2 (빈/추상)
   for (const z of [-1.55,-.85]) { blk(-1.29,-1.25,1.45,2.0,z-.22,z+.22,[.55,.42,.16],12,0,8); blk(-1.25,-1.24,1.5,1.95,z-.17,z+.17,[.6,.63,.66],15,0,8); }
   // 앉은뱅이 상
   lathe([.6,FY,.3],v=>[v<.5?.42:.42-.02*(v-.5),.27+.04*v],[.3,.15,.07],2,20,3);
   for (let k=0; k<4; k++) { const a=k*PI/2+PI/4; pill([.6+cos(a)*.3,FY+.13,.3+sin(a)*.3],[.025,.14,.025],3,[.28,.14,.06],2,0,6,4); }
   // 부뚜막 + 무쇠솥 + 물독
   pill([3.4,.6,1.95],[.72,.3,.52],6,[.45,.36,.28],4,wob(.02),16,10);
   lathe([3.4,.82,1.95],v=>[.38*sin(v*PI*.5+.1),.25*(1-v)],IRON,12,20,8);
   lathe([3.4,1.07,1.95],v=>[.04,v*.06],IRON,12,8,2);
   lathe([2.55,FY,2.1],v=>{ const k=sin(v*PI); return [.08+.24*k**.7+.03*(v>.9),v*.62]; },JAR,11,16,10);
   // 광: 자루 · 독 · 상자
   for (const [x,y,z,s] of [[2.6,.55,-2.15,1],[2.65,.55,-1.65,1],[3.05,.52,-2.05,.95],[2.85,.95,-1.9,.9],[3.1,.5,-1.6,.9]]) pill([x,y,z],[.24*s,.24*s,.3*s],3,[.55,.48,.36],13,p=>{ p[1]+=.03*sin(p[0]*17+p[2]*13); return p; },12,8);
   blk(3,3.35,FY,1.2,-1.35,-.95,[.32,.24,.16],2,0,6);
   for (const [x,z,s] of [[3.75,-1.05,1],[3.85,-.85,.7]]) lathe([x,FY,z],v=>{ const k=sin(v*PI); return [(.1+.22*k**.7)*s,v*.7*s]; },JAR,11,14,8);
   // 작은 방: 개킨 이불 · 궤
   for (let i=0; i<3; i++) pill([-3.55,FY+.07+i*.12,-2.05],[.5,.06,.33],5,bed[(i+1)%3],13,0,10,6);
   blk(-2.6,-1.8,FY,.78,-2.47,-1.95,[.36,.2,.1],2,0,8);
   /* 생활 소품: 걸린 솜외투·털모자 · 신발 · 라디오 · 달력 · 방석 */
   tube(v=>[L(-1.05,-.15,v),2.02,HD-.16],.018,WD,2,4,2);
   pill([-.62,1.52,HD-.25],[.23,.42,.075],3,[.19,.21,.16],13,p=>{ p[0]+=.12*(1.9-p[1])*(p[0]+.62); return p; },12,8);
   pill([-.62,1.95,HD-.23],[.13,.06,.06],3,[.17,.19,.14],13,0,8,5);
   pill([-.28,1.86,HD-.22],[.12,.08,.11],2,[.33,.26,.19],13,0,8,6);
   for (const [x,y,z,c] of [[.36,.21,3.2,IRON],[.8,.21,3.18,[.72,.7,.66]],[.42,FY+.035,2.2,[.12,.1,.08]]]) for (const d of [-.065,.065]) pill([x+d,y,z],[.045,.035,.12],2.2,c,12,0,8,5);
   blk(-2.42,-1.98,.78,1.04,-2.38,-2.12,[.3,.19,.1],2,0,8); blk(-2.36,-2.16,.83,1,-2.13,-2.1,[.13,.12,.1],12,0,6); pill([-2.07,.9,-2.1],[.028,.028,.02],2,[.8,.74,.55],12,0,6,4);
   surf(1,1,(u,v)=>[L(.78,1.12,u),L(1.25,1.75,v),-HD+.136],[.86,.84,.8],17);
   for (const [x,c] of [[-.02,[.5,.14,.09]],[1.22,[.2,.25,.38]]]) pill([x,FY+.035,.3],[.27,.035,.27],4,c,13,0,10,6);
  },HI);
    /* 문 (문틀 왼쪽 경첩 기준, 열림 = 안쪽으로 회전) */
  bat(()=>{
   blk(0,.9,0,1.83,-.03,.03,[.34,.25,.16],6,0,10);
   for (const y of [.35,1.45]) blk(.04,.86,y,y+.1,-.07,-.03,[.28,.2,.13],6,0,6);
   lathe([.75,.95,.04],v=>[.012,v*.05],IRON,12,6,2);
  },H.map((h,k)=>ins(hw(h,[.15,FY,HD]),h.yaw,2,k,0,h.s)));
    /* 처형 벽: 곰보 자국 벽돌·콘크리트 + 받침 */
  const wp=gy(WALL[0],WALL[1]);
  RECT.push([WALL[0],WALL[1],WALL[2],3.2,.2,2.6]);
  bat(()=>{
   blk(-3.2,3.2,-.3,2.6,-.2,.2,[.5,.48,.44],14,p=>{ p[1]+=.05*sin(p[0]*1.7)*(p[1]>2.4); return p; },18);
   blk(-3.35,3.35,-.3,.25,-.34,.34,[.38,.36,.33],4,wob(.02),6);
  },[ins(wp,WALL[2],3)]).ew=1;// .ew / .sw: E3 담 glb (skw/village_wall) 가 오면 숨김 (충돌 상자는 RECT 그대로)
    /* 구호판 (관리위원회 앞 기둥 위) */
  const bp=gy(0,20.2);
  bat(()=>{
   blk(-3.1,3.1,3.35,4.35,-.06,.06,[.5,.05,.04],10,0,10);
   for (const x of [-2.6,2.6]) lathe([x,-.2,-.12],v=>[.09,v*4.6],WD,9,8,3);
  },[ins(bp,PI,3)]);
  RECT.push([0,20.32,0,2.7,.2,4.6]);
    /* 우물: 돌 테두리 · 기둥 · 도르래 · 두레박 */
  const wl=gy(-9.6,9.4);ROUND.push([wl[0],wl[2],.95]);
  bat(()=>{
   lathe([0,0,0],v=>{ const t=v*4,r=t<1?.82:t<2?.82-.18*(t-1):t<3?.64:.64+.18*(t-3); return [r+.03*sin(v*40),t<1?t*.85:t<2?.85:t<3?.85-(t-2)*.85:0]; },ST2,4,24,8,wob(.02));
   for (const s of [1,-1]) blk(s*.95-.07,s*.95+.07,0,2.2,-.07,.07,WD,2,wob(.01),6);
   tube(v=>[L(-1.05,1.05,v),2.15,0],.06,WD,2,6,4);
   pill([0,2.0,0],[.16,.16,.035],3,[.25,.2,.15],2,0,14,6);
   tube(v=>[.02,L(2.1,1.0,v),.0],.008,[.45,.38,.26],16,4,3);
   lathe([.02,.75,0],v=>[.13+.03*v,v*.25],[.32,.24,.14],2,12,4);
  },[ins(wl,.4,3)]).wl=1;// .wl / .pl: E6 소품 glb (skw/village_props) 가 오면 숨김 (ROUND 그대로)
    /* 전봇대 · 처진 전선 · 확성기 */
  const P1=gy(9.6,10.6),P2=gy(-12.5,12.8),P3=gy(-30,-6),P4=gy(30,4);
  ROUND.push([P1[0],P1[2],.2],[P2[0],P2[2],.2]);
  const pole=[ins(P1,.3,3),ins(P2,-.2,3),ins(P3,1.3,3),ins(P4,-1.2,3)];
  const tip=(P,yaw,o)=>V3.add(P,[o*cos(yaw)+.11*sin(yaw),7.08,-o*sin(yaw)+.11*cos(yaw)]);// 애자 (전봇대 좌표 ±.6, 7.08, .11 — E6: 전선이 기둥 방향을 따라 애자에 닿음)
  bat(()=>{
   lathe([0,-.2,0],v=>[.14-.05*v,v*7.6],[.28,.22,.16],9,10,4);
   tube(v=>[L(-.8,.8,v),7,.11],.05,WD,2,6,3);
   for (const x of [-.6,.6]) pill([x,7.08,.11],[.04,.06,.04],2,[.85,.85,.8],12,0,6,4);
  },pole).pl=1;
  bat(()=>{ // 확성기 (P1)
   const c=[0,6.2,.2];
   surf(16,6,(u,v)=>{ const r=.05+.3*v**2.2,a=u*2*PI; return [c[0]+r*cos(a),c[1]+r*sin(a),c[2]+v*.55]; },[.45,.47,.43],12);
   tube(v=>[0,6.2,L(0,.25,v)],.04,IRON,12,6,2);
  },[ins(P1,PI*1.15,3)]);
  const wire=(a,b,sag)=>tube(v=>[L(a[0],b[0],v),L(a[1],b[1],v)-sag*4*v*(1-v),L(a[2],b[2],v)],.012,[.05,.05,.05],12,4,16);
  bat(()=>{
   for (const o of [-.6,.6]) {
    wire(tip(P1,.3,o),tip(P2,-.2,o),.9); wire(tip(P2,-.2,o),tip(P3,1.3,o),1.1); wire(tip(P1,.3,o),tip(P4,-1.2,o),1.1);
   }
   wire(tip(P1,.3,.6),hw(H[9],[3,2.7,2.8]),.6); wire(tip(P2,-.2,-.6),hw(H[8],[2,2.7,2.8]),.5);
  },[ins([0,0,0],0,3,0,0)],0);
    /* 장독대 (집마다 옆에 3~5개) */
  const JI=[];
  H.forEach((h,k)=>{ if (k>=NH) return; const n=3+(rnd()*3|0); for (let i=0; i<n; i++) { const p=hw(h,[HW+.75+(i%2)*.7+rnd()*.1,0,1.4-(i>>1)*.62]); p[1]=terr(p[0],p[2]); JI.push(ins(p,rnd()*6,3,0,0,.7+rnd()*.5)); } });
  for (const q of JI) ROUND.push([q[12],q[14],.33*hypot(q[0],q[2])]);
  bat(()=>{
   lathe([0,0,0],v=>{ const k=sin(v*PI); return [.1+.26*k**.6+.025*(v>.93),v*.78]; },JAR,11,18,12);
   lathe([0,.79,0],v=>[.18*(1-v*v),.05*v],JAR,11,14,3);
  },JI);
    /* 울타리 (집 사이) · 돌담 (뒤쪽) */
  const FI=[],SW=[];
  for (let k=0; k<NH; k++) {
   const a=H[k],b=H[(k+1)%NH];let pa,pb,d=1e9;
   for (const s of [1,-1]) for (const t of [1,-1]) { const A=hw(a,[s*(HW+.6),0,-.5]),Bq=hw(b,[t*(HW+.6),0,-.5]),e=V3.dist(A,Bq); if (e<d) { d=e; pa=A; pb=Bq; } }
   if (d>14||d<1) continue; const n=Math.ceil(d/2),yaw=atan2(pb[0]-pa[0],pb[2]-pa[2])-PI/2;
   for (let i=0; i<n; i++) { const p=V3.lerp(pa,pb,(i+.5)/n); p[1]=terr(p[0],p[2]); FI.push(ins(p,yaw+(rnd()-.5)*.06,3,0,0,1,0,(rnd()-.5)*.06)); }
   RECT.push([(pa[0]+pb[0])/2,(pa[2]+pb[2])/2,yaw,d/2,.12,1.3]);
  }
  bat(()=>{
   for (const x of [-1,1]) lathe([x,-.1,0],v=>[.055,v*1.45],[.3,.24,.17],9,6,2);
   for (const y of [.45,1.05]) tube(v=>[L(-1.05,1.05,v),y+.02*sin(v*7),.04],.025,[.33,.27,.19],9,5,4);
   for (let i=0; i<12; i++) { const x=-.95+i*.173,hh=1.05+.25*sin(i*2.1)**2; pill([x,hh/2,.08],[.035,hh/2,.015],4,[.36,.3,.21],9,0,6,4); }
  },FI);
  for (let a=0; a<2*PI; a+=.075) { const R=27.5+sin(a*5)*1.2,x=sin(a)*R,z=cos(a)*R; if (abs(a-PI)<.36||H.some(h=>hypot(x-h.c[0],z-h.c[2])<6*h.s)) continue; SW.push(ins(gy(x,z),a,3,0,0,1,0,0)); RECT.push([x,z,a,1.05,.3,.75]); }
  bat(()=>{ for (let i=0; i<7; i++) pill([-.9+i*.3,.18+(i%2)*.05,0],[.2,.22,.32],3.5,ST2,4,wob(.04),8,6); for (let i=0; i<6; i++) pill([-.75+i*.3,.55,.02],[.18,.16,.26],3.5,[.44,.42,.38],4,wob(.04),8,6); },SW).sw=1;
    /* 나무: 잎 진 활엽수 (광장 가·마을 뒤), 감나무 열매 */
  const TI=[];
  for (let k=0; TI.length<18&&k<400; k++) {
   const a=rnd()*6.283,R=k<60?15.5+rnd()*3:25+rnd()*22,x=sin(a)*R,z=cos(a)*R,s=.9+rnd()*.45;
   if (H.some(h=>hypot(x-h.c[0],z-h.c[2])<7.5*h.s)||abs(x-3*sin(z*.02))<4&&z<0||hypot(x-WALL[0],z-WALL[1])<5||hypot(x+9.6,z-9.4)<3||(R<20&&TI.length>4)) continue;
   TI.push(ins(gy(x,z,-.1),rnd()*6,3,0,0,s)); ROUND.push([x,z,.25*s]);
  }
  bat(()=>{
   const br=(p,d,l,r,lv)=>{
    const e=V3.add(p,V3.mul(d,l)),w=rnd()*6;
    tube(v=>{ const q=V3.lerp(p,e,v); q[0]+=.12*l*sin(v*3+w)*v; q[2]+=.1*l*cos(v*2.5+w)*v; return q; },v=>r*(1-.6*v),[.24,.2,.17],9,lv>1?7:4,lv>1?6:3);
    if (lv>0) for (let i=0; i<(lv>1?4:3); i++) { const a=rnd()*6.28,t=.45+rnd()*.5,q=V3.lerp(p,e,t); br(q,V3.norm([d[0]+sin(a)*.9,d[1]+.35,d[2]+cos(a)*.9]),l*(.45+rnd()*.25),r*.55*(1-t*.5),lv-1); }
    else if (rnd()<.5) pill(e,[.05,.045,.05],2,[.95,.38,.05],8,0,6,4);
   };
   br([0,-.2,0],[0,1,0],4.2,.2,2);
  },TI);
    /* 소나무 (구릉) */
  const PI2=[];
  for (let k=0; k<260; k++) { const a=rnd()*6.283,R=90+rnd()**.7*900,x=sin(a)*R,z=cos(a)*R,so=max(0,-z/R); if (R<L(80,260,so)+rnd()*60) continue; PI2.push(ins(gy(x,z,-.3),rnd()*6,4,0,0,(.8+rnd()*.9)*(1+R/900))); }
  bat(()=>{
   lathe([0,0,0],v=>[.22-.15*v,v*6],[.25,.17,.12],9,6,2);
   for (const [x,y,z,r] of [[0,6.4,0,1.5],[.7,5.2,.3,1.4],[-.6,4.4,-.4,1.5],[.2,3.6,.7,1.2],[-.3,7.4,.2,1]]) pill([x,y,z],[r,r*.55,r],2.2,[.06,.1,.05],8,p=>{ const k=1+.22*sin(p[0]*3.1+p[1]*2)*sin(p[2]*2.7+p[1]); return [p[0]*k,p[1],p[2]*k]; },10,6);
  },PI2,0);
    /* 지면 (극좌표 격자, 3 km) */
  bat(()=>surf(160,120,(u,v)=>{ const r=3200*v**2.4,a=u*2*PI; return gy(sin(a)*r,cos(a)*r); },[1,1,1],0),[[...M4.ident(),0,.5,0,0]],0);
 };

 const T3=typeof THREE3!=='undefined'?THREE3:null,NPF=30,UB=new Float32Array(100);// ENGINE 3 (P16): the old WGSL village shader ported to TSL (same colours, noise, patterns) on three PBR lighting · build() batches → one InstancedMesh each · doors = one InstancedMesh (CPU swing matrices) · C7: tileable detail (common/*_c), pool scatter of dry grass + paddy stubble, common/pine glb for the hill pines, chimney smoke plumes, low morning mist · THREE3 absent → CPU only · puffs per chimney · uniform block (update() fills it as before)
 const R3={ ready: 0,root: null,batches: [],door: null,mats: null,banner: null,pineB: null,pineM: null,pine: null,grass: null,plume: null,assets: {},kit: null,kitM: [],veg: -1,scat: 0,mist: 0,mistV: .0045,mistH: 7 };// engine-3 objects (made once in init, never per frame)
 VL.r3=R3;// diagnostics / tests (read only)
 const TMEAN={ plaster: [.534,.514,.456],wood: [.169,.071,.022],dirt: [.136,.077,.035],concrete: [.231,.221,.196],rock: [.131,.122,.106] };// E3: concrete · rock = the wall material only (village.wall)// linear means of the common tileables (detail = luminance / mean luminance → the old palette stays) · only 3 + noise + banner: the fragment stage has 16 sampled textures in all (CSM · cloud map · PMREM · spot shadows share them)
 const TEXN=Object.keys(TMEAN).map(k=>'common/'+k+'_c'),PINE='common/pine',KIT='skw/village_house';
 let U3=null,TX=null;
 const kit3=()=>{ // materials: village (all batches + doors), grass (scatter), smoke (chimney plumes)
  const S=T3.TSL,{ Fn,If,float,vec2,vec3,vec4,uniform,uniformArray,attribute,varying,mix,select,max,min,abs,fract,floor,sin,cos,exp,pow,sqrt,length,normalize,dot,cross,step,fwidth,round,atan,dFdx,dFdy,expression,texture,output,positionWorld,positionGeometry,positionLocal,normalGeometry,normalViewGeometry,normalWorldGeometry,positionViewDirection,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,inverseSqrt,materialColor,materialAO,materialRoughness,materialMetalness,normalMap }=S;
  const GU=G.U,TL=G.tsl||null,UT=GU.time,USD=GU.sunDir,USC=GU.sunCol;
  const v4s=n=>uniformArray([...Array(n)].map(()=>new T3.Vector4()),'vec4');
  const U=U3={ d: v4s(12),f: v4s(12),s: uniform(new T3.Vector4()),ch: v4s(10),cs: uniform(new T3.Vector4(0,9,1,0)),kin: uniform(.55),gf: uniform(new T3.Vector2(55,95)),env: uniform(new T3.Vector4(.75,1.04,1,.94)),kg: uniform(.82),kp: uniform(.4),kt: uniform(1) };// per house: door · burn / roof fire xyz · strength / fire · time · LOW / chimney tops / smoke: on · rise · drift · - / interior light gain / grass fade (m) · env grey / ground gain / puddle sky gain / kit tin toning (0 = as authored)
  const nzd=new Uint8Array(65536),r7=G.rng(7); for (let i=0; i<262144; i++) { const v=r7()*256; if (!(i&3)) nzd[i>>2]=v; }// the old core.js noiseTex (G.rng(7) R channel, 256², repeat, linear)
  const nt=new T3.DataTexture(nzd,256,256,T3.RedFormat,T3.UnsignedByteType); nt.wrapS=nt.wrapT=T3.RepeatWrapping; nt.magFilter=nt.minFilter=T3.LinearFilter; nt.generateMipmaps=false; nt.colorSpace=T3.NoColorSpace; nt.name='village.noise'; nt.needsUpdate=true;
  const NT=texture(nt),nz=p=>NT.sample(p.mul(.0039)).level(0).x;// old nz(p)
  const ph=m=>{ const d=new Uint8Array(64); for (let i=0; i<16; i++) { for (let c=0; c<3; c++) d[i*4+c]=Math.round(255*m[c]**(1/2.2)); d[i*4+3]=255; } const t=new T3.DataTexture(d,4,4,T3.RGBAFormat,T3.UnsignedByteType); t.wrapS=t.wrapT=T3.RepeatWrapping; t.magFilter=t.minFilter=T3.LinearFilter; t.colorSpace=T3.SRGBColorSpace; t.name='village.ph'; t.needsUpdate=true; return t; };
  TX={}; for (const k in TMEAN) TX[k]=texture(ph(TMEAN[k]));// placeholders (= the mean colour → detail 1) until the webp tileables load
  const lum=c=>dot(c,vec3(.2126,.7152,.0722));
  const det=(k,uv,amt)=>{ const m=TMEAN[k],ml=.2126*m[0]+.7152*m[1]+.0722*m[2]; return mix(float(1),lum(TX[k].sample(uv).rgb).div(ml).clamp(.35,1.9),amt); };// tileable luminance detail around 1
  const C=v=>typeof v==='number'?float(v):v;
  const ss=(a,b,x)=>{ const t=(typeof a==='number'&&typeof b==='number'?C(x).sub(a).mul(1/(b-a)):C(x).sub(a).div(C(b).sub(a))).clamp(0,1); return t.mul(t).mul(t.mul(-2).add(3)); };// smoothstep (e0 > e1 too, like the old WGSL)
  const fd=(s,px)=>float(s*.35).div(px).sub(.5).clamp(0,1),ln=(x,w,px)=>float(1).sub(ss(w,C(w).add(px),abs(x)));
  const h21=p=>{ const q=fract(p.mul(vec2(123.34,456.21))),r=q.add(dot(q,q.add(45.32))); return fract(r.x.mul(r.y)); };
  const h33=p=>{ const q=fract(p.mul(vec3(.1031,.103,.0973))),r=q.add(dot(q,q.yxz.add(33.33))); return fract(r.xxy.add(r.yxx).mul(r.zyx)); };
  const vn=p=>{ const i=floor(p),f=fract(p),u=f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(h21(i),h21(i.add(vec2(1,0))),u.x),mix(h21(i.add(vec2(0,1))),h21(i.add(vec2(1,1))),u.x),u.y); };
  const fbm4=p0=>{ let p=p0,a=.5,s=float(0); for (let i=0; i<4; i++) { s=s.add(vn(p).mul(a)); p=vec2(p.x.mul(1.6).sub(p.y.mul(1.2)),p.x.mul(1.2).add(p.y.mul(1.6))); a*=.5; } return s; };
  const sdb=(p,b)=>{ const d=abs(p).sub(b); return length(max(d,vec2(0))).add(min(max(d.x,d.y),0)); };
  const ambAt=TL?TL.ambAt:N=>vec3(.35,.38,.42).mul(N.y.mul(.35).add(.65)),fogAt=TL?TL.fogAt:c=>c,skyBase=TL?TL.skyBase:()=>vec3(.5,.52,.55);// shared sky3 TSL (fallbacks without sky3)
  const rough=gl=>float(1).sub(pow(gl.clamp(0,1),.6).mul(.94)).clamp(.05,1);// old gloss (Blinn 10+250·gl²) → GGX roughness
  const NF=select(dot(normalViewGeometry,positionViewDirection).lessThan(0),normalViewGeometry.negate(),normalViewGeometry);// normal always toward the camera (double sided, like the old shader)
  const mR=round(varying(attribute('mat','float'),'vViMat')),cA=varying(attribute('color','vec3'),'vViCol'),tA=varying(attribute('iext','vec4'),'vViExt');
  const HS=H.map(h=>[h.c[0],h.c[2],h.cs/h.s,h.sn/h.s]);// house centre xz · cos/s · sin/s
  const fireL=(P,N)=>{ let c=vec3(0); for (let k=0; k<12; k++) { const f=U.f.element(k),v=f.xyz.sub(P),d2=dot(v,v).add(1e-3); c=c.add(f.w.mul(max(dot(N,v.mul(inverseSqrt(d2))),0).mul(.75).add(.25)).div(d2.mul(.09).add(1))); } return c.mul(vec3(1,.4,.12)).mul(step(.001,U.s.x)); };// burning roofs: orange glow
  const inDay=(o,Nl,dr)=>{ // interior daylight through the door (dr = its swing) and the 4 windows (house space o, normal Nl) → emissive fill colour
   const sb=skyBase(vec3(0,.35,1)),day=mix(sb,vec3(1,.8,.56).mul(dot(sb,vec3(.33))),.7).mul(1.8).add(USC.mul(.15));
   const e=vec3(.03).add(day.mul(.09)).toVar(),dor=dr.mul(.7).add(.3);
   for (const [O,A] of [[[.6,1.2,2.75],4.6],[[-2.8,1.45,2.7],1.4],[[2.6,1.45,2.7],1.4],[[-.2,1.5,-2.7],1.2],[[-2.75,1.5,-2.7],1.2]]) {
    const v=vec3(...O).sub(o),d=length(v),f2=max(v.z.mul(Math.sign(O[2])).div(d),0),Ak=A===4.6?dor.mul(A):float(A);
    e.addAssign(day.mul(Ak).mul(max(dot(Nl,v.div(d)),0).mul(.8).add(.2)).mul(f2).div(d.mul(d).mul(.7).add(.5)));
   }
   If(o.y.lessThan(.4),()=>{ e.addAssign(day.mul(ss(.6,.3,abs(o.x.sub(.6))).mul(ss(.6,2.3,o.z)).mul(dor).mul(1.3).add(ss(.55,.3,abs(o.x.add(2.8))).add(ss(.55,.3,abs(o.x.sub(2.6)))).mul(ss(.45,.2,abs(o.z.sub(1.55)))).mul(.45)))); });// light patches on the floor
   return e;
  };
  const roofBurn=(o,burn,kf,al,em,px)=>{ // burning roof (house space o, burn 0..1, house k): a ragged front spreads from a seed per house → dark char behind it, a glowing rim on the front, glowing cracks in the fresh char that cool off, scorch ahead of it
   const on=step(.001,burn),sd=vec2(sin(kf.mul(2.3)).mul(2.6),cos(kf.mul(1.7)).mul(1.4)),q=o.xz;
   const d=length(q.sub(sd)).add(vn(q.mul(.7).add(kf.mul(3.1))).mul(1.6)).add(vn(q.mul(2.3)).mul(.5)),r=burn.mul(9.5).sub(.4),f=r.sub(d);// f > 0 behind the front
   const ch=ss(-.15,.5,f).mul(on),hot=ss(3.2,0,f).max(.3).mul(ch),rim=ss(.55,0,abs(f.sub(.1))).mul(on);
   const n1=vn(q.mul(4.3).add(kf.mul(5.3))),n2=vn(q.mul(9.1).sub(kf)),br=ss(.48,.72,vn(q.mul(1.2).add(kf.mul(2.9)))),cr=mix(float(.05),ss(.045,.0,abs(n1.sub(.5)).add(n2.sub(.5).mul(.08))),fd(.22,px)).mul(br).add(mix(float(.02),ss(.03,.0,abs(n2.sub(.5))),fd(.11,px)).mul(.4).mul(br));// thin broken cracks (only in patches) · their mean glow far away
   const eg=max(ss(4.45,4.95,abs(o.x)),ss(2.85,3.35,abs(o.z))).max(ss(.35,0,abs(o.z)).mul(ss(3.4,3.55,o.y))).mul(ch).mul(vn(q.mul(1.7).add(UT.mul(.2))).mul(1.2).add(.1));// eaves + ridge burn longest
   const fl=sin(UT.mul(6.3).add(q.x.mul(2.1)).add(q.y.mul(1.3)).add(kf)).mul(.22).add(sin(UT.mul(13.7).add(q.y.mul(3.1))).mul(.12)).add(.78);
   const cc=vec3(.032,.028,.025).mul(vn(q.mul(9)).mul(.5).add(.75)),ash=ss(.62,.8,vn(q.mul(1.4).add(7))).mul(ss(2.5,6,f)).mul(.55);
   al.mulAssign(float(1).sub(ss(1.4,0,f.negate()).mul(on).mul(.5)));// scorch ahead of the front
   al.assign(mix(al,mix(cc,vec3(.2,.19,.18),ash),ch));
   em.addAssign(vec3(1,.36,.07).mul(rim.mul(2.2).add(cr.mul(hot).mul(1.9)).add(eg.mul(1.4)).add(hot.mul(.08))).mul(fl).mul(on));// rim + cracks glow · faint heat in the fresh char
  };
  const ground=(P,N,px,wt,fq,hb,gw)=>{ // old ground(): plaza dirt, paths, ruts, puddles, straw, gravel, frost, dry grass, paddies, hills + E1 relief: hb = height (m, screen derivatives → normal), gw = gloss (damp mud · compacted paths)
   const r=length(P.xz),a=nz(P.xz.mul(.011)),b=nz(P.xz.mul(.043).add(a.mul(.3))).mul(.6).add(nz(P.xz.mul(.13)).mul(.4)),c=nz(P.xz.mul(.41)).mul(.6).add(nz(P.xz.mul(1.1)).mul(.4)),e=nz(P.xz.mul(2.3)).mul(.5).add(nz(P.xz.mul(5.7)).mul(.5));
   const hf=mix(float(.5),c,fd(1,px)).mul(.6).add(mix(float(.5),e,fd(.12,px)).mul(.4)).toVar('viHf');
   const dd=det('dirt',P.xz.mul(.37),.55).toVar('viDd'),dg=det('dirt',P.xz.mul(.21).add(.37),.45);
   const fh=ss(150,25,length(P.sub(cameraPosition))).toVar('viFh'),hfi=dd.sub(1).mul(.008).add(e.sub(.5).mul(.02).mul(fd(.1,px))).add(c.sub(.5).mul(.04)).mul(fh).toVar('viHfi');// clods · crumbs (fine) — flattened under water, faded far away
   const hm=float(0).toVar('viHm');// macro relief (ruts, berms, stones) — stays under the puddles
   const dirt=mix(vec3(.33,.29,.24),vec3(.43,.37,.3),b).mul(hf.mul(.4).add(.8)).mul(dd).toVar('viDirt');
   dirt.assign(mix(dirt,vec3(.25,.21,.17),ss(.62,.8,nz(P.xz.mul(.09).add(4))).mul(.7)));
   dirt.mulAssign(float(1).sub(ss(.7,.9,nz(P.xz.mul(.8).add(2))).mul(.18).mul(fd(.3,px))));
   dirt.mulAssign(float(1).sub(ss(.003,-.01,hfi).mul(.18)).add(ss(.003,.012,hfi).mul(.1)));// hollows hold darker, damper soil · dry crumbs on top are paler
   const rx=P.x.sub(sin(P.z.mul(.02)).mul(3)),rd=ss(3.2,2.2,abs(rx)).mul(ss(-10,-15,P.z)).toVar('viRd');
   const rut=u=>ss(.24,0,abs(u)).mul(-.07).add(ss(.18,.3,abs(u)).mul(ss(.5,.3,abs(u))).mul(.025));// tyre / cart rut cross-section (m): trough · pushed-up berms
   const ru=abs(rx).sub(.8); hm.addAssign(rut(ru).mul(rd)); dirt.mulAssign(float(1).sub(ln(ru,.18,px.mul(2)).mul(rd).mul(.25)));
   dirt.mulAssign(float(1).sub(ss(.3,.15,abs(ru)).mul(rd).mul(.1)));// ruts: compacted, darker
   If(r.lessThan(36),()=>{
    const sq=float(1).sub(ss(19,27,r)),wv=[-9.6,9.4],pa=float(0).toVar('viPa'),dr=float(0).toVar('viDr'),sh=float(0).toVar('viSh');
    for (let k=0; k<10; k++) { const h=HS[k],Lh=Math.hypot(h[0],h[1]),dx=h[0]/Lh,dz=h[1]/Lh;
     const al2=P.x.mul(dx).add(P.z.mul(dz)),pp=abs(P.x.mul(dz).sub(P.z.mul(dx))).add(nz(P.xz.mul(.6).add(k*3)).sub(.5).mul(.4));
     pa.assign(max(pa,ss(.8,.3,pp).mul(ss(2,5,al2)).mul(ss(Lh-1.5,Lh-4,al2))));
     const vx=P.x.sub(h[0]),vz=P.z.sub(h[1]),q=vec2(vx.mul(h[2]).sub(vz.mul(h[3])),vx.mul(h[3]).add(vz.mul(h[2]))),e2=max(abs(q.x).sub(4.95),abs(q.y).sub(3.35));
     dr.assign(max(dr,ln(e2.sub(.1),nz(q.mul(2.5)).mul(.05).add(.06),px.mul(2))));
     sh.assign(max(sh,ss(-3,-4,q.y).mul(ss(-9,-5.5,q.y)).mul(ss(6.5,4.5,abs(q.x))))); }
    { const Lw=Math.hypot(wv[0],wv[1]),dx=wv[0]/Lw,dz=wv[1]/Lw,al2=P.x.mul(dx).add(P.z.mul(dz)),pp=abs(P.x.mul(dz).sub(P.z.mul(dx))).add(nz(P.xz.mul(.7).add(9)).sub(.5).mul(.3));
     pa.assign(max(pa,ss(.6,.25,pp).mul(ss(1,3,al2)).mul(ss(Lw-.6,Lw-2,al2)))); }
    dirt.assign(mix(dirt,vec3(.47,.42,.35).mul(hf.mul(.2).add(.9)),pa.mul(.7).mul(sq)));// beaten paths (trodden flat, a little smoother)
    hfi.mulAssign(float(1).sub(pa.mul(sq).mul(.6))); gw.assign(mix(gw,float(.07),pa.mul(sq)));
    const tx=P.x.sub(sin(P.z.mul(.02)).mul(3)).sub(sin(P.z.mul(.09).add(.6)).mul(1.8)),tr=ss(-18,-9,P.z).mul(ss(21.5,16,P.z)).mul(ss(3,2,abs(tx))).mul(sq);
    const tu=abs(tx).sub(.8),rt=ln(tu,.16,px.mul(2)).mul(tr).toVar('viRt'); hm.addAssign(rut(tu).mul(tr));
    dirt.mulAssign(float(1).sub(ln(tu,.45,px.mul(2)).mul(tr).mul(.14))); dirt.assign(mix(dirt,dirt.mul(.6).mul(sin(P.z.mul(26)).mul(fd(.04,px)).mul(.3).add(.85)),rt));// cart ruts
    hm.addAssign(sin(P.z.mul(26)).mul(.004).mul(rt).mul(fd(.04,px)));// tread marks in the rut bottom
    const dw=ss(3.6,1,length(P.xz.sub(vec2(wv[0],wv[1])))),pn=nz(P.xz.mul(.37).add(11)).mul(.65).add(nz(P.xz.mul(1.3).add(3)).mul(.35)).add(e.sub(.5).mul(.025)).toVar('viPn');
    const nr=nz(P.xz.mul(.35).add(5)),nw=nz(P.xz.mul(.9).add(2)),wP=max(pn.sub(.775).mul(.3).sub(float(1).sub(sq.mul(pa.mul(-.6).add(1))).mul(.05)),nw.sub(.62).mul(.2).sub(float(1).sub(dw).mul(.1))),wR=nr.sub(.69).mul(.12).sub(hm).sub(.055).sub(float(1).sub(tr).mul(.1)),wd=max(wP,wR).sub(hfi).toVar('viWd');// water depth (m): level from the puddle field − the mud relief → the shore follows every clod, small pools in the hollows nearby
    wt.assign(ss(-.0008,.0012,wd)); gw.assign(max(gw,wt.mul(select(wR.greaterThan(wP),float(.6),float(1)))));// standing water: plaza hollows · round the well · rut bottoms (muddy, churned: a softer reflection)
    const wr=max(ss(.71,.785,pn).mul(sq).mul(pa.mul(-.5).add(1)),max(ss(.5,.68,nz(P.xz.mul(.35).add(5))).mul(ss(.4,.1,abs(tu))).mul(tr),dw.mul(ss(.5,.64,nz(P.xz.mul(.9).add(2))))));// wet ring round the water
    const dm=max(max(ss(.68,.75,pn).mul(sq),dw.mul(.8)),dr.mul(.9)).max(wr);
    dirt.mulAssign(float(1).sub(dm.mul(.42))); dirt.assign(mix(dirt,dirt.mul(vec3(.55,.52,.5)),wr.mul(.6)));// damp → darker, a touch cooler
    gw.assign(max(gw,mix(float(.03),float(.42),wr).mul(ss(.004,-.006,hfi).mul(.5).add(.5)).max(dr.mul(.22)).max(rt.mul(.32))));// wet mud shines on its lows, dull on dry crumbs
    dirt.assign(mix(dirt,mix(dirt.mul(vec3(.42,.4,.38)),vec3(.04,.036,.032),ss(.001,.008,wd)),wt));// water over mud: the bottom shows in the shallows, dark where deep (the sky comes from the reflection)
    hm.addAssign(wt.mul(nz(P.xz.mul(5).add(vec2(UT.mul(.35),UT.mul(.2)))).sub(.5).mul(.0025).add(nz(P.xz.mul(17).sub(vec2(UT.mul(.6),UT.mul(.9)))).sub(.5).mul(.0008).mul(fd(.03,px)))));// wind ripples on the water: break the sky reflection up
    gw.mulAssign(float(1).sub(wt.mul(ss(.55,.8,nr)).mul(.3)));// a dusty film dulls parts of the water
    const sc=floor(P.xz.div(.4)),hs=h21(sc.add(.5));// scattered straw
    If(hs.greaterThan(float(.5).sub(ss(10,20,r).mul(.25))),()=>{ const an=hs.mul(40),dv=vec2(cos(an),sin(an)),v=P.xz.sub(sc.mul(.4)).sub(vec2(h21(sc.add(7.1)),h21(sc.add(3.3))).mul(.3)).sub(.05),t=dot(v,dv).clamp(-.13,.13);
     const sl=ln(length(v.sub(dv.mul(t))),.007,px).mul(fd(.02,px)).mul(float(1).sub(wt)); dirt.assign(mix(dirt,vec3(.64,.54,.3).mul(h21(sc.add(1)).mul(.4).add(.8)),sl.mul(.9))); hm.addAssign(sl.mul(.003)); });
    const gc=floor(P.xz.div(.09)),gh=h21(gc),ga=gh.mul(97),go=P.xz.sub(gc.mul(.09)).sub(vec2(h21(gc.add(1.7)),h21(gc.add(4.2))).mul(.05)).sub(.02),gq=vec2(go.x.mul(cos(ga)).sub(go.y.mul(sin(ga))),go.x.mul(sin(ga)).add(go.y.mul(cos(ga))));// gravel: rotated, squashed, lumpy
    const gr=gh.mul(.012).add(.009),gd=length(gq.div(vec2(1,h21(gc.add(2.9)).mul(.35).add(.55)))).mul(sin(atan(gq.y,gq.x).mul(3).add(gh.mul(20))).mul(.12).add(1)),gk=gd.div(gr).clamp(0,1);
    const gm=step(float(.72).sub(pa.mul(.15)),gh).mul(fd(.06,px)).mul(float(1).sub(wt)),gi=ln(gd,gr,px).mul(gm);
    dirt.mulAssign(float(1).sub(gm.mul(ss(gr.mul(1.8),gr,gd)).mul(float(1).sub(gi)).mul(.3)));// contact shadow round its foot
    dirt.assign(mix(dirt,mix(dirt,vec3(.44,.42,.39),h21(gc.add(5)).mul(.6).add(.2)).mul(h21(gc.add(9)).mul(.75).add(.6)).mul(float(1).sub(gk.mul(gk)).mul(.4).add(.72)),gi.mul(.75)));// stone: lit crown, darker sides
    hm.addAssign(gi.mul(sqrt(float(1).sub(gk.mul(gk)))).mul(gr).mul(.5));
    const kc=floor(P.xz.div(.7)),kh=h21(kc.add(2.2));// stones (fist-sized, few)
    If(kh.greaterThan(float(.9).add(pa.mul(.05))),()=>{ const kr=h21(kc.add(5.1)).mul(.05).add(.03),ko=P.xz.sub(kc.mul(.7)).sub(vec2(h21(kc.add(1.3)),h21(kc.add(6.6))).mul(.5)).sub(.1),an=kh.mul(53),
     kq=vec2(ko.x.mul(cos(an)).sub(ko.y.mul(sin(an))),ko.x.mul(sin(an)).add(ko.y.mul(cos(an)))).div(vec2(kr,kr.mul(.7))),kd=length(kq).add(nz(P.xz.mul(31)).sub(.5).mul(.25)),km=ss(1,.85,kd).mul(fd(.2,px));
     dirt.mulAssign(float(1).sub(ss(1.35,1,kd).mul(float(1).sub(km)).mul(.4).mul(fd(.2,px))));// mud pressed round its foot
     dirt.assign(mix(dirt,vec3(.36,.34,.31).mul(h21(kc.add(8.8)).mul(.5).add(.6)).mul(nz(P.xz.mul(23)).mul(.4).add(.8)),km.mul(float(1).sub(wt.mul(.7)))));
     hm.addAssign(km.mul(sqrt(float(1).sub(kd.mul(kd)).max(0))).mul(kr).mul(.55)); gw.assign(mix(gw,float(.18),km)); });
    fq.assign(sh.mul(ss(.3,.6,nz(P.xz.mul(1.1).add(6)))).mul(ss(-.005,.006,hfi).mul(.6).add(.4)));// frost in the house shade: on the crumbs first, the hollows stay dark
   });
   hb.assign(hm.mul(fh).add(hfi.mul(float(1).sub(wt))).sub(wt.mul(.004)));// the water surface is flat
   const grass=mix(vec3(.3,.25,.13),vec3(.4,.33,.18),c).mul(hf.mul(.5).add(.75)).mul(dg);
   const gk=ss(.45,.75,b.mul(.6).add(ss(14,24,r).mul(.6))).mul(float(1).sub(rd)).mul(float(1).sub(wt));
   hb.addAssign(gk.mul(e.sub(.5)).mul(.02).mul(fh)); gw.assign(mix(gw,float(.03),gk));// dry grass: tufty, dull
   const al=mix(dirt,grass,gk).toVar('viGAl');
   const fz=ss(42,60,r).mul(float(1).sub(ss(260,420,r))).mul(float(1).sub(rd));// paddies: stubble rows + bund grid (south)
   If(fz.greaterThan(0),()=>{
    const q=vec2(P.x.add(P.z.mul(.3)),P.z.sub(P.x.mul(.3))),cell=fract(q.div(vec2(18,11)));
    const bd=max(ln(cell.x.sub(.5),.46,px.div(18)),ln(cell.y.sub(.5),.45,px.div(11))),rows=sin(q.x.mul(21)).mul(fd(.3,px)).mul(.5).add(.5);
    const fl=mix(vec3(.36,.29,.17),vec3(.25,.19,.12),ss(.4,.7,nz(q.mul(.05)))).mul(rows.mul(.25).add(.85)).mul(dd).toVar('viFl');
    fl.assign(mix(fl,vec3(.2,.17,.12),ss(.55,.75,nz(q.mul(.02).add(5))).mul(.6)));
    al.assign(mix(al,mix(fl,grass.mul(.9),float(1).sub(bd)),fz));
    hb.addAssign(rows.sub(.5).mul(.03).add(max(ss(.44,.47,abs(cell.x.sub(.5))),ss(.43,.46,abs(cell.y.sub(.5)))).mul(.08)).mul(fz).mul(fh));// furrows · raised bunds (soft shoulders)
   });
   const hz=ss(150,400,r),rock=ss(.85,.7,N.y);// hills: dry grass · rock · far blue
   return mix(al,mix(mix(vec3(.27,.22,.13),vec3(.18,.17,.11),a).mul(dg),vec3(.3,.29,.27).mul(c.mul(.4).add(.7)).mul(det('plaster',P.xz.mul(.07),.6)),rock),hz);
  };
  const V={ al: vec3(.5).toVar('viAl'),gl: float(.03).toVar('viGl'),ao: float(1).toVar('viAo'),em: vec3(0).toVar('viEm'),nv: vec3(0,0,1).toVar('viNv') };// material outputs (written once at the end of colorNode, read by the other slots)
  const col=Fn(()=>{ // old fs, m 0–17 (model space o, house space for parts 1/2)
   const P=positionWorld,o=positionGeometry,m=mR,t=tA,pt=round(t.x),px=length(fwidth(P)).add(1e-4).toVar('viPx'),E=normalize(cameraPosition.sub(P));
   const N0=normalWorldGeometry,bk=dot(N0,E).lessThan(0),N=select(bk,N0.negate(),N0).toVar('viN'),qn=normalGeometry;
   const hk=round(t.z).toInt(),Dh=U.d.element(hk),burn=select(pt.equal(1),Dh.y,float(0));
   const al=vec3(cA).toVar('viAl0'),gl=float(.03).toVar('viGl0'),em=vec3(0).toVar('viEm0'),ao=float(1).toVar('viAo0'),wt=float(0).toVar('viWt'),fz=float(0).toVar('viFz'),hb=float(0).toVar('viHb'),gw=float(.03).toVar('viGw');
   const inn=pt.equal(1).and(abs(o.x).lessThan(HW-.07)).and(abs(o.z).lessThan(HD-.07)).and(o.y.lessThan(2.41)).and(o.y.greaterThan(.25));
   const tq=vec2(o.x.add(o.z.mul(.83)),o.y);
   If(m.lessThan(.5),()=>{ al.assign(ground(P,N,px,wt,fz,hb,gw));
   }).ElseIf(m.equal(1),()=>{ // plaster outside / wallpaper inside
    const n=nz(tq.mul(.37)).mul(.45).add(nz(tq.mul(1.3)).mul(.35)).add(nz(tq.mul(4.1)).mul(.2).mul(fd(.25,px)));
    If(inn,()=>{ // wallpaper: seams · small pattern · stains · skirting
     const pq=fract(vec2(tq.x.add(tq.y),tq.x.sub(tq.y)).div(.16));
     al.assign(vec3(.76,.69,.54).mul(n.mul(.24).add(.86))); al.assign(mix(al,al.mul(vec3(.86,.82,.74)),ln(length(pq.sub(.5)),.07,px.div(.16)).mul(fd(.05,px)).mul(.45)));
     al.mulAssign(float(1).sub(float(1).sub(ln(fract(tq.x.div(.9)).sub(.5),.493,px.div(.9))).mul(.14).mul(fd(.1,px))));
     al.mulAssign(float(1).sub(ss(.6,.85,nz(tq.mul(.5).add(5))).mul(.22).mul(ss(1.5,2.4,o.y)))); al.mulAssign(float(1).sub(ss(.9,.35,o.y).mul(.2)));
     If(o.y.lessThan(FY+.13),()=>{ al.assign(vec3(.3,.22,.14).mul(n.mul(.3).add(.8))); });
     If(o.y.greaterThan(2.39),()=>{ al.assign(vec3(.64,.58,.46).mul(n.mul(.2).add(.85)).mul(float(1).sub(float(1).sub(ln(fract(o.x.div(.9)).sub(.5),.49,px.div(.9))).mul(.15)))); });
    }).Else(()=>{
     al.mulAssign(n.mul(.3).add(.82).mul(det('plaster',tq.mul(.45),.6)));
     const st=nz(vec2(tq.x.mul(2.3),tq.y.mul(.1).add(.3))); al.mulAssign(float(1).sub(ss(.45,.9,st).mul(.3).mul(ss(1,2.4,o.y))));// rain streaks under the eaves
     al.assign(mix(al,vec3(.27,.2,.14),float(1).sub(ss(.2,n.mul(.3).add(.75),o.y)).mul(.65)));// mud splash at the foot
     const pe=ss(.62,.66,nz(tq.mul(.33).add(7)).mul(.65).add(n.mul(.35))); al.assign(mix(al,vec3(.36,.27,.18).mul(nz(tq.mul(7)).mul(.35).add(.75)).mul(det('dirt',tq.mul(.6),.5)),pe));// plaster fallen off → mud wall
     const cr=abs(nz(vec2(tq.x.mul(.21),tq.y.mul(.09)).add(3)).sub(.5)).add(nz(tq.mul(1.7)).mul(.06)); al.mulAssign(float(1).sub(ln(cr.sub(.03),.004,px.mul(.5)).mul(fd(.02,px)).mul(step(.55,nz(tq.mul(.13).add(9)))).mul(.45)));
     al.mulAssign(float(1).sub(burn.mul(ss(1.2,2.6,o.y.add(nz(tq.mul(.8)).mul(.5)))).mul(.7)));
    });
   }).ElseIf(m.equal(2).or(m.equal(6)).or(m.equal(9)),()=>{ // wood · doors · bark
    const gq=select(abs(qn.y).greaterThan(.5),vec2(o.y,o.x.add(o.z)),vec2(o.x.add(o.z),o.y));
    const gr=nz(vec2(gq.x.mul(.6),gq.y.mul(9))).mul(.6).add(nz(vec2(gq.x.mul(2),gq.y.mul(30))).mul(.4).mul(fd(.03,px)));
    al.mulAssign(gr.mul(.4).add(.75).mul(det('wood',select(m.equal(9),vec2(gq.x.mul(.8),gq.y.mul(.5)),vec2(gq.x.mul(1.2),gq.y.mul(.35))),.55)));
    If(m.equal(6),()=>{ al.mulAssign(float(1).sub(ln(fract(o.x.div(.15).add(.5)).sub(.5),.03,px.div(.15)).mul(.45))); al.mulAssign(nz(o.xy.mul(vec2(2,.3))).mul(.3).add(.8)); gl.assign(.06); });
    If(m.equal(9),()=>{ al.mulAssign(nz(vec2(S.atan(o.x,o.z).mul(2),o.y.mul(1.5))).mul(.4).add(.75)); });
   }).ElseIf(m.equal(3),()=>{ // roof: cement tiles / rusty tin
    const fr=abs(qn.z).greaterThan(abs(qn.x)),along=select(fr,o.x,o.z),sl=select(fr,o.z,o.x),n=nz(o.xz.mul(.7));
    If(t.y.lessThan(.45),()=>{
     const rp=sin(along.mul(20.9)); al.assign(vec3(.34,.34,.33).mul(n.mul(.3).add(.8)).mul(rp.mul(.18).mul(fd(.3,px)).add(.82)).mul(det('plaster',vec2(along,sl).mul(.6),.6)));
     al.mulAssign(float(1).sub(ln(fract(sl.div(.36)).sub(.08),.05,px.div(.36)).mul(fd(.36,px)).mul(.4)));
     al.assign(mix(al,vec3(.24,.26,.16),ss(.6,.8,nz(o.xz.mul(.5).add(3))).mul(.6)));// moss / lichen
     gl.assign(.05);
    }).Else(()=>{
     const rp=sin(along.mul(82)); al.assign(mix(vec3(.36,.2,.11),vec3(.44,.43,.41),ss(.35,.65,n.add(nz(o.xz.mul(4)).mul(.25)))).mul(rp.mul(.2).mul(fd(.076,px)).add(.85))); gl.assign(.12);
     al.mulAssign(float(1).sub(ln(fract(along.div(.9)).sub(.5),.01,px.div(.9)).mul(.4)));
    });
    roofBurn(o,burn,t.z,al,em,px);
   }).ElseIf(m.equal(4),()=>{ al.mulAssign(nz(o.xz.mul(1.7).add(o.y)).mul(nz(o.xy.mul(.9).add(o.z))).mul(.45).add(.7).mul(det('plaster',o.xz.add(o.yy).mul(.5),.6))); al.assign(mix(al,vec3(.26,.27,.18),ss(.65,.8,nz(o.xz.mul(2))).mul(.4)));
   }).ElseIf(m.equal(5),()=>{ // floor: yellow varnished paper + seams, glossy
    const q=o.xz.div(.9),c=fract(q.add(vec2(.5,0)));
    al.mulAssign(nz(o.xz.mul(1.3)).mul(.25).add(.82)); al.mulAssign(float(1).sub(max(ln(c.x.sub(.5),.465,px.div(.9)),ln(c.y.sub(.5),.465,px.div(.9))).mul(fd(.2,px)).mul(.35)));
    gl.assign(.35);
    const c0=min(float(HW-.13).sub(abs(o.x)),float(HD-.13).sub(abs(o.z))).toVar('viCd');
    c0.assign(min(c0,abs(o.x.add(1.4)).sub(.13).add(select(o.z.greaterThan(.2).and(o.z.lessThan(1.1)),float(9),float(0)))));
    c0.assign(min(c0,select(o.z.lessThan(-.6),abs(o.x.sub(1.8)).sub(.13),float(9))));
    c0.assign(min(c0,select(o.x.greaterThan(1.8).and(o.x.lessThan(2.3).or(o.x.greaterThan(3.1))),abs(o.z.add(.6)).sub(.13),float(9))));
    for (const [x,z,w,h] of [[-.55,-2.22,.75,.25],[3.4,1.95,.72,.52],[-3.55,-2.05,.5,.33],[-2.2,-2.21,.4,.26]]) c0.assign(min(c0,sdb(o.xz.sub(vec2(x,z)),vec2(w,h))));
    c0.assign(min(c0,length(o.xz.sub(vec2(2.55,2.1))).sub(.3)));
    ao.assign(mix(float(.4),float(1),ss(-.05,.5,c0)).mul(float(1).sub(ss(.46,.2,length(o.xz.sub(vec2(.6,.3)))).mul(.4))));
    If(o.x.greaterThan(1.8).and(o.z.lessThan(-.6)),()=>{ al.assign(vec3(.24,.19,.14).mul(nz(o.xz.mul(3)).mul(.5).add(.7))); gl.assign(.02); });
   }).ElseIf(m.equal(7),()=>{ // paper window + lattice
    const c=fract(vec2(o.x.div(.2),o.y.div(.22))),lat=max(ln(c.x.sub(.5),.44,px.div(.2)),ln(c.y.sub(.5),.43,px.div(.22)));
    const rip=step(.88,nz(floor(vec2(o.x.div(.2),o.y.div(.22))).mul(.37).add(t.y.mul(9))));
    al.assign(mix(vec3(.78,.74,.64).mul(nz(o.xy.mul(4)).mul(.2).add(.85)),vec3(.16,.11,.07),float(1).sub(lat)));
    const day=skyBase(vec3(0,.4,1)).mul(1.1).add(USC.mul(.12));
    If(dot(N0.mul(o.z.sign()),E).lessThan(0),()=>{ em.assign(day.mul(float(1).sub(rip)).mul(lat).mul(.55).mul(al)); al.mulAssign(.5); });// seen from inside: the daylight glows through the paper
    If(rip.greaterThan(.5),()=>{ al.assign(vec3(.03)); });
   }).ElseIf(m.equal(8),()=>{ al.mulAssign(nz(o.xz.mul(3).add(o.y)).mul(.6).add(.7));
   }).ElseIf(m.equal(10),()=>{ // banner
    const uv=vec2(o.x.div(6.2).add(.5),float(4.35).sub(o.y)),tb=texture(R3.banner,uv).level(0);
    al.assign(mix(vec3(.42,.03,.025).mul(nz(o.xy.mul(2)).mul(.3).add(.8)),tb.rgb,tb.a)); If(bk,()=>{ al.assign(vec3(.2,.18,.15)); });
    al.mulAssign(float(1).sub(ss(.6,.85,nz(o.xy.mul(vec2(1,.2)))).mul(.3)));
   }).ElseIf(m.equal(11),()=>{ al.mulAssign(nz(vec2(S.atan(o.x,o.z).mul(3),o.y.mul(.6))).mul(.25).add(.85)); gl.assign(.45); al.assign(mix(al,vec3(.3,.27,.22),ss(.55,.8,nz(o.xz.mul(4).add(o.y))).mul(.5)));
   }).ElseIf(m.equal(12),()=>{ gl.assign(.25); al.mulAssign(nz(o.xy.mul(5)).mul(.4).add(.8));
   }).ElseIf(m.equal(13),()=>{ al.mulAssign(nz(o.xz.mul(6).add(o.y.mul(3))).mul(.3).add(.8)); al.mulAssign(sin(o.x.mul(40)).mul(fd(.025,px)).mul(.1).add(.9));
   }).ElseIf(m.equal(14),()=>{ // execution wall: concrete / brick, bullet pocks
    const q=o.xy,n=nz(q.mul(.8)).mul(.6).add(nz(q.mul(4)).mul(.4)),bz=ss(.55,.62,nz(q.mul(.4).add(2)));
    al.assign(mix(vec3(.5,.48,.44).mul(det('plaster',q.mul(.5),.6)),vec3(.43,.27,.2),bz));
    const br=fract(vec2(q.x.div(.24).add(floor(q.y.div(.08)).mul(.5)),q.y.div(.08))); al.mulAssign(float(1).sub(max(ln(br.x.sub(.5),.46,px.div(.24)),ln(br.y.sub(.5),.4,px.div(.08))).mul(bz).mul(fd(.08,px)).mul(.2)));
    al.mulAssign(n.mul(.35).add(.78));
    const cl=floor(q.div(.11)),hh=h21(cl),f=fract(q.div(.11)).sub(.5),band=ss(.5,1,o.y).mul(ss(2.2,1.6,o.y)),pk=step(float(1).sub(band.mul(.35)),hh),d=length(f.add(h21(cl.add(7)).sub(.5).mul(.4)));
    al.assign(mix(al,al.mul(1.25),pk.mul(ln(d.sub(.24),.05,px.div(.11))))); al.mulAssign(float(1).sub(pk.mul(.75).mul(ss(.2,.05,d)))); ao.mulAssign(float(1).sub(pk.mul(ss(.2,.06,d)).mul(.5)));
    al.mulAssign(float(1).sub(ss(.5,.85,nz(vec2(q.x.mul(1.5),q.y.mul(.12)))).mul(.35).mul(ss(0,.8,o.y))));
   }).ElseIf(m.equal(15),()=>{ al.mulAssign(nz(o.yz.mul(2)).mul(.3).add(.85)); gl.assign(.4);
   }).ElseIf(m.equal(16),()=>{ gl.assign(.1);
   }).ElseIf(m.equal(17),()=>{ // calendar
    const uv=vec2(o.x.sub(.78).div(.34),o.y.sub(1.25).div(.5));
    If(uv.y.greaterThan(.7),()=>{ al.assign(mix(vec3(.62,.1,.07),vec3(.85,.7,.3),step(.5,nz(o.xy.mul(18)))).mul(nz(o.xy.mul(9)).mul(.2).add(.8))); })
    .Else(()=>{ const gc=fract(uv.mul(vec2(7,8.6))); al.mulAssign(float(1).sub(ln(length(gc.sub(.5)).sub(.1),.09,float(.2)).mul(step(.05,uv.y)).mul(.55))); });
   });
   If(pt.equal(1).and(inn.not()),()=>{ ao.assign(mix(float(.55),float(1),ss(.15,.9,o.y)).mul(select(o.y.greaterThan(2.45).and(N.y.lessThan(-.3)),float(.6),float(1)))); });// contact AO: wall foot · under the eaves
   If(pt.equal(3).or(pt.equal(4)),()=>{ ao.mulAssign(mix(float(.6),float(1),ss(0,.5,o.y))); });
   If(inn.and(m.equal(1)),()=>{ // interior contact shadows: wall foot · ceiling corner · wall corners
    ao.assign(mix(float(.5),float(1),ss(FY,FY+.5,o.y)).mul(mix(float(.72),float(1),ss(2.4,2.1,o.y))));
    const cd=select(abs(qn.z).greaterThan(.5),min(min(float(HW-.13).sub(abs(o.x)),abs(o.x.add(1.4)).sub(.13)),abs(o.x.sub(1.8)).sub(.13)),min(float(HD-.13).sub(abs(o.z)),abs(o.z.add(.6)).sub(.13)));
    ao.mulAssign(mix(float(.7),float(1),ss(0,.55,cd)));
   });
   { // E1 ground relief → normal: height hb (screen derivatives solved on world xz, weak at grazing angles by itself) · derivatives at the top level
    const dpx=dFdx(P),dpy=dFdy(P),dhx=dFdx(hb),dhy=dFdy(hb),dt=dpx.x.mul(dpy.z).sub(dpx.z.mul(dpy.x)),p2=px.mul(px);
    const gs=vec2(dpy.z.mul(dhx).sub(dpx.z.mul(dhy)),dpx.x.mul(dhy).sub(dpy.x.mul(dhx))).mul(dt.div(dt.mul(dt).add(p2.mul(p2).mul(.02)))).clamp(-1.5,1.5);
    If(m.lessThan(.5),()=>{ const Nw=normalize(N.div(max(N.y,.2)).sub(vec3(gs.x,0,gs.y))).toVar(); V.nv.assign(normalize(cameraViewMatrix.mul(vec4(Nw,0)).xyz)); N.assign(Nw); });
   }
   If(m.lessThan(.5),()=>{ const fr=fz.clamp(0,1).mul(float(1).sub(wt)),sp=step(.93,h21(floor(P.xz.mul(160)))).mul(fd(.006,px)).mul(fr);// frost: blue-white rime · a few glints
    al.assign(mix(al.mul(U.kg),vec3(.6,.63,.68),fr.mul(.6))); gl.assign(max(gw,fr.mul(.2).add(sp.mul(.5))));// frost in the shade · puddle gloss
    If(gl.greaterThan(.2),()=>{ const Rf=S.reflect(E.negate(),N); ao.mulAssign(mix(float(1),ss(0,.35,Rf.y).mul(.5).add(.5),ss(.2,.8,gl))); });// wet ground / water: a grazing reflection meets the houses and hills, not the open sky (the env map has only the sky) → specular horizon occlusion · SSR adds the real ones
    If(wt.greaterThan(.001),()=>{ const Rf=S.reflect(E.negate(),N),sk=skyBase(vec3(Rf.x,abs(Rf.y),Rf.z)),nv=max(dot(N,E),0); em.addAssign(mix(sk,vec3(dot(sk,vec3(.3,.5,.2))),.8).mul(.62).mul(wt).mul(pow(float(1).sub(nv),4).mul(.12).add(.02)).mul(GU.indoor.mul(-.88).add(1)).mul(U.kp)); });// puddles mirror the grey sky (old shader)
   });
   If(inn,()=>{ // interior: daylight through the door and windows (house space) — the old main light inside, now an emissive fill; ambient env light is cut by the AO
    const e=inDay(o,select(bk,qn.negate(),qn),Dh.x);
    em.addAssign(al.mul(e).mul(ao).mul(U.kin)); em.addAssign(al.mul(fireL(P,N)).mul(.25)); ao.mulAssign(.3);
   }).Else(()=>{ em.addAssign(al.mul(fireL(P,N))); });
   V.al.assign(al); V.gl.assign(gl); V.ao.assign(ao); V.em.assign(em);
   return vec4(V.al,1);
  })();
  const haze=Fn(()=>{ // smoky air while the village burns (old fs end) → fog (sky3 fogAt)
   const P=positionWorld,sm=U.s.x.mul(float(1).sub(exp(length(P.sub(cameraPosition)).mul(-.012))));
   return vec4(fogAt(mix(output.rgb,vec3(.09,.06,.05),sm.mul(.55)),P),output.a);
  })();
  const main=new T3.MeshStandardNodeMaterial({ roughness: .9,metalness: 0 }); main.name='village'; main.side=T3.DoubleSide;
  main.colorNode=col; main.roughnessNode=rough(V.gl); main.metalnessNode=float(0); main.aoNode=V.ao; main.emissiveNode=V.em; main.normalNode=select(mR.lessThan(.5),expression('viNv','vec3'),NF);// ground: relief normal (E1) — read by name: the normal is built in its own sub-build, where the var node would become a new variable
  if (TL) { main.fog=false; main.outputNode=haze; }
  const grass=new T3.MeshStandardNodeMaterial({ roughness: .92,metalness: 0 }); grass.name='village.grass'; grass.side=T3.DoubleSide;
  { const gt=attribute('gt','float'),hy=positionGeometry.y,vG=varying(vec2(gt,hy),'vViGt');
   grass.positionNode=Fn(()=>{ const pl=positionLocal,dl=length(pl.xz.sub(cameraPosition.xz)),fade=ss(U.gf.y,U.gf.x,dl),hi=fract(gt.mul(7.13)),w=sin(UT.mul(1.7).add(hi.mul(31)).add(pl.x.mul(.35)).add(pl.z.mul(.2))).mul(.6).add(sin(UT.mul(3.1).add(pl.z.mul(.7))).mul(.25));
    const sw=vec3(GU.wind.x,0,GU.wind.y).mul(w.add(.4)).mul(hy.mul(hy)).mul(select(gt.greaterThan(1.5),float(.05),float(.45)));
    return pl.add(sw).sub(vec3(0,fade.oneMinus().mul(.8),0)); })();
   grass.colorNode=Fn(()=>{ const k=vG.x,hi=fract(k.mul(7.13)),h=vG.y,st=k.greaterThan(1.5),P=positionWorld,n=nz(P.xz.mul(.8));
    const dry=mix(vec3(.42,.35,.19),vec3(.62,.52,.3),hi).mul(n.mul(.3).add(.85)),stub=mix(vec3(.5,.42,.25),vec3(.62,.53,.32),hi);
    const base=select(st,stub,mix(dry,vec3(.24,.24,.12),step(.82,hi).mul(.6)));
    return vec4(base.mul(mix(float(.45),float(1),ss(0,select(st,float(.18),float(.5)),h))),1); })();
   grass.aoNode=ss(0,.35,vG.y).mul(.5).add(.5); grass.normalNode=normalViewGeometry;// up-ish blade normals on both faces (no back-face flip → no dark undersides)
  }
  const smoke=new T3.MeshBasicNodeMaterial(); smoke.name='village.smoke';
  smoke.blending=T3.CustomBlending; smoke.blendEquation=smoke.blendEquationAlpha=T3.AddEquation; smoke.blendSrc=smoke.blendSrcAlpha=T3.OneFactor; smoke.blendDst=smoke.blendDstAlpha=T3.OneMinusSrcAlphaFactor; smoke.premultipliedAlpha=false; smoke.transparent=true; smoke.depthWrite=false; smoke.fog=false; smoke.lights=false; smoke.side=T3.DoubleSide;
  { const pk=attribute('pk','vec2'),k=pk.x.toInt(),j=pk.y,B=U.ch.element(k),Q=U.cs,h=h33(vec3(j,pk.x,5.3)),bk=U.d.element(k).y,bn=step(.02,bk).mul(step(.5,B.w)),per=mix(float(14),float(8),bn),ph=fract(j.div(NPF).add(UT.div(per)).add(h.x.mul(.3).div(NPF)));// bn: the house burns → its puffs leave the roof (fire xyz) as flames → thick dark smoke
   const F=U.f.element(k),y=mix(Q.y,float(15),bn).mul(pow(ph,.75)),wd=pow(ph,.8).mul(1.5).add(.2).add(bn.mul(pow(float(1).sub(ph),2).mul(6))),dr=vec3(GU.wind.x,0,GU.wind.y).mul(y.mul(Q.z).mul(.55)),c=mix(B.xyz,F.xyz.add(vec3(0,-.35,0)),bn).add(dr).add(vec3(h.y.sub(.5).mul(wd).mul(.7),y,h.z.sub(.5).mul(wd).mul(.7)));
   const sz=pow(ph,.7).mul(1.4).add(.18).mul(h.y.mul(.4).add(.8)).mul(bn.mul(1.5).add(1)),f=normalize(cameraPosition.sub(c)),rr=normalize(cross(vec3(0,1,0),f)),up=cross(f,rr);
   const q0=positionGeometry.xy,an=h.z.mul(6.28).add(UT.mul(.05).mul(h.x.sub(.5))),q=vec2(q0.x.mul(cos(an)).sub(q0.y.mul(sin(an))),q0.x.mul(sin(an)).add(q0.y.mul(cos(an))));
   const live=B.w.greaterThan(.5).and(Q.x.greaterThan(.01).or(bn.greaterThan(.5))),w=c.add(rr.mul(q.x).add(up.mul(q.y)).mul(sz)),al=ss(0,.06,ph).mul(float(1).sub(ss(.35,1,ph))).mul(mix(Q.x,bk.mul(1.6).min(1),bn)),vF=varying(vec2(bn,ss(.3,.03,ph).mul(bk.mul(2).min(1)).mul(bn)),'vViPf');
   smoke.vertexNode=select(live,cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w,1)),vec4(0,0,2,1));// stateless puffs (instance id + time) · chimneys without a house off screen
   const vU=varying(q0,'vViPu'),vW=varying(w,'vViPw'),vB=varying(vec3(al,ph,h.x),'vViPb'),vR=varying(rr,'vViPr'),vUp=varying(up,'vViPup');
   smoke.outputNode=Fn(()=>{ const d=length(vU),n=fbm4(vU.mul(1.5).add(vB.z.mul(17))),a=ss(1,.2,d.add(n.sub(.5).mul(.9))).mul(vB.x).mul(.42).mul(step(d,1));
    const Nn=normalize(vR.mul(vU.x).add(vUp.mul(vU.y)).add(normalize(cameraPosition.sub(vW)).mul(sqrt(max(float(1).sub(d.mul(d)),0)))));
    const sh=mix(float(.55),float(.7),ss(0,.6,vB.y)).mul(n.mul(.4).add(.8)),c0=vec3(sh).mul(vec3(.92,.94,1)).mul(ambAt(Nn).mul(1.3).add(USC.mul(max(dot(Nn,USD),0).mul(.6).add(.3)).mul(.5)));
    const fa=vF.y.mul(ss(1,.1,d.add(n.sub(.5).mul(.7)))),c1=mix(c0.mul(mix(float(1),float(.32),vF.x)),vec3(1,.42,.1).mul(n.mul(2.4).add(1.8)),fa);// flame core at the roof · dark smoke above
    return vec4(fogAt(c1,vW).mul(a.add(fa.mul(.5)).min(1)),a.mul(float(1).sub(fa.mul(.6)))); })(); }
  const kitMat=(src,kind)=>{ // skw/village_house (A4: one atlas base · normal · ORM) → house (walls · interior · door · jar = part 1/2/3 in iext.x: burn · interior daylight like the procedural) · roof (A tiles / B tin by the house's iext.y, the procedural rule; tin toned down: less saturated rust, matte, flatter corrugation from afar) · bulb
   const m=new T3.MeshStandardNodeMaterial({ roughness: 1,metalness: 0 }); m.name='village.kit.'+kind;
   if (TL) { m.fog=false; m.outputNode=haze; }
   if (kind==='bulb') { m.color.setRGB(.95,.93,.85); m.roughness=.12; m.emissive.setRGB(.45,.38,.25); return m; }
   for (const k of ['map','roughnessMap','metalnessMap','aoMap']) m[k]=src[k]||null;
   m.color.copy(src.color); m.roughness=src.roughness; m.metalness=src.metalness; m.aoMapIntensity=src.aoMapIntensity;
   const ex=varying(attribute('iext','vec4'),'vVkExt'),rf=kind==='roof',tin=rf?step(.45,ex.y).mul(U.kt):float(0),KV={ em: vec3(0).toVar('vkEm'),ao: float(1).toVar('vkAo') };
   m.colorNode=Fn(()=>{
    const o=positionGeometry,P=positionWorld,pt=round(ex.x),Dh=U.d.element(round(ex.z).toInt()),burn=select(pt.equal(1),Dh.y,float(0)),px=length(fwidth(P)).add(1e-4),N=normalWorldGeometry;
    const al=materialColor.rgb.toVar(),em=vec3(0).toVar(),ao=materialAO.toVar();
    if (rf) { al.mulAssign(1.2); al.assign(mix(al,mix(vec3(lum(al)),al,.7).mul(.9),tin)); roofBurn(o,burn,ex.z,al,em,px); em.addAssign(al.mul(fireL(P,N))); }// roof: a touch lighter (reads black under the grey sky) · tin: rust patches less saturated
    else { const inn=pt.equal(1).and(abs(o.x).lessThan(HW-.07)).and(abs(o.z).lessThan(HD-.07)).and(o.y.lessThan(2.41)).and(o.y.greaterThan(.25));
     If(inn,()=>{ em.addAssign(al.mul(inDay(o,normalGeometry,Dh.x)).mul(ao).mul(U.kin)); em.addAssign(al.mul(fireL(P,N)).mul(.25)); ao.mulAssign(.3); })
     .Else(()=>{ al.mulAssign(float(1).sub(burn.mul(ss(1.2,2.6,o.y.add(nz(vec2(o.x.add(o.z.mul(.83)),o.y).mul(.8)).mul(.5)))).mul(.7))); em.addAssign(al.mul(fireL(P,N))); }); }
    KV.em.assign(em); KV.ao.assign(ao);
    return vec4(al,1);
   })();
   m.emissiveNode=KV.em; m.aoNode=KV.ao;
   if (src.normalMap) m.normalNode=normalMap(texture(src.normalMap),vec2(src.normalScale.x,src.normalScale.y).mul(rf?mix(float(1),ss(70,15,length(positionWorld.sub(cameraPosition))).mul(.5).add(.1),tin):float(1)));
   if (rf) { m.metalnessNode=materialMetalness.mul(tin.mul(-.55).add(1)); m.roughnessNode=max(materialRoughness,tin.mul(.48)); }
   return m;
  };
  const envOf=src=>Fn(()=>{ const c=src,g=lum(c),k=U.env.x.mul(ss(.6,1.2,GU.cloud)); return mix(c,vec3(g).mul(U.env.yzw),k); })();// overcast: the sky light turns grey (old shader: ambient mixed to its grey · warm tint); the PMREM context (uv · level) passes through to the scene's pmremTexture
  /* E3 담 (skw/village_wall) + E6 소품 (skw/village_props): 정점색 R = 습기 (8 끝면: 나이테 반지름 0 속 .. 1 껍질) · G = 종류/15 · B = 조각 난수 · A = 담: 깨진 자리 깊이 (0 겉 .. 1 = 5 cm) / 소품: 나뭇결 축 (0 x · .5 y · 1 z) · o = 모듈 / 소품 좌표 (m)
     종류: 0 시멘트 미장 · 1 깨진 블록 · 2 갓돌 · 3 기초 · 4 막돌 · 5 진흙 · 6 다듬은 나무 · 7 전봇대 나무 · 8 나무 끝면 · 9 녹슨 쇠 · 10 줄 · 11 사기 애자 · 12 함석 · 13 석회 몰탈 · 14 우물물 · 15 새로 떨어진 미장 */
  const wC=varying(attribute('color','vec4'),'vVwC'),WV={ ao: float(1).toVar('vwAo'),gl: float(.03).toVar('vwGl'),mt: float(0).toVar('vwMt') };
  const wUV=()=>{ const A=abs(normalWorldGeometry),P=positionWorld; return select(A.y.greaterThan(max(A.x,A.z)),P.xz,select(A.x.greaterThan(A.z),P.zy,P.xy)); };// 세계 축 투영
  const grain=(o,ax,pr)=>{ // 나뭇결: 축 방향 좌표 al · 단면 c1 c2 → 긴 결 (g1 ≈ 7 mm · g2 넓은 띠) · 마른 갈라짐 ck (축 따라 긴 가는 금, 군데군데)
   const al=select(ax.lessThan(.5),o.x,select(ax.lessThan(1.5),o.y,o.z)),c1=select(ax.lessThan(.5),o.y,o.x),c2=select(ax.greaterThan(1.5),o.y,o.z),gs=c1.add(c2),gd=c1.sub(c2);
   const g1=nz(vec2(al.mul(1.3).add(pr.mul(91)),gs.mul(150))).mul(.6).add(nz(vec2(al.mul(.9).add(pr.mul(53)),gd.mul(130))).mul(.4)),g2=nz(vec2(al.mul(.7).add(pr.mul(37)),gs.mul(55)));
   const ck=float(1).sub(ss(0,.03,abs(nz(vec2(al.mul(.42).add(pr.mul(71)),gs.mul(30).add(gd.mul(9)))).sub(.5)))).mul(ss(.4,.55,nz(vec2(al.mul(.25),gs.mul(8)).add(pr.mul(23)))));
   return { al,c1,c2,g1,g2,ck };
  };
  const pockL=(uv,o,N,cs,dens,sd,rmax)=>{ // 총탄 자국 한 겹 (처형 벽 광장 쪽 .5~2.2 m 띠): 칸 (cs m) 마다 확률 · 들쭉날쭉한 테 → cr 어두운 구멍 · rg 떨어져 나간 테 (새 미장) · hz 먼지 테 · h 깊이 (m)
   const g=uv.div(cs),cl=floor(g),hh=h21(cl.add(sd)),band=ss(.5,1,o.y).mul(ss(2.25,1.6,o.y)).mul(step(.5,N.x.negate()));
   const on=step(float(1).sub(band.mul(dens)),hh),q=fract(g).sub(.5).sub(vec2(h21(cl.add(sd+7.1)),h21(cl.add(sd+3.3))).sub(.5).mul(.2));
   const rr=h21(cl.add(sd+5.7)).mul(.5).add(.5).mul(rmax),a=atan(q.y,q.x),wb=sin(a.mul(3).add(hh.mul(50))).mul(.1).add(sin(a.mul(7).add(hh.mul(23))).mul(.07)).add(sin(a.mul(13).add(hh.mul(9))).mul(.05));// 들쭉날쭉 (별 모양 아님)
   const d=length(q).div(rr),dc=d.mul(wb.mul(.5).add(1)),dr=d.mul(wb.mul(1.15).add(1));
   return { cr: ss(.42,.2,dc).mul(on),rg: ss(1.75,1.15,dr).mul(ss(.2,.45,dc)).mul(on),hz: ss(2.2,1.4,dr).mul(on),h: ss(.48,0,dc).mul(-.012).add(ss(1.7,1.1,dr).mul(-.003)).mul(on) };
  };
  const pocks=(uv,o,N)=>{ const a=pockL(uv,o,N,.11,.3,0,.17),b=pockL(uv.add(.37),o,N,.27,.2,11,.17); return { cr: max(a.cr,b.cr),rg: max(a.rg,b.rg),hz: max(a.hz,b.hz),h: a.h.add(b.h) }; };
  const wall=new T3.MeshStandardNodeMaterial({ roughness: .95,metalness: 0 }); wall.name='village.wall';
  wall.colorNode=Fn(()=>{
   const P=positionWorld,o=positionGeometry,N=normalWorldGeometry,px=length(fwidth(P)).add(1e-4).toVar('vwPx'),k=round(wC.y.mul(15)).toVar('vwK'),pr=wC.z,uv=wUV().toVar('vwUv'),up=ss(.45,.9,N.y);
   const n=nz(uv.mul(.9)).mul(.5).add(nz(uv.mul(3.7)).mul(.3)).add(nz(uv.mul(11)).mul(.2).mul(fd(.1,px))).toVar('vwN');
   const al=vec3(.5).toVar('vwAl'),ao=float(1).toVar('vwAo0'),gl=float(.03).toVar('vwGl0'),mt=float(0).toVar('vwMt0'),cav=wC.w.clamp(0,1);
   If(k.lessThan(.5),()=>{ // 시멘트 미장 + 오래된 석회칠: 얼룩 · 빗물 줄 · 잔금 · 총탄 자국 (처형 벽 광장 쪽 .5~2.2 m 띠)
    al.assign(vec3(.5,.49,.455).mul(det('plaster',uv.mul(.8),.75)).mul(n.mul(.2).add(.9)));// 시멘트 미장 (회색)
    const lw=ss(.47,.52,nz(uv.mul(1.3).add(3)).mul(.6).add(nz(uv.mul(4.7)).mul(.25)).add(nz(uv.mul(13)).mul(.15).mul(fd(.05,px))));// 남은 석회칠 조각 (벗겨진 가장자리는 또렷 · 잘게 부서짐)
    al.assign(mix(al,vec3(.65,.64,.6).mul(det('plaster',uv.mul(1.9),.45)),lw.mul(.7)));
    al.assign(mix(al,vec3(.25,.25,.21),ss(.5,.85,nz(vec2(uv.x.mul(2.3),o.y.mul(.07)))).mul(ss(.8,2.5,o.y)).mul(.38)));// 갓돌에서 흘러내린 빗물 · 이끼 줄
    const cr=abs(nz(uv.mul(vec2(3.1,2.2)).add(7)).sub(.5)).add(nz(uv.mul(17)).mul(.03));
    al.mulAssign(float(1).sub(ln(cr.sub(.006),.0025,px.mul(.6)).mul(ss(.55,.7,nz(uv.mul(.6).add(11)))).mul(fd(.02,px)).mul(.4)));// 잔금 (가는 실금, 군데군데)
    const pk=pocks(uv,o,N),fs=fd(.05,px);// E6: 동그란 점 대신 — 어두운 구멍 + 밝게 떨어져 나간 미장 테 + 먼지 테
    al.assign(mix(al,al.mul(1.07),pk.hz.mul(.5).mul(fs)));
    al.assign(mix(al,vec3(.68,.665,.62).mul(det('plaster',uv.mul(2.3),.7)),pk.rg.mul(.9).mul(fs)));
    al.assign(mix(al,al.mul(.22),pk.cr.mul(.9).mul(fs))); ao.mulAssign(float(1).sub(pk.cr.mul(.5).mul(fs)));
   }).ElseIf(k.equal(1),()=>{ // 깨진 자리: 시멘트 블록 (40 × 20 cm, 엇갈려 쌓음 · 줄눈) — 새로 깨진 면: 밝고 거친 골재 · 깊을수록 어둡게 (A)
    const bq=vec2(o.x.div(.4).add(floor(o.y.div(.2)).mul(.5)),o.y.div(.2)),jt=float(1).sub(ln(fract(bq.x).sub(.5),.47,px.div(.4)).mul(ln(fract(bq.y).sub(.5),.44,px.div(.2))));
    al.assign(vec3(.56,.545,.51).mul(det('concrete',uv.mul(1.9),1)).mul(h21(floor(bq)).mul(.16).add(.9)).mul(n.mul(.16).add(.92)));
    al.mulAssign(float(1).sub(step(.83,nz(uv.mul(60))).mul(.35).mul(fd(.01,px))));// 굵은 골재 알갱이
    al.assign(mix(al,vec3(.62,.6,.55).mul(det('plaster',uv.mul(2),.5)),jt.mul(fd(.05,px)).mul(.7)));
    al.mulAssign(float(1).sub(cav.mul(.25))); ao.mulAssign(float(1).sub(jt.mul(.25)).mul(float(1).sub(cav.mul(.3))));
   }).ElseIf(k.lessThan(3.5),()=>{ // 갓돌 · 기초 콘크리트: 위 면 이끼 · 먼지
    al.assign(vec3(.47,.46,.43).mul(det('concrete',uv.mul(.9),.9)).mul(n.mul(.25).add(.85)).mul(select(k.equal(3),float(.82),float(1))));
    al.assign(mix(al,vec3(.3,.31,.25).mul(det('rock',uv.mul(2),.6)),up.mul(ss(.48,.75,nz(uv.mul(2.5).add(4)))).mul(.55)));
   }).ElseIf(k.equal(4),()=>{ // 막돌: 돌마다 화강암 회색 ~ 갈색 · 지의류 점
    al.assign(mix(vec3(.43,.41,.38),vec3(.38,.32,.26),fract(pr.mul(7.3))).mul(mix(float(.72),float(1.12),fract(pr.mul(3.1)))).mul(det('rock',uv.mul(1.6),.38)).mul(det('concrete',uv.mul(2.3).add(pr.mul(7)),.5)).mul(n.mul(.24).add(.88)));
    al.mulAssign(step(.72,nz(uv.mul(47).add(pr.mul(13)))).mul(.14).sub(step(.74,nz(uv.mul(43).add(pr.mul(29).add(5)))).mul(.16)).mul(fd(.006,px)).add(1));// E6: 화강암 알갱이 (가까이서 금 간 무늬 대신)
    al.assign(mix(al,vec3(.56,.56,.5),step(.8,nz(uv.mul(9).add(pr.mul(40)))).mul(.4)));
   }).ElseIf(k.equal(5),()=>{ al.assign(vec3(.38,.3,.21).mul(det('dirt',uv.mul(.9),.85)).mul(n.mul(.3).add(.8))); ao.mulAssign(.85);// 진흙 (줄눈 · 속)
   }).ElseIf(k.lessThan(7.5),()=>{ // 6 다듬은 나무 (우물 틀) · 7 전봇대 (방부유로 검은 밑동 → 위로 바랜 회갈색): 결 · 마른 갈라짐 · 이끼
    const w=grain(o,round(wC.w.mul(2)),pr),pl=k.equal(7);
    const wx=ss(.35,.75,nz(uv.mul(.7).add(pr.mul(40)))).mul(.6).add(up.mul(.3)).add(select(pl,ss(1.5,6,o.y).mul(.5),float(0))).clamp(0,1);// 바램 (윗면 · 높이)
    const brown=select(pl,mix(vec3(.15,.115,.085),vec3(.3,.235,.175),ss(.3,2.8,o.y)),vec3(.28,.225,.17)),grey=select(pl,vec3(.4,.37,.33),vec3(.4,.39,.36));
    const st=nz(vec2(w.al.mul(.8).add(pr.mul(17)),w.c1.add(w.c2).mul(40)));// 축 따라 긴 비바람 얼룩
    al.assign(mix(brown,grey,wx).mul(w.g1.sub(.5).mul(1.1).mul(fd(.012,px)).add(1)).mul(w.g2.sub(.5).mul(.5).add(1)).mul(st.sub(.5).mul(.45).add(1)).mul(pr.mul(.2).add(.9)));
    const ck=w.ck.mul(fd(.012,px)); al.mulAssign(float(1).sub(ck.mul(.7))); ao.mulAssign(float(1).sub(ck.mul(.5)));
    al.assign(mix(al,vec3(.2,.24,.12).mul(n.mul(.4).add(.7)),ss(.55,.8,nz(uv.mul(3).add(pr.mul(9)))).mul(up.add(ss(.6,.1,o.y)).clamp(0,1)).mul(select(pl,float(.2),float(.45)))));// 이끼 (윗면 · 밑동)
    gl.assign(.05);
   }).ElseIf(k.equal(8),()=>{ // 나무 끝면 (톱으로 자른 면): 나이테 (R) · 갈라짐 · 속 · 바램
    const w=grain(o,round(wC.w.mul(2)),pr),r=wC.x,cc=vec2(w.c1,w.c2);
    const rl=ss(.12,.04,abs(fract(r.mul(7).add(nz(cc.mul(90)).mul(.6)).add(pr.mul(3))).sub(.5))).mul(fd(.004,px));
    al.assign(vec3(.47,.41,.32).mul(float(1).sub(rl.mul(.3))).mul(mix(float(1),float(.72),ss(.55,1,r))).mul(float(1).sub(ss(.15,0,r).mul(.25))).mul(n.mul(.15).add(.92)));
    const ckE=float(1).sub(ss(0,.03,abs(nz(cc.mul(26).add(pr.mul(60))).sub(.5)))).mul(ss(.15,.35,r)).mul(fd(.004,px));
    al.mulAssign(float(1).sub(ckE.mul(.75))); ao.mulAssign(float(1).sub(ckE.mul(.4)));
    al.assign(mix(al,vec3(.34,.33,.3),ss(.4,.8,nz(uv.mul(2).add(pr.mul(20)))).mul(.5)));
   }).ElseIf(k.equal(9),()=>{ // 녹슨 쇠 (볼트 · 띠쇠 · 고리 · 지선 · 발판)
    const ru=ss(.4,.7,nz(uv.mul(9).add(pr.mul(30))).mul(.6).add(nz(uv.mul(31)).mul(.4)));
    al.assign(mix(vec3(.085,.075,.068),mix(vec3(.28,.14,.065),vec3(.4,.21,.08),nz(uv.mul(23))),ru).mul(n.mul(.2).add(.9)));
    gl.assign(mix(float(.32),float(.06),ru)); mt.assign(mix(float(.55),float(0),ru));
   }).ElseIf(k.equal(10),()=>{ // 줄: 꼬인 가닥 (축 따라 비스듬히) · 때
    const w=grain(o,round(wC.w.mul(2)),pr),rd=abs(fract(w.al.add(w.c1.add(w.c2).mul(.9)).div(.016)).sub(.5)).mul(2);
    al.assign(mix(vec3(.25,.21,.15),vec3(.46,.39,.27),n).mul(mix(float(1),rd.mul(.5).add(.6),fd(.006,px)))); ao.mulAssign(mix(float(1),rd.mul(.35).add(.7),fd(.006,px)));
   }).ElseIf(k.equal(11),()=>{ // 사기 애자: 흰 유약 · 아래쪽과 홈의 때 · 빗물 줄
    al.assign(vec3(.7,.69,.64).mul(float(1).sub(ss(.1,-.6,N.y).mul(.45))).mul(float(1).sub(ss(.5,.8,nz(vec2(uv.x.mul(9),o.y.mul(3)))).mul(.25)))); gl.assign(.62);
   }).ElseIf(k.equal(12),()=>{ // 함석 (두레박 · 번호판): 아연 꽃무늬 · 흰 녹 · 아래쪽 붉은 녹 (R)
    const ru=ss(.45,.85,wC.x.add(nz(uv.mul(7)).sub(.5).mul(.6)));
    al.assign(mix(vec3(.4,.41,.4).mul(h21(floor(uv.mul(38))).mul(.16).add(.92)),vec3(.55,.55,.52),ss(.55,.75,nz(uv.mul(4).add(pr.mul(17)))).mul(.5)));
    al.assign(mix(al,vec3(.27,.16,.09).mul(n.mul(.4).add(.8)),ru)); gl.assign(mix(float(.35),float(.08),ru)); mt.assign(mix(float(.5),float(0),ru));
   }).ElseIf(k.equal(13),()=>{ // 석회 몰탈 (우물 돌 사이 · 속벽)
    al.assign(vec3(.47,.455,.415).mul(det('concrete',uv.mul(1.7),.9)).mul(n.mul(.25).add(.85))); al.mulAssign(float(1).sub(step(.82,nz(uv.mul(55))).mul(.25).mul(fd(.01,px)))); ao.mulAssign(.9);
   }).ElseIf(k.equal(14),()=>{ al.assign(vec3(.01,.013,.013)); ao.assign(.12); gl.assign(.86);// 우물물: 깊고 어두움 (하늘만 조금 비침)
   }).Else(()=>{ // 15 새로 떨어져 나간 미장 (총탄 · 파편 테): 석회칠 · 때 없음 · 거친 모래 · 밝은 시멘트색 · 깊을수록 어둡게 (A)
    al.assign(vec3(.67,.65,.6).mul(det('plaster',uv.mul(2.6),.85)).mul(n.mul(.14).add(.93))); al.mulAssign(float(1).sub(step(.8,nz(uv.mul(75).add(5))).mul(.3).mul(fd(.008,px))));
    al.mulAssign(float(1).sub(cav.mul(.25))); ao.mulAssign(float(1).sub(cav.mul(.25)));
   });
   const wet=select(k.equal(8).or(k.equal(14)),float(0),float(1)),dm=wC.x.add(nz(uv.mul(2.3)).sub(.5).mul(.45)).clamp(0,1).mul(wet);// 습기: 바닥에서 올라온 축축한 띠 · 흙 튄 자국 · 푸른 이끼 (끝면 · 물 빼고)
   al.mulAssign(mix(float(1),float(.52),ss(.25,.72,dm))); al.assign(mix(al,vec3(.17,.19,.13).mul(n.mul(.4).add(.7)),ss(.6,.95,dm).mul(.35)));
   al.assign(mix(al,vec3(.27,.21,.15).mul(det('dirt',uv.mul(3),.7)),ss(.45,.05,o.y).mul(ss(.4,.7,nz(uv.mul(5)))).mul(.6).mul(wet)));
   ao.mulAssign(mix(float(.55),float(1),ss(-.25,.45,o.y))); gl.assign(max(gl,mix(float(.03),float(.13),ss(.45,.85,dm))));
   WV.ao.assign(ao); WV.gl.assign(gl); WV.mt.assign(mt);
   return vec4(al,1);
  })();
  wall.aoNode=WV.ao; wall.roughnessNode=rough(WV.gl); wall.metalnessNode=WV.mt;
  wall.normalNode=Fn(()=>{ // 범프: 타일 밝기 · 총탄 구멍 · 나뭇결 · 줄 꼬임 → 화면 미분 (분기 없음)
   const c4=attribute('color','vec4'),k=round(c4.y.mul(15)),uv=wUV(),o=positionGeometry,hp=lum(TX.plaster.sample(uv.mul(.8)).rgb),hc=lum(TX.concrete.sample(uv.mul(1.3)).rgb),hr=lum(TX.rock.sample(uv.mul(1.6)).rgb),hd=lum(TX.dirt.sample(uv.mul(.9)).rgb);
   const pk=pocks(uv,o,normalWorldGeometry),w=grain(o,round(c4.w.mul(2)),c4.z),rd=abs(fract(w.al.add(w.c1.add(w.c2).mul(.9)).div(.016)).sub(.5));
   const h=select(k.lessThan(.5),hp.mul(.012).add(nz(uv.mul(1.1)).mul(.018)).add(pk.h),select(k.lessThan(3.5),hc.mul(.02),select(k.equal(4),hr.mul(.04),select(k.equal(5),hd.mul(.03),
    select(k.lessThan(7.5),w.g1.mul(.003).add(w.g2.mul(.002)).sub(w.ck.mul(.006)),select(k.equal(8),nz(vec2(w.c1,w.c2).mul(40)).mul(.003),select(k.equal(9),hr.mul(.012),select(k.equal(10),rd.mul(.006),
    select(k.equal(13),hc.mul(.025),select(k.equal(15),hp.mul(.02).add(nz(uv.mul(30)).mul(.004)),float(0)))))))))));
   const p=S.positionView,nv=normalViewGeometry,dpx=dFdx(p),dpy=dFdy(p),r1=cross(dpy,nv),r2=cross(nv,dpx),det2=dot(dpx,r1),dh=vec2(dFdx(h),dFdy(h));
   return normalize(abs(det2).mul(nv).sub(det2.sign().mul(r1.mul(dh.x).add(r2.mul(dh.y)))));
  })();
  if (TL) { wall.fog=false; wall.outputNode=haze; }
  return { main,grass,smoke,envOf,kitMat,wall };
 };
 const banner=()=>{ // slogan board text (invented generic slogan) → canvas texture
  const cv=document.createElement('canvas'); cv.width=1024; cv.height=164; const x=cv.getContext('2d');
  x.fillStyle='rgba(0,0,0,0)'; x.clearRect(0,0,1024,164);
  x.strokeStyle='#e8d9a0'; x.lineWidth=6; x.strokeRect(14,14,996,136);
  x.fillStyle='#f3e6b0'; x.textAlign='center'; x.textBaseline='middle';
  x.font='bold 84px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","NanumGothic",sans-serif';
  x.fillText('위대한 령도자를 따라 앞으로!',512,86,960);
  return cv;
 };
 const DOOR=1,JARB=8,PINEB=-2;// build() batch order: [0] houses · [1] doors · … · [len−2] hill pines · [len−1] ground
 const mk3=()=>{ // draw objects: one InstancedMesh per build() batch (same build() · rnd() order → same batches) · doors = one InstancedMesh with CPU swing matrices
  try { const t=R3.banner=new T3.CanvasTexture(banner()); t.flipY=false; t.colorSpace=T3.SRGBColorSpace; t.generateMipmaps=false; t.minFilter=t.magFilter=T3.LinearFilter; t.name='village.banner'; } catch (e) { G.err('village banner '+e); R3.banner=new T3.DataTexture(new Uint8Array(4),1,1); R3.banner.needsUpdate=true; }
  const M=R3.mats=kit3(); R3.U=U3; const VF=new Float32Array(V),IB=new T3.InterleavedBuffer(VF,10);
  const A={ position: new T3.InterleavedBufferAttribute(IB,3,0),normal: new T3.InterleavedBufferAttribute(IB,3,3),color: new T3.InterleavedBufferAttribute(IB,3,6),mat: new T3.InterleavedBufferAttribute(IB,1,9) };
  const v3=new T3.Vector3(),geo=b=>{ let lo=1e9,hi=-1; for (let i=b.i0; i<b.i0+b.n; i++) { const v=X[i]; if (v<lo) lo=v; if (v>hi) hi=v; }
   const g=new T3.BufferGeometry(); for (const k in A) g.setAttribute(k,A[k]); g.setIndex(new T3.BufferAttribute(Uint32Array.from(X.slice(b.i0,b.i0+b.n)),1));
   const bx=new T3.Box3(),sp=new T3.Sphere(); for (let i=lo; i<=hi; i++) bx.expandByPoint(v3.fromArray(VF,i*10)); bx.getCenter(sp.center); let r=0; for (let i=lo; i<=hi; i++) r=max(r,sp.center.distanceToSquared(v3.fromArray(VF,i*10)));
   sp.radius=sqrt(r)+.05; g.boundingBox=bx; g.boundingSphere=sp; return g; };// bounds from the batch's own vertex range
  const root=R3.root=new T3.Group(); root.name='village'; root.matrixAutoUpdate=false; root.visible=false;
  B.forEach((b,bi)=>{
   const g=geo(b),m=new T3.InstancedMesh(g,M.main,b.c),ia=m.instanceMatrix.array,ex=new Float32Array(b.c*4);
   for (let k=0; k<b.c; k++) { const s=(b.f+k)*20; for (let j=0; j<16; j++) ia[k*16+j]=IN[s+j]; for (let j=0; j<4; j++) ex[k*4+j]=IN[s+16+j]; }
   g.setAttribute('iext',new T3.InstancedBufferAttribute(ex,4)); m.computeBoundingSphere(); m.boundingSphere.radius+=bi===DOOR?1.5:0; m.castShadow=!!(b.fl&1); m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='village#'+bi; b.m3=m; root.add(m); R3.batches.push(b);
  });
  const db=B[DOOR],dm=db.m3;// doors: base matrix per house + hinge swing (old vertex shader: rotate about the hinge, sag and tilt as it breaks)
  dm.instanceMatrix.setUsage(T3.DynamicDrawUsage);
  R3.door={ m: dm,base: [...Array(db.c)].map((_,k)=>new T3.Matrix4().fromArray(IN,(db.f+k)*20)),L: new T3.Matrix4(),W: new T3.Matrix4(),last: new Float32Array(db.c).fill(-9) };
  const pb=B[B.length+PINEB]; R3.pineB=pb; R3.pineM=new Float32Array(pb.c*16); for (let k=0; k<pb.c; k++) for (let j=0; j<16; j++) R3.pineM[k*16+j]=IN[(pb.f+k)*20+j];
  const pg=new T3.InstancedBufferGeometry(),pk=new Float32Array(10*NPF*2); pg.setAttribute('position',new T3.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),3)); pg.setIndex([0,1,2,2,1,3]);
  for (let k=0; k<10; k++) for (let j=0; j<NPF; j++) { pk[(k*NPF+j)*2]=k; pk[(k*NPF+j)*2+1]=j; }
  pg.setAttribute('pk',new T3.InstancedBufferAttribute(pk,2)); pg.instanceCount=10*NPF;
  const pl=R3.plume=new T3.Mesh(pg,M.smoke); pl.name='village.smoke'; pl.frustumCulled=false; pl.matrixAutoUpdate=false; pl.renderOrder=4; root.add(pl);
  H.forEach((h,k)=>{ const p=hw(h,[HW+.6,3.62,-1.6]); U3.ch.array[k].set(p[0],p[1],p[2],1); });// chimney tops (houses + office)
  G.scene.add(root);
  G.warm(B[0].m3); G.warm(pl);// one variant each (warm-up zoo)
  R3.ready=1;
 };
 const mkKit=g=>{ // skw/village_house (A4) in place of the procedural houses · doors · soy jars: same instance matrices and iext (house k · variant) → walls + roof_a | roof_b + interior per house, the door node on the door swing matrices (shared attribute), the jar on the 장독대 matrices · the procedural batches only hide (fallback = no kit / ?noassets=1)
  if (!g||!g.nodes||!R3.ready||R3.kit) return;
  const hb=R3.batches[0].m3,db=R3.door.m,jb=R3.batches[JARB].m3,hx=hb.geometry.attributes.iext,IV=new T3.Matrix4(),L=new T3.Matrix4(),M=R3.mats,mm={},out=[];
  const mat=(src,kind)=>{ const k=src&&/bulb|glass/i.test(src.name||'')?'bulb':kind; if (!mm[k]) { mm[k]=M.kitMat(src,k); R3.kitM.push(mm[k]); } return mm[k]; };
  const fgeo=(o,nd)=>{ const s=o.geometry,gq=new T3.BufferGeometry(); // float copy (the glb is quantized) baked into the node's frame (house space · hinge space for the door)
   for (const k of ['position','normal','tangent','uv']) { const a=s.attributes[k]; if (!a) continue; const f=new Float32Array(a.count*a.itemSize); for (let i=0; i<a.count; i++) for (let c=0; c<a.itemSize; c++) f[i*a.itemSize+c]=a.getComponent(i,c); gq.setAttribute(k,new T3.BufferAttribute(f,a.itemSize)); }
   if (s.index) gq.setIndex(s.index); L.multiplyMatrices(IV.copy(nd.matrixWorld).invert(),o.matrixWorld); gq.applyMatrix4(L); return gq; };
  const put=(name,kind,src,pick)=>{ const nd=g.nodes.get(name); if (!nd) return 0; nd.updateMatrixWorld(true);
   const ids=[]; for (let k=0; k<src.count; k++) if (!pick||pick(k)) ids.push(k); if (!ids.length) return 1;
   const sx=src.geometry.attributes.iext,ex=new Float32Array(ids.length*4); ids.forEach((k,i)=>{ for (let j=0; j<4; j++) ex[i*4+j]=sx.array[k*4+j]; });
   const xa=new T3.InstancedBufferAttribute(ex,4); let n=0;
   nd.traverse(o=>{ if (!o.isMesh) return; const gq=fgeo(o,nd); gq.setAttribute('iext',xa);
    const m=new T3.InstancedMesh(gq,mat(o.material,kind),ids.length); if (src===db) m.instanceMatrix=db.instanceMatrix; else ids.forEach((k,i)=>{ for (let j=0; j<16; j++) m.instanceMatrix.array[i*16+j]=src.instanceMatrix.array[k*16+j]; });
    m.computeBoundingSphere(); if (src===db) m.boundingSphere.radius+=1.5; m.castShadow=name!=='interior'; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='village.kit.'+name+'#'+n++; out.push(m); });
   return n; };
  const tin=k=>hx.array[k*4+1]>=.45;
  const ok=put('walls','house',hb)&&put('roof_a','roof',hb,k=>!tin(k))&&put('roof_b','roof',hb,tin)&&put('interior','house',hb)&&put('door','house',db)&&put('jar','house',jb);
  if (!ok) { for (const m of out) m.geometry.dispose(); G.err('[3D] village kit: node missing'); return; }
  const kg=new T3.Group(); kg.name='village.kit'; kg.matrixAutoUpdate=false; for (const m of out) kg.add(m); R3.root.add(kg);
  hb.visible=db.visible=jb.visible=false;
  const pc=g.empties&&g.empties.pt_chimney; if (pc) H.forEach((h,k)=>{ const p=hw(h,pc.p); U3.ch.array[k].set(p[0],p[1],p[2],1); });// smoke from the kit's chimney top
  R3.kit=kg; if (R3.envSrc) { const e=M.envOf(R3.envSrc); for (const m of R3.kitM) m.envNode=e; } for (const m of out) G.warm(m);
 };
 const WALLN='skw/village_wall',PROPN='skw/village_props';// E3 담 · E6 우물 + 전봇대
 const nodeGeo=(g,name)=>{ const nd=g.nodes.get(name); if (!nd) return null; const IV=new T3.Matrix4().copy(nd.matrixWorld).invert(); let o=null; nd.traverse(c=>{ if (!o&&c.isMesh&&c.geometry) o=c; }); if (!o) return null;// 노드 좌표 (m) float 형상 (glb 는 양자화)
  const s=o.geometry,q=new T3.BufferGeometry(); for (const k of ['position','normal','color']) { const a=s.attributes[k]; if (!a) continue; const f=new Float32Array(a.count*a.itemSize); for (let i=0; i<a.count; i++) for (let c=0; c<a.itemSize; c++) f[i*a.itemSize+c]=a.getComponent(i,c); q.setAttribute(k,new T3.BufferAttribute(f,a.itemSize)); }
  if (s.index) q.setIndex(s.index); q.applyMatrix4(IV.multiply(o.matrixWorld)); return q; };
 const putGlb=(grp,g,name,b,locs,pre)=>{ const q=nodeGeo(g,name); if (!q) return; const src=b.m3.instanceMatrix.array,n=b.c*locs.length,m=new T3.InstancedMesh(q,R3.mats.wall,n),ia=m.instanceMatrix.array,W=new T3.Matrix4(); let j=0;// 절차 배치의 인스턴스 행렬 × 모듈 자리
  for (let i=0; i<b.c; i++) for (const lm of locs) W.fromArray(src,i*16).multiply(lm).toArray(ia,j++*16);
  m.castShadow=true; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name=pre+name; m.computeBoundingSphere(); grp.add(m); };
 const wallMat=()=>{ const mat=R3.mats.wall; if (!R3.kitM.includes(mat)) { R3.kitM.push(mat); if (R3.envSrc) { mat.envNode=R3.mats.envOf(R3.envSrc); mat.needsUpdate=true; } } };
 const mkWall=g=>{ // E3 (skw/village_wall): 처형 벽 = 1.6 m 모듈 4 (a · b · a 180° · b 180°, 기둥이 양 끝과 1.6 m 마다) · 뒤 돌담 = 2.1 m 막돌 모듈 (SW 인스턴스 그대로) — 절차 배치는 숨김 (충돌 상자 그대로) · 없으면 절차 그대로
  if (!g||!g.nodes||!R3.ready||R3.wall||!R3.mats||!R3.mats.wall) return;
  const eb=R3.batches.find(b=>b.ew),sb=R3.batches.find(b=>b.sw); if (!eb||!sb||!['wall_a','wall_b','stone_a'].every(n=>g.nodes.get(n))) return;
  g.scene.updateMatrixWorld(true);
  const grp=new T3.Group(); grp.name='village.wall'; grp.matrixAutoUpdate=false;
  const LM=(x,yaw)=>new T3.Matrix4().fromArray(M4.trs([x,0,0],yaw));
  putGlb(grp,g,'wall_a',eb,[LM(-2.4,0),LM(.8,PI)],'village.wall.'); putGlb(grp,g,'wall_b',eb,[LM(-.8,0),LM(2.4,PI)],'village.wall.'); putGlb(grp,g,'stone_a',sb,[new T3.Matrix4()],'village.wall.');
  if (grp.children.length<3) { for (const m of grp.children) m.geometry.dispose(); return; }
  R3.root.add(grp); eb.m3.visible=sb.m3.visible=false; R3.wall=grp; wallMat();
  G.warm(grp.children[0]);
 };
 const mkProps=g=>{ // E6 (skw/village_props): 우물 (돌 테두리 · A자 틀 · 도르래 · 두레박 · 바닥돌) · 나무 전봇대 4 (팔목 · 애자 · 지선) — 절차 배치 (.wl · .pl) 의 인스턴스 행렬 그대로, 숨김 (ROUND 그대로) · 없으면 절차 그대로
  if (!g||!g.nodes||!R3.ready||R3.props||!R3.mats||!R3.mats.wall) return;
  const wb=R3.batches.find(b=>b.wl),pb=R3.batches.find(b=>b.pl); if (!wb||!pb||!['well','pole'].every(n=>g.nodes.get(n))) return;
  g.scene.updateMatrixWorld(true);
  const grp=new T3.Group(),I=[new T3.Matrix4()]; grp.name='village.props'; grp.matrixAutoUpdate=false;
  putGlb(grp,g,'well',wb,I,'village.props.'); putGlb(grp,g,'pole',pb,I,'village.props.');
  if (grp.children.length<2) { for (const m of grp.children) m.geometry.dispose(); return; }
  R3.root.add(grp); wb.m3.visible=pb.m3.visible=false; R3.props=grp; wallMat();
  G.warm(grp.children[0]);
 };
 const mkPine=g=>{ // common/pine (A2): pine_<a|b>_<lod1|card> under the procedural pines' own matrices (foot at the node origin, 8.4 m at scale 1 ≈ the procedural 8 m) · lod1 within 300 m of the plaza, cards beyond
  if (!g||!g.scene||!R3.ready) return;
  const by={},rel=new T3.Matrix4(); g.scene.updateMatrixWorld(true);
  g.scene.traverse(o=>{ if (!o.isMesh||!o.geometry) return; let p=o,F=null; while (p&&p!==g.scene) { if (!p.isMesh&&/^pine_[a-z]_(lod1|card)$/i.test(p.name||'')) { F=p; break; } p=p.parent; }
   if (!F) return; const key=F.name.toLowerCase(); rel.copy(F.matrixWorld).invert().multiply(o.matrixWorld); const gg=o.geometry.clone(); gg.applyMatrix4(rel); (by[key]=by[key]||[]).push({ g: gg,mat: o.material }); });
  const SP=['a','b'].filter(s=>by['pine_'+s+'_lod1']||by['pine_'+s+'_card']); if (!SP.length) return;
  const pb=R3.pineB,n=pb.c,PM=R3.pineM,grp=new T3.Group(); grp.name='village.pines'; grp.matrixAutoUpdate=false;
  const sets=[];
  for (let si=0; si<SP.length; si++) for (const lod of ['lod1','card']) {
   const parts=by['pine_'+SP[si]+'_'+lod]||by['pine_'+SP[si]+'_'+(lod==='lod1'?'card':'lod1')]; if (!parts) continue;
   const idx=[]; for (let i=0; i<n; i++) { if (i%SP.length!==si) continue; const x=PM[i*16+12],z=PM[i*16+14],near=Math.hypot(x,z)<300; if (near===(lod==='lod1')) idx.push(i); }
   if (!idx.length) continue;
   const half=idx.filter(i=>i<n>>1).length;
   for (const { g: gg,mat } of parts) { const m=new T3.InstancedMesh(gg,mat,idx.length); idx.forEach((i,k)=>{ for (let j=0; j<16; j++) m.instanceMatrix.array[k*16+j]=PM[i*16+j]; }); m.computeBoundingSphere(); m.castShadow=false; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='village.pine.'+SP[si]+lod; m.userData.full=idx.length; m.userData.half=half; grp.add(m); sets.push(m); G.warm(m); }
  }
  if (!sets.length) return;
  R3.root.add(grp); R3.pine={ grp,sets }; pb.m3.visible=false; R3.assets[PINE]='glb';
  qual(G.Q);
 };
 const SCAT=function (a) { // pool job vil.scatter (self-contained · seeded · no Math.random): dry-grass tufts on the yards and banks, stubble clumps along the paddy rows → InstancedMesh matrices on a main-thread height grid
  let s=a.seed>>>0; const R=()=>{ s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const hg=a.h,nx=a.nx,x0=a.x0,d=a.dx,ht=(x,z)=>{ const fx=Math.min(Math.max((x-x0)/d,0),nx-1.001),fz=Math.min(Math.max((z-x0)/d,0),nx-1.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,k=j*nx+i; return (hg[k]*(1-u)+hg[k+1]*u)*(1-v)+(hg[k+nx]*(1-u)+hg[k+nx+1]*u)*v; };
  const vh=(x,y)=>{ const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,hh=(p,q)=>{ let h=Math.imul(p,374761393)+Math.imul(q,668265263)|0; h=Math.imul(h^h>>>13,1274126177); return ((h^h>>>16)>>>0)/4294967296; },u=f*f*(3-2*f),w=g*g*(3-2*g); return (hh(i,j)*(1-u)+hh(i+1,j)*u)*(1-w)+(hh(i,j+1)*(1-u)+hh(i+1,j+1)*u)*w; };
  const rr=a.rr,ci=a.circ,pa=a.paths,wl=a.walls||[],out=[],tr=[];
  const bad=(x,z,r,k0=0)=>{ for (let k=k0; k<rr.length; k+=6) { const dx=x-rr[k],dz=z-rr[k+1],qx=dx*rr[k+2]-dz*rr[k+3],qz=dx*rr[k+3]+dz*rr[k+2]; if (Math.abs(qx)<rr[k+4]&&Math.abs(qz)<rr[k+5]) return 1; }
   for (let k=0; k<ci.length; k+=3) { const dx=x-ci[k],dz=z-ci[k+1]; if (dx*dx+dz*dz<ci[k+2]*ci[k+2]) return 1; }
   if (Math.abs(x-3*Math.sin(z*.02))<3.4&&z<-9) return 1;
   if (z>-18&&z<21.5&&Math.abs(x-3*Math.sin(z*.02)-1.8*Math.sin(z*.09+.6))<2.2&&r<27) return 1;
   for (let k=0; k<pa.length; k+=3) { const al=x*pa[k]+z*pa[k+1],pp=Math.abs(x*pa[k+1]-z*pa[k]); if (pp<1&&al>1.5&&al<pa[k+2]-2) return 1; }
   return 0; };
  for (const K of a.kinds) {
   const m=new Float32Array(K.n*16),t=new Float32Array(K.n); let n=0;
   for (let tries=0; n<K.n&&tries<K.n*30; tries++) {
    const r=Math.sqrt(K.r0*K.r0+(K.r1*K.r1-K.r0*K.r0)*R()),an=R()*6.2832; let x=Math.sin(an)*r,z=Math.cos(an)*r;
    if (K.wall) { // weeds at the wall foot (E1): a house, a wall (by length), out from it — denser close in · not in front of the door
     const k=Math.floor(R()*wl.length/5)*5,o=.04+.6*R()*R(),u=R()*2-1,lg=R()<.61,sd=R()<.5?-1:1,lx=lg?u*(4.33+o):sd*(4.33+o),lz=lg?sd*(2.73+o):u*(2.73+o);
     if (lz>0&&lx>-.7&&lx<1.9) continue; x=wl[k]+(lx*wl[k+2]+lz*wl[k+3])*wl[k+4]; z=wl[k+1]+(-lx*wl[k+3]+lz*wl[k+2])*wl[k+4]; if (bad(x,z,r,a.nh*6)) continue; }
    else if (K.rows) { const qx=x+z*.3,qy=z-x*.3,cx=((qx/18)%1+1)%1,cy=((qy/11)%1+1)%1; if (Math.abs(cx-.5)>.44||Math.abs(cy-.5)>.43) continue; const sx=Math.round(qx/.299)*.299+(R()-.5)*.04; x=(sx-.3*qy)/1.09; z=(qy+.3*sx)/1.09; }
    else { const c=vh(x*.12+3.1,z*.12+7.7)*.7+vh(x*.5,z*.5)*.3; if (c<K.c0+R()*.25) continue; }
    if (!K.wall&&bad(x,z,r)) continue;
    const gx=ht(x+.5,z)-ht(x-.5,z),gz=ht(x,z+.5)-ht(x,z-.5); if (gx*gx+gz*gz>K.slope*K.slope) continue;
    if (!K.rows&&!K.wall&&r<16&&R()*7<16-r) continue;
    const y=ht(x,z)-.02,ya=R()*6.2832,sc=K.s0+(K.s1-K.s0)*R(),sy=sc*(.75+.5*R()),c=Math.cos(ya),sn=Math.sin(ya),o=n*16;
    m[o]=c*sc; m[o+2]=-sn*sc; m[o+5]=sy; m[o+8]=sn*sc; m[o+10]=c*sc; m[o+12]=x; m[o+13]=y; m[o+14]=z; m[o+15]=1;
    t[n]=(K.rows?2:0)+R()*.999; n++;
   }
   out.push({ n,m,t }); tr.push(m.buffer,t.buffer);
  }
  return { result: { kinds: out },transfer: tr };
 };
 const scatArgs=()=>{ // height grid (the real terr, 1 m) · rotated house rects · round obstacles · kinds sized for veg 2 (count = n · veg / 2)
  const nx=241,x0=-120,h=new Float32Array(nx*nx); for (let j=0; j<nx; j++) for (let i=0; i<nx; i++) h[j*nx+i]=terr(x0+i,x0+j);
  const rr=[]; for (const q of H) rr.push(q.c[0],q.c[2],q.cs/q.s,q.sn/q.s,5.9,4.2);
  for (const b of RECT) rr.push(b[0],b[1],cos(b[2]),sin(b[2]),b[3]+.25,b[4]+.25);
  const ci=[]; for (const c of ROUND) ci.push(c[0],c[1],c[2]+.2);
  const pa=[]; for (const q of [...H.slice(0,10).map(h=>[h.c[0],h.c[2]]),[-9.6,9.4]]) { const L0=Math.hypot(q[0],q[1]); pa.push(q[0]/L0,q[1]/L0,L0); }
  const wl=[]; for (const q of H) wl.push(q.c[0],q.c[2],q.cs,q.sn,q.s);// house walls for the wall-foot weeds
  return { seed: 2311,h,nx,x0,dx: 1,rr: new Float32Array(rr),circ: new Float32Array(ci),paths: new Float32Array(pa),walls: new Float32Array(wl),nh: H.length,kinds: [{ n: 26000,r0: 9,r1: 46,s0: .7,s1: 1.35,c0: .28,slope: .4 },{ n: 22000,r0: 50,r1: 112,s0: .8,s1: 1.2,rows: 1,slope: .12 },{ n: 3600,r0: 0,r1: 40,s0: .55,s1: 1.15,wall: 1,slope: .5 }] };
 };
 const mkScatter=res=>{ // two InstancedMeshes (grass · stubble) of one tuft geometry
  if (!res||!res.kinds||!R3.ready||R3.grass) return;
  const P=[],Nn=[],I=[];
  for (let k=0; k<6; k++) { const a=k/6*PI*2+.4,c=cos(a),s=sin(a),w=.035,hh=.38+(k%3)*.1,lean=.16+(k%2)*.08,b=P.length/3; // blade: base pair, middle pair, tip (bent outward)
   P.push(-s*w,0,c*w, s*w,0,-c*w, c*lean*.45-s*w*.6,hh*.55,s*lean*.45+c*w*.6, c*lean*.45+s*w*.6,hh*.55,s*lean*.45-c*w*.6, c*lean,hh,s*lean);
   for (let i=0; i<5; i++) Nn.push(c*.35,1,s*.35); I.push(b,b+1,b+2, b+1,b+3,b+2, b+2,b+3,b+4); }
  const g=new T3.BufferGeometry(); g.setAttribute('position',new T3.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T3.Float32BufferAttribute(Nn,3)); g.setIndex(I);
  const L=res.kinds.map((K,i)=>{ const gg=i?g.clone():g; gg.setAttribute('gt',new T3.InstancedBufferAttribute(K.t,1)); const m=new T3.InstancedMesh(gg,R3.mats.grass,max(K.n,1)); m.instanceMatrix=new T3.InstancedBufferAttribute(K.m,16); m.count=K.n; m.frustumCulled=false; m.castShadow=false; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='village.'+['grass','stubble','weeds'][i]; m.userData.n=K.n; R3.root.add(m); G.warm(m); return m; });
  R3.grass=L; R3.scat=L.map(m=>m.userData.n); qual(G.Q);
 };
 const scatter=()=>{ // once, when the tier first wants vegetation (t1 under webdriver: none)
  if (R3.veg>=0||!R3.ready) return; R3.veg=1;
  try { const a=scatArgs(),run=G.pool&&G.pool.run?G.pool.run('vil.scatter',a,[a.h.buffer]):Promise.resolve(SCAT(a).result); run.then(r=>{ try { mkScatter(r); } catch (e) { G.err('[3D] village scatter '+(e.stack||e)); } },e=>G.err('[3D] village scatter '+e)); } catch (e) { G.err('[3D] village scatter '+(e.stack||e)); }
 };
 if (G.pool&&G.pool.def) G.pool.def('vil.scatter',SCAT,()=>{ const nx=21,h=new Float32Array(nx*nx); for (let i=0; i<h.length; i++) h[i]=Math.sin(i*.37)*.3;
  return [{ seed: 7,h,nx,x0: -10,dx: 1,rr: new Float32Array([0,0,1,0,2,2]),circ: new Float32Array([5,5,1]),paths: new Float32Array([1,0,8]),kinds: [{ n: 50,r0: 2,r1: 9,s0: .8,s1: 1.2,c0: .2,slope: .5 },{ n: 30,r0: 3,r1: 9,s0: .8,s1: 1,rows: 1,slope: .5 }] }]; });
 const qual=Q=>{ // tier → counts only (no recompile): LOW halves the hill pines (old rule c ≥ 200 → c/2), grass = n · veg / 2, fade distance
  if (!R3.ready) return; const lo=!(Q&&Q.level),veg=Q&&Q.veg||0;
  const pb=R3.pineB; pb.m3.count=lo&&pb.c>=200?pb.c>>1:pb.c;
  if (R3.pine) for (const m of R3.pine.sets) m.count=lo?m.userData.half:m.userData.full;
  if (R3.grass) R3.grass.forEach(m=>{ m.count=Math.round(m.userData.n*Math.min(veg,2)/2); m.visible=m.count>0; });
  if (U3) U3.gf.value.set(30+25*Math.min(veg,2),50+30*Math.min(veg,2));
  if (veg>0) scatter();
  envSet();
 };
 const envSet=()=>{ if (!R3.mats||!G.envNode||R3.envSrc===G.envNode) return; R3.envSrc=G.envNode; const e=R3.mats.envOf(G.envNode); for (const m of [R3.mats.main,R3.mats.grass,...R3.kitM]) { m.envNode=e; m.needsUpdate=true; } };// sky3 sets its environment node once (async init) → my materials wrap it (tier switch / boot only)
 const sync3=()=>{ // prepare: CPU state → Three (no new objects · no renderer calls)
  const on=!!VL.on; R3.root.visible=on; if (G.envNode!==R3.envSrc) envSet();
  if (on) { G.env.mist=R3.mistV; G.env.mistH=R3.mistH; R3.mist=1; } else if (R3.mist) { G.env.mist=0; R3.mist=0; }// low morning mist over the fields (sky3 ground mist) only while the village is shown
  if (!on) return;
  const U=U3; U.s.value.set(UB[0],UB[1],UB[2],0);
  for (let k=0; k<12; k++) { U.d.array[k].set(UB[4+k*4],UB[5+k*4],0,0); U.f.array[k].set(UB[52+k*4],UB[53+k*4],UB[54+k*4],UB[55+k*4]); }
  U.cs.value.x=cl(1-UB[0]*3,0,1); U.cs.value.y=9; U.cs.value.z=.35+.04*(G.env.windSpd||9);
  const D=R3.door,ia=D.m.instanceMatrix.array; let ch=0;
  for (let k=0; k<D.base.length; k++) { const s=+UB[4+k*4]||0; if (s===D.last[k]) continue; D.last[k]=s; ch=1;
   const a=s*1.45,c=cos(a),sn=sin(a); D.L.set(c,0,sn,0, -.12*s,1,0,-.04*s, -sn,0,c,0, 0,0,0,1); D.W.multiplyMatrices(D.base[k],D.L).toArray(ia,k*16); }
  if (ch) { D.m.instanceMatrix.clearUpdateRanges(); D.m.instanceMatrix.addUpdateRange(0,D.base.length*16); D.m.instanceMatrix.needsUpdate=true; }
 };
 // 불: 지붕 위치별 fx 'fire' 궤적 (가까운 순 몇 개만) + 셰이더 주황빛 + 점광 1
 const burn=new Float32Array(16),TH=H.map((_,k)=>k<NH?.08+((k*5)%NH)/NH*.55:.5);
 let near=[],nt=0,smk=0;const FE=new Float32Array(16);
 G.register('village',{
  init() {
   try { build(); } catch (e) { G.err('village build '+(e.stack||e)); }
   if (T3&&G.scene) {
    try { mk3(); } catch (e) { G.err('[3D] village '+(e.stack||e)); }
    if (R3.ready&&G.assets&&G.assets.has) { // tileables + pine glb (missing / ?noassets=1 → procedural look, unchanged)
     const want=[...TEXN,PINE,KIT,WALLN,PROPN].filter(n=>G.assets.has(n));
     if (want.length) try { G.assets.load(want).then(r=>{ want.forEach((n,i)=>{ const x=r&&r[i]; R3.assets[n]=!!x; if (!x) return; try { if (n===PINE) mkPine(x); else if (n===KIT) mkKit(x); else if (n===WALLN) mkWall(x); else if (n===PROPN) mkProps(x); else TX[n.slice(7,-2)].value=x; } catch (e) { G.err('[3D] village '+n+' '+(e.stack||e)); } }); }); } catch (e) { G.err('[3D] village assets '+e); }
    }
   }
   V=X=IN=0;
  },
  onQuality(Q) { try { qual(Q); } catch (e) { G.err('[3D] village '+(e.stack||e)); } },
  update(dt) {
   if (!VL.on) return;
   try {
    const t=G.time,f=cl(+S.fire||0,0,1);
    // 문
    for (let i=0; i<=NH; i++) {
     if (shut(i)) { DA[i]=0; DT[i]=-1; continue; }
     if (DT[i]<0) { DA[i]=1; continue; }
     const u=DT[i]+=dt; DA[i]=u<.16?(u/.16)**2:1+.1*sin((u-.16)*22)*Math.exp(-(u-.16)*7);
    }
    // 불: 집별 타는 정도
    for (let k=0; k<H.length; k++) burn[k]=cl((f-TH[k])*2.2,0,1);
    UB[0]=f; UB[1]=t; UB[2]=G.Q.level;
    for (let k=0; k<12; k++) {
     UB[4+k*4]=DA[k]||0; UB[5+k*4]=burn[k]||0;
     const h=H[k],o=52+k*4;
     if (!h||!burn[k]) { UB[o+3]=0; continue; }
     const p=hw(h,[0,3.6,0]); UB[o]=p[0]; UB[o+1]=p[1]; UB[o+2]=p[2];
     UB[o+3]=burn[k]*(5+1.5*sin(t*11+k)+sin(t*23+k*3));
    }
    if (f>0) {
     if ((nt-=dt)<=0) { nt=.5; const c=G.cam.pos; const f3=V3.norm(V3.sub(G.cam.target||c,c)); near=H.map((h,k)=>{ const v=V3.sub(h.c,c),d=V3.len(v); return [k,d,d*(V3.dot(v,f3)<-3?4:1)]; }).filter(q=>burn[q[0]]>0).sort((a,b)=>a[2]-b[2]).slice(0,[5,10,10][G.Q.level]); } // 화면 안의 가까운 집 먼저
     const n0=G.lights.length;
     // 작은 불길 여러 개를 용마루·지붕면을 따라 흩뿌림 (카메라 가까운 집일수록 작게), 연기는 지붕 위로
     for (const [k,d] of near) {
      const b=burn[k],h=H[k],ds=cl(d/18,.75,2.2);if (!b||(FE[k]-=dt)>0) continue;
      FE[k]=(.045+.04*rnd())/(.35+.65*b)*(G.Q.level?1:1.8); // 짧게 깜박이는 불혀 (muzzle 불길을 위로) → 줄지어 일렁이는 불
      const x=(rnd()*2-1)*(1.6+1.6*rnd()),z=(rnd()-.5)*2.6*rnd()**2;
      G.fx.burst('muzzle',hw(h,[x,ry(x,z)+.03,z]),{ dir: [(rnd()-.5)*.3,1,(rnd()-.5)*.3],size: (.05+.06*b)*ds*h.s,vel: [0,.4,0] });
      rnd()<.22&&G.fx.burst('smoke',hw(h,[x*.4,ry(0,0)+1.2,0]),{ size: .38*ds*b,vel: [.25,1.3,.1] });
     }
     G.lights.length=n0; // fx 불 점광(반경 수백 m)은 빼고 아래 점광 하나만
     if (near.length) { const k=near[0][0],p=hw(H[k],[0,3.9,0]); G.addLight(p,[1,.45,.15],(4+1.5*sin(t*13))*burn[k],22,dt*1.5); }
    } else if ((smk-=dt)<=0&&G.fx) { // 아침 굴뚝 연기
     smk=.9; const h=H[[1,4,8][(t*7|0)%3]],p=hw(h,[HW+.6,3.7,-1.6]); G.fx.burst('smoke',p,{ size: .16,vel: [.25,.5,.1] });
    }
   } catch (e) { G.err('[village] '+(e.stack||e)); }
  },
  prepare() { if (R3.ready) try { sync3(); } catch (e) { G.err('[3D] village '+(e.stack||e)); } }
 },'story');
}
