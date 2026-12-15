'use strict';
{ // SKY3 (P07, DESIGN §2.1) — TSL port of mod_sky + core skyBase / fogAt / cloudVis: atmosphere · sun · moon with phase · stars · Milky Way · cirrus · volumetric cumulus (½–¼ res ray-march RT) · 2D cloud layer (t1) · cloud shadow map (in the sun colorNode) · far ground · scene.fogNode · PMREM environment
  const T3 = THREE3, {
    Fn, uniform, float, vec2, vec3, vec4, texture, texture3D, pmremTexture, screenUV, positionLocal, positionWorld, cameraPosition, cameraProjectionMatrix, modelViewMatrix, output,
    Loop, If, Break, select, mix, smoothstep, clamp, saturate, step, fwidth, exp, pow, dot, cross, normalize, length, max, min, abs, fract, floor, sqrt, sin, uint, floatBitsToUint,
  } = T3.TSL;
  const GU = G.U; // core3 shared uniforms: sunDir / sunCol = the LIGHT (sun by day, moon at night) · fogDen · haze · cloud · wind · time · cmap
  const U = { // sky3 uniforms (written in prepare / onQuality, never re-created)
    sun: uniform(new T3.Vector3(0, 1, 0)), sunCol: uniform(new T3.Vector3(3, 3, 3)), moon: uniform(new T3.Vector3(-.48, .66, .53)), // the REAL sun (G.sun: below the horizon at night) · moon direction
    cb: uniform(1000), ct: uniform(2000), cov: uniform(.5), story: uniform(1), mist: uniform(0), mistH: uniform(40), // cloud base (m) · thickness (m) · .85·cloud^.7 · far ground on · G.env.mist (/m, 0 = old look) · G.env.mistH (m)
    cam: uniform(new T3.Vector3(0, 40, -200)), cf: uniform(new T3.Vector3(0, 0, 1)), cr: uniform(new T3.Vector3(1, 0, 0)), cu: uniform(new T3.Vector3(0, 1, 0)), // main camera: position · forward · right·tan(fovX/2) · up·tan(fovY/2)
    steps: uniform(0), taps: uniform(2), tapD: uniform(90), tapW: uniform(1), jit: uniform(0), march: uniform(0), ctx: uniform(new T3.Vector2(.25, .25)), // march steps · sun taps · tap spacing (m) · tap weight · temporal jitter · march RT on · 1 / RT size
    lightCol: uniform(new T3.Vector3(1, 1, 1)), farZ: uniform(1), // G.sunLight colour × intensity (its colorNode) · clip z / w of the sky: exactly the far plane (z = w standard, 0 reversed: not clipped, passes LessEqual / GreaterEqual only where the cleared depth is left · an epsilon here drew the sky over real geometry in the last few–25 % of the view range)
    pf: uniform(new T3.Vector3(0, 0, 1)), pr: uniform(new T3.Vector3(1, 0, 0)), pu: uniform(new T3.Vector3(0, 1, 0)), hist: uniform(0), // t ≥ 8 reprojection: previous frame's cf / cr / cu · history valid
  };
  const hash21 = Fn(([p]) => { const q = fract(p.mul(vec2(123.34, 456.21))).toVar(); q.addAssign(dot(q, q.add(45.32))); return fract(q.x.mul(q.y)); });
  const hash33 = Fn(([p]) => { const q = fract(p.mul(vec3(.1031, .1030, .0973))).toVar(); q.addAssign(dot(q, q.yxz.add(33.33))); return fract(q.xxy.add(q.yxx).mul(q.zyx)); });
  const vn = Fn(([p]) => { // smooth value noise, period 256 (the old 256² noise-texture lookup n2)
    const c = floor(p), i = c.sub(floor(c.div(256)).mul(256)).toVar(), j = i.add(1).sub(floor(i.add(1).div(256)).mul(256)).toVar(), f = fract(p), u = f.mul(f).mul(f.mul(-2).add(3)); // both corners wrapped (no seam at 256)
    return mix(mix(hash21(i), hash21(vec2(j.x, i.y)), u.x), mix(hash21(vec2(i.x, j.y)), hash21(j), u.x), u.y);
  });
  const fb = (q, oct) => { let p = q, a = .5, s = float(0); for (let i = 0; i < oct; i++) { s = s.add(vn(p).mul(a)); p = vec2(p.x.mul(1.6).sub(p.y.mul(1.2)), p.x.mul(1.2).add(p.y.mul(1.6))).add(7.3).toVar(); a *= .5; } return s.div(1 - 2 * a); }; // fBm, JS-unrolled (call inside a Fn)
  const volPh = new T3.Data3DTexture(new Uint8Array(8).fill(150), 2, 2, 2); // placeholder until G.pool.vol() resolves (init awaits it)
  volPh.format = T3.RedFormat; volPh.type = T3.UnsignedByteType; volPh.minFilter = volPh.magFilter = T3.LinearFilter; volPh.wrapS = volPh.wrapT = volPh.wrapR = T3.RepeatWrapping; volPh.unpackAlignment = 1; volPh.generateMipmaps = false; volPh.needsUpdate = true;
  const volT = texture3D(volPh), V = p => volT.sample(p).level(0).r; // pool noise3 (tiling Worley fBm, r8) · every sample follows volT.value
  const rtOpt = type => ({ type, depthBuffer: false, generateMipmaps: false, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter });
  const cloudRT = new T3.RenderTarget(4, 4, rtOpt(T3.HalfFloatType)); cloudRT.texture.name = 'sky3.cloud'; // volumetric cumulus (premultiplied rgb, alpha) at render size ÷ Q.cloudDiv
  const mapRT = new T3.RenderTarget(4, 4, rtOpt(T3.UnsignedByteType)); mapRT.texture.name = 'sky3.cloudmap'; mapRT.texture.wrapS = mapRT.texture.wrapT = T3.ClampToEdgeWrapping; // cloud shadow map (r = light reaching the receiver), G.cloudMap.size m around the camera
  const histA = new T3.RenderTarget(4, 4, rtOpt(T3.HalfFloatType)), histB = new T3.RenderTarget(4, 4, rtOpt(T3.HalfFloatType)); histA.texture.name = 'sky3.cloudA'; histB.texture.name = 'sky3.cloudB'; // t ≥ 8 temporal reprojection (cut C3): resolved · previous resolved
  const cloudT = texture(cloudRT.texture), mapT = texture(mapRT.texture), curT = texture(cloudRT.texture), histT = texture(histB.texture), cpT = texture(histA.texture); // cloudT → histA on reprojection tiers (onQuality: same format, no recompile)

  const drift = () => vec2(GU.wind.x, GU.wind.y).mul(GU.wind.z.mul(GU.time).mul(4)); // wind drift of the cloud field (m)
  const low = l => smoothstep(0, .3, l.y).oneMinus(); // 1 = low light
  const skyBase = Fn(([rd]) => { // atmosphere without clouds / sun disc (HDR linear) for the sky, fog in-scatter, reflections, ambient: old skyBase + Rayleigh airmass tint + Mie haze aureole
    const s = U.sun, mu = max(dot(rd, s), 0), h = max(rd.y, 0);
    const day = smoothstep(-.12, .25, s.y), gold = smoothstep(0, .42, s.y);
    const zen = mix(vec3(.012, .02, .05), vec3(.07, .2, .52), day);
    const hor = mix(vec3(.62, .3, .14), vec3(.5, .64, .8), gold).mul(mix(.2, 1, day));
    const c = mix(hor, zen, pow(h, .42)).toVar();
    const warm = mix(vec3(1, .42, .13), vec3(1, .86, .68), gold);
    c.addAssign(warm.mul(pow(mu, 6).mul(.22).add(pow(mu, 48).mul(.5)).add(pow(mu, 400).mul(1.5))).mul(day.mul(.75).add(.25)));
    c.mulAssign(mix(vec3(1), vec3(1.06, 1, .9), saturate(min(h.add(.035).reciprocal(), 28).mul(.02).mul(day)))); // Rayleigh airmass: the low sky loses blue
    c.addAssign(warm.mul(pow(mu, 12).mul(GU.haze.mul(.16)).mul(day))); // Mie: haze widens the aureole
    return mix(c, hor.mul(1.04), GU.haze.mul(exp(h.mul(-7))));
  });
  const hInt = (cy, dY, H) => { const x = dY.div(H), xs = select(abs(x).lessThan(1e-3), 1e-3, x), e0 = exp(cy.div(H).negate()); return select(abs(x).lessThan(1e-3), e0.mul(x.mul(-.5).add(1)), e0.sub(exp(max(cy.add(dY), H.mul(-20)).div(H).negate())).div(xs)); }; // mean of exp(−y/H) from height cy over a rise dY (old (1 − e^−x)/x form without inf·0)
  const fogT = Fn(([P, cam]) => { // per-channel transmittance cam → P: height fog (scale 1200 m, blue first) + optional ground mist (G.env.mist)
    const v = P.sub(cam), d = length(v), cy = max(cam.y, 0), hf = hInt(cy, v.y, float(1200)), mf = hInt(cy, v.y, U.mistH);
    return exp(vec3(.8, 1, 1.3).mul(GU.fogDen.mul(GU.haze.mul(2).add(1)).mul(d).mul(hf).add(U.mist.mul(d).mul(mf))).negate());
  });
  const fin = x => select(floatBitsToUint(x).bitAnd(uint(0x7fffffff)).greaterThan(uint(0x7f800000)), float(0), clamp(x, 0, 40)); // NaN → 0 by its bit pattern (core.js rule: relaxed / fast math need not make min / clamp filter NaN) · else 0 … 40
  const fogAt = Fn(([col, P]) => { // atmospheric perspective of a surface colour at world P seen from the current render camera (scene.fogNode: the last stage of every fog material → no NaN reaches TRAA history / bloom)
    const rd = normalize(P.sub(cameraPosition)), T = fogT(P, cameraPosition);
    const c = col.mul(T).add(skyBase(normalize(vec3(rd.x, abs(rd.y).mul(.25).add(.015), rd.z))).mul(T.oneMinus())).toVar();
    return vec3(fin(c.x), fin(c.y), fin(c.z));
  });
  const cloudVis = Fn(([P]) => { // light reaching P through the clouds: 1 … .22 · 1 without a map (t1–t2) · low light → the average 1 − .45·cloud (shadows kilometres long)
    const m = GU.cmap, t = mapT.sample(P.xz.sub(m.xy).mul(m.z).add(.5)).level(0).r;
    return select(m.w.greaterThan(.5), mix(GU.cloud.mul(-.45).add(1), t, saturate(GU.sunDir.y.mul(6).sub(.4))), 1);
  });
  const cloudShadow = Fn(([P]) => mix(.35, 1, cloudVis(P))); // factor on the sun / moon light — already inside G.sunLight.colorNode (lit materials must not apply it again)
  const sunc = (c, l) => mix(mix(c, vec3(dot(c, vec3(.3, .6, .1))), .8), c.mul(vec3(1, .78, .55)), low(l)); // light colour on clouds: white by day, golden when low
  const amb = Fn(() => { const l = GU.sunDir, lo = low(l); return skyBase(normalize(vec3(l.x.negate(), .6, l.z.negate()))).mul(lo.mul(.6).add(.75)).add(GU.sunCol.mul(lo.oneMinus().mul(.05))); }); // sky light on clouds (violet at dusk)
  const ambAt = Fn(([N]) => { const k = skyBase(normalize(vec3(N.x, abs(N.y).mul(.6).add(.4), N.z))); return mix(k, vec3(dot(k, vec3(.33))), .3).mul(N.y.mul(.35).add(.65)).mul(GU.indoor.mul(-.88).add(1)); }); // old hemisphere ambient (custom unlit materials)

  const densC = Fn(([p]) => { // cloud density, coarse: weather map × Worley volume × height profile (old dens(p, false))
    const h = p.y.sub(U.cb).div(U.ct), q = p.xz.add(drift()), w = vn(q.div(7000)), hh = h.div(w.mul(.7).add(.3));
    const e = clamp(V(vec3(q.div(8000), h.mul(.26))).sub(1.05).add(U.cov).sub(float(.5).sub(w).mul(1.05)).sub(hh.mul(hh).mul(.2)).mul(5.5), 0, 1);
    return e.mul(e).mul(smoothstep(0, .05, h)).mul(smoothstep(.75, 1, hh).oneMinus()).mul(step(0, h)).mul(step(h, 1));
  });
  const densF = Fn(([p]) => { // fine: + detail bumps and edge erosion where the coarse density is positive (old dens(p, true))
    const h = p.y.sub(U.cb).div(U.ct), q = p.xz.add(drift()), w = vn(q.div(7000)), hh = h.div(w.mul(.7).add(.3));
    const d = V(vec3(q.div(8000), h.mul(.26))).sub(1.05).add(U.cov).sub(float(.5).sub(w).mul(1.05)).sub(hh.mul(hh).mul(.2)).toVar();
    If(d.greaterThan(0).and(h.greaterThanEqual(0)).and(h.lessThanEqual(1)), () => {
      const e = V(vec3(q.div(1300), h.mul(1.5)));
      d.addAssign(e.sub(.6).mul(.35).mul(min(d.mul(8), 1)).sub(e.oneMinus().mul(.17).mul(max(d.mul(5).oneMinus(), 0))));
    });
    const c = clamp(d.mul(5.5), 0, 1);
    return c.mul(c).mul(smoothstep(0, .05, h)).mul(smoothstep(.75, 1, hh).oneMinus()).mul(step(0, h)).mul(step(h, 1));
  });
  const hg = (mu, k) => float(1 - k * k).div(pow(mu.mul(-2 * k).add(1 + k * k), 1.5)); // Henyey–Greenstein
  const above = cam => smoothstep(-400, 0, cam.y.sub(U.cb)); // 0 below the layer → 1 inside / above
  const viewRay = () => normalize(U.cf.add(U.cr.mul(screenUV.x.mul(2).sub(1))).add(U.cu.mul(screenUV.y.mul(-2).add(1)))); // main-camera ray through this pixel (screenUV is y-down on both backends)

  const marchFrag = Fn(() => { // volumetric cumulus → cloudRT (rgb = colour × opacity, a): dual-lobe HG with knee, multiple-scattering approx, powder, bright tops / dark bases, aerial fade, silver lining
    const rd = viewRay().toVar(), cam = U.cam, ab = above(cam).toVar(), ry = select(abs(rd.y).lessThan(1e-4), 1e-4, rd.y);
    const ya = U.cb.sub(cam.y).div(ry), yb = ya.add(U.ct.div(ry)), ki = ab.mul(saturate(U.cb.add(U.ct).sub(cam.y).div(400).add(.5))).toVar(); // ray-slab intersection · inside the layer: short visibility
    const ta = max(min(ya, yb), 0).toVar(), tb = min(max(ya, yb), ta.add(6e4).sub(ki.mul(3.8e4))).toVar();
    const res = vec4(0).toVar();
    If(tb.greaterThan(ta).and(GU.cloud.greaterThan(0)).and(ab.greaterThan(0).or(rd.y.greaterThanEqual(.03))), () => {
      const HZ = skyBase(normalize(vec3(rd.x, .015, rd.z))).toVar(), kf = GU.fogDen.mul(GU.haze.mul(GU.haze).mul(1.5).add(.3)).mul(ab).toVar();
      const s = GU.sunDir, mu = dot(rd, s).toVar(), A = amb().toVar(), lo = low(s).toVar(), S = sunc(GU.sunCol, s).mul(mix(vec3(1), vec3(1, .74, .8), lo)).toVar();
      const ph0 = mix(hg(mu, -.3), hg(mu, .5), .5).add(hg(mu, .85).mul(lo.mul(.05).add(.04))), ph1 = ph0.mul(1.5).div(ph0.mul(.22).add(1)); // knee
      const ph = mix(ph1, pow(max(mu, 0), 24).mul(7).add(.3), lo).toVar(); // low sun: narrow forward lobe
      const fN = max(U.steps, 1), c0 = ta.add(300), gk = pow(tb.add(c0).div(ta.add(c0)), fN.reciprocal()).sub(1).toVar(); // below: even steps · inside / above: proportional to distance
      const dt = mix(tb.sub(ta).div(fN), ta.add(c0).mul(gk), ab).toVar();
      const px = floor(screenUV.div(U.ctx)), t = ta.add(dt.mul(fract(dot(px, vec2(.5, .75)).add(U.jit)))).toVar(); // 2×2 jitter (+ per-frame offset on TRAA tiers)
      const T = float(1).toVar(), L = vec3(0).toVar(), al = float(0).toVar(), sl = lo.mul(3).add(1).toVar();
      Loop(U.steps, () => {
        const p = cam.add(rd.mul(t)).toVar(), d = densF(p).toVar();
        If(d.greaterThan(0), () => {
          const od = float(0).toVar(); // optical depth toward the light
          Loop({ start: 1, end: U.taps.add(1), type: 'int', condition: '<' }, ({ i }) => { const j = float(i); od.addAssign(densC(p.add(s.mul(j.mul(j).mul(U.tapD).mul(sl)))).mul(j.mul(2).sub(1)).mul(U.tapW)); });
          od.mulAssign(lo.mul(3.5).add(1)); // low light: long path
          const h = p.y.sub(U.cb).div(U.ct);
          const lt = ph.mul(exp(od.negate())).add(lo.mul(-.7).add(1).mul(exp(od.mul(-.2)).mul(.22).add(exp(od.mul(-.04)).mul(.05)))) // multiple scattering
            .mul(exp(d.mul(-6).sub(od.mul(2))).mul(mu.mul(-.5).add(.5)).mul(.5).oneMinus()); // powder
          const e = exp(d.mul(-.009).mul(dt)).toVar(), w = T.mul(e.oneMinus()).mul(exp(t.mul(ki).mul(-1.4e-4))).toVar();
          al.addAssign(w);
          const lit = S.mul(lt.mul(lo.mul(.5).add(.6).add(float(.6).sub(lo).mul(h))).add(vec3(.1, .045, .08).mul(lo).mul(h.oneMinus()).mul(exp(od.mul(-.3))))).add(A.mul(h.mul(1.1).add(.25)).mul(d.mul(-.5).add(1))); // bright tops · dark bases
          L.addAssign(mix(HZ, lit, exp(t.mul(kf).negate())).mul(w));
          T.mulAssign(e);
        });
        If(T.lessThan(.02), () => { Break(); });
        t.addAssign(dt); dt.assign(mix(dt, t.add(c0).mul(gk), ab));
      });
      res.assign(vec4(L.add(S.mul(hg(mu, .75)).mul(lo.add(.5)).mul(smoothstep(.4, .9, lo).oneMinus()).mul(.35).mul(T).mul(T.oneMinus())), al)); // silver lining (day only)
    });
    return res;
  })();
  const mapFrag = Fn(() => { // cloud shadow map → mapRT: 8 coarse density samples along the light from the receiver plane (ground, or the camera height when flying)
    const l = GU.sunDir, s = normalize(vec3(l.x, max(l.y, .15), l.z)).toVar(), m = GU.cmap, cam = U.cam;
    const y0 = select(cam.y.greaterThan(U.cb.mul(.5)), cam.y, 0).toVar();
    const P = vec3(m.x, y0, m.y).add(vec3(screenUV.x.sub(.5), 0, screenUV.y.sub(.5)).div(m.z)).toVar();
    const od = float(0).toVar();
    for (let j = 0; j < 8; j++) { const h = U.cb.add(U.ct.mul((j + .5) / 8)); od.addAssign(densC(P.add(s.mul(h.sub(y0).div(s.y)))).mul(step(y0, h))); }
    return vec4(vec3(mix(.22, 1, exp(od.mul(-.8)))), 1);
  })();

  const resolveFrag = Fn(() => { // t ≥ 8: this frame's march + the previous result reprojected by direction (clouds are kilometres away) and clamped to the 4-neighbourhood → histA
    const uv = screenUV, d = U.ctx, c = curT.sample(uv).level(0).toVar();
    const n1 = curT.sample(uv.add(vec2(d.x, 0))).level(0), n2 = curT.sample(uv.sub(vec2(d.x, 0))).level(0), n3 = curT.sample(uv.add(vec2(0, d.y))).level(0), n4 = curT.sample(uv.sub(vec2(0, d.y))).level(0);
    const mn = min(min(min(n1, n2), min(n3, n4)), c), mx = max(max(max(n1, n2), max(n3, n4)), c);
    const rd = viewRay().toVar(), z = dot(rd, U.pf).toVar(), zs = max(z, 1e-4);
    const pv = vec2(dot(rd, U.pr).div(dot(U.pr, U.pr)).div(zs).mul(.5).add(.5), dot(rd, U.pu).div(dot(U.pu, U.pu)).div(zs).mul(-.5).add(.5)).toVar(); // previous screen position of this ray (same y-down convention as viewRay)
    const ok = U.hist.greaterThan(.5).and(z.greaterThan(.05)).and(pv.x.greaterThanEqual(0)).and(pv.x.lessThanEqual(1)).and(pv.y.greaterThanEqual(0)).and(pv.y.lessThanEqual(1));
    return select(ok, mix(clamp(histT.sample(pv).level(0), mn, mx), c, .25), c);
  })();
  const copyFrag = Fn(() => cpT.sample(screenUV).level(0))(); // histA → histB (fixed bindings: no per-frame texture swaps)

  const layer2D = Fn(([v, cam]) => { // t1 cloud layer (no march): one plane at base + .35·thickness, lit like the cumulus → premultiplied rgb, a
    const hc = U.cb.add(U.ct.mul(.35)), ry = select(abs(v.y).lessThan(1e-3), 1e-3, v.y), tr = hc.sub(cam.y).div(ry); // aerial perspective: in the composite
    const q = cam.add(v.mul(max(tr, 0))).xz.add(drift()).div(2600), n = fb(q, 3).add(vn(q.mul(4.1).add(3)).mul(.25)).div(1.25).toVar(), cv = min(GU.cloud, 1.3);
    const a = smoothstep(cv.mul(-.45).add(.78), cv.mul(-.4).add(1.08), n.mul(1.2)).mul(step(0, tr)).mul(smoothstep(0, .08, abs(v.y)));
    const l = GU.sunDir, lo = low(l), mu = max(dot(v, l), 0);
    const col = sunc(GU.sunCol, l).mul(lo.mul(.25).add(.45).add(pow(mu, 8).mul(.6))).mul(n.sub(.55).mul(.9).add(.75)).add(amb().mul(.9));
    return vec4(col.mul(a), a);
  });
  const skyFrag = Fn(() => { // the sky (after the opaques, at the far plane): base + haze band + far ground + Milky Way + stars + moon + sun lobes + cirrus + cumulus + sun disc
    const v = normalize(positionLocal).toVar(), cam = U.cam, s = U.sun, l = GU.sunDir;
    const mu = max(dot(v, s), 0).toVar(), lo = low(s).toVar(), Ss = sunc(U.sunCol, s).toVar(), Sl = sunc(GU.sunCol, l).toVar();
    const r = mu.oneMinus().div(5e-5).oneMinus().toVar(), ew = max(fwidth(r).mul(1.5), .12).toVar(); // sun disc edge (AA) · derivatives at the top level only (uniform control flow)
    const sp = v.mul(140).toVar(), sw = max(length(fwidth(sp)), .09).toVar(); // star cells (≥ 1 px)
    const mo = U.moon, ex = normalize(cross(select(abs(mo.y).greaterThan(.99), vec3(1, 0, 0), vec3(0, 1, 0)), mo)).toVar(), ey = cross(mo, ex).toVar();
    const mdx = dot(v, ex).div(.0105).toVar(), mdy = dot(v, ey).div(.0105).toVar(), md = length(vec2(mdx, mdy)).toVar(), maa = max(fwidth(md).mul(1.2), .02).toVar(); // moon disc coordinates (radius .0105 rad)
    const y = max(v.y, 0), m4 = mu.mul(mu).mul(mu).mul(mu);
    const c = skyBase(normalize(vec3(v.x, max(v.y, abs(v.y).mul(U.story.mul(-.25).add(.25)).add(.015)), v.z))).toVar(); // below the horizon = the fogAt convergence colour
    c.mulAssign(mix(vec3(1), mix(vec3(.64, .81, 1), vec3(1.2, .78, 1.22), lo), exp(y.mul(-25)).oneMinus().mul(exp(y.mul(-4))).mul(mix(smoothstep(.3, .5, GU.haze).oneMinus(), m4.mul(-.8).add(1), lo)))); // haze band: blue by day, rose at dusk
    If(v.y.lessThan(0).and(U.story.greaterThan(.5)), () => { // far procedural ground (sea · fields · forest): slope light × cloud shadow, fogged
      const hg0 = max(cam.y, 60), t = min(hg0.div(v.y.negate()), 4e5), P = cam.add(vec3(v.x.mul(t), hg0.negate(), v.z.mul(t))).toVar(), p = P.xz.div(4000).toVar();
      const q = vec3(p.mul(.4), .2).toVar(), hl = V(q).toVar(), e = vn(p.mul(.22).add(5)).add(hl.mul(.6)).toVar(), f = vn(p.mul(50).add(hl.mul(20))).toVar();
      const al = mix(vec3(.02, .06, .1), mix(vec3(.13, .2, .07).add(vec3(.14, .05, .02).mul(f)), vec3(.04, .08, .03), smoothstep(.72, .86, e.add(f.mul(.05)))), smoothstep(0, .012, e.sub(.54)));
      const sh = densC(P.add(l.div(max(l.y, .15)).mul(U.cb.add(U.ct.mul(.3)).sub(P.y)))).mul(-.7).add(1);
      const lit = Sl.mul(max(l.y, 0)).mul(max(V(q.add(vec3(l.xz.mul(.025), 0))).sub(hl).mul(8).add(1), .2)).mul(sh).add(amb());
      c.assign(mix(c, al.mul(lit), fogT(P, cam)));
    });
    const ni = smoothstep(-.14, .02, s.y).oneMinus().toVar(), day = smoothstep(-.12, .25, s.y);
    If(ni.greaterThan(0).and(v.y.greaterThan(-.02)), () => { // night: Milky Way + stars (≥ 1 px, warm / cold, faint twinkle, denser along the band)
      const b = dot(v, vec3(.42, .5, -.76).normalize()), core = exp(b.mul(b).mul(-90)).toVar();
      const lane = smoothstep(.62, .82, V(v.mul(2.2).add(.7))).mul(exp(b.mul(b).mul(-140)));
      const mw = exp(b.mul(b).mul(-26)).mul(V(v.mul(1.1).add(.5)).mul(V(v.mul(3.3).add(.2))).mul(1.7).add(.25)).mul(lane.mul(-.75).add(1));
      c.addAssign(mix(vec3(.5, .58, .85), vec3(.95, .82, .66), core).mul(mw).mul(.02).mul(ni).mul(smoothstep(0, .3, v.y)));
      const h = hash33(floor(sp)).toVar(), d = length(fract(sp).sub(.5).sub(h.sub(.5).mul(.6)));
      const tw = sin(GU.time.mul(h.z.mul(3).add(2)).add(h.x.mul(80))).mul(.18).add(1);
      c.addAssign(mix(vec3(1, .82, .62), vec3(.7, .85, 1), h.z).mul(ni).mul(step(float(.98).sub(core.mul(.012)), h.x)).mul(h.y).mul(smoothstep(0, sw, d).oneMinus()).mul(float(.06).div(sw.mul(sw))).mul(smoothstep(0, .25, v.y)).mul(tw));
    });
    const mvis = day.mul(-.8).add(1).mul(smoothstep(-.02, .02, mo.y)).toVar(), cm = dot(v, mo).toVar(); // the moon: mostly at night
    If(cm.greaterThan(.99).and(mvis.greaterThan(0)), () => { // moon disc: sphere lit by the real sun → phase · maria · earthshine · glow by phase
      const nz = sqrt(max(mdx.mul(mdx).add(mdy.mul(mdy)).oneMinus(), 0)), N = ex.mul(mdx).add(ey.mul(mdy)).sub(mo.mul(nz));
      const lit = smoothstep(-.04, .1, dot(N, s)), mv = vec2(mdx, mdy);
      const alb = vn(mv.mul(2.6).add(11)).mul(.25).add(.75).sub(smoothstep(.55, .75, vn(mv.mul(1.6).add(3))).mul(.22));
      c.assign(mix(c, vec3(1, .97, .9).mul(lit.mul(alb).mul(1.5).add(.012)), smoothstep(maa.negate(), maa, md.oneMinus()).mul(mvis)));
      c.addAssign(vec3(.6, .7, 1).mul(pow(max(cm, 0), 2500).mul(.3).add(pow(max(cm, 0), 300).mul(.05))).mul(dot(mo, s).mul(-.5).add(.5)).mul(mvis));
    });
    c.addAssign(Ss.mul(pow(mu, 5000).mul(4).add(pow(mu, 700).mul(lo.mul(.6).add(1))).add(pow(mu, 70).mul(lo.mul(.15).add(.12)))).mul(smoothstep(0, .05, v.y))); // sun halo
    If(v.y.greaterThan(0), () => { // cirrus at 9 km (lit by the light: sun, or moon at night)
      const t = float(9000).div(v.y.add(.08)), p = cam.xz.add(v.xz.mul(t)).add(drift().mul(2)).div(9000).toVar();
      const a = smoothstep(.5, .95, fb(p.mul(vec2(.6, 2.6)).add(fb(p.mul(1.3), 2).mul(1.2)), 3)).mul(GU.cloud.mul(.4).add(.2)).mul(exp(t.mul(-2e-5))).mul(smoothstep(0, .15, v.y));
      c.assign(mix(c, Sl.mul(pow(max(dot(v, l), 0), 5).mul(1.6).add(.28)).add(amb()), a));
    });
    const ov = smoothstep(.55, .95, GU.cloud).mul(smoothstep(-.05, .15, v.y)).toVar(); // overcast (cloud ≳ .6): a grey deck above the cumulus hides the blue, cirrus, stars, moon and sun disc
    If(ov.greaterThan(0), () => { const A = amb().toVar(); c.assign(mix(c, Sl.mul(pow(max(dot(v, l), 0), 3).mul(.25).add(.12)).mul(max(l.y.add(.1), 0)).add(mix(A, vec3(dot(A, vec3(.3, .6, .1))), .7).mul(.9)), ov)); });
    const k = vec4(0).toVar();
    If(GU.cloud.greaterThan(0), () => { // no clouds: the march RT is not rendered (stale) → skipped
      If(U.march.greaterThan(.5), () => { // cumulus from the ½–¼ res march: 4-tap tent
        const d = U.ctx.mul(.5), e = vec2(d.x, d.y.negate()), uv = clamp(screenUV, d.mul(2), d.mul(2).oneMinus()).toVar();
        k.assign(cloudT.sample(uv.add(d)).level(0).add(cloudT.sample(uv.sub(d)).level(0)).add(cloudT.sample(uv.add(e)).level(0)).add(cloudT.sample(uv.sub(e)).level(0)).mul(.25));
      }).Else(() => { k.assign(layer2D(v, cam)); });
    });
    const D = drift(), q = cam.add(v.mul(9000)).add(vec3(D.x, 0, D.y)).div(1500).toVar(), n = mix(V(q), V(q.mul(3.1)), .3).toVar(); // full-res erosion of the soft edges
    const ab = above(cam).toVar(), fT = mix(min(exp(cam.y.sub(U.cb).sub(U.ct.mul(.35)).div(max(v.y, .03)).mul(GU.fogDen).mul(GU.haze.mul(GU.haze).mul(1.5).add(.08))), 1), 1, ab); // from below: aerial perspective of the cloud deck
    const a = smoothstep(n.mul(.3).sub(.1), n.mul(.3).add(.6), k.w).mul(mix(smoothstep(.03, .08, v.y), 1, ab)).toVar(), T = a.oneMinus(); // coverage (dense fog greys the deck toward the horizon colour instead of clearing it: overcast stays overcast)
    const kc = mix(skyBase(normalize(vec3(v.x, .015, v.z))), k.xyz.div(max(k.w, 1e-3)).mul(n.mul(.6).add(.7)), fT);
    c.addAssign(Ss.mul(smoothstep(0, ew, r)).mul(sqrt(max(r, 0)).mul(9).add(3)).mul(smoothstep(-.03, .03, v.y)).mul(T).mul(T).mul(ov.oneMinus())); // sun disc behind the clouds
    return vec4(c.mul(T).add(kc.mul(a)), 1);
  })();
  const envFrag = Fn(() => { // PMREM capture: sky + overcast cover + lit ground below the horizon (no sun disc: the DirectionalLight carries the sun)
    const v = normalize(positionLocal).toVar(), l = GU.sunDir, A = amb().toVar();
    const c = skyBase(normalize(vec3(v.x, max(v.y, 0).add(.015), v.z))).toVar();
    const cov = min(saturate(GU.cloud.mul(.85)), .92).mul(smoothstep(-.02, .2, v.y));
    c.assign(mix(c, sunc(GU.sunCol, l).mul(pow(max(dot(v, l), 0), 4).mul(.5).add(.35)).mul(max(l.y.add(.1), 0)).add(A), cov.mul(.85)));
    c.assign(mix(c, vec3(.11, .1, .08).mul(GU.sunCol.mul(max(l.y, 0)).mul(GU.cloud.mul(-.45).add(1)).add(A.mul(.8))), smoothstep(0, -.18, v.y)));
    c.addAssign(vec3(.6, .7, 1).mul(pow(max(dot(v, U.moon), 0), 60).mul(.02)).mul(smoothstep(-.14, .02, U.sun.y).oneMinus()));
    return vec4(c, 1);
  })();
  const fogNode = Fn(() => vec4(fogAt(output.rgb, positionWorld), output.a))(); // scene.fogNode: set once in init, never replaced (its cache key is part of every program)
  const lightNode = Fn(() => U.lightCol.mul(cloudShadow(positionWorld)))(); // G.sunLight.colorNode: three reads it when the light node is built → set before the first compile · core3 copies it to a replaced sun

  G.tsl = Object.assign(G.tsl || {}, { skyBase, fogAt, fogT, cloudVis, cloudShadow, ambAt, fogNode, sunDir: U.sun, sunCol: U.sunCol, moonDir: U.moon, cloudBase: U.cb, cloudThick: U.ct, vol: volT, cloudMap: mapT }); // shared TSL (call inside a Fn)

  const skyMat = new T3.MeshBasicNodeMaterial({ side: T3.BackSide, depthWrite: false, fog: false }); skyMat.name = 'sky3.sky'; skyMat.lights = false; // depth test LessEqual at the far plane after the opaques: only pixels nothing covered
  skyMat.colorNode = skyFrag;
  skyMat.vertexNode = Fn(() => { const c = cameraProjectionMatrix.mul(vec4(modelViewMatrix.mul(vec4(positionLocal, 0)).xyz, 1)); return vec4(c.x, c.y, c.w.mul(U.farZ), c.w); })(); // direction only (w = 0) · depth = the far plane
  const sky = new T3.Mesh(new T3.SphereGeometry(1, 48, 24), skyMat); sky.name = 'sky3'; sky.frustumCulled = false; sky.renderOrder = 1e9; sky.scale.setScalar(5e4); // follows the camera · > 20 km (G-VIS does not count it as content)
  const mkQuad = (node, name) => { const m = new T3.NodeMaterial(); m.name = name; m.fragmentNode = node; m.depthTest = m.depthWrite = false; m.fog = false; m.lights = false; return new T3.QuadMesh(m); };
  const marchQ = mkQuad(marchFrag, 'sky3.march'), mapQ = mkQuad(mapFrag, 'sky3.map'), resolveQ = mkQuad(resolveFrag, 'sky3.resolve'), copyQ = mkQuad(copyFrag, 'sky3.copy');
  const envMat = new T3.MeshBasicNodeMaterial({ side: T3.BackSide, depthWrite: false, depthTest: false, fog: false }); envMat.name = 'sky3.env'; envMat.lights = false; envMat.colorNode = envFrag;
  const envScene = new T3.Scene(), envCubes = {}, cubeCam = new T3.CubeCamera(.1, 100, null); envScene.add(new T3.Mesh(new T3.SphereGeometry(10, 32, 16), envMat));
  const st = { pmrem: 0, pmremMs: 0, march: 0, map: 0, rp: 0, key: '' }; // G.sky3.stats: PMREM regenerations · last regeneration ms · march / map / reprojection frames
  let pmrem = null, pmremRT = null, envN = 64, envKey = '', envT = -1e9, envF = -1e9, envForce = 1, mapN = 0, ready = 0, rp = 0, volGen = 0; const pc = new T3.Vector3(); // rp = temporal reprojection on (t ≥ 8 with the march) · pc = previous camera position
  const cube = n => envCubes[n] || (envCubes[n] = new T3.CubeRenderTarget(n, { type: T3.HalfFloatType, generateMipmaps: false, depthBuffer: false })); // one capture target per size (tier changes only)
  const moonDir = () => { const M = G.env.moon || G.tkwMap && G.tkwMap.moon, d = M && M.dir || [-.45, .62, .5], k = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / k, d[1] / k, d[2] / k]; }; // same rule as core3 syncEnv
  const keyOf = () => { const e = G.env, c = G.sun.col, m = moonDir(), r = (x, k) => Math.round((+x || 0) * k); return [r(e.sunEl, 4), r(e.sunAz, 2), r(e.haze, 100), r(e.cloud, 100), r(c[0] + c[1] + c[2], 20), r(m[0], 50), r(m[1], 50), r(m[2], 50), G.mode, envN].join(','); }; // what the PMREM depends on (quantised)
  const lightSync = () => { const L = G.sunLight; if (L) U.lightCol.value.set(L.color.r, L.color.g, L.color.b).multiplyScalar(L.intensity); }; // re-read G.sunLight every time (setQuality may replace it)
  const sync = () => { // G.env / G.sun / G.camera → sky3 uniforms (prepare: after core3 syncEnv · no renderer calls)
    const e = G.env, d = G.sun.dir, c = G.sun.col, m = moonDir(), cb = +(e.cloudBase ?? (G.mode === 'story' ? 1000 : 1500));
    U.sun.value.set(d[0], d[1], d[2]); U.sunCol.value.set(c[0], c[1], c[2]); U.moon.value.set(m[0], m[1], m[2]);
    U.cb.value = cb; U.ct.value = Math.max(+(e.cloudTop ?? cb + 2000) - cb, 100); U.cov.value = .85 * Math.pow(Math.max(+e.cloud || 0, 0), .7); U.story.value = G.mode === 'story' ? 1 : 0;
    U.mist.value = Math.max(+e.mist || 0, 0); U.mistH.value = Math.max(+e.mistH || 40, 1);
    lightSync();
    const C = G.camera; C.updateMatrixWorld(); const me = C.matrixWorld.elements, ty = Math.tan(C.fov * Math.PI / 360) / (C.zoom || 1), tx = ty * C.aspect;
    U.cam.value.setFromMatrixPosition(C.matrixWorld); U.cr.value.set(me[0], me[1], me[2]).normalize().multiplyScalar(tx); U.cu.value.set(me[4], me[5], me[6]).normalize().multiplyScalar(ty); U.cf.value.set(-me[8], -me[9], -me[10]).normalize();
    sky.position.copy(U.cam.value);
    const M = G.cloudMap, px = M.size / (mapN || 1); M.x = Math.round(U.cam.value.x / px) * px; M.z = Math.round(U.cam.value.z / px) * px; // map centre: the camera, snapped to whole texels
    GU.cmap.value.set(M.x, M.z, 1 / M.size, M.view && mapN && (+e.cloud || 0) > 0 ? 1 : 0); // no clouds → no (stale) map
    U.jit.value = G.Q && G.Q.aa === 'traa' ? (G.frame * .6180339887) % 1 : 0; // temporal jitter only where TRAA resolves it (static pattern otherwise: no shimmer)
  };
  const runPass = f => { const R = G.R, r0 = R.getRenderTarget(), mrt = R.getMRT(), ac = R.autoClear; R.setMRT(null); R.autoClear = true; try { f(R); } finally { R.setRenderTarget(r0); R.setMRT(mrt); R.autoClear = ac; } }; // own targets: no MRT, cleared, previous target restored
  const regen = () => { // sky → my CubeCamera → PMREMGenerator.fromCubemap into ONE reused 256 target (no Object3D is created)
    const t0 = performance.now(), rt = cube(envN);
    runPass(R => { cubeCam.renderTarget = rt; cubeCam.update(R, envScene); pmremRT = pmrem.fromCubemap(rt.texture, pmremRT); });
    st.pmrem++; st.pmremMs = +(performance.now() - t0).toFixed(1); envT = performance.now(); envF = G.frame; envForce = 0; st.key = envKey;
  };
  const onEnv = force => { // PROVIDES: regenerate the PMREM when the env values changed (≤ 1 per 0.5 s wall clock live · ≤ 1 per 15 frames under ?step, paused or not) · force = even if unchanged
    if (!pmrem || !G.R) return false;
    if (force) envForce = 1;
    const k = keyOf(); G.envDirty = 0;
    if (k === envKey && !envForce) return false;
    if (!envForce && (G.params.has('step') ? Math.abs(G.frame - envF) < 15 : performance.now() - envT < 500)) { G.envDirty = 1; return false; } // throttled: retried next frame
    envKey = k; regen(); return true;
  };
  G.sky3 = { mesh: sky, onEnv, stats: st, cloudRT, mapRT, histRT: histA, uniforms: U, get envRT() { return pmremRT; }, get reproject() { return rp; } };
  { const d0 = G.diag; G.diag = () => d0() + (pmrem ? ` · sky env ${st.pmrem}` : ''); } // PMREM regenerations in the diag line (acceptance: not per frame)

  const mod = {
    async init() {
      G.scene.add(sky); G.warm(sky); // the sky Object3D (G.sky3.mesh)
      if (!G.scene.background && !G.scene.backgroundNode) G.scene.background = new T3.Color(0, 0, 0); // core3's default gradient is not needed: the sky mesh covers every empty pixel
      G.scene.fogNode = fogNode;
      if (G.sunLight) G.sunLight.colorNode = lightNode;
      U.farZ.value = G.revZ ? 0 : 1;
      try { if (G.pool && G.pool.vol) { const g = ++volGen, t = await G.pool.vol(); if (t && g === volGen) volT.value = t; } } catch (e) { G.err && G.err('[sky3] vol ' + (e && e.message || e)); }
      mod.onQuality(G.Q, 1); sync();
      const R = G.R; if (!R) return;
      pmrem = new T3.PMREMGenerator(R);
      regen(); G.setEnvNode(pmremTexture(pmremRT.texture)); envForce = 1; envT = envF = -1e9; // before the warm-up: every material compiles with this environment node once · this capture saw core3's G.U defaults (no syncEnv yet) → no key, no throttle: the first compute regenerates from the synced env
      runPass(R => { R.setRenderTarget(mapRT); mapQ.render(R); R.setRenderTarget(cloudRT); marchQ.render(R); R.setRenderTarget(histA); resolveQ.render(R); R.setRenderTarget(histB); copyQ.render(R); }); ready = 1; // compile every pass at boot (no compiles mid-play)
    },
    onQuality(Q, boot) { // per tier, uniforms only (no program changes): march steps / taps / RT scale · cloud shadow map size · env capture size · pool volume size
      Q = Q || G.Q || {}; const n0 = Q.cloudSteps | 0, hi = (Q.level | 0) >= 2;
      U.steps.value = n0; U.march.value = n0 > 0 ? 1 : 0; U.taps.value = hi ? 4 : 2; U.tapD.value = hi ? 45 : 90; U.tapW.value = hi ? .4 : 1;
      rp = n0 > 0 && (Q.tier | 0) >= 8 ? 1 : 0; cloudT.value = rp ? histA.texture : cloudRT.texture; U.hist.value = 0; // C3: reprojection only on t ≥ 8
      U.farZ.value = G.revZ ? 0 : 1;
      mapN = Q.cloudMap | 0;
      if (mapN) { if (mapRT.width !== mapN) mapRT.setSize(mapN, mapN); G.setCloudMap(mapT, 16000); } else G.setCloudMap(null, 16000);
      const n = Math.min(256, Math.max(32, Q.envRes | 0 || 64)); if (n !== envN) { envN = n; envForce = 1; } // PMREMGenerator works at ≥ 256 anyway (MIN_SIZE): captures above it buy nothing
      if (!boot && G.pool && G.pool.vol) { const g = ++volGen; G.pool.vol(G.pool.volSize ? G.pool.volSize(Q) : 0).then(t => { if (t && g === volGen) volT.value = t; }, () => { }); } // only the latest tier's volume lands (a slow 128³ job resolving after a cached 64³ one is dropped)
      mod.onResize();
    },
    onResize() { // march RT = render size ÷ Q.cloudDiv
      const T = G.targets || {}, dv = (G.Q && G.Q.cloudDiv) || 2, w = Math.max(4, Math.ceil((T.w || 640) / dv)), h = Math.max(4, Math.ceil((T.h || 360) / dv));
      if (cloudRT.width !== w || cloudRT.height !== h) { cloudRT.setSize(w, h); U.hist.value = 0; }
      const hw = rp ? w : 4, hh = rp ? h : 4; for (const t of [histA, histB]) if (t.width !== hw || t.height !== hh) { t.setSize(hw, hh); U.hist.value = 0; } // history targets: full march size only while reprojecting
      U.ctx.value.set(1 / w, 1 / h);
    },
    prepare() { sync(); }, // uniforms only (works in a logic-only STEP: no renderer calls)
    compute() { // before the main render: PMREM if the env changed · cloud shadow map · cumulus march
      if (!ready || !G.R) return;
      lightSync();
      if (G.envDirty || envForce) onEnv();
      if (!((+G.env.cloud || 0) > 0)) { U.hist.value = 0; return; }
      const m = mapN && G.cloudMap.view, c = U.march.value > 0, r = c && rp;
      if (r && (U.cf.value.dot(U.pf.value) < .98 || U.cam.value.distanceToSquared(pc) > 4e4)) U.hist.value = 0; // camera cut / big turn: no history
      if (m || c) runPass(R => { if (m) { R.setRenderTarget(mapRT); mapQ.render(R); st.map++; } if (c) { R.setRenderTarget(cloudRT); marchQ.render(R); st.march++; } if (r) { R.setRenderTarget(histA); resolveQ.render(R); R.setRenderTarget(histB); copyQ.render(R); st.rp++; } });
      U.hist.value = r ? 1 : 0; U.pf.value.copy(U.cf.value); U.pr.value.copy(U.cr.value); U.pu.value.copy(U.cu.value); pc.copy(U.cam.value);
    },
    onEnv,
  };
  G.register('sky', mod);
}
