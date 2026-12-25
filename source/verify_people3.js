'use strict'; // node source/verify_people3.js [--three <three3.js>] — P10a 시험 (Node 만, 브라우저 없음): 사람 렌더 절반 = 로프트 → BufferGeometry · 4가중치 스킨 · 모프 타깃 · 부품 비트 · 칸 → 메시 동기화
const fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, rd = f => fs.readFileSync(path.join(D, f), 'utf8'), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PAR3 = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, 10], BN3 = ['b00_pelvis', 'b01_waist', 'b02_chest', 'b03_neck', 'b04_head', 'b05_l_shoulder', 'b06_l_elbow', 'b07_l_wrist', 'b08_r_shoulder', 'b09_r_elbow', 'b10_r_wrist', 'b11_l_hip', 'b12_l_knee', 'b13_l_ankle', 'b14_r_hip', 'b15_r_knee', 'b16_r_ankle', 'b17_weapon']; // PEOPLE3 §1 rig (test glb: hierarchy by parent, rest rotation = identity)
function glbW(J, nodes, o = {}) { // contract-conforming test glb (never committed): nodes = [{name, parts: [{P: Float32Array xyz (bind), N, SI (engine bone ids, Uint16 ×4), SW, idx: Uint32Array, mat: {name, rgb}, morphs: {name: Float32Array Δ}}]}] · o.q = KHR_mesh_quantization int16 positions + IBM·Dq (like gltf-transform quantize) · o.perm = joint order permutation
  const bin = [], bvs = [], acc = [], J4 = i => [J[i * 3], J[i * 3 + 1], J[i * 3 + 2]]; let off = 0;
  const view = (ta, tgt) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - (b.length % 4)) % 4; bin.push(b, Buffer.alloc(pad)); bvs.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(tgt ? { target: tgt } : {}), ...(view.st ? { byteStride: view.st } : {}) }); view.st = 0; off += b.length + pad; return bvs.length - 1; };
  const ac = (ta, type, ct, n, ex = {}) => { view.st = ex.st || 0; acc.push({ bufferView: view(ta, ex.tgt), componentType: ct, count: n, type, ...(ex.norm ? { normalized: true } : {}), ...(ex.min ? { min: ex.min, max: ex.max } : {}) }); return acc.length - 1; };
  const perm = o.perm || BN3.map((_, i) => i), inv = []; perm.forEach((e, j) => inv[e] = j);
  const gn = [{ name: 'rig', children: [] }]; const bi = []; for (let i = 0; i < 18; i++) { const p = PAR3[i], t = J4(i).map((v, k) => v - (p >= 0 ? J[p * 3 + k] : 0)); gn.push({ name: BN3[i], translation: t, children: [] }); bi[i] = gn.length - 1; }
  for (let i = 0; i < 18; i++) { const p = PAR3[i]; (p >= 0 ? gn[bi[p]] : gn[0]).children.push(bi[i]); }
  for (const g of gn) if (!g.children.length) delete g.children;
  const mats = [], mi = new Map(), meshes = [], skins = [], root = [0];
  for (const nd of nodes) {
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of nd.parts) for (let v = 0; v < p.P.length; v += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.P[v + k]); hi[k] = Math.max(hi[k], p.P[v + k]); }
    const c = lo.map((v, k) => (v + hi[k]) / 2), r = Math.max(...lo.map((v, k) => (hi[k] - v) / 2), 1e-4); // Dq = T(c)·S(r): p = Dq · q, q ∈ [−1, 1]
    const ibm = new Float32Array(18 * 16); perm.forEach((e, j) => { const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -J[e * 3], -J[e * 3 + 1], -J[e * 3 + 2], 1]; if (o.q) { for (let k = 0; k < 12; k++)m[k] *= r; for (let k = 0; k < 3; k++)m[12 + k] += c[k]; } ibm.set(m, j * 16); }); // IBM · Dq
    skins.push({ joints: perm.map(e => bi[e]), inverseBindMatrices: ac(ibm, 'MAT4', 5126, 18), skeleton: bi[0] });
    const prims = []; let names = null;
    for (const p of nd.parts) {
      const n = p.P.length / 3, at = {};
      if (o.q) { const q = new Int16Array(n * 4), qn = new Int8Array(n * 4); let mn = [32767, 32767, 32767], mx = [-32767, -32767, -32767]; for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) { q[v * 4 + k] = Math.round((p.P[v * 3 + k] - c[k]) / r * 32767); const f = q[v * 4 + k]; mn[k] = Math.min(mn[k], f); mx[k] = Math.max(mx[k], f); qn[v * 4 + k] = Math.round(p.N[v * 3 + k] * 127); }
        at.POSITION = ac(q, 'VEC3', 5122, n, { norm: 1, min: mn, max: mx, tgt: 34962, st: 8 }); at.NORMAL = ac(qn, 'VEC3', 5120, n, { norm: 1, tgt: 34962, st: 4 }); } // padded to 4-byte strides like gltf-transform quantize
      else { const mn = [0, 1, 2].map(k => { let m = Infinity; for (let v = 0; v < n; v++)m = Math.min(m, p.P[v * 3 + k]); return m; }), mx = [0, 1, 2].map(k => { let m = -Infinity; for (let v = 0; v < n; v++)m = Math.max(m, p.P[v * 3 + k]); return m; }); at.POSITION = ac(p.P, 'VEC3', 5126, n, { min: mn, max: mx, tgt: 34962 }); at.NORMAL = ac(p.N, 'VEC3', 5126, n, { tgt: 34962 }); }
      const js = new Uint16Array(n * 4); for (let k = 0; k < n * 4; k++)js[k] = inv[p.SI[k]]; at.JOINTS_0 = ac(js, 'VEC4', 5123, n, { tgt: 34962 }); at.WEIGHTS_0 = ac(p.SW, 'VEC4', 5126, n, { tgt: 34962 });
      let m = mi.get(p.mat.name); if (m == null) { mats.push({ name: p.mat.name, pbrMetallicRoughness: { baseColorFactor: [...p.mat.rgb, 1], metallicFactor: 0, roughnessFactor: p.mat.rough || .7 }, ...(p.mat.alpha ? { alphaMode: 'MASK', alphaCutoff: .5 } : {}) }); m = mats.length - 1; mi.set(p.mat.name, m); }
      const pr = { attributes: at, indices: ac(p.idx, 'SCALAR', 5125, p.idx.length, { tgt: 34963 }), material: m };
      if (p.morphs) { names = Object.keys(p.morphs); pr.targets = names.map(k => { const d = p.morphs[k], mn = [0, 1, 2].map(c2 => { let a = Infinity; for (let v = 0; v < n; v++)a = Math.min(a, d[v * 3 + c2]); return a; }), mx = [0, 1, 2].map(c2 => { let a = -Infinity; for (let v = 0; v < n; v++)a = Math.max(a, d[v * 3 + c2]); return a; }); const dq = o.q ? d.map(x => x / r) : d; return { POSITION: ac(new Float32Array(dq), 'VEC3', 5126, n, { min: o.q ? mn.map(x => x / r) : mn, max: o.q ? mx.map(x => x / r) : mx, tgt: 34962 }) }; }); }
      prims.push(pr);
    }
    meshes.push({ name: nd.name, primitives: prims, ...(names ? { extras: { targetNames: names } } : {}) });
    gn.push({ name: nd.name, mesh: meshes.length - 1, skin: skins.length - 1 }); root.push(gn.length - 1);
  }
  const B = Buffer.concat(bin), js = { asset: { version: '2.0', generator: 'P10c test glb (throw-away)' }, scene: 0, scenes: [{ nodes: root }], nodes: gn, meshes, skins, materials: mats, accessors: acc, bufferViews: bvs, buffers: [{ byteLength: B.length }], ...(o.q ? { extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'] } : {}) };
  let J8 = Buffer.from(JSON.stringify(js)); J8 = Buffer.concat([J8, Buffer.alloc((4 - J8.length % 4) % 4, 32)]);
  const h = Buffer.alloc(12); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(12 + 8 + J8.length + 8 + B.length, 8);
  const c0 = Buffer.alloc(8); c0.writeUInt32LE(J8.length, 0); c0.write('JSON', 4); const c1 = Buffer.alloc(8); c1.writeUInt32LE(B.length, 0); c1.write('BIN\0', 4);
  return Buffer.concat([h, c0, J8, c1, B]);
}

function c3glbs(E, o = {}) { // loft → contract glbs (char_<kind> · char_heads) for the char3 tests (and `--write <dir>` for local browser tests — NEVER commit them)
  const V = E.V, I = E.I, MR = E.MR, HD = E.HD, QW = { k: 0, f: 0, w: 1, mw: 0, sm: 0, ja: 0, b: 0, c: 0, x: 0 }, wp = (i, q) => E.wpj([0, 0, 0], V, i * 10, Object.assign({}, QW, q));
  const W = new Map(), wts = k => { if (W.has(k)) return W.get(k); const [t0, tn, v0, vn] = MR[k], SI = new Uint16Array(vn * 4), SW = new Float32Array(vn * 4); E.smw(v0, vn, t0, t0 + tn, .5, SI, SW, 0); const r = { SI, SW, v0, vn, t0, tn }; W.set(k, r); return r; };
  const sub = (k, keep, q, mat, mor) => { // bundle k, vertex filter keep(i) → part (positions = wpj(q) like the loft at those params)
    const w = wts(k), map = new Int32Array(w.vn).fill(-1), L = []; for (let v = 0; v < w.vn; v++) if (keep(w.v0 + v)) { map[v] = L.length; L.push(v); }
    const idx = []; for (let t = w.t0; t < w.t0 + w.tn; t += 3) { const a = map[I[t] - w.v0], b = map[I[t + 1] - w.v0], c = map[I[t + 2] - w.v0]; if (a >= 0 && b >= 0 && c >= 0) idx.push(a, b, c); }
    if (!idx.length) return null; const n = L.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
    L.forEach((v, j) => { const i = w.v0 + v, p = wp(i, q), l = Math.hypot(V[i * 10 + 3], V[i * 10 + 4], V[i * 10 + 5]) || 1; P.set(p, j * 3); for (let c = 0; c < 3; c++)N[j * 3 + c] = V[i * 10 + 3 + c] / l; SI.set(w.SI.subarray(v * 4, v * 4 + 4), j * 4); SW.set(w.SW.subarray(v * 4, v * 4 + 4), j * 4); });
    const part = { P, N, SI, SW, idx: new Uint32Array(idx), mat, src: L.map(v => w.v0 + v) };
    if (mor) { part.morphs = {}; for (const [nm, f] of Object.entries(mor)) { const d = new Float32Array(n * 3); L.forEach((v, j) => { const i = w.v0 + v, a = f(i); for (let c = 0; c < 3; c++)d[j * 3 + c] = a[c] - P[j * 3 + c]; }); part.morphs[nm] = d; } }
    return part;
  };
  const M = i => V[i * 10 + 9], mx = i => Math.max(V[i * 10 + 6], V[i * 10 + 7]), Y = i => V[i * 10 + 1], X = i => V[i * 10];
  const CL = [[.04, .043, .05], [.04, .043, .05], [.2, .18, .1], [.16, .16, .18], [.17, .16, .09], [.17, .16, .09], [.26, .24, .2], [.05, .05, .055]], KN = ['rok', 'mask', 'nk', 'civ', 'nko', 'nkf', 'vil', 'suit'];
  const out = {}, body = (kd, f, keep) => { const q = { k: kd, f }, nm = KN[kd];
    return [sub(0, i => keep(i) && M(i) === 1, q, kd < 2 ? { name: 'glove_leather', rgb: [.03, .03, .033], rough: .5 } : { name: 'skin_hands', rgb: [.44, .305, .23], rough: .5 }), sub(0, i => keep(i) && (M(i) === 2 || M(i) === 3), q, { name: 'cloth_' + nm, rgb: CL[kd], rough: .85 }), sub(0, i => keep(i) && M(i) === 4, q, { name: 'boot_leather', rgb: [.03, .025, .02], rough: .45 })].filter(Boolean); };
  if (o.raw) return body(o.raw[0], o.raw[1], () => true);
  for (let kd = 0; kd < 8; kd++) { const nm = KN[kd], N = [], all = () => true, add = (name, parts) => { parts = parts.filter(Boolean); if (parts.length) N.push({ name, parts }); };
    if (kd !== 5) add('body', body(kd, 0, all)); if (kd === 5 || kd === 3 || kd === 6) add(kd === 5 ? 'body' : 'body_f', body(kd, 1, all));
    if (kd !== 5) add('body_lod1', body(kd, 0, all)); if (kd === 0) add('body_v1', body(kd, 0, all)); add('arms_fp', body(kd, kd === 5 ? 1 : 0, i => mx(i) > 4.5 && mx(i) < 10.5));
    add('kneepads', [sub(0, i => M(i) === 5 && Y(i) < .7, { k: kd }, { name: 'cloth_pad', rgb: [.12, .13, .09] })]); add('holster', [sub(0, i => M(i) === 16 && X(i) < -.1 && Y(i) < 1.1, { k: kd }, { name: 'leather_holster', rgb: [.04, .035, .03] })]);
    add('epaulets', [sub(0, i => M(i) === 16 && Y(i) > 1.3, { k: kd }, { name: 'metal_epaulet', rgb: [.4, .29, .07] })]); if (kd === 5) add('skirt', [sub(0, i => M(i) === 15, { k: kd, f: 1 }, { name: 'cloth_skirt', rgb: CL[kd] })]);
    if (o.only && !o.only.includes(nm)) continue; out['char_' + nm] = glbW(E.J, N, o); }
  const hd = (k, f, sx, nm) => { const q = { f }, kp = i => M(i) < .5; // head + morphs (blink / brows / gaze = small synthetic moves: the loft has no such geometry)
    const ey = (i, dy, dx = 0) => { const p = wp(i, q), e = Math.abs(p[0]) > .015 && Math.abs(p[0]) < .05 && Math.abs(p[1] - 1.64) < .02 && p[2] > .06; return e ? [p[0] + dx, p[1] + dy, p[2]] : p; };
    const mor = { jawOpen: i => wp(i, { f, ja: 1 }), blink: i => ey(i, -.003), smile: i => wp(i, { f, sm: 1 }), mouthWide: i => wp(i, { f, mw: 1 }), browUp: i => ey(i, .002), browKnit: i => ey(i, -.001), squint: i => ey(i, -.0015), faceWide: i => wp(i, { f, w: 1.05 / .96 }), gazeL: i => ey(i, 0, .001), gazeR: i => ey(i, 0, -.001), gazeU: i => ey(i, .001), gazeD: i => ey(i, -.001) };
    const p = sub(k, kp, { f, w: 1 }, { name: 'skin_head', rgb: [.44, .305, .23].map(v => v * sx), rough: .55 }, mor); for (let j = 0; j < p.P.length; j += 3) p.P[j] *= .96 * sx; for (const d of Object.values(p.morphs)) for (let j = 0; j < d.length; j += 3) d[j] *= .96 * sx; return { name: nm, parts: [p] }; };
  const hair = (f, s, nm, col) => { const p = sub(0, i => M(i) === 9, { f }, { name: 'hair_' + nm, rgb: col || [.022, .018, .016], rough: .45, alpha: 1 }); for (let j = 0; j < p.P.length; j += 3) { p.P[j] *= s; p.P[j + 1] = 1.635 + (p.P[j + 1] - 1.635) * s; p.P[j + 2] = .012 + (p.P[j + 2] - .012) * s; } return { name: nm, parts: [p] }; };
  const H = [], h1 = HD + 1, h1f = HD + 3;
  [1, .97, 1.03, .99].forEach((s, i) => { H.push(hd(h1, 0, s, 'head_m' + i), hd(h1, 0, s, 'head_m' + i + '_lod1'), hair(0, 1 + i * .004, 'hair_m' + i)); });
  [1, .98, 1.02].forEach((s, i) => { H.push(hd(h1f, 1, s, 'head_f' + i), hd(h1f, 1, s, 'head_f' + i + '_lod1'), hair(1, 1, 'hair_f' + i)); });
  H.push(hair(0, .985, 'hair_short_cap'), { name: 'hair_bun', parts: [sub(0, i => M(i) === 14, { f: 1 }, { name: 'hair_bun', rgb: [.022, .018, .016], alpha: 1 })] });
  const NM = { minchul: [0, 1.01], minsu: [0, 1.005], changwon: [0, .975], jayong: [0, 1.02], youngho: [0, .99], jeonbu: [0, 1.03], chungsung: [0, 1.06], okseon: [1, 1], hyeokmyeong: [0, 1.04], seonok: [1, 1.01], maskcol: [0, 1] };
  for (const [id, [f, s]] of Object.entries(NM)) { const h = hd(f ? h1f : h1, f, s, 'head_' + id); if (id === 'maskcol') h.parts[0].mat = { name: 'skin_mask', rgb: [.012, .012, .012], rough: .9 }; H.push(h); if (id !== 'maskcol') H.push(hair(f, 1.002, 'hair_' + id, [.03, .022, .016])); }
  if (!o.only || o.only.includes('heads')) out.char_heads = glbW(E.J, H, o);
  return out;
}
const c3parts = (E, kd, f) => c3glbs(E, { raw: [kd, f] });
const ctx = vm.createContext({ console, URLSearchParams, performance, TextDecoder, TextEncoder, setTimeout, AbortController, Blob: typeof Blob !== 'undefined' ? Blob : undefined, URL });
const core = rd('core.js'), a = core.indexOf('const V3 = {'), b = core.indexOf('G.err ='); // core.js 의 V3 · M4 · G.clamp · G.lerp · G.rng (읽기만)
vm.runInContext(`const G={mods:{},order:[],errors:[],params:new URLSearchParams(''),time:0,dt:1/60,frame:0,fps:60,keys:{},lights:[],modelData:{},targets:{w:1280,h:720,cw:1280,ch:720},cam:{pos:[0,1.6,-3.2],target:[0,1.2,0],up:[0,1,0],fov:.87},Q:{level:1,tier:4,peopleShadowM:25}};
globalThis.G=G;G.register=(n,h)=>{G.mods[n]=h;G.order.push(h);};G.err=m=>{G.errors.push(String(m));};` + core.slice(a, b) + ';globalThis.V3=V3;globalThis.M4=M4;', ctx);
const t3 = arg('--three') || path.join(D, 'vendor/three3.js'), has3 = fs.existsSync(t3), REAL = process.argv.includes('--real'); // --real: only the A5 glb checks (section 7, run by the default run in a fresh process)
if (has3) vm.runInContext(fs.readFileSync(t3, 'utf8') + ';globalThis.THREE3=THREE3;', ctx, { filename: 'three3.js' });
console.log(has3 ? 'three ' + ctx.THREE3.REVISION + ' (' + t3 + ')' : 'three3.js 없음 → BufferGeometry · 메시 동기화 시험은 건너뜀 (순수 JS 시험만)');
for (const f of ['mod_people.js', 'mod_guns.js']) vm.runInContext(rd(f), ctx, { filename: f });
const G = ctx.G, P3 = G.people, d0 = P3.data3(), { MORPH, PART, CK, PAL } = d0, NM = MORPH.length, NB = 20, YC = 1.635;
ok(G.errors.length === 0, 'load: G.errors = ' + JSON.stringify(G.errors));
if (arg('--write')) { // node source/verify_people3.js --write <dir> [--plain]: throw-away contract glbs from the loft for local browser tests (NEVER commit them) + sidecar json
  G.Q = { level: 2, tier: 7, peopleShadowM: 60 }; P3.data3().build(2); const out = arg('--write'), fl = c3glbs(P3.data3(), { q: !process.argv.includes('--plain') }); fs.mkdirSync(out, { recursive: true });
  for (const [n, b] of Object.entries(fl)) { fs.writeFileSync(path.join(out, n + '.glb'), b); fs.writeFileSync(path.join(out, n + '.json'), JSON.stringify({ games: ['tkw', 'skw'], test: 'P10c throw-away (verify_people3 --write)' }) + '\n'); console.log('wrote ' + n + '.glb ' + b.length + ' B'); }
  process.exit(0);
}

const ssR = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, gsR = (a, b) => Math.exp(-a * a - b * b), mix = (a, b, t) => a * (1 - t) + b * t, sgn = Math.sign; // ── 독립 WGSL 이식 (base 0d648b0 의 mod_people.js wp() · hd 를 글자 그대로 옮김 — 모듈의 wpj 와 따로 씀) ──
function wpRef(P, N, bA, bB, m, X, Z) { // X · Z = PAL 18 · 19 행 (열 우선: X[c][r] = X[c*4+r])
  let p = [P[0], P[1], P[2]]; const X0 = X.slice(0, 4), X1 = X.slice(4, 8), X2 = X.slice(8, 12), X3 = X.slice(12, 16), Z2 = Z.slice(8, 12), Z3 = Z.slice(12, 16);
  if (X2[0] > 1.5 && m < 2.5 && p[1] > 1.47 && Math.max(bA, bB) < 4.5) p = [p[0] * .6, 1.47, p[2] * .6];
  const mx = Math.max(bA, bB), kd = X0[0], sg = sgn(p[0]), hy = p[1] - YC;
  if (m == 8 && kd > 3.5 && kd < 5.5 && hy > .07) { const s = 1 + (.15 - .05 * X3[0]) * ssR(.078, .106, hy); p[0] *= s; p[2] = .008 + (p[2] - .008) * s; p[1] += .012 * ssR(.078, .13, hy); }
  if (m > 2.5 && m < 4.5 && mx > 10.5) {
    const c = sg * .09; let kx = 1, kz = 1;
    if (kd > 3.5 && kd < 4.5) { const f = gsR((p[1] - .74) / .1, 0); kx = 1 + .32 * f * ((p[0] - c) * sg >= 0 ? 1 : 0) - .05 * ssR(.47, .42, p[1]) * ssR(.25, .3, p[1]); kz = 1 + .1 * f; }
    if (kd > 5.5) { kx = 1 + .34 * ssR(.31, .25, p[1]) * ssR(.075, .13, p[1]); kz = kx; }
    p[0] = c + (p[0] - c) * kx; p[2] *= kz;
  }
  if (X3[0] > .5) {
    if (m < .5 || (m > 5.5 && m < 9.5) || m == 14) {
      p = [p[0] * .955, YC + (p[1] - YC) * .955, .012 + (p[2] - .012) * .955];
      if (m < .5) { p[0] *= 1 - .05 * ssR(-.02, -.09, hy); const q2 = p[1] - YC; if (q2 < -.057) p[1] = YC - .057 + (q2 + .057) * .86; p[2] -= .004 * ssR(-.07, -.11, hy); }
    } else if (m < 4.5 || m == 16) {
      if (mx > 4.5 && mx < 10.5) { const c = sg * .172, k = mix(.87, .8, ssR(.92, .88, p[1])); p[0] = c + (p[0] - c) * k - sg * .016; p[2] *= k; if (p[1] < .89) p[1] = .89 + (p[1] - .89) * .88; }
      else if (mx > 10.5) { const c = sg * .09; p[0] = c + (p[0] - c) * .87 - sg * .014 * ssR(.65, .9, p[1]); p[2] = p[1] < .1 ? .035 + (p[2] - .035) * .86 : p[2] * .88; }
      else {
        const y = p[1]; p[0] *= 1 - .11 * ssR(1.33, 1.46, y) - .06 * gsR((y - 1.28) / .07, 0) - .15 * gsR((y - 1.07) / .09, 0) + .1 * gsR((y - .855) / .07, 0);
        p[2] *= 1 - .08 * gsR((y - 1.07) / .09, 0) + .06 * gsR((y - .84) / .06, 0); p[2] += .012 * (p[2] >= 0 ? 1 : 0) * gsR((y - 1.3) / .045, (Math.abs(p[0]) - .068) / .045);
      }
    }
  }
  if (m < .5) {
    p[0] *= X2[2]; const hy2 = p[1] - YC, wl = gsR((hy2 + .066) / .0095, 0) * ssR(.04, .08, p[2]);
    p[0] *= 1 + .1 * Z2[2] * wl; p[1] += .0035 * Z3[2] * wl * ssR(.006, .022, Math.abs(p[0]));
    const jy = p[1] - (YC - .012), jz = p[2] + .008, ja = X1[3] * .16, wj = ssR(-.0625, -.071, hy2) * ssR(-.03, .02, p[2]), cj = Math.cos(ja), sj = Math.sin(ja);
    const r = [p[0], YC - .012 + jy * cj - jz * sj, -.008 + jy * sj + jz * cj + ja * .03]; p = [mix(p[0], r[0], wj), mix(p[1], r[1], wj), mix(p[2], r[2], wj)];
  } else if (m < 3.5) { const l = Math.hypot(N[0], N[1], N[2]), e = X2[1] + ((kd > 5.5 && kd < 6.5 && m > 1.5 && mx < 10.5) ? .009 : 0); p = [p[0] + N[0] / l * e, p[1] + N[1] / l * e, p[2] + N[2] / l * e]; }
  if (m > .5 && m < 1.5 && p[1] < .79 && X2[3] > .01) {
    const k = sgn(p[0]), R = .026 / X2[3], s = .79 - p[1], t = (k * .172 - p[0]) * k, th = Math.min(s / R, 4.2), ex = s - th * R;
    p = [k * (.172 - R) + (R - t) * k * Math.cos(th) + ex * (-k * Math.sin(th)), .79 + (R - t) * (-Math.sin(th)) + ex * (-Math.cos(th)), p[2]];
  }
  return p;
}
function hdRef(m, mx, X) { // 예전 보임 판정 (true = 숨김)
  const X0 = X.slice(0, 4), X2 = X.slice(8, 12), X3 = X.slice(12, 16), pm = X3[1] >>> 0;
  const pb = m == 5 ? 1 : m == 15 ? 2 : m == 14 ? 4 : m == 16 ? 8 : (m == 26 || m == 34) ? 16 : (m == 38 || m == 39) ? 64 : 0, fb = X2[0] > 1.5;
  return (m > 5.5 && m < 9.5 && (Math.abs(m - X0[3]) > .5 || fb)) || (Math.abs(m - .125) < .06 && (X3[0] > .5 || X3[2] > .5)) || ((pm & pb) != pb) || (X2[0] > .5 && ((fb ? m < .5 : mx < 4.5) || (mx > 10.5 && mx < 16.5)));
}
const setRow = (s, X, Z) => { PAL.fill(0, (s * NB + 18) * 16, (s * NB + 20) * 16); PAL.set(X, (s * NB + 18) * 16); PAL.set(Z, (s * NB + 19) * 16); };
const rng = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(77);

const LV = { 0: { level: 0, tier: 1, peopleShadowM: 0 }, 1: { level: 1, tier: 4, peopleShadowM: 25 }, 2: { level: 2, tier: 7, peopleShadowM: 60 } }; // ── 1. 묶음 · 정점 / 색인 수 (등급별) ──
let LV1BODY = 0; const KN = ['rok', 'mask', 'nk', 'civ', 'nko', 'nkf', 'vil', 'suit'];
for (const lv of [0, 1, 2]) {
  G.Q = LV[lv]; const t0 = performance.now(), d = P3.data3(); d.build(lv); const ms = performance.now() - t0, e = P3.data3(), GS = P3.stats();
  const MR = e.MR, HD = e.HD, V = e.V, I = e.I;
  let okI = true; for (let k = 0; k < MR.length; k++) { const [t0_, tn, v0, vn] = MR[k]; for (let t = t0_; t < t0_ + tn; t++) if (I[t] < v0 || I[t] >= v0 + vn) { okI = false; break; } }
  ok(okI && I.length % 3 === 0, `lv${lv} build ${ms.toFixed(0)} ms: body ${GS.body} · head0/1/2/1f/2f ${[0, 1, 2, 3, 4].map(k => GS['head' + k]).join(' ')} · total ${GS.total} (verts, tris) · indices in bundle range`);
  if (lv === 2) ok(GS.body[0] > LV1BODY, `lv2 body uses 24 ring segments: ${GS.body[0]} verts > lv1 ${LV1BODY}`);
  if (lv === 1) LV1BODY = GS.body[0];
  if (has3) {
    const PG = e.PG, WG = e.WG, g = PG[2], A = g.attributes, nv = A.position.count;
    const okA = ['position', 'normal', 'skinIndex', 'skinWeight', 'mid', 'bpos', 'part'].every(k => A[k] && A[k].count === nv) && g.morphAttributes.position.length === NM && g.morphAttributes.position.every((m, i) => m.count === nv && m.name === MORPH[i]) && g.morphTargetsRelative;
    const same = PG.every(q => q.attributes.position === A.position && q.morphAttributes.position === g.morphAttributes.position), u32 = PG.every(q => q.index.array.constructor.name === "Uint32Array");
    let iok = true; for (const q of PG) for (const x of q.index.array) if (x >= nv) { iok = false; break; }
    ok(okA && same && u32 && iok, `lv${lv} person pool ${nv} verts · ${NM} morph targets · 6 combos share attributes (one program, one morph texture) · Uint32 · ` + PG.map(q => q.name.slice(12) + ' ' + q.index.count / 3).join(' · ') + ' tris');
    const wn = WG.filter(Boolean); ok(wn.length > 20 && wn.every(q => q.index.array.constructor.name === "Uint32Array" && q.attributes.mid && q.attributes.part && !q.morphAttributes.position), `lv${lv} weapon bundles: ${wn.length} rigid geometries (no morph/skin deformation) · e.g. k2c1 ${GS.k2c1} akm ${GS.akm} m134 ${GS.m134}`);
    if (lv === 2) { // 종류별로 실제로 그리는 수 (기본 성별 · 머리쓰개 · 부품): 마스크로 숨는 삼각형 제외
      const part = A.part.array, rows = [];
      for (let k = 0; k < 8; k++) {
        const fe = k === 5 ? 1 : 0, hg = k < 2 ? 6 : k === 2 ? 7 : k === 4 || k === 5 ? 8 : 9, pm = (k < 3 ? 1 : 0) | (k === 4 || k === 5 ? 8 : 0) | (k === 5 ? 2 : 0) | (fe && k > 2 ? 4 : 0) | 16;
        const X = [k, .5, .5, hg, 0, 0, 0, 0, 0, 0, 1, .2, fe, pm, 0, 0]; setRow(0, X, new Array(16).fill(0)); const mk = e.msk(0);
        for (const hl of [0, 1, 2]) { const q = PG[hl * 2 + fe], ix = q.index.array; let tv = 0; for (let t = 0; t < ix.length; t += 3) if (!((part[ix[t]] | part[ix[t + 1]] | part[ix[t + 2]]) & ~mk)) tv++; rows[k] = (rows[k] || KN[k] + ':') + ' h' + hl + ' ' + tv; }
      }
      console.log('INFO lv2 drawn triangles per kind (after part mask): ' + rows.join(' | '));
    }
  }
}

G.Q = LV[2]; P3.data3().build(2); const E = P3.data3(), V = E.V, MR = E.MR, HD = E.HD; // ── 2. 부품 비트: 모든 재질 id 가 분류되고, 새 마스크 = 예전 hd 판정 (모든 (재질, 최대 뼈) 쌍 × 2400 매개 조합) ──
const PERSON_M = [0, .125, 1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 16], pairs = new Map(); let unknown = [];
for (let k = 0; k < MR.length; k++) { const [, , v0, vn] = MR[k], wpn = k > 0 && k < HD; for (let v = v0; v < v0 + vn; v++) { const i = v * 10, m = V[i + 9], mx = wpn ? 17 : Math.max(V[i + 6], V[i + 7]); pairs.set(m + ':' + mx, [m, mx]); if (!wpn && !PERSON_M.includes(m) || wpn && !(m >= 10 && m <= 43)) unknown.push(k + ':' + m); } }
ok(!unknown.length, `every material id is classified (person ids ${PERSON_M.join(',')} · weapon ids 10–43) · ${pairs.size} (mat, bone) pairs` + (unknown.length ? ' unknown ' + [...new Set(unknown)].slice(0, 9) : ''));
const bitOf = { 5: 1, 15: 2, 14: 4, 16: 8, 26: 16, 34: 16, 38: 64, 39: 64, 6: 128, 7: 256, 8: 512, 9: 1024 };
let cover = true; for (const [m, mx] of pairs.values()) { const pb = E.pbit(m, mx); if (bitOf[m] && !(pb & (bitOf[m] | (m === 5 ? PART.knee : 0)))) cover = false; if (m < .5 && !(pb & PART.head)) cover = false; if (Math.abs(m - .125) < .06 && !(pb & PART.ears)) cover = false; if (mx < 4.5 && !(pb & PART.torso)) cover = false; if (mx > 10.5 && mx < 16.5 && !(pb & PART.legs)) cover = false; }
ok(cover, 'part bits cover every optional material id (plate 5 · skirt 15 · bun 14 · holster/epaulets 16 · rocket 26/34 · dot 38/39 · headgear 6–9 · ears · head · torso · legs)');
let nCase = 0, bad = 0, ex = '';
for (let kd = 0; kd < 8; kd++) for (const fe of [0, 1]) for (const sc of [0, 1]) for (const fp of [0, 1, 2]) for (const hg of [6, 7, 8, 9, 0]) for (const pm of [0, 1, 15, 80, 127]) {
  const X = [kd, .3, .4, hg, 0, 0, 0, 0, fp, 0, 1, .2, fe, pm, sc, 0]; setRow(1, X, new Array(16).fill(0)); const mk = E.msk(1);
  for (const [m, mx] of pairs.values()) { nCase++; const o = hdRef(m, mx, X), q = (E.pbit(m, mx) & ~mk) !== 0; if (o !== q) { bad++; if (!ex) ex = JSON.stringify({ kd, fe, sc, fp, hg, pm, m, mx, old: o, now: q }); } }
}
ok(bad === 0, `part mask == old WGSL visibility on ${nCase} (material, bone, params) cases` + (bad ? ` · ${bad} differ e.g. ${ex}` : ''));

const Dm = new Float64Array(NM * 3), infl = new Array(NM).fill(0); // ── 3. 모프: 바탕 + Σ 가중·Δ  vs  독립 WGSL 이식 ──
const verts = []; // [bundle, vertex, head?, female head?]
for (const [k, hd, sx] of [[0, 0, 0], [HD, 1, 0], [HD + 1, 1, 0], [HD + 2, 1, 0], [HD, 1, 1], [HD + 3, 1, 1], [HD + 4, 1, 1]]) { const [, , v0, vn] = MR[k]; for (let v = v0; v < v0 + vn; v++)verts.push([v, hd, sx]); }
const morphErr = (X, Z, fe) => { // 사람 하나 (성별 fe 의 머리 묶음 + 몸) 의 보이는 정점 최대 오차 (가린 부품은 위치노드가 접음)
  setRow(2, X, Z); E.inf(infl, 2); const mk = E.msk(2); let mxe = 0;
  for (const [v, hd, sx] of verts) {
    if (hd && sx !== fe) continue; const i = v * 10; if (E.pbit(V[i + 9], Math.max(V[i + 6], V[i + 7])) & ~mk) continue; const base = E.mtg(V, i, hd, sx, Dm), r = wpRef([V[i], V[i + 1], V[i + 2]], [V[i + 3], V[i + 4], V[i + 5]], V[i + 6], V[i + 7], V[i + 9], X, Z);
    for (let c = 0; c < 3; c++) { let p = base[c]; for (let t = 0; t < NM; t++)p += infl[t] * Dm[t * 3 + c]; mxe = Math.max(mxe, Math.abs(p - r[c])); }
  }
  return mxe;
};
const keySets = [], rndSets = []; // 키 조합: 각 연속 매개가 정확히 선형이거나 키 값 (손가락 .2 · .6 · 1, 턱 0 · 1), 교차항 없음 (체격 × 손가락은 교차 타깃이 있어 정확)
const KS = [[0, 0, 1, 0, 0, 0, 0, .2, 0], [1, 0, 1.04, 0, 0, 0, .006, 0, 0], [2, 0, .97, 0, 0, 0, -.004, 0, 0], [3, 0, 1, .8, 0, 0, 0, 1, 0], [4, 0, 1, 0, .7, 0, .003, 0, 0], [4, 1, 1, 0, 0, 1, 0, .6, 0], [5, 1, 1.02, 0, 0, 0, 0, 1, 0], [5, 1, 1, -.5, 0, 0, .002, 0, 0],
  [6, 0, 1, 0, 0, 0, .004, 0, 0], [6, 1, .99, 0, 0, 0, -.003, 0, 0], [6, 1, 1, 0, 1, 0, 0, .2, 0], [7, 0, 1, 0, 0, 1, 0, 0, 0], [7, 1, 1.05, 0, 0, 0, 0, .6, 0], [0, 0, 1, 0, 0, 0, 0, 1, 1], [0, 0, 1, 0, 0, 0, 0, .2, 2], [5, 1, 1, 0, 0, 0, 0, 1, 2], [2, 0, 1, 0, 0, 1, 0, 0, 0], [1, 1, 1, 0, -.6, 0, 0, 0, 0], [3, 1, 1.01, 0, 0, 0, .007, 0, 0], [0, 1, 1, 0, 0, 0, 0, .2, 1]];
keySets.push(...KS);
for (let s = 0; s < 20; s++) rndSets.push([Math.floor(rng() * 8), rng() < .4 ? 1 : 0, .96 + rng() * .09, rng() * 1.2 - .4, rng() * 1.2 - .3, rng(), (rng() - .4) * .012, [0, .2, .6, 1][Math.floor(rng() * 4)], [0, 0, 1, 2][Math.floor(rng() * 4)]]);
const run = S => S.map(([kd, fe, fw, mw, sm, ja, bk, cu, fp]) => morphErr([kd, .5, .5, 9, 0, 0, 0, ja, fp, bk, fw, cu, fe, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, mw, 0, 0, 0, sm, 0], fe));
const ek = run(keySets), er = run(rndSets);
ok(Math.max(...ek) < 1e-5, `morph deltas == WGSL wp() port at 20 key parameter sets (kind × sex × fp × face width × bulk × curl .2/.6/1 × one of mouth/smile/jaw): max |Δ| ${Math.max(...ek).toExponential(2)} m`);
ok(Math.max(...er) < 1.5e-3, `morph blend vs WGSL port at 20 random sets (continuous face/jaw/bulk · game curl values 0/.2/.6/1 · residual = face width×mouth×smile×jaw and bulk×curl secant): max ${(Math.max(...er) * 1000).toFixed(2)} mm · median ${(er.slice().sort((a, b) => a - b)[10] * 1000).toFixed(2)} mm`);
{ const ec = [.1, .4, .8].map(cu => morphErr([0, .5, .5, 9, 0, 0, 0, 0, 0, 0, 1, cu, 0, 0, 0, 0], new Array(16).fill(0), 0)); console.log(`INFO in-between curl (not used by the game: P.curl is 0/.2/.6/1) is linear between keys: max ${(Math.max(...ec) * 1000).toFixed(1)} mm at curl .1/.4/.8`); }
{ const one = []; for (let t = 0; t < NM; t++) { let mx = 0; for (const [v, hd, sx] of verts) { E.mtg(V, v * 10, hd, sx, Dm); mx = Math.max(mx, Math.hypot(Dm[t * 3], Dm[t * 3 + 1], Dm[t * 3 + 2])); } one.push(MORPH[t] + ' ' + (mx * 1000).toFixed(1)); } console.log('INFO max morph delta (mm): ' + one.join(' · ')); }
if (has3) { const g = E.PG[2], at = g.attributes, mp = g.morphAttributes.position; let mxd = 0; // 풀 순서: 몸 → head0 → head0f → head1 …
  const [, , b0, bn] = MR[0]; for (let o = 0; o < bn; o += 3) { E.mtg(V, (b0 + o) * 10, 0, 0, Dm); for (let t = 0; t < NM; t++)for (let c = 0; c < 3; c++)mxd = Math.max(mxd, Math.abs(mp[t].array[o * 3 + c] - Dm[t * 3 + c])); }
  ok(mxd < 1e-6, `geometry morph attributes == mtg() (body vertices, f32): max ${mxd.toExponential(2)}`); }

G.Q = LV[1]; P3.data3().build(1); const E1 = P3.data3(), V1 = E1.V, M1 = E1.MR, H1 = E1.HD; // ── 4. 스키닝: three 공식 (bindMatrixInverse · Σ wᵢ·boneMatrix[i] · bindMatrix · p, 뼈 행렬 = PAL 행) == 예전 PAL 경로 mix(pal[a]·p, pal[b]·p, w) ──
const poses = ['stand', 'walk', 'run', 'aim', 'fire', 'crouch', 'sit', 'kneel', 'dead', 'handsup', 'salute', 'cower'], guns = ['k2c1', 'akm', 'k5', 0, 'knife', 'radio', 'rpg7', 'm134'];
for (let i = 0; i < 12; i++) P3.add(KN[i % 8], { seed: 11 + i * 7, p: [(i % 4) * 1.3 - 2, 0, Math.floor(i / 4) * 1.5 + 2], yaw: i * .7, pose: poses[i], gun: guns[i % 8], aim: [0, 1.4, -6], look: [0, 1.6, -4], talk: i % 3 === 0 ? 1 : 0 });
P3.props.push({ id: 'k2c1', M: [0, 0, 1, 0, 1, 0, 0, 0, 0, -1, 0, 0, 1, .035, 3, 1], vis: true, _arms: 1 });
P3.fp.on = 1; P3.fp.gun = 'k2c1'; P3.fp.aim = .6;
for (let f = 0; f < 40; f++) { G.time += 1 / 30; G.dt = 1 / 30; G.frame++; G.mods.people.prepare(); }
ok(G.errors.length === 0 && P3.list.every(p => p._ok), 'prepare x40 (12 people · 1 floor prop · first person) without renderer: errors ' + JSON.stringify(G.errors));
const E2 = P3.data3(), nsl = E2.n, R2 = E2.RS; ok(nsl === 14 && R2[12].kind === 'prop' && R2[13].fp === 1 && R2.slice(0, 12).every((r, i) => r.P === P3.list[i]), `slot records: ${nsl} slots (persons 0–11 · prop 12 · first person 13) · kinds ${R2.slice(0, nsl).map(r => r.kind).join(',')}`);
const bundles = [[0, 0, 0], [H1, 1, 0], [H1 + 1, 1, 0], [H1 + 2, 1, 0], [H1 + 3, 1, 1]];
let nS = 0, sk = 0, skS = 0, wsum = 0, idxOK = true;
const SI0 = new Uint16Array(4e4), SW0 = new Float32Array(4e4), SI1 = new Uint16Array(4e4), SW1 = new Float32Array(4e4);
for (const [k] of bundles) {
  const [t0, tn, v0, vn] = M1[k]; E1.smw(v0, vn, t0, t0 + tn, 0, SI0, SW0, 0); E1.smw(v0, vn, t0, t0 + tn, .5, SI1, SW1, 0);
  for (let v = 0; v < vn; v++) { let s = 0; for (let j = 0; j < 4; j++) { s += SW1[v * 4 + j]; if (SI1[v * 4 + j] > 17) idxOK = false; } wsum = Math.max(wsum, Math.abs(s - 1)); }
  for (let q = 0; q < 200; q++) {
    const v = Math.floor(rng() * vn), i = (v0 + v) * 10, sl = Math.floor(rng() * 12), p = [V1[i], V1[i + 1], V1[i + 2], 1], pal = j => (sl * NB + j) * 16;
    const mv = (o, x) => [0, 1, 2].map(r => PAL[o + r] * x[0] + PAL[o + 4 + r] * x[1] + PAL[o + 8 + r] * x[2] + PAL[o + 12 + r] * x[3]);
    const A = mv(pal(V1[i + 6]), p), B = mv(pal(V1[i + 7]), p), w = V1[i + 8], old = [0, 1, 2].map(c => A[c] * (1 - w) + B[c] * w);
    const three = (SI, SW) => { const o = [0, 0, 0]; for (let j = 0; j < 4; j++) { const q3 = mv(pal(SI[v * 4 + j]), p); for (let c = 0; c < 3; c++)o[c] += SW[v * 4 + j] * q3[c]; } return o; }; // bindMatrix = bindMatrixInverse = I
    const n0 = three(SI0, SW0), n1 = three(SI1, SW1); nS++; for (let c = 0; c < 3; c++) { sk = Math.max(sk, Math.abs(n0[c] - old[c])); skS = Math.max(skS, Math.abs(n1[c] - old[c])); }
  }
}
ok(nS === 1000 && sk < 1e-5, `skinning of ${nS} sample vertices (12 posed people): three formula with the 2-bone weights == old PAL path, max ${sk.toExponential(2)} m`);
ok(idxOK && wsum < 1e-6, `smoothed 4-influence weights: indices ≤ 17, Σw = 1 (max dev ${wsum.toExponential(1)}) · one Laplacian pass moves skinned vertices by ≤ ${(skS * 100).toFixed(1)} cm vs the old 2-bone path (softer shoulders/elbows)`);

if (has3) { // ── 5. 칸 → three 메시 (렌더러 없이: init · prepare · sync) ──
  const T = ctx.THREE3; G.scene = new T.Scene(); G.camera = new T.PerspectiveCamera(50, 16 / 9, .1, 3000); G.camera.position.set(0, 1.6, -3.2); G.camera.lookAt(0, 1.2, 0); G.camera.updateProjectionMatrix();
  const warm = []; G.warm = o => { warm.push(o); return o; }; G.Q = LV[2];
  G.mods.people.init(); G.mods.people.onQuality(G.Q); const R = P3.rend;
  const MSI = P3.data3().MS; ok(!!R && R.slots.length === 128 && MSI.length === 128 && MSI.every(q => q.m.isSkinnedMesh && q.g.isMesh && q.a.isMesh && q.m.parent === R.group && !q.P) && R.slots.every(r => r.mesh === null && r.ms === -1) && R.group.parent === G.scene, 'init: rend · 128 mesh sets (SkinnedMesh + gun Mesh + aux Mesh) under G.scene · slot records free (mesh null) · ' + warm.length + ' warm instances (' + warm.map(w => w.name.slice(12)).join(' ') + ')');
  for (let f = 0; f < 3; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); }
  const E3 = P3.data3(), RS = R.slots, m0 = RS[0].mesh, X = new T.Matrix4(), q = new T.Vector3();
  const vis = RS.slice(0, E3.n).filter(r => r.vis).length, hidden = RS.slice(E3.n).every(r => !r.mesh && !r.vis && r.ms === -1) && E3.MS.every(q => q.P || !q.m.visible && !q.g.visible && !q.a.visible) && RS.slice(0, E3.n).every(r => r.ms >= 0 && E3.MS[r.ms].P === r.P && r.mesh === E3.MS[r.ms].m);
  ok(G.errors.length === 0 && vis > 0 && hidden, `prepare + sync: ${vis}/${E3.n} slots visible (manual sphere cull) · unused slots hidden · errors ${JSON.stringify(G.errors)}`);
  const s0 = 0, inf0 = new Array(NM).fill(0); E3.inf(inf0, s0);
  ok(m0.geometry === E3.PG[RS[0].hl * 2 + RS[0].fe] && m0.morphTargetInfluences.every((v, i) => Math.abs(v - inf0[i]) < 1e-7) && m0.userData.mask === E3.msk(s0) && m0.bindMatrix.equals(new T.Matrix4()),
    `slot 0 (${RS[0].kind}, head LOD ${RS[0].hl}): combo geometry · morph influences [${inf0.map(v => +v.toFixed(3)).join(',')}] · mask ${m0.userData.mask} · bindMatrix = I`);
  m0.skeleton.update(); let bm = 0; for (let k = 0; k < 288; k++)bm = Math.max(bm, Math.abs(m0.skeleton.boneMatrices[k] - PAL[k]));
  const g1 = RS.find(r => r.gun && r.gun.visible), gm = g1 && g1.gun.matrixWorld.elements.every((v, k) => Math.abs(v - PAL[(g1.slot * NB + 17) * 16 + k]) < 1e-7);
  R.bone(P3.list[0], 0, X); q.setFromMatrixPosition(X); const j0 = P3.list[0]._j;
  ok(bm < 1e-7 && gm && Math.hypot(q.x - j0[0], q.y - j0[1], q.z - j0[2]) < 1e-5 && R.bone(P3.fp, 17, X) === X, `skeleton.update copies PAL rows 0..17 · gun matrixWorld = PAL 17 · bone(P,0) = pelvis world (${q.toArray().map(v => v.toFixed(3))}) · bone(fp,17)`);
  const fpr = RS[E3.n - 1], prr = RS[E3.n - 2];
  ok(fpr.fp === 1 && fpr.mesh.visible && fpr.mesh.material.side === T.DoubleSide && !!fpr.mesh.material.vertexNode && !fpr.mesh.castShadow && fpr.mesh.userData.mask === (E3.msk(E3.n - 1) & ~32) && (E3.msk(E3.n - 1) & 32) !== 0 && (fpr.mesh.userData.mask & PART.torso) === 0 && prr.kind === 'prop' && !prr.mesh.visible && prr.gun.visible,
    'first person: DoubleSide · vertexNode (depth compression) · no shadow · mask hides torso/head/legs · floor prop = weapon mesh only');
  R.gunFn = () => true; R.maskFn = (P, r, k) => k & ~PART.plate; G.mods.people.prepare(); ok(RS.every(r => !r.gun || !r.gun.visible) && (RS[0].mesh.userData.mask & PART.plate) === 0, 'hooks: rend.gunFn hides the loft gun · rend.maskFn clears part bits'); R.gunFn = R.maskFn = null;
  ok(['body+head0', 'body+head2f', 'nk', 'nkf', 'scope', 'knife', 'radio', 'k2c1', 'k2c1:lod', 'akm'].every(k => R.geo(k) && R.geo(k).isBufferGeometry) && R.geo('nkf') === E3.PG[3] && R.geo('nope') === null && R.geo('rok') === E3.PG[2] && R.geo('rok', 1) === E3.PG[0] && R.geo('nkf', 1) === E3.PG[1] && R.geo('k2c1', 1) === R.geo('k2c1:lod') && R.geo('k2c1', 1) !== R.geo('k2c1') && R.geo('k2c1', 0) === R.geo('k2c1'), 'rend.geo(name) and geo(kind, lo) / geo(gunId, lo): person combos (lo → body+head0), kinds, weapon bundles');
  { // lod 1 = 먼 사람만 (등급 ≤ 4 · 40 m 밖) — 화면 크기 머리 LOD 0 은 lod 0 그대로
    G.Q = { level: 2, tier: 4, peopleShadowM: 25 }; const far = P3.list[3], fp0 = far.p.slice(); far.p = [0, 0, 70]; for (let f = 0; f < 2; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); }
    const rs = R.slots.slice(0, P3.data3().n).filter(r => !r.fp && r.kind !== 'prop'), rf = rs.find(r => r.P === far), near0 = rs.filter(r => r !== rf && r.hl === 0);
    const okT4 = rf && rf.lod === 1 && rf.hl === 0 && near0.length > 0 && near0.every(r => r.lod === 0 && r.d < 40) && rs.filter(r => r !== rf).every(r => r.lod === 0); const fd = rf ? rf.d.toFixed(0) : '?', fl = rf ? rf.lod : '?';
    G.Q = LV[2]; for (let f = 0; f < 2; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); } const okT7 = R.slots.slice(0, P3.data3().n).every(r => r.lod === 0);
    far.p = fp0; for (let f = 0; f < 2; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); }
    ok(okT4 && okT7, `slot lod: 1 only beyond 40 m on tier ≤ 4 (far person d ${fd} m → lod ${fl}) · ${near0.length} near people with head LOD 0 keep lod 0 · tier 7: all lod 0`);
  }
  { // 메시 묶음은 주인을 따라감 (앞 사람이 빠져 칸이 밀려도) · 새 주인 / 다시 보임 → 이전 뼈 행렬 = 지금
    const rsN = () => R.slots.slice(0, P3.data3().n), before = new Map(rsN().map(r => [r.P, r.mesh])), gb = new Map(rsN().map(r => [r.P, r.gun])), P0 = P3.list[0];
    P0.vis = false; G.time += 1 / 30; G.frame++; G.mods.people.prepare(); const E5 = P3.data3(), rs1 = rsN();
    const kept = rs1.every(r => before.get(r.P) === r.mesh && gb.get(r.P) === r.gun) && rs1[0].P === P3.list[1] && rs1[0].mesh === before.get(P3.list[1]);
    const freed = E5.MS.find(q => q.m === before.get(P0)), hid = freed && !freed.P && !freed.m.visible && !freed.g.visible && !freed.a.visible;
    let skOK = true; for (const r of rs1) if (r.mesh.visible) { const sk2 = r.mesh.skeleton; sk2.update(); for (let k = 0; k < 288; k++) if (Math.abs(sk2.boneMatrices[k] - PAL[r.slot * NB * 16 + k]) > 1e-7) { skOK = false; break; } }
    const pv = []; for (const r of rs1) if (r.mesh.visible) pv.push([r, r.mesh.skeleton.boneMatrices.slice()]); for (const [r] of pv) for (let k = 0; k < 288; k++) r.mesh.skeleton.boneMatrices[k] = -7;
    P0.vis = true; G.time += 1 / 30; G.frame++; G.mods.people.prepare(); const r0 = R.slots[0], rs2 = rsN();
    let reset = r0.P === P0 && r0.mesh && r0.mesh.visible; if (reset) for (let k = 0; k < 288; k++) if (Math.abs(r0.mesh.skeleton.boneMatrices[k] - PAL[k]) > 1e-7) { reset = false; break; }
    const others = rs2.filter(r => r.P !== P0).every(r => before.get(r.P) === r.mesh) && pv.filter(([r]) => r.P !== P0 && r.mesh.visible).every(([r]) => r.mesh.skeleton.boneMatrices[0] === -7);
    ok(kept && hid && skOK && reset && others, `mesh sets follow their owner: hiding person 0 shifts ${rs1.length} slots but every person keeps its SkinnedMesh + gun (TRAA previous bones / matrix stay its own) · freed set hidden · skeleton.update reads the owner's current slot · a new owner's previous bones = current (no ghost), the others are untouched`);
  }
  { // pmat3 가 사람 init 뒤에 옴 → onQuality 에서 재질을 다시 만듦 (예열 메시는 다시 씀)
    const made = {}, n0 = warm.length, w0 = P3.data3().WM.size + P3.data3().WF.length; G.pmat3 = { make: (k, o) => made[k + o.fp + o.lod] || (made[k + o.fp + o.lod] = Object.assign(new T.MeshStandardNodeMaterial(), { name: 'pm3:' + k + o.fp + o.lod })) };
    G.mods.people.onQuality(G.Q); const n1 = warm.length; G.mods.people.onQuality(G.Q); const n2 = warm.length; G.time += 1 / 30; G.frame++; G.mods.people.prepare();
    const E6 = P3.data3(), wl = [...E6.WM.values(), ...E6.WF], pm3 = m => m && /^pm3:/.test(m.name);
    const okM = wl.every(w => pm3(w.material)) && E6.WM.size === 36 && R.slots.some(r => r.mesh && r.mesh.visible) && R.slots.filter(r => r.mesh && r.vis).every(r => (!r.mesh.visible || pm3(r.mesh.material)) && (!r.gun.visible || pm3(r.gun.material))) && [...E6.WM.keys()].every(m => m.positionNode === P3.posNode(/^pm3:prop/.test(m.name) ? 'prop' : 'rok'));
    ok(okM && n1 - n0 === 36 - w0 && n2 === n1, `late G.pmat3: onQuality re-makes every material (36 kind × fp × lod variants, positionNode set) · slot meshes switch to them · ${n1 - n0} new warm instances (${w0} re-used) · a second onQuality adds none`);
    delete G.pmat3; G.mods.people.onQuality(G.Q); G.time += 1 / 30; G.frame++; G.mods.people.prepare(); ok(R.slots.filter(r => r.mesh && r.mesh.visible).every(r => /^people:fb-/.test(r.mesh.material.name)) && [...P3.data3().WM.keys()].every(m => /^people:fb-/.test(m.name)) && warm.length === n2, 'G.pmat3 removed → back to the fallback materials without new warm instances');
  }
  const pn = P3.posNode('rok'), pw = P3.posNode('prop'); ok(pn && pn.isNode && pw && pw.isNode && pn !== pw && P3.fpNode && P3.fpNode.isNode, 'TSL nodes: posNode(person) · posNode(prop) (mask + gx) · fpNode');
  const nObj = (() => { let c = 0; G.scene.traverse(() => c++); return c; })(); for (let f = 0; f < 20; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); } let c2 = 0; G.scene.traverse(() => c2++);
  ok(c2 === nObj && G.errors.length === 0, `no Object3D created per frame (${nObj} objects before and after 20 frames)`);
}

