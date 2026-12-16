'use strict';
{ // FX3 — G.fx on three r187: same API, tables and RNG stream as mod_fx.js (water kinds dropped) · WebGPU: TSL compute over storage buffers · WebGL2 or ?fxcpu=1: pool job fx.sim · volume sprites · muzzle cards · debris (fx.debris)
  const T3 = THREE3, TS = T3.TSL, U = G.U;
  const { Fn, If, uniform, uniformArray, float, vec2, vec3, vec4, select, mix, clamp, saturate, smoothstep, max, min, abs, sign, exp, pow, sqrt, length, normalize, cross, dot, sin, fwidth, floor, fract, round, texture, texture3D, varying, attribute, uv, positionGeometry, positionLocal, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cameraNear, cameraFar, instanceIndex, bufferAttribute, storage, viewportDepthTexture, perspectiveDepthToViewZ, screenUV } = TS;
  const R = G.rng(5), RC = G.rng(11), RD = G.rng(77), Z = [0, 0, 0], UP = [0, 1, 0], ST = [.03, 0, .05, .12, 0, 0, .012], E = [0, 0, 0], fp = [0, 0, 0], fv = [0, 0, 0], LC = [1, .5, .2], MLC = [1, .7, .35],
    TR = [[6, .05, .9, 1, 1, 0, 0, 900, 2]], TM = [[4, .05, .09, 3, 4.5, 0, 0, 0, .35], [1, 1, 1.6, .6, 3.5, 1.5, .2, 8, .25, .5]], C = [0, 0], W = [0, 0], AC = new Float32Array(32 + 256);
  const NG = 24000, NC = 8000, RS = 1024, NR = Math.ceil(NC / RS), DM = 256, DF = 20, HN = 32, CAP = 32, FT = +G.params.get('fxtest') || 0, CPUQ = G.params.get('fxcpu') === '1';
  const GRAV = [30, 0, -9.8, -9, 0, 0, -1], DRAG = [1.6, 0, .8, .9, 0, 0, 0], FADE = [1, 1.3, 1, .7, 2, 1.2, .15], GAIN = [1, 0, 2.5, 0, 40, 0, 14];
  let N = 0, NS = 0, NM = 0, gpu = false, A = null, Bv = null, Ks = null, Cc = null, die = new Float32Array(0), sf = null, aA, aB, aK, aC, geo = null, mesh = null, simNode = null, gDie = 0, gen = 1,
    tn = 0, ci = 0, fr = 0, KN = 1, KL = 1, KS = 1, KA = 1, vol = null, tf = 0, nJobs = 0, nUps = 0, said = 0;
  const mats = [], vnodes = [], simT = new Float64Array(NR), rDie = new Float64Array(NR), rLive = new Uint8Array(NR), rUp = new Uint8Array(NR), lastR = new Array(NR).fill(null), SA = [], SB = [], SK = [];
  const D = new Float32Array(DM * DF), dScr = new Float32Array(DM * DF), dsf = new Int32Array(DM), HG = new Float32Array(HN * 28);
  let sSeq = 1, dSeq = 1; // send sequence: a slot written after a job was sent carries a value >= that job's fs, so the job's (older) result never overwrites it (worker results land frames later)
  let DC = 64, di = 0, dT = 0, dEnd = 0, dLast = null, dGen = 1, hgN = 0, hgV = 0, hgSent = null, hgSV = -1, dMesh = null, dUp = 0, cMesh = null, cMi = null, cMat = null, cn = 0, cArt = 'none';
  const B = { // rows: [type, count|per second, life, size0, size1, random speed, radius, dir speed|inherit (neg = trail segment), intensity, shade, vertical flatten] · types 0 fire 1 smoke 2 sparks 4 flash/glow 6 tracer 7 debris 8 point light
    explosion: [[1, 34, 9, 4, 24, 5, 4, 40, .9, .05], [0, 30, 2.4, 3, 12, 24, 3, 12, 2, 1], [8, .05, 2.5, 0, 450, 0, 0, 0, 40], [2, 24, 1.5, 0, 0, 45, 2, 14], [4, .05, .2, 60, 80, 0, 0, 0, 1.5], [7, 3, 1.6, 0, 0, 42, 0, 16]],
    flash: [[1, 9, 3.5, 6, 16, 6, 4, 0, .5, .4], [0, 14, .75, 3, 8, 16, 2, 0, 1.4, .8], [2, 34, 1.2, 0, 0, 90, 1], [4, .05, .18, 70, 85, 0, 0, 0, 1.6], [7, 2, 1.5, 0, 0, 45]],
    launch: [[1, 10, 2, 2, 9, 14, 2, -4, .35, .7, .2], [0, 16, .4, 2.5, 5, 5, 1, 60, 2.5], [4, .05, .12, 18, 24], [8, 1, .5, 0, 200, 0, 0, 0, 40]],
    muzzle: [[1, 6, 2, 1.6, 7, 4, .5, 16, .4, .45], [0, 6, .15, 2.5, 5, 8, .3, 70, 2], [4, .05, .08, 10, 12]],
    hit: [[1, 3, 1.2, 1, 3.5, 3, .5, 0, .5, .35], [2, 18, .55, 0, 0, 38, .5, 12], [4, .05, .08, 6, 8, 0, 0, 0, .6]],
    smoke: [[1, 1, 3.2, 5, 14, 2, 2, 3, .6, .13]]
  }, T = {
    missile: [[1, 18, 4.5, .6, 18, 0, .3, -1, .7, .8], [0, 22, .12, 2.2, .8, 2, .3, .9, 1.8], [4, 0, 0, 7, 7, 0, 0, 0, .6]],
    jet: [[1, 12, 1.6, 1.2, 4, 0, .3, -1, .2, 1], [0, 16, .08, 1.3, .6, 1.5, .2, .92, 1.5], [4, 0, 0, 5, 5, 0, 0, 0, .4]],
    fire: [[1, 16, 9, 3.5, 22, 1.5, 3, 0, .9, .05], [0, 40, 1.4, 2.5, 10, 3, 7, 0, 2.2, .35], [2, 4, 1.4, 0, 0, 14, 4, 2.5], [4, 0, 0, 34, 34, 0, 0, 0, .1], [8, 5, .5, 0, 260, 0, 0, 0, 45]],
    stack: [[1, 5, 2.6, 2.2, 8, 1.2, 1, .5, .12, .34]],
    frag: [[1, 14, .9, .6, 2.2, 0, .2, -1, .4, .3], [4, 0, 0, 1.2, 1.2, 0, 0, 0, .12]]
  };
  const SIM = function (a) { // pool job fx.sim: one ring range on the CPU (port of the TSL compute) · a: {n, a (p,age), b (v,life), k (type, seed, shade, stretch), dt, t, wx, wy, wz, ts, fs, gen}
    const n = a.n, P = a.a, V = a.b, K = a.k, dt = a.dt, t = a.t, wz = a.wz, GR = [30, 0, -9.8, -9, 0, 0, -1], DR = [1.6, 0, .8, .9, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const o = i * 4, life = V[o + 3]; let age = P[o + 3]; if (!(age < life)) continue;
      const ty = K[o] | 0, sd = K[o + 1], sh = K[o + 2], st = K[o + 3]; let px = P[o], py = P[o + 1], pz = P[o + 2], vx = V[o], vy = V[o + 1], vz = V[o + 2];
      const sc = Math.min(.15 + py * .02, 1.4), w0 = a.wx * wz * sc, w1 = a.wy * wz * sc;
      if (ty === 1 && st > 0) { const m = Math.min(age, 1), x = px, y = py, z = pz; px += (w0 * m + Math.sin(y * .05 + t * .3) * 3.5 + Math.sin(z * .019 + y * .011) * 3) * dt; py += (.5 * m + Math.sin(z * .05 + t * .3) * 3.5 + Math.sin(x * .019 + z * .011) * 3) * dt; pz += (w1 * m + Math.sin(x * .05 + t * .3) * 3.5 + Math.sin(y * .019 + x * .011) * 3) * dt; }
      else {
        let ax, ay, az;
        if (ty === 1) { const up = (8.4 - 8 * sh) * (.7 + .6 * sd) * (1.15 - age / life); ax = (w0 - vx) * 2 + Math.sin(py * .12 + t) * 2; ay = (up - vy) * .9 + Math.sin(pz * .12 + t) * 2; az = (w1 - vz) * 2 + Math.sin(px * .12 + t) * 2; }
        else { const dr = DR[ty] || 0; ax = -vx * dr; ay = (GR[ty] || 0) - vy * dr; az = -vz * dr; }
        vx += ax * dt; vy += ay * dt; vz += az * dt; px += vx * dt; py += vy * dt; pz += vz * dt;
      }
      age += dt; if (ty === 2 && py < -1) age = life;
      P[o] = px; P[o + 1] = py; P[o + 2] = pz; P[o + 3] = age; V[o] = vx; V[o + 1] = vy; V[o + 2] = vz;
    }
    return { result: { n, a: P, b: V, ts: a.ts, fs: a.fs, gen: a.gen }, transfer: [P.buffer, V.buffer] };
  };
  const DEB = function (a) { // pool job fx.debris: chunks [p, life, v, size, quat, spin, smoke, group, rest, age, -] against 5×5 height grids per explosion (h: 32 × [x0, z0, cell, 25 heights])
    const d = a.d, H = a.h, n = a.n, dt = a.dt, k = Math.exp(-.08 * dt), hh = .5 * dt;
    const gh = (g, x, z) => { const o = g * 28, c = H[o + 2]; if (!(c > 0)) return -1e9; let u = (x - H[o]) / c + 2, v = (z - H[o + 1]) / c + 2; u = u < 0 ? 0 : u > 3.999 ? 3.999 : u; v = v < 0 ? 0 : v > 3.999 ? 3.999 : v; const i = u | 0, j = v | 0, fu = u - i, fw = v - j, b = o + 3 + j * 5 + i; return (H[b] * (1 - fu) + H[b + 1] * fu) * (1 - fw) + (H[b + 5] * (1 - fu) + H[b + 6] * fu) * fw; };
    for (let i = 0; i < n; i++) {
      const o = i * 20; if (!(d[o + 3] > 0)) continue;
      d[o + 3] -= dt; d[o + 18] += dt; if (d[o + 15] > 0) d[o + 15] -= dt;
      if (d[o + 17] > 0) continue;
      d[o + 5] -= 9.8 * dt; d[o + 4] *= k; d[o + 5] *= k; d[o + 6] *= k;
      d[o] += d[o + 4] * dt; d[o + 1] += d[o + 5] * dt; d[o + 2] += d[o + 6] * dt;
      const wx = d[o + 12], wy = d[o + 13], wz = d[o + 14], qx = d[o + 8], qy = d[o + 9], qz = d[o + 10], qw = d[o + 11];
      const nx = qx + hh * (wx * qw + wy * qz - wz * qy), ny = qy + hh * (wy * qw + wz * qx - wx * qz), nz = qz + hh * (wz * qw + wx * qy - wy * qx), nw = qw - hh * (wx * qx + wy * qy + wz * qz), l = 1 / (Math.hypot(nx, ny, nz, nw) || 1);
      d[o + 8] = nx * l; d[o + 9] = ny * l; d[o + 10] = nz * l; d[o + 11] = nw * l;
      const y0 = gh(d[o + 16] | 0, d[o], d[o + 2]) + d[o + 7] * .3;
      if (d[o + 1] < y0) { // ground: bounce, friction, spin damping, rest
        d[o + 1] = y0; d[o + 15] = 0; if (d[o + 5] < 0) d[o + 5] *= -.35; d[o + 4] *= .55; d[o + 6] *= .55; d[o + 12] *= .5; d[o + 13] *= .5; d[o + 14] *= .5;
        if (d[o + 5] < 1.2 && Math.hypot(d[o + 4], d[o + 6]) < 1.5) { d[o + 17] = 1; d[o + 4] = d[o + 5] = d[o + 6] = 0; }
      }
    }
    return { result: { d, n, ts: a.ts, fs: a.fs, gen: a.gen }, transfer: [d.buffer] };
  };
  const JOBS = { 'fx.sim': SIM, 'fx.debris': DEB };
  const job = (name, args, key) => { // G.pool.frame (inline + same frame under ?step / inline mode, else 1-frame latency) · no pool → inline here
    nJobs++; const P = G.pool;
    if (P && P.frame) return P.frame(name, args, null, key);
    const r = JOBS[name](args); return r && r.result || r;
  };
  const mark = (o, dd) => { const k = o / RS | 0; if (!(rDie[k] > G.time)) simT[k] = G.time - G.dt; if (dd > rDie[k]) rDie[k] = dd; rLive[k] = 1; };
  const group = (p, s) => { // explosion height grid (5×5) from G.fx.ground · G.tkwMap.ground · flat · ring of HN: the 31 later explosions put ≥ 3 / 5 / 9 chunks each (level 0 / 1 / 2) and so overwrite the whole chunk ring (DC 64 / 128 / 256) before a grid is reused
    const g = hgN = (hgN + 1) % HN, o = g * 28, c = Math.min(Math.max(10 * Math.sqrt(s), 6), 24), fx = G.fx, tm = G.tkwMap;
    for (let i = 0; i < DC; i++) { const q = i * DF; if (D[q + 3] > 0 && !(D[q + 17] > 0) && D[q + 16] === g) { D[q + 3] = 0; dsf[i] = dSeq; dUp = 1; } } // not reached by that count; a moving chunk still on the reused grid is retired (it would read another explosion's ground) · dsf: the job in flight cannot bring it back
    const fn = fx && typeof fx.ground === 'function' ? fx.ground : tm && tm.on && typeof tm.ground === 'function' ? tm.ground : null, flat = p[1] > 3 ? 0 : p[1] - .15;
    HG[o] = p[0]; HG[o + 1] = p[2]; HG[o + 2] = c;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { let h = flat; if (fn) { h = +fn(p[0] + (i - 2) * c, p[2] + (j - 2) * c); if (!isFinite(h)) h = flat; } HG[o + 3 + j * 5 + i] = h; }
    hgV++; return g;
  };
  const put = (px, py, pz, vx, vy, vz, sz, life, smk, grp) => { // one debris chunk (ring of DC)
    if (!(dEnd > G.time)) dT = G.time - G.dt;
    const c = di = (di + 1) % DC, o = c * DF, u1 = RD(), u2 = RD() * 6.283, u3 = RD() * 6.283, a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
    D[o] = px; D[o + 1] = py; D[o + 2] = pz; D[o + 3] = life; D[o + 4] = vx; D[o + 5] = vy; D[o + 6] = vz; D[o + 7] = sz;
    D[o + 8] = a * Math.sin(u2); D[o + 9] = a * Math.cos(u2); D[o + 10] = b * Math.sin(u3); D[o + 11] = b * Math.cos(u3);
    D[o + 12] = (RD() - .5) * 16; D[o + 13] = (RD() - .5) * 16; D[o + 14] = (RD() - .5) * 16; D[o + 15] = smk; D[o + 16] = grp; D[o + 17] = 0; D[o + 18] = 0; D[o + 19] = 0;
    dsf[c] = dSeq; dUp = 1; if (G.time + life > dEnd) dEnd = G.time + life;
  };
  const chunk = (p, w, d, u, s, l, grp) => { // smoking chunk (the old CPU debris: same velocity, smoke trail for l s) + small chunks per tier
    const q = Math.sqrt(s), lv = G.Q && G.Q.level || 0;
    put(p[0], p[1], p[2], E[0] * w + d[0] * u, E[1] * w + d[1] * u, E[2] * w + d[2] * u, .22 * q * (.7 + .6 * RD()), 7 + 3 * RD(), l, grp);
    for (let i = [2, 4, 8][lv] || 2; i--;) {
      const a = RD() * 6.283, y = .15 + .85 * RD(), h = Math.sqrt(1 - y * y), sp = (6 + 22 * RD()) * q;
      put(p[0], p[1] + .2, p[2], Math.cos(a) * h * sp + d[0] * u * .3, y * sp + d[1] * u * .3, Math.sin(a) * h * sp + d[2] * u * .3, (.05 + .14 * RD()) * q, 5 + 4 * RD(), 0, grp);
    }
  };
  const run = (rows, p, d, v, s, td) => { // d direction (trail: velocity), v extra velocity, s size scale, td trail dt (burst 0) — spawn logic and R() order exactly as mod_fx.js
    for (let ri = 0; rows && ri < rows.length; ri++) {
      const r = rows[ri], ty = r[0], life = r[2], vr = r[5] || 0, pr = r[6] || 0, vd = r[7] || 0, q = ty == 2 || ty == 3 ? Math.sqrt(s) : s,
        seg = td && vd < 0, lv = seg ? .1 : .3, gw = td && ty == 4, lo = seg && d[1] > 99 && p[1] < 40 ? .4 + p[1] / 70 : 1;
      let n = gw ? 1 : r[1] * (ty > 3 ? 1 : KN) * (td || s) + (td ? r[11] || 0 : .99), sl = 0, grp = -1;
      if (seg) { n = (AC[ci] += td) * r[1] * KN; if (n >= 1) { sl = AC[ci] / (n | 0); AC[ci] = 0; } }
      else if (td) r[11] = n % 1;
      n |= 0;
      for (let i = 0; i < n && N; i++) {
        const a = R() * 6.283, y = R() * 2 - 1, h = Math.sqrt(1 - y * y), k = pr * s * R(), uf = ty > 3 ? 1 : 1 - (td ? .15 : .8) * R(),
          w = seg ? 0 : vr * q * (.3 + .7 * R()) * (ty == 3 ? 1.7 - 1.5 * uf : 1), u = seg ? sl : vd * q * uf, f = gw ? 0 : seg ? (i + .5) * sl : (i + R()) / n * td,
          l = gw ? td * .5 : life * lo * (td && life > 1.5 ? KL : 1) * (1 - lv + 2 * lv * R()),
          g = s * (ty > 3 ? 1 : KS) * (seg ? .9 + .2 * R() : ty > 3 ? .6 + .8 * R() : .5 + R());
        if (ty > 7) { // point light: pulled toward the camera, flicker
          const cp = G.cam.pos, kk = 14 / Math.hypot(cp[0] - p[0], cp[1] - p[1], cp[2] - p[2]);
          for (let j = 0; j < 3; j++) E[j] = p[j] + (cp[j] - p[j]) * kk;
          E[1] += 6; G.addLight(E, LC, r[8] * s * (.5 + R()), r[4], l); continue;
        }
        E[0] = Math.cos(a) * h; E[1] = y * (r[10] || 1); E[2] = Math.sin(a) * h;
        if (ty > 6) { if (grp < 0) grp = group(p, s); chunk(p, w, d, u, s, l, grp); continue; }
        const c = +(l >= .5), b = c * NS, m = c ? N - NS : NS, o = b + C[c], o4 = o * 4; // short-lived particles: separate ring
        for (let j = 0; j < 3; j++) { A[o4 + j] = p[j] + E[j] * k - v[j] * f * (seg ? 1 : 1 - u); Bv[o4 + j] = d[j] * u + E[j] * w + (td ? 0 : v[j]); }
        A[o4 + 3] = gw ? -td : f; Bv[o4 + 3] = l; Ks[o4] = r[3] * g; Ks[o4 + 1] = r[4] * g; Ks[o4 + 2] = ty; Ks[o4 + 3] = R(); Cc[o4] = r[9] || 0; Cc[o4 + 1] = (r[8] || 1) * KA * (ty == 1 && !td ? 1.5 - uf : 1); Cc[o4 + 2] = seg ? 1 : ST[ty];
        Cc[o4 + 3] = E[0] * G.sun.dir[0] + E[1] * G.sun.dir[1] + E[2] * G.sun.dir[2];
        const dd = die[o] = G.time + l; sf[o] = sSeq; if (dd > gDie) gDie = dd; if (!gpu) mark(o, dd);
        C[c] = (C[c] + 1) % m; W[c]++;
      }
    }
  };
  const cm = new T3.Matrix4(), cx = new T3.Vector3(), cy = new T3.Vector3(), cz = new T3.Vector3(), dp = new T3.Vector3(), dq = new T3.Quaternion(), ds = new T3.Vector3(), M0 = new T3.Matrix4().makeScale(0, 0, 0);
  const muzzle = (p, d, s) => { // 3 crossed cards (common/muzzle_cards or procedural) along the shot + a short light pulse
    if (!cMesh) return;
    const k = Math.min(Math.max(s / .025, .4), 24), c = cn = (cn + 1) % CAP, ph = RC() * 6.283;
    cz.set(d[0], d[1], d[2]); if (cz.lengthSq() < 1e-8) cz.set(0, 1, 0); cz.normalize();
    cx.set(0, 1, 0); if (Math.abs(cz.y) > .95) cx.set(1, 0, 0); cx.cross(cz).normalize(); cy.crossVectors(cz, cx);
    const co = Math.cos(ph), si = Math.sin(ph), x0 = cx.x * co + cy.x * si, x1 = cx.y * co + cy.y * si, x2 = cx.z * co + cy.z * si;
    cx.set(x0, x1, x2); cy.crossVectors(cz, cx);
    cm.set(cx.x * k, cy.x * k, cz.x * k, p[0], cx.y * k, cy.y * k, cz.y * k, p[1], cx.z * k, cy.z * k, cz.z * k, p[2], 0, 0, 0, 1);
    cMesh.setMatrixAt(c, cm); cMesh.instanceMatrix.needsUpdate = true;
    const o = c * 4, mi = cMi.array; mi[o] = RC() * 3 | 0; mi[o + 1] = G.time; mi[o + 2] = .045 + .025 * RC(); mi[o + 3] = .8 + .5 * RC(); cMi.needsUpdate = true;
    const lk = Math.sqrt(Math.min(k, 16)), Ls = G.lights, lf = .05 + Math.max(G.dt || 0, 0), g = lf / .05; G.addLight(p, MLC, 1.1 * lk * g * g, 4 * lk, lf); // syncLights decays a light before its first render: the life covers this tick (dt ≤ .05 live, .05 in STEP), so the pulse is first drawn at 1.1·√k (the callers' own 2.5 / 50 ms light at 60 fps) and fades over 50 ms at any frame rate
    const L = Ls[Ls.length - 1]; if (L && L.rgb === MLC) L.fx = 1;
  };
  G.fx = {
    burst(kind, p, o) {
      run(B[kind], p, o && o.dir || UP, o && o.vel || Z, o && o.size || 1, 0);
      if (kind === 'muzzle' && !(o && o.vel)) muzzle(p, o && o.dir || UP, o && o.size || 1); // a muzzle burst with vel is a stove / chimney flame: no cards, no light
    },
    trail(p, v, kind, dt) { if (fr != G.frame) { fr = G.frame; ci = 0; } ci = (ci + 1) % 32; dt > 0 && run(T[kind], p, v, v, 1, dt); },
    tracer(p, d, sp = 900, ld = 0) { // ld: time already flown · start and brightness spread per round
      TR[0][7] = sp;
      for (let i = sp > 999 && KN > .3 ? 2 : 1; i--;) {
        const k = sp * (ld + .04 * R()); TR[0][8] = .4 + 3 * R() * R();
        for (let j = 0; j < 3; j++) fp[j] = p[j] + d[j] * k;
        run(TR, fp, d, Z, 1, 0);
      }
      tn++ % 2 || run(TM, p, d, Z, 1, 0);
    },
    get alive() { let n = 0; for (let i = 0; i < N; i++) n += die[i] > G.time; return n; },
    ground: null, // (x, z) → ground height for debris · null: G.tkwMap.ground when on, else flat
    setMRT(node) { for (const m of [...mats, cMat]) if (m) { m.mrtNode = node || null; m.needsUpdate = true; } }, // post3: MRT override for the transparent fx materials (call at setQuality / segment start)
    async count() { // particles still alive in the simulated state (GPU: buffer readback) · tests only
      if (!A) return 0; let a = A, b = Bv;
      if (gpu && G.R && G.R.getArrayBufferAsync) { a = new Float32Array(await G.R.getArrayBufferAsync(aA)); b = new Float32Array(await G.R.getArrayBufferAsync(aB)); }
      let n = 0; for (let i = 0; i < N; i++) n += a[i * 4 + 3] < b[i * 4 + 3]; return n;
    },
    get stats() {
      let sim = -1, deb = 0; if (!gpu && A) { sim = 0; for (let i = 0; i < N; i++) sim += A[i * 4 + 3] < Bv[i * 4 + 3]; }
      for (let c = 0; c < DC; c++) deb += D[c * DF + 3] > 0;
      return { path: gpu ? 'gpu' : 'cpu', N, alive: this.alive, sim, debris: deb, DC, cards: cArt, jobs: nJobs, uploads: nUps, vol: vol && vol.image ? vol.image.width : 0 };
    }
  };
  const pick = (ty, a) => { let r = float(a[0]); for (let i = 1; i < a.length; i++) r = select(ty.greaterThan(i - .5), float(a[i]), r); return r; };
  const uPix = uniform(.002), uSun = uniform(new T3.Vector3(0, 1, 0)), uDt = uniform(0), uGs = uniform(1), uSunV = uniform(1);
  const uLP = uniformArray([0, 1, 2, 3].map(() => new T3.Vector4(0, -1e5, 0, 0)), 'vec4'), uLC = uniformArray([0, 1, 2, 3].map(() => new T3.Vector4()), 'vec4');
  const n3 = p => { const t = texture3D(vol, p.mul(.25), float(0)); vnodes.push(t); return t.r.sub(.48).mul(1.7).add(.5); }; // pool noise3 (4 cells per tile) remapped to the old value-noise contrast
  const skyBase = rd => { // atmosphere colour without clouds / sun disc (port of the old skyBase) from the real sun direction
    const s = uSun, mu = max(dot(rd, s), 0), h = max(rd.y, 0), day = smoothstep(-.12, .25, s.y), gold = smoothstep(0, .42, s.y);
    const zen = mix(vec3(.012, .02, .05), vec3(.07, .2, .52), day), hor = mix(vec3(.62, .3, .14), vec3(.5, .64, .8), gold).mul(mix(.2, 1, day));
    const warm = mix(vec3(1, .42, .13), vec3(1, .86, .68), gold), c = mix(hor, zen, pow(h, .42)).add(warm.mul(pow(mu, 6).mul(.22).add(pow(mu, 48).mul(.5))).mul(day.mul(.75).add(.25)));
    return mix(c, hor.mul(1.04), U.haze.mul(exp(h.mul(-7))));
  };
  const fogIn = P => { // in-scatter of the old fogAt (per-channel extinction, height falloff)
    const v = P.sub(cameraPosition), d = max(length(v), 1e-3), rd = v.div(d), dy = rd.y.mul(d).div(1200);
    const hf = exp(max(cameraPosition.y, 0).div(-1200)).mul(select(abs(dy).lessThan(1e-3), dy.mul(-.5).add(1), exp(dy.negate()).oneMinus().div(dy)));
    const Tt = exp(vec3(.8, 1, 1.3).mul(U.fogDen.mul(U.haze.mul(2).add(1)).mul(d).mul(hf)).negate());
    return skyBase(normalize(vec3(rd.x, abs(rd.y).mul(.25).add(.015), rd.z))).mul(Tt.oneMinus());
  };
  let dCopy = null;
  const depthCopy = () => { if (!dCopy) { dCopy = new T3.DepthTexture(1, 1); dCopy.type = G.R && G.R.reversedDepthBuffer ? T3.FloatType : T3.UnsignedIntType; dCopy.name = 'fx3.depth'; } return dCopy; }; // scene depth copy in the framebuffer's own format (reversed depth → depth32float)
  const premul = m => { m.blending = T3.CustomBlending; m.blendEquation = m.blendEquationAlpha = T3.AddEquation; m.blendSrc = m.blendSrcAlpha = T3.OneFactor; m.blendDst = m.blendDstAlpha = T3.OneMinusSrcAlphaFactor; m.premultipliedAlpha = false; m.transparent = true; m.depthWrite = false; m.fog = false; m.lights = false; m.side = T3.DoubleSide; };
  const mkMat = soft => { // one instanced quad: billboard · velocity capsule · pixel-width lines · eroded volume sprites (fire ramp, lit smoke) · premultiplied
    const m = new T3.MeshBasicNodeMaterial(); m.name = soft ? 'fx3.soft' : 'fx3'; premul(m);
    const ia = bufferAttribute(aA, 'vec4'), ib = bufferAttribute(aB, 'vec4'), is = bufferAttribute(aK, 'vec4'), ic = bufferAttribute(aC, 'vec4'), qd = positionGeometry.xy;
    const pa = ia.xyz, age = ia.w, vel = ib.xyz, life = ib.w, ty = is.z, seed = is.w, shade = ic.x, str = ic.z;
    const alive = age.lessThan(life), t = max(age, 0).div(max(life, 1e-4)), cap = str.greaterThan(0), sg = ty.equal(1).and(cap), ln = ty.equal(2).or(ty.equal(6)), gl = ty.equal(4), tr6 = ty.equal(6);
    const cv = cameraPosition.sub(pa), dist = max(length(cv), 1e-3), f = cv.div(dist), px = max(cameraViewMatrix.mul(vec4(pa, 1)).z.negate(), .1).mul(uPix); // px: one pixel in metres at the particle
    const sz0 = min(mix(is.x, is.y, select(sg, t, sqrt(t))), dist.mul(.3)), r0 = normalize(cross(vec3(0, 1, 0), f).add(1e-5)), u0 = cross(f, r0);
    const sp = length(vel).add(.01), an = vel.div(sp), pp = an.sub(f.mul(dot(an, f))), hl0 = sp.mul(str).mul(length(pp)), uC = normalize(pp.add(u0.mul(.001))), rC = cross(uC, f); // velocity capsule: axis projected on screen
    const lnSz = px.mul(select(tr6, float(4), float(2.5))), lnHl = min(hl0, px.mul(select(tr6, float(14), float(3)))), lnEn = clamp(float(150).div(dist), .3, 1); // lines: width 2.5 / 4 px, length cap
    const vw = max(sz0, px.mul(2)), vEn = max(sz0.div(vw), .3), vHl = select(sg, hl0, min(hl0, vw.mul(3)));
    const szC = select(ln, lnSz, vw), gw = max(sz0, px.mul(7));
    const sz = select(cap, szC, select(gl, gw, sz0)), en = select(cap, select(ln, lnEn, vEn), select(gl, max(sz0.div(gw), .5), float(1)));
    const len = select(cap, select(ln, lnHl, vHl).div(szC).add(1), float(1)), rr = select(cap, rC, r0), uu = select(cap, uC, u0);
    const wp = pa.add(rr.mul(qd.x).add(uu.mul(qd.y.mul(len))).mul(sz)), wq = select(ty.greaterThan(3), cameraPosition.add(wp.sub(cameraPosition).div(1.3)), wp); // glows and tracers: depth pulled toward the camera (same screen point)
    m.vertexNode = select(alive, cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(wq, 1)), vec4(0, 0, 2, 1));
    const tr = exp(dist.negate().mul(U.fogDen).mul(U.haze.mul(2).add(1))), A = ic.y.mul(pow(max(t.oneMinus(), 1e-6), pick(ty, FADE))).mul(en).mul(smoothstep(.5, 2, dist.div(sz)));
    const alb = select(ty.equal(0), float(.06), select(ty.equal(1), shade.mul(seed.mul(.4).add(.8)), float(1)));
    let pl = vec3(0, 0, 0);
    for (let j = 0; j < 4; j++) { const L = uLP.element(j), q = max(float(1).sub(length(L.xyz.sub(pa)).div(max(L.w.mul(.2), 1))), 0); pl = pl.add(uLC.element(j).xyz.mul(q.mul(q))); } // nearest point lights: fire glow at the base of the smoke
    const sn = U.sunCol.mul(tr).mul(uSunV);
    const cV = vec4(sn.mul(max(alb, .11)).mul(ic.w.mul(.3).add(.7)), A.mul(smoothstep(0, select(sg, float(.004), float(.08)), t)));
    const cL = vec4(select(ty.greaterThan(3), vec3(1, .6, .3), vec3(1, .3, .06)).mul(pick(ty, GAIN)).mul(tr), A);
    const dd = skyBase(vec3(0, .25, 0)).mul(alb).mul(tr), sgf = select(sg, float(1), float(0));
    const ee = pl.mul(alb.mul(.25).add(.035)).add(vec3(1, .45, .15).mul(exp(age.mul(-5)).mul(3).mul(sgf))).mul(tr).add(skyBase(f.negate()).mul(alb.mul(shade).mul(tr).mul(1.3).mul(saturate(dist.div(500).sub(.4))))).add(fogIn(pa));
    const sdir = U.sunDir, vZ = cameraViewMatrix.mul(vec4(wp, 1)).z;
    const v0 = varying(vec4(qd.x, qd.y, len, t)), v1 = varying(select(ln.or(gl), cL, cV)), v2 = varying(vec4(dd, uu.y)), v3 = varying(vec4(ee, tr));
    const lc = varying(select(ty.equal(1).and(sg.not()).and(is.y.lessThan(8)), float(1), float(0))); // small smoke (< .8 noise cells at full size: muzzle / hit puffs): noise in sprite space, else world space
    const v4 = varying(vec4(ty, seed, sz, vZ)), v5 = varying(vec4(dot(sdir, rr), dot(sdir, uu), dot(sdir, f), shade)), v6 = varying(vec4(wp, rr.y));
    const uq = v0.xy, L = v0.z, tt = v0.w, AA = v1.w, fw = fwidth(uq.x).toVar(), tyF = round(v4.x), sgF = tyF.equal(1).and(L.greaterThan(1.0001)), isFire = tyF.equal(0);
    const y = uq.y.mul(L), uvc = vec2(uq.x, select(sgF, float(0), sign(y).mul(max(abs(y).sub(L).add(1), 0)))), r2 = dot(uvc, uvc), mm = max(r2.oneMinus(), 0); // capsule coordinates (trail segments: cross-section only)
    const h = uq.y.mul(.5).add(.5), x = uq.x.div(h.mul(.8).add(.2)), x2 = x.mul(x); // sparks and tracers: teardrop (bright head → thin tail), tracer = white-hot core + orange halo
    const lineP = select(tyF.equal(6), vec3(1, 1.4, 2.2).mul(exp(x2.mul(-16))).add(exp(x2.mul(-3)).mul(.15)), vec3(exp(x2.mul(-5))));
    const lineO = vec4(v1.xyz.mul(AA).mul(h.mul(h)).mul(smoothstep(1, .75, h)).mul(max(x2.oneMinus(), 0)).mul(lineP), 0);
    const glowO = vec4(v1.xyz.mul(AA).mul(mm.mul(mm)).mul(exp(r2.mul(-40)).add(exp(r2.mul(-8)).mul(.04)).add(.006)), 0); // monotonic falloff, no ring
    const sfo = soft ? saturate(v4.w.sub(perspectiveDepthToViewZ(viewportDepthTexture(screenUV, null, depthCopy()), cameraNear, cameraFar)).div(v4.z.mul(.5))) : float(1); // soft particles (t >= 5): fade where the scene is close behind
    const fq = select(sgF, vec4(.2, .2, .2, 0), select(isFire, vec4(.22, .1, .22, 14), vec4(.1, .1, .1, 4))), wd = U.wind.xy.mul(U.wind.z.mul(.6).mul(select(tyF.equal(1), float(1), float(0))));
    const loc = lc.greaterThan(.5), Pl = vec3(uq.x, y, v4.y.mul(37)).mul(1.3).add(vec3(0, U.time.mul(-.35), U.time.mul(.2))); // sprite space: ≈ 1.3 cells across the radius, slow churn, seed offset
    const Pw = select(loc, Pl, v6.xyz.sub(vec3(wd.x, fq.w, wd.y).mul(U.time)).mul(fq.xyz)), ro = fw.mul(select(loc, float(1.3), v4.z.mul(fq.x))), n1 = n3(Pw).toVar(), n2 = n3(Pw.mul(2.7).add(9)); // ro: noise cells per pixel → fine octave fades out
    const n = saturate(mix(.5, n1, saturate(ro.mul(-2).add(1.5))).mul(.5).add(mix(.5, n2, saturate(ro.mul(-5.4).add(1.5))).mul(.5)).mul(1.7).sub(.35)).toVar(); // the noise volume erodes the soft mask: overlapping sprites erode as one mass
    const al = smoothstep(0, .22, mm.mul(mm).sub(n.mul(tt.mul(.55).add(.55)).mul(select(sgF, float(.6), float(1))))).toVar();
    const hF = smoothstep(0, .5, mm).mul(saturate(float(1.16).sub(n.mul(1.3)).sub(tt.mul(1.5)))).mul(min(AA, 1)); // fire: noise flame × youth → temperature ramp, soot when cooling
    const af = smoothstep(0, .4, hF).mul(.5), a0 = al.mul(min(AA.mul(v5.w), 1)).mul(smoothstep(.2, .7, tt)).mul(.5), soot = v1.xyz.mul(.5).add(v2.xyz).add(v3.xyz);
    const ramp = vec3(1, .2, .03).mul(hF.mul(1.5)).add(vec3(1, .55, .1).mul(hF.mul(hF).mul(4))).add(vec3(.9, .85, .5).mul(pow(hF, 4).mul(5)));
    const fireO = vec4(ramp.mul(v3.w).add(soot.mul(a0).mul(af.oneMinus())).mul(sfo), max(af, a0).mul(sfo));
    const gs = n3(Pw.add(sdir.mul(.3))).sub(n1).mul(5).mul(uGs), sd = dot(uvc, v5.xy); // density gradient toward the sun → lit / shadowed lumps (self-shadow)
    const lit = saturate(select(sgF, uq.x.mul(v5.x).mul(1.4), sd).mul(.55).add(.3).add(gs)).add(float(1.2).sub(al).mul(saturate(v5.z.negate())).mul(.4)); // sun side + back-lit rim
    const col = v1.xyz.mul(lit).add(v2.xyz.mul(dot(uvc, vec2(v6.w, v2.w)).mul(.4).add(.6)).mul(float(1.2).sub(n.mul(.5)))).add(v3.xyz.mul(float(1.5).sub(n)));
    const a2 = float(1).sub(exp(al.negate().mul(min(AA, 1)).mul(select(sgF, float(2.2).mul(float(1).sub(smoothstep(0, 1, abs(y).div(max(L.sub(1), .01))))), float(1.1))))).mul(sfo); // optical depth: segment windows sum to 1 with their neighbours
    m.outputNode = select(tyF.equal(2).or(tyF.equal(6)), lineO, select(tyF.equal(4), glowO, select(isFire, fireO, vec4(col.mul(a2), a2))));
    return m;
  };
  const mkSim = () => { // TSL compute: port of the old cs() over the storage buffers
    const sA = storage(aA, 'vec4', NM), sB = storage(aB, 'vec4', NM), sK = storage(aK, 'vec4', NM).toReadOnly(), sC = storage(aC, 'vec4', NM).toReadOnly();
    return Fn(() => {
      const i = instanceIndex, a = sA.element(i), b = sB.element(i), s = sK.element(i), c = sC.element(i), age = a.w.toVar(), life = b.w.toVar();
      If(age.lessThan(life), () => {
        const p = a.xyz.toVar(), v = b.xyz.toVar(), ty = s.z.toVar(), dt = uDt, tm = U.time;
        const w = U.wind.xy.mul(U.wind.z).mul(min(p.y.mul(.02).add(.15), 1.4)).toVar(); // wind shear: columns lean
        const acc = vec3(0, pick(ty, GRAV), 0).sub(v.mul(pick(ty, DRAG))).toVar();
        If(ty.equal(1), () => { acc.assign(vec3(w.x, float(8.4).sub(c.x.mul(8)).mul(s.w.mul(.6).add(.7)).mul(float(1.15).sub(age.div(life))), w.y).sub(v).mul(vec3(2, .9, 2)).add(sin(p.yzx.mul(.12).add(tm)).mul(2))); });
        If(ty.equal(1).and(c.z.greaterThan(0)), () => { // trail segment: wind + spatially coherent turbulence
          p.addAssign(vec3(w.x, .5, w.y).mul(min(age, 1)).add(sin(p.yzx.mul(.05).add(tm.mul(.3))).mul(3.5)).add(sin(p.zxy.mul(.019).add(p.yzx.mul(.011))).mul(3)).mul(dt));
        }).Else(() => { v.addAssign(acc.mul(dt)); p.addAssign(v.mul(dt)); });
        age.addAssign(dt);
        If(ty.equal(2).and(p.y.lessThan(-1)), () => { age.assign(life); });
        sA.element(i).assign(vec4(p, age)); sB.element(i).assign(vec4(v, life));
      });
    })().compute(NM);
  };
  const cardGeo = () => { // muzzle_cards: 3 stars (front quad + 2 crossed side quads), muzzle frame (+Z = shot), rifle size · baked from the glb when present
    const P = [], UVs = [], V = [], I = [];
    const quad = (pts, uvs, vi) => { const b = P.length / 3; for (let i = 0; i < 4; i++) { P.push(...pts[i]); UVs.push(...uvs[i]); V.push(vi); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const cells = [[0, .5], [.5, .5], [0, 0]], e = .004, cu = (o, u, v) => [o[0] + e + u * (.5 - 2 * e), o[1] + e + v * (.5 - 2 * e)];
    let glb = null, map = null;
    try {
      const g = G.assets && G.assets.gltf && G.assets.gltf('common/muzzle_cards');
      if (g && g.scene) {
        g.scene.updateMatrixWorld(true); const v3 = new T3.Vector3();
        for (let i = 0; i < 3; i++) {
          const nd = g.nodes && g.nodes.get('star' + i); let ms = null; (nd || g.scene).traverse(x => { if (!ms && x.isMesh && (nd || x.name === 'star' + i + '_mesh')) ms = x; });
          if (!ms) throw new Error('star' + i);
          const ge = ms.geometry, pa = ge.getAttribute('position'), ua = ge.getAttribute('uv'), ix = ge.index, b = P.length / 3;
          for (let j = 0; j < pa.count; j++) { v3.set(pa.getX(j), pa.getY(j), pa.getZ(j)).applyMatrix4(ms.matrixWorld); P.push(v3.x, v3.y, v3.z); UVs.push(ua ? ua.getX(j) : 0, ua ? ua.getY(j) : 0); V.push(i); }
          if (ix) for (let j = 0; j < ix.count; j++) I.push(b + ix.getX(j)); else for (let j = 0; j < pa.count; j++) I.push(b + j);
          const mt = Array.isArray(ms.material) ? ms.material[0] : ms.material; map = map || mt && (mt.map || mt.emissiveMap) || null;
        }
        glb = 1;
      }
    } catch (x) { P.length = UVs.length = V.length = I.length = 0; glb = null; map = null; }
    if (!glb) for (let i = 0; i < 3; i++) {
      const Rr = .05, z = .004 + .002 * i, L = .12 * [1, .9, .8][i], Wd = .036 * [1, .85, 1.12][i], o = cells[i], so = [.5, 0];
      quad([[-Rr, -Rr, z], [Rr, -Rr, z], [Rr, Rr, z], [-Rr, Rr, z]], [cu(o, 0, 0), cu(o, 1, 0), cu(o, 1, 1), cu(o, 0, 1)], i);
      quad([[0, -Wd, 0], [0, -Wd, L], [0, Wd, L], [0, Wd, 0]], [cu(so, 0, 0), cu(so, 1, 0), cu(so, 1, 1), cu(so, 0, 1)], i);
      quad([[-Wd, 0, 0], [-Wd, 0, L], [Wd, 0, L], [Wd, 0, 0]], [cu(so, 0, 0), cu(so, 1, 0), cu(so, 1, 1), cu(so, 0, 1)], i);
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(UVs, 2)); g.setAttribute('cv', new T3.Float32BufferAttribute(V, 1)); g.setIndex(I);
    cArt = glb ? 'glb' : 'procedural'; return { g, map };
  };
  const mkCardMat = map => { // additive HDR cards: atlas (straight colour × coverage) or the procedural star / flame of the same layout
    const m = new T3.MeshBasicNodeMaterial(); m.name = 'fx3.muzzle'; premul(m);
    const mi = attribute('mi', 'vec4'), cv = attribute('cv', 'float'), age = U.time.sub(mi.y);
    m.positionNode = positionLocal.mul(select(age.greaterThanEqual(-1e-4).and(age.lessThan(mi.z)).and(abs(cv.sub(mi.x)).lessThan(.5)), float(1), float(0)));
    const k = mi.w.mul(float(1).sub(pow(saturate(age.div(mi.z)), 2))), u = uv();
    let col;
    if (map) { const t = texture(map, u); col = t.rgb.mul(t.a).mul(4); }
    else {
      const c2 = u.mul(2), cell = floor(c2), lu = fract(c2), side = cell.x.greaterThan(.5).and(cell.y.lessThan(.5)), q = lu.mul(2).sub(1), r2 = dot(q, q);
      const rq = select(cell.y.lessThan(.5), vec2(q.x.add(q.y), q.x.sub(q.y)).mul(.7071), q);
      const star = exp(r2.mul(-9)).mul(1.4).add(max(exp(abs(rq.x).mul(-16)).mul(exp(rq.y.mul(rq.y).mul(-2.5))), exp(abs(rq.y).mul(-16)).mul(exp(rq.x.mul(rq.x).mul(-2.5)))).mul(max(float(1).sub(sqrt(r2)), 0)));
      const ac = lu.y.sub(.5).mul(2), flame = pow(max(float(1).sub(lu.x), 0), 1.5).mul(exp(ac.mul(ac).mul(lu.x.mul(10).add(5)).negate())).mul(smoothstep(0, .06, lu.x));
      const sh = select(side, flame, star); col = vec3(1, .66, .32).mul(sh.mul(4)).add(vec3(.4, .35, .3).mul(sh.mul(sh).mul(3)));
    }
    m.outputNode = vec4(col.mul(k), 0);
    return m;
  };
  const setVol = t => { if (!t) return; vol = t; for (const n of vnodes) n.value = t; };
  const ranges = (attrs, s, n) => { for (const a of attrs) a.addUpdateRange(s * 4, n * 4); };
  const clear = () => { // new particle count: empty rings, full upload, stale jobs ignored (gen)
    A.fill(0); Bv.fill(0); Ks.fill(0); Cc.fill(0); die = new Float32Array(N); sf.fill(0); C.fill(0); W.fill(0); AC.fill(0); gDie = 0; gen++;
    simT.fill(0); rDie.fill(0); rLive.fill(0); rUp.fill(0); lastR.fill(null);
    for (const a of [aA, aB, aK, aC]) { a.clearUpdateRanges(); a.needsUpdate = true; }
  };
  const size = Q => { // tier multipliers [count, life, size, intensity] · ring size · debris capacity · material variant (only here)
    [KN, KL, KS, KA] = [[.5, .7, 1.4, 1.3], [1, 1, 1, 1], [2.5, 1.2, .8, 1]][Q.level] || [1, 1, 1, 1]; T.stack[0][1] = Q.level ? 5 : 0;
    const n = Math.max(64, Math.min(Q.particles | 0, gpu ? NG : Math.min(NC, Q.fxCpuMax || NC)));
    if (n !== N) { N = n; NS = N >> 2; clear(); }
    geo.instanceCount = N; if (simNode) simNode.count = N;
    const dc = [64, 128, 256][Q.level] || 64;
    if (dc !== DC) { DC = dc; D.fill(0); dsf.fill(0); di = 0; dEnd = 0; dGen++; dLast = null; for (let c = 0; c < DM; c++) dMesh.setMatrixAt(c, M0); dMesh.instanceMatrix.needsUpdate = true; }
    dMesh.count = DC; dMesh.castShadow = (Q.shadowRes || 0) > 0 && Q.level > 0;
    uGs.value = Q.level ? 1 : 0;
    const soft = (Q.tier || 1) >= 5 ? 1 : 0; mats[soft] || (mats[soft] = mkMat(!!soft)); if (mesh.material !== mats[soft]) mesh.material = mats[soft];
  };
  const cpuStep = () => { // ring ranges → fx.sim (consume the newest result, send when the slot is free) → partial uploads · → 1 when A / B changed
    const P = G.pool, slot = !!(P && P.slot), nr = Math.ceil(N / RS), e = G.env, wx = Math.sin(e.windDir), wy = Math.cos(e.windDir), wz = e.windSpd;
    let ch = 0; sSeq++; // slots written from here on are newer than every job sent in this call
    const apply = (k, r) => {
      if (!r || r === lastR[k] || r.gen !== gen || !(r.ts > simT[k])) return; lastR[k] = r; simT[k] = r.ts;
      const s0 = k * RS, a = r.a, b = r.b, fs = r.fs, n = Math.min(r.n, N - s0);
      for (let i = 0; i < n; i++) { const g = s0 + i; if (sf[g] >= fs) continue; const o = i * 4, q = g * 4; A[q] = a[o]; A[q + 1] = a[o + 1]; A[q + 2] = a[o + 2]; A[q + 3] = a[o + 3]; Bv[q] = b[o]; Bv[q + 1] = b[o + 1]; Bv[q + 2] = b[o + 2]; Bv[q + 3] = b[o + 3]; }
      rUp[k] = 1;
    };
    for (let k = 0; k < nr; k++) {
      const sl = slot ? P.slot('fx.sim', k) : null; if (sl && sl.last) apply(k, sl.last);
      if (simT[k] > G.time + 1e-3) simT[k] = G.time - G.dt; // clock jumped back (tests)
      if (rDie[k] > simT[k]) {
        if (sl && sl.busy) continue;
        const dt = Math.min(G.time - simT[k], .1); if (!(dt > 0)) continue;
        const s0 = k * RS, n = Math.min(RS, N - s0), o4 = s0 * 4, L4 = n * 4;
        const a = slot ? SA[k] || (SA[k] = new Float32Array(RS * 4)) : new Float32Array(L4), b = slot ? SB[k] || (SB[k] = new Float32Array(RS * 4)) : new Float32Array(L4), kk = slot ? SK[k] || (SK[k] = new Float32Array(RS * 4)) : new Float32Array(L4);
        a.set(A.subarray(o4, o4 + L4)); b.set(Bv.subarray(o4, o4 + L4));
        for (let i = 0; i < n; i++) { const q = o4 + i * 4, o = i * 4; kk[o] = Ks[q + 2]; kk[o + 1] = Ks[q + 3]; kk[o + 2] = Cc[q]; kk[o + 3] = Cc[q + 2]; }
        apply(k, job('fx.sim', { n, a, b, k: kk, dt, t: G.time, wx, wy, wz, ts: G.time, fs: sSeq, gen }, k));
      } else if (rLive[k] && !(sl && sl.busy)) { // range finished: mark every slot dead once (glows keep a negative age otherwise)
        const s0 = k * RS, n = Math.min(RS, N - s0);
        for (let i = 0; i < n; i++) { const q = (s0 + i) * 4; if (A[q + 3] < Bv[q + 3]) A[q + 3] = Bv[q + 3]; }
        rLive[k] = 0; rUp[k] = 1;
      }
    }
    for (let k = 0; k < nr; k++) if (rUp[k]) { const s0 = k * RS; ranges([aA, aB], s0, Math.min(RS, N - s0)); rUp[k] = 0; ch = 1; }
    return ch;
  };
  const ringUp = attrs => { // slots written since the last upload (both rings) → update ranges
    let any = 0;
    for (let c = 0; c < 2; c++) {
      const b = c * NS, m = c ? N - NS : NS; if (!m || !W[c]) { W[c] = 0; continue; }
      let w = Math.min(W[c], m), a = ((C[c] - w) % m + m) % m;
      while (w > 0) { const n = Math.min(w, m - a); ranges(attrs, b + a, n); w -= n; a = 0; any = 1; }
      W[c] = 0;
    }
    return any;
  };
  const debris = dt => { // fx.debris job + smoke trails of airborne smoking chunks (internal run, AC slots 32+)
    if (!(dEnd > 0 && dEnd > G.time - .1)) return;
    if (dT > G.time + 1e-3) dT = G.time - G.dt;
    const P = G.pool, slot = !!(P && P.slot), sl = slot ? P.slot('fx.debris') : null;
    const apply = r => {
      if (!r || r === dLast || r.gen !== dGen || !(r.ts > dT)) return; dLast = r; dT = r.ts;
      const d = r.d, n = Math.min(r.n, DC);
      for (let c = 0; c < n; c++) { if (dsf[c] >= r.fs) continue; const o = c * DF; for (let j = 0; j < DF; j++) D[o + j] = d[o + j]; }
      dUp = 1;
    };
    if (sl && sl.last) apply(sl.last);
    if (!(sl && sl.busy) && G.time > dT) {
      const x = slot ? dScr : new Float32Array(DC * DF); x.set(D.subarray(0, DC * DF));
      if (hgSV !== hgV) { hgSent = HG.slice(); hgSV = hgV; }
      apply(job('fx.debris', { d: x, n: DC, dt: Math.min(G.time - dT, .1), h: hgSent, ts: G.time, fs: ++dSeq, gen: dGen }));
    }
    if (KN > .3) for (let c = 0; c < DC; c++) {
      const o = c * DF; if (!(D[o + 3] > 0 && D[o + 15] > 0) || D[o + 17] > 0) continue;
      for (let j = 0; j < 3; j++) { fp[j] = D[o + j]; fv[j] = D[o + 4 + j]; }
      ci = 32 + c; run(T.frag, fp, fv, fv, 1, dt);
    }
  };
  const lightDedupe = () => { // a muzzle light pulse is dropped when the caller added its own light within 1.5 m (checked one frame later, once)
    const Ls = G.lights; let w = 0;
    for (let i = 0; i < Ls.length; i++) {
      const l = Ls[i];
      if (l && l.fx === 1) { l.fx = 2; let dup = 0; for (const o of Ls) if (o && o !== l && !o.fx && o.pos && (o.pos[0] - l.pos[0]) ** 2 + (o.pos[1] - l.pos[1]) ** 2 + (o.pos[2] - l.pos[2]) ** 2 < 2.25) { dup = 1; break; } if (dup) continue; }
      Ls[w++] = l;
    }
    Ls.length = w;
  };
  const fxTest = dt => { // ?fxtest=1: every kind on a fixed schedule in front of a fixed camera
    if (FT === 2) { G.cam.pos = [-5.75, 1.62, -4.95]; G.cam.target = [-5.8, 1.52, -3.9]; G.cam.near = .05; } else { G.cam.pos = [0, 13, -58]; G.cam.target = [0, 7, 18]; G.cam.near = .5; } // fxtest=2: close-up of the muzzle cards (near .05 like the first-person views)
    const f = ++tf, k = f % 120, fx = G.fx;
    if (FT === 2) { if (f % 6 === 0) fx.burst('muzzle', [-6, 1.5, -4], { dir: [.94, .06, .33], size: .025 }); return; }
    if (k === 2) { fx.burst('explosion', [-30, 0, 34]); fx.burst('flash', [-12, 2, 22], { dir: [0, 1, 0] }); fx.burst('launch', [4, .5, 16], { dir: [0, 1, 0] }); fx.burst('hit', [16, .5, 8]); fx.burst('smoke', [30, 0, 30]); }
    if (f % 6 === 0) { fx.burst('muzzle', [-6, 1.5, -4], { dir: [.94, .06, .33], size: .05 }); fx.tracer([-6, 1.5, -4], [.94, .06, .33], 900, 0); }
    fx.trail([-22, 0, 52], Z, 'fire', dt); fx.trail([28, 0, 48], Z, 'stack', dt);
    const t = G.time, mp = [Math.sin(t * .7) * 30, 10 + 6 * Math.sin(t * .5), 40 + Math.cos(t * .7) * 10], mv = [Math.cos(t * .7) * 21, 3 * Math.cos(t * .5), -Math.sin(t * .7) * 7];
    fx.trail(mp, mv, 'missile', dt); fx.trail([-mp[0] * .8, mp[1] + 14, 64], [-mv[0] * 3, 0, 12], 'jet', dt);
  };
  G.register('fx', {
    async init() {
      const Q = G.Q, P = G.pool;
      gpu = !!G.R && !!G.gpuInfo && G.gpuInfo.backend === 'webgpu' && !CPUQ;
      NM = gpu ? NG : NC; A = new Float32Array(NM * 4); Bv = new Float32Array(NM * 4); Ks = new Float32Array(NM * 4); Cc = new Float32Array(NM * 4); sf = new Int32Array(NM);
      const IA = gpu ? T3.StorageInstancedBufferAttribute : T3.InstancedBufferAttribute;
      aA = new IA(A, 4); aB = new IA(Bv, 4); aK = new IA(Ks, 4); aC = new IA(Cc, 4);
      vol = new T3.Data3DTexture(new Uint8Array(8).fill(123), 2, 2, 2); vol.format = T3.RedFormat; vol.type = T3.UnsignedByteType; vol.minFilter = vol.magFilter = T3.LinearFilter; vol.wrapS = vol.wrapT = vol.wrapR = T3.RepeatWrapping; vol.unpackAlignment = 1; vol.needsUpdate = true;
      geo = new T3.InstancedBufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); geo.setIndex([0, 1, 2, 2, 1, 3]); geo.instanceCount = 0;
      mats[0] = mkMat(false); mesh = new T3.Mesh(geo, mats[0]); mesh.name = 'fx3'; mesh.frustumCulled = false; mesh.renderOrder = 5; G.scene.add(mesh);
      if (gpu) simNode = mkSim();
      if (P && P.def) {
        P.def('fx.sim', SIM, () => [{ n: 2, a: Float32Array.of(0, 5, 0, .1, 3, 2, 1, 0), b: Float32Array.of(1, 2, 0, 3, 0, 9, 0, .5), k: Float32Array.of(1, .3, .5, 0, 2, .7, 0, .05), dt: .016, t: 3, wx: .5, wy: .8, wz: 9, ts: 1, fs: 1, gen: 1 }]);
        P.def('fx.debris', DEB, () => { const d = new Float32Array(40); d.set([0, 2, 0, 5, 3, -1, 2, .2, 0, 0, 0, 1, 3, -2, 1, 1, 0, 0, 0, 0, 1, .05, 1, 5, 0, -2, 0, .1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]); const h = new Float32Array(28); h[2] = 10; return [{ d, n: 2, dt: .05, h, ts: 1, fs: 1, gen: 1 }]; });
      }
      const dGeo = new T3.IcosahedronGeometry(.5, 0), dMat = new T3.MeshStandardNodeMaterial({ color: 0x2c2824, roughness: .92, metalness: .05, flatShading: true }); dMat.name = 'fx3.debris';
      dMesh = new T3.InstancedMesh(dGeo, dMat, DM); dMesh.name = 'fx3.debris'; dMesh.frustumCulled = false; dMesh.instanceMatrix.setUsage(T3.DynamicDrawUsage);
      for (let c = 0; c < DM; c++) dMesh.setMatrixAt(c, M0);
      G.scene.add(dMesh);
      try { if (G.assets && G.assets.has('common/muzzle_cards')) await G.assets.load(['common/muzzle_cards']); } catch (e) { }
      const cg = cardGeo(); cMi = new T3.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); cg.g.setAttribute('mi', cMi); cMat = mkCardMat(cg.map);
      cMesh = new T3.InstancedMesh(cg.g, cMat, CAP); cMesh.name = 'fx3.muzzle'; cMesh.frustumCulled = false; cMesh.renderOrder = 6; G.scene.add(cMesh);
      if (FT) {
        const pl = new T3.Mesh(new T3.PlaneGeometry(900, 900), new T3.MeshStandardNodeMaterial({ color: 0x5f5b4d, roughness: .95 })); pl.name = 'fxtest.ground'; pl.rotation.x = -Math.PI / 2; pl.receiveShadow = true; G.scene.add(pl); G.warm(pl);
        G.fx.ground = () => 0;
      }
      size(Q);
      try { if (P && P.vol) setVol(await P.vol(P.volSize ? P.volSize(Q) : 0)); } catch (e) { }
      G.warm(mesh); G.warm(dMesh); G.warm(cMesh);
      if (gpu) try { G.R.compute(simNode); } catch (e) { G.err && G.err('[fx3] compute ' + (e && e.message || e)); }
    },
    onQuality(Q) {
      if (!geo || !dMesh) return;
      size(Q);
      const P = G.pool; if (P && P.vol && P.volSize) P.vol(P.volSize(Q)).then(setVol, () => { });
    },
    update(dt) {
      if (!dMesh) return;
      lightDedupe();
      debris(dt);
      if (FT) fxTest(dt);
    },
    prepare() {
      if (!dMesh) return;
      const cam = G.camera, H = G.targets && (G.targets.h || G.targets.ch) || 540, P11 = cam.projectionMatrix.elements[5] || 1;
      uPix.value = 2 / (H * P11); uDt.value = Math.min(G.dt, .1); uSunV.value = 1 - .9 * G.clamp(G.env.indoor || 0, 0, 1);
      const sd = G.sun.dir; uSun.value.set(sd[0], sd[1], sd[2]);
      for (let j = 0; j < 4; j++) {
        const l = G.lights[j], lp = uLP.array[j], lc = uLC.array[j];
        if (!l) { lp.set(0, -1e5, 0, 0); lc.set(0, 0, 0, 0); continue; }
        const f = l.max > 0 ? l.life / l.max : 1, k = (l.intensity ?? 30) * f * f, c = l.rgb || [1, 1, 1];
        lp.set(l.pos[0], l.pos[1], l.pos[2], l.radius || 400); lc.set(c[0] * k, c[1] * k, c[2] * k, 0);
      }
      const sp = ringUp([aA, aB, aK, aC]), ab = (!gpu && cpuStep()) || sp;
      for (const a of gpu ? [aK, aC] : [aA, aB, aK, aC]) if (a.updateRanges.length > 12) a.clearUpdateRanges(); // too many ranges → one full upload (never for the GPU-simulated A / B)
      if (sp) { aK.needsUpdate = true; aC.needsUpdate = true; }
      if (ab) { aA.needsUpdate = true; aB.needsUpdate = true; nUps++; }
      if (dUp || dEnd > G.time - 1.5) { // debris instance matrices (shrink over the last second)
        dUp = 0;
        for (let c = 0; c < DC; c++) {
          const o = c * DF, lf = D[o + 3];
          if (!(lf > 0)) { dMesh.setMatrixAt(c, M0); continue; }
          const sc = D[o + 7] * Math.min(1, lf); dp.set(D[o], D[o + 1], D[o + 2]); dq.set(D[o + 8], D[o + 9], D[o + 10], D[o + 11]); ds.set(sc, sc * .6, sc * .8);
          cm.compose(dp, dq, ds); dMesh.setMatrixAt(c, cm);
        }
        dMesh.instanceMatrix.needsUpdate = true;
      }
    },
    compute() {
      if (!gpu || !simNode || !N || !(gDie > G.time - .25) || !G.R) return;
      try { G.R.compute(simNode); } catch (e) { if (!said) { said = 1; G.err && G.err('[fx3] compute ' + (e && e.message || e)); } }
    }
  });
}
