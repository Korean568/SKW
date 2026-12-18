'use strict';
{ /* ═══ TOUCH — 휴대폰·태블릿 터치 조작 (스토리 게임 · 안드로이드 앱) ═══
     켜지는 경우: 주소에 ?touch · window.skwDesktop.platform 이 'android' · 'ios'(앱) · 주 입력이 손가락(pointer:coarse)인 기기. 그 밖에는 아무 것도 하지 않음.
     방식: 스토리 모듈을 고치지 않고 입력을 흉내 낸다 — 가상 조이스틱 → W/A/S/D(+Shift) 키 이벤트, 화면 밀기 → mousemove(movementX/Y),
     버튼 → mousedown/up · 키 · 휠. 포인터 고정은 "항상 고정됨"으로 보이게 해서 PC용 안내·자동 일시정지가 끼어들지 않게 한다.
     시점 감도는 mod_desktop 이 MouseEvent.movementX/Y 에 거는 배율을 그대로 탄다. */
  const D = window.skwDesktop;
  let coarse = false; try { coarse = matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 0; } catch (e) { }
  const app = !!(D && /^(android|ios)$/.test(D.platform)); // 휴대폰 · 태블릿 앱 (가로 고정 · 늘 전체 화면)
  const on = G.mode === 'story' && (G.params.has('touch') || app || coarse);
  const T = G.touch = { on };
  if (on) {
    const $ = id => document.getElementById(id), now = () => performance.now();
    document.documentElement.classList.add('touch');
    { // 화면 확대 금지 · 노치까지 그리기 (template.html 과 같은 값 — dev.html 등 다른 껍데기에서도 맞춤)
      const m = document.querySelector('meta[name=viewport]');
      m && m.setAttribute('content', 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover');
    }

    /* ── 성능: 휴대폰은 화면 밀도가 높고 메모리가 적다 → 10단계 모두 내부 해상도(화소 예산 maxPx)를 묶음 (동적 해상도는 그대로 동작)
          Very Low ≈ 960×540 · Medium ≈ 1280×720 · High ≈ 1740×975 · Ultra ≈ 2270×1280 — 수동으로 Ultra 를 골라도 1000만 화소 버퍼는 만들지 않음.
          dprCap 1.5~2: 낮은 등급도 화면 밀도를 조금 살리고(예전 LOW 와 같은 1.5) 높은 등급도 2 를 넘지 않게. 그림자 맵은 4096² 까지 (8192² 깊이 = 256MB) ── */
    const PX = [5.2e5, 6.2e5, 7.6e5, 9.3e5, 1.1e6, 1.35e6, 1.7e6, 2.1e6, 2.5e6, 2.9e6];
    for (const P of G.TIERS) {
      P.dprCap = G.clamp(P.dprCap, 1.5, 2); P.maxPx = Math.min(P.maxPx, PX[P.tier - 1]);
      if (P.shadowRes > 4096) P.shadowRes = 4096;
      if (P.csm > 1 && P.shadowRes > 2048) P.shadowRes = 2048; // 엔진 3: 단계 그림자(CSM)는 단계마다 맵 하나 (깊이 + 색 ≈ 8 B/화소) → 단계당 2048² (4단계 ≈ 134MB)
      if (P.texMax > 1024) P.texMax = 1024; // 엔진 3: 텍스처 풀기 상한 (휴대폰 메모리)
      if (P.envRes > 256) P.envRes = 256; // 엔진 3: 환경 반사(PMREM) 크기
    }
    // 자동 선택은 Medium(4단계)까지 — 그 위는 설정 · 성능 알약에서 직접 고를 때만 (G.tierCap 은 수동 선택을 막지 않음)
    G.tierCap = Math.min(G.tierCap, 4);
    // GPU 이름: 모바일 GPU(Adreno · Mali · PowerVR · Xclipse · Apple GPU …)와 이름을 모르는 기기는 Very Low(1단계)로 시작 (안드로이드 앱 · iPhone 웹)
    const MOB = /adreno|mali|immortalis|powervr|xclipse|maleoon|apple gpu|apple a\d|qualcomm|\barm\b|imgtec|imagination|samsung|valhall|bifrost|midgard|videocore|tegra/;
    const gm = G.mods.gpu;
    if (gm && gm.detect) {
      const det = gm.detect;
      gm.detect = async function (...a) {
        const i = await det.apply(this, a);
        if (MOB.test((i.name + ' ' + i.vendor + ' ' + i.arch).toLowerCase()) || i.nameTier === '?') { i.mobile = 1; i.nameTier = 'LOW'; i.tier = G.TIER_NAMES[0]; i.tierN = i.detN = 1; }
        return i;
      };
    }

    /* ── 포인터 고정 흉내: 터치에는 커서가 없다 → 항상 캔버스에 고정된 것으로 보이게 (변경 이벤트 없음 = 자동 일시정지 없음) ── */
    try {
      Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => G.canvas || $('c') });
      document.exitPointerLock = () => { };
    } catch (e) { }

    /* ── 가짜 입력 ── */
    const held = {}; let taps = [], rx = 0, ry = 0;
    const key = (code, v) => {
      v = !!v; if (!!held[code] === v) return; held[code] = v;
      document.dispatchEvent(new KeyboardEvent(v ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code.replace(/^Key|^Digit/, '').toLowerCase(), bubbles: true, cancelable: true }));
    };
    const tap = code => { key(code, 0); key(code, 1); taps.push([code, G.frame + 2, now() + 140]); }; // 두 프레임 이상 눌렀다 뗌
    const mev = (type, o) => (G.canvas || document).dispatchEvent(new MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, view: window }, o)));
    const LOOK = 1.6; // 손가락 1px = 마우스 1.6px
    const look = (dx, dy) => { // 정수 픽셀로 보내고 나머지는 다음 이벤트로
      rx += dx * LOOK; ry += dy * LOOK; const mx = Math.trunc(rx), my = Math.trunc(ry); rx -= mx; ry -= my;
      if (mx || my) mev('mousemove', { movementX: mx, movementY: my, buttons: 1 });
    };
    const tog = { aim: 0, crouch: 0 }; let firing = 0;
    const setAim = v => { v = v ? 1 : 0; if (tog.aim === v) return; tog.aim = v; mev(v ? 'mousedown' : 'mouseup', { button: 2, buttons: v ? 2 : 0 }); };
    const setCrouch = v => { tog.crouch = v ? 1 : 0; key('KeyC', v); };
    const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'];
    const stick = (dx, dy, len) => { // 8방향 · 끝까지 밀면 달리기 (사격·조준 중에는 걷기: 달리면 쏠 수 없으므로)
      const act = len > 10, nx = act ? dx / len : 0, ny = act ? dy / len : 0;
      key('KeyW', ny < -.38); key('KeyS', ny > .38); key('KeyA', nx < -.38); key('KeyD', nx > .38);
      key('ShiftLeft', act && len >= R * .9 && !firing && !tog.aim);
    };
    function release(all) { // 손을 뗀 것으로 — all: 메뉴가 열릴 때(전부) · 아니면 장면이 바뀔 때(사격·조준·앉기만, 조이스틱은 이동이 이어지면 유지)
      if (firing) { firing = 0; mev('mouseup', { button: 0 }); }
      setAim(0); tog.crouch = 0; key('KeyC', 0); taps = taps.filter(p => (key(p[0], 0), 0)); wpn.on = 0; wpn.open && picker(0);
      if (all || !C.move) { for (const k of MOVE) key(k, 0); if (joy) { joy.role = 'none'; joy = null; } ui && (ui.joy.style.display = 'none'); }
      if (all) { for (const k in held) held[k] && key(k, 0); for (const s of tt.values()) { s.el && s.el.classList.remove('dn'); s.role = 'none'; } }
    }

    /* ── 지금 장면: 어떤 조작이 필요한가 ── */
    const C = { n: 0, menu: 0, move: 0, look: 0, set: '' };
    function ctx() {
      const d = G.desktop, s1 = G.story && G.story.S, f = G.fps;
      C.n = s1 && s1.on ? 1 : [2, 3, 4, 5].find(n => G['story' + n] && G['story' + n].on) || 0;
      C.menu = d && d.menu || G.paused ? 1 : 0; C.move = C.look = 0; C.set = ''; C.x = null;
      if (!C.n && T.ext) { // 다른 게임(제 3차 한국전쟁)이 지금 장면을 알려 줌: T.ext() → {n, move, look, set, use} 또는 null (SKW 에는 없음)
        let x = null; try { x = T.ext(); } catch (e) { G.err('[touch] ' + e); }
        if (x && x.n) { C.n = x.n; C.x = x; if (!C.menu) { C.move = x.move ? 1 : 0; C.look = x.look ? 1 : 0; C.set = x.set || ''; } return C; }
      }
      if (C.menu || !C.n) return C;
      if (C.n === 1) {
        if (f && f.on) { if (!f.bot && !f.S.dead) { C.move = C.look = 1; C.set = 'fps'; } }
        else if (s1.beat !== 'end') C.look = 1;
        return C;
      }
      const S = G['story' + C.n].S, fp = S.cm === 'fp', bot = G['story' + C.n].bot;
      if (S.beat === 'end' || S.dead || S.g === 'choice') return C;
      if (C.n === 5) { // 스토리 5: 헬기 문 기관총(s5g) · 걸어서 전투(s5) · 결말 K7 한 발(s5k) — 컷신은 둘러보기만
        const m = S.mode; C.look = /^(fp|ride|gun|chute)$/.test(S.cm) ? 1 : 0; C.move = m === 'foot' && S.walk && !bot ? 1 : 0;
        C.set = bot ? '' : m === 'gun' ? 's5g' : m === 'foot' ? 's5' : m === 'k7' ? 's5k' : ''; return C;
      }
      C.look = fp ? 1 : 0;
      if (C.n === 4) { C.move = fp && !bot ? 1 : 0; C.set = C.move ? (S.mode === 'foot' ? 's5' : 's4') : ''; } // 스토리 4 착륙장 방어(1.06): 걸어서 전투 = 스토리 5 와 같은 버튼 묶음
      else { C.move = S.walk && fp && !bot ? 1 : 0; C.set = C.move ? (C.n === 3 ? (S.ko ? 's5' : S.arm ? 's3f' : 's3') : 's2') : ''; } // 스토리 3 고혁명 조작(1.06): 권총 = 걸어서 전투 버튼 묶음 (s5)
      return C;
    }
    const shown = e => e && e.style.display === 'block' && e.textContent;

    /* ── 버튼: [이름, 글자, 보이는 장면, 오른쪽, 아래(또는 t = 위), 크기] ── */
    const BTN = [
      ['fire', '사격', 'fps s5 s5g s5k tk', 22, 48, 82], ['aim', '조준', 'fps s2 s4 s5 s5g tk', 116, 20, 62], ['reload', '장전', 'fps s2 s4 s5 tk', 120, 92, 58], ['crouch', '앉기', 'fps s5 tk', 26, 142, 58], // tk = 제 3차 한국전쟁 걸어서 조작 (T.ext)
      ['plate', '방탄', 'fps s5 s5g', 100, 162, 58], ['use', '줍기', 'fps s4 s5 tk', 192, 74, 62], ['weapon', '무기', 'fps s2 s4 s5 tk', 132, 't40', 52], ['scope', '스코프', 'fps s5', 188, 't40', 52],
      ['mode', '모드', 'fps s5', 244, 't40', 52], // 사격 모드 (B) — 스토리 2·4 는 방아쇠가 늘 잠김(쏠 수 없음) → 사격 · 모드 버튼 없음
      ['act', '사용', 's2', 26, 60, 78], ['stab', '단검', 's3f', 22, 48, 82], ['toss', '투척', 's3f', 118, 24, 64], ['grab', '줍기', 's3 s3f', 122, 100, 60],
      ['jump', '점프', 'fps s2 s3 s3f s4 s5 tk', 196, 150, 58], // 점프 (Space) — 걸어서 조작하는 장면만 · 오른쪽 무리의 왼쪽 위 (줍기 · 방탄 · 장전 · 스토리 4 의 옮긴 줍기와 겹치지 않음)
    ];
    const DOWN = { // 누를 때
      fire() { firing = 1; key('ShiftLeft', 0); mev('mousedown', { button: 0, buttons: 1 }); },
      stab() { mev('mousedown', { button: 0, buttons: 1 }); mev('mouseup', { button: 0 }); },
      aim() { setAim(!tog.aim); }, crouch() { if (held.ShiftLeft && !tog.crouch && (C.set === 'fps' || C.set === 'tk' || C.set === 's5') && !(G.arms && G.arms.bound && G.arms.view.nosprint)) tap('KeyC'); else setCrouch(!tog.crouch); }, // G1 (G2: s5 = 스토리 3 고혁명 · 4 · 5 걸어서 전투도): 조이스틱을 끝까지 밀어 달리는 중 = 슬라이딩 (C 를 잠깐 — 끝나면 계속 달림) · 아니면 앉기 켜고 끄기
      reload() { tap('KeyR'); }, use() { tap('KeyE'); }, act() { tap('KeyE'); }, grab() { tap('KeyE'); }, plate() { tap('KeyF'); }, scope() { tap('KeyT'); }, toss() { tap('KeyQ'); },
      mode() { tap('KeyB'); },
      jump() { G.foot && tap('Space'); }, // 지금 걸어서 조작 중일 때만 (아니면 Space 가 빨리 감기 · 건너뛰기가 됨 — 스토리 4)
      weapon() { wpn.t0 = now(); wpn.on = 1; }, // 무기: 뗄 때 정함 — 짧게(.35초 안) = 다음 무기(휠) · 누르고 있기(.45초) = 4칸 고르기
      ws1() { pickSlot(1); }, ws2() { pickSlot(2); }, ws3() { pickSlot(3); }, ws4() { pickSlot(4); },
      pause() { G.desktop && G.desktop.pause(); sync(); },
    };
    const UP = {
      fire() { if (firing) { firing = 0; mev('mouseup', { button: 0 }); } },
      weapon(s) {
        wpn.on = 0;
        if (wpn.open) { const c = s && s.over; if (c) pickSlot(+c.dataset.a.slice(2)); return; } // 고르기가 열린 채 손가락을 칸 위에서 떼면 그 칸 (아니면 열어 둠 → 칸을 톡)
        if (now() - wpn.t0 < 350) (G.canvas || document).dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true }));
      },
    };
    /* ── 무기 고르기 (1.12 4칸: 1 소총 (비면 숨김) · 2 권총 · 기관단총 · 3 아무 총 (비면 주먹) · 4 유틸리티 — 고른 4 를 다시 톡 = 다음 유틸리티) — 무기 버튼을 .45초 누르면 그 아래에 열림, 칸을 누르면 Digit1~4 ── */
    const wpn = { on: 0, t0: 0, open: 0, t: 0 };
    const armsW = () => G.arms && G.arms.bound && G.arms.inv ? G.arms : null;
    function picker(v) {
      if (!ui || !ui.wp) return; v = v ? 1 : 0;
      if (v) { // 칸 이름은 짧은 이름(K2C1 · RPG-7 · 주먹 · '수류탄 ×2' …) — 빈 칸은 '빈 칸' · 빈 1번 칸은 숨김
        const A = armsW(); if (!A) v = 0;
        else if (A.slots) A.slots().forEach((q, i) => { const b = ui.ws[i]; if (!b) return; b.style.display = q.hide ? 'none' : ''; b.firstChild.textContent = String(i + 1); b.lastChild.textContent = q.t === '—' ? '빈 칸' : q.t; b.classList.toggle('on', !!q.on); b.classList.toggle('no', !!q.no); });
        else ui.ws.forEach((b, i) => { const k = A.inv.slot[i], w = k && A.W[k]; b.firstChild.textContent = String(i + 1); b.lastChild.textContent = w ? w.sh : '빈 칸'; b.classList.toggle('on', i === A.inv.cur); b.classList.toggle('no', !w); });
      }
      wpn.open = v; wpn.t = now(); ui.wp.classList.toggle('v', !!v); ui.weapon.classList.toggle('on', !!v);
      if (!v) for (const b of ui.ws) b.classList.remove('dn');
    }
    function pickSlot(n) { // 1.12: 고를 수 있는 칸만 (A.slots) · 이미 든 4번을 톡 = 다음 유틸리티 → 고르기를 열어 둔 채 이름만 새로
      const A = armsW(), q = A && A.slots ? A.slots()[n - 1] : null, ok = A && (q ? !q.no && !q.hide : A.inv.slot[n - 1]);
      if (ok) tap('Digit' + n);
      if (ok && q && n === 4 && q.on) { setTimeout(() => wpn.open && picker(1), 160); return; }
      picker(0);
    }
    const DRAG = { fire: 1, stab: 1 }; // 누른 손가락을 밀면 시점도 같이 움직임

    /* ── 터치 추적 (여러 손가락: 이동 + 시점 + 사격 동시) ── */
    const tt = new Map(), R = 54; let joy = null, ui = null, lastT = -1e9, audio = 0;
    const surface = e => e && (e.tagName === 'CANVAS' || e === document.body || e === document.documentElement || e === G.ui || e.id === 'tc');
    function tstart(e) {
      lastT = now(); let used = 0;
      for (const t of e.changedTouches) {
        const el = t.target, b = el.closest && el.closest('#tc [data-a]'), pk = el.closest && el.closest('#pr,#pa,#s2p,#s3p,#whp,#s5p,#s5a');
        if (wpn.open && !(b && /^(ws\d|weapon)$/.test(b.dataset.a))) picker(0); // 고르기 밖을 누르면 닫힘
        const s = { x: t.clientX, y: t.clientY, role: '' };
        if (b) { s.role = 'btn'; s.a = b.dataset.a; b.classList.add('dn'); s.el = b; DOWN[s.a] && DOWN[s.a](); }
        else if (el.id === 'sk') { s.role = 'skip'; s.el = el; s.k = G.foot ? 'Tab' : 'Space'; el.classList.add('dn'); key(s.k, 0); key(s.k, 1); } // 한 번 = 건너뛰기, 누르고 있으면 빨리 감기 (걸어서 조작 중이면 Space = 점프 → Tab — 스토리 4 의 1인칭)
        else if (pk && pk.dataset.k) { s.role = ctx().look ? 'look' : 'none'; s.pk = pk.dataset.k; s.t0 = now(); s.d = 0; } // 프롬프트: 짧게 톡 = 실행 · 밀면 시점 (화면 가운데에 있어 둘러보다 잘못 누르지 않게)
        else if (surface(el)) {
          ctx();
          if (C.move && !joy && t.clientX < innerWidth * .4) { s.role = 'joy'; joy = s; ui.joy.style.display = 'block'; ui.joy.style.transform = `translate(${s.x}px,${s.y}px)`; ui.knob.style.transform = ''; }
          else s.role = C.look ? 'look' : 'none';
        } else continue; // 메뉴 · 타이틀 버튼 등: 브라우저 기본 동작(click)에 맡김
        tt.set(t.identifier, s); used = 1;
      }
      if (used && e.cancelable) e.preventDefault();
    }
    function tmove(e) {
      let used = 0;
      for (const t of e.changedTouches) {
        const s = tt.get(t.identifier); if (!s) continue; used = 1;
        if (s.role === 'joy') {
          let dx = t.clientX - s.x, dy = t.clientY - s.y, len = Math.hypot(dx, dy);
          if (len > R * 1.35) { const k = (len - R * 1.35) / len; s.x += dx * k; s.y += dy * k; dx = t.clientX - s.x; dy = t.clientY - s.y; len = R * 1.35; ui.joy.style.transform = `translate(${s.x}px,${s.y}px)`; } // 손가락을 따라옴
          const c = Math.min(1, R / (len || 1)); ui.knob.style.transform = `translate(${dx * c}px,${dy * c}px)`;
          ctx().move ? stick(dx, dy, len) : stick(0, 0, 0);
        } else if (s.role === 'btn' && s.a === 'weapon' && wpn.open) { // 누른 채 칸 위로 밀기
          const o = document.elementFromPoint(t.clientX, t.clientY), c = o && o.closest && o.closest('#tcw [data-a]');
          if (s.over !== c) { s.over && s.over.classList.remove('dn'); s.over = c; c && c.classList.add('dn'); }
        } else if (s.role === 'look' || s.role === 'btn' && DRAG[s.a]) { s.d = (s.d || 0) + Math.hypot(t.clientX - s.x, t.clientY - s.y); if (ctx().look) look(t.clientX - s.x, t.clientY - s.y); s.x = t.clientX; s.y = t.clientY; }
        else if (s.pk) { s.d += Math.hypot(t.clientX - s.x, t.clientY - s.y); s.x = t.clientX; s.y = t.clientY; }
      }
      if (used && e.cancelable) e.preventDefault();
    }
    function tend(e) {
      lastT = now(); let used = 0;
      // 첫 터치에 소리 켜기: touchend 처리 안에서 AudioContext 를 만들고 resume() (G.sfx.init) — Safari 는 사용자 제스처 안에서만 소리를 풀어 줌.
      //   그 뒤 끊김(전화 · 잠금 · 앱 전환)은 mod_audio 가 다음 touchend · click 에서 resume() 으로 다시 켬
      if (!audio && G.sfx && G.sfx.init) { audio = 1; try { G.sfx.init(); } catch (x) { audio = 0; } }
      for (const t of e.changedTouches) {
        const s = tt.get(t.identifier); if (!s) continue; tt.delete(t.identifier); used = 1;
        if (s.role === 'joy') { joy = null; ui.joy.style.display = 'none'; for (const k of MOVE) key(k, 0); }
        if (s.role === 'btn') { s.el.classList.remove('dn'); UP[s.a] && UP[s.a](s); }
        if (s.role === 'skip') { s.el.classList.remove('dn'); key(s.k, 0); }
        if (s.pk && e.type === 'touchend' && s.d < 14 && now() - s.t0 < 600 && !ctx().menu) tap(s.pk);
      }
      if (used && e.cancelable) e.preventDefault();
    }
    const opt = { capture: true, passive: false };
    addEventListener('touchstart', tstart, opt); addEventListener('touchmove', tmove, opt); addEventListener('touchend', tend, opt); addEventListener('touchcancel', tend, opt);
    // 터치 뒤에 브라우저가 만들어 보내는 마우스 이벤트(탭 = 좌클릭)는 게임에 닿지 않게 — 버튼의 click 은 그대로 동작
    for (const k of ['mousedown', 'mouseup', 'mousemove'])
      addEventListener(k, e => { if (e.isTrusted && (now() - lastT < 900 || e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) e.stopPropagation(); }, true);
    for (const k of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(k, e => e.preventDefault(), { capture: true, passive: false });
    addEventListener('blur', () => { for (const k in held) held[k] = false; tog.crouch = 0; }); // core 가 G.keys 를 비움 → 맞춰 둠
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.desktop && ctx().n && !G.desktop.menu) { release(1); G.desktop.pause(); } }); // 앱이 뒤로 가면 일시정지

    /* ── 안드로이드 뒤로 가기 (앱이 호출): true = 게임이 처리함 · false = 홈(앱이 종료 안내) ──
          홈의 캠페인 칸 · 처음부터 확인 = 닫기 · 홈에서 연 크레딧 = 건너뛰기 (홈으로 — 앱 종료 안내가 아님: G.story.back) · 스토리 · 장 넘김 카드 · 스토리 5 크레딧 = 일시정지 메뉴 */
    window.skwBack = () => {
      try {
        if (G.lobby && G.lobby.back && G.lobby.back()) return true; // 온라인 로비 · 확인 창: 닫기 / 뒤로
        const d = G.desktop, m = d && d.menu, st = G.story;
        if (!m && st && st.back && st.back()) return true;
        if (!d) return false;
        if (m === 'set') d.back(); else if (m === 'pause') d.resume(); else if (ctx().n) { release(1); d.pause(); } else return false;
        sync(); return true;
      } catch (e) { G.err('[touch] ' + e); return false; }
    };

    /* ── 화면 맞춤: 버튼 보이기/강조 · 프롬프트의 [E] 같은 키 표시 지우기 ── */
    let lastSet = null, lastMenu = 0, raiseT = 0, tried = 0, noRaise = 0;
    const KEYP = /\s*\[([A-Z])\]\s*/, strip = s => s.replace(KEYP, (m, k, i) => i && i + m.length < s.length ? ' ' : '');
    function prompts() {
      for (const id of ['pr', 'pa', 's2p', 's3p', 'whp', 's5a']) { // #s5p 는 처음부터 data-k=Enter (글자에 [키] 없음) → 여기서 지우지 않게 뺌
        const e = $(id), n = e && e.firstChild; if (!e) continue;
        const m = n && n.nodeType === 3 && n.nodeValue.match(KEYP);
        let k = '';
        if (m) { k = 'Key' + m[1]; n.nodeValue = strip(n.nodeValue); e._tv = n.nodeValue; e._tx = G.tr ? G.tr(e._tv) : e._tv; e._tk = k; }
        else if (n && n.nodeType === 3 && (n.nodeValue === e._tv || n.nodeValue === e._tx)) k = e._tk; // HUD 가 이번 프레임에 다시 쓰지 않았으면 이미 지운 글자 그대로 → 키 유지 (깜빡임 방지) · 영어: 사전이 바꾼 글자도 같은 것
        if ((e.dataset.k || '') !== k) k ? e.dataset.k = k : delete e.dataset.k;
      }
    }
    /* ── 세로 화면: 웹(iPhone Safari · 안드로이드 Chrome)은 화면 방향을 고정할 수 없다 → "가로로 돌려 주세요" 화면으로 덮고,
          진행 중인 장면은 메뉴 없이 멈춤 (mod_desktop 의 같은 일시정지 경로 G.desktop.hold). 가로로 돌리면 그 자리에서 이어서.
          안드로이드 · iOS 앱은 가로 고정이라 뜨지 않음 (앱에서는 아예 끔) ── */
    const rotOK = !app;
    let mqP = null, rotOn = false, ownHold = 0; try { mqP = matchMedia('(orientation: portrait)'); } catch (e) { }
    const portrait = () => rotOK && (mqP ? mqP.matches : innerHeight > innerWidth);
    function hold(v) {
      const d = G.desktop; if (d && d.hold) return d.hold(v);
      if (v && !G.paused && C.n) { ownHold = 1; G.paused = true; } else if (!v && ownHold) { ownHold = 0; G.paused = false; G.keys = {}; } // mod_desktop 이 없는 개발용 껍데기(?touch 만)
    }
    function rot() {
      const v = portrait();
      if (v !== rotOn) { rotOn = v; document.documentElement.classList.toggle('rot', v); v && release(1); }
      ctx(); hold(v); // 매번 확인: 세로 상태에서 장면이 시작되거나 메뉴가 닫혀도 다시 멈춤
    }
    function sync() {
      if (!ui) return; rot(); ctx();
      if (C.menu && !lastMenu || C.set !== lastSet) release(C.menu);
      lastMenu = C.menu;
      if (C.set !== lastSet) { lastSet = C.set; ui.root.dataset.s = C.set; for (const b of ui.b) b.classList.toggle('v', b.dataset.s.split(' ').includes(C.set)); }
      const rc = C.menu ? 'off' : C.move && !joy ? 'mv' : ''; if (ui.root.className !== rc) ui.root.className = rc;
      ui.pause.classList.toggle('v', !!(C.n && G.desktop && !C.menu));
      const pr = $('pr'), k = pr && C.set === 'fps' && $('fh').style.display !== 'none' ? pr.dataset.k : '', S = C.set === 'fps' ? G.fps.S : null;
      const cls = (a, c, v) => ui[a].classList.toggle(c, !!v);
      const A = armsW(), W = A && A.cur && A.W[A.cur], wp = $('whp'), wk = shown(wp) && wp.dataset.k || '';
      if (C.set === 'fps') {
        cls('use', 'v', k === 'KeyE'); cls('reload', 'hl', k === 'KeyR'); cls('plate', 'hl', S.plate <= 10 && S.spare > 0);
        cls('scope', 'on', A ? A.view.scope : S.scope); cls('scope', 'dim', W && W.sc !== 1); // T 스코프: 달 수 있는 총(K2 계열 · M16 · AKM)만 밝게 · 단 것은 켜짐
        cls('mode', 'dim', W && W.md.length < 2); cls('fire', 'lk', A && A.view.lock); // 방아쇠 잠김(죽음 · 방탄판 교체) → 회색
      }
      if (C.set === 's5' || C.set === 's5g' || C.set === 's5k') cls('fire', 'lk', C.set !== 's5k' && A && A.view.lock); // 스토리 5: 방아쇠가 살아 있음 (과열 · 쓰러짐 · 방탄판 교체면 회색)
      if (C.set === 's5' || C.set === 's5g') { const S5 = G['story' + C.n].S; cls('plate', 'hl', S5.plate <= 10 && S5.spare > 0 && !(S5.pw > 0)); } // 스토리 5 방탄판 (스토리 1 과 같음): 10 이하 · 예비 있음 → 강조
      if (C.set === 's5') { // 스토리 5 걸어서 전투: 바닥 총 줍기 [E] · 재장전 [R] 강조 · 스코프 · 사격 모드 (스토리 1 과 같은 규칙)
        cls('use', 'v', wk === 'KeyE'); cls('reload', 'hl', wk === 'KeyR'); cls('scope', 'on', A && A.view.scope); cls('scope', 'dim', W && W.sc !== 1); cls('mode', 'dim', W && W.md.length < 2);
        if (C.n === 3) for (const a of ['plate', 'weapon', 'scope', 'mode']) cls(a, 'v', a === 'weapon' && !!(A && A.ut && Object.values(A.ut).some(x => x > 0))); // 스토리 3 고혁명: 권총 하나 · 방탄판 없음 (1.12: 유틸리티가 있으면 무기 버튼은 보임)
      }
      if (C.set === 's2' || C.set === 's4') { // 스토리 2·4: 줍기 · 들기 · 바꾸기 · 조준만 (방아쇠는 늘 잠김 → 사격 버튼 없음). 무기 HUD(#wh)가 보일 때(자유 조작)만
        const wh = $('wh'), fr = !!(A && W && wh && wh.style.display === 'block');
        cls('weapon', 'v', fr); cls('reload', 'v', fr); cls('reload', 'hl', wk === 'KeyR');
        if (C.set === 's2') cls('aim', 'v', fr); // 스토리 4 의 조준은 원래 있던 버튼 (늘 보임)
        if (C.set === 's4') cls('use', 'v', wk === 'KeyE');
        if (!fr && wpn.open) picker(0);
      } else if (C.set !== 'fps' && C.set !== 's5' && C.set !== 'tk' && wpn.open) picker(0);
      if (wpn.open && now() - wpn.t > 4000 && !wpn.on) picker(0);
      if (C.set === 's2') cls('act', 'v', shown($('s2p')) || wk === 'KeyE'); // E 버튼은 하나: 이야기의 E(문 · 끌기) 또는 바닥 총 줍기
      if (C.n === 3 && C.set) cls('grab', 'v', shown($('s3p')));
      if (C.set === 'tk') { const x = C.x || {}; cls('use', 'v', x.use || wk === 'KeyE'); cls('reload', 'hl', wk === 'KeyR'); cls('fire', 'lk', x.lock || A && A.view.lock); } // 제 3차 한국전쟁: [E] 줍기 · 무전 (T.ext 의 use)
      cls('aim', 'on', tog.aim); cls('crouch', 'on', tog.crouch);
      cls('jump', 'dim', !G.foot); // 점프할 수 없을 때 (앉음 · 컷신이 끼어듦 · 끌기 …) 흐리게
    }

    T.C = C; T.ctx = ctx; T.portrait = () => rotOn; T.held = held; T.tog = tog; T.release = release; T.look = look; T.tap = tap;
    Object.defineProperty(T, 'joy', { get: () => joy });

    G.register('touch', {
      init() {
        G.canvas.requestPointerLock = () => { };
        G.css(`html.touch{--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--st:env(safe-area-inset-top,0px);--sb:env(safe-area-inset-bottom,0px);touch-action:pan-y;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}
html.touch,html.touch body,html.touch #ui *{-webkit-user-select:none;user-select:none}html.touch canvas{touch-action:none}
#tc{position:absolute;inset:0;z-index:6;pointer-events:none;font-family:system-ui,'Malgun Gothic',sans-serif}#tc.off{display:none}
#tc .b{position:absolute;display:none;place-items:center;box-sizing:border-box;border-radius:50%;border:2px solid #fff9;background:#0b101766;color:#fff;font:700 14px system-ui;letter-spacing:.04em;text-shadow:0 1px 3px #000;pointer-events:auto;touch-action:none;transition:background .12s,transform .08s}
#tc .b.v{display:grid}#tc .b.dn{background:#fff6;transform:scale(.93)}#tc .b.on{background:#ffffffe0;color:#0b0f14;text-shadow:none;border-color:#fff}
#tc .b.hl{border-color:#fb3;color:#fb3;box-shadow:0 0 14px #fb38;animation:tchl .5s infinite alternate}@keyframes tchl{to{background:#fb34}}
#tc .b[data-a=fire],#tc .b[data-a=stab],#tc .b[data-a=act]{font-size:17px;border-width:3px;background:#b3261e55;border-color:#ffb4a8}#tc .b[data-a=use],#tc .b[data-a=grab],#tc .b[data-a=act]{border-color:#fe9;color:#fe9}
html[lang=en] #tc .b{font-size:11px;letter-spacing:.02em}html[lang=en] #tc .b[data-a=fire],html[lang=en] #tc .b[data-a=stab],html[lang=en] #tc .b[data-a=act]{font-size:14px}
#tcp{left:calc(10px + var(--sl));top:calc(8px + var(--st));width:46px;height:46px;border-radius:10px!important;border-color:#fff5!important}#tcp:before,#tcp:after{content:'';position:absolute;top:13px;width:5px;height:16px;background:#fff;border-radius:1px}#tcp:before{left:13px}#tcp:after{right:13px}
#tcj{position:absolute;left:-58px;top:-58px;width:116px;height:116px;border-radius:50%;border:2px solid #fff7;background:#0b101744;display:none;will-change:transform}#tck{position:absolute;left:31px;top:31px;width:50px;height:50px;border-radius:50%;background:#fffb;box-shadow:0 2px 8px #0008}
#tch{position:absolute;left:calc(8vw + var(--sl));bottom:calc(11vh + var(--sb));width:96px;height:96px;border-radius:50%;border:2px dashed #fff4;display:none}#tch:after{content:'';position:absolute;inset:27px;border-radius:50%;background:#fff3}#tc.mv #tch{display:block}
html.touch #lk,html.touch #s2h,html.touch #s3h,html.touch #s4h,html.touch #s4k,html.touch #s4d button+small,html.touch #s5k,html.touch #s3n,html.touch #ov .k,html.touch #fd button+small,html.touch #s3d button+small,html.touch #s2c small{display:none!important}
html.touch #ov{grid-template-columns:auto minmax(0,1fr);column-gap:4vw;align-items:center;align-content:safe center;overflow-y:auto;padding:calc(36px + var(--st)) calc(5vw + var(--sr)) calc(24px + var(--sb)) calc(5vw + var(--sl));background:linear-gradient(90deg,#000d,#000a 60%,#0007)}
html.touch #ov h1{grid-column:1;grid-row:1;font-size:clamp(32px,5.2vw,84px)}
html.touch #ov .hm,html.touch #ov .sp{grid-column:1;grid-row:2;margin:.8em 0 .1em;font-size:clamp(17px,2vw,26px)}html.touch #ov .hm button,html.touch #ov .sp button{min-height:44px;box-sizing:border-box}html.touch #ov .hm>button,html.touch #ov .sp>.ct,html.touch #ov .sp>.nw{padding:.55em 2.2em}html.touch #ov .sp .df button{min-width:44px;padding:0 .6em;font-size:19px}/* 캠페인 · 온라인 · 크레딧 / 캠페인 칸(난이도 ◂ ▸ 포함): 손가락 44px 이상 */
html.touch #ov .dkb{grid-column:1;grid-row:3;max-width:42vw;gap:.5em}html.touch #ov .dkb button{min-height:44px;padding:.6em 1.05em;letter-spacing:.14em;font-size:clamp(13px,1.3vw,17px)}html.touch[lang=en] #ov .dkb button{padding-left:.6em;padding-right:.6em;letter-spacing:.03em}/* 설정 · 게임 종료 (앱) — 영어 낱말은 길어 자간 · 여백을 줄임 · 더 좁으면 두 줄 */
html.touch #ov .tk{grid-column:2;grid-row:2;justify-self:end;align-self:end;margin:0 0 .3em;text-align:right;max-width:min(42vw,30em);font-size:clamp(11px,1.25vw,15px);line-height:1.6;color:#9fb1c4}html.touch #ov .tk b{color:#dfe8f2;font-weight:600}
html.touch #ov .lg{position:static;grid-column:2;grid-row:1;justify-self:end;align-self:center;width:min(150px,16vw)}/* 오른쪽 칸: 로고(제목 옆) · 터치 조작 안내(캠페인 · 온라인 옆) · 언어(설정 줄 옆) — 왼쪽 칸은 짧게 (844×390 에서도 아래 버전 글자와 겹치지 않게) */
html.touch #ov .lng{position:static;grid-column:2;grid-row:3;justify-self:end;align-self:end;margin-top:.3em;font-size:13px}html.touch #ov .lng span{padding:.65em 1.2em}html.touch #ov .dkv{left:calc(5vw + var(--sl));right:auto;bottom:calc(6px + var(--sb))}
html.touch #ov .lng span{position:relative}html.touch #ov .lng span:before{content:'';position:absolute;inset:-4px 0}/* 언어(37px): 보이는 크기는 그대로, 누르는 자리만 44px 이상으로 */
html.touch #ov>div.dkup{position:relative;inset:auto;grid-column:2;grid-row:2;justify-self:end;align-self:end;margin:0 0 .3em;max-width:min(42vw,26em);box-sizing:border-box}html.touch #ov:has(>.dkup) .tk{display:none}/* 앱 업데이트 알림(mod_desktop): 오른쪽 칸의 조작 안내 자리 (언어 버튼 위) — 언어 · 안내를 덮지 않음 · relative: 닫기 × 의 기준 */
html.touch #perf{right:calc(10px + var(--sr));top:calc(8px + var(--st))}html.touch #perf button{padding:7px 12px;font-size:13px}html.touch #perf .d{background:#011a28f0}
html.touch #dl{bottom:calc(max(10px,3vh) + var(--sb));width:min(620px,calc(100vw - 404px - var(--sl) - var(--sr)));min-width:220px;padding:.5em 1em .6em;font-size:clamp(14px,4.1vh,21px);line-height:1.4}
html.touch #cap{top:calc(max(34px,10vh) + var(--st));width:min(760px,74vw);font-size:clamp(14px,4.1vh,22px);line-height:1.5}
html.touch #ttl{left:calc(68px + var(--sl));top:calc(14px + var(--st));font-size:clamp(12px,3.2vh,18px)}
html.touch #sk{right:calc(12px + var(--sr));bottom:calc(10px + var(--sb));min-height:46px;box-sizing:border-box;padding:.8em 1.3em;font-size:15px;border-radius:9px;border-color:#fff7;touch-action:none}html.touch #sk.dn{background:#fff3}
html.touch #end{padding:0 var(--sr) 0 var(--sl);font-size:clamp(13px,3.6vh,19px)}html.touch #end h2{font-size:clamp(28px,5vw,64px)}html.touch #end .tr .ts{right:calc(12px + var(--sr));bottom:calc(10px + var(--sb));display:grid;place-items:center;min-height:46px;box-sizing:border-box;padding:.8em 1.3em;font-size:15px;border-radius:9px;border-color:#fff7}html.touch #end button{margin:.8em .4em .2em;padding:.7em 1.8em;min-height:48px;font-size:clamp(15px,1.9vw,24px)}
html.touch #s2o,html.touch #s3o{left:calc(68px + var(--sl));top:calc(46px + var(--st));font-size:clamp(13px,3.6vh,18px)}
html.touch #s2p,html.touch #s3p,html.touch #pr,html.touch #pa{font-size:clamp(15px,4vh,20px)}html.touch #s2p,html.touch #s3p{padding:.6em 1.3em;border-radius:9px}html.touch #pr{top:66%;padding:.5em 1.1em;border-radius:9px}
html.touch #pr[data-k],html.touch #pa[data-k],html.touch #s2p[data-k],html.touch #s3p[data-k]{pointer-events:auto;touch-action:none;background:#000b;border:1px solid #fe9a}html.touch #pa[data-k]{border-width:2px}html.touch #pa{top:24%}
html.touch #s2m,html.touch #s3m{font-size:clamp(11px,2.8vh,14px)}
html.touch #s2c{bottom:calc(max(54px,15vh) + var(--sb));gap:8vw}html.touch #s2c button{min-width:160px;min-height:68px;padding:.5em 1.2em;white-space:nowrap;font-size:clamp(22px,6.4vh,34px)}
html.touch #s2t small,html.touch #s3t small,html.touch #s4t small,html.touch #s5t small{font-size:clamp(11px,3vh,16px)}html.touch #s2t b,html.touch #s3t b,html.touch #s4t b,html.touch #s5t b{font-size:clamp(22px,7vh,52px)}
html.touch #hp,html.touch #s3hp{left:calc(72px + var(--sl));top:calc(88px + var(--st));bottom:auto;width:128px}html.touch #hp b,html.touch #s3hp b{font-size:24px}
html.touch #am,html.touch #s3k{right:calc(12px + var(--sr));top:calc(40px + var(--st));bottom:auto;font-size:15px}html.touch #am b,html.touch #s3k b{font-size:30px}html.touch #am small,html.touch #s3k small{font-size:11px}html.touch #s3k s{height:18px}
html.touch #ct{top:calc(6px + var(--st));font-size:15px}html.touch #ct b{font-size:20px}html.touch #ct small{font-size:11px}
html.touch #fd,html.touch #s3d,html.touch #s5d,html.touch #end{z-index:5}html.touch:has(#fd[style*=grid]) #dl,html.touch:has(#s3d[style*=grid]) #dl,html.touch:has(#s5d[style*=grid]) #dl{visibility:hidden}html.touch #fd button,html.touch #s3d button,html.touch #s5d button{min-height:48px}html.touch #fd button.t,html.touch #s3d button.t,html.touch #s5d button.t{min-height:44px;padding:.6em 1.6em}
html.touch #s5o{left:calc(68px + var(--sl));top:calc(46px + var(--st));font-size:clamp(13px,3.6vh,18px)}html.touch #s5n{top:calc(6px + var(--st))}html.touch #s5hp{left:calc(72px + var(--sl));top:calc(114px + var(--st));bottom:auto;width:128px}/* 방탄판 숫자 · 예비 칸이 목표 글자(#s5o) 밑으로 */html.touch #s5ht{right:calc(12px + var(--sr));top:calc(40px + var(--st));bottom:auto}
html.touch #s5a{font-size:clamp(14px,4vh,20px);top:max(24%,calc(98px + var(--st)));max-width:calc(100vw - 2*(212px + max(var(--sl),var(--sr))));white-space:normal;text-align:center;box-sizing:border-box}@media (max-width:700px){html.touch #s5a{font-size:13px;letter-spacing:.04em;padding:.25em .6em}html.touch #s5hp em{font-size:13px;letter-spacing:.04em}}/* 방탄판 안내: 왼쪽 방탄판 HUD(72~200px) · 오른쪽 위 버튼(위 40~92px) 사이에 — 좁은 화면이면 줄바꿈 */html.touch #s5a[data-k]{pointer-events:auto;touch-action:none;background:#000b;border:2px solid #fe9a}html.touch #s5hp b{font-size:24px}
html.touch #s5p{font-size:clamp(18px,5vh,26px)}html.touch #s5p[data-k]{pointer-events:auto;touch-action:none;background:#000b;border:1px solid #fe9a;padding:.5em 1.1em;border-radius:9px}html.touch #s5d button+small{display:none}html.touch #s5p small{display:none}
html.touch #dk{align-content:safe center;overflow-y:auto;padding:calc(10px + var(--st)) calc(6vw + var(--sr)) calc(10px + var(--sb)) calc(6vw + var(--sl));font-size:clamp(14px,1.5vw,20px);touch-action:pan-y}
html.touch #dk .h{display:none}html.touch #dk h2{font-size:clamp(28px,4.4vw,64px)}html.touch #dk .tb{margin-bottom:.7em;font-size:11px}
html.touch #dk .m{margin-top:.5em}html.touch #dk .m>div{display:flex;align-items:center;min-height:48px;box-sizing:border-box;margin:.15em 0;padding:.3em 2em .3em 1em;font-size:1.3em}
html.touch #dk .g{gap:.45em 1.4em;margin-top:.6em}html.touch #dk .g button{min-width:52px;min-height:40px;padding:.5em 1em}html.touch #dk .g [data-k=dif] button{min-height:44px}html.touch #dk input[type=range]{width:clamp(150px,24vw,300px);height:38px}
html.touch #dk .bk{position:absolute;top:calc(12px + var(--st));right:calc(6vw + var(--sr));min-height:46px;margin:0;padding:.6em 1.8em;font-size:1.05em}html.touch #dk .s h2{min-height:48px}/* 설정 제목 줄 = 오른쪽 위 돌아가기 버튼 높이 (그래픽 10단계 버튼 줄이 그 아래에서 시작) */
@media(max-height:520px){html.touch #dk .tb{display:none}html.touch #ov .hm,html.touch #ov .sp{gap:.45em;margin-top:.6em}html.touch #ov .sp{grid-template-columns:minmax(0,1fr) auto}html.touch #ov .sp>.ct,html.touch #ov .sp>.df{grid-column:1/-1}html.touch #ov .sp>.nw{padding-left:.8em;padding-right:.8em}html.touch #ov.ed,html.touch #ov.dr{padding-top:calc(28px + var(--st))}html.touch #ov.ed h1,html.touch #ov.dr h1{font-size:clamp(28px,4.4vw,38px)}html.touch #ov.ed .hm,html.touch #ov.ed .sp,html.touch #ov.dr .hm,html.touch #ov.dr .sp{gap:.35em;margin-top:.35em}html.touch #ov.ed .dkb button,html.touch #ov.dr .dkb button{margin-top:.25em}html.touch #ov.ed .sp>.ct,html.touch #ov.dr .sp>.ct{padding-left:1em;padding-right:1em}}/* 낮은 가로 화면(휴대폰): 엔딩을 본 뒤(#ov.ed — 크레딧 버튼) · 난이도 줄이 보일 때(#ov.dr — 1.06 부터 늘) · 난이도 줄)는 제목 · 위 여백 · 칸 사이를 조금 줄여 아래 설정 줄이 버전 글자(.dkv)와 겹치지 않게 · 캠페인 칸의 처음부터 · ◂ 뒤로 를 한 줄로 — 홈과 캠페인 칸이 한 칸에 겹쳐 있어(mod_story) 가장 높은 칸(이어하기 두 줄)이 화면에 들어가게 · 이어하기 양옆 여백도 줄여 영어의 긴 스토리 5 줄이 세 줄로 접히지 않게 (844×390 영어 · 저장 5 에서 설정 줄이 버전 글자를 덮었음) */
@media(max-height:380px){html.touch #am b,html.touch #wh b{font-size:24px}html.touch #am small,html.touch #wh small{font-size:10px;line-height:1.25}html.touch #am u,html.touch #wh u{line-height:1.15}html.touch #am em,html.touch #wh em{font-size:11px}html.touch #ov{padding-top:calc(30px + var(--st))}html.touch #ov .tk{display:none}html.touch #ov h1{font-size:clamp(28px,4.6vw,40px)}}
#tc .b.dim{opacity:.42}#tc .b.lk,#tc .b.lk.dn{background:#4a4f5699;border-color:#9aa3ad;color:#c4cbd3;transform:none}
#tcw{position:absolute;right:calc(132px + var(--sr));top:calc(96px + var(--st));display:none;gap:6px;pointer-events:none}#tcw.v{display:flex}
#tcw .b{position:relative;display:grid;place-content:center;justify-items:center;width:64px;height:42px;border-radius:11px;line-height:1.1;font-size:12px}#tcw .b b{font-size:16px}#tcw .b span{font-size:11px;font-weight:600;letter-spacing:0;white-space:nowrap}
#tcw .b.on{background:#fe9e;color:#0b0f14;border-color:#fe9}#tcw .b.no{opacity:.45}
html.touch #wh{right:calc(12px + var(--sr));top:calc(40px + var(--st));bottom:auto;font-size:15px}html.touch #wh small,html.touch #wh u,html.touch #am u{font-size:11px}
html.touch #am,html.touch #wh{max-width:114px}html.touch #wh u,html.touch #am u{flex-wrap:nowrap;white-space:nowrap;gap:0 4px}html.touch:has(#tcw.v) #wh u,html.touch:has(#tcw.v) #am u{visibility:hidden}
html.touch #whp{top:66%;padding:.5em 1.1em;border-radius:9px;font-size:clamp(15px,4vh,20px)}html.touch #whp[data-k]{pointer-events:auto;touch-action:none;background:#000b;border:1px solid #fe9a}
#tc[data-s=s4] .b[data-a=use]{right:calc(120px + var(--sr))!important;bottom:calc(162px + var(--sb))!important}/* 스토리 4 는 대사창이 떠 있는 채 움직임 → 줍기를 장전 위로 */
#tc[data-s=s4] .b[data-a=aim]{right:calc(26px + var(--sr))!important;bottom:calc(66px + var(--sb))!important;width:68px!important;height:68px!important}
html.touch #dk{background:linear-gradient(90deg,#000f,#000f 50%,#000e)}
#rot{position:absolute;inset:0;z-index:60;display:none;place-content:center;justify-items:center;gap:12px;padding:24px calc(24px + var(--sr)) calc(24px + var(--sb)) calc(24px + var(--sl));background:#05080c;color:#dfe8f2;text-align:center;word-break:keep-all;pointer-events:auto;touch-action:none;font:700 clamp(18px,5.4vw,26px)/1.35 system-ui,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}html.rot #rot{display:grid}
#rot svg{width:min(30vw,112px);height:auto;margin-bottom:6px}#rot .ph{transform-box:fill-box;transform-origin:center;animation:tcrot 2.6s ease-in-out infinite}@keyframes tcrot{0%,22%{transform:rotate(0)}52%,100%{transform:rotate(-90deg)}}
#rot small{max-width:22em;font:400 clamp(12px,3.6vw,15px)/1.5 system-ui,'Apple SD Gothic Neo',sans-serif;color:#9fb1c4}`);
        G.css('@media(max-height:520px){html.touch #ov .lg{width:min(150px,16vw,24vh)}}'); // 가로 휴대폰(높이 ≤ 520px): 로고를 제목 줄 높이로 — 이어하기 · 크레딧이 있는 영어 홈(844×390)에서 홈 내용이 위로 올라가 로고가 오른쪽 위 #perf 알약(엔진 3 은 ?step 에서도 글자를 채움)과 겹치지 않게
        const root = G.el('div', { id: 'tc' }), mk = (a, txt, s, css, id) => { const b = G.el('div', { className: 'b', textContent: txt }, root); b.dataset.a = a; b.dataset.s = s; b.style.cssText = css; id && (b.id = id); return b; };
        ui = { root, b: [] };
        for (const [a, txt, s, r, y, sz] of BTN) {
          const top = typeof y === 'string';
          ui.b.push(ui[a] = mk(a, txt, s, `right:calc(${r}px + var(--sr));${top ? `top:calc(${y.slice(1)}px + var(--st))` : `bottom:calc(${y}px + var(--sb))`};width:${sz}px;height:${sz}px`));
        }
        ui.pause = mk('pause', '', '', '', 'tcp');
        ui.wp = G.el('div', { id: 'tcw' }, root); ui.ws = [1, 2, 3, 4].map(i => { const b = G.el('div', { className: 'b', innerHTML: '<b></b><span></span>' }, ui.wp); b.dataset.a = 'ws' + i; b.dataset.s = ''; return b; });
        // "가로로 돌려 주세요" (영어는 mod_enui 사전)
        const tab = Math.min(screen.width || 0, screen.height || 0) >= 600; // iPad · 태블릿: "휴대폰" 대신 "태블릿"
        if (rotOK) G.el('div', { id: 'rot', innerHTML: `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class=ph><rect x="32" y="14" width="32" height="60" rx="6"/><path d="M44 66h8"/></g><path d="M74 26a32 32 0 0 1 8 22" stroke-width="3.5"/><path d="M82 49l-6-5m6 5l4-7" stroke-width="3.5"/></svg><b>${tab ? '태블릿을' : '휴대폰을'} 가로로 돌려 주세요</b><small>화면이 돌아가지 않으면 세로 화면 고정(자동 회전) 설정을 확인해 주세요</small>` });
        // iOS 는 방향이 바뀐 직후의 resize 에서 innerWidth/innerHeight 가 아직 옛 값일 때가 있음 (특히 iframe) → 잠시 뒤 한 번 더 resize 를 알려 캔버스 크기를 다시 잼
        if (mqP) { const f = () => { sync(); setTimeout(() => { try { dispatchEvent(new Event('resize')); } catch (e) { } }, 400); }; mqP.addEventListener ? mqP.addEventListener('change', f) : mqP.addListener && mqP.addListener(f); }
        addEventListener('resize', () => sync());
        ui.joy = G.el('div', { id: 'tcj', innerHTML: '<div id=tck></div>' }, root); ui.knob = ui.joy.firstChild; G.el('div', { id: 'tch' }, root);
        const sk = $('sk'); sk && (sk.textContent = '건너뛰기 ▸');
        const ov = $('ov');
        if (ov) G.el('div', { className: 'tk', innerHTML: '<b>조작</b> 화면 왼쪽을 밀어 이동 · 오른쪽을 밀어 둘러보기<br>오른쪽 버튼으로 사격 · 조준 · 줍기' }, ov);
        // 영어 사전: 키 표시([E] 등)를 뺀 글자도 찾을 수 있게
        const Dc = G.i18n && G.i18n.D; if (Dc) for (const [k, v] of [...Dc]) if (KEYP.test(k)) Dc.set(strip(k).trim(), typeof v === 'string' ? strip(v).trim() : v);
        setInterval(sync, 250); sync();
      },
      update(dt) {
        prompts();
        // 자동 등급 올려 보기: 휴대폰(Very Low 로 시작)이 20초 동안 여유(해상도 100% · 목표 FPS 의 92% 이상)를 보이면 한 단계 위로 (G.tierCap = Medium 까지,
        //   벤치마크 등급보다 위로는 안 감). 올린 등급마다 한 번만: 무거우면 gpu 모듈이 다시 내리고(↓) 그 뒤로는 더 올리지 않음 (오르내림 반복 방지)
        //   목표 FPS = gpu 모듈이 찾은 프레임 상한 (보통 60 · iPhone 저전력 모드 / 첫 터치 전 iframe 등 30fps 상한이면 30 → 55 고정이면 영영 못 올림)
        const g = G.gpuInfo, t = G.Q.tier;
        if (!noRaise && g && g.mobile && !G.qManual && !G.params.has('step') && !G.params.get('q')) {
          if (tried && t < tried) noRaise = 1; // 올린 등급이 무거워 내려옴 → 여기서 멈춤
          else if (t < Math.min(G.tierCap, g.benchTierN || 0, 10)) {
            const ft = G.gpu && G.gpu.fpsTarget || 60;
            raiseT = G.dyn > .99 && +G.fps >= ft * .92 ? raiseT + dt : 0;
            if (raiseT > 20) { raiseT = 0; tried = t + 1; g.tier = G.TIER_NAMES[t]; g.auto = '↑'; G.setQuality(g.tier, false); }
          } else raiseT = 0;
        }
      },
      prepare() {
        if (wpn.on && !wpn.open && now() - wpn.t0 >= 450) picker(1);
        if (taps.length) { const f = G.frame, t = now(); taps = taps.filter(p => f >= p[1] && t >= p[2] ? (key(p[0], 0), 0) : 1); }
        sync();
      }
    }, 'story');
  }
}
