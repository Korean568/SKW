'use strict';
/* ENTKW — 제 3차 한국전쟁 (Third Korean Wars) 영어 사전: 홈 · 멀티플레이 로비 · 설정 · 일시정지 · 장면 카드 · 목표 · HUD · 알림 · 무전기 · 크레딧 · 청산가리 주사기
   mod_tkw.js · mod_tkwbase.js · mod_tkwmap.js (중요정보 이름) · mod_arms.js 의 주사기 글자. 숫자가 들어간 글자는 G.i18n.re 패턴. */
if (G.i18n) {
  const IT = { // 중요정보 (G.tkwMap.items 이름)
    '작전 지도': 'Operation Map', '암호 문서': 'Cipher Documents', '후조선 수립 계획서': 'Later Joseon Founding Plan',
    '부대 배치도': 'Troop Deployment Chart', '중국군 연락 문서': 'Chinese Army Liaison Papers',
  };
  const it = s => IT[s.trim()] || G.i18n.D.get(s.trim()) || s; // 패턴 안의 정보 이름
  G.i18n.add(IT);
  G.i18n.add({
    // 홈 · 로비
    '제 3차 한국전쟁': 'Third Korean Wars', '통일된 한반도 · 후조선의 음모를 막아라': 'A unified Korea · Stop the Later Joseon plot',
    '멀티플레이': 'Multiplayer', '설정': 'Settings', '크레딧': 'Credits', '게임 종료': 'Quit Game', '↑ ↓ 고르기 · Enter 확인': '↑ ↓ Select · Enter Confirm',
    '친구와 함께하는 방은 준비 중이에요. 바로 진행을 누르면 혼자서 시작해요.': 'Rooms with friends are coming soon. Press Play Now to start on your own.',
    '방 만들기': 'Create Room', '방 참가': 'Join Room', '준비 중': 'Coming soon', '바로 진행': 'Play Now', '◂ 뒤로': '◂ Back',
    '새 버전 준비됨 · 지금 적용': 'New version ready · Apply now', '새 버전으로 업데이트했어요': 'Updated to the new version', // 앱 자동 업데이트 (홈)
    // 설정 · 일시정지
    '일시정지': 'Paused', '계속하기': 'Resume', '체크포인트에서 다시': 'Retry from Checkpoint', '처음 화면으로': 'Main Menu',
    '그래픽': 'Graphics', '자동': 'Auto', '낮음': 'Low', '보통': 'Medium', '높음': 'High', '최고': 'Max',
    '소리': 'Sound', '마우스 감도': 'Mouse Sensitivity', '시점 감도': 'Look Sensitivity', '언어': 'Language',
    // 장면 카드
    '스토리 · 대한민국편': 'Story · Republic of Korea', '북한 기지 : 고선옥을 찾아서': 'North Korean Base: Finding Go Seon-ok',
    '플레이어 · 국정원 요원 김민수': 'Player · NIS Agent Kim Min-su', 'K2 소총 · K5 권총 · 주먹 · 청산가리 주사기': 'K2 Rifle · K5 Pistol · Fists · Cyanide Syringe',
    '역할 변경': 'Role Change', '헬리콥터 탑승': 'Boarding the Helicopter', 'CIA 요원': 'CIA Agent',
    '헬리콥터 구간': 'Helicopter Mission', '핵폭탄 구간': 'Nuclear Bomb Mission', '끝': 'The End',
    '임무 실패': 'Mission Failed', '북한군에게 당했다': 'Taken down by North Korean soldiers',
    // 목표 · HUD
    '목표': 'OBJECTIVE',
    '북한군을 피하거나 암살하고 중요정보들을 몰래 가져오기': 'Avoid or assassinate North Korean soldiers and secretly take the important intel',
    '주요정보들을 갖고 탈출하라': 'Escape with the key intel',
    '무전기로 제808특수임무대(808SMU)와 군사경찰 특수임무대(SDT)와 미국 중앙정보국(CIA)을 호출하라': 'Use the radio to call the 808th Special Mission Unit (808SMU), the Military Police SDT and the U.S. CIA',
    '체력': 'HEALTH', '의심': 'SUSPICION', '숨어서 시야에서 벗어나라': 'Hide and break line of sight',
    // 알림
    '총소리 — 경보 발령!': 'Gunshot — Alarm raised!', '발각 — 경보 발령!': 'Spotted — Alarm raised!', '경보 해제': 'Alarm cleared',
    '중요정보 5개를 모두 가졌다': 'All 5 pieces of intel secured', '고선옥이 헬기로 떠났다': 'Go Seon-ok left by helicopter',
    '눈치채지 못한 적에게만 쓸 수 있다': 'Only works on enemies who haven’t noticed you', '지금은 처치할 수 없다': 'Can’t take them down now',
    '무전기 지급': 'Radio issued', '모든 부대 호출 완료': 'All units called',
    // 무전기
    '제808특수임무대 (808SMU)': '808th Special Mission Unit (808SMU)', '군사경찰 특수임무대 (SDT)': 'Military Police Special Duty Team (SDT)', '미국 중앙정보국 (CIA)': 'U.S. Central Intelligence Agency (CIA)', // 부대 세 개 (무전기 단추 · 마크 · 역할 카드 · 크레딧 — mod_entkwair 에도 같은 값)
    '무전기': 'Radio', '호출': 'Call', '호출 중…': 'Calling…', '✓ 응답': '✓ Answered',
    // 주사기 (mod_arms)
    '청산가리 주사기': 'Cyanide Syringe', '주사기': 'Syringe', '조용히 처치': 'Silent takedown', '주먹': 'Fists', 'K5 권총': 'K5 Pistol', 'K2 소총': 'K2 Rifle', '난이도': 'Difficulty', '쉬움': 'Easy',
    // 크레딧
    '개발사': 'Developer', '총괄': 'Executive', '총괄 디렉터': 'Executive Director', '프로그래밍 · 그래픽 · 사운드': 'Programming · Graphics · Sound',
    '연출': 'Direction', '스토리 기획': 'Story', '조*준': 'Cho *-jun', '이야기': 'Story', '대한민국편': 'Republic of Korea',
    '등장인물': 'Cast', '플레이어': 'Player', '등장 무기': 'Weapons', 'M134 미니건': 'M134 Minigun', '핵폭탄': 'Nuclear Bomb', '만든 방법': 'How It Was Made', 'Three.js 기반 자체 엔진 (WebGPU · WebGL2)': 'Custom engine built on Three.js (WebGPU · WebGL2)',
    '모델은 Blender 스크립트로, 텍스처 · 음악 · 효과음은 코드로 만들었습니다': 'Models were built with Blender scripts; textures, music and sound effects were made with code',
    '플레이해 주셔서 감사합니다': 'Thank you for playing', '건너뛰기 ▸': 'Skip ▸',
    '김민수': 'Kim Min-su', '고선옥': 'Go Seon-ok', '김민철': 'Kim Min-cheol', '고혁명': 'Go Hyeok-myeong',
    '국정원 요원 · 김민철의 남동생': 'NIS agent · Kim Min-cheol’s younger brother', '후조선 장교 · 고혁명의 여동생': 'Later Joseon officer · Go Hyeok-myeong’s younger sister',
    '김민수의 형': 'Kim Min-su’s older brother', '고선옥의 오빠': 'Go Seon-ok’s older brother', '북한군 병사들': 'North Korean soldiers', '북한 기지': 'North Korean base',
    '후조선': 'Later Joseon',
  });
  G.i18n.re([
    [/^중요정보 (\d)\/5$/, 'Intel $1/5'],
    [/^호출 (\d)\/(\d)$/, 'Called $1/$2'], // 무전 부대 수 = mod_tkwbase UNITS.length (지금 3)
    [/^숫자 1~(\d) 또는 눌러서 호출$/, 'Press 1–$1 or tap to call'],
    [/^(.+) 마크$/, (m, a) => (G.i18n.D.get(a.trim()) || a) + ' emblem'], // 부대 마크 그림의 alt (mod_tkwemb)
    [/^탈출 지점까지 (\d+) m$/, 'Extraction point: $1 m'],
    [/^탈출 지점 · (\d+) m$/, 'Extraction · $1 m'],
    [/^경보 발령 · (\d+)초$/, 'ALARM · $1s'],
    [/^(\[E\] )?(.+) 가져오기$/, (m, e, a) => (e || '') + 'Take ' + it(a)], // 터치는 [E] 없이
    [/^중요정보 획득 · (.+) \((\d)\/5\)$/, (m, a, k) => 'Intel acquired · ' + it(a) + ' (' + k + '/5)'],
    [/^(\d) 주사기 ×(\d+|∞)$/, '$1 Syringe ×$2'], [/^주사기 ×(\d+|∞)$/, 'Syringe ×$1'], [/^청산가리 주사기 \+(\d+)$/, 'Cyanide Syringe +$1'],
  ]);
}
