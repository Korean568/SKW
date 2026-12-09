'use strict';
/* 영어 사전 (en3) — G.i18n.add({한국어:'English'}) · 스토리 3 (북한 주석궁) */
{
  G.i18n.add({
    // 화자
    '리충성 최고령도자':'Supreme Leader Ri Chung-seong',
    // 해설
    '리충성은 자신의 누나가 남한을 침략하는 것이 내키지 않는다.':"Ri Chung-seong has no stomach for his sister's invasion of the South.",
    '그래서 리충성은 대회의를 시작한다':'So he summons his senior officials to a grand council.',
    // 회의실
    '동무들, 폭력을 쓰고 싶소 비폭력적으로 해결하고 싶소?':'Comrades, shall we settle this by force — or without it?',
    '당연히 비폭력적아닙네까?':'Without force, surely.',
    '그러면 지금 조선이 남조선을 침략하는 것에 어떻게 생각하오?':'Then what say you to our invasion of the South?',
    '전쟁을 멈추고 서로 평화적으로 해결해야합네다.':'We must end this war and settle matters peacefully.',
    '맞는 말이오.':'Well said.',
    '그러려면 리옥선 동지를 막아야 하는데...':'Then Comrade Ri Ok-seon must be stopped...',
    '흠..':'Hmm...',
    '그럼 이만 회의를 마치겠소.':'Then this council is adjourned.',
    // 복도
    '리충성 동지! 빨리 이쪽으로 오십시오!':'Comrade Ri Chung-seong! This way, quickly!',
    '알갔소!':'Understood!',
    '저를 따라오십시오. 경호해드리겠습네다.':'Follow me. I shall guard you.',
    '알갔소.':'Very well.',
    '집무실까지 경호해드리겠습네다.':'I shall see you safely to your office.',
    '고맙소.':'My thanks, Comrade.',
    // 집무실
    '누이! 이게 무슨 정신나간 짓이오!':'Sister! What madness is this?!',
    '조선은 강한 독재자가 필요하오.':'Our nation needs a strong dictator.',
    '틀렸소! 우린 공화국이 락원이 되길 바래서 반역을 한거잖소?':'You are wrong! We rose up so the Republic could become a paradise, did we not?',
    '이게 바로 락원으로 가는 길이오.':'This is the road to paradise.',
    '멈추시오!':'Stop!',
    // 목표 (▸ 붙은 글자 그대로)
    '▸ 회의실을 나가라':'▸ Leave the council chamber','▸ 고혁명에게 달려가라':'▸ Run to Ko Hyeok-myeong',
    '▸ 고혁명을 따라가라 — 놓친 적은 단검으로':'▸ Follow Ko Hyeok-myeong — knife any enemy he misses','▸ 집무실로 들어가라':'▸ Enter your office',
    '회의실을 나가라':'Leave the council chamber','고혁명에게 달려가라':'Run to Ko Hyeok-myeong',
    '고혁명을 따라가라 — 놓친 적은 단검으로':'Follow Ko Hyeok-myeong — knife any enemy he misses','집무실로 들어가라':'Enter your office',
    // 조작 · 전투 HUD
    'WASD 이동 · 마우스 둘러보기 · Shift 달리기 · Space 점프':'WASD move · Mouse look · Shift run · Space jump',
    'WASD 이동':'WASD move','마우스 둘러보기':'Mouse look','Shift 달리기':'Shift run',
    '좌클릭 단검 · 우클릭/Q 투척단검 · E 줍기 · Shift 달리기 · Space 점프':'Left click stab · Right click/Q throw knife · E pick up · Shift run · Space jump',
    '좌클릭 단검':'Left click stab','우클릭/Q 투척단검':'Right click/Q throw knife','E 줍기':'E pick up',
    '체력':'Health','투척단검':'Throwing Knives','단검':'Knife',
    '[E] 투척단검 줍기':'[E] Pick up throwing knife',
    // 전사 화면
    '리충성이 쓰러졌다':'Ri Chung-seong has fallen',
    // 1.06 확장 (고혁명 엄호 단계): 목표 줄 · 실패 카드 (고혁명이 쓰러짐) — 공세 수는 아래 G.i18n.re
    '▸ 고혁명을 엄호하라':'▸ Cover Ko Hyeok-myeong','고혁명을 엄호하라':'Cover Ko Hyeok-myeong',
    '▸ 층계참을 확보하라':'▸ Secure the stair landing','층계참을 확보하라':'Secure the stair landing',
    '실패':'Failed','고혁명이 쓰러졌다':'Ko Hyeok-myeong has fallen',
    // 1.06 고혁명 조작 (전투 구간): 목표 줄 · 권총 조작 안내 — 막대 이름 '리충성' · 카드 '리충성이 쓰러졌다' · 권총 이름은 이미 있음 (mod_i18n · 위 · mod_enarms)
    '▸ 리충성 동지를 집무실까지 경호하라':'▸ Escort Ri Chung-seong to his office','리충성 동지를 집무실까지 경호하라':'Escort Ri Chung-seong to his office',
    '▸ 리충성 동지를 지켜라':'▸ Protect Ri Chung-seong','리충성 동지를 지켜라':'Protect Ri Chung-seong',
    '▸ 리충성 동지를 집무실로 모셔라':'▸ Bring Ri Chung-seong into his office','리충성 동지를 집무실로 모셔라':'Bring Ri Chung-seong into his office',
    '좌클릭 사격 · 우클릭 조준 · R 재장전 · C 앉기 · Shift 달리기 · Space 점프':'Left click fire · Right click aim · R reload · C crouch · Shift run · Space jump',
  });
  G.i18n.re([[/^공세 (\d+) \/ (\d+)$/,'Wave $1 / $2']]);// 1.06 버티기 공세 수 (#s3w)
  // 영어일 때만: 긴 영어 제목이 넘치지 않게 (한국어 화면은 그대로)
  G.css(`html[lang=en] #s3t b{font-size:4.8vh;letter-spacing:.06em}html[lang=en] #s3t small{letter-spacing:.3em}
html[lang=en] #s3d b{font-size:clamp(34px,5.4vw,72px);letter-spacing:.16em;margin-right:-.16em}`);
}
