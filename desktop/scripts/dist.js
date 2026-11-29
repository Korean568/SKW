/*
 * npm run dist:win | dist:mac | dist:linux   (= node scripts/dist.js --win | --mac | --linux [electron-builder 옵션 더])
 *
 * 1) prepare-app.js 로 스토리 게임을 app/ 에 새로 빌드
 * 2) electron-builder 로 묶기. 파일 이름에는 버전을 넣지 않는다 (0.17 부터 — 버전마다 이름이 달라 헷갈려서):
 *    SecondKoreanWars-win-x64.zip · -win-x64-portable.exe · -mac-arm64.zip · -mac-x64.zip · -linux-x86_64.AppImage · -linux-x64.tar.gz
 *    (SKW_LABEL 환경 변수는 예전 이름 규칙의 흔적 — 지금 artifactName 은 읽지 않는다)
 *    앱 안 버전(app.getVersion(), 자동 업데이트 비교)은 package.json 의 version (내부 번호) 그대로.
 */
'use strict';
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { version, label } = require('./version')();

const DESK = path.join(__dirname, '..');
execFileSync(process.execPath, [path.join(__dirname, 'prepare-app.js')], { stdio: 'inherit', cwd: DESK });
console.log(`[dist] Second Korean Wars ${label} (내부 ${version}) 묶는 중…`);
const args = process.argv.slice(2);
if (!args.includes('--publish')) args.push('--publish', 'never');
const r = spawnSync(process.execPath, [require.resolve('electron-builder/cli.js'), ...args], {
  stdio: 'inherit', cwd: DESK, env: { ...process.env, SKW_LABEL: label },
});
process.exit(r.status == null ? 1 : r.status);
