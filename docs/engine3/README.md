# 엔진 3 (Three.js · WebGPU/WebGL2 · Blender) — 이어서 하기 / how to resume

이 브랜치 = 통합 브랜치 e3/int (1단계 패키지 P01 P02a P02b P03 P04 P05 P06 P07 P08 P09 P10a P10b 모두 리뷰·수정 후 합침, 검사 통과).
This branch = integration branch e3/int (wave 1 merged and review-fixed; gates + G-VIS tkw home/base/heli PASS).

- plan/DESIGN.md, plan/packages.json — 설계와 패키지 목록 (각 패키지 prompt 포함) / design + work packages
- plan/notes/ — STATUS, MERGED, ISSUES.md, 패키지별 노트 / per-package notes (APIs as built)
- plan/bin/ — env.sh, h, hx, gate, sig (경로 S 는 새 세션 scratchpad 로 바꿔야 함 / repoint S to the new scratchpad)
- plan/understand/ — 조사 보고서 / study reports
- workflows/e3-packages.js — 패키지 실행 스크립트 (build → review → fix); workflows/online-noans-fix2.js — 멀티 고치기 (그래픽 뒤)
- scratch_src/ — 예전 블렌더 생성 스크립트 / earlier Blender generator scripts
- e3-branches.bundle — 진행 중 브랜치 e3/A1 e3/A2 e3/A3 e3/P19 + worktree-wf_e5e9d769-34f-1 (멀티 고치기 WIP)
  복원 / restore: `git fetch docs/engine3/e3-branches.bundle 'refs/heads/*:refs/heads/*'`

다음 순서 / next: A1 A2 A3 마무리 → P11 P12 P13 P14 → AQ/AF → I-TKW + V1 → R-TKW (TKW 2.00 / 2.0.0) → P15–P19 → I-SKW + V2 → R-SKW (SKW 2.00 / 3.0.0).

## 2026-12-16 업데이트 (새 세션 session_01F2e3iS5MaQnWFpaeCXZqHv)
- 이 브랜치 (claude/jolly-curie-sgabbm) = e3/int + docs/engine3 체크포인트. 복원: `git bundle verify docs/engine3/e3-branches.bundle && git fetch docs/engine3/e3-branches.bundle 'refs/heads/*:refs/heads/*'`, `git branch e3/int HEAD~0` (이 브랜치의 e3/int 부분), 워크트리 /home/user/wt/<id>.
- 도구: `apt-get install -y blender` (4.0.2) · `npm i --prefix $S esbuild@0.28.2 three@0.187.0 @gltf-transform/cli@4.5.1 sharp` · `pip3 install --target $S/pydeps312 --python-version 3.12 --only-binary=:all: --platform manylinux2014_x86_64 "numpy<2.3"`. plan/ 을 $S 로 복사하고 옛 S 경로를 sed 로 바꿈.
- 형 (owner) 새 요구: 모던워페어 수준 사실감 (plan/notes/QUALITY.md) · 사람도 블렌더로 (plan/notes/PEOPLE3.md, 이름 있는 인물 얼굴 = 지금 게임 모습 기준) · 총 조작부 (노리쇠 전진기 · 멈치) · 탄피 배출 · 반동 · 슬라이딩 · 마감 토요일 12-19 전부.
- 새 패키지: P04b (총 다듬기 + 탄피 모델) · A5 (사람 모델) · P10c (사람 붙이기) · G1 (반동 + 슬라이딩) · P11b (P11 뒤: 총 조작부 동작 + 탄피 배출 코드). 워크플로: workflows/e3-assets.js (만들기 → 미술 감독 검사 2번 → 고치기 → 계약 검사), workflows/e3-packages.js.
- 매일 0시 (한국 시간) 예약 trig_019x9uYwRAXdFv7dX2DT7Hxi 가 새 세션을 열어 이어함 (옛 예약 trig_01WLGbepA8RKUkQ15vdQkGWY 는 권한 없음으로 실패해서 끔). 이 브랜치에 90분 안 커밋이 있으면 새 세션은 상태만 알리고 끝냄 → 일하는 세션은 1시간마다 체크포인트를 올릴 것.
