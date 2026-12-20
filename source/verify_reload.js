'use strict'; // G4: node source/verify_reload.js [--backend webgpu|webgl] [--guns k2,akm,...] [--only measure,abort,alloc,shot] [--q LOW] [--out dir] [--us .1,.2,...] [--shots k2:2,akm:2,...] [--w 1280 --h 720]
// 1인칭 재장전 안무 (mod_people fpose · mod_gear3 handMag · mod_arms fp.rlm): 총마다 전술(탄 남음) · 빈 탄창 재장전을 1/60 초로 밟으며
//  · 탄창(로켓)을 손이 나르는 동안 받침손 주먹 중심 ↔ 그려진 탄창 메시의 잡는 곳 거리 (gear3 holder matrixWorld 로 독립 측정) < 4 cm
//  · 끝난 뒤 탄창 메시가 총 좌표에서 처음 자리 (행렬 차 < 0.1 mm) · 보임 · 중간에 끊기면 (교체 · cancel) .4 초 뒤 제자리 · 손이 노리쇠 멈치 / 장전 손잡이 / 슬라이드에 닿음
//  · 할당 (CDP 힙 샘플링: mod_people rl* 함수) · G.errors · 콘솔 오류 · 스크린샷 (밀착 컷 → 접촉 시트 montage)
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BE = arg('--backend', 'webgpu'), OUT = arg('--out', path.join(__dirname, '..', 'shots_reload')), QL = arg('--q', 'LOW'), ONLY = arg('--only', 'measure,abort,alloc,shot').split(',');
const GUNS = arg('--guns', 'k2,k2c1,akm,k7,k14,k5,rpg7,m16,m134,bds').split(','), US = arg('--us', '0,.08,.16,.24,.32,.41,.48,.62,.8,.95').split(',').map(Number);
const SHOTS = arg('--shots', 'k2:1,k2:2,akm:2,k5:2,rpg7:2').split(',').map(s => s.split(':')).map(([g, m]) => [g, +m]), W = +arg('--w', '1280'), H = +arg('--h', '720'), PIT = +arg('--pit', '-.08'), YAW = +arg('--yaw', '0'), CROP = arg('--crop', '');
if (BE === 'webgl') process.env.SKW_BACKEND = 'gl';
const { chromium } = require('playwright'), { FLAGS, warnOK } = require('./flags3');
(async () => {
  const PORT = await require('./srv.js')(); fs.mkdirSync(OUT, { recursive: true });
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS }), p = await b.newPage({ viewport: { width: W, height: H } }), logs = [];
  p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !warnOK(m.text(), BE === 'webgl') && !/WebGPU is not available|reversed depth/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
  await p.goto(`http://127.0.0.1:${PORT}/source/dev.html?step&q=${QL}&lang=ko${BE === 'webgl' ? '&gl=1' : ''}&mods=all&scene=fight&god`);
  await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 240000 });
  await p.evaluate(() => { // page helpers
    window.__st = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { G.time += dt; G.dt = dt; G.frame++; G.lights.length = 0; for (const m of G.order) m.update && m.update(dt); for (const k of ['people', 'gear3']) G.mods[k] && G.mods[k].prepare && G.mods[k].prepare(); } };
    window.__hold = () => { const A = G.arms, I = A.inp; if (G.fps) G.fps.bot = false; A.bot = true; for (const k in I) I[k] = 0; };
    const T3 = THREE3, V = new T3.Vector3(), M = new T3.Matrix4(), N = new T3.Matrix4();
    window.__mesh = id => { // the first-person holder meshes drawing the mag (rocket) parts of gun id → [mesh]
      const md = G.gear3.modelOf(id); if (!md) return []; const geos = new Set(md.parts0.filter(q => id === 'rpg7' ? q.tag === 'rocket' : q.isMag).map(q => q.geo)), out = [];
      G.scene.traverse(o => { if (o.isMesh && /^gear3:\d+:\d+$/.test(o.name) && o.visible && geos.has(o.geometry) && /:fp$/.test(o.material.name)) out.push(o); }); return out; };
    window.__rel = id => { const m = __mesh(id)[0]; if (!m) return null; N.copy(G.gear3.fpBase).invert(); return Array.from(M.multiplyMatrices(N, m.matrixWorld).elements); }; // mag mesh in the gun frame
    window.__fist = () => { const S = G.people.rend.slots; let r = null; for (const x of S) if (x && x.fp && x.vis) r = x; if (!r) return null; const P = G.people.rend.pal, o = (r.slot * 20 + 7) * 16, J = G.people.rend.J; // bone 7 world = PAL[7] · T(J[7]) → fist = origin − .075 Y
      const e = Array.from(P.subarray(o, o + 16)); for (let k = 0; k < 3; k++) e[12 + k] += e[k] * J[21] + e[4 + k] * J[22] + e[8 + k] * J[23]; return [e[12] - .075 * e[4], e[13] - .075 * e[5], e[14] - .075 * e[6]]; };
    window.__w2g = q => { const o = G.people.fpAt([0, 0, 0]), x = G.people.fpAt([1, 0, 0]), y = G.people.fpAt([0, 1, 0]), z = G.people.fpAt([0, 0, 1]); // world → gun frame of the drawn viewmodel (mod_people PAL row 17: loft and glb guns alike)
      M.set(x[0] - o[0], y[0] - o[0], z[0] - o[0], o[0], x[1] - o[1], y[1] - o[1], z[1] - o[1], o[1], x[2] - o[2], y[2] - o[2], z[2] - o[2], o[2], 0, 0, 0, 1); N.copy(M).invert(); V.set(q[0], q[1], q[2]).applyMatrix4(N); return [V.x, V.y, V.z]; };
    window.__setup = (id, mode) => { const A = G.arms, w = A.W[id]; A.give(id, 1); __hold(); __st(30); if (A.inv.slot[A.inv.cur] !== id) return 'not held ' + A.inv.slot[A.inv.cur]; A.inv.pool[w.cal] = Math.max(A.inv.pool[w.cal] | 0, w.mag * 3); A.inv.mag[id] = mode === 2 ? 0 : Math.max(1, Math.min(3, w.mag - 1)); __st(40); return ''; };
  });
  const r0 = await p.evaluate(async () => { await G.gear3.loading; for (let i = 0; i < 80 && !(G.fps && G.fps.on); i++) __st(5); __st(10); return { fps: !!(G.fps && G.fps.on), guns: G.gear3.stats().guns, be: G.gpuInfo && G.gpuInfo.backend }; });
  say(r0.fps, `boot: fight on ${r0.fps} · backend ${r0.be} · glb guns ${r0.guns.join(' ')}`);

  // 1) every gun · tactical + empty: carry distance (hand ↔ drawn mag), hidden phase off screen, rest after, hand meets the control
  for (const id of ONLY.includes('measure') ? GUNS : []) for (const mode of id === 'rpg7' ? [2] : [1, 2]) {
    const r = await p.evaluate(([id, mode]) => {
      const A = G.arms, w = A.W[id]; if (!w) return { skip: 'no weapon' }; const e = __setup(id, mode); if (e) return { skip: e };
      if (id === 'rpg7') { A.inv.mag[id] = 1; __st(4); }
      const glb = !!G.gear3.modelOf(id), rest = glb ? __rel(id) : null, R = G.people.rl, o = { glb, n: 0, carry: 0, dmax: 0, dsum: 0, hid: 0, hidOn: 0, wmax: 0, ctrl: 9, ctrlU: 0, seat: 9, m: 0, prs: 0, chg: 0, fistMin: [9, 9, 9], fistMax: [-9, -9, -9], key: '' };
      if (id === 'rpg7') { A.inv.mag[id] = 1; __st(4); } // rocket rest pose = loaded
      const T3 = THREE3, an = G.people.rlAnc(id), gi = id === 'rpg7' ? 18 : 3, m0 = glb ? __mesh(id)[0] : null; // grip point in the mag (rocket) mesh frame, from the rest pose (rocket: loaded pose = where it seats)
      const gl = m0 ? new T3.Vector3(an[gi], an[gi + 1], an[gi + 2]).applyMatrix4(G.gear3.fpBase).applyMatrix4(new T3.Matrix4().copy(m0.matrixWorld).invert()) : null;
      const C = !glb ? -1 : { k2: 9, k2c1: 9, m16: 9, k5: 15, bds: 15, akm: 12, k7: 12, aug: 12 }[id] || -1; // anchor index × 3 of the control the hand must meet on an empty reload (bolt catch 9 · charging handle 12 · slide 15)
      if (id === 'rpg7') { A.inv.mag[id] = 0; __st(4); }
      for (let f = 0; f < Math.ceil((w.rl + .5) * 60); f++) { __hold(); A.inp.rl = f < 2 ? 1 : 0; __st(1);
        if (R.w > 0) { o.key = R.key; o.m = R.m; o.wmax = Math.max(o.wmax, R.w); } if (!(R.w > 0)) continue; o.n++;
        const fw = __fist(), fg = __w2g(fw); for (let k = 0; k < 3; k++) { o.fistMin[k] = Math.min(o.fistMin[k], fg[k]); o.fistMax[k] = Math.max(o.fistMax[k], fg[k]); }
        const ms = glb ? __mesh(id) : [], c = G.gear3.ctl(); if (c.prs > o.prs) o.prs = c.prs; if (c.rl > .7 && c.bolt > o.chg) o.chg = c.bolt;
        if (R.hide) { o.hid++; if (ms.length) o.hidOn++; }
        if (gl && ms.length && R.c > .99 && !R.hide) { // carrying: grip point of the DRAWN mesh vs the fist (both world)
          const g0 = gl.clone().applyMatrix4(ms[0].matrixWorld), d = Math.hypot(g0.x - fw[0], g0.y - fw[1], g0.z - fw[2]);
          o.carry++; o.dmax = Math.max(o.dmax, d); o.dsum += d; }
        if (C > 0 && mode === 2 && R.u > .7 && R.u < .9) { const a = an, dd = Math.hypot(fg[0] - a[C], fg[1] - a[C + 1], fg[2] - a[C + 2]); if (dd < o.ctrl) { o.ctrl = dd; o.ctrlU = R.u; } }
      }
      __hold(); __st(30); const after = glb ? __rel(id) : null; o.magAfter = A.inv.mag[id];
      o.restErr = rest && after ? Math.max(...rest.map((v, i) => Math.abs(v - after[i]))) : 0; o.visAfter = glb ? __mesh(id).length : 1; o.w = R.w;
      for (const k of ['dmax', 'ctrl', 'restErr']) o[k] = +o[k].toFixed(4); o.dmean = o.carry ? +(o.dsum / o.carry).toFixed(4) : 0; o.fistMin = o.fistMin.map(v => +v.toFixed(3)); o.fistMax = o.fistMax.map(v => +v.toFixed(3)); o.ctrlU = +o.ctrlU.toFixed(2);
      return o;
    }, [id, mode]).catch(e => ({ skip: 'ERR ' + e.message }));
    if (r.skip) { say(false, `${id} ${mode === 2 ? 'empty' : 'tactical'}: ${r.skip}`); continue; }
    const ok = r.n > 20 && r.m === mode && r.w === 0 && r.restErr < 1e-4 && r.visAfter > 0 && r.magAfter > 0 && (!r.glb || id === 'm134' || r.carry > 10 && r.dmax < .04 && r.hidOn === 0) && (r.ctrl === 9 || r.ctrl < .06);
    say(ok, `${id} ${mode === 2 ? 'empty   ' : 'tactical'} [${r.key}] glb ${r.glb} · frames ${r.n} · carry ${r.carry} f, hand↔drawn mag grip max ${(r.dmax * 100).toFixed(1)} cm (mean ${(r.dmean * 100).toFixed(1)}) · hidden ${r.hid} f (drawn while hidden ${r.hidOn}) · after: mag ${r.magAfter}, mesh vs rest ${r.restErr} m, visible ${r.visAfter}${r.ctrl < 9 ? ` · hand at the control ${(r.ctrl * 100).toFixed(1)} cm (u ${r.ctrlU})` : ''} · prs ${r.prs.toFixed(2)} chg ${r.chg.toFixed(3)} · fist box ${JSON.stringify([r.fistMin, r.fistMax])}`);
  }

  // 2) interrupted reloads (swap · cancel at several points) → mag back home, visible, rl weight 0
  if (ONLY.includes('abort')) for (const [id, how, at] of [['k2', 'swap', .2], ['k2', 'cancel', .3], ['k2', 'cancel', .43], ['akm', 'cancel', .25], ['k5', 'cancel', .3], ['rpg7', 'cancel', .35], ['k14', 'swap', .3]]) {
    const r = await p.evaluate(([id, how, at]) => {
      const A = G.arms, w = A.W[id]; const e = __setup(id, 2); if (e) return { skip: e }; const glb = !!G.gear3.modelOf(id), rest = glb ? __rel(id) : null, R = G.people.rl;
      let f = 0; for (; f < 600; f++) { __hold(); A.inp.rl = f < 2 ? 1 : 0; __st(1); if (R.on && R.w > 0 && R.u >= at) break; } const mid = { c: R.c, hide: R.hide, u: +R.u.toFixed(2) };
      if (how === 'swap') { const cur = A.inv.cur, oth = A.inv.slot.findIndex((g, i) => g && i !== cur && i < 3); __hold(); A.inp.slot = oth + 1; __st(1); __hold(); __st(40); A.inp.slot = cur + 1; __st(1); __hold(); __st(40); } else { A.cancel(); __hold(); __st(24); }
      const after = glb ? __rel(id) : null; return { mid, glb, held: A.inv.slot[A.inv.cur], w: R.w, err: rest && after ? Math.max(...rest.map((v, i) => Math.abs(v - after[i]))) : 0, vis: glb ? __mesh(id).length : 1, mag: A.inv.mag[id], rkt: id === 'rpg7' ? G.gear3.ctl().id : '' };
    }, [id, how, at]).catch(e => ({ skip: 'ERR ' + e.message }));
    if (r.skip) { say(false, `abort ${id} ${how}: ${r.skip}`); continue; }
    const ok = r.w === 0 && r.err < 1e-4 && (id === 'rpg7' ? r.vis === 0 : r.vis > 0) && r.mag === 0;
    say(ok, `interrupted ${id} by ${how} at u ${r.mid.u} (carry ${r.mid.c.toFixed(2)} hidden ${r.mid.hide}) → weight ${r.w} · mag mesh vs rest ${r.err} m · ${id === 'rpg7' ? 'rocket drawn ' + r.vis + ' (not loaded → hidden)' : 'visible ' + r.vis} · rounds ${r.mag} (no reload)`);
  }

  // 3) allocations during a reload (people.prepare + gear3.prepare, mod_people rl* / handMag)
  if (ONLY.includes('alloc')) {
    const cdp = await p.context().newCDPSession(p); await cdp.send('HeapProfiler.enable');
    await p.evaluate(() => { __setup('k2', 2); window.__rlLoop = n => { const A = G.arms; for (let i = 0; i < n; i++) { if (!(A.st && A.st.rl > 0) && !(G.arms.dbg.state().rl > 0)) { A.inv.mag.k2 = 0; A.inp.rl = 1; } else A.inp.rl = 0; G.time += 1 / 60; G.dt = 1 / 60; G.frame++; A.step(1 / 60); A.inp.rl = 0; G.mods.people.prepare(); G.mods.gear3.prepare(); } }; __rlLoop(200); });
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 32, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await p.evaluate(() => __rlLoop(600));
    const prof = (await cdp.send('HeapProfiler.stopSampling')).profile, where = {}; let mine = 0;
    const RX = /^(rlTick|rlPose|rlAnc|rev|rv|rtg|rst|handMag):/; const walk = nd => { const k = nd.callFrame.functionName + ':' + nd.callFrame.lineNumber; if (/mod_(people|gear3)\.js/.test(nd.callFrame.url) && nd.selfSize && RX.test(k)) { mine += nd.selfSize; where[k] = (where[k] || 0) + nd.selfSize; } for (const c of nd.children || []) walk(c); }; walk(prof.head);
    say(mine / 600 < 512, `allocations: K2 empty reloads back to back (600 frames, people + gear3 prepare): reload code ${(mine / 600).toFixed(1)} B/frame ${JSON.stringify(Object.entries(where).map(([k, v]) => k + ' ' + (v / 600).toFixed(1)))} (no object / array / closure is created per frame — the residue is V8 boxing doubles returned by the track evaluator / handed to three.js matrix calls, only while a reload runs; same mechanism P11b documents)`);
    await p.evaluate(() => { __hold(); __st(120); }); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 32 }); await p.evaluate(() => { for (let i = 0; i < 600; i++) { G.time += 1 / 60; G.dt = 1 / 60; G.frame++; G.arms.step(1 / 60); G.mods.people.prepare(); G.mods.gear3.prepare(); } });
    const pr2 = (await cdp.send('HeapProfiler.stopSampling')).profile; let idle = 0; const walk2 = nd => { const k = nd.callFrame.functionName + ':' + nd.callFrame.lineNumber; if (/mod_(people|gear3)\.js/.test(nd.callFrame.url) && nd.selfSize && RX.test(k)) idle += nd.selfSize; for (const c of nd.children || []) walk2(c); }; walk2(pr2.head);
    say(idle === 0, `allocations: no reload (600 frames): reload code ${(idle / 600).toFixed(1)} B/frame`);
  }

  // 4) contact sheets: per class the reload at US (frames rendered with G.test.run, viewmodel spring on: A.bot false, R pressed via G.keys)
  for (const [id, mode] of ONLY.includes('shot') ? SHOTS : []) {
    const files = [];
    const e0 = await p.evaluate(([id, mode, PIT, YAW]) => { const e = __setup(id, mode); if (e) return e; const A = G.arms, pl = G.fps.pl; A.bot = false; window.__y0 = window.__y0 ?? pl.yaw + YAW; pl.yaw = __y0; window.__clean = () => { for (const q of G.people.list) q.vis = false; for (const el of document.querySelectorAll('body *')) el.style.visibility = el.tagName === 'CANVAS' ? 'visible' : 'hidden'; }; __clean(); pl.pit = PIT; __st(30); G.keys.KeyR = 1; __st(2); G.keys.KeyR = 0; return ''; }, [id, mode, PIT, YAW]);
    if (e0) { say(false, `shot ${id}: ${e0}`); continue; }
    for (const u of US) {
      const s = await p.evaluate(async ([u, PIT]) => { const R = G.people.rl, A = G.arms, pl = G.fps.pl; let n = 0; while (R.u < u && n < 900 && (R.w > 0 || n < 3)) { pl.pit = PIT; pl.yaw = __y0; __st(1); n++; } pl.pit = PIT; __clean(); await G.test.run(2, 1e-4); return { u: +R.u.toFixed(3), c: +R.c.toFixed(2), hide: R.hide, w: R.w, key: R.key }; }, [u, PIT]);
      const f = path.join(OUT, `${id}_${mode === 2 ? 'empty' : 'tac'}_${BE}_u${String(Math.round(u * 100)).padStart(3, '0')}.png`); await p.screenshot({ path: f }); files.push([f, s]);
    }
    await p.evaluate(() => { __hold(); __st(120); });
    const sheet = path.join(OUT, `sheet_${id}_${mode === 2 ? 'empty' : 'tac'}_${BE}.jpg`), cr = CROP || `${Math.round(W * .62)}x${Math.round(H * .7)}+${Math.round(W * .3)}+${Math.round(H * .3)}`;
    try { execFileSync('montage', [...files.flatMap(([f, s]) => ['-label', `u ${s.u}${s.hide ? ' (hidden)' : ''}`, f + '[' + cr + ']']), '-tile', arg('--tile', '5x'), '-geometry', '+4+4', '-pointsize', '18', '-quality', '82', sheet]); say(true, `sheet ${id} ${mode === 2 ? 'empty' : 'tactical'} ${files.length} frames → ${sheet}`); }
    catch (e) { say(false, `montage ${sheet}: ${e.message.slice(0, 200)}`); }
  }
  // 5) G5: hip view (no reload) per gun of --shots → hip_<id>_<tag>.png (full frame) + ads_<id>_<tag>.png
  const TAG = arg('--tag', 'now');
  for (const [vi, VAR] of arg('--fp', '').split('|').entries()) {
  for (const q of VAR.split(';').filter(Boolean)) await p.evaluate(([id, v]) => { const f = G.gunModels[id].fp, n = v.split(',').map(Number); f.hip = n.slice(0, 3); if (n.length > 3) f.dir = n.slice(3, 5); if (n.length > 5) f.bl = n[5]; if (n.length > 6) f.bd = n[6]; if (n.length > 7) f.roll = n[7]; }, q.split('=')); // tuning: --fp "k2=x,y,z,dx,dy;akm=..." overrides fp.hip / dir in the page
  for (const [id] of ONLY.includes('hip') ? (arg('--hipguns') ? arg('--hipguns').split(',').map(g => [g]) : SHOTS) : []) {
    const e0 = await p.evaluate(async ([id, PIT, YAW]) => { const e = __setup(id, 1); if (e) return e; const A = G.arms, pl = G.fps.pl; A.bot = false; window.__y0 = window.__y0 ?? pl.yaw + YAW; pl.yaw = __y0; for (const q of G.people.list) q.vis = false; for (const el of document.querySelectorAll('body *')) el.style.visibility = el.tagName === 'CANVAS' ? 'visible' : 'hidden'; for (let i = 0; i < 90; i++) { pl.pit = PIT; pl.yaw = __y0; __st(1); } await G.test.run(2, 1e-4); return ''; }, [id, PIT, YAW]);
    if (e0) { say(false, `hip ${id}: ${e0}`); continue; }
    const f = path.join(OUT, `hip_${id}_${TAG}${vi || arg('--fp', '').includes('|') ? vi : ''}.png`); await p.screenshot({ path: f });
    await p.evaluate(async PIT => { const pl = G.fps.pl; G.arms.bot = true; for (let i = 0; i < 60; i++) { G.arms.inp.ads = 1; pl.pit = PIT; pl.yaw = __y0; __st(1); } await G.test.run(2, 1e-4); }, PIT);
    const f2 = path.join(OUT, `ads_${id}_${TAG}.png`); if (!process.argv.includes('--noads')) await p.screenshot({ path: f2 });
    await p.evaluate(() => { __hold(); __st(60); });
    if (process.argv.includes('--probe')) console.log('probe ' + id + ' ' + await p.evaluate(() => { const S = G.people.rend.slots; let r = null; for (const x of S) if (x && x.fp && x.vis) r = x; const P = G.people.rend.pal, J = G.people.rend.J, cam = G.camera || G.cam, V = new THREE3.Vector3(), out = [];
      const bp = b => { const o = (r.slot * 20 + b) * 16, e = P.subarray(o, o + 16); V.set(e[12] + e[0] * J[b * 3] + e[4] * J[b * 3 + 1] + e[8] * J[b * 3 + 2], e[13] + e[1] * J[b * 3] + e[5] * J[b * 3 + 1] + e[9] * J[b * 3 + 2], e[14] + e[2] * J[b * 3] + e[6] * J[b * 3 + 1] + e[10] * J[b * 3 + 2]); return V; };
      cam.updateMatrixWorld(); for (const b of [5, 6, 7, 8, 9, 10]) { const v = bp(b).applyMatrix4(cam.matrixWorldInverse); out.push(b + ':' + [v.x, v.y, v.z].map(x => x.toFixed(3)).join(',')); }
      const M = G.gunModels[G.people.fp.gun], gp = q => { const w = G.people.fpAt(q); V.set(w[0], w[1], w[2]).applyMatrix4(cam.matrixWorldInverse); return [V.x, V.y, V.z].map(x => x.toFixed(3)).join(','); };
      out.push('ads:' + G.arms.st.ads.toFixed(2) + ' aim:' + (G.people.fp.aim || 0).toFixed(2) + ' fovK:' + G.arms.view.fovK.toFixed(2) + ' zoom:' + G.arms.view.zoom, 'mz:' + gp(M.pt.mz), 'butt:' + gp([0, 0, M.pt.butt || -.3]), 'fov:' + cam.fov + ' near:' + cam.near); return out.join(' '); }));
    say(true, `hip ${id} → ${f} · ${f2}`);
  }
  }
  // 6) G5: reload clips (deterministic: 2 sim steps of 1/60 per frame = 30 fps) → video/<id>_<tac|empty>.mp4
  if (ONLY.includes('video') && process.argv.includes('--side')) await p.evaluate(() => { // G6: side camera (90°, right of the shooter) — the fp rig is posed from G.cam as usual, only the render camera moves
    const c = G.camera, lk = c.lookAt.bind(c), V = new THREE3.Vector3(), Fw = new THREE3.Vector3(), Rt = new THREE3.Vector3();
    c.lookAt = (x, y, z) => { lk(x, y, z); if (!window.__side) return; V.copy(c.position); c.getWorldDirection(Fw); Fw.y = 0; Fw.normalize(); Rt.set(-Fw.z, 0, Fw.x); c.position.copy(V).addScaledVector(Rt, -.95).addScaledVector(Fw, .32).y -= .12; lk(V.x + Fw.x * .32, V.y - .14, V.z + Fw.z * .32); c.updateMatrixWorld(); }; });
  for (const [id, mode] of ONLY.includes('video') ? SHOTS : []) for (const sd of process.argv.includes('--side') ? (arg('--sideonly') ? [1] : [0, 1]) : [0]) {
    await p.evaluate(sd => { window.__side = sd; }, sd);
    const nm = `${id}_${mode === 3 ? 'fireswap' : mode === 2 ? 'empty' : 'tac'}${sd ? '_side' : ''}`, dir = path.join(OUT, 'video', nm); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const e0 = await p.evaluate(([id, mode, PIT, YAW]) => { const e = __setup(id, mode); if (e) return e; const A = G.arms, pl = G.fps.pl; A.bot = false; window.__y0 = window.__y0 ?? pl.yaw + YAW; pl.yaw = __y0; for (const q of G.people.list) q.vis = false; for (const el of document.querySelectorAll('body *')) el.style.visibility = el.tagName === 'CANVAS' ? 'visible' : 'hidden'; for (let i = 0; i < 60; i++) { pl.pit = PIT; pl.yaw = __y0; __st(1); } window.__ph = 0; window.__ft = 0; window.__md = mode; return ''; }, [id, mode, PIT, YAW]);
    if (e0) { say(false, `video ${id}: ${e0}`); continue; }
    if (mode === 3) { const e1 = await p.evaluate(id => { const A = G.arms; __setup('k5', 1); const e = __setup(id, 1); A.inv.mag[id] = A.W[id].mag; A.inv.mag.k5 = A.W.k5.mag; window.__ps = (A.inv.slot.findIndex((g, i) => g && i !== A.inv.cur && i < 3 && A.W[g].slot === 'P') + 1) || (A.inv.slot.findIndex((g, i) => g && i !== A.inv.cur && i < 3) + 1); window.__pg = A.inv.slot[__ps - 1]; window.__rs = A.inv.cur + 1; A.bot = true; for (let i = 0; i < 30; i++) __st(1); return e || (__ps > 0 ? '' : 'no 2nd slot ' + JSON.stringify(A.inv.slot)); }, id); if (e1) { say(false, `video ${id}: ${e1}`); continue; } } // G11: firing (taps) + switch to the pistol, a few shots, switch back
    let n = 0;
    for (; n < 600; n++) {
      const d = await p.evaluate(async PIT => { const R = G.people.rl, pl = G.fps.pl, A = G.arms; // phase 0 lead-in .6 s · 1 reload · 2 tail .7 s
        if (__md === 3) { const f = __ft, I = A.inp; I.fire = (f >= 10 && f < 34 && f % 4 < 2) || (f >= 72 && f < 74) || (f >= 82 && f < 84) ? 1 : 0; I.slot = f === 46 ? __ps : f === 96 ? __rs : 0; if (f >= 124) return 1; }
        else if (__ph === 0 && __ft >= 18) { G.keys.KeyR = 1; __ph = 1; __ft = 0; } else if (__ph === 1) { G.keys.KeyR = 0; if (__ft > 6 && !(A.st.rl > 0) && !(R.w > 0)) { __ph = 2; __ft = 0; } } else if (__ph === 2 && __ft >= 21) return 1;
        for (let i = 0; i < 2; i++) { pl.pit = PIT; pl.yaw = __y0; __st(1); } __ft++; for (const q of G.people.list) q.vis = false; await G.test.run(1, 1e-4); return 0; }, PIT);
      if (d) break; await p.screenshot({ path: path.join(dir, `f${String(n).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 95 });
    }
    await p.evaluate(() => { G.keys.KeyR = 0; G.arms.inp.fire = 0; G.arms.inp.slot = 0; __hold(); __st(120); });
    const mp4 = path.join(OUT, 'video', nm + '.mp4');
    try { execFileSync('/usr/bin/ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, 'f%04d.jpg'), ...(arg('--vs') ? ['-vf', `scale=${arg('--vs')}:flags=lanczos`] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-r', '30', mp4]); say(true, `video ${nm} ${n} frames (${(n / 30).toFixed(1)} s) → ${mp4} ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB`); }
    catch (e) { say(false, `ffmpeg ${nm}: ${e.message.slice(0, 200)}`); }
  }
  const er = await p.evaluate(() => G.errors.slice(0, 5)); say(!er.length && !logs.length, `errors: ${JSON.stringify(er)} ${JSON.stringify(logs.slice(0, 4))}`);
  console.log(bad ? `=== RELOAD FAIL (${bad}) ===` : '=== RELOAD ALL PASS ==='); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
