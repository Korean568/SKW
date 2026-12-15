'use strict';
{ // 엔진 3 개발 전용 스텁 (dev.html 엔진 3 경로 · build.js --stubs): 렌더러와 상관없는 빈 모양만, 없을 때만 채움 — 렌더 모듈 스텁은 없음 (*3 모듈이 직접 등록)
  if (!G.ocean) G.ocean = { wake() { }, ripple() { } }; // 해상 모듈은 스토리 · TKW 에 없음 (sea 는 소리 · env 만)
  if (!G.hazard) G.hazard = { nade() { return false; }, shell() { return null; }, rocket() { return null; }, cancel() { return false; }, clear() { }, owner(t) { return t ?? null; }, list() { return []; }, camper() { return 0; }, nadeOK() { return false; }, HZ: {}, D: {}, T: 0, n: 0, stub: 1 }; // stubs.js 와 같은 모양 (G.hazard.stub = 1)
  if (!G.sfx) G.sfx = { use() { }, init() { }, play() { }, loop() { }, music() { }, listener() { }, volume() { }, duck() { }, stop() { }, vbus() { }, tick() { } }; // mod_audio 가 없을 때
}
