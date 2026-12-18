'use strict';
{ /* ═══ TKW — 제 3차 한국전쟁 (Third Korean Wars): 홈 · 멀티플레이 로비 · 설정 · 크레딧 · 일시정지 · 장면 카드 · 목표 HUD · 임무 진행 (G.tkw) ═══
     대사 없음: 글자는 목표 · 장면 카드(장 제목 · 역할 이름) · HUD 이름 · 짧은 상태 알림뿐.
     진행: 카드(북한 기지) → 'base' 국정원 요원 김민수 (G.tkwBase) → 카드(제808특수임무대 · 군사경찰 특수임무대 함께) → G.tkwAir 'heli' → 카드(CIA 요원) → G.tkwAir 'nuke' → 끝 카드 → 크레딧 → 홈
     G.tkwAir = { on, start(seg, {onDone, obj, lang}) → bool, stop(), retry(), live(), touch() } (mod_tkwair): 장면 카드가 걷히기 시작할 때 start · 다음 카드가 까매지면 stop (그 뒤 껍데기 음악으로)
       켜져 있는 동안 카메라 · 입력 · 터치 덮개는 G.tkwAir 것 (껍데기는 Esc 일시정지 · 목표 HUD 만). 없거나 시작 못 하면 '준비 중' 카드를 보이고 다음으로.
     죽으면: 실패 카드 → 체크포인트에서 다시 · 처음 화면
     멀티플레이 (G.tkwNet, mod_tkwnet): 방장이 보낸 장면(tgo) 순서대로 netGo → 같은 카드 · 같은 구간 (혼자의 run() 은 그대로 · 쓰지 않음) · 실패 netFail · 다시 netRetry · 방으로 netBack · 끝남 netClosed
       손님의 일시정지 메뉴는 세계를 멈추지 않음 (자리 비움) · 방장의 일시정지 = 모두 멈춤 · 바로 진행(혼자)은 연결을 하나도 만들지 않음 */
  const D = window.skwDesktop, app = !!(D && D.platform && !/^(web|ios)$/.test(D.platform)); // 게임 종료 버튼: PC 앱(데스크톱)만
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const KEY = 'tkw-cfg', ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
  const cfg = Object.assign({ q: '', vol: .8, sens: 1 }, ls(KEY) || {});
  const touch = () => document.documentElement.classList.contains('touch');
  const T = G.tkw = { on: false, seg: '', ver: G.TKW_LABEL || 'dev', cfg, busy: 0 }; // ver = source/tkw-version.json 의 label (build.js 가 넣음 · 홈 왼쪽 아래 v1.00 · 온라인 버전 표) · 빌드 안 한 dev.html 은 'dev'
  let ui = {}, menu = '', panel = 'home', fi = 0, held = 0, crT = null, home = true, homeT = 0, dofW = -1;
  const UPD = D && D.update && typeof D.update.onStatus === 'function' ? D.update : null; let updR = false; // 앱 (PC · Android · iOS) 의 게임 자동 업데이트 (skwDesktop.update) · updR = 받아 둔 새 게임이 있음 → 홈에서만 '지금 적용'

  /* ── 장면 카드: 검은 화면에 글자 (서서히 나타나고 사라짐) — lines: [[글자, 종류 'k' 작은 위 · 'b' 큰 제목 · 's' 아래]] ── */
  let cardF = null; // 지금 떠 있는 카드를 닫는 함수 (T.cardEnd · 멀티플레이)
  function card(lines, o = {}) {
    return new Promise(res => {
      const c = ui.card, hold = o.hold != null ? o.hold : 2.6;
      c.innerHTML = (o.emb && G.tkwEmb ? G.tkwEmb.card(o.emb) : '') + lines.map(([t, k]) => `<div class=${k || 's'}>${k === 'b' && t.includes(' · ') ? esc(t).split(' · ').map(x => `<span>${x}</span>`).join(' · ') : esc(t)}</div>`).join('') + (o.buttons ? '<nav>' + o.buttons.map((b, i) => `<button data-i=${i}>${esc(b[0])}</button>`).join('') + '</nav>' : ''); // o.emb: 부대 마크 하나 또는 여럿 (G.tkwEmb · 역할 카드) · 큰 제목의 ' · ' 조각은 한 덩이로 줄바꿈
      c.className = 'v' + (o.cls ? ' ' + o.cls : ''); T.busy++;
      let fin = 0, mt = 0;
      requestAnimationFrame(() => fin || c.classList.add('in')); // 첫 프레임 전에 닫힌 카드 (멀티플레이: 방장의 다시 하기가 바로 옴) 는 다시 나타나지 않음
      const done = r => { if (fin) return; fin = 1; if (cardF === done) cardF = null; c.classList.remove('in'); try { o.out && o.out(r); } catch (e) { G.err('[tkw] card out ' + (e.stack || e)); } setTimeout(() => { if (!c.classList.contains('in')) c.className = ''; T.busy = Math.max(0, T.busy - 1); res(r); }, 650); };
      if (o.buttons) { c.querySelectorAll('nav button').forEach(b => b.onclick = () => done(+b.dataset.i)); fi = 0; focus(c.querySelectorAll('nav button')); try { document.pointerLockElement && document.exitPointerLock(); } catch (e) { } }
      else setTimeout(() => done(-1), (hold + .7) * 1000);
      if (o.mid) mt = setTimeout(() => { o.mid(); if (G.warmAsync) G.warmAsync(); }, 700); // 완전히 까매진 뒤 (장면 바꾸기) · o.out(r) = 걷히기 시작할 때 (다음 장면 시작) · 엔진 3: 카드 뒤에서 새 장면의 셰이더를 미리 컴파일 (G.warmAsync)
      done.mt = () => clearTimeout(mt); cardF = done;
    });
  }
  T.card = card;
  T.cardEnd = () => { const f = cardF; if (!f) return; cardF = null; f.mt(); f(-1); }; // 지금 카드를 바로 닫음 (약속은 -1 · 아직 안 부른 mid 는 부르지 않음)
  /* ── 목표 HUD · 짧은 알림 ── */
  T.obj = (t, sub) => {
    const o = ui.obj; if (!o) return;
    if (!t) { o.style.display = 'none'; o._t = ''; return; }
    if (o._t !== t) { o._t = t; o.querySelector('p').textContent = t; o.classList.remove('nw'); void o.offsetWidth; o.classList.add('nw'); T.sub(''); }
    if (sub != null) T.sub(sub); o.style.display = 'block';
  };
  T.sub = t => { const s = ui.obj && ui.obj.querySelector('small'); if (s && s._t !== t) { s._t = t; s.textContent = t; } }; // 목표 아래 작은 줄 (바뀔 때만)
  T.note = (t, d = 2.6) => { const n = ui.note; if (!n) return; n.textContent = t; n.classList.add('v'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('v'), d * 1000); };

  /* ── 진행 ── */
  const AIR = () => G.tkwAir && typeof G.tkwAir.start === 'function' ? G.tkwAir : null;
  const EMB = { heli: ['808', 'sdt'], nuke: 'cia' }, HU = '제808특수임무대 (808SMU) · 군사경찰 특수임무대 (SDT)', CLS = { heli: 'u2' }; // 역할 카드의 부대 마크: 헬기 = 제808특수임무대 (늑대) 와 함께 움직이는 군사경찰 특수임무대 (SDT) · 핵 = 미국 중앙정보국 (CIA) · HU 헬기 카드 큰 제목 (두 부대 · 조금 작게 u2)
  function airGo(seg, net) { // G.tkwAir 구간 시작 (장면 카드가 걷힐 때) → 끝나면 1 · 없거나 시작 못 하면 바로 0 · net: 멀티플레이 {role, pid, slot, late}
    return new Promise(res => {
      const A = AIR(); let ok = false;
      if (G.tkwMap) G.tkwMap.on = false; // 하늘 구간에는 기지 지도를 그리지 않음
      if (A) try { T.seg = seg; ok = !!A.start(seg, Object.assign({ onDone: () => { if (T.seg === seg) T.seg = ''; res(1); }, obj: t => T.obj(t), lang: G.lang || 'ko' }, net ? { net } : {})); } catch (e) { G.err('[tkw] tkwAir.start ' + (e.stack || e)); ok = false; }
      if (!ok) { T.seg = ''; res(0); }
    });
  }
  function airStop() { // 하늘 구간을 치움 (카드가 까매진 뒤) → stop() 이 음악을 'off' 로 하므로 껍데기 음악을 다시 켬
    const A = AIR(); if (!A || !A.on) return;
    try { A.stop(); } catch (e) { G.err('[tkw] tkwAir.stop ' + (e.stack || e)); }
    if (T.seg === 'heli' || T.seg === 'nuke') T.seg = '';
    G.sfx.music('calm');
  }
  async function airSeg(seg, lines) { // 역할 카드 → 하늘 구간 → 끝날 때까지 (돌려줌: 계속 진행해도 되면 true)
    let p = null;
    await card(lines, { hold: 2.4, emb: EMB[seg], cls: CLS[seg], mid: () => { if (!T.on) return; G.tkwBase && G.tkwBase.stop(); airStop(); T.obj(''); }, out: () => { if (T.on) p = airGo(seg); } });
    if (!T.on || !p) return false;
    if (!(await p) && T.on) await card([[seg === 'heli' ? '헬리콥터 구간' : '핵폭탄 구간', 'b'], ['준비 중', 's']], { hold: 1.6 });
    return T.on;
  }
  async function run(from) {
    T.on = true; showHome(0); G.sfx.init(); G.sfx.music('calm');
    const at = s => ['base', 'heli', 'nuke'].indexOf(from) <= ['base', 'heli', 'nuke'].indexOf(s);
    try {
      if (at('base')) {
        await card([['스토리 · 대한민국편', 'k'], ['북한 기지 : 고선옥을 찾아서', 'b'], ['플레이어 · 국정원 요원 김민수', 's'], ['K2 소총 · K5 권총 · 주먹 · 청산가리 주사기', 'x']], { hold: 3.4, mid: () => { if (T.on) baseStart(); } });
        await new Promise(res => { T._baseDone = res; });
        if (!T.on) return;
      }
      if (at('heli') && !(await airSeg('heli', [['역할 변경', 'k'], [HU, 'b'], ['헬리콥터 탑승', 's']]))) return;
      if (at('nuke') && !(await airSeg('nuke', [['역할 변경', 'k'], ['CIA 요원', 'b']]))) return;
      await card([['제 3차 한국전쟁', 'k'], ['끝', 'b']], { hold: 2.8, mid: () => { if (T.on) stopAll(); } }); // 핵 구간은 버섯구름이 보이는 채로 끝남 → 까매진 뒤 치움
      if (!T.on) return;
      T.on = false; credits(1);
    } catch (e) { G.err('[tkw] run ' + (e.stack || e)); }
  }
  T.start = from => { if (T.on) return; run(from || 'base'); };
  function baseStart(cp, net) {
    const B = G.tkwBase; if (!B) { T._baseDone && T._baseDone(); return; }
    T.seg = 'base';
    if (net) { B.start({ cp, net, obj: t => T.obj(t), note: (t, d) => T.note(t, d), onDone: () => { const N = NET(); if (net.role === 'host' && N && N.host) N.next('heli'); }, onFail: net.role === 'host' ? netFailed : () => { } }); return; } // 멀티플레이: 다음 구간 · 실패는 방장만
    B.start({ cp, obj: t => T.obj(t), note: (t, d) => T.note(t, d), onDone: () => { T.seg = ''; T._baseDone && T._baseDone(); }, onFail: failed });
  }
  async function failed() { // 'base' 에서 쓰러짐 → 실패 카드
    if (!T.on || T.seg !== 'base') return; // 기지 구간이 이미 끝났으면 (다음 역할 카드가 떴으면) 카드를 겹치지 않음
    const r = await card([['임무 실패', 'b'], ['북한군에게 당했다', 's']], { buttons: [['체크포인트에서 다시'], ['처음 화면으로']], cls: 'fail' });
    if (r === 0) { G.tkwBase && G.tkwBase.retry(); lock(); } else toHome();
  }
  function stopAll() {
    try { G.tkwBase && G.tkwBase.stop(); } catch (e) { G.err('[tkw] ' + e); }
    airStop();
    T.seg = ''; T.obj('');
  }
  function toHome() {
    T.on = false; stopAll(); closeMenu(); G.paused = false; T._baseDone = null; G.sfx.duck && G.sfx.duck(0); // 일시정지 메뉴에서 왔으면 낮춘 음악 · 지속음을 되돌림 (closeMenu 는 T.on 일 때만)
    ui.card.className = ''; T.busy = 0; showHome(1);
  }
  T.home = toHome;
  let escT = 0; // 포인터 고정이 풀려 일시정지가 열린 때
  const lock = () => { if (!touch() && T.seg === 'base' && G.tkwBase && G.tkwBase.live && G.tkwBase.live() && G.canvas.requestPointerLock) try { G.canvas.requestPointerLock(); } catch (e) { } }; // 걸어서 조작할 수 있을 때만 (쓰러진 뒤 · 호출을 마친 뒤에는 잡지 않음)

  /* ── 멀티플레이 (G.tkwNet): 방장이 보낸 장면 순서대로 (혼자의 run() 은 쓰지 않음) ── */
  const NET0 = () => G.tkwNet || null, NET = () => G.tkwNet && G.tkwNet.inRoom && G.tkwNet.play ? G.tkwNet : null;
  const ngst = () => !!(G.tkwNet && G.tkwNet.guest && G.tkwNet.play); // 손님이 함께 진행 중: 내 일시정지 · 세로 화면이 세계를 멈추지 않음 (자리 비움)
  const crOff = () => { if (!T.cr) return; T.cr = 0; crT && cancelAnimationFrame(crT); ui.cr.style.display = 'none'; }; // 크레딧을 조용히 닫음
  const LN = { base: cs => [['스토리 · 대한민국편', 'k'], ['북한 기지 : 고선옥을 찾아서', 'b'], ['플레이어 · 국정원 요원 · ' + cs, 's'], ['K2 소총 · K5 권총 · 주먹 · 청산가리 주사기', 'x']],
    heli: cs => [['역할 변경', 'k'], [HU, 'b'], ['헬리콥터 탑승', 's'], [cs, 'x']], nuke: cs => [['역할 변경', 'k'], ['CIA 요원', 'b'], [cs, 'x']] };
  let ngo = null; // 지금 장면 {seg, e 판, cp, st 구간 시작함, cd 카드 떠 있음, fail} — 구간을 시작하기 전에 온 다시 하기 · 카드 중에 온 실패는 카드를 닫지 않고 맞춤 (늦게 온 친구)
  const gOut = (g, ok) => { g.cd = 0; if (!ok || !g.fail) return; const f = g.fail; g.fail = ''; T.netFail(f); }; // 카드가 걷힐 때: 카드 중에 온 실패를 이제 보임
  T.netGo = (seg, o = {}) => { // 장면 카드 → (까매지면) 앞 구간을 치우고 이 구간 시작 · 끝 = 끝 카드 → 크레딧
    const N = NET0(); if (!N || !LN[seg] && seg !== 'end') return;
    T.cardEnd(); crOff(); closeMenu(); N.ui.hide(); T.on = true; showHome(0); G.sfx.init(); T._baseDone = null;
    const g = ngo = { seg, e: N.ep, cp: o.cp, st: +(seg === 'end'), cd: +(seg !== 'end'), fail: '' }, ok = () => T.on && ngo === g && N.ep === g.e && N.play, net = { role: N.host ? 'host' : 'guest', pid: N.pid, slot: N.pid, late: !!o.late }, cs = N.cs(N.pid);
    if (seg === 'end') { card([['제 3차 한국전쟁', 'k'], ['끝', 'b']], { hold: 2.8, mid: () => { if (ok()) stopAll(); } }).then(() => { if (!ok()) return; T.on = false; credits(1); }); return; }
    if (seg === 'base') { card(LN.base(cs), { hold: o.late ? 1.6 : 3.4, mid: () => { if (!ok()) return; airStop(); G.tkwBase && G.tkwBase.stop(); T.obj(''); baseStart(g.cp, net); g.st = 1; }, out: () => gOut(g, ok()) }).then(() => { if (ok() && !T.busy) lock(); }); return; }
    let p = null;
    card(LN[seg](cs), { hold: o.late ? 1.6 : 2.4, emb: EMB[seg], cls: CLS[seg], mid: () => { if (!ok()) return; G.tkwBase && G.tkwBase.stop(); airStop(); T.obj(''); }, out: () => { const k = ok(); if (k) { p = airGo(seg, net); g.st = 1; } gOut(g, k); } })
      .then(async () => { if (!p) return; const r = await p, okS = () => T.on && N.play && N.seg === seg; if (!okS()) return; if (!r) await card([[seg === 'heli' ? '헬리콥터 구간' : '핵폭탄 구간', 'b'], ['준비 중', 's']], { hold: 1.6 }); if (okS() && N.host) N.next(seg === 'heli' ? 'nuke' : 'end'); }); // 끝: 같은 구간이면 (하늘 구간 다시 하기는 판(ep)을 바꾸지만 같은 구간)
  };
  async function netFailed() { // 방장: 모두 쓰러짐 → 손님에게 알리고 (기다리는 카드) 방장 카드 → 체크포인트에서 다시 (모두) · 방으로 돌아가기
    const N = NET(); if (!N || !N.host || !T.on || T.seg !== 'base') return;
    N.fail('base'); N.up(); closeMenu(); const e0 = N.ep, still = () => NET() && N.ep === e0 && T.on;
    for (;;) {
      const r = await new Promise(res => card([['임무 실패', 'b'], ['북한군에게 당했다', 's']], { buttons: [['체크포인트에서 다시'], ['방으로 돌아가기']], cls: 'fail', out: res }));
      if (!still() || r < 0) return;
      if (r === 0) { N.retry('base', G.tkwBase && G.tkwBase.cp ? G.tkwBase.cp() : undefined); return; }
      const c = await new Promise(res => card([['방으로 돌아갈까요? 모두 방으로 돌아가요', 's']], { buttons: [['방으로 돌아가기'], ['돌아가기']], out: res }));
      if (!still() || c < 0) return;
      if (c === 0) { N.toRoom(); return; }
    }
  }
  async function gWait(N) { // 손님 (기지): 기다리는 실패 카드 — 방장의 다시 하기 · 방으로가 T.cardEnd 로 닫음 · 방 나가기 (확인)
    const e0 = N.ep, still = () => NET() && N.ep === e0 && T.on;
    for (;;) {
      const r = await new Promise(res => card([['임무 실패', 'b'], ['북한군에게 당했다', 's'], ['방장이 다시 시작하기를 기다리는 중', 'x']], { buttons: [['방 나가기']], cls: 'fail', out: res }));
      if (!still() || r < 0) return;
      const c = await new Promise(res => { card([['방을 나갈까요?', 's']], { buttons: [['방 나가기'], ['돌아가기']], out: res }); fi = 1; focus(ui.card.querySelectorAll('nav button')); }); // 처음 고른 단추 = 돌아가기 (Enter 두 번에 나가지 않게)
      if (!still() || c < 0) return;
      if (c === 0) { N.leave(); return; }
    }
  }
  T.netFail = seg => { // 손님: 방장이 실패를 알림 → 기지 = 기다리는 카드 (방 나가기 단추만) · 하늘 = 그 모듈의 카드
    const N = NET(); if (!N) return; const g = ngo;
    if (g && g.cd && T.on) { g.fail = seg; return; } // 장면 카드 중 (늦게 온 친구): 카드가 걷힐 때 보임 (카드를 겹치지 않음)
    N.up(); closeMenu();
    if (seg === 'base') gWait(N);
    else { const A = AIR(); A && A.net && A.net.fail && A.net.fail(); }
  };
  T.netRetry = (seg, cp) => { // 모두 (방장 포함): 체크포인트에서 다시
    const N = NET(); if (!N) return; const g = ngo; if (g) g.fail = '';
    if (g && g.seg === seg && !g.st && T.on) { g.e = N.ep; if (cp) g.cp = cp; return; } // 늦게 온 카드가 아직 구간을 시작하기 전: 카드는 그대로 · 새 판(ep)으로 시작
    T.cardEnd(); closeMenu();
    if (seg === 'base') { if (G.tkwBase && G.tkwBase.on) { G.tkwBase.retry(cp); lock(); } }
    else { const A = AIR(); A && A.on && A.retry && A.retry(); }
  };
  T.netBack = () => { // 모두 방 화면으로 (크레딧 뒤 · 방장의 방으로 돌아가기)
    T.on = false; stopAll(); closeMenu(); G.paused = false; T._baseDone = null; T.cardEnd(); ui.card.className = ''; T.busy = 0; crOff(); G.sfx.duck && G.sfx.duck(0);
    showHome(1); setPanel('mp'); G.sfx.music('calm'); G.tkwNet && G.tkwNet.ui.room();
  };
  T.netClosed = why => { // 게임 중에 방이 끝남 → 카드 하나 → 처음 화면 (멀티플레이)
    T.on = false; stopAll(); closeMenu(); G.paused = false; T._baseDone = null; T.cardEnd(); crOff(); G.sfx.duck && G.sfx.duck(0);
    const L = { close: [['방이 닫혔어요', 'b'], ['방장이 나갔어요', 's']], lost: [['연결이 끊겼어요', 'b'], ['방장과 연결이 끊겼어요', 's']], kick: [['방에서 내보내졌어요', 'b']], ver: [['버전이 달라 참가할 수 없어요', 'b']] }[why] || [['방이 닫혔어요', 'b']];
    card(L, { buttons: [['확인']] }).then(() => { if (!T.on) { showHome(1); setPanel('mp'); } });
  };

  /* ── 홈 ── */
  function showHome(v) {
    home = !!v; ui.ov.style.display = v ? '' : 'none';
    if (v) { panel = 'home'; setPanel('home'); G.sfx.music && G.sfx.music('calm'); }
    G.tkwBase && G.tkwBase.ambient && G.tkwBase.ambient(home);
  }
  function setPanel(p) {
    panel = p; ui.ov.querySelectorAll('[data-p]').forEach(e => e.style.display = e.dataset.p === p ? '' : 'none');
    fi = 0; focus(ui.ov.querySelectorAll(`[data-p=${p}] button:not([disabled])`));
  }
  function focus(L) { L = [...L]; L.forEach((b, i) => b.classList.toggle('f', i === fi)); return L; }
  const curButtons = () => menu ? [...ui.menu.querySelectorAll('.pg:not([hidden]) button, .pg:not([hidden]) input')].filter(b => b.offsetParent) : ui.card.classList.contains('v') ? [...ui.card.querySelectorAll('nav button')] : home ? [...ui.ov.querySelectorAll(`[data-p=${panel}] button`)].filter(b => b.offsetParent) : [];
  function toast(t) { const e = ui.toast; e.textContent = t; e.classList.add('v'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('v'), 1800); }
  function act(a) {
    G.sfx.init();
    if (a === 'mp') setPanel('mp');
    else if (a === 'set') openMenu('set');
    else if (a === 'cr') credits(0);
    else if (a === 'quit') { try { D && D.quit ? D.quit() : window.close(); } catch (e) { } }
    else if (a === 'mk') NET0() ? NET0().ui.create() : toast('준비 중');
    else if (a === 'jn') NET0() ? NET0().ui.join() : toast('준비 중');
    else if (a === 'go') T.start('base');
    else if (a === 'bk') setPanel('home');
    else if (a === 'upd') applyUpd();
  }
  function applyUpd() { if (!UPD || T.on || T.cr || G.tkwNet && G.tkwNet.inRoom) return; try { Promise.resolve(UPD.apply()).then(ok => { if (!ok) updR = false; }, () => { updR = false; }); } catch (e) { updR = false; } } // 새 게임으로 다시 불러오기 — 홈 · 방 밖에서만 (게임 중 · 방 안에서는 절대 안 함)

  /* ── 설정 · 일시정지 (같은 창: 쪽 'pause' · 'set') ── */
  const QL = [['자동', ''], ['낮음', 'Low'], ['보통', 'Medium'], ['높음', 'High'], ['최고', 'Max']];
  function openMenu(m) {
    if (m === 'pause' && (!T.on || menu === 'pause' || T.busy)) return; // 장면 카드 중에는 열지 않음 (카드 시계는 실제 시간)
    const was = menu; menu = m; ui.menu.style.display = 'grid'; ui.menu.querySelectorAll('.pg').forEach(p => p.hidden = p.dataset.m !== m);
    if (m === 'pause') { const N = NET(), g = !!(N && !N.host); [['cp', !g], ['home', !N], ['room', N && N.host], ['lv', g]].forEach(([c, v]) => { const b = ui.menu.querySelector(`[data-c=${c}]`); b && (b.style.display = v ? '' : 'none'); }); } // 멀티플레이: 방장 = 방으로 돌아가기 · 손님 = 방 나가기
    if (T.on && !was) { if (ngst()) G.keys = {}; else G.paused = true; G.sfx.duck && G.sfx.duck(1); } // 손님: 세계는 그대로 (자리 비움)
    try { document.pointerLockElement && document.exitPointerLock(); } catch (e) { }
    syncSet(); fi = 0; focus(curButtons());
  }
  function closeMenu() { if (!menu) return; menu = ''; ui.menu.style.display = 'none'; if (T.on) { if (!ngst()) G.paused = held ? true : false; G.keys = {}; G.sfx.duck && G.sfx.duck(0); } }
  function resume() { closeMenu(); lock(); }
  function back() { if (menu === 'set' && T.on || menu === 'cf') openMenu('pause'); else if (menu === 'set') closeMenu(); else if (menu === 'pause') resume(); }
  function openCf() { // 멀티플레이 확인: 방장 = 모두 방으로 · 손님 = 방 나가기
    const N = NET(); if (!N) return; if (!menu) { openMenu('pause'); if (!menu) return; }
    ui.menu.querySelector('[data-m=cf] h2').textContent = N.host ? '방으로 돌아갈까요? 모두 방으로 돌아가요' : '방을 나갈까요?';
    ui.menu.querySelector('[data-c=cfy]').textContent = N.host ? '방으로 돌아가기' : '방 나가기'; openMenu('cf'); fi = 1; focus(curButtons());
  }
  function syncSet() {
    const r = ui.menu;
    r.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', (b.dataset.q || '') === (cfg.q || '')));
    r.querySelector('[data-k=vol]').value = cfg.vol; r.querySelector('[data-k=vol]+output').textContent = Math.round(cfg.vol * 100) + '%';
    r.querySelector('[data-k=sens]').value = cfg.sens; r.querySelector('[data-k=sens]+output').textContent = cfg.sens.toFixed(1) + 'x';
    r.querySelectorAll('[data-l]').forEach(b => b.classList.toggle('on', b.dataset.l === (G.lang || 'ko')));
  }
  function applyCfg() { G.sfx.volume && G.sfx.volume(cfg.vol); ls(KEY, cfg); }
  // mod_touch 가 쓰는 껍데기 (일시정지 버튼 · 세로 화면 멈춤 · 안드로이드 뒤로 가기)
  G.desktop = {
    get menu() { return menu; }, cfg, web: !app,
    pause() { openMenu('pause'); }, resume, back() { if (G.tkwNet && G.tkwNet.ui && G.tkwNet.ui.back()) return; back(); }, settings() { openMenu('set'); }, toTitle() { if (NET()) openCf(); else toHome(); }, // 안드로이드 뒤로: 로비 화면 먼저
    hold(v) { v = v ? 1 : 0; if (v === held) return; held = v; if (v && T.on) { if (!ngst()) G.paused = true; } else if (!v && T.on && !menu) { if (!ngst()) G.paused = false; G.keys = {}; } }, // 바뀔 때만 (mod_touch 가 자주 부름) · 손님은 세계를 멈추지 않음
    held: () => !!held,
  };

  /* ── 크레딧 (끝 · 홈에서) ── */
  const CAST = [['김민수', '국정원 요원 · 김민철의 남동생', 1], ['고선옥', '후조선 장교 · 고혁명의 여동생'], ['김민철', '김민수의 형'], ['고혁명', '고선옥의 오빠'], ['북한군 병사들', '북한 기지'], ['제808특수임무대 (808SMU)', ''], ['군사경찰 특수임무대 (SDT)', ''], ['미국 중앙정보국 (CIA)', '']];
  const EK = n => G.tkwEmb ? G.tkwEmb.key(n) : ''; // 부대 (마크가 있으면 크레딧에서 마크 줄로)
  function credits(end) {
    const c = ui.cr; showHome(0); G.sfx.init(); G.sfx.music('credits', 1.2);
    c.querySelector('.in').innerHTML = `<div class=lg><b>THIRD</b><b>KOREAN WARS</b><small>제 3차 한국전쟁</small></div>`
      + `<section><h3>개발사</h3><p class=n>CLKKY STUDIO</p></section>`
      + `<section><h3>총괄</h3><h4>총괄 디렉터</h4><p class=n>조*준</p></section>`
      + `<section><h3>프로그래밍 · 그래픽 · 사운드</h3><p class=n>Claude Code (Anthropic)</p></section>`
      + `<section><h3>연출</h3><h4>스토리 기획</h4><p class=n>조*준</p></section>`
      + `<section><h3>이야기</h3><p class=c>북한 기지 : 고선옥을 찾아서<span><i> · </i>대한민국편</span></p><p class=c>헬기 출격<span><i> · </i>${HU}</span></p><p class=c>스텔스 폭격기<span><i> · </i>CIA 요원</span></p></section>`
      + `<section><h3>등장인물</h3>${CAST.filter(([n]) => !EK(n)).map(([n, r, pl]) => `<div class=r><b>${esc(n)}</b><small>${pl ? '<em>플레이어</em>' : ''}${r ? `<span>${esc(r)}</span>` : ''}</small></div>`).join('')}${G.tkwEmb ? G.tkwEmb.row(CAST.map(c => c[0]).filter(EK)) : ''}</section>`
      + `<section><h3>등장 무기</h3><div class=w><span>K2 소총</span><span>K5 권총</span><span>주먹</span><span>청산가리 주사기</span><span>무전기</span><span>M134 미니건</span><span>플레어</span><span>핵폭탄</span></div></section>`
      + `<section><h3>만든 방법</h3><p class=m>Three.js 기반 자체 엔진 (WebGPU · WebGL2)</p><p class=m>모델은 Blender 스크립트로, 텍스처 · 음악 · 효과음은 코드로 만들었습니다</p></section>`
      + `<div class=ty><p>플레이해 주셔서 감사합니다</p><small>© 2026 CLKKY STUDIO</small></div>`;
    c.style.display = 'block'; c.classList.remove('out'); const inr = c.querySelector('.in'); inr.style.transform = 'translateY(100vh)';
    const t0 = performance.now(); crT && cancelAnimationFrame(crT);
    const H = () => inr.scrollHeight + innerHeight * .5, dur = 52;
    const step = () => {
      const u = Math.min(1, (performance.now() - t0) / 1000 / dur), e = u < .9 ? u / .9 * .93 : .93 + .07 * (1 - (1 - (u - .9) / .1) ** 2);
      inr.style.transform = `translateY(${innerHeight - e * H()}px)`;
      if (u < 1 && c.style.display === 'block') crT = requestAnimationFrame(step); else if (u >= 1) setTimeout(closeCredits, 2500);
    };
    crT = requestAnimationFrame(step); T.cr = 1;
  }
  function closeCredits() {
    if (!T.cr) return; T.cr = 0; crT && cancelAnimationFrame(crT); ui.cr.style.display = 'none';
    const N = NET(); if (N) { if (N.host) { N.toRoom(); return; } G.sfx.music('calm', 1.5); showHome(1); setPanel('mp'); N.ui.room(); return; } // 멀티플레이: 방장이 닫으면 모두 방으로 · 손님은 먼저 방 화면에서 기다림
    G.sfx.music('calm', 1.5); showHome(1);
  }
  T.credits = credits; T.toast = toast; T.panel = setPanel;
  G.lobby = { back() { if (G.tkwNet && G.tkwNet.ui && G.tkwNet.ui.back()) return true; if (menu || T.on) return false; if (T.cr) { closeCredits(); return true; } if (home && panel !== 'home') { setPanel('home'); return true; } return false; } }; // 안드로이드 뒤로 (mod_touch skwBack 이 먼저 물음): 로비 화면 → 멀티플레이 칸 → 홈 · 크레딧 = 건너뛰기 · 홈이면 false (앱이 종료 안내) — TKW 에는 mod_lobby 가 없음

  /* ── 입력: 메뉴 키보드 · Esc · 포인터 고정 ── */
  addEventListener('keydown', e => {
    if (e.repeat && !/^Arrow/.test(e.code)) return;
    const B = curButtons(), k = e.code;
    if (k === 'F11' && app && D.setFullscreen && D.isFullscreen) { e.preventDefault(); try { D.isFullscreen().then(f => D.setFullscreen(!f)).catch(() => { }); } catch (x) { } return; } // PC 앱: 전체 화면 켜기 · 끄기 (앱은 전체 화면으로 시작)
    if (T.cr) { if (k === 'Escape' || k === 'Enter' || k === 'Space') { e.preventDefault(); closeCredits(); } return; }
    if (k === 'Escape') {
      if (menu) { e.preventDefault(); if (performance.now() - escT < 600) return; back(); return; } // 고정이 풀리며 방금 열린 일시정지를 같은 Esc 로 바로 닫지 않음
      if (T.on && !T.busy) { e.preventDefault(); openMenu('pause'); return; }
      if (home && panel !== 'home') { setPanel('home'); return; }
      return;
    }
    if (!B.length || !(menu || home || ui.card.classList.contains('v'))) return;
    if (T.on && !menu && !ui.card.classList.contains('v')) return;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); fi = (fi + (k === 'ArrowDown' ? 1 : B.length - 1)) % B.length; focus(B); }
    else if (k === 'Enter' || k === 'NumpadEnter') { const b = B[fi]; if (b && b.tagName === 'BUTTON') { e.preventDefault(); b.click(); } }
  });
  document.addEventListener('pointerlockchange', () => { // 고정이 풀리면 (Esc · 창 전환) → 일시정지 (걸어서 조작하는 구간 · 하늘 구간 조작 중)
    if (document.pointerLockElement) { if (menu || ui.card.classList.contains('v') && ui.card.querySelector('nav')) try { document.exitPointerLock(); } catch (e) { } return; } // 늦게 잡힌 고정이 메뉴 · 버튼 카드를 가리면 바로 풂
    if (!T.on || menu || T.busy || touch()) return;
    const A = AIR(), air = A && A.on && A.live && A.live();
    if (air || T.seg === 'base' && G.tkwBase && G.tkwBase.live && G.tkwBase.live()) { escT = performance.now(); openMenu('pause'); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && T.on && !menu && !touch()) openMenu('pause'); });
  // 터치 (mod_touch): 지금 장면이 어떤 조작인지
  const tExt = () => {
    if (!T.on || T.busy || ui.card.classList.contains('v')) return T.on ? { n: 'tkw' } : null;
    if (T.seg === 'base' && G.tkwBase && G.tkwBase.touch) return Object.assign({ n: 'tkw' }, G.tkwBase.touch());
    const A = AIR(); if (A && A.on) return Object.assign({ n: 'tkw' }, A.touch ? A.touch() : {}); // 하늘 구간: 터치는 #tkaT 가 받음 → 이동 · 시점 · 버튼 없음 (일시정지 버튼만)
    return { n: 'tkw' };
  };

  /* ── 홈 배경: 밤의 기지 위를 천천히 도는 카메라 ── */
  function homeCam(dt) {
    homeT += dt; const M = G.tkwMap; if (!M) return;
    M.on = true; M.alarm = 0; M.sweep(dt);
    const a = homeT * .045 + 2.2, r = 74, c = G.cam;
    c.pos = [Math.sin(a) * r, 26 + 4 * Math.sin(homeT * .11), Math.cos(a) * r - 4]; c.target = [Math.sin(a + .9) * 14, 2, Math.cos(a + .9) * 10 + 6]; c.up = [0, 1, 0]; c.fov = .9; c.near = .3;
    G.shadowFocus = [0, 0, 0]; G.shadowRange = 80;
  }

  G.register('tkw', {
    init() {
      G.css(`#ov.tkh{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr);align-content:center;padding:0 7vw;background:linear-gradient(90deg,#000c 0%,#0008 38%,#0000 70%);pointer-events:auto;font-family:system-ui,'Malgun Gothic','Apple SD Gothic Neo',sans-serif;color:#e8edf2}
#ov.tkh .tt small{display:block;font:800 clamp(13px,1.5vw,20px)/1 system-ui;letter-spacing:.5em;color:#c9302c}
#ov.tkh h1{margin:.12em 0 0;font:900 clamp(40px,6.4vw,104px)/.95 system-ui,'Malgun Gothic',sans-serif;letter-spacing:.02em;color:#f2f5f8;text-shadow:0 4px 30px #000}
#ov.tkh h1 b{display:block;font-weight:900}#ov.tkh h1 b+b{color:#d8dde3}
#ov.tkh .su{margin:.5em 0 0;font:700 clamp(15px,1.8vw,26px) system-ui,'Malgun Gothic',sans-serif;letter-spacing:.32em;color:#c9d2db}
#ov.tkh .tg{margin:.9em 0 0;font-size:clamp(12px,1.05vw,15px);letter-spacing:.12em;color:#8796a6}
#ov.tkh nav{display:grid;justify-items:start;gap:.35em;margin-top:2.2em}
#ov.tkh nav button,#tkm button,#tkcard nav button{font:700 clamp(15px,1.45vw,21px) system-ui,'Malgun Gothic',sans-serif;letter-spacing:.14em;color:#dfe6ee;background:none;border:0;border-left:3px solid #fff0;padding:.45em 1.1em .45em .9em;cursor:pointer;text-align:left;transition:all .15s}
#ov.tkh nav button:hover,#ov.tkh nav button.f,#tkm button.f,#tkm button:hover,#tkcard nav button.f,#tkcard nav button:hover{color:#fff;border-left-color:#c9302c;background:linear-gradient(90deg,#c9302c33,#0000);padding-left:1.3em}
#ov.tkh nav button small{margin-left:.8em;font-size:.68em;letter-spacing:.08em;color:#8796a6}
#ov.tkh nav .pri{color:#fff;background:linear-gradient(90deg,#c9302c55,#0000)}
#ov.tkh .mp p{max-width:30em;margin:.4em 0 0;font-size:clamp(12px,1.1vw,15px);line-height:1.6;color:#9fb1c4}
#ov.tkh h2{margin:1.2em 0 0;font:800 clamp(20px,2.2vw,32px) system-ui,'Malgun Gothic',sans-serif;letter-spacing:.2em}
#ov.tkh .ver{position:absolute;left:7vw;bottom:14px;font:11px ui-monospace,monospace;color:#6b7a8a}
#ov.tkh .upd{position:absolute;left:calc(7vw + 56px);bottom:8px;padding:.35em .9em;border:1px solid #c9302c;border-radius:6px;background:#1a0a0acc;color:#f2f5f8;font:600 12px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.06em;cursor:pointer}#ov.tkh .upd:hover{background:#c9302c}html.touch #ov.tkh .upd{min-height:36px;bottom:calc(6px + var(--sb))}
#ov.tkh .k{margin-top:2.2em;font-size:12px;color:#6b7a8a;letter-spacing:.06em}
#ov.tkh .lng{top:auto;bottom:14px;right:14px}
#tkt{position:absolute;left:50%;bottom:14%;transform:translateX(-50%);padding:.5em 1.4em;border-radius:8px;background:#000c;border:1px solid #fff3;color:#fff;font:600 15px system-ui,'Malgun Gothic',sans-serif;opacity:0;transition:opacity .25s;pointer-events:none;z-index:9}#tkt.v{opacity:1}
#tkcard{position:absolute;inset:0;z-index:8;display:none;place-content:center;justify-items:center;gap:.5em;background:#000;color:#e8edf2;text-align:center;opacity:0;transition:opacity .6s;pointer-events:auto;font-family:system-ui,'Malgun Gothic','Apple SD Gothic Neo',sans-serif;padding:0 6vw}
#tkcard.v{display:grid}#tkcard.in{opacity:1}
#tkcard .k{font:700 clamp(12px,1.3vw,17px) system-ui;letter-spacing:.45em;color:#c9302c}
#tkcard .b{font:900 clamp(30px,5vw,72px)/1.1 system-ui,'Malgun Gothic',sans-serif;letter-spacing:.06em;word-break:keep-all}
#tkcard .s{font:600 clamp(14px,1.7vw,22px) system-ui,'Malgun Gothic',sans-serif;letter-spacing:.2em;color:#b9c4cf}
#tkcard .x{margin-top:1.2em;font:500 clamp(11px,1.1vw,14px) system-ui;letter-spacing:.18em;color:#7d8b99}
#tkcard nav{display:grid;gap:.3em;margin-top:1.6em;justify-items:center}#tkcard.fail .b{color:#ff6b5c}#tkcard .b span{display:inline-block}#tkcard.u2 .b{font-size:clamp(24px,3.6vw,52px)}
#tko{position:absolute;left:calc(18px + var(--sl,0px));top:calc(16px + var(--st,0px));max-width:min(440px,46vw);display:none;padding:.55em .95em .6em;border-left:3px solid #c9302c;background:linear-gradient(90deg,#000b,#0000);color:#fff;font-family:system-ui,'Malgun Gothic',sans-serif;pointer-events:none}
#tko b{display:block;font:800 11px system-ui;letter-spacing:.35em;color:#ff8a7a}#tko p{margin:.2em 0 0;font:700 clamp(13px,1.25vw,17px)/1.45 system-ui,'Malgun Gothic',sans-serif;word-break:keep-all}#tko small{display:block;margin-top:.25em;font:600 12px system-ui;color:#c9d2db;letter-spacing:.06em}#tko small:empty{display:none}
#tko.nw{animation:tkon 1.2s}@keyframes tkon{0%{background:linear-gradient(90deg,#c9302ccc,#0000)}100%{background:linear-gradient(90deg,#000b,#0000)}}
#tkn{position:absolute;left:50%;top:18%;transform:translateX(-50%);padding:.35em 1.1em;border-radius:6px;background:#000a;color:#fff;font:700 clamp(13px,1.3vw,17px) system-ui,'Malgun Gothic',sans-serif;letter-spacing:.06em;opacity:0;transition:opacity .3s;pointer-events:none;white-space:nowrap}#tkn.v{opacity:1}
#tkm{position:absolute;inset:0;z-index:7;display:none;place-content:center;background:#000d;color:#e8edf2;pointer-events:auto;font-family:system-ui,'Malgun Gothic',sans-serif}
#tkm .pg{min-width:min(560px,86vw)}#tkm h2{margin:0 0 .6em;font:800 clamp(24px,3vw,40px) system-ui,'Malgun Gothic',sans-serif;letter-spacing:.2em}
#tkm .row{display:grid;grid-template-columns:8.5em 1fr;align-items:center;gap:.8em;margin:.55em 0;font-size:15px}#tkm .row>span{color:#9fb1c4;letter-spacing:.08em}
#tkm .row div{display:flex;flex-wrap:wrap;gap:.35em;align-items:center}#tkm .row div button{font-size:14px;padding:.35em .9em;border:1px solid #fff3;border-radius:6px;letter-spacing:.06em}#tkm .row div button.on{background:#e8edf2;color:#0b0f14;border-color:#fff}#tkm .row div i.ez{font-style:normal;font-size:14px;padding:.35em .9em;border:1px solid #fff;border-radius:6px;letter-spacing:.06em;background:#e8edf2;color:#0b0f14}
#tkm input[type=range]{width:min(260px,40vw);accent-color:#c9302c}#tkm output{min-width:3.5em;color:#c9d2db;font:13px ui-monospace,monospace}
#tkm .bk{margin-top:1.2em}
#tkc{position:absolute;inset:0;z-index:8;display:none;overflow:hidden;background:#000;color:#e8edf2;text-align:center;pointer-events:auto;font-family:system-ui,'Malgun Gothic',sans-serif}
#tkc .in{position:absolute;left:0;right:0;top:0;will-change:transform}#tkc .lg b{display:block;font:900 clamp(34px,5vw,70px)/1 system-ui;letter-spacing:.06em}#tkc .lg small{display:block;margin-top:.5em;font:700 18px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.3em;color:#9fb1c4}
#tkc section{margin:4.5em auto 0;max-width:640px}#tkc h3{margin:0 0 .9em;font:700 13px system-ui;letter-spacing:.45em;color:#c9302c}#tkc h4{margin:.9em 0 .2em;font:500 13px system-ui,'Malgun Gothic',sans-serif;color:#8796a6;letter-spacing:.1em}
#tkc .n{margin:0;font:800 clamp(18px,2vw,26px) system-ui,'Malgun Gothic',sans-serif}#tkc .c{font:700 18px system-ui,'Malgun Gothic',sans-serif}#tkc .c span{display:block;font-size:14px;color:#9fb1c4}#tkc .c i{display:none}
#tkc .r{margin:.7em 0}#tkc .r b{display:block;font:800 19px system-ui,'Malgun Gothic',sans-serif}#tkc .r small{display:block;color:#8796a6;font-size:13px}#tkc .r em{margin-right:.6em;font-style:normal;color:#ff8a7a}
#tkc .w{display:flex;flex-wrap:wrap;justify-content:center;gap:.5em 1.2em;font:600 15px system-ui,'Malgun Gothic',sans-serif}#tkc .m{margin:.3em 0;color:#b9c4cf}
#tkc .ty{margin:9em 0 6em}#tkc .ty p{font:800 24px system-ui,'Malgun Gothic',sans-serif}#tkc .ty small{color:#6b7a8a}
#tkc .sk{position:absolute;right:16px;bottom:14px;padding:.5em 1.1em;border:1px solid #fff4;border-radius:7px;background:#0008;color:#c9d2db;font:600 13px system-ui,'Malgun Gothic',sans-serif;cursor:pointer;z-index:2}
html.touch #ov.tkh{padding:calc(14px + var(--st)) calc(5vw + var(--sr)) calc(14px + var(--sb)) calc(6vw + var(--sl));align-content:safe center;overflow-y:auto;background:linear-gradient(90deg,#000d,#0009 55%,#0003)}
html.touch #ov.tkh nav button{min-height:44px}html.touch #ov.tkh .lng{position:absolute;grid-column:auto;grid-row:auto;bottom:calc(10px + var(--sb));right:calc(12px + var(--sr))}
html.touch #ov.tkh .tk{position:absolute;right:calc(14px + var(--sr));top:calc(54px + var(--st));grid-column:auto;grid-row:auto;max-width:22em;text-align:right;font-size:12px;line-height:1.6;color:#8796a6}
html.touch #tkm button{min-height:44px}html.touch #ov.tkh .k{display:none}html.touch #tko{left:calc(66px + var(--sl,0px));max-width:min(400px,44vw)}body:has(#tka) #tko{max-width:max(200px,min(440px,calc(50vw - 150px)))}html.touch body:has(#tka) #tko{max-width:max(190px,min(400px,calc(50vw - 184px)))}@media(max-height:480px){#ov.tkh nav{margin-top:1em;gap:0}#ov.tkh .tg{display:none}#ov.tkh h1{font-size:clamp(30px,5vw,56px)}}`);
      // 홈 (위 CSS 끝: 하늘 구간 HUD #tka 가 있으면 목표 상자를 좁혀 가운데 위 거리 표시와 겹치지 않게)
      ui.ov = G.el('div', { id: 'ov', className: 'tkh', innerHTML:
        `<div data-p=home><div class=tt><small data-i18n-skip>CLKKY STUDIO</small><h1 data-i18n-skip><b>THIRD</b><b>KOREAN WARS</b></h1><p class=su>제 3차 한국전쟁</p><p class=tg>통일된 한반도 · 후조선의 음모를 막아라</p></div>`
        + `<nav><button data-a=mp class=pri>멀티플레이</button><button data-a=set>설정</button><button data-a=cr>크레딧</button>${app ? '<button data-a=quit>게임 종료</button>' : ''}</nav><div class=k>↑ ↓ 고르기 · Enter 확인</div></div>`
        + `<div data-p=mp class=mp style="display:none"><div class=tt><small data-i18n-skip>THIRD KOREAN WARS</small></div><h2>멀티플레이</h2><p>친구와 함께 방을 만들거나 참가해요. 바로 진행을 누르면 혼자서 시작해요.</p>${G.tkwNet ? `<p class=mx>최대 ${G.tkwNet.MAX}명 · 모두 같은 편</p>` : ''}`
        + `<nav><button data-a=mk>방 만들기</button><button data-a=jn>방 참가</button><button data-a=go class=pri>바로 진행</button><button data-a=bk>◂ 뒤로</button></nav></div>`
        + `<div class=ver data-i18n-skip>v${T.ver}</div><button class=upd data-a=upd hidden>새 버전 준비됨 · 지금 적용</button>` });
      ui.ov.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); b && act(b.dataset.a); });
      ui.toast = G.el('div', { id: 'tkt' });
      // HUD
      ui.obj = G.el('div', { id: 'tko', innerHTML: '<b>목표</b><p></p><small></small>' });
      ui.note = G.el('div', { id: 'tkn' });
      // 카드
      ui.card = G.el('div', { id: 'tkcard' });
      // 설정 · 일시정지
      ui.menu = G.el('div', { id: 'tkm', innerHTML:
        `<div class=pg data-m=pause hidden><h2>일시정지</h2><nav style="display:grid;justify-items:start"><button data-c=res>계속하기</button><button data-c=set>설정</button><button data-c=cp>체크포인트에서 다시</button><button data-c=home>처음 화면으로</button><button data-c=room style="display:none">방으로 돌아가기</button><button data-c=lv style="display:none">방 나가기</button></nav></div>`
        + `<div class=pg data-m=cf hidden><h2></h2><nav style="display:grid;justify-items:start"><button data-c=cfy></button><button data-c=cfn>돌아가기</button></nav></div>`
        + `<div class=pg data-m=set hidden><h2>설정</h2>`
        + `<div class=row><span>난이도</span><div><i class=ez>쉬움</i></div></div>` // 언제나 쉬움 (고를 수 없음 — 혼자 · 함께 모두)
        + `<div class=row><span>그래픽</span><div>${QL.map(([n, q]) => `<button data-q="${q}">${n}</button>`).join('')}</div></div>`
        + `<div class=row><span>소리</span><div><input type=range min=0 max=1 step=.05 data-k=vol><output></output></div></div>`
        + `<div class=row><span>${'마우스 감도'}</span><div><input type=range min=.3 max=3 step=.1 data-k=sens><output></output></div></div>`
        + `<div class=row><span>언어</span><div data-i18n-skip><button data-l=ko>한국어</button><button data-l=en>English</button></div></div>`
        + `<button class=bk data-c=back>◂ 뒤로</button></div>` });
      ui.menu.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; G.sfx.init();
        if (b.dataset.q != null) { cfg.q = b.dataset.q; G.gpu && G.gpu.pick ? G.gpu.pick(cfg.q) : G.setQuality(cfg.q || 'Medium', !!cfg.q); applyCfg(); syncSet(); return; }
        if (b.dataset.l) { G.i18n && G.i18n.set(b.dataset.l); syncSet(); return; }
        const c = b.dataset.c;
        if (c === 'res') resume(); else if (c === 'set') openMenu('set'); else if (c === 'back') back(); else if (c === 'home') toHome();
        else if (c === 'room' || c === 'lv') openCf(); else if (c === 'cfn') openMenu('pause');
        else if (c === 'cfy') { const N = NET(); closeMenu(); if (N) N.host ? N.toRoom() : N.leave(); }
        else if (c === 'cp' && NET()) { const N = NET(); closeMenu(); if (N.host) N.retry(N.seg, N.seg === 'base' && G.tkwBase ? G.tkwBase.cp() : undefined); } // 멀티플레이: 방장이 모두 다시 (손님에게는 이 버튼이 없음)
        else if (c === 'cp') { closeMenu(); if (T.seg === 'base' && G.tkwBase) { G.tkwBase.retry(); lock(); } else { const A = AIR(); A && A.on && A.retry && A.retry(); } } // 하늘 구간: 그 구간을 조작 시작부터
      });
      ui.menu.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; cfg[k] = +e.target.value; applyCfg(); syncSet(); });
      if (touch()) { const s = ui.menu.querySelector('[data-k=sens]'); s && (s.closest('.row').firstChild.textContent = '시점 감도'); }
      // 크레딧
      ui.cr = G.el('div', { id: 'tkc', innerHTML: '<div class=in></div><button class=sk>건너뛰기 ▸</button>' });
      ui.cr.querySelector('.sk').onclick = closeCredits; ui.cr.addEventListener('click', e => { if (e.target === ui.cr) closeCredits(); });
      // 캔버스 클릭 = 포인터 고정 (걸어서 조작하는 구간)
      G.canvas.addEventListener('click', () => { if (T.on && !menu && !T.busy) lock(); });
      // 감도: 마우스 이동량에 곱함 (mod_desktop 이 없으므로 여기서)
      for (const k of ['movementX', 'movementY']) {
        const d = Object.getOwnPropertyDescriptor(MouseEvent.prototype, k);
        if (d && d.get) Object.defineProperty(MouseEvent.prototype, k, { configurable: true, enumerable: d.enumerable, get() { return d.get.call(this) * cfg.sens; } });
      }
      if (G.touch) G.touch.ext = tExt;
      if (cfg.q && G.gpu && G.gpu.pick) try { G.gpu.pick(cfg.q); } catch (e) { }
      applyCfg(); showHome(1); ui.upd = ui.ov.querySelector('.upd');
      if (UPD) try { UPD.onStatus(s => { updR = !!(s && s.state === 'ready'); }); Promise.resolve(UPD.status()).then(s => { if (!s) return; if (s.state === 'ready') updR = true; const v = s.applied && s.current && s.current.version; if (v && ls('tkw-upd-told') !== v) { ls('tkw-upd-told', v); setTimeout(() => toast('새 버전으로 업데이트했어요'), 1200); } }, () => { }); } catch (e) { } // 앱: 상태가 바뀔 때마다 · 이번 실행에 새 게임으로 바뀌었으면 한 번만 알림 (버전마다)
      // 시험 · 개발: ?tkw=base|heli|nuke 바로 시작 · ?tkwcr 크레딧
      const st = G.params.get('tkw'); if (st && /^(base|heli|nuke)$/.test(st)) setTimeout(() => T.start(st), 50);
      if (G.params.has('tkwcr')) setTimeout(() => credits(0), 50);
    },
    update(dt) {
      if (ui.upd) { const h = !(updR && home && !T.on && !T.cr && !(G.tkwNet && G.tkwNet.inRoom)); if (ui.upd.hidden !== h) ui.upd.hidden = h; } // '지금 적용' 은 홈에서만 보임 (바뀔 때만 씀)
      if (G.tkwMap) { const A = AIR(); if (home || T.cr) { homeCam(dt); G.tkwMap.night(); } else if (A && A.on || T.seg !== 'base') G.tkwMap.on = false; } // 하늘 구간 · 구간 사이 카드: 기지 지도 끔
      if (G.post && G.post.dof) { const d = home && !T.cr ? 1 : 0; if (d !== dofW) { dofW = d; G.post.dof(!!d, 66); } } // 엔진 3: 홈 화면 = 배경 흐림 (t ≥ 6 · 카메라 → 기지 가운데 ≈ 66 m) · 바뀔 때만
      if (G.sfx.listener) G.sfx.listener(G.cam.pos, V3.norm(V3.sub(G.cam.target, G.cam.pos)));
    },
  }, 'story');
}
