'use strict';
/* STORY 5 — 주석궁 외부, 폐허가 된 서강시 : 복수 (대한민국편) · 흐름 · 헬기 문 사수(M134) · 낙하산 · 주석궁 실내전 · 슬로 모션 결말
   계약: G.grounds (주석궁 외부 · 구조물 12 · 헬기 객실/낙하산/폭약/밧줄 소품) · G.ruins.ext (헬기 자세) · G.palace.S.doors.blown / S.hole · 'shake' 포즈
   — 어느 것이 없어도 대체값(KF · 평지 · 구 판정)으로 끝까지 진행한다. 세계 시간 배율 G.timeK (슬로 모션), 대사 시계는 G.rawDt */
{
  const PP=G.people,{sin,cos,atan,atan2,hypot:H,min:mn,max:mx,abs:ab,PI,sqrt,exp,asin}=Math,cl=G.clamp,R=Math.random;
  const dif=(k,d=1)=>G.diff&&G.diff[k]!=null?G.diff[k]:d;// 난이도 (mod_story 의 G.diff · d = 1.05 의 값 = 쉬움): dmg 적 총탄 · 대공포 피해 · aim 적 · 대공포 명중 확률 · re 적 반응 지연 · rof 연사 쉬는 시간(대공포 제외) · hp 2번째 전투 적 · 부하 체력 · spare 예비 방탄판 · hcd · drop · loot · press · capb · ally · rep (1번째 전투 보병 60 은 그대로)
  const BEATS=['intro','heli','tower','b1','b1b','jump','rooftop','b2','sweep','door','c2','b3','final','credits','end'];
  // 1.06 확장 (CONTRACT v9): 대본에 없는 전투 구간 — 대본 배열 · 목소리는 그대로, 대본의 빈자리(XQ)에서 run() 을 붙잡고 돌린 뒤 그 자리부터 이어 감 · ?ext=0 이면 1.05 흐름 그대로
  const EXT=()=>G.params.get('ext')!=='0';
  const XBEATS=['b1b','rooftop','sweep','c2'];
  const XQ=[{name:'b1b',at:33},{name:'rooftop',at:41},{name:'sweep',at:49},{name:'c2',at:51}];// at = SC 번호 (b1b: '?b1' 뒤 '!b1end' 앞 · rooftop: '?landed' 뒤 '!plant' 앞 · sweep: '!b2end' 뒤 '@door' 앞 · c2: 고혁명의 말 뒤 '!toDoor' 앞)
  const COMBAT=['b1','b1b','rooftop','b2','sweep','c2','b3'];// 전투 장면 = 체크포인트 · 다시 하기 · 이어하기 자리
  const RES=()=>EXT()?COMBAT:COMBAT.filter(b=>!XBEATS.includes(b));
  // 대본: [화자,대사,연출?] / '#' 장소 / '!' 연출,대기초 / '?' 관문 / '@' 장면 — 괄호 지문은 연출로만 (대사칸에 쓰지 않음) · 이 이야기에는 해설이 없다
  const SC=[
    ['@','intro'],['!','card',4.4],['#','서강시 · 폐허 — 아침'],
    ['!','shake',9.4],// (김민철과 동료들은 복수를 다짐하며 고혁명과 악수를 한다)
    ['김민철','그럼 다들 복수를 시작해봅시다!!'],
    ['고혁명','내 타고 온 직승기로 같이 가자우.'],
    ['이자용','좋습니다. 가시죠.'],
    ['!','board',4.4],// (다들 헬리콥터에 탄다)
    ['@','heli'],['!','lift',.8],
    ['마스크 대령','드디어 복수를 하는군!'],
    ['박창원','그 t***fㅅㄲ들한테 미니건으로 갈겨버릴까? 아니면 단검으로 찔러버릴까?'],
    ['신영호','어쨌든 드갑시다!'],
    ['!','enter',1.0],// (헬기가 주석궁 외부로 진입한다)
    ['#','주석궁 — 저녁'],['?','hover1'],
    ['@','tower'],['!','aimMe',1.6],// 북측군인: (김민철한테 총을 발사하려고 하며)
    ['북측군인','저기 종간나ㅅㄲ들이다!!'],
    ['!','snipe',2.2],// (박창원이 재빨리 K14로 북측군인을 암살한다)
    ['박창원','큰일 날 뻔 했어.'],
    ['김민철','감사합니다.'],
    ['마스크 대령','너. 미니건 쏴본적 있어?'],
    ['김민철','아뇨.'],
    ['마스크 대령','그럼 지금 쏴봐.'],
    ['김민철','제가요..?'],
    ['마스크 대령','그래.'],
    ['박창원','빨리 해봐, 대령님이 시키셨잖아.'],
    ['김민철','옙!'],
    ['!','grab',2.4],// (김민철이 미니건을 잡는다)
    ['@','b1'],['!','b1',0],// (1번째 전투 시작)
    ['?','b1'],// (주석궁의 모든 병사 100명을 모두 처리하고 구조물 등을 파괴할시, 1번째 전투가 끝난다)
    ['!','b1end',2.6],
    ['@','jump'],
    ['마스크 대령','김민철! 지금 주석궁 안에 잠입할 사수가 부족하다! 들어갈 수 있는가?'],
    ['김민철','예! 들어갈 수 있습니다!'],
    ['마스크 대령','그럼 내려가세!'],
    ['?','roof'],
    ['!','chute',0],['?','landed'],// (김민철이 낙하산을 매고 주석궁 천장 위로 뛰어내린다)
    ['!','plant',3.4],// (고혁명이 폭탄을 설치한다)
    ['!','breach',4.8],// (폭탄이 폭발하고, 고혁명과 김민철과 동료들이 주석궁으로 잠입한다)
    ['#','주석궁 내부'],
    ['마스크 대령','드가자!!'],
    ['@','b2'],['!','b2',0],['?','b2'],// (2번째 전투가 시작되며, 주석궁 안에 있는 적 25명을 처리하면 끝난다)
    ['!','b2end',1.4],
    ['@','door'],
    ['고혁명','리옥선은 집무실에 있을 겁네다!'],
    ['!','toDoor',0],['?','atDoor'],
    ['!','bomb',4.4],// (집무실에 처들어가려고 문에 10초 시한폭탄을 붙인다)
    ['!','rpg',4.6],// (그전에 먼저 리옥선의 부하들이 RPG-7으로 문을 폭파시키고, 이로 인해 신영호가 사망하고 나머지 사람들은 넘어진다)
    ['@','b3'],['!','b3',0],// (3번째 전투가 시작된다)
    ['?','b3'],// (3번째 전투는 리옥선의 부하 2명을 처리하기만 하면 끝난다)
    ['@','final'],['!','b3end',.8],
    ['!','slow',1.2],// (이때부터 슬로우 모션)
    ['!','okRise',1.8],// (리옥선이 AKM을 든다)
    ['리옥선','두개골을 으스러주마!!!'],
    ['!','leeShot',3.4],// (이자용이 리옥선한테 총을 쐈지만 리옥선이 가볍게 피한 후 이자용을 사살한다)
    ['!','okWalk',1.6],// (리옥선이 김민철 쪽으로 다가온다)
    ['!','koShoot',1.4],// (고혁명이 리옥선을 쏜다)
    ['!','koMiss',1.2],// (실패한다)
    ['김민철','t***f!'],
    ['!','koDie',2.4],// (고혁명이 사살당한다)
    ['김민철','탄약이 부족하다!','dry'],
    ['!','give',1.4],// 마스크 대령: (K7을 건내며)
    ['마스크 대령','여기!'],
    ['!','colHit',1.0],// (리옥선한테 총을 맞는다)
    ['마스크 대령','윽!'],
    ['!','colDie',1.8],// (사망한다)
    ['!','meHit',1.8],// (리옥선이 김민철을 쏘고 맞는다)
    ['!','k7',0],['?','kshot'],// (하지만 김민철이 K7을 쏘고 리옥선이 사망한다)
    ['!','okDie',0],['?','okDown'],// 리옥선이 바닥에 쓰러질 때까지 (슬로 모션)
    ['!','clutch',3],// (김민철이 총에 맞은 심장을 부여잡는다 — 실제 시간 3초, 슬로 모션이어도 · 건너뛰기 없음)
    ['!','meDie',2.2],// (곧이어 김민철도 사망한다 — 바닥으로 쓰러짐)
    ['!','after',8.4],// 3인칭: 쓰러진 리옥선과 김민철 (대사 · 지문 없음)
    ['@','credits'],['!','credits',0],['?','credits'],// 엔딩 크레딧 (mod_credits — 결말 장면 위로 · 없으면 바로 끝 카드)
    ['@','end'],['!','end',0],
  ];
  const COL={'김민철':'#8fd0ff','마스크 대령':'#ffb46e','박창원':'#9be38f','이자용':'#d6a6ff','신영호':'#ff9191','고혁명':'#ffc27a','리옥선':'#ff8b7a','북측군인':'#c8c48a'};
  const who={'김민철':'me','마스크 대령':'col','박창원':'park','이자용':'lee','신영호':'shin','고혁명':'ko','리옥선':'ok','북측군인':'tg'};
  const OBJ={b1:'▸ 주석궁의 모든 병사와 구조물을 처리하라',b1s:'▸ 남은 구조물을 파괴하라',b1k:'▸ 남은 병사를 처리하라',b2:'▸ 주석궁 안의 적을 처치하라',door:'▸ 집무실 문 앞으로',b3:'▸ 리옥선의 부하를 처치하라'};
  const HINT={gun:'마우스 조준 · 왼쪽 클릭 사격 · 누르고 있으면 회전 · 오른쪽 클릭 회전 유지 · F 방탄판 교체 · 과열되면 잠깐 쉬기',
    foot:'WASD 이동 · Shift 달리기 · Space 점프 · C 앉기 · 달리면서 C 슬라이딩 · 왼쪽 클릭 사격 · 오른쪽 클릭 조준 · R 재장전 · E 줍기 · F 방탄판 교체 · 1–4 무기 · T 스코프 · B 사격 모드'};
  // 헬기 모델 공간 (Mi-8 급, mod_ruins): 원점 = 로터 축 아래 지면, +Z 기수, +X 좌현 = 문 쪽, 객실 바닥 y≈.85
  const SEAT_EYE=[-.62,2.08,4.25],GUN_EYE=[.8,2.05,4.25],MOUNT=[1.08,1.7,4.25],DOOR_EXIT=[1.25,1.9,4.25],DOOR_P=[1,.85,4.25],DOOR_G=[2.1,0,4.25];
  const PZ=4.9;// 탑 장면 박창원 (K14) 자리: 문 앞쪽 끝 — 문 가운데에 앉으면 탑 경비가 그의 머리 뒤에 가려졌다
  const TRV=1.15;// 문 거치대 M134 선회 한계 (문 밖 정면 ±66°): 더 돌리면 총열이 문틀 · 동체를 향함 → 총은 여기서 멈추고 시점만 한 바퀴 (gunSync)
  const LZ=[0,0,26],LZY=PI/2;
  // 주석궁 외부 대체 상수 (G.grounds.K 와 같음)
  const KF={palace:{x0:-16,x1:38,z0:-15,z1:76,roof:12.5,parapet:13.4},
    roof:{y:12.5,bomb:[19,12.5,34],hole:[19,34,1.9],land:[[19,12.5,30],[16.6,12.5,32.6],[21.4,12.5,32.6],[15.2,12.5,28.6],[22.8,12.5,28.6],[19,12.5,36.6]],
      stack:[[19,12.5,25.2],[17.4,12.5,25.8],[20.6,12.5,25.8],[16.2,12.5,26.9],[21.8,12.5,26.9],[19,12.5,26.6]]},
    heli:{enter:[[-260,70,-420],[-150,30,-230],[-95,14,-150]],hover1:[-74.6,10,-129.4],orbit:{c:[11,0,-52],r:74,alt:36,v:9},roofHover:[36,52,30],leave:[[70,75,60],[240,150,260]]},
    towerGuard:[-63,9,-119,-2.30],est:{cam:[11,14.6,-19.6]},
    spawn:[[7,0,-15.6,PI,'plaza',null],[11,0,-15.6,PI,'plaza',null],[15,0,-15.6,PI,'plaza',null],[-16.6,0,10,-PI/2,'west',null],[38.6,0,10,PI/2,'east',null],
      [-55,0,-135.6,0,'gate',null],[77,0,-135.6,0,'gate',null],[26.6,12.5,4,-PI/2,'roof',null]],
    posts:(()=>{const o=[];for(const x of [-40,-20,0,22,42,62]) for(const z of [-40,-70,-100]) o.push([x,0,z,PI,0,x<-15?'west':x>37?'east':'plaza']);
      for(const x of [-12,-4,4,12,20,28,34]) o.push([x,12.5,-14,PI,1,'roof']);return o;})(),
    structs:[
      {id:'aa1',type:'aa',p:[-38,0,-58],yaw:0,hp:1800,br:4},{id:'aa2',type:'aa',p:[60,0,-58],yaw:0,hp:1800,br:4},
      {id:'aa3',type:'aa',p:[-11,12.5,-10],yaw:0,hp:1800,br:4},{id:'aa4',type:'aa',p:[33,12.5,-10],yaw:0,hp:1800,br:4},
      {id:'tw1',type:'tower',p:[-62,0,-118],yaw:.75,hp:1400,br:3},{id:'tw2',type:'tower',p:[84,0,-118],yaw:-.75,hp:1400,br:3},
      {id:'tr1',type:'truck',p:[-22,0,-96],yaw:.35,hp:1100,br:5},{id:'tr2',type:'truck',p:[-6,0,-104],yaw:-.2,hp:1100,br:5},
      {id:'apc',type:'apc',p:[42,0,-92],yaw:2.6,hp:2400,br:6},{id:'fuel',type:'fuel',p:[72,0,-4],yaw:0,hp:900,br:10},
      {id:'ammo',type:'ammo',p:[-52,0,-20],yaw:.2,hp:1600,br:8},{id:'nest',type:'nest',p:[11,0,-44],yaw:PI,hp:1300,br:4}]};
  const ENVF={sunEl:4,sunAz:205,cloud:.55,haze:.5,fogDen:1/1500,cloudBase:1500,cloudTop:3300,indoor:0,exposure:1.25};
  const ENVI={sunEl:-12,indoor:1,exposure:1.35,sea:0};
  // 주석궁 내부 (mod_palace 계약 · 없으면 대체)
  const PKF={path:[[0,0,10.3],[0,0,12.7],[7,0,13.6],[15.75,0,13.8],[15.75,0,18.6],[15.75,0,24.6],[17.4,0,31],[19,0,37.5],[19,0,43.5],[19,0,50],[19,0,57],[19,0,60.2]],
    spawns:[[25.2,0,13.7,-PI/2],[18,0,12.2,0],[16.9,0,21,-PI/2],[4.8,0,30,PI/2],[4.8,0,38,PI/2],[23.3,0,40.2,PI],[11.7,0,40.2,PI],[33,4.2,34,-PI/2],[8,0,30.2,PI/2],[17.7,0,49,PI/2],[20.3,0,55,-PI/2],[22.6,0,29,-PI/2]]};
  const POSTS2=[[5.6,0,30],[5.6,0,38],[11.7,0,42.8],[23.3,0,42.8],[19,0,45.5],[32.6,4.2,34],[15.75,0,24.8],[8,0,28.6],[22.5,0,39.4],[12.5,0,39.4],[29,0,26],[29,0,42.5]];
  const HALL={me:[18.4,0,32],col:[17.2,0,33.4],park:[20.6,0,33.2],lee:[17.6,0,35],shin:[20.4,0,35.2],ko:[19.6,0,36]};
  const APOST={col:[12.5,0,30.4,1],park:[22.5,0,30.4,1],lee:[8,0,37.6,1],shin:[22.5,0,37.6,1],ko:[16.2,0,34.6,0]};
  const DOORW={ko:[18,0,57.4],shin:[20.3,0,58.4],park:[17.9,0,56],lee:[20.2,0,55.6],col:[18.3,0,54.4]};
  const DOORP=[19.2,0,55.4],CHG=[19,1.15,60.17],BLAST=[19,1.2,60.1];
  const HA=[23.4,0,63.8],HB=[14.6,0,66.6],OKP=[21.5,0,68];
  const DROP5={k2:12,k2a:10,k2c:10,m16:9,aug:8,akm:7,k14:5,rpg7:4};
  const CAPA=[10,16,24],CORP1=[8,14,20],CAPB=[4,5,6],CORP2=[8,10,12];
  const LOOPS=['wind','engine','sea','missile','siren','m134s','m134f','rocket'];

  /* ── 상태 ── */
  const S={on:0,st:0,beat:'',i:0,t:0,wt:0,nx:0,nxM:0,g:null,gt:0,spk:null,line:'',lineEnd:0,cm:'est',ct:0,est:'intro',mode:'',walk:0,dead:0,dT:0,
    bk:0,bkT:0,bkR:2,tk:1,tkA:null,HM:M4.trs(LZ,LZY),hp:100,ht:-9,hcd:0,plate:100,spare:3,body:0,pw:0,heat:0,oh:0,sh0:0,bhold:0,scene:'',env:null,bot:false,ad:'',
    b1:{kills:0,sd:0,n:0,t:0,k100:-1,spT:0,live:0,obj:''},b2:{kills:0,ally:0,n:0,spT:0},b3:{kills:0},kf:0,kd:null,die:null,jolt:null,hs:{n:0,cap:1},
    fix:null,fixF:0,mv:0,ry:0,rp:0,gy:0,gp:0,ho:0,pu:0,le:SEAT_EYE.slice(),leA:null,rc:[-.7,.5],rotT:.1,shake:0,hm:0,bae:0,blast:-99,cd:-1,cdS:0,obj:'',duck:null,
    landed:0,adT:0,hole:0,red:0,haze:0,slowV:0,auto:null,bwi:0,bwT:0,btT:0,btg:null,kshot:null,v:0,run:0,lamps0:null,hintT:0,rf:0,gunT:3,smT:0};
  const me={p:[0,0,0],yaw:0,pit:0,bob:0,bA:0,eh:1.6,cr:0,sw:[0,0],j:{},jd:0};// eh 눈높이 (앉기 · 점프 포함) · j 점프 상태 (G.people.hop) · jd 착지 때 카메라만 살짝 내려앉음
  const W={sq:[],crew:[],gun:null},E=[],E2=[],AL=[],J=[],wait=[],ui={},FS={},AA={};
  const D={};
  function resetD(){for(const k in D) delete D[k];Object.assign(D,{lines:[],beats:[],b1:{kills:0,sd:0,shots:0,hits:0,forced:0,maxP:0},b2:{kills:0,ally:0,shots:0,hits:0},b3:{kills:0},tkMin:1,kshot:null,deaths:0,
    pl:{n:0,b1:0,b2:0,b3:0,sw:0,body:0,b1b:0,rooftop:0,sweep:0,c2:0},x:{}});}// x: 확장 구간마다 {kills, ally, forced, maxP, t, w}// pl: 방탄판 — 맞은 수 · 전투별 받은 피해(봇 배율 뒤) · 교체 · 몸 피격
  resetD();
  const later=(s,f)=>wait.push([S.t + s,f]);
  const $=id=>document.getElementById(id);
  const sfx=(n,o)=>{try {return G.sfx.play(n,o||{});} catch (e){return null;}};
  const loop=(n,on,o)=>{try {G.sfx.loop(n,on,o);} catch (e){}};
  const ss=(a,b,x)=>{x=cl((x - a)/(b - a),0,1);return x*x*(3 - 2*x);};
  const dxz=(a,b)=>H(a[0] - b[0],a[2] - b[2]);
  const yawTo=(a,b)=>atan2(b[0] - a[0],b[2] - a[2]);
  const wrap=a=>atan2(sin(a),cos(a));
  const mix=(a,b,k)=>[a[0] + (b[0] - a[0])*k,a[1] + (b[1] - a[1])*k,a[2] + (b[2] - a[2])*k];
  const sub=(a,b)=>[a[0] - b[0],a[1] - b[1],a[2] - b[2]];
  const nrm=a=>{const l=H(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];};
  const dirOf=(y,p)=>[sin(y)*cos(p),sin(p),cos(y)*cos(p)];
  const yp=(e,q)=>{const d=sub(q,e);return[atan2(d[0],d[2]),atan2(d[1],H(d[0],d[2]))];};
  const AR=()=>G.arms&&G.arms.bind?G.arms:null;
  const lv=()=>G.Q?G.Q.level|0:1;
  const fx=(k,p,o)=>{try {G.fx.burst(k,p,o);} catch (e){}};
  const tracer=(o,d,sp,ld)=>{try {G.fx.tracer(o,d,sp,ld||0);} catch (e){}};
  const slowTr=(o,d)=>tracer(V3.add(o,V3.mul(d,-30)),d,70,30/70);// 결말 예광탄: 출발점을 총구 30 m 뒤에 두고 그만큼 날아간 상태로 → 총구 연기 덩이(슬로 모션에서 4배 오래 남음)는 벽 · 카메라 뒤에 생김
  const strip=f=>{const n0=G.lights.length;try {f();} catch (e){G.err('[story5] fx ' + e);}G.lights.length=n0;};// fx 의 넓은 점광은 빼고 (작은 점광은 따로)
  const hm=q=>M4.point(S.HM,q);// 헬기 → 월드
  const hdir=v=>{const m=S.HM;return[m[0]*v[0] + m[4]*v[1] + m[8]*v[2],m[1]*v[0] + m[5]*v[1] + m[9]*v[2],m[2]*v[0] + m[6]*v[1] + m[10]*v[2]];};
  const hloc=v=>{const m=S.HM;return[m[0]*v[0] + m[1]*v[1] + m[2]*v[2],m[4]*v[0] + m[5]*v[1] + m[6]*v[2],m[8]*v[0] + m[9]*v[1] + m[10]*v[2]];};// 월드 방향 → 헬기 (회전만)
  const eye=P=>{try {return PP.eye(P);} catch (e){return[P.p[0],P.p[1] + 1.6,P.p[2]];}};
  const chest=P=>{const e=eye(P);return[e[0],e[1] - .3,e[2]];};
  const muz=P=>{try {const m=PP.muzzle(P);return[[m[0],m[1],m[2]],[m[3],m[4],m[5]]];} catch (e){const q=eye(P);return[q,[0,0,1]];}};

  /* ── 주석궁 외부 계약 (G.grounds) — 없으면 KF · 평지 · 주석궁 상자 광선 · 구조물 구 판정 ── */
  const GR=()=>{const g=G.grounds;return g&&g.K&&Array.isArray(g.K.structs)&&g.K.structs.length?g:null;};
  function gc(f,...a){const g=GR();try {return g&&typeof g[f]==='function'?g[f](...a):undefined;} catch (e){G.err('[story5] grounds.' + f + ' ' + e);}}
  const kf=n=>{const g=GR(),k=g&&g.K[n];return k&&(!Array.isArray(k)||k.length)?k:KF[n];};// 칸마다 대체
  const STR=()=>kf('structs');
  const NS=()=>STR().length;
  const inPal=(x,z)=>{const p=kf('palace');return x>p.x0&&x<p.x1&&z>p.z0&&z<p.z1;};
  const gnd=(x,z,y=0)=>{const v=gc('ground',x,z,y);return Number.isFinite(v)?v:y>=6&&inPal(x,z)?kf('palace').roof:0;};
  const box=(o,d,b,t)=>{let s0=0,s1=t;for(let i=0;i<3&&s0<=s1;i++){const v=1/(d[i]||1e-9),e=(b[i*2] - o[i])*v,f=(b[i*2 + 1] - o[i])*v;s0=mx(s0,mn(e,f));s1=mn(s1,mx(e,f));}return s0<=s1&&s0>1e-4?s0:t;};
  function wray(o,d,m=200){
    const t=gc('ray',o,d,m);if(Number.isFinite(t)) return mn(t,m);
    let r=m;if(d[1]< -1e-6&&o[1]>0) r=mn(r,o[1]/ -d[1]);
    const p=kf('palace');if(!(o[1]>=p.roof - .05&&inPal(o[0],o[2]))) r=mn(r,box(o,d,[p.x0,p.x1,0,p.roof,p.z0,p.z1],r));
    return r;
  }
  const gcol=(p,r=.3)=>{const q=gc('collide',p,r);return q&&Number.isFinite(q[0])&&Number.isFinite(q[2])?[q[0],Number.isFinite(q[1])?q[1]:gnd(q[0],q[2],p[1]),q[2]]:[p[0],gnd(p[0],p[2],p[1]),p[2]];};
  const sC=s=>s.c||[s.p[0],s.p[1] + 1.4,s.p[2]];
  const sR=s=>s.r||2.2;
  const sid=k=>k&&typeof k==='object'&&k.st!=null?sid(k.st):Number.isInteger(k)?(STR()[k]||{}).id:k;// 번호 · 대리 객체 → id (G.grounds 는 번호 · id 둘 다 받고, hitStruct 는 번호를 돌려준다)
  const sOf=k=>{k=sid(k);return STR().find(q=>q.id===k);};
  function sSt(k){
    k=sid(k);const g=GR(),L=g&&g.S&&g.S.st;
    if(L){const s=Array.isArray(L)?L[STR().findIndex(q=>q.id===k)]:L[k];if(s) return s;}
    return FS[k]||(FS[k]={hp:(sOf(k)||{hp:1000}).hp,dead:0});
 }
  const sAlive=k=>!sSt(k).dead;
  const sLeft=()=>STR().filter(s=>sAlive(s.id)).length;
  function hitS(o,d,m){
    const g=GR();if(g&&typeof g.hitStruct==='function'){const h=gc('hitStruct',o,d,m);return h&&h.k!=null&&h.t<m?{k:sid(h.k),t:h.t}:null;}
    let b=null;
    for(const s of STR()){if(!sAlive(s.id)) continue;const c=sC(s),r=sR(s),w=sub(o,c),bb=V3.dot(w,d),cc=V3.dot(w,w) - r*r,q=bb*bb - cc;if(q<0) continue;const t=-bb - sqrt(q);if(t>0&&t<m&&(!b||t<b.t)) b={k:s.id,t};}
    return b;
 }
  function dmgS(k,dmg,p){
    k=sid(k);const g=GR();if(g&&typeof g.damage==='function') return gc('damage',k,dmg,p)|0;
    const s=sSt(k);if(s.dead) return 0;s.hp-=dmg;if(s.hp>0) return 1;
    s.dead=1;s.hp=0;const st=sOf(k);
    if(st){const c=sC(st);strip(()=>{fx('explosion',c,{size:.8});fx('flash',c,{size:.5});});sfx(V3.dist(c,G.cam.pos)<60?'boom':'boomf',{pos:c});}
    return 2;
 }
  function wreckS(k){k=sid(k);const g=GR();if(g&&typeof g.wreck==='function') gc('wreck',k);const s=sSt(k);s.dead=1;s.hp=0;}
  function resetS(){gc('reset');for(const k in FS) delete FS[k];for(const k in AA) delete AA[k];}
  function aaA(k,t){const g=GR();if(g&&typeof g.aaAim==='function'){const q=gc('aaAim',k,t);return Array.isArray(q)?q:null;}if(!sAlive(k)) return null;const s=sOf(k);return s?V3.add(sC(s),[0,1.2,0]):null;}
  const KD={cabin:{on:0,M:null},chutes:[0,1,2,3,4,5].map(()=>({on:0,M:null,open:0})),charges:[0,1].map(()=>({on:0,M:null,blink:0})),ropes:[0,1,2,3].map(()=>({on:0,a:[0,0,0],b:[0,0,0]}))};
  const kit=()=>{const k=G.grounds&&G.grounds.kit;return k&&k.cabin&&Array.isArray(k.chutes)&&Array.isArray(k.charges)&&Array.isArray(k.ropes)?k:KD;};
  const chuteK=i=>kit().chutes[i]||KD.chutes[i];
  const chargeK=i=>kit().charges[i]||KD.charges[i];
  const ropeK=i=>kit().ropes[i]||KD.ropes[i];
  function kitOff(){const k=kit();k.cabin.on=0;for(const c of k.chutes){c.on=0;c.open=0;}for(const c of k.charges){c.on=0;c.blink=0;}for(const r of k.ropes) r.on=0;}

  /* ── 폐허 (G.ruins) · 헬기 자세 확장 (G.ruins.ext) ── */
  const FSR={heli:1,rotor:.1,door:1};
  const RU=()=>G.ruins||{};
  const RS=()=>{const s=RU().S;return s&&typeof s==='object'?s:FSR;};
  function rc(f,...a){const v=RU();try {return typeof v[f]==='function'?v[f](...a):undefined;} catch (e){G.err('[story5] ruins.' + f + ' ' + e);}}
  const hasExt=()=>!!G.ruins&&'ext' in G.ruins;
  const rgnd=(x,z)=>{const y=rc('ground',x,z);return Number.isFinite(y)?y:0;};
  const rcol=(p,r)=>{const q=rc('collide',p,r);return q&&Number.isFinite(q[0])&&Number.isFinite(q[2])?[q[0],rgnd(q[0],q[2]),q[2]]:[p[0],rgnd(p[0],p[2]),p[2]];};
  const rray=(o,d,m)=>{const t=rc('ray',o,d,m);return Number.isFinite(t)?mn(t,m):m;};
  const RK=()=>{const k=RU().K;return k&&k.meet&&k.crew&&k.crew.length?k:{meet:[.6,0,5.4],crew:[[2.2,0,22.4,PI],[6.6,0,22.7,PI + .15],[-.4,0,22.9,PI - .2],[8.4,0,23.5,PI + .3]]};};

  /* ── 주석궁 내부 (G.palace) ── */
  const PLm=()=>G.palace||{};
  function pc(f,...a){const v=PLm();try {return typeof v[f]==='function'&&v.K?v[f](...a):undefined;} catch (e){G.err('[story5] palace.' + f + ' ' + e);}}
  const pgnd=(x,z)=>{const y=pc('ground',x,z);return Number.isFinite(y)?y:0;};
  const pcol=(p,r=.3)=>{const q=pc('collide',p,r);return q&&Number.isFinite(q[0])&&Number.isFinite(q[2])?[q[0],pgnd(q[0],q[2]),q[2]]:[p[0],pgnd(p[0],p[2]),p[2]];};
  const pray=(o,d,m)=>{const t=pc('ray',o,d,m);return Number.isFinite(t)?mn(t,m):m;};
  const PK=()=>{const k=PLm().K;return k&&Array.isArray(k.path)&&k.path.length>3&&Array.isArray(k.spawns)&&k.spawns.length?k:PKF;};
  const pdoors=()=>{const s=PLm().S;return s&&s.doors?s.doors:null;};
  function palaceOff(){
    const pa=G.palace;if(!pa) return;pa.on=false;const s=pa.S;
    if(s){if(s.doors){s.doors.blown=0;s.doors.office=0;s.doors.meet=0;}s.hole=null;if(S.lamps0!=null){s.lamps=S.lamps0;S.lamps0=null;}}
 }
  function openOffice(){// 집무실 문이 바깥으로 날아감 (패치가 없으면 안쪽으로 열린 문으로 대신 — 통로 · 시야만 열리면 된다)
    const d=pdoors();if(!d) return;d.blown=1;
    if(pray([19,1.2,58.6],[0,0,1],4)<3.9) d.office=1;
 }

  /* ── 장면 공통 ── */
  const sgnd=(x,z,y=0)=>S.scene==='in'?pgnd(x,z):S.scene==='out'?gnd(x,z,y):rgnd(x,z);
  const scol=(p,r=.3)=>S.scene==='in'?pcol(p,r):S.scene==='out'?gcol(p,r):rcol(p,r);
  const sray=(o,d,m)=>S.scene==='in'?pray(o,d,m):S.scene==='out'?wray(o,d,m):rray(o,d,m);
  const los=(a,b)=>{const d=sub(b,a),l=H(d[0],d[1],d[2])||1;return sray(a,[d[0]/l,d[1]/l,d[2]/l],l)>=l - .3;};
  function scene(s){
    S.scene=s;const ru=G.ruins,gr=G.grounds,pa=G.palace;
    ru&&(ru.on=s==='ruins');gr&&(gr.on=s==='out');
    if(s!=='in') palaceOff();
    if(s==='in'&&pa){pa.on=true;const st=pa.S;if(st){if(S.lamps0==null) S.lamps0=st.lamps;st.lamps=3;const d=st.doors;if(d){d.meet=0;d.office=0;d.blown=0;d.auto=1;}st.hole=[19,34,1.9];}}
    if(s!=='ruins'&&ru&&hasExt()&&s==='in') ru.ext=null;
    S.env=s==='ruins'?Object.assign({fogDen:1/1100},RU().ENV||{},{sunEl:12,cloud:.9,haze:.8,cloudBase:900,cloudTop:2800,indoor:0,exposure:1.3}):s==='out'?Object.assign({},GR()&&GR().ENV||ENVF):ENVI;
    G.setEnv(S.env);
 }

  /* ── 헬기 비행 (이야기가 자세를 정함 · 매 프레임 S.HM 과 G.ruins.ext.pose 가 같은 자세) ── */
  const Hh={m:'land',t:0,p:LZ.slice(),yaw:LZY,pitch:0,roll:0,v:[0,0,0],vis:1,A:null,s:0,sp:0,r0:0,y0:0,th:0,yaw0:LZY,pit0:0,roll0:0,p0:LZ.slice(),v0:[0,0,0]};
  function mkPath(pts,n=24){// Catmull-Rom → 점 목록 + 누적 길이
    const P=[pts[0],...pts,pts[pts.length - 1]],o=[],L=[0];
    for(let i=1;i<P.length - 2;i++) for(let j=0;j<n;j++){const t=j/n,t2=t*t,t3=t2*t;
      o.push([0,1,2].map(k=>.5*(2*P[i][k] + (-P[i - 1][k] + P[i + 1][k])*t + (2*P[i - 1][k] - 5*P[i][k] + 4*P[i + 1][k] - P[i + 2][k])*t2 + (-P[i - 1][k] + 3*P[i][k] - 3*P[i + 1][k] + P[i + 2][k])*t3)));}
    o.push(pts[pts.length - 1].slice());
    for(let i=1;i<o.length;i++) L.push(L[i - 1] + V3.dist(o[i],o[i - 1]));
    return{p:o,L,len:L[L.length - 1]};
 }
  function onPath(A,s){s=cl(s,0,A.len);let lo=0,hi=A.L.length - 1;while (hi - lo>1){const m=(lo + hi)>>1;A.L[m]<=s?lo=m:hi=m;}return V3.lerp(A.p[lo],A.p[hi],(s - A.L[lo])/((A.L[hi] - A.L[lo])||1));}
  const yTG=()=>{const k=kf('towerGuard'),h=kf('heli').hover1,x=k[0] - h[0],z=k[2] - h[2],n=H(x,z)||1;return atan2(-z/n,x/n);};// 좌현이 탑 경비를 보는 방향
  function fly(m){
    const h=Hh,k=kf('heli');h.m=m;h.t=0;h.p0=h.p.slice();h.v0=h.v.slice();h.yaw0=h.yaw;h.pit0=h.pitch;h.roll0=h.roll;h.vis=1;
    if(m==='enter'){h.A=mkPath([...k.enter,k.hover1]);h.s=0;h.p=h.A.p[0].slice();const q=h.A.p[2];h.yaw=atan2(q[0] - h.p[0],q[2] - h.p[2]);h.pitch=-.12;h.roll=0;h.v=[0,0,0];}
    if(m==='orbit'){const c=k.orbit.c;h.th=atan2(h.p[0] - c[0],h.p[2] - c[2]);h.r0=dxz(h.p,c);h.y0=h.p[1];}
    if(m==='leave'){h.A=mkPath([h.p.slice(),...k.leave]);h.s=0;h.sp=H(h.v[0],h.v[1],h.v[2]);}
 }
  function heli(dt){
    const h=Hh,k=kf('heli');h.t+=dt;const t=h.t,p0=h.p.slice(),y0=h.yaw;
    if(h.m==='land'){
      const ru=RU(),M=ru.on&&!(hasExt()&&ru.ext)&&rc('heliM');
      if(M&&M.length===16&&H(M[12] - LZ[0],M[14] - LZ[2])<1.5&&ab(M[13])<.6){S.HM=M;h.p=[M[12],M[13],M[14]];h.yaw=LZY;h.pitch=h.roll=0;h.v=[0,0,0];extUp();return;}
      h.p=LZ.slice();h.yaw=LZY;h.pitch=h.roll=0;
   } else if(h.m==='lift'){// 이륙: 3초 수직 6 m → 기수(+X) 쪽으로 가속하며 상승
      const vf=t<3?0:2 + 20*ss(3,14,t),f=[sin(LZY),cos(LZY)];
      h.p=[h.p[0] + f[0]*vf*dt,t<3?6*ss(0,3,t):6 + 54*ss(3,14,t) + mx(0,t - 14)*1.5,h.p[2] + f[1]*vf*dt];
      h.yaw=LZY;h.pitch=-.14*ss(3,6,t);h.roll=.015*sin(t*.9);
   } else if(h.m==='enter'){// 진입 경로: 30 m/s 남짓 → 제자리 비행 4 m/s, 끝 35% 동안 좌현이 탑 경비를 보게 회전 · 기수 들기
      const r=h.A.len - h.s,v=cl(4 + .55*r,4,34);h.s=mn(h.A.len,h.s + v*dt);const u=h.s/h.A.len;
      h.p=onPath(h.A,h.s);const a=onPath(h.A,mx(0,h.s - 1.5)),b=onPath(h.A,mn(h.A.len,h.s + 1.5)),yv=H(b[0] - a[0],b[2] - a[2])>.05?atan2(b[0] - a[0],b[2] - a[2]):h.yaw;
      h.yaw=yv + wrap(yTG() - yv)*ss(.65,1,u);
      h.pitch=-.12*(1 - ss(.7,.9,u)) + .18*ss(.75,.92,u)*(1 - ss(.96,1,u));
      const yr=dt>0?wrap(h.yaw - y0)/dt:0,rt=cl(-atan2(yr*v,9.8),-.35,.35)*(1 - ss(.8,1,u));h.roll+=(rt - h.roll)*mn(1,dt*2.5);
      if(r - v*dt<.05) fly('hover1');
   } else if(h.m==='hover1'||h.m==='roof'){
      const c=h.m==='roof'?k.roofHover:k.hover1,w=ss(0,2,t),yt=h.m==='roof'?PI:yTG();
      h.p=[c[0] + .25*sin(t*.7)*w,c[1] + .18*sin(t*1.1 + 1)*w,c[2] + .2*sin(t*.53 + 2)*w];
      h.yaw=h.yaw0 + wrap(yt + .02*sin(t*.4) - h.yaw0)*ss(0,1,t);h.pitch=G.lerp(h.pit0,.01*sin(t*.77),ss(0,1.5,t));h.roll=G.lerp(h.roll0,.02*sin(t*.9),ss(0,1.5,t));
   } else if(h.m==='orbit'){// 합류 (12초) → 궤도: 좌현이 궤도 중심을 봄 · 좌현 쪽으로 기울어짐
      const o=k.orbit,c=o.c,j=ss(0,12,t),v=o.v*ss(0,6,t),r=G.lerp(h.r0,o.r + 6*sin(.21*t),j),y=G.lerp(h.y0,o.alt + 3*sin(.13*t + 1),j);
      h.th+=v/mx(1,r)*dt;h.p=[c[0] + r*sin(h.th),y,c[2] + r*cos(h.th)];
      h.yaw=h.yaw0 + wrap(h.th + PI/2 - h.yaw0)*ss(0,1.5,t);h.roll=G.lerp(h.roll0,-.16,ss(0,4,t));h.pitch=G.lerp(h.pit0,-.04,ss(0,4,t));
   } else if(h.m==='toRoof'){// 지금 위치 · 속도 → 지붕 위 제자리 비행 (끝 속도 0), 끝 40% 동안 좌현이 지붕을 보게
      const T=13,u=mn(1,t/T),u2=u*u,u3=u2*u,a0=h.p0,p1=k.roofHover,m0=V3.mul(h.v0,T);
      const a=2*u3 - 3*u2 + 1,b=u3 - 2*u2 + u,c=-2*u3 + 3*u2;h.p=[0,1,2].map(i=>a*a0[i] + b*m0[i] + c*p1[i]);
      const da=6*u2 - 6*u,db=3*u2 - 4*u + 1,dc=-6*u2 + 6*u,vel=[0,1,2].map(i=>(da*a0[i] + db*m0[i] + dc*p1[i])/T),sp=H(vel[0],vel[2]);
      const yv=sp>1.5?atan2(vel[0],vel[2]):h.yaw;h.yaw=yv + wrap(PI - yv)*ss(.6,1,u);
      h.pitch=-.08*(1 - ss(.5,.8,u)) + .14*ss(.6,.85,u)*(1 - ss(.92,1,u));
      const yr=dt>0?wrap(h.yaw - y0)/dt:0,rt=cl(-atan2(yr*sp,9.8),-.3,.3)*(1 - ss(.8,1,u));h.roll+=(rt - h.roll)*mn(1,dt*2);
      if(u>=1) fly('roof');
   } else if(h.m==='leave'){// 떠남: 경로를 따라 가속 · 600 m 밖이면 그리지 않음
      h.sp=mn(32,h.sp + 4*dt);h.s+=h.sp*dt;
      if(h.s<=h.A.len){h.p=onPath(h.A,h.s);} else {const f=nrm(sub(h.A.p[h.A.p.length - 1],h.A.p[h.A.p.length - 2]));h.p=V3.add(h.p,V3.mul(f,h.sp*dt));}
      const a=onPath(h.A,mn(h.A.len,h.s)),b=onPath(h.A,mn(h.A.len,h.s + 2)),yv=H(b[0] - a[0],b[2] - a[2])>.05?atan2(b[0] - a[0],b[2] - a[2]):h.yaw;
      h.yaw=h.yaw0 + wrap(yv - h.yaw0)*ss(0,3,t);h.pitch=-.15*ss(0,3,t);h.roll=G.lerp(h.roll0,0,ss(0,2,t));
      if(H(h.p[0] - 11,h.p[2] - 30)>600) h.vis=0;
   }
    if(dt>0) h.v=V3.mul(sub(h.p,p0),1/dt);
    S.HM=M4.trs(h.p,h.yaw,h.pitch,h.roll,1);
    extUp();
 }
  const EXH={heli:false,pose:{p:[0,0,0],yaw:0,pitch:0,roll:0},dust:null};// 폐허 · 외부 모듈에 알리는 헬기 자세 (G.ruins.ext)
  const dustF=(x,z)=>gnd(x,z,99);
  function extUp(){// 폐허 모듈에 헬기 자세 알림 (패치가 없으면: 폐허 안에서는 착륙한 헬기를 멀리 보냄 — 객실 · 사람 · 시점은 S.HM 을 따른다)
    const ru=G.ruins,h=Hh;if(!ru) return;
    if(!hasExt()){if(S.scene==='ruins'&&h.m!=='land') RS().heli=0;return;}
    if(S.scene==='ruins'&&h.m==='land'){ru.ext=null;return;}
    if(S.scene==='ruins'||S.scene==='out'&&h.vis){
      EXH.heli=S.scene==='out';const q=EXH.pose;q.p=h.p.slice();q.yaw=h.yaw;q.pitch=h.pitch;q.roll=h.roll;EXH.dust=EXH.heli?dustF:null;ru.ext=EXH;
   } else ru.ext=null;
 }

  /* ── 무기 어댑터 (G.arms §3.2) ── */
  const ON={free:1,fire:1,ads:1,sw:1,use:1,rl:1,util:1},OFF={free:0,fire:0,ads:0,sw:0,use:0,rl:0,util:0},RPA={free:1,fire:0,ads:0,sw:0,use:1,rl:0,util:0};// RPA: 방탄판 교체 중 (mod_fps 와 같음) · util (1.12) 4번 칸 — 문 사수 · 컷신은 없음
  const eyeMe=()=>[me.p[0],me.p[1] + me.eh,me.p[2]];
  const lookMe=()=>dirOf(me.yaw,me.pit);
  const SP={};// 구조물 대리 객체 (PP.list 밖)
  const spOf=k=>SP[k]||(SP[k]={st:k,p:[0,0,0]});
  const gunEye=()=>hm(GUN_EYE);
  const dirL=(ry,rp)=>{const y=PI/2 + ry;return[sin(y)*cos(rp),sin(rp),cos(y)*cos(rp)];};// 헬기 공간 방향 (0 = 문 밖)
  const gunFwd=()=>nrm(hdir(S.ho?dirL(S.gy,S.gp):dirL(S.ry,S.rp)));// 손을 뗀 동안(S.ho)은 거치대 한계에 남은 총의 방향
  function gunSync(){// 문 사수: 시점(S.ry)이 선회 한계를 넘으면 손을 뗌 — 사격 · 조준 막힘 · 1인칭 총 대신 거치대의 총(소품)이 한계에 남음 · 한계 안으로 돌아오면 다시 잡음
    const h=S.cm==='gun'&&ab(S.ry)>TRV?1:0;
    if(h&&!S.ho){S.gy=(S.gs||(S.ry>0?1:-1))*TRV;S.gp=S.rp;}S.gs=0;// gs: 마우스가 한계를 넘어간 쪽 (한 번에 크게 돌려 π 를 지나 감싸여도 총이 반대쪽 한계로 가지 않음)
    if(h!==S.ho){S.ho=h;PP.fp.on=h?0:1;propGun(h);}
 }
  const ME1={p:[0,0,0],yaw:0,pit:0,mv:0,cr:0,run:0,air:0};
  const friends=()=>[...W.sq,...W.crew].filter(Boolean);
  function rayFriendly(o,d,t){const F=friends(),v=F.map(P=>P.vis);for(const P of F) P.vis=false;let h=null;try {h=PP.ray(o,d,t);} finally {F.forEach((P,i)=>P.vis=v[i]);}return h;}
  function adB1(){// 1번째 전투: 헬기 문의 M134 (방아쇠 살아 있음 · 탄띠 무한 · 교체/재장전 없음)
    return{story:5,hits:'enemy',hud:'fps',eye:gunEye,fwd:gunFwd,solid:(o,d,m)=>wray(o,d,m),ground:(x,z,y)=>gnd(x,z,y),collide:p=>p,me:()=>ME1,
      recoil:(k,dy)=>{S.rp=cl(S.rp + k,-1.15,.3);S.ry=cl(S.ry + dy,-TRV,TRV);},
      ray:(o,d,t)=>{
        let h=rayFriendly(o,d,t);const s=hitS(o,d,(h?h.t:t) + .6);// 외부 광선은 구조물에서 멈추므로(solid = 구조물 표면) 조금 더 봐야 그 구조물이 맞는다
        if(s){const P=spOf(s.k);P.p=V3.add(o,V3.mul(d,s.t));return{P,t:s.t,part:'body'};}
        if(!h&&t<150) h=nearMiss(o,d,t);// 문 사수 기관총: 병사 바로 옆에 꽂힌 탄도 맞힌 것으로 (먼 거리 · 흩어짐 보정)
        return h;
     },
      onHit:(P,part,dmg,p)=>{
        if(P&&P.st!=null){if(N5G()){sAlive(P.st)&&cq('s' + sid(P.st),dmg);S.hm=1;return 1;}const r=dmgS(P.st,dmg,p);if(r===2) structDown(P.st);if(r) S.hm=1;return r===2?2:1;}// 온라인 손님: 구조물 명중도 방장에게
        const e=E.find(x=>x.P===P);if(!e||P.dead) return 0;
        if(N5G()){cq(e,part==='head'?999:part==='limb'?dmg*.6:dmg);S.hm=1;return 1;}// 온라인 손님: 방장이 피해 · 처치
        e.hp-=part==='head'?999:part==='limb'?dmg*.6:dmg;S.hm=1;
        if(e.hp<=0){kill1(e);return 2;}P.pose='hit';return 1;
     },
      onBlast:()=>0,hurtSelf:()=>{},allow:()=>({free:S.dead?0:1,fire:S.oh||S.dead||S.pw>0||S.ho?0:1,ads:S.pw>0||S.ho?0:1,sw:0,use:0,rl:0,util:0}),busyE:()=>true,people:()=>[],// 1.12 헬기 문: 4번 칸 없음
      targets:()=>{const o=[],a=AR();for(const e of E) a.pts(e.P,o);// M134 자석 조준: 병사 몸통 · 머리 (mod_arms) · 남은 구조물
        for(const s of STR()) if(sAlive(s.id)){const c=sC(s),r=sR(s);o.push([c[0],c[1],c[2],r*.6,r*.15,r + 1]);}return o;}};// 구조물: 중심으로 가는 광선은 제 겉면(반경 안)에서 멈춤
 }
  function nearMiss(o,d,t){
    const q=V3.add(o,V3.mul(d,t));let b=null,bd=1.5;
    for(const e of E){if(e.P.dead||e.P.vis===false) continue;const p=e.P.p,dd=H(p[0] - q[0],p[2] - q[2]);if(dd<bd&&ab(q[1] - p[1] - .8)<1.6){bd=dd;b=e;}}
    if(!b||R()>.6) return null;
    const c=chest(b.P),tt=mx(0,V3.dot(sub(c,o),d));return{P:b.P,t:tt,part:R()<.15?'limb':'body'};
 }
  function adFoot(){// 2 · 3번째 전투: 걸어서 (줍기 · 교체 · 재장전 · 스코프 · 사격 모두 플레이어가)
    const PS={};// 1.12 갈고리 상태
    return{story:5,hits:'enemy',hud:'lite',eye:eyeMe,fwd:lookMe,solid:(o,d,m)=>sray(o,d,m),ground:(x,z)=>S.scene==='in'?pgnd(x,z):sgnd(x,z,me.p[1] + .5),collide:(p,r)=>mcol(p,r),// 주석궁 안 = 예전 그대로 · 옥상(확장)은 외부 판정
      me:()=>({p:me.p,yaw:me.yaw,pit:me.pit,mv:S.v||0,cr:me.cr,run:S.run||0,air:me.j.y>0?1:0}),
      recoil:(dp,dy)=>{me.pit=cl(me.pit + dp,-1.3,1.3);me.yaw+=dy;},
      ray:(o,d,t)=>rayFriendly(o,d,t),
      onHit:(P,part,dmg)=>{const e=E2.find(x=>x.P===P),x=e?null:EX.find(q=>q.P===P);if(!e&&!x||P.dead) return 0;S.hm=1;const dd=part==='head'?999:part==='limb'?dmg*.6:dmg;if(N5G()){cq(e||x,dd);P.pose='hit';return 1;}if(e?dmgE2(e,dd,1):dmgX(x,dd,1)) return 2;P.pose='hit';return 1;},// 온라인 손님: 방장에게 (피해 · 처치는 방장)
      onBlast:(p,r,f)=>{let k=0;if(N5G()){for(const e of [...E2,...EX]){if(e.P.dead) continue;const c=chest(e.P),d=V3.dist(c,p);if(d<r&&los(p,c)){cq(e,f(d));k++;}}k&&(S.hm=1);return 0;}for(const e of E2.slice()){if(e.P.dead) continue;const c=chest(e.P),d=V3.dist(c,p);if(d<r&&los(p,c)&&dmgE2(e,f(d),1)) k++;}
        for(const e of EX.slice()){if(e.P.dead) continue;const c=chest(e.P),d=V3.dist(c,p);if(d<r&&los(p,c)&&dmgX(e,f(d),1)) k++;}if(k) S.hm=1;return k;},
      hurtSelf:(d,b)=>hurt(d,b,1),allow:()=>footFree()?S.pw>0?RPA:ON:OFF,busyE:()=>false,people:()=>PP.list.map(P=>P.p.slice()),claim:pk5,// claim: 온라인 나눠 가진 바닥 총 (혼자 = 언제나 false → 그대로 줍기)
      onCuff:P=>{const e=E2.find(x=>x.P===P)||EX.find(x=>x.P===P);if(!e||P.dead||e.hench||!footFree()) return 0;// 1.12 수갑: 처치로 셈 (처치 수 · 웨이브 · 관문) · 집무실 부하는 안 됨 · 온라인 손님 = 방장에게 'cf'
        if(N5G()){if(!G.coop.cuf||!G.coop.cuf(e.nid)) return 0;S.hm=1;return 1;}
        if(!cuff5(e)) return 0;S.hm=1;return 1;},
      pull:(q,dt)=>{if(!footFree()||!S.walk||!G.cuff) return -1;me.j&&(me.j.v=0);return G.cuff.pull(PS,q,dt,()=>me.p,(dx,dz)=>{me.p=mcol([me.p[0] + dx,me.p[1],me.p[2] + dz],.3);});}};// 1.12 갈고리: 주석궁 안 · 옥상 · 바깥 충돌 그대로
 }
  function cuff5(e){if(!e||e.P.dead||e.px||e.hench) return 0;const P=e.P;P.cuf=1;if(!(EX.includes(e)?dmgX(e,1e9,1):dmgE2(e,1e9,1))){P.cuf=0;return 0;}G.cuff&&G.cuff.on(P);return 1;}// 1.12 수갑 = 처치 (dmgE2 · dmgX) + 무릎 꿇린 모습
  function adCut(){// 컷신: 총은 보이지만 조작 없음
    return{story:5,hits:'safe',hud:'lite',eye:()=>G.cam.pos.slice(),fwd:()=>nrm(sub(G.cam.target,G.cam.pos)),solid:(o,d,m)=>sray(o,d,m),ground:(x,z)=>sgnd(x,z),collide:(p,r)=>scol(p,r),
      me:()=>({p:me.p,yaw:me.yaw,pit:me.pit,mv:0,cr:0,run:0,air:0}),recoil:()=>{},allow:()=>OFF,busyE:()=>true,people:()=>[]};
 }
  const footFree=()=>!!(S.on&&S.mode==='foot'&&!S.dead&&S.bk<.5&&!S.kd&&S.cm==='fp');
  function arms(kind,o={}){// 묶고 → 스토리 5 시작 장비 (K2C1 30+120 · K7 30+60)
    const a=AR();if(!a) return;
    try {
      if(kind==='b1'&&a.bound&&S.ad!=='b1'){D.b1.shots=a.D.shots;D.b1.hits=a.D.hits;}
      a.bind(kind==='b1'?adB1():kind==='foot'?adFoot():adCut());a.kit(5);S.ad=kind;N5H()&&dclr5();// 온라인 방장: 바닥이 비었음 → 손님도 ('q5' i 0)
      if(kind==='b1'){a.give('m134',0);a.inv.mag.m134=500;S.sh0=a.D.shots;}
      if(o.drops) drops5();
      if(o.present) a.present(o.present);
   } catch (e){G.err('[story5] arms ' + (e.stack||e));}
 }
  function drops5(){// 홀 바닥: 4 자루 (헬기 기관총 없음 · 중화기 1 · K14 1)
    const a=AR();if(!a||!a.drops) return;
    const c=[];for(let x=5;x<=33;x+=1.5) for(let z=25;z<=43;z+=1.5) c.push([x,pgnd(x,z),z]);
    const away=[...['col','park','lee','shin','ko'].map(k=>{const q=APOST[k];return[q[0],0,q[2],1.2];}),...Object.values(HALL).map(q=>[q[0],0,q[2],1.2])];
    a.drops.scatter(c,4,DROP5,{cnt:{},hs:S.hs,caps:{k14:1},away,path:[[[19,0,33],[19,0,44],1.2]],gap:2.2});
    G.params.get('drops')==='all'&&a.drops.all();
 }
  function armsStep(dt){
    const a=AR();if(!a||!a.bound) return;
    const f=S.ad==='b1'?S.mode==='gun'&&!S.dead&&S.cm==='gun':S.ad==='foot'?footFree():false;
    if(!f||S.bot){a.bot=true;for(const q in a.inp) a.inp[q]=0;} else a.bot=false;
    if(S.ad==='b1'){a.inv.mag.m134=500;const st=a.st;st&&(st.spr=mn(st.spr,.012));}// 무한 탄띠 · 거치대에 얹은 총: 몸 반동 흩어짐(.07)이 쌓이지 않음
    if(f&&S.bot) S.ad==='b1'?botB1(dt):botFoot(dt);
    if(S.ad==='b1'){gunSync();ME1.p=hm(DOOR_P);const[y,p]=yp([0,0,0],gunFwd());ME1.yaw=y;ME1.pit=p;}
    a.step(dt);
    if(S.pw>0&&S.ad==='foot') PP.fp.reload=1 - S.pw/2;// 방탄판 교체: 손이 내려가 끼우는 동작 (mod_fps 와 같음)
    if(S.ad==='b1'){// 과열: 쏘는 동안 7초면 1, 쉬면 3초에 1씩 식음 · 과열되면 .3 까지 잠금
      const n=a.D.shots;S.heat=cl(S.heat + (n>S.sh0?dt/7: -dt/3),0,1);S.sh0=n;
      if(!S.oh&&S.heat>=1){S.oh=1;sfx('ping',{gain:.5,rate:.7});}
      if(S.oh&&S.heat<=.3) S.oh=0;
   }
 }

  /* ── 인물 ── */
  const add=(k,o)=>PP.add(k,Object.assign({pose:'stand',gun:0},o));
  function walk(P,pts,sp,done,pose){P.wp=pts.map(q=>q.slice());P.sp=sp;P.done=done;P.wpose=pose||'walk';P.pose=P.wpose;P.vis=true;P.stk=0;P.face=null;}
  const SEATS={ko:[.85,1.3,2.9,-PI/2],shin:[.85,1.3,1.9,-PI/2],lee:[-.85,1.3,3.2,PI/2],park:[-.85,1.3,2.2,PI/2],col:[.25,.85,3,-.6]};
  const CREWS=[[.45,1.45,6.75,0],[-.45,1.45,6.75,0],[.85,1.3,.9,-PI/2],[-.85,1.3,1.2,PI/2]];
  function ride(P,q,pose){Object.assign(P,{ride:1,M:S.HM,p:[q[0],q[1],q[2]],yaw:q[3],pose:pose||'sit',wp:null,dp:null,face:null,tgt:null,vis:true,look:null,lk:null,aim:null});}
  const unride=P=>{P.ride=0;P.M=null;};
  function seatAll(){
    for(const k in SEATS) ride(W[k],SEATS[k],k==='col'?'stand':'sit');
    W.crew.forEach((P,i)=>{ride(P,CREWS[i],'sit');P.gun=0;P.vis=i===0||lv()>0;});
    W.park.gun='rifle';
 }
  function propGun(on){// 문 거치대의 M134 (이야기 소품 · 무기 엔진 밖)
    const L=PP.props;if(!Array.isArray(L)) return;
    if(!W.gun){W.gun={id:'m134',M:hm(MOUNT),vis:false,spin:0,loaded:1};}
    if(!L.includes(W.gun)) L.push(W.gun);W.gun.vis=!!on;
 }
  function propOff(){const L=PP.props;if(Array.isArray(L)&&W.gun){const i=L.indexOf(W.gun);i>=0&&L.splice(i,1);}}
  function cast(){
    PP.clear();E.length=0;E2.length=0;AL.length=0;J.length=0;
    W.col=add('mask',{seed:3,gun:'rifle'});W.park=add('rok',{seed:5,gun:'rifle'});W.lee=add('rok',{seed:9,gun:'rifle'});W.shin=add('rok',{seed:11,gun:'rifle'});W.ko=add('nko',{seed:23,gun:'ak'});
    W.sq=[W.col,W.park,W.lee,W.shin,W.ko];W.crew=[];W.tg=W.ok=W.ha=W.hb=null;
 }
  function crew(){W.crew=[41,46,51,56].map(s=>add('nk',{seed:s,gun:0}));}

  /* ── 장면 배치 (go 의 누적 상태) ── */
  function stage(n){
    cast();kitOff();S.fix=null;S.fixF=0;S.kd=null;S.die=null;S.jolt=null;S.kf=0;S.kshot=null;S.mode='';S.walk=0;S.dead=0;S.hp=100;S.ht=-9;S.hcd=0;fresh();S.heat=0;S.oh=0;S.landed=0;S.adT=0;// hcd: 이야기 시계(S.t)는 다시 하기마다 0 → 지난 시도의 시각이 남으면 1번째 전투에서 피해가 없었다
    S.red=0;S.haze=0;S.slowV=0;S.tk=1;S.tkA=null;S.cd=-1;S.obj='';S.auto=null;S.duck=null;S.hole=0;S.blast=-99;S.leA=null;S.ry=0;S.rp=0;S.ho=0;S.pu=0;S.inv=0;S.dw=0;
    S.b1={kills:0,sd:0,n:0,t:0,k100:-1,spT:0,live:0,obj:''};S.b2={kills:0,ally:0,n:0,spT:0};S.b3={kills:0};
    me.eh=1.6;me.cr=0;me.sw=[0,0];me.bob=0;me.bA=0;me.j={};me.jd=0;slClr();
    const k=kf('heli'),RKk=RK(),gr=G.grounds;
    if(gr&&gr.S) gr.S.hole=0;
    if(n<=4) crew();
    if(n===0){// 폐허 · 아침: 만남 지점의 일행 · 뒤쪽에 착륙한 헬기
      scene('ruins');Hh.m='land';Hh.t=0;Hh.p=LZ.slice();Hh.yaw=LZY;Hh.pitch=Hh.roll=0;Hh.v=[0,0,0];S.HM=M4.trs(LZ,LZY);
      const rs=RS();rs.heli=1;rs.rotor=.1;rs.door=1;S.rotT=.1;
      Object.assign(W.ko,{p:[.6,0,6.2],yaw:PI});
      [['col',[-.3,0,4.6]],['park',[1.5,0,4.7]],['lee',[-1.5,0,4]],['shin',[2.6,0,4]]].forEach(([q,p])=>Object.assign(W[q],{p:p.slice(),yaw:0}));
      for(const P of W.sq){P.p[1]=rgnd(P.p[0],P.p[2]);P.look=null;}
      W.crew.forEach((P,i)=>{const q=RKk.crew[i]||[3 + i,0,22,PI];P.p=[q[0],rgnd(q[0],q[2]),q[2]];P.yaw=q[3]||PI;P.gun='ak';P.look=[.6,1.6,5];});
      me.p=[.6,rgnd(.6,3.2),3.2];me.yaw=0;me.pit=-.04;S.cm='est';S.est='intro';PP.fp.on=0;
      return;
   }
    if(n<=4){// 헬기 안 (착륙 · 진입 · 궤도 · 지붕으로)
      const rs=RS();rs.rotor=1;rs.door=1;S.rotT=1;
      if(n===1){scene('ruins');rs.heli=1;Hh.m='land';Hh.t=0;Hh.p=LZ.slice();Hh.yaw=LZY;Hh.pitch=Hh.roll=0;Hh.v=[0,0,0];S.HM=M4.trs(LZ,LZY);}
      else {scene('out');resetS();
        if(n===2||n===3){Hh.p=k.hover1.slice();Hh.yaw=yTG();Hh.pitch=Hh.roll=0;Hh.v=[0,0,0];fly(n===2?'hover1':'orbit');}
        else {const o=k.orbit,c=o.c,th=atan2(k.hover1[0] - c[0],k.hover1[2] - c[2]) + 1.1;Hh.p=[c[0] + o.r*sin(th),o.alt,c[2] + o.r*cos(th)];Hh.yaw=th + PI/2;Hh.roll=-.16;Hh.pitch=-.04;
          Hh.v=[cos(th)*o.v,0,-sin(th)*o.v];fly('toRoof');for(const s of STR()) wreckS(s.id);}
        S.HM=M4.trs(Hh.p,Hh.yaw,Hh.pitch,Hh.roll,1);
     }
      seatAll();kit().cabin.on=1;kit().cabin.M=S.HM;
      S.cm='ride';S.le=n===1||n===2?SEAT_EYE.slice():GUN_EYE.slice();S.rc=n<=2?[-.7,.5]:[-1.1,.4];
      propGun(n!==3);
      if(n===2){parkDoor();tower();N5G()||[0,1,2,3,4,5,6,7].forEach(()=>spawn1(1));}
      if(n===3){const g=tower();g.dead=true;g.pose='dead';N5G()||[0,1,2,3,4,5,6,7].forEach(()=>spawn1(1));S.cm='gun';}// 온라인 손님: 적은 방장 사진에서
      PP.fp.on=n===3?1:0;
      return;
   }
    // 주석궁 안 (2 · 3번째 전투 · 결말)
    scene('in');ropes(1);S.hole=1;S.holeL=n===5?1:0;
    for(const q in HALL) if(W[q]){W[q].p=pcol(HALL[q].slice(),.3);W[q].yaw=0;}
    me.p=pcol(HALL.me.slice(),.3);me.yaw=0;me.pit=-.03;S.cm='fp';PP.fp.on=1;if(n<7) navPre();
    if(n===6) for(const q in APOST){const P=W[q],a=APOST[q];P.p=pcol([a[0],0,a[2]],.3);P.pose=a[3]?'crouch':'aim';P.yaw=0;}
    if(n>=7){// 문이 날아간 뒤: 신영호 시신 · 나머지는 복도 · 부하 둘은 집무실 안
      openOffice();S.hole=0;
      for(const q in DOORW){const P=W[q];P.p=pcol(DOORW[q].slice(),.3);P.yaw=0;P.pose='crouch';P.aim=[19,1.2,64];}
      W.shin.p=[20.5,0,56.7];W.shin.dead=true;W.shin.pose='dead';W.shin.yaw=2.6;
      me.p=pcol([19.2,0,56.4],.3);me.yaw=0;me.pit=0;
      henchmen(1);W.ok=add('nkf',{p:OKP.slice(),yaw:PI,seed:71,gun:'akm',vis:false});
      if(n===7) S.blast=S.t - 2.4;
      else {for(const e of E2){e.P.dead=true;e.P.pose='dead';e.hp=0;}S.b3.kills=2;}
   }
 }
  function ropes(on){ropeK(0).on=on;ropeK(1).on=on;if(on){Object.assign(ropeK(0),{a:[18.8,10.2,34],b:[18.8,.1,34]});Object.assign(ropeK(1),{a:[19.3,10.2,34.2],b:[19.3,.1,34.2]});}}
  function parkDoor(){const P=W.park;ride(P,[.92,.85,PZ,PI/2],'crouch');P.gun='k14';}
  function tower(){const q=kf('towerGuard');W.tg=add('nk',{p:[q[0],q[1],q[2]],yaw:q[3],gun:'ak',seed:61});return W.tg;}
  function henchmen(akm){// akm: 문을 날린 뒤에 세움 (다시 하기 · 장면 점프) → 부하 A 도 이미 AKM (RPG-7 로는 쏘지 않음)
    W.ha=add('nk',{p:HA.slice(),yaw:yawTo(HA,[19,0,60.2]),gun:akm?'akm':'rpg7',seed:81,pose:'aim'});W.hb=add('nk',{p:HB.slice(),yaw:yawTo(HB,[19,0,60.2]),gun:'akm',seed:87,pose:'crouch'});
    for(const P of [W.ha,W.hb]){P.aim=[19,1.3,59];E2.push({P,hp:Math.round(100*dif('hp')),st:'hold',hench:1,re:.5,bt:0,nb:0,bn:0,tg:null,scan:0,ht:1e9,nid:P===W.ha?64001:64002});}// nid: 온라인 (양쪽 대본이 세운 같은 사람)
 }

  /* ── 연출 ── */
  function act(a){
    const k=kf('heli'),rs=RS(),kt=kit();
    if(a==='card'){S.cm='est';S.est='intro';S.ct=0;S.bk=S.bkT=1;ui.t.style.opacity=1;later(3.2,()=>{ui.t.style.opacity=0;S.bkT=0;S.bkR=.9;});}
    if(a==='shake'){// 악수: 고혁명 ↔ 대령 → 이자용 → 박창원 → 신영호 → 플레이어 (동료 모두 · 총은 잠시 내림)
      S.cm='fp';S.ct=0;PP.fp.on=0;const ko=W.ko;S.fix=ko;S.fixF=S.t + 9;
      const meet=(Q,t0,t1,cam)=>{
        later(t0,()=>{const tp=cam?[me.p[0],0,me.p[2]]:Q.p,d=nrm([ko.p[0] - tp[0],0,ko.p[2] - tp[2]]),g=rcol([tp[0] + d[0]*.92,0,tp[2] + d[2]*.92],.25);
          ko.gun=0;walk(ko,[g],1.8,P=>{P.yaw=yawTo(P.p,tp);P.pose='shake';P.look=cam?eyeMe():eye(Q);});
          if(!cam){Q.gun=0;Q.lk=ko;later(.45,()=>{Q.pose='shake';Q.yaw=yawTo(Q.p,ko.p);});} else S.fix=()=>{try {return PP.arm(ko,1);} catch (e){return eye(ko);}};
       });
        later(t1,()=>{if(!cam){Q.pose='stand';Q.lk=ko;}ko.pose='stand';});
     };
      for(const P of W.sq) if(P!==ko) P.lk=ko;
      meet(W.col,0,1.6,0);meet(W.lee,1.6,3.2,0);meet(W.park,3.2,4.8,0);meet(W.shin,4.8,6.4,0);meet(null,6.4,8.6,1);
      later(8.7,()=>{S.fix=W.ko;S.fixF=S.t + 2;});
      later(9.2,()=>{for(const P of W.sq){P.gun=P===ko?'ak':'rifle';P.lk=P===ko?null:ko;}ko.look=eyeMe();PP.fp.on=1;});
   }
    if(a==='board'){// 다들 헬기로 → 암전 → 객실 안 좌석
      const dg=hm(DOOR_G),dd=[dg[0],rgnd(dg[0],dg[2]),dg[2]];S.rotT=1;
      [...W.sq,...W.crew].forEach((P,i)=>{const o=[(i % 3 - 1)*.7,0,-(i/3|0)*.8 - .3],q=rcol([dd[0] + o[0],0,dd[2] + o[2]],.25);later(i*.12,()=>{P.look=null;P.lk=null;P.tgt=null;walk(P,[q],i % 2?2.4:1.7,null,i % 2?'run':'walk');P.free=1;});});
      S.auto={to:dd,sp:1.4};S.fix=[dd[0],1.6,dd[2]];S.fixF=S.t + 2.8;
      later(2.8,()=>{S.bkT=1;S.bkR=2.5;});
      later(3.4,()=>{S.auto=null;seatAll();kt.cabin.on=1;kt.cabin.M=S.HM;propGun(1);S.cm='ride';S.le=SEAT_EYE.slice();S.rc=[-.7,.5];S.ry=0;S.rp=-.05;PP.fp.on=0;S.fix=null;});
      later(3.8,()=>{S.bkT=0;S.bkR=2.5;});
   }
    if(a==='lift'){fly('lift');S.rotT=1;rs.door=1;}
    if(a==='enter'){// 주석궁 외부로 (암전 사이 전환) → 바깥 망원 → 객실
      S.bkT=1;S.bkR=4;
      later(.55,()=>{scene('out');resetS();fly('enter');S.cm='est';S.est='ext';S.ct=0;N5G()||[0,1,2,3,4,5,6,7].forEach(()=>spawn1(1));loop('siren',1,{gain:.12});});
      later(.6,()=>{S.bkT=0;S.bkR=4;});
      later(4.6,()=>{S.bkT=1;S.bkR=10;});
      later(4.75,()=>{S.cm='ride';S.le=SEAT_EYE.slice();S.ry=0;S.rp=-.08;parkDoor();S.bkT=0;S.bkR=6;});
   }
    if(a==='aimMe'){const g=W.tg||tower();g.pose='aim';g.tgt='me';S.fix=g;S.fixF=S.t + 4;}
    if(a==='snipe'){// 박창원이 K14 로 탑 경비를 쏜다
      const P=W.park,g=W.tg;if(!g) return;P.tgt=g;S.fix=g;S.fixF=S.t + 1.3;
      later(.5,()=>{const[o]=muz(P),h=eye(g),d=nrm(sub(h,o));sfx('k14',{pos:o});strip(()=>fx('muzzle',o,{size:.03,dir:d}));tracer(o,d,900,.01);G.addLight(o,[1,.75,.45],2.4,4,.06);
        later(.06,()=>{g.dead=true;g.pose='dead';g.tgt=null;g.aim=null;fx('hit',h,{size:.2});});});
      later(1.3,()=>{S.fix=W.park;S.fixF=S.t + 2;P.tgt=null;P.aim=null;});
   }
    if(a==='grab'){// 문 거치대로: 시점이 좌석 → 사수 자리, 박창원은 자리로
      S.leA={a:S.le.slice(),b:GUN_EYE.slice(),t:S.t,d:1.2};S.ryA=S.ry;S.rpA=S.rp;S.rc=[-1.1,.4];S.fix=null;
      const P=W.park;P.tgt=null;P.aim=null;walk(P,[[0,.85,3.4],[-.6,.85,2.4]],1.1,Q=>{ride(Q,SEATS.park,'sit');Q.gun='rifle';});
      later(1.2,()=>{propGun(0);arms('b1');PP.fp.on=1;S.cm='gun';S.ry=0;S.rp=-.18;S.leA=null;S.le=GUN_EYE.slice();fly('orbit');});
   }
    if(a==='b1'){
      if(S.cm!=='gun'){propGun(0);arms('b1');PP.fp.on=1;S.cm='gun';S.le=GUN_EYE.slice();if(Hh.m!=='orbit') fly('orbit');}
      banner('1번째 전투');fresh(1);S.mode='gun';S.b1.live=1;S.b1.t=0;S.obj=OBJ.b1;G.sfx.music('combat');hint('gun');loop('siren',1,{gain:.12});
      xCp('b1');
   }
    if(a==='b1end'){
      const ar=AR();if(ar&&ar.bound&&S.ad==='b1'){D.b1.shots=ar.D.shots;D.b1.hits=ar.D.hits;}
      S.mode='';S.obj='';S.b1.live=0;arms('cut');S.ho=0;propGun(1);PP.fp.on=0;S.cm='ride';S.le=GUN_EYE.slice();S.rc=[-1.1,.4];
      fly('toRoof');G.sfx.music('calm');loop('siren',0);S.fix=W.col;S.fixF=S.t + 4;
   }
    if(a==='chute') chuteGo();
    if(a==='plant'){// 고혁명이 폭약을 설치 · 헬기는 떠남
      const P=W.ko,b=kf('roof').bomb,st=kf('roof').stack;S.fix=[b[0],b[1] + .2,b[2]];S.fixF=S.t + 3.4;
      walk(P,[[b[0],b[1],b[2] + .6]],1.4,Q=>{Q.pose='kneel';Q.yaw=PI;});
      later(1,()=>{const c=chargeK(0);c.on=1;c.M=M4.trs([b[0],b[1] + .06,b[2]],0,PI/2,0);c.blink=1;sfx('click',{pos:b,gain:1.2});});
      later(1.8,()=>{walk(P,[st[5]],1.6,Q=>{Q.pose='crouch';Q.yaw=yawTo(Q.p,b);});});
      S.auto={to:st[0].slice(),sp:1.2};
      if(Hh.m!=='leave') fly('leave');
   }
    if(a==='breach'){// 폭발 → 연기 → 천장 구멍으로 내려간다
      const b=kf('roof').bomb;chargeK(0).blink=2;
      later(.6,()=>{const p=[b[0],b[1] + .3,b[2]];strip(()=>{fx('explosion',p,{size:1});fx('flash',p,{size:.8});for(let i=0;i<4;i++) fx('smoke',[p[0] + (R() - .5)*2,p[1] + R(),p[2] + (R() - .5)*2],{size:.8});});
        G.addLight(p,[1,.6,.3],8,12,.3);sfx('boom',{pos:p});S.shake=1;chargeK(0).on=0;const gr=G.grounds;gr&&gr.S&&(gr.S.hole=1);G.post&&G.post.flash&&G.post.flash(.5);});
      later(2,()=>{S.bkT=1;S.bkR=2.5;});
      later(2.6,()=>{stageHall();});
      later(3,()=>{S.bkT=0;S.bkR=2;});
   }
    if(a==='b2'){
      if(S.scene!=='in') stageHall();
      banner('2번째 전투');fresh();S.mode='foot';S.walk=1;S.obj=OBJ.b2;S.hs={n:0,cap:1};arms('foot',{drops:1});G.sfx.music('combat');hint('foot');S.b2.spT=1;
      for(const q in APOST){const P=W[q],a2=APOST[q];walk(P,[pcol([a2[0],0,a2[2]],.3)],2.6,Q=>{Q.pose=a2[3]?'crouch':'aim';},'run');AL.push({P,post:a2,cd:.5 + R(),bn:0,tg:null,scan:0});}
      xCp('b2',{hs:{n:S.hs.n,cap:S.hs.cap}});
   }
    if(a==='b2end'){G.hazard&&G.hazard.clear();const ar=AR();if(ar&&ar.bound){D.b2.shots=ar.D.shots;D.b2.hits=ar.D.hits;}G.sfx.music('calm');S.obj='';S.holeL=0;}
    if(a==='toDoor'){
      for(const q in DOORW){const P=W[q];if(!P||P.dead) continue;walk(P,navPath(P.p,DOORW[q]),1.7,Q=>{Q.pose='stand';Q.yaw=yawTo(Q.p,[19,0,60.2]);});}
      AL.length=0;S.obj=OBJ.door;
   }
    if(a==='bomb'){// 집무실 문에 10초 시한폭탄
      S.mode='';S.walk=0;S.obj='';S.fix=[19,1.2,60.2];S.fixF=S.t + 4.4;const P=W.ko;
      walk(P,[[19,0,59.5]],1.5,Q=>{Q.pose='kneel';Q.yaw=0;});
      later(.8,()=>{const c=chargeK(1);c.on=1;c.M=M4.trs(CHG,PI,0,0);c.blink=1;sfx('click',{pos:CHG,gain:1.2});});
      later(1,()=>{S.cd=10;S.cdS=10;walk(P,[DOORW.ko],1.8,Q=>{Q.pose='crouch';Q.yaw=0;},'run');for(const q of ['col','park','lee','shin']){const Q=W[q];Q.wp=null;Q.pose='crouch';Q.yaw=yawTo(Q.p,[19,0,60.2]);}});
   }
    if(a==='rpg'){// 부하들이 먼저 RPG-7 로 문을 날림 · 신영호 사망 · 모두 넘어짐
      sfx('rpgl',{pos:[19.6,1.4,66],gain:.7});henchmen();W.ok=add('nkf',{p:OKP.slice(),yaw:PI,seed:71,gun:'akm',vis:false});
      later(.22,()=>{
        S.blast=S.t;openOffice();strip(()=>{fx('explosion',BLAST,{size:.45});fx('flash',BLAST,{size:.5});for(let i=0;i<3;i++) fx('smoke',[BLAST[0] + (R() - .5),BLAST[1] + R()*.6,BLAST[2] - R()],{size:.5});});
        G.addLight(BLAST,[1,.6,.3],6,8,.25);sfx('boom',{pos:BLAST});sfx('ring',{gain:.9});G.post&&G.post.flash&&G.post.flash(1.2);
        chargeK(1).on=0;S.cd=-1;
        const P=W.shin;P.wp=null;P.dp={t:S.wt,d:.3,a:P.p.slice(),b:[20.5,0,56.7],h:.5};later(.32,()=>{P.dead=true;P.pose='dead';});
        for(const q of ['col','park','lee','ko']){const Q=W[q];Q.wp=null;later(.05 + R()*.2,()=>Q.pose='stumble');}
        S.kd=S.t;S.shake=1;S.haze=1;S.duck={t:S.t,d:3};
      });
      later(1.2,()=>{S.fix=W.shin;S.fixF=S.t + 1.4;});
      later(1.82,()=>{W.ha&&!W.ha.dead&&(W.ha.gun='akm');});
      later(4.4,()=>{S.kd=null;for(const q of ['col','park','lee','ko']){const Q=W[q];Q.pose='crouch';Q.aim=[19,1.2,64];}});
   }
    if(a==='b3'){
      if(!W.ha) stage(7);
      S.kd=null;banner('3번째 전투');fresh();S.mode='foot';S.walk=1;S.obj=OBJ.b3;G.sfx.music('combat');
      if(S.ad!=='foot') arms('foot');
      xCp('b3');
   }
    if(a==='b3end'){// 결말: 짧은 암전 → 집무실 안에 다시 배치
      S.mode='';S.walk=0;S.obj='';S.bkT=1;S.bkR=6;
      later(.18,()=>{finalStage();S.bkT=0;S.bkR=3;});
   }
    if(a==='slow'){S.tkA={a:S.tk,b:.25,t:S.t,d:.6};S.slowV=1;G.sfx.music('off');sfx('hit',{rate:.2,gain:.5});}
    if(a==='okRise'){const P=W.ok;if(!P) return;P.vis=true;P.pose='kneel';P.gun='akm';P.look=eyeMe();S.fix=P;S.fixF=S.t + 3;later(.2,()=>{P.pose='aim';P.tgt='me';});}
    if(a==='leeShot'){
      const L=W.lee,O=W.ok;if(!L||!O) return;L.tgt=O;L.pose='fire';
      const[o]=muz(L),c=chest(O),side=nrm([-(c[2] - o[2]),0,c[0] - o[0]]),tp=V3.add(c,V3.mul(side,.5));slowTr(o,nrm(sub(tp,o)));sfx('r556',{pos:o,rate:.5});G.addLight(o,[1,.75,.45],1.4,3,.03);
      later(.3,()=>{O.tgt=null;O.dp={t:S.wt,d:.35,a:O.p.slice(),b:[20.9,0,67.5],h:0};O.pose='crouch';});
      later(.9,()=>{O.pose='aim';O.tgt=L;L.pose='aim';});
      later(1.6,()=>burst(O,L,3));
      later(2.2,()=>{L.pose='hit';later(.25,()=>{L.dead=true;L.pose='dead';});O.tgt='me';});
      S.fix=O;S.fixF=S.t + 3;
   }
    if(a==='okWalk'){const O=W.ok;if(!O) return;O.tgt=null;O.aim=null;walk(O,[[20.1,0,64.7]],1.5,P=>{P.pose='aim';P.tgt='me';},'walk');O.look=eyeMe();S.fix=O;S.fixF=S.t + 1.6;}
    if(a==='koShoot'){const P=W.ko,O=W.ok;if(!P||!O) return;P.tgt=O;P.pose='fire';const[o]=muz(P),tp=[19.3,1.6,71.9];slowTr(o,nrm(sub(tp,o)));sfx('r762',{pos:o,rate:.5});G.addLight(o,[1,.7,.35],1.4,3,.03);S.fix=P;S.fixF=S.t + 1.2;}
    if(a==='koMiss'){const p=[19.3,1.6,71.9];strip(()=>{fx('hit',p,{size:.2});fx('smoke',p,{size:.06,vel:[0,.3,-.5]});});S.fix=W.ok;S.fixF=S.t + 1.2;W.ko&&(W.ko.pose='aim');}
    if(a==='koDie'){const P=W.ko,O=W.ok;if(!P||!O) return;O.wp=null;O.tgt=P;O.pose='aim';later(.25,()=>burst(O,P,3));later(.6,()=>{P.pose='hit';});later(1,()=>{P.dead=true;P.pose='dead';O.tgt='me';});S.fix=P;S.fixF=S.t + 1.6;}
    if(a==='dry'){sfx('dry',{gain:1});later(.35,()=>sfx('dry',{gain:.9}));S.jolt={t:S.t,p:-.03,r:.02};}
    if(a==='give'){const C=W.col;if(!C) return;C.tgt=null;C.aim=null;walk(C,[[17.9,0,61.75]],1.4,P=>{P.pose='point';P.gun='k7';P.yaw=yawTo(P.p,me.p);P.look=[me.p[0],me.p[1] + 1.1,me.p[2]];});C.gun='k7';S.fix=C;S.fixF=S.t + 1.6;}
    if(a==='colHit'){const C=W.col,O=W.ok;const a2=AR();a2&&a2.present('k7');if(C){C.gun=0;C.pose='stand';}if(O&&C){O.tgt=C;O.pose='aim';burst(O,C,3);later(.3,()=>{C.pose='hit';fx('hit',chest(C),{size:.15});});}}
    if(a==='colDie'){const C=W.col;if(C){C.dead=true;C.pose='dead';}W.ok&&(W.ok.tgt='me');}
    if(a==='meHit'){// 리옥선이 김민철의 심장을 노려 쏨 → 김민철이 옆으로 피함 (탄은 있던 자리로 · 시선은 그대로라 조준이 리옥선 옆으로 벗어남) → AKM 이 빔 (딸깍) → 총을 내리고 장전 시작
      const O=W.ok,e=eyeMe(),d=O?nrm([O.p[0] - me.p[0],0,O.p[2] - me.p[2]]):[0,0,1],sd=[-d[2],0,d[0]];
      S.fix=()=>{const Q=W.ok;return Q?V3.add(chest(Q),[sd[0]*.6,0,sd[2]*.6]):[me.p[0] + d[0]*3,1.3,me.p[2] + d[2]*3];};S.fixF=S.t + 1.8;
      S.dg={t:S.t,a:me.p.slice(),b:pcol([me.p[0] + sd[0]*.6,0,me.p[2] + sd[2]*.6],.3)};S.dip={t:S.t};S.jolt={t:S.t,p:-.04,r:.04};
      later(.05,()=>O&&burst(O,[e[0],e[1] - .25,e[2]],3));
      later(.6,()=>{O&&!O.dead&&sfx('dry',{pos:muz(O)[0],gain:1});});
      later(.8,()=>{if(!O||O.dead||S.endK) return;O.tgt=null;O.aim=null;O.pose='stand';O.look=[O.p[0] + sin(O.yaw)*.45,O.p[1] + .95,O.p[2] + cos(O.yaw)*.45];});// 장전: 총을 내려 내려다봄
   }
    if(a==='k7'){S.mode='k7';S.kshot={t:S.t};S.rlEnd=S.t + RL;if(S.endK||N5G()) return;showP(1);// 리옥선이 장전을 마칠 때까지(RL 초) K7 을 쏠 수 있음 (결과가 먼저 왔으면 안내 없음)
      ui.k.textContent=K7H;ui.k.style.opacity=1;S.hintT=S.t + RL;
      const O=W.ok;O&&!O.dead&&(S.rlV=sfx('reload',{pos:chest(O),span:(RL - .35)/.7,rate:.6,gain:1.3}));// 탄창 빼고 · 끼우고 · 장전 (마지막 소리가 끝나기 .35초 전)
   }
    if(a==='okDie'){showP(0);}
    if(a==='clutch'&&S.endK==='good'){S.mode='';S.fix=W.ok;S.fixF=S.t + 6;S.tkA={a:S.tk,b:1,t:S.t,d:1.6};S.slowV=0;return;}// 해피엔딩: 맞지 않았다 → 부여잡기 없음 · 슬로 모션이 풀리며 쓰러진 리옥선을 내려다봄
    if(a==='meDie'&&S.endK==='good'){later(.7,()=>{S.bkT=1;S.bkR=1.4;});return;}// 해피엔딩: 쓰러지지 않음 → 암전만 (3인칭 결말로)
    if(a==='clutch'){// 배드엔딩: 장전을 마친 리옥선에게 심장을 맞은 뒤 — 김민철이 K7 을 내려 떨어뜨리고 왼손으로 총에 맞은 심장을 부여잡음 (3초 · 실제 시간) — 가슴을 내려다봄 · 비틀거림 · 심장 소리 · 시야가 어두워짐
      S.mode='';S.cl=S.t;S.clP=me.pit;S.clY=me.yaw;S.fix=null;S.k7d=0;
      D.clutch={okDead:S.okT==null?null:+S.okT.toFixed(2),t0:+S.t.toFixed(2),tk:+S.tk.toFixed(3),tkMax:S.tk};
      for(const b of BEAT) later(b,()=>{S.cl!=null&&S.die==null&&(sfx('heart',{gain:1}),S.red=mx(S.red,.3));});
      later(.75,k7drop);
   }
    if(a==='meDie'){// 곧이어 김민철도 쓰러진다: 고개가 들리며 앞으로 무너져 바닥에 (리옥선 쪽을 보며) → 암전
      S.die=S.t;S.mode='';S.duck={t:S.t,d:99};
      if(D.clutch&&S.cl!=null){D.clutch.t1=+S.t.toFixed(2);D.clutch.dur=+(S.t - S.cl).toFixed(3);}
      later(1.1,()=>{PP.fp.on=0;fpOff();});// 손 · 몸통은 1인칭 그대로: 고개가 들리면(.5초) 화면 아래로 빠져나감 → 바닥에 닿기 전에 끔 (한 프레임에 사라지지 않게)
      later(1.3,()=>sfx('door',{gain:.5,rate:.45}));// 바닥에 쓰러지는 소리
      later(1.55,()=>{S.bkT=1;S.bkR=2.4;});
   }
    if(a==='after') S.endK==='bad'?badEnd():after3();// 배드엔딩: 크레딧 → 조선민주주의인민공화국 승리 카드 · 해피엔딩: 3인칭 결말 → 크레딧 → 대한민국 승리 카드
    if(a==='credits') credits();
    if(a==='end') end();
 }
  function burst(P,T,n){// 슬로 모션 사격: 예광탄 70 m/s · 낮은 총성
    for(let i=0;i<n;i++) later(i*.14,()=>{if(P.dead) return;const[o]=muz(P),tp=T==='me'?[me.p[0] + (R() - .5)*.4,me.p[1] + me.eh - .25,me.p[2] + (R() - .5)*.4]:Array.isArray(T)?T:chest(T);P.pose='fire';// T: 'me' · 사람 · 점 (피한 김민철이 있던 자리)
      slowTr(o,nrm(sub(tp,o)));G.addLight(o,[1,.7,.35],1.4,3,.03);sfx('r762',{pos:o,rate:.5,gain:.9});later(.12,()=>{P.dead||(P.pose='aim');});});
 }
  function stageHall(){// 천장 구멍 밑 (홀)
    scene('in');ropes(1);S.hole=1;S.holeL=1;kit().cabin.on=0;propOff();
    for(const P of [...W.sq]){unride(P);P.wp=null;P.dp=null;P.tgt=null;P.vis=true;P.pose='crouch';}
    for(const P of W.crew) PP.remove(P);W.crew=[];xClear();
    for(const q in HALL) if(W[q]){W[q].p=pcol(HALL[q].slice(),.3);W[q].yaw=0;W[q].aim=null;}
    W.ko.pose='aim';me.p=pcol(HALL.me.slice(),.3);me.yaw=0;me.pit=-.04;S.cm='fp';PP.fp.on=1;S.walk=0;S.auto=null;S.fix=null;S.fixF=0;
    navPre();
    for(let i=0;i<6;i++) fx('smoke',[19 + (R() - .5)*1.5,9.5,34 + (R() - .5)*1.5],{size:.6,vel:[0,-1.5,0]});
    Hh.vis=0;extUp();
 }
  function finalStage(){
    const O=W.ok||(W.ok=add('nkf',{p:OKP.slice(),yaw:PI,seed:71,gun:'akm'}));
    O.p=OKP.slice();O.yaw=PI;O.vis=false;O.dead=false;O.pose='kneel';O.wp=null;O.dp=null;O.tgt=null;
    me.p=[18.7,0,62];me.yaw=0;me.pit=-.02;S.cm='fp';PP.fp.on=1;S.kd=null;
    const desk=[19,1.1,68.2];
    for(const [q,p] of [['lee',[16.5,0,63.1]],['ko',[21.2,0,62.8]],['col',[17.6,0,61.2]]]){const P=W[q];if(!P) continue;Object.assign(P,{p,wp:null,dp:null,dead:false,pose:'aim',tgt:null,aim:desk,yaw:yawTo(p,desk),vis:true,gun:q==='ko'?'ak':'rifle'});}
    const P=W.park;if(P) Object.assign(P,{p:[18.1,0,57.6],pose:'cower',wp:null,aim:null,tgt:null,yaw:PI*.9});
    const Sh=W.shin;if(Sh) Object.assign(Sh,{p:[20.5,0,56.7],dead:true,pose:'dead'});
    const a=AR(),c=a&&a.cur,w=c&&a.W&&a.W[c];a&&a.bound&&a.present(c&&c!=='k7'&&w&&(w.cls==='rifle'||w.cls==='bullpup')?c:'k2c1');// 빈 소총 → 대령의 K7 (마지막에 든 총이 K7 · RPG-7 · M134 면 K2C1)
 }
  const RL=3.5;// 결말: 리옥선의 AKM 장전 시간 (실제 초 · 슬로 모션이어도) = K7 을 쏠 수 있는 시간
  const K7H='리옥선이 장전을 마치기 전에 머리나 몸통을 쏴라';// 결말 K7 안내 (영어는 mod_en5)
  const BEAT=[.12,1.02,1.95,2.82];// 심장 박동 (부여잡은 뒤 초)
  const pulse=u=>{let v=0;for(const b of BEAT) if(u>=b) v=mx(v,exp(-(u - b)*7) + (u>=b + .19?.6*exp(-(u - b - .19)*7):0));return mn(1,v);};
  function fpOff(){const F=PP.fp;if(F){F.cl=F.dn=F.body=F.pulse=F.lower=0;F.curl=null;}}
  function k7drop(){// 내린 K7 을 떨어뜨림: 1인칭 손에서 빠지고 오른쪽 바닥에 (결말 3인칭 장면에서도 시신 오른쪽 허리 옆)
    if(W.k7p) return;S.k7d=1;
    const y=me.yaw,x=me.p[0] - cos(y)*.58 + sin(y)*.15,z=me.p[2] + sin(y)*.58 + cos(y)*.15,p=[x,pgnd(x,z),z];
    sfx('click',{pos:p,gain:.9,rate:.32});later(.09,()=>sfx('click',{pos:p,gain:.6,rate:.24}));
    const L=PP.props;if(!Array.isArray(L)) return;
    W.k7p={id:'k7',M:M4.trs([p[0],p[1] + .035,p[2]],y + 1.75,0,PI/2),vis:true,spin:0,loaded:1,bip:0,fold:0,glint:0,_arms:1};L.push(W.k7p);// _arms: 무기 엔진이 다시 묶일 때 함께 치움
 }
  function clutchCam(){// 부여잡는 동안 시선 (실제 시간 u): 가슴을 내려다보며 흔들림 · 쓰러지기 시작하면 고개가 들림
    const u=S.t - S.cl,dw=S.die!=null?ss(0,.5,S.t - S.die):0,g=ss(.3,1.7,u),sw=(.045*sin(u*1.3 + .5) + .025*sin(u*3.7))*g;
    me.pit=G.lerp(G.lerp(S.clP,-1.05,g) + sw,-.16,dw);me.yaw=S.clY + (.09*sin(u*.9) + .035*sin(u*2.3))*g;
 }
  function clutchFP(c,pt){// 1인칭 모델: 총을 내리고(.75초에 떨어뜨림) 피 묻은 왼손이 가슴으로 · 몸통 보임 · 박동마다 시야가 조여짐
    const F=PP.fp,u=S.t - S.cl,pu=S.die==null?pulse(u):0;
    F.lower=ss(0,.7,u);F.cl=mx(.001,ss(.1,1.4,u));F.body=ss(.5,.85,u);F.dn=-pt;F.pulse=pu;F.gun=S.k7d?0:'k7';F.curl=S.k7d?.6:null;
    F.aim=F.kick=F.reload=F.fire=F.cyc=F.spin=F.bip=F.dot=0;F.scope=F.hide=0;
    c.fov*=1 - .035*pu;
    const e=ui.e;if(e){e.style.opacity=(S.die==null?mn(1,.2 + .6*ss(.2,2.9,u) + .2*pu):1).toFixed(3);}
    if(D.clutch) D.clutch.tkMax=mx(D.clutch.tkMax,S.tk);
 }
  function after3(){// 3인칭 결말 (해피엔딩 · 화면이 검을 때 배치): 슬로 모션 끝 · 1인칭을 끄고 살아남은 김민철(국군 · K7 을 든 채 서서 쓰러진 리옥선을 내려다봄)을 그 자리에 → 밝아지며 김민철 바로 위에서 시작해 천천히 올라가며 리옥선까지 (cam3)
    S.tkA=null;S.tk=1;G.timeK=1;S.slowV=0;S.red=0;PP.fp.on=0;fpOff();ui.e&&(ui.e.style.opacity=0);
    const O=W.ok,P=W.me3||(W.me3=add('rok',{seed:3,gun:0}));
    Object.assign(P,{p:pcol([me.p[0],0,me.p[2]],.3),yaw:O?yawTo(me.p,O.p):me.yaw,pose:'stand',gun:'k7',dead:false,lay:0,fall:0,vis:true,wp:null,dp:null,tgt:null,aim:null,look:null,lk:O||null});// 심장에 맞지 않음 → 쓰러지지 않음 (K7 은 손에)
    const A=P.p.slice(),B=O?O.p.slice():V3.add(A,[1.5,0,3]);
    S.e3={t:S.t,A,B,ok:0,pts:[],ph:.17,R:1.6,h:4.5};frame3();S.cm='end3';S.fix=null;S.bkT=0;S.bkR=1.1;G.sfx.music('calm');
    later(7.5,()=>{S.bkT=1;S.bkR=1.4;});// 끝 카드 앞에서 어두워짐
    D.end3={t0:+S.t.toFixed(2),me:P.p.map(v=>+v.toFixed(2)),ok:O?O.p.map(v=>+v.toFixed(2)):null};
 }
  function credits(){// 엔딩 크레딧: 3인칭 결말 장면을 계속 그리며(카메라가 두 시신 위에서 천천히 더 올라가며 돎 — cam3) 그 위로 글자가 올라감 → 끝나거나 건너뛰면 검은 화면 → 끝 카드
    S.jmp||G.story&&G.story.done&&G.story.done();// 캠페인을 마침 (크레딧 도중 처음 화면으로 가도) → 이어하기 기록 지움 · 엔딩을 봄 (주소 장면 점프로 온 판은 아님 — start)
    S.crDone=0;S.crT0=S.t;S.cm='cred';S.mode='';S.walk=0;S.fix=null;S.tk=1;S.tkA=null;G.timeK=1;S.slowV=0;S.red=0;
    showDl(0);showP(0);ui.ttl&&(ui.ttl.style.opacity=0);for(const k of ['t','k']) ui[k].style.opacity=0;S.hintT=0;
    document.pointerLockElement&&document.exitPointerLock();
    // 끝: #bk 도 바로 검게 — 크레딧이 저절로 끝나면 이 콜백은 hud()(#bk 쓰기) 뒤 같은 프레임에 불려 #cr(검은 막)이 사라짐 → 그 프레임에 밝은 장면이 비치지 않게
    const K=G.credits,ok=!!(K&&K.play&&K.play({from:'s5',onEnd:()=>{S.crDone=1;S.bk=S.bkT=1;ui.bk&&(ui.bk.style.opacity=1);}}));
    if(!ok){S.crDone=1;return;}// 크레딧 모듈이 없으면 예전처럼 바로 끝 카드
    S.bkT=0;S.bkR=.6;// 크레딧의 검은 막이 걷히는 동안 장면도 밝아짐
 }
  const J6=[0,17,13,16,7,10];// 골반 · 머리 · 왼발 · 오른발 · 왼손 · 오른손 (mod_people 관절 P._j)
  function frame3(){// 결말 구도: A = 김민철 몸 가운데 · B = 리옥선 · d = A→B · n = 두 시신을 잇는 선의 옆 (다른 시신이 적은 쪽) — 관절이 생긴 뒤(첫 프레임) 다시
    const e=S.e3,P=W.me3,O=W.ok,jp=(Q,i)=>[Q._j[i*3],Q._j[i*3 + 1],Q._j[i*3 + 2]],av=(Q,L)=>{let a=[0,0,0];for(const i of L) a=V3.add(a,jp(Q,i));return V3.mul(a,1/L.length);};
    if(P&&P._ok){e.A=av(P,[0,17,13,16]);if(O&&O._ok) e.B=av(O,[0,17,13,16]);e.ok=1;}
    const A=e.A,B=e.B,d=nrm([B[0] - A[0],0,B[2] - A[2]]);let n=[d[2],0,-d[0]];
    const crowd=v=>{let k=0;for(const q of ['col','lee','ko','ha','hb']){const Q=W[q];if(Q&&Q.dead){const w=sub(Q.p,A);k+=mx(0,V3.dot(w,v))/(1 + V3.dot(w,w)*.3);}}return k;};
    if(e.side==null) e.side=crowd(n)<=crowd(V3.mul(n,-1))?1:-1;// 카메라는 다른 시신이 적은 쪽 (빈 카펫) 에서 → 가까이 내려다볼 때 다른 시신은 김민철 너머 · 작게
    n=V3.mul(n,e.side);e.d=d;e.n=n;
    if(e.ok&&P){// K7: 손 옆 바닥 (몸에서 바깥쪽) — 두 손 중 다른 시신에서 먼 쪽 (빈 카펫 위 · 내려다볼 때 가리지 않게)
      const clr=h=>{let m=9;for(const q of ['col','lee','ko','ha','hb','ok']){const Q=W[q];if(Q&&Q._ok&&Q.vis!==false) for(const i of J6) m=mn(m,dxz(h,jp(Q,i)));}return m;};
      const hL=jp(P,7),hR=jp(P,10),h=clr(hL)>clr(hR)?hL:hR,c=av(P,[0,17]),o=nrm([h[0] - c[0],0,h[2] - c[2]]),k=[h[0] + o[0]*.3 - d[0]*.1,0,h[2] + o[2]*.3 - d[2]*.1];k[1]=pgnd(k[0],k[2]);
      W.k7p&&(W.k7p.M=M4.trs([k[0],k[1] + .035,k[2]],P.yaw + 2.1,0,PI/2));
      e.pts=[...J6.map(i=>[0,jp(P,i)]),[0,k],...(O&&O._ok?J6.map(i=>[1,jp(O,i)]):[])];
   }
 }
  function cam3(c){// 3인칭 결말 카메라 (S.t 기준 — 건너뛰기면 빨리 끝남): 김민철 바로 위 2 m 에서 내려다봄 (K7 이 손 옆에) → 2.2초부터 천천히 높이 올라가며 리옥선까지 둘 다 (두 시신을 잇는 선이 화면 거의 가로 · 리옥선이 앞)
    const e=S.e3;if(!e.ok) frame3();
    const cr=S.cm==='cred'&&S.crT0!=null?S.t - S.crT0:-1,w2=cr<0?0:ss(0,75,cr);// 엔딩 크레딧 동안: 끝 구도에서 천천히 더 높이 · 조금 더 돌아 · 조금 멀리 (집무실 천장 5.2 m 아래)
    const u=S.t - e.t,k=cr<0?ss(2.2,7.4,u):1,A=e.A,B=e.B,d=e.d,n=e.n;
    const C0=V3.add(A,V3.mul(d,-.15)),C1=mix(A,B,.5),T=mix(C0,C1,k),ph=e.ph + .6*w2,m=[n[0]*cos(ph) + d[0]*sin(ph),0,n[2]*cos(ph) + d[2]*sin(ph)];// 끝: n 에서 ph 만큼 돈 쪽 · 거리 e.R · 높이 e.h
    const p0=V3.add(C0,[n[0]*.8,2.25 - .2*ss(0,2.4,u),n[2]*.8]),p1=V3.add(C1,[m[0]*(e.R + .5*w2),e.h + .3*w2,m[2]*(e.R + .5*w2)]),p=mix(p0,p1,k);p[1]+=.35*sin(PI*k);
    c.pos=[cl(p[0],12.6,25.4),mn(p[1],4.9),cl(p[2],60.9,71.6)];c.target=T;c.up=[0,1,0];c.near=.1;
    // 화면 비율 (4:3 iPad · 16:9 · 세로): 꼭 보여야 할 점(김민철 관절 · K7 → 움직이면서 리옥선 관절)이 가로 · 세로 86% 안에 들도록 시야를 넓힘
    const f=nrm(sub(c.target,c.pos)),r=nrm(V3.cross(f,[0,1,0])),up=V3.cross(r,f),T2=G.targets,asp=T2&&T2.h?T2.w/T2.h:innerWidth/mx(1,innerHeight),w=ss(.25,.6,k);
    let need=0;for(const[q,v] of e.pts){const o=sub(v,c.pos),z=V3.dot(o,f);if(z<.2||q&&w<=0) continue;const t=mx(ab(V3.dot(o,up))/z,ab(V3.dot(o,r))/z/asp)/.86;need=mx(need,q?G.lerp(0,t,w):t);}
    c.fov=cl(mx(G.lerp(.92,.86,k),2*atan(need)),.5,1.5);
    G.shadowFocus=mix(A,B,.5);G.shadowRange=14;
    // 두 시신만 은은하게 (점광 → 붉은 카펫 위에서 몸이 떠 보이게) · 가장자리를 조금 어둡게 (부여잡을 때 시야와 이어짐)
    const lt=cr<0?1 - ss(6.6,7.6,u):.55*ss(0,3,cr);if(lt>0){L1(V3.add(A,[n[0]*.3,1.3,n[2]*.3]),[1,.86,.7],4*lt,2.9,G.dt);L1(V3.add(B,[n[0]*.3,1.3,n[2]*.3]),[1,.86,.7],4*lt*ss(.15,.5,k),2.9,G.dt);}
    ui.e&&(ui.e.style.opacity=(.36 - .2*k).toFixed(3));
 }
  function end(){
    S.beat='end';S.nx=1e9;S.tk=1;G.timeK=1;showDl(0);showP(0);document.pointerLockElement&&document.exitPointerLock();G.hazard&&G.hazard.clear();
    G.credits&&G.credits.on&&G.credits.stop();
    S.jmp||G.story&&G.story.done&&G.story.done();// 캠페인 끝: 이어하기 기록 지움 (홈의 캠페인 칸은 처음부터만) · 주소 장면 점프로 온 판은 아님
    const e=ui.end;if(!e) return;
    e.innerHTML='<h2>대한민국 승리</h2><p class=c>주석궁 외부, 폐허가 된 서강시 : 복수 · 대한민국편</p><div><button>처음 화면</button></div>';// 마지막 카드: 처음 화면만 (캠페인 — 다시 하기 · 장 고르기 없음)
    e.querySelector('button').onclick=()=>{e.style.display='none';G.story&&G.story.title?G.story.title():(stop(),location.reload());};
    e.style.display='grid';
 }
  // 결말 판정 (하나뿐): 'good' = 리옥선의 장전이 끝나기 전에(RL 초) 머리 · 몸통 명중 → 리옥선 사망 → 해피엔딩 · 크레딧
  //   'bad' = 늦음 · 팔다리 · 빗나감 → 장전을 마친 리옥선이 김민철의 심장을 쏨 → 부여잡기 · 쓰러짐 → 크레딧 → 조선민주주의인민공화국 승리 카드 → 처음 화면
  //   결과는 S.endK — 온라인 손님은 방장의 결과로 endPick(k) 만 부르면 같은 결말 (api.endPick)
  function endPick(k,net){
    if(S.endK||k!=='good'&&k!=='bad'||N5G()&&!net) return;S.endK=k;D.endK=k;N5H()&&G.coop.e5(k);showP(0);ui.k.style.opacity=0;S.hintT=0;// 온라인: 방장의 결과만 · 손님에게 보냄
    const O=W.ok;
    if(k==='good'){S.rlV&&G.sfx.stop&&G.sfx.stop(S.rlV);S.fix=O;S.fixF=0;if(!O||O.dead) return;// 장전 소리를 끊음 · 쓰러지는 리옥선을 봄
      O.tgt=null;O.aim=null;O.look=null;O.pose='hit';later(.33,()=>{O.dead=true;O.pose='dead';S.okW=S.wt;S.okT=S.t;});return;}
    later(mx(0,(S.rlEnd!=null?S.rlEnd:S.t) - S.t),()=>{// 장전 끝 → 총을 들어 심장을 쏨 (예전 meHit 의 피격 그대로)
      if(O&&!O.dead){O.pose='aim';O.tgt='me';O.look=eyeMe();}
      later(.25,()=>O&&burst(O,'me',2));
      later(.42,()=>{S.red=.85;S.jolt={t:S.t,p:.1,r:-.08};sfx('hit',{gain:1,rate:.5});S.hp=18;S.hitMe=1;});
   });
 }
  function badEnd(){// 배드엔딩 (검은 화면 위): 엔딩 크레딧 (1.12 — 쓰러진 이들 = 배드엔딩 목록) → 끝 카드 조선민주주의인민공화국 승리 → 처음 화면 — 엔딩을 본 표시 없음 · 캠페인 저장(이어하기 = 3번째 전투)은 그대로
    S.beat='end';S.nx=1e9;S.mode='';S.tk=1;S.tkA=null;G.timeK=1;S.slowV=0;showDl(0);showP(0);document.pointerLockElement&&document.exitPointerLock();G.hazard&&G.hazard.clear();
    const e=ui.end,card=()=>{if(!e||S.beat!=='end'||!S.on) return;
      e.innerHTML='<h2>조선민주주의인민공화국 승리</h2><p class=c>김민철 하사가 쓰러졌다</p><div><button>처음 화면</button></div>';
      e.querySelector('button').onclick=()=>{e.style.display='none';G.story&&G.story.title?G.story.title():(stop(),location.reload());};
      e.style.display='grid';};
    S.bk=S.bkT=1;ui.bk&&(ui.bk.style.opacity=1);// 크레딧 뒤도 검은 화면 그대로
    const K=G.credits,ok=!!(K&&K.play&&K.play({from:'s5',end:'bad',onEnd:card}));
    ok||card();// 크레딧 모듈이 없으면 예전처럼 바로 끝 카드
 }
  function banner(t){ui.ttl.textContent=t;ui.ttl.style.opacity=1;later(2.5,()=>ui.ttl.textContent===t&&(ui.ttl.style.opacity=0));}
  function hint(k){ui.k.textContent=HINT[k];ui.k.style.opacity=1;S.hintT=S.t + 8;}
  function showP(v){ui.p&&(ui.p.style.display=v?'block':'none');}

  /* ── 낙하산 (지붕으로) ── */
  function chuteGo(){
    const order=['col','park','lee','shin','ko'],land=kf('roof').land;S.landed=0;S.fix=null;
    order.forEach((q,i)=>later(i*.6,()=>jump(W[q],i + 1,land[i + 1])));
    later(3,()=>jump(null,0,land[0]));
 }
  function jump(P,ci,tg){
    const port=hdir([1,0,0]),h=Hh,st=hm(DOOR_EXIT),v=[port[0]*2.2 + h.v[0],port[1]*2.2 + h.v[1],port[2]*2.2 + h.v[2]];
    const j={P,ci,p:st,v,t:0,st:'free',hd:atan2(port[0],port[2]),open:0,tg:tg.slice(),sway:0,jolt:0};J.push(j);
    if(P){unride(P);P.p=[st[0],st[1] - 1.45,st[2]];P.pose='handsup';P.g0=P.gun||(P===W.ko?'ak':'rifle');P.gun=0;P.wp=null;P.tgt=null;P.look=null;}
    else {S.cm='chute';S.ct=0;S.ry=0;S.rp=-.5;PP.fp.on=0;kit().cabin.on=0;loop('wind',1,{gain:1.2,rate:1.6});}
    sfx('click',{pos:st,gain:.6,rate:.6});
 }
  function chutes(dt){
    for(const j of J){
      if(j.st==='done') continue;j.t+=dt;const c=chuteK(j.ci),g=gnd(j.p[0],j.p[2],j.p[1]);
      if(j.st==='free'){j.v[1]=mx(-30,j.v[1] - 9.8*dt);j.v[0]*=1 - dt*.3;j.v[2]*=1 - dt*.3;if(j.t>1.2){j.st='open';j.to=j.t;c.on=1;}}
      if(j.st==='open'){
        const u=j.t - j.to;j.open=mn(1,u);c.open=j.open;
        if(j.open>=.6&&!j.jolt){j.jolt=1;if(!j.P){S.jolt={t:S.t,p:.25,r:0};sfx('click',{rate:.5});sfx('hit',{gain:.4});}}
        const h=j.p[1] - g,tv=h<2.5?-1.6:-5.5,dx=j.tg[0] - j.p[0],dz=j.tg[2] - j.p[2],d=H(dx,dz),hs=cl(d/mx(.5,h/5.5),1,6)*(d>.15?1:0);
        const want=atan2(dx,dz);j.hd+=cl(wrap(want - j.hd),-.6*dt,.6*dt);
        const hv=[sin(j.hd)*hs,cos(j.hd)*hs];
        j.v[1]+=(tv - j.v[1])*mn(1,dt*(j.open<.6?1.5:3));j.v[0]+=(hv[0] - j.v[0])*mn(1,dt*1.5);j.v[2]+=(hv[1] - j.v[2])*mn(1,dt*1.5);
        j.sway=.05*sin(1.3*j.t);
      }
      j.p=[j.p[0] + j.v[0]*dt,j.p[1] + j.v[1]*dt,j.p[2] + j.v[2]*dt];
      const g2=gnd(j.p[0],j.p[2],j.p[1] + 1);
      if(j.p[1]<=g2 + 1.45&&j.st!=='free'&&j.p[1]<g2 + 6){land1(j,g2);continue;}
      if(c.on) c.M=M4.trs([j.p[0],j.p[1] + .05,j.p[2]],j.hd,0,j.sway);
      if(j.P){j.P.p=[j.p[0],j.p[1] - 1.45,j.p[2]];j.P.yaw=j.hd;}
   }
    for(const j of J) if(j.st==='done'&&j.fold!=null){j.fold=mx(0,j.fold - dt/.8);const c=chuteK(j.ci);c.open=j.fold;if(!j.fold){c.on=0;j.fold=null;}}
 }
  function land1(j,g){// 착지: 지붕 · 낙하산 접힘 · 동료는 쌓기 자리로
    j.st='done';j.fold=1;const P=j.P,p=[j.p[0],g,j.p[2]];sfx('click',{pos:p,gain:.9,rate:.3});later(.12,()=>sfx('click',{pos:p,gain:.7,rate:.25}));
    if(P){P.p=p;P.pose='stand';P.gun=P.g0||'rifle';const i=j.ci,st=kf('roof').stack[i];later(.4,()=>walk(P,[st],1.6,Q=>{Q.pose='crouch';Q.yaw=0;Q.aim=null;}));}
    else {me.p=p;me.yaw=j.hd + (S.cm==='chute'?S.ry:0);me.pit=-.05;S.cm='fp';S.walk=0;PP.fp.on=1;S.landed=1;S.dip={t:S.t};loop('wind',1,{gain:.5,rate:.7});}// 착지: 낙하산에서 보던 쪽 그대로 (뒤를 보다 내려도 시점이 홱 돌지 않음)
 }
  function forceLand(){for(const j of J) if(j.st!=='done'){const g=gnd(j.tg[0],j.tg[2],99);j.p=[j.tg[0],g + 1.45,j.tg[2]];land1(j,g);}if(!S.landed){const t=kf('roof').land[0];jump(null,0,t);const j=J[J.length - 1];j.p=[t[0],t[1] + 1.45,t[2]];land1(j,t[1]);}}

  /* ── 1번째 전투: 헬기 문 사수 ── */
  const ZC={};
  function zones(){for(const k in ZC) delete ZC[k];for(const q of [...kf('spawn'),...kf('posts')]){const z=zoneOf(q);if(typeof z!=='string') continue;const c=ZC[z]||(ZC[z]=[0,0,0]);c[0]+=q[0];c[1]+=q[2];c[2]++;}}
  const zoneOf=q=>typeof q[4]==='string'?q[4]:q[5];
  function freePost(zone,from){
    const P=kf('posts'),used=new Set(E.filter(e=>!e.P.dead&&e.post).map(e=>e.post));
    let L=P.filter(q=>q[5]===zone&&!used.has(q));if(!L.length) L=P.filter(q=>!used.has(q));if(!L.length) L=P;
    L.sort((a,b)=>dxz(a,from) - dxz(b,from));return L[(R()*mn(3,L.length))|0];
 }
  function spawn1(passive){
    const B=S.b1;if(B.n>=100) return null;
    if(!Object.keys(ZC).length) zones();
    const hp=Hh.p,sp=kf('spawn').filter(q=>!q[5]||typeof q[5]!=='string'||sAlive(q[5]));
    let L=passive?kf('posts').slice():sp.filter(q=>{const z=ZC[zoneOf(q)];return z&&H(z[0]/z[2] - hp[0],z[1]/z[2] - hp[2])<140;});
    if(!L.length) L=sp.length?sp:kf('spawn');
    const q=L[(R()*L.length)|0],j=passive?0:1.5,p=[q[0] + (R() - .5)*2*j,0,q[2] + (R() - .5)*2*j];p[1]=gnd(p[0],p[2],q[1]);
    const P=add('nk',{p,yaw:q[3]||0,gun:'ak',seed:300 + B.n*13 % 997,pose:passive?(q[4]===1?'crouch':'aim'):'run'});
    const zone=passive?q[5]:zoneOf(q),e={P,st:passive?'hold':'go',post:passive?q:freePost(zone,p),zone,t:0,hp:60,re:.4 + R()*.6,bt:0,nb:0,lt:R()*.5,los:0,ht:8 + R()*6,stk:0,cover:passive?q[4]===1:0};
    if(!passive&&e.post) e.cover=e.post[4]===1;
    const nr=Math.round(8*dif('rpg',0));if(nr>0&&!passive&&rpgIdx(nr,B.n)){e.rpg=1;P.gun='rpg7';}// 1.06: 기존 1번째 전투의 RPG 사수 round(8·rpg) (쉬움 0 — 난수 없이 정함)
    E.push(e);B.n++;return e;
 }
  const doorPt=()=>hm([1,1.6,4.25]);
  function kill1(e,f=1){// f: 1 쏜 사람 (방장 · G.coop.by 손님) · 2 강제 (straggle · 강제 붕괴 · 시험) — 온라인 처치 몫
    const P=e.P;if(P.dead) return;P.dead=true;P.pose='dead';P.aim=null;e.td=S.wt;e.rk=0;N5H()&&kd5(e,f);
    if(e.xs){XS.k++;XS.kt=S.t;const x=D.x.b1b;x&&(x.kills=XS.k);} else {S.b1.kills++;D.b1.kills=S.b1.kills;if(S.b1.kills===XT.cpB1&&S.beat==='b1'&&EXT()) xCp('b1',{kills:XT.cpB1,wrecked:STR().filter(s=>!sAlive(s.id)).map(s=>s.id)},1);}
    const dead=E.filter(x=>x.P.dead),cap=CORP1[lv()]||14;
    while (dead.length>cap){const o=dead.shift();PP.remove(o.P);E.splice(E.indexOf(o),1);}
    if(S.b1.kills>=100&&S.b1.k100<0) S.b1.k100=S.b1.t;
 }
  function structDown(k,f=1){// f: 무너뜨린 사람 (1 쏜 사람 · 2 강제) → 깔린 적의 처치 몫
    k=sid(k);S.b1.sd++;D.b1.sd=S.b1.sd;S.hm=1;const s=sOf(k);if(!s) return;
    for(const e of E.slice()) if(!e.P.dead&&V3.dist(e.P.p,s.p)<(s.br||4) + .5) kill1(e,f);// 사본: kill1 의 시신 정리(splice)가 E 를 줄여도 건너뛰지 않게
 }
  /* ── 방탄판 (mod_fps 와 같은 규칙): 재생 없음 · 총탄은 방탄판이 받음 → 0 이면 무방비: 몸 2발 = 전사 (머리 15% · 앉으면 7% = 즉사) ── */
  function fresh(b1){const sp=dif('spare',3);S.plate=100;S.spare=b1?mx(sp,2):sp;S.body=0;S.pw=0;}// 예비 방탄판: 난이도 spare (1번째 전투는 움직일 수 없어 최소 2)
  function hurt(d,body,self){// body: 로켓 폭발 2.5 m 안 (방탄판 0 + 몸 1발) · self: 자기 로켓 (난이도와 무관 — 적 총탄 · 대공포만 난이도 dmg 배율)
    if(G.params.has('god')||S.dead||S.beat==='end'||S.mode===''&&S.beat!=='b1'||S.mode==='k7'||S.t<S.inv) return;// inv: 온라인 손님이 집결지에서 다시 (3초 무적)
    if(S.beat==='b1'||S.beat==='b1b'){if(S.t<S.hcd) return;S.hcd=S.t + dif('hcd',.7);}
    d*=(S.bot?.3:1)*(self?1:dif('dmg'));D.pl.n++;if(D.pl[S.beat]!=null) D.pl[S.beat]=+(D.pl[S.beat] + d).toFixed(1);
    S.ht=S.t;S.red=mx(S.red,.55);S.shake=mx(S.shake,.25);sfx('hit',{gain:.6});
    if(body){S.plate=0;bodyHit(0);} else if(S.plate>0) S.plate=mx(0,S.plate - d);else bodyHit(R()<(me.cr>.5?.07:.15));
 }
  function bodyHit(head){S.body++;D.pl.body++;S.red=mx(S.red,.95);S.shake=mx(S.shake,.6);if(head||S.body>=2) die();}
  let kF=0;
  function plates(dt){// 교체: F (터치 '방탄') · 봇은 10 이하에서 — 2초 동안 사격 · 조준 · 교체 · 재장전 잠김 (재장전은 취소) → 100 · 예비 −1 · 몸 피격 0
    const k=!!G.keys.KeyF,tF=k&&!kF;kF=k;
    if(S.dead||!(S.mode==='gun'&&S.cm==='gun'||footFree())){S.pw=0;return;}// 컷신 · 전사: 끼우던 판은 취소 (예비는 그대로)
    if((S.bot?S.plate<=10:tF)&&S.pw<=0&&S.spare>0&&S.plate<100){S.pw=2;const a=AR();a&&a.cancel&&a.cancel();sfx('splash',{gain:.4,rate:2});}
    if(S.pw>0&&(S.pw-=dt)<=0){S.pw=0;S.plate=100;S.spare--;S.body=0;D.pl.sw++;sfx('click',{gain:1.4});}
 }
  function die(){
    S.dead=1;S.dT=S.t;S.pw=0;S.plate=0;D.deaths++;showDl(0);G.sfx.music('off');document.pointerLockElement&&document.exitPointerLock();
    later(1,()=>{if(S.dead&&ui.d){ui.d.style.display='grid';if(dn5(N5G())) return;const st=G.story;st&&st.dhelp&&st.dhelp('5:' + S.beat + ':' + (XS.cp&&XS.cp.beat===S.beat?XS.cp.d.k|0:0),ui.d,()=>{retry();G.canvas.requestPointerLock&&G.canvas.requestPointerLock();});}});
    if(S.bot) later(1.6,retry);
 }
  function retry(){if(!S.dead||N5G()) return;ui.d&&(ui.d.style.display='none');const b=COMBAT.includes(S.beat)?S.beat:'b1',c=XS.cp&&XS.cp.beat===b?XS.cp.d:null;N5H()&&G.coop.jump5(b,c?{cp:c}:{});go(b,c?{cp:c}:undefined);}// 그 전투의 마지막 체크포인트부터 (1.05: 전투 처음 = k 0 체크포인트와 같음)
  function battle1(dt){
    const B=S.b1;if(!B.live) return;B.t+=dt;
    const ey=gunEye(),dp=doorPt(),alive=E.filter(e=>!e.P.dead).length,cap=(CAPA[lv()]||16) + (N5H()?G.coop.capAdd(CAPA[lv()]||16):0);// 온라인: 사람 수만큼 동시 적 (E.6)
    if((B.spT-=dt)<=0&&B.n<100&&alive<cap&&!N5G()){spawn1(0);B.spT=B.n<12?.3:.5 + R()*.7;}// 온라인 손님: 나오기 · 움직임은 방장 (모습은 사진)
    for(const e of N5G()?[]:E){
      const P=e.P;if(P.dead) continue;e.t+=dt;
      if(e.st==='go'){
        const g=e.post||P.p,dx=g[0] - P.p[0],dz=g[2] - P.p[2],d=H(dx,dz);
        if(d<.4){e.st='hold';e.t=0;e.ht=8 + R()*6;continue;}
        const s=mn(d,3.3*dt),q=gcol([P.p[0] + dx/d*s,P.p[1] + .5,P.p[2] + dz/d*s],.3);q[1]=gnd(q[0],q[2],P.p[1] + .5);
        e.stk=dxz(q,P.p)<s*.3?e.stk + dt:0;P.p=q;P.yaw=atan2(dx,dz);P.pose='run';P.aim=null;
        if(e.stk>6||e.t>40){e.st='hold';e.t=0;e.ht=8 + R()*6;}
        continue;
     }
      P.aim=dp;P.look=dp;P.yaw+=wrap(yawTo(P.p,dp) - P.yaw)*mn(1,dt*4);
      if(!B.live) continue;
      if((e.lt-=dt)<=0){e.lt=.5;const v=los(eye(P),dp);if(v&&!e.los) e.re=(.4 + R()*.6)*dif('re');e.los=v;}
      if(e.rpg){rpgB(e,dt,dp);continue;}// RPG 사수 (쉬움의 기존 전투에는 없음)
      e.ht-=dt;
      if(e.los){
        e.re-=dt;e.bt-=dt;
        if(e.re<=0&&e.bt<=0){if(e.nb<=0) e.nb=3 + (R()*4|0);shot1(e,dp);e.nb--;e.bt=e.nb>0?.11:(1 + R()*1.4)*dif('rof');}
     }
      P.pose=e.los&&e.bt>0&&e.nb>0?'fire':e.cover?'crouch':'aim';
      if(e.ht<=0){e.ht=8 + R()*6;if(R()<.4){const q=freePost(e.zone,P.p);if(q&&q!==e.post){e.post=q;e.cover=q[4]===1;e.st='go';e.t=0;e.stk=0;}}}
   }
    // 대공포
    for(const s of STR()){
      if(s.type!=='aa') continue;const k=s.id,a=AA[k]||(AA[k]={cd:2 + R()*3,ft:0,tr:0,fl:0,hit:0});
      const m=aaA(k,Hh.p);if(!m){a.ft=0;continue;}
      const d=V3.dist(m,Hh.p);
      if(a.ft>0){a.ft-=dt;
        if((a.tr-=dt)<=0){a.tr=.1;const dd=nrm(V3.add(sub(Hh.p,m),[(R() - .5)*.04*d,(R() - .5)*.04*d,(R() - .5)*.04*d]));tracer(m,dd,600);sfx('r762',{pos:m,rate:.62,gain:.9});}
        if((a.fl-=dt)<=0){a.fl=.4;const r=6 + R()*8,u=nrm([R() - .5,R() - .5,R() - .5]),p=V3.add(Hh.p,V3.mul(u,r));strip(()=>{fx('flash',p,{size:.35});fx('smoke',p,{size:.5});});}
        if(a.ft<=0&&a.hit){hurt(8 + R()*4);S.shake=mx(S.shake,.3);}
        a.ft<=0&&a.gh&&aaHit5(a);// 온라인: 이 연사에 맞은 손님 (손님마다 제 헬기 문으로 굴림)
     } else if(!N5G()&&(a.cd-=dt)<=0){// 온라인 손님: 대공포 연사는 방장이 알려 줌 ('v5' — 보이기만)
        a.cd=3.5 + R()*2.5;if(d<220&&los(m,Hh.p)){a.ft=1.6;a.hit=R()<pAA();N5H()&&N5X('v5',{a:k});}
        N5H()&&aa5(a,k,m);// 온라인: 손님마다 제 헬기 문 (내 헬기가 안 보여도 · 내가 쓰러져 있어도)
     }
   }
    // 목표 · 표지
    if(S.beat==='b1') S.obj=B.kills>=100&&B.sd<NS()?OBJ.b1s:B.sd>=NS()&&B.kills<100?OBJ.b1k:OBJ.b1;
    if(B.k100>=0&&B.t - B.k100>600) for(const s of STR()) if(sAlive(s.id)){wreckS(s.id);structDown(s.id,2);D.b1.forced++;}// 강제 붕괴: 아무도 쏘지 않음 (온라인 처치 몫 없음)
    D.b1.maxP=mx(D.b1.maxP,PP.list.length);
 }
  // 적 명중 확률 (× 난이도 aim): 1번째 전투 보병 (거리 · 화질 단계마다 살아 있는 적 상한이 달라도(10/16/24) 받는 피해는 같게) · 대공포 한 연사 · 2 · 3번째 전투 (노출 · 앉기 · 이동 · 거리 — mod_fps 와 같음)
  const p1=d=>.028*cl(70/d,.5,1.5)*CAPA[0]/(CAPA[lv()]||16)*dif('aim'),pAA=()=>.35*dif('aim');
  const p2=(base,d)=>cl(base + .045*(S.ex||0),base,.24)*(me.cr>.5?.6:1)*(S.v>2.5?.65:1)*(d<7?1.3:d>22?.55:1)*dif('aim');
  const react=lo=>(lo + R()*.6)*dif('re');// 적이 문 · 플레이어를 보고(표적을 바꾸고) 첫 발까지 (× 난이도 re)
  function shot1(e,dp){// 북한군 사격: 예광탄은 문 쪽으로 (2~5 m 빗나감) · 명중은 확률
    const[o]=muz(e.P),d=V3.dist(o,dp),miss=2 + R()*3,u=nrm([R() - .5,R() - .5,R() - .5]),tp=V3.add(dp,V3.mul(u,miss)),dd=nrm(sub(tp,o));
    tracer(o,dd,420);strip(()=>fx('muzzle',o,{size:.025,dir:dd}));sfx('r762',{pos:o,gain:.5});
    if(R()<(e.xs?p1x(d):p1(d))) N5H()?hit1(3 + R()*3):hurt(3 + R()*3);// 온라인: 헬기 문의 사람 중 하나 (방장 · 손님)
 }
  function botB1(dt){
    const a=AR(),I=a.inp;
    const g=S.btg;if(g&&(g.e&&g.e.P.dead||g.s&&!sAlive(g.s.id))) S.btT=0;// 쓰러뜨린 표적은 바로 다음으로 (시신 · 잔해에 쏘지 않게)
    if((S.btT-=dt)<=0){S.btT=.25;S.btg=pickB1();}
    const q=S.btg&&tgPt(S.btg);
    if(q){const r=relAim(q);if(r){S.ry=cl(r[0] + S.bae,-TRV,TRV);S.rp=r[1];}else S.btg=null;}// bae: 시험용 조준 오차 (자석 조준 검사)
    if(S.heat>.9) S.bhold=1;if(S.heat<.35) S.bhold=0;
    I.ads=q?1:0;I.fire=q&&!S.oh&&!S.bhold?1:0;
 }
  function relAim(q){const l=nrm(hloc(sub(q,gunEye()))),ry=wrap(atan2(l[0],l[2]) - PI/2),rp=asin(cl(l[1],-1,1));return ab(ry)<=TRV&&rp>=-1.15&&rp<=.3?[ry,rp]:null;}
  const tgPt=t=>t.s?sC(t.s):t.e?(t.hd?eye(t.e.P):chest(t.e.P)):null;
  function pickB1(){
    const ey=gunEye();let b=null,bd=1e9;
    const sVis=s=>{const c=sC(s),L=V3.dist(c,ey),d=nrm(sub(c,ey)),h=hitS(ey,d,L + 1);return !!h&&h.k===s.id&&wray(ey,d,L + 1)>=h.t - .3;};// 지붕 난간 · 다른 구조물에 가리지 않음
    const ok=s=>sAlive(s.id)&&relAim(sC(s))&&V3.dist(sC(s),ey)<145&&sVis(s);
    for(const s of STR()) if(s.type==='aa'&&ok(s)){const d=V3.dist(sC(s),ey);if(d<bd){bd=d;b={s};}}
    if(b) return b;
    for(const e of E){if(e.P.dead||!e.rpg) continue;const c=chest(e.P),d=V3.dist(c,ey);if(d<bd&&d<130&&relAim(c)&&los(ey,c)){bd=d;b={e};}}// 1.06: 대공포 다음은 RPG 사수 (쉬움에는 없음)
    if(b) return b;
    for(const s of STR()) if(ok(s)){const d=V3.dist(sC(s),ey);if(d<bd){bd=d;b={s};}}
    if(b) return b;
    for(const e of E){if(e.P.dead) continue;const c=chest(e.P),d=V3.dist(c,ey);if(d>=130||d>=bd||!relAim(c)) continue;if(los(ey,c)){bd=d;b={e};} else if(los(ey,eye(e.P))){bd=d;b={e,hd:1};}}// 엄폐 뒤: 머리가 보이면 머리
    return b;
 }

  /* ── 2번째 전투: 홀 ── */
  const near=p=>{const P=PK().path;let b=0,bd=1e9;P.forEach((q,i)=>{const d=dxz(q,p);if(d<bd){bd=d;b=i;}});return b;};
  function navPath(p,g){const P=PK().path,a=near(p),b=near(g),o=[];if(a<b) for(let i=a + 1;i<=b;i++) if(P[i][2]<g[2] - .5) o.push(P[i]);o.push(g);return o;}
  // 적 길 찾기. 예전: 1.1 m 가는 중심 광선이 '보이면 곧장, 아니면 가까운 경로점' → 몸(.28)이 기둥 모서리 · 문틀에 걸리고, 보임 ↔ 안 보임 경계에서 곧장 ↔ 경로점을 오가며 제자리 뛰기 (30초까지)
  // → 몸 너비 걷기 판정(wok: 선분을 .25 m 마다 충돌) · 경로점 + 기둥 모서리 그래프의 최단 길 · 앞쪽 점이 곧장 가면 건너뜀 (뒤로는 안 감) · .5초 끼임 감지
  const NAVX=(()=>{const o=[];for(const x of [8,12.5,22.5]) for(const z of [29.5,38.5]) for(const s of [-1.2,1.2]) for(const t of [-1.2,1.2]) o.push([x + s,0,z + t]);o.push([25.6,0,29.2],[25.6,0,38.8],[25.4,0,34]);return o;})();// 홀 기둥(±.62) 네 모서리 바깥 · 계단 벽 끝 · 계단 밑
  const wok=(a,b,r=.3)=>{const n=Math.ceil(dxz(a,b)/.25)||1;for(let i=1;i<=n;i++){const x=a[0] + (b[0] - a[0])*i/n,z=a[2] + (b[2] - a[2])*i/n,q=pcol([x,pgnd(x,z),z],r);if(H(q[0] - x,q[2] - z)>.03) return false;}return true;};
  let NG=null;
  function navG(){// 길 그래프: 점 · 이웃 (12 m 안에서 몸 너비로 곧장 걸을 수 있는 점) — 이웃은 처음 쓸 때 셈 (홀 장면을 차릴 때 navPre 로 미리 — 전투 중 한 프레임에 세면 40 ms 쯤 멈칫) · 문 상태가 바뀌면 다시
    const d=pdoors()||{},k=[d.meet,d.office,d.blown,PK()===PKF].join();if(NG&&NG.k===k) return NG;
    const n=[...PK().path.slice(1,-1),...NAVX],a=[];// 회의실 안 · 집무실 문간 점은 뺌
    return NG={k,n,a,adj:i=>a[i]||(a[i]=n.map((q,j)=>j!==i&&dxz(q,n[i])<12&&wok(n[i],q)?[j,dxz(q,n[i])]:0).filter(x=>x))};
 }
  function navPre(){const g=navG();g.n.forEach((q,i)=>g.adj(i));}// 홀 장면을 차릴 때 미리 (검은 화면 · 전투 전 — 첫 적이 나올 때 멈칫하지 않게)
  function route(p,g){// p → g 경유점 (마지막 = g, 최단) · 그래프로도 못 가면 곧장
    if(wok(p,g)) return[g];
    const{n,adj}=navG(),N=n.length,pv=n.map(()=>-1),dn=[];let bd=1e9,bu=-1,ds=n.map(q=>dxz(p,q)<12&&wok(p,q)?dxz(p,q):1e9);
    if(ds.every(x=>x>=1e9)) ds=n.map(q=>wok(p,q)?dxz(p,q):1e9);
    for(;;){
      let u=-1,b=bd;for(let i=0;i<N;i++) if(!dn[i]&&ds[i]<b){b=ds[i];u=i;}if(u<0) break;dn[u]=1;
      const c=b + dxz(n[u],g);if(c<bd&&wok(n[u],g)){bd=c;bu=u;}
      for(const[j,w] of adj(u)) if(b + w<ds[j]){ds[j]=b + w;pv[j]=u;}
   }
    const o=[g];for(let u=bu;u>=0;u=pv[u]) o.unshift(n[u]);return o;
 }
  function vpost(e){// 플레이어가 보이는 곳 (표적 없이 서 있지 않게): 비어 있는 홀 자리 → 길 그래프 점 (4 m 덜 반김) · 플레이어 5 m 밖 · 가까운 곳
    const pe=[me.p[0],me.p[1] + me.eh - .1,me.p[2]],used=new Set(E2.filter(x=>x!==e&&!x.P.dead).map(x=>x.post));let b=null,bd=1e9;
    for(const q of [...POSTS2,...navG().n]){if(q===e.post||used.has(q)||dxz(q,me.p)<5) continue;const d=dxz(q,e.P.p) + (POSTS2.includes(q)?0:4);if(d<bd&&los([q[0],(q[1]||0) + 1.5,q[2]],pe)){bd=d;b=q;}}
    return b;
 }
  const goTo=(e,q)=>{e.post=q;e.st='go';e.t=0;e.rt=null;e.k0=null;e.sk=.5;e.nst=0;e.sd=0;};
  function faceE(e){// 표적 없이 설 때 볼 쪽: 플레이어 쪽에서 가장 가까운, 1.5 m 안에 벽 · 기둥이 없는 방향 (기둥 뒤 자리에서 기둥에 코를 박고 서 있지 않게)
    const p=e.P.p,y0=yawTo(p,me.p),o=[p[0],p[1] + 1.5,p[2]];e.fy=y0;
    for(const k of [0,.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6]) if(pray(o,[sin(y0 + k),0,cos(y0 + k)],1.5)>=1.5){e.fy=y0 + k;break;}
 }
  const holdE=e=>{e.st='hold';e.t=0;e.ht=5 + R()*4;e.bn=0;e.rt=null;e.nt=0;e.scan=0;faceE(e);};// scan=0: 서자마자 다시 둘러봄 (옮기기 전 표적이 남아 새 자리에서 벽 · 기둥 너머로 쏘지 않게)
  const fr2=()=>{const fw=[sin(me.yaw),cos(me.yaw)];let n=0;for(const e of E2) if(!e.P.dead&&!e.hench&&e.st==='hold'&&(e.P.p[0] - me.p[0])*fw[0] + (e.P.p[2] - me.p[2])*fw[1]>0) n++;return n;};// 플레이어 앞에서 버티는 적
  function spawn2(){
    const B=S.b2,ey=eyeMe();let sp=PK().spawns.filter(q=>dxz(q,me.p)>=8&&!los([q[0],(q[1]||0) + 1.5,q[2]],ey));if(!sp.length) return;
    const f=dif('flank',0);if(f>0&&fr2()>=2&&R()<f){const fw=[sin(me.yaw),cos(me.yaw)],Bk=PK().spawns.filter(q=>dxz(q,me.p)>=8&&(q[0] - me.p[0])*fw[0] + (q[2] - me.p[2])*fw[1]<0);if(Bk.length) sp=Bk;}// 1.06 측면 우회 (난이도 flank — 쉬움 0: 난수를 뽑기 전에 거름)
    const q=sp[(R()*sp.length)|0],P=add('nk',{p:pcol([q[0],q[1]||0,q[2]],.28),yaw:q[3]||0,gun:'ak',seed:600 + B.n*17 % 997,pose:'run'});// 기둥 · 문틀에 겹친 자리는 밖으로 밀어 냄
    const used=new Set(E2.filter(e=>!e.P.dead).map(e=>e.post)),L=POSTS2.filter(p=>!used.has(p)),e={P,hp:Math.round(100*dif('hp')),re:.5,bt:0,nb:0,bn:0,tg:null,scan:0,ht:5 + R()*4,nt:0};
    goTo(e,L.length?L[(R()*L.length)|0]:POSTS2[0]);E2.push(e);B.n++;
 }
  function dmgE2(e,d,byMe){
    if(e.P.dead) return 0;e.hp-=d;
    if(e.hp>0) return 0;
    const P=e.P;P.dead=true;P.pose='dead';P.aim=null;e.thr=0;e.dK=S.t;if(e.sb>0){e.sb=0;XS.supN=mx(0,XS.supN - 1);}N5H()&&kd5(e,byMe?1:0);// 1.12 dK = 쓰러진 시각 (시신 한도는 오래된 시신부터)
    if(e.hench){if(byMe){S.b3.kills++;D.b3.kills=S.b3.kills;}return 1;}
    S.b2.kills++;D.b2.kills=S.b2.kills;if(!byMe){S.b2.ally++;D.b2.ally=S.b2.ally;}
    if(R()<dif('drop',.35)){const a=AR(),lt=dif('loot'),it=a&&a.drops&&a.drops.add('akm',[P.p[0],pgnd(P.p[0],P.p[2]),P.p[2]],P.yaw,Math.round((8 + R()*22|0)*lt),Math.round((R()*30|0)*lt));N5H()&&it&&lb5(it);}// AKM 떨굼 확률 · 탄 = 난이도 drop · loot · 온라인 방장: 모두에게 같은 총 ('l5')
    const dead=E2.filter(x=>x.P.dead&&!x.hench).sort((a,b)=>(a.dK??-1) - (b.dK??-1)),cap=CORP2[lv()]||10;// 쓰러진 차례로 (나온 차례면 일찍 나와 늦게 쓰러진 적 — 방금 수갑 찬 무릎 모습 — 이 바로 사라짐)
    while (dead.length>cap){const o=dead.shift();PP.remove(o.P);E2.splice(E2.indexOf(o),1);}
    return 1;
 }
  const vis=e=>e.P.vis!==false&&!e.P.dead;
  function battle2(dt){
    const B=S.b2,live=S.beat==='b2'&&S.mode==='foot'&&B.n<25;
    if(dif('nade',0)>0&&S.beat==='b2'&&S.mode==='foot'&&G.hazard&&G.hazard.camper) G.hazard.camper(me.p);// 1.06 수류탄 조건: 머문 시간 기록
    if(live&&!N5G()&&(B.spT-=dt)<=0&&E2.filter(e=>!e.P.dead&&!e.hench).length<(dif('capb',CAPB)[lv()]||5) + (N5H()?G.coop.capAdd(dif('capb',CAPB)[lv()]||5):0)){spawn2();B.spT=(1.2 + R()*1.2)*(1 - .15*dif('press',0));}// 동시 적 · 나오는 간격: 난이도 capb · press (온라인: 사람 수만큼 더 · 손님은 방장 사진)
    let seen=0;
    for(const e of N5G()?[]:E2){
      const P=e.P;if(P.dead) continue;
      if(e.hench){if(S.beat==='b3'&&S.mode==='foot') seen|=hench(e,dt);continue;}
      e.t+=dt;
      if(e.st==='go'){
        const g=e.post;
        if(dxz(P.p,g)<.35||e.t>30){holdE(e);continue;}
        if(!e.rt){e.rt=route(P.p,g);e.lk=.25;}
        const L=e.rt;
        if((e.lk-=dt)<=0){e.lk=.25;for(let j=L.length - 1;j>0;j--) if(wok(P.p,L[j])){L.splice(0,j);break;}}// 앞쪽 점까지 몸 너비로 곧장 가면 그 사이 점은 건너뜀
        if(L.length>1&&dxz(P.p,L[0])<.4) L.shift();
        // 끼임 (.5초에 .5 m 도 못 감 — 벽에 대고 뛰거나 제자리에서 오감): 1번 → 길 다시 · 2번 → 옆으로 .4초 비킨 뒤 길 다시 · 3번 → 플레이어가 보이는 다른 곳으로
        if((e.sk-=dt)<=0){
          e.sk=.5;
          if(e.k0&&dxz(P.p,e.k0)<.5){
            const n=++e.nst;e.rt=null;
            if(n===2){const w=L[0],sg=R()<.5?-1:1;e.sv=[-(w[2] - P.p[2])*sg,(w[0] - P.p[0])*sg];e.sd=.4;}
            if(n>=3){const q=vpost(e);if(q) goTo(e,q);else{holdE(e);continue;}}
         } else e.nst=0;
          e.k0=P.p.slice();
       }
        const w=e.rt?e.rt[0]:L[0],sd=e.sd>0;if(sd) e.sd-=dt;
        const dx=sd?e.sv[0]:w[0] - P.p[0],dz=sd?e.sv[1]:w[2] - P.p[2],d=H(dx,dz)||1e-6;
        const s=sd?3*dt:mn(d,3*dt),q=pcol([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.28);P.p=q;P.yaw+=wrap(atan2(dx,dz) - P.yaw)*mn(1,dt*8);P.pose='run';P.aim=null;
        continue;
     }
      if(e.thr>0){xThrow(e,dt);continue;}// 1.06 수류탄 던지는 중 (난이도 nade)
      const ey=eye(P);
      if((e.scan-=dt)<=0){
        e.scan=.3 + R()*.2;const pe=[me.p[0],me.p[1] + me.eh - .1,me.p[2]],o=[];
        const v=!S.dead&&los(ey,pe);if(v) o.push({pl:1,p:pe});
        if(N5H()) vis5(e,ey,v,pe);else {if(v){e.seen=S.t;e.sup=0;} else if(e.vis){e.lost=S.t;e.lkp=pe.slice();}e.vis=v;}// 1.06: 본 · 놓친 시각 (수류탄 · 제압 사격 조건 — 난수 없음) · 온라인: 서 있는 모든 사람 (vis5)
        for(const a of AL){const c=chest(a.P);if(V3.dist(c,ey)<40&&los(ey,c)) o.push({a,p:c});}
        N5H()&&addM(o,ey);// 온라인: 보이는 손님도 표적 (가까운 사람 먼저)
        const pk=o.length?o[0].pl&&R()<.6?o[0]:o[(R()*o.length)|0]:null;
        if(pk&&(!e.tg||!!e.tg.pl!==!!pk.pl||e.tg.a!==pk.a||e.tg.pid!==pk.pid)) e.re=react(.5);e.tg=pk;
        if(!pk) faceE(e);
     }
      if(dif('nade',0)>0&&!e.nd&&!e.vis&&S.beat==='b2'&&G.hazard&&G.hazard.nadeOK&&G.hazard.nadeOK()&&S.t - (e.lost??-99)>=XT.nade.lost&&S.t - (e.seen??-99)<=XT.nade.seen){// 1.06 수류탄 (쉬움 0 — 아무것도 안 뽑음)
        const q=N5H()?nt5(e):null,d=dxz(P.p,q?q.p:me.p);if(nk5(q)&&d>=XT.nade.r[0]&&d<=XT.nade.r[1]&&(q?camp5(q):G.hazard.camper(me.p))>=XT.nade.camp){e.nd=1;q&&(e.ng=q.pid);e.thr=XT.nade.wind*dif('re');P.pose='throw';P.aim=null;continue;}// 온라인: 마지막에 본 손님에게 (그 손님의 거리 · 머문 시간)
      }
      const tg=e.tg;
      if(tg){
        if(tg.pl===2) tgM(tg);else if(tg.pl){tg.p=[me.p[0],me.p[1] + me.eh - .1,me.p[2]];seen=1;}// 2 = 온라인 손님
        P.aim=tg.p;P.look=tg.p;P.yaw+=wrap(yawTo(P.p,tg.p) - P.yaw)*mn(1,dt*6);
        e.re-=dt;e.bt-=dt;
        if(e.re<=0&&e.bt<=0){if(e.nb<=0) e.nb=3 + (R()*3|0);shot2(e,tg,.035,6,5);e.nb--;e.bt=e.nb>0?.1:(e.bn++,(.8 + R())*dif('rof'));}
     } else if(!(dif('sup',0)>0&&S.beat==='b2'&&xSup(e,dt))){P.aim=null;if(e.fy!=null) P.yaw+=wrap(e.fy - P.yaw)*mn(1,dt*3);}// 1.06 제압 사격 (난이도 sup — 쉬움 0) · 표적이 없으면 싸움 쪽을 봄 (벽 · 기둥에 코를 박고 서 있지 않게)
      P.pose=tg&&e.bt>0&&e.nb>0||e.sb>0?'fire':'aim';
      e.ht-=dt;e.nt=tg?0:e.nt + dt;
      if(e.nt>dif('rep',2.5)&&!S.dead){const q=vpost(e);if(q){goTo(e,q);e.ht=5 + R()*4;e.bn=0;continue;}e.nt=1.5;}// 2.5초 동안 아무도 안 보이면 → 플레이어가 보이는 곳으로 (없으면 1초 뒤 다시)
      if(e.ht<=0||e.bn>=3){const used=new Set(E2.filter(x=>!x.P.dead).map(x=>x.post)),L=POSTS2.filter(p=>!used.has(p));if(L.length) goTo(e,L[(R()*L.length)|0]);e.ht=5 + R()*4;e.bn=0;}
   }
    S.ex=seen?mn(5,(S.ex||0) + dt):0;
    // 아군: 보이는 적에게 3발 점사 (죽지 않음)
    for(const a of AL){
      const P=a.P;if(P.wp) continue;
      if((a.scan-=dt)<=0){a.scan=.5;const ey=eye(P);let b=null,bd=30;for(const e of E2){if(!vis(e)||e.hench) continue;const c=chest(e.P),d=V3.dist(c,ey);if(d<bd&&los(ey,c)){bd=d;b=e;}}a.tg=b;}
      const e=a.tg&&!a.tg.P.dead?a.tg:null;
      if(!e){P.aim=null;P.pose=a.post[3]?'crouch':'aim';continue;}
      const c=chest(e.P);P.aim=c;P.look=c;P.yaw+=wrap(yawTo(P.p,c) - P.yaw)*mn(1,dt*6);
      if((a.cd-=dt)<=0){
        const[o]=muz(P),hit=R()<.1,tp=hit?c:V3.add(c,[(R() - .5)*1.2,(R() - .4)*.8,(R() - .5)*1.2]),d=nrm(sub(tp,o));
        tracer(o,d,340);strip(()=>fx('muzzle',o,{size:.025,dir:d}));G.addLight(o,[1,.75,.4],1.6,4,.05);sfx('r556',{pos:o,gain:.55});P.pose='fire';
        a.bn++;a.cd=a.bn % 3?.12:1.2 + R()*.8;
        if(a.bn % 3===0&&S.b2.ally<dif('ally',10)&&R()<.12&&S.beat==='b2'&&!N5G()){fx('hit',c,{size:.1});dmgE2(e,999,0);}// 온라인 손님: 동료의 처치도 방장이
     }
   }
 }
  function shot2(e,tg,base,dmg0,dmgR){// 적 사격 (mod_fps shotE): 노출이 길수록 정확
    const[o]=muz(e.P),d=V3.dist(o,tg.p);let hit=0;
    if(tg.pl===2) hit=shotR(e,tg,d,base,dmg0,dmgR,1);// 온라인 손님을 쏨
    else if(tg.pl){const acc=p2(base,d);hit=R()<acc;if(hit) hurt(dmg0 + R()*dmgR);}
    else if(R()<.12){tg.a.P.pose='hit';hit=1;}
    const miss=hit?.05:.35 + d*.03,tp=[tg.p[0] + (R() - .5)*miss*2,tg.p[1] + (R() - .6)*miss,tg.p[2] + (R() - .5)*miss*2],dd=nrm(sub(tp,o));
    tracer(o,dd,320);strip(()=>fx('muzzle',o,{size:.025,dir:dd}));G.addLight(o,[1,.7,.35],2.2,4,.05);sfx('r762',{pos:o,gain:.7});
    if(!hit){const t=pray(o,dd,60);if(t<60) fx('hit',V3.add(o,V3.mul(dd,t)),{size:.12});}
 }
  function hench(e,dt){// 3번째 전투: 집무실 안의 두 부하 (폭발 4.4초 뒤부터, 보일 때만 쏨)
    const P=e.P,pe=[me.p[0],me.p[1] + me.eh - .1,me.p[2]];
    if((e.scan-=dt)<=0){e.scan=.3;const v=!S.dead&&los(eye(P),pe),t0=e.tg;if(v&&!e.tg) e.re=react(.5);e.tg=v?{pl:1,p:pe}:null;
      if(!v&&N5H()){const o=[];addM(o,eye(P));if(o.length){t0||(e.re=react(.5));e.tg=o[0];}}}// 온라인: 내가 안 보이면 가장 가까운 보이는 손님
    if(!e.tg) return 0;const tp=e.tg.pl===2?tgM(e.tg):pe;e.tg.p=tp;P.aim=tp;P.look=tp;P.yaw+=wrap(yawTo(P.p,tp) - P.yaw)*mn(1,dt*6);
    const sn=e.tg.pl===2?0:1;// 온라인: 손님을 노리면 내 노출(seen)에는 안 셈
    if(S.t<S.blast + 4.4) return sn;
    e.re-=dt;e.bt-=dt;
    if(e.re<=0&&e.bt<=0&&P.gun!=='rpg7'){if(e.nb<=0) e.nb=3 + (R()*3|0);shot2(e,e.tg,.06,8,4);e.nb--;e.bt=e.nb>0?.1:1 + R()*.8;}
    P.pose=e.bt>0&&e.nb>0?'fire':P===W.hb?'crouch':'aim';
    return sn;
 }
  const ammo=a=>{let n=0;const c={};for(const q of a.inv.slot) if(q){n+=a.inv.mag[q]|0;const k=a.W[q].cal;if(!c[k]){c[k]=1;n+=a.inv.pool[k]|0;}}return n;};
  function botDrop(){const a=AR();if(!a||!a.drops||ammo(a)>=40) return null;return a.drops.list.slice().sort((x,y)=>dxz(x.p,me.p) - dxz(y.p,me.p)).find(it=>wok(me.p,it.p))||null;}// 곧장 걸어갈 수 있는 가장 가까운 바닥 총 (봇은 길 찾기가 없음 — 벽 너머 총으로 가다 집무실 복도 벽기둥에 끼어 3번째 전투를 못 끝낸 적 있음)
  function botFoot(dt){// 봇: 가장 가까운 보이는 적 가슴 · 짧은 연사 · 빈 탄창 재장전 · 둘 다 비면 2번 · 탄약이 모자라면 바닥 총을 E 로 줍기
    const a=AR(),I=a.inp,ey=eyeMe();let b=null,bd=60;
    for(const L of [E2,EX]) for(const e of L){if(!vis(e)) continue;const c=chest(e.P),d=V3.dist(c,ey);if(d<bd&&los(ey,c)){bd=d;b=e;}}
    if(b){const c=chest(b.P),[y,p]=yp(ey,c);me.yaw=y + (R() - .5)*.01;me.pit=p + (R() - .5)*.01;I.fire=S.t % .55<.3?1:0;I.ads=bd>14?1:0;}
    else {const it=botDrop();if(it){const[y,p]=yp(ey,it.p);me.yaw=y;me.pit=p;}}
    if(a.drops&&a.drops.near&&ammo(a)<40) I.use=G.frame % 2;
    const id=a.cur,m=a.mag,pl=a.pool;
    if(id&&m===0){if(pl>0) I.rl=1;else {I.fire=0;const s=a.inv.slot,n=s.findIndex((q,i)=>q&&q!==id&&(a.inv.mag[q]|0) + (a.inv.pool[a.W[q].cal]|0)>0);if(n>=0) I.slot=n + 1;}}
 }

  /* ── 1.06 확장 구간 (CONTRACT v9 · 대사 없음 — 대본 배열 · 목소리 · 자막은 그대로) ──
     대본이 XQ 자리(SC 번호)에 오면 run() 이 그 줄 앞에서 기다리고 이 구간을 돌림 → 관문을 넘으면 그 줄부터 대본 그대로
     b1b 1번째 전투 뒤 증원군 (헬기 문 M134 그대로 · 20 × 3 · 웨이브마다 RPG 사수 2 — 로켓은 G.hazard, 헬기 문을 앞질러 겨눔)
     rooftop 착지 뒤 옥상 확보 (계단실 · 난간 사다리에서 12/14/14 · 헬기는 떠남 · 동료는 쌓기 자리 · 고혁명은 폭약 자리에 무릎)
     sweep 2번째 전투 뒤 회의실 수색 (c1 복도 10 → 회의실 10 → c1 문으로 역습 10 · 끝나면 .6초 암전 사이 일행이 회의실에 — 고혁명의 말이 바로 이어짐)
     c2 고혁명의 말 뒤 홀 증원 6 → 집무실 복도 12 (끝나면 '!toDoor' · '?atDoor' 그대로)
     적 AI 는 2번째 전투(battle2)와 같은 틀(길 그래프 · 끼임 · 노출 · 안 보이면 옮기기)이지만 따로 돈다 — battle2 · battle1 의 난수 순서 · 명중률은 그대로,
     새 구간만 동시 적 수로 명중률을 정규화 (cap[0]/cap[lv]) · 처치 수 관문은 G.story.straggle · 웨이브마다 G.arms.topUp · 난이도 flank/nade/sup 은 쉬움 0 */
  const PH5=12.5;
  const XT={// ── 조절 표 (확장 구간 · 한 곳 — 놀이 시험 뒤 여기만 고침) ──
    b1b:{waves:[20,20,20],rpg:[5,13],cap:[6,9,12],gap:[.35,.55],hp:60,tel:1.2,rcd:[7,5],rdmg:[18,8],lead:.9,err:2.5,speed:45,relo:5},// 웨이브 · 웨이브 안 RPG 사수 순번 · 동시 적(LOW·MED·HIGH) · 나오는 간격 · 체력(M134 몸 한 발) · 겨눔 초(×re) · 다음 로켓까지 · 피해 18–26(×dmg) · 앞질러 겨눔 · 오차 m · 로켓 m/s · 문이 안 보이면 몇 초 뒤 옮김
    rooftop:{waves:[12,14,14],pre:[3,2,2],cap:[4,6,8],corp:[6,8,10],open:1},// 웨이브 · 웨이브 처음에 미리 세운 적 · 동시 적 (+ press, MEDIUM 이상) · 시신 상한 · open: 탁 트인 지붕 — 보이는 사다리 · 계단실에서도 나옴
    sweep:{waves:[10,10,10],pre:[4,4,0],cap:[5,6,8],corp:[6,8,10]},// pre: 웨이브 처음에 미리 세워 둔 적
    c2:{waves:[6,12],cap:[5,6,8],corp:[6,8,10]},
    hp:100,acc:.035,dmg:[6,5],gap:[1.2,1.2],wave:2.5,near:8,force:4,hold:[5,4],rep:2.5,// 보병 체력(×hp) · 명중 기본(노출 · 앉기 · 거리 — battle2 와 같은 식) · 한 발 피해 · 나오는 간격 · 웨이브 사이 쉼 · 나오는 곳 최소 거리 · 안 보이는 곳이 없으면 몇 초 뒤 아무 데서나 · 한 자리 버티기 · 안 보이면 옮기기(rep)
    nade:{camp:5,lost:2,seen:8,r:[6,22],short:1.2,wind:.6},sup:{lost:3,n:[3,3]},// 수류탄: 플레이어가 머문 초 · 시야를 잃은 지 · 본 지 · 거리 · 덜 던짐 m · 던지는 자세(×re) | 제압 사격: 놓친 지 · 발 수
    ally:{k:.3,r:30,fol:7,ft:1.5,hit:.12},fade:.6,cpB1:50,rpgB1:[15,85]};// 동료: 처치 상한(전체 × k × ally/10) · 사거리 · 따라가기 거리 · 다시 볼 초 · 3발마다 처치 확률 | 회의실 암전 초 | 1번째 전투 체크포인트 처치 수 | 1번째 전투 RPG 사수 순번 범위
  const XO={b1b:'▸ 증원군을 막아라',rooftop:'▸ 옥상을 확보하라',sweep:'▸ 회의실을 수색하라',c2:'▸ 집무실 복도를 돌파하라'};
  const MD_IN=[0,0,9.3],MD_OUT=[0,0,12.9],MEETK=[-3.4,0,7.4],MEETM=[0,0,10.4],C2K=[19,0,50.2],C2Z=49;// 회의실 문 안 · 밖 · 봇 목표 · 표지 | 복도 표지 · 관문 z
  // 구간 자리: w[웨이브] = {sp 나오는 곳 [x,y,z,yaw], pre 미리 세울 곳, po 버티는 곳 [x,y,z,앉음]} · po 기본 · bk 플레이어 등 뒤 (난이도 flank 일 때만)
  const C1D=[[-9,0,12,0],[9,0,12,0],[18,0,12,0],[-11.5,0,13.7,PI/2],[25.5,0,13.7,-PI/2]];// c1 옆문 (복도 안쪽)
  const C1P=[[-11,0,13.7,1],[-4,0,13.7,1],[4,0,13.7,1],[12,0,13.7,1],[21,0,13.7,1],[-9,0,12.7,0],[9,0,12.7,0],[-7,0,15.2,0],[7,0,15.2,0],[0,0,15.3,1],[19,0,15,0],[23.5,0,12.4,0]];
  const MTP=[[-2,0,-9,1],[2,0,-9,1],[-4.4,0,-10,1],[4.4,0,-10,1],[-5.6,0,-4,0],[5.6,0,-4,0],[-5.6,0,3,1],[5.6,0,3,1],[-3.4,0,-6.4,0],[3.4,0,-6.4,0]];
  const RFP=[[28,PH5,1.2,1],[24.6,PH5,4,0],[0,PH5,10,0],[10,PH5,8,1],[20,PH5,10,0],[-8,PH5,16,1],[30,PH5,14,0],[-14.2,PH5,24,0],[36.2,PH5,26,0],[-6,PH5,2,0],[34,PH5,6,1],
    [-14.6,PH5,-14,1],[-4,PH5,-14,1],[26,PH5,-14,1],[36.6,PH5,-14,1],[-6,PH5,-6,0],[28,PH5,-6,0],[-14.9,PH5,1,1],[36.9,PH5,1,1],[-14.9,PH5,14,1],[36.9,PH5,16,1],
    [-2.4,PH5,50.4,0],[32.4,PH5,60.4,0],[-12,PH5,56,0],[35,PH5,46,1],[8,PH5,44,0]];
  const RFS=[[26.1,PH5,4,-PI/2],[-14.9,PH5,1,PI/2],[36.9,PH5,1,-PI/2],[-14.9,PH5,14,PI/2],[36.9,PH5,16,-PI/2]];
  const XC={
    rooftop:{po:RFP,bk:[[-14.9,PH5,46,PI/2],[36.9,PH5,42,-PI/2],[-14.9,PH5,68,PI/2],[36.9,PH5,70,-PI/2]],w:[0,1,2].map(()=>({sp:RFS,pre:RFP.slice(0,7)}))},
    sweep:{po:C1P,bk:[[16.9,0,21,-PI/2],[4.8,0,30,PI/2]],
      w:[{sp:C1D,pre:C1P.slice(0,5),po:C1P},
        {sp:[[-6.1,0,-8.6,PI/2],[6.1,0,-8.6,-PI/2],[-6.1,0,8.2,PI/2],[6.1,0,8.2,-PI/2]],pre:MTP.slice(0,4),po:[...MTP,[-4,0,9.2,1],[4,0,9.2,1]]},
        {sp:[...C1D,[16.9,0,21,-PI/2]],po:[[-2.6,0,13.2,0],[2.6,0,13.2,0],[-6,0,14.6,1],[6,0,14.6,1],[-10,0,13,0],[10,0,13,0],[-4,0,9.2,1],[4,0,9.2,1],[-11,0,13.7,1],[12,0,13.7,1]]}]},
    c2:{po:POSTS2,bk:[[16.9,0,21,-PI/2],[25.2,0,13.7,-PI/2]],
      w:[{sp:[[33,4.2,34,-PI/2],[4.8,0,30,PI/2],[4.8,0,38,PI/2]],po:POSTS2},
        {sp:[[17.7,0,49,PI/2],[20.3,0,55,-PI/2],[19,0,59.3,PI]],po:[[17.7,0,48,1],[20.3,0,48,1],[17.7,0,53.4,0],[20.3,0,53.4,1],[17.7,0,58,1],[20.3,0,58,0],[19,0,59.2,0],[19,0,45.6,1],[11.7,0,42.8],[23.3,0,42.8],[19,0,45.5]]}]}};
  const EX=[],AX=[];// 확장 구간의 적 · 동료 (2번째 전투의 E2 · AL 과 따로)
  const XS={on:0,name:'',xi:0,w:-1,wn:0,n:0,k:0,ak:0,kt:0,wt:-1,spT:0,sg:{},t:0,ex:0,fin:0,ft:0,fp:0,wait:0,supN:0,mk:null,brt:null,brT:0,cp:null,keep:''};
  const xTot=n=>XT[n].waves.reduce((a,b)=>a + b,0);
  const inMeet=p=>p[0]> -6.5&&p[0]<6.5&&p[2]> -11&&p[2]<10.9;
  const xcol=(p,r=.3)=>{const q=gcol(p,r);if((p[1]||0)>=6&&!GR()){const k=kf('palace');q[0]=cl(q[0],k.x0 + .6 + r,k.x1 - .6 - r);q[2]=cl(q[2],k.z0 + .6 + r,k.z1 - .6 - r);q[1]=k.roof;}return q;};// 옥상: 외부 모듈이 없을 때(대체 판정)도 지붕 가장자리에서 멈춤
  const mcol=(p,r=.3)=>S.scene==='in'?pcol(p,r):S.scene==='out'?xcol(p,r):rcol(p,r);
  const rpgIdx=(nr,i)=>{const[a,b]=XT.rpgB1;for(let k=0;k<nr;k++) if(i===Math.round(nr>1?a + k*(b - a)/(nr - 1):(a + b)/2)) return true;return false;};
  const HZE={ray:(o,d,m)=>sray(o,d,m),ground:(x,z)=>S.scene==='in'?pgnd(x,z):sgnd(x,z,me.p[1] + .5),chest:()=>[me.p[0],me.p[1] + me.eh - .35,me.p[2]],// 적 폭발물 → 걸어 다니는 플레이어
    hit:b=>{if(b.near) hurt(0,1);else if(b.plate>0) hurt(b.plate);},live:()=>!!(S.on&&!S.dead&&S.beat!=='end'&&(S.mode==='foot'||S.mode==='gun'))};// 즉사권 안 = 방탄판 0 + 몸 1발 (자기 로켓과 같은 규칙) · 밖 = 방탄판 피해 (×dmg 는 hurt 가)
  const HZD={ray:(o,d,m)=>wray(o,d,m),ground:(x,z)=>gnd(x,z),chest:()=>doorPt(),hit:()=>{hurt(XT.b1b.rdmg[0] + R()*XT.b1b.rdmg[1]);},live:()=>!!(S.on&&!S.dead&&S.mode==='gun')};// 적 RPG → 헬기 문 사수
  function hzDodge(){const h=G.hazard;if(!h||!h.list) return null;for(const q of h.list()) if(q.t!=null&&q.t<2&&dxz(q.p,me.p)<6){const v=sub(me.p,q.p),l=H(v[0],v[2])||1;return[me.p[0] + v[0]/l*5,me.p[1],me.p[2] + v[2]/l*5];}return null;}
  function xReset(b){// go: 확장 구간 상태 비움 · 다음에 붙잡을 자리 = 이 장면 뒤(포함)의 첫 확장 장면
    XS.on=0;XS.name='';XS.mk=null;XS.fin=0;XS.supN=0;EX.length=0;AX.length=0;
    const i=XQ.findIndex(q=>BEATS.indexOf(q.name)>=BEATS.indexOf(b));XS.xi=i<0?XQ.length:i;
  }
  function xClear(){for(const e of EX) PP.remove(e.P);EX.length=0;}
  function xCp(b,d,k=0){// 체크포인트: 다시 하기(메모리) + 캠페인이면 저장소 (G.story.cp) · 새 자리일 때만 알림
    if(XS.keep&&XS.keep===b){XS.keep='';return;}// 이어하기 · 다시 하기가 이 장면의 뒤쪽 체크포인트(k>0)에서 시작 → 장면 처음(act)의 k 0 으로 덮지 않음
    const a=AR(),dd=Object.assign({k},d||{},{kit:a&&a.bound&&a.snap?a.snap():null}),nw=!(XS.cp&&XS.cp.beat===b&&(XS.cp.d.k|0)===k);
    XS.cp={beat:b,d:JSON.parse(JSON.stringify(dd))};
    const st=G.story;let w=false;try {w=!!(st&&st.cp&&st.cp(5,b,dd));} catch (e){G.err('[story5] cp ' + e);}
    w&&nw&&st.cpToast&&st.cpToast();
  }
  function cpUse(b,cp){// 기존 전투 장면의 체크포인트 (확장 장면은 xGo)
    if(b==='b1'&&(cp.k|0)>0&&EXT()){// 1번째 전투 처치 50: 그때 부서진 구조물 · 처치 수 · 나온 수 (미리 세운 8명은 치움)
      for(const e of E) PP.remove(e.P);E.length=0;S.b1.sd=0;
      for(const id of Array.isArray(cp.wrecked)?cp.wrecked:[]) if(typeof id==='string'&&sOf(id)&&sAlive(id)){wreckS(id);S.b1.sd++;}
      const k=cl(cp.kills|0,0,99);S.b1.kills=k;S.b1.n=k;D.b1.kills=k;D.b1.sd=S.b1.sd;XS.keep='b1';XS.cp={beat:'b1',d:JSON.parse(JSON.stringify(cp))};
    }
    if(b==='b3'&&cp.kit&&EXT()){const a=AR();a&&a.restore&&a.restore(cp.kit,{floor:true});}
  }
  function roofStage(){// 옥상 (장면 점프 · 다시 하기 · 이어하기): 헬기는 지붕 위 · 동료는 쌓기 자리 · 플레이어는 착지 자리
    const k=kf('heli'),rf=kf('roof');kitOff();J.length=0;
    Hh.p=k.roofHover.slice();Hh.yaw=PI;Hh.pitch=Hh.roll=0;Hh.v=[0,0,0];fly('roof');S.HM=M4.trs(Hh.p,Hh.yaw,0,0,1);
    ['col','park','lee','shin','ko'].forEach((q,i)=>{const P=W[q];if(!P) return;unride(P);Object.assign(P,{p:rf.stack[i + 1].slice(),yaw:PI,pose:'crouch',wp:null,dp:null,tgt:null,aim:null,look:null,lk:null,face:null,vis:true,free:0,gun:q==='ko'?'ak':'rifle'});});
    me.p=rf.land[0].slice();me.yaw=PI;me.pit=-.05;S.cm='fp';PP.fp.on=1;S.landed=1;S.auto=null;S.fix=null;S.fixF=0;loop('wind',1,{gain:.5,rate:.7});
  }
  function xGo(b,cp){// 장면 점프 · 다시 하기 · 이어하기로 확장 구간에 바로 (go 가 바탕 장면을 차린 뒤) — 무기는 체크포인트 그대로 (시작 탄약 아래면 채움) · 바닥 총은 다시 뿌림
    cp=cp||{};
    if(b==='b1b'){for(const e of E) PP.remove(e.P);E.length=0;for(const s of STR()) wreckS(s.id);Object.assign(S.b1,{kills:100,n:100,sd:NS(),live:1,t:0});S.mode='gun';S.cm='gun';PP.fp.on=1;loop('siren',1,{gain:.12});}
    if(b==='rooftop'){roofStage();arms('foot');}
    if(b==='sweep'||b==='c2'){
      const d=pdoors();d&&(d.meet=1);S.holeL=0;S.b2.kills=25;S.b2.n=25;S.walk=1;S.cm='fp';PP.fp.on=1;
      if(b==='c2'){me.p=pcol([0,0,8.8],.3);me.yaw=0;me.pit=0;meetPose(1);}
      S.hs=cp.hs&&Number.isFinite(+cp.hs.n)?{n:cl(cp.hs.n|0,0,1),cap:1}:{n:0,cap:1};drops5();
    }
    if(cp.kit&&b!=='b1b'){const a=AR();a&&a.restore&&a.restore(cp.kit,{floor:true});}
    xStart(b);
  }
  function meetPose(keep){// 수색 끝 (암전 사이) · 복도 구간 점프: 일행을 회의실 문 안쪽에 — 고혁명은 플레이어 앞
    const P0={col:[-2,0,7.6],park:[2,0,7.6],lee:[-4,0,6.6],shin:[4,0,6.6],ko:[0,0,7.1]};
    if(!keep){me.p=pcol([0,0,9.2],.3);me.yaw=PI;me.pit=-.05;}
    for(const q in P0){const P=W[q];if(!P||P.dead) continue;const p=pcol(P0[q].slice(),.3);Object.assign(P,{p,wp:null,dp:null,tgt:null,aim:null,face:null,pose:'stand',yaw:yawTo(p,me.p),look:null,lk:null});}
  }
  function xStart(n){// 확장 구간 시작 (대본 붙잡음 · go)
    const i=XQ.findIndex(q=>q.name===n);
    Object.assign(XS,{on:1,name:n,xi:i,w:-1,wn:0,n:0,k:0,ak:0,kt:S.t,wt:-1,spT:0,sg:{},t:0,ex:0,fin:0,ft:0,fp:0,wait:0,supN:0,mk:null,brt:null,brT:0});
    EX.length=0;AX.length=0;
    S.beat=n;D.beats.push(n);D.x[n]={kills:0,ally:0,forced:0,maxP:0,t:0,w:0};S.spk=null;S.fix=null;S.fixF=0;showDl(0);
    if(G.hazard) try {G.hazard.clear();G.hazard.owner('s5');} catch (e){}
    S.obj=XO[n];G.sfx.music('combat');
    if(n==='b1b'){fresh(1);S.hcd=0;}
    else {
      fresh();S.mode='foot';S.walk=1;S.cm='fp';PP.fp.on=1;S.auto=null;S.kd=null;
      if(S.ad!=='foot') arms('foot');
      if(n==='rooftop'){
        if(Hh.m!=='leave') fly('leave');// 헬기는 착지가 끝나면 바로 떠남 (전투 내내 지붕 위에 떠 있지 않게) — '!plant' 는 이미 떠났으면 그대로
        hint('foot');const rf=kf('roof'),b=rf.bomb;
        ['col','park','lee','shin'].forEach((q,j)=>{const P=W[q];P&&!P.dead&&AX.push({P,post:rf.stack[j + 1],cd:.5 + R(),bn:0,tg:null,scan:0,fol:0,ft:0,i:j});});
        const K=W.ko;K&&walk(K,[[b[0],b[1],b[2] + .6]],1.6,Q=>{Q.pose='kneel';Q.yaw=PI;});
      } else {
        const d=pdoors();d&&(d.meet=1);AL.length=0;navPre();S.holeL=0;// 회의실 문 열림 (이 이야기 동안만 — scene('in') · palaceOff 가 닫음)
        ['col','park','lee','shin','ko'].forEach((q,j)=>{const P=W[q];if(!P||P.dead) return;P.tgt=null;P.aim=null;AX.push({P,post:null,cd:.5 + R(),bn:0,tg:null,scan:0,fol:1,ft:.2 + j*.3,i:j});});
      }
    }
    xCp(n,S.scene==='in'?{hs:{n:S.hs.n,cap:S.hs.cap}}:{});
  }
  function xEnd(){
    const n=XS.name,x=D.x[n];x&&(x.t=+XS.t.toFixed(1));
    XS.on=0;XS.xi++;XS.mk=null;S.obj='';AX.length=0;if(G.hazard) G.hazard.clear();
    if(n==='rooftop'){S.mode='';S.walk=0;arms('cut');G.sfx.music('calm');}// 1.05 와 같은 상태로 '!plant' (컷신 — 무기 조작 없음)
    if(n==='sweep'||n==='c2') G.sfx.music('calm');
  }
  function xGate(){// 관문: 모두 처치 (+ 회의실 안 · 복도 z) → 회의실은 .6초 암전 사이 일행 배치
    const n=XS.name;
    if(!XS.fin){
      if(XS.k<xTot(n)) return false;
      if(n==='sweep'&&!inMeet(me.p)||n==='c2'&&!(me.p[2]>C2Z)) return false;
      XS.fin=1;XS.ft=S.t;if(n==='sweep'){S.bkT=1;S.bkR=2/XT.fade;}
    }
    if(n==='sweep'){
      if(S.t<XS.ft + XT.fade/2) return false;
      if(!XS.fp){XS.fp=1;meetPose(0);S.bkT=0;S.bkR=2/XT.fade;}
      if(S.t<XS.ft + XT.fade) return false;
    }
    xEnd();return true;
  }
  function xHold(){// run() 의 대본 줄 앞: 확장 구간이면 관문까지 대본을 붙잡음 · 대본이 XQ 자리에 오면 시작 (?ext=0 → 아무것도 안 함)
    if(XS.on){if(S.t>S.lineEnd + .3) showDl(0);return !xGate();}
    if(!EXT()||XS.xi<0||XS.xi>=XQ.length) return false;
    const q=XQ[XS.xi];if(S.i!==q.at||S.t<S.nx) return false;
    xStart(q.name);return true;
  }
  function xwin(){// 시험 훅: 지금 구간을 이긴 것으로 (남은 적 처치 · 모두 나온 것으로 · 관문 자리로) — 다음 프레임에 관문이 열리고 대본이 그 자리부터
    if(!XS.on) return false;const n=XS.name;
    if(n==='b1b'){for(const e of E.slice()) if(e.xs&&!e.P.dead) kill1(e,2);XS.n=xTot(n);XS.k=mx(XS.k,xTot(n));}
    else {for(const e of EX.slice()) if(!e.P.dead) dmgX(e,1e9,2);XS.w=XT[n].waves.length - 1;XS.wn=XT[n].waves[XS.w];XS.k=mx(XS.k,xTot(n));
      if(n==='sweep') me.p=pcol(MEETK.slice(),.3);if(n==='c2') me.p=pcol([19,0,50.8],.3);}
    const x=D.x[n];x&&(x.kills=XS.k);return true;
  }
  /* 매 프레임 */
  function xUpdate(dt){
    XS.t+=dt;const n=XS.name,x=D.x[n];
    if(N5G()){n!=='b1b'&&(allyX(dt),XS.mk=xMk(n));x&&(x.maxP=mx(x.maxP,PP.list.length));return;}// 온라인 손님: 적 · 웨이브 · 처치 수는 방장 (사진 · 'c5') — 동료 · 표지만
    if(n==='b1b'){b1bStep(dt);x&&(x.maxP=mx(x.maxP,PP.list.length));return;}
    if(XS.fin){allyX(dt);return;}
    const C=XT[n],L=XC[n],lvl=lv(),capN=(C.cap[lvl]||C.cap[1]) + (lvl>=1?dif('press',0):0) + (N5H()?G.coop.capAdd(C.cap[lvl]||C.cap[1]):0);
    G.hazard&&G.hazard.camper&&G.hazard.camper(me.p);// 머문 시간 기록 (수류탄 조건)
    let al=0;for(const e of EX) if(!e.P.dead) al++;
    if(XS.w<0) xWave(L);
    else if(XS.wn>=C.waves[XS.w]&&!al&&XS.w<C.waves.length - 1){if(XS.wt<0) XS.wt=XT.wave;else if((XS.wt-=dt)<0) xWave(L);}
    const wv=L.w[XS.w];
    if(XS.wn<C.waves[XS.w]&&al<capN&&(XS.spT-=dt)<=0){const q=xPick(wv.sp,L.bk,dt);if(q){xSpawn(q,null);XS.spT=(XT.gap[0] + R()*XT.gap[1])*(1 - .15*dif('press',0));}}
    let seen=0;
    for(const e of EX){
      const P=e.P;if(P.dead) continue;e.t+=dt;
      if(e.thr>0){xThrow(e,dt);continue;}
      if(e.st==='go'){if(e.rush&&(e.rq-=dt)<=0){e.rq=1;e.post=xNear(e);e.rt=null;}xMove(e,dt);continue;}
      seen|=xFight(e,dt);
    }
    XS.ex=seen?mn(5,XS.ex + dt):0;
    allyX(dt);
    const st=G.story;
    st&&st.straggle&&st.straggle(XS.sg,EX.filter(e=>!e.P.dead),dt,{left:C.waves[XS.w] - XS.wn,rush:e=>{e.rush=1;e.rq=0;xGoE(e,xNear(e));},kill:e=>dmgX(e,1e9,2),pos:e=>e.P.p});
    XS.mk=n==='sweep'?inMeet(me.p)?null:MEETM:n==='c2'?me.p[2]>C2Z?null:C2K:null;
    x&&(x.maxP=mx(x.maxP,PP.list.length),x.w=XS.w + 1);
  }
  function xWave(L){// 다음 웨이브: 시작 탄약까지 채움 · 미리 세울 적
    XS.w++;XS.wn=0;XS.wt=-1;XS.spT=.8;XS.sg={};XS.wait=0;
    const a=AR();a&&a.bound&&a.topUp&&a.topUp();
    const wv=L.w[XS.w],np=(XT[XS.name].pre||[])[XS.w]|0;
    if(np&&wv.pre){const c=wv.pre.slice();for(let i=0;i<np&&c.length;i++){const q=c.splice((R()*c.length)|0,1)[0];xSpawn([q[0],q[1],q[2],yawTo(q,me.p)],q);}}
  }
  function xPick(sp,bk,dt){// 나오는 곳: 8 m 밖 · 플레이어에게 안 보이는 곳 (없으면 4초 뒤 8 m 밖 아무 데나) · 측면 우회(flank, 쉬움 0): 앞에서 버티는 적 ≥ 2 → 등 뒤 (bk 포함)
    const ey=eyeMe(),far=q=>dxz(q,me.p)>=XT.near,hid=q=>!los([q[0],(q[1]||0) + 1.5,q[2]],ey);
    let C=sp.filter(q=>far(q)&&hid(q));if(!C.length&&XT[XS.name].open) C=sp.filter(far);// 탁 트인 지붕: 안 보이는 곳이 없으면 바로 보이는 사다리 · 계단실에서
    const f=dif('flank',0);
    if(f>0&&bk&&bk.length&&xFront()>=2&&R()<f){const fw=[sin(me.yaw),cos(me.yaw)],B=[...sp,...bk].filter(q=>far(q)&&(q[0] - me.p[0])*fw[0] + (q[2] - me.p[2])*fw[1]<0);if(B.length) C=B;}
    if(!C.length){XS.wait+=dt;if(XS.wait<XT.force) return null;C=sp.filter(far);if(!C.length) C=sp;}
    XS.wait=0;return C[(R()*C.length)|0];
  }
  const xFront=()=>{const fw=[sin(me.yaw),cos(me.yaw)];let n=0;for(const e of EX) if(!e.P.dead&&e.st==='hold'&&(e.P.p[0] - me.p[0])*fw[0] + (e.P.p[2] - me.p[2])*fw[1]>0) n++;return n;};
  function xSpawn(q,pre){
    const p=mcol([q[0],q[1]||0,q[2]],.28);
    const P=add('nk',{p,yaw:q[3]||0,gun:'ak',seed:900 + XS.n*19 % 997,pose:pre?(pre[3]?'crouch':'aim'):'run'});
    const e={P,hp:Math.round(XT.hp*dif('hp')),re:.5,bt:0,nb:0,bn:0,tg:null,scan:0,ht:XT.hold[0] + R()*XT.hold[1],nt:0,t:0,w:XS.w,seen:-99,lost:-99,lkp:null,vis:0,nd:0,thr:0,sb:0,sbt:0,sup:0,rush:0,rq:0};
    EX.push(e);XS.n++;XS.wn++;
    if(pre){e.post=pre;xHoldE(e);} else xGoE(e,xPost(e));
    return e;
  }
  const xPos=()=>{const L=XC[XS.name],w=L.w[XS.w];return w&&w.po||L.po;};
  function xPost(e){const L=xPos(),used=new Set(EX.filter(x=>x!==e&&!x.P.dead).map(x=>x.post)),F=L.filter(q=>!used.has(q)&&q!==e.post),A=(F.length?F:L).slice();A.sort((a,b)=>dxz(a,e.P.p) - dxz(b,e.P.p));return A[(R()*mn(3,A.length))|0];}// 가까운 빈 자리 셋 중 하나 (탁 트인 곳을 멀리 가로질러 뛰지 않게)
  function xVpost(e){// 플레이어가 보이는 곳 (battle2 의 vpost 와 같음): 비어 있는 구간 자리 → 길 그래프 점 (4 m 덜 반김) · 플레이어 5 m 밖 · 가까운 곳
    const pe=[me.p[0],me.p[1] + me.eh - .1,me.p[2]],W0=xPos(),used=new Set(EX.filter(x=>x!==e&&!x.P.dead).map(x=>x.post));let b=null,bd=1e9;
    for(const q of S.scene==='in'?[...W0,...navG().n]:W0){if(q===e.post||used.has(q)||dxz(q,me.p)<5) continue;const d=dxz(q,e.P.p) + (W0.includes(q)?0:4);if(d<bd&&los([q[0],(q[1]||0) + 1.5,q[2]],pe)){bd=d;b=q;}}
    return b;
  }
  const xNear=e=>{const v=sub(e.P.p,me.p),l=H(v[0],v[2])||1;return mcol([me.p[0] + v[0]/l*3.5,me.p[1],me.p[2] + v[2]/l*3.5],.3);};// 돌진: 플레이어 3.5 m 앞
  const mside=q=>q[2]<7.4?[[q[0]<0?-3.2:3.2,0,8.4]]:[];// 회의실 탁자 옆길 (문 ↔ 안쪽)
  function xroute(p,g){// 회의실 문을 아는 길: 문 밖은 2번째 전투의 길 그래프 그대로 · 문 안은 탁자 옆길
    const a=inMeet(p),b=inMeet(g);
    if(a&&b) return wok(p,g)?[g]:[...mside(p),g];
    if(!a&&!b) return route(p,g);
    const o=a?[...mside(p),MD_IN,MD_OUT,...route(MD_OUT,g)]:[...route(p,MD_OUT),MD_IN,...mside(g),g];
    while (o.length>1&&wok(p,o[1])) o.shift();// 이미 지난 경유점은 건너뜀 (문간에서 문 안 · 밖 점 사이를 오가지 않게)
    return o;
  }
  const xGoE=(e,q)=>{e.post=q;e.st='go';e.t=0;e.rt=null;e.k0=null;e.sk=.5;e.nst=0;e.sd=0;e.lk2=0;};
  function xHoldE(e){e.st='hold';e.t=0;e.ht=XT.hold[0] + R()*XT.hold[1];e.bn=0;e.rt=null;e.nt=0;e.scan=0;xFace(e);}
  function xFace(e){const p=e.P.p,y0=yawTo(p,me.p),o=[p[0],p[1] + 1.5,p[2]];e.fy=y0;for(const k of [0,.4,-.4,.8,-.8,1.2,-1.2]) if(sray(o,[sin(y0 + k),0,cos(y0 + k)],1.5)>=1.5){e.fy=y0 + k;break;}}
  function xMove(e,dt){// battle2 의 걷기와 같음 (끼임: 길 다시 → 옆으로 비킴 → 보이는 곳으로) · 옥상은 곧장
    const P=e.P,g=e.post,inn=S.scene==='in';
    if(dxz(P.p,g)<.35||e.t>30){xHoldE(e);return;}
    if(!e.rt){e.rt=inn?xroute(P.p,g):[g];e.lk2=.25;}
    const L=e.rt;
    if(inn&&(e.lk2-=dt)<=0){e.lk2=.25;for(let j=L.length - 1;j>0;j--) if(wok(P.p,L[j])){L.splice(0,j);break;}}
    if(L.length>1&&dxz(P.p,L[0])<.4) L.shift();
    if((e.sk-=dt)<=0){
      e.sk=.5;
      if(e.k0&&dxz(P.p,e.k0)<.5){
        const n=++e.nst;e.rt=null;
        if(n===2){const w=L[0],sg=R()<.5?-1:1;e.sv=[-(w[2] - P.p[2])*sg,(w[0] - P.p[0])*sg];e.sd=.4;}
        if(n>=3){const q=xVpost(e);if(q&&q!==e.post) xGoE(e,q);else {xHoldE(e);return;}}
      } else e.nst=0;
      e.k0=P.p.slice();
    }
    const w=(e.rt||L)[0],sd=e.sd>0;if(sd) e.sd-=dt;
    const dx=sd?e.sv[0]:w[0] - P.p[0],dz=sd?e.sv[1]:w[2] - P.p[2],d=H(dx,dz)||1e-6,s=sd?3*dt:mn(d,3*dt);
    P.p=mcol([P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s],.28);P.yaw+=wrap(atan2(dx,dz) - P.yaw)*mn(1,dt*8);P.pose='run';P.aim=null;
  }
  const pX=d=>{const C=XT[XS.name],l=lv(),cN=(C.cap[l]||C.cap[1]) + (l>=1?dif('press',0):0);return cl(XT.acc + .045*XS.ex,XT.acc,.24)*(me.cr>.5?.6:1)*(S.v>2.5?.65:1)*(d<7?1.3:d>22?.55:1)*dif('aim')*C.cap[0]/cN;};// 새 구간만 동시 적 수로 정규화
  const p1x=d=>{const C=XT.b1b;return .028*cl(70/d,.5,1.5)*C.cap[0]/(C.cap[lv()]||C.cap[1])*dif('aim');};
  function xFight(e,dt){// 버티며 싸움 (battle2 와 같은 틀) + 수류탄 · 제압 사격 (난이도 — 쉬움 0) · 돌진(straggle)
    const P=e.P,ey=eye(P),pe=[me.p[0],me.p[1] + me.eh - .1,me.p[2]];
    if((e.scan-=dt)<=0){
      e.scan=.3 + R()*.2;const o=[],v=!S.dead&&los(ey,pe);
      if(N5H()){v&&o.push({pl:1,p:pe});vis5(e,ey,v,pe);}// 온라인: '봄' = 서 있는 모든 사람 (수류탄 · 제압 사격)
      else {if(v){o.push({pl:1,p:pe});e.seen=S.t;e.sup=0;} else if(e.vis){e.lost=S.t;e.lkp=pe.slice();}
      e.vis=v;}
      for(const a of AX){if(a.P.dead) continue;const c=chest(a.P);if(V3.dist(c,ey)<40&&los(ey,c)) o.push({a,p:c});}
      N5H()&&addM(o,ey);// 온라인: 보이는 손님도 표적
      const pk=o.length?o[0].pl&&R()<.6?o[0]:o[(R()*o.length)|0]:null;
      if(pk&&(!e.tg||!!e.tg.pl!==!!pk.pl||e.tg.a!==pk.a||e.tg.pid!==pk.pid)) e.re=react(.5);e.tg=pk;
      if(!pk) xFace(e);
    }
    const h=G.hazard,N=XT.nade;
    if(!e.nd&&!e.vis&&h&&h.nadeOK&&h.nadeOK()&&S.t - e.lost>=N.lost&&S.t - e.seen<=N.seen){
      const q=N5H()?nt5(e):null,d=dxz(P.p,q?q.p:me.p);if(nk5(q)&&d>=N.r[0]&&d<=N.r[1]&&(q?camp5(q):h.camper(me.p))>=N.camp){e.nd=1;q&&(e.ng=q.pid);e.thr=N.wind*dif('re');P.pose='throw';P.aim=null;return 0;}// 온라인: 마지막에 본 손님에게
    }
    const tg=e.tg;
    if(tg){
      if(tg.pl===2) tgM(tg);else if(tg.pl) tg.p=pe;
      P.aim=tg.p;P.look=tg.p;P.yaw+=wrap(yawTo(P.p,tg.p) - P.yaw)*mn(1,dt*6);
      e.re-=dt;e.bt-=dt;
      if(e.re<=0&&e.bt<=0){if(e.nb<=0) e.nb=3 + (R()*3|0);xShot(e,tg);e.nb--;e.bt=e.nb>0?.1:(e.bn++,(.8 + R())*dif('rof'));}
    } else if(!xSup(e,dt)){P.aim=null;if(e.fy!=null) P.yaw+=wrap(e.fy - P.yaw)*mn(1,dt*3);}
    P.pose=tg&&e.bt>0&&e.nb>0||e.sb>0?'fire':!tg&&e.post&&e.post[3]?'crouch':'aim';
    e.ht-=dt;e.nt=tg?0:e.nt + dt;
    if(e.rush&&(e.rq-=dt)<=0){e.rq=1;if(dxz(P.p,me.p)>5){xGoE(e,xNear(e));return 0;}}
    if(e.nt>dif('rep',XT.rep)&&!S.dead){const q=xVpost(e);if(q){xGoE(e,q);e.ht=XT.hold[0] + R()*XT.hold[1];e.bn=0;return 0;}e.nt=1.5;}
    if(e.ht<=0||e.bn>=3){xGoE(e,xPost(e));e.ht=XT.hold[0] + R()*XT.hold[1];e.bn=0;}
    return tg&&tg.pl===1?1:0;
  }
  function xShot(e,tg){// shot2 와 같음 (명중률만 pX)
    const[o]=muz(e.P),d=V3.dist(o,tg.p);let hit=0;
    if(tg.pl===2) hit=shotR(e,tg,d,XT.acc,XT.dmg[0],XT.dmg[1],pXk());// 온라인 손님을 쏨 (동시 적 정규화는 pX 와 같음)
    else if(tg.pl){hit=R()<pX(d);if(hit) hurt(XT.dmg[0] + R()*XT.dmg[1]);}
    else if(R()<.12){tg.a.P.pose='hit';hit=1;}
    const miss=hit?.05:.35 + d*.03,tp=[tg.p[0] + (R() - .5)*miss*2,tg.p[1] + (R() - .6)*miss,tg.p[2] + (R() - .5)*miss*2],dd=nrm(sub(tp,o));
    tracer(o,dd,320);strip(()=>fx('muzzle',o,{size:.025,dir:dd}));G.addLight(o,[1,.7,.35],2.2,4,.05);sfx('r762',{pos:o,gain:.7});
    if(!hit){const t=sray(o,dd,60);if(t<60) fx('hit',V3.add(o,V3.mul(dd,t)),{size:.12});}
  }
  function xSup(e,dt){// 제압 사격 (난이도 sup — 쉬움 0 · 보이기만, 명중 없음): 플레이어를 놓친 지 3초 안 → 마지막 자리에 한 연사 · 동시에 sup 명 (LOW 는 2 까지)
    const sp=dif('sup',0);if(!(sp>0)) return false;
    const P=e.P;
    if(e.sb>0){
      P.aim=e.lkp;P.yaw+=wrap(yawTo(P.p,e.lkp) - P.yaw)*mn(1,dt*6);
      if((e.sbt-=dt)<=0){
        e.sbt=.1;e.sb--;const[o]=muz(P),m=.6,tp=[e.lkp[0] + (R() - .5)*m*2,e.lkp[1] + (R() - .6)*m,e.lkp[2] + (R() - .5)*m*2],dd=nrm(sub(tp,o));
        tracer(o,dd,320);strip(()=>fx('muzzle',o,{size:.025,dir:dd}));sfx('r762',{pos:o,gain:.7});const t=sray(o,dd,60);t<60&&fx('hit',V3.add(o,V3.mul(dd,t)),{size:.12});
        if(e.sb<=0) XS.supN=mx(0,XS.supN - 1);
      }
      return true;
    }
    if(e.sup||!e.lkp||S.t - e.lost>XT.sup.lost||XS.supN>=(lv()===0?mn(sp,2):sp)) return false;
    e.sup=1;e.sb=XT.sup.n[0] + (R()*XT.sup.n[1]|0);e.sbt=0;XS.supN++;return true;
  }
  function xThrow(e,dt){// 던지는 자세 .6초×re → 수류탄 (플레이어 발치 조금 앞 · 포물선이 막히면 굴림)
    const P=e.P,q=e.ng>=0&&N5H()&&M5().find(m=>m.pid===e.ng)||null,tp=q?q.p:me.p;P.pose='throw';P.yaw+=wrap(yawTo(P.p,tp) - P.yaw)*mn(1,dt*6);// 온라인: 고른 손님에게 (없어졌으면 나)
    if((e.thr-=dt)>0) return;e.thr=0;P.pose='aim';
    const h=G.hazard;if(!h||!q&&S.dead) return;
    const v=sub(tp,P.p),l=H(v[0],v[2])||1,k=mx(0,l - XT.nade.short)/l;
    const a0=[P.p[0],P.p[1] + 1.7,P.p[2]],a1=[P.p[0] + v[0]*k,null,P.p[2] + v[2]*k],ap=S.scene==='in'?2.2:3;
    h.nade(a0,a1,HZE,Object.assign({roll:1,apex:ap},N5H()&&{onImpact:p=>z5(p,'nade')}))&&N5H()&&N5X('v5',{n:[a0,a1,ap]});// 온라인: 손님 화면에 같은 수류탄 (보이기만) · 터지면 가까운 손님에게 피해
  }
  function dmgX(e,d,byMe){// byMe: 1 플레이어 · 0 동료 · 2 강제 처치(straggle · 시험)
    const P=e.P;if(P.dead) return 0;e.hp-=d;if(e.hp>0) return 0;
    P.dead=true;P.pose='dead';P.aim=null;e.thr=0;e.dK=S.t;if(e.sb>0){e.sb=0;XS.supN=mx(0,XS.supN - 1);}N5H()&&kd5(e,byMe);// 1.12 dK = 쓰러진 시각
    XS.k++;XS.kt=S.t;if(!byMe) XS.ak++;
    const x=D.x[XS.name];if(x){x.kills=XS.k;if(byMe===2) x.forced++;else if(!byMe) x.ally++;}
    if(byMe!==2&&R()<dif('drop',.35)){const a=AR(),lt=dif('loot'),it=a&&a.drops&&a.drops.add('akm',[P.p[0],HZE.ground(P.p[0],P.p[2]),P.p[2]],P.yaw,Math.round((8 + R()*22|0)*lt),Math.round((R()*30|0)*lt));N5H()&&it&&lb5(it);}// AKM (2번째 전투와 같은 규칙) · 온라인 방장: 모두에게 ('l5')
    const C=XT[XS.name],cap=C&&C.corp?C.corp[lv()]||8:8,dead=EX.filter(q=>q.P.dead).sort((a,b)=>(a.dK??-1) - (b.dK??-1));// 오래된 시신부터 (2번째 전투와 같음)
    while (dead.length>cap){const o=dead.shift();PP.remove(o.P);EX.splice(EX.indexOf(o),1);}
    return 1;
  }
  function xSlot(i){const O=[[-1.3,-1.6],[1.3,-1.6],[-2.2,-3.2],[2.2,-3.2],[0,-4.2]][i % 5],c=cos(me.yaw),s=sin(me.yaw);return mcol([me.p[0] + O[0]*c + O[1]*s,me.p[1],me.p[2] - O[0]*s + O[1]*c],.3);}// 플레이어 뒤쪽 자리
  function allyX(dt){// 동료 (죽지 않음): 보이는 적에게 3발 점사 · 가끔 쓰러뜨림 (상한) · 주석궁 안에서는 플레이어를 따라감
    const A=XT.ally,cap=Math.round(xTot(XS.name)*A.k*dif('ally',10)/10);
    for(const a of AX){
      const P=a.P;if(!P||P.dead) continue;
      if(a.fol&&(a.ft-=dt)<=0){a.ft=A.ft;if(!P.wp&&dxz(P.p,me.p)>A.fol){const g=xSlot(a.i);walk(P,S.scene==='in'?xroute(P.p,g):[g],2.8,Q=>{Q.pose='crouch';},'run');a.tg=null;}}
      if(P.wp) continue;
      if((a.scan-=dt)<=0){a.scan=.5;const ey=eye(P);let b=null,bd=A.r;for(const e of EX){if(!vis(e)) continue;const c=chest(e.P),d=V3.dist(c,ey);if(d<bd&&los(ey,c)){bd=d;b=e;}}a.tg=b;}
      const e=a.tg&&!a.tg.P.dead?a.tg:null;
      if(!e){P.aim=null;P.pose='crouch';continue;}
      const c=chest(e.P);P.aim=c;P.look=c;P.yaw+=wrap(yawTo(P.p,c) - P.yaw)*mn(1,dt*6);
      if((a.cd-=dt)<=0){
        const[o]=muz(P),hit=R()<.1,tp=hit?c:V3.add(c,[(R() - .5)*1.2,(R() - .4)*.8,(R() - .5)*1.2]),d=nrm(sub(tp,o));
        tracer(o,d,340);strip(()=>fx('muzzle',o,{size:.025,dir:d}));G.addLight(o,[1,.75,.4],1.6,4,.05);sfx('r556',{pos:o,gain:.55});P.pose='fire';
        a.bn++;a.cd=a.bn % 3?.12:1.2 + R()*.8;
        if(a.bn % 3===0&&XS.ak<cap&&R()<A.hit&&!N5G()){fx('hit',c,{size:.1});dmgX(e,1e9,0);}// 온라인 손님: 처치는 방장
      }
    }
  }
  function xBotGoal(){// 봇: 옥상 = 쌓기 자리 앞 · 수색 = 회의실 · 복도 = 관문 너머 (회의실 문을 아는 길) · 탄약이 모자라면 바닥 총
    const n=XS.name;if(n==='b1b') return null;
    if(n==='rooftop') return[19,PH5,24.6];
    const it=botDrop();if(it) return it.p;
    const g=n==='sweep'?MEETK:[19,0,51];
    if(!XS.brt||(XS.brT-=G.dt)<=0){XS.brt=xroute(me.p,g);XS.brT=1;}
    const L=XS.brt;while (L.length>1&&dxz(me.p,L[0])<.5) L.shift();
    return L[0];
  }
  /* 증원군 (b1b — 헬기 문 사수 그대로 · 적은 1번째 전투의 E 에 e.xs 로 · battle1 의 AI 가 움직임) */
  function b1bStep(dt){
    const C=XT.b1b,capN=(C.cap[lv()]||C.cap[1]) + (N5H()?G.coop.capAdd(C.cap[lv()]||C.cap[1]):0),tot=xTot('b1b');let al=0;for(const e of E) if(e.xs&&!e.P.dead) al++;
    XS.w=mn(C.waves.length - 1,(XS.n/C.waves[0])|0);
    if(XS.n<tot&&al<capN&&(XS.spT-=dt)<=0){spawnB();XS.spT=C.gap[0] + R()*C.gap[1];}
    const st=G.story;
    st&&st.straggle&&st.straggle(XS.sg,E.filter(e=>e.xs&&!e.P.dead),dt,{left:tot - XS.n,rush:e=>{if(!e.rpg){e.st='go';e.post=xFrontPost(e.P.p,e.post);e.t=0;e.stk=0;}},kill:e=>{kill1(e,2);const x=D.x.b1b;x&&x.forced++;},pos:e=>e.P.p});
    const x=D.x.b1b;x&&(x.w=XS.w + 1);
  }
  function spawnB(){// 정문 · 주석궁 문들에서 번갈아 · 앞마당 · 옆 마당의 자리로 뜀 (웨이브마다 RPG 사수 2)
    const C=XT.b1b,gs=kf('spawn').filter(q=>(q[1]||0)<6),q=gs.length?gs[XS.n % gs.length]:[-55,0,-135.6,0],p=[q[0] + (R() - .5)*4,0,q[2] + (R() - .5)*3];p[1]=gnd(p[0],p[2],0);
    const P=add('nk',{p,yaw:q[3]||0,gun:'ak',seed:1300 + XS.n*13 % 997,pose:'run'}),post=xFrontPost(p),e={P,st:'go',post,zone:post&&post[5]||'plaza',t:0,hp:C.hp,re:.4 + R()*.6,bt:0,nb:0,lt:R()*.5,los:0,ht:8 + R()*6,stk:0,cover:!!(post&&post[4]===1),xs:1};
    if(C.rpg.includes(XS.n % C.waves[0])){e.rpg=1;P.gun='rpg7';}
    E.push(e);XS.n++;XS.wn++;
  }
  function xFrontPost(from,not){// 나온 곳(돌진: 지금 자리)에서 가까운 빈 지상 자리 셋 중 하나 (멀리 가로질러 뛰지 않게)
    const used=new Set(E.filter(e=>!e.P.dead&&e.post).map(e=>e.post)),L=kf('posts').filter(o=>o[5]!=='roof'&&(o[1]||0)<6&&o!==not),F=L.filter(o=>!used.has(o)),A=(F.length?F:L.length?L:kf('posts')).slice();
    A.sort((a,b)=>dxz(a,from) - dxz(b,from));return A[(R()*mn(3,A.length))|0];
  }
  function rpgB(e,dt,dp){// RPG 사수 (기존 1번째 전투 — 난이도 rpg · 증원군 — 웨이브마다 2): 헬기 문이 보이면 무릎 꿇고 1.2초×re 겨눔 → 로켓 (헬기가 갈 자리를 앞질러) · 몇 초 쉼
    const P=e.P,C=XT.b1b;if(e.rc==null) e.rc=2 + R()*3;e.rc-=dt;
    if(e.rk>0){P.pose='kneel';
      if((e.rk-=dt)<=0){const[o]=muz(P),tf=V3.dist(o,dp)/C.speed,to=V3.add(dp,V3.mul(Hh.v,tf*C.lead)),er=C.err;
        if(G.hazard){const tg=[to[0] + (R() - .5)*er,to[1] + (R() - .5)*er,to[2] + (R() - .5)*er];rpgGo(o,tg,C.speed);}e.rc=C.rcd[0] + R()*C.rcd[1];}// 온라인: 손님 화면에 같은 로켓 (보이기만) · 손님 피해는 제 헬기 문 (r5)
      return;}
    P.pose=e.cover?'crouch':'aim';
    if(e.los) e.nl=0;else if((e.nl=(e.nl||0) + dt)>C.relo){e.nl=0;const q=e.xs?xFrontPost(P.p,e.post):freePost(e.zone,P.p);if(q&&q!==e.post){e.post=q;e.cover=q[4]===1;e.st='go';e.t=0;e.stk=0;return;}}// 헬기 문이 안 보이는 자리면 옮김
    if(e.los&&e.rc<=0&&G.hazard&&!G.hazard.stub) e.rk=C.tel*dif('re');
  }

  /* ── 1인칭 이동 ── */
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
    S.v=S.run=0;
    if(S.cm!=='fp'){slOff();return;}
    const p0=me.p.slice();
    if(S.auto&&!S.walk){const g=S.auto.to,dx=g[0] - me.p[0],dz=g[2] - me.p[2],d=H(dx,dz);if(d>.3){const s=mn(d - .3,S.auto.sp*dt);me.p=scol([me.p[0] + dx/d*s,me.p[1],me.p[2] + dz/d*s],.3);}}
    if(S.walk&&!S.dead&&S.bk<.6&&!S.kd&&(S.mode==='foot')){
      const k=G.keys;let f=(k.KeyW||k.ArrowUp?1:0) - (k.KeyS||k.ArrowDown?1:0),s=(k.KeyD||k.ArrowRight?1:0) - (k.KeyA||k.ArrowLeft?1:0);
      let cr=!!(k.KeyC||k.ControlLeft);
      if(S.bot){const g=botGoal();f=s=0;cr=false;if(g){const dx=g[0] - me.p[0],dz=g[2] - me.p[2],d=H(dx,dz);if(d>.4){const y=atan2(dx,dz) - me.yaw;f=cos(y);s=-sin(y);}}}
      const a=AR(),V=a&&a.bound?a.view:null,ck=cr,sv=slPre(dt,ck,f,s,!S.bot,V,a,5.6,1.5*.55);cr=ck&&!me.slk||me.sl>0;// G2 슬라이딩 (걸어서 전투 · 직접 조종)
      me.cr+=((cr?1:0) - me.cr)*mn(1,dt*8);me.eh=1.6 - .55*me.cr + (me.j.y||0);
      const run=k.ShiftLeft&&!S.bot&&!(V&&(V.nosprint||a.inp.ads))&&f>0&&!cr;me.rn=run?1:0;
      const n=H(f,s)||1,sp=(run?5.6*(V?V.mv:1):1.5*(V?V.mv*(1 - .4*V.ads):1)*(cr?.55:1))/n,vx=sv?sv[0]:(sin(me.yaw)*f - cos(me.yaw)*s)*sp,vz=sv?sv[1]:(cos(me.yaw)*f + sin(me.yaw)*s)*sp; // G3 달리기 = 1편 (mod_fps 5.6 m/s × 총 배율)
      const m=Math.ceil(dt/.034)||1,h=dt/m;for(let i=0;i<m;i++) me.p=mcol([me.p[0] + vx*h,me.p[1],me.p[2] + vz*h],.3);
      sv&&slPost(dt,p0,sv);
      S.run=run?1:0;
   } else {slOff();me.cr+=(0 - me.cr)*mn(1,dt*8);if(!S.kd&&!S.die) me.eh=1.6 - .55*me.cr + (me.j.y||0);}// 점프: 땅 위 눈높이만 (발 · 충돌은 땅에) → 적의 조준 · 시야도 올라간 눈
    const v=dt>0?dxz(me.p,p0)/dt:0,b0=Math.floor(me.bob/PI);S.v=v;
    me.bob+=v*dt*4.2;me.bA+=((v>.3&&!(me.sl>0)?1:0) - me.bA)*mn(1,dt*7);
    if(Math.floor(me.bob/PI)!==b0&&me.bA>.3&&!(me.j.y>0)) sfx('click',{gain:.45,rate:S.scene==='in'?.22:.16 + R()*.05});
 }
  function botGoal(){
    const hz=hzDodge();if(hz) return hz;// 적 폭발물 (수류탄 · 박격포 — 2초 안에 터질 것이 6 m 안) → 5 m 비킴 (쉬움은 폭발물이 없어 그대로)
    if(XS.on) return xBotGoal();
    if(S.beat==='b2'||S.beat==='b3'){const it=botDrop();if(it) return it.p;}
    if(S.beat==='b2'){const WP=[[18.4,0,32],[14,0,35],[22,0,35]];if((S.bwT-=G.dt)<=0||dxz(me.p,WP[S.bwi % 3])<.5){S.bwT=6;S.bwi++;}return WP[S.bwi % 3];}
    if(S.g==='atDoor'||S.beat==='door'){const WP=[[19,0,40],[19,0,46],DOORP];for(const q of WP) if(me.p[2]<q[2] - .5) return q;return DOORP;}
    if(S.beat==='b3'){return me.p[2]<59.8?[19,0,60.2]:[19,0,61.4];}
    return null;
 }

  /* ── 카메라 ── */
  const T=[0,0,0];
  function fixPt(){const f=S.fix;if(!f) return null;if(typeof f==='function') return f();if(f.p) return f.vis===false?null:chest(f);return f;}
  function aimPt(pt){// 구도 대상: 지금 고정된 대상(fixF 안) → 말하는 사람 → 지난 고정 대상
    const sp=S.spk&&W[S.spk]&&W[S.spk].vis!==false&&S.t<S.lineEnd + .5?W[S.spk]:null;
    if(S.fix&&S.t<S.fixF) return fixPt();return sp?pt(sp):fixPt();
 }
  function kdOff(){
    let h=0,p=0,r=0,fz=0;
    if(S.kd!=null){const u=S.t - S.kd,dn=ss(0,.35,u)*(1 - ss(2.6,4.1,u));h-=(1.6 - .32)*dn;p+=.35*dn;r+=.55*dn;}
    if(S.cl!=null){const u=S.t - S.cl,w=S.die!=null?1 - ss(0,.6,S.t - S.die):1,g=ss(.2,1.8,u);h-=(.17*g + .025*sin(u*2.1))*w;r+=(.08*g*sin(u*1.1 + .6) + .025*sin(u*2.9))*w;}
    if(S.die!=null){const u=S.t - S.die,k=ss(0,1.6,u)**1.4,k2=ss(.2,1.5,u);h-=(me.eh - .3)*k;r+=.55*k2;p+=-.1*k;fz+=.85*k2;}// 앞으로 무너져 바닥에 쓰러짐
    if(S.jolt){const u=S.t - S.jolt.t,k=exp(-u*3);p+=S.jolt.p*(k*.65 + (S.jolt.p>.05?.35:0));r+=S.jolt.r*(k*.65 + .35);}
    if(S.dip){const u=S.t - S.dip.t;h-=.5*sin(PI*cl(u/.5,0,1));}
    return[h,p,r,fz];
 }
  function camera(dt){
    const c=G.cam,a=AR(),V=a&&a.bound?a.view:null,t=G.time;S.ct+=dt;S.mv-=dt;
    const shk=S.shake>0?(R() - .5)*S.shake*.03:0;S.shake=mx(0,S.shake - dt*1.6);
    if(S.cm==='end3'||S.cm==='cred'){cam3(c);return;}
    if(S.cm==='est'){
      if(S.est==='ext'){const e=kf('est').cam,d=V3.dist(e,Hh.p);c.pos=e.slice();c.target=Hh.p.slice();c.up=[0,1,0];c.near=.5;c.fov=cl(2*atan(28/mx(1,d)),.17,.95);G.shadowFocus=mix(Hh.p,kf('heli').orbit.c,.5);G.shadowRange=95;return;}
      const g=[.6,1.4,5],a0=-.55 + .05*S.ct,r=7.5 - .2*S.ct;c.pos=[g[0] + sin(a0)*r,2.2,g[2] - cos(a0)*r];c.pos=[c.pos[0],rgnd(c.pos[0],c.pos[2]) + 2.2,c.pos[2]];
      c.target=mix(g,[0,3,26],.12);c.up=[0,1,0];c.near=.2;c.fov=.8;G.shadowFocus=[.6,0,10];G.shadowRange=30;return;
   }
    if(S.cm==='ride'||S.cm==='gun'){
      if(S.leA){const u=ss(0,1,(S.t - S.leA.t)/S.leA.d);S.le=mix(S.leA.a,S.leA.b,u);S.ry-=wrap(S.ry)*mn(1,dt*3);}// 좌석 → 사수 자리: 문 쪽(0)으로 짧은 쪽으로 돌아감
      const e=hm(S.le);
      if(S.cm==='ride'){// 자동 구도: 말하는 사람 · 고정 대상 (마우스를 놓고 있을 때) — 좌우는 한 바퀴 자유 (객실 뒤 · 옆은 벽 · 의자 · 사람), 짧은 쪽으로 돌아감
        let tg=aimPt(chest);
        if(tg&&(S.mv<0||S.t<S.fixF||S.bot)){const l=nrm(hloc(sub(tg,e))),ry=atan2(l[0],l[2]) - PI/2,rp=asin(cl(l[1],-1,1)),r=S.t<S.fixF?2.4:1.5;
          S.ry=wrap(S.ry + wrap(ry - S.ry)*mn(1,dt*r));S.rp+=(cl(rp,S.rc[0],S.rc[1]) - S.rp)*mn(1,dt*r);}
        S.rp=cl(S.rp,S.rc[0],S.rc[1]);
     }
      const f=nrm(hdir(dirL(S.ry,S.rp))),up=nrm(V3.lerp([0,1,0],hdir([0,1,0]),.6)),kk=(V?V.kick:0) + shk;
      c.pos=e;c.target=[e[0] + f[0] + up[0]*kk,e[1] + f[1] + up[1]*kk,e[2] + f[2] + up[2]*kk];c.up=up;c.near=.05;c.fov=S.cm==='gun'&&V?1.08*V.fovK:1.08;
      const F=PP.fp;F.kind='rok';F.bob=0;F.sway=me.sw;me.sw[0]*=.9;me.sw[1]*=.9;
      if(S.cm==='gun'||S.beat==='b1'){G.shadowFocus=mix([Hh.p[0],0,Hh.p[2]],kf('heli').orbit.c,.5);G.shadowRange=95;} else {G.shadowFocus=Hh.p.slice();G.shadowRange=14;}
      L1(hm([0,2.7,2]),[1,.82,.62],1.2,5,dt);
      return;
   }
    if(S.cm==='chute'){
      const j=J.find(q=>!q.P&&q.st!=='done');if(!j){S.cm='fp';return;}
      const fall=j.st==='free',tum=fall?ss(0,.6,j.t):0,base=j.hd;
      S.rp=cl(S.rp,-1.3,1.1);// 좌우는 한 바퀴 자유 (마우스를 놓으면 짧은 쪽으로 진행 방향을 봄)
      if(S.mv<0) {S.rp+=((fall?-1:-.45) - S.rp)*mn(1,dt*1.5);S.ry-=wrap(S.ry)*mn(1,dt*1.2);}
      const yw=base + S.ry,pt=S.rp + (S.jolt?(exp(-(S.t - S.jolt.t)*3)*S.jolt.p):0),rl=fall?.2*sin(t*5)*tum:j.sway*2,f=dirOf(yw,pt);
      const e=[j.p[0],j.p[1] + .1,j.p[2]],rt=nrm(V3.cross(f,[0,1,0])),up=nrm(V3.add(V3.mul([0,1,0],cos(rl)),V3.mul(rt,sin(rl))));
      c.pos=e;c.target=V3.add(e,f);c.up=up;c.near=.08;c.fov=1.15;G.shadowFocus=[19,12.5,30];G.shadowRange=30;return;
   }
    // 1인칭 (도보)
    if(S.dg){const u=ss(0,.45,S.t - S.dg.t);me.p=mix(S.dg.a,S.dg.b,u);if(u>=1) S.dg=null;}// 결말: 리옥선의 탄을 옆으로 피함 (.45초 · 실제 시간)
    const[dh,dp,dr,dz]=kdOff(),ctl=S.mode==='foot'&&S.walk;
    let tg=null;
    if(S.mode==='k7'&&W.ok&&!W.ok.dead) tg=chest(W.ok);
    else tg=aimPt(eye);
    const ey=[me.p[0] - cos(me.yaw)*sin(me.bob)*.022*me.bA + sin(me.yaw)*dz,me.p[1] + me.eh + (me.jd||0) + dh + (ab(cos(me.bob)) - .7)*.04*me.bA,me.p[2] + sin(me.yaw)*sin(me.bob)*.022*me.bA + cos(me.yaw)*dz];
    if(S.cl!=null) clutchCam();
    else if(tg&&!S.die){
      const k7m=S.mode==='k7',free=!k7m&&(!ctl&&(S.bot||S.mv<0)||S.t<S.fixF&&S.mv<0&&!ctl),k7=k7m&&(S.bot||S.endK==='good'&&S.mv<0);// 결말 K7: 조준은 플레이어가 (따라가지 않음) — 봇 · 맞힌 뒤(가만히 있으면)만 리옥선을 따라감
      if(free||k7){const[ty,tp]=yp(ey,tg),r=k7?(S.bot?6:2.5):S.t<S.fixF?2.2:1.4;me.yaw+=wrap(ty - me.yaw)*mn(1,dt*r);me.pit+=(cl(tp,-1.2,1.2) - me.pit)*mn(1,dt*r);}
   }
    const yw=me.yaw,pt=cl(me.pit + dp + (V?V.kick:0) + shk,-1.5,1.5),f=dirOf(yw,pt);
    T[0]=ey[0] + f[0];T[1]=ey[1] + f[1];T[2]=ey[2] + f[2];
    const su=slUp(dt,yw),rt=nrm(V3.cross(f,[0,1,0])),up=dr?nrm(V3.add(V3.mul(su||[0,1,0],cos(dr)),V3.mul(rt,sin(dr)))):su||[0,1,0];// G2: 슬라이딩 중 카메라 롤
    c.pos=ey;c.target=T.slice();c.up=up;c.near=.08;c.fov=V?1.08*V.fovK:1.08;
    const F=PP.fp;F.kind='rok';F.bob=me.bob;me.sw[0]*=.9;me.sw[1]*=.9;F.sway=me.sw;
    if(S.cl!=null) clutchFP(c,pt);
    G.shadowFocus=me.p.slice();G.shadowRange=S.scene==='in'?16:30;
 }
  const L1=(p,rgb,I,r,dt)=>G.addLight(p,rgb,I,r,mx(dt,1/120)*1.5);

  /* ── 인물 이동 · 조준 · 말하기 ── */
  function npc(dt){
    const pe=eyeMe();
    for(const P of PP.list){
      if(P.ride) P.M=S.HM;
      if(P.lk&&!P.dead) P.look=eye(P.lk);
      if(P.tgt&&!P.dead){const q=P.tgt==='me'?(S.cm==='ride'||S.cm==='gun'?hm(S.le):pe):P.tgt.p?chest(P.tgt):P.tgt;P.aim=q;P.face=q;}
      if(P.dp){const D2=P.dp,k=cl((S.wt - D2.t)/D2.d,0,1),a=D2.a,b=D2.b;P.p=[a[0] + (b[0] - a[0])*k,a[1] + (b[1] - a[1])*k + (D2.h||0)*sin(PI*k),a[2] + (b[2] - a[2])*k];if(k>=1) P.dp=null;continue;}
      if(P.face&&!P.wp&&!P.ride){const y=yawTo(P.p,P.face);P.yaw+=wrap(y - P.yaw)*mn(1,dt*2.5);}
      if(!P.wp) continue;
      const w=P.wp[0],dx=w[0] - P.p[0],dz=w[2] - P.p[2],d=H(dx,dz);
      if(d<.08||P.stk>3){if(d>=.08) P.p=P.ride?[w[0],P.p[1],w[2]]:[w[0],sgnd(w[0],w[2],w[1]),w[2]];P.wp.shift();P.stk=0;if(!P.wp.length){P.wp=null;P.free=0;P.pose='stand';P.done&&P.done(P);}continue;}
      const s=mn(d,P.sp*dt);let q=[P.p[0] + dx/d*s,P.p[1],P.p[2] + dz/d*s];
      if(P.ride) q[1]=P.p[1];else if(P.free) q[1]=sgnd(q[0],q[2],P.p[1] + .5);else q=scol([q[0],P.p[1] + .3,q[2]],.25),q[1]=sgnd(q[0],q[2],P.p[1] + .5);
      P.stk=dxz(q,P.p)<s*.3?P.stk + dt:0;P.p=q;P.yaw+=wrap(atan2(dx,dz) - P.yaw)*mn(1,dt*6);
   }
    const talk=S.t<S.lineEnd;
    for(const k of ['col','park','lee','shin','ko','ok','tg']) if(W[k]) W[k].talk=talk&&S.spk===k?1:0;
 }

  /* ── 환경 · 소리 · 빛 ── */
  function dress(dt,raw){
    const rs=RS(),t=G.time;
    rs.rotor=(rs.rotor==null?1:rs.rotor) + cl(S.rotT - rs.rotor,-raw*.25,raw*.25);rs.door=1;
    if(S.env){const e=G.env,f=S.env;if(e.exposure!==f.exposure||e.sunEl!==f.sunEl||e.indoor!==f.indoor||f.sunAz!=null&&e.sunAz!==f.sunAz) G.setEnv(f);}
    const kt=kit();if(kt.cabin.on) kt.cabin.M=S.HM;
    if(W.gun) W.gun.M=M4.mul(S.HM,S.ho?M4.trs(MOUNT,PI/2 + S.gy,S.gp,0):M4.trs(MOUNT,PI/2,-.12,0));// 손을 뗀 문 사수: 총은 놓은 자리(선회 한계)에 그대로
    for(const c of kt.charges) if(c.on&&c.blink) c._t=t;
    if(S.holeL&&S.scene==='in') L1([19,8.5,34],[.55,.62,.8],2,10,raw);
    // 시한폭탄
    if(S.cd>=0){const c0=Math.ceil(S.cd);S.cd=mx(0,S.cd - dt);if(Math.ceil(S.cd)!==c0){sfx('click',{pos:CHG,gain:1.1,rate:1.3});sfx('ping',{gain:.12,rate:2});}}
    // 소리
    const dk=S.duck?1 - .75*(1 - ss(0,S.duck.d,S.t - S.duck.t))*(S.duck.d>50?ss(0,3,S.t - S.duck.t)*0 + 1:1):1;
    const fade=S.die!=null?1 - ss(0,4,S.t - S.die):1;
    if(G.frame % 2===0){
      const inH=(S.cm==='ride'||S.cm==='gun')&&S.scene!=='in',hv=Hh.vis&&S.scene!=='in';
      const d=V3.dist(Hh.p,G.cam.pos),near=inH?1:1/(1 + d/45),r=rs.rotor||0,f=3.6*r*2*PI,chop=.55 + .45*mx(0,sin(t*f))**2;
      loop('engine',hv&&r>.05?1:0,{gain:mn(1,(.25 + 1.6*near)*r*chop*(inH?.75:1))*fade,rate:.9 + .9*r});
      loop('sea',hv&&r>.05?1:0,{gain:mn(.8,2.2*near*near*r*(inH?.35:1))*fade,rate:1.5});
      const wg=S.cm==='chute'?1.2:S.scene==='in'?.12:S.scene==='out'?.45:.35;
      loop('wind',1,{gain:wg*(S.duck?.4:1)*fade*(S.slowV?.7:1),rate:S.slowV?.4:S.cm==='chute'?1.6:.6});
   }
    // 먼 총성 (진입 · 탑 장면)
    if(S.scene==='out'&&!S.b1.live&&(S.beat==='heli'||S.beat==='tower')&&(S.gunT-=dt)<0){
      S.gunT=1.5 + R()*3;const a=R()*2*PI,rr=60 + R()*120,p=[11 + sin(a)*rr,2,-52 + cos(a)*rr],n=2 + (R()*4|0);
      for(let i=0;i<n;i++) later(i*(.09 + R()*.05),()=>sfx('r762',{pos:p,gain:.45}));
      if(E.length){const e=E[(R()*E.length)|0];if(!e.P.dead){const[o]=muz(e.P),dd=nrm(V3.add(sub(Hh.p,o),[(R() - .5)*20,(R() - .5)*10,(R() - .5)*20]));tracer(o,dd,420);}}
   }
    // 암전 · 붉은 화면 · 슬로 모션 · 폭발 연무
    const bk=ui.bk;if(bk){S.bk+=cl(S.bkT - S.bk,-raw*S.bkR,raw*S.bkR);bk.style.opacity=S.bk;}
    const bare=(S.mode==='gun'||S.mode==='foot')&&!S.dead&&S.plate<=0;// 무방비: 붉은 테두리가 뛴다
    S.red=mx(0,S.red - raw*(bare?.15:.45));S.haze=mx(0,S.haze - raw/4);
    const lowHp=bare?.35 + .15*sin(t*6):0;
    ui.v.style.opacity=mx(S.red,lowHp);ui.m.style.opacity=S.slowV&&S.beat!=='end'?1:0;ui.b.style.opacity=S.haze;
    if(G.frame % 6===0&&G.cam.target) G.sfx.listener(G.cam.pos,V3.norm(V3.sub(G.cam.target,G.cam.pos)));
 }

  /* ── 화면 표시 ── */
  function hud(raw){
    const show=!!(S.on&&(S.mode==='gun'||S.mode==='foot'||S.mode==='k7')&&!S.dead&&S.bk<.9);
    ui.h.style.display=show?'block':'none';
    if(S.hintT&&S.t>S.hintT){S.hintT=0;ui.k.style.opacity=0;}
    if(show){
      const ob=S.mode==='k7'?'':S.obj;if(ui.o._t!==ob){ui.o._t=ob;ui.o.textContent=ob;}
      let n='';
      if(XS.on&&XS.name==='b1b') n=`<span>증원군</span> <b>${XS.k}</b> / ${xTot('b1b')}`;
      else if(S.mode==='gun') n=`<span>북한군</span> <b>${S.b1.kills}</b> / 100<i></i><span>구조물</span> <b>${S.b1.sd}</b> / ${NS()}`;
      else if(XS.on&&S.mode==='foot') n=`<span>북한군</span> <b>${XS.k}</b> / ${xTot(XS.name)}<i></i><span>웨이브</span> <b>${mx(1,XS.w + 1)}</b> / ${XT[XS.name].waves.length}`;
      else if(S.beat==='b2') n=`<span>북한군</span> <b>${S.b2.kills}</b> / 25`;
      else if(S.beat==='b3'&&S.mode==='foot') n=`<span>리옥선의 부하</span> <b>${S.b3.kills}</b> / 2`;
      if(ui.n._t!==n){ui.n._t=n;ui.n.innerHTML=n;}
      // 방탄판 (스토리 1 과 같은 모양 · 글자): 막대 · 숫자 · 예비 3칸 · 무방비면 피격 n/2 — 결말 K7 한 발은 연출 (방탄판 규칙 없음) → 숨김
      const fin=S.mode==='k7',pv=S.plate,lo=pv<=10,z=pv<=0,hk=(pv + .99|0) + '|' + S.spare + '|' + S.body;ui.hp.style.display=fin?'none':'';
      if(ui.hp._t!==hk){ui.hp._t=hk;ui.hp.className=z?'z':lo?'a':'';
        ui.hp.innerHTML=`<i style="width:${pv.toFixed(1)}%"></i><b>${pv + .99|0}</b><u>${'<s></s>'.repeat(S.spare)}${'<s class=e></s>'.repeat(mx(0,3 - S.spare))}</u>${z?`<em>무방비 · 피격 ${S.body}/2</em>`:'<small>방탄판</small>'}`;}
      const pa=fin?'':S.pw>0?'방탄판 교체 중…':lo?(z?'무방비 — ':'') + (S.spare?'방탄판 교체 [F]':'예비 방탄판 없음'):'';
      if(ui.pa._t!==pa){ui.pa._t=pa;ui.pa.textContent=pa;ui.pa.style.display=pa?'block':'none';ui.pa.className=S.pw>0?'r':S.spare?'':'n';}
      const g=S.mode==='gun';ui.ht.style.display=g?'block':'none';
      if(g){ui.hti.style.width=(S.heat*100).toFixed(1) + '%';const l=S.oh?'과열!':'총열 온도';if(ui.htl._t!==l){ui.htl._t=l;ui.htl.textContent=l;ui.ht.className=S.oh?'oh':'';}}
      const a=AR();ui.x.className=g?'g':'';ui.x.style.display=S.mode==='k7'&&(S.kf||S.endK)||S.ho||a&&a.view.ads>.5?'none':'block';// 손을 뗀 문 사수: 조준점 없음 · 결말 K7 은 쏘기 전까지 조준점
      S.hm=mx(0,S.hm - raw*3);ui.hm.style.opacity=S.hm;
   }
    // 구조물 표지 (병사 85 이상 또는 150초 뒤)
    const B=S.b1,mk=show&&S.mode==='gun'&&(B.kills>=85||B.t>150);let j=0;
    if(mk){const L=STR().filter(s=>sAlive(s.id)).map(s=>[V3.dist(sC(s),Hh.p),s]).sort((x,y)=>x[0] - y[0]);
      for(const[,s] of L){if(j>=ui.mk.length) break;const q=G.project(V3.add(sC(s),[0,3,0]));if(!q||q[2]<=0||q[0]<0||q[1]<0||q[0]>innerWidth||q[1]>innerHeight) continue;const e=ui.mk[j++];e.style.display='block';e.style.left=(q[0]|0) + 'px';e.style.top=(q[1]|0) + 'px';}}
    for(;j<ui.mk.length;j++) ui.mk[j].style.display='none';
    // 집무실 문 표지
    const gm=ui.g;if(gm){const mp=S.g==='atDoor'?DOORP:XS.on&&XS.mk?XS.mk:null,on=!!mp&&S.bk<.5&&!S.dead;let q=on&&G.project([mp[0],(mp[1]||0) + 2,mp[2]]);
      if(q&&q[2]>0){gm.style.display='block';gm.style.left=q[0] + 'px';gm.style.top=q[1] + 'px';const s=Math.round(dxz(me.p,mp)) + ' m';if(gm.lastChild.textContent!==s) gm.lastChild.textContent=s;} else gm.style.display='none';}
    // 시한폭탄 숫자
    const cd=ui.c;if(cd){if(S.cd>=0&&S.bk<.5){const q=G.project([CHG[0],CHG[1] + .55,CHG[2]]);if(q&&q[2]>0){cd.style.display='block';cd.style.left=q[0] + 'px';cd.style.top=q[1] + 'px';const s=String(Math.ceil(S.cd));if(cd.lastChild.textContent!==s) cd.lastChild.textContent=s;} else cd.style.display='none';} else cd.style.display='none';}
    ui.pt&&S.g==='kshot'&&(ui.pt.style.transform='scaleX(' + cl(1 - (S.t - S.gt)/RL,0,1).toFixed(3) + ')');// 결말 K7: 리옥선의 장전이 끝날 때까지 남은 시간 (쏴라! 아래 막대)
    ui.sk&&(ui.sk.style.display=S.on&&!N5G()&&!S.dead&&S.beat!=='end'&&S.beat!=='credits'&&!S.mode&&!S.walk&&S.g!=='kshot'&&S.cl==null&&!S.endK?'block':'none');// 부여잡기 · 쓰러짐 · 3인칭 결말 · 엔딩 크레딧(제 건너뛰기 버튼이 있음): 글자 없는 장면 → 건너뛰기 안내 숨김 (쓰러진 뒤 Space 는 그대로 빨리 감기) · 결말이 정해진 뒤(S.endK — 해피엔딩은 부여잡기가 없어 S.cl 이 비어 있음)도
 }

  /* ── 대사 · 진행 ── */
  function showDl(v){ui.dl&&(ui.dl.style.opacity=v?1:0);}
  function say(l){
    const[w,s,a]=l,n=s.length;
    if(w==='#'){ui.ttl.textContent=s;ui.ttl.style.opacity=1;later(4.4,()=>ui.ttl.textContent===s&&(ui.ttl.style.opacity=0));S.nx=S.nxM=S.t + .8;return;}
    const I=G.i18n,en=I&&I.lang==='en'&&!/[가-힣ㄱ-ㆎ]/.test(s)&&I.D&&I.D.get&&I.D.get(s);// 한글이 없는 대사(t***f!)는 사전이 건드리지 않으므로 여기서 영어로
    ui.dl.innerHTML=`<b style="color:${COL[w]||'#fff'}">${w}</b>${en||s}`;showDl(1);D.lines.push([w,s]);
    S.spk=who[w]||null;S.line=w;S.lineEnd=S.t + 1.3 + n*.078;S.nx=S.lineEnd + .5;S.nxM=S.t;
    G.voice&&G.voice.say('s5:' + (S.i - 1),s,S);// 녹음된 목소리 (mod_voice): 있으면 lineEnd · nx 를 목소리 끝(+.25 초)까지 늘림
    if(a) act(a);
 }
  const idx=b=>SC.findIndex(l=>l[0]==='@'&&l[1]===b);
  const GT={
    hover1:()=>Hh.m==='hover1'&&Hh.t>.8||S.t - S.gt>25,
    b1:()=>S.b1.kills>=100&&S.b1.sd>=NS(),
    roof:()=>Hh.m==='roof'||S.t - S.gt>30,
    landed:()=>{if(S.landed) return true;if(S.t - S.gt>25) forceLand();return !!S.landed;},
    b2:()=>S.b2.kills>=25,
    atDoor:()=>{
      if(dxz(me.p,DOORP)<2.6) return true;
      if(S.t - S.gt>45&&!S.adT){S.adT=1;S.bkT=1;S.bkR=4;later(.5,()=>{me.p=pcol(DOORP.slice(),.3);me.yaw=0;S.bkT=0;});}
      return false;
   },
    b3:()=>S.b3.kills>=2,
    credits:()=>!!S.crDone,
    okDown:()=>{const O=W.ok;return S.endK==='bad'||!O||S.t - S.gt>6||!!O.dead&&S.okW!=null&&S.wt - S.okW>=.72;},
    kshot:()=>{// 장전이 끝나기 전(RL 초)에 쏘면 fireK7 이 판정 · 못 쏘면 'bad' — 'bad' 는 리옥선이 심장을 쏠 때까지 기다림
      if(!S.kf&&!S.endK){const u=S.t - S.gt;if(S.bot&&u>1) fireK7(0);else if(u>=RL) endPick('bad');}
      return S.endK==='good'||S.endK==='bad'&&!!S.hitMe;
   },
 };
  function fireK7(auto){// 김민철이 조준한 곳(화면 가운데)으로 K7 4발: 리옥선의 머리 · 몸통 = 'good' · 팔다리 · 빗나감 = 'bad' (mod_people ray 의 부위 · endPick)
    if(S.kf||S.g!=='kshot'||S.endK||N5G()) return;S.kf=1;showP(0);// 온라인 손님: 방장이 쏨 (결과는 e5)
    const O=W.ok,c=G.cam,o=c.pos.slice(),dd=nrm(sub(c.target,c.pos)),t=sray(o,dd,40);
    let h=rayFriendly(o,dd,t);if(h&&h.P!==O) h=null;
    if(h&&h.part==='limb'){const o2=V3.add(o,V3.mul(dd,h.t + .2)),h2=rayFriendly(o2,dd,.6);h2&&h2.P===O&&h2.part!=='limb'&&(h={P:O,t:h.t + .2 + h2.t,part:h2.part});}// 팔을 뚫고 몸통 · 머리로 들어간 탄 = 몸통 · 머리
    const part=h?h.part:'miss',k=part==='head'||part==='body'?'good':'bad',hp=V3.add(o,V3.mul(dd,h?h.t:t));
    D.kshot={auto:auto?1:0,t:+(S.t - S.gt).toFixed(2),part};
    for(let i=0;i<4;i++) later(.15 + i*.09,()=>{
      let m;try {const q=PP.muzzle(PP.fp);m=[q[0],q[1],q[2]];} catch (e){m=V3.add(eyeMe(),V3.mul(lookMe(),.5));}
      const d=nrm(sub(hp,m));
      sfx('smg9s',{gain:.6,rate:.6});strip(()=>fx('muzzle',m,{size:.02,dir:d}));slowTr(m,d);G.addLight(m,[1,.78,.45],.8,3,.06);S.jolt={t:S.t,p:.015,r:0};
      if(i===0){strip(()=>fx('hit',hp,{size:h?.15:.12}));h||strip(()=>fx('smoke',hp,{size:.05}));O&&h&&!O.dead&&(O.pose='hit');}// 팔다리: 움찔하고 장전을 계속함
   });
    later(.15,()=>endPick(k));
 }
  const N5=()=>!!(G.coop&&G.coop.play&&G.coop.sn===5),N5G=()=>N5()&&!G.coop.host,N5H=()=>N5()&&G.coop.host;// 온라인 (스토리 5): 함께 하는 중? 손님? 방장?
  /* ── 온라인 전투 (1.10): 방장이 적 (나오기 · AI · 사격 · 처치 · 웨이브 · 관문) — 손님은 방장 사진의 적 모습만 (자기 적 AI · 나오기 없음) ──
     적 번호 (사진 L): E (1번째 전투 · 증원군) 1–19998 · E2 (홀) 20001– · EX (확장 구간) 40001– · 리옥선의 부하 64001 · 64002 (양쪽 대본이 세운 같은 사람)
     손님 명중 → 'h5' (0.1초마다 모아서 [번호, 피해] · 구조물 [id, 피해]) → 방장이 이 이야기의 피해 함수로 (처치 = 그 손님 · G.coop.by)
     'k5' 처치 (누가) · 'c5' 숫자 (처치 · 구조물 · 웨이브) · 'd5' 손님 피해 (손님이 자기 hurt — 난이도 · 방탄판 · 몸 그대로) · 'v5' 보이기만 (대공포 연사 · 로켓 · 수류탄 거울)
     헬기 문 (1번째 전투 · 증원군): 맞은 탄은 문의 사람 중 하나 · 대공포 · 로켓은 헬기의 모두 | 걸어서: 적이 보이는 손님도 고름 (가까운 사람 .6 — 스토리 1 과 같은 꼴)
     손님 쓰러짐: 10초 뒤 방장 곁에서 다시 (방탄판 100 · 예비 0 · 3초 무적 — 방장이 서 있을 때) · 방장이 쓰러지면 지금처럼 방장의 다시 하기가 모두를
     1.11 바닥 총 (적이 떨굼): 방장만 굴림 → 'l5' {i 번호, g 총, p, y, ro, a 장전, r 예비} 모두 같은 자리 · 손님 [E] → 'p5' {i} → 방장이 확인 (서 있고 4 m 안 · 아직 있음) → 'q5' {i, pid} 모두 치움 · 그 사람만 가짐
       방장이 주우면 'q5' {i, pid 0} · 방장이 무기를 다시 묶으면 (장면 · 다시 하기) 'q5' {i 0} = 모두 비움 · 손님은 내 묶기로 지워진 총을 다시 놓음
     1.11 수류탄 · 제압 사격의 '봄' = 서 있는 모든 사람 (vis5 · 표적 = 마지막에 본 사람) · 로켓 · 대공포 = 손님마다 제 헬기 문 (r5 · aa5) · 'h5' 150 m 밖 적은 버림 */
  const NID=new Map(),PXM=new Map(),HQ=new Map(),EXM=new Map(),SEEN5=new Set(),NQ=[0,0,0];let lq=0,hqT=0;
  const HD5=new Map(),SD5=new Map(),CP5=new Map(),LJ5=new Set();let ln5=0,sdT=0;// 1.11 방장: 나눠 가진 바닥 총 (번호 → 드랍) · 손님: 방장이 알린 총 (번호 → {알림, 내 드랍}) · 방장: 손님마다 머문 자리
  const N5X=(t,m,pid)=>G.coop.x5&&G.coop.x5(t,m,pid);
  const M5=()=>N5H()&&G.coop.mates5?G.coop.mates5():[];// 방장: 적이 노릴 수 있는 손님 [{pid,p,eh,cr,mv}]
  const kOf=n=>n>=64000?3:n>=40000?2:n>=20000?1:0,arrK=k=>k===0?E:k===2?EX:E2;
  const eyeM=m=>[m.p[0],m.p[1] + m.eh - .1,m.p[2]];
  function nid5(e,k){if(!e.nid){NQ[k]=NQ[k] % 19998 + 1;e.nid=[0,20000,40000][k] + NQ[k];}return e.nid;}
  function L5(){// 방장 사진의 적 · 시신 (시신은 10번에 한 번 — 스토리 1 과 같음)
    lq++;NID.clear();const L=[];
    const put=(e,k)=>{const n=e.hench?e.nid:nid5(e,k);NID.set(n,e);if(e.P.dead&&(lq + n) % 10) return;L.push({nid:n,P:e.P});};
    for(const e of E) put(e,0);for(const e of E2) put(e,1);for(const e of EX) put(e,2);
    return L;
  }
  function kd5(e,f){// 방장: 처치 알림 — by 손님(G.coop.by) · 나(f 1) · 동료 · 강제(-1)
    const k=E.includes(e)?0:EX.includes(e)?2:1,n=e.hench?e.nid:nid5(e,k),by=G.coop.by>=0?G.coop.by:f===1?G.coop.pid:-1;
    N5X('k5',Object.assign({nid:n,by,f:f===2?1:0},e.P.cuf?{cf:1}:null));// 1.12 cf: 수갑 (손님 화면 = 무릎 꿇린 모습)
  }
  const cnt5=()=>({b1:[S.b1.kills,S.b1.sd],b2:S.b2.kills,b3:S.b3.kills,x:XS.on?[XS.name,XS.k,XS.w]:0,wr:S.scene==='out'?STR().filter(s=>!sAlive(s.id)).map(s=>s.id):[]});
  function addM(o,ey){// 방장: 보이는 손님을 표적 후보에 — 나와 함께 가까운 순 (적의 '가까운 사람 .6' 이 손님도 고름)
    const L=M5();if(!L.length) return;const ps=o.filter(q=>q.pl),n=ps.length;
    for(const m of L){const pe=eyeM(m);if(V3.dist(pe,ey)<80&&los(ey,pe)) ps.push({pl:2,pid:m.pid,p:pe});}
    if(ps.length===n) return;ps.sort((a,b)=>V3.dist(a.p,ey) - V3.dist(b.p,ey));o.splice(0,n,...ps);
  }
  function tgM(tg){const m=M5().find(q=>q.pid===tg.pid);if(m){tg.p=eyeM(m);SEEN5.add(m.pid);}return tg.p;}// 표적 손님의 지금 눈 (노출 기록)
  function ex5(dt){for(const m of M5()) EXM.set(m.pid,SEEN5.has(m.pid)?mn(5,(EXM.get(m.pid)||0) + dt):0);SEEN5.clear();}// 손님 노출 (S.ex 와 같은 식)
  const pXk=()=>{const C=XT[XS.name],l=lv(),cN=(C.cap[l]||C.cap[1]) + (l>=1?dif('press',0):0);return C.cap[0]/cN;};
  function shotR(e,tg,d,base,dm0,dmR,k){// 방장: 적 총탄 → 손님 (가려지면 빗나감 · 명중률 = p2 와 같은 식에 그 손님의 자세 · 움직임 · 노출)
    const m=M5().find(q=>q.pid===tg.pid);if(!m) return 0;const pe=eyeM(m);tg.p=pe;if(!los(eye(e.P),pe)) return 0;
    const acc=cl(base + .045*(EXM.get(m.pid)||0),base,.24)*(m.cr>.5?.6:1)*(m.mv>2.5?.65:1)*(d<7?1.3:d>22?.55:1)*dif('aim')*k;
    if(R()>=acc) return 0;N5X('d5',{k:'b',dm:+(dm0 + R()*dmR).toFixed(2)},m.pid);return 1;
  }
  function hit1(d){const L=M5(),n=L.length + (S.dead?0:1);if(!n) return;const i=(R()*n)|0;i<L.length?N5X('d5',{k:'b',dm:+d.toFixed(2)},L[i].pid):hurt(d);}// 헬기 문: 맞은 탄은 문의 사람 중 하나
  function z5(p,k){// 방장: 적 수류탄이 터짐 → 반경 안 · 가려지지 않은 손님 (HZE.hit 와 같은 규칙: 즉사권 = 방탄판 0 + 몸 1발)
    const Z=G.hazard&&G.hazard.HZ,b=Z&&Z.blast&&Z.blast[k];if(!b) return;
    for(const m of M5()){const c=[m.p[0],m.p[1] + m.eh - .35,m.p[2]],dd=V3.dist(c,p);if(dd>=b.R) continue;
      const o=[p[0],p[1] + Z.lift,p[2]],w=sub(c,o),wl=H(w[0],w[1],w[2]);if(wl>1e-3&&sray(o,nrm(w),wl)<wl - Z.los) continue;
      const nr=dd<b.near;N5X('d5',{k:'z',near:nr?1:0,plate:nr?0:+(b.P*(1 - dd/b.R)**1.5).toFixed(1)},m.pid);}
  }
  const gp5=pid=>{const r=pid>=0&&G.coop.D&&G.coop.D.RP.get(pid);return r&&Array.isArray(r.p)?r.p:null;};// 방장: 그 손님의 마지막 자리
  const dc5=c=>[c.p[0],c.p[1] + .75,c.p[2]];// 손님 헬기 문의 가슴 (보낸 자리 = 문 발치 DOOR_P → doorPt 높이)
  function seeM(ey){for(const m of M5()) if(los(ey,eyeM(m))) return m;return null;}// 방장: 이 눈에 보이는 손님 (처음 하나)
  function vis5(e,ey,v,pe){// 방장: 적의 '봄' (수류탄 · 제압 사격 조건) = 서 있는 모든 사람 (나 v · 손님) — 놓친 자리 = 마지막에 본 사람의 지금 자리
    const m=v?null:seeM(ey),w=!!(v||m);
    if(w){e.seen=S.t;e.sup=0;e.lw=m?m.pid:-1;} else if(e.vis){e.lost=S.t;const q=e.lw>=0?M5().find(x=>x.pid===e.lw):null;e.lkp=q?eyeM(q):pe.slice();}
    e.vis=w;
  }
  const nt5=e=>e.lw>=0&&M5().find(m=>m.pid===e.lw)||null;// 방장: 수류탄 표적 = 마지막에 본 손님 (없거나 쓰러졌으면 나)
  const nk5=q=>!!q||!S.dead||!N5H();// 방장: 던질 사람이 있음 (손님 q 또는 서 있는 나) — 내가 쓰러졌고 손님도 없으면 안 던짐 (하나뿐인 수류탄을 xThrow 에서 버리지 않게) · 혼자 놀이는 늘 참
  function camp5(q){const L=CP5.get(q.pid);if(!L) return 0;let t0=S.t;for(let i=L.length - 1;i>=0;i--){const s=L[i];if(H(s[1] - q.p[0],s[2] - q.p[2])>=2) break;t0=s[0];}return S.t - t0;}// 손님이 지금 자리 2 m 안에 머문 시간 (G.hazard.camper 와 같은 식)
  function cpRec(){for(const m of M5()){let L=CP5.get(m.pid);if(!L) CP5.set(m.pid,L=[]);const z=L[L.length - 1];if(!z||S.t - z[0]>=.25){L.push([S.t,m.p[0],m.p[2]]);while (L.length&&S.t - L[0][0]>30) L.shift();}}}// .25초마다 · 30초
  function rpgGo(o,tg,sp){G.hazard.rocket(o,tg,HZD,Object.assign({speed:sp},N5H()&&{onImpact:r5}))&&N5H()&&N5X('v5',{r:[o,tg,sp]});}// 적 로켓 (온라인: 손님 화면에 같은 로켓 — 보이기만 · 터지면 r5)
  function r5(p){// 방장: 적 로켓이 터짐 → 반경 안 · 가려지지 않은 손님의 헬기 문 (HZD.hit 와 같은 피해 — 내 문이 안 맞아도 · 내가 쓰러져 있어도)
    const Z=G.hazard&&G.hazard.HZ,b=Z&&Z.blast&&Z.blast.rocket;if(!b) return;
    for(const m of M5()){const c=dc5(m),dd=V3.dist(c,p);if(dd>=b.R) continue;
      const o=[p[0],p[1] + Z.lift,p[2]],w=sub(c,o),wl=H(w[0],w[1],w[2]);if(wl>1e-3&&wray(o,nrm(w),wl)<wl - Z.los) continue;
      N5X('d5',{k:'b',dm:+(XT.b1b.rdmg[0] + R()*XT.b1b.rdmg[1]).toFixed(2)},m.pid);}
  }
  function aa5(a,k,m){// 방장: 대공포 연사 → 손님마다 제 헬기 문 (220 m 안 · 보임 · 명중 굴림) — 내 헬기가 안 보여도 연사
    const L=[];for(const q of M5()){const c=dc5(q);if(V3.dist(m,c)<220&&los(m,c)&&R()<pAA()) L.push(q.pid);}
    a.gh=L;if(L.length&&a.ft<=0){a.ft=1.6;a.hit=0;N5X('v5',{a:k});}
  }
  function aaHit5(a){const L=a.gh;a.gh=null;for(const pid of L) M5().some(q=>q.pid===pid)&&N5X('d5',{k:'b',dm:+(8 + R()*4).toFixed(2)},pid);}// 연사 끝: 맞은 손님 (아직 서 있으면)
  function lb5(it){ln5=ln5 % 65000 + 1;it.n5=ln5;HD5.set(ln5,it);sl5(it);}// 방장: 적이 떨군 총 → 번호를 붙여 모두에게 (같은 자리 · 같은 총 · 줍기는 먼저 온 사람)
  function sl5(it,pid){N5X('l5',{i:it.n5,g:it.id,p:it.p.map(v=>+v.toFixed(2)),y:+(+it.yaw||0).toFixed(3),ro:it.roll<0?-1:1,a:it.loaded|0,r:it.res|0},pid);}// 'l5' (pid 없으면 모두)
  function lj5(){const L=M5();for(const m of L) if(!LJ5.has(m.pid)) for(const it of HD5.values()) sl5(it,m.pid);LJ5.clear();for(const m of L) LJ5.add(m.pid);}// 방장: 새로 온 · 다시 선 손님에게 지금 바닥 총 (늦게 참가 · 쓰러짐 뒤 — 이미 알면 손님이 무시)
  function dclr5(){HD5.clear();N5X('q5',{i:0});}// 방장: 무기를 다시 묶음 (바닥 비움) → 손님도 나눠 가진 총을 비움
  function put5(i,q){const a=AR();if(!a||!a.bound||!a.drops) return;q.it=a.drops.add(q.g,q.p,q.y,q.a,q.r,{roll:q.ro*PI/2});q.it&&(q.it.n5=i);}// 손님: 내 바닥에 놓음
  function l5(m){// 손님: 방장이 떨군 총 (이미 알면 그대로)
    const a=AR(),i=m.i|0;if(!a||!a.W||!(i>0)||SD5.has(i)||typeof m.g!=='string'||!a.W[m.g]||!v3k(m.p)||!Number.isFinite(+m.y)) return;
    const q={g:m.g,p:m.p.map(Number),y:+m.y,ro:m.ro<0?-1:1,a:cl(m.a|0,0,999),r:cl(m.r|0,0,999),it:null};SD5.set(i,q);put5(i,q);
  }
  function q5(m){// 손님: 방장이 정한 줍기 → 모두 바닥에서 치움 · 주운 사람이 나면 내가 가짐 (i 0 = 방장 바닥 비움)
    const a=AR();if(!a||!a.drops) return;const i=m.i|0;
    if(!(i>0)){for(const q of SD5.values()) q.it&&a.drops.remove(q.it);SD5.clear();a.drops.near=null;return;}
    const q=SD5.get(i);if(!q) return;SD5.delete(i);const on=!!q.it&&a.drops.list.includes(q.it);
    if(m.pid===G.coop.pid){on||put5(i,q);q.it&&a.bound&&a.drops.list.includes(q.it)&&a.drops.grab(q.it);return;}
    on&&a.drops.remove(q.it);a.drops.near===q.it&&(a.drops.near=null);
  }
  function p5(m){// 방장: 손님이 줍겠다 → 아직 있고 · 그 손님이 서 있고 4 m 안이면 그 손님 것 → 모두에게 'q5'
    const by=G.coop.by,it=HD5.get(m.i|0),a=AR(),q=M5().find(x=>x.pid===by);
    if(!it||!a||!a.drops||!a.drops.list.includes(it)||!q||dxz(q.p,it.p)>4||ab(q.p[1] - it.p[1])>2.5) return;
    HD5.delete(it.n5);a.drops.remove(it);a.drops.near===it&&(a.drops.near=null);N5X('q5',{i:it.n5,pid:by});
  }
  function pk5(it){// 어댑터 claim: 나눠 가진 바닥 총 — 방장: 모두에게 치움을 알리고 그대로 가짐 · 손님: 방장에게 'p5' (확인 'q5' 가 오면 가짐)
    if(!it||!it.n5||!N5()) return false;
    if(N5H()){HD5.delete(it.n5);N5X('q5',{i:it.n5,pid:G.coop.pid});return false;}
    const t=performance.now();if(!(t - (it.cl||0)<1e3)){it.cl=t;N5X('p5',{i:it.n5});}return true;
  }
  function sdTick(dt){if((sdT-=dt)>0||!SD5.size) return;sdT=.5;const a=AR();if(!a||!a.bound||!a.drops) return;for(const[i,q] of SD5) (!q.it||!a.drops.list.includes(q.it))&&put5(i,q);}// 손님: 내 무기 묶기(장면)로 지워진 나눠 가진 총을 다시 놓음
  const xMk=n=>n==='sweep'?inMeet(me.p)?null:MEETM:n==='c2'?me.p[2]>C2Z?null:C2K:null;
  function cq(e,d){const k=typeof e==='string'?e:e&&e.nid;k&&d>0&&HQ.set(k,(HQ.get(k)||0) + d);}// 손님: 명중을 모음 (번호 · 's'+구조물 id)
  function hqFlush(dt){hqT-=dt;if(!HQ.size||hqT>0) return;hqT=.1;const L=[],Q=[];for(const[k,d] of HQ) typeof k==='string'?Q.push([k.slice(1),+d.toFixed(1)]):L.push([k,+d.toFixed(1)]);HQ.clear();N5X('h5',{L,S:Q});}
  function fireV(e,dt,b1){// 손님: 쏘는 적 모습 — 예광탄 · 총구 불꽃 · 소리 (보이기만)
    if((e.fx-=dt)>0) return;e.fx=.11 + R()*.09;const P=e.P,a=P.aim,[o]=muz(P),d=V3.dist(o,a)||1,ms=b1?2 + R()*3:.35 + d*.03;
    const tp=b1?V3.add(a,V3.mul(nrm([R() - .5,R() - .5,R() - .5]),ms)):[a[0] + (R() - .5)*ms*2,a[1] + (R() - .6)*ms,a[2] + (R() - .5)*ms*2],dd=nrm(sub(tp,o));
    tracer(o,dd,b1?420:320);strip(()=>fx('muzzle',o,{size:.025,dir:dd}));sfx('r762',{pos:o,gain:b1?.5:.7});
  }
  function px5(R2,dt){// 손님: 방장 사진 → 적 모습 (자리 · 방향 · 자세 · 총 · 조준 · 쓰러짐) — 처음 보는 번호는 세우고 2.5초 동안 안 오면 치움
    const t=performance.now();
    for(const[n,r] of R2){
      const k=kOf(n),A=arrK(k);let e=PXM.get(n);
      if(e&&(!A.includes(e)||!PP.list.includes(e.P)&&!(e.P._q&&PP.list.includes(e.P._q)))){PXM.delete(n);e=null;}// 1.12 수갑 찬 대리는 쌍둥이가 목록에 있음
      if(t - r.ts>2500){if(e&&k!==3){PP.remove(e.P);const i=A.indexOf(e);i>=0&&A.splice(i,1);}PXM.delete(n);R2.delete(n);continue;}
      if(!e){
        if(k===3){e=E2.find(x=>x.nid===n);if(!e) continue;e.fx=0;}
        else {const P=add('nk',{p:r.p.slice(),yaw:r.yaw,gun:r.gun||'ak',seed:r.seed,pose:r.dead?'dead':r.pose,dead:r.dead});e={P,nid:n,px:1,hp:1e9,st:'hold',sb:0,thr:0,fx:0,rpg:r.gun==='rpg7'?1:0};A.push(e);}
        PXM.set(n,e);
      }
      const P=e.P,dd=H(r.p[0] - P.p[0],r.p[1] - P.p[1],r.p[2] - P.p[2]),a=mn(1,dt*12),dr=k===0&&r.aim&&!r.dead&&!e.kd&&S.scene==='out'?doorPt():null;// 1번째 전투 · 증원군 적: 내 헬기 문을 겨눔 (방장 헬기와 조금 다른 자리 — 몸 · 총 · 예광탄 모두)
      P.p=dd>4?r.p.slice():[P.p[0] + (r.p[0] - P.p[0])*a,P.p[1] + (r.p[1] - P.p[1])*a,P.p[2] + (r.p[2] - P.p[2])*a];P.yaw+=wrap((dr?yawTo(P.p,dr):r.yaw) - P.yaw)*mn(1,dt*14);
      P.vis=r.vis&&(k!==0||S.scene==='out');r.gun&&(P.gun=r.gun);// 1번째 전투 적: 바깥 장면에서만 (손님 대본이 아직 폐허 · 헬기 안이면 숨김)
      if(r.dead||e.kd){P.dead=true;P.pose='dead';P.aim=null;P.look=null;P.cuf=e.cf||r.cuf?1:0;continue;}// 1.12 cuf: 수갑 (무릎 꿇린 모습)
      P.dead=false;P.cuf=0;P.pose=r.pose;P.aim=dr||r.aim||null;P.look=P.aim;
      P.aim&&P.vis&&r.pose==='fire'&&fireV(e,dt,!!dr);
    }
  }
  const MIR=v=>Object.assign({},v,{hit:()=>{},live:()=>false});// 손님 거울 폭발물: 피해 없음 (피해는 방장의 'd5')
  const v3k=(a,y)=>Array.isArray(a)&&a.length===3&&Number.isFinite(a[0])&&Number.isFinite(a[2])&&(Number.isFinite(a[1])||y&&a[1]===null);
  function on5(t,m){// mod_coop 이 부름 (방장: h5 · 손님: k5 c5 d5 v5)
    if(t==='h5'){// 방장: 손님 명중 → 이 이야기의 피해 함수 (G.coop.by = 그 손님)
      if(!(S.mode==='gun'||S.mode==='foot')) return;
      const gp=gp5(G.coop.by);// 그 손님의 마지막 자리 (헬기 문 사수 = 제 헬기 문)
      for(const q of Array.isArray(m.L)?m.L.slice(0,40):[]){
        const e=NID.get(q&&q[0]),d=mn(4000,+(q&&q[1]));if(!e||e.P.dead||!(d>0)||!arrK(kOf(e.nid||0)).includes(e)||gp&&V3.dist(gp,e.P.p)>150) continue;// 그 손님에게서 150 m 밖의 적은 버림 (구조물은 그대로)
        const k=kOf(e.nid);
        if(k===0){e.hp-=d;if(e.hp<=0) kill1(e);else e.P.pose='hit';}
        else if(k===2){dmgX(e,d,1)||(e.P.pose='hit');}
        else dmgE2(e,d,1)||(e.P.pose='hit');
      }
      if(S.mode==='gun') for(const q of Array.isArray(m.S)?m.S.slice(0,12):[]){const k=String(q&&q[0]),d=mn(8000,+(q&&q[1]));if(!sOf(k)||!sAlive(k)||!(d>0)) continue;dmgS(k,d,null)===2&&structDown(k);}
      return;
    }
    if(t==='k5'){// 손님: 방장의 처치 → 쓰러짐 (떨군 총은 방장이 굴려 'l5' 로 — 손님은 굴리지 않음)
      const e=PXM.get(m.nid);
      if(e&&!e.kd){e.kd=1;const P=e.P;P.dead=true;P.pose='dead';P.aim=null;m.cf&&(e.cf=1,G.cuff&&G.cuff.on(P));}// 1.12 cf: 수갑
      m.by===G.coop.pid&&(S.hm=1);return;
    }
    if(t==='l5'){l5(m);return;}// 손님: 방장이 떨군 총 → 내 바닥 (같은 번호 · 자리 · 총)
    if(t==='q5'){q5(m);return;}// 손님: 방장이 정한 줍기 → 바닥에서 치움 · 주운 사람이 나면 가짐
    if(t==='p5'){p5(m);return;}// 방장: 손님이 줍겠다 → 먼저 온 사람
    if(t==='c5'){// 손님: 방장의 숫자 (처치 · 구조물 · 확장 구간 처치 · 웨이브 — 웨이브가 바뀌면 시작 탄약까지 채움)
      const b=m.b1;if(Array.isArray(b)){S.b1.kills=D.b1.kills=b[0]|0;S.b1.sd=D.b1.sd=b[1]|0;}S.b2.kills=D.b2.kills=m.b2|0;S.b3.kills=D.b3.kills=m.b3|0;
      const x=m.x;if(Array.isArray(x)&&XS.on&&XS.name===x[0]){XS.k=x[1]|0;const w=x[2]|0;if(w>XS.w&&w<9){XS.w=w;const a=AR();a&&a.bound&&a.topUp&&a.topUp();}const q=D.x[XS.name];q&&(q.kills=XS.k,q.w=XS.w + 1);}
      if(Array.isArray(m.wr)&&S.scene==='out'){const nw=m.wr.filter(id=>typeof id==='string'&&sOf(id)&&sAlive(id));for(const id of nw) nw.length>2?wreckS(id):dmgS(id,1e9,null);}
      return;
    }
    if(t==='d5'){// 손님: 방장이 판정한 피해 → 내 hurt (난이도 dmg · 방탄판 · 몸 · 머리 · 1번째 전투 피격 간격 그대로)
      if(m.k==='z'){m.near?hurt(0,1):+m.plate>0&&hurt(cl(+m.plate,0,100));}
      else hurt(cl(+m.dm||0,0,60));
      return;
    }
    if(t==='v5'){// 손님: 보이기만 (대공포 연사 · 로켓 · 수류탄)
      if(typeof m.a==='string'&&sOf(m.a)){const a=AA[m.a]||(AA[m.a]={cd:9,ft:0,tr:0,fl:0,hit:0});a.ft=1.6;a.hit=0;}
      const h=G.hazard;if(!h||h.stub) return;
      Array.isArray(m.r)&&v3k(m.r[0])&&v3k(m.r[1])&&h.rocket(m.r[0],m.r[1],MIR(HZD),{speed:cl(+m.r[2]||45,10,120)});
      Array.isArray(m.n)&&v3k(m.n[0])&&v3k(m.n[1],1)&&h.nade(m.n[0],m.n[1],MIR(HZE),{roll:1,apex:cl(+m.n[2]||3,.5,5)});
    }
  }
  function dn5(on){// 죽음 카드: 온라인 손님 = 다시 하기 대신 'n초 뒤 집결지에서 다시' · 아니면 원래 그대로 (버튼 · Enter)
    const b=ui.d&&ui.d.querySelector('button'),c=ui.d&&ui.d.querySelectorAll('small')[1];if(!b||!c) return on;
    if(on){b.style.display='none';S.dw=0;} else if(b.style.display==='none'){b.style.display='';c._t=null;c.textContent='Enter';}
    return on;
  }
  function down5(dt){// 손님 쓰러짐: 10초 뒤 방장 곁에서 다시 (누군가 서 있을 때) · 방탄판 100 · 예비 0 · 3초 무적
    const c=ui.d&&ui.d.querySelectorAll('small')[1];if(!c||ui.d.style.display!=='grid') return;
    const up=!!(G.coop.up5&&G.coop.up5());S.dw+=dt;
    const s=up?`${mx(1,Math.ceil(10 - S.dw))}초 뒤 집결지에서 다시`:'다른 사람을 기다리는 중';if(c._t!==s){c._t=s;c.textContent=s;}
    if(S.dw<10||!up) return;
    S.dead=0;S.dw=0;S.plate=100;S.spare=0;S.body=0;S.pw=0;S.red=0;S.inv=S.t + 3;ui.d.style.display='none';dn5(0);G.sfx.music('combat');
    const h=G.coop.D&&G.coop.D.RP.get(0);if(S.mode==='foot'&&h&&h.p) me.p=mcol([h.p[0] + .8,h.p[1],h.p[2] + .8],.3);
    G.lobby&&G.lobby.toast&&G.lobby.toast('집결지에서 다시 · 3초간 무적');
  }
  function n5Tick(raw,wd){if(N5H()){ex5(wd);cpRec();lj5();return;}if(!N5G()) return;hqFlush(raw);sdTick(raw);S.dead&&down5(raw);}// 매 프레임 (온라인일 때만)
  function run(dt){
    S.t+=dt;
    for(let i=wait.length - 1;i>=0;i--) if(S.t>=wait[i][0]){const f=wait[i][1];wait.splice(i,1);f();}
    for(let guard=0;S.on&&S.i<SC.length&&guard<50;guard++){
      if(xHold()){N5G()&&XS.on&&G.coop.gate(5,S.i)&&xwin();break;}// 1.06 확장 구간: 대본은 이 자리에서 기다림 · 온라인 손님 = 방장이 이 구간을 지나면 내 구간도 끝냄
      if(N5G()&&!G.coop.gate(5,S.i)) break;// 온라인 손님: 방장이 이미 지난 줄까지만
      const l=SC[S.i];
      if(l[0]==='?'){if(S.g!==l[1]){S.g=l[1];S.gt=S.t;}if(!N5G()&&!GT[l[1]]()){if(S.t>S.lineEnd + .3) showDl(0);break;}S.g=null;S.i++;continue;}
      if(S.t<S.nx) break;
      S.i++;
      if(l[0]==='@'){S.beat=l[1];D.beats.push(l[1]);continue;}
      if(l[0]==='!'){if(l[2]>.5) showDl(0),S.spk=null;act(l[1]);if(S.beat!=='end') S.nx=S.nxM=S.t + l[2];continue;}
      say(l);
   }
 }
  const OB=['intro','heli','tower','b1','jump','b2','door','b3','final','credits','end'];// 1.05 장면 번호 (stage · 무기 · 자세는 이 번호로) — 확장 장면은 바탕 장면(XB)의 번호
  const XB={b1b:'b1',rooftop:'jump',sweep:'b2',c2:'door'};
  function go(b,o){// 테스트 훅 · 다시 하기 · 이어하기: 그 장면 시작 상태로 정확히 점프 · o.cp = 체크포인트 d (다시 하기 · 이어하기)
    if(!BEATS.includes(b)||XBEATS.includes(b)&&!EXT()) b='intro';
    const n=OB.indexOf(XB[b]||b),cp=o&&o.cp&&typeof o.cp==='object'&&!Array.isArray(o.cp)?o.cp:null;
    init5();xReset(b);
    stage(Math.min(n,8));S.beat=b;S.i=XB[b]?XQ.find(q=>q.name===b).at:idx(b);S.nx=0;S.nxM=0;// 확장 장면: 대본 번호 = 그 구간이 붙잡는 자리 (idx 는 '@' 줄이 없어 -1)
    D.b1.kills=D.b1.sd=D.b2.kills=D.b2.ally=D.b3.kills=0;// 시험 숫자도 전투 숫자와 같게 (다시 하기 · 장면 점프 = 0 부터)
    if(n<=2) arms('cut');
    else if(n===3) arms('b1');
    else if(n===4) arms('cut');
    else if(n<=7) arms('foot');
    else arms('foot',{present:'k2c1'});
    if(n===5||n===6||n===7) PP.fp.on=1;
    if(n===6){S.mode='foot';S.walk=1;}
    if(n>=8){finalStage();}
    if(b==='end'){S.tk=1;end();return;}
    if(b==='credits'){// 시험 · 장면 점프: 결말이 끝난 자리 (리옥선 · 대령 · 고혁명 · 이자용 쓰러짐 · 김민철 시신 · 바닥 K7 · 3인칭 끝 구도 · 검은 화면) → 바로 엔딩 크레딧
      for(const q of ['ok','col','ko','lee']){const P=W[q];P&&Object.assign(P,{dead:true,pose:'dead',lay:1,vis:true,tgt:null,aim:null,wp:null,dp:null,look:null,lk:null});}
      S.mode='';S.walk=0;S.die=S.t - 9;S.duck={t:S.t - 9,d:99};// 쓰러진 뒤 (지속음 꺼짐)
      after3();wait.length=0;S.e3.t-=8.4;S.bk=S.bkT=1;S.i=idx('credits');S.nx=0;return;
   }
    if(XB[b]) xGo(b,cp);else if(cp) cpUse(b,cp);
    S.bk=S.bkT=n===0?1:0;
 }
  function init5(){// 공통 시작 상태
    const ov=$('ov');ov&&(ov.style.display='none');
    ui.dl=$('dl');ui.cap=$('cap');ui.ttl=$('ttl');ui.bk=$('bk');ui.end=$('end');ui.sk=$('sk');
    for(const e of [ui.cap,ui.ttl]) e&&(e.style.opacity=0);
    ui.end&&(ui.end.style.display='none');for(const k of ['t','k']) ui[k].style.opacity=0;ui.d.style.display='none';showP(0);
    G.cabin&&(G.cabin.on=false);G.village&&(G.village.on=false);
    S.on=1;S.t=0;S.wt=0;S.lineEnd=0;S.spk=null;S.line='';S.mv=0;S.bkR=2;S.g=null;S.gt=0;S.gunT=3;S.shake=0;S.hm=0;S.hintT=0;S.dip=null;S.holeL=0;S.btg=null;S.bhold=0;S.bwi=0;S.bwT=0;
    wait.length=0;showDl(0);S.tk=1;G.timeK=1;S.cd=-1;PXM.clear();HQ.clear();EXM.clear();HD5.clear();SD5.clear();CP5.clear();LJ5.clear();// 온라인: 적 모습 · 모은 명중 · 노출 · 나눠 가진 바닥 총 · 머문 자리 (장면 점프 · 다시 하기)
    S.cl=null;S.e3=null;S.okW=S.okT=null;S.k7d=0;W.me3=W.k7p=null;fpOff();ui.e&&(ui.e.style.opacity=0);
    S.rlV&&G.sfx.stop&&G.sfx.stop(S.rlV);S.endK=null;S.hitMe=0;S.rlEnd=null;S.rlV=null;S.dg=null;// 결말 판정 (endPick) · 리옥선 장전 끝 시각 · 장전 소리 · 피하기
    if(G.hazard) try {G.hazard.clear();G.hazard.owner('s5');} catch (e){}// 적 폭발물: 장면이 바뀌면 남은 탄 없음 · 이 이야기가 소유자
    S.crDone=0;S.crT0=null;G.credits&&G.credits.on&&G.credits.stop();// 엔딩 크레딧 (다시 하기 · 장면 점프 · 전사 뒤 다시 하기)
    kitOff();propOff();W.gun=null;
    G.sfx.init();G.sfx.music('calm');for(const l of LOOPS) loop(l,0);
 }
  function start(o){// o = 이어하기 체크포인트 {beat, d} (G.story.cpGet) — 전투 장면(RES)만 그 자리부터, 모르는 장면 · 망가진 d 는 처음부터
    const sc=!S.st&&G.params.get('story')==='5'&&G.params.get('scene'),j=!!(sc&&BEATS.includes(sc));S.st=1;S.jmp=j&&sc!=='intro';resetD();
    const r=!j&&o&&typeof o==='object'&&typeof o.beat==='string'&&RES().includes(o.beat)?o:null;
    if(r){go(r.beat,{cp:r.d&&typeof r.d==='object'&&!Array.isArray(r.d)?r.d:{}});return;}
    go(j?sc:'intro');
 }// S.jmp: 주소 장면 점프(?story=5&scene=…)로 들어온 판 — 결말 · 크레딧을 봐도 캠페인을 마친 것이 아님 (done 안 부름: 이어하기 저장 · 엔딩을 본 표시 그대로)
  function stop(){
    S.on=0;showDl(0);wait.length=0;S.tk=1;G.timeK=1;XS.on=0;EX.length=0;AX.length=0;G.hazard&&G.hazard.clear();
    const ru=G.ruins;if(ru){if(hasExt()) ru.ext=null;ru.on=false;}
    G.grounds&&(G.grounds.on=false,G.grounds.S&&(G.grounds.S.hole=0));palaceOff();kitOff();propOff();W.gun=null;
    PP.fp.on=0;PP.fp.kind='rok';PP.fp.aim=0;fpOff();ui.e&&(ui.e.style.opacity=0);S.cl=null;
    S.crDone=0;S.crT0=null;G.credits&&G.credits.on&&G.credits.stop();
    for(const k of ['t','k','h','p','c','d','v','m','b','g','e']) if(ui[k]){k==='t'||k==='k'||k==='v'||k==='m'||k==='b'||k==='e'?ui[k].style.opacity=0:ui[k].style.display='none';}
    for(const e of ui.mk||[]) e.style.display='none';ui.bk&&(ui.bk.style.opacity=0);ui.sk&&(ui.sk.style.display='none');
    for(const l of LOOPS) loop(l,0);
    const a=AR();if(a&&a.bound){a.bot=false;a.unbind();}S.ad='';
    G.setEnv({sunEl:34,sunAz:65,indoor:0,exposure:1});
 }
  function update(dt){
    if(!S.on) return;
    try {
      const raw=G.rawF===G.frame&&G.rawDt!=null?G.rawDt:dt;
      const ff=(G.keys.Space||G.keys.Tab||S.beat==='credits'&&G.credits&&G.credits.S.hold)&&!S.mode&&!S.walk&&S.g!=='kshot'&&S.beat!=='end'&&!(S.cl!=null&&S.die==null)?4:1,sd=raw*(N5()?G.coop.sk(ff,5):ff);// 온라인 손님 = 방장 시계에 맞춤
      if(S.tkA){const u=ss(0,1,(S.t - S.tkA.t)/S.tkA.d);S.tk=G.lerp(S.tkA.a,S.tkA.b,u);if(u>=1) S.tkA=null;}
      G.timeK=S.tk<1?S.tk:1;D.tkMin=mn(D.tkMin,S.tk);
      const wd=sd*S.tk;S.wt+=wd;
      run(sd);if(!S.on) return;
      heli(wd);npc(wd);
      if(S.beat==='b1'||S.beat==='b1b') battle1(wd);
      if(S.scene==='in') battle2(wd);
      if(XS.on) xUpdate(wd);
      chutes(wd);
      plates(wd);
      // Space 점프 (도보 · 직접 조종 · 앉지 않았을 때만) — 매 프레임 불러 Space 누름을 따라감 (컷신에서 누른 채 넘어와도 뛰지 않음)
      const k=G.keys,jo=PP.hop(me.j,wd,!!(S.cm==='fp'&&S.walk&&S.mode==='foot'&&!S.dead&&S.bk<.5&&!S.kd&&!S.bot&&(!(k.KeyC||k.ControlLeft)&&me.cr<.3||me.sl>0)&&S.cl==null&&S.die==null),null,()=>sfx('click',{gain:.7,rate:(S.scene==='in'?.2:.14) + R()*.03}));
      me.jd=jo - me.j.y;
      stepMe(wd);armsStep(wd);camera(raw);dress(wd,raw);hud(raw);
      N5()&&n5Tick(raw,wd);// 온라인 전투 (1.10)
   } catch (e){G.err('[story5] ' + (e.stack||e));}
 }
  const api=G.story5={S,go,start,stop,me,W,D,SC,E,E2,H:Hh,get on(){return !!S.on;},get bot(){return !!S.bot;},set bot(v){S.bot=!!v;},retry,fire:()=>fireK7(0),hurt,
    XS,EX,AX,XQ,XT,xwin};// 1.06 확장 시험 훅: xwin() = 지금 구간을 끝냄 (남은 적 처치 · 관문 통과 → 대본이 이어지는지)
  api.net={body:()=>{const g=S.cm==='gun';return{p:g?hm(DOOR_P):me.p,yaw:g?ME1.yaw:me.yaw,pit:g?ME1.pit:me.pit,eh:me.eh,cr:me.cr,run:!!(S.run&&!(me.cr>.5)||me.sl>0),mv:S.mv||0,fp:S.cm==='fp'||g,dead:!!S.dead};},clock(t){typeof t==='number'&&isFinite(t)&&t>S.t&&(S.t=t);},beat:()=>S.beat,// 온라인 (mod_coop): 내 병사 (헬기 문 사수 = 내 헬기 문 — 방장의 로켓 · 대공포 · 'h5' 거리) · 늦게 온 사람 시계 · 지금 장면
    L:L5,px:px5,on:on5,cnt:cnt5,PXM,ad:k=>k==='b1'?adB1():adFoot(),// 1.10 전투: 사진의 적 (방장) · 적 모습 (손님) · 메시지 · 숫자 · ad = 시험 훅 (게임이 쓰는 그 명중 함수)
    HD5,SD5,rk:(o,tg)=>{N5H()&&G.hazard&&rpgGo(o,tg,XT.b1b.speed);},// 1.11 시험 훅: 나눠 가진 바닥 총 (방장 · 손님) · rk = 적 RPG 사수와 같은 발사 (방장)
    cuff(nid,by,p){if(S.mode!=='foot'||!Array.isArray(p)) return 0;const e=E2.find(x=>x.nid===nid)||EX.find(x=>x.nid===nid);// 1.12 방장: 손님의 수갑 — 살아 있는 걸어서 전투 적 (부하 아님) · 그 손님의 마지막 자리에서 3 m 안
      if(!e||e.P.dead||e.px||e.hench||dxz(e.P.p,p)>3||ab(e.P.p[1] - p[1])>2) return 0;return cuff5(e);}};
  api.dif={hurt:(d,b,s)=>hurt(d,b,s),p1:d=>p1(d),pAA:()=>pAA(),p2:(b,d)=>p2(b,d),react:lo=>react(lo)};// 테스트 훅 (verify_diff): 게임이 쓰는 바로 그 함수
  api.endPick=endPick;// 결말 판정 endPick('good'|'bad') · 결과 S.endK (온라인: 손님은 방장의 결과로)
  G.register('story5',{
    init(){
      G.css(`#s5t,#s5k,#s5h,#s5p,#s5c,#s5d,#s5v,#s5m,#s5b,#s5g,#s5e{position:absolute}
#s5t{inset:0;display:grid;place-content:center;text-align:center;color:#ebe4d8;opacity:0;transition:opacity 1.4s;pointer-events:none}
#s5t small{font:400 max(11px,1.9vh) system-ui;letter-spacing:.55em;color:#a9a196}#s5t b{display:block;font:800 6vh system-ui;letter-spacing:.12em;margin:.4em 0;color:#fff;padding:0 3vw}
#s5k{left:5vw;top:17vh;max-width:min(560px,70vw);font:400 max(11px,1.6vh)/1.5 system-ui;color:#c8d0d8;text-shadow:0 1px 4px #000;opacity:0;transition:opacity 1s;pointer-events:none}
#s5h{inset:0;display:none;color:#fff;font-family:system-ui,sans-serif;text-shadow:0 1px 3px #000c;pointer-events:none}
#s5o{position:absolute;left:5vw;top:13vh;font:600 max(13px,2.1vh) system-ui;letter-spacing:.06em;color:#f2e6c4;text-shadow:0 1px 5px #000}
#s5n{position:absolute;left:50%;top:3vh;transform:translateX(-50%);font:600 max(13px,1.9vh) system-ui;letter-spacing:.08em;white-space:nowrap}#s5n span{color:#cdd6e0;font-weight:400}#s5n b{font-size:1.35em}#s5n i{display:inline-block;width:1.4em}
#s5hp,#s5ht{position:absolute;bottom:6vh;width:150px;height:8px;background:#0008;border-radius:4px;box-shadow:0 0 0 1px #fff4}#s5hp{left:4vw}#s5ht{right:4vw}
#s5hp i,#s5ht i{position:absolute;inset:0 auto 0 0;border-radius:4px}#s5hp i{background:linear-gradient(90deg,#aab3bb,#fff)}#s5ht i{background:linear-gradient(90deg,#ffd27a,#ff5a3a)}
#s5ht span{position:absolute;top:13px;right:0;font-size:12px;letter-spacing:.3em;color:#ccd;white-space:nowrap}
#s5hp b{position:absolute;bottom:12px;left:0;font-size:30px}#s5hp small{position:absolute;top:13px;left:0;font-size:12px;letter-spacing:.3em;color:#ccd}
#s5hp u{position:absolute;bottom:14px;right:0;display:flex;gap:5px}#s5hp s{width:12px;height:16px;border:2px solid #fff;border-radius:2px 2px 6px 6px;background:#fffc}#s5hp s.e{background:0;opacity:.3}
#s5hp.a i{background:#fb3}#s5hp.a b{color:#fb3}#s5hp.z{box-shadow:0 0 0 2px #fff;animation:s5pu .5s infinite alternate}#s5hp em{position:absolute;top:13px;left:0;white-space:nowrap;font:700 15px system-ui;letter-spacing:.1em;font-style:normal}
#s5a{position:absolute;left:50%;top:30%;transform:translateX(-50%);padding:.3em 1em;border:2px solid #fb3;border-radius:6px;background:#000a;color:#fb3;font:700 24px system-ui;letter-spacing:.12em;white-space:nowrap;display:none;animation:s5pu .45s infinite alternate}#s5a.n{border-color:#fff;color:#fff}#s5a.r{animation:none;border-color:#fff8;color:#fff}@keyframes s5pu{to{opacity:.55}}
#s5ht.oh span{color:#ff6a4a;font-weight:700;animation:s5bl .5s steps(2) infinite}@keyframes s5bl{50%{opacity:.25}}
#s5x{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#fffc;box-shadow:0 0 2px #000}
#s5x.g{width:26px;height:26px;margin:-15px;background:none;border:2px solid #fffa;box-shadow:0 0 3px #000,inset 0 0 2px #000}
#s5hm{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px;border:2px solid #fff;border-width:0 2px;transform:rotate(45deg);opacity:0;clip-path:polygon(0 0,35% 0,35% 100%,0 100%,0 0,100% 0,100% 100%,65% 100%,65% 0)}
.s5mk{position:absolute;display:none;width:10px;height:10px;margin:-7px;border:2px solid #ffb46e;transform:rotate(45deg);box-shadow:0 0 4px #000,inset 0 0 3px #fff8;pointer-events:none}
#s5g{transform:translate(-50%,-100%);text-align:center;font:600 max(11px,1.4vh) system-ui;color:#f2e6c4cc;text-shadow:0 1px 3px #000;display:none;pointer-events:none}#s5g i{display:block;width:.8vh;height:.8vh;margin:0 auto .5vh;border:2px solid #f2e6c4aa;transform:rotate(45deg)}
#s5p{left:50%;top:76%;transform:translateX(-50%);padding:.35em 1.3em;font:700 max(16px,2.6vh) system-ui;letter-spacing:.1em;color:#fff;background:#000b;border:1px solid #fff6;border-radius:4px;display:none;pointer-events:auto;cursor:pointer}#s5p small{font-size:.6em;color:#cdd6e0;margin-left:.6em;letter-spacing:.05em}
#s5c{transform:translate(-50%,-100%);text-align:center;color:#ff6a4a;display:none;text-shadow:0 0 6px #000,0 1px 3px #000;pointer-events:none}#s5c small{display:block;font:600 11px system-ui;letter-spacing:.3em;color:#ffd0c0}#s5c b{font:800 34px ui-monospace,Menlo,Consolas,monospace}
#s5v{inset:0;opacity:0;pointer-events:none;background:radial-gradient(#a0000000 40%,#a0000044 70%,#7a0000c0)}
#s5m{inset:0;opacity:0;pointer-events:none;transition:opacity 1s;background:radial-gradient(#0000 42%,#0006 78%,#000c)}
#s5e{inset:0;opacity:0;pointer-events:none;background:radial-gradient(ellipse 66% 62% at 50% 56%,#0000 34%,#000a 74%,#000 100%)}
#s5b{inset:0;opacity:0;pointer-events:none;background:radial-gradient(#fffc 0,#efe6d6bb 45%,#cfc4b099)}
#s5d{inset:0;display:none;place-content:center;justify-items:center;background:radial-gradient(#0006,#000d);pointer-events:auto;color:#fff;font-family:system-ui}#s5d b{font-size:clamp(44px,8vw,100px);letter-spacing:.4em;margin-right:-.4em}#s5d small{font-size:16px;color:#bbb}#s5d button.t{font-size:15px;padding:.4em 1.6em;margin-top:1.6em;background:#0000;color:#ddd;border:1px solid #fff6;box-shadow:none}#s5d button{margin:1.2em 0 .6em;padding:.35em 2.4em;font:800 clamp(22px,3vw,40px) system-ui;letter-spacing:.4em;color:#111;background:#fff;border:0;border-radius:8px;cursor:pointer}`);
      ui.v=G.el('div',{id:'s5v'});ui.m=G.el('div',{id:'s5m'});ui.e=G.el('div',{id:'s5e'});ui.b=G.el('div',{id:'s5b'});
      ui.t=G.el('div',{id:'s5t',innerHTML:'<small>스토리 5</small><b>주석궁 외부, 폐허가 된 서강시 : 복수</b><small>대한민국편</small>'});
      ui.k=G.el('div',{id:'s5k'});
      ui.h=G.el('div',{id:'s5h',innerHTML:'<div id=s5o></div><div id=s5n></div><div id=s5x></div><div id=s5hm></div><div id=s5hp></div><div id=s5a></div><div id=s5ht><i></i><span>총열 온도</span></div>'});
      ui.o=ui.h.querySelector('#s5o');ui.n=ui.h.querySelector('#s5n');ui.x=ui.h.querySelector('#s5x');ui.hm=ui.h.querySelector('#s5hm');
      ui.hp=ui.h.querySelector('#s5hp');ui.pa=ui.h.querySelector('#s5a');ui.ht=ui.h.querySelector('#s5ht');ui.hti=ui.ht.querySelector('i');ui.htl=ui.ht.querySelector('span');
      ui.mk=[0,1,2,3].map(()=>G.el('div',{className:'s5mk'}));
      ui.g=G.el('div',{id:'s5g',innerHTML:'<i></i><span></span>'});
      ui.c=G.el('div',{id:'s5c',innerHTML:'<small>시한폭탄</small><b>10</b>'});
      ui.p=G.el('div',{id:'s5p',innerHTML:'<span>쏴라!</span><small>[클릭]</small><i></i>'});ui.p.dataset.k='Enter';ui.pt=ui.p.querySelector('i');
      G.css('#s5p i{position:absolute;left:0;right:0;bottom:0;height:3px;background:#ff6a4a;transform-origin:0 50%}');// 결말 K7: 남은 시간 막대
      ui.p.addEventListener('click',e=>{e.stopPropagation();fireK7(0);});
      ui.d=G.el('div',{id:'s5d',innerHTML:'<b>전사</b><small>김민철 하사가 쓰러졌다</small><button>다시 하기</button><small>Enter</small><button class=t>처음 화면</button>'});
      ui.d.querySelector('button').onclick=()=>{retry();G.canvas.requestPointerLock&&G.canvas.requestPointerLock();};
      ui.d.querySelector('.t').onclick=()=>{ui.d.style.display='none';G.story&&G.story.title?G.story.title():(stop(),location.reload());};
      if(G.params.has('nohud')) for(const k of ['t','k','h']) ui[k].style.visibility='hidden';
      G.canvas.addEventListener('click',()=>{S.on&&S.beat!=='end'&&S.beat!=='credits'&&!S.dead&&G.canvas.requestPointerLock&&G.canvas.requestPointerLock();});
      addEventListener('contextmenu',e=>S.on&&e.preventDefault());
      addEventListener('mousemove',e=>{
        if(!S.on||S.dead||!(document.pointerLockElement===G.canvas||e.buttons)) return;
        const a=AR(),sn=a&&a.bound?a.view.sens:1,k=.0022*sn,mxv=e.movementX||0,myv=e.movementY||0;
        // 좌우는 어느 시점이나 한 바퀴 (wrap: −π…π) · 위아래만 한계 — 문 사수는 선회 한계(TRV)에서 걸림: 조금 넘게 밀면 총과 함께 멈추고 (사격 계속)
        //   한계 밖으로 .3 rad 만큼 더 밀면 총에서 손을 떼고 시점만 돎 (gunSync) · 한계 안으로 돌아오면 다시 잡음
        if(S.cm==='gun'){const y=S.ry - mxv*k;
          if(!S.ho&&ab(y)>TRV&&(S.pu+=ab(y) - TRV)<.3) S.ry=y>0?TRV:-TRV;
          else {!S.ho&&ab(y)>TRV&&!S.gs&&(S.gs=y>0?1:-1);S.ry=wrap(y);if(ab(S.ry)<=TRV) S.pu=0;}
          S.rp=cl(S.rp - myv*k,-1.15,.3);}
        else if(S.cm==='ride'){S.ry=wrap(S.ry - mxv*k);S.rp=cl(S.rp - myv*k,S.rc[0],S.rc[1]);}
        else if(S.cm==='chute'){S.ry=wrap(S.ry - mxv*k);S.rp=cl(S.rp - myv*k,-1.3,1.1);}
        else if(S.cm==='fp'&&S.die==null&&S.cl==null){me.yaw-=mxv*k;me.pit=cl(me.pit - myv*k,-1.3,1.3);me.sw[0]=cl(me.sw[0] - mxv*.002,-.3,.3);me.sw[1]=cl(me.sw[1] + myv*.002,-.3,.3);}
        else return;
        S.mv=2.5;
     });
      addEventListener('keydown',e=>{
        if(!S.on) return;
        if(e.code==='Enter'&&S.dead){retry();return;}
        if(e.code==='Enter'&&S.g==='kshot') fireK7(0);
     });
      addEventListener('mousedown',e=>{if(S.on&&e.button===0&&S.g==='kshot') fireK7(0);});
      const sk=$('sk');sk&&sk.addEventListener('click',()=>{if(S.on&&!S.mode&&!S.walk&&!N5G()){S.nx=mx(S.nxM,mn(S.nx,S.t));S.lineEnd=mn(S.lineEnd,S.t);N5H()&&G.coop.skip(5,S.line);}});// 온라인: 방장만
   },
    update
 },'story');
  G.mode==='story'&&G.order.unshift(G.order.pop());// update 를 앞으로: 인물 · 폐허 · 주석궁 · 외부보다 먼저
}
