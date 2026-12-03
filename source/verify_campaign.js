// 캠페인 통째 플레이 검증 (건너뛰기 없음) — node verify_campaign.js [--from-build <html>] [--verbose]
//   홈 → 싱글 → 처음부터 → 스토리 1 → 2 → (새로고침 · 이어하기) → 3 → 4 → 5 → 엔딩 크레딧 → 끝 카드 → 처음 화면.
//   입력은 플레이어와 같은 길로만: 실제 마우스 클릭(홈 버튼 · 포인터 고정 · 전사 카드 · 끝 카드) · Enter(새로고침 뒤 이어하기) ·
//   게임 중에는 KeyboardEvent(WASD · Shift · C · E · R · F · 숫자) · MouseEvent(mousedown/up · 포인터 고정 상태의 mousemove movementX/Y)를 캔버스에 보냄.
//   상태는 읽기만 (어디를 보고 · 어디로 걸을지 정하려고) — 장면 점프(go · begin · play · next · ?story · ?scene) · 건너뛰기(Space · Tab · Enter · Esc · #sk · 카드 · 크레딧)
//   · 봇 플래그 · god · 순간 이동 · 피해 배율 · G.arms.inp 직접 쓰기 없음. 대사는 게임 시계대로 (빨리 감기 없음).
//   시간: 실제 루프(G.tick)와 같은 순서(일시정지 · 슬로 모션 timeK · rawDt · update · 점광 수명 · people.prepare)로 그리기만 빼고 한 프레임씩 (기본 1/60초) — 크게 건너뛰는 dt 없음.
//   스토리 4 는 보기만 하는 이야기라 입력 없음 (관문은 스스로 끝남). 스토리 2 는 --choice 한 갈래 (두 갈래는 두 번 돌려서).
// 판정: 스토리 순서 · 스토리마다 BEATS(소스에서 읽음) 전부 차례대로 · 장 넘김 카드 4장(글자 · 저장 n+1 · 4초) · 새로고침 뒤 이어하기 ·
//   크레딧 시작 때 저장 지움 · 크레딧 82초 1배속 · 구역 전부 화면에 · 끝 카드 → 처음 화면(저장 없음) · 스토리 5 전투 숫자 · K7 은 클릭으로 ·
//   pageerror · console.error · G.errors 없음 · 플레이어가 열지 않은 일시정지 메뉴 없음 · 주석궁 실내의 적이 벽 · 기둥 안에 서 있지 않음 ·
//   진행 없음(--stall) · 같은 전투 처음부터 다시 6번 이상(전사 반복) · 전체 시간(--wall) 이면 실패 + 스크린숏
//   엔딩을 본 사람(0.21): 엔딩 전 홈은 싱글 · 멀티뿐 (크레딧 버튼 · 싱글 칸 난이도 줄 없음 · skw-ending 없음 — 처음 실행 · 새로고침 뒤 · 스토리마다 시작 때) → 스토리 5 가 크레딧으로
//   넘어갈 때 켜짐 (그 전에 켜지면 실패) → 끝 카드 → 처음 화면: 홈에 크레딧 · 싱글 칸 맨 위 난이도 ◂ 보통 ▸ · 이어하기 기록 없음. 난이도는 캠페인 내내 보통 (G.diff 배율 1 · 1 · 1, 매 프레임)
// 3번째 전투(봇): 집무실 문 안에서 부하를 쏨 · 안 보이면 방 안으로 · 바닥 총은 가진 총이 모두 비었을 때만 경로점을 따라 (2번째 전투는 40발 아래면)
// 옵션: --from-build <html>  이미 빌드한 스토리 게임 (기본: desktop/scripts/build-story.js 로 지금 소스를 빌드 = PC판 · 업데이트와 같은 파일)
//       --dev               빌드 대신 dev.html + 스토리 빌드와 같은 모듈 목록 (build.js 에서 읽어 비교)
//       --out <폴더>         스크린숏 pt_*.png · 결과 JSON (기본: 운영체제 임시 폴더/skw-campaign — 저장소 안에 두지 말 것)
//       --choice execute|refuse  스토리 2 선택 (기본 execute) · --dt <초> (기본 1/60) · --wall <분> 전체 제한 (기본 20)
//       --stall <게임초> 진행 없음 한도 (기본 240) · --verbose 장면 · 관문 · 전사 기록을 모두 출력
// 종료 코드 0 = 처음부터 끝까지 통과
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { chromium } = require('playwright');
const SRC = __dirname, REPO = path.join(SRC, '..');
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--autoplay-policy=no-user-gesture-required'];

