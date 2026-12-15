'use strict';
{ // POST3 (P08): RenderPipeline rebuilt per tier · scene pass MRT · GTAO · SSR · godrays · TRAA / TAAU / FXAA / SMAA · bloom + local exposure · DOF · lens flare · grade (old ACES fit + split tone + S-curve) · LUT · CA · grain · lens dirt · TPDF dither
  const T3 = THREE3, TSL = T3.TSL;
  const { Fn, uniform, float, vec2, vec3, vec4, mix, clamp, smoothstep, max, min, dot, pow, fract, floor, abs, sin, length, step, uv, screenCoordinate, select, texture, texture3D, pass, mrt, output, normalView, velocity, packNormalToRGB, unpackRGBToNormal, sample, rtt, metalness, roughness, getViewPosition, rand, uint, floatBitsToUint } = TSL;
  const UB = T3.UnsignedByteType, MATB = new TSL.BlendMode(T3.MaterialBlending), v3 = new T3.Vector3();
  const W = vec3(.2126, .7152, .0722), mx = c => max(c.r, max(c.g, c.b));
  const fin = (x, b) => select(b.bitAnd(uint(0x7fffffff)).greaterThanEqual(uint(0x7f800000)), select(b.equal(uint(0x7f800000)), float(64), float(0)), clamp(x, 0, 64)); // exponent bits all 1 = Inf / NaN: +Inf → 64, NaN / −Inf → 0 · else 0..64
  const satF = Fn(([c]) => { const b = floatBitsToUint(c).toVar(); return vec3(fin(c.x, b.x), fin(c.y, b.y), fin(c.z, b.z)); }).setLayout({ name: 'post3Sat', type: 'vec3', inputs: [{ name: 'c', type: 'vec3' }] }); // old S(): tested on the bits (min / max may keep NaN under relaxed / fast math)
  const sat = c => satF(c), S = (tx, p) => sat(tx.sample(p).rgb); // NaN / Inf / negative guard (old S(): 0..64)
  const ign = p => fract(fract(dot(p, vec2(.06711056, .00583715))).mul(52.9829189)); // interleaved gradient noise (old ign)
  const U = { // uniforms shared by every graph (created once)
    exp: uniform(1), aoK: uniform(.85), ssrK: uniform(.8), god: uniform(1), flK: uniform(.35), flThr: uniform(2.5), dirt: uniform(.45),
    dof: uniform(0), focus: uniform(3), focal: uniform(4), bokeh: uniform(2), lutK: uniform(0), lutA: uniform(.5), lutB: uniform(.25),
    sunV: uniform(new T3.Vector3(0, 1, 0)), pInv: uniform(G.camera.projectionMatrixInverse),
  };
  const blended = m => !!m && m.blending !== T3.NoBlending && (m.blending !== T3.NormalBlending || !!m.transparent); // three's own "is this draw blended" rule
  const mrtN = Fn(b => { const g = b.geometry, k = blended(b.material) ? 0 : 1; return g && g.hasAttribute && g.hasAttribute('normal') ? vec4(packNormalToRGB(normalView).mul(k), k) : vec4(0); }); // blended draws (smoke, glass) leave normal / velocity / metalrough untouched (alpha 0 under material blending)
  const mrtV = Fn(b => { const k = blended(b.material) ? 0 : 1; return vec4(velocity.mul(k), 0, k); });
  const pbr = m => !!m && (!!m.isMeshStandardNodeMaterial || !!m.isMeshStandardMaterial); // only standard / physical materials assign metalness + roughness (unlit, Lambert, Phong, background read 0 = "smooth")
  const mrtMR = Fn(b => { const k = blended(b.material) || !pbr(b.material) ? 0 : 1; return vec4(max(metalness, smoothstep(.35, .05, roughness).mul(.5)).mul(k), roughness.mul(k), 0, k); }); // SSR by roughness: metals + smooth dielectrics reflect
  const grade = (c0, e, q) => { // old mod_post fc: exposure + vignette → highlight desaturation → long shoulder → ACES fit → split tone → S-curve → gamma 2.2 (call inside Fn)
    const c = c0.mul(e).mul(float(1).sub(dot(q, q).mul(.16))).toVar(), l = dot(c, W).toVar();
    c.assign(mix(c, vec3(l), smoothstep(.6, 5, l).mul(.4)));
    c.assign(min(c, c.sub(.8).div(max(c.sub(.8), vec3(0)).div(6).add(1)).add(.8)));
    c.assign(clamp(c.mul(c.mul(2.51).add(.03)).div(c.mul(c.mul(2.43).add(.59)).add(.14)), 0, 1));
    l.assign(dot(c, W));
    c.assign(mix(vec3(l), c, 1.08).mul(mix(vec3(.93, 1, 1.07), vec3(1.07, 1, .92), smoothstep(0, .5, l))));
    c.assign(max(mix(c, c.mul(c).mul(c.mul(-2).add(3)), .22), vec3(0)));
    return pow(c, vec3(1 / 2.2));
  };
  const cr = (tx, u) => { // old cr(): Catmull-Rom 5 taps + ringing clamp + edge-directed blend (upscale when render < canvas)
    const R = vec2(tx.size(0)).toVar(), p = u.mul(R).sub(.5).toVar(), f = fract(p).toVar(), b = floor(p).add(.5).div(R).toVar();
    const w0 = f.mul(f.mul(f.mul(-.5).add(1)).sub(.5)).toVar(), w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(.5)).toVar(), w3 = f.mul(f).mul(f.mul(.5).sub(.5)).toVar();
    const w = vec2(1).sub(w0).sub(w3).toVar(), m = b.add(w2.div(w).div(R)).toVar(), lo = b.sub(vec2(1).div(R)), hi = b.add(vec2(2).div(R));
    const C = S(tx, m).toVar(), a = S(tx, vec2(m.x, lo.y)).toVar(), d = S(tx, vec2(lo.x, m.y)).toVar(), e = S(tx, vec2(hi.x, m.y)).toVar(), h = S(tx, vec2(m.x, hi.y)).toVar();
    const s = C.mul(w.x.mul(w.y)).add(a.mul(w.x.mul(w0.y))).add(d.mul(w0.x.mul(w.y))).add(e.mul(w3.x.mul(w.y))).add(h.mul(w.x.mul(w3.y)))
      .div(w.x.mul(w.y).add(w.x.mul(w0.y.add(w3.y))).add(w.y.mul(w0.x.add(w3.x))));
    const x = mx(abs(e.sub(d))).toVar(), y = mx(abs(h.sub(a))).toVar();
    return mix(clamp(s, min(C, min(min(a, d), min(e, h))), max(C, max(max(a, d), max(e, h)))),
      mix(a.add(h), d.add(e), y.div(x.add(y).add(1e-4))).mul(.5), smoothstep(.1, .4, max(x, y).div(mx(a.add(h).add(d).add(e)).add(.05))).mul(.6));
  };
  const sharpen = (tx, u, c, k) => { // old 4-tap sharpen, clamped to the neighbourhood (no halos)
    const t = vec2(1).div(vec2(tx.size(0))).toVar();
    const a = S(tx, u.add(vec2(t.x, 0))).toVar(), b = S(tx, u.sub(vec2(t.x, 0))).toVar(), d = S(tx, u.add(vec2(0, t.y))).toVar(), e = S(tx, u.sub(vec2(0, t.y))).toVar();
    return clamp(c.add(c.mul(4).sub(a).sub(b).sub(d).sub(e).mul(k)), min(c, min(min(a, b), min(d, e))), max(c, max(max(a, b), max(d, e))));
  };
  const hash2 = p => fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))).mul(43758.5453));
  const blobs = (u, n, r) => { const p = u.mul(n), i = floor(p), f = fract(p), h = hash2(i).toVar(), k = hash2(i.add(17)).toVar(); return smoothstep(k.x.mul(r).add(.08), 0, length(f.sub(h.mul(.6).add(.2)))).mul(step(.45, k.y)).mul(k.y); };
  const dirtAt = u => blobs(u, vec2(11, 6.5), .3).mul(.6).add(blobs(u, vec2(29, 17), .35).mul(.35)).add(smoothstep(.9, .2, length(u.sub(vec2(.32, .7)))).mul(.12)).add(.08); // procedural lens dirt (smudges + specks)
  const godAt = (gT, u) => { // godrays (in-scatter amount from GodraysNode) × sun / moon colour × forward phase · 4-tap blur · saturating add (old shafts rule)
    const h = vec2(1.5).div(vec2(gT.size(0))).toVar(), k = vec2(h.x, h.y.negate());
    const g = gT.sample(u.add(h)).r.add(gT.sample(u.sub(h)).r).add(gT.sample(u.add(k)).r).add(gT.sample(u.sub(k)).r).mul(.25);
    const ray = getViewPosition(u, float(.5), U.pInv).normalize(), ph = pow(max(dot(ray, U.sunV), 0), 12).mul(1.5).add(.02); // narrow forward lobe: shafts around the sun broken by occluders · the uniform in-scatter (haze, fog) is sky3's
    const s = G.U.sunCol.mul(g.mul(ph).mul(U.god).mul(.5)).toVar();
    return s.div(mx(s).mul(.5).add(1));
  };
  const MOODS = { // LUT moods (display space): lift rgb · gamma rgb · gain rgb · saturation · shadow tint rgb · highlight tint rgb · contrast
    day: [0, 0, 0, 1, 1, 1, 1, 1, 1, 1.04, 1, 1, 1, 1, 1, 1, 1.02], dawn: [.01, 0, .02, 1.02, 1, .98, 1, .99, .97, 1, .96, .95, 1.06, 1.06, .99, .94, 1],
    dusk: [0, 0, .01, 1, 1, 1, 1.02, 1, .96, 1.1, .92, 1, 1.08, 1.1, 1, .88, 1.04], night: [0, .005, .015, 1, 1, 1, .97, 1, 1.03, .75, .9, .97, 1.12, .95, 1, 1.08, 1.02],
    overcast: [.01, .01, .012, .97, .97, .97, 1, 1, 1, .85, .98, 1, 1.03, .99, 1, 1.01, .96], interior: [0, 0, 0, 1, 1, 1, 1, .99, .95, .95, 1.02, 1, .96, 1.06, 1.01, .92, 1.03],
  };
  const lutJob = a => { // pool job 'lut.gen' (self-contained, deterministic: no randomness): n³ RGBA8 LUT, x fastest
    const n = a.n | 0, p = a.p, d = new Uint8Array(n * n * n * 4), cl = x => x < 0 ? 0 : x > 1 ? 1 : x, c = [0, 0, 0];
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      c[0] = x / (n - 1); c[1] = y / (n - 1); c[2] = z / (n - 1);
      for (let i = 0; i < 3; i++) c[i] = Math.pow(cl(c[i] * p[6 + i] + p[i] * (1 - c[i])), 1 / p[3 + i]);
      const l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2], t = l * l * (3 - 2 * l), o = ((z * n + y) * n + x) * 4;
      for (let i = 0; i < 3; i++) { let v = l + (c[i] - l) * p[9]; v *= p[10 + i] + (p[13 + i] - p[10 + i]) * t; d[o + i] = Math.round(cl(.5 + (v - .5) * p[16]) * 255); }
      d[o + 3] = 255;
    }
    return { result: { n, data: d }, transfer: [d.buffer] };
  };
  const mkLut = (data, n) => { const t = new T3.Data3DTexture(data, n, n, n); t.format = T3.RGBAFormat; t.type = UB; t.minFilter = t.magFilter = T3.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T3.ClampToEdgeWrapping; t.unpackAlignment = 1; t.name = 'post3.lut'; t.needsUpdate = true; return t; };
  const lutId = mkLut(new Uint8Array([0, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255, 255, 255, 0, 255, 0, 0, 255, 255, 255, 0, 255, 255, 0, 255, 255, 255, 255, 255, 255, 255]), 2); // 2³ identity (exact under trilinear filtering)
  const luts = {}; let lutCur = lutId, lutName = '', lutNode = null, lutAsked = 0;
  const lutUse = () => { const t = lutCur, n = t.image.width; U.lutA.value = (n - 1) / n; U.lutB.value = .5 / n; if (lutNode) lutNode.value = t; };
  const lutGen = () => { // 32³ moods, once (pool job when the pool is there, else inline)
    if (lutAsked) return; lutAsked = 1;
    const names = Object.keys(MOODS), args = names.map(k => ({ n: 32, p: MOODS[k] }));
    const done = rs => { rs.forEach((r, i) => { luts[names[i]] = mkLut(r.data, r.n); }); if (lutName && luts[lutName]) { lutCur = luts[lutName]; lutUse(); } };
    if (G.pool && G.pool.map) G.pool.map('lut.gen', args).then(done, e => { lutAsked = 0; if (!e || e.name !== 'AbortError') G.err('[post3] lut.gen ' + (e && e.message || e)); }); // retried on the next mood() / onQuality · pool.terminate() aborts are not errors
    else done(args.map(a => lutJob(a).result));
  };

  let fl = 0, scale = 1, dirty = 1, pipe = null, pipeR = null, warming = 0, dofOn = 0;
  let godWant = 0, godSrc = null, godDT = null, godPx = null, aaNode = null;
  const owned = [], scales = []; // nodes to dispose on rebuild · [node, base resolution, setter] for setScale
  const own = n => { owned.push(n); return n; };
  const free = () => { for (const n of owned) { try { n.dispose(); } catch (e) { G.err('[post3] dispose ' + (e && e.message || e)); } } owned.length = 0; scales.length = 0; aaNode = null; };
  const applyScale = () => { for (const [n, k, set] of scales) set(n, k * scale); };
  const godReady = () => { const L = G.godLight, sm = L && L.shadow && L.shadow.map; return sm && sm.depthTexture ? L : null; };
  const godStale = () => !!godWant && (godSrc ? G.godLight !== godSrc || !godSrc.shadow || !godSrc.shadow.map || godSrc.shadow.map.depthTexture !== godDT : !!godReady());

  const build = () => { // the whole graph for G.Q at the current scale (onQuality · scale crossing 1 · godrays light ready / replaced)
    const R = G.R, Q = G.Q, cam = G.camera, t = Q.tier, gl = !!R.backend.isWebGLBackend, up = scale < .999;
    free(); dirty = 0;
    if (!pipe || pipeR !== R) { pipe = new T3.RenderPipeline(R); pipe.outputColorTransform = false; pipeR = R; }
    const tmp = Q.aa === 'traa', aoOn = tmp && Q.ao > 0, ssrOn = tmp && Q.ssr > 0 && !gl && !!G.revZ, bl = Q.bloomLv > 0, dofQ = tmp && Q.dof > 0, flOn = tmp && Q.flare > 0 && bl;
    const grain = t >= 8, ca = t >= 9, dirt = t >= 9 && bl, lutOn = t >= 2;
    godWant = Q.godrays > 0 && Q.shadows ? 1 : 0;
    const L = godWant ? godReady() : null, mrtKeys = [];
    const sp = own(pass(G.scene, cam));
    if (tmp) {
      const o = { output, velocity: mrtV() };
      if (aoOn || ssrOn) o.normal = mrtN();
      if (ssrOn) o.metalrough = mrtMR();
      const m = mrt(o); for (const k in o) { mrtKeys.push(k); if (k !== 'output') m.setBlendMode(k, MATB); }
      sp.setMRT(m);
      if (o.normal) sp.getTexture('normal').type = UB;
      if (ssrOn) sp.getTexture('metalrough').type = UB;
    }
    const setPS = (n, s) => n.setResolutionScale(s), setRS = (n, s) => { n.resolutionScale = s; };
    scales.push([sp, 1, setPS]);
    const sCol = sp.getTextureNode('output'), sDep = sp.getTextureNode('depth');
    const nT = aoOn || ssrOn ? sp.getTextureNode('normal') : null, nrm = nT ? sample(u => unpackRGBToNormal(nT.sample(u).rgb)) : null;
    let aoN = null, ssrN = null, godN = null;
    if (aoOn) { aoN = own(T3.ao(sDep, nrm, cam)); aoN.radius.value = 1.2; aoN.thickness.value = 1.5; aoN.samples.value = Q.aoSamples || 16; aoN.useTemporalFiltering = true; scales.push([aoN, Q.ao, setRS]); }
    if (ssrOn) { const mr = sp.getTextureNode('metalrough'); ssrN = own(T3.ssr(sCol, sDep, nrm, { metalnessNode: mr.r, roughnessNode: mr.g, camera: cam })); ssrN.maxDistance.value = 60; ssrN.thickness.value = .5; scales.push([ssrN, Q.ssr, setRS]); }
    if (L) {
      let lt = L;
      if (!L.isDirectionalLight) { lt = godPx || (godPx = new T3.DirectionalLight()); lt.shadow = L.shadow; lt.castShadow = true; } // CSM cascade (Object3D with .shadow) → a proxy light that is never added to the scene
      godN = own(T3.godrays(sDep, cam, lt)); godN.raymarchSteps.value = Q.godrays >= .5 ? 40 : 24; scales.push([godN, Q.godrays, setRS]);
      const ub = godN.updateBefore.bind(godN); godN.updateBefore = f => U.god.value > 0 || warming ? ub(f) : undefined; // dark sun / moon: no march (its shadow map is not updated either) · compiled in warm-ups
      godSrc = L; godDT = L.shadow.map.depthTexture;
    } else { godSrc = null; godDT = null; }
    let T = null;
    if (tmp) {
      const hdr = Fn(() => { // HDR composite before TRAA / TAAU (render resolution)
        const c = sat(sCol.rgb).toVar();
        if (aoN) { const fade = G.revZ ? float(1) : float(1).sub(smoothstep(120, 150, sp.getViewZNode().negate())); c.mulAssign(mix(float(1), aoN.getTextureNode().r, U.aoK.mul(fade))); } // !revZ: depth too coarse beyond 150 m
        if (ssrN) c.addAssign(ssrN.getTextureNode().rgb.mul(U.ssrK));
        if (godN) c.addAssign(godAt(godN.getTextureNode(), uv()));
        return vec4(c, 1);
      });
      const beauty = aoN || ssrN || godN ? own(rtt(hdr(), null, null, { resolutionScale: up ? scale : 1 })) : sCol;
      if (beauty !== sCol) scales.push([beauty, 1, (n, s) => n.setResolutionScale(up ? s : 1)]);
      const sVel = sp.getTextureNode('velocity');
      aaNode = own(up ? T3.taau(beauty, sDep, sVel, cam) : T3.traa(beauty, sDep, sVel, cam));
      T = aaNode.getTextureNode();
    }
    const src = T || sCol;
    let bN = null, w4 = null;
    if (bl) {
      bN = own(T3.bloom(src, 1 / 3, Math.min(.8, .2 + .1 * Math.max(0, Q.bloomLv - 3)), 0)); // strength 1/3: the five mip weights always sum to 3 → b = weighted blur average (old level-0 bloom)
      bN.highPassFn = Fn(({ input }) => vec4(sat(input.rgb), 1)); // threshold 0 (the old chain blurred everything) + NaN guard
      scales.push([bN, t <= 3 ? .25 : .5, setPS]);
      const v4 = bN._renderTargetsVertical && bN._renderTargetsVertical[4]; w4 = v4 ? texture(v4.texture) : null; // widest blur mip = old "level 4" local average
    }
    let dofN = null, flN = null;
    if (dofQ) { dofN = own(T3.dof(T, sp.getViewZNode(), U.focus, U.focal, U.bokeh)); const ub = dofN.updateBefore.bind(dofN); dofN.updateBefore = f => dofOn || warming ? ub(f) : undefined; } // menus only (G.post.dof) · compiled in warm-ups
    if (flOn) flN = own(T3.lensflare(bN._textureOutput, { ghostTint: vec3(.9, .95, 1), threshold: U.flThr, ghostSamples: 4, ghostSpacing: .25, ghostAttenuationFactor: 25, downSampleRatio: 4 }));
    lutNode = lutOn ? texture3D(lutCur, vec3(0)) : null;
    const lut = g => mix(g, lutNode.sample(g.mul(U.lutA).add(U.lutB)).rgb, U.lutK);
    const bloomMix = (c, u) => { // old composite: veil + bright glow, local exposure from the wide average
      const b = bN.rgb.toVar(), w = (w4 ? mx(w4.rgb) : mx(b)).toVar();
      c.assign(mix(c, b, .04).add(b.mul(smoothstep(w.add(2.5), w.add(9), mx(b)).mul(.2))).div(max(w.mul(U.exp).sub(.45), 0).mul(1.3).add(1)));
      if (flN) c.addAssign(flN.getTextureNode().rgb.mul(U.flK));
      if (dirt) c.addAssign(b.mul(smoothstep(2, 8, mx(b))).mul(dirtAt(u)).mul(U.dirt)); // dirt lights up only around bright sources
    };
    const dither = sc => ign(sc).add(ign(sc.yx.add(47))).sub(1).div(255); // TPDF dither (old)
    let out;
    if (tmp) {
      out = Fn(() => {
        const u = uv(), q = u.sub(.5), dq = q.mul(dot(q, q)).mul(.012);
        const base = (ca ? vec3(S(T, u.sub(dq)).r, S(T, u).g, S(T, u.add(dq)).b) : S(T, u)).toVar();
        base.assign(sharpen(T, u, base, up ? .25 : .2));
        const c = (dofN ? select(U.dof.greaterThan(.5), sat(dofN.rgb), base) : base).toVar();
        if (bN) bloomMix(c, u);
        const g = grade(c, U.exp, q).toVar();
        if (lutNode) g.assign(lut(g));
        if (grain) g.addAssign(rand(screenCoordinate.mul(.731).add(fract(G.U.time.mul(vec2(19.17, 7.31))).mul(311))).sub(.5).mul(.03).mul(float(1).sub(dot(g, W).mul(.7)))); // zero-mean film grain (t ≥ 8), less in highlights
        return vec4(g.add(dither(screenCoordinate)), 1);
      })();
    } else {
      const comp = Fn(() => {
        const u = uv(), q = u.sub(.5);
        const c = (up ? cr(sCol, u) : Q.level >= 1 ? sharpen(sCol, u, S(sCol, u), .22) : S(sCol, u)).toVar();
        if (godN) c.addAssign(godAt(godN.getTextureNode(), u));
        if (bN) bloomMix(c, u);
        const g = grade(c, U.exp, q).toVar();
        if (lutNode) g.assign(lut(g));
        return vec4(g, 1);
      })();
      if (Q.aa === 'fxaa' || Q.aa === 'smaa') { // after the tone map (sRGB input)
        const aIn = own(rtt(comp)), aN = own(Q.aa === 'smaa' ? T3.smaa(aIn) : T3.fxaa(aIn));
        out = Fn(() => vec4(aN.rgb.add(dither(screenCoordinate)), 1))();
      } else out = Fn(() => vec4(comp.rgb.add(dither(screenCoordinate)), 1))();
    }
    pipe.outputNode = out; pipe.needsUpdate = true;
    applyScale();
    M.graph = { tier: t, aa: tmp ? up ? 'taau' : 'traa' : Q.aa, scale, ao: aoN ? Q.ao : 0, ssr: ssrN ? Q.ssr : 0, god: godN ? Q.godrays : 0, godWait: godWant && !godN ? 1 : 0, bloom: bl ? Q.bloomLv : 0, dof: dofQ ? 1 : 0, flare: flN ? 1 : 0, grain: +grain, ca: +ca, dirt: +dirt, lut: +lutOn, mrt: mrtKeys.join(',') };
  };

  const frame = warm => { // per-frame uniforms (no allocation)
    const e = G.env, P = G.post || {}, lo = 1 - G.clamp(e.sunEl / 22, 0, 1), s = G.sun.dir, cam = G.camera, Q = G.Q;
    cam.getWorldDirection(v3); const f = Math.max(v3.x * s[0] + v3.y * s[1] + v3.z * s[2], 0) ** 4; // backlight: exposure down (old)
    if (!warm) fl *= Math.exp(-(G.dt || 0) * 12);
    U.exp.value = (e.exposure ?? 1) * .345 * (P.kExp ?? 1) * (1 + 2 * fl) * (1 + .6 * lo * lo) * (1 - (Q.bloomLv > 0 ? .2 : .32) * f); // old: day +0.3 EV, dusk unchanged
    U.sunV.value.copy(G.U.sunDir.value).transformDirection(cam.matrixWorldInverse);
    const L = G.sunLight; U.god.value = (.6 + .9 * (e.haze ?? .35)) * (P.kGod ?? 1) * (L && L.intensity > 0 ? 1 : 0);
    U.dof.value = dofOn ? 1 : 0;
  };
  const histReset = () => { const h = aaNode && aaNode._historyRenderTarget; if (h) h.setSize(1, 1); }; // the 64×64 warm frame (zoo visible) must not stay in the TRAA / TAAU history → restart from the next beauty

  G.post = {
    flash(v) { fl = Math.max(fl, +v || 0); }, // exposure kick (old semantics: max, decays exp(−12·dt))
    dof(on, focus) { dofOn = on ? 1 : 0; if (focus > 0) U.focus.value = focus; }, // menus: background blur (t ≥ 6, else no-op)
    mood(name, k = 1) { lutName = name && MOODS[name] ? name : ''; lutGen(); lutCur = lutName && luts[lutName] || lutId; U.lutK.value = lutName ? Math.max(0, Math.min(1, +k)) : 0; lutUse(); }, // per-scene LUT (dawn day dusk night overcast interior) · '' = none
    kExp: 1, kGod: 1, // tuning: exposure multiplier (light-unit parity, see notes/P08.md) · godrays strength
  };
  const M = {
    graph: null, // what the current graph contains (tests / #perf)
    init() { if (G.pool && G.pool.def) G.pool.def('lut.gen', lutJob, { n: 4, p: MOODS.dusk }); if (G.Q && G.Q.tier >= 2) lutGen(); },
    onQuality(Q) { dirty = 1; if (Q.tier >= 2) lutGen(); }, // a menu's G.post.dof(true) request survives tier switches (applied whenever the tier has DOF)
    setScale(s) { s = Math.max(.25, Math.min(1, +s || 1)); if (s === scale) return; const cross = (s < .999) !== (scale < .999); scale = s; if (cross) dirty = 1; else { applyScale(); if (M.graph) M.graph.scale = s; } },
    flash(v) { G.post.flash(v); },
    render(target, o) {
      const R = G.R; if (!R || !G.Q) return;
      const warm = !!(o && o.warm), nf = R._nodes && R._nodes.nodeFrame;
      if (dirty || !pipe || pipeR !== R || godStale()) build();
      frame(warm); warming = warm ? 1 : 0;
      if (warm && nf) nf.frameId++; // the warm frame runs between frames: FRAME-type nodes must update (compile) too
      R.setRenderTarget(target || null);
      try {
        pipe.render();
        if (warm && godStale()) { build(); frame(1); if (nf) nf.frameId++; pipe.render(); } // the warm frame drew the first shadow map → compile the godrays graph now, not in play
      } finally { R.setRenderTarget(null); warming = 0; }
      if (warm) histReset();
    },
  };
  G.register('post', M);
}
