'use strict'; // verify_pool: G.pool (mod_pool.js). Usage: node source/verify_pool.js [node] [size] [equiv] [single] [time] (default all; browser sections run under `h`). Env POOL_THREE=<three3 IIFE> when source/vendor/three3.js is missing.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), os = require('os'), D = __dirname, R = path.join(D, '..');
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), on = s => !args.length || args.includes(s);
let fails = 0; const pass = m => console.log('PASS ' + m), fail = m => { fails++; console.log('FAIL ' + m); }, info = m => console.log('  ' + m);
const check = (ok, m, why) => ok ? pass(m) : fail(m + (why ? ' — ' + why : ''));
const POOL = fs.readFileSync(path.join(D, 'mod_pool.js'), 'utf8');
const THREE_SRC = fs.existsSync(path.join(D, 'vendor', 'three3.js')) ? path.join(D, 'vendor', 'three3.js') : process.env.POOL_THREE && fs.existsSync(process.env.POOL_THREE) ? process.env.POOL_THREE : null;
const HC = { 1: 1, 2: 1, 4: 3, 8: 6, 16: 12 }; // hardwareConcurrency -> floor(hc*0.75), min 1
const eq = (a, b, p = '') => { // deep equality incl. typed arrays; returns '' or the first differing path
  if (a === b) return '';
  if (ArrayBuffer.isView(a) || ArrayBuffer.isView(b)) {
    if (!ArrayBuffer.isView(a) || !ArrayBuffer.isView(b) || a.constructor.name !== b.constructor.name || a.length !== b.length) return p + ' (typed array shape)';
    for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return p + '[' + i + '] ' + a[i] + ' != ' + b[i];
    return '';
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b); if (ka.length !== kb.length) return p + ' (keys)';
    for (const k of ka) { const r = eq(a[k], b[k], p + '.' + k); if (r) return r; }
    return '';
  }
  return Object.is(a, b) ? '' : p + ' ' + a + ' != ' + b;
};
const seam = (d, n, ch, st) => { // tiling check: mean |jump| across the wrap seam vs. mean |jump| between neighbours (x axis and y axis)
  const at = (x, y) => d[(y * n + x) * st + ch]; let s = 0, m = 0, sy = 0, my = 0;
  for (let y = 0; y < n; y++) { s += Math.abs(at(n - 1, y) - at(0, y)); for (let x = 0; x < n - 1; x += 7) m += Math.abs(at(x + 1, y) - at(x, y)) / Math.ceil((n - 1) / 7); }
  for (let x = 0; x < n; x++) { sy += Math.abs(at(x, n - 1) - at(x, 0)); for (let y = 0; y < n - 1; y += 7) my += Math.abs(at(x, y + 1) - at(x, y)) / Math.ceil((n - 1) / 7); }
  return Math.max(s / Math.max(m, 1e-9), sy / Math.max(my, 1e-9));
};

function nodeEnv(search, hc, webdriver, wk = '') { // mod_pool.js in a vm context with an emulated Blob Worker (each worker = a fresh vm realm, messages via structuredClone). wk: 'throw' (constructor throws) | 'silent' (script never runs) | 'crash' (worker #0 dies on its first job)
  const blobs = new Map(); let nb = 0, rnd = 0, made = 0; const st = { tracked: 0, workers: 0 };
  class Blob { constructor(parts) { this.src = parts.join(''); } }
  const URL_ = { createObjectURL: b => { const u = 'blob:fake/' + (++nb); blobs.set(u, b.src); return u; }, revokeObjectURL: u => blobs.delete(u) };
  class Worker {
    constructor(u) {
      if (!blobs.has(u)) throw new Error('no blob ' + u);
      if (wk === 'throw') { const e = new Error('blocked by CSP'); e.name = 'SecurityError'; throw e; }
      st.workers++; this.dead = false; this.onmessage = null; this.onerror = null; this.no = made++;
      const self = { onmessage: null, postMessage: (m, tr) => { const d = structuredClone(m, { transfer: tr || [] }); setImmediate(() => { if (!this.dead && this.onmessage) this.onmessage({ data: d }); }); } };
      this.self = self; if (wk !== 'silent') vm.runInContext(blobs.get(u), vm.createContext({ self, performance }));
    }
    postMessage(m, tr) {
      const d = structuredClone(m, { transfer: tr || [] });
      if (wk === 'crash' && this.no === 0 && d.t === 'run') return setImmediate(() => { if (!this.dead && this.onerror) this.onerror({ message: 'emulated worker crash', preventDefault() { } }); });
      setImmediate(() => { if (!this.dead && this.self.onmessage) this.self.onmessage({ data: d }); });
    }
    terminate() { this.dead = true; }
  }
  const G = { mods: {}, order: [], errors: [], params: new URLSearchParams(search), Q: { tier: 1 }, err(m) { this.errors.push(String(m)); },
    register(n, m) { this.mods[n] = m; this.order.push(m); return m; }, track(p) { st.tracked++; Promise.resolve(p).then(() => { }, e => this.err('[pending] ' + (e && e.message || e))); return p; } }; // track = core3 semantics (rejections reported)
  const ctx = vm.createContext({ G, navigator: { hardwareConcurrency: hc, webdriver }, location: { search }, performance, URLSearchParams, Worker, Blob, URL: URL_, DOMException, setTimeout, clearTimeout, console });
  vm.runInContext('Math.random = function () { __rnd(); return .5; };', Object.assign(ctx, { __rnd: () => rnd++ }));
  vm.runInContext(POOL, ctx, { filename: 'mod_pool.js' });
  return { G, P: G.pool, st, rnd: () => rnd };
}

