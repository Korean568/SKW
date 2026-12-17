'use strict';
{ /* ═══ TKW NET — 제 3차 한국전쟁 멀티플레이 (친구와 함께 · 최대 4명 · 언제나 같은 편): 방 · 로비 화면 · 장면 맞춤 · 상태 사진 · 입력 · 친구 모습 (G.tkwNet) ═══
     연결은 mod_net 그대로 씀 (SKW 와 공용 · 직접 연결이 안 되면 신호 서버를 거치는 우회까지 · 1.0.4 신호 길 PeerJS + MQTT): 신호 번호만 tkw3- · tkw3g- 로 바꿈 (SKW 는 skw2- · MQTT 주제도 tkw3/…) → SKW 방과 절대 섞이지 않음 · 버전 표 TAG 가 같아야 참가 · 최대 인원은 여기서 막음
     세션 저장 키: 이 페이지에서만 sessionStorage 'skw-net' → 'tkw-net' (SKW 는 이 모듈을 넣지 않음) · localStorage 는 쓰지 않음
     방장(0번)이 정함: 장면 진행 · 카드 · 실패 · 다시 하기 · 북한군 · 경보 · 정보 · 무전 · 늦게 온 친구 · 처치 판정 / 각자 정함: 자기 몸 · 카메라 · 무기 · 체력 · 쓰러짐 · 되살아남 · 무적 3초
     대사 없음: 친구는 호출 부호(알파 · 브라보 · 찰리 · 델타)로만 · 글자는 로비 · 카드 · HUD · 짧은 알림뿐 (영어: mod_entkwnet)
     사진 (방장 → 손님, 50ms, ≤ 1100 B): 머리 16 B (0x54 · ep · seq · 장면 · 깃발 · 사람 수 · 방장 시계) + 사람 24 B 씩 + 장면 내용 (G.tkwBase.net / G.tkwAir.net 의 enc · dec)
     입력 (손님 → 방장, 50ms, ≤ 64 B): 0x55 · ep · seq · 장면 · 깃발 · 쏜 수 · 자리 · 방향 · x · 이동 · 꼬리(≤ 32 B, ienc · idec) */
  const { sin, cos, atan2, hypot, min, max, PI, round } = Math, TAU = PI * 2;
  const loc = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const TP = 1, TV = String((loc && G.params.get('netver')) || (G.tkw && G.tkw.ver) || 'dev'), TAG = 'tkw1:' + TV;
  const MAX = Math.max(2, Math.min(4, +(loc && G.params.get('tkwmax')) || 4)); // tkwmax: 시험용 (mod_net 이 읽는 netmax 와 다름)
  const SEGC = { base: 1, heli: 2, nuke: 3, end: 4 }, SEGN = ['', 'base', 'heli', 'nuke', 'end'];
  const HOOK = s => s === 'base' ? G.tkwBase && G.tkwBase.net : (s === 'heli' || s === 'nuke') ? G.tkwAir && G.tkwAir.net : null;
  const NT = () => G.net, role = () => G.net ? G.net.role : null, isH = () => role() === 'host', isG = () => role() === 'guest';
  const now = () => performance.now(), wrap = a => atan2(sin(a), cos(a)), esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const toast = t => G.tkw && G.tkw.toast && G.tkw.toast(t);
  const D = { tx: 0, rx: 0, snapMax: 0, inMax: 0, drop: 0, deny: [], late: 0 };
  const PT = new Map(), lateQ = new Set(), RP = new Map(), BK = new Map(), BU = new Map(), TG = new Map(), AV = new Map();
  let ep = 0, play = 0, seg = '', hostPaused = 0, hostLost = 0, selfLeave = 0, failShown = 0, twOK = 0, twW = null, mxR = MAX, badHv = '', seq = 0, hseq = 0, sseq = -1, invT = 0, avOn = 0, lastPz = 0, rpF = -1, known = null, lastSnap = null;

  /* ── 세션 저장 키 바꾸기 (이 페이지에서만: mod_net 의 'skw-net' → 'tkw-net') ── */
  { const SP = Storage.prototype, K = { 'skw-net': 'tkw-net' };
    for (const f of ['getItem', 'setItem', 'removeItem']) { const o = SP[f]; SP[f] = function (k, ...a) { let ss = null; try { ss = window.sessionStorage; } catch (e) { } return o.call(this, this === ss && K[k] || k, ...a); }; } }

  /* ── 신호 번호 · 버전 · 인원 문 (방장: mod_net 의 offer 보다 먼저) ── */
  function gate(m, s) {
    const p = m.payload || {}, h = p.hello || {}, cid = p.connectionId;
    const no = w => { try { s.send(m.src, 'ANSWER', { connectionId: cid, deny: w, hv: TV, hp: TP, dd: 1 }); } catch (e) { } D.deny.push(w); D.deny.length > 20 && D.deny.shift(); return false; }; // dd: 1.0.4 방장 (손님은 이 거절을 그대로 믿음 · 옛 1.0.3 방장의 '가득 참' 은 다시 보낸 제안 탓일 수 있어 3초 기다림)
    if (h.g !== TAG) return no('ver');
    const tk = String(h.tok), re = [...PT].some(([pid, t]) => t === tk && G.net.peers().some(p => p.pid === pid)); // 다시 참가: 아직 방에 있는 (끊긴) 자기 자리일 때만 · 나간 뒤에는 새 사람처럼 셈
    if (!re && G.net.peers().length + 1 >= MAX) return no('full'); // mod_net 은 새 사람을 첫 await 전에 넣음 → 동시에 와도 넘치지 않음
    return true;
  }
  if (G.net) { // 1.0.4: 신호 길마다 (PeerJS · MQTT 중개 서버) 감쌈 — 번호 · 주제는 tkw3 · 제안에 TAG · 방장 문 (ok · buf · ping · tick · redial · close 는 그대로 물려받음)
    const fix = i => String(i).replace(/^skw2(g?)-/, 'tkw3$1-');
    const wsig = s => Object.assign(Object.create(s), {
      open: (i, t, ...a) => s.open(fix(i), t, ...a),
      send: (d, ty, p) => { if (ty === 'OFFER' && p && p.hello) p.hello.g = TAG; return s.send(fix(d), ty, p); },
      onmsg: f => s.onmsg(m => { if (m && m.type === 'OFFER' && G.net.role === 'host' && !(G.net.dup && G.net.dup(m.src, (m.payload || {}).connectionId)) && !gate(m, s)) m.dn = 1; f(m); }) }); // dn: 문이 거절함 (mod_net 은 받은 제안 수만 셈) · 이미 받은 제안 (다른 길 · 다시 보냄) 은 문을 다시 지나지 않음 (방이 그 손님으로 가득 찼어도 같은 답)
    for (const k of Object.keys(G.net.sigs)) { const S0 = G.net.sigs[k]; G.net.sigs[k] = (...a) => wsig(S0(...a)); }
  }

  /* ── 보간 (고리 8칸 · 직선 · 150ms 까지 앞질러 짐작 · 그 뒤 멈춤) — ang: 각도 칸 (넣을 때 펼침) ── */
  const lerpA = (a, b, t) => a + wrap(b - a) * t;
  function ib(n, ang) {
    const R = [], A = ang || [];
    return {
      push(hc, v) {
        const l = R[R.length - 1]; if (l && hc <= l.t) { if (hc < l.t - 2000) R.length = 0; else return; }
        const q = Float32Array.from(v); if (l) for (const i of A) q[i] = l.v[i] + wrap(q[i] - l.v[i]);
        R.push({ t: hc, v: q }); R.length > 8 && R.shift();
      },
      at(t, out) {
        const k = R.length; if (!k) return false; const a = R[k - 1];
        if (k === 1 || t >= a.t) { const b = R[k - 2], u = b && t > a.t ? min(t - a.t, 150) / max(1, a.t - b.t) : 0; for (let i = 0; i < n; i++) out[i] = a.v[i] + (b ? (a.v[i] - b.v[i]) * u : 0); return true; }
        if (t <= R[0].t) { for (let i = 0; i < n; i++) out[i] = R[0].v[i]; return true; }
        for (let j = k - 1; j > 0; j--) { const b = R[j - 1], c = R[j]; if (t >= b.t) { const u = (t - b.t) / max(1e-3, c.t - b.t); for (let i = 0; i < n; i++) out[i] = b.v[i] + (c.v[i] - b.v[i]) * u; return true; } }
        return true;
      },
      clear() { R.length = 0; }, get n() { return R.length; },
    };
  }
  const rt = () => (G.net ? G.net.now() : now()) - 100;

  /* ── 사람 기록 (방장: 손님 입력 · 손님: 사진 속 사람) ── */
  function rec(pid) { let r = RP.get(pid); if (!r) RP.set(pid, r = { pid, p: [0, 0, 0], raw: [0, 0, 0], yaw: 0, pit: 0, f: 0, x: new Uint8Array(6), sh: 0, mv: 0, t: 0, ep: -1, seq: -1, sg: 0, ib: ib(5, [3]) }); return r; }
  const myPid = () => G.net && G.net.role ? G.net.pid : -1;
  function present(pid) {
    if (!G.net || !G.net.role) return false;
    if (isH()) return G.net.peers().some(p => p.pid === pid && p.st !== 'conn');
    return (G.net.room.roster || []).some(r => r.pid === pid);
  }
  function tickRP() { // 프레임마다 한 번: 보간한 자리
    if (rpF === G.frame) return; rpF = G.frame; const t = rt(), o = new Float32Array(5);
    for (const r of RP.values()) if (r.ib.at(t, o)) { r.p[0] = o[0]; r.p[1] = o[1]; r.p[2] = o[2]; r.yaw = o[3]; r.pit = o[4]; }
  }
  function mate(pid) {
    const r = RP.get(pid); if (!r || pid === myPid() || !present(pid)) return null; tickRP();
    const stale = now() - r.t > 2000 || r.ep !== ep, f = r.f;
    return { pid, cs: G.net.cs(pid), p: r.p, yaw: r.yaw, pit: r.pit, f, x: r.x, down: !!(f & 1), away: !!(f & 2) || stale, inv: !!(f & 32), inSeg: !!(f & 64) && !stale, fire: !!(f & 4), raw: r.raw, shots: r.sh & 255, mv: r.mv & 15 ? 3 : 0 };
  }
  function mates() { const L = []; for (const pid of RP.keys()) { const m = mate(pid); m && L.push(m); } return L.sort((a, b) => a.pid - b.pid); }
  function ipos(pid, out) { const r = RP.get(pid); if (!r || !r.ib.n) return null; tickRP(); out = out || [0, 0, 0]; out[0] = r.p[0]; out[1] = r.p[1]; out[2] = r.p[2]; return out; }
  const away = () => isG() ? +!!(G.desktop && (G.desktop.menu || G.desktop.held && G.desktop.held()) || document.hidden) : 0;
  const SR = { p: [0, 0, 0], yaw: 0, pit: 0, f: 0, x: new Uint8Array(6), sh: 0 };
  function selfRec() { // 내 기록 (구간 모듈의 self) + 자리 비움 2 · 무적 32
    const r = SR, h = HOOK(seg); r.p[0] = r.p[1] = r.p[2] = 0; r.yaw = r.pit = 0; r.f = 0; r.x.fill(0); r.sh = 0;
    if (h && h.self && h.live && h.live()) try { h.self(r); } catch (e) { G.err('[tkwnet] self ' + (e.stack || e)); }
    r.f = (r.f & ~34) | (away() ? 2 : 0) | (invT > 0 ? 32 : 0); return r;
  }

  /* ── 사진 (방장) · 입력 (손님) ── */
  const SB = new ArrayBuffer(1400), SVw = new DataView(SB), IB = new ArrayBuffer(96), IV = new DataView(IB);
  const yawU = y => round(((y % TAU) + TAU) % TAU / TAU * 65535), i16 = v => Math.max(-32768, Math.min(32767, round(v)));
  function putRec(v, o, pid, r) {
    v.setUint8(o, pid); v.setUint8(o + 1, r.f & 255); v.setFloat32(o + 2, r.p[0], true); v.setFloat32(o + 6, r.p[1], true); v.setFloat32(o + 10, r.p[2], true);
    v.setUint16(o + 14, yawU(r.yaw), true); v.setInt16(o + 16, i16(r.pit * 1e4), true); for (let i = 0; i < 6; i++) v.setUint8(o + 18 + i, r.x[i] & 255); return o + 24;
  }
  let sT = -1e9, sBuf = null;
  function snapper() { if (!play) return null; const t = now(); if (sBuf && t - sT < 25) return [sBuf]; sT = t; sBuf = snapBuild(); return sBuf ? [sBuf] : null; }
  function snapBuild() {
    const v = SVw, h = HOOK(seg); let o = 16, np = 0, fl = (G.paused && G.tkw && G.tkw.on ? 1 : 0) | (failShown ? 2 : 0);
    v.setUint8(0, 0x54); v.setUint8(1, ep); hseq = (hseq + 1) & 0xffff; v.setUint16(2, hseq, true); v.setUint8(4, SEGC[seg] || 0);
    const me = selfRec(); if (me.f & 1) fl |= 4; o = putRec(v, o, 0, me); np++;
    for (const p of G.net.peers()) { if (p.st === 'conn') continue; const r = RP.get(p.pid); if (!r || r.ep !== ep) continue; o = putRec(v, o, p.pid, r); np++; }
    v.setUint8(6, np); v.setUint8(7, 0); v.setFloat64(8, G.net.now(), true);
    if (h && h.enc && h.live && h.live()) {
      try { const e = h.enc(v, o); if (e > 1100) G.err('[tkwnet] snap > 1100'); else { o = e; fl |= 8; } } catch (e) { G.err('[tkwnet] enc ' + (e.stack || e)); }
    }
    v.setUint8(5, fl); D.snapMax = max(D.snapMax, o); D.tx++;
    return lastSnap = SB.slice(0, o);
  }
  function inputer() {
    if (!play) return null; const v = IV, h = HOOK(seg), r = selfRec(), K = G.keys || {}, aw = r.f & 2;
    v.setUint8(0, 0x55); v.setUint8(1, ep); seq = (seq + 1) & 0xffff; v.setUint16(2, seq, true); v.setUint8(4, SEGC[seg] || 0); v.setUint8(5, r.f & 255); v.setUint16(6, r.sh & 0xffff, true);
    v.setFloat32(8, r.p[0], true); v.setFloat32(12, r.p[1], true); v.setFloat32(16, r.p[2], true); v.setUint16(20, yawU(r.yaw), true); v.setInt16(22, i16(r.pit * 1e4), true);
    for (let i = 0; i < 6; i++) v.setUint8(24 + i, r.x[i] & 255);
    v.setUint8(30, aw ? 0 : (K.KeyW || K.ArrowUp ? 1 : 0) | (K.KeyS || K.ArrowDown ? 2 : 0) | (K.KeyA ? 4 : 0) | (K.KeyD ? 8 : 0) | (K.Space ? 16 : 0));
    let o = 32; if (h && h.ienc && h.live && h.live()) try { o = Math.min(64, Math.max(32, h.ienc(v, 32) | 0)); } catch (e) { G.err('[tkwnet] ienc ' + (e.stack || e)); o = 32; }
    v.setUint8(31, o - 32); D.inMax = max(D.inMax, o); D.tx++;
    return IB.slice(0, o);
  }
  const okV = a => a.every(x => Number.isFinite(x) && Math.abs(x) < 1e6);
  function inDec(v, pid) { // 방장: 손님 입력
    const n = v.byteLength; if (n < 32 || n > 64) return D.drop++;
    const e = v.getUint8(1), sq = v.getUint16(2, true); if (!play || e !== ep) return D.drop++;
    const r = rec(pid); if (r.ep === e && r.seq >= 0 && ((sq - r.seq) & 0xffff) - 1 >= 0x7fff) return D.drop++; // 늦게 온 옛 입력
    const p = [v.getFloat32(8, true), v.getFloat32(12, true), v.getFloat32(16, true)]; if (!okV(p)) return D.drop++;
    r.ep = e; r.seq = sq; r.sg = v.getUint8(4); r.f = v.getUint8(5); r.sh = v.getUint16(6, true); r.raw = p;
    const yaw = v.getUint16(20, true) / 65535 * TAU, pit = v.getInt16(22, true) / 1e4; for (let i = 0; i < 6; i++) r.x[i] = v.getUint8(24 + i);
    r.mv = v.getUint8(30); r.t = now(); r.ib.push(G.net.now(), [p[0], p[1], p[2], yaw, pit]); D.inMax = max(D.inMax, n);
    const tl = v.getUint8(31), h = HOOK(seg); if (tl && r.sg === SEGC[seg] && h && h.idec) try { h.idec(v, 32, min(n, 32 + tl), pid); } catch (x) { G.err('[tkwnet] idec ' + (x.stack || x)); }
  }
  function snapDec(v) { // 손님: 방장 사진
    const n = v.byteLength; if (n < 16) return D.drop++;
    const e = v.getUint8(1), sq = v.getUint16(2, true), sc = v.getUint8(4), fl = v.getUint8(5), np = v.getUint8(6), hc = v.getFloat64(8, true);
    if (!play || e !== ep) return D.drop++;
    if (sseq >= 0 && ((sq - sseq) & 0xffff) - 1 >= 0x7fff) return D.drop++;
    sseq = sq; hostPaused = fl & 1 ? 1 : 0; failShown = fl & 2 ? 1 : 0; D.snapMax = max(D.snapMax, n);
    let o = 16; const me = myPid(), si = SEGN[sc] === 'heli' ? 4 : 2;
    for (let i = 0; i < np && o + 24 <= n; i++, o += 24) {
      const pid = v.getUint8(o); if (pid === me || pid > 9) continue;
      const p = [v.getFloat32(o + 2, true), v.getFloat32(o + 6, true), v.getFloat32(o + 10, true)]; if (!okV(p)) continue;
      const r = rec(pid); r.f = v.getUint8(o + 1); r.raw = p; r.ep = e; r.t = now(); r.sg = sc;
      for (let k = 0; k < 6; k++) r.x[k] = v.getUint8(o + 18 + k); r.sh = r.x[si];
      r.ib.push(hc, [p[0], p[1], p[2], v.getUint16(o + 14, true) / 65535 * TAU, v.getInt16(o + 16, true) / 1e4]);
    }
    lastSnap = v.buffer;
    const h = HOOK(seg); if (fl & 8 && sc === SEGC[seg] && h && h.dec) try { h.dec(v, o, n, hc); } catch (x) { G.err('[tkwnet] dec ' + (x.stack || x)); }
  }
  function onBin(buf, from) {
    try { const v = new DataView(buf); D.rx++; const mg = v.getUint8(0); if (mg === 0x55 && isH()) inDec(v, from); else if (mg === 0x54 && isG()) snapDec(v); else D.drop++; }
    catch (e) { D.drop++; }
  }

  /* ── 메시지 (ctl) ── */
  const send = (t, m) => !!(G.net && isG() && G.net.send(0, Object.assign({}, m, { t, ep })));
  const to = (pid, t, m) => !!(G.net && isH() && G.net.send(pid, Object.assign({}, m, { t, ep })));
  const bcast = (t, m, ex) => G.net && isH() ? G.net.bcast(Object.assign({}, m, { t, ep }), ex) : 0;
  function on(t, fn) { // 구간 모듈의 메시지: 다른 판(ep) · 진행 중이 아닐 때는 버림
    const w = (m, from) => { if (m && m.ep != null && m.ep !== ep) { D.drop++; return; } if (!play && !/^(tw|tgo|tback|tpause)$/.test(t)) return; try { fn(m, from); } catch (e) { G.err('[tkwnet] ' + t + ' ' + (e.stack || e)); } };
    w.fn = fn; (BK.get(t) || BK.set(t, []).get(t)).push(w); G.net && G.net.on(t, w); return fn;
  }
  function off(t, fn) { const a = BK.get(t) || [], i = a.findIndex(w => w.fn === fn); if (i >= 0) { G.net && G.net.off(t, a[i]); a.splice(i, 1); } }
  function rate(pid, k) { // 방장: 손님마다 양동이 ('hit' 초당 60 · 'act' 초당 6, 최대 10)
    let b = BU.get(pid); if (!b) BU.set(pid, b = { hit: 60, act: 10 });
    if (b[k] >= 1) { b[k]--; return true; } D.drop++; return false;
  }
  const okCp = c => c && Array.isArray(c.p) && c.p.length === 3 && okV(c.p) && Number.isFinite(c.yaw) && Array.isArray(c.intel) && c.intel.length <= 8 && c.intel.every(Number.isInteger) && /^(intel|escape|radio)$/.test(c.phase) && /^(office|gone)$/.test(c.sgo) ? { p: c.p.slice(), yaw: c.yaw, intel: c.intel.slice(), phase: c.phase, sgo: c.sgo } : undefined;

  /* ── 진행 (방장이 정하고 모두 같이) ── */
  function startPlay(s) { play = 1; seg = s; failShown = 0; hostPaused = 0; sseq = -1; for (const r of RP.values()) r.ib.clear(); }
  function next(s) {
    if (!isH() || !SEGC[s]) return; ep = (ep + 1) & 255; G.net.setRoom('play'); lateQ.clear(); startPlay(s);
    bcast('tgo', { seg: s, late: 0 }); hide(); G.tkw && G.tkw.netGo && G.tkw.netGo(s, {});
  }
  function fail(s) { if (!isH()) return; failShown = 1; bcast('tfail', { seg: s || seg }); }
  function retry(s, cp) { if (!isH()) return; ep = (ep + 1) & 255; failShown = 0; bcast('tretry', { seg: s || seg, cp }); G.tkw && G.tkw.netRetry && G.tkw.netRetry(s || seg, cp); }
  function toRoom() { if (!isH()) return; ep = (ep + 1) & 255; G.net.setRoom('lobby'); play = 0; seg = ''; failShown = 0; lateQ.clear(); bcast('tback', {}); G.tkw && G.tkw.netBack ? G.tkw.netBack() : U.room(); }
  function leave() { selfLeave = 1; G.net && G.net.leave('leave'); hide(); if (G.tkw) { G.tkw.home && G.tkw.home(); G.tkw.panel && G.tkw.panel('mp'); } }

  /* ── 쓰러짐 알림 · 무적 ── */
  const DN = { t: 0, k: '', f: null, s: '' };
  const DNL = { base: ['쓰러졌다', n => `${n}초 뒤 친구 곁에서 다시`], heli: ['헬기가 격추되었다', n => `${n}초 뒤 다시 합류`], nuke: ['폭격기가 격추되었다', n => `${n}초 뒤 다시 출격`] };
  function dnUI() {
    const e = ui.d; if (!e) return; const L = DNL[DN.k] || DNL.base, s = DN.f ? L[0] + '|' + L[1](Math.max(1, Math.ceil(DN.t))) : '';
    if (s === DN.s) return; DN.s = s; if (!s) { e.style.display = 'none'; return; }
    const [a, b] = s.split('|'); e.innerHTML = `<b>${esc(a)}</b><small>${esc(b)}</small>`; e.style.display = 'block';
  }
  function down(sec, k, f) { DN.t = +sec || 10; DN.k = k || 'base'; DN.f = typeof f === 'function' ? f : () => { }; dnUI(); }
  function up() { DN.t = 0; DN.f = null; dnUI(); }

  /* ── 호출 부호 꼬리표 · 사람 칩 · 방장 알림 ── */
  function tag(pid, p) { if (!p) { TG.delete(pid); return; } TG.set(pid, { p: [p[0], p[1], p[2]], f: G.frame }); }
  function tagDraw() {
    const box = ui.g; if (!box) return; const seen = new Set();
    if (play && G.tkw && G.tkw.on) for (const [pid, t] of TG) {
      if (!(t.f >= G.frame - 1 || G.paused)) continue; const q = G.project(t.p); if (!q || !(q[2] > 0)) continue;
      let e = box._m && box._m.get(pid); if (!box._m) box._m = new Map(); if (!e) { e = G.el('div', {}, box); box._m.set(pid, e); }
      const m = mate(pid), h = esc(G.net.cs(pid)) + (m && m.away ? '<small>자리 비움</small>' : ''); if (e._h !== h) { e._h = h; e.innerHTML = h; }
      e.classList.toggle('dn', !!(m && m.down)); e.style.display = ''; e.style.transform = `translate(${(q[0]).toFixed(0)}px,${(q[1]).toFixed(0)}px) translate(-50%,-100%)`; seen.add(pid);
    }
    if (box._m) for (const [pid, e] of box._m) if (!seen.has(pid)) e.style.display = 'none';
  }
  let chT = 0;
  function chips() {
    const e = ui.p; if (!e) return; const t = now(); if (t - chT < 250) return; chT = t;
    let h = '';
    if (play && G.tkw && G.tkw.on && G.net && G.net.role) {
      const L = (G.net.room.roster || []).filter(r => r.st !== 'conn'), me = myPid(), sr = selfRec();
      for (const r of L) {
        const m = r.pid === me ? null : mate(r.pid), dn = r.pid === me ? !!(sr.f & 1) : !!(m && m.down), aw = r.pid === me ? !!(sr.f & 2) : !!(m && m.away && r.st !== 'lost'), lo = r.st === 'lost';
        h += `<span class="${r.pid === me ? 'me ' : ''}${dn ? 'dn ' : ''}${aw ? 'aw ' : ''}${lo ? 'lo' : ''}">${esc(r.cs)}${lo ? '<small>연결 끊김</small>' : aw ? '<small>자리 비움</small>' : ''}</span>`;
      }
    }
    if (e._h !== h) { e._h = h; e.innerHTML = h; e.style.display = h ? 'flex' : 'none'; }
  }
  function waitUI() {
    const e = ui.w; if (!e) return; let h = '';
    if (play && isG() && hostLost) h = `<b>방장을 기다리는 중</b><small>다시 연결하는 중… ${G.net.lostLeft()}초</small>`;
    else if (play && isG() && hostPaused && G.tkw && (G.tkw.on || G.tkw.cr)) h = '<b>방장이 일시정지했어요</b>';
    if (e._h !== h) { e._h = h; e.innerHTML = h; e.style.display = h ? 'block' : 'none'; }
  }

  /* ── 친구 모습 (기지 구간) ── */
  function sm(p, t, dt, k) { const d = hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]); if (d > 4) { p[0] = t[0]; p[1] = t[1]; p[2] = t[2]; return; } const a = min(1, dt * k); p[0] += (t[0] - p[0]) * a; p[1] += (t[1] - p[1]) * a; p[2] += (t[2] - p[2]) * a; }
  const AVG = ['pistol', 0, 'syr', 'radio', 0, 'k2']; // 기지 손 번호 (G.tkwBase.net.self x[1]): 0 K5 권총 · 1 주먹 · 2 주사기 · 3 무전기 · 4 없음 · 5 K2 소총
  function avOff() { for (const P of AV.values()) G.people && G.people.remove(P); AV.clear(); for (const pid of [...TG.keys()]) TG.delete(pid); }
  function avSync(dt) {
    if (!avOn || !play || !G.people) { if (AV.size) avOff(); return; }
    const PP = G.people, want = new Set();
    for (const m of mates()) {
      if (!m.inSeg) continue; want.add(m.pid); let P = AV.get(m.pid);
      if (!P) { P = PP.add('rok', { seed: m.pid ? 900 + 13 * m.pid : 3, hg: 9, pm: 8, vr: 1, gun: 'pistol', p: m.p.slice(), yaw: m.yaw }); P._av = m.pid; P._sh = m.shots; AV.set(m.pid, P); }
      sm(P.p, m.p, dt, 12); P.yaw = lerpA(P.yaw, m.yaw, min(1, dt * 14));
      const f = [sin(m.yaw) * cos(m.pit), sin(m.pit), cos(m.yaw) * cos(m.pit)], e = [P.p[0], P.p[1] + 1.5, P.p[2]], fr = m.fire, ad = m.f & 8, cr = m.f & 128;
      P.gun = AVG[m.x[1]] ?? 0; P.vis = true; P.dead = m.down;
      P.pose = m.down ? 'dead' : cr && m.f & 16 ? 'slide' : fr ? 'fire' : ad ? 'aim' : cr ? 'crouch' : m.f & 16 ? 'run' : m.mv ? 'walk' : 'stand';
      P.aim = !m.down && (fr || ad) ? [e[0] + f[0] * 20, e[1] + f[1] * 20, e[2] + f[2] * 20] : null; P.look = m.down ? null : [e[0] + f[0] * 5, e[1] + f[1] * 5, e[2] + f[2] * 5];
      const ds = (m.shots - P._sh) & 255; P._sh = m.shots;
      if (ds > 0 && ds < 64 && !m.down && P._ok && G.fx) for (let k = 0; k < min(4, ds); k++) try {
        const z = PP.muzzle(P), o = [z[0], z[1], z[2]], d = [f[0] + (Math.random() - .5) * .02, f[1] + (Math.random() - .5) * .02, f[2] + (Math.random() - .5) * .02];
        G.fx.tracer(o, d, 380, 0); G.fx.burst('muzzle', o, { size: .03, dir: d }); G.addLight(o, [1, .7, .35], 2.5, 4, .05); k || G.sfx.play(m.x[1] === 5 ? 'r556' : 'pistol', { pos: o, gain: .6 });
      } catch (x) { }
      const hd = P._ok ? PP.eye(P) : [P.p[0], P.p[1] + 1.6, P.p[2]]; const c = G.cam.pos, dc = Math.hypot(hd[0] - c[0], hd[1] - c[1], hd[2] - c[2]); tag(m.pid, [hd[0], hd[1] + Math.min(.5, .12 + dc * .08), hd[2]]); // 가까우면 머리에 붙임 (화면 위로 튀지 않게)
    }
    for (const [pid, P] of AV) if (!want.has(pid)) { PP.remove(P); AV.delete(pid); TG.delete(pid); }
  }
  const av = { on() { avOn = 1; }, off() { avOn = 0; avOff(); }, sync: avSync, get list() { return [...AV.values()]; } };

  /* ── 로비 화면 (#tkl) ── */
  const ui = {}; let scr = '', fi = 0;
  const MSG = { nf: ['방을 찾을 수 없어요'], full: ['방이 가득 찼어요 (최대 4명)'], kicked: ['방에서 내보내졌어요'], kick: ['방에서 내보내졌어요'], ver: ['버전이 달라 참가할 수 없어요'], code: ['방 코드 6자리를 넣어요'],
    nodev: ['이 기기에서는 멀티플레이를 할 수 없어요'], close: ['방장이 방을 닫았어요'], lost: ['방장과 연결이 끊겼어요'], closed: ['방이 닫혔어요'],
    sig: ['신호 서버에 닿지 않아요', '학교 · 회사 인터넷이 막았을 수 있어요 · 다른 인터넷(휴대폰 핫스팟 등)으로 해 보세요'], noans: ['방장 게임이 응답하지 않아요', '방장이 게임을 켜 두었는지 확인해 주세요'],
    both: ['직접 연결과 우회 연결 모두 실패했어요', '잠시 뒤 다시 하거나 한 사람이 다른 인터넷(휴대폰 핫스팟 등)으로 바꿔 보세요'], norly: ['방장 게임이 우회 연결을 몰라요', '방장도 게임을 최신 버전으로 업데이트해 주세요'],
    noadmit: ['방장이 들여보내 주지 않았어요', '잠시 뒤 다시 참가해 보세요'], herr: ['방장 게임에서 연결을 만들지 못했어요', '방장이 게임을 다시 켠 뒤 다시 참가해 보세요'] }; // sig · noans · both · norly (옛 방장 1.0.0) · noadmit · herr (1.0.4) · net: mod_net 이 알려 준 막힌 곳 (+ 진단 줄)
  const HS = { warn: '신호 연결 하나를 다시 잇는 중이에요', bad: '신호 서버와 연결이 끊겨 다시 잇는 중이에요 · 지금은 친구가 들어올 수 없어요' }; // 1.0.4 방장 방 화면 한 줄 (G.net.health · 진단 조각은 번역 안 함)
  const sec = s => ui.l && ui.l.querySelector(`section[data-s=${s}]`);
  const btns = () => { const s = sec(scr); return s ? [...s.querySelectorAll('button')].filter(b => b.offsetParent) : []; };
  function focus(L) { L = L || btns(); if (fi >= L.length) fi = 0; L.forEach((b, i) => b.classList.toggle('f', i === fi)); }
  function show(s) { if (!ui.l) return; ui.l.classList.add('v'); scr = s; ui.l.querySelectorAll('section').forEach(x => x.classList.toggle('v', x.dataset.s === s)); fi = 0; focus(); }
  function hide() { if (ui.l) ui.l.classList.remove('v'); scr = ''; }
  function msg(why, hv, dg) {
    const m = MSG[why] || ['연결하지 못했어요', '인터넷 연결을 확인해 주세요'], s = sec('msg'); if (!s) return;
    s.querySelector('h2').textContent = m[0]; const p = s.querySelector('p'), l2 = why === 'ver' ? hv ? `방장 ${hv} · 내 게임 ${TV}` : '' : m[1] || '';
    p.textContent = l2; p.style.display = l2 ? '' : 'none';
    const d = s.querySelector('.dg'), dl = dg && (/^(sig|noans|both|norly|noadmit|herr|nf|net)$/.test(why) || !MSG[why]) ? dg : ''; d.textContent = dl; d.style.display = dl ? '' : 'none'; // 진단 줄 (화면을 찍어 보낼 수 있게 · 영어로 바꾸지 않음)
    show('msg');
  }
  function busy(w) { const p = sec('busy').querySelector('.w'); p.textContent = w || ''; p.style.display = w ? '' : 'none'; show('busy'); }
  function cf(q, yes, f) { const s = sec('cf'); s.querySelector('h2').textContent = q; s.querySelector('[data-a=yes]').textContent = yes; ui.cfF = f; ui.cfB = scr; show('cf'); fi = 1; focus(); }
  function roomUI() {
    if (scr !== 'room' || !G.net || !G.net.role) return;
    const N = G.net, host = isH(), R = N.room, L = R.roster || [], mx = host ? MAX : mxR, s = sec('room');
    s.querySelector('h1').textContent = N.code;
    for (const q of s.querySelectorAll('.ho')) q.style.display = host ? '' : 'none';
    s.querySelector('.wt').style.display = host ? 'none' : '';
    const t1 = `최대 ${mx}명 · 모두 같은 편`, t2 = `참가자 ${L.length}/${mx}`, t3 = R.st === 'play' && seg !== 'end' ? '다음 장면에서 함께해요' : '방장이 시작하기를 기다리는 중';
    const mxe = s.querySelector('.mx'), h3 = s.querySelector('h3'), wt = s.querySelector('.wt');
    if (mxe._t !== t1) { mxe._t = t1; mxe.textContent = t1; } if (h3._t !== t2) { h3._t = t2; h3.textContent = t2; } if (wt._t !== t3) { wt._t = t3; wt.textContent = t3; }
    const h = L.map(r => `<li><b>${esc(r.cs)}</b>${r.pid === 0 ? '<em>방장</em>' : ''}${r.pid === N.pid ? '<em>나</em>' : ''}${r.rl ? '<em class=rl>우회</em>' : ''}${r.st === 'lost' ? '<em class=lo>연결 끊김</em>' : r.st === 'conn' ? '<em class=lo>연결 중…</em>' : ''}${host && r.pid !== 0 ? `<button data-a=kick data-p=${r.pid}>내보내기</button>` : ''}</li>`).join('');
    const ul = s.querySelector('ul'); if (ul._h !== h) { ul._h = h; ul.innerHTML = h; focus(); }
    const hz = host && N.health ? N.health() : null, hp = s.querySelector('.hs'), hh = hz && HS[hz.k] ? `${esc(HS[hz.k])} <span data-i18n-skip>${esc(hz.s)}</span>` : ''; // 신호 길이 끊겨 다시 잇는 중 (방장만)
    if (hp._h !== hh) { hp._h = hh; hp.innerHTML = hh; hp.style.display = hh ? '' : 'none'; }
  }
  function room() { if (!G.net || G.net.state !== 'room') return; show('room'); roomUI(); }
  async function create() {
    if (!G.net || !G.net.ok()) return msg('nodev');
    selfLeave = 0; busy(''); PT.clear(); lateQ.clear(); RP.clear(); BU.clear(); ep = 0; play = 0; seg = ''; failShown = 0;
    try { await G.net.create(); } catch (e) { if (selfLeave || e && /^(re|leave)$/.test(e.why)) return; return msg(e && e.why || 'net', '', e && e.dg); }
    if (!isH()) return; G.net.setSnapper(snapper); room();
  }
  function join() {
    if (!G.net) return msg('nodev'); show('join');
    const l = G.net.last(), i = ui.c; i.value = l && l.role === 'guest' && Date.now() - l.at < 120000 && l.code || '';
    try { i.focus(); i.select(); } catch (e) { }
  }
  async function jgo() {
    const c = ui.c.value; selfLeave = 0; twOK = 0; badHv = ''; RP.clear(); ep = 0; play = 0; seg = ''; known = null; busy('');
    try { await G.net.join(c); } catch (e) { if (selfLeave || e && /^(re|leave)$/.test(e.why)) return; return msg(e && e.why || 'net', e && e.hv, e && e.dg); }
    G.net.setInputer(inputer);
    if (!twOK) await new Promise(r => { twW = r; setTimeout(r, 5000); });
    twW = null; if (!G.net || G.net.state !== 'room' || !isG()) return;
    if (!twOK) { G.net.leave('ver'); return; } // 대답(tw)이 없음 = TKW 방이 아니거나 버전이 다름
    if (!play) room();
  }
  function act(a, b) {
    G.sfx && G.sfx.init && G.sfx.init();
    if (a === 'jgo') jgo();
    else if (a === 'back') { hide(); G.tkw && G.tkw.panel && G.tkw.panel('mp'); }
    else if (a === 'cancel') { selfLeave = 1; G.net && G.net.leave('leave'); hide(); G.tkw && G.tkw.panel && G.tkw.panel('mp'); }
    else if (a === 'copy') { const c = G.net.code; try { navigator.clipboard.writeText(c).then(() => toast('복사했어요'), () => selCode()); } catch (e) { selCode(); } }
    else if (a === 'start') { if (isH()) next('base'); }
    else if (a === 'leave') cf(isH() ? '방을 닫을까요? 모두 처음 화면으로 돌아가요' : '방을 나갈까요?', '나가기', () => { selfLeave = 1; G.net.leave('leave'); hide(); G.tkw && G.tkw.panel && G.tkw.panel('mp'); });
    else if (a === 'kick') { if (isH() && scr === 'room') G.net.kick(+b.dataset.p); }
    else if (a === 'ok') { hide(); G.tkw && G.tkw.panel && G.tkw.panel('mp'); }
    else if (a === 'yes') { const f = ui.cfF; ui.cfF = null; f && f(); }
    else if (a === 'no') { if (ui.cfB === 'room') room(); else show(ui.cfB || 'room'); }
  }
  function selCode() { try { const r = document.createRange(); r.selectNodeContents(sec('room').querySelector('h1')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) { } }
  function back() {
    if (!ui.l || !ui.l.classList.contains('v')) return false;
    if (scr === 'join') act('back'); else if (scr === 'busy') act('cancel'); else if (scr === 'room') act('leave'); else if (scr === 'msg') act('ok'); else if (scr === 'cf') act('no'); else hide();
    return true;
  }
  function key(e) {
    if (!ui.l || !ui.l.classList.contains('v')) return;
    const k = e.code, inp = e.target === ui.c;
    if (/^Arrow(Up|Down|Left|Right)$/.test(k)) { if (inp && /Left|Right/.test(k)) { e.stopImmediatePropagation(); return; } e.preventDefault(); e.stopImmediatePropagation(); const B = btns(); if (!B.length) return; fi = (fi + (/Down|Right/.test(k) ? 1 : B.length - 1)) % B.length; focus(B); return; }
    if (k === 'Enter' || k === 'NumpadEnter') { e.preventDefault(); e.stopImmediatePropagation(); if (scr === 'join' && (inp || document.activeElement === ui.c)) return act('jgo'); const b = btns()[fi]; b && b.click(); return; }
    if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); back(); }
  }
  const U = { create, join, room, back, hide, get scr() { return ui.l && ui.l.classList.contains('v') ? scr : ''; } };

  /* ── 방 사건 ── */
  function onClosed(why) {
    const inGame = !!(G.tkw && (G.tkw.on || G.tkw.cr));
    play = 0; seg = ''; hostPaused = hostLost = 0; failShown = 0; lateQ.clear(); RP.clear(); PT.clear(); BU.clear(); known = null; up(); invT = 0; avOff();
    if (!inGame) G.paused = false; // 손님: 방장 멈춤 · 끊김으로 prepare 가 켠 G.paused (크레딧 뒤 방 화면) → 끔 (게임 밖에서는 늘 거짓 · 게임 중이면 netClosed · 처음 화면이 끔)
    if (G.net) { G.net.setSnapper(null); G.net.setInputer(null); }
    if (twW) { const w = twW; twW = null; w(); }
    if (selfLeave || why === 're' || why === 'fail') { selfLeave = 0; return; }
    if (inGame && G.tkw && G.tkw.netClosed) { hide(); G.tkw.netClosed(why); return; }
    msg(why, badHv);
  }
  function rosterDiff(R) { // 손님: 참가자 바뀜 → 짧은 알림
    const L = R.roster || [], me = myPid(), cur = new Map(L.map(r => [r.pid, r.st]));
    if (known) { for (const [pid, st] of cur) { if (pid === me) continue; if (!known.has(pid)) toast(`${G.net.cs(pid)} 참가`); else if (st === 'lost' && known.get(pid) !== 'lost') toast(`${G.net.cs(pid)} 연결 끊김`); }
      for (const pid of known.keys()) if (!cur.has(pid) && pid !== me) toast(`${G.net.cs(pid)} 나감`); }
    if (L.length) known = cur;
    for (const pid of [...RP.keys()]) if (!cur.has(pid)) RP.delete(pid);
  }
  function wire() {
    const N = G.net; if (!N) return;
    N.onSnap(onBin);
    N.on('room', R => { if (isG()) rosterDiff(R); roomUI(); chT = 0; });
    N.on('health', () => roomUI()); // 신호 길 상태 바뀜 → 방장 방 화면 한 줄
    N.on('join', (pid, m) => { if (!isH()) return; PT.set(pid, String(m && m.tok)); N.send(pid, { t: 'tw', g: TAG, n: MAX }); toast(`${N.cs(pid)} 참가`); if (play) lateQ.add(pid); });
    N.on('leave', (pid, why) => { if (!isH() || why === 'replace') return; toast(`${N.cs(pid)} ${why === 'lost' || why === 'timeout' || why === 'close' || why === 'failed' ? '연결 끊김' : '나감'}`); lateQ.delete(pid); RP.delete(pid); BU.delete(pid); PT.delete(pid); const h = HOOK(seg); h && h.gone && play && h.gone(pid); });
    N.on('lost', pid => { if (isH()) toast(`${N.cs(pid)} 연결 끊김`); });
    N.on('late', q => { if (isH() && q) setTimeout(() => G.net && G.net.role === 'host' && G.net.admit(q.tok, true), 50); }); // 늦게 온 친구는 언제나 들여보냄 (MAX 까지 — 다시 보내는 OFFER 도 문을 지남)
    N.on('wait', () => { if (scr === 'busy') busy('이미 시작한 방이에요 · 곧 들어가요'); });
    N.on('hostlost', () => { hostLost = 1; }); N.on('hostback', () => { hostLost = 0; });
    N.on('closed', onClosed);
    N.on('tw', m => { if (!isG()) return; if (m.g !== TAG) { badHv = String(m.g || '').replace(/^tkw1:/, ''); G.net.leave('ver'); return; } twOK = 1; mxR = Math.max(2, Math.min(4, m.n | 0 || MAX)); twW && twW(); });
    N.on('tgo', m => { if (!isG() || !SEGC[m.seg]) return; ep = m.ep & 255; startPlay(m.seg); hide(); G.tkw && G.tkw.netGo && G.tkw.netGo(m.seg, { late: !!m.late, cp: m.seg === 'base' ? okCp(m.cp) : undefined }); });
    N.on('tfail', m => { if (!isG() || !play || m.ep !== ep) return; failShown = 1; G.tkw && G.tkw.netFail && G.tkw.netFail(String(m.seg)); });
    N.on('tretry', m => { if (!isG() || !play || m.seg !== seg) { if (isG()) ep = m.ep & 255; return; } ep = m.ep & 255; failShown = 0; sseq = -1; G.tkw && G.tkw.netRetry && G.tkw.netRetry(seg, seg === 'base' ? okCp(m.cp) : undefined); });
    N.on('tback', m => { if (!isG()) return; ep = m.ep & 255; play = 0; seg = ''; failShown = 0; hostPaused = 0; G.tkw && G.tkw.netBack ? G.tkw.netBack() : room(); });
    N.on('tpause', m => { if (isG()) hostPaused = m.on ? 1 : 0; });
    N.on('tdm', m => { if (!isG() || !play || m.ep !== ep || invT > 0) return; const dm = +m.dm; if (!(dm > 0 && dm < 1e4)) return; const h = HOOK(seg); h && h.hurt && h.hurt(dm, String(m.k || 'g').slice(0, 4)); });
  }

  /* ── API ── */
  const T = G.tkwNet = {
    TP, MAX, TAG, TV,
    get inRoom() { return !!(G.net && G.net.role && G.net.state === 'room'); }, get host() { return isH() && G.net.state === 'room'; }, get guest() { return isG() && G.net.state === 'room'; }, // inRoom = 명세의 'get on()' (on(t, fn) 과 이름이 겹침)
    get play() { return !!play; }, get pid() { return myPid(); }, get ep() { return ep; }, get seg() { return seg; },
    get hostPaused() { return !!hostPaused; }, get hostLost() { return !!hostLost; }, get away() { return away(); }, get failShown() { return !!failShown; },
    cs: pid => G.net ? G.net.cs(pid) : String(pid),
    n: () => !G.net || !G.net.role ? 1 : isH() ? 1 + G.net.peers().filter(p => p.st !== 'conn').length : (G.net.room.roster || []).length || 1,
    mates, mate, ipos, rt, ib, lerpA, send, to, bcast, on, off, rate, next, fail, retry, toRoom, leave, down, up,
    inv(sec = 3) { invT = Math.max(invT, +sec || 0); }, get invOn() { return invT > 0; },
    tag, av, ui: U, D,
    dbg: {
      go: s => next(s), snap: () => lastSnap ? new Uint8Array(lastSnap.slice ? lastSnap.slice(0) : lastSnap) : null,
      state: () => ({ role: role(), pid: myPid(), ep, seg, play: !!play, hostPaused: !!hostPaused, hostLost: !!hostLost, failShown: !!failShown, n: T.n(), away: away(), inv: invT > 0, down: !!DN.f, dnT: +DN.t.toFixed(2), late: [...lateQ], scr: U.scr, av: AV.size, tags: [...TG.keys()], mates: mates().map(m => ({ pid: m.pid, f: m.f, down: m.down, away: m.away, inv: m.inv, inSeg: m.inSeg, p: m.p.map(v => +v.toFixed(2)) })), D: Object.assign({}, D, { deny: D.deny.slice() }) }),
      hurtP(pid, dm, k) { if (pid === myPid()) { const h = HOOK(seg); return h && h.hurt ? (h.hurt(+dm, k || 'g'), 1) : 0; } return to(pid, 'tdm', { dm: +dm, k: k || 'g' }) ? 1 : 0; },
    },
  };

  G.register('tkwnet', {
    init() {
      G.css(`#tkl{position:absolute;inset:0;z-index:7;display:none;place-content:center;background:#05080c;pointer-events:auto;font-family:system-ui,'Malgun Gothic','Apple SD Gothic Neo',sans-serif;color:#e8edf2;padding:calc(12px + var(--st,0px)) calc(16px + var(--sr,0px)) calc(12px + var(--sb,0px)) calc(16px + var(--sl,0px));overflow-y:auto}
#tkl.v{display:grid}#tkl .pn{width:min(520px,92vw)}#tkl section{display:none}#tkl section.v{display:block}
#tkl h1{margin:.05em 0 .25em;font:900 clamp(38px,7vw,64px)/1 ui-monospace,Consolas,monospace;letter-spacing:.2em;color:#fff;user-select:text}
#tkl h2{margin:0 0 .45em;font:800 clamp(20px,2.4vw,30px)/1.3 system-ui,'Malgun Gothic',sans-serif;letter-spacing:.12em;word-break:keep-all}
#tkl h3{margin:1em 0 .35em;font:700 13px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.3em;color:#ff8a7a}
#tkl section>small{display:block;font:800 12px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.4em;color:#c9302c}
#tkl p{margin:.3em 0;color:#9fb1c4;font-size:clamp(13px,1.2vw,15px);line-height:1.5;word-break:keep-all}#tkl p.mx{color:#c9d2db}
#tkl input{display:block;width:8.5em;margin:.5em 0;padding:.25em .4em;border:1px solid #fff4;border-radius:8px;background:#0b141c;color:#fff;font:800 clamp(26px,4vw,38px) ui-monospace,Consolas,monospace;letter-spacing:.25em;text-transform:uppercase;outline:none}#tkl input:focus{border-color:#c9302c}
#tkl nav{display:grid;justify-items:start;gap:.3em;margin-top:1.1em}
#tkl nav button,#tkl section>button{font:700 clamp(15px,1.45vw,20px) system-ui,'Malgun Gothic',sans-serif;letter-spacing:.12em;color:#dfe6ee;background:none;border:0;border-left:3px solid #fff0;padding:.45em 1.1em .45em .9em;cursor:pointer;text-align:left;transition:all .15s}
#tkl nav button:hover,#tkl nav button.f,#tkl section>button:hover,#tkl section>button.f{color:#fff;border-left-color:#c9302c;background:linear-gradient(90deg,#c9302c33,#0000);padding-left:1.3em}
#tkl nav .pri{color:#fff;background:linear-gradient(90deg,#c9302c55,#0000)}#tkl section>button{font-size:14px;padding:.3em .9em;border:1px solid #fff3;border-radius:6px;margin:.1em 0 .2em}
#tkl ul{list-style:none;margin:0;padding:0;max-height:40vh;overflow-y:auto}#tkl li{display:flex;align-items:center;gap:.55em;padding:.4em .3em;border-bottom:1px solid #ffffff14;font:700 16px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.1em}
#tkl li em{font-style:normal;font-size:11px;letter-spacing:.06em;padding:.1em .55em;border-radius:4px;background:#c9302c44;color:#ffc2b8}#tkl li em.lo{background:#55555588;color:#ccc}#tkl li em.rl{background:#2f6db544;color:#bcd8ff}#tkl p.dg{font:12px ui-monospace,Consolas,monospace;color:#7f93a8;letter-spacing:.04em;word-break:normal}#tkl p.hs{color:#ffc27a}#tkl p.hs span{font:12px ui-monospace,Consolas,monospace;color:#c9a27a;letter-spacing:.04em;margin-left:.3em}
#tkl li button{margin-left:auto;font:600 12px system-ui,'Malgun Gothic',sans-serif;padding:.3em .8em;border:1px solid #fff3;border-radius:6px;background:#0006;color:#dfe6ee;cursor:pointer}#tkl li button.f,#tkl li button:hover{border-color:#c9302c;color:#fff}
html.touch #tkl button{min-height:44px}html.touch #tkl li button{min-height:36px}@media(max-height:480px){#tkl h1{font-size:34px}#tkl nav{margin-top:.5em;gap:0}#tkl h3{margin-top:.5em}#tkl ul{max-height:30vh}}
#tkp{position:absolute;left:50%;bottom:calc(10px + var(--sb,0px));transform:translateX(-50%);z-index:5;display:none;gap:6px;pointer-events:none;font:700 12px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.08em}
#tkp span{display:grid;justify-items:center;padding:.25em .7em;border-radius:6px;background:#000a;border:1px solid #9fd4ff55;color:#bfe6ff}#tkp span.me{border-color:#fff9;color:#fff}#tkp span.dn{border-color:#ff6b5c;color:#ff9a8a}#tkp span.aw,#tkp span.lo{opacity:.6}#tkp small{font-size:10px;font-weight:600;color:#ffd27a;letter-spacing:.02em}
#tkg{position:absolute;inset:0;z-index:4;pointer-events:none;overflow:hidden}#tkg div{position:absolute;left:0;top:0;display:grid;justify-items:center;font:700 12px system-ui,'Malgun Gothic',sans-serif;letter-spacing:.12em;color:#bfe6ff;text-shadow:0 0 2px #000,0 1px 3px #000;white-space:nowrap}#tkg div.dn{color:#ff9a8a}#tkg small{font-size:10px;color:#ffd27a;letter-spacing:.02em}
#tkd{position:absolute;left:50%;top:30%;transform:translateX(-50%);z-index:5;display:none;padding:.6em 1.6em;border-radius:10px;background:#000b;border:1px solid #ff6b5c88;text-align:center;pointer-events:none;font-family:system-ui,'Malgun Gothic',sans-serif}#tkd b{display:block;font:900 clamp(20px,2.6vw,32px) system-ui,'Malgun Gothic',sans-serif;color:#ff8a7a;letter-spacing:.1em}#tkd small{display:block;margin-top:.2em;font:600 14px system-ui,'Malgun Gothic',sans-serif;color:#e8edf2;letter-spacing:.06em}
#tkw{position:absolute;left:50%;top:40%;transform:translateX(-50%);z-index:6;display:none;padding:.6em 1.6em;border-radius:10px;background:#000c;border:1px solid #fff3;text-align:center;pointer-events:none;font-family:system-ui,'Malgun Gothic',sans-serif}#tkw b{display:block;font:800 clamp(17px,2vw,24px) system-ui,'Malgun Gothic',sans-serif;color:#fff;letter-spacing:.1em}#tkw small{display:block;margin-top:.2em;font:600 13px system-ui;color:#c9d2db}`);
      ui.l = G.el('div', { id: 'tkl', innerHTML: `<div class=pn>`
        + `<section data-s=join><h2>방 참가</h2><p>방 코드 6자리를 넣어요</p><input id=tklc maxlength=6 autocomplete=off autocapitalize=characters spellcheck=false><nav><button data-a=jgo class=pri>참가</button><button data-a=back>◂ 뒤로</button></nav></section>`
        + `<section data-s=busy><h2>연결 중…</h2><p class=w></p><nav><button data-a=cancel>취소</button></nav></section>`
        + `<section data-s=room><small>방 코드</small><h1 class=code data-i18n-skip></h1><button data-a=copy class=ho>코드 복사</button><p class="hn ho">친구에게 코드를 알려 주세요</p><p class=mx>최대 4명 · 모두 같은 편</p><p class=hs style="display:none"></p>`
        + `<h3>참가자 1/4</h3><ul></ul><p class=wt>방장이 시작하기를 기다리는 중</p><nav><button data-a=start class="pri ho">시작</button><button data-a=leave>나가기</button></nav></section>`
        + `<section data-s=msg><h2></h2><p></p><p class=dg data-i18n-skip></p><nav><button data-a=ok class=pri>확인</button></nav></section>`
        + `<section data-s=cf><h2></h2><nav><button data-a=yes class=pri></button><button data-a=no>돌아가기</button></nav></section></div>` });
      ui.c = ui.l.querySelector('#tklc');
      ui.c.addEventListener('input', () => { const v = ui.c.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 6); if (v !== ui.c.value) ui.c.value = v; });
      ui.l.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; const L = btns(), i = L.indexOf(b); if (i >= 0) { fi = i; focus(L); } act(b.dataset.a, b); });
      addEventListener('keydown', key, true);
      ui.p = G.el('div', { id: 'tkp' }); ui.g = G.el('div', { id: 'tkg' }); ui.d = G.el('div', { id: 'tkd' }); ui.w = G.el('div', { id: 'tkw' });
      if (G.people && G.people.ray) { const PP = G.people, r0 = PP.ray; PP.ray = function () { if (!AV.size) return r0.apply(PP, arguments); const s = []; for (const P of AV.values()) { s.push(P.vis); P.vis = false; } try { return r0.apply(PP, arguments); } finally { let i = 0; for (const P of AV.values()) P.vis = s[i++]; } }; } // 친구 모습은 총알 · 주먹 · 주사기가 지나감 (서로 해치지 않음)
      wire();
    },
    update(dt) {
      if (!G.net || !G.net.role) return;
      if (isH()) {
        for (const b of BU.values()) { b.hit = Math.min(60, b.hit + 60 * dt); b.act = Math.min(10, b.act + 6 * dt); }
        for (const pid of [...lateQ]) { // 늦게 온 친구: 지금 구간에 들어갈 수 있으면 그 자리로
          if (!present(pid)) { if (!G.net.peers().some(p => p.pid === pid)) lateQ.delete(pid); continue; }
          if (!play || !/^(base|heli|nuke)$/.test(seg) || failShown) continue; const h = HOOK(seg); if (!h || !h.joinable || !h.joinable()) continue;
          const cp = seg === 'base' && G.tkwBase && G.tkwBase.cp ? G.tkwBase.cp() : undefined;
          to(pid, 'tgo', { seg, late: 1, cp }); try { h.late && h.late(pid); } catch (e) { G.err('[tkwnet] late ' + (e.stack || e)); } lateQ.delete(pid); D.late++;
        }
      }
      try { avSync(dt); } catch (e) { G.err('[tkwnet] av ' + (e.stack || e)); }
      if (DN.f && DN.t > 0) { DN.t -= dt; if (DN.t <= 0) { const f = DN.f; DN.f = null; DN.t = 0; dnUI(); try { f(); } catch (e) { G.err('[tkwnet] up ' + (e.stack || e)); } } else dnUI(); }
      if (invT > 0) invT = Math.max(0, invT - dt);
    },
    prepare() {
      if (G.net && G.net.role) {
        if (isG() && play) G.paused = !!(hostPaused || hostLost); // 손님: 방장이 멈추면 같이 멈춤 (손님 G.paused 는 여기서만)
        if (isH()) { const pz = play && G.paused && G.tkw && G.tkw.on ? 1 : 0; if (pz !== lastPz) { lastPz = pz; bcast('tpause', { on: pz }); } }
      }
      tagDraw(); waitUI(); chips(); if (!DN.f && DN.s) dnUI();
    },
  }, 'story');
}
