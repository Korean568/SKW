# 제 2차 한국전쟁 — iPhone · iPad 앱 · App Store 안내

스토리 게임(PC판 · Android 앱과 같은 게임)을 iPhone · iPad 앱으로 포장한 것입니다. 이 문서는 **개발자가 아닌 분**을 위해 썼습니다.

- 앱 이름: **Second Korean Wars** (기기 언어가 한국어면 홈 화면에 **제 2차 한국전쟁**)
- 번들 ID(앱의 고유 주소): `com.secondkoreanwars.game` — Android 패키지 이름과 같습니다. **App Store Connect 에 한 번 등록하면 바꿀 수 없습니다**
- iPhone · iPad 모두 · 가로 화면 전용 · 전체 화면 (상태 막대 숨김, 홈 표시줄 자동 숨김) · 게임 중 화면이 꺼지지 않음
- **iOS · iPadOS 26 이상** — 게임 화면을 그리는 기술(WebGPU)이 iOS 26 부터 들어 있습니다
- 인터넷은 **게임 자동 업데이트**에만 씁니다 (Android 와 같은 파일 · 같은 규칙, 아래 5번). 설치할 때나 실행 중에 묻는 권한이 없습니다

> **꼭 알아 두세요.**
> - 이 앱은 아직 **실제 iPhone 에서 시험해 보지 못했습니다.** 만드는 컴퓨터(Linux)에는 Mac · Xcode 가 없어서, GitHub 의 Mac 컴퓨터(Actions)에서 **빌드 · 자동 시험 · iPhone Simulator(가상 아이폰) 시험**까지만 했습니다 (아래 2번에 결과).
> - **App Store 에 올라가기 전에는 사이드로딩으로만 설치할 수 있습니다.** GitHub Releases · itch.io 에 **서명 없는 IPA**(`SecondKoreanWars.ipa`)가 있고, Windows · Mac 컴퓨터의 AltStore · SideStore · Sideloadly 가 **내 Apple ID 로 서명**해 설치합니다 (무료 Apple ID 는 7일마다 다시 서명 · 앱 3개까지 — 3-1). Android 의 APK 처럼 눌러서 바로 설치되지는 않습니다. (Mac 이 있으면 Xcode 로 직접 빌드해 설치해도 됩니다 — 3-2)
> - 그동안 iPhone 에서는 **브라우저판**을 Safari 로 할 수 있습니다: https://korean568.github.io/SKW/play/ (iOS 26 이상).

## 1. 필요한 기기

| 항목 | 조건 |
|---|---|
| iOS · iPadOS | **26 이상** (설정 › 일반 › 소프트웨어 업데이트) |
| 기기 | iOS 26 이 설치되는 iPhone · iPad. 오래된 기기는 켜져도 느릴 수 있습니다 (그래픽 등급은 자동으로 Very Low 부터 시작해 맞춥니다) |
| 주의 | 저전력 모드에서는 느려질 수 있고, 차단 모드(Lockdown Mode)에서는 WebGPU 가 꺼집니다 |

조건이 안 맞으면 게임이 멈추지 않고 "WebGPU 를 사용할 수 없습니다" 안내 화면을 보여 줍니다 (Simulator 에서 확인함 — 2번).

## 2. 이미 자동으로 되는 것 (제가 해 둔 것)

GitHub 저장소 → **Actions** → 왼쪽 **iOS build**. `ios/` 를 고쳐 `claude/…` 가지에 올리면 저절로 돌고, **Run workflow** 로 직접 돌릴 수도 있습니다. Mac 컴퓨터(`macos-26`)에서:

1. 게임을 소스에서 빌드해 앱에 넣고 (`ios/scripts/prepare-resources.js` — PC판 · Android 와 똑같은 게임 파일), 앱 아이콘 · 버전 번호를 만들고, XcodeGen 으로 Xcode 프로젝트를 만듭니다.
2. **자동 업데이트 단위 시험** (XCTest, 가짜 서버): 새 버전 → 받아서 준비됨 · 가장 높은 버전을 고름 · 막히거나 실패하거나 옛것을 주는 주소가 있어도 늦어지지 않음 · sha256 이 틀리면 아무것도 저장하지 않음 · 앱이 너무 옛것(minShell)이면 받지 않음 · 낮은 버전으로 내려가지 않음 · 확인은 한 번에 하나 · 기록 200줄 · 버전 비교(1.10.0 > 1.9.0) · Node 가 만든 gzip 과 저장소의 진짜 `desktop/update/game.gz` 풀기.
3. **Simulator 연기 시험** (`ios/scripts/smoke.sh`): 가상 iPhone 17 Pro 에 설치해 다섯 번 켜 보고(`--skw-selftest` — 보통 실행에서는 아무 일도 안 함), 가상 iPad Pro 13형에서도 한 번 켜서 결과를 판정합니다 (`ios/scripts/check-selftest.js`) — 아래 표. 처음 세 번(main · relaunch · nogpu)은 `--skw-selftest-bundled` 로 켜서, 피드에 더 새 게임이 있어도 **이 가지에서 빌드해 앱에 넣은 게임**을 시험합니다 (받아서 바꾸는 길은 네 번째 update 가 봅니다). 화면 사진은 실행 기록 맨 끝에 작은 JPEG(base64)로 찍히고, 요약(단위 시험 · 판정 · WebGPU 진단)이 그 뒤에 나옵니다.
4. **실제 기기용(iphoneos) 빌드** — 서명 없이 (`CODE_SIGNING_ALLOWED=NO`). 앱 안에 게임 · 다리 스크립트 · 개인정보 보호 매니페스트(`PrivacyInfo.xcprivacy`)가 있는지, 매니페스트에 없는 "이유가 필요한 API"(systemUptime · 파일 시각)를 쓰지 않는지 확인하고, 하나라도 틀리면 실패합니다.
   (`source/` · `desktop/package.json` · 게임 빌드 도구를 고쳐도 돕니다 — 앱에 게임 전체가 들어가므로)
5. **사이드로딩용 IPA** — 그 앱을 `Payload/SecondKoreanWars.app` 으로 묶어 `SecondKoreanWars-<보이는 번호>-ios.ipa`(Actions 의 Artifacts 안 이름 — GitHub Release · itch.io 에 올릴 때는 버전 없는 `SecondKoreanWars.ipa`)를 만들고(권한 · 심볼릭 링크 그대로), **IPA check** 단계가 zip 이 온전한지 · 맨 위가 `Payload/SecondKoreanWars.app` 하나뿐인지 · `Info.plist` · 실행 파일(실행 권한) · `Game/index.html` 이 들어 있는지 · Info.plist 값(번들 ID · 버전 = skwLabel · 최소 iOS 26.0 · iPhone/iPad) · 풀어 본 앱이 빌드한 앱과 파일 하나하나까지 같은지 확인하고, 풀어 본 앱의 복사본에 ad-hoc 서명을 해 `codesign --verify --strict` 로 검증합니다 (다시 서명할 수 있는 앱인지 — 올리는 IPA 는 서명 없음 그대로). 하나라도 틀리면 실패합니다.
   이 IPA 를 GitHub Releases · itch.io 에 올리는 것은 수동 실행에서 고를 때만입니다 (3-3).