if (has3 && !REAL) { // ── 6. P10c: 사실적인 사람 (A5 계약 glb) — 로프트로 만든 계약 glb (양자화 int16 + IBM·Dq · 뼈 순서 섞음) → GLTFLoader → 엔진 바인드 공간 · PAL 뼈 · 모프 · 이름 있는 얼굴 · 머리카락 · 로프트 나머지 ──
  const T = ctx.THREE3, E7 = P3.data3(), perm = [3, 0, 17, 5, 1, 2, 4, 9, 6, 7, 8, 10, 12, 11, 13, 16, 14, 15], files = c3glbs(E7, { q: 1, perm }), RES = {};
  const parse = b => new Promise((res, rej) => { const u = new (vm.runInContext('Uint8Array', ctx))(b.length); u.set(b); new T.GLTFLoader().parse(u.buffer, '', res, rej); }); // ArrayBuffer of the vm realm (GLTFLoader tests instanceof)
  (async () => {
    for (const [n, b] of Object.entries(files)) { const g = await parse(b), sc = g.scene; sc.updateMatrixWorld(true); const nodes = new Map(); sc.traverse(o => { for (const k of [o.name, o.userData && o.userData.name]) if (k && !nodes.has(k)) nodes.set(k, o); }); RES['common/' + n] = { name: 'common/' + n, scene: sc, nodes }; }
    ok(Object.keys(RES).length === 9, `contract test glbs parsed by GLTFLoader (KHR_mesh_quantization int16 positions, IBM·Dq, joints in a shuffled order): ${Object.keys(RES).map(k => k.slice(7) + ' ' + (files[k.slice(7)].length >> 10) + ' KiB').join(' · ')}`);
    let nl = 0; G.assets = { has: n => !!RES[n], load: ns => { nl++; return Promise.resolve(ns.map(n => RES[n] || null)); } };
    vm.runInContext(rd('mod_pmat3.js'), ctx, { filename: 'mod_pmat3.js' }); G.mods.pmat3.init();
    const C3 = () => P3.data3().C3; P3.clear(); P3.props.length = 0; P3.fp.on = 0;
    const R = P3.rend; G.Q = { level: 2, tier: 7, peopleShadowM: 60 }; G.mods.people.init(); await Promise.resolve(); await new Promise(r => setTimeout(r, 0));
    const c = C3(), st = c.st; ok(c.ok && st.bad.length === 0 && st.skip.length === 0 && Object.keys(c.K).length === 8 && c.GM.length === 4 && c.GF.length === 3 && ['short_cap', 'bun', 'minchul', 'okseon'].every(k => c.HR[k]) && c.H.maskcol && c.NC > 0 && P3.data3().MS.every(q => q.c && q.c.length === c.NC),
      `char3 load: ${st.files.length} glbs · ${st.parts} parts · kinds ${Object.keys(c.K).join(',')} · heads ${Object.keys(c.H).join(',')} · ${c.NC} glb holders per mesh set · bad ${JSON.stringify(st.bad.slice(0, 2))} skip ${JSON.stringify(st.skip.slice(0, 2))}`);
    { // 엔진 바인드 공간 (양자화 · IBM 풀기) + 뼈 번호 다시 매김: glb 부품 정점 == 로프트 정점 (같은 매개)
      const body = c.K.rok.b; let dp = 0, di = 0, dw = 0, n = 0;
      const raw0 = c3parts(E7, 0, 0), cat = k => Float32Array.from(raw0.flatMap(q => Array.from(q[k]))), raw = [{ P: cat('P'), SI: cat('SI'), SW: cat('SW') }]; for (let pi = 0; pi < 1; pi++) { const g = body[pi].g, A = g.attributes, rp = raw[pi]; for (let v = 0; v < rp.P.length / 3; v++) { n++; for (let k = 0; k < 3; k++)dp = Math.max(dp, Math.abs(A.position.getComponent(v, k) - rp.P[v * 3 + k])); for (let k = 0; k < 4; k++) { if (A.skinWeight.getComponent(v, k) > 1e-6 && A.skinIndex.getComponent(v, k) !== rp.SI[v * 4 + k]) di++; dw = Math.max(dw, Math.abs(A.skinWeight.getComponent(v, k) - rp.SW[v * 4 + k])); } } }
      ok(n > 1000 && dp < 1e-4 && di === 0 && dw < 1e-6, `glb → engine bind space (parts merged per texture set: ${body.length} geometry): ${n} body vertices == loft bind positions (max ${(dp * 1000).toFixed(3)} mm after int16 dequantisation + IBM·Dq) · skinIndex = bone number from the name bNN_ (shuffled joints: ${di} wrong) · weights Σ 1 (${dw.toExponential(1)})`);
    }
    const poses = ['stand', 'walk', 'aim', 'kneel', 'salute', 'sit', 'handsup', 'dead'], ppl = [];
    const add = (k, o) => { const P = P3.add(k, Object.assign({ p: [(ppl.length % 4) * 1.4 - 2, 0, 2 + Math.floor(ppl.length / 4) * 1.5], yaw: Math.PI, pose: poses[ppl.length % 8], gun: 0, look: [0, 1.6, -3] }, o)); ppl.push(P); return P; };
    const pk = add('rok', { seed: 5, gun: 'k2c1' }), pm = add('mask', { seed: 3 }), pc = add('rok', { seed: 3, hg: 9, pm: 8, vr: 1 }), pf = add('vil', { seed: 207, fem: true }), po = add('nkf', { seed: 71 }), pg = add('nk', { seed: 44 }), pn = add('nko', { seed: 23 }), pcv = add('civ', { seed: 12, fem: false });
    const step = (k = 1) => { for (let f = 0; f < k; f++) { G.time += 1 / 30; G.dt = 1 / 30; G.frame++; G.mods.people.prepare(); } };
    G.camera.position.set(0, 1.6, -3); G.camera.lookAt(0, 1.2, 3); G.camera.updateMatrixWorld(); step(6);
    const RS = R.slots, MS = P3.data3().MS, rec = P => RS.find(r => r.P === P), hol = P => { const q = MS[rec(P).ms]; return q.c.filter(h => h.visible); }, gn = h => h.geometry.name;
    ok(G.errors.length === 0 && ppl.every(P => rec(P) && rec(P).vis && rec(P).c3 === 1), `tier 7: all ${ppl.length} people drawn with glb parts (c3 = 1) · errors ${JSON.stringify(G.errors)}`);
    { const hs = ppl.flatMap(hol), ms = [...new Set(hs.map(h => h.material))], cc = h => { const a = h.geometry.attributes.c3c, s2 = new Set(); for (let v = 0; v < a.count; v += 3)s2.add(a.getX(v)); return [...s2].sort().join(''); };
      ok(ms.every(m => /^pmat3:glbU:/.test(m.name) && m.constructor.type === 'MeshSSSNodeMaterial' && m.colorNode && m.thicknessColorNode && m.sheenNode && m.clearcoatNode && m.positionNode === P3.posNode('rok')) && hs.filter(h => /hair_/.test(gn(h))).every(h => h.material.alphaTest > 0 && h.material.alphaHash) && hs.some(h => /4/.test(cc(h))) && c.W.size >= ms.length,
        `materials: ${ms.length} pmat3.glbU (one per texture set; shading class per vertex c3c: ${[...new Set(hs.map(cc))].join(' ')}) · skin SSS + tone tint (X[0].z) · eye / leather clearcoat · cloth / hair sheen · hair hashed alpha · ${c.W.size} warm instances (G.warm)`); }
    { // PAL → 뼈: 그릇의 스키닝 (three 공식, bindMatrix = I) == 같은 정점을 로프트 경로 (PAL 행 · 같은 가중) 로 스키닝
      const r = rec(pk), h = hol(pk)[0], sk = h.skeleton; sk.update(); let e = 0, n = 0; const raw = c3parts(E7, 0, 0)[0], NV = raw.P.length / 3, A = h.geometry.attributes, o = r.slot * 20 * 16, bm = sk.boneMatrices; let bmd = 0; for (let k = 0; k < 288; k++)bmd = Math.max(bmd, Math.abs(bm[k] - PAL[o + k]));
      const mv = (M, j, p) => [0, 1, 2].map(rr => M[j * 16 + rr] * p[0] + M[j * 16 + 4 + rr] * p[1] + M[j * 16 + 8 + rr] * p[2] + M[j * 16 + 12 + rr]);
      for (let v = 0; v < NV; v += 7) { n++; const p = [0, 1, 2].map(k => A.position.getComponent(v, k)), q = [0, 0, 0], q2 = [0, 0, 0], p2 = [raw.P[v * 3], raw.P[v * 3 + 1], raw.P[v * 3 + 2]]; for (let k = 0; k < 4; k++) { const w = A.skinWeight.getComponent(v, k), a = mv(bm, A.skinIndex.getComponent(v, k), p), w2 = raw.SW[v * 4 + k], b = mv(PAL.subarray(o), raw.SI[v * 4 + k], p2); for (let c2 = 0; c2 < 3; c2++) { q[c2] += w * a[c2]; q2[c2] += w2 * b[c2]; } } e = Math.max(e, Math.hypot(q[0] - q2[0], q[1] - q2[1], q[2] - q2[2])); }
      ok(bmd < 1e-7 && e < 2e-4 && h.bindMatrix.equals(new T.Matrix4()) && h.skeleton === r.mesh.skeleton, `PAL → bones: glb holder skeleton.update copies PAL rows 0..17 of slot ${r.slot} (no retarget math, shared with the loft mesh) · ${n} posed glb vertices == loft PAL skinning of the same bind vertex (max ${(e * 1000).toFixed(3)} mm, pose ${pk.pose})`);
    }
    { // 머리 고르기 · 이름 있는 얼굴 · 머리카락 · 마스크 · 여성 · 로프트 나머지
      const hn = P => hol(P).map(gn).join(' '), bits = P => hol(P).reduce((b, h) => { const a = h.geometry.attributes.part, m = h.userData.mask; for (let v = 0; v < a.count; v += 5) if ((a.getX(v) & (65535 - m)) === 0) b |= a.getX(v); return b; }, 0);
      const okN = /head_changwon/.test(hn(pk)) && (bits(pk) & 1092) === 64 && /head_maskcol/.test(hn(pm)) && !/hair_/.test(hn(pm)) && /head_minsu/.test(hn(pc)) && /hair_minsu/.test(hn(pc)) && /head_okseon/.test(hn(po)) && /head_hyeokmyeong/.test(hn(pn)) && /head_m\d/.test(hn(pg)) && /head_m\d/.test(hn(pcv));
      ok(okN, `heads: 박창원 rok:5 → ${hn(pk).match(/head_\w+/)} + hair_short_cap (helmet hg 6) · mask:3 → head_maskcol, no hair · rok:3 vr1 hg9 → head_minsu + hair_minsu · nkf:71 → head_okseon · nko:23 → head_hyeokmyeong · generic nk/civ → ${hn(pg).match(/head_m\d/)} / ${hn(pcv).match(/head_m\d/)} (seed hash)`);
      const rf = rec(pf), rb = rec(pc), rk = rec(pk), rn = rec(pn);
      ok(/body_f/.test(hn(pf)) && (bits(pf) & 4) && /body_v1/.test(hn(pc)) && rk.mesh.visible && rk.mesh.userData.only === (rk.mesh.userData.mask & 897),
        `villager woman: body_f + hair_bun (pm 4) · 김민수 vr 1 → body_v1 + head_minsu · 박창원: loft draws only gear (only = ${rk.mesh.userData.only}: plate + helmet + no loft knee pads)`);
      const rpo = rec(po); ok(!rpo.mesh.visible || (rpo.mesh.userData.only & 32767) !== 0, `nkf officer: loft only for gear (cap 512 → ${rpo.mesh.visible ? 'visible, only ' + rpo.mesh.userData.only : 'hidden'})`);
    }
    { // 모프: X · Y 행 → 계약 이름 (§2)
      const r = rec(pk), o = r.slot * 20 * 16, x = o + 288, y = o + 304, h = hol(pk).find(q => /head_/.test(gn(q))), g = h.geometry, mi = n => g.morphAttributes.position.findIndex(a => a.name === n), w = n => h.morphTargetInfluences[mi(n)];
      const exp = { jawOpen: Math.min(1, Math.max(0, PAL[x + 7])), blink: Math.min(1, Math.max(0, PAL[x + 4])), smile: PAL[y + 14], mouthWide: PAL[y + 10], browUp: PAL[y + 12], browKnit: PAL[y + 13], squint: PAL[y + 15], faceWide: (PAL[x + 10] - .96) / .09, gazeL: Math.max(0, PAL[x + 5]), gazeR: Math.max(0, -PAL[x + 5]), gazeU: Math.max(0, PAL[x + 6]), gazeD: Math.max(0, -PAL[x + 6]) };
      const bad = Object.entries(exp).filter(([k, v]) => Math.abs(w(k) - v) > 1e-6), b = hol(pk)[0], bw = b.morphTargetInfluences.length;
      ok(g.morphAttributes.position.length === 12 && !bad.length && bw === 0, `morphs: ${Object.entries(exp).map(([k, v]) => k + ' ' + (+v.toFixed(3))).join(' · ')} (X[1] eyeClose/gaze/jaw · X[2].z face width · Y[2].z mouth · Y[3] brows/smile/squint) ${bad.length ? 'BAD ' + JSON.stringify(bad) : ''}`);
      pk.talk = 1; step(8); const wj = w('jawOpen'); ok(Math.abs(wj - Math.min(1, Math.max(0, PAL[(rec(pk).slot * 20 + 18) * 16 + 7]))) < 1e-6, `talking: jawOpen follows X[1].w (the CPU half's procedural / G.voice lip-sync jaw) = ${wj.toFixed(3)}`); pk.talk = 0;
    }
    { // 1인칭: arms_fp (깊이 압축 재질 · 그림자 없음) · 로프트 숨김
      P3.fp.on = 1; P3.fp.gun = 'k2c1'; step(2); const r = RS.find(q => q.fp), q = MS[r.ms], hs = q.c.filter(h => h.visible);
      ok(r.c3 === 1 && !r.mesh.visible && hs.length > 0 && hs.every(h => /arms_fp/.test(gn(h)) && h.material.side === T.DoubleSide && h.material.vertexNode && !h.castShadow) && r.gun.visible, `first person: ${hs.length} arms_fp parts (DoubleSide · fp depth vertexNode · no shadow) · loft arms hidden · gun kept`);
      P3.fp.on = 0; step(1);
    }
    { // 등급 2 · ?char3=0 → 로프트 (glb 그릇 모두 숨김)
      G.Q = { level: 2, tier: 2, peopleShadowM: 25 }; step(2); const t2 = RS.every(r => !r.c3) && MS.every(q => !q.c.some(h => h.visible)) && ppl.every(P => rec(P).mesh.visible && rec(P).mesh.userData.only === 0);
      G.Q = { level: 2, tier: 7, peopleShadowM: 60 }; step(2); const t7 = ppl.every(P => rec(P).c3 === 1);
      ok(t2 && t7, 'tier ≤ 2 → loft only (holders hidden, loft only = 0) · back to tier 7 → glb again (switch is per frame state, no new objects)');
    }
    { // 프레임마다 Three 객체를 만들지 않음 (Object3D · BufferGeometry · Material id 로 확인) · prepare 는 렌더러 없이 동기
      const ids = () => [new T.Object3D().id, new T.BufferGeometry().id, new T.Material().id]; let i0 = ids(); step(30); const i1 = ids();
      ok(i1.every((v, k) => v === i0[k] + 1) && G.errors.length === 0, `no Three object created in 30 prepare frames with 8 glb people (Object3D / BufferGeometry / Material id counters advance only by the probe: ${i0} → ${i1})`);
      pk.seed = 9; step(1); const hn = hol(pk).map(gn).join(' '); ok(/head_jayong/.test(hn), 'changed seed → head choice recomputed (rok:9 → head_jayong)'); pk.seed = 5; step(1);
    }
    const rr = require('child_process').spawnSync(process.execPath, [__filename, '--real', ...(arg('--three') ? ['--three', arg('--three')] : [])], { encoding: 'utf8', maxBuffer: 1 << 26 }), ro = (rr.stdout || '') + (rr.stderr || ''), rl = ro.split('\n'), ri = rl.findIndex(l => /^── 7\./.test(l));
    for (const l of ri >= 0 ? rl.slice(ri) : rl) if (l && !/verify_people3/.test(l)) { console.log(l); if (/^FAIL/.test(l)) fails++; } if (rr.status !== 0 && !fails) fails++;
    console.log(fails ? `FAIL verify_people3 (${fails})` : 'PASS verify_people3'); process.exit(fails ? 1 : 0);
  })().catch(e => { console.log('FAIL char3 ' + (e.stack || e)); process.exit(1); });
}

