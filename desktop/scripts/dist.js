/*
 * npm run dist:win | dist:mac | dist:linux   (= node scripts/dist.js --win | --mac | --linux [electron-builder 옵션 더])
 *
 * 1) prepare-app.js 로 스토리 게임을 app/ 에 새로 빌드
 * 2) electron-builder 로 묶기. 받는 사람이 헷갈리지 않게 파일 이름은 짧게 (버전 · 기기 번호 없이, 0.17 부터):
 *      SecondKoreanWars.exe (Windows 바로 실행) · SecondKoreanWars-Windows.zip · SecondKoreanWars-Mac-AppleSilicon.zip ·
 *      SecondKoreanWars-Mac-Intel.zip · SecondKoreanWars.AppImage · SecondKoreanWars.tar.gz   (package.json 의 artifactName)
 *    Mac 은 electron-builder 가 arm64 · x64 로 이름을 붙이므로 묶은 뒤 AppleSilicon · Intel 로 바꾼다 (아래 MAC)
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
if (r.status === 0) { // Mac zip: arm64 → AppleSilicon · x64 → Intel
  const fs = require('fs'), dist = path.join(DESK, 'dist');
  const MAC = { 'SecondKoreanWars-Mac-arm64.zip': 'SecondKoreanWars-Mac-AppleSilicon.zip', 'SecondKoreanWars-Mac-x64.zip': 'SecondKoreanWars-Mac-Intel.zip' };
  for (const [a, b] of Object.entries(MAC)) {
    const A = path.join(dist, a), B = path.join(dist, b);
    if (fs.existsSync(A)) { fs.rmSync(B, { force: true }); fs.renameSync(A, B); console.log(`[dist] ${a} → ${b}`); }
  }
}
process.exit(r.status == null ? 1 : r.status);
