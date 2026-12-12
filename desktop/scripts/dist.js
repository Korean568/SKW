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
 *
 * 제 3차 한국전쟁: node scripts/dist.js --linux --tkw  (또는 SKW_GAME=tkw npm run dist:linux)
 *    prepare-app 도 --tkw 로 · electron-builder 설정은 tkw-builder.js 가 만든 것을 임시 파일로 --config 에 넘긴다 (package.json 은 그대로)
 *    결과는 dist-tkw/: ThirdKoreanWars.exe · ThirdKoreanWars-Windows.zip · ThirdKoreanWars-Mac-AppleSilicon.zip · ThirdKoreanWars-Mac-Intel.zip ·
 *    ThirdKoreanWars.AppImage · ThirdKoreanWars.tar.gz   — 버전은 source/tkw-version.json (앱 안 version = 그 내부 번호)
 *    --tkw 는 electron-builder 에 넘기지 않는다.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const readVersion = require('./version');

const GAME = readVersion.game(); // 'skw' (기본) | 'tkw'
const TKW = GAME === 'tkw';
const { version, label } = readVersion.forGame(GAME);

const DESK = path.join(__dirname, '..');
execFileSync(process.execPath, [path.join(__dirname, 'prepare-app.js'), ...(TKW ? ['--tkw'] : [])], { stdio: 'inherit', cwd: DESK });
console.log(`[dist] ${TKW ? 'Third Korean Wars (제 3차 한국전쟁)' : 'Second Korean Wars'} ${label} (내부 ${version}) 묶는 중…`);
const args = process.argv.slice(2).filter((a) => a !== '--tkw');
if (!args.includes('--publish')) args.push('--publish', 'never');
let tmp = null;
if (TKW) { // package.json 의 "build" 를 복사해 TKW 칸만 바꾼 설정 (tkw-builder.js) → 임시 파일 → --config
  const { tkwConfig } = require('./tkw-builder');
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tkw-'));
  const cfg = path.join(tmp, 'electron-builder.json');
  fs.writeFileSync(cfg, JSON.stringify(tkwConfig(require(path.join(DESK, 'package.json')).build, { version, label }), null, 2));
  args.push('--config', cfg);
}
const r = spawnSync(process.execPath, [require.resolve('electron-builder/cli.js'), ...args], {
  stdio: 'inherit', cwd: DESK, env: { ...process.env, SKW_LABEL: label },
});
if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
if (r.status === 0) { // Mac zip: arm64 → AppleSilicon · x64 → Intel
  const P = TKW ? 'ThirdKoreanWars' : 'SecondKoreanWars', dist = path.join(DESK, TKW ? 'dist-tkw' : 'dist');
  const MAC = { [`${P}-Mac-arm64.zip`]: `${P}-Mac-AppleSilicon.zip`, [`${P}-Mac-x64.zip`]: `${P}-Mac-Intel.zip` };
  for (const [a, b] of Object.entries(MAC)) {
    const A = path.join(dist, a), B = path.join(dist, b);
    if (fs.existsSync(A)) { fs.rmSync(B, { force: true }); fs.renameSync(A, B); console.log(`[dist] ${a} → ${b}`); }
  }
}
process.exit(r.status == null ? 1 : r.status);
