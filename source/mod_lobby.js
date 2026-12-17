'use strict';
/* LOBBY (1.07 · 온라인 화면) — 방 만들기 · 참가 · 방 (참가자 · 난이도 · 시작) · 게임 중 알림 · 방장 일시정지 / 끊김 화면 · 방 나가기 확인
   연결은 mod_net, 게임은 mod_coop. 이 모듈은 화면만 (글자는 한국어 — 영어는 mod_ennet 사전이 바꿈)
   G.lobby = {open() → bool, back() → bool (안드로이드 뒤로), game(), room(note), closed(why,was,wasPlay), toast(s,btns), confirm(isHost,onYes), waitJoin(), refresh(), on, scr}
   화면: menu (방 만들기 · 방 참가 · 다시 참가 · 돌아가기) · join (코드 입력) · busy (연결 중 · 시작한 방 기다림) · room (방장 · 손님)
   키: Enter = 고른 버튼 · ↑↓←→ = 고르기 · Esc / Backspace = 뒤로 (입력 칸에서는 Esc 만) — 열려 있을 때만 (게임 키보다 먼저 받음) */
{
  const NETOK=()=>!!(G.net&&G.net.ok&&G.net.ok());
  const C=()=>G.coop,N=()=>G.net;
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  let ui={},scr='',dscr='',sel=0,note='',note2='',note3='',waitTxt='',rjOK=0,rkey='',lostAt=0,hT=0,pk='',ver1='',conf=null;
  const ov=()=>document.getElementById('ov');
  const keyOf=e=>e?[e.tagName,e.dataset.a||'',e.dataset.p||'',e.dataset.v||''].join('|'):'';
  const selKey=()=>keyOf(items()[sel]);
  const reSel=k=>{const L=items(),i=k?L.findIndex(e=>keyOf(e)===k):-1;sel=i>=0?i:Math.min(sel,Math.max(0,L.length - 1));hi();};// 같은 버튼이 없으면 그 자리 (끝을 넘지 않게)

  /* ── 화면 그리기 ── */
  function foot(){return `<div class=ft>${esc(`v${G.LABEL||'dev'} (${G.VERSION||'dev'}) · 프로토콜 ${N().PROTO}`)}</div>`;}
  const HS={warn:'신호 연결 하나를 다시 잇는 중입니다',bad:'신호 서버와 연결이 끊겨 다시 잇는 중입니다 · 지금은 친구가 들어올 수 없습니다'};// 2.12.4 방장 신호 길 상태 (G.net.health)
  function draw(){
    const n=N(),c=C(),h=[],k0=dscr===scr?selKey():'';dscr=scr;// 같은 화면을 다시 그릴 때만 고른 버튼 유지
    if(scr==='menu'){
      const L=n.last(),rj=L&&L.role==='guest'&&L.code&&Date.now()-(L.at||0)<120000;rjOK=rj?L.code:'';
      h.push('<h2>온라인</h2><p>친구와 함께 캠페인 · 최대 10명 · 모두 같은 편</p>');
      h.push('<div class=bt><button class=p data-a=create>방 만들기</button><button data-a=join>방 참가</button>' + (rj?`<button data-a=rejoin>다시 참가</button>`:'') + '<button data-a=back>돌아가기</button></div>');
      h.push(`<p class=er>${esc(note)}</p><p class=er2>${esc(note2)}</p>${note3?`<p class=dg data-i18n-skip>${esc(note3)}</p>`:''}`);
    }
    else if(scr==='join'){
      h.push('<h2>방 참가</h2><p>참가할 방 코드</p>');
      h.push('<div class=bt><input data-i18n-skip maxlength=6 autocapitalize=characters autocomplete=off spellcheck=false inputmode=text aria-label="방 코드"></div>');
      h.push('<div class=bt><button class=p data-a=go>참가</button><button data-a=back>돌아가기</button></div>');
      h.push(`<p class=er>${esc(note)}</p><p class=er2>${esc(note2)}</p>${note3?`<p class=dg data-i18n-skip>${esc(note3)}</p>`:''}`);
    }
    else if(scr==='busy'){
      h.push(`<h2>온라인</h2><p>${esc(waitTxt||'연결 중…')}</p><div class=bt><button data-a=leave>나가기</button></div>`);
    }
    else if(scr==='room'){
      const host=n.role==='host';
      if(host) h.push(`<p>방 코드</p><div class=cd data-i18n-skip>${esc(n.code)}</div><div class=bt><button data-a=copy>코드 복사</button></div><p>코드를 친구에게 알려 주세요</p><p class=hs style="display:none"></p>`);
      else h.push(`<h2>온라인</h2><p>${esc(waitTxt||'방장이 시작하기를 기다리는 중')}</p>`);
      h.push('<p>참가자</p><ul class=rs></ul>');
      const dl=G.diff?G.diff.L:[],lv=c&&c.lv||'normal';
      if(host) h.push('<div class="bt df"><span>난이도</span>' + dl.filter(l=>l!=='hard'||G.story&&G.story.seen&&G.story.seen()===1).map(l=>`<button data-a=lv data-v=${l} class="${l===lv?'on':''}">${esc(G.diff.N[l])}</button>`).join('') + '</div>');
      else h.push(`<p class=dv>난이도 · <b>${esc(G.diff?G.diff.N[lv]||lv:lv)}</b></p>`);
      const s0=c&&c.st0||1,sm=c&&c.MAXS||1;// 시작할 이야기 (1.08: 스토리 1 · 2 — 스토리 1 을 마치면 함께 스토리 2 로)
      if(host) h.push('<div class="bt df"><span>시작할 이야기</span>' + Array.from({length:sm},(_,i)=>i + 1).filter(n=>!c||!c.ONS||c.ONS.includes(n)).map(n=>`<button data-a=st data-v=${n} class="${n===s0?'on':''}">${esc('스토리 ' + n)}</button>`).join('') + '</div>');
      else h.push(`<p class=dv>시작할 이야기 · <b>${esc('스토리 ' + s0)}</b></p>`);
      h.push('<div class=bt>' + (host?'<button class=p data-a=start>시작</button>':'') + '<button data-a=leave>나가기</button></div>');
      h.push(`<p class=er>${esc(note)}</p>`);
    }
    ui.nl.innerHTML=h.join('') + foot();rkey='';
    ui.nl.querySelectorAll('button').forEach(b=>{b.tabIndex=-1;b.onclick=()=>act(b.dataset.a,b);});
    const inp=ui.nl.querySelector('input');
    if(inp){inp.oninput=()=>{const v=inp.value.toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,6);v!==inp.value&&(inp.value=v);};setTimeout(()=>{scr==='join'&&inp.focus();},30);}
    roster();hsUp();reSel(k0);
  }
  function hsUp(){// 2.12.4: 방장 신호 길이 끊겨 다시 잇는 중이면 방 화면에 한 줄 (진단 조각은 번역 안 함)
    const p=ui.nl&&ui.nl.querySelector('.hs');if(!p) return;
    const n=N(),z=n.health?n.health():null,t=z&&HS[z.k]?`${esc(HS[z.k])} <span data-i18n-skip>${esc(z.s)}</span>`:'';
    if(p._h!==t){p._h=t;p.innerHTML=t;p.style.display=t?'':'none';}
  }
  function roster(){
    const u=ui.nl.querySelector('.rs');if(!u) return;
    const n=N(),c=C(),R=n.room.roster||[],host=n.role==='host',kc=c&&c.kc||{},RP=c&&c.D.RP;
    const k=JSON.stringify([R,kc,host,[...(RP?RP.values():[])].map(r=>r.pid + ':' + !!r.away)]);if(k===rkey) return;rkey=k;const k0=conf?'':selKey();
    u.innerHTML=R.map(r=>{
      const me=r.pid===n.pid,aw=RP&&RP.get(r.pid)&&RP.get(r.pid).away,s=r.st==='conn'?'연결 중…':r.st==='lost'?'연결 끊김':aw?'자리 비움':'';
      return `<li><b>${esc(r.cs)}</b>${r.pid===0?'<em>방장</em>':''}${me?'<em>나</em>':''}${r.rl?'<em class=rl>우회</em>':''}${s?`<s>${esc(s)}</s>`:''}${r.pid&&r.rtt?`<s data-i18n-skip>${r.rtt|0} ms</s>`:''}${kc[r.pid]?`<s>${esc('사살 ' + kc[r.pid])}</s>`:''}${host&&r.pid?`<button data-a=kick data-p=${r.pid}>내보내기</button>`:''}</li>`;
    }).join('');
    u.querySelectorAll('button').forEach(b=>{b.tabIndex=-1;b.onclick=()=>act('kick',b);});
    const st=ui.nl.querySelector('[data-a=start]');st&&(st.disabled=R.filter(r=>r.st==='ok').length<2&&!G.params.has('step'));
    conf||reSel(k0);
  }
  function show(s){s!==scr&&(sel=0);scr=s;ui.nl.classList.toggle('on',!!s);if(s){const o=ov();o&&(o.style.display='none');document.pointerLockElement&&document.exitPointerLock();draw();}}

  /* ── 버튼 ── */
  function act(a,b){
    G.sfx&&G.sfx.play&&G.sfx.play('click');
    const n=N();
    if(a==='create'){note=note2=note3='';waitTxt='연결 중…';show('busy');n.create().then(()=>{waitTxt='';show('room');},e=>{if(scr!=='busy') return;fail(e);});return;}
    if(a==='join'){note=note2=note3='';show('join');return;}
    if(a==='rejoin'){go(rjOK);return;}
    if(a==='go'){const i=ui.nl.querySelector('input');go(i?i.value:'');return;}
    if(a==='back'){back();return;}
    if(a==='leave'){if(n.state==='off'){show('menu');return;}n.role==='host'&&scr==='room'&&(n.room.roster||[]).length>1?confirm(true,()=>n.leave('leave')):n.leave('leave');return;}
    if(a==='copy'){copy(n.code);return;}
    if(a==='lv'){C()&&C().setLv(b.dataset.v);draw();return;}
    if(a==='st'){C()&&C().setSt(+b.dataset.v);draw();return;}
    if(a==='start'){if(b.disabled) return;C()&&C().start();return;}
    if(a==='kick'){n.kick(+b.dataset.p);return;}
  }
  function go(code){
    try {G.sfx&&G.sfx.init&&G.sfx.init();} catch (e){}// 손님의 소리는 이 누름으로 켬 (시작 신호는 나중에 옴)
    note=note2=note3='';waitTxt='연결 중…';show('busy');
    N().join(code).then(()=>{waitTxt='';show('room');},e=>{if(scr!=='busy'&&scr!=='join') return;fail(e);});
  }
  function fail(e){
    const w=e&&e.why;
    if(w==='leave'||w==='re') return;
    const T={nf:'방을 찾을 수 없습니다',code:'방을 찾을 수 없습니다',full:'방이 가득 찼습니다 (최대 10명)',kicked:'내보내졌습니다',kick:'내보내졌습니다',declined:'방장이 참가를 거절했습니다',nodev:'이 기기에서는 온라인을 쓸 수 없습니다',ver:'버전이 달라 참가할 수 없습니다',closed:'방장이 방을 닫았습니다',
      sig:'신호 서버에 닿지 않습니다',noans:'방장 게임이 응답하지 않습니다',both:'직접 연결과 우회 연결 모두 실패했습니다',norly:'방장 게임이 우회 연결에 답하지 않습니다',noadmit:'방장이 들여보내 주지 않았습니다',herr:'방장 게임에서 연결을 만들지 못했습니다'};// sig · noans · both · norly · noadmit · herr (2.12.4): mod_net 이 알려 준 막힌 곳
    const T2={sig:'학교 · 회사 인터넷이 막았을 수 있습니다 · 다른 인터넷(휴대폰 핫스팟 등)으로 해 보세요',noans:'방장이 게임을 켜 두었는지 확인한 뒤 다시 참가하세요',both:'잠시 뒤 다시 하거나, 한 사람이 다른 인터넷(휴대폰 핫스팟 등)으로 바꿔 보세요',norly:'방장 게임도 최신 버전인지 확인한 뒤 다시 참가하세요',noadmit:'방장에게 들어오게 해 달라고 한 뒤 다시 참가하세요',herr:'방장이 게임을 다시 켠 뒤 다시 참가하세요'};
    note=T[w]||'연결하지 못했습니다';
    note2=w==='ver'?`방장 ${e.hv||'?'} · 내 게임 ${e.v||N().ver()} · 둘 다 최신 버전으로 업데이트한 뒤 다시 참가하세요`:T2[w]||(T[w]?'':'네트워크가 막혀 있거나 신호 서버에 닿지 않습니다');
    note3=e&&e.dg&&(T2[w]||w==='nf'||!T[w])?e.dg:'';// 진단 줄 (화면을 찍어 보낼 수 있게 · 영어로 바꾸지 않음)
    show(w==='nf'||w==='code'?'join':'menu');
  }
  function copy(s){
    const ok=()=>toast('복사했습니다');
    const old=()=>{try {const t=G.el('textarea',{value:s},document.body);t.select();document.execCommand('copy');t.remove();ok();} catch (e){}};
    try {navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(s).then(ok,old):old();} catch (e){old();}
  }

  /* ── 알림 (게임 중에도) ── */
  function toast(s,btns,ms){
    const d=G.el('div',{},ui.t);
    const sp=G.el('span',{textContent:s},d);
    for(const x of btns||[]){const b=G.el('button',{textContent:x.t},d);b.onclick=()=>{d.remove();try {x.f();} catch (e){G.err('[lobby] ' + e);}};}
    const keep=!!(btns&&btns.length);keep&&(d.dataset.k=1);// 버튼 있는 알림 (참가 요청): 답할 때까지
    for(const x of [...ui.t.children]) if(ui.t.children.length>4&&!x.dataset.k&&x!==d) x.remove();
    keep||setTimeout(()=>d.remove(),ms||4000);
    return d;
  }
  function confirm(isHost,yes){
    document.pointerLockElement&&document.exitPointerLock();
    ui.c.innerHTML=`<b>${esc(isHost?'방을 닫을까요? 모두 처음 화면으로 돌아갑니다':'방을 나갈까요?')}</b><div class=bt><button class=p data-a=y>나가기</button><button data-a=n>돌아가기</button></div>`;
    const [y,n]=ui.c.querySelectorAll('button');
    y.onclick=()=>{unconf();try {yes();} catch (e){G.err('[lobby] ' + e);}};
    n.onclick=()=>unconf();
    y.tabIndex=n.tabIndex=-1;conf={s:conf?conf.s:sel};sel=1;ui.c.classList.add('on');hi();
  }

  function unconf(){if(!conf) return;const s=conf.s;conf=null;ui.c.classList.remove('on');sel=s;scr&&hi();}// 확인 창 닫기 → 방 화면의 원래 버튼

  /* ── mod_coop 이 부름 ── */
  function game(){waitTxt='';note='';show('');}
  function room(nt){waitTxt='';note='';show('room');nt&&toast(nt,null,6000);}
  function waitJoin(s2){waitTxt=s2?'곧 합류합니다':'다음 전투에서 합류합니다';if(scr==='room'||scr==='busy') show('room');}// s2 = 스토리 2 (전투 없음 — 방장이 다시 하면 바로)
  function closed(why,was,wasPlay){
    ui.h.classList.remove('on');unconf();lostAt=0;waitTxt='';lateClear();
    if(why==='fail'||why==='re') return;// 참가 실패 (join 의 거절이 알림)
    if(why==='leave'&&wasPlay){show('');return;}// 스스로 나감 (게임 중) → 처음 화면 (mod_coop 이 이미 돌려 보냄)
    note=why==='close'?'방장이 방을 닫았습니다':why==='kick'?'내보내졌습니다':why==='lost'?'방장과 연결이 끊겼습니다':'';note2=note3='';
    if(scr||wasPlay||note) show('menu');
  }
  const LT=new Map();// 참가 요청 알림 (임시 값 → 알림)
  function lateClear(){for(const d of LT.values()) d.remove();LT.clear();}
  function lateSync(){if(!LT.size) return;const L=new Set((N().late?N().late():[]).map(q=>q.tok));for(const [k,d] of LT) if(!L.has(k)){d.remove();LT.delete(k);}}// 요청이 사라짐 (손님이 나감 · 방으로 돌아와 들여보냄)
  function refresh(){scr==='room'&&draw();}
  function back(){
    if(conf){unconf();return true;}
    if(!scr) return false;
    if(scr==='join'){note=note2=note3='';show('menu');return true;}
    if(scr==='menu'){show('');const o=ov();o&&(o.style.display='grid');return true;}
    if(scr==='busy'){N().state!=='off'?N().leave('leave'):show('menu');scr==='busy'&&show('menu');return true;}
    if(scr==='room'){N().role==='host'&&(N().room.roster||[]).length>1?confirm(true,()=>N().leave('leave')):N().leave('leave');return true;}
    return false;
  }
  function open(){
    if(!NETOK()) return false;
    note=note2=note3='';const n=N();show(n.state==='room'?'room':n.state==='off'?'menu':'busy');return true;
  }

  /* ── 키보드 ── */
  const items=()=>{const r=conf?ui.c:ui.nl;return [...r.querySelectorAll('button,input')].filter(e=>e.offsetParent);};// 누를 수 없는(disabled) 버튼도 자리를 지킴 — Enter 는 아무 일 없음
  function hi(){const L=items(),c=L[sel];(conf?ui.c:ui.nl).querySelectorAll('.f').forEach(e=>e!==c&&e.classList.remove('f'));c&&c.classList.add('f');}
  addEventListener('keydown',e=>{
    if(!conf&&!scr) return;
    const c=e.code,t=e.target,inp=t&&t.tagName==='INPUT';
    if(c==='Enter'||c==='NumpadEnter'){e.preventDefault();e.stopImmediatePropagation();if(e.repeat) return;if(inp&&!conf) return act('go');const b=items()[sel];b&&b.tagName==='BUTTON'?b.click():b&&b.focus();return;}
    if(c==='Escape'||c==='Backspace'&&!inp){e.preventDefault();e.stopImmediatePropagation();e.repeat||back();return;}
    if(/^Arrow(Up|Down|Left|Right)$/.test(c)&&!(inp&&/Left|Right/.test(c))){e.preventDefault();e.stopImmediatePropagation();const L=items();if(L.length){sel=(sel + (/Down|Right/.test(c)?1:L.length - 1)) % L.length;L[sel].tagName==='INPUT'?L[sel].focus():t&&t.blur&&inp&&t.blur();hi();}return;}
    if(!inp) e.stopImmediatePropagation();// 열려 있는 동안 게임 키는 받지 않음 (입력 칸 글자는 그대로)
  },true);

  /* ── 게임 중: 참가자 표 · 방장 일시정지 / 끊김 ── */
  function tick(){
    const c=C(),n=N();if(!c) return;
    const play=c.on&&c.play;
    if(play){
      const R=n.room.roster||[],RP=c.D.RP,k=R.map(r=>r.pid + r.st + (RP.get(r.pid)&&RP.get(r.pid).away?'a':'') + (c.kc[r.pid]||0)).join('|');
      if(k!==pk){pk=k;ui.p.innerHTML=R.map(r=>{const aw=r.st==='ok'&&(r.pid===n.pid?c.away:RP.get(r.pid)&&RP.get(r.pid).away);return `<div><i class="${r.st==='lost'?'l':aw||r.st==='conn'?'a':''}"></i>${esc(r.cs)}</div>`;}).join('');}
      ui.p.style.display='flex';
    }else if(ui.p.style.display!=='none'){ui.p.style.display='none';pk='';}
    scr==='room'&&roster();lateSync();
    const g=c.on&&!c.host,lost=g&&c.hostLost,hp=g&&play&&c.hostPaused&&!(G.desktop&&G.desktop.menu);// 내 메뉴가 열려 있으면 숨김 (메뉴로 나갈 수 있게)
    if(lost){if(!lostAt) lostAt=performance.now();const s=n.lostLeft?n.lostLeft():Math.max(0,30 - (performance.now() - lostAt)/1000|0);// mod_net 이 끊는 때까지 남은 초
      const t=`<b>방장과 연결이 끊겼습니다</b><small>${esc(`다시 연결하는 중… ${s}초`)}</small><div class=bt><button>나가기</button></div>`;
      if(ui.h.dataset.k!=='l'){ui.h.dataset.k='l';ui.h.classList.remove('p');ui.h.innerHTML=t;ui.h.querySelector('button').onclick=()=>n.leave('leave');}
      else ui.h.querySelector('small').textContent=`다시 연결하는 중… ${s}초`;
      ui.h.classList.add('on');if(s<=0&&performance.now() - lostAt>35000) n.leave('lost');}// 보통은 mod_net 이 먼저 끊음
    else if(hp){lostAt=0;if(ui.h.dataset.k!=='p'){ui.h.dataset.k='p';ui.h.innerHTML='<b>방장이 일시정지했습니다</b><small>방장을 기다리는 중</small>';}ui.h.classList.add('on','p');}
    else{lostAt=0;ui.h.classList.remove('on','p');ui.h.dataset.k='';}
  }

  G.lobby={open,back,game,room,closed,toast,confirm,waitJoin,refresh,get on(){return !!scr;},get scr(){return scr;},get modal(){return !!(conf||scr);}};
  G.register('lobby',{
    init(){
      G.css(`#nl{position:absolute;inset:0;z-index:12;display:none;align-content:safe center;justify-items:start;padding:max(12px,var(--st,0px)) 7vw max(12px,var(--sb,0px));box-sizing:border-box;overflow-y:auto;background:radial-gradient(min(520px,50vw) min(420px,62vh) at 100% 0,#000a,#0009 35%,#0006 58%,#0003 80%,#0000),linear-gradient(90deg,#000e,#0009 50%,#0003 85%);pointer-events:auto;color:#dfe8f2;font-family:system-ui,'Malgun Gothic',sans-serif}
#nl.on{display:grid}#nl h2{margin:0 0 .25em;font:800 min(5vw,8.5vh)/1 system-ui;letter-spacing:.05em;color:#fff}
#nl p{margin:.25em 0;color:#9fb1c4;font-size:clamp(13px,1.3vw,17px);letter-spacing:.04em}#nl p.er{color:#ffb4a0;min-height:1.2em;margin-top:.6em}#nl p.er2{color:#cbd6e2;font-size:clamp(12px,1.1vw,15px)}#nl p.dv b{color:#fff}#nl p.dg{font:12px ui-monospace,Menlo,monospace;color:#8fa3b8;letter-spacing:.04em;margin-top:.5em}#nl p.hs{color:#ffc27a}#nl p.hs span{font:12px ui-monospace,Menlo,monospace;color:#c9a27a;letter-spacing:.04em;margin-left:.3em}
#nl .bt{display:flex;flex-wrap:wrap;align-items:center;gap:.6em;margin:.8em 0 .3em}#nl .df span{color:#9fb1c4;margin-right:.3em;font-size:clamp(13px,1.3vw,17px)}
#nl button,#nlc button,#nlh button,#nlt button{min-height:44px;box-sizing:border-box;padding:.45em 1.4em;font:700 clamp(15px,1.5vw,20px) system-ui;letter-spacing:.1em;color:#fff;background:#0b1017b0;border:1px solid #fff7;border-radius:8px;cursor:pointer}
#nl button.p,#nlc button.p,#nl .df button.on{background:#fff;color:#111;border-color:#fff}#nl button:disabled{opacity:.35;cursor:default}
#nl .f,#nlc .f{outline:2px solid #fff;outline-offset:4px}
#nl .cd{font:800 clamp(40px,7vw,88px)/1.05 ui-monospace,Menlo,monospace;letter-spacing:.16em;color:#ffd27a}
#nl input{font:800 clamp(28px,4vw,48px) ui-monospace,Menlo,monospace;letter-spacing:.3em;width:7.6em;max-width:80vw;padding:.15em .35em;background:#000b;color:#fff;border:1px solid #fff8;border-radius:8px;text-transform:uppercase;-webkit-user-select:text;user-select:text;outline:0}
#nl ul{list-style:none;margin:.3em 0;padding:0;width:min(34em,86vw)}#nl li{display:flex;flex-wrap:wrap;align-items:center;gap:.6em;min-height:40px;padding:.2em 0;border-bottom:1px solid #fff2;font-size:clamp(14px,1.4vw,18px)}
#nl li b{min-width:5.6em;color:#fff}#nl li em{font-style:normal;font-size:.72em;padding:.1em .5em;border:1px solid #fff6;border-radius:4px;color:#ffd27a}#nl li em.rl{color:#9fd0ff;border-color:#9fd0ff88}#nl li s{text-decoration:none;color:#9fb1c4;font-size:.82em}
#nl li button{min-height:36px;padding:.15em .8em;font-size:13px;margin-left:auto;letter-spacing:.04em}
#nl .ft{position:fixed;right:2vw;bottom:2vh;font:11px ui-monospace,monospace;letter-spacing:.06em;color:#9fb1c4;opacity:.75}
#nlp{position:absolute;left:14px;top:10px;z-index:7;display:none;flex-direction:column;gap:2px;font:700 12px system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none}
html.touch #nlp{left:calc(66px + var(--sl,0px));top:calc(8px + var(--st,0px))}#nlp i{display:inline-block;width:8px;height:8px;border-radius:50%;background:#5d6;margin-right:.45em}#nlp i.a{background:#fb3}#nlp i.l{background:#f55}
#nlt{position:absolute;left:50%;top:14vh;transform:translateX(-50%);z-index:25;display:flex;flex-direction:column;align-items:center;gap:.4em;pointer-events:none;font-family:system-ui,sans-serif}
#nlt div{display:flex;align-items:center;gap:.7em;padding:.45em 1.1em;background:#0b1017e6;border:1px solid #fff5;border-radius:8px;color:#fff;font:600 clamp(13px,1.3vw,16px) system-ui;pointer-events:auto;white-space:nowrap}
#nlt button{min-height:38px;padding:.2em .9em;font-size:13px}#nlt button:first-of-type{background:#fff;color:#111}
#nlh,#nlc{position:absolute;inset:0;display:none;place-content:center;justify-items:center;text-align:center;background:radial-gradient(#0007,#000d);color:#fff;font-family:system-ui,sans-serif;pointer-events:auto}
#nlh{z-index:22}#nlh.p{pointer-events:none}#nlc{z-index:30}#nlh.on,#nlc.on{display:grid}#nlh b,#nlc b{font-size:clamp(22px,3vw,38px);letter-spacing:.08em;max-width:86vw}#nlh small{margin-top:.7em;color:#bbb;font-size:15px}#nlh .bt,#nlc .bt{display:flex;gap:.8em;margin-top:1.4em}`);
      ui.nl=G.el('div',{id:'nl'});ui.p=G.el('div',{id:'nlp'});ui.t=G.el('div',{id:'nlt'});ui.h=G.el('div',{id:'nlh'});ui.c=G.el('div',{id:'nlc'});
      ui.nl.addEventListener('mouseover',e=>{const b=e.target.closest&&e.target.closest('button'),i=b?items().indexOf(b):-1;if(i>=0&&i!==sel){sel=i;hi();}});
      ui.nl.addEventListener('mousedown',e=>{e.target.closest&&e.target.closest('button')&&e.preventDefault();});
      if(!NETOK()) return;
      const n=N();
      n.on('state',s=>{if(s==='room'&&(scr==='busy'||scr==='join')){waitTxt='';show('room');}});
      n.on('room',()=>{scr==='room'&&roster();});
      n.on('health',()=>{scr==='room'&&hsUp();});// 2.12.4 방장 신호 길 상태
      n.on('wait',()=>{waitTxt='이미 시작한 방입니다 · 방장이 들여보내 주면 들어갑니다';scr==='busy'&&draw();});
      n.on('admit',()=>{waitTxt='연결 중…';scr==='busy'&&draw();});
      n.on('late',q=>{LT.get(q.tok)&&LT.get(q.tok).remove();LT.set(q.tok,toast(q.cs + ' 참가 요청',[{t:'들어오게 하기',f:()=>{LT.delete(q.tok);n.admit(q.tok,true);}},{t:'거절하기',f:()=>{LT.delete(q.tok);n.admit(q.tok,false);}}]));});
      n.on('deny',q=>{q&&q.why==='ver'?toast('버전이 달라 참가할 수 없습니다'):q&&q.why==='full'&&toast('방이 가득 찼습니다 (최대 10명)');});
    },
    prepare(){if((hT=(hT||0) + 1)%12) return;try {tick();} catch (e){G.err('[lobby] ' + (e.stack||e));}}
  },'story');
}
