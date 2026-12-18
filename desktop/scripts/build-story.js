/*
 * 스토리 게임 한 파일 빌드 (PC판 공용): source/build.js --story 로 빌드하고 오프닝 <script> 한 줄을 뺀 HTML 을 돌려준다.
 *   prepare-app.js  → 앱 안에 넣을 app/index.html
 *   publish-update.js → 자동 업데이트용 update/game.gz
 * 둘이 같은 함수를 써서 앱에 든 게임과 업데이트로 받는 게임이 바이트 단위로 같다.
 * 게임 안에는 package.json 의 skwLabel · version 이 G.LABEL · G.VERSION 으로 들어간다 (source/build.js). 들어갔는지 빌드 기록으로 확인.
 *
 * buildStory({ game: 'tkw' }) → 제 3차 한국전쟁: source/build.js --tkw (앱 · 자동 업데이트 공용, 오프닝 한 줄은 똑같이 뺀다)
 *   번호는 source/tkw-version.json → 게임 안 G.TKW_LABEL · G.TKW_VERSION (빌드 기록 'TKW 버전: 1.00 (내부 1.0.0)' 으로 확인)
 *   game 을 안 주거나 'skw' 면 예전과 바이트 단위로 같은 SKW 스토리 게임. 환경 변수는 읽지 않는다 (부르는 쪽이 game 을 넘김)
 * 돌려줌: { html, openingRemoved, version, label, game }
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const readVersion = require('./version');

const DESK = path.join(__dirname, '..');
const REPO = path.join(DESK, '..');
const OPENING = /<script\b[^>]*\bsrc=["']?clkky-opening\.js["']?[^>]*>\s*<\/script>/gi;
const OPENING_TKW = /<script\b[^>]*\bsrc=["']?(?:\.\.\/)?clkky-opening\.js["']?[^>]*>\s*<\/script>/gi; // 제 3차 한국전쟁: src="../clkky-opening.js" data-game="tkw"

module.exports = function buildStory({ game } = {}) {
  const tkw = game === 'tkw';
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skw-')), 'story.html');
  let log;
  try {
    log = execFileSync(process.execPath, [path.join(REPO, 'source', 'build.js'), tmp, tkw ? '--tkw' : '--story'], {
      stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, NODE_PATH: [path.join(DESK, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter) }, // 바깥 NODE_PATH (esbuild 가 깔린 곳) 도 뒤에 이어 붙인다 — tools/node_modules 가 없는 worktree 에서도 빌드
    }).toString();
  } catch (e) { throw new Error((tkw ? '제 3차 한국전쟁 빌드 실패 (source/build.js --tkw): ' : '스토리 게임 빌드 실패 (source/build.js --story): ') + e.message); }
  let version, label;
  if (tkw) {
    if (!log.includes('제 3차 한국전쟁 (Third Korean Wars)')) throw new Error('빌드 결과가 제 3차 한국전쟁이 아닙니다:\n' + log);
    ({ version, label } = readVersion.tkw());
    if (!log.includes(`TKW 버전: ${label} (내부 ${version})`)) throw new Error(`게임에 TKW 버전 ${label} (내부 ${version}) 이 들어가지 않았습니다:\n` + log);
  } else {
    if (!log.includes('스토리 게임 (PC판)')) throw new Error('빌드 결과가 스토리 게임이 아닙니다:\n' + log);
    ({ version, label } = readVersion());
    if (!log.includes(`버전: ${label} (내부 ${version})`)) throw new Error(`게임에 버전 ${label} (내부 ${version}) 이 들어가지 않았습니다:\n` + log);
  }
  let html = fs.readFileSync(tmp, 'utf8');
  fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
  const re = tkw ? OPENING_TKW : OPENING;
  const n = (html.match(re) || []).length;
  html = html.replace(re, '');
  if (/clkky-opening\.js/.test(html)) throw new Error('clkky-opening.js 를 부르는 곳이 남아 있습니다');
  return { html, openingRemoved: n, version, label, game: tkw ? 'tkw' : 'skw' };
};
