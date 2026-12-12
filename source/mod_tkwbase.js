'use strict';
{ /* ═══ TKW BASE — 제 3차 한국전쟁 첫 구간: 북한 기지 잠입 (국정원 요원 김민수 · 밤) ═══
     목표 1 북한군을 피하거나 암살하고 중요정보들을 몰래 가져오기 (중요정보 5 · [E]) → 목표 2 주요정보들을 갖고 탈출하라 (울타리 밖 탈출 지점)
     → 목표 3 무전기로 다섯 부대를 호출하라 (무전기 지급 · 1~5 / 눌러서) → onDone
     잠입: 북한군 순찰 · 보초 · 감시탑 탐조등 — 시야(부채꼴 · 밝기 · 앉기) → 의심(?) → 발견(!) → 경보 (모두 추적, 그래도 탈출 가능 · 40초 못 보면 해제)
     무기 (G.arms 1.12 칸): 2 K5 권총 (총소리 = 경보) · 3 주먹 (눈치 못 챈 적 = 기절) · 4 청산가리 주사기 3회 (눈치 못 챈 적 = 조용히 처치)
     고선옥 (후조선 장교 · 고혁명의 여동생): 지휘소에 다가가면 헬기장으로 걸어가 헬기로 떠남 (대사 없음 · 해칠 수 없음)
     G.tkwBase = { on, start(o), stop(), retry(), ambient(v), live(), touch(), S, dbg } · G.tkwChars = { minsu(o), seonok(o), FP } */
  const { sin, cos, abs, min, max, hypot, atan2, PI, sqrt, floor } = Math;
  const cl = G.clamp, R = Math.random;
  const PP = () => G.people, AR = () => G.arms && G.arms.bind ? G.arms : null, MP = () => G.tkwMap;
  const wrap = a => atan2(sin(a), cos(a));
  const fwd = (y, p) => [sin(y) * cos(p), sin(p), cos(y) * cos(p)];
  const ON = { free: 1, fire: 1, ads: 1, sw: 1, use: 1, rl: 1, util: 1 }, OFF = { free: 0, fire: 0, ads: 0, sw: 0, use: 0, rl: 0, util: 0 };

  /* ── 인물 모습 (선택 매개변수만 — mod_people 의 다른 인물은 그대로) ── */
  const FP = { kind: 'rok', hg: 9, pm: 8, vr: 1 }; // 김민수 1인칭: 김민철(rok)의 몸 · 헬멧 대신 머리카락 · 방탄판 없음 · 권총집 · 짙은 남색 사복 전술복 · 수염 없음
  G.tkwChars = {
    FP,
    minsu: (o = {}) => PP().add('rok', Object.assign({ seed: 3, hg: 9, pm: 8, vr: 1, gun: 'pistol' }, o)), // 김민수 (김민철의 남동생 · 주인공)
    seonok: (o = {}) => PP().add('nkf', Object.assign({ seed: 73, vr: 2, gun: 0 }, o)), // 고선옥 (리옥선의 모습을 바꿈: 검은 후조선 장교복 · 다른 얼굴)
  };

  /* ── 청산가리 주사기 모델 (mod_guns 규칙: 원점 = 오른 주먹 · +Z 바늘 끝 · 재질 40 밝은 회색 · 32 빨강 · 24 호박색 · 10 강철) — 없으면 mod_arms 가 권총 모양으로 대신 그림 ── */
  if (G.gunModels && !G.gunModels.syr) G.gunModels.syr = {
    cls: 'pistol', name: 'Syringe', tp: { e: [.5, .15, .04] },
    pt: { mz: [0, 0, .17], h2: [.17, -.11, -.1], butt: -.02, eye: [.07, -.04, .14], gl: [0, 0, .07], c: [0, 0, .06], r: .012 },
    fp: { hip: [.08, -.05, .3], ads: [.13, -.01, .5], dir: [0, .2] }, // ads = 앞으로 찌름
    build(K, lo, lod) {
      const n = lod ? 5 : lo ? 8 : 10, W = [[9, 17, 17, 1]], T = (R, m, k = n) => K.loft(R.map(r => [r[0], r[1], r[2] ?? r[1], 0, 0]), k, 0, 0, W, () => m, 0, 1, null);
      T([[-.062, .012], [-.055, .012]], 32); // 누르개 머리
      T([[-.055, .0035], [-.004, .0035]], 40, 6); // 누르개 막대
      T([[-.007, .021, .007], [.001, .021, .007]], 40); // 손가락 걸이
      T([[0, .0095], [.1, .0095], [.108, .006], [.113, .0032]], 40); // 통
      if (!lod) T([[.006, .0099], [.072, .0099]], 24); // 약물
      T([[.113, .0014], [.17, .0009]], 10, 5); // 바늘
    },
  };

  const B = G.tkwBase = { on: false };
  const S = B.S = { phase: '', t: 0, intel: [], alarm: 0, at: 0, hp: 100, hurtT: -9, dead: 0, radio: [0, 0, 0, 0, 0], rc: -1, rt: 0, sgo: 'office', cp: null, shots: 0, kills: 0, seen: 0, lkp: null, flash: 0 };
  const me = { p: [0, 0, 0], yaw: 0, pit: 0, cr: 0, mv: 0, run: 0, j: {}, bob: 0, bobA: 0, sw: [0, 0], lt: -9 };
  let O = {}, E = [], AMB = [], SEON = null, ESC = [], HE = null, mouse = { dx: 0, dy: 0 }, kp = {}, ui = {}, near = null, T0 = 0;
  const UNITS = ['제808특수임무대', '군사경찰 특수임무대 (SDT)', '경찰특공대 (SOU)', 'CIA', 'FBI'];
  const OBJ = ['북한군을 피하거나 암살하고 중요정보들을 몰래 가져오기', '주요정보들을 갖고 탈출하라', '무전기로 제808특수임무대와 군사경찰 특수임무대(SDT)와 경찰특공대(SOU)와 CIA와 FBI를 호출하라'];

  /* ── 북한군 배치: [종류, 시드, 무기, 방식, 경로 또는 자리, 바라봄] — 방식 'post' 보초 · 'route' 순찰 (되풀이) · 'pp' 왕복 · 'tower' 감시탑 ── */
  const SQUAD = [
    ['nk', 11, 'ak', 'post', [-5, -42], PI], ['nk', 12, 'ak', 'post', [5, -42], PI],
    ['nk', 13, 'ak', 'route', [[-54, -36], [-54, 36], [54, 39], [54, -36], [12, -40], [-12, -40]]], ['nk', 14, 'ak', 'route', [[54, 39], [54, -36], [12, -40], [-12, -40], [-54, -36], [-54, 36]]],
    ['nk', 15, 'ak', 'route', [[-18, 13], [-18, -15], [-52, -15], [-52, 14]]],
    ['nk', 16, 'ak', 'post', [-2.4, 12.8], PI], ['nk', 17, 'ak', 'post', [2.4, 12.8], PI],
    ['nko', 18, 'pistol', 'pp', [[-10, 16.6], [-8, 16.6], [-8, 21.6], [-8, 16.6], [8, 16.6], [8, 21.2], [8, 16.6], [10, 16.6]]],
    ['nk', 19, 'ak', 'route', [[21, -10], [49, -12], [49, 4], [21, 4]]],
    ['nk', 20, 'ak', 'post', [28, 24], PI / 2], ['nk', 21, 'ak', 'pp', [[-50, -38], [-10, -38], [10, -38], [50, -38]]], ['nk', 22, 'ak', 'post', [42, -22], -PI / 2],
    ['nk', 23, 'ak', 'tower', 0], ['nk', 24, 'ak', 'tower', 1], ['nk', 25, 'ak', 'tower', 2], ['nk', 26, 'ak', 'tower', 3],
  ];

  /* ── HUD ── */
  function mkUI() {
    G.css(`#tbh{position:absolute;left:calc(18px + var(--sl,0px));bottom:calc(18px + var(--sb,0px));width:200px;display:none;font:700 11px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.2em;color:#c9d2db;pointer-events:none}
#tbh i{display:block;height:7px;margin-top:5px;border-radius:4px;background:#ffffff22;overflow:hidden}#tbh i b{display:block;height:100%;width:100%;background:linear-gradient(90deg,#e8edf2,#fff);transition:width .2s}#tbh.lo i b{background:#ff5a4a}
#tba{position:absolute;left:50%;top:calc(14px + var(--st,0px));transform:translateX(-50%);display:none;padding:.3em 1.1em;border-radius:6px;font:800 14px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.2em;pointer-events:none;text-align:center}
#tba.su{display:block;color:#ffc94a;background:#0008}#tba.al{display:block;color:#fff;background:#c9302cdd;animation:tbal .6s infinite alternate}@keyframes tbal{to{background:#7a0f0add}}
#tba s{display:block;height:4px;margin-top:4px;border-radius:2px;background:#ffc94a;text-decoration:none;transform-origin:left}#tba.al s{display:none}#tba small{display:block;font-size:11px;letter-spacing:.08em;font-weight:600;opacity:.85}
#tbp{position:absolute;left:50%;top:62%;transform:translateX(-50%);display:none;padding:.4em 1.1em;border-radius:7px;background:#000b;border:1px solid #fe9a;color:#fff;font:700 15px system-ui,'Malgun Gothic',sans-serif;pointer-events:none;white-space:nowrap}
#tbm{position:absolute;inset:0;pointer-events:none;overflow:hidden}#tbm div{position:absolute;transform:translate(-50%,-100%);text-align:center;font:800 12px system-ui,'Malgun Gothic',sans-serif;color:#fff;text-shadow:0 1px 3px #000;white-space:nowrap}
#tbm .q{font-size:22px;color:#ffc94a}#tbm .x{font-size:24px;color:#ff4a3a}#tbm .o i{display:block;width:12px;height:12px;margin:0 auto 2px;transform:rotate(45deg);border:2px solid #ffd76a;background:#ffd76a44}#tbm .o.ex i{border-color:#7dffb0;background:#7dffb044}#tbm .o span{font-size:11px;font-weight:600;color:#ffe8a8}
#tbr{position:absolute;right:calc(20px + var(--sr,0px));top:50%;transform:translateY(-50%);display:none;width:min(330px,40vw);padding:.8em 1em;border-radius:10px;background:#0a0f14e8;border:1px solid #fff2;color:#e8edf2;font-family:system-ui,'Malgun Gothic',sans-serif;pointer-events:auto}
#tbr h4{margin:0 0 .5em;font:800 13px system-ui;letter-spacing:.3em;color:#7dffb0}#tbr button{display:grid;grid-template-columns:1.6em 1fr auto;align-items:center;width:100%;margin:.25em 0;padding:.55em .7em;border:1px solid #fff2;border-radius:7px;background:#ffffff0d;color:#fff;font:700 14px system-ui,'Malgun Gothic',sans-serif;text-align:left;cursor:pointer}
#tbr button kbd{font:700 12px ui-monospace,monospace;color:#9fb1c4}#tbr button em{font-style:normal;font-size:12px;color:#9fb1c4}#tbr button.ing em{color:#ffc94a}#tbr button.ok{border-color:#7dffb088}#tbr button.ok em{color:#7dffb0}#tbr small{display:block;margin-top:.4em;font-size:11px;color:#8796a6}
#tbf{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,#0000 45%,#c9302c 130%);opacity:0;transition:opacity .15s}
#tbx{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;background:#fffc;box-shadow:0 0 0 1px #0008;pointer-events:none;display:none}
html.touch #tbr small{display:none}html.touch #tbh{left:calc(72px + var(--sl));bottom:auto;top:calc(150px + var(--st));width:128px}`);
    ui.h = G.el('div', { id: 'tbh', innerHTML: '체력<i><b></b></i>' }); ui.hb = ui.h.querySelector('b');
    ui.a = G.el('div', { id: 'tba' }); ui.p = G.el('div', { id: 'tbp' }); ui.m = G.el('div', { id: 'tbm' }); ui.f = G.el('div', { id: 'tbf' }); ui.x = G.el('div', { id: 'tbx' });
    ui.r = G.el('div', { id: 'tbr', innerHTML: '<h4>무전기</h4>' + UNITS.map((u, i) => `<button data-r=${i}><kbd>${i + 1}</kbd><span>${u}</span><em>호출</em></button>`).join('') + '<small>숫자 1~5 또는 눌러서 호출</small>' });
    ui.r.addEventListener('click', e => { const b = e.target.closest('button[data-r]'); b && call(+b.dataset.r); });
    ui.mk = [];
  }
  function hudOff() { for (const k of ['h', 'a', 'p', 'r', 'x']) ui[k] && (ui[k].style.display = 'none'); ui.a && (ui.a.className = ''); ui.m && (ui.m.innerHTML = '', ui.mk = []); ui.f && (ui.f.style.opacity = 0); S.flash = 0; } // 붉은 피격 덮개(#tbf)도 끔 (홈 · 하늘 구간 위에 남지 않게)
  let mkN = 0;
  const marker = (p, cls, html) => { // 화면에 표시 (머리 위 ? ! · 목표 ◆)
    const q = G.project(p); if (!q || !(q[2] > 0)) return;
    let e = ui.mk[mkN]; if (!e) { e = ui.mk[mkN] = G.el('div', {}, ui.m); }
    mkN++; if (e._c !== cls) { e._c = cls; e.className = cls; } if (e._h !== html) { e._h = html; e.innerHTML = html; }
    e.style.display = ''; e.style.left = q[0] + 'px'; e.style.top = q[1] + 'px';
  };

  /* ── 시작 · 멈춤 · 다시 ── */
  function freshCP() { return { p: MP().START.p.slice(), yaw: MP().START.yaw, intel: [], phase: 'intel', sgo: 'office' }; }
  B.start = (o = {}) => {
    O = o; if (!ui.h) mkUI();
    ambient(false); B.on = true; S.cp = o.cp || freshCP(); begin(S.cp);
    G.sfx.loop('wind', 1, { gain: .14 });
  };
  function begin(cp) {
    const M = MP(); M.on = true; M.alarm = 0; M.dyn.length = 0;
    clearPeople();
    Object.assign(S, { phase: cp.phase, t: 0, intel: cp.intel.slice(), alarm: 0, at: 0, hp: 100, hurtT: -9, dead: 0, radio: [0, 0, 0, 0, 0], rc: -1, rt: 0, sgo: cp.sgo, sgoT: cp.intel.length ? 0 : null, seen: 0, lkp: null, flash: 0, sus: 0, rd: 0, fk: 0, dnT: 0, dnk: 0 }); // sgoT: 정보를 가진 체크포인트면 새 시계로 곧 출발 · fk 실패 카드 보냄 · dnT/dnk 호출 완료 시각 · 보냄
    M.items.forEach(it => { it.got = S.intel.includes(it.k); M.items_on[it.k] = it.got ? 0 : 1; });
    Object.assign(me, { p: cp.p.slice(), yaw: cp.yaw, pit: -.05, cr: 0, mv: 0, run: 0, j: {}, lt: -9 });
    M.collide(me.p, .3);
    for (const [kind, seed, gun, mode, a, yaw] of SQUAD) spawn(kind, seed, gun, mode, a, yaw);
    if (S.sgo === 'office') spawnSeon(); else heliGone();
    const a = AR(); if (a) { a.bind(adapter()); a.kit(0); a.give('k5', 0); a.inv.pool[a.W.k5.cal] = 39; a.util.give('syr', 3); a.dbg.sel(1); } // K5 13발 + 예비 39발 (잠입이라 넉넉하지 않게)
    const F = PP().fp; Object.assign(F, FP, { on: 1, reload: 0 });
    G.sfx.loop('siren', 0); G.sfx.loop('engine', 0); G.sfx.music('calm'); // 고선옥 헬기 엔진 소리도 끔 (떠나는 중에 다시 하면 남지 않게)
    if (S.phase === 'radio') radioStart(1);
    obj(); T0 = G.time; ui.h.style.display = 'block'; ui.x.style.display = touchOn() ? 'none' : 'block';
  }
  B.retry = () => { if (!B.on) return; begin(S.cp || freshCP()); };
  B.stop = () => {
    if (!B.on) return; B.on = false;
    const a = AR(); a && a.bound && a.unbind();
    clearPeople(); const F = PP().fp; F.on = 0; delete F.hg; delete F.pm; delete F.vr; F.gun = 0;
    G.sfx.loop('siren', 0); G.sfx.loop('wind', 0); G.sfx.loop('engine', 0); hudOff();
    if (G.ruins) G.ruins.ext = null; MP().dyn.length = 0;
    try { document.pointerLockElement && document.exitPointerLock(); } catch (e) { }
  };
  function clearPeople() { for (const e of E) PP().remove(e.P); E = []; for (const P of [SEON, ...ESC]) P && PP().remove(P); SEON = null; ESC = []; HE = null; }
  B.live = () => B.on && !S.dead && S.phase !== 'done';
  const touchOn = () => document.documentElement.classList.contains('touch');
  B.touch = () => { const f = B.live() && !S.dead; return { move: f, look: f, set: f && S.phase !== 'radio' ? 'tk' : '', use: !!near && f }; }; // 무전 단계: 무기 버튼을 숨겨 무전기 창을 가리지 않게
  function obj() {
    if (!O.obj) return;
    const n = S.intel.length;
    if (S.phase === 'intel') O.obj(OBJ[0]), sub(`중요정보 ${n}/5`);
    else if (S.phase === 'escape') O.obj(OBJ[1]), sub('');
    else if (S.phase === 'radio') O.obj(OBJ[2]), sub(`호출 ${S.radio.filter(x => x === 2).length}/5`);
  }
  const sub = t => G.tkw && G.tkw.sub ? G.tkw.sub(t) : 0;
  const note = (t, d) => O.note && O.note(t, d);

  /* ── 북한군 ── */
  function spawn(kind, seed, gun, mode, a, yaw) {
    const M = MP(); let p, route = null, y = yaw || 0, tw = -1;
    if (mode === 'tower') { tw = a; const t = M.TOWERS[a]; p = [t[0] + (t[0] > 0 ? -.6 : .6), 6.18, t[1] + (t[1] > 0 ? -.6 : .6)]; y = M.spots[a].yaw; }
    else if (mode === 'post') p = [a[0], 0, a[1]];
    else { route = a.map(q => [q[0], 0, q[1]]); p = route[0].slice(); y = atan2(route[1][0] - p[0], route[1][2] - p[2]); }
    const P = PP().add(kind, { p: p.slice(), yaw: y, pose: 'stand', gun, seed });
    const e = { P, mode, route, wi: 1, dir: 1, home: p.slice(), hy: y, tw, st: mode === 'route' || mode === 'pp' ? 'patrol' : 'post', sus: 0, vis: 0, hp: 100, t: R() * 3, wait: 0, path: null, pi: 0, look: y, fireT: 1 + R(), burst: 0, ck: R() * .1, lk: null, alT: 0, stuck: 0, sp: p.slice(), sT: 0 };
    E.push(e); return e;
  }
  function spawnSeon() {
    const C = G.tkwChars, o = MP().OFFICE;
    SEON = C.seonok({ p: [o[0] + 1.2, 0, o[2] - 1.4], yaw: PI * .8, pose: 'stand' });
    ESC = [PP().add('nko', { seed: 31, p: [o[0] - 1.2, 0, 21.2], yaw: 0, gun: 'pistol' }), PP().add('nko', { seed: 32, p: [o[0] + 2.4, 0, 21], yaw: -.4, gun: 'pistol' })];
    heliPark();
  }
  // 고선옥의 헬기 (mod_ruins 헬기만 그리기)
  function heliPark() {
    const H = MP().HELI; if (!G.ruins) return;
    HE = { p: [H.p[0], 0, H.p[2]], yaw: PI / 2, pitch: 0, roll: 0, t: 0 }; G.ruins.ext = { heli: 1, pose: HE }; G.ruins.S.rotor = 0; G.ruins.S.door = 1;
    MP().dyn.length = 0; MP().dyn.push([24, 0, 26.6, 43, 4, 29.4]);
  }
  function heliGone() { if (G.ruins) G.ruins.ext = null; HE = null; MP().dyn.length = 0; }

  /* ── 시야 · 의심 ── */
  const chest = () => [me.p[0], me.p[1] + 1.25 - .5 * me.cr, me.p[2]], head = () => [me.p[0], me.p[1] + 1.6 - .62 * me.cr, me.p[2]];
  function seeMe(e) { // 0 = 못 봄 · 0..1 = 얼마나 잘 보이나
    const M = MP(), P = e.P, eye = [P.p[0], P.p[1] + 1.6, P.p[2]], c = chest(), dx = c[0] - eye[0], dz = c[2] - eye[2], d = hypot(dx, c[1] - eye[1], dz);
    const lit = M.light(me.p), spot = M.inSpot(me.p), tw = e.tw >= 0;
    let rg = (tw ? 34 : 24) * cl(.25 + lit * .55, .3, 1.5) * (me.cr > .5 ? .62 : 1) * (me.run ? 1.15 : 1) * (S.alarm ? 1.5 : 1) * (e.st === 'alert' || e.st === 'hunt' ? 1.4 : 1);
    if (spot) rg = max(rg, tw ? 70 : 34);
    if (M.zone(me.p) !== M.zone(P.p) && d > 6) rg *= .5; // 다른 방 · 안팎: 창 너머로만
    if (d > rg) return 0;
    const fy = tw ? M.spots[e.tw].yaw : e.look, ang = abs(wrap(atan2(dx, dz) - fy)), half = tw ? (spot ? PI : .55) : (e.st === 'hunt' ? 1.25 : .95);
    if (ang > half) return 0; // 등 뒤는 못 봄 (달리는 발소리는 따로 들음)
    if (!M.see(eye, head()) && !M.see(eye, c)) return 0;
    return cl(1 - d / rg, .05, 1);
  }
  function alarm(why) {
    if (!S.alarm) { S.alarm = 1; MP().alarm = 1; G.sfx.loop('siren', 1, { gain: .22 }); G.sfx.music('combat'); note(why === 'shot' ? '총소리 — 경보 발령!' : '발각 — 경보 발령!', 2.4); }
    S.at = 0; S.lkp = me.p.slice();
    for (const e of E) if (alive(e) && e.st !== 'hunt') { e.st = 'hunt'; e.path = null; e.sus = 1; } // 감시탑 보초도 'hunt' (제자리 · 보이면 사격) → 'alert' 에 남아 경보를 끝없이 다시 울리지 않음
  }
  const alive = e => !e.P.dead && e.st !== 'dead' && e.st !== 'ko';
  function calm() { S.alarm = 0; MP().alarm = 0; G.sfx.loop('siren', 0, { fade: .8 }); G.sfx.music('calm', 2); note('경보 해제', 2); for (const e of E) if (alive(e)) { e.st = e.mode === 'route' || e.mode === 'pp' ? 'patrol' : 'post'; e.path = null; e.sus = .3; } }

  /* ── 사격 (북한군 → 김민수) ── */
  function shoot(e, dt) {
    const P = e.P; P.aim = chest(); P.pose = 'aim'; e.fireT -= dt;
    if (e.fireT > 0) return;
    if (e.burst <= 0) { e.burst = e.tw >= 0 ? 2 : 3 + (R() * 3 | 0); }
    e.burst--; e.fireT = e.burst > 0 ? .11 : 1.1 + R() * 1.3; P.pose = 'fire';
    const m = PP().muzzle(P), mp = [m[0], m[1], m[2]], c = chest(), d = hypot(c[0] - mp[0], c[1] - mp[1], c[2] - mp[2]);
    const pk = cl(.55 - d / 70, .06, .5) * (me.cr > .5 ? .7 : 1) * (me.mv > 3 ? .65 : 1) * (MP().light(me.p) > .6 ? 1.15 : .8) * (e.tw >= 0 ? .6 : 1);
    G.sfx.play(P.gun === 'pistol' ? 'pistol' : 'akm', { pos: mp, gain: .8 });
    G.fx && G.fx.burst('muzzle', mp, { dir: [m[3], m[4], m[5]], size: .35 });
    G.addLight(mp, [1, .7, .35], 6, 9, .06);
    const hit = R() < pk;
    if (G.fx && G.fx.tracer && R() < .5) { const aim = hit ? c : [c[0] + (R() - .5) * 2, c[1] + (R() - .3), c[2] + (R() - .5) * 2], v = V3.norm(V3.sub(aim, mp)); G.fx.tracer(mp, v, 700); }
    if (hit) hurt(7 + R() * 6);
  }
  function hurt(dm) {
    if (S.dead || S.phase === 'done' || G.params.has('god')) return; // 다섯 부대 호출을 마친 뒤(다음 구간으로 넘어가는 중)에는 맞지 않음
    S.hp = max(0, S.hp - dm); S.hurtT = S.t; S.flash = 1; G.sfx.play('hit', { gain: .55 });
    if (S.hp <= 0) die();
  }
  function die() {
    S.dead = S.t || 1e-3; G.sfx.play('hit', { gain: 1, rate: .5 }); // 쓰러진 시각 (0 이면 '안 쓰러짐' 이 되므로)
    try { document.pointerLockElement && document.exitPointerLock(); } catch (e) { }
  } // 1.7초 뒤 실패 카드는 update 가 게임 시계로 (일시정지 동안 기다림)

  /* ── 피해 · 처치 (G.arms 어댑터) ── */
  const findE = P => E.find(e => e.P === P);
  function onHit(P, part, dmg) {
    if (P === SEON || ESC.includes(P)) return 0; // 고선옥 · 호위는 이 구간에서 해칠 수 없음
    const e = findE(P); if (!e || !alive(e)) return 0;
    const a = AR(), fist = !!a && (a.cur === 'fist' || !a.cur);
    if (fist && e.vis === 0 && e.st !== 'hunt') { ko(e, 'ko'); return 2; } // 눈치 못 챈 적: 주먹 한 방에 기절
    e.hp -= part === 'head' && !fist ? 999 : dmg;
    if (e.hp <= 0) { ko(e, 'dead'); return 2; }
    P.pose = 'hit'; e.sus = 1; if (e.st !== 'hunt') e.st = 'alert'; e.alT = 0; S.lkp = me.p.slice(); return 1;
  }
  function onSyr(P) {
    if (P === SEON || ESC.includes(P)) { note('지금은 처치할 수 없다', 1.8); return 0; }
    const e = findE(P); if (!e || !alive(e)) return 0;
    if (e.vis > 0 && e.st !== 'ko') { note('눈치채지 못한 적에게만 쓸 수 있다', 1.8); return 0; }
    ko(e, 'dead'); return 1;
  }
  function ko(e, how) { e.st = how; e.P.dead = true; e.P.pose = 'dead'; e.P.aim = null; S.kills++; if (e.tw >= 0) MP().spots[e.tw].on = 0; }

  function adapter() {
    return {
      story: 0, hits: 'enemy', hud: 'lite',
      eye: () => G.cam.pos.slice(), fwd: () => V3.norm(V3.sub(G.cam.target, G.cam.pos)),
      solid: (o, d, m) => MP().solid(o, d, m), ground: (x, z) => MP().ground(x, z), collide: (p, r) => MP().collide(p, r),
      me: () => ({ p: me.p, yaw: me.yaw, pit: me.pit, mv: me.mv, cr: me.cr, run: me.run, air: me.j.y > 0 ? 1 : 0 }),
      recoil: (dp, dy) => { me.pit = cl(me.pit + dp, -1.35, 1.35); me.yaw += dy; },
      onHit, onSyr, onBlast: () => 0, hurtSelf: () => { },
      allow: () => B.live() && S.phase !== 'radio' && !G.paused ? ON : OFF,
      busyE: () => !!near, people: () => [],
    };
  }

  /* ── 플레이어 ── */
  function player(dt) {
    const K = G.keys, a = AR(), V = a ? a.view : { sens: 1, fovK: 1, kick: 0, mv: 1, ads: 0 }, live = B.live() && !G.tkw.busy;
    const f = live ? (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) : 0, s = live ? (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) : 0, crk = live && (K.KeyC || K.ControlLeft);
    const ms = .0022 * (V.sens || 1); if (live) { me.yaw -= mouse.dx * ms; me.pit = cl(me.pit - mouse.dy * ms, -1.35, 1.35); }
    me.sw = [cl(me.sw[0] * .85 - mouse.dx * .0015, -.12, .12), cl(me.sw[1] * .85 + mouse.dy * .0015, -.12, .12)]; mouse.dx = mouse.dy = 0;
    me.cr += ((crk ? 1 : 0) - me.cr) * min(1, dt * 10);
    const run = live && (K.ShiftLeft || K.ShiftRight) && f > 0 && !(a && a.inp.ads) && me.cr < .3;
    const spd = (run ? 5.4 : 3 * (1 - me.cr * .45) * (1 - (V.ads || 0) * .35)) * (V.mv || 1), fx = sin(me.yaw), fz = cos(me.yaw);
    const mx = fx * f - fz * s, mz = fz * f + fx * s, ml = hypot(mx, mz), ox = me.p[0], oz = me.p[2];
    if (ml > 0) { me.p[0] += mx / ml * spd * dt; me.p[2] += mz / ml * spd * dt; MP().collide(me.p, .3); }
    me.mv = hypot(me.p[0] - ox, me.p[2] - oz) / max(dt, 1e-4); me.run = run ? 1 : 0;
    const jy = PP().hop(me.j, dt, live && !crk && me.cr < .3, () => 1.2, () => { me.lt = S.t; });
    me.bob += me.mv * dt * (run ? 1.5 : 1.9); me.bobA += ((me.mv > .3 ? min(1, me.mv / 4) : 0) - me.bobA) * min(1, dt * 8);
    // 카메라
    const dk = S.dead ? min(1, (S.t - S.dead) / 1.1) : 0, eh = 1.62 - .62 * me.cr - 1.1 * dk * dk + jy, b = me.bobA * (1 - (V.ads || 0) * .8);
    const eye = [me.p[0] + cos(me.yaw) * sin(me.bob) * .025 * b, me.p[1] + eh + abs(cos(me.bob)) * .04 * b, me.p[2] - sin(me.yaw) * sin(me.bob) * .025 * b];
    const d = fwd(me.yaw + dk * .5, (me.pit + (V.kick || 0)) * (1 - dk) + dk * .25);
    const c = G.cam; c.pos = eye; c.target = V3.add(eye, d); c.up = dk ? V3.norm([cos(me.yaw) * dk * .9, 1, -sin(me.yaw) * dk * .9]) : [0, 1, 0]; c.near = .08; c.fov = (1.13 + (run ? .06 : 0)) * (V.fovK || 1);
    G.shadowFocus = me.p.slice(); G.shadowRange = 60;
    const F = PP().fp; F.bob = me.bob; F.sway = me.sw; if (S.phase !== 'radio') F.on = S.dead || V.hide ? 0 : 1;
  }
  const tap = c => { const v = !!G.keys[c] && !kp[c]; kp[c] = !!G.keys[c]; return v; };

  /* ── 중요정보 줍기 · 진행 ── */
  function pickups() {
    near = null; if (S.phase !== 'intel' || S.dead) return;
    const e = G.cam.pos, d = V3.norm(V3.sub(G.cam.target, e));
    let best = null, bs = 0;
    for (const it of MP().items) {
      if (it.got) continue; const v = V3.sub(it.p, e), L = V3.len(v), h = hypot(it.p[0] - me.p[0], it.p[2] - me.p[2]);
      if (L > 2.4 || h > 2.1) continue; const k = V3.dot(v, d) / L, sc = k + (2.4 - L) * .2;
      if ((k > .55 || h < 1.1) && sc > bs) { bs = sc; best = it; }
    }
    near = best;
    if (near) { const t = `${touchOn() ? '' : '[E] '}${near.name} 가져오기`; if (ui.p._t !== t) { ui.p._t = t; ui.p.textContent = t; } ui.p.style.display = 'block'; } else ui.p.style.display = 'none';
    if (near && tap('KeyE')) take(near);
  }
  function take(it) {
    it.got = true; MP().items_on[it.k] = 0; S.intel.push(it.k); G.sfx.play('pick', { gain: .9 });
    note(`중요정보 획득 · ${it.name} (${S.intel.length}/5)`, 2.4); near = null; ui.p.style.display = 'none';
    if (S.sgo === 'office') S.sgoT = S.t; // 첫 정보를 가지면 고선옥이 곧 움직임
    if (S.intel.length >= 5) { S.phase = 'escape'; note('중요정보 5개를 모두 가졌다', 2.4); }
    save(); obj();
  }
  function save() { S.cp = { p: me.p.slice(), yaw: me.yaw, intel: S.intel.slice(), phase: S.phase, sgo: S.sgo === 'office' ? 'office' : 'gone' }; }
  function escape() {
    if (S.phase !== 'escape') return;
    const X = MP().EXTRACT, d = hypot(me.p[0] - X[0], me.p[2] - X[2]);
    sub(`탈출 지점까지 ${Math.round(d)} m`);
    if (d < 4.5 && !S.dead) { S.phase = 'radio'; radioStart(); save(); }
  }
  function radioStart(again) {
    const a = AR(); a && a.bound && a.unbind();
    const F = PP().fp; Object.assign(F, { on: 1, gun: 'radio', aim: .55, kick: 0, scope: 0, hide: 0 });
    if (!again) note('무전기 지급', 2.4);
    ui.r.style.display = 'block'; ui.r.querySelectorAll('button').forEach((b, i) => { b.className = ''; b.querySelector('em').textContent = '호출'; });
    S.radio = [0, 0, 0, 0, 0]; S.rc = -1; obj();
  }
  function call(i) {
    if (S.phase !== 'radio' || S.rc >= 0 || S.radio[i] || S.dead) return;
    S.rc = i; S.rt = 0; S.radio[i] = 1; const b = ui.r.querySelectorAll('button')[i]; b.className = 'ing'; b.querySelector('em').textContent = '호출 중…';
    G.sfx.play('click', { gain: .9, rate: 1.4 }); G.sfx.play('lock', { gain: .4 });
  }
  function radio(dt) {
    if (S.phase !== 'radio') return;
    for (let i = 0; i < 5; i++) if (tap('Digit' + (i + 1)) || tap('Numpad' + (i + 1))) call(i);
    if (S.rc >= 0 && (S.rt += dt) > 1.4) {
      const i = S.rc, b = ui.r.querySelectorAll('button')[i]; S.radio[i] = 2; S.rc = -1; b.className = 'ok'; b.querySelector('em').textContent = '✓ 응답';
      G.sfx.play('ping', { gain: .5 }); obj();
      if (S.radio.every(x => x === 2)) { S.phase = 'done'; S.dnT = S.t; note('모든 부대 호출 완료', 2.4); } // 2.2초 뒤 onDone 은 update 가 게임 시계로
    }
    PP().fp.aim = .55 + (S.rc >= 0 ? .15 * sin(S.t * 6) : 0);
  }

  /* ── 고선옥: 지휘소 → 헬기장 → 헬기로 떠남 ── */
  const SPATH = [[8, 21.4], [8, 19], [10, 16.6], [13.2, 16.6], [18, 18.5], [27, 23.2], [36.6, 25.6]], SOUT = 4; // SOUT: 건물 밖 첫 길 점 (집무실 문 · 동쪽 문은 가운데로)
  function seon(dt) {
    if (!SEON) return;
    const M = MP(), hq = hypot(me.p[0] - 0, me.p[2] - 20);
    if (S.sgo === 'office') { // 기다림: 김민수가 지휘소에 다가가거나 정보를 가지면 출발
      SEON.look = null;
      if ((hq < 26 || S.sgoT != null && S.t - S.sgoT > 3) && S.t > 2) { S.sgo = 'walk'; SEON.wi = 0; for (const P of ESC) P.wi = 0; }
      return;
    }
    const step = (P, path, sp, lag, lead) => { // lag: 옆 벌림 (건물 밖 길 점부터만 — 안에서는 문을 그대로 지나게) · lead: 앞사람 (1.2 m 안이면 기다림)
      if (!P.vis && P.vis !== undefined) return 1;
      const wi = P.wi || 0, q = path[min(wi, path.length - 1)], lg = lag && wi >= SOUT ? lag : null, tq = [q[0] + (lg ? lg[0] : 0), 0, q[1] + (lg ? lg[1] : 0)], dx = tq[0] - P.p[0], dz = tq[2] - P.p[2], d = hypot(dx, dz);
      if (lead && !lead.sd && hypot(lead.p[0] - P.p[0], lead.p[2] - P.p[2]) < 1.2) { P.pose = 'stand'; return 0; }
      if (d < .35) { if (wi >= path.length - 1) { P.pose = 'stand'; P.sd = 1; return 1; } P.wi = wi + 1; return 0; } // sd: 끝까지 옴 (뒷사람이 더 기다리지 않음)
      P.pose = 'walk'; const v = min(d, sp * dt); P.p[0] += dx / d * v; P.p[2] += dz / d * v; P.yaw += wrap(atan2(dx, dz) - P.yaw) * min(1, dt * 6); return 0;
    };
    if (S.sgo === 'walk') {
      const a = step(SEON, SPATH, 1.45), b = step(ESC[0], SPATH, 1.5, [-.9, -1.2], SEON), c = step(ESC[1], SPATH, 1.5, [.9, -1.6], ESC[0]);
      if (a && b && c) { S.sgo = 'board'; S.sbT = S.t; }
    } else if (S.sgo === 'board') { // 차례로 문으로 들어감 → 문 닫힘 → 로터
      const u = S.t - S.sbT;
      if (u > .6) SEON.vis = false; if (u > 1.3) ESC[0].vis = false; if (u > 2) ESC[1].vis = false;
      if (G.ruins) { G.ruins.S.door = u > 2.6 ? 0 : 1; G.ruins.S.rotor = u > 3 ? cl((u - 3) / 3, 0, 1.2) : 0; }
      if (u > 3) G.sfx.loop('engine', 1, { gain: cl(.35 - hypot(me.p[0] - 38, me.p[2] - 28) / 300, .04, .35), rate: .6 + .5 * min(1, (u - 3) / 4) });
      if (u > 8) { S.sgo = 'lift'; S.slT = S.t; M.dyn.length = 0; note('고선옥이 헬기로 떠났다', 2.6); }
    } else if (S.sgo === 'lift' && HE) {
      const u = S.t - S.slT, H = M.HELI.p, up = min(1, u / 7) ** 1.6, fwdk = max(0, u - 3) ** 1.7;
      HE.p = [H[0] + fwdk * 1.1, 32 * up + max(0, u - 7) * 3, H[2] + fwdk * 1.6]; HE.yaw = PI / 2 - .6 * min(1, u / 6); HE.pitch = .12 * min(1, max(0, u - 3) / 3); HE.roll = -.05 * sin(u * .7);
      if (G.ruins) G.ruins.S.rotor = 1.1;
      G.sfx.loop('engine', 1, { gain: cl(.4 - hypot(me.p[0] - HE.p[0], me.p[2] - HE.p[2], me.p[1] - HE.p[1]) / 320, 0, .4), rate: 1.1 });
      if (u > 24) { S.sgo = 'gone'; heliGone(); G.sfx.loop('engine', 0, { fade: 1 }); for (const P of [SEON, ...ESC]) PP().remove(P); SEON = null; ESC = []; }
    }
  }

  /* ── 북한군 행동 ── */
  function goTo(e, q, sp, dt) { // 길 찾기로 q 까지 (도착 = true) — 목표가 1.5 m 넘게 옮겨졌을 때만 다시 찾음 (0.3~0.5초에 한 번까지 · 매 프레임 새 배열이어도)
    const P = e.P; e.pT = (e.pT || 0) + dt;
    if (!e.path || !e.pq || e.pT > .5 && hypot(q[0] - e.pq[0], q[2] - e.pq[2]) > 1.5) {
      const pa = e.path = MP().path(P.p, q); e.pi = 0; e.pq = q.slice(); e.pT = R() * .2;
      while (e.pi < pa.length - 1 && MP().clearPath(P.p, pa[e.pi + 1])) e.pi++; // 곧장 갈 수 있는 다음 점부터 (지나온 길 점으로 되돌아가지 않게)
    }
    const w = e.path[min(e.pi, e.path.length - 1)], dx = w[0] - P.p[0], dz = w[2] - P.p[2], d = hypot(dx, dz);
    if (d < .5) { if (e.pi >= e.path.length - 1) return true; e.pi++; return false; }
    const v = min(d, sp * dt); P.p[0] += dx / d * v; P.p[2] += dz / d * v; MP().collide(P.p, .28); P.p[1] = 0;
    P.yaw += wrap(atan2(dx, dz) - P.yaw) * min(1, dt * 7); e.look = P.yaw;
    if ((e.sT += dt) > 1.2) { if (hypot(P.p[0] - e.sp[0], P.p[2] - e.sp[2]) < .25) { e.path = null; e.pi++; } e.sT = 0; e.sp = P.p.slice(); } // 막힘 → 다시 찾기
    return false;
  }
  function think(e, dt) {
    const P = e.P, M = MP(), tw = e.tw >= 0;
    if (!alive(e)) return;
    e.ck -= dt; if (e.ck <= 0) { e.ck = .1; e.vis = seeMe(e); }
    if (S.dead) e.vis = 0;
    const v = e.vis;
    // 의심
    if (v > 0) { e.sus = min(1.2, e.sus + dt * (.32 + 2.1 * v) * (S.alarm ? 3 : 1) * (tw && M.inSpot(me.p) ? 2.2 : 1)); e.lk = me.p.slice(); if (S.alarm) { S.at = 0; S.lkp = me.p.slice(); } }
    else if (e.st !== 'hunt' && e.st !== 'alert') e.sus = max(0, e.sus - dt * .12);
    if (!S.alarm && e.st !== 'hunt') {
      if (e.sus >= 1 && e.st !== 'alert') { e.st = 'alert'; e.alT = 0; G.sfx.play('alert', { gain: .35 }); }
      else if (e.sus >= .35 && (e.st === 'patrol' || e.st === 'post')) { e.st = 'sus'; e.wait = 0; }
    }
    // 달리면 가까운 적이 소리를 들음
    if (me.run && !S.dead && hypot(P.p[0] - me.p[0], P.p[2] - me.p[2]) < 9 && (e.st === 'patrol' || e.st === 'post' || e.st === 'sus')) { e.sus = min(1.2, e.sus + dt * .5); e.lk = me.p.slice(); if (e.st !== 'sus') { e.st = 'sus'; e.wait = 0; } }
    // 쓰러진 동료 발견
    if ((e.st === 'patrol' || e.st === 'post') && (e.bck = (e.bck || 0) - dt) <= 0) {
      e.bck = .5;
      for (const o of E) if (!alive(o) && !o.found) { const dx = o.P.p[0] - P.p[0], dz = o.P.p[2] - P.p[2], d = hypot(dx, dz); if (d < (M.light(o.P.p) > .5 ? 16 : 8) && abs(wrap(atan2(dx, dz) - e.look)) < 1 && M.see([P.p[0], P.p[1] + 1.6, P.p[2]], [o.P.p[0], .3, o.P.p[2]])) { o.found = 1; e.st = 'body'; e.body = o; e.path = null; G.sfx.play('alert', { gain: .3 }); break; } }
    }
    if (tw) { // 감시탑: 제자리 · 탐조등 쪽을 봄 · 경보 때 사격
      P.yaw = M.spots[e.tw].yaw; e.look = P.yaw;
      if (e.st === 'sus' && e.sus <= .05) e.st = 'post'; // 잠잠해지면 의심 풀기
      if (e.st === 'body') { e.st = 'alert'; e.alT = 0; } // 쓰러진 동료를 봄: 내려갈 수 없으니 그 자리에서 1.1초 뒤 경보 ('body' 에 남아 '!' 만 띄우지 않게)
      if (e.st === 'alert') { if ((e.alT += dt) > 1.1) alarm('seen'); }
      if ((S.alarm || e.st === 'alert') && v > 0) shoot(e, dt); else { P.pose = 'stand'; P.aim = null; }
      P.look = v > 0 || e.st === 'sus' ? head() : null; return;
    }
    switch (e.st) {
      case 'post': { // 보초: 제자리에서 천천히 둘러봄
        e.t += dt; e.look = e.hy + .55 * sin(e.t * .35); P.yaw += wrap(e.look - P.yaw) * min(1, dt * 2); P.pose = 'stand';
        if (hypot(P.p[0] - e.home[0], P.p[2] - e.home[2]) > .5) { if (goTo(e, e.home, 1.4, dt)) e.path = null; P.pose = 'walk'; }
        P.look = null; break;
      }
      case 'patrol': {
        if (e.wait > 0) { e.wait -= dt; P.pose = 'stand'; e.look = P.yaw + .7 * sin(e.wait * 1.3); P.look = V3.add([P.p[0], 1.6, P.p[2]], fwd(e.look, 0)); break; }
        const q = e.route[e.wi]; P.pose = 'walk'; P.look = null;
        if (goTo(e, q, 1.35, dt)) {
          e.path = null; e.wait = R() < .45 ? 1 + R() * 2.5 : 0;
          if (e.mode === 'pp') { if (e.wi + e.dir >= e.route.length || e.wi + e.dir < 0) e.dir = -e.dir; e.wi += e.dir; } else e.wi = (e.wi + 1) % e.route.length;
        }
        break;
      }
      case 'sus': { // 의심: 멈춰서 그쪽을 봄 → 조금 다가감 → 잠잠하면 돌아감
        e.wait += dt; const L = e.lk || me.p, dx = L[0] - P.p[0], dz = L[2] - P.p[2];
        P.yaw += wrap(atan2(dx, dz) - P.yaw) * min(1, dt * 3); e.look = P.yaw; P.look = [L[0], 1.2, L[2]];
        if (e.wait > 1.6 && e.wait < 6 && hypot(dx, dz) > 2.5) { goTo(e, [L[0], 0, L[2]], 1.2, dt); P.pose = 'walk'; } else P.pose = 'stand';
        if (e.sus <= .05 || e.wait > 9) { e.st = e.mode === 'post' ? 'post' : 'patrol'; e.path = null; e.sus = min(e.sus, .2); }
        break;
      }
      case 'alert': { // 발견: 겨누고 1.1초 뒤 경보 (그 전에 쓰러뜨리면 경보 없음)
        P.pose = 'aim'; P.aim = v > 0 ? chest() : null; P.look = head();
        const L = e.lk || me.p; P.yaw += wrap(atan2(L[0] - P.p[0], L[2] - P.p[2]) - P.yaw) * min(1, dt * 5); e.look = P.yaw;
        if ((e.alT += dt) > 1.1) alarm('seen');
        break;
      }
      case 'body': { // 동료에게 달려감 → 도착하면 경보
        P.pose = 'run'; const b = e.body.P.p;
        if (goTo(e, [b[0], 0, b[2]], 3.2, dt) || hypot(P.p[0] - b[0], P.p[2] - b[2]) < 1.4) { P.pose = 'stand'; alarm('body'); }
        break;
      }
      case 'hunt': { // 경보: 보이면 쏨 · 아니면 마지막 본 곳으로
        if (v > 0) {
          const L = me.p; P.yaw += wrap(atan2(L[0] - P.p[0], L[2] - P.p[2]) - P.yaw) * min(1, dt * 6); e.look = P.yaw; P.look = head(); e.path = null;
          if (hypot(L[0] - P.p[0], L[2] - P.p[2]) < 45) shoot(e, dt); else { goTo(e, [L[0], 0, L[2]], 3.6, dt); P.pose = 'run'; }
        } else {
          P.aim = null; P.look = null; const L = S.lkp || e.lk || e.home, Lc = [cl(L[0], -57, 57), 0, cl(L[2], -43, 43)];
          if (hypot(Lc[0] - P.p[0], Lc[2] - P.p[2]) > 2 && !goTo(e, Lc, 3.4, dt)) P.pose = 'run';
          else { P.pose = 'stand'; e.t += dt; e.look = P.yaw + sin(e.t * 1.4) * 1.2; P.yaw += wrap(e.look - P.yaw) * min(1, dt * 2); }
        }
        break;
      }
    }
  }

  /* ── 분위기 (홈 화면): 순찰만 (시야 없음) ── */
  let wantA = false;
  function ambient(v) { // 홈 화면이면 켬 — 실제로 세우는 것은 지도가 다 만들어진 뒤 (update)
    wantA = !!v;
    if (!v && AMB.length) { for (const e of AMB) PP().remove(e.P); AMB = []; if (!B.on) heliGone(); }
  }
  function ambSpawn() {
    heliPark(); // 홈 화면에도 헬기장에 고선옥의 헬기
    for (const q of SQUAD) if (q[3] === 'route' || q[3] === 'pp' || q[3] === 'post' && R() < .6 || q[3] === 'tower') AMB.push(spawn(q[0], q[1], q[2], q[3], q[4], q[5]));
    E = E.filter(e => !AMB.includes(e));
  }
  B.ambient = ambient;
  function ambStep(dt) {
    const M = MP(); M.sweep(dt);
    for (const e of AMB) {
      const P = e.P;
      if (e.tw >= 0) { P.yaw = M.spots[e.tw].yaw; continue; }
      if (e.mode === 'post') { e.t += dt; P.yaw = e.hy + .5 * sin(e.t * .3); continue; }
      if (e.wait > 0) { e.wait -= dt; P.pose = 'stand'; continue; }
      P.pose = 'walk';
      if (goTo(e, e.route[e.wi], 1.35, dt)) { e.path = null; e.wait = R() < .4 ? 1 + R() * 2 : 0; if (e.mode === 'pp') { if (e.wi + e.dir >= e.route.length || e.wi + e.dir < 0) e.dir = -e.dir; e.wi += e.dir; } else e.wi = (e.wi + 1) % e.route.length; }
    }
  }

  /* ── HUD ── */
  function hud() {
    mkN = 0;
    ui.hb.style.width = S.hp + '%'; ui.h.classList.toggle('lo', S.hp < 35);
    let mx = 0; for (const e of E) if (alive(e) && e.st !== 'hunt') mx = max(mx, e.sus);
    const a = ui.a;
    if (S.alarm) { if (a.className !== 'al') a.className = 'al'; const t = `경보 발령 · ${Math.max(0, Math.ceil(40 - S.at))}초`; a._t !== t && (a._t = t, a.innerHTML = `${t}<small>숨어서 시야에서 벗어나라</small>`); }
    else if (mx > .05) { if (a.className !== 'su') { a.className = 'su'; a.innerHTML = '의심<s></s>'; a._t = ''; } a.querySelector('s').style.transform = `scaleX(${min(1, mx)})`; }
    else if (a.className) a.className = '';
    ui.f.style.opacity = S.flash * .8; S.flash = max(0, S.flash - .05);
    // 머리 위 표시
    for (const e of E) {
      if (!alive(e)) continue; const P = e.P, h = [P.p[0], P.p[1] + 2.15, P.p[2]], d = hypot(P.p[0] - me.p[0], P.p[2] - me.p[2]);
      if (e.st === 'alert' || e.st === 'hunt' && e.vis > 0 || e.st === 'body') marker(h, 'x', '!');
      else if (e.sus > .1 && d < 60) marker(h, 'q', `<b style="opacity:${(.35 + .65 * min(1, e.sus)).toFixed(2)}">?</b>`);
    }
    // 목표 표시
    if (S.phase === 'intel') { // 남은 정보 모두 ◆ · 거리는 가장 가까운 것만
      let nb = null, nd = 1e9; for (const it of MP().items) { if (it.got) continue; const d = hypot(it.p[0] - me.p[0], it.p[2] - me.p[2]); if (d < nd) { nd = d; nb = it; } }
      for (const it of MP().items) { if (it.got) continue; marker([it.p[0], it.p[1] + .55, it.p[2]], 'o', `<i></i><span>${it === nb && nd >= 3 ? Math.round(nd) + ' m' : ''}</span>`); }
    }
    if (S.phase === 'escape') { const X = MP().EXTRACT, d = hypot(X[0] - me.p[0], X[2] - me.p[2]); marker([X[0], 2.2, X[2]], 'o ex', `<i></i><span>탈출 지점 · ${Math.round(d)} m</span>`); }
    for (let i = mkN; i < ui.mk.length; i++) ui.mk[i].style.display = 'none';
  }

  /* ── 매 프레임 ── */
  G.register('tkwbase', {
    init() {
      addEventListener('mousemove', e => { if ((B.on) && document.pointerLockElement === G.canvas) { mouse.dx += e.movementX; mouse.dy += e.movementY; } });
    },
    update(dt) {
      try {
        if (!B.on) { if (wantA && !AMB.length && MP() && MP().stats) ambSpawn(); if (AMB.length && MP().on) ambStep(dt); return; }
        S.t += dt; const M = MP(); M.on = true; M.night();
        player(dt);
        if (!S.dead) { pickups(); escape(); radio(dt); } else { near = null; ui.p.style.display = 'none'; }
        // 탐조등: 경보 · 발견 시 김민수를 따라감 (그 탑 보초가 살아 있고 보일 때)
        M.sweep(dt, i => { const e = E.find(q => q.tw === i); return e && alive(e) && (S.alarm || e.st === 'alert' || e.sus > .6) && e.vis > 0 ? [me.p[0], me.p[1] + .8, me.p[2]] : null; });
        for (const e of E) think(e, dt);
        seon(dt);
        // 총소리 → 경보 (45 m 안에 살아 있는 북한군)
        const a = AR();
        if (a && a.bound) {
          const sh = a.D.shots; if (sh > S.shots && E.some(e => alive(e) && hypot(e.P.p[0] - me.p[0], e.P.p[2] - me.p[2]) < 45)) alarm('shot'); S.shots = sh;
          a.bot = false; if (!B.live() || G.tkw.busy) for (const q in a.inp) a.inp[q] = 0;
          a.step(dt);
        }
        // 경보 시간: 아무도 못 보면 40초 뒤 해제
        if (S.alarm) { const seen = E.some(e => alive(e) && e.vis > 0); S.at = seen ? 0 : S.at + dt; if (S.at > 40) calm(); }
        // 체력 회복 (6초 동안 안 맞으면)
        if (!S.dead && S.t - S.hurtT > 6 && S.hp < 100) S.hp = min(100, S.hp + 9 * dt);
        hud();
        // 쓰러진 뒤 1.7초 → 실패 카드 · 호출 완료 2.2초 뒤 → 다음 구간 (게임 시계: 일시정지 메뉴가 열려 있으면 기다림 · 둘 중 하나만)
        if (S.dead && !S.fk && S.t - S.dead > 1.7) { S.fk = 1; O.onFail ? O.onFail() : B.retry(); }
        else if (B.on && S.phase === 'done' && !S.dead && !S.dnk && S.t - S.dnT > 2.2) { S.dnk = 1; ui.r.style.display = 'none'; O.onDone && O.onDone(); }
      } catch (e) { G.err('[tkwbase] ' + (e.stack || e)); }
    },
  }, 'story');

  /* ── 시험용 ── */
  B.dbg = {
    me, E: () => E, seon: () => SEON, esc: () => ESC, tp(x, z, yaw) { me.p = [x, 0, z]; if (yaw != null) me.yaw = yaw; },
    take(k) { const it = MP().items.find(q => q.k === k && !q.got); it && take(it); }, all() { for (const it of MP().items) if (!it.got) take(it); },
    alarm: () => alarm('seen'), calm, call, hurt, state: () => ({ phase: S.phase, intel: S.intel.slice(), alarm: S.alarm, hp: Math.round(S.hp), sgo: S.sgo, radio: S.radio.slice(), kills: S.kills, sus: E.map(e => +e.sus.toFixed(2)), st: E.map(e => e.st) }),
  };
}