const SIM = { // the documented frame() + transfer pattern (P03.md): read the newest result through slot(), then hand its buffers back to the job
  def: "G.pool.def('__sim', a => { const s = a.state; for (let i = 0; i < s.length; i++) s[i] += 1; return { result: { state: s }, transfer: [s.buffer] }; }, () => [{ state: new Float32Array(64) }])",
  run: async function (P, frames) {
    const N = 64, init = new Float32Array(N), reads = [], tick = f => f % 3 ? Promise.resolve() : new Promise(r => setTimeout(r, 4)); let seen = 0, sends = 0, drops = 0, bad = '';
    for (let f = 0; f < frames; f++) {
      const s = P.slot('__sim');
      if (s.last && s.n !== seen) { seen = s.n; const st = s.last.state; if (st.length !== N || st[N - 1] !== st[0]) bad = bad || 'frame ' + f + ': result state length ' + st.length; reads.push(st[0]); }
      if (!s.busy) { const st = s.last ? s.last.state : init; P.frame('__sim', { state: st }, [st.buffer]); sends++; if (!s.sent) bad = bad || 'frame ' + f + ': idle slot did not send'; }
      else { const b = new Float32Array(4); P.frame('__sim', { state: b }, [b.buffer]); drops++; if (s.sent || b.byteLength !== 16) bad = bad || 'frame ' + f + ': busy slot took the call'; }
      await tick(f);
    }
    return { reads: reads.length, last: reads[reads.length - 1], sends, drops, mono: reads.every((v, i) => v === i + 1), bad, initGone: init.byteLength === 0, mode: P.mode };
  }.toString(),
};