if (has3 && REAL) { // ── 7. P10c: the real A5 glbs (source/assets/glb/common/char_*.glb, meshopt) → GLTFLoader → C3 · who gets glb · materials · no per-frame objects ──
  console.log('── 7. real A5 glbs ──');
  const T = ctx.THREE3, GD = path.join(D, 'assets/glb/common'), RES = {}, names = ['rok', 'mask', 'nk', 'civ', 'nko', 'nkf', 'vil', 'suit'].map(k => 'char_' + k).concat(['char_heads', 'char_heads_skw', 'char_heads_tkw']).filter(n => fs.existsSync(path.join(GD, n + '.glb')));
  (async () => {
    await T.MeshoptDecoder.ready; const ld = new T.GLTFLoader(); ld.setMeshoptDecoder(T.MeshoptDecoder);
    const parse = b => new Promise((res, rej) => { const u = new (vm.runInContext('Uint8Array', ctx))(b.length); u.set(b); ld.parse(u.buffer, '', res, rej); });
    const noTex = b => { const jl = b.readUInt32LE(12), js = JSON.parse(b.slice(20, 20 + jl).toString('utf8')), rm = o => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { if (/Texture$/.test(k) && o[k] && o[k].index != null) delete o[k]; else rm(o[k]); } }; // Node has no image decoder: drop images / textures (material names and factors stay)
      (js.materials || []).forEach(m => { const t = [], w = o => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { if (/Texture$/.test(k) && o[k] && o[k].index != null) t.push(k + ':' + o[k].index); else w(o[k]); } }; w(m); m.extras = Object.assign({}, m.extras, { tex: t }); }); delete js.images; delete js.textures; delete js.samplers; rm(js.materials); let J8 = Buffer.from(JSON.stringify(js)); J8 = Buffer.concat([J8, Buffer.alloc((4 - J8.length % 4) % 4, 32)]); const rest = b.slice(20 + jl), h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + J8.length + rest.length, 8); h.writeUInt32LE(J8.length, 12); h.write('JSON', 16); return Buffer.concat([h, J8, rest]); };
    for (const n of names) { const g = await parse(noTex(fs.readFileSync(path.join(GD, n + '.glb')))), sc = g.scene; sc.updateMatrixWorld(true); const nodes = new Map(), FT = {}; sc.traverse(o => { for (const k of [o.name, o.userData && o.userData.name]) if (k && !nodes.has(k)) nodes.set(k, o); for (const m of o.material ? [].concat(o.material) : []) for (const e of (m.userData.tex || [])) { const [k, i] = e.split(':'), f = FT[i] || (FT[i] = new T.Texture()), mk = { baseColorTexture: 'map', normalTexture: 'normalMap', metallicRoughnessTexture: 'roughnessMap' }[k]; if (mk) m[mk] = f; } }); RES['common/' + n] = { name: 'common/' + n, scene: sc, nodes }; } // fake shared textures by glTF index (texture-set grouping as in the browser)
    G.assets = { has: n => !!RES[n], load: ns => Promise.resolve(ns.map(n => RES[n] || null)) };
    vm.runInContext(rd('mod_pmat3.js'), ctx, { filename: 'mod_pmat3.js' }); G.mods.pmat3.init();
    P3.clear(); P3.props.length = 0; P3.fp.on = 0; const R = P3.rend; G.Q = { level: 2, tier: 7, peopleShadowM: 60 }; G.mods.people.init(); await P3.data3().C3.ld; await new Promise(r => setTimeout(r, 0));
    if (process.env.P10C_DUMP) { const C = P3.data3().C3, vc = L => L ? L.map(p => p.g.attributes.position.count + '/' + p.nmc + '/' + (p.src && p.src.name)).join(',') : '-'; for (const k in C.K) console.log('K', k, 'b', vc(C.K[k].b), 'b1', vc(C.K[k].b1), 'kp', vc(C.K[k].kp), 'hol', vc(C.K[k].hol), 'ep', vc(C.K[k].ep), 'fp', vc(C.K[k].fp)); for (const h in C.H) console.log('H', h, vc(C.H[h].l0), '|', vc(C.H[h].l1)); for (const h in C.HR) console.log('HR', h, vc(C.HR[h])); }
    const c = P3.data3().C3, st = c.st, kinds = Object.keys(c.K).sort().join(','), heads = Object.keys(c.H).sort().join(',');
    ok(c.ok && st.bad.length === 0 && st.skip.length === 0 && ['nk', 'nkf', 'nko', 'rok', 'suit'].every(k => c.K[k]) && c.GM.length >= 4 && c.GF.length >= 3 && c.H.minsu && c.H.seonok && c.HR.short_cap && c.HR.bun && c.K.rok.v[1] && c.K.rok.v[3] && c.K.nkf.v[2] && c.K.rok.fp && c.K.rok.fv[1] && G.errors.length === 0,
      `A5 load: ${names.join(' ')} → ${st.parts} parts · kinds ${kinds} · heads ${heads} · hair ${Object.keys(c.HR).sort().join(',')} · variants rok v${Object.keys(c.K.rok.v)} nkf v${Object.keys(c.K.nkf.v)} · arms_fp rok (+v${Object.keys(c.K.rok.fv)}) · bad ${JSON.stringify(st.bad.slice(0, 3))} skip ${JSON.stringify(st.skip.slice(0, 3))} errors ${JSON.stringify(G.errors.slice(0, 2))}`);
    let bb = 0, bw = 0, nv = 0; for (const p of c.parts) { const A = p.g.attributes, bs = p.g.boundingSphere; nv += A.position.count; if (!(bs.center.y > -.1 && bs.center.y < 1.9 && bs.radius < 1.3)) bb++; for (let v = 0; v < A.position.count; v++) { let w = 0; for (let k = 0; k < 4; k++) { w += A.skinWeight.getComponent(v, k); if (A.skinIndex.getComponent(v, k) > 16) bw++; } if (Math.abs(w - 1) > 1e-4) bw++; } }
    ok(!bb && !bw, `A5 parts in engine bind space: ${c.parts.length} parts · ${nv} vertices · bounding spheres inside the body (${bb} off) · skinIndex ≤ 16, Σw = 1 (${bw} bad)`);
    const add = (k, o) => P3.add(k, Object.assign({ p: [0, 0, 3], yaw: Math.PI, pose: 'stand', gun: 0, look: [0, 1.6, -3] }, o)), ppl = {};
    Object.assign(ppl, { rok: add('rok', { seed: 41, gun: 'k2c1', p: [-2, 0, 3] }), minsu: add('rok', { seed: 3, hg: 9, pm: 8, vr: 1, gun: 'pistol', p: [-1, 0, 3] }), seonok: add('nkf', { seed: 73, vr: 2, p: [0, 0, 3] }), nk: add('nk', { seed: 44, gun: 'ak', p: [1, 0, 3] }), nko: add('nko', { seed: 31, p: [2, 0, 3] }), nkf: add('nkf', { seed: 75, p: [-2, 0, 4.5] }), suit: add('suit', { seed: 21, p: [-1, 0, 4.5] }), sdt: add('rok', { seed: 43, vr: 3, p: [0, 0, 4.5] }),
      changwon: add('rok', { seed: 5, p: [1, 0, 4.5] }), mask: add('mask', { seed: 3, p: [2, 0, 4.5] }), civ: add('civ', { seed: 12, p: [-2, 0, 6] }), vil: add('vil', { seed: 207, fem: true, p: [-1, 0, 6] }), rokf: add('rok', { seed: 45, fem: true, p: [0, 0, 6] }) });
    const step = (k = 1) => { for (let f = 0; f < k; f++) { G.time += 1 / 30; G.dt = 1 / 30; G.frame++; G.mods.people.prepare(); } };
    G.camera.position.set(0, 1.6, -3); G.camera.lookAt(0, 1.2, 3); G.camera.updateMatrixWorld(); step(6);
    const RS = R.slots, MS = P3.data3().MS, rec = P => RS.find(r => r.P === P), hn = P => { const r = rec(P); return r && r.ms >= 0 ? MS[r.ms].c.filter(h => h.visible).map(h => h.geometry.name.replace('char3:', '')).join(' ') : ''; };
    if (process.env.P10C_DUMP) { const C = P3.data3().C3; console.log('NC', C.NC, Object.entries(C.H).map(([k, h]) => k + ':' + (h.hr ? h.hr.map(p => p.g.name + '/' + p.bits + '/' + p.base).join('+') : '-')).join(' ')); }
    const gl = ['rok', 'minsu', 'seonok', 'nk', 'nko', 'nkf', 'suit', 'sdt'], lf = ['changwon', 'mask', 'civ', 'vil', 'rokf'];
    ok(gl.every(k => rec(ppl[k]).c3 === 1) && lf.every(k => rec(ppl[k]).c3 === 0 && rec(ppl[k]).mesh.visible && rec(ppl[k]).mesh.userData.only === 0 && !hn(ppl[k])) && G.errors.length === 0,
      `tier 7 glb people: ${gl.map(k => k + ' [' + hn(ppl[k]) + ']').join(' · ')} errors ${JSON.stringify(G.errors.slice(0, 2)).slice(0, 400)} — loft (A5 has no body / named head yet): ${lf.map(k => k + ' ' + (rec(ppl[k]).c3 ? 'GLB' : 'loft')).join(' · ')}`);
    const bits = P => MS[rec(P).ms].c.filter(h => h.visible).reduce((b, h) => { const a = h.geometry.attributes.part, m = h.userData.mask; for (let v = 0; v < a.count; v += 7) if ((a.getX(v) & (65535 - m)) === 0) b |= a.getX(v); return b; }, 0), dr = P => MS[rec(P).ms].c.filter(h => h.visible).length;
    ok(/body_v1/.test(hn(ppl.minsu)) && /head_minsu/.test(hn(ppl.minsu)) && (bits(ppl.minsu) & 8) && !(bits(ppl.rok) & 8) && /body_v2/.test(hn(ppl.seonok)) && (bits(ppl.seonok) & 1092) === 4 && gl.every(k => dr(ppl[k]) <= 4) && /head_seonok/.test(hn(ppl.seonok)) && /body_v3/.test(hn(ppl.sdt)) && /head_[mf]\d/.test(hn(ppl.nk)),
      `named: 김민수 [${hn(ppl.minsu)}] (holster bit 8 drawn) · 고선옥 [${hn(ppl.seonok)}] (hair under the officer cap = bun 4 only, no short-cap band: bits ${bits(ppl.seonok) & 1092}) · SDT vr 3 [${hn(ppl.sdt)}] · holders per person ${gl.map(k => dr(ppl[k])).join(',')} (body · head · hair, + a separate holster group when its texture differs)`);
    const mats = new Map(); for (const k of gl) for (const h of MS[rec(ppl[k]).ms].c) if (h.visible) mats.set(h.material.name, h.material); const hs = gl.flatMap(k => MS[rec(ppl[k]).ms].c.filter(h => h.visible && /head_|hair_/.test(h.geometry.name)));
    ok(mats.size >= 8 && [...mats.values()].every(m => /^pmat3:glbU:/.test(m.name) && m.positionNode === P3.posNode('rok') && m.constructor.type === 'MeshSSSNodeMaterial' && m.sheenNode && m.clearcoatNode && m.thicknessColorNode) && hs.filter(h => /hair_/.test(h.geometry.name)).every(h => h.material.alphaTest > 0 && h.material.alphaHash && h.material.side === T.DoubleSide) && hs.length >= 14,
      `materials: one pmat3.glbU per texture set (class per vertex c3c: cloth sheen · leather / eye clearcoat · skin SSS + tone) · ${mats.size} materials for ${gl.length} people: ${[...mats.keys()].map(n => n.slice(11)).join(' ')}`);
    P3.fp.on = 1; P3.fp.gun = 'k2c1'; Object.assign(P3.fp, { kind: 'rok', hg: 9, pm: 8, vr: 1 }); step(2); const rf = RS.find(q => q.fp && q.mesh), fpn = rf && rf.ms >= 0 ? MS[rf.ms].c.filter(h => h.visible).map(h => h.geometry.name).join(' ') : '', rfc = rf ? rf.c3 : -1, rfv = !!(rf && rf.mesh && rf.mesh.visible); P3.fp.on = 0; step(1);
    ok(rfc === 1 && /arms_fp_v1/.test(fpn) && !rfv, `first person (김민수 vr 1): ${rfc === 1 ? fpn : 'loft arms'} (loft arms hidden: ${!rfv})`);
    G.Q = { level: 2, tier: 2, peopleShadowM: 25 }; step(2); const t2 = Object.values(ppl).every(P => !rec(P).c3); G.Q = { level: 2, tier: 7, peopleShadowM: 60 }; step(2);
    const ids = () => [new T.Object3D().id, new T.BufferGeometry().id, new T.Material().id]; const i0 = ids(); step(30); const i1 = ids();
    ok(t2 && i1.every((v, k) => v === i0[k] + 1) && G.errors.length === 0, `tier 2 → all loft · no Three object created in 30 prepare frames with ${Object.keys(ppl).length} people (${i0} → ${i1})`);
    console.log(fails ? `FAIL verify_people3 (${fails})` : 'PASS verify_people3'); process.exit(fails ? 1 : 0);
  })().catch(e => { console.log('FAIL A5 ' + (e.stack || e)); process.exit(1); });
}

if (!has3) { console.log(fails ? `FAIL verify_people3 (${fails})` : 'PASS verify_people3'); process.exit(fails ? 1 : 0); }
