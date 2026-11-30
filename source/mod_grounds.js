'use strict';
/* GROUNDS — 스토리 5 주석궁 외부 (저녁): 광장 · 정면 주랑 · 평지붕 · 담장 · 파괴할 구조물 12 + 소품(헬기 객실 · 낙하산 · 폭약 · 밧줄).
   월드 공간 m, 주석궁 내부(mod_palace)와 같은 좌표: 바닥 y=0, 정면 = −Z (z=−15), 광장 z<−15 */
{
 const { sin,cos,abs,hypot,PI,min,max,atan2,sqrt,floor,exp,round }=Math,L=G.lerp,cl=G.clamp,sm=(a,b,x)=>{ x=cl((x-a)/(b-a),0,1); return x*x*(3-2*x); };
 const rnd=G.rng(57),wrapA=a=>atan2(sin(a),cos(a));
 /* ── 계약 상수 (값은 바꾸지 않음, 필드만 추가) ── */
 const K={
  palace: { x0: -16,x1: 38,z0: -15,z1: 76,roof: 12.5,parapet: 13.4 },
  roof: { y: 12.5,bomb: [19,12.5,34],hole: [19,34,1.9],
   land: [[19,12.5,30],[16.6,12.5,32.6],[21.4,12.5,32.6],[15.2,12.5,28.6],[22.8,12.5,28.6],[19,12.5,36.6]],
   stack: [[19,12.5,25.2],[17.4,12.5,25.8],[20.6,12.5,25.8],[16.2,12.5,26.9],[21.8,12.5,26.9],[19,12.5,26.6]] },
  heli: { enter: [[-260,70,-420],[-150,30,-230],[-95,14,-150]],hover1: [-74.6,10,-129.4],
   orbit: { c: [11,0,-52],r: 74,alt: 36,v: 9 },roofHover: [36,52,30],leave: [[70,75,60],[240,150,260]] },
  towerGuard: [-63,9,-119,-2.30],
  est: { cam: [11,14.6,-19.6] },
  spawn: [],posts: [],
  structs: [
   { id: 'aa1',type: 'aa',p: [-38,0,-58],yaw: 0,hp: 1800,br: 4 },{ id: 'aa2',type: 'aa',p: [60,0,-58],yaw: 0,hp: 1800,br: 4 },
   { id: 'aa3',type: 'aa',p: [-11,12.5,-10],yaw: 0,hp: 1800,br: 4 },{ id: 'aa4',type: 'aa',p: [33,12.5,-10],yaw: 0,hp: 1800,br: 4 },
   { id: 'tw1',type: 'tower',p: [-62,0,-118],yaw: .75,hp: 1400,br: 3 },{ id: 'tw2',type: 'tower',p: [84,0,-118],yaw: -.75,hp: 1400,br: 3 },
   { id: 'tr1',type: 'truck',p: [-22,0,-96],yaw: .35,hp: 1100,br: 5 },{ id: 'tr2',type: 'truck',p: [-6,0,-104],yaw: -.2,hp: 1100,br: 5 },
   { id: 'apc',type: 'apc',p: [42,0,-92],yaw: 2.6,hp: 2400,br: 6 },{ id: 'fuel',type: 'fuel',p: [72,0,-4],yaw: 0,hp: 900,br: 10 },
   { id: 'ammo',type: 'ammo',p: [-52,0,-20],yaw: .2,hp: 1600,br: 8 },{ id: 'nest',type: 'nest',p: [11,0,-44],yaw: Math.PI,hp: 1300,br: 4 }]
 };
 const ST=K.structs,NS=ST.length;
 // 조준 중심 (높이) · 대략 반경 · 대공포 총구 (포이 축 기준)
 const SC={ aa: [1.3,3.4],tower: [9.5,3.2],truck: [1.5,4],apc: [1.3,4.2],fuel: [1.7,5],ammo: [1.1,4],nest: [.7,2.6] };
 for (const s of ST) { const q=SC[s.type]; s.c=[s.p[0],s.p[1]+q[0],s.p[2]]; s.r=q[1]; if (s.type==='aa') s.mz=[0,0,2.15]; }
 const TI=[],TC={}; for (const s of ST) { TI.push(TC[s.type]|0); TC[s.type]=(TC[s.type]|0)+1; } // 종류 안 번호
 const S={ st: ST.map(s=>({ hp: s.hp,dead: 0,t: 0,aim: [s.yaw,.35] })),hole: 0 };
 const ENV={ sunEl: 4,sunAz: 205,cloud: .55,haze: .5,fogDen: 1/1500,cloudBase: 1500,cloudTop: 3300,indoor: 0,exposure: 1.25 };
 const kit={ cabin: { on: 0,M: null },chutes: [0,1,2,3,4,5].map(()=>({ on: 0,M: null,open: 0 })),charges: [0,1].map(()=>({ on: 0,M: null,blink: 0 })),ropes: [0,1,2,3].map(()=>({ on: 0,a: null,b: null })) };
  /* ── 배치 (충돌·형상 공용) ── */
 const P0=K.palace,PH=12.5,WL={ x0: -90,x1: 112,z0: -150,z1: 100 },WI=.6;// 담장 안쪽 면까지 반두께
 const COLX=[0,1,2,3,4,5,6,7].map(k=>1.65+k*2.67),COLZ=-21.2;
 const LAMPS=[]; for (let k=0; k<12; k++) for (const x of [0,22]) LAMPS.push([x,-26-11*k]);
 const SBL=[[-1,-34,0],[23,-34,0],[-16,-60,.25],[38,-60,-.25],[-4,-80,0],[26,-80,0],[3,-118,0],[19,-118,0]];// 모래주머니 줄 (길이 6, 지역 X 를 따라)
 const JB=[[7,-136,0],[11,-138.5,0],[15,-136,0],[-6,-20,0],[28,-20,0],[-28,-44,.6],[50,-44,-.6],[-2,-100,.2],[24,-100,-.2],[-40,-102,1.2]];
 const BARR=[[-55,-140],[77,-140]],GBOX=[[0,-146],[22,-146]],STAIR=[28,4],HVAC=[[0,50],[30,60]],MAST=[[-12,62],[35,46]];
 const LAWN=[[-60,-10,-125,-35],[32,82,-125,-35]];
 const TREES=[]; {
  const T=[]; for (let z=-114; z<=94; z+=9) T.push([-85,z]); for (let z=-132; z<=94; z+=9) T.push([107,z]);
  for (let x=-76; x<=98; x+=12) T.push([x,95]); for (const x of [-38,-28,-18,40,50,60]) T.push([x,-145]);
  const a=T.filter((_,i)=>i%2==0),b=T.filter((_,i)=>i%2); // LOW 는 앞 절반만 → 고르게 섞음
  for (const q of [...a,...b]) TREES.push([q[0]+(rnd()-.5)*2,q[1]+(rnd()-.5)*2,6.3+rnd()*2.6]);
 }
 const HEDGE=[]; for (const [x0,x1,z0,z1] of LAWN) {
  const xm=(x0+x1)/2,zm=(z0+z1)/2;
  HEDGE.push([x0,z0,xm-2,z0],[xm+2,z0,x1,z0],[x0,z1,xm-2,z1],[xm+2,z1,x1,z1],[x0,z0,x0,zm-2],[x0,zm+2,x0,z1],[x1,z0,x1,zm-2],[x1,zm+2,x1,z1]);
 }
  /* ── 충돌·광선 장애물: 회전 상자 [cx,cz,yaw,hx,hz,y0,y1,쓰임,구 반경] · 세운 원기둥 [x,z,r,y0,y1,쓰임,구조물] (쓰임 비트: 1 땅 충돌 · 2 지붕 충돌 · 4 광선) ── */
 const RB=[],RC=[];
 const bx=(cx,cz,yaw,hx,hz,y0,y1,u)=>RB.push([cx,cz,yaw,hx,hz,y0,y1,u,hypot(hx,hz,(y1-y0)/2)]);
 bx(11,30.5,0,27,45.5,0,PH,5);
 bx(11,-14.78,0,27,.22,PH,13.4,4); bx(11,75.78,0,27,.22,PH,13.4,4); bx(-15.78,30.5,0,.22,45.5,PH,13.4,4); bx(37.78,30.5,0,.22,45.5,PH,13.4,4);
 bx(11,-9.5,0,13,5.5,PH,16.5,6); bx(11,-18.5,0,10,3.5,10.8,13.4,4);
 for (const x of COLX) RC.push([x,COLZ,.66,0,10.8,5,-1]);
 RC.push([11,-9.5,.09,16.5,26.5,4,-1]);
 bx(STAIR[0],STAIR[1],0,1.4,1.8,PH,15.6,6); for (const h of HVAC) bx(h[0],h[1],0,1.6,1.1,PH,14.2,6); for (const m of MAST) RC.push([m[0],m[1],.25,PH,20.5,6,-1]);
 bx((WL.x0+3.4)/2,WL.z0,0,(3.4-WL.x0)/2,WI,0,4.2,4); bx((18.6+WL.x1)/2,WL.z0,0,(WL.x1-18.6)/2,WI,0,4.2,4); 
 bx(11,WL.z1,0,(WL.x1-WL.x0)/2,WI,0,4.2,4); bx(WL.x0,(WL.z0+WL.z1)/2,0,WI,(WL.z1-WL.z0)/2,0,4.2,4); bx(WL.x1,(WL.z0+WL.z1)/2,0,WI,(WL.z1-WL.z0)/2,0,4.2,4);
 for (const b of BARR) bx(b[0],b[1],0,8,4,0,5.6,5); for (const g of GBOX) bx(g[0],g[1],0,1,1,0,3.1,5);
 for (const s of SBL) bx(s[0],s[1],s[2],3.05,.45,0,1.0,5);
 for (const j of JB) bx(j[0],j[1],j[2],1,.33,0,.82,5);
 for (const h of HEDGE) bx((h[0]+h[2])/2,(h[1]+h[3])/2,h[0]==h[2]?PI/2:0,hypot(h[2]-h[0],h[3]-h[1])/2,.4,0,.9,4);
 for (const t of TREES) RC.push([t[0],t[1],.4,0,2,1,-1],[t[0],t[1],1.25,.8,t[2]*.92,4,-1]);
 for (const l of LAMPS) RC.push([l[0],l[1],.16,0,5,5,-1]);
 // 모래주머니 고리 (대공포 4 · 기관총 둥지): 호를 따라 작은 원기둥
 const ARC=(cx,cy,cz,R,a0,a1,n,k)=>{ for (let i=0; i<=n; i++) { const a=L(a0,a1,i/n); RC.push([cx+R*cos(a),cz+R*sin(a),.42,cy,cy+1.1,cy>6?6:5,k]); } };
 ST.forEach((s,k)=>{ if (s.type==='aa') ARC(s.p[0],s.p[1],s.p[2],3,-PI/2+.42,PI*1.5-.42,12,-1); });
 { const s=ST[11],q=s.yaw; ARC(s.p[0],0,s.p[2],2,PI/2-1.75-q,PI/2+1.75-q,7,11); } // 둥지: 지역 +Z(월드 −Z) 쪽 반원
  /* ── 구조물 부피 (지역 공간): 상자 [x0,x1,y0,y1,z0,z1] · 세운 원기둥 ['v',x,z,r,y0,y1] · Z 축 원기둥 ['z',x,y,r,z0,z1] — 살아 있음 / 잔해 ── */
 const HV={
  aa: [[[-1.3,1.3,.3,1.9,-1.2,1.2],['v',0,0,3.4,0,1.1],[-.8,.8,1.1,1.9,-.6,2.2]],[[-1.3,1.3,.2,1.4,-1.2,1.2],['v',0,0,3.4,0,1.1]]],
  tower: [[[-2,2,0,9,-2,2],[-1.6,1.6,9,11.8,-1.6,1.6]],[[-2.2,2.2,0,6,-2.2,4.5]]],
  truck: [[[-1.25,1.25,0,3,-3.6,3.6]],[[-1.25,1.25,0,2.1,-3.6,3.6]]],
  apc: [[[-1.45,1.45,0,2.4,-3.8,3.8]],[[-1.45,1.45,0,2.1,-3.8,3.8]]],
  fuel: [[['z',-1.6,1.8,1.3,-4,4],['z',1.6,1.8,1.3,-4,4],[-.6,.6,0,1.4,4.4,5.5]],[['z',-1.6,1.7,1.3,-4,4],['z',1.6,1.7,1.3,-4,4]]],
  ammo: [[[-3,3,0,2,-2,2]],[[-4,4,0,.9,-3,3]]],
  nest: [[[-2.35,2.35,0,1.2,-.4,2.4]],[[-2.4,2.4,0,.6,-.4,2.5]]]
 };
 // 땅 충돌 발자국 (회전 상자 hx,hz, 지역 중심 z) — 탑은 다리 4 개
 const FP={ truck: [1.3,3.7,0],apc: [1.5,3.9,0],fuel: [3,4.4,.4],ammo: [3.2,2.2,0] };
  /* ── 기하 질의 ── */
 const inFoot=(x,z,m=0)=>x>=P0.x0-m&&x<=P0.x1+m&&z>=P0.z0-m&&z<=P0.z1+m;
 const ground=(x,z,y=0)=>y>=6&&inFoot(x,z)?PH:0;
 const pushBox=(p,r,b)=>{ // ruins 와 같은 방식 (지역 xz)
  const cx=cl(p[0],b[0],b[1]),cz=cl(p[1],b[2],b[3]),dx=p[0]-cx,dz=p[1]-cz,d=hypot(dx,dz);
  if (d>=r) return;
  if (d>1e-6) { p[0]=cx+dx/d*r; p[1]=cz+dz/d*r; }
  else { const a=[p[0]-b[0],b[1]-p[0],p[1]-b[2],b[3]-p[1]],k=a.indexOf(min(...a)); p[k>>1]+=(k&1?1:-1)*(a[k]+r); }
 };
 const Q2=[0,0];
 const rbox=(x,z,cx,cz,yaw,hx,hz,r,out)=>{ // 회전 상자에서 밀어냄 → out[0..1]
  const c=cos(yaw),s=sin(yaw),dx=x-cx,dz=z-cz; Q2[0]=dx*c-dz*s; Q2[1]=dx*s+dz*c;
  out[0]=x; out[1]=z; if (abs(Q2[0])>hx+r||abs(Q2[1])>hz+r) return;
  pushBox(Q2,r,[-hx,hx,-hz,hz]); out[0]=cx+Q2[0]*c+Q2[1]*s; out[1]=cz-Q2[0]*s+Q2[1]*c;
 };
 const O2=[0,0];
 const collide=(p,r=.3)=>{
  let x=+p[0]||0,z=+p[2]||0; const y=+p[1]||0,roof=y>=6&&inFoot(x,z,.6),lv=roof?2:1;
  for (let it=0; it<2; it++) {
   for (const b of RB) if (b[7]&lv) { rbox(x,z,b[0],b[1],b[2],b[3],b[4],r,O2); x=O2[0]; z=O2[1]; }
   for (const c of RC) if (c[5]&lv) { const dx=x-c[0],dz=z-c[1],d=hypot(dx,dz),m=c[2]+r; if (d<m) { if (d<1e-6) x=c[0]+m; else { x=c[0]+dx/d*m; z=c[1]+dz/d*m; } } }
   if (!roof) for (let k=0; k<NS; k++) {
    const s=ST[k],f=FP[s.type];
    if (f) { const c=s.yaw; rbox(x,z,s.p[0]+sin(c)*f[2],s.p[2]+cos(c)*f[2],c,f[0],f[1],r,O2); x=O2[0]; z=O2[1]; }
    else if (s.type==='tower') for (const [a,b] of [[-1.9,-1.9],[1.9,-1.9],[-1.9,1.9],[1.9,1.9]]) {
     const c=cos(s.yaw),sn=sin(s.yaw),lx=s.p[0]+a*c+b*sn,lz=s.p[2]-a*sn+b*c,dx=x-lx,dz=z-lz,d=hypot(dx,dz),m=.35+r;
     if (d<m&&d>1e-6) { x=lx+dx/d*m; z=lz+dz/d*m; }
    }
   }
   if (roof) { x=cl(x,-15.4+r,37.4-r); z=cl(z,-14.4+r,75.4-r); }
   else { x=cl(x,WL.x0+WI+r,WL.x1-WI-r); z=cl(z,WL.z0+WI+r,WL.z1-WI-r); }
  }
  return [x,roof?PH:0,z];
 };
 const slab=(o,d,b,t)=>{ // 광선-상자 [x0,x1,y0,y1,z0,z1]
  let s0=0,s1=t;
  for (let i=0; i<3&&s0<=s1; i++) { const v=1/(d[i]||1e-9),e=(b[i*2]-o[i])*v,f=(b[i*2+1]-o[i])*v; s0=max(s0,min(e,f)); s1=min(s1,max(e,f)); }
  return s0<=s1&&s0>1e-4?s0:t;
 };
 const vcyl=(o,d,x,z,r,y0,y1,t)=>{ // 세운 원기둥 (옆면 + 윗면)
  const ox=o[0]-x,oz=o[2]-z,a=d[0]*d[0]+d[2]*d[2],b=ox*d[0]+oz*d[2],c=ox*ox+oz*oz-r*r,D=b*b-a*c;
  if (a>1e-9&&D>0) { const s=(-b-sqrt(D))/a,y=o[1]+d[1]*s; if (s>1e-4&&s<t&&y>=y0&&y<=y1) return s; }
  if (abs(d[1])>1e-9) for (const yy of [y1,y0]) { const s=(yy-o[1])/d[1]; if (s>1e-4&&s<t&&hypot(o[0]+d[0]*s-x,o[2]+d[2]*s-z)<=r) t=s; }
  return t;
 };
 const zcyl=(o,d,x,y,r,z0,z1,t)=>{ // Z 축 눕힌 원기둥
  const ox=o[0]-x,oy=o[1]-y,a=d[0]*d[0]+d[1]*d[1],b=ox*d[0]+oy*d[1],c=ox*ox+oy*oy-r*r,D=b*b-a*c;
  if (a>1e-9&&D>0) { const s=(-b-sqrt(D))/a,z=o[2]+d[2]*s; if (s>1e-4&&s<t&&z>=z0&&z<=z1) return s; }
  return t;
 };
 const LO=[0,0,0],LD=[0,0,0];
 const toLoc=(s,o,d)=>{ // 월드 광선 → 구조물 지역 (회전만)
  const c=cos(s.yaw),n=sin(s.yaw),dx=o[0]-s.p[0],dz=o[2]-s.p[2];
  LO[0]=dx*c-dz*n; LO[1]=o[1]-s.p[1]; LO[2]=dx*n+dz*c; LD[0]=d[0]*c-d[2]*n; LD[1]=d[1]; LD[2]=d[0]*n+d[2]*c;
 };
 const vols=(vs,t)=>{ for (const v of vs) t=v[0]==='v'?vcyl(LO,LD,v[1],v[2],v[3],v[4],v[5],t):v[0]==='z'?zcyl(LO,LD,v[1],v[2],v[3],v[4],v[5],t):slab(LO,LD,v,t); return t; };
 const near=(o,d,cx,cy,cz,rad,t)=>{ const ex=cx-o[0],ey=cy-o[1],ez=cz-o[2],s=cl(ex*d[0]+ey*d[1]+ez*d[2],0,t); return hypot(ex-d[0]*s,ey-d[1]*s,ez-d[2]*s)<=rad; };
 const ray=(o,d,mx=200)=>{
  let t=mx;
  try {
   if (d[1]<-1e-6&&o[1]>0) t=min(t,o[1]/-d[1]);
   for (const b of RB) {
    if (!(b[7]&4)||!near(o,d,b[0],(b[5]+b[6])/2,b[1],b[8],t)) continue;
    const c=cos(b[2]),s=sin(b[2]),dx=o[0]-b[0],dz=o[2]-b[1];
    t=min(t,slab([dx*c-dz*s,o[1],dx*s+dz*c],[d[0]*c-d[2]*s,d[1],d[0]*s+d[2]*c],[-b[3],b[3],b[5],b[6],-b[4],b[4]],t));
   }
   for (const c of RC) {
    if (!(c[5]&4)) continue;
    const y1=c[6]>=0&&S.st[c[6]].dead?c[3]+(c[4]-c[3])*.5:c[4];
    if (near(o,d,c[0],(c[3]+y1)/2,c[1],c[2]+(y1-c[3])/2,t)) t=vcyl(o,d,c[0],c[1],c[2],c[3],y1,t);
   }
   for (let k=0; k<NS; k++) { const s=ST[k]; if (!near(o,d,s.c[0],s.c[1],s.c[2],s.r+6,t)) continue; toLoc(s,o,d); t=vols(HV[s.type][S.st[k].dead?1:0],t); }
  } catch (e) { G.err('[grounds] ray '+e); }
  return t;
 };
 const hitStruct=(o,d,mx=200)=>{
  let best=null,t=mx;
  for (let k=0; k<NS; k++) {
   if (S.st[k].dead) continue; const s=ST[k]; if (!near(o,d,s.c[0],s.c[1],s.c[2],s.r+6,t)) continue;
   toLoc(s,o,d); const u=vols(HV[s.type][0],t); if (u<t) { t=u; best={ k,t }; }
  }
  return best;
 };
  /* ── 상태: 파괴 · 잔해 · 대공포 선회 ── */
 const ix=k=>{ if (k&&typeof k==='object'&&k.st!=null) k=k.st; if (typeof k==='string') return ST.findIndex(s=>s.id===k); return Number.isInteger(k)&&k>=0&&k<NS?k:-1; };
 const DES=ST.map(()=>({ y: 0,p: .35,t: -99 })); // 대공포 원하는 방향 (aaAim)
 const FX={ aa: .8,tower: .7,truck: .9,apc: 1,fuel: 1.4,ammo: 1.1,nest: .6 };
 const FIRE={ fuel: 30,apc: 20,truck: 15,ammo: 10,aa: 6,tower: 6,nest: 4 };// 불 지속 (s)
 const PLM={ fuel: [70,9,.07],apc: [42,6,.05],truck: [32,5,.05],ammo: [36,6,.02],aa: [22,3.5,0],tower: [18,3,0],nest: [12,2.5,0] };// 연기 기둥 [높이, 폭, 불빛]
 let fires=[],pops=[],plumes=[],smk=ST.map(()=>0);
 const silentLights=f=>{ const n0=G.lights.length; try { f(); } finally { G.lights.length=n0; } };
 const boom=k=>{
  const s=ST[k],c=s.c,z=FX[s.type],t=s.type;
  if (G.fx) silentLights(()=>{
   G.fx.burst('explosion',c,{ size: z }); G.fx.burst('flash',c,{ size: z*.8 });
   for (let i=0; i<4; i++) G.fx.burst('smoke',[c[0]+(rnd()-.5)*s.r,c[1]+rnd()*2,c[2]+(rnd()-.5)*s.r],{ size: .45+rnd()*.4,vel: [(rnd()-.5)*3,2+rnd()*3,(rnd()-.5)*3] });
   if (t==='fuel') G.fx.burst('explosion',[c[0],c[1]+5,c[2]],{ size: 1.2 });
  });
  G.addLight([c[0],c[1]+2,c[2]],[1,.55,.22],8+6*z,min(24,10+8*z),.9);
  const d=hypot(G.cam.pos[0]-c[0],G.cam.pos[1]-c[1],G.cam.pos[2]-c[2]);
  try { G.sfx&&G.sfx.play(d<60?'boom':'boomf',{ pos: c,gain: d<60?1:min(1,.5+30/d) }); } catch (e) {}
  try { G.post&&G.post.flash&&G.post.flash(.3+.3*cl(z-.6,0,1)); } catch (e) {}
  if (t==='ammo') pops.push([k,G.time+3]);
 };
 const down=(k,loud)=>{
  const st=S.st[k],s=ST[k]; st.hp=0; st.dead=1; st.t=loud?G.time:G.time-99;
  plumes=plumes.filter(q=>q[0]!==k); plumes.push([k,G.time]); if (plumes.length>6) plumes.shift();
  if (loud) { fires=fires.filter(f=>f[0]!==k); fires.push([k,G.time+FIRE[s.type]]); if (fires.length>3) fires.shift(); boom(k); }
 };
 const damage=(k,dmg,p)=>{
  k=ix(k); if (k<0) return 0; const st=S.st[k]; if (st.dead) return 0;
  st.hp-=+dmg||0;
  if (Array.isArray(p)&&G.fx&&rnd()<.35) silentLights(()=>G.fx.burst('hit',p,{ size: .5 }));
  if (st.hp>0) return 1;
  try { down(k,1); } catch (e) { G.err('[grounds] damage '+e); }
  return 2;
 };
 const wreck=k=>{ k=ix(k); if (k<0||S.st[k].dead) return; down(k,0); };
 const reset=()=>{ S.st.forEach((st,k)=>{ st.hp=ST[k].hp; st.dead=0; st.t=0; st.aim[0]=ST[k].yaw; st.aim[1]=.35; DES[k].t=-99; }); fires=[]; pops=[]; plumes=[]; S.hole=0; };
 const alive=()=>S.st.reduce((n,s)=>n+(s.dead?0:1),0);
 const AAP=[0,0,0];
 const gunM=k=>{ const s=ST[k],a=S.st[k].aim; AAP[0]=s.p[0]; AAP[1]=s.p[1]+1.45; AAP[2]=s.p[2]; return M4.trs(AAP,a[0],a[1],0,1); };
 const aaAim=(k,tg)=>{
  k=ix(k); if (k<0||ST[k].type!=='aa'||S.st[k].dead) return null;
  const s=ST[k];
  if (tg&&tg.length>2) { const dx=tg[0]-s.p[0],dy=tg[1]-s.p[1]-1.45,dz=tg[2]-s.p[2]; DES[k].y=atan2(dx,dz); DES[k].p=cl(atan2(dy,hypot(dx,dz)),-.05,1.45); DES[k].t=G.time; }
  return M4.point(gunM(k),s.mz);
 };
 G.grounds={ on: false,K,S,ENV,ground,collide,ray,hitStruct,damage,wreck,aaAim,reset,alive,kit };
  /* ── 적 출현 · 거점 ([x,y,z,yaw,구역,필요 구조물]) · ([x,y,z,yaw,엄폐,구역]) ── */
 const tail=(k,d)=>{ const s=ST[k]; return [+(s.p[0]-sin(s.yaw)*d).toFixed(2),0,+(s.p[2]-cos(s.yaw)*d).toFixed(2),s.yaw+PI]; };
 K.spawn.push([7,0,-15.6,PI,'plaza',null],[11,0,-15.6,PI,'plaza',null],[15,0,-15.6,PI,'plaza',null],
  [-16.6,0,10,-PI/2,'west',null],[38.6,0,10,PI/2,'east',null],[-16.6,0,41.9,-PI/2,'west',null],[38.6,0,41.9,PI/2,'east',null],
  [-55,0,-135.6,0,'gate',null],[77,0,-135.6,0,'gate',null],[26.2,12.5,4,-PI/2,'roof',null],
  [...tail(6,4.3),'plaza','tr1'],[...tail(7,4.3),'plaza','tr2']);
 for (const s of SBL) { const c=cos(s[2]),n=sin(s[2]); for (const a of [-1.6,1.6]) K.posts.push([+(s[0]+a*c+.85*n).toFixed(2),0,+(s[1]-a*n+.85*c).toFixed(2),s[2]+PI,1,'plaza']); }
 K.posts.push([4,0,-24,PI,0,'plaza'],[18,0,-24,PI,0,'plaza'],[11,0,-43.3,PI,1,'plaza'],[-12,0,-28,PI,0,'plaza'],[34,0,-28,PI,0,'plaza'],
  [-19,0,-91.5,PI,1,'plaza'],[-4.6,0,-100.2,PI,1,'plaza'],[38.6,0,-87.4,PI,1,'plaza'],
  [-22,0,4,-PI/2,0,'west'],[-28,0,-8,-PI/2,0,'west'],[-47.2,0,-16.2,-PI/2,1,'west'],[-56.4,0,-25.6,-PI/2,1,'west'],[-24,0,28,-PI/2,0,'west'],[-38,0,16,-PI/2,0,'west'],[-30,0,-26,PI,0,'west'],
  [46,0,4,PI/2,0,'east'],[52,0,-8,PI/2,0,'east'],[66.4,0,-1,PI/2,1,'east'],[76,0,-11.8,PI/2,1,'east'],[46,0,26,PI/2,0,'east'],[58,0,16,PI/2,0,'east'],[48,0,-22,PI,0,'east'],
  [-50,0,-128,PI,0,'gate'],[-38,0,-133,PI,0,'gate'],[72,0,-128,PI,0,'gate'],[60,0,-133,PI,0,'gate'],[2,0,-141,PI,1,'gate'],[20,0,-141,PI,1,'gate'],
  [-14.6,PH,-14,PI,1,'roof'],[-8,PH,-14,PI,1,'roof'],[-4,PH,-14,PI,1,'roof'],[26,PH,-14,PI,1,'roof'],[30,PH,-14,PI,1,'roof'],[36.6,PH,-14,PI,1,'roof'],
  [-14.9,PH,1,-PI/2,1,'roof'],[36.9,PH,1,PI/2,1,'roof'],[-6,PH,-6,PI,0,'roof'],[28,PH,-6,PI,0,'roof'],[-14.9,PH,14,-PI/2,1,'roof'],[36.9,PH,16,PI/2,1,'roof']);
  /* ── 형상 도구 (ruins 와 같은 형식): 정점 10 float · 인스턴스 20 float (행렬 · 열기/불씨 · 난수 · 그을음 · w) ── */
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
 const pill=(c,h,e,col,m,w,nu=12,nv=8)=>surf(nu,nv,(u,v)=>{ const a=u*2*PI,b=(v-.5)*PI,k=sp(cos(b),e),p=[c[0]+h[0]*k*sp(cos(a),e),c[1]+h[1]*sp(sin(b),e),c[2]+h[2]*k*sp(sin(a),e)]; return w?w(p):p; },col,m,1);
 const blk=(x0,x1,y0,y1,z0,z1,col,m,e=10,nu=12,nv=8,w)=>pill([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2],e,col,m,w,nu,nv);
 const lathe=(c,prof,col,m,nu=14,nv=6,w)=>surf(nu,nv,(u,v)=>{ const [r,y]=prof(v),a=u*2*PI,p=[c[0]+r*cos(a),c[1]+y,c[2]+r*sin(a)]; return w?w(p):p; },col,m,1);
 const tube=(f,r,c,m,n=6,nv=5)=>surf(n,nv,(u,v)=>{ const t=V3.norm(V3.sub(f(v+.01),f(v-.01))),a=V3.norm(V3.cross(t,abs(t[1])>.9?[1,0,0]:[0,1,0])),b=V3.cross(t,a),k=u*2*PI,rr=r.call?r(v):r; return V3.add(f(v),V3.add(V3.mul(a,rr*cos(k)),V3.mul(b,rr*sin(k)))); },c,m);
 const wheel=(c,r,w,col,m,nu=12)=>surf(nu,6,(u,v)=>{ const a=u*2*PI,b=v*2*PI,R=r-w*.5,q=R+w*.5*cos(b)*(cos(b)>0?1:.4); return [c[0]+w*.5*sin(b),c[1]+q*cos(a),c[2]+q*sin(a)]; },col,m);
 const quad=(o,ex,ey,c,m,nu=1,nv=1)=>surf(nu,nv,(u,v)=>[o[0]+ex[0]*u+ey[0]*v,o[1]+ex[1]*u+ey[1]*v,o[2]+ex[2]*u+ey[2]*v],c,m);
 const box=(x0,x1,y0,y1,z0,z1,c,m,top=1)=>{ // 각진 상자 (건축 부재): 6 면 12 삼각형
  quad([x0,y0,z1],[x1-x0,0,0],[0,y1-y0,0],c,m); quad([x0,y0,z0],[x1-x0,0,0],[0,y1-y0,0],c,m);
  quad([x0,y0,z0],[0,0,z1-z0],[0,y1-y0,0],c,m); quad([x1,y0,z0],[0,0,z1-z0],[0,y1-y0,0],c,m);
  if (top) quad([x0,y1,z0],[x1-x0,0,0],[0,0,z1-z0],c,m); quad([x0,y0,z0],[x1-x0,0,0],[0,0,z1-z0],c,m);
 };
 const obox=(M,hx,hy,hz,c,m)=>{ // 행렬로 놓은 상자 (흩어진 상자 등)
  const P=(x,y,z)=>M4.point(M,[x,y,z]);
  for (const [o,a,b] of [[[-1,-1,1],[2,0,0],[0,2,0]],[[-1,-1,-1],[2,0,0],[0,2,0]],[[-1,-1,-1],[0,0,2],[0,2,0]],[[1,-1,-1],[0,0,2],[0,2,0]],[[-1,1,-1],[2,0,0],[0,0,2]],[[-1,-1,-1],[2,0,0],[0,0,2]]])
   surf(1,1,(u,v)=>P((o[0]+a[0]*u+b[0]*v)*hx,(o[1]+a[1]*u+b[1]*v)*hy,(o[2]+a[2]*u+b[2]*v)*hz),c,m);
 };
 // 평면 z=0 의 사각형에서 구멍 [x0,x1,y0,y1] 들을 뺀 벽
 const wallq=(x0,x1,y0,y1,holes,c,m)=>{
  const xs=[...new Set([x0,x1,...holes.flatMap(h=>[h[0],h[1]])])].filter(x=>x>=x0&&x<=x1).sort((a,b)=>a-b);
  for (let i=0; i<xs.length-1; i++) {
   const a=xs[i],b=xs[i+1],xm=(a+b)/2; if (b-a<1e-3) continue;
   const hs=holes.filter(h=>h[0]<xm&&h[1]>xm).map(h=>[h[2],h[3]]).sort((p,q)=>p[0]-q[0]); let y=y0;
   for (const [ya,yb] of hs) { if (ya>y) quad([a,y,0],[b-a,0,0],[0,ya-y,0],c,m); y=max(y,yb); }
   if (y<y1) quad([a,y,0],[b-a,0,0],[0,y1-y,0],c,m);
  }
 };
 const trsS=(p,yaw,sx,sy,sz,pitch=0,roll=0)=>{ const m=M4.trs(p,yaw,pitch,roll,1); for (let i=0; i<3; i++) { m[i]*=sx; m[4+i]*=sy; m[8+i]*=sz; } return m; };
 const ins=(p,yaw=0,w=0,s=1)=>[...M4.trs(p,yaw,0,0,s),0,rnd(),0,w];
 const insM=(m,w=0)=>[...m,0,rnd(),0,w];
 // fl: 1 그림자 · 2 동적 인스턴스 · 4 LOW 생략 · 8 LOW 절반 · 16 소품 (grounds 가 꺼져도) · 32 LOW 전용
 const bat=(fn,I,fl=1)=>{ const i0=X.length; fn(); const b={ i0,n: X.length-i0,f: IN.length/20,c: typeof I==='number'?I:I.length,fl,vis: 0 }; if (!(fl&2)) for (const q of I) IN.push(...q); B.push(b); return b; };
 const noi=(p,k,s)=>sin(p[0]*k*1.3+s)*sin(p[1]*k*1.7+s*2.1)*sin(p[2]*k*1.1+s*.7)+.5*sin(p[0]*k*2.9+p[2]*k*2.3+s*3.3);
 // 색 (선형)
 const LS=[.62,.58,.5],GRN=[.17,.16,.155],BZ=[.16,.1,.05],IRON=[.03,.03,.033],OD=[.2,.21,.12],CON=[.52,.51,.48],STU=[.5,.46,.42],TIN=[.4,.41,.4],WD=[.25,.17,.1],DKG=[.05,.05,.05];
  /* ── 궁전 외벽 칸 (원점 = 칸 왼쪽 아래 벽면, +X 벽을 따라, +Z 바깥): ty 0 창 · 1 정문 (2.6×5) · 2 옆문 (2.2×4.2) ── */
 const CP=[[11.8,0],[11.88,.05],[11.93,.07],[11.99,.18],[12.07,.22],[12.15,.36],[12.27,.5],[12.36,.56],[12.42,.6],[12.5,.6],[12.5,-.1]];
 const cornice=(x0,x1,prof=CP)=>surf(1,prof.length-1,(u,v)=>{ const k=v*(prof.length-1),i=min(floor(k),prof.length-2),f=k-i,a=prof[i],b=prof[i+1]; return [L(x0,x1,u),L(a[0],b[0],f),L(a[1],b[1],f)]; },LS,37);
 const parapet=(x0,x1)=>{ box(x0,x1,PH,13.24,-.44,0,LS,39); box(x0-.02,x1+.02,13.24,13.4,-.52,.08,LS,1); };
 const winO=(x0,x1,y0,y1,d=.38)=>{ // 창 개구부: 옆면 · 유리 · 청동 창틀
  const w=x1-x0,h=y1-y0,cx=(x0+x1)/2,gz=-d+.05,fz=gz+.005;
  quad([x0,y0,0],[0,0,-d],[0,h,0],LS,1); quad([x1,y0,0],[0,0,-d],[0,h,0],LS,1); quad([x0,y1,0],[w,0,0],[0,0,-d],LS,1); quad([x0,y0,0],[w,0,0],[0,0,-d],LS,1);
  quad([x0,y0,gz],[w,0,0],[0,h,0],[cx,y0,y1],3);
  const t=.07; box(x0,x1,y0,y0+t,fz-.04,fz+.05,BZ,4); box(x0,x1,y1-t,y1,fz-.04,fz+.05,BZ,4); box(x0,x0+t,y0,y1,fz-.04,fz+.05,BZ,4); box(x1-t,x1,y0,y1,fz-.04,fz+.05,BZ,4);
  box(cx-.03,cx+.03,y0,y1,fz-.03,fz+.04,BZ,4); const yt=y0+h*.72; box(x0,x1,yt-.03,yt+.03,fz-.03,fz+.04,BZ,4);
  box(x0-.16,x0,y0,y1+.16,-.01,.08,LS,1); box(x1,x1+.16,y0,y1+.16,-.01,.08,LS,1); box(x0-.16,x1+.16,y1,y1+.16,-.01,.08,LS,1); // 문틀 돌
  box(x0-.2,x1+.2,y0-.16,y0,-.03,.17,LS,1); // 창턱
 };
 const doorO=(x0,x1,h,ty)=>{ // 문 개구부: 옆면 · 청동 문짝 · 돌 문틀 · 머리 코니스 (정문은 박공)
  const w=x1-x0,cx=(x0+x1)/2,d=.55;
  quad([x0,0,0],[0,0,-d],[0,h,0],LS,1); quad([x1,0,0],[0,0,-d],[0,h,0],LS,1); quad([x0,h,0],[w,0,0],[0,0,-d],LS,1);
  quad([x0,0,-d],[w,0,0],[0,h,0],[cx,w,h],38);
  box(x0-.32,x0,0,h+.32,-.02,.15,LS,1); box(x1,x1+.32,0,h+.32,-.02,.15,LS,1); box(x0-.32,x1+.32,h,h+.32,-.02,.15,LS,1);
  box(x0-.55,x1+.55,h+.34,h+.58,-.04,.36,LS,1);
  if (ty==1) { surf(10,1,(u,v)=>[L(x0-.45,x1+.45,u),L(h+.58,h+.58+(1-abs(u*2-1))*.7,v),.24],LS,1); for (const s of [0,1]) tube(v=>[L(s?x1+.5:x0-.5,cx,v),h+.62+v*.7,.25],.07,LS,1,5,1); }
  box(x0-.1,x1+.1,0,.05,-d,.2,GRN,2);
 };
 const bay=(W,ty)=>()=>{
  const c=W/2,dw=ty==1?1.3:1.1,dh=ty==1?5:4.2,lo=ty?[c-dw,c+dw,0,dh]:[c-1,c+1,1.8,5.2],up=[c-1,c+1,6.6,10.6];
  if (ty) { box(-.02,lo[0]-.32,0,1.2,-.02,.14,GRN,2); box(lo[1]+.32,W+.02,0,1.2,-.02,.14,GRN,2); }
  else box(-.02,W+.02,0,1.2,-.02,.14,GRN,2);
  wallq(0,W,ty?0:1.2,11.8,[lo,up],LS,1);
  winO(...up);
  if (ty) doorO(lo[0],lo[1],dh,ty); else { winO(...lo); box(lo[0]-.36,lo[1]+.36,5.36,5.58,-.03,.24,LS,1); }
  box(-.4,.4,1.2,11.3,-.02,.27,LS,1); box(-.48,.48,1.2,1.52,-.02,.34,LS,1); box(-.52,.52,11.22,11.6,-.02,.36,LS,1); // 벽기둥
  box(0,W,6.12,6.32,-.02,.1,LS,1); // 층 띠
  cornice(0,W); parapet(0,W);
 };
 const corner=()=>{ // 모서리 (지역: 벽 1 은 +X 로, 벽 2 는 +Z 로 뻗음, 바깥 = −Z · −X)
  box(-.36,.62,0,1.2,-.36,.62,GRN,2); box(-.3,.62,1.2,11.3,-.3,.62,LS,1); box(-.4,.62,1.2,1.52,-.4,.62,LS,1); box(-.42,.62,11.22,11.6,-.42,.62,LS,1);
  surf(2,CP.length-1,(u,v)=>{ const k=v*(CP.length-1),i=min(floor(k),CP.length-2),f=k-i,y=L(CP[i][0],CP[i+1][0],f),o=max(L(CP[i][1],CP[i+1][1],f),0); return u<.5?[L(0,-o,u*2),y,-o]:[-o,y,L(-o,0,u*2-1)]; },LS,37);
  box(-.1,.44,13.24,13.4,-.1,.44,LS,1);
 };
  /* ── 바깥 전체 ── */
 const build=()=>{
  // 땅: 극좌표 한 장 (안쪽 평평, 먼 곳은 살짝 기복)
  bat(()=>surf(64,36,(u,v)=>{ const r=4200*v**2.2,a=u*2*PI,x=11+sin(a)*r,z=-25+cos(a)*r; return [x,-(r>320?.4*sm(320,700,r)+.3*sin(x*.01)*sin(z*.013)*sm(400,900,r):0),z]; },[1,1,1],0),[ins([0,0,0])],0);
  // 궁전 벽 칸
  const FW=[];let x=38; const fr=[4.25,4.25,4.25,4.25,'w4','d','d','d','w4',4.25,4.25,4.25,4.25];
  const B45=[],B455=[],B4=[],BD=[],BS=[];
  for (const w of fr) { const ww=w==='w4'||w==='d'?4:w; const m=M4.trs([x,0,P0.z0],PI,0,0,1); (w==='d'?BD:w==='w4'?B4:FW).push(w==='w4'?insM(trsS([x,0,P0.z0],PI,4/4.5,1,1)):insM(m)); x-=ww; }
  for (let i=0; i<12; i++) B45.push(ins([P0.x0+i*4.5,0,P0.z1],0));
  for (let i=0; i<20; i++) { const zw=P0.z0+i*4.55,ze=P0.z1-i*4.55; (i==5||i==12?BS:B455).push(insM(trsS([P0.x0,0,zw],-PI/2,4.55/4.5,1,1))); (i==14||i==7?BS:B455).push(insM(trsS([P0.x1,0,ze],PI/2,4.55/4.5,1,1))); }
  bat(bay(4.5,0),[...FW.map(q=>{ for (let i=0; i<3; i++) q[i]*=4.25/4.5; return q; }),...B45,...B455,...B4]);
  bat(bay(4,1),BD); bat(bay(4.5,2),BS);
  bat(corner,[ins([P0.x0,0,P0.z0],0),ins([P0.x1,0,P0.z0],-PI/2),ins([P0.x1,0,P0.z1],PI),ins([P0.x0,0,P0.z1],PI/2)]);
  // 지붕 바닥 (구멍은 셰이더)
  bat(()=>{ quad([P0.x0,PH,P0.z0],[54,0,0],[0,0,91],[1,1,1],5,6,10); quad([1,PH,-22],[20,0,0],[0,0,7],[1,1,1],5,2,1); },[ins([0,0,0])],0);
  // 주랑: 기둥 8 · 엔타블러처 · 격자 천장 · 지붕 · 난간
  const col=lo=>()=>{
   box(-.82,.82,0,.3,-.82,.82,GRN,2);
   lathe([0,.3,0],v=>[.74-.06*v+.04*sin(v*PI),v*.3],LS,1,lo?12:24,lo?2:4);
   lathe([0,.6,0],v=>[.66-.08*v**1.6,v*9.35],LS,33,lo?12:28,lo?2:6);
   lathe([0,9.95,0],v=>[.58+.3*v*v,v*.5],LS,1,lo?12:24,lo?2:4);
   box(-.92,.92,10.45,10.8,-.92,.92,LS,1);
  };
  bat(col(0),COLX.map(x=>ins([x,0,COLZ])),1|4); bat(col(1),COLX.map(x=>ins([x,0,COLZ])),1|32);
  bat(()=>{
   box(1,21,10.8,12.15,-22,-15,LS,41,0);
   for (const y of [11.45,11.95]) { box(.92,21.08,y,y+.08,-22.08,-15,LS,1); }
   const pt=CP.slice(5).map(q=>[q[0],q[1]]);
   surf(1,pt.length-1,(u,v)=>{ const k=v*(pt.length-1),i=min(floor(k),pt.length-2),f=k-i; return [L(21,1,u),L(pt[i][0],pt[i+1][0],f),-22-L(pt[i][1],pt[i+1][1],f)]; },LS,37);
   for (const s of [0,1]) surf(1,pt.length-1,(u,v)=>{ const k=v*(pt.length-1),i=min(floor(k),pt.length-2),f=k-i,o=L(pt[i][1],pt[i+1][1],f); return [s?21+o:1-o,L(pt[i][0],pt[i+1][0],f),L(-22-o,-15,u)]; },LS,37);
   box(1,21,12.15,PH,-22,-15,LS,1,0);
   box(1,21,PH,13.24,-22,-21.56,LS,39); box(1,1.44,PH,13.24,-22,-15,LS,39); box(20.56,21,PH,13.24,-22,-15,LS,39);
   box(.94,21.06,13.24,13.4,-22.08,-21.5,LS,1); box(.94,1.5,13.24,13.4,-22.08,-15,LS,1); box(20.5,21.06,13.24,13.4,-22.08,-15,LS,1);
   for (let i=0; i<7; i++) box(4.2+i*1.9-.12,4.2+i*1.9+.12,0,10.8,-15.02,-14.9,LS,1); // 주랑 안 벽기둥 (얕은)
  },[ins([0,0,0])]);
  // 다락 (정면 위, 깃대)
  bat(()=>{
   box(-2,24,PH,16.1,-15.03,-4,LS,42);
   for (let i=0; i<7; i++) { const xx=-2+i*26/6; box(xx-.32,xx+.32,PH,16.05,-15.22,-15,LS,1); box(xx-.38,xx+.38,15.7,16.05,-15.28,-15,LS,1); }
   const AP=[[16.05,0],[16.12,.06],[16.2,.12],[16.3,.3],[16.42,.4],[16.5,.4],[16.5,-.1]];
   cornice(-2,24,AP);
   surf(1,AP.length-1,(u,v)=>{ const k=v*(AP.length-1),i=min(floor(k),AP.length-2),f=k-i; return [L(24,-2,u),L(AP[i][0],AP[i+1][0],f),-4+L(AP[i][1],AP[i+1][1],f)]; },LS,37);
   for (const s of [0,1]) surf(1,AP.length-1,(u,v)=>{ const k=v*(AP.length-1),i=min(floor(k),AP.length-2),f=k-i,o=L(AP[i][1],AP[i+1][1],f); return [s?24+o:-2-o,L(AP[i][0],AP[i+1][0],f),L(-15,-4,u)]; },LS,37);
   quad([-2,16.5,-15],[26,0,0],[0,0,11],[1,1,1],5);
   lathe([11,16.5,-9.5],v=>[.5-.3*v,v*.35],GRN,2,12,2); lathe([11,16.85,-9.5],v=>[.1-.04*v,v*9.6],[.55,.55,.55],13,8,2); pill([11,26.5,-9.5],[.13,.13,.13],2,[.85,.62,.28],4,0,10,6);
  },[ins([0,0,0])]);
  bat(()=>surf(16,10,(u,v)=>[u*3.4,-v*2.2,0],[.42,.025,.03],18),[ins([11.1,26.2,-9.5],0)],0); // 깃발 (추상 붉은 천, 문양 없음)
  // 지붕: 계단실 · 공조기 2 · 안테나 2
  bat(()=>{
   const [sx,sz]=STAIR; box(sx-1.4,sx+1.4,PH,15.5,sz-1.8,sz+1.8,STU,8); box(sx-1.6,sx+1.6,15.5,15.68,sz-2,sz+2,CON,7);
   quad([sx-1.42,PH,sz-.6],[0,0,1.2],[0,2.15,0],[.12,.12,.12],13); box(sx-1.9,sx-1.4,14.75,14.85,sz-.8,sz+.8,CON,7);
   pill([sx-1.5,14.95,sz],[.07,.07,.07],2,[1,.8,.55],12,0,6,4);
   for (const [hx,hz] of HVAC) {
    box(hx-1.6,hx+1.6,PH,12.75,hz-1.1,hz+1.1,CON,7); box(hx-1.5,hx+1.5,12.75,14.1,hz-1,hz+1,[.38,.39,.38],43);
    for (const s of [-.75,.75]) lathe([hx+s,14.1,hz],v=>[.55*(1-v*.2),v*.08],[.12,.12,.12],13,14,1);
    tube(v=>[hx-1.5-v*2.5,13.1,hz+.4],.18,[.35,.36,.35],43,8,1);
   }
   for (const [mx,mz] of MAST) {
    lathe([mx,PH,mz],v=>[.09-.04*v,v*8],[.35,.35,.36],13,6,2);
    for (const a of [0,2.1,4.2]) tube(v=>[mx+cos(a)*3.2*v,PH+8*(1-v)*.85+.05,mz+sin(a)*3.2*v],.008,[.15,.15,.15],13,3,1);
    pill([mx,PH+8.05,mz],[.08,.08,.08],2,[1,.1,.05],35,0,6,4);
    lathe([mx+.15,PH+5.5,mz],v=>[.45*sin(v*PI*.5),-.15+v*.25],[.6,.6,.6],13,12,3);
   }
  },[ins([0,0,0])]);
  // 가로등 24
  bat(()=>{
   lathe([0,0,0],v=>[.28-.1*v,v*.45],[.06,.06,.06],13,10,2); lathe([0,.45,0],v=>[.09-.03*v+.02*(v<.04),v*4.1],[.05,.05,.055],13,8,2);
   lathe([0,4.5,0],v=>[.16+.06*sin(v*PI),v*.5],[.9,.85,.7],12,10,3); lathe([0,5,0],v=>[.24*(1-v*v),v*.2],[.05,.05,.05],13,10,2);
  },LAMPS.map(l=>ins([l[0],0,l[1]],rnd()*6)));
  // 모래주머니 (줄 8 · 고리)
  const bagSec=v=>{ const a=v*PI,k=Math.sin(a); return [-.4*cos(a)*(1-.32*k),1.0*Math.pow(k,.55)]; };
  const bagLine=(len,nu)=>surf(nu,8,(u,v)=>{ const [a,y]=bagSec(v),xx=L(-len/2,len/2,u),row=floor(y/.25),bx2=(xx/.55+row*.5)%1,lump=.025*Math.sin(PI*abs(bx2))**.5*(y>.05?1:0); return [xx,y,a*(1+lump*4)]; },(p,u)=>[u*len,p[1],0],6);
  bat(()=>bagLine(6,40),SBL.map(s=>ins([s[0],0,s[1]],s[2])),4); bat(()=>bagLine(6,8),SBL.map(s=>ins([s[0],0,s[1]],s[2])),32);
  // 콘크리트 방호벽 10
  bat(()=>surf(10,8,(u,v)=>{ const x=L(-1,1,v),k=(1-abs(x)**14)**.08,t=u*2*PI,h=.41+.41*sp(sin(t),6),w=.32*(1-.6*sm(.12,.75,h/.82)); return [x*.995,h,sp(cos(t),6)*w*k]; },CON,7),JB.map(j=>ins([j[0],0,j[1]],j[2])));
  // 생울타리
  bat(()=>{ surf(2,10,(u,v)=>{ const a=v*PI,k=sin(a); return [u-.5,.9*k**.4,-.4*cos(a)]; },[.04,.06,.03],11); for (const e of [-.5,.5]) surf(8,1,(u,v)=>{ const a=u*PI,k=sin(a); return [e,.9*k**.4*v,-.4*cos(a)*v]; },[.04,.06,.03],11); },HEDGE.map(h=>insM(trsS([(h[0]+h[2])/2,0,(h[1]+h[3])/2],h[0]==h[2]?PI/2:0,hypot(h[2]-h[0],h[3]-h[1]),1,1))));
  // 담장: 8 m 칸 (판 · 갓돌 · 기둥)
  const WS=[]; const run=(ax,c,a0,a1,yaw)=>{ const n=max(1,round((a1-a0)/8)),w=(a1-a0)/n; for (let i=0; i<n; i++) { const a=a0+i*w; WS.push(insM(trsS(ax?[c,0,a]:[a,0,c],yaw,w/8,1,1))); } };
  run(0,WL.z0,WL.x0,3.4,0); run(0,WL.z0,18.6,WL.x1,0); run(0,WL.z1,WL.x0,WL.x1,0); run(1,WL.x0,WL.z0,WL.z1,-PI/2); run(1,WL.x1,WL.z0,WL.z1,-PI/2);
  bat(()=>{ box(0,8,0,3.85,-.6,.6,STU,8); blk(-.05,8.05,3.8,4.2,-.72,.72,CON,7,14,8,4); },WS);
  bat(()=>{ box(-.8,.8,0,4.7,-.8,.8,STU,8); box(-.92,.92,4.7,4.95,-.92,.92,CON,7); },[...WS.map(q=>ins([q[12],0,q[14]])),ins([WL.x1,0,WL.z1])]);
  // 정문: 큰 기둥 2 · 철문 (창살)
  bat(()=>{
   for (const gx of [4.2,17.8]) { box(gx-.85,gx+.85,0,6,-.85,.85,LS,1); box(gx-1,gx+1,6,6.35,-1,1,LS,1); lathe([gx,6.35,-0],v=>[.25-.1*v,v*.35],GRN,2,10,2); lathe([gx,6.7,0],v=>[.22+.04*sin(v*PI),v*.55],[.9,.8,.6],12,10,3); pill([gx,7.35,0],[.26,.12,.26],3,IRON,13,0,10,5); }
   for (const [a,b] of [[5.05,11],[11,16.95]]) {
    for (const y of [.25,2.2,4.1]) box(a,b,y-.06,y+.06,-.06,.06,IRON,13);
    box(a,a+.1,0,4.4,-.07,.07,IRON,13); box(b-.1,b,0,4.4,-.07,.07,IRON,13);
    for (let xx=a+.22; xx<b-.15; xx+=.22) { tube(v=>[xx,L(.1,4.3,v),0],.022,IRON,13,4,1); lathe([xx,4.3,0],v=>[.045*(1-v),v*.16],[.5,.38,.15],4,4,1); }
   }
  },[ins([0,0,WL.z0])]);
  // 초소 2 · 막사 2
  bat(()=>{ box(-1,1,0,2.5,-1,1,STU,8); quad([-1.02,1.3,1.01],[2.04,0,0],[0,.75,0],[.02,.025,.03],20); quad([-.45,0,-1.01],[.9,0,0],[0,2.05,0],[.02,.02,.02],13);
   surf(1,2,(u,v)=>[L(-1.25,1.25,u),2.5+.6*(1-abs(v*2-1)),L(-1.25,1.25,v)],[.25,.1,.08],32); },GBOX.map(g=>ins([g[0],0,g[1]],PI)));
  bat(()=>{ box(-8,8,0,4.3,-4,4,STU,8); surf(1,2,(u,v)=>[L(-8.5,8.5,u),4.3+1.2*(1-abs(v*2-1)),L(-4.6,4.6,v)],TIN,32);
   for (const s of [-1,1]) surf(8,1,(u,v)=>[s*8,L(4.3,4.3+1.2*(1-abs(u*2-1)),v),L(-4,4,u)],STU,8);
   for (let i=0; i<6; i++) for (const s of [-1,1]) { const wx=-7+i*2.6+(i>2?.4:0); quad([wx,1.4,s*4.01],[1.4,0,0],[0,1.3,0],[wx+.7,1.4,2.7],3); }
   quad([-.8,0,4.02],[1.6,0,0],[0,2.4,0],[.08,.08,.08],13); box(-1.2,1.2,2.6,2.75,4,4.8,CON,7); pill([0,2.9,4.05],[.08,.06,.06],2,[1,.8,.55],12,0,6,4);
  },BARR.map(b=>ins([b[0],0,b[1]],0)));
  // 침엽수 (층진 원뿔, 들쭉날쭉한 가지 끝)
  const tree=()=>{
   lathe([0,0,0],v=>[.22-.1*v,v*2.2],[.12,.08,.05],16,6,1);
   surf(12,10,(u,v)=>{ const a=u*2*PI,h=L(.9,8.1,v),tier=(v*4)%1,R=(1-v)**.9*2.3*(.62+.38*tier**.7)+.05,j=1+.16*sin(a*7+v*13)+.09*sin(a*13+v*31); return [R*j*cos(a),h-.35*(1-tier)*(1-v),R*j*sin(a)]; },(p,u,v)=>{ const k=.55+.45*v; return [.025*k,.055*k,.03*k]; },9,1);
  };
  bat(tree,TREES.map(t=>insM(trsS([t[0],0,t[1]],rnd()*6,t[2]/8,t[2]/8,t[2]/8))),8);
  // 먼 도시: 아파트 판상 (창 불빛은 셰이더)
  const CITY=[]; for (let k=0; k<120; k++) { const a=rnd()*2*PI,r=300+rnd()**.8*620,x2=11+sin(a)*r,z2=-25+cos(a)*r; CITY.push(insM(trsS([x2,-.2,z2],a+(rnd()-.5)*.5+PI/2,30+rnd()*40,18+rnd()**1.5*42,10+rnd()*6),rnd())); }
  for (let k=0; k<160; k++) { const a=rnd()*2*PI,r=240+rnd()*520,x2=11+sin(a)*r,z2=-25+cos(a)*r; CITY.push(insM(trsS([x2,-.2,z2],a+(rnd()-.5)*.8,20+rnd()*30,5+rnd()*9,12+rnd()*16),rnd())); }
  for (let i=CITY.length-1; i>0; i--) { const j=floor(rnd()*(i+1)); [CITY[i],CITY[j]]=[CITY[j],CITY[i]]; }
  bat(()=>{ for (const [o,a,b] of [[[-.5,0,.5],[1,0,0],[0,1,0]],[[-.5,0,-.5],[1,0,0],[0,1,0]],[[-.5,0,-.5],[0,0,1],[0,1,0]],[[.5,0,-.5],[0,0,1],[0,1,0]],[[-.5,1,-.5],[1,0,0],[0,0,1]]]) quad(o,a,b,[.5,.5,.5],10); },CITY,8);
 };
  /* ── 구조물 (지역: 원점 = 땅 위 중심, +Z 앞) ── */
 const bagArc=(R,a0,a1,nu)=>surf(nu,8,(u,v)=>{ const a=L(a0,a1,u),ph=v*PI,k=sin(ph),r=R-.4*cos(ph)*(1-.32*k); return [r*cos(a),1.08*k**.55,r*sin(a)]; },(p,u)=>[u*R*(a1-a0),p[1],1],6);
 const aaBase=lo=>()=>{
  blk(-.7,.7,.4,.66,-1.7,1.7,OD,14,12,8,4); lathe([0,.6,0],v=>[.42-.1*v,v*.42],OD,14,12,2);
  for (const xx of [-.95,.95]) for (const z of [-1.2,1.2]) wheel([xx,.42,z],.42,.24,DKG,19,lo?8:12);
  tube(v=>[0,.5,L(-1.7,-2.9,v)],.05,OD,14,5,1);
  for (const s of [-1,1]) tube(v=>[s*L(.6,1.5,v),L(.55,.08,v),L(.9,1.6,v)],.05,OD,14,5,1);
  bagArc(3,-PI/2+.42,PI*1.5-.42,lo?24:44);
 };
 const aaTur=()=>{
  lathe([0,1.0,0],v=>[.7-.05*v,v*.12],OD,14,16,2);
  for (const s of [-1,1]) box(s*.58-.05,s*.58+.05,1.1,1.75,-.35,.45,OD,14);
  pill([0,1.35,-.75],[.22,.06,.2],3,[.08,.08,.07],13,0,8,5); box(-.2,.2,1.38,1.85,-.98,-.92,[.08,.08,.07],13);
  tube(v=>[0,L(1.1,1.75,v),0],.04,OD,14,5,1); pill([0,1.85,.05],[.07,.07,.1],2,[.05,.05,.05],13,0,8,4);
 };
 const aaGun=()=>{ // 원점 = 포이 축, +Z 총구
  for (const xx of [-.6,-.33,.33,.6]) {
   blk(xx-.07,xx+.07,-.09,.09,-.7,.35,[.06,.06,.06],13,12,8,4);
   tube(v=>[xx,0,L(.35,1.25,v)],.05,[.07,.07,.065],13,6,1); tube(v=>[xx,0,L(1.2,2.0,v)],.026,[.05,.05,.05],13,6,1); tube(v=>[xx,0,L(2.0,2.15,v)],.042,[.04,.04,.04],13,6,1);
  }
  for (const s of [-1,1]) box(s*.82-.12,s*.82+.12,-.15,.15,-.55,.05,OD,14);
  box(-.75,.75,-.06,.06,-.2,.2,OD,14);
 };
 const TT=9,legW=v=>L(1.9,1.45,v);
 const towerBody=()=>{
  const M=[.16,.16,.15];
  for (const sx of [-1,1]) for (const sz of [-1,1]) { tube(v=>[sx*legW(v),v*TT,sz*legW(v)],.09,M,13,6,1); box(sx*1.9-.35,sx*1.9+.35,-.1,.25,sz*1.9-.35,sz*1.9+.35,CON,7); }
  for (let i=0; i<3; i++) { const y0=i*3,y1=y0+3,w0=legW(y0/TT),w1=legW(y1/TT);
   for (const [ax,s] of [[0,1],[0,-1],[1,1],[1,-1]]) { const P=(u,w,y)=>ax?[s*w,y,u*w]:[u*w,y,s*w];
    tube(v=>V3.lerp(P(-1,w0,y0),P(1,w1,y1),v),.035,M,13,4,1); tube(v=>V3.lerp(P(1,w0,y0),P(-1,w1,y1),v),.035,M,13,4,1); tube(v=>V3.lerp(P(-1,w1,y1),P(1,w1,y1),v),.045,M,13,4,1); } }
  for (const xx of [-.25,.25]) tube(v=>[xx,v*TT,-legW(v)-.28],.03,M,13,4,1);
  for (let k=1; k<28; k++) { const v=k/28; tube(w=>[L(-.25,.25,w),v*TT,-legW(v)-.28],.016,M,13,3,1); }
  box(-1.65,1.65,TT-.16,TT,-1.65,1.65,WD,16); for (const xx of [-1.2,0,1.2]) box(xx-.08,xx+.08,TT-.36,TT-.16,-1.6,1.6,WD,16);
  for (const [xx,z] of [[-1.55,-1.55],[1.55,-1.55],[-1.55,1.55],[1.55,1.55]]) tube(v=>[xx,TT+v*2.82,z],.05,M,13,5,1);
  box(-1.6,1.6,TT,TT+1,1.5,1.56,TIN,32); box(-1.6,-1.54,TT,TT+1,-1.6,1.6,TIN,32); box(1.54,1.6,TT,TT+1,-1.6,1.6,TIN,32);
  for (const [a,b] of [[[-1.6,1.55],[1.6,1.55]],[[-1.55,-1.6],[-1.55,1.6]],[[1.55,-1.6],[1.55,1.6]],[[-1.6,-1.55],[-.4,-1.55]],[[.4,-1.55],[1.6,-1.55]]]) tube(v=>[L(a[0],b[0],v),TT+1.05,L(a[1],b[1],v)],.04,M,13,4,1);
  // 탐조등 (앞 +Z)
  tube(v=>[0,TT+1.3,L(1.3,1.78,v)],.27,[.12,.13,.12],13,12,1); surf(12,1,(u,v)=>[.25*v*cos(u*2*PI),TT+1.3+.25*v*sin(u*2*PI),1.79],[1,1,1],21);
  for (const s of [-1,1]) tube(v=>[s*.32,L(TT+1.05,TT+1.3,v),1.5],.025,M,13,4,1);
 };
 const towerRoof=()=>{ // 원점 = 처마 중심
  const sq=u=>{ const t=(u%1+1)%1*4,f=floor(t)%4,q=t-floor(t); return [[q*2-1,-1],[1,q*2-1],[1-q*2,1],[-1,1-q*2]][f]; };
  surf(16,2,(u,v)=>{ const [a,b]=sq(u); return [a*1.95*(1-v),v*.85,b*1.95*(1-v)]; },TIN,32,1);
  tube(v=>{ const [a,b]=sq(v); return [a*1.95,0,b*1.95]; },.03,TIN,32,4,16);
 };
 const truckBody=lo=>()=>{
  for (const xx of [-.45,.45]) box(xx-.07,xx+.07,.72,.98,-3.55,3.3,DKG,13);
  for (const z of [2.55,-.95,-2.35]) for (const xx of [-1.03,1.03]) wheel([xx,.55,z],.55,.34,DKG,19,lo?8:12);
  blk(-1.15,1.15,1.05,2.75,1.45,3.05,OD,14,9,14,8);
  quad([-1.0,1.88,3.085],[2.0,0,0],[0,.68,0],[.02,.025,.03],20); for (const s of [-1,1]) quad([s*1.16,1.88,1.7],[0,0,1.1],[0,.66,0],[.02,.025,.03],20);
  blk(-.82,.82,1.0,1.85,3.0,4.05,OD,14,10,10,6); box(-.7,.7,1.05,1.75,4.04,4.1,DKG,13);
  for (const s of [-1,1]) pill([s*1.03,1.12,2.55],[.25,.34,.78],4,OD,14,0,10,6);
  box(-1.2,1.2,.8,1.0,4.05,4.25,[.08,.08,.07],13);
  box(-1.22,1.22,1.05,1.2,-3.6,1.3,[.2,.15,.09],16);
  for (const s of [-1,1]) box(s*1.22-.05,s*1.22+.05,1.2,1.85,-3.6,1.3,OD,14);
  box(-1.22,1.22,1.2,1.85,1.25,1.32,OD,14); box(-1.22,1.22,1.2,1.85,-3.64,-3.56,OD,14);
  tube(v=>[1.0,.92,L(-.2,.9,v)],.25,OD,14,10,1); tube(v=>[-1.18,L(1.2,2.95,v),1.4],.05,DKG,13,5,1);
  for (const s of [-1,1]) { tube(v=>[s*L(1.15,1.45,v),2.2,2.9],.015,DKG,13,3,1); box(s*1.42-.03,s*1.42+.03,2.0,2.35,2.82,2.98,DKG,13); }
 };
 const truckCanvas=()=>{ // 아치형 덮개 (뒤는 열림)
  const sec=(a,z)=>{ const k=.035*sin(z/1.22*PI)**2; return [1.24*sp(cos(a),5),1.82+1.12*sp(sin(a),5)-k*sin(a)]; };
  surf(16,14,(u,v)=>{ const a=u*PI,z=L(-3.62,1.3,v),[xx,y]=sec(a,z); return [xx,y,z]; },[.22,.21,.13],15);
  surf(16,1,(u,v)=>{ const a=u*PI,[xx,y]=sec(a,1.3); return [xx*(1-v),L(y,1.85,v),1.3]; },[.22,.21,.13],15);
 };
 const apcSec=(a,z)=>{ // 장갑차 단면 → [x, y, 중심 y]: 허리가 넓고 위·아래가 좁음, 앞은 쐐기
  const c=sp(cos(a),4),s=sp(sin(a),4); let hw=s>0?L(1.45,1.08,s):L(1.45,1.15,-s),y0=.48,y1=2.18;
  if (z>2.0) { const k=(z-2.0)/1.8; hw*=1-.3*k; y0=.48+.62*k*k; y1=2.18-.5*k**1.4; }
  if (z<-3.1) { const k=(-3.1-z)/.7; hw*=1-.12*k; y1=2.18-.25*k; y0=.48+.3*k; }
  return [c*hw,(y0+y1)/2+s*(y1-y0)/2,(y0+y1)/2];
 };
 const apcHull=lo=>()=>{
  surf(18,26,(u,v)=>{ const z=L(-3.8,3.8,v),q=apcSec(u*2*PI,z); return [q[0],q[1],z]; },OD,14,1);
  for (const z of [-3.8,3.8]) surf(18,1,(u,v)=>{ const q=apcSec(u*2*PI,z); return [q[0]*(1-v),L(q[1],q[2],v),z]; },OD,14);
  for (const z of [2.3,1.0,-.6,-1.9]) for (const xx of [-1.38,1.38]) wheel([xx,.55,z],.55,.32,DKG,19,lo?8:12);
  for (const [xx,z] of [[-.55,.3],[.55,.3],[0,-2.2]]) blk(xx-.32,xx+.32,2.16,2.26,z-.38,z+.38,OD,14,10,8,4);
  for (const s of [-1,1]) for (const z of [-1.2,-.2,.8]) quad([s*1.25,1.85,z],[0,0,.22],[0,.12,0],[.02,.025,.03],20);
  box(-1.0,1.0,1.2,1.3,3.75,3.95,OD,14);
  for (const s of [-1,1]) pill([s*.8,1.35,3.62],[.1,.1,.06],2,[.6,.6,.55],13,0,8,4);
 };
 const apcTur=()=>{ // 원점 = 포탑 링 (높이 2.15)
  lathe([0,0,0],v=>[.62-.24*v*v,v*.5],OD,14,14,3); box(-.18,.18,.12,.42,.32,.6,OD,14);
  tube(v=>[0,.27,L(.4,2.2,v)],.035,DKG,13,6,1); tube(v=>[.17,.25,L(.4,1.0,v)],.018,DKG,13,4,1);
 };
 const TANK=[.42,.45,.38];
 const fuelBody=()=>{
  for (const xx of [-1.6,1.6]) {
   surf(18,12,(u,v)=>{ const a=u*2*PI,z=L(-4,4,v),e=max(0,abs(z)-3.55)/.45,r=1.3*sqrt(max(0,1-e*e))+.002; return [xx+r*cos(a),1.8+r*sin(a),z]; },TANK,17,1);
   for (const z of [-2.7,0,2.7]) box(xx-1.15,xx+1.15,0,1.0,z-.3,z+.3,CON,7);
   for (const z of [-2.7,0,2.7]) tube(v=>{ const a=L(.15,PI-.15,v); return [xx+1.32*cos(a),1.8+1.32*sin(a),z]; },.03,DKG,13,4,8);
   lathe([xx,3.08,1],v=>[.28,v*.14],[.3,.32,.27],17,10,1);
  }
  box(-.6,.6,0,1.4,4.6,5.4,[.3,.32,.26],14); box(-.65,.65,1.4,1.5,4.55,5.45,DKG,13);
  for (const xx of [-1.6,1.6]) tube(v=>[L(xx,0,v),L(.85,.75,v),L(3.9,4.7,v)],.07,DKG,13,5,2);
  tube(v=>{ const a=v*PI*5; return [1.9+.5*cos(a),.07+v*.12,5.6+.5*sin(a)]; },.05,DKG,19,5,30);
 };
 const CRT=[.15,.19,.1];
 const crates=()=>{ // 상자 쌓기 (3 층) 6×4×2
  for (let l=0; l<3; l++) { const nx=5-l,nz=4-l,w=1.15,dz=.95,y=l*.55;
   for (let i=0; i<nx; i++) for (let j=0; j<nz; j++) { const cx=(i-(nx-1)/2)*w,cz=(j-(nz-1)/2)*dz; box(cx-w*.47,cx+w*.47,y,y+.53,cz-dz*.46,cz+dz*.46,CRT,16); } }
 };
 const cratesScat=()=>{ const r2=G.rng(99);
  for (let i=0; i<26; i++) { const a=r2()*2*PI,d=.5+r2()*4,m=M4.trs([cos(a)*d*1.2,.22+r2()*.15,sin(a)*d*.9],r2()*6,(r2()-.5)*.8,(r2()-.5)*.8,1); obox(m,.55,.24,.42,CRT,16); }
  for (let i=0; i<6; i++) obox(M4.trs([(r2()-.5)*3,.25,(r2()-.5)*2],r2()*6,0,0,1),.6,.25,.45,CRT,16);
 };
 const ammoNet=()=>{
  surf(22,16,(u,v)=>{ const xx=L(-3.7,3.7,u),z=L(-2.7,2.7,v),ex=min(1,abs(xx)/3.7),ez=min(1,abs(z)/2.7),top=2.0*(1-ex**5)**.4*(1-ez**5)**.4;
   const sag=.18*sin(u*PI*3)**2*sin(v*PI*2)**2; return [xx,max(.03,top+.18-sag),z]; },[.2,.22,.12],40);
  for (const [xx,z] of [[-2.2,-1],[2.2,1],[0,0]]) tube(v=>[xx,v*2.3,z],.04,WD,16,4,1);
 };
 const nestBags=lo=>()=>bagArc(2,PI/2-1.75,PI/2+1.75,lo?14:36);
 const nestMG=()=>{ // DShK 삼각대 (원점 = 둥지 중심), +Z 앞
  const T=[0,1.05,.9];
  for (const e of [[-.55,0,.55],[.55,0,.55],[0,0,1.55]]) tube(v=>V3.lerp(T,e,v),.03,DKG,13,4,1);
  box(-.09,.09,1.08,1.28,.55,1.1,DKG,13); tube(v=>[0,1.18,L(1.1,2.4,v)],v=>v<.35?.05+.012*(sin(v*120)>0):.028,DKG,13,6,8);
  box(-.06,.06,1.28,1.36,.75,.95,DKG,13); box(.1,.3,1.05,1.25,.7,.95,OD,14);
 };
  /* ── 소품 (kit) ── */
 const hull=y=>{ const q=abs(y-1.875)/1.125; return 1.25*max(0,1-q**3.2)**(1/3.2); };// mod_ruins 헬기 객실 단면 반폭
 const cabin=()=>{
  const k=.965,a0=-1.149,a1=PI+1.149;
  const skin=(u,z)=>{ const a=L(a0,a1,u); return [1.25*k*sp(cos(a),3.2),1.875+1.125*k*sp(sin(a),3.2),z]; };
  surf(36,30,(u,v)=>skin(u,L(-2.6,5.6,v)),[.3,.31,.26],22,1); // 내장 (누빔, 창·문 구멍은 셰이더)
  const fw=skin(0,0)[0]-.005; quad([-fw,.85,-2.6],[2*fw,0,0],[0,0,8.2],[.18,.18,.17],23,1,4);
  for (const s of [-1,1]) box(s*fw-.04*s-.04,s*fw-.04*s+.04,.85,.9,-2.6,5.6,[.12,.12,.11],25);
  // 늑골 (문 자리는 위쪽만)
  for (let i=-3; i<5; i++) { const z=.25+.54+1.08*i; if (z<-2.5||z>5.5) continue; const door=z>3.4&&z<5.1;
   tube(u=>{ const p=skin(L(door?.38:0,1,u),z); return [p[0]*.985,1.875+(p[1]-1.875)*.985,z]; },.03,[.13,.14,.12],25,4,22); }
  // 긴 의자: 좌현 (문 앞까지) · 우현
  for (const [s,z0,z1] of [[1,-2.4,3.3],[-1,-2.4,5.4]]) {
   pill([s*1.0,1.26,(z0+z1)/2],[.16,.045,(z1-z0)/2],6,[.32,.2,.13],24,0,12,6);
   tube(v=>[s*.84,1.23,L(z0,z1,v)],.022,[.14,.15,.13],25,4,1);
   for (let z=z0+.2; z<z1; z+=.95) tube(v=>[s*L(.84,.66,v),L(1.23,.86,v),z],.02,[.14,.15,.13],25,4,1);
   surf(1,6,(u,v)=>[s*(hull(L(1.42,2.02,v))*k-.06),L(1.42,2.02,v),L(z0,z1,u)],[.3,.19,.12],24);
  }
  // 조종석 칸막이 (문간 구멍은 셰이더) · 뒤 칸막이
  const loop=(u,z)=>u<.86?skin(u/.86,z):[L(-fw,fw,(u-.86)/.14),.85,z];
  for (const [z,m] of [[5.6,44],[-2.6,25]]) surf(40,3,(u,v)=>{ const p=loop(u,z); return [p[0]*v,L(1.8,p[1],v),z]; },[.17,.18,.15],m);
  // 조종석: 바닥 · 좌석 2 · 계기판
  box(-.68,.68,.95,1.05,5.6,7.3,[.08,.08,.08],25);
  for (const s of [-1,1]) { pill([s*.45,1.38,6.75],[.24,.06,.24],4,[.12,.12,.1],24,0,10,6); box(s*.45-.24,s*.45+.24,1.4,2.15,6.45,6.53,[.12,.12,.1],24); box(s*.45-.05,s*.45+.05,1.0,1.36,6.7,6.8,[.1,.1,.1],25); }
  box(-.95,.95,1.55,2.1,7.55,7.7,[.04,.04,.04],36); box(-.95,.95,2.08,2.14,7.4,7.75,[.05,.05,.05],25); box(-.12,.12,1.0,1.55,7.0,7.6,[.05,.05,.05],36);
  // 돔 등 · 소화기
  pill([0,2.9,2.5],[.13,.04,.13],2,[1,.86,.62],26,0,10,5); pill([0,2.9,-.6],[.1,.03,.1],2,[1,.86,.62],26,0,8,4);
  lathe([.55,.86,5.25],v=>[.07*(v<.9?1:1-(v-.9)*8),v*.45],[.5,.05,.04],34,8,3);
  // 미니건 거치대 (문턱 → 1.08, 1.62) · 받침대 · 멍에
  tube(v=>V3.lerp([.72,.86,4.25],[1.08,1.6,4.25],v),.035,[.1,.1,.1],25,6,1); tube(v=>V3.lerp([.42,.86,4.6],[.98,1.42,4.25],v),.025,[.1,.1,.1],25,5,1);
  box(.55,.85,.85,.89,4.05,4.45,[.1,.1,.1],25); lathe([1.08,1.58,4.25],v=>[.045,v*.08],[.1,.1,.1],25,8,1);
  for (const s of [-1,1]) tube(v=>[1.08,1.64+v*.12,4.25+s*.07],.014,[.1,.1,.1],25,4,1);
  // 문틀 (안쪽)
  const fx=y=>hull(y)*k;
  for (const z of [3.55,4.95]) tube(v=>{ const y=L(.82,2.62,v); return [fx(y)-.01,y,z]; },.04,[.12,.13,.11],25,4,10);
  tube(v=>[fx(2.62)-.01,2.62,L(3.55,4.95,v)],.04,[.12,.13,.11],25,4,1); tube(v=>[fx(.86)+.02,.86,L(3.55,4.95,v)],.04,[.12,.13,.11],25,4,1);
 };
 // 낙하산: 덮개 7.2×2.9 (앞 +Z), 아치, 칸 9 · 줄 16 (색 채널 = 덮개 접점)
 const RA=9,ARCA=.4;
 const canopyAt=(x,c,up)=>{ // 경간 x, 시위 c (0 앞 → 1 뒤), up 1 윗면 −1 아랫면
  const f=x/3.6*ARCA,cell=abs(sin(PI*(x/3.6+1)*4.5)),t=.35*sqrt(max(c,0))*(1-c)**1.2/.357*(up>0?.62:.38)*(1+.12*cell);
  const n=[sin(f),cos(f)],y0=5.2-RA*(1-cos(f)),x0=RA*sin(f);
  return [x0+n[0]*t*up,y0+n[1]*t*up,1.45-2.9*c];
 };
 const chute=()=>{
  surf(20,54,(u,v)=>{ const x=L(-3.6,3.6,v),s=u<.5?1-2*u:2*u-1,c=s*s; return canopyAt(x,c,u<.5?1:-1); },[.12,.15,.08],27);
  for (const sx of [-1,1]) for (const xf of [.15,.45,.72,.97]) for (const c of [.12,.62]) {
   const a=canopyAt(sx*3.6*xf,c,-1),r=[sx*.22,0,0];
   tube(v=>V3.lerp(r,a,v),.008,()=>a,28,3,1);
  }
 };
 const charge=()=>{
  blk(-.125,.125,-.075,.075,0,.07,[.22,.24,.13],29,12,8,4); box(-.055,.055,.015,.07,.07,.105,[.05,.05,.05],13); pill([.03,.044,.107],[.009,.009,.006],2,[1,.1,.05],30,0,6,4);
  tube(v=>[L(-.1,-.04,v),.03+.05*sin(v*PI),.07+.02*v],.005,[.5,.1,.05],13,3,4);
 };
 const rope=()=>tube(v=>[0,0,v],.0175,[.38,.32,.2],31,6,1);
  /* ── 셰이더 ── */
 const WGSL=/* wgsl */`
struct U{s:vec4f,h:vec4f,st:array<vec4f,12>,ht:array<vec4f,3>}; // s: x 시간 y 품질 / h: 지붕 구멍 (x,z,r,켬) / st: 구조물 (x,z,반경,파괴 정도) / ht: 구조물 불씨 12
@group(1)@binding(0)var<uniform>u:U;
struct I{@location(0)p:vec3f,@location(1)n:vec3f,@location(2)c:vec3f,@location(3)m:f32,@location(4)a:vec4f,@location(5)b:vec4f,@location(6)d:vec4f,@location(7)e:vec4f,@location(8)t:vec4f};
struct V{@builtin(position)p:vec4f,@location(0)w:vec3f,@location(1)n:vec3f,@location(2)c:vec3f,@location(3)@interpolate(flat)m:f32,@location(4)o:vec3f,@location(5)@interpolate(flat)t:vec4f,@location(6)gn:vec3f};
fn chute(p:vec3f,o:f32)->vec3f{ // 낙하산 펼침: 0 접힌 자루(등) · 0.3 끌려 나온 긴 자루 · 1 다 펼침
let t=g.cam.w;let k=smoothstep(.3,1.,o);
var q=vec3f(p.x*mix(.2,1.,k),mix(2.4,4.9,k)+(p.y-4.9)*mix(.5,1.,k),p.z*mix(.35,1.,k));
q+=vec3f(0.,.18,.12)*(1.-k)*sin(p.x*2.3+t*14.+p.z*3.);
let s=smoothstep(.02,.3,o);
let bag=vec3f(p.x*.05,mix(.3,1.4,s)+(p.z+1.45)*mix(.15,1.,s)+(p.y-4.9)*.05,-.25+(p.y-4.9)*.2+.06*sin(t*19.+p.x*3.)*s);
return mix(bag,q,smoothstep(.3,.42,o));
}
fn tf(i:I,vp:mat4x4f)->V{
var p=i.p;var nn=i.n;let m=i.m;
if(m==27.){p=chute(p,i.t.w);}
else if(m==28.){let a=i.c;let r=vec3f(sign(a.x)*.22,0.,0.);let t=clamp(p.y/a.y,0.,1.);p+=mix(r,chute(a,i.t.w),t)-mix(r,a,t);}
else if(m==18.){let x=max(p.x,0.);let t=g.cam.w;let ph=x*2.1-t*5.3;let ph2=x*4.7-t*8.1+p.y*1.3; // 깃발: 깃대에서 멀수록 큰 물결
p.z+=x*(.16*sin(ph)+.06*sin(ph2));p.y-=x*x*.012;
let dzx=.16*sin(ph)+.06*sin(ph2)+x*(.336*cos(ph)+.282*cos(ph2));nn=normalize(vec3f(-dzx,-x*.078*cos(ph2),1.));}
let M=mat4x4f(i.a,i.b,i.d,i.e);let w=(M*vec4f(p,1.)).xyz;
let s2=vec3f(dot(i.a.xyz,i.a.xyz),dot(i.b.xyz,i.b.xyz),dot(i.d.xyz,i.d.xyz))+1e-9;
let n=mat3x3f(i.a.xyz,i.b.xyz,i.d.xyz)*(nn/s2);
return V(vp*vec4f(w,1.),w,n,i.c,m,i.p,i.t,i.n);
}
@vertex fn vs(i:I)->V{return tf(i,g.viewProj);}
@vertex fn vsS(i:I)->@builtin(position)vec4f{return tf(i,g.shadowVP).p;}
fn nz(p:vec2f)->f32{return textureSampleLevel(noiseTex,linSamp,p*.0039,0.).x;}
fn fd(s:f32,px:f32)->f32{return clamp(s/px*.35-.5,0.,1.);}
fn ln(x:f32,w:f32,px:f32)->f32{return 1.-smoothstep(w,w+px,abs(x));}
fn jt(q:vec2f,w:f32,px:f32)->f32{let f=.5-abs(fract(q)-.5);return 1.-smoothstep(w,w+px,min(f.x,f.y));}
fn lampPool(P:vec3f)->f32{let k=clamp(round((-26.-P.z)/11.),0.,11.);let z=-26.-11.*k;let d=min(length(vec2f(P.x,P.z-z)),length(vec2f(P.x-22.,P.z-z)));return exp(-d*d*.045);}
fn ground(P:vec3f,px:f32)->vec4f{ // 땅 알베도 + 광택
let x=P.x;let z=P.z;let a=nz(P.xz*.05);let b=nz(P.xz*.37)*.6+nz(P.xz*1.7)*.4;var c=vec3f(0.);var gl=.06;
if(x>-89.4&&x<111.4&&z>-149.4&&z<99.4){
if(x>-16.&&x<38.&&z>-15.&&z<76.){return vec4f(.012,.011,.01,0.);}
let q=P.xz/3.;let id=floor(q);
c=vec3f(.33,.325,.31)*(.84+.24*hash21(id))*(.86+.2*b+.08*a);c*=1.-.5*jt(q,.006,px/3.)*fd(.05,px);gl=.12;
if(x>1.&&x<21.&&z<-22.){ // 대로: 붉은 화강암 (어긋난 판)
let r=floor(z/1.25);let q2=vec2f((x-1.)/2.5+fract(r*.5),z/1.25);
c=vec3f(.2,.125,.095)*(.8+.3*hash21(floor(q2)+7.))*(.85+.25*b);c*=1.-.5*jt(q2,.008,px/1.25)*fd(.04,px);gl=.16;
let e=min(x-1.,21.-x);if(e<.6){c=vec3f(.42,.41,.39)*(.85+.2*b);}c*=1.-.6*ln(e-.6,.01,px)*fd(.04,px);}
if(x>1.&&x<21.&&z>=-22.){let q3=P.xz/1.5;c=vec3f(.44,.42,.39)*(.88+.16*hash21(floor(q3)))*(.9+.15*b);c*=1.-.4*jt(q3,.005,px/1.5)*fd(.04,px);gl=.45;}
for(var l=0;l<2;l++){let r=select(vec4f(32.,82.,-125.,-35.),vec4f(-60.,-10.,-125.,-35.),l==0); // 잔디밭
if(x>r.x&&x<r.y&&z>r.z&&z<r.w){let e=min(min(x-r.x,r.y-x),min(z-r.z,r.w-z));
var gg=mix(vec3f(.07,.095,.035),vec3f(.12,.135,.055),b)*(.75+.5*a);gg*=.88+.14*step(.5,fract((x-r.x)/8.));gg=mix(gg,vec3f(.07,.06,.045),smoothstep(.6,.8,nz(P.xz*.6))*.35);
c=select(gg,vec3f(.4,.39,.37)*(.85+.2*b),e<.45);gl=select(.03,.12,e<.45);c*=mix(.55,1.,smoothstep(.45,1.6,e));}}
let dw=min(min(x+89.4,111.4-x),min(z+149.4,99.4-z));c*=mix(.55,1.,smoothstep(0.,2.5,dw));
let qx=max(max(-16.-x,x-38.),0.);let qz=max(max(-15.-z,z-76.),0.);let dp=length(vec2f(qx,qz));c*=mix(.5,1.,smoothstep(0.,2.6,dp));
}else{ // 담장 밖: 순환 도로 (아스팔트) · 거친 풀밭
let dx=max(max(-89.4-x,x-111.4),0.);let dz=max(max(-149.4-z,z-99.4),0.);let dd=max(dx,dz);
c=mix(vec3f(.07,.072,.05),vec3f(.11,.1,.08),b)*(.7+.5*a);
let road=step(dd,14.)+step(abs(x-11.),10.)*step(z,-149.);
c=mix(c,vec3f(.075,.075,.075)*(.8+.3*b),min(road,1.));gl=mix(.03,.12,min(road,1.));
c=mix(c,vec3f(.4,.38,.3),ln(dd-7.,.08,px)*step(fract((x+z)/9.),.5)*step(dd,14.)*.7);
c=mix(c,c*.6,smoothstep(1.,0.,dd));
}
return vec4f(c,gl);
}
fn bagPat(c:vec3f,px:f32)->f32{let row=floor(c.y/.25);let q=vec2f(c.x/.55+row*.5,c.y/.25);let f=.5-abs(fract(q)-.5);return (1.-smoothstep(.015,.015+px,min(f.x*.55,f.y*.25)))*fd(.03,px);}
@fragment fn fs(i:V)->@location(0)vec4f{
let P=i.w;let o=i.o;let m=i.m;let px=length(fwidth(P))+1e-4;
let E=normalize(g.cam.xyz-P);var N=normalize(i.n);let bk=dot(N,E)<0.;if(bk){N=-N;}
var al=i.c;var gl=.05;var em=vec3f(0.);var ao=1.;var sunk=1.;var met=0.;var kin=0.;var sk=1.;
if(m==0.){let g0=ground(P,px);al=g0.rgb;gl=g0.a;
em+=al*vec3f(1.,.6,.28)*1.3*lampPool(P);
for(var k=0;k<12;k++){let s=u.st[k];if(s.z<=0.){continue;}let d=length(P.xz-s.xy);
if(s.w>0.){let rr=d/(s.z*1.5)+(nz(P.xz*1.3+f32(k)*7.)-.5)*.5;al*=1.-.85*smoothstep(1.,.25,rr)*s.w;em+=vec3f(1.,.3,.05)*smoothstep(.6,.2,rr)*step(.86,nz(P.xz*9.))*u.ht[k/4][k%4]*.6;}
else{ao*=1.-.35*smoothstep(s.z*1.1,s.z*.35,d);}}}
else if(m==1.||m==33.||m==37.||m==39.||m==41.||m==42.){ // 석회암 마름돌: 켜 0.6 · 블록 1.2 (어긋남) · 빗물 자국 · 아래 흙때
let hz=select(P.x,P.z,abs(N.x)>abs(N.z));let r=floor(P.y/.6);let q=vec2f(hz/1.2+fract(r*.5),P.y/.6);
al=vec3f(.6,.56,.48)*(.88+.1*nz(q*1.7)+.07*hash21(floor(q)))*(.92+.12*nz(P.xz*.9+P.yy*.3));
if(abs(N.y)<.7&&m!=33.){al*=1.-.3*jt(q,.012,px/.6)*fd(.05,px);}
al*=1.-.16*smoothstep(.5,.85,nz(vec2f(hz*1.7,P.y*.07)))*smoothstep(13.,4.,P.y);
al*=mix(.72,1.,smoothstep(0.,1.6,P.y));gl=.1;
if(m==33.){let a=atan2(o.z,o.x);let f=sin(a*16.);N=normalize(N+vec3f(-sin(a),0.,cos(a))*f*.35*fd(.02,px));al*=.93+.07*f;al*=1.-.3*ln(fract(P.y/1.7)-.5,.004,px/1.7)*fd(.05,px);}
if(m==37.&&P.y<12.08&&P.y>11.86&&N.y<.5){al*=1.-.5*step(.55,fract(hz/.42))*fd(.04,px);} // 처마 이빨
if(m==39.&&abs(N.y)<.5&&P.y>12.62&&P.y<13.12){let f=abs(fract(hz/1.5)-.5);al*=1.-.22*step(f,.4);ao*=1.-.25*step(f,.4)*step(abs(P.y-12.87),.2);} // 난간 판
if(m==41.&&N.y<-.5){let f=abs(fract(P.xz/vec2f(2.5,1.75))-.5);let cf=step(f.x,.38)*step(f.y,.36);al*=1.-.35*cf;ao*=1.-.35*cf;sunk=0.;} // 주랑 격자 천장
if(m==42.&&abs(N.y)<.5){let f=abs(fract(vec2f(hz/4.33,(P.y-12.5)/3.6))-.5);al*=1.-.12*step(f.x,.34)*step(f.y,.3);} // 다락 벽판
}
else if(m==2.){al=vec3f(.16,.15,.145)*(.75+.45*mix(.5,hash21(floor(P.xz*30.+P.yy*30.)),fd(.03,px)))*(.85+.2*nz(P.xz*2.+P.yy));gl=.4;}
else if(m==3.){ // 창: 안쪽 불빛 (약 40%) · 어두운 유리
let uv=vec2f((o.x-i.c.x)/2.+.5,(o.y-i.c.y)/(i.c.z-i.c.y));let id=hash21(vec2f(i.t.y*91.7+round(i.c.x*4.)*3.1,round(i.c.y*2.)*1.7+round(i.c.z*2.)*.37)); // 색 채널은 보간되므로 반올림 (해시가 화소마다 흔들리지 않게)
al=vec3f(.012,.014,.02);gl=1.;sk=0.;
if(id>.6){let cur=smoothstep(.06,.24,uv.x)*smoothstep(.94,.76,uv.x);let hot=exp(-((uv.x-.5)*(uv.x-.5)*7.+(uv.y-.9)*(uv.y-.9)*14.));
em=mix(vec3f(1.,.45,.16),vec3f(1.,.66,.34),uv.y)*(.5+.6*hash21(vec2f(id*13.,1.)))*(.2+.5*cur+.8*hot)*.9;gl=.7;}
}
else if(m==4.){al=vec3f(.17,.105,.05)*(.8+.35*nz(o.xy*7.+o.zz*5.));gl=.55;met=1.;}
else if(m==38.){ // 청동 문짝: 두 짝 · 판넬 3 단
let uv=vec2f((o.x-i.c.x)/i.c.y+.5,o.y/i.c.z);let lx=fract(uv.x*2.);let ly=fract(uv.y*3.);
al=vec3f(.15,.095,.045)*(.8+.3*nz(o.xy*9.));gl=.5;met=1.;
let pn=step(.12,lx)*step(lx,.88)*step(.1,ly)*step(ly,.9);al*=1.-.3*(1.-pn);al*=1.-.6*ln(uv.x-.5,.004,px/i.c.y);
}
else if(m==5.){ // 지붕 방수층: 이음 · 먼지 · 물웅덩이 · 폭파 구멍
let q=P.xz;al=vec3f(.15,.142,.13)*(.82+.24*nz(q*.9)+.12*nz(q*4.));
al*=1.-.3*ln(fract(q.x+.5)-.5,.012,px)*fd(.05,px);
al=mix(al,vec3f(.21,.2,.18),smoothstep(.55,.8,nz(q*.27))*.35);
let pd=smoothstep(.62,.72,nz(q*.31+7.)*.6+nz(q*.83+2.)*.4)*smoothstep(.45,.6,nz(q*.09+3.));al*=1.-.18*pd;gl=mix(.08,.85,pd);
if(u.h.w>.5){let d=length(q-u.h.xy);let rr=u.h.z*(1.+.18*(nz(q*5.)*2.-1.));if(d<rr){discard;}
let rim=1.-smoothstep(0.,.35,d-rr);al=mix(al,vec3f(.018,.016,.014),max(rim,smoothstep(3.6,rr,d)*(.5+.5*nz(vec2f(atan2(q.y-u.h.y,q.x-u.h.x)*6.,d)))));em+=vec3f(1.,.34,.07)*rim*rim*step(.78,nz(q*31.))*1.6;gl*=1.-rim;}
for(var k=0;k<12;k++){let s=u.st[k];if(s.z<=0.||!(s.x>-16.&&s.x<38.&&s.y>-15.&&s.y<76.)){continue;}let d=length(P.xz-s.xy);
if(s.w>0.){al*=1.-.85*smoothstep(s.z*1.4,s.z*.3,d+(nz(P.xz*1.3)-.5)*1.5)*s.w;}else{ao*=1.-.35*smoothstep(s.z*1.1,s.z*.35,d);}}
}
else if(m==6.){al=vec3f(.33,.31,.23)*(.75+.3*hash21(floor(vec2f(i.c.x/.55+floor(i.c.y/.25)*.5,i.c.y/.25))))*(.82+.3*nz(o.xz*5.+o.yy*7.));al*=1.-.45*bagPat(i.c,px);gl=.04;}
else if(m==7.){al*=.78+.3*nz(P.xz*2.+P.yy*1.3)+.08*nz(P.xz*9.+P.yy*7.);al*=1.-.25*smoothstep(.55,.85,nz(vec2f(P.x+P.z,P.y*.2)*.8));gl=.08;}
else if(m==8.){let hz=select(P.x,P.z,abs(N.x)>abs(N.z));al=vec3f(.5,.46,.42)*(.84+.2*nz(vec2f(hz,P.y)*1.3)+.06*nz(vec2f(hz,P.y)*7.));al*=mix(.65,1.,smoothstep(0.,1.4,P.y-select(0.,12.5,P.y>12.4)));al*=1.-.2*smoothstep(.55,.85,nz(vec2f(hz*1.3,P.y*.1)));gl=.06;}
else if(m==9.){al=i.c*(.65+.6*nz(o.xz*9.+o.yy*7.))*(.8+.3*nz(o.xz*31.+o.yy*23.));gl=.03;ao=.55+.45*i.c.y/.055;}
else if(m==10.){ // 먼 아파트: 창 격자 · 드문 불빛
let q=vec2f(P.x+P.z,P.y);let w=fract(vec2f(q.x/3.,q.y/2.8));let wi=step(.2,w.x)*step(w.x,.8)*step(.3,w.y)*step(w.y,.85);let cl2=floor(vec2f(q.x/3.,q.y/2.8));
al=vec3f(.075,.075,.085)*(.8+.3*nz(cl2*.3+i.t.w*9.));if(N.y>.5){al=vec3f(.04);}
let lit=step(.8,hash21(cl2+i.t.w*17.))*wi*step(N.y,.5);em=vec3f(1.,.68,.36)*lit*(.6+.8*hash21(cl2*3.1))*select(1.,.3,u.s.y<.5);al=mix(al,vec3f(.03),wi*.7);
}
else if(m==11.){al=vec3f(.03,.048,.022)*(.6+.8*nz(P.xz*5.+P.yy*4.))*(.85+.3*nz(P.xz*23.+P.yy*19.));gl=.02;ao=mix(.5,1.,smoothstep(0.,.8,P.y));}
else if(m==12.){em=vec3f(1.,.74,.44)*6.;al=vec3f(.3);}
else if(m==13.){al*=.8+.4*nz(o.xy*9.+o.zz*7.);gl=.32;}
else if(m==14.){al*=.85+.25*nz(o.xz*2.+o.yy*3.);al=mix(al,vec3f(.13,.11,.08),smoothstep(1.,.3,o.y)*.55);al*=1.+.25*step(.8,nz(o.xz*17.+o.yy*13.))*fd(.02,px);gl=.14;}
else if(m==15.){al*=(.8+.25*nz(o.xz*6.+o.yy*4.))*(.88+.12*sin(o.z*9.+o.x*2.));if(bk){al*=.22;ao=.4;}gl=.04;}
else if(m==40.){if(nz(o.xz*41.)>.64){discard;}al=mix(vec3f(.16,.18,.09),vec3f(.2,.16,.1),step(.5,nz(o.xz*2.3)))*(.75+.4*nz(o.xz*11.));gl=.02;}
else if(m==16.){let pl=fract(o.y*7.4+o.x*.0);al*=(.75+.35*nz(vec2f(o.x*1.5+o.z*1.5,o.y*30.)))*(1.-.35*ln(pl-.5,.47,px*7.4));gl=.06;}
else if(m==17.){al*=.85+.2*nz(o.xz*1.3+o.yy);al=mix(al,vec3f(.25,.12,.06),smoothstep(.6,.85,nz(vec2f(o.z*.8,o.y*3.)))*.35);gl=.25;
if(i.t.z>.5&&nz(o.xz*1.6+o.yy*1.9+i.t.y*40.)>.6){discard;}}
else if(m==18.){al*=.85+.2*nz(o.xy*12.);gl=.1;}
else if(m==19.){al=vec3f(.03);gl=.1;}
else if(m==20.){al=vec3f(.02,.025,.03);gl=1.;sk=.15;}
else if(m==21.){al=vec3f(.2);em=vec3f(1.,.95,.82)*10.*(1.-i.t.z);}
else if(m==32.){al*=(.8+.25*nz(o.xz*3.+o.yy*2.))*(.85+.15*sin((o.x+o.z)*40.));al=mix(al,vec3f(.3,.15,.07),smoothstep(.55,.8,nz(o.xz*1.7+o.yy*2.))*.4);gl=.3;met=.5;}
else if(m==35.){em=vec3f(4.,.15,.05)*step(fract(g.cam.w*.8),.5);al=vec3f(.2,.02,.02);}
else if(m==43.){al*=.85+.2*nz(o.xz*3.+o.yy*5.);al*=1.-.4*step(.6,fract(o.y*8.))*step(abs(N.y),.5)*fd(.04,px);gl=.3;}
// ── 소품 ──
else if(m==22.||m==44.){kin=1.; // 객실 내장: 누빔 · 창·문 구멍
let ax=abs(o.x);
if(m==22.){if(o.x>.3&&o.z>3.55&&o.z<4.95&&o.y>.78&&o.y<2.64){discard;}
if(ax>.6&&o.y>1.9&&o.y<2.4&&o.z>-2.3&&o.z<5.6){let zc=round((o.z-.25)/1.08)*1.08+.25;let dd=length(vec2f(o.z-zc,o.y-2.15));if(dd<.195&&zc<5.5&&!(o.x>0.&&zc>3.3&&zc<5.1)){discard;}al*=1.-.5*ln(dd-.21,.012,px);}
let q=vec2f(o.z*3.2,(o.y+ax*.6)*3.2);let d2=abs(fract(q.x+q.y)-.5)+abs(fract(q.x-q.y)-.5);al*=.82+.25*smoothstep(.0,.5,d2);al*=1.-.3*ln(d2-1.,.03,px*3.)*fd(.02,px);}
else{if(o.z>5.4&&abs(o.x)<.4&&o.y<2.6){discard;}}
gl=.05;}
else if(m==23.){kin=1.;al*=.85+.25*sin(o.z*105.)*fd(.008,px);gl=.35;}
else if(m==24.){kin=1.;al*=(.85+.2*nz(o.xz*20.+o.yy*9.));if(o.y>1.4){al*=1.-.4*step(.5,fract(o.z*1.6));}gl=.05;}
else if(m==25.){kin=1.;gl=.3;}
else if(m==26.){kin=1.;em=vec3f(1.,.84,.6)*3.;al=vec3f(.3);}
else if(m==36.){kin=1.;let q=fract(o.xy*vec2f(12.,9.));em=vec3f(.25,.8,.35)*step(length(q-.5),.18)*step(.55,hash21(floor(o.xy*vec2f(12.,9.))))*.8;gl=.4;}
else if(m==34.){gl=.45;}
else if(m==27.){let cell=abs(fract(o.x/.8)-.5);al*=(.85+.2*nz(o.xz*4.))*(1.-.35*ln(cell-.5,.02,px));let tr=max(dot(-N,g.sun.xyz),0.);em+=al*g.sunCol.rgb*tr*.25;gl=.1;}
else if(m==28.){al=vec3f(.05,.05,.04);}
else if(m==29.){al*=.85+.2*nz(o.xy*40.);gl=.12;}
else if(m==30.){let on=select(step(fract(g.cam.w),.25),step(fract(g.cam.w*4.),.5),i.t.w>1.5)*step(.5,i.t.w);em=vec3f(5.,.15,.05)*on*3.;al=vec3f(.15,.01,.01);}
else if(m==31.){let a=atan2(o.y,o.x);al*=.8+.25*sin(o.z*i.t.w*180.+a*2.);gl=.05;}
// 잔해: 그을음 · 불씨 (인스턴스 t.z 그을음, t.x 불씨)
if(i.t.z>0.){let n=nz(P.xz*3.+P.yy*2.)*.7+nz(P.xz*11.+P.yy*7.)*.3;al=mix(al,vec3f(.035,.032,.03)*(.6+.8*n),i.t.z*.96);gl=mix(gl,.05,i.t.z);met*=1.-i.t.z;
em+=vec3f(1.,.32,.06)*i.t.x*smoothstep(.62,.85,n)*(1.+.6*sin(g.cam.w*7.+n*30.))*2.5;}
if(m==1.||m==2.||m==7.||m==8.||m==13.||m==14.||m==16.||m==17.||m==6.){ao*=mix(.6,1.,smoothstep(0.,.9,P.y-select(0.,12.5,P.y>12.45&&P.x>-16.&&P.x<38.&&P.z>-15.&&P.z<76.)));}
let Ls=g.sun.xyz;let nl=max(dot(N,Ls),0.);let nv=max(dot(N,E),0.);
let sv=shadowAt(P,N)*mix(.35,1.,cloudVis(P))*sunk*(1.-g.wind.w);
let R=reflect(-E,N);let spw=10.+250.*gl*gl;let am=ambAt(N);let tint=mix(vec3f(1.),al*2.5,met);
var c:vec3f;
if(kin>.5){c=al*((am*.6+vec3f(.06,.055,.05))*ao+pointLights(P,N));}
else{c=al*(g.sunCol.rgb*nl*sv+mix(am,vec3f(dot(am,vec3f(.3,.4,.3))),.55)*2.1*ao+pointLights(P,N));// 저녁: 하늘빛을 넉넉히 (긴 그림자 속도 읽히게)
c+=g.sunCol.rgb*sv*pow(max(dot(N,normalize(Ls+E)),0.),spw)*gl*(spw+8.)*.03*min(nl*8.,1.)*tint*sk;}
c=mix(c,skyBase(vec3f(R.x,abs(R.y),R.z))*ao*.8*tint*(1.-kin*.85),gl*(.04+.96*pow(1.-nv,5.))*.7*mix(1.,.6,met));
return vec4f(fogAt(c+em,P),1.);
}
// ── 반투명: 연기 기둥 (ruins 와 같은 상태 없는 퍼프) ──
struct PU{p:array<vec4f,8>,q:array<vec4f,8>}; // p: 바닥 xyz, 높이 / q: 폭, 개수, 주기(s), 불빛
@group(1)@binding(1)var<uniform>pu:PU;
struct PV{@builtin(position)p:vec4f,@location(0)uv:vec2f,@location(1)w:vec3f,@location(2)@interpolate(flat)b:vec4f,@location(3)r:vec3f,@location(4)up:vec3f};
@vertex fn vp(@builtin(vertex_index)vi:u32,@builtin(instance_index)ii:u32)->PV{
let k=ii/256u;let j=f32(ii%256u);let P=pu.p[k];let Q=pu.q[k];
let h=hash33(vec3f(j,f32(k),5.3));let ph=fract(j/Q.y+g.cam.w/Q.z+h.x*.3/Q.y);
let y=P.w*pow(ph,.7);let wd=Q.x*(.25+1.3*pow(ph,.8));
let c=P.xyz+vec3f(y*.3*ph+(h.y-.5)*wd*.8,y,(h.z-.5)*wd*.6+y*.15*ph);
let sz=Q.x*(.45+1.1*pow(ph,.7))*(.8+.4*h.y);
let f=normalize(g.cam.xyz-c);let r=normalize(cross(vec3f(0.,1.,0.),f));let up=cross(f,r);
let q0=vec2f(f32(vi&1u),f32((vi>>1u)&1u))*2.-1.;let a=h.z*6.28+g.cam.w*.03*(h.x-.5);let q=vec2f(q0.x*cos(a)-q0.y*sin(a),q0.x*sin(a)+q0.y*cos(a));
let w=c+(r*q.x+up*q.y)*sz;
let al=smoothstep(0.,.05,ph)*(1.-smoothstep(.45,1.,ph));
return PV(g.viewProj*vec4f(w,1.),q0,w,vec4f(al,ph,h.x,Q.w),r,up);
}
@fragment fn fp(v:PV)->@location(0)vec4f{
let d=length(v.uv);if(d>1.){discard;}
let n=fbm(v.uv*1.6+v.b.z*17.,4);
let a=smoothstep(1.,.25,d+(n-.5)*.8)*v.b.x*.85;if(a<.004){discard;}
let Nn=normalize(v.r*v.uv.x+v.up*v.uv.y+normalize(g.cam.xyz-v.w)*sqrt(max(1.-d*d,0.)));
let shade=mix(.035,.16,smoothstep(.0,.8,v.b.y))*(.7+.5*n);
var c=vec3f(shade)*(ambAt(Nn)*1.6+g.sunCol.rgb*(.25+.75*max(dot(Nn,g.sun.xyz),0.))*.55);
let fl=smoothstep(v.b.w,v.b.w*.2,v.b.y)*step(.001,v.b.w);c=mix(c,vec3f(1.,.34,.07)*(1.+n*1.5)*(4.-3.*v.b.y/max(v.b.w,.01)),fl);
return vec4f(fogAt(c,v.w)*a,a);
}`;
  /* ── GPU ── */
 let mod,bgl,bg,vb,xb,ib,db,ub,pb,ms,pipe,pipeS,pipeP,DY=new Float32Array(20),built=0;
 const UB=new Float32Array(68),PB=new Float32Array(64);
 const AMB=[[-760,0,240,230,45,36,60,0],[620,0,-380,190,40,32,55,0]];// 먼 도시 연기 2
 const SPART={};// 종류별 동적 부품 bat
 const KB={};// 소품 bat
 const mkp=(vs,fs,o)=>G.dev.createRenderPipeline({
  layout: G.layout(bgl),vertex: { module: mod,entryPoint: vs,buffers: [
   { arrayStride: 40,attributes: [[0,0,'x3'],[1,12,'x3'],[2,24,'x3'],[3,36,'']].map(([l,o,f])=>({ shaderLocation: l,offset: o,format: 'float32'+f })) },
   { arrayStride: 80,stepMode: 'instance',attributes: [4,5,6,7,8].map((l,i)=>({ shaderLocation: l,offset: i*16,format: 'float32x4' })) }] },
  fragment: fs?{ module: mod,entryPoint: fs,targets: [{ format: G.HDR }] }:undefined,primitive: { cullMode: 'none' },...o });
 const pre={ color: { srcFactor: 'one',dstFactor: 'one-minus-src-alpha' },alpha: { srcFactor: 'one',dstFactor: 'one-minus-src-alpha' } };
 const kitOn=()=>kit.cabin.on||kit.chutes.some(c=>c.on)||kit.charges.some(c=>c.on)||kit.ropes.some(c=>c.on);
 const run=(p,pl,sh)=>{
  if (!vb||!pl) return;
  const on=GR().on,lo=!G.Q.level; let cur=null,set=0;
  for (const b of B) {
   if (b.fl&16) { if (!b.vis) continue; } else if (!on) continue;
   if (sh&&!(b.fl&1)||lo&&b.fl&4||!lo&&b.fl&32) continue;
   if (!set) { p.setPipeline(pl); p.setBindGroup(1,bg); p.setVertexBuffer(0,vb); p.setIndexBuffer(xb,'uint32'); set=1; }
   const dy=b.fl&2,vbI=dy?db:ib; if (vbI!==cur) { p.setVertexBuffer(1,vbI); cur=vbI; }
   p.drawIndexed(b.n,dy?b.c:lo&&b.fl&8?b.c>>1:b.c,b.i0,0,dy?b.f2:b.f);
  }
 };
 const GR=()=>G.grounds;
 // 동적 인스턴스 (할당 없이 DY 에 바로)
 const TRS=(o,p,yaw,pitch=0,roll=0,sx=1,sy=1,sz=1)=>{
  const cy=cos(yaw),sy0=sin(yaw),cp=cos(pitch),sp0=sin(pitch),cr=cos(roll),sr=sin(roll),D=DY;
  D[o]=(cr*cy-sr*sp0*sy0)*sx; D[o+1]=sr*cp*sx; D[o+2]=(-cr*sy0-sr*sp0*cy)*sx; D[o+3]=0;
  D[o+4]=(-sr*cy-cr*sp0*sy0)*sy; D[o+5]=cr*cp*sy; D[o+6]=(sr*sy0-cr*sp0*cy)*sy; D[o+7]=0;
  D[o+8]=cp*sy0*sz; D[o+9]=sp0*sz; D[o+10]=cp*cy*sz; D[o+11]=0; D[o+12]=p[0]; D[o+13]=p[1]; D[o+14]=p[2]; D[o+15]=1;
 };
 const T3=[0,0,0];
 const at=(s,lx,ly,lz)=>{ const c=cos(s.yaw),n=sin(s.yaw); T3[0]=s.p[0]+lx*c+lz*n; T3[1]=s.p[1]+ly; T3[2]=s.p[2]-lx*n+lz*c; return T3; };
 const slot=(b,j)=>(b.f2+j)*20;
 const put=(b,j,heat,burn,w)=>{ const o=slot(b,j); DY[o+16]=heat; DY[o+18]=burn; DY[o+19]=w; return o; };
 const hide=(b,j)=>{ const o=slot(b,j); DY.fill(0,o,o+16); };
 const writeDyn=()=>{
  const t=G.time;
  if (GR().on) for (let k=0; k<NS; k++) {
   const s=ST[k],st=S.st[k],j=TI[k],P=SPART[s.type],dead=st.dead,age=dead?t-st.t:0;
   const w=dead?sm(0,s.type==='tower'?1.4:.3,age):0,burn=dead?min(1,age/.3):0,heat=dead&&age<90?exp(-age/22)*(age<60?1:0):0,a=st.aim;
   switch (s.type) {
    case 'aa': {
     TRS(put(P[0],j,heat,burn,0),at(s,0,-.12*w,0),s.yaw,0,.05*w);
     TRS(put(P[1],j,heat,burn,0),at(s,0,-.12*w,0),a[0],0,.04*w);
     T3[0]=s.p[0]; T3[1]=s.p[1]+1.45-.15*w; T3[2]=s.p[2]; TRS(put(P[2],j,heat,burn,0),T3,a[0],a[1]*(1-w)-.3*w,.06*w);
     break; }
    case 'tower': {
     TRS(put(P[0],j,heat,burn,0),at(s,0,-1*w,0),s.yaw,-.44*w,.05*w);
     const f=dead?sm(.25,1.5,age):0,h=11.8*cos(.44*w)-1*w,dz=11.8*sin(.44*w);
     const p=at(s,0,L(h,.25,f*f),L(dz,dz+3.4,f)); TRS(put(P[1],j,heat*.6,burn,0),[p[0],p[1],p[2]],s.yaw+.4*f,-.44*w-.9*f,.5*f);
     break; }
    case 'truck': TRS(put(P[0],j,heat,burn,0),at(s,0,-.22*w,0),s.yaw,0,.04*w); dead?hide(P[1],j):TRS(put(P[1],j,0,0,0),s.p,s.yaw); break;
    case 'apc': {
     TRS(put(P[0],j,heat,burn,0),at(s,0,-.15*w,0),s.yaw,.03*w,-.03*w);
     const p=at(s,.9*w,2.15-.55*w,1.2+.5*w); TRS(put(P[1],j,heat,burn,0),[p[0],p[1],p[2]],s.yaw+.7*w,.45*w,.9*w);
     break; }
    case 'fuel': TRS(put(P[0],j,heat,burn,0),at(s,0,-.12*w,0),s.yaw,0,.03*w); break;
    case 'ammo': if (dead) { hide(P[0],j); hide(P[2],j); TRS(put(P[1],j,heat,burn,0),s.p,s.yaw); } else { TRS(put(P[0],j,0,0,0),s.p,s.yaw); TRS(put(P[2],j,0,0,0),s.p,s.yaw); hide(P[1],j); } break;
    case 'nest': {
     TRS(put(P[0],j,heat,burn,0),s.p,s.yaw,0,0,1+.15*w,1-.5*w,1+.15*w);
     const p=at(s,.3*w,-.5*w,.3*w); TRS(put(P[1],j,heat,burn,0),[p[0],p[1],p[2]],s.yaw+.5*w,.35*w,1.3*w);
     break; }
   }
  }
  // 소품
  const vis=(b,list,f)=>{ let any=0; list.forEach((it,j)=>{ if (it.on&&f(it,j)) any=1; else hide(b,j); }); b.vis=any; };
  vis(KB.cabin,[kit.cabin],(it)=>{ if (!it.M||it.M.length<16) return 0; const o=put(KB.cabin,0,0,0,0); DY.set(it.M,o); return 1; });
  vis(KB.chute,kit.chutes,(it,j)=>{ if (!it.M||it.M.length<16) return 0; const o=put(KB.chute,j,0,0,cl(+it.open||0,0,1)); DY.set(it.M,o); return 1; });
  vis(KB.charge,kit.charges,(it,j)=>{ if (!it.M||it.M.length<16) return 0; const o=put(KB.charge,j,0,0,+it.blink||0); DY.set(it.M,o); return 1; });
  vis(KB.rope,kit.ropes,(it,j)=>{
   const a=it.a,b=it.b; if (!a||!b) return 0; const z=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...z); if (l<1e-3) return 0;
   const zn=[z[0]/l,z[1]/l,z[2]/l],xx=V3.norm(V3.cross(zn,abs(zn[1])>.9?[1,0,0]:[0,1,0])),yy=V3.cross(zn,xx),o=put(KB.rope,j,0,0,l);
   DY.set([...xx,0,...yy,0,...z,0,a[0],a[1],a[2],1],o); return 1;
  });
 };
 // 가로등 점광 · 불 · 연기
 const LN=[[0,1e9],[0,1e9]];
 G.register('grounds',{
  init() {
   const dev=G.dev,U=GPUBufferUsage,S2=GPUShaderStage,buf=(a,usage)=>{ const b=dev.createBuffer({ size: max(16,a.byteLength),usage: usage|U.COPY_DST }); dev.queue.writeBuffer(b,0,a); return b; };
   try {
    build();
    const D=(fn,ty,fl=1)=>bat(fn,TC[ty],fl|2);
    SPART.aa=[D(aaBase(0),'aa'),D(aaTur,'aa'),D(aaGun,'aa')];
    SPART.tower=[D(towerBody,'tower'),D(towerRoof,'tower')];
    SPART.truck=[D(truckBody(0),'truck'),D(truckCanvas,'truck')];
    SPART.apc=[D(apcHull(0),'apc'),D(apcTur,'apc')];
    SPART.fuel=[D(fuelBody,'fuel')];
    SPART.ammo=[D(crates,'ammo'),D(cratesScat,'ammo'),D(ammoNet,'ammo')];
    SPART.nest=[D(nestBags(0),'nest'),D(nestMG,'nest')];
    KB.cabin=bat(cabin,1,2|16); KB.chute=bat(chute,6,1|2|16); KB.charge=bat(charge,2,2|16); KB.rope=bat(rope,4,2|16);
    let k=0; for (const b of B) if (b.fl&2) { b.f2=k; k+=b.c; }
    DY=new Float32Array(max(1,k)*20); for (let i=0; i<k; i++) DY[i*20+17]=rnd();
    built=1;
   } catch (e) { G.err('grounds build '+(e.stack||e)); }
   vb=buf(new Float32Array(V),U.VERTEX); xb=buf(new Uint32Array(X),U.INDEX); ib=buf(new Float32Array(IN),U.VERTEX); V=X=IN=0;
   db=buf(DY,U.VERTEX); ub=buf(UB,U.UNIFORM); pb=buf(PB,U.UNIFORM);
   bgl=dev.createBindGroupLayout({ entries: [{ binding: 0,visibility: S2.VERTEX|S2.FRAGMENT,buffer: {} },{ binding: 1,visibility: S2.VERTEX,buffer: {} }] });
   bg=dev.createBindGroup({ layout: bgl,entries: [{ binding: 0,resource: { buffer: ub } },{ binding: 1,resource: { buffer: pb } }] });
   mod=G.shader(WGSL,'grounds');
   pipeS=mkp('vsS',null,{ depthStencil: { format: G.DEPTH,depthWriteEnabled: true,depthCompare: 'less',depthBias: 2,depthBiasSlopeScale: 2 } });
  },
  onQuality({ msaa: n }) {
   if (n==ms||!mod) return; ms=n;
   pipe=mkp('vs','fs',{ multisample: { count: n },depthStencil: { format: G.DEPTH,depthWriteEnabled: true,depthCompare: 'greater' } });
   pipeP=G.dev.createRenderPipeline({ layout: G.layout(bgl),vertex: { module: mod,entryPoint: 'vp' },fragment: { module: mod,entryPoint: 'fp',targets: [{ format: G.HDR,blend: pre }] },
    depthStencil: { format: G.DEPTH,depthWriteEnabled: false,depthCompare: 'greater' },multisample: { count: n },primitive: { topology: 'triangle-strip',cullMode: 'none' } });
  },
  update(dt) {
   if (!GR().on) return;
   try {
    const t=G.time,lv=G.Q.level;
    // 대공포 선회 (aaAim 이 3 초 없으면 천천히 하늘을 훑음)
    for (let k=0; k<NS; k++) {
     const s=ST[k],st=S.st[k]; if (s.type!=='aa'||st.dead) continue;
     const d=DES[k],idle=t-d.t>3,ty=idle?s.yaw+.9*sin(t*.21+k*1.7):d.y,tp=idle?.55+.2*sin(t*.33+k):d.p;
     st.aim[0]+=cl(wrapA(ty-st.aim[0]),-1.2*dt,1.2*dt); st.aim[1]+=cl(tp-st.aim[1],-.8*dt,.8*dt);
    }
    if (G.fx) {
     // 손상 (체력 50% 미만): 연기 퍼프
     for (let k=0; k<NS; k++) { const st=S.st[k]; if (st.dead||st.hp>ST[k].hp*.5) continue; if ((smk[k]-=dt)<=0) { smk[k]=.4; const c=ST[k].c; G.fx.burst('smoke',[c[0]+(rnd()-.5)*2,c[1]+.5,c[2]+(rnd()-.5)*2],{ size: .3+rnd()*.15,vel: [.4,1.4,.2] }); } }
     // 불타는 잔해 (최근 3 개) · 탄약 2차 폭발
     fires=fires.filter(f=>f[1]>t);
     silentLights(()=>{
      for (const [k,end] of fires) { const s=ST[k],c=s.c,big=s.type==='fuel'?1.6:s.type==='apc'||s.type==='truck'?1:.6; G.fx.trail([c[0],s.p[1]+.8,c[2]],[0,1,0],'fire',dt*.22*big*min(1,(end-t)/4)); }
      pops=pops.filter(q=>q[1]>t);
      for (const q of pops) if (rnd()<dt*5) { const c=ST[q[0]].c; G.fx.burst('flash',[c[0]+(rnd()-.5)*5,c[1]+rnd()*2,c[2]+(rnd()-.5)*4],{ size: .25+rnd()*.2 }); if (rnd()<.5) try { G.sfx&&G.sfx.play('boomf',{ pos: c,gain: .35 }); } catch (e) {} }
     });
     for (const [k,end] of fires) { const c=ST[k].c; G.addLight([c[0],c[1]+1.5,c[2]],[1,.45,.15],(4+2*sin(t*13+k)+sin(t*29))*min(1,(end-t)/4),min(24,8+ST[k].r*2),max(dt,1/120)*1.5); }
    }
    // 가로등 2 개 (카메라가 낮을 때만)
    const cp=G.cam.pos;
    if (cp[1]<20) { LN[0][1]=LN[1][1]=1e9; for (let i=0; i<LAMPS.length; i++) { const d=hypot(LAMPS[i][0]-cp[0],LAMPS[i][1]-cp[2]); if (d<LN[0][1]) { LN[1][0]=LN[0][0]; LN[1][1]=LN[0][1]; LN[0][0]=i; LN[0][1]=d; } else if (d<LN[1][1]) { LN[1][0]=i; LN[1][1]=d; } }
     for (const [i,d] of LN) if (d<60) G.addLight([LAMPS[i][0],4.75,LAMPS[i][1]],[1,.72,.42],2.2,18,max(dt,1/120)*1.5); }
    // 연기 기둥: 파괴 구조물 (최근 6) + 먼 도시 2
    PB.fill(0); let n=0;
    const putP=(q,f)=>{ PB.set(q.slice(0,4),n*4); PB.set([q[4],min(64,[q[5]*.45,q[5]*.7,q[5]][lv]|0),q[6],f],32+n*4); n++; };
    for (const a of AMB) putP(a,0);
    for (const [k,t0] of plumes) { const s=ST[k],q=PLM[s.type],age=t-t0,f=fires.find(z=>z[0]===k); putP([s.p[0],s.p[1]+.5,s.p[2],q[0]*min(1,.3+age/8),q[1],56,q[0]/9,0],f?q[2]:0); }
    for (const [k,st] of S.st.entries()) { const s=ST[k],age=t-st.t; UB.set([s.p[0],s.p[2],s.r*1.05,st.dead?min(1,age/.5):0],8+k*4); UB[56+k]=st.dead&&age<60?exp(-age/20):0; }
   } catch (e) { G.err('[grounds] '+(e.stack||e)); }
  },
  prepare() {
   if (!ub||!built) return;
   const on=GR().on; if (!on&&!kitOn()) { for (const b of B) if (b.fl&16) b.vis=0; return; }
   try {
    UB[0]=G.time; UB[1]=G.Q.level; const h=K.roof.hole; UB[4]=h[0]; UB[5]=h[1]; UB[6]=h[2]; UB[7]=S.hole?1:0;
    if (!on) for (let k=0; k<NS; k++) UB[8+k*4+2]=0;
    writeDyn();
    const q=G.dev.queue; q.writeBuffer(db,0,DY); q.writeBuffer(ub,0,UB); on&&q.writeBuffer(pb,0,PB);
   } catch (e) { G.err('[grounds] prepare '+(e.stack||e)); }
  },
  shadow(p) { run(p,pipeS,1); },
  opaque(p) { run(p,pipe,0); },
  transparent(p) {
   if (!GR().on||!pipeP) return;
   p.setPipeline(pipeP); p.setBindGroup(1,bg);
   for (let k=0; k<8; k++) { const n=PB[33+k*4]|0; n>0&&p.draw(4,n,0,k*256); }
  }
 },'story');
}
