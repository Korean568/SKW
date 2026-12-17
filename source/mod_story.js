'use strict';
/* STORY — 홈(캠페인 · 온라인) · 캠페인(장 넘김 카드 · 이어하기 저장) · 스토리 1: 컷신 · 자동 대사 · 전투 인계 */
{
  const C=G.cabin,PP=G.people,sin=Math.sin,cos=Math.cos,PI=Math.PI,cl=G.clamp,R=Math.random;
  const wrp=a=>Math.atan2(sin(a),cos(a));// 각도 −π…π (시점 한 바퀴: 짧은 쪽으로 돌기)
  const NG=()=>!!(G.coop&&G.coop.on),NGG=()=>NG()&&!G.coop.host;// 1.07 온라인: 방 안 · 손님 (혼자 할 때는 모든 갈림길이 원래 식 그대로)
  // [화자,대사] / '*' 해설 / '#' 장면 제목 / '!' 연출(글자 없음),대기초 / '@' 장면
  G.STORY=[
    ['@','cruise'],['!','ext',1.2],
    ['*','주인공 김민철 하사는 마스크 대령과 박창원 중위, 이자용 병장, 신영호 상병, 김전부 일병과 함께 휴가를 내고 비행기를 탄다.'],
    ['!','seat',.4],['#','이륙 15분 후'],
    ['@','talk'],
    ['김민철','아 드디어 휴가다!!'],['마스크 대령','그게 그렇게 좋냐?'],['김민철','뼈가 으스러지게 훈련하는 것보단 낫죠.'],
    ['마스크 대령','야 그런데 그러고 보니 김전부는 오자마자 휴가냐'],['김전부','아닙니다! 전 군대에 온지 7개월이나 지났단 말입니다!'],
    ['마스크 대령','하하하 그래.'],['마스크 대령','맞는말이긴 하지.'],
    ['박창원','전 화장실 좀 다녀올게요.'],['!','lav',2.6],
    ['마스크 대령','난 좀 자야겠군.'],['!','sleep',1.6],
    ['김전부','저는 뉴스나 볼게요.'],['!','tv',3],
    ['@','hit'],['!','missile',3.6],['!','boom',3],
    ['@','fall'],['!','fall',1.1],
    ['박창원','무슨일입니까?'],['마스크 대령','나도 몰라!'],['김민철','아니 이게 무슨..'],['신영호','추락한다!'],
    ['김민철','이제 어떻게합니까?'],['박창원','몰라!'],['김민철','이런 젠장 환장하겠네 시X!'],
    ['마스크 대령','야 그래도 이륙한지 20분 밖에 안 지났으니 괜찮을 거야!'],
    ['!','gear',5.5],['!','seat',.5],
    ['마스크 대령','이게 무슨 소리야?'],['이자용','모르겠습니다!'],['박창원','아 t***f 환장하겠네!!'],['마스크 대령','이런 젠장!'],
    ['@','news'],['!','news',1.6],
    ['뉴스 앵커','속보입니다. 일주일전, 리충성이라는 인민군이 김준호 국무위원장을 살해했습니다. 이것으로 인해 대한민국 공격이 우려되며...'],
    ['!','seat',.4],['박창원','야 김민철!'],['김민철','옙!'],['박창원','김전부는?'],['!','glance',0],['김민철','전사했습니다..'],['박창원','이런 t***f! 벌써 뒤졌어?'],
    ['@','crash'],['!','approach',4.6],['!','impact',3.4],['!','wake',3.2],
    ['@','board'],['!','storm',2.6],['마스크 대령','저기 북한ㅅㄲ들이다!'],['박창원','저 🐶ㅅㄲ들!! 복수할거다!!'],['!','level',2.2],
    ['@','fight'],['!','fight',.3],
    ['박창원','돌격!!'],['김민철','죽어라!!'],['마스크 대령','돌격하라!!'],['김민철','저 t***f놈들의 두개골을 박살내주마!!!'],['박창원','뒤져라 이 🐶씹ㅅㄲ들아!!'],['신영호','뒤져!!!'],
    ['!','hold',0],
  ];
  const BEATS=['cruise','talk','hit','fall','news','crash','board','fight','tail','defend','end'];
  // 1.06 확장 (CONTRACT v9 · WP-B): 새 장면 = 대본 줄 없음 (G.STORY 그대로) — 전투(mod_fps) 안의 구간 · ?ext=0 이면 없음 (1.05 흐름)
  const XBEATS=['tail','defend'];
  const EXT=()=>G.params.get('ext')!=='0';
  const RESUME=['fight','tail','defend'];// 이어하기로 들어갈 수 있는 장면 (컷신은 없음)
  const HOLD=G.STORY.findIndex(l=>l[0]==='!'&&l[1]==='hold');// 65: 대본 끝 ['!','hold',0] — 새 장면은 여기서 (대사를 다시 읽지 않음)
  const who={'마스크 대령':'col','박창원':'park','김전부':'jb','이자용':'lee','신영호':'shin','김민철':'me'};
  const COL={'김민철':'#8fd0ff','마스크 대령':'#ffb46e','박창원':'#9be38f','김전부':'#f3dd72','이자용':'#d6a6ff','신영호':'#ff9191','뉴스 앵커':'#d8dde6'};
  // cm 카메라: title·ext·seat·scr(모니터)·stand·fps / fm 비행: 0 순항·1 강하·2 접근·3 현장
  const S={on:0,beat:'title',line:-1,t:0,i:0,nx:0,cm:'title',ex:'title',et:0,fm:0,ft:0,y:3200,z:0,sh:0,yaw:.3,pit:-.05,mv:0,spk:null,fix:null,kills:0,fb:0,blk:0,veil:0};
  const W={},ui={},EN=[],wait=[];
  const seatP=(r,c)=>C.seat(r,c).p;
  const sit=(k,r,c,seed,pose='sit')=>PP.add(k,{p:seatP(r,c).slice(),yaw:0,pose,M:C.M,seed});
  const later=(s,f)=>wait.push([S.t + s,f]);
  const fpsOK=()=>G.fps&&typeof G.fps.start==='function';
  const LK=typeof THREE3!=='undefined'?.2:1,L=(p,rgb,I,r)=>G.addLight(p,rgb,I*4*LK,r,2*Math.max(G.dt,1e-3));// 한 프레임 유지 점광 (수명 감쇠 보정 ×4) · 엔진 3: 물리 감쇠 (1/d², K_LIGHT) 는 가까이서 옛 (1−d/r)² 보다 훨씬 밝음 → ×.2
  function walk(P,pts,sp,done){P.wp=pts;P.sp=sp;P.done=done;P.pose=sp>2?'run':'walk';P.vis=true;}

  /* ── 뉴스 화면 (512×288 캔버스 → 좌석 모니터) ── */
  const cv=document.createElement('canvas');cv.width=512;cv.height=288;const x=cv.getContext('2d',{willReadFrequently:true});// CPU 캔버스: 좌석 화면 업로드가 어느 경로든 안정적
  const F=(c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(a,b,w,h)};
  const fit=(s,w)=>{const v=G.tr(s);if(v!==s){const m=x.measureText(v).width;if(m>w) x.font=x.font.replace(/\d+px/,p=>Math.floor(parseFloat(p)*w/m) + 'px');}return v;};// 번역된 글자만 폭에 맞춰 줄임 (한국어는 그대로)
  function news(){
    const t=S.t,g=x.createLinearGradient(0,0,512,288);
    g.addColorStop(0,'#0a1a36');g.addColorStop(1,'#173a6a');x.fillStyle=g;x.fillRect(0,0,512,288);
    x.strokeStyle='#2f5d9a55';x.lineWidth=1;for(let i=0;i<9;i++){x.beginPath();x.arc(400,120,18 + i*16,0,7);x.stroke();}
    F('#0c2347',300,40,190,120);F('#1d4c86',306,46,178,108);
    x.fillStyle='#5f8fc4';x.beginPath();x.moveTo(380,54);x.bezierCurveTo(420,60,410,92,430,110);x.bezierCurveTo(424,140,392,150,378,146);x.bezierCurveTo(390,120,366,100,372,80);x.fill();
    x.fillStyle=`rgba(255,40,40,${.6 + .4 * sin(t * 6)})`;x.beginPath();x.arc(384,86,5,0,7);x.fill();
    x.fillStyle='#121a26';x.beginPath();x.ellipse(150,250,105,70,0,PI,0);x.fill();
    x.fillStyle='#e9e9ee';x.beginPath();x.moveTo(135,182);x.lineTo(165,182);x.lineTo(150,230);x.fill();F('#a01c1c',146,186,8,34);
    F('#c99a7c',138,150,24,36);x.beginPath();x.ellipse(150,128,30,38,0,0,7);x.fill();
    x.fillStyle='#1b1414';x.beginPath();x.ellipse(150,104,32,22,0,PI*.95,PI*2.05);x.fill();
    F('#c4161c',0,196,98,44);x.fillStyle='#fff';x.font='900 30px sans-serif';x.fillText(fit('속보',78),14,229);
    F('#f4f4f4',98,196,414,44);x.fillStyle='#111';x.font='800 21px sans-serif';x.fillText(fit('인민군 리충성, 김준호 국무위원장 살해',394),110,226);
    F('#081226',0,240,512,48);x.fillStyle='#ffd34a';x.font='700 17px sans-serif';
    const tk='대한민국 공격 우려 · 대북 경계태세 격상 · 국방부 긴급회의 · ',tt=G.tr(tk);
    x.fillText(tt,512 - (t*60 % (tt===tk?1100:Math.max(1100,x.measureText(tt).width + 530))),270);
    F('#c4161c',14,14,58,24);x.fillStyle='#fff';x.font='800 15px sans-serif';x.fillText('LIVE',24,32);
    x.fillStyle='#cfe0ff';x.fillText(G.tr('SKW 뉴스'),82,32);
    C.screen(cv);
 }

  /* ── 배치 ── */
  function stage(){// 좌석: 김민철 13D · 대령 13C · 박창원 12C · 김전부 12A(왼쪽 창가 = 피격 벽) · 이자용 14C · 신영호 14D
    PP.clear();EN.length=0;wait.length=0;
    Object.assign(C.S,{hole:0,masks:0,power:1,crash:0,tv:0,gear:1,gearDown:0});
    W.col=sit('mask',13,'C',3);W.park=sit('rok',12,'C',5);W.jb=sit('rok',12,'A',7);W.lee=sit('rok',14,'C',9);W.shin=sit('rok',14,'D',11);
    W.civ=[[9,'B',2],[9,'E',4],[7,'A',6],[6,'D',8],[16,'F',10],[17,'B',12],[10,'F',14],[20,'E',16],[4,'C',18],[15,'A',20],[11,'E',22]].map(([r,c,s])=>sit('civ',r,c,s));
    Object.assign(S,{fm:0,y:3200,sh:0,fix:null,fb:0,blk:0,veil:0,spk:null});G.setEnv({cloud:.7,cloudBase:1000,cloudTop:3000,haze:.3,indoor:1});
    news();
 }
  function prep(b){// 장면 시작 상태를 누적 적용 (go() 용)
    const n=BEATS.indexOf(b);stage();
    if(n>=2){act('lav');wait.length=0;W.park.vis=false;W.park.wp=null;W.col.pose='sleep';C.S.tv=1;}
    if(n>=3){boomState();S.fm=1;S.ft=0;S.y=3150;for(const k of ['col','lee','shin']) W[k].pose='sit';}
    if(n>=4){C.S.gear=0;S.y=900;seatPark();}
    if(n>=6){crashState();S.blk=0;squadUp(1);}
    if(n>=7){storm();level();}
 }
  function seatPark(){const P=W.park;P.wp=null;P.vis=true;P.p=seatP(12,'C').slice();P.yaw=0;P.pose='sit';}
  function boomState(){
    Object.assign(C.S,{hole:1,masks:1,power:.45,tv:1});W.jb.vis=false;S.sh=.5;
    W.civ.forEach((P,i)=>P.pose=i % 3?'brace':'sit');
 }
  function crashState(){
    const s=C.K.site;S.fm=3;C.place(s.pos,s.yaw,s.pitch,s.roll);Object.assign(C.S,{crash:1,hole:1,masks:1,power:.25,tv:0,gear:0});
    G.setEnv({cloud:.55,cloudBase:1500,cloudTop:3500,haze:.45});
    W.civ.forEach((P,i)=>{if(i>6) PP.remove(P);else P.pose=i % 2?'dead':'brace';});W.civ.length=7;
 }
  const SQ={col:[.5,3.3,2.4],park:[0,4.9,2.9],lee:[0,.4,2.2],shin:[-.05,-.6,2]};// 추락 후 분대 위치 (통로)
  function squadUp(now){
    for(const k in SQ){const P=W[k],q=SQ[k];if(!now){later(.4 + R()*1.2,()=>squadUp1(P,q));continue;} squadUp1(P,q);}
 }
  function squadUp1(P,q){P.vis=true;P.wp=null;P.p=[q[0],0,q[1]];P.yaw=q[2] - PI + .3;P.pose='stand';P.gun='pistol';}
  function storm(){// 북한군: 구멍 밖 · 앞문 · 꼬리 절단부 · 창밖 들판
    for(const P of EN) PP.remove(P);EN.length=0;
    const n=(NG()?G.coop.QL:G.Q.level)?18:12,M=C.M;// 온라인: 방 전체 등급 (모두 같은 수)
    for(let i=0;i<n;i++){
      let p,k=i % 4;
      if(k===0) p=C.w([3.2 + (i % 3)*1.1,0,1.4 + (i*.9) % 3.2]);
      else if(k===1) p=C.w([(i % 2?1.1:-1.1)*(i<8?1:.2),0,13.6 - (i % 3)*.4]);
      else if(k===2) p=C.w([(i % 3 - 1)*.6,0,-5.4 - (i % 2)*.7]);
      else p=C.w([7 + (i*2.3) % 11,0,-4 + (i*3.7) % 16]);
      if(k===0||k===3) p[1]=C.ground(p[0],p[2]);
      const P=PP.add('nk',{p,yaw:0,pose:'stand',gun:'ak',seed:40 + i});P.vis=false;P.k=k;EN.push(P);
      later(.15*i,()=>P.vis=true);
   }
    S.fix=[2.4,1.2,3.4];
 }
  function level(){// (북한군 50명이 총을 겨눈다) · 분대도 무기를 든다
    for(const P of EN){P.vis=true;P.pose='aim';P.aim=C.w([0,1.4,1.55]);}
    for(const k in SQ){const P=W[k];P.pose='aim';P.aim=EN.length?PP.eye(EN[(k.length*3) % EN.length]):null;}
 }

  /* ── 연출 ── */
  function act(a,arg){
    const P=W.park;
    if(a==='ext'){S.cm='ext';S.ex='cruise';S.et=0;}
    if(a==='seat'){S.cm='seat';S.fix=null;}
    if(a==='lav'){// (화장실로 간다) — 일어나 통로를 따라 뒤쪽 화장실로
      P.pose='stand';P.p=[.14,0,2.95];P.yaw=-.8;
      later(.7,()=>walk(P,[[0,2.3],[0,-12.4],[.3,-12.95]],1.15,Q=>Q.vis=false));
   }
    if(a==='sleep'){W.col.pose='sleep';}
    if(a==='tv'){C.S.tv=1;W.jb.look=null;}
    if(a==='missile'){S.cm='ext';S.ex='missile';S.et=0;G.sfx.play('missile');G.sfx.loop('missile',1,{gain:.5});}
    if(a==='boom'){// (큰 폭발 · 김전부 자리 벽이 터진다)
      G.sfx.loop('missile',0);S.cm='seat';S.yaw=.95;S.pit=0;S.mv=0;
      boomState();S.sh=1.4;S.fix=C.K.hole;P.vis=false;P.wp=null;
      const h=C.w(C.K.hole);G.fx.burst('explosion',h,{size:1.4});G.fx.burst('flash',h,{size:1});G.post.flash(2.2);S.bt=G.time;
      G.sfx.play('explosion',{gain:1.6});G.sfx.play('crash');G.sfx.loop('wind',1,{gain:.7});G.sfx.loop('siren',1,{gain:.2});
      for(const k of ['col','lee','shin']) W[k].pose='brace';
      S.fm=1;S.ft=0;S.boomT=S.t;
   }
    if(a==='fall'){// (화장실에서 나와 자리로 오다 흔들림에 넘어진다)
      S.fix=null;for(const k of ['col','lee','shin']) W[k].pose='sit';
      P.vis=true;P.p=[.1,0,1.3];P.yaw=0;walk(P,[[.1,2.4]],1.6,Q=>{Q.pose='stumble';S.sh=1.1;G.sfx.play('hit');later(3,()=>walk(Q,[[.1,2.9]],.8,seatPark));});
   }
    if(a==='gear'){// (랜딩기어가 떨어져 나간다)
      S.cm='ext';S.ex='gear';S.et=0;C.S.gearDown=1;
      later(1.6,()=>{C.S.gear=0;S.sh=1.6;G.sfx.play('explosion',{gain:1.2});G.fx.burst('hit',C.w([0,-2.6,2]),{size:3});});
   }
    if(a==='news'){S.cm='scr';C.S.tv=1;}
    if(a==='glance') S.fix=C.K.hole;
    if(a==='approach'){S.cm='seat';S.fm=2;S.ft=0;S.yaw=1.05;S.pit=-.12;S.fix=[6,-1.5,5];S.spk=null;for(const k of ['col','lee','shin','park']) W[k].pose='brace';}
    if(a==='impact'){// 충돌 → 섬광 → 암전 · 이명
      G.post.flash(3);G.sfx.play('crash',{gain:1.5});G.sfx.play('explosion',{gain:1.5});G.sfx.play('ring');
      for(const k of ['engine','wind','siren','cabin']) G.sfx.loop(k,0);
      S.blk=1;S.sh=2;later(.35,()=>{crashState();S.cm='seat';S.yaw=.7;S.pit=-.05;});
   }
    if(a==='wake'){S.blkT=1;squadUp(0);G.sfx.music('off');}
    if(a==='storm'){S.cm='stand';S.yaw=.55;S.pit=-.02;storm();G.sfx.play('alert');}
    if(a==='level'){level();G.sfx.play('click');}
    if(a==='fight') fight();
    if(a==='hold') S.nx=1e9;
 }
  function fight(o){// o (1.06): {seg:'fight'|'tail'|'defend', cp: 체크포인트 d} — 없으면 1.05 그대로 (전투 시작 = k0)
    o=o||{};S.cm='fps';S.fix=null;G.sfx.music('combat');
    const allies=['col','park','lee','shin'].map(k=>W[k]);
    if(fpsOK()){
      for(const P of EN) PP.remove(P);EN.length=0;
      const cp=o.cp||S.cp,seg=o.seg||'fight';S.cp=0;// 체크포인트(예비 방탄판 없이 전사) → 전투 시작부터 다시 · 객체 = 이어하기 · 구간
      // onSeg: 구간이 바뀌거나 중간 체크포인트 (전투 25명 · 꼬리 · 사수 · 공격 4) → 장면 이름 + G.story.cp (캠페인이면 저장 + 알림)
      try {G.fps.start({pos:C.w(NG()?G.coop.at('spawn'):[0,0,1.6]),eye:C.w(NG()?G.coop.at('eye'):[0,1.62,1.6]),yaw:C.K.site.yaw,allies,total:50,onEnd:end,cp,seg,ext:EXT(),onRetry:()=>{go('fight');S.cp=1;},
        onSeg:(b,d)=>{if(S.beat==='end') return;S.beat=b;cp1(b,d);}});
        if(seg==='fight'&&!(cp&&typeof cp==='object')) cp1('fight',{k:0});// k0: 전투 시작 (이어하기 = 1.05 길 go('fight') — 함성 다시)
     }
      catch (e){G.err('[story] fps.start ' + e);S.fb=1;S.cm='stand';}
   } else {S.fb=1;S.cm='stand';} // 전투 모듈이 없을 때: 분대가 자동으로 소탕 → 승리
 }
  function cp1(b,d){try {G.story.cp(1,b,d)&&G.story.cpToast();} catch (e){G.err('[story] cp ' + e);}}// 체크포인트 (캠페인 스토리 1 일 때만 저장 · 알림)
  function fallback(dt){
    S.fbt=(S.fbt||0) + dt;
    const live=EN.filter(P=>!P.dead);
    for(const k in SQ){const P=W[k];if(live.length){P.pose='fire';P.aim=PP.eye(live[0]);} else P.pose='stand';}
    if(S.fbt>.7&&live.length){S.fbt=0;const P=live[0];P.dead=true;P.pose='dead';S.kills++;G.sfx.play('pistol');G.sfx.play('gun');G.fx.burst('muzzle',PP.muzzle(W.park),{size:.5});}
    if(!live.length&&S.fbt>2) end(true);
 }
  function end(win,nk){// nk (온라인 손님): 방장이 센 처치 수 {k, rn}
    if(S.beat==='end') return;
    S.beat='end';S.win=win;S.cm=S.cm==='fps'?'stand':S.cm;S.fb=0;S.nx=1e9;showDl(0);
    try {fpsOK()&&G.fps.on&&G.fps.stop&&G.fps.stop();} catch (e){G.err('[story] fps.stop ' + e);}
    G.hazard&&G.hazard.clear();
    const F1=fpsOK()&&G.fps,sf=F1&&F1.D&&F1.D.seg&&F1.D.seg.fight,k=nk?nk.k:(sf?sf.kills:F1&&F1.S&&F1.S.kills)||S.kills,rn=nk?nk.rn:win&&F1&&F1.rein&&F1.rein();
    NG()&&G.coop.host&&G.coop.emit('end',{n:1,win,k,rn});// 온라인 방장: 손님도 같은 카드 (같은 숫자)// 사살 = 1차 공격(전투 구간)의 처치 · 1.06 증원 = 꼬리 + 사수 구간
    document.pointerLockElement&&document.exitPointerLock();
    G.sfx.music(win?'calm':'off');
    const kl=`<p>사살한 북한군 <b>${k}</b> / 50</p>` + (rn?`<p>증원 북한군 <b>${rn.k}</b> / ${rn.n}</p>`:'');
    if(win&&next(1,kl)) return;// 캠페인: 끝 카드 대신 장 넘김 카드 → 스토리 2
    ui.end.innerHTML=win?`<h2>스토리 1 — 끝</h2>${kl}<button>처음 화면</button>`:`<h2 class=r>전사</h2>${kl}<button>다시 싸우기</button><button>처음 화면</button>`;// (스토리 2 모듈이 없는 시험 묶음 · 쓰이지 않는 패배 카드)
    const bs=ui.end.querySelectorAll('button');bs[bs.length - 1].onclick=()=>G.story.title();// 처음 화면
    win||(bs[0].onclick=()=>{ui.end.style.display='none';go('board');});
    ui.end.style.display='grid';
 }

  /* ── 대사 · 자막 ── */
  function showDl(v){ui.dl.style.opacity=v?1:0;}
  function say(l){
    const [w,s]=l,n=s.length;
    if(w==='*'){ui.cap.textContent=s;ui.cap.style.opacity=1;showDl(0);S.nx=S.t + 2.2 + n*.07;later(S.nx - S.t - .6,()=>ui.cap.style.opacity=0);return;}
    if(w==='#'){ui.ttl.textContent=s;ui.ttl.style.opacity=1;later(3.4,()=>ui.ttl.style.opacity=0);S.nx=S.t + 1;return;}
    ui.dl.innerHTML=`<b style="color:${COL[w] || '#fff'}">${w}</b>${s}`;showDl(1);
    S.spk=who[w]||(w==='뉴스 앵커'?'tv':null);S.lineEnd=S.t + 1.2 + n*.075;S.nx=S.lineEnd + .45;
    G.voice&&G.voice.say('s1:' + (S.i - 1),s,S);// 녹음된 목소리 (mod_voice): 있으면 lineEnd · nx 를 목소리 끝(+.25 초)까지 늘림
    if(S.fix&&w!=='김민철') S.fix=null;
 }
  function go(name,o){// 테스트 훅 · 재시작 · 이어하기: 해당 장면 상태로 정확히 점프 · o = {cp: 체크포인트 d} (1.06)
    if(XBEATS.includes(name)&&!EXT()) name='fight';// ?ext=0: 새 장면 없음 → 전투
    const cp=o&&o.cp&&typeof o.cp==='object'&&!Array.isArray(o.cp)?o.cp:null;
    const direct=XBEATS.includes(name)||name==='fight'&&cp&&cp.k>=1;// 대본 줄이 없는 자리 (꼬리 · 사수 · 전투 25명): 대본 끝(HOLD)에서 바로 전투 — 함성 · 대사를 다시 읽지 않음
    const i=G.STORY.findIndex(l=>l[0]==='@'&&l[1]===name);
    try {if(fpsOK()&&G.fps.on) G.fps.stop();} catch (e){G.err('[story] ' + e);}
    G.hazard&&G.hazard.clear();
    ui.end&&(ui.end.style.display='none');ui.ov&&(ui.ov.style.display='none');ui.cap&&(ui.cap.style.opacity=0);
    S.on=1;S.t=0;wait.length=0;S.kills=0;
    if(name==='end'){prep('fight');S.cm='stand';S.beat='fight';end(true);return;}
    if(direct){prep(name);for(const k of ['engine','cabin','siren','missile']) G.sfx.loop(k,0);S.beat=name;S.i=HOLD;S.nx=0;S.yaw=.3;S.pit=-.05;showDl(0);fight({seg:name,cp:cp||{}});return;}// 추락 뒤 (기내 소리 끔 — crash 장면과 같게)
    prep(name);S.beat=name;S.i=i<0?0:i;S.nx=0;
    S.cm={cruise:'ext',talk:'seat',hit:'ext',fall:'seat',news:'scr',crash:'seat',board:'stand',fight:'stand'}[name]||'seat';
    S.yaw=name==='board'?.55:.3;S.pit=-.05;showDl(0);
 }
  // 이야기 5편 [제목, 플레이어 줄] — 장 넘김 카드 · 이어하기 줄 · 엔딩 크레딧(mod_credits)의 '이야기'가 이 글자 그대로 (G.story.CH)
  const CH=[['스토리 1 — 서강시 : 전쟁의 시작 · 대한민국편','플레이어: 김민철 하사'],['스토리 2 — 북한 마을 : 5일전으로 · 조선민주주의인민공화국편','플레이어: 북한 군인(동무) · AKM 소총'],
    ['스토리 3 — 북한 주석궁 : 다시 지금 북한으로 · 조선민주주의인민공화국편','플레이어: 리충성 · 고혁명 · 백두산 권총'],['스토리 4 — 폐허가 된 서강 : 고혁명의 배신 · 대한민국편','플레이어: 김민철 하사 · K2C1 소총'],
    ['스토리 5 — 주석궁 외부, 폐허가 된 서강시 : 복수 · 대한민국편','플레이어: 김민철 하사 · K2C1 소총 · K7 기관단총']];
  const SCN={2:'village',3:'palace',4:'ruins'};// 스토리 n → 장면 모듈 (G[이름].on) · 진행 모듈은 G['story'+n] · 스토리 5 는 폐허 → 주석궁 외부(grounds) → 주석궁을 스스로 바꿈
  const actN=()=>[2,3,4,5].some(n=>G['story' + n]&&G['story' + n].on);// 스토리 2~5 가 진행 중인가
  function begin(n,o){// 스토리 n 시작 (처음 화면 · 장 넘김에서 — 시험 훅 G.story.begin(n) · ?story=N 도 이것) · o = 이어하기 체크포인트 {beat, d} (cpGet) — 스토리의 start(o) 로 넘김
    TR.n=0;G.credits&&G.credits.on&&G.credits.stop();
    const st=G['story' + n];if(n<2||!st||!st.start) return start(n<2?o:undefined);
    ui.ov.style.display='none';ui.end.style.display='none';C.on=false;for(const k in SCN) G[SCN[k]]&&(G[SCN[k]].on=+k===n);G.grounds&&(G.grounds.on=false);PP.clear();
    st.start(o);
 }
  function title(q){// 처음 화면으로 (스토리 1~5 어디서든) · q: 정리만 (장 넘김 — 처음 화면 · 음악 없이 바로 다음 이야기)
    TR.n=0;G.voice&&G.voice.stop('title');camp=0;hzOff();cpToast(0);sgHide();// 캠페인 실행 끝 (체크포인트를 저장소에 쓰지 않음 — play 가 다시 켬) · 적 폭발물 · 알림 · 표지 정리
    try {fpsOK()&&G.fps.on&&G.fps.stop&&G.fps.stop();} catch (e){G.err('[story] ' + e);}
    try {G.credits&&G.credits.on&&G.credits.stop();} catch (e){G.err('[story] ' + e);}
    for(const k of ['engine','cabin','wind','siren','missile']) G.sfx.loop(k,0);document.pointerLockElement&&document.exitPointerLock();
    for(const n of [2,3,4,5]) try {const st=G['story' + n];st&&st.on&&st.stop&&st.stop();} catch (e){G.err('[story] ' + e);}
    C.on=true;for(const k in SCN) G[SCN[k]]&&(G[SCN[k]].on=false);G.grounds&&(G.grounds.on=false);G.ruins&&(G.ruins.ext=null);G.timeK=1;S.on=0;S.beat='title';S.cm='title';S.blk=0;wait.length=0;stage();
    G.setEnv({sunEl:34,sunAz:65,indoor:0,exposure:1});ui.end.style.display='none';home('home');// 캠페인 칸 · 확인 · 온라인 안내는 닫힌 홈으로
    if(!q){ui.ov.style.display='grid';G.sfx.music('calm');}
 }

  /* ── 캠페인: 스토리 1 → 2 → 3 → 4 → 5 → 엔딩 크레딧 → 끝 카드 (처음 화면만) ──
     이어하기 저장: 스토리 n 이 캠페인 안에서(이어하기 · 처음부터 · 장 넘김) 시작할 때 n 을 적고, 스토리 n(1~4)을 끝내 장 넘김 카드가 뜰 때 n+1 을 적음
     → 이어하기 = 그 스토리의 처음 · 스토리 5 를 마치면(엔딩 크레딧) 지움.
     시험 훅(G.story.begin · ?story=N · G.storyN.start)으로 시작할 때는 적지 않음. 브라우저 · PC판(Electron) · Android/iOS 앱 모두 localStorage —
     막혀 있으면(사생활 보호 모드 · 차단) 게임은 그대로, 이번 실행 동안만 기억 (mem) */
  const SKEY='skw-campaign',OKEY='skw-progress',EKEY='skw-ending';let mem=0,mig=0,ended=-1;// ended: 엔딩을 봤는가 (-1 = 아직 안 읽음 · 저장소가 막혀도 이번 실행 동안은 기억)
  // 0.20 까지의 진행 기록 옮기기 (처음 읽을 때 한 번): 그때는 PC판 · 앱 · 브라우저(itch.io, web-shim 의 skwDesktop) 판에서 mod_desktop 이 끝낸 스토리 번호를 같은 localStorage 의 'skw-progress'(JSON 배열, 예 [1,2,3])에 적었음
  //   → 새 저장이 없으면 이어하기 = 끝낸 가장 큰 번호 + 1 · 스토리 5 를 끝냈으면 저장 없음 (캠페인을 마쳤을 때 done() 과 같음) → 옛 기록은 지움 (새 저장이 이미 있으면 그대로 두고 옛 기록만 지움)
  //   스토리 5 를 끝냈으면(배열에 5 — 0.20 은 엔딩 크레딧이 시작될 때 적었음) 엔딩을 본 것: 'skw-ending' 을 옛 기록을 지우기 전에 적음 (새 저장이 이미 있어도)
  //   새 저장 · 엔딩 표시를 못 쓰면(저장소 예외) 옛 기록을 남겨 다음 실행에 다시 — 이번 실행은 mem · ended 로
  function migrate(){
    mig=1;
    try {
      const o=localStorage.getItem(OKEY);if(o==null) return;
      let a=null;try {a=JSON.parse(o);} catch (e){}
      const L=Array.isArray(a)?a.map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=5):[],hi=Math.max(0,...L);
      if(L.includes(5)){ended=1;localStorage.setItem(EKEY,'1');}
      if(localStorage.getItem(SKEY)==null&&hi>=1&&hi<5){mem=hi + 1;localStorage.setItem(SKEY,String(mem));}
      localStorage.removeItem(OKEY);
    } catch (e){}
  }
  function saved(){mig||migrate();let v;try {v=localStorage.getItem(SKEY);} catch (e){return mem;}const n=+v;return n>=1&&n<=5?n|0:mem;}
  function save(n){if(NG()) return;mig||migrate();mem=n>=1&&n<=5?n|0:0;try {mem?localStorage.setItem(SKEY,String(mem)):localStorage.removeItem(SKEY);} catch (e){}}
  function play(n,o){save(n);camp=n>=1&&n<=5?n|0:0;begin(n,o);}// 캠페인 시작 (이어하기 · 처음부터 · 장 넘김) — camp = 이 실행이 캠페인의 스토리 n (체크포인트를 저장소에 씀) · o = 이어 할 체크포인트
  const done=()=>{NG()||(save(0),cpClear());hzOff();unlock();};// 스토리 5 를 마침 (mod_story5: 엔딩 크레딧이 시작될 때 · 끝 카드) → 홈의 캠페인 칸은 처음부터만 · 엔딩을 봄 (크레딧 도중에 나가도)

  /* ── 엔딩을 본 사람 ('skw-ending' = '1'): 홈의 '크레딧' 버튼 · 난이도 — 한 번 켜지면 그대로 (캠페인 저장을 지워도 · 처음부터 해도). 켜지는 때: 스토리 5 결말이 엔딩 크레딧으로 넘어갈 때(done) · 0.20 기록에 스토리 5 가 있을 때(migrate) ── */
  function seen(){mig||migrate();if(ended<0){ended=0;try {ended=localStorage.getItem(EKEY)==='1'?1:0;} catch (e){}}return ended;}
  function unlock(){// 엔딩을 봄 → 어려움이 열림 (1.06: 엔딩 전에 고른 'skw-diff' 는 그대로 둠 — 난이도 줄이 처음부터 보이므로)
    seen();ended=1;try {localStorage.setItem(EKEY,'1');} catch (e){}
    dApply();
 }

  /* ── 난이도 ('skw-diff' · 1.06): 쉬움 · 보통 · 어려움 — 난이도 줄은 처음 실행부터 보임 (캠페인 칸 · 설정). 엔딩 전에는 쉬움 · 보통만 (◂ ▸ 가 어려움을 건너뜀 · 설정은 어려움 버튼을 숨김), 엔딩을 본 뒤에는 셋 다
     저장 없음 = 보통 · 엔딩 전에 저장된 'hard' = 보통으로 씀 (저장은 그대로 — 엔딩을 보면 어려움). 1.05 의 옛 쉬움(.5 · .65 · 1.4)은 없앰: 새 쉬움 = 1.05 의 보통 그대로 (모든 배율이 1.05 값 → 숫자 · 난수 순서가 비트 단위로 같음)
     G.diff = {lv, ...배율, set(lv), step(±1), on(늘 true), hardOK(엔딩을 봄 = 어려움을 고를 수 있음), L, N, T}: 스토리 1 · 3 · 5 가 읽음 (스토리 2 · 4 는 플레이어가 다치지 않음)
       모듈은 dif=(k,d)=>G.diff&&G.diff[k]!=null?G.diff[k]:d 로 읽음 — d = 1.05 의 값 (mod_story 가 없는 시험 묶음에서도 그대로 동작)
       dmg 적 총탄 · 대공포 피해 (자기 로켓 · 불은 그대로) · aim 적 명중 확률 · re 적 반응 지연 (스토리 1 은 맞고 멈칫하는 시간 .3초도 × re) · rof 연사 사이 쉬는 시간 (대공포 제외)
       hp 적 보병 체력 배율 (Math.round · 스토리 1 적 · 스토리 5 2번째 전투 적 · 부하 둘 — 스토리 5 1번째 전투 보병 60 · 스토리 3 은 그대로 · 머리 999 는 어디서나 그대로)
       spare 전투 시작 때 예비 방탄판 (최대 3 은 그대로 · 스토리 5 1번째 전투는 최소 2) · plate 스토리 1 시신의 방탄판 확률 · loot 시신 탄약 배율 (스토리 1 탄약 · 스토리 5 2번째 전투 AKM 의 탄) · drop 스토리 5 2번째 전투 AKM 떨굼 확률
       regen 스토리 3 회복 [몇 초 뒤, 초당 HP] · hcd 스토리 5 1번째 전투 한 번 맞은 뒤 다시 맞기까지 · press 살아 있는 적 +n (스토리 1: LOW 는 9명 그대로) · capb 스토리 5 2번째 전투 동시 적 (LOW · MEDIUM · HIGH)
       ally 스토리 5 2번째 전투 아군이 바로 쓰러뜨리는 수 상한 · rep 스토리 5 2번째 전투 안 보이면 자리 옮기기까지 초 · hold 스토리 1 적이 한 자리에서 버티는 시간 배율
       (1.06 확장 · CONTRACT v9 — 쉬움은 모두 0 이라 난수를 뽑기 전에 걸러짐) flank 플레이어 뒤쪽 등장 비율 (앞에서 버티는 적이 2명 이상일 때만) · nade 적 수류탄 사이 최소 초 (전체 · 0 = 안 던짐)
       fuse 수류탄 신관 초 · sup 동시에 제압 사격(보이기만 · 명중 없음)하는 적 수 상한 (LOW 는 2까지) · rush 곧장 돌진하는 적 비율 (스토리 1 · 4) · rpg 기존 전투의 RPG 사수 배율 (스토리 1 round(2·rpg) · 스토리 5 1번째 전투 round(8·rpg))
       URL ?diff=easy|normal|hard = 시험용 고정 (저장소에 쓰지 않음 · 엔딩 전에도 어려움 가능 — 플레이어가 바꾸면 그때부터 보통 규칙)
     dmg · aim · re · rof 는 고르면 바로 (다음 총알부터), spare · hp · press · loot 는 다음 적 · 다음 전투 시작부터. 각본(컷신 · 정해진 죽음 · 결말 · 고혁명 · 아군 · 처치 수)은 그대로 */
  const DKEY='skw-diff',DL=['easy','normal','hard'],DN={easy:'쉬움',normal:'보통',hard:'어려움'};
  const DT={
    easy:{dmg:1,aim:1,re:1,rof:1,hp:1,spare:3,plate:.15,loot:1,drop:.35,regen:[5,22],hcd:.7,press:0,capb:[4,5,6],ally:10,rep:2.5,hold:1,flank:0,nade:0,fuse:2.5,sup:0,rush:0,rpg:0},// = 1.05 보통 (정확히 — 새 손잡이도 모두 꺼짐)
    normal:{dmg:1.2,aim:1.2,re:.8,rof:.9,hp:1.2,spare:2,plate:.1,loot:.75,drop:.3,regen:[6,16],hcd:.6,press:1,capb:[5,6,7],ally:8,rep:1.8,hold:.85,flank:.25,nade:20,fuse:2.5,sup:2,rush:0,rpg:1},
    hard:{dmg:1.5,aim:1.4,re:.6,rof:.8,hp:1.5,spare:1,plate:.06,loot:.5,drop:.25,regen:[8,11],hcd:.5,press:2,capb:[5,7,8],ally:6,rep:1.2,hold:.7,flank:.4,nade:12,fuse:2,sup:3,rush:.125,rpg:1.5}};
  let dw=null,dpin=0;// 고른 난이도 (저장소에서 처음 읽을 때 · 막혀 있으면 이번 실행 동안만) · dpin: 주소 ?diff= 로 고정됨 (시험용 — 저장소에 쓰지 않음)
  const dURL=()=>{const v=G.params.get('diff');return DT[v]?v:null;};
  const dWant=()=>{if(dw==null){dw='normal';const u=dURL();if(u){dw=u;dpin=1;} else try {const v=localStorage.getItem(DKEY);DT[v]&&(dw=v);} catch (e){}}return dw;};
  const dOpts=()=>seen()===1?DL:DL.slice(0,2);// 고를 수 있는 단계 (엔딩 전: 쉬움 · 보통)
  const diff=G.diff=Object.assign({lv:'normal',L:DL,N:DN,T:DT,set:dSet,step:d=>{const L=dOpts(),i=L.indexOf(diff.lv);dSet(i<0?(d<0?L[L.length - 1]:L[0]):L[(i + L.length + (d<0?-1:1)) % L.length]);},get on(){return true;},get hardOK(){return seen()===1;},get pinned(){return !!dpin;}},DT.normal);
  function dApply(){let l=dWant();l==='hard'&&seen()!==1&&!dpin&&(l='normal');Object.assign(diff,DT[l],{lv:l});dShow();}
  function dSet(l){if(!DT[l]||!dOpts().includes(l)) return;dw=l;dpin=0;try {localStorage.setItem(DKEY,l);} catch (e){}dApply();}
  diff.pin=l=>{if(!DT[l]) return;dw=l;dpin=1;dApply();};diff.unpin=()=>{dw=null;dpin=0;dApply();};// 1.07 온라인: 방장이 고른 난이도로 고정 (저장소에 쓰지 않음) · 방을 나가면 원래대로

  /* ── 1.06 체크포인트 · 이어하기 ('skw-cp' · CONTRACT v9) — 각 스토리는 start(o) 에서 o.beat 가 자기 RESUME 목록에 있으면 그 자리부터 (모르는 beat · 망가진 d = 처음부터)
     cp(n, beat, d): 스토리 n 의 체크포인트. 늘 메모리에 두고, 이 실행이 캠페인의 스토리 n 일 때만(camp — play 가 켜고 title 이 끔) localStorage 'skw-cp' = {v:1,n,beat,d}
       d = JSON 으로 옮길 수 있는 객체 (예 {k, kit:G.arms.snap(), …}) · 시험 훅(go · begin · ?story=)으로 시작한 판은 저장소에 쓰지 않음 (save 와 같음) · 반환 true = 캠페인 체크포인트
     cpGet(n=saved()) → {beat, d} | null: v===1 · n===saved() · beat 문자열 · d 객체 — 아니면 버림(저장소에서도 지움). 저장소가 막혔으면 이번 실행의 캠페인 체크포인트(메모리)
     cpClear(): 장 넘김 카드(next) · 캠페인 끝(done) · 처음부터 · cpToast(): '체크포인트' 알림 1.6초 (cpToast(0) = 끔) */
  const CKEY='skw-cp',CPV={toast:1.6,die:3,sgN:3,sgRush:20,sgKill:90};// ── 조절 표 (셸): 알림 초 · '난이도 낮추기'가 나오는 같은 체크포인트 전사 횟수 · 남은 적 몰이 (살아 있는 적 ≤ sgN · 처치 없이 sgRush 초 → 돌진 + ▼ · sgKill 초 → 강제 처치)
  let camp=0,cpm=null,cpw=0,cpT=0;
  function cp(n,beat,d){
    n=+n;if(!(n>=1&&n<=5)||typeof beat!=='string'||!beat) return false;
    let j;try {j=JSON.stringify({v:1,n,beat,d:d==null?{}:d});} catch (e){G.err('[story] cp ' + e);return false;}
    cpm=Object.assign(JSON.parse(j),{camp:camp===n});if(camp!==n) return false;
    try {localStorage.setItem(CKEY,j);cpw=0;} catch (e){cpw=1;}// 쓰기 실패(막힘 · 용량) → 이번 실행은 메모리로
    return true;
 }
  const cpOk=(o,n)=>!!o&&typeof o==='object'&&o.v===1&&o.n===n&&typeof o.beat==='string'&&!!o.beat&&o.beat.length<=40&&(o.d==null||typeof o.d==='object'&&!Array.isArray(o.d));
  function cpGet(n){
    n=n==null?saved():+n;if(!(n>=1&&n<=5)||n!==saved()) return null;
    let raw=null,rd=1;try {raw=localStorage.getItem(CKEY);} catch (e){rd=0;}
    if(rd&&!cpw){
      if(raw==null) return null;
      let o=null;try {o=JSON.parse(raw);} catch (e){}
      if(!cpOk(o,n)){try {localStorage.removeItem(CKEY);} catch (e){}return null;}// 망가짐 · 다른 스토리의 낡은 체크포인트 → 버림
      return {beat:o.beat,d:o.d||{}};
   }
    return cpm&&cpm.camp&&cpOk(cpm,n)?JSON.parse(JSON.stringify({beat:cpm.beat,d:cpm.d||{}})):null;
 }
  function cpClear(){cpm=null;cpw=0;try {localStorage.removeItem(CKEY);} catch (e){}}
  function cpToast(on=1){cpT=on?CPV.toast:0;ui.cpt&&ui.cpt.classList.toggle('on',!!on);}
  function hzOff(){if(G.hazard) try {G.hazard.clear();G.hazard.owner(null);} catch (e){G.err('[story] hazard ' + e);}}// 적 폭발물 없앰 · 소유자 없음 (남은 탄이 플레이어를 다치게 하지 않음)

  /* 전사 카드 도움 (1.06): dhelp(key, cardEl, retryFn) — 전사 카드를 띄울 때마다 한 번. 같은 체크포인트 key 에서 3번째 전사부터, G.diff.lv!=='easy' 이면
     카드에 '난이도 낮추기' 버튼(class 'dn')을 기존 다시 하기 · 부활 버튼(뒤의 'Enter' 안내까지) 뒤에 넣어 보임 (앞에는 절대 넣지 않음 — 카드의 querySelector('button') 은 그대로)
     → 누르면 G.diff.step(-1) 다음 retryFn(). 조건이 아니면 숨김. 반환 = 그 key 의 전사 횟수 (G.story.DH) */
  const DH={};
  function dhelp(key,card,retry){
    key=String(key);const c=DH[key]=(DH[key]||0) + 1;if(!card||!card.querySelector) return c;
    let b=card.querySelector('button.dn');const on=!NG()&&c>=CPV.die&&diff.lv!=='easy'&&typeof retry==='function';
    if(on&&!b){
      b=document.createElement('button');b.className='dn';b.textContent='난이도 낮추기';
      const r=card.querySelector('button:not(.t):not(.dn)');let at=r?r.nextSibling:null;
      while (at&&at.nodeType===3) at=at.nextSibling;
      if(at&&at.nodeType===1&&at.tagName==='SMALL'&&/^\s*Enter\s*$/.test(at.textContent)) at=at.nextSibling;// 'Enter' 안내는 다시 하기 버튼 것
      r?card.insertBefore(b,at):card.appendChild(b);
   }
    if(b){b.style.display=on?'':'none';b.onclick=on?e=>{e&&e.stopPropagation&&e.stopPropagation();b.style.display='none';diff.step(-1);try {retry();} catch (x){G.err('[story] dhelp ' + x);}}:null;}
    return c;
 }

  /* 남은 적 몰이 (1.06 · 처치 수로 끝나는 구간 공용 — 마지막 적이 구석에서 버텨 끝나지 않는 일 막기): straggle(st, alive, dt, h) → st.m (0 평소 · 1 돌진 · 2 방금 강제 처치)
     매 프레임 부름. st = 구간(웨이브)마다 새 객체 {} · alive = 살아 있는 적 배열 · h = {rush(e) 적마다 한 번 · kill(e) · pos(e)→[x,y,z] 월드 (없으면 e.M 이 있으면 M4.point(e.M,e.p), 아니면 e.p) · left 아직 나올 적 수 (> 0 이면 쉼)}
     살아 있는 적 ≤ 3 이고 처치가 20초 없으면 rush(e) + 머리 위 ▼ 표지 (처치가 나와도 돌진은 그대로 · 시계만 다시) · 처치 없이 90초면 kill(e) 모두 */
  const SG={f:-9,L:[]};
  function straggle(st,alive,dt,h){
    h=h||{};st=st||{};const n=alive?alive.length:0;
    if(!n||n>CPV.sgN||h.left>0){st.t=0;st.n=n;st.m=0;st.r=null;return 0;}
    if(st.n!=null&&n<st.n) st.t=0;// 처치 (또는 강제 처치) → 시계 다시
    st.n=n;st.t=(st.t||0) + dt;st.m=st.m===1?1:0;
    if(st.t>=CPV.sgKill){for(const e of alive.slice()) try {h.kill&&h.kill(e);} catch (x){G.err('[story] straggle ' + x);}st.t=0;st.m=2;st.r=null;return 2;}
    if(st.t>=CPV.sgRush||st.m===1){
      st.r||(st.r=new Set());
      for(const e of alive) if(!st.r.has(e)){st.r.add(e);try {h.rush&&h.rush(e);} catch (x){G.err('[story] straggle ' + x);}}
      st.m=1;SG.f=G.frame;
      SG.L=alive.map(e=>{const p=h.pos?h.pos(e):e.M&&e.p?M4.point(e.M,e.p):e.p;return p&&[p[0],p[1] + 2.1,p[2]];}).filter(Boolean).slice(0,CPV.sgN);
   }
    return st.m||0;
 }
  function sgDraw(){// prepare: 이번 프레임에 straggle 이 표지를 갱신했을 때만 보임
    if(!ui.sgm) return;let j=0;
    if(SG.f===G.frame) for(const p of SG.L){const s=G.project(p);if(!(s[2]>0)) continue;const m=ui.sgm[j++];m.style.display='block';m.style.transform=`translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`;}
    for(;j<ui.sgm.length;j++) ui.sgm[j].style.display==='none'||(ui.sgm[j].style.display='none');
 }
  function sgHide(){SG.f=-9;SG.L=[];if(ui.sgm) for(const m of ui.sgm) m.style.display='none';}
  const sgShow=L=>{SG.f=G.frame;SG.L=L;};// 온라인 손님: 방장의 ▼ 표지 자리

  /* ── 장 넘김 카드: 스토리 n(1~4)이 끝나면 끝 카드 대신 '스토리 n — 끝' + 다음 이야기(제목 · 플레이어 줄 = CH) 4초 → 스토리 n+1 (처음 화면에서 begin 한 것과 같은 상태)
     #end 를 그대로 씀 (끝난 스토리는 카드 뒤에서 beat 'end' 로 켜진 채 → Esc · Android 뒤로 = 일시정지 메뉴, 세로 화면 · 앱 전환 = 멈춤, 처음 화면으로 = 취소 — 저장은 이미 n+1).
     Space · Enter · 클릭 · 탭 = 건너뛰기 (새로 누른 것만 — 마지막 컷신을 Space 로 빨리 감던 자동 반복은 넘기지 않음 · 처음 .4초는 받지 않음).
     시간은 update 의 실제 시간으로만 (타이머 없음 — 일시정지 중에는 update 가 불리지 않아 멈춤 · ?step 시험과 같은 시계) */
  const TR={n:0,t:0,go:0},TRT=4,TR0=.4;
  function next(n,extra){
    hzOff();// 끝난 스토리의 적 폭발물이 카드 뒤에서 터지지 않게
    const nx=G['story' + (n + 1)];if(!(n>=1&&n<=4)||!nx||!nx.start||!ui.end) return false;// 다음 이야기 모듈이 없는 시험 묶음: 예전 끝 카드
    const [t,p]=CH[n],i=t.lastIndexOf(' · ');
    Object.assign(TR,{n,t:0,go:0});NG()||(save(n + 1),cpClear());G.voice&&G.voice.stop('card');// 끝낸 스토리는 카드가 뜰 때 바로 저장 (카드에서 처음 화면으로 · 앱 종료 · 백그라운드에서 꺼져도 이어하기 = 다음 스토리)
    ui.end.innerHTML=`<div class=tr><h2>스토리 ${n} — 끝</h2>${extra||''}<div class=nx><small>다음 이야기</small><b>${i<0?t:t.slice(0,i)}</b>${i<0?'':`<small class=ns>${t.slice(i + 3)}</small>`}<p>${p}</p></div><div class=ts>${G.touch&&G.touch.on?'':'Space · '}건너뛰기 ▸</div></div>`;
    ui.end.style.display='grid';ui.sk&&(ui.sk.style.display='none');// 건너뛰기 안내(#sk)는 카드 뒤에 남기지 않음
    return true;
 }
  const trSkip=()=>{if(NGG()) return;if(TR.n&&TR.t>=TR0) TR.go=1;};// 온라인: 카드 넘김은 방장만
  function advance(){// 처음 화면으로 갈 때와 똑같이 정리 (G.story.title: PC판은 시작 환경으로도 되돌림) → 바로 스토리 n+1
    const n=TR.n + 1;TR.n=0;G.keys={};// 건너뛸 때 누른 Space(빨리 감기)가 다음 이야기 첫 장면에 남지 않게
    G.story.title(1);
    for(const l of ['sea','m134s','m134f']) G.sfx.loop(l,0);for(const e of [ui.dl,ui.cap,ui.ttl]) e&&(e.style.opacity=0);
    NG()?G.coop.advance(n):play(n);
 }

  /* ── 홈 (처음 화면): 캠페인 · 온라인 (· 크레딧 — 엔딩을 본 사람만) → 캠페인 칸: (난이도 ◂ 보통 ▸ — 처음부터 늘 · 어려움은 엔딩을 본 사람만) · 이어하기(저장이 있을 때 · 아랫줄 = 이어 할 스토리) · 처음부터(스토리 2 이상 저장이 있으면 확인) · 뒤로
     온라인 = 방 만들기 · 참가 (mod_lobby · 1.07 — 이 기기에서 못 쓰면 안내 2.5초). 키: ↑ ↓ 고르기 · Enter 누르기 (홈 = 캠페인, 캠페인 칸 = 이어하기 또는 처음부터 · 난이도 줄 = 다음 단계) · ← → 난이도 줄에서 바꾸기 · Esc · Backspace 뒤로 (홈에서는 아무 일 없음 — 일시정지 메뉴 아님)
     #ov 의 글자는 다시 쓰지 않음 (mod_i18n · mod_desktop · mod_touch 가 붙인 것이 있음) — 칸을 보이고 숨기기만 (크레딧 버튼 · 난이도 줄은 처음부터 있고 엔딩을 안 봤으면 display:none) */
  const H={v:'home',cf:0,f:0,mn:0,n:0};// n = 이어하기 줄에 적은 스토리
  const chName=n=>{const t=CH[n - 1][0],i=t.lastIndexOf(' · ');return i<0?t:t.slice(0,i);};// '스토리 3 — 북한 주석궁 : 다시 지금 북한으로' (편 이름 없이)
  const items=()=>[...ui.ov.querySelectorAll(H.cf?'div.cf [data-f]':H.v==='single'?'div.sp>[data-f]':'div.hm [data-f]')].filter(b=>b.style.display!=='none');
  function focus(){const L=items();H.f=Math.max(0,Math.min(H.f,L.length - 1));ui.ov.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('f',b===L[H.f]));}
  function home(v){
    if(!ui.ov) return;
    H.v=v==='single'?'single':'home';H.cf=0;H.mn=0;const n=saved();
    ui.ov.classList.toggle('vs',H.v==='single');ui.ov.classList.remove('vc');ui.mn.classList.remove('on');
    ui.ct.style.display=n?'':'none';ctl(H.n=n);dApply();
    H.f=H.v==='single'?Math.max(0,items().indexOf(n?ui.ct:ui.nw)):0;focus();// 캠페인 칸은 이어하기(없으면 처음부터)에서 시작 — 위의 난이도 줄이 아님
 }
  function dShow(){// 캠페인 칸의 난이도 줄 (1.06: 처음부터 늘 보임) · 홈의 크레딧 버튼 (엔딩을 본 사람만 — 숨김 = display:none → ↑ ↓ 고르기에서도 빠짐) · 난이도 글자 (사전이 바꿈 — 단계가 바뀔 때만 다시 씀)
    if(!ui.df) return;const on=seen()===1;
    ui.cd&&(ui.cd.style.display=on?'':'none');ui.df.style.display='';ui.ov.classList.toggle('ed',on);ui.ov.classList.add('dr');// #ov.ed: 홈이 크레딧 버튼만큼 길어짐 · #ov.dr: 캠페인 칸이 난이도 줄만큼 길어짐 (mod_touch 가 낮은 가로 화면에서 둘 다 조금 촘촘하게)
    if(ui.dv.dataset.v!==diff.lv){ui.dv.dataset.v=diff.lv;ui.dv.textContent=DN[diff.lv];}
 }
  function credits(){// 홈의 '크레딧' (엔딩을 본 사람만): 홈 글자를 숨기고 엔딩 크레딧 전체를 어두운 배경 위로 (스토리 5 장면 · 끝 카드 없음) → 끝나거나 건너뛰면 홈 그대로 (고른 버튼 · 저장 그대로)
    const K=G.credits;if(!K||!K.play||seen()!==1||S.on||actN()||K.on||TR.n||!ui.ov) return false;
    G.sfx.init();ui.ov.style.display='none';// #ov 가 숨어 있는 동안 홈 키 처리는 쉼 (크레딧을 건너뛴 Esc · Enter 가 홈에 닿지 않음)
    if(!K.play({from:'home',onEnd:()=>{if(S.on||actN()||TR.n) return;ui.ov.style.display='grid';G.sfx.music('calm');}})){ui.ov.style.display='grid';return false;}
    return true;
 }
  // 이어하기 아랫줄 (이어 할 스토리): 쉼표 · 쌍점 뒤에서 끊은 조각(span, inline-block) → 줄은 조각 사이에서 바뀜 (':' 로 시작하는 줄 · 'Seogang / City' 같은 끊김 없음)
  // (뒤돌아보기 정규식 (?<=…) 은 쓰지 않음 — 옛 Safari 에서는 스크립트 전체가 읽히지 않아 WebGPU 없음 안내도 못 띄움)
  // 영어는 여기서 G.tr 로 바꿔 넣음 — 조각은 사전에 없는 글자라 이 줄만 data-i18n-skip (언어를 바꾸면 다시 씀)
  function ctl(n){const e=ui.ctl,tr=G.tr||(s=>s);e.textContent='';if(!n) return;tr(chName(n)).replace(/([,:]) /g,'$1\n').split('\n').forEach((s,i)=>{i&&e.append(' ');G.el('span',{textContent:s},e);});
    if(cpGet(n)){e.append(' ');G.el('span',{className:'cpx',textContent:tr(' · 체크포인트').trim()},e);}}// 1.06: 이어 할 체크포인트가 있으면 ' · 체크포인트' (EN ' · Checkpoint')
  function ask(v){// 처음부터 확인 (이어하기 기록이 지워짐)
    H.cf=v?1:0;ui.ov.classList.toggle('vc',!!v);
    if(v) ui.cfp.textContent=`이어하기 기록(스토리 ${saved()})이 지워집니다. 처음부터 시작할까요?`;
    H.f=v?1:items().indexOf(ui.nw);focus();// 확인은 '취소'에서 시작
 }
  function back(){// Android 뒤로 가기 (mod_touch): 홈에서 연 크레딧 → 건너뛰기(홈으로) · 확인 → 캠페인 칸 → 홈. 처리했으면 true (홈에서는 false = 앱의 종료 안내)
    const K=G.credits;if(K&&K.on&&K.S.from==='home'&&!S.on&&!actN()){K.skip();return true;}
    if(S.on||actN()||!ui.ov||ui.ov.style.display==='none') return false;
    if(H.cf){ask(0);return true;}
    if(H.v==='single'){home('home');return true;}
    return false;
 }
  function start(o){// o = 이어하기 체크포인트 {beat, d} (begin 이 넘김) — RESUME 장면만 (전투 k0 = 1.05 그대로 go('fight') · 25명 · 꼬리 · 사수 · 공격 4 = 대본 끝에서 바로 전투)
    const sc=(+G.params.get('story')||1)<2&&G.params.get('scene'),b=o&&o.beat,d=o&&o.d&&typeof o.d==='object'&&!Array.isArray(o.d)?o.d:null;
    if(!sc&&d&&RESUME.includes(b)){G.sfx.init();G.sfx.music('calm');return go(b==='fight'&&!(+d.k>=1)||!EXT()&&b!=='fight'?'fight':b,b==='fight'&&!(+d.k>=1)||!EXT()&&b!=='fight'?undefined:{cp:d});}
    G.sfx.init();G.sfx.loop('engine',1,{gain:.3,rate:1.6});G.sfx.loop('cabin',1,{gain:.4});G.sfx.music('calm');go(sc||'cruise');
 }

  /* ── 매 프레임 ── */
  function fly(dt){
    const t=G.time;
    if(S.fm===3) return;// 추락 현장 (crashState 가 배치)
    let pitch=0,roll=.012*sin(t*.4),yaw=0,pos;
    if(S.fm<2){
      S.z+=225*dt;
      if(S.fm===1){S.ft+=dt;S.y=Math.max(700,S.y - dt*(S.y>1000?95:25)*Math.min(1,S.ft/3));pitch=-.1 - .04*sin(t*.6);roll=.14*sin(t*.45) + .05*sin(t*1.3);}
      pos=[0,S.y,S.z];
   } else {// 접근: 들판 위로 낮게 미끄러져 활주흔 시작점(z≈-190)에서 충돌
      S.ft+=dt;const u=Math.min(S.ft/4.6,1),s=C.K.site.pos,z=-660 + 470*u;
      pos=[s[0],s[1] + 85*(1 - u) ** 1.7 + .5,z];pitch=.05 - .06*u;roll=.09*sin(t*1.7);
      if(S.ft>1.2&&!C.S.crash) Object.assign(C.S,{crash:1}),G.setEnv({cloudBase:1500,cloudTop:3500});
      S.sh=Math.max(S.sh,.5 + u);
   }
    const k=S.sh*.022;C.place(pos,yaw,pitch + k*sin(t*29),roll + k*sin(t*23 + 1));
 }
  const E=[0,0,0],T=[0,0,0];let dofW=-1;
  function camera(dt){
    const c=G.cam,t=G.time,sh=S.sh;
    if(G.post&&G.post.dof){const d=S.cm==='title'?1:0;if(d!==dofW){dofW=d;G.post.dof(!!d,64);}}// 엔진 3: 처음 화면 = 배경 흐림 (t ≥ 6 · 궤도 반경 64 m 의 여객기에 초점) · 바뀔 때만
    if(S.cm==='fps') return;
    if(S.cm==='title'||S.cm==='ext'){
      S.et+=dt;const m=S.cm==='title'?'title':S.ex,ctr=C.w([0,1,2]);
      let o,look=ctr,f=.75;
      if(m==='title'){const a=t*.05 + 2.2;o=[sin(a)*64,9 + 4*sin(t*.07),cos(a)*64];f=.62;}
      else if(m==='cruise'){o=[-40 + S.et*.8,4 + S.et*.3,72 - S.et*7.5];f=.7;}
      else if(m==='missile'){// 왼쪽 뒤에서 접근하는 미사일 
        const u=Math.min(S.et/3.4,1),k=(1 - u) ** 1.25,h=C.K.hole,mp=C.w([h[0] + 260*k,h[1] - 40*k,h[2] - 520*k]);
        if(u<1){G.fx.trail(mp,V3.mul(V3.norm(V3.sub(C.w(h),mp)),380),'missile',dt);L(mp,[1,.7,.4],30,60);G.fx.burst('flash',mp,{size:.25});}
        o=[-22,13,-66];f=.85;
     } else {// gear: 아래 앞쪽에서 올려다봄 — 불타며 강하하는 기체
        o=[34,-16,52 - S.et*6];f=.66;look=C.w([0,-1.5,0]);
        G.fx.trail(C.w([2.2,1,2.8]),[0,0,0],'fire',dt);L(C.w([3,1,2.8]),[1,.5,.2],40,25);
     }
      E[0]=ctr[0] + o[0];E[1]=ctr[1] + o[1];E[2]=ctr[2] + o[2];
      if(sh>.05){E[0]+=(R() - .5)*sh*.5;E[1]+=(R() - .5)*sh*.5;}
      c.pos=E.slice();c.target=look;c.up=[0,1,0];c.near=.5;c.fov=f;
      G.setEnv({indoor:0,exposure:1});G.shadowFocus=ctr;G.shadowRange=70;
      return;
   }
    // 1인칭 (좌석 · 화면 · 선 자세): 기체 좌표에서 계산 → 월드로
    const stand=S.cm==='stand',st=stand?(NG()?G.coop.at('stand'):[0,1.62,1.55]):(NG()?seatP(...G.coop.seat()):seatP(13,'D')),eye=stand?st.slice():[st[0],st[1] + .7,st[2] + .04];
    S.mv-=dt;
    let tgt=S.fix?C.w(S.fix):(S.spk&&S.spk!=='me'&&S.spk!=='tv'&&W[S.spk]&&W[S.spk].vis!==false?PP.eye(W[S.spk]):null);
    if(W.park.wp&&W.park.vis!==false&&!S.spk) tgt=PP.eye(W.park);
    if(S.cm==='scr'){S.yaw-=wrp(S.yaw)*Math.min(1,dt*3);S.pit+=(-.5 - S.pit)*Math.min(1,dt*3);}
    else if(S.mv<0&&tgt){// 말하는 사람 · 고정 대상 쪽으로: 좌우는 한 바퀴 자유 → 짧은 쪽으로
      const q=C.l(tgt),d=[q[0] - eye[0],q[1] - eye[1],q[2] - eye[2]],ty=Math.atan2(d[0],d[2]),tp=cl(Math.atan2(d[1],Math.hypot(d[0],d[2])),-.6,.5);
      S.yaw=wrp(S.yaw + wrp(ty - S.yaw)*Math.min(1,dt*1.6));S.pit+=(tp - S.pit)*Math.min(1,dt*1.6);
   }
    if(!stand){const b=cl((Math.abs(S.yaw) - 1.7)/1.1,0,1),k=b*b*(3 - 2*b);eye[0]+=.14*k;eye[1]+=.12*k;}// 좌석에서 뒤를 볼 때: 몸을 돌려 통로 쪽으로 · 조금 일어나 머리 받침 너머로 봄
    const cp=cos(S.pit),j=sh*.035;
    eye[0]+=j*sin(t*37);eye[1]+=j*sin(t*41 + 2) + (stand?.012*sin(t*1.3):0);
    const yw=S.yaw + j*.6*sin(t*13),pt=S.pit + j*.5*sin(t*17);
    T[0]=eye[0] + sin(yw)*cos(pt);T[1]=eye[1] + sin(pt);T[2]=eye[2] + cos(yw)*cos(pt);
    c.pos=C.w(eye);c.target=C.w(T);const o=C.w([0,0,0]),u=C.w([0,1,0]);c.up=[u[0] - o[0],u[1] - o[1],u[2] - o[2]];
    c.near=.08;c.fov=S.cm==='scr'?.62:stand?1.15:1.12;
    const wr=S.fm===3;G.setEnv({indoor:wr?.7:1,exposure:wr?.9:C.S.power<1?.95:1});G.shadowFocus=C.w([0,1,2]);G.shadowRange=26;
 }
  function dress(dt){// 조명 · 불 · 연기 (점광 4개 예산, 센 것부터: 천장등 · 구멍/절단부 주광 · 불 · 피격 섬광)
    if(S.cm==='title'||S.cm==='ext') return;
    const t=G.time,p=C.S.power,wr=S.fm===3,fl=p<1?p*(.7 + .3*sin(t*43))*(sin(t*3.1) + sin(t*7.7)>1.4?.2:1):1,
      lc=p<1?[.86,.93,1.05]:[1,.93,.84],dl=[.82,.9,1.06],k=p<1?.25 + 1.2*fl:1;// 천장등: 정상 = 중성-따뜻 · 피격 후 = 약간 차가운 비상 전원 / 주광 = 차가운 흰빛
    L(C.w([.15,1.95,3.4]),lc,(wr?1.2:2.2)*k,4.5);
    if(!wr) L(C.w([-.4,1.9,1.4]),lc,1.7*k,5);// 카메라 뒤 위: 인물 얼굴 · 검은 전투복 채움광
    if(C.S.hole>.5){
      L(C.w([2.7,1.4,2.8]),dl,wr?2:2.6,6.5);// 구멍 바깥에 둔 주광 → 구멍 쪽에서 드는 방향성 빛
      const h=C.w([2.1,.6,2.1]);L(C.w([2,.8,2.4]),[1,.42,.12],.7 + .4*sin(t*17)*sin(t*5) + .25*sin(t*31),2.2);// 불: 구멍 2 m 안만 주황
      if(S.cm!=='fps'||G.frame % 2) G.fx.trail(h,C.S.crash?[0,.4,0]:C.w([0,0,-30]).map((v,i)=>v - C.w([0,0,0])[i]),'fire',dt);
      if(!C.S.crash&&R()<dt*6) G.fx.burst('smoke',C.w([1.4,1 + R(),2 + R()]),{size:.5,vel:[0,0,-25]});
   } else L(C.w([1.4,1.1,2.6]),[.8,.88,1],1.4,3.5);
    if(C.S.crash){// 바깥 불 · 먼지
      if(R()<dt*2) G.fx.burst('smoke',C.w([(R() - .5)*2.4,1.2,R()*6 - 1]),{size:.35,vel:[0,.2,0]});
      G.fx.trail(C.w([5,-.4,-2]),[0,1,0],'fire',dt*.6);if(S.cm==='fps') L(C.w([5,.5,-2]),[1,.45,.15],1.2 + .35*sin(t*13)*sin(t*5.3),9);// 바깥 불의 제 크기 점광 (fx 점광은 아래에서 뺌)
   }
    if(wr) L(C.w([0,1.5,-7.4]),dl,2.4,8);// 꼬리 절단부로 드는 주광
    const u=t - S.bt;if(u>=0&&u<.25) L(C.w(C.K.hole),[1,.85,.7],8*(1 - u/.25)**2,7);// 피격 섬광 (짧게)
    G.lights=G.lights.filter(l=>l.radius<50);// fx 불 · 폭발 점광(반경 수백 m, 카메라 쪽으로 14 m 당김: 바다용)은 객실도 바깥 풀밭도 통째로 주황으로 깜박이게 함(검은 총이 갈색으로 보임) → 늘 뺀다. 불 · RPG 폭발은 제 크기 점광을 따로 씀
 }
  function people(dt){
    for(const P of PP.list) if(P.wp){
      const [tx,tz]=P.wp[0],dx=tx - P.p[0],dz=tz - P.p[2],d=Math.hypot(dx,dz);
      if(d<.04){P.wp.shift();if(!P.wp.length){P.wp=null;P.pose='stand';P.done&&P.done(P);} continue;}
      const s=Math.min(d,P.sp*dt);P.p[0]+=dx/d*s;P.p[2]+=dz/d*s;
      let a=Math.atan2(dx,dz) - P.yaw;a=Math.atan2(sin(a),cos(a));P.yaw+=a*Math.min(1,dt*7);
   }
    const me=G.cam.pos,sp=S.spk,talking=S.t<S.lineEnd;
    for(const k of ['col','park','jb','lee','shin']){
      const P=W[k];if(!P) continue;
      P.talk=talking&&sp===k?1:0;
      if(P.pose==='sleep'||P.pose==='dead'){P.look=null;continue;}
      if(k==='jb'&&C.S.tv){P.look=null;continue;}
      if(P.wp){P.look=null;continue;}
      P.look=S.beat==='board'&&EN.length?PP.eye(EN[0]):sp===k||sp==='me'||!sp||sp==='tv'||!W[sp]||W[sp].vis===false?me:PP.eye(W[sp]);
   }
    if(C.S.hole>.5&&!C.S.crash) for(const P of W.civ) P.look=C.w(C.K.hole);
 }
  function update(dt){
    try {
      // 걸어서 조작 중 (G.foot: Space = 점프): 이번 프레임은 조작 중인 모듈(mod_fps · G.people.hop — 이 update 뒤에 돔)이 다시 켬. 지난 프레임 값으로 건너뛰기 키 글자 (보이는 것은 스토리 4 의 1인칭뿐)
      const fo=G.foot;G.foot=0;
      if(ui.sk&&!(G.touch&&G.touch.on)){const t=(fo?'Tab':'Space') + ' · 건너뛰기 ▸';if(ui.sk._k!==t){ui.sk._k=t;ui.sk.textContent=t;}}
      if(!S.st){// 첫 프레임: 배치 (다른 모듈 init 이후)
        S.st=1;
        if(!S.on&&!actN()){stage();const q=+G.params.get('story')||1;if(q>1) begin(q);else if(G.params.has('autostart')||G.params.has('scene')) start();}
     }
      const raw=G.rawF===G.frame&&G.rawDt!=null?G.rawDt:dt;// 실제 시간 (스토리 5 슬로 모션과 무관)
      if(H.mn>0){H.mn-=raw;if(H.mn<=0) ui.mn.classList.remove('on');}// 온라인 '쓸 수 없음' 안내
      if(cpT>0){cpT-=raw;cpT<=0&&cpToast(0);}// 체크포인트 알림 (실제 시간)
      if(TR.n){// 장 넘김 카드 — 다른 길로 장면이 바뀌면(장면 점프 · 처음 화면 · 다시 시작) 취소
        const st=TR.n===1?{on:S.on,S}:G['story' + TR.n];
        if(!st||!st.on||!st.S||st.S.beat!=='end'||ui.end.style.display!=='grid'||!ui.end.querySelector('.tr')) TR.n=0;
        else {TR.t+=raw;if((TR.t>=TRT||TR.go)&&!NGG()){advance();return;}}
     }
      if(actN()) return;// 스토리 2~5 진행 중: 스토리 1 은 쉼
      const sk=NG()?G.coop.sk(S.on&&(G.keys.Space||G.keys.Tab)&&S.cm!=='fps'?4:1):S.on&&(G.keys.Space||G.keys.Tab)&&S.cm!=='fps'?4:1,sd=dt*sk;// Space 누르고 있으면 빨리 감기 (Tab 도 됨) · 온라인 손님 = 방장 시계에 맞춤
      if(S.on){
        S.t+=sd;
        for(let i=wait.length - 1;i>=0;i--) if(S.t>=wait[i][0]){const f=wait[i][1];wait.splice(i,1);f();}
        while (S.on&&S.t>=S.nx&&S.i<G.STORY.length&&(!NG()||G.coop.gate(1,S.i))){// 온라인 손님: 방장이 지난 줄까지만
          const l=G.STORY[S.i++];S.line=S.i - 1;
          if(l[0]==='@'){S.beat=l[1];continue;}
          if(l[0]==='!'){if(l[2]>.5) showDl(0),S.spk=null;act(l[1]);if(l[1]!=='hold') S.nx=S.t + l[2];} else say(l);
       }
        if(S.fb&&S.beat!=='end') fallback(sd);
        if(S.blkT){S.blk=Math.max(0,S.blk - dt*.45);if(!S.blk) S.blkT=0;}
     }
      S.sh=Math.max(C.S.hole>.5&&S.fm<3?.3:0,S.sh - dt*.5);
      if(S.fm===1&&C.S.power<1) C.S.power=.35 + .2*(sin(G.time*5)>0);
      if(S.on) fly(sd),people(sd),dress(dt);else C.place([0,3200,S.z+=225*dt],0,0,.012*sin(G.time*.4));
      camera(dt);
      if(C.S.tv&&G.frame % 6===0) news();
      // 구름층 통과 (1000~3000 m): 창 · 구멍으로 하얀 장막
      S.veil+=((S.fm===1&&S.y<3050&&S.y>1000?.22 + .12*sin(G.time*2.3):0) - S.veil)*Math.min(1,dt*2);
      ui.vl&&(ui.vl.style.opacity=S.cm==='ext'?0:S.veil);ui.bk&&(ui.bk.style.opacity=S.blk);
      ui.sk&&(ui.sk.style.display=S.on&&S.cm!=='fps'&&S.beat!=='end'&&!NGG()?'block':'none');
      if(G.frame % 6===0&&G.cam.target) G.sfx.listener(G.cam.pos,V3.norm(V3.sub(G.cam.target,G.cam.pos)));
   } catch (e){G.err('[story] ' + (e.stack||e));}
 }
  // 시험 훅 · 다른 모듈: begin(n) · go(장면) · title() · CH (엔딩 크레딧) · next(n) 장 넘김 · done() 캠페인 끝(저장 지움 · 엔딩을 봄) · saved()/save(n) 이어하기 기록 · play(n) 캠페인 시작 · back() Android 뒤로 · H 홈 상태 · TR 장 넘김 상태
  //   · seen() 엔딩을 봤는가 (1/0) · credits() 홈의 크레딧 (엔딩을 본 사람만 — 열었으면 true) · 난이도는 G.diff
  //   · 1.06: cp(n,beat,d) · cpGet(n) · cpClear() · cpToast() 체크포인트 · dhelp(key,card,retry) 전사 카드 '난이도 낮추기' · straggle(st,alive,dt,h) 남은 적 몰이 · camp 캠페인 실행 중인 스토리(0 = 아님) · cpm 메모리 체크포인트 · DH 전사 횟수 · CPV 조절 표
  G.story={S,go,start,news,title,begin,CH,next,done,saved,save,play,back,H,TR,seen,credits,cp,cpGet,cpClear,cpToast,dhelp,straggle,DH,CPV,end,sgShow,SG,get camp(){return camp;},get cpm(){return cpm&&JSON.parse(JSON.stringify(cpm));}};
  G.register('story',{
    init(){
      G.css(`#ov,#dl,#cap,#ttl,#vl,#bk,#sk,#end{position:absolute}
#ov{inset:0;display:grid;align-content:center;justify-items:start;padding:0 7vw;background:radial-gradient(min(520px,50vw) min(420px,62vh) at 100% 0,#000a,#0009 35%,#0006 58%,#0003 80%,#0000),linear-gradient(90deg,#000d,#0007 45%,#0000 78%);pointer-events:auto;color:#dfe8f2}/* 오른쪽 위 모서리에서 퍼지는 그늘: 언어 버튼 · 로고(#ov .lg — 그늘 반지름의 약 .2~.6 자리) 뒤를 어둡게 해 밝은 구름이 지나가도 흰 로고 · STUDIO 가 보임 · 가운데 쪽으로 고르게 옅어져 왼쪽 그라데이션과 겹치며 이어짐 (떠 있는 얼룩 · 그 사이 밝은 띠 없음) — 터치 배치는 mod_touch 의 배경 */
#ov h1{margin:0;font:800 min(6.2vw,10.2vh)/.95 system-ui;letter-spacing:.05em;color:#fff}#ov h1 i{display:block;font-style:normal;color:#fff}
#ov p{margin:.35em 0;font-size:max(15px,min(1.6vw,2.6vh))}
#ov .k{font-size:max(11px,min(1.05vw,1.72vh));color:#9fb1c4;line-height:1.7;margin-top:1.4em}#ov .k b{color:#dfe8f2;font-weight:600}
#ov button,#end button{margin:1.1em 0 .2em;padding:.5em 2.4em;font:700 max(18px,1.9vw) system-ui;letter-spacing:.3em;color:#0b0f14;background:#fff;border:0;border-radius:6px;cursor:pointer;box-shadow:0 6px 30px #fff4;pointer-events:auto}
#ov .hm,#ov .sp{display:grid;gap:.55em;margin:1.3em 0 .3em;font-size:max(18px,min(1.9vw,3.1vh))}#ov .sp{width:min(16em,80vw)}#ov .hm{min-width:9em}/* 홈: 캠페인 · 온라인 / 캠페인 칸: 이어하기 · 처음부터 · 뒤로 — 예전 '시 작'과 같은 큰 흰 버튼 · 글자 크기는 너비와 높이 중 작은 쪽 (16:9 보다 넓은 창 · PC판 기본 1280×720) */
#ov .hm button,#ov .sp button{margin:0;font-size:1em}#ov>h1{grid-area:1/1}#ov>.hm,#ov>.sp{grid-area:2/1;align-self:start}#ov>.dkb{grid-area:3/1}#ov>.k{grid-area:4/1}#ov.vs .hm,#ov:not(.vs) .sp,#ov.vs .dkb,#ov.vc .sp>button{visibility:hidden}#ov:not(.vc) .cf{display:none}#ov .sp{position:relative}#ov .cf{position:absolute;top:0;left:0;right:0}/* 홈 · 캠페인 칸(vs) · 처음부터 확인(vc): 홈과 캠페인 칸은 같은 칸(2행)에 겹치고 안 보이는 쪽은 visibility 로만 숨김, 확인은 캠페인 칸 버튼 자리 위에 → 칸을 바꿔도 높이가 같아 제목 · 로고가 움직이지 않음 */#ov [data-f].f{outline:2px solid #fff;outline-offset:4px}
#ov .mn{margin:0;font-size:max(12px,min(1.1vw,1.85vh));letter-spacing:.06em;color:#ffd27a;opacity:0;transition:opacity .25s;width:0;min-width:100%;white-space:nowrap}#ov .mn.on{opacity:1}
#ov .ct small{display:block;margin-top:.4em;font:600 max(11px,.5em)/1.35 system-ui;letter-spacing:.03em;color:#3d4955;white-space:normal;word-break:keep-all;text-wrap:balance}#ov .ct small span{display:inline-block}/* 이어하기 아랫줄: 이어 할 스토리 (조각 = ctl()) */
#ov .sp>.df{display:flex;align-items:center;gap:.45em;font:600 max(12px,.62em) system-ui;letter-spacing:.2em;color:#9fb1c4}#ov .df>span{flex:1 1 auto;white-space:nowrap}#ov .df b{min-width:4.4em;text-align:center;font-weight:700;letter-spacing:.1em;color:#fff;white-space:nowrap}
#ov .sp .df button{padding:.2em .7em;font:600 1.3em/1.15 system-ui;letter-spacing:0;color:#dfe8f2;background:#0006;border:1px solid #fff5;box-shadow:none}#ov .sp .df button:hover{color:#fff;border-color:#fff}#ov.vc .sp>.df{visibility:hidden}/* 캠페인 칸 맨 위 난이도 줄 (엔딩을 본 사람만): 뒤로 버튼처럼 작은 테두리 · 확인이 뜨면 숨김 */
#ov .sp .bk,#ov .cf .cn{justify-self:start;padding:.45em 1.5em;font:600 max(12px,.62em) system-ui;letter-spacing:.2em;color:#dfe8f2;background:#0006;border:1px solid #fff5;box-shadow:none}#ov .sp .bk:hover,#ov .cf .cn:hover{color:#fff;border-color:#fff}
#ov .cf p{margin:0 0 .8em;font-size:max(13px,.62em);line-height:1.5;color:#ffd27a;word-break:keep-all}#ov .cf>div{display:flex;flex-wrap:wrap;gap:.7em}#ov .cf .cy{padding:.45em 1.8em;font-size:max(14px,.75em)}
html[lang=en] #ov .hm button,html[lang=en] #ov .sp button{letter-spacing:.12em}
#ov .lg{position:absolute;top:calc(64px + 2.3*max(11px,.85vw));right:12px;width:min(150px,16vw);height:auto;pointer-events:none;filter:drop-shadow(0 1px 6px #000c);-webkit-user-select:none;user-select:none}/* 개발사 로고 (보내 준 그림 그대로 · mod_logo): 오른쪽 위 언어 버튼 아래 — 아래 오른쪽은 버전 · 업데이트 알림 자리 */
#ov .dkb{display:flex;flex-wrap:wrap;gap:.7em;margin:.2em 0 0}#ov .dkb button{margin:.5em 0 0;padding:.35em 1.5em;font:600 max(11px,1.05vw) system-ui;letter-spacing:.22em;color:#dfe8f2;background:#0006;border:1px solid #fff5;border-radius:6px;box-shadow:none}#ov .dkb button:hover{color:#fff;border-color:#fff}#ov .dkb:empty{display:none}/* 캠페인 · 온라인 아래 작은 버튼 줄: PC판 · 앱의 설정 · 게임 종료 (mod_desktop 이 채움) · 좁은 화면에서는 두 줄로 */
@media(max-height:620px){#ov .k{margin-top:.8em;line-height:1.5}#ov .hm,#ov .sp{margin-top:.8em}}
#dl{left:50%;bottom:6vh;transform:translateX(-50%);width:min(820px,88vw);padding:.7em 1.4em .8em;background:#0a0e14d8;border-radius:8px;font:500 max(14px,2.4vh)/1.45 system-ui;color:#f2f4f7;text-align:center;opacity:0;transition:opacity .35s}
#dl b{display:block;font-size:.66em;letter-spacing:.12em;margin-bottom:.2em}
html:not(.touch) #dl{max-width:max(240px,calc(92vw - 356px - 2.8em))}/* 좁은 창(1000px 안팎): 대사창이 양옆 아래 HUD(왼쪽 체력 150px · 오른쪽 탄약/무기 칸 ≤170px, 둘 다 4vw 안쪽) 사이에 들어가게 */
#cap{left:50%;top:12vh;transform:translateX(-50%);width:min(860px,84vw);text-align:center;font:italic 400 max(15px,2.5vh)/1.7 serif;color:#fff;text-shadow:0 0 14px #000;transition:opacity 1.2s;opacity:0}
#ttl{left:5vw;top:7vh;font:300 max(12px,2vh) system-ui;letter-spacing:.35em;color:#fff;border-left:3px solid #e03b3b;padding:.2em .8em;opacity:0;transition:opacity 1s;text-shadow:0 1px 4px #000}
#vl{inset:0;background:radial-gradient(#fff0 20%,#e8eef4);opacity:0}#bk{inset:0;background:#000;opacity:0}
#sk{right:2vw;bottom:2vh;padding:.3em .9em;font:12px system-ui;color:#cdd6e0;background:#0008;border:1px solid #fff3;border-radius:4px;pointer-events:auto;display:none}
#end{inset:0;display:none;place-content:center;justify-items:center;text-align:center;background:radial-gradient(#000a,#000e);color:#e6ecf2;font:max(12px,2vh) system-ui;pointer-events:auto}
#end h2{margin:0 0 .4em;font:800 5vw system-ui;letter-spacing:.08em}#end h2.r{color:#e03b3b}#end .c{font-style:italic;color:#aab8c6}
#end:has(>.tr){background:radial-gradient(#0b1118,#020305);cursor:pointer}#end .tr{display:grid;justify-items:center;padding:0 6vw}#end .tr h2{font-size:min(5vw,9vh)}#end .tr>p{margin:0;color:#aebccb}/* 장 넘김 카드 (불투명) */
#end .tr .nx{margin-top:2.2em;opacity:0;animation:trin .9s .8s ease-out forwards}#end .tr .nx small{display:block;font:600 max(11px,min(1vw,1.7vh)) system-ui;letter-spacing:.42em;margin-right:-.42em;color:#9fb1c4}
#end .tr .nx b{display:block;margin:.9em 0 .25em;font:700 max(18px,min(2.4vw,4vh))/1.3 system-ui;letter-spacing:.04em;color:#fff}#end .tr .nx .ns{letter-spacing:.2em;margin-right:-.2em}#end .tr .nx p{margin:1em 0 0;color:#aebccb}
#end .tr .ts{position:absolute;right:2vw;bottom:2vh;padding:.3em .9em;font:12px system-ui;color:#cdd6e0;background:#0008;border:1px solid #fff3;border-radius:4px}@keyframes trin{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#cpt{position:absolute;left:50%;top:15vh;transform:translateX(-50%);padding:.35em 1.4em .4em;font:700 max(13px,1.9vh) system-ui;letter-spacing:.3em;color:#fff;background:#000a;border:1px solid #fff5;border-radius:999px;opacity:0;transition:opacity .25s;pointer-events:none;text-shadow:0 1px 3px #000;white-space:nowrap}#cpt.on{opacity:1}/* 1.06 체크포인트 알림 */
.sgm{position:absolute;left:-20px;top:-26px;width:40px;text-align:center;font:700 18px/1 system-ui;color:#fc6;text-shadow:0 0 2px #000,0 1px 3px #000;display:none;pointer-events:none}.sgm:after{content:'▼'}/* 남은 적 표지 */
#fd button.dn,#s2d button.dn,#s3d button.dn,#s4d button.dn,#s5d button.dn,button.dn{margin:.2em 0 .4em;padding:.4em 1.6em;font:600 15px system-ui;letter-spacing:.2em;color:#fc6;background:#0000;border:1px solid #fc69;border-radius:8px;box-shadow:none;cursor:pointer}/* 전사 카드 '난이도 낮추기' (다시 하기 뒤) */`);
      const nh=G.params.has('nohud');
      ui.vl=G.el('div',{id:'vl'});ui.bk=G.el('div',{id:'bk'});
      const lg=G.logo&&G.logo.clkky;// 개발사 로고 (mod_logo — 없으면 빼고)
      ui.ov=G.el('div',{id:'ov',innerHTML:`<h1>SECOND<i>KOREAN WARS</i></h1>`
        + `<div class=hm><button class=sg data-f>캠페인</button><button class=mt data-f>온라인</button>${G.credits?'<button class=cd data-f style=display:none>크레딧</button>':''}<p class=mn role=status>이 기기에서는 쓸 수 없습니다</p></div>`
        + `<div class=sp><div class=df data-f style=display:none><span>난이도</span><button class=dd data-d=-1 aria-label="난이도 낮추기">◂</button><b></b><button class=du data-d=1 aria-label="난이도 올리기">▸</button></div><button class=ct data-f>이어하기<small data-i18n-skip></small></button><button class=nw data-f>처음부터</button><div class=cf><p></p><div><button class=cy data-f>시작</button><button class=cn data-f>취소</button></div></div><button class=bk data-f>◂ 뒤로</button></div>`
        + `<div class=dkb></div><div class=k><b>컷신</b> 마우스: 둘러보기 · Space: 건너뛰기 (누르고 있으면 빨리 감기)<br><b>전투</b> WASD 이동 · 마우스 조준 · 왼쪽 클릭 사격 · 오른쪽 클릭 정조준 · R 재장전 · E 줍기 · Shift 달리기 · Space 점프 · C 앉기<br><b>F2</b> 그래픽 설정 · <b>↑ ↓ Enter</b> 선택 · <b>Esc</b> 뒤로</div>`
        + (lg?`<img class=lg src="${lg.src}" alt="${lg.alt||'CLKKY STUDIO'}" width=${lg.w||800} height=${lg.h||612} draggable=false>`:'')});
      const q=c=>ui.ov.querySelector(c);
      Object.assign(ui,{sg:q('.sg'),mt:q('.mt'),cd:q('.hm .cd'),mn:q('.mn'),df:q('.sp .df'),dv:q('.df b'),ct:q('.ct'),ctl:q('.ct small'),nw:q('.nw'),cfp:q('.cf p'),cy:q('.cy'),cn:q('.cn'),back:q('.sp .bk')});
      ui.dl=G.el('div',{id:'dl'});ui.cap=G.el('div',{id:'cap'});ui.ttl=G.el('div',{id:'ttl'});
      ui.sk=G.el('div',{id:'sk',textContent:'Space · 건너뛰기 ▸'});ui.sk._k=ui.sk.textContent;ui.end=G.el('div',{id:'end'});
      ui.cpt=G.el('div',{id:'cpt',textContent:'체크포인트'});ui.sgm=[0,1,2].map(()=>G.el('div',{className:'sgm'}));// 1.06: 체크포인트 알림 · 남은 적 ▼ 표지
      if(nh) for(const k of ['dl','cap','ttl','sk','cpt']) ui[k].style.visibility='hidden';
      // 홈 버튼 (마우스 · 손가락) — 버튼은 포커스를 잡지 않음 (Enter 가 버튼 기본 동작과 겹쳐 두 번 눌리지 않게) · 마우스를 올리면 그 버튼이 고른 것
      ui.sg.onclick=()=>home('single');
      ui.mt.onclick=()=>{if(G.lobby&&G.lobby.open()) return;H.mn=2.5;ui.mn.classList.add('on');};// 온라인: 방 만들기 · 참가 (mod_lobby) — 이 기기에서 못 쓰면 안내 2.5초 (화면은 그대로)
      ui.ct.onclick=()=>{const n=saved();n?play(n,cpGet(n)||undefined):home('single');};// 이어하기: 그 스토리 (체크포인트가 있으면 그 자리부터 — 스토리의 start(o))
      ui.nw.onclick=()=>saved()>=2||cpGet(saved())?ask(1):(cpClear(),play(1));// 처음부터: 스토리 2 이상 저장 · 체크포인트가 있으면 확인
      ui.cy.onclick=()=>{cpClear();play(1);};ui.cn.onclick=()=>ask(0);ui.back.onclick=()=>home('home');
      ui.cd&&(ui.cd.onclick=()=>credits());// 크레딧 (엔딩을 본 사람만 보임)
      ui.df.onclick=e=>{const b=e.target.closest&&e.target.closest('button');diff.step(b&&b.dataset.d==='-1'?-1:1);};// 난이도: ◂ ▸ · 줄의 나머지(또는 Enter) = 다음 단계 (마지막 다음은 쉬움 — 엔딩 전에는 쉬움 · 보통만)
      ui.ov.querySelectorAll('[data-f],.df button').forEach(b=>b.tabIndex=-1);
      ui.ov.addEventListener('mousedown',e=>{e.target.closest&&e.target.closest('button')&&e.preventDefault();});
      ui.ov.addEventListener('mouseover',e=>{const b=e.target.closest&&e.target.closest('[data-f]'),i=b?items().indexOf(b):-1;if(i>=0&&i!==H.f){H.f=i;focus();}});
      ui.end.addEventListener('click',()=>{TR.n&&trSkip();});// 장 넘김 카드: 클릭 · 탭 = 건너뛰기
      home('home');G.i18n&&G.i18n.onChange&&G.i18n.onChange(()=>ctl(H.n));// 언어를 바꾸면 이어하기 줄을 다시 씀
      ui.sk.onclick=()=>{if(NGG()) return;S.nx=Math.min(S.nx,S.t);S.lineEnd=S.t;NG()&&G.coop.sn===1&&G.coop.skip(1,S.line);};// 온라인: 방장만 · 손님도 같은 줄에서 건너뜀
      // Space 한 번 = 건너뛰기 버튼 (스토리 1~5 공용 #sk, 보일 때만 · 일시정지 중 제외) · 누르고 있으면 빨리 감기
      //   걸어서 조작 중(G.foot)에는 Space = 점프 → 건너뛰기는 Tab (#sk 가 그때도 보이는 것은 스토리 4 의 1인칭뿐 · 터치 #sk 도 그때는 Tab 을 보냄)
      addEventListener('keydown',e=>{if(e.code!==(G.foot?'Tab':'Space')||e.repeat||G.paused)return;const b=document.getElementById('sk');if(b&&b.style.display==='block'&&b.style.visibility!=='hidden')b.click();});
      addEventListener('keydown',e=>{
        const c=e.code,ent=c==='Enter'||c==='NumpadEnter';
        if(TR.n){if((c==='Space'||ent)&&!G.paused){e.preventDefault();e.repeat||trSkip();}return;}// 장 넘김 카드: 새로 누른 Space · Enter = 건너뛰기
        if(S.on||actN()||ui.ov.style.display==='none'||ui.ov.style.visibility==='hidden'||G.paused) return;
        if(ent){// 고른 버튼 (홈 = 캠페인 · 캠페인 칸 = 이어하기, 없으면 처음부터) — 누르고 있는 Enter(자동 반복 — 예: 크레딧을 Enter 로 건너뛰고 손을 안 뗌)로는 아무 일 없음
          e.preventDefault();if(e.repeat) return;
          const a=document.activeElement;a&&a!==document.body&&ui.ov.contains(a)&&a.blur&&a.blur();
          const b=items()[H.f];b&&b.click();
          if(G.credits&&G.credits.on) e.stopImmediatePropagation();// 크레딧을 연 Enter 가 같은 눌림으로 크레딧을 건너뛰지 않게 (mod_credits 의 keydown 은 이 뒤)
          return;
       }
        if(c==='Escape'||c==='Backspace'){if(H.cf||H.v==='single'){e.preventDefault();e.repeat||(H.cf?ask(0):home('home'));}return;}// 뒤로 (홈에서는 아무 일 없음)
        if(c==='ArrowUp'||c==='ArrowDown'){e.preventDefault();const L=items();if(L.length){H.f=(H.f + (c==='ArrowDown'?1:L.length - 1)) % L.length;focus();}}
        if((c==='ArrowLeft'||c==='ArrowRight')&&!H.cf&&items()[H.f]===ui.df){e.preventDefault();e.repeat||diff.step(c==='ArrowLeft'?-1:1);}// 난이도 줄: ← → 바꾸기
     });
      G.canvas.addEventListener('click',()=>{S.on&&S.beat!=='end'&&S.cm!=='fps'&&G.canvas.requestPointerLock&&G.canvas.requestPointerLock();}); // 전투(fps)는 mod_fps 가 고정을 요청 — 한 클릭에 두 번 요청하면 Blink 가 고정 없는 pointerlockchange 를 먼저 보내 PC판 일시정지 메뉴가 열림
      addEventListener('mousemove',e=>{
        if(!S.on||S.cm==='fps'||!(document.pointerLockElement===G.canvas||e.buttons)) return;
        S.yaw=wrp(S.yaw - e.movementX*.0025);S.pit=cl(S.pit - e.movementY*.0025,-.8,.6);S.mv=2.5;// 좌우 한 바퀴 (좌석에서 뒤를 보면 몸을 돌림 — camera)
     });
      G.setEnv({cloud:.7,sunEl:34,sunAz:65,haze:.3});
   },
    update,
    prepare(){try {sgDraw();} catch (e){G.err('[story] ' + e);ui.sgm=null;}}
 },'story');
  G.mode==='story'&&G.order.unshift(G.order.pop());// 스토리 update 가 맨 앞: 기체 변환이 같은 프레임에 반영
}
