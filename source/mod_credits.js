'use strict';
/* CREDITS — 엔딩 크레딧: 스토리 5 결말(3인칭 장면) 뒤 · 처음 화면의 '크레딧' 버튼
   G.credits.play({from:'s5'|'title', onEnd(skipped)}) → true (시작함) · stop() 조용히 치움(onEnd 없음 · 음악은 부른 쪽이) · skip() 건너뛰기(onEnd(true)) · on · S · D(시험용)
   내용은 대본(story1~5.txt)과 게임 코드에서 나온 사실만 — 새 사건 · 대사 · 설정을 만들지 않는다:
     제목 · 개발사(CLKKY STUDIO 로고) · 만든 사람 · 이야기 5편(처음 화면과 같은 글자: G.story.CH — 편 이름은 아랫줄로) · 등장인물(계급은 게임 표기 · 나오는 이야기 · 플레이어) · 쓰러진 이들(대본에 죽는다고 적힌 인물만)
     · 등장 무기(게임 표시 이름: G.arms.W[id].n) · 만든 방법 · 감사 인사
   글자는 한국어로 두고 영어는 mod_i18n 사전(mod_i18n.js · mod_en5.js)이 바꾼다 (DOM 글자 → 자동).
   스크롤은 transform 만 (매 프레임 레이아웃 없음 — 높이는 시작 · 창 크기 · 언어가 바뀔 때만 잼). 타이머(setTimeout) 없음 — 모두 update 에서.
   조작: Space · Tab 또는 화면 · 마우스를 누르고 있기 = 4배 빨리 · Esc · Enter · '건너뛰기 ▸' = 끝 (스토리 5 = 끝 카드, 처음 화면 = 처음 화면 · Android 뒤로 가기도 — mod_touch)
   휴대폰을 세로로 돌리면("가로로 돌려 주세요" 화면) 멈춤 — 스토리 5 는 G.paused(일시정지 경로), 처음 화면 크레딧은 여기서 */
{
  const SCROLL=75,DEC=6,HOLD=4.5,OUT=2.6,IN=2.2;// 초: 스크롤(끝 DEC 초 동안 감속해 마지막 줄이 화면 가운데에 멈춤) · 멈춤 · 검게 · 처음 검은 막이 걷힘 → 모두 ≈ 82초
  const S={on:0,from:'',t:0,ff:1,hold:0,dirty:1,y0:0,y1:0,out:0,ty:'',fo:'',onEnd:null};
  const D={plays:0,ends:[],maxFF:1,measures:0};// 시험용
  let el=null,col=null,fd=null,last=null,ui=null,sw='';// sw: 건너뛰기에 쓴 키 — 손을 뗄 때까지 그 키의 자동 반복을 뒤 화면(처음 화면 · 끝 카드)에 넘기지 않음
  const cl=G.clamp;

  /* ── 내용 (대본 · 코드에서 확인한 사실) ── */
  const CH0=['스토리 1 — 서강시 : 전쟁의 시작 · 대한민국편','스토리 2 — 북한 마을 : 5일전으로 · 조선민주주의인민공화국편','스토리 3 — 북한 주석궁 : 다시 지금 북한으로 · 조선민주주의인민공화국편',
    '스토리 4 — 폐허가 된 서강 : 고혁명의 배신 · 대한민국편','스토리 5 — 주석궁 외부, 폐허가 된 서강시 : 복수 · 대한민국편'];// G.story.CH 가 없을 때만 (같은 글자)
  // 등장인물 [이름(게임 표기 계급), 나오는 이야기, 플레이어?, 덧붙임(아랫줄)]
  //   나오는 이야기 = 그 이야기 장면에 있는 인물: 이름 있는 인물은 대본(대사 · 지문 · 해설)에 그 이야기에서 이름이 나올 때만 (코드의 변수 이름 · 생김새 번호는 근거로 쓰지 않음 — 스토리 4 분대는 대본에 '특전사들'뿐)
  //   · 이름 없는 무리(병사 · 부하 · 승객 · 마을 사람)는 이야기 코드가 화면에 세우는 이야기도 · 장면에 없이 뉴스 · 해설로만 언급되면 덧붙임 (리충성 · 김준호)
  const CAST=[
    ['대한민국 국군',[['김민철 하사','1 · 4 · 5',1],['마스크 대령','1 · 4 · 5'],['박창원 중위','1 · 4 · 5'],['이자용 병장','1 · 5'],['신영호 상병','1 · 5'],['김전부 이병','1']]],
    ['조선민주주의인민공화국',[['리충성 최고령도자','3',1,'스토리 1 · 2 · 4 는 뉴스 · 해설로만 언급'],['동무','2',1],['리옥선','2 · 3 · 4 · 5'],['고혁명','2 · 3 · 4 · 5'],['고위간부들','3'],['리옥선의 부하들','3 · 5'],['고혁명의 부하들','4 · 5'],
      ['북측군인','5'],['북한군 병사들','1 · 2 · 5'],['마을 사람들','2'],['김준호 국무위원장','1',0,'뉴스 속보로만 전해짐']]],
    ['그 밖의 인물',[['뉴스 앵커','1'],['여객기 승객들','1']]],
  ];
  // 쓰러진 이들: 대본에 죽음이 적힌 인물만, 대본 순 (스토리 1 김전부 '전사했습니다' · 김준호 뉴스 '살해했습니다' · 3 고위간부 전원 '사망' · 리충성 '사망'
  //   · 5 북측군인 '암살' · 신영호 '사망' · 이자용 '사살' · 고혁명 '사살당한다' · 마스크 대령 · 리옥선 · 김민철 '사망') — 2 마을 사람들 해설 '의심받는 시민들을 처형한다' · '처리'(전투) · 스토리 2 의 고를 수 있는 결말(동무)은 넣지 않음
  const FALLEN=[['김전부 이병','1'],['김준호 국무위원장','1',0,'뉴스 속보로만 전해짐'],['마을 사람들','2'],['고위간부들','3'],['리충성 최고령도자','3'],['북측군인','5'],['신영호 상병','5'],['이자용 병장','5'],['고혁명','5'],['마스크 대령','5'],['리옥선','5'],['김민철 하사','5']];
  // 등장 무기: 무기 엔진의 표시 이름 (mod_arms 의 W[id].n — K5 권총은 인물이 드는 권총) + 스토리 3 의 칼
  const ARMS=[['k2c1','K2C1 소총'],['k2','K2 소총'],['k2a','K2A 소총'],['k2c','K2C 카빈'],['k7','K7 기관단총'],['k14','K14 저격소총'],['k5','K5 권총'],['m16','M16 소총'],['aug','AUG A1 소총'],
    ['akm','AKM 소총'],['rpg7','RPG-7'],['m134','M134 미니건']];
  // 개발사 CLKKY STUDIO 로고: 스튜디오 로고 그림을 벡터(SVG 경로)로 옮긴 것 — 그림 파일 없이 어느 해상도에서도 선명 · 색은 글자색(currentColor)
  const CK_D='M415.6 906.5C413.4 905.7 410.5 904 409.2 902.6C407.1 900.5 406.9 899.9 407.9 898.6C410.3 895.8 412.9 895.7 416.1 898.4C421.4 902.9 432 901.6 432 896.6C432 893.3 430.5 892.4 422.6 890.6C413.5 888.5 410.2 886.4 408.9 882C405.9 871.9 417.2 864.4 430.2 868C432.2 868.6 434.9 869.9 436.1 870.9C438.2 872.5 438.3 873.1 437.2 875.4C435.8 878.5 433.7 878.7 430.3 876C427.4 873.7 419.2 873.2 417.2 875.2C415.7 876.7 415.6 880.7 417 881.5C417.6 881.9 421.4 883 425.5 883.9C434.8 886.2 437.6 888 439.1 892.8C440 895.9 439.9 897.3 438.6 900.3C435.9 907 425 909.9 415.6 906.5ZM582.2 906.3C580.4 905.4 577.9 903.3 576.7 901.6C574.7 898.8 574.5 897.1 574.2 883.2L573.9 868 L577.4 868L581 868 L581 880.4C581 897.8 582.5 901 590.5 901C593 901 594.8 900.2 596.5 898.5C598.9 896.2 599 895.6 599 882L599 868 L603.1 868L607.2 868 L606.9 882.8C606.5 896 606.3 897.9 604.2 901.1C600.3 907.4 589.6 910 582.2 906.3ZM820 906.5C809.2 901.6 805.2 888.5 811 877C813.2 872.6 815.6 870.5 820.3 868.5C829.1 864.9 839.1 868 843.8 875.8C846.1 879.8 846.5 881.6 846.5 887.5C846.4 895.7 844.6 899.6 838.9 904.2C834.3 907.9 825.5 909 820 906.5ZM503.4 893.8C503.5 886.5 503.4 879 503.2 877.2C502.7 874 502.7 874 496.9 874C491 874 491 874 491 871L491 868 L507 868L523 868 L523 871L523 874 L517 874L511 874 L511 890.5L511 907 L507.1 907L503.2 907 L503.4 893.8ZM660 887.5L660 868 L669.9 868C675.4 868 681.1 868.5 682.7 869.1C696.3 874.2 698.1 897.5 685.4 904.7C682 906.7 680 907 670.8 907L660 907 L660 887.5ZM748 887.5L748 868 L751.5 868L755 868 L755 887.5L755 907 L751.5 907L748 907 L748 887.5ZM681.8 898.9C684.2 897.4 687 891.3 687 887.4C687 883.7 684.5 878.3 681.8 876.6C680.5 875.8 676.9 874.8 673.7 874.4L668 873.7 L668 887.5L668 901.3 L673.8 900.7C677 900.5 680.6 899.6 681.8 898.9ZM833.8 899.4C837.2 897 839 892.6 839 886.4C839 881.4 838.7 880.5 835.6 877.4C832.8 874.6 831.5 874 827.8 874C822.6 874 819.3 876.1 817.4 880.6C814.6 887.2 816.4 896.1 821.1 899.4C824.1 901.4 830.9 901.5 833.8 899.4ZM649.5 826.2C648.5 825.9 635.9 815.8 621.7 803.6C607.4 791.5 592.9 779.1 589.4 776.2L583 770.8 L583 797.9L583 825 L569 825L555 825 L555 772L555 719 L569 719L583 719 L583.2 742.9L583.5 766.8 L614.9 742.9L646.3 719 L666.3 719C677.3 719 686.1 719.2 685.9 719.4C685.7 719.6 671 730.6 653.2 744C635.4 757.3 621.2 768.6 621.7 769C622.4 769.7 652.9 795.7 677.2 816.4C683.7 821.8 687.5 825.7 686.8 826.1C685.6 826.8 653.2 826.9 649.5 826.2ZM792.3 814.2C784.1 807.2 773.1 797.9 767.9 793.5C762.7 789.1 754.7 782.2 750 778.2L741.5 770.8 L741.2 797.9L741 825 L727 825L713 825 L713 772L713 719 L727 719L741 719 L741 743.1L741 767.2 L743.4 765.3C744.7 764.3 759.1 753.5 775.2 741.2L804.6 719 L824.2 719.2L843.8 719.5 L811.3 743.9C780.1 767.3 778.9 768.4 780.8 769.9C789.2 776.5 846 825.6 846 826.2C846 826.6 837.3 827 826.7 827L807.3 827 L792.3 814.2ZM288.2 823C278.5 820.4 272 816.8 266.1 810.5C256.8 800.7 252.7 789 252.7 772C252.7 754.5 256.9 742.9 266.9 733C270.1 729.8 275 726.2 278.4 724.7C289.5 719.4 294.2 719 341.1 719L384 719 L384 730.5C384 741.7 384 742 381.8 742C380.5 742.1 361.9 742.2 340.3 742.5C302.9 742.8 300.9 742.9 296.3 745C285.2 749.9 280.8 757.9 280.9 772.9C280.9 782.6 283.1 788.8 288.2 793.9C295.6 801.2 296.9 801.3 343 801.4L383.5 801.5 L383.8 813.2L384.1 825 L339.8 824.9C299.5 824.9 294.8 824.7 288.2 823ZM412 772L412 719 L426 719L440 719 L440 760L440 801 L472.8 801.2C490.8 801.2 510.9 801.4 517.5 801.4L529.5 801.5 L529.8 813.2L530.1 825 L471 825L412 825 L412 772ZM917 805.2L917 785.4 L888.2 752.5L859.3 719.5 L876.2 719.2L893.1 719 L895.8 722.2C903.2 731 930.4 761.5 931.1 761.8C931.5 762 940.3 752.4 950.7 740.6L969.5 719 L986.3 719L1003.1 719 L995.4 728.1C991.2 733.1 978.1 748.2 966.4 761.8L945 786.3 L945 805.7L945 825 L931 825L917 825 L917 805.2ZM486 645.5C460.3 642 441 634.8 420.5 621.2C389.1 600.4 367.7 569 360 532.5C357 517.9 356.3 496.4 358.4 482.5C361.5 462.9 370.3 440 381.3 423.1C406.5 384.5 445.5 360.1 498.5 349.8C509.1 347.7 512.5 347.7 599.5 347.3C685.5 346.9 689.4 347 687 348.7C685.6 349.6 670.1 360.7 652.5 373.4C634.9 386 615.1 400.1 608.6 404.8L596.7 413.3 L587.6 411.7C571 408.7 554.4 407.8 527.1 408.2C502.3 408.7 499.8 408.9 490.5 411.4C433.2 426.6 401.3 484.9 421.9 536.5C432 561.6 452.7 579.1 482.1 587.1C490 589.2 492.7 589.4 530.2 589.8C552.1 590 570 590.3 570 590.5C570 590.7 557.3 603.5 541.8 618.9L513.5 647 L504.5 646.9C499.6 646.8 491.2 646.2 486 645.5ZM554.5 624.4C584.7 594.9 629.1 552.5 667.3 516.6C684.8 500.1 697.7 487.3 697.2 486.8C696.7 486.3 687.6 482.1 677 477.4C666.3 472.8 657.4 468.8 657.2 468.6C656.9 468.2 703 427.2 755 381.6L778.5 361 L829 361C871.7 361 879.2 361.2 878 362.4C877.2 363.1 858 378.3 835.5 396.1C813 413.9 778.3 441.2 758.5 456.8C738.7 472.4 722.2 485.5 721.7 485.9C721.3 486.3 727.6 492.9 735.7 500.5C748.9 512.9 799.8 561.4 856.4 615.5C867.3 625.9 879.2 637.3 882.9 640.7L889.5 646.9 L843.9 647L798.3 647 L776.3 627.2C764.3 616.4 747 601 738 593C729 585 711.6 569.6 699.4 558.8C687.1 547.9 676.8 539 676.4 539C675.9 539 673.6 540.9 671.3 543.2L667 547.4 L667 597.2L667 647 L599.2 647L531.5 646.9 L554.5 624.4ZM593.5 566.6C595.9 554.5 599.2 530 599.3 523C599.4 513 598 509.5 591.9 505C586.3 501 578.5 498.2 566.1 495.7C554.5 493.4 554.3 493.5 571 490.5C595.4 486.1 607.5 479.9 616.4 467.3C622.1 459.3 632.7 439.6 638.6 426.1C640.5 421.9 642 418.9 642 419.4C642 419.8 640.8 427.5 639.4 436.4C636 457.3 635.7 472.1 638.5 477C641.5 482.1 650.8 486.6 666.1 490.4L678.9 493.6 L669.2 495.2C657.7 497.2 643.5 501.2 636.3 504.5C629.9 507.4 623 513.7 617.7 521.5C614.4 526.3 603.7 547.1 594.2 567L593 569.5 L593.5 566.6Z';
  const CK=`<svg class=ck viewBox="250 344 756 568" role=img aria-label="CLKKY STUDIO"><title>CLKKY STUDIO</title><path fill="currentColor" fill-rule="evenodd" d="${CK_D}"/></svg>`;
  const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#' + c.charCodeAt(0) + ';');
  const who=([n,st,pl,note])=>`<div class=r><b>${esc(n)}</b><small>${pl?'<em>플레이어</em>':''}<span>스토리 ${st}</span>${note?`<i>${esc(note)}</i>`:''}</small></div>`;
  const chap=c=>{const i=c.lastIndexOf(' · ');return i<0?`<p class=c>${esc(c)}</p>`:`<p class=c>${esc(c.slice(0,i))}<span><i> · </i>${esc(c.slice(i + 3))}</span></p>`;};// 편 이름(대한민국편 …)은 아랫줄 — 글자(textContent)는 처음 화면과 같음
  function html(){
    const CH=(G.story&&Array.isArray(G.story.CH)&&G.story.CH.length===5?G.story.CH.map(c=>c[0]):CH0),W=G.arms&&G.arms.W||{};
    return `<div class=lg><b>SECOND</b><b>KOREAN WARS</b><small>제 2차 한국전쟁</small></div>`
      + `<section class=st><h3>개발사</h3>${CK}</section>`
      + `<section><h3>원작 · 각본 · 기획</h3><p class=n>Korean568</p></section>`
      + `<section><h3>프로그래밍 · 그래픽 · 사운드</h3><p class=n>Claude Code (Anthropic)</p></section>`
      + `<section><h3>이야기</h3>${CH.map(chap).join('')}</section>`
      + `<section><h3>등장인물</h3>${CAST.map(([g,L])=>`<h4>${g}</h4>${L.map(who).join('')}`).join('')}</section>`
      + `<section><h3>쓰러진 이들</h3>${FALLEN.map(who).join('')}</section>`
      + `<section><h3>등장 무기</h3><div class=w>${ARMS.map(([id,n])=>`<span>${esc(W[id]&&W[id].n||n)}</span>`).join('')}<span>투척단검 · 단검</span></div></section>`
      + `<section><h3>만든 방법</h3><p class=m>자체 제작 WebGPU 엔진</p><p class=m>모델 · 텍스처 · 소리는 모두 코드로 만들었습니다</p><p class=m>그림 · 소리 · 글꼴 파일 없이 HTML 한 파일</p>`
      + `<h4>플랫폼</h4><p class=m>PC (Electron) · Android (AndroidX WebKit) · iOS · 브라우저</p></section>`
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
    stop();
    Object.assign(S,{on:1,from:o.from==='title'?'title':'s5',t:0,ff:1,hold:0,dirty:1,out:0,ty:'',fo:'',onEnd:typeof o.onEnd==='function'?o.onEnd:null});
    el.className='on' + (S.from==='title'?' t':'');document.documentElement.classList.add('cred');fd.style.opacity=1;S.fo='1';ui.style.opacity='';col.style.transform=`translate3d(0,${el.clientHeight||innerHeight}px,0)`;
    try {G.sfx.init();G.sfx.music('credits',1.2);} catch (e){G.err('[credits] ' + e);}
    document.pointerLockElement&&document.exitPointerLock&&document.exitPointerLock();
    D.plays++;D.maxFF=1;
    return true;
  }
  function stop(){if(!S.on) return;S.on=0;S.hold=0;S.onEnd=null;el&&(el.className='');document.documentElement.classList.remove('cred');}
  function finish(skip){
    if(!S.on) return;const f=S.onEnd;D.ends.push({from:S.from,skip:skip?1:0,t:+S.t.toFixed(2)});
    stop();try {G.sfx.music('off',skip?.25:1.2);} catch (e){}
    if(f) try {f(!!skip);} catch (e){G.err('[credits] onEnd ' + (e.stack||e));}
  }
  const skip=()=>finish(1);

  G.credits={play,stop,skip,S,D,K:{SCROLL,DEC,HOLD,OUT,IN,len:SCROLL + HOLD + OUT},get on(){return !!S.on;},get el(){return el;}};
  G.register('credits',{
    init(){
      G.css(`#cr{position:absolute;inset:0;z-index:15;display:none;overflow:hidden;pointer-events:auto;touch-action:none;cursor:default;color:#dfe8f2;font-family:system-ui,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;text-align:center;-webkit-user-select:none;user-select:none}#cr.on{display:block}
#cr .bg,#cr .eg{position:absolute;inset:0;pointer-events:none}#cr .bg{background:linear-gradient(#000b 0,#0008 30%,#0008 70%,#000b 100%)}#cr.t .bg{background:#05080ce8}/* 결말 장면(또는 처음 화면)을 어둡게 — 처음 화면에도 흐림(backdrop-filter)은 쓰지 않음: 움직이는 장면 위 화면 전체 흐림은 매 프레임 다시 계산돼 프레임이 크게 느려짐 */
#cr .eg{background:linear-gradient(#000 0,#000 18px,#0000 max(84px,14%),#0000 calc(100% - max(136px,20%)),#000 calc(100% - 66px),#000 100%)}#cr.t .eg{background:linear-gradient(#05080c 0,#05080c 18px,#05080c00 max(84px,14%),#05080c00 calc(100% - max(136px,20%)),#05080c calc(100% - 66px),#05080c 100%)}/* 글자 위 가장자리 막: 올라오는 글자가 아래 띠(건너뛰기 버튼 · 안내)에 닿기 전에 · 위 끝에서 사라짐 */
#cr .col{position:absolute;top:0;left:max(16px,env(safe-area-inset-left,0px));right:max(16px,env(safe-area-inset-right,0px));max-width:max(820px,46vw);margin:0 auto;will-change:transform;text-shadow:0 1px 6px #000c;word-break:keep-all;overflow-wrap:break-word;text-wrap:balance}/* 한국어는 낱말 단위로 줄바꿈 · 줄 길이를 고르게 (외톨이 낱말 없음) */
#cr .lg{margin:0 -30vw 30vh}#cr .lg b{display:block;font:800 min(7vw,11vh)/.95 system-ui;letter-spacing:.05em;color:#fff;white-space:nowrap}#cr .lg small{display:block;margin-top:1em;font:600 max(12px,min(1.5vw,2.5vh)) system-ui;letter-spacing:.5em;margin-right:-.5em;color:#aebccb}html[lang=en] #cr .lg small{display:none}
#cr section{margin:0 0 20vh}#cr h3{margin:0 0 1.6em;font:600 max(12px,min(1.05vw,1.8vh)) system-ui;letter-spacing:.42em;margin-right:-.42em;color:#9fb1c4;text-transform:uppercase}
#cr h4{margin:2.4em 0 1.1em;font:600 max(11px,min(.92vw,1.6vh)) system-ui;letter-spacing:.3em;margin-right:-.3em;color:#7f93a8;text-transform:uppercase}#cr h3+h4{margin-top:0}html.cred #perf,html.cred #tcp{visibility:hidden}/* 크레딧 동안 그래픽 알약 · 터치 일시정지 버튼도 숨김 (건너뛰기 버튼이 있음 · Android 뒤로 가기는 그대로 일시정지) */
#cr .n{margin:.15em 0;font:700 max(20px,min(2.7vw,4.6vh))/1.2 system-ui;letter-spacing:.05em;color:#fff}
#cr .c{margin:.9em 0;font:500 max(14px,min(1.55vw,2.6vh))/1.4 system-ui;color:#eef3f8}#cr .c span{display:block;margin-top:.1em;font-size:.7em;font-weight:600;letter-spacing:.16em;color:#9fb1c4}#cr .c i{display:none}
#cr .r{margin:0 0 1.05em}#cr .r b{display:block;font:700 max(16px,min(1.95vw,3.2vh))/1.25 system-ui;letter-spacing:.04em;color:#fff}
#cr .r small{display:block;margin-top:.3em;font:400 max(11px,min(1.02vw,1.75vh)) system-ui;letter-spacing:.1em;color:#9fb1c4}#cr .r small span+span:before{content:' · '}#cr .r small i{display:block;margin-top:.15em;font-style:normal;opacity:.85}
#cr .r em{display:inline-block;margin-right:.7em;padding:0 .5em;font-style:normal;font-weight:700;letter-spacing:.08em;color:#0b0f14;background:#dfe8f2;border-radius:3px;text-shadow:none}
#cr .w{display:flex;flex-wrap:wrap;justify-content:center;gap:.7em 1.8em;font:600 max(14px,min(1.45vw,2.4vh)) system-ui;letter-spacing:.05em;color:#eef3f8}
#cr .m{margin:.55em 0;font:500 max(14px,min(1.45vw,2.4vh))/1.4 system-ui;color:#eef3f8}
#cr .ty{margin:60vh -30vw 0;padding-bottom:2vh;font:800 max(22px,min(3.6vw,6vh))/1.2 system-ui;letter-spacing:.1em;color:#fff}/* 좌우로 넓혀 한 줄로 (가운데는 그대로) */
#cr .ck{display:block;margin:.2em auto 0;width:min(30vw,40vh,400px);height:auto;color:#fff;filter:drop-shadow(0 1px 6px #000c)}#cr .ty p{margin:0}#cr .ty small{display:block;margin-top:1.4em;font:600 max(12px,min(1.05vw,1.8vh)) system-ui;letter-spacing:.3em;margin-right:-.3em;color:#9fb1c4}
#cr .fd{position:absolute;inset:0;background:#000;pointer-events:none}
#cr .ui{position:absolute;z-index:2;right:max(2vw,calc(12px + env(safe-area-inset-right,0px)));bottom:max(2vh,calc(10px + env(safe-area-inset-bottom,0px)));display:flex;align-items:center;gap:1.1em;max-width:calc(100vw - 32px)}
#cr .hn{font:max(12px,min(.8vw,1.45vh)) system-ui;letter-spacing:.05em;color:#9fb1c4;opacity:.75;text-align:right}html.touch #cr .hn.k,html:not(.touch) #cr .hn.t{display:none}
#cr .sk{flex:none;margin:0;padding:.3em .9em;font:max(12px,min(.85vw,1.5vh)) system-ui;color:#cdd6e0;background:#0008;border:1px solid #fff3;border-radius:4px;cursor:pointer;pointer-events:auto;white-space:nowrap}#cr .sk:hover{color:#fff;border-color:#fff8}#cr .sk kbd{font:inherit;opacity:.65;margin-right:.6em}
html.touch #cr h3{font-size:max(13px,min(1.05vw,1.8vh))}html.touch #cr h4{font-size:max(12px,min(.92vw,1.6vh))}html.touch #cr .r small{font-size:max(12px,min(1.02vw,1.75vh))}html.touch #cr .sk{min-height:46px;min-width:46px;box-sizing:border-box;padding:.8em 1.3em;font-size:15px;border-radius:9px;border-color:#fff7;touch-action:none}html.touch #cr .sk kbd{display:none}html.touch #cr .hn{font-size:13px}`);
      el=G.el('div',{id:'cr',innerHTML:`<div class=bg></div><div class=col>${html()}</div><div class=eg></div><div class=fd></div><div class=ui><span class="hn k">Space 누르고 있기 · 빨리 감기</span><span class="hn t">화면을 누르고 있으면 빨리 감기</span><button class=sk type=button tabindex=-1><kbd>Esc</kbd>건너뛰기 ▸</button></div>`});
      col=el.querySelector('.col');fd=el.querySelector('.fd');last=el.querySelector('.ty');ui=el.querySelector('.ui');
      const sk=el.querySelector('.sk');
      sk.addEventListener('mousedown',e=>e.preventDefault());// 버튼이 포커스를 잡지 않게 (끝 카드에서 Enter 가 눌리지 않게)
      sk.addEventListener('click',e=>{e.stopPropagation();skip();});
      // 누르고 있기 = 빨리 감기 (마우스 · 손가락 — 건너뛰기 버튼 제외)
      el.addEventListener('pointerdown',e=>{if(!S.on||e.target.closest('button')) return;S.hold=1;});
      for(const t of ['pointerup','pointercancel','blur']) addEventListener(t,()=>{S.hold=0;});
      el.addEventListener('contextmenu',e=>e.preventDefault());
      addEventListener('keydown',e=>{if(!S.on||G.paused||e.repeat) return;if(e.code==='Escape'||e.code==='Enter'||e.code==='NumpadEnter'){e.preventDefault();sw=e.code;skip();}});
      // 건너뛴 키를 누르고 있으면: 그 키의 자동 반복이 뒤 화면에 닿지 않게 (Enter → 처음 화면에서 스토리 1 시작 · Esc → 끝 카드 위 일시정지 메뉴) — 손을 떼면 풀림
      addEventListener('keydown',e=>{if(sw&&e.code===sw&&e.repeat){e.preventDefault();e.stopImmediatePropagation();}},true);
      addEventListener('keyup',e=>{if(e.code===sw) sw='';},true);addEventListener('blur',()=>{sw='';});
      addEventListener('resize',()=>{S.dirty=1;});
      G.i18n&&G.i18n.onChange&&G.i18n.onChange(()=>{S.dirty=1;});// 언어가 바뀌면 글자 높이가 달라짐 → 다시 잼 (진행 비율은 그대로)
    },
    update(dt){
      if(!S.on) return;
      if(S.from==='title'&&G.touch&&G.touch.portrait&&G.touch.portrait()) return;// 세로 화면("가로로 돌려 주세요")에서는 멈춤 (스토리 5 크레딧은 G.paused 로 이미 멈춤)
      try {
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
