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
  bat(()=>{ surf(2,10,(u,v)=>{ const a=v*PI,k=sin(a); return [u-.5,.9*k**.4,-.4*cos(a)]; },[.04,.06,.03],11); for (const e of [-.5,.5]) surf(8,1,(u,v)=>{ const a=u*PI,k=sin(a); return [e,.9*k**.4*v,-.4*cos(a)*v]; },[.04,.06,.03],11); },HEDGE.map(h=>insM(trsS([(h[0]+h[2])/2,0,(h[1]+h[3])/2],h[0]==h[2]?PI/2:0,hypot(h[2]-h[0],h[3]-h[1]),1,1)))).hedge=1;// .hedge: E2 생울타리 glb (skw/hedge) 가 오면 숨김 (충돌 상자는 RB 그대로)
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
  /* ── 엔진 3 (Three.js r187): 옛 WGSL fs 를 TSL 로 (같은 색 · 잡음 · 무늬), 빛은 three PBR (해 · PMREM · 점광 · 그림자 · GTAO) ── */
 let DY=new Float32Array(20),built=0;
 const UB=new Float32Array(68),PB=new Float32Array(64);
 const AMB=[[-760,0,240,230,45,36,60,0],[620,0,-380,190,40,32,55,0]];// 먼 도시 연기 2
 const SPART={};// 종류별 동적 부품 bat
 const KB={};// 소품 bat
 const TH=typeof THREE3!=='undefined'?THREE3:null,NP=64,PINE='common/pine';// 엔진 3 (THREE3 없으면 CPU 만) · 연기 기둥 하나당 퍼프 칸 (옛 64) · 소나무 glb (A2)
 const R3={ ready: 0,root: null,kitG: null,stat: [],dyn: [],kit: [],plume: null,mats: null,noise: null,trees: null,pine: null,pineWant: 0 };// 엔진 3 객체 (init 에서 한 번 · 매 프레임 새로 만들지 않음)
 let U3=null;// TSL 유니폼
 const TXN={ grass: 'common/grass_c',conc: 'common/concrete_c',plas: 'common/plaster_c',asph: 'common/asphalt_c' },TXS={},KFILL=.9;// 타일 텍스처 (P04 공용) · 옛 하늘빛 채움 세기
 const kit3=()=>{ // 재질 3 종: 바깥 (InstancedMesh · 칸 iext) · 소품 (Mesh · 물체별 ext, 낙하산 펼침 · 깃발 물결) · 연기 기둥
  const S3=TH.TSL,{ Fn,If,float,vec2,vec3,vec4,uniform,uniformArray,attribute,varying,mix,select,max,min,abs,fract,floor,sin,cos,exp,pow,sqrt,length,normalize,dot,cross,step,fwidth,atan,round,sign,dFdx,dFdy,expression,texture,positionWorld,positionGeometry,normalViewGeometry,normalWorldGeometry,positionViewDirection,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,transformNormalToView }=S3;
  const GU=G.U||{},TL=G.tsl||null,UT=GU.time||uniform(0),ULV=GU.level||uniform(1),USD=GU.sunDir||uniform(new TH.Vector3(0,1,0)),USC=GU.sunCol||uniform(new TH.Vector3(1,1,1));
  const U=U3={ st: uniformArray(ST.map(()=>new TH.Vector4()),'vec4'),ht: uniformArray(ST.map(()=>0),'float'),h: uniform(new TH.Vector4()),
   pp: uniformArray(Array.from({ length: 8 },()=>new TH.Vector4()),'vec4'),pq: uniformArray(Array.from({ length: 8 },()=>new TH.Vector4()),'vec4') };// 구조물 (x,z,반경,파괴) · 불씨 · 지붕 구멍 (x,z,r,켬) · 연기 기둥 8 (바닥 xyz 높이 / 폭 개수 주기 불빛)
  const nzd=new Uint8Array(65536),r7=G.rng(7); for (let i=0; i<262144; i++) { const v=r7()*256; if (!(i&3)) nzd[i>>2]=v; }// 옛 core.js noiseTex 와 같은 백색 잡음 (G.rng(7) 의 R 채널, 256² 반복 · 선형)
  const nt=R3.noise=new TH.DataTexture(nzd,256,256,TH.RedFormat,TH.UnsignedByteType); nt.wrapS=nt.wrapT=TH.RepeatWrapping; nt.magFilter=nt.minFilter=TH.LinearFilter; nt.generateMipmaps=false; nt.colorSpace=TH.NoColorSpace; nt.name='grounds.noise'; nt.needsUpdate=true;
  const NT=texture(nt),nz=p=>NT.sample(p.mul(.0039)).level(0).x;// 옛 nz(p)
  const C=v=>typeof v==='number'?float(v):v,M=(a,b,t)=>mix(C(a),C(b),C(t));
  const ph=new TH.DataTexture(new Uint8Array([188,188,188,255]),1,1); ph.colorSpace=TH.SRGBColorSpace; ph.name='grounds.tex0'; ph.needsUpdate=true;// 타일 텍스처 자리 (회색 · 평균 .5) → 자산이 오면 .value 만 바꿈 (다시 컴파일 없음)
  for (const k in TXN) { TXS[k]={ n: texture(ph),m: uniform(new TH.Vector3(.5,.5,.5)) }; }
  const fade=P=>ss(220,40,length(P.sub(cameraPosition)));// 타일 무늬는 가까이만 (멀면 반복이 보임)
  const det=(k,uv,w,P)=>mix(vec3(1),TXS[k].n.sample(uv).rgb.div(TXS[k].m),fade(P).mul(w));// 세부 무늬 = 텍스처 / 평균 (옛 색은 그대로)
  const ss=(a,b,x)=>{ const t=(typeof a==='number'&&typeof b==='number'?C(x).sub(a).mul(1/(b-a)):C(x).sub(a).div(C(b).sub(a))).clamp(0,1); return t.mul(t).mul(t.mul(-2).add(3)); };// smoothstep (e0 > e1 도 옛 WGSL 처럼)
  const fd=(s,px)=>float(s*.35).div(px).sub(.5).clamp(0,1),ln=(x,w,px)=>{ const t=abs(x).sub(w).div(px).clamp(0,1); return float(1).sub(t.mul(t).mul(t.mul(-2).add(3))); };
  const jt=(q,w,px)=>{ const f=float(.5).sub(abs(fract(q).sub(.5))); return ln(min(f.x,f.y),w,px); };
  const h21=p=>{ const q=fract(p.mul(vec2(123.34,456.21))),r=q.add(dot(q,q.add(45.32))); return fract(r.x.mul(r.y)); };
  const h33=p=>{ const q=fract(p.mul(vec3(.1031,.103,.0973))),r=q.add(dot(q,q.yxz.add(33.33))); return fract(r.xxy.add(r.yxx).mul(r.zyx)); };
  const vn=p=>{ const i=floor(p),f=fract(p),u=f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(h21(i),h21(i.add(vec2(1,0))),u.x),mix(h21(i.add(vec2(0,1))),h21(i.add(vec2(1,1))),u.x),u.y); };
  const fbm4=p0=>{ let p=p0,a=.5,s=float(0); for (let i=0; i<4; i++) { s=s.add(vn(p).mul(a)); p=vec2(p.x.mul(1.6).sub(p.y.mul(1.2)),p.x.mul(1.2).add(p.y.mul(1.6))); a*=.5; } return s; };
  const ambAt=TL?TL.ambAt:N=>vec3(.35,.38,.42).mul(N.y.mul(.35).add(.65)),fogAt=TL?TL.fogAt:(c)=>c;// sky3 공용 TSL (없으면 대신)
  const rough=gl=>float(1).sub(pow(gl.clamp(0,1),.6).mul(.94)).clamp(.05,1);// 옛 광택 (Blinn 10+250·gl²) → GGX 거칠기
  const NF=select(dot(normalViewGeometry,positionViewDirection).lessThan(0),normalViewGeometry.negate(),normalViewGeometry);// 옛 셰이더처럼 법선은 늘 카메라 쪽 (양면)
  const mA=attribute('mat','float'),mR=round(varying(mA,'vGrMat')),cA=varying(attribute('color','vec3'),'vGrCol');
  const lampPool=P=>{ const k=round(float(-26).sub(P.z).div(11)).clamp(0,11),z=float(-26).sub(k.mul(11)),d=min(length(vec2(P.x,P.z.sub(z))),length(vec2(P.x.sub(22),P.z.sub(z)))); return exp(d.mul(d).mul(-.045)); };
  const lum=v=>dot(v,vec3(.2126,.7152,.0722));
  const jd=(q,s)=>{ const f=float(.5).sub(abs(fract(q).sub(.5))).mul(s); return min(f.x,f.y); };// 가장 가까운 판 이음까지 (m)
  const groove=(q,s,w,dep,px)=>{ const f=fract(q).sub(.5),t=float(.5).sub(abs(f)).mul(s).div(w).clamp(0,1),d=t.mul(float(1).sub(t)).mul(6*dep/w).mul(fd(w*4,px)); return vec2(sign(f.x).negate().mul(d.x),sign(f.y).negate().mul(d.y)); };// 이음 홈 (모서리 둥글림 w · 깊이 dep) → 해석적 높이 기울기 (dh/dx, dh/dz)
  const tilt=(id,k)=>vec2(h21(id.add(3.1)).sub(.5),h21(id.add(8.7)).sub(.5)).mul(k);// 판마다 살짝 기욺 (가라앉음)
  const kerb=(e,lo,hi,w,hgt)=>ss(lo,lo+w,e).mul(ss(hi,hi-w,e)).mul(hgt);// 경계석 단면 높이 (e = 가장자리까지)
  const kerbD=(e,lo,hi,w,hgt)=>{ const t0=e.sub(lo).div(w).clamp(0,1),t1=float(hi).sub(e).div(w).clamp(0,1); return t0.mul(float(1).sub(t0)).mul(6*hgt/w).sub(t1.mul(float(1).sub(t1)).mul(6*hgt/w)); };// d(높이)/de (둥근 모서리 두 개)
  const groundC=(P,px,c,gl,hb,ga,ao,E)=>{ // 땅 알베도 + 광택 (옛 ground()) + 미세 기복: hb = 높이 (m, 화면 미분 → 법선) · ga = 해석적 기울기 (이음 홈 · 판 기욺 · 경계석)
   const x=P.x,z=P.z,a=nz(P.xz.mul(.05)).toVar('grNa'),b=nz(P.xz.mul(.37)).mul(.6).add(nz(P.xz.mul(1.7)).mul(.4)).toVar('grNb'),fq=fade(P).toVar('grFq');
   If(x.greaterThan(-89.4).and(x.lessThan(111.4)).and(z.greaterThan(-149.4)).and(z.lessThan(99.4)),()=>{
    const q=P.xz.div(3),id=floor(q),n2=nz(P.xz.mul(2.3).add(id.mul(7))).toVar('grN2'),st=ss(.6,.8,nz(P.xz.mul(.11).add(13))).mul(n2.mul(.6).add(.4));// 얼룩 (기름 · 물 자국)
    const gr=ss(.16,.01,jd(q,3)).mul(n2.mul(.7).add(.3));// 이음에 낀 때
    c.assign(vec3(.33,.325,.31).mul(h21(id).mul(.24).add(.84)).mul(b.mul(.2).add(.86).add(a.mul(.08)))); c.assign(mix(c,c.mul(vec3(.74,.73,.7)),st.mul(.7))); c.mulAssign(float(1).sub(gr.mul(.28)));
    c.mulAssign(float(1).sub(jt(q,.006,px.div(3)).mul(fd(.05,px)).mul(.55))); const dc=det('conc',P.xz.div(2.6),.6,P).toVar('grDc'); c.mulAssign(dc);
    gl.assign(mix(float(.1),float(.22),st).mul(h21(id.add(5)).mul(.5).add(.75)).mul(float(1).sub(gr.mul(.7))));
    hb.assign(lum(dc).sub(1).mul(.002).add(b.mul(.01)).mul(fq)); ga.assign(groove(q,3,.012,.007,px).add(tilt(id,.012)));
    const eB=max(float(1).sub(x),x.sub(21)); If(z.lessThan(-22).and(eB.greaterThan(0)).and(eB.lessThan(.08)),()=>{ const k=ss(.07,0,eB); ao.mulAssign(float(1).sub(k.mul(.55))); c.mulAssign(float(1).sub(k.mul(.3))); });// 대로 경계석 그늘 줄
    If(x.greaterThan(1).and(x.lessThan(21)).and(z.lessThan(-22)),()=>{ // 대로: 붉은 화강암 (어긋난 판, 버너 마감 결정 · 판마다 광택 다름 · 가운데 발길에 닳아 매끈)
     const r=floor(z.div(1.25)),q2=vec2(x.sub(1).div(2.5).add(fract(r.mul(.5))),z.div(1.25)),i2=floor(q2).add(7),sp=nz(P.xz.mul(41).add(i2.mul(3))),fs=fd(.05,px);
     const g2=ss(.1,.008,jd(q2,vec2(2.5,1.25))).mul(n2.mul(.7).add(.3));
     c.assign(vec3(.2,.125,.095).mul(h21(i2).mul(.3).add(.8)).mul(b.mul(.25).add(.85))); c.mulAssign(mix(float(1),sp.mul(.55).add(.72),fs)); c.mulAssign(float(1).sub(g2.mul(.3)));
     c.mulAssign(float(1).sub(jt(q2,.008,px.div(1.25)).mul(fd(.04,px)).mul(.55)));
     gl.assign(h21(i2.add(2)).mul(.16).add(.12).add(ss(6,1,abs(x.sub(11))).mul(.1)).mul(float(1).sub(g2.mul(.7))).mul(mix(float(1),sp.mul(.6).add(.7),fs)));
     hb.assign(sp.sub(.5).mul(.0012).mul(fs).add(b.mul(.003)).mul(fq)); ga.assign(groove(q2,vec2(2.5,1.25),.008,.006,px).add(tilt(i2,.008)));
     const e=min(x.sub(1),float(21).sub(x)).toVar('grEb'),se=select(x.lessThan(11),float(1),float(-1));
     If(e.lessThan(.6),()=>{ // 경계석 (화강암 연회색 · 1 m 마다 이음 · 둥근 두 모서리 · 아래 그늘)
      const qk=vec2(e.div(.6),z),kj=float(.5).sub(abs(fract(z).sub(.5)));
      c.assign(vec3(.42,.41,.39).mul(b.mul(.2).add(.85)).mul(dc).mul(h21(vec2(floor(z),se)).mul(.14).add(.9))); c.mulAssign(float(1).sub(ln(kj,.004,px).mul(fd(.04,px)).mul(.5)));
      gl.assign(.1); hb.assign(lum(dc).sub(1).mul(.002).mul(fq)); ga.assign(vec2(se.mul(kerbD(e,0,.6,.035,.03)),sign(fract(z).sub(.5)).negate().mul(ss(.012,0,kj).mul(.6)).mul(fd(.05,px))));
      c.mulAssign(float(1).sub(ss(.035,0,e).mul(.25))); });
     If(e.greaterThan(.6).and(e.lessThan(.68)),()=>{ const k=ss(.68,.6,e); ao.mulAssign(float(1).sub(k.mul(.5))); c.mulAssign(float(1).sub(k.mul(.28))); });// 경계석 옆 그늘 줄
    });
    If(x.greaterThan(1).and(x.lessThan(21)).and(z.greaterThanEqual(-22)),()=>{ // 정면 광장: 밝은 갈아 낸 돌 (광택 · 판마다 기욺 · 발길 흐림)
     const q3=P.xz.div(1.5),i3=floor(q3),g3=ss(.08,.006,jd(q3,1.5)).mul(n2.mul(.7).add(.3));
     c.assign(vec3(.44,.42,.39).mul(h21(i3).mul(.16).add(.88)).mul(b.mul(.15).add(.9))); c.mulAssign(float(1).sub(jt(q3,.005,px.div(1.5)).mul(fd(.04,px)).mul(.45))); c.mulAssign(float(1).sub(g3.mul(.22))); c.mulAssign(dc);
     gl.assign(h21(i3.add(4)).mul(.2).add(.38).sub(ss(.55,.75,nz(P.xz.mul(.3).add(21))).mul(.18)).mul(float(1).sub(g3.mul(.6))));
     hb.assign(lum(dc).sub(1).mul(.0015).add(b.mul(.006)).mul(fq)); ga.assign(groove(q3,1.5,.006,.004,px).add(tilt(i3,.006))); });
    for (const [x0,x1,z0,z1] of LAWN) If(x.greaterThan(x0).and(x.lessThan(x1)).and(z.greaterThan(z0)).and(z.lessThan(z1)),()=>{ // 잔디밭 (깎은 줄 · 보는 방향에 따라 밝기가 바뀜 · 누런 반점 · 이끼 · 가장자리 축축)
     const ex0=x.sub(x0),ex1=float(x1).sub(x),ez0=z.sub(z0),ez1=float(z1).sub(z),exm=min(ex0,ex1).toVar(),ezm=min(ez0,ez1).toVar(),e=min(exm,ezm).toVar();
     const ge=select(exm.lessThan(ezm),vec2(select(ex0.lessThan(ex1),float(1),float(-1)),0),vec2(0,select(ez0.lessThan(ez1),float(1),float(-1)))).toVar();// de/d(x,z)
     If(e.lessThan(.45),()=>{ // 경계석 (콘크리트 · 1 m 이음 · 둥근 모서리)
      const al=select(exm.lessThan(ezm),z,x),kj=float(.5).sub(abs(fract(al).sub(.5)));
      c.assign(vec3(.4,.39,.37).mul(b.mul(.2).add(.85)).mul(dc).mul(h21(vec2(floor(al),x0)).mul(.14).add(.9))); c.mulAssign(float(1).sub(ln(kj,.004,px).mul(fd(.04,px)).mul(.5)));
      c.mulAssign(float(1).sub(ss(.035,0,e).mul(.25))); gl.assign(.1); hb.assign(lum(dc).sub(1).mul(.002).mul(fq)); ga.assign(ge.mul(kerbD(e,0,.45,.03,.03)));
     }).Else(()=>{
      const el=e.sub(.45),band=fract(x.sub(x0).add(sin(z.mul(.045).add(x0)).mul(.25)).add(a.sub(.5).mul(.3)).div(8)),sw=ss(.47,.53,band).mul(ss(1,.94,band)).add(ss(.06,0,band)).clamp(0,1),dir=sw.mul(2).sub(1);// 깎은 줄 (4 m, 반대 방향 · 가장자리 살짝 흐림)
      const Ev=normalize(E.xz.add(vec2(1e-4,0))),sh=dot(Ev,vec2(0,dir)),nv=E.y.clamp(0,1);// 풀잎이 보는 쪽으로 누우면 어둡고 반대면 밝음
      const n3=nz(P.xz.mul(.07).add(31)).mul(.7).add(nz(P.xz.mul(.19).add(9)).mul(.3)),n4=nz(P.xz.mul(3.1).add(17));
      const gg=mix(vec3(.065,.09,.032),vec3(.12,.135,.05),b).mul(a.mul(.5).add(.75)).toVar();
      gg.assign(mix(gg,vec3(.13,.13,.06),ss(.5,.8,n3).mul(.4))); gg.assign(mix(gg,vec3(.05,.072,.03),ss(.55,.8,b).mul(.3)));// 누렇게 바랜 넓은 자리 · 짙고 무성한 자리 (몇 m 크기, 부드럽게)
      gg.mulAssign(n4.mul(.22).add(.89)); gg.mulAssign(sh.mul(.32).mul(float(1).sub(nv.mul(.4))).add(sw.mul(.06)).add(.97)); gg.mulAssign(pow(float(1).sub(nv),3).mul(.25).add(1));// 줄 (보는 방향) · 스치듯 보면 잎 옆면이 밝게
      const dg=det('grass',P.xz.div(2.2),.6,P); gg.mulAssign(dg);
      const wet=ss(.95,0,el.add(n4.sub(.5).mul(.5))).clamp(0,1);// 경계석 옆: 축축하고 짙음 (그늘 · 물 고임)
      gg.mulAssign(float(1).sub(wet.mul(.4))); gg.mulAssign(float(1).sub(ss(.06,0,el).mul(.45)));
      c.assign(gg); gl.assign(mix(float(.03),float(.14),wet)); ao.mulAssign(float(1).sub(ss(.07,0,el).mul(.6)));
      hb.assign(lum(dg).sub(1).mul(.003).add(n4.mul(.004)).add(b.mul(.03)).mul(fq)); ga.assign(vec2(0,dir.mul(.012)).add(ge.mul(ss(.06,0,el).mul(-.4)).mul(fd(.1,px))));// 풀잎 누운 쪽 · 경계석 아래로 처진 잔디 가장자리
     });
    });
    const dw=min(min(x.add(89.4),float(111.4).sub(x)),min(z.add(149.4),float(99.4).sub(z))); c.mulAssign(M(.55,1,ss(0,2.5,dw)));
    const qx=max(max(float(-16).sub(x),x.sub(38)),0),qz=max(max(float(-15).sub(z),z.sub(76)),0); c.mulAssign(M(.5,1,ss(0,2.6,length(vec2(qx,qz)))));
    If(x.greaterThan(-16).and(x.lessThan(38)).and(z.greaterThan(-15)).and(z.lessThan(76)),()=>{ c.assign(vec3(.012,.011,.01)); gl.assign(0); hb.assign(0); ga.assign(vec2(0)); });
   }).Else(()=>{ // 담장 밖: 순환 도로 (아스팔트) · 거친 풀밭
    const dx=max(max(float(-89.4).sub(x),x.sub(111.4)),0),dz=max(max(float(-149.4).sub(z),z.sub(99.4)),0),dd=max(dx,dz);
    c.assign(mix(vec3(.07,.072,.05),vec3(.11,.1,.08),b).mul(a.mul(.5).add(.7)));
    const road=min(step(dd,14).add(step(abs(x.sub(11)),10).mul(step(z,-149))),1),da=det('asph',P.xz.div(4),.8,P);
    c.assign(mix(c,vec3(.075,.075,.075).mul(b.mul(.3).add(.8)).mul(da),road)); gl.assign(M(.03,.12,road).mul(b.mul(.6).add(.7)));
    c.assign(mix(c,vec3(.4,.38,.3),ln(dd.sub(7),.08,px).mul(step(fract(x.add(z).div(9)),.5)).mul(step(dd,14)).mul(.7)));
    c.assign(mix(c,c.mul(.6),ss(1,0,dd)));
    hb.assign(mix(b.mul(.05),lum(da).sub(1).mul(.0015),road).mul(fq));
   });
  };
  const bagPat=(c,px)=>{ const row=floor(c.y.div(.25)),q=vec2(c.x.div(.55).add(row.mul(.5)),c.y.div(.25)),f=float(.5).sub(abs(fract(q).sub(.5))); return ln(min(f.x.mul(.55),f.y.mul(.25)),.015,px).mul(fd(.03,px)); };
  const vars=k=>({ al: vec3(.5).toVar(k+'Al'),gl: float(.05).toVar(k+'Gl'),ao: float(1).toVar(k+'Ao'),em: vec3(0).toVar(k+'Em'),met: float(0).toVar(k+'Mt'),nv: vec3(0,0,1).toVar(k+'Nv'),nvN: k+'Nv' });// nv = 땅의 기복 법선 (뷰 공간)// 재질 출력 (색 Fn 에서 씀 → 다른 칸이 읽음)
  const col=(V,t,k)=>Fn(()=>{ // 옛 fs (m 0~44) · t = 인스턴스 [불씨, 난수, 그을음, w]
   const P=positionWorld,o=positionGeometry,m=mR,px=length(fwidth(P)).add(1e-4).toVar(k+'Px'),E=normalize(cameraPosition.sub(P)),N0=normalize(normalWorldGeometry),bk=dot(N0,E).lessThan(0),N=select(bk,N0.negate(),N0).toVar(k+'N');
   const al=vec3(cA).toVar(k+'A0'),gl=float(.05).toVar(k+'G0'),em=vec3(0).toVar(k+'E0'),ao=float(1).toVar(k+'O0'),met=float(0).toVar(k+'M0'),kin=float(0).toVar(k+'K0'),hb=float(0).toVar(k+'Hb'),ga=vec2(0).toVar(k+'Ga');
   const hz=select(abs(N.x).greaterThan(abs(N.z)),P.z,P.x);
   If(m.lessThan(.5),()=>{ groundC(P,px,al,gl,hb,ga,ao,E); em.addAssign(al.mul(vec3(1,.6,.28)).mul(1.3).mul(lampPool(P)));
    ST.forEach((s,i)=>{ if (inFoot(s.p[0],s.p[2])) return; const S4=U.st.element(i),d=length(P.xz.sub(S4.xy)),rr=d.div(S4.z.mul(1.5)).add(nz(P.xz.mul(1.3).add(i*7)).sub(.5).mul(.5)),on=step(.001,S4.z),dead=step(1e-6,S4.w).mul(on);
     al.mulAssign(float(1).sub(ss(1,.25,rr).mul(S4.w).mul(.85).mul(dead))); em.addAssign(vec3(1,.3,.05).mul(ss(.6,.2,rr)).mul(step(.86,nz(P.xz.mul(9)))).mul(U.ht.element(i)).mul(.6).mul(dead));
     ao.mulAssign(float(1).sub(ss(S4.z.mul(1.1),S4.z.mul(.35),d).mul(.35).mul(on.sub(dead)))); });
   }).ElseIf(m.equal(1).or(m.equal(33)).or(m.equal(37)).or(m.equal(39)).or(m.equal(41)).or(m.equal(42)),()=>{ // 석회암 마름돌: 켜 0.6 · 블록 1.2 (어긋남) · 빗물 자국 · 아래 흙때
    const r=floor(P.y.div(.6)),q=vec2(hz.div(1.2).add(fract(r.mul(.5))),P.y.div(.6));
    al.assign(vec3(.6,.56,.48).mul(nz(q.mul(1.7)).mul(.1).add(.88).add(h21(floor(q)).mul(.07))).mul(nz(P.xz.mul(.9).add(P.yy.mul(.3))).mul(.12).add(.92)));
    If(abs(N.y).lessThan(.7).and(m.notEqual(33)),()=>{ al.mulAssign(float(1).sub(jt(q,.012,px.div(.6)).mul(fd(.05,px)).mul(.3))); });
    al.mulAssign(float(1).sub(ss(.5,.85,nz(vec2(hz.mul(1.7),P.y.mul(.07)))).mul(ss(13,4,P.y)).mul(.16))); al.mulAssign(M(.72,1,ss(0,1.6,P.y))); al.mulAssign(det('plas',vec2(hz,P.y).div(1.7),.5,P)); gl.assign(.1);
    If(m.equal(33),()=>{ const a=atan(o.z,o.x),f=sin(a.mul(16)); al.mulAssign(f.mul(.07).add(.93)); al.mulAssign(float(1).sub(ln(fract(P.y.div(1.7)).sub(.5),.004,px.div(1.7)).mul(fd(.05,px)).mul(.3))); });
    If(m.equal(37).and(P.y.lessThan(12.08)).and(P.y.greaterThan(11.86)).and(N.y.lessThan(.5)),()=>{ al.mulAssign(float(1).sub(step(.55,fract(hz.div(.42))).mul(fd(.04,px)).mul(.5))); });// 처마 이빨
    If(m.equal(39).and(abs(N.y).lessThan(.5)).and(P.y.greaterThan(12.62)).and(P.y.lessThan(13.12)),()=>{ const f=abs(fract(hz.div(1.5)).sub(.5)),k2=step(f,.4); al.mulAssign(float(1).sub(k2.mul(.22))); ao.mulAssign(float(1).sub(k2.mul(step(abs(P.y.sub(12.87)),.2)).mul(.25))); });// 난간 판
    If(m.equal(41).and(N.y.lessThan(-.5)),()=>{ const f=abs(fract(P.xz.div(vec2(2.5,1.75))).sub(.5)),cf=step(f.x,.38).mul(step(f.y,.36)); al.mulAssign(float(1).sub(cf.mul(.35))); ao.mulAssign(float(1).sub(cf.mul(.35))); });// 주랑 격자 천장
    If(m.equal(42).and(abs(N.y).lessThan(.5)),()=>{ const f=abs(fract(vec2(hz.div(4.33),P.y.sub(12.5).div(3.6))).sub(.5)); al.mulAssign(float(1).sub(step(f.x,.34).mul(step(f.y,.3)).mul(.12))); });// 다락 벽판
   }).ElseIf(m.equal(2),()=>{ al.assign(vec3(.16,.15,.145).mul(mix(float(.5),h21(floor(P.xz.mul(30).add(P.yy.mul(30)))),fd(.03,px)).mul(.45).add(.75)).mul(nz(P.xz.mul(2).add(P.yy)).mul(.2).add(.85))); gl.assign(.4);
   }).ElseIf(m.equal(3),()=>{ // 창: 안쪽 불빛 (약 40%) · 어두운 유리
    const uv=vec2(o.x.sub(cA.x).div(2).add(.5),o.y.sub(cA.y).div(cA.z.sub(cA.y))),id=h21(vec2(t.y.mul(91.7).add(round(cA.x.mul(4)).mul(3.1)),round(cA.y.mul(2)).mul(1.7).add(round(cA.z.mul(2)).mul(.37))));
    al.assign(vec3(.012,.014,.02)); gl.assign(1);
    If(id.greaterThan(.6),()=>{ const cur=ss(.06,.24,uv.x).mul(ss(.94,.76,uv.x)),dx=uv.x.sub(.5),dy=uv.y.sub(.9),hot=exp(dx.mul(dx).mul(7).add(dy.mul(dy).mul(14)).negate());
     em.assign(mix(vec3(1,.45,.16),vec3(1,.66,.34),uv.y).mul(h21(vec2(id.mul(13),1)).mul(.6).add(.5)).mul(cur.mul(.5).add(.2).add(hot.mul(.8))).mul(.9)); gl.assign(.7); });
   }).ElseIf(m.equal(4),()=>{ al.assign(vec3(.17,.105,.05).mul(nz(o.xy.mul(7).add(o.zz.mul(5))).mul(.35).add(.8))); gl.assign(.55); met.assign(1);
   }).ElseIf(m.equal(38),()=>{ // 청동 문짝: 두 짝 · 판넬 3 단
    const uv=vec2(o.x.sub(cA.x).div(cA.y).add(.5),o.y.div(cA.z)),lx=fract(uv.x.mul(2)),ly=fract(uv.y.mul(3));
    al.assign(vec3(.15,.095,.045).mul(nz(o.xy.mul(9)).mul(.3).add(.8))); gl.assign(.5); met.assign(1);
    const pn=step(.12,lx).mul(step(lx,.88)).mul(step(.1,ly)).mul(step(ly,.9)); al.mulAssign(float(1).sub(float(1).sub(pn).mul(.3))); al.mulAssign(float(1).sub(ln(uv.x.sub(.5),.004,px.div(cA.y)).mul(.6)));
   }).ElseIf(m.equal(5),()=>{ // 지붕 방수층: 이음 · 먼지 · 물웅덩이 · 폭파 구멍 테두리
    const q=P.xz; al.assign(vec3(.15,.142,.13).mul(nz(q.mul(.9)).mul(.24).add(.82).add(nz(q.mul(4)).mul(.12))));
    al.mulAssign(float(1).sub(ln(fract(q.x.add(.5)).sub(.5),.012,px).mul(fd(.05,px)).mul(.3)));
    al.assign(mix(al,vec3(.21,.2,.18),ss(.55,.8,nz(q.mul(.27))).mul(.35))); al.mulAssign(det('asph',q.div(2.2),.6,P));
    const pd=ss(.62,.72,nz(q.mul(.31).add(7)).mul(.6).add(nz(q.mul(.83).add(2)).mul(.4))).mul(ss(.45,.6,nz(q.mul(.09).add(3)))); al.mulAssign(float(1).sub(pd.mul(.18))); gl.assign(M(.08,.85,pd));
    If(U.h.w.greaterThan(.5),()=>{ const d=length(q.sub(U.h.xy)),rr=U.h.z.mul(nz(q.mul(5)).mul(2).sub(1).mul(.18).add(1)),rim=float(1).sub(ss(0,.35,d.sub(rr)));
     al.assign(mix(al,vec3(.018,.016,.014),max(rim,ss(3.6,rr,d).mul(nz(vec2(atan(q.y.sub(U.h.y),q.x.sub(U.h.x)).mul(6),d)).mul(.5).add(.5)))));
     em.addAssign(vec3(1,.34,.07).mul(rim).mul(rim).mul(step(.78,nz(q.mul(31)))).mul(1.6)); gl.mulAssign(float(1).sub(rim)); });
    ST.forEach((s,i)=>{ if (!inFoot(s.p[0],s.p[2])) return; const S4=U.st.element(i),d=length(P.xz.sub(S4.xy)),on=step(.001,S4.z),dead=step(1e-6,S4.w).mul(on);
     al.mulAssign(float(1).sub(ss(S4.z.mul(1.4),S4.z.mul(.3),d.add(nz(P.xz.mul(1.3)).sub(.5).mul(1.5))).mul(S4.w).mul(.85).mul(dead))); ao.mulAssign(float(1).sub(ss(S4.z.mul(1.1),S4.z.mul(.35),d).mul(.35).mul(on.sub(dead)))); });
   }).ElseIf(m.equal(6),()=>{ al.assign(vec3(.33,.31,.23).mul(h21(floor(vec2(cA.x.div(.55).add(floor(cA.y.div(.25)).mul(.5)),cA.y.div(.25)))).mul(.3).add(.75)).mul(nz(o.xz.mul(5).add(o.yy.mul(7))).mul(.3).add(.82))); al.mulAssign(float(1).sub(bagPat(cA,px).mul(.45))); gl.assign(.04);
   }).ElseIf(m.equal(7),()=>{ al.mulAssign(nz(P.xz.mul(2).add(P.yy.mul(1.3))).mul(.3).add(.78).add(nz(P.xz.mul(9).add(P.yy.mul(7))).mul(.08))); al.mulAssign(float(1).sub(ss(.55,.85,nz(vec2(P.x.add(P.z),P.y.mul(.2)).mul(.8))).mul(.25))); al.mulAssign(det('conc',vec2(P.x.add(P.z),P.y).div(1.4),.6,P)); gl.assign(.08);
   }).ElseIf(m.equal(8),()=>{ const q=vec2(hz,P.y); al.assign(vec3(.5,.46,.42).mul(nz(q.mul(1.3)).mul(.2).add(.84).add(nz(q.mul(7)).mul(.06)))); al.mulAssign(M(.65,1,ss(0,1.4,P.y.sub(select(P.y.greaterThan(12.4),float(12.5),float(0)))))); al.mulAssign(float(1).sub(ss(.55,.85,nz(vec2(hz.mul(1.3),P.y.mul(.1)))).mul(.2))); al.mulAssign(det('plas',vec2(hz,P.y).div(2),.6,P)); gl.assign(.06);
   }).ElseIf(m.equal(9),()=>{ al.assign(cA.mul(nz(o.xz.mul(9).add(o.yy.mul(7))).mul(.6).add(.65)).mul(nz(o.xz.mul(31).add(o.yy.mul(23))).mul(.3).add(.8))); gl.assign(.03); ao.assign(cA.y.div(.055).mul(.45).add(.55));
   }).ElseIf(m.equal(10),()=>{ // 먼 아파트: 창 격자 · 드문 불빛
    const q=vec2(P.x.add(P.z),P.y),w=fract(vec2(q.x.div(3),q.y.div(2.8))),wi=step(.2,w.x).mul(step(w.x,.8)).mul(step(.3,w.y)).mul(step(w.y,.85)),c2=floor(vec2(q.x.div(3),q.y.div(2.8))),up=step(.5,N.y);
    al.assign(mix(vec3(.075,.075,.085).mul(nz(c2.mul(.3).add(t.w.mul(9))).mul(.3).add(.8)),vec3(.04),up));
    const lit=step(.8,h21(c2.add(t.w.mul(17)))).mul(wi).mul(float(1).sub(up)); em.assign(vec3(1,.68,.36).mul(lit).mul(h21(c2.mul(3.1)).mul(.8).add(.6)).mul(select(ULV.lessThan(.5),float(.3),float(1)))); al.assign(mix(al,vec3(.03),wi.mul(.7)));
   }).ElseIf(m.equal(11),()=>{ al.assign(vec3(.03,.048,.022).mul(nz(P.xz.mul(5).add(P.yy.mul(4))).mul(.8).add(.6)).mul(nz(P.xz.mul(23).add(P.yy.mul(19))).mul(.3).add(.85))); gl.assign(.02); ao.assign(M(.5,1,ss(0,.8,P.y)));
   }).ElseIf(m.equal(12),()=>{ em.assign(vec3(1,.74,.44).mul(6)); al.assign(vec3(.3));
   }).ElseIf(m.equal(13),()=>{ al.mulAssign(nz(o.xy.mul(9).add(o.zz.mul(7))).mul(.4).add(.8)); gl.assign(.32);
   }).ElseIf(m.equal(14),()=>{ al.mulAssign(nz(o.xz.mul(2).add(o.yy.mul(3))).mul(.25).add(.85)); al.assign(mix(al,vec3(.13,.11,.08),ss(1,.3,o.y).mul(.55))); al.mulAssign(step(.8,nz(o.xz.mul(17).add(o.yy.mul(13)))).mul(fd(.02,px)).mul(.25).add(1)); gl.assign(.14);
   }).ElseIf(m.equal(15),()=>{ al.mulAssign(nz(o.xz.mul(6).add(o.yy.mul(4))).mul(.25).add(.8).mul(sin(o.z.mul(9).add(o.x.mul(2))).mul(.12).add(.88))); If(bk,()=>{ al.mulAssign(.22); ao.assign(.4); }); gl.assign(.04);
   }).ElseIf(m.equal(40),()=>{ al.assign(mix(vec3(.16,.18,.09),vec3(.2,.16,.1),step(.5,nz(o.xz.mul(2.3)))).mul(nz(o.xz.mul(11)).mul(.4).add(.75))); gl.assign(.02);
   }).ElseIf(m.equal(16),()=>{ const pl=fract(o.y.mul(7.4)); al.mulAssign(nz(vec2(o.x.mul(1.5).add(o.z.mul(1.5)),o.y.mul(30))).mul(.35).add(.75).mul(float(1).sub(ln(pl.sub(.5),.47,px.mul(7.4)).mul(.35)))); gl.assign(.06);
   }).ElseIf(m.equal(17),()=>{ al.mulAssign(nz(o.xz.mul(1.3).add(o.yy)).mul(.2).add(.85)); al.assign(mix(al,vec3(.25,.12,.06),ss(.6,.85,nz(vec2(o.z.mul(.8),o.y.mul(3)))).mul(.35))); gl.assign(.25);
   }).ElseIf(m.equal(18),()=>{ al.mulAssign(nz(o.xy.mul(12)).mul(.2).add(.85)); gl.assign(.1);
   }).ElseIf(m.equal(19),()=>{ al.assign(vec3(.03)); gl.assign(.1);
   }).ElseIf(m.equal(20),()=>{ al.assign(vec3(.02,.025,.03)); gl.assign(1);
   }).ElseIf(m.equal(21),()=>{ al.assign(vec3(.2)); em.assign(vec3(1,.95,.82).mul(float(1).sub(t.z).mul(10)));
   }).ElseIf(m.equal(32),()=>{ al.mulAssign(nz(o.xz.mul(3).add(o.yy.mul(2))).mul(.25).add(.8).mul(sin(o.x.add(o.z).mul(40)).mul(.15).add(.85))); al.assign(mix(al,vec3(.3,.15,.07),ss(.55,.8,nz(o.xz.mul(1.7).add(o.yy.mul(2)))).mul(.4))); gl.assign(.3); met.assign(.5);
   }).ElseIf(m.equal(35),()=>{ em.assign(vec3(4,.15,.05).mul(step(fract(UT.mul(.8)),.5))); al.assign(vec3(.2,.02,.02));
   }).ElseIf(m.equal(43),()=>{ al.mulAssign(nz(o.xz.mul(3).add(o.yy.mul(5))).mul(.2).add(.85)); al.mulAssign(float(1).sub(step(.6,fract(o.y.mul(8))).mul(step(abs(N.y),.5)).mul(fd(.04,px)).mul(.4))); gl.assign(.3);
   }).ElseIf(m.equal(22).or(m.equal(44)),()=>{ kin.assign(1); // 객실 내장: 누빔 (창·문 구멍은 maskNode)
    If(m.equal(22),()=>{ const ax=abs(o.x);
     If(ax.greaterThan(.6).and(o.y.greaterThan(1.9)).and(o.y.lessThan(2.4)).and(o.z.greaterThan(-2.3)).and(o.z.lessThan(5.6)),()=>{ const zc=round(o.z.sub(.25).div(1.08)).mul(1.08).add(.25),dd=length(vec2(o.z.sub(zc),o.y.sub(2.15))); al.mulAssign(float(1).sub(ln(dd.sub(.21),.012,px).mul(.5))); });
     const q=vec2(o.z.mul(3.2),o.y.add(ax.mul(.6)).mul(3.2)),d2=abs(fract(q.x.add(q.y)).sub(.5)).add(abs(fract(q.x.sub(q.y)).sub(.5))); al.mulAssign(ss(0,.5,d2).mul(.25).add(.82)); al.mulAssign(float(1).sub(ln(d2.sub(1),.03,px.mul(3)).mul(fd(.02,px)).mul(.3))); });
    gl.assign(.05);
   }).ElseIf(m.equal(23),()=>{ kin.assign(1); al.mulAssign(sin(o.z.mul(105)).mul(fd(.008,px)).mul(.25).add(.85)); gl.assign(.35);
   }).ElseIf(m.equal(24),()=>{ kin.assign(1); al.mulAssign(nz(o.xz.mul(20).add(o.yy.mul(9))).mul(.2).add(.85)); If(o.y.greaterThan(1.4),()=>{ al.mulAssign(float(1).sub(step(.5,fract(o.z.mul(1.6))).mul(.4))); }); gl.assign(.05);
   }).ElseIf(m.equal(25),()=>{ kin.assign(1); gl.assign(.3);
   }).ElseIf(m.equal(26),()=>{ kin.assign(1); em.assign(vec3(1,.84,.6).mul(3)); al.assign(vec3(.3));
   }).ElseIf(m.equal(36),()=>{ kin.assign(1); const q=fract(o.xy.mul(vec2(12,9))); em.assign(vec3(.25,.8,.35).mul(step(length(q.sub(.5)),.18)).mul(step(.55,h21(floor(o.xy.mul(vec2(12,9)))))).mul(.8)); gl.assign(.4);
   }).ElseIf(m.equal(34),()=>{ kin.assign(1); gl.assign(.45);
   }).ElseIf(m.equal(27),()=>{ const cell=abs(fract(o.x.div(.8)).sub(.5)); al.mulAssign(nz(o.xz.mul(4)).mul(.2).add(.85).mul(float(1).sub(ln(cell.sub(.5),.02,px).mul(.35)))); em.addAssign(al.mul(USC).mul(max(dot(N.negate(),USD),0)).mul(.25)); gl.assign(.1);// 천 비침 (뒤에서 해)
   }).ElseIf(m.equal(28),()=>{ al.assign(vec3(.05,.05,.04));
   }).ElseIf(m.equal(29),()=>{ al.mulAssign(nz(o.xy.mul(40)).mul(.2).add(.85)); gl.assign(.12);
   }).ElseIf(m.equal(30),()=>{ const on=select(t.w.greaterThan(1.5),step(fract(UT.mul(4)),.5),step(fract(UT),.25)).mul(step(.5,t.w)); em.assign(vec3(5,.15,.05).mul(on).mul(3)); al.assign(vec3(.15,.01,.01));
   }).ElseIf(m.equal(31),()=>{ const a=atan(o.y,o.x); al.mulAssign(sin(o.z.mul(t.w).mul(180).add(a.mul(2))).mul(.25).add(.8)); gl.assign(.05); });
   If(t.z.greaterThan(0),()=>{ // 잔해: 그을음 · 불씨 (인스턴스 t.z 그을음, t.x 불씨)
    const n=nz(P.xz.mul(3).add(P.yy.mul(2))).mul(.7).add(nz(P.xz.mul(11).add(P.yy.mul(7))).mul(.3));
    al.assign(mix(al,vec3(.035,.032,.03).mul(n.mul(.8).add(.6)),t.z.mul(.96))); gl.assign(mix(gl,float(.05),t.z)); met.mulAssign(float(1).sub(t.z));
    em.addAssign(vec3(1,.32,.06).mul(t.x).mul(ss(.62,.85,n)).mul(sin(UT.mul(7).add(n.mul(30))).mul(.6).add(1)).mul(2.5)); });
   If(m.equal(1).or(m.equal(2)).or(m.equal(7)).or(m.equal(8)).or(m.equal(13)).or(m.equal(14)).or(m.equal(16)).or(m.equal(17)).or(m.equal(6)),()=>{ // 지면 접지 AO
    const roof=P.y.greaterThan(12.45).and(P.x.greaterThan(-16)).and(P.x.lessThan(38)).and(P.z.greaterThan(-15)).and(P.z.lessThan(76)); ao.mulAssign(M(.6,1,ss(0,.9,P.y.sub(select(roof,float(12.5),float(0)))))); });
   { // 땅 미세 기복 → 법선: 해석적 기울기 ga + 높이 hb 의 화면 미분 (세계 xz 로 풀기, 비스듬하면 저절로 약해짐) · 미분은 맨 위 단계에서
    const dpx=dFdx(P),dpy=dFdy(P),dhx=dFdx(hb),dhy=dFdy(hb),dt=dpx.x.mul(dpy.z).sub(dpx.z.mul(dpy.x)),p2=px.mul(px);
    const gs=vec2(dpy.z.mul(dhx).sub(dpx.z.mul(dhy)),dpx.x.mul(dhy).sub(dpy.x.mul(dhx))).mul(dt.div(dt.mul(dt).add(p2.mul(p2).mul(.02)))).clamp(-1.5,1.5);
    If(m.lessThan(.5),()=>{ const g=ga.add(gs),Nw=normalize(N.div(max(N.y,.2)).sub(vec3(g.x,0,g.y))).toVar(); V.nv.assign(normalize(cameraViewMatrix.mul(vec4(Nw,0)).xyz)); N.assign(Nw); });
   }
   If(kin.greaterThan(.5),()=>{ ao.mulAssign(.6); }).Else(()=>{ const am=ambAt(N); em.addAssign(al.mul(mix(am,vec3(dot(am,vec3(.3,.4,.3))),.55)).mul(ao).mul(KFILL)); });// 옛 저녁 하늘빛 채움 (긴 그림자 속도 읽히게 · PMREM 위에 더함)// 객실 안: 하늘빛 줄임 (해는 동체 그림자가 막음)
   V.al.assign(al); V.gl.assign(gl); V.ao.assign(ao); V.em.assign(em); V.met.assign(met);
   return vec4(al,1);
  })();
  const mask=t=>{ // 버리는 화소 (본 패스 · 그림자 패스 같이): 지붕 폭파 구멍 · 탄 연료통 · 위장망 · 객실 창 · 문
   const P=positionWorld,o=positionGeometry,m=mR,ax=abs(o.x);
   const hole=m.equal(5).and(U.h.w.greaterThan(.5)).and(length(P.xz.sub(U.h.xy)).lessThan(U.h.z.mul(nz(P.xz.mul(5)).mul(2).sub(1).mul(.18).add(1))));
   const tank=m.equal(17).and(t.z.greaterThan(.5)).and(nz(o.xz.mul(1.6).add(o.yy.mul(1.9)).add(t.y.mul(40))).greaterThan(.6));
   const net=m.equal(40).and(nz(o.xz.mul(41)).greaterThan(.64));
   const zc=round(o.z.sub(.25).div(1.08)).mul(1.08).add(.25),dd=length(vec2(o.z.sub(zc),o.y.sub(2.15)));
   const win=ax.greaterThan(.6).and(o.y.greaterThan(1.9)).and(o.y.lessThan(2.4)).and(o.z.greaterThan(-2.3)).and(o.z.lessThan(5.6)).and(dd.lessThan(.195)).and(zc.lessThan(5.5)).and(o.x.greaterThan(0).and(zc.greaterThan(3.3)).and(zc.lessThan(5.1)).not());
   const door=o.x.greaterThan(.3).and(o.z.greaterThan(3.55)).and(o.z.lessThan(4.95)).and(o.y.greaterThan(.78)).and(o.y.lessThan(2.64));
   const cab=m.equal(22).and(door.or(win)),pit=m.equal(44).and(o.z.greaterThan(5.4)).and(ax.lessThan(.4)).and(o.y.lessThan(2.6));
   return hole.or(tank).or(net).or(cab).or(pit).not();
  };
  const flute=Fn(()=>{ const P=positionWorld,o=positionGeometry,E=normalize(cameraPosition.sub(P)),N0=normalize(normalWorldGeometry),N=select(dot(N0,E).lessThan(0),N0.negate(),N0),px=length(fwidth(P)).add(1e-4),a=atan(o.z,o.x),f=sin(a.mul(16));
   return normalize(cameraViewMatrix.mul(vec4(normalize(N.add(vec3(sin(a).negate(),0,cos(a)).mul(f).mul(.35).mul(fd(.02,px)))),0)).xyz); })();// 기둥 세로 홈 (m 33) 법선
  const pbr=(name,V,t,k)=>{ const mt=new TH.MeshStandardNodeMaterial({ roughness: .9,metalness: 0 }); mt.name=name; mt.side=TH.DoubleSide; mt.colorNode=col(V,t,k); mt.roughnessNode=rough(V.gl); mt.metalnessNode=V.met; mt.aoNode=V.ao; mt.emissiveNode=V.em;
   mt.normalNode=select(mR.lessThan(.5),expression(V.nvN,'vec3'),select(mR.equal(33),flute,NF)); mt.maskNode=mask(t); return mt; };// 땅 기복 법선: 색 단계의 변수를 이름으로 읽음 (법선은 따로 짓는 단계라 변수 노드를 넘기면 새 변수가 생김)
  const tI=varying(attribute('iext','vec4'),'vGrExt'),uExt=uniform(new TH.Vector4()).onObjectUpdate(({ object })=>object.userData.ext||ZV);
  const Vs=vars('grVs'),Vk=vars('grVk'),st=pbr('grounds',Vs,tI,'grS'),kt=pbr('grounds.kit',Vk,uExt,'grK');
  { // 소품: 낙하산 펼침 (m 27 덮개 · 28 줄) · 깃발 물결 (m 18) — 꼭짓점 단계 (그림자 패스도 같은 positionNode)
   const p=positionGeometry,m=round(mA),o=uExt.w,t=UT,a=attribute('color','vec3');
   const chuteP=q0=>{ const k=ss(.3,1,o),s=ss(.02,.3,o);
    const q=vec3(q0.x.mul(M(.2,1,k)),M(2.4,4.9,k).add(q0.y.sub(4.9).mul(M(.5,1,k))),q0.z.mul(M(.35,1,k))).add(vec3(0,.18,.12).mul(float(1).sub(k)).mul(sin(q0.x.mul(2.3).add(t.mul(14)).add(q0.z.mul(3)))));
    const bag=vec3(q0.x.mul(.05),M(.3,1.4,s).add(q0.z.add(1.45).mul(M(.15,1,s))).add(q0.y.sub(4.9).mul(.05)),float(-.25).add(q0.y.sub(4.9).mul(.2)).add(sin(t.mul(19).add(q0.x.mul(3))).mul(.06).mul(s)));
    return mix(bag,q,ss(.3,.42,o)); };
   const r=vec3(sign(a.x).mul(.22),0,0),tt=p.y.div(max(a.y,1e-4)).clamp(0,1),pl=p.add(mix(r,chuteP(a),tt)).sub(mix(r,a,tt));
   const fx=max(p.x,0),ph=fx.mul(2.1).sub(t.mul(5.3)),ph2=fx.mul(4.7).sub(t.mul(8.1)).add(p.y.mul(1.3)),pf=vec3(p.x,p.y.sub(fx.mul(fx).mul(.012)),p.z.add(fx.mul(sin(ph).mul(.16).add(sin(ph2).mul(.06)))));
   kt.positionNode=select(m.equal(27),chuteP(p),select(m.equal(28),pl,select(m.equal(18),pf,p)));
   const dzx=sin(ph).mul(.16).add(sin(ph2).mul(.06)).add(fx.mul(cos(ph).mul(.336).add(cos(ph2).mul(.282)))),fn=transformNormalToView(normalize(vec3(dzx.negate(),fx.mul(-.078).mul(cos(ph2)),1))),vF=varying(fn,'vGrFlag');
   kt.normalNode=select(mR.equal(18),select(dot(vF,positionViewDirection).lessThan(0),vF.negate(),vF).normalize(),select(mR.equal(33),flute,NF));// 소품에는 땅 (m 0) 이 없음
  }
  const premul=m=>{ m.blending=TH.CustomBlending; m.blendEquation=m.blendEquationAlpha=TH.AddEquation; m.blendSrc=m.blendSrcAlpha=TH.OneFactor; m.blendDst=m.blendDstAlpha=TH.OneMinusSrcAlphaFactor; m.premultipliedAlpha=false; m.transparent=true; m.depthWrite=false; m.fog=false; m.lights=false; m.side=TH.DoubleSide; };
  const plume=new TH.MeshBasicNodeMaterial(); plume.name='grounds.plume'; premul(plume);
  { const pk=attribute('pk','vec2'),k=pk.x.toInt(),j=pk.y,PP=U.pp.element(k),Q=U.pq.element(k),h=h33(vec3(j,pk.x,5.3)),ph=fract(j.div(max(Q.y,1)).add(UT.div(max(Q.z,.01))).add(h.x.mul(.3).div(max(Q.y,1))));
   const y=PP.w.mul(pow(ph,.7)),wd=Q.x.mul(pow(ph,.8).mul(1.3).add(.25)),c=PP.xyz.add(vec3(y.mul(.3).mul(ph).add(h.y.sub(.5).mul(wd).mul(.8)),y,h.z.sub(.5).mul(wd).mul(.6).add(y.mul(.15).mul(ph))));
   const sz=Q.x.mul(pow(ph,.7).mul(1.1).add(.45)).mul(h.y.mul(.4).add(.8)),f=normalize(cameraPosition.sub(c)),rr=normalize(cross(vec3(0,1,0),f)),up=cross(f,rr);
   const q0=positionGeometry.xy,an=h.z.mul(6.28).add(UT.mul(.03).mul(h.x.sub(.5))),q=vec2(q0.x.mul(cos(an)).sub(q0.y.mul(sin(an))),q0.x.mul(sin(an)).add(q0.y.mul(cos(an))));
   const live=j.lessThan(Q.y),w=c.add(rr.mul(q.x).add(up.mul(q.y)).mul(sz)),al=ss(0,.05,ph).mul(float(1).sub(ss(.45,1,ph)));
   plume.vertexNode=select(live,cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w,1)),vec4(0,0,2,1));// 상태 없는 퍼프 (인스턴스 번호 + 시간) · 남는 칸은 화면 밖
   const vU=varying(q0,'vGrPu'),vW=varying(w,'vGrPw'),vB=varying(vec4(al,ph,h.x,Q.w),'vGrPb'),vR=varying(rr,'vGrPr'),vUp=varying(up,'vGrPup');
   plume.outputNode=Fn(()=>{ const d=length(vU),n=fbm4(vU.mul(1.6).add(vB.z.mul(17))),a=ss(1,.25,d.add(n.sub(.5).mul(.8))).mul(vB.x).mul(.85).mul(step(d,1));
    const Nn=normalize(vR.mul(vU.x).add(vUp.mul(vU.y)).add(normalize(cameraPosition.sub(vW)).mul(sqrt(max(float(1).sub(d.mul(d)),0)))));
    const sh=M(.035,.16,ss(0,.8,vB.y)).mul(n.mul(.5).add(.7)),c0=vec3(sh).mul(ambAt(Nn).mul(1.6).add(USC.mul(max(dot(Nn,USD),0).mul(.75).add(.25)).mul(.55)));
    const fl=ss(vB.w,vB.w.mul(.2),vB.y).mul(step(.001,vB.w)),c=mix(c0,vec3(1,.34,.07).mul(n.mul(1.5).add(1)).mul(float(4).sub(vB.y.mul(3).div(max(vB.w,.01)))),fl);
    return vec4(fogAt(c,vW).mul(a),a); })(); }
  return { st,kt,plume };
 };
 const ZV=TH?new TH.Vector4():null;
 const mk3=()=>{ // 그리기 객체: 정적 배치 = InstancedMesh (같은 build() · rnd() 순서) · 구조물 부품 = 종류별 InstancedMesh (매 프레임 DY) · 소품 칸 = Mesh · 깃발 = Mesh (물결) · 연기 기둥 1
  const MT=R3.mats=kit3(),VF=new Float32Array(V),IB=new TH.InterleavedBuffer(VF,10);
  const A={ position: new TH.InterleavedBufferAttribute(IB,3,0),normal: new TH.InterleavedBufferAttribute(IB,3,3),color: new TH.InterleavedBufferAttribute(IB,3,6),mat: new TH.InterleavedBufferAttribute(IB,1,9) };
  const v3=new TH.Vector3(),has=(b,id)=>{ for (let i=b.i0; i<b.i0+b.n; i++) if (VF[X[i]*10+9]===id) return 1; return 0; };
  const geo=b=>{ let lo=1e9,hi=-1; for (let i=b.i0; i<b.i0+b.n; i++) { const v=X[i]; if (v<lo) lo=v; if (v>hi) hi=v; }
   const g=new TH.BufferGeometry(); for (const k in A) g.setAttribute(k,A[k]); g.setIndex(new TH.BufferAttribute(Uint32Array.from(X.slice(b.i0,b.i0+b.n)),1));
   const bx=new TH.Box3(),sp=new TH.Sphere(); for (let i=lo; i<=hi; i++) bx.expandByPoint(v3.fromArray(VF,i*10)); bx.getCenter(sp.center); let r=0; for (let i=lo; i<=hi; i++) r=max(r,sp.center.distanceToSquared(v3.fromArray(VF,i*10)));
   sp.radius=sqrt(r)+.01; g.boundingBox=bx; g.boundingSphere=sp; return g; };// 배치의 정점 범위로 경계 (공유 정점 버퍼 전체가 아님)
  const root=R3.root=new TH.Group(); root.name='grounds'; root.matrixAutoUpdate=false; root.visible=false;
  const kg=R3.kitG=new TH.Group(); kg.name='grounds.kit'; kg.matrixAutoUpdate=false;
  for (const b of B) {
   if (b.fl&16) { const g=geo(b); b.m3=[]; for (let j=0; j<b.c; j++) { const m=new TH.Mesh(g,MT.kt); m.name='grounds.kit#'+(b.f2+j); m.matrixAutoUpdate=false; m.frustumCulled=false; m.visible=false; m.castShadow=!!(b.fl&1)||b===KB.cabin; m.receiveShadow=true; m.userData.ext=new TH.Vector4(); m.userData.slot=b.f2+j; b.m3.push(m); kg.add(m); R3.kit.push(m); } continue; }// 객실은 그림자를 드리움 (안쪽은 동체 그림자 · 창으로만 해)
   const g=geo(b);
   if (!(b.fl&2)&&b.c===1&&has(b,18)) { const m=new TH.Mesh(g,MT.kt); m.name='grounds.flag'; m.matrixAutoUpdate=false; m.matrix.fromArray(IN,b.f*20); m.userData.ext=new TH.Vector4().fromArray(IN,b.f*20+16); m.castShadow=!!(b.fl&1); m.receiveShadow=true; b.m3=m; b.flag=1; root.add(m); R3.stat.push(b); continue; }
   const m=new TH.InstancedMesh(g,MT.st,b.c),ia=m.instanceMatrix.array,ex=new Float32Array(b.c*4),src=b.fl&2?DY:IN,o0=b.fl&2?b.f2:b.f;
   for (let k=0; k<b.c; k++) { const s=(o0+k)*20; for (let j=0; j<16; j++) ia[k*16+j]=src[s+j]; for (let j=0; j<4; j++) ex[k*4+j]=src[s+16+j]; }
   const ea=new TH.InstancedBufferAttribute(ex,4); g.setAttribute('iext',ea); m.castShadow=!!(b.fl&1); m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='grounds#'+B.indexOf(b); b.m3=m; b.ea=ea;
   if (b.fl&2) { m.frustumCulled=false; m.instanceMatrix.setUsage(TH.DynamicDrawUsage); ea.setUsage(TH.DynamicDrawUsage); R3.dyn.push(b); } else { m.computeBoundingSphere(); R3.stat.push(b); if (has(b,9)) R3.trees=b; }
   root.add(m);
  }
  for (const ty in SPART) { const ps=ST.filter(s=>s.type===ty),c=new TH.Vector3(); for (const s of ps) c.add(v3.set(s.p[0],s.p[1],s.p[2])); c.multiplyScalar(1/max(1,ps.length)); let r=0; for (const s of ps) r=max(r,c.distanceTo(v3.set(s.p[0],s.p[1],s.p[2])));
   for (const b of SPART[ty]) if (b.m3&&b.m3.isInstancedMesh) { b.m3.boundingSphere=new TH.Sphere(c.clone(),r+(ty==='tower'?16:9)); b.m3.frustumCulled=true; } }// 구조물 부품: 종류의 자리를 다 덮는 구 (무너져도 안) → 그림자 단계마다 잘라냄
  const pg=new TH.InstancedBufferGeometry(),n8=8,pk=new Float32Array(n8*NP*2); pg.setAttribute('position',new TH.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),3)); pg.setIndex([0,1,2,2,1,3]);
  for (let k=0; k<n8; k++) for (let j=0; j<NP; j++) { pk[(k*NP+j)*2]=k; pk[(k*NP+j)*2+1]=j; }
  pg.setAttribute('pk',new TH.InstancedBufferAttribute(pk,2)); pg.instanceCount=n8*NP;
  const pl=R3.plume=new TH.Mesh(pg,MT.plume); pl.name='grounds.plume'; pl.frustumCulled=false; pl.matrixAutoUpdate=false; pl.renderOrder=4; root.add(pl);
  G.scene.add(root,kg);
  G.warm(R3.stat.find(b=>!b.flag).m3); G.warm(R3.dyn[0].m3); G.warm(R3.kit[0]); G.warm(pl);// 재질 · 형상 변형 하나씩 (워밍업 zoo)
  R3.ready=1;
 };
 const mkPine=g=>{ // common/pine (A2): 종 a · b 의 lod0 (t ≥ 4) / lod1 → 절차 나무 배치와 같은 자리 · 방위 · 키 (절차 8.1 m × s ↔ 소나무 8.4 m)
  if (!g||!g.scene||!R3.ready||!R3.trees) return;
  const b=R3.trees,sc={},lods={ 0: [],1: [] },tmp=new TH.Matrix4(),S8=new TH.Matrix4();
  g.scene.updateMatrixWorld(true);
  for (const sp of ['a','b']) { const nd=g.nodes.get('pine_'+sp+'_lod0')||g.nodes.get('pine_'+sp+'_lod1'); const bb=nd?new TH.Box3().setFromObject(nd):null; sc[sp]=bb&&bb.max.y-bb.min.y>1?8.1/(bb.max.y-bb.min.y):8.1/8.4; }
  for (const sp of ['a','b']) for (const lv of [0,1]) { const nd=g.nodes.get('pine_'+sp+'_lod'+lv); if (!nd) continue; const inv=nd.matrixWorld.clone().invert();
   nd.traverse(x=>{ if (!x.isMesh||!x.geometry) return; const rel=new TH.Matrix4().multiplyMatrices(inv,x.matrixWorld),idx=[]; for (let k=0; k<b.c; k++) if ((k&1)===(sp==='b'?1:0)||!g.nodes.get('pine_b_lod'+lv)) idx.push(k); if (!idx.length) return;
    const im=new TH.InstancedMesh(x.geometry,x.material,idx.length); im.name='grounds.pine.'+sp+lv; im.matrixAutoUpdate=false; im.castShadow=true; im.receiveShadow=true;
    S8.makeScale(sc[sp],sc[sp],sc[sp]); idx.forEach((k,i)=>{ tmp.fromArray(IN0,(b.f+k)*20).multiply(S8).multiply(rel); im.setMatrixAt(i,tmp); }); im.computeBoundingSphere(); im.userData.n=idx.length; lods[lv].push(im); }); }
  if (!lods[0].length&&!lods[1].length) return;
  const grp=new TH.Group(); grp.name='grounds.pine'; grp.matrixAutoUpdate=false; for (const im of [...lods[0],...lods[1]]) grp.add(im); R3.root.add(grp);
  R3.pine={ grp,lods }; G.warm(grp); setLod();
 };
 const HEDGEN='skw/hedge';// E2 생울타리 모듈 (2 m)
 const mkHedge=g=>{ // E2 생울타리: HEDGE 구간마다 2 m 모듈을 늘어놓음 (구간 길이에 맞춰 x 배율 · 번갈아 뒤집음 — 난수 없음) · 몸통 (그림자) + 잎 카드 (잎 무늬 = 카드 UV 의 TSL · 알파 버림)
  if (!g||!g.scene||!R3.ready) return; const nd=g.nodes.get('hedge_a'); if (!nd) return;
  g.scene.updateMatrixWorld(true);
  const S3=TH.TSL,{ Fn,float,vec2,vec3,vec4,attribute,varying,mix,fract,dot,length,normalize,step,uv,Discard,positionWorld,positionGeometry,normalViewGeometry,normalWorldGeometry }=S3,tfl=S3.floor,tsin=S3.sin,tcos=S3.cos;// (Math sin · max · round 는 아래 배치 계산용)
  const ms=[],I=nd.matrixWorld.clone().invert(); nd.traverse(o=>{ if (o.isMesh&&o.geometry) ms.push(o); }); if (!ms.length) return;
  const IM=[]; let k=0;
  for (const h of HEDGE) { const dx=h[2]-h[0],dz=h[3]-h[1],L=hypot(dx,dz),n=max(1,round(L/2)),yaw=h[0]==h[2]?PI/2:0;
   for (let i=0; i<n; i++,k++) { const t=(i+.5)/n,f=(k*5+i*3)%7<3,m=trsS([h[0]+dx*t,0,h[1]+dz*t],yaw+(f?PI:0),L/n/2,1+.04*sin(k*2.3),1+.03*sin(k*1.7+1)); IM.push(m); } }
  const h21=p=>{ const q=fract(p.mul(vec2(123.34,456.21))),r=q.add(dot(q,q.add(45.32))); return fract(r.x.mul(r.y)); };
  const vn=p=>{ const i=tfl(p),f=fract(p),u=f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(h21(i),h21(i.add(vec2(1,0))),u.x),mix(h21(i.add(vec2(0,1))),h21(i.add(vec2(1,1))),u.x),u.y); };
  const big=P=>vn(P.xz.mul(.35).add(P.yy.mul(.2))).mul(.6).add(vn(P.xz.mul(1.3)).mul(.4));// 몇 m 크기 얼룩 (덜 자란 · 시든 곳)
  const leaf=new TH.MeshStandardNodeMaterial({ roughness: .55,metalness: 0 }); leaf.name='grounds.hedge.leaf'; leaf.side=TH.DoubleSide;
  const body=new TH.MeshStandardNodeMaterial({ roughness: .95,metalness: 0 }); body.name='grounds.hedge.body';
  const cC=varying(attribute('color','vec4'),'vHgC'),u0=varying(uv(),'vHgUv');
  const cell=()=>{ const q=u0.mul(4.5),id=tfl(q),f=fract(q).sub(.5),r=cC.x.mul(37.1); return { id: id.add(r),f }; };
  const TL=G.tsl||null,ambAt=TL?TL.ambAt:N=>vec3(.35,.38,.42).mul(N.y.mul(.35).add(.65)),fill=(c,ao)=>{ const am=ambAt(normalWorldGeometry); return c.mul(mix(am,vec3(dot(am,vec3(.3,.4,.3))),.55)).mul(ao).mul(.9); };// 바깥 재질과 같은 저녁 하늘빛 채움
  const LF=(()=>{ // 잎 하나 (카드 UV 4.5 칸): 돌린 타원 · 칸마다 색 · 카드 가장자리는 듬성듬성
   const { id,f }=cell(),h1=h21(id),h2=h21(id.add(7.3)),h3=h21(id.add(3.1)),a=h1.mul(6.283),cs=tcos(a),sn=tsin(a);
   const p=vec2(f.x.mul(cs).sub(f.y.mul(sn)),f.x.mul(sn).add(f.y.mul(cs))).sub(vec2(h2.sub(.5).mul(.12),h3.sub(.5).mul(.12)));
   const e=p.x.div(.43).mul(p.x.div(.43)).add(p.y.div(.21).mul(p.y.div(.21))),edge=length(u0.sub(.5)).add(h2.mul(.16));
   const P=positionWorld,b=big(P),top=positionGeometry.y.sub(.55).mul(2.5).clamp(0,1);
   let c=mix(vec3(.06,.1,.03),vec3(.11,.155,.045),h2).mul(mix(float(.8),float(1.2),cC.x)).mul(float(1).sub(cC.y.mul(.35)));
   c=mix(c,c.mul(vec3(1.35,1.25,.8)),top.mul(h1).mul(.7));// 새순 (위쪽 연두)
   c=mix(c,vec3(.075,.07,.03),ss(.62,.8,b).mul(.6));// 시든 곳 (누렇게)
   c=c.mul(float(1).sub(ss(.35,.12,b).mul(.25))).mul(float(1).sub(p.y.abs().mul(.5)));// 진한 곳 · 잎맥 쪽 어둡게
   return { c,cut: e.greaterThan(1).or(edge.greaterThan(.5)).or(h3.lessThan(.1)),ao: float(1).sub(cC.y.mul(.3)).mul(mix(float(.7),float(1),ss(0,.7,positionGeometry.y))) };
  })();
  leaf.colorNode=Fn(()=>{ Discard(LF.cut); return vec4(LF.c,1); })();
  leaf.emissiveNode=fill(LF.c,LF.ao);
  leaf.normalNode=Fn(()=>{ const { id }=cell(),r=vec3(h21(id.add(1.7)),h21(id.add(5.9)),h21(id.add(9.3))).sub(.5); return normalize(normalViewGeometry.add(r.mul(.6))); })();// 잎마다 기울기 (반짝임 흩어짐)
  leaf.aoNode=LF.ao;
  const BC=mix(vec3(.025,.04,.016),vec3(.05,.07,.025),vn(positionWorld.xz.mul(6).add(positionWorld.yy.mul(5)))).mul(mix(float(.6),float(1),ss(0,.8,positionGeometry.y)));
  body.colorNode=vec4(BC,1); body.aoNode=float(.6); body.emissiveNode=fill(BC,float(.6));
  function ss(a,b,x){ const t=x.sub(a).div(b-a).clamp(0,1); return t.mul(t).mul(t.mul(-2).add(3)); }
  const out=[],W=new TH.Matrix4(),Mx=new TH.Matrix4();
  for (const o of ms) { const isLeaf=/leaf/i.test(o.material&&o.material.name||''),rel=new TH.Matrix4().multiplyMatrices(I,o.matrixWorld),m=new TH.InstancedMesh(o.geometry,isLeaf?leaf:body,IM.length);
   IM.forEach((q,i)=>{ Mx.fromArray(q); W.multiplyMatrices(Mx,rel); m.setMatrixAt(i,W); });
   m.castShadow=!isLeaf; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='grounds.hedge.'+(isLeaf?'leaf':'body'); m.userData.leaf=isLeaf; m.computeBoundingSphere(); R3.root.add(m); out.push(m); G.warm(m); }
  R3.hedge=out; setLod();
 };
 const useTex=(k,t)=>{ // 타일 텍스처: 반복 · 평균 색 (선형, 8×8 축소) → 세부 무늬 = 텍스처 / 평균
  if (t.wrapS!==TH.RepeatWrapping||t.wrapT!==TH.RepeatWrapping) { t.wrapS=t.wrapT=TH.RepeatWrapping; t.needsUpdate=true; }
  const m=[.5,.5,.5]; try { const c=document.createElement('canvas'); c.width=c.height=8; const x=c.getContext('2d'); x.drawImage(t.image,0,0,8,8); const d=x.getImageData(0,0,8,8).data,lin=v=>((v/255+.055)/1.055)**2.4; for (let j=0; j<3; j++) { let a=0; for (let i=0; i<256; i+=4) a+=lin(d[i+j]); m[j]=max(.02,a/64); } } catch (e) {}
  TXS[k].m.value.set(m[0],m[1],m[2]); TXS[k].n.value=t;
 };
 const FXG=(x,z)=>inFoot(x,z)?PH:0;// fx3 잔해가 떨어질 높이 (지붕 위 대공포 → 지붕)
 let IN0=null;// 정적 인스턴스 사본 (소나무 glb 가 늦게 와도 자리를 앎)
 const setLod=()=>{ // 품질: LOW 절반 · fl 4/32 · 소나무 lod0 은 t ≥ 4 (없으면 lod1)
  if (!R3.ready) return; const Q=G.Q||{},lo=!Q.level,t=Q.tier|0;
  for (const b of R3.stat) { if (b.flag) { b.m3.visible=!(lo&&b.fl&4)&&!(!lo&&b.fl&32); continue; } b.m3.count=lo&&b.fl&8?b.c>>1:b.c; b.m3.visible=!(lo&&b.fl&4)&&!(!lo&&b.fl&32); }
  const HG=R3.hedge; if (HG) for (const b of R3.stat) if (b.hedge) b.m3.visible=false;
  if (HG) for (const m of HG) m.visible=!(lo&&m.userData.leaf);// LOW: 잎 카드 없이 몸통만
  const P=R3.pine; if (P) { R3.trees.m3.visible=false; const near=t>=4&&P.lods[0].length; for (const im of P.lods[0]) { im.visible=!!near; im.count=lo?im.userData.n>>1:im.userData.n; } for (const im of P.lods[1]) { im.visible=!near; im.count=lo?im.userData.n>>1:im.userData.n; } }
 };
 const sync3=()=>{ // prepare: CPU 상태 (UB · PB · DY) → Three (새 객체 없음 · 렌더러 호출 없음)
  if (!R3.ready) return;
  const on=!!GR().on; R3.root.visible=on;
  for (const m of R3.kit) { const o=m.userData.slot*20,vis=DY[o+15]!==0; m.visible=vis&&kitVis(m.userData.slot); if (!m.visible) continue; m.matrix.fromArray(DY,o); m.userData.ext.fromArray(DY,o+16); m.matrixWorldNeedsUpdate=true; }
  if (!on) return;
  const U=U3; U.h.value.set(UB[4],UB[5],UB[6],UB[7]);
  for (let k=0; k<NS; k++) { U.st.array[k].fromArray(UB,8+k*4); U.ht.array[k]=UB[56+k]; }
  for (let k=0; k<8; k++) { U.pp.array[k].fromArray(PB,k*4); U.pq.array[k].fromArray(PB,32+k*4); }
  for (const b of R3.dyn) { const m=b.m3,ia=m.instanceMatrix.array,ex=b.ea.array; for (let k=0; k<b.c; k++) { const s=(b.f2+k)*20; for (let j=0; j<16; j++) ia[k*16+j]=DY[s+j]; for (let j=0; j<4; j++) ex[k*4+j]=DY[s+16+j]; } m.instanceMatrix.needsUpdate=true; b.ea.needsUpdate=true; }
 };
 const kitVis=s=>{ for (const k in KB) { const b=KB[k]; if (s>=b.f2&&s<b.f2+b.c) return !!b.vis; } return false; };
 const kitOn=()=>kit.cabin.on||kit.chutes.some(c=>c.on)||kit.charges.some(c=>c.on)||kit.ropes.some(c=>c.on);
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
   if (built&&TH&&G.scene) {
    try { writeDyn(); mk3(); IN0=Float32Array.from(IN); setLod(); } catch (e) { G.err('[3D] grounds '+(e.stack||e)); }
    if (R3.ready&&G.assets&&G.assets.has) { const tn=Object.keys(TXN).filter(k=>G.assets.has(TXN[k])); if (tn.length) try { G.assets.load(tn.map(k=>TXN[k])).then(r=>{ try { (r||[]).forEach((t,i)=>{ if (t&&t.isTexture) useTex(tn[i],t); }); } catch (e) { G.err('[3D] grounds tex '+(e.stack||e)); } }); } catch (e) { G.err('[3D] grounds tex '+e); } }// 없으면 옛 절차 무늬만
    if (R3.ready&&G.assets&&G.assets.has&&G.assets.has(HEDGEN)) try { G.assets.load([HEDGEN]).then(r=>{ try { mkHedge(r&&r[0]); } catch (e) { G.err('[3D] grounds hedge '+(e.stack||e)); } }); } catch (e) { G.err('[3D] grounds hedge '+e); }// E2 생울타리 (없으면 절차 그대로)
    if (R3.ready&&R3.trees&&G.assets&&G.assets.has&&G.assets.has(PINE)) { R3.pineWant=1; try { G.assets.load([PINE]).then(r=>{ try { mkPine(r&&r[0]); } catch (e) { G.err('[3D] grounds pine '+(e.stack||e)); } }); } catch (e) { G.err('[3D] grounds pine '+e); } }// 없으면 절차 나무 그대로
   }
   V=X=IN=0;
  },
  onQuality() { setLod(); },// LOW: fl 4 생략 · fl 8 절반 · fl 32 LOW 전용 (개수 · 보임만 → 다시 컴파일 없음) · 소나무 LOD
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
   if (!built) return;
   if (G.fx) { if (GR().on) { if (G.fx.ground==null) G.fx.ground=FXG; } else if (G.fx.ground===FXG) G.fx.ground=null; }// 그리기 쪽 힌트만 (fx3 잔해 · 게임 값 아님)
   const on=GR().on; if (!on&&!kitOn()) { for (const b of B) if (b.fl&16) b.vis=0; try { sync3(); } catch (e) { G.err('[3D] grounds '+(e.stack||e)); } return; }
   try {
    UB[0]=G.time; UB[1]=G.Q.level; const h=K.roof.hole; UB[4]=h[0]; UB[5]=h[1]; UB[6]=h[2]; UB[7]=S.hole?1:0;
    if (!on) for (let k=0; k<NS; k++) UB[8+k*4+2]=0;
    writeDyn();
    sync3();
   } catch (e) { G.err('[grounds] prepare '+(e.stack||e)); }
  }
 },'story');
}
