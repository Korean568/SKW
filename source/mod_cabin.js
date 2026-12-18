'use strict';
/* CABIN — 여객기 안팎·추락 현장. 평면 공간: 원점 바닥 중앙,+Z 기수,+X 좌현 */
{
 const C=G.cabin={ on: true, M: M4.ident(),S: { hole: 0,gear: 1,gearDown: 0,power: 1,masks: 0,crash: 0,tv: 0 } },S=C.S;
 const { sin,cos,abs,hypot,PI,min,max,exp }=Math,L=G.lerp,cl=G.clamp,sm=(a,b,x)=>{ x=cl((x-a)/(b-a),0,1); return x*x*(3-2*x); };
 const CY=.6,R=1.98,RI=1.8,PZ=.8,Z1=11.6,WP=8/15,ZW=26*WP,TZ=-6.45,AC=.24,WA=.19,AF=-.34,AB=.6;
 const SX={ A: 1.46,B: .98,C: .5,D: -.5,E: -.98,F: -1.46 };
 const TR=M4.mul(M4.trs([-.5,.85,TZ-1.3],.1,.03,-.16),M4.trs([0,-1,-TZ])),TRI=M4.invert(TR); // 추락 후방 동체 변환
 let IM=M4.ident();
 C.place=(p,yaw=0,pitch=0,roll=0)=>{ C.M.set(M4.trs(p,yaw,pitch,roll)); IM=M4.invert(C.M); };
 C.w=p=>M4.point(C.M,p); C.l=p=>M4.point(IM,p);
 C.seat=(r,c)=>({ p: [SX[c],.5,Z1-(r-1)*PZ],yaw: 0 });
 // 추락 현장 지면(월드): 구릉·언덕·활주 고랑(−Z)·흙더미
 const MD=[[9,9],[-11,3],[13,-9],[-9,-17],[6,-27],[-14,22],[17,20],[-7,30]];
 C.ground=(x,z)=>{
  const d=hypot(x,z),a=(x-6e-4*z*z*(z<0))/3,k=sm(28,14,z)*sm(-190,-110,z);
  let h=sin(x*.031+1)*cos(z*.027)*.8+sm(100,290,d)*(8+5*sin(Math.atan2(x,z)*3+1)+3*sin(x*.05)*sin(z*.06));
  h+=k*(.75*exp(-((abs(a)-1.5) ** 2)*3)*(.6+.4*sin(z*.9+x))-1.3*exp(-a*a));
  for (const m of MD) h+=.9*exp(-((x-m[0]) ** 2+(z-m[1]) ** 2)/3);
  return h;
 };
 const gp=(x,z,y=0)=>[x,C.ground(x,z)+y,z];
 const ENG=[8,-36],WNG=[20,-24];
 C.K={
  hole: [1.8,1,2.8],lavF: [.3,0,13.17],lavA: [.3,0,-13.17],doors: [[1.7,0,14.45],[-1.7,0,14.45],[1.7,0,-14.45],[-1.7,0,-14.45]],aisle: [-14.7,14.7],tail: [0,1,TZ],
  site: { pos: gp(0,0,1.12),yaw: 0,pitch: 0,roll: .1 },// 권장 추락 배치
  spawn: [[16,8],[20,-6],[-17,10],[-18,-12],[11,-22],[-9,-30],[4,34],[-5,36],[28,2],[-27,-3]].map(p=>gp(...p)),
  cover: [...MD.map(m=>[...gp(...m,.3),1.5,.45,1.5]),[...gp(...ENG,1),1.3,1.1,2.5],[...gp(...WNG,.6),7,.7,3.5]]
 };
  /* 충돌·광선 (평면 상자 [x0,x1,y0,y1,z0,z1,통과,후방]) */
 const BX=[],bx=(a,b,z0,z1,h=0,k=0)=>BX.push([min(a,b),max(a,b),0,h,z0,z1,k,+(z1<=TZ)]);
 for (const s of [1,-1]) {
  const a=s*.27,b=s*1.75,c=s*1.62,d=s*2.05;
  bx(a,b,3.92,11.92,1.1); bx(a,b,1.58,3.92,1.1,s>0); bx(a,b,TZ+.03,1.58,1.1); bx(a,b,-12.02,TZ-.03,1.1);
  bx(s*.3,b,12.45,13.9,2.1); bx(s*.3,b,-13.9,-12.45,2.1);
  bx(c,d,TZ,1.75); bx(c,d,1.75,3.85,0,s>0); bx(c,d,3.85,14); bx(c,d,14,14.9,0,2); bx(c,d,14.9,19.5);
  bx(c,d,-14,TZ); bx(c,d,-14.9,-14,0,2); bx(c,d,-21,-14.9);
 }
 bx(-1.62,1.62,15,15.3,2.1); bx(-1.62,1.62,-15.3,-15,2.1);
 const open=b=>(b[6]==1&&S.hole>.5)||(b[6]==2&&S.crash);
 const push=(p,r,af)=>{
  for (const b of BX) {
   if ((S.crash&&b[7]!=af)||open(b)) continue;
   const cx=cl(p[0],b[0],b[1]),cz=cl(p[2],b[4],b[5]),dx=p[0]-cx,dz=p[2]-cz,d=hypot(dx,dz);
   if (d>=r) continue;
   if (d>1e-6) { p[0]=cx+dx/d*r; p[2]=cz+dz/d*r; }
   else if (b[3]&&b[0]*b[1]>0) p[0]=b[0]>0?b[0]-r:b[1]+r; // 좌석: 통로로
   else { const a=[p[0]-b[0],b[1]-p[0],p[2]-b[4],b[5]-p[2]],k=a.indexOf(min(...a)); p[k&2]+=(k&1?1:-1)*(a[k]+r); }
  }
  return p;
 };
 C.collide=(p,r=.25)=>{ r=min(r,.22); const q=push([...p],r,0); return S.crash?M4.point(TR,push(M4.point(TRI,q),r,1)):q; };
 const cast=(o,d,t,af)=>{
  const z0=af?-21:S.crash?TZ:-21,z1=af?TZ:19.5,H=C.K.hole;
  const ok=s=>{
   const x=o[0]+d[0]*s,y=o[1]+d[1]*s,z=o[2]+d[2]*s;
   return s>1e-4&&s<t&&z>z0&&z<z1&&!(S.hole>.5&&!af&&hypot(x-H[0],y-H[1],z-H[2])<1.1)&&!(S.crash&&abs(abs(z)-14.45)<.42&&y<1.9&&abs(x)>1);
  };
  const a=d[0]*d[0]+d[1]*d[1],b=o[0]*d[0]+(o[1]-CY)*d[1],D=b*b-a*(o[0]*o[0]+(o[1]-CY) ** 2-RI*RI);
  if (a>1e-9&&D>0) { const q=Math.sqrt(D); if (ok((-b-q)/a)) t=(-b-q)/a; else if (ok((q-b)/a)) t=(q-b)/a; }
  if (d[1]<0) { const s=-o[1]/d[1]; if (abs(o[0]+d[0]*s)<1.7&&abs(o[2]+d[2]*s)<15&&ok(s)) t=s; }
  for (const b of BX) {
   if (!b[3]||(S.crash&&b[7]!=af)||open(b)) continue;
   let s0=0,s1=t;
   for (let i=0; i<3&&s0<=s1; i++) { const v=1/d[i],e=(b[i*2]-o[i])*v,f=(b[i*2+1]-o[i])*v; s0=max(s0,min(e,f)); s1=min(s1,max(e,f)); }
   if (s0<=s1&&s0>0) t=s0;
  }
  return t;
 };
 C.ray=(o,d,mx)=>{
  if (!S.crash) return cast(o,d,mx,0);
  const q=M4.point(TRI,o);
  return min(cast(o,d,mx,0),cast(q,V3.sub(M4.point(TRI,V3.add(o,d)),q),mx,1));
 };
  /* 형상: 정점 10 float (위치·법선·색·재질) + 색인 */
 let V=[],X=[],IN=[]; const B=[];
 // 격자 곡면 f(u,v),법선 유한 차분
 const surf=(nu,nv,f,c,m,fl)=>{
  const b=V.length/10,e=.002,g=t=>cl(t,.004,.996);
  for (let j=0; j<=nv; j++) for (let i=0; i<=nu; i++) {
   const u=i/nu,v=j/nv,p=f(u,v),n=V3.norm(V3.cross(V3.sub(f(g(u)+e,g(v)),f(g(u)-e,g(v))),V3.sub(f(g(u),g(v)+e),f(g(u),g(v)-e))));
   V.push(...p,...(fl?V3.mul(n,-1):n),...(c.call?c(p,u,v):c),m);
   if (i<nu&&j<nv) { const q=b+j*(nu+1)+i,r=q+nu+1; X.push(q,r,q+1,q+1,r,r+1); }
  }
 };
 // 초타원체: e=2 타원체,클수록 둥근 상자. w 변형
 const sp=(t,e)=>Math.sign(t)*abs(t) ** (2/e);
 const pill=(c,h,e,col,m,w,nu=12,nv=8)=>surf(nu,nv,(u,v)=>{
  const a=u*2*PI,b=(v-.5)*PI,k=sp(cos(b),e),p=[c[0]+h[0]*k*sp(cos(a),e),c[1]+h[1]*sp(sin(b),e),c[2]+h[2]*k*sp(sin(a),e)];
  return w?w(p):p;
 },col,m,1);
 // 동체 띠: f(u)→[z,y,r],각 a0..a1
 const ring=(nu,nv,f,a0,a1,c,m,fl)=>surf(nu,nv,(u,v)=>{ const [z,y,r]=f(u),a=L(a0,a1,v); return [r*cos(a),y+r*sin(a),z]; },c,m,fl);
 const cr=(P,t)=>{
  const n=P.length-1,x=cl(t,0,1)*n,i=min(x|0,n-1),f=x-i,g=k=>P[cl(i+k,0,n)];
  return [0,1].map(d=>{ const a=g(-1)[d],b=g(0)[d],c=g(1)[d],e=g(2)[d]; return b+.5*f*(c-a+f*(2*a-5*b+4*c-e+f*(3*(b-c)+e-a))); });
 };
 // 관: 경로 f(v),반지름 r
 const tube=(f,r,c,m,n=8)=>surf(5,n,(u,v)=>{ const t=V3.norm(V3.sub(f(v+.01),f(v-.01))),a=V3.norm(V3.cross(t,[0,0,1])),b=V3.cross(t,a),k=u*2*PI; return V3.add(f(v),V3.add(V3.mul(a,r*cos(k)),V3.mul(b,r*sin(k)))); },c,m);
 // 익형 날개: A·ca → B·cb,두께비 th,축 ax
 const foil=(A,ca,B,cb,th,ax,col,fl,w)=>surf(24,20,(u,v)=>{
  const p=V3.lerp(A,B,u),ch=L(ca,cb,u),x=(1+cos(v*2*PI))/2;
  p[2]-=x*ch; p[ax]+=(v<.5?5:-5)*th*ch*(.2969*Math.sqrt(x)-x*(.126+x*(.3516-x*(.2843-x*.1015))));
  return w?w(p,u):p;
 },col,6,fl);
 const rnd=G.rng(5);
 const ins=(p,yaw=0,part=0,flag=0,w=0,pitch=0,roll=0,s=1)=>[...M4.trs(p,yaw,pitch,roll,s),part,rnd(),flag,w];
 // 배치: 형상 fn + 인스턴스(또는 공유). fl 1 그림자·2 유리·4 현장
 const bat=(fn,I,fl=1)=>{ const i0=X.length; fn(); const b={ i0,n: X.length-i0,f: I.f??IN.length/20,c: I.c??I.length,fl }; if (I.map) for (const q of I) IN.push(...q); B.push(b); return b; };
 const W=[1,1,1],WG=[.62,.64,.66],LC=[.58,.6,.63],NV=[.03,.045,.1],PG=[.55,.57,.6],DK=[.045,.045,.05],MT=[.5,.5,.52],MC=[.58,.59,.62];
 const rc=p=>{ const y=p[1]-.42,z=p[2]+.24; p[1]=.42+y*.978+z*.208; p[2]=-.24+z*.978-y*.208; return p; }; // 등받이 12° 젖힘
 const SY=rc([0,.9,-.36])[1],SH=rc([0,1.06,-.36])[1]-SY;
 const fus=z=>{ const n=cl((z-15)/4.5,0,1),t=cl((-15-z)/6,0,1),r=R*(1-n ** 2.4) ** .62*L(1,.08,t ** 1.7); return [z,CY-.5*n*n+(R-r)*.8*(t>0),r]; };
 const wp=(z,a,r)=>[r*cos(AC+a),CY+r*sin(AC+a),z];
 const sq=u=>{ const t=u*4 % 4,k=t|0,f=(t-k)*2-1; return [[1,f],[-f,1],[-1,-f],[f,-1]][k]; };
 const plate=(r0,hz,ha,r1,kz,ka,c,m,fl,nv=3)=>surf(32,nv,(u,v)=>{
  const [sx,sy]=sq(u),x=sx*WP/2,y=sy*WA,k=(abs(x/hz) ** 4+abs(y/ha) ** 4) ** -.25,q=kz?(abs(x/kz) ** 4+abs(y/ka) ** 4) ** -.25:1;
  return wp(x*L(k,q,v),y*L(k,q,v),L(r0,r1,v));
 },c,m,fl);
 const build=()=>{
  const inF=p=>{ const d=hypot(p[0],p[1]-CY)/(RI-.02); if (d>1) { p[0]/=d; p[1]=CY+(p[1]-CY)/d; } return p; };
  const sides=[1,-1],lin=p=>V3.mul(LC,L(.6,1,sm(0,.35,p[1])));
    /* 창 칸 (104): 내장·외피·창턱·덮개/유리 */
  const cells=[]; for (let k=0; k<104; k++) cells.push(ins([0,0,(k % 52-25.5)*WP*(k<52?1:-1)],k<52?0:PI,0,0,rnd()<.8?0:.3+rnd()*.7));
  const cb=bat(()=>{
   plate(RI,.15,.11,RI,0,0,lin,0,1); plate(R,.115,.085,R,0,0,W,6);
   plate(RI,.15,.11,R-.01,.115,.085,[.5,.51,.5],0,0,2);
   surf(2,6,(u,v)=>wp(L(-.17,.17,u),L(-.125,.125,v),1.88),[.66,.66,.63],10);
  },cells);
  bat(()=>plate(R-.02,1e-3,1e-3,R-.02,.115,.085,W,8,0,1),cb,2);
    /* 동체: 외피·내장·바닥·선반·격벽·날개·꼬리 */
  const zs=(a,b,r)=>u=>r?[L(a,b,u),CY,r]:fus(L(a,b,u));
  const wing=s=>{
   foil([s*1.5,-.85,3.8],6.4,[s*17.2,.55,-4.2],1.45,.12,1,WG,s>0,(p,u)=>{ const k=max(0,u-.9)*10; p[1]+=k*k*1.9; return p; });
   for (const x of [4.3,8,11.5]) pill([s*x,-1.12+x*.089,.2-x*.33],[.17,.2,1.4],2.2,WG,6);
   pill([s*17.25,2.42,-5.3],[.04,.04,.1],2,s>0?[1,.03,.02]:[.03,1,.1],12,0,6,4);
  };
  bat(()=>{
   ring(26,40,zs(ZW,19.5),0,2*PI,W,6,1); ring(22,40,zs(-21,-ZW),0,2*PI,W,6,1);
   ring(52,20,zs(-ZW,ZW),AC+WA,PI-AC-WA,W,6,1); ring(52,28,zs(-ZW,ZW),PI-AC+WA,2*PI+AC-WA,W,6,1);
   for (const s of sides) {
    const m=(a,b)=>s>0?[a,b]:[PI-b,PI-a];
    ring(56,5,zs(-15,15,RI),...m(AF,AC-WA),lin,0); ring(56,3,zs(-15,15,RI),...m(AC+WA,AB+.05),lin,0);
    for (const e of [ZW,-15]) ring(3,6,zs(e,e+15-ZW,RI),...m(AC-WA,AC+WA),lin,0);
    surf(60,32,(u,v)=>{ const [x,y]=cr([[1.5,1.6],[1.4,1.615],[.8,1.63],[.64,1.66],[.565,1.8],[.56,1.98],[.61,2.09],[.54,2.12],[.4,2.14],[.15,2.17],[0,2.175]],v); return [s*x,y,L(-15,15,u)]; },p=>V3.mul([.62,.63,.66],L(.55,1,sm(1.5,1.3,abs(p[0])))),11,s<0);
    for (const z of [13.17,-13.17]) pill([s*1.02,1.06,z],[.72,1.07,.72],9,MC,14,inF,16,12);
    surf(20,6,(u,v)=>[s*(.29+.16*u),L(.06,2.1,v),12.38+.035*sin(u*30)*(.5+.5*v)],[.05,.07,.13],15);
    foil([s*.5,1.75,-16.4],3.4,[s*6.3,2.25,-19.5],1.2,.1,1,WG,s>0);
   }
   for (const z of [15.03,-15.03]) pill([0,1.05,z],[1.75,1.2,.04],9,MC,14,inF,16,12);
   surf(60,8,(u,v)=>[L(-1.72,1.72,v),0,L(-15,15,u)],[.1,.11,.14],2);
   pill([0,-1.2,.5],[1.9,.6,5],2.5,WG,6);
   wing(-1); foil([0,2.2,-13.4],5.8,[0,8.7,-18.7],2,.1,0,W);
   pill([0,2.9,-21],[.05,.05,.08],2,W,12,0,6,4); pill([0,CY+R,2],[.06,.05,.1],2,[1,.03,.02],12,0,6,4);
  },[ins([0,0,0])]);
  const WM=M4.trs(gp(...WNG,1.6),2.2,.05,.12);
  bat(()=>wing(1),[ins([0,0,0],0,0,6),[...WM,2,.5,5,0]]);
    /* 엔진 (회전체) + 파일런 */
  const NP=[[-.9,0],[-.9,.4],[-.9,.68],[-.3,.72],[0,.84],[-.25,1],[-1.3,1.08],[-2.9,.95],[-4.1,.64],[-4.2,.5],[-4,.42],[-4.9,.1]];
  bat(()=>{
   surf(48,44,(u,v)=>{ const [z,r]=cr(NP,v),a=u*2*PI; return [r*cos(a),r*sin(a),z]; },(p,u,v)=>v<.17?V3.mul([.1,.1,.11],.3+(sin(u*75.4)>0)):v>.8?[.2,.19,.18]:v<.42?MT:WG,6,1);
   pill([0,0,-.8],[.2,.2,.4],2,MT,6); pill([0,1,-2.7],[.13,.47,2],2.6,WG,6);
  },[ins([-5.9,-2,5.6]),ins([5.9,-2,5.6],0,0,6),ins(gp(...ENG,.75),.8,2,5,0,.05,.5)]);
    /* 착륙 장치 (flag 4: 떨어져 나감) */
  bat(()=>{ for (const [x,z,r,l] of [[0,14.2,.36,1.75],[3.3,-1.4,.52,1.6],[-3.3,-1.4,.52,1.6]]) {
   pill([x,-1-l/2,z],[.07,l/2+.3,.07],2.5,MT,6,0,8,4);
   for (const s of sides) pill([x+s*.24,-1.2-l,z],[.13,r,r],2.7,DK,6,0,10,12);
  } },[ins([0,0,0],0,0,4)]);
    /* 좌석 (180) */
  const seats=[];
  for (let r=0; r<30; r++) for (const c in SX) seats.push(ins([SX[c],0,Z1-r*PZ],0,0,+(r>9&&r<13&&SX[c]>.9)));
  bat(()=>{
   const ao=c=>p=>V3.mul(c,L(.3,1,sm(0,.5,p[1])));
   pill([0,.385,.07],[.215,.068,.25],3,ao(NV),1,p=>{ p[1]+=.05*p[2]; return p; },14,8);
   pill([0,.8,-.27],[.21,.37,.05],3.4,ao(NV),1,p=>{ p[2]+=1.1*p[0]*p[0]; return rc(p); },14,10);
   pill([0,1.1,-.25],[.15,.1,.045],3,NV,1,p=>{ p[2]+=2.4*p[0]*p[0]; return rc(p); },14,8);
   pill([0,.76,-.325],[.218,.41,.03],5,PG,9,rc,12,10);
   surf(1,1,(u,v)=>rc([L(.13,-.13,u),L(.9,1.06,v),-.36]),DK,5);
   pill([0,.64,-.355],[.19,.1,.012],6,[.42,.43,.45],9,rc);
   pill([0,.4,-.33],[.18,.09,.024],4,[.025,.025,.03],15,rc,8,6);
   pill([0,.3,.04],[.22,.035,.24],4,DK,9,0,8,6);
   pill([0,.466,0],[.21,.006,.02],4,[.2,.2,.21],15,0,8,4); pill([0,.472,0],[.028,.008,.026],4,MT,3,0,6,4);
   pill([0,.09,.27],[.235,.011,.011],3,MT,3,0,8,4);
   for (const s of sides) {
    pill([s*.24,.63,0],[.024,.022,.2],3,DK,9,0,8,6);
    pill([s*.17,.14,.05],[.016,.14,.16],3,MT,3,0,6,4);
   }
  },seats);
    /* 산소 마스크 (flag 3): PSU 덮개·컵·끈 / 관·백 */
  const mk=[];for(let r=0;r<30;r++) for(const s of sides) mk.push(ins([s*.98,1.625,Z1-r*PZ+.22],0,0,3));
  const cup=k=>{const A=V3.norm([.12*(k-1),-.55,-.84]),T=V3.norm(V3.cross(A,[1,0,0])),Q=V3.cross(T,A),C=[(k-1)*.3,-.47+.03*(k&1),-.04];
   return (v,a,s=1)=>V3.add(C,V3.add(V3.mul(A,.06*v-.06),V3.add(V3.mul(Q,.052*s*cos(a)),V3.mul(T,.06*s*sin(a)))));};
  const mb=bat(()=>{
   pill([0,-.004,0],[.4,.005,.06],6,DK,9,0,8,4);
   surf(1,1,(u,v)=>[L(-.3,.3,u),-.1*v,-.063-.02*v],[.6,.62,.65],9);
   for(let k=0;k<3;k++){const c=cup(k);
    surf(12,4,(u,v)=>c(v,u*2*PI,Math.sqrt(v)),(p,u,v)=>v>.8?[.85,.8,.62]:[.82,.5,.05],9);
    tube(v=>c(1,v*PI,1.08+.6*sin(v*PI)).map((x,i)=>x-(i==1)*.07*sin(v*PI)),.0025,[.92,.92,.9],17,10);
  }},mk,0);
  bat(()=>{for(let k=0;k<3;k++){const c=cup(k),b=c(0,0,0);
   pill(V3.add(b,[0,.075,.012]),[.042,.07,.012],2.2,[.85,.9,.9],19,p=>{p[2]+=.006*sin(p[1]*90+p[0]*60);return p;},8,6);
   tube(v=>[L((k-1)*.12,b[0],v),L(-.01,b[1]+.145,v),L(.02,b[2]+.012,v)+.03*sin(v*PI)],.003,[.55,.7,.82],16);
 }},mb,2);
    /* 구멍 (flag 2): 프레임·외피 립·세로대·단열재·전선·천장판 */
  const H=C.K.hole,aH=Math.atan2(H[1]-CY,H[0]),hs=k=>{k=sin(k*127.1)*43758.5;return k-Math.floor(k);},on=(z,s,r)=>{const a=aH+s/R;return [r*cos(a),CY+r*sin(a),H[2]+z];};
  const bl=p=>{const k=exp(-.9*((p[0]-H[0]) ** 2+(p[1]-H[1]) ** 2+(p[2]-H[2]) ** 2));p[0]+=.55*k;p[1]+=(p[1]-H[1])*.25*k;p[2]+=(p[2]-H[2])*.3*k;return p;};
  bat(()=>{
   for(let k=3;k<9;k++) surf(26,5,(u,v)=>{const a=L(-.5,1.25,u),b=v*2*PI,r=1.89+.05*cos(b);return bl([r*cos(a),CY+r*sin(a),k*WP+.018*sin(b)]);},[.32,.37,.27],3);
   for(let j=0;j<16;j++){const f=(j+.4*hs(j))/16*2*PI,c=cos(f),s=sin(f),t0=.55+.35*hs(j+9),w=.1+.14*hs(j+3),b=.1+.25*hs(j+5);
    surf(3,10,(u,v)=>{const p=L(1.7,t0,v),t=(u-.5)*2*w*((p-t0)/(1.7-t0)+.08)*(.8+.2*sin(p*41+j));return on(p*c-t*s,p*s+t*c,R+.006+b*sm(1.25,t0,p) ** 2);},[.42,.44,.47],20);
  }
   for(let j=0;j<10;j++){const s=(j>>1)*.32-.55,g=j&1?1:-1,e=.45+.5*hs(j+20);
    surf(10,1,(u,v)=>on(g*L(1.8,e,u),s,R-.012-.035*v+.25*sm(1.1,e,L(1.8,e,u)) ** 2),[.34,.38,.3],3);
  }
   for(let j=0;j<12;j++){const a=hs(j+5),c=hs(j+11),z0=1.55+j*.25+.1*a,wd=.1+.22*hs(j+7),ln=.15+.65*c*c,x0=1.48+.16*hs(j),q=(a-.5)*3;
    surf(5,12,(u,v)=>{const t=wd*(u-.5),k=q*v;return [x0+.35*c*v*v+t*sin(k)+.03*sin(u*3)*(1+v),1.62-.06*a-ln*v,z0+t*cos(k)+.05*v*sin(j+v*3)];},(p,u,v)=>[u,v,j*.13],4);
  }
   for(const [x,y,z,l,c] of [[1.56,1.62,2.1,.7,DK],[1.6,1.62,3.3,.55,[.6,.6,.58]],[1.54,1.62,2.6,.4,[.35,.06,.04]],[.15,2.16,2.5,.55,DK]]) tube(v=>[x+.12*v*v*(x>1),y-l*v,z+.06*sin(v*3+z)],.008,c,9);
   for(const [z0,z1,t,q] of [[2.06,2.43,.85,1],[2.47,2.86,.5,0]]) surf(6,4,(u,v)=>{const s=.44*u,a=t+.2*u*v;return [s*cos(a),2.165-s*sin(a),L(z0,z1,v)+.03*sin(u*23)*(q?v:1-v)];},[.62,.63,.65],9);
 },[ins([0,0,0],0,0,2)],0);
    /* 추락 현장: 지면 · 나무 · 짐 */
  bat(()=>surf(128,128,(u,v)=>{ const s=u*2-1,t=v*2-1; return gp(s*abs(s) ** 1.6*320,t*abs(t) ** .3*320); },p=>{
   const e=C.ground(p[0],p[2])-sin(p[0]*.031+1)*cos(p[2]*.027)*.8;
   return [sm(.12,.5,abs(e))*sm(120,90,hypot(p[0],p[2])),1,0];
  },7),[[...M4.ident(),2,.5,0,0]],4);
  const tr=[],lg=[];
  for (let k=0; k<300; k++) { const a=rnd()*6.283,d=75+rnd()*rnd()*220,x=sin(a)*d,z=cos(a)*d; if (abs(x)>16||z>0) tr.push(ins(gp(x,z,-.3),a,2,0,0,0,0,.9+rnd()*.9)); }
  bat(()=>{
   pill([0,1.5,0],[.25,1.7,.25],2,[.09,.065,.045],13,0,6,3);
   for (const [x,y,z,r] of [[0,5.4,0,2.6],[1.3,3.9,.6,1.9],[-1.1,4.1,-.9,2]]) pill([x,y,z],[r,r*1.2,r],2,[.03,.06,.02],13,p=>{ const k=1+.25*sin(p[0]*3.1+p[1]*2)*sin(p[2]*2.7+p[1]); return [p[0]*k,p[1],p[2]*k]; },10,7);
  },tr,5);
  for (let k=0; k<30; k++) { const z=8-rnd()*55,x=(rnd()-.5)*(14+abs(z)*.3); lg.push(ins(gp(x,z,.14),rnd()*6,2,0,0,rnd()*.4,rnd()<.5?0:1.57,.7+rnd()*.6)); }
  bat(()=>pill([0,0,0],[.36,.13,.25],5,[.3,.2,.2],15,0,10,6),lg,5);
 };
 const T3=typeof THREE3!=='undefined'?THREE3:null;// 엔진 3 (THREE3 없으면 CPU 만)
 const PLM=[[5.2,0,-1.8,26,2.2,40,9,.14],[20,0,-24,34,3,40,11,.1],[8,0,-36,22,2,32,8,.12]].map(q=>(q[1]=C.ground(q[0],q[2])+.3,q));// 연기 기둥: 바닥 x · y (땅 위) · z · 높이 / 폭 · 퍼프 수 · 주기 · 불빛 (구멍 옆 불 · 떨어진 날개 · 엔진)
 const R3={ ready: 0,root: null,plane: null,tail: null,world: null,meshes: [],mats: null,tv: null,U: null,pine: null,trees: null,ptree: [],bd: [],kit: null,mg: null,lod: [] };// 엔진 3 객체 (init 에서 한 번 · 매 프레임 새로 만들지 않음)
 C.r3=R3;// 진단 · 시험용 (읽기 전용)
 let h=0,mk=0,gt=0,pg=1,scv=null;
 const UB=new Float32Array(44);
 C.screen=cv=>{ scv=cv; const t=R3.tv; if (!t) return; if (t.image!==cv) t.image=cv; t.needsUpdate=true; };// 좌석 화면: 512×288 캔버스 → CanvasTexture (매번 다시 올림)
 const kit3=()=>{ // 재질: 불투명 (옛 fs m 0~20 → TSL · three PBR 빛 + 옛 실내 조명 항) · 유리/투명 (옛 fsT) — 같은 정점 변형 (옛 tf)
  const S3=T3.TSL,{ Fn,If,float,vec2,vec3,vec4,mat4,uniform,uniformArray,attribute,varying,mix,select,max,min,abs,fract,floor,sin,cos,exp,pow,sqrt,length,normalize,dot,step,fwidth,atan,round,texture,reflect,cross,positionWorld,positionGeometry,normalGeometry,normalLocal,cameraPosition,modelWorldMatrix,cameraProjectionMatrix,cameraViewMatrix }=S3;
  const GU=G.U||{},TL=G.tsl||null,UT=GU.time||uniform(0),USD=GU.sunDir||uniform(new T3.Vector3(0,1,0)),USC=GU.sunCol||uniform(new T3.Vector3(1,1,1)),UIN=GU.indoor||uniform(0);
  const U=R3.U={ s: uniform(new T3.Vector4(0,1,0,0)),t: uniform(new T3.Vector4(0,1e3,-99,0)),h: uniform(new T3.Vector4(...C.K.hole,1.15)),ls: uniform(new T3.Vector3(0,1,0)),sh: uniformArray(new Array(104).fill(0),'float'),k: uniform(new T3.Vector4(1,1,1,1)),a: uniform(new T3.Vector4(0,0,0,0)),im: uniform(new T3.Matrix4()) };// s 구멍·전원·마스크·추락 · t TV·기어·파단 z · h 구멍 · ls 기체 좌표 해 방향 · sh 창 덮개 104
  const nzd=new Uint8Array(65536),r7=G.rng(7); for (let i=0; i<262144; i++) { const v=r7()*256; if (!(i&3)) nzd[i>>2]=v; }// 옛 core.js noiseTex 와 같은 백색 잡음 (G.rng(7) 의 R 채널, 256² 반복 · 선형)
  const nt=new T3.DataTexture(nzd,256,256,T3.RedFormat,T3.UnsignedByteType); nt.wrapS=nt.wrapT=T3.RepeatWrapping; nt.magFilter=nt.minFilter=T3.LinearFilter; nt.generateMipmaps=false; nt.colorSpace=T3.NoColorSpace; nt.name='cabin.noise'; nt.needsUpdate=true;
  const NT=texture(nt),nz=p=>NT.sample(p).level(0).x;// 옛 nz(p) (uv 그대로)
  const C1=v=>typeof v==='number'?float(v):v;
  const ss=(a,b,x)=>{ const t=(typeof a==='number'&&typeof b==='number'?C1(x).sub(a).mul(1/(b-a)):C1(x).sub(a).div(C1(b).sub(a))).clamp(0,1); return t.mul(t).mul(t.mul(-2).add(3)); };// smoothstep (e0 > e1 도 옛 WGSL 처럼)
  const fd=(s,px)=>float(s*.35).div(px).sub(.5).clamp(0,1),ln=(x,w,px)=>{ const t=abs(x).sub(w).div(px).clamp(0,1); return float(1).sub(t.mul(t).mul(t.mul(-2).add(3))); };
  const ambAt=TL?TL.ambAt:N=>vec3(.35,.38,.42).mul(N.y.mul(.35).add(.65)),fogAt=TL?TL.fogAt:c=>c,skyBase=TL?TL.skyBase:()=>vec3(.5,.52,.55);// sky3 공용 TSL (없으면 대신)
  const rough=gl=>float(1).sub(pow(gl.clamp(0,1),.6).mul(.94)).clamp(.05,1);// 옛 광택 → GGX 거칠기
  const TM={ fabric: [.145,.154,.17],grass: [.055,.114,.008],dirt: [.133,.076,.034] },TO={ fabric: .929,grass: .882,dirt: .918 };// 타일 평균 (선형 색 · ORM 거칠기) → 세부 = 텍스처 / 평균 (옛 색 수준 유지)
  const ph=(c,srgb)=>{ const t=new T3.DataTexture(new Uint8Array([...c.map(v=>Math.round(255*(srgb?v**(1/2.2):v))),255]),1,1,T3.RGBAFormat,T3.UnsignedByteType); t.wrapS=t.wrapT=T3.RepeatWrapping; t.colorSpace=srgb?T3.SRGBColorSpace:T3.NoColorSpace; t.needsUpdate=true; return t; };
  const TX=R3.tx={}; for (const k in TM) { TX[k]=texture(ph(TM[k],1)); TX[k+'_orm']=texture(ph([1,TO[k],0],0)); }// 자리 텍스처 (1×1 평균) → common/*_c · *_orm 이 풀리면 .value 교체
  const LW=vec3(.2126,.7152,.0722);
  const h21=p=>{ const q=fract(p.mul(vec2(123.34,456.21))),r=q.add(dot(q,q.add(45.32))); return fract(r.x.mul(r.y)); };
  const h33=p=>{ const q=fract(p.mul(vec3(.1031,.103,.0973))),r=q.add(dot(q,q.yxz.add(33.33))); return fract(r.xxy.add(r.yxx).mul(r.zyx)); };
  const vn=p=>{ const i=floor(p),f=fract(p),u=f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(h21(i),h21(i.add(vec2(1,0))),u.x),mix(h21(i.add(vec2(0,1))),h21(i.add(vec2(1,1))),u.x),u.y); };
  const fbm4=p0=>{ let p=p0,a=.5,s=float(0); for (let i=0; i<4; i++) { s=s.add(vn(p).mul(a)); p=vec2(p.x.mul(1.6).sub(p.y.mul(1.2)),p.x.mul(1.2).add(p.y.mul(1.6))); a*=.5; } return s; };
  const tvc=document.createElement('canvas'); tvc.width=512; tvc.height=288; { const x=tvc.getContext('2d'); x.fillStyle='#000'; x.fillRect(0,0,512,288); }// 뉴스 전 빈 화면 (그린 적 없는 캔버스는 올릴 수 없음)
  const tv=R3.tv=new T3.CanvasTexture(tvc); tv.flipY=false; tv.colorSpace=T3.NoColorSpace; tv.generateMipmaps=false; tv.minFilter=tv.magFilter=T3.LinearFilter; tv.name='cabin.tv';// 옛 rgba8unorm 그대로 (sRGB 풀지 않음)
  const mA=attribute('mat','float'),cA=attribute('color','vec3'),IT=attribute('it','vec4'),MI=mat4(attribute('ia','vec4'),attribute('ib','vec4'),attribute('id','vec4'),attribute('ie','vec4'));
  const uMd=uniform(0).onObjectUpdate(({ object })=>object.userData.md||0);// 0 앞 동체 · 1 꼬리 (추락 뒤) · 2 월드 인스턴스
  const mV=round(mA);
  const pN=Fn(()=>{ // 모형 좌표 변형: 창 덮개 · 산소 마스크 낙하 · 단열재 펄럭임
   const p=positionGeometry.toVar('cbP');
   If(mV.equal(10),()=>{ const a=float(1).sub(IT.w).mul(.27),dy=p.y.sub(CY); p.assign(vec3(p.x.mul(cos(a)).sub(dy.mul(sin(a))),p.x.mul(sin(a)).add(dy.mul(cos(a))).add(CY),p.z)); });
   If(IT.z.equal(3),()=>{ const y=min(p.y.add(float(1).sub(U.s.z).mul(.8)),0),s=y.mul(.14).mul(sin(UT.mul(vec2(2.1,1.7)).add(IT.y.mul(40)).add(p.x.mul(5)))); p.assign(vec3(p.x.add(s.x),y,p.z.add(s.y))); });
   If(mV.equal(4),()=>{ p.addAssign(vec3(.06,0,.03).mul(sin(UT.mul(vec3(9,0,6)).add(cA.z.mul(7)).add(cA.y.mul(3)))).mul(cA.y.mul(cA.y)).mul(float(1).sub(U.s.w.mul(.8)))); });
   return p;
  })();
  const lN=Fn(()=>{ const l=MI.mul(vec4(pN,1)).xyz.toVar('cbL0'); If(IT.z.equal(4),()=>{ l.subAssign(vec3(0,1,.7).mul(U.t.y)); }); return l; })();// 기체 좌표 (월드 인스턴스는 월드) · 착륙 장치 떨어짐
  const qN=normalize(MI.mul(vec4(normalGeometry,0)).xyz);
  const hide=Fn(()=>{ const f=IT.z,cr=U.s.w.greaterThan(.5),hl=U.s.x.greaterThan(.5);
   return f.equal(1).and(hl).or(f.equal(2).and(hl.not())).or(f.equal(5).and(cr.not())).or(f.equal(6).and(cr)).or(f.equal(4).and(cr.or(U.t.y.greaterThan(300)))).or(f.equal(3).and(U.s.z.lessThan(.01))).or(f.equal(7).and(mV.notEqual(5))).or(f.equal(8).and(hl.or(mV.notEqual(5)))).or(f.equal(9).and(hl.not()).and(mV.notEqual(5))); })();// 옛 tf 의 숨김 규칙 (정점을 한 점으로)
  const posN=Fn(()=>{ normalLocal.assign(qN); return select(hide,vec3(0),lN); })();
  const vL=varying(lN,'vCbL'),vQ=varying(qN,'vCbQ'),vO=varying(pN,'vCbO'),vC=varying(select(IT.x.greaterThan(1.5),cA.mul(IT.y.mul(.9).add(.55)),cA),'vCbC'),vM=round(varying(mA,'vCbM'));
  const vDc=varying(skyBase(normalize(vec3(0,.5,.86))).mul(1.6).add(USC.mul(.06)),'vCbDc');// 창으로 드는 하늘빛 (옛 dc)
  const cutN=Fn(()=>{ // <0 버림 · 0..1 그을음 · 2 찢긴 테두리 (옛 cut)
   const m=vM,P=vL,cr=U.s.w.greaterThan(.5),c=vC,fr=m.equal(2).or(m.equal(11)),r=float(0).toVar('cbCut0');
   const sp=cr.and(uMd.equal(0).and(P.z.lessThan(U.t.z)).or(uMd.equal(1).and(P.z.greaterThanEqual(U.t.z))));// 추락: 앞 동체 / 꼬리 나눔
   const tear=abs(P.z.sub(U.t.z)).lessThan(nz(vec2(P.x.mul(.07).add(P.y.mul(.05)),.3)).mul(.5).add(.1)),door=fr.not().and(abs(abs(P.z).sub(14.45)).lessThan(.42)).and(abs(P.y.sub(.95)).lessThan(.95)).and(abs(P.x).greaterThan(1));// 꼬리 절단 찢김 · 열린 문
   const lst=m.equal(0).or(m.equal(6)).or(m.equal(8)).or(m.equal(3)).or(m.equal(10)).or(m.equal(20));
   If(sp,()=>{ r.assign(-1); })
   .ElseIf(U.a.x.greaterThan(.5).and(m.equal(11)).and(P.z.lessThan(12.22)).and(P.z.greaterThan(-12.38)).and(P.x.lessThan(0).or(P.z.lessThan(1.02)).or(P.z.greaterThan(4.22))).or(U.a.y.greaterThan(.5).and(m.equal(14)).and(abs(abs(P.z).sub(13.17)).lessThan(.8))),()=>{ r.assign(-1); })// 자산 선반 · 갤리/화장실이 들어오면 절차 선반 (구멍 옆 두 칸 빼고) · 기념물 버림
   .ElseIf(m.equal(4),()=>{ r.assign(select(abs(c.x.sub(.5)).greaterThan(float(.5).sub(nz(vec2(c.y.mul(.05),c.z)).mul(.2)).sub(nz(vec2(c.y.mul(.11),c.z.add(.3))).mul(.08)).sub(c.y.mul(.08))).or(c.y.greaterThan(nz(vec2(c.x.mul(.04).add(c.z),.5)).mul(.45).add(.55))),float(-1),float(0))); })
   .ElseIf(m.equal(11).and(U.s.x.greaterThan(.5)).and(P.x.greaterThan(0)).and(P.x.lessThan(.44)).and(abs(P.z.sub(2.46)).lessThan(.4)).and(P.y.greaterThan(2.1)),()=>{ r.assign(-1); })
   .ElseIf(fr.not().and(lst.not()),()=>{ r.assign(0); })
   .ElseIf(cr.and(tear.or(door)),()=>{ r.assign(-1); })
   .Else(()=>{
    const v=P.sub(U.h.xyz),d=length(v);
    If(fr.or(d.greaterThan(2.7)).or(U.s.x.lessThan(.01)).not(),()=>{
     const e=v.zy.div(d),n=nz(e.mul(.04)).mul(.7).add(abs(nz(e.mul(.13).add(.5)).sub(.5)).mul(.7)),rr=U.h.w.mul(U.s.x).mul(n.mul(.6).add(.7)).mul(select(m.equal(3),float(.7),float(1)));
     If(m.notEqual(20).and(d.lessThan(rr)),()=>{ r.assign(-1); })
     .ElseIf(d.lessThan(rr.add(.02)).and(m.equal(0).or(m.equal(6))),()=>{ r.assign(2); })
     .ElseIf(m.equal(20),()=>{ r.assign(float(1.9).sub(d).clamp(0,.9).mul(nz(v.zy.mul(.05))).mul(1.6)); })
     .Else(()=>{ r.assign(float(1).sub(ss(rr,rr.add(.15).add(nz(v.zy.mul(vec2(.04,.1))).mul(.6)),d)).mul(U.s.x).mul(nz(v.zy.mul(.08)).mul(.25).add(.75)).mul(select(m.equal(3),float(.6),float(1)))); });
    });
   });
   return r;
  })().toVar('cbCut');
  const AL=vec3(.5).toVar('cbAl'),GL=float(.08).toVar('cbGl'),EM=vec3(0).toVar('cbEm'),MT=float(0).toVar('cbMt'),RK=float(1).toVar('cbRk0');
  const win=(P,ax)=>{ // 해가 창으로 드는 자국 (실내는 해 빛이 꺼지므로 기체 좌표에서 직접): 점 P → 해 쪽 광선이 동체 벽 (반경 R) 을 나가는 곳이 창 안이고 덮개 아래면 1
   const L0=U.ls,dx=P.x,dy=P.y.sub(CY),a=max(L0.x.mul(L0.x).add(L0.y.mul(L0.y)),1e-4),b=dx.mul(L0.x).add(dy.mul(L0.y)),cc=dx.mul(dx).add(dy.mul(dy)).sub(R*R),s=sqrt(max(b.mul(b).sub(a.mul(cc)),0)).sub(b).div(a);
   const H=P.add(L0.mul(s)),ag=atan(H.y.sub(CY),abs(H.x)).sub(AC),j=round(H.z.div(WP).add(25.5)).clamp(0,51),dz=H.z.sub(j.sub(25.5).mul(WP));
   const e4=pow(abs(dz).div(.115),4).add(pow(abs(ag).div(.085),4)),k=select(H.x.greaterThan(0),j,float(103).sub(j)).toInt(),ed=float(1).sub(U.sh.element(k)).mul(.27).sub(.125);
   return ss(1.25,.8,e4).mul(ss(ed.add(.012),ed.sub(.012),ag)).mul(step(abs(H.z),14.2)).mul(step(ax,1.75));
  };
  const opCol=Fn(()=>{ // 불투명 색 (옛 fs) → AL · GL · EM · MT
   const P=vL,o=vO,m=vM,w=positionWorld,px=length(fwidth(w)).add(1e-4).toVar('cbPx'),ch=cutN,E=normalize(cameraPosition.sub(w)).toVar('cbE'),pw=U.s.y,ax=abs(P.x);
   const N0=normalize(modelWorldMatrix.mul(vec4(vQ,0)).xyz),bk=dot(N0,E).lessThan(0),N=select(bk,N0.negate(),N0).toVar('cbN'),Q0=normalize(vQ),Q=select(bk,Q0.negate(),Q0).toVar('cbQ');
   const al=vec3(vC).toVar('cbAl1'),gl=float(.08).toVar('cbGl1'),em=vec3(0).toVar('cbEm1'),ao=float(1).toVar('cbAo1'),mt=float(0).toVar('cbMt1');
   const uvF=select(m.equal(2),P.xz.mul(2.4),vec2(o.x.add(o.z.mul(.7)),o.y.add(o.z.mul(.7))).mul(3.4)),fbc=TX.fabric.sample(uvF).rgb,fbr=TX.fabric_orm.sample(uvF).y.div(TO.fabric);// 천 세부 (균일 흐름에서 한 번 읽음: 좌석 · 머리 받침 · 짐 = 모형 좌표 · 카펫 = 바닥)
   const fbd=mix(float(1),dot(fbc,LW).div(dot(vec3(...TM.fabric),LW)).clamp(.35,2.2),fd(.004,px)).toVar('cbFb'),rk=float(1).toVar('cbRk');
   If(m.equal(1).or(m.equal(15)),()=>{ // 좌석 천 · 머리 받침 덮개
    const wv=sin(o.x.mul(1300)).mul(sin(o.y.add(o.z).mul(1300)));
    al.mulAssign(wv.mul(.4).mul(fd(.005,px)).add(1).add(nz(o.xy.mul(1.7).add(o.z)).sub(.5).mul(.3)));
    If(m.equal(1),()=>{ al.assign(mix(al,al.mul(2.2).add(.012),ln(o.x,.1,.008).mul(step(o.y,1)))); If(o.y.greaterThan(1.06),()=>{ al.assign(vec3(.6,.61,.6).mul(wv.mul(.15).mul(fd(.005,px)).add(1))); }); });
    al.mulAssign(fbd); rk.assign(fbr.mul(1.05)); ao.mulAssign(ss(.33,.4,o.y).mul(.25).add(.75));// 천 짜임 · 엉덩이 닿는 곳 그늘
   }).ElseIf(m.equal(2),()=>{ // 바닥 카펫 · 비상 유도등
    al.mulAssign(sin(P.x.add(P.z).mul(44)).mul(sin(P.x.sub(P.z).mul(44))).mul(.45).mul(fd(.07,px)).add(1).add(nz(P.xz.mul(3)).sub(.5).mul(.5).mul(fd(.01,px))));
    al.mulAssign(fbd.mul(.6).add(.4)); rk.assign(fbr); ao.assign(mix(float(1),float(.3),ss(.25,.5,ax).mul(step(abs(P.z),12.3))));
    em.assign(vec3(.2,1.3,.5).mul(ln(ax.sub(.262),.008,px)).mul(step(.25,fract(P.z.mul(2)))).mul(float(1).sub(pw)).mul(2.5));
   }).ElseIf(m.equal(0),()=>{ // 벽 내장판
    If(bk,()=>{ al.assign(vec3(.33,.34,.33)); }).Else(()=>{
     al.mulAssign(float(1).sub(ln(fract(P.z.div(WP).add(.5)).sub(.5),.004,px.mul(2)).mul(.3)));
     al.assign(mix(al,al.mul(vec3(.5,.55,.66)),step(P.y,.42)).mul(step(.5,fract(P.y.mul(50)).add(step(.16,P.y))).mul(.45).add(.55)));
    });
   }).ElseIf(m.equal(6),()=>{ // 외피: 흰 도장 · 배 회색 · 띠 · 조종석 창 · 문 테두리
    If(bk,()=>{ al.assign(vec3(.14,.18,.1)); }).ElseIf(vC.x.greaterThan(.9),()=>{ gl.assign(.5);
     al.assign(mix(al,vec3(.5,.52,.55),ss(-.6,-1,P.y)));
     al.assign(mix(al,vec3(.01,.05,.22),max(ln(P.y.sub(.3),.07,px),step(P.z.sub(P.y.mul(.8)),-15)).mul(step(P.z,16.5))));
     al.assign(mix(al,vec3(.9,.3,.02),max(ln(P.y.sub(.16),.02,px),ln(P.z.sub(P.y.mul(.8)).add(14.7),.16,px)).mul(step(P.z,16.5))));
     If(P.z.greaterThan(16.3).and(abs(P.y.sub(1.9).add(P.z.sub(16.3).mul(.5))).lessThan(.3)).and(P.z.lessThan(17.9)),()=>{ gl.assign(1); al.assign(mix(vec3(.008,.01,.015),vec3(.8),ln(fract(abs(P.x).mul(1.7).add(.5)).sub(.5),.025,px.mul(2)))); });
     al.mulAssign(float(1).sub(ln(max(abs(abs(P.z).sub(14.45)).sub(.42),abs(P.y.sub(.95)).sub(.93)),.008,px).mul(.5)));
     const ag=atan(P.y.sub(CY),P.x),sm2=max(ln(fract(P.z.div(WP*3).add(.5)).sub(.5),.0016,px.div(WP*3)),ln(fract(ag.div(.36).add(.5)).sub(.5),.0016,px.div(.36*R)).mul(.7)).mul(fd(.02,px)).mul(step(abs(P.z),15.5));// 외판 이음매 (원주 · 길이 방향)
     const rv=ln(fract(P.z.div(WP*3).add(.5)).sub(.5),.006,px.div(WP*3)).mul(ss(.3,.12,abs(fract(ag.div(.012)).sub(.5)))).mul(fd(.008,px));// 리벳 줄
     const gr=ss(.35,.85,nz(vec2(P.z.mul(.045),ag.mul(1.3))).mul(.6).add(nz(vec2(P.z.mul(.6),ag.mul(9))).mul(.4))).mul(ss(.2,-1.2,P.y).mul(.7).add(.3));// 때 · 배 쪽 얼룩
     al.mulAssign(float(1).sub(sm2.mul(.16)).sub(rv.mul(.1)).sub(gr.mul(.09))); gl.mulAssign(float(.9).add(nz(vec2(P.z.mul(.3),ag.mul(4))).mul(.2)).sub(gr.mul(.25)));
    }).Else(()=>{ gl.assign(.35); al.mulAssign(float(1).sub(ln(fract(P.x.add(P.z.mul(.3)).div(.9).add(.5)).sub(.5),.002,px.div(.9)).mul(fd(.02,px)).mul(.12))); });
   }).ElseIf(m.equal(11),()=>{ // 천장 · 선반: 띠 조명 · 독서등 · 선반 이음
    const q=vec2(fract(ax.sub(.75).div(.2)).sub(.5).mul(.2),fract(P.z.sub(.3).div(PZ).add(.5)).sub(.5).mul(PZ)),r=length(q);
    If(P.y.greaterThan(2.08).and(ax.greaterThan(.46)).and(ax.lessThan(.6)),()=>{ em.assign(vec3(1,.96,.91).mul(7).mul(pw).mul(U.k.z)); })
    .ElseIf(P.y.lessThan(1.67).and(ax.greaterThan(.75)).and(ax.lessThan(1.35)),()=>{ em.assign(vec3(1,.9,.7).mul(step(r,.02)).mul(pw).mul(3)); al.mulAssign(float(1).sub(ln(r.sub(.032),.004,px).mul(.5))); })
    .ElseIf(P.y.lessThan(2.08).and(ax.greaterThan(.5)),()=>{ const c=fract(P.z.div(1.0667).add(.5)).sub(.5);
     al.mulAssign(float(1).sub(ln(c,.003,px).mul(.5)).sub(ln(P.y.sub(1.69),.006,px).mul(.35)).sub(step(max(abs(abs(c).sub(.5)).sub(.04),abs(P.y.sub(1.74)).sub(.012)),0).mul(.5))); });
   }).ElseIf(m.equal(14).and(ax.lessThan(.32)),()=>{ // 격벽: 화장실 문 · 표지
    const s=vec2(abs(P.z).sub(13.17),P.y.sub(1.64)); al.mulAssign(float(1).sub(ln(max(abs(s.x).sub(.33),abs(P.y.sub(.98)).sub(.95)),.005,px).mul(.5)));
    If(max(abs(s.x),abs(s.y)).lessThan(.06),()=>{ al.assign(mix(vec3(.02,.08,.3),vec3(.9),step(min(length(s.sub(vec2(0,.034))).sub(.013),max(abs(s.x).sub(.016),abs(s.y.add(.012)).sub(.028))),0))); });
   }).ElseIf(m.equal(5),()=>{ // 좌석 화면 (뉴스)
    const uv=vec2(float(.5).sub(o.x.div(.26)),float(1).sub(o.y.sub(SY).div(SH)));
    al.assign(vec3(.004)); gl.assign(.9); em.assign(texture(tv,uv).level(0).rgb.mul(U.t.x).mul(2.2).mul(step(max(abs(uv.x.sub(.5)),abs(uv.y.sub(.5))),.47)));
   }).ElseIf(m.equal(12),()=>{ em.assign(al.mul(14).mul(mix(float(1),step(.9,fract(UT.mul(.9))),step(1.5,al.x.add(al.y))))); al.assign(vec3(0)); // 항법등 · 충돌 방지 섬광
   }).ElseIf(m.equal(3).or(m.equal(20)),()=>{ gl.assign(.6); mt.assign(select(m.equal(3),float(.7),float(.5)));
   }).ElseIf(m.equal(4),()=>{ al.assign(select(bk,vec3(.86,.72,.4).mul(nz(o.zy.mul(vec2(.3,.04))).mul(.5).add(.65)),vec3(.66,.68,.71).mul(nz(o.zy.mul(.12)).mul(.5).add(.7)))); gl.assign(select(bk,float(.05),float(.9))); // 단열재 (은박 · 노란 솜)
   }).ElseIf(m.equal(7),()=>{ // 추락 현장 땅: 풀 · 흙 (활주 고랑 · 흙더미)
    const wp=positionWorld.xz,a=nz(wp.mul(.004)),b=nz(wp.mul(.03).add(a)),d=nz(wp.mul(.23));
    const gr=mix(vec3(.04,.07,.018),vec3(.13,.13,.04),b).mul(mix(float(.5),d,fd(.5,px)).mul(.7).add(.65));
    al.assign(mix(gr,vec3(.1,.07,.042).mul(nz(wp.mul(.08)).mul(.8).add(.6)),ss(.3,.7,vC.x.add(b.sub(.5).mul(.6))))); ao.assign(vC.y); gl.assign(.02);
   }).ElseIf(m.equal(13),()=>{ al.mulAssign(nz(o.xy.mul(.09).add(o.z.mul(.07))).mul(.9).add(.6)); gl.assign(.02); });
   If(ch.greaterThan(1.5),()=>{ al.assign(vec3(.55,.57,.6)); gl.assign(.9); mt.assign(.85); });
   const so=ch.mul(step(ch,1.5)); al.assign(mix(al,al.mul(.03),so));
   If(uMd.lessThan(1.5).and(m.notEqual(6)).and(m.notEqual(12)),()=>{ // 실내: 천장 띠 + 창 + 구멍 빛 (옛 실내 조명 그대로) + 창으로 드는 해
    const e=vec3(.03).toVar('cbE0'),dc=vDc;
    for (const s of [-1,1]) {
     const v1=vec2(float(s*.54).sub(P.x),float(2.1).sub(P.y)),d1=length(v1); e.addAssign(vec3(1,.96,.91).mul(pw).mul(max(dot(Q.xy,v1.div(d1)),0).mul(.8).add(.2)).div(d1.add(.3)).mul(.55));
     const v2=vec2(float(s*1.8).sub(P.x),float(1.1).sub(P.y)),d2=length(v2); e.addAssign(dc.mul(max(dot(Q.xy,v2.div(d2)),0).mul(.85).add(.15)).div(d2.add(.5)).mul(.35));
    }
    const hv=U.h.xyz.sub(P),hd=length(hv); e.addAssign(dc.mul(U.s.x).mul(4).mul(max(dot(Q,hv.div(hd)),0).add(.2)).div(hd.mul(hd).add(1)));
    const nv=max(dot(N,E),0),sun=USC.mul(max(dot(N,USD),0)).mul(win(P,ax)).mul(UIN).mul(ao);
    em.addAssign(al.mul(e.mul(ao).mul(U.k.x).add(sun.mul(U.k.y))).add(e.mul(gl).mul(pow(float(1).sub(nv),4)).mul(.3).mul(float(1).sub(so.mul(.97)))));
   });
   AL.assign(al); GL.assign(gl); EM.assign(em); MT.assign(mt); RK.assign(rk);
   return vec4(AL,1);
  })();
  const NF=Fn(()=>{ const n=S3.normalViewGeometry; return select(dot(n,S3.positionViewDirection).lessThan(0),n.negate(),n); })();// 양면: 법선은 늘 카메라 쪽 (옛 셰이더처럼)
  const op=new T3.MeshStandardNodeMaterial({ roughness: .9,metalness: 0 }); op.name='cabin.op'; op.side=T3.DoubleSide;
  op.positionNode=posN; op.maskNode=cutN.greaterThanEqual(0); op.colorNode=opCol; op.roughnessNode=rough(GL).mul(RK).clamp(.05,1); op.metalnessNode=MT; op.emissiveNode=EM; op.normalNode=NF;
  R3.am=(mm,pl)=>{ // A4 자산 재질 → 노드 재질 + 옛 실내 조명 항 (기체 좌표: U.im) · pl = 띠 조명/독서등 (전원 깜빡임 따름)
   const q=new T3.MeshStandardNodeMaterial(); for (const k of ['name','color','map','roughness','metalness','roughnessMap','metalnessMap','normalMap','normalScale','aoMap','aoMapIntensity','emissive','emissiveMap','emissiveIntensity','alphaMap','alphaTest','side','transparent','opacity','depthWrite','vertexColors']) { const v=mm[k]; if (v===undefined||q[k]===undefined) continue; if (v&&(v.isColor||v.isVector2)) q[k].copy(v); else q[k]=v; }
   q.emissiveNode=Fn(()=>{
   const P=U.im.mul(vec4(positionWorld,1)).xyz,Q=normalize(U.im.mul(vec4(S3.normalWorld,0)).xyz),ax=abs(P.x),pw=U.s.y,dc=vDc,e=vec3(.03).toVar('cbKe');
   for (const s of [-1,1]) {
    const v1=vec2(float(s*.54).sub(P.x),float(2.1).sub(P.y)),d1=length(v1); e.addAssign(vec3(1,.96,.91).mul(pw).mul(max(dot(Q.xy,v1.div(d1)),0).mul(.8).add(.2)).div(d1.add(.3)).mul(.55));
    const v2=vec2(float(s*1.8).sub(P.x),float(1.1).sub(P.y)),d2=length(v2); e.addAssign(dc.mul(max(dot(Q.xy,v2.div(d2)),0).mul(.85).add(.15)).div(d2.add(.5)).mul(.35));
   }
   const hv=U.h.xyz.sub(P),hd=length(hv); e.addAssign(dc.mul(U.s.x).mul(4).mul(max(dot(Q,hv.div(hd)),0).add(.2)).div(hd.mul(hd).add(1)));
   const sun=USC.mul(max(dot(S3.normalWorld,USD),0)).mul(win(P,ax)).mul(UIN);
   return S3.materialColor.rgb.mul(e.mul(U.k.x).add(sun.mul(U.k.y))).add(pl?S3.materialEmissive.mul(pw).mul(U.k.z):S3.materialEmissive);
   })();
   return q; };
  const gls=new T3.MeshBasicNodeMaterial(); gls.name='cabin.glass'; gls.side=T3.DoubleSide;// 창유리 · 투명 관 · 마스크 백 (곱해 둔 알파)
  gls.blending=T3.CustomBlending; gls.blendEquation=gls.blendEquationAlpha=T3.AddEquation; gls.blendSrc=gls.blendSrcAlpha=T3.OneFactor; gls.blendDst=gls.blendDstAlpha=T3.OneMinusSrcAlphaFactor; gls.premultipliedAlpha=false; gls.transparent=true; gls.depthWrite=false; gls.fog=false; gls.lights=false;
  gls.positionNode=posN; gls.maskNode=cutN.greaterThanEqual(0);
  gls.outputNode=Fn(()=>{
   const m=vM,w=positionWorld,E=normalize(cameraPosition.sub(w)),N=normalize(modelWorldMatrix.mul(vec4(vQ,0)).xyz),d=dot(N,E),F=pow(float(1).sub(abs(d)),5).mul(.96).add(.04),Rf=reflect(E.negate(),N.mul(select(d.lessThan(0),float(-1),float(1)))),pw=U.s.y;
   const c=vec3(0).toVar('cbGc'),a=float(0).toVar('cbGa');
   If(m.greaterThan(15),()=>{ a.assign(min(select(m.equal(19),float(.08),select(m.equal(17),float(.95),float(.2))).add(F.mul(.7)),1)); c.assign(vC.mul(a).add(F.mul(.5)).mul(ambAt(N).add(pw.mul(.5).add(.12)))); })
   .Else(()=>{ c.assign(select(d.greaterThan(0),skyBase(vec3(Rf.x,abs(Rf.y),Rf.z)),vec3(1,.93,.82).mul(pw).mul(.5)).mul(F)); a.assign(F.add(select(d.greaterThan(0),float(.3),float(.03)))); });
   return vec4(fogAt(c,w),a);
  })();
  const gnd=new T3.MeshStandardNodeMaterial({ roughness: .95,metalness: 0 }); gnd.name='cabin.ground'; gnd.positionNode=posN;// 추락 현장 땅: 풀 · 흙 타일 + 옛 무늬 (고랑 · 흙더미) + 불탄 자국
  const GA=float(1).toVar('cbGAo'),GR=float(1).toVar('cbGRo');
  gnd.colorNode=Fn(()=>{
   const w=positionWorld,wp=w.xz,px=length(fwidth(w)).add(1e-4),a=nz(wp.mul(.004)),b=nz(wp.mul(.03).add(a)),d=nz(wp.mul(.23)),u1=wp.div(3.1),u2=wp.div(2.4);
   const gc=TX.grass.sample(u1).rgb.mul(mix(vec3(.85,.8,1.1),vec3(1.25,1.15,.8),b)).mul(mix(float(.5),d,fd(.5,px)).mul(.4).add(.8)),go=TX.grass_orm.sample(u1);
   const dc=TX.dirt.sample(u2).rgb.mul(nz(wp.mul(.08)).mul(.6).add(.7)),do_=TX.dirt_orm.sample(u2),k=ss(.3,.7,vC.x.add(b.sub(.5).mul(.6)));
   const al=mix(gc,dc,k).toVar('cbGAl'),ro=mix(go.y,do_.y,k).toVar('cbGRr'),ao=mix(go.x,do_.x,k).toVar('cbGAo1');
   let sc=float(0); for (const [x,z,r] of [[4.6,-1.5,4.2],[2.6,3,3],[0,-7.5,4.5],[-3,-11,3],[20,-24,7.5],[8,-36,5.5],[13,-30,3],[-1.5,12,2.5]]) { const q=wp.sub(vec2(x,z)),dd=length(q).div(r),rad=sin(atan(q.y,q.x).mul(7).add(nz(wp.mul(.9)).mul(4))).mul(.5).add(.5); sc=max(sc,ss(1.1,.35,dd.add(rad.mul(.22)).add(nz(wp.mul(.37)).sub(.5).mul(.5)))); }// 불탄 자국: 동체 옆 (구멍 · 불) · 꼬리 절단 · 떨어진 날개 · 엔진 · 흩어진 짐
   const ash=mix(vec3(.018,.016,.014),vec3(.09,.085,.08),ss(.55,.95,nz(wp.mul(1.7)))).mul(d.mul(.4).add(.8));
   al.assign(mix(al,ash,sc.mul(.94))); al.assign(mix(al,al.mul(vec3(.75,.62,.45)),ss(.0,.35,sc).mul(float(1).sub(sc)).mul(.8))); ro.assign(mix(ro,float(.97),sc)); ao.assign(mix(ao,float(1),sc));
   GA.assign(ao); GR.assign(ro);
   return vec4(al,1);
  })();
  gnd.roughnessNode=GR.clamp(.4,1); gnd.aoNode=GA; gnd.metalnessNode=float(0); gnd.side=T3.DoubleSide; gnd.normalNode=NF;// 땅 격자 법선 방향과 무관하게 위로 (카메라 쪽)
  const plm=new T3.MeshBasicNodeMaterial(); plm.name='cabin.plume';// 연기 기둥 (상태 없는 퍼프 · 인스턴스 번호 + 시간 · ruins 와 같은 방식)
  plm.blending=T3.CustomBlending; plm.blendEquation=plm.blendEquationAlpha=T3.AddEquation; plm.blendSrc=plm.blendSrcAlpha=T3.OneFactor; plm.blendDst=plm.blendDstAlpha=T3.OneMinusSrcAlphaFactor; plm.premultipliedAlpha=false; plm.transparent=true; plm.depthWrite=false; plm.fog=false; plm.lights=false; plm.side=T3.DoubleSide;
  { const PU=U.pp=uniformArray(PLM.map(q=>new T3.Vector4(...q.slice(0,4))),'vec4'),PQ=U.pq=uniformArray(PLM.map(q=>new T3.Vector4(...q.slice(4))),'vec4');
   const pk=attribute('pk','vec2'),k=pk.x.toInt(),j=pk.y,PP=PU.element(k),Q=PQ.element(k),hh=h33(vec3(j,pk.x,3.7)),ph=fract(j.div(Q.y).add(UT.div(Q.z)).add(hh.x.mul(.3).div(Q.y)));
   const y=PP.w.mul(pow(ph,.7)),wd=Q.x.mul(pow(ph,.8).mul(1.3).add(.25)),c=PP.xyz.add(vec3(y.mul(.35).mul(ph).add(hh.y.sub(.5).mul(wd).mul(.8)),y,hh.z.sub(.5).mul(wd).mul(.6).add(y.mul(.12).mul(ph))));
   const sz=Q.x.mul(pow(ph,.7).mul(1.1).add(.45)).mul(hh.y.mul(.4).add(.8)),f=normalize(cameraPosition.sub(c)),rr=normalize(cross(vec3(0,1,0),f)),up=cross(f,rr);
   const q0=positionGeometry.xy,an=hh.z.mul(6.28).add(UT.mul(.03).mul(hh.x.sub(.5))),q=vec2(q0.x.mul(cos(an)).sub(q0.y.mul(sin(an))),q0.x.mul(sin(an)).add(q0.y.mul(cos(an))));
   const live=j.lessThan(Q.y),w=c.add(rr.mul(q.x).add(up.mul(q.y)).mul(sz)),al=ss(0,.05,ph).mul(float(1).sub(ss(.45,1,ph)));
   plm.vertexNode=select(live,cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w,1)),vec4(0,0,2,1));
   const vU=varying(q0,'vCbPu'),vW=varying(w,'vCbPw'),vB=varying(vec4(al,ph,hh.x,Q.w),'vCbPb'),vR=varying(rr,'vCbPr'),vUp=varying(up,'vCbPup');
   plm.outputNode=Fn(()=>{ const d=length(vU),n=fbm4(vU.mul(1.6).add(vB.z.mul(17))),a=ss(1,.25,d.add(n.sub(.5).mul(.8))).mul(vB.x).mul(.8).mul(step(d,1));
    const Nn=normalize(vR.mul(vU.x).add(vUp.mul(vU.y)).add(normalize(cameraPosition.sub(vW)).mul(sqrt(max(float(1).sub(d.mul(d)),0)))));
    const sh=mix(float(.03),float(.13),ss(0,.8,vB.y)).mul(n.mul(.5).add(.7)),c0=vec3(sh).mul(ambAt(Nn).mul(1.6).add(USC.mul(max(dot(Nn,USD),0).mul(.75).add(.25)).mul(.55)));
    const fl=ss(vB.w,vB.w.mul(.2),vB.y).mul(step(.001,vB.w)),cc=mix(c0,vec3(1,.34,.07).mul(n.mul(1.5).add(1)).mul(float(4).sub(vB.y.mul(3).div(max(vB.w,.01)))),fl);
    return vec4(fogAt(cc,vW).mul(a),a); })(); }
  const shf=new T3.MeshBasicNodeMaterial(); shf.name='cabin.shaft';// 창으로 드는 햇살 기둥 (먼지 산란 · 더하기) — 해 쪽 창만, 덮개가 열린 만큼
  shf.blending=T3.CustomBlending; shf.blendEquation=shf.blendEquationAlpha=T3.AddEquation; shf.blendSrc=shf.blendSrcAlpha=T3.OneFactor; shf.blendDst=shf.blendDstAlpha=T3.OneFactor; shf.transparent=true; shf.depthWrite=false; shf.fog=false; shf.lights=false; shf.side=T3.DoubleSide;
  { const SA=attribute('sa','vec4'),Ld=U.ls.negate(); shf.positionNode=positionGeometry.add(Ld.mul(SA.x.mul(2.6)));
   const vS=varying(SA,'vCbS'),vP=varying(positionGeometry.add(Ld.mul(SA.x.mul(2.6))),'vCbSp');
   shf.outputNode=Fn(()=>{ const k=vS.z.toInt(),ed=float(1).sub(U.sh.element(k)).mul(.27).sub(.125),op1=ed.add(.085).div(.17).clamp(0,1),nO=vec3(vS.w.mul(Math.cos(AC)),Math.sin(AC),0);
    const w=positionWorld,dc=length(w.sub(cameraPosition)),a=pow(float(1).sub(vS.x),1.6).mul(sin(vS.y.mul(Math.PI))).mul(max(dot(nO,U.ls),0)).mul(op1).mul(UIN).mul(U.s.y.mul(.3).add(.7)).mul(ss(.25,1.2,dc)).mul(float(1).sub(U.s.w)).mul(U.k.w).mul(.2);
    return vec4(USC.mul(a),a); })(); }
  return { op,glass: gls,ground: gnd,plume: plm,shaft: shf };
 };
 const mk3=()=>{ // 그리기 객체: 배치마다 InstancedBufferGeometry (같은 build() · rnd() 순서) → 앞 동체 · 꼬리 · 월드 Mesh
  const M=R3.mats=kit3(),VF=new Float32Array(V),IBv=new T3.InterleavedBuffer(VF,10);
  const A={ position: new T3.InterleavedBufferAttribute(IBv,3,0),normal: new T3.InterleavedBufferAttribute(IBv,3,3),color: new T3.InterleavedBufferAttribute(IBv,3,6),mat: new T3.InterleavedBufferAttribute(IBv,1,9) };
  const grp=n=>{ const g=new T3.Group(); g.name=n; g.matrixAutoUpdate=false; return g; };
  const root=R3.root=grp('cabin'),plane=R3.plane=grp('cabin.plane'),tail=R3.tail=grp('cabin.tail'),world=R3.world=grp('cabin.world'); root.add(plane,tail,world); root.visible=false; tail.visible=false;
  B.forEach((b,bi)=>{
   const idx=new T3.BufferAttribute(Uint32Array.from(X.slice(b.i0,b.i0+b.n)),1),sets=[[],[]];
   for (let k=0; k<b.c; k++) { const s=(b.f+k)*20; sets[IN[s+16]>1.5?1:0].push(s); }
   sets.forEach((L,wd)=>{ if (!L.length) return;
    const g=new T3.InstancedBufferGeometry(); for (const k in A) g.setAttribute(k,A[k]); g.setIndex(idx); g.instanceCount=L.length;
    const d=new Float32Array(L.length*20); L.forEach((s,i)=>{ for (let j=0; j<20; j++) d[i*20+j]=IN[s+j]; });
    if (bi===B.length-2&&wd) R3.trees={ d,n: L.length,mesh: null };// 나무 (common/pine 이 오면 바꿈)
    const ib=new T3.InstancedInterleavedBuffer(d,20); (R3.bd[bi]=R3.bd[bi]||[]).push({ d,ib }); for (const [n,o] of [['ia',0],['ib',4],['id',8],['ie',12],['it',16]]) g.setAttribute(n,new T3.InterleavedBufferAttribute(ib,4,o));
    g.boundingSphere=new T3.Sphere(new T3.Vector3(),1e4);
    for (const md of wd?[2]:[0,1]) {
     const m=new T3.Mesh(g,b.fl==2?M.glass:b.fl==4?M.ground:M.op); m.name='cabin#'+bi+'.'+md; m.userData.md=md; m.userData.fl=b.fl; m.frustumCulled=false; m.matrixAutoUpdate=false;
     m.castShadow=b.fl!=2&&!!(b.fl&1); m.receiveShadow=b.fl!=2; if (b.fl==2) m.renderOrder=2;
     (md==0?plane:md==1?tail:world).add(m); R3.meshes.push(m); if (R3.trees&&R3.trees.d===d) R3.trees.mesh=m;
    }
   });
  });
  const NPL=40,pg=new T3.InstancedBufferGeometry(),pk=new Float32Array(PLM.length*NPL*2); pg.setAttribute('position',new T3.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),3)); pg.setIndex([0,1,2,2,1,3]);
  for (let k=0; k<PLM.length; k++) for (let j=0; j<NPL; j++) { pk[(k*NPL+j)*2]=k; pk[(k*NPL+j)*2+1]=j; }
  pg.setAttribute('pk',new T3.InstancedBufferAttribute(pk,2)); pg.instanceCount=PLM.length*NPL;
  const pl=R3.plume=new T3.Mesh(pg,M.plume); pl.name='cabin.plume'; pl.frustumCulled=false; pl.matrixAutoUpdate=false; pl.renderOrder=4; pl.userData.fl=4; world.add(pl); R3.meshes.push(pl);
  { const P=[],SAv=[],I=[]; for (let k=0; k<104; k++) { const sd=k<52?1:-1,j=k<52?k:103-k,z=(j-25.5)*WP,c=[sd*R*cos(AC),CY+R*sin(AC)],tg=[-sd*sin(AC),cos(AC)],e=.075*R,f=.1;// 창 칸마다 사각 기둥 옆면 4 장 (창 테두리 → 해 반대쪽으로 늘림)
    const cn=[[-f,-e],[f,-e],[f,e],[-f,e]].map(([dz,dv])=>[c[0]+tg[0]*dv,c[1]+tg[1]*dv,z+dz]);
    for (let q=0; q<4; q++) { const A=cn[q],Bq=cn[(q+1)%4],b0=P.length/3; for (const [V0,t,u] of [[A,0,0],[Bq,0,1],[A,1,0],[Bq,1,1]]) { P.push(...V0); SAv.push(t,u,k,sd); } I.push(b0,b0+1,b0+2,b0+2,b0+1,b0+3); } }
   const sg=new T3.BufferGeometry(); sg.setAttribute('position',new T3.BufferAttribute(new Float32Array(P),3)); sg.setAttribute('sa',new T3.BufferAttribute(new Float32Array(SAv),4)); sg.setIndex(I);
   const sm3=R3.shaft=new T3.Mesh(sg,M.shaft); sm3.name='cabin.shaft'; sm3.frustumCulled=false; sm3.matrixAutoUpdate=false; sm3.renderOrder=3; sm3.userData.fl=0; plane.add(sm3); R3.meshes.push(sm3); }
  for (let k=0; k<104; k++) { const s=k*20+19,j=k<52?k:103-k; R3.U.sh.array[k<52?j:103-j]=IN[s]; }// 창 덮개: 창 칸 인스턴스 (build 첫 배치) 의 w → 쪽 (+X 0..51 · −X 52..103) · 칸 z 순
  G.scene.add(root);
  for (const mt of [M.op,M.glass,M.ground,M.plume,M.shaft]) { const o=R3.meshes.find(m=>m.material===mt); o&&G.warm(o); }// 재질 변형 하나씩 (워밍업 zoo)
  R3.ready=1; scv&&C.screen(scv);
 };
 const mkPine=g=>{ // common/pine (P13 공용 소나무, pine_a/b_lod1) → 추락 현장 나무 300 그루 (같은 자리 · 방위 · 크기) · 없으면 절차 나무 그대로
  const T=R3.trees; if (!g||!g.scene||!T||!T.mesh||!R3.ready) return;
  const TS=T3.TSL,root=g.scene; root.updateMatrixWorld(true); const cv=new Map(),made=[];
  const tm=mm=>{ if (!mm||!mm.map||!(mm.alphaTest>0)) return mm; let q=cv.get(mm); if (q) return q;// 바늘잎 카드: 먼 밉에서 알파가 뭉개지지 않게 밉 단계만큼 알파를 키움 (tkwair 와 같은 방법)
   const u=TS.uv(),im=mm.map.image||{},sz=TS.vec2(im.width||512,im.height||512),lod=TS.max(TS.log2(TS.max(TS.length(TS.dFdx(u.mul(sz))),TS.length(TS.dFdy(u.mul(sz))))),0);
   q=new T3.MeshStandardNodeMaterial(); for (const k of ['name','color','map','roughness','metalness','roughnessMap','metalnessMap','normalMap','normalScale','aoMap','emissive','alphaTest','side']) { const v=mm[k]; if (v===undefined||q[k]===undefined) continue; if (v&&(v.isColor||v.isVector2)) q[k].copy(v); else q[k]=v; }
   q.opacityNode=TS.texture(mm.map,u).a.mul(lod.mul(.3).add(1)); cv.set(mm,q); return q; };
  ['a','b'].forEach((sp,si)=>{
   const nd=root.getObjectByName('pine_'+sp+'_lod1')||root.getObjectByName('pine_'+sp+'_lod0'); if (!nd) return;
   const F=nd.matrixWorld.clone().invert(),idx=[]; for (let i=si; i<T.n; i+=2) idx.push(i);
   nd.traverse(o=>{ if (!o.isMesh||!o.geometry) return;
    const geo=o.geometry.clone(); geo.applyMatrix4(F.clone().multiply(o.matrixWorld));
    const m=new T3.InstancedMesh(geo,tm(o.material),idx.length),M=new T3.Matrix4(); idx.forEach((i,k)=>m.setMatrixAt(k,M.fromArray(T.d,i*20)));
    m.instanceMatrix.needsUpdate=true; m.computeBoundingSphere(); m.castShadow=true; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='cabin.pine.'+sp; m.userData.fl=5; R3.world.add(m); R3.meshes.push(m); made.push(m);
   });
  });
  if (made.length) { T.mesh.userData.off=1; R3.pine=made; G.warm(made[0]); }
 };
 const mkKit=g=>{ // skw/airliner_cabin (A4 영웅 키트) → 좌석 열 · 선반 · 산소 마스크 · 창 칸 · 덮개 · 갤리 · 화장실 (A4 배치 규칙) · 바꾼 절차 인스턴스는 flag 7 (좌석 화면만 남김) · 없으면 절차 객실 그대로
  if (!g||!g.scene||!R3.ready||!R3.am||R3.kit) return;
  const root=g.scene; root.updateMatrixWorld(true); const cv=new Map(),made=[],bd=R3.bd;
  const mt=mm=>{ let q=cv.get(mm); if (!q) { q=R3.am(mm,/cove_light|lens/.test(mm.name||'')); cv.set(mm,q); } return q; };
  const f32=g2=>{ for (const k in g2.attributes) { const a=g2.attributes[k]; if (a.isInterleavedBufferAttribute||!(a.array instanceof Float32Array)) { const n=a.count,z=a.itemSize,d=new Float32Array(n*z),gt=[a.getX,a.getY,a.getZ,a.getW]; for (let i=0; i<n; i++) for (let j=0; j<z; j++) d[i*z+j]=gt[j].call(a,i); g2.setAttribute(k,new T3.BufferAttribute(d,z)); } } return g2; };// 양자화 (정규화 int16) → float32 (변환 뒤 범위 넘침 막기)
  const geo=n=>{ const nd=root.getObjectByName(n); if (!nd) return null; const F=nd.matrixWorld.clone().invert(),out=[];
   nd.traverse(o=>{ if (!o.isMesh||!o.geometry||/ife_screen/.test(o.material&&o.material.name||'')) return; const g2=f32(o.geometry.clone()); g2.applyMatrix4(F.clone().multiply(o.matrixWorld)); out.push([g2,mt(o.material)]); });// 좌석 화면은 절차 화면 (뉴스 TV) 을 씀
   return out.length?out:null; };
  const mx=(p,yaw)=>new T3.Matrix4().fromArray(M4.trs(p,yaw,0,0,1));
  const put=(n,L,sub,lo)=>{ const P=geo(n),Q=lo?geo(lo):null; if (!P||!L.length) return 0;
   const fr=L.filter(m=>m.elements[14]>=TZ),af=L.filter(m=>m.elements[14]<TZ);// 추락: 앞 동체 / 꼬리 (파단 z) 로 나눔 · 평소엔 모두 앞 그룹
   for (const [gp2,arr,nc] of [[sub?sub[0]:R3.plane,fr,0],[sub?sub[0]:R3.plane,af,1],[sub?sub[1]:R3.tail,af,0]]) { if (!arr.length) continue;
    const set=Q?{ arr,hi: [],lo: [],key: null }:null;
    for (const [parts,w] of Q?[[P,'hi'],[Q,'lo']]:[[P,0]]) for (const [gm,mm] of parts) {
     const m=new T3.InstancedMesh(gm,mm,arr.length); arr.forEach((M,i)=>m.setMatrixAt(i,M)); m.instanceMatrix.needsUpdate=true; m.computeBoundingSphere();
     if (Q) m.frustumCulled=false; m.castShadow=!mm.transparent; m.receiveShadow=true; m.matrixAutoUpdate=false; m.name='cabin.kit.'+n+(w?'.'+w:''); m.userData.fl=1; if (nc) m.userData.nc=1;
     gp2.add(m); R3.meshes.push(m); made.push(m); if (set) set[w].push(m);
    }
    if (set) R3.lod.push(set);
   }
   return 1; };
  const mark=(bi,f)=>{ const L=[]; for (const r of bd[bi]||[]) { const n=r.d.length/20; for (let i=0; i<n; i++) { const o=i*20,v=f(r.d,o,i); if (v) { if (v!==2) L.push([r.d,o]); r.d[o+18]=7; } } r.ib.needsUpdate=true; } return L; };// f → 1 바꿈 (목록에) · 2 바꿈 (목록 없이)
  const port=(d,o)=>d[o]>0,near=(d,o)=>port(d,o)&&abs(d[o+14]-C.K.hole[2])<2.4;// 구멍 옆 창 칸 (좌현 z 2.8 ± 2.4) 은 절차 그대로 (구멍 찢김 · 그을음)
  const cl1=mark(0,(d,o)=>!near(d,o)),cells=cl1.map(([d,o])=>new T3.Matrix4().fromArray(d,o)); mark(1,(d,o)=>near(d,o)?0:2);
  const sh=cl1.map(([d,o])=>{ const t=(1-d[o+19])*.4; return new T3.Matrix4().fromArray(d,o).multiply(new T3.Matrix4().makeTranslation(-.238*t,.971*t,0)); });// 덮개: 옛 w (0 열림 · 1 닫힘) → 레일 따라 올림
  const rows=new Map(),hr=new Map(); mark(6,(d,o)=>{ const x=d[o+12],z=d[o+14],r=Math.round((Z1-z)/PZ),k=(x>0?1:-1)+':'+r,M=mx([(x>0?1:-1)*.98,0,z],0); if (x>0&&r>=10&&r<=12) { hr.set(k,M); d[o+18]=x>.9?8:9; return 0; } rows.set(k,M); return 2; });// 구멍 옆 좌현 10~12 열: 구멍 전엔 자산 좌석 · 구멍 뒤엔 절차 C 좌석만 (A·B 는 빨려 나감 · flag 8/9)
  const mk2=mark(7,()=>1).map(([d,o])=>new T3.Matrix4().makeTranslation(d[o+12],d[o+13],d[o+14])); mark(8,()=>2);
  const mg=R3.mg=[0,1].map(i=>{ const q=new T3.Group(); q.name='cabin.mask'+(i?'.t':''); q.matrixAutoUpdate=false; (i?R3.tail:R3.plane).add(q); return q; });
  const bins=[]; for (let k=0; k<15; k++) { const z=Z1+.22-.4-1.6*k; bins.push(mx([0,0,z],PI)); if (k!==5&&k!==6) bins.push(mx([0,0,z],0)); }// 좌현 5·6 칸 (구멍 천장판) 은 절차 선반
  let ok=0;
  ok+=put('window_bezel',cells); ok+=put('window_shade',sh); ok+=put('seat_row',[...rows.values()],0,'seat_row_lod1'); const h0=made.length; put('seat_row',[...hr.values()]); for (let i=h0; i<made.length; i++) made[i].userData.hl=1; ok+=put('oxygen_mask',mk2,mg);
  const bk=put('bin',bins),mn=put('galley',[mx([0,0,13.17],0),mx([0,0,-13.17],PI)])+put('lav',[mx([0,0,13.17],0),mx([0,0,-13.17],PI)]);
  R3.U.a.value.set(bk?1:0,mn?1:0,0,0); R3.kit=made;
  for (const q of new Set(made.map(m=>m.material))) { const o=made.find(m=>m.material===q); o&&G.warm(o); }
 };
 const ATX=['fabric','grass','dirt'].flatMap(k=>['common/'+k+'_c','common/'+k+'_orm']),APN='common/pine',AKT='skw/airliner_cabin';
 const load3=()=>{ // 공용 자산 (있을 때만): 타일 텍스처 → 자리 텍스처 교체 · 소나무
  if (!G.assets||!G.assets.has||!G.assets.load) return;
  const tx=ATX.filter(n=>G.assets.has(n)),pn=G.assets.has(APN)?[APN]:[],ak=G.assets.has(AKT)?[AKT]:[];
  if (tx.length+pn.length+ak.length) G.assets.load(tx.concat(pn,ak)).then(r=>{
   tx.forEach((n,i)=>{ const t=r[i],k=n.slice(7).replace(/_c$/,''); if (t&&t.isTexture&&R3.tx&&R3.tx[k]) R3.tx[k].value=t; });
   if (pn.length) try { mkPine(r[tx.length]); } catch (e) { G.err('[3D] cabin pine '+(e.stack||e)); }
   if (ak.length) try { mkKit(r[tx.length+pn.length]); } catch (e) { G.err('[3D] cabin kit '+(e.stack||e)); }
  });
 };
 const TRm=T3?new T3.Matrix4().fromArray(TR):null;
 const sync3=()=>{ // prepare: CPU 상태 → Three (새 객체 없음 · 렌더러 호출 없음)
  if (!R3.ready) return;
  const on=!!C.on,cr=!!S.crash; R3.root.visible=on; if (!on) return;
  R3.plane.matrix.fromArray(C.M); R3.tail.matrix.fromArray(C.M).multiply(TRm); R3.plane.matrixWorldNeedsUpdate=R3.tail.matrixWorldNeedsUpdate=true; R3.tail.visible=cr;
  for (const m of R3.meshes) m.visible=!m.userData.off&&(m.userData.fl<4||cr)&&!(cr&&m.userData.nc)&&!(m.userData.hl&&UB[32]>.5);
  R3.U.im.value.fromArray(IM);
  if (R3.mg) { const y=(1-UB[34])*.8,v=UB[34]>=.01; for (const q of R3.mg) { q.matrix.makeTranslation(0,y,0); q.matrixWorldNeedsUpdate=true; q.visible=v; } }// 산소 마스크: 내려옴 (옛 tf 와 같은 +Y .8 · 0 이면 숨김)
  if (R3.lod.length&&G.cam) { const c=G.cam.pos,cz=IM[2]*c[0]+IM[6]*c[1]+IM[10]*c[2]+IM[14],key=Math.round(cz*2);// 좌석 LOD: 카메라 (기체 z) 6 m 안 = 원본 · 밖 = lod1 (열 단위 · 반 m 넘을 때만 다시 씀)
   for (const st of R3.lod) { if (st.key===key) continue; st.key=key; let a=0,b=0;
    for (const M of st.arr) { const near=abs(M.elements[14]-cz)<6; for (const m of near?st.hi:st.lo) m.setMatrixAt(near?a:b,M); near?a++:b++; }
    for (const m of st.hi) { m.count=a; m.instanceMatrix.needsUpdate=true; } for (const m of st.lo) { m.count=b; m.instanceMatrix.needsUpdate=true; } } }
  const U=R3.U; U.s.value.fromArray(UB,32); U.t.value.fromArray(UB,36); U.h.value.fromArray(UB,40);
  const d=G.U&&G.U.sunDir?G.U.sunDir.value:null; if (d) U.ls.value.set(IM[0]*d.x+IM[4]*d.y+IM[8]*d.z,IM[1]*d.x+IM[5]*d.y+IM[9]*d.z,IM[2]*d.x+IM[6]*d.y+IM[10]*d.z).normalize();
 };
 G.register('cabin',{
  init() {
   try { build(); } catch (e) { G.err('cabin build '+(e.stack||e)); }
   if (T3&&G.scene) try { mk3(); load3(); } catch (e) { G.err('[3D] cabin '+(e.stack||e)); }
   V=X=IN=0;
  },
  update(dt) { // 상태 추종: 구멍·마스크·기어·전원
   const t=G.time;
   h+=cl(S.hole-h,-dt*4,dt*4); mk+=cl(S.masks-mk,-dt*1.5,dt*1.5);
   if (S.gear) gt=0; else if (pg) gt=1e-3; else if (gt) gt+=dt; pg=S.gear;
   UB.set(C.M); UB.set(S.crash?M4.mul(C.M,TR):C.M,16);
   UB.set([h,S.power<1?S.power*(.7+.3*sin(t*43)*sin(t*12.7))*(sin(t*3.1)+sin(t*7.7)>1.4?.15:1):1,mk*mk*(3-2*mk),S.crash,
    S.tv,gt?4.9*gt*gt:S.gear&&S.gearDown?0:1e3,S.crash?TZ:-99,0,...C.K.hole,1.15],32);
  },
  prepare() { try { sync3(); } catch (e) { G.err('[3D] cabin '+e); R3.ready=0; } } // C.on = false: 다른 스토리 장면에서는 여객기·추락 현장을 그리지 않음
 },'story');
}
