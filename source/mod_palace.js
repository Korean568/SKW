'use strict';
/* PALACE — 스토리 3 주석궁 내부 (저녁). 월드 공간, 바닥 y=0. 회의실 중심 = 원점, 출구는 +Z 쪽 */
{
 const PL=G.palace={ on: false,K: null,S: { doors: { meet: 0,office: 0,side: [],auto: 1 },lamps: 2,hole: null } },S=PL.S;// hole: 스토리 5 홀 천장 구멍 [x,z,r] (기본 null)
 const { sin,cos,abs,hypot,PI,min,max,atan2,floor }=Math,L=G.lerp,cl=G.clamp,sm=(a,b,x)=>{ x=cl((x-a)/(b-a),0,1); return x*x*(3-2*x); };
 const rnd=G.rng(31);
  /* 평면도: 방 [x0,x1,z0,z1,천장] */
 const RM={ meet: [-6.5,6.5,-11,11,7.2],c1: [-12,26,11.4,16,5.4],sp: [14,17.5,16,24,4.6],hall: [4,34,24,44,10],c2: [17,21,44,60,5],office: [12,26,60.4,72,5.2] };
 // 걷는 영역 (문간은 양쪽 방으로 넉넉히 겹침, 마지막 값 = 문이 열려야 통과)
 const WR=[[...RM.meet],[-1.3,1.3,10,12.6,0,'meet'],[...RM.c1],[14,17.5,15,25],[...RM.hall],[17,21,43,60],[18,20,59,61.6,0,'office'],[...RM.office]];
 // 계단 (홀 동쪽): x 26→32 오름, z 30..38, 층계참 x 32..34 높이 4.2
 const ST={ x0: 26,x1: 32,z0: 30,z1: 38,h: 4.2,n: 16 };
 const stairH=(x,z)=>z>ST.z0&&z<ST.z1&&x>ST.x0?(x>=ST.x1?ST.h:min(ST.h,(floor((x-ST.x0)/(ST.x1-ST.x0)*ST.n)+1)*ST.h/ST.n)):0;
 const yawTo=(a,b)=>atan2(b[0]-a[0],b[2]-a[2]);
  /* 계약 키 포인트 */
 const SEATZ=[-5.4,-3.5,-1.6,.3,2.2,4.1],SEATS=[];
 for (const z of SEATZ) SEATS.push([-1.78,.47,z,PI/2],[1.78,.47,z,-PI/2]);
 const KO=[15.75,0,18.6],OFC=[19,0,66];
 PL.K={
  meet: { centre: [0,0,-.5],seats: SEATS,head: [0,.47,-7.95,0],doors: [0,0,11.2,0] },
  path: [[0,0,10.3],[0,0,12.7],[7,0,13.6],[15.75,0,13.8],[15.75,0,18.6],[15.75,0,24.6],[17.4,0,31],[19,0,37.5],[19,0,43.5],[19,0,50],[19,0,57],[19,0,60.2]],
  ko: [...KO,PI],
  spawns: [[25.2,0,13.7,-PI/2],[18,0,12.2,0],[16.9,0,21,-PI/2],[4.8,0,30,PI/2],[4.8,0,38,PI/2],[23.3,0,40.2,PI],[11.7,0,40.2,PI],[33,4.2,34,-PI/2],[8,0,30.2,PI/2],[17.7,0,49,PI/2],[20.3,0,55,-PI/2],[22.6,0,28.3,-PI/2]],// 마지막 점: 기둥(22.5, 29.5 ±.62) 밖 — 예전 [22.6,0,29] 는 기둥 상자 안이라 그 자리 적은 밖을 쏘는데 플레이어 광선 · 단검은 기둥에 막힘
  office: { door: [19,0,60.2,0],centre: OFC,desk: [19,0,68.5,PI],kneel: [19,0,64.3,0],ok: [19,0,66.5,PI],
   ambush: [[17.1,0,61.1,PI*.75],[20.9,0,61.1,-PI*.75],[24.9,0,62.2,-PI/2],[13.1,0,70.6,PI*.75]] },
  storm: [[-5.7,0,-8.6,PI/2],[5.7,0,-8.6,-PI/2],[-5.7,0,8.2,PI/2],[5.7,0,8.2,-PI/2],[-.8,0,10.3,PI],[.8,0,10.3,PI]],
  lamps: []
 };
  /* 문: 0·1 회의실 양문, 2·3 집무실 양문, 4.. 옆문 (중심, 방 쪽 방향 yaw, 높이) */
 const SD=[[-6.5,-8.6,PI/2],[6.5,-8.6,-PI/2],[-6.5,8.2,PI/2],[6.5,8.2,-PI/2],[-9,11.4,0],[9,11.4,0],[18,11.4,0],[-12,13.7,PI/2],[26,13.7,-PI/2],[17.5,21,-PI/2],[4,30,PI/2],[4,38,PI/2],[34,34,-PI/2,ST.h],[17,49,PI/2],[21,55,-PI/2]];
 const ND=4+SD.length,DA=new Float32Array(24),DT=new Float32Array(24);let DB=0;
 for (let i=0; i<SD.length; i++) S.doors.side[i]=0;
  /* 조명 (자체 유니폼, 16개): [x,y,z,반경, r,g,b] */
 const WARM=[1,.74,.46];
 const LT=[[0,5.25,-4.6,15,2.4],[0,5.25,4.6,15,2.4],[0,4.2,-10.3,7,.5],[-4,3.1,15.4,8,.9],[4,3.1,12,8,.9],[12,3.1,15.4,8,.9],[21,3.1,12,8,.9],[15.75,4.1,20,8,.8],
  [17,7.2,34,20,3],[4.5,3.4,34,9,.9],[33.5,6.6,34,10,.9],[19,4.6,48,8,.9],[19,4.6,55.5,8,.9],[19,4.6,65.5,14,2.6],[19.75,.98,68.25,2.6,.55],[12.4,3,67.6,8,.9]];
 PL.K.lamps=LT.map(l=>[l[0],l[1],l[2],...WARM,l[4]]);
  /* 충돌 장애물: 상자 [x0,x1,z0,z1,y1] · 원 [x,z,r] */
 const OB=[[-1.25,1.25,-7.2,6.2,.8],[17.35,20.65,67.85,69.15,.8],[12.3,13.45,62.4,66.6,.95],[25.5,26.1,61.6,71.6,2.6],[12,12.55,68.8,71.6,2.6],
  [26.3,34,29.75,30.15,5.2],[26.3,34,37.85,38.25,5.2]];
 const OR=[[23.6,69.3,.42]];
 const PIL=[]; for (const x of [8,12.5,22.5]) for (const z of [29.5,38.5]) { PIL.push([x,z]); OB.push([x-.62,x+.62,z-.62,z+.62,10]); }
 const PLS=[]; // 복도 벽기둥 [x,z,yaw]
 for (const x of [-11,-4,4,12,21]) PLS.push([x,11.4,0],[x,16,PI]);
 for (const z of [47,52.5,57]) PLS.push([17,z,PI/2],[21,z,-PI/2]);
 for (const p of PLS) { const ax=abs(sin(p[2]))>.5; OB.push(ax?[p[0]-.3,p[0]+.3,p[1]-.4,p[1]+.4,5.4]:[p[0]-.4,p[0]+.4,p[1]-.3,p[1]+.3,5.4]); }
 // 광선 전용 상자 (의자·계단 덩어리)
 const RB=[];
 for (const s of SEATS) RB.push([s[0]-.3,s[0]+.3,0,1.3,s[2]-.3,s[2]+.3]);
 for (let k=0; k<4; k++) RB.push([ST.x0+k*1.5,34,0,(k+1)*1.05,ST.z0+.1,ST.z1-.1]);
 const blown=()=>!!S.doors.blown;// 스토리 5: 집무실 문이 폭파됨 (기본 없음)
 const open=w=>!w[5]||S.doors[w[5]]>.5||w[5]==='office'&&blown();
 const pushBox=(p,r,b)=>{
  const cx=cl(p[0],b[0],b[1]),cz=cl(p[1],b[2],b[3]),dx=p[0]-cx,dz=p[1]-cz,d=hypot(dx,dz);
  if (d>=r) return;
  if (d>1e-6) { p[0]=cx+dx/d*r; p[1]=cz+dz/d*r; }
  else { const a=[p[0]-b[0],b[1]-p[0],p[1]-b[2],b[3]-p[1]],k=a.indexOf(min(...a)); p[k>>1]+=(k&1?1:-1)*(a[k]+r); }
 };
 const inside=(x,z,r)=>{ // 가장 가까운 걷는 영역 안 점
  let bx=x,bz=z,bd=1e9;
  for (const w of WR) {
   if (!open(w)) continue;
   const qx=cl(x,w[0]+r,w[1]-r),qz=cl(z,w[2]+r,w[3]-r),d=hypot(qx-x,qz-z);
   if (d<bd) { bd=d; bx=qx; bz=qz; if (d===0) break; }
  }
  return [bx,bz];
 };
 PL.ground=(x,z)=>stairH(x,z);
 PL.collide=(p,r=.3)=>{
  let q=inside(p[0],p[2],r);const y=p[1]||0;
  for (const b of OB) if (y<b[4]-.3) pushBox(q,r,b);
  for (const c of OR) { const dx=q[0]-c[0],dz=q[1]-c[1],d=hypot(dx,dz),m=c[2]+r; if (d<m&&d>1e-6) { q[0]=c[0]+dx/d*m; q[1]=c[1]+dz/d*m; } }
  q=inside(q[0],q[1],r);
  return [q[0],stairH(q[0],q[1]),q[1]];
 };
 PL.room=p=>{
  const x=p[0],z=p[2],In=b=>x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3];
  return In(RM.meet)?'meet':In(RM.hall)?'hall':In(RM.office)?'office':In(RM.c1)||In(RM.sp)||In(RM.c2)?'corridor':'';
 };
 const slab=(o,d,b,t)=>{ // 광선-상자 [x0,x1,y0,y1,z0,z1]
  let s0=0,s1=t;
  for (let i=0; i<3&&s0<=s1; i++) { const v=1/(d[i]||1e-9),e=(b[i*2]-o[i])*v,f=(b[i*2+1]-o[i])*v; s0=max(s0,min(e,f)); s1=min(s1,max(e,f)); }
  return s0<=s1&&s0>1e-4?s0:t;
 };
 const SP3=[...Object.values(RM).map(r=>[r[0],r[1],0,r[4],r[2],r[3]]),[-1.3,1.3,0,4.2,10.8,11.6,'meet'],[18,20,0,3.4,59.8,60.6,'office'],[14,17.5,0,4.6,15.8,16.2],[14,17.5,0,4.6,23.8,24.2],[17,21,0,5,43.8,44.2]];
 PL.ray=(o,d,mx=200)=>{
  let t=0;
  for (let it=0; it<14&&t<mx; it++) { // 방 상자 합집합 안에서 나가는 지점
   const p=[o[0]+d[0]*(t+1e-3),o[1]+d[1]*(t+1e-3),o[2]+d[2]*(t+1e-3)];let e=-1;
   for (const b of SP3) {
    if (b[6]&&S.doors[b[6]]<.5&&!(b[6]==='office'&&blown())) continue;
    if (p[0]<b[0]||p[0]>b[1]||p[1]<b[2]||p[1]>b[3]||p[2]<b[4]||p[2]>b[5]) continue;
    let te=1e9; for (let i=0; i<3; i++) { const v=d[i]; if (v>1e-9) te=min(te,(b[i*2+1]-p[i])/v); else if (v<-1e-9) te=min(te,(b[i*2]-p[i])/v); }
    e=max(e,t+1e-3+te);
   }
   if (e<0) break; t=e;
  }
  t=min(t,mx);
  for (const b of OB) t=min(t,slab(o,d,[b[0],b[1],0,b[4],b[2],b[3]],t));
  for (const b of RB) t=min(t,slab(o,d,b,t));
  for (const c of OR) t=min(t,slab(o,d,[c[0]-c[2]*.8,c[0]+c[2]*.8,0,1.3,c[1]-c[2]*.8,c[1]+c[2]*.8],t));
  return t;
 };
  /* 형상 (마을 모듈과 같은 형식): 정점 10 float / 인스턴스 20 float */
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
 const pill=(c,h,e,col,m,w,nu=12,nv=8)=>surf(nu,nv,(u,v)=>{
  const a=u*2*PI,b=(v-.5)*PI,k=sp(cos(b),e),p=[c[0]+h[0]*k*sp(cos(a),e),c[1]+h[1]*sp(sin(b),e),c[2]+h[2]*k*sp(sin(a),e)];
  return w?w(p):p;
 },col,m,1);
 const blk=(x0,x1,y0,y1,z0,z1,col,m,e=16,nu=16,nv=10,w)=>pill([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2],e,col,m,w,nu,nv);
 const bx=(x0,x1,y0,y1,z0,z1,col,m)=>blk(x0,x1,y0,y1,z0,z1,col,m,24,8,4); // 저해상 상자 (책 등)
 const lathe=(c,prof,col,m,nu=16,nv=12,w)=>surf(nu,nv,(u,v)=>{ const [r,y]=prof(v),a=u*2*PI,p=[c[0]+r*cos(a),c[1]+y,c[2]+r*sin(a)]; return w?w(p):p; },col,m,1);
 const tube=(f,r,c,m,n=6,nv=5)=>surf(n,nv,(u,v)=>{ const t=V3.norm(V3.sub(f(v+.01),f(v-.01))),a=V3.norm(V3.cross(t,abs(t[1])>.9?[1,0,0]:[0,1,0])),b=V3.cross(t,a),k=u*2*PI,rr=r.call?r(v):r; return V3.add(f(v),V3.add(V3.mul(a,rr*cos(k)),V3.mul(b,rr*sin(k)))); },c,m);
 const quad=(o,ex,ey,c,m,nu=1,nv=1)=>surf(nu,nv,(u,v)=>[o[0]+ex[0]*u+ey[0]*v,o[1]+ex[1]*u+ey[1]*v,o[2]+ex[2]*u+ey[2]*v],c,m);
 const ins=(p,yaw=0,part=3,flag=0,w=0,s=1)=>[...M4.trs(p,yaw,0,0,s),part,rnd(),flag,w];
 const insQ=(p,yaw=0,part=3,flag=0,w=0,s=1)=>[...M4.trs(p,yaw,0,0,s),part,.5,flag,w];// E8: 난수 안 쓰는 인스턴스 (rnd() 순서 그대로)
 const bat=(fn,I,fl=1)=>{ const i0=X.length; fn(); const b={ i0,n: X.length-i0,f: IN.length/20,c: I.length,fl }; for (const q of I) IN.push(...q); B.push(b); return b; };
 const ONE=[ins([0,0,0],0,1)];
 // 색
 const MB=[.8,.77,.7],MD=[.2,.19,.2],WD=[.24,.12,.06],GD=[.85,.62,.28],RED=[.36,.03,.04],LEA=[.13,.07,.045],BRZ=[.06,.05,.04],CRM=[.7,.66,.58],SILK=[.55,.47,.34];
  /* 벽: 축 'x' (z=c 고정) / 'z' (x=c 고정), 구멍 [a,b,윗변] */
 const wall=(ax,c,a0,a1,h,holes,col,m)=>{
  const q=(a,b,y0,y1)=>{ if (b-a<.01||y1-y0<.01) return; surf(1,1,(u,v)=>ax==='x'?[L(a,b,u),L(y0,y1,v),c]:[c,L(y0,y1,v),L(a,b,u)],col,m); };
  let s=a0; for (const [a,b,t,y0=0] of holes.slice().sort((p,r)=>p[0]-r[0])) { q(s,a,0,h); q(a,b,t,h); q(a,b,0,y0); s=b; } q(s,a1,0,h);
 };
 // 걸레받이 · 코니스 (벽을 따라 둥근 띠)
 const band=(ax,c,a0,a1,y0,y1,d,dir,col,m,holes=[])=>{
  let s=a0; const seg=(a,b)=>{ if (b-a<.05) return; ax==='x'?blk(a,b,y0,y1,c-d*(dir<0),c+d*(dir>0),col,m,10,12,6):blk(c-d*(dir<0),c+d*(dir>0),y0,y1,a,b,col,m,10,12,6); };
  for (const [a,b,t] of holes.slice().sort((p,r)=>p[0]-r[0])) { if (t>y0) { seg(s,a); s=b; } } seg(s,a1);
 };
 /* E8 몰딩: 단면 압출 · 45° 맞춤 사각 고리 · 이빨 (정점을 V/X 에 바로 · 난수 없음). 면 T = { p(a,b,d) 월드 점, n(na,nb,nd) 법선 } — a 벽 따라 · b 위 · d 벽에서 방 쪽 */
 const PLW=(ax,c,dir)=>ax==='x'?{ p: (a,b,d)=>[a,b,c+dir*d],n: (na,nb,nd)=>[na,nb,dir*nd] }:{ p: (a,b,d)=>[c+dir*d,b,a],n: (na,nb,nd)=>[dir*nd,nb,na] };
 const PLC=h=>({ p: (a,b,d)=>[a,h-d,b],n: (na,nb,nd)=>[na,-nd,nb] });// 천장 (a = x · b = z · d = 아래로)
 const PLR=(ox,oy,t,mx=1)=>{ const c=cos(t),s=sin(t); return { p: (a,b,d)=>[ox+mx*(c*a-s*b),oy+s*a+c*b,d],n: (na,nb,nd)=>[mx*(c*na-s*nb),s*na+c*nb,nd] }; };// 박공 빗변 (지역 면 · t 기울기 · mx −1 = 오른쪽 거울)
 const vx=(p,n,c,m)=>{ V.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],m); return V.length/10-1; };
 const qd=(T,p0,p1,p2,p3,n,c,m)=>{ const N=T.n(...n),q=vx(T.p(...p0),N,c,m); vx(T.p(...p1),N,c,m); vx(T.p(...p2),N,c,m); vx(T.p(...p3),N,c,m); X.push(q,q+2,q+1,q+1,q+2,q+3); };
 const cbox=(T,a0,a1,b0,b1,d0,d1,c,m)=>{ // 뒷면 없는 상자 (벽에 붙음)
  qd(T,[a0,b0,d1],[a1,b0,d1],[a0,b1,d1],[a1,b1,d1],[0,0,1],c,m); qd(T,[a0,b1,d0],[a1,b1,d0],[a0,b1,d1],[a1,b1,d1],[0,1,0],c,m); qd(T,[a0,b0,d0],[a1,b0,d0],[a0,b0,d1],[a1,b0,d1],[0,-1,0],c,m);
  qd(T,[a0,b0,d0],[a0,b1,d0],[a0,b0,d1],[a0,b1,d1],[-1,0,0],c,m); qd(T,[a1,b0,d0],[a1,b1,d0],[a1,b0,d1],[a1,b1,d1],[1,0,0],c,m);
 };
 const arcP=(cd,cb,r,t0,t1,n)=>{ const o=[]; for (let i=0; i<=n; i++) { const t=L(t0,t1,i/n); o.push([cd+r*cos(t),cb+r*sin(t),i>0&&i<n?1:0]); } return o; };// 단면 호 (가운데 점은 둥글게)
 const cyma=(d0,b0,d1,b1,n=6)=>{ const o=[]; for (let i=0; i<=n; i++) { const t=i/n; o.push([L(d0,d1,.5-.5*cos(t*PI)),L(b0,b1,t),i>0&&i<n?1:0]); } return o; };// S 곡선 (사이마)
 const sN=(P,i)=>{ const dd=P[i+1][0]-P[i][0],db=P[i+1][1]-P[i][1],l=hypot(dd,db)||1; return [db/l,-dd/l]; };// 단면 선분 법선 (nd, nb)
 const pN=(P,k,i)=>{ if (!(P[k][2]&1)) return sN(P,i); const a=sN(P,max(k-1,0)),b=sN(P,min(k,P.length-2)),x=a[0]+b[0],y=a[1]+b[1],l=hypot(x,y)||1; return [x/l,y/l]; };
 const ext=(T,a0,a1,P,c,m,cap=1)=>{ // 단면 P [[d,b,f]] (f&1 둥근 점) 를 a0..a1 압출 · 양끝 마개 (벽까지)
  if (a1-a0<.02) return;
  for (let i=0; i<P.length-1; i++) { const A=P[i],B=P[i+1]; if (abs(A[0]-B[0])+abs(A[1]-B[1])<1e-5) continue; const na=pN(P,i,i),nb=pN(P,i+1,i);
   const q=vx(T.p(a0,A[1],A[0]),T.n(0,na[1],na[0]),c,m); vx(T.p(a1,A[1],A[0]),T.n(0,na[1],na[0]),c,m); vx(T.p(a0,B[1],B[0]),T.n(0,nb[1],nb[0]),c,m); vx(T.p(a1,B[1],B[0]),T.n(0,nb[1],nb[0]),c,m); X.push(q,q+2,q+1,q+1,q+2,q+3); }
  if (cap) for (const [a,s] of [[a0,-1],[a1,1]]) { const N=T.n(s,0,0),c0=vx(T.p(a,(P[0][1]+P[P.length-1][1])/2,0),N,c,m); for (const p of P) vx(T.p(a,p[1],p[0]),N,c,m); for (let k=0; k<P.length-1; k++) X.push(c0,c0+1+k,c0+2+k); }
 };
 const ring=(T,x0,x1,y0,y1,P,c,m,cap=0,open=0)=>{ // 사각 고리: 단면 P [[w,d,f]] (w 안쪽으로 · d 방 쪽) · 모서리 45° 맞춤 · cap = 안쪽 판 · open = 아랫변 없음 (문틀 · 세로변이 바닥까지)
  const cr=w=>[[x0+w,open?y0:y0+w],[x1-w,open?y0:y0+w],[x1-w,y1-w],[x0+w,y1-w]],sd=[[0,1,0,1],[1,2,-1,0],[2,3,0,-1],[3,0,1,0]];
  const nn=(i)=>{ const dw=P[i+1][0]-P[i][0],dd=P[i+1][1]-P[i][1],l=hypot(dw,dd)||1; return [-dd/l,dw/l]; },kn=(k,i)=>{ if (!(P[k][2]&1)) return nn(i); const a=nn(max(k-1,0)),b=nn(min(k,P.length-2)),x=a[0]+b[0],y=a[1]+b[1],l=hypot(x,y)||1; return [x/l,y/l]; };
  for (let i=0; i<P.length-1; i++) { const A=cr(P[i][0]),Bq=cr(P[i+1][0]),na=kn(i,i),nb=kn(i+1,i);
   for (const [s,e,ia,ib] of sd) { if (open&&s===0) continue; const Na=T.n(ia*na[0],ib*na[0],na[1]),Nb=T.n(ia*nb[0],ib*nb[0],nb[1]);
    const q=vx(T.p(A[s][0],A[s][1],P[i][1]),Na,c,m); vx(T.p(A[e][0],A[e][1],P[i][1]),Na,c,m); vx(T.p(Bq[s][0],Bq[s][1],P[i+1][1]),Nb,c,m); vx(T.p(Bq[e][0],Bq[e][1],P[i+1][1]),Nb,c,m); X.push(q,q+2,q+1,q+1,q+2,q+3); } }
  if (cap) { const k=P[P.length-1],Q=cr(k[0]); qd(T,[Q[0][0],Q[0][1],k[1]],[Q[1][0],Q[1][1],k[1]],[Q[3][0],Q[3][1],k[1]],[Q[2][0],Q[2][1],k[1]],[0,0,1],c,m); }
 };
 const dent=(T,a0,a1,b0,b1,d0,d1,w,pt,c,m)=>{ const n=floor((a1-a0)/pt); if (n<1) return; const o=a0+(a1-a0-n*pt)/2+(pt-w)/2;// 이빨 줄 (코니스)
  for (let k=0; k<n; k++) { const s=o+k*pt,e=s+w; qd(T,[s,b0,d1],[e,b0,d1],[s,b1,d1],[e,b1,d1],[0,0,1],c,m); qd(T,[s,b0,d0],[e,b0,d0],[s,b0,d1],[e,b0,d1],[0,-1,0],c,m); qd(T,[s,b0,d0],[s,b1,d0],[s,b0,d1],[s,b1,d1],[-1,0,0],c,m); qd(T,[e,b0,d0],[e,b1,d0],[e,b0,d1],[e,b1,d1],[1,0,0],c,m); }
 };
 const spans=(a0,a1,holes,ya,yb,mg)=>{ // 구멍 (문 · 창 · 벽기둥 [a,b,윗변,아랫변,여유]) 을 뺀 구간
  const H=holes.filter(h=>ya<h[2]&&yb>(h[3]||0)).map(h=>[h[0]-(h[4]??mg),h[1]+(h[4]??mg)]).sort((p,q)=>p[0]-q[0]),o=[]; let s=a0;
  for (const [a,b] of H) { if (a>s) o.push([s,a]); s=max(s,b); } if (a1>s) o.push([s,a1]); return o.filter(r=>r[1]-r[0]>.04);
 };
 const PLA=[.7,.64,.53],BRC=[.36,.16,.1],GDA=[.62,.44,.2];// 회반죽 벽 (따뜻한 미색) · 붉은 각력 대리석 (판벽 판) · 낡은 금박
 // 단면 (d, b): 걸레받이 · 의자 높이 띠 · 판 테두리 (w, d) · 판 안 · 윗벽 액자 몰딩 · 코니스 (d, 천장에서 아래로 b)
 const SKP=[[0,0],[.036,0],[.036,.15],[.034,.16,1],...cyma(.034,.165,.014,.215,5).slice(1),[.014,.226],[.006,.232],[.006,.25],[0,.25]];
 const CRP=[[0,.965],[.018,.965],[.018,.985],...arcP(.02,1.012,.027,-PI/2,PI/2,7).slice(1),[.022,1.044],[.03,1.05],[.03,1.066],...cyma(.03,1.066,.008,1.1,4).slice(1),[0,1.1]];
 const PFR=[[0,0],[0,.006],...arcP(.016,.012,.012,PI,PI*.35,4),[.034,.012],[.038,.004],[.052,.004]];
 const PFI=[[.052,.004],[.078,.004],[.118,.017],[.12,.017]];
 const UPF=[[0,0],[0,.006],...arcP(.012,.01,.01,PI,PI*.4,4),[.026,.014],[.032,.006],[.04,.004],[.042,0]];
 const COR=[[0,.62],[.016,.62],[.016,.47],...arcP(.016,.45,.02,-PI/2,PI/2,5).slice(1),[.03,.43],[.03,.33],[.096,.33],...arcP(.096,.275,.055,-PI/2,0,5).slice(1),[.15,.27],[.33,.27],[.33,.26],[.336,.26],[.336,.17],[.346,.17],[.346,.15],...cyma(.346,.15,.40,.04,6).slice(1),[.40,.02],[.40,0]];
 const trim=(ax,c,a0,a1,dir,holes,h,o={})=>{ // 복도 벽 한 면: 걸레받이 · 판벽 (테두리 + 각력 판) · 의자 높이 띠 · 윗벽 액자 몰딩 · 깊은 코니스 + 이빨 + 금 구슬
  const T=PLW(ax,c,dir),k=o.k||1,PI_=(o.pil||[]).map(a=>[a-.47,a+.47,99,0,0]);
  if (o.sk!==0) for (const [s,e] of spans(a0,a1,holes,0,.25,.3)) ext(T,s,e,SKP,MD,1);
  for (const [s,e] of spans(a0,a1,holes,.96,1.1,.3)) ext(T,s,e,CRP,MB,1);
  for (const [s,e] of spans(a0,a1,[...holes,...PI_],.3,.9,.36)) { const Ls=e-s,n=max(1,Math.round(Ls/1.3)),g=.11,pw=(Ls-(n+1)*g)/n; if (pw<.28) continue;
   for (let j=0; j<n; j++) { const x0=s+g+j*(pw+g); ring(T,x0,x0+pw,.33,.88,PFR,MB,1); ring(T,x0,x0+pw,.33,.88,PFI,BRC,26,1); } }
  if (o.up!==0) { const yt=h-.62*k-.34; for (const [s,e] of spans(a0,a1,[...holes.map(q=>[q[0],q[1],99,0,q[4]??.46]),...PI_],1.3,yt,.46)) { const Ls=e-s; if (Ls<.7) continue; const n=max(1,Math.round(Ls/2.6)),g=.2,pw=(Ls-(n+1)*g)/n;
   for (let j=0; j<n; j++) { const x0=s+g+j*(pw+g); ring(T,x0,x0+pw,1.36,yt,UPF,PLA,23); } } }
  if (o.co!==0) for (const [s,e] of spans(a0,a1,o.coh||[],h-.62*k,h,0)) {
   const P=COR.map(([d,b,f])=>[d*k,h-b*k,f]); ext(T,s,e,P.slice(0,4),CRM,5,0); ext(T,s,e,P.slice(3,10),GDA,4,0); ext(T,s,e,P.slice(9),CRM,5,0);
   dent(T,s,e,h-.33*k,h-.2*k,.03*k,.085*k,.048*k,.1*k,CRM,5);
  }
 };
 const wall2=(ax,c,a0,a1,h,holes,ys=1.05)=>{ // 복도 벽: 아래 (판벽 바탕) 대리석 · 위 회반죽 (E8)
  const q=(a,b,y0,y1)=>{ if (b-a<.01||y1-y0<.01) return; const f=(u0,u1,col,m)=>{ if (u1-u0<.01) return; surf(1,1,(u,v)=>ax==='x'?[L(a,b,u),L(u0,u1,v),c]:[c,L(u0,u1,v),L(a,b,u)],col,m); }; f(y0,min(y1,ys),MB,1); f(max(y0,ys),y1,PLA,23); };
  let s=a0; for (const [a,b,t,y0=0] of holes.slice().sort((p,r)=>p[0]-r[0])) { q(s,a,0,h); q(a,b,t,h); q(a,b,0,y0); s=b; } q(s,a1,0,h);
 };
 // 문틀 (E8): 판 (문 두께 안쪽) · 3단 띠 문틀 (45° 맞춤) · 받침 · 위 띠 + 코니스 (+ 박공). 지역좌표: 원점 = 문 아래 중앙, +Z = 방 쪽
 const frame=(w,h,col=MB,m=1,ped)=>{
  const T=PLW('x',0,1),W2=w/2,aw=min(.32,.19+w*.04),fl=m===2?WD:col;
  for (const s of [-1,1]) qd(T,[s*W2,0,-.16],[s*W2,0,.02],[s*W2,h,-.16],[s*W2,h,.02],[-s,0,0],fl,m);
  qd(T,[-W2,h,-.16],[W2,h,-.16],[-W2,h,.02],[W2,h,.02],[0,-1,0],fl,m);
  const AR=[[0,0],[0,.042],...arcP(.012,.044,.012,PI,PI*.45,4).slice(1),[.03,.05],[.034,.044],[aw*.42,.04],[aw*.42+.006,.032],[aw*.7,.029],[aw*.7+.006,.021],[aw-.022,.018],...arcP(aw-.011,.012,.009,PI*.6,0,3).slice(1),[aw,0]];
  ring(T,-W2-aw,W2+aw,0,h+aw,AR,col,m,0,1);
  for (const s of [-1,1]) cbox(T,s>0?W2-.01:-W2-aw-.02,s>0?W2+aw+.02:-W2+.01,0,.32,0,.056,col,m);
  const y0=h+aw,fw=W2+aw+.05,fh=min(.36,.2+w*.06);
  ext(T,-fw,fw,[[0,y0],[.034,y0],[.034,y0+fh],[0,y0+fh]],col,m);
  ring(PLW('x',0,1),-fw+.12,fw-.12,y0+.06,y0+fh-.06,[[0,.034],[.01,.044,1],[.02,.04],[.026,.034]],GD,4);
  const CN=[[0,y0+fh],[.05,y0+fh],[.05,y0+fh+.03],...arcP(.05,y0+fh+.08,.05,-PI/2,0,4).slice(1),[.1,y0+fh+.085],[.2,y0+fh+.085],[.2,y0+fh+.15],[.21,y0+fh+.15],...cyma(.21,y0+fh+.16,.24,y0+fh+.23,4),[.24,y0+fh+.24],[0,y0+fh+.24]];
  ext(T,-fw-.1,fw+.1,CN,col,m);
  if (ped) { const yb=y0+fh+.24,hw=fw+.1,t=Math.atan2(min(.42,hw*.28),hw),Lr=hypot(hw,hw*Math.tan(t))+.02;// 박공: 빗변 코니스 둘 + 박공벽 + 금 장식
   const RP=[[0,0],[.06,0],[.06,.04],...arcP(.06,.085,.045,-PI/2,0,4).slice(1),[.105,.09],[.13,.09],[.13,.13],...cyma(.13,.13,.16,.19,4).slice(1),[.16,.2],[0,.2]];
   ext(PLR(-hw,yb,t),0,Lr,RP,col,m); ext(PLR(hw,yb,t,-1),0,Lr,RP,col,m);
   const ty=hw*Math.tan(t); qd(T,[-hw,yb,.02],[hw,yb,.02],[0,yb+ty,.02],[0,yb+ty,.02],[0,0,1],col,m);
   const yc=yb+ty*.4; lathe([0,0,0],v=>[.1*sin(v*PI*.5)+.025*sin(v*PI*5)**2*(v<.8),.05*sin(v*PI)+.005],GD,4,16,6,q=>[q[0],yc+q[2],.02+q[1]]);
  }
 };
 const SCW=[[-4,15.75,PI],[4,11.65,0],[12,15.75,PI],[-11,11.65,0],[21,11.65,0],[17.5,18.2,-PI/2],[4,34,PI/2],[17,51.5,PI/2],[21,50,-PI/2],[12,67.6,PI/2],[-6.36,-6.1,PI/2],[6.36,-6.1,-PI/2],[-6.36,6.1,PI/2],[6.36,6.1,-PI/2]];// 벽등 [x,z,yaw] (build 의 SC)
 const build=()=>{
  /* ── 방 껍데기: 바닥 · 천장 · 벽 ── */
  bat(()=>{
   const M=RM.meet,C=RM.c1,P=RM.sp,H=RM.hall,D=RM.c2,O=RM.office;
   // 바닥 (대리석: 회의실·복도·홀), 집무실은 쪽모이
   for (const r of [M,C,P,H,D]) quad([r[0],0,r[2]],[r[1]-r[0],0,0],[0,0,r[3]-r[2]],[1,1,1],0,8,8);
   quad([O[0],0,O[2]],[O[1]-O[0],0,0],[0,0,O[3]-O[2]],[1,1,1],19,4,4);
   quad([-1.3,0,11],[2.6,0,0],[0,0,.4],[1,1,1],0); quad([18,0,60],[2,0,0],[0,0,.4],[1,1,1],19);
   // 천장
   for (const r of [M,C,P,H,D,O]) quad([r[0],r[4],r[2]],[r[1]-r[0],0,0],[0,0,r[3]-r[2]],CRM,5,4,4);
   // 회의실 벽 (비단 벽지 + 아래 판벽은 따로)
   wall('x',M[2],M[0],M[1],M[4],[],SILK,18);
   wall('x',M[3],M[0],M[1],M[4],[[-1.3,1.3,4.2]],SILK,18);
   for (const s of [-1,1]) wall('z',s*6.5,M[2],M[3],M[4],[[-9.15,-8.05,2.7],[7.65,8.75,2.7]],SILK,18);
   // 문간 안쪽 면 (두께 0.4)
   for (const x of [-1.3,1.3]) quad([x,0,11],[0,0,.4],[0,4.2,0],MB,1); quad([-1.3,4.2,11],[2.6,0,0],[0,0,.4],MB,1);
   for (const x of [18,20]) quad([x,0,60],[0,0,.4],[0,3.4,0],MB,1); quad([18,3.4,60],[2,0,0],[0,0,.4],MB,1);
   // 복도 1
   wall2('x',C[2],C[0],C[1],C[4],[[-9.55,-8.45,2.7],[-1.3,1.3,4.2],[8.45,9.55,2.7],[17.45,18.55,2.7]]);
   wall2('x',C[3],C[0],C[1],C[4],[[14,17.5,4.6]]);
   wall2('z',C[0],C[2],C[3],C[4],[[13.15,14.25,2.7]]); wall2('z',C[1],C[2],C[3],C[4],[[13.15,14.25,2.7]]);
   // 옆 통로
   wall2('z',P[0],P[2],P[3],P[4],[]); wall2('z',P[1],P[2],P[3],P[4],[[20.45,21.55,2.7]]);
   // 홀
   wall('x',H[2],H[0],H[1],H[4],[[14,17.5,4.6]],MB,1); wall('x',H[3],H[0],H[1],H[4],[[17,21,5]],MB,1);
   wall('z',H[0],H[2],H[3],H[4],[[29.45,30.55,2.7],[37.45,38.55,2.7]],MB,1); wall('z',H[1],H[2],H[3],H[4],[[33.45,34.55,6.9,ST.h]],MB,1);
   // 복도 2
   wall2('z',D[0],D[2],D[3],D[4],[[48.45,49.55,2.7]]); wall2('z',D[1],D[2],D[3],D[4],[[54.45,55.55,2.7]]);
   wall2('x',D[3],D[0],D[1],D[4],[[18,20,3.4]]);
   // 집무실 (판벽)
   wall('x',O[2],O[0],O[1],O[4],[[18,20,3.4]],SILK,18); wall('x',O[3],O[0],O[1],O[4],[],SILK,18);
   wall('z',O[0],O[2],O[3],O[4],[],SILK,18); wall('z',O[1],O[2],O[3],O[4],[],SILK,18);
   // 걸레받이 (어두운 대리석) · 코니스
   // E8: 복도 (c1 · 옆 통로 · c2) 벽 장식 = trim() · 홀은 옛 코니스 그대로 + 걸레받이 · 판벽 · 의자 높이 띠
   const cw=x=>[x-.85,x+.85,4.2,.68,.36],PX=()=>[-11,-4,4,12,21];
   trim('x',C[2],C[0],C[1],1,[[-9.55,-8.45,2.7],[-1.3,1.3,4.2],[8.45,9.55,2.7],[17.45,18.55,2.7]],C[4],{ pil: PX(0),coh: [[-1.9,1.9,99]] });
   trim('x',C[3],C[0],C[1],-1,[[14,17.5,4.6],...[-7.5,0,8,23.5].map(cw)],C[4],{ pil: PX(0) });
   trim('z',C[0],C[2],C[3],1,[[13.15,14.25,2.7]],C[4]); trim('z',C[1],C[2],C[3],-1,[[13.15,14.25,2.7]],C[4]);
   trim('z',P[0],P[2],P[3],1,[],P[4],{ k: .8 }); trim('z',P[1],P[2],P[3],-1,[[20.45,21.55,2.7]],P[4],{ k: .8 });
   trim('z',D[0],D[2],D[3],1,[[48.45,49.55,2.7]],D[4],{ k: .85,pil: [47,52.5,57] }); trim('z',D[1],D[2],D[3],-1,[[54.45,55.55,2.7]],D[4],{ k: .85,pil: [47,52.5,57] }); trim('x',D[3],D[0],D[1],-1,[[18,20,3.4]],D[4],{ k: .85,coh: [[17.6,20.4,99]] });
   const HO={ up: 0,co: 0 };
   trim('x',H[2],H[0],H[1],1,[[14,17.5,4.6]],H[4],HO); trim('x',H[3],H[0],H[1],-1,[[17,21,5]],H[4],HO);
   trim('z',H[0],H[2],H[3],1,[[29.45,30.55,2.7],[37.45,38.55,2.7]],H[4],HO); trim('z',H[1],H[2],H[3],-1,[[ST.z0,ST.z1,9]],H[4],HO);
   const skc=(ax,c,a0,a1,dir,h)=>{ band(ax,c,a0,a1,h-.28,h,.12,dir,CRM,5,[]); band(ax,c,a0,a1,h-.36,h-.3,.05,dir,GD,4,[]); };
   skc('x',H[2],H[0],H[1],1,H[4]); skc('x',H[3],H[0],H[1],-1,H[4]); skc('z',H[0],H[2],H[3],1,H[4]); skc('z',H[1],H[2],H[3],-1,H[4]);
   // 복도 천장: 벽기둥 위 들보 + 칸마다 회반죽 액자 몰딩 + 가운데 장미 장식 (E8)
   const CRF=[[0,0],[0,.03],...arcP(.016,.032,.016,PI,PI*.4,4).slice(1),[.034,.04],[.042,.026],[.05,.026],[.058,.012],[.07,.004],[.072,0]];
   const ceil=(h,ax,lo,hi,cuts,e0,e1,k)=>{ const T=PLC(h),bw=.26*k;// ax 'x': 칸이 x 로 이어짐 (가로 lo..hi = z)
    for (const x of cuts.slice(1,-1)) ax==='x'?cbox(T,x-bw,x+bw,lo,hi,0,.16*k,CRM,5):cbox({ p: (a,b,d)=>T.p(b,a,d),n: (na,nb,nd)=>T.n(nb,na,nd) },x-bw,x+bw,lo,hi,0,.16*k,CRM,5);
    for (let i=0; i<cuts.length-1; i++) { const a0=cuts[i]+(i?bw:0)+.34*k,a1=cuts[i+1]-(i<cuts.length-2?bw:0)-.34*k,b0=lo+.62*k,b1=hi-.62*k; if (a1-a0<.6||b1-b0<.5) continue;
     const TT=ax==='x'?T:{ p: (a,b,d)=>T.p(b,a,d),n: (na,nb,nd)=>T.n(nb,na,nd) }; ring(TT,a0,a1,b0,b1,CRF,CRM,5); ring(TT,a0+.16,a1-.16,b0+.16,b1-.16,CRF.map(([w,d,f])=>[w*.6,d*.6,f]),GDA,4);
     const cx=(a0+a1)/2,cz=(b0+b1)/2,R=min(.32,(b1-b0)*.22); lathe(ax==='x'?[cx,h,cz]:[cz,h,cx],v=>[R*(1-v*v)*(1+.12*sin(v*PI*6)**2),-(.025+.07*sin(v*PI*.5))],CRM,5,18,6); }
   };
   ceil(C[4],'x',C[2],C[3],[C[0],-11,-4,4,12,21,C[1]],0,0,1); ceil(P[4],'z',P[0],P[1],[P[2],20,P[3]],0,0,.8); ceil(D[4],'z',D[0],D[1],[D[2],47,52.5,57,D[3]],0,0,.85);
   for (const [ax,c,a0,a1,dir,ho] of [['x',M[2],M[0],M[1],1,[]],['x',M[3],M[0],M[1],-1,[[-1.3,1.3,4.2]]],['z',-6.5,M[2],M[3],1,[]],['z',6.5,M[2],M[3],-1,[]]]) { band(ax,c,a0,a1,M[4]-.45,M[4],.2,dir,CRM,5); band(ax,c,a0,a1,M[4]-.55,M[4]-.45,.08,dir,GD,4); }
   for (const [ax,c,a0,a1,dir,ho] of [['x',O[2],O[0],O[1],1,[[18,20,3.4]]],['x',O[3],O[0],O[1],-1,[]],['z',O[0],O[2],O[3],1,[]],['z',O[1],O[2],O[3],-1,[]]]) { band(ax,c,a0,a1,O[4]-.3,O[4],.14,dir,CRM,5); band(ax,c,a0,a1,0,.16,.03,dir,WD,2,ho); }
   // 회의실 판벽 (호두나무, 1.1 m) + 걸레받이
   for (const [ax,c,a0,a1,dir,ho] of [['x',M[2],M[0],M[1],1,[]],['x',M[3],M[0],M[1],-1,[[-1.3,1.3,4.2]]],['z',-6.5,M[2],M[3],1,[[-9.15,-8.05,2.7],[7.65,8.75,2.7]]],['z',6.5,M[2],M[3],-1,[[-9.15,-8.05,2.7],[7.65,8.75,2.7]]]]) {
    band(ax,c,a0,a1,0,1.15,.05,dir,WD,2,ho); band(ax,c,a0,a1,1.1,1.19,.09,dir,WD,2,ho); band(ax,c,a0,a1,0,.2,.08,dir,[.12,.06,.03],2,ho);
   }
   // 회의실 천장 격자 (우물반자): 들보 + 금띠
   for (let x=-6.5+2.17; x<6.4; x+=2.17) { blk(x-.2,x+.2,6.75,7.2,-11,11,CRM,5,10,8,6); blk(x-.13,x+.13,6.71,6.76,-11,11,GD,4,8,6,4); }
   for (let z=-11+2.2; z<10.9; z+=2.2) { blk(-6.5,6.5,6.75,7.2,z-.2,z+.2,CRM,5,10,8,6); blk(-6.5,6.5,6.71,6.76,z-.13,z+.13,GD,4,8,6,4); }
   // 홀 천장 격자
   for (let x=4+3.75; x<33.9; x+=3.75) blk(x-.3,x+.3,9.4,10,24,44,CRM,5,10,8,6);
   for (let z=24+4; z<43.9; z+=4) blk(4,34,9.4,10,z-.3,z+.3,CRM,5,10,8,6);
  },ONE);
  /* ── 회의실 끝벽: 추상 휘장판 · 빈 초상 액자 · 붉은 기 ── */
  bat(()=>{
   blk(-2.45,2.45,2.05,6.55,0,.08,GD,4,10); blk(-2.3,2.3,2.2,6.4,.05,.12,RED,17,12);
   for (const s of [-1,1]) {
    blk(s*4.6-1.05,s*4.6+1.05,2.55,5.75,0,.12,GD,4,8); blk(s*4.6-.88,s*4.6+.88,2.72,5.58,.08,.14,[.6,.58,.54],14,12);
    // 붉은 기 (천 주름)
    surf(16,10,(u,v)=>[s*(2.52+u*.6),L(6.6,1.4,v),.14+.05*sin(u*PI*5)*(.5+v)],RED,3);
    tube(v=>[s*(2.45+v*.72),6.65,.16],.035,GD,4,6,3);
   }
   for (const x of [-6,6]) blk(x-.22,x+.22,0,7.2,0,.16,WD,2,10);
  },[ins([0,0,-11],0,3)]);
  /* ── 판벽 기둥 (회의실 긴 벽): 나무 + 금 주두 ── */
  const MP=[]; for (const s of [-1,1]) for (const z of [-10,-6.1,-.35,.35,6.1,9.7]) MP.push(ins([s*6.5,0,z],-s*PI/2,3));
  bat(()=>{ blk(-.25,.25,0,6.75,0,.14,WD,2,10); blk(-.3,.3,0,.3,0,.18,[.12,.06,.03],2,10); blk(-.3,.3,6.2,6.45,0,.2,GD,4,8); },MP);
  /* ── 창: 밤하늘 · 깊은 문설주 · 벨벳 커튼 ── */
  const win=(w,h,y0,cur,col=MB)=>()=>{
   const W2=w/2;
   blk(-W2-.26,-W2,y0-.08,y0+h+.1,-.05,.24,col,1,12); blk(W2,W2+.26,y0-.08,y0+h+.1,-.05,.24,col,1,12);
   blk(-W2-.34,W2+.34,y0-.2,y0,-.05,.3,col,1,12); blk(-W2-.4,W2+.4,y0+h,y0+h+.34,-.05,.28,col,1,12);
   quad([-W2,y0,.02],[w,0,0],[0,h,0],[w,h,y0],9);
   if (!cur) return;
   const yt=y0+h+.55,cw=w*.5+.55;
   for (const s of [-1,1]) surf(30,16,(u,v)=>{ // 묶은 커튼: 위는 넓게, 끈 높이에서 바깥쪽으로 모임, 아래는 퍼짐
    const tie=.66,k=v<tie?L(1,.36,sm(0,tie,v)):L(.36,.6,sm(tie,1,v)),xo=s*(W2+.7),xi=s*(W2+.7-cw*k);
    const y=L(yt,.01,v),f=sin(u*PI*2*6.5+s)*L(.04,.1,v)*(1-.4*sm(.55,.7,v)),z=.42+f+.06*sin(v*PI)*(1-u);
    return [L(xo,xi,u),y,z];
   },RED,3);
   // 휘장 (스웨그) + 금 술
   surf(24,4,(u,v)=>{ const x=L(-W2-.95,W2+.95,u); return [x,yt+.42-v*(.5+.25*sin(u*PI*2)**2),.5+.08*sin(u*PI*16)*v]; },RED,3);
   tube(v=>{ const x=L(-W2-.95,W2+.95,v); return [x,yt-.08-.25*sin(v*PI*2)**2,.54]; },.03,GD,4,6,24);
   for (const s of [-1,1]) pill([s*(W2+.62),yt-.05-.66*(yt-.01),.5],[.06,.06,.06],2,GD,4,0,6,4);
  };
  bat(win(2,4.6,1.4,1),[-3.2,3.2].flatMap(z=>[ins([-6.5,0,z],PI/2),ins([6.5,0,z],-PI/2)]));
  bat(win(1.7,3.3,.9,1),[-7.5,0,8,23.5].map(x=>ins([x,0,16],PI)));
  bat(win(2.3,5.8,1.6,1),[[8,44,PI],[12.5,44,PI],[25.5,44,PI],[30,44,PI],[8,24,0],[25.5,24,0]].map(([x,z,y])=>ins([x,0,z],y)));
  bat(win(1.6,3,1.1,1,[.32,.17,.08]),[ins([14.6,0,72],PI),ins([23.4,0,72],PI)]);
  /* ── 회의 탁자 · 의자 · 마이크 · 물잔 ── */
  bat(()=>{
   blk(-1.25,1.25,.72,.8,-7.2,6.2,WD,2,8,24,8); blk(-1.06,1.06,.795,.805,-7.0,6.0,[.08,.2,.12],6,24,8,4);
   blk(-1.15,1.15,.58,.73,-7.1,6.1,WD,2,10);
   for (const z of [-6.6,-.5,5.6]) for (const s of [-1,1]) lathe([s*.95,0,z],v=>[.07+.05*sin(v*PI*3)**2+.04*(v<.1),v*.6],WD,2,10,10);
   for (let z=-5.4; z<5; z+=3.8) { lathe([0,.8,z],v=>[.05+.035*sin(v*PI)-.02*v,v*.26],[.75,.8,.82],12,12,6); lathe([.13,.8,z+.1],v=>[.04,v*.1],[.75,.8,.82],12,8,2); }
  },[ins([0,0,0],0,3)]);
  // 의자 (등받이 높은 가죽 의자), 지역: 좌석 중앙 바닥, +Z = 앉은 사람 정면
  const chair=hb=>()=>{
   blk(-.28,.28,.32,.41,-.27,.27,WD,2,10); pill([0,.45,.0],[.26,.055,.25],4,LEA,7,0,12,8);
   surf(10,14,(u,v)=>{ const x=L(-.25,.25,u),y=L(.5,hb,v),bow=.04*sin(u*PI); return [x,y,-.25-.05*(y-.5)+bow*(1-v*.3)+.015*sin(v*PI*6)*sin(u*PI)]; },LEA,7);
   surf(10,10,(u,v)=>{ const x=L(-.25,.25,u),y=L(.5,hb,v); return [x,y,-.32-.05*(y-.5)]; },LEA,7);
   tube(v=>{ const a=L(-.5,.5,v)*PI; return [sin(a)*.29,hb+.03+.05*cos(a),-.3-.05*(hb-.5)]; },.035,WD,2,6,10);
   for (const s of [-1,1]) { tube(v=>[s*.28,.5+.0*v,L(-.28,.25,v)],.03,WD,2,6,4); tube(v=>[s*.28,L(.5,hb+.03,v),-.29-.05*(L(.5,hb,v)-.5)],.03,WD,2,6,6); pill([s*.29,.66,.02],[.045,.03,.22],3,LEA,7,0,8,4); tube(v=>[s*.29,L(.41,.64,v),.2],.022,WD,2,6,3); }
   for (const [x,z] of [[-.23,-.23],[.23,-.23],[-.23,.22],[.23,.22]]) lathe([x,0,z],v=>[.03-.01*v+.012*sin(v*PI*2)**2,v*.33],WD,2,8,6);
  };
  bat(chair(1.28),SEATS.map(s=>ins([s[0],0,s[2]],s[3]))).k='chair';// .k = A4 자산 노드 (skw/palace_set 이 있으면 그 노드로 바꿔 그림)
  bat(chair(1.55),[ins([0,0,-7.95],0,3,0,0,1.06),ins([19,0,69.9],PI,3,0,0,1.06)]).k='chair_high';
  // 자리 소품: 마이크 · 물잔 · 서류철 (의자 지역좌표, 탁자 가장자리 ~0.5m 앞)
  bat(()=>{
   lathe([-.2,.8,.78],v=>[.06*(1-v*v),.03*v],BRZ,13,10,3);
   tube(v=>[-.2-.06*v,.83+.2*sin(v*PI*.5),.78-.18*v*v],.006,BRZ,13,5,10); pill([-.26,1.03,.58],[.018,.018,.05],2,BRZ,13,0,8,5);
   pill([-.26,1.03,.535],[.008,.008,.006],2,[1,.15,.1],11,0,6,4);
   lathe([.26,.8,.72],v=>[.033+.006*v,v*.12],[.7,.8,.82],12,10,3);
   blk(-.17,.17,.8,.815,.6,.9,[.28,.05,.04],7,10,8,4);
  },[...SEATS,[0,0,-7.95,0]].map(s=>ins([s[0],0,s[2]],s[3])));
  /* ── 샹들리에 (지역: 천장 고정점 = 원점, 아래로) ── */
  bat(()=>{
   tube(v=>[0,-v*1.1,0],.025,GD,4,6,3);
   lathe([0,-2.05,0],v=>[.08+.12*sin(v*PI)**2+.05*sin(v*PI*3)**2,v*.95],GD,4,14,12);
   for (const [n,R,y,cr] of [[10,.95,-1.75,.05],[6,.55,-1.25,.04]]) for (let k=0; k<n; k++) {
    const a=k/n*2*PI,c=cos(a),s=sin(a);
    tube(v=>[c*R*v,y+.3*sin(v*PI)-.1*v-.05,s*R*v],.018,GD,4,5,8);
    lathe([c*R,y-.15,s*R],v=>[.04+.02*v,v*.08],GD,4,8,2);
    pill([c*R,y-.01,s*R],[.035,.07,.035],2,[1,.82,.55],11,0,6,6);
    for (let j=0; j<3; j++) pill([c*R*1.05,y-.3-j*.09,s*R*1.05],[cr*.6,cr,cr*.6],2,[.9,.92,1],8,0,6,4);
   }
   for (const [n,R,y] of [[24,1.05,-1.95],[16,.7,-1.5],[10,.35,-2.2]]) for (let k=0; k<n; k++) {
    const a=k/n*2*PI; tube(v=>[cos(a)*R,y-.25*v,sin(a)*R],.004,[.9,.9,.9],8,3,2); pill([cos(a)*R,y-.3,sin(a)*R],[.025,.05,.025],2,[.9,.92,1],8,0,6,4);
   }
   lathe([0,-2.25,0],v=>[.09*sin(v*PI),-v*.35],[.9,.92,1],8,10,6);
  },[ins([0,7.2,-4.6],0,3),ins([0,7.2,4.6],.3,3),ins([17,10,34],0,3,0,0,1.45),ins([19,5.2,65],0,3,0,0,.72)],0).k='chandelier';
  /* ── 벽등 (지역: 벽면 = z0, +Z 방 쪽) ── */
  const SC=SCW;// 벽등 자리 (E8: 모듈 범위 SCW — 셰이더 그을음도 씀)
  bat(()=>{
   pill([0,3,.03],[.09,.2,.03],3,GD,4,0,8,6);
   for (const s of [-1,1]) {
    tube(v=>[s*.22*v,2.95+.18*sin(v*PI*.9),.05+.2*v],.014,GD,4,5,8);
    lathe([s*.22,3.0,.25],v=>[.035,v*.05],GD,4,8,2);
    lathe([s*.22,3.05,.25],v=>[.06+.05*v,v*.16],[1,.86,.62],11,12,3);
   }
  },SC.map(([x,z,y])=>ins([x,.1,z],y,3)),0).k='sconce';
  /* ── 대리석 기둥 (홀) · 벽기둥 (복도) ── */
  const col=h=>()=>{
   blk(-.66,.66,0,.42,-.66,.66,MD,1,10); blk(-.58,.58,.42,.56,-.58,.58,GD,4,10);
   blk(-.5,.5,.56,h-.7,-.5,.5,MB,1,14,12,12);
   blk(-.56,.56,h-.86,h-.76,-.56,.56,GD,4,10); blk(-.6,.6,h-.7,h-.45,-.6,.6,CRM,5,10); blk(-.7,.7,h-.45,h,-.7,.7,CRM,5,10);
  };
  bat(col(10),PIL.map(([x,z])=>ins([x,0,z],0,3))).k='column';
  const PB=bat(()=>{
   blk(-.42,.42,0,.32,-.1,.32,MD,1,10); blk(-.35,.35,.32,4.6,-.1,.25,[.74,.7,.64],1,14);
   blk(-.38,.38,4.0,4.1,-.1,.28,GD,4,10); blk(-.44,.44,4.6,5.1,-.1,.33,CRM,5,10);
  },PLS.map(([x,z,y])=>ins([x,0,z],y,3))); PB.k=PB.t='pilaster';// .t = E8 자산 노드 (skw/palace_trim 이 있으면 A4 노드 대신)
  /* ── 붉은 카펫 (c = 중심 가로좌표, 반폭, 축 0=x 방향 1=z 방향) ── */
  bat(()=>{
   const run=(x0,x1,z0,z1,ax)=>blk(x0,x1,-.02,.018,z0,z1,ax?[(x0+x1)/2,(x1-x0)/2,1]:[(z0+z1)/2,(z1-z0)/2,0],10,6,8,4);
   run(-11.6,25.6,12.9,14.5,0); run(14.95,16.55,14.5,23.9,1); run(15,16.5,24,36.2,1); run(15,19.8,36.2,37.8,0); run(18.2,19.8,37.8,43.95,1);
   run(18.2,19.8,44,59.9,1); run(-1.1,1.1,7.2,10.95,1);
   // 계단 디딤판 · 디딤판 카펫
   for (let i=0; i<ST.n; i++) {
    const x=ST.x0+i*(ST.x1-ST.x0)/ST.n,y=(i+1)*ST.h/ST.n;
    blk(x,34,0,y,ST.z0+.12,ST.z1-.12,MB,1,14,10,4); blk(x-.03,x+.4,y-.015,y+.02,32.4,35.6,[34,1.6,0],10,6,6,3);
    if (i<ST.n-1) { const xr=x+(ST.x1-ST.x0)/ST.n-.025; tube(v=>[xr,y+.032,L(32.28,35.72,v)],.011,GDA,4,6,2); for (const z of [32.28,35.72]) pill([xr,y+.03,z],[.02,.022,.016],2,GDA,4,0,6,4); }// E8: 놋쇠 계단 막대 + 고리
   }
   for (const [x0,x1,z,ax] of [[12.9,14.5,-11.6,1],[12.9,14.5,25.6,1],[15,16.5,24,0],[18.2,19.8,44,0],[18.2,19.8,59.9,0],[-1.1,1.1,10.95,0],[-1.1,1.1,7.2,0]]) tube(v=>ax?[z,.024,L(x0-.02,x1+.02,v)]:[L(x0-.02,x1+.02,v),.024,z],.016,GDA,4,6,2);// E8: 카펫 끝 · 문턱 놋쇠 막대
  },ONE);
  // 계단 난간: 손잡이 · 난간동자 · 엄지기둥
  bat(()=>{
   for (const z of [ST.z0-.05,ST.z1+.05]) {
    tube(v=>{ const x=L(ST.x0+.2,34,v),hh=x<ST.x1?(x-ST.x0)/(ST.x1-ST.x0)*ST.h:ST.h; return [x,hh+1.05,z]; },.06,WD,2,8,20);
    for (let x=ST.x0+.45; x<33.8; x+=.42) { const hh=x<ST.x1?(floor((x-ST.x0)/(ST.x1-ST.x0)*ST.n)+1)*ST.h/ST.n:ST.h; lathe([x,hh,z],v=>[.035+.03*sin(v*PI*1.5)**2,v*(1.0+(x<ST.x1?.15:0))],MB,1,8,6); }
    lathe([ST.x0+.1,0,z],v=>[.14+.05*(v<.15)+.03*sin(v*PI*4)**2,v*1.35],MB,1,12,10); pill([ST.x0+.1,1.45,z],[.11,.12,.11],2,GD,4,0,10,6);
   }
   const rp=x=>min(ST.h,(x-ST.x0)/(ST.x1-ST.x0)*ST.h+.3); // 측면 판 (경사) + 윗면
   for (const [a,b] of [[ST.z0-.2,ST.z0+.12],[ST.z1-.12,ST.z1+.2]]) for (const z of [a,b]) { surf(24,1,(u,v)=>{ const x=L(ST.x0,34,u); return [x,v*rp(x),z]; },MB,1); }
   for (const [a,b] of [[ST.z0-.2,ST.z0+.12],[ST.z1-.12,ST.z1+.2]]) { surf(24,1,(u,v)=>{ const x=L(ST.x0,34,u); return [x,rp(x),L(a,b,v)]; },MB,1); quad([ST.x0,0,a],[0,0,b-a],[0,.3,0],MB,1); }
  },ONE);
  /* ── 문짝 (경첩 = 원점, +X 로 폭, 두께 ±z) ── */
  const leaf=(w,h,lux)=>()=>{
   blk(0,w,0,h,-.06,.06,WD,2,14,12,8);
   const ph=lux?[[.35,h*.42],[h*.52,h-.3]]:[[.3,h*.45],[h*.55,h-.25]];
   for (const [y0,y1] of ph) for (const s of [-1,1]) { blk(.14,w-.14,y0,y1,s*.05,s*.075,[.2,.1,.05],2,24,10,6); blk(.22,w-.22,y0+.08,y1-.08,s*.07,s*.09,[.26,.13,.07],2,20,10,6);
    if (lux) { const z=s*.08,a=.18,b=w-.18; for (const [p,q] of [[[a,y0+.04],[b,y0+.04]],[[b,y0+.04],[b,y1-.04]],[[b,y1-.04],[a,y1-.04]],[[a,y1-.04],[a,y0+.04]]]) tube(v=>[L(p[0],q[0],v),L(p[1],q[1],v),z],.011,GD,4,5,2); } }
   for (const s of [-1,1]) { pill([w-.12,h*.47,s*.1],[.02,.16,.02],3,GD,4,0,6,6); pill([w-.12,h*.47,s*.07],[.035,.035,.03],2,GD,4,0,6,4); }
  };
  const L4=[ins([-1.3,0,11.25],0,2,0,-1),ins([1.3,0,11.25],PI,2,1,1)];
  bat(leaf(1.3,4.2,1),L4).k='door_grand';
  bat(leaf(1,3.4,1),[ins([18,0,60.3],0,2,2,-1),ins([20,0,60.3],PI,2,3,1)]).k='door_office';
  const SDI=SD.map((d,i)=>{ const y=d[2],xa=[cos(y),0,-sin(y)],c=[d[0]+sin(y)*.04,d[3]||0,d[1]+cos(y)*.04]; return ins(V3.add(c,V3.mul(xa,-.55)),y,2,4+i,1); });
  bat(leaf(.55,2.7,1),[...SDI,...SD.map((d,i)=>{ const y=d[2],xa=[cos(y),0,-sin(y)],c=[d[0]+sin(y)*.04,d[3]||0,d[1]+cos(y)*.04]; return insQ(V3.add(c,V3.mul(xa,.55)),y+PI,2,4+i,-1); })]).t='door_half';// E8: 옆문 = 양문 (반쪽 둘, 같은 경첩 각 · 거울) — 옛 한 짝 (A4 door_side) 대신
  // 문틀 (방 쪽 양면)
  bat(()=>frame(2.6,4.2,MB,1,1),[ins([0,0,11],PI),ins([0,0,11.4],0)]);
  bat(()=>frame(2,3.4,WD,2,1),[ins([19,0,60],PI),ins([19,0,60.4],0)]);
  bat(()=>frame(1.1,2.7,MB,1),SD.map(d=>ins([d[0],d[3]||0,d[1]],d[2])));
  bat(()=>frame(4,5,MB,1,1),[ins([19,0,44],PI),ins([19,0,44],0)]);
  bat(()=>frame(3.5,4.6,MB,1),[ins([15.75,0,16],PI),ins([15.75,0,24],0)]);
  // 옆문 뒤 어두운 전실 (열리면 보임)
  bat(()=>{ quad([-.8,0,-1.6],[1.6,0,0],[0,2.8,0],[.3,.28,.25],21); quad([-.8,0,-1.6],[0,0,1.6],[0,2.8,0],[.3,.28,.25],21); quad([.8,0,-1.6],[0,0,1.6],[0,2.8,0],[.3,.28,.25],21); quad([-.8,0,-1.6],[1.6,0,0],[0,0,1.6],[.2,.18,.16],21); quad([-.8,2.8,-1.6],[1.6,0,0],[0,0,1.6],[.3,.28,.25],21); },SD.map(d=>ins([d[0],d[3]||0,d[1]],d[2])),0);
  /* ── 집무실: 책상 · 램프 · 전화 · 지구의 · 책장 · 소파 · 카펫 · 빈 초상 ── */
  bat(()=>{
   // 책상 (지역: 책상 중앙 바닥, +Z = 앉는 사람 쪽 반대 → 인스턴스 yaw 0, 월드에 직접)
   blk(17.3,20.7,.74,.81,67.8,69.2,WD,2,8,24,8); blk(17.6,20.4,.805,.815,68.0,69.0,[.06,.17,.09],6,16,8,4);
   for (const x of [17.45,19.85]) { blk(x,x+.7,0,.74,67.9,69.1,WD,2,10); for (let k=0; k<3; k++) { blk(x+.06,x+.64,.08+k*.22,.27+k*.22,67.86,67.9,[.3,.16,.08],2,8,8,4); pill([x+.35,.18+k*.22,67.84],[.04,.012,.012],3,GD,4,0,6,4); } }
   blk(18.15,19.85,.3,.72,67.92,68.0,WD,2,10);
   // 초록 갓 램프
   lathe([19.75,.815,68.25],v=>[.1-.06*v,v*.04],GD,4,12,2); tube(v=>[19.75,.85+v*.32,68.25+.0],.012,GD,4,6,3);
   surf(14,6,(u,v)=>{ const a=L(-.1,1.1,u)*PI; return [19.75+cos(a)*.2*L(1,.9,v),1.17+sin(a)*.09*L(1,.6,v)*(a<0||a>PI?0:1),68.25+L(-.11,.11,v)]; },[.05,.3,.1],20);
   pill([19.75,1.13,68.25],[.18,.015,.08],3,[1,.85,.6],11,0,10,4);
   // 전화 2대
   for (const [x,c] of [[18.2,BRZ],[18.6,[.62,.58,.5]]]) {
    pill([x,.86,68.55],[.11,.05,.13],4,c,13,0,10,6); pill([x,.93,68.55],[.15,.025,.04],3,c,13,0,10,4);
    for (const s of [-1,1]) pill([x+s*.13,.92,68.55],[.035,.035,.05],3,c,13,0,6,4);
    lathe([x,.9,68.45],v=>[.045,v*.01],[.8,.8,.75],12,10,1);
   }
   // 서류 · 펜꽂이 · 명패 없음
   blk(18.9,19.4,.815,.83,68.45,68.8,[.82,.8,.74],21,8,6,3); lathe([20.3,.815,68.6],v=>[.035,v*.11],GD,4,8,2);
   // 지구의
   lathe([23.6,0,69.3],v=>[.22-.15*v+.04*sin(v*PI*3)**2,v*.62],WD,2,12,8); pill([23.6,1.02,69.3],[.3,.3,.3],2,[.2,.35,.42],15,0,20,14);
   tube(v=>{ const a=L(-.6,.6,v)*PI; return [23.6+sin(a)*.34,1.02+cos(a)*.34,69.3]; },.012,GD,4,5,16);
   // 책장 (동벽 · 서벽 일부)
   const shelf=(x0,x1,z0,z1,fx)=>{
    blk(x0,x1,0,2.6,z0,z0+.06,WD,2,10); blk(x0,x1,0,2.6,z1-.06,z1,WD,2,10); blk(x0,x1,2.5,2.66,z0-.05,z1+.05,WD,2,10);
    const back=fx>0?x1:x0; blk(back-.03,back+.03,0,2.6,z0,z1,WD,2,10);
    for (let k=0; k<6; k++) { const y=.1+k*.47; blk(x0,x1,y,y+.035,z0,z1,WD,2,10,8,4);
     if (k===0) continue; let z=z0+.08; while (z<z1-.12) { const w=.03+rnd()*.045,h=.26+rnd()*.13,c=[[.35,.06,.04],[.08,.16,.1],[.1,.1,.22],[.4,.3,.15],[.15,.08,.05]][rnd()*5|0]; const d=.22+rnd()*.06,xf=fx>0?x1-.04-d:x0+.04; bx(xf,xf+d,y+.035,y+.035+h,z,z+w,c,16); z+=w+.004+(rnd()<.08?.12:0); } }
   };
   shelf(25.55,26,61.6,66.5,1); shelf(25.55,26,66.7,71.6,1); shelf(12,12.45,68.8,71.6,-1);
   // 소파 (가죽, 서벽)
   blk(12.35,13.4,.18,.45,62.5,66.5,LEA,7,6); for (const z of [63.2,64.5,65.8]) pill([12.95,.5,z],[.42,.09,.62],4,LEA,7,0,10,6);
   pill([12.42,.82,64.5],[.12,.42,1.95],4,LEA,7,0,10,8); for (const z of [62.6,66.4]) tube(v=>[L(12.4,13.45,v),.62,z],.14,LEA,7,10,6);
   for (const z of [62.6,66.4]) for (const x of [12.45,13.35]) lathe([x,0,z],v=>[.04,v*.18],WD,2,6,2);
   // 탁자 (소파 앞)
   blk(14.1,15.1,.42,.47,63.6,65.4,WD,2,10); for (const z of [63.7,65.3]) for (const x of [14.2,15]) lathe([x,0,z],v=>[.03,v*.42],WD,2,6,2);
   // 카펫 · 빈 초상
   blk(15.6,22.4,-.02,.016,62,69.6,[1,1,1],22,8,10,4);
   blk(17.9,20.1,2.0,4.6,71.86,72,GD,4,8); blk(18.05,19.95,2.15,4.45,71.84,71.9,[.6,.58,.54],14,12);
   // 깃대 (추상 붉은 기)
   for (const x of [17.2,20.8]) { lathe([x,0,71.4],v=>[.12-.08*v,v*.1],GD,4,10,2); tube(v=>[x,v*2.9,71.4],.018,GD,4,6,3); pill([x,2.95,71.4],[.04,.05,.04],2,GD,4,0,6,4); surf(8,10,(u,v)=>[x+(x<19?1:-1)*.03*sin(u*PI*4),L(2.8,1.4,v),71.4-.06+u*.12+.04*sin(v*PI*3+u)],RED,3); }
  },[ins([0,0,0],0,3)]);
  /* ── E8: 복도 그림 (금 액자 · 흔한 풍경) · 대리석 받침 + 도자기 병 — 난수 없음 (insQ) ── */
  const pic=(w,h,k)=>()=>{ const T=PLW('x',0,1),fw=.13;
   ring(T,-w/2-fw,w/2+fw,-h/2-fw,h/2+fw,[[0,0],[0,.03],...arcP(.022,.034,.022,PI,PI*.3,4).slice(1),[.045,.06],[.056,.052],...arcP(.07,.055,.014,PI,0,4).slice(1),[.09,.05],[.104,.036],[.112,.022],[.12,.02],[.124,.01],[fw,.008]],GDA,4);
   qd(T,[-w/2,-h/2,.01],[w/2,-h/2,.01],[-w/2,h/2,.01],[w/2,h/2,.01],[0,0,1],[w,h,k],24);
  };
  bat(pic(1,1.3,1),[[-2.55,16,PI],[2.55,16,PI],[5.46,16,PI],[10.54,16,PI],[19.37,16,PI],[17.5,23,-PI/2],[17,45.3,PI/2],[21,45.3,-PI/2],[21,58.7,-PI/2]].map(([x,z,y])=>insQ([x,2.7,z],y,3))).t='pic_v';
  bat(pic(1.7,1.15,2),[[-6.23,11.4,0,2.75],[6.23,11.4,0,2.75],[14.73,11.4,0,2.75],[23.7,11.4,0,2.75],[14,20,PI/2,2.5],[17,54.75,PI/2,2.7]].map(([x,z,y,h])=>insQ([x,h,z],y,3))).t='pic_h';
  bat(()=>{ const T=PLW('x',0,1),zc=.3;
   cbox(T,-.27,.27,0,.1,zc-.27,zc+.27,MD,1);
   cbox(T,-.24,.24,.1,.16,zc-.24,zc+.24,MB,1); cbox(T,-.19,.19,.16,.98,zc-.19,zc+.19,MB,1); cbox(T,-.23,.23,.98,1.04,zc-.23,zc+.23,MB,1); cbox(T,-.25,.25,1.04,1.08,zc-.25,zc+.25,MB,1);
   lathe([0,1.08,zc],v=>[v<.06?.066:v>.86?.058+.08*sm(.93,1,v):.058+.098*sin(PI*((v-.06)/.8)**.85)**.9,v*.51],[.82,.84,.85],25,16,14);
  },[-2.8,2.8].map(x=>insQ([x,0,11.4],0,3))).t='plinth';
 };
 const UB=new Float32Array(4+24+128);// 옛 유니폼 배치 그대로 (update 가 씀 → 엔진 3 prepare 가 읽음): s · 문 각 d[0..5] (d[5] = 스토리 5 천장 구멍) · 등 16 (위치·반경, rgb)
 for (let i=0; i<16; i++) { const l=LT[i],o=28+i*8; UB.set([l[0],l[1],l[2],l[3],WARM[0]*l[4]*3,WARM[1]*l[4]*3,WARM[2]*l[4]*3,0],o); }
 UB.set([1.6,1.25,.75],28+14*8+4); // 책상 램프 (초록 갓 아래 따뜻한 빛)
 const T3=typeof THREE3!=='undefined'?THREE3:null,TEXN=['marble','wood','fabric','plaster'],TMEAN={ marble: [.687,.678,.651],wood: [.17,.072,.023],fabric: [.147,.155,.173],plaster: [.534,.514,.456] };// 엔진 3 (THREE3 없으면 CPU 만) · 공용 타일 텍스처 (common/<k>_c) · 선형 평균 (세부 = tex / 평균)
 const R3={ ready: 0,root: null,batches: [],doors: [],mats: null,U: null,tex: {},spot: -1,was: 0,wins: 0,kit: 0,kmats: [],trim: 0 };PL.r3=R3;// 엔진 3 객체 (init 에서 한 번) · 진단 · 테스트용 (읽기 전용)
 const SUN=(()=>{ const a=205*PI/180,e=10*PI/180; return [sin(a)*cos(e),sin(e),cos(a)*cos(e)]; })(),SC=[3.4,1.62,.62];// 지는 해 (스토리 5 바깥과 같은 방위 205°, 고도 10°) → 창으로 드는 저녁 햇살 · 햇빛 색 (G.env 는 실내 밤 그대로 둠)
 const WL=[[2,4.6,1.4,-6.5,-3.2,PI/2,RM.meet],[2,4.6,1.4,-6.5,3.2,PI/2,RM.meet],[2,4.6,1.4,6.5,-3.2,-PI/2,RM.meet],[2,4.6,1.4,6.5,3.2,-PI/2,RM.meet],
  ...[-7.5,0,8,23.5].map(x=>[1.7,3.3,.9,x,16,PI,RM.c1]),...[[8,44,PI],[12.5,44,PI],[25.5,44,PI],[30,44,PI],[8,24,0],[25.5,24,0]].map(([x,z,y])=>[2.3,5.8,1.6,x,z,y,RM.hall]),
  [1.6,3,1.1,14.6,72,PI,RM.office],[1.6,3,1.1,23.4,72,PI,RM.office]];// 창 (build 의 win() 과 같은 자리): 폭 · 높이 · 아래 · x · z · 방위 · 방
 const SUNW=WL.map(([w,h,y0,x,z,yw,rm])=>{ // 해를 보는 창 → 빛기둥 좌표 (아핀 3 줄: 창 가로 u · 세로 v · 들어온 깊이 s) — X = 창 점 + L·s, L = −SUN
  const n=[sin(yw),0,cos(yw)],L=SUN.map(v=>-v),ln=L[0]*n[0]+L[2]*n[2]; if (ln<.15) return null;
  const k=1/ln,ex=[cos(yw),0,-sin(yw)],wq=[x+n[0]*.02,0,z+n[2]*.02],wn=wq[0]*n[0]+wq[2]*n[2],el=ex[0]*L[0]+ex[2]*L[2];
  return { s: [n[0]*k,0,n[2]*k,-wn*k],u: [ex[0]-el*n[0]*k,0,ex[2]-el*n[2]*k,el*wn*k-(ex[0]*x+ex[2]*z)],v: [-L[1]*n[0]*k,1,-L[1]*n[2]*k,L[1]*wn*k-y0],w: w/2,h,rm };
 }).filter(Boolean);
 const OCC=[...PIL.map(([x,z])=>[x-.5,0,z-.5,x+.5,10,z+.5]),[26.3,0,29.75,34,5.2,30.15],[26.3,0,37.85,34,5.2,38.25],[ST.x0,0,ST.z0,34,ST.h,ST.z1],[-1.25,0,-7.2,1.25,.8,6.2]];// 햇빛 가림 상자 (기둥 6 · 계단 옆판 · 계단 · 회의 탁자) [x0,y0,z0,x1,y1,z1]
 const CH=[0,1,8,13],MI=22;// 샹들리에 등 (LT 번호) — 가까운 하나에 그림자 스폿
 const kit3=()=>{ // 재질: 궁 (InstancedMesh 전부 · 옛 WGSL fs 무늬 그대로 TSL) — 빛 = 옛 16 등 해석 조명 + 저녁 햇살 (바닥 · 벽 빛 조각 · 빛기둥 산란) + three PBR (점광 풀 · 스폿 그림자 · PMREM · GTAO · SSR)
  const S=T3.TSL,{ Fn,If,Loop,float,vec2,vec3,vec4,uniform,uniformArray,attribute,varying,mix,select,max,min,abs,fract,floor,mod,sin: sn,exp,dFdx,dFdy,sign,cross,pow,length,normalize,dot,step,fwidth,atan,round,texture,Discard,positionWorld,positionGeometry,normalViewGeometry,normalWorldGeometry,positionViewDirection,cameraPosition,reflect }=S;
  const GU=G.U||{},UT=GU.time||uniform(0);
  const nzd=new Uint8Array(65536); for (let i=0; i<65536; i++) { let h=Math.imul(i^0x9e3779b9,0x85ebca6b); h^=h>>>13; h=Math.imul(h,0xc2b2ae35); h^=h>>>16; nzd[i]=h&255; }// 백색 잡음 256² (옛 noiseTex 자리 · 해시라 난수 안 씀)
  const nt=new T3.DataTexture(nzd,256,256,T3.RedFormat,T3.UnsignedByteType); nt.wrapS=nt.wrapT=T3.RepeatWrapping; nt.magFilter=nt.minFilter=T3.LinearFilter; nt.generateMipmaps=false; nt.colorSpace=T3.NoColorSpace; nt.name='palace.noise'; nt.needsUpdate=true;
  const NT=texture(nt),nz=p=>NT.sample(p.mul(.0039)).level(0).x;
  const ph=m=>{ const d=new Uint8Array(64); for (let i=0; i<16; i++) { for (let j=0; j<3; j++) d[i*4+j]=Math.round(255*m[j]**(1/2.2)); d[i*4+3]=255; } const t=new T3.DataTexture(d,4,4,T3.RGBAFormat,T3.UnsignedByteType); t.wrapS=t.wrapT=T3.RepeatWrapping; t.magFilter=T3.LinearFilter; t.minFilter=T3.LinearMipmapLinearFilter; t.generateMipmaps=true; t.colorSpace=T3.SRGBColorSpace; t.name='palace.ph'; t.needsUpdate=true; return t; };// 자리표시 (평균색 · 같은 형식 → 진짜 텍스처가 와도 같은 셰이더)
  for (const k of TEXN) R3.tex[k]=texture(ph(TMEAN[k]));
  const dT=(k,uv,a)=>mix(vec3(1),R3.tex[k].sample(uv).rgb.div(vec3(...TMEAN[k])),a);// 타일 세부 (평균 1) · 세기 a
  const C=v=>typeof v==='number'?float(v):v;
  const ss=(a,b,x)=>{ const t=(typeof a==='number'&&typeof b==='number'?C(x).sub(a).mul(1/(b-a)):C(x).sub(a).div(C(b).sub(a))).clamp(0,1); return t.mul(t).mul(t.mul(-2).add(3)); };// smoothstep (e0 > e1 도 옛 WGSL 처럼)
  const fd=(s,px)=>float(s*.35).div(px).sub(.5).clamp(0,1),ln=(x,w,px)=>{ const t=abs(x).sub(w).div(px).clamp(0,1); return float(1).sub(t.mul(t).mul(t.mul(-2).add(3))); };
  const h21=p=>{ const q=fract(p.mul(vec2(123.34,456.21))),r=q.add(dot(q,q.add(45.32))); return fract(r.x.mul(r.y)); };
  const vein=(q,px,k)=>{ const t=nz(q.mul(.6)).mul(1.6).add(nz(q.mul(2.1)).mul(.6)),v=abs(sn(dot(q,vec2(.55,.83)).mul(k).add(t.mul(4)))); return float(1).sub(ss(0,.07,v)).mul(fd(.04,px)).mul(.8).add(float(1).sub(ss(0,.35,v)).mul(.25)); };// 대리석 결
  const vein2=(q,px)=>{ const w=vec2(nz(q.mul(.31).add(7.1)),nz(q.mul(.29).add(3.3))).mul(2.2),a=nz(q.mul(.55).add(w)),b=nz(q.mul(1.7).add(w.mul(1.6)).add(11));// E8 대리석 결: 비틀린 능선 (굵기 · 세기 고르지 않게) — 옛 등고선 무늬 대신
   const r1=pow(float(1).sub(abs(a.mul(2).sub(1))),float(14)).mul(ss(.35,.75,nz(q.mul(.13).add(2)))),r2=pow(float(1).sub(abs(b.mul(2).sub(1))),float(22)).mul(.45).mul(ss(.4,.8,nz(q.mul(.21).add(9))));
   return r1.add(r2).mul(fd(.03,px).mul(.6).add(.4)).clamp(0,1); };
  const U=R3.U={ lp: uniformArray(LT.map((l,i)=>new T3.Vector4(UB[28+i*8],UB[29+i*8],UB[30+i*8],UB[31+i*8])),'vec4'),lc: uniformArray(LT.map((l,i)=>new T3.Vector4(UB[32+i*8],UB[33+i*8],UB[34+i*8],l[1]>2.9&&l[1]<3.5?1:0)),'vec4'),
   ho: uniform(new T3.Vector4()),ssr: uniform(0),ao: uniform(1),sk: uniform(0),sh: uniform(1),dl: uniformArray([0,1,2,3].map(()=>new T3.Vector4(0,-1e4,0,0)),'vec4'),dc: uniformArray([0,1,2,3].map(()=>new T3.Vector4()),'vec4') };// 등 16 · 천장 구멍 · SSR 켜짐 (가짜 바닥 반사 줄임) · GTAO 켜짐 (구석 AO 줄임) · 빛기둥 산란 세기 (t ≥ 3) · 햇살 가림 계산 (t ≥ 2) · 공용 점광 4 (총구 섬광 · 불 — 옛 g.lights 처럼, 등불 복제본 제외)
  const SV=vec3(...SUN),SCv=vec3(...SC),IV=vec3(...SUN.map(v=>1/v));
  const RMS=Object.values(RM);
  const wallD=P=>{ let d=float(9); for (const r of RMS) { const In=P.x.greaterThanEqual(r[0]).and(P.x.lessThanEqual(r[1])).and(P.z.greaterThanEqual(r[2])).and(P.z.lessThanEqual(r[3])); d=select(In,min(d,min(min(P.x.sub(r[0]),float(r[1]).sub(P.x)),min(P.z.sub(r[2]),float(r[3]).sub(P.z)))),d); } return d; };// 방 벽까지 수평 거리 (구석 어둡게)
  const aff=(r,X)=>dot(vec3(r[0],r[1],r[2]),X).add(r[3]);
  const winLt=(W,u,v,bl)=>{ // 창 모양 빛 (창살 3×6 · 반그림자 bl m)
   const ins=ss(bl.add(W.w).negate(),bl.sub(W.w),u).mul(ss(bl.add(W.w),float(W.w).sub(bl),u)).mul(ss(bl.negate(),bl,v)).mul(ss(bl.add(W.h),float(W.h).sub(bl),v));
   const ax=bl.mul(3/(2*W.w)).clamp(.006,.2),ay=bl.mul(6/W.h).clamp(.006,.2),bx=ss(float(.475).sub(ax),float(.475).add(ax),abs(fract(u.div(2*W.w).add(.5).mul(3)).sub(.5))),by=ss(float(.47).sub(ay),float(.47).add(ay),abs(fract(v.div(W.h).mul(6)).sub(.5)));
   return ins.mul(float(1).sub(max(bx,by).mul(.85)));
  };
  const winR=(W,u,v,bl)=>ss(bl.add(W.w).negate(),bl.sub(W.w),u).mul(ss(bl.add(W.w),float(W.w).sub(bl),u)).mul(ss(bl.negate(),bl,v)).mul(ss(bl.add(W.h),float(W.h).sub(bl),v));// 창 사각형만 (빛기둥 산란 · 창살 없음)
  const occl=P=>{ let o=float(1); for (const b of OCC) { const t1=vec3(b[0],b[1],b[2]).sub(P).mul(IV),t2=vec3(b[3],b[4],b[5]).sub(P).mul(IV),a=min(t1,t2),c=max(t1,t2),t0=max(max(a.x,a.y),max(a.z,.03)),tx=min(min(c.x,c.y),c.z); o=o.mul(float(1).sub(step(t0,tx))); } return o; };// 해 쪽 반직선이 상자에 막힘
  const slab=(a0,da,lo,hi)=>{ const d=select(abs(da).lessThan(1e-5),float(1e-5),da),t1=C(lo).sub(a0).div(d),t2=C(hi).sub(a0).div(d); return [min(t1,t2),max(t1,t2)]; };
  const sky=(d,px)=>{ // 창 밖: 지는 해 하늘 · 해 · 도시 실루엣 · 창 불빛 (시차 있는 원통 투영)
   const a=atan(d.x,d.z).mul(30),y=d.y,g=max(dot(d,SV),0);
   const sl=nz(vec2(a.mul(.9),3)).mul(.05).add(.02).add(step(.7,nz(vec2(a.mul(.35),7))).mul(.04));
   let c=mix(vec3(1.25,.5,.18),vec3(.34,.2,.3),ss(-.02,.22,y)); c=mix(c,vec3(.05,.07,.16),ss(.16,.7,y));
   c=c.mul(mix(float(.55),float(1.25),pow(g,2))).add(vec3(2.4,1,.32).mul(pow(g,7)).mul(.9)).add(vec3(16,8,2.6).mul(ss(.9992,.9997,g)));
   const q=vec2(a.mul(3),y.mul(90)),hh=h21(floor(q)),city=vec3(.03,.022,.024).add(vec3(1,.72,.4).mul(step(.86,hh)).mul(1.2).mul(fd(.5,px.mul(90))));
   return select(y.lessThan(sl),mix(city,c.mul(.3),ss(-.04,.02,y.sub(sl)).mul(.5)),c);
  };
  const lit=(P,N,E,al,gl,met,ao,flr)=>{ // 빛 (궁 재질 · A4 자산 재질 공용): 옛 shade() 등 16 + 공용 점광 4 + 바닥 반사 (flr) + 저녁 햇살 빛 조각 · 빛기둥 산란 → 방사 휘도
   const dif=vec3(.03,.026,.021).mul(N.y.mul(.45).add(.55)).mul(ao).toVar('paDif'),spc=vec3(0).toVar('paSpc'),sp=gl.mul(gl).mul(900).add(6).toVar('paSp');// 옛 shade(): 등 16 (Blinn · (1 − d²/r²)² 감쇠)
   Loop(16,({ i })=>{ const a=U.lp.element(i),v=a.xyz.sub(P),d2=dot(v,v),r2=a.w.mul(a.w);
    If(d2.lessThan(r2),()=>{ const Lv=v.mul(d2.inverseSqrt()),w=float(1).sub(d2.div(r2)),lw=U.lc.element(i).w,cc=U.lc.element(i).xyz.mul(w.mul(w).div(d2.mul(.6).add(.5))).mul(mix(float(1),mix(float(.42),float(1.85),ss(.32,.78,abs(Lv.y))),lw));// E8: 벽등 (w 1) = 갓 위아래로 빛 웅덩이 · 옆은 갓 천 너머 어둡게
     dif.addAssign(cc.mul(max(dot(N,Lv),0).mul(.8).add(ao.mul(.2)))); spc.addAssign(cc.mul(pow(max(dot(N,normalize(Lv.add(E))),0),sp)).mul(sp.add(8)).mul(.035)); }); });
   Loop(4,({ i })=>{ const a=U.dl.element(i),v=a.xyz.sub(P),d=length(v); If(a.w.greaterThan(0).and(d.lessThan(a.w)),()=>{ const f=float(1).sub(d.div(a.w)); dif.addAssign(U.dc.element(i).xyz.mul(f.mul(f)).mul(max(dot(N,v.div(max(d,1e-3))),0))); }); });// 공용 점광 (옛 셰이더 그대로: (1 − d/r)²)
   const nv=max(dot(N,E),0),fr=mix(float(.04),float(1),pow(float(1).sub(nv),5)),R=reflect(E.negate(),N);
   const env=mix(vec3(.025,.02,.016),vec3(.16,.12,.08),ss(-.3,.9,R.y)).mul(ao),tint=mix(vec3(1),al.mul(2.2),met);
   const out=al.mul(dif).mul(float(1).sub(met.mul(.85))).add(tint.mul(spc.mul(gl).add(env.mul(gl).mul(mix(fr,float(1),met)).mul(1.2)))).toVar('paOut');
   if (flr) If(flr,()=>{ // 바닥 반사: 위쪽 밝은 등의 흐릿한 상 (SSR 이 켜지면 줄임)
    const rf=vec3(0).toVar('paRf'); Loop(16,({ i })=>{ const a=U.lp.element(i),v=a.xyz.sub(P),d=length(v); If(d.lessThan(a.w.mul(1.4)),()=>{ rf.addAssign(U.lc.element(i).xyz.mul(pow(max(dot(R,v.div(d)),0),mix(float(60),float(900),gl))).mul(mix(float(.6),float(3),gl)).div(d.mul(.3).add(1))); }); });
    out.addAssign(rf.mul(mix(float(.04),float(.5),pow(float(1).sub(nv),3))).mul(gl).mul(float(1).sub(U.ssr.mul(.75))));
    const hd=P.xz.sub(cameraPosition.xz),D=max(length(hd),.05),hx=hd.x.div(D),hz=hd.y.div(D);// E8: 벽 아랫부분 (걸레받이 · 판벽 · 의자 띠 · 회반죽) 의 흐린 바닥 반사 — 반사 광선이 방 상자 벽에 닿는 높이 (가짜 평면 반사, SSR 이 켜지면 줄임)
    let tt=float(40); for (const r of RMS) { const In=P.x.greaterThan(r[0]).and(P.x.lessThan(r[1])).and(P.z.greaterThan(r[2])).and(P.z.lessThan(r[3]));
     const tx=select(hx.greaterThan(0),float(r[1]).sub(P.x).div(max(hx,1e-4)),float(r[0]).sub(P.x).div(min(hx,-1e-4))),tz=select(hz.greaterThan(0),float(r[3]).sub(P.z).div(max(hz,1e-4)),float(r[2]).sub(P.z).div(min(hz,-1e-4))); tt=select(In,min(tt,min(tx,tz)),tt); }
    const yr=tt.mul(cameraPosition.y.sub(P.y)).div(D),bw=tt.mul(.04).add(.02),wa=mix(mix(mix(vec3(.06,.055,.06),vec3(.62,.58,.5),ss(float(.25).sub(bw),float(.25).add(bw),yr)),vec3(.25,.1,.065),ss(float(.33).sub(bw),float(.33).add(bw),yr).mul(ss(float(.9).add(bw),float(.9).sub(bw),yr))),vec3(.52,.47,.38),ss(float(1.1).sub(bw),float(1.1).add(bw),yr));
    const Fw=mix(float(.07),float(.82),pow(float(1).sub(nv),2.5)).mul(pow(gl,1.5)).mul(float(1).sub(U.ssr.mul(.75))).mul(ss(14,4,tt));// 반사 비중 (프레넬 · 광택) — 확산을 그만큼 덜어 냄 (윤나는 돌: 반사가 확산을 대신)
    out.addAssign(mix(wa,vec3(.4,.34,.27),ss(2,9,tt)).mul(dif).mul(1.35).sub(al.mul(dif).mul(float(1).sub(met.mul(.85)))).mul(Fw));
   });
   if (SUNW.length) { const sun=float(0).toVar('paSun'),scat=float(0).toVar('paSc'),D=P.sub(cameraPosition),dist=length(D),Dn=D.div(dist),Cp=cameraPosition;// 저녁 햇살: 바닥 · 벽 빛 조각 (창살 그림자 · 가림 상자) + 카메라 → 면 사이 빛기둥 산란
    for (const W of SUNW) { const r=W.rm,s=aff(W.s,P),u=aff(W.u,P),v=aff(W.v,P);
     If(s.greaterThan(-.05).and(P.x.greaterThan(r[0]-.06)).and(P.x.lessThan(r[1]+.06)).and(P.z.greaterThan(r[2]-.06)).and(P.z.lessThan(r[3]+.06)).and(P.y.lessThan(r[4]+.05)).and(abs(u).lessThan(W.w+.4)).and(v.greaterThan(-.4)).and(v.lessThan(W.h+.4)),()=>{
      const lt=winLt(W,u,v,s.mul(.008).add(.012)).mul(max(dot(N,SV),0)).toVar(); If(U.sh.greaterThan(0).and(lt.greaterThan(.002)),()=>{ lt.mulAssign(occl(P)); }); sun.addAssign(lt); });
     If(U.sk.greaterThan(0),()=>{
      const [a0,a1]=slab(aff(W.s,Cp),dot(vec3(W.s[0],W.s[1],W.s[2]),Dn),0,1e4),[b0,b1]=slab(aff(W.u,Cp),dot(vec3(W.u[0],W.u[1],W.u[2]),Dn),-W.w,W.w),[c0,c1]=slab(aff(W.v,Cp),dot(vec3(W.v[0],W.v[1],W.v[2]),Dn),0,W.h);
      const [x0,x1]=slab(Cp.x,Dn.x,r[0],r[1]),[z0,z1]=slab(Cp.z,Dn.z,r[2],r[3]),[y0,y1]=slab(Cp.y,Dn.y,0,r[4]);
      const T0=max(max(max(a0,b0),max(c0,x0)),max(max(z0,y0),0)),T1=min(min(min(a1,b1),min(c1,x1)),min(min(z1,y1),dist.sub(.02))),len=max(T1.sub(T0),0);
      If(len.greaterThan(.001),()=>{ const acc=float(0).toVar();
       for (const f of [.17,.5,.83]) { const X=Cp.add(Dn.mul(T0.add(len.mul(f)))); acc.addAssign(winR(W,aff(W.u,X),aff(W.v,X),aff(W.s,X).mul(.03).add(.25)).mul(nz(vec2(X.x.mul(2).add(X.y.mul(1.3)),X.z.mul(2).sub(X.y.mul(.9)).add(UT.mul(.15)))).mul(.7).add(.45))); }
       scat.addAssign(acc.mul(len).div(3)); }); }); }
    const phs=pow(max(dot(SV,Dn),0),6).mul(2.2).add(.35);
    out.addAssign(al.mul(float(1).sub(met.mul(.85))).mul(SCv).mul(sun).add(tint.mul(SCv).mul(sun).mul(pow(max(dot(N,normalize(SV.add(E))),0),sp)).mul(sp.add(8)).mul(.035).mul(gl)));
    out.addAssign(SCv.mul(scat).mul(phs).mul(U.sk)); }
   return out;
  };
  const mA=attribute('mat','float'),mR=round(varying(mA,'vPaMat')),cA=varying(attribute('color','vec3'),'vPaCol'),vIi=varying(S.instanceIndex.toFloat(),'vPaIi');// vIi: 인스턴스 번호 (그림마다 다른 풍경)
  const AL=vec3(.5).toVar('paAl'),GL=float(.05).toVar('paGl'),ME=float(0).toVar('paMe'),EM=vec3(0).toVar('paEm'),AO=float(1).toVar('paAo');
  const col=Fn(()=>{
   const P=positionWorld,o=positionGeometry,q=attribute('normal','vec3'),m=mR,c=cA,px=length(fwidth(P)).add(1e-4).toVar('paPx'),E=normalize(cameraPosition.sub(P)).toVar('paE');
   const N0=normalWorldGeometry,Ng=select(dot(N0,E).lessThan(0),N0.negate(),N0);
   const lum=t=>dot(t,vec3(.3,.55,.15)),gw=select(abs(q.y).greaterThan(.5),vec2(o.y,o.x.add(o.z)),vec2(o.x.add(o.z),o.y)),fb=lum(R3.tex.fabric.sample(P.xz.mul(2.3)).rgb).div(.155);// 결 높이 (m): 카펫 · 양탄자 털 · 호두나무 결 · 회반죽 · 비단 → 해석 조명이 보는 법선
   const hB=select(m.equal(10).or(m.equal(22)),fb.mul(.0024),select(m.equal(2),lum(R3.tex.wood.sample(vec2(gw.x.mul(.45),gw.y.mul(1.7))).rgb).mul(.012),select(m.equal(5),lum(R3.tex.plaster.sample(P.xz.mul(.35).add(P.y)).rgb).mul(.004),select(m.equal(18).or(m.equal(3)),fb.mul(.0012),float(0)))));
   const dpx=dFdx(P),dpy=dFdy(P),r1=cross(dpy,Ng),r2=cross(Ng,dpx),det=dot(dpx,r1),gB=sign(det).mul(dFdx(hB).mul(r1).add(dFdy(hB).mul(r2)));
   const N=normalize(abs(det).mul(Ng).sub(gB)).toVar('paN');
   const al=vec3(c).toVar('paAl0'),gl=float(.05).toVar('paGl0'),met=float(0).toVar('paMe0'),em=vec3(0).toVar('paEm0'),ao=float(1).toVar('paAo0');
   If(m.lessThan(.5),()=>{ // 대리석 바닥: 큰 판석 + 마름모 상감 + 결
    const qq=P.xz.div(1.2),f=fract(qq).sub(.5),id=floor(qq);
    al.assign(mix(vec3(.72,.68,.61),vec3(.58,.56,.52),h21(id)).mul(nz(P.xz.mul(3)).mul(.1).add(.92)).mul(dT('marble',qq.add(id.mul(.37)),.3)));
    al.assign(mix(al,vec3(.46,.42,.36),vein2(P.xz.mul(1.1).add(id.mul(3.7)),px).mul(.85))); al.mulAssign(nz(P.xz.mul(.37).add(id)).mul(.08).add(.96));
    const wb=wallD(P),bd=ss(.1,.11,wb).mul(float(1).sub(ss(.44,.45,wb)));// E8: 벽 따라 짙은 녹색 대리석 띠 + 미색 실선
    const qb=P.xz.mul(2.1); al.assign(mix(al,vec3(.035,.05,.042).mul(nz(qb.mul(2)).mul(.3).add(.85)).add(vec3(.25,.28,.25).mul(vein2(qb.add(5),px).mul(.6))),bd));
    al.assign(mix(al,vec3(.72,.66,.52),ln(wb.sub(.5),.012,px).mul(fd(.05,px))));
    const dm=abs(f.x).add(abs(f.y)); al.assign(mix(al,vec3(.12,.1,.1).mul(nz(P.xz.mul(5)).mul(.4).add(.8)),ss(.85,.86,dm).mul(fd(.1,px))));
    al.mulAssign(float(1).sub(max(ln(f.x,.006,px.div(1.2)),ln(f.y,.006,px.div(1.2))).mul(.4).mul(fd(.05,px))));
    gl.assign(float(.88).sub(bd.mul(.22)).sub(nz(P.xz.mul(1.7)).mul(.1)).sub(ss(.5,.85,nz(P.xz.mul(.6).add(4))).mul(.18)).sub(ss(.62,.7,nz(vec2(P.x.mul(9),P.z.mul(.7)).add(13))).mul(.12)));// 광택 얼룩 · 가는 긁힘
   }).ElseIf(m.equal(1),()=>{ // 대리석 벽 · 기둥 (c = 기본색)
    const qq=vec2(P.x.add(P.z),P.y); al.mulAssign(nz(qq.mul(2)).mul(.12).add(.9).add(nz(qq.mul(.4)).mul(.06))); al.mulAssign(dT('marble',qq.mul(.3),.12)); al.assign(mix(al,al.mul(.72),vein2(qq.mul(1.3),px).mul(.75))); gl.assign(float(.62).sub(nz(qq.mul(1.3)).mul(.1)));
    If(P.y.lessThan(1.12),()=>{ const sf=ss(.62,.8,nz(vec2(P.x.add(P.z).mul(3.1),P.y.mul(1.4)).add(21))).mul(ss(.75,.3,P.y)); al.mulAssign(float(1).sub(sf.mul(.22))); gl.assign(gl.sub(sf.mul(.25))); });// 발 높이 손때 · 구두 자국 (E8)
   }).ElseIf(m.equal(2),()=>{ // 호두나무 (광택)
    const gq=select(abs(q.y).greaterThan(.5),vec2(o.y,o.x.add(o.z)),vec2(o.x.add(o.z),o.y));
    const gr=nz(vec2(gq.x.mul(.8),gq.y.mul(14))).mul(.6).add(nz(vec2(gq.x.mul(3),gq.y.mul(40))).mul(.4).mul(fd(.02,px)));
    al.mulAssign(gr.mul(.6).add(.65)); al.mulAssign(dT('wood',vec2(gq.x.mul(.45),gq.y.mul(1.7)),.45)); gl.assign(float(.55).sub(gr.mul(.12)));
   }).ElseIf(m.equal(3),()=>{ // 벨벳: 가장자리 광택 (sheen), 주름 그늘
    const nv=max(dot(N,E),0); al.mulAssign(pow(float(1).sub(nv),2.2).mul(.9).add(.55)); al.mulAssign(nz(o.xy.mul(9)).mul(.15).add(.9)); al.mulAssign(dT('fabric',o.xy.mul(3.1),.35)); gl.assign(.04);
   }).ElseIf(m.equal(4),()=>{ al.mulAssign(nz(o.xy.mul(7).add(o.z)).mul(.2).add(.85)); gl.assign(float(.7).add(nz(o.xy.mul(19)).mul(.12))); met.assign(1); // 금 · 놋쇠
   }).ElseIf(m.equal(5),()=>{ al.mulAssign(nz(P.xz.mul(1.5).add(P.y)).mul(.08).add(.95)); al.mulAssign(dT('plaster',P.xz.mul(.35).add(P.y),.3)); gl.assign(.1); // 회반죽 천장 · 코니스
    const ho=U.ho; If(ho.w.greaterThan(.5).and(P.y.greaterThan(9.35)).and(P.x.greaterThan(4)).and(P.x.lessThan(34)).and(P.z.greaterThan(24)).and(P.z.lessThan(44)),()=>{ // 스토리 5: 폭파 구멍 (그을린 테 · 불씨)
     const dh=length(P.xz.sub(ho.xy)),rr=ho.z.mul(nz(P.xz.mul(5)).mul(2).sub(1).mul(.18).add(1)); If(dh.lessThan(rr),()=>{ Discard(); });
     const rim=float(1).sub(ss(0,.35,dh.sub(rr))); al.assign(mix(al,vec3(.02,.018,.016),max(rim,ss(1.4,0,dh.sub(rr)).mul(nz(P.xz.mul(3))).mul(.6)))); em.addAssign(vec3(1,.32,.06).mul(rim.mul(rim)).mul(step(.8,nz(P.xz.mul(29)))).mul(1.5)); });
   }).ElseIf(m.equal(6),()=>{ al.mulAssign(nz(o.xz.mul(24)).mul(.25).mul(fd(.01,px)).add(.85)); gl.assign(0); // 녹색 펠트
   }).ElseIf(m.equal(7),()=>{ al.mulAssign(nz(o.xy.mul(20).add(o.z.mul(13))).mul(.2).mul(fd(.01,px)).add(.85)); gl.assign(float(.42).sub(nz(o.xy.mul(7)).mul(.15))); // 가죽
   }).ElseIf(m.equal(8),()=>{ // 크리스털: 반짝임
    const hh=h21(floor(o.xz.mul(40).add(o.y.mul(30)))),tw=pow(max(sn(dot(E,vec3(13,7,11)).add(hh.mul(40))),0),16); al.assign(vec3(.15,.15,.17)); gl.assign(.95); em.assign(vec3(1,.85,.65).mul(tw.mul(5).add(.6)));
   }).ElseIf(m.equal(9),()=>{ // 창: 창살 + 저녁 풍경 + 유리 반사
    const uv=vec2(o.x.div(c.x).add(.5),o.y.sub(c.z).div(c.y));
    const mu=max(ln(fract(uv.x.mul(3)).sub(.5),.475,px.div(c.x).mul(3)),ln(fract(uv.y.mul(6)).sub(.5),.47,px.div(c.y).mul(6)));
    em.assign(sky(E.negate(),px).mul(mu)); al.assign(mix(vec3(0),vec3(.12,.09,.05),float(1).sub(mu))); gl.assign(mix(float(.95),float(.4),float(1).sub(mu))); met.assign(float(1).sub(mu));
   }).ElseIf(m.equal(10),()=>{ // 붉은 카펫 + 금 테두리
    const ac=select(c.z.lessThan(.5),P.z,P.x).sub(c.x),a2=select(c.z.lessThan(.5),P.x,P.z),e=c.y.sub(abs(ac));
    al.assign(vec3(.4,.03,.035).mul(nz(P.xz.mul(6)).mul(.2).add(.85)).mul(dT('fabric',P.xz.mul(2.3),.45)));
    const bd=max(ss(.1,px.add(.1),e).mul(float(1).sub(ss(.2,px.add(.2),e))),ln(e.sub(.27),.012,px));
    al.assign(mix(al,vec3(.95,.68,.28),bd.mul(max(fd(.03,px),.6)))); gl.assign(bd.mul(.3).add(.02)); met.assign(bd.mul(.6));
    al.assign(mix(al,vec3(.3,.02,.03),float(1).sub(ss(.05,px.add(.05),e))));
    const bz=ss(.105,.115,e).mul(float(1).sub(ss(.195,.205,e))),dz=abs(fract(a2.mul(6)).sub(.5)).add(abs(e.sub(.15)).mul(6)).toVar();// E8: 테두리 안 마름모 사슬 (금 · 짙은 남)
    al.assign(mix(al,vec3(.05,.05,.14),bz.mul(.85))); al.assign(mix(al,vec3(.9,.64,.26),bz.mul(ss(.34,.3,dz)).mul(fd(.04,px).mul(.7).add(.3)))); al.assign(mix(al,vec3(.42,.03,.04),bz.mul(ss(.2,.16,dz))));
    const wr=float(1).sub(ss(.0,c.y.mul(.62),abs(ac))).mul(nz(vec2(a2.mul(.35),3)).mul(.5).add(.5));// 걷는 길 닳음: 털 눕고 바래고 때
    al.assign(mix(al,vec3(.36,.13,.11).mul(dT('fabric',P.xz.mul(2.3),.5)),wr.mul(.5))); al.mulAssign(float(1).sub(ss(.6,.8,nz(P.xz.mul(1.3).add(31))).mul(wr).mul(.18)));
    al.mulAssign(float(1).sub(step(.5,fract(a2.mul(1.5).add(abs(ac).mul(1.5)))).mul(.12).mul(fd(.3,px)).mul(step(.3,e))));
    const nv=max(dot(N,E),0); al.mulAssign(pow(float(1).sub(nv),3).mul(.55).mul(float(1).sub(bd)).mul(float(1).sub(wr.mul(.6))).add(1)); // 털 결 광택 (sheen) · 닳은 곳은 덜
   }).ElseIf(m.equal(11),()=>{ al.assign(vec3(.9)); em.assign(c.mul(7)); // 전구 · 등갓
   }).ElseIf(m.equal(12),()=>{ const nv=max(dot(N,E),0); al.assign(vec3(.2,.24,.26)); gl.assign(.95); em.assign(vec3(.06,.07,.075).mul(pow(float(1).sub(nv),3).mul(2).add(.4))); // 유리 (가장자리 밝게)
   }).ElseIf(m.equal(13),()=>{ gl.assign(.55); // 검은 금속 · 베이클라이트
   }).ElseIf(m.equal(14),()=>{ al.mulAssign(nz(o.xy.mul(30)).mul(.08).add(.92).add(sn(o.y.mul(3)).mul(.04))); gl.assign(.08); // 빈 캔버스
   }).ElseIf(m.equal(15),()=>{ // 지구의 (추상 대륙)
    const dd=normalize(o.sub(vec3(23.6,1.02,69.3))),qq=vec2(atan(dd.x,dd.z).mul(2),dd.y.mul(3)),ld=ss(.55,.6,nz(qq.mul(1.7)).mul(.7).add(nz(qq.mul(5)).mul(.3)));
    al.assign(mix(vec3(.12,.25,.32),vec3(.62,.55,.38),ld)); gl.assign(.7);
   }).ElseIf(m.equal(16),()=>{ al.mulAssign(nz(o.yz.mul(30)).mul(.3).add(.8)); al.assign(mix(al,vec3(.7,.5,.2),ln(fract(o.y.mul(9)).sub(.5),.03,px.mul(9)).mul(.5))); gl.assign(.15); // 책
   }).ElseIf(m.equal(17),()=>{ // 휘장판: 붉은 바탕 + 금 원환 + 햇살 무늬 (추상)
    const qq=vec2(o.x,o.y.sub(4.3)),r=length(qq),a=atan(qq.y,qq.x);
    al.assign(vec3(.34,.03,.035).mul(nz(o.xy.mul(5)).mul(.25).add(.85)).mul(dT('fabric',o.xy.mul(2.5),.3)));
    const ring=max(ln(r.sub(1.25),.05,px),ln(r.sub(1.05),.025,px)),ray=ss(.6,.9,sn(a.mul(16))).mul(ss(1,.3,r)).mul(ss(.1,.35,r));
    al.assign(mix(al,vec3(.8,.58,.24),max(ring,ray.mul(.55)))); gl.assign(.2); met.assign(max(ring,ray.mul(.5)));
   }).ElseIf(m.equal(18),()=>{ // 비단 벽지: 다마스크 무늬
    const qq=vec2(P.x.add(P.z),P.y).mul(2.2),f=fract(qq).sub(.5),pat=ss(.22,.18,length(f.mul(vec2(1,1.6)).sub(vec2(0,sn(qq.y.mul(6)).mul(.06)))));
    al.mulAssign(pat.mul(.1).mul(fd(.2,px)).add(.92).add(nz(qq.mul(3)).mul(.05))); al.mulAssign(dT('fabric',qq.mul(.6),.2)); gl.assign(pat.mul(.12).add(.14));
   }).ElseIf(m.equal(19),()=>{ // 쪽모이 바닥 (바구니 짜임)
    const cc=floor(P.xz.div(.48)),f=fract(P.xz.div(.48)),ck=mod(cc.x.add(cc.y),2),A=abs(ck).greaterThan(.5),s=select(A,f.x,f.y),pl=floor(s.mul(4));
    al.assign(vec3(.36,.2,.1).mul(h21(cc.mul(3).add(pl)).mul(.45).add(.75)).mul(nz(select(A,vec2(P.x.mul(2),P.z.mul(40)),vec2(P.x.mul(40),P.z.mul(2)))).mul(.25).add(.85)));
    al.mulAssign(dT('wood',select(A,vec2(P.z,P.x),P.xz).mul(vec2(.6,2.2)).add(pl.mul(.31)),.4));
    al.mulAssign(float(1).sub(max(ln(fract(s.mul(4)).sub(.5),.47,px.mul(8)),max(ln(f.x.sub(.5),.48,px.mul(2)),ln(f.y.sub(.5),.48,px.mul(2)))).mul(.4).mul(fd(.05,px))));
    gl.assign(float(.6).sub(nz(P.xz.mul(4)).mul(.12)));
   }).ElseIf(m.equal(20),()=>{ al.assign(vec3(.02,.12,.04)); gl.assign(.85); em.assign(vec3(.03,.22,.06).mul(ss(0,-.06,o.y.sub(1.2)).mul(.5).add(.5))); // 초록 램프 갓
   }).ElseIf(m.equal(21),()=>{ al.mulAssign(.5); // 전실
   }).ElseIf(m.equal(23),()=>{ // E8 칠한 회반죽 벽: 얼룩진 칠 · 흙손 물결 · 물 얼룩 · 머리카락 금 · 벽등 위 그을음 · 아래쪽 때
    const qq=vec2(P.x.add(P.z),P.y),mo=nz(qq.mul(.7)).mul(.55).add(nz(qq.mul(2.3)).mul(.3)).add(nz(qq.mul(9)).mul(.15));
    al.mulAssign(mo.sub(.5).mul(.1).add(1)); al.mulAssign(dT('plaster',qq.mul(.45),.25));
    const sn1=nz(qq.mul(vec2(.33,.2)).add(17)),st=ss(.6,.75,sn1).mul(ss(2.6,1.2,P.y).add(ss(3.2,4.6,P.y)).clamp(0,1)); al.assign(mix(al,al.mul(vec3(.84,.78,.66)),st.mul(.4)));
    al.mulAssign(float(1).sub(ln(sn1.sub(.6),.006,px.mul(.3)).mul(st.add(.2)).mul(.12)));// 얼룩 가장자리 (물 자국 선)
    const cr=abs(nz(qq.mul(1.7).add(vec2(nz(qq.mul(.5)),nz(qq.mul(.5).add(3))).mul(2))).sub(.5)); al.mulAssign(float(1).sub(float(1).sub(ss(0,.01,cr)).mul(.3).mul(fd(.01,px)).mul(ss(.55,.6,nz(qq.mul(.27).add(5))))));
    let so=float(0); for (const [x,z] of SCW) { const dh=abs(P.x.sub(x)).add(abs(P.z.sub(z))),dy=P.y.sub(3.15),wv=dy.mul(.2).add(.2); so=so.add(exp(dh.mul(dh).div(wv.mul(wv)).negate()).mul(ss(-.05,.3,dy)).mul(exp(dy.mul(-.7)))); }
    al.mulAssign(float(1).sub(so.clamp(0,1).mul(.32)));
    al.mulAssign(mix(float(.86),float(1),ss(1.05,1.8,P.y))); gl.assign(float(.1).add(mo.mul(.06)));
   }).ElseIf(m.equal(24),()=>{ // E8 유화 (흔한 풍경 · 사람 · 글자 없음): c = 화폭 폭 · 높이 · 갈래 · 인스턴스마다 다른 산 · 하늘 · 바니시 황변 · 균열
    const sd=h21(vec2(vIi.mul(1.7).add(c.z.mul(5)),3.1)),uv=vec2(o.x.div(c.x).add(.5),o.y.div(c.y).add(.5)).toVar(),u=uv.x,v=uv.y,hz=sd.mul(.16).add(.36);
    const bs=nz(vec2(u.mul(40),v.mul(14)).add(sd.mul(50))).mul(.5).add(nz(vec2(u.mul(9),v.mul(22)).add(9)).mul(.5));// 붓자국
    let sk=mix(vec3(.86,.64,.4),vec3(.34,.44,.56),ss(hz,float(1),v)); sk=mix(sk,vec3(.92,.86,.74),ss(.55,.75,nz(vec2(u.mul(3),v.mul(5)).add(sd.mul(20)))).mul(ss(hz.add(.08),hz.add(.3),v)).mul(.6));
    const m1=hz.add(.07).add(nz(vec2(u.mul(2.5).add(sd.mul(30)),1)).mul(.16)).add(nz(vec2(u.mul(9),2)).mul(.03)),m2=hz.add(.02).add(nz(vec2(u.mul(4).add(sd.mul(17)),5)).mul(.06));
    let pc=select(v.greaterThan(m1),sk,mix(vec3(.3,.34,.42),vec3(.42,.44,.48),ss(m1.sub(.12),m1,v)));
    pc=select(v.lessThan(m2),mix(vec3(.24,.26,.12),vec3(.4,.36,.18),ss(0,m2,v).mul(bs.mul(.4).add(.6))),pc);
    const tr=ss(.6,.66,nz(vec2(u.mul(11),v.mul(4)).add(sd.mul(40)))).mul(ss(m2.add(.08),m2.sub(.02),v)).mul(ss(m2.sub(.22),m2.sub(.1),v)); pc=mix(pc,vec3(.08,.12,.06),tr.mul(.85));
    pc=pc.mul(bs.mul(.25).add(.85)).mul(vec3(1,.9,.7));// 바니시 황변
    const vg=ss(0,.25,min(min(u,float(1).sub(u)),min(v,float(1).sub(v)))); pc=pc.mul(vg.mul(.35).add(.65));
    const cq=fract(uv.mul(vec2(c.x,c.y).mul(34)).add(vec2(nz(uv.mul(30)),nz(uv.mul(30).add(4))).mul(.7))),ck=float(1).sub(ss(0,.06,min(cq.x,cq.y))).mul(fd(.01,px)); pc=pc.mul(float(1).sub(ck.mul(.2)));
    al.assign(pc); gl.assign(float(.38).sub(ck.mul(.2)));
   }).ElseIf(m.equal(25),()=>{ // E8 도자기 (흰 유약 · 코발트 덩굴 띠 · 추상)
    const a=atan(o.x,o.z.sub(.3)),y=o.y.sub(1.06),bn=ln(y.sub(.06),.007,px).add(ln(y.sub(.335),.006,px)).add(ln(y.sub(.355),.004,px)).add(ln(y.sub(.455),.006,px)).clamp(0,1);
    const sc=ss(.2,.1,abs(sn(a.mul(5).add(sn(y.mul(26)).mul(1.4))).sub(sn(y.mul(19).add(a.mul(3))).mul(.6)))).mul(ss(.09,.11,y)).mul(ss(.325,.305,y)),pt=ss(.2,.1,abs(fract(a.mul(12/6.2832)).sub(.5)).sub(ss(.36,.44,y).mul(.35))).mul(ss(.36,.37,y)).mul(ss(.45,.44,y));// 덩굴 (몸통) · 연잎 띠 (어깨)
    al.assign(mix(vec3(.8,.82,.83),vec3(.012,.025,.16).mul(nz(o.xy.mul(40)).mul(.4).add(.8)),max(bn,max(sc,pt)).mul(fd(.008,px).mul(.4).add(.6)))); gl.assign(.92);
   }).ElseIf(m.equal(26),()=>{ // E8 붉은 각력 대리석 (판벽 판): 덩어리 · 흰 결 · 연마 광택
    const qq=vec2(P.x.add(P.z),P.y).mul(2.6),w=vec2(nz(qq.mul(.6)),nz(qq.mul(.6).add(5))).mul(1.6),n1=nz(qq.add(w)),n2=nz(qq.mul(2.7).add(w.mul(2)).add(9));
    al.assign(mix(c.mul(.62),c.mul(1.4),ss(.35,.7,n1)).mul(mix(float(.85),float(1.15),n2)));
    al.assign(mix(al,vec3(.7,.6,.5),ln(n1.sub(.52),.006,px.mul(.4)).mul(.22).add(ln(n2.sub(.5),.004,px.mul(.4)).mul(.15)).clamp(0,1)));
    al.assign(mix(al,vec3(.8,.74,.66),vein2(qq.mul(.6),px).mul(.55))); gl.assign(float(.84).sub(n2.mul(.08)));
   }).ElseIf(m.equal(22),()=>{ // 집무실 양탄자: 테두리 · 메달리온
    const qq=P.xz.sub(vec2(19,65.8)),e=min(float(3.4).sub(abs(qq.x)),float(3.8).sub(abs(qq.y))),r=length(qq.mul(vec2(1,.85)));
    al.assign(vec3(.3,.05,.05).mul(nz(P.xz.mul(7)).mul(.25).add(.85)).mul(dT('fabric',P.xz.mul(2.1),.4)));
    al.assign(mix(al,vec3(.08,.07,.14),ss(.25,.27,e).mul(float(1).sub(ss(.55,.57,e))))); al.assign(mix(al,vec3(.7,.55,.3),ln(e.sub(.6),.03,px).add(ln(e.sub(.22),.02,px))));
    al.assign(mix(al,vec3(.1,.07,.14),ss(1.05,1,r).mul(.7))); al.assign(mix(al,vec3(.65,.5,.3),ln(r.sub(1.1),.025,px).add(ln(r.sub(.55),.02,px)).add(ln(abs(sn(atan(qq.y,qq.x).mul(4))).mul(r),.03,px).mul(ss(1,.6,r)).mul(.5)))); gl.assign(.02);
   });
   const wd=wallD(P);// 접지 AO: 바닥 · 천장 구석, 수직면 아랫부분 (GTAO 가 켜지면 절반)
   If(abs(N.y).greaterThan(.9),()=>{ ao.mulAssign(mix(float(.45),float(1),ss(0,1,wd))); }).Else(()=>{ ao.mulAssign(mix(float(.6),float(1),ss(0,.7,P.y.sub(select(P.x.greaterThan(32),float(4.2),float(0))))));
    let cd=float(9),ch=float(99); for (const r of RMS) { const In=P.x.greaterThan(r[0]-.08).and(P.x.lessThan(r[1]+.08)).and(P.z.greaterThan(r[2]-.08)).and(P.z.lessThan(r[3]+.08)); cd=select(In,min(cd,max(min(P.x.sub(r[0]),float(r[1]).sub(P.x)),min(P.z.sub(r[2]),float(r[3]).sub(P.z)))),cd); ch=select(In,min(ch,float(r[4]).sub(P.y)),ch); }
    ao.mulAssign(mix(float(.62),float(1),ss(0,.55,cd)).mul(mix(float(.7),float(1),ss(.0,.9,ch)))); });// E8: 벽 구석 · 코니스 밑 접지 AO
   ao.assign(mix(float(1),ao,U.ao));
   const out=lit(P,N,E,al,gl,met,ao,m.lessThan(.5).or(m.equal(19)));
   AL.assign(al); GL.assign(gl); ME.assign(met); EM.assign(out.add(em)); AO.assign(ao);
   return vec4(al,1);
  })();
  const NF=select(dot(normalViewGeometry,positionViewDirection).lessThan(0),normalViewGeometry.negate(),normalViewGeometry);// 법선은 늘 카메라 쪽 (양면 · 감김 방향과 무관)
  const mt=new T3.MeshStandardNodeMaterial({ roughness: .9,metalness: 0 }); mt.name='palace'; mt.side=T3.DoubleSide;
  mt.colorNode=col; mt.roughnessNode=float(1).sub(pow(GL.clamp(0,1),.6).mul(.94)).clamp(.05,1); mt.metalnessNode=ME; mt.aoNode=AO; mt.emissiveNode=EM; mt.normalNode=NF;
  R3.lsp=(G.spots||[]).slice(); mt.lightsNode=S.lights(R3.lsp); R3.lit=lit;// three 빛은 그림자 스폿만 (점광 풀의 등불 복제본은 사람용 → 궁은 해석 조명 · 공용 점광 4 로)
  return { palace: mt };
 };
 const mk3=()=>{ // 그리기 객체: 배치마다 InstancedMesh (같은 build() · rnd() 순서 → 배치 그대로) · 문짝 배치는 인스턴스 행렬을 매 프레임 (경첩 회전)
  const M=R3.mats=kit3(),VF=new Float32Array(V),IB=new T3.InterleavedBuffer(VF,10);
  const A={ position: new T3.InterleavedBufferAttribute(IB,3,0),normal: new T3.InterleavedBufferAttribute(IB,3,3),color: new T3.InterleavedBufferAttribute(IB,3,6),mat: new T3.InterleavedBufferAttribute(IB,1,9) };
  const v3=new T3.Vector3(),geo=b=>{ let lo=1e9,hi=-1; for (let i=b.i0; i<b.i0+b.n; i++) { const v=X[i]; if (v<lo) lo=v; if (v>hi) hi=v; }
   const g=new T3.BufferGeometry(); for (const k in A) g.setAttribute(k,A[k]); g.setIndex(new T3.BufferAttribute(Uint32Array.from(X.slice(b.i0,b.i0+b.n)),1));
   const bx=new T3.Box3(),sp=new T3.Sphere(); for (let i=lo; i<=hi; i++) bx.expandByPoint(v3.fromArray(VF,i*10)); bx.getCenter(sp.center); let r=0; for (let i=lo; i<=hi; i++) r=max(r,sp.center.distanceToSquared(v3.fromArray(VF,i*10)));
   sp.radius=Math.sqrt(r)+.01; g.boundingBox=bx; g.boundingSphere=sp; return g; };// 배치의 정점 범위로 경계
  const root=R3.root=new T3.Group(); root.name='palace'; root.matrixAutoUpdate=false; root.visible=false;
  for (const b of B) {
   const g=geo(b),m=new T3.InstancedMesh(g,M.palace,b.c),ia=m.instanceMatrix.array,dr=IN[b.f*20+16]===2;
   for (let k=0; k<b.c; k++) { const s=(b.f+k)*20; for (let j=0; j<16; j++) ia[k*16+j]=IN[s+j]; }
   if (dr) { m.instanceMatrix.setUsage(T3.DynamicDrawUsage); const base=new Float32Array(b.c*16),ex=new Float32Array(b.c*2); base.set(ia); for (let k=0; k<b.c; k++) { ex[k*2]=IN[(b.f+k)*20+18]; ex[k*2+1]=IN[(b.f+k)*20+19]; } R3.doors.push({ m,base,ex,last: new Float32Array(b.c).fill(-99),kit: [] }); m.frustumCulled=false; }
   else m.computeBoundingSphere();
   m.castShadow=!!(b.fl&1); m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='palace#'+R3.batches.length; b.m3=m; root.add(m); R3.batches.push(b);
  }
  G.scene.add(root);
  G.warm(R3.batches[0].m3); if (R3.doors[0]) G.warm(R3.doors[0].m);// 재질 · 형상 변형 (워밍업 zoo)
  R3.wins=SUNW.length; R3.ready=1;
 };
 const sync3=()=>{ // prepare: 문 경첩 회전 (인스턴스 행렬, 바뀐 것만) · 천장 구멍 · 샹들리에 그림자 스폿 (할당 없음)
  const U=R3.U; U.ho.value.set(UB[24],UB[25],UB[26],UB[27]);
  for (const d of R3.doors) { const ia=d.m.instanceMatrix.array,n=d.base.length>>4; let ch=0;
   for (let k=0; k<n; k++) { const a=UB[4+(d.ex[k*2]|0)]*d.ex[k*2+1]; if (a===d.last[k]) continue; d.last[k]=a; ch=1;
    const c=cos(a),s=sin(a),B0=k*16,o=k*16; for (let j=0; j<4; j++) { const b0=d.base[B0+j],b2=d.base[B0+8+j]; ia[o+j]=c*b0-s*b2; ia[o+4+j]=d.base[B0+4+j]; ia[o+8+j]=s*b0+c*b2; ia[o+12+j]=d.base[B0+12+j]; }
    for (const q of d.kit) KM.fromArray(ia,o).multiply(q.rel).toArray(q.m.instanceMatrix.array,o); }// A4 문짝: 같은 경첩 행렬 · 노드 안 상대 행렬
   if (ch) { d.m.instanceMatrix.needsUpdate=true; for (const q of d.kit) q.m.instanceMatrix.needsUpdate=true; } }
  const A=G.lights,dl=U.dl.array,dc=U.dc.array; let j=0;
  for (let i=0; i<A.length&&j<4; i++) { const l=A[i]; if (abs((l.radius||0)-13.37)<.01||!(l.radius>0)) continue; const f=l.max>0?l.life/l.max:1,k=(l.intensity??30)*f*f,c=l.rgb||[1,1,1]; dl[j].set(l.pos[0],l.pos[1],l.pos[2],l.radius); dc[j].set(c[0]*k,c[1]*k,c[2]*k,0); j++; }
  for (; j<4; j++) dl[j].set(0,-1e4,0,0);// 공용 점광 4 → 궁 재질 (해석)
  const c=G.cam.pos,rm=PL.room(c); let n=0; near.length=0;
  for (const P of G.lightPool||[]) if (abs(P.distance-13.37)<.01) { if (!n) { for (let i=0; i<LT.length; i++) near.push([i,(hypot(LT[i][0]-c[0],LT[i][1]-c[1],LT[i][2]-c[2])+(PL.room(LT[i])===rm?0:30))/Math.sqrt(LT[i][4])]); near.sort((a,b)=>a[1]-b[1]); }
   const l=LT[near[min(n,near.length-1)][0]]; n++; P.position.set(l[0],l[1]-.15,l[2]); P.distance=18; P.intensity=MI*l[4]; }// 사람용 등불 복제본 (update 가 넣음 · 반경 13.37 표식) → 카메라 방의 가까운 등으로 다시 고르고 사람이 보이게 밝힘 (궁 재질은 이 빛을 안 받음)
  const sp=G.spots||[],L=sp[0]; if (!L) return;
  let bi=-1,bd=1e9; for (const i of CH) { const l=LT[i],d=hypot(l[0]-c[0],l[1]-c[1],l[2]-c[2])+(PL.room(l)===rm?0:40); if (d<bd) { bd=d; bi=i; } }
  const l=LT[bi]; R3.spot=bi; L.position.set(l[0],l[1]-.2,l[2]); L.target.position.set(l[0],0,l[2]); L.target.updateMatrixWorld();
  L.color.setRGB(1,.78,.55); L.angle=1.05; L.penumbra=.75; L.distance=0; L.decay=2; L.intensity=.5*l[1]*l[1];// 아래로 넓은 원뿔: 사람 · 가구 그림자 (밝기는 해석 등의 일부만)
 };
 const near=[],KM=T3?new T3.Matrix4():null,KITN='skw/palace_set';// KM: 문짝 A4 행렬 임시 (init 에서 한 번)
 const kmat=(o,cache)=>{ // glTF 재질 → 노드 재질: 같은 PBR 값 · 지도 + 궁 해석 조명 (lit) 을 방사로 · three 빛은 그림자 스폿만
  let n=cache.get(o); if (n) return n;
  const S=T3.TSL,{ Fn,float,vec3,normalize,pow,positionWorld,cameraPosition,normalWorld,diffuseColor,roughness,metalness,materialEmissive,materialAO }=S;
  n=new T3.MeshStandardNodeMaterial(); n.name='palace.kit.'+(o.name||'m');
  for (const k of ['color','emissive']) if (o[k]&&o[k].isColor) n[k].copy(o[k]);
  for (const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','roughness','metalness','emissiveIntensity','aoMapIntensity','transparent','opacity','alphaTest','depthWrite','side','vertexColors']) if (o[k]!==undefined) n[k]=o[k];
  if (o.normalScale) n.normalScale.copy(o.normalScale);
  const ao=n.aoMap?materialAO:float(1),gl=float(1).sub(roughness).div(.94).clamp(0,1).pow(1/.6);
  n.emissiveNode=Fn(()=>{ const P=positionWorld,E=normalize(cameraPosition.sub(P)),N=normalWorld; return R3.lit(P,N,E,diffuseColor.rgb,gl,metalness,ao,null).add(materialEmissive); })();
  n.lightsNode=S.lights(R3.lsp); cache.set(o,n); return n;
 };
 const mkKit=g=>{ // A4 궁 세트 (skw/palace_set): 태그 붙은 배치 (.k) 를 노드 메시의 InstancedMesh 로 바꿈 · 인스턴스 = 배치 인스턴스 · 노드 안 상대 행렬 · 없는 노드는 절차 그대로
  if (!g||!g.scene||!R3.ready||!R3.lit) return;
  g.scene.updateMatrixWorld(true);
  const cache=new Map(),wm=new Set(),I=new T3.Matrix4(),W=new T3.Matrix4(); let nk=0;
  for (const b of R3.batches) { const nd=b.k&&!b.tr&&g.nodes.get(b.k); if (!nd) continue; b.km=[];// b.tr: E8 자산이 이미 바꿈
   I.copy(nd.matrixWorld).invert(); const ms=[]; nd.traverse(o=>{ if (o.isMesh&&o.geometry) ms.push(o); }); if (!ms.length) continue;
   const dr=R3.doors.find(d=>d.m===b.m3),src=b.m3.instanceMatrix.array;
   for (const o of ms) { const rel=new T3.Matrix4().multiplyMatrices(I,o.matrixWorld),m=new T3.InstancedMesh(o.geometry,kmat(o.material,cache),b.c),ia=m.instanceMatrix.array;
    for (let k=0; k<b.c; k++) W.fromArray(src,k*16).multiply(rel).toArray(ia,k*16);
    m.castShadow=!!(b.fl&1)&&!o.material.transparent; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='palace.kit.'+b.k;
    if (dr) { m.instanceMatrix.setUsage(T3.DynamicDrawUsage); m.frustumCulled=false; dr.kit.push({ m,rel }); } else m.computeBoundingSphere();
    R3.root.add(m); b.km.push(m); if (!wm.has(m.material)) { wm.add(m.material); G.warm(m); } }
   b.m3.visible=false; nk++; }
  R3.kit=nk; R3.kmats=[...cache.values()];// 재질마다 한 번 워밍업 (위)
 };
 const TRN='skw/palace_trim',TK=[[1,[.8,.77,.7]],[1,[.2,.19,.2]],[2,[.24,.12,.06]],[4,[.62,.44,.2]],[4,[.78,.58,.3]],[5,[.7,.66,.58]],[24,null],[25,[.82,.84,.85]],[26,[.36,.16,.1]],[13,[.03,.03,.03]]],CANV={ pic_v: [1,1.3,1],pic_h: [1.7,1.15,2] };// E8 자산 종류 (COLOR_0 G·15) → 궁 재질 번호 · 바탕색 (화폭 = 폭 · 높이 · 갈래)
 const trimGeo=(g,name)=>{ // 노드 → 궁 정점 형식 (위치 · 법선 · 색 · 재질 번호, 노드 좌표 m): 색 = 바탕색 × AO (R) · 볼록함 (A: 금 · 놋쇠 모서리 닳아 밝게 · 오목한 곳 때)
  const nd=g.nodes.get(name); if (!nd) return null; let o=null; nd.traverse(c=>{ if (!o&&c.isMesh&&c.geometry) o=c; }); if (!o) return null;
  const s=o.geometry,pa=s.attributes.position,na=s.attributes.normal,ca=s.attributes.color; if (!pa||!na||!ca) return null;
  const M=new T3.Matrix4().copy(nd.matrixWorld).invert().multiply(o.matrixWorld),N3=new T3.Matrix3().getNormalMatrix(M),n=pa.count,F=new Float32Array(n*10),v=new T3.Vector3();
  for (let i=0; i<n; i++) { const j=i*10; v.fromBufferAttribute(pa,i).applyMatrix4(M); F[j]=v.x; F[j+1]=v.y; F[j+2]=v.z; v.fromBufferAttribute(na,i).applyMatrix3(N3).normalize(); F[j+3]=v.x; F[j+4]=v.y; F[j+5]=v.z;
   const ao=ca.getComponent(i,0),kd=Math.round(ca.getComponent(i,1)*15),cv=ca.itemSize>3?ca.getComponent(i,3):.5,t=TK[kd]||TK[0];
   if (kd===6) F.set(CANV[name]||[1,1,1],j+6); else { const f=(.34+.66*ao)*(kd===3||kd===4?.82+.5*max(cv-.45,0)-.25*max(.4-cv,0):1-.18*max(.4-cv,0)); F[j+6]=t[1][0]*f; F[j+7]=t[1][1]*f; F[j+8]=t[1][2]*f; }
   F[j+9]=t[0]; }
  const IB=new T3.InterleavedBuffer(F,10),q=new T3.BufferGeometry();
  q.setAttribute('position',new T3.InterleavedBufferAttribute(IB,3,0)); q.setAttribute('normal',new T3.InterleavedBufferAttribute(IB,3,3)); q.setAttribute('color',new T3.InterleavedBufferAttribute(IB,3,6)); q.setAttribute('mat',new T3.InterleavedBufferAttribute(IB,1,9));
  if (s.index) q.setIndex(new T3.BufferAttribute(Uint32Array.from({ length: s.index.count },(_,i)=>s.index.getX(i)),1)); q.computeBoundingBox(); q.computeBoundingSphere(); return q;
 };
 const mkTrim=g=>{ // E8 (skw/palace_trim): 벽기둥 (홈 · 이오니아 주두) · 옆문 반쪽 · 그림 액자 2 · 받침 + 병 — 태그 (.t) 배치의 인스턴스 행렬 그대로, 궁 재질로 (방 빛 그대로) · 절차 배치 (와 A4 벽기둥) 숨김 · 없으면 절차 그대로
  if (!g||!g.nodes||!R3.ready||R3.trim||!R3.mats) return;
  g.scene.updateMatrixWorld(true); let n=0;
  for (const b of R3.batches) { if (!b.t) continue; const q=trimGeo(g,b.t); if (!q) continue;
   const m=new T3.InstancedMesh(q,R3.mats.palace,b.c),dr=R3.doors.find(d=>d.m===b.m3); m.instanceMatrix.array.set(b.m3.instanceMatrix.array);
   m.castShadow=!!(b.fl&1); m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='palace.trim.'+b.t;
   if (dr) { m.instanceMatrix.setUsage(T3.DynamicDrawUsage); m.frustumCulled=false; dr.kit.push({ m,rel: new T3.Matrix4() }); } else m.computeBoundingSphere();
   R3.root.add(m); b.m3.visible=false; for (const k of b.km||[]) k.visible=false; b.tr=m; n++; }
  R3.trim=n; if (n) G.warm(R3.batches.find(b=>b.tr).tr);
 };
 G.register('palace',{
  init() {
   try { build(); } catch (e) { G.err('palace build '+(e.stack||e)); }
   if (T3&&G.scene) {
    try { mk3(); } catch (e) { G.err('[3D] palace '+(e.stack||e)); }
    if (R3.ready&&G.assets&&G.assets.has&&G.assets.has(KITN)) try { G.assets.load([KITN]).then(r=>{ try { mkKit(r&&r[0]); } catch (e) { G.err('[3D] palace kit '+(e.stack||e)); } }); } catch (e) { G.err('[3D] palace kit '+e); }// A4 궁 세트 (없으면 절차 그대로)
    if (R3.ready&&G.assets&&G.assets.has&&G.assets.has(TRN)) try { G.assets.load([TRN]).then(r=>{ try { mkTrim(r&&r[0]); } catch (e) { G.err('[3D] palace trim '+(e.stack||e)); } }); } catch (e) { G.err('[3D] palace trim '+e); }// E8 복도 장식 (없으면 절차 그대로)
    if (R3.ready&&G.assets&&G.assets.load) try { G.assets.load(TEXN.map(k=>'common/'+k+'_c')).then(r=>{ (r||[]).forEach((t,i)=>{ if (t&&t.isTexture) R3.tex[TEXN[i]].value=t; }); }); } catch (e) { G.err('[3D] palace tex '+e); }// 공용 타일 (없으면 평균색 자리표시 그대로)
   }
   V=X=IN=0;
  },
  onQuality(Q) { // 등급마다 유니폼만 (다시 컴파일 없음): SSR (가짜 바닥 반사 줄임) · GTAO (구석 AO 절반) · 빛기둥 산란 (t ≥ 3) · 햇살 가림 (t ≥ 2)
   const U=R3.U; if (!U||!Q) return; const tp=Q.aa==='traa',sp=G.spots||[],mt=R3.mats&&R3.mats.palace;
   if (mt&&(sp.length!==R3.lsp.length||sp.some((L,i)=>L!==R3.lsp[i]))) { R3.lsp=sp.slice(); for (const m of [mt,...R3.kmats]) { m.lightsNode=T3.TSL.lights(R3.lsp); m.needsUpdate=true; } }// 등급이 스폿 풀을 바꿨을 때만 (setQuality 안 · 워밍업 전)
   U.ssr.value=tp&&Q.ssr>0&&!!G.revZ&&!(G.gpuInfo&&G.gpuInfo.backend==='webgl2')?1:0; U.ao.value=tp&&Q.ao>0?.5:1; U.sk.value=Q.tier>=3?.028:0; U.sh.value=Q.tier>=2?1:0;
  },
  update(dt) {
   if (!PL.on) return;
   try {
    const D=S.doors,k=1-Math.exp(-dt*5);
    // 주 문: 값으로 부드럽게 따라감 (회의실·집무실 모두 바깥 → 안쪽 방향으로 열림)
    DA[0]+=(cl(+D.meet||0,0,1)-DA[0])*k; DA[2]+=(cl(+D.office||0,0,1)-DA[2])*k;
    const pl=G.people&&G.people.list||[];
    for (let i=0; i<SD.length; i++) { // 옆문: 사람이 가까이 오면 자동으로 열림 (S.doors.auto)
     const d=SD[i];let t=+D.side[i]||0;
     if (D.auto) for (const P of pl) { if (P.dead||P.vis===false||P.M) continue; if (hypot(P.p[0]-d[0],P.p[2]-d[1])<1.9&&abs(P.p[1]-(d[3]||0))<1.5) { t=1; break; } }
     DT[i]+=(t-DT[i])*(1-Math.exp(-dt*(t>DT[i]?7:2.5)));
    }
    if (D.blown) DB+=(1-DB)*(1-Math.exp(-dt*28)); else DB=0; // 폭파: 집무실 두 짝이 복도 쪽으로 젖혀짐
    const ang=[DA[0]*1.75,DA[0]*1.75,D.blown?-1.5*DB:DA[2]*1.6,D.blown?-1.5*DB:DA[2]*1.6];
    for (let i=0; i<4; i++) UB[4+i]=ang[i];
    for (let i=0; i<SD.length; i++) UB[8+i]=DT[i]*1.45;
    UB[0]=G.time; UB[1]=16; UB[2]=G.Q.level;
    const ho=S.hole; if (ho&&ho.length>2) UB.set([+ho[0]||0,+ho[1]||0,+ho[2]||0,1],24); else UB.fill(0,24,28); // 스토리 5: 홀 천장 구멍 (u.d[5])
    // 사람 조명: 카메라에 가까운 등불 몇 개를 공용 점광으로 (반경 13.37 = 이 모듈 표식 → 자체 셰이더는 무시)
    const n=cl(S.lamps|0,0,3);
    if (n) {
     const c=G.cam.pos; near.length=0;
     for (let i=0; i<LT.length; i++) near.push([i,hypot(LT[i][0]-c[0],LT[i][1]-c[1],LT[i][2]-c[2])/LT[i][4]]);
     near.sort((a,b)=>a[1]-b[1]);
     for (let j=0; j<n; j++) { const l=LT[near[j][0]]; G.addLight([l[0],l[1],l[2]],WARM,min(1.8,.7*l[4]+.5),13.37,max(dt,1/120)*1.5); }
    }
   } catch (e) { G.err('[palace] '+(e.stack||e)); }
  },
  prepare() {
   if (!R3.ready) return; const on=!!PL.on; R3.root.visible=on;
   if (on) try { sync3(); } catch (e) { G.err('[3D] palace '+(e.stack||e)); }
   else if (R3.was) { const L=(G.spots||[])[0]; if (L) L.intensity=0; } // 끄는 순간 한 번만 그림자 스폿을 끔 (다른 장면이 쓰는 스폿은 건드리지 않음)
   R3.was=on;
  }
 },'story');
}
