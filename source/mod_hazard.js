'use strict';
/* HAZARD (1.06 · CONTRACT v9) — 적의 폭발물 공용: 수류탄(포물선 · 막히면 굴리기 · 튕김 · 신관) · 박격포탄(휘파람 · 땅 표지) · 적 RPG 로켓 · 폭발 피해 콜백
   스토리가 탄마다 env 를 넘김: {ray(o,d,max)→t (o 에서 단위 방향 d 로 막히는 거리, 없으면 max), ground(x,z)→y, chest()→[x,y,z] (플레이어 가슴),
     hit(b) (b = {k, p, d, near, plate} — 피해 규칙 · ×dif('dmg')는 스토리가), live?()→bool (없거나 true 일 때만 hit)}
   G.hazard = {nade(from,at,env,o)→bool · shell(at,env,o)→탄|null · rocket(from,to,env,o)→탄|null · cancel(탄) · clear() · owner(tag?) · list() · camper(p) · nadeOK() · HZ · D}
   스스로 돎 (G.register update · prepare) — 부르는 쪽 없음. 난수는 자기 G.rng(1906) 만 (Math.random 을 부르지 않음 — fx · 소리 모듈 안쪽은 제외).
   한도: 수류탄 2 · 포탄 3 · 로켓 2 (넘으면 false/null). 폭발 점광은 G.Q.level ≥ 1 에서만. 소유자(owner): 탄은 만들 때의 소유자를 기억 —
   지금 소유자와 다르면(스토리가 바뀜 · 처음 화면 · 장 넘김 카드 = owner(null)) 터져도 hit 을 부르지 않음 */
{
  const HZ={// ── 조절 표 (한 곳) ──
    lim:{nade:2,shell:3,rocket:2},// 동시에 살아 있는 탄
    g:9.8,apex:3,fuse:2.5,seg:8,// 수류탄: 중력 · 기본 꼭대기 높이(m, 던지는 손 · 목표 중 높은 쪽 위) · 기본 신관(초, dif('fuse') 가 우선) · 포물선 검사 광선 수
    rad:.1,bounce:.3,fric:.55,roll:4,rollMin:1,stop:.05,// 수류탄 반지름 · 튕김 감쇠 · 땅에 닿을 때 수평 감쇠 · 굴림 감속(m/s²) · 굴릴 길이 최소(m) · 멈춤 속도
    puff:.12,puffS:.08,mk:15,// 연기 한 줌 간격(초) · 크기 · ▼ 표지가 보이는 거리(m, 가슴에서)
    warn:1.4,whistle:1.3,mark:1.2,// 박격포탄: 기본 경고(초) · 마지막 몇 초 휘파람('incoming') · 마지막 몇 초 ◆ 땅 표지
    speed:45,over:2,far:120,body:.5,// 로켓: 기본 속도(m/s) · 목표 지나 몇 m 에서 폭발 · 최대 비행 거리 · 가슴 몇 m 안을 지나면 폭발
    blast:{nade:{R:5,near:1.5,P:90,fx:.45},shell:{R:6,near:2.5,P:60,fx:.6},rocket:{R:5,near:2.5,P:60,fx:.6}},// 반경 · 즉사권 · 방탄판 피해 P·(1−d/R)^1.5 · 폭발 크기
    lift:.3,los:.15,boomFar:60,// 시선 검사는 폭발점 +0.3 m 에서 가슴까지 (끝 .15 m 여유) · 이 거리 밖은 먼 폭음 'boomf'
    camp:{r:2,dt:.25,win:30},// camper: 2 m 안에 머문 시간 (.25초마다 기록 · 30초까지)
    sub:.02,subN:6,// 한 프레임 나눠 걷기 (최대 6번)
  };
  const {hypot,sqrt,max,min,abs,ceil}=Math,rng=G.rng(1906);
  const dif=(k,d)=>G.diff&&G.diff[k]!=null?G.diff[k]:d;
  const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=a=>hypot(a[0],a[1],a[2]),nrm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
  const L=[],cs=[],D={nade:0,shell:0,rocket:0,boom:0,hit:0,bounce:0,roll:0,blocked:0,lim:0,mute:0};
  let T=0,own=null,lastN=-1e9,cf=-1;
  const ui={box:null,pool:[]};
  const cnt=k=>L.reduce((n,q)=>n+(q.k===k),0);
  const envOK=e=>!!e&&typeof e.ray==='function'&&typeof e.ground==='function'&&typeof e.chest==='function'&&typeof e.hit==='function';
  const sfx=(n,o)=>{try{G.sfx&&G.sfx.play(n,o||{});}catch(e){}};
  const gy=(q,x,z)=>{const y=+q.env.ground(x,z);return Number.isFinite(y)?y:0;};

  /* ── 수류탄 ── */
  function nade(from,at,env,o={}){
    if(!envOK(env)||!from||!at) return false;
    if(cnt('nade')>=HZ.lim.nade){D.lim++;return false;}
    const p0=from.slice(0,3),p1=[at[0],at[1]==null?+env.ground(at[0],at[2])||0:at[1],at[2]];p1[1]+=HZ.rad;
    const apex=o.apex??HZ.apex,top=max(p0[1],p1[1])+max(.2,apex),vy=sqrt(2*HZ.g*(top-p0[1])),tt=vy/HZ.g + sqrt(2*(top-p1[1])/HZ.g);
    const v=[(p1[0]-p0[0])/tt,vy,(p1[2]-p0[2])/tt];
    let clear=1,a=p0;
    for(let i=1;i<=HZ.seg&&clear;i++){// 던지기 전에 포물선을 광선 ≤ 8 개로 검사
      const t=tt*i/HZ.seg,b=[p0[0]+v[0]*t,p0[1]+vy*t-.5*HZ.g*t*t,p0[2]+v[2]*t],d=sub(b,a),l=len(d);
      if(l>1e-4&&env.ray(a,nrm(d),l)<l-.08) clear=0;
      a=b;
    }
    const q={k:'nade',p:p0,v,t:o.fuse??dif('fuse',HZ.fuse),env,own:o.own!==undefined?o.own:own,o,roll:0,pf:0,b:HZ.blast.nade};
    if(!clear){
      if(!o.roll){D.blocked++;return false;}
      const g0=[p0[0],+env.ground(p0[0],p0[2])+HZ.rad+.02,p0[2]],h=[p1[0]-g0[0],0,p1[2]-g0[2]],dist=hypot(h[0],h[2]);
      if(dist<.2){D.blocked++;return false;}
      const d=[h[0]/dist,0,h[2]/dist],t=env.ray(g0,d,dist),run=min(dist,t-.4);
      if(run<HZ.rollMin){D.blocked++;return false;}
      const s=sqrt(2*HZ.roll*run);q.p=g0;q.v=[d[0]*s,0,d[2]*s];q.roll=1;D.roll++;
    }
    L.push(q);D.nade++;lastN=T;return true;
  }
  function bounce(q,sp){D.bounce++;sp>1.2&&sfx('click',{gain:.4,pos:q.p});}
  function stepNade(q,h){
    const e=q.env;
    if(q.roll){// 땅을 따라 굴러감 (감속) · 벽에 닿으면 되튐
      const s=hypot(q.v[0],q.v[2]);if(s<HZ.stop){q.v=[0,0,0];return;}
      const k=max(0,s-HZ.roll*h)/s;q.v[0]*=k;q.v[2]*=k;
      const d=[q.v[0]/s,0,q.v[2]/s],l=s*k*h,t=e.ray(q.p,d,l+HZ.rad);
      if(t<l+HZ.rad){q.v[0]*=-HZ.bounce;q.v[2]*=-HZ.bounce;bounce(q,s);return;}
      q.p=[q.p[0]+d[0]*l,0,q.p[2]+d[2]*l];q.p[1]=gy(q,q.p[0],q.p[2])+HZ.rad;return;
    }
    q.v[1]-=HZ.g*h;
    const l=len(q.v)*h,d=nrm(q.v),t=l>1e-5?e.ray(q.p,d,l):l;
    if(t<l){// 무엇에 닿음: 수평 광선으로 벽인지 바닥 · 천장인지
      const s=len(q.v),hp=add(q.p,d,max(0,t-.03)),hz=[q.v[0],0,q.v[2]],hl=hypot(hz[0],hz[2]);
      const wall=hl>.3&&e.ray(q.p,[hz[0]/hl,0,hz[2]/hl],hl*h+HZ.rad)<hl*h+HZ.rad;
      q.p=hp;
      if(wall){q.v[0]*=-HZ.bounce;q.v[2]*=-HZ.bounce;q.v[1]*=.5;}
      else {q.v[1]*=-HZ.bounce;q.v[0]*=HZ.fric;q.v[2]*=HZ.fric;}
      bounce(q,s);
    } else q.p=add(q.p,d,l);
    const y=gy(q,q.p[0],q.p[2])+HZ.rad;
    if(q.p[1]<y){// 땅 (광선이 땅을 안 볼 때도)
      q.p[1]=y;
      if(q.v[1]<0){const s=-q.v[1];q.v[1]=s*HZ.bounce;q.v[0]*=HZ.fric;q.v[2]*=HZ.fric;bounce(q,s);if(q.v[1]<1.2){q.v[1]=0;q.roll=1;}}
    }
  }

  /* ── 박격포탄 ── */
  function shell(at,env,o={}){
    if(!envOK(env)||!at) return null;
    if(cnt('shell')>=HZ.lim.shell){D.lim++;return null;}
    const q={k:'shell',p:[at[0],at[1]==null?+env.ground(at[0],at[2])||0:at[1],at[2]],t:max(.05,o.warn??HZ.warn),env,own:o.own!==undefined?o.own:own,o,wh:0,b:HZ.blast.shell};
    L.push(q);D.shell++;return q;
  }
  function stepShell(q){
    if(!q.wh&&q.t<=HZ.whistle){q.wh=1;const c=q.env.chest(),d=c?len(sub(c,q.p)):0;sfx('incoming',{gain:G.clamp(1.2-d/80,.3,1)});}// 위치음은 음속 지연이 있어 쓰지 않음 (경고 시각 그대로)
  }

  /* ── 적 RPG 로켓 ── */
  function rocket(from,to,env,o={}){
    if(!envOK(env)||!from||!to) return null;
    if(cnt('rocket')>=HZ.lim.rocket){D.lim++;return null;}
    const dv=sub(to,from),dl=len(dv);if(dl<.5) return null;
    const d=[dv[0]/dl,dv[1]/dl,dv[2]/dl],sp=o.speed??HZ.speed;
    const q={k:'rocket',p:from.slice(0,3),d,sp,gone:0,end:min(dl+HZ.over,HZ.far),env,own:o.own!==undefined?o.own:own,o,b:HZ.blast.rocket};
    try {G.fx.burst('launch',q.p,{size:.4,dir:d});G.fx.burst('smoke',q.p,{size:.4});} catch (e){}
    sfx('rpgl',{pos:q.p});L.push(q);D.rocket++;return q;
  }
  function stepRocket(q,h){
    const l=q.sp*h,e=q.env,t=e.ray(q.p,q.d,l);
    const c=e.chest();
    if(c){// 가슴 가까이를 지나감 → 그 자리에서
      const w=sub(c,q.p),u=G.clamp(w[0]*q.d[0]+w[1]*q.d[1]+w[2]*q.d[2],0,min(t,l)),m=add(q.p,q.d,u);
      if(len(sub(c,m))<HZ.body) return m;
    }
    if(t<l) return add(q.p,q.d,max(0,t-.05));
    q.p=add(q.p,q.d,l);q.gone+=l;
    return q.gone>=q.end?q.p:null;
  }

  /* ── 폭발 ── */
  function blast(q,p){
    const b=Object.assign({},q.b,q.o.R!=null&&{R:q.o.R},q.o.near!=null&&{near:q.o.near},q.o.P!=null&&{P:q.o.P}),e=q.env;
    if(q.o.onImpact) try {q.o.onImpact(p.slice());} catch (x){G.err('[hazard] onImpact ' + x);}
    try {G.fx.burst('explosion',p,{size:b.fx});G.fx.burst('flash',p,{size:b.fx*.8});G.fx.burst('smoke',add(p,[0,.5,0]),{size:b.fx});} catch (x){}
    G.Q&&G.Q.level>=1&&G.addLight&&G.addLight(p,[1,.55,.25],25,18,.25);// 점광은 MEDIUM 이상만
    const c=e.chest(),dd=c?len(sub(c,p)):1e9;
    sfx(dd<HZ.boomFar?'boom':'boomf',{pos:p});D.boom++;
    if(!c||dd>=b.R) return;
    if(q.own!=null&&q.own!==own){D.mute++;return;}// 소유자가 바뀜 (스토리가 끝남 · 처음 화면)
    if(e.live&&!e.live()){D.mute++;return;}// 플레이어가 이미 쓰러짐 등
    const o=add(p,[0,HZ.lift,0]),v=sub(c,o),vl=len(v);
    if(vl>1e-3&&e.ray(o,nrm(v),vl)<vl-HZ.los) return;// 가려짐
    const near=dd<b.near;D.hit++;
    e.hit({k:q.k,p:p.slice(),d:dd,near,plate:near?Infinity:b.P*(1-dd/b.R)**1.5});
  }

  /* ── 매 프레임 ── */
  function update(dt){
    T+=dt;if(!L.length||!(dt>0)) return;
    try {
      const n=min(HZ.subN,max(1,ceil(dt/HZ.sub))),h=dt/n;
      for(const q of L.slice()){
        if(!L.includes(q)) continue;
        let p=null;
        if(q.k==='rocket'){
          for(let i=0;i<n&&!p;i++) p=stepRocket(q,h);
          p||G.fx.trail(q.p,[q.d[0]*q.sp,q.d[1]*q.sp,q.d[2]*q.sp],'missile',dt);
        } else {
          if(q.k==='nade') for(let i=0;i<n;i++) stepNade(q,h);
          else stepShell(q);
          q.t-=dt;
          if(q.k==='nade'&&(q.pf-=dt)<=0){q.pf=HZ.puff;G.fx.burst('smoke',add(q.p,[(rng() - .5)*.06,.05,(rng() - .5)*.06]),{size:HZ.puffS});}
          if(q.t<=0) p=q.p;
        }
        if(p){const i=L.indexOf(q);i>=0&&L.splice(i,1);blast(q,p);}
      }
    } catch (e){G.err('[hazard] ' + (e.stack||e));L.length=0;}
  }
  function marks(){// ▼ 수류탄(거리 m) · ◆ 박격포 낙하 지점 — 화면에 투영 (prepare: 이 프레임 카메라)
    if(!ui.box) return;
    let j=0;
    for(const q of L){
      if(j>=ui.pool.length) break;
      let show=0,txt='';
      if(q.k==='nade'){const c=q.env.chest(),d=c?len(sub(c,q.p)):1e9;if(d<HZ.mk){show=1;txt=Math.round(d) + ' m';}}
      else if(q.k==='shell'&&q.t<=HZ.mark) show=2;
      if(!show) continue;
      const s=G.project(q.p);if(!(s[2]>0)) continue;
      const m=ui.pool[j++];m.style.display='block';m.style.transform=`translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`;
      const c=show===1?'hzn':'hzs';m.className!==c&&(m.className=c);m._t!==txt&&(m._t=txt,m.firstChild.textContent=txt);
    }
    for(;j<ui.pool.length;j++) ui.pool[j].style.display==='none'||(ui.pool[j].style.display='none');
  }
  function clear(){// 탄 · 표지 모두 없앰 (터지지 않음). 수류탄 쿨다운은 지금부터 다시
    L.length=0;cs.length=0;lastN=T;
    for(const m of ui.pool) m.style.display='none';
  }
  function cancel(q){const i=L.indexOf(q);if(i<0) return false;L.splice(i,1);return true;}
  function owner(t){if(arguments.length) own=t==null?null:t;return own;}
  const list=()=>L.map(q=>({k:q.k,p:q.p.slice(),t:q.k==='rocket'?null:max(0,q.t),r:(q.o.R??q.b.R)}));
  function camper(p){// 플레이어가 지금 자리 2 m 안에 머문 시간(초, 최대 30) — 프레임마다 한 번 기록
    if(!p) return 0;
    if(cf!==G.frame){cf=G.frame;const z=cs[cs.length - 1];if(!z||T-z[0]>=HZ.camp.dt){cs.push([T,p[0],p[2]]);while (cs.length&&T-cs[0][0]>HZ.camp.win) cs.shift();}}
    let t0=T;for(let i=cs.length - 1;i>=0;i--){const s=cs[i];if(hypot(s[1]-p[0],s[2]-p[2])>=HZ.camp.r) break;t0=s[0];}
    return T-t0;
  }
  const nadeOK=()=>{const n=dif('nade',0);return n>0&&T-lastN>=n&&!cnt('nade');};

  G.hazard={nade,shell,rocket,cancel,clear,owner,list,camper,nadeOK,HZ,D,get T(){return T;},get n(){return L.length;}};
  G.register('hazard',{
    init(){
      G.css(`#hz{position:absolute;inset:0;pointer-events:none;overflow:hidden}#hz>div{position:absolute;left:-30px;top:-40px;width:60px;text-align:center;font:700 13px system-ui;color:#ff4a3a;text-shadow:0 0 2px #000,0 1px 3px #000;display:none;will-change:transform}
#hz>.hzn:after{content:'▼';display:block;font-size:18px;line-height:1}#hz>.hzs{top:-12px}#hz>.hzs:after{content:'◆';display:block;font-size:22px;line-height:1;animation:hzb .25s steps(2) infinite}@keyframes hzb{50%{opacity:.35}}`);
      ui.box=G.el('div',{id:'hz'});
      for(let i=0;i<HZ.lim.nade + HZ.lim.shell;i++){const m=G.el('div',{},ui.box);G.el('span',{},m);ui.pool.push(m);}
      G.params.has('nohud')&&(ui.box.style.visibility='hidden');
   },
    update,
    prepare(){try {marks();} catch (e){G.err('[hazard] marks ' + e);ui.box=null;}}
 },'story');
}
