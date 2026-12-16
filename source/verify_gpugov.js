'use strict'; // P06 acceptance — GPU 75 % governor (mod_gpu3): node source/verify_gpugov.js [repo] [--gl]  (run under `h`: one SwiftShader page at a time)
const path = require('path'), WT = process.argv[2] && !process.argv[2].startsWith('--') ? path.resolve(process.argv[2]) : path.resolve(__dirname, '..'), SRC = path.join(WT, 'source'), GL = process.argv.includes('--gl');
const { chromium } = require('playwright'), F3 = require(path.join(SRC, 'flags3'));
let fails = 0; const res = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
(async () => {
  const PORT = await require(path.join(SRC, 'srv.js'))(), base = `http://localhost:${PORT}/source/dev.html?mods=gpu,sky,post,mesh,fx${GL ? '&gl=1' : ''}&`;
  const b = await chromium.launch({ args: F3.FLAGS });
  const page = async q => {
    const p = await b.newPage({ viewport: { width: 320, height: 180 } }), logs = [];
    p.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') logs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => logs.push('pageerror: ' + e.message));
    await p.goto(base + q); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 120000 });
    return { p, logs };
  };
  { // 1. pure controller: simulated 60 Hz frames through core3's timer path (EMA .1 every 4th frame)
    const { p, logs } = await page('step&q=1');
    const st = await p.evaluate(() => G.gpuGov.selfTest());
    for (const c of st.cases) res(c.pass, `selfTest ${c.name}: tIn ${c.tIn}s load ${c.load} dyn ${c.dyn} tiers ${c.tiers.join('→')} maxRate ${c.maxRate}%/s osc ${c.osc}`);
    // 2. off under ?step: heavy injected load, 60 stepped frames → governor off, G.dyn 1, no tier move, G.gpuLoad 0
    const o = await p.evaluate(async () => { G.gpuGov.inject(() => 1000); await G.test.run(60, 1 / 30); const r = { mode: G.gpuGov.mode, on: G.gpuGov.on, dyn: G.dyn, dynQ: G.dynQ, tier: G.Q.tier, moves: G.gpuGov.tierMoves, load: G.gpuLoad, errors: G.errors.slice() }; G.gpuGov.inject(null); return r; });
    res(o.mode === 'off' && !o.on && o.dyn === 1 && o.dynQ === 1 && o.tier === 1 && o.moves === 0 && o.load === 0 && !o.errors.length, '?step: governor off ' + JSON.stringify(o));
    // 2b. F2 in a pause menu: the detail opens, shows the new tier at once and closes after 3 s of wall time although update hooks stop while paused
    const f2 = await p.evaluate(async () => { const key = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'F2', key: 'F2', bubbles: true })), el = document.getElementById('perf'); G.paused = true; await G.test.run(1); const t0 = G.Q.tier; key(); await G.test.run(1); const r = { open: el.classList.contains('op'), tier: G.Q.tier, from: t0, stat: el.querySelector('.d').children[2].textContent }; await new Promise(r => setTimeout(r, 3300)); await G.test.run(1); r.closed = !el.classList.contains('op'); G.paused = false; G.mods.gpu.pick(''); await G.test.run(1); r.errors = G.errors.slice(); return r; });
    res(f2.open && f2.closed && f2.stat.startsWith(f2.tier + '/10') && !f2.errors.length, 'F2 while paused: opens, repaints, closes after 3 s ' + JSON.stringify(f2));
    // 2c. mesh3 useModel: a glTF-like node (castShadow false, as GLTFLoader leaves it) casts like the procedural mesh it replaces · transparent-only does not · o.cast wins
    const mc = await p.evaluate(async () => { const T3 = THREE3, v = []; for (let i = 0; i < 3; i++) v.push(i, 0, 0, 0, 1, 0, 1, 1, 1, .5); const mk = n => { G.addMesh(n, new Float32Array(v)); return G.mesh3.children.find(g => g.name === n); };
      const node = mat => { const o = new T3.Group(), m = new T3.Mesh(new T3.BoxGeometry(1, 1, 1), mat); o.add(m); return o; }, cast = g => g.children.map(c => c.castShadow), r = {};
      const ga = mk('p06c_a'); r.proc = cast(ga); G.useModel('p06c_a', node(new T3.MeshStandardMaterial())); r.model = cast(ga).slice(-1);
      const gb = mk('p06c_b'); G.useModel('p06c_b', node(new T3.MeshStandardMaterial({ transparent: true, opacity: .5 }))); r.glass = cast(gb).slice(-1);
      const gc = mk('p06c_c'); G.useModel('p06c_c', node(new T3.MeshStandardMaterial()), { cast: false }); r.off = cast(gc).slice(-1);
      const v2 = []; for (let i = 0; i < 3; i++) v2.push(i, 0, 0, 0, 1, 0, 1, 1, 1, 3); G.addMesh('p06c_d', new Float32Array(v2)); const gd = G.mesh3.children.find(g => g.name === 'p06c_d'); r.emisProc = cast(gd); G.useModel('p06c_d', node(new T3.MeshStandardMaterial())); r.emisModel = cast(gd).slice(-1);
      await G.test.run(2); r.errors = G.errors.slice(); return r; });
    res(mc.proc[0] === true && mc.model[0] === true && mc.glass[0] === false && mc.off[0] === false && mc.emisProc[0] === false && mc.emisModel[0] === false && !mc.errors.length, 'useModel castShadow inherits the procedural mesh ' + JSON.stringify(mc));
    res(!logs.length, 'step page console clean ' + JSON.stringify(logs)); await p.close();
  }
  const live = async (k, name) => { // 3. live loop, manual tier, injected timing source: ms = budget · k · dyn² (GPU time ∝ pixels)
    const { p, logs } = await page('q=1');
    const r = await p.evaluate(async k => {
      const g = G.gpuGov, tr = []; g.inject(o => g.budget * k * o.dyn * o.dyn);
      const c0 = g.clock; let tIn = null;
      while (g.clock - c0 < 14) {
        await new Promise(r => setTimeout(r, 50));
        const t = g.clock - c0, L = k * G.dyn * G.dyn, inB = Math.abs(L - g.target) <= .05;
        tr.push([+t.toFixed(3), G.dyn]); if (inB && tIn === null) tIn = t; else if (!inB) tIn = null;
      }
      let rate = 0; for (let i = 0; i < tr.length; i++) for (let j = i + 1; j < tr.length && tr[j][0] <= tr[i][0] + 1; j++) rate = Math.max(rate, Math.abs(tr[j][1] / tr[i][1] - 1));
      const out = { mode: g.mode, src: g.src, tIn: tIn === null ? null : +tIn.toFixed(2), load: +(k * G.dyn * G.dyn).toFixed(3), dyn: G.dyn, scale: g.scale, tier: G.Q.tier, moves: g.tierMoves, rate: +(rate * 100).toFixed(1), frames: G.frame, fps: +G.fps.toFixed(1), gpuLoad: G.gpuLoad, errors: G.errors.slice(), perf: document.querySelector('#perf .e') && document.querySelector('#perf .e').textContent };
      g.inject(null); return out;
    }, k);
    res(r.mode === 'gov' && r.src === 'inject' && r.tIn !== null && r.tIn <= 10 && Math.abs(r.load - .75) <= .05 && r.moves === 0 && r.tier === 1 && r.rate <= 5.5 && !r.errors.length, `live ${name}: ${JSON.stringify(r)}`);
    res(/GPU \d+% → 75%/.test(r.perf || '') && /CPU \d+\/\d+ · \d+%/.test(r.perf || ''), `#perf detail readout "${r.perf}"`);
    res(!logs.length, `live ${name} console clean ${JSON.stringify(logs)}`); await p.close();
  };
  await live(.45, 'from below (45 % at scale 1 → supersample)');
  await live(1.3, 'from above (130 % at scale 1 → lower scale)');
  { // 3b. held scale (manual t4: internal scale = G.dyn): 75 % at internal scale 1 swinging ±15 %/7 s ±8 %/2.3 s (+ noise) for 30 governor seconds → few buffer changes, internal scale 1 crossed ≤ 2 times, after 15 s ≤ 2 changes ≥ 5 s apart, G.dynQ = G.dyn
    const { p, logs } = await page('q=4');
    const r = await p.evaluate(async () => {
      const g = G.gpuGov; let k = 7; const rn = () => (k = k * 16807 % 2147483647) / 2147483647;
      g.inject(o => { const t = g.clock; return g.budget * .75 * o.s * o.s * (1 + .15 * Math.sin(t * 2 * Math.PI / 7) + .08 * Math.sin(t * 2 * Math.PI / 2.3)) * (1 + .1 * (rn() - .5) * 2); });
      const c0 = g.clock, ch = []; let d = G.dyn, side = G.targets.s < .999, cross = 0, q = 1;
      while (g.clock - c0 < 30) { await new Promise(r => setTimeout(r, 30)); if (G.dyn !== d) { ch.push([+(g.clock - c0).toFixed(2), G.dyn]); d = G.dyn; } const sd = G.targets.s < .999; if (sd !== side) { cross++; side = sd; } if (G.dynQ !== G.dyn) q = 0; }
      const late = ch.filter(x => x[0] >= 15); let gap = 1e9; for (let i = 1; i < late.length; i++) gap = Math.min(gap, late[i][0] - late[i - 1][0]);
      const out = { mode: g.mode, changes: ch.length, ch, cross, late: late.length, gap: gap > 1e8 ? null : +gap.toFixed(2), dynQ: q, s: G.targets.s, moves: g.tierMoves, frames: G.frame, errors: G.errors.slice() }; g.inject(null); return out;
    });
    res(r.mode === 'gov' && r.changes <= 6 && r.cross <= 2 && r.late <= 2 && (r.gap === null || r.gap >= 5) && r.dynQ && r.moves === 0 && !r.errors.length, 'live held scale (swinging 75 %): ' + JSON.stringify(r));
    res(!logs.length, 'live held console clean ' + JSON.stringify(logs)); await p.close();
  }
  { // 3c. GPU timer reading far too high while the governor steers (?gpugov=1, real timer path): the 1 s sanity check still runs → G.tsOff within ~6 s → FPS method, G.dyn back on the 0.1 grid ≤ 1, no tier move
    const { p, logs } = await page('q=4&gpugov=1');
    const r = await p.evaluate(async () => {
      const g = G.gpuGov; if (!G.tsOn) return { skip: 'no GPU timer (' + (G.tsWhy || 'off') + ')' };
      const t0 = performance.now(), tier = G.Q.tier, seen = new Set(); let k = 3, on = 1, tOff = null; const rn = () => (k = k * 16807 % 2147483647) / 2147483647;
      const feed = () => { if (!on) return; if (G.tsOn) G.tsFeed(400 + rn() * 50); else { on = 0; tOff = (performance.now() - t0) / 1000; } requestAnimationFrame(feed); }; requestAnimationFrame(feed);
      while (on && performance.now() - t0 < 15000) { await new Promise(r => setTimeout(r, 50)); seen.add(g.mode); }
      on = 0; await new Promise(r => setTimeout(r, 300));
      return { tOff: tOff && +tOff.toFixed(2), why: G.tsWhy, modes: [...seen], mode: g.mode, dyn: G.dyn, dynQ: G.dynQ, grid: Math.abs(G.dyn * 10 - Math.round(G.dyn * 10)) < 1e-9 && G.dyn <= 1, tier: G.Q.tier, tier0: tier, moves: g.tierMoves, errors: G.errors.slice() };
    });
    res(r.skip || (r.tOff !== null && r.tOff <= 12 && r.modes.includes('gov') && r.mode === 'fps' && r.grid && r.dyn === r.dynQ && r.tier === r.tier0 && r.moves === 0 && !r.errors.length), 'bad timer under the governor → G.tsOff → FPS method ' + JSON.stringify(r));
    res(!logs.length, 'bad timer console clean ' + JSON.stringify(logs)); await p.close();
  }
  { // 4. ?gpugov=0: the injected source is ignored, FPS fallback (mod_gpu dyn-res: 0.1 steps)
    const { p, logs } = await page('q=1&gpugov=0');
    const r = await p.evaluate(async () => { G.gpuGov.inject(() => 1000); await new Promise(r => setTimeout(r, 1500)); const o = { mode: G.gpuGov.mode, on: G.gpuGov.on, dyn: G.dyn, quant: Math.abs(G.dyn * 10 - Math.round(G.dyn * 10)) < 1e-9, errors: G.errors.slice() }; G.gpuGov.inject(null); return o; });
    res(r.mode === 'fps' && !r.on && r.quant && !r.errors.length, '?gpugov=0 → FPS fallback ' + JSON.stringify(r));
    res(!logs.length, '?gpugov=0 console clean ' + JSON.stringify(logs)); await p.close();
  }
  { // 5. webdriver without injection / ?gpugov=1: governor not used (test suites keep the FPS fallback)
    const { p } = await page('q=1');
    const r = await p.evaluate(async () => { await new Promise(r => setTimeout(r, 800)); return { mode: G.gpuGov.mode, on: G.gpuGov.on }; });
    res(r.mode === 'fps' && !r.on, 'webdriver default: governor off (FPS fallback) ' + JSON.stringify(r)); await p.close();
  }
  await b.close();
  console.log(fails ? `=== ${fails} FAIL ===` : '=== ALL PASS ===');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + (e.stack || e)); process.exit(1); });
