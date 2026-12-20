'use strict'; // PEOPLE3 MATERIALS (G.pmat3, ENGINE 3 only): one TSL material per person kind (+ 'prop' = every weapon mesh) branching on the `mid` vertex attribute — a port of the old people WGSL fs (cloth by kind, belts, tabs, buttons, insignia, gloves, quilting, faces, eyes) to colour / roughness / normal nodes in bind space (`bpos`) under three PBR lighting: MeshSSSNodeMaterial skin (thickness on ears and hands), sheen on wool / cotton, clearcoat on leather / boots / wet eyes, pool tex.gen weave + noise detail, pore normal on t >= 6, cold moon rim at night (t >= 3). `?fv3=0` = MeshStandardNodeMaterial with the old colours only (A/B with the owner-tuned look). Never creates Three objects per frame; no Math.random.
{
  const T3 = typeof THREE3 !== 'undefined' ? THREE3 : null, YC = 1.635; // YC = head centre height in bind space (mod_people)
  const KN = ['rok', 'mask', 'nk', 'civ', 'nko', 'nkf', 'vil', 'suit', 'prop'], KD = { rok: 0, mask: 1, nk: 2, civ: 3, nko: 4, nkf: 5, vil: 6, suit: 7 }; // same numbers as mod_people KIND (= X[0].x)
  const P3 = G.pmat3 = { kinds: KN.slice(), fv3: !(G.params && G.params.get && G.params.get('fv3') === '0'), made: 0, cache: {}, tex: null, make: null, stats: null, pv: null }; // pv (WebGL2) = WEBGL_provoking_vertex first-vertex convention on (1) / missing (0) // fv3 false = ?fv3=0 simple path (A/B)
  if (G.pool && G.pool.want) { G.pool.want.add('noise'); G.pool.want.add('weave'); } // pool boot jobs (tex.gen) for the detail textures
  let N = null; // lazily built TSL kit (shared uniforms, texture nodes, helpers)
  const kit = () => {
    if (N) return N;
    const S = T3.TSL, { Fn, If, float, vec2, vec3, vec4, uniform, attribute, varying, mix, select, max, min, abs, sign, fract, floor, sin, cos, exp, pow, sqrt, length, normalize, dot, cross, atan, step, dFdx, dFdy, fwidth,
      positionWorld, positionView, positionViewDirection, normalView, normalWorld, cameraPosition, cameraViewMatrix, transformDirection, texture, Discard } = S;
    const ptex = (n, f) => { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) f(d, i * 4, i % n, (i / n) | 0); const t = new T3.DataTexture(d, n, n, T3.RGBAFormat, T3.UnsignedByteType); // placeholder until the pool texture lands (same format → same shader)
      t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = T3.NoColorSpace; t.name = 'pmat3.ph'; t.needsUpdate = true; return t; };
    const hsh = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) & 255; }; // integer hash (no Math.random)
    const NT = texture(ptex(64, (d, o, x, y) => { d[o] = d[o + 1] = d[o + 2] = 128; d[o + 3] = hsh(x, y); })), WT = texture(ptex(4, (d, o) => { d[o] = d[o + 1] = 128; d[o + 2] = 255; d[o + 3] = 128; })); // noise: A white (n3) · R/G fBm · B Worley — weave: RGB normal · A thread height
    const PX = texture(ptex(4, (d, o) => { d[o] = d[o + 1] = d[o + 2] = d[o + 3] = 0; })), PON = uniform(0); // 808 unit patch (TKW: tex/tkw/patch_808, the owner's wolf logo) · placeholder + switch until the asset lands (same shader, no recompile)
    const NI = uniform(1 / 64); // 1 / noise texture size (n3 cell = 1 texel, like the old 256² noiseTex)
    const U = G.U || {}, UT = U.tier || uniform(4), UL = U.level || uniform(1), UIN = U.indoor || uniform(0), USD = U.sunDir || uniform(new T3.Vector3(0, 1, 0)), USC = U.sunCol || uniform(new T3.Vector3(1, 1, 1)); // core3 shared uniforms (fallbacks for logic-only / Node runs)
    const I4 = new T3.Matrix4(), ou = k => uniform(new T3.Matrix4()).onObjectUpdate(({ object }) => object.userData && object.userData[k] || I4); // per-object rows of PAL (mod_people userData)
    const UX = ou('X'), UY = ou('gx'), UH = ou('head'); // X = row 18 (kind, seed, skin, hg | eyeClose, gazeX, gazeY, jaw | fp, bulk, faceW, curl | female, pm, scarf, conv) · gx = row 19 (gun parts · dot, glint | glint z, fold, mouthW, vr | brow raise, knit, smile, squint) · head = row 4 (head bone)
    const UN = uniform(0).onFrameUpdate(() => { const e = G.env; return e && e.sunEl < -2 && !((e.indoor || 0) > .5) ? 1 : 0; }); // night (sun light = moon) → moon rim
    pvx(); const GLB = !!(G.R && G.R.backend && G.R.backend.isWebGLBackend) && P3.pv !== 1, mA = attribute('mid', 'float'), pA = attribute('part', 'float'), BP = attribute('bpos', 'vec3'); // GLB: WebGL2 flat varyings take the LAST vertex (WebGPU / the old engine: the first) and WEBGL_provoking_vertex is missing
    const tb = p => fract(p.div(16384).add(.25 / 16384)).greaterThanEqual(.5), mF = varying(mA, 'vPmMid').setInterpolation('flat'); // tb = part bit 8192 (torso, max bone ≤ 4) · mF = material id (0–43, ears .125), flat
    let MID = mF, TOR = null; // where a loft changes mid between rings the band triangles mix two ids: WebGPU takes the first vertex; under GLB the last one striped necks / hems → convention-free split at the band's middle instead:
    if (GLB) { const s1 = varying(mA, 'vPmMs'), s2 = varying(mA.mul(mA), 'vPmM2'), e = s1.sub(mF), D = e.add(s2.sub(s1.mul(s1)).div(select(abs(e).lessThan(1e-4), float(1e-4), e))); // two smooth moments: s1 − f = w·D, s2 − s1² = w(1 − w)·D² (D = other id − f, w = its weight)
      MID = select(abs(e).lessThan(1e-4).or(e.div(D).lessThanEqual(.5)), mF, floor(mF.add(D).mul(8).add(.5)).div(8)); TOR = varying(select(tb(pA), float(1), float(0)), 'vPmTor').greaterThanEqual(.5); } // nearest id (ids are multiples of 1/8) · torso bit: smooth 0/1 split at .5
    else TOR = tb(varying(pA, 'vPmPart').setInterpolation('flat'));
    const C = v => typeof v === 'number' ? float(v) : v, V3 = (x, y, z) => vec3(x, y === undefined ? x : y, z === undefined ? x : z);
    const ss = (a, b, x) => { const t = (typeof a === 'number' && typeof b === 'number' ? x.sub(a).mul(1 / (b - a)) : x.sub(a).div(C(b).sub(a))).clamp(0, 1); return t.mul(t).mul(t.mul(-2).add(3)); }; // smoothstep (e0 > e1 allowed, like the old ss)
    const gs = (a, b) => exp((b === 0 ? a.mul(a) : a.mul(a).add(b.mul(b))).negate()), f1 = b => select(b, float(1), float(0));
    const n3 = p => { const z = floor(p.z), u = p.xy.add(.5).mul(NI), o = vec2(.141, .273); return mix(NT.sample(u.add(o.mul(z))).level(0).a, NT.sample(u.add(o.mul(z.add(1)))).level(0).a, fract(p.z)); }; // old 3D value noise (2 taps, explicit LOD: legal in branches)
    const chain = () => { let c = null, done = false; const o = { on(q, fn) { if (done || q === false) return o; if (q === true) { if (c) c.Else(fn); else fn(); done = true; return o; } c = c ? c.ElseIf(q, fn) : If(q, fn); return o; }, els(fn) { if (!done) { if (c) c.Else(fn); else fn(); done = true; } return o; } }; return o; }; // if / else-if chain mixing JS-constant and TSL conditions
    const hgt = (b, m) => { const y = b.y, fz = fract(b.z.add(.017).div(.022).add(.5)).sub(.5), ds = ss(-.006, .01, abs(b.x).sub(.172).add(ss(.785, .69, y).mul(.022))), fg = ss(.8, .775, y); // hand height field (finger grooves, knuckles, tendons)
      const v = fg.mul(fz.mul(fz).oneMinus().sub(.75).mul(.0064).add(.0016).sub(ss(.2, .5, abs(fz)).mul(.0012))).add(ds.mul(gs(y.sub(.787).div(.009), fz.div(.28)).mul(.003).add(gs(y.sub(.742).div(.007), fz.div(.3)).mul(.0018)).add(fg.oneMinus().mul(ss(.87, .8, y)).mul(gs(fz.div(.18), 0)).mul(.001))));
      return select(m.greaterThan(.5).and(m.lessThan(1.5)).and(y.lessThan(.9)), v, float(0)); };
    const bump = (Nn, H) => { const dpx = dFdx(positionView), dpy = dFdy(positionView), r1 = cross(dpy, Nn), r2 = cross(Nn, dpx), det = dot(dpx, r1), g = sign(det).mul(r1.mul(dFdx(H)).add(r2.mul(dFdy(H)))); // derivative bump (surface gradient) in view space: works for any height field over bind space
      return select(abs(det).greaterThan(1e-14), normalize(abs(det).mul(Nn).sub(g)), Nn); };
    const scf = sd => mix(V3(.46, .45, .41), V3(.25, .28, .33), step(.6, fract(sd.mul(11)))); // headscarf (white cotton · faded sky blue)
    const vc = (kd, sd, up) => { const k = fract(sd.mul(7)), q = fract(sd.mul(13)); if (kd > 6.5) return mix(V3(.04, .042, .046), V3(.022, .022, .024), step(.5, q)); // vil (6) / suit (7) cloth colours by seed
      const lo = mix(V3(.05, .05, .056), V3(.085, .074, .06), q); if (up === false) return lo;
      return select(up, select(k.greaterThan(.75), V3(.1, .115, .075), select(k.greaterThan(.5), V3(.12, .085, .05), select(k.greaterThan(.25), V3(.045, .058, .09), V3(.17, .17, .155)))), lo); };
    const eye = (b, h, ax, X, Y) => { // lids + analytic eyeball geometry (shared by colour and normal): up / ey / lo2 = lid distances, nw = world normal of the eyeball hit (ray–sphere with the head bone)
      const XE = Y.element(3), q = X.element(1), sq = XE.w.max(0), ex = ax.sub(.031).div(.0145), e2 = ex.mul(ex).oneMinus().max(0), ey = h.y.sub(.005).sub(ex.mul(.0012)), op = q.x.oneMinus().mul(sq.mul(.22).oneMinus());
      const lo2 = op.mul(.004).mul(e2).mul(sq.mul(.3).oneMinus()).add(.0004), up = q.z.mul(.0018).add(.0058).mul(op).mul(e2).add(.0004).sub(ey);
      const X2 = X.element(2), X3 = X.element(3), sx = sign(h.x), cb0 = vec3(sx.mul(.031).mul(X2.z), YC + .005, .087), cb = select(X3.x.greaterThan(.5), cb0.sub(V3(0, YC, .012)).mul(.955).add(V3(0, YC, .012)), cb0);
      const M0 = UH.element(0).xyz, M1 = UH.element(1).xyz, M2 = UH.element(2).xyz, r = length(M0).mul(.0118), cw = M0.mul(cb.x).add(M1.mul(cb.y)).add(M2.mul(cb.z)).add(UH.element(3).xyz);
      const rd = normalize(positionWorld.sub(cameraPosition)), oc = cameraPosition.sub(cw), bq = dot(oc, rd), dq = bq.mul(bq).sub(dot(oc, oc)).add(r.mul(r));
      const hw = select(dq.greaterThan(0), cameraPosition.add(rd.mul(bq.negate().sub(sqrt(dq.max(0))))), cw.add(normalize(oc.add(rd.mul(bq.negate()))).mul(r))), nw = normalize(hw.sub(cw));
      return { XE, q, sq, ex, e2, ey, lo2, up, sx, nw, M0, M1, M2 }; };
    N = { S, Fn, If, float, vec2, vec3, vec4, mix, select, max, min, abs, sign, fract, floor, sin, cos, exp, pow, sqrt, length, normalize, dot, cross, atan, step, fwidth, positionWorld, positionViewDirection, normalView, normalWorld, cameraPosition, cameraViewMatrix, transformDirection, Discard,
      NT, WT, NI, PX, PON, UT, UL, UIN, USD, USC, UX, UY, UH, UN, MID, TOR, BP, C, V3, ss, gs, f1, n3, chain, hgt, bump, scf, vc, eye };
    P3.tex = { noise: NT, weave: WT, ni: NI };
    return N;
  };
  const rough = gl => gl.clamp(0, 1).pow(.7).mul(-.75).add(1); // old gloss (Blinn 8+200·gl², ×gl²) → GGX roughness
  const vars = () => { const { float, vec3 } = N; return { al: vec3(.03).toVar('pmAl'), gl: float(.5).toVar('pmGl'), tc: vec3(0).toVar('pmTc'), ao: float(1).toVar('pmAo'), cf: float(0).toVar('pmCf'), mt: float(0).toVar('pmMt'), cc: float(0).toVar('pmCc'), ccr: float(.3).toVar('pmCcr'), tk: vec3(0).toVar('pmTk'), sh: vec3(0).toVar('pmSh') }; }; // material outputs: written once at the end of the colour Fn (top level), read by the other slots
  const shade = (kd, fp, nv3, V) => { // colour Fn: the old fs switch on the material id. kd = JS kind number (0–7) or 'prop' (weapons). fp = viewmodel. nv3 = new path (clearcoat / sheen / SSS values)
    const { Fn, If, float, vec2, vec3, vec4, mix, select, max, min, abs, fract, floor, sin, cos, sqrt, pow, atan, cross, length, normalize, dot, step, fwidth, positionWorld, normalWorld, cameraPosition, Discard,
      UT, UL, UIN, USD, USC, UX, UY, UH, MID, TOR, BP, V3, ss, gs, f1, n3, chain, hgt, scf, vc, eye, PX, PON } = N, pr = kd === 'prop';
    return Fn(() => {
      const m = MID, b = BP, h = b.sub(V3(0, YC, .012)), ax = abs(h.x), X = UX, Y = UY, X0 = X.element(0), X1 = X.element(1), X2 = X.element(2), X3 = X.element(3), Y1 = Y.element(1), Y2 = Y.element(2), sd = X0.y, fe = X3.x, qt = UT;
      const Nw = normalWorld.toVar('pmN'), E = normalize(cameraPosition.sub(positionWorld)), px = length(fwidth(b)).toVar('pmPx'), tor = TOR; // normal first (top level: its derivatives / implicit-LOD samples stay in uniform control flow) · tor = part bit 8192 (torso, max bone ≤ 4)
      const al = vec3(.03).toVar(), gl = float(.5).toVar(), tc = vec3(0).toVar(), sk = float(0).toVar(), ao = float(1).toVar(), hi = float(0).toVar(), cf = float(0).toVar(), tl = float(0).toVar(), mt = float(0).toVar(), cc = float(0).toVar(), ccr = float(.3).toVar(), hd = float(0).toVar();
      const hc = V3(.022, .018, .016), hh = pr ? float(0) : hgt(b, m).toVar('pmHh');
      if (pr) { // ---- weapons (19–43 guns, 17 knife, 18 radio, 10/11/13 old guns + scope) ----
        const fa = px.mul(400).oneMinus().clamp(0, 1), st = n3(b.mul(900)).mul(.3).add(.85), dt = Y1.y, kdp = X0.x;
        if (fp) Discard(dt.greaterThan(.3).and(m.equal(38).or(m.equal(22))).and(length(b.xy.sub(vec2(0, .155))).lessThan(.0175)).and(b.z.lessThan(.003).and(b.z.greaterThan(-.013)).or(m.equal(38).and(b.z.greaterThan(.097))))); // K2C sight picture: open the dot tube caps
        chain().on(m.greaterThan(18.5), () => { gl.assign(.3);
          chain().on(m.lessThan(19.5).or(m.equal(38)).or(m.equal(42)), () => { al.assign(V3(.05, .05, .054).mul(st)); gl.assign(.36); }) // 19 matte polymer · 38 dot body · 42 K7 stock
            .on(m.lessThan(20.5).or(m.equal(35)).or(m.equal(36)).or(m.equal(37)).or(m.equal(41)), () => { al.assign(V3(.054, .056, .06).mul(n3(b.mul(vec3(80, 80, 900))).mul(.2).add(.9)).mul(select(m.equal(36), float(1.4), float(1)))); gl.assign(select(m.equal(36), float(.6), float(.5))); mt.assign(.35);
              if (fp) Discard(m.equal(41).and(length(b.xy.sub(vec2(0, .157))).lessThan(.0045))); }) // 20 parkerized · 35 bipod · 36 bolt · 37 rings · 41 M16 aperture
            .on(m.lessThan(21.5), () => { al.assign(V3(.046, .049, .056).mul(fa.mul(step(.5, fract(b.z.mul(105)))).mul(step(.004, abs(fract(b.y.mul(70)).sub(.5)))).mul(-.45).add(1))); gl.assign(.62); mt.assign(.35); }) // 21 rail grooves
            .on(m.lessThan(22.5).or(m.equal(43)), () => { al.assign(V3(.025, .025, .027)); gl.assign(.18); cf.assign(.2); }) // 22 rubber
            .on(m.lessThan(23.5), () => { al.assign(V3(.085, .083, .058).mul(n3(b.mul(600)).mul(.16).add(.92))); gl.assign(.32); }) // 23 AUG olive
            .on(m.lessThan(24.5), () => { const r = fract(b.y.mul(95)); al.assign(mix(V3(.2, .1, .025), V3(.32, .2, .06), fa.mul(ss(.3, .7, r)).mul(step(b.y, -.06)))); gl.assign(.75); cc.assign(.6); ccr.assign(.25); tc.assign(V3(.05, .025, .004).mul(ss(.4, 1, abs(dot(Nw, E)).oneMinus()))); }) // 24 amber magazine
            .on(m.lessThan(25.5), () => { al.assign(V3(.22, .09, .035).mul(n3(b.mul(vec3(420, 420, 18))).mul(.55).add(.65))); gl.assign(.55); cc.assign(.5); }) // 25 RPG varnished wood
            .on(m.lessThan(26.5), () => { al.assign(V3(.3, .27, .12).mul(n3(b.mul(200)).mul(.25).add(.85))); gl.assign(.4); }) // 26 warhead khaki
            .on(m.lessThan(27.5).or(m.equal(31)), () => { al.assign(V3(.06, .062, .066).mul(st)); gl.assign(.55); mt.assign(.45); }) // 27 · 31 gunmetal
            .on(m.lessThan(28.5), () => { al.assign(V3(.45, .32, .1)); gl.assign(.8); mt.assign(.7); }) // 28 brass
            .on(m.lessThan(29.5), () => { al.assign(V3(.07, .075, .045).mul(n3(b.mul(500)).mul(.2).add(.9))); gl.assign(.08); cf.assign(.8); }) // 29 sling
            .on(m.lessThan(30.5), () => { al.assign(V3(.07, .03, .025).mul(st)); gl.assign(.38); }) // 30 plum grip
            .on(m.lessThan(32.5), () => { al.assign(V3(.35, .02, .02)); gl.assign(.5); }) // 32 red button
            .on(m.equal(34), () => { al.assign(V3(.08, .08, .085)); gl.assign(.5); mt.assign(.4); }) // 34 rocket steel
            .on(m.equal(40), () => { al.assign(V3(.09, .09, .095).mul(st)); gl.assign(.45); }) // 40 bright STANAG
            .els(() => { al.assign(V3(.004)); gl.assign(.9); cc.assign(1); ccr.assign(.05); tc.assign(mix(V3(.02, .05, .03), V3(.07, .03, .1), abs(Nw.x)).mul(.5)); // 33 · 39 lens (coating)
              if (fp) If(m.equal(39).and(dt.greaterThan(.3)), () => { Discard(b.z.lessThan(.05).or(length(b.xy.sub(vec2(0, .155))).greaterThan(.0016))); al.assign(V3(0)); tc.assign(V3(6, .15, .08)); }); }); // K2C: only the red dot
          If(kdp.lessThan(-.5).and(Y1.z.greaterThan(.001)), () => { tc.addAssign(V3(1, .93, .8).mul(Y1.z.mul(60)).mul(ss(.02, 0, length(b.sub(vec3(0, Y1.w, Y2.x)))))); }); }) // floor-gun glint
          .on(m.greaterThan(16.5).and(m.lessThan(17.5)), () => { al.assign(mix(V3(.15, .155, .16).mul(sin(b.y.mul(1900)).mul(px.mul(900).oneMinus().clamp(0, 1)).mul(.06).add(.94)), V3(.3, .31, .32), ss(.0016, .0006, abs(b.x)))); gl.assign(.62); mt.assign(.85); }) // 17 satin knife blade
          .on(m.greaterThan(17.5).and(m.lessThan(18.5)), () => { al.assign(V3(.085, .095, .058).mul(n3(b.mul(300)).mul(.3).add(.85)).mul(select(b.x.greaterThan(.018).and(b.y.greaterThan(.02)).and(b.y.lessThan(.1)).and(abs(b.z).lessThan(.026)).and(fract(b.y.mul(110)).lessThan(.4)), float(.35), float(1)))); gl.assign(.32); cf.assign(.15); }) // 18 radio + speaker slots
          .on(m.equal(10), () => { al.assign(V3(.035, .036, .04)); gl.assign(.65); mt.assign(.35); }) // old gun steel
          .on(m.equal(13), () => { al.assign(V3(.022, .022, .025)); gl.assign(.55); If(abs(b.z.sub(.06)).greaterThan(.124).and(length(b.xy.sub(vec2(0, .105))).lessThan(.0185)), () => { al.assign(V3(.002)); gl.assign(.8); cc.assign(1); ccr.assign(.05); tc.assign(mix(V3(.01, .03, .02), V3(.05, .02, .08), abs(Nw.x)).mul(.6)); }); }) // scope + lens
          .on(m.equal(11), () => { al.assign(V3(.12, .034, .015).mul(n3(b.mul(vec3(300, 300, 30))).mul(.55).add(.65))); gl.assign(.45); cc.assign(.3); }) // AKM red-brown wood
          .els(() => { al.assign(V3(.02)); gl.assign(.3); });
      } else { // ---- people ----
        const up = m.lessThan(2.5), jk = up.or(m.lessThan(3.5).and(tor)), vr = Y2.w;
        const skin = () => { // 0 face · .125 ears · 1 hands / neck
          al.assign(mix(V3(.5, .36, .28), V3(.38, .25, .18), X0.z)); if (kd === 6) al.mulAssign(V3(.92, .82, .74)); sk.assign(1); gl.assign(.3); // villagers: tanned
          chain().on(m.greaterThan(.5), () => { // hands (b.y < 1.2) / neck
            ao.assign(mix(float(1), float(.6), ss(1.4, 1.52, b.y))); const hn = b.y.lessThan(1.2); hd.assign(f1(hn));
            const glove = () => { al.assign(V3(.03, .03, .033)); sk.assign(0); gl.assign(.4); cf.assign(.3); cc.assign(.25); ccr.assign(.45); }; // black tactical gloves (mask: also the neck gaiter)
            if (kd === 1) glove(); else if (kd < 1.5) If(hn, glove);
            al.mulAssign(ss(.8, .77, b.y).mul(ss(0, px.add(.003), abs(fract(b.z.add(.017).div(.022).add(.5)).sub(.5)).mul(.022)).oneMinus()).mul(-.25).add(1)); // finger gaps
            if (kd > 1.5) If(hn, () => { al.mulAssign(V3(.8, .74, .7).mul(mix(V3(1), V3(1.06, .9, .86), hh.mul(300).clamp(0, 1)))); gl.assign(.22); }); }) // back of hand darker / redder knuckles
          .els(() => { if (fp) return; // face (+ ears): the viewmodel never shows the head
            const fr = ss(.03, .06, h.z), aa = px.mul(.7).add(.0002), er = abs(m.sub(.125)).lessThan(.06), ne = select(er, float(0), float(1)), XE = Y.element(3), fd = px.mul(1500).oneMinus().clamp(0, 1);
            al.assign(mix(al, al.mul(V3(1.08, .86, .84)), fr.mul(gs(ax.sub(.04).div(.02), h.y.add(.035).sub(XE.z.mul(.005)).div(.02))).mul(fe.mul(.12).add(1).add(XE.z.max(0).mul(.4))))); // cheeks (smile: higher, redder)
            const bd = (kd === 3 ? step(.5, sd) : float(1)).mul(step(fe, .5)).mul(step(vr, .5)), lw0 = fr.mul(ss(-.04, -.075, h.y)).mul(bd); // beard flag (no stubble: women, the young agent vr 1)
            al.assign(mix(al, al.mul(V3(.74, .78, .84)), lw0.mul(.3))); // stubble shadow
            If(qt.greaterThan(2.5), () => { al.mulAssign(lw0.mul(ss(.5, .72, n3(b.mul(2600)))).mul(px.mul(2500).oneMinus().clamp(0, 1)).mul(ss(.012, .02, abs(h.y.add(.067)).add(ax.mul(.3)))).mul(-.3).add(1)); }); // stubble dots (3+)
            If(qt.greaterThan(3.5), () => { gl.assign(mix(gl, float(.48), fr.mul(min(ss(.012, .04, h.y).mul(ss(.05, .02, ax)).add(gs(h.x.div(.011), h.y.add(.028).div(.02))), 1)))); }); // T-zone gloss (4+)
            const hl = select(fe.greaterThan(.5), mix(mix(float(-.092), float(-.034), ss(-.045, .03, h.z)), float(.069), ss(.04, .08, h.z)), mix(mix(float(-.05), float(.012), ss(-.05, -.025, h.z)), float(.074), ss(.02, .075, h.z))); // painted short hair (female: over the ears)
            const hr = ss(-.003, .004, h.y.sub(hl).add(n3(b.mul(600)).sub(.5).mul(.004))).mul(ne); al.assign(mix(al, hc, hr.mul(.88))); gl.assign(mix(gl, float(.15), hr)); sk.mulAssign(hr.mul(.8).oneMinus());
            If(X3.z.greaterThan(.5), () => { const sr = ss(-.002, .003, h.y.sub(mix(mix(float(-.11), float(-.085), ss(-.06, -.01, h.z)), float(.058), ss(.035, .078, h.z)))); al.assign(mix(al, scf(sd), sr)); sk.mulAssign(sr.oneMinus()); gl.assign(mix(gl, float(.06), sr)); cf.assign(sr); }); // headscarf
            ao.mulAssign(ss(.01, .035, h.y).mul(fr).mul(-.3).add(1).sub(fr.mul(gs(ax.sub(.031).div(.02), h.y.sub(.012).div(.012))).mul(.22)).sub(fr.mul(gs(ax.sub(.008).div(.005), h.y.add(.046).div(.004))).mul(.4)));
            If(er, () => { const ey2 = h.y.add(.006), ez = b.z.add(b.y.sub(YC).mul(.22)); ao.mulAssign(gs(ey2.div(.011), ez.add(.001).div(.0065)).mul(-.45).add(1).sub(ss(.72, 1, length(vec2(ey2.sub(.001).div(.03), ez.div(.0152)))).mul(.22))); al.mulAssign(V3(1.05, .9, .88)); tl.assign(1); }); // ears: concha AO, red tint, translucency
            const E2 = eye(b, h, ax, X, Y), { up: eup, ex, e2, ey, lo2 } = E2, ie = ss(0, aa, min(eup, ey.add(lo2))).mul(fr).mul(step(abs(ex), 1)).mul(ne).toVar('pmIe');
            If(ie.greaterThan(0), () => {
              If(qt.greaterThan(1.5), () => { // analytic eyeball (2+): sclera · iris · limbal ring · pupil (gaze = eyeball rotation)
                const nw = E2.nw, nb = normalize(vec3(dot(E2.M0, nw), dot(E2.M1, nw), dot(E2.M2, nw))), sx = E2.sx, gy = X1.y.mul(.4).sub(sx.mul(.035)).sub(sx.mul(atan(X3.w.mul(.031)))), gp = X1.z.mul(.25);
                const ga = vec3(sin(gy).mul(cos(gp)), sin(gp), cos(gy).mul(cos(gp))), t1 = normalize(cross(vec3(0, 1, 0), ga)), t2 = cross(ga, t1), q2 = vec2(dot(nb, t1), dot(nb, t2));
                const rr = select(dot(nb, ga).greaterThan(0), length(q2).div(.52), float(9)), an = atan(q2.y, q2.x), fb = float(.5).toVar();
                If(qt.greaterThan(2.5), () => { fb.assign(n3(vec3(cos(an).mul(9).add(sd.mul(31)), sin(an).mul(9), rr.mul(4))).mul(n3(vec3(an.mul(11), rr.mul(1.5), sd.mul(17).add(3))))); }); // iris fibres (3+)
                const irc = mix(V3(.052, .03, .016).mul(fb.mul(1.3).add(.45)).mul(mix(float(1.3), float(.7), ss(.35, .95, rr))), V3(.13, .085, .04), ss(.42, .48, rr).mul(ss(.6, .52, rr)).mul(.35)).toVar();
                if (nv3) irc.mulAssign(fb.sub(.5).mul(.5).add(1)); // new path: deeper fibre contrast
                const pu = UIN.mul(.09).add(.33), ec = V3(.6, .56, .52).mul(ss(.35, 1, abs(ex)).mul(-.3).add(1)).mul(mix(V3(1), V3(1.04, .82, .8), ss(.55, 1, abs(ex)).mul(.6))).toVar();
                ec.assign(mix(ec, irc, ss(1.03, .97, rr))); If(qt.greaterThan(2.5), () => { ec.mulAssign(ss(.84, .98, rr).mul(ss(1.07, 1, rr)).mul(nv3 ? -.75 : -.6).add(1)); }); ec.assign(mix(ec, V3(.005), ss(pu.add(.025), pu.sub(.01), rr))); // limbal ring (3+) · pupil (bigger indoors)
                ec.mulAssign(ss(0, .003, eup).mul(.7).add(.3)); // upper lid shadow
                al.assign(mix(al, ec, ie)); gl.assign(mix(gl, float(.97), ie)); ao.mulAssign(ie.mul(-.2).add(1)); cc.assign(ie); ccr.assign(.03); // wet cornea = clearcoat
                if (nv3) { const rd = normalize(positionWorld.sub(cameraPosition)), rf = rd.sub(nw.mul(dot(nw, rd).mul(2))), kl = normalize(vec3(0, .6, 0).sub(rd)); // wet catchlights: sky key above the viewer + the sun / moon (no env map needed)
                  tc.addAssign(USC.mul(.3).add(.05).mul(pow(dot(rf, kl).max(0), 250).add(pow(dot(rf, USD).max(0), 600).mul(2))).mul(ie).mul(ss(0, .002, eup)).mul(UIN.mul(-.6).add(1))); } })
              .Else(() => { const ir = vec2(h.x.sub(N.sign(h.x).mul(.031)).sub(X1.y.mul(.004)), ey.sub(X1.z.mul(.002)).sub(.0008)); // painted eyes (1)
                al.assign(mix(al, mix(V3(.5, .46, .42), V3(.03, .018, .012), ss(.0066, .0056, length(ir))).mul(ss(0, .004, eup).mul(.6).add(.4)), ie)); hi.assign(ie.mul(ss(.0012, .0005, length(ir.sub(vec2(.0019, .0017)))))); gl.assign(mix(gl, float(.8), ie)); }); });
            sk.mulAssign(ie.oneMinus());
            al.assign(mix(al, hc.mul(select(fe.greaterThan(.5), float(.55), float(1))), ss(aa.add(.0014).add(fe.mul(.0009)), 0, abs(eup.add(.0003).sub(fe.mul(.0004).mul(ss(.6, 1.05, ex))))).mul(fr).mul(step(abs(ex), fe.mul(.08).add(1.08))).mul(.92).mul(ne))); // upper lash line
            al.assign(mix(al, al.mul(V3(.75, .62, .6)), ss(aa.add(.0007), 0, abs(ey.add(lo2))).mul(fr).mul(step(abs(ex), 1)).mul(.6).mul(ne))); // lower lid line
            al.assign(mix(al, al.mul(V3(.8, .72, .7)), ss(aa.add(.0011), 0, abs(eup.add(.0028).add(e2.mul(.0006)))).mul(fr).mul(e2).mul(.45).mul(ne))); // double-eyelid crease
            const bx = ax.sub(.032).div(.02), by = h.y.sub(.0225).sub(fe.mul(.0015)).sub(fe.mul(.0018).add(.0045).mul(bx.mul(bx).oneMinus())).sub(XE.x.mul(.004).mul(ss(.04, .015, ax).mul(.5).add(1))).add(XE.y.mul(.003).mul(ss(.045, .015, ax))), bs = float(1).toVar(); // brows (raise / knit)
            If(qt.greaterThan(2.5), () => { bs.assign(mix(float(1), n3(vec3(h.x.mul(1500).add(h.y.mul(700)), h.y.mul(260), sd.mul(7))).mul(.75).add(.45), fd)); }); // brow hair grain (3+)
            al.assign(mix(al, hc, ss(select(fe.greaterThan(.5), float(.0024), float(.0034)), .0012, abs(by)).mul(ss(.053, .044, ax)).mul(ss(XE.y.mul(-.002).add(.008), XE.y.mul(-.002).add(.014), ax)).mul(fr).mul(.85).mul(bs).mul(ne)));
            const ly = h.y.add(.0668).add(ss(.004, .022, ax).mul(.0009)), lw = ss(.027, .018, ax).mul(fr).mul(ne), s26 = ss(.012, .026, ax); // lips: cupid's bow, fuller lower lip (gloss), corner shade
            const uh = gs(ax.div(.0032), 0).mul(-.0012).add(.0072).add(gs(ax.sub(.0062).div(.004), 0).mul(.0005)).mul(s26.mul(-.45).add(1)), lh = s26.mul(-.4).add(1).mul(.0105);
            const uM = ss(uh.add(.0005), uh.sub(.002), ly).mul(ss(-.002, 0, ly)), lM = ss(lh.negate().sub(.0005), lh.negate().add(.0025), ly).mul(ss(.002, 0, ly));
            al.assign(mix(al, al.mul(select(fe.greaterThan(.5), V3(.76, .44, .46), V3(.8, .5, .52))), uM.mul(lw).mul(.85))); al.assign(mix(al, al.mul(select(fe.greaterThan(.5), V3(.84, .52, .54), V3(.88, .6, .6))), lM.mul(lw).mul(.85))); gl.assign(mix(gl, float(.42), lM.mul(lw)));
            if (nv3) cc.assign(cc.max(lM.mul(lw).mul(.35))); // moist lower lip
            al.mulAssign(ss(aa.add(.0013), 0, abs(ly)).mul(lw).mul(-.65).add(1)); al.mulAssign(gs(ax.sub(.024).div(.0035), ly.div(.0035)).mul(fr).mul(ne).mul(-.3).add(1));
            { const mo = X1.w, dd = mo.mul(.013), gb = dd.mul(.0097).div(dd.add(.0097)).mul(.5), lm = h.y.add(.0668), mw = ss(.026, .019, ax).mul(ss(.012, .006, abs(lm))).mul(fr).mul(step(.02, mo)).mul(kd === 1 ? 0 : 1).mul(ne); // mouth interior when talking: teeth (per-seed gaps), tongue
              const g0 = ax.div(.024), gt = gb.mul(sqrt(g0.mul(g0).oneMinus().max(0))).max(1e-5), mi = ss(gt, gt.mul(.55), abs(lm)).mul(mw), rl = lm.add(gt).div(gt.mul(2).add(1e-5)).clamp(0, 1);
              const tk = h.x.div(.0048), tx = tk.add(fract(sin(floor(tk).mul(91.7).add(sd.mul(13.1))).mul(437.5)).sub(.5).mul(.22));
              const mc = mix(mix(V3(.035, .01, .01), V3(.45, .42, .37).mul(ss(.35, .5, abs(fract(tx).sub(.5))).mul(-.5).add(1)).mul(ss(.006, .02, ax).mul(-.5).add(1)), ss(.62, .7, rl).mul(ss(.15, .3, mo)).mul(ss(.021, .012, ax))), V3(.17, .05, .05), ss(.35, .15, rl).mul(ss(.016, .006, ax)));
              al.assign(mix(al, mc, mi)); sk.mulAssign(mi.oneMinus()); ao.mulAssign(mi.mul(-.5).add(1)); gl.assign(mix(gl, float(.5), mi)); }
            if (kd < 1.5) If(vr.lessThan(.5), () => { const st = ss(aa.add(.0055), .004, abs(h.z.add(.012).mul(.936).add(h.y.sub(.04).mul(.351)))).mul(step(h.y, .045)).mul(step(.03, ax.add(step(h.y, -.085)))).mul(ne); al.assign(mix(al, V3(.02), st)); sk.mulAssign(st.oneMinus()); }); // helmet chin strap
            if (kd === 1) { const mk = ss(-.008, -.013, h.y.sub(ax.mul(.12))).mul(ss(-.03, -.012, h.z)).mul(ne); al.assign(mix(al, V3(.012), mk)); sk.mulAssign(mk.oneMinus()); cf.assign(mk); gl.assign(mix(gl, float(.1), mk)); } }); // black mask
        };
        const cloth = () => { cf.assign(1); gl.assign(.08); // 2 shirt · 3 trousers · 8 cap · 15 skirt · 16 holster / epaulets
          if (kd < 1.5) { // rok / mask: black counter-terror suit (charcoal), straps, grey flag patch (right arm), unit patch (left arm) · vr 1/2 navy plainclothes · vr 3 white armband
            al.assign(V3(.042, .044, .05)); gl.assign(.3); cf.assign(.35);
            chain().on(vr.greaterThan(.5).and(vr.lessThan(2.5)), () => { al.assign(select(jk, V3(.026, .034, .056), V3(.03, .031, .036))); gl.assign(.2); cf.assign(.6); If(jk.and(b.y.greaterThan(1.44)).and(b.z.greaterThan(.02)), () => { al.assign(V3(.02, .022, .03)); }); })
              .on(up, () => { If(b.y.greaterThan(1.385).and(abs(abs(b.x).sub(.088)).lessThan(.03)), () => { al.assign(V3(.03, .031, .034)); gl.assign(.36); cf.assign(.5); });
                const u = vec2(b.z, b.y.sub(1.3));
                If(abs(b.x).greaterThan(.2).and(b.x.greaterThan(0).or(PON.lessThan(.5))).and(abs(u.x).lessThan(.026)).and(abs(u.y).lessThan(float(.02).sub(u.y.negate().sub(.008).max(0).mul(.8).mul(step(0, b.x))))), () => { al.assign(V3(.075, .076, .078)); cf.assign(.4);
                  If(b.x.lessThan(0), () => { If(length(u).lessThan(.0075), () => { al.assign(select(u.y.add(u.x.mul(.6)).greaterThan(0), V3(.15), V3(.03))); }); If(abs(abs(u.x).sub(.017)).lessThan(.004).and(abs(abs(u.y).sub(.011)).lessThan(.004)).and(fract(b.y.mul(500)).greaterThan(.4)), () => { al.assign(V3(.02)); }); })
                    .Else(() => { If(abs(u.x).lessThan(.003).and(abs(u.y).lessThan(.015)).or(abs(u.y.sub(.006)).lessThan(.003).and(abs(u.x).lessThan(float(.014).sub(abs(u.y.sub(.006)))))), () => { al.assign(V3(.17, .17, .16)); }); }); });
                If(PON.greaterThan(.5).and(b.x.lessThan(-.2)).and(length(u).lessThan(.03)), () => { const pt = PX.sample(vec2(u.x.div(.06).add(.5), u.y.div(-.06).add(.5))); al.assign(mix(V3(.036, .037, .04), pt.rgb.mul(pt.rgb).mul(.55), pt.a)); gl.assign(.42); cf.assign(.3); }); // 808 wolf patch (left upper arm, 6 cm, subdued: the logo's greys darkened onto the suit · sewn edge = the logo's own ring)
                If(vr.greaterThan(2.5).and(tor.not()).and(b.x.greaterThan(0)).and(abs(b.y.sub(1.225)).lessThan(.022)), () => { al.assign(V3(.46, .46, .43)); gl.assign(.12); cf.assign(.7); }); });
          } else if (kd < 2.5) { al.assign(V3(.125, .12, .068)); // nk KPA khaki: leather belt, cross strap, pouches, brass buckle, red collar tabs · cap red band + black visor
            chain().on(up, () => { const bt = step(abs(b.y.sub(1.045)), .024).mul(f1(tor)), st = step(abs(b.x.mul(.8).add(b.y.sub(1.25).mul(.6)).sub(.02)), .016).mul(step(1.07, b.y)).mul(step(b.y, 1.44)).mul(f1(tor)), lt = max(bt, st);
              const po = step(abs(abs(b.x).sub(.1)), .045).mul(step(abs(b.y.sub(1.03)), .06)).mul(step(.05, b.z));
              al.assign(mix(al, V3(.085, .08, .05), po)); al.assign(mix(al, V3(.09, .042, .02), lt)); gl.assign(mix(gl, float(.45), lt)); cf.assign(lt.oneMinus()); cc.assign(lt.mul(.4)); ccr.assign(.4);
              const bk = bt.mul(step(abs(b.x), .022)).mul(step(0, b.z)); al.assign(mix(al, V3(.5, .38, .12), bk)); mt.assign(bk.mul(.7));
              al.assign(mix(al, V3(.25, .02, .02), step(1.478, b.y).mul(step(.03, b.z)).mul(step(.012, abs(b.x))))); })
              .on(m.equal(8), () => { al.assign(mix(al, V3(.22, .02, .02), step(h.y, .066))); If(h.z.greaterThan(.1).and(h.y.lessThan(.055)), () => { al.assign(V3(.015)); gl.assign(.7); cf.assign(0); cc.assign(.7); ccr.assign(.2); }); });
          } else if (kd < 3.5) { const k = fract(sd.mul(7)); // civ: seeded shirt / trousers
            al.assign(select(up, mix(mix(V3(.45, .47, .5), V3(.1, .16, .3), k), V3(.35, .12, .1), step(.75, k).mul(.8)), mix(V3(.03, .035, .05), V3(.12, .1, .08), fract(sd.mul(13)))));
          } else if (kd < 5.5) { // nko / nkf officers: fine wool, leather belt + strap, red tabs, gold buttons, gold epaulets, peaked cap · vr 2 black wool
            al.assign(select(vr.greaterThan(1.5), V3(.045, .046, .054), V3(.098, .102, .06))); gl.assign(.16); cf.assign(.35);
            chain().on(m.equal(16), () => { al.assign(V3(.07, .033, .014)); gl.assign(.5); cf.assign(.25); cc.assign(.5); ccr.assign(.35); If(b.y.greaterThan(.988), () => { al.assign(V3(.02)); gl.assign(.6); }); // holster · grip
              If(b.y.greaterThan(1.3), () => { const sx = abs(b.x); al.assign(V3(.4, .29, .07)); gl.assign(.75); cf.assign(.15); mt.assign(.6); cc.assign(0); If(abs(b.z).lessThan(.006), () => { al.assign(V3(.3, .03, .02)); mt.assign(0); }); // epaulets: gold, red stripe, stars
                If(length(vec2(sx.sub(.13), abs(b.z).sub(.015))).lessThan(.006).or(length(vec2(sx.sub(.095), b.z)).lessThan(.006)), () => { al.assign(V3(.62, .6, .55)); mt.assign(.6); }); }); })
              .on(m.equal(8), () => { al.assign(mix(al, V3(.3, .025, .02), step(h.y, .077).mul(step(.033, h.y)))); // red band · black visor · badge · gold cord
                If(h.z.greaterThan(.1).and(h.y.lessThan(.055)), () => { al.assign(V3(.012)); gl.assign(.8); cf.assign(0); cc.assign(.8); ccr.assign(.15); });
                const bd = length(vec2(h.x, h.y.sub(.064))); If(h.z.greaterThan(.07).and(bd.lessThan(.014)), () => { al.assign(V3(.45, .33, .08)); gl.assign(.8); cf.assign(.1); mt.assign(.65); If(bd.lessThan(.0065), () => { al.assign(V3(.35, .03, .02)); mt.assign(0); }); });
                If(h.z.greaterThan(.08).and(abs(h.y.sub(.045)).lessThan(.003)), () => { al.assign(V3(.4, .3, .08)); gl.assign(.8); cf.assign(0); mt.assign(.65); }); })
              .on(jk, () => { const bt = step(abs(b.y.sub(1.045)), .026).mul(f1(tor)), st = step(abs(b.x.mul(.8).add(b.y.sub(1.25).mul(.6)).sub(.02)), .014).mul(step(1.07, b.y)).mul(step(b.y, 1.44)).mul(f1(tor)), lt = max(bt, st);
                al.assign(mix(al, V3(.075, .036, .015), lt)); gl.assign(mix(gl, float(.5), lt)); cf.assign(mix(cf, float(.2), lt)); cc.assign(lt.mul(.45)); ccr.assign(.35);
                const bk = bt.mul(step(abs(b.x), .024)).mul(step(0, b.z)); al.assign(mix(al, V3(.5, .38, .12), bk)); mt.assign(bk.mul(.7));
                al.assign(mix(al, V3(.3, .025, .02), step(1.478, b.y).mul(step(.03, b.z)).mul(step(.012, abs(b.x)))));
                If(b.z.greaterThan(.05).and(b.y.greaterThan(1.08)).and(b.y.lessThan(1.45)).and(length(vec2(b.x, fract(b.y.sub(1.02).div(.1).add(.5)).sub(.5).mul(.1))).lessThan(.0072)).and(lt.lessThan(.5)), () => { al.assign(V3(.45, .34, .1)); gl.assign(.8); cf.assign(0); mt.assign(.65); }); }) // gold buttons
              .on(m.lessThan(3.5).and(tor.not()), () => { If(b.y.lessThan(.465), () => { al.assign(V3(.014)); gl.assign(.75); cf.assign(0); cc.assign(.7); ccr.assign(.25); }).ElseIf(fe.greaterThan(.5).and(b.y.lessThan(.56)), () => { al.assign(V3(.16, .115, .095)); gl.assign(.3); cf.assign(.2); }); }); // boots · (f) stockings
          } else { al.assign(vc(kd, sd, jk.or(m.equal(8)))); // vil: quilted cotton, baggy trousers, cloth cap · suit: Mao suit, four pockets, buttons, white collar, ribbon bar
            if (kd < 6.5) { gl.assign(.05); If(jk, () => { const qd = abs(fract(b.y.div(.065).add(.5)).sub(.5)).mul(.065); al.mulAssign(ss(px.add(.0025), 0, qd).mul(-.35).add(1)); If(b.z.greaterThan(.05).and(abs(b.x).lessThan(.005)), () => { al.mulAssign(.6); }); });
              al.mulAssign(n3(b.mul(vec3(14, 9, 14))).mul(.4).add(.8)); }
            else { gl.assign(.1); cf.assign(.7); If(up.and(tor.not()).and(b.y.lessThan(.915)), () => { al.assign(V3(.6, .6, .58).mul(ss(.004, 0, b.y.negate().add(.915)).mul(-.6).add(1))); cf.assign(.4); }); // white shirt cuffs
              If(jk, () => { const lw2 = b.y.lessThan(1.15), pk = vec2(abs(b.x).sub(select(lw2, float(.1), float(.085))), b.y.sub(select(lw2, float(.95), float(1.3)))), e = max(abs(pk.x).sub(.045), abs(pk.y).sub(.045));
                al.mulAssign(ss(px.add(.003), 0, min(abs(e), abs(pk.y.sub(.028)).add(step(0, e)))).mul(step(.04, b.z)).mul(-.45).add(1));
                If(b.z.greaterThan(.05).and(b.y.greaterThan(.96)).and(b.y.lessThan(1.46)).and(length(vec2(b.x, fract(b.y.sub(1).div(.1).add(.5)).sub(.5).mul(.1))).lessThan(.007)), () => { al.assign(V3(.05)); gl.assign(.7); });
                If(b.y.greaterThan(1.497), () => { al.assign(V3(.55, .55, .53)); cf.assign(.3); });
                If(fract(sd.mul(3)).greaterThan(.5).and(b.z.greaterThan(.08)).and(b.x.greaterThan(.05)).and(b.x.lessThan(.13)).and(abs(b.y.sub(1.345)).lessThan(.016)), () => { const c = fract(b.x.mul(55).add(floor(b.y.mul(62)).mul(.37))); al.assign(mix(V3(.35, .04, .03), mix(V3(.4, .3, .06), V3(.05, .12, .3), step(.5, c)), step(.3, c))); gl.assign(.5); }); }); } // ribbon bar
          }
          if (kd > 3.5) ao.mulAssign(select(tor.and(m.greaterThan(2.5)).and(m.lessThan(3.5)), mix(float(1), float(.5), ss(.845, .8, b.y)), float(1))); // shadow under the jacket hem
          if (kd < 2.5 || (kd > 3.5 && kd < 5.5)) { const pk = select(up, vec2(abs(b.x).sub(.09), b.y.sub(1.31)), vec2(abs(b.x).sub(.1), b.y.sub(.7))), e = max(abs(pk.x).sub(.045), abs(pk.y.add(.01)).sub(.055)); // pocket stitching
            const ok = kd > 3.5 ? m.lessThan(3.5).and(up) : m.lessThan(3.5); al.mulAssign(select(ok, ss(px.add(.004), 0, min(abs(e), abs(pk.y.sub(.02)).add(step(0, e)))).mul(step(.02, b.z.add(select(up, float(0), float(1))))).mul(-.3).add(1), float(1))); }
        };
        chain().on(m.lessThan(1.5), skin)
          .on(m.lessThan(3.5).or(m.equal(8)).or(m.greaterThan(14.5)), cloth)
          .on(m.lessThan(4.5), () => { al.assign(V3(.018)); gl.assign(.55); // boots + laces / villager & suit trouser hems, cloth shoes, leather shoes
            if (kd > 5.5) { If(b.y.greaterThan(.1), () => { al.assign(vc(kd, sd, false)); gl.assign(.06); cf.assign(1); }).Else(() => { if (kd < 6.5) { al.assign(select(b.y.lessThan(.016), V3(.2, .19, .17), V3(.035, .033, .03))); gl.assign(.1); cf.assign(.6); } else { al.assign(V3(.01)); gl.assign(.8); cc.assign(.8); ccr.assign(.15); } }); }
            else if (kd < 3.5) { cc.assign(.5); ccr.assign(.35); const bx = abs(b.x).sub(.09); If(b.y.greaterThan(.11).and(b.y.lessThan(.26)).and(b.z.greaterThan(.03)).and(abs(bx).lessThan(.02)).and(fract(b.y.mul(85)).greaterThan(.55)), () => { al.assign(V3(.05, .048, .045)); gl.assign(.2); cc.assign(0); }); }
            else { gl.assign(.75); cc.assign(.8); ccr.assign(.15); } })
          .on(m.equal(5), () => { al.assign(V3(.03, .031, .035)); gl.assign(.22); cf.assign(.6); // plate carrier cordura, MOLLE rows, pouch flaps
            al.mulAssign(select(b.y.lessThan(1.37).and(abs(b.z).greaterThan(.12)).and(b.z.lessThan(.15)).and(fract(b.y.mul(40)).greaterThan(.62)), float(.6), float(1)));
            const fy = b.y.sub(select(b.x.greaterThan(.09), float(1.335), float(1.215))); If(b.z.greaterThan(.15).and(fy.greaterThan(0)), () => { al.mulAssign(ss(.004, 0, fy).mul(-.5).add(1).mul(1.3)); }); })
          .on(m.equal(6), () => { al.assign(V3(.034, .035, .04)); gl.assign(.55); cc.assign(.25); ccr.assign(.4); // high-cut helmet: velcro crown, rails, NVG shroud
            If(h.y.greaterThan(.112).and(ax.lessThan(.04)), () => { al.assign(V3(.04)); gl.assign(.15); cc.assign(0); }); If(ax.greaterThan(.1), () => { gl.assign(.75); al.mulAssign(.7); }); If(h.z.greaterThan(.115).and(ax.lessThan(.027)).and(abs(h.y.sub(.074)).lessThan(.019)), () => { al.assign(V3(.055, .056, .06)); gl.assign(.8); mt.assign(.4); }); })
          .on(m.equal(7), () => { al.assign(V3(.07, .085, .045)); gl.assign(.4); cc.assign(.2); }) // steel helmet
          .on(m.equal(9).or(m.equal(14)), () => { al.assign(hc); gl.assign(.35); // hair · bun / headscarf
            If(X3.z.greaterThan(.5), () => { al.assign(scf(sd)); gl.assign(.06); cf.assign(1); }).ElseIf(qt.greaterThan(4.5), () => { const R = normalize(UH.element(0).xyz), tg = normalize(cross(R, Nw).add(vec3(0, 1e-4, 0))), th = dot(tg, normalize(USD.add(E)));
              tc.addAssign(USC.mul(pow(sqrt(th.mul(th).oneMinus().max(0)), 80)).mul(.012).mul(ss(-.1, .4, dot(Nw, USD))).mul(UIN.oneMinus())); }); }) // anisotropic hair band (5+)
          .els(() => { al.assign(V3(.02)); gl.assign(.3); });
        if (fp) If(X2.x.greaterThan(1.5), () => { // first-person torso (Story 5 finale): heart wound — blood on the left chest and the clutching glove; vest / cloth lifted so the form reads looking down
          const bw = select(m.lessThan(1.5), ss(.87, .8, b.y).mul(step(.1, b.x)).mul(ss(.4, .66, n3(b.mul(42))).mul(.55).add(.15).add(ss(.78, .7, b.y).mul(.3))), ss(.17, .06, length(vec2(b.x.sub(.07), b.y.sub(1.3).mul(.85))).add(n3(b.mul(55)).sub(.5).mul(.05))).mul(step(0, b.z)));
          If(m.greaterThan(1.5).and(m.lessThan(5.5)), () => { al.mulAssign(mix(float(.55), float(1), ss(.95, 1.32, b.y)).mul(1.5)); If(m.equal(5).and(b.z.greaterThan(.1)).and(fract(b.y.mul(26)).greaterThan(.72)), () => { al.mulAssign(.6); }); });
          al.assign(mix(al, V3(.17, .008, .006).mul(n3(b.mul(150)).mul(.6).add(.6)), bw)); gl.assign(mix(gl, float(.7), bw)); cf.mulAssign(bw.oneMinus());
          tc.addAssign(al.mul(V3(1, .8, .62)).mul(.9 / Math.PI).mul(dot(Nw, normalize(E.add(vec3(0, .5, 0)))).max(0))); }); // eye-side fill light (old: same at every tier)
      }
      If(cf.greaterThan(0).and(UL.greaterThan(.5)), () => { al.mulAssign(sin(b.x.mul(2400).add(b.y.mul(1300))).mul(sin(b.y.mul(2400).sub(b.z.mul(2400)))).mul(px.mul(1500).oneMinus().clamp(0, 1)).mul(cf).mul(.14).add(1)); }); // cloth weave (albedo; the bump is in the normal node)
      V.al.assign(al.mul(ao.mul(.5).add(.5))); V.gl.assign(gl); V.tc.assign(tc.add(hi.mul(USC.mul(.08).add(.05)))); V.ao.assign(ao); V.cf.assign(cf); V.mt.assign(mt); V.cc.assign(cc); V.ccr.assign(ccr); // ao also on direct light (old: df·(.5+.5ao))
      V.sh.assign(al.mul(1.3).add(.02).mul(cf)); // sheen colour: wool / cotton
      V.tk.assign(al.mul(V3(1, .3, .18)).mul(sk).mul(select(tl.greaterThan(.5), float(.5), select(hd.greaterThan(.5), float(.32), float(.1))))); // SSS thickness colour: ears > hands > face
      return vec4(V.al, 1);
    })();
  };
  const normalFn = (kd, fp, nv3) => { // view-space normal: hand height field, elbow / knee wrinkles (rok / mask), quilting (vil), cloth micro-wrinkles + pool weave (level ≥ 1), pores (t ≥ 6, new path), analytic eyeball (t ≥ 2)
    const { Fn, float, vec2, vec3, vec4, select, abs, fract, cos, normalize, mix, atan, min, fwidth, length, transformDirection, cameraViewMatrix, normalView, NT, WT, UT, UL, UX, UY, MID, TOR, BP, V3, ss, f1, n3, hgt, bump, eye, step } = N, pr = kd === 'prop';
    return Fn(() => {
      const m = MID, b = BP, N0 = normalView, h = b.sub(V3(0, YC, .012)), ax = abs(h.x), up = m.lessThan(2.5), tor = TOR;
      const isC = m.greaterThan(1.5).and(m.lessThan(3.5)).or(m.equal(8)).or(m.greaterThan(14.5)), cK = pr ? 0 : [.35, .35, 1, 1, .35, .35, 1, .7][kd];
      const cfN = pr ? select(m.equal(29), float(.8), select(m.equal(22).or(m.equal(43)), float(.2), float(0))) : select(isC, float(cK), select(m.equal(5), float(.6), select(m.equal(1).and(b.y.lessThan(1.2)), float(kd < 1.5 ? .3 : 0), select(m.equal(9).or(m.equal(14)).and(UX.element(3).z.greaterThan(.5)), float(1), float(0)))));
      let H = pr ? float(0) : hgt(b, m);
      if (!pr && kd < 1.5) { const fz = ss(.07, 0, abs(b.y.sub(select(up, float(1.13), float(.5))))); H = H.add(cos(b.y.mul(95).add(n3(b.mul(9)).mul(6))).mul(.0037).mul(fz).mul(f1(isC))); } // elbow / knee wrinkles
      if (kd === 6) { const qd = abs(fract(b.y.div(.065).add(.5)).sub(.5)).mul(.065); H = H.add(ss(0, .014, qd).mul(.0035).mul(f1(up.or(m.lessThan(3.5).and(tor))))); } // quilting: grooves along the stitch rows
      if (nv3) { const uw = vec2(b.x.add(b.z), b.y).mul(8); H = H.add(WT.sample(uw).a.sub(.5).mul(.0005).mul(cfN).mul(f1(UL.greaterThan(.5)))); // pool weave threads (mipmaps fade them with distance)
        if (!pr && !fp) { const up2 = vec2(atan(h.x, h.z).mul(.09), h.y).mul(50), pm = ss(.03, .06, h.z).mul(f1(m.lessThan(.06))).mul(f1(UT.greaterThan(5.5))); H = H.sub(ss(.72, .95, NT.sample(up2).b).mul(.00012).mul(pm)); } } // skin pores (t ≥ 6): Worley cells of the pool noise
      let Nn = bump(N0, H);
      { const q = b.mul(70); Nn = normalize(Nn.add(cameraViewMatrix.mul(vec4(vec3(n3(q), n3(q.add(9)), n3(q.add(17))).sub(.5).mul(cfN.mul(.5)).mul(f1(UL.greaterThan(.5))), 0)).xyz)); } // cloth micro-wrinkles (level ≥ 1): the old direct normal offset N += (n3³ − .5)·.5·cf in world space (a height field over the value-noise lattice shows its cells as a plaid)
      if (!pr && !fp) { const E2 = eye(b, h, ax, UX, UY), fr = ss(.03, .06, h.z), aa = length(fwidth(b)).mul(.7).add(.0002), ie = ss(0, aa, min(E2.up, E2.ey.add(E2.lo2))).mul(fr).mul(step(abs(E2.ex), 1)).mul(f1(m.lessThan(.06))).mul(f1(UT.greaterThan(1.5))); // analytic eyeball normal (2+)
        Nn = normalize(mix(Nn, transformDirection(E2.nw, cameraViewMatrix), ie)); }
      return Nn;
    })();
  };
  const far = pr => { // lod 1 (tiers ≤ 4, beyond 40 m): one cheap kind-generic MeshStandardNodeMaterial (base colours only, kind from X[0].x)
    const { Fn, vec4, float, select, mix, fract, MID, BP, UX, UY, V3, ss } = N, mt = new T3.MeshStandardNodeMaterial({ roughness: .8, metalness: 0 });
    mt.colorNode = Fn(() => { const m = MID, b = BP, X0 = UX.element(0), kd = X0.x, sd = X0.y, vr = UY.element(2).w;
      if (pr) return vec4(select(m.equal(28), V3(.45, .32, .1), select(m.equal(25).or(m.equal(11)), V3(.2, .08, .03), select(m.equal(23), V3(.085, .083, .058), V3(.05, .05, .055)))), 1);
      const h = b.sub(V3(0, YC, .012)), skin = mix(V3(.5, .36, .28), V3(.38, .25, .18), X0.z).mul(select(kd.equal(6), V3(.92, .82, .74), V3(1)));
      const hl = mix(mix(float(-.05), float(.012), ss(-.05, -.025, h.z)), float(.074), ss(.02, .075, h.z)), face = mix(skin, V3(.022, .018, .016), ss(-.003, .004, h.y.sub(hl)).mul(.88));
      const k = fract(sd.mul(7)), up = m.lessThan(2.5);
      const cl = select(kd.lessThan(1.5), select(vr.greaterThan(.5).and(vr.lessThan(2.5)), V3(.028, .032, .045), V3(.042, .044, .05)), select(kd.lessThan(2.5), V3(.125, .12, .068), select(kd.lessThan(3.5), select(up, mix(V3(.45, .47, .5), V3(.1, .16, .3), k), V3(.07, .065, .065)),
        select(kd.lessThan(5.5), select(vr.greaterThan(1.5), V3(.045, .046, .054), V3(.098, .102, .06)), select(kd.lessThan(6.5), V3(.1, .1, .09), V3(.035, .036, .04))))));
      const hand = select(kd.lessThan(1.5).and(b.y.lessThan(1.2)), V3(.03, .03, .033), skin);
      return vec4(select(m.lessThan(.5), face, select(m.lessThan(1.5), hand, select(m.lessThan(3.5).or(m.equal(8)).or(m.greaterThan(14.5)), cl, select(m.lessThan(4.5), V3(.018), select(m.equal(5), V3(.03, .031, .035), select(m.equal(7), V3(.07, .085, .045), select(m.equal(9).or(m.equal(14)), V3(.022, .018, .016), V3(.035, .036, .04)))))))), 1); })();
    mt.name = 'pmat3:far' + (pr ? '-prop' : ''); return mt;
  };
  const build = (k, fp) => { // one material per kind (+ prop) × fp
    const kd = k === 'prop' ? 'prop' : KD[k], nv3 = P3.fv3, V = vars(), { float, vec3, pow, dot, mix, step, normalView, positionViewDirection, transformDirection, cameraViewMatrix, USD, USC, UT, UN } = N;
    const mt = nv3 ? new T3.MeshSSSNodeMaterial({ roughness: .7, metalness: 0 }) : new T3.MeshStandardNodeMaterial({ roughness: .7, metalness: 0 });
    mt.colorNode = shade(kd, fp, nv3, V); mt.roughnessNode = rough(V.gl); mt.metalnessNode = V.mt; mt.aoNode = fp ? V.ao.mul(1.6) : V.ao; // viewmodel: ambient fill ×1.6
    mt.normalNode = normalFn(kd, fp, nv3);
    let em = V.tc;
    if (nv3) { const Lv = transformDirection(USD, cameraViewMatrix), nv = dot(normalView, positionViewDirection).max(0), rim = pow(nv.oneMinus(), 4).mul(dot(normalView, Lv).mul(.6).add(.4).max(0)).mul(dot(positionViewDirection, Lv).negate().mul(.5).add(.75)); // cold moon rim (night, t ≥ 3): silhouette edges toward / behind the moon
      em = em.add(USC.mul(vec3(.75, .88, 1.3)).mul(rim).mul(mix(V.al, vec3(dot(V.al, vec3(.3, .59, .11))), .7).mul(.8).add(.04)).mul(UN.mul(step(2.5, UT)).mul(8))); // mostly neutral albedo → a cold blue edge (skin stays out of lilac)
      mt.clearcoatNode = V.cc; mt.clearcoatRoughnessNode = V.ccr;
      if (kd !== 'prop') { mt.sheenNode = V.sh; mt.sheenRoughnessNode = float(.55); mt.thicknessColorNode = V.tk; mt.thicknessDistortionNode = float(.15); mt.thicknessPowerNode = float(3); mt.thicknessScaleNode = float(2.5); mt.thicknessAmbientNode = float(.04); mt.thicknessAttenuationNode = float(1); } } // SSS: back-lit ears / hands (+ a little wrap on the face)
    mt.emissiveNode = em; mt.name = 'pmat3:' + k + (fp ? ':fp' : '') + (nv3 ? '' : ':fv0'); return mt;
  };
  P3.make = (kind, o) => { // → cached material per (kind, fp, lod): lod 1 (far) = one shared cheap material for people (+ one for props); fp ignores lod (the viewmodel is never far)
    if (!T3) return null; kit(); o = o || {}; const fp = o.fp ? 1 : 0, k = KN.includes(kind) ? kind : 'rok', key = fp ? k + ':fp' : o.lod ? (k === 'prop' ? 'far:prop' : 'far') : k;
    let m = P3.cache[key]; if (!m) { m = P3.cache[key] = key.startsWith('far') ? far(k === 'prop') : build(k, fp); P3.made++; } return m;
  };
  const GK = 'color map roughness metalness roughnessMap metalnessMap normalMap normalMapType normalScale aoMap aoMapIntensity emissive emissiveMap emissiveIntensity alphaMap alphaTest side'.split(' ');
  P3.cls = n => /skin|face|head|hand|neck/i.test(n) ? 'skin' : /eye|cornea|iris/i.test(n) ? 'eye' : /hair|brow|lash|beard|scarf/i.test(n) ? 'hair' : /leather|boot|glove|belt|holster|strap/i.test(n) ? 'leather' : /rubber|sole/i.test(n) ? 'rubber' : /metal|buckle|badge|button|star|brass/i.test(n) ? 'metal' : 'cloth'; // glTF material name → shading class (A5: notes/P10c.md REQUESTS 1)
  const glbU = (src, o) => { // P10c: one material per A5 texture set for a MERGED part (body + its pouches / boots / hands, or head skin + eyes + lashes, or all hair cards) — the shading class comes per vertex (c3c: 0 cloth 1 leather 2 metal 3 rubber 4 skin 5 eye 6 hair / lash) and the glTF roughness / metalness factors per vertex (c3f) → one draw per merged part
    const fp = o.fp ? 1 : 0, a = o.a ? 1 : 0, h = o.h ? 1 : 0, nv3 = P3.fv3, tk = [src.map, src.normalMap, src.roughnessMap].map(t => t ? t.uuid : '-').join(), key = 'glbU:' + tk + ':' + a + h + (fp ? ':fp' : '') + (nv3 ? '' : ':fv0');
    let m = P3.cache[key]; if (m) return m;
    const { S, float, vec3, vec4, mix, select, pow, dot, step, normalView, positionViewDirection, transformDirection, cameraViewMatrix, UX, USD, USC, UT, UN, V3 } = N, { materialColor } = S, { attribute, materialRoughness, materialMetalness, materialAO } = T3.TSL;
    m = nv3 ? new T3.MeshSSSNodeMaterial() : new T3.MeshStandardNodeMaterial();
    for (const k of GK) { const v = src[k]; if (v === undefined || m[k] === undefined) continue; if (v && (v.isColor || v.isVector2) && m[k] && m[k].copy) m[k].copy(v); else m[k] = v; }
    m.roughness = 1; m.metalness = 1; m.transparent = false; m.depthWrite = true; m.alphaTest = a ? .25 : 0; m.alphaHash = !!a; if (a) m.side = T3.DoubleSide; if (h && m.normalScale) m.normalScale.multiplyScalar(.15); // a = the part holds hair / lash cards: hashed alpha (TRAA resolves soft strand edges on both backends, no sorting) over a .25 cut (shadows) · skin / eyes keep alpha 1 · h = head (A5 pore normals read as grain in game: × .15)
    const cc = attribute('c3c', 'float'), cf = attribute('c3f', 'vec2'), isC = cc.lessThan(.5), isL = cc.greaterThan(.5).and(cc.lessThan(1.5)), isK = cc.greaterThan(3.5).and(cc.lessThan(4.5)).or(cc.greaterThan(6.5)), isF = cc.greaterThan(6.5), isE = cc.greaterThan(4.5).and(cc.lessThan(5.5)), isH = cc.greaterThan(5.5).and(cc.lessThan(6.5)), X0 = UX.element(0);
    const isM = cc.greaterThan(1.5).and(cc.lessThan(2.5)); m.roughnessNode = select(isK, materialRoughness.mul(cf.x).max(.45), materialRoughness.mul(cf.x)); m.metalnessNode = select(isM, materialMetalness.mul(cf.y), float(0)); // A5 omits metallicFactor (glTF default 1 → the mr.b noise made skin up to 30 % metal = dark, tinted) · skin no glossier than .45
    const tn = mix(V3(.5, .36, .28), V3(.38, .25, .18), X0.z).div(V3(.375, .248, .186)).mul(select(X0.x.equal(6), V3(.92, .82, .74), V3(1))), al = select(isK, materialColor.rgb.mul(vec3(tn)), materialColor.rgb); // skin: the loft's albedo range (measured A5 face bake mean, linear .375 .248 .186 → loft tone) — faces no darker than the loft
    m.colorNode = vec4(al, a ? select(isH, materialColor.a.sub(.5).mul(1.6).add(.5).clamp(0, 1), float(1)) : float(1)); // strand alpha contrast × 1.6 around .5 (low mips blur the cards)
    if (nv3) { m.thicknessColorNode = select(isK, al.mul(V3(1, .45, .32)).mul(select(isF, float(.05), float(.3))), vec3(0)); m.thicknessDistortionNode = float(.15); m.thicknessPowerNode = float(3); m.thicknessScaleNode = float(2.5); m.thicknessAmbientNode = float(.04); m.thicknessAttenuationNode = float(1);
      m.clearcoatNode = select(isE, float(1), select(isL, float(.35), float(0))); m.clearcoatRoughnessNode = select(isE, float(.04), float(.38)); // eyes: wet clearcoat · leather: soft coat
      m.sheenNode = select(isC, materialColor.rgb.mul(.5).add(.02), select(isH, materialColor.rgb.mul(.6).add(.06), vec3(0))); m.sheenRoughnessNode = select(isH, float(.32), float(.6)); } // cloth fuzz · hair strand band
    if (nv3 && !fp) { const Lv = transformDirection(USD, cameraViewMatrix), nv = dot(normalView, positionViewDirection).max(0), rim = pow(nv.oneMinus(), 4).mul(dot(normalView, Lv).mul(.6).add(.4).max(0)).mul(dot(positionViewDirection, Lv).negate().mul(.5).add(.75));
      m.emissiveNode = USC.mul(vec3(.75, .88, 1.3)).mul(rim).mul(mix(al, vec3(dot(al, vec3(.3, .59, .11))), .7).mul(.8).add(.04)).mul(UN.mul(step(2.5, UT)).mul(8)); } // cold moon rim (night, t >= 3)
    if (fp) { m.vertexNode = G.people && G.people.fpNode; m.side = T3.DoubleSide; m.aoNode = (src.aoMap ? materialAO : float(1)).mul(G.people && G.people.fpFill || 1.6); m.envNode = G.people && G.people.fpEnv || null; const fc = G.people && G.people.fpCam; if (fc) m.emissiveNode = materialColor.rgb.mul(T3.TSL.dot(normalView, vec3(0, .35, .94)).mul(.5).add(.5)).mul(fc); } // G9: 카메라 쪽 보조광 (장갑 · 소매)
    if (!h && src.normalMap && N.WT && !(G.params && G.params.get('c1') === '0')) { const { texture, uv, normalMap } = T3.TSL, u0 = uv(), ns = src.normalScale || { x: 1, y: 1 }, bn = texture(src.normalMap, u0).xyz.mul(2).sub(1).mul(vec3(ns.x, ns.y, 1)), wv = N.WT.sample(u0.mul(60)).xyz.mul(2).sub(1), wk = select(isC, float(.55), float(0)); // C1: cloth weave detail (the shared pool 'weave' tileable, 0 asset bytes; ~0.8 mm threads at the bodies' 2.25 m per UV unit; mipmaps fade it with distance) on the baked fold normal map (normalScale carries GLTFLoader's derivative-tangent y flip) · ?c1=0 = off
      m.normalNode = normalMap(N.normalize(vec3(bn.xy.add(wv.xy.mul(wk)), bn.z)).mul(.5).add(.5)); }
    m.name = 'pmat3:glbU:' + (src.name || 'mat').replace(/_v\d+$|\.\d+$/, '') + (a ? ':a' : '') + (fp ? ':fp' : '') + (nv3 ? '' : ':fv0'); P3.cache[key] = m; P3.made++; return m;
  };
  P3.glb = (src, o) => { // P10c: A5 character glTF material → cached node material per (source, class, fp): skin = SSS + Korean skin-tone tint from X[0].z (bake = mid tone) · eye = wet clearcoat · hair / brow / lash cards = alphaTest + sheen · leather = clearcoat · cloth = sheen · moon rim at night (t >= 3) like the loft materials · fp = viewmodel (depth squeeze, DoubleSide, ambient fill x1.6). ?fv3=0 → plain Standard copy (A/B)
    if (!T3 || !src) return null; kit(); o = o || {}; if (o.u) return glbU(src, o); const fp = o.fp ? 1 : 0, cls = o.cls || P3.cls(src.name || ''), nv3 = P3.fv3, key = 'glb:' + src.uuid + ':' + cls + (fp ? ':fp' : '') + (nv3 ? '' : ':fv0');
    let m = P3.cache[key]; if (m) return m;
    const { S, float, vec3, vec4, mix, select, pow, dot, step, normalView, positionViewDirection, transformDirection, cameraViewMatrix, UX, USD, USC, UT, UN, V3 } = N, { materialColor, materialAO } = S;
    m = nv3 && cls === 'skin' ? new T3.MeshSSSNodeMaterial() : nv3 && cls !== 'metal' && cls !== 'rubber' ? new T3.MeshPhysicalNodeMaterial() : new T3.MeshStandardNodeMaterial();
    for (const k of GK) { const v = src[k]; if (v === undefined || m[k] === undefined) continue; if (v && (v.isColor || v.isVector2) && m[k] && m[k].copy) m[k].copy(v); else m[k] = v; }
    if (src.transparent || cls === 'hair') { m.alphaTest = Math.max(src.alphaTest || 0, .5); m.transparent = false; m.depthWrite = true; } // cards: alphaTest only (no sorting, shadows work)
    const X0 = UX.element(0); let al = materialColor;
    if (cls === 'skin') { const tn = mix(V3(.5, .36, .28), V3(.38, .25, .18), X0.z).div(V3(.44, .305, .23)).mul(select(X0.x.equal(6), V3(.92, .82, .74), V3(1))); al = materialColor.rgb.mul(vec3(tn)); m.colorNode = vec4(al, 1); // same range as the loft skin (K0 0..1 around the mid tone the bake uses) · villagers tanned
      if (nv3) { m.thicknessColorNode = al.rgb.mul(V3(1, .3, .18)).mul(.32); m.thicknessDistortionNode = float(.15); m.thicknessPowerNode = float(3); m.thicknessScaleNode = float(2.5); m.thicknessAmbientNode = float(.04); m.thicknessAttenuationNode = float(1); } }
    if (nv3 && cls === 'eye') { m.clearcoatNode = float(1); m.clearcoatRoughnessNode = float(.04); }
    if (nv3 && cls === 'leather') { m.clearcoatNode = float(.35); m.clearcoatRoughnessNode = float(.38); }
    if (nv3 && cls === 'hair') { m.sheenNode = materialColor.rgb.mul(.6).add(.06); m.sheenRoughnessNode = float(.32); m.side = T3.DoubleSide; } // strand highlight band (sheen lobe) on the cards
    if (nv3 && cls === 'cloth') { m.sheenNode = materialColor.rgb.mul(.5).add(.02); m.sheenRoughnessNode = float(.6); }
    if (nv3 && !fp) { const Lv = transformDirection(USD, cameraViewMatrix), nv = dot(normalView, positionViewDirection).max(0), rim = pow(nv.oneMinus(), 4).mul(dot(normalView, Lv).mul(.6).add(.4).max(0)).mul(dot(positionViewDirection, Lv).negate().mul(.5).add(.75)), a3 = al.rgb; // cold moon rim (night, t >= 3), same as build()
      m.emissiveNode = USC.mul(vec3(.75, .88, 1.3)).mul(rim).mul(mix(a3, vec3(dot(a3, vec3(.3, .59, .11))), .7).mul(.8).add(.04)).mul(UN.mul(step(2.5, UT)).mul(8)); }
    if (fp) { m.vertexNode = G.people && G.people.fpNode; m.side = T3.DoubleSide; m.aoNode = (src.aoMap ? materialAO : float(1)).mul(G.people && G.people.fpFill || 1.6); m.envNode = G.people && G.people.fpEnv || null; const fc = G.people && G.people.fpCam; if (fc) m.emissiveNode = materialColor.rgb.mul(T3.TSL.dot(normalView, vec3(0, .35, .94)).mul(.5).add(.5)).mul(fc); } // G9: 카메라 쪽 보조광 (장갑 · 소매)
    m.name = 'pmat3:glb:' + (src.name || 'mat') + ':' + cls + (fp ? ':fp' : '') + (nv3 ? '' : ':fv0'); P3.cache[key] = m; P3.made++; return m;
  };
  P3.stats = () => ({ made: P3.made, keys: Object.keys(P3.cache), fv3: P3.fv3, pv: P3.pv, tex: N ? { noise: N.NT.value && N.NT.value.name, weave: N.WT.value && N.WT.value.name } : null });
  let sg = 0; // swap generation: only the latest swap's textures land (t2 → t1 → t2: the cached 1024² resolves at once, the stale 512² job later must not replace it)
  const swap = Q => { // pool detail textures → the shared texture nodes (no recompile: same format; the bindings follow the node value)
    if (!T3 || !G.pool || !G.pool.tex || !N) return; const n = G.pool.texSize ? G.pool.texSize(Q) : undefined, g = ++sg;
    G.pool.tex('noise', n).then(t => { if (t && N && g === sg) { N.NT.value = t; N.NI.value = 1 / t.image.width; } }).catch(() => { });
    G.pool.tex('weave', n).then(t => { if (t && N && g === sg) N.WT.value = t; }).catch(() => { }); };
  const pvx = () => { // WebGL2: flat varyings (mid, part) take the FIRST vertex like WebGPU (GL default = last) — where a loft changes mid between rings the band triangles have mixed mids, so the GL default striped necks / hems with the neighbour's material
    const be = G.R && G.R.backend, gl = be && be.isWebGLBackend && be.gl; if (!gl) return; const x = gl.getExtension('WEBGL_provoking_vertex'); P3.pv = x ? 1 : 0; if (x) x.provokingVertexWEBGL(x.FIRST_VERTEX_CONVENTION_WEBGL); };
  const patch = () => { if (!N || !G.assets || !G.assets.has('tkw/patch_808')) return; G.assets.load(['tkw/patch_808']).then(([t]) => { if (!t || !t.isTexture || !N) return; t.colorSpace = T3.NoColorSpace; t.generateMipmaps = true; t.minFilter = T3.LinearMipmapLinearFilter; t.needsUpdate = true; N.PX.value = t; N.PON.value = 1; }).catch(() => { }); }; // TKW only (the texture ships in the tkw build); SKW keeps the drawn patch
  if (G.register) G.register('pmat3', { init() { if (T3 && G.scene) { kit(); pvx(); swap(G.Q); patch(); } }, onQuality(Q) { pvx(); swap(Q); } }, 'story');
}
