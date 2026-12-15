'use strict'; // CPU POOL (G.pool): floor(hardwareConcurrency*0.75) Blob workers + inline fallback; boot jobs noise3 (tiling Worley fBm volume) and tex.gen (tileable detail textures). Pool output is visual only: never simulation, AI, collision or network state.
{
  const LIB = function () { // L: pure helpers copied into every worker (fn.toString). Self-contained: no outer names, no Math.random.
    const V3 = {
      add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
      sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
      dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
      cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      len: a => Math.hypot(a[0], a[1], a[2]),
      norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
      lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
      dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    };
    const M4 = { // same column-major layout and conventions as core M4 (model forward +Z, up +Y, +X left)
      ident: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      mul(a, b) {
        const o = new Float32Array(16);
        for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
        return o;
      },
      lookAt(e, t, up) {
        const z = V3.norm(V3.sub(e, t)), x = V3.norm(V3.cross(up, z)), y = V3.cross(z, x);
        return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V3.dot(x, e), -V3.dot(y, e), -V3.dot(z, e), 1]);
      },
      invert(m) {
        const o = new Float32Array(16), a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7],
          a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15],
          b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11,
          b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30,
          b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32,
          d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
        o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d;
        o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
        o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d;
        o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
        o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d;
        o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
        o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d;
        o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d;
        return o;
      },
      trs(p, yaw = 0, pitch = 0, roll = 0, s = 1) {
        const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
        return new Float32Array([(cr * cy - sr * sp * sy) * s, sr * cp * s, (-cr * sy - sr * sp * cy) * s, 0, (-sr * cy - cr * sp * sy) * s, cr * cp * s, (sr * sy - cr * sp * cy) * s, 0,
          cp * sy * s, sp * s, cp * cy * s, 0, p[0], p[1], p[2], 1]);
      },
      point: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
    };
    const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; // = G.rng
    const hashi = (x, y, z, s) => { // integer lattice hash -> uint32
      let h = (s | 0) ^ 0x9E3779B9;
      h = Math.imul(h ^ (x | 0), 0x85EBCA6B); h ^= h >>> 13;
      h = Math.imul(h ^ (y | 0), 0xC2B2AE35); h ^= h >>> 16;
      h = Math.imul(h ^ (z | 0), 0x27D4EB2D); h ^= h >>> 15;
      h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
      return h >>> 0;
    };
    const hash = (x, y = 0, z = 0, s = 0) => hashi(x, y, z, s) / 4294967296; // [0,1)
    const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
    const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10), wrap = (v, p) => p > 0 ? (v % p + p) % p : v;
    const G3 = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
    const g3 = (i, j, k, s, x, y, z) => { const h = hashi(i, j, k, s) % 12 * 3; return G3[h] * x + G3[h + 1] * y + G3[h + 2] * z; };
    const noise3d = (x, y, z, p = 0, s = 0) => { // gradient noise ~[-1,1], tiles with integer period p (0 = no tiling)
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fade(fx), v = fade(fy), w = fade(fz);
      const x0 = wrap(X, p), x1 = wrap(X + 1, p), y0 = wrap(Y, p), y1 = wrap(Y + 1, p), z0 = wrap(Z, p), z1 = wrap(Z + 1, p);
      return lerp(lerp(lerp(g3(x0, y0, z0, s, fx, fy, fz), g3(x1, y0, z0, s, fx - 1, fy, fz), u), lerp(g3(x0, y1, z0, s, fx, fy - 1, fz), g3(x1, y1, z0, s, fx - 1, fy - 1, fz), u), v),
        lerp(lerp(g3(x0, y0, z1, s, fx, fy, fz - 1), g3(x1, y0, z1, s, fx - 1, fy, fz - 1), u), lerp(g3(x0, y1, z1, s, fx, fy - 1, fz - 1), g3(x1, y1, z1, s, fx - 1, fy - 1, fz - 1), u), v), w);
    };
    const worley = (x, y, z, p = 0, s = 0, o) => { // F1 (returned) and F2 (o[1]) distances to jittered cell points, tiles with period p
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let f1 = 9, f2 = 9;
      for (let k = Z - 1; k <= Z + 1; k++) for (let j = Y - 1; j <= Y + 1; j++) for (let i = X - 1; i <= X + 1; i++) {
        const a = wrap(i, p), b = wrap(j, p), c = wrap(k, p), dx = i + hash(a, b, c, s) - x, dy = j + hash(a, b, c, s + 101) - y, dz = k + hash(a, b, c, s + 202) - z, d = dx * dx + dy * dy + dz * dz;
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      f1 = Math.sqrt(f1); if (o) { o[0] = f1; o[1] = Math.sqrt(f2); }
      return f1;
    };
    const C = new Map(), memo = (k, f) => { let v = C.get(k); if (v === undefined) C.set(k, v = f()); return v; }; // per-worker cache (tables); never changes results
    const n2t = (p, s) => memo('n2:' + p + ':' + s, () => { // tiling 2D gradient-noise lattice, period p (integer >= 1)
      const W = p + 1, gx = new Float32Array(W * W), gy = new Float32Array(W * W);
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const a = hashi(i % p, j % p, 0, s) * 1.4629180792671596e-9; gx[j * W + i] = Math.cos(a); gy[j * W + i] = Math.sin(a); }
      return { p, W, gx, gy };
    });
    const n2 = (T, x, y) => { // ~[-1,1]
      let X = Math.floor(x), Y = Math.floor(y); const fx = x - X, fy = y - Y, p = T.p, W = T.W, gx = T.gx, gy = T.gy;
      X %= p; if (X < 0) X += p; Y %= p; if (Y < 0) Y += p;
      const i = Y * W + X, k = i + W, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
      const a = gx[i] * fx + gy[i] * fy, b = gx[i + 1] * (fx - 1) + gy[i + 1] * fy, c = gx[k] * fx + gy[k] * (fy - 1), d = gx[k + 1] * (fx - 1) + gy[k + 1] * (fy - 1);
      return 1.41 * (a + (b - a) * u + (c - a + (a - b - c + d) * u) * v);
    };
    const fbmT = (p, oct = 4, s = 0, gain = .5) => { const T = []; let t = 0; for (let i = 0, a = 1; i < oct; i++, a *= gain) { T.push(n2t(p << i, s + i * 131)); t += a; } return { T, gain, t }; };
    const fbm = (F, x, y) => { let n = 0, a = 1, f = 1; for (let i = 0; i < F.T.length; i++, a *= F.gain, f *= 2) n += a * n2(F.T[i], x * f, y * f); return n / F.t; }; // tiling fBm, x,y in base cells
    const w2t = (p, s) => memo('w2:' + p + ':' + s, () => { // tiling 2D Worley cells, padded by one cell
      const W = p + 2, jx = new Float32Array(W * W), jy = new Float32Array(W * W);
      for (let j = -1; j <= p; j++) for (let i = -1; i <= p; i++) { const a = (i + p) % p, b = (j + p) % p, q = (j + 1) * W + i + 1; jx[q] = hash(a, b, 0, s); jy[q] = hash(a, b, 1, s); }
      return { p, W, jx, jy };
    });
    const w2 = (T, x, y, o) => { // F1 (returned), F2 in o[1]
      let X = Math.floor(x), Y = Math.floor(y); const fx = x - X, fy = y - Y, p = T.p, W = T.W, jx = T.jx, jy = T.jy; let f1 = 9, f2 = 9;
      X %= p; if (X < 0) X += p; Y %= p; if (Y < 0) Y += p;
      for (let dj = -1; dj <= 1; dj++) {
        const r = (Y + 1 + dj) * W + X + 1;
        for (let di = -1; di <= 1; di++) { const q = r + di, dx = di + jx[q] - fx, dy = dj + jy[q] - fy, d = dx * dx + dy * dy; if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
      }
      f1 = Math.sqrt(f1); if (o) { o[0] = f1; o[1] = Math.sqrt(f2); }
      return f1;
    };
    return { V3, M4, rng, hash, hashi, clamp, lerp, smoothstep, fade, wrap, noise3d, worley, memo, n2t, n2, fbmT, fbm, w2t, w2 };
  };
  const BOOT = function (L) { // worker side: job table + message loop (runs inside the Blob worker); posts {t:'up'} once it is listening
    const J = {}, E = {}, now = () => performance.now();
    const mk = s => { try { return Function("'use strict';return (" + s + ')')(); } catch (e) { const o = Function("'use strict';return ({" + s + '})')(); return o[Object.keys(o)[0]]; } }; // strict like the main thread: plain/arrow function, or method shorthand
    self.onmessage = e => {
      const m = e.data;
      if (m.t === 'def') { try { J[m.name] = mk(m.src); delete E[m.name]; } catch (x) { E[m.name] = String(x && x.message || x); } return; }
      if (m.t !== 'run') return;
      const t = now();
      try {
        const f = J[m.name]; if (typeof f !== 'function') throw new Error(E[m.name] ? 'def failed: ' + E[m.name] : 'unknown job ' + m.name);
        let r = f(m.args, L), tr = [];
        if (r && typeof r === 'object' && Array.isArray(r.transfer) && 'result' in r) { tr = r.transfer; r = r.result; }
        self.postMessage({ t: 'ok', id: m.id, r, ms: now() - t }, tr);
      } catch (x) { self.postMessage({ t: 'err', id: m.id, msg: String(x && x.message || x), kind: String(x && x.name || 'Error'), stack: String(x && x.stack || '').slice(0, 800), ms: now() - t }); }
    };
    self.postMessage({ t: 'up' });
  };
  const L = LIB(), SRC = "'use strict';const L=(" + LIB + ")();(" + BOOT + ")(L);";
  const nav = typeof navigator === 'undefined' ? {} : navigator, prm = G.params || new URLSearchParams(typeof location === 'undefined' ? '' : location.search), now = () => performance.now();
  const STEP = prm.has('step'), qp = prm.get('pool'), hc = nav.hardwareConcurrency || 0, auto = Math.min(64, Math.max(1, Math.floor((hc || 4) * .75)));
  const size = qp === 'auto' ? auto : /^\d+$/.test(qp || '') ? Math.min(64, +qp) : nav.webdriver ? 1 : auto;
  const canW = typeof Worker === 'function' && typeof Blob === 'function' && typeof URL !== 'undefined' && !!URL.createObjectURL;
  const defs = new Map(), queue = [], workers = [], slots = new Map(), said = new Set(), S = { jobs: 0, busy: 0, queue: 0, ms: 0, inflight: 0, workers: 0 }, noop = () => { };
  let url = null, broken = !canW || size < 1, envBad = false, seq = 0, acc = 0, lastT = now(); // broken: no new workers · envBad: this page cannot run blob workers (constructor threw / never answered), survives terminate()
  const unwrap = r => r && typeof r === 'object' && Array.isArray(r.transfer) && 'result' in r ? r.result : r;
  const isAbort = e => !!e && e.name === 'AbortError';
  const abortErr = m => { try { return new DOMException(m, 'AbortError'); } catch (e) { return Object.assign(new Error(m), { name: 'AbortError' }); } }; // benign for core3's unhandledrejection filter
  const track = p => { if (typeof G.track === 'function') G.track(p.catch(e => { if (!isAbort(e)) throw e; })); return p; }; // G.pending waits for it · terminate() aborts are not errors
  const report = (name, e) => { if (said.has(name)) return; said.add(name); const m = String(e && e.message || e); if (G.err) G.err('[pool] ' + (m.startsWith('pool ' + name + ':') ? m.slice(5) : name + ': ' + m)); }; // once per job name (frame jobs run every frame)
  const live = () => workers.reduce((n, w) => n + (w.alive ? 1 : 0), 0);
  const sample = () => { // busy = EMA of (worker-busy ms / wall ms / size), sampled every >= 400 ms
    const t = now(), dt = t - lastT; if (dt < 400) return;
    for (const w of workers) if (w.job) { acc += t - Math.max(w.job.t0, w.job.c); w.job.c = t; }
    S.busy += (Math.min(1, acc / (dt * Math.max(1, size))) - S.busy) * .3; acc = 0; lastT = t;
  };
  const inl = (name, args) => { // inline execution on the main thread (same fn, same L)
    const d = defs.get(name); if (!d) throw new Error('pool: unknown job ' + name);
    const t = now(), r = unwrap(d.fn(args, L)), ms = now() - t; S.ms += ms; S.jobs++; acc += ms; return r;
  };
  const toInline = () => { // no worker left: finish every queued job on the main thread
    pool.mode = 'inline';
    while (queue.length) { const j = queue.shift(); try { j.res(inl(j.name, j.args)); } catch (e) { j.rej(e); } }
  };
  const mkURL = () => url || (url = URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' })));
  const lost = (w, why, blame) => { // a worker died (blob blocked, OOM, never answered): no respawn until terminate(); the others keep working, the last one gone → inline
    if (!w.alive) return; w.alive = false; broken = true; if (!w.up) envBad = true; clearTimeout(w.to); try { w.w.terminate(); } catch (e) { }
    const j = w.job; w.job = null;
    if (j) { if (j.transfer && j.transfer.length || blame && j.retry) j.rej(new Error('pool ' + j.name + ': worker lost (' + why + ')')); else { j.retry = 1; queue.unshift(j); } } // transferred buffers are gone · a job that killed two workers is rejected
    pump();
  };
  const spawn = () => {
    try {
      const w = { w: new Worker(mkURL(), { name: 'pool' + workers.length }), job: null, alive: true, up: false, to: 0 };
      w.w.onmessage = e => done(w, e.data);
      w.w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); lost(w, e && e.message || 'error', true); };
      w.w.onmessageerror = () => lost(w, 'messageerror', true);
      w.to = setTimeout(() => { w.to = setTimeout(() => { if (!w.up) lost(w, 'no answer', false); }, 250); }, pool.upMs); // 2 stages: a late 'up' already queued behind a long main-thread stall still wins
      for (const [name, d] of defs) w.w.postMessage({ t: 'def', name, src: d.src });
      workers.push(w); return w;
    } catch (e) { broken = envBad = true; return null; }
  };
  const pump = () => {
    while (queue.length) {
      let w = workers.find(x => x.alive && !x.job);
      if (!w && !broken && live() < size) w = spawn();
      if (!w) { if (broken && !live()) toInline(); return; }
      const j = queue.shift(); w.job = j; j.t0 = j.c = now();
      try { w.w.postMessage({ t: 'run', id: j.id, name: j.name, args: j.args }, j.transfer || []); } catch (e) { w.job = null; j.rej(e); }
    }
  };
  const done = (w, m) => {
    if (!m) return;
    if (m.t === 'up') { w.up = true; clearTimeout(w.to); return; }
    const j = w.job; if (!j || m.id !== j.id) return;
    const t = now(); w.job = null; acc += t - Math.max(j.t0, j.c); S.ms += m.ms || 0; S.jobs++;
    if (m.t === 'ok') j.res(m.r); else j.rej(Object.assign(new Error('pool ' + j.name + ': ' + m.msg), { kind: m.kind, workerStack: m.stack }));
    pump(); sample();
  };
  const exec = (name, args, transfer, front) => {
    if (!defs.has(name)) return Promise.reject(new Error('pool: unknown job ' + name));
    if (pool.mode === 'inline') { try { return Promise.resolve(inl(name, args)); } catch (e) { return Promise.reject(e); } }
    return new Promise((res, rej) => { const j = { id: ++seq, name, args, transfer, res, rej, t0: 0, c: 0, retry: 0 }; if (front) queue.unshift(j); else queue.push(j); pump(); });
  };
  const fan = (name, list) => Promise.all(list.map(a => exec(name, a))); // map() without G.track (vol / tex track the outer promise)
  const parts = (rows, min) => { // split rows into slabs for map(); results never depend on the split
    const n = Math.max(1, Math.min(Math.floor(rows / min) || 1, Math.max(4, (pool.mode === 'inline' ? 1 : size) * 2))), o = [];
    for (let i = 0; i < n; i++) o.push([Math.round(i * rows / n), Math.round((i + 1) * rows / n)]);
    return o;
  };
  const slot = (name, key) => { // frame slot per (name, key) + its read-only view for G.pool.slot()
    const k = key === undefined ? name : name + '#' + key; let s = slots.get(k);
    if (!s) { slots.set(k, s = { last: undefined, busy: false, n: 0, sent: false, gen: 0, view: null }); s.view = Object.freeze({ get last() { return s.last; }, get n() { return s.n; }, get busy() { return s.busy; }, get sent() { return s.sent; } }); }
    return s;
  };
  const T3 = () => typeof THREE3 === 'undefined' ? null : THREE3;
  const KINDS = { noise: 11, weave: 23, crack: 37, chain: 41, puddle: 53, normal: 67 }; // tex.gen kinds -> default seed
  const vData = new Map(), vTex = new Map(), tData = new Map(), tTex = new Map();
  const memo = (m, k, f) => { if (!m.has(k)) { const p = f(); m.set(k, p); p.catch(() => m.delete(k)); } return m.get(k); }; // failed / aborted jobs are retried on the next call
  const volData = (n, seed) => memo(vData, n + ':' + seed, () => fan('noise3', parts(n, 4).map(([z0, z1]) => ({ n, z0, z1, seed })))
    .then(rs => { const d = new Uint8Array(n * n * n); for (const r of rs) d.set(r.data, r.z0 * n * n); return d; }));
  const texData = (kind, n, seed) => memo(tData, kind + ':' + n + ':' + seed, () => KINDS[kind] === undefined ? Promise.reject(new Error('pool.tex: unknown kind ' + kind))
    : fan('tex.gen', parts(n, 16).map(([y0, y1]) => ({ kind, size: n, y0, y1, seed }))).then(rs => { const d = new Uint8Array(n * n * 4); for (const r of rs) d.set(r.data, r.y0 * n * 4); return d; }));
  const volSize = Q => { const t = (Q || G.Q || {}).tier || 1; return nav.webdriver && t <= 1 ? 32 : t <= 6 ? 64 : 128; }; // §4.2: 64^3 t<=6, 128^3 t>=7, 32^3 at t1 under webdriver
  const texSize = Q => { Q = Q || G.Q || {}; return (Q.texMax || 1024) < 1024 || (Q.tier || 1) <= 1 || G.os && G.os !== 'desktop' ? 512 : 1024; }; // 1024^2 on desktop t2+, 512^2 at t1 and on phones/tablets (Chromium: all 6 kinds at 1k^2 = 1.5 s on 1 worker, 0.5 s on 3)
  const pool = G.pool = {
    size, mode: broken ? 'inline' : 'workers', hc, auto, lib: '(' + LIB + ')()', L, kinds: Object.keys(KINDS), want: new Set(), upMs: 10000,
    def(name, fn, sample) { // fn(args, L) -> result | {result, transfer:[ArrayBuffer]}; must be self-contained (no outer names). sample = args or () => [args, ...] for verify_pool
      if (typeof name !== 'string' || typeof fn !== 'function') throw new TypeError('G.pool.def(name, fn)');
      const src = String(fn); defs.set(name, { fn, src, sample }); said.delete(name);
      for (const w of workers) if (w.alive) w.w.postMessage({ t: 'def', name, src });
      return pool;
    },
    run: (name, args, transfer) => track(exec(name, args, transfer)), // first idle (= least busy) worker, lazily spawned up to size; Promise<result>
    map: (name, list) => track(fan(name, list)), // fan-out, results in index order
    frame(name, args, transfer, key) { // per-frame job: returns the last completed result (1-frame latency, undefined at first); inline + sync under ?step or inline mode. key: one slot per (name, key). Busy slot → call dropped (args untouched, slot().sent false)
      if (!defs.has(name)) throw new Error('pool: unknown job ' + name);
      const s = slot(name, key);
      if (STEP || pool.mode === 'inline') { s.sent = true; try { s.last = inl(name, args); s.n++; } catch (e) { report(name, e); } return s.last; }
      s.sent = !s.busy;
      if (s.sent) {
        const g = ++s.gen; s.busy = true; // g: a terminate() in between makes this dispatch stale (its late settle must not free the slot or land its result)
        exec(name, args, transfer, true).then(r => { if (g === s.gen) { s.last = r; s.busy = false; s.n++; } }, e => { if (g !== s.gen) return; s.busy = false; if (!isAbort(e)) report(name, e); });
      }
      return s.last;
    },
    slot: (name, key) => slot(name, key).view, // read-only {last, n (results landed), busy (a job in flight), sent (the latest frame() call started a job: its args + transfer buffers now belong to the pool)}
    get stats() { sample(); S.queue = queue.length; S.inflight = workers.reduce((n, w) => n + (w.job ? 1 : 0), 0); S.workers = live(); return S; },
    readout: () => { sample(); return 'CPU ' + (pool.mode === 'inline' ? 0 : size) + '/' + (hc || '?') + ' · ' + Math.round(S.busy * 100) + '%'; }, // "CPU 6/8 · 41%"
    terminate() { // stop all workers; queued / running jobs reject with AbortError; the pool respawns lazily on the next job (also after a crashed worker; stays inline only when ?pool=0 or blob workers cannot run here)
      for (const w of workers.splice(0)) { w.alive = false; clearTimeout(w.to); try { w.w.terminate(); } catch (e) { } if (w.job) w.job.rej(abortErr('pool terminated')); }
      for (const j of queue.splice(0)) j.rej(abortErr('pool terminated'));
      for (const s of slots.values()) { s.gen++; s.busy = false; }
      if (url) { URL.revokeObjectURL(url); url = null; }
      broken = envBad || !canW || size < 1; pool.mode = broken ? 'inline' : 'workers';
    },
    volSize, texSize,
    volData: (n, seed = 3) => track(volData(n || volSize(), seed)), // Promise<Uint8Array n^3> (r8, x fastest, then y, then z)
    vol(n, seed = 3) { // Promise<Data3DTexture> r8 n^3, repeat wrap, linear, no mipmaps; cached per size (+ seed)
      n = n || volSize();
      return track(memo(vTex, n + ':' + seed, () => volData(n, seed).then(d => {
        const T = T3(); if (!T) throw new Error('pool.vol: THREE3 missing');
        const t = new T.Data3DTexture(d, n, n, n);
        t.format = T.RedFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
        t.unpackAlignment = 1; t.generateMipmaps = false; t.name = 'pool.noise3.' + n; t.needsUpdate = true; return t;
      })));
    },
    texData: (kind, n, seed) => track(texData(kind, n || texSize(), seed === undefined ? KINDS[kind] : seed)), // Promise<Uint8Array n*n*4 RGBA>
    tex(kind, n, seed) { // Promise<DataTexture> RGBA8 tileable, repeat wrap, mipmapped, NoColorSpace; cached per kind + size (+ seed)
      n = n || texSize(); if (seed === undefined) seed = KINDS[kind];
      return track(memo(tTex, kind + ':' + n + ':' + seed, () => texData(kind, n, seed).then(d => {
        const T = T3(); if (!T) throw new Error('pool.tex: THREE3 missing');
        const t = new T.DataTexture(d, n, n, T.RGBAFormat, T.UnsignedByteType);
        t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
        t.colorSpace = T.NoColorSpace; t.name = 'pool.' + kind + '.' + n; t.needsUpdate = true; return t;
      })));
    },
    list: () => [...defs].map(([name, d]) => ({ name, sample: d.sample !== undefined })),
    _cases(name) { const d = defs.get(name); if (!d || d.sample === undefined) return []; return typeof d.sample === 'function' ? d.sample() : [d.sample]; }, // verify_pool
    _inline: (name, args) => inl(name, args), // verify_pool: main-thread result
    _probe(name, args, ms = 120000) { // verify_pool: run one job in a brand-new worker that only knows this job (closure references fail here)
      return new Promise((res, rej) => {
        const d = defs.get(name); if (!d) return rej(new Error('pool: unknown job ' + name));
        let w; try { w = new Worker(mkURL(), { name: 'probe' }); } catch (e) { return rej(e); }
        const end = f => { clearTimeout(to); w.terminate(); f(); }, to = setTimeout(() => end(() => rej(new Error('probe timeout'))), ms);
        w.onmessage = e => { const m = e.data; if (!m || m.t === 'up') return; end(() => m.t === 'ok' ? res(m.r) : rej(Object.assign(new Error(m.msg), { name: m.kind }))); };
        w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); end(() => rej(new Error('worker error: ' + (e && e.message)))); };
        w.postMessage({ t: 'def', name, src: d.src }); w.postMessage({ t: 'run', id: 1, name, args });
      });
    },
  };
  pool.def('noise3', function (a, L) { // tiling Worley fBm (1 - F1, 3 octaves) r8 volume, slab z0..z1 of an n^3 grid; seeded by args only
    const N = a.n | 0, z0 = a.z0 | 0, z1 = a.z1 | 0, oct = a.oct || 3, gain = a.gain || .46, acc = new Float32Array(N * N * (z1 - z0));
    for (let o = 0, f = a.f0 || 4, A = a.amp || 153; o < oct; o++, f *= 2, A *= gain) {
      const r = L.rng((a.seed | 0) * 7919 + o * 104729 + 1), P = new Float32Array(f * f * f * 3), s = f / N, W = new Int32Array(f + 2);
      for (let i = 0; i < P.length; i++) P[i] = r();
      for (let i = -1; i <= f; i++) W[i + 1] = (i + f) % f;
      for (let z = z0, q = 0; z < z1; z++) {
        const Z = z * s, zc = Z | 0;
        for (let y = 0; y < N; y++) {
          const Y = y * s, yc = Y | 0;
          for (let x = 0; x < N; x++, q++) {
            const X = x * s, xc = X | 0; let m = 3;
            for (let k = zc - 1; k <= zc + 1; k++) {
              const kw = W[k + 1] * f;
              for (let j = yc - 1; j <= yc + 1; j++) {
                const jw = (kw + W[j + 1]) * f;
                for (let i = xc - 1; i <= xc + 1; i++) {
                  const p = (jw + W[i + 1]) * 3, dx = i + P[p] - X, dy = j + P[p + 1] - Y, dz = k + P[p + 2] - Z, d = dx * dx + dy * dy + dz * dz;
                  if (d < m) m = d;
                }
              }
            }
            acc[q] += A * (1 - Math.sqrt(m < 1 ? m : 1));
          }
        }
      }
    }
    const out = new Uint8Array(acc.length);
    for (let i = 0; i < acc.length; i++) { const v = Math.round(acc[i]); out[i] = v > 255 ? 255 : v < 0 ? 0 : v; }
    return { result: { n: N, z0, z1, data: out }, transfer: [out.buffer] };
  }, () => [{ n: 32, z0: 0, z1: 32, seed: 3 }, { n: 64, z0: 20, z1: 23, seed: 3 }, { n: 16, z0: 5, z1: 9, seed: 9, oct: 2, f0: 2 }]);
  pool.def('tex.gen', function (a, L) { // tileable RGBA8 rows y0..y1 of a size^2 texture. noise: R/G fBm (8, 32 cells) B Worley A white. other kinds: RGB tangent normal (+Y = +v), A mask/height
    const K = a.kind, n = a.size | 0, y0 = a.y0 | 0, y1 = a.y1 | 0, sd = a.seed | 0, R = y1 - y0, out = new Uint8Array(n * R * 4), o2 = [0, 0];
    const F = (p, oct, s) => L.fbmT(p, oct, sd + s), fb = L.fbm, W = (p, s) => L.w2t(p, sd + s), w2 = L.w2, ss = L.smoothstep, cl = L.clamp, PI = Math.PI;
    const b8 = v => { v = Math.round(v * 255); return v > 255 ? 255 : v < 0 ? 0 : v; };
    if (K === 'noise') {
      const A = F(8, 5, 0), B = F(32, 4, 17), C = W(16, 31);
      for (let y = y0, q = 0; y < y1; y++) for (let x = 0; x < n; x++, q += 4) {
        const u = (x + .5) / n, v = (y + .5) / n;
        out[q] = b8(.5 + .75 * fb(A, u * 8, v * 8)); out[q + 1] = b8(.5 + .75 * fb(B, u * 32, v * 32)); out[q + 2] = b8(1 - w2(C, u * 16, v * 16)); out[q + 3] = L.hashi(x, y, n, sd + 47) >>> 24;
      }
      return { result: { kind: K, size: n, y0, y1, data: out }, transfer: [out.buffer] };
    }
    let mk = 0, k = 1, h;
    const prof = t => { t = (t - .5) / .45; return t * t < 1 ? Math.sqrt(1 - t * t) : -1; };
    if (K === 'weave') { // plain weave, 48 threads per tile (even, so over/under tiles)
      const T = 48; k = .45 / T;
      h = (u, v) => {
        const U = u * T, V = v * T, i = Math.floor(U), j = Math.floor(V), fu = U - i, fv = V - j, pu = prof(fu), pv = prof(fv);
        const hw = pu < 0 ? -1 : .32 * Math.cos(PI * (V - .5 + i)) + .45 * pu + .03 * Math.sin(PI * 8 * fu + 6.283 * L.hash(i % T, 0, 0, sd));
        const hf = pv < 0 ? -1 : -.32 * Math.cos(PI * (U - .5 + j)) + .45 * pv + .03 * Math.sin(PI * 8 * fv + 6.283 * L.hash(j % T, 1, 0, sd));
        const r = Math.max(hw, hf, -.55); mk = cl((r + .55) / 1.35, 0, 1); return r;
      };
    } else if (K === 'crack') { // warped Voronoi edges gated by noise + hairlines; A = crack mask
      k = .016; const Fu = F(6, 2, 3), Fv = F(6, 2, 9), Fw = F(4, 2, 21), Fg = F(3, 2, 33), Fh = F(5, 2, 60), Fs = F(32, 3, 70), C1 = W(7, 0), C2 = W(19, 50);
      h = (u, v) => {
        const wu = u + .03 * fb(Fu, u * 6, v * 6), wv = v + .03 * fb(Fv, u * 6, v * 6);
        w2(C1, wu * 7, wv * 7, o2); const c1 = (1 - ss(0, .06 + .04 * fb(Fw, u * 4, v * 4), o2[1] - o2[0])) * ss(-.1, .15, fb(Fg, u * 3, v * 3));
        w2(C2, wu * 19, wv * 19, o2); const c2 = .6 * (1 - ss(0, .07, o2[1] - o2[0])) * ss(.05, .35, fb(Fh, u * 5, v * 5));
        mk = Math.max(c1, c2); return .08 * fb(Fs, u * 32, v * 32) - mk;
      };
    } else if (K === 'chain') { // chain-link diamond mesh, 12 diamonds per tile; A = wire alpha (anti-aliased)
      const D = 12, wa = .09, px = D * 1.4142 / n; k = .2 / D;
      h = (u, v) => {
        const A = (u + v) * D, B = (u - v) * D, ka = Math.round(A), kb = Math.round(B), da = Math.abs(A - ka), db = Math.abs(B - kb);
        const pa = da < wa ? Math.sqrt(1 - da * da / (wa * wa)) : -1, pb = db < wa ? Math.sqrt(1 - db * db / (wa * wa)) : -1;
        const ha = pa < 0 ? -.4 : .25 * Math.cos(PI * (B + ka)) + .35 * pa, hb = pb < 0 ? -.4 : -.25 * Math.cos(PI * (A + kb)) + .35 * pb;
        mk = 1 - ss(wa - px * .5, wa + px * .5, Math.min(da, db)); return Math.max(ha, hb);
      };
    } else if (K === 'puddle') { // low-frequency puddle mask (A) over asphalt grain normals, flat inside puddles
      k = .01; const Fm = F(3, 5, 0), Fd = F(12, 3, 7), Fa = F(48, 3, 11), Fb = F(128, 2, 13);
      h = (u, v) => {
        mk = ss(.12, .22, fb(Fm, u * 3, v * 3) + .15 * fb(Fd, u * 12, v * 12));
        return (1 - mk) * (.6 * fb(Fa, u * 48, v * 48) + .4 * fb(Fb, u * 128, v * 128)) + mk * .2;
      };
    } else if (K === 'normal') { // generic surface micro-detail; A = height
      k = .018; const Fn = F(24, 4, 0), Cn = W(12, 5);
      h = (u, v) => { const r = .7 * fb(Fn, u * 24, v * 24) + .3 * (1 - w2(Cn, u * 12, v * 12)); mk = cl(.5 + .6 * r, 0, 1); return r; };
    } else throw new Error('tex.gen: unknown kind ' + K);
    const H = new Float32Array(n * (R + 2)), M = new Float32Array(n * R);
    for (let r = 0; r < R + 2; r++) {
      const v = ((y0 - 1 + r + n) % n + .5) / n;
      for (let x = 0; x < n; x++) { H[r * n + x] = h((x + .5) / n, v); if (r > 0 && r <= R) M[(r - 1) * n + x] = mk; }
    }
    const g = n * .5 * k;
    for (let r = 0, q = 0; r < R; r++) for (let x = 0; x < n; x++, q += 4) {
      const c = (r + 1) * n, nx = -(H[c + (x + 1) % n] - H[c + (x + n - 1) % n]) * g, ny = -(H[c + n + x] - H[c - n + x]) * g, il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      out[q] = b8(.5 + .5 * nx * il); out[q + 1] = b8(.5 + .5 * ny * il); out[q + 2] = b8(.5 + .5 * il); out[q + 3] = b8(M[r * n + x]);
    }
    return { result: { kind: K, size: n, y0, y1, data: out }, transfer: [out.buffer] };
  }, () => Object.keys(KINDS).map((kind, i) => ({ kind, size: 64, y0: i * 5, y1: i * 5 + 12, seed: 7 + i })));
  if (G.register) G.register('pool', { // boot jobs: the volume for this tier (+ tex kinds modules asked for via G.pool.want) start while the other modules init; G.track reports failures
    init() { const T = T3(); (T ? pool.vol() : pool.volData()).catch(noop); for (const k of pool.want) (T ? pool.tex(k) : pool.texData(k)).catch(noop); },
    onQuality(Q) { const T = T3(); (T ? pool.vol(volSize(Q)) : pool.volData(volSize(Q))).catch(noop); for (const k of pool.want) (T ? pool.tex(k, texSize(Q)) : pool.texData(k, texSize(Q))).catch(noop); },
  });
}