async function sectionNode() {
  console.log('[node] mod_pool.js in vm + emulated Blob workers');
  check(!/Math\.random\s*\(/.test(POOL), 'node: mod_pool.js never calls Math.random');
  check(!/^\s*\/\//m.test(POOL) && !/\/\*/.test(POOL), 'node: comments only at line ends');
  const sz = Object.entries(HC).map(([h, e]) => [h, nodeEnv('?pool=auto', +h, false).P.size, e]);
  check(sz.every(([, s, e]) => s === e), 'node: ?pool=auto size for hc 1/2/4/8/16 = ' + sz.map(x => x[1]).join('/'), JSON.stringify(sz));
  const dw = nodeEnv('', 16, true).P, d0 = nodeEnv('?pool=0', 8, false).P, d5 = nodeEnv('?pool=5', 8, true).P, dn = nodeEnv('', 8, false).P;
  check(dw.size === 1 && d0.size === 0 && d0.mode === 'inline' && d5.size === 5 && dn.size === 6, 'node: webdriver default 1, ?pool=0 inline, ?pool=5 -> 5, no webdriver -> formula');
  const E = nodeEnv('?pool=3', 8, false), P = E.P, jobs = P.list();
  check(jobs.some(j => j.name === 'noise3') && jobs.some(j => j.name === 'tex.gen'), 'node: jobs registered: ' + jobs.map(j => j.name).join(', '));
  for (const j of jobs) {
    const cs = P._cases(j.name); let bad = '';
    for (const c of cs) { const a = P._inline(j.name, structuredClone(c)), b = await P._probe(j.name, c).catch(e => 'ERR ' + e.name + ': ' + e.message); bad = bad || eq(a, b); } // inline gets its own copy: jobs may change their args in place
    check(cs.length && !bad, 'node: fresh worker == inline for ' + j.name + ' (' + cs.length + ' cases)', bad || 'no sample');
  }
  const OUTER = 1; P.def('__bad', (a, L) => a.x + OUTER); // closure reference: fine inline, fails in a worker
  const pr = await P._probe('__bad', { x: 1 }).then(() => 'resolved', e => e.name);
  check(pr === 'ReferenceError' && P._inline('__bad', { x: 1 }) === 2, 'node: closure reference is caught by the fresh-worker probe', pr);
  const tr0 = E.st.tracked, v = await P.volData(32), one = P._inline('noise3', { n: 32, z0: 0, z1: 32, seed: 3 }).data;
  check(!eq(v, one) && E.st.workers >= 2, 'node: volData(32) over ' + E.st.workers + ' workers == single-slab inline (deterministic merge)', eq(v, one));
  let zs = 0, zn = 0, mean = 0; for (let i = 0; i < 1024; i++) { zs += Math.abs(v[31 * 1024 + i] - v[i]); zn += Math.abs(v[1024 + i] - v[i]); }
  const sv = Math.max(seam(v, 32, 0, 1), zs / Math.max(zn, 1)); for (const x of v) mean += x / v.length;
  check(sv < 2.5 && mean > 60 && mean < 200, 'node: noise3 tiles (seam ratio ' + sv.toFixed(2) + ') mean ' + mean.toFixed(1));
  for (const k of P.kinds) {
    const t = await P.texData(k, 128), s1 = P._inline('tex.gen', { kind: k, size: 128, y0: 0, y1: 128, seed: { noise: 11, weave: 23, crack: 37, chain: 41, puddle: 53, normal: 67 }[k] }).data;
    let a = 0, nz = 0; for (let i = 0; i < t.length; i += 4) { a += t[i + 3] / 255; nz += (t[i + 2] / 127.5 - 1); } a /= t.length / 4; nz /= t.length / 4;
    const sr = seam(t, 128, k === 'noise' ? 0 : 3, 4), sn = k === 'noise' ? 0 : seam(t, 128, 0, 4);
    check(!eq(t, s1) && sr < 2.5 && sn < 2.5, 'node: tex.gen ' + k + ' 128 merged == inline, tiles (seam ' + sr.toFixed(2) + '/' + sn.toFixed(2) + ') A ' + a.toFixed(2) + (k === 'noise' ? '' : ' normal z ' + nz.toFixed(2)), eq(t, s1));
  }
  E.G.os = 'android'; const tPhone = P.texSize({ tier: 7, texMax: 2048 }); E.G.os = 'desktop';
  E.G.Q.tier = 1; check(P.volSize() === 64 && P.volSize({ tier: 7 }) === 128 && dw.volSize({ tier: 1 }) === 32 && dw.volSize({ tier: 2 }) === 64 && P.texSize({ tier: 1, texMax: 512 }) === 512 && P.texSize({ tier: 2, texMax: 1024 }) === 1024 && P.texSize({ tier: 7, texMax: 2048 }) === 1024 && tPhone === 512, 'node: volSize 32 (webdriver t1) / 64 (t<=6) / 128 (t>=7), texSize 512 (t1, phones) / 1024 (desktop t2+)');
  const f0 = P.frame('noise3', { n: 8, z0: 0, z1: 1, seed: 1 }); await new Promise(r => setTimeout(r, 30)); const f1 = P.frame('noise3', { n: 8, z0: 0, z1: 1, seed: 1 });
  const Es = nodeEnv('?step&pool=2', 8, false), fs1 = Es.P.frame('noise3', { n: 8, z0: 0, z1: 1, seed: 1 });
  check(f0 === undefined && f1 && f1.data.length === 64 && fs1 && !eq(fs1, f1), 'node: frame() = last completed result (undefined first), inline + sync under ?step');
  const ka = { n: 8, z0: 0, z1: 1, seed: 1 }, kb = { n: 8, z0: 2, z1: 4, seed: 2 }; P.frame('noise3', ka, undefined, 'a'); P.frame('noise3', kb, undefined, 'b'); await new Promise(r => setTimeout(r, 30));
  const ra = P.frame('noise3', ka, undefined, 'a'), rb = P.frame('noise3', kb, undefined, 'b');
  check(ra && rb && ra.z0 === 0 && rb.z0 === 2 && rb.data.length === 128 && !eq(ra, P._inline('noise3', ka)) && !eq(rb, P._inline('noise3', kb)), 'node: frame(name, args, transfer, key) keeps one slot per key');
  const simRun = (0, eval)('(' + SIM.run + ')'), Ew = nodeEnv('?pool=2', 8, false), Ep = nodeEnv('?step&pool=2', 8, false);
  for (const X of [Ew, Ep]) vm.runInContext(SIM.def, vm.createContext({ G: X.G }));
  const pw = await simRun(Ew.P, 60), ps = await simRun(Ep.P, 20);
  check(pw.mode === 'workers' && pw.initGone && pw.mono && !pw.bad && pw.reads >= 8 && pw.drops > 0 && ps.mono && !ps.bad && ps.reads === 19 && !ps.initGone && !Ew.G.errors.length, 'node: frame() + transfer ping-pong (P03.md pattern): every result read is intact, sim steps 1..' + pw.last + ' in order, busy slot drops the call and leaves its buffer attached (' + pw.sends + ' sent / ' + pw.drops + ' dropped; ?step: ' + ps.reads + ' steps inline)', JSON.stringify([pw, ps, Ew.G.errors]));
  const Er = nodeEnv('?pool=2', 8, false), Pr = Er.P; Pr.def('__id', a => a.i);
  Pr.frame('__id', { i: 1 }); Pr.terminate(); Pr.frame('__id', { i: 2 }); for (let i = 0; i < 4; i++) await Promise.resolve();
  Pr.frame('__id', { i: 3 }); const rs = [Pr.slot('__id').sent, Pr.stats.inflight + Pr.stats.queue]; await new Promise(r => setTimeout(r, 30)); rs.push(Pr.slot('__id').last, Pr.slot('__id').n, Er.G.errors.length);
  check(rs.join() === 'false,1,2,1,0', 'node: terminate() makes in-flight frame() jobs stale (the aborted job cannot free the slot: 1 job per slot, the newer result lands)', JSON.stringify(rs));
  check(E.st.tracked > tr0, 'node: run/map/vol promises pass through G.track (' + (E.st.tracked - tr0) + ')');
  check(/^CPU \d+\/\d+ · \d+%$/.test(P.readout()) && typeof P.stats.busy === 'number' && P.stats.jobs > 0, 'node: readout "' + P.readout() + '" stats ' + JSON.stringify(P.stats));
  const big = P.run('noise3', { n: 64, z0: 0, z1: 64, seed: 5 }); P.terminate(); const ab = await big.then(() => 'resolved', e => e.name), again = await P.run('noise3', { n: 8, z0: 0, z1: 2, seed: 1 }).then(r => r.data.length, e => e.message);
  check(ab === 'AbortError' && again === 128, 'node: terminate() aborts in-flight jobs (AbortError), next run respawns', ab + ' / ' + again);
  const I = nodeEnv('?pool=0', 8, false), iv = await I.P.volData(32);
  check(!eq(iv, v) && I.st.workers === 0, 'node: ?pool=0 inline result == worker result, no workers');
  const Bt = nodeEnv('?pool=3', 8, false, 'throw'), m0 = Bt.P.mode, bt = await Bt.P.volData(32);
  check(m0 === 'workers' && Bt.P.mode === 'inline' && !eq(bt, v) && Bt.G.errors.length === 0, 'node: new Worker(blob) throws -> inline mode, same result, no G.err', JSON.stringify([m0, Bt.P.mode, Bt.G.errors]));
  const Bs = nodeEnv('?pool=2', 8, false, 'silent'); Bs.P.upMs = 40; const t0 = Date.now(), bs = await Bs.P.volData(32), dts = Date.now() - t0;
  check(Bs.P.mode === 'inline' && !eq(bs, v) && dts < 3000 && Bs.G.errors.length === 0, 'node: workers that never answer -> watchdog (upMs + 250 ms) -> inline, same result (' + dts + ' ms)', JSON.stringify([Bs.P.mode, dts, Bs.G.errors]));
  const Bc = nodeEnv('?pool=3', 8, false, 'crash'), bc = await Bc.P.volData(32), sc = Bc.P.stats;
  check(Bc.P.mode === 'workers' && sc.workers === 2 && !eq(bc, v) && Bc.G.errors.length === 0, 'node: one worker crashes mid-job -> its slab is retried on the 2 survivors (no respawn, still workers), same result', JSON.stringify([Bc.P.mode, sc.workers, Bc.G.errors]));
  const tc = []; for (const X of [Bc, Bt, Bs]) { const w0 = X.st.workers; X.P.terminate(); const m1 = X.P.mode, n = await X.P.run('noise3', { n: 8, z0: 0, z1: 2, seed: 1 }).then(r => r.data.length, e => e.message); tc.push([m1, X.P.mode, X.P.stats.workers, X.st.workers - w0, n, X.G.errors.length]); }
  check(JSON.stringify(tc) === JSON.stringify([['workers', 'workers', 1, 1, 128, 0], ['inline', 'inline', 0, 0, 128, 0], ['inline', 'inline', 0, 0, 128, 0]]), 'node: terminate() after a crashed worker -> workers again (lazy respawn); after blocked / silent blob workers -> stays inline (no new Worker, no watchdog wait)', JSON.stringify(tc));
  const Bf = nodeEnv('?pool=2', 8, false); Bf.P.def('__throw', a => { if (a.x) throw new RangeError('x'); return 1; }); Bf.P.frame('__throw', { x: 1 }); await new Promise(r => setTimeout(r, 30)); Bf.P.frame('__throw', { x: 1 }); await new Promise(r => setTimeout(r, 30)); Bf.P.frame('__throw', { x: 1 }); await new Promise(r => setTimeout(r, 30));
  check(Bf.G.errors.length === 1 && /^\[pool\] __throw: x$/.test(Bf.G.errors[0]), 'node: a failing frame() job is reported once through G.err', JSON.stringify(Bf.G.errors));
  check(E.rnd() === 0 && I.rnd() === 0 && E.G.errors.length === 0, 'node: no Math.random calls, no G.err (terminate() aborts are not reported through G.track)', JSON.stringify(E.G.errors));
}

const page3 = (q, three) => '<!doctype html><meta charset=utf-8><body><script>window.G={mods:{},order:[],errors:[],params:new URLSearchParams(location.search),Q:{tier:+(new URLSearchParams(location.search).get("t")||1)},tracked:0,err(m){this.errors.push(String(m))},register(n,m){this.mods[n]=m;this.order.push(m);return m},track(p){this.tracked++;Promise.resolve(p).then(()=>{},e=>this.err("[pending] "+(e&&e.message||e)));return p}};</script>'
  + (three ? '<script src="/__three3.js"></script>' : '') + '<script src="/source/mod_pool.js"></script><script>G.mods.pool.init();G.ready=true;</script>';
const IN_PAGE = { // page-side helpers (stringified into page.evaluate)
  eq: eq.toString(),
  jobs: async function () {
    const out = [];
    for (const j of G.pool.list()) {
      const cs = G.pool._cases(j.name); let bad = cs.length ? '' : 'no sample';
      for (const c of cs) { const a = G.pool._inline(j.name, structuredClone(c)), b = await G.pool._probe(j.name, c).catch(e => 'ERR ' + e.name + ': ' + e.message); bad = bad || eq(a, b); }
      out.push([j.name, cs.length, bad]);
    }
    return out;
  }.toString(),
};
const evalIn = (p, body) => p.evaluate('(async()=>{const eq=' + IN_PAGE.eq + ';const jobs=' + IN_PAGE.jobs + ';' + body + '})()');

async function browser() {
  const { chromium } = require('playwright'), PORT = await require('./srv.js')();
  const FL = fs.existsSync(path.join(D, 'flags3.js')) ? require('./flags3').FLAGS : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=vulkan', '--autoplay-policy=no-user-gesture-required']; // P05 flags3 when merged (the real TKW build in [single] boots core3)
  const b = await chromium.launch({ args: FL });
  const logs = [];
  const open = async (q, opt = {}) => {
    const c = await b.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
    if (opt.hc) await c.addInitScript(n => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => n, configurable: true }), opt.hc);
    await c.addInitScript(() => { const r = Math.random; window.__rnd = 0; Math.random = function () { window.__rnd++; return r(); }; });
    await c.route('**/__pool.html*', r => r.fulfill({ contentType: 'text/html', body: page3(q, !!THREE_SRC), headers: opt.csp ? { 'content-security-policy': opt.csp } : {} }));
    if (THREE_SRC) await c.route('**/__three3.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(THREE_SRC) }));
    if (opt.file) await c.route('**/__single.html*', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(opt.file) }));
    const p = await c.newPage();
    p.on('console', m => { if ((m.type() === 'warning' || m.type() === 'error') && !(opt.expect && opt.expect.test(m.text()))) logs.push('[' + m.type() + '] ' + q + ': ' + m.text()); });
    p.on('pageerror', e => logs.push('[pageerror] ' + q + ': ' + e.message));
    await p.goto(opt.url || 'http://127.0.0.1:' + PORT + '/source/__pool.html' + q);
    await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: opt.timeout || 60000 });
    return { p, c };
  };
  try {
    if (on('size')) {
      console.log('[size] navigator.hardwareConcurrency stubs');
      const got = [];
      for (const h of Object.keys(HC)) { const { p, c } = await open('?pool=auto', { hc: +h }); got.push(await p.evaluate(() => G.pool.size)); await c.close(); }
      check(got.join('/') === Object.values(HC).join('/'), 'size: ?pool=auto with hc 1/2/4/8/16 -> ' + got.join('/'));
      let { p, c } = await open('', { hc: 8 });
      const d = await p.evaluate(async () => [navigator.webdriver, G.pool.size, G.pool.mode, (await G.pool.run('noise3', { n: 8, z0: 0, z1: 2, seed: 1 })).data.length, G.pool.stats.workers]); await c.close();
      check(d[0] === true && d[1] === 1 && d[2] === 'workers' && d[3] === 128 && d[4] === 1, 'size: webdriver without ?pool -> 1 Blob worker', JSON.stringify(d));
      ({ p, c } = await open('?pool=0'));
      const z = await p.evaluate(async () => [G.pool.size, G.pool.mode, (await G.pool.run('noise3', { n: 8, z0: 0, z1: 2, seed: 1 })).data.length, G.pool.stats.workers]); await c.close();
      check(z.join() === '0,inline,128,0', 'size: ?pool=0 -> inline mode, no workers', z.join());
      ({ p, c } = await open('?pool=2', { csp: "worker-src 'none'", expect: /Content Security Policy|worker-src/i }));
      const k = await evalIn(p, `const a = await G.pool.run('noise3', { n: 8, z0: 0, z1: 2, seed: 1 }); return [G.pool.mode, eq(a, G.pool._inline('noise3', { n: 8, z0: 0, z1: 2, seed: 1 })), G.pool.stats.workers, G.errors];`); await c.close();
      check(k[0] === 'inline' && k[1] === '' && k[2] === 0 && !k[3].length, 'size: blob workers blocked (CSP worker-src none) -> inline fallback, same result, no G.err', JSON.stringify(k));
    }
    if (on('equiv')) {
      console.log('[equiv] every registered job: fresh Blob worker vs inline (main thread)');
      let { p, c } = await open('?pool=3');
      for (const [n, k, bad] of await evalIn(p, 'return jobs()')) check(!bad, 'equiv: fresh worker == inline for ' + n + ' (' + k + ' cases)', bad);
      const r = await evalIn(p, `
        const OUTER_NAME = 1; G.pool.def('__bad', (a, L) => a.x + OUTER_NAME);
        const pr = await G.pool._probe('__bad', { x: 1 }).then(() => 'resolved', e => e.name);
        const r0 = window.__rnd, t0 = G.tracked;
        const v = await G.pool.volData(32), one = G.pool._inline('noise3', { n: 32, z0: 0, z1: 32, seed: 3 }).data;
        const tx = {}; for (const k of G.pool.kinds) tx[k] = eq(await G.pool.texData(k, 128), G.pool._inline('tex.gen', { kind: k, size: 128, y0: 0, y1: 128, seed: { noise: 11, weave: 23, crack: 37, chain: 41, puddle: 53, normal: 67 }[k] }).data);
        const f0 = G.pool.frame('noise3', { n: 8, z0: 0, z1: 1, seed: 1 }); await new Promise(r => setTimeout(r, 300)); const f1 = G.pool.frame('noise3', { n: 8, z0: 0, z1: 1, seed: 1 });
        let three = 'no THREE3';
        if (typeof THREE3 !== 'undefined') { const a = await G.pool.vol(32), t = await G.pool.tex('weave', 128); three = [a.isData3DTexture, a.image.width, a.image.depth, a.format === THREE3.RedFormat, a.wrapR === THREE3.RepeatWrapping, t.isDataTexture, t.image.width, t.wrapS === THREE3.RepeatWrapping, t.colorSpace === THREE3.NoColorSpace, (await G.pool.vol(32)) === a].join(); }
        ${SIM.def}; const sim = await (${SIM.run})(G.pool, 90);
        const big = G.pool.run('noise3', { n: 64, z0: 0, z1: 64, seed: 5 }); G.pool.terminate(); const ab = await big.then(() => 'resolved', e => e.name);
        const again = await G.pool.run('noise3', { n: 8, z0: 0, z1: 2, seed: 1 }).then(r => r.data.length, e => e.message);
        return { pr, merge: eq(v, one), tx, frame: [f0 === undefined, !!f1 && f1.data.length], sim, three, rnd: window.__rnd - r0, tracked: G.tracked - t0, readout: G.pool.readout(), stats: G.pool.stats, ab, again, mode: G.pool.mode, errors: G.errors };`);
      check(r.pr === 'ReferenceError', 'equiv: closure reference caught by the fresh-worker probe', r.pr);
      check(!r.merge && Object.values(r.tx).every(x => !x), 'equiv: map over workers == single-slab inline (noise3 32^3 + 6 tex.gen kinds)', r.merge + JSON.stringify(r.tx));
      check(r.frame[0] && r.frame[1] === 64, 'equiv: frame() returns the last completed worker result', JSON.stringify(r.frame));
      const sm = r.sim; check(sm.mode === 'workers' && sm.initGone && sm.mono && !sm.bad && sm.reads >= 8 && sm.drops > 0, 'equiv: frame() + transfer ping-pong in Blob workers: results intact, sim steps 1..' + sm.last + ' in order (' + sm.sends + ' sent / ' + sm.drops + ' dropped while busy)', JSON.stringify(sm));
      check(r.three === 'no THREE3' || r.three === 'true,32,32,true,true,true,128,true,true,true', 'equiv: vol()/tex() -> Data3DTexture r8 repeat / DataTexture RGBA repeat NoColorSpace, cached', r.three);
      if (r.three === 'no THREE3') info('THREE3 not available (no source/vendor/three3.js, no POOL_THREE): texture objects not checked');
      check(r.rnd === 0 && r.tracked > 0 && r.errors.length === 0, 'equiv: no main-thread Math.random during pool work, G.track used (' + r.tracked + '), G.errors empty', JSON.stringify([r.rnd, r.errors]));
      check(/^CPU \d+\/\d+ · \d+%$/.test(r.readout) && r.ab === 'AbortError' && r.again === 128 && r.mode === 'workers', 'equiv: readout "' + r.readout + '", terminate -> AbortError, respawn', JSON.stringify([r.ab, r.again, r.mode]));
      info('stats ' + JSON.stringify(r.stats)); await c.close();
      ({ p, c } = await open('?step&pool=2'));
      const s = await p.evaluate(() => { const f = G.pool.frame('noise3', { n: 8, z0: 0, z1: 1, seed: 1 }); return [!!f && f.data.length, G.pool.mode]; }); await c.close();
      check(s[0] === 64 && s[1] === 'workers', 'equiv: ?step frame() runs inline + sync (run/map stay on workers)', JSON.stringify(s));
    }
    if (on('single')) {
      const real = fs.existsSync(path.join(D, 'core3.js')) && /'pool'/.test(fs.readFileSync(path.join(D, 'build.js'), 'utf8'));
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p03-')), out = path.join(tmp, 'p03.html');
      if (real) {
        console.log('[single] real TKW single-file build (node source/build.js ' + out + ' --tkw)');
        require('child_process').execFileSync(process.execPath, [path.join(D, 'build.js'), out, '--tkw'], { stdio: 'pipe' });
        const { p, c } = await open('[tkw build]', { file: out, url: 'http://127.0.0.1:' + PORT + '/third/__single.html?step&q=LOW&pool=2', timeout: 240000 });
        const r = await evalIn(p, 'if (G.dead) return { dead: true }; const boot = G.pool.stats.jobs, vt = await G.pool.vol(), v = await G.pool.run("noise3", { n: 8, z0: 0, z1: 2, seed: 1 }); return { dead: false, boot, vol: [vt.isData3DTexture, vt.image.width], mode: G.pool.mode, size: G.pool.size, workers: G.pool.stats.workers, n: v.data.length, jobs: await jobs(), list: G.pool.list().map(j => j.name), readout: G.pool.readout(), diag: /pool \\d+\\/\\w+/.exec(G.diag())[0], errors: G.errors };');
        check(!r.dead && r.mode === 'workers' && r.size === 2 && r.workers >= 1 && r.n === 128 && r.boot > 0 && r.vol.join() === 'true,32' && !r.errors.length, 'single: Blob workers run inside the built TKW single file (boot noise3 32^3 done before G.ready: ' + r.boot + ' slab jobs, ' + r.diag + ', ' + r.readout + ')', JSON.stringify(r).slice(0, 400));
        for (const [n, k, bad] of r.jobs || []) check(!bad, 'single: fresh worker == inline for ' + n + ' (' + k + ' cases, minified)', bad);
        info('registered jobs: ' + (r.list || []).join(', ')); await c.close();
        for (const gl of ['', '&gl=1']) { // the pool textures upload and sample on both backends (TSL texture3D + texture, full-screen quad, one stepped frame)
          const { p: q, c: k } = await open('[tkw build' + gl + ']', { file: out, url: 'http://127.0.0.1:' + PORT + '/third/__single.html?step&q=LOW&pool=2' + gl, timeout: 240000, expect: gl ? /GPU stall due to ReadPixels/ : null });
          const u = await q.evaluate(async () => {
            const T = THREE3, S = T.TSL, v = await G.pool.vol(32), t = await G.pool.tex('crack', 512), m = new T.MeshBasicNodeMaterial();
            m.colorNode = S.vec3(S.texture3D(v, S.vec3(S.uv(), .5)).r, S.texture(t, S.uv().mul(2)).a, S.texture(t, S.uv()).b); m.vertexNode = S.vec4(S.positionGeometry.xy, 0, 1); m.depthTest = m.depthWrite = false;
            const o = new T.Mesh(new T.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = 1e6; G.scene.add(o);
            const e = await G.test.run(1), d = document.getElementById('snap').getContext('2d').getImageData(0, 0, 160, 90).data; let a = 0, a2 = 0; const n = d.length / 4;
            for (let i = 0; i < d.length; i += 4) { const x = (d[i] + d[i + 1] + d[i + 2]) / 3; a += x; a2 += x * x; }
            return { backend: G.gpuInfo.backend, errors: e.slice(), warn3: G.warn3.filter(w => !G.warn3Allow.some(x => w.includes(x))), mean: a / n, sd: Math.sqrt(Math.max(0, a2 / n - (a / n) ** 2)) };
          });
          await k.close();
          check(u.backend === (gl ? 'webgl2' : 'webgpu') && !u.errors.length && !u.warn3.length && u.sd > 8, 'single: pool vol(32) Data3DTexture + tex(crack, 512) DataTexture sample in a TSL material on ' + u.backend + ' (#snap mean ' + u.mean.toFixed(1) + ' sd ' + u.sd.toFixed(1) + ')', JSON.stringify(u));
        }
        const outS = path.join(tmp, 'p03s.html'); // SKW story modules (ALL3) define their own jobs (geo.scatter, ...): same minified fresh-worker == inline check
        console.log('[single] real SKW story single-file build (node source/build.js ' + outS + ' --story)');
        require('child_process').execFileSync(process.execPath, [path.join(D, 'build.js'), outS, '--story'], { stdio: 'pipe' });
        const { p: sp, c: sc } = await open('[story build]', { file: outS, url: 'http://127.0.0.1:' + PORT + '/__single.html?step&q=LOW&pool=2', timeout: 240000 }); // repo root = desktop layout: src="clkky-opening.js" sits next to the page
        const s = await evalIn(sp, 'if (G.dead) return { dead: true, errors: G.errors }; return { dead: false, mode: G.pool.mode, list: G.pool.list().map(j => j.name), jobs: await jobs(), errors: G.errors };');
        await sc.close();
        check(!s.dead && s.mode === 'workers' && !s.errors.length && (s.jobs || []).length >= 2, 'single: the built SKW story single file boots with the pool, G.errors empty (jobs: ' + (s.list || []).join(', ') + ')', JSON.stringify(s).slice(0, 400));
        for (const [n, k, bad] of s.jobs || []) check(!bad, 'single: fresh worker == inline for ' + n + ' (' + k + ' cases, minified story build)', bad);
      } else {
        console.log('[single] emulated single file (P01 build + core3 not merged yet): build.js shrinkWgsl + esbuild minify (es2022) + gzip/base64 self-extract, loaded from file://');
        const bs = fs.readFileSync(path.join(D, 'build.js'), 'utf8'), i0 = bs.indexOf('const minWgsl'), i1 = bs.indexOf('return [o, cnt];', i0);
        const shrink = i0 >= 0 && i1 > 0 ? new Function(bs.slice(i0, bs.indexOf('}', i1) + 1) + '\nreturn shrinkWgsl;')() : s => [s, 0];
        const shim = "window.G={mods:{},order:[],errors:[],params:new URLSearchParams(location.search),Q:{tier:1},err(m){this.errors.push(String(m))},register(n,m){this.mods[n]=m;this.order.push(m);return m},track(p){return p}};";
        const [w, cnt] = shrink(shim + '\n' + POOL.replace(/^'use strict';/, '') + '\nG.mods.pool.init();G.ready=true;');
        const esb = require('esbuild'), js = esb.transformSync("(()=>{'use strict';" + w + '\n})();', { minify: true, target: 'es2022', legalComments: 'none' }).code.trim();
        const z = zlib.gzipSync(Buffer.from(js), { level: 9 }).toString('base64');
        fs.writeFileSync(out, '<!doctype html><meta charset=utf-8><body><script>(async()=>{(0,eval)(await new Response(new Blob([Uint8Array.from(atob("' + z + '"),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text())})()</script>');
        info('shrinkWgsl ' + (i0 >= 0 ? 'from build.js (' + cnt + ' WGSL templates touched)' : 'NOT FOUND'));
        check(cnt === 0 && js.length < POOL.length, 'single: build.js shrinkWgsl leaves mod_pool.js alone, esbuild minified ' + POOL.length + ' -> ' + js.length + ' B');
        for (const u of ['file://' + out + '?pool=2', 'http://127.0.0.1:' + PORT + '/third/__single.html?pool=2']) {
          const { p, c } = await open('[single ' + u.split(':')[0] + ']', { file: out, url: u });
          const r = await evalIn(p, 'const v = await G.pool.run("noise3", { n: 8, z0: 0, z1: 2, seed: 1 }); return { mode: G.pool.mode, workers: G.pool.stats.workers, n: v.data.length, jobs: await jobs(), errors: G.errors };');
          check(r.mode === 'workers' && r.workers >= 1 && r.n === 128 && !r.errors.length, 'single: Blob workers from the self-extracting minified file (' + u.split(':')[0] + ')', JSON.stringify(r).slice(0, 300));
          for (const [n, k, bad] of r.jobs) check(!bad, 'single: fresh worker == inline for ' + n + ' (' + k + ' cases, minified, ' + u.split(':')[0] + ')', bad);
          await c.close();
        }
      }
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    if (on('time')) {
      console.log('[time] noise3 wall time (?pool=auto: ' + os.cpus().length + ' logical cores here, shared with other agents)');
      const { p, c } = await open('?pool=auto');
      const r = await p.evaluate(async () => {
        const t = performance.now(), d = await G.pool.volData(128), t1 = performance.now(), e = await G.pool.volData(64), t2 = performance.now(), x = await G.pool.texData('weave', 1024), t3 = performance.now();
        return { size: G.pool.size, n: d.length, ms128: t1 - t, ms64: t2 - t1, msWeave1k: t3 - t2, n64: e.length, nx: x.length, readout: G.pool.readout() };
      });
      check(r.n === 128 ** 3 && r.n64 === 64 ** 3 && r.nx === 1024 * 1024 * 4, 'time: noise3 128^3 = ' + r.ms128.toFixed(0) + ' ms, 64^3 = ' + r.ms64.toFixed(0) + ' ms, tex.gen weave 1024^2 = ' + r.msWeave1k.toFixed(0) + ' ms on ' + r.size + ' workers (' + r.readout + ')');
      await c.close();
    }
  } finally { await b.close(); }
  check(!logs.length, 'browser: no console warnings / errors', logs.slice(0, 8).join(' | '));
}

(async () => {
  if (on('node')) await sectionNode();
  if (['size', 'equiv', 'single', 'time'].some(on)) await browser();
  console.log(fails ? 'verify_pool: ' + fails + ' FAIL' : 'verify_pool: ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