/* ───────── 페이지 안 드라이버 (이 함수 하나가 그대로 페이지에 들어감 — 바깥 변수 없음) ───────── */
function pageDriver(o) {
  const { sin, cos, atan2, hypot: H, min, max, abs, PI, asin } = Math;
  const wrap = a => atan2(sin(a), cos(a)), cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = v => H(v[0], v[1], v[2]);
  const nrm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const dxz = (a, b) => H(a[0] - b[0], a[2] - b[2]), yawTo = (a, b) => atan2(b[0] - a[0], b[2] - a[2]);
  const $ = id => document.getElementById(id), disp = id => { const e = $(id); return e ? e.style.display : ''; };
  const txt = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
  const old = window.__cp;
  const C = window.__cp = {
    dt: o.dt, choice: o.choice, stallT: o.stall, gt: o.gt || 0, seg: o.seg || 0,
    ev: [], need: null, held: {}, mb: 0, acc: [0, 0], tapQ: {}, btnQ: {}, bad: [], nKeys: 0, nMouse: 0, nMove: 0,
    story: -1, beat: '', gate: '', card: 0, cardT0: 0, sT0: 0, shots: Object.assign({}, old && old.shots, o.shots || {}),
    sig: '', progT: o.gt || 0, dead: 0, inW: new WeakMap(), deaths: [], retries: {}, cr: null, st: {}, eCd: 0, notes: [], chose: 0, kT: 0, kDone: 0, lastNeed: 0,
  };
  const E = (k, x) => C.ev.push(Object.assign({ k, t: +C.gt.toFixed(2), wall: Date.now(), story: C.story, beat: C.beat }, x || {}));
  const need = x => { C.need = x; };

  /* ── 시간: G.tick 과 같은 순서 (그리기만 뺌) ── */
  function tick() {
    if (G.dead) return;
    let dt = C.dt;
    if (G.paused) dt = 0;
    G.rawDt = dt; const tk = G.timeK; if (tk > 0 && tk < 1) dt *= tk;
    G.dt = dt; G.time += dt; G.frame++; G.rawF = G.frame;
    if (!G.paused) for (const m of G.order) if (m.update) m.update(dt);
    G.lights = G.lights.filter(l => (l.life -= G.dt) > 0);
    const pp = G.mods.people; pp && pp.prepare && pp.prepare();
    if (!G.paused) C.gt += C.dt;
  }
  C.ticks = n => { for (let i = 0; i < n; i++) tick(); };
  C.frame = async () => { await G.test.run(1, C.dt); C.gt += G.paused ? 0 : C.dt; }; // 한 프레임 그려서 #snap 으로 (스크린숏) — 찍은 뒤 C.unsnap 으로 숨김 (뒤의 클릭을 막지 않게)
  C.unsnap = () => { const s = $('snap'); s && (s.style.display = 'none'); };

  /* ── 입력 (플레이어 장치와 같은 이벤트) ── */
  const KN = c => /^Key/.test(c) ? c.slice(3).toLowerCase() : /^Digit/.test(c) ? c.slice(5) : c.replace(/Left|Right/, '');
  const FORBID = new Set(['Space', 'Tab', 'Escape', 'Enter', 'NumpadEnter', 'Backspace']); // 건너뛰기 · 빨리 감기 · 일시정지 키는 게임 중에 보내지 않음
  function key(c, down) {
    down = !!down;
    if (FORBID.has(c)) { C.bad.push(c); return; }
    if (down ? C.held[c] && G.keys[c] : !C.held[c]) return;
    const rep = down && !!C.held[c]; // 누르고 있던 키를 게임이 비웠으면(장 넘김 · 일시정지 해제) 자동 반복처럼 다시
    C.held[c] = down; C.nKeys++;
    (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: c, key: KN(c), repeat: rep, bubbles: true, cancelable: true }));
  }
  const tap = (c, n) => { if (C.tapQ[c] != null) return; key(c, 1); C.tapQ[c] = n || 3; };
  function keys(want) { for (const c in C.held) if (C.held[c] && !want[c] && C.tapQ[c] == null) key(c, 0); for (const c in want) if (want[c]) key(c, 1); }
  const CX = () => innerWidth / 2, CY = () => innerHeight / 2;
  function btn(b, down) {
    const m = b === 0 ? 1 : b === 2 ? 2 : 4; down = !!down;
    if (!!(C.mb & m) === down) return;
    C.mb = down ? C.mb | m : C.mb & ~m; C.nMouse++;
    G.canvas.dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', { button: b, buttons: C.mb, clientX: CX(), clientY: CY(), bubbles: true, cancelable: true, view: window }));
  }
  const click = (b, n) => { if (C.btnQ[b] != null) return; btn(b, 1); C.btnQ[b] = n || 2; };
  const sens = () => { const d = G.desktop; return d && d.cfg && d.cfg.sens || 1; };
  // 시점: eY > 0 = 왼쪽으로(게임 yaw 가 커지는 쪽) · eP > 0 = 위로. k = 픽셀당 라디안 (모듈의 감도 그대로). 손처럼: 비례 + 최대 회전 속도, 정수 픽셀
  function aim(eY, eP, k, rate) {
    k *= sens(); const g = min(1, 14 * C.dt), cap = (rate || 9) * C.dt;
    const a = cl(eY * g, -cap, cap), b = cl(eP * g, -cap, cap);
    C.acc[0] += -a / k; C.acc[1] += -b / k;
    const ix = Math.trunc(C.acc[0]), iy = Math.trunc(C.acc[1]); C.acc[0] -= ix; C.acc[1] -= iy;
    if (ix || iy) { C.nMove++; G.canvas.dispatchEvent(new MouseEvent('mousemove', { movementX: ix, movementY: iy, buttons: C.mb, clientX: CX(), clientY: CY(), bubbles: true, view: window })); }
  }
  function releaseAll() { C.tapQ = {}; C.btnQ = {}; keys({}); btn(0, 0); btn(2, 0); C.acc = [0, 0]; }
  function afterTick() {
    for (const c in C.tapQ) if (--C.tapQ[c] <= 0) { delete C.tapQ[c]; key(c, 0); }
    for (const b in C.btnQ) if (--C.btnQ[b] <= 0) { delete C.btnQ[b]; btn(+b, 0); }
    C.eCd -= C.dt;
  }
  const locked = () => document.pointerLockElement === G.canvas;
  function needLock() { releaseAll(); need({ k: 'lock' }); }
  // 걷기: 목표 쪽으로 몸을 돌리고 W (막히면 옆걸음) · 싸울 때는 보는 쪽은 그대로 두고 WASD 로 목표 쪽 (moveDir)
  function moveDir(me, g, want) {
    const dx = g[0] - me.p[0], dz = g[2] - me.p[2], L = H(dx, dz); if (L < .25) return 0;
    const ux = dx / L, uz = dz / L, f = ux * sin(me.yaw) + uz * cos(me.yaw), s = -ux * cos(me.yaw) + uz * sin(me.yaw);
    if (f > .38) want.KeyW = 1; else if (f < -.38) want.KeyS = 1;
    if (s > .38) want.KeyD = 1; else if (s < -.38) want.KeyA = 1;
    return 1;
  }
  function walkTo(st, me, g, k, opt) {
    opt = opt || {}; const want = {}, e = wrap(yawTo(me.p, g) - me.yaw);
    aim(e, (opt.pit != null ? opt.pit : -.05) - me.pit, k, 6);
    if (abs(e) < 1) want.KeyW = 1;
    st.bs = (st.bs || 0) + C.dt;
    if (st.bs > 1.2) { if (st.bp && dxz(me.p, st.bp) < .2 && want.KeyW) { st.side = st.side > 0 ? -1 : 1; st.sideT = .8; st.stuck = (st.stuck || 0) + 1; } st.bs = 0; st.bp = me.p.slice(); }
    if (st.sideT > 0) { st.sideT -= C.dt; want[st.side > 0 ? 'KeyD' : 'KeyA'] = 1; }
    if (opt.run) want.ShiftLeft = 1;
    return want;
  }
  function follow(st, me, k, opt) {
    const P = st.path; let w = P && P[0];
    while (w && dxz(me.p, w) < (P.length > 1 ? .75 : .45)) { P.shift(); w = P[0]; }
    return w ? walkTo(st, me, w, k, opt) : null;
  }
  const PPeye = P => { try { return G.people.eye(P); } catch (e) { return [P.p[0], P.p[1] + 1.6, P.p[2]]; } };

  /* ── 주석궁 (스토리 3 · 5): 시야 · 길 (게임의 navTo 와 같은 방식 — 보이면 곧장, 아니면 복도 경로점) ── */
  const pray = (o2, d, m) => { const P = G.palace; let t = m; try { if (P && P.K && P.ray) t = P.ray(o2, d, m); } catch (e) { } return Number.isFinite(t) ? min(t, m) : m; };
  const pgnd = (x, z) => { const P = G.palace; let y = 0; try { if (P && P.K && P.ground) y = P.ground(x, z); } catch (e) { } return Number.isFinite(y) ? y : 0; };
  const plos = (a, b, tol) => { const d = sub(b, a), l = len(d) || 1; return pray(a, [d[0] / l, d[1] / l, d[2] / l], l) >= l - (tol || .25); };
  // s = 길 상태 (지금 향하는 경로점 번호 ni) — 게임 navTo 처럼 기억함. 예전에는 매 프레임 가장 가까운 경로점에서 1 m 넘으면 그 점으로 되돌아가
  //   (경로점 사이가 6 m 넘는 홀에서) 1 m 경계를 오가며 돌기만 함 → 스토리 3 호위전에서 보이지 않는 곳의 투척단검을 주우러 가다 고혁명(7 m 안에서만 감)이 기다려 진행 없음
  function pnav(p, g, s) {
    s = s || {};
    if (plos([p[0], p[1] + 1.1, p[2]], [g[0], pgnd(g[0], g[2]) + 1.1, g[2]])) { s.ni = null; return g; }
    const k = G.palace && G.palace.K, P = k && k.path; if (!P || P.length < 2) return g;
    const near = q => { let b = 0, bd = 1e9; P.forEach((w, i) => { const d = dxz(w, q); if (d < bd) { bd = d; b = i; } }); return b; };
    const b = near(g); if (s.ni == null || !P[s.ni] || dxz(p, P[s.ni]) > 8) s.ni = near(p);
    if (dxz(p, P[s.ni]) < .6) { if (s.ni === b) return g; s.ni += Math.sign(b - s.ni); }
    return P[s.ni];
  }
  function ppath(p, g) { // 경로점 목록: 보이면 곧장, 아니면 가까운 경로점부터 목표에 가까운 경로점까지 차례로 → 목표 (pnav 처럼 매 프레임 고르면 1 m 경계에서 오감)
    if (plos([p[0], p[1] + 1.1, p[2]], [g[0], pgnd(g[0], g[2]) + 1.1, g[2]])) return [g];
    const k = G.palace && G.palace.K, P = k && k.path; if (!P || P.length < 2) return [g];
    const near = q => { let b = 0, bd = 1e9; P.forEach((w, i) => { const d = dxz(w, q); if (d < bd) { bd = d; b = i; } }); return b; };
    const a = near(p), b = near(g), o = []; for (let i = a; ; i += Math.sign(b - a)) { o.push(P[i]); if (i === b) break; } o.push(g); return o;
  }

  /* ── 스토리 1: 컷신은 손대지 않음 · 기내 전투 ── */
  function d1() {
    const F = G.fps; if (!F || !F.on) return releaseAll();
    const pl = F.pl;
    if (pl.end) return releaseAll();
    if (pl.dead) { releaseAll(); if (disp('fd') === 'grid') need({ k: 'click', sel: '#fd button:not(.t)', why: txt($('fd').querySelector('button')) }); return; }
    if (!locked()) return needLock();
    const A = G.arms, ad = A.dbg.ad(), iv = A.inv, k = .0022 * A.view.sens, ey = ad.eye(), want = {};
    let best = null, bd = 1e9;
    for (const e of F.E()) {
      const P = e.P; if (P.dead || P.vis === false) continue;
      const h = PPeye(P), q = [h[0], h[1] - .05, h[2]], v = sub(q, ey), L = len(v); if (L < .4 || L > 70) continue;
      if (ad.solid(ey, [v[0] / L, v[1] / L, v[2] / L], L) < L - .2) continue;
      if (L < bd) { bd = L; best = q; }
    }
    const id = A.cur, w = A.W[id] || {}, mag = A.mag, pool = A.pool, left = c => c && ((iv.mag[c] | 0) + (iv.pool[A.W[c].cal] | 0)) > 0;
    if (!left(id)) { const s = iv.slot.findIndex(left); if (s >= 0) tap('Digit' + (s + 1), 4); }
    else if (mag === 0 && pool > 0 && A.st.rl <= 0) tap('KeyR', 3);
    if (F.S.plate <= 10 && F.S.spare > 0 && pl.rp <= 0) tap('KeyF', 3);
    if (best) {
      const v = sub(best, ey), eY = wrap(atan2(v[0], v[2]) - pl.yaw), eP = atan2(v[1], H(v[0], v[2])) - pl.pit;
      aim(eY, eP, k); btn(2, 1);
      const ok = abs(eY) + abs(eP) < .02 + A.spread() && mag > 0, md = w.md && w.md[iv.mode[id] | 0];
      if (md === 'auto' || md === 'spin') btn(0, ok); else if (ok) click(0, 2);
      if (bd > 8) want.KeyC = 1;
      C.st.idle = 0;
    } else {
      btn(0, 0); btn(2, 0); C.st.idle = (C.st.idle || 0) + C.dt;
      if (mag < (w.mag || 30) * .5 && pool > 0 && A.st.rl <= 0) tap('KeyR', 3);
      // 탄약 · 방탄판이 모자라면 가까운 시신으로 가서 E
      const ammo556 = (iv.mag.k2c1 | 0) + (iv.pool['556'] | 0);
      let goal = null, gd = 12;
      for (const e of F.E()) if (e.P.dead && (e.ammo > 0 && ammo556 < 90 || e.pl && F.S.spare < 3) && abs(e.P.p[1] - pl.p[1]) < 1) { const d = dxz(e.P.p, pl.p); if (d < gd) { gd = d; goal = e.P.p; } }
      if (goal && gd < 2) { if (C.eCd <= 0) { tap('KeyE', 3); C.eCd = .5; } goal = null; }
      if (!goal && C.st.idle > 2.5) { // 가장 가까운 적 쪽으로 통로를 따라
        let ne = null, nd = 1e9; for (const e of F.E()) if (!e.P.dead) { const d = dxz(e.P.p, pl.p); if (d < nd) { nd = d; ne = e; } }
        if (ne) { const Cb = G.cabin, lp = Cb.l(pl.p), l = Cb.l(ne.P.p); goal = Cb.w([abs(lp[0]) > .4 ? 0 : cl(l[0], -.1, .1), 0, cl(l[2], -5, 13)]); if (abs(goal[2] - pl.p[2]) + abs(goal[0] - pl.p[0]) < .5) goal = null; }
      }
      if (goal) { Object.assign(want, walkTo(C.st, { p: pl.p, yaw: pl.yaw, pit: pl.pit }, goal, k)); }
      else aim(0, -.04 - pl.pit, k);
    }
    keys(want);
  }

  /* ── 스토리 2: 관문이 정한 경로를 따라 걷기 · [E] 안내가 뜨면 E · 선택지 ── */
  function d2() {
    const S2 = G.story2, S = S2.S, me = S2.me;
    if (!S.on) return releaseAll();
    if (S.g === 'choice') {
      keys({}); btn(0, 0); btn(2, 0);
      if (!S.choice && S.t - S.gt > 1 && !C.chose) { C.chose = 1; tap(C.choice === 'refuse' ? 'Digit2' : 'Digit1', 4); E('choice', { pick: C.choice, after: +(S.t - S.gt).toFixed(2) }); }
      return;
    }
    if (!(S.walk && S.cm === 'fp' && S.bk < .5)) return releaseAll();
    if (!locked()) return needLock();
    const a = G.arms, k = (S.lock ? .0009 : .0022) * (a && a.bound && !S.pr ? a.view.sens : 1);
    if (disp('s2p') === 'block' && C.eCd <= 0) { tap('KeyE', 3); C.eCd = .5; E('use', { what: txt($('s2p')) }); }
    const st = C.st;
    if ((S.g || '') !== st.g) { st.g = S.g || ''; st.path = (S.path || []).map(q => q.slice()); st.rp = 0; }
    let want = S.g ? follow(st, me, k) : null;
    if (!want && S.g && (st.rp += C.dt) > 2) { st.rp = 0; st.path = (S.path || []).map(q => q.slice()); } // 경로를 다 걸었는데 관문이 남음 → 같은 경로를 다시
    keys(want || {});
    if (!want) aim(0, -.05 - me.pit, k);
  }

  /* ── 스토리 3: 걸어 나가기 · 고혁명에게 · 호위전(단검 · 투척단검) · 집무실 ── */
  function d3() {
    const S3 = G.story3, S = S3.S, me = S3.me, kn = S3.kn, W = S3.W;
    if (!S.on) return releaseAll();
    if (S.dead) { releaseAll(); if (disp('s3d') === 'grid') need({ k: 'click', sel: '#s3d button:not(.t)', why: '다시 하기' }); return; }
    if (!(S.walk && S.cm === 'fp')) return releaseAll();
    if (!locked()) return needLock();
    const k = S.lock ? .0012 : .0022, st = C.st, ey = [me.p[0], me.p[1] + me.eh, me.p[2]];
    if ((S.g || '') !== st.g) { st.g = S.g || ''; st.path = (S.path || []).map(q => q.slice()); }
    let want = {};
    if (S.g === 'seg' || S.fight) {
      let b = null, bd = 1e9;
      for (const e of S3.E) { if (e.P.dead || e.k === 'ko' && e.st === 0) continue; const d = dxz(e.P.p, me.p); if (e.k !== 'ko' && d < bd || e.k === 'ko' && d < 9 && d < bd) { bd = d; b = e; } }
      let goal = null, busy = 0;
      if (b) {
        const c = PPeye(b.P), see = plos(ey, c), tq = [c[0], c[1] - .35 + .5 * 7 * (bd / 24) ** 2, c[2]];
        const eY = wrap(yawTo(me.p, tq) - me.yaw), eP = atan2(tq[1] - ey[1], dxz(tq, ey)) - me.pit, ok = abs(eY) < .06;
        if (bd < 1.5) { busy = 1; aim(eY, eP, k); if (ok && kn.cd <= 0) click(0, 2); }
        else if (see && kn.n > 0 && bd < 18) { busy = 1; aim(eY, eP, k); if (ok && kn.cd <= 0 && kn.ta <= 0) click(2, 2); }
        else goal = bd < 6 ? b.P.p : pnav(me.p, b.P.p, st); // 가까운데 안 보이면 곧장 달려듦 (단검 거리로) · 멀면 복도 경로점
      } else if (kn.n < 6 && kn.fl.length) {
        let f = null, fd = 1e9; for (const q of kn.fl) { if (st.kSkip && st.kSkip.has(q)) continue; const d = dxz(q.p, me.p); if (d < fd) { fd = d; f = q; } }
        if (f !== st.kf) { st.kf = f; st.kT = st.kS = st.kN = 0; st.kP = me.p.slice(); } // 같은 단검을 6초 동안 제자리 · 2.2 m 안에서 2초 넘게 못 주움 · 30초 → 그 단검은 두고 감 (사람처럼)
        else if (f) { st.kT += C.dt; st.kN = fd < 2.2 ? st.kN + C.dt : 0; if (dxz(me.p, st.kP) > .3) { st.kP = me.p.slice(); st.kS = 0; } else st.kS += C.dt;
          if (st.kS > 6 || st.kN > 2 || st.kT > 30) { const q = G.palace.collide([f.p[0], 0, f.p[2]], .05); E('knifeSkip', { p: f.p.map(v => +v.toFixed(2)), me: me.p.map(v => +v.toFixed(2)), inWall: +H(q[0] - f.p[0], q[2] - f.p[2]).toFixed(2), stuck: +st.kS.toFixed(1), near: +st.kN.toFixed(1), t: +st.kT.toFixed(1) }); (st.kSkip || (st.kSkip = new WeakSet())).add(f); st.kf = null; f = null; } }
        if (f && fd < 16) { goal = fd < 2 ? f.p : pnav(me.p, f.p, st); if (fd < 2.2 && C.eCd <= 0) { tap('KeyE', 3); C.eCd = .4; } } // 2.2 m 안: E 줍기 (밟지 못하는 자리)
      }
      if (!goal && !busy && W.ko && dxz(me.p, W.ko.p) >= 2.8) goal = pnav(me.p, W.ko.p, st);
      if (goal) { if (st.ng && st.ngT > 0 && dxz(st.ng, goal) > .5 && dxz(me.p, st.ng) > .6) goal = st.ng; else { st.ng = goal; st.ngT = .5; } st.ngT -= C.dt; } // 길 목표는 .5초 지킴 (두 경로점 사이에서 제자리 돌기 없음)
      if (goal) want = walkTo(st, me, goal, k, { run: 1 });
    } else if (S.g === 'toko') {
      want = W.ko && dxz(me.p, W.ko.p) > 1.6 ? walkTo(st, me, W.ko.p, k, { run: 1 }) : {};
    } else if (S.g) {
      want = follow(st, me, k) || {};
      if (!(st.path || []).length) { // 경로 끝: 목표 표지 쪽으로 (회의실 문 밖 · 집무실 가운데)
        const K = G.palace && G.palace.K; const g = S.g === 'office' && K && K.office ? K.office.centre : S.g === 'leave' && K && K.meet ? K.meet.doors : null;
        if (g) want = walkTo(st, me, g, k);
      }
    } else aim(0, -.04 - me.pit, k);
    keys(want);
  }

  /* ── 스토리 5: 헬기 문 M134 · 도보 전투 · K7 한 발 ── */
  const GUN_EYE = [.8, 2.05, 4.25];
  function b1(S) {
    if (!locked()) return needLock();
    const A = G.arms, k = .0022 * (A.bound ? A.view.sens : 1), M = S.HM, st = C.st;
    const hm = q => [M[0] * q[0] + M[4] * q[1] + M[8] * q[2] + M[12], M[1] * q[0] + M[5] * q[1] + M[9] * q[2] + M[13], M[2] * q[0] + M[6] * q[1] + M[10] * q[2] + M[14]];
    const hloc = v => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[4] * v[0] + M[5] * v[1] + M[6] * v[2], M[8] * v[0] + M[9] * v[1] + M[10] * v[2]];
    const ge = hm(GUN_EYE), rel = q => { const l = nrm(hloc(sub(q, ge))), ry = wrap(atan2(l[0], l[2]) - PI / 2), rp = asin(cl(l[1], -1, 1)); return abs(ry) <= 1.15 && rp >= -1.15 && rp <= .3 ? [ry, rp] : null; };
    const GR = G.grounds, K = GR && GR.K, STR = K && K.structs || [];
    const sst = s => { const L = GR && GR.S && GR.S.st; if (!L) return null; return Array.isArray(L) ? L[STR.indexOf(s)] : L[s.id]; };
    const alive = s => { const q = sst(s); return q ? !q.dead : true; };
    const sC = s => s.c || [s.p[0], s.p[1] + 1.4, s.p[2]];
    const wray = (o2, d, m) => { let t = m; try { t = GR.ray(o2, d, m); } catch (e) { } return Number.isFinite(t) ? min(t, m) : m; };
    const los = (a, b2) => { const d = sub(b2, a), l = len(d) || 1; return wray(a, [d[0] / l, d[1] / l, d[2] / l], l) >= l - .3; };
    const sVis = s => { const c = sC(s), L = len(sub(c, ge)), d = nrm(sub(c, ge)); let h = null; try { h = GR.hitStruct(ge, d, L + 1); } catch (e) { } const hk = h && (Number.isInteger(h.k) ? (STR[h.k] || {}).id : h.k); return !!h && hk === s.id && wray(ge, d, L + 1) >= h.t - .3; };
    const okS = s => alive(s) && rel(sC(s)) && len(sub(sC(s), ge)) < 145 && sVis(s);
    const tg = st.tg; if (tg && (tg.e && tg.e.P.dead || tg.s && !alive(tg.s))) st.tT = 0;
    if ((st.tT = (st.tT || 0) - C.dt) <= 0) { // 표적 고르기 (0.25초마다): 대공포 → 보이는 구조물 → 병사 (엄폐 뒤면 머리)
      st.tT = .25; let b = null, bd = 1e9;
      for (const s of STR) if (s.type === 'aa' && okS(s)) { const d = len(sub(sC(s), ge)); if (d < bd) { bd = d; b = { s }; } }
      if (!b) for (const s of STR) if (okS(s)) { const d = len(sub(sC(s), ge)); if (d < bd) { bd = d; b = { s }; } }
      if (!b) for (const e of G.story5.E) { if (e.P.dead) continue; const h = PPeye(e.P), c = [h[0], h[1] - .3, h[2]], d = len(sub(c, ge)); if (d >= 130 || d >= bd || !rel(c)) continue; if (los(ge, c)) { bd = d; b = { e }; } else if (los(ge, h)) { bd = d; b = { e, hd: 1 }; } }
      st.tg = b;
    }
    const t = st.tg, q = t && (t.s ? sC(t.s) : t.hd ? PPeye(t.e.P) : (h => [h[0], h[1] - .3, h[2]])(PPeye(t.e.P)));
    const r = q && rel(q);
    if (S.heat > .9) st.cool = 1; if (S.heat < .35) st.cool = 0;
    if (S.plate <= 10 && S.spare > 0 && S.pw <= 0) tap('KeyF', 3);
    if (r) { const eY = r[0] - S.ry, eP = r[1] - S.rp; aim(eY, eP, k, 7); btn(2, 1); btn(0, abs(eY) + abs(eP) < .06 && !S.oh && !st.cool && S.pw <= 0); }
    else { st.tg = null; btn(0, 0); btn(2, 0); aim(-S.ry * .5, (-.25 - S.rp) * .5, k, 3); }
  }
  function foot(S) {
    if (!locked()) return needLock();
    const S5 = G.story5, me = S5.me, A = G.arms, iv = A.inv, k = .0022 * (A.bound ? A.view.sens : 1), ey = [me.p[0], me.p[1] + me.eh, me.p[2]], st = C.st, want = {};
    let b = null, bd = 60;
    for (const e of S5.E2) {
      if (e.P.dead || e.P.vis === false) continue;
      const h = PPeye(e.P), hd = [h[0], h[1] - .05, h[2]], ch = [h[0], h[1] - .3, h[2]], d = len(sub(hd, ey)); if (d >= bd) continue;
      if (plos(ey, hd, .2)) { bd = d; b = hd; } else if (plos(ey, ch, .2)) { bd = d; b = ch; }
    }
    const id = A.cur, w = A.W[id] || {}, mag = A.mag, pool = A.pool, left = c => c && ((iv.mag[c] | 0) + (iv.pool[A.W[c].cal] | 0)) > 0;
    if (!left(id)) { const s = iv.slot.findIndex(left); if (s >= 0) tap('Digit' + (s + 1), 4); }
    else if (mag === 0 && pool > 0 && A.st.rl <= 0) tap('KeyR', 3);
    if (S.plate <= 10 && S.spare > 0 && S.pw <= 0) tap('KeyF', 3);
    let ammo = 0; { const seen = {}; for (const q of iv.slot) if (q) { ammo += iv.mag[q] | 0; const c = A.W[q].cal; if (!seen[c]) { seen[c] = 1; ammo += iv.pool[c] | 0; } } }
    // 걸을 곳: 2번째 전투 = 홀 안 세 곳을 돌며 · 문 앞 표지 · 3번째 전투 = 집무실 문 안 (게임 목표 표지와 같은 자리) — 거기서 남은 부하가 안 보이면 그 부하 쪽으로 (사람처럼 방 안으로 들어가 찾음)
    let goal = null;
    if (S.beat === 'b2') { const WP = [[18.4, 0, 32], [14, 0, 35], [22, 0, 35]]; if ((st.wT = (st.wT || 0) - C.dt) <= 0 || dxz(me.p, WP[(st.wi | 0) % 3]) < .5) { st.wT = 6; st.wi = (st.wi | 0) + 1; } goal = WP[st.wi % 3]; }
    else if (S.g === 'atDoor' || S.beat === 'door') { for (const q of [[19, 0, 40], [19, 0, 46], [19.2, 0, 55.4]]) if (me.p[2] < q[2] - .5) { goal = q; break; } goal = goal || [19.2, 0, 55.4]; }
    else if (S.beat === 'b3') {
      goal = me.p[2] < 59.8 ? [19, 0, 60.2] : [19, 0, 61.4];
      st.hunt = b ? 0 : (st.hunt || 0) + (me.p[2] >= 59.8 ? C.dt : 0);
      if (st.hunt > 1.5) { let h = null, hd = 1e9; for (const e of S5.E2) if (e.hench && !e.P.dead) { const d = dxz(e.P.p, me.p); if (d < hd) { hd = d; h = e; } } if (h) goal = hd > 1.2 ? h.P.p : null; } // 집무실 안 (경로점 없음): 곧장 (막히면 walkTo 의 옆걸음)
    }
    // 바닥 총 줍기: 2번째 전투(25명)는 40발 아래면 · 3번째 전투(부하 2명)는 가진 총이 모두 비었을 때만 — 예전에는 3번째 전투에서도 40발 아래면 장전된 K7 을 든 채 집무실을 떠나
    //   홀의 총을 주우러 오가다(18발짜리를 주워도 40 아래라 다시) 벽에 막혀 240초 진행 없음. 길 = 복도 경로점 목록(ppath) · 6초 동안 제자리이거나 1 m 안에서 3초 넘게 못 주운 총
    //   (벽 너머 · 가득 찬 같은 총 등)과 40초 넘게 못 간 총은 다시 고르지 않음 · 총알이 하나도 없으면 빈 총으로 겨누고 서 있지 않고 주우러 감
    const low = S.beat === 'b3' ? ammo <= 0 : ammo < 40;
    if (ammo <= 0) b = null;
    if (low && A.drops && A.drops.list.length) {
      const skip = st.skip || (st.skip = new WeakSet());
      let it = null, d0 = 1e9; for (const q of A.drops.list) { if (skip.has(q) || abs(q.p[1] - me.p[1]) > 1.2) continue; const d = dxz(q.p, me.p); if (d < d0) { d0 = d; it = q; } }
      if (it !== st.dk) { st.dk = it; st.dT = st.dS = st.dN = 0; st.dP = me.p.slice(); st.dW = it ? ppath(me.p, it.p) : null; }
      else if (it) {
        st.dT += C.dt; st.dN = d0 < 1 ? st.dN + C.dt : 0;
        if (dxz(me.p, st.dP) > .3) { st.dP = me.p.slice(); st.dS = 0; } else st.dS += C.dt;
        if (st.dS > 6 || st.dN > 3 || st.dT > 40) { E('dropSkip', { p: it.p.map(v => +v.toFixed(1)), id: it.id, stuck: +st.dS.toFixed(1), near: +st.dN.toFixed(1), t: +st.dT.toFixed(1) }); skip.add(it); st.dk = null; it = null; }
      }
      if (it) { const P = st.dW; while (P.length > 1 && dxz(me.p, P[0]) < .75) P.shift(); goal = P[0]; if (A.drops.near && C.eCd <= 0) { tap('KeyE', 3); C.eCd = .4; } }
    }
    if (b) {
      const v = sub(b, ey), eY = wrap(atan2(v[0], v[2]) - me.yaw), eP = atan2(v[1], H(v[0], v[2])) - me.pit;
      aim(eY, eP, k); btn(2, bd > 10 ? 1 : 0);
      const ok = abs(eY) + abs(eP) < .025 + A.spread() && mag > 0, md = w.md && w.md[iv.mode[id] | 0];
      if (md === 'auto' || md === 'spin') btn(0, ok); else if (ok) click(0, 2);
      if (S.beat === 'b2') want.KeyC = 1; else if (goal) moveDir(me, goal, want);
    } else {
      btn(0, 0); btn(2, 0);
      if (mag < (w.mag || 30) * .5 && pool > 0 && A.st.rl <= 0) tap('KeyR', 3);
      if (goal && dxz(me.p, goal) > .4) Object.assign(want, walkTo(st, me, goal, k));
      else aim(0, -.04 - me.pit, k);
    }
    keys(want);
  }
  function d5() {
    const S = G.story5.S;
    if (!S.on) return releaseAll();
    if (S.dead) { releaseAll(); if (disp('s5d') === 'grid') need({ k: 'click', sel: '#s5d button:not(.t)', why: '다시 하기' }); return; }
    if (S.g === 'kshot' && !S.kf) { // '쏴라! [클릭]' — 보고 반응해서 한 번 클릭 (자동 발사 6초 전에)
      keys({}); btn(2, 0);
      if (disp('s5p') === 'block') { C.kT += C.dt; if (C.kT > .6 && !C.kDone) { C.kDone = 1; click(0, 2); E('k7', { after: +C.kT.toFixed(2) }); } }
      return;
    }
    if (S.mode === 'gun' && S.cm === 'gun') return b1(S);
    if (S.mode === 'foot' && S.walk && S.bk < .5 && !S.kd && S.cm === 'fp') return foot(S);
    releaseAll();
  }

  /* ── 관찰: 장면 · 관문 · 장 넘김 카드 · 전사 · 크레딧 · 스크린숏 때 · 멈춤 ── */
  const cur = () => G.story.S.on ? 1 : [2, 3, 4, 5].find(n => G['story' + n] && G['story' + n].on) || 0;
  const SS = n => n === 1 ? G.story.S : n ? G['story' + n].S : null;
  const dSt = () => { const d = G.diff; return d ? [d.lv, d.dmg, d.aim, d.re, d.on ? 1 : 0] : null; }; // 난이도: 단계 · 피해 · 명중 · 반응 배율 · 켜짐(엔딩을 봄)
  const endSt = () => ({ seen: G.story.seen ? G.story.seen() : null, end: localStorage.getItem('skw-ending'), dls: localStorage.getItem('skw-diff'), diff: dSt() });
  const BSHOT = { 1: { fight: 8 }, 2: { drag: 6, choice: 1.5, execute: 10, refuse: 4 }, 3: { escort: 8 }, 4: { talk: 3 }, 5: { b1: 20, b2: 12, b3: 3, final: 6 } }; // 장면 안 스크린숏 (장면 시작 뒤 게임초)
  function shot(name) { if (C.shots[name]) return false; need({ k: 'shot', name }); return true; }
  function kills(n) {
    if (n === 1) return G.fps && G.fps.on ? G.fps.S.kills : 0;
    if (n === 3) return G.story3.S.kills + ':' + G.story3.S.ki;
    if (n === 5) { const S = G.story5.S; return S.b1.kills + ':' + S.b1.sd + ':' + S.b2.kills + ':' + S.b3.kills; }
    return 0;
  }
  function observe() {
    const n = cur(), TR = G.story.TR, S = SS(n);
    if (n !== C.story) { E('story', Object.assign({ to: n, save: G.story.saved(), beat: S ? S.beat : '' }, endSt())); C.story = n; C.sT0 = C.gt; C.beat = ''; C.gate = ''; C.st = {}; C.chose = 0; C.kT = 0; C.kDone = 0; releaseAll(); }
    if (S && S.beat !== C.beat) { C.beat = S.beat; C.bT0 = C.gt; E('beat', { save: G.story.saved() }); C.st = Object.assign({}, { tg: null }); }
    const g = S ? S.g || '' : ''; if (g !== C.gate) { C.gate = g; g && E('gate', { g }); }
    if (TR.n && !C.card) { C.card = TR.n; C.cardT0 = C.gt; releaseAll(); E('card', { n: TR.n, save: G.story.saved(), ls: localStorage.getItem('skw-campaign'), text: txt($('end')) }); }
    if (C.card && !TR.n) { E('cardEnd', { n: C.card, dur: +(C.gt - C.cardT0).toFixed(3), next: cur() }); C.card = 0; }
    if (C.card && C.gt - C.cardT0 >= 1.8 && shot('card' + C.card)) return;
    if (n && C.gt - C.sT0 >= 6 && shot('s' + n + '_start' + (n === 3 && C.seg ? '_resumed' : ''))) return; // 제목 카드가 걷힌 뒤
    const bs = BSHOT[n] && BSHOT[n][C.beat]; if (bs != null && C.gt - C.bT0 >= bs && shot('s' + n + '_' + C.beat)) return;
    if (n === 3 && !o.reloaded && C.gt - C.sT0 >= 1.5) return need({ k: 'reload' });
    // 전사 (스토리 1 · 3 · 5)
    const dead = n === 1 ? !!(G.fps && G.fps.on && G.fps.pl.dead) : n === 3 || n === 5 ? !!S.dead : false;
    if (dead && !C.dead) { const key2 = n + ':' + C.beat; C.deaths.push({ story: n, beat: C.beat, t: +C.gt.toFixed(1), kills: kills(n) }); E('death', { kills: kills(n), spare: n === 1 ? G.fps.S.spare : n === 5 ? S.spare : undefined }); C.retries[key2] = (C.retries[key2] || 0) + (n === 1 && G.fps.S.spare > 0 ? 0 : 1); if (C.retries[key2] > 5) return need({ k: 'fail', why: `전사 반복: 스토리 ${n} ${C.beat} 에서 처음부터 다시 ${C.retries[key2]}번` }); }
    C.dead = dead;
    // 불변식: 주석궁(스토리 3 · 5 실내)의 적이 벽 · 기둥 안에 서 있으면 안 됨 (G.palace.collide 가 밀어내는 자리 = 장애물 안) — 2초 넘게 그대로면 기록
    if (G.frame % 15 === 0 && (n === 3 || n === 5 && G.story5.S.scene === 'in') && G.palace && G.palace.collide) {
      for (const e of n === 3 ? G.story3.E : G.story5.E2) {
        const P = e.P; if (P.dead || P.vis === false) { C.inW.delete(e); continue; }
        const q = G.palace.collide([P.p[0], P.p[1], P.p[2]], .25), off = H(q[0] - P.p[0], q[2] - P.p[2]), w = C.inW.get(e) || { t: 0, rep: 0 };
        if (off > .2) { w.t += 15 * C.dt; if (w.t >= 2 && !w.rep) { w.rep = 1; E('inWall', { p: P.p.map(v => +v.toFixed(2)), off: +off.toFixed(2), kind: e.k || (e.hench ? 'hench' : 'nk') }); } } else w.t = 0;
        C.inW.set(e, w);
      }
    }
    // 난이도: 캠페인 내내 보통 (배율 1 · 1 · 1) — 엔딩 전에는 잠겨 있고, 엔딩 뒤에도 이 시험은 바꾸지 않음
    const d = G.diff; if (!C.diffBad && (!d || d.lv !== 'normal' || d.dmg !== 1 || d.aim !== 1 || d.re !== 1)) { C.diffBad = 1; E('diffBad', { diff: dSt() }); }
    // 크레딧: 구역마다 화면에 들어왔는지
    const K = G.credits;
    if (K && K.on) {
      if (!C.cr) { C.cr = { t0: C.gt, seen: {}, secs: [] }; E('credits', Object.assign({ save: G.story.saved(), ls: localStorage.getItem('skw-campaign'), from: K.S.from }, endSt())); }
      if (G.frame % 10 === 0) { const col = K.el && K.el.querySelector('.col'); if (col) [...col.children].forEach((c, i) => { const r = c.getBoundingClientRect(), nm = (c.querySelector('h3') || c).textContent.trim().slice(0, 14) || c.className; C.cr.secs[i] = nm; if (r.bottom > innerHeight * .1 && r.top < innerHeight * .9 && C.cr.seen[i] == null) C.cr.seen[i] = +(K.S.t).toFixed(1); }); C.cr.ff = max(C.cr.ff || 1, K.S.ff); }
      if (K.S.t >= 3 && shot('credits_start')) return;
      if (K.S.t >= K.K.SCROLL + 1.5 && shot('credits_end')) return;
    } else if (!C.cr && !C.seenEarly && G.story.seen && G.story.seen()) { C.seenEarly = 1; E('seenEarly', endSt()); } // 엔딩을 본 표시는 크레딧이 시작될 때 처음 켜져야 함
    else if (C.cr && !C.cr.t1) { C.cr.t1 = C.gt; E('creditsEnd', { dur: +(C.gt - C.cr.t0).toFixed(2), ends: K.D.ends.slice(-1)[0], seen: C.cr.seen, secs: C.cr.secs }); }
    // 끝 카드
    if (n === 5 && S.beat === 'end' && disp('end') === 'grid') { if (shot('final_card')) return; return need({ k: 'final' }); }
    // 진행 없음
    const sig = [n, S && S.beat, S && S.i, g, TR.n, kills(n), K && K.on ? K.S.t | 0 : 0].join('|');
    if (sig !== C.sig) { C.sig = sig; C.progT = C.gt; }
    else if (C.gt - C.progT > C.stallT) return need({ k: 'stall', why: `진행 없음 ${C.stallT}초: 스토리 ${n} ${S && S.beat} 관문 ${g || '-'} 줄 ${S && S.i}` });
    if (G.desktop && G.desktop.menu) return need({ k: 'menu', menu: G.desktop.menu });
  }
  function drive() {
    if (G.story.TR.n || G.credits && G.credits.on) return releaseAll(); // 장 넘김 카드 · 크레딧: 손대지 않음 (4초 · 82초 그대로)
    const n = C.story; if (n === 1) d1(); else if (n === 2) d2(); else if (n === 3) d3(); else if (n === 5) d5(); else releaseAll(); // 스토리 4 는 보기만 하는 이야기 (관문은 스스로 끝남)
  }
  C.run = budget => {
    const t0 = performance.now(); C.need = null; let n = 0;
    while (!C.need && performance.now() - t0 < budget) {
      try { observe(); if (C.need) break; drive(); if (C.need) break; } catch (e) { need({ k: 'fail', why: 'driver: ' + (e.stack || e) }); break; }
      tick(); afterTick(); n++;
    }
    const S = SS(cur());
    return { need: C.need, n, ev: C.ev.splice(0), gt: +C.gt.toFixed(2), story: cur(), beat: S ? S.beat : '', gate: S ? S.g || '' : '', locked: locked(), errs: G.errors.length, bad: C.bad.length, paused: !!G.paused };
  };
  C.state = () => ({ held: Object.keys(C.held).filter(k => C.held[k]), mb: C.mb, nKeys: C.nKeys, nMouse: C.nMouse, nMove: C.nMove, bad: C.bad.slice(), deaths: C.deaths, retries: C.retries, cr: C.cr, gt: C.gt });
  C.release = releaseAll;
  C.diag = () => { // 멈춤 · 실패 보고용: 지금 스토리의 플레이어 · 적 상태 (읽기만)
    const n = cur(), r = v => v && v.map ? v.map(x => +(+x).toFixed(2)) : v, o2 = { story: n, held: Object.keys(C.held).filter(k => C.held[k]), mb: C.mb, locked: locked() };
    try {
      if (n === 1 && G.fps.on) { const pl = G.fps.pl; Object.assign(o2, { p: r(pl.p), yaw: +pl.yaw.toFixed(2), kills: G.fps.S.kills, plate: G.fps.S.plate | 0, spare: G.fps.S.spare, live: G.fps.E().filter(e => !e.P.dead).map(e => r(e.P.p)) }); }
      if (n === 2 || n === 3 || n === 5) { const M = G['story' + n], me = M.me, S = M.S; Object.assign(o2, { p: r(me.p), yaw: +wrap(me.yaw).toFixed(2), pit: +me.pit.toFixed(2), beat: S.beat, g: S.g, walk: S.walk, mode: S.mode, cm: S.cm }); }
      if (n === 3) { const S3 = G.story3; o2.ko = r(S3.W.ko.p); o2.ki = S3.S.ki; o2.hp = Math.round(S3.me.hp); o2.foes = S3.E.filter(e => !e.P.dead).map(e => ({ k: e.k, st: e.st, p: r(e.P.p) })); o2.kn = S3.kn.n; o2.fl = S3.kn.fl.map(q => r(q.p)); }
      if (n === 5) { const S5 = G.story5, me = S5.me, ey = [me.p[0], me.p[1] + me.eh, me.p[2]]; o2.plate = S5.S.plate | 0; { const A = G.arms; o2.gun = [A.cur, A.mag, A.pool]; o2.drops = A.drops ? A.drops.list.map(q => r(q.p)) : []; } o2.foes = S5.E2.filter(e => !e.P.dead).map(e => { const h = PPeye(e.P); return { hench: !!e.hench, p: r(e.P.p), pose: e.P.pose, vis: e.P.vis, myLos: +(pray(ey, nrm(sub(h, ey)), len(sub(h, ey))) - len(sub(h, ey))).toFixed(2), theirLos: +(pray(h, nrm(sub(ey, h)), len(sub(ey, h))) - len(sub(ey, h))).toFixed(2), tg: !!e.tg }; }); }
    } catch (e) { o2.err = String(e); }
    return o2;
  };
  return 'ok';
}

