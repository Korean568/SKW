'use strict';
{ // GEAR3 (engine 3 · P11): Blender guns on bone 17 / props Q.M / the first-person rig · gear (helmets · NVG · plate · caps) rigid on bones · floor glint · G.gear3
 const T3 = typeof THREE3 !== 'undefined' ? THREE3 : null;
 const DEF = { k2: 'common/k2', k5: 'common/k5', akm: 'common/akm', syr: 'common/syr', radio: 'common/radio', k7: 'common/k7', k14: 'common/k14', k2c1: 'common/k2c1', rpg7: 'common/rpg7', rpg7r: 'common/rpg7r', k2a: 'common/k2a', k2c: 'common/k2c', m16: 'common/m16', aug: 'common/aug', bds: 'common/bds', m134: 'common/m134h' }; // W1: + K2A K2C M16 AUG 백두산 M134 (hand-held) — SKW-only glbs (sidecar games skw) // asset per gun id when G.gunModels[id].glb is absent (syr: mod_tkwbase · radio: not a gunModels id)
 const GEAR = { hc: 'common/gear_helmet_hc', steel: 'common/gear_helmet_steel', plate: 'common/gear_plate', cap: 'common/gear_cap' }; // A3 gear (origin = bind joint J[i]: head 4 · chest 2)
 const AL = { ak: 'akm', rifle: 'k2c1', pistol: 'k5' }, BOLT = { k2: .09, k2c1: .09, akm: .11, k7: .06, k2a: .09, k2c: .09, m16: .09, aug: .08 }, FOLD = { k7: 1 }, SGN = { k7: 1 }; // NPC aliases (mod_people gid) · bolt travel m · props with a folded stock by default (loft: K7 only) · stock fold sign (k2 family −π, K7 +π: same end pose)
 const ANIM = new Set(['bolt', 'mag', 'stock', 'slide', 'trigger', 'hammer', 'bipod', 'bipod_l', 'bipod_r', 'barrels', 'plunger', 'liquid', 'nvg', 'charging_handle', 'bolt_catch', 'fwd_assist', 'mag_release', 'selector', 'dust_cover', 'slide_stop', 'safety', 'feed_cover', 'belt_box']), TAG = new Set(['nvg', 'peaked', 'soft', 'rocket', 'fins']), SMALL = /^(trigger|selector|hammer|knob|ptt|bolt_catch|mag_release|safety|slide_stop)/; // animated nodes (QUALITY §7 controls: a pivot step each, identity until G.gear3.dx / P11b drives them — a missing node is simply absent) · visibility tags · parts skipped beyond 6 m (and never cast shadows)
 const CT = { // P11b · QUALITY §7 controls per model (P04b / A3 notes; real-gun findings: K2/K2C1 bolt catch + hinged dust cover, no forward assist · AKM / K7 no hold-open → an empty reload ends with a charging-handle pull · K5 slide stop) — bc bolt_catch [axis 0 = X · 2 = Z, locked, pressed] · dc dust_cover open angle about +Z · mr mag_release [0 = slide X · 1 = rock about X, pressed] · sel selector table · saf safety [0 = slide X · 1 = rock about X, fire, safe] · ss slide_stop up · ham hammer cocked · hold last-round hold-open · chg charge on an empty reload · rock mag rocks out (AK front lug)
  k2: { bc: [2, -.12, .1], dc: 2.2, mr: [0, .003], sel: 'ar', hold: 1 }, k2c1: { bc: [0, -.12, .1], dc: 1.9, mr: [0, .003], sel: 'ar', hold: 1 },
  k7: { mr: [0, .003], sel: 'ar', chg: 1 }, akm: { mr: [1, -.25], sel: 'ak', chg: 1, rock: 1 },
  k5: { mr: [0, -.0025], saf: [1, .45, 0], ss: -.1, ham: -.9, hold: 1 }, bds: { mr: [0, -.0025], saf: [1, .45, 0], ss: -.1, ham: -.9, hold: 1 }, // W1: 백두산 = CZ 75 pattern on the K5 parts (left frame safety, slide stop, exposed hammer)
  k2a: { bc: [2, -.12, .1], dc: 2.2, mr: [0, .003], sel: 'ar', hold: 1 }, k2c: { bc: [2, -.12, .1], dc: 2.2, mr: [0, .003], sel: 'ar', hold: 1 }, m16: { bc: [2, -.12, .1], dc: 2.2, mr: [0, .003], sel: 'ar', hold: 1 }, aug: { chg: 1, saf: [0, 0, .006] }, // W1: K2 parts (bolt catch about +Z) · M16A2 + forward assist (S.fa) · AUG A1: no hold-open (cocking-handle pull), cross-bolt safety
 k14: { mr: [1, -.2], saf: [1, .3, 0] }, rpg7: { saf: [0, .0025, -.0025], ham: -.6 },
 }, NOC = {}, SEL = { ar: { safe: 0, semi: .44, single: .44, burst: .87, auto: 1.31, spin: 1.31 }, ak: { safe: 0, auto: .3, spin: .3, semi: .55, single: .55 } }; // selector stops about +X (k2 0 안 · .44 단 · .87 점 · 1.31 연 — K2C1 / K7 marks 25° apart, same stops · AKM 0 safe · .3 련 · .55 단)
 const CAS = { k2: [0, 4.5, 140], k2c1: [0, 4.5, 140], k2a: [0, 4.5, 140], k2c: [0, 4.5, 140], m16: [0, 4.5, 140], aug: [0, 4.5, 140], bds: [2, 3.5, 160], akm: [1, 6.5, 110], k5: [2, 3.5, 160], k7: [2, 3.8, 150], k14: [3, 2.2, 45] }, CN = ['case_556', 'case_762x39', 'case_9mm', 'case_762x51', 'link_m134'], BRASS = [1, 0, 1, 1, 0], NC = 64; // casing per gun [type, v m/s, spin rad/s] (pt_ej extras override) · casings.glb nodes · pool size (live cap by tier ≤ NC)
 const KEYS = 'name color map roughness metalness roughnessMap metalnessMap normalMap normalMapType normalScale aoMap aoMapIntensity emissive emissiveMap emissiveIntensity alphaMap alphaTest transparent opacity side envMapIntensity vertexColors depthWrite depthTest'.split(' ');
 const PHYS = 'clearcoat clearcoatMap clearcoatRoughness clearcoatRoughnessMap clearcoatNormalMap clearcoatNormalScale ior specularIntensity specularIntensityMap specularColor specularColorMap sheen sheenColor sheenColorMap sheenRoughness sheenRoughnessMap'.split(' ');
 const DX = {}, MOD = {}, CV = [new Map(), new Map()], H = [], GQ = [], AT = [], FPO = { glb: 1, fill: 1.6, nvg: -1 }, S = {}, gxW = new WeakMap(); // MOD asset → model · CV material caches (third person / viewmodel) · H holders per people mesh set (ms) · GQ gear choice per ms · AT attach list · FPO setFp options · S per-frame part state · gxW loft geometry → [x0, x1]
 let HM = null, BI = null, MGM = null, TG = null, RX = null; // G4 handMag temporaries
 let rend = null, fc = 0, K = 0, grp = null, UF = null, GLM = null, ld = null, nDraw = 0, nGear = 0, TM = null, DM = null, BM = null, AM = null, V = null, FPB = null;
 const nm = o => o.userData && o.userData.name || o.name;
 const assetOf = id => { const g = G.gunModels && G.gunModels[id]; return g && g.glb || DEF[id] || null; }; // G.gunModels[id].glb (mod_guns) or the default
 const modelOf = id => { if (!id) return null; id = AL[id] || id; const n = assetOf(id), m = n && MOD[n]; return m && m.ok ? m : null; };

 const conv = (s, fp) => { // glTF material → Standard / Physical node material (cached per source · fp = viewmodel: depth squeeze vertexNode, DoubleSide, ambient fill × FPO.fill) · transmission → plain alpha (no transmission pass at any tier: no per-tier variants)
  const C = CV[fp ? 1 : 0]; let m = C.get(s); if (m) return m;
  const tr = s.transmission > 0, ph = s.isMeshPhysicalMaterial && (s.clearcoat > 0 || s.sheen > 0 || tr), liq = tr && /amber|liquid/i.test(s.name || '');
  m = ph ? new T3.MeshPhysicalNodeMaterial() : new T3.MeshStandardNodeMaterial();
  for (const k of ph ? KEYS.concat(PHYS) : KEYS) { const v = s[k]; if (v === undefined || m[k] === undefined) continue; if (v && (v.isColor || v.isVector2) && m[k] && m[k].copy) m[k].copy(v); else m[k] = v; }
  if (!tr && /lens/i.test(s.name || '')) { const { normalView, positionViewDirection, dot, abs, pow, float, clamp, vec3, screenUV, screenSize, smoothstep, length, max } = T3.TSL, fr = pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 2.5), px = length(screenUV.sub(.5).mul(screenSize)), rd = fp ? smoothstep(screenSize.y.mul(.0042), screenSize.y.mul(.0024), px) : float(0); m.metalness = 0; m.roughness = .05; m.color.setRGB(.05, .07, .06); m.transparent = true; m.depthWrite = false; m.opacityNode = max(clamp(float(.1).add(fr.mul(.7)), 0, .85), rd); m.emissiveNode = vec3(1, .06, .04).mul(rd).mul(6); } // G12: 조준경 렌즈 (k2.py lens 가 불투명 갈색 판이었음 — 주인: 조준하면 앞이 안 보임) → 맑은 유리 + 화면 가운데 빨간 점 (무한 거리 도트: 렌즈 안에서 화면 중심에만 보임)
  if (tr) { const { normalView, positionViewDirection, dot, abs, pow, float, clamp, materialColor } = T3.TSL, f = pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 2.5); m.metalness = 0; m.ior = 1.5; m.specularIntensity = 1; m.clearcoat = 1; m.clearcoatRoughness = .03; m.roughness = Math.min(m.roughness, liq ? .12 : .04); if (liq) { m.emissiveNode = materialColor.rgb.mul(f.oneMinus().mul(.22).add(.04)); } else { m.transparent = true; m.depthWrite = false; m.opacityNode = clamp(float(.08 + (1 - s.transmission) * .6).add(f.mul(.8)), 0, .93); } } // fake glass, no transmission pass: glass = clear in the middle, reflective and denser at grazing angles (Fresnel), clearcoat highlight · amber liquid = opaque (drawn before the glass, no sort fight), warm light glowing through
  if (fp) { const { materialAO, float, materialMetalness, materialColor } = T3.TSL; m.metalnessNode = materialMetalness.mul(.5); m.colorNode = materialColor.mul(1.2); { const { normalView, max, dot, vec3, materialEmissive } = T3.TSL, cf = materialColor.mul(1.2).mul(dot(normalView, vec3(0, .35, .94)).mul(.5).add(.5)).mul(G.people.fpCam); m.emissiveNode = (m.emissiveNode || materialEmissive).add(cf); } /* G10: 반쪽 램버트 (등진 면도 절반) · 세기 4 — K2 윗면 · G9: 카메라 쪽 보조광 — 장전 때 총을 굴려도 눈에 보이는 면은 밝게 (실내일수록 강함, mod_people fpCam) */ /* G8: 1인칭 총 — 짙은 바탕색 × 금속 1 = 검은 거울 (반사 F0 가 바탕색) → 금속 절반 · 바탕 1.6 배: 파커라이징 강철처럼 회색 결이 보임 */ m.vertexNode = G.people.fpNode; m.side = T3.DoubleSide; m.aoNode = (s.aoMap ? materialAO : float(1)).mul(UF); m.envNode = G.people.fpEnv || null; } // G8: viewmodel env (indoor-compensated sky PMREM — metal reflections too)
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
  return { name, ok: 1, parts0: p0, parts1: p1.length ? p1 : p0, emp, ej: ejOf(g, 'pt_ej'), bx: null, src: g, gun: 0, rk: 0, rig: rigOf(sc) };
 };
 const rigOf = sc => { // G4: control / mag / slide pivots in the gun frame (first-person reload choreography: mod_people fpose puts the support hand on them) → {n {name: [x, y, z]}, mag [x0 y0 z0 x1 y1 z1] box, slide box, magM / magMi (mag pivot frame ↔ gun frame), rkM / rkMi (rpg7 rocket empty, combine)}
  const r = { n: {}, mag: null, slide: null, magM: null, magMi: null, rkM: null, rkMi: null }, I = new T3.Matrix4().copy(sc.matrixWorld).invert(), M = new T3.Matrix4(), b = new T3.Box3(), q = new T3.Box3();
  sc.traverse(o => { const k = nm(o); if (r.n[k] || !(ANIM.has(k) || k === 'rocket')) return; M.multiplyMatrices(I, o.matrixWorld); const e = M.elements; r.n[k] = [e[12], e[13], e[14]];
   if (k === 'mag' || k === 'slide') { b.makeEmpty(); o.traverse(m => { if (m.isMesh) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(q.copy(m.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(I, m.matrixWorld))); } }); if (!b.isEmpty()) r[k] = [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z];
    if (k === 'mag') { M.multiplyMatrices(I, o.matrixWorld); r.magM = M.clone(); r.magMi = M.clone().invert(); } } });
  return r;
 };
 const ejOf = (g, k, dp, dd, dv, ds) => { // ejection socket (P11b): position + ROTATION (local +Z = ejection direction, A3 / P04b) + glTF extras {case, v, spin, rate} → {p, q (Quaternion), c (casing type or −1), v, spin, rate} | null
  const e = g && g.empties && g.empties[k]; if (!e && !dp) return null;
  const n = g && g.nodes && g.nodes.get && g.nodes.get(k), x = n && n.userData || {}, q = new T3.Quaternion();
  if (e && e.q) q.fromArray(e.q); else if (dd) q.setFromUnitVectors(new T3.Vector3(0, 0, 1), new T3.Vector3().fromArray(dd).normalize());
  const d = new T3.Vector3(0, 0, 1).applyQuaternion(q);
  return { p: e ? e.p.slice() : dp, q, d: [d.x, d.y, d.z], c: CN.indexOf(x.case), v: +x.v || dv || 0, spin: +x.spin || ds || 0, rate: +x.rate || 0 };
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
  a.rig.rkM = em.clone(); a.rig.rkMi = em.clone().invert(); // G4: the rocket rides the support hand during the reload (step 'rocket' → delta)
  for (const p of b.parts0) if (p.tag !== 'fins') { const q = { ...p, tag: 'rocket', steps: [{ m: em, a: 'rocket' }, ...p.steps] }; a.parts0.push(q); if (a.parts1 !== a.parts0) a.parts1.push(q); }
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
 const ready = (n, g, gun) => { if (n === CASA) return casReady(g); if (!g || !g.scene || MOD[n] && MOD[n].ok) return; const md = build(n, g); md.gun = gun ? 1 : 0; MOD[n] = md; for (const p of md.parts0.concat(md.parts1)) { p.mat = conv(p.src, 0); p.mf = gun ? conv(p.src, 1) : null; } combine(); grow(); warm(md); };
 const load = () => { // every gun / gear asset this build embeds (TKW: P04 guns + syr + radio + A3 gear; SKW also the A3 guns) — in G.pending, so the boot warm-up sees them
  if (!G.assets) return null; const gun = new Set(), all = [];
  for (const id of new Set([...Object.keys(DEF), ...Object.keys(G.gunModels || {})])) { const n = assetOf(id); if (n && !gun.has(n) && G.assets.has(n)) { gun.add(n); all.push(n); } }
  for (const k in GEAR) if (G.assets.has(GEAR[k])) all.push(GEAR[k]);
  if (G.assets.has(CASA)) all.push(CASA); // P11b casings (games tkw skw)
  if (!all.length) return null;
  const p = G.assets.load(all).then(r => { r.forEach((g, i) => ready(all[i], g, gun.has(all[i]))); combine(); });
  return ld = G.track ? G.track(p) : p;
 };

 const delta = (a, out) => { // Δ for an animated node in its own frame (origin = pivot) · G.gear3.dx[name](S, out) overrides (S = part state of the gun being drawn: S.id · S.fp · S.r slot record · S.bolt S.slide S.mag S.bc S.dc S.mr S.sel S.saf S.ss S.ham S.fa …)
  const f = DX[a]; if (f) return f(S, out) || out.identity();
  const c = CT[S.id] || NOC;
  switch (a) {
   case 'bolt': return S.lift ? out.makeRotationZ(-1.05 * S.lift).setPosition(0, 0, -S.bolt) : out.makeTranslation(0, 0, -S.bolt);
   case 'slide': return out.makeTranslation(0, 0, -S.slide);
   case 'mag': if (S.hd) return out.copy(MGM); return S.rock ? out.makeRotationX(-.35 * S.rock).setPosition(0, -S.mag, .02 * S.rock) : out.makeTranslation(0, -S.mag, 0);
   case 'stock': return out.makeRotationY(S.sg * S.fold * Math.PI);
   case 'trigger': return out.makeRotationX(.3 * S.trig);
   case 'hammer': return out.makeRotationX(S.ham);
   case 'bipod': return out.makeRotationX(1.4 * S.bip);
   case 'bipod_l': return out.makeRotationZ(.3 * S.bip);
   case 'bipod_r': return out.makeRotationZ(-.3 * S.bip);
   case 'barrels': return out.makeRotationZ(S.spin);
   case 'plunger': return out.makeTranslation(0, 0, S.plg);
   case 'liquid': return out.makeScale(1, 1, Math.max(.001, S.liq));
   case 'nvg': return out.makeRotationX(2.3 * Math.max(0, S.nvg));
   case 'bolt_catch': return c.bc && !c.bc[0] ? out.makeRotationX(S.bc) : out.makeRotationZ(S.bc); // 노리쇠 멈치: rocks on its pin (k2 about +Z · k2c1 about X)
   case 'dust_cover': return out.makeRotationZ(S.dc);
   case 'mag_release': return c.mr && c.mr[0] ? out.makeRotationX(c.mr[1] * S.mr) : out.makeTranslation((c.mr ? c.mr[1] : .003) * S.mr, 0, 0);
   case 'selector': return out.makeRotationX(S.sel);
   case 'safety': return c.saf && !c.saf[0] ? out.makeTranslation(S.saf, 0, 0) : out.makeRotationX(S.saf);
   case 'slide_stop': return out.makeRotationX(S.ss);
   case 'rocket': return S.hd ? out.copy(MGM) : out.identity(); // G4: PG-7 in the support hand (first-person RPG reload)
   case 'feed_cover': return out.makeRotationZ(-1.7 * S.fcv); // W1: M134 feeder cover (outer hinge, lifts up / out) during the G4 reload
   case 'fwd_assist': return out.makeTranslation(0, 0, .006 * S.fa); // 노리쇠 전진기: plunger tap along its axis (W1: the M16A2 has one · K2 / K2C1 / AKM have none in the real world)
  }
  return out.identity(); // charging_handle: nested under bolt on k2 / k2c1 / akm (rides with the carrier: identity)
 };
 const vis = p => p.tag === 'nvg' ? S.nvg >= 0 : p.tag === 'rocket' ? (S.rkv >= 0 ? S.rkv : S.rkt) : p.tag === 'peaked' ? S.cap === 1 : p.tag === 'soft' ? S.cap === 2 : true;
 const put = (h, k, p, base, fp, sh) => { // one part → holder mesh k (matrix = base · steps) → k + 1
  const o = h.m[k]; if (!o) return k; TM.copy(base);
  const st = p.steps; for (let i = 0; i < st.length; i++) { const s = st[i]; TM.multiply(s.m); if (s.a) TM.multiply(delta(s.a, DM)); } // indexed loops in the per-frame path (no iterator objects)
  o.geometry = p.geo; o.material = fp ? p.mf || p.mat : p.mat; o.matrixWorld.copy(TM); o.castShadow = sh && !p.small && !fp; o.visible = true; return k + 1;
 };
 const parts = (h, k, md, base, fp, lod1, near, sh) => { const L = lod1 ? md.parts1 : md.parts0; for (let i = 0; i < L.length; i++) { const p = L[i]; if (!vis(p) || p.small && !near && !fp || p.isMag && S.magOut) continue; k = put(h, k, p, base, fp, sh); } return k; };
 const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
 const clv = (v, m) => v > m ? m : v < -m ? -m : v;
 const KS = { b: .5, lk: .5, prs: .5, ts: .5 }; // control scratch (double fields)
 const cyc = (ts, T) => { const x = ts / T; return x <= 0 || x >= 1 ? 0 : x < .35 ? sst(0, .35, x) : 1 - sst(.35, 1, x); }; // bolt / slide travel fraction t s after a shot (cycle T s: back in 35 %, home in the rest)
 const dust = t => t < 0 ? 0 : Math.min(1, Math.sqrt(t / .035)) + .07 * Math.sin(t * 70) * Math.exp(-t * 18); // dust cover pops open (spring, small rebound)
 const gunState = (r, id) => { // moving parts from the person / prop / fp fields (same sources as mod_people gpar + mod_arms outView) + P11b controls (fp: FC from fpTick · people: _g3t / _g3d set by the muzzle-burst match · props: empty → held open)
  const F = G.people.fp, fp = r.fp, Q = fp ? F : r.P, pr = r.kind === 'prop', c = CT[id] || NOC, sl = SEL[c.sel];
  S.id = id; S.fp = !!fp; S.r = r; S.lift = 0; S.bolt = 0; S.slide = 0; S.mag = 0; S.magOut = 0; S.trig = 0; S.bip = +(Q.bip || 0); S.spin = +(Q.spin || 0); S.nvg = -1; S.cap = 0;
  S.bc = 0; S.dc = 0; S.mr = 0; S.sel = 0; S.saf = 0; S.ss = 0; S.ham = 0; S.fa = 0; S.fcv = 0; S.rock = 0; S.hd = 0; S.rkv = -1;
  S.fold = Q.fold != null ? +Q.fold : pr && FOLD[id] ? 1 : 0; S.sg = SGN[id] || -1; S.rkt = !(Q.loaded === 0 || Q.loaded === false);
  S.plg = S.rkt ? 0 : .09; S.liq = S.rkt ? 1 : .02;
  if (id === 'k14') { const c = +(Q.cyc || 0); S.lift = sst(0, .22, c) * (1 - sst(.78, 1, c)); S.bolt = .08 * sst(.22, .4, c) * (1 - sst(.6, .78, c)); } // mod_people gx 36 (bolt-action cycle)
  KS.b = 0; KS.lk = 0; KS.prs = 0; KS.ts = 9;
  if (fp) fpCtl(c, id, sl); else if (!pr) npcCtl(c, r.P, sl); else if (Q.loaded === 0 && c.hold) KS.lk = 1; // empty gun on the floor: locked open
  ctlOut(c, id, pr, fp);
 };
 const fpCtl = (c, id, sl) => { // first person (FC from fpTick) → KS + S (split from gunState so the small curves inline: no boxed doubles)
  const F = G.people.fp, t = G.time, rl = FC.rl, emp = FC.emp, ts = KS.ts = t - FC.t0; let b = cyc(ts, FC.cy), lk = 0, prs = 0; S.trig = Math.max(F.fire ? 1 : 0, 1 - sst(.05, .1, ts));
  if (rl > 0) { // reload (mod_arms st.rl): release pressed · mag drops away · new mag rises and seats · empty: bolt catch slap / slide release / charging pull · forward-assist tap
   S.mr = sst(.04, .08, rl) * (1 - sst(.14, .18, rl)); if (c.rock) S.rock = sst(.06, .14, rl) * (1 - sst(.5, .68, rl));
   S.mag = rl < .45 ? .35 * sst(.08, .3, rl) : .22 * (1 - sst(.45, .68, rl)); S.magOut = rl > .26 && rl < .45 ? 1 : 0;
   if (emp) { if (c.hold) { prs = sst(.78, .82, rl) * (1 - sst(.86, .9, rl)); lk = 1 - sst(.84, .87, rl); } else if (c.chg) b = Math.max(b, sst(.76, .84, rl) * (1 - sst(.88, .91, rl))); S.fa = sst(.9, .93, rl) * (1 - sst(.95, .98, rl)); }
  } else if (emp && c.hold) lk = 1; // last round fired: bolt / slide held open on the bolt catch / slide stop
  if (FC.snap) { FC.sel = sl ? sl[FC.md] != null ? sl[FC.md] : sl.semi : 0; FC.snap = 0; } else if (sl) { const g = sl[FC.md] != null ? sl[FC.md] : sl.semi; FC.sel += (g - FC.sel) * Math.min(1, (G.dt || 0) * 22); }
  S.sel = FC.sel; S.dc = FC.dt0 >= 0 && c.dc ? c.dc * dust(t - FC.dt0) : 0;
  if (id === 'rpg7' && rl > 0) S.ham = c.ham * sst(.88, .95, rl);
  if (id === 'm134' && rl > 0) S.fcv = sst(.08, .16, rl) * (1 - sst(.735, .77, rl)); // W1: hand lifts the feed cover · belt laid in · cover slammed at .77 (G4 timing)
  const R = G.people && G.people.rl; // G4: the reload choreography (mod_people fpose) carries the mag / rocket in the support hand → handMag (drawGun) · magOut = hidden (off screen) · mag = how far it is from home (drawGun)
  if (R && R.w > 0 && R.id === id) { S.hd = 1; S.rock = 0; S.magOut = R.hide; if (id === 'rpg7') S.rkv = R.hide ? 0 : 1; if (R.cyc >= 0 && id === 'k14') { const c2 = R.cyc; S.lift = sst(0, .22, c2) * (1 - sst(.78, 1, c2)); S.bolt = .08 * sst(.22, .4, c2) * (1 - sst(.6, .78, c2)); } }
  KS.b = b; KS.lk = lk; KS.prs = prs;
 };
 const npcCtl = (c, P, sl) => { // NPC / online player: shot time from the muzzle burst
  const t = G.time, ts = KS.ts = P._g3t != null ? t - P._g3t : 9; KS.b = cyc(ts, .075); S.trig = 1 - sst(.06, .12, ts);
  S.sel = sl ? sl.auto : 0; S.dc = P._g3d != null && c.dc ? c.dc * dust(t - P._g3d) : 0;
 };
 const ctlOut = (c, id, pr, fp) => { const b = KS.b, lk = KS.lk, prs = KS.prs, ts = KS.ts, tr = BOLT[id] || .08;
  if (id !== 'k14') { S.bolt = tr * Math.max(b, lk); S.slide = .045 * Math.max(b, lk); }
  if (c.bc) S.bc = c.bc[1] * lk * (1 - prs) + c.bc[2] * prs;
  if (c.ss) S.ss = c.ss * lk;
  if (c.saf) S.saf = pr ? c.saf[2] : id === 'rpg7' && !S.rkt ? c.saf[2] : c.saf[1];
  if (c.ham) { if (id === 'rpg7') S.ham = S.ham || (S.rkt ? c.ham : 0); else S.ham = (ts < .012 ? 0 : c.ham) - .15 * Math.max(b, lk); } // K5 SA: falls on the shot, the slide recocks it · RPG-7: cocked while loaded
  if (fp) { FC.o.bolt = S.bolt; FC.o.slide = S.slide; FC.o.bc = S.bc; FC.o.dc = S.dc; FC.o.mr = S.mr; FC.o.sel = S.sel; FC.o.saf = S.saf; FC.o.ss = S.ss; FC.o.ham = S.ham; FC.o.fa = S.fa; FC.o.mag = S.mag; FC.o.magOut = S.magOut; FC.o.trig = S.trig; FC.o.lk = lk; FC.o.prs = prs; FC.o.id = id; }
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
 const handMag = (md, id, s) => { // G4: mag (rocket) pose from the support hand: fist centre (bone 7 − .075 Y) in the gun frame · carry c blends rest → hand · rot about gun X / rz about Z at the grip point · drop (free fall / unlatch) along −Y · Δ = pivot⁻¹ · T · pivot (no allocation)
  const R = G.people.rl, rg = md.rig, rk = id === 'rpg7', M0 = rk ? rg.rkM : rg.magM, Mi = rk ? rg.rkMi : rg.magMi, g = R.g;
  if (!M0) { S.hd = 0; return; }
  bw(s, 7, HM); const e = HM.elements; V.set(e[12] - .075 * e[4], e[13] - .075 * e[5], e[14] - .075 * e[6]).applyMatrix4(BI.copy(BM).invert()); R.fist[0] = V.x; R.fist[1] = V.y; R.fist[2] = V.z;
  const c = R.c, dx = c * (V.x + R.o[0] - g[0]), dy = c * (V.y + R.o[1] - g[1]) - (1 - c) * R.drop, dz = c * (V.z + R.o[2] - g[2]) + (1 - c) * R.dz;
  TG.makeTranslation(-g[0], -g[1], -g[2]).premultiply(RX.makeRotationX(R.rot)).premultiply(RX.makeRotationZ(R.rz)).premultiply(RX.makeTranslation(g[0] + dx, g[1] + dy, g[2] + dz));
  MGM.multiplyMatrices(TG, M0).premultiply(Mi); R.mag = Math.sqrt(dx * dx + dy * dy + dz * dz); R.at[0] = g[0] + dx; R.at[1] = g[1] + dy; R.at[2] = g[2] + dz; FC.o.mag = R.mag; FC.o.magOut = S.magOut;
 };
 const drawGun = (h, k, r, s, md, id) => {
  const fp = !!r.fp, Q = G.Q || {}, lv = Q.level != null ? Q.level : 1, pr = r.kind === 'prop', P = r.P;
  gunState(r, id); bw(s, 17, BM); if (pr) lift(r, id, md, BM); if (fp && FPB) FPB.copy(BM); if (fp && S.hd) handMag(md, id, s);
  const l1 = !fp && (r.lod === 1 || (pr && P.lod != null ? !!P.lod : r.d > (lv >= 1 ? 25 : 6))), sh = !fp && r.d < (Q.peopleShadowM || 0);
  k = parts(h, k, md, BM, fp, l1, r.d < 6, sh); if (h.gl) { if (pr) glint(h, r, s); else h.gl.visible = false; } nDraw++;
  if (fp) { const e = BM.elements, dt = G.dt || 0; if (FC.hp && dt > 0) { FC.vx = clv((e[12] - FC.px) / dt, 12); FC.vy = clv((e[13] - FC.py) / dt, 12); FC.vz = clv((e[14] - FC.pz) / dt, 12); } FC.px = e[12]; FC.py = e[13]; FC.pz = e[14]; FC.hp = 1; // viewmodel velocity (casings inherit it)
   if (FC.ej) { ejectGun(md, id, BM, FC.ej, FC.vx, FC.vy, FC.vz, NaN, 1); FC.ej = 0; } }
  else if (!pr && P) { if (nBQ) matchB(r, id, md, BM); if (P._g3e && G.time >= P._g3e) { P._g3e = 0; ejectGun(md, id, BM, 1, 0, 0, 0, P.p ? +P.p[1] : NaN, 0); } }
  return k;
 };
 const gearOf = (r, k) => { // → bits of the loft parts replaced by Blender gear (tier ≥ 3, near people, not the viewmodel) · 1 hc · 2 steel · 4 peaked cap · 8 soft cap · 16 plate
  const Q = G.Q || {}; if (r.fp || r.lod === 1 || (Q.tier || 1) < 3 || r.ms < 0 || !(k & 8192)) return 0;
  let g = 0; const ok = n => MOD[GEAR[n]] && MOD[GEAR[n]].ok;
  if (k & 128 && ok('hc')) g = 1; else if (k & 256 && ok('steel')) g = 2; else if (k & 512 && ok('cap')) g = r.kind === 'nk' || r.kind === 'nko' || r.kind === 'nkf' || r.kind === 'suit' ? 4 : 8;
  if (k & 1 && ok('plate')) g |= 16; return g;
 };
 const drawGear = (h, k, r, s, g) => {
  const Q = G.Q || {}, lv = Q.level != null ? Q.level : 1, l1 = r.d > (lv >= 1 ? 25 : 8), sh = r.d < (Q.peopleShadowM || 0), night = !!(G.env && G.env.sunEl < -2 && !G.env.indoor);
  S.nvg = -1; S.cap = 0; S.rkt = 0; S.magOut = 0; S.hd = 0; S.rkv = -1;
  if (g & 15) { bw(s, 4, BM); const md = MOD[GEAR[g & 1 ? 'hc' : g & 2 ? 'steel' : 'cap']]; if (g & 1) S.nvg = FPO.nvg >= 0 ? FPO.nvg : night ? 0 : -1; S.cap = g & 4 ? 1 : g & 8 ? 2 : 0; k = parts(h, k, md, BM, false, l1, r.d < 6, sh); }
  if (g & 16) { bw(s, 2, BM); k = parts(h, k, MOD[GEAR.plate], BM, false, l1, r.d < 6, sh); }
  nGear++; return k;
 };

 // ── P11b: first-person control state (FC, from mod_arms: shots · reload · ammo · fire mode) + shell-casing ejection (QUALITY §8: CPU sim, InstancedMesh per casings.glb node, pool NC, no per-frame allocation, render only)
 const FC = { id: null, n: 0, t0: -9, cy: .08, rl: 0, emp: 0, md: 'auto', sel: 0, snap: 1, dt0: -1, ej: 0, kc: 0, hp: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, shots: 0, o: {} }, DO = {}; // DO: arms id → time its dust cover popped (stays open)
 const fpTick = () => { // once per prepare, before the guns are drawn
  const A = G.arms, t = G.time, id = A && A.W ? A.cur : null, w = id && A.W[id];
  FC.rl = 0; FC.emp = 0; if (!w) { if (FC.id) { FC.id = null; FC.dt0 = -1; FC.t0 = -9; } FC.ej = 0; return; }
  const sh = A.D ? A.D.shots | 0 : 0, st = A.st || NOC;
  if (id !== FC.id) { FC.id = id; FC.n = sh; FC.t0 = -9; FC.cy = Math.min(.1, (w.rate || .08) * .85); FC.snap = 1; FC.kc = +st.cyc || 0; FC.dt0 = DO[id] != null ? DO[id] : -1; FC.ej = 0; }
  const n = sh - FC.n; FC.n = sh;
  if (n > 0) { FC.t0 = t - (G.dt || 0) * .5; FC.shots += n; if (DO[id] == null) DO[id] = FC.dt0 = t; if (id !== 'k14') FC.ej += Math.min(3, n); }
  if (id === 'k14') { const c = +st.cyc || 0; if (FC.kc < .45 && c >= .45) FC.ej++; FC.kc = c; } // bolt action: the case comes out on the bolt pull
  FC.md = w.md && w.md[(A.inv && A.inv.mode && A.inv.mode[id]) | 0] || 'auto';
  if (st.rl > 0 && st.rlT > 0) FC.rl = Math.max(.001, 1 - st.rl / st.rlT);
  FC.emp = (A.mag | 0) === 0 ? 1 : 0;
 };

 const CP = new Float32Array(NC * 3), CVL = new Float32Array(NC * 3), CW = new Float32Array(NC * 3), CQ = new Float32Array(NC * 4), CAg = new Float32Array(NC), CL = new Float32Array(NC), CG = new Float32Array(NC), CTy = new Int8Array(NC).fill(-1), CB = new Uint8Array(NC), CR = new Uint8Array(NC), CM = [], CNT = new Int32Array(CN.length);
 const BQ = new Float32Array(16 * 7), BQP = new Array(16).fill(null), BQI = new Array(16).fill(null), BQd = new Float32Array(16); // muzzle bursts this frame (G.fx.burst hook): p · dir · size → matched person
 const DG = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, t: -9, vx: 0, vy: 0, vz: 0, acc: 0 })), SP = [0, 0, 0], SPO = { pos: SP, gain: .2, rate: 1 }; // M134 door-gun tracks · bounce sound options (reused)
 const CS = { fp: 0, spawned: 0, bounces: 0, sounds: 0, door: 0, bursts: 0, matched: 0 };
 let cCap = 64, cR = 30, nBQ = 0, EJM = null, EJL = null, EJD = null, C1 = null, C2 = null, C3 = null, C4 = null, CQa = null, CQb = null, CMx = null;
 const FPV = .7, CASA = 'common/casings', DOOR = { rate: 16, life: 1.6 }, CO = { npc: 1 }; // CO.npc 0 = no third-person casings (test / debug)
 const HS = new Int32Array([0x2f6b1d]), hsh = () => { let x = HS[0] = HS[0] + 0x6d2b79f5 | 0; x = Math.imul(x ^ x >>> 15, x | 1); x ^= x + Math.imul(x ^ x >>> 7, x | 61); return ((x ^ x >>> 14) >>> 0) / 4294967296; }; // mulberry32 (seeded, deterministic, no unseeded random) · seed in an Int32Array (no boxed context slot)
 const capOf = () => { const t = (G.Q && G.Q.tier) || 1; cCap = t <= 1 ? 16 : t <= 3 ? 32 : NC; cR = t <= 1 ? 12 : t <= 3 ? 20 : 30; for (let i = cCap; i < NC; i++) CTy[i] = -1; }; // live cap · third-person spawn radius (m) by tier
 const casReady = g => { // casings.glb → one InstancedMesh per case / link (geometry in the node frame: centre of mass, long axis +Z, mouth +Z)
  if (!g || !g.scene || CM.length || !grp) return; g.scene.updateMatrixWorld(true); const M = new T3.Matrix4();
  for (let t = 0; t < CN.length; t++) {
   const n = g.nodes && g.nodes.get(CN[t]); let ms = null; if (n) n.traverse(o => { if (!ms && o.isMesh) ms = o; }); if (!ms) continue;
   const geo = ms.geometry.clone(); geo.applyMatrix4(M.copy(n.matrixWorld).invert().multiply(ms.matrixWorld)); geo.computeBoundingSphere();
   const im = new T3.InstancedMesh(geo, conv(ms.material, 0), NC); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.visible = false; im.matrixAutoUpdate = false; im.matrixWorldAutoUpdate = false; im.name = 'gear3:case:' + CN[t]; im.instanceMatrix.setUsage(T3.DynamicDrawUsage); grp.add(im); CM[t] = im;
   if (G.warm) { const w = new T3.InstancedMesh(geo, im.material, 1); w.setMatrixAt(0, M.identity()); w.frustumCulled = false; w.name = 'gear3:warm:' + CN[t]; G.warm(w); }
  }
 };
 const gnd = (x, y, z, f) => { const A = G.arms && G.arms.A; if (A && A.ground) { try { const g = A.ground(x, z, y); if (Number.isFinite(g) && g <= y + .05 && g > y - 8) return g; } catch (e) { } } return f; }; // floor under a point (mod_arms adapter) else the fallback
 const spawn = (ty, M, e, v, sp, ivx, ivy, ivz, gy, life, fp) => { // one casing from socket e of a gun drawn with matrix M (gun → world)
  if (!CM[ty] || cCap <= 0 || !fp && !CO.npc) return 0; // fp 1 viewmodel · 0 person · 2 door gun
  C1.fromArray(e.p).applyMatrix4(M); const cp = G.cam && G.cam.pos;
  if (fp !== 1 && cp && (C1.x - cp[0]) ** 2 + (C1.y - cp[1]) ** 2 + (C1.z - cp[2]) ** 2 > cR * cR) return 0;
  let k = -1, oa = -1e9, old = 0; for (let i = 0; i < cCap; i++) { if (CTy[i] < 0) { k = i; break; } const r = CAg[i] - CL[i]; if (r > oa) { oa = r; old = i; } } if (k < 0) k = old; // free slot, else the one nearest its end
  M.decompose(C2, CQa, C4); C3.set(0, 0, 1).applyQuaternion(e.q).applyQuaternion(CQa); // ejection direction (socket +Z) in world
  const h1 = hsh(), s = v * (.85 + .3 * h1), o = k * 3; C3.x += (hsh() - .5) * .3; C3.y += (hsh() - .5) * .3; C3.z += (hsh() - .5) * .3; C3.normalize();
  CP[o] = C1.x; CP[o + 1] = C1.y; CP[o + 2] = C1.z; CVL[o] = C3.x * s + ivx; CVL[o + 1] = C3.y * s + ivy; CVL[o + 2] = C3.z * s + ivz;
  CQ[k * 4] = CQa.x; CQ[k * 4 + 1] = CQa.y; CQ[k * 4 + 2] = CQa.z; CQ[k * 4 + 3] = CQa.w; // case ∥ bore, mouth forward
  C2.set(0, 0, 1).applyQuaternion(CQa); C4.crossVectors(C3, C2); if (C4.lengthSq() < 1e-6) C4.set(1, 0, 0); C4.normalize().multiplyScalar(sp * (.75 + .5 * hsh())).addScaledVector(C2, (hsh() - .5) * 40); // end over end about dir × bore + a little twist
  CW[o] = C4.x; CW[o + 1] = C4.y; CW[o + 2] = C4.z;
  if (gy !== gy) gy = gnd(C1.x + CVL[o] * .35, C1.y, C1.z + CVL[o + 2] * .35, fp === 1 ? C1.y - 1.35 : -1e9); // fp: the floor where it will land (one lookup per casing)
  CAg[k] = 0; CL[k] = life; CG[k] = gy; CTy[k] = ty; CB[k] = 0; CR[k] = 0; CS.spawned++; if (fp === 1) CS.fp++; return 1;
 };
 const ejectGun = (md, id, M, n, ivx, ivy, ivz, gy, fp) => { const e = md.ej, d = CAS[id]; if (!e || !d && e.c < 0) return; for (let i = 0; i < n; i++) spawn(e.c >= 0 ? e.c : d[0], M, e, (e.v || d[1]) * (fp ? FPV : 1), e.spin || d[2], ivx, ivy, ivz, gy, 8, fp); }; // FPV: viewmodel ejection speed × (the viewmodel sits closer than a real gun: the case stays in view a few frames, like the real thing at arm's length)
 const csim = dt => { // ballistic flight · bounce (sound) · settle lying down · roll out · fade
  let nS = 0; const h = Math.min(dt, .05), cp = G.cam && G.cam.pos;
  for (let i = 0; i < NC; i++) {
   if (CTy[i] < 0) continue; CAg[i] += dt; if (CAg[i] >= CL[i]) { CTy[i] = -1; continue; } if (CR[i] === 2) continue;
   const o = i * 3, q = i * 4; let vx = CVL[o], vy = CVL[o + 1], vz = CVL[o + 2], wx = CW[o], wy = CW[o + 1], wz = CW[o + 2];
   if (!CR[i]) { vy -= 9.81 * h; const dr = 1 - .25 * h; vx *= dr; vy *= dr; vz *= dr; } else { const dr = Math.exp(-5 * h); vx *= dr; vz *= dr; wx *= dr; wy *= dr; wz *= dr; if (vx * vx + vz * vz < 4e-4) CR[i] = 2; }
   let px = CP[o] + vx * h, py = CP[o + 1] + vy * h, pz = CP[o + 2] + vz * h;
   const wl = Math.sqrt(wx * wx + wy * wy + wz * wz); if (wl > 1e-4) { const a = wl * h * .5, sn = Math.sin(a) / wl, c = Math.cos(a), ax = wx * sn, ay = wy * sn, az = wz * sn, qx = CQ[q], qy = CQ[q + 1], qz = CQ[q + 2], qw = CQ[q + 3]; // q ← Δq(ω h) · q
    CQ[q] = c * qx + ax * qw + ay * qz - az * qy; CQ[q + 1] = c * qy + ay * qw + az * qx - ax * qz; CQ[q + 2] = c * qz + az * qw + ax * qy - ay * qx; CQ[q + 3] = c * qw - ax * qx - ay * qy - az * qz; }
   const gy = CG[i] + .005;
   if (py < gy && CG[i] > -1e8) {
    py = gy; const imp = -vy;
    if (!CR[i] && imp > .8 && CB[i] < 4) { // bounce: lose most of the vertical speed, scrub some horizontal, new tumble
     vy = imp * (.26 + .14 * hsh()); vx *= .55; vz *= .55; wx = wx * .4 + (hsh() - .5) * 30; wy = wy * .4 + (hsh() - .5) * 30; wz = wz * .4 + (hsh() - .5) * 30; CB[i]++; CS.bounces++;
     if (CB[i] <= 2 && nS < 2 && cp && G.sfx && G.sfx.play && (px - cp[0]) ** 2 + (py - cp[1]) ** 2 + (pz - cp[2]) ** 2 < 196) { SP[0] = px; SP[1] = py; SP[2] = pz; SPO.gain = Math.min(.35, imp * .06) / CB[i]; SPO.rate = BRASS[CTy[i]] ? 1.35 + .35 * hsh() : .9 + .2 * hsh(); try { G.sfx.play('click', SPO); CS.sounds++; } catch (e) { } nS++; } // tinkle: brass bright, steel dull (mod_audio 'click' — no new sound)
    } else if (!CR[i]) { // settle on its side: long axis flat, rolling across it
     CR[i] = 1; vy = 0; C1.set(0, 0, 1).applyQuaternion(CQa.fromArray(CQ, q)); C1.y = 0; if (C1.lengthSq() < 1e-6) C1.set(1, 0, 0); C1.normalize();
     CQa.setFromUnitVectors(C2.set(0, 0, 1), C1).multiply(CQb.setFromAxisAngle(C4.set(0, 0, 1), hsh() * 6.283)); CQa.toArray(CQ, q);
     const al = vx * C1.x + vz * C1.z; vx = (vx - al * C1.x) * .5; vz = (vz - al * C1.z) * .5; const rv = Math.hypot(vx, vz) / .0048; C2.set(vx, 0, vz).cross(C3.set(0, 1, 0)); // roll axis = long axis, sense from the motion
     const sg = C2.dot(C1) < 0 ? -1 : 1; wx = C1.x * rv * sg; wy = 0; wz = C1.z * rv * sg;
    } else vy = 0;
   }
   CP[o] = px; CP[o + 1] = py; CP[o + 2] = pz; CVL[o] = vx; CVL[o + 1] = vy; CVL[o + 2] = vz; CW[o] = wx; CW[o + 1] = wy; CW[o + 2] = wz;
  }
 };
 const crender = () => { // live casings → instance matrices (scale fades out over the last .4 s)
  if (!CM.length) return; CNT.fill(0);
  for (let i = 0; i < NC; i++) { const t = CTy[i]; if (t < 0) continue; const m = CM[t]; if (!m) continue; const k = CNT[t]++, s = Math.min(1, (CL[i] - CAg[i]) / .4);
   const e = m.instanceMatrix.array, o = k * 16, q = i * 4, x = CQ[q], y = CQ[q + 1], z = CQ[q + 2], w = CQ[q + 3], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2; // compose(p, q, s) straight into the instance buffer (plain numbers: no math-object stores)
   e[o] = (1 - (yy + zz)) * s; e[o + 1] = (xy + wz) * s; e[o + 2] = (xz - wy) * s; e[o + 3] = 0; e[o + 4] = (xy - wz) * s; e[o + 5] = (1 - (xx + zz)) * s; e[o + 6] = (yz + wx) * s; e[o + 7] = 0;
   e[o + 8] = (xz + wy) * s; e[o + 9] = (yz - wx) * s; e[o + 10] = (1 - (xx + yy)) * s; e[o + 11] = 0; e[o + 12] = CP[i * 3]; e[o + 13] = CP[i * 3 + 1]; e[o + 14] = CP[i * 3 + 2]; e[o + 15] = 1; }
  for (let t = 0; t < CM.length; t++) { const m = CM[t]; if (!m) continue; const n = CNT[t]; if (n || m.count) m.instanceMatrix.needsUpdate = true; m.count = n; m.visible = n > 0; }
 };
 const onBurst = (p, o) => { if (nBQ >= 16 || !p) return; const j = nBQ * 7, d = o && o.dir; BQ[j] = +p[0]; BQ[j + 1] = +p[1]; BQ[j + 2] = +p[2]; BQ[j + 3] = d ? +d[0] : 0; BQ[j + 4] = d ? +d[1] : 0; BQ[j + 5] = d ? +d[2] : 0; BQ[j + 6] = o && o.size || 1; BQP[nBQ] = null; BQd[nBQ] = .36; nBQ++; CS.bursts++; }; // muzzle flash = a shot (every module fires through G.fx.burst('muzzle'))
 const hookFx = () => { const fx = G.fx; if (!fx || typeof fx.burst !== 'function' || fx.burst._g3) return; const b0 = fx.burst; const f = function (kind, p, o) { if (kind === 'muzzle' && !(o && o.vel)) try { onBurst(p, o); } catch (e) { } return b0.apply(this, arguments); }; f._g3 = 1; fx.burst = f; };
 const matchB = (r, id, md, M) => { const m = md.emp.pt_mz; if (!m) return; C1.fromArray(m).applyMatrix4(M); for (let b = 0; b < nBQ; b++) { const j = b * 7, d = (BQ[j] - C1.x) ** 2 + (BQ[j + 1] - C1.y) ** 2 + (BQ[j + 2] - C1.z) ** 2; if (d < BQd[b]) { BQd[b] = d; BQP[b] = r.P; BQI[b] = id; } } }; // burst within .6 m of this gun's muzzle
 const doorB = (j, t) => { // unmatched burst in the TKW heli segment = an M134 door gun (mod_tkwair: muzzle = pivot + axis · .74, size .05) → track (velocity from the last burst)
  const x = BQ[j], y = BQ[j + 1], z = BQ[j + 2]; let tr = null, old = DG[0];
  for (let i = 0; i < DG.length; i++) { const d = DG[i]; if (t - d.t < .5 && (d.x - x) ** 2 + (d.y - y) ** 2 + (d.z - z) ** 2 < 25) { tr = d; break; } if (d.t < old.t) old = d; }
  if (!tr) { tr = old; tr.vx = tr.vy = tr.vz = 0; tr.acc = .5; } else if (t > tr.t + 1e-3) { const k = 1 / (t - tr.t); tr.vx = clv((x - tr.x) * k, 120); tr.vy = clv((y - tr.y) * k, 120); tr.vz = clv((z - tr.z) * k, 120); }
  tr.x = x; tr.y = y; tr.z = z; const l = Math.hypot(BQ[j + 3], BQ[j + 4], BQ[j + 5]) || 1; tr.dx = BQ[j + 3] / l; tr.dy = BQ[j + 4] / l; tr.dz = BQ[j + 5] / l; tr.t = t;
 };
 const doorTick = (dt, t) => { // cases + links pour out of the M134 chute / delinker while it fires
  if (!CM[3] && !CM[4]) return;
  if (!EJM) { const g = G.assets && G.assets.gltf && G.assets.gltf('tkw/m134'); if (g) { EJM = ejOf(g, 'pt_ej', [-.02, -.108, -.03], [0, -1, .12], 3, 40); EJL = ejOf(g, 'pt_ej_link', [.11, -.06, -.02], [.45, -1, .05], 2, 30); } else if (!EJD) EJD = [ejOf(null, 'pt_ej', [-.02, -.108, -.03], [0, -1, .12], 3, 40), ejOf(null, 'pt_ej_link', [.11, -.06, -.02], [.45, -1, .05], 2, 30)]; }
  const em = EJM || EJD[0], el = EJL || EJD[1];
  for (let i = 0; i < DG.length; i++) {
   const d = DG[i]; if (t - d.t > .15) continue; d.acc += dt * DOOR.rate; let n = 0;
   if (d.acc >= 1) { C3.set(d.dx, d.dy, d.dz); C1.set(C3.z, 0, -C3.x); if (C1.lengthSq() < 1e-6) C1.set(1, 0, 0); C1.normalize(); C2.crossVectors(C3, C1); CMx.makeBasis(C1, C2, C3).setPosition(d.x - C3.x * .74, d.y - C3.y * .74, d.z - C3.z * .74); }
   while (d.acc >= 1 && n < 3) { d.acc -= 1; n++; CS.door += spawn(3, CMx, em, em.v || 3, em.spin || 40, d.vx, d.vy - 2, d.vz, -1e9, DOOR.life, 2); if (CM[4]) CS.door += spawn(4, CMx, el, el.v || 2, el.spin || 30, d.vx, d.vy - 2, d.vz, -1e9, DOOR.life, 2); }
   if (d.acc > 1) d.acc = 1;
  }
 };
 const burstEnd = t => { // matched bursts → that person's bolt cycles, dust cover pops, a casing ejects next frame (K14: on the bolt pull ~.55 s later) · unmatched → door gun
  const door = G.tkwAir && G.tkwAir.seg === 'heli';
  for (let b = 0; b < nBQ; b++) { const P = BQP[b]; if (P) { P._g3t = t; if (P._g3d == null) P._g3d = t; P._g3e = t + (BQI[b] === 'k14' ? .55 : 1e-3); CS.matched++; } else if (door && BQ[b * 7 + 6] > .04 && BQ[b * 7 + 6] < .06) doorB(b * 7, t); BQP[b] = null; BQI[b] = null; }
  nBQ = 0;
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
  rig: id => { const m = modelOf(id); return m && m.rig || null; }, // G4: gun-frame pivots / mag & slide boxes (mod_people reload choreography)
  models: MOD, assetOf, modelOf, gunFn, maskFn, dx: DX, // dx[nodeName] = (S, out Matrix4) → out: per-node animation hook (P11b · node pivot frame · called inside prepare, no allocation)
  get loading() { return ld; }, get fpBase() { return FPB; }, // fpBase = the weapon frame the viewmodel glb was drawn on last (test hook: ADS check vs G.people.rend.bone(fp, 17))
  ctl: () => ({ ...FC.o, arms: FC.id, rl: FC.rl, emp: FC.emp, mode: FC.md, shots: FC.shots }), // P11b test hook: first-person control state last drawn (bolt slide bc dc mr sel saf ss ham fa mag magOut trig lk prs id)
  casings: o => { if (o) { if (o.npc != null) CO.npc = o.npc ? 1 : 0; if (o.clear) CTy.fill(-1); } const by = {}; let live = 0; for (let i = 0; i < NC; i++) if (CTy[i] >= 0) { live++; by[CN[CTy[i]]] = (by[CN[CTy[i]]] || 0) + 1; } let rest = 0; for (let i = 0; i < NC; i++) if (CTy[i] >= 0 && CR[i]) rest++; return { live, rest, cap: cCap, by, drawn: CM.map(m => m ? m.count : 0), types: CM.filter(Boolean).length, ...CS }; }, // P11b test hook
  door: DOOR, // M134 door-gun emission {rate /s, life s}
  stats: () => ({ guns: Object.keys(MOD).filter(n => MOD[n].ok && MOD[n].gun), gear: Object.keys(MOD).filter(n => MOD[n].ok && !MOD[n].gun), K, drawn: nDraw, gear3: nGear, attach: AT.length }),
 };

 G.register('gear3', {
  init() {
   rend = G.people && G.people.rend || null; if (!T3 || !rend || !G.scene) return; // renderer-free run: nothing to do (mod_people keeps its CPU half)
   TM = new T3.Matrix4(); DM = new T3.Matrix4(); HM = new T3.Matrix4(); BI = new T3.Matrix4(); MGM = new T3.Matrix4(); TG = new T3.Matrix4(); RX = new T3.Matrix4(); BM = new T3.Matrix4(); AM = new T3.Matrix4(); V = new T3.Vector3(); FPB = new T3.Matrix4();
   C1 = new T3.Vector3(); C2 = new T3.Vector3(); C3 = new T3.Vector3(); C4 = new T3.Vector3(); CQa = new T3.Quaternion(); CQb = new T3.Quaternion(); CMx = new T3.Matrix4(); capOf(); // P11b casing temporaries
   grp = new T3.Group(); grp.name = 'gear3'; grp.matrixAutoUpdate = false; G.scene.add(grp); UF = T3.TSL.uniform(FPO.fill);
   { const { uv, vec3, exp, abs, length, max, uniform } = T3.TSL, gu = uniform(0).onObjectUpdate(({ object }) => object.userData.g || 0), p = uv().sub(.5).mul(2), ax = abs(p.x), ay = abs(p.y); // glint: 4-point star + soft core
    const st = exp(ax.mul(-16)).mul(exp(ay.mul(-2.2))).add(exp(ay.mul(-16)).mul(exp(ax.mul(-2.2)))).add(exp(length(p).mul(-7)).mul(.8));
    GLM = new T3.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending }); GLM.colorNode = vec3(1, .93, .8).mul(6); GLM.opacityNode = max(st.sub(.02), 0).mul(gu); GLM.name = 'gear3:glint'; G.warm && G.warm(GLM); }
   rend.gunFn = gunFn; rend.maskFn = maskFn; load();
  },
  onQuality() { if (UF) UF.value = FPO.fill; capOf(); },
  prepare() { if (UF) UF.value = FPO.fill * (G.fpK || 1); // G6: viewmodel fill follows the indoor compensation (mod_people fpHands → G.fpK)
   if (!rend || !grp) return; fc++; nDraw = nGear = 0;
   try {
    const RS = rend.slots; if (G.fx && G.fx.burst && !G.fx.burst._g3) hookFx(); fpTick();
    for (let s = 0; s < 128; s++) { const r = RS[s]; if (!r || !r.vis || r.ms < 0 || !r.P) continue; const h = H[r.ms]; if (!h) continue; h.f = fc; let k = 0;
     const id = gunId(r), md = !(r.fp && !FPO.glb) && modelOf(id); if (md) k = drawGun(h, k, r, s, md, id); else if (h.gl) h.gl.visible = false;
     const q = GQ[r.ms]; if (q && q >> 5 === fc && r.kind !== 'prop') k = drawGear(h, k, r, s, q & 31);
     for (let i = k; i < h.n; i++) h.m[i].visible = false; h.n = k; }
    for (let s = 0; s < H.length; s++) { const h = H[s]; if (h && h.f !== fc && (h.n || h.gl && h.gl.visible)) { for (let i = 0; i < h.n; i++) h.m[i].visible = false; h.n = 0; if (h.gl) h.gl.visible = false; } }
    for (let j = 0; j < AT.length; j++) { const a = AT[j]; let r = null; for (let s = 0; s < 128 && !r; s++) { const x = RS[s]; if (x && x.vis && x.P && (x.P === a.P || a.P === G.people.fp && x.fp)) r = x; } a.o.visible = !!r; if (!r) continue; bw(r.slot, a.b, AM); a.o.matrixWorld.multiplyMatrices(AM, a.o.matrix); for (const c of a.o.children) c.updateMatrixWorld(true); }
    burstEnd(G.time); const dt = G.dt || 0; doorTick(dt, G.time); csim(dt); crender(); FC.ej = 0; // P11b casings
   } catch (e) { G.err('gear3: ' + (e.stack || e)); }
  },
 }, 'story');
}
