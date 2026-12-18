'use strict';
/* CREDITS — 엔딩 크레딧: 스토리 5 결말(3인칭 장면) 뒤 (캠페인의 끝) · 홈의 '크레딧' 버튼 (엔딩을 본 사람만 — mod_story)
   G.credits.play({from:'s5'|'home', end:'good'|'bad' (쓰러진 이들 · 기본 good), onEnd(skipped)}) → true (시작함) · stop() 조용히 치움(onEnd 없음 · 음악은 부른 쪽이) · skip() 건너뛰기(onEnd(true)) · on · S · D(시험용)
   내용은 대본(story1~5.txt)과 게임 코드에서 나온 사실만 — 새 사건 · 대사 · 설정을 만들지 않는다:
     제목 · 개발사(CLKKY STUDIO 로고 — 보내 준 그림 그대로: mod_logo 의 G.logo.clkky) · 만든 사람 · 이야기 5편(장 넘김 카드와 같은 글자: G.story.CH — 편 이름은 아랫줄로) · 등장인물(계급은 게임 표기 · 나오는 이야기 · 플레이어) · 쓰러진 이들(대본에 죽는다고 적힌 인물만)
     · 등장 무기(게임 표시 이름: G.arms.W[id].n) · 만든 방법 · 영감을 받은 작품(제작자가 정한 고지 문구 그대로 — 비상업 독립 창작물 · 원작 제작사와 무관 · 상표/저작권 고지) · 감사 인사
   글자는 한국어로 두고 영어는 mod_i18n 사전(mod_i18n.js · mod_en5.js)이 바꾼다 (DOM 글자 → 자동).
   스크롤은 transform 만 (매 프레임 레이아웃 없음 — 높이는 시작 · 창 크기 · 언어가 바뀔 때만 잼). 타이머(setTimeout) 없음 — 모두 update 에서.
   조작: Space · Tab 또는 화면 · 마우스를 누르고 있기 = 4배 빨리 · Esc · Enter · '건너뛰기 ▸' = 끝 (스토리 5 = 끝 카드, 홈 = 홈 그대로)
     · Android 뒤로 가기: 스토리 5 = 일시정지 메뉴 (다른 장면과 같음 — mod_touch) · 홈 = 건너뛰기 (G.story.back)
   휴대폰을 세로로 돌리면("가로로 돌려 주세요" 화면) 멈춤 — 스토리 5 는 G.paused (일시정지 경로), 홈에서 연 크레딧은 여기서 (진행 중인 스토리가 없어 G.desktop.hold 가 멈추지 않음)
   홈에서 열면(.h) 뒤 배경이 거의 불투명 (처음 화면 비행 장면 위 — 결말 장면을 비추는 반투명 막 대신) */
{
  const SCROLL=95,DEC=6,HOLD=4.5,OUT=2.6,IN=2.2;// 초 (만든 사람들 칸이 늘어 75 → 95 — 글자가 지나가는 빠르기는 예전과 비슷): 스크롤(끝 DEC 초 동안 감속해 마지막 줄이 화면 가운데에 멈춤) · 멈춤 · 검게 · 처음 검은 막이 걷힘 → 모두 ≈ 102초
  // 스크롤 거리는 잰 높이(measure: 글자 기둥 맨 위 → .ty 가운데)라 섹션을 더해도 시간은 그대로 (조금 빨라질 뿐) · .ty 위 60vh 틈 덕분에 마지막 섹션(영감을 받은 작품)은 멈춤 전에 화면 위로 다 지나감
  const S={on:0,from:'',end:'good',t:0,ff:1,hold:0,dirty:1,y0:0,y1:0,out:0,ty:'',fo:'',onEnd:null};
  const D={plays:0,ends:[],maxFF:1,measures:0};// 시험용
  let el=null,col=null,fd=null,last=null,ui=null,sw='';// sw: 건너뛰기에 쓴 키 — 손을 뗄 때까지 그 키의 자동 반복을 뒤 화면(끝 카드 · 처음 화면)에 넘기지 않음
  const cl=G.clamp;

  /* ── 내용 (대본 · 코드에서 확인한 사실) ── */
  const CH0=['스토리 1 — 서강시 : 전쟁의 시작 · 대한민국편','스토리 2 — 북한 마을 : 5일전으로 · 조선민주주의인민공화국편','스토리 3 — 북한 주석궁 : 다시 지금 북한으로 · 조선민주주의인민공화국편',
    '스토리 4 — 폐허가 된 서강 : 고혁명의 배신 · 대한민국편','스토리 5 — 주석궁 외부, 폐허가 된 서강시 : 복수 · 대한민국편'];// G.story.CH 가 없을 때만 (같은 글자)
  // 등장인물 [이름(게임 표기 계급), 나오는 이야기, 플레이어?, 덧붙임(아랫줄)]
  //   나오는 이야기 = 그 이야기 장면에 있는 인물: 이름 있는 인물은 대본(대사 · 지문 · 해설)에 그 이야기에서 이름이 나올 때만 (코드의 변수 이름 · 생김새 번호는 근거로 쓰지 않음 — 스토리 4 분대는 대본에 '특전사들'뿐)
  //   · 이름 없는 무리(병사 · 부하 · 승객 · 마을 사람)는 이야기 코드가 화면에 세우는 이야기도 · 장면에 없이 뉴스 · 해설로만 언급되면 덧붙임 (리충성 · 김준호)
  const CAST=[
    ['대한민국 국군',[['김민철 하사','1 · 4 · 5',1],['마스크 대령','1 · 4 · 5'],['박창원 중위','1 · 4 · 5'],['이자용 병장','1 · 5'],['신영호 상병','1 · 5'],['김전부 일병','1']]],
    ['조선민주주의인민공화국',[['리충성 최고령도자','3',1,'스토리 1 · 2 · 4 는 뉴스 · 해설로만 언급'],['동무','2',1],['리옥선','2 · 3 · 4 · 5'],['고혁명','2 · 3 · 4 · 5'],['고위간부들','3'],['리옥선의 부하들','3 · 5'],['고혁명의 부하들','4 · 5'],
      ['북측군인','5'],['북한군 병사들','1 · 2 · 5'],['마을 사람들','2'],['김준호 국무위원장','1',0,'뉴스 속보로만 전해짐']]],
    ['그 밖의 인물',[['뉴스 앵커','1'],['여객기 승객들','1']]],
  ];
  // 쓰러진 이들: 대본에 죽음이 적힌 인물만, 대본 순 (스토리 1 김전부 '전사했습니다' · 김준호 뉴스 '살해했습니다' · 3 고위간부 전원 '사망' · 리충성 '사망'
  //   · 5 북측군인 '암살' · 신영호 '사망' · 이자용 '사살' · 고혁명 '사살당한다' · 마스크 대령 · 리옥선 · 김민철 '사망') — 2 마을 사람들 해설 '의심받는 시민들을 처형한다' · '처리'(전투) · 스토리 2 의 고를 수 있는 결말(동무)은 넣지 않음
  const FALLEN=[['김전부 일병','1'],['김준호 국무위원장','1',0,'뉴스 속보로만 전해짐'],['마을 사람들','2'],['고위간부들','3'],['리충성 최고령도자','3'],['북측군인','5'],['신영호 상병','5'],['이자용 병장','5'],['고혁명','5'],['마스크 대령','5'],['리옥선','5',0,0,'g'],['김민철 하사','5',0,0,'b']];// 1.12 결말에 따라: 'g' 해피엔딩만 (김민철이 리옥선을 쏨 · 김민철은 살아남음) · 'b' 배드엔딩만 (리옥선이 김민철을 쏨)
  // 등장 무기: 무기 엔진의 표시 이름 (mod_arms 의 W[id].n — K5 권총은 인물이 드는 권총) + 스토리 3 의 칼
  const ARMS=[['k2c1','K2C1 소총'],['k2','K2 소총'],['k2a','K2A 소총'],['k2c','K2C 카빈'],['k7','K7 기관단총'],['k14','K14 저격소총'],['k5','K5 권총'],['m16','M16 소총'],['aug','AUG A1 소총'],
    ['akm','AKM 소총'],['rpg7','RPG-7'],['m134','M134 미니건']];
  // 만든 사람들 (제작자가 보내 준 크레딧 글자 그대로 — 이름의 * 도 그대로): [역할, 이름]
  const DIRECT=[['총괄 디렉터','조*준']],PLAN=[['스토리 기획','조*준'],['더빙 대본','조*준']],GIVE=[['해킹 방지 프로그램 제공','CLKKY ADMIN STUDIO','admin'],['아이스크림 가게 로고 제공','김도윤의 구름 바라','bara']];// 제공 (2026-12-07 크레딧 글자 그대로 — 예전 '제작 지원 · 구름반' 칸은 새 크레딧에 없어 뺌): [역할, 이름, 로고(mod_brand 의 G.logo 키)]
  const VOICE=[['김민철 하사','권*현'],['마스크 대령','신*우'],['박창원 / 신영호','권*민'],['김전부','김*민'],['이자용 / 고혁명','김*윤'],['리충성','조*준'],['리옥선','신*우'],
    ['뉴스 앵커','김*윤'],['고위간부들','김*윤, 신*우, 조*준'],['북한병사들','김*민']];
  // 개발사 CLKKY STUDIO 로고: 스튜디오가 보내 준 그림 그대로 (mod_logo 의 PNG — 다시 그리거나 벡터로 옮기지 않음) · 크기 속성으로 그림이 풀리기 전에도 자리를 잡음 (스크롤 길이 측정)
  const CK=()=>{const L=G.logo&&G.logo.clkky;return L?`<img class=ck src="${L.src}" alt="${L.alt||'CLKKY STUDIO'}" width=${L.w||800} height=${L.h||612} draggable=false>`:'<p class=n>CLKKY STUDIO</p>';};
  // 제공 로고: 보내 준 그림 그대로 (mod_brand 의 PNG) · 그림이 없으면 이름 글자
  const give=([r,n,k])=>{const L=G.logo&&G.logo[k];return `<h4>${esc(r)}</h4>`+(L?`<img class="pv ${k}" src="${L.src}" alt="${esc(L.alt||n)}" width=${L.w} height=${L.h} draggable=false>`:`<p class=n>${esc(n)}</p>`);};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#' + c.charCodeAt(0) + ';');
  const who=([n,st,pl,note,e])=>`<div class="r${e?' end'+e:''}"><b>${esc(n)}</b><small>${pl?'<em>플레이어</em>':''}<span>스토리 ${st}</span>${note?`<i>${esc(note)}</i>`:''}</small></div>`;
  const chap=c=>{const i=c.lastIndexOf(' · ');return i<0?`<p class=c>${esc(c)}</p>`:`<p class=c>${esc(c.slice(0,i))}<span><i> · </i>${esc(c.slice(i + 3))}</span></p>`;};// 편 이름(대한민국편 …)은 아랫줄 — 글자(textContent)는 장 넘김 카드 · 이어하기 줄과 같음 (G.story.CH)
  const role=L=>L.map(([r,n])=>`<h4>${esc(r)}</h4><p class=n>${esc(n)}</p>`).join('');// 역할(작은 글자) · 이름(큰 글자)
  const voice=([r,n])=>`<div class=v><small>${esc(r)}</small><b>${esc(n)}</b></div>`;
  function html(){
    const CH=(G.story&&Array.isArray(G.story.CH)&&G.story.CH.length===5?G.story.CH.map(c=>c[0]):CH0),W=G.arms&&G.arms.W||{};
    return `<div class=lg><b>SECOND</b><b>KOREAN WARS</b><small>제 2차 한국전쟁</small></div>`
      + `<section class=st><h3>개발사</h3>${CK()}</section>`
      + `<section><h3>총괄</h3>${role(DIRECT)}</section>`
      + `<section><h3>프로그래밍 · 그래픽 · 사운드</h3><p class=n>Claude Code (Anthropic)</p></section>`
      + `<section><h3>성우</h3>${VOICE.map(voice).join('')}</section>`
      + `<section><h3>연출</h3>${role(PLAN)}</section>`
      + `<section class=gv><h3>제공</h3>${GIVE.map(give).join('')}</section>`
      + `<section><h3>이야기</h3>${CH.map(chap).join('')}</section>`
      + `<section><h3>등장인물</h3>${CAST.map(([g,L])=>`<h4>${g}</h4>${L.map(who).join('')}`).join('')}</section>`
      + `<section><h3>쓰러진 이들</h3>${FALLEN.map(who).join('')}</section>`
      + `<section><h3>등장 무기</h3><div class=w>${ARMS.map(([id,n])=>`<span>${esc(W[id]&&W[id].n||n)}</span>`).join('')}<span>투척단검 · 단검</span></div></section>`
      + `<section><h3>만든 방법</h3><p class=m>Three.js 기반 자체 엔진 (WebGPU · WebGL2)</p><p class=m>모델은 Blender 스크립트로, 텍스처 · 음악 · 효과음은 코드로 만들었습니다</p><p class=m>로고 그림 · 목소리 녹음 말고는 그림 · 소리 · 글꼴 파일 없이 HTML 한 파일</p>`
      + `<h4>플랫폼</h4><p class=m>PC (Electron) · Android (AndroidX WebKit) · iOS · 브라우저</p></section>`
      + `<section class=iw><h3>영감을 받은 작품</h3><p class=m>Call of Duty: Modern Warfare 4</p>`// 고지 문구는 제작자가 정한 글자 그대로 (영어: mod_en5 사전) — 한 글자 마디(텍스트 노드 하나)로 두어야 사전이 통째로 바꿈
      + `<p class=lc>본 게임은 〈콜 오브 듀티: 모던 워페어〉 시리즈에서 영감을 받아 제작된 비상업적 독립 창작물이며, 원작 제작사(Activision)와는 무관합니다. 언급된 모든 상표 및 저작권은 각 원저작권자에게 있습니다.</p></section>`
      + `<div class=ty><p>플레이해 주셔서 감사합니다</p><small>© 2026 CLKKY STUDIO</small></div>`;
  }

  /* ── 위치 · 시간 ── */
  function measure(){// 높이를 잼 (시작 · 창 크기 · 언어가 바뀔 때만): 글자 기둥 맨 위가 화면 아래 끝 → 마지막 줄 가운데가 화면 가운데
    const vh=el.clientHeight||innerHeight;
    S.y0=vh;S.y1=vh/2 - (last.offsetTop + last.offsetHeight/2);S.dirty=0;S.ty='';D.measures++;
  }
  const V=1/(SCROLL - DEC/2);// 일정한 속도로 가다 끝 DEC 초 동안 고르게 감속 → 진행 0..1
  const prog=t=>t<=0?0:t<SCROLL - DEC?t*V:t<SCROLL?((SCROLL - DEC)*V + (t - SCROLL + DEC)*V - (t - SCROLL + DEC)**2*V/(2*DEC)):1;
  function frame(){
    const t=S.t,y=S.y0 + (S.y1 - S.y0)*prog(t),ty=`translate3d(0,${y.toFixed(1)}px,0)`;
    if(ty!==S.ty){S.ty=ty;col.style.transform=ty;}
    const f=t<IN?1 - t/IN:t>SCROLL + HOLD?(t - SCROLL - HOLD)/OUT:0,fo=cl(f,0,1).toFixed(3);// 검은 막: 처음 걷힘 · 끝에 덮임
    if(fo!==S.fo){S.fo=fo;fd.style.opacity=fo;ui.style.opacity=t>SCROLL + HOLD?(1 - fo).toFixed(3):'';}// 끝: 건너뛰기 · 안내도 검게 (처음엔 바로 보임)
  }

  /* ── 시작 · 끝 ── */
  function play(o){
    o=o||{};if(!el) return false;
    stop();G.voice&&G.voice.stop('credits');// 대사 목소리가 남아 있으면 끊음 (mod_voice)
    Object.assign(S,{on:1,from:o.from==='home'?'home':'s5',t:0,ff:1,hold:0,dirty:1,out:0,ty:'',fo:'',onEnd:typeof o.onEnd==='function'?o.onEnd:null});
    S.end=o.end==='bad'?'bad':'good';el.className='on' + (S.from==='home'?' h':'') + (S.end==='bad'?' bad':'');document.documentElement.classList.add('cred');fd.style.opacity=1;S.fo='1';ui.style.opacity='';col.style.transform=`translate3d(0,${el.clientHeight||innerHeight}px,0)`;
    try {G.sfx.init();G.sfx.music('credits',1.2);} catch (e){G.err('[credits] ' + e);}
    document.pointerLockElement&&document.exitPointerLock&&document.exitPointerLock();
    D.plays++;D.maxFF=1;
    return true;
  }
  function stop(){if(!S.on) return;S.on=0;S.hold=0;S.onEnd=null;el&&(el.className='');document.documentElement.classList.remove('cred');}
  let eat=0;// 롤 위를 누른 채(빨리 감기) 롤이 끝나면: 그 손가락 · 마우스를 뗄 때 생기는 click 한 번은 버림 — 롤이 닫힌 자리에 나온 홈 버튼(캠페인 · 크레딧)이나 끝 카드 버튼이 눌리지 않게 (새로 누르면 풀림)
  function finish(skip){
    if(!S.on) return;const f=S.onEnd;eat=S.hold?1:0;D.ends.push({from:S.from,skip:skip?1:0,t:+S.t.toFixed(2)});
    stop();try {G.sfx.music('off',skip?.25:1.2);} catch (e){}
    if(f) try {f(!!skip);} catch (e){G.err('[credits] onEnd ' + (e.stack||e));}
  }
  const skip=()=>finish(1);

  G.credits={play,stop,skip,S,D,K:{SCROLL,DEC,HOLD,OUT,IN,len:SCROLL + HOLD + OUT},get on(){return !!S.on;},get el(){return el;}};
  G.register('credits',{
    init(){
      G.css(`#cr{position:absolute;inset:0;z-index:15;display:none;overflow:hidden;pointer-events:auto;touch-action:none;cursor:default;color:#dfe8f2;font-family:system-ui,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;text-align:center;-webkit-user-select:none;user-select:none}#cr.on{display:block}
#cr .bg,#cr .eg{position:absolute;inset:0;pointer-events:none}#cr .bg{background:linear-gradient(#000b 0,#0008 30%,#0008 70%,#000b 100%)}/* 결말 장면을 어둡게 — 흐림(backdrop-filter)은 쓰지 않음: 움직이는 장면 위 화면 전체 흐림은 매 프레임 다시 계산돼 프레임이 크게 느려짐 */
#cr .eg{background:linear-gradient(#000 0,#000 18px,#0000 max(84px,14%),#0000 calc(100% - max(136px,20%)),#000 calc(100% - 66px),#000 100%)}/* 글자 위 가장자리 막: 올라오는 글자가 아래 띠(건너뛰기 버튼 · 안내)에 닿기 전에 · 위 끝에서 사라짐 */
#cr.h .bg{background:#05080ce8}#cr.h .eg{background:linear-gradient(#05080c 0,#05080c 18px,#05080c00 max(84px,14%),#05080c00 calc(100% - max(136px,20%)),#05080c calc(100% - 66px),#05080c 100%)}/* 홈에서 연 크레딧: 처음 화면 비행 장면 위로 거의 불투명한 어두운 막 */
#cr .col{position:absolute;top:0;left:max(16px,env(safe-area-inset-left,0px));right:max(16px,env(safe-area-inset-right,0px));max-width:max(820px,46vw);margin:0 auto;will-change:transform;text-shadow:0 1px 6px #000c;word-break:keep-all;overflow-wrap:break-word;text-wrap:balance}/* 한국어는 낱말 단위로 줄바꿈 · 줄 길이를 고르게 (외톨이 낱말 없음) */
#cr .lg{margin:0 -30vw 30vh}#cr .lg b{display:block;font:800 min(7vw,11vh)/.95 system-ui;letter-spacing:.05em;color:#fff;white-space:nowrap}#cr .lg small{display:block;margin-top:1em;font:600 max(12px,min(1.5vw,2.5vh)) system-ui;letter-spacing:.5em;margin-right:-.5em;color:#aebccb}html[lang=en] #cr .lg small{display:none}
#cr section{margin:0 0 20vh}#cr h3{margin:0 0 1.6em;font:600 max(12px,min(1.05vw,1.8vh)) system-ui;letter-spacing:.42em;margin-right:-.42em;color:#9fb1c4;text-transform:uppercase}
#cr h4{margin:2.4em 0 1.1em;font:600 max(11px,min(.92vw,1.6vh)) system-ui;letter-spacing:.3em;margin-right:-.3em;color:#7f93a8;text-transform:uppercase}#cr h3+h4{margin-top:0}html.cred #perf,html.cred #tcp{visibility:hidden}/* 크레딧 동안 그래픽 알약 · 터치 일시정지 버튼도 숨김 (건너뛰기 버튼이 있음 · Android 뒤로 가기는 그대로 일시정지) */
#cr .n{margin:.15em 0;font:700 max(20px,min(2.7vw,4.6vh))/1.2 system-ui;letter-spacing:.05em;color:#fff}
#cr .c{margin:.9em 0;font:500 max(14px,min(1.55vw,2.6vh))/1.4 system-ui;color:#eef3f8}#cr .c span{display:block;margin-top:.1em;font-size:.7em;font-weight:600;letter-spacing:.16em;color:#9fb1c4}#cr .c i{display:none}
#cr .r{margin:0 0 1.05em}#cr.bad .r.endg,#cr:not(.bad) .r.endb{display:none}#cr .r b{display:block;font:700 max(16px,min(1.95vw,3.2vh))/1.25 system-ui;letter-spacing:.04em;color:#fff}
#cr .r small{display:block;margin-top:.3em;font:400 max(11px,min(1.02vw,1.75vh)) system-ui;letter-spacing:.1em;color:#9fb1c4}#cr .r small span+span:before{content:' · '}#cr .r small i{display:block;margin-top:.15em;font-style:normal;opacity:.85}
#cr .r em{display:inline-block;margin-right:.7em;padding:0 .5em;font-style:normal;font-weight:700;letter-spacing:.08em;color:#0b0f14;background:#dfe8f2;border-radius:3px;text-shadow:none}
#cr .w{display:flex;flex-wrap:wrap;justify-content:center;gap:.7em 1.8em;font:600 max(14px,min(1.45vw,2.4vh)) system-ui;letter-spacing:.05em;color:#eef3f8}
#cr .v{margin:0 0 1.05em}#cr .v small{display:block;font:400 max(11px,min(1.02vw,1.75vh)) system-ui;letter-spacing:.1em;color:#9fb1c4}#cr .v b{display:block;margin-top:.25em;font:700 max(16px,min(1.95vw,3.2vh))/1.25 system-ui;letter-spacing:.04em;color:#fff}
#cr .m{margin:.55em 0;font:500 max(14px,min(1.45vw,2.4vh))/1.4 system-ui;color:#eef3f8}
#cr .lc{max-width:min(38em,100%);margin:1.6em auto 0;font:400 max(11px,min(.9vw,1.55vh))/1.7 system-ui;letter-spacing:.02em;color:#9fb1c4;opacity:.85;text-wrap:pretty}/* 영감을 받은 작품의 고지: 작은 법적 글자 (이름보다 작고 흐리게 · 좁은 줄 너비로 여러 줄 · 한국어는 낱말 단위 줄바꿈 — .col 의 keep-all) */
#cr .ty{margin:60vh -30vw 0;padding-bottom:2vh;font:800 max(22px,min(3.6vw,6vh))/1.2 system-ui;letter-spacing:.1em;color:#fff}/* 좌우로 넓혀 한 줄로 (가운데는 그대로) */
#cr .pv{display:block;margin:.5em auto 1.6em;height:auto;filter:drop-shadow(0 1px 6px #000c);-webkit-user-drag:none}#cr .pv.admin{width:min(34vw,26vh,440px)}#cr .pv.bara{width:min(16vw,24vh,220px)}#cr .ck{display:block;margin:.2em auto 0;width:min(30vw,40vh,400px);height:auto;filter:drop-shadow(0 1px 6px #000c);-webkit-user-drag:none}#cr .ty p{margin:0}#cr .ty small{display:block;margin-top:1.4em;font:600 max(12px,min(1.05vw,1.8vh)) system-ui;letter-spacing:.3em;margin-right:-.3em;color:#9fb1c4}
#cr .fd{position:absolute;inset:0;background:#000;pointer-events:none}
#cr .ui{position:absolute;z-index:2;right:max(2vw,calc(12px + env(safe-area-inset-right,0px)));bottom:max(2vh,calc(10px + env(safe-area-inset-bottom,0px)));display:flex;align-items:center;gap:1.1em;max-width:calc(100vw - 32px)}
#cr .hn{font:max(12px,min(.8vw,1.45vh)) system-ui;letter-spacing:.05em;color:#9fb1c4;opacity:.75;text-align:right}html.touch #cr .hn.k,html:not(.touch) #cr .hn.t{display:none}
#cr .sk{flex:none;margin:0;padding:.3em .9em;font:max(12px,min(.85vw,1.5vh)) system-ui;color:#cdd6e0;background:#0008;border:1px solid #fff3;border-radius:4px;cursor:pointer;pointer-events:auto;white-space:nowrap}#cr .sk:hover{color:#fff;border-color:#fff8}#cr .sk kbd{font:inherit;opacity:.65;margin-right:.6em}
html.touch #cr h3{font-size:max(13px,min(1.05vw,1.8vh))}html.touch #cr h4{font-size:max(12px,min(.92vw,1.6vh))}html.touch #cr .r small{font-size:max(12px,min(1.02vw,1.75vh))}html.touch #cr .v small{font-size:max(12px,min(1.02vw,1.75vh))}html.touch #cr .lc{font-size:max(12px,min(.9vw,1.55vh))}html.touch #cr .sk{min-height:46px;min-width:46px;box-sizing:border-box;padding:.8em 1.3em;font-size:15px;border-radius:9px;border-color:#fff7;touch-action:none}html.touch #cr .sk kbd{display:none}html.touch #cr .hn{font-size:13px}`);
      el=G.el('div',{id:'cr',innerHTML:`<div class=bg></div><div class=col>${html()}</div><div class=eg></div><div class=fd></div><div class=ui><span class="hn k">Space 누르고 있기 · 빨리 감기</span><span class="hn t">화면을 누르고 있으면 빨리 감기</span><button class=sk type=button tabindex=-1><kbd>Esc</kbd>건너뛰기 ▸</button></div>`});
      col=el.querySelector('.col');fd=el.querySelector('.fd');last=el.querySelector('.ty');ui=el.querySelector('.ui');
      const sk=el.querySelector('.sk');
      sk.addEventListener('mousedown',e=>e.preventDefault());// 버튼이 포커스를 잡지 않게 (끝 카드에서 Enter 가 눌리지 않게)
      sk.addEventListener('click',e=>{e.stopPropagation();skip();});
      // 누르고 있기 = 빨리 감기 (마우스 · 손가락 — 건너뛰기 버튼 제외)
      el.addEventListener('pointerdown',e=>{if(!S.on||e.target.closest('button')) return;S.hold=1;});
      for(const t of ['pointerup','pointercancel','blur']) addEventListener(t,()=>{S.hold=0;});
      addEventListener('click',e=>{if(!eat) return;eat=0;e.preventDefault();e.stopImmediatePropagation();},true);// finish 의 eat: 롤에서 시작한 누름의 click 은 아무 데도 닿지 않음
      addEventListener('pointerdown',()=>{eat=0;},true);addEventListener('pointerup',()=>{eat&&setTimeout(()=>{eat=0;},400);},true);// 새 누름 · 뗀 뒤 click 이 안 오면(끌기) 풀림
      el.addEventListener('contextmenu',e=>e.preventDefault());
      addEventListener('keydown',e=>{if(!S.on||G.paused||e.repeat) return;if(e.code==='Escape'||e.code==='Enter'||e.code==='NumpadEnter'){e.preventDefault();sw=e.code;skip();}});
      // 건너뛴 키를 누르고 있으면: 그 키의 자동 반복이 뒤 화면에 닿지 않게 (Esc → 끝 카드 위 일시정지 메뉴 · Enter → 끝 카드 뒤 처음 화면의 버튼) — 손을 떼면 풀림
      addEventListener('keydown',e=>{if(sw&&e.code===sw&&e.repeat){e.preventDefault();e.stopImmediatePropagation();}},true);
      addEventListener('keyup',e=>{if(e.code===sw) sw='';},true);addEventListener('blur',()=>{sw='';});
      addEventListener('resize',()=>{S.dirty=1;});
      G.i18n&&G.i18n.onChange&&G.i18n.onChange(()=>{S.dirty=1;});// 언어가 바뀌면 글자 높이가 달라짐 → 다시 잼 (진행 비율은 그대로)
    },
    update(dt){
      if(!S.on) return;
      try {
        if(S.from==='home'&&G.touch&&G.touch.portrait&&G.touch.portrait()) return;// 홈에서 연 크레딧: 세로 화면("가로로 돌려 주세요")에서는 멈춤 (스토리 5 크레딧은 G.paused 로 이미 멈춤)
        const raw=G.rawF===G.frame&&G.rawDt!=null?G.rawDt:dt,k=G.keys||{},ff=k.Space||k.Tab||S.hold?4:1;
        S.ff=ff;D.maxFF=Math.max(D.maxFF,ff);S.t+=raw*ff;
        if(S.dirty) measure();
        frame();
        if(!S.out&&S.t>=SCROLL + HOLD){S.out=1;try {G.sfx.music('off',1.1);} catch (e){}}// 검게 덮이는 동안 음악도 사라짐
        if(S.t>=SCROLL + HOLD + OUT) finish(0);
      } catch (e){G.err('[credits] ' + (e.stack||e));}
    }
  },'story');
}