/* ───────── Node 쪽 ───────── */
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const VERBOSE = !!opt('verbose', false), DT = +opt('dt', 1 / 60), WALL = +opt('wall', 20) * 60e3, STALL = +opt('stall', 240), CHOICE = opt('choice', 'execute') === 'refuse' ? 'refuse' : 'execute';
const OUT = path.resolve(String(opt('out', path.join(os.tmpdir(), 'skw-campaign'))));
const beatsOf = f => { const m = fs.readFileSync(path.join(SRC, f), 'utf8').match(/const BEATS\s*=\s*\[([^\]]*)\]/); return m ? m[1].match(/'([^']+)'/g).map(x => x.slice(1, -1)) : []; };
const BEATS = { 1: beatsOf('mod_story.js'), 2: beatsOf('mod_story2.js'), 3: beatsOf('mod_story3.js'), 4: beatsOf('mod_story4.js'), 5: beatsOf('mod_story5.js') };
const storyMods = () => { const s = fs.readFileSync(path.join(SRC, 'build.js'), 'utf8'), L = n => s.match(new RegExp(`const ${n} = \\[([^\\]]*)\\]`))[1].match(/'([^']+)'/g).map(x => x.slice(1, -1)); const N = L('NAVAL'); return L('ALL').filter(m => !N.includes(m)); };

