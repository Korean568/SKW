'use strict';
/* ARMS — 스토리 1·2·4 공용 무기 엔진: 11종 표 · 4칸 인벤토리 · 구경별 탄약 · 사격 모드 · 히트스캔 · RPG-7 로켓 · M134 회전 · 조준/배율 겹침 ·
   바닥 드랍(반짝임 · ▼ 표지 · E 줍기 · 교체) · 스토리 잠금(bind/allow/busyE/present) · 테스트 훅(wep · arms=all · drops=all · dbg · D)
   1.12: 칸 1 소총 · 2 권총/기관단총 · 3 아무 총(비면 주먹) · 4 유틸리티(수류탄 · 화염병 · 그래플링 훅 · 수갑) · 바닥 유틸리티 줍기 · 체크포인트 v2 ·
         원격 모습 onFx/fx (온라인 친구의 던지기 · 폭발 · 불 · 줄 · 주먹 — 피해 없음) · 어댑터 A.pull(목표,dt) · A.onCuff(P) · allow().util */
{
  const R=Math.random,{sin,cos,tan,atan,atan2,hypot,min,max,abs,PI,sqrt}=Math,cl=G.clamp;
  const v3=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],nrm=a=>{const l=hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];};
  const fwd=(y,p)=>[sin(y)*cos(p),sin(p),cos(y)*cos(p)];
  const PP=()=>G.people||{};

  /* ── 무기 표 (§1b): slot P 주무기 · S 보조 · H 중화기 · md 사격 모드 · sp 비조준 퍼짐 · ad 조준 시 퍼짐 배율 · fv 조준 시야 배율 · zm 광학 배율 · ov 겹침 ·
        sc T 스코프(1 장착 가능 · 2 일체형 · 0 불가) · tr 예광탄 간격 · fl 섬광 · pk 바닥 줍기(장전+예비) · ch 약실 +1 · fb 모델 없을 때 대체 총 ·
        mg 자석 조준 원뿔 반각 (M134 '개사기': 조준선 둘레 mg 안의 가장 가까운 적 · 구조물로 탄이 휘어 들어감 — 어댑터 targets() 가 있을 때) ── */
  const W={};
  const def=(id,n,sh,o)=>W[id]=Object.assign({id,n,sh,slot:'P',cal:'556',mag:30,rate:.075,md:['auto','burst','semi'],dmg:40,sp:.013,ad:.3,kick:.02,rl:2,fv:.8,zm:1,ov:'',mv:1,pk:[30,60],sc:1,tr:1,fl:.02,snd:'r556',cls:'rifle',fb:'rifle',ch:1},o);
  def('k2','K2 소총','K2',{rate:.08,sp:.014,kick:.021,rl:2.1});
  def('k2c1','K2C1 소총','K2C1',{kick:.018});
  def('k2c','K2C 카빈','K2C',{rate:.072,dmg:37,sp:.012,ad:.26,kick:.017,rl:1.9,fv:.72,mv:1.03,dot:1,as:1.3,snd:'r556c'});
  def('k2a','K2A 소총','K2A',{sp:.012,kick:.019,rl:1.9});
  def('m16','M16 소총','M16',{rate:.07,md:['burst','semi'],dmg:44,sp:.01,ad:.25,kick:.019,rl:2.2,fv:.74,mv:.97,snd:'r556l'});
  def('aug','AUG A1 소총','AUG',{rate:.085,md:['auto','semi'],sp:.011,ad:.22,kick:.016,rl:2.6,zm:1.5,ov:'ring',sc:2,cls:'bullpup',snd:'r556b'});
  def('akm','AKM 소총','AKM',{cal:'762r',rate:.1,md:['auto','semi'],dmg:46,sp:.016,kick:.024,rl:2.3,mv:.98,snd:'r762',fb:'ak'});
  def('k14','K14 저격소총','K14',{cal:'762n',mag:5,rate:1.25,md:['bolt'],dmg:150,sp:.05,ad:.016,kick:.09,rl:3,zm:6,ov:'scope',sc:2,mv:.9,pk:[5,10],fl:.015,snd:'k14',pen:1});
  def('k7','K7 기관단총','K7',{slot:'S',cal:'9',rate:.06,dmg:26,sp:.011,ad:.45,kick:.012,rl:1.8,fv:.85,mv:1.06,sc:0,tr:0,fl:.008,snd:'smg9s',cls:'smg',fb:'pistol',quiet:1});
  def('k5','K5 권총','K5',{slot:'S',cal:'9',mag:13,rate:.17,md:['semi'],dmg:36,sp:.01,ad:.4,kick:.03,rl:1.4,fv:.85,mv:1.08,sc:0,snd:'pistol',cls:'pistol',fb:'pistol'});
  def('rpg7','RPG-7','RPG-7',{slot:'H',cal:'rkt',mag:1,rate:.6,md:['single'],sp:.006,ad:.5,kick:.12,rl:4,zm:2.7,ov:'pgo',sc:2,mv:.85,pk:[1,4],fl:0,snd:'rpgl',cls:'shoulder',ch:0});
  def('m134','M134 미니건','M134',{slot:'H',cal:'762n',mag:500,rate:.02,md:['spin'],dmg:65,mg:.16,sp:.022,ad:1,kick:.006,rl:6,mv:.55,pk:[500,300],sc:0,tr:3,fl:.03,snd:'',cls:'hip',ch:0,noads:1});
  const CAP={556:240,'762r':240,'762n':300,9:150,rkt:4}; // 예비 탄약 상한 (구경 공용)
  const MODE={auto:'연사',burst:'점사',semi:'단발',bolt:'볼트',single:'단발',spin:'연사'};
  const SLOTS={P:[0,2],S:[1,2],H:[2]},HEAVY=id=>W[id]&&W[id].slot==='H'; // 1.12 칸: 1 소총(P)만 · 2 권총·기관단총(S)만 · 3 아무 총(P·S·H — RPG-7 · M134 는 여기만, 비면 주먹) · 4 유틸리티 (총 없음 · inv.slot[3] 은 언제나 null)
  const ON={free:1,fire:1,ads:1,sw:1,use:1,rl:1},OFF={free:0,fire:0,ads:0,sw:0,use:0,rl:0};
  const ID=Object.keys(W).filter(k=>k!=='k5'); // 바닥에 놓이는 11종
  def('bds','백두산 권총','백두산',{inf:1,slot:'S',cal:'9',mag:15,rate:.17,md:['semi'],dmg:36,sp:.01,ad:.4,kick:.03,rl:1.4,fv:.85,mv:1.08,sc:0,snd:'pistol',cls:'pistol',fb:'pistol'}); // 스토리 3 고혁명 (1.06): 북한 백두산 권총 (CZ 75 계열 · 15발) · K5 와 같은 수치 · 모델 R.bds (mod_guns, 없으면 'pistol') · 9 mm 공용 — ID 뒤에 정의 (바닥에 놓이지 않음)
  const OV0={pgo:.3,ring:.45}; // 겹침이 시작되는 조준 정도 (기본 .6)
  /* ── 1.12 맨손 · 유틸리티: UN 이름 [이름, 짧은 이름] · UMAX 최대 · UKIT 스토리 시작 수 · W 에는 셀 수 없는(enumerable false) 자리 표시 항목만
        (스토리 코드의 G.arms.W[G.arms.cur].mag · .cal · .md 가 'fist' · 유틸리티에서도 깨지지 않게 — Object.keys(W) · ID · 온라인 총 번호는 그대로) ── */
  const UT=['nade','molo','hook','cuff'],UX=[...UT,'syr'],UMAX={nade:4,molo:3,hook:1,cuff:4,syr:3}, // UX = 손에 드는 유틸리티 전부 (syr 청산가리 주사기: 제 3차 한국전쟁 — util.give 로만 생김 · 바닥 · 저장 없음)
   UCAP={nade:3,molo:2,cuff:1},UW={nade:5,molo:3,cuff:1.2};
  const UN={fist:['주먹','주먹'],nade:['수류탄','수류탄'],molo:['화염병','화염병'],hook:['그래플링 훅','훅'],cuff:['수갑','수갑'],syr:['청산가리 주사기','주사기']};
  const U4={nade:2,molo:1,hook:1,cuff:2},UKIT={1:U4,2:U4,3:{nade:1,molo:1,hook:1,cuff:2},4:U4,5:U4};
  for(const k in UN)Object.defineProperty(W,k,{enumerable:false,value:Object.freeze({id:k,n:UN[k][0],sh:UN[k][1],slot:k==='fist'?'F':'U',cal:'',mag:0,md:['semi'],dmg:0,sp:.01,ad:1,kick:0,rl:1,fv:1,zm:1,ov:'',mv:1.06,pk:[1,0],sc:0,tr:0,fl:0,snd:'',cls:k==='fist'?'fist':'util',fb:'pistol',ch:0,nog:1})});
  const GUN=id=>typeof id==='string'&&!!W[id]&&!W[id].nog; // 진짜 총 (칸 · 줍기 · 검사)
  const fireF=()=>12;fireF.u='molo'; // 화염병 불: 0.5초마다 12 (거리 무관)

  /* ── 상태 ── */
  const inv={slot:[null,null,null,null],cur:0,mag:{},pool:{},mode:{},scope:{},last:{P:0,S:1,H:2},ut:{nade:0,molo:0,hook:0,cuff:0},uc:'nade',pv:0}; // ut 유틸리티 수 · uc 고른 유틸리티 · pv 4번 칸 전에 든 칸 (다 쓰면 돌아감)
  const st={cd:0,rl:0,rc:0,rlT:1,sw:0,swT:.45,bn:0,trig:0,cyc:0,spin:0,spa:0,acc:0,ft:0,spr:0,kick:0,ads:0,so:0,shake:0,lf:'',lfT:-9,br:2,brk:0,lt:0,dryT:0,note:'',noteT:0,msg:'',msgT:0,e0:0,k0:{},sT0:0,pT:-9,uT:-9,uk:'',fL:0};
  const view={fovK:1,zoom:1,ov:'',ovA:0,kick:0,hide:0,sens:1,mv:1,ads:0,lock:0,scope:0,nosprint:0};
  const inp={fire:0,ads:0,rl:0,use:0,mode:0,scope:0,slot:0,wh:0,breath:0};
  const vk={p:0,y:0,r:0,z:0},vkv={p:0,y:0,r:0,z:0},rc={p:0,y:0,vp:0,vy:0,tp:0,ty:0,n:0,idle:9,pe:null,ye:null,pu:0,puv:0,id:''}; // G1 반동: vk = view.rk 1인칭 모델 스프링 출력 (p 들림 · y 좌우 · r 롤 rad · z 뒤로 m) · rc = view.rc 카메라 반동 (p,y 지금 더한 시점 rad · tp,ty 목표 · n 연사 번호 · idle 쉰 시간 · pu 후폭풍 밀림 m)
  const RC0={b:0,hw:.35,w:40,z:1,p:1,r:1,y:1},RC={k2:{b:-.08},k2c1:{b:-.05},k2c:{b:.05,hw:.32},k2a:{b:.02},m16:{b:.06,hw:.3},aug:{hw:.3,p:.8},akm:{b:.18,hw:.42,z:1.1,p:1.2},k14:{hw:.25,w:22,z:1.3,p:1.1,r:1.6},k7:{b:.1,hw:.45,z:.8,p:.7},k5:{hw:.3,w:34,z:.8,p:1.6,r:.6},bds:{hw:.3,w:34,z:.8,p:1.6,r:.6},rpg7:{hw:.2,w:16,z:1.4,p:.7,r:.5},m134:{hw:1.2,w:30,z:.5,p:.25,r:.4,y:2}}; // 총마다 성격: b 좌우 치우침 · hw 좌우 흔들림 (×kick) · w 카메라 스프링 ω · z p r y 1인칭 모델 배율
  const RCM={},rcOf=id=>RCM[id]||(RCM[id]=Object.assign({},RC0,RC[id]));
  const hs1=(a,b)=>{let h=Math.imul(a^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x632be5ab,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;h=Math.imul(h,0x297a2d39);h^=h>>>15;return(h>>>0)/4294967296;}; // 결정적 해시 0..1 (반동 무늬 — Math.random 아님)
  const wsd=id=>{let h=0x811c9dc5|0;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);return h;};
  const spr=(o,k,v,t,w,z,dt)=>{const n=Math.max(1,Math.ceil(dt*240-1e-9)),h=dt/n;for(let i=0;i<n;i++){o[v]+=(-w*w*(o[k]-t)-2*z*w*o[v])*h;o[k]+=o[v]*h;}}; // 감쇠 스프링 (반암시 오일러 · 1/240 초 나눠서 — 프레임률 무관)
  const sprV=(k,t,w,z,dt)=>{const n=Math.max(1,Math.ceil(dt*240-1e-9)),h=dt/n;let x=vk[k],v=vkv[k];for(let i=0;i<n;i++){v+=(-w*w*(x-t)-2*z*w*v)*h;x+=v*h;}vk[k]=x;vkv[k]=v;}; // 1인칭 모델 스프링 한 축
  const rcRest=id=>{const w=id&&W[id];return w?min(.25,max(.09,w.rate*1.3)):.12;}; // 이만큼 쏘지 않으면 (방아쇠를 뗌) 카메라 반동이 돌아옴
  function rcZero(){Object.assign(rc,{p:0,y:0,vp:0,vy:0,tp:0,ty:0,n:0,idle:9,pe:null,ye:null,pu:0,puv:0,id:''});for(const k in vk)vk[k]=vkv[k]=0;view.roll=view.push=0;}
  view.rk=vk;view.rc=rc;view.roll=0;view.push=0;
  const D={shots:0,hits:0,blasts:0,selfHits:0,blocked:0,bb:0,unarmed:0,dry:0,spinUp:0,maxRays:0,autoRl:0,kw:{},rounds:{},drops:0,mg:0,
    punch:0,ph:0,thrown:{},hooks:0,pulls:0,cuffs:0,burn:0,fires:0,ticks:0,udrops:0,upick:0,fx:0,fxIn:0}; // 1.12: 주먹 · 맞힘 · 던진 수 · 훅 · 끌려감(도착) · 수갑 · 불에 데임 · 불 · 불 피해 틱 · 바닥 유틸리티 · 주움 · 보낸/받은 원격 모습
  const rk={on:0,p:[0,0,0],v:[0,0,0],t:0,d:0,prop:null};
  const pj=[],fa=[],rr=[],hk={on:0,t:0,to:null,prop:null}; // 날아가는 수류탄 · 화염병 (own 0 = 원격 모습) · 불 자리 · 원격 줄 · 내 훅
  const ms={l:0,r:0,wh:0};
  let A=null,T=0,ui={},pres=null,hudT=0,mkT=0,mkL=[],pz=0;

  const props=()=>Array.isArray(PP().props)?PP().props:(api._props||(api._props=[]));
  const cur=()=>inv.slot[inv.cur];
  const hasU=()=>UX.some(u=>inv.ut[u]>0),first=()=>{const i=inv.slot.findIndex(Boolean);return i<0?2:i;}; // 첫 총 칸 (총이 없으면 3번 = 주먹)
  const okS=s=>s<2?!!inv.slot[s]:s===2||s===3&&hasU(); // 고를 수 있는 칸: 1 · 2 는 총이 있을 때 · 3 언제나 (비면 주먹) · 4 유틸리티가 있을 때
  const uSel=()=>inv.ut[inv.uc]>0?inv.uc:UX.find(u=>inv.ut[u]>0)||''; // 4번 칸에 보일 유틸리티
  const hand=()=>cur()||(inv.cur===3&&uSel()||'fist'); // 손에 든 것: 총 id · 'fist' · 유틸리티 id
  const inf=id=>!!(A&&typeof A.inf==='function'&&A.inf(id)); // 선택 어댑터 갈고리 A.inf(총 id · 유틸리티 id) → 참 = 예비 탄창 · 유틸리티가 줄지 않음 (제 3차 한국전쟁 K2 · K5 · 주사기 — 없으면 예전 그대로)
  const fpOff=()=>{const f=PP().fp;return!!f&&f.on===0&&!f.hide;}; // 1인칭 모델 꺼짐 (컷신) — 스코프로 숨긴 것은 제외
  const mkey=id=>{const gm=G.gunModels;return gm&&gm[id]&&Array.isArray(PP().props)?id:W[id]?W[id].fb:id;}; // 모델 없으면 'ak'/'rifle'/'pistol'
  const addPool=(c,n)=>{const h=inv.pool[c]|0,v=min(CAP[c],h+max(0,n));inv.pool[c]=v;return v-h;};
  const scoped=id=>W[id].sc===1&&inv.scope[id]; // T 로 단 스코프
  const zoomOf=id=>{const w=W[id];return scoped(id)?3.5:w.zm;};
  const ovOf=id=>scoped(id)?'scope':W[id].ov;
  const gain=it=>{const c=W[it.id].cal;return inv.slot.includes(it.id)?max(0,min(it.loaded+it.res,CAP[c]-(inv.pool[c]|0))):-1;}; // 'own' 줍기로 실제 늘 탄약 (-1: 없는 총)
  const say=(t,d=1.5)=>{st.msg=t;st.msgT=T+d;};
  const note=t=>{if(T>st.noteT-.5){st.note=t;st.noteT=T+1.5;}}; // 1.5초 · 연타 제한
  const tell=(t,d=1.5)=>{st.msg=t;st.msgT=T+d;}; // 1.12 유틸리티 알림 (HUD 안내 줄 — 대사 아님)
  const emit=m=>{const f=api.onFx;if(typeof f!=='function')return;D.fx++;try{f(m);}catch(e){G.err('arms onFx '+(e.stack||e));}}; // 내 유틸리티가 보이는 일을 함 → 온라인 중계 (작은 JSON)
  const r2=p=>p.map(v=>Math.round(v*100)/100);
  const snd=(n,o)=>n&&G.sfx?G.sfx.play(n,o||{}):null;
  const rlCut=()=>{st.rv&&G.sfx&&G.sfx.stop&&G.sfx.stop(st.rv);st.rv=null;}; // 재장전이 끊기면 그 소리도 (탄띠 5초 · 로켓 3초)

  /* ── 인벤토리 ── */
  function reset(){
    inv.slot=[null,null,null,null];inv.cur=0;inv.mag={};inv.pool={};inv.mode={};inv.scope={};inv.last={P:0,S:1,H:2};inv.ut={nade:0,molo:0,hook:0,cuff:0};inv.uc='nade';inv.pv=0;
    Object.assign(st,{cd:0,rl:0,rh:0,sw:0,bn:0,trig:0,cyc:0,spin:0,acc:0,ft:0,spr:0,kick:0,ads:0,so:0,shake:0,lf:'',lfT:-9,br:2,brk:0,note:'',noteT:0,msg:'',msgT:0,pT:-9,uT:-9,uk:''});
    rocketOff();sndOff();rlCut();utilOff();rcZero();
  }
  function canTake(id){ // 'own' 탄약만 · 'free' 빈 칸 · 'swap' 교체 · '' 총이 아님
    if(!GUN(id))return'';
    if(inv.slot.includes(id))return'own';
    return SLOTS[W[id].slot].some(i=>!inv.slot[i])?'free':'swap';
  }
  function take(id,loaded,res){ // 줍기 규칙 §3.7: 손에 든 총은 바뀌지 않는다 (교체할 때만 · 1.12: 주먹으로 비어 있던 3번 칸을 채우면 그 총을 듦)
    const w=W[id];if(!GUN(id))return'';
    if(inv.slot.includes(id)){addPool(w.cal,loaded+res);snd('pick');return'own';}
    const ss=SLOTS[w.slot],fr=ss.find(i=>!inv.slot[i]);
    let s=fr,r='free';
    if(fr==null){ // 칸이 차 있음: 손의 칸(이 총이 들어갈 수 있으면), 아니면 마지막에 쓴 같은 분류 총의 칸 (지금도 그 분류가 들어 있을 때만), 아니면 같은 분류 총이 든 첫 칸과 교체 → 발밑에 떨어뜨림 (장전 수 유지)
      const gc=i=>inv.slot[i]&&W[inv.slot[i]].slot,lw=inv.last[w.slot]; // 1.12: 3번 칸은 분류가 섞임 — last.P 가 3번을 가리켜도 그 사이 RPG-7 · M134 로 바뀌었으면 쓰지 않음
      s=ss.includes(inv.cur)?inv.cur:ss.includes(lw)&&gc(lw)===w.slot?lw:ss.find(i=>gc(i)===w.slot)??ss[0];
      dropGun(inv.slot[s]);r='swap';
    }
    if(s===inv.cur){rlCut();st.sw=st.swT=.4;st.rl=0;st.cd=.4;st.spin=0;st.bn=0;st.cyc=0;st.ft=0;} // 손의 총 상태(노리쇠 · 회전)는 새 총으로 넘어가지 않음 (주먹 → 3번 칸 총도 꺼내는 동작)
    s===inv.cur&&(inv.last[w.slot]=s);
    inv.slot[s]=id;inv.mag[id]=loaded;inv.mode[id]=0;inv.scope[id]=0;addPool(w.cal,res);
    if(r==='free')say(`${w.n} 획득 — [${s+1}] 으로 교체`,2.5);
    snd(r==='swap'?'swap':'pick');return r;
  }
  function dropGun(id){
    if(!id||!A)return;
    const me=A.me(),y=me.yaw||0,p=[me.p[0]-cos(y)*.3+sin(y)*.25,me.p[1],me.p[2]+sin(y)*.3+cos(y)*.25];
    p[1]=A.ground(p[0],p[2],me.p[1]);
    add(id,p,y+1.2+R(),inv.mag[id]|0,0,{pl:1});delete inv.mag[id];
  }
  function give(id,full){ // 테스트: 칸 규칙대로 넣고 손에 든다 (빈 칸이 없으면 손의 칸 · 아니면 그 분류의 마지막 칸을 덮어씀)
    const w=W[id];if(!GUN(id))return;
    const ss=SLOTS[w.slot];let s=inv.slot.indexOf(id);
    if(s<0){s=ss.find(i=>!inv.slot[i]);if(s==null)s=ss.includes(inv.cur)?inv.cur:ss[ss.length-1];}
    inv.slot[s]=id;inv.mag[id]=w.mag;inv.mode[id]=0;inv.scope[id]=0;addPool(w.cal,full?CAP[w.cal]:w.pk[1]);
    inv.cur<3&&inv.cur!==s&&(inv.pv=inv.cur);inv.cur=s;inv.last[w.slot]=s;
  }
  const KIT={1:[['k2c1',30,120],['k7',30,60]],2:[['akm',30,90]],3:[['bds',15,90]],4:[['k2c1',30,120]],5:[['k2c1',30,120],['k7',30,60]]}; // 스토리 시작 장비 [총, 장전, 예비] · 3 = 고혁명 백두산 권총만 (예비 탄창 무한 — mod_story3)
  let kitN=0; // 마지막으로 받은 시작 장비의 스토리 (snap · topUp · restore 가 씀)
  function kit(story){ // 스토리 시작 장비 (스토리 사이 이월 없음)
    reset();kitN=KIT[story]?story:0;
    const K=KIT[story]||[];
    for(const[id,m,r]of K){const s=SLOTS[W[id].slot].find(i=>!inv.slot[i]);if(s==null)continue;inv.slot[s]=id;inv.mag[id]=m;inv.mode[id]=0;inv.scope[id]=0;addPool(W[id].cal,r);}
    const U0=UKIT[story];if(U0)for(const u of UT)inv.ut[u]=U0[u]|0; // 1.12 시작 유틸리티 (스토리 사이 이월 없음)
    inv.cur=first();
    if(G.params.get('arms')==='all'){for(const[id,s]of[['k2c1',0],['k7',1],['rpg7',2]])if(!inv.slot[s]&&!inv.slot.includes(id)){inv.slot[s]=id;inv.mag[id]=W[id].mag;inv.mode[id]=0;inv.scope[id]=0;}for(const c in CAP)inv.pool[c]=CAP[c];for(const u of UT)inv.ut[u]=UMAX[u];} // 1.12: 빈 칸만 채움 — 1 소총 · 2 기관단총 · 3 RPG-7 (3번에 소총 · 권총을 먼저 넣지 않음 → 스토리 2 · 3 도 RPG-7) + 유틸리티 최대
    const wp=G.params.get('wep');GUN(wp)&&give(wp,0);
    inv.uc=uSel()||'nade';inv.pv=inv.cur<3?inv.cur:first();
    st.msg='';
  }
  /* ── 체크포인트 (1.06 · CONTRACT v9): snap() = JSON 으로 옮길 수 있는 인벤토리 · restore(s,{floor}) 되살리기 · topUp() 시작 탄약까지 채우기 ── */
  function snap(){ // {v:2, k 시작 장비 스토리, slot[4], cur, mag{총}, pool{구경}, mode{총}, scope{총}, last{P,S,H}, ut{nade,molo,hook,cuff}, uc} — 바닥 드랍 · 손의 상태(장전 중 · 노리쇠)는 넣지 않음
    const ids=inv.slot.filter(Boolean),pick=(o,ks)=>{const r={};for(const k of ks)if(o[k]!=null)r[k]=+o[k]||0;return r;};
    return {v:2,k:kitN,slot:inv.slot.map(x=>x||null),cur:inv.cur,mag:pick(inv.mag,ids),pool:pick(inv.pool,Object.keys(CAP)),mode:pick(inv.mode,ids),scope:pick(inv.scope,ids),last:{P:inv.last.P,S:inv.last.S,H:inv.last.H},ut:pick(inv.ut,UT),uc:inv.uc};
  }
  function topUp(k){ // 들고 있는 시작 장비 총의 예비 탄약(구경 공용)을 시작 때만큼으로 올림 — 칸 · 손에 든 총은 그대로. 늘어난 발 수
    const K=KIT[k??kitN]||[];let n=0;
    for(const[id,,r]of K)if(inv.slot.includes(id)){const c=W[id].cal,h=inv.pool[c]|0;if(h<r){inv.pool[c]=min(CAP[c],r);n+=inv.pool[c]-h;}}
    return n;
  }
  function restore(s,o={}){ // snap() 을 되살림 (bind · kit 뒤에). 총 id · 칸 · 수를 검사 — 망가졌으면 시작 장비(kit). o.floor: topUp 까지. 들고 있는 총에 탄이 하나도 없으면 시작 장비. true = 스냅샷대로
    const k=s&&KIT[s.k]?s.k:KIT[o.kit]?o.kit:kitN,num=(v,a,b)=>Number.isFinite(+v)?cl(Math.round(+v),a,b):a;
    const v1=!!s&&s.v===1,sl=s&&typeof s==='object'&&Array.isArray(s.slot)&&s.slot.length===4?s.slot.map(x=>x||null):null;
    let cu=s&&s.cur,ls=s&&s.last;
    if(sl&&v1){ // 1.11 이전 칸 [소총 · 보조 · 소총 B · 중화기] → 1.12: 옛 4번 중화기는 3번이 비었으면 그리로, 아니면 버림 · 옛 3번 소총은 그대로
      const h=sl[3];sl[3]=null;
      if(h){if(!sl[2]){sl[2]=h;cu===3&&(cu=2);}else cu===3&&(cu=-1);}
      ls=ls&&typeof ls==='object'?{P:ls.P,S:ls.S,H:2}:null;
    }
    const ids=sl?sl.filter(Boolean):[];
    const ok=!!sl&&(v1||s.v===2)&&!sl[3]&&ids.length>0&&new Set(ids).size===ids.length
      &&sl.every((id,i)=>id==null||GUN(id)&&SLOTS[W[id].slot].includes(i));
    if(!ok){kit(k);return false;}
    reset();kitN=k;inv.slot=sl;
    for(const id of ids){const w=W[id];inv.mag[id]=num(s.mag&&s.mag[id],0,w.mag+(w.ch?1:0));inv.mode[id]=num(s.mode&&s.mode[id],0,w.md.length-1);inv.scope[id]=w.sc===1&&s.scope&&s.scope[id]?1:0;}
    for(const c in CAP)inv.pool[c]=num(s.pool&&s.pool[c],0,CAP[c]);
    const U0=UKIT[k]; // 유틸리티: v2 는 저장된 수 (최대까지) · v1 은 그 스토리의 시작 수
    for(const u of UT)inv.ut[u]=!v1&&s.ut&&typeof s.ut==='object'?num(s.ut[u],0,UMAX[u]):U0?U0[u]|0:0;
    inv.uc=UT.includes(s.uc)&&inv.ut[s.uc]>0?s.uc:uSel()||'nade';
    inv.cur=Number.isInteger(cu)&&cu>=0&&cu<4&&okS(cu)?cu:first();
    for(const g of['P','S','H']){const v=ls&&ls[g];inv.last[g]=Number.isInteger(v)&&SLOTS[g].includes(v)?v:{P:0,S:1,H:2}[g];}
    inv.pv=inv.cur<3?inv.cur:first();
    if(o.floor)topUp(k);
    if(!ids.some(id=>(inv.mag[id]|0)>0||(inv.pool[W[id].cal]|0)>0)){kit(k);return false;}
    st.msg='';return true;
  }
  function sw(s){ // 1~4 칸 교체 (1 · 2 빈 칸 무시 · 3 은 비면 주먹 · 4 는 유틸리티가 있을 때, 이미 4 면 다음 유틸리티) · 중화기는 .9초
    if(hk.on||!okS(s))return;
    if(s===inv.cur){s===3&&ucycle();return;}
    const id=inv.slot[s],t=HEAVY(id)||HEAVY(cur())?.9:.45;
    s===3&&(inv.uc=uSel());
    rlCut();inv.cur<3&&(inv.pv=inv.cur);inv.cur=s;id&&(inv.last[W[id].slot]=s);Object.assign(st,{rl:0,cd:t,sw:t,swT:t,bn:0,cyc:0,spin:0,ft:0});snd('swap',{gain:.6});
  }
  function ucycle(){ // 4번을 다시 누름: 가진 다음 유틸리티 (수류탄 → 화염병 → 훅 → 수갑)
    const i=UX.indexOf(inv.uc);
    for(let k=1;k<UX.length;k++){const u=UX[(i+k)%UX.length];if(inv.ut[u]>0){inv.uc=u;Object.assign(st,{cd:.3,sw:.3,swT:.3});snd('swap',{gain:.4,rate:1.3});return;}}
  }
  function cycle(dir){for(let k=1;k<4;k++){const s=(inv.cur+dir*k+16)%4;if(okS(s))return sw(s);}} // 휠: 고를 수 있는 칸만 (빈 1번 칸 건너뜀)
  function reload(){
    const id=cur();if(!id)return;const w=W[id],m=inv.mag[id]|0,p=inv.pool[w.cal]|0;
    if(st.rl>0||st.sw>0||p<=0&&!inf(id)||m>=w.mag+(w.ch&&m>0?1:0))return;
    st.rc=w.ch&&m>0?1:0;st.rl=st.rlT=w.rl;st.bn=0;st.cyc=0;st.rv=id==='m134'?snd('rlb'):id==='rpg7'?snd('rlr'):snd('reload',{span:w.rl*1.2}); // 탄창에 남아 있으면 약실 +1 · 탄띠 6초 · 로켓 4초 · 탄창 소리는 재장전 시간에 맞춰 늘림 (마지막 '장전'이 .84 지점)
  }
  function reloadDone(){
    const id=cur(),w=W[id],m=inv.mag[id]|0,fi=inf(id),n=min(w.mag+(st.rc?1:0)-m,fi?1e9:inv.pool[w.cal]|0);
    inv.mag[id]=m+max(0,n);fi||(inv.pool[w.cal]-=max(0,n));st.rl=0;st.rv=null;st.rh=1; // R 을 누르고 있어도 다시 장전하지 않음 (떼야 다음)
  }

  /* ── 사격 ── */
  function spread(){
    const id=cur();if(!id||!A)return .02;const w=W[id],me=A.me();
    let s=w.sp*(1+(me.mv||0)*.5+(me.run?2:0)+(me.air?2:0))*(1-(me.cr||0)*.3)+st.spr+(id==='m134'&&st.ft>2?.01:0);
    const k=scoped(id)?min(w.ad,.08):w.ad;
    return s*(1-st.ads*(1-k));
  }
  const ray=(o,d,t)=>A.ray?A.ray(o,d,t):PP().ray?PP().ray(o,d,t):null;
  function muzzle(eye,f,up){
    if(st.so>.3||!PP().muzzle)return v3(v3(eye,f,.5),up,-.08); // 겹침: 시점 아래
    const m=PP().muzzle(PP().fp);return[m[0],m[1],m[2]];
  }
  function recoil(w,id){
    const me=A.me(),bip=id==='k14'&&(me.cr||0)>.5&&(me.mv||0)<.3?.5:1,ak=st.ads>.5?(scoped(id)||w.zm>1?.4:.6):1,k=w.kick*ak*bip*(id==='m134'?R()-.4:1),dy=(R()-.5)*w.kick*.7; // Math.random 두 번 (M134 세 번) — 부르는 수 · 순서 그대로 (verify_diff)
    const c=rcOf(id),sd=wsd(id),n=rc.n++,h1=hs1(sd,n),h2=hs1(sd+1,n),h3=hs1(sd+2,n),h4=hs1(sd+3,n),vs=sqrt(w.kick/.02)*(st.ads>.5?(view.scope||w.zm>1?.35:.6):1)*(1-.25*(me.cr||0))*bip;
    vkv.z+=1.25*vs*c.z;vkv.p+=1.8*vs*c.p;vkv.y+=(h3-.5)*1.1*vs*c.y;vkv.r+=(h4-.5)*2.4*vs*c.r;rc.idle=0; // 1인칭 모델: 뒤로 · 위로 · 좌우 · 롤 (스프링 속도에 충격)
    if(id==='rpg7'){api.bot||(rc.puv+=1.7);vkv.r+=.6;} // RPG 후폭풍: 카메라를 뒤로 밀침 (view.push)
    if(api.bot){if(A.recoil)A.recoil(k,dy);else{me.pit=min(1.2,(me.pit||0)+k);me.yaw=(me.yaw||0)+dy;}return;} // 시험 봇: 예전 그대로 바로 (봇 승리 · 난수 지문이 비트 단위로 같게)
    const cr=1-.2*(me.cr||0);
    rc.tp+=w.kick*ak*bip*cr*(id==='m134'?h1-.4:.85+.3*h2);rc.ty+=w.kick*(st.ads>.5?.75:1)*cr*((h1-.5)*2*c.hw+c.b); // 카메라: 위로 (평균은 예전 kick 그대로) · 좌우는 총마다 정해진 무늬 (연사 번호의 해시 + 치우침)
  }
  function rcStep(dt,id){ // 카메라 반동 스프링: 쏘는 동안 목표(누적)를 빠르게 따라감 · 쉬면 목표 0 으로 임계 감쇠 복귀 · 플레이어가 마우스로 이미 누른 만큼은 돌려주지 않음
    const me=A.me(),c=rcOf(id||rc.id||'');rc.idle+=dt;
    if(api.bot){if(rc.p||rc.y||rc.tp||rc.ty){rc.p=rc.y=rc.vp=rc.vy=rc.tp=rc.ty=0;}rc.pe=null;}
    else{
      if(rc.pe!=null&&me.pit!=null){
        const ep=me.pit-rc.pe,ey=(me.yaw||0)-rc.ye;
        if(ep<0&&rc.p>0){const k=min(rc.p,-ep);rc.p-=k;rc.tp=max(0,rc.tp-k);}
        if(ey*rc.y<0){const k=min(abs(rc.y),abs(ey))*Math.sign(rc.y);rc.y-=k;rc.ty-=k;}
      }
      const back=rc.idle>rcRest(id);if(back){rc.tp=rc.ty=0;if(rc.idle>.35)rc.n=0;}
      const w=back?9:c.w,p0=rc.p,y0=rc.y;spr(rc,'p','vp',rc.tp,w,1,dt);spr(rc,'y','vy',rc.ty,w,1,dt);
      if(back&&abs(rc.p)<1e-5&&abs(rc.vp)<1e-4&&abs(rc.y)<1e-5&&abs(rc.vy)<1e-4)rc.p=rc.y=rc.vp=rc.vy=0;
      const dp=rc.p-p0,dw=rc.y-y0;
      if(dp||dw){if(A.recoil)A.recoil(dp,dw);else{me.pit=min(1.2,(me.pit||0)+dp);me.yaw=(me.yaw||0)+dw;}}
      const m2=A.me();rc.pe=m2.pit;rc.ye=m2.yaw||0;
    }
    rc.id=id||rc.id;
    const cy=id==='k14'?st.cyc:0,bu=cy>0?sin(PI*min(1,max(0,(cy-.12)/.65))):0; // K14 노리쇠 (다시 장전): 총을 비틀어 내렸다 올림
    sprV('z',.012*bu,24,.5,dt);sprV('p',-.06*bu,20,.55,dt);sprV('y',.03*bu,16,.6,dt);sprV('r',.2*bu,16,.6,dt);
    const rh=G.people&&G.people.rl&&G.people.rl.hit;if(rh&&(rh[0]||rh[1]||rh[2])){if(!api.bot){vkv.z+=rh[0];vkv.p+=rh[1];vkv.r+=rh[2];}rh[0]=rh[1]=rh[2]=0;} // G4: 재장전 손바닥 치기 · 노리쇠 닫힘 → 1인칭 모델 스프링에 작은 충격 (화면 롤도 vk.r 을 따라 살짝)
    vk.z=cl(vk.z,-.03,.1);vk.p=cl(vk.p,-.2,.4);vk.y=cl(vk.y,-.15,.15);vk.r=cl(vk.r,-.4,.4);
    spr(rc,'pu','puv',0,14,.7,dt);view.push=rc.pu;
    view.roll=api.bot?0:vk.r*.12+(st.shake>0?(hs1(G.frame|0,77)-.5)*st.shake*.016:0); // 화면 롤: 총 롤의 일부 + 중화기 흔들림 (해시 — Math.random 아님)
  }
  function shoot(id,rays=1){ // 한 발 (M134 는 프레임당 광선 4개까지)
    const w=W[id];inv.mag[id]--;st.kick=1;D.shots++;D.rounds[id]=(D.rounds[id]||0)+1;st.lf=id;st.lfT=T;
    const eye=A.eye(),f=A.fwd(),rt=nrm(V3.cross(f,[0,1,0])),up=V3.cross(rt,f);
    st.spr=min(st.spr+w.sp*(id==='m134'?.2:1.4),.07);
    if(id==='rpg7')return launch(eye,f,up);
    recoil(w,id);
    const sp=spread(),a=R()*2*PI,r=sp*sqrt(R()),q=w.mg&&A.targets?magnet(eye,f,w.mg):null;
    const d=q?nrm([q[0]+(R()-.5)*q[4]-eye[0],q[1]+(R()-.5)*q[4]-eye[1],q[2]+(R()-.5)*q[4]-eye[2]]):nrm(v3(v3(f,rt,cos(a)*r),up,sin(a)*r));q&&D.mg++;
    const mo=muzzle(eye,f,up);
    if(w.fl&&(id!=='m134'||D.shots%2))G.fx.burst('muzzle',mo,{size:w.fl,dir:d});
    if(id==='m134'){if(T>st.lt){st.lt=T+.05;G.addLight(v3(eye,f,.9),[1,.75,.42],2.6,4,.06);}} // M134: 탄마다가 아니라 빛 하나를 계속 갱신 (R14)
    else{G.addLight(v3(eye,f,.9),[1,.78,.45],w.quiet?.66:2.2,4,.05);snd(w.snd,{gain:w.quiet?.35:1});}
    if(!rays){if(w.tr&&D.shots%w.tr===0)G.fx.tracer(mo,d,380,.01);return;}
    const t=A.solid(eye,d,150);let h=ray(eye,d,t),end=h?h.t:t;
    if(h){
      hitP(id,w,h,eye,d);
      if(w.pen){ // K14: 한 명 관통
        const o2=v3(eye,d,h.t+.35),h2=ray(o2,d,max(0,t-h.t-.35));
        if(h2){h2.t+=h.t+.35;hitP(id,w,h2,eye,d);end=h2.t;}
      }
    }else if(t<150){const hp=v3(eye,d,t);G.fx.burst('hit',hp,{size:.14});G.fx.burst('smoke',hp,{size:.04});}
    if(w.tr&&(id!=='m134'||D.shots%3===0))G.fx.tracer(mo,nrm(V3.sub(v3(eye,d,end),mo)),380,.01);
  }
  /* ── 자석 조준 (M134): 어댑터 targets() = [[x,y,z,반경,흔들림,가림 여유?],…] (적 가슴 · 머리 · 구조물 중심) — 프레임마다 한 번 모으고,
        조준선과의 각(반경만큼 뺌)이 가장 작은 보이는 점으로 탄을 보냄 (흔들림은 그 점 둘레 · 조준 원뿔 밖이면 원래 퍼짐) ── */
  let mgF=-1,mgL=[],mgV=[];
  function pts(P,o=[]){ // 사람 → 자석 표적 2점: 몸통 캡슐 가운데 · 머리 (mod_people.ray 가 맞히는 관절 P._j 그대로 — 달리는 적도 어긋나지 않게)
    const j=P._j;if(!j||!P._ok||P.dead||P.vis===false)return o;
    o.push([(j[0]+j[9])/2,(j[1]+j[10])/2,(j[2]+j[11])/2,.3,.16],[j[51],j[52],j[53],.12,.06]);return o;
  }
  function magnet(eye,f,cone){
    if(mgF!==G.frame){mgF=G.frame;try{mgL=A.targets()||[];}catch(e){mgL=[];G.err('arms targets '+e);}mgV=mgL.map(()=>-1);}
    let b=-1,ba=cone,bc=9;
    for(let i=0;i<mgL.length;i++){const q=mgL[i],x=q[0]-eye[0],y=q[1]-eye[1],z=q[2]-eye[2],L=hypot(x,y,z);if(L<.8||L>150)continue;
      const c=Math.acos(min(1,(x*f[0]+y*f[1]+z*f[2])/L)),k=max(0,c-atan((q[3]||.3)/L));if(k>ba||k===ba&&c>=bc)continue;
      if(mgV[i]<0){const dd=[x/L,y/L,z/L];mgV[i]=A.solid(eye,dd,L)>=L-(q[5]??(q[3]||.3)+.4)?1:0;} // 보이는지 (점마다 프레임에 광선 하나 · q[5] = 앞에 막혀도 되는 거리: 구조물은 제 겉면)
      if(mgV[i]){b=i;ba=k;bc=c;}}
    if(b<0)return null;const q=mgL[b];return[q[0],q[1],q[2],q[3],q[4]??.25];
  }
  function hitP(id,w,h,eye,d){
    const hp=v3(eye,d,h.t);G.fx.burst('hit',hp,{size:.1});D.hits++;
    if(A.hits!=='enemy'||!A.onHit)return;
    const k=A.onHit(h.P,h.part,w.dmg*(w.quiet&&h.t>30?.65:1),hp,d);
    if(k===2){D.kw[id]=(D.kw[id]||0)+1;mgF=-1;} // 쓰러뜨림 → 자석 표적을 다시 모음 (같은 프레임의 다음 탄이 시신으로 가지 않게)
  }

  /* ── RPG-7 로켓 (§3.4) ── */
  function launch(eye,f,up){
    const w=W.rpg7,mo=muzzle(eye,f,up);recoil(w,'rpg7');
    Object.assign(rk,{on:1,p:mo,v:V3.mul(f,60),t:0,d:0});
    rk.prop={id:mkey('rpg7')==='rpg7'?'rpg7r':'',M:M4.fromDir(mo,f),vis:!!G.gunModels&&mkey('rpg7')==='rpg7',spin:0,loaded:1,_arms:1};props().push(rk.prop);
    G.fx.burst('launch',mo,{size:.4,dir:f});G.fx.burst('smoke',v3(eye,f,-2),{size:.5});G.addLight(mo,[1,.7,.4],8,6,.12);
    snd('rpgl');st.shake=max(st.shake,.5);
    if(A.solid(eye,V3.mul(f,-1),1.5)<1.5){D.bb++;st.shake=1;A.hurtSelf&&A.hurtSelf(25,0);G.fx.burst('smoke',v3(eye,f,-.8),{size:.6});} // 뒤 1.5 m 벽: 후폭풍
  }
  function rocketOff(){if(rk.prop){const L=props(),i=L.indexOf(rk.prop);i>=0&&L.splice(i,1);}rk.prop=null;rk.on=0;G.sfx&&G.sfx.loop('rocket',0);}
  function rocket(dt){
    if(!rk.on)return;
    const ns=min(6,Math.ceil(dt/.02)),h=dt/ns;
    for(let n=0;n<ns&&rk.on;n++){
      rk.t+=h;const sp=hypot(...rk.v),u=V3.mul(rk.v,1/sp);
      if(rk.t>.12&&sp<150)rk.v=v3(rk.v,u,min(150-sp,237*h)); // 모터 점화 (0.12초) → 0.5초에 150 m/s
      rk.v[1]-=3*h;
      const L=hypot(...rk.v)*h,d=nrm(rk.v),t=A.solid(rk.p,d,L),hp=A.hits==='enemy'?ray(rk.p,d,t):null;
      if(hp)return impact(v3(rk.p,d,hp.t),hp);
      if(t<L)return impact(v3(rk.p,d,t),null);
      rk.p=v3(rk.p,d,L);rk.d+=L;
      if(rk.d>150)return impact(rk.p,null); // 150 m 자폭
    }
    G.fx.trail(rk.p,rk.v,'missile',dt);
    if(rk.prop){const m=M4.fromDir(rk.p,nrm(rk.v));rk.prop.M=m;}
    const c=G.cam.pos,k=cl(1-hypot(rk.p[0]-c[0],rk.p[2]-c[2])/150,0,1);G.sfx&&G.sfx.loop('rocket',1,{gain:max(.1,k),rate:k}); // 가까울수록 밝게
  }
  const blastF=d=>d<3.5?400-d*40:max(30,400*(1-d/7)**2); // 3.5 m 안 즉사권 · 7 m 까지 부상
  function impact(p,h){
    const armed=rk.d>=5;rocketOff();
    if(!armed){ // 5 m 안: 신관 미작동 → 직격 120, 폭발 없음
      D.unarmed++;G.fx.burst('hit',p,{size:.3});G.fx.burst('smoke',p,{size:.3});
      if(h&&A.hits==='enemy'&&A.onHit&&A.onHit(h.P,'body',120,p,[0,0,1])===2)D.kw.rpg7=(D.kw.rpg7||0)+1;
      return;
    }
    blast(p,'rpg7');
  }
  function boomFx(p){ // 폭발 모습 · 소리 · 흔들림 (RPG-7 · 수류탄 · 원격 친구의 수류탄 공용 — 피해 없음). 돌려줌 = 내 몸(가슴)까지 거리
    G.fx&&(G.fx.burst('explosion',p,{size:.6}),G.fx.burst('flash',p,{size:.6}));G.addLight&&G.addLight(p,[1,.55,.25],25,18,.25);
    const c=A?v3(A.me().p,[0,1,0]):G.cam.pos,dd=hypot(c[0]-p[0],c[1]-p[1],c[2]-p[2]);
    snd(dd<60?'boom':'boomf',{pos:p});dd<5&&snd('ring',{gain:cl(1.6-dd/4,.4,1)}); // 60 m 밖은 먹먹한 폭음 · 아주 가까우면 귀울림
    st.shake=max(st.shake,cl(1.2-dd/25,0,1.2));return dd;
  }
  function blast(p,kid){ // 폭발 피해 (RPG-7 로켓 · 1.12 수류탄 공용): 7 m (blastF — 3.5 m 안 즉사권) · A.onBlast(중심, 7, blastF, 무기 id) · 나도 다침 (거리 + 가림)
    D.blasts++;
    const dd=boomFx(p),q=v3(p,[0,.3,0]);
    if(A.hits==='enemy'&&A.onBlast){const k=A.onBlast(q,7,blastF,kid)|0;if(k)D.kw[kid]=(D.kw[kid]||0)+k;}
    if(dd<7&&A.hurtSelf){const c=v3(A.me().p,[0,1,0]),dv=V3.sub(c,q),L=hypot(...dv);
      if(A.solid(q,nrm(dv),L)>=L-.15){D.selfHits++;dd<2.5?A.hurtSelf(100,1):A.hurtSelf(90-(dd-2.5)/4.5*80,0);}}
  }

  /* ── 1.12 주먹 (3번 칸이 비었을 때): 좌클릭 · .5초마다 · 눈에서 1.9 m 짧은 광선 (총과 같은 ray · solid) · 몸 34 / 머리 68 (A.onHit) ── */
  function punch(){ // 돌려줌: 0 헛침 · 1 맞힘 · 2 쓰러뜨림
    st.cd=.5;st.pT=T;D.punch++;snd('swap',{gain:.45,rate:1.6});emit({k:'pu'});
    const eye=A.eye(),f=A.fwd(),t=A.solid(eye,f,1.9),h=ray(eye,f,t);
    if(h&&h.P){
      const hp=v3(eye,f,h.t);D.ph++;G.fx&&G.fx.burst('hit',hp,{size:.05});snd('door',{gain:.5,rate:1.7,pos:hp});
      if(A.hits!=='enemy'||!A.onHit)return 1;
      const k=A.onHit(h.P,'body',h.part==='head'?68:34,hp,f); // 맞은 곳은 언제나 'body' 로 넘김 — 어댑터는 'head' 를 즉사(999) · 'limb' 를 ×.6 으로 바꾸므로 (주먹은 머리 68 · 몸 34 그대로)
      if(k===2){D.kw.fist=(D.kw.fist||0)+1;mgF=-1;return 2;}
      return 1;
    }
    if(t<1.9)snd('door',{gain:.25,rate:2,pos:v3(eye,f,t)}); // 벽 · 문을 침
    return 0;
  }

  /* ── 1.12 유틸리티 (4번 칸, 좌클릭) — 수류탄 · 화염병은 던짐 (17 m/s · 조금 위로 · 중력 · A.solid 로 튐) ·
        수류탄 2.5초 신관 → blast() (RPG-7 과 같은 피해) · 화염병 첫 충돌에 깨짐 → 3.5 m 불 7초 (0.5초마다 A.onBlast(중심,3.5,fireF,'molo') · 안의 나 A.hurtSelf(6,0)) ·
        그래플링 훅 35 m 광선 → 줄 + 매 프레임 A.pull(목표,dt) (0 가는 중 · 1 도착 · −1 막힘 · 2.5초 끝) · 수갑 2.2 m 광선 → A.onCuff(P) ── */
  const hand3=()=>{const e=A.eye(),f=A.fwd(),rt=nrm(V3.cross(f,[0,1,0]));const p=v3(v3(e,f,.4),rt,.13);p[1]-=.13;return p;}; // 오른손 (화면 오른쪽 아래)
  function segM(a,b){ // 줄 모델(+Z 1 m)을 a→b 로 늘이는 행렬 (가로축은 수평 → mod_people 의 '눕힌 바닥 총' 보정에 걸리지 않음)
    const d=V3.sub(b,a),L=hypot(...d)||1e-3,z=V3.mul(d,1/L);let x=V3.cross([0,1,0],z);const xl=hypot(...x);x=xl<1e-3?[1,0,0]:V3.mul(x,1/xl);
    const y=V3.cross(z,x);return new Float32Array([x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0]*L,z[1]*L,z[2]*L,0,a[0],a[1],a[2],1]);
  }
  const mdl=id=>!!(G.gunModels&&G.gunModels[id]&&Array.isArray(PP().props)); // 그 모델이 있음 (없으면 그리지 않음)
  function uM(p,yaw,pit,id,fl){ // 유틸리티 모델 행렬: 모델의 pt.c (물건 중심)를 축으로 돌려 p 에 · fl = 바닥에 세움 (중심을 pt.r 만큼 올림)
    const gm=G.gunModels&&G.gunModels[id],c=gm&&gm.pt&&gm.pt.c||[0,0,0],r=gm&&gm.pt&&gm.pt.r!=null?gm.pt.r:.035;
    return M4.mul(M4.trs(fl?[p[0],p[1]+r,p[2]]:p,yaw,pit,0),M4.trs([-c[0],-c[1],-c[2]]));
  }
  function addPj(u,p,v,own){ // 날아가는 수류탄 · 화염병 (own 0 = 원격 친구의 것 — 모습만)
    const q={u,p:p.slice(),v:v.slice(),t:0,own:own?1:0,rest:0,a:R()*6.3,prop:{id:u,M:uM(p,0,0,u),vis:mdl(u),spin:0,loaded:1,_arms:1}};
    props().push(q.prop);pj.push(q);if(pj.length>16)pjOff(pj.find(x=>!x.own)||pj[0]);return q; // 넘치면 가장 오래된 원격 모습부터 (내 수류탄은 언제나 터짐 — 내 것은 많아야 7)
  }
  function pjOff(q){const L=props(),i=L.indexOf(q.prop);i>=0&&L.splice(i,1);const j=pj.indexOf(q);j>=0&&pj.splice(j,1);}
  function gnd(p){const g=A.ground(p[0],p[2],p[1]+.3);return Number.isFinite(g)&&g<=p[1]+.6?g:-1e9;} // 발밑 바닥 (머리 위 지붕 · 이상한 값은 무시)
  function pjStep(q,dt){
    const ns=min(6,Math.ceil(dt/.02)),h=dt/ns;
    for(let n=0;n<ns&&!q.rest;n++){
      q.t+=h;q.v[1]-=9.8*h;
      const L=hypot(...q.v)*h;if(L<1e-6)continue;
      const d=nrm(q.v),t=A.solid(q.p,d,L+.05);
      if(t<L+.05){ // 부딪힘: 화염병은 깨짐 · 수류탄은 튐 (아래로 가던 중이거나 바닥 가까이 = 바닥 · 아니면 벽 → 수평 반사)
        const hp=v3(q.p,d,max(0,t-.06));
        if(q.u==='molo')return shatter(q,hp);
        const g=gnd(hp),fl=d[1]<-.5||hp[1]-g<.15,s=hypot(...q.v);
        if(fl){q.v=[q.v[0]*.55,abs(q.v[1])*.3,q.v[2]*.55];}else{q.v=[-q.v[0]*.35,q.v[1]*.6,-q.v[2]*.35];}
        q.p=hp;s>3&&snd('click',{gain:min(1,s/12),rate:.55,pos:hp});
        if(fl&&hypot(...q.v)<.9){q.rest=1;q.v=[0,0,0];g>-1e8&&(q.p[1]=g+.035);}
        continue;
      }
      q.p=v3(q.p,d,L);
      const g=gnd(q.p);
      if(q.p[1]<g+.035){ // 바닥 (solid 에 땅이 없는 스토리도)
        q.p[1]=g+.035;if(q.u==='molo')return shatter(q,q.p);
        q.v=[q.v[0]*.55,abs(q.v[1])*.3,q.v[2]*.55];if(hypot(...q.v)<.9){q.rest=1;q.v=[0,0,0];}
      }
    }
    q.prop.M=q.rest?uM([q.p[0],q.p[1]-.035,q.p[2]],q.a,0,q.u,1):uM(q.p,q.a+q.t*9,q.t*7,q.u); // 멈추면 바닥에 세움 (q.p 는 바닥 +.035)
  }
  function pjTick(q,dt){
    pjStep(q,dt);if(!pj.includes(q))return;
    if(q.rest&&q.u==='nade')q.t+=dt; // 멈춘 뒤에도 신관은 감
    if(q.u==='nade'&&q.t>=2.5){pjOff(q);if(q.own){const p=v3(q.p,[0,.1,0]);blast(p,'nade');emit({k:'x',p:r2(p)});}return;} // 원격 수류탄은 'x' 가 올 때 터짐 (모습만 여기서 치움)
    if(q.t>8)pjOff(q);
  }
  function shatter(q,p){ // 화염병이 깨짐: 유리 · 불붙음 → 내 것이면 불 자리
    pjOff(q);G.fx&&(G.fx.burst('hit',p,{size:.25}),G.fx.burst('smoke',p,{size:.15}));snd('shatter',{pos:p});
    if(!q.own)return; // 원격 화염병의 불은 'f' 가 올 때
    const g=gnd(p),c=[p[0],g>-1e8?g:p[1],p[2]];fire(c,7,1);emit({k:'f',p:r2(c),d:7});
  }
  function fire(c,d,own){fa.push({p:c.slice(),t:d,d,own:own?1:0,k:.5,lt:0,a:R()*6.3});own&&D.fires++;if(fa.length>8){const i=fa.findIndex(f=>!f.own);fa.splice(i<0?0:i,1);}} // 넘치면 가장 오래된 원격 불부터 (내 불은 7초 동안 피해 — 내 것은 많아야 3)
  function fires(dt){ // 불 자리: 매 프레임 불길 · 연기 · 빛 · 0.5초마다 피해 (내 불만 · 조작할 수 있을 때)
    let dn=1e9;const al=A.allow()||ON,me=A.me();
    for(let i=fa.length-1;i>=0;i--){
      const f=fa[i];f.t-=dt;if(f.t<=0){fa.splice(i,1);continue;}
      const k=min(1,f.t/1.2,(f.d-f.t)/.3+.3);
      if(G.fx)for(let j=0;j<5;j++){const a=f.a+j*1.2566,r=j?2.1:0;G.fx.trail([f.p[0]+sin(a)*r,f.p[1]+.12,f.p[2]+cos(a)*r],[0,1,0],'fire',dt*.13*k);}
      if((f.lt-=dt)<=0){f.lt=.08;G.addLight&&G.addLight(v3(f.p,[0,.8,0]),[1,.5,.18],(4+R()*2)*k,9,.12);}
      dn=min(dn,hypot(G.cam.pos[0]-f.p[0],G.cam.pos[2]-f.p[2]));
      if(!f.own||(f.k-=dt)>0)continue;
      f.k+=.5;if(!al.free)continue;D.ticks++;
      if(A.hits==='enemy'&&A.onBlast){const n=A.onBlast(v3(f.p,[0,.4,0]),3.5,fireF,'molo')|0;if(n)D.kw.molo=(D.kw.molo||0)+n;}
      if(A.hurtSelf&&hypot(me.p[0]-f.p[0],me.p[2]-f.p[2])<=3.5&&abs(me.p[1]-f.p[1])<1.5){D.burn++;A.hurtSelf(6,0);}
    }
    const kk=dn<1e8?cl(1-dn/30,0,1):0;
    if(kk>0&&G.sfx&&G.sfx.loop){G.sfx.loop('fire',1,{gain:.15+.85*kk});st.fL=1;}else if(st.fL){st.fL=0;G.sfx&&G.sfx.loop&&G.sfx.loop('fire',0);}
  }
  function throwU(u){ // 손에서 던짐: 눈 앞 오른쪽 아래 (벽 속이면 벽 앞) → 17 m/s · 10° 위
    const eye=A.eye(),f=A.fwd(),d=nrm(v3(f,[0,1,0],.18)),v=V3.mul(d,17);let p=hand3();
    const dv=V3.sub(p,eye),L=hypot(...dv),dd=nrm(dv),t=A.solid(eye,dd,L);if(t<L)p=v3(eye,dd,max(0,t-.1));
    addPj(u,p,v,1);inf(u)||inv.ut[u]--;st.uT=T;st.uk=u;st.cd=.8;D.thrown[u]=(D.thrown[u]||0)+1;snd('swap',{gain:.55,rate:1.25});
    emit({k:'t',u,p:r2(p),v:r2(v)});return'throw';
  }
  function ropeOn(r){r.prop={id:'rope',M:segM(r.a||[0,0,0],r.b),vis:mdl('rope'),spin:0,loaded:1,lod:1,_arms:1};props().push(r.prop);}
  function ropeOff(r){if(!r||!r.prop)return;const L=props(),i=L.indexOf(r.prop);i>=0&&L.splice(i,1);r.prop=null;}
  function hookU(){
    if(!A.pull){note('여기서는 못 써요');snd('dry');st.cd=.4;return'';}
    const eye=A.eye(),f=A.fwd(),t=A.solid(eye,f,35);
    if(!(t<35)){note('닿지 않아요');snd('dry');st.cd=.4;return'';}
    const b=v3(eye,f,max(0,t-.05)),a=hand3();
    Object.assign(hk,{on:1,t:0,to:b,a,b});ropeOn(hk);st.cd=1.2;st.uT=T;st.uk='hook';D.hooks++;snd('swap',{gain:.7,rate:.7});snd('click',{gain:1.2,rate:.8,pos:b});
    emit({k:'h',a:r2(a),b:r2(b)});return'hook';
  }
  function hookStep(dt){
    if(!hk.on)return;hk.t+=dt;let r=0;
    try{r=A.pull?A.pull(hk.to,dt):-1;}catch(e){r=-1;G.err('arms pull '+(e.stack||e));}
    hk.a=hand3();hk.prop&&(hk.prop.M=segM(hk.a,hk.to));
    if(r===1)D.pulls++;
    if(r===1||r===-1||hk.t>=2.5)hookOff();
  }
  function hookOff(){if(!hk.on)return;hk.on=0;ropeOff(hk);emit({k:'h0'});snd('click',{gain:.6});}
  function cuffU(){
    if(!A.onCuff){note('여기서는 못 써요');snd('dry');st.cd=.4;return'';}
    const eye=A.eye(),f=A.fwd(),t=A.solid(eye,f,6),h=ray(eye,f,t);
    if(!h||!h.P||h.P.dead){snd('dry');st.cd=.3;return'';}
    if(h.t>2.2){note('더 가까이');snd('dry');st.cd=.3;return'';}
    let r=0;try{r=A.onCuff(h.P);}catch(e){G.err('arms cuff '+(e.stack||e));}
    st.cd=.6;st.uT=T;st.uk='cuff';
    if(!r){snd('dry');return'';}
    inf('cuff')||(inv.ut.cuff=max(0,inv.ut.cuff-1));D.cuffs++;snd('mode',{gain:1.3,rate:.8});snd('bolt',{gain:.6,rate:1.4});tell('체포!',1.5);return'cuff';
  }
  function syrU(){ // 청산가리 주사기 (제 3차 한국전쟁): 1.8 m 광선 → A.onSyr(P,맞음) — 참이면 조용히 처치 (어떤 적에게 쓸 수 있는지는 어댑터가 정함)
    if(!A.onSyr){note('여기서는 못 써요');snd('dry');st.cd=.4;return'';}
    const eye=A.eye(),f=A.fwd(),t=A.solid(eye,f,6),h=ray(eye,f,t);
    if((!h||!h.P||h.P.dead||h.t>1.8)&&typeof A.syrThrow==='function'){ // 선택 갈고리 A.syrThrow(손 자리, 방향, 눈): 찌를 적이 없으면 던짐 — 날아가기 · 맞힘은 어댑터가 (참 = 던짐 · 없으면 예전 그대로)
      let r=0;try{r=A.syrThrow(hand3(),f,eye);}catch(e){G.err('arms syrThrow '+(e.stack||e));}
      if(!r){snd('dry');st.cd=.3;return'';}
      st.cd=.6;st.uT=T;st.uk='syrt';inf('syr')||(inv.ut.syr=max(0,(inv.ut.syr|0)-1));D.thrown.syr=(D.thrown.syr|0)+1;snd('swap',{gain:.55,rate:1.5});return'syrt';
    }
    if(!h||!h.P||h.P.dead){snd('dry');st.cd=.3;return'';}
    if(h.t>1.8){note('더 가까이');snd('dry');st.cd=.3;return'';}
    let r=0;try{r=A.onSyr(h.P,h);}catch(e){G.err('arms syr '+(e.stack||e));}
    st.cd=.8;st.uT=T;st.uk='syr';
    if(!r){snd('dry');return'';}
    inf('syr')||(inv.ut.syr=max(0,(inv.ut.syr|0)-1));snd('click',{gain:.5,rate:.55});tell('조용히 처치',1.5);return'syr';
  }
  function useU(al){ // 4번 칸 쓰기 — 돌려줌 'throw' · 'hook' · 'cuff' · 'syr' · 'syrt' (주사기 던짐) · '' (못 씀)
    if(al.util===0){note('여기서는 못 써요');snd('dry');st.cd=.4;return'';}
    const u=uSel();if(!u)return'';inv.uc=u;
    return u==='nade'||u==='molo'?throwU(u):u==='hook'?hookU():u==='syr'?syrU():cuffU();
  }
  function uTick(dt){ // 매 프레임 (step 안): 날아가는 것 · 불 · 훅 · 원격 줄
    for(const q of pj.slice())pjTick(q,dt);
    fires(dt);hk.on&&!(A.allow()||ON).free&&hookOff();hookStep(dt); // 쓰러짐 · 컷신 (조작 불가) → 줄을 놓음
    for(let i=rr.length-1;i>=0;i--){const r=rr[i];r.t+=dt;if(r.t>3){ropeOff(r);rr.splice(i,1);continue;}const o=r.o();r.prop&&(r.prop.M=segM(o?v3(o,[0,1.3,0]):r.a,r.b));}
  }
  function utilOff(){ // 새 판 · 묶기 · 풀기: 날아가는 것 · 불 · 훅 · 줄을 모두 치움
    for(const q of pj.slice())pjOff(q);pj.length=0;fa.length=0;
    if(hk.on){hk.on=0;emit({k:'h0'});}ropeOff(hk);
    for(const r of rr)ropeOff(r);rr.length=0;
    st.fL=0;G.sfx&&G.sfx.loop&&G.sfx.loop('fire',0);
  }
  function fxIn(m,own,key){ // G.arms.fx(m, ownerPos, key) — 원격 친구 유틸리티의 모습만 (피해 없음). ownerPos = [x,y,z] (아바타 발 위치 · 제자리에서 바뀌는 배열이면 줄이 따라감) 또는 그것을 돌려주는 함수 · key = 보낸 사람 (줄 끄기 'h0' 짝)
    try{
      if(!m||typeof m!=='object'||typeof m.k!=='string')return 0;
      const P3=x=>Array.isArray(x)&&x.length===3&&x.every(v=>Number.isFinite(+v)&&abs(+v)<1e5)?x.map(Number):null;
      const op=typeof own==='function'?own:()=>own,OP=()=>{try{return P3(op());}catch(e){return null;}},kk=key??own;
      const near=(u,p,r)=>{let b=null,bd=r;for(const q of pj)if(!q.own&&q.u===u){const d=hypot(q.p[0]-p[0],q.p[1]-p[1],q.p[2]-p[2]);if(d<bd){bd=d;b=q;}}return b;};
      D.fxIn++;
      if(m.k==='t'){const p=P3(m.p),v=P3(m.v);if(!A||!p||!v||(m.u!=='nade'&&m.u!=='molo')||hypot(...v)>40)return 0;addPj(m.u,p,v,0);return 1;}
      if(m.k==='x'){const p=P3(m.p);if(!p)return 0;const q=A&&near('nade',p,8);q&&pjOff(q);boomFx(p);return 1;}
      if(m.k==='f'){const p=P3(m.p);if(!p||!A)return 0;const q=near('molo',p,10);q&&pjOff(q);fire(p,cl(+m.d||7,.5,10),0);return 1;}
      if(m.k==='h'){const a=P3(m.a),b=P3(m.b);if(!b||!A)return 0;for(let i=rr.length-1;i>=0;i--)if(rr[i].key===kk){ropeOff(rr[i]);rr.splice(i,1);}
        const r={key:kk,o:OP,a:a||b,b,t:0};ropeOn(r);rr.push(r);if(rr.length>10){ropeOff(rr[0]);rr.shift();}return 1;}
      if(m.k==='h0'){for(let i=rr.length-1;i>=0;i--)if(rr[i].key===kk){ropeOff(rr[i]);rr.splice(i,1);}return 1;}
      if(m.k==='pu'){const o=OP();o&&snd('swap',{gain:.35,rate:1.6,pos:v3(o,[0,1.3,0])});return 1;}
    }catch(e){G.err('arms fx '+(e.stack||e));}
    return 0;
  }

  /* ── M134 루프 소리 ── */
  let lpS=0,lpF=0;
  function loops(spin,fire,live){ // 방아쇠가 잠긴 동안(스토리 2/4 · 방탄판 교체 · 전사)은 새로 켜지 않음 (이미 돌던 회전음은 스핀다운)
    if(!G.sfx||!G.sfx.loop)return;
    if(spin>.01&&(lpS||live)){G.sfx.loop('m134s',1,{rate:spin,gain:.55});lpS=1;}else if(lpS){G.sfx.loop('m134s',0);lpS=0;} // rate = 회전 (음높이 · 음량은 지속음 쪽에서)
    if(fire&&(lpF||live)){G.sfx.loop('m134f',1,{gain:.85});lpF=1;}else if(lpF){G.sfx.loop('m134f',0,{fade:.04});lpF=0;} // 사격 끝은 짧게
  }
  function sndOff(){lpS=lpF=0;st.fL=0;if(G.sfx&&G.sfx.loop){G.sfx.loop('m134f',0,{fade:.04});G.sfx.loop('m134s',0);G.sfx.loop('rocket',0);G.sfx.loop('fire',0);}} // 정지 · 해제 · 처음 화면 (1.12 불 소리도)

  /* ── 입력 (장치 → inp; 봇은 inp 를 직접 채운다) ── */
  const kp={};
  const tapK=c=>{const v=!!G.keys[c];const r=v&&!kp[c];kp[c]=v;return r;};
  const edge=(k,v)=>{const r=v&&!st.k0[k];st.k0[k]=v;return r;};
  function readInput(){
    if(api.bot)return;
    const K=G.keys,locked=document.pointerLockElement===G.canvas;
    inp.fire=ms.l&&locked?1:0;inp.ads=ms.r?1:0;inp.rl=K.KeyR?1:0;inp.use=K.KeyE?1:0;inp.mode=K.KeyB?1:0;inp.scope=K.KeyT?1:0;
    inp.breath=K.ShiftLeft||K.ShiftRight?1:0;inp.slot=K.Digit1?1:K.Digit2?2:K.Digit3?3:K.Digit4?4:0;inp.wh=ms.wh;ms.wh=0;
  }

  /* ── 한 프레임 (스토리 update 에서, 플레이어 이동 다음에 호출) ── */
  function step(dt){
    if(!A)return;
    try{
      T+=dt;readInput();
      const al=A.allow()||ON,me=A.me(),id=cur(),w=id&&W[id],dead=!al.free;
      rcStep(dt,w?id:''); // G1 반동 스프링 (카메라 · 1인칭 모델)
      st.cd-=dt;st.sw=max(0,st.sw-dt);st.spr=max(0,st.spr-dt*.09);st.kick=max(0,st.kick-dt*7);st.shake=max(0,st.shake-dt*2.2);
      if(st.cyc>0){const c0=st.cyc;st.cyc=min(1,st.cyc+dt/.95);c0<.155&&st.cyc>=.155&&snd('bolt');st.cyc>=1&&(st.cyc=0);} // K14 노리쇠 소리: 사격 .15초 뒤 (같은 프레임 아님)
      uTick(dt); // 1.12 날아가는 수류탄 · 화염병 · 불 · 훅 당김 · 원격 줄
      // 교체 · 모드 · 스코프
      const sl=edge('slot',inp.slot)?inp.slot:0;
      if(al.sw&&!dead&&!pres&&!hk.on){if(sl)sw(sl-1);if(inp.wh){cycle(inp.wh>0?1:-1);}} // 훅에 끌려가는 동안은 교체 없음
      inp.wh=0;
      if(edge('mode',inp.mode)&&w&&al.sw&&!pres){if(w.md.length>1){inv.mode[id]=((inv.mode[id]|0)+1)%w.md.length;snd('mode');say(MODE[w.md[inv.mode[id]]],1);st.bn=0;}}
      if(edge('scope',inp.scope)&&w&&al.sw&&!pres&&st.rl<=0){
        if(w.sc===1){inv.scope[id]^=1;st.cd=st.sw=st.swT=.45;snd('click',{gain:1.4});}
        else say(w.sc===2?'조준경 일체형':`${w.n}에는 스코프를 달 수 없다`);
      }
      if(!w){ // 1.12 맨손 (3번 빈 칸 = 주먹) · 4번 유틸리티: 조준 · 겹침 없음 · M134 소리 끔 · 날아가는 로켓은 계속
        const press=edge('fire',inp.fire),safe=A.hits!=='enemy'||!!al.safe,live=!safe&&al.free&&al.fire&&!pres&&!hk.on;
        if(press&&al.free&&(safe||pres)){D.blocked++;D.dry++;snd('dry');note('지금은 쏠 수 없다');}
        loops(0,0);st.ads=0;st.so=0;
        if(inv.cur===3){
          if(!hasU()){if(T-st.uT>.45&&!hk.on&&al.free)sw(okS(inv.pv)&&inv.pv<3?inv.pv:first());} // 다 씀 → 4번 전에 든 칸 (던지는 동작이 끝난 뒤)
          else if(press&&live&&st.cd<=0&&st.sw<=0)useU(al);
        }else if(inp.fire&&live&&st.cd<=0&&st.sw<=0)punch(); // 누르고 있으면 .5초마다
        rocket(dt);pick(al,me);outView(dt,al,me);return;
      }
      // 재장전 (수동만)
      if(st.rl>0){st.rl-=dt;if(st.rl<=0)reloadDone();}
      if(!inp.rl)st.rh=0;if(inp.rl&&!st.rh&&al.rl&&!pres)reload(); // 교체 중에 누른 R 은 끝난 뒤 장전
      // 조준 (M134: 오른쪽 버튼 = 회전 유지)
      const adsOK=inp.ads&&al.ads&&!me.run&&st.rl<=0&&!w.noads&&!pres&&!fpOff();
      st.ads+=((adsOK?1:0)-st.ads)*min(1,dt*(zoomOf(id)>1?8:11)*(w.as||1));
      if(!al.ads||pres||fpOff())st.ads=0; // 조준 금지 · 1인칭 꺼짐 → 즉시 해제 (겹침도 꺼짐)
      const ov=ovOf(id);st.so=ov&&ov!=='dot'?cl((st.ads-(OV0[ov]??.6))*4,0,1):0; // 일체형 광학(PGO-7 · AUG)은 일찍: 시점이 모델 안으로 들어가기 전에 숨김
      // K14 숨 참기 · 흔들림 (양각대: 웅크리고 멈춤 → 없음)
      if(id==='k14'&&st.so>.5){
        const bip=(me.cr||0)>.5&&(me.mv||0)<.3,hold=inp.breath&&st.br>0&&!st.brk;
        if(hold)st.br-=dt;else{st.br=min(2,st.br+dt*.7);if(st.br<=0)st.brk=1;}
        if(!inp.breath)st.brk=0;
        const k=(bip?0:hold?.12:1)*(G.touch||document.documentElement.classList.contains('touch')?.6:1),
          sx=(sin(T*1.3)*.0045+sin(T*2.9)*.0015)*k,sy=(sin(T*.95+1)*.0035)*k,ds=[sx-(st.swx||0),sy-(st.swy||0)];
        st.swx=sx;st.swy=sy;if(A.recoil)A.recoil(ds[1],ds[0]);else{me.yaw+=ds[0];me.pit+=ds[1];}
      }
      // 방아쇠
      // 방아쇠: 조작 불가(!free: 컷신 · 전사 · 끝)는 소리 · 글자 없음 · 방탄판 교체(fire 0)는 그냥 안 나감 · 안전(스토리 2/4)은 딸깍 + 글자
      const press=edge('fire',inp.fire),safe=A.hits!=='enemy'||!!al.safe,live=!safe&&al.free&&al.fire&&!pres&&!hk.on; // 훅에 끌려가는 동안은 쏘지 않음
      if(press&&al.free&&(safe||pres)){D.blocked++;D.dry++;snd('dry');note('지금은 쏠 수 없다');}
      const busy=st.rl>0||st.sw>0||st.cyc>0||me.run;
      let firing=0;
      if(id==='m134'){
        const want=(inp.fire||inp.ads)&&live&&st.rl<=0&&st.sw<=0;
        if(want&&st.spin===0)st.sT0=T;
        st.spin=want?min(1,st.spin+dt/.5):max(0,st.spin-dt/1.2);
        if(want&&st.spin>=1&&!D.spinUp)D.spinUp=T-st.sT0;
        st.spa+=st.spin*40*dt;
        if(inp.fire&&live&&st.spin>=1&&st.rl<=0){
          if((inv.mag[id]|0)<=0){if((st.dryT-=dt)<=0){st.dryT=.18;snd('dry',{rate:1.3,gain:.5});D.dry++;}}
          else{st.acc+=dt;let n=0;while(st.acc>=w.rate&&inv.mag[id]>0){st.acc-=w.rate;shoot(id,n<4?1:0);n++;}D.maxRays=max(D.maxRays,min(n,4));firing=1;st.ft+=dt;st.shake=max(st.shake,.25);}
        }else{st.acc=0;st.ft=max(0,st.ft-dt*2);}
        loops(st.spin,firing&&inv.mag[id]>0,live);
      }else{
        loops(0,0);
        const md=w.md[inv.mode[id]|0],m=inv.mag[id]|0;
        if(live&&!busy&&!(id==='rpg7'&&rk.on)){
          if(md==='burst'&&press&&st.cd<=0&&st.bn<=0)st.bn=3;
          const want=md==='auto'?inp.fire:md==='burst'?st.bn>0:press;
          if(want&&st.cd<=0){
            if(m<=0){snd('dry');st.cd=.3;st.bn=0;D.dry++;} // 빈 탄창: 딸깍 (자동 재장전 없음)
            else{
              shoot(id);st.cd=w.rate;firing=1;
              if(md==='burst'){st.bn--;if(st.bn<=0)st.cd=max(w.rate,.3);}
              if(md==='bolt')st.cyc=.001; // 노리쇠 조작 .95초 (사격의 일부) · 소리는 .15초 뒤
            }
          }
        }
        if(!inp.fire&&md!=='burst')st.bn=0;
      }
      rocket(dt);
      pick(al,me);
      outView(dt,al,me,firing);
    }catch(e){G.err('arms: '+(e.stack||e));}
  }

  /* ── 시점 · 1인칭 모델 출력 (§3.2 R10) ── */
  function hview(){ // 맨손일 때 1인칭 모델: 훅을 쏘는 중 'hook' · 4번 = 고른 유틸리티 (던진 직후 .16~.45초는 빈손) · 아니면 'fist'
    if(hk.on)return'hook';
    if(inv.cur!==3)return'fist';
    const u=T-st.uT;if((st.uk==='nade'||st.uk==='molo'||st.uk==='syrt')&&u>.16&&u<.45)return'fist';
    return uSel()||'fist';
  }
  function haim(){ // 맨손 동작 → fp.aim (모델의 fp.ads = 뻗은 손): 주먹 .3초 · 던지기 .45초 · 수갑 .4초 · 훅 당기는 중 뻗음
    if(hk.on)return.55;
    const p=(T-st.pT)/.3;if(p>=0&&p<1)return sin(PI*p)**.7;
    const u=(T-st.uT)/(st.uk==='cuff'||st.uk==='syr'?.4:.45);if(inv.cur===3&&u>=0&&u<1)return st.uk==='hook'?.55*(1-u):sin(PI*u);
    return 0;
  }
  function outView(dt,al,me,firing){
    const id=cur(),fp=PP().fp,base=1.13,shown=pres||id||hview();
    const z=id&&!pres?1+(zoomOf(id)-1)*st.ads:1;
    view.zoom=z;view.ads=st.ads;view.ov=id&&!pres?ovOf(id):'';view.ovA=st.so;view.hide=st.so>.3?1:0;
    view.fovK=z>1.01?2*atan(tan(base/2)/z)/base:1-(1-(id?W[id].fv:1))*st.ads;
    view.sens=z>1.01?1/z:1-st.ads*.4;view.mv=id?W[id].mv:1.06;view.nosprint=id==='m134'?1:0; // 맨손 · 유틸리티: 권총처럼 조금 빠름
    view.kick=st.kick*.012+(st.shake>0?(R()-.5)*st.shake*.02:0);view.lock=A&&(A.hits!=='enemy'||!al.fire)?1:0;view.scope=id&&scoped(id)?1:0;
    if(!fp||!shown)return;
    fp.gun=mkey(shown);fp.aim=pres?0:id?st.ads:haim();fp.kick=id||pres?st.kick:0;fp.rk=id&&!pres&&!api.bot?vk:null;fp.hide=view.hide;fp.scope=!pres&&view.scope?1:0;
    fp.reload=pres?0:st.rl>0?1-st.rl/st.rlT:st.sw>0?1-st.sw/st.swT:0;
    fp.rlm=pres||!(st.rl>0)?0:(inv.mag[id]|0)>0?1:2; // G4 재장전 동작: 0 아님(교체 · 방탄판) · 1 전술(탄 남음) · 2 빈 탄창 → mod_people fpose 의 장전 안무
    fp.cyc=id==='k14'&&!pres?st.cyc:0;fp.spin=id==='m134'&&!pres?st.spa:0;fp.loaded=shown==='rpg7'?(inv.mag.rpg7|0)>0&&!rk.on||pres?1:0:1;
    fp.bip=id==='k14'&&(me.cr||0)>.5&&(me.mv||0)<.3?1:0;fp.dot=shown==='k2c'&&!view.scope?1:0;fp.fire=firing?1:0;fp.lower=0;
    {const u=T-st.uT;fp.rel=!id&&!pres&&inv.cur===3&&(st.uk==='nade'||st.uk==='molo'||st.uk==='syrt')&&u>.16&&u<.45?1:0;} // E10 (보기만): 던진 직후 빈손 → 1인칭 손가락을 폄 (mod_people hpose)
  }

  /* ── 바닥 드랍 (§4.1) — list = 총 (스토리 봇 · 저장 · 시험이 세는 목록 그대로) · ut = 1.12 유틸리티 (수류탄 · 화염병 · 수갑, loaded = 개수) ── */
  const drops={list:[],ut:[],near:null,scatter,add,remove,grab,clear,all:dropAll};
  const isU=id=>UT.includes(id);
  function dmat(it){
    const L=it.u?uM([0,0,0],it.yaw,0,it.id,1):M4.trs([0,.035,0],it.yaw,0,it.roll),F=it.F?Float32Array.from(it.F):M4.trs(it.p);
    if(it.F){F[12]=it.p[0];F[13]=it.p[1];F[14]=it.p[2];}
    return M4.mul(F,L);
  }
  function add(id,p,yaw,loaded,res,o={}){
    const u=isU(id);if(!u&&!GUN(id))return null;
    const it={id,p:p.slice(),yaw,roll:u?0:o.roll??(R()<.5?1:-1)*PI/2,loaded:u?max(1,loaded|0):loaded,res:u?0:res,pl:o.pl?1:0,F:o.F||(A&&A.frame?A.frame(p):null),seen:0};
    if(u)it.u=1; // 유틸리티는 세워 놓음 (roll 0: 모델 바닥 y −.035)
    it.M=dmat(it);it.prop={id:u?id:mkey(id),M:it.M,vis:u?mdl(id)&&uVis():true,spin:0,loaded:id!=='rpg7'||loaded>0?1:0,bip:0,_arms:1};
    const Ls=u?drops.ut:drops.list;props().push(it.prop);Ls.push(it);
    if(Ls.length>24){const o2=Ls.find(x=>x.pl&&x!==it)||(u&&Ls[0]!==it?Ls[0]:null);o2&&remove(o2);}
    return it;
  }
  const uVis=()=>!drops.list.length||drops.list.some(x=>x.prop.vis); // 유틸리티는 총 표시를 따름 (스토리 4 집무실 컷이 바닥 총을 숨기면 같이)
  function remove(it){const L=props(),i=L.indexOf(it.prop);i>=0&&L.splice(i,1);for(const Ls of[drops.list,drops.ut]){const j=Ls.indexOf(it);j>=0&&Ls.splice(j,1);}}
  function clear(){for(const it of[...drops.list,...drops.ut])remove(it);drops.list.length=0;drops.ut.length=0;drops.near=null;const L=props();for(let i=L.length-1;i>=0;i--)L[i]._arms&&L.splice(i,1);pj.length=0;fa.length=0;rr.length=0;hk.prop=null;hk.on=0;}
  function pickW(tab,cnt,caps,heavy){
    const ok=Object.keys(tab).filter(k=>(GUN(k)||isU(k))&&tab[k]>0&&(cnt[k]|0)<(caps[k]??99)&&!(HEAVY(k)&&heavy.n>=heavy.cap));
    let s=0;for(const k of ok)s+=tab[k];let r=R()*s;
    for(const k of ok)if((r-=tab[k])<0)return k;return ok[ok.length-1];
  }
  const segD=(p,a,b)=>{const dx=b[0]-a[0],dz=b[2]-a[2],L=dx*dx+dz*dz||1,t=cl(((p[0]-a[0])*dx+(p[2]-a[2])*dz)/L,0,1);return hypot(p[0]-a[0]-dx*t,p[2]-a[2]-dz*t);};
  function okPt(p,o,acc,gap,ug){
    if(!A)return 0;
    const q=A.collide(p.slice(),.3);if(hypot(q[0]-p[0],q[2]-p[2])>.03)return 0;
    for(const[x,z]of[[.3,.3],[-.3,.3],[.3,-.3],[-.3,-.3]])if(abs(A.ground(p[0]+x,p[2]+z,p[1])-p[1])>=.25)return 0;
    for(const a of acc)if(hypot(a.p[0]-p[0],a.p[2]-p[2])<gap)return 0;
    for(const it of drops.list)if(hypot(it.p[0]-p[0],it.p[2]-p[2])<gap)return 0;
    for(const it of drops.ut)if(hypot(it.p[0]-p[0],it.p[2]-p[2])<(ug??.7))return 0; // 총은 유틸리티와 0.7 m 만 띄움 (예전 총 배치 수가 줄지 않게)
    for(const a of o.away||[])if(hypot(a[0]-p[0],a[2]-p[2])<a[3])return 0;
    for(const s of o.path||[])if(segD(p,s[0],s[1])<(s[2]||.8))return 0;
    return !o.ok||o.ok(p);
  }
  function scatter(cands,n,tab,o={}){ // 후보를 섞어 검사를 통과한 자리에 n 개 (표의 가중치 · 상한 · 중화기 1개) — 1.12: 그 뒤 총 2개마다 유틸리티 1개쯤 (o.util 개수 · 0 이면 없음 · UCAP 상한은 cnt 로 공유)
    const c=cands.slice(),acc=[],cnt=o.cnt||{},caps=Object.assign({k14:1},o.caps),heavy=o.hs||{n:0,cap:o.heavy??1},gap=o.gap||2.5; // cnt · hs 를 넘기면 여러 번 뿌려도 상한 공유
    for(let i=c.length-1;i>0;i--){const j=(R()*(i+1))|0;[c[i],c[j]]=[c[j],c[i]];}
    for(const q of c){
      if(acc.length>=n)break;
      const p=[q[0],q[1]??A.ground(q[0],q[2]),q[2]];
      if(!okPt(p,o,acc,gap))continue;
      const id=pickW(tab,cnt,caps,heavy);if(!id)break;
      cnt[id]=(cnt[id]|0)+1;HEAVY(id)&&heavy.n++;
      acc.push(add(id,p,o.yaw?o.yaw(p):R()*2*PI,W[id].pk[0],W[id].pk[1],{F:o.frame?o.frame(p):null})); // o.yaw: 좁은 통로에서는 통로 방향으로
    }
    let nu=o.util??Math.floor(acc.length*.5+R()*.75);const ua=[];
    for(const q of c){
      if(nu<=0||!A)break;
      const p=[q[0],q[1]??A.ground(q[0],q[2]),q[2]];
      if(!okPt(p,o,[...acc,...ua],min(gap,1.6),min(gap,1.6)))continue;
      const id=pickW(UW,cnt,UCAP,{n:0,cap:9});if(!id)break;
      cnt[id]=(cnt[id]|0)+1;nu--;ua.push(add(id,p,R()*2*PI,1,0,{F:o.frame?o.frame(p):null}));
    }
    D.drops=drops.list.length;D.udrops=drops.ut.length;return acc;
  }
  function dropAll(){ // ?drops=all: 11종을 플레이어 둘레에 하나씩 — 벽 안 · 사람 1.2 m 안은 건너뜀 (자리가 없으면 그 총은 생략) · 1.12: 그 다음 수류탄 · 화염병 · 수갑 하나씩 (drops.ut)
    if(!A)return;const me=A.me(),L=PP().list||[],away=[...(A.people()||[]),...L.map(P=>P.M?M4.point(P.M,P.p):P.p)].map(q=>[q[0],0,q[2],1.2]);let k=0;
    for(const id of[...ID,'nade','molo','cuff']){
      let p=null;
      for(let t=0;t<60&&!p;t++){const a=k*.57+t*.9,r=1.4+((k+t)%4)*.55+(t/12|0)*.6,x=me.p[0]+sin(a)*r,z=me.p[2]+cos(a)*r,q=[x,A.ground(x,z,me.p[1]),z];if(okPt(q,{away},[],.5,.5))p=q;}
      p&&add(id,p,R()*2*PI,isU(id)?1:W[id].pk[0],isU(id)?0:W[id].pk[1]);k++;
    }
    D.drops=drops.list.length;D.udrops=drops.ut.length;
  }

  /* ── 줍기 (E 만 · 밟아서 줍지 않음) · 표지 ── */
  function pick(al,me){
    const e0=edge('use',inp.use);
    let near=null,nd=1.8;
    if(!pres&&al.use&&al.free&&!(A.busyE&&A.busyE())){
      const f=A.fwd(),fl=hypot(f[0],f[2])||1;
      for(const it of[...drops.list,...drops.ut]){
        const dx=it.p[0]-me.p[0],dz=it.p[2]-me.p[2],d=hypot(dx,dz);
        if(d>=nd||abs(it.p[1]-me.p[1])>1.3)continue;
        if(d>.8&&(dx*f[0]+dz*f[2])/(d*fl)<.82)continue; // 시야 35° 안 (발밑 0.8 m 는 언제나)
        if(!(it.u?ug(it)>0:gain(it))||!seen(it,me))continue; // 탄약이 가득 찬 같은 총 · 벽 너머 총 · 최대까지 가진 유틸리티는 안내 · 줍기 없음
        nd=d;near=it;
      }
    }
    drops.near=near;
    if(near&&e0&&!(A.claim&&A.claim(near)))grab(near); // A.claim(it) → true: 스토리가 줍기를 맡음 (온라인 손님 — 방장이 정한 뒤 drops.grab) · 없으면 그대로
  }
  const ug=it=>min(it.loaded|0,UMAX[it.id]-(inv.ut[it.id]|0)); // 유틸리티 줍기로 늘 수
  function grab(it){ // 바닥 총을 가짐 → 바닥에서 치움 ('own' = 탄약만) · 1.12 유틸리티는 최대까지 더하고 남으면 바닥에 남김
    if(it.u){const k=max(0,ug(it));if(!k)return;const had=hasU();inv.ut[it.id]+=k;it.loaded-=k;D.upick+=k;it.loaded<=0&&remove(it);drops.near=null;had&&inv.ut[inv.uc]>0||(inv.uc=it.id);tell(`${UN[it.id][0]} +${k}`,1.5);snd('pick');return;}
    const k=gain(it),r=take(it.id,it.loaded,it.res);remove(it);drops.near=null;
    if(r==='own')say(`${W[it.id].n} 탄약 +${k}`,1.5);
  }
  function seen(it,me){ // 눈높이 · 무릎 높이 선이 둘 다 막히면 숨은 총 (벽 · 좌석 등받이 · 잔해 너머) — 낮은 턱 아래 총은 무릎 선으로 보임
    const t=v3(it.p,[0,.1,0]);
    for(const o of[A.eye(),v3(me.p,[0,.3,0])]){const dv=V3.sub(t,o),l=hypot(...dv);if(A.solid(o,nrm(dv),l)>=l-.3)return 1;}
    return 0;
  }
  function promptText(){
    const id=cur(),w=id&&W[id],m=id?inv.mag[id]|0:0,p=w?inv.pool[w.cal]|0:0;
    if(T<st.noteT)return st.note;
    const n=drops.near;
    if(n&&n.u)return`[E] ${UN[n.id][0]} 줍기`;
    if(n){const c=canTake(n.id),N=W[n.id].n;return c==='own'?`[E] ${N} 탄약 줍기 (+${gain(n)})`:c==='free'?`[E] ${N} 줍기`:`[E] ${N}(으)로 바꾸기`;}
    if(T<st.msgT)return st.msg;
    if(!w||pres)return'';
    if(st.rl>0)return'재장전 중…';
    if(id==='m134'&&m===0)return p?'탄띠 교체 [R]':'탄약 없음';
    if(id==='rpg7')return m||rk.on?'':p?'[R] 재장전':'로켓 없음';
    if(m===0)return p||inf(id)?'[R] 재장전':'탄약 없음';
    if(m<=w.mag/4&&w.mag>1&&(p||inf(id)))return'[R] 재장전';
    if(id==='k14'&&st.so>.5&&st.br>.2&&!inp.breath)return'숨 참기 [Shift]';
    return'';
  }
  function slotL(){ // 1.12 칸 목록 (HUD · 터치 고르기): {i, t 글자, on 손에 듦, no 비어서 못 고름, hide 숨김 (1번 칸이 비면)}
    const u=uSel();
    return inv.slot.map((k,i)=>({i,t:i===3?u?`${UN[u][1]} ×${inf(u)?'∞':inv.ut[u]}`:'—':k?W[k].sh:i===2?UN.fist[1]:'—',on:i===inv.cur,no:!okS(i),hide:i===0&&!k}));
  }
  function hudHTML(){ // 각 조각은 따로 된 요소 (i18n 은 글자 노드 단위)
    const id=cur(),sl='<u>'+slotL().filter(q=>!q.hide).map(q=>`<i${q.on?' class=on':''}>${q.i+1} ${q.t}</i>`).join('')+'</u>'; // 1번 칸은 비면 숨김
    if(!id){ // 1.12 맨손 · 유틸리티
      if(!A)return'';const h=hand();
      if(h==='fist')return`<small><span>${UN.fist[0]}</span></small>`+sl;
      return`<b>${inf(h)?'∞':inv.ut[h]|0}</b><small><span>${UN[h][0]}</span></small><em>${UX.filter(x=>inv.ut[x]>0).map(x=>`<span>${UN[x][1]} ×${inf(x)?'∞':inv.ut[x]}</span>`).join(' ')}</em>`+sl; // em: 가진 유틸리티 모두 (4 를 다시 누르면 다음 것)
    }
    const w=W[id],m=inv.mag[id]|0,p=inv.pool[w.cal]|0,md=w.md[inv.mode[id]|0];
    let s=`<b>${m}</b> / ${w.inf||inf(id)?'∞':p}<small><span>${w.n}</span>`; // inf: 예비 탄창 무한 (스토리 3 백두산 권총 — 예비는 mod_story3 가 채움)
    if(w.md.length>1||md==='bolt')s+=`<span>${MODE[md]}</span>`;
    if(scoped(id))s+=`<span>${G.i18n&&!G.i18n.D.has('스코프 장착')?'스코프':'스코프 장착'}</span>`; // HUD 전용 키 (터치 버튼 '스코프'→'SCOPE' 와 구분) — 영어 사전에 없으면 예전 키
    s+='</small>';
    if(id==='m134')s+=`<em><span>탄띠</span>${st.spin>.05?`<span>회전 중</span> ${'▮'.repeat(1+st.spin*4|0)}`:''}</em>`;
    else if(id==='rpg7')s+=`<em><span>로켓</span> ${m} / ${p}</em>`;
    return s+sl;
  }
  function markers(){ // ▼ 표지: 6 m 안 · 시야 안 · 가려지지 않은 것 3개까지
    const on=A&&!pres&&(A.allow()||ON).free&&!fpOff()&&!drops.near&&!(A.busyE&&A.busyE());let j=0; // E 안내가 떠 있으면 표지 없음 (안내 상자와 겹침)
    if(on){
      const me=A.me(),eye=A.eye(),chk=T>mkT;if(chk)mkT=T+.2;
      const L=[...drops.list,...drops.ut].map(it=>[hypot(it.p[0]-me.p[0],it.p[2]-me.p[2]),it]).filter(a=>a[0]<6&&a[1].prop.vis).sort((a,b)=>a[0]-b[0]);
      for(const[d,it]of L){
        if(j>=ui.mk.length)break;
        const t=v3(it.p,[0,.1,0]);if(chk){const dv=V3.sub(t,eye),l=hypot(...dv);it.seen=A.solid(eye,nrm(dv),l)>=l-.25;} // 화면 밖이어도 0.2초마다 갱신 → 시야에 들어온 순간 바로 판정
        const q=G.project(v3(t,[0,.2,0]));if(!q||q[2]<=0||q[0]<0||q[1]<0||q[0]>innerWidth||q[1]>innerHeight)continue;
        if(!it.seen)continue;
        const e=ui.mk[j++];e.style.display='block';e.style.transform=`translate(${q[0]|0}px,${q[1]|0}px)`;e.style.opacity=d<1.8?1:.85;
        const nm=it.u?UN[it.id][1]:W[it.id].sh;if(e._t!==nm){e._t=nm;e.firstChild.textContent=nm;}
      }
    }
    for(;j<(ui.mk||[]).length;j++)ui.mk[j].style.display='none';
  }
  function glint(){ // 바닥 총 반짝임 (스토리 3 의 단검 별과 같은 방식)
    if(!G.draw||!G.meshes||!G.meshes.wglint||!A)return;
    const c=G.cam.pos,F=innerHeight*.5/tan((G.cam.fov||1.1)*.5);
    for(const it of[...drops.list,...drops.ut]){
      if(!it.prop.vis)continue;const g=max(0,sin(G.time*1.9+it.yaw*5))**20*1.8;if(g<.06)continue;
      const p=M4.point(it.M,[0,.05,.06]),dd=hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2]);if(dd>40)continue;
      G.draw('wglint',M4.trs(p,G.time*3,.4,0,max(.02,5*dd/F)),[g,g,g,0]);
    }
  }
  function glintMesh(){
    const V=[],dia=(a,b)=>[[a,0],[0,b],[-a,0],[0,-b]];
    const tri=(a,b,c)=>{const e=V3.sub(b,a),f=V3.sub(c,a),n=V3.norm(V3.cross(e,f));for(const p of[a,b,c])V.push(p[0],p[1],p[2],n[0],n[1],n[2],1,.97,.9,2);};
    const loft=sc=>{for(let s=0;s<sc.length-1;s++){const[z0,P]=sc[s],[z1,Q]=sc[s+1];for(let i=0;i<4;i++){const j=(i+1)%4,a=[...P[i],z0],b=[...P[j],z0],c=[...Q[j],z1],d=[...Q[i],z1];tri(a,b,c);tri(a,c,d);tri(a,c,b);tri(a,d,c);}}};
    for(const[a,b]of[[1,.12],[.12,1]])loft([[-.12,dia(.0001,.0001)],[0,dia(a,b)],[.12,dia(.0001,.0001)]]);
    loft([[-1,dia(.0001,.0001)],[0,dia(.12,.12)],[1,dia(.0001,.0001)]]);
    return new Float32Array(V);
  }

  /* ── 바인딩 (스토리 어댑터 §3.2) ── */
  const DEF={story:0,eye:()=>G.cam.pos,fwd:()=>nrm(V3.sub(G.cam.target,G.cam.pos)),solid:(o,d,m)=>m,ground:()=>0,collide:p=>p,
    me:()=>({p:G.cam.pos,yaw:0,pit:0,mv:0,cr:0,run:0,air:0}),hits:'safe',onHit:null,onBlast:null,hurtSelf:null,allow:()=>ON,busyE:()=>false,people:()=>[],hud:'lite',ray:null,frame:null,targets:null};
  function bind(o){utilOff();clear();rocketOff();A=Object.assign({},DEF,o);pres=null;rcZero(); // 새 시작 = 새 바닥 배치
   st.k0={};for(const k in D)D[k]=typeof D[k]==='object'?{}:0;ui.wa&&(ui.wa.style.display='block');}
  function unbind(){utilOff();clear();rocketOff();sndOff();rlCut();rcZero();A=null;pres=null;st.ads=st.so=0;Object.assign(view,{fovK:1,zoom:1,ov:'',ovA:0,kick:0,hide:0,sens:1,mv:1,ads:0,lock:0,scope:0});
    const fp=PP().fp;if(fp){fp.hide=fp.scope=0;fp.cyc=fp.spin=fp.bip=fp.dot=fp.fire=0;fp.loaded=1;}ui.wa&&(ui.wa.style.display='none');}

  const api=G.arms={blastF,W,inv,inp,view,D,drops,CAP,MODE,ID,KIT,kit,snap,restore,topUp,get kitN(){return kitN;},bind,unbind,step,take,canTake,addPool,give,spread,pts,cancel(){st.rl>0&&rlCut();st.rl=0;st.bn=0;},
    present(id){pres=id&&W[id]?id:null;if(pres){st.ads=st.so=0;}},
    hud:hudHTML,get prompt(){return A?promptText():'';},get quiet(){return!!(st.lf&&W[st.lf].quiet&&T-st.lfT<2);},
    get cur(){return A?hand():cur()||null;},get A(){return A;},get pulling(){return!!hk.on;}, // cur: 묶여 있으면 총 id · 'fist' · 유틸리티 id (1.12) · 아니면 총 또는 null
    onFx:null,fx:fxIn,slots:slotL,UT,UN,UMAX,UKIT,get ut(){return{...inv.ut};},get mag(){const id=cur();return id?inv.mag[id]|0:0;},get pool(){const id=cur();return id?inv.pool[W[id].cal]|0:0;},
    get rocket(){return rk.on?rk.p.slice():null;},get st(){return st;},get bound(){return!!A;},bot:false,util:{give(u,n=1){if(!UX.includes(u))return 0;const h=inv.ut[u]|0;inv.ut[u]=cl(h+(n|0),0,UMAX[u]);hasU()&&!(inv.ut[inv.uc]>0)&&(inv.uc=u);return inv.ut[u]-h;},off:()=>utilOff()}, // util.give: 스토리 · 온라인이 유틸리티를 줌 (최대까지)
    dbg:{give:id=>give(id,1),state:()=>({slot:inv.slot.slice(),cur:inv.cur,id:cur(),mag:{...inv.mag},pool:{...inv.pool},mode:{...inv.mode},scope:{...inv.scope},rl:st.rl,sw:st.sw,cd:st.cd,spin:st.spin,ads:st.ads,cyc:st.cyc,rocket:!!rk.on,view:{...view},ut:{...inv.ut},uc:inv.uc,hand:A?hand():cur()}),
      drops:()=>drops.list.map(i=>({id:i.id,p:i.p.map(v=>+v.toFixed(2)),loaded:i.loaded,res:i.res,pl:i.pl})),
      fire(n=1){const id=cur();let k=0;for(let i=0;i<n&&id&&(inv.mag[id]|0)>0;i++,k++)shoot(id);return k;},
      place(){clear();dropAll();return drops.list.length;},ad:()=>A,
      util(id,n){if(!UX.includes(id))return-1;inv.ut[id]=cl(n??UMAX[id],0,UMAX[id]);hasU()&&!(inv.ut[inv.uc]>0)&&(inv.uc=id);!hasU()&&inv.cur===3&&(inv.cur=first());return inv.ut[id];}, // 1.12 시험: 유틸리티 수 정하기 (n 없으면 최대)
      sel(i){if(!okS(i))return 0;inv.cur<3&&i===3&&(inv.pv=inv.cur);inv.cur=i;i<3&&inv.slot[i]&&(inv.last[W[inv.slot[i]].slot]=i);st.sw=0;st.cd=0;return 1;}, // 칸 바로 고르기 (꺼내는 동작 없이)
      use(id){if(!A)return'';if(id){if(!(inv.ut[id]>0))return'';inv.uc=id;}if(inv.cur!==3&&!api.dbg.sel(3))return'';st.cd=0;return useU(A.allow()||ON);}, // 4번 칸 바로 쓰기 (돌려줌 'throw' · 'hook' · 'cuff' · '')
      punch(){if(!A)return-1;st.cd=0;return punch();}, // 주먹 한 번 (0 헛침 · 1 맞힘 · 2 쓰러뜨림)
      ustate:()=>({ut:{...inv.ut},uc:inv.uc,hand:A?hand():cur(),slots:slotL(),pj:pj.map(q=>({u:q.u,own:q.own,p:r2(q.p),rest:q.rest})),fires:fa.map(f=>({p:r2(f.p),t:+f.t.toFixed(2),own:f.own})),hook:hk.on?{t:+hk.t.toFixed(2),to:r2(hk.to)}:null,ropes:rr.length,udrops:drops.ut.map(i=>({id:i.id,p:r2(i.p),n:i.loaded}))})}};

  G.register('arms',{
    init(){
      G.css(`#wa{position:absolute;inset:0;pointer-events:none;display:none;color:#fff;font-family:system-ui,'Malgun Gothic',sans-serif;text-shadow:0 1px 3px #000c}
#wa .ov{position:absolute;inset:0;opacity:0;z-index:-1}#wa .ov svg{position:absolute;left:50%;top:50%;width:84vmin;height:84vmin;margin:-42vmin}
#wsc{background:radial-gradient(circle,#38605010 0,#0000 22vmin,#0008 37vmin,#000 41vmin)}
#wrg{background:radial-gradient(circle,#0000 30vmin,#0006 46vmin,#000a 70vmin)}
#wpg{background:radial-gradient(circle,#2a2a1808 0,#0000 24vmin,#000a 36vmin,#000 40vmin)}
.wmk{position:absolute;left:-40px;top:-34px;width:80px;text-align:center;font:700 12px system-ui;display:none;color:#fe9;text-shadow:0 0 2px #000,0 1px 3px #000}.wmk:after{content:'▼';display:block;font-size:13px}
#wh{position:absolute;right:4vw;bottom:max(5vh,calc(2vh + 34px));text-align:right;font-size:16px;color:#cde;display:none}
#wh b,#am b{font-weight:700;color:#fff}#wh b{font-size:30px}#wh small,#am small{display:block;font-size:13px;letter-spacing:.12em;color:#bcd;text-shadow:0 0 2px #000,0 1px 3px #000}
#wh small span+span:before,#am small span+span:before{content:' · '}#wh em,#am em{display:block;font:600 12px system-ui;color:#fc8;font-style:normal}#wh em span+span:before,#am em span+span:before{content:' · '}
#wh u,#am u{display:flex;gap:7px;justify-content:flex-end;margin-top:4px;text-decoration:none;font:600 12px system-ui;color:#fffc;text-shadow:0 0 2px #000,0 1px 3px #000}#wh u .on,#am u .on{color:#fe9;background:#000a;border-radius:3px;padding:0 3px}#wh u i,#am u i{font-style:normal}
#whp{position:absolute;left:50%;top:62%;transform:translateX(-50%);font-size:18px;color:#fe9;display:none;text-shadow:0 0 2px #000,0 0 2px #000,0 1px 3px #000}`);
      ui.wa=G.el('div',{id:'wa'});
      const svg=b=>`<svg viewBox="-50 -50 100 100" stroke=#000 fill=none>${b}</svg>`;
      ui.sc=G.el('div',{id:'wsc',className:'ov',innerHTML:svg('<path d="M-50 0H50M0-50V50" stroke-width=.22 /><path d="M-25 0H25M0-25V25" stroke-width=1.3 stroke-dasharray="0 5" stroke-linecap=round /><path d="M-50 0H-30M30 0H50M0 30V50" stroke-width=1.4 /><circle r=49.5 stroke-width=1.5 stroke=#0008 />')},ui.wa); // 스코프: 밀도트 조준선
      ui.rg=G.el('div',{id:'wrg',className:'ov',innerHTML:svg('<circle r=7 stroke-width=.5 stroke=#111c /><circle r=.7 fill=#111c stroke=none />')},ui.wa); // AUG 1.5배: 링 · 점
      ui.pg=G.el('div',{id:'wpg',className:'ov',innerHTML:svg('<path d="M0-3V3M-3 0H3" stroke-width=.5 /><path d="M-2 6L0 4L2 6M-2 10L0 8L2 10M-2 14L0 12L2 14M-2 18L0 16L2 18" stroke-width=.5 stroke=#300 /><path d="M-22 0H-6M6 0H22M-18-1V1M-14-1V1M-10-1V1M10-1V1M14-1V1M18-1V1" stroke-width=.4 /><circle r=49.5 stroke-width=1.5 stroke=#0008 />')},ui.wa); // PGO-7: 거리 갈매기표 · 편차 눈금
      ui.mk=[0,1,2].map(()=>{const e=G.el('div',{className:'wmk'},ui.wa);G.el('span',{},e);return e;});
      ui.wh=G.el('div',{id:'wh'},ui.wa);ui.whp=G.el('div',{id:'whp'},ui.wa);ui.whp.dataset.k='KeyE';
      try{G.addMesh&&G.addMesh('wglint',glintMesh());}catch(e){G.err('[arms] glint '+e);}
      addEventListener('mousedown',e=>{if(!A)return;if(e.button===0&&document.pointerLockElement===G.canvas)ms.l=1;if(e.button===2)ms.r=1;}); // 포인터를 잡는 클릭은 방아쇠가 아님 (R24)
      addEventListener('mouseup',e=>{if(e.button===0)ms.l=0;if(e.button===2)ms.r=0;});
      addEventListener('wheel',e=>{if(A&&!api.bot&&document.pointerLockElement===G.canvas)ms.wh=e.deltaY;},{passive:true});
    },
    prepare(){if(G.paused){A&&!pz&&sndOff();pz=1;}else pz=0;}, // 일시정지(메뉴): update 가 멈추므로 M134 · 로켓 지속음을 끔 (풀리면 다음 프레임에 다시 켜짐)
    update(dt){
      if(!A)return;
      try{
        if(drops.ut.length){const v=uVis();for(const it of drops.ut)it.prop.vis=v&&mdl(it.id);} // 1.12 바닥 유틸리티는 바닥 총 표시를 따름
        glint();markers();
        const a=view.ovA,ov=view.ov;
        ui.sc.style.opacity=ov==='scope'?a:0;ui.rg.style.opacity=ov==='ring'?a:0;ui.pg.style.opacity=ov==='pgo'?a:0;
        const lite=A.hud==='lite',fp=PP().fp,show=lite&&(A.allow()||ON).free&&!pres&&fp&&!fpOff();
        ui.wh.style.display=show?'block':'none';
        if((hudT-=dt)<=0){hudT=.2;if(show)ui.wh.innerHTML=hudHTML();}
        const pr=show?promptText():'';
        if(ui.whp._t!==pr){ui.whp._t=pr;ui.whp.textContent=pr;ui.whp.style.display=pr?'block':'none';}
      }catch(e){G.err('arms ui: '+(e.stack||e));}
    }
  },'story');
}
