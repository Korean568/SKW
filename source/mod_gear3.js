'use strict';
{ // GEAR3 (engine 3 · P11): Blender guns on bone 17 / props Q.M / the first-person rig · gear (helmets · NVG · plate · caps) rigid on bones · floor glint · G.gear3
 const T3 = typeof THREE3 !== 'undefined' ? THREE3 : null;
 const DEF = { k2: 'common/k2', k5: 'common/k5', akm: 'common/akm', syr: 'common/syr', radio: 'common/radio', k7: 'common/k7', k14: 'common/k14', k2c1: 'common/k2c1', rpg7: 'common/rpg7', rpg7r: 'common/rpg7r' }; // asset per gun id when G.gunModels[id].glb is absent (syr: mod_tkwbase · radio: not a gunModels id)
 const GEAR = { hc: 'common/gear_helmet_hc', steel: 'common/gear_helmet_steel', plate: 'common/gear_plate', cap: 'common/gear_cap' }; // A3 gear (origin = bind joint J[i]: head 4 · chest 2)
 const AL = { ak: 'akm', rifle: 'k2c1', pistol: 'k5' }, BOLT = { k2: .09, k2c1: .09, akm: .11, k7: .06 }, FOLD = { k7: 1 }, SGN = { k7: 1 }; // NPC aliases (mod_people gid) · bolt travel m · props with a folded stock by default (loft: K7 only) · stock fold sign (k2 family −π, K7 +π: same end pose)
 const ANIM = new Set(['bolt', 'mag', 'stock', 'slide', 'trigger', 'hammer', 'bipod', 'bipod_l', 'bipod_r', 'barrels', 'plunger', 'liquid', 'nvg', 'charging_handle', 'bolt_catch', 'fwd_assist', 'mag_release', 'selector', 'dust_cover', 'slide_stop', 'safety']), TAG = new Set(['nvg', 'peaked', 'soft', 'rocket', 'fins']), SMALL = /^(trigger|selector|hammer|knob|ptt|bolt_catch|mag_release|safety|slide_stop)/; // animated nodes (QUALITY §7 controls: a pivot step each, identity until G.gear3.dx / P11b drives them — a missing node is simply absent) · visibility tags · parts skipped beyond 6 m (and never cast shadows)
 const KEYS = 'name color map roughness metalness roughnessMap metalnessMap normalMap normalMapType normalScale aoMap aoMapIntensity emissive emissiveMap emissiveIntensity alphaMap alphaTest transparent opacity side envMapIntensity vertexColors depthWrite depthTest'.split(' ');
 const PHYS = 'clearcoat clearcoatMap clearcoatRoughness clearcoatRoughnessMap clearcoatNormalMap clearcoatNormalScale ior specularIntensity specularIntensityMap specularColor specularColorMap sheen sheenColor sheenColorMap sheenRoughness sheenRoughnessMap'.split(' ');
 const DX = {}, MOD = {}, CV = [new Map(), new Map()], H = [], GQ = [], AT = [], FPO = { glb: 1, fill: 1.6, nvg: -1 }, S = {}, gxW = new WeakMap(); // MOD asset → model · CV material caches (third person / viewmodel) · H holders per people mesh set (ms) · GQ gear choice per ms · AT attach list · FPO setFp options · S per-frame part state · gxW loft geometry → [x0, x1]
 let rend = null, fc = 0, K = 0, grp = null, UF = null, GLM = null, ld = null, nDraw = 0, nGear = 0, TM = null, DM = null, BM = null, AM = null, V = null, FPB = null;
 const nm = o => o.userData && o.userData.name || o.name;
 const assetOf = id => { const g = G.gunModels && G.gunModels[id]; return g && g.glb || DEF[id] || null; }; // G.gunModels[id].glb (mod_guns) or the default
 const modelOf = id => { if (!id) return null; id = AL[id] || id; const n = assetOf(id), m = n && MOD[n]; return m && m.ok ? m : null; };

 const conv = (s, fp) => { // glTF material → Standard / Physical node material (cached per source · fp = viewmodel: depth squeeze vertexNode, DoubleSide, ambient fill × FPO.fill) · transmission → plain alpha (no transmission pass at any tier: no per-tier variants)
  const C = CV[fp ? 1 : 0]; let m = C.get(s); if (m) return m;
  const tr = s.transmission > 0, ph = s.isMeshPhysicalMaterial && (s.clearcoat > 0 || s.sheen > 0 || tr), liq = tr && /amber|liquid/i.test(s.name || '');
  m = ph ? new T3.MeshPhysicalNodeMaterial() : new T3.MeshStandardNodeMaterial();
  for (const k of ph ? KEYS.concat(PHYS) : KEYS) { const v = s[k]; if (v === undefined || m[k] === undefined) continue; if (v && (v.isColor || v.isVector2) && m[k] && m[k].copy) m[k].copy(v); else m[k] = v; }
  if (tr) { const { normalView, positionViewDirection, dot, abs, pow, float, clamp, materialColor } = T3.TSL, f = pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 2.5); m.metalness = 0; m.ior = 1.5; m.specularIntensity = 1; m.clearcoat = 1; m.clearcoatRoughness = .03; m.roughness = Math.min(m.roughness, liq ? .12 : .04); if (liq) { m.emissiveNode = materialColor.rgb.mul(f.oneMinus().mul(.22).add(.04)); } else { m.transparent = true; m.depthWrite = false; m.opacityNode = clamp(float(.08 + (1 - s.transmission) * .6).add(f.mul(.8)), 0, .93); } } // fake glass, no transmission pass: glass = clear in the middle, reflective and denser at grazing angles (Fresnel), clearcoat highlight · amber liquid = opaque (drawn before the glass, no sort fight), warm light glowing through
  if (fp) { const { materialAO, float } = T3.TSL; m.vertexNode = G.people.fpNode; m.side = T3.DoubleSide; m.aoNode = (s.aoMap ? materialAO : float(1)).mul(UF); }
  m.name = (s.name || 'gear3') + (fp ? ':fp' : ''); C.set(s, m); return m;
 };
 const build = (name, g) => { // gltf → model {parts0, parts1, emp, bx} · part = {geo, src, mat, mf, steps [{m, a}], tag, small, isMag, lod}; world = base · m0 · Δ(a0) · m1 · Δ(a1) …
  const sc = g.scene, p0 = [], p1 = []; sc.updateMatrixWorld(true);
  sc.traverse(o => {
   if (!o.isMesh) return;
   const ch = []; for (let p = o; p && p !== sc; p = p.parent) ch.unshift(p);
   const steps = []; let acc = new T3.Matrix4(), tag = null, lod = 0, small = false, isMag = false;
   for (const n of ch) { const k = nm(n); n.updateMatrix(); acc.multiply(n.matrix); if (/_lod1$/.test(k)) lod = 1; if (TAG.has(k)) tag = k; if (SMALL.test(k)) small = true; if (k === 'mag') isMag = true; if (ANIM.has(k)) { steps.push({ m: acc, a: k }); acc = new T3.Matrix4(); } }
   steps.push({ m: acc, a: null });
   (lod ? p1 : p0).push({ geo: o.geometry, src: o.material, mat: null, mf: null, steps, tag, small, isMag, lod });
  });
  const emp = {}; for (const k in g.empties) emp[k] = g.empties[k].p;
  return { name, ok: 1, parts0: p0, parts1: p1.length ? p1 : p0, emp, bx: null, src: g, gun: 0, rk: 0 };
 };
 const xext = (md, fold, sg) => { // x extents of the rest pose (lod0 · stock folded when fold) in the gun frame → [x0, x1] incl. 0 (mod_people GX rule)
  const bb = new T3.Box3(), v = new T3.Vector3(), M = new T3.Matrix4(), D = new T3.Matrix4(); let x0 = 0, x1 = 0;
  for (const p of md.parts0) { if (p.tag === 'nvg' || p.tag === 'fins') continue; if (!p.geo.boundingBox) p.geo.computeBoundingBox(); bb.copy(p.geo.boundingBox); M.identity();
   for (const s of p.steps) { M.multiply(s.m); if (s.a === 'stock' && fold) M.multiply(D.makeRotationY(sg * fold * Math.PI)); }
   for (let c = 0; c < 8; c++) { v.set(c & 1 ? bb.max.x : bb.min.x, c & 2 ? bb.max.y : bb.min.y, c & 4 ? bb.max.z : bb.min.z).applyMatrix4(M); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); } }
  return [x0, x1];
 };
 const combine = () => { // rpg7 + rpg7r: the rocket parts sit on rpg7's 'rocket' EMPTY (fins hidden) while loaded
  const a = MOD[assetOf('rpg7')], b = MOD[assetOf('rpg7r')]; if (!a || !a.ok || !b || !b.ok || a.rk) return;
  let e = null; a.src.scene.traverse(x => { if (!e && nm(x) === 'rocket') e = x; }); if (!e) return;
  const em = new T3.Matrix4(); for (let p = e; p && p !== a.src.scene; p = p.parent) { p.updateMatrix(); em.premultiply(p.matrix); }
  for (const p of b.parts0) if (p.tag !== 'fins') { const q = { ...p, tag: 'rocket', steps: [{ m: em, a: null }, ...p.steps] }; a.parts0.push(q); if (a.parts1 !== a.parts0) a.parts1.push(q); }
  a.rk = 1;
 };
 const grow = () => { // holders: K meshes + 1 glint sprite per people mesh set (128) · only when a model arrives (init / segment start), never per frame
  let kg = 0, kh = 0, kp = 0; for (const n in MOD) { const m = MOD[n]; if (!m.ok) continue; const c = m.parts0.length; if (m.gun) kg = Math.max(kg, c); else if (n === GEAR.plate) kp = c; else kh = Math.max(kh, c); }
  const k = kg + kh + kp; if (k <= K) return; // gun + one headgear + plate
  for (let s = 0; s < 128; s++) { const h = H[s] || (H[s] = { m: [], n: 0, f: 0, gl: null });
   while (h.m.length < k) { const o = new T3.Mesh(); o.frustumCulled = false; o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; o.visible = false; o.receiveShadow = true; o.name = 'gear3:' + s + ':' + h.m.length; grp.add(o); h.m.push(o); }
   if (!h.gl && GLM) { const sp = new T3.Sprite(GLM); sp.frustumCulled = false; sp.matrixAutoUpdate = false; sp.matrixWorldAutoUpdate = false; sp.visible = false; sp.castShadow = false; sp.userData = { g: 0 }; sp.name = 'gear3:glint' + s; grp.add(sp); h.gl = sp; } }
  K = k;
 };
 const warm = md => { // one hidden instance per variant: third person (with shadow) + viewmodel (guns) — G.warm links a copy into the zoo
  if (!G.warm) return;
  const mk = fp => { const r = new T3.Group(); r.name = 'gear3:warm:' + md.name + (fp ? ':fp' : ''); for (const p of md.parts1 === md.parts0 ? md.parts0 : md.parts0.concat(md.parts1)) { const o = new T3.Mesh(p.geo, fp ? p.mf : p.mat); o.castShadow = !fp; o.receiveShadow = true; o.frustumCulled = false; r.add(o); } return r; };
  G.warm(mk(0)); if (md.gun) G.warm(mk(1));
 };
 const ready = (n, g, gun) => { if (!g || !g.scene || MOD[n] && MOD[n].ok) return; const md = build(n, g); md.gun = gun ? 1 : 0; MOD[n] = md; for (const p of md.parts0.concat(md.parts1)) { p.mat = conv(p.src, 0); p.mf = gun ? conv(p.src, 1) : null; } combine(); grow(); warm(md); };
 const load = () => { // every gun / gear asset this build embeds (TKW: P04 guns + syr + radio + A3 gear; SKW also the A3 guns) — in G.pending, so the boot warm-up sees them
  if (!G.assets) return null; const gun = new Set(), all = [];
  for (const id of new Set([...Object.keys(DEF), ...Object.keys(G.gunModels || {})])) { const n = assetOf(id); if (n && !gun.has(n) && G.assets.has(n)) { gun.add(n); all.push(n); } }
  for (const k in GEAR) if (G.assets.has(GEAR[k])) all.push(GEAR[k]);
  if (!all.length) return null;
  const p = G.assets.load(all).then(r => { r.forEach((g, i) => ready(all[i], g, gun.has(all[i]))); combine(); });
  return ld = G.track ? G.track(p) : p;
 };

 const delta = (a, out) => { // Δ for an animated node in its own frame (origin = pivot) · G.gear3.dx[name](S, out) overrides (S = part state of the gun being drawn: S.id · S.fp · S.r slot record)
  const f = DX[a]; if (f) return f(S, out) || out.identity();
  switch (a) {
   case 'bolt': return S.lift ? out.makeRotationZ(-1.05 * S.lift).setPosition(0, 0, -S.bolt) : out.makeTranslation(0, 0, -S.bolt);
   case 'slide': return out.makeTranslation(0, 0, -S.slide);
   case 'mag': return out.makeTranslation(0, -S.mag, 0);
   case 'stock': return out.makeRotationY(S.sg * S.fold * Math.PI);
   case 'trigger': return out.makeRotationX(.3 * S.trig);
   case 'hammer': return out.makeRotationX(-.6 * S.slide / .045);
   case 'bipod': return out.makeRotationX(1.4 * S.bip);
   case 'bipod_l': return out.makeRotationZ(.3 * S.bip);
   case 'bipod_r': return out.makeRotationZ(-.3 * S.bip);
   case 'barrels': return out.makeRotationZ(S.spin);
   case 'plunger': return out.makeTranslation(0, 0, S.plg);
   case 'liquid': return out.makeScale(1, 1, Math.max(.001, S.liq));
   case 'nvg': return out.makeRotationX(2.3 * Math.max(0, S.nvg));
  }
  return out.identity();
 };
 const vis = p => p.tag === 'nvg' ? S.nvg >= 0 : p.tag === 'rocket' ? S.rkt : p.tag === 'peaked' ? S.cap === 1 : p.tag === 'soft' ? S.cap === 2 : true;
 const put = (h, k, p, base, fp, sh) => { // one part → holder mesh k (matrix = base · steps) → k + 1
  const o = h.m[k]; if (!o) return k; TM.copy(base);
  for (const s of p.steps) { TM.multiply(s.m); if (s.a) TM.multiply(delta(s.a, DM)); }
  o.geometry = p.geo; o.material = fp ? p.mf || p.mat : p.mat; o.matrixWorld.copy(TM); o.castShadow = sh && !p.small && !fp; o.visible = true; return k + 1;
 };
 const parts = (h, k, md, base, fp, lod1, near, sh) => { const L = lod1 ? md.parts1 : md.parts0; for (const p of L) { if (!vis(p) || p.small && !near && !fp || p.isMag && S.magOut) continue; k = put(h, k, p, base, fp, sh); } return k; };
 const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
 const gunState = (r, id) => { // moving parts from the person / prop / fp fields (same sources as mod_people gpar + mod_arms outView)
  const F = G.people.fp, fp = r.fp, Q = fp ? F : r.P, pr = r.kind === 'prop';
  S.id = id; S.fp = !!fp; S.r = r; S.lift = 0; S.bolt = 0; S.slide = 0; S.mag = 0; S.magOut = 0; S.trig = 0; S.bip = +(Q.bip || 0); S.spin = +(Q.spin || 0); S.nvg = -1; S.cap = 0;
  S.fold = Q.fold != null ? +Q.fold : pr && FOLD[id] ? 1 : 0; S.sg = SGN[id] || -1; S.rkt = !(Q.loaded === 0 || Q.loaded === false);
  S.plg = S.rkt ? 0 : .09; S.liq = S.rkt ? 1 : .02;
  if (id === 'k14') { const c = +(Q.cyc || 0); S.lift = sst(0, .22, c) * (1 - sst(.78, 1, c)); S.bolt = .08 * sst(.22, .4, c) * (1 - sst(.6, .78, c)); } // mod_people gx 36 (bolt-action cycle)
  if (fp) { const kk = Math.min(1, Math.max(0, +F.kick || 0)), rl = +F.reload || 0, f = F.fire ? 1 : 0;
   if (id !== 'k14') S.bolt = (BOLT[id] || .08) * kk * kk * f; S.slide = .045 * kk * kk * f; S.trig = f;
   const mg = rl > 0 ? Math.sin(Math.PI * Math.min(1, rl / .8)) : 0; S.mag = .3 * mg; S.magOut = mg > .45; } // reload: the magazine drops out and back
 };
 const bw = (s, i, out) => { const e = out.elements, o = (s * 20 + i) * 16, P = rend.pal; for (let k = 0; k < 16; k++) e[k] = P[o + k]; if (i < 17) { const J = rend.J, x = J[i * 3], y = J[i * 3 + 1], z = J[i * 3 + 2]; for (let k = 0; k < 3; k++) e[12 + k] += e[k] * x + e[4 + k] * y + e[8 + k] * z; } return out; }; // bone world = PAL[i] · T(J[i]) (17 = weapon frame)
 const loftX = id => { const g = rend.geo(id); if (!g) return null; let x = gxW.get(g); if (x) return x; const p = g.attributes.position.array, m = g.attributes.mid && g.attributes.mid.array; let x0 = 0, x1 = 0; for (let i = 0, j = 0; i < p.length; i += 3, j++) { const v = m && (m[j] === 42 || m[j] === 43) ? -.05 - p[i] : p[i]; x0 = Math.min(x0, v); x1 = Math.max(x1, v); } x = [x0, x1]; gxW.set(g, x); return x; }; // the GX mod_people already added to row 17
 const lift = (r, id, md, base) => { // floor gun lying on its side (mod_arms _arms, roll ±90°): mod_people lifted it by the loft width → use the glb width instead (stock folded as drawn)
  const Q = r.P, M = Q.M; if (!Q._arms || !M || Math.abs(M[1]) <= .9) return;
  const k = S.fold ? 1 : 0, bx = md.bx || (md.bx = []), gx = bx[k] || (bx[k] = xext(md, S.fold, S.sg)), lx = loftX(id), sg = M[1] > 0 ? 1 : -1;
  const d = ((sg > 0 ? -gx[0] : gx[1]) - .035) - (lx ? (sg > 0 ? -lx[0] : lx[1]) - .035 : 0), e = base.elements;
  for (let c = 0; c < 3; c++) e[12 + c] += sg * M[c] * d;
 };
 const glint = (h, r, s) => { // floor-gun glint (mod_people gpar row 19: [6] strength, [7] y, [8] z; pmat3 drew it on the loft) → additive star sprite
  const sp = h.gl; if (!sp) return; const o = (s * 20 + 19) * 16, P = rend.pal, g = P[o + 6]; if (!(g > .01) || !r.P._arms) { sp.visible = false; return; }
  V.set(0, P[o + 7], P[o + 8]).applyMatrix4(BM); sp.matrixWorld.makeScale(.07, .07, .07).setPosition(V); sp.userData.g = g; sp.visible = true;
 };
 const drawGun = (h, k, r, s, md, id) => {
  const fp = !!r.fp, Q = G.Q || {}, lv = Q.level != null ? Q.level : 1, pr = r.kind === 'prop', P = r.P;
  gunState(r, id); bw(s, 17, BM); if (pr) lift(r, id, md, BM); if (fp && FPB) FPB.copy(BM);
  const l1 = !fp && (r.lod === 1 || (pr && P.lod != null ? !!P.lod : r.d > (lv >= 1 ? 25 : 6))), sh = !fp && r.d < (Q.peopleShadowM || 0);
  k = parts(h, k, md, BM, fp, l1, r.d < 6, sh); if (h.gl) { if (pr) glint(h, r, s); else h.gl.visible = false; } nDraw++; return k;
 };
 const gearOf = (r, k) => { // → bits of the loft parts replaced by Blender gear (tier ≥ 3, near people, not the viewmodel) · 1 hc · 2 steel · 4 peaked cap · 8 soft cap · 16 plate
  const Q = G.Q || {}; if (r.fp || r.lod === 1 || (Q.tier || 1) < 3 || r.ms < 0 || !(k & 8192)) return 0;
  let g = 0; const ok = n => MOD[GEAR[n]] && MOD[GEAR[n]].ok;
  if (k & 128 && ok('hc')) g = 1; else if (k & 256 && ok('steel')) g = 2; else if (k & 512 && ok('cap')) g = r.kind === 'nk' || r.kind === 'nko' || r.kind === 'nkf' || r.kind === 'suit' ? 4 : 8;
  if (k & 1 && ok('plate')) g |= 16; return g;
 };
 const drawGear = (h, k, r, s, g) => {
  const Q = G.Q || {}, lv = Q.level != null ? Q.level : 1, l1 = r.d > (lv >= 1 ? 25 : 8), sh = r.d < (Q.peopleShadowM || 0), night = !!(G.env && G.env.sunEl < -2 && !G.env.indoor);
  S.nvg = -1; S.cap = 0; S.rkt = 0; S.magOut = 0;
  if (g & 15) { bw(s, 4, BM); const md = MOD[GEAR[g & 1 ? 'hc' : g & 2 ? 'steel' : 'cap']]; if (g & 1) S.nvg = FPO.nvg >= 0 ? FPO.nvg : night ? 0 : -1; S.cap = g & 4 ? 1 : g & 8 ? 2 : 0; k = parts(h, k, md, BM, false, l1, r.d < 6, sh); }
  if (g & 16) { bw(s, 2, BM); k = parts(h, k, MOD[GEAR.plate], BM, false, l1, r.d < 6, sh); }
  nGear++; return k;
 };

 const maskFn = (P, r, k) => { const g = gearOf(r, k); GQ[r.ms] = g ? g + (fc + 1) * 32 : 0; if (!g) return k; if (g & 1) k &= ~128; if (g & 2) k &= ~256; if (g & 12) k &= ~512; if (g & 16) k &= ~1; return k; }; // loft headgear / plate bits off where the glb draws (knee pads have their own bit 32768 and stay on)
 const gunId = r => { if (r.wb < 0 || !r.P) return null; const id = r.kind === 'prop' ? r.P.id : r.P.gun; return id ? AL[id] || id : null; };
 const gunFn = (P, r) => !(r.fp && !FPO.glb) && !!modelOf(gunId(r)); // true → mod_people hides its loft weapon mesh for this record

 G.gear3 = {
  attach(P, bone, obj) { // keep obj (Object3D) on a person's bone every frame (bone 0–16, 17 = weapon frame; P = person · prop · G.people.fp) → handle {detach()} · attach(P, null) detaches every obj of P · init / segment start only
   if (bone == null || !obj) { for (let i = AT.length - 1; i >= 0; i--) if (AT[i].P === P && (!obj || AT[i].o === obj)) { AT[i].o.visible = false; AT.splice(i, 1); } return null; }
   const a = { P, b: bone | 0, o: obj, detach() { const i = AT.indexOf(a); if (i >= 0) AT.splice(i, 1); obj.visible = false; } };
   obj.matrixAutoUpdate = false; obj.matrixWorldAutoUpdate = false; obj.updateMatrix(); if (!obj.parent && grp) grp.add(obj); obj.visible = false; AT.push(a); return a;
  },
  setFp(o) { if (o) { if (o.glb != null) FPO.glb = o.glb ? 1 : 0; if (o.fill != null) { FPO.fill = +o.fill; if (UF) UF.value = FPO.fill; } if (o.nvg != null) FPO.nvg = +o.nvg; } return { ...FPO }; }, // viewmodel options: glb (Blender gun in first person, default 1) · fill (ambient ×, default 1.6) · nvg (hc helmets: −1 auto = stowed at night, hidden by day · 0 stowed · 1 flipped down)
  models: MOD, assetOf, modelOf, gunFn, maskFn, dx: DX, // dx[nodeName] = (S, out Matrix4) → out: per-node animation hook (P11b · node pivot frame · called inside prepare, no allocation)
  get loading() { return ld; }, get fpBase() { return FPB; }, // fpBase = the weapon frame the viewmodel glb was drawn on last (test hook: ADS check vs G.people.rend.bone(fp, 17))
  stats: () => ({ guns: Object.keys(MOD).filter(n => MOD[n].ok && MOD[n].gun), gear: Object.keys(MOD).filter(n => MOD[n].ok && !MOD[n].gun), K, drawn: nDraw, gear3: nGear, attach: AT.length }),
 };

 G.register('gear3', {
  init() {
   rend = G.people && G.people.rend || null; if (!T3 || !rend || !G.scene) return; // renderer-free run: nothing to do (mod_people keeps its CPU half)
   TM = new T3.Matrix4(); DM = new T3.Matrix4(); BM = new T3.Matrix4(); AM = new T3.Matrix4(); V = new T3.Vector3(); FPB = new T3.Matrix4();
   grp = new T3.Group(); grp.name = 'gear3'; grp.matrixAutoUpdate = false; G.scene.add(grp); UF = T3.TSL.uniform(FPO.fill);
   { const { uv, vec3, exp, abs, length, max, uniform } = T3.TSL, gu = uniform(0).onObjectUpdate(({ object }) => object.userData.g || 0), p = uv().sub(.5).mul(2), ax = abs(p.x), ay = abs(p.y); // glint: 4-point star + soft core
    const st = exp(ax.mul(-16)).mul(exp(ay.mul(-2.2))).add(exp(ay.mul(-16)).mul(exp(ax.mul(-2.2)))).add(exp(length(p).mul(-7)).mul(.8));
    GLM = new T3.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending }); GLM.colorNode = vec3(1, .93, .8).mul(6); GLM.opacityNode = max(st.sub(.02), 0).mul(gu); GLM.name = 'gear3:glint'; G.warm && G.warm(GLM); }
   rend.gunFn = gunFn; rend.maskFn = maskFn; load();
  },
  onQuality() { if (UF) UF.value = FPO.fill; },
  prepare() {
   if (!rend || !grp) return; fc++; nDraw = nGear = 0;
   try {
    const RS = rend.slots;
    for (let s = 0; s < 128; s++) { const r = RS[s]; if (!r || !r.vis || r.ms < 0 || !r.P) continue; const h = H[r.ms]; if (!h) continue; h.f = fc; let k = 0;
     const id = gunId(r), md = !(r.fp && !FPO.glb) && modelOf(id); if (md) k = drawGun(h, k, r, s, md, id); else if (h.gl) h.gl.visible = false;
     const q = GQ[r.ms]; if (q && q >> 5 === fc && r.kind !== 'prop') k = drawGear(h, k, r, s, q & 31);
     for (let i = k; i < h.n; i++) h.m[i].visible = false; h.n = k; }
    for (let s = 0; s < H.length; s++) { const h = H[s]; if (h && h.f !== fc && (h.n || h.gl && h.gl.visible)) { for (let i = 0; i < h.n; i++) h.m[i].visible = false; h.n = 0; if (h.gl) h.gl.visible = false; } }
    for (const a of AT) { let r = null; for (let s = 0; s < 128 && !r; s++) { const x = RS[s]; if (x && x.vis && x.P && (x.P === a.P || a.P === G.people.fp && x.fp)) r = x; } a.o.visible = !!r; if (!r) continue; bw(r.slot, a.b, AM); a.o.matrixWorld.multiplyMatrices(AM, a.o.matrix); for (const c of a.o.children) c.updateMatrixWorld(true); }
   } catch (e) { G.err('gear3: ' + (e.stack || e)); }
  },
 }, 'story');
}