결과 파일: 실행 기록 맨 아래 **Artifacts → second-korean-wars-ios** (IPA · 서명 없는 앱 zip · 시험 결과 JSON · 화면 사진 · 콘솔 기록).

### Simulator 에서 확인한 것

CI 실행 기록에서 확인한 결과입니다 (iPhone 17 Pro · iPad Pro 13형 · iOS/iPadOS 26.5 Simulator, 2026-11-28, Actions 실행 46090179923 · 46091252363 · 46094143941 · 검토 고침 뒤 46100372491, `ios/scripts/check-selftest.js` 의 판정 — 모두 통과).

| 확인한 것 | 결과 |
|---|---|
| 게임 주소 · 보안 출처 | `skw://game/index.html` 로 뜨고 `isSecureContext = true` (WebGPU 가 켜지는 조건) · `crypto.subtle` · `DecompressionStream` 있음 |
| WebGPU | `navigator.gpu` 는 **있음**. 하지만 `requestAdapter()` 가 **null** → 게임이 스스로 "사용 가능한 GPU 어댑터가 없습니다" 안내 화면을 보여 줌 (멈추지 않음). 원인은 아래 7번: GitHub 의 Mac 은 가상 머신이라 GPU 가 WebGPU 를 못 씀 |
| WebGPU 가 아예 없는 기기 | `navigator.gpu` 를 지운 채로 켜면 "WebGPU 를 사용할 수 없습니다" 안내 화면 · 다리(skwDesktop)는 그대로 |
| 안내 화면의 글 | 앱 안에서는 **이 앱에 맞는 세 줄만** (iOS · iPadOS 26 이상 · 차단 모드 예외 · 다시 시작). Safari · Android · PC · 다른 스토어 이야기 없음 (지침 2.3.10, 46100372491 — 이 가지에서 빌드한 게임으로 확인) |
| 안전 영역 | 페이지가 받는 `env(safe-area-inset-*)` = 앱 창의 안전 영역: iPhone 가로 좌 62 · 우 62 · 아래 20, iPad 아래 25 (게임의 터치 버튼 여백 `--sl/--sr/--sb` 가 이 값을 씀) |
| 다리 | `skwDesktop.platform = 'ios'` · 앱(껍데기) 1.6.0 · 게임 번호와 보이는 번호가 띄운 게임과 같음 (앱에 든 1.6.0/0.16, 받은 1.7.0/0.17) · `window.__skwIOS` 있음 |
| 자동 업데이트 | `update.status()` 가 약속한 모양(S) · `update.check()` 가 실제 GitHub 두 주소에 물어 끝난 뒤 돌아옴 (seq 2 — 피드가 0.17 이고 앱에 든 게임이 0.16 이면 **ready**, 같으면 **latest**) |
| 진짜 업데이트 받기 · 적용 | 앱 번호를 1.5.0 으로 속여 켜면(`--skw-selftest-shell`) GitHub 의 **진짜 피드**에서 게임을 받아 gzip 풀기 · sha256 확인 · 저장 뒤 **켤 때 바로 적용** (`S.applied = true`). 받은 게임도 같은 `skw://game` 출처라 **localStorage 가 그대로**이고, 다시 확인하면 latest. 또 시험 도중 실제로 0.17 이 피드에 올라오자(2026-11-28 01:32), 그 뒤에 켠 iPad 시험의 앱(0.16 이 든 앱)이 **0.17 을 받아 켤 때 바로 바꿔** 띄웠습니다 |
| localStorage | 쓰고 → 다른 앱(설정)으로 보내고 → 앱을 끄고 → 다시 켜도 **그대로** |
| 일시정지 고리 | 다른 앱으로 넘어갈 때 앱이 `window.__skwIOS.pause()` 를 부름 (콘솔 `[SKW] lifecycle pause: 0`). 멈춘 소리는 화면이 보이는 동안(제어 센터 · Siri · 전화 배너)에도 게임이 다시 켜지 않음 — Simulator 에는 소리가 없어 PC 의 Playwright 에서 확인 (pause 뒤 1.5초 내내 `suspended`, resume 뒤 `running`) |
| 앱 설정 | 오디오 세션 `.ambient` · 화면 꺼짐 막음(앞에 있을 때) · 상태 막대 숨김 · 홈 표시줄 자동 숨김 · 가로 (874x402, 안전 영역 좌우 62 · 아래 20) · 번들 ID · 버전 0.16 (빌드 10600) |
| iPad | iPad Pro 13형 Simulator 에서도 같은 시험 통과 (1376x1032 가로) |
| JS 오류 | 안내 화면의 `[SKW fatal]` 기록 말고는 없음 |
| 화면 사진 | 가로 · 전체 화면(상태 막대 없음), 왼쪽에 Dynamic Island, 게임의 "WebGPU is not available" 안내 상자가 안전 영역 안 가운데에 — 앱이 원하는 대로 그려짐. 46100372491 부터는 앱에 든(이 가지의) 게임을 띄워 안내 상자에 iOS 앱용 세 줄만 보임 |
| 단위 시험 | XCTest 19개 모두 통과 (가짜 서버 · Node 의 gzip · 저장소의 진짜 `game.gz` · latest.json 값 끝의 줄바꿈 거르기) |
| 기기용 빌드 | `iphoneos` Release arm64 컴파일 성공 (서명 없음) · 최소 iOS 26.0 · 앱 크기 약 0.9 MB · 앱 맨 위 `PrivacyInfo.xcprivacy` 있음(plutil 확인) · 실행 파일에 `systemUptime` · `attributesOfItemAtPath` 없음 (시간은 `clock_gettime_nsec_np` 만) |

### 버전 번호

PC판 · Android 와 같은 `desktop/package.json` 을 씁니다 (규칙은 `desktop/README-itch.md` 의 **버전 번호**).

| Apple 의 이름 | 값 | 예 (0.16) |
|---|---|---|
| 버전 (CFBundleShortVersionString, App Store 에 보이는 번호) | `skwLabel` | 0.16 |
| 빌드 (CFBundleVersion, 올릴 때마다 커져야 함) | 내부 번호 `version` 에서 계산 (Android versionCode 와 같음) | 1.6.0 → 10600 |
| 앱(껍데기) 내부 번호 (Info.plist `SKWShellVersion`, 자동 업데이트의 minShell 과 비교) | `version` | 1.6.0 |

같은 버전을 TestFlight 에 다시 올려야 하면 **Run workflow** 의 `build_number` 칸에 더 큰 숫자(예: 10601)를 넣습니다.

## 3. 내 iPhone 에 설치하기 (App Store 없이 · 무료 Apple ID)

<a name="sideload"></a>
### 3-1. 서명 없는 IPA 로 설치하기 (사이드로딩 · Windows 또는 Mac 컴퓨터)

