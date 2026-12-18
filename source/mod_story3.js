'use strict';
/* STORY 3 — 북한 주석궁 : 다시 지금 북한으로 (조선민주주의인민공화국편) · 흐름 · 1인칭 · 단검/투척단검 호위전 · 엔딩
   1.06 (EXT): 두 전투 구간은 고혁명 조작 (동무 1인칭 · 백두산 권총만) — 리충성은 따라오는 AI (체력). 장면 · 대사는 리충성 시점 그대로 */
{
  const PP=G.people,{sin,cos,atan2,hypot:H,min:mn,max:mx,abs:ab,PI}=Math,cl=G.clamp,R=Math.random;
  const dif=(k,d=1)=>G.diff&&G.diff[k]!=null?G.diff[k]:d;// 난이도 (mod_story 의 G.diff · d = 1.05 의 값 = 쉬움): dmg 적 총탄 피해 · aim 'me' 적의 명중 확률 · re 'me' 적의 반응 지연 · regen 회복 [몇 초 뒤, 초당 HP] — 적 체력은 그대로 (단검 · 뒤찌르기)
  const BEATS=['meet','leave','storm','call','escort','escort2','office','ambush','shot','end'];
  const XBEATS=[];// 1.06 (CONTRACT v9): 새 장면(beat) 없음 — 새 구간은 'escort' · 'escort2' 의 '?seg' 관문 안 단계 PH3 (아래 1.06 확장) → BEATS · 대본 그대로
  const EXT=()=>G.params.get('ext')!=='0';// ?ext=0 → 1.05 흐름 그대로 (새 단계 · 체크포인트 · 단검 높이 검사 없음)
  const ME='리충성 최고령도자';
  // 대본: [화자,대사,연출?] / '*' 해설 / '!' 연출,대기초 / '?' 조작 관문 / '@' 장면. 괄호 지문은 연출로만 (대사칸에 쓰지 않음)
  const SC=[
    ['@','meet'],['!','card',4.6],['!','fade',1.2],
    ['*','리충성은 자신의 누나가 남한을 침략하는 것이 내키지 않는다.'],
    ['*','그래서 리충성은 대회의를 시작한다'],
    ['!','seat',1.6],
    [ME,'동무들, 폭력을 쓰고 싶소 비폭력적으로 해결하고 싶소?'],
    ['고위간부들','당연히 비폭력적아닙네까?'],
    [ME,'그러면 지금 조선이 남조선을 침략하는 것에 어떻게 생각하오?'],
    ['고위간부 4','전쟁을 멈추고 서로 평화적으로 해결해야합네다.'],
    ['고위간부 2','맞는 말이오.'],
    ['고위간부 3','그러려면 리옥선 동지를 막아야 하는데...'],
    ['고위간부 2','흠..'],
    [ME,'그럼 이만 회의를 마치겠소.'],
    ['@','leave'],['!','stand',1.2],['?','leave'],// (리충성이 나간다)
    ['@','storm'],['!','storm',2.8],['!','shots',4.2],['!','',1.4],// (부하들이 들이닥친다) (총소리 여러발 — 화면 밖)
    ['@','call'],['!','danger',1.5],['!','koin',.5],// (리충성도 위험에 처한다) (고혁명이 외친다)
    ['고혁명','리충성 동지! 빨리 이쪽으로 오십시오!'],
    [ME,'알갔소!'],
    ['!','run',0],['?','toko'],// (고혁명한테 뛰어간다)
    ['@','escort'],
    ['고혁명','저를 따라오십시오. 경호해드리겠습네다.'],
    [ME,'알갔소.'],
    ['!','fight1',0],['?','seg'],
    ['@','escort2'],
    ['고혁명','집무실까지 경호해드리겠습네다.'],
    [ME,'고맙소.'],
    ['!','fight2',0],['?','seg'],
    ['@','office'],['!','arrive',0],['?','office'],['!','bye',3.6],// (집무실 도착, 고혁명은 돌아간다)
    ['@','ambush'],['!','grab',3.4],['!','okin',2.6],// (양쪽 팔이 잡히고 무릎 꿇린다)
    [ME,'누이! 이게 무슨 정신나간 짓이오!'],
    ['리옥선','조선은 강한 독재자가 필요하오.'],
    [ME,'틀렸소! 우린 공화국이 락원이 되길 바래서 반역을 한거잖소?'],
    ['리옥선','이게 바로 락원으로 가는 길이오.'],
    ['@','shot'],['!','raise',1.3],['!','burst',.7],// (고혁명이 나타난다)
    ['고혁명','멈추시오!'],
    ['!','fire',4.2],// (이미 방아쇠를 당겼다) — 총성과 함께 암전
    ['@','end'],['!','end',0],
  ];
  const COL={[ME]:'#f0dfb2','고혁명':'#ffc27a','리옥선':'#ff8b7a'},WHO={'고혁명':'ko','리옥선':'ok','고위간부 2':1,'고위간부 3':2,'고위간부 4':3,'고위간부들':'all'};
  const S={on:0,beat:'',line:-1,t:0,i:0,nx:0,cm:'fp',g:null,gt:0,walk:0,fix:null,fixF:0,fixR:1.8,mv:0,spk:null,lineEnd:0,bk:0,bkT:0,bkR:2,sh:0,lock:0,
    fight:0,seg:0,ki:0,kend:0,waves:{},segDone:0,arm:0,dead:0,dm:0,dmR:.6,dof:0,dofR:.8,kf:0,kfT:0,kills:0,ns:0,held:0,hu:0,hm:0,
    ko:0,ab:0,tr:[],vsT:0,vsp:null,vg:null,vgT:0,vmv:0,win:0,v:0,run:0,brun:0,bf:0};// ko 1.06 고혁명 조작 중 · ab 무기 묶음 · tr 플레이어 발자국 · vs/vg 리충성 막힘 · 목표 · win 집무실로 들어가기 시작 · v/run 무기 퍼짐
  const me={p:[0,0,0],yaw:0,pit:0,bob:0,bA:0,eh:1.62,ehT:1.62,ehR:2,hp:100,ht:-9,sw:[0,0],y0:0,j:{},jo:0,cr:0};// j 점프 상태 (G.people.hop) · jo 카메라 높이 보정 · cr 앉기 (고혁명 조작)
  const kn={n:6,cd:0,sa:0,ta:0,fly:[],fl:[]};
  const W={o:[],storm:[],amb:[]},E=[],wait=[],ui={};
  const later=(s,f)=>wait.push([S.t + s,f]);
  const L=(p,rgb,I,r)=>G.addLight(p,rgb,I*4,r,2*mx(G.dt,1e-3));// 한 프레임 점광
  const $=id=>document.getElementById(id);
  const sfx=(n,o)=>{try {G.sfx.play(n,o);} catch (e){}};

  /* ── 주석궁 계약 (없으면 대체 배치: 회의실 → 복도 → 집무실) ── */
  const FK=(()=>{
    const seats=[];for(let i=0;i<3;i++) for(const s of [1,-1]) seats.push([s*1.5,.47,-2.2 + i*2.2,s>0?-PI/2:PI/2]);
    return{meet:{centre:[0,0,0],seats,head:[0,.47,-4.4,0],doors:[0,0,6,0]},
      path:[[0,0,7.6],[0,0,12],[0,0,17],[0,0,22],[5,0,24],[11,0,24],[17,0,24],[22,0,26],[24,0,31],[24,0,36],[24,0,40]],
      ko:[3,0,21.5,-PI/2],spawns:[[-3,0,14,PI/2],[3,0,16,-PI/2],[-3,0,26,PI],[8,0,27,PI],[14,0,21,0],[20,0,21,0],[27,0,28,-PI/2],[21,0,33,PI/2],[27,0,37,-PI/2],[0,0,27,PI],[21,0,38,PI/2]],
      office:{door:[24,0,41.5,0],centre:[24,0,45],desk:[24,0,48,PI],kneel:[24,0,44.8,0],ok:[24,0,46.8,PI],ambush:[[21.6,0,43,PI/2],[26.4,0,43,-PI/2],[22.4,0,48,PI]]},
      storm:[[-4,0,-2,PI/2],[4,0,-2,-PI/2],[-4,0,2,PI/2],[4,0,2,-PI/2]]};
 })();
  const PL=()=>G.palace||{};
  const K=()=>{const k=PL().K;return k&&k.meet&&k.meet.head&&k.path&&k.path.length>3&&k.office&&k.office.kneel?k:FK;};
  function pc(f,...a){const v=PL();try {return typeof v[f]==='function'&&v.K?v[f](...a):undefined;} catch (e){G.err('[story3] palace.' + f + ' ' + e);}}
  const gnd=(x,z)=>{const y=pc('ground',x,z);return Number.isFinite(y)?y:0;};
  const col=(p,r)=>{const q=pc('collide',p,r);return q&&Number.isFinite(q[0])&&Number.isFinite(q[2])?[q[0],gnd(q[0],q[2]),q[2]]:[p[0],gnd(p[0],p[2]),p[2]];};
  const wray=(o,d,m)=>{const t=pc('ray',o,d,m);return Number.isFinite(t)?mn(t,m):m;};
  const room=p=>pc('room',p)||'';
  const fw=y=>[sin(y),0,cos(y)];
  const dxz=(a,b)=>H(a[0] - b[0],a[2] - b[2]);
  const yawTo=(a,b)=>atan2(b[0] - a[0],b[2] - a[2]);
  const wrap=a=>atan2(sin(a),cos(a));
  const at=(q,dy=0)=>[q[0],gnd(q[0],q[2]) + dy,q[2]];
  const seat=q=>at(q,q[1]>.2&&q[1]<.8?q[1]:.47);// 의자: 좌판 위 엉덩이 점
  const lerp3=(a,b,u)=>[a[0] + (b[0] - a[0])*u,a[1] + (b[1] - a[1])*u,a[2] + (b[2] - a[2])*u];
  const nrm=v=>{const l=H(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l];};
  const los=(a,b)=>{const d=[b[0] - a[0],b[1] - a[1],b[2] - a[2]],l=H(...d)||1;return wray(a,[d[0]/l,d[1]/l,d[2]/l],l)>=l - .25;};
  const eyeMe=()=>[me.p[0],me.p[1] + me.eh + (me.j.y||0),me.p[2]];// 점프 중이면 올라간 눈 (적의 조준 · 시야 · 단검도 같은 눈)
  const look=()=>[sin(me.yaw)*cos(me.pit),sin(me.pit),cos(me.yaw)*cos(me.pit)];
  const eye=P=>{try {return PP.eye(P);} catch (e){return[P.p[0],P.p[1] + 1.6,P.p[2]];}};
  // 문: 바깥 방향 (회의실 중심 → 문) · 집무실 안쪽 방향 (문 → 집무실 중심)
  const dir2=(a,b)=>{const x=b[0] - a[0],z=b[2] - a[2],n=H(x,z)||1;return[x/n,0,z/n];};
  const mOut=()=>dir2(K().meet.centre,K().meet.doors);
  const offAt=(p,d,s,side=0)=>at([p[0] + d[0]*s - d[2]*side,0,p[2] + d[2]*s + d[0]*side]);
  const oIn=()=>dir2(K().office.door,K().office.centre);
  const near=p=>{const P=K().path;let b=0,bd=1e9;P.forEach((q,i)=>{const d=dxz(q,p);if(d<bd){bd=d;b=i;}});return b;};
  function navTo(p,g){// 보이면 곧장, 아니면 경로점을 따라
    if(los([p[0],p[1] + 1.1,p[2]],[g[0],gnd(g[0],g[2]) + 1.1,g[2]])) return g;
    const P=K().path,a=near(p),b=near(g);
    if(dxz(p,P[a])>1) return P[a];
    return P[a + Math.sign(b - a)]||g;
 }
  function nav2(p,g){// 1.06 (EXT 적 · 봇): navTo 와 같되 다음 경로점이 보이면 지금 경로점을 건너뜀 — 경로점 1 m 둘레에서 앞뒤로 오가며 멈추는 일 막기
    const e=[p[0],p[1] + 1.1,p[2]];if(los(e,[g[0],gnd(g[0],g[2]) + 1.1,g[2]])) return g;
    const P=K().path,a=near(p),s=Math.sign(near(g) - a),n=P[a + s];
    if(!s) return dxz(p,P[a])>.5?P[a]:g;
    if(n&&los(e,[n[0],gnd(n[0],n[2]) + 1.1,n[2]])) return n;
    return dxz(p,P[a])>1?P[a]:n||g;
 }
  function doors(){const s=PL().S;return s&&s.doors;}

  /* ── 인물 ── */
  const add=(k,o)=>PP.add(k,Object.assign({pose:'stand',gun:0},o));
  const KG=()=>EXT()&&G.gunModels&&G.gunModels.bds?'bds':'pistol';// 1.06: 고혁명의 권총 = 백두산 권총 모델 (mod_guns R.bds · 없거나 ?ext=0 이면 옛 'pistol')
  function walk(P,pts,sp,done,pose){P.wp=pts.map(q=>q.slice());P.sp=sp;P.done=done;P.wpose=pose||'walk';P.pose=P.wpose;P.vis=true;P.stk=0;}
  function stage(n){// n = 장면 번호: 그 장면 시작 상태를 배치
    const k=K(),m=k.meet,c=m.centre;
    PP.clear();W.o=[];W.storm=[];W.amb=[];E.length=0;PXM.clear();wait.length=0;kn.fly.length=0;kn.fl.length=0;kn.n=6;
    S.dm=n===1||n===2?1:0;S.dof=n===6?1:0;const d=doors();if(d){d.meet=S.dm;d.office=S.dof;}
    if(n<4) m.seats.slice(0,6).forEach((q,i)=>{// 고위간부: 다른 얼굴 · 회의 중엔 의자에 앉음
      const P=add('suit',{p:seat(q),yaw:q[3],pose:'sitchair',seed:11 + i*17,look:at(c,1.1)});
      if(n>=3){P.vis=false;P.dead=true;}W.o.push(P);
   });
    W.me=add('suit',{p:seat(m.head),yaw:m.head[3],pose:'sitchair',seed:5,vis:false});// 시작 장면에서만 보이는 리충성
    const kp=n>=5?k.path[S.mid=mid()]:k.ko;
    W.ko=add('nko',{p:at(kp),yaw:kp[3]||0,gun:KG(),seed:23,vis:n>=4&&n<7});
    W.ok=add('nkf',{p:at(k.office.ok),yaw:k.office.ok[3],seed:71,vis:n>=8});
    k.office.ambush.slice(0,2).forEach((q,i)=>W.amb.push(add('nk',{p:at(q),yaw:q[3]||0,gun:'ak',seed:41 + i*9,vis:n>=8})));
    // 플레이어
    const o=mOut(),path=k.path;let st,yw;
    if(n<=1){st=offAt(m.head,dir2(m.head,c),.15);yw=yawTo(m.head,c);}
    else if(n<=3){st=offAt(m.doors,o,1.6);yw=atan2(o[0],o[2]);}
    else if(n===4){const q=k.ko,j=near(q);st=offAt(q,dir2(q,path[dxz(q,path[j])>1?j:mx(0,j - 1)]),1.4);yw=yawTo(st,path[mn(near(q) + 1,path.length - 1)]);W.ko.p=at(q);W.ko.yaw=yawTo(q,st);}
    else if(n===5){const a=path[S.mid],b=path[mx(0,S.mid - 1)];const u=dir2(a,b);st=offAt(a,u,2.6);yw=yawTo(st,a);W.ko.yaw=yawTo(b,a);}
    else if(n===6){const N=path.length - 1;W.ko.p=at(path[N - 1]);st=offAt(path[N - 1],dir2(path[N - 1],path[N - 2]),2.5);yw=yawTo(st,path[N]);}
    else if(n===7){st=at(k.office.centre);yw=yawTo(st,k.office.ok);}
    else {st=at(k.office.kneel);yw=yawTo(st,k.office.ok);}
    me.p=st;me.yaw=yw;me.pit=n?-.04:-.12;me.eh=me.ehT=n<=1?1.2:n>=8?1.04:1.62;me.hp=100;me.ht=-9;me.y0=yw;me.j={};me.jo=0;
    S.walk=n>=1&&n<=6&&n!==2?1:0;if(n===1) S.walk=0;
    S.lock=n>=7?1:0;S.held=n>=8?1:0;S.fix=null;S.fight=0;S.arm=n>=4&&n<=6?1:0;S.dead=0;S.segDone=0;S.sh=0;
    if(S.held) held(1);
    PP.fp.on=0;
 }
  const mid=()=>{const k=K(),a=near(k.ko),N=k.path.length - 2;return a + mx(1,Math.round((N - a)*.5));};
  function held(now){// 양팔을 잡은 두 부하: 무릎 꿇은 리충성 양옆
    const f=fw(me.yaw);
    W.amb.forEach((P,i)=>{const s=i?-1:1,q=at([me.p[0] - f[2]*s*.5 - f[0]*.18,0,me.p[2] + f[0]*s*.5 - f[2]*.18]);
      if(now) P.p=q;else P.p=lerp3(P.p,q,mn(1,G.dt*6));P.yaw=me.yaw;P.vis=true;P.wp=null;P.pose='grip';P.gun='ak';
      P.look=[me.p[0] - f[2]*s*.2,me.p[1] + me.eh - .3,me.p[2] + f[0]*s*.2];});
 }

  /* ── 적 · 고혁명 ── */
  const VN=65010,KN=65011,PXM=new Map();let nidN=0;// 1.10 온라인 (스토리 3 전투): 리충성 · 고혁명 고정 번호 · 손님: 방장 적 번호 → 대리
  function spawnE(q,k){
    const P=add('nk',{p:at(q),yaw:q[3]||0,gun:'ak',seed:300 + (S.ns++)*13 % 997,pose:'run'}),e={P,k,st:0,t:1,ft:0,fb:0,life:0,shots:0};
    E.push(e);NGH()&&(e.nid=nidN=nidN % 60000 + 1);return e;// 온라인 방장: 적 번호 (손님 대리)
 }
  function wave(i){// 고혁명이 경로점 i 에 이르면: 앞쪽(고혁명 몫) · 옆/뒤(놓친 적, 플레이어 몫)
    if(NGG()) return;// 온라인 손님: 적은 방장만 만듦
    const w=S.waves[i];if(!w) return;delete S.waves[i];
    const k=K(),P=k.path,ah=P[mn(i + 2,P.length - 1)],sp=(k.spawns&&k.spawns.length?k.spawns:FK.spawns),used=new Set();
    const V=VIP().p,pick=(ref,dk,dp,far)=>{let b=null,bd=1e9;for(const q of sp){if(used.has(q)) continue;const d=dxz(q,ref);if(dxz(q,V)<dk||anyP(p=>dxz(q,p)<dp)||d>far) continue;if(d<bd){bd=d;b=q;}}b&&used.add(b);return b;};// V 고혁명 (고혁명 조작 중이면 리충성) · 1.11 온라인: 누구 곁에도 바로 나오지 않음
    for(let j=0;j<w[0];j++){
      let q=pick(ah,5,6,30);if(!q){const a=P[mn(i + 3,P.length - 1)],u=dir2(P[i],a);q=[a[0] - u[2]*(j - .5)*1.6,0,a[2] + u[0]*(j - .5)*1.6,yawTo(a,P[i])];}
      const e=spawnE(q,'ko'),u=dir2(q,ah);e.to=col([q[0] + u[0]*1.3,0,q[2] + u[2]*1.3],.3);
   }
    for(let j=0;j<w[1];j++){const q=pick(me.p,0,4.5,24)||pick(me.p,0,3,1e9);if(q){const e=spawnE(q,'me');e.t=1.2;}}
 }
  let dK3=0;// 1.12 쓰러진 차례 (시신 한도 xCorpse 는 오래된 시신부터 — 나온 차례면 일찍 나와 방금 쓰러진 적 · 수갑 찬 무릎 모습이 바로 사라짐)
  function kill(e,by){const P=e.P;P.hp=0;P.dead=true;P.pose='dead';P.aim=null;P.look=null;e.dK=++dK3;S.kills++;NGH()&&G.coop.k3(e,by==null?-1:by);}// by 온라인: 잡은 사람 (0 방장 · 손님 번호 · −1 리충성 · 고혁명 · 몰이)
  function hurt(d,from,self){// 적 총탄 ('me' 적만 — shoot): 회복(5초 뒤)은 그대로 · self (1.12) 내 수류탄 · 화염병 = 난이도 · 봇 배율 없음
    if(S.dead||S.beat==='end'||S.dn||S.iv>S.t) return;// dn · iv 온라인 손님: 쓰러짐 · 다시 일어난 뒤 3초 무적 (혼자 할 때는 없음)
    me.hp-=self?d:d*(S.bot?.35:1)*dif('dmg');me.ht=S.t;S.hu=1;S.sh=mx(S.sh,.25);
    if(me.hp<=0&&NGG()) return gDown();// 온라인 손님: 방장 게임은 그대로 · 10초 뒤 다시
    if(me.hp<=0){me.hp=0;S.dead=1;S.walk=0;xCard(0);ui.fd&&(ui.fd.style.display='grid');NGH()&&G.coop.f3(0);document.pointerLockElement&&document.exitPointerLock();sfx('gun',{gain:.6,rate:.6});if(S.bot) later(1.6,retry);}
 }
  function retry(){if(!S.dead||NGG()&&S.hf) return;ui.fd&&(ui.fd.style.display='none');NGH()&&G.coop.jump3(S.seg===2?'escort2':'escort',EXT()&&PH3.includes(S.cp)?{cp:{ph:S.cp}}:undefined);// 온라인: 방장 실패 카드는 방장만 다시 하기 → 모두 같은 체크포인트
    if(EXT()&&PH3.includes(S.cp)) resume(S.cp);else go(S.seg===2?'escort2':'escort');}// 1.06: 체크포인트 = 그 단계 시작 (대사 없이)
  const pHit=()=>(S.bot?.18:.3)*dif('aim');// 'me' 적 한 발의 명중 확률 × 난이도 aim
  const react=()=>(1.1 + R()*.6)*dif('re');// 'me' 적이 멈춰 서서 첫 발까지 (× 난이도 re) — 고혁명 몫('ko') · 위험('th')은 그대로
  /* ── 스토리 3 전투 (1.10 온라인 · 방장): 적이 노리는 사람 = 보이는 사람 누구든 (방장 · 손님 모습) · 손님이 맞으면 그 손님에게 (그 손님의 hurt) · 쓰러진 손님은 10초 뒤 다시 ── */
  function pT(e,ey){// 'me' 몫 표적의 눈: 혼자 = 나 · 온라인 방장 = 보이는 사람 (가장 가까운 사람 .65 · 아니면 아무나 · .5초마다 다시) · 아무도 안 보이면 가장 가까운 사람 — e.tp = 고른 사람 (0 = 방장)
    if(!NGH()) return eyeMe();
    const L=[];S.dead||L.push({pid:0,e:eyeMe()});for(const r of G.coop.ps3()) L.push({pid:r.pid,e:[r.p[0],r.p[1] + 1.62 - XT.vip.crE*(r.cr||0),r.p[2]]});
    if(!L.length){e.tp=0;return eyeMe();}
    let c=L.find(x=>x.pid===e.tp);
    if(!c||(e.tpT=(e.tpT||0) - G.dt)<=0){
      e.tpT=.5;const by=(a,b)=>dxz(a.e,ey) - dxz(b.e,ey),v=L.filter(x=>los(ey,x.e)).sort(by);
      c=v.length?(R()<.65?v[0]:v[(R()*v.length)|0]):L.sort(by)[0];
    }
    e.tp=c.pid;return c.e;
 }
  const pHurt=(e,d,o)=>NGH()&&e.tp>0?G.coop.d3(e.tp,d,o):hurt(d);// 적 총탄이 사람을 맞힘: 손님 → 그 손님에게 · 아니면 나 (혼자 = hurt 그대로)
  /* ── 1.11 온라인 방장: 관문 · 호위 경로점 · 리충성 따라가기는 들어와 있고 쓰러지지 않은 사람 누구든 (손님이 앞서가도 열림 · 아무도 끌려오지 않음) — 혼자 = 나 그대로 ── */
  const r2=v=>+(+v).toFixed(2);// 보낼 숫자 (소수 둘째 자리)
  let pF=-1,pL=[];const ps=()=>{if(pF!==G.frame){pF=G.frame;pL=G.coop.ps3();}return pL;};// 프레임마다 한 번: 손님 목록 (G.coop.ps3)
  const anyP=f=>f(me.p)||NGH()&&ps().some(r=>f(r.p));// 그 조건을 만족하는 사람이 있는가 (혼자 = f(me.p))
  const who=f=>f(me.p)?me:NGH()&&ps().find(r=>f(r.p))||null;// 그 조건을 만족하는 사람 {p, yaw} (나 먼저 · 혼자 = 나 또는 없음)
  const V3C={n:0,g:0,h:0};// 1.11 시험: 손님이 받은 'v3' (단검 · 반짝 · 자국)
  const VL={pid:0,c:-1,ct:0};// 온라인 방장: 리충성이 따라가는 사람 (0 = 방장) · 바꿀 후보 · 그 후보가 3 m 넘게 더 가까웠던 시간
  function lead(Lr,dt){// 리충성이 따라갈 사람 {p, yaw}: 혼자 = 나 · 온라인 방장 = 쓰러지지 않은 가장 가까운 사람 (다른 사람이 3 m 넘게 더 가까운 채 1초 → 바꿈 · 떨지 않게)
    if(!NGH()) return me;
    const L=[];S.dead||L.push({pid:0,p:me.p,yaw:me.yaw});for(const r of ps()) L.push({pid:r.pid,p:r.p,yaw:r.yaw});
    if(!L.length) return me;
    const d=x=>dxz(x.p,Lr.p),n=L.reduce((a,b)=>d(b)<d(a)?b:a,L[0]),c=L.find(x=>x.pid===VL.pid),to=x=>{VL.pid=x.pid;VL.c=-1;VL.ct=0;S.tr=[];S.vg=null;return x;};
    if(!c) return to(n);// 따라가던 사람이 쓰러짐 · 자리 비움 · 나감 → 지금 가장 가까운 사람
    if(n===c||d(n)>d(c) - 3){VL.c=-1;VL.ct=0;return c;}
    if(VL.c!==n.pid){VL.c=n.pid;VL.ct=0;}VL.ct+=dt;
    return VL.ct>=1?to(n):c;
 }
  function gDown(){// 온라인 손님이 쓰러짐: 카드 (다시 하기 대신 남은 초) · 몸은 쓰러짐 (방장 적이 노리지 않음) — 방장 게임 · 실패는 그대로
    me.hp=0;S.dn=1;S.dnT=0;S.dnN=-1;me.ehT=.45;sfx('gun',{gain:.6,rate:.6});
    const f=ui.fd;if(!f) return;const b=f.querySelector('b'),s=f.querySelector('small');b&&(b.textContent='전사');s&&(s.textContent=S.ko?'고혁명이 쓰러졌다':'리충성이 쓰러졌다');X.cf=1;
    dnUI(1);f.style.display='grid';
 }
  function dnUI(on){const f=ui.fd;if(!f||!on&&!f._dn) return;f._dn=on;const b=f.querySelector('button'),s=f.querySelectorAll('small')[1];b&&(b.style.display=on?'none':'');on||s&&(s.textContent='Enter');}// 쓰러짐 카드 ↔ 실패 카드 (다시 하기 버튼 · Enter)
  function dnStep(dt){// 손님 쓰러짐: 10초 → 리충성(없으면 방장) 곁에서 다시 · 체력 100 · 3초 무적
    if(!S.dn||S.dead) return;
    S.dnT+=dt;const n=mx(1,Math.ceil(10 - S.dnT)),s=ui.fd&&ui.fd.querySelectorAll('small')[1];if(n!==S.dnN&&s){S.dnN=n;s.textContent=n + '초 뒤 집결지에서 다시';}
    if(S.dnT<10&&S.arm) return;// 전투가 끝나 장면으로 넘어가면 그 자리에서 바로
    S.dn=0;dnUI(0);ui.fd&&(ui.fd.style.display='none');me.hp=100;me.ht=-9;me.ehT=1.62;S.iv=S.t + 3;if(!S.arm) return;
    const h=S.ko&&W.me&&W.me.vis?W.me.p:G.coop.at3(0);if(h){const a=R()*2*PI;me.p=col([h[0] + sin(a)*1.4,me.p[1],h[2] + cos(a)*1.4],.3);}
    G.lobby&&G.lobby.toast('집결지에서 다시 · 3초간 무적');
 }
  function shoot(e,T,tk){// 적 사격: 'me' 만 명중 가능 · 1.06 고혁명 조작: 'ko' 몫도 — 리충성(tk, .22 × aim) 또는 플레이어 (pHit × XT.vip.pk)
    let m;try {m=PP.muzzle(e.P);} catch (x){m=[...eye(e.P),0,0,1];}
    const ph=e.k==='me'?pHit():e.k==='ko'&&S.ko?tk?XT.ko.hit*dif('aim'):pHit()*XT.vip.pk:0,o=[m[0],m[1],m[2]],hit=ph>0&&R()<ph;
    let d=nrm([T[0] - o[0],T[1] - .2 - o[1],T[2] - o[2]]);
    if(!hit){const s=e.k==='ko'?.05:.09;d=nrm([d[0] + (R() - .5)*s,d[1] + (R() - .3)*s,d[2] + (R() - .5)*s]);}
    try {G.fx.tracer(o,d,320,0);G.fx.burst('muzzle',o,{size:.025,dir:d});
      if(!hit){const t=wray(o,d,60);if(t<60){const q=[o[0] + d[0]*t,o[1] + d[1]*t,o[2] + d[2]*t];G.fx.burst('hit',q,{size:.1});NGH()&&G.coop.v3('h',q.map(r2));}}// 1.11 온라인 방장: 총탄 자국을 손님 화면에도 ('v3' 보기만)
   } catch (x){}
    L(o,[1,.7,.35],1.1,3.5);sfx('rifle',{pos:o,gain:.6});// 총구 섬광: 쏘는 사람을 가리지 않게
    if(hit) tk?koHurt(kDmg()):pHurt(e,9 + R()*5,o);
 }
  function foes(dt){
    for(const e of E){
      const P=e.P;if(P.dead) continue;
      e.life+=dt;
      if(e.x){foeX(e,dt);continue;}// 1.06 단계의 적 (종류 · 고혁명 사격)
      const mine=e.k!=='ko',ey=eye(P);let T=mine?pT(e,ey):eye(VIP()),tk=0;// pT 온라인 방장: 보이는 사람 누구든 (혼자 = eyeMe)
      if(!mine&&S.ko){if(los(ey,T)) tk=1;else T=pT(e,ey);}// 고혁명 조작: 'ko' 몫은 보이면 리충성, 아니면 플레이어
      const see=los(ey,T),d=dxz(P.p,T);
      if(e.st===0){// 접근: 고혁명 몫은 문에서 한 발, 플레이어 몫은 보일 때까지 달려옴
        let g=e.k==='ko'?(e.life>5&&!see?navTo(P.p,VIP().p):e.to||P.p):see&&d<(e.k==='th'?40:8.5)?null:navTo(P.p,T);
        if(!g||dxz(P.p,g)<.3){if(e.k!=='ko'||see||e.life>9){e.st=1;e.t=e.k==='me'?react():.6 + R()*.6;}else e.to=null;}
        else {const dx=g[0] - P.p[0],dz=g[2] - P.p[2],l=H(dx,dz)||1,s=mn(l,(e.k==='me'?3.1:2.6)*dt);P.p=col([P.p[0] + dx/l*s,P.p[1],P.p[2] + dz/l*s],.28);P.yaw+=wrap(atan2(dx,dz) - P.yaw)*mn(1,dt*8);P.pose='run';P.aim=null;}
        continue;
     }
      P.yaw+=wrap(yawTo(P.p,T) - P.yaw)*mn(1,dt*6);P.aim=[T[0],T[1] - .3,T[2]];e.ft-=dt;P.pose=e.ft>0?'fire':'aim';
      if(e.k==='me'&&(!see||d>11)){e.st=0;continue;}
      e.t-=dt;
      if(e.t<=0&&(see||e.k==='ko'&&!S.ko)&&!(S.t<e.hold)){shoot(e,T,tk);e.ft=.12;if(++e.fb>=3){e.fb=0;e.t=1.2 + R()*1.3;}else e.t=.13;}
   }
 }
  function koShoot(e){// 고혁명 권총: 2~3발이면 쓰러짐
    const P=W.ko;let m;try {m=PP.muzzle(P);} catch (x){m=[...eye(P),0,0,1];}
    const o=[m[0],m[1],m[2]],c=eye(e.P),d=nrm([c[0] - o[0],c[1] - .35 - o[1],c[2] - o[2]]);
    try {G.fx.tracer(o,d,380,0);G.fx.burst('muzzle',o,{size:.02,dir:d});} catch (x){}
    L(o,[1,.78,.45],1.2,3.5);sfx('pistol',{pos:o,gain:.9});S.kfT=.14;
    if(R()<.5||++e.shots>=3) kill(e);else e.P.pose='hit';
 }
  function koAI(dt){
    const P=W.ko;if(!P||!P.vis||X.down) return;
    const tg=S.fight||S.g==='toko';if(!tg) return;
    const ey=eye(P);let b=null,bd=1e9;
    for(const e of E){if(e.P.dead) continue;const d=dxz(P.p,e.P.p);if(e.k==='me'&&e.life<30) continue;if(d<bd&&d<32&&(e.st===1||e.k==='th'||e.life>8)&&(e.life>8||los(ey,eye(e.P)))){bd=d;b=e;}}
    S.kfT-=dt;
    if(b){// 앞의 적: 멈춰 서서 겨누고 쏨
      P.wp=null;P.yaw+=wrap(yawTo(P.p,b.P.p) - P.yaw)*mn(1,dt*8);const c=eye(b.P);P.aim=[c[0],c[1] - .3,c[2]];P.look=c;P.pose=S.kfT>0?'fire':'aim';
      S.kf-=dt;if(S.kf<=0){S.kf=.45 + R()*.4;koShoot(b);}
      return;
   }
    P.aim=null;S.kf=mn(S.kf,.5) + .0;
    if(!S.fight){P.pose='stand';P.look=eyeMe();return;}
    if(X.cfg){koHold(P,dt);return;}// 1.06 버티기 · 소탕: 자리를 지킴
    const path=K().path,busy=E.find(e=>!e.P.dead&&e.k==='me'),far=!anyP(p=>dxz(p,P.p)<=7);// far 1.11 온라인: 아무도 7 m 안에 없음 (혼자 = 나)
    if(S.ki>S.kend){P.pose='stand';P.look=eyeMe();if(!busy&&!E.some(e=>!e.P.dead)&&!far) segEnd();return;}
    if(busy||far){P.pose='stand';P.look=busy?eye(busy.P):eyeMe();if(busy) P.yaw+=wrap(yawTo(P.p,busy.P.p) - P.yaw)*mn(1,dt*3);return;}
    const w=path[S.ki],dx=w[0] - P.p[0],dz=w[2] - P.p[2],d=H(dx,dz);
    S.kst=(S.kst||0) + dt;if(S.kst>7) P.p=at(w);
    if(d<.35){wave(S.ki);S.ki++;S.kst=0;return;}
    const s=mn(d,1.9*dt);P.p=col([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.28);P.yaw+=wrap(atan2(dx,dz) - P.yaw)*mn(1,dt*6);P.pose='walk';P.look=null;
 }
  function escSetup(n){// 1.05 호위 웨이브 (경로점 a → b · 표 그대로) → a
    const k=K(),N=k.path.length - 2,a=n===1?near(k.ko):mid(),b=n===1?mid():N;
    S.ki=a;S.kend=b;S.waves={};
    const C=n===1?[[2,1],[1,1],[2,1]]:[[2,1],[2,1],[1,2]];
    [0,.45,.82].forEach((u,j)=>{let i=Math.round(a + (b - a)*u);while (S.waves[i]&&i<b) i++;S.waves[i]=C[j];});
    return a;
 }
  function fight(n){
    S.fight=1;S.seg=n;S.arm=1;S.walk=1;S.segDone=0;escSetup(n);
    G.sfx.music('combat');ui.f&&(ui.f.style.display='block');S.hintT=S.t + 10;
    if(EXT()){koOn();xFight(n);}// 1.06: 조작을 고혁명으로 (이미 고혁명이면 그대로) · 이 구간의 단계들 (rear · esc1 · hall / stairs · esc2 · c2)
 }

  /* ── 1.06 확장 (CONTRACT v9 · 계획 §7.3 — 주석궁의 기존 방만 · mod_palace 그대로): 두 '?seg' 관문 안의 단계
     1구간 rear (뒤쪽 버티기) → esc1 (1.05 호위) → hall (홀 버티기) → 관문 열림 → '@escort2' 대사 (그대로, 홀에서) → 2구간 stairs (층계참 소탕) → esc2 (1.05 호위) → c2 (복도 버티기) → '@office'
     버티기: 고혁명이 자리를 지키고 공세가 시계대로 (고혁명 몫 · 플레이어 몫) · 고혁명 체력 (0 → '실패' 카드) · 공세 수 · 마지막 적 몰이 (G.story.straggle)
     단계마다 체크포인트 G.story.cp(3, 'escort'|'escort2', {ph}) · 다시 하기 · 이어하기 = 그 단계 시작 (S.i = '!fightN' 줄 → 호위 대사 두 줄은 다시 안 나옴) · 단검 최소 6
     새 대사 · 자막 · 목소리 없음 (목표 줄 · 수 · 카드 사유만). 새 시계는 실제 dt (Space 빨리 감기와 무관). ?ext=0 → fight() 는 1.05 그대로 */
  const XT={// ── 조절 표 (스토리 3 확장의 숫자는 모두 여기) ──
    cap:[5,7,9],me:3,corpse:[6,12,18],// 동시에 살아 있는 적 (G.Q.level 0·1·2, level ≥ 1 이면 + 난이도 press) · 그중 플레이어 몫 최대 · 남기는 시신 (오래된 것부터 치움)
    view:.5,viewD:12,near:3,retry:1,force:5,nearF:1.5,// 문 등장: 플레이어 시야 원뿔 밖(dot < .5) 또는 12 m 넘게 · 플레이어 · 고혁명 3 m 안은 안 됨 · 안 되면 1초 뒤 다시 · 5초를 기다린 적은 시야와 무관하게 (1.5 m 밖 · 가장 먼 문 — 늘 보고 있는 문 때문에 막히지 않게)
    idle:10,gap:1.5,knives:6,stabY:1.2,koSp:1.9,koWarp:8,rush:4,// 살아 있는 적 · 대기열이 10초 비면 다음 공세를 당김 · 단계 사이 쉼 · 단계 시작 단검 최소 · 단검 높이 차 한도 · 고혁명 걸음 · 자리까지 8초 넘으면 옮김 · 돌진 적이 서는 거리
    ko:{hp:100,wait:6,regen:8,hit:.22,dmg:[5,8],far:9,near:16,bot:.35,lo:35},// 고혁명 체력: 6초 맞지 않으면 초당 8 회복 · 플레이어에게서 9 m 넘게 떨어진 플레이어 몫 적이 16 m 안 고혁명을 보면 고혁명을 쏨 (명중 .22×aim · 피해 5~8 ×dmg · 봇 ×.35) · 35 아래 붉은 막대
    //   고혁명 조작 (아래 vip): 같은 숫자가 리충성의 체력 · 회복 · 명중 · 피해 — 모든 단계에서, 'ko' 몫 적은 보이면 리충성을 쏨
    vip:{gap:2.4,go:3,near:1.2,walk:2,run:3.6,runD:5,warp:10,stuck:3,back:2.5,door:3.5,inT:15,wp:1.8,fade:2,pk:.5,pd:1.4,crE:.5,kR:12,kcd:[2.6,1.4],kerr:.25,kv:20},
    //   리충성 투척단검 (주인 요청): 12 m 안 보이는 적 가슴으로 한 자루 · 2.6~4초마다 · 겨눔 오차 ±.125 m · 속도 20 m/s (포물선 보정) · 바닥에 남지 않음 · 단검 수 무한
    //   리충성 따라오기: 2.4 m 안이면 멈춤 · 3 m 넘으면 다시 걸음 · 1.2 m 안이면 물러섬 · 걸음 2 / 5 m 넘게 처지면 달림 3.6 · 10 m 넘거나 3초 막히면 플레이어가 걸어온 길 2.5 m 뒤로 옮김
    //   집무실: 플레이어가 문 3.5 m 안 → 리충성이 걸어 들어감 (15초 넘으면 옮김) · 호위 경로점 도착 1.8 m · 암전 1/2초 · 'ko' 몫이 리충성 대신 플레이어를 쏠 때 명중 × .5 · 백두산 피해 × 1.4 (몸 2발 · 머리 1발) · 앉기(C) 눈높이 −.5 m
    K:{// 적 종류: r 소총수 · of 장교 (권총 · 빠름 · 가까이) · sn 저격수 (제자리 · 총구 반짝 뒤 한 발) · po 층계참을 지키는 소총수 (제자리) — dmg [기본, +난수 폭] (× 난이도 dmg 는 hurt 가)
      r:{sp:3.1,stop:10,keep:14,re:1,n:3,pause:[1.2,1.3],gun:'ak',snd:'rifle',dmg:[9,5]},
      of:{sp:3.6,stop:5,keep:7,re:.75,n:2,pause:[.9,.9],gun:'pistol',snd:'pistol',dmg:[9,5]},
      sn:{sp:0,range:30,re:1,n:1,pause:[2.5,0],glint:1,far:15,farK:.8,gun:'k14',snd:'rifle',dmg:[18,8]},
      po:{sp:0,range:22,re:1,n:3,pause:[1.4,1.2],gun:'ak',snd:'rifle',dmg:[9,5]}},
    P:{// 단계: post 고혁명 자리 (숫자 = K.path 번호) · face 바라보는 방향 · kh 고혁명 체력 · wc 공세 수 · koSp 고혁명 몫 등장 (koTo 도착점) · meSp 플레이어 몫 문 · land 층계참 · po 층계참 자리 · door 층계참 문
      //   W 공세 [{t 초, ko 고혁명 몫, me 플레이어 몫 (그중 of 장교 · sn 저격수(land) · la 층계참에서 내려옴 · po 층계참 자리 · dr 층계참 문)}]
      rear:{post:[15.75,0,22.8],face:0,kh:1,wc:1,koSp:[[19,0,43.5],[11.7,0,40.2]],koTo:[15.75,0,25.5],meSp:[[-10.5,0,13.7],[-9,0,12.3],[9,0,12.3],[18,0,12.3],[0,0,12.7]],
        W:[{t:0,ko:1,me:2},{t:18,ko:1,me:2},{t:36,ko:2,me:3,of:1}]},// 11 (고혁명 4 · 플레이어 7)
      hall:{post:7,face:0,kh:1,wc:1,koSp:[[19,0,43.5],[23.3,0,40.2],[11.7,0,40.2]],meSp:[[4.6,0,30],[4.6,0,38],[15.75,0,24.6]],land:[33,4.2,34],
        W:[{t:0,ko:2,me:1},{t:22,ko:3,me:2,sn:1},{t:44,ko:2,me:2,of:1},{t:66,ko:3,me:2,la:1},{t:88,ko:2,me:2},{t:110,ko:3,me:3,of:1,la:1},{t:132,ko:2,me:2}]},// 계획 27 (15 · 12) × 1.15 → 31 (17 · 14): 7번째 공세 (비평 #11)
      stairs:{post:[24.6,0,34],face:PI/2,kh:0,wc:0,koSp:[[19,0,43.5],[23.3,0,40.2]],po:[[32.7,4.2,31.4],[32.7,4.2,36.6]],land:[33.4,4.2,34],door:[33.6,4.2,34],
        W:[{t:0,ko:2,me:3,po:2,sn:1},{t:20,me:2,dr:2}]},// 7 (고혁명 2 · 플레이어 5)
      c2:{post:10,face:PI,kh:1,wc:1,koSp:[[19,0,43.5],[17.6,0,45.5],[20.4,0,45.5]],meSp:[[17.7,0,49],[20.3,0,55]],
        W:[{t:0,ko:3,me:1},{t:22,ko:3,me:2},{t:44,ko:2,me:2},{t:66,ko:3,me:3},{t:88,ko:2,me:1}]}}// 계획 19 (11 · 8) × 1.15 → 22 (13 · 9): 5번째 공세
  };
  const RESUME=['escort','escort2'],PH3=['rear','esc1','hall','stairs','esc2','c2'],SEGPH={1:PH3.slice(0,3),2:PH3.slice(3)};
  const XOBJ={rear:'고혁명을 엄호하라',hall:'고혁명을 엄호하라',c2:'고혁명을 엄호하라',stairs:'층계참을 확보하라'};// 목표 줄 (호위 단계는 1.05 그대로)
  const KOBJ={rear:'리충성 동지를 지켜라',hall:'리충성 동지를 지켜라',c2:'리충성 동지를 지켜라',esc1:'리충성 동지를 집무실까지 경호하라',esc2:'리충성 동지를 집무실까지 경호하라',stairs:'층계참을 확보하라',office:'리충성 동지를 집무실로 모셔라'};// 고혁명 조작 중 목표 줄
  const X={ph:null,cfg:null,t:0,wv:0,q:[],sg:{},end:0,ki:0,mi:0,idle:0,kht:-99,res:0,down:0,cf:0,hs:'',kw:0};
  const lvQ=()=>G.Q?mn(2,mx(0,G.Q.level|0)):0;
  const xPost=()=>{const p=X.cfg&&X.cfg.post,P=K().path;return typeof p==='number'?P[mn(p,P.length - 1)]:p||W.ko.p;};
  const segEnd=()=>{if(X.ph==='esc1'||X.ph==='esc2') xNext();else S.segDone=1;};// 호위 끝: 1.06 은 다음 단계 · 1.05 는 관문 열림
  function xFight(n){const L=SEGPH[n],ph=L.includes(S.rph)?S.rph:L[0];S.rph=null;xBegin(ph);}
  function xBegin(ph){
    const res=X.res;
    Object.assign(X,{ph,cfg:XT.P[ph]||null,t:0,wv:0,q:[],sg:{},end:0,ki:0,mi:0,idle:0,kht:-99,res:0,down:0,hs:'',kw:0});
    S.cp=ph;S.khp=XT.ko.hp;kn.n=mx(kn.n,XT.knives);// 단계 시작: 단검 최소 6 (비평 #2)
    if(S.ko&&S.ab) try {AR().topUp(3);} catch (e){}// 고혁명 조작: 권총 예비탄을 시작 장비만큼 (단계마다)
    if(ph==='esc1'||ph==='esc2'){
      const a=escSetup(ph==='esc1'?1:2),P=K().path,pa=q=>!!q&&dxz(q,P[a + 1])<dxz(P[a],P[a + 1]) - .5;S.kst=0;// pa 경로점 a 를 지났는가
      if(ph==='esc1'&&P[a + 1]&&(S.ko?anyP(pa):pa(W.ko&&W.ko.p))){wave(a);S.ki=a + 1;}// 뒤쪽을 지킨 고혁명은 이미 경로점 a 를 지났음 → 그 웨이브부터 (1.11 온라인 고혁명 조작: 누구든)
    }
    xObj();
    if(G.story&&G.story.cp&&G.story.cp(3,S.seg===2?'escort2':'escort',{ph})&&!res&&G.story.cpToast) G.story.cpToast();
    G.hazard&&G.hazard.clear();
 }
  function xNext(){// 단계 끝 → 다음 단계, 구간의 마지막이면 관문을 엶 (대본으로 돌아감)
    const L=SEGPH[S.seg]||[],i=L.indexOf(X.ph);
    if(i>=0&&i<L.length - 1){xBegin(L[i + 1]);return;}
    if(S.seg===1&&G.story&&G.story.cp) G.story.cp(3,'escort2',{ph:SEGPH[2][0]});// 1구간을 마침: '@escort2' 대사 중에 나가도 이어하기는 다음 구간부터 (알림 없음 — stairs 가 시작될 때 알림)
    xReset();S.segDone=1;
 }
  function xReset(){X.ph=null;X.cfg=null;X.q=[];X.res=0;X.down=0;X.hs='';ui.xw&&(ui.xw.style.display='none');}
  function xObj(){if(S.g==='seg'&&ui.o){ui.o.textContent='▸ ' + objT('seg');ui.o.style.opacity=1;}}
  const objT=g=>S.ko&&g==='office'?KOBJ.office:g==='seg'&&X.ph&&(S.ko?KOBJ:XOBJ)[X.ph]||OBJ[g];
  function koHold(P,dt){// 버티기 · 소탕: 고혁명은 자리(post)로 가서 정해진 방향을 봄 (적이 보이면 koAI 가 먼저 쏨)
    const q=xPost(),dx=q[0] - P.p[0],dz=q[2] - P.p[2],d=H(dx,dz);P.wp=null;
    if(d>.3){const s=mn(d,XT.koSp*dt);P.p=col([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.28);P.yaw+=wrap(atan2(dx,dz) - P.yaw)*mn(1,dt*6);P.pose='walk';P.look=null;X.kw+=dt;if(X.kw>XT.koWarp) P.p=at(q);return;}
    X.kw=0;P.pose='stand';P.look=null;P.yaw+=wrap(X.cfg.face - P.yaw)*mn(1,dt*4);
 }
  function xStep(dt){// 단계 진행 (실제 dt): 공세 시계 · 등장 · 고혁명 회복 · 시신 · 남은 적 몰이 · 끝
    const c=X.cfg;if(!X.ph||!c||S.dead||!S.fight) return;// 호위 단계 = 1.05 (koAI 가 끝을 알림)
    X.t+=dt;
    const live=()=>E.filter(e=>e.x&&!e.P.dead);let al=live();
    X.idle=al.length||X.q.length?0:X.idle + dt;
    if(X.wv<c.W.length&&X.idle>XT.idle&&X.t<c.W[X.wv].t){X.t=c.W[X.wv].t;X.idle=0;}// 아무도 없으면 다음 공세를 당김
    while (X.wv<c.W.length&&X.t>=c.W[X.wv].t) xWave(c.W[X.wv++]);
    xSpawn(dt,al);al=live();
    if(c.kh&&!S.ko&&X.t - X.kht>XT.ko.wait) S.khp=mn(XT.ko.hp,S.khp + XT.ko.regen*dt);// 고혁명 조작이면 리충성 회복은 vipStep
    G.story&&G.story.straggle&&G.story.straggle(X.sg,al,dt,{left:X.q.length + c.W.length - X.wv,rush:e=>{e.rush=1;e.post=0;if(e.ty==='sn'||e.ty==='po') e.ty='r';e.st=0;},kill:e=>kill(e),pos:e=>e.P.p});
    if(X.wv>=c.W.length&&!X.q.length&&!al.length){X.end+=dt;if(X.end>XT.gap) xNext();} else X.end=0;
 }
  function xCorpse(){// 시신 수 제한 (인원 예산 · 프레임 끝): 오래된 것부터 치움
    const dead=E.filter(e=>e.P.dead).sort((a,b)=>(a.dK||0) - (b.dK||0)),n=XT.corpse[lvQ()];
    while (dead.length>n){const e=dead.shift(),i=E.indexOf(e);PP.remove(e.P);i>=0&&E.splice(i,1);}
 }
  function xWave(w){// 공세 → 대기열 (등장은 xSpawn: 동시 한도 · 문 규칙)
    const c=X.cfg,L=[],f=(n,o)=>{for(let j=0;j<(n||0);j++) L.push(Object.assign({k:'me',ty:'r',w:0},o(j)));};
    for(let j=0;j<(w.ko||0);j++) X.q.push({k:'ko',ty:'r',L:c.koSp,i:X.ki++,w:0});
    f(w.sn,()=>({ty:'sn',fix:c.land,post:1}));
    f(w.po,j=>({ty:'po',fix:c.po[j % c.po.length],post:1}));
    f(w.la,j=>({fix:[c.land[0] - .7,c.land[1],c.land[2] + (j % 2?.9:-.9)]}));
    f(w.dr,j=>({fix:[c.door[0],c.door[1],c.door[2] + (j % 2?.7:-.7)]}));
    f(w.of,()=>({ty:'of'}));
    while (L.length<(w.me||0)) L.push({k:'me',ty:'r',w:0});
    for(const x of L){if(!x.fix){x.L=c.meSp;x.i=X.mi++;}X.q.push(x);}
 }
  function xDoor(x){// 등장 자리: 고정 자리 또는 문 목록에서 시야 밖 · 멀리 있는 첫 문 (없으면 null → 1초 뒤) · 오래 기다렸으면 시야 규칙 없이 가장 먼 문
    const f=fw(me.yaw),fo=(x.wt||0)>=XT.force,nr=fo?XT.nearF:XT.near;
    const V=VIP(),ok=q=>{const vx=q[0] - me.p[0],vz=q[2] - me.p[2],d=H(vx,vz);if(d<nr||V&&dxz(q,V.p)<nr) return false;if(NGH()&&!xDG(q,fo,nr)) return false;return fo||d>XT.viewD||(vx*f[0] + vz*f[2])/d<XT.view;};
    if(x.fix) return ok(x.fix)?x.fix:null;
    const L=x.L||[];let b=null;
    for(let j=0;j<L.length;j++){const q=L[(x.i + j) % L.length];if(!ok(q)) continue;if(!fo) return q;if(!b||dxz(q,me.p)>dxz(b,me.p)) b=q;}
    return b;
 }
  function xDG(q,fo,nr){// 온라인 방장: 문 등장 자리는 손님 모두에게도 (가까이 · 시야 원뿔 안이면 안 됨 — 오래 기다린 적은 가까이만)
    for(const r of G.coop.ps3()){const vx=q[0] - r.p[0],vz=q[2] - r.p[2],d=H(vx,vz)||1e-3;if(d<nr) return false;if(!fo&&d<=XT.viewD&&(vx*sin(r.yaw) + vz*cos(r.yaw))/d>=XT.view) return false;}
    return true;
 }
  function xSpawn(dt,al){
    const lv=lvQ(),cap=XT.cap[lv] + (lv>0?dif('press',0):0);let n=al.length,m=al.filter(e=>e.k!=='ko').length;
    for(let i=0;i<X.q.length&&n<cap;i++){
      const x=X.q[i];if(x.k!=='ko'&&m>=XT.me) continue;
      if(x.w>0){x.w-=dt;continue;}
      const q=xDoor(x);if(!q){x.w=XT.retry;x.wt=(x.wt||0) + XT.retry;continue;}
      X.q.splice(i--,1);n++;if(x.k!=='ko') m++;
      const V=VIP(),kp=V?V.p:me.p,Kd=XT.K[x.ty]||XT.K.r,e=spawnE([q[0],0,q[2],yawTo(q,x.k==='ko'?kp:me.p)],x.k);
      e.x=1;e.ty=x.ty;e.post=x.post?1:0;e.P.gun=Kd.gun;
      if(x.k==='ko'){const to=X.cfg.koTo,u=dir2(q,kp);e.to=to?col([to[0] + ((x.i % 3) - 1)*.9,0,to[2]],.3):col([q[0] + u[0]*1.3,0,q[2] + u[2]*1.3],.3);}
      else if(e.post){e.st=1;e.t=react()*Kd.re;e.P.pose='aim';}
      else e.t=1.2;
   }
 }
  function foeX(e,dt){// 1.06 단계의 적: 종류별 접근 · 사격 · 플레이어에게서 먼 플레이어 몫은 고혁명을 쏨 (버티기)
    const P=e.P,Kd=XT.K[e.ty]||XT.K.r,mine=e.k!=='ko',ey=eye(P),V=VIP();
    let T=mine?pT(e,ey):eye(V),tk=0;// pT 온라인 방장: 보이는 사람 누구든 (혼자 = eyeMe)
    if(!mine&&S.ko){if(los(ey,T)) tk=1;else T=pT(e,ey);}// 고혁명 조작: 'ko' 몫은 보이면 리충성, 아니면 플레이어
    if(mine&&!e.rush&&(S.ko||X.cfg&&X.cfg.kh)&&V&&dxz(P.p,T)>XT.ko.far&&dxz(P.p,V.p)<XT.ko.near){const c=eye(V);if(los(ey,c)){T=c;tk=1;}}
    const see=tk||los(ey,T),d=dxz(P.p,T);
    if(e.st===0){
      const g=e.rush?(see&&d<XT.rush?null:nav2(P.p,T)):!mine?(e.life>5&&!see?nav2(P.p,V.p):e.to||P.p):e.post?null:see&&d<Kd.stop?null:nav2(P.p,T);
      if(!g||dxz(P.p,g)<.3){if(mine||see||e.life>9){e.st=1;e.t=mine?react()*Kd.re:.6 + R()*.6;}else e.to=null;}
      else {const dx=g[0] - P.p[0],dz=g[2] - P.p[2],l=H(dx,dz)||1,s=mn(l,(mine?Kd.sp||XT.K.r.sp:2.6)*dt);P.p=col([P.p[0] + dx/l*s,P.p[1],P.p[2] + dz/l*s],.28);P.yaw+=wrap(atan2(dx,dz) - P.yaw)*mn(1,dt*8);P.pose='run';P.aim=null;}
      return;
   }
    P.yaw+=wrap(yawTo(P.p,T) - P.yaw)*mn(1,dt*6);P.aim=[T[0],T[1] - .3,T[2]];e.ft-=dt;P.pose=e.ft>0?'fire':'aim';
    if(mine){
      if(e.post){if(!see||d>Kd.range){e.gl=0;return;}}
      else if(!see||d>(e.rush?XT.rush + 3:Kd.keep)){e.st=0;e.gl=0;return;}
   }
    e.t-=dt;
    if(e.ty==='sn'&&!e.gl&&e.t<=Kd.glint*dif('re')){e.gl=1;glint(e);}// 저격수: 쏘기 1초 × re 전 총구 반짝
    if(e.t<=0&&(see||!mine&&!S.ko)){shootX(e,T,tk);e.ft=.12;e.gl=0;if(++e.fb>=Kd.n){e.fb=0;e.t=(Kd.pause[0] + R()*Kd.pause[1])*dif('rof');}else e.t=.13;}
 }
  function glint(e){try {const m=PP.muzzle(e.P);G.fx.burst('flash',[m[0],m[1],m[2]],{size:.15});} catch (x){}NGH()&&e.nid&&G.coop.v3('g',e.nid);}// 저격수 총구 반짝 (1.11 온라인 방장: 손님 화면에도 'v3' · 손님은 받은 번호의 대리에)
  function shootX(e,T,tk){// 1.06 적 사격: 플레이어 (pHit · 저격수 15 m 밖 ×.8) 또는 고혁명 (.22 × aim) — 고혁명 몫은 맞히지 않음 (1.05 처럼) · 고혁명 조작: 'ko' 몫은 리충성 (.22 × aim) · 플레이어 (pHit × pk)
    const Kd=XT.K[e.ty]||XT.K.r,mine=e.k!=='ko';let m;try {m=PP.muzzle(e.P);} catch (x){m=[...eye(e.P),0,0,1];}
    const o=[m[0],m[1],m[2]],ph=!mine&&!S.ko?0:tk?XT.ko.hit*dif('aim'):!mine?pHit()*XT.vip.pk:pHit()*(e.ty==='sn'&&dxz(o,T)>Kd.far?Kd.farK:1),hit=ph>0&&R()<ph;
    let d=nrm([T[0] - o[0],T[1] - .2 - o[1],T[2] - o[2]]);
    if(!hit){const s=mine?.09:.05;d=nrm([d[0] + (R() - .5)*s,d[1] + (R() - .3)*s,d[2] + (R() - .5)*s]);}
    try {G.fx.tracer(o,d,320,0);G.fx.burst('muzzle',o,{size:.025,dir:d});
      if(!hit){const t=wray(o,d,60);if(t<60){const q=[o[0] + d[0]*t,o[1] + d[1]*t,o[2] + d[2]*t];G.fx.burst('hit',q,{size:.1});NGH()&&G.coop.v3('h',q.map(r2));}}// 1.11 온라인 방장: 총탄 자국을 손님 화면에도 ('v3' 보기만)
   } catch (x){}
    L(o,[1,.7,.35],1.1,3.5);sfx(Kd.snd,{pos:o,gain:e.ty==='sn'?.8:.6});
    if(!hit) return;
    if(tk) koHurt(kDmg());
    else pHurt(e,Kd.dmg[0] + R()*Kd.dmg[1],o);
 }
  const kDmg=()=>(XT.ko.dmg[0] + R()*(XT.ko.dmg[1] - XT.ko.dmg[0]))*dif('dmg')*(S.bot?XT.ko.bot:1);
  function koHurt(d){// 고혁명 체력 (버티기만) → 0 이면 '실패' 카드 · 고혁명 조작 중이면 리충성 체력 (모든 단계)
    if(S.dead||S.beat==='end'||!(S.ko?X.ph:X.cfg&&X.cfg.kh)) return;
    S.khp-=d;X.kht=X.t;
    if(S.khp>0) return;
    S.khp=0;S.dead=1;S.walk=0;X.down=1;const P=VIP();if(P){P.pose='dead';P.aim=null;P.look=null;P.wp=null;}
    xCard(1);ui.fd&&(ui.fd.style.display='grid');NGH()&&G.coop.f3(1);document.pointerLockElement&&document.exitPointerLock();sfx('hit',{gain:.5,rate:.4});
    if(S.bot) later(1.6,retry);
 }
  function xCard(k){// 전사 카드: k 0 = 리충성 전사 (1.05 글자) · 1 = 고혁명이 쓰러짐 ('실패' — 비평 #15) · 같은 체크포인트 3번째부터 '난이도 낮추기' (G.story.dhelp)
    const f=ui.fd;if(!f) return;// 고혁명 조작: 0 = 전사 · 고혁명이 쓰러졌다 · 1 = 실패 · 리충성이 쓰러졌다
    if(k||X.cf||S.ko){const b=f.querySelector('b'),s=f.querySelector('small');b&&(b.textContent=k?'실패':'전사');s&&(s.textContent=!k!==!S.ko?'고혁명이 쓰러졌다':'리충성이 쓰러졌다');X.cf=k||S.ko?1:0;}
    G.story&&G.story.dhelp&&G.story.dhelp('3:' + (S.seg||1) + ':' + (S.cp||'esc'),f,retry);
 }
  function resume(ph){// 체크포인트 (다시 하기 · 이어하기): 그 단계 시작 — 고혁명은 단계 시작점, 플레이어는 2.5 m 뒤 · 체력 · 고혁명 체력 · 단검 6 · 적 · 바닥 단검 없음 · 대사 없음
    const n=SEGPH[1].includes(ph)?1:2;
    xReset();koReset();init3();stage(n===1?4:5);
    const k=K(),P=k.path,N=P.length - 2;
    S.beat=n===1?'escort':'escort2';S.i=SC.findIndex(l=>l[0]==='!'&&l[1]==='fight' + n);S.nx=0;S.cm='fp';S.bk=S.bkT=0;S.ct=0;S.walk=1;
    S.rph=ph;S.cp=ph;X.res=1;
    const kp=ph==='esc1'?XT.P.rear.post:ph==='c2'?P[N]:ph==='rear'?null:P[mid()];
    if(kp){
      const pv=ph==='esc1'?P[near(k.ko)]:ph==='c2'?P[N - 1]:P[mid() - 1],u=dir2(kp,pv);
      W.ko.p=at(kp);W.ko.yaw=atan2(-u[0],-u[2]);me.p=offAt(kp,u,2.5);me.yaw=me.y0=yawTo(me.p,kp);
   }
    koOn();// 1.06: 체크포인트는 늘 고혁명 조작 (옛 체크포인트의 인벤토리 · 단검은 보지 않음 — 백두산 권총 시작 장비)
    G.sfx.music('combat');G.hazard&&G.hazard.clear();
 }

  /* ── 1.06 고혁명 조작 (EXT · 전투만 — 주인 결정 "플레이어가 고혁명을 조종하게 하자"): '!fight1' 에서 짧은 암전 → 플레이어 = 고혁명
     (스토리 2 동무와 같은 1인칭 'nk' 소매 · G.arms 백두산 권총만 — 바닥 총 · 줍기 · 단검 없음) · 고혁명 모델(W.ko)은 숨기고 리충성(W.me)이 따라오는 AI
     (체력 S.khp · koHurt) → '?office' 관문은 리충성이 집무실에 들어가면 열림 → '!bye' 직전에 다시 리충성 시점 (고혁명은 1.05 처럼 경례하고 돌아감) ── */
  const AR=()=>G.arms&&G.arms.bind?G.arms:null;
  const VIP=()=>S.ko?W.me:W.ko;// 'ko' 몫 적이 겨누는 사람 · S.khp 의 주인 (1.06 버티기의 고혁명 · 고혁명 조작 중이면 리충성)
  const koFree=()=>!!(S.on&&S.ko&&S.cm==='fp'&&S.walk&&!S.dead&&!S.dn&&S.bk<.5&&S.beat!=='end');
  const A_ON={free:1,fire:1,ads:1,sw:1,use:0,rl:1,util:1},A_OFF={free:0,fire:0,ads:0,sw:0,use:0,rl:0,util:0};// 1.12: 바꾸기 켬 (백두산 · 주먹 · 4번 칸 — 바닥 총 · 줍기는 그대로 없음)
  function rayE(o,d,t){const F=[W.me,W.ko].filter(Boolean),v=F.map(P=>P.vis);for(const P of F) P.vis=false;let h=null;try {h=PP.ray(o,d,t);} finally {F.forEach((P,i)=>P.vis=v[i]);}return h;}// 리충성 · 고혁명은 맞지 않음
  function adapter(){// G.arms 어댑터 (스토리 4 · 5 의 걸어서 전투처럼 hits 'enemy') — 적 체력 100: 백두산 36 × XT.vip.pd (몸 2발) · 팔다리 ×.6 · 머리 즉사
    const PS={};// 1.12 갈고리 상태
    return{story:3,hits:'enemy',hud:'lite',eye:eyeMe,fwd:look,solid:(o,d,m)=>wray(o,d,m),ground:(x,z)=>gnd(x,z),collide:(p,r)=>col(p,r),
      me:()=>({p:me.p,yaw:me.yaw,pit:me.pit,mv:S.v||0,cr:me.cr||0,run:S.run||0,air:me.j.y>0?1:0}),
      recoil:(dp,dy)=>{me.pit=cl(me.pit + dp,-1.3,1.3);me.yaw+=dy;},ray:(o,d,t)=>rayE(o,d,t),
      onHit:(P,part,dmg)=>{const e=E.find(x=>x.P===P);if(!e||P.dead) return 0;mark();if(e.px) G.coop.h3(e.nid,'g',dmg,part);else P.hp-=part==='head'?999:(part==='limb'?.6:1)*dmg*XT.vip.pd;// 온라인 손님: 대리 적 → 방장에게
        if(P.hp<=0){kill(e,0);return 2;}P.pose='hit';if(e.st===0) e.t*=dif('re');e.st=1;return 1;},// 단검처럼: 다가오던 적이 맞으면 멈춰 섬
      onBlast:(p,r,f)=>{if(!koFree()) return 0;if(NGG()){G.coop.b3&&G.coop.b3(p,r,f);mark();return 0;}const k=blast3(p,r,f,0);k&&mark();return k;},// 1.12 수류탄 · 화염병: 적만 (리충성 · 고혁명은 맞지 않음) · 온라인 손님 = 방장에게 'b3'
      hurtSelf:(d,b)=>hurt(b?100:d,null,1),// 1.12 내 폭발 · 불: 2.5 m 안 = 체력 100
      onCuff:P=>{const e=E.find(x=>x.P===P);if(!e||P.dead||!koFree()) return 0;// 1.12 수갑: 처치로 셈 (공세 · 단계 · 관문) · 온라인 손님 = 방장에게 'cf'
        if(e.px){if(!G.coop.cuf||!G.coop.cuf(e.nid)) return 0;mark();return 1;}
        if(!cuff3(e,0)) return 0;mark();return 1;},
      pull:(q,dt)=>{if(!koFree()||!G.cuff) return -1;me.j&&(me.j.v=0);return G.cuff.pull(PS,q,dt,()=>me.p,(dx,dz)=>{me.p=col([me.p[0] + dx,me.p[1],me.p[2] + dz],.3);});},// 1.12 갈고리: 궁 충돌 그대로
      allow:()=>koFree()?A_ON:A_OFF,busyE:()=>true,people:()=>PP.list.map(P=>P.p.slice())};
 }
  function blast3(p,r,f,by){// 1.12 폭발 (방장 · 혼자): 반경 안 · 가려지지 않은 적 (by 온라인: 던진 사람 0 방장 · 손님 번호)
    let k=0;if(!Array.isArray(p)) return 0;const o=[p[0],p[1] + .3,p[2]];
    for(const e of E.slice()){const P=e.P;if(P.dead||e.px) continue;const q=eye(P),c=[q[0],q[1] - .3,q[2]],d=H(c[0] - p[0],c[1] - p[1],c[2] - p[2]);if(!(d<r)||!los(o,c)) continue;
      P.hp-=f(d);if(P.hp<=0){kill(e,by);k++;} else {P.pose='hit';if(e.st===0) e.t*=dif('re');e.st=1;}}
    return k;
 }
  function cuff3(e,by){if(!e||e.P.dead||e.px) return 0;e.P.cuf=1;kill(e,by);G.cuff&&G.cuff.on(e.P);return 1;}// 1.12 수갑 = 처치 + 무릎 꿇린 모습
  function koArms(on){// 묶기 = 스토리 3 시작 장비 (mod_arms KIT[3] = 백두산 15 + 90) · 풀기
    const a=AR();if(!a) return;
    try {
      if(on){a.bind(adapter());a.kit(3);a.topUp(3);S.ab=1;}
      else if(S.ab){S.ab=0;a.present(null);a.bot=false;a.unbind();}
   } catch (e){G.err('[story3] arms ' + (e.stack||e));}
 }
  function armsStep(dt){// 자유 조작이 아니면 무기 입력은 모두 무시 (봇은 botKo 가 매 프레임 채움)
    const a=AR();if(!a||!a.bound||!S.ab) return;
    const f=koFree();
    if(!f||S.bot){a.bot=true;if(!f) for(const q in a.inp) a.inp[q]=0;} else a.bot=false;
    a.step(dt);
    const w=a.W.bds;if(w&&a.inv.slot.includes('bds')&&(a.inv.pool[w.cal]|0)<w.mag*6) a.inv.pool[w.cal]=w.mag*6;// 주인 요청: 권총 탄창 무한 = 예비 탄창이 떨어지지 않음 (15발을 다 쏘면 R 재장전 · 예비는 늘 90)
 }
  function koReset(){S.ko=0;koArms(0);me.cr=0;me.ehR=2;}// go · resume · stop: 리충성 시점으로 (인물은 stage 가 새로 만듦)
  function koOn(){// 조작을 고혁명으로: 플레이어 = 고혁명이 서 있던 자리 · 길 쪽을 봄 · 서서 보는 눈높이 · 리충성 = 플레이어가 서 있던 자리 · 짧은 암전
    if(S.ko||!EXT()||!W.ko||!W.me) return;
    const q=at(W.ko.p),o=at(me.p),P=K().path,j=near(q);
    Object.assign(W.me,{p:o,yaw:yawTo(o,q),pose:'stand',vis:true,dead:false,wp:null,look:null,aim:null,gun:0,talk:0});
    W.ko.vis=false;W.ko.wp=null;W.ko.aim=null;
    me.p=q;me.yaw=me.y0=yawTo(q,P[mn(j + 1,P.length - 1)]);NG()&&G.coop.pid>0&&koSlot();me.pit=-.04;me.eh=me.ehT=1.62;me.ehR=8;me.j={};me.jo=0;me.hp=100;me.ht=-9;me.cr=0;slClr();
    Object.assign(S,{ko:1,vkT:1.5,vth:0,khp:XT.ko.hp,tr:[],vsT:0,vsp:null,vg:null,vgT:0,vmv:0,win:0,fix:null,v:0,run:0,bk:1,bkT:0,bkR:XT.vip.fade});
    koArms(1);
 }
  function koSlot(){const k=G.coop.pid,a=me.yaw + PI/2,s=(k % 2?1:-1)*(.8 + .45*((k - 1)>>1));me.p=col([me.p[0] + sin(a)*s,me.p[1],me.p[2] + cos(a)*s],.3);}// 온라인 손님: 고혁명 자리 옆 (번호마다 좌우로 — 겹치지 않게)
  function koOff(fade){// 다시 리충성: 고혁명(W.ko) = 플레이어의 마지막 자리 · 방향 (문턱을 넘었으면 1.05 의 문 옆 자리) · 리충성 모델은 숨김
    if(!S.ko) return;koReset();
    const k=K(),P=W.ko,Lr=W.me,o=k.office.door,u=oIn(),inO=room(me.p)==='office'||(me.p[0] - o[0])*u[0] + (me.p[2] - o[2])*u[2]>-.3;
    Object.assign(P,{p:inO?offAt(o,u,-1.2,1.2):at(me.p),yaw:me.yaw,vis:true,dead:false,wp:null,pose:'stand',gun:KG(),aim:null,look:null});
    if(Lr){me.p=at(Lr.p);me.yaw=me.y0=yawTo(Lr.p,P.p);Lr.vis=false;Lr.wp=null;}
    me.pit=-.04;me.eh=me.ehT=1.62;me.hp=100;me.j={};me.jo=0;slClr();S.arm=0;S.v=S.run=0;PP.fp.on=0;
    if(fade){S.bk=1;S.bkT=0;S.bkR=XT.vip.fade;}
 }
  function crumb(b,q=me,tr=S.tr){// 플레이어가 걸어온 길에서 b m 뒤 (끊긴 발자국 — 2 m 넘는 틈 — 에서 멈춤 · 없으면 플레이어 뒤 1.6 m) · q 1.11 따라가는 사람 (혼자 = 나) · tr 그 사람의 발자국
    let s=0;for(let i=tr.length - 1;i>0;i--){const g=dxz(tr[i],tr[i - 1]);if(g>2) break;s+=g;if(s>=b) return at(tr[i - 1]);}
    return col([q.p[0] - sin(q.yaw)*1.6,q.p[1],q.p[2] - cos(q.yaw)*1.6],.3);
 }
  function vGoal(Lr,q=me){// 리충성의 걸음 목표: 보이면 플레이어 · 아니면 보이는 가장 최근 발자국 · 아니면 경로점 · q 1.11 따라가는 사람 (혼자 = 나)
    const y=p=>[p[0],p[1] + 1.1,p[2]],e=y(Lr.p);
    if(los(e,y(q.p))) return q.p.slice();
    const tr=S.tr;for(let i=tr.length - 1,n=0;i>=0&&n<10;i-=2,n++) if(los(e,y(tr[i]))) return tr[i];
    return nav2(Lr.p,q.p);
 }
  function vipStep(dt){// 리충성 (고혁명 조작 중): 회복 · 2~3 m 뒤를 따라옴 · 적이 있으면 웅크림 · 처지거나 막히면 옮김 · 집무실 문 앞이면 걸어 들어감
    const Lr=W.me,v=XT.vip;if(!S.ko||!Lr) return;
    if(X.ph&&S.fight&&!S.dead){if(!X.cfg) X.t+=dt;if(X.t - X.kht>XT.ko.wait) S.khp=mn(XT.ko.hp,S.khp + XT.ko.regen*dt);}// 호위 단계(cfg 없음)도 같은 시계
    if(S.dead||Lr.dead) return;
    const ld=lead(Lr,dt);// 1.11 따라갈 사람 (혼자 = 나 · 온라인 방장 = 가장 가까운 사람)
    const tr=S.tr,lp=tr[tr.length - 1];if(!lp||dxz(lp,ld.p)>.5){tr.push(ld.p.slice());if(tr.length>80) tr.shift();}
    const o=K().office;
    const dq=S.g==='office'&&!S.win?who(p=>dxz(p,o.door)<v.door):null;// 1.11 온라인: 누구든 문 앞에 오면 (그 사람 · 혼자 = 나)
    if(dq){
      S.win=S.t;const u=oIn();if(dxz(Lr.p,o.door)>6) Lr.p=crumb(1,dq,dxz(dq.p,ld.p)<.05?S.tr:[]);// 멀면 문 앞에 온 그 사람 뒤로 (1.11 따라가던 사람이 아니면 발자국 없이 그 사람 뒤 1.6 m · 방장의 ld 는 새 객체라 자리로 비교)
      walk(Lr,[offAt(o.door,u,-1),offAt(o.door,u,1.2),at(o.centre)],1.8,Q=>{Q.yaw=yawTo(Q.p,me.p);Q.look=eyeMe();});return;
   }
    if(Lr.wp) return;// 집무실로 걸어 들어가는 중 (npc)
    vipKnife(Lr,dt);// 주인 요청: 리충성도 투척단검
    const d=dxz(Lr.p,ld.p),foe=S.fight&&E.some(e=>!e.P.dead);
    S.vmv=S.vmv?d>v.gap:d>v.go;
    if(S.vmv&&(!S.vsp||dxz(Lr.p,S.vsp)>.4)){S.vsp=Lr.p.slice();S.vsT=0;} else S.vsT=S.vmv?S.vsT + dt:0;
    if(d>v.warp||S.vsT>v.stuck){const q=crumb(v.back,ld);Lr.p=q;Lr.yaw=yawTo(q,ld.p);S.vsT=0;S.vsp=q.slice();S.vg=null;return;}
    if(d<v.near){const u=dir2(ld.p,Lr.p),s=1.4*dt;Lr.p=col([Lr.p[0] + u[0]*s,Lr.p[1],Lr.p[2] + u[2]*s],.28);Lr.pose='walk';Lr.look=null;Lr.yaw+=wrap(yawTo(Lr.p,ld.p) - Lr.yaw)*mn(1,dt*6);return;}// 너무 가까움: 물러섬
    if(!S.vmv){Lr.pose=foe&&!(S.t<S.vth)?'cower':'stand';Lr.look=foe?null:ld===me?eyeMe():[ld.p[0],ld.p[1] + 1.55,ld.p[2]];Lr.yaw+=wrap(yawTo(Lr.p,ld.p) - Lr.yaw)*mn(1,dt*4);return;}
    S.vgT-=dt;if(!S.vg||S.vgT<=0){S.vgT=.3;S.vg=vGoal(Lr,ld);}
    const g=S.vg,dx=g[0] - Lr.p[0],dz=g[2] - Lr.p[2],l=H(dx,dz);if(l<.05){S.vg=null;return;}
    const r=d>v.runD,s=mn(l,(r?v.run:v.walk)*dt);Lr.p=col([Lr.p[0] + dx/l*s,Lr.p[1],Lr.p[2] + dz/l*s],.28);
    Lr.yaw+=wrap(atan2(dx,dz) - Lr.yaw)*mn(1,dt*8);Lr.pose=r?'run':'walk';Lr.look=null;
 }
  function vipKnife(Lr,dt){// 리충성 투척단검 (고혁명 조작 · 전투 중): 12 m 안 보이는 가장 가까운 적의 가슴으로 — 날아가는 단검은 플레이어 것과 같음 (kn.fly · 맞으면 몸 100 · 팔다리 60)
    const v=XT.vip;S.vkT-=dt;if(S.vkT>0||!S.fight||S.dead||Lr.dead||S.bk>.5) return;
    const e0=[Lr.p[0],Lr.p[1] + 1.45,Lr.p[2]];let b=null,bd=v.kR;
    for(const e of E){if(e.P.dead||e.P.vis===false) continue;const d=dxz(e.P.p,Lr.p);if(d<bd&&los(e0,eye(e.P))){bd=d;b=e;}}
    if(!b){S.vkT=.3;return;}
    S.vkT=v.kcd[0] + R()*v.kcd[1];S.vth=S.t + .7;Lr.pose='stand';Lr.look=null;
    const c=eye(b.P),er=()=>(R() - .5)*v.kerr,q=[c[0] + er(),c[1] - .35 + er(),c[2] + er()],yw=yawTo(Lr.p,q);Lr.yaw=yw;
    const r=[-cos(yw),0,sin(yw)],o=[e0[0] + sin(yw)*.35 + r[0]*.15,e0[1],e0[2] + cos(yw)*.35 + r[2]*.15];
    const dx=q[0] - o[0],dy=q[1] - o[1],dz=q[2] - o[2],t=(H(dx,dy,dz)||1)/v.kv;
    kn.fly.push({p:o,v:[dx/t,dy/t + 3.5*t,dz/t],s:0,yaw:yw,t:0,npc:1});// 중력 7 m/s² 보정 → 겨눈 점에 닿음
    NGH()&&G.coop.v3('n',[o.map(r2),kn.fly[kn.fly.length - 1].v.map(r2),r2(yw)]);// 1.11 온라인 방장: 날아가는 단검을 손님 화면에도 ('v3' 보기만 — 피해는 방장)
    sfx('click',{gain:.4,rate:.3,pos:o});
 }
  function koLead(){// 호위 단계 (고혁명 조작): 플레이어가 경로점에 이르면 그 웨이브 · 끝 경로점을 지나 적이 없고 리충성이 7 m 안이면 다음 단계
    if(!S.ko||!S.fight||X.cfg||!X.ph||S.dead) return;
    const P=K().path;
    while (S.ki<=S.kend&&S.ki<P.length&&anyP(p=>dxz(p,P[S.ki])<XT.vip.wp||near(p)>S.ki)){wave(S.ki);S.ki++;}// 1.11 온라인: 누구든 경로점에 이르면 (손님이 앞서가도)
    if(S.ki>S.kend&&!E.some(e=>!e.P.dead)&&W.me&&anyP(p=>dxz(p,W.me.p)<7)) segEnd();
 }
  function koIn(){// '?office' (고혁명 조작): 리충성이 집무실에 들어갔는가 (걸어 들어가기 시작 15초 뒤엔 옮김)
    const o=K().office,Lr=W.me;if(!Lr) return true;
    if(room(Lr.p)==='office'||dxz(Lr.p,o.centre)<2.2) return true;
    if(S.win&&S.t - S.win>XT.vip.inT){Lr.wp=null;Lr.p=at(o.centre);return true;}
    return false;
 }

  /* ── 단검 · 투척단검 ── */
  function stab(){
    if(kn.cd>0) return;kn.cd=.38;kn.sa=1;sfx('click',{gain:.5,rate:.5});
    const e=eyeMe(),f=look(),xy=EXT();let b=null,bd=1e9;// xy 1.06: 높이 차 1.2 m 넘는 적은 못 찌름 (계단 · 층계참)
    for(const x of E){if(x.P.dead) continue;const c=eye(x.P),v=[c[0] - e[0],0,c[2] - e[2]],d=H(v[0],v[2]);if(d>1.75) continue;if(xy&&ab(x.P.p[1] - me.p[1])>=XT.stabY) continue;if((v[0]*f[0] + v[2]*f[2])/(d*(H(f[0],f[2])||1))<.72) continue;if(d<bd){bd=d;b=x;}}
    if(!b) return;
    const P=b.P,u=dir2(P.p,me.p),bk=fw(P.yaw)[0]*u[0] + fw(P.yaw)[2]*u[2]<-.2;
    if(b.px) G.coop.h3(b.nid,'s',bk?100:55,'body');else P.hp-=bk?100:55;mark();sfx('hit',{gain:.5,rate:.42});// 온라인 손님: 대리 적 → 방장에게
    if(P.hp<=0) kill(b,0);else {P.pose='hit';if(b.st===0) b.t*=dif('re');b.t+=.7;b.st=1;}// 다가오던 적(st 0)이 맞아 멈추면 첫 발까지의 타이머(생성 때 값)도 난이도 반응 배율 (react() 처럼 · 보통 = ×1 그대로) · 비틀거림 .7초는 그대로
 }
  function toss(){
    if(kn.cd>0||kn.n<=0||kn.ta>0) return;kn.n--;kn.cd=.5;kn.ta=.01;kn.pend=1;
 }
  function release(){
    kn.pend=0;const e=eyeMe(),f=look(),r=[-cos(me.yaw),0,sin(me.yaw)];
    kn.fly.push({p:[e[0] + f[0]*.4 + r[0]*.12,e[1] + f[1]*.4 - .04,e[2] + f[2]*.4 + r[2]*.12],v:[f[0]*24,f[1]*24 + .9,f[2]*24],s:0,yaw:me.yaw,t:0});
    sfx('click',{gain:.45,rate:.3});
 }
  function drop(p,y){if(EXT()) p=col(p,.08);kn.fl.push({p:at(p,.012),yaw:y??R()*6.3,r:(R() - .5)*.3});}// 1.06: 가구 · 기둥 안에 떨어진 단검은 밖으로
  function knives(dt){
    kn.cd-=dt;kn.sa=mx(0,kn.sa - dt*3.4);if(kn.ta>0){kn.ta+=dt/.45;if(kn.pend&&kn.ta>=.5) release();if(kn.ta>=1) kn.ta=0;}
    for(let i=kn.fly.length - 1;i>=0;i--){
      const k=kn.fly[i];k.t+=dt;k.v[1]-=7*dt;
      const sp=H(...k.v),d=[k.v[0]/sp,k.v[1]/sp,k.v[2]/sp],l=sp*dt;
      const al=[];for(const P of PP.list) if(P.vis!==false&&!P.dead&&!E.some(x=>x.P===P)){al.push([P,P.vis]);P.vis=false;}// 아군 (고혁명) 은 통과
      let h=null;try {h=PP.ray(k.p,d,l);} catch (x){}
      for(const [P,v] of al) P.vis=v;
      const tw=wray(k.p,d,l);
      if(h&&h.t<=tw){
        const e=!k.mr&&E.find(x=>x.P===h.P&&!x.P.dead);// mr 1.11 온라인 손님: 방장이 보낸 리충성 단검 (보기만 — 맞아도 피해 없음)
        if(e){if(e.px) G.coop.h3(e.nid,'t',h.part==='limb'?60:100,'body');else h.P.hp-=h.part==='limb'?60:100;k.npc||mark();sfx('hit',{gain:.45,rate:.5});if(h.P.hp<=0) kill(e,k.npc?-1:0);else {h.P.pose='hit';if(e.st===0) e.t*=dif('re');e.st=1;}// 단검처럼: 다가오던 적이 멈추면 첫 발 타이머 × 난이도 반응 배율
          k.npc||drop([h.P.p[0] + d[0]*.4,0,h.P.p[2] + d[2]*.4],k.yaw);}
        else k.npc||drop([k.p[0] + d[0]*(h.t - .3),0,k.p[2] + d[2]*(h.t - .3)]);// 리충성 단검(npc)은 바닥에 남지 않음
        kn.fly.splice(i,1);continue;
     }
      if(tw<l||k.p[1]<gnd(k.p[0],k.p[2]) + .03||k.t>3){
        const s=mx(0,tw - .15);k.npc||drop([k.p[0] + d[0]*s,0,k.p[2] + d[2]*s]);sfx('click',{gain:.35,rate:1.7,pos:k.p});kn.fly.splice(i,1);continue;
     }
      for(let j=0;j<3;j++) k.p[j]+=d[j]*l;
      k.s+=dt*24;
   }
    // 줍기: 밟고 지나가거나 E (고혁명 조작 중에는 단검 없음)
    if(S.ko){ui.km&&ui.km.forEach(e=>e.style.display='none');ui.p&&(ui.p.style.display='none');return;}
    let pr=null;
    for(let i=kn.fl.length - 1;i>=0;i--){
      const q=kn.fl[i].p,d=dxz(q,me.p);if(ab(q[1] - me.p[1])>1.2) continue;
      if(kn.n<6&&(d<1.05||d<2.2&&S.eq)){kn.fl.splice(i,1);kn.n++;sfx('click',{gain:.5,rate:1.2});S.eq=0;continue;}
      if(d<2.2&&kn.n<6) pr='[E] 투척단검 줍기';
   }
    const km=ui.km;if(km){let j=0;// 4 m 안의 바닥 단검: 작은 줍기 표지
      if(S.arm&&S.walk&&!S.dead&&S.bk<.5&&kn.n<6) for(const k of kn.fl){const d=dxz(k.p,me.p);if(d>4||j>=km.length) continue;
        const q=G.project([k.p[0],k.p[1] + .22,k.p[2]]);if(!q||q[2]<=0) continue;const e=km[j++];e.style.display='block';e.style.left=q[0] + 'px';e.style.top=q[1] + 'px';e.style.opacity=d<2.2?1:.55;}
      for(;j<km.length;j++) km[j].style.display='none';}
    ui.p&&(ui.p.style.display=pr&&!S.bot&&S.walk?'block':'none',pr&&(ui.p.textContent=pr));
 }
  function drawKnives(){// 날아가는 단검: 최소 화면 크기 · 기울어진 회전면 · 빛나는 날 · 잔상 · 반짝임. 바닥 단검: 날이 빛을 받음
    if(!G.draw||!G.meshes||!G.meshes.s3knife) return;
    const c=G.cam.pos,F=innerHeight*.5/Math.tan((G.cam.fov||1.1)*.5),ppm=p=>F/(H(p[0] - c[0],p[1] - c[1],p[2] - c[2])||1);
    const star=(m,z,g,px)=>{if(g<.06) return;const p=M4.point(m,[.012,0,z]);G.draw('s3kglint',M4.trs(p,G.time*3,.4,0,mx(.02,px/ppm(p))),[g,g,g,0]);};
    for(const k of kn.fly){
      const s=mx(1.3,20/(.286*ppm(k.p))),m=M4.trs(k.p,k.yaw + .8,-k.s,0,s),g=cos(k.s)**16;
      G.draw('s3knife',m);G.draw('s3kedge',m,[.8 + 3*g,.8 + 3*g,.8 + 3*g,0]);star(m,.09,2.5*g,7);
      const sp=H(...k.v),u=[k.v[0]/sp,k.v[1]/sp,k.v[2]/sp],t=M4.fromDir(k.p,u,0,1),w=mx(.004,1.4/ppm(k.p)),ln=mn(k.t*sp*.8,.9);
      if(ln>.05){for(let i=0;i<3;i++){t[i]*=w;t[4 + i]*=w;t[8 + i]*=ln;}G.draw('s3kstk',t,[.22,.22,.22,0]);}
   }
    for(const k of kn.fl){const m=M4.trs(k.p,k.yaw,0,k.r,1),g=mx(0,sin(G.time*1.9 + k.yaw*5))**20;
      G.draw('s3knife',m);G.draw('s3kedge',m,[.55 + 2*g,.55 + 2*g,.55 + 2*g,0]);star(m,.11,1.8*g,5);}
 }
  function knifeMesh(){// 투척단검: 마름모 단면 칼날 · 가드 · 손잡이 (모델 +Z = 칼끝, 칼날 면은 XZ 평면) + 발광 메시: 날 · 잔상 · 반짝임
    let V=[];const O={};
    const tri=(a,b,c,col,ref,mt=-2)=>{
      const e=[b[0] - a[0],b[1] - a[1],b[2] - a[2]],f=[c[0] - a[0],c[1] - a[1],c[2] - a[2]];let n=nrm([e[1]*f[2] - e[2]*f[1],e[2]*f[0] - e[0]*f[2],e[0]*f[1] - e[1]*f[0]]);
      if(n[0]*ref[0] + n[1]*ref[1] + n[2]*ref[2]<0){[b,c]=[c,b];n=n.map(x=>-x);}
      for(const p of [a,b,c]) V.push(p[0],p[1],p[2],n[0],n[1],n[2],col[0],col[1],col[2],mt);
   };
    const loft=(sc,col,mt)=>{// 단면 [z, 점들, 중심 x]
      for(let s=0;s<sc.length - 1;s++){
        const [z0,A,c0=0]=sc[s],[z1,B,c1=0]=sc[s + 1],n=A.length;
        for(let i=0;i<n;i++){const j=(i + 1) % n,a=[...A[i],z0],b=[...A[j],z0],c=[...B[j],z1],d=[...B[i],z1],m=[(a[0] + b[0] + c[0] + d[0] - 2*c0 - 2*c1)/4,(a[1] + b[1] + c[1] + d[1])/4,0];tri(a,b,c,col,m,mt);tri(a,c,d,col,m,mt);}
     }
      for(const [s,dz] of [[sc[0],-1],[sc[sc.length - 1],1]]){const [z,A,cx=0]=s;for(let i=0;i<A.length;i++) tri([cx,0,z],[...A[i],z],[...A[(i + 1) % A.length],z],col,[0,0,dz],mt);}
   };
    const dia=(w,t,x=0)=>[[x + w,0],[x,t],[x - w,0],[x,-t]];
    const ring=(rx,ry,n=8)=>Array.from({length:n},(_,i)=>[cos(i/n*2*PI)*rx,sin(i/n*2*PI)*ry]);
    const bw=z=>z<.1?.0135 - z*.012:(.0123)*Math.sqrt(mx(0,1 - (z - .1)/.078)) + .0004,BZ=[0,.03,.07,.1,.125,.145,.16,.17,.176];
    loft(BZ.map(z=>{const w=bw(z);return[z,dia(w,.0006 + w*.2)];}),[.74,.76,.8],1);// 칼날 (엔진 3 mesh3: 재질 1 = 광택 강철)
    loft([[-.006,ring(.026,.007)],[.004,ring(.024,.006)]],[.16,.16,.17],.6);// 가드 (반광)
    loft([-.11,-.1,-.07,-.04,-.012,-.006].map((z,i)=>[z,ring(i?.0108 + .001*sin(i*1.3):.008,i?.0078:.006)]),[.06,.052,.045]);// 손잡이
    O.k=new Float32Array(V);V=[];
    for(const sg of [1,-1]) loft(BZ.slice(0,-1).map(z=>{const x=sg*(bw(z) + .0012);return[z,dia(.0022,.0011,x),x];}),[.85,.9,.95],2);// 벼린 날 (발광)
    O.e=new Float32Array(V);V=[];
    loft([[-1,dia(.05,.05)],[-.6,dia(.6,.6)],[0,dia(1,1)]],[.75,.82,.92],2);O.s=new Float32Array(V);V=[];// 잔상 (단위 길이)
    for(const [a,b] of [[1,.12],[.12,1]]) loft([[-.12,dia(.0001,.0001)],[0,dia(a,b)],[.12,dia(.0001,.0001)]],[1,.97,.9],2);// 반짝임 (십자 별)
    loft([[-1,dia(.0001,.0001)],[0,dia(.12,.12)],[1,dia(.0001,.0001)]],[1,.97,.9],2);O.g=new Float32Array(V);
    return O;
 }
  /* ── 연출 ── */
  function act(a){
    const k=K(),m=k.meet,c=m.centre;
    if(a==='card'){S.cm='est';S.ct=0;S.bk=S.bkT=1;ui.t.style.opacity=1;later(3.6,()=>ui.t.style.opacity=0);W.me.vis=true;}
    if(a==='fade'){S.bkT=0;S.bkR=.6;}
    if(a==='seat'){S.bkT=1;S.bkR=4;later(.3,()=>{S.cm='fp';W.me.vis=false;me.p=offAt(m.head,dir2(m.head,c),.15);me.yaw=yawTo(m.head,c);me.pit=-.12;me.eh=me.ehT=1.2;S.bkT=0;S.bkR=1.4;});}
    if(a==='stand'){// (리충성이 나간다): 일어서서 문으로
      me.ehT=1.62;me.ehR=1.6;S.dm=1;S.spk=null;for(const P of W.o) P.look=eyeMe();
      later(.9,()=>{S.walk=1;ui.h.style.opacity=1;later(7,()=>ui.h.style.opacity=0);});
   }
    if(a==='storm'){// (리옥선의 부하들이 들이닥친다): 뒤돌아본 순간 닫히는 문 틈으로
      S.walk=0;S.fix=offAt(m.doors,mOut(),-3,0);S.fix[1]+=1.3;S.fixF=S.t + 3.2;S.fixR=3;
      if(NG()&&!lv(me.p)){const o=mOut();me.p=offAt(m.doors,o,1.6,(R() - .5)*1.6);me.yaw=atan2(o[0],o[2]);me.j={};me.jo=0;}// 1.11 온라인: 다른 사람이 먼저 나가 관문이 열렸는데 아직 회의실 안 → 문 밖 (이 장면 시작 자리 · 닫히는 문에 갇히지 않게 · 혼자는 늘 이미 밖)
      (k.storm||[]).slice(0,6).forEach((q,i)=>{
        const P=add('nk',{p:at(q),yaw:q[3]||0,gun:'ak',seed:500 + i*7,pose:'run'});W.storm.push(P);
        const tg=W.o[i % mx(1,W.o.length)];walk(P,[lerp3(at(q),tg?tg.p:at(c),.45)],2.6,Q=>{Q.pose='aim';Q.aim=tg?eye(tg):at(c,1);},'run');
     });
      for(const P of W.o) P.look=W.storm[0]?eye(W.storm[0]):null;
      sfx('crash',{gain:.35,rate:1.6,pos:at(c,1)});
      later(.9,()=>{S.dm=0;S.dmR=.55;});
   }
    if(a==='shots'){// (총소리 여러발과 함께 고위간부 전원이 사망한다) — 닫힌 문 너머 소리만
      const p=at(c,1.2);
      for(let i=0;i<16;i++) later(i<6?i*.11:.8 + R()*2.4,()=>{sfx('rifle',{pos:p,gain:.55,rate:.6 + R()*.12});if(R()<.3) sfx('gun',{pos:p,gain:.25,rate:.7});S.sh=mx(S.sh,.12);});
      later(1,()=>{for(const P of W.o){P.dead=true;P.vis=false;}for(const P of W.storm) P.vis=false;});
   }
    if(a==='danger'){// (리충성도 위험에 처한다): 복도에 부하 두셋
      S.walk=1;S.fix=null;const P=k.path,i=near(me.p),ok=q=>dxz(q,me.p)>5&&dxz(q,k.ko)>3.5,sp=(k.spawns||[]).filter(q=>ok(q)&&dxz(q,me.p)<20).sort((a,b)=>dxz(a,me.p) - dxz(b,me.p)).slice(0,2);
      for(let j=i + 1;j<P.length&&sp.length<2;j++) if(ok(P[j])&&dxz(P[j],me.p)<dxz(k.ko,me.p)) sp.push([P[j][0],0,P[j][2],yawTo(P[j],me.p)]);
      NGG()||sp.forEach((q,j)=>{const e=spawnE(q,'th');e.t=1.6 + j*.4;e.hold=S.t + 3.4 + j*.5;});// 고혁명이 외치는 동안은 아직 쏘지 않음
      G.sfx.music('combat');
   }
    if(a==='koin'){const P=W.ko;P.vis=true;P.p=at(k.ko);P.yaw=yawTo(k.ko,me.p);P.look=eyeMe();P.pose='stand';S.fix=P;S.fixF=S.t + 3.6;S.fixR=2.4;}
    if(a==='run'){S.walk=1;}
    if(a==='fight1'){fight(1);}
    if(a==='fight2'){fight(2);}
    if(a==='arrive'){// 집무실 문 앞: 고혁명은 문 옆에 서고 문이 열림 (1.06 고혁명 조작: 플레이어가 권총을 든 채 리충성을 문까지 — vipStep)
      S.fight=0;G.sfx.music('off');S.dof=1;
      if(!S.ko){S.arm=0;ui.f&&(ui.f.style.display='none');PP.fp.on=0;
        const o=k.office.door,u=oIn();walk(W.ko,[offAt(o,u,-1.2,1.2)],1.8,P=>{P.yaw=yawTo(P.p,me.p);P.look=eyeMe();});}
   }
    if(a==='bye'){// (고혁명은 돌아간다)
      koOff(1);// 1.06: 다시 리충성 시점 (짧은 암전)
      S.walk=0;const P=W.ko,N=k.path.length - 1;P.wp=null;P.look=eyeMe();P.yaw=yawTo(P.p,me.p);S.fix=P;S.fixF=S.t + 3;S.fixR=2;
      P.pose='salute';P.gun=0;// 경례 (권총은 집어넣고. 인물 모듈에 없으면 'stand' 처럼 보임) → 1.6 초 뒤 돌아서 복도로
      later(1.6,()=>{P.look=null;P.gun=KG();walk(P,[k.path[N - 1],k.path[mx(0,N - 3)]],1.6,Q=>Q.vis=false);});
      later(2.4,()=>{S.dof=0;S.dofR=.5;});
   }
    if(a==='grab'){// 숨어 있던 부하 둘이 양팔을 잡고 무릎 꿇림
      S.walk=0;S.lock=1;S.fix=at(k.office.ok,1.5);S.fixF=S.t + 3;S.fixR=2;
      W.amb.forEach((P,i)=>{const s=i?-1:1,f=fw(me.yaw);P.vis=true;P.gun='ak';walk(P,[at([me.p[0] - f[2]*s*.55,0,me.p[2] + f[0]*s*.55])],3.2,Q=>{Q.pose='grip';Q.yaw=me.yaw;},'run');});
      later(1.1,()=>{S.sh=.7;sfx('hit',{gain:.3,rate:.35});S.held=1;S.ht=S.t;S.k0=me.p.slice();S.y00=me.yaw;});
      later(1.5,()=>{me.ehT=1.04;me.ehR=2.6;sfx('hit',{gain:.25,rate:.25});S.sh=mx(S.sh,.5);});
   }
    if(a==='okin'){
      const o=k.office.ok,am=k.office.ambush[2],P=W.ok,s=am||[o[0] - sin(o[3])*2.4,0,o[2] - cos(o[3])*2.4];
      P.vis=true;P.p=at(s);walk(P,[o],1.15,Q=>{Q.yaw=yawTo(Q.p,me.p);Q.look=eyeMe();});S.fix=P;S.fixF=S.t + 4;S.fixR=1.6;
   }
    if(a==='raise'){const P=W.ok;P.gun='pistol';P.pose='aim';P.aim=eyeMe();P.look=eyeMe();sfx('click',{gain:.7,rate:.7});S.fix=P;S.fixF=S.t + 2;}
    if(a==='burst'){// 문이 벌컥: 고혁명
      S.dof=1;S.dofR=5;sfx('crash',{gain:.4,rate:1.8});const o=k.office.door,u=oIn(),P=W.ko;
      const f=fw(me.yaw),q=at([me.p[0] - f[2]*1.7 + f[0]*.5,0,me.p[2] + f[0]*1.7 + f[2]*.5]);// 문에서 리충성 옆으로 뛰어듦 (곁눈으로 보임)
      P.vis=true;P.wp=null;P.p=offAt(o,u,-.8);P.yaw=atan2(u[0],u[2]);walk(P,[offAt(o,u,1.2),q],3.4,Q=>{Q.pose='aim';Q.aim=eye(W.ok);Q.look=eye(W.ok);},'run');
      later(.6,()=>{S.fix=P;S.fixF=S.t + 3;S.fixR=3;S.lw=1.25;});
   }
    if(a==='fire'){// 이미 방아쇠를 당겼다 — 총성 순간 암전, 몸은 보여주지 않는다
      S.fix=W.ok;S.fixF=S.t + 1;S.fixR=9;S.lw=.6;W.ok.pose='aim';
      later(.4,()=>{S.bk=S.bkT=1;W.ok.pose='fire';sfx('gun',{gain:1.4,rate:1.1});sfx('pistol');showDl(0);later(.25,()=>sfx('ring',{gain:.25}));});
   }
    if(a==='end') end();
 }
  function end(){
    S.beat='end';S.nx=1e9;showDl(0);gate(null);S.walk=0;S.fight=0;xReset();S.cp=0;document.pointerLockElement&&document.exitPointerLock();
    ui.f&&(ui.f.style.display='none');PP.fp.on=0;S.bk=S.bkT=1;G.sfx.music('off');
    if(G.story&&G.story.next&&G.story.next(3)) return;// 캠페인: 끝 카드 대신 장 넘김 카드 → 스토리 4 (mod_story)
    const e=ui.end;if(!e) return;
    e.innerHTML='<h2>스토리 3 — 끝</h2><p class=c>북한 주석궁 : 다시 지금 북한으로 · 조선민주주의인민공화국편</p><div><button>처음 화면</button> <button>다시 하기</button></div>';
    const b=e.querySelectorAll('button');
    b[0].onclick=()=>{e.style.display='none';G.story&&G.story.title?G.story.title():(stop(),location.reload());};
    b[1].onclick=()=>{e.style.display='none';start();};
    e.style.display='grid';
 }

  /* ── 조작 관문 ── */
  const OBJ={leave:'회의실을 나가라',toko:'고혁명에게 달려가라',seg:'고혁명을 따라가라 — 놓친 적은 단검으로',office:'집무실로 들어가라'};
  const out=(p=me.p)=>{const m=K().meet,o=mOut(),v=[p[0] - m.doors[0],0,p[2] - m.doors[2]];return v[0]*o[0] + v[2]*o[2];};// p 1.11 그 사람 (혼자 = 나)
  const lv=p=>out(p)>1.2||(room(p)&&room(p)!=='meet'&&out(p)>.5);// p 가 회의실을 나갔는가 ('?leave')
  const GT={
    leave:()=>anyP(lv),// 1.11 온라인 방장: 누구든 (혼자 = 나)
    toko:()=>anyP(p=>dxz(p,W.ko.p)<2.6)&&!E.some(e=>!e.P.dead)||S.t - S.gt>25,
    seg:()=>S.segDone,
    office:()=>S.ko?koIn():anyP(p=>room(p)==='office'||dxz(p,K().office.centre)<2.2),// 고혁명 조작: 리충성이 들어가면 · 1.11 온라인: 누구든 들어가면
 };
  function gate(g){
    S.g=g;S.gt=S.t;ui.o&&(ui.o.textContent=g&&OBJ[g]?'▸ ' + objT(g):'',ui.o.style.opacity=g&&OBJ[g]?1:0);
    const k=K(),m=k.meet,c=m.centre,o=mOut();
    if(g==='leave'){// 식탁 옆으로 돌아 문으로
      const ax=dir2(m.head,c),pp=[-ax[2],0,ax[0]],sg=Math.sign((m.doors[0] - c[0])*pp[0] + (m.doors[2] - c[2])*pp[2])||1;
      let w=1;for(const q of m.seats) w=mx(w,ab((q[0] - c[0])*pp[0] + (q[2] - c[2])*pp[2]) + .9);
      const sd=(p,s)=>at([p[0] + pp[0]*w*sg + ax[0]*s,0,p[2] + pp[2]*w*sg + ax[2]*s]);
      const L2=dxz(m.head,c),fe=(m.doors[0] - c[0])*ax[0] + (m.doors[2] - c[2])*ax[2]>L2*.8;
      S.path=[sd(m.head,.4),sd(c,0),...fe?[sd(c,L2)]:[],offAt(m.doors,o,-1.4),offAt(m.doors,o,2.2)];
   } else S.path=g==='toko'?[W.ko.p.slice()]:g==='office'?S.ko?[offAt(k.office.door,oIn(),-1.8)]:[offAt(k.office.door,oIn(),-1),offAt(k.office.door,oIn(),1.2),at(k.office.centre)]:null;
 }
  function marker(){// 목표 표지
    const g=S.g,k=K();
    const q=g==='leave'?k.meet.doors:g==='toko'?W.ko.p:g==='office'?k.office.door:g!=='seg'?null
      :S.ko?X.ph&&!X.cfg?S.ki<=S.kend?k.path[mn(S.ki,k.path.length - 1)]:null:X.ph&&W.me&&dxz(me.p,W.me.p)>7?W.me.p:null// 고혁명 조작: 호위 = 다음 경로점 · 버티기 = 7 m 넘게 떨어진 리충성
      :W.ko&&X.ph!=='stairs'&&dxz(me.p,W.ko.p)>7?W.ko.p:null;
    const m=ui.m;if(!m) return;
    if(!q||S.bk>.5||S.dead){m.style.display='none';return;}
    const p=G.project([q[0],(q[1]||gnd(q[0],q[2])) + 2,q[2]]);
    if(!p||p[2]<=0){m.style.display='none';return;}
    m.style.display='block';m.style.left=p[0] + 'px';m.style.top=p[1] + 'px';m.lastChild.textContent=Math.round(dxz(me.p,q)) + ' m';
 }

  /* ── 1인칭 ── */
  function botFight(){// 자동 진행: 놓친 적 → 단검 · 투척, 단검 줍기, 고혁명 따라가기
    const e0=eyeMe(),nv=EXT()?nav2:navTo;let b=null,bd=1e9;// nv 1.06: 경로점 둘레에서 멈추지 않는 길찾기
    for(const e of E){if(e.P.dead||e.k==='ko'&&e.st===0) continue;const d=dxz(e.P.p,me.p);if(e.k!=='ko'&&d<bd||e.k==='ko'&&d<9&&d<bd){bd=d;b=e;}}
    let g=null;
    if(b){
      const c=eye(b.P),see=los(e0,c);
      const tq=[c[0],c[1] - .35 + .5*7*(bd/24)**2,c[2]];// 포물선 보정
      const yy=yawTo(me.p,tq),pp=atan2(tq[1] - e0[1],dxz(tq,e0));me.yaw+=wrap(yy - me.yaw)*mn(1,G.dt*10);me.pit+=(pp - me.pit)*mn(1,G.dt*10);
      const ok=ab(wrap(yy - me.yaw))<.06;
      if(bd<1.5){if(ok) stab();return 0;}
      if(see&&kn.n>0&&bd<18){if(ok&&kn.cd<=0) toss();return 0;}
      g=nv(me.p,b.P.p);
   } else if(kn.n<6&&kn.fl.length){
      let f=null,fd=1e9;for(const k of kn.fl){if(k.no) continue;const d=dxz(k.p,me.p);if(d<fd){fd=d;f=k;}}
      if(fd<16){g=nv(me.p,f.p);if(EXT()){if(S.bkf!==f){S.bkf=f;S.bkt=0;}S.bkt+=G.dt;if(S.bkt>8) f.no=1;}}// 1.06 봇: 8초 안에 못 줍는 단검(닫힌 문 너머 등)은 포기
   }
    if(!g&&W.ko) {const d=dxz(me.p,W.ko.p);if(d<2.8) return 0;g=nv(me.p,W.ko.p);}
    if(!g) return 0;
    const a=wrap(yawTo(me.p,g) - me.yaw);me.yaw+=a*mn(1,G.dt*7);me.pit+=(-.05 - me.pit)*mn(1,G.dt*3);
    return ab(a)<.8?1:.2;
 }
  function botKo(){// 자동 진행 (고혁명 조작): 보이는 적 가슴 → 백두산 권총 (반자동 · 12 m 넘으면 조준 · 비면 장전), 호위 = 다음 경로점 (리충성이 6 m 넘게 처지면 기다림), 버티기 = 남은 적 쪽으로
    const a=AR(),I=a&&a.bound?a.inp:null,e0=eyeMe();let b=null,bd=1e9,bc=null;
    for(const e of E){if(e.P.dead||e.P.vis===false) continue;const c=eye(e.P),q=[c[0],c[1] - .4,c[2]],d=dxz(e.P.p,me.p);if(d<bd&&d<45&&los(e0,q)){bd=d;b=e;bc=q;}}
    if(I&&a.mag===0&&a.pool>0) I.rl=1;
    if(b){
      const yy=yawTo(me.p,bc),pp=atan2(bc[1] - e0[1],dxz(bc,e0));me.yaw+=wrap(yy - me.yaw)*mn(1,G.dt*12);me.pit+=(pp - me.pit)*mn(1,G.dt*12);
      if(I&&ab(wrap(yy - me.yaw))<.04&&ab(pp - me.pit)<.05){I.fire=(S.bf=S.bf?0:1);I.ads=bd>12?1:0;}
      return 0;
   }
    if(I&&a.cur&&a.mag<a.W[a.cur].mag&&a.pool>0) I.rl=1;// 쉴 때 장전
    const P=K().path,al=E.filter(e=>!e.P.dead);let g=null;
    if(X.ph&&!X.cfg){if(W.me&&dxz(me.p,W.me.p)>6) return 0;g=S.ki<=S.kend?nav2(me.p,P[mn(S.ki,P.length - 1)]):al.length?nav2(me.p,al[0].P.p):null;}
    else if(al.length){const f=al.sort((x,y)=>dxz(x.P.p,me.p) - dxz(y.P.p,me.p))[0];if(dxz(f.P.p,me.p)>3){g=nav2(me.p,f.P.p);S.brun=X.cfg?1:0;}}
    if(!g) return 0;
    const t=wrap(yawTo(me.p,g) - me.yaw);me.yaw+=t*mn(1,G.dt*7);me.pit+=(-.05 - me.pit)*mn(1,G.dt*3);
    return ab(t)<.8?1:.2;
 }
  function bot(dt){
    if(S.ko){const a=AR();if(a&&a.bound) for(const q in a.inp) a.inp[q]=0;S.brun=0;}// 고혁명 조작: 무기 입력은 botKo 가 매 프레임 새로
    if(S.g==='seg'||S.fight) return S.ko?botKo():botFight();
    const w=S.path&&S.path[0];if(!w){if(S.g&&(S.rp=(S.rp||0) + dt)>2){S.rp=0;gate(S.g);}return 0;}
    const d=dxz(me.p,w);if(d<(S.path.length>1?.7:.45)){S.path.shift();return 0;}
    const a=wrap(yawTo(me.p,w) - me.yaw);me.yaw+=a*mn(1,dt*7);me.pit+=(-.05 - me.pit)*mn(1,dt*3);
    S.bs=(S.bs||0) + dt;if(S.bs>1.2){if(S.bp&&dxz(me.p,S.bp)<.2){const s=S.sd=-(S.sd||1);S.path.unshift(at([me.p[0] - cos(me.yaw)*1.2*s,0,me.p[2] + sin(me.yaw)*1.2*s]));}S.bs=0;S.bp=me.p.slice();}
    return ab(a)<.8?1:.15;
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
  function stepMe(dt){
    const k=G.keys;let f=0,s=0;
    if(S.bot) f=bot(dt);else {f=(k.KeyW||k.ArrowUp?1:0) - (k.KeyS||k.ArrowDown?1:0);s=(k.KeyD||k.ArrowRight?1:0) - (k.KeyA||k.ArrowLeft?1:0);}
    const a=S.ko?AR():null,V=a&&a.bound?a.view:null,ck=S.ko&&!S.bot&&!!k.KeyC;// 고혁명 조작: C 앉기 (눈높이 −.5 · 걸음 ×.5) · 총마다 걸음 배율 · 조준 중에는 달리지 않음
    const sv=slPre(dt,ck,f,s,S.ko&&!S.bot&&!S.lock&&!S.held,V,a,3.8,1.9*.5),cr=ck&&!me.slk||me.sl>0;// G2 슬라이딩: 고혁명 조작(권총 · C 앉기가 있는 구간)에서만 — 리충성(단검)에는 앉기 키가 없음
    if(S.ko){me.cr=cr?1:0;me.ehT=1.62 - me.cr*XT.vip.crE;}
    const run=S.bot?S.ko?S.brun:S.fight||S.g==='toko':(k.ShiftLeft||k.ShiftRight)&&!cr&&!(V&&a.inp.ads),n=H(f,s)||1,sp=(run?3.8:1.9)*(cr?.5:1)*(V?V.mv:1)/n;
    me.rn=run&&f>0&&!S.bot?1:0;
    const vx=sv?sv[0]:(sin(me.yaw)*f - cos(me.yaw)*s)*sp,vz=sv?sv[1]:(cos(me.yaw)*f + sin(me.yaw)*s)*sp;
    const p0=me.p.slice(),m=Math.ceil(dt/.03),h=dt/m;
    for(let i=0;i<m;i++) me.p=col([me.p[0] + vx*h,me.p[1],me.p[2] + vz*h],.3);
    sv&&slPost(dt,p0,sv);
    const v=dt>0?dxz(me.p,p0)/dt:0,b0=Math.floor(me.bob/PI);S.v=cl(v/3.8,0,1);S.run=run&&v>.5?1:0;
    me.bob+=v*dt*4.2;me.bA+=((v>.3&&!(me.sl>0)?1:0) - me.bA)*mn(1,dt*7);
    if(Math.floor(me.bob/PI)!==b0&&me.bA>.3&&!(me.j.y>0)) sfx('click',{gain:.5,rate:.17 + R()*.05});// 발소리 (대리석 · 점프 중에는 없음)
 }
  const T=[0,0,0];
  function spkP(s){if(s==='all'){const c=K().meet.centre;return[c[0],gnd(c[0],c[2]) + 1.15,c[2]];}return typeof s==='number'?W.o[s]:W[s];}
  function camera(dt){
    const c=G.cam,t=G.time,k=K(),m=k.meet;
    if(S.cm==='est'){// 시작: 식탁 맞은편에서 상석으로 천천히 다가가는 카메라
      S.ct+=dt;const u=mn(S.ct/15,1),e=u*u*(3 - 2*u),h=m.head,ax=dir2(h,m.centre),L2=dxz(h,m.centre)*2,pp=[-ax[2],0,ax[0]];
      const a=[h[0] + ax[0]*L2*.95 + pp[0]*1.2,gnd(h[0],h[2]) + 2.7,h[2] + ax[2]*L2*.95 + pp[2]*1.2],b=[h[0] + ax[0]*L2*.42 + pp[0]*.7,gnd(h[0],h[2]) + 1.9,h[2] + ax[2]*L2*.42 + pp[2]*.7];
      c.pos=lerp3(a,b,e);c.target=at(h,1.05);c.fov=.72;c.near=.1;c.up=[0,1,0];return;
   }
    let tg=S.fix&&(S.fix.p?eye(S.fix):S.fix);
    if(!tg&&S.spk!=null&&S.spk!=='me'){const P=spkP(S.spk);if(P) tg=P.p?(P.vis!==false?eye(P):null):P;}
    if(S.held&&!tg&&W.ok&&W.ok.vis) tg=eye(W.ok);
    me.eh+=(me.ehT - me.eh)*mn(1,dt*me.ehR);
    if(S.held&&S.k0){const u=cl((S.t - S.ht - .4)/1.1,0,1),q=K().office.kneel,e=u*u*(3 - 2*u);me.p=lerp3(S.k0,at(q),e);held(0);}
    const ey=[me.p[0] - cos(me.yaw)*sin(me.bob)*.02*me.bA,me.p[1] + me.eh + me.jo + (ab(cos(me.bob)) - .7)*.04*me.bA,me.p[2] + sin(me.yaw)*sin(me.bob)*.02*me.bA];
    if(!S.walk) me.bA*=.9;
    if(tg&&(S.t<S.fixF||!S.walk&&(S.mv<0||S.bot))){
      const d=[tg[0] - ey[0],tg[1] - ey[1],tg[2] - ey[2]],r=S.t<S.fixF?S.fixR:S.lock?.9:1.6;
      me.yaw+=wrap(atan2(d[0],d[2]) - me.yaw)*mn(1,dt*r);me.pit+=(cl(atan2(d[1],H(d[0],d[2])),-1,1) - me.pit)*mn(1,dt*r);
   }
    if(S.lock&&W.ok&&W.ok.vis&&!W.ok.wp){const y0=yawTo(me.p,W.ok.p),w=S.lw||.6;me.yaw=y0 + cl(wrap(me.yaw - y0),-w,w);me.pit=cl(me.pit,-.45,.4);}
    S.mv-=dt;S.sh=mx(0,S.sh - dt*1.4);
    const a=S.ko?AR():null,V=a&&a.bound?a.view:null;// 고혁명 조작: 조준 · 시야 · 반동은 G.arms (스토리 4 · 5 처럼)
    const sh=S.sh*S.sh,yw=me.yaw + sh*.05*sin(t*37),pt=me.pit + sh*.04*sin(t*29 + 1) + kn.sa*.012 + (V?V.kick:0);
    T[0]=ey[0] + sin(yw)*cos(pt);T[1]=ey[1] + sin(pt);T[2]=ey[2] + cos(yw)*cos(pt);
    c.pos=ey;c.target=T.slice();c.up=slUp(dt,yw)||[0,1,0];c.near=.06;c.fov=1.12*(V?V.fovK:1);// G2: 슬라이딩 중 카메라 롤
    const F=PP.fp;F.on=S.arm&&!S.dead&&!S.dn&&S.bk<.5?1:0;F.bob=me.bob;
    if(S.ko){F.kind='nk';F.throw=0;}// 동무(스토리 2)와 같은 북한군 소매 · 총 · 조준 · 반동 · 장전은 G.arms 가 씀
    else {F.kind='suit';F.gun='knife';F.aim=0;F.kick=kn.sa;F.throw=kn.ta;F.reload=0;}
    ui.x&&(ui.x.style.display=V&&V.ads>.5?'none':'');
    me.sw[0]*=.9;me.sw[1]*=.9;F.sway=me.sw;
 }
  function npc(dt){// 경로점 이동 · 말하기 · 시선
    for(const P of PP.list){
      if(!P.wp) continue;
      const w=P.wp[0],dx=w[0] - P.p[0],dz=w[2] - P.p[2],d=H(dx,dz);
      P.stk+=dt;
      if(d<.08||P.stk>9){P.wp.shift();P.stk=0;if(d>=.08) P.p=at(w);if(!P.wp.length){P.wp=null;P.pose='stand';P.done&&P.done(P);}continue;}
      const s=mn(d,P.sp*dt);P.p=col([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.25);
      P.yaw+=wrap(atan2(dx,dz) - P.yaw)*mn(1,dt*6);
   }
    const tk=S.t<S.lineEnd;
    W.o.forEach((P,i)=>{// 말하는 간부는 상석을, 나머지는 말하는 사람을 봄
      P.talk=tk&&(S.spk==='all'?i<5:S.spk===i)?1:0;
      if(S.beat==='meet'&&!P.dead&&tk) P.look=S.spk==='me'||S.spk==='all'||S.spk===i?G.cam.pos:typeof S.spk==='number'&&W.o[S.spk]?eye(W.o[S.spk]):P.look;
   });
    for(const k of ['ko','ok','me']) if(W[k]) W[k].talk=tk&&S.spk===k?1:0;// me: 고혁명 조작 중 보이는 리충성 ('@escort2' 대사)
    if(W.ok&&W.ok.vis&&S.held&&W.ok.pose!=='aim'&&W.ok.pose!=='fire'&&!W.ok.wp) W.ok.look=G.cam.pos;
    if(W.ok&&(W.ok.pose==='aim'||W.ok.pose==='fire')) W.ok.aim=G.cam.pos;
 }
  function dress(dt){// 환경 · 조명 · 소리
    G.shadowFocus=me.p;G.shadowRange=16;
    if(S.held&&W.ok&&W.ok.vis){const p=W.ok.p;L([p[0] + sin(me.yaw + 2.2)*1.4,p[1] + 2.2,p[2] + cos(me.yaw + 2.2)*1.4],[1,.82,.6],1.2,7);}// 집무실: 얼굴이 보이게 따뜻한 보조광
    const bk=ui.bk;if(bk){S.bk+=cl(S.bkT - S.bk,-dt*S.bkR,dt*S.bkR);bk.style.opacity=S.bk;}
    const d=doors();if(d){d.meet=(d.meet||0) + cl(S.dm - (d.meet||0),-dt*S.dmR,dt*S.dmR);d.office=(d.office||0) + cl(S.dof - (d.office||0),-dt*S.dofR,dt*S.dofR);}
    if(G.frame % 6===0&&G.cam.target) G.sfx.listener(G.cam.pos,V3.norm(V3.sub(G.cam.target,G.cam.pos)));
 }
  function hud(dt){
    if(!ui.f) return;
    const sh=S.arm&&!S.dead&&S.beat!=='end';ui.f.style.display=sh?'block':'none';
    if(!sh) return;
    const rg=dif('regen',[5,22]);if(!S.dn&&S.t - me.ht>rg[0]) me.hp=mn(100,me.hp + rg[1]*dt);// 회복: 난이도 regen (쉬움 5초 뒤 초당 22 · 보통 6초 · 16 · 어려움 8초 · 11)
    S.hu=mx(0,S.hu - dt*1.5);S.hm=mx(0,S.hm - dt*4);
    ui.hpi.style.width=me.hp + '%';ui.hpb.textContent=Math.ceil(me.hp);
    ui.bv.style.opacity=mx(S.hu,me.hp<40?(1 - me.hp/40)*.8:0);ui.hm.style.opacity=S.hm;
    ui.ki.forEach((e,i)=>e.className=i<kn.n?'':'e');ui.kb.textContent=kn.n;
    if(S.kui!==S.ko){S.kui=S.ko;ui.n.textContent=S.ko?HINTK:HINT;ui.kw.style.display=S.ko?'none':'';X.hs='';}// 고혁명 조작: 권총 조작 안내 · 투척단검 수 숨김 (무기 HUD 는 G.arms #wh)
    ui.n.style.opacity=S.t<(S.hintT||0)?1:.35;
    xHud();
 }
  const HINT='좌클릭 단검 · 우클릭/Q 투척단검 · E 줍기 · Shift 달리기 · Space 점프',HINTK='좌클릭 사격 · 우클릭 조준 · R 재장전 · C 앉기 · Shift 달리기 · Space 점프';// 고혁명: 예비 탄창 무한
  function xHud(){// 1.06 버티기: 공세 n / m · 고혁명 체력 막대 (바뀔 때만 씀) · 고혁명 조작: 모든 단계에 리충성 체력 막대
    const w=ui.xw,c=X.cfg;if(!w) return;
    const kh=S.ko?!!X.ph:!!(c&&c.kh),wc=!!(c&&c.wc),on=(kh||wc)&&!S.dead,hp=on&&kh?Math.ceil(mx(0,S.khp)):-1,s=on?hp + '|' + (wc?mn(X.wv,c.W.length) + '/' + c.W.length:'') + '|' + S.ko:'';
    if(s===X.hs) return;X.hs=s;w.style.display=on?'flex':'none';if(!on) return;
    ui.xwv.style.display=wc?'block':'none';if(wc) ui.xwv.textContent='공세 ' + mx(1,mn(X.wv,c.W.length)) + ' / ' + c.W.length;
    ui.xk.style.display=kh?'block':'none';ui.xki.style.width=mx(0,hp) + '%';ui.xk.classList.toggle('lo',hp<XT.ko.lo);ui.xkl.textContent=S.ko?'리충성':'고혁명';
 }
  function mark(){S.hm=1;}

  /* ── 대사 · 해설 (스토리 1 과 같은 요소) ── */
  function showDl(v){ui.dl&&(ui.dl.style.opacity=v?1:0);}
  function say(l){
    const [w,s,a]=l,n=s.length;
    if(w==='*'){ui.cap.textContent=s;ui.cap.style.opacity=1;showDl(0);S.nx=S.t + 2.4 + n*.075;later(S.nx - S.t - .6,()=>ui.cap.style.opacity=0);return;}
    ui.dl.innerHTML=`<b style="color:${COL[w]||'#c9d2db'}">${w}</b>${s}`;showDl(1);
    S.spk=w===ME?'me':WHO[w]??null;S.lineEnd=S.t + 1.2 + n*.075;S.nx=S.lineEnd + .45;
    G.voice&&G.voice.say('s3:' + (S.i - 1),s,S);// 녹음된 목소리 (mod_voice): 있으면 lineEnd · nx 를 목소리 끝(+.25 초)까지 늘림
    if(a) act(a);
 }
  const idx=b=>SC.findIndex(l=>l[0]==='@'&&l[1]===b);
  const NG=()=>!!(G.coop&&G.coop.play&&G.coop.sn===3),NGG=()=>NG()&&!G.coop.host,NGH=()=>NG()&&G.coop.host;// 온라인 스토리 3 (mod_coop): 손님은 방장이 지난 줄 · 관문까지만 — 혼자 할 때는 false → 원래 식 그대로
  function run(dt){
    S.t+=dt;
    for(let i=wait.length - 1;i>=0;i--) if(S.t>=wait[i][0]){const f=wait[i][1];wait.splice(i,1);f();}
    for(let guard=0;S.on&&S.i<SC.length&&guard<50;guard++){
      const l=SC[S.i];
      if(l[0]==='?'){if(S.g!==l[1]) gate(l[1]);if(!(NGG()?G.coop.gate(3,S.i):GT[l[1]]())) break;gate(null);S.i++;continue;}// 온라인 손님: 방장이 지난 관문
      if(S.t<S.nx) break;
      if(NGG()&&!G.coop.gate(3,S.i)) break;// 온라인 손님: 방장이 이미 지난 줄까지만
      S.i++;S.line=S.i - 1;
      if(l[0]==='@'){S.beat=l[1];continue;}
      if(l[0]==='!'){if(l[2]>.5||l[1]==='run'||l[1].startsWith('fight')) showDl(0),S.spk=null;act(l[1]);if(S.beat!=='end') S.nx=S.t + l[2];continue;}
      say(l);
   }
    if(S.t>S.nx + .2&&S.g&&S.spk!=null){showDl(0);S.spk=null;}// 관문 대기 중엔 대사칸을 닫음
 }
  function go(b,o){// 테스트 훅 · 재시작: 해당 장면 상태로 점프 · 1.06: o.cp = 체크포인트 {ph} ('escort' · 'escort2' — 그 단계부터, 대사 없이)
    if(EXT()&&o&&o.cp&&typeof o.cp==='object'&&RESUME.includes(b)&&SEGPH[b==='escort'?1:2].includes(o.cp.ph)) return resume(o.cp.ph);
    xReset();koReset();S.cp=0;S.rph=null;G.hazard&&G.hazard.clear();
    let n=BEATS.indexOf(b);if(n<0) n=0,b='meet';
    init3();stage(n);S.beat=b;S.i=idx(b);S.nx=0;S.cm='fp';S.bk=S.bkT=0;S.ct=0;
    if(n===0) W.me.vis=true;
    if(n===4) S.walk=1;
    if(n===6){S.walk=1;}
    if(n===8){W.ok.pose='stand';W.ok.look=eyeMe();S.fix=W.ok;}
    if(n===9){S.bk=S.bkT=1;}
    G.sfx.music(n>=4&&n<=5?'combat':'off');
 }
  function init3(){// 공통 시작 상태
    const ov=$('ov');ov&&(ov.style.display='none');
    ui.dl=$('dl');ui.cap=$('cap');ui.ttl=$('ttl');ui.bk=$('bk');ui.end=$('end');ui.sk=$('sk');
    for(const e of [ui.cap,ui.ttl]) e&&(e.style.opacity=0);
    ui.end&&(ui.end.style.display='none');ui.h&&(ui.h.style.opacity=0);ui.t&&(ui.t.style.opacity=0);ui.f&&(ui.f.style.display='none');ui.fd&&(ui.fd.style.display='none');
    G.cabin&&(G.cabin.on=false);G.palace&&(G.palace.on=true);
    S.hf=0;S.dn=0;S.iv=0;dnUI(0);S.on=1;S.t=0;S.lineEnd=0;S.spk=null;S.mv=0;S.bkR=2;S.fixR=1.8;S.dmR=.6;S.dofR=.8;S.kills=0;S.seg=0;S.hu=S.hm=0;S.k0=null;S.lw=.6;wait.length=0;gate(null);showDl(0);
    if(S.sea==null) S.sea=G.env.sea;
    G.setEnv({sunEl:-12,sunAz:210,cloud:.5,haze:.3,indoor:1,exposure:1.35,sea:0});
    G.sfx.init();G.sfx.loop('sea',0);G.sfx.loop('wind',1,{gain:.06,rate:.5});
 }
  function start(o){// o = 이어하기 체크포인트 {beat, d:{ph}} (G.story.begin · play) — RESUME 의 beat 이고 ph 가 그 구간의 단계일 때만, 아니면 처음부터
    const sc=!S.st&&G.params.get('story')==='3'&&G.params.get('scene');S.st=1;G.hazard&&G.hazard.owner('s3');
    const ok=EXT()&&!!o&&typeof o==='object'&&RESUME.includes(o.beat)&&!!o.d&&typeof o.d==='object'&&SEGPH[o.beat==='escort'?1:2].includes(o.d.ph);
    go(ok?o.beat:sc||'meet',ok?{cp:{ph:o.d.ph}}:undefined);
 }
  function stop(){
    S.on=0;gate(null);showDl(0);wait.length=0;xReset();koReset();S.cp=0;G.hazard&&G.hazard.clear();const F=PP.fp;F.on=0;F.kind='rok';F.gun='pistol';F.throw=0;F.kick=0;
    G.palace&&(G.palace.on=false);S.walk=0;S.fight=0;E.length=0;PXM.clear();kn.fly.length=kn.fl.length=0;
    for(const k of ['p','m','f','fd']) ui[k]&&(ui[k].style.display='none');ui.km&&ui.km.forEach(e=>e.style.display='none');for(const k of ['o','h','t']) ui[k]&&(ui[k].style.opacity=0);ui.bk&&(ui.bk.style.opacity=0);
    G.setEnv({indoor:0,exposure:1,sea:S.sea??.55});S.sea=null;G.sfx.loop('wind',0);G.sfx.music('calm');
 }
  function update(dt){
    if(!S.on) return;
    try {
      const s0=(G.keys.Space||G.keys.Tab)&&!S.walk?4:1,sd=dt*(NG()?G.coop.sk(s0,3):s0);// Space: 컷신 빨리 감기 · 온라인 손님 = 방장 시계에 맞춤
      run(sd);npc(sd);
      if((S.fight||S.g==='toko'||S.beat==='call')&&!NGG()){foes(dt);koAI(dt);}// 온라인 손님: 적 · 고혁명 · 리충성 · 단계는 방장 것 (mod_coop 가 비춤)
      if(S.ko&&!NGG()){vipStep(dt);koLead();}// 1.06 고혁명 조작: 따라오는 리충성 · 호위 경로점
      if(X.ph&&!NGG()) xStep(dt);// 1.06 단계 (실제 dt)
      NGG()&&dnStep(dt);// 온라인 손님: 쓰러짐 → 10초 뒤 다시
      if(S.walk&&S.cm==='fp'&&!S.dead&&!S.dn) stepMe(dt);else slOff();
      // 점프 (Space): 걸어서 조작 중에만 (붙잡힘 · 무릎 꿇기 · 고정 · 쓰러짐 · 봇 아님) — 주석궁은 천장이 높아 그대로
      me.jo=PP.hop(me.j,dt,!!(S.walk&&S.cm==='fp'&&!S.dead&&!S.dn&&!S.bot&&S.bk<.5&&!S.lock&&!S.held&&(me.ehT>1.5||me.sl>0)),null,()=>sfx('click',{gain:.7,rate:.15 + R()*.03}));
      armsStep(dt);// 고혁명 조작: 백두산 권총 (G.arms)
      if(S.arm&&!S.dead&&!S.ko){if(S.ml){S.ml=0;stab();}if(S.mr){S.mr=0;toss();}}// 고혁명 조작 중에는 단검 · 투척단검 없음
      S.ml=S.mr=0;knives(dt);S.eq=0;drawKnives();X.ph&&!NGG()&&xCorpse();
      for(const e of E) if(e.P.dead&&!e.hid&&!anyP(p=>dxz(e.P.p,p)<=30)){e.P.vis=false;e.hid=1;}// 멀리 남은 시신은 숨김 (인원 예산 · 1.11 온라인 방장: 모두에게서 멀 때만)
      camera(dt);marker();dress(dt);hud(dt);
      ui.sk&&(ui.sk.style.display=S.beat!=='end'&&!S.walk&&S.g!=='choice'&&!NGG()?'block':'none');// 온라인: 건너뛰기는 방장만
   } catch (e){G.err('[story3] ' + (e.stack||e));}
 }
  const api=G.story3={S,go,start,stop,me,kn,E,W,stab,toss,act,SC,get on(){return !!S.on;},get bot(){return !!S.bot;},set bot(v){S.bot=!!v;},
    net:{fail:k=>{if(!NGG()||S.hf) return;S.hf=1;S.dn=0;dnUI(0);S.dead=1;S.walk=0;xCard(k?1:0);ui.fd&&(ui.fd.style.display='grid');document.pointerLockElement&&document.exitPointerLock();},body:()=>({p:me.p,yaw:me.yaw,pit:me.pit,jy:me.j&&me.j.y||0,mv:S.walk&&G.keys.KeyW?1:0,run:me.sl>0||G.keys.ShiftLeft&&!(me.cr>.5)?1:0,cr:me.cr||0,dead:!!(S.dead||S.dn)}),
      /* 1.10 전투 (스토리 3 · 방장이 적을 가짐): ids 방장 사진 목록 [번호, 인물] (리충성 · 고혁명 먼저 · 40 까지) · px/rm/gc 손님 대리 · hit 손님의 명중 (방장) · hurt 방장이 보낸 총탄 (손님) · state/apply 단계 · 공세 · 리충성 체력 · mk 처치 표시 */
      ids(){const L=[];if(S.ko&&W.me&&W.me.vis) L.push([VN,W.me]);else if(!S.ko&&W.ko&&W.ko.vis&&(S.fight||S.g==='toko'||S.beat==='call')) L.push([KN,W.ko]);for(const e of E) e.nid&&L.length<40&&L.push([e.nid,e.P]);return L;},
      px(nid,r){// 손님: 방장 번호 → 내 화면 인물 (적 = 대리를 만들어 E 에 — 내 총 · 단검이 맞힘 · 리충성 · 고혁명 = 내 대본 인물)
        if(nid===VN) return S.ko&&W.me?(W.me.wp=null,W.me):null;
        if(nid===KN) return !S.ko&&W.ko?(W.ko.wp=null,W.ko):null;
        if(nid<1||nid>60000) return null;let e=PXM.get(nid);
        if(!e){const P=add('nk',{p:r.p.slice(),yaw:r.yaw,gun:r.gun||'ak',seed:r.seed,pose:r.pose});e={P,k:'me',st:1,t:1,ft:0,fb:0,life:0,shots:0,nid,px:1};PXM.set(nid,e);E.push(e);}
        return e.P;},
      rm(nid){const e=PXM.get(nid);if(!e) return;PXM.delete(nid);PP.remove(e.P);const i=E.indexOf(e);i>=0&&E.splice(i,1);},
      gc(has){for(const n of [...PXM.keys()]) has(n)||api.net.rm(n);},
      hit(nid,k,dm,part,by){// 방장: 손님이 맞힌 적 (g 권총 = 어댑터와 같은 식 · s 단검 · t 투척단검 = 그 피해) → 처치는 그 손님 몫
        const e=E.find(x=>x.nid===nid&&!x.P.dead);if(!e) return 0;const P=e.P;
        P.hp-=k==='g'?(part==='head'?999:(part==='limb'?.6:1)*dm*XT.vip.pd):dm;
        if(P.hp<=0){kill(e,by);return 2;}P.pose='hit';if(e.st===0) e.t*=dif('re');k==='s'&&(e.t+=.7);e.st=1;return 1;},
      hurt:d=>{NGG()&&hurt(cl(+d||0,0,60));},
      blast:(p,r,f,by)=>S.on?blast3(p,r,f,by):0,// 1.12 방장: 손님의 수류탄 · 화염병 (f = 손님이 보낸 피해 곡선)
      cuff(nid,by,p){// 1.12 방장: 손님의 수갑 — 살아 있는 내 적 · 그 손님의 마지막 자리에서 3 m 안
        const e=E.find(x=>x.nid===nid&&!x.px&&!x.P.dead);if(!S.on||!e||!Array.isArray(p)||dxz(e.P.p,p)>3||ab(e.P.p[1] - p[1])>2) return 0;return cuff3(e,by);},
      state:()=>({ph:X.ph||'',wv:X.wv|0,kh:Math.round(mx(0,S.khp||0)),ki:S.ki|0,kl:S.kills|0,sg:S.seg|0}),
      apply(m){// 손님: 방장의 단계 · 공세 수 · 리충성 체력 · 호위 경로점 (같은 구간 · 전투 중일 때만 · 단계는 앞으로 · 구간 끝)
        if(!NGG()||!S.fight||S.dead||(m.sg|0)!==S.seg) return;
        const L=SEGPH[S.seg]||[];if(m.ph&&m.ph!==X.ph&&L.includes(m.ph)) xBegin(m.ph);else if(!m.ph&&X.ph) xReset();
        if((m.ph||null)!==X.ph) return;X.wv=m.wv|0;S.khp=+m.kh||0;S.ki=m.ki|0;S.kills=m.kl|0;},
      at:n=>{const e=E.find(x=>x.nid===n);return e?e.P.p:null;},// 1.11 방장: 그 적의 자리 ('h3' 거리 확인)
      vl:VL,vc:V3C,// 1.11 시험: 리충성이 따라가는 사람 (방장) · 손님이 받은 'v3' 수
      lj:()=>{const ph=EXT()&&RESUME.includes(S.beat)&&PH3.includes(X.ph)?X.ph:'',V=S.ko&&W.me&&W.me.vis?W.me.p:me.p;return{beat:S.beat||'meet',o:ph?{cp:{ph}}:undefined,ko:S.ko?1:0,p:V.map(r2),st:r2(S.t),row:S.i|0};},// 1.11 방장: 늦게 온 손님에게 — 지금 장면 · 단계 · 고혁명 조작 · 리충성(없으면 나) 자리 · 시계 · 대본 줄
      late(b,o,ko,p,st){// 1.11 손님이 늦게 들어옴: 방장의 장면 (전투 = 그 단계 체크포인트 — go 가 다시 확인) · 시계 · 방장이 고혁명 조작이면 나도 · 전투 중이면 리충성 곁에서 3초 무적
        if(!NGG()) return;
        go(typeof b==='string'?b:'meet',o&&typeof o==='object'?o:undefined);
        typeof st==='number'&&isFinite(st)&&st>S.t&&(S.t=st);
        if(ko&&!S.ko&&S.arm) koOn();
        const q=Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&ab(v)<1e4)?p:null;
        if(q&&S.arm){const a=R()*2*PI;me.p=col([q[0] + sin(a)*1.4,me.p[1],q[2] + cos(a)*1.4],.3);S.iv=S.t + 3;}
     },
      v3(m){// 1.11 손님: 방장이 보낸 보이기만 — 리충성 투척단검 (맞아도 피해 없음 · mr) · 저격수 총구 반짝 (그 번호의 대리) · 적 총탄 자국
        if(!NGG()||!S.on) return;const arr=a=>Array.isArray(a)?a:[],ok3=a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isFinite(v)&&ab(v)<1e4);
        for(const k of arr(m.n).slice(0,6)) if(Array.isArray(k)&&ok3(k[0])&&ok3(k[1])){kn.fly.push({p:k[0].slice(),v:k[1].slice(),s:0,yaw:Number.isFinite(k[2])?k[2]:0,t:0,npc:1,mr:1});V3C.n++;}
        for(const n of arr(m.g).slice(0,6)){const e=PXM.get(n|0);if(e&&!e.P.dead){glint(e);V3C.g++;}}
        for(const q of arr(m.h).slice(0,16)) if(ok3(q)){try {G.fx.burst('hit',q,{size:.1});} catch (x){}V3C.h++;}
     },
      mk:()=>mark()}};// 온라인 스토리 3 (mod_coop): 내 몸
  api.dif={hurt:d=>hurt(d),pHit:()=>pHit(),react:()=>react()};// 테스트 훅 (verify_diff): 게임이 쓰는 바로 그 함수
  // 1.06 확장 시험 훅 (verify_story3): X 단계 상태 · XT 조절 표 · PH3 · XBEATS · RESUME · resume(ph) · koHurt(d) · xwin() 지금 단계를 끝냄 (적 · 대기열 정리 → 다음 단계 / 관문 — 대본으로 돌아가는지 확인용)
  Object.defineProperty(api,'ph',{get:()=>X.ph,enumerable:true});
  Object.assign(api,{X,XT,PH3,XBEATS,RESUME,resume:ph=>PH3.includes(ph)&&resume(ph),koHurt:d=>koHurt(d),
    xwin(){if(!X.ph) return false;X.q.length=0;for(const e of E) if(!e.P.dead) kill(e);
      if(!X.cfg){const P=K().path,q=at(P[mn(S.kend,P.length - 1)]);S.waves={};S.ki=S.kend + 1;
        if(S.ko){me.p=q;S.tr=[];W.me&&(W.me.p=offAt(q,dir2(q,P[mx(0,S.kend - 1)]),2.2),W.me.wp=null);} else W.ko&&(W.ko.p=q);}// 고혁명 조작: 플레이어 · 리충성이 호위 끝 경로점으로
      xNext();return true;}});
  G.register('story3',{
    init(){
      try {const m=knifeMesh();if(G.addMesh){G.addMesh('s3knife',m.k);G.addMesh('s3kedge',m.e);G.addMesh('s3kstk',m.s);G.addMesh('s3kglint',m.g);}} catch (e){G.err('[story3] knife ' + e);}
      G.css(`#s3o,#s3h,#s3p,#s3m,#s3t,#s3f,#s3d{position:absolute}
#s3o{left:5vw;top:13vh;font:600 max(13px,2.1vh) system-ui;letter-spacing:.06em;color:#f2e6c4;text-shadow:0 1px 5px #000;opacity:0;transition:opacity .6s}
#s3h{left:5vw;top:17vh;font:400 max(11px,1.6vh) system-ui;color:#c8d0d8;text-shadow:0 1px 4px #000;opacity:0;transition:opacity 1s}
#s3p{left:50%;top:60%;transform:translateX(-50%);padding:.35em 1.1em;font:600 max(13px,2.1vh) system-ui;letter-spacing:.08em;color:#fff;background:#000b;border:1px solid #fff5;border-radius:4px;display:none}
#s3m{transform:translate(-50%,-100%);text-align:center;font:600 max(11px,1.4vh) system-ui;color:#f2e6c4cc;text-shadow:0 1px 3px #000;display:none}
.s3km{position:absolute;display:none;width:9px;height:9px;margin:-6px;border:2px solid #f2e6c4;border-radius:2px;transform:rotate(45deg);box-shadow:0 0 4px #000,inset 0 0 3px #fff8;pointer-events:none}
#s3m i{display:block;width:.8vh;height:.8vh;margin:0 auto .5vh;border:2px solid #f2e6c4aa;transform:rotate(45deg)}
#s3t{inset:0;display:grid;place-content:center;text-align:center;color:#ebe4d8;opacity:0;transition:opacity 1.4s}
#s3t small{font:400 max(11px,1.9vh) system-ui;letter-spacing:.55em;color:#a9a196}#s3t b{display:block;font:800 6.4vh system-ui;letter-spacing:.14em;margin:.4em 0;color:#fff}
#s3f{inset:0;display:none;color:#fff;font-family:system-ui,sans-serif;text-shadow:0 1px 3px #000c}
#s3x{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#fffc;box-shadow:0 0 2px #000}
#s3hm{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px;border:2px solid #fff;border-width:0 2px;transform:rotate(45deg);opacity:0;clip-path:polygon(0 0,35% 0,35% 100%,0 100%,0 0,100% 0,100% 100%,65% 100%,65% 0)}
#s3hp{position:absolute;left:4vw;bottom:6vh;width:150px;height:8px;background:#0008;border-radius:4px;box-shadow:0 0 0 1px #fff4}#s3hp i{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#aab3bb,#fff);border-radius:4px}#s3hp b{position:absolute;bottom:12px;left:0;font-size:30px}#s3hp small{position:absolute;top:13px;left:0;font-size:12px;letter-spacing:.3em;color:#ccd}
#s3k{position:absolute;right:4vw;bottom:5vh;text-align:right}#s3k b{font-size:46px;font-weight:700}#s3k small{display:block;font-size:14px;letter-spacing:.15em;color:#9bc}#s3k u{display:flex;gap:6px;justify-content:flex-end;margin-bottom:6px}
#s3k s{width:5px;height:26px;background:linear-gradient(#fff,#cfd6dc 62%,#333 64%,#222);clip-path:polygon(50% 0,100% 22%,100% 100%,0 100%,0 22%)}#s3k s.e{opacity:.2}
#s3n{position:absolute;left:50%;bottom:3vh;transform:translateX(-50%);font-size:14px;letter-spacing:.1em;color:#dde3e8;transition:opacity 1s}
#s3bv{position:absolute;inset:0;opacity:0;background:radial-gradient(#a0000000 40%,#a0000044 70%,#7a0000c0)}
#s3xw{position:absolute;left:5vw;top:17.5vh;display:none;flex-direction:column;gap:.7vh;text-shadow:0 1px 3px #000}#s3w{font:600 max(11px,1.5vh) system-ui;letter-spacing:.12em;color:#f2e6c4}
#s3kh small{display:block;font:600 max(10px,1.3vh) system-ui;letter-spacing:.2em;color:#ffc27a}#s3kh u{display:block;position:relative;width:min(170px,28vw);height:6px;margin-top:3px;background:#0008;border-radius:3px;box-shadow:0 0 0 1px #fff4}#s3kh i{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#b8612a,#ffc27a);border-radius:3px}#s3kh.lo i{background:linear-gradient(90deg,#a01c1c,#ff6a4a)}
#s3d{inset:0;display:none;place-content:center;justify-items:center;background:radial-gradient(#0006,#000d);pointer-events:auto;color:#fff;font-family:system-ui}#s3d b{font-size:clamp(44px,8vw,100px);letter-spacing:.4em;margin-right:-.4em}#s3d small{font-size:16px;color:#bbb}#s3d button.t{font-size:15px;padding:.4em 1.6em;margin-top:1.6em;background:#0000;color:#ddd;border:1px solid #fff6;box-shadow:none}#s3d button{margin:1.2em 0 .6em;padding:.35em 2.4em;font:800 clamp(22px,3vw,40px) system-ui;letter-spacing:.4em;color:#111;background:#fff;border:0;border-radius:8px;cursor:pointer}`);
      ui.o=G.el('div',{id:'s3o'});ui.h=G.el('div',{id:'s3h',textContent:'WASD 이동 · 마우스 둘러보기 · Shift 달리기 · Space 점프'});
      ui.p=G.el('div',{id:'s3p'});ui.km=[0,1,2,3,4,5].map(()=>G.el('div',{className:'s3km'}));ui.m=G.el('div',{id:'s3m',innerHTML:'<i></i><span></span>'});
      ui.t=G.el('div',{id:'s3t',innerHTML:'<small>스토리 3</small><b>북한 주석궁 : 다시 지금 북한으로</b><small>조선민주주의인민공화국편</small>'});
      ui.f=G.el('div',{id:'s3f',innerHTML:'<div id=s3bv></div><div id=s3x></div><div id=s3hm></div><div id=s3hp><i></i><b></b><small>체력</small></div><div id=s3k><u>' + '<s></s>'.repeat(6) + '</u><b></b><small>투척단검</small></div><div id=s3n>좌클릭 단검 · 우클릭/Q 투척단검 · E 줍기 · Shift 달리기 · Space 점프</div>'});
      ui.hpi=ui.f.querySelector('#s3hp i');ui.hpb=ui.f.querySelector('#s3hp b');ui.bv=ui.f.querySelector('#s3bv');ui.hm=ui.f.querySelector('#s3hm');
      ui.ki=[...ui.f.querySelectorAll('#s3k s')];ui.kb=ui.f.querySelector('#s3k b');ui.n=ui.f.querySelector('#s3n');ui.kw=ui.f.querySelector('#s3k');ui.x=ui.f.querySelector('#s3x');
      ui.xw=G.el('div',{id:'s3xw',innerHTML:'<div id=s3w></div><div id=s3kh><small>고혁명</small><u><i></i></u></div>'},ui.f);// 1.06 버티기: 공세 수 · 고혁명 체력
      ui.xwv=ui.xw.querySelector('#s3w');ui.xk=ui.xw.querySelector('#s3kh');ui.xki=ui.xk.querySelector('i');ui.xkl=ui.xk.querySelector('small');// 막대 이름 (고혁명 조작 중이면 리충성)
      ui.fd=G.el('div',{id:'s3d',innerHTML:'<b>전사</b><small>리충성이 쓰러졌다</small><button>다시 하기</button><small>Enter</small><button class=t>처음 화면</button>'});
      ui.fd.querySelector('button').onclick=()=>{retry();G.canvas.requestPointerLock&&G.canvas.requestPointerLock();};
      ui.fd.querySelector('.t').onclick=()=>{ui.fd.style.display='none';G.story&&G.story.title&&G.story.title();}; // 처음 화면으로
      if(G.params.has('nohud')){for(const k of ['o','h','p','m','f']) ui[k].style.visibility='hidden';ui.km.forEach(e=>e.style.visibility='hidden');}
      addEventListener('keydown',e=>{
        if(!S.on) return;
        if(e.code==='KeyE') S.eq=1;
        if(e.code==='KeyQ') S.mr=1;
        if(e.code==='Enter'&&S.dead) retry();
     });
      addEventListener('mousedown',e=>{if(!S.on||!S.arm||document.pointerLockElement!==G.canvas) return;if(e.button===0) S.ml=1;if(e.button===2) S.mr=1;});
      addEventListener('contextmenu',e=>S.on&&e.preventDefault());
      G.canvas.addEventListener('click',()=>{S.on&&S.beat!=='end'&&!S.dead&&G.canvas.requestPointerLock&&G.canvas.requestPointerLock();});
      addEventListener('mousemove',e=>{
        if(!S.on||S.cm!=='fp'||S.dead||!(document.pointerLockElement===G.canvas||e.buttons)) return;
        const a=S.ko?AR():null,k=(S.lock?.0012:.0022)*(a&&a.bound?a.view.sens:1);me.yaw-=e.movementX*k;me.pit=cl(me.pit - e.movementY*k,-1.3,1.3);S.mv=2.5;// 고혁명 조작: 조준 중 감도 (G.arms)
        me.sw[0]=cl(me.sw[0] - e.movementX*.002,-.3,.3);me.sw[1]=cl(me.sw[1] + e.movementY*.002,-.3,.3);
     });
      const sk=$('sk');sk&&sk.addEventListener('click',()=>{if(S.on&&!S.walk&&!NGG()){S.nx=mn(S.nx,S.t);S.lineEnd=S.t;NGH()&&G.coop.skip(3,S.line);}});// 온라인: 방장만 · 손님도 같은 줄에서 건너뜀
   },
    update
 },'story');
  G.mode==='story'&&G.order.unshift(G.order.pop());// update 를 앞으로: 인물 · 주석궁보다 먼저
}
