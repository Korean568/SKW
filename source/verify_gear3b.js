'use strict'; // P11b: node source/verify_gear3b.js [--backend webgpu|webgl] [--out dir] [--guns k2,k2c1,k5,akm,k7,k14] [--q LOW]
// 엔진 3 SKW 1인칭 총 조작 부품 (QUALITY §7) + 탄피 배출 (QUALITY §8): 사격 · 마지막 발 · 빈 탄창 재장전 · 전술 재장전 · 조정간 순서대로 G.gear3.ctl() 을 읽음
// (노리쇠 · 노리쇠 멈치 · 덮개 · 탄창 멈치 · 조정간 · 슬라이드 멈치 · 공이치기 · 장전 손잡이) · 탄피 수 (발사 수 = 생성 수 · 착지 · 사라짐 · 상한) · 프레임당 할당 (CDP 힙 샘플링, mod_gear3.js 의 함수) · 스크린샷
const path = require('path'), fs = require('fs');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BE = arg('--backend', 'webgpu'), OUT = arg('--out', path.join(__dirname, '..', 'shots_gear3b')), GUNS = arg('--guns', 'k2,k2c1,k5,akm,k7,k14').split(','), QL = arg('--q', 'LOW'), ONLY = arg('--only', 'ctl,cas,door,alloc,shot').split(','), PIT = +arg('--pit', '-.1'), FRS = arg('--frs', '0,1,2').split(',').map(Number), ADS = +arg('--ads', '1'), YAW = +arg('--yaw', '0');
if (BE === 'webgl') process.env.SKW_BACKEND = 'gl';
const { chromium } = require('playwright'), { FLAGS, warnOK } = require('./flags3');
(async () => {
  const PORT = await require('./srv.js')(); fs.mkdirSync(OUT, { recursive: true });
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const b = await chromium.launch({ args: FLAGS }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), logs = [];
  p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !warnOK(m.text(), BE === 'webgl') && !/WebGPU is not available|reversed depth/.test(m.text()) && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
  await p.goto(`http://127.0.0.1:${PORT}/source/dev.html?step&q=${QL}&lang=ko${BE === 'webgl' ? '&gl=1' : ''}&mods=all&scene=fight&god`);
  await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 240000 });
  await p.evaluate(() => { // shared helpers (page side)
    window.__st = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { G.time += dt; G.dt = dt; G.frame++; G.lights.length = 0; for (const m of G.order) m.update && m.update(dt); for (const k of ['people', 'gear3']) G.mods[k] && G.mods[k].prepare && G.mods[k].prepare(); } };
    window.__hold = () => { const A = G.arms, I = A.inp; if (G.fps) G.fps.bot = false; A.bot = true; for (const k in I) I[k] = 0; };
  });
  const r0 = await p.evaluate(async () => { await G.gear3.loading; for (let i = 0; i < 80 && !(G.fps && G.fps.on); i++) __st(5); __st(10); return { fps: !!(G.fps && G.fps.on), guns: G.gear3.stats().guns, cas: G.gear3.casings() }; });
  say(r0.fps && r0.cas.types === 5, `boot: fight on ${r0.fps} · glb guns ${r0.guns.join(' ')} · casing meshes ${r0.cas.types}/5 · cap ${r0.cas.cap}`);

  // 1) per gun: shots → bolt cycles + casings · last round → hold-open · empty reload (slap / charge) · tactical reload · selector
  for (const id of ONLY.includes('ctl') ? GUNS : []) {
    const r = await p.evaluate(id => {
      const A = G.arms, I = A.inp, w = A.W[id], o = { id };
      if (!w || !G.gear3.modelOf(id)) return { id, skip: 'no weapon / glb' };
      A.give(id, 1); __hold(); __st(20); const sel = A.dbg.state().cur; o.held = A.inv.slot[A.inv.cur]; if (o.held !== id) return { id, skip: 'not held: ' + o.held + ' (slot ' + sel + ')' };
      const C = () => G.gear3.ctl(), cas = () => G.gear3.casings();
      o.dc0 = C().dc; A.inv.mag[id] = 3; __st(3); const s0 = cas().fp;
      let bmax = 0, dcMax = 0, trig = 0; for (let k = 0; k < 3; k++) { A.dbg.fire(1); if (id === 'k14') A.st.cyc = .001; for (let f = 0; f < (id === 'k14' ? 62 : 6); f++) { __hold(); __st(1, 1 / 60); const c = C(); bmax = Math.max(bmax, c.bolt, c.slide); dcMax = Math.max(dcMax, c.dc); trig = Math.max(trig, c.trig); } }
      o.bolt = +bmax.toFixed(3); o.dc = +dcMax.toFixed(2); o.trig = trig; o.spawned = cas().fp - s0; o.live = cas().live; o.mag = A.inv.mag[id];
      __st(6); const L = C(); o.locked = { bolt: +L.bolt.toFixed(3), slide: +L.slide.toFixed(3), bc: +L.bc.toFixed(3), ss: +L.ss.toFixed(3), lk: L.lk };
      // empty reload
      const pr = A.inv.pool[w.cal]; A.inv.pool[w.cal] = Math.max(pr, w.mag * 2); let mx = { mr: 0, magOut: 0, prs: 0, bc: 0, chg: 0, mag: 0, fa: 0 }, n = 0;
      for (let f = 0; f < Math.ceil((w.rl + .6) * 60); f++) { __hold(); I.rl = f < 2 ? 1 : 0; __st(1, 1 / 60); const c = C(); if (c.mr > mx.mr) mx.mr = c.mr; if (c.magOut) mx.magOut = 1; if (c.prs > mx.prs) mx.prs = c.prs; if (c.bc > mx.bc) mx.bc = c.bc; if (c.rl > .7 && c.bolt > mx.chg) mx.chg = c.bolt; if (c.mag > mx.mag) mx.mag = c.mag; if (c.fa > mx.fa) mx.fa = c.fa; if (c.rl > 0) n++; }
      const E = C(); o.empty = { ...Object.fromEntries(Object.entries(mx).map(([k, v]) => [k, +(+v).toFixed(3)])), frames: n, magAfter: A.inv.mag[id], boltAfter: +E.bolt.toFixed(3), bcAfter: +E.bc.toFixed(3), lkAfter: E.lk };
      // tactical reload (rounds left)
      A.dbg.fire(1); __st(10); mx = { prs: 0, chg: 0, magOut: 0 };
      for (let f = 0; f < Math.ceil((w.rl + .6) * 60); f++) { __hold(); I.rl = f < 2 ? 1 : 0; __st(1, 1 / 60); const c = C(); if (c.prs > mx.prs) mx.prs = c.prs; if (c.magOut) mx.magOut = 1; if (c.rl > .7 && c.bolt > mx.chg) mx.chg = c.bolt; }
      o.tac = { prs: +mx.prs.toFixed(3), chg: +mx.chg.toFixed(3), magOut: mx.magOut };
      // selector follows the fire mode
      o.sel = w.md.map((m, i) => { A.inv.mode[id] = i; __hold(); __st(8); return [m, +C().sel.toFixed(3)]; }); A.inv.mode[id] = 0;
      o.saf = +C().saf.toFixed(3); o.ham = +C().ham.toFixed(3); o.model = C().id;
      return o;
    }, id);
    if (r.skip) { say(false, `${id}: ${r.skip}`); continue; }
    const hold = ['k2', 'k2c1', 'k5'].includes(id), chg = ['akm', 'k7'].includes(id), lockV = id === 'k5' ? r.locked.slide >= .044 && r.locked.ss < -.09 : r.locked.bolt >= .05 && r.locked.bc < -.1;
    say(r.dc0 === 0 && (['k2', 'k2c1'].includes(id) ? r.dc > 1.5 : r.dc === 0), `${id} dust cover: closed before the first shot (${r.dc0}) → ${r.dc} rad after (opens on k2 / k2c1 only)`);
    say(r.bolt > .02 && r.trig === 1, `${id} cycle per shot: max bolt/slide ${r.bolt} m · trigger ${r.trig}`);
    say(r.spawned === 3 && r.live >= 3, `${id} casings: 3 shots → ${r.spawned} spawned (${r.live} live)`);
    say(hold ? lockV && r.locked.lk === 1 : r.locked.lk === 0 && r.locked.bolt === 0, `${id} last round: ${hold ? 'held open' : 'closes (no hold-open)'} ${JSON.stringify(r.locked)}`);
    const ee = r.empty; say(ee.mr > .9 && ee.magOut === 1 && ee.mag > .2 && ee.magAfter > 0 && ee.lkAfter === 0 && ee.boltAfter === 0 && (hold ? ee.prs > .9 : true) && (chg ? ee.chg > .05 : true), `${id} empty reload: ${JSON.stringify(ee)}${hold ? ' (bolt catch / slide stop slapped, bolt home)' : chg ? ' (charging handle pulled)' : ''}`);
    say(r.tac.prs === 0 && r.tac.chg === 0 && r.tac.magOut === 1, `${id} tactical reload: no slap / no charge, mag swapped ${JSON.stringify(r.tac)}`);
    const sv = r.sel.map(x => x[1]), sOK = ['k2', 'k2c1', 'k7', 'akm'].includes(id) ? sv.every((v, i) => v > 0 && sv.indexOf(v) === i) : true;
    say(sOK, `${id} selector by mode ${JSON.stringify(r.sel)} · safety ${r.saf} · hammer ${r.ham} (model ${r.model})`);
  }

  // 2) casings settle + fade, cap, determinism, no Math.random
  if (ONLY.includes('cas')) { const r2 = await p.evaluate(() => {
    const A = G.arms, o = {}; o.npc = G.gear3.casings(); G.gear3.casings({ npc: 0, clear: 1 }); A.give('k2', 1); __hold(); A.inv.mag.k2 = 30; __st(10); for (let k = 0; k < 6; k++) { A.dbg.fire(1); __hold(); __st(3); } const c0 = G.gear3.casings();
    __st(45); o.after1_5s = G.gear3.casings(); __st(300); o.after11s = G.gear3.casings();
    A.inv.mag.k2 = 300; let mx = 0; for (let k = 0; k < 120; k++) { A.dbg.fire(1); __hold(); __st(1, 1 / 30); mx = Math.max(mx, G.gear3.casings().live); } o.maxLive = mx; o.cap = c0.cap;
    let rnd = 0; const R0 = Math.random; Math.random = function () { rnd++; return R0(); }; for (let k = 0; k < 20; k++) { A.dbg.fire(1); G.mods.gear3.prepare(); } Math.random = R0; o.rnd = rnd; __st(400); G.gear3.casings({ npc: 1 });
    return o;
  });
  say(r2.npc.matched > 0 && r2.npc.spawned > r2.npc.fp, `third person: ${r2.npc.bursts} muzzle bursts, ${r2.npc.matched} matched to a drawn NPC gun → ${r2.npc.spawned - r2.npc.fp} NPC casings (fp ${r2.npc.fp})`);
  say(r2.after1_5s.rest > 0, `casings land and lie down: 1.5 s after → live ${r2.after1_5s.live} rest ${r2.after1_5s.rest} bounces ${r2.after1_5s.bounces} sounds ${r2.after1_5s.sounds}`);
  say(r2.after11s.live === 0, `casings fade: 11 s after → live ${r2.after11s.live}`);
  say(r2.maxLive <= r2.cap && r2.maxLive >= Math.min(r2.cap, 20), `pool cap: 120 shots → max live ${r2.maxLive} (cap ${r2.cap})`);
  say(r2.rnd === 0, `gear3.prepare with casings: Math.random calls ${r2.rnd}`); }

  // 3) allocations per frame inside mod_gear3.js (CDP sampling heap profiler, after warm-up, firing K2 full auto + casings live)
  if (ONLY.includes('door')) { // TKW heli door gun path: unmatched muzzle bursts of size .05 in the heli segment → M134 cases + links (velocity from the burst track)
    const r5 = await p.evaluate(() => { G.gear3.casings({ npc: 0, clear: 1 }); const prev = G.tkwAir; G.tkwAir = { seg: 'heli' }; const c0 = G.gear3.casings(), cp = G.cam.pos, v = [];
      for (let f = 0; f < 30; f++) { G.fx.burst('muzzle', [cp[0] + 3 + f * .6, cp[1] + 2, cp[2] + 3], { size: .05, dir: [1, -.2, 0] }); __st(1, 1 / 30); }
      const c1 = G.gear3.casings(); G.tkwAir = prev; __st(90); const c2 = G.gear3.casings({ npc: 1 }); return { c0, c1, c2 }; });
    say(r5.c1.door > r5.c0.door && r5.c1.by.case_762x51 > 0 && r5.c1.by.link_m134 > 0 && r5.c2.live === 0, `M134 door gun: 1 s of fire → ${r5.c1.door - r5.c0.door} cases + links (${JSON.stringify(r5.c1.by)}), gone 3 s later (live ${r5.c2.live})`);
  }
  if (ONLY.includes('alloc')) {
    const cdp = await p.context().newCDPSession(p), CASF = /^(csim|crender|spawn|ejectGun|onBurst|burstEnd|doorB|doorTick|fpTick|matchB|hsh|gnd):/;
    await p.evaluate(() => { const A = G.arms; A.give('k2', 1); A.inv.mag.k2 = 1e6; window.__fire = (n, e) => { for (let i = 0; i < n; i++) { if (e && i % e === 0) A.dbg.fire(1); G.time += 1 / 60; G.dt = 1 / 60; G.frame++; G.mods.people.prepare(); G.mods.gear3.prepare(); } }; __fire(900, 3); });
    await cdp.send('HeapProfiler.enable');
    const win = async (n, e) => { await cdp.send('HeapProfiler.startSampling', { samplingInterval: 32, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await p.evaluate(([n, e]) => __fire(n, e), [n, e]);
      const prof = (await cdp.send('HeapProfiler.stopSampling')).profile; let all = 0, mine = 0; const where = {};
      const walk = nd => { if (/mod_gear3\.js/.test(nd.callFrame.url) && nd.selfSize) { const k = nd.callFrame.functionName + ':' + nd.callFrame.lineNumber; all += nd.selfSize; if (CASF.test(k)) mine += nd.selfSize; where[k] = (where[k] || 0) + nd.selfSize; } for (const c of nd.children || []) walk(c); }; walk(prof.head);
      return { all: all / n, mine: mine / n, top: Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' ' + (v / n).toFixed(1)) }; };
    await p.evaluate(() => __fire(30, 3)); const q = await win(600, 0), f = await win(600, 3);
    say(q.mine < 4 && q.all < 1600, `allocations, casings in flight / settling, no shots (600 frames): casing pool (sim · render · burst match · door gun) ${q.mine.toFixed(1)} B/frame · whole mod_gear3.js ${q.all.toFixed(1)} B/frame ${JSON.stringify(q.top)}`);
    say(f.mine * 3 < 256 && f.all < 1600, `allocations, K2 full auto 20 shots/s + NPC fight (600 frames): casing pool ${f.mine.toFixed(1)} B/frame = ${(f.mine * 3).toFixed(0)} B per shot (boxed numbers handed to the floor lookup / burst match, per event) · whole mod_gear3.js ${f.all.toFixed(1)} B/frame ${JSON.stringify(f.top)} (CDP sampling 32 B · no object / array / closure is created per frame: the module-wide residue is V8 double boxing in the control + matrix code, same mechanism as P11's delta / drawGun)`);
  }
  // 4) screenshot: first-person K2, last round fired (bolt locked back on the catch), casings in the air
  for (const FR of ONLY.includes('shot') ? FRS : []) { const r4 = await p.evaluate(async ([PIT, FR, ADS, YAW]) => {
    const A = G.arms, pl = G.fps.pl; G.gear3.casings({ npc: 0, clear: 1 }); A.give('k2', 1); __hold(); A.inv.mag.k2 = 5; __st(40); const T3 = THREE3, cam = G.camera;
    const y0 = pl.yaw + YAW, hd = () => { __hold(); A.inp.ads = ADS; pl.pit = PIT; pl.yaw = y0; }; for (let f = 0; f < 150; f++) { hd(); __st(1); } for (let k = 0; k < 5; k++) { A.dbg.fire(1); for (let f = 0; f < (k < 4 ? 5 : FR); f++) { hd(); __st(1, 1 / 60); } }
    await G.test.run(1, 1 / 60); cam.updateMatrixWorld(true); const W = innerWidth, H = innerHeight, sc = [];
    G.scene.traverse(o => { if (o.isInstancedMesh && /gear3:case/.test(o.name)) for (let i = 0; i < o.count; i++) { const m = new T3.Matrix4(); o.getMatrixAt(i, m); const v = new T3.Vector3().setFromMatrixPosition(m).project(cam); sc.push([Math.round((v.x + 1) / 2 * W), Math.round((1 - v.y) / 2 * H)]); } });
    return { ctl: G.gear3.ctl(), cas: G.gear3.casings({ npc: 1 }), sc, errs: G.errors.slice(0, 5) };
  }, [PIT, FR, ADS, YAW]);
  const png = path.join(OUT, `k2_locked_casings_${BE}_${QL}_f${FR + 1}${ADS ? '_ads' : ''}${YAW ? '_y' + YAW : ''}.png`); await p.screenshot({ path: png });
  const inV = r4.sc.filter(([x, y]) => x >= 0 && x < 960 && y >= 0 && y < 540).length;
  say(r4.ctl.lk === 1 && r4.cas.live >= 4 && inV >= 1, `shot: K2 bolt locked back (bolt ${r4.ctl.bolt.toFixed(3)} bc ${r4.ctl.bc}) · ${r4.cas.live} casings live, ${inV} on screen ${JSON.stringify(r4.sc)} → ${png}`); }
  const er = await p.evaluate(() => G.errors.slice(0, 5)); say(!er.length && !logs.length, `errors: ${JSON.stringify(er)} ${JSON.stringify(logs.slice(0, 4))}`);
  console.log(bad ? `=== GEAR3B FAIL (${bad}) ===` : '=== GEAR3B ALL PASS ==='); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
