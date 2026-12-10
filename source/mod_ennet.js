'use strict';
/* 영어 사전 (ennet · 1.07 온라인) — G.i18n.add({한국어:'English'}) · G.i18n.re
   로비 (mod_lobby) · 게임 중 알림 · 호출 부호 (mod_net) · 쓰러짐 카드 · 집결지 (mod_fps · mod_coop) · 설정 (mod_desktop) */
{
  if (G.i18n) {
    const CS = { '알파': 'Alpha', '브라보': 'Bravo', '찰리': 'Charlie', '델타': 'Delta', '에코': 'Echo', '폭스트롯': 'Foxtrot', '골프': 'Golf', '호텔': 'Hotel', '인디아': 'India', '줄리엣': 'Juliet' };
    const cs = s => CS[s] || s;
    G.i18n.add(CS);
    G.i18n.add({
      /* ── 로비: 첫 화면 · 참가 ── */
      '방 만들기': 'Create Room', '방 참가': 'Join Room', '다시 참가': 'Rejoin',
      '친구와 함께 캠페인 · 최대 10명 · 모두 같은 편': 'Campaign with friends · up to 10 · always on the same side',
      '연결 중…': 'Connecting…', '방 코드': 'Room Code', '코드 복사': 'Copy Code', '복사했습니다': 'Copied',
      '코드를 친구에게 알려 주세요': 'Share this code with your friends',
      '참가자': 'Players', '방장': 'Host', '나': 'You', '나가기': 'Leave', '내보내기': 'Kick',
      '참가할 방 코드': 'Room code to join', '참가': 'Join',
      '방장이 시작하기를 기다리는 중': 'Waiting for the host to start', '다음 전투에서 합류합니다': 'You will join at the next fight', '곧 합류합니다': 'Joining soon',
      '들어오게 하기': 'Let in', '거절하기': 'Decline', '난이도 ·': 'Difficulty ·',
      /* ── 로비: 안 될 때 ── */
      '방을 찾을 수 없습니다': 'Room not found', '방이 가득 찼습니다 (최대 10명)': 'The room is full (max 10)',
      '버전이 달라 참가할 수 없습니다': 'Cannot join: different game versions',
      '둘 다 최신 버전으로 업데이트한 뒤 다시 참가하세요': 'Update both games to the latest version, then join again',
      '이미 시작한 방입니다 · 방장이 들여보내 주면 들어갑니다': 'This room has started · you will enter when the host lets you in',
      '방장이 참가를 거절했습니다': 'The host declined', '내보내졌습니다': 'You were removed from the room',
      '연결하지 못했습니다': 'Could not connect', '네트워크가 막혀 있거나 신호 서버에 닿지 않습니다': 'The network may be blocking it, or the signaling server is unreachable',
      '이 기기에서는 온라인을 쓸 수 없습니다': 'Online is not available on this device',
      '방장이 방을 닫았습니다': 'The host closed the room', '방장과 연결이 끊겼습니다': 'Lost connection to the host',
      /* ── 게임 중 ── */
      '방장이 일시정지했습니다': 'The host paused the game', '방장을 기다리는 중': 'Waiting for the host',
      '자리 비움': 'Away', '연결 끊김': 'Disconnected',
      '방을 나갈까요?': 'Leave the room?', '방을 닫을까요? 모두 처음 화면으로 돌아갑니다': 'Close the room? Everyone returns to the title screen',
      '방을 나간 뒤 적용됩니다': 'Will apply after you leave the room',
      '모두 쓰러졌다 · 체크포인트부터 다시': 'Everyone is down · restarting from the checkpoint',
      '집결지에서 다시 · 3초간 무적': 'Back at the rally point · invincible for 3 s',
      '다른 사람을 기다리는 중': 'Waiting for the others',
      '다음 이야기는 다음 업데이트에서 함께할 수 있습니다': 'The next story can be played together in a future update',
      /* ── 1.08: 스토리 2 ── */
      '시작할 이야기': 'Start at', '시작할 이야기 ·': 'Start at ·', '방장이 고르는 중': 'The host is choosing', '데려온 사람이 고르는 중': 'The one who brought them is choosing'
    });
    G.i18n.re([
      [/^(.+) 참가 요청$/, (m, a) => cs(a) + ' wants to join'],
      [/^(.+) 연결 끊김 · 기다리는 중$/, (m, a) => cs(a) + ' disconnected · waiting'],
      [/^(.+) 참가$/, (m, a) => cs(a) + ' joined'],
      [/^(.+) 나감$/, (m, a) => cs(a) + ' left'],
      [/^방장 (.+) · 내 게임 (.+) · 둘 다 최신 버전으로 업데이트한 뒤 다시 참가하세요$/, 'Host $1 · You $2 · Update both games to the latest version, then join again'],
      [/^다시 연결하는 중… (\d+)초$/, 'Reconnecting… $1 s'],
      [/^(\d+)초 뒤 집결지에서 다시$/, 'Back at the rally point in $1 s'],
      [/^v(.+) \((.+)\) · 프로토콜 (\d+)$/, 'v$1 ($2) · protocol $3'],
      [/^사살 (\d+)$/, 'Kills $1']
    ]);
  }
}
