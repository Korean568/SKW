/*
 * 제 3차 한국전쟁(Third Korean Wars) PC 앱의 electron-builder 설정 — dist.js --tkw 가 임시 파일로 써서 --config 로 넘긴다.
 *
 * package.json 은 SKW 앱 안(asar)에 그대로 들어가므로 고치지 않는다. 대신 package.json 의 "build" 를 통째로 복사해
 * 제 3차 한국전쟁에 맞는 칸만 바꾼다 (electron-builder 는 --config 파일이 있으면 "build" 를 섞지 않고 그 파일만 쓰므로 빠진 칸이 없게).
 *   appId com.thirdkoreanwars.game · 이름 Third Korean Wars · 결과 폴더 dist-tkw · 아이콘 build/tkw/icon.png
 *   파일 이름 (버전 · 기기 번호 없이): ThirdKoreanWars.exe (설치 없이 바로 실행) · ThirdKoreanWars-Windows.zip ·
 *     ThirdKoreanWars-Mac-arm64.zip · -Mac-x64.zip (dist.js 가 -Mac-AppleSilicon.zip · -Mac-Intel.zip 으로 바꿈) · ThirdKoreanWars.AppImage · ThirdKoreanWars.tar.gz
 *   extraMetadata → 앱 안 package.json: name · productName (사용자 폴더 · macOS 앱 이름 · Windows exe 이름) · version (app.getVersion() = 자동 업데이트 비교)
 *     game 'tkw' (main.js 가 제 3차 한국전쟁 업데이트 주소 · 창 제목을 고름) · tkwLabel (보이는 번호). skwLabel 도 TKW 번호로 덮어 SKW 번호가 남지 않게
 *   itch.io 실행 설정은 itch/tkw/.itch.toml (지금은 TKW 를 itch.io 에 올리지 않지만 같은 모양으로 둠)
 * node scripts/tkw-builder.js → 설정을 JSON 으로 찍어 봄 (확인용)
 */
'use strict';
const path = require('path');

const ICON = 'build/tkw/icon.png';
const ITCH = { from: 'itch/tkw/.itch.toml', to: '.itch.toml' };

function tkwConfig(skwBuild, { version, label }) {
  if (!skwBuild || typeof skwBuild !== 'object') throw new Error('package.json 의 "build" 가 없습니다');
  if (!/^\d+\.\d+\.\d+$/.test(String(version)) || !/^\d+\.\d\d$/.test(String(label))) throw new Error(`TKW 버전이 이상합니다: ${label} (${version})`);
  const c = JSON.parse(JSON.stringify(skwBuild)); // 깊은 복사 — SKW 설정은 그대로 둠
  c.appId = 'com.thirdkoreanwars.game';
  c.productName = 'Third Korean Wars';
  c.directories = { output: 'dist-tkw', buildResources: 'build' };
  c.artifactName = 'ThirdKoreanWars-${os}-${arch}.${ext}';
  c.extraMetadata = {
    name: 'third-korean-wars',
    productName: 'Third Korean Wars',
    version,
    description: 'Third Korean Wars (제 3차 한국전쟁) - PC 앱',
    game: 'tkw',
    tkwLabel: label,
    skwLabel: label,
    skwLock: false,
  };
  c.win = { ...c.win, artifactName: 'ThirdKoreanWars-Windows.${ext}', icon: ICON, extraFiles: [{ ...ITCH }] };
  c.portable = { ...c.portable, artifactName: 'ThirdKoreanWars.${ext}' };
  c.mac = { ...c.mac, artifactName: 'ThirdKoreanWars-Mac-${arch}.${ext}', icon: ICON };
  c.linux = { ...c.linux, artifactName: 'ThirdKoreanWars.${ext}', icon: ICON, executableName: 'third-korean-wars', synopsis: 'Third Korean Wars (제 3차 한국전쟁)', extraFiles: [{ ...ITCH }] };
  return c;
}

module.exports = { tkwConfig };

if (require.main === module) {
  const pkg = require(path.join(__dirname, '..', 'package.json'));
  console.log(JSON.stringify(tkwConfig(pkg.build, require('./version').tkw()), null, 2));
}