CI 가 만든 **서명 없는 IPA**(`SecondKoreanWars.ipa`)를 받아, 컴퓨터의 사이드로딩 도구가 **내 Apple ID 로 서명**해 설치하는 방법입니다. Apple Developer Program 없이 되지만, App Store 앱이 아니어서 아래의 제약이 있습니다.
(이 방법은 아직 실제 iPhone 에서 시험해 보지 못했습니다. 도구 이름 · 메뉴는 2026-11 기준이고 도구가 자주 바뀌므로, 다르면 각 도구의 안내를 따르세요. 막히면 화면을 캡처해 GitHub Issues 에 알려 주세요: https://github.com/Korean568/SKW/issues)

**받는 곳**
- GitHub: https://github.com/Korean568/SKW/releases/latest → `SecondKoreanWars.ipa` (iPhone 의 Safari 로 받아도 됨. 파일 이름에는 버전이 없고, 버전은 Release 제목에 있음)
- itch.io: https://whgkwns.itch.io/second-korean-wars → iPhone · iPad 파일 (zip). 풀면 `.ipa` 와 설치 안내 `readme.txt`(한국어 · 영어 — 저장소의 `ios/itch/readme.txt`)가 나옵니다. iPhone 의 **파일** 앱에서는 zip 을 누르면 풀립니다.

**도구** — 하나만 고르고, Apple ID 를 넣는 프로그램이므로 **공식 웹사이트에서만** 받습니다. 걱정되면 게임용 Apple ID 를 새로 만들어 써도 됩니다.

| 도구 | 필요한 컴퓨터 | 설치 · 7일마다 다시 서명 |
|---|---|---|
| **Sideloadly** — https://sideloadly.io | Windows · Mac | 가장 간단: IPA 를 창에 끌어다 놓고 Apple ID 를 넣고 **Start**. 7일이 지나면 컴퓨터에서 다시 Start |
| **AltStore** (컴퓨터에는 AltServer) — https://altstore.io | Windows · Mac | AltServer 로 iPhone 에 AltStore 앱을 먼저 설치 → AltStore 의 **My Apps › +** 에서 IPA 를 고름. 같은 Wi-Fi 의 컴퓨터에 AltServer 가 켜져 있으면 7일이 되기 전에 저절로 새로 고침 |
| **SideStore** — https://sidestore.io | 처음 한 번만 | AltStore 를 바탕으로 만든 것. 처음 설치 · 짝 맺기(pairing file)에만 컴퓨터가 필요하고, 그 뒤로는 iPhone 혼자 새로 고침 (SideStore 안내대로 VPN 앱 LocalDevVPN 을 켜 둠). IPA 는 AltStore 처럼 **My Apps › +** |

Windows 에서는 보통 **Apple 웹사이트에서 받은 iTunes · iCloud** 가 필요합니다 (Microsoft Store 판이 아닌 것 — 도구마다 안내가 다르니 그 웹사이트의 설명을 따르세요). 도구가 iOS 26 을 지원하는 최신 판인지도 확인하세요.

**순서**
1. iPhone · iPad 를 **iOS · iPadOS 26 이상**으로 업데이트 (설정 › 일반 › 소프트웨어 업데이트).
2. 컴퓨터에 도구를 설치하고 iPhone 을 USB 로 연결 → iPhone 에 "이 컴퓨터를 신뢰하겠습니까?" 가 나오면 **신뢰**.
3. 도구에 IPA 를 넣고 내 Apple ID 로 로그인해 설치합니다. 도구가 번들 ID 를 바꾸자고 하거나 스스로 끝에 글자를 붙여도 괜찮습니다 (앱은 번들 ID 에 기대지 않음. 다시 서명할 때는 같은 도구 · 같은 Apple ID 로).
   "App ID 를 쓸 수 없음(not available)" 같은 오류가 나오면 (다른 사람이 같은 번들 ID 를 이미 쓰는 것), 도구의 고급 설정에서 번들 ID 끝에 글자를 몇 개 붙여(예: `com.secondkoreanwars.game.skw1`) 다시 하고, 그 뒤로 다시 서명할 때도 **늘 그 ID** 를 씁니다 (ID 가 바뀌면 다른 앱이 되어 진행이 이어지지 않음). AltStore · SideStore 는 스스로 끝에 팀 ID 를 붙여서 이 오류가 거의 나지 않습니다.
4. **개발자 모드**: iPhone 의 **설정 › 개인정보 보호 및 보안 › 개발자 모드** 켜기 → 재시동 → 잠금을 풀고, 개발자 모드를 켤지 묻는 창에서 켜기로 하고 암호 입력. 이 메뉴는 사이드로딩한 앱이 처음 생긴 뒤에 나타나고, 꺼져 있으면 내 Apple ID 로 서명한 앱이 켜지지 않습니다.
5. **신뢰**: 켤 때 "신뢰하지 않는 개발자" 가 나오면 **설정 › 일반 › VPN 및 기기 관리** → 내 Apple ID → **신뢰**. Sideloadly 로 설치한 앱, 그리고 AltStore · SideStore 앱 자신을 처음 설치했을 때 필요합니다 (AltStore · SideStore 안에서 설치한 앱은 같은 인증서라 보통 다시 안 해도 됨).

**무료 Apple ID 의 제약** (Apple 이 정한 것)
- **7일**: 서명이 7일 뒤 끝나 앱이 켜지지 않습니다. 같은 도구 · 같은 Apple ID 로 다시 서명(새로 고침)하면 다시 켜지고 **진행 · 설정은 남습니다**. 앱을 지우면 진행도 지워집니다. (유료 Apple Developer 계정으로 서명하면 1년)
- **앱 3개**: 사이드로딩한 앱은 한 번에 3개까지입니다 (AltStore · SideStore 앱 자신도 하나로 셈). 또 새 App ID 는 7일에 10개까지.
- 다른 사람에게 설치해 줄 수 없습니다 — 각자 자기 Apple ID 로 설치합니다.

**업데이트**
- **게임 내용**(스토리 · 무기 · 고침)은 사이드로딩한 앱에서도 그대로 **자동 업데이트**(5번)됩니다 — 새 IPA 가 필요 없습니다.
- **앱(껍데기)** 이 바뀌어 게임이 "새 버전 0.xx 은 App Store 에서 앱을 업데이트해야 합니다"(minShell) 라고 하면, 새 IPA 를 받아 **지우지 말고** 같은 도구 · 같은 Apple ID 로 덮어 설치합니다 (진행이 남음). 사이드로딩한 앱에서는 그 안내의 "App Store" 를 "새 IPA" 로 읽어 주세요.

**잘 안 되면** Safari 로 브라우저판을 하면 됩니다 (설치 없음, iOS 26 이상): https://korean568.github.io/SKW/play/

### 3-2. Mac + Xcode 로 직접 빌드해 설치하기

Apple Developer Program 없이도 **Mac + 무료 Apple ID** 로 내 iPhone 에 설치할 수 있습니다 (7일 뒤 다시 설치해야 함 · 다른 사람에게 줄 수는 없음).

1. Mac 에 **Xcode**(App Store, 무료)와 [Homebrew](https://brew.sh) 를 설치하고, 터미널에서:
   ```
   brew install xcodegen node
   git clone https://github.com/Korean568/SKW.git && cd SKW
   (cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci)
   node ios/scripts/prepare-resources.js
   cd ios && xcodegen generate && open SecondKoreanWars.xcodeproj
   ```
2. Xcode 왼쪽 **SecondKoreanWars** → **Signing & Capabilities** → **Team** 에서 내 Apple ID(**Personal Team**)를 고릅니다. "번들 ID 를 쓸 수 없다" 고 나오면 `com.secondkoreanwars.game` 끝에 `.test` 처럼 붙여 바꿉니다 (시험용일 때만).
3. iPhone 을 USB 로 연결 → iPhone 의 **설정 › 개인정보 보호 및 보안 › 개발자 모드** 켜기 → Xcode 위쪽에서 내 iPhone 을 고르고 ▶ (Run).
4. 처음 켤 때 "신뢰하지 않는 개발자" 가 나오면 iPhone 의 **설정 › 일반 › VPN 및 기기 관리** 에서 내 Apple ID 를 신뢰합니다.

### 3-3. IPA 를 GitHub Releases · itch.io 에 올리기 (소유자)

1. GitHub 저장소 → **Actions** → 왼쪽 **iOS build** → **Run workflow** → 가지(보통 `main` — `release` · `push_to_itch` 칸은 이 기능이 들어간 가지에만 있습니다)를 고르고:
   - **`release`** 체크 — PC판 · Android 와 같은 최신 GitHub Release(태그 `desktop-v<내부 버전>`, 예 `desktop-v1.7.0`)에 `SecondKoreanWars.ipa` 를 붙입니다 (PC판 · Android 처럼 이름에 버전 없음 · 같은 이름이 있으면 새것으로 바꾸고, 옛 이름 `SecondKoreanWars-<버전>-ios.ipa` 가 있으면 지움). Release 설명 글은 PC판 · Android 워크플로와 **똑같은 글**(모든 판의 줄 + iPhone · iPad 줄)로 다시 씁니다 — 어느 워크플로가 마지막에 돌아도 다른 판의 줄이 사라지지 않게.
   - **`push_to_itch`** 체크 — 시크릿 `BUTLER_API_KEY`(PC판 · Android 와 같은 키)가 있으면 itch.io 의 **`ios` 채널**에 IPA 와 `readme.txt` 를 한 폴더로 올립니다 → itch 에서는 zip 하나로 받습니다. itch 의 버전 = 보이는 번호.
   - `testflight` 는 App Store Connect 시크릿이 없으면 저절로 건너뜁니다 (꺼도 됩니다).

   → **Run workflow**. Mac 의 빌드 · 단위 시험 · Simulator 시험 · IPA check 가 모두 통과해야 올립니다.
2. 처음 itch 에 올린 뒤 한 번만: itch.io → **Edit game** → **Uploads** 에서 새 `ios` 파일을 확인합니다. itch.io 의 플랫폼 표시(Windows · macOS · Linux · Android)에는 iOS 가 없으니 고르지 않습니다. 표시 이름을 "iPhone · iPad (IPA · 사이드로딩)" 처럼 바꿔 두고, 게임 설명에 3-1 의 짧은 안내(또는 GitHub 의 이 문서 링크)를 넣어 두면 좋습니다.
3. `claude/…` 가지에 올려(push) 저절로 도는 실행은 빌드 · 시험만 하고 **아무 데도 올리지 않습니다**.

왜 itch 에는 폴더(zip)로 올리나: butler 는 이름이 `.zip` 인 파일만 압축으로 보고 풀어서 올리고(`.ipa` 는 zip 이지만 파일 하나 그대로), 파일 하나짜리 빌드는 itch 가 그 파일을 그대로 내줍니다 (butler 소스 `lake/tlc/walk.go` 의 `WalkAny` · 문서 `docs/single-files.md`). IPA 만 받으면 무엇인지 · 어떻게 설치하는지 알 수 없어서, 설치 안내를 함께 넣은 zip 으로 받게 했습니다. GitHub Release 에는 IPA 한 파일만 붙이고, 설명 글에 이 문서 링크를 둡니다.
설명 글의 이 문서 링크는 그 실행의 커밋(`github.sha`)에 고정됩니다 — 어느 가지에서 돌려도 깨지지 않고, 그 IPA 에 맞는 안내(3-1)가 열립니다.

> 소유자 메모: 원래 번들 ID(`com.secondkoreanwars.game`)를 그대로 쓰는 도구로 다른 사람이 설치하면, 그 사람의 무료 Apple ID 팀에 같은 App ID 가 잠시 등록될 수 있습니다. AltStore · SideStore 는 번들 ID 끝에 그 사람의 팀 ID 를 붙여 서명하므로(AltStore 소스 `FetchProvisioningProfilesOperation.swift`) 원래 ID 를 잡지 않고, 원래 ID 를 그대로 쓰는 도구만 그럴 수 있습니다. App Store 에 올리기로 하면 4-2 의 번들 ID 등록을 일찍 해 두는 것이 안전합니다 (Apple 문서로 확인하지 못한 걱정입니다 — 등록할 때 "쓸 수 없다" 고 나오면 며칠 뒤 다시 해 보세요).

## 4. 소유자만 할 수 있는 일 — TestFlight · App Store 에 올리기

결제 · 본인 확인 · 법적 동의가 필요해서 대신 해 드릴 수 없는 부분입니다. 순서대로 하시면 됩니다.

> 아래의 메뉴 이름과 순서는 Apple 화면을 직접 보며 쓴 것이 아니라 기억에 따라 적은 것이고, Apple 이 화면을 자주 바꿉니다. 이름이 다르면 비슷한 메뉴를 찾아보시고, 막히면 화면을 캡처해 보내 주세요. 심사 기간 · 결과도 Apple 이 정하므로 약속드릴 수 없습니다.

### 4-1. Apple Developer Program 가입 (해마다)

1. https://developer.apple.com/programs/ → **Enroll**. Apple ID 는 **이중 인증**이 켜져 있어야 합니다.
2. 유형 **개인(Individual)**. 가입비 **연 99달러** (해마다 갱신 — 끊기면 App Store 에서 앱이 내려갑니다).
3. **가입자는 사는 나라의 성년이어야 합니다 (한국은 만 19세 — 민법 제4조).** 그보다 어리면 **보호자가 보호자의 Apple 계정으로 가입**하고 그 계정을 함께 씁니다 (Apple 안내: https://developer.apple.com/programs/enroll/ 의 "legal age of majority in your region"). 그때 App Store 의 판매자 이름은 **보호자의 실명**입니다.
4. 승인까지 며칠 걸릴 수 있습니다.

### 4-2. 번들 ID 와 앱 등록 (한 번만)

1. https://developer.apple.com/account → **Certificates, Identifiers & Profiles** → **Identifiers** → **+** → **App IDs** → **App** → Bundle ID **Explicit** 에 `com.secondkoreanwars.game` → 기능(Capabilities)은 아무것도 켜지 않음 → **Register**.
2. **기기 하나 등록 (첫 TestFlight 실행 전에 꼭)**: 같은 화면의 **Devices** → **+** → 플랫폼 iOS, 이름(아무 글자), **기기 ID(UDID)** 를 넣고 **Register**.
   CI 의 자동 서명은 보관(archive)할 때 개발용 프로비저닝 프로파일을 먼저 만드는데, 팀에 등록된 기기가 하나도 없으면 "Your team has no devices from which to generate a provisioning profile" 로 실패합니다 (제 기억에 따른 것이고 계정이 없어 직접 확인하지 못함 — 4-4 의 첫 실행에서 확인).
   UDID 찾기: iPhone 을 Mac 에 연결 → Finder 에서 iPhone 을 고르고 기기 이름 아래 글자를 눌러 **UDID** 가 보이면 오른쪽 클릭 › 복사. Windows 는 **Apple 기기**(Apple Devices) 앱에서 같은 방법입니다.
3. https://appstoreconnect.apple.com → **앱** → **+** → **신규 앱**: 플랫폼 **iOS**, 이름 `제 2차 한국전쟁` (App Store 전체에서 겹치지 않아야 함 — 이미 있으면 `Second Korean Wars` 등), 기본 언어 **한국어**, 번들 ID `com.secondkoreanwars.game`, SKU `skw-ios` (아무 글자), 사용자 액세스 **전체 액세스**.

### 4-3. App Store Connect API 키 → GitHub 시크릿 네 개 (한 번만)

GitHub 의 Mac 이 대신 서명하고 올리려면 열쇠가 필요합니다.

1. App Store Connect → **사용자 및 액세스** → **통합(Integrations)** → **App Store Connect API** → **팀 키** → **+** (처음이면 "API 액세스 요청" 먼저).
   이름 `GitHub`, 액세스 **관리자(Admin)** — 자동 서명이 인증서 · 프로비저닝 프로파일을 만들려면 필요합니다.
2. **API 키 다운로드**로 `AuthKey_XXXXXXXXXX.p8` 를 받습니다. **한 번만 받을 수 있으니** 안전한 곳에 보관하세요 (저장소에는 절대 올리지 않습니다).
   같은 화면의 **키 ID**(10글자)와 위쪽의 **Issuer ID**(긴 글자)를 적어 둡니다.
3. **팀 ID**: https://developer.apple.com/account → **Membership details** 의 Team ID (10글자).
4. `.p8` 파일을 글자로 바꿉니다:
   - Mac: 터미널에서 `base64 -i AuthKey_XXXXXXXXXX.p8 | pbcopy` (복사됨)
   - Windows: PowerShell 에서 `[Convert]::ToBase64String([IO.File]::ReadAllBytes("AuthKey_XXXXXXXXXX.p8")) | Set-Clipboard`
5. GitHub 저장소 → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** 으로 네 개:

| 시크릿 이름 | 넣을 것 |
|---|---|
| `APPSTORE_KEY_ID` | 키 ID |
| `APPSTORE_ISSUER_ID` | Issuer ID |
| `APPSTORE_KEY_P8_BASE64` | 4번에서 복사한 긴 글자 |
| `APPLE_TEAM_ID` | 팀 ID |

### 4-4. TestFlight 로 시험하기

1. GitHub → **Actions** → **iOS build** → **Run workflow** (`testflight` 체크 그대로) → 실행.
   시크릿 네 개가 다 있으면 `testflight` 단계가 앱을 **자동 서명**해 보관(archive)하고 **TestFlight 에 올립니다**. 시크릿이 없으면 그 단계는 건너뜁니다.
   **이 단계는 계정이 없어 아직 한 번도 돌려 보지 못했습니다.** 첫 실행이 실패하면 실행 기록을 보내 주세요.
2. App Store Connect → 앱 → **TestFlight**: 처리(수 분~수십 분)가 끝나면 빌드가 보입니다. 수출 규정(암호화) 질문은 앱에 "비면제 암호화 없음"(`ITSAppUsesNonExemptEncryption = NO`, HTTPS 만 씀)이 들어 있어 묻지 않습니다.
3. **내부 테스터**(App Store Connect 사용자, 100명까지)는 바로 시험할 수 있습니다. **외부 테스터**(이메일 · 공개 링크, 10,000명까지)는 첫 빌드에 **베타 앱 심사**가 필요합니다. 테스터는 App Store 의 **TestFlight** 앱으로 설치합니다. TestFlight 빌드는 90일 뒤 만료됩니다.

### 4-5. App Store 심사 제출

App Store Connect → 앱 → **iOS 앱 › 버전** 화면:

| 항목 | 답 |
|---|---|
| 스크린샷 | 가로 화면 스크린샷 — **iPhone 6.9형** 과 **iPad 13형** 크기가 필요합니다. 말씀해 주시면 게임 화면을 렌더해 만들어 드립니다 |
| 이름 · 부제 · 설명 · 키워드 | `ios/store/ko/` (한국어) · `ios/store/en/` (영어, **현지화** 에서 English 추가) |
| 지원 URL | `https://korean568.github.io/SKW/support.html` (저장소 맨 위 `support.html` — 문의 = GitHub 이슈. 이메일로 받고 싶으면 그 파일에 주소를 더해 주세요). 다른 앱 장터(itch.io)를 가리키지 않습니다 (지침 1.5 · 2.3.10) |
| 개인정보 처리방침 URL | `https://korean568.github.io/SKW/privacy.html` (iPhone 앱 내용 포함). 앱 안에도 링크가 있습니다: 게임의 **설정 › 개인정보 › 개인정보처리방침 ↗** (지침 5.1.1(i)) |
| **앱 개인정보 보호** | **데이터를 수집하지 않음** (계정 · 광고 · 분석 없음. 자동 업데이트는 GitHub 의 공개 파일을 받기만 함) |
| **연령 등급** | 설문에 **사실대로**: 전쟁 배경의 **사실적 폭력**(총격전 · 사망 · 처형 장면) 잦음/강함, **가려서 표기한 비속어** 드묾. 성적 내용 · 도박 · 약물 · 이용자 간 대화 · 구매 없음. 높은 연령 등급(16+ 또는 18+)이 나올 것으로 예상합니다 |
| 카테고리 | **게임 › 액션** (보조: 게임 › 롤플레잉 또는 비워 둠) |
| 가격 | 무료 |
| 수출 규정 | 앱에 이미 "아니요"(비면제 암호화 없음)로 들어 있음 |
| 앱 심사 정보 › 메모 | `ios/store/review-notes.txt` 의 영어 글을 그대로 붙여 넣기 (로그인 없음 · 오프라인 동작 · 자동 업데이트 설명) |
| 개인정보 보호 매니페스트 | 이미 앱에 들어 있음 (`ios/SKW/Resources/PrivacyInfo.xcprivacy` — 추적 없음 · 수집 없음 · 이유가 필요한 API 는 "부팅 뒤 흐른 시간" 하나, 이유 35F9.1 = 앱 안의 시간 간격 재기). 없으면 App Store Connect 가 빌드를 거절합니다(ITMS-91053). CI 의 기기용 빌드가 앱 안에 있는지 확인합니다 |

> **한국 등급.** 게임물관리위원회(GRAC) 등급분류를 따로 받을 필요는 없습니다. Apple 이 연령 등급 설문의 답으로 한국 App Store 용 등급(전체 · 12+ · 15+ · 19+)을 스스로 정합니다 (게임 · 엔터테인먼트 카테고리). 이 게임은 **19+** 가 나올 가능성이 큽니다. GRAC 등급을 따로 받은 경우에만, 다음 버전 제출 때 연령 등급 화면의 **Override › Korea, Republic of** 에 GRAC 등급분류번호(RCN)를 넣어 바꿀 수 있습니다.
> 출처: Apple Developer 소식 "Updates to age ratings for the Republic of Korea" (2026-08-12) https://developer.apple.com/news/?id=oj3r9pvw

### 4-6. 심사에서 걸릴 수 있는 것 (미리 알아 두기)

| 가이드라인 | 걱정 | 대비 |
|---|---|---|
| **2.5.2** 앱은 스스로 완결되어야 하고, 기능을 바꾸는 코드를 받아 실행하면 안 됨 | 자동 업데이트가 게임(HTML · JavaScript)을 받는다 | 2.5.2 자체에는 예외가 없습니다. 근거는 **Apple Developer Program 사용권 계약(DPLA) 3.3.1(B) Executable Code** 입니다: 받은 **해석되는 코드(interpreted code)** 는 (a) 앱의 주된 목적을 바꾸지 않고 (b) 서명 · 샌드박스 등 보안을 우회하지 않고 (c) 다른 앱의 장터를 만들지 않으면 허용 (2026-11-28 확인). 이 앱이 받는 것은 같은 게임의 새 버전뿐이고, 고정된 개발자 주소(GitHub)에서만, SHA-256 확인 뒤 WebKit 안에서만 실행합니다. 심사 메모(`ios/store/review-notes.txt`)도 2.5.2 가 아니라 이 조항을 듭니다. 4.7(미니 앱 · 미니 게임)은 남의 게임을 모아 파는 앱용이라 들지 않습니다. 심사에서 문제 삼으면 **`ios/SKW/Info.plist` 의 `SKWAutoUpdate` 를 `<false/>` 로 바꿔** 다시 올리면 코드 수정 없이 자동 업데이트가 꺼집니다 (그때는 게임 내용도 App Store 업데이트로만 바뀝니다) |
| **4.2** 최소 기능 (웹사이트를 감싼 것뿐인 앱) | 화면이 WKWebView 하나 | 웹사이트를 띄우는 것이 아니라 게임 전체가 앱 안에 들어 있고 인터넷 없이 동작, 가로 고정 · 전체 화면 · 백그라운드 일시정지 · 화면 꺼짐 방지 · 자체 업데이트 등 앱 기능이 있습니다. 그래도 심사자의 판단이라 반려될 수 있습니다 |
| **1.1** 불쾌한 콘텐츠 — 게임 속 '적' 이 실제 국가 · 정부만을 겨냥하면 안 된다는 조항 | 적이 북한군 | 이야기는 남과 북 양쪽 시점이고 플레이어가 북한군 병사로도 진행합니다 (심사 메모에 적어 둠). 그래도 반려되면 사유를 보내 주세요 |
| 연령 등급 | 처형 장면 · 사실적 폭력 | 설문에 사실대로 답하면 높은 등급이 나오고, 그것으로 괜찮습니다 |

## 5. 게임 자동 업데이트

PC판 · Android 와 **같은 업데이트 파일**(`desktop/update/latest.json` + `game.gz`, `cd desktop && npm run publish-update`)과 **같은 규칙**입니다. 새 버전을 낼 때 iPhone 을 위해 따로 할 일은 없습니다.

- **언제 확인하나**: 앱을 켤 때 · 앞에 켜 둔 동안 30분마다(다른 앱을 보는 동안은 쉬고, 돌아왔을 때 30분이 지났으면 바로 — 기기가 잠긴 시간도 셉니다, Android 와 같게) · 설정의 **업데이트 확인** 을 누를 때.
- **어디서 받나**: `raw.githubusercontent.com` 과 `korean568.github.io` 두 곳에 동시에 묻고 **더 높은 버전**을 고릅니다. 한 곳이 이 앱에 맞는 새 버전을 알려 주면 다른 곳은 1초만 더 기다립니다. 시간 제한 latest.json 10초 · game.gz 90초, 실패하면 1.5초 쉬고 한 번 더 (404 같은 4xx 는 다시 하지 않음). 캐시를 피하려고 주소에 `?t=` 를 붙입니다.
- **켤 때**: 최대 4초 기다려 새 게임을 다 받으면 바로 새 게임으로 시작하고 "새 버전 0.xx 으로 업데이트했습니다" 를 보여 줍니다. 늦으면 지금 게임으로 시작하고 뒤에서 받아 "새 버전 0.xx 준비됨 · 지금 적용" (안 누르면 다음에 켤 때 새 게임).
- **안전**: 풀어서(gzip) sha256 이 맞을 때만 저장하고(임시 파일 → 이름 바꾸기), 켤 때도 다시 확인합니다. 낮은 버전으로는 바꾸지 않습니다. 인터넷이 없어도 게임은 그대로 켜집니다.
- **앱과 안 맞는 새 게임**: `latest.json` 의 `minShell` 이 이 앱의 내부 번호보다 높으면 받지 않고 설정에 "새 버전 0.xx 은 App Store 에서 앱을 업데이트해야 합니다" 를 보여 줍니다. iOS 쪽 다리(`GameViewController` · `ios-shim.js`)를 옛 앱과 안 맞게 바꾸면 `minShell` 을 올리세요.
  App Store 에 앱이 올라가면 `source/mod_desktop.js` 의 `APP_STORE` 에 앱 주소(`https://apps.apple.com/app/id…`)를 넣어 주세요 — 그러면 그 안내 옆에 **App Store ↗** 버튼이 생깁니다 (지금은 비어 있어 버튼을 숨김).
- **새 앱을 설치하면**: 앱에 든 게임이 받아 둔 것보다 같거나 새것이면 앱의 게임을 쓰고 받아 둔 파일은 지웁니다.
- **저장 위치**: 앱 전용 `Library/Application Support/game/` (iCloud · 기기 백업에서 뺌). 진행 · 설정(localStorage)은 `skw://game` 이라는 고정 주소에 묶여 있어 **업데이트해도 그대로** 남습니다.
- **기록**: `Library/Application Support/update.log` (200줄). 게임 안에서는 `skwDesktop.update.log()`, Simulator 에서는 `xcrun simctl get_app_container booted com.secondkoreanwars.game data` 폴더 아래에서 볼 수 있습니다.
- **끄기**: `ios/SKW/Info.plist` 의 `SKWAutoUpdate` 를 `<false/>` 로 (4-6).

## 6. 폴더 안내 (개발 메모)

| 경로 | 내용 |
|---|---|
| `project.yml` | XcodeGen 설정 — Xcode 프로젝트(`SecondKoreanWars.xcodeproj`)는 저장소에 없고 이것으로 만듭니다 |
| `SKW/App/GameViewController.swift` | 앱 본체: 전체 화면 WKWebView, `skw://` 서빙(WKURLSchemeHandler), 게임 ↔ 앱 다리(WKScriptMessageHandlerWithReply), 일시정지 · 다시 시작, 링크는 Safari 로, 불러오기 실패 · 반복 충돌 안내 |
| `SKW/App/Updater.swift` | 게임 자동 업데이트 (5번) — Android `Updater.java` 를 옮긴 것 |
| `SKW/App/AppDelegate.swift` | 앱 시작 · 오디오 세션(.ambient) · 창 · 화면 꺼짐 방지 |
| `SKW/App/SelfTest.swift` | CI 의 Simulator 자동 시험 (Debug 빌드에서 실행 인자 `--skw-selftest` 가 있을 때만 — Release · App Store 빌드는 무시) |
| `SKW/Web/ios-shim.js` | 게임이 쓰는 `window.skwDesktop` (platform `ios`, 자동 업데이트 `skwDesktop.update` 포함) — 앱이 문서 시작 때 끼워 넣음 |
| `SKW/Info.plist` · `SKW/Resources/` | 앱 설정(가로 · 전체 화면 · `SKWAutoUpdate`), 이름(영어 · 한국어), 안내 글, 아이콘 · 시작 화면 색, 개인정보 보호 매니페스트(`PrivacyInfo.xcprivacy`) |
| `SKW/Game/` · 아이콘 PNG · `Config/Version.xcconfig` | 저장소에 없음 — `scripts/prepare-resources.js` 가 빌드할 때 만듭니다 |
| `SKWTests/UpdaterTests.swift` | 자동 업데이트 단위 시험 (가짜 서버) |
| `scripts/prepare-resources.js` · `make-icon.js` | 게임 빌드(PC판 · Android 와 같은 `desktop/scripts/build-story.js`) · 아이콘 1024x1024(알파 없음) · 버전 |
| `scripts/smoke.sh` · `check-selftest.js` | Simulator 연기 시험과 판정 |
| `store/` | App Store 설명 글(한국어 · 영어) · 심사 메모 |
| `itch/readme.txt` | itch.io `ios` 채널에 IPA 와 함께 올리는 설치 안내 (한국어 · 영어, `@VERSION@` 은 올릴 때 보이는 번호로) |
| `../.github/workflows/ios.yml` | 자동 빌드 · 시험 · 사이드로딩용 IPA · (수동 실행에서 고를 때) GitHub Release · itch.io `ios` 채널 · TestFlight |
| `project-tkw.yml` · `TKW/` | 제 3차 한국전쟁 앱 (8번) |
| `../privacy.html` | 개인정보처리방침 (iPhone 앱 포함 — 앱 설정의 **개인정보처리방침 ↗** 가 여는 곳) |
| `../support.html` | App Store 의 지원 URL (문의 = GitHub 이슈) |

## 7. 기술 메모 (확인한 것 · 한계)

- **러너**: `macos-26` (macOS 26.7 · Apple M1 가상 머신 · Xcode 26.6 기본 · iOS 26.5 SDK · Simulator 런타임 iOS 26.2 · 26.4 · 26.5). `macos-15` 러너에도 Xcode 26 과 iOS 26.0~26.2 Simulator 가 있지만 더 새로운 `macos-26` 을 씁니다. 최소 iOS 를 26.0 으로 둔 까닭은 WebGPU.
- **게임을 띄우는 방법 — `skw://` (WKURLSchemeHandler) 를 고름.** Simulator 에서 `file://`(loadFileURL)도 `isSecureContext = true` 였지만(비교 시험 `file`), `file://` 은 앱에 든 게임(앱 묶음 안)과 받은 게임(Application Support)의 주소가 달라지고 출처가 `file://` 하나로 뭉뚱그려집니다. `skw://game` 은 어느 게임을 띄우든 같은 출처라 **업데이트해도 진행 · 설정(localStorage)이 남습니다** (시험 `update` 에서 확인).
- **WebGPU 는 GitHub 러너에서 확인할 수 없습니다 (증거).** 러너 Mac 의 Metal 장치는 `Apple Paravirtual device` 이고 `apple7=false · apple9=false · metal3=false` 입니다. 같은 러너의 **macOS WKWebView 에서도** `navigator.gpu` 는 있지만 `requestAdapter()` 가 null 입니다 (`ios/scripts/webgpu-host-probe.swift`, CI 의 "WebGPU on the runner itself" 단계). 그래서 Simulator 의 null 어댑터는 앱 문제가 아니라 가상 GPU 의 한계입니다. 실제 iPhone(iOS 26)에서 WebGPU 어댑터가 나오는지 · 처음 화면 · 설정의 버전 줄은 실제 기기에서만 볼 수 있고, 같은 화면은 PC 의 헤드리스 Chromium 에서 진짜 `ios-shim.js` 로 시험했습니다 (한국어 · 영어, 버전 줄 · 게임 종료 없음 · 전체 화면 줄 없음 · App Store 안내 · `G.i18n.miss` 비어 있음).
- **WKWebView 의 사용자 에이전트**는 iOS 26.5 에서도 `iPhone OS 18_7` 로 나옵니다 (WebKit 이 번호를 묶어 둠). 게임은 기기 판별에 `iPhone|iPad` 만 보므로 상관없습니다.
- **소리**: 오디오 세션 `.ambient` — 무음 스위치를 켜면 소리가 안 나고, 듣던 음악과 섞입니다. 게임 소리를 무음 스위치와 관계없이 내고 싶으면 `AppDelegate.swift` 에서 `.playback` 으로 바꾸면 됩니다.
- **iPadOS 26**: `UIRequiresFullScreen`(iPad 전체 화면 고정)은 iPadOS 26 에서 "앞으로 무시될 예정" 경고가 납니다. Apple 문서에 따르면 이 키가 있으면 iPadOS 26 의 창 모드에서 사용자가 창 크기를 바꿔도 **시스템이 앱 화면을 통째로 줄이거나 늘려 보여 줄 뿐**(앱이 새 크기를 받지 않음) 화면을 돌리지도 않습니다. 그래서 창 모드에서는 게임이 작게 · 흐리게 보일 수 있습니다 (전체 화면에서는 문제 없음, 실제 iPad 에서는 확인 못 함).
  나중에 할 일 (Apple TN3192): 이 키를 빼고 `GameViewController` 에서 가로 고정(`prefersInterfaceOrientationLocked`)과 최소 창 크기(`UIWindowScene.sizeRestrictions`)를 정한 뒤, 세로로 긴 iPad 창에서 게임이 어떻게 보이는지 확인 (앱에서는 mod_touch 의 "가로로 돌려 주세요" 화면이 꺼져 있으므로 그 경우의 대책도 필요).
- **WKWebView 설정**: `mediaTypesRequiringUserActionForPlayback = []` (터치 없이 소리), 스크롤 · 확대 · 링크 미리보기 끔, 안전 영역까지 그림(`contentInsetAdjustmentBehavior = .never`, 게임이 `env(safe-area-inset-*)` 사용), 앱 밖 주소로 이동 금지(사용자가 누른 http/https 만 Safari 로), 웹 프로세스가 죽으면 다시 불러옴(30초 안에 3번이면 안내).

직접 빌드 (Mac · Xcode 26 · Node.js 22 · `brew install xcodegen`):

```
cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci && cd ..   # 게임 빌드 도구(esbuild)
node ios/scripts/prepare-resources.js                            # 게임 · 아이콘 · 버전 → ios/SKW/Game · Config/Version.xcconfig
cd ios && xcodegen generate                                      # SecondKoreanWars.xcodeproj
xcodebuild test -project SecondKoreanWars.xcodeproj -scheme SecondKoreanWars -destination 'platform=iOS Simulator,name=iPhone 17 Pro'
```

## 8. 제 3차 한국전쟁 앱 (Third Korean Wars)

같은 앱 코드(`SKW/App` · `SKW/Web/ios-shim.js` · `PrivacyInfo.xcprivacy`)로 **제 3차 한국전쟁** 앱도 만듭니다. 두 앱은 번들 ID 가 달라 **iPhone · iPad 에 함께 설치**되고, 설정 · 진행 · 받은 게임도 따로입니다.

| | 제 2차 한국전쟁 (기본) | 제 3차 한국전쟁 |
|---|---|---|
| 앱 이름 | Second Korean Wars / 제 2차 한국전쟁 | Third Korean Wars / 제 3차 한국전쟁 (`TKW/Info.plist` · `TKW/Resources/*.lproj/InfoPlist.strings`) |
| 번들 ID | `com.secondkoreanwars.game` | `com.thirdkoreanwars.game` |
| XcodeGen 설정 → 프로젝트 | `project.yml` → `SecondKoreanWars.xcodeproj` | `project-tkw.yml` → `ThirdKoreanWars.xcodeproj` (scheme `ThirdKoreanWars`) |
| 아이콘 | `SKW/Resources/.../AppIcon-1024.png` | `TKW/Resources/.../AppIcon-1024.png` (`desktop/build/tkw/icon-1024.png` 를 알파 없이) |
| 버전 (CFBundleShortVersionString · CFBundleVersion) | `desktop/package.json` (`skwLabel` · `version`) | `source/tkw-version.json` (`label` · `version`, 1.0.0 → 10000) — 웹판 · PC · Android 앱과 같은 번호 |
| 게임 자동 업데이트 받는 곳 | `desktop/update/` | `third/update/` (`node desktop/scripts/publish-update.js --tkw` 로 만듦) |
| 파일 이름 (Release) | `SecondKoreanWars.ipa` | `ThirdKoreanWars.ipa` (Release "Third Korean Wars 1.00", 태그 `tkw-v1.0.0`) |
| itch.io · TestFlight | ios 채널 · (시크릿이 있으면) TestFlight | 올리지 않음 |

- **폴더**: 제 3차 한국전쟁에만 있는 것은 `ios/TKW/` — `Info.plist` (제 2차 것과 이름만 다름), 이름 · 안내 글(`Localizable.strings` 는 제 2차 것과 같은 글이라 **고칠 때 둘 다**), 아이콘 · 시작 화면 색. `TKW/Game/` · `TKW/Config/Version.xcconfig` · 아이콘 PNG 는 저장소에 없고 `prepare-resources.js --tkw` 가 만듭니다.
- **고르는 방법**: 명령마다 `--tkw` (또는 환경 변수 `SKW_GAME=tkw`). 주지 않으면 언제나 제 2차 한국전쟁 — 예전 명령 · 결과 그대로입니다.
- **앱이 어느 게임인지**: 앱에 든 `Game/version.json` 의 `"game": "tkw"` 로 알고, 그에 따라 업데이트 받는 곳(`Updater.tkwBases`)을 고릅니다. 업데이트 규칙(5번)은 똑같습니다.
- **온라인 (친구와 최대 4명)**: 제 2차 한국전쟁 앱과 같은 연결(신호 서버 WebSocket · WebRTC)이라 따로 할 일이 없습니다. 같은 번호(예 1.00)의 앱 · 브라우저판 · PC · Android 앱끼리 같은 방에 들어갑니다.
- **설치 (사이드로딩)**: 3-1 과 똑같고 파일만 `ThirdKoreanWars.ipa` 입니다. 무료 Apple ID 는 한 번에 앱 3개까지라, 두 앱을 함께 깔면 3개 가운데 2개를 씁니다 (AltStore · SideStore 를 기기에 깔았다면 그것도 1개).
- **App Store**: 아직 준비하지 않았습니다 — App Store Connect 에 번들 ID `com.thirdkoreanwars.game` 로 새 앱을 등록해야 하고, 게임 설정에 개인정보처리방침 링크가 없습니다 (지침 5.1.1). 그래서 CI 는 제 3차 한국전쟁을 TestFlight 에 올리지 않습니다.

**자동 시험 (Simulator)**: 같은 `smoke.sh` · `check-selftest.js` 를 `SKW_GAME=tkw` 로 돌립니다 (CI 가 넘김). 판정에서 다른 것만:
- 번들 ID `com.thirdkoreanwars.game` · 처음 화면 시험은 제 3차 게임의 홈 — 왼쪽 아래 번호 `v<label>`, **게임 종료 없음** (iOS), 설정 창 열고 닫기. 개인정보처리방침 링크는 없으므로 INFO.
- 자동 업데이트 시험: `smoke.sh` 가 맨 먼저 (iPad `quick` 도) main 의 `third/update/latest.json` 을 읽습니다. 없으면 결과 폴더에 `nofeed` (check() 가 error 여도 끝나기만 하면 통과), 피드 게임이 `minShell` 보다 새것이 아니면 `update.skip` (앱 번호를 속여 받을 게임이 없음 → INFO), 새것이면 앱 번호를 `minShell` 로 속여 켜고 (`update-shell`) 제 2차 한국전쟁처럼 받기 · sha256 · 적용 · localStorage 유지를 확인합니다. main 에 합치기 전에는 `nofeed`, 합친 뒤 1.00 은 피드 = 앱이라 `update.skip` 입니다.
- 제 2차 한국전쟁의 판정은 예전과 똑같습니다.

**자동 빌드**: Actions → **iOS build** → Run workflow 에서 **game = tkw** — Artifacts **third-korean-wars-ios** 에 `ThirdKoreanWars-<버전>-ios.ipa` · 서명 없는 앱 zip · 시험 결과. **release** 를 켜면 Release "Third Korean Wars <버전>" (태그 `tkw-v<내부 버전>`, "최신(latest)" 으로 만들지 않음 — 끝 단계가 확인해 되돌림) 에 `ThirdKoreanWars.ipa` 로 붙입니다. `claude/**` 가지에 push 하면 두 앱을 나란히 빌드 · 시험합니다 (작업 `build` · `build (tkw)`, 따로 러너라 걸리는 시간은 같음). 순서 · 확인은 저장소의 `README.md` "제 3차 한국전쟁 앱" 을 보세요.

직접 빌드 (Mac):

```
node ios/scripts/prepare-resources.js --tkw                      # 제 3차 게임 · 아이콘 · 버전 → ios/TKW/Game · TKW/Config/Version.xcconfig
cd ios && xcodegen generate --spec project-tkw.yml               # ThirdKoreanWars.xcodeproj
xcodebuild test -project ThirdKoreanWars.xcodeproj -scheme ThirdKoreanWars -destination 'platform=iOS Simulator,name=iPhone 17 Pro'
```
