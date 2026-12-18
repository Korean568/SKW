'use strict';
{ /* ═══ TKW BASE — 제 3차 한국전쟁 첫 구간: 북한 기지 잠입 (국정원 요원 김민수 · 밤) ═══
     목표 1 북한군을 피하거나 암살하고 중요정보들을 몰래 가져오기 (중요정보 5 · [E]) → 목표 2 주요정보들을 갖고 탈출하라 (울타리 밖 탈출 지점)
     → 목표 3 무전기로 세 부대 (제808특수임무대 (808SMU) · 군사경찰 특수임무대 (SDT) · 미국 중앙정보국 (CIA)) 를 호출하라 (무전기 지급 · 1~3 / 눌러서) → onDone
     잠입: 북한군 순찰 · 보초 · 감시탑 탐조등 — 시야(부채꼴 · 밝기 · 앉기) → 의심(?) → 발견(!) → 경보 (모두 추적, 그래도 탈출 가능 · 40초 못 보면 해제)
     무기 (G.arms 1.12 칸): 1 K2 소총 · 2 K5 권총 (둘 다 예비 탄창 무한 — 탄창이 비면 R 재장전 · 총소리 = 경보) · 3 주먹 (눈치 못 챈 적 = 기절) ·
       4 청산가리 주사기 무한 (1.8 m 안의 적 = 찌름 · 아니면 던짐 — 날아가 북한군 몸에 맞으면 조용히 처치 · 알아챈 적도) · 난이도는 언제나 쉬움 (EZ — 고를 수 없음)
     고선옥 (후조선 장교 · 고혁명의 여동생): 지휘소에 다가가면 헬기장으로 걸어가 헬기로 떠남 (대사 없음 · 해칠 수 없음)
     G.tkwBase = { on, start(o), stop(), retry(cp), cp(), ambient(v), live(), touch(), S, net, dbg } · G.tkwChars = { minsu(o), seonok(o), FP }
     멀티플레이 (o.net = {role, pid, slot, late} · 없으면 혼자 그대로): 방장 = 북한군 AI · 시야(사람마다) · 경보 · 정보 · 탈출(모두 6 m 안) · 무전 · 실패(모두 쓰러짐) / 손님 = 같은 북한군을 사진대로 움직이는 인형 ·
       총 · 주먹 · 주사기 · [E] · 무전 버튼은 방장에게 요청 (bh · bs · bj · bt · bc) · 던진 주사기는 모든 화면에 (bd) · 쓰러지면 10초 뒤 친구 곁에서 다시 (무적 3초) · B.net = G.tkwNet 구간 갈고리 */
  const { sin, cos, abs, min, max, hypot, atan2, PI, sqrt, floor } = Math;
  const cl = G.clamp, R = Math.random;
  const PP = () => G.people, AR = () => G.arms && G.arms.bind ? G.arms : null, MP = () => G.tkwMap;
  const wrap = a => atan2(sin(a), cos(a));
  const fwd = (y, p) => [sin(y) * cos(p), sin(p), cos(y) * cos(p)];
  const ON = { free: 1, fire: 1, ads: 1, sw: 1, use: 1, rl: 1, util: 1 }, OFF = { free: 0, fire: 0, ads: 0, sw: 0, use: 0, rl: 0, util: 0 };
  /* ── 난이도: 언제나 쉬움 (주인 요청 · 고르는 곳 없음 · 혼자 · 함께 모두 — 함께일 때는 방장의 북한군이 이 값으로 움직이고 손님 피해도 방장이 정함) ──
     예전 값(괄호) → 쉬움: 시야 거리 ×.8 (탑 34 · 보초 24 m → 27 · 19 m, 탐조등 70 · 34 → 56 · 27 m) · 시야 반각 .95 (경보 1.25) → .85 (1.1) rad · 의심 쌓임 ×.6 · 의심 풀림 .12 → .2/초 ·
     발견 → 경보 1.1 → 1.8초 · 달리는 발소리 9 → 7 m · 쓰러진 동료 발견 16 · 8 → 12 · 6 m · 명중 확률 ×.6 · 한 발 피해 7~13 → 4~8 · 연사 3~5 → 2~4발 (탑 2) · 쉬는 시간 1.1~2.4 → 1.6~3.2초 ·
     경보 해제 40 → 25초 · 체력 회복 6초 뒤 초당 9 → 4초 뒤 초당 14 */
  const EZ = { see: .8, spot: [56, 27], fov: .85, fovH: 1.1, sus: .6, cool: .2, alT: 1.8, hear: 7, body: [12, 6], aim: .6, dm: [4, 4], burst: [2, 3], rest: [1.6, 1.6], calm: 25, regen: [4, 14] };
  /* ── 던지는 청산가리 주사기 (다트): 손에서 DV m/s · 조금 떨어짐 (DG) · DR m 를 날면 힘이 빠져 떨어짐 · 벽 · 땅에 박히면 DL 초 뒤 사라짐 · 다시 던지기 .6초 (mod_arms) ── */
  const DV = 34, DG = 2.6, DR = 25, DL = 3, DCD = .55, DJB = 3; // DCD · DJB: 방장이 받는 손님 던지기 양동이 (실제 시간 .55초마다 1개 · 최대 3개 — 전송 흔들림 · 방장 프레임 멈춤으로 몰려 와도 받음)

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

  const UNITS = ['제808특수임무대 (808SMU)', '군사경찰 특수임무대 (SDT)', '미국 중앙정보국 (CIA)']; // 무전기 단추 순서 (= mod_tkwemb units) · 부대 수 · 숫자 키 · 사진 칸은 모두 UNITS.length
  const RD0 = () => UNITS.map(() => 0); // 무전 상태 (0 안 부름 · 1 부르는 중 · 2 응답)
  const B = G.tkwBase = { on: false, EZ };
  const S = B.S = { phase: '', t: 0, intel: [], alarm: 0, at: 0, hp: 100, hurtT: -9, dead: 0, radio: RD0(), rc: -1, rt: 0, sgo: 'office', cp: null, shots: 0, kills: 0, seen: 0, lkp: null, flash: 0 };
  const me = { p: [0, 0, 0], yaw: 0, pit: 0, cr: 0, mv: 0, run: 0, j: {}, bob: 0, bobA: 0, sw: [0, 0], lt: -9, sl: 0, slc: 0, sj: null, slk: 0, slR: 0, ck0: 0 }; // G1 슬라이딩: sl 경과 초 (0 = 아님) · slc 다시 쓰기까지 · sj 슬라이드 점프 속도 · slk 점프 뒤 C 뗄 때까지 서기 · slR 카메라 롤
  // G3 슬라이딩 규칙 (mod_fps · mod_tkwbase · mod_story3/4/5 같은 글): 어디서나 SL.d = 1.6 m · 달리기 × SL.k 로 시작해 앉아 걷기 속도 vc 로 (1 − u)² 곡선으로 줄어듦 (빠르게 튀어 나갔다 부드럽게) · 시간 T = SL.d ÷ (vc + (처음 − vc)/3) (1편 소총 ≈ .48 초) · 프레임마다 거리 곡선 slX 의 차이만큼 (프레임률 무관)
  const slT=(v0,vc)=>SL.d/(vc + (v0 - vc)/3),slX=(t,T,v0,vc)=>{const u=Math.min(1,t/T);return T*(vc*u + (v0 - vc)*(1 - (1 - u)**3)/3);},slS=(t,T,v0,vc)=>{const w=1 - Math.min(1,t/T);return vc + (v0 - vc)*w*w;};
  const SL = { d: 1.6, k: 1.25, cd: .6, j: 1.1, roll: .07 }; // G1 슬라이딩: 거리 m (G3) · 시작 속도 (× 달리기) · 다시 쓰기까지 · 슬라이드 점프 상한 (× 달리기) · 카메라 롤 rad (mod_fps 와 같은 값)
  let O = {}, E = [], AMB = [], SEON = null, ESC = [], HE = null, mouse = { dx: 0, dy: 0 }, kp = {}, ui = {}, near = null, T0 = 0;
  let NT = null, PLc = null, PLf = -1; // NT: 멀티플레이 {role, pid, slot, late} (null = 혼자) · PLc: 이 프레임의 사람 목록 (방장)
  const DA = [], DJ = {}; // DA: 날아가는 · 박힌 주사기 {p, v, d 난 거리, by 던진 사람, own 1 = 판정함 (혼자 · 방장) / 0 = 모습만, rest, t, prop} · DJ: 방장이 받는 손님 던지기 양동이 {c 남은 개수, t 실제 시각 초} (사람마다)
  const TN = () => G.tkwNet, NH = () => !!NT && NT.role === 'host' && !!TN(), NG = () => !!NT && NT.role === 'guest' && !!TN();
  const PZ = ['stand', 'walk', 'run', 'aim', 'fire', 'hit', 'dead'], ST = ['post', 'patrol', 'sus', 'alert', 'hunt', 'body', 'ko', 'syr', 'dead'], PH = ['intel', 'escape', 'radio', 'done'], SG = ['office', 'walk', 'board', 'lift', 'gone']; // 사진 번호 (모르는 값 = 0)
  const SLOT = [[0, 0], [1.4, -1.2], [-1.4, -1.2], [0, -2.4]]; // 시작 · 다시: 체크포인트 둘레 자리 (오른쪽, 앞)
  const LOG = [], NQ = [], NS = {}; // LOG 시험용: 받은 bk · bi · bd · 방장 bj · 다트 처치 dk · NQ 손님: 받은 사진 (update 에서 씀) · NS 손님: 사진 보간 · 지난 값
  const lg = s => { LOG.push(s); LOG.length > 60 && LOG.shift(); };
  const OBJ = ['북한군을 피하거나 암살하고 중요정보들을 몰래 가져오기', '주요정보들을 갖고 탈출하라', '무전기로 제808특수임무대(808SMU)와 군사경찰 특수임무대(SDT)와 미국 중앙정보국(CIA)을 호출하라'];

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
    ui.r = G.el('div', { id: 'tbr', innerHTML: '<h4>무전기</h4>' + UNITS.map((u, i) => `<button data-r=${i}><kbd>${i + 1}</kbd><span>${u}</span><em>호출</em></button>`).join('') + `<small>숫자 1~${UNITS.length} 또는 눌러서 호출</small>` });
    ui.r.addEventListener('click', e => { const b = e.target.closest('button[data-r]'); b && call(+b.dataset.r); });
    ui.mk = [];
  }
  function hudOff() { for (const k of ['h', 'a', 'p', 'r', 'x']) ui[k] && (ui[k].style.display = 'none'); ui.a && (ui.a.className = ''); ui.m && (ui.m.innerHTML = '', ui.mk = []); ui.f && (ui.f.style.opacity = 0); S.flash = 0; EM('off'); } // 붉은 피격 덮개(#tbf)도 끔 (홈 · 하늘 구간 위에 남지 않게)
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
    NT = o.net && G.tkwNet ? o.net : null; NQ.length = 0;
    ambient(false); B.on = true; S.cp = o.cp || freshCP(); begin(S.cp);
    G.sfx.loop('wind', 1, { gain: .14 });
    if (NT) TN().av.on();
  };
  function begin(cp) {
    const M = MP(); M.on = true; M.alarm = 0; M.dyn.length = 0;
    clearPeople();
    Object.assign(S, { phase: cp.phase, t: 0, intel: cp.intel.slice(), alarm: 0, at: 0, hp: 100, hurtT: -9, dead: 0, radio: RD0(), rc: -1, rt: 0, sgo: cp.sgo, sgoT: cp.intel.length ? 0 : null, seen: 0, lkp: null, flash: 0, sus: 0, rd: 0, fk: 0, dnT: 0, dnk: 0 }); // sgoT: 정보를 가진 체크포인트면 새 시계로 곧 출발 · fk 실패 카드 보냄 · dnT/dnk 호출 완료 시각 · 보냄
    M.items.forEach(it => { it.got = S.intel.includes(it.k); M.items_on[it.k] = it.got ? 0 : 1; });
    Object.assign(me, { p: cp.p.slice(), yaw: cp.yaw, pit: -.05, cr: 0, mv: 0, run: 0, j: {}, lt: -9, sl: 0, slc: 0, sj: null, slk: 0, slR: 0 });
    if (NT) { Object.assign(S, { xk: 0, xn: 0, gnT: -99, fT: 0, lsT: -9, msh: {} }); if (!(NT.late && nearMate())) me.p = slotP(cp, NT.slot | 0); NT.late = false; TN().up(); TN().inv(3); } // 멀티플레이: 내 자리 (늦게 오면 친구 곁) · 무적 3초
    M.collide(me.p, .3);
    for (const [kind, seed, gun, mode, a, yaw] of SQUAD) spawn(kind, seed, gun, mode, a, yaw);
    if (NG()) for (const e of E) e.ib = TN().ib(4, [3]); // 손님: 북한군은 방장 사진대로 (AI 없음)
    if (S.sgo === 'office') spawnSeon(); else heliGone();
    if (NG()) { for (const P of [SEON, ...ESC]) if (P) P._ib = TN().ib(4, [3]); NS.he = TN().ib(5, [3]); NS.sp = MP().spots.map(() => TN().ib(2, [0])); NS.ph = S.phase; NS.al = 0; NS.rd = RD0(); NS.rc = -1; NS.sg = S.sgo; NS.rot = -1; NS.nt = new Set(S.intel); }
    dartsOff(); for (const k in DJ) delete DJ[k];
    const a = AR(); if (a) { a.bind(adapter()); a.kit(0); a.give('k2', 0); a.give('k5', 0); a.util.give('syr', 3); a.dbg.sel(0); } // 1 K2 30발 · 2 K5 13발 (예비 탄창 무한 — 어댑터 inf) · 3 주먹 · 4 주사기 (무한) · 처음 손에는 K2
    const F = PP().fp; Object.assign(F, FP, { on: 1, reload: 0 });
    G.sfx.loop('siren', 0); G.sfx.loop('engine', 0); G.sfx.music('calm'); // 고선옥 헬기 엔진 소리도 끔 (떠나는 중에 다시 하면 남지 않게)
    if (S.phase === 'radio') radioStart(1);
    obj(); T0 = G.time; ui.h.style.display = 'block'; ui.x.style.display = touchOn() ? 'none' : 'block';
  }
  B.retry = cp => { if (!B.on) return; if (cp) S.cp = cp; NQ.length = 0; begin(S.cp || freshCP()); }; // 멀티플레이: 손님은 방장의 체크포인트를 받음
  B.cp = () => S.cp;
  B.stop = () => {
    if (!B.on) return; B.on = false;
    if (NT) { TN().av.off(); TN().up(); } NT = null; NQ.length = 0;
    const a = AR(); a && a.bound && a.unbind();
    clearPeople(); dartsOff(); const F = PP().fp; F.on = 0; delete F.hg; delete F.pm; delete F.vr; F.gun = 0;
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
    else if (S.phase === 'radio') O.obj(OBJ[2]), sub(`호출 ${S.radio.filter(x => x === 2).length}/${UNITS.length}`);
  }
  const sub = t => G.tkw && G.tkw.sub ? G.tkw.sub(t) : 0;
  const note = (t, d) => O.note && O.note(t, d);
  const EM = (k, i) => { const R = G.tkwEmb && G.tkwEmb.radio; R && R[k](i); }; // 부대 마크 알림 (mod_tkwemb: reset · call · ok · off — 없으면 그대로)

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
  const chest = (q = me) => [q.p[0], q.p[1] + 1.25 - .5 * q.cr, q.p[2]], head = (q = me) => [q.p[0], q.p[1] + 1.6 - .62 * q.cr, q.p[2]]; // q: 그 사람 (혼자 = 김민수)
  function seeP(e, q) { // 0 = 못 봄 · 0..1 = 얼마나 잘 보이나 (q = {p, cr, run})
    const M = MP(), P = e.P, eye = [P.p[0], P.p[1] + 1.6, P.p[2]], c = chest(q), dx = c[0] - eye[0], dz = c[2] - eye[2], d = hypot(dx, c[1] - eye[1], dz);
    const lit = M.light(q.p), spot = M.inSpot(q.p), tw = e.tw >= 0;
    let rg = (tw ? 34 : 24) * EZ.see * cl(.25 + lit * .55, .3, 1.5) * (q.cr > .5 ? .62 : 1) * (q.run ? 1.15 : 1) * (S.alarm ? 1.5 : 1) * (e.st === 'alert' || e.st === 'hunt' ? 1.4 : 1);
    if (spot) rg = max(rg, EZ.spot[tw ? 0 : 1]);
    if (M.zone(q.p) !== M.zone(P.p) && d > 6) rg *= .5; // 다른 방 · 안팎: 창 너머로만
    if (d > rg) return 0;
    const fy = tw ? M.spots[e.tw].yaw : e.look, ang = abs(wrap(atan2(dx, dz) - fy)), half = tw ? (spot ? PI : .55) : (e.st === 'hunt' ? EZ.fovH : EZ.fov);
    if (ang > half) return 0; // 등 뒤는 못 봄 (달리는 발소리는 따로 들음)
    if (!M.see(eye, head(q)) && !M.see(eye, c)) return 0;
    return cl(1 - d / rg, .05, 1);
  }
  function PL() { // 방장 (함께): 북한군이 보고 쏘는 사람들 [나, ...구간 안의 친구] — 친구 자리는 보간한 것 (판정은 raw)
    if (PLf === G.frame && PLc) return PLc; PLf = G.frame;
    const L = [{ pid: NT.pid | 0, p: me.p, raw: me.p, cr: me.cr, run: me.run, mv: me.mv, dead: !!S.dead, away: false, inv: TN().invOn, yaw: me.yaw, me: 1 }];
    for (const m of TN().mates()) if (m.inSeg) L.push({ pid: m.pid, p: m.p, raw: m.raw, cr: m.f & 128 ? 1 : 0, run: m.f & 16 ? 1 : 0, mv: m.mv, dead: m.down, away: m.away, inv: m.inv, yaw: m.yaw, shots: m.shots });
    return PLc = L;
  }
  function vis(e) { // 방장: 사람마다 시야 → e.sv (본 사람 비트) · e.vis (가장 잘 보이는 값) · e.tg (표적 — 계속 보이면 바꾸지 않음)
    let sv = 0, bv = 0, bp = -1, cv = 0;
    for (const q of PL()) { if (q.dead || q.away || q.inv) continue; const b = 1 << q.pid, v = e.fc & b ? 0 : e.fs & b ? .8 : seeP(e, q); if (v > 0) { sv |= b; if (v > bv) { bv = v; bp = q.pid; } if (q.pid === e.tg) cv = v; } } // fs · fc: 시험용 강제 (보임 · 안 보임)
    e.sv = sv; e.vis = bv; if (!(cv > 0) && bp >= 0) e.tg = bp;
  }
  const tgP = e => { const L = PL(); return L.find(q => q.pid === (e.tg | 0)) || L[0]; };
  function alarmFx(on, why) { // 경보 소리 · 음악 · 알림 (손님은 사진의 경보가 바뀔 때 이것만)
    if (on) { G.sfx.loop('siren', 1, { gain: .22 }); G.sfx.music('combat'); note(why === 'shot' ? '총소리 — 경보 발령!' : '발각 — 경보 발령!', 2.4); }
    else { G.sfx.loop('siren', 0, { fade: .8 }); G.sfx.music('calm', 2); note('경보 해제', 2); }
  }
  function alarm(why, p) {
    if (!S.alarm) { S.alarm = 1; S.aw = why === 'shot' ? 2 : 1; MP().alarm = 1; alarmFx(1, why); }
    S.at = 0; S.lkp = (p || me.p).slice();
    for (const e of E) if (alive(e) && e.st !== 'hunt') { e.st = 'hunt'; e.path = null; e.sus = 1; } // 감시탑 보초도 'hunt' (제자리 · 보이면 사격) → 'alert' 에 남아 경보를 끝없이 다시 울리지 않음
  }
  const alive = e => !e.P.dead && e.st !== 'dead' && e.st !== 'ko';
  function calm() { S.alarm = 0; MP().alarm = 0; alarmFx(0); for (const e of E) if (alive(e)) { e.st = e.mode === 'route' || e.mode === 'pp' ? 'patrol' : 'post'; e.path = null; e.sus = .3; } }

  /* ── 사격 (북한군 → 김민수) ── */
  function shoot(e, dt, q = me) { // q: 표적 (혼자 = 김민수 · 함께 = e.tg 사람)
    const P = e.P; P.aim = chest(q); P.pose = 'aim'; e.fireT -= dt;
    if (e.fireT > 0) return;
    if (e.burst <= 0) { e.burst = e.tw >= 0 ? 2 : EZ.burst[0] + (R() * EZ.burst[1] | 0); }
    e.burst--; e.fireT = e.burst > 0 ? .11 : EZ.rest[0] + R() * EZ.rest[1]; P.pose = 'fire'; e.fired = 1;
    const m = PP().muzzle(P), mp = [m[0], m[1], m[2]], c = chest(q), d = hypot(c[0] - mp[0], c[1] - mp[1], c[2] - mp[2]);
    const pk = EZ.aim * cl(.55 - d / 70, .06, .5) * (q.cr > .5 ? .7 : 1) * (q.mv > 3 ? .65 : 1) * (MP().light(q.p) > .6 ? 1.15 : .8) * (e.tw >= 0 ? .6 : 1);
    G.sfx.play(P.gun === 'pistol' ? 'pistol' : 'akm', { pos: mp, gain: .8 });
    G.fx && G.fx.burst('muzzle', mp, { dir: [m[3], m[4], m[5]], size: .35 });
    G.addLight(mp, [1, .7, .35], 6, 9, .06);
    const hit = R() < pk;
    if (G.fx && G.fx.tracer && R() < .5) { const aim = hit ? c : [c[0] + (R() - .5) * 2, c[1] + (R() - .3), c[2] + (R() - .5) * 2], v = V3.norm(V3.sub(aim, mp)); G.fx.tracer(mp, v, 700); }
    if (hit) { const dm = EZ.dm[0] + R() * EZ.dm[1]; if (!NT || q.me) hurt(dm); else if (!q.inv && !q.away) TN().to(q.pid, 'tdm', { dm, k: 'g' }); } // 친구가 맞음 → 그 손님에게 피해 (손님이 자기 체력을 깎음)
  }
  function hurt(dm) {
    if (S.dead || S.phase === 'done' || G.params.has('god') || NT && TN().invOn) return; // 세 부대 호출을 마친 뒤(다음 구간으로 넘어가는 중)에는 맞지 않음 · 함께: 무적 3초
    S.hp = max(0, S.hp - dm); S.hurtT = S.t; S.flash = 1; G.sfx.play('hit', { gain: .55 });
    if (S.hp <= 0) die();
  }
  function die() {
    S.dead = S.t || 1e-3; G.sfx.play('hit', { gain: 1, rate: .5 }); // 쓰러진 시각 (0 이면 '안 쓰러짐' 이 되므로)
    try { document.pointerLockElement && document.exitPointerLock(); } catch (e) { }
    if (NT) TN().down(10, 'base', reviveMe); // 함께: 실패 카드 대신 10초 뒤 친구 곁에서 다시 (모두 쓰러지면 방장이 실패)
  } // 1.7초 뒤 실패 카드는 update 가 게임 시계로 (일시정지 동안 기다림)
  function nearMate() { // 살아 있고 자리에 있는 친구의 1.6 m 뒤 (막혔으면 친구 자리) → me.p · 없으면 false
    const L = TN().mates().filter(m => m.inSeg && !m.down && !m.away), M = MP(); if (!L.length) return false;
    const m = L[0], q = [m.p[0] - sin(m.yaw) * 1.6, me.p[1], m.p[2] - cos(m.yaw) * 1.6], c = q.slice(); M.collide(c, .3);
    me.p = hypot(c[0] - q[0], c[2] - q[2]) < .05 && M.see([m.p[0], 1, m.p[2]], [q[0], 1, q[2]]) ? q : [m.p[0], me.p[1], m.p[2]]; me.yaw = m.yaw; return true;
  }
  function slotP(cp, k) { // 체크포인트 둘레 내 자리 (막혔으면 다음 자리 · 다 막히면 체크포인트)
    const y = cp.yaw, M = MP();
    for (let j = 0; j < 4; j++) { const [r, f] = SLOT[(k + j) % 4], q = [cp.p[0] + sin(y) * f - cos(y) * r, cp.p[1], cp.p[2] + cos(y) * f + sin(y) * r], c = q.slice(); M.collide(c, .3); if (hypot(c[0] - q[0], c[2] - q[2]) < .05 && M.see([cp.p[0], 1, cp.p[2]], [q[0], 1, q[2]])) return q; }
    return cp.p.slice();
  }
  function reviveMe() { // 10초 뒤: 친구 곁 · 체력 100 · 무적 3초
    if (!B.on || !NT) return; nearMate();
    me.j = {}; Object.assign(S, { hp: 100, dead: 0, fk: 0, hurtT: -9, flash: 0 }); TN().inv(3);
  }

  /* ── 피해 · 처치 (G.arms 어댑터) ── */
  const findE = P => E.find(e => e.P === P);
  function onHit(P, part, dmg) {
    if (P === SEON || ESC.includes(P)) return 0; // 고선옥 · 호위는 이 구간에서 해칠 수 없음
    const e = findE(P); if (!e || !alive(e)) return 0;
    const a = AR(), fist = !!a && (a.cur === 'fist' || !a.cur);
    if (NG()) { TN().send('bh', { i: E.indexOf(e), part: String(part).slice(0, 8), dm: +dmg, f: fist ? 1 : 0 }); return 0; } // 손님: 방장이 판정
    return hitE(e, part, dmg, fist, NT ? NT.pid | 0 : 0, me.p);
  }
  function hitE(e, part, dmg, fist, by, from) { // 맞음 (방장 · 혼자): 눈치 못 챈 적 + 주먹 = 기절 · 머리(총) = 즉사 · by 쏜 사람 · from 그 자리
    const P = e.P, unseen = NT ? !(e.sv & 1 << by) : e.vis === 0;
    if (fist && unseen && e.st !== 'hunt') { ko(e, 'ko', by); return 2; } // 눈치 못 챈 적: 주먹 한 방에 기절
    e.hp -= part === 'head' && !fist ? 999 : dmg;
    if (e.hp <= 0) { ko(e, 'dead', by); return 2; }
    P.pose = 'hit'; e.sus = 1; if (e.st !== 'hunt') e.st = 'alert'; e.alT = 0; S.lkp = from.slice(); if (NT) { e.lk = from.slice(); e.tg = by; } return 1;
  }
  function onSyr(P) { // 찌르기 (1.8 m): 살아 있는 북한군이면 누구나 (알아챈 적도 — 주인 요청: 강하게) · 조용히 처치
    if (P === SEON || ESC.includes(P)) { note('지금은 처치할 수 없다', 1.8); return 0; }
    const e = findE(P); if (!e || !alive(e)) return 0;
    if (NG()) { if (hypot(e.P.p[0] - me.p[0], e.P.p[2] - me.p[2]) > 2.4) return 0; TN().send('bs', { i: E.indexOf(e) }); return 1; } // 손님: 방장에게 요청 (거절해도 돌려줄 것 없음 — 무한)
    ko(e, 'dead', NT ? NT.pid | 0 : 0, 'syr'); return 1;
  }

  /* ── 던지는 주사기: mod_arms 가 찌를 적이 없을 때 syrThrow(손, 방향, 눈) → 다트 (혼자 · 방장 = 판정 · 손님 = 모습만 + 방장에게 bj) ── */
  const r2 = p => p.map(v => Math.round(v * 100) / 100);
  function throwSyr(hp, f) {
    if (!B.live() || S.phase === 'radio' || G.tkw && G.tkw.busy || NT && TN().away) return 0;
    const eye = G.cam.pos, d = V3.norm([f[0], f[1] + .025, f[2]]), v = V3.mul(d, DV); let p = hp.slice(); // 손에서 (눈 → 손 사이가 벽이면 눈 앞)
    const dv = V3.sub(p, eye), L = hypot(...dv); if (L > .01) { const t = MP().solid(eye, V3.mul(dv, 1 / L), L); if (t < L) p = V3.add(eye, V3.mul(dv, max(0, t - .08) / L)); }
    const me0 = NT ? NT.pid | 0 : 0;
    if (NG()) { dartAdd(p, v, me0, 0); TN().send('bj', { p: r2(p), v: r2(v) }); return 1; }
    dartAdd(p, v, me0, 1); if (NH()) TN().bcast('bd', { pid: me0, p: r2(p), v: r2(v) });
    return 1;
  }
  function dartAdd(p, v, by, own) {
    const q = { p: p.slice(), v: v.slice(), d: 0, by, own, rest: 0, t: 0, lt: 0, prop: { id: 'syr', M: M4.fromDir(p, V3.norm(v), 0, 1.8), vis: !!(G.gunModels && G.gunModels.syr), spin: 0, loaded: 1, _tkd: 1 } };
    PP().props && PP().props.push(q.prop); DA.push(q); if (DA.length > 24) dartOff(DA.find(x => x.rest) || DA[0]);
    G.sfx.play('swap', { pos: p, gain: .35, rate: 1.7 }); return q;
  }
  function dartOff(q) { const L = PP().props, i = L ? L.indexOf(q.prop) : -1; i >= 0 && L.splice(i, 1); const j = DA.indexOf(q); j >= 0 && DA.splice(j, 1); }
  function dartsOff() { for (const q of DA.slice()) dartOff(q); DA.length = 0; }
  function dartHit(o, d, L) { // 이번 걸음 (o → o + d·L) 에 처음 닿는 사람: 북한군 · 고선옥 · 호위 (서 있는 몸 = 세운 원기둥 r .32 · 발 +.1 ~ 머리 +1.85) — 친구 모습은 지나감
    let best = null, bt = L + 1e-6;
    const test = (P, e) => {
      if (!P || P.dead || P.vis === false) return; const cx = P.p[0], cz = P.p[2], ox = o[0] - cx, oz = o[2] - cz, a = d[0] * d[0] + d[2] * d[2], b = 2 * (ox * d[0] + oz * d[2]), c = ox * ox + oz * oz - .32 * .32;
      let t1, t2; if (a < 1e-9) { if (c > 0) return; t1 = 0; t2 = L; } else { const D = b * b - 4 * a * c; if (D < 0) return; const s = sqrt(D); t1 = (-b - s) / (2 * a); t2 = (-b + s) / (2 * a); }
      t1 = max(t1, 0); t2 = min(t2, L); if (t1 > t2 || t1 >= bt) return;
      const y0 = P.p[1] + .1, y1 = P.p[1] + 1.85, ya = o[1] + d[1] * t1, yb = o[1] + d[1] * t2; let th = -1;
      if (ya >= y0 && ya <= y1) th = t1; else if (abs(d[1]) > 1e-6) { const tc = ((ya < y0 ? y0 : y1) - o[1]) / d[1]; if (tc >= t1 && tc <= t2 && (yb - ya) * (ya < y0 ? 1 : -1) > 0) th = tc; }
      if (th >= 0 && th < bt) { bt = th; best = { P, e, t: th }; }
    };
    for (const e of E) if (alive(e)) test(e.P, e);
    for (const P of [SEON, ...ESC]) test(P, null);
    return best;
  }
  function darts(dt) { // 매 프레임: 날기 · 벽 · 땅 · 사람 (판정은 own 만 — 혼자 · 방장)
    const M = MP();
    for (const q of DA.slice()) {
      q.t += dt;
      if (q.rest) { if (q.t > DL) dartOff(q); continue; }
      const ns = min(8, Math.ceil(dt / .015)), h = dt / ns;
      for (let n = 0; n < ns && !q.rest && DA.includes(q); n++) {
        const far = q.d > DR; q.v[1] -= (far ? 12 : DG) * h; if (far) { q.v[0] *= 1 - 1.5 * h; q.v[2] *= 1 - 1.5 * h; } // 사정 밖: 힘이 빠져 떨어짐 (맞아도 처치 못 함)
        const sp = hypot(...q.v), L = sp * h; if (L < 1e-6) continue; const d = V3.mul(q.v, 1 / sp), t = M.solid(q.p, d, L), hit = dartHit(q.p, d, min(t, L));
        if (hit) { // 사람에 맞음: 북한군 = 조용히 처치 (사정 안 · 판정하는 쪽만) · 고선옥 · 호위 = 튕겨 떨어짐
          const hp = V3.add(q.p, V3.mul(d, hit.t));
          if (hit.e && !far) {
            if (q.own || q.by !== (NT ? NT.pid | 0 : 0)) G.sfx.play('hit', { pos: hp, gain: .25, rate: 1.5 }); dartOff(q); // 손님이 던진 내 다트는 모습만 — 맞은 소리는 방장의 bk 가 확인해 줌 (거절 · 빗나감에 거짓 소리 없음)
            if (q.own && alive(hit.e)) { ko(hit.e, 'dead', q.by, 'syrt'); lg(`dk:${E.indexOf(hit.e)}:${q.by}`); if (q.by === (NT ? NT.pid | 0 : 0)) note('조용히 처치', 1.6); }
          } else { q.p = [hp[0], M.ground(hp[0], hp[2]) + .02, hp[2]]; q.rest = 1; q.t = 0; G.sfx.play('click', { pos: hp, gain: .3, rate: 1.4 }); } // 사정 밖 · 고선옥 · 호위: 맞고 발밑에 떨어짐
          break;
        }
        if (t < L) { q.p = V3.add(q.p, V3.mul(d, max(0, t - .03))); q.rest = 1; q.t = 0; G.sfx.play('click', { pos: q.p, gain: .35, rate: 1.6 }); break; } // 벽 · 땅에 박힘
        q.p = V3.add(q.p, V3.mul(d, L)); q.d += L;
        const gy = M.ground(q.p[0], q.p[2]); if (q.p[1] < gy + .02) { q.p[1] = gy + .02; q.rest = 1; q.t = 0; break; }
        if (q.t > 4) { dartOff(q); break; }
      }
      if (!DA.includes(q)) continue;
      if (!q.rest) { q.prop.M = M4.fromDir(q.p, V3.norm(q.v), q.t * 9, 1.8); if ((q.lt -= dt) <= 0) { q.lt = .05; G.addLight(q.p, [.7, .9, 1], .35, 1.6, .06); } } // 밤이라 작은 빛 (날아가는 동안)
    }
  }
  function ko(e, how, by, k) { e.st = how; e.P.dead = true; e.P.pose = 'dead'; e.P.aim = null; S.kills++; if (e.tw >= 0) MP().spots[e.tw].on = 0; if (NH()) TN().bcast('bk', { i: E.indexOf(e), how: k || how, by: by | 0 }); }

  function adapter() {
    return {
      story: 0, hits: 'enemy', hud: 'lite',
      eye: () => G.cam.pos.slice(), fwd: () => V3.norm(V3.sub(G.cam.target, G.cam.pos)),
      solid: (o, d, m) => MP().solid(o, d, m), ground: (x, z) => MP().ground(x, z), collide: (p, r) => MP().collide(p, r),
      me: () => ({ p: me.p, yaw: me.yaw, pit: me.pit, mv: me.mv, cr: me.cr, run: me.run, air: me.j.y > 0 ? 1 : 0 }),
      recoil: (dp, dy) => { me.pit = cl(me.pit + dp, -1.35, 1.35); me.yaw += dy; },
      onHit, onSyr, syrThrow: throwSyr, onBlast: () => 0, hurtSelf: () => { },
      inf: id => id === 'k2' || id === 'k5' || id === 'syr', // 예비 탄창 · 주사기 무한 (mod_arms 선택 갈고리 — HUD ∞)
      allow: () => B.live() && S.phase !== 'radio' && !G.paused && !(NT && TN().away) ? ON : OFF,
      busyE: () => !!near, people: () => [],
    };
  }

  /* ── 플레이어 ── */
  function player(dt) {
    const K = G.keys, a = AR(), V = a ? a.view : { sens: 1, fovK: 1, kick: 0, mv: 1, ads: 0 }, live = B.live() && !G.tkw.busy && !(NT && TN().away); // 함께: 자리 비움이면 조작 없음
    const f = live ? (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) : 0, s = live ? (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) : 0, crk = live && (K.KeyC || K.ControlLeft);
    const ms = .0022 * (V.sens || 1); if (live) { me.yaw -= mouse.dx * ms; me.pit = cl(me.pit - mouse.dy * ms, -1.35, 1.35); }
    me.sw = [cl(me.sw[0] * .85 - mouse.dx * .0015, -.12, .12), cl(me.sw[1] * .85 + mouse.dy * .0015, -.12, .12)]; mouse.dx = mouse.dy = 0;
    const cp = !!crk && !me.ck0; me.ck0 = !!crk; if (!crk) me.slk = 0; me.slc = max(0, (me.slc || 0) - dt); // G1 슬라이딩: C · Ctrl 새로 누름
    const fx = sin(me.yaw), fz = cos(me.yaw), mx = fx * f - fz * s, mz = fz * f + fx * s, ml = hypot(mx, mz), ox = me.p[0], oz = me.p[2], air = me.j.y > 0 || !!me.j.v;
    if (cp && me.run && !me.sl && me.slc <= 0 && !air && !S.dead && !V.nosprint && !(V.scope && a && a.inp.ads) && ml > 0) { me.sl = 1e-6; me.slD = [mx / ml, mz / ml]; me.slV = 5.4 * SL.k * (V.mv || 1); me.slT = slT(me.slV, 3 * .55 * (V.mv || 1)); me.slB = 0; G.sfx && G.sfx.play('splash', { gain: .35, rate: .5 }); } // 달리다가 C → 슬라이딩
    me.cr += ((crk && !me.slk || me.sl ? 1 : 0) - me.cr) * min(1, dt * 10);
    const run = live && (K.ShiftLeft || K.ShiftRight) && f > 0 && !(a && a.inp.ads) && me.cr < .3 && !me.sl;
    const spd = (run ? 5.4 : 3 * (1 - me.cr * .45) * (1 - (V.ads || 0) * .35)) * (V.mv || 1), vc = 3 * .55 * (V.mv || 1), slv = () => slS(me.sl, me.slT, me.slV, vc);
    if (me.sj && !air) me.sj = null;
    if (me.sl) { // 슬라이딩 SL.d m (G3): 달리기 × SL.k → 앉아 걷기 속도로 · 방향은 시작할 때 그대로 · 벽에 막히면 멈춤 (충돌 · 땅 높이는 원래 코드)
      const T = me.slT, t1 = min(T, me.sl + dt), v = dt > 0 ? (slX(t1, T, me.slV, vc) - slX(me.sl, T, me.slV, vc)) / dt : 0, dx = me.slD[0] * v * dt, dz = me.slD[1] * v * dt; me.p[0] += dx; me.p[2] += dz; MP().collide(me.p, .3);
      me.slB = hypot(me.p[0] - ox, me.p[2] - oz) < hypot(dx, dz) * .3 ? me.slB + 1 : 0; me.sl += dt;
      if (me.sl >= me.slT || me.slB > 1 || !live || S.dead) { me.sl = 0; me.slc = SL.cd; }
    } else if (me.sj) { me.p[0] += me.sj[0] * dt; me.p[2] += me.sj[1] * dt; MP().collide(me.p, .3); } // 슬라이드 점프: 공중에서는 그 속도 그대로
    else if (ml > 0) { me.p[0] += mx / ml * spd * dt; me.p[2] += mz / ml * spd * dt; MP().collide(me.p, .3); }
    me.mv = hypot(me.p[0] - ox, me.p[2] - oz) / max(dt, 1e-4); me.run = run ? 1 : 0;
    const jy = PP().hop(me.j, dt, live && (!crk && me.cr < .3 || me.sl > 0), () => 1.2, () => { me.lt = S.t; });
    if (me.sl && !air && me.j.y > 0) { const v = min(5.4 * SL.j * (V.mv || 1), slv()); me.sj = [me.slD[0] * v, me.slD[1] * v]; me.sl = 0; me.slc = SL.cd; me.slk = 1; } // 슬라이딩 중 점프: 속도를 이어 감 (상한) · C 를 뗄 때까지 일어섬
    me.bob += me.mv * dt * (run ? 1.5 : 1.9); me.bobA += ((me.mv > .3 && !me.sl ? min(1, me.mv / 4) : 0) - me.bobA) * min(1, dt * 8);
    me.slR += ((me.sl ? SL.roll : 0) - me.slR) * min(1, dt * 8); const rl = me.slR + (V.roll || 0); // 슬라이딩 카메라 롤 · 반동 화면 롤 (mod_arms view.roll)
    // 카메라
    const dk = S.dead ? min(1, (S.t - S.dead) / 1.1) : 0, eh = 1.62 - .62 * me.cr - 1.1 * dk * dk + jy, b = me.bobA * (1 - (V.ads || 0) * .8);
    const eye = [me.p[0] + cos(me.yaw) * sin(me.bob) * .025 * b, me.p[1] + eh + abs(cos(me.bob)) * .04 * b, me.p[2] - sin(me.yaw) * sin(me.bob) * .025 * b];
    const d = fwd(me.yaw + dk * .5, (me.pit + (V.kick || 0)) * (1 - dk) + dk * .25);
    if (V.push) for (let i = 0; i < 3; i++) eye[i] -= d[i] * V.push; // RPG 후폭풍 (TKW 에는 없음 — 같은 코드)
    const c = G.cam; c.pos = eye; c.target = V3.add(eye, d); c.up = dk || rl ? V3.norm([cos(me.yaw) * (dk * .9 + rl), 1, -sin(me.yaw) * (dk * .9 + rl)]) : [0, 1, 0]; c.near = .08; c.fov = (1.13 + (run ? .06 : 0)) * (V.fovK || 1);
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
      if (it.got || it.pend != null && S.t - it.pend < 1.5) continue; const v = V3.sub(it.p, e), L = V3.len(v), h = hypot(it.p[0] - me.p[0], it.p[2] - me.p[2]); // pend: 손님이 요청한 정보 (방장 답을 기다림)
      if (L > 2.4 || h > 2.1) continue; const k = V3.dot(v, d) / L, sc = k + (2.4 - L) * .2;
      if ((k > .55 || h < 1.1) && sc > bs) { bs = sc; best = it; }
    }
    near = best;
    if (near) { const t = `${touchOn() ? '' : '[E] '}${near.name} 가져오기`; if (ui.p._t !== t) { ui.p._t = t; ui.p.textContent = t; } ui.p.style.display = 'block'; } else ui.p.style.display = 'none';
    if (near && tap('KeyE') && !(NT && TN().away)) grab(near);
  }
  function grab(it) { if (!NG()) return take(it); TN().send('bt', { k: it.k }); it.pend = S.t; near = null; ui.p.style.display = 'none'; } // 손님: 방장에게 요청 → bi 가 모두에게
  function take(it, by, at) { // by · at: 가져간 손님 (방장 · 함께) — 체크포인트는 그 자리
    it.got = true; MP().items_on[it.k] = 0; S.intel.push(it.k); G.sfx.play('pick', { gain: .9 });
    if (NH()) TN().bcast('bi', { k: it.k, by: by == null ? NT.pid | 0 : by });
    note(`중요정보 획득 · ${it.name} (${S.intel.length}/5)`, 2.4); near = null; ui.p.style.display = 'none';
    if (S.sgo === 'office') S.sgoT = S.t; // 첫 정보를 가지면 고선옥이 곧 움직임
    if (S.intel.length >= 5) { S.phase = 'escape'; note('중요정보 5개를 모두 가졌다', 2.4); }
    save(at); obj();
  }
  function save(at) { const q = at || me; S.cp = { p: q.p.slice(), yaw: q.yaw, intel: S.intel.slice(), phase: S.phase, sgo: S.sgo === 'office' ? 'office' : 'gone' }; } // at: 다른 사람 자리 (함께 · 방장이 쓰러져 있을 때)
  function escape() {
    if (S.phase !== 'escape') return;
    const X = MP().EXTRACT, d = hypot(me.p[0] - X[0], me.p[2] - X[2]);
    if (NT) { // 함께: 구간 안 · 서 있는 · 자리에 있는 모두가 6 m 안에 모여야 함 (손님은 방장 사진의 수를 보여 줌)
      let fq = null; if (NH()) { let k = 0, n = 0; for (const q of PL()) { if (q.dead || q.away) continue; n++; if (hypot(q.raw[0] - X[0], q.raw[2] - X[2]) < 6) { k++; fq = fq || q; } } S.xk = k; S.xn = n; }
      sub(`탈출 지점까지 ${Math.round(d)} m · ${S.xk}/${S.xn}명`);
      if (S.xk >= 1 && S.xk < S.xn && S.t - S.gnT > 8) { S.gnT = S.t; note('모두 탈출 지점에 모여야 해요', 2.4); }
      if (NH() && S.xn >= 1 && S.xk === S.xn) { S.phase = 'radio'; radioStart(); save(fq && !fq.me ? { p: fq.raw, yaw: fq.yaw } : null); }
      return;
    }
    sub(`탈출 지점까지 ${Math.round(d)} m`);
    if (d < 4.5 && !S.dead) { S.phase = 'radio'; radioStart(); save(); }
  }
  function radioStart(again) {
    const a = AR(); a && a.bound && a.unbind();
    const F = PP().fp; Object.assign(F, { on: 1, gun: 'radio', aim: .55, kick: 0, scope: 0, hide: 0 });
    if (!again) note('무전기 지급', 2.4);
    ui.r.style.display = 'block'; ui.r.querySelectorAll('button').forEach((b, i) => { b.className = ''; b.querySelector('em').textContent = '호출'; });
    S.radio = RD0(); S.rc = -1; obj(); EM('reset');
  }
  function call(i, by) {
    if (!Number.isInteger(i) || i < 0 || i >= UNITS.length) return; // 없는 부대 번호 (4 · 5 단추 · 키는 없음)
    if (NG()) { if (S.phase === 'radio' && S.rc < 0 && !S.radio[i] && !S.dead && !TN().away) TN().send('bc', { i }); return; } // 손님: 방장에게 요청 (단추 모습은 사진대로)
    if (S.phase !== 'radio' || S.rc >= 0 || S.radio[i] || (by == null ? S.dead : 0)) return; // by: 요청한 손님 (쓰러지지 않았는지는 받을 때 봄)
    S.rc = i; S.rt = 0; S.radio[i] = 1; const b = ui.r.querySelectorAll('button')[i]; b.className = 'ing'; b.querySelector('em').textContent = '호출 중…'; EM('call', i);
    G.sfx.play('click', { gain: .9, rate: 1.4 }); G.sfx.play('lock', { gain: .4 });
  }
  function radio(dt) {
    if (S.phase !== 'radio') return;
    for (let i = 0; i < UNITS.length; i++) if (tap('Digit' + (i + 1)) || tap('Numpad' + (i + 1))) call(i); // 숫자 1~3 (4 · 5 는 아무 일 없음)
    if (NG()) { PP().fp.aim = .55 + (S.rc >= 0 ? .15 * sin(S.t * 6) : 0); return; } // 손님: 호출이 끝나는 것은 방장이 (사진)
    if (S.rc >= 0 && (S.rt += dt) > 1.4) {
      const i = S.rc, b = ui.r.querySelectorAll('button')[i]; S.radio[i] = 2; S.rc = -1; b.className = 'ok'; b.querySelector('em').textContent = '✓ 응답'; EM('ok', i);
      G.sfx.play('ping', { gain: .5 }); obj();
      if (S.radio.every(x => x === 2)) { S.phase = 'done'; S.dnT = S.t; note('모든 부대 호출 완료', 2.4); } // 2.2초 뒤 onDone 은 update 가 게임 시계로
    }
    PP().fp.aim = .55 + (S.rc >= 0 ? .15 * sin(S.t * 6) : 0);
  }

  /* ── 고선옥: 지휘소 → 헬기장 → 헬기로 떠남 ── */
  const SPATH = [[8, 21.4], [8, 19], [10, 16.6], [13.2, 16.6], [18, 18.5], [27, 23.2], [36.6, 25.6]], SOUT = 4; // SOUT: 건물 밖 첫 길 점 (집무실 문 · 동쪽 문은 가운데로)
  function seon(dt) {
    if (!SEON) return;
    const M = MP(), hq = NH() ? Math.min(...PL().map(q => hypot(q.raw[0] - 0, q.raw[2] - 20))) : hypot(me.p[0] - 0, me.p[2] - 20); // 함께: 누구든 지휘소에 다가가면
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
    e.ck -= dt; if (e.ck <= 0) { e.ck = .1; if (NT) vis(e); else e.vis = seeP(e, me); }
    if (S.dead && !NT) e.vis = 0;
    const v = e.vis, q = NT ? tgP(e) : me; // q: 표적 (혼자 = 김민수 · 함께 = 가장 잘 보이는 사람, 계속 보이면 그대로)
    // 의심
    if (v > 0) { e.sus = min(1.2, e.sus + dt * EZ.sus * (.32 + 2.1 * v) * (S.alarm ? 3 : 1) * (tw && M.inSpot(q.p) ? 2.2 : 1)); e.lk = q.p.slice(); if (S.alarm) { S.at = 0; S.lkp = q.p.slice(); } }
    else if (e.st !== 'hunt' && e.st !== 'alert') e.sus = max(0, e.sus - dt * EZ.cool);
    if (!S.alarm && e.st !== 'hunt') {
      if (e.sus >= 1 && e.st !== 'alert') { e.st = 'alert'; e.alT = 0; G.sfx.play('alert', { gain: .35 }); }
      else if (e.sus >= .35 && (e.st === 'patrol' || e.st === 'post')) { e.st = 'sus'; e.wait = 0; }
    }
    // 달리면 가까운 적이 소리를 들음
    if (!NT) { if (me.run && !S.dead && hypot(P.p[0] - me.p[0], P.p[2] - me.p[2]) < EZ.hear && (e.st === 'patrol' || e.st === 'post' || e.st === 'sus')) { e.sus = min(1.2, e.sus + dt * .5); e.lk = me.p.slice(); if (e.st !== 'sus') { e.st = 'sus'; e.wait = 0; } } }
    else for (const r of PL()) if (r.run && !r.dead && !r.away && !r.inv && hypot(P.p[0] - r.p[0], P.p[2] - r.p[2]) < EZ.hear && (e.st === 'patrol' || e.st === 'post' || e.st === 'sus')) { e.sus = min(1.2, e.sus + dt * .5); e.lk = r.p.slice(); if (e.st !== 'sus') { e.st = 'sus'; e.wait = 0; } break; } // 함께: 달리는 사람 모두
    // 쓰러진 동료 발견
    if ((e.st === 'patrol' || e.st === 'post') && (e.bck = (e.bck || 0) - dt) <= 0) {
      e.bck = .5;
      for (const o of E) if (!alive(o) && !o.found) { const dx = o.P.p[0] - P.p[0], dz = o.P.p[2] - P.p[2], d = hypot(dx, dz); if (d < EZ.body[M.light(o.P.p) > .5 ? 0 : 1] && abs(wrap(atan2(dx, dz) - e.look)) < 1 && M.see([P.p[0], P.p[1] + 1.6, P.p[2]], [o.P.p[0], .3, o.P.p[2]])) { o.found = 1; e.st = 'body'; e.body = o; e.path = null; G.sfx.play('alert', { gain: .3 }); break; } }
    }
    if (tw) { // 감시탑: 제자리 · 탐조등 쪽을 봄 · 경보 때 사격
      P.yaw = M.spots[e.tw].yaw; e.look = P.yaw;
      if (e.st === 'sus' && e.sus <= .05) e.st = 'post'; // 잠잠해지면 의심 풀기
      if (e.st === 'body') { e.st = 'alert'; e.alT = 0; } // 쓰러진 동료를 봄: 내려갈 수 없으니 그 자리에서 1.1초 뒤 경보 ('body' 에 남아 '!' 만 띄우지 않게)
      if (e.st === 'alert') { if ((e.alT += dt) > EZ.alT) alarm('seen', q.p); }
      if ((S.alarm || e.st === 'alert') && v > 0) shoot(e, dt, q); else { P.pose = 'stand'; P.aim = null; }
      P.look = v > 0 || e.st === 'sus' ? head(q) : null; return;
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
        e.wait += dt; const L = e.lk || q.p, dx = L[0] - P.p[0], dz = L[2] - P.p[2];
        P.yaw += wrap(atan2(dx, dz) - P.yaw) * min(1, dt * 3); e.look = P.yaw; P.look = [L[0], 1.2, L[2]];
        if (e.wait > 1.6 && e.wait < 6 && hypot(dx, dz) > 2.5) { goTo(e, [L[0], 0, L[2]], 1.2, dt); P.pose = 'walk'; } else P.pose = 'stand';
        if (e.sus <= .05 || e.wait > 9) { e.st = e.mode === 'post' ? 'post' : 'patrol'; e.path = null; e.sus = min(e.sus, .2); }
        break;
      }
      case 'alert': { // 발견: 겨누고 EZ.alT 초 뒤 경보 (그 전에 쓰러뜨리면 경보 없음)
        P.pose = 'aim'; P.aim = v > 0 ? chest(q) : null; P.look = head(q);
        const L = e.lk || q.p; P.yaw += wrap(atan2(L[0] - P.p[0], L[2] - P.p[2]) - P.yaw) * min(1, dt * 5); e.look = P.yaw;
        if ((e.alT += dt) > EZ.alT) alarm('seen', q.p);
        break;
      }
      case 'body': { // 동료에게 달려감 → 도착하면 경보
        P.pose = 'run'; const b = e.body.P.p;
        if (goTo(e, [b[0], 0, b[2]], 3.2, dt) || hypot(P.p[0] - b[0], P.p[2] - b[2]) < 1.4) { P.pose = 'stand'; alarm('body', q.p); }
        break;
      }
      case 'hunt': { // 경보: 보이면 쏨 · 아니면 마지막 본 곳으로
        if (v > 0) {
          const L = q.p; P.yaw += wrap(atan2(L[0] - P.p[0], L[2] - P.p[2]) - P.yaw) * min(1, dt * 6); e.look = P.yaw; P.look = head(q); e.path = null;
          if (hypot(L[0] - P.p[0], L[2] - P.p[2]) < 45) shoot(e, dt, q); else { goTo(e, [L[0], 0, L[2]], 3.6, dt); P.pose = 'run'; }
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
    if (S.alarm) { if (a.className !== 'al') a.className = 'al'; const t = `경보 발령 · ${Math.max(0, Math.ceil(EZ.calm - S.at))}초`; a._t !== t && (a._t = t, a.innerHTML = `${t}<small>숨어서 시야에서 벗어나라</small>`); }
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
      addEventListener('mousemove', e => { if (B.on && !G.paused && document.pointerLockElement === G.canvas) { mouse.dx += e.movementX; mouse.dy += e.movementY; } }); // 멈춘 동안 (멀티플레이 손님: 방장 멈춤 · 끊김 — 고정은 그대로) 모아 두지 않음 → 다시 움직일 때 시점이 튀지 않음
      wireNet();
    },
    update(dt) {
      try {
        if (!B.on) { if (wantA && !AMB.length && MP() && MP().stats) ambSpawn(); if (AMB.length && MP().on) ambStep(dt); return; }
        S.t += dt; const M = MP(); M.on = true; M.night();
        if (NG()) gApply(); // 손님: 받은 사진을 먼저 (북한군 · 경보 · 정보 · 무전)
        player(dt);
        if (!S.dead) { pickups(); escape(); radio(dt); } else { near = null; ui.p.style.display = 'none'; if (NH()) { escape(); radio(dt); } } // 방장은 쓰러져 있어도 탈출 · 무전 진행 (친구들)
        if (NG()) gStep(dt); // 손님: AI 없음 — 사진대로 움직이는 인형
        else {
          /* 탐조등: 경보 · 발견 시 김민수를 따라감 (그 탑 보초가 살아 있고 보일 때) */
          M.sweep(dt, i => { const e = E.find(q => q.tw === i); if (!(e && alive(e) && (S.alarm || e.st === 'alert' || e.sus > .6) && e.vis > 0)) return null; const q = NT ? tgP(e) : me; return [q.p[0], q.p[1] + .8, q.p[2]]; });
          for (const e of E) think(e, dt);
          seon(dt);
        }
        // 총소리 → 경보 (45 m 안에 살아 있는 북한군)
        const a = AR();
        if (a && a.bound) {
          const sh = a.D.shots; if (!NG() && sh > S.shots && E.some(e => alive(e) && hypot(e.P.p[0] - me.p[0], e.P.p[2] - me.p[2]) < 45)) alarm('shot'); if (NT && sh > S.shots) S.lsT = S.t; S.shots = sh;
          a.bot = false; if (!B.live() || G.tkw.busy || NT && TN().away) for (const q in a.inp) a.inp[q] = 0;
          a.step(dt);
        }
        if (NH()) for (const q of PL()) { if (q.me) continue; const o = S.msh[q.pid], ds = (q.shots - o) & 255; S.msh[q.pid] = q.shots; if (o != null && ds > 0 && ds < 64 && E.some(e => alive(e) && hypot(e.P.p[0] - q.raw[0], e.P.p[2] - q.raw[2]) < 45)) alarm('shot', q.raw); } // 친구의 총소리
        if (S.alarm && !NG()) { const seen = E.some(e => alive(e) && e.vis > 0); S.at = seen ? 0 : S.at + dt; if (S.at > EZ.calm) calm(); } // 경보 시간: 아무도 못 보면 EZ.calm 초 뒤 해제
        darts(dt); // 던진 주사기 (모두 · 판정은 혼자 · 방장)
        if (!S.dead && S.t - S.hurtT > EZ.regen[0] && S.hp < 100) S.hp = min(100, S.hp + EZ.regen[1] * dt); // 체력 회복 (EZ.regen[0] 초 동안 안 맞으면 초당 EZ.regen[1])
        hud();
        // 쓰러진 뒤 1.7초 → 실패 카드 · 호출 완료 2.2초 뒤 → 다음 구간 (게임 시계: 일시정지 메뉴가 열려 있으면 기다림 · 둘 중 하나만)
        if (!NT) {
          if (S.dead && !S.fk && S.t - S.dead > 1.7) { S.fk = 1; O.onFail ? O.onFail() : B.retry(); }
          else if (B.on && S.phase === 'done' && !S.dead && !S.dnk && S.t - S.dnT > 2.2) { S.dnk = 1; ui.r.style.display = 'none'; O.onDone && O.onDone(); }
        } else if (NH()) { // 함께 (방장): 모두 쓰러지면 (구간 안 · 자리에 있는 사람 중 서 있는 사람이 없으면) 1.7초 뒤 실패 · 호출 완료 2.2초 뒤 다음 구간
          const up = PL().some(q => q.me ? !S.dead : !q.dead && !q.away); S.fT = up ? 0 : S.fT + dt;
          if (S.fT > 1.7 && !S.fk && S.phase !== 'done') { S.fk = 1; O.onFail ? O.onFail() : B.retry(); }
          else if (B.on && S.phase === 'done' && !S.dnk && S.t - S.dnT > 2.2) { S.dnk = 1; ui.r.style.display = 'none'; O.onDone && O.onDone(); }
        }
      } catch (e) { G.err('[tkwbase] ' + (e.stack || e)); }
    },
  }, 'story');

  /* ── 멀티플레이 갈고리 (G.tkwNet 이 부름 · 사진 293 B) ── */
  const i16 = v => max(-32768, min(32767, Math.round(v))), yU8 = y => Math.round(((y % (PI * 2)) + PI * 2) % (PI * 2) / (PI * 2) * 255) & 255, u8y = b => b / 255 * PI * 2;
  const gunX = () => { if (S.phase === 'radio') return 3; const a = AR(), c = a && a.cur; return c === 'fist' ? 1 : c === 'syr' ? 2 : c === 'k2' ? 5 : c ? 0 : 4; };
  B.net = {
    live: () => B.on && !!NT, joinable: () => B.live(),
    self(r) { // 내 기록: f 1 쓰러짐 · 4 쏨 · 8 겨눔 · 16 달림 · 64 구간 안 · 128 앉음 / x = [체력, 손 (0 K5 권총 · 1 주먹 · 2 주사기 · 3 무전기 · 4 없음 · 5 K2 소총), 쏜 수, 뜀, 0, 0]
      const a = AR(), jy = me.j && me.j.y > 0 ? me.j.y : 0;
      r.p[0] = me.p[0]; r.p[1] = me.p[1] + jy; r.p[2] = me.p[2]; r.yaw = me.yaw; r.pit = me.pit;
      r.f = (S.dead ? 1 : 0) | (S.t - S.lsT < .25 ? 4 : 0) | (a && a.inp && a.inp.ads ? 8 : 0) | (me.run || me.sl ? 16 : 0) | 64 | (me.cr > .5 ? 128 : 0); // 슬라이딩 = 달림 16 + 앉음 128 (평소에는 함께 켜지지 않음 · 예전 친구는 앉음으로 봄)
      r.x[0] = Math.round(S.hp); r.x[1] = gunX(); r.x[2] = S.shots & 255; r.x[3] = jy > 0 ? 1 : 0; r.x[4] = r.x[5] = 0; r.sh = S.shots & 0xffff;
    },
    enc(v, o) { // 방장: 사진 (§5.5)
      const M = MP(); let mask = 0; M.items.forEach((it, i) => { if (it.got) mask |= 1 << i; }); let rd = 0; S.radio.forEach((x, i) => { rd |= (x & 3) << 2 * i; });
      v.setUint8(o, max(0, PH.indexOf(S.phase))); v.setUint8(o + 1, mask); v.setUint8(o + 2, S.alarm ? S.aw || 1 : 0); v.setUint8(o + 3, cl(Math.round(S.at), 0, 255)); v.setUint16(o + 4, rd, true);
      v.setUint8(o + 6, S.rc + 1); v.setUint8(o + 7, max(0, SG.indexOf(S.sgo))); v.setUint8(o + 8, S.kills & 255); v.setUint8(o + 9, S.xk | 0); v.setUint8(o + 10, S.xn | 0); o += 11;
      v.setUint8(o++, M.spots.length); for (const s of M.spots) { v.setInt16(o, i16(wrap(s.yaw) * 1e4), true); v.setInt16(o + 2, i16(s.pit * 1e4), true); v.setUint8(o + 4, s.on ? 1 : 0); o += 5; }
      const NP = SEON ? [SEON, ...ESC] : []; v.setUint8(o++, NP.length);
      for (const P of NP) { v.setInt16(o, i16(P.p[0] * 50), true); v.setInt16(o + 2, i16(P.p[1] * 50), true); v.setInt16(o + 4, i16(P.p[2] * 50), true); v.setUint8(o + 6, yU8(P.yaw)); v.setUint8(o + 7, max(0, PZ.indexOf(P.pose))); v.setUint8(o + 8, P.vis === false ? 0 : 1); o += 9; }
      const h = HE; v.setFloat32(o, h ? h.p[0] : 0, true); v.setFloat32(o + 4, h ? h.p[1] : 0, true); v.setFloat32(o + 8, h ? h.p[2] : 0, true); v.setFloat32(o + 12, h ? h.yaw : 0, true);
      v.setFloat32(o + 16, h ? (G.ruins ? G.ruins.S.rotor : 0) : -1, true); v.setFloat32(o + 20, h ? h.pitch : 0, true); o += 24; // 회전날개 -1 = 헬기 없음 · 남는 칸 = 기울기
      v.setUint8(o++, E.length);
      for (const e of E) {
        const P = e.P; v.setInt16(o, i16(P.p[0] * 50), true); v.setInt16(o + 2, i16(P.p[1] * 50), true); v.setInt16(o + 4, i16(P.p[2] * 50), true); v.setUint8(o + 6, yU8(P.yaw));
        v.setUint8(o + 7, max(0, PZ.indexOf(P.dead ? 'dead' : P.pose))); v.setUint8(o + 8, max(0, ST.indexOf(e.st))); v.setUint8(o + 9, cl(Math.round(e.sus * 200), 0, 255));
        v.setUint8(o + 10, (e.sv & 15) | (alive(e) && e.tg != null ? ((e.tg & 7) + 1) << 4 : 0)); v.setUint8(o + 11, e.fired ? 1 : 0); v.setUint8(o + 12, cl(Math.round(e.hp), 0, 255)); e.fired = 0; o += 13;
      }
      return o;
    },
    dec(v, o, end, hc) { // 손님: 사진을 풀어 줄에 넣음 (update 에서 씀)
      if (!B.on || !NT || end - o < 11) return;
      const q = { hc, ph: PH[v.getUint8(o)] || 'intel', mask: v.getUint8(o + 1), al: v.getUint8(o + 2), at: v.getUint8(o + 3), rd: v.getUint16(o + 4, true), rc: v.getUint8(o + 6) - 1, sg: SG[v.getUint8(o + 7)] || 'office', kills: v.getUint8(o + 8), xk: v.getUint8(o + 9), xn: v.getUint8(o + 10), sp: [], np: [], he: null, g: [] };
      o += 11; const ns = v.getUint8(o++); for (let i = 0; i < ns && o + 5 <= end; i++, o += 5) q.sp.push([v.getInt16(o, true) / 1e4, v.getInt16(o + 2, true) / 1e4, v.getUint8(o + 4)]);
      const nn = v.getUint8(o++); for (let i = 0; i < nn && o + 9 <= end; i++, o += 9) q.np.push([v.getInt16(o, true) / 50, v.getInt16(o + 2, true) / 50, v.getInt16(o + 4, true) / 50, u8y(v.getUint8(o + 6)), v.getUint8(o + 7), v.getUint8(o + 8)]);
      if (o + 24 <= end) { q.he = [v.getFloat32(o, true), v.getFloat32(o + 4, true), v.getFloat32(o + 8, true), v.getFloat32(o + 12, true), v.getFloat32(o + 16, true), v.getFloat32(o + 20, true)]; o += 24; }
      const ng = o < end ? v.getUint8(o++) : 0; for (let i = 0; i < ng && o + 13 <= end; i++, o += 13) q.g.push([v.getInt16(o, true) / 50, v.getInt16(o + 2, true) / 50, v.getInt16(o + 4, true) / 50, u8y(v.getUint8(o + 6)), v.getUint8(o + 7), v.getUint8(o + 8), v.getUint8(o + 9) / 200, v.getUint8(o + 10), v.getUint8(o + 11), v.getUint8(o + 12)]);
      NQ.push(q); if (NQ.length > 40) NQ.splice(0, NQ.length - 40);
    },
    ienc: (v, o) => o, idec() { },
    late(pid) { for (const e of E) { e.sv &= ~(1 << pid); if (e.tg === pid) e.tg = 0; } },
    gone(pid) { B.net.late(pid); if (S.msh) delete S.msh[pid]; },
    hurt(dm) { if (B.on && NT) hurt(+dm || 0); },
    fail() { },
  };
  function tgQ(pid) { // 손님: 사진 속 표적 사람 (나 · 친구) → {p, cr}
    if (NT && pid === (NT.pid | 0)) return me; const m = TN().mate(pid); return m ? { p: m.p, cr: m.f & 128 ? 1 : 0 } : null;
  }
  function gApply() { // 손님: 줄의 사진 → 보간 칸에 자리 · 마지막 사진의 상태 (바뀔 때 소리 · 알림)
    if (!NQ.length) return; const M = MP();
    for (const q of NQ) {
      q.g.forEach((g, i) => { const e = E[i]; e && e.ib && e.ib.push(q.hc, [g[0], g[1], g[2], g[3]]); });
      q.np.forEach((n, i) => { const P = i ? ESC[i - 1] : SEON; P && P._ib && P._ib.push(q.hc, [n[0], n[1], n[2], n[3]]); });
      q.sp.forEach((s, i) => NS.sp && NS.sp[i] && NS.sp[i].push(q.hc, [s[0], s[1]]));
      if (q.he && q.he[4] >= 0 && NS.he) NS.he.push(q.hc, [q.he[0], q.he[1], q.he[2], q.he[3], q.he[5]]);
    }
    const L = NQ[NQ.length - 1]; NQ.length = 0;
    /* 정보 */
    M.items.forEach((it, i) => { if (L.mask & 1 << i) gotK(it.k, 0); });
    /* 경보 */
    if (!!L.al !== !!S.alarm) { S.alarm = L.al ? 1 : 0; M.alarm = S.alarm; alarmFx(S.alarm, L.al === 2 ? 'shot' : 'seen'); }
    S.at = L.at; S.kills = L.kills; S.xk = L.xk; S.xn = L.xn;
    /* 단계 · 무전 */
    if (L.ph !== S.phase) {
      const was = S.phase; S.phase = L.ph;
      if (L.ph === 'radio' && was !== 'radio') radioStart();
      if (L.ph === 'done') note('모든 부대 호출 완료', 2.4);
      obj();
    }
    if (S.phase === 'radio' || S.phase === 'done') {
      const bs = ui.r.querySelectorAll('button'); let ch = 0;
      for (let i = 0; i < UNITS.length; i++) { const x = (L.rd >> 2 * i) & 3; if (x === S.radio[i]) continue; ch = 1; if (x === 1) G.sfx.play('click', { gain: .9, rate: 1.4 }); if (x === 2) G.sfx.play('ping', { gain: .5 }); S.radio[i] = x; const b = bs[i]; b.className = x === 2 ? 'ok' : x === 1 ? 'ing' : ''; b.querySelector('em').textContent = x === 2 ? '✓ 응답' : x === 1 ? '호출 중…' : '호출'; x && EM(x === 2 ? 'ok' : 'call', i); }
      S.rc = L.rc; ch && obj();
    }
    /* 고선옥 */
    if (L.sg !== S.sgo) {
      if (L.sg === 'lift' && S.sgo !== 'lift') { M.dyn.length = 0; note('고선옥이 헬기로 떠났다', 2.6); }
      if (L.sg === 'gone') { for (const P of [SEON, ...ESC]) P && PP().remove(P); SEON = null; ESC = []; heliGone(); G.sfx.loop('engine', 0, { fade: 1 }); }
      S.sgo = L.sg;
    }
    if (L.he && L.he[4] < 0 && HE) heliGone();
    NS.rot = L.he ? L.he[4] : -1;
    /* 북한군 상태 (자리는 gStep 에서 보간) */
    L.g.forEach((g, i) => {
      const e = E[i]; if (!e) return; const st = ST[g[5]] || 'post', dead = st === 'ko' || st === 'dead' || st === 'syr';
      e.st = st; e.pz = PZ[g[4]] || 'stand'; e.sus = g[6]; e.sv = g[7] & 15; e.tg = (g[7] >> 4) - 1; e.vis = e.sv ? 1 : 0; e.hp = g[9];
      if (dead && !e.P.dead) { e.P.dead = true; e.P.pose = 'dead'; e.P.aim = null; if (e.tw >= 0) M.spots[e.tw].on = 0; }
      if (g[8] & 1 && !dead) gFire(e);
    });
    L.np.forEach((n, i) => { const P = i ? ESC[i - 1] : SEON; if (P) { P.pose = PZ[n[4]] || 'stand'; P.vis = !!(n[5] & 1); } });
    L.sp.forEach((s, i) => { const sp = M.spots[i]; if (sp) sp.on = s[2] ? 1 : 0; });
  }
  function gFire(e) { // 손님: 북한군이 쏨 (사진의 깃발) → 총구 불꽃 · 소리 · 예광탄 (피해는 방장이 tdm 으로)
    const P = e.P; if (!P._ok) return; const m = PP().muzzle(P), mp = [m[0], m[1], m[2]], t = tgQ(e.tg);
    G.sfx.play(P.gun === 'pistol' ? 'pistol' : 'akm', { pos: mp, gain: .8 });
    G.fx && G.fx.burst('muzzle', mp, { dir: [m[3], m[4], m[5]], size: .35 }); G.addLight(mp, [1, .7, .35], 6, 9, .06);
    if (t && G.fx && G.fx.tracer && Math.random() < .5) { const c = chest(t), aim = [c[0] + (Math.random() - .5) * 2, c[1] + (Math.random() - .3), c[2] + (Math.random() - .5) * 2]; G.fx.tracer(mp, V3.norm(V3.sub(aim, mp)), 700); }
  }
  function gotK(k, by, nt) { // 손님: 정보 표시 (사진 = 조용히 · bi = 알림)
    const it = MP().items.find(q => q.k === k); if (!it) return;
    if (!it.got) { it.got = true; MP().items_on[k] = 0; if (!S.intel.includes(k)) S.intel.push(k); if (near === it) { near = null; ui.p.style.display = 'none'; } obj(); }
    if (nt && !NS.nt.has(k)) { NS.nt.add(k); G.sfx.play('pick', { gain: .9 }); note(`중요정보 획득 · ${it.name} (${S.intel.length}/5)`, 2.4); if (S.intel.length >= 5) note('중요정보 5개를 모두 가졌다', 2.4); }
  }
  function gStep(dt) { // 손님: 보간한 자리로 인형을 움직임 (방장 시계 - 100ms)
    const t = TN().rt(), o = new Float32Array(5), M = MP();
    for (const e of E) {
      const P = e.P; if (!e.ib || !e.ib.at(t, o)) continue;
      P.p[0] = o[0]; P.p[1] = o[1]; P.p[2] = o[2]; P.yaw = o[3]; e.look = P.yaw;
      if (P.dead) { P.pose = 'dead'; P.aim = P.look = null; continue; }
      P.pose = e.pz || 'stand'; const q = (P.pose === 'aim' || P.pose === 'fire') && e.tg >= 0 ? tgQ(e.tg) : null;
      P.aim = q ? chest(q) : null; P.look = q ? head(q) : null;
    }
    for (const P of [SEON, ...ESC]) if (P && P._ib && P._ib.at(t, o)) { P.p[0] = o[0]; P.p[1] = o[1]; P.p[2] = o[2]; P.yaw = o[3]; }
    if (NS.sp) NS.sp.forEach((b, i) => { const s = M.spots[i]; if (s && b.at(t, o)) { s.yaw = o[0]; s.pit = o[1]; } });
    M.sweep(0); // 탐조등 방향만 다시 (움직임은 사진)
    if (NS.rot >= 0) {
      if (!HE && G.ruins) { HE = { p: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, t: 0 }; G.ruins.ext = { heli: 1, pose: HE }; }
      if (HE && NS.he && NS.he.at(t, o)) { HE.p = [o[0], o[1], o[2]]; HE.yaw = o[3]; HE.pitch = o[4]; }
      if (G.ruins) { G.ruins.S.rotor = NS.rot; G.ruins.S.door = NS.rot > 0 || S.sgo === 'lift' ? 0 : 1; }
      if (NS.rot > 0 && HE) G.sfx.loop('engine', 1, { gain: cl(.4 - hypot(me.p[0] - HE.p[0], me.p[2] - HE.p[2], me.p[1] - HE.p[1]) / 320, .04, .4), rate: .6 + .5 * min(1, NS.rot) });
    }
  }
  function wireNet() { // 요청 · 알림 (방장: bh bs bj bt bc · 손님: bk bi bn bd) — 다른 판(ep) · 진행 중이 아니면 G.tkwNet.on 이 버림
    const N = G.tkwNet; if (!N || typeof N.on !== 'function') return;
    const ok = () => B.on && !!NT && N.seg === 'base', who = pid => { const m = N.mate(pid); return m && m.inSeg && !m.down ? m : null; }, d3 = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    N.on('bh', (m, pid) => {
      if (!ok() || !NH() || !N.rate(pid, 'hit')) return; const e = Number.isInteger(m.i) ? E[m.i] : null, q = who(pid), dm = +m.dm, f = !!m.f;
      if (!e || !alive(e) || !q || !(dm > 0 && dm <= 200) || typeof m.part !== 'string' || m.part.length > 8 || d3(e.P.p, q.raw) > (f ? 2.8 : 60)) { lg(`bh-no:${m.i}:${pid}`); return; }
      lg(`bh:${m.i}:${pid}:${hitE(e, m.part, dm, f, pid, q.raw)}`);
    });
    N.on('bs', (m, pid) => { // 손님 찌르기: 살아 있음 · 2.6 m 안이면 누구나 · 거절 → bn (손님 화면의 '조용히 처치' 를 바로잡음 — 주사기는 무한이라 돌려줄 것 없음)
      if (!ok() || !NH() || !N.rate(pid, 'act')) return; const e = Number.isInteger(m.i) ? E[m.i] : null, q = who(pid);
      if (!e || !q || !alive(e) || d3(e.P.p, q.raw) > 2.6) { lg(`bs-no:${m.i}:${pid}`); N.to(pid, 'bn', { k: 'syr' }); return; }
      ko(e, 'dead', pid, 'syr');
    });
    const P3 = x => Array.isArray(x) && x.length === 3 && x.every(v => Number.isFinite(v) && abs(v) < 1e4) ? x.slice() : null;
    N.on('bj', (m, pid) => { // 손님 던지기: 간격 · 손이 몸 가까이 · 몸에서 손까지 벽 없음 · 빠르기 → 방장이 판정할 다트 + 다른 손님에게 모습 (거절은 조용히)
      if (!ok() || !NH()) return; const q = who(pid), p = P3(m.p), v = P3(m.v), now = performance.now() / 1000, b = DJ[pid] || (DJ[pid] = { c: DJB, t: now });
      b.c = min(DJB, b.c + max(0, now - b.t) / DCD); b.t = now; // 양동이 채움 (게임 시계 S.t 가 아니라 실제 시간 — 한 프레임에 둘이 와도 됨)
      if (!q || q.away || !p || !v || S.phase === 'radio' || S.phase === 'done' || b.c < 1 || !N.rate(pid, 'act')) { lg(`bj-no:${pid}:st`); return; }
      const c = [q.raw[0], q.raw[1] + 1.2, q.raw[2]], sp = hypot(...v);
      if (d3(p, c) > 1.6 || sp < DV * .8 || sp > DV * 1.2) { lg(`bj-no:${pid}:p`); return; }
      if (!MP().see(c, p)) { lg(`bj-no:${pid}:w`); return; }
      b.c -= 1; dartAdd(p, v, pid, 1); N.bcast('bd', { pid, p, v }, pid); lg(`bj:${pid}`);
    });
    N.on('bd', m => { // 손님: 다른 사람이 던진 주사기 (모습만 — 처치는 방장의 bk)
      if (!ok() || !NG() || !Number.isInteger(m.pid) || m.pid === (NT.pid | 0)) return; const p = P3(m.p), v = P3(m.v);
      if (!p || !v || hypot(...v) > DV * 1.3) return; dartAdd(p, v, m.pid, 0); lg(`bd:${m.pid}`);
    });
    N.on('bt', (m, pid) => {
      if (!ok() || !NH() || !N.rate(pid, 'act')) return; const q = who(pid), it = MP().items.find(x => x.k === m.k);
      if (!q || S.phase !== 'intel' || !it || it.got || hypot(it.p[0] - q.raw[0], it.p[2] - q.raw[2]) > 3) return;
      take(it, pid, { p: q.raw, yaw: q.yaw });
    });
    N.on('bc', (m, pid) => { if (!ok() || !NH() || !N.rate(pid, 'act')) return; const q = who(pid); if (!q || !Number.isInteger(m.i) || m.i < 0 || m.i >= UNITS.length) return; call(m.i, pid); });
    N.on('bk', m => { // 손님: 처치됨
      if (!ok() || !NG()) return; const e = Number.isInteger(m.i) ? E[m.i] : null; if (!e) return; lg(`bk:${m.i}:${m.how}:${m.by}`);
      if (!e.P.dead) { e.st = m.how === 'ko' ? 'ko' : 'dead'; e.P.dead = true; e.P.pose = 'dead'; e.P.aim = e.P.look = null; if (e.tw >= 0) MP().spots[e.tw].on = 0; }
      if (m.by === (NT.pid | 0)) { G.sfx.play('hit', { gain: .4, rate: 1.2 }); if (m.how === 'syrt') note('조용히 처치', 1.6); } // 던진 주사기만 알림 (찌름 'syr' 은 mod_arms 가 이미 알림 — 두 번 안 보임)
    });
    N.on('bn', m => { // 손님: 방장이 찌르기를 거절 (이미 쓰러짐 · 너무 멂) → mod_arms 가 먼저 띄운 '조용히 처치' 를 지우고 바로잡음
      if (!ok() || !NG() || m.k !== 'syr') return; lg('bn:syr'); const a = AR(), s = a && a.st;
      if (s && s.msg === '조용히 처치') { s.msg = ''; s.msgT = 0; }
      note('지금은 처치할 수 없다', 1.6);
    });
    N.on('bi', m => { if (!ok() || !NG()) return; lg(`bi:${m.k}:${m.by}`); gotK(m.k, m.by, 1); if (S.intel.length >= 5 && S.phase === 'intel') { S.phase = 'escape'; obj(); } });
  }

  /* ── 시험용 ── */
  function aimAt(p) { // 내 눈 → p (카메라도 바로)
    const e = [me.p[0], me.p[1] + 1.62 - .62 * me.cr, me.p[2]], dx = p[0] - e[0], dy = p[1] - e[1], dz = p[2] - e[2];
    me.yaw = atan2(dx, dz); me.pit = atan2(dy, hypot(dx, dz)); const c = G.cam; c.pos = e; c.target = V3.add(e, fwd(me.yaw, me.pit));
  }
  const partP = (P, part) => part === 'head' ? (P._ok ? [P._j[51], P._j[52] + .06, P._j[53]] : [P.p[0], P.p[1] + 1.68, P.p[2]]) : [P.p[0], P.p[1] + 1.15, P.p[2]]; // 머리: 가운데보다 조금 위 (뒤에서 보면 몸통 위끝이 먼저 맞음)
  B.dbg = {
    me, E: () => E, seon: () => SEON, esc: () => ESC, tp(x, z, yaw) { me.p = [x, 0, z]; if (yaw != null) me.yaw = yaw; },
    take(k) { const it = MP().items.find(q => q.k === k && !q.got); it && take(it); }, all() { for (const it of MP().items) if (!it.got) take(it); },
    alarm: () => alarm('seen'), calm, call, hurt, state: () => ({ phase: S.phase, intel: S.intel.slice(), alarm: S.alarm, hp: Math.round(S.hp), sgo: S.sgo, radio: S.radio.slice(), kills: S.kills, sus: E.map(e => +e.sus.toFixed(2)), st: E.map(e => e.st), sv: E.map(e => e.sv | 0), tg: E.map(e => e.tg ?? -1), dead: S.dead ? 1 : 0, xk: S.xk | 0, xn: S.xn | 0, t: +S.t.toFixed(2), rc: S.rc, at: Math.round(S.at || 0), p: me.p.map(v => +v.toFixed(2)), net: NT ? NT.role : '' }),
    place(p, yaw) { me.p = p.slice(); if (yaw != null) me.yaw = yaw; me.j = {}; },
    aimAt(i, part = 'head') { const e = E[i]; if (!e) return 0; aimAt(partP(e.P, part)); return 1; },
    see(i, pid, on) { const e = E[i]; if (!e) return 0; const b = 1 << pid; e.fs = (e.fs || 0) & ~b; e.fc = (e.fc || 0) & ~b; if (on === true) e.fs |= b; else if (on === false) e.fc |= b; if (NH()) { PLf = -1; vis(e); } return 1; },
    syr(i) { const e = E[i], a = AR(); if (!e || !a) return ''; aimAt(partP(e.P, 'body')); return a.dbg.use('syr'); }, // 1.8 m 안 = 찌름 'syr' · 멀면 던짐 'syrt'
    aimP(p) { aimAt(p); return 1; }, darts: () => DA.map(q => ({ p: r2(q.p), by: q.by, own: q.own, rest: q.rest, d: +q.d.toFixed(1) })),
    takeK(k) { const it = MP().items.find(q => q.k === k && !q.got); if (!it) return 0; grab(it); return 1; },
    callR: i => call(i),
    mates: () => NH() ? PL().map(q => ({ pid: q.pid, dead: !!q.dead, away: !!q.away, inv: !!q.inv, p: q.raw.map(v => +v.toFixed(2)) })) : NT ? TN().mates().map(m => ({ pid: m.pid, dead: m.down, away: m.away, inv: m.inv, inSeg: m.inSeg, p: m.raw.map(v => +v.toFixed(2)) })) : [],
    fail() { if (!NH()) return 0; S.hp = 0; S.dead || die(); for (const m of TN().mates()) TN().dbg.hurtP(m.pid, 999, 'g'); return 1; },
    log: () => LOG.slice(),
  };
}
