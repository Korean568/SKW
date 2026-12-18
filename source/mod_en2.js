'use strict';
/* 영어 사전 (en2) — G.i18n.add({한국어:'English'}) · 스토리 2 (북한 마을 : 5일전으로) */
{
  G.i18n.add({
    // 장면 제목 · 해설
    '전쟁이 시작하기 5일 전':'Five days before the war',
    '리충성이 국무위원장이 되자마자, 그의 누나 리옥선은 한국과 내통하거나 스파이이거나 무고한데 의심받는 시민들을 처형한다. 당신은 여기서 북한 군인 ‘동무’이다.':
      "The moment Ri Chung-seong became Chairman, his sister Ri Ok-seon began executing citizens suspected of colluding with the South, of spying, or of nothing at all. You are a North Korean soldier: 'Comrade'.",
    // 대사
    '모든 가주들을 끌어내라우.':'Drag out every head of household!',
    '예 알겠습니다 리옥선 동지.':'Understood, Comrade Ri Ok-seon.',
    '동무. 저 집에 있는 사람 끌어내라우. 난 이집을 맡겠소.':'Comrade. Drag out whoever is in that house. I shall take this one.',
    '예!':'Yes, Comrade!',
    '이 집은 빈 것 같습네다.':'This house appears to be empty.',
    '그럼 나와 함께 이 집을 수색하라우.':'Then search this one with me.',
    '여기 사람 한명있습네다!':"There's one hiding in here!",
    '처형하라우.':'Execute the traitor.',
    '그럼 배반자와 함께 죽으시오.':'Then you shall die with the traitor.',
    '남은 배반자들도 다 처리하라우. 마을도 싹다 불태우고.':'Deal with the rest of the traitors. And burn the whole village to the ground.',
    // 목표 (▸ …)
    '▸ 저 집 문을 부숴라':'▸ Break down the door of that house','저 집 문을 부숴라':'Break down the door of that house',
    '▸ 집을 수색하라':'▸ Search the house','집을 수색하라':'Search the house',
    '▸ 고혁명 동무와 함께 저 집을 수색하라':'▸ Search that house with Comrade Ko Hyeok-myeong','고혁명 동무와 함께 저 집을 수색하라':'Search that house with Comrade Ko Hyeok-myeong',
    '▸ 숨어 있던 사람을 끌어내라':'▸ Drag out the one in hiding','숨어 있던 사람을 끌어내라':'Drag out the one in hiding',
    '▸ 광장의 처형장으로 끌고 가라':'▸ Drag them to the execution ground in the square','광장의 처형장으로 끌고 가라':'Drag them to the execution ground in the square',
    // 상호작용 · 조작
    '[E] 문 부수기':'[E] Break down door','[E] 끌고 가기':'[E] Drag away',
    'WASD 이동 · 마우스 둘러보기 · Shift 달리기 · Space 점프 · E 상호작용':'WASD move · Mouse look · Shift run · Space jump · E interact',
    '우클릭 조준 · E 줍기 · R 재장전 · T 스코프 · B 사격 모드 · 1–4 무기 · 휠 무기 교체':'Right-click aim · E pick up · R reload · T scope · B fire mode · 1–4 weapons · Wheel switch weapon',
    // 선택
    '처형':'Execute','거절':'Refuse',
    // 1.06 확장 (CONTRACT v9 · 대사 없음 — 목표 줄 · [E] 안내 · 알림 · 실패 카드만)
    '▸ 도망자를 잡아라':'▸ Catch the runner','도망자를 잡아라':'Catch the runner',
    '▸ 경비병이 올 때까지 붙잡고 있어라':'▸ Hold him until the guard arrives','경비병이 올 때까지 붙잡고 있어라':'Hold him until the guard arrives',
    '▸ 고혁명 동무에게 돌아가라':'▸ Report back to Comrade Ko Hyeok-myeong','고혁명 동무에게 돌아가라':'Report back to Comrade Ko Hyeok-myeong',
    '[E] 광장으로 데려가기':'[E] Take to the square','[E] 붙잡기':'[E] Grab','[E] 꽉 붙잡기':'[E] Hold on','[E] 수색하기':'[E] Search',
    '비었음':'Empty',
    '방장을 기다리는 중':'Waiting for the host', // 실패 카드 #s2d 의 손님 줄 (mod_ennet 과 같은 글자 — 스토리 모듈만 켠 화면에서도 영어)
    '실패':'Failed','도주자를 놓쳤다':'The runner got away','작전 구역을 벗어났다':'You left the operation area','시간이 다 됐다':'Time ran out','끌고 갈 사람이 죽었다':'The person you had to bring is dead',
  });
  G.i18n.re([// 수가 들어간 글자 (1.06)
    [/^▸ 마을 주민을 광장에 모아라 \((\d+)\/(\d+)\)$/,'▸ Gather the villagers in the square ($1/$2)'],
    [/^마을 주민을 광장에 모아라 \((\d+)\/(\d+)\)$/,'Gather the villagers in the square ($1/$2)'],
    [/^▸ 집을 수색하라 \((\d+)\/(\d+)\)$/,'▸ Search the house ($1/$2)'],
    [/^집을 수색하라 \((\d+)\/(\d+)\)$/,'Search the house ($1/$2)'],
    [/^(\d+)초$/,'$1 s'],// 끌기 남은 시간 '▸ … · 45초'
    [/^작전 구역으로 돌아가라 \((\d+)\)$/,'Return to the operation area ($1)'],
  ]);
}
