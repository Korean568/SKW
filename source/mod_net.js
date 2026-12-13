'use strict';
/* NET (1.07 · 온라인 = 친구와 함께) — 연결만 맡음 (게임 내용은 mod_coop): 신호(PeerJS 방식 WebSocket — 서로를 찾을 때만) · WebRTC 데이터 채널 둘
     ctl (id 0 · 믿을 수 있음 · 순서대로 · JSON 글자) · snap (id 1 · 순서 없음 · 다시 보내지 않음 · 바이너리 — 상태 사진 · 입력)
   방: 방장이 만든 코드 6자 (헷갈리는 0 O 1 I L 없음) · 방장 = 0번 · 최대 10명 · 호출 부호(알파 … 줄리엣)만 · 이름 · 채팅 없음 · 같은 편
   버전: G.VERSION(내부 번호) + 프로토콜 번호가 같아야 참가 (다르면 방장이 연결을 만들기 전에 신호로 거절 — 두 번호를 보여 줌)
   누르기 전에는 아무것도 하지 않음: 방 만들기 · 참가 전에는 WebSocket · RTCPeerConnection · 타이머를 만들지 않음 (state 'off')
   신호 서버는 바꿀 수 있음 (G.net.sigs — 지금은 공개 PeerJS 서버 0.peerjs.com). 연결이 된 뒤에는 신호 서버가 없어도 게임은 계속됨 (늦게 들어오는 사람만 못 들어옴)
   우회 (2.12.3 · 서로 다른 집 인터넷에서 직접 연결이 안 열릴 때): 제안 뒤 7초 안에 데이터 채널이 안 열리거나 RTCPeerConnection 이 실패하면 손님이 '?' (1.5초마다) → 방장 '!' →
     그 손님 한 명만 신호 서버를 거쳐 감 (PeerJS 서버가 전해 주는 CANDIDATE 안 {rc: 연결 번호, r: 종류} — connectionId · candidate 가 없어 옛 게임은 그냥 버림 · PROTO 그대로).
     직접 연결은 '!' 를 보내는/받는 쪽이 그때 닫음 (손님은 '!' 전까지 살려 둠 — 그 사이 열리면 그대로 직접 · 옛 방장은 '!' 를 모름) → 직접 · 우회가 함께 전하는 일은 없음.
     ctl = 묶음 번호 · 받았다는 답 · 1초마다 다시 보냄 (믿을 수 있음 · 순서대로 · 상대가 4초 조용하면 가장 오래된 한 묶음만) · snap = base64 · 최대 15묶음/초 · 32 KB/초 (새 사진이 못 보낸 옛 사진을 덮음 · 상대가 조용하면 보내지 않음) · 한 통 ≤ 4 KB.
     닫기 'x' = 마지막 ctl 번호 + bye (빠진 묶음에 있던 내보냄 · 방 닫힘도 알게) · 페이지를 닫을 때도 보냄 (직접 연결이 닫히는 것과 같이 상대가 바로 앎).
     방장은 문(버전 · 내보냄 · 가득 참 · TKW 표)을 지나 이미 만든 손님(서버가 붙인 src + 연결 번호)만 받음 — 우회로 손님을 새로 만들지 않음. 우회 손님은 신호 소켓을 열어 둠 (끊기면 같은 번호로 다시 · 그동안은 조용한 방장)
   참가 실패 까닭: 'sig' 신호 서버에 못 닿음 · 'nf' 방 없음 · 'noans' 방장이 대답 없음 · 'both' 직접 · 우회 모두 실패 · 'norly' 방장이 우회를 모름 (옛 방장) · 'noadmit' 시작한 방에서 10분 동안 못 들어감
     (+ e.dg 진단 줄 'SIG✓ ANS✓ P2P✗ RLY✗ · host 2 · srflx 1 · relay 0')
   시험용 주소 (localhost · 127.0.0.1 에서만 — 앱 · 웹판은 무시): ?netsig=ws://127.0.0.1:PORT/peerjs · ?netice=none · ?netver=X · ?netmax=N · ?netp2p=0 (이 쪽 직접 연결은 절대 안 열림 → 우회) · ?netrelay=0 (우회 안 함)
   G.net = {PROTO, MAX, ok(), state, role, code, pid, cs(pid), ver(), create(), join(code), leave(why), kick(pid), admit(tok,yes), setRoom(st),
     send(pid,msg) · bcast(msg,except) · on(t,fn) · off(t,fn) · sendB(pid,buf) · onSnap(fn) · setSnapper(fn) · setInputer(fn) · now() · peers() · room · last() · sigs · D · diag() · dline() · mode}
   이벤트 (on): 'room' 참가자 바뀜 · 'state' · 'late' 시작한 방에 참가 요청 · 'deny' 거절 · 'closed' 방이 끝남(why) · 'hostlost' / 'hostback' · 'join' · 'leave' · 그 밖 = ctl 메시지 t */
{
  const PROTO=6,AL='23456789ABCDEFGHJKMNPQRSTUVWXYZ',CS=['알파','브라보','찰리','델타','에코','폭스트롯','골프','호텔','인디아','줄리엣'];// 1.12 = 6 (수갑 'cf' · 보이기만 'u' · 사진 깃발 16 · 'none' 손 · 폭발 피해 곡선 z)
  const loc=/^(127\.0\.0\.1|localhost)$/.test(location.hostname),tp=k=>loc?G.params.get(k):null;
  const MAX=Math.max(2,Math.min(10,+tp('netmax')||10));
  const SIG=()=>tp('netsig')||'wss://0.peerjs.com:443/peerjs';
  const P2P=tp('netp2p')!=='0',RLY=tp('netrelay')!=='0';// 시험: netp2p=0 → 이 쪽은 후보를 하나도 모으지 · 보내지 · 받지 않음 (직접 연결이 절대 안 열림) · netrelay=0 → 우회를 부탁하지도 받지도 않음
  const ICE=()=>tp('netice')==='none'?[]:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'},
    {urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478','turn:eu-0.turn.peerjs.com:3478?transport=tcp','turn:us-0.turn.peerjs.com:3478?transport=tcp'],username:'peerjs',credential:'peerjsp'}];// TCP 판 TURN: UDP 를 막는 집 · 학교
  const RTC=()=>P2P?{iceServers:ICE()}:{iceServers:[],iceTransportPolicy:'relay'};
  const SKEY='skw-net',now=()=>performance.now(),LQ=30000;// LQ: 아무것도 오지 않으면 끊긴 것으로 보는 시간 (방장 · 손님 같음)
  const RT=7000,JT=30000,CT=32000,RMIN=1000/15,RBPS=32768,RCH=3000,RRE=1000,RWIN=64,ROB=600;// RT 제안 뒤 직접 연결을 기다림 · JT 참가 전체 · CT 방장이 연결 중인 손님을 기다림 · 우회: 사진 묶음 간격 · 초당 바이트 · ctl 묶음 크기 · 다시 보냄 · 한 번에 다시 · 못 받은 묶음 한도
  const rnd=(n,a=AL)=>{const b=new Uint8Array(n);crypto.getRandomValues(b);let s='';for(const x of b) s+=a[x % a.length];return s;};
  const D={tx:0,rx:0,txB:0,rxB:0,maxMsg:0,maxB:0,deny:[],errs:[],pc:0,ws:0,wsMax:0,rtx:0,rrx:0,rS:0,rre:0,rgap:0};// ws·r…: 신호 소켓 가장 큰 통 · 우회로 보낸 통 · 받은 통 · 사진 묶음 · 다시 보낸 묶음 · 순서 어긋남
  const J0=()=>({sig:0,ans:0,p2p:0,rly:0,c:{host:0,srflx:0,relay:0,prflx:0}});let J=J0();// 진단: 1 됨 · -1 안 됨 · 0 아직/안 함 · c = 이 쪽이 모은 ICE 후보 종류 (참가 · 방 만들기 때마다 새로)
  const mk=v=>v>0?'✓':v<0?'✗':'–',dline=()=>`SIG${mk(J.sig)} ANS${mk(J.ans)} P2P${mk(J.p2p)} RLY${mk(J.rly)} · host ${J.c.host} · srflx ${J.c.srflx} · relay ${J.c.relay}`;
  const ctype=c=>{const t=c&&(c.type||(/ typ (\w+)/.exec(c.candidate||'')||[])[1]);return t&&t in J.c?t:null;};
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
        if(!done){fin(rej,{why:'net'});if(res) return;}// 첫 연결 실패는 부른 쪽이 처리 · 다시 연결이 실패하면 계속 다시 (예전에는 한 번 실패로 멈춤)
        if(want&&!ws){ondown();clearTimeout(rt);rt=setTimeout(()=>{if(want&&!ws) dial(null,null);},1000*Math.min(15,2 ** Math.min(tries++,3)));}// 끊김 → 1 · 2 · 4 · 8초 · 그 뒤 15초마다 같은 번호로 다시
     };
    }
    return {
      open(i,t){id=i;tk=t;want=1;return new Promise((res,rej)=>dial(res,rej));},
      send(dst,type,payload){if(!ws||ws.readyState!==1) return false;const s=JSON.stringify({type,dst,payload});s.length>D.wsMax&&(D.wsMax=s.length);ws.send(s);return true;},
      onmsg(f){onm=f;},ondown(f){ondown=f;},
      close(){want=0;clearInterval(hb);clearTimeout(rt);hb=0;const w=ws;ws=null;up=0;if(w) try {w.close();} catch (e){}},
      get ok(){return !!up&&!!ws&&ws.readyState===1;},get buf(){return ws?ws.bufferedAmount:0;}// buf: 아직 못 보낸 바이트 (우회 사진은 밀리면 건너뜀)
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

  /* ── 데이터 채널 (진짜 채널 · 우회 채널 같은 처리) ── */
  function bind(peer,ctl,snap){
    Object.assign(peer,{ctl,snap});
    ctl.onmessage=e=>{
      peer.last=now();D.rx++;
      const s=typeof e.data==='string'?e.data:'';D.rxB+=s.length;
      let m=null;try {m=JSON.parse(s);} catch (x){return;}
      if(m&&typeof m.t==='string'&&!RES.has(m.t)&&!peer.dead) rx(m,peer);
   };
    snap.onmessage=e=>{peer.last=now();D.rxB+=e.data.byteLength||0;for(const f of onB) try {f(e.data,peer.pid);} catch (x){G.err('[net] snap ' + (x.stack||x));}};
    ctl.onopen=()=>{peer.open=1;if(role==='guest'){peer.rl||(J.p2p=1);tx(peer,{t:'hello',v:ver(),p:PROTO,tok,lang:G.lang||'ko'});}};// RLY✓ 는 welcome 이 왔을 때
    ctl.onclose=()=>{peer.open=0;if(role==='guest'&&wjoin&&peer.rq&&!peer.rl&&RLY) return;gone(peer,'close');};// 우회를 부탁한 뒤 닫힌 직접 연결 = 방장이 우회로 바꿈 → '!' 를 기다림
  }
  function chans(pc,peer){
    const ctl=pc.createDataChannel('ctl',{negotiated:true,id:0,ordered:true}),snap=pc.createDataChannel('snap',{negotiated:true,id:1,ordered:false,maxRetransmits:0});
    snap.binaryType='arraybuffer';ctl.binaryType='arraybuffer';
    peer.pc=pc;bind(peer,ctl,snap);
    pc.onconnectionstatechange=()=>{const c=pc.connectionState;if(c==='failed'&&RLY&&(role==='guest'?!!wjoin&&(!peer.open||peer.rq):!peer.open&&peer.st==='conn')){peer.pf=1;return;}if(c==='failed'||c==='closed') gone(peer,c);};// 아직 안 열린 직접 연결이 실패: 끊지 않고 우회를 기다림 (손님은 바로 부탁 · 부탁한 뒤 실패 = 방장이 우회로 바꿈 → '!' 를 기다림)
  }

  /* ── 우회: 신호 서버를 거치는 가짜 채널 (readyState · send · bufferedAmount · onopen · onmessage · onclose — tx · txB · rx 는 그대로) ── */
  const TE=new TextEncoder(),u8=s=>TE.encode(s).length;
  const b64=b=>{const u=b instanceof ArrayBuffer?new Uint8Array(b):new Uint8Array(b.buffer,b.byteOffset,b.byteLength);let s='';for(let i=0;i<u.length;i+=4096) s+=String.fromCharCode.apply(null,u.subarray(i,i + 4096));return btoa(s);};
  const ub64=s=>{const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++) u[i]=t.charCodeAt(i);return u.buffer;};
  function rraw(peer,o){// 우회 한 통: 받은 ctl 번호(a)를 늘 붙임
    const s=peer.rs,R=peer.R;if(!s||!s.ok) return false;
    o.rc=peer.cid;if(R){o.a=R.is;R.ia=R.is;R.lt=now();}
    D.rtx++;return s.send(peer.src,'CANDIDATE',o);
  }
  const rsendC=(peer,f)=>{if(rraw(peer,{r:'c',s:f.s,d:f.d})) f.t=now();};
  function rctl(peer){// 같은 차례에 쌓인 ctl 을 묶음(≤ 3000 B)으로 · 번호를 붙여 받았다는 답이 올 때까지 둠
    const R=peer.R;R.cf=0;let d=[],n=0;// 끊는 중이어도 보냄 (나가기 · 내보내기의 bye 가 먼저 나가게 — 소켓은 80ms 뒤에 닫힘)
    const out=()=>{if(!d.length) return;const f={s:++R.os,d,t:0};R.ob.push(f);rsendC(peer,f);d=[];n=0;};
    for(const [m,k] of R.cq.splice(0)){if(n&&n + k>RCH) out();d.push(m);n+=k;}
    out();
    if(R.ob.length>ROB) gone(peer,'lost');// 너무 오래 전하지 못함 = 끊긴 것
  }
  function rbin(peer){// 사진 · 입력 묶음 보내기 (최대 15번/초 · 32 KB/초)
    const R=peer.R,q=R.bq;R.bt=0;R.bq=null;if(!q||peer.dead) return;
    let n=0;if(now()>=R.hold) for(const b of q.L){const s=b64(b);if(rraw(peer,{r:'b',d:s})) n+=s.length + 80;}
    if(n){R.ns++;D.rS++;}R.bn=now() + Math.max(RMIN,n/RBPS*1000);
  }
  function shim(peer,k){// k: 'c' ctl · 'b' snap
    const R=peer.R,ch={readyState:'open',binaryType:'arraybuffer',onopen:null,onmessage:null,onclose:null,
      get bufferedAmount(){const s=peer.rs;return s&&s.buf|0;},
      send(x){
        if(ch.readyState!=='open') throw new Error('closed');
        if(k==='c'){let m=null;try {m=JSON.parse(x);} catch (e){return;}m&&m.t==='bye'&&(R.by=m);R.cq.push([m,u8(x)]);if(!R.cf){R.cf=1;queueMicrotask(()=>rctl(peer));}return;}// by: 닫기 'x' 에 다시 실음
        const q=R.bq;q&&q.pt===pt?q.L.push(x):R.bq={pt,L:[x]};// 같은 펌프 차례 = 한 묶음 · 새 묶음이 아직 못 보낸 옛 묶음을 덮음
        if(!R.bt) R.bt=setTimeout(()=>rbin(peer),Math.max(0,R.bn - now()));
     },
      close(){if(ch.readyState==='closed') return;ch.readyState='closed';if(k==='c'){R.cq.length&&rctl(peer);rraw(peer,Object.assign({r:'x',s:R.os},R.by?{b:R.by}:{}));}}};// 쌓인 ctl 먼저 · s = 마지막 묶음 번호 (받는 쪽이 아직 못 받았으면 bye 를 먼저 처리)
    return ch;
  }
  function p2pOff(peer){// 직접 연결을 닫음 (손잡이부터 떼서 끊김 처리가 일어나지 않게)
    const pc=peer.pc;
    for(const c of [peer.ctl,peer.snap]) if(c){c.onopen=c.onclose=c.onmessage=null;try {c.close();} catch (e){}}
    if(pc){pc.onconnectionstatechange=pc.onicecandidate=null;try {pc.close();} catch (e){}}
    peer.pc=peer.ctl=peer.snap=null;peer.open=0;
  }
  function toRelay(peer){// 이 사람만 우회로 (직접 연결과 우회가 함께 전하는 일은 없음)
    p2pOff(peer);role==='guest'&&(J.p2p=-1);
    Object.assign(peer,{rl:1,rs:sig,R:{os:0,ob:[],is:0,ia:0,lt:0,cq:[],cf:0,bq:null,bn:0,bt:0,hold:0,ns:0}});
    const ctl=shim(peer,'c');bind(peer,ctl,shim(peer,'b'));
    setTimeout(()=>{if(!peer.dead&&peer.ctl===ctl&&ctl.onopen) ctl.onopen();},0);
  }
  function rin(peer,p){// 우회로 받은 한 통 (이미 우회인 사람)
    const R=peer.R,a=+p.a;if(!R) return;D.rrx++;peer.last=now();// 무엇이든 오면 살아 있음 (받았다는 답 'k' 도)
    if(a>0) while(R.ob.length&&R.ob[0].s<=a) R.ob.shift();
    if(p.r==='c'){const s=+p.s;if(s===R.is + 1&&Array.isArray(p.d)&&p.d.length<=400){R.is=s;for(const m of p.d) peer.ctl&&peer.ctl.onmessage&&peer.ctl.onmessage({data:JSON.stringify(m)});}else if(s>R.is + 1) D.rgap++;return;}// 빠진 묶음 뒤의 것은 버림 (보낸 쪽이 다시 보냄)
    if(p.r==='b'){if(typeof p.d!=='string'||p.d.length>8000) return;let b=null;try {b=ub64(p.d);} catch (e){return;}peer.snap&&peer.snap.onmessage&&peer.snap.onmessage({data:b});return;}
    if(p.r==='x'){const b=p.b;if(+p.s>R.is&&b&&b.t==='bye') peer.ctl&&peer.ctl.onmessage&&peer.ctl.onmessage({data:JSON.stringify(b)});peer.ctl&&peer.ctl.onclose&&peer.ctl.onclose();}// 빠진 묶음에 있던 bye (내보냄 · 방 닫힘)를 먼저
  }
  function rtick(p,t){// 펌프마다: 받았다는 답이 없는 ctl 다시 · 받았다는 답 보내기 (상대가 신호 서버에 없으면 2초 쉼)
    const R=p.R;if(!R||p.dead||t<R.hold||!(p.rs&&p.rs.ok)) return;// 내 신호 소켓이 끊김 → 다시 붙으면 바로
    const f0=R.ob[0];if(f0&&t - f0.t>RRE) for(const f of R.ob.slice(0,t - p.last>4000?1:RWIN)){D.rre++;rsendC(p,f);}// 상대가 4초 조용함 (사라졌을 수도) → 가장 오래된 한 묶음만 (살아나면 받았다는 답이 와서 다시 64)
    if(R.is>R.ia&&t - R.lt>150) rraw(p,{r:'k'});
  }
  function rhost(m){// 방장: 서버가 붙인 src + 연결 번호가 문을 지나 이미 만든 손님과 같을 때만 (우회로 손님을 새로 만들지 않음)
    const p=m.payload,peer=[...P.values()].find(q=>q.src===m.src&&q.cid===p.rc);
    if(!peer||peer.dead||!RLY) return;
    if(p.r==='?'){if(!peer.rl){if(peer.st!=='conn') return;toRelay(peer);roster();}rraw(peer,{r:'!'});return;}
    if(peer.rl) rin(peer,p);
  }
  function rguest(m){// 손님: 내 연결 번호 + 방장 번호에서 온 것만
    const p=m.payload,peer=gpc;
    if(!peer||peer.dead||p.rc!==peer.cid||String(m.src||'').slice(-7)!=='-' + code) return;
    peer.ex=0;// 방장이 서버에 있음
    if(p.r==='!'){wjoin&&peer.rq&&!peer.rl&&toRelay(peer);return;}// 방장이 이미 우회로 바꿈 (직접 연결은 방장이 닫았음)
    if(peer.rl) rin(peer,p);
  }
  function ask(peer){// 손님: 우회를 부탁 (방장이 '!' 로 답할 때까지 1.5초마다) · 직접 연결은 '!' 가 올 때까지 그대로 (그 사이 열리면 직접 — 방장 쪽만 먼저 열린 때 · 옛 방장)
    if(!peer.rq){peer.rq=1;J.p2p>0||(J.p2p=-1);}
    peer.rqT=now();peer.qn=(peer.qn|0) + 1;sig&&sig.send(peer.src,'CANDIDATE',{rc:peer.cid,r:'?'});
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

  function mkS(f){// 신호 소켓 하나 = 그 판의 것만 처리 (나간 뒤 80ms 안에 온 것 · 다시 참가 전 옛 소켓의 EXPIRE 는 버림 — 닫힌 방장에게 온 참가 제안에는 '방이 닫힘')
    const s=sigs[kind]();
    s.onmsg(m=>{if(s===sig) return f(m);if(m&&m.type==='OFFER'&&f===hostSig) s.send(m.src,'ANSWER',{connectionId:String((m.payload||{}).connectionId||''),deny:'closed'});});
    return s;
  }

  /* ── 방장 ── */
  async function create(){
    if(st!=='off') leave('re');
    if(!ok()) throw {why:'nodev'};
    role='host';pid=0;tok=tok0();set('sig');Object.assign(D,{tx:0,rx:0,txB:0,rxB:0,maxMsg:0,maxB:0,pc:0,ws:0,wsMax:0,rtx:0,rrx:0,rS:0,rre:0,rgap:0});J=J0();R.st='lobby';P.clear();toks.clear();kicked.clear();late.clear();admitted.clear();
    sig=mkS(hostSig);
    let e0=null;const my=gen;
    for(let i=0;i<5;i++){
      code=rnd(6);const s0=sig;
      try {await s0.open('skw2-' + code,tok);e0=null;} catch (e){e0=e;s0.close();}
      if(my!==gen){s0.close();throw {why:'re'};}// 기다리는 사이에 나감 · 다른 방
      if(!e0||e0.why!=='taken') break;
      sig=mkS(hostSig);// 이미 쓰는 코드 → 다른 코드로 (5번까지)
    }
    if(e0){const [o,os]=reset();os&&os.close();set('off');J.sig=-1;throw Object.assign({},e0.why==='taken'?e0:{why:'sig'},{dg:dline()});}// 신호 서버에 못 닿음
    J.sig=1;sig.ondown(()=>emit('sigdown'));
    set('room');pump(1);ss.set({role:'host',code,tok});roster();
    return code;
  }
  function hostSig(m){
    const p=m.payload||{},src=m.src;
    if(m.type==='OFFER') return offer(m).catch(e=>{err('offer ' + (e&&e.message||e));});
    if(m.type==='CANDIDATE'){
      if(p.rc!=null) return rhost(m);// 우회 한 통
      const peer=[...P.values()].find(q=>q.src===src&&q.cid===p.connectionId);
      if(peer&&peer.rd){peer.pc&&P2P&&addC(peer.pc,p.candidate);}else {cand.size>200&&cand.clear();const k=src + '|' + p.connectionId,q=cand.get(k)||[];q.length<60&&q.push(p.candidate);cand.set(k,q);}// 연결을 만들기 전 · 원격 설명 전: 모아 둠
      return;
   }
    if(m.type==='EXPIRE'){for(const q of P.values()) if(q.src===src&&q.R) q.R.hold=now() + 2000;return;}// 우회 손님이 신호 서버에 잠깐 없음 → 2초 쉼 (ctl 은 다시 보냄)
    if(m.type==='LEAVE'){for(const peer of P.values()) if(peer.src===src&&(!peer.open||peer.st==='conn')) gone(peer,'leave');late.delete([...late.keys()].find(k=>late.get(k).src===src));}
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
    const pc=new RTCPeerConnection(RTC());D.pc++;
    const peer={pid:id,cs:csOf(id),tok:tk,src,cid,st:'conn',last:now(),rtt:0,open:0,rd:0,at:now(),lang:h.lang};
    P.set(id,peer);chans(pc,peer);
    pc.onicecandidate=e=>{P2P&&e.candidate&&sig&&sig.send(src,'CANDIDATE',{candidate:cj(e.candidate),connectionId:cid});};
    const my=gen;await pc.setRemoteDescription(p.sdp);if(my!==gen||peer.dead||peer.pc!==pc) return;peer.rd=1;
    const k=src + '|' + cid;if(P2P) for(const c of cand.get(k)||[]) addC(pc,c);cand.delete(k);
    const a=await pc.createAnswer();await pc.setLocalDescription(a);
    if(my!==gen||peer.dead||!sig||peer.pc!==pc) return;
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
    R.roster=[{pid:0,cs:csOf(0),st:'ok',rtt:0},...[...P.values()].sort((a,b)=>a.pid - b.pid).map(p=>Object.assign({pid:p.pid,cs:p.cs,st:p.st,rtt:Math.round(p.rtt)},p.rl?{rl:1}:{}))];// rl: 우회로 들어온 사람 (방 화면 꼬리표 · 옛 게임은 모르는 칸이라 무시)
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
    role='guest';code=c;tok=tok0();set('sig');Object.assign(D,{tx:0,rx:0,txB:0,rxB:0,maxMsg:0,maxB:0,pc:0,ws:0,wsMax:0,rtx:0,rrx:0,rS:0,rre:0,rgap:0});J=J0();
    return new Promise((res,rej)=>{
      wjoin={res,rej,t:setTimeout(()=>fail({why:why0()}),JT)};
      sig=mkS(guestSig);pump(1);// 펌프: 우회 부탁 · 다시 보냄 (방에 들기 전에도)
      const my=gen,s0=sig;
      s0.open('skw2g-' + rnd(12),tok).then(()=>{if(my===gen&&sig===s0){J.sig=1;offer2().catch(()=>my===gen&&fail({why:'net'}));}else s0.close();},e=>{if(my===gen&&sig===s0){J.sig=-1;fail(e&&e.why==='taken'?{why:'net'}:{why:'sig'});}else s0.close();});
   });
  }
  function why0(){// 시간 안에 방에 못 들어감: 어디서 막혔는지
    if(!(J.sig>0)) return J.sig=-1,'sig';
    if(!(J.ans>0)) return J.ans=-1,'noans';
    const g=gpc;if(g&&g.ex) return 'nf';// 우회 중 EXPIRE 뒤로 방장에게서 아무것도 안 옴 = 방장이 서버에서 사라짐
    if(!J.p2p) J.p2p=-1;if(g&&g.rq&&!(J.rly>0)) J.rly=-1;
    return g&&g.rq&&!g.rl&&g.qn>=3?'norly':'both';// norly: '?' 에 '!' 도 EXPIRE 도 없음 = 방장 게임이 우회를 모름 (TKW 1.0.0 처럼 버전 표가 같은 옛 게임)
  }
  function fail(e){const w=wjoin;wjoin=null;w&&clearTimeout(w.t);e=Object.assign({},e,{dg:dline()});leave('fail',1);w&&w.rej(e);}
  async function offer2(){// 손님이 연결을 제안 (데이터 채널은 약속된 번호 0 · 1)
    if(gpc){gpc.dead=1;close1(gpc);}// 거절된 예전 제안 (들여보내 줌 → 새 연결)
    const pc=new RTCPeerConnection(RTC()),cid='skw' + rnd(8,'abcdefghijkmnopqrstuvwxyz0123456789');D.pc++;
    const peer=gpc={pid:0,cs:csOf(0),src:'skw2-' + code,cid,st:'conn',last:now(),rtt:0,open:0,rd:0,cq:[],ot:now()};
    Object.assign(J,{ans:0,p2p:0,rly:0,c:{host:0,srflx:0,relay:0,prflx:0}});
    P.clear();P.set(0,peer);chans(pc,peer);
    pc.onicecandidate=e=>{const c=e.candidate;if(!c) return;const k=ctype(c);k&&J.c[k]++;P2P&&sig&&sig.send(peer.src,'CANDIDATE',{candidate:cj(c),connectionId:cid});};// 우회를 부탁한 뒤에도 ('!' 전까지는 직접 연결도 살아 있음)
    const my=gen;const o=await pc.createOffer();await pc.setLocalDescription(o);
    if(my!==gen||peer.dead||peer.rq) return;
    peer.ot=now();sig&&sig.send(peer.src,'OFFER',{sdp:sdp(pc.localDescription),type:'data',connectionId:cid,hello:{v:ver(),p:PROTO,tok,lang:G.lang||'ko'}});
  }
  function guestSig(m){
    const p=m.payload||{},peer=gpc;
    if(m.type==='EXPIRE'){if(peer&&peer.rl){peer.R&&(peer.R.hold=now() + 2000);peer.ex=1;return;}if(!R.wait) fail({why:'nf'});return;}// 방장 번호가 서버에 없음 = 방을 찾을 수 없음 (우회를 부탁하는 중이어도) · 이미 우회 중이면 방장이 잠깐 없음 → 2초 쉼 (참가 시간이 끝날 때까지 안 돌아오면 'nf')
    if(m.type==='LEAVE'){peer&&!peer.open&&fail({why:'nf'});return;}
    if(m.type==='CANDIDATE'&&p.rc!=null) return rguest(m);// 우회 한 통
    if(!peer||p.connectionId!==peer.cid) return;
    if(m.type==='ANSWER'){
      if(p.deny){
        if(p.deny==='started'){R.wait=1;J.ans=1;emit('wait');if(wjoin){clearTimeout(wjoin.t);wjoin.t=setTimeout(()=>fail({why:'noadmit'}),600000);}return;}// 시작한 방: 방장이 들여보내 줄 때까지 (10분 — 방장은 대답했으니 ANS✓)
        hv=p.hv;return fail({why:p.deny,hv:p.hv,v:ver()});
     }
      if(p.admit){R.wait=0;emit('admit');if(wjoin){clearTimeout(wjoin.t);wjoin.t=setTimeout(()=>fail({why:why0()}),JT);}offer2().catch(e=>fail({why:'net'}));return;}
      if(p.sdp&&peer.pc){J.ans=1;const pc=peer.pc;pc.setRemoteDescription(p.sdp).then(()=>{if(peer.pc!==pc) return;peer.rd=1;if(P2P) for(const c of peer.cq) addC(pc,c);peer.cq=[];},e=>{err('ans ' + e);peer.pc===pc&&fail({why:'net'});});}
      return;
   }
    if(m.type==='CANDIDATE'&&peer.pc&&P2P){if(peer.rd) addC(peer.pc,p.candidate);else peer.cq.length<60&&peer.cq.push(p.candidate);}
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
      pid=m.pid|0;hv=m.hv;R.st=m.room&&m.room.st||'lobby';R.wait=0;set('room');quick=5;hostT=now();peer.rl&&(J.rly=1);
      if(sig&&!peer.rl){sig.close();sig=null;}// 직접 연결이 됐으면 신호 서버는 필요 없음 (우회는 신호 서버로 오가므로 열어 둠)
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
    for(const p of [...P.values()]) p.R&&rtick(p,t);
    if(role==='guest'&&wjoin&&!R.wait){const g=gpc;if(g&&!g.dead&&!g.open&&!g.rl&&J.ans>0&&RLY&&(g.rq?t - g.rqT>1500:g.pf||t - g.ot>RT)) ask(g);}// 직접 연결이 7초 안에 안 열림 (또는 실패) → 우회 부탁
    if(role==='host'){
      for(const p of P.values()){
        if(p.st==='conn'){if(t - p.at>CT) gone(p,'timeout');continue;}
        const q=t - p.last;
        if(q>LQ){gone(p,'lost');continue;}
        if(q>4000&&p.st==='ok'){p.st='lost';roster();emit('lost',p.pid);}
        if(snapper&&p.open&&!(p.rl&&p.st==='lost')) {let bs=null;try {bs=snapper(p.pid);} catch (e){G.err('[net] snapper ' + (e.stack||e));}if(bs) for(const b of bs) txB(p,b);}// 우회 손님이 4초 조용함 (창을 닫았을 수도): 사진은 보내지 않음 (공개 신호 서버 · png 가 다시 오면 그대로)
     }
      if(t - rt>2000){rt=t;let ch=0;for(const p of P.values()) if(p.st==='ok') ch=1;ch&&roster();}// ping 숫자 갱신 (2초)
      return;
   }
    if(role==='guest'&&st==='room'){
      const h=P.get(0);if(!h) return;
      if(inputer&&h.open&&!(h.rl&&lostT)){let b=null;try {b=inputer();} catch (e){G.err('[net] inputer ' + (e.stack||e));}b&&txB(h,b);}// 우회 중 방장이 조용함: 입력은 보내지 않음 (핑은 1초마다 그대로)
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
  const mode=()=>{const g=role==='guest'&&gpc;return g&&g.open?g.rl?'relay':'p2p':'';};// 손님: 방장과 직접 · 우회
  window.addEventListener('pagehide',()=>{for(const p of P.values()) p.rl&&!p.dead&&p.R&&rraw(p,{r:'x',s:p.R.os});});// 페이지 · 앱을 닫음: 우회 상대에게 닫기 (직접 연결은 브라우저가 닫아 상대가 바로 앎 — 우회도 같이)

  G.net={PROTO,MAX,CS,ok,ver,create,join,leave,kick,admit,setRoom,sigs,D,
    get state(){return st;},get role(){return role;},get code(){return code;},get pid(){return pid;},get room(){return R;},get hv(){return hv;},
    get sigOk(){return !!(sig&&sig.ok);},cs:csOf,last:()=>ss.get(),
    send(id,m){return tx(P.get(id),m);},
    bcast(m,ex){let n=0;for(const p of P.values()) if(p.pid!==ex&&p.st!=='conn'&&tx(p,m)) n++;return n;},
    sendB(id,b){return txB(P.get(id),b);},
    on(t,f){(L[t]||(L[t]=[])).push(f);return f;},off(t,f){const a=L[t];if(a){const i=a.indexOf(f);i>=0&&a.splice(i,1);}},
    onSnap(f){onB.push(f);},setSnapper(f){snapper=f;},setInputer(f){inputer=f;},
    now:()=>now() + (role==='guest'?off:0),lostLeft:()=>{const h=role==='guest'&&P.get(0);return h?Math.max(0,Math.ceil((LQ - (now() - h.last))/1000)):0;},rtt:id=>{const p=P.get(id);return p?p.rtt:0;},
    peers:()=>[...P.values()].map(p=>({pid:p.pid,cs:p.cs,st:p.st,rtt:p.rtt,open:p.open,rl:!!p.rl,rs:p.R?p.R.ns:0})),// rl 우회 · rs 우회로 보낸 사진 묶음 수
    diag:()=>JSON.parse(JSON.stringify(Object.assign({mode:mode()},J))),dline,get mode(){return mode();},
    late:()=>[...late.entries()].map(([k,v])=>({tok:k,cs:v.cs}))};
  G.register('net',{init(){}},'story');
}
