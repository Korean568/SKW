'use strict';
{ // ═══ ENGFX (engine 3): English for the new graphics UI — #perf pill detail · F2 overlay · GPU 75 % governor line · loading line · ?model= viewer. G.engfx = the table (ko → en) · G.engfx.t(ko) for code · same entries go to mod_i18n for Korean DOM text (' · ' pieces translated one by one) ═══
  const T = G.engfx = Object.assign(Object.create(null), {
    '그래픽 등급 · F2 순환': 'Graphics tier · F2 to cycle', '자동 감지': 'Auto-detect', '자동': 'Auto', '수동': 'Manual', '자동↓': 'Auto↓', '자동↑': 'Auto↑', // pill (also in enui: kept here so the engine-3 pill works without it)
    '알 수 없는 GPU': 'Unknown GPU', '소프트웨어': 'software', '불러오는 중': 'Loading', '불러오는 중 · Loading': 'Loading', // template3 / dev.html loading line before core3 rewrites it
    'GPU 타이머 사용 안 함': 'GPU timer off', // core3 G.tsOff reason (the pill's governor line itself is language-free: 'GPU 74% → 75%')
    '모델 보기': 'Model view', '낮': 'Day', '노을': 'Dusk', '밤': 'Night', '자산 없음': 'Asset missing', '끌기 회전': 'drag orbit', '휠 확대': 'wheel zoom', '1 2 3 조명': '1 2 3 light', 'Space 회전': 'Space spin', // ?model= viewer label pieces
  });
  const RE = [
    [/^이름 판별 (.+)$/, 'Name check $1'], [/^벤치마크 (.+)$/, 'Benchmark $1'], [/^(.+) \(소프트웨어\)$/, '$1 (software)'], // pill detail pieces (same as enui)
    [/^불러오는 중 · (\d+) \/ (\d+)$/, 'Loading · $1 / $2'], // core3 loadUI with asset progress
  ];
  T.t = ko => { const l = G.i18n && G.i18n.lang || (G.L ? G.L('ko', 'en') : 'ko'); if (l !== 'en') return ko; const v = T[ko]; if (typeof v === 'string') return v; for (const [r, s] of RE) if (r.test(ko)) return ko.replace(r, s); return ko; }; // ko → current language (code paths that cannot wait for the DOM observer)
  if (G.i18n && G.i18n.add) { const D = {}; for (const k in T) if (typeof T[k] === 'string') D[k] = T[k]; G.i18n.add(D); }
  if (G.i18n && G.i18n.re) G.i18n.re(RE);
}