function serve(root) {
  const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', png: 'image/png', css: 'text/css', gz: 'application/gzip' };
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      let f = path.join(root, u);
      if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
      if (!fs.existsSync(f) && path.basename(u) === 'clkky-opening.js') f = path.join(REPO, 'clkky-opening.js'); // 원시 build.js 결과(오프닝 <script> 가 남은 것)도 404 없이
      fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : d); });
    });
    s.listen(0, '127.0.0.1', () => { s.unref(); res(s.address().port); });
  });
}

module.exports = { pageDriver }; // 디버그 도구가 같은 드라이버를 쓰도록
if (require.main === module) (async () => {
  const W0 = Date.now(), wall = () => ((Date.now() - W0) / 1000).toFixed(0) + ' s';
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/^pt_.*\.png$/.test(f)) fs.rmSync(path.join(OUT, f));
  let bad = 0; const fails = [], say = (ok, m) => { if (!ok) { bad++; fails.push(m); } console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const log = (...a) => console.log(...a), vlog = (...a) => VERBOSE && console.log(...a);

  // 1) 게임 파일: 지금 소스로 스토리 게임 빌드 (PC판 · 자동 업데이트와 같은 build-story.js) · 또는 --from-build · --dev
  let root, page, kind;
  if (opt('dev', false)) {
    const mods = storyMods();
    root = REPO; page = `source/dev.html?mods=${mods.join(',')}&`; kind = `dev.html (스토리 빌드 모듈 ${mods.length}개: ${mods.join(',')})`;
  } else if (opt('from-build', false)) {
    const f = path.resolve(String(opt('from-build')));
    if (!fs.existsSync(f)) { console.error('없는 파일: ' + f); process.exit(2); }
    root = path.dirname(f); page = path.basename(f) + '?'; kind = 'build ' + f;
  } else {
    const t = Date.now(), b = require(path.join(REPO, 'desktop', 'scripts', 'build-story.js'))();
    const f = path.join(OUT, 'campaign_story.html'); fs.writeFileSync(f, b.html);
    root = OUT; page = 'campaign_story.html?'; kind = `build-story.js ${b.label} (내부 ${b.version}) · 오프닝 태그 ${b.openingRemoved}개 뺌 · ${((Date.now() - t) / 1000).toFixed(1)} s → ${f}`;
  }
  log(`게임: ${kind}`);
  log(`설정: dt ${DT.toFixed(4)} · 스토리 2 선택 ${CHOICE} · 진행 없음 한도 ${STALL} 게임초 · 전체 ${WALL / 60e3}분 · 출력 ${OUT}`);
  const PORT = await serve(root), URL = `http://127.0.0.1:${PORT}/${page}step&q=LOW&lang=ko&desktop`;

  const browser = await chromium.launch({ args: FLAGS });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); // 새 문맥 = 저장소 비어 있음 (처음 실행)
  const p = await ctx.newPage(), errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push('console.error ' + m.text().slice(0, 300)); else if (m.type() === 'warning' && VERBOSE) log('  [warn] ' + m.text().slice(0, 160)); });
  p.on('pageerror', e => errs.push('pageerror ' + (e.stack || e.message).slice(0, 400)));
  p.on('crash', () => errs.push('page crashed'));

  const EV = [], R = { stories: [], shots: [], shotNames: [], needs: {}, locks: 0, menus: 0, clicks: [] };
  let gtOff = 0, seg = 0, shotN = 0, done = false, fatal = '';
  const boot = async () => {
    await p.goto(URL); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
    const info = await p.evaluate(() => ({ dead: !!G.dead, mode: G.mode, label: G.LABEL, ver: G.VERSION, Q: G.Q && G.Q.name, mods: Object.keys(G.mods), has: ['story', 'story2', 'story3', 'story4', 'story5', 'credits', 'fps', 'arms', 'cabin', 'village', 'palace', 'ruins', 'grounds', 'desktop', 'people'].filter(k => !G[k]) }));
    await p.evaluate(pageDriver, { dt: DT, choice: CHOICE, stall: STALL, gt: gtOff, seg, reloaded: seg > 0, shots: Object.fromEntries(R.shotNames.map(n => [n, 1])) });
    await p.evaluate(() => { __cp.ticks(3); const im = document.querySelector('#ov img.lg'); return im && im.decode().catch(() => 0); });
    return info;
  };
  const shoot = async name => {
    await p.evaluate(() => __cp.frame());
    const f = path.join(OUT, `pt_${String(++shotN).padStart(2, '0')}_${name}.png`); await p.screenshot({ path: f }); R.shots.push(f);
    await p.evaluate(nm => { __cp.shots[nm] = 1; __cp.unsnap(); }, name); R.shotNames.push(name); vlog(`  [shot] ${path.basename(f)}`);
  };
  const home = () => p.evaluate(() => { const ov = document.getElementById('ov'), H = G.story.H, vis = e => e && e.style.display !== 'none' && getComputedStyle(e).visibility !== 'hidden';
    return { ov: getComputedStyle(ov).display, view: H.v, cf: H.cf, save: G.story.saved(), ls: localStorage.getItem('skw-campaign'), items: [...ov.querySelectorAll(H.cf ? 'div.cf [data-f]' : H.v === 'single' ? 'div.sp>[data-f]' : 'div.hm [data-f]')].filter(vis).map(b => b.classList[0] + (b.classList.contains('f') ? '*' : '')), ctl: ov.querySelector('.ct small').textContent, any: G.story.S.on || [2, 3, 4, 5].some(n => G['story' + n].on), end: document.getElementById('end').style.display, menu: G.desktop ? G.desktop.menu : '', music: G.sfx && G.sfx.mode ? G.sfx.mode() : '',
      cd: !!ov.querySelector('.hm .cd') && vis(ov.querySelector('.hm .cd')), df: vis(ov.querySelector('.sp .df')), dfv: (ov.querySelector('.sp .df b') || {}).textContent || '', // 크레딧 버튼 · 난이도 줄 (엔딩을 본 뒤에만)
      seen: G.story.seen(), ending: localStorage.getItem('skw-ending'), dls: localStorage.getItem('skw-diff'), diff: G.diff ? [G.diff.lv, G.diff.dmg, G.diff.aim, G.diff.re, G.diff.on ? 1 : 0] : null }; });
  const NORMAL = on => JSON.stringify(['normal', 1, 1, 1, on ? 1 : 0]); // 보통 · 배율 1 · 1 · 1 (on = 엔딩을 봐서 난이도가 열림)
  const locked0 = x => !x.cd && !x.df && x.seen === 0 && x.ending === null && x.dls === null && JSON.stringify(x.diff) === NORMAL(0); // 엔딩 전: 크레딧 · 난이도 없음 · 보통
  const realClick = async sel => { await p.click(sel, { timeout: 8000 }); R.clicks.push(sel); vlog(`  [click] ${sel}`); };

  // 2) 부팅 → 홈 (저장 없음) → 싱글 → 처음부터
  const info = await boot();
  say(!info.dead && info.mode === 'story' && !info.has.length, `부팅: mode ${info.mode} · ${info.label} (내부 ${info.ver}) · 그래픽 ${info.Q} · 모듈 ${info.mods.length}개${info.has.length ? ' · 없음 ' + info.has : ''}`);
  if (opt('dev', false)) { const want = storyMods(), got = await p.evaluate(() => [...document.scripts].map(s => (s.src.match(/mod_(\w+)\.js/) || [])[1]).filter(Boolean)); say(JSON.stringify(got) === JSON.stringify(want), `dev.html 모듈 = 스토리 빌드 모듈 (${got.length})`); }
  let h = await home();
  say(h.ov === 'grid' && h.view === 'home' && h.save === 0 && h.ls === null && !h.any && JSON.stringify(h.items) === '["sg*","mt"]' && locked0(h), `홈: 처음 실행 (저장 없음) · 싱글 · 멀티만 (크레딧 없음) · 난이도 보통 ×1 잠김 ${JSON.stringify(h)}`);
  await shoot('home_start');
  await realClick('#ov .sg'); await p.evaluate(() => __cp.ticks(2));
  h = await home();
  say(h.view === 'single' && JSON.stringify(h.items) === JSON.stringify(['nw*', 'bk']) && locked0(h), `싱글 칸: 난이도 줄 없음 · 이어하기 없음 · 처음부터(고름) · 뒤로 ${JSON.stringify(h.items)}`);
  await realClick('#ov .nw');
  if ((await home()).cf) { log('  처음부터 확인 → 시작'); await realClick('#ov .cy'); }
  const s1 = await p.evaluate(() => ({ on: G.story.S.on, beat: G.story.S.beat, save: G.story.saved(), ls: localStorage.getItem('skw-campaign'), ov: document.getElementById('ov').style.display }));
  say(s1.on && s1.beat === 'cruise' && s1.save === 1 && s1.ls === '1' && s1.ov === 'none', `처음부터 → 스토리 1 (${s1.beat}) · 저장 ${s1.save}`);

  // 3) 플레이: 페이지 안에서 한 프레임씩 · 실제 클릭이 필요하면 여기서
  let last = { gt: 0 }, lockFail = 0, lastLog = 0;
  const lockNow = async () => {
    const at = await p.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return e === G.canvas ? '' : (e ? e.tagName + '#' + e.id + '.' + e.className : 'null'); });
    if (at) { lockFail++; vlog(`  [lock] 화면 가운데가 캔버스가 아님: ${at}`); if (lockFail > 40) fatal = '포인터 고정 클릭 불가: 가운데 ' + at; await p.evaluate(() => __cp.ticks(1)); return; }
    await p.mouse.click(640, 360); R.locks++; await p.waitForTimeout(120); // 사람처럼: 누른 뒤 잠깐 (그 사이 브라우저가 이벤트를 처리)
    for (let i = 0; i < 30; i++) { if (await p.evaluate(() => document.pointerLockElement === G.canvas)) { lockFail = 0; return; } await p.waitForTimeout(50); }
    lockFail++; vlog('  [lock] 포인터 고정 안 됨 — 다시'); if (lockFail > 10) fatal = '포인터 고정이 계속 실패';
  };
  while (!done && !fatal) {
    if (Date.now() - W0 > WALL) { fatal = `전체 시간 한도 ${WALL / 60e3}분 초과`; break; }
    const r = await p.evaluate(b => __cp.run(b), 150);
    last = r;
    for (const e of r.ev) {
      EV.push(Object.assign({ seg }, e));
      const tag = `  t=${e.t.toFixed(1).padStart(7)} 벽 ${String(Math.round((e.wall - W0) / 1000)).padStart(4)}s S${e.k === 'story' ? e.to : e.story} ${e.k === 'story' ? '' : e.beat}`;
      if (e.k === 'story') log(`${tag} ▶ 스토리 ${e.to} 시작 (저장 ${e.save})`);
      else if (e.k === 'card') log(`${tag} ■ 장 넘김 카드 ${e.n} (저장 ${e.save}): ${e.text}`);
      else if (e.k === 'cardEnd') log(`${tag} □ 카드 ${e.n} 끝 ${e.dur} s → 스토리 ${e.next}`);
      else if (e.k === 'inWall') log(`${tag} [!] 적이 벽 · 기둥 안: ${e.kind}@${e.p.join(',')} (${e.off} m)`);
      else if (e.k === 'death') log(`${tag} ✝ 전사 (처치 ${e.kills}${e.spare != null ? ' · 예비 방탄판 ' + e.spare : ''})`);
      else if (e.k === 'credits' || e.k === 'creditsEnd') log(`${tag} ${e.k === 'credits' ? '♪ 엔딩 크레딧 시작 (저장 ' + e.save + ')' : '♪ 크레딧 끝 ' + e.dur + ' s ' + JSON.stringify(e.ends)}`);
      else if (e.k === 'beat') vlog(`${tag} · 장면 ${e.beat}`);
      else vlog(`${tag} · ${e.k} ${JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k]) => !['k', 't', 'wall', 'story', 'beat'].includes(k))))}`);
    }
    if (r.gt - lastLog > 60) { lastLog = r.gt; vlog(`  … t=${r.gt} 벽 ${wall()} S${r.story} ${r.beat} ${r.gate}`); }
    if (errs.length) { fatal = '페이지 오류: ' + errs[0]; break; }
    const nd = r.need; if (!nd) continue;
    R.needs[nd.k] = (R.needs[nd.k] || 0) + 1;
    if (nd.k === 'lock') await lockNow();
    else if (nd.k === 'click') {
      log(`  t=${r.gt.toFixed(1).padStart(7)} S${r.story} ${r.beat} 전사 카드 → '${nd.why}' 클릭`); await realClick(nd.sel);
      for (let i = 0; i < 20 && !(await p.evaluate(() => document.pointerLockElement === G.canvas)); i++) await p.waitForTimeout(30); // 버튼이 포인터 고정도 다시 요청함
    }
    else if (nd.k === 'shot') await shoot(nd.name);
    else if (nd.k === 'menu') { // 플레이어가 열지 않은 일시정지 메뉴 = 게임 버그로 기록 (실패) · 플레이어처럼 메뉴의 Enter(계속하기 — 건너뛰기 아님)로 닫고 계속
      R.menus++; const m = await p.evaluate(() => ({ lock: document.pointerLockElement === G.canvas, sel: (document.querySelector('#dk [data-a].sel') || {}).textContent || '' }));
      log(`  t=${r.gt.toFixed(1).padStart(7)} S${r.story} ${r.beat} [!] 열지 않은 일시정지 메뉴 (${nd.menu} · 포인터 고정 ${m.lock}) — 메뉴에서 Enter (${m.sel})`);
      if (R.menus === 1) await shoot('unexpected_pause');
      await p.keyboard.press('Enter'); await p.waitForTimeout(50);
      if (await p.evaluate(() => G.desktop.menu)) { fatal = '일시정지 메뉴가 닫히지 않음'; }
    }
    else if (nd.k === 'reload') {
      // 4) 중간 새로고침 → 이어하기 (실제 플레이어 경로: 2→3 카드 뒤 스토리 3 이 막 시작한 때)
      const pre = await p.evaluate(() => ({ save: G.story.saved(), ls: localStorage.getItem('skw-campaign'), beat: G.story3.S.beat, st: __cp.state() }));
      log(`  t=${r.gt.toFixed(1).padStart(7)} ⟳ 새로고침 (스토리 3 ${pre.beat} · 저장 ${pre.save})`);
      gtOff = pre.st.gt; seg = 1; R.preReload = pre;
      await boot();
      h = await home();
      say(h.ov === 'grid' && h.view === 'home' && h.save === 3 && h.ls === '3' && !h.any && JSON.stringify(h.items) === '["sg*","mt"]' && locked0(h), `새로고침 → 홈 · 저장 3 (${h.ls}) · 싱글 · 멀티만 (크레딧 없음 · 난이도 보통 잠김) ${JSON.stringify(h.items)}`);
      await shoot('home_after_reload');
      await p.keyboard.press('Enter'); await p.evaluate(() => __cp.ticks(2));
      h = await home();
      const ctl = await p.evaluate(() => { const t = G.story.CH[2][0], i = t.lastIndexOf(' · '); return i < 0 ? t : t.slice(0, i); });
      say(h.view === 'single' && JSON.stringify(h.items) === JSON.stringify(['ct*', 'nw', 'bk']) && h.ctl.replace(/\s+/g, ' ') === ctl && locked0(h), `Enter → 싱글 칸: 이어하기(고름) '${h.ctl}' · 처음부터 · 뒤로 (난이도 줄 없음)`);
      await p.keyboard.press('Enter');
      const s3 = await p.evaluate(() => ({ on: G.story3.on, beat: G.story3.S.beat, save: G.story.saved(), ov: document.getElementById('ov').style.display, s1: G.story.S.on }));
      say(s3.on && s3.beat === 'meet' && s3.save === 3 && s3.ov === 'none' && !s3.s1, `Enter(이어하기) → 스토리 3 처음(${s3.beat}) · 저장 ${s3.save}`);
    }
    else if (nd.k === 'final') {
      // 5) 끝 카드 → 처음 화면
      const fc = await p.evaluate(() => { const e = document.getElementById('end'); return { text: e.innerText.replace(/\s+/g, ' ').trim(), btn: [...e.querySelectorAll('button')].map(b => b.textContent), save: G.story.saved(), ls: localStorage.getItem('skw-campaign'), ends: G.credits.D.ends.slice(), maxFF: G.credits.D.maxFF, len: G.credits.K.len }; });
      R.final = fc;
      say(/스토리 5 — 끝/.test(fc.text) && JSON.stringify(fc.btn) === JSON.stringify(['처음 화면']) && fc.save === 0 && fc.ls === null, `끝 카드: '${fc.text}' · 버튼 ${JSON.stringify(fc.btn)} · 저장 ${fc.save}`);
      await realClick('#end button'); await p.evaluate(() => __cp.ticks(3));
      h = await home();
      say(h.ov === 'grid' && h.view === 'home' && !h.any && h.end === 'none' && h.save === 0 && h.ls === null, `처음 화면 → 홈 (저장 없음) ${JSON.stringify({ ov: h.ov, view: h.view, end: h.end, music: h.music })}`);
      say(JSON.stringify(h.items) === '["sg*","mt","cd"]' && h.cd && h.seen === 1 && h.ending === '1' && JSON.stringify(h.diff) === NORMAL(1), `엔딩 뒤 홈: 싱글 · 멀티 · 크레딧 (엔딩 본 표시 ${h.ending}) · 난이도 ${JSON.stringify(h.diff)} ${JSON.stringify(h.items)}`);
      await shoot('home_final');
      await p.keyboard.press('Enter'); await p.evaluate(() => __cp.ticks(2));
      h = await home();
      say(h.view === 'single' && JSON.stringify(h.items) === JSON.stringify(['df', 'nw*', 'bk']) && h.df && h.dfv === '보통' && JSON.stringify(h.diff) === NORMAL(1) && h.dls === null && h.save === 0 && h.ls === null,
        `엔딩 뒤 싱글 칸: 난이도 ◂ ${h.dfv} ▸ · 이어하기 없음 · 처음부터(고름) · 뒤로 · 저장 없음 · 보통 = 1 · 1 · 1 ${JSON.stringify({ items: h.items, diff: h.diff })}`);
      await shoot('single_final');
      done = true;
    }
    else if (nd.k === 'stall' || nd.k === 'fail') { fatal = nd.why; R.diag = await p.evaluate(() => __cp.diag()).catch(e => String(e)); log('  상태: ' + JSON.stringify(R.diag)); await shoot(nd.k === 'stall' ? 'stall' : 'fail').catch(() => 0); }
  }
  const st = await p.evaluate(() => Object.assign(__cp.state(), { errors: G.errors.slice(), lost: G.lostWhy || '', s5: G.story5 && G.story5.D ? { beats: G.story5.D.beats, lines: G.story5.D.lines.length, b1: G.story5.D.b1, b2: G.story5.D.b2, b3: G.story5.D.b3, kshot: G.story5.D.kshot, deaths: G.story5.D.deaths, tkMin: G.story5.D.tkMin } : null })).catch(e => ({ err: String(e) }));
  if (fatal) { say(false, '진행 중단: ' + fatal + ` (t=${last.gt} S${last.story} ${last.beat} ${last.gate})`); await shoot('stop').catch(() => 0); }

  // 6) 판정: 스토리 순서 · 장면 · 장 넘김 카드 · 저장 · 크레딧 · 오류 · 건너뛰기 없음
  const starts = EV.filter(e => e.k === 'story' && e.to).map(e => e.to);
  say(JSON.stringify(starts) === JSON.stringify([1, 2, 3, 3, 4, 5]), `스토리 순서 1→2→3(새로고침 · 이어하기 3)→4→5: ${starts.join('→')}`);
  for (const n of [1, 2, 3, 4, 5]) {
    const evs = EV.filter(e => e.story === n && (n !== 3 || e.seg === 1)), beats = evs.filter(e => e.k === 'beat').map(e => e.beat), first = [...new Set(beats)];
    const exp = BEATS[n].filter(b => !(n === 2 && b === (CHOICE === 'execute' ? 'refuse' : 'execute')));
    const t0 = (EV.find(e => e.k === 'story' && e.to === n && (n !== 3 || e.seg === 1)) || {}), t1 = (EV.find(e => e.k === 'story' && e.to === n + 1) || EV.find(e => e.k === 'creditsEnd' && n === 5) || {});
    const deaths = EV.filter(e => e.k === 'death' && e.story === n && (n !== 3 || e.seg === 1)).length;
    R.stories.push({ n, beats, game: t1.t != null && t0.t != null ? +(t1.t - t0.t).toFixed(1) : null, wall: t1.wall && t0.wall ? +((t1.wall - t0.wall) / 1000).toFixed(1) : null, deaths });
    log(`스토리 ${n}: ${beats.join(' → ')}  (게임 ${R.stories[n - 1].game} s · 벽 ${R.stories[n - 1].wall} s · 전사 ${deaths})`);
    say(JSON.stringify(first) === JSON.stringify(exp), `스토리 ${n} 장면 전부 차례대로 (${exp.length}개${n === 2 ? ' · ' + CHOICE : ''})${JSON.stringify(first) === JSON.stringify(exp) ? '' : ' 기대 ' + exp.join(',') + ' / 실제 ' + first.join(',')}`);
  }
  const cards = EV.filter(e => e.k === 'card'), cardEnds = EV.filter(e => e.k === 'cardEnd');
  for (const n of [1, 2, 3, 4]) {
    const c = cards.find(e => e.n === n), ce = cardEnds.find(e => e.n === n);
    const nx = await p.evaluate(k => { const t = G.story.CH[k][0], i = t.lastIndexOf(' · '); return i < 0 ? t : t.slice(0, i); }, n).catch(() => '');
    say(!!c && !!ce && c.text.includes(`스토리 ${n} — 끝`) && c.text.includes(nx) && c.save === n + 1 && c.ls === String(n + 1) && ce.dur >= 3.9 && ce.dur <= 4.2 && ce.next === n + 1,
      `장 넘김 카드 ${n}→${n + 1}: ${c ? `저장 ${c.save} · ${ce ? ce.dur + ' s' : '끝 없음'} · '${c.text.slice(0, 60)}…'` : '안 나옴'}`);
  }
  const s1card = cards.find(e => e.n === 1); say(!!s1card && /사살한 북한군 50 \/ 50/.test(s1card.text), `스토리 1 카드: 사살한 북한군 50 / 50`);
  const cr = EV.find(e => e.k === 'credits'), cre = EV.find(e => e.k === 'creditsEnd');
  say(!!cr && cr.save === 0 && cr.ls === null && cr.from === 's5', `크레딧 시작 때 이어하기 기록 지움 (저장 ${cr && cr.save} · ${cr && cr.from})`);
  say(!!cr && cr.seen === 1 && cr.end === '1' && JSON.stringify(cr.diff) === NORMAL(1) && !EV.some(e => e.k === 'seenEarly'), `엔딩 본 표시는 스토리 5 가 크레딧으로 넘어갈 때 켜짐 (그 전에는 없음) · 난이도 열림 · 보통 ${cr ? JSON.stringify({ seen: cr.seen, end: cr.end, diff: cr.diff }) : ''}${EV.some(e => e.k === 'seenEarly') ? ' 일찍 켜짐 ' + JSON.stringify(EV.find(e => e.k === 'seenEarly')) : ''}`);
  { const ss = EV.filter(e => e.k === 'story' && e.to), bad2 = ss.filter(e => e.seen !== 0 || e.end !== null || e.dls !== null || JSON.stringify(e.diff) !== NORMAL(0)), db = EV.find(e => e.k === 'diffBad');
    say(ss.length > 0 && !bad2.length && !db, `난이도: 캠페인 내내 보통 × 1 · 1 · 1 (스토리 시작 ${ss.length}번 · 엔딩 전에는 잠김 · 매 프레임 확인)${bad2.length ? ' ' + JSON.stringify(bad2.map(e => [e.to, e.seen, e.end, e.diff])) : ''}${db ? ' 바뀜 ' + JSON.stringify(db) : ''}`); }
  const secs = cre ? cre.secs.length : 0, seen = cre ? Object.keys(cre.seen).length : 0;
  say(!!cre && cre.ends && cre.ends.skip === 0 && cre.ends.t >= 82 && cre.dur >= 82 && secs > 0 && seen === secs && st.cr && st.cr.ff === 1 && R.final && R.final.maxFF === 1,
    `엔딩 크레딧 끝까지 (건너뛰기 없음 · 1배속): ${cre ? `${cre.dur} s · ${JSON.stringify(cre.ends)} · 구역 ${seen}/${secs} 화면에 들어옴` : '없음'}`);
  if (cre) vlog('  크레딧 구역 (처음 보인 크레딧 시각): ' + cre.secs.map((s, i) => `${s}@${cre.seen[i]}`).join(' · '));
  say(!!st.s5 && st.s5.b1.kills >= 100 && st.s5.b1.sd >= 12 && !st.s5.b1.forced && st.s5.b2.kills >= 25 && st.s5.b3.kills >= 2 && st.s5.kshot && st.s5.kshot.auto === 0,
    `스토리 5 전투: 1번째 ${st.s5 && st.s5.b1.kills}명 · 구조물 ${st.s5 && st.s5.b1.sd} (강제 ${st.s5 && st.s5.b1.forced}) · 2번째 ${st.s5 && st.s5.b2.kills} (아군 ${st.s5 && st.s5.b2.ally}) · 3번째 ${st.s5 && st.s5.b3.kills} · K7 ${JSON.stringify(st.s5 && st.s5.kshot)}`);
  say(!st.bad || !st.bad.length, `건너뛰기 · 빨리 감기 키를 보낸 적 없음 ${st.bad && st.bad.length ? JSON.stringify(st.bad.slice(0, 5)) : ''}`);
  say(!errs.length && st.errors && !st.errors.length, `오류 없음 (pageerror · console.error · G.errors)${errs.length || (st.errors && st.errors.length) ? ' ' + JSON.stringify(errs.concat(st.errors || []).slice(0, 4)) : ''}`);
  say(!R.menus, `예상 밖 일시정지 메뉴 없음 (${R.menus})`);
  const inW = EV.filter(e => e.k === 'inWall');
  say(!inW.length, `적이 벽 · 기둥 안에 서 있지 않음 (주석궁 실내 · 2초 넘게)${inW.length ? ' ' + inW.map(e => `S${e.story} ${e.beat} ${e.kind}@${e.p.join(',')} (${e.off} m 안)`).join(' · ') : ''}`);
  const deaths = EV.filter(e => e.k === 'death');
  log(`전사 ${deaths.length}번${deaths.length ? ': ' + deaths.map(e => `S${e.story} ${e.beat}@${e.t}`).join(' · ') : ''} · 포인터 고정 클릭 ${R.locks} · 실제 클릭 ${R.clicks.length} · 키 ${st.nKeys} · 마우스 버튼 ${st.nMouse} · 마우스 이동 ${st.nMove}`);
  log(`게임 시간 ${st.gt != null ? st.gt.toFixed(1) : '?'} s · 벽 ${wall()} · 스크린숏 ${R.shots.length}개 (${OUT})`);
  fs.writeFileSync(path.join(OUT, 'campaign_result.json'), JSON.stringify({ pass: !bad, fails, diag: R.diag, kind, dt: DT, choice: CHOICE, stories: R.stories, final: R.final, preReload: R.preReload && { save: R.preReload.save, beat: R.preReload.beat }, needs: R.needs, locks: R.locks, clicks: R.clicks, state: st, shots: R.shots, events: EV, wallS: (Date.now() - W0) / 1000 }, null, 1));
  await browser.close();
  log(bad ? `\n실패 ${bad}개:\n  ${fails.join('\n  ')}` : '\n전체 통과: 스토리 1~5 · 엔딩 크레딧 · 끝 카드 · 처음 화면 (크레딧 · 난이도 열림) (건너뛰기 없음)');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
