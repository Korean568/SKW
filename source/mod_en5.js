'use strict';
/* 영어 사전 (en5) — G.i18n.add({한국어:'English'}) — 스토리 5 · 주석궁 외부, 폐허가 된 서강시 : 복수 (mod_story5.js)
   욕설은 다른 이야기처럼 별표로 가린다 (f**king · b*stards · F**k). '스토리 5' · '스토리 5 — 끝' · 제목은 mod_i18n.js 공용 사전에 있다. */
{
  // 영어일 때만: 제목 카드의 긴 영어 제목이 한 줄에 들어가게
  G.css('html[lang=en] #s5t b{font-size:4.6vh;letter-spacing:.05em;padding:0 4vw}');
  G.i18n.add({
    // 화자 · 플레이어 줄 (장 넘김 카드 · 엔딩 크레딧)
    '북측군인':'KPA Soldier',
    '플레이어: 김민철 하사 · K2C1 소총 · K7 기관단총':'Player: Staff Sgt. Kim Min-cheol · K2C1 rifle · K7 SMG',
    // 장소
    '서강시 · 폐허 — 아침':'Seogang City · Ruins — Morning','폐허 — 아침':'Ruins — Morning',
    '주석궁 — 저녁':'The Presidential Palace — Evening','주석궁 내부':'Inside the Palace',
    // 전투 · 화면 표시
    '1번째 전투':'Battle 1','2번째 전투':'Battle 2','3번째 전투':'Battle 3',
    '구조물':'Structures','리옥선의 부하':"Ri Ok-seon's guards",'총열 온도':'Barrel heat','과열!':'OVERHEAT!','시한폭탄':'Time bomb',
    '▸ 주석궁의 모든 병사와 구조물을 처리하라':'▸ Take out every soldier and structure at the palace',
    '▸ 남은 구조물을 파괴하라':'▸ Destroy the remaining structures',
    '▸ 남은 병사를 처리하라':'▸ Take out the remaining soldiers',
    '▸ 주석궁 안의 적을 처치하라':'▸ Clear the enemies inside the palace',
    '▸ 집무실 문 앞으로':'▸ Get to the office door',
    '▸ 리옥선의 부하를 처치하라':"▸ Take out Ri Ok-seon's guards",
    // 1.06 확장 구간 (대사 없음 — 목표 줄 · 처치 수 칸만)
    '▸ 증원군을 막아라':'▸ Stop the reinforcements','▸ 옥상을 확보하라':'▸ Secure the roof',
    '▸ 회의실을 수색하라':'▸ Search the conference room','▸ 집무실 복도를 돌파하라':'▸ Break through to the office corridor',
    '증원군':'Reinforcements','웨이브':'Wave','북한군':'KPA',
    '마우스 조준 · 왼쪽 클릭 사격 · 누르고 있으면 회전 · 오른쪽 클릭 회전 유지 · F 방탄판 교체 · 과열되면 잠깐 쉬기':'Mouse aim · Left click fire · hold to spin · Right click keep spinning · F swap plate · Ease off when it overheats',
    'WASD 이동 · Shift 달리기 · Space 점프 · C 앉기 · 달리면서 C 슬라이딩 · 왼쪽 클릭 사격 · 오른쪽 클릭 조준 · R 재장전 · E 줍기 · F 방탄판 교체 · 1–4 무기 · T 스코프 · B 사격 모드':'WASD move · Shift run · Space jump · C crouch · C while sprinting: slide · Left click fire · Right click aim · R reload · E pick up · F swap plate · 1–4 weapons · T scope · B fire mode',
    // 방탄판 HUD · 교체 안내('방탄판' · '방탄판 교체 [F]' · '무방비 · 피격 n/2' …)는 스토리 1 과 같은 글자 → mod_en1.js
    '쏴라!':'Shoot!','[클릭]':'[Click]',
    // 결말 (K7 안내 · 배드엔딩 끝 카드 — '김민철 하사가 쓰러졌다' · '처음 화면' 은 mod_en1 · mod_i18n)
    '리옥선이 장전을 마치기 전에 머리나 몸통을 쏴라':'Shoot her head or body before Ri Ok-seon finishes reloading',
    '조선민주주의인민공화국 승리':"Democratic People's Republic of Korea wins",'대한민국 승리':'Republic of Korea wins',
    // 대사 — 폐허 · 헬기
    '그럼 다들 복수를 시작해봅시다!!':"Then let's all begin our revenge!!",
    '내 타고 온 직승기로 같이 가자우.':'Let us go together — in the chopper I came in.',
    '좋습니다. 가시죠.':"Good. Let's go.",
    '드디어 복수를 하는군!':'At last, we get our revenge!',
    '그 t***fㅅㄲ들한테 미니건으로 갈겨버릴까? 아니면 단검으로 찔러버릴까?':'Should I hose those f**king b*stards with the minigun? Or stick them with a knife?',
    '어쨌든 드갑시다!':"Whatever — let's go in!",
    // 대사 — 주석궁 외부
    '저기 종간나ㅅㄲ들이다!!':'There they are, the sons of b*tches!!',
    '큰일 날 뻔 했어.':'That was close.',
    '감사합니다.':'Thank you, sir.',
    '너. 미니건 쏴본적 있어?':'You. Ever fired a minigun?',
    '아뇨.':'No, sir.',
    '그럼 지금 쏴봐.':'Then fire it now.',
    '제가요..?':'Me..?',
    '그래.':'Yes, you.',
    '빨리 해봐, 대령님이 시키셨잖아.':'Hurry up — the Colonel gave you an order.',
    '옙!':'Yes, sir!',
    '김민철! 지금 주석궁 안에 잠입할 사수가 부족하다! 들어갈 수 있는가?':"Kim Min-cheol! We're short of shooters to get inside the palace! Can you go in?",
    '예! 들어갈 수 있습니다!':'Yes, sir! I can go in!',
    '그럼 내려가세!':"Then let's go down!",
    // 대사 — 주석궁 안 · 결말
    '드가자!!':'Move in!!',
    '리옥선은 집무실에 있을 겁네다!':'Ri Ok-seon will be in her office!',
    '두개골을 으스러주마!!!':"I'll crush your skulls!!!",
    't***f!':'F**k!',
    '탄약이 부족하다!':"I'm out of ammo!",
    '여기!':'Here!',
    '윽!':'Ugh!',
    // 엔딩 크레딧 (mod_credits) — 인물 이름 · 무기 이름 · 이야기 제목은 공용 사전(mod_i18n · mod_enarms)에, '스토리 1 · 4 · 5' 는 mod_i18n 패턴
    '제 2차 한국전쟁':'Second Korean Wars',// 영어에서는 로고 아래 이 줄을 숨김 (로고 SECOND KOREAN WARS 가 곧 영어 제목)
    '개발사':'Developer','프로그래밍 · 그래픽 · 사운드':'Programming · Graphics · Sound',
    // 만든 사람들 — 이름은 가린 글자(*) 그대로 두고 로마자로 (성은 흔히 쓰는 표기 · 이름은 게임 인물처럼 국어의 로마자 표기법)
    '총괄':'Executive','총괄 디렉터':'Executive Director','성우':'Voice Cast','연출':'Direction','스토리 기획':'Story','더빙 대본':'Dubbing Script',
    '제작 지원':'Production Support','제작 공간 지원':'Production Space','구름반':'Gureumban',
    '제공':'Contributors','해킹 방지 프로그램 제공':'Anti-Hack Program','아이스크림 가게 로고 제공':'Ice Cream Shop Logo','김도윤의 구름 바라':"Kim Do-yun's Gureum Bara",
    '박창원 / 신영호':'Park Chang-won / Shin Yeong-ho','이자용 / 고혁명':'Lee Ja-yong / Ko Hyeok-myeong','북한병사들':'KPA soldiers',
    '조*준':'Cho *-jun','권*현':'Kwon *-hyeon','신*우':'Shin *-u','권*민':'Kwon *-min','김*민':'Kim *-min','김*윤':'Kim *-yun','김*윤, 신*우, 조*준':'Kim *-yun, Shin *-u, Cho *-jun',
    '이야기':'Chapters','등장인물':'Cast','대한민국 국군':'Republic of Korea Armed Forces','조선민주주의인민공화국':"Democratic People's Republic of Korea",'그 밖의 인물':'Others',
    '뉴스 속보로만 전해짐':'Only reported in the breaking news','스토리 1 · 2 · 4 는 뉴스 · 해설로만 언급':'Stories 1 · 2 · 4: mentioned only in the news and narration',
    '쓰러진 이들':'In Memory','등장 무기':'Weapons','투척단검 · 단검':'Throwing knives · Dagger',// '단검' 하나는 터치 버튼(STAB)과 겹침 → 한 줄 통째로
    '만든 방법':'How It Was Made','Three.js 기반 자체 엔진 (WebGPU · WebGL2)':'A custom engine built on Three.js (WebGPU · WebGL2)',
    '모델은 Blender 스크립트로, 텍스처 · 음악 · 효과음은 코드로 만들었습니다':'Models are built with Blender scripts; textures, music and sound effects are generated in code',
    '스튜디오 로고 · 목소리 녹음 말고는 그림 · 소리 · 글꼴 파일 없이 HTML 한 파일':'One HTML file — no image, sound or font files apart from the studio logo and the voice recordings',
    '로고 그림 · 목소리 녹음 말고는 그림 · 소리 · 글꼴 파일 없이 HTML 한 파일':'One HTML file — no image, sound or font files apart from the logos and the voice recordings',
    '플랫폼':'Platforms','PC (Electron) · Android (AndroidX WebKit) · iOS · 브라우저':'PC (Electron) · Android (AndroidX WebKit) · iOS · Browser',
    // 영감을 받은 작품 (작품 이름 줄 'Call of Duty: Modern Warfare 4' 는 두 언어 같음) · 고지 문구는 제작자가 정한 글자 그대로
    '영감을 받은 작품':'Inspired by',
    '본 게임은 〈콜 오브 듀티: 모던 워페어〉 시리즈에서 영감을 받아 제작된 비상업적 독립 창작물이며, 원작 제작사(Activision)와는 무관합니다. 언급된 모든 상표 및 저작권은 각 원저작권자에게 있습니다.':'This is an independent, non-commercial fan project inspired by the Call of Duty: Modern Warfare series. It is not affiliated with, endorsed, or sponsored by Activision. All trademarks and copyrights belong to their respective owners.',
    '플레이해 주셔서 감사합니다':'Thank you for playing',
    'Space 누르고 있기 · 빨리 감기':'Hold Space · fast-forward','화면을 누르고 있으면 빨리 감기':'Press and hold the screen to fast-forward',
  });
}
