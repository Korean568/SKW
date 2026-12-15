'use strict';
{ // ═══ GPU3 (engine 3 · registers as 'gpu'): name score (mod_gpu tables) + small TSL bench → 10 tiers · WebGL2 / texture-limit caps · #perf pill + F2 · dyn-res (FPS fallback: 0.1 steps, ≥ 5 s hold) · GPU 75 % governor (G.gpuLoad · G.gpuGov) ═══
  const T3 = THREE3, TIERS = G.TIER_NAMES, LEGACY = ['LOW', 'MEDIUM', 'HIGH']; // TIERS = ['Very Low' … 'Ultra'] · LEGACY = old 3-step names (gpuInfo.nameTier / benchTier keep them: mod_touch reads nameTier '?')
  const BOUNDS = [['GTX 1080', 7.5], ['RTX 5050', 10.3], ['RTX 2080', 11], ['RTX 5060', 13.1], ['RTX 3090', 21], ['RTX 5070', 22.5], ['RTX 5080', 32.7], ['RTX 4090', 35.7], ['RTX 5090', 46]]; // tier bounds = 9 reference cards by Time Spy Graphics / 1000 (score ≥ bound → that tier · e.g. 2080 = Medium)
  const tierOfScore = x => x < 0 ? -1 : 1 + BOUNDS.filter(b => x >= b[1]).length;
  const tab = t => Object.fromEntries(t.split(',').map(e => e.trim().split(' ')).map(([k, v]) => [k, +v]));
  const NV = tab(`950 2.3,960 2.6,970 3.6,980 4.4,980ti 5.6,1030 1,1050 1.8,1050ti 2.3,1060 4,1070 5.9,1070ti 6.7,1080 7.5,1080ti 9.8,
    1630 1.9,1650 3.6,1650super 5,1660 5.4,1660super 6.1,1660ti 6.2,2060 7.6,2060super 9,2070 9.2,2070super 10.3,2080 11,2080super 11.7,2080ti 14,
    3050 6.2,3060 8.7,3060ti 11.7,3070 13.5,3070ti 14.5,3080 17.5,3080ti 19.6,3090 21,3090ti 22,4060 10.6,4060ti 13.5,4070 17.8,4070super 20.5,
    4070ti 22.7,4070tisuper 24.5,4080 28,4080super 28.6,4090 35.7,5050 10.3,5060 13.1,5060ti 15,5070 22.5,5070ti 27.5,5080 32.7,5090 46,
    a2000 7,a4000 11,a4500 13,a5000 15.5,a6000 20,2000ada 9.5,4000ada 15.5,4500ada 19,5000ada 26,6000ada 36,pro4000 22,pro4500 28,pro5000 35,pro6000 48`); // GeForce · RTX A / Ada / PRO (desktop)
  const NVL = tab(`960 1.6,965 1.9,970 2.6,980 3.4,1050 1.6,1050ti 2.1,1060 3.7,1070 5.4,1080 6.8,1650 3.3,1650ti 3.6,1660ti 5.4,2050 3.4,2060 6.3,
    2070 7.8,2070super 8.2,2080 9.2,2080super 9.8,3050 4.9,3050ti 5.3,3060 8.4,3070 10.2,3070ti 11,3080 11.5,3080ti 12.8,4050 8.5,4060 10.4,4070 11.8,
    4080 17.5,4090 20.5,5050 9.2,5060 11,5070 12.5,5070ti 15.5,5080 19.5,5090 22.5`); // laptop GPUs (typical power limit; Max-Q ×0.85)
  const AMD = tab(`470 3.8,480 4.2,570 3.9,580 4.4,590 4.9,5500xt 4.5,5600xt 7.3,5700 8.2,5700xt 9.1,6400 3.6,6500xt 4.5,6600 8.6,6600xt 9.6,6650xt 10,
    6700 10.8,6700xt 11.9,6750xt 12.6,6800 15.8,6800xt 18.5,6900xt 20.2,6950xt 21.5,7600 10.8,7600xt 11.2,7700 15.5,7700xt 17,7800xt 19.5,7900gre 21.5,
    7900xt 26.5,7900xtx 30.5,9060xt 15,9070gre 21.5,9070 25,9070xt 29.5`); // Radeon RX (desktop)
  const AMDM = tab(`5500m 3.8,5600m 6.3,5700m 7.2,6500m 3.6,6550m 4,6600m 8.5,6650m 8.8,6700m 9.4,6800m 11.5,6850mxt 12,6600s 7,6700s 7.5,6800s 8.5,
    7600m 8.6,7600mxt 9.6,7600s 8,7700s 9,7800m 13,7900m 18`); // laptop Radeon RX …M/S
  const AMDI = tab(`610m .7,660m 1.6,680m 2.4,740m 1.5,760m 2.3,780m 2.8,880m 3.2,890m 3.6,8040s 6,8050s 7.5,8060s 10`); // integrated Radeon (incl. Ryzen AI Max 8060S)
  const ARC = tab(`a310 2.9,a380 4.3,a580 9.3,a750 11.5,a770 13.5,b570 12.5,b580 14.5,a350m 2.6,a370m 3.6,a550m 5.5,a570m 6.5,a730m 7.5,a770m 9.5,
    130v 3.5,140v 4.2,130t 3.3,140t 4,b370 5.5,b390 6.5`); // Intel Arc discrete · laptop · integrated (Lunar / Arrow / Panther Lake)
  const APPLE = tab(`m1 2.6,m1pro 5.2,m1max 9,m1ultra 14,m2 3.3,m2pro 6,m2max 10.5,m2ultra 17,m3 3.8,m3pro 6.5,m3max 13,m3ultra 21,m4 4.2,m4pro 8,m4max 15,m5 5.5`);
  const score = n => { // GPU name → relative performance (Time Spy / 1000) · -1 = unknown (bench decides) — same tables and rules as mod_gpu.js
    const s = ' ' + n.toLowerCase().replace(/\(r\)|\(tm\)|[®™]/g, '').replace(/\s+/g, ' ') + ' '; let m;
    if (/swiftshader|llvmpipe|softpipe|software|basic render|warp/.test(s)) return 0;
    const lap = /laptop|mobile|max-q|notebook/.test(s), mq = /max-q/.test(s) ? .85 : 1;
    if (/apple\s*a\d|adreno|mali|immortalis|powervr|xclipse|maleoon|videocore|tegra|imagination|img-tec|\barm\b|valhall|bifrost|midgard/.test(s)) return 1; // phones · tablets (incl. Snapdragon X laptops; Android Chrome Mali = 'arm valhall') → Very Low
    if ((m = s.match(/rtx\s*pro\s*(\d{4})/)) && NV['pro' + m[1]]) return NV['pro' + m[1]];
    if ((m = s.match(/rtx\s*a(\d{4})/)) && NV['a' + m[1]]) return NV['a' + m[1]];
    if ((m = s.match(/rtx\s*(\d{4})\s*ada/)) && NV[m[1] + 'ada']) return NV[m[1] + 'ada'];
    if (/quadro|titan/.test(s)) return -1;
    if ((m = s.match(/\b(rtx|gtx|gt)\s*(\d{3,4})(m)?\s*(ti\s*super|ti|super)?/))) { // GeForce
      const k = m[2] + (m[4] || '').replace(/\s/g, ''), l = lap || !!m[3], old = m[1] === 'gt' || (m[1] === 'gtx' && +m[2] < 950) ? 1 : -1;
      if (l) return NVL[k] ? NVL[k] * mq : NV[k] ? NV[k] * .7 * mq : old;
      return NV[k] || old;
    }
    if (/\bmx\s*\d{3}|geforce\s*\d{3}m?\b/.test(s)) return 1; // MX · old low-end GeForce
    if ((m = s.match(/\brx\s*(\d{3,4})(?:\s*(m|s)\b|(?=\D|$))\s*(xtx|xt|gre)?/))) { // Radeon RX
      const k = m[1] + (m[2] || '') + (m[3] || '');
      if (m[2] || lap) return AMDM[k] || (AMD[m[1] + (m[3] || '')] || -1) * .75;
      return AMD[k] || -1;
    }
    if (/radeon\s*vii/.test(s)) return 8.7;
    if ((m = s.match(/vega\s*(56|64)/))) return m[1] === '56' ? 6.3 : 7.2;
    if ((m = s.match(/radeon\s*(\d{3,4}[ms])\b/))) return AMDI[m[1]] || 2;
    if (/radeon|vega|ati\b/.test(s)) return /pro\s*w\d|radeon pro/.test(s) ? -1 : 1.5; // 'AMD Radeon Graphics' = integrated
    if ((m = s.match(/\barc\s*(?:pro\s*)?([ab]\d{3}m?|\d{3}[vt])\b/))) return ARC[m[1]] || -1;
    if (/\barc\b/.test(s)) return 3.3; // Meteor Lake 'Intel Arc Graphics'
    if (/iris\s*xe/.test(s)) return 1.6;
    if (/intel|iris|uhd|hd graphics/.test(s)) return .8; // Intel integrated
    if ((m = s.match(/apple\s*(m\d)\s*(pro|max|ultra)?/))) return APPLE[m[1] + (m[2] || '')] || -1;
    return -1; // bare 'nvidia' / 'amd' etc. → bench
  };
  const classify = n => tierOfScore(score(n)); // name → tier 1..10 (-1 unknown)
  const DISC = /\b(rtx|gtx|quadro|titan|rx\s*\d{3,4}|radeon\s*(vii|pro)|vega\s*(56|64)|arc\s*(pro\s*)?[ab]\d{3})/i; // known discrete GPU names (WebGL2 automatic start may go to 6)
  const step = G.params.has('step'), gp = G.params.get('gpugov'), esc = s => String(s).replace(/[&<>\x22\x27]/g, c => '&#' + c.charCodeAt(0) + ';');
  let glSim = 0;
  const glName = ctx => { // WebGL renderer string: the WebGL2 backend's own context, else a throwaway 'webgl' context (returned at once) · Firefox gives a generation name + ', or similar' → glSim = 1 (name not trusted)
    let tmp = null;
    try {
      const gl = ctx || (tmp = document.createElement('canvas').getContext('webgl')); if (!gl) return '';
      const x = gl.getExtension('WEBGL_debug_renderer_info'); let r = gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '';
      glSim = /,?\s*or similar\s*$/i.test(r) ? 1 : 0; r = r.replace(/,?\s*or similar\s*$/i, '');
      const m = r.match(/^ANGLE \((?:[^,]+, )?(.+?)(?:,[^,]*)?\)$/); if (m) r = m[1];
      return r.replace(/^ANGLE Metal Renderer: /, '').replace(/\s*\(0x[0-9a-f]+\)/i, '').replace(/\s*(Direct3D|OpenGL|vs_\d|ps_\d).*$/i, '').trim();
    } catch (e) { return ''; } finally { try { const lc = tmp && tmp.getExtension('WEBGL_lose_context'); lc && lc.loseContext(); } catch (e) { } }
  };
  const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  const bench = async R => { // small TSL bench (WebGPU only, Fn nodes): 64k vec4 × 24 iterations compute + 512² × 40 iterations fragment = 1 unit (¼ of mod_gpu's), calibrated to ≈ 20 ms, 6 measured frames · score = 4 / ms (same scale: ≈ Time Spy / 1000, rough)
    const { Fn, instancedArray, instanceIndex, vec4, vec2, float, sin, cos, length, Loop, uv } = T3.TSL, dev = R.backend.device, N = 65536;
    const buf = instancedArray(N, 'vec4');
    const cs = Fn(() => { const p = buf.element(instanceIndex), q = p.toVar(); Loop(24, () => { q.assign(vec4(sin(q.yzx.mul(1.7).add(q.w)).mul(.5).add(q.xyz.mul(.5)), q.w.add(.01))); }); p.assign(q); })().compute(N);
    const fm = new T3.MeshBasicNodeMaterial();
    fm.colorNode = Fn(() => { const p = uv().mul(2.048).toVar(), a = float(0).toVar(); Loop(40, () => { p.assign(vec2(sin(p.y.mul(1.9).add(a)).add(p.x.mul(.6)), cos(p.x.mul(1.7).sub(a)).add(p.y.mul(.6)))); a.addAssign(length(p).mul(.05)); }); return vec4(a, p, 1); })();
    const quad = new T3.QuadMesh(fm), rt = new T3.RenderTarget(512, 512, { type: T3.HalfFloatType, depthBuffer: false }), was = R.getRenderTarget();
    const run = async k => { const t = performance.now(); for (let i = 0; i < k; i++) { R.compute(cs); R.setRenderTarget(rt); quad.render(R); } R.setRenderTarget(was); await dev.queue.onSubmittedWorkDone(); return performance.now() - t; };
    const idle = async () => { const t = performance.now(); await dev.queue.onSubmittedWorkDone(); return performance.now() - t; };
    try {
      await run(1); await run(1); // pipelines compiled + buffers uploaded
      const floor = med([await idle(), await idle(), await idle()]), one = Math.max(await run(1) - floor, .05), k = G.clamp(Math.round(20 / one), 1, 48), fr = [];
      for (let i = 0; i < 6; i++) fr.push(await run(k));
      const ms = Math.max(med(fr) - floor, .02) / k, sc = 4 / ms;
      return { ms, frames: fr, scale: k, floor, score: sc, tier: tierOfScore(sc) };
    } finally { R.setRenderTarget(was); try { cs.dispose(); fm.dispose(); rt.dispose(); } catch (e) { } }
  };
  const CASC = [0, 0, 0, 2048, 2048, 2048, 2048, 2048, 3072, 4096]; // P02b-3 decision (tier owner): per-cascade map size when Q.csm > 1 → t7 3×2048 ≈ 100 MB · t8 4×2048 ≈ 134 MB · t9 4×3072 ≈ 302 MB · t10 4×4096 ≈ 537 MB (each shadow RT = depth32 + RGBA8 ≈ 8 B/px) instead of 0.4–2.1 GB · single-map tiers keep shadowRes
  const caps = wg => { // DESIGN §2.3 caps on the shared presets (mod_touch mutates them the same way), applied once in detect before the first setQuality
    for (const P of G.TIERS) {
      if (!wg) { P.csm = Math.min(P.csm, 2); P.spots = Math.min(P.spots, 1); if (P.tier < 9) P.ssr = 0; P.fxCpuMax = Math.min(P.fxCpuMax, 8000); P.particles = Math.min(P.particles, P.fxCpuMax); } // WebGL2: no compute (pool CPU particles ≤ 8000) · SSR off below t9 · CSM ≤ 2 · spot shadows ≤ 1
      if (G.texLimit <= 16) { P.csm = Math.min(P.csm, 3); P.spots = Math.min(P.spots, 2); } // 16 sampled textures per stage: CSM ≤ 3 · spot shadows ≤ 2
      if (!G.revZ) P.ssr = 0; // standard depth (no EXT_clip_control): SSR forced off (post3 also fades GTAO beyond 150 m)
      if (P.csm > 1 && CASC[P.tier - 1]) P.shadowRes = Math.min(P.shadowRes, CASC[P.tier - 1]);
      P.compute = wg ? 1 : 0; // new field: compute shaders available (fx3 / sky3 pick the GPU or the pool CPU path)
    }
  };
  const store = v => { try { v === undefined || (v ? localStorage.setItem('skw_q', v) : localStorage.removeItem('skw_q')); return localStorage.getItem('skw_q'); } catch (e) { return null; } }; // the only localStorage key this module writes (only from pick)

  const GOV = { target: .75, band: .05, inner: .02, rate: .05, every: .5, minStep: .005, grid: .005, snap: .03, tau: .3, tauS: 2, leak: .5, fine: 10, holdFor: 5, gap: 5, wide: .15, hold: 8, upFor: 8, dnFor: 3, settle: 1.5, cost: 1.3, dynMin: .5 }; // GPU 75 %: acquire (boot · tier change · pick · new timing source · ≥ 5 s off by > ±.15) = act outside ±.05, stop inside ±.02, one ≤ 2.5 % step per 0.5 s (≤ 5 %/s), ends when converged or 10 s with nothing to do · then held: one ≤ 5 % step only after the slow load (τ 2 s) has been outside ±.05 for 5 s, ≥ 5 s after the last change · scale on a 0.005 grid, snapped to 1 / the pivot (internal scale 1, where post3 switches TRAA ↔ TAAU) within ±3 %, crossing the pivot at most once per acquisition · tier moves ≥ 8 s apart: up after 8 s at the top of the scale when the next tier (≈ ×1.3) still fits under .75 · down after 3 s over the band at the bottom
  const mkGov = () => { // the governor controller (pure state machine, used live and by selfTest): step(dt s, gpu ms, budget ms, c = {auto, tier, tierMax, dyn, dynMin, dynMax, pivot, upOk, lag}) → {dyn, move: -1 | 0 | 1}
    const s = { load: 0, sLag: 1, slow: 0, dyn: 1, act: 0, up: 0, dn: 0, t: 0, last: -1e9, next: GOV.settle, settle: GOV.settle, ceil: 10, moves: 0, pred: 0, fine: 1, f0: GOV.settle, acted: 0, cross: 1, ob: 0, obW: 0, ch: -1e9, pv: [1, 1] }; // fine = acquiring · cross = pivot crossings left in this acquisition · ob / obW = signed (leaky) seconds the slow load has been outside ±band / ±wide · ch = time of the last scale change · pv = the snap points [1, pivot]
    const acq = () => { s.fine = 1; s.f0 = s.t + s.settle; s.acted = 0; s.cross = 1; s.ob = s.obW = 0; };
    s.ext = (dyn, settle) => { s.dyn = s.sLag = dyn; s.act = 0; s.up = s.dn = 0; s.load = s.slow = 0; s.settle = settle ?? GOV.settle; s.last = s.t; s.next = s.t + s.settle; acq(); }; // tier changed (by the governor or by anyone) · pick · new timing source: measure again, acquire again, the 8 s spacing counts from here
    const grid = (x, up) => (up ? Math.floor(x / GOV.grid + 1e-6) : Math.ceil(x / GOV.grid - 1e-6)) * GOV.grid; // rounded towards the old scale (never past the rate limit)
    const run = (v, e, lim, dt) => Math.abs(e) > lim ? (Math.sign(e) === Math.sign(v) ? v : 0) + Math.sign(e) * dt : Math.sign(v) * Math.max(0, Math.abs(v) - dt * GOV.leak); // signed seconds off the band: grows while off on one side, leaks back at half speed while inside, restarts on the other side (a load that only dips into the band still counts)
    s.step = (dt, ms, budget, c) => {
      s.t += dt; s.dyn = c.dyn;
      const raw = ms / Math.max(budget, 1), lo = c.dynMin ?? GOV.dynMin, hi = Math.max(lo, Math.floor((c.dynMax ?? 1) * 1000) / 1000), piv = s.pv[1] = c.pivot || 1, out = { dyn: s.dyn, move: 0 };
      const side = x => x < piv * .999 ? -1 : 1, fineMax = (1 + GOV.rate) ** GOV.every - 1;
      s.load = s.load > 0 ? s.load + (raw - s.load) * (1 - Math.exp(-dt / GOV.tau)) : raw; // smoothing
      s.sLag += (s.dyn - s.sLag) * (1 - Math.exp(-dt / Math.max(GOV.tau, c.lag || GOV.tau))); // the scale as the (lagging) measurement still sees it
      const pred = s.pred = s.load * (s.dyn / s.sLag) ** 2, err = pred - GOV.target; // load predicted for the scale in use now (GPU time ∝ pixels)
      s.slow = s.slow > 0 ? s.slow + (pred - s.slow) * (1 - Math.exp(-dt / GOV.tauS)) : pred; const es = s.slow - GOV.target; // slow load for the held phase (swings of a few seconds average out)
      if (s.dyn > hi + 1e-6 || s.dyn < lo - 1e-6) { out.dyn = s.dyn = G.clamp(s.dyn, lo, hi); s.ch = s.t; return out; } // limits moved (window size / tier): clamp at once
      if (s.settle > 0) { s.settle -= dt; return out; }
      if (!s.act && Math.abs(err) > GOV.band) s.act = Math.sign(err); // hysteresis: start outside ±band …
      else if (s.act && (Math.abs(err) < GOV.inner || Math.sign(err) !== s.act)) { s.act = 0; if (s.acted) s.fine = 0; } // … stop inside ±inner (or on overshoot): the acquisition is over
      if (s.fine && s.act) s.acted = 1;
      if (s.fine && !s.acted && s.t - s.f0 >= GOV.fine) s.fine = 0; // nothing to do for 10 s
      if (s.fine && s.acted && s.t - s.f0 >= GOV.fine && s.t - s.ch >= 2) s.fine = 0; // 10 s and no step for 2 s (at a limit, or the crossing is used up)
      s.ob = s.fine ? 0 : run(s.ob, es, GOV.band, dt); s.obW = s.fine ? 0 : run(s.obW, es, GOV.wide, dt);
      let d = s.dyn, mx = GOV.rate, why = '';
      const safe = (p, L) => Math.abs(L * (p / s.dyn) ** 2 - GOV.target) <= GOV.band / 2; // snapping keeps the predicted load well inside the band (no snap → held step → snap cycle)
      if (s.fine) { mx = fineMax; if (s.act && s.t >= s.next) d = s.dyn * G.clamp(Math.sqrt(GOV.target / Math.max(pred, .02)), (1 - GOV.rate) ** GOV.every, 1 + fineMax); } // two steps per second compound to ≤ ±5 %
      else if (s.t - s.ch >= GOV.gap && s.t >= s.next) {
        if (Math.abs(s.obW) >= GOV.holdFor) acq(); // far off for 5 s (a much heavier / lighter scene): acquire again (fine steps from the next frame)
        else if (Math.abs(s.ob) >= GOV.holdFor && Math.abs(es) <= GOV.wide) { d = s.dyn * G.clamp(Math.sqrt(GOV.target / Math.max(s.slow, .02)), 1 - GOV.rate, 1 + GOV.rate); s.ob = 0; why = 'hold'; } // off for 5 s: one ≤ 5 % step (may cross the pivot)
        else for (const p of s.pv) if (s.dyn !== p && Math.abs(s.dyn / p - 1) < GOV.snap && p >= lo && p <= hi && safe(p, s.slow) && (side(p) === side(s.dyn) || s.cross > 0)) { d = p; why = 'snap'; break; } // left near 1 / the pivot after acquiring → exactly there
      }
      if (d !== s.dyn) {
        const up = d > s.dyn;
        if (up && c.upOk === false) d = s.dyn; // frame rate below the display rate (CPU bound or a bad timer): more pixels would not help
        else if (why !== 'snap') {
          d = grid(d, up);
          for (const p of s.pv) if ((p - s.dyn) * (up ? 1 : -1) > 0 && Math.abs(d / p - 1) < GOV.snap && Math.abs(p / s.dyn - 1) <= mx + 1e-9 && safe(p, s.fine ? pred : s.slow)) { d = p; break; } // approaching 1 / the pivot: snap onto it (within the rate limit)
          d = G.clamp(d, lo, hi);
          if (up ? d <= s.dyn : d >= s.dyn) d = s.dyn;
        }
        if (d !== s.dyn && side(d) !== side(s.dyn) && why !== 'hold') { if (s.cross > 0) s.cross--; else d = s.dyn; } // the pivot: once per acquisition (a held step comes after 5 s off the band anyway)
        if (d !== s.dyn && (Math.abs(d / s.dyn - 1) >= GOV.minStep || d === lo || d === hi || d === piv || d === 1)) { out.dyn = d; s.next = s.t + GOV.every + 1e-3; s.ch = s.t; s.slow *= (d / s.dyn) ** 2; } // steps > 0.5 s apart: any 1 s window holds ≤ 2
      }
      if (c.auto) {
        const top = s.dyn >= hi * (1 - GOV.minStep), bot = s.dyn <= lo * (1 + GOV.minStep), cap = Math.min(c.tierMax ?? 10, s.ceil);
        s.up = top && c.tier < cap && c.upOk !== false && pred * GOV.cost < GOV.target ? s.up + dt : 0; // upOk false = frame rate below the display rate (CPU bound): a heavier tier would not help
        s.dn = bot && c.tier > 1 && pred > GOV.target + GOV.band ? s.dn + dt : 0;
        if (s.t - s.last >= GOV.hold) {
          if (s.dn >= GOV.dnFor) { out.move = -1; s.ceil = c.tier - 1; } // never step back up past a tier that was too heavy (no oscillation)
          else if (s.up >= GOV.upFor) out.move = 1;
          if (out.move) { s.moves++; s.last = s.t; s.up = s.dn = 0; }
        }
      } else s.up = s.dn = 0;
      s.dyn = out.dyn;
      return out;
    };
    return s;
  };

  let el, stat, eng, low = 0, acc = 0, win = 0, tsw = 0, cool = 0, probe = 0, f2d = 0, lastNow = 0, t0 = 0, cpuMs = 0, cpuQ = 0, inj = null, glTs = 0, lastQ = 0, dynHold = 0;
  let tgt = 60, last = null, hold = 0, tsBad = 0, nores = 0, pa = 99, pw = 4; // FPS dyn-res (mod_gpu rules): tgt = target FPS · last = trial {f, d} · hold s · tsBad = timer mismatch seconds (checked every second in every mode, tsw) · nores = lowering did not help below 26 fps · pa / pw = probe spacing
  const ctl = mkGov();
  const RF = { w: new Float32Array(90), tmp: new Float32Array(90), n: 0, budget: 1000 / 60, hi: 0 }; // display refresh from rAF intervals: 10th percentile per 90 frames, snapped to common rates · faster → adopt · slower only when the GPU is clearly idle (a real frame cap, not a GPU-bound half rate)
  const RATES = [144, 120, 100, 90, 75, 72, 60, 50, 48, 30];
  const refresh = (iv, gms, cms) => {
    RF.w[RF.n++] = iv; if (RF.n < RF.w.length) return; RF.n = 0;
    RF.tmp.set(RF.w); RF.tmp.sort(); let p = RF.tmp[9];
    for (const hz of RATES) if (Math.abs(p * hz / 1000 - 1) < .07) { p = 1000 / hz; break; }
    p = G.clamp(p, 1000 / 144, 1000 / 24);
    if (p < RF.budget * .93) { RF.budget = p; RF.hi = 0; }
    else if (p > RF.budget * 1.07 && gms > 0 && gms < p * .5 && cms < p * .5) { if (++RF.hi >= 3) { RF.budget = p; RF.hi = 0; } } // GPU and main thread both idle half the frame → a real cap (vsync 30 Hz, battery saver), not a GPU / CPU bound
    else RF.hi = 0;
  };
  const sOf = (Q, dyn) => { // core3 G.resize maths: internal scale for preset Q at dyn · and the tier's supersample ceiling (pixel budget maxPx, ≤ 2× per axis, max texture size)
    const dpr = Math.min(devicePixelRatio || 1, Q.dprCap), cw = Math.max(16, Math.round(Math.max(1, innerWidth) * dpr)), ch = Math.max(16, Math.round(Math.max(1, innerHeight) * dpr)), mt = G.maxTex || 8192;
    const s1 = Math.min(Q.scale, Math.sqrt(Q.maxPx / (cw * ch)), mt / cw, mt / ch), top = Math.min(Math.max(s1, Math.sqrt(Q.maxPx / (cw * ch))), 2 * Math.max(1, Q.scale), mt / cw, mt / ch);
    return { s: s1 * dyn, s1, dynMax: Math.max(1, top / s1) };
  };
  const autoMax = () => Math.min(G.tierCap | 0 || 10, G.gpuInfo && G.gpuInfo.backend === 'webgl2' ? 6 : 10); // automatic tier ceiling for governor moves (touch 4 · WebGL2 6)
  const gov = G.gpuGov = { // GPU 75 % governor state (read-only for others) · on = steering now · mode 'gov' (GPU timing) | 'fps' (no timing / ?gpugov=0: mod_gpu FPS dyn-res + auto-downgrade) | 'off' (?step / ?dyn=0)
    on: false, target: GOV.target, scale: 1, tierMoves: 0, mode: 'off', src: '', load: 0, budget: RF.budget, hz: 60, ceil: 10, log: [], get clock() { return ctl.t; }, // clock = the governor's own seconds (frame dt ≤ 0.1 s each)
    inject(fn) { inj = typeof fn === 'function' ? fn : null; ctl.ext(G.dyn); return !!inj; }, // tests: fn({dyn, s, tier, frame, time}) → GPU ms of this frame (replaces the timer; still off under ?step)
    selfTest: o => selfTest(o), mkGov, GOV,
  };
  G.gpuLoad = 0; G.dynQ = 1; // G.dynQ = G.dyn = the held, quantised scale core3 applies (governor: 0.005 grid / exactly 1 or the pivot, changes only while acquiring or ≥ 5 s apart · FPS fallback: 0.1 grid, ≥ 5 s apart)
  const govOK = () => !step && G.params.get('dyn') !== '0' && gp !== '0' && (!navigator.webdriver || gp === '1' || !!inj); // ?step / ?dyn=0 / ?gpugov=0 → never · under webdriver (test suites) only with ?gpugov=1 or an injected timing source

  const setDyn = d => { if (d === G.dyn) return; G.dyn = G.dynQ = d; gov.scale = d; G.resize(); };
  const govMove = (dir, why) => { // automatic tier step by the governor: keep the internal resolution (dyn re-based on the new tier) · one per 8 s · logged
    const Q = G.Q, t = G.clamp(Q.tier + dir, 1, 10); if (t === Q.tier) return;
    const s = sOf(Q, G.dyn).s, N = G.TIERS[t - 1], n = sOf(N, 1);
    G.dyn = G.dynQ = gov.scale = Math.round(G.clamp(s / n.s1, GOV.dynMin, n.dynMax) * 1000) / 1000;
    gov.tierMoves++; gov.log.push({ t: +(performance.now() / 1000).toFixed(1), from: Q.tier, to: t, why }); if (gov.log.length > 12) gov.log.shift();
    G.gpuInfo.tier = TIERS[t - 1]; G.gpuInfo.auto = dir > 0 ? '↑' : '↓'; lastQ = t;
    G.setQuality(G.gpuInfo.tier, false);
    ctl.ext(G.dyn); ctl.last = ctl.t;
  };

  const paint = () => { // pill + detail texts (every 0.25 s from update, and at once on a tier change: F2 in a pause menu)
    if (!el) return;
    const Q = G.Q, T = G.targets, gi = G.gpuInfo, f = +G.fps, pct = Math.round(G.gpuLoad * 100);
    el.firstChild.innerHTML = `<i>${esc(gi.name)}</i><b class="t${Q.level}">${Q.name}</b> · ${f.toFixed(0)} FPS`;
    stat.textContent = `${Q.tier}/10 · ${G.qManual ? '수동' : '자동' + (gi.auto || '')} · ${T.w}×${T.h}${Math.abs(G.dyn - 1) > .004 ? ' (' + Math.round(G.dyn * 100) + '%)' : ''}${G.gpuMs ? ' · GPU ' + G.gpuMs.toFixed(1) + 'ms' : ''}${tgt < 55 ? ' · ≤' + tgt.toFixed(0) + 'fps' : ''}`;
    eng.textContent = [G.pool && G.pool.readout ? G.pool.readout() : '', gov.on ? `GPU ${pct}% → ${Math.round(GOV.target * 100)}%` : gov.mode === 'off' ? 'GPU —' : `GPU ${gov.src === 'est' ? '~' : ''}${pct}%`, gi.backend === 'webgl2' ? 'WebGL2' : 'WebGPU', 'three r' + T3.REVISION, gov.mode === 'gov' ? `${gov.hz}Hz` : ''].filter(Boolean).join(' · ');
  };

  G.gpu = { classify, score, tierOfScore, TIERS, BOUNDS, LEGACY, CASC, get fpsTarget() { return tgt; }, // same names as mod_gpu.js + CASC (per-cascade shadow size by tier)
    pick: q => G.mods.gpu.pick(q), get auto() { return !G.qManual; }, get tier() { return G.Q ? G.Q.tier : 0; }, get detected() { return G.gpuInfo ? G.gpuInfo.detN : 0; } };
  G.register('gpu', {
    async detect(A, R) { // core3 boot: (adapter | null, renderer) → G.gpuInfo · wrapped by mod_touch (mobile → Very Low) · also applies the §2.3 caps to the presets
      const be = R && R.backend || {}, wg = !!be.isWebGPUBackend, i = A && A.info || {};
      const vendor = (i.vendor || '').toLowerCase(), arch = i.architecture || '', gl = glName(wg ? null : be.gl);
      const same = !vendor || gl.toLowerCase().includes(vendor) || (vendor === 'amd' && /radeon|ati/i.test(gl)) || (vendor === 'google' && /swiftshader/i.test(gl));
      const desc = i.description && i.description.toLowerCase() !== vendor ? i.description : ''; // Safari: vendor / architecture / device / description are all 'apple' → no information
      const name = desc || (same && gl) || [vendor, arch, i.device].filter(Boolean).join(' ') || gl || '알 수 없는 GPU';
      const soft = !!(i.isFallbackAdapter || A && A.isFallbackAdapter || /swiftshader/i.test(arch) || score(name) === 0);
      let sc = soft ? 0 : score(name + ' ' + vendor + ' ' + arch);
      if (glSim && name === gl && sc > 1) sc = -1; // Firefox generation names: trust phones / integrated (≤ 1) only
      const apple = sc < 0 && (vendor === 'apple' || /^apple gpu$/i.test(gl) || (glSim && /^apple/i.test(gl))), mobile = apple && (G.os === 'ios' || navigator.maxTouchPoints > 1);
      if (mobile) sc = 1; // iPhone · iPad unknown Apple GPU → Very Low · Mac → bench, at most Medium
      const nameT = tierOfScore(sc);
      let b = { ms: 0, frames: [], score: 0, tier: 0, scale: 0 }, bErr = '';
      if (wg && be.device && (!soft && !step || G.params.get('bench') === '1') && G.params.get('bench') !== '0') try { b = await bench(R); } catch (e) { bErr = String(e && e.message || e).slice(0, 120); console.info('[SKW] GPU bench skipped:', bErr); }
      let t = nameT < 0 ? (b.tier > 0 ? Math.min(b.tier, 7) : wg ? 4 : 3) : b.score > 0 && b.score * 4 < sc ? Math.min(nameT, tierOfScore(Math.sqrt(sc * b.score))) : nameT; // name first · bench far below the name (power limit, battery saver) → geometric mean · unknown → bench (≤ High) · no bench → Medium (WebGL2: Medium Low)
      if (apple && !mobile) t = Math.min(t, 4);
      if (soft) t = 1;
      const discrete = sc >= 3 && DISC.test(name);
      if (!wg) t = Math.min(t, discrete ? 6 : 4); // §2.3 WebGL2: automatic start ≤ Medium (Medium Super for known discrete GPUs) · manual picks up to Ultra
      t = G.clamp(t, 1, 10);
      caps(wg);
      const lg = k => k > 0 ? LEGACY[G.TIERS[k - 1].level] : '?';
      const info = { name: soft && !/swiftshader|software/i.test(name) ? name + ' (소프트웨어)' : name, vendor, arch, tier: TIERS[t - 1], tierN: t, detN: t,
        nameTier: lg(nameT), benchTier: lg(b.tier), nameTierN: nameT, benchTierN: b.tier, nameScore: +sc.toFixed(2), benchScore: +(b.score || 0).toFixed(2),
        benchMs: +(b.ms || 0).toFixed(3), benchFrames: b.frames.map(x => +x.toFixed(2)), benchScale: b.scale || 0, backend: wg ? 'webgpu' : 'webgl2', glName: gl, discrete: +discrete };
      if (bErr) info.benchErr = bErr; if (apple) info.apple = 1; if (mobile) info.mobile = 1;
      console.info('[SKW] GPU 감지', info);
      return info;
    },
    init() { // #perf pill (GPU name · tier · FPS) → hover / click: detail + presets · F2 cycles Auto → Very Low → … → Ultra → Auto (and opens the detail for 3 s)
      G.css(`#perf{position:absolute;right:12px;top:12px;max-width:300px;text-align:right;font:11px/1.6 ui-monospace,monospace;color:#9cd;pointer-events:auto}
#perf>*{display:inline-block;padding:2px 11px;background:#012b;border:1px solid #3577;border-radius:12px}#perf .d{display:none;margin-top:5px;padding:8px 10px;border-radius:8px;text-align:left;overflow-wrap:anywhere}#perf:hover .d,#perf.op .d{display:block}
#perf>div:first-child{white-space:nowrap}#perf i{display:inline-block;max-width:13em;margin-right:.7em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom;font-style:normal;opacity:.75}@media(max-width:1100px){#perf i{display:none}}
#perf b{color:#fff}#perf .t0{color:#dde}#perf .t1{color:#8df}#perf .t2{color:#8f9}#perf .bt{display:grid;grid-template-columns:repeat(4,auto);gap:4px;margin-top:5px}#perf .e{opacity:.85}
#perf button{font:inherit;margin:0;padding:1px 6px;color:#9cd;background:#123;border:1px solid #357;border-radius:4px;cursor:pointer}#perf button.on{color:#012;background:#8df;border-color:#8df}`);
      el = G.el('div', { id: 'perf' });
      const g = G.gpuInfo, tn = k => k > 0 ? TIERS[k - 1] : '?';
      el.innerHTML = `<div title="그래픽 등급 · F2 순환"></div><div class="d"><b>${esc(g.name)}</b><div>이름 판별 ${tn(g.nameTierN)}${g.nameScore >= 0 ? ' (' + g.nameScore + ')' : ''} · 벤치마크 ${g.benchTierN > 0 ? tn(g.benchTierN) + ' (' + g.benchMs + 'ms)' : '—'}</div><div></div><div class="e"></div><div class="bt">`
        + ['자동', ...TIERS].map((t, k) => `<button data-q="${k ? t : ''}" title="${k ? k + ' · ' + t : '자동 감지'}">${k ? t.replace('Medium', 'Med') : t}</button>`).join('') + '</div></div>';
      const d = el.lastChild; stat = d.children[2]; eng = d.children[3];
      el.onclick = e => { const q = e.target.dataset.q; q !== undefined ? this.pick(q) : el.classList.toggle('op'); };
      addEventListener('keydown', e => { if (e.code !== 'F2') return; e.preventDefault(); this.pick(G.qManual ? TIERS[G.Q.tier] || '' : TIERS[0]); if (!el.classList.contains('op') || f2d) { el.classList.add('op'); f2d = performance.now() + 3000; } paint(); }); // F2 overlay: the detail opens for 3 s of wall time (unless the user opened it) · closed from compute, which also runs while paused
      const d0 = G.tierOf(g.tier); if (d0) g.detN = g.tierN = d0.tier; // detected tier after other modules changed it (mod_touch: mobile → Very Low) — 'Auto' never goes above it at boot
      const s = store(), sq = G.tierOf(s); if (!G.params.get('q') && sq) G.setQuality(sq.name, true); // keep the last manual pick (also old LOW / MEDIUM / HIGH values)
      const be = G.R && G.R.backend;
      if (be && be.isWebGLBackend && be.disjoint && govOK()) { be.trackTimestamp = true; G.tsOn = true; G.tsWhy = ''; glTs = 1; } // WebGL2 GPU timer: three's EXT_disjoint_timer_query_webgl2 pool (per pass) · core3's loop resolves it every 4th frame into G.gpuMs
      lastQ = G.Q.tier;
      gov.mode = step || G.params.get('dyn') === '0' ? 'off' : 'fps';
    },
    pick(q) { // q = '' (auto: back to the detected tier) | tier name · number · old name — saved (localStorage skw_q) and applied
      const p = q ? G.tierOf(q) : null; q = p ? p.name : '';
      store(q); low = 0; last = null; hold = 0; nores = 0; dynHold = 0; G.dyn = G.dynQ = gov.scale = 1; ctl.ext(1); // a pick starts a new acquisition
      if (!q) { G.gpuInfo.tier = TIERS[G.gpuInfo.detN - 1] || G.gpuInfo.tier; G.gpuInfo.auto = ''; ctl.ceil = 10; }
      G.setQuality(q || G.gpuInfo.tier, !!q);
    },
    onQuality() {
      for (const b of el.querySelectorAll('button')) b.className = (G.qManual ? b.dataset.q === G.Q.name : !b.dataset.q) ? 'on' : '';
      low = 0;
      if (G.Q.tier !== lastQ) { lastQ = G.Q.tier; ctl.ext(G.dyn); } // any tier change (pick · F2 · mod_touch raise · auto-downgrade · governor): measure again, acquire again, 8 s before the next governor move
      paint();
    },
    compute() {
      if (f2d && performance.now() >= f2d) { f2d = 0; el.classList.remove('op'); } // F2 overlay: 3 s of wall time (update stops while paused · dt follows timeK)
      if (gov.mode !== 'off' && !cpuQ) { cpuQ = 1; queueMicrotask(() => { cpuQ = 0; cpuMs = performance.now() - t0; }); } }, // CPU time of this frame = update start → end of the rAF callback (estimate source)
    update(dt) {
      const now = performance.now(), iv = lastNow > 0 ? now - lastNow : 0, vis = document.visibilityState === 'visible', f = +G.fps;
      lastNow = t0 = now;
      const off = step || G.params.get('dyn') === '0', rdt = Math.min(iv / 1000, .1);
      if (!off && vis && G.gpuMs > 0 && (tsw += rdt) >= 1) { // GPU timer sanity, every second in every mode: values that disagree with the frame interval for 5 s (> 2.5× the interval · slow but < 5 % of it) → G.tsOff → estimate → FPS method
        tsw = 0; const g = G.gpuMs, fi = 1000 / Math.max(f, 1);
        tsBad = g > fi * 2.5 + 2 || (f < 40 && g < Math.min(fi * .05, .5)) ? tsBad + 1 : 0;
        if (tsBad >= 5) { tsBad = 0; G.tsOff && G.tsOff(`gpu ${g.toFixed(2)}ms @ ${f.toFixed(0)}fps`); }
      }
      let src = 'est', ms = 0;
      if (off) src = '';
      else if (inj) { src = 'inject'; ms = +inj({ dyn: G.dyn, s: G.targets.s, tier: G.Q.tier, frame: G.frame, time: G.time }) || 0; }
      else if (G.tsOn && G.gpuMs > 0) { src = glTs ? 'tq' : 'ts'; ms = G.gpuMs; }
      else if (glTs && !G.tsOn && G.R && G.R.backend.trackTimestamp) { G.R.backend.trackTimestamp = false; glTs = 0; } // core3 turned a bad WebGL timer off: stop the queries too
      if (src === 'est' && iv > 0) ms = Math.max(0, iv - cpuMs); // no GPU timer: frame time − CPU time (an upper bound: includes vsync wait)
      if (!off && vis && iv > 0 && iv < 250) refresh(iv, src === 'est' ? 0 : ms, cpuMs);
      gov.budget = +RF.budget.toFixed(2); gov.hz = Math.round(1000 / RF.budget); gov.src = src;
      if (off) G.gpuLoad = 0; else { const lg = ms / RF.budget; G.gpuLoad += (G.clamp(lg, 0, 1) - G.gpuLoad) * (G.gpuLoad ? 1 - Math.exp(-rdt / GOV.tau) : 1); } gov.load = +G.gpuLoad.toFixed(3); // smoothed GPU busy fraction (0 under ?step)
      const pm = gov.mode; gov.mode = off ? 'off' : src !== 'est' && govOK() ? 'gov' : 'fps'; gov.on = gov.mode === 'gov'; gov.ceil = ctl.ceil;
      if (pm !== gov.mode && gov.mode === 'gov') ctl.ext(G.dyn); // governor (re)starts: measure, then acquire
      else if (pm === 'gov' && gov.mode === 'fps') { const d = Math.min(1, Math.round(G.dyn * 10) / 10); last = null; hold = 0; cool = 2; dynHold = 5; low = 0; if (d !== G.dyn) setDyn(d); } // timer lost mid-play (G.tsOff · inject(null)): onto the FPS method's 0.1 grid, ≤ 1, held 5 s
      if (gov.on && vis && rdt > 0) { // GPU 75 % governor
        const Q = G.Q, so = sOf(Q, G.dyn), r = ctl.step(rdt, ms, RF.budget, { auto: !G.qManual, tier: Q.tier, tierMax: autoMax(), upOk: src === 'inject' || f >= gov.hz * .85, dyn: G.dyn, dynMin: GOV.dynMin, dynMax: so.dynMax, pivot: so.s1 > 0 ? Math.round(1e3 / so.s1) / 1e3 : 1, lag: src === 'inject' ? GOV.tau : GOV.tau + 40 / Math.max(f, 10) });
        if (r.move) govMove(r.move, r.move > 0 ? 'surplus' : 'overload');
        else if (r.dyn !== G.dyn) setDyn(r.dyn);
      } else if (!off && (win += dt) >= 1 && vis) { // FPS dyn-res (mod_gpu rules; G.dyn in 0.1 steps, ≥ 5 s between changes except undoing a failed trial)
        win = 0; let k = 1; const g = G.gpuMs;
        tgt = f > tgt * 1.15 ? 60 : Math.min(60, Math.max(tgt, f)); // a frame cap went away (15 % faster than the target) → 60 again; a lower cap is found again by the trial below
        if (tgt >= 55) pw = 4; pa++; dynHold = Math.max(0, dynHold - 1);
        if (cool > 0) cool--;
        else if (G.tsOn && G.gpuMs > 0) { if (g > 13.6 || g < 9.8) k = G.clamp(Math.sqrt(11.7 / g), .75, 1.15); } // ?gpugov=0 with a GPU timer: mod_gpu's GPU-ms rule (11.7 ms)
        else { // FPS: lowering that does not lift FPS by 8 % = a frame cap or a CPU bound → undo, adopt that FPS as the target, rest 10 s · near the target try raising every 4 s (pw doubles when it fails, ≤ 64 s) · at 60 every 20 s
          const t = last; last = null;
          if (t && G.dyn < t.d && f < t.f * 1.08) { tgt = Math.max(t.f, f); hold = 10; G.dyn = G.dynQ = t.d; G.resize(); cool = 2; nores = f < 26; }
          else if (hold > 0) hold--;
          else if (f < tgt * .87) { last = { f, d: G.dyn }; k = .9; if (pa < 6) pw = Math.min(pw * 2, 64); }
          else if (++probe > (tgt < 55 && f >= tgt * .95 ? pw : 20)) { probe = 0; k = 1.08; pa = 0; }
        }
        if (k !== 1 && !dynHold) {
          const d = G.clamp(k < 1 ? Math.floor(G.dyn * k * 10 + 1e-6) / 10 : Math.ceil(G.dyn * k * 10 - 1e-6) / 10, .5, 1); // quantised to 0.1, at least one step in the k direction
          if (d !== G.dyn) { G.dyn = G.dynQ = gov.scale = d; G.resize(); cool = 2; dynHold = 5; } else if (k < 1) last = null; // cannot go lower: nothing to try
        } else if (k < 1) last = null;
      }
      if (gov.mode === 'fps') { // automatic downgrade (mod_gpu): 4 s below 47 % of the target at the lowest scale (or slow regardless of scale) → one tier down · never up (mod_touch has its own raise)
        low = !G.qManual && G.Q.tier > 1 && vis && (G.dyn < .56 ? f < tgt * .47 : nores && f < 26) ? low + dt : 0;
        if (low > 4) { low = 0; last = null; nores = 0; tgt = 60; G.dyn = G.dynQ = gov.scale = 1; G.gpuInfo.tier = TIERS[G.Q.tier - 2]; G.gpuInfo.auto = '↓'; G.setQuality(G.gpuInfo.tier, false); }
      } else if (gov.on && src !== 'inject') { // governor on, GPU not the limit but the frame rate collapsed (CPU bound): 6 s below 26 fps (and 47 % of the display rate) → one auto tier down (8 s spacing, never back up past it)
        low = !G.qManual && G.Q.tier > 1 && vis && f < Math.min(26, gov.hz * .47) && G.gpuLoad < GOV.target ? low + dt : 0;
        if (low > 6 && ctl.t - ctl.last >= GOV.hold) { low = 0; ctl.ceil = G.Q.tier - 1; govMove(-1, 'fps'); }
      }
      if ((acc += dt) < .25 && !f2d) return; acc = 0;
      paint();
    },
  });

  const selfTest = (o = {}) => { // headless governor test (no GPU): fake GPU timings through core3's timer path (EMA .1 every 4th frame) at 60 Hz → each case reports convergence, tier moves, scale rate, pivot crossings and how often the held scale changes
    const R = G.rng(o.seed || 7), FPS = 60, dt = 1 / FPS, B = 1000 / FPS;
    const run = c => {
      const g = mkGov(), piv = c.pivot || 1, side = x => x < piv * .999 ? -1 : 1, after = c.after ?? 15; let dyn = c.dyn0 || 1, tier = c.tier || 4, ema = 0, tIn = -1, maxRate = 0, changes = 0, cross = 0; const tiers = [tier], hist = [], loads = [];
      for (let f = 0, n = Math.round((c.secs || 20) * FPS); f < n; f++) {
        const t = f * dt, ms = c.ms(dyn, tier, t) * (1 + (c.noise || 0) * (R() - .5) * 2);
        if (!(f & 3)) ema = ema ? ema + (ms - ema) * .1 : ms;
        const r = g.step(dt, ema, B, { auto: !!c.auto, tier, tierMax: c.tierMax || 10, dyn, dynMin: .5, dynMax: c.dynMax || 1.5, pivot: piv, upOk: c.upOk, lag: GOV.tau + 40 / FPS });
        if (r.move) { tier += r.move; tiers.push(tier); g.ext(dyn); g.last = g.t; }
        else if (r.dyn !== dyn) { changes++; if (side(r.dyn) !== side(dyn)) cross++; hist.push([t, r.dyn / dyn]); dyn = r.dyn; }
        const L = c.ms(dyn, tier, t) / B; loads.push(L);
        const inB = Math.abs(L - GOV.target) <= GOV.band; if (inB && tIn < 0) tIn = t; else if (!inB) tIn = -1;
      }
      for (let i = 0; i < hist.length; i++) { let p = 1; for (let j = i; j < hist.length && hist[j][0] < hist[i][0] + 1 - 1e-9; j++) p *= hist[j][1]; maxRate = Math.max(maxRate, Math.abs(p - 1)); } // largest scale change inside any 1 s window
      let rev = 0; for (let i = 2; i < tiers.length; i++) if (Math.sign(tiers[i] - tiers[i - 1]) !== Math.sign(tiers[i - 1] - tiers[i - 2])) rev++;
      const L = loads[loads.length - 1], osc = rev > 1 || tiers.some((x, i) => i > 1 && tiers[i - 1] < tiers[i - 2] && x > tiers[i - 1]); // A→B→A→B or any step up after a step down
      const late = hist.filter(h => h[0] >= after), lt = loads.slice(-Math.min(loads.length >> 1, 60 * FPS)); let gap = 1e9; for (let i = 1; i < late.length; i++) gap = Math.min(gap, late[i][0] - late[i - 1][0]);
      const r = { name: c.name, tIn: tIn < 0 ? null : +tIn.toFixed(2), load: +L.toFixed(3), mean: +(lt.reduce((a, b) => a + b, 0) / lt.length).toFixed(3), dyn, tiers, moves: tiers.length - 1, changes, cross, late: late.length, gap: gap > 1e8 ? null : +gap.toFixed(2), maxRate: +(maxRate * 100).toFixed(1), osc }; // mean = load over the last half (≤ 60 s) · late / gap = scale changes after `after` s and their smallest spacing
      r.pass = !osc && r.maxRate <= GOV.rate * 100 + .01 && c.ok(r);
      return r;
    };
    const conv = r => r.tIn !== null && r.tIn <= 10, cost = t => 1.35 ** (t - 4);
    const cases = [
      { name: 'below → 0.75 (manual t4, 45 % at scale 1, supersample to 1.6)', tier: 4, dynMax: 1.6, ms: d => B * .45 * d * d, ok: r => conv(r) && r.moves === 0 },
      { name: 'above → 0.75 (manual t4, 130 % at scale 1)', tier: 4, ms: d => B * 1.3 * d * d, ok: r => conv(r) && r.moves === 0 },
      { name: 'below + noise ±10 % (auto t4, 55 %)', tier: 4, auto: 1, dynMax: 1.4, noise: .1, ms: d => B * .55 * d * d + .4, ok: r => conv(r) && r.moves === 0 && r.changes <= 40 },
      { name: 'above + fixed cost (auto t6, 110 % · 3 ms not resolution-bound)', tier: 6, auto: 1, ms: d => B * .92 * d * d + 3, ok: r => conv(r) && r.moves === 0 },
      { name: 'surplus at the top → auto tier up, no reversal (t3, 30 %, top 1.1)', tier: 3, auto: 1, dynMax: 1.1, secs: 60, ms: (d, t) => B * .3 * cost(t + 1) * d * d, ok: r => r.moves >= 1 && r.tiers.every((x, i) => !i || x > r.tiers[i - 1]) && r.load <= .8 },
      { name: 'overload at the bottom → auto tier down, no reversal (t6, 400 %)', tier: 6, auto: 1, secs: 60, ms: (d, t) => B * 4 * cost(t) / cost(6) * d * d, ok: r => r.moves >= 1 && r.tiers.every((x, i) => !i || x < r.tiers[i - 1]) && Math.abs(r.load - .75) <= .05 },
      { name: 'manual tier never moves (t7, 400 %)', tier: 7, secs: 30, ms: d => B * 4 * d * d, ok: r => r.moves === 0 && r.dyn === .5 },
      { name: 'next tier far heavier than predicted (×20) → one up, one down, then locked', tier: 3, auto: 1, dynMax: 1.1, secs: 90, ms: (d, tier) => B * .3 * (tier > 3 ? 20 : 1) * d * d, ok: r => r.moves === 2 && r.tiers.join() === '3,4,3' },
      { name: 'held: 75 % at scale 1 swinging ±15 %/7 s ±8 %/2.3 s + noise ±10 % (t7 1080p, 120 s) → ≤ 2 pivot crossings, after 15 s ≤ 2 changes ≥ 5 s apart', tier: 7, auto: 1, dynMax: 1.42, noise: .1, secs: 120, ms: (d, x, t) => B * .75 * (1 + .15 * Math.sin(t * 2 * Math.PI / 7) + .08 * Math.sin(t * 2 * Math.PI / 2.3)) * d * d, ok: r => r.cross <= 2 && r.late <= 2 && (r.gap === null || r.gap >= 5) && Math.abs(r.mean - .75) <= .05 && r.moves === 0 },
      { name: 'held: 69 % at scale 1 + noise (60 s) → one acquisition, then ≤ 1 held correction', tier: 7, dynMax: 1.42, noise: .1, secs: 60, ms: d => B * .69 * d * d, ok: r => r.changes <= 3 && r.late <= 1 && Math.abs(r.mean - .75) <= .05 },
      { name: 'load doubles at 40 s → acquires again, in band within 15 s, ≤ 1 crossing', tier: 7, dynMax: 1.42, noise: .05, secs: 75, after: 40, ms: (d, x, t) => B * (t < 40 ? .75 : 1.5) * d * d, ok: r => r.tIn !== null && r.tIn <= 55 && r.cross <= 1 && r.moves === 0 },
      { name: 'frame rate below the display rate (upOk false, 45 %): scale never rises, no tier up', tier: 4, auto: 1, upOk: false, dynMax: 1.6, secs: 30, ms: d => B * .45 * d * d, ok: r => r.changes === 0 && r.dyn === 1 && r.moves === 0 },
      { name: 'pivot 1.2 (tier scale .83, 53 % at 1): crosses it once, snaps onto it', tier: 3, dynMax: 1.4, pivot: 1.2, secs: 40, ms: d => B * .53 * d * d, ok: r => r.cross <= 1 && r.dyn === 1.2 && Math.abs(r.load - .75) <= .05 },
    ];
    const res = cases.map(run);
    return { pass: res.every(r => r.pass), target: GOV.target, band: GOV.band, cases: res };
  };
}
