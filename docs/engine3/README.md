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
