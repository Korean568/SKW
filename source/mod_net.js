'use strict';
/* NET (1.07 · 온라인 = 친구와 함께) — 연결만 맡음 (게임 내용은 mod_coop): 신호(서로를 찾을 때만 — PeerJS 서버 + MQTT 중개 서버) · WebRTC 데이터 채널 둘
     ctl (id 0 · 믿을 수 있음 · 순서대로 · JSON 글자) · snap (id 1 · 순서 없음 · 다시 보내지 않음 · 바이너리 — 상태 사진 · 입력)
   방: 방장이 만든 코드 6자 (헷갈리는 0 O 1 I L 없음) · 방장 = 0번 · 최대 10명 · 호출 부호(알파 … 줄리엣)만 · 이름 · 채팅 없음 · 같은 편
   버전: G.VERSION(내부 번호) + 프로토콜 번호가 같아야 참가 (다르면 방장이 연결을 만들기 전에 신호로 거절 — 두 번호를 보여 줌)
   누르기 전에는 아무것도 하지 않음: 방 만들기 · 참가 전에는 WebSocket · RTCPeerConnection · Worker · 타이머를 만들지 않음 (state 'off')
   신호 서버는 바꿀 수 있음 (G.net.sigs — 공개 PeerJS 서버 0.peerjs.com + 공개 MQTT 중개 서버 MQB). 연결이 된 뒤에는 신호 서버가 없어도 게임은 계속됨 (늦게 들어오는 사람만 못 들어옴)
   우회 (2.12.3 · 서로 다른 집 인터넷에서 직접 연결이 안 열릴 때): 제안 뒤 7초 안에 데이터 채널이 안 열리거나 RTCPeerConnection 이 실패하면 손님이 '?' (1.5초마다) → 방장 '!' →
     그 손님 한 명만 신호 서버를 거쳐 감 (PeerJS 서버가 전해 주는 CANDIDATE 안 {rc: 연결 번호, r: 종류} — connectionId · candidate 가 없어 옛 게임은 그냥 버림 · PROTO 그대로).
     직접 연결은 '!' 를 보내는/받는 쪽이 그때 닫음 (손님은 '!' 전까지 살려 둠 — 그 사이 열리면 그대로 직접 · 옛 방장은 '!' 를 모름) → 직접 · 우회가 함께 전하는 일은 없음.
     ctl = 묶음 번호 · 받았다는 답 · 1초마다 다시 보냄 (믿을 수 있음 · 순서대로 · 상대가 4초 조용하면 가장 오래된 한 묶음만) · snap = base64 · 최대 15묶음/초 · 32 KB/초 (새 사진이 못 보낸 옛 사진을 덮음 · 상대가 조용하면 보내지 않음) · 한 통 ≤ 4 KB.
     닫기 'x' = 마지막 ctl 번호 + bye (빠진 묶음에 있던 내보냄 · 방 닫힘도 알게) · 페이지를 닫을 때도 보냄 (직접 연결이 닫히는 것과 같이 상대가 바로 앎).
     방장은 문(버전 · 내보냄 · 가득 참 · TKW 표)을 지나 이미 만든 손님(src + 연결 번호)만 받음 — 우회로 손님을 새로 만들지 않음. 우회 손님은 신호를 열어 둠 (끊기면 같은 번호로 다시 · 그동안은 조용한 방장)
   신호 길 여럿 (2.12.4 · TKW 1.0.4 — '방장 게임이 응답하지 않아요' 고침): PeerJS 서버 + 공개 MQTT 중개 서버 둘 (MQB · MQTT 3.1.1 · wss · 하위 규약 'mqtt') 을 함께 씀.
     방장은 모든 길에서 듣고 · 손님은 모든 길로 제안 · 방장은 제안이 들어온 길로 답함 (src + 연결 번호가 같은 제안은 한 번만 처리 — 다시 · 다른 길로 온 같은 제안에는 저장한 같은 답) ·
     그 뒤 후보 · 들여보냄 · 우회 ctl · 닫기 · '?' '!' 는 그 사람이 들린 길 모두로 (같은 후보는 한 번만 · 겹친 묶음은 번호로 버림) · 사진 · 받았다는 답은 가장 최근에 들린 한 길로.
     MQTT: 방 열쇠 = PBKDF2('skw2/코드' · TKW 'tkw3/코드') → 주제 조각 12 B + AES-GCM 열쇠 (공개 중개 서버를 엿보는 사람에게 코드 · SDP · IP 가 그대로 보이지 않음 · crypto.subtle 이 없으면 MQTT 길은 안 씀) ·
       주제 skw2/조각/h (방장) · skw2/조각/g/손님번호 (TKW 는 tkw3/…) · 통 = 1 + iv 12 B + 암호 (속은 PeerJS 와 같은 {type, src, dst, payload} 글자 · src 는 보낸 쪽이 씀) · 방장은 처음에 WHO 를 보내 같은 코드의 방장이 있으면 (HERE) 다른 코드로 (PeerJS ID-TAKEN 처럼).
     손님 제안 다시: 4초 대답 없으면 3초마다 같은 제안 (같은 연결 번호 · 그때까지 모은 후보가 실린 SDP). 새 방장의 답에는 dd:1 (옛 게임은 무시) — dd 없는 옛 방장 (같은 제안 = 다시 참가로 봄 ·
       새 연결을 만들어 다른 답) 의 두 번째 답이 다르면 손님은 새 연결 번호로 한 번 더 제안하고 더는 다시 보내지 않음 · 옛 TKW 방장이 다시 온 제안에 '가득 참' 을 먼저 보내면 3초 동안 첫 답을 기다림.
     자기 확인: 길마다 6초마다 (화면이 다시 보일 때 · 인터넷이 돌아올 때 바로) 내 번호로 한 통 → 5초 안에 안 돌아오면 (한 번이라도 돌아온 적 있는 길만) 같은 번호 · 임시 값으로 다시 연결 (PeerJS 서버는 소켓만 바꿈).
     심장 박동 · 자기 확인 · 다시 연결은 Worker 시계 (0.5초 — 뒤 탭 · 가려진 창에서도 고르게 · 못 만들면 setInterval) 로 돎 · 펌프가 1초 넘게 멈추면 시계가 한 번 돌려 줌. 방장 방 화면: 길이 끊겨 다시 잇는 중이면 한 줄 (health()).
   참가 실패 까닭: 'sig' 신호 서버에 못 닿음 (모든 길) · 'nf' 방 없음 · 'noans' 방장이 대답 없음 · 'both' 직접 · 우회 모두 실패 · 'norly' 방장이 우회를 모름 (옛 방장) · 'noadmit' 시작한 방에서 10분 동안 못 들어감 ·
     'herr' 방장 게임이 연결을 만들다 막힘 (+ e.dg 진단 줄 'SIG pj✓ mq✓ ANS✓(mq) P2P✗ RLY✗ · host 2 · srflx 1 · relay 0' · 방장은 끝에 ' · in 받은 제안 수')
   시험용 주소 (localhost · 127.0.0.1 에서만 — 앱 · 웹판은 무시): ?netsig=ws://127.0.0.1:PORT/peerjs · ?netmq=ws://127.0.0.1:PORT/mqtt,… (none = MQTT 없음 · netsig 만 주면 MQTT 없음) · ?netpj=0 (PeerJS 길 없음) ·
     ?netbh=pj,mq (그 길로 오는 통을 모두 버림 · 소켓은 열린 채) · ?netretry=0 (제안을 다시 보내지 않음) · ?netice=none · ?netver=X · ?netmax=N · ?netp2p=0 (이 쪽 직접 연결은 절대 안 열림 → 우회) · ?netrelay=0 (우회 안 함) ·
     G.net.T (localhost 만): bh(길, 켬) · wake() · zombie(길 표 pj · m0 · m1 — 지금 소켓만 좀비) · drop(종류, n — 받은 그 종류 n 통 버림)
   G.net = {PROTO, MAX, ok(), state, role, code, pid, cs(pid), ver(), create(), join(code), leave(why), kick(pid), admit(tok,yes), setRoom(st),
     send(pid,msg) · bcast(msg,except) · on(t,fn) · off(t,fn) · sendB(pid,buf) · onSnap(fn) · setSnapper(fn) · setInputer(fn) · now() · peers() · room · last() · sigs · D · diag() · dline() · mode · dup(src,cid) · health() · T (시험)}
   이벤트 (on): 'room' 참가자 바뀜 · 'state' · 'late' 시작한 방에 참가 요청 · 'deny' 거절 · 'closed' 방이 끝남(why) · 'hostlost' / 'hostback' · 'join' · 'leave' · 'health' 신호 길 상태 · 그 밖 = ctl 메시지 t */
{
  const PROTO=6,AL='23456789ABCDEFGHJKMNPQRSTUVWXYZ',CS=['알파','브라보','찰리','델타','에코','폭스트롯','골프','호텔','인디아','줄리엣'];// 1.12 = 6 (수갑 'cf' · 보이기만 'u' · 사진 깃발 16 · 'none' 손 · 폭발 피해 곡선 z)
  const loc=/^(127\.0\.0\.1|localhost)$/.test(location.hostname),tp=k=>loc?G.params.get(k):null;
  const MAX=Math.max(2,Math.min(10,+tp('netmax')||10));
  const SIG=()=>tp('netsig')||'wss://0.peerjs.com:443/peerjs';
  const MQB=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];// 2.12.4 두 번째 신호 길: 공개 MQTT 중개 서버 (둘 다 함께 · 하나가 막혀도 됨 · 목록은 여기 하나)
  const MQ=()=>{const q=tp('netmq');return q!=null?q.split(',').filter(u=>/^wss?:\/\/./.test(u)):tp('netsig')?[]:MQB;};// 시험 페이지 (netsig 만) 는 인터넷의 중개 서버로 나가지 않음
  const PJ=tp('netpj')!=='0',RTY=tp('netretry')!=='0',BH=new Set(String(tp('netbh')||'').split(',').filter(Boolean)),DR=Object.create(null);// 시험: PeerJS 길 끔 · 제안 다시 끔 (옛 게임처럼) · 그 길로 오는 통 버림 (G.net.T.bh 로 바꿀 수 있음) · DR 받은 통 n 개 버림 (G.net.T.drop)
  const P2P=tp('netp2p')!=='0',RLY=tp('netrelay')!=='0';// 시험: netp2p=0 → 이 쪽은 후보를 하나도 모으지 · 보내지 · 받지 않음 (직접 연결이 절대 안 열림) · netrelay=0 → 우회를 부탁하지도 받지도 않음
  const ICE=()=>tp('netice')==='none'?[]:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'},
    {urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478','turn:eu-0.turn.peerjs.com:3478?transport=tcp','turn:us-0.turn.peerjs.com:3478?transport=tcp'],username:'peerjs',credential:'peerjsp'}];// TCP 판 TURN: UDP 를 막는 집 · 학교
  const RTC=()=>P2P?{iceServers:ICE()}:{iceServers:[],iceTransportPolicy:'relay'};
  const SKEY='skw-net',now=()=>performance.now(),LQ=30000;// LQ: 아무것도 오지 않으면 끊긴 것으로 보는 시간 (방장 · 손님 같음)
  const RT=7000,JT=30000,CT=32000,RMIN=1000/15,RBPS=32768,RCH=3000,RRE=1000,RWIN=64,ROB=600;// RT 대답 뒤 직접 연결을 기다림 · JT 참가 전체 · CT 방장이 연결 중인 손님을 기다림 · 우회: 사진 묶음 간격 · 초당 바이트 · ctl 묶음 크기 · 다시 보냄 · 한 번에 다시 · 못 받은 묶음 한도
  const OR0=4000,ORI=3000,EXW=4000,SPI=6000,SPW=5000,MKA=30,MPI=15000,MPW=10000;// 제안 다시 (4초 대답 없으면 3초마다) · PeerJS EXPIRE 뒤 다른 길의 대답을 4초 기다림 · 자기 확인 6초마다 · 5초 기다림 · MQTT keepalive 30초 · PINGREQ 15초마다 · PINGRESP 10초 기다림
  const rnd=(n,a=AL)=>{const b=new Uint8Array(n);crypto.getRandomValues(b);let s='';for(const x of b) s+=a[x % a.length];return s;};
  const D={tx:0,rx:0,txB:0,rxB:0,maxMsg:0,maxB:0,deny:[],errs:[],pc:0,ws:0,wsMax:0,rtx:0,rrx:0,rS:0,rre:0,rgap:0,oin:0,oall:0,odup:0,ors:0,adup:0,heal:0,rd:0,spm:0};// ws·r…: 신호 소켓 가장 큰 통 · 우회로 보낸 통 · 받은 통 · 사진 묶음 · 다시 보낸 묶음 · 순서 어긋남 · oin 방장에게 닿은 제안 (src + 연결 번호가 다른 것 · 문이 거절한 것도) · oall 받은 제안 통 모두 · odup 같은 제안에 저장한 답 · ors 손님이 다시 보낸 제안 · adup 손님이 버린 같은 답 · heal 옛 방장이 새로 만든 연결 → 새 제안 · rd 다시 연결 · spm 자기 확인 놓침
  const dz=()=>{for(const k in D) if(typeof D[k]==='number') D[k]=0;};
  const J0=()=>({sig:0,ans:0,p2p:0,rly:0,pv:{pj:0,mq:0},av:'',c:{host:0,srflx:0,relay:0,prflx:0}});let J=J0();// 진단: 1 됨 · -1 안 됨 · 0 아직/안 함 · pv 길마다 (pj PeerJS · mq MQTT 중개 서버 하나라도) · av 첫 답이 온 길 · c = 이 쪽이 모은 ICE 후보 종류 (참가 · 방 만들기 때마다 새로)
  const mk=v=>v>0?'✓':v<0?'✗':'–',dline=()=>`SIG pj${mk(J.pv.pj)} mq${mk(J.pv.mq)} ANS${mk(J.ans)}${J.ans>0&&J.av?'(' + J.av + ')':''} P2P${mk(J.p2p)} RLY${mk(J.rly)} · host ${J.c.host} · srflx ${J.c.srflx} · relay ${J.c.relay}${role==='host'?' · in ' + D.oin:''}`;
  const ctype=c=>{const t=c&&(c.type||(/ typ (\w+)/.exec(c.candidate||'')||[])[1]);return t&&t in J.c?t:null;};
  const L=Object.create(null);// 이벤트 듣는 함수들 (constructor 같은 이름이 끼지 않게)
  const emit=(t,a,b)=>{for(const f of (L[t]||[]).slice()) try {f(a,b);} catch (e){G.err('[net] ' + t + ' ' + (e.stack||e));}};
  const err=m=>{D.errs.push(String(m).slice(0,200));D.errs.length>20&&D.errs.shift();};
  const ss={get(){try {const o=JSON.parse(sessionStorage.getItem(SKEY)||'null');return o&&o.v===1?o:null;} catch (e){return null;}},
    set(o){try {sessionStorage.setItem(SKEY,JSON.stringify(Object.assign({v:1,at:Date.now()},o)));} catch (e){}},
    del(){try {sessionStorage.removeItem(SKEY);} catch (e){}}};
  const tok0=()=>{const o=ss.get();return o&&o.tok||rnd(16,'abcdefghijkmnopqrstuvwxyz0123456789');};// 이 탭의 임시 값 (앱을 닫으면 지워짐 — 다시 참가 때 같은 자리)
  const TE=new TextEncoder(),TD=new TextDecoder(),u8=s=>TE.encode(s).length;

  /* ── 시계: Worker 가 0.5초마다 알림 (뒤 탭 · 가려진 창에서도 setInterval 처럼 1분으로 늘어지지 않음) · Worker 를 못 만들면 setInterval ── */
  const CK=(()=>{
    const F=new Set();let w=null,iv=0,u='',seen=0,wd=0,bad=0;
    const run=()=>{seen=1;const t=now();for(const f of [...F]) try {f(t);} catch (e){G.err('[net] clock ' + (e.stack||e));}};
    const fb=()=>{bad=1;clearTimeout(wd);if(w){try {w.terminate();} catch (e){}w=null;}if(!iv&&F.size) iv=setInterval(run,500);};// Worker 가 안 됨 → setInterval
    function go(){
      if(iv) return;
      if(!w&&!bad) try {u=u||URL.createObjectURL(new Blob(['let t=0;onmessage=e=>{clearInterval(t);t=e.data>0?setInterval(()=>postMessage(0),e.data):0;};'],{type:'text/javascript'}));w=new Worker(u);w.onmessage=run;w.onerror=fb;seen=0;wd=setTimeout(()=>{seen||fb();},3000);} catch (e){w=null;bad=1;}// 3초 안에 한 번도 안 오면 setInterval
      if(w) w.postMessage(500);else iv=setInterval(run,500);
    }
    return {on(f){F.add(f);go();},off(f){F.delete(f);if(F.size) return;if(w) try {w.postMessage(0);} catch (e){}clearInterval(iv);iv=0;}};// 듣는 함수가 없으면 쉼 (Worker 는 남겨 둠)
  })();

  /* ── 신호 길 ①: PeerJS 서버 규약 (WebSocket 만 — 안드로이드 앱은 http 요청을 막으므로 fetch 를 쓰지 않음) ── */
  const drop=w=>{if(!w) return;w.onopen=w.onmessage=w.onclose=w.onerror=null;try {w.close();} catch (e){}};// 옛 소켓: 손잡이를 떼고 닫음 (죽은 소켓의 닫힘을 기다리지 않음)
  function mkPeerJS(){
    let ws=null,id='',tk='',up=0,want=0,hbT=0,lost=0,onm=()=>{},ondown=()=>{},onsp=()=>{};
    const snd=(dst,type,payload)=>{if(!ws||ws.readyState!==1) return false;const s=JSON.stringify({type,dst,payload});s.length>D.wsMax&&(D.wsMax=s.length);try {ws.send(s);} catch (e){return false;}return true;};
    function dial(res,rej){
      let done=0;const fin=(f,x)=>{if(!done){done=1;clearTimeout(to);f&&f(x);}};
      try {ws=new WebSocket(SIG() + '?key=peerjs&id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(tk) + '&version=1.5.5');D.ws++;}
      catch (e){err('ws ' + e);ws=null;rej&&rej({why:'net'});return;}
      const me=ws,to=setTimeout(()=>{fin(rej,{why:'net'});if(ws===me){ws=null;up=0;drop(me);res||want&&ondown();}},12000);
      if(!res) me.onopen=()=>{if(ws===me){up=1;hbT=0;fin(null);}};// 다시 연결: PeerJS 서버는 같은 번호 · 임시 값이면 OPEN 없이 소켓만 바꿈
      me.onmessage=e=>{
        if(ws!==me) return;
        let m=null;try {m=JSON.parse(e.data);} catch (x){return;}
        if(!m||typeof m!=='object') return;
        if(m.type==='OPEN'){up=1;fin(res);return;}
        if(m.type==='ID-TAKEN'){if(!res){lost=1;want=0;}fin(rej,{why:'taken'});return;}// 다시 연결하는데 남이 그 번호를 가짐 = 이 길은 끝
        if(m.type==='INVALID-KEY'||m.type==='ERROR'){err('sig ' + JSON.stringify(m).slice(0,120));fin(rej,{why:'net'});return;}
        if(BH.has('pj')||me._z) return;// 시험: 이 길 (또는 이 소켓 하나) 은 아무것도 전하지 않음 (소켓은 열린 채 = 좀비)
        if(m.type==='CANDIDATE'&&m.src===id&&m.payload&&m.payload.sp!=null){onsp(m.payload.sp);return;}// 자기 확인이 돌아옴
        onm(m);
     };
      me.onclose=()=>{
        if(ws!==me) return;ws=null;up=0;
        if(!done){fin(rej,{why:'net'});if(res) return;}// 첫 연결 실패는 부른 쪽이 처리
        want&&ondown();// 끊김 → 신호 묶음이 시계로 같은 번호로 다시 (1 · 2 · 4 · 8초 · 그 뒤 15초마다)
     };
    }
    function redial(){if(!want||lost||ws&&ws.readyState===0) return false;const w=ws;ws=null;up=0;drop(w);dial(null,null);return true;}// 같은 번호 · 임시 값으로 새 소켓 (잇는 중이면 그대로 기다림)
    return {tag:'pj',grp:'pj',redial,zb(){ws&&(ws._z=1);},// zb: 시험 — 지금 소켓만 좀비로 (다시 연결한 새 소켓은 멀쩡)
      open(i,t){id=i;tk=t;want=1;lost=0;return new Promise((res,rej)=>dial(res,rej));},
      send:snd,onmsg(f){onm=f;},ondown(f){ondown=f;},onsp(f){onsp=f;},
      ping(n){return snd(id,'CANDIDATE',{sp:n});},// 자기 확인: 서버가 내 번호로 되돌려 줌 (받는 쪽이 나뿐 — 옛 게임은 이 통을 받을 일이 없음)
      tick(t){if(up&&ws&&ws.readyState===1&&t - hbT>=5000){hbT=t;try {ws.send('{"type":"HEARTBEAT"}');} catch (e){}}},// 심장 박동 5초 (시계 — 뒤 탭에서도)
      close(){want=0;const w=ws;ws=null;up=0;drop(w);},
      get ok(){return !!up&&!!ws&&ws.readyState===1;},get buf(){return ws?ws.bufferedAmount:0;},get dead(){return !!lost;}};// buf: 아직 못 보낸 바이트 (우회 사진은 밀리면 건너뜀)
  }

  /* ── 신호 길 ②: MQTT 3.1.1 중개 서버 (WebSocket 'mqtt' · 바이너리) — CONNECT · SUBSCRIBE · PUBLISH QoS 0 · PINGREQ 만 ── */
  const vl=n=>{const a=[];do {let b=n % 128;n=Math.floor(n/128);n>0&&(b|=128);a.push(b);} while(n>0);return a;};// 남은 길이 (7비트씩)
  const cat=(...a)=>{let n=0;for(const x of a) n+=x.length;const u=new Uint8Array(n);let o=0;for(const x of a){u.set(x,o);o+=x.length;}return u;};
  const mstr=s=>{const b=TE.encode(s);return cat([b.length>>8,b.length&255],b);},mpk=(h,b)=>cat([h],vl(b.length),b);
  const hex=u=>Array.from(u,v=>(v<16?'0':'') + v.toString(16)).join(''),gm=x=>(/^([a-z0-9]+?)g?-/i.exec(String(x))||[])[1]||'';// gm: 번호의 게임 머리 (skw2 · TKW 는 tkw3)
  const MK=new Map();// 방 열쇠: '게임/코드' → {t: 주제 조각, k: AES-GCM 열쇠} (PBKDF2 — 공개 중개 서버를 엿보는 사람에게 코드 · SDP · IP 를 그대로 보이지 않게 · 같은 방은 한 번만 만듦)
  const mqKey=n=>{let p=MK.get(n);if(p) return p;const S=window.crypto&&crypto.subtle;if(!S) return Promise.reject(new Error('no crypto.subtle'));
    p=S.importKey('raw',TE.encode(n),'PBKDF2',false,['deriveBits']).then(b=>S.deriveBits({name:'PBKDF2',salt:TE.encode('kw-mqtt-1'),iterations:60000,hash:'SHA-256'},b,384))
      .then(async x=>{x=new Uint8Array(x);return {t:hex(x.subarray(0,12)),k:await S.importKey('raw',x.subarray(16,48),'AES-GCM',false,['encrypt','decrypt'])};});
    MK.size>20&&MK.clear();MK.set(n,p);p.catch(()=>MK.delete(n));return p;};
  const tpc=(x,K)=>{const m=/^([a-z0-9]+?)(g?)-(.+)$/i.exec(String(x));return m&&K?m[2]?`${m[1]}/${K.t}/g/${m[3]}`:`${m[1]}/${K.t}/h`:'';};// 주제: skw2-코드 → skw2/<방 열쇠 조각>/h · skw2g-번호 → skw2/<조각>/g/번호 (TKW 는 번호가 tkw3 로 바뀌어 tkw3/… · 조각도 게임마다 다름)
  function mkMQTT(url,ix){
    let ws=null,id='',rm='',host=0,up=0,want=0,lost=0,pT=0,pW=0,prb=0,who=0,taken=0,K=null,sq=Promise.resolve(),rq=sq,onm=()=>{},ondown=()=>{},onsp=()=>{};// K: 방 열쇠 · sq · rq: 암호화 · 풀기가 비동기라 보낸 · 받은 차례를 지키는 줄
    const A36='abcdefghijkmnopqrstuvwxyz0123456789',inst=rnd(8,A36),cid='kw' + rnd(20,A36);// inst: 이 길 하나의 표 (같은 코드 방장 찾기) · cid: MQTT 클라이언트 번호 (다시 연결도 같은 번호 → 중개 서버가 죽은 옛 세션을 끊음)
    const raw=(w,u)=>{try {w.send(u);return true;} catch (e){return false;}};
    const pub=(t,o)=>{// 한 통 = 1 (판) + iv 12 B + AES-GCM (JSON 글자) — 암호화를 바로 시작하고 보낼 때는 차례대로
      if(!ws||ws.readyState!==1||!t||!K) return false;const w=ws,s=JSON.stringify(o);
      const iv=crypto.getRandomValues(new Uint8Array(12)),e=crypto.subtle.encrypt({name:'AES-GCM',iv},K.k,TE.encode(s));
      sq=sq.then(()=>e).then(c=>{if(w!==ws||w.readyState!==1) return;const f=mpk(0x30,cat(mstr(t),[1],iv,new Uint8Array(c)));f.length>D.wsMax&&(D.wsMax=f.length);raw(w,f);},()=>{});return true;};// wsMax: 실제로 보낸 가장 큰 통 (주제 · 암호 포함)
    const snd=(dst,type,payload)=>!!up&&pub(tpc(dst,K),{type,src:id,dst,payload});
    function rx(s){// 받은 PUBLISH 한 통
      let m=null;try {m=JSON.parse(s);} catch (e){return;}
      if(!m||typeof m!=='object'||typeof m.type!=='string'||BH.has('mq')) return;
      const p=m.payload&&typeof m.payload==='object'?m.payload:{};
      if(m.type==='WHO'){if(p.i===inst) who=1;else if(p.i&&host) pub(tpc(id,K),{type:'HERE',src:id,dst:id,payload:{i:inst}});return;}// 같은 코드로 들어오려는 다른 방장에게: 여기 있음
      if(m.type==='HERE'){if(p.i&&p.i!==inst&&prb) taken=1;return;}
      if(m.dst!==id||typeof m.src!=='string'||!m.src) return;
      if(m.src===id){if(m.type==='CANDIDATE'&&p.sp!=null) onsp(p.sp);return;}// 자기 확인이 돌아옴 (내가 보낸 다른 통은 버림)
      onm(m);
    }
    function dial(res,rej){
      let done=0,rb=new Uint8Array(0);const fin=(f,x)=>{if(!done){done=1;clearTimeout(to);f&&f(x);}};
      try {ws=new WebSocket(url,'mqtt');ws.binaryType='arraybuffer';D.ws++;} catch (e){err('mq ' + e);ws=null;rej&&rej({why:'net'});return;}
      const me=ws,to=setTimeout(()=>bad(),8000);
      const bad=x=>{if(ws!==me) return;ws=null;up=0;prb=0;drop(me);if(!done&&res) return fin(rej,x||{why:'net'});fin(null);want&&ondown();};// 이 소켓은 안 됨: 첫 연결이면 부른 쪽이 · 아니면 신호 묶음이 다시 연결
      const ok=()=>{prb=0;up=1;pT=pW=0;fin(res);};
      const probe=()=>{prb=1;taken=0;who=0;pub(tpc(id,K),{type:'WHO',src:id,dst:id,payload:{i:inst}});const t0=now();// 방장: 같은 코드의 방장이 있는지 (내 WHO 가 돌아오면 이 길이 전한다는 것도 앎)
        const chk=()=>{if(ws!==me||done) return;if(taken) return bad({why:'taken'});if(who&&now() - t0>=1200) return ok();if(now() - t0>4000) return bad();setTimeout(chk,100);};setTimeout(chk,100);};
      const pk=(h,q)=>{
        const ty=h>>4;
        if(ty===2){if(q[1]!==0){err('mq connack ' + q[1]);return bad();}raw(me,mpk(0x82,cat([0,1],mstr(tpc(id,K)),[0])));return;}// CONNACK → 내 주제 구독 (QoS 0)
        if(ty===9){if(q[2]===0x80){err('mq suback');return bad();}if(res&&host) return probe();ok();return;}// SUBACK
        if(ty===13){pW=0;return;}// PINGRESP
        if(ty===3){const n=q[0]<<8|q[1],u=q.slice(2 + n + ((h>>1&3)?2:0));if(u[0]!==1||u.length<29||!K) return;const d=crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(1,13)},K.k,u.subarray(13));rq=rq.then(()=>d).then(x=>{want&&rx(TD.decode(x));},()=>{});}// PUBLISH (QoS 0 구독 — 혹시 1 이면 번호 2바이트를 건너뜀) · 풀리지 않는 통 (다른 열쇠 · 쓰레기) 은 버림 · 받은 차례대로
     };
      me.onopen=()=>{if(ws===me) raw(me,mpk(0x10,cat(mstr('MQTT'),[4,2,0,MKA],mstr(cid))));};// CONNECT (깨끗한 세션 · keepalive 30초)
      me.onclose=()=>bad();
      me.onmessage=e=>{
        if(ws!==me||!(e.data instanceof ArrayBuffer)||me._z) return;// _z: 시험 좀비 (PINGRESP 도 안 옴)
        rb=rb.length?cat(rb,new Uint8Array(e.data)):new Uint8Array(e.data);
        for(;;){// 한 WebSocket 통에 여러 패킷 · 패킷 하나가 여러 통에 나뉘어도
          let i=1,n=0,m=1,b=0;
          do {if(i>=rb.length) return;b=rb[i++];n+=(b&127)*m;m*=128;} while(b&128&&i<5);
          if(rb.length<i + n) return;
          const h=rb[0],q=rb.subarray(i,i + n);rb=rb.subarray(i + n);
          pk(h,q);if(ws!==me) return;
        }
     };
    }
    function redial(){if(!want||lost||ws&&ws.readyState===0) return false;const w=ws;ws=null;up=0;prb=0;drop(w);dial(null,null);return true;}
    return {tag:'m' + ix,grp:'mq',redial,zb(){ws&&(ws._z=1);},
      open(i,t,r,h){id=i;rm=String(r||'');host=!!h;want=1;lost=0;return mqKey(gm(i) + '/' + rm).then(k=>{K=k;return want?new Promise((res,rej)=>dial(res,rej)):Promise.reject({why:'net'});},e=>{err('mq key ' + (e&&e.message||e));return Promise.reject({why:'net'});});},// 방 열쇠를 만든 뒤 연결 (crypto.subtle 이 없으면 이 길은 안 씀)
      send:snd,onmsg(f){onm=f;},ondown(f){ondown=f;},onsp(f){onsp=f;},
      ping(n){return !!up&&pub(tpc(id,K),{type:'CANDIDATE',src:id,dst:id,payload:{sp:n}});},// 자기 확인: 내 주제로 보냄 (MQTT 3.1.1 은 구독한 나에게도 돌려줌)
      tick(t){if(!up||!ws) return;if(pW&&t - pW>MPW){err('mq ping ' + ix);const w=ws;ws=null;up=0;drop(w);want&&ondown();return;}if(t - pT>=MPI){pT=t;pW=pW||t;raw(ws,new Uint8Array([0xC0,0]));}},// PINGREQ 15초마다 · PINGRESP 가 10초 안 오면 끊긴 것
      close(){want=0;const w=ws;ws=null;up=0;if(w&&w.readyState===1) raw(w,new Uint8Array([0xE0,0]));drop(w);},// DISCONNECT
      get ok(){return !!up&&!!ws&&ws.readyState===1;},get buf(){return ws?ws.bufferedAmount:0;},get dead(){return !!lost;}};
  }
  const sigs={peerjs:mkPeerJS,mqtt:mkMQTT};

  /* ── 신호 묶음: 길 여럿을 하나처럼 — 방장은 모든 길에서 듣고 · 제안 · 떠남은 모든 길로 · 답은 들어온 길로 · 그 밖은 그 사람이 가장 최근에 들린 길로 (all: 들린 길 모두로) ── */
  function mkHub(){
    const Lp=[],S=new Map(),H=new Map(),OS=new Set();let onm=()=>{},ondn=()=>{},onst=()=>{},onup=()=>{},closed=0,opened=0;// OS: 받은 제안 src|연결 번호 (몇 사람이 닿았는지 — 같은 제안이 여러 길 · 다시 와도 하나)
    try {PJ&&Lp.push(sigs.peerjs());} catch (e){err('pj ' + e);}
    MQ().forEach((u,i)=>{try {Lp.push(sigs.mqtt(u,i));} catch (e){err('mq ' + e);}});
    const st=()=>{closed||onst();};
    const kf=x=>String(x).replace(/^[a-z0-9]+?(g?)-/i,'$1-');// 들린 길 표의 열쇠: 게임 머리 (skw2 · tkw3) 를 뗀 번호 (TKW 는 길 안에서 번호가 바뀌므로)
    const seen=(m,p)=>{if(typeof m.src!=='string'||!m.src) return;const k=kf(m.src);let h=H.get(k);
      if(m.type==='EXPIRE'||m.type==='LEAVE'){h&&h.delete(p.tag);return;}// 서버가 그 길에는 상대가 없다고 함
      if(!h){H.size>300&&H.delete(H.keys().next().value);H.set(k,h=new Map());}h.set(p.tag,now());};
    const mark=(p,u)=>{const s=S.get(p),t=now();if(u&&!s.up){Object.assign(s,{up:1,was:1,at:t,tr:0,o:1,wk:1});st();closed||onup(p.tag);}else if(!u&&s.up){s.up=0;s.spT=0;s.rdAt=t + 1000;st();}};
    const BK=s=>1000*(s.was?Math.min(15,2 ** Math.min(s.tr,4)):Math.min(60,15*2 ** Math.min(s.tr,2)));// 다시 연결 간격: 붙어 있던 길 1 · 2 · 4 · 8 · 15초 / 처음부터 안 되던 길 15 · 30 · 60초
    for(const p of Lp){
      const s={o:0,up:0,was:0,at:0,spT:0,spN:0,spL:0,spOK:0,miss:0,nosp:0,rd:0,tr:0,rdAt:0,wk:1};S.set(p,s);// o: 첫 연결 0 아직 · 1 됨 · -1 안 됨 · -2 코드가 이미 있음 / 끝난 길
      p.onmsg(m=>{
        if(closed||!m||typeof m!=='object') return;if(DR[m.type]>0){DR[m.type]--;return;}// 시험: 이 종류 n 통을 버림
        m.via=p.tag;seen(m,p);
        if(m.type==='OFFER'){const k=m.src + '|' + (m.payload||{}).connectionId;D.oall++;if(!OS.has(k)){OS.size>500&&OS.clear();OS.add(k);D.oin++;}}// oin: 닿은 제안 (다른 것만) · oall: 받은 통 모두
        onm(m);
     });
      p.ondown(()=>{if(closed) return;mark(p,0);ondn(p.tag);});
      p.onsp(()=>{s.spT=0;s.miss=0;s.spOK=now();});
    }
    function tick(t){// 시계 (0.5초): 심장 박동 · 자기 확인 · 끊긴 길 다시 연결
      if(closed) return;
      for(const p of Lp){
        const s=S.get(p);try {p.tick(t);} catch (e){err('tick ' + e);}
        if(p.dead&&s.o!==-2){s.o=-2;mark(p,0);st();}
        if(p.ok){
          mark(p,1);
          if(s.spT){if(t - s.spT>SPW){s.spT=0;s.miss++;D.spm++;if(s.spOK){err('selfping ' + p.tag);mark(p,0);s.rdAt=t + BK(s);p.redial()&&(s.rd++,D.rd++);}else if(s.miss>=3) s.nosp=1;}}// 내 번호로 보낸 통이 안 돌아옴: 한 번이라도 돌아온 적 있는 길이면 다시 연결 (자기에게 보내기를 안 해 주는 서버면 세 번 뒤 그만)
          else if(!s.nosp&&(s.wk||t - s.spL>=SPI)){s.wk=0;s.spL=t;p.ping(++s.spN)&&(s.spT=t);}
        }else{
          mark(p,0);
          if(opened&&s.o!==0&&s.o!==-2&&t>=s.rdAt){s.rdAt=t + BK(s);try {p.redial()&&(s.tr++,s.rd++,D.rd++);} catch (e){err('redial ' + e);}}
        }
      }
    }
    function open(id,tk,rm,h){// h: 방장 (모든 길이 답하거나 2.5초 · 어느 길이든 코드가 이미 있으면 'taken') · 손님은 첫 길이 열리면 바로
      opened=1;CK.on(tick);
      if(!Lp.length) return Promise.reject({why:'net'});
      return new Promise((res,rej)=>{
        let done=0,f1=0;const fin=(f,x)=>{if(!done){done=1;clearInterval(iv);f(x);}};
        const chk=()=>{if(done) return;if(closed) return fin(rej,{why:'net'});const V=Lp.map(p=>S.get(p).o),ok=V.includes(1);
          if(h&&V.includes(-2)) return fin(rej,{why:'taken'});
          if(ok&&(!h||!V.includes(0)||now() - f1>=2500)) return fin(res);
          V.includes(0)||fin(rej,{why:V.includes(-2)?'taken':'net'});};
        const iv=setInterval(chk,250);
        for(const p of Lp){const s=S.get(p);
          p.open(id,tk,rm,h).then(()=>{if(closed) return;s.o=1;f1=f1||now();mark(p,1);chk();},e=>{if(closed) return;s.o=e&&e.why==='taken'?-2:-1;s.rdAt=now() + BK(s);st();chk();});}
      });
    }
    function send(dst,type,payload,via,all){
      const P=Lp.filter(p=>p.ok);let n=0;
      if(via){const p=P.find(q=>q.tag===via);if(p&&p.send(dst,type,payload)) return 1;}
      if(type!=='OFFER'&&type!=='LEAVE'){const h=H.get(kf(dst));if(h){const Q=P.filter(p=>h.has(p.tag)).sort((a,b)=>h.get(b.tag) - h.get(a.tag));for(const p of all?Q:Q.slice(0,1)) p.send(dst,type,payload)&&n++;if(n) return n;}}// 그 사람이 들린 길 (가장 최근 것부터)
      for(const p of P) p.send(dst,type,payload)&&n++;// 아직 들린 적 없음 · 들린 길이 모두 끊김 → 열린 길 모두로
      return n;
    }
    const gs=g=>{const Q=Lp.filter(p=>p.grp===g);if(!Q.length) return 0;if(Q.some(p=>p.ok)) return 1;return Q.every(p=>{const s=S.get(p);return s.o<0||s.was;})?-1:0;};
    const ps=p=>{const s=S.get(p);return p.ok?1:s.o<0||s.was?-1:0;};// 길 하나: 1 열림 · -1 안 됨 / 끊김 · 0 잇는 중
    return {open,send,
      onmsg(f){onm=f;},ondown(f){ondn=f;},onstate(f){onst=f;},onup(f){onup=f;},
      close(){if(closed) return;closed=1;CK.off(tick);for(const p of Lp) try {p.close();} catch (e){}},
      wake(){if(closed) return;for(const p of Lp){const s=S.get(p);s.wk=1;s.rdAt=Math.min(s.rdAt,now());}tick(now());},// 화면이 다시 보임 · 인터넷이 돌아옴: 바로 자기 확인 · 끊긴 길은 바로 다시 연결
      pv:()=>({pj:gs('pj'),mq:gs('mq')}),
      has:dst=>{const h=H.get(kf(dst));return !!h&&Lp.some(p=>p.ok&&h.has(p.tag));},// 그 사람이 열린 길에서 들린 적 있음
      ups:()=>Lp.filter(p=>p.ok).map(p=>({tag:p.tag,grp:p.grp,at:S.get(p).at})),
      health(){if(closed) return null;const any=Lp.some(p=>p.ok),bad=Lp.some(p=>{const s=S.get(p);return s.was&&s.o!==-2&&!p.ok;});return any&&!bad?null:{k:any?'warn':'bad',s:Lp.map(p=>p.tag + mk(ps(p))).join(' ') + ' · in ' + D.oin};},// 붙어 있던 길이 끊겨 다시 잇는 중 (처음부터 막힌 길은 말하지 않음) · s 예: 'pj✓ m0✗ m1✓ · in 2'
      zb:t=>{const p=Lp.find(q=>q.tag===t);p&&p.zb&&p.zb();},// 시험: 그 길의 지금 소켓을 좀비로
      hs:()=>Lp.map(p=>{const s=S.get(p);return {p:p.tag,up:p.ok?1:0,o:s.o,sp:s.spOK?Math.round((now() - s.spOK)/1000):-1,ms:s.miss,rd:s.rd,ns:s.nosp};}),// 길마다: 열림 · 첫 연결 · 마지막 자기 확인 (초 전) · 놓침 · 다시 연결 · 자기 확인 그만
      get ok(){return Lp.some(p=>p.ok);},get buf(){let b=0;for(const p of Lp) p.ok&&(b=Math.max(b,p.buf|0));return b;}};
  }

  /* ── 상태 ── */
  let st='off',role=null,code='',pid=-1,sig=null,timer=0,tok='',hv='';
  const R={st:'lobby',roster:[]};// 방 (참가자 · 'lobby' | 'play')
  const P=new Map();// 방장: pid → 손님 {pid,cs,tok,pc,ctl,snap,st,last,rtt,src,cid,cq,open}  · 손님: 0 → 방장
  const toks=new Map(),kicked=new Set(),late=new Map(),admitted=new Set(),OF=new Map();// 방장: 임시 값 → pid (다시 참가) · 내보낸 사람 · 참가 요청 · 들여보낼 사람 · 받은 제안 src|연결 번호 → {a: 보낸 답 (없으면 만드는 중), v: 들어온 길들}
  let gen=0;// 판 번호: reset 마다 +1 (await 뒤에 바뀌었으면 그만)
  let snapper=null,inputer=null,onB=[],hostT=0,lostT=0,pg=0,png=[],off=0,rtt0=0,quick=0,wjoin=null,gpc=null,cand=new Map(),nr=0;// nr: 이 참가에서는 제안을 다시 보내지 않음 (옛 방장을 만남)
  const set=s=>{if(st!==s){st=s;emit('state',s);}};
  const RES=new Set(['room','state','late','deny','closed','hostlost','hostback','join','leave','lost','wait','admit','sigdown','health']);// 내부 이벤트 — 상대가 보낸 ctl 로는 못 부름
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
  const b64=b=>{const u=b instanceof ArrayBuffer?new Uint8Array(b):new Uint8Array(b.buffer,b.byteOffset,b.byteLength);let s='';for(let i=0;i<u.length;i+=4096) s+=String.fromCharCode.apply(null,u.subarray(i,i + 4096));return btoa(s);};
  const ub64=s=>{const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++) u[i]=t.charCodeAt(i);return u.buffer;};
  function rraw(peer,o){// 우회 한 통: 받은 ctl 번호(a)를 늘 붙임
    const s=peer.rs,R=peer.R;if(!s||!s.ok) return false;
    o.rc=peer.cid;if(R){o.a=R.is;R.ia=R.is;R.lt=now();}
    D.rtx++;return s.send(peer.src,'CANDIDATE',o,null,o.r!=='b'&&o.r!=='k');// 사진 · 받았다는 답은 한 길 · ctl · 닫기 · '!' 는 들린 길 모두로 (겹친 묶음은 번호로 버림)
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
    peer.rqT=now();peer.qn=(peer.qn|0) + 1;sig&&sig.send(peer.src,'CANDIDATE',{rc:peer.cid,r:'?'},null,1);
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
  const nc=(peer,c)=>{const k=c&&c.candidate;if(!k) return 1;const s=peer.cS||(peer.cS=new Set());if(s.has(k)) return 0;s.size<200&&s.add(k);return 1;};// 같은 후보가 여러 신호 길로 와도 한 번만
  function close1(peer){try {peer.ctl&&peer.ctl.close();} catch (e){}try {peer.snap&&peer.snap.close();} catch (e){}try {peer.pc&&peer.pc.close();} catch (e){}peer.open=0;}

  function mkS(f){// 신호 묶음 하나 = 그 판의 것만 처리 (나간 뒤 80ms 안에 온 것 · 다시 참가 전 옛 소켓의 EXPIRE 는 버림 — 닫힌 방장에게 온 참가 제안에는 '방이 닫힘')
    const s=mkHub();
    s.onmsg(m=>{if(s===sig) return f(m);if(m.type==='OFFER'&&!m.dn&&f===hostSig) s.send(m.src,'ANSWER',{connectionId:String((m.payload||{}).connectionId||''),deny:'closed'},m.via);});
    s.onstate(()=>{if(s===sig){J.pv=s.pv();emit('health');}});
    s.onup(tag=>{const g=gpc;if(s!==sig||role!=='guest'||!g||!g.op||g.dead||J.ans>0||R.wait) return;g.pc&&g.pc.localDescription&&(g.op.sdp=sdp(g.pc.localDescription));s.send(g.src,'OFFER',g.op,tag);});// 늦게 열린 길로도 같은 제안
    return s;
  }

  /* ── 방장 ── */
  async function create(){
    if(st!=='off') leave('re');
    if(!ok()) throw {why:'nodev'};
    role='host';pid=0;tok=tok0();set('sig');dz();J=J0();R.st='lobby';P.clear();toks.clear();kicked.clear();late.clear();admitted.clear();OF.clear();
    sig=mkS(hostSig);
    let e0=null;const my=gen;
    for(let i=0;i<5;i++){
      code=rnd(6);const s0=sig;
      try {await s0.open('skw2-' + code,tok,code,1);e0=null;} catch (e){e0=e;J.pv=s0.pv();s0.close();}
      if(my!==gen){s0.close();throw {why:'re'};}// 기다리는 사이에 나감 · 다른 방
      if(!e0||e0.why!=='taken') break;
      sig=mkS(hostSig);// 이미 쓰는 코드 (어느 길에서든) → 다른 코드로 (5번까지)
    }
    if(e0){const [o,os]=reset();os&&os.close();set('off');J.sig=-1;throw Object.assign({},e0.why==='taken'?e0:{why:'sig'},{dg:dline()});}// 신호 서버에 못 닿음 (모든 길)
    J.sig=1;J.pv=sig.pv();sig.ondown(()=>emit('sigdown'));
    set('room');pump(1);ss.set({role:'host',code,tok});roster();
    return code;
  }
  function hostSig(m){
    const p=m.payload||{},src=m.src;
    if(m.type==='OFFER'){if(m.dn) return;return offer(m).catch(e=>{err('offer ' + (e&&e.message||e));herr(m);});}// dn: TKW 문이 이미 거절함 (세기만)
    if(m.type==='CANDIDATE'){
      if(p.rc!=null) return rhost(m);// 우회 한 통
      const peer=[...P.values()].find(q=>q.src===src&&q.cid===p.connectionId);
      if(peer&&peer.rd){peer.pc&&P2P&&nc(peer,p.candidate)&&addC(peer.pc,p.candidate);}else {cand.size>200&&cand.clear();const k=src + '|' + p.connectionId,q=cand.get(k)||[],c=p.candidate;q.length<60&&!q.some(x=>x&&c&&x.candidate===c.candidate)&&q.push(c);cand.set(k,q);}// 연결을 만들기 전 · 원격 설명 전: 모아 둠 (여러 길로 온 같은 후보는 하나)
      return;
   }
    if(m.type==='EXPIRE'){if(sig&&sig.has(src)) return;for(const q of P.values()) if(q.src===src&&q.R) q.R.hold=now() + 2000;return;}// 우회 손님이 신호 서버에 잠깐 없음 → 2초 쉼 (ctl 은 다시 보냄 · 다른 길에서 들리면 그 길로)
    if(m.type==='LEAVE'){for(const peer of P.values()) if(peer.src===src&&(!peer.open||peer.st==='conn')) gone(peer,'leave');late.delete([...late.keys()].find(k=>late.get(k).src===src));}
  }
  async function offer(m){
    const p=m.payload||{},h=p.hello||{},src=m.src,cid=String(p.connectionId||''),k0=src + '|' + cid,o0=OF.get(k0);
    if(o0){D.odup++;o0.v.add(m.via);o0.a&&sig&&sig.send(src,'ANSWER',o0.a,m.via);return;}// 같은 제안이 다시 (손님이 다시 보냄 · 다른 길로도 옴): 저장한 같은 답을 그 길로 — 손님을 둘 만들지 않음
    OF.size>=200&&OF.delete(OF.keys().next().value);OF.set(k0,{a:null,v:new Set([m.via])});
    const no=(why,x)=>{D.deny.push(why);cand.delete(k0);ansTo(src,cid,Object.assign({connectionId:cid,deny:why,hv:ver(),hp:PROTO},x));emit('deny',{why,v:h.v});};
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
    pc.onicecandidate=e=>{P2P&&e.candidate&&sig&&sig.send(src,'CANDIDATE',{candidate:cj(e.candidate),connectionId:cid},null,1);};// 손님이 들린 길 모두로 (한 길이 한쪽으로만 막혀도)
    const my=gen;await pc.setRemoteDescription(p.sdp);if(my!==gen||peer.dead||peer.pc!==pc) return;peer.rd=1;
    const k=src + '|' + cid;if(P2P) for(const c of cand.get(k)||[]) nc(peer,c)&&addC(pc,c);cand.delete(k);
    const a=await pc.createAnswer();await pc.setLocalDescription(a);
    if(my!==gen||peer.dead||!sig||peer.pc!==pc) return;
    ansTo(src,cid,{sdp:sdp(pc.localDescription),connectionId:cid,slot:id});
    roster();
  }
  function ansTo(src,cid,a){// 답을 저장하고 그 제안이 들어온 길마다 보냄
    const k=src + '|' + cid,o=OF.get(k)||{v:new Set()};a.dd=1;o.a=a;OF.set(k,o);// dd: 같은 제안에는 같은 답 (2.12.4 · TKW 1.0.4 방장 — 옛 게임은 모르는 칸이라 무시)
    if(!sig) return;if(o.v.size) for(const v of o.v) sig.send(src,'ANSWER',a,v);else sig.send(src,'ANSWER',a);
  }
  function herr(m){// 방장 쪽에서 연결을 만들다 막힘 (브라우저 오류 등) → 손님이 30초 기다리지 않게 바로 알림
    const p=m.payload||{},src=m.src,cid=String(p.connectionId||''),o=OF.get(src + '|' + cid);
    if(role!=='host'||!sig||o&&o.a) return;
    const peer=[...P.values()].find(q=>q.src===src&&q.cid===cid);peer&&peer.st==='conn'&&gone(peer,'err');
    ansTo(src,cid,{connectionId:cid,deny:'herr',hv:ver(),hp:PROTO});
  }
  function admit(tk,yes){// 시작한 방의 참가 요청: 들어오게 하기 (손님이 OFFER 를 다시 보냄) · 거절
    const q=late.get(tk);if(!q||role!=='host') return false;
    late.delete(tk);
    if(yes){admitted.add(tk);sig&&sig.send(q.src,'ANSWER',{connectionId:q.cid,admit:1,dd:1},null,1);}
    else sig&&sig.send(q.src,'ANSWER',{connectionId:q.cid,deny:'declined',dd:1},null,1);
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
    role='guest';code=c;tok=tok0();set('sig');dz();J=J0();nr=0;
    return new Promise((res,rej)=>{
      wjoin={res,rej,t:setTimeout(()=>fail({why:why0()}),JT)};
      sig=mkS(guestSig);pump(1);// 펌프: 제안 다시 · 우회 부탁 · 다시 보냄 (방에 들기 전에도)
      const my=gen,s0=sig;
      s0.open('skw2g-' + rnd(12),tok,c,0).then(()=>{if(my===gen&&sig===s0){J.sig=1;J.pv=s0.pv();offer2().catch(()=>my===gen&&fail({why:'net'}));}else s0.close();},e=>{if(my===gen&&sig===s0){J.sig=-1;J.pv=s0.pv();fail(e&&e.why==='taken'?{why:'net'}:{why:'sig'});}else s0.close();});// 첫 길이 열리면 바로 제안 (늦게 열리는 길로는 onup 이 같은 제안)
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
    const peer=gpc={pid:0,cs:csOf(0),src:'skw2-' + code,cid,st:'conn',last:now(),rtt:0,open:0,rd:0,cq:[],ot:now(),ort:0,op:null,aT:0};// op: 보낸 제안 (다시 보낼 때 그대로) · aT: 답을 받은 때
    Object.assign(J,{ans:0,av:'',p2p:0,rly:0,c:{host:0,srflx:0,relay:0,prflx:0}});
    P.clear();P.set(0,peer);chans(pc,peer);
    pc.onicecandidate=e=>{const c=e.candidate;if(!c) return;const k=ctype(c);k&&J.c[k]++;P2P&&sig&&sig.send(peer.src,'CANDIDATE',{candidate:cj(c),connectionId:cid},null,1);};// 우회를 부탁한 뒤에도 ('!' 전까지는 직접 연결도 살아 있음) · 방장이 들린 길 모두로 (아직이면 열린 길 모두로)
    const my=gen;const o=await pc.createOffer();await pc.setLocalDescription(o);
    if(my!==gen||peer.dead||peer.rq) return;
    peer.ot=peer.ort=now();peer.op={sdp:sdp(pc.localDescription),type:'data',connectionId:cid,hello:{v:ver(),p:PROTO,tok,lang:G.lang||'ko'}};
    sig&&sig.send(peer.src,'OFFER',peer.op);// 열린 길 모두로
  }
  const gv=m=>m.via==='pj'?'pj':m.via?'mq':'';// 답이 온 길 (진단 ANS✓(mq))
  function guestSig(m){
    const p=m.payload||{},peer=gpc;
    if(m.type==='EXPIRE'||m.type==='LEAVE'){// PeerJS 서버: 방장 번호가 거기 없음
      if(sig&&sig.has(m.src)) return;// 방장이 다른 길에서 들림 → 그 길로
      if(peer&&peer.rl){peer.R&&(peer.R.hold=now() + 2000);peer.ex=1;return;}// 이미 우회 중이면 방장이 잠깐 없음 → 2초 쉼 (참가 시간이 끝날 때까지 안 돌아오면 'nf')
      if(R.wait) return;
      if(!peer) return fail({why:'nf'});
      peer.ex=1;J.ans>0||peer.exT||(peer.exT=now());return;// 아직 대답 없음: 다른 길(MQTT)도 4초 안에 대답이 없으면 '방을 찾을 수 없음' (펌프가 봄 · 다른 길이 없으면 바로)
   }
    if(m.type==='CANDIDATE'&&p.rc!=null) return rguest(m);// 우회 한 통
    if(!peer||p.connectionId!==peer.cid) return;
    if(m.type==='ANSWER'){
      if(p.deny){
        if(peer.ra&&p.deny!=='closed'||R.wait&&p.deny==='started'){D.adup++;return;}// 이미 받은 답 (같은 답이 다른 길로 또 옴 · 옛 방장이 다시 온 제안에 한 거절)
        if(p.deny==='started'){R.wait=1;J.ans=1;J.av=gv(m);peer.ex=peer.exT=0;emit('wait');if(wjoin){clearTimeout(wjoin.t);wjoin.t=setTimeout(()=>fail({why:'noadmit'}),600000);}return;}// 시작한 방: 방장이 들여보내 줄 때까지 (10분 — 방장은 대답했으니 ANS✓)
        if(p.deny==='full'&&!p.dd&&peer.ort>peer.ot){peer.fd||(peer.fd=setTimeout(()=>{if(gpc===peer&&wjoin&&!peer.ra){hv=p.hv;fail({why:'full',hv:p.hv,v:ver()});}},3000));return;}// 옛 TKW 방장 (1.0.3): 다시 보낸 같은 제안에 '가득 참' 이 첫 제안의 답보다 먼저 올 수 있음 → 3초 안에 답이 오면 그대로 참가
        hv=p.hv;return fail({why:p.deny,hv:p.hv,v:ver()});
     }
      if(p.admit){if(!R.wait){D.adup++;return;}R.wait=0;emit('admit');if(wjoin){clearTimeout(wjoin.t);wjoin.t=setTimeout(()=>fail({why:why0()}),JT);}offer2().catch(e=>fail({why:'net'}));return;}// 들여보내 줌은 한 번만 (여러 길로 같이 옴)
      if(p.sdp&&peer.pc){
        const sd=String(p.sdp.sdp||'');
        if(peer.ra){D.adup++;if(!p.dd&&!peer.dd&&!nr&&wjoin&&sd!==peer.as){nr=1;D.heal++;offer2().catch(()=>fail({why:'net'}));}return;}// 같은 답은 버림 · 옛 방장 (dd 없음) 이 다시 보낸 제안을 '다시 참가' 로 보고 새 연결로 바꿈 (답이 다름) → 새 연결 번호로 한 번 더 제안 (이번에는 다시 보내지 않음)
        peer.ra=1;peer.dd=!!p.dd;peer.as=sd;peer.aT=now();peer.ex=peer.exT=0;J.ans=1;J.av=gv(m);const pc=peer.pc;pc.setRemoteDescription(p.sdp).then(()=>{if(peer.pc!==pc) return;peer.rd=1;if(P2P) for(const c of peer.cq) addC(pc,c);peer.cq=[];},e=>{err('ans ' + e);peer.pc===pc&&fail({why:'net'});});}
      return;
   }
    if(m.type==='CANDIDATE'&&peer.pc&&P2P&&nc(peer,p.candidate)){if(peer.rd) addC(peer.pc,p.candidate);else peer.cq.length<60&&peer.cq.push(p.candidate);}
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
  let pt=0,rt=0,pgT=0,lastT=0;
  const tickS=()=>{try {tick();} catch (e){G.err('[net] pump ' + (e.stack||e));}},nudge=t=>{timer&&t - lastT>1000&&tickS();};// 뒤 탭에서 펌프가 1초 넘게 멈춤 → 시계가 한 번 돌림
  function pump(on){
    if(!on){clearInterval(timer);timer=0;CK.off(nudge);return;}
    if(timer) return;
    timer=setInterval(tickS,50);CK.on(nudge);
  }
  function tick(){
    const t=now();pt++;lastT=t;
    for(const p of [...P.values()]) p.R&&rtick(p,t);
    if(role==='guest'&&wjoin&&!R.wait){const g=gpc;if(g&&!g.dead){
      if(g.op&&RTY&&!nr&&!(J.ans>0)&&t - g.ot>=OR0&&t - g.ort>=ORI&&sig){g.ort=t;D.ors++;g.pc&&g.pc.localDescription&&(g.op.sdp=sdp(g.pc.localDescription));sig.send(g.src,'OFFER',g.op);}// 4초 대답 없음 → 3초마다 같은 제안 (같은 연결 번호 · 그때까지 모은 후보가 실린 SDP)
      if(g.exT&&!(J.ans>0)){const u=sig?sig.ups().filter(x=>x.grp!=='pj'):[];if(u.every(x=>t - Math.max(g.ot,x.at)>=EXW)) return fail({why:'nf'});}// PeerJS 에 방장 없음 · 다른 길도 4초 동안 대답 없음 = 방을 찾을 수 없음
      if(!g.open&&!g.rl&&J.ans>0&&RLY&&(g.rq?t - g.rqT>1500:g.pf||t - Math.max(g.ot,g.aT)>RT)) ask(g);// 직접 연결이 답 뒤 7초 안에 안 열림 (또는 실패) → 우회 부탁
    }}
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
    gen++;pump(0);sig=null;P.clear();gpc=null;cand.clear();late.clear();admitted.clear();OF.clear();
    for(const p of old) p.dead=1;
    role=null;code='';pid=-1;R.st='lobby';R.roster=[];R.wait=0;png=[];off=0;rtt0=0;lostT=0;quick=0;
    return [old,os];
  }
  function leave(why='leave',quiet){
    if(!role&&st==='off') return;
    const was=role,w=wjoin,g=gpc;wjoin=null;
    if(!quiet) for(const p of P.values()) tx(p,{t:'bye',why:was==='host'?'close':'leave'});
    if(was==='guest'&&sig&&g&&!g.open) sig.send(g.src,'LEAVE',{});
    if(was==='host'&&sig) for(const q of late.values()) sig.send(q.src,'ANSWER',{connectionId:q.cid,deny:'closed',dd:1},null,1);// 기다리던 참가 요청에게 방이 닫혔다고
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
  document.addEventListener('visibilitychange',()=>{document.visibilityState==='visible'&&sig&&sig.wake();});addEventListener('online',()=>{sig&&sig.wake();});// 다시 보임 · 인터넷이 돌아옴: 신호 길마다 바로 자기 확인 (잠든 노트북 · 가려진 탭 뒤 죽은 소켓)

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
    diag:()=>JSON.parse(JSON.stringify(Object.assign({mode:mode()},J,{oin:D.oin,oall:D.oall,odup:D.odup,ors:D.ors,adup:D.adup,heal:D.heal,rd:D.rd,spm:D.spm,hs:sig?sig.hs():null}))),dline,get mode(){return mode();},// hs: 신호 길마다 상태 (방장 · 우회 손님)
    dup:(s,c)=>role==='host'&&OF.has(s + '|' + String(c==null?'':c)),health:()=>role==='host'&&sig&&st==='room'?sig.health():null,// dup: 이미 받은 제안 (TKW 문이 다시 거르지 않게) · health: 방장 방 화면 한 줄 {k: 'warn' | 'bad', s}
    T:loc?{bh(g,on){on?BH.add(g):BH.delete(g);},wake:()=>sig&&sig.wake(),zombie:t=>sig&&sig.zb(t),drop(ty,n){DR[ty]=n|0;}}:undefined,// 시험 (localhost): 그 길로 오는 통 버림 · 깨우기 · 그 길의 지금 소켓을 좀비로 · 받은 그 종류 n 통 버림
    late:()=>[...late.entries()].map(([k,v])=>({tok:k,cs:v.cs}))};
  G.register('net',{init(){}},'story');
}
