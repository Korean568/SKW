'use strict';
/* NET (1.07 · 온라인 = 친구와 함께) — 연결만 맡음 (게임 내용은 mod_coop): 신호(PeerJS 방식 WebSocket — 서로를 찾을 때만) · WebRTC 데이터 채널 둘
     ctl (id 0 · 믿을 수 있음 · 순서대로 · JSON 글자) · snap (id 1 · 순서 없음 · 다시 보내지 않음 · 바이너리 — 상태 사진 · 입력)
   방: 방장이 만든 코드 6자 (헷갈리는 0 O 1 I L 없음) · 방장 = 0번 · 최대 10명 · 호출 부호(알파 … 줄리엣)만 · 이름 · 채팅 없음 · 같은 편
   버전: G.VERSION(내부 번호) + 프로토콜 번호가 같아야 참가 (다르면 방장이 연결을 만들기 전에 신호로 거절 — 두 번호를 보여 줌)
   누르기 전에는 아무것도 하지 않음: 방 만들기 · 참가 전에는 WebSocket · RTCPeerConnection · 타이머를 만들지 않음 (state 'off')
   신호 서버는 바꿀 수 있음 (G.net.sigs — 지금은 공개 PeerJS 서버 0.peerjs.com). 연결이 된 뒤에는 신호 서버가 없어도 게임은 계속됨 (늦게 들어오는 사람만 못 들어옴)
   시험용 주소 (localhost · 127.0.0.1 에서만 — 앱 · 웹판은 무시): ?netsig=ws://127.0.0.1:PORT/peerjs · ?netice=none · ?netver=X · ?netmax=N
   G.net = {PROTO, MAX, ok(), state, role, code, pid, cs(pid), ver(), create(), join(code), leave(why), kick(pid), admit(tok,yes), setRoom(st),
     send(pid,msg) · bcast(msg,except) · on(t,fn) · off(t,fn) · sendB(pid,buf) · onSnap(fn) · setSnapper(fn) · setInputer(fn) · now() · peers() · room · last() · sigs · D}
   이벤트 (on): 'room' 참가자 바뀜 · 'state' · 'late' 시작한 방에 참가 요청 · 'deny' 거절 · 'closed' 방이 끝남(why) · 'hostlost' / 'hostback' · 'join' · 'leave' · 그 밖 = ctl 메시지 t */
{
  const PROTO=6,AL='23456789ABCDEFGHJKMNPQRSTUVWXYZ',CS=['알파','브라보','찰리','델타','에코','폭스트롯','골프','호텔','인디아','줄리엣'];// 1.12 = 6 (수갑 'cf' · 보이기만 'u' · 사진 깃발 16 · 'none' 손 · 폭발 피해 곡선 z)
  const loc=/^(127\.0\.0\.1|localhost)$/.test(location.hostname),tp=k=>loc?G.params.get(k):null;
  const MAX=Math.max(2,Math.min(10,+tp('netmax')||10));
  const SIG=()=>tp('netsig')||'wss://0.peerjs.com:443/peerjs';
  const ICE=()=>tp('netice')==='none'?[]:[{urls:'stun:stun.l.google.com:19302'},{urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'}];
  const SKEY='skw-net',now=()=>performance.now(),LQ=30000;// LQ: 아무것도 오지 않으면 끊긴 것으로 보는 시간 (방장 · 손님 같음)
  const rnd=(n,a=AL)=>{const b=new Uint8Array(n);crypto.getRandomValues(b);let s='';for(const x of b) s+=a[x % a.length];return s;};
  const D={tx:0,rx:0,txB:0,rxB:0,maxMsg:0,maxB:0,deny:[],errs:[],pc:0,ws:0};
  const L=Object.create(null);// 이벤트 듣는 함수들 (constructor 같은 이름이 끼지 않게)
  const emit=(t,a,b)=>{for(const f of (L[t]||[]).slice()) try {f(a,b);} catch (e){G.err('[net] ' + t + ' ' + (e.stack||e));}};
  const err=m=>{D.errs.push(String(m).slice(0,200));D.errs.length>20&&D.errs.shift();};
  const ss={get(){try {const o=JSON.parse(sessionStorage.getItem(SKEY)||'null');return o&&o.v===1?o:null;} catch (e){return null;}},
    set(o){try {sessionStorage.setItem(SKEY,JSON.stringify(Object.assign({v:1,at:Date.now()},o)));} catch (e){}},
    del(){try {sessionStorage.removeItem(SKEY);} catch (e){}}};
  const tok0=()=>{const o=ss.get();return o&&o.tok||rnd(16,'abcdefghijkmnopqrstuvwxyz0123456789');};// 이 탭의 임시 값 (앱을 닫으면 지워짐 — 다시 참가 때 같은 자리)

  /* ── 신호: PeerJS 서버 규약 (WebSocket 만 — 안드로이드 앱은 http 요청을 막으므로 fetch 를 쓰지 않음) ── */
  function mkPeerJS(){
    let ws=null,id='',tk='',up=0,want=0,hb=0,rt=0,tries=0,onm=()=>{},ondown=()=>{};
    function dial(res,rej){
      let done=0;const fin=(f,x)=>{if(!done){done=1;clearTimeout(to);f&&f(x);}};
      try {ws=new WebSocket(SIG() + '?key=peerjs&id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(tk) + '&version=1.5.5');D.ws++;}
      catch (e){err('ws ' + e);rej&&rej({why:'net'});return;}
      const me=ws,to=setTimeout(()=>{fin(rej,{why:'net'});try {me.close();} catch (e){}},12000);
      const hbOn=()=>{clearInterval(hb);hb=setInterval(()=>{me.readyState===1&&me.send('{"type":"HEARTBEAT"}');},5000);};
      if(!res) me.onopen=()=>{up=1;tries=0;fin(null);hbOn();};// 다시 연결: PeerJS 서버는 같은 번호 · 임시 값이면 OPEN 없이 소켓만 바꿈
      me.onmessage=e=>{
        let m=null;try {m=JSON.parse(e.data);} catch (x){return;}
        if(!m||typeof m!=='object') return;
        if(m.type==='OPEN'){up=1;tries=0;fin(res);hbOn();return;}
        if(m.type==='ID-TAKEN'){fin(rej,{why:'taken'});return;}
        if(m.type==='INVALID-KEY'||m.type==='ERROR'){err('sig ' + JSON.stringify(m).slice(0,120));fin(rej,{why:'net'});return;}
        onm(m);
     };
      me.onclose=()=>{
        if(ws===me){ws=null;up=0;clearInterval(hb);hb=0;}
        if(!done){fin(rej,{why:'net'});return;}
        if(want&&!ws){ondown();clearTimeout(rt);rt=setTimeout(()=>{if(want&&!ws) dial(null,null);},1000*Math.min(15,2 ** Math.min(tries++,3)));}// 끊김 → 1 · 2 · 4 · 8초 · 그 뒤 15초마다 같은 번호로 다시
     };
    }
    return {
      open(i,t){id=i;tk=t;want=1;return new Promise((res,rej)=>dial(res,rej));},
      send(dst,type,payload){if(!ws||ws.readyState!==1) return false;ws.send(JSON.stringify({type,dst,payload}));return true;},
      onmsg(f){onm=f;},ondown(f){ondown=f;},
      close(){want=0;clearInterval(hb);clearTimeout(rt);hb=0;const w=ws;ws=null;up=0;if(w) try {w.close();} catch (e){}},
      get ok(){return !!up;}
    };
  }
  const sigs={peerjs:mkPeerJS};

  /* ── 상태 ── */
  let st='off',role=null,code='',pid=-1,sig=null,timer=0,tok='',hv='',kind='peerjs';
  const R={st:'lobby',roster:[]};// 방 (참가자 · 'lobby' | 'play')
  const P=new Map();// 방장: pid → 손님 {pid,cs,tok,pc,ctl,snap,st,last,rtt,src,cid,cq,open}  · 손님: 0 → 방장
  const toks=new Map(),kicked=new Set(),late=new Map(),admitted=new Set();// 방장: 임시 값 → pid (다시 참가) · 내보낸 사람 · 참가 요청 · 들여보낼 사람
  let gen=0;// 판 번호: reset 마다 +1 (await 뒤에 바뀌었으면 그만)
  let snapper=null,inputer=null,onB=[],hostT=0,lostT=0,pg=0,png=[],off=0,rtt0=0,quick=0,wjoin=null,gpc=null,cand=new Map();
  const set=s=>{if(st!==s){st=s;emit('state',s);}};
  const RES=new Set(['room','state','late','deny','closed','hostlost','hostback','join','leave','lost','wait','admit','sigdown']);// 내부 이벤트 — 상대가 보낸 ctl 로는 못 부름
  const ver=()=>tp('netver')||G.VERSION||'dev';
  const csOf=i=>CS[i]||String(i);
  const freeSlot=()=>{for(let i=1;i<MAX;i++) if(![...P.values()].some(p=>p.pid===i)) return i;return -1;};

  /* ── 데이터 채널 ── */
  function chans(pc,peer){
    const ctl=pc.createDataChannel('ctl',{negotiated:true,id:0,ordered:true}),snap=pc.createDataChannel('snap',{negotiated:true,id:1,ordered:false,maxRetransmits:0});
    snap.binaryType='arraybuffer';ctl.binaryType='arraybuffer';
    Object.assign(peer,{pc,ctl,snap});
    ctl.onmessage=e=>{
      peer.last=now();D.rx++;
      const s=typeof e.data==='string'?e.data:'';D.rxB+=s.length;
      let m=null;try {m=JSON.parse(s);} catch (x){return;}
      if(m&&typeof m.t==='string'&&!RES.has(m.t)&&!peer.dead) rx(m,peer);
   };
    snap.onmessage=e=>{peer.last=now();D.rxB+=e.data.byteLength||0;for(const f of onB) try {f(e.data,peer.pid);} catch (x){G.err('[net] snap ' + (x.stack||x));}};
    ctl.onopen=()=>{peer.open=1;role==='guest'&&tx(peer,{t:'hello',v:ver(),p:PROTO,tok,lang:G.lang||'ko'});};
    ctl.onclose=()=>{peer.open=0;gone(peer,'close');};
    pc.onconnectionstatechange=()=>{const c=pc.connectionState;if(c==='failed'||c==='closed') gone(peer,c);};
  }
  function tx(peer,m){
    if(!peer||!peer.ctl||peer.ctl.readyState!=='open') return false;
    const s=JSON.stringify(m);D.tx++;D.txB+=s.length;D.maxMsg=Math.max(D.maxMsg,s.length);
    try {peer.ctl.send(s);return true;} catch (e){err('send ' + e);return false;}
  }
  function txB(peer,b){
    if(!peer||!peer.snap||peer.snap.readyState!=='open'||!b) return false;
    if(peer.snap.bufferedAmount>65536) return false;// 밀림: 이번 사진은 건너뜀
    D.txB+=b.byteLength;D.maxB=Math.max(D.maxB,b.byteLength);
    try {peer.snap.send(b);return true;} catch (e){err('sendB ' + e);return false;}
  }
  const sdp=d=>d&&(d.toJSON?d.toJSON():{type:d.type,sdp:d.sdp});
  const cj=c=>c&&(c.toJSON?c.toJSON():{candidate:c.candidate,sdpMid:c.sdpMid,sdpMLineIndex:c.sdpMLineIndex});
  async function addC(pc,c){try {await pc.addIceCandidate(c);} catch (e){err('cand ' + e);}}
  function close1(peer){try {peer.ctl&&peer.ctl.close();} catch (e){}try {peer.snap&&peer.snap.close();} catch (e){}try {peer.pc&&peer.pc.close();} catch (e){}peer.open=0;}

  /* ── 방장 ── */
  async function create(){
    if(st!=='off') leave('re');
    if(!ok()) throw {why:'nodev'};
    role='host';pid=0;tok=tok0();set('sig');Object.assign(D,{tx:0,rx:0,txB:0,rxB:0,maxMsg:0,maxB:0,pc:0,ws:0});R.st='lobby';P.clear();toks.clear();kicked.clear();late.clear();admitted.clear();
    sig=sigs[kind]();sig.onmsg(hostSig);
    let e0=null;const my=gen;
    for(let i=0;i<5;i++){
      code=rnd(6);const s0=sig;
      try {await s0.open('skw2-' + code,tok);e0=null;} catch (e){e0=e;s0.close();}
      if(my!==gen){s0.close();throw {why:'re'};}// 기다리는 사이에 나감 · 다른 방
      if(!e0||e0.why!=='taken') break;
      sig=sigs[kind]();sig.onmsg(hostSig);// 이미 쓰는 코드 → 다른 코드로 (5번까지)
    }
    if(e0){const [o,os]=reset();os&&os.close();set('off');throw e0;}
    sig.ondown(()=>emit('sigdown'));
    set('room');pump(1);ss.set({role:'host',code,tok});roster();
    return code;
  }
  function hostSig(m){
    const p=m.payload||{},src=m.src;
    if(m.type==='OFFER') return offer(m).catch(e=>{err('offer ' + (e&&e.message||e));});
    if(m.type==='CANDIDATE'){
      const peer=[...P.values()].find(q=>q.src===src&&q.cid===p.connectionId);
      if(peer&&peer.rd) addC(peer.pc,p.candidate);else {cand.size>200&&cand.clear();const k=src + '|' + p.connectionId,q=cand.get(k)||[];q.length<60&&q.push(p.candidate);cand.set(k,q);}// 연결을 만들기 전 · 원격 설명 전: 모아 둠
      return;
   }
    if(m.type==='LEAVE'){for(const peer of P.values()) if(peer.src===src&&!peer.open) gone(peer,'leave');late.delete([...late.keys()].find(k=>late.get(k).src===src));}
  }
  async function offer(m){
    const p=m.payload||{},h=p.hello||{},src=m.src,cid=String(p.connectionId||'');
    const no=(why,x)=>{D.deny.push(why);cand.delete(src + '|' + cid);sig.send(src,'ANSWER',Object.assign({connectionId:cid,deny:why,hv:ver(),hp:PROTO},x));emit('deny',{why,v:h.v});};
    if(h.v!==ver()||h.p!==PROTO) return no('ver');
    const tk=String(h.tok||'');if(!tk||kicked.has(tk)) return no('kicked');
    let id=toks.get(tk);if(id!=null&&P.has(id)&&P.get(id).tok!==tk) id=null;
    const re=id!=null;// 같은 탭이 다시 참가 (자리 그대로 · 시작한 방이어도 바로 — 예전 연결은 닫음)
    if(re&&P.has(id)) gone(P.get(id),'replace');
    if(!re&&P.size + 1>=MAX) return no('full');
    if(R.st!=='lobby'&&!re&&!admitted.has(tk)){
      if(!late.has(tk)){late.set(tk,{src,cid,cs:csOf(freeSlot())});emit('late',{tok:tk,cs:late.get(tk).cs});}
      else late.get(tk).src=src,late.get(tk).cid=cid;
      return no('started');
   }
    admitted.delete(tk);late.delete(tk);
    if(id==null){id=freeSlot();if(id<0) return no('full');}
    toks.set(tk,id);
    const pc=new RTCPeerConnection({iceServers:ICE()});D.pc++;
    const peer={pid:id,cs:csOf(id),tok:tk,src,cid,st:'conn',last:now(),rtt:0,open:0,rd:0,at:now(),lang:h.lang};
    P.set(id,peer);chans(pc,peer);
    pc.onicecandidate=e=>{e.candidate&&sig&&sig.send(src,'CANDIDATE',{candidate:cj(e.candidate),connectionId:cid});};
    const my=gen;await pc.setRemoteDescription(p.sdp);if(my!==gen||peer.dead) return;peer.rd=1;
    const k=src + '|' + cid;for(const c of cand.get(k)||[]) addC(pc,c);cand.delete(k);
    const a=await pc.createAnswer();await pc.setLocalDescription(a);
    if(my!==gen||peer.dead||!sig) return;
    sig.send(src,'ANSWER',{sdp:sdp(pc.localDescription),connectionId:cid,slot:id});
    roster();
  }
  function admit(tk,yes){// 시작한 방의 참가 요청: 들어오게 하기 (손님이 OFFER 를 다시 보냄) · 거절
    const q=late.get(tk);if(!q||role!=='host') return false;
    late.delete(tk);
    if(yes){admitted.add(tk);sig&&sig.send(q.src,'ANSWER',{connectionId:q.cid,admit:1});}
    else sig&&sig.send(q.src,'ANSWER',{connectionId:q.cid,deny:'declined'});
    return true;
  }
  function kick(id){
    const peer=P.get(id);if(role!=='host'||!peer) return false;
    kicked.add(peer.tok);toks.delete(peer.tok);tx(peer,{t:'bye',why:'kick'});
    setTimeout(()=>gone(peer,'kick'),150);return true;
  }
  function setRoom(s){if(role!=='host') return;R.st=s==='play'?'play':'lobby';roster();ss.set({role:'host',code,tok});if(R.st==='lobby') for(const tk of [...late.keys()]) admit(tk,true);}// 방으로 돌아옴: 기다리던 사람은 바로 들어옴
  function roster(){
    if(role!=='host') return;
    R.roster=[{pid:0,cs:csOf(0),st:'ok',rtt:0},...[...P.values()].sort((a,b)=>a.pid - b.pid).map(p=>({pid:p.pid,cs:p.cs,st:p.st,rtt:Math.round(p.rtt)}))];
    const m={t:'roster',st:R.st,roster:R.roster,max:MAX};
    for(const p of P.values()) p.st!=='conn'&&tx(p,m);
    emit('room',R);
  }
  function gone(peer,why){
    if(!peer||peer.dead) return;
    peer.dead=1;close1(peer);
    if(role==='host'){if(P.get(peer.pid)===peer){P.delete(peer.pid);emit('leave',peer.pid,why);roster();}return;}
    if(role==='guest'&&st!=='off'){// 방장과의 연결이 끊김
      if(st==='room') emit('hostlost',why);
      leave(why==='kick'?'kick':'lost',1);
    }
  }

  /* ── 손님 ── */
  function join(c){
    c=String(c||'').toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');// 헷갈리는 글자를 고쳐 봄 (0 · 1 은 코드에 없어 '찾을 수 없음')
    if(st!=='off') leave('re');
    if(!ok()) return Promise.reject({why:'nodev'});
    if(!/^[2-9A-HJKMNP-Z]{6}$/.test(c)) return Promise.reject({why:'code'});
    role='guest';code=c;tok=tok0();set('sig');Object.assign(D,{tx:0,rx:0,txB:0,rxB:0,maxMsg:0,maxB:0,pc:0,ws:0});
    return new Promise((res,rej)=>{
      wjoin={res,rej,t:setTimeout(()=>fail({why:'net'}),25000)};
      sig=sigs[kind]();sig.onmsg(guestSig);
      const my=gen,s0=sig;
      s0.open('skw2g-' + rnd(12),tok).then(()=>{if(my===gen&&sig===s0) offer2().catch(()=>my===gen&&fail({why:'net'}));else s0.close();},e=>{my===gen&&sig===s0?fail(e&&e.why==='taken'?{why:'net'}:e||{why:'net'}):s0.close();});
   });
  }
  function fail(e){const w=wjoin;wjoin=null;w&&clearTimeout(w.t);leave('fail',1);w&&w.rej(e);}
  async function offer2(){// 손님이 연결을 제안 (데이터 채널은 약속된 번호 0 · 1)
    if(gpc){gpc.dead=1;close1(gpc);}// 거절된 예전 제안 (들여보내 줌 → 새 연결)
    const pc=new RTCPeerConnection({iceServers:ICE()}),cid='skw' + rnd(8,'abcdefghijkmnopqrstuvwxyz0123456789');D.pc++;
    const peer=gpc={pid:0,cs:csOf(0),src:'skw2-' + code,cid,st:'conn',last:now(),rtt:0,open:0,rd:0,cq:[]};
    P.clear();P.set(0,peer);chans(pc,peer);
    pc.onicecandidate=e=>{e.candidate&&sig&&sig.send(peer.src,'CANDIDATE',{candidate:cj(e.candidate),connectionId:cid});};
    const my=gen;const o=await pc.createOffer();await pc.setLocalDescription(o);
    if(my!==gen||peer.dead) return;
    sig&&sig.send(peer.src,'OFFER',{sdp:sdp(pc.localDescription),type:'data',connectionId:cid,hello:{v:ver(),p:PROTO,tok,lang:G.lang||'ko'}});
  }
  function guestSig(m){
    const p=m.payload||{},peer=gpc;
    if(m.type==='EXPIRE'){if(!R.wait) fail({why:'nf'});return;}// 방장 번호가 서버에 없음 = 방을 찾을 수 없음
    if(m.type==='LEAVE'){peer&&!peer.open&&fail({why:'nf'});return;}
    if(!peer||p.connectionId!==peer.cid) return;
    if(m.type==='ANSWER'){
      if(p.deny){
        if(p.deny==='started'){R.wait=1;emit('wait');if(wjoin){clearTimeout(wjoin.t);wjoin.t=setTimeout(()=>fail({why:'net'}),600000);}return;}// 시작한 방: 방장이 들여보내 줄 때까지 (10분)
        hv=p.hv;return fail({why:p.deny,hv:p.hv,v:ver()});
     }
      if(p.admit){R.wait=0;emit('admit');offer2().catch(e=>fail({why:'net'}));return;}
      if(p.sdp) peer.pc.setRemoteDescription(p.sdp).then(()=>{peer.rd=1;for(const c of peer.cq) addC(peer.pc,c);peer.cq=[];},e=>{err('ans ' + e);fail({why:'net'});});
      return;
   }
    if(m.type==='CANDIDATE'){if(peer.rd) addC(peer.pc,p.candidate);else peer.cq.push(p.candidate);}
  }

  /* ── ctl 메시지 ── */
  function rx(m,peer){
    if(role==='host'){
      if(m.t==='hello'){
        peer.st='ok';peer.last=now();
        tx(peer,{t:'welcome',pid:peer.pid,cs:peer.cs,hv:ver(),room:{st:R.st,max:MAX}});
        roster();emit('join',peer.pid,m);return;
     }
      if(m.t==='png'){tx(peer,{t:'pong',a:m.a,b:now()});peer.rtt=+m.r||0;if(peer.st==='lost'){peer.st='ok';roster();}return;}
      if(m.t==='bye'){gone(peer,'leave');return;}
      emit(m.t,m,peer.pid);return;
   }
    // 손님
    if(m.t==='welcome'){
      pid=m.pid|0;hv=m.hv;R.st=m.room&&m.room.st||'lobby';R.wait=0;set('room');quick=5;hostT=now();
      if(sig){sig.close();sig=null;}// 연결이 됐으면 신호 서버는 필요 없음
      ss.set({role:'guest',code,tok,pid});pump(1);
      const w=wjoin;wjoin=null;if(w){clearTimeout(w.t);w.res(m);}
      emit('room',R);return;
   }
    if(m.t==='pong'){const c=now(),r=c - m.a;png.push([r,m.b - (m.a + c)/2]);png.length>16&&png.shift();let b=png[0];for(const q of png) if(q[0]<b[0]) b=q;off=b[1];rtt0=r;peer.rtt=r;return;}// 시계: 왕복이 가장 짧았던 표본의 차이 (최근 16개)
    if(m.t==='roster'){R.st=m.st;R.roster=m.roster||[];emit('room',R);return;}
    if(m.t==='bye'){const w=m.why==='kick'?'kick':'close';peer.dead=1;close1(peer);leave(w,1);return;}
    emit(m.t,m,0);
  }

  /* ── 펌프 (50ms · 화면 갱신과 따로 — 탭이 뒤에 있어도 느리게나마 돎) ── */
  function pump(on){
    if(!on){clearInterval(timer);timer=0;return;}
    if(timer) return;
    timer=setInterval(()=>{try {tick();} catch (e){G.err('[net] pump ' + (e.stack||e));}},50);
  }
  let pt=0,rt=0,pgT=0;
  function tick(){
    const t=now();pt++;
    if(role==='host'){
      for(const p of P.values()){
        if(p.st==='conn'){if(t - p.at>25000) gone(p,'timeout');continue;}
        const q=t - p.last;
        if(q>LQ){gone(p,'lost');continue;}
        if(q>4000&&p.st==='ok'){p.st='lost';roster();emit('lost',p.pid);}
        if(snapper&&p.open) {let bs=null;try {bs=snapper(p.pid);} catch (e){G.err('[net] snapper ' + (e.stack||e));}if(bs) for(const b of bs) txB(p,b);}
     }
      if(t - rt>2000){rt=t;let ch=0;for(const p of P.values()) if(p.st==='ok') ch=1;ch&&roster();}// ping 숫자 갱신 (2초)
      return;
   }
    if(role==='guest'&&st==='room'){
      const h=P.get(0);if(!h) return;
      if(inputer&&h.open){let b=null;try {b=inputer();} catch (e){G.err('[net] inputer ' + (e.stack||e));}b&&txB(h,b);}
      if(quick>0||t - pgT>=1000){pgT=t;quick>0&&quick--;tx(h,{t:'png',a:now(),r:Math.round(rtt0)});}// 1초마다 (뒤 탭은 펌프가 느려도)
      const q=t - h.last;
      if(q>4000&&!lostT){lostT=t;emit('hostlost','quiet');}
      else if(q<1000&&lostT){lostT=0;emit('hostback');}
      if(q>LQ) leave('lost');
   }
  }
  function reset(){// 연결 · 신호 · 타이머를 모두 닫음 (같은 자리에서 바로 새 방을 만들어도 됨)
    const old=[...P.values()],os=sig;
    gen++;pump(0);sig=null;P.clear();gpc=null;cand.clear();late.clear();admitted.clear();
    for(const p of old) p.dead=1;
    role=null;code='';pid=-1;R.st='lobby';R.roster=[];R.wait=0;png=[];off=0;rtt0=0;lostT=0;quick=0;
    return [old,os];
  }
  function leave(why='leave',quiet){
    if(!role&&st==='off') return;
    const was=role,w=wjoin,g=gpc;wjoin=null;
    if(!quiet) for(const p of P.values()) tx(p,{t:'bye',why:was==='host'?'close':'leave'});
    if(was==='guest'&&sig&&g&&!g.open) sig.send(g.src,'LEAVE',{});
    if(was==='host'&&sig) for(const q of late.values()) sig.send(q.src,'ANSWER',{connectionId:q.cid,deny:'closed'});// 기다리던 참가 요청에게 방이 닫혔다고
    const [old,os]=reset();
    setTimeout(()=>{for(const p of old) close1(p);os&&os.close();},quiet?0:80);// bye 가 나갈 틈
    const o=ss.get();why==='lost'&&was==='guest'?o&&ss.set({role:o.role,code:o.code,tok:o.tok,pid:o.pid}):ss.set({tok:o&&o.tok||tok});// 끊긴 손님만 '다시 참가' 기록을 남기고 시각 = 끊긴 때 (2분) · 일부러 나감 · 내보내짐 · 방이 닫힘 = 지움 (임시 값은 그대로)
    set('off');
    if(w){clearTimeout(w.t);w.rej({why:why==='kick'?'kicked':why});}
    emit('closed',why,was);
  }
  const ok=()=>typeof RTCPeerConnection==='function'&&typeof WebSocket==='function'&&!!(window.crypto&&crypto.getRandomValues);

  G.net={PROTO,MAX,CS,ok,ver,create,join,leave,kick,admit,setRoom,sigs,D,
    get state(){return st;},get role(){return role;},get code(){return code;},get pid(){return pid;},get room(){return R;},get hv(){return hv;},
    get sigOk(){return !!(sig&&sig.ok);},cs:csOf,last:()=>ss.get(),
    send(id,m){return tx(P.get(id),m);},
    bcast(m,ex){let n=0;for(const p of P.values()) if(p.pid!==ex&&p.st!=='conn'&&tx(p,m)) n++;return n;},
    sendB(id,b){return txB(P.get(id),b);},
    on(t,f){(L[t]||(L[t]=[])).push(f);return f;},off(t,f){const a=L[t];if(a){const i=a.indexOf(f);i>=0&&a.splice(i,1);}},
    onSnap(f){onB.push(f);},setSnapper(f){snapper=f;},setInputer(f){inputer=f;},
    now:()=>now() + (role==='guest'?off:0),lostLeft:()=>{const h=role==='guest'&&P.get(0);return h?Math.max(0,Math.ceil((LQ - (now() - h.last))/1000)):0;},rtt:id=>{const p=P.get(id);return p?p.rtt:0;},
    peers:()=>[...P.values()].map(p=>({pid:p.pid,cs:p.cs,st:p.st,rtt:p.rtt,open:p.open})),
    late:()=>[...late.entries()].map(([k,v])=>({tok:k,cs:v.cs}))};
  G.register('net',{init(){}},'story');
}
