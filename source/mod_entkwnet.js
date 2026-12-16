'use strict';
/* ENTKWNET — 제 3차 한국전쟁 멀티플레이 영어 사전 (mod_tkwnet 로비 · 방 · 알림 · HUD · mod_tkw 진행 카드 · 일시정지 · mod_tkwbase 함께 탈출). 대사 없음
   확인 · 돌아가기 · 취소 · 시작 · 다시 하기 · 계속하기 · 설정 · 준비 중 · 헬기가 격추되었다 · 폭격기가 격추되었다 · 임무 실패 · 북한군에게 당했다 · 체크포인트에서 다시 는 다른 영어 사전의 것을 그대로 씀 (한 한국어 = 한 영어) */
if (G.i18n) {
  const CS = { '알파': 'Alpha', '브라보': 'Bravo', '찰리': 'Charlie', '델타': 'Delta', '에코': 'Echo', '폭스트롯': 'Foxtrot', '골프': 'Golf', '호텔': 'Hotel', '인디아': 'India', '줄리엣': 'Juliet' };
  const EV = { '참가': 'joined', '나감': 'left', '연결 끊김': 'disconnected' };
  G.i18n.add(CS);
  G.i18n.add({
    /* 멀티플레이 화면 · 로비 */
    '친구와 함께 방을 만들거나 참가해요. 바로 진행을 누르면 혼자서 시작해요.': 'Create or join a room with friends. Press Play Now to start on your own.',
    '참가': 'Join', '방 코드': 'Room Code', '코드 복사': 'Copy Code', '복사했어요': 'Copied', '친구에게 코드를 알려 주세요': 'Tell your friends this code',
    '방장': 'Host', '나': 'Me', '연결 중…': 'Connecting…', '연결 끊김': 'Disconnected', '자리 비움': 'Away', '내보내기': 'Kick', '나가기': 'Leave',
    '방장이 시작하기를 기다리는 중': 'Waiting for the host to start', '다음 장면에서 함께해요': 'You will join at the next scene',
    '방 코드 6자리를 넣어요': 'Enter the 6-letter room code', '이미 시작한 방이에요 · 곧 들어가요': 'This room has already started · Joining soon',
    /* 알림 (못 들어감 · 끝남) */
    '방을 찾을 수 없어요': 'Room not found', '방이 가득 찼어요 (최대 4명)': 'The room is full (up to 4 players)', '방에서 내보내졌어요': 'You were removed from the room',
    '버전이 달라 참가할 수 없어요': 'Different version — cannot join', '방장이 방을 닫았어요': 'The host closed the room', '방장과 연결이 끊겼어요': 'Lost connection to the host',
    '이 기기에서는 멀티플레이를 할 수 없어요': 'Multiplayer is not available on this device', '연결하지 못했어요': 'Could not connect', '인터넷 연결을 확인해 주세요': 'Please check your internet connection',
    '방을 닫을까요? 모두 처음 화면으로 돌아가요': 'Close the room? Everyone returns to the main menu', '방을 나갈까요?': 'Leave the room?',
    '방으로 돌아갈까요? 모두 방으로 돌아가요': 'Return to the room? Everyone goes back to the room', '방으로 돌아가기': 'Back to Room', '방 나가기': 'Leave Room',
    '방이 닫혔어요': 'The room was closed', '방장이 나갔어요': 'The host left', '연결이 끊겼어요': 'Disconnected',
    /* 1.0.2: 어디서 막혔는지 · 우회 연결 */
    '신호 서버에 닿지 않아요': "Can't reach the signaling server", '학교 · 회사 인터넷이 막았을 수 있어요 · 다른 인터넷(휴대폰 핫스팟 등)으로 해 보세요': 'A school or office network may be blocking it · Try another connection (such as a phone hotspot)',
    '방장 게임이 응답하지 않아요': "The host's game is not answering", '방장이 게임을 켜 두었는지 확인해 주세요': 'Make sure the host still has the game open',
    '직접 연결과 우회 연결 모두 실패했어요': 'Both the direct and the relay connection failed', '잠시 뒤 다시 하거나 한 사람이 다른 인터넷(휴대폰 핫스팟 등)으로 바꿔 보세요': 'Try again in a moment, or have one player switch to another connection (such as a phone hotspot)',
    '방장 게임이 우회 연결을 몰라요': "The host's game doesn't support the relay connection", '방장도 게임을 최신 버전으로 업데이트해 주세요': 'Ask the host to update the game to the latest version',
    '방장이 들여보내 주지 않았어요': 'The host did not let you in', '잠시 뒤 다시 참가해 보세요': 'Try joining again in a moment',
    /* 1.0.4: 방장 게임 오류 · 방장 신호 길 상태 */
    '방장 게임에서 연결을 만들지 못했어요': "The host's game couldn't set up the connection", '방장이 게임을 다시 켠 뒤 다시 참가해 보세요': 'Ask the host to restart the game, then try joining again',
    '신호 연결 하나를 다시 잇는 중이에요': 'Reconnecting one signaling link', '신호 서버와 연결이 끊겨 다시 잇는 중이에요 · 지금은 친구가 들어올 수 없어요': "Lost the signaling server, reconnecting · Friends can't join right now",
    '신호 서버와 연결이 끊겨 다시 잇는 중이에요': 'Lost the signaling server, reconnecting', '지금은 친구가 들어올 수 없어요': "Friends can't join right now",
    '우회': 'Relay',
    /* 게임 중 */
    '방장이 일시정지했어요': 'The host paused the game', '방장을 기다리는 중': 'Waiting for the host', '방장이 다시 시작하기를 기다리는 중': 'Waiting for the host to restart',
    '국정원 요원': 'NIS Agent', '쓰러졌다': 'You are down', '모두 탈출 지점에 모여야 해요': 'Everyone must gather at the extraction point',
  });
  G.i18n.re([
    [/^최대 (\d+)명 · 모두 같은 편$/, 'Up to $1 players · All on the same side'],
    [/^참가자 (\d+)\/(\d+)$/, 'Players $1/$2'],
    [/^방장 (.+) · 내 게임 (.+)$/, 'Host $1 · My game $2'],
    [/^다시 연결하는 중… (\d+)초$/, 'Reconnecting… $1s'],
    [/^(알파|브라보|찰리|델타|에코|폭스트롯|골프|호텔|인디아|줄리엣) (참가|나감|연결 끊김)$/, (m, c, e) => CS[c] + ' ' + EV[e]],
    [/^(\d+)초 뒤 친구 곁에서 다시$/, 'Back next to a friend in $1s'],
    [/^(\d+)초 뒤 다시 합류$/, 'Rejoining in $1s'],
    [/^(\d+)초 뒤 다시 출격$/, 'Back in the air in $1s'],
    [/^탈출 지점까지 (\d+) m · (\d+)\/(\d+)명$/, 'Extraction point: $1 m · $2/$3'],
  ]);
}
