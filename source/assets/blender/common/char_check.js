'use strict'; // A5 characters (PEOPLE3.md): node source/assets/blender/common/char_check.js [--make char_rok ...] [--nobake] [--turntable] [--keep] — validate every common/char_*.glb (bone names · order · inverse binds = T(−J) ±0.5 mm · rest pose · morph names · per-node triangle budgets) · --make = build through Blender (h) + skin-safe optimise + sidecar
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { spawnSync } = require('child_process');
const HERE = __dirname, A = path.join(HERE, '..', '..'), REPO = path.join(A, '..', '..'), GLB = path.join(A, 'glb', 'common'), S = process.env.S || path.join(os.tmpdir(), 'skw3');
const MK = require(path.join(A, 'make.js')); // P04 make.js (read only): readGlb · glbStats · header · gtIO
const J = [[0, .93, 0], [0, 1.05, 0], [0, 1.24, 0], [0, 1.49, 0], [0, 1.57, .005], [.172, 1.42, 0], [.172, 1.13, 0], [.172, .87, 0], [-.172, 1.42, 0], [-.172, 1.13, 0], [-.172, .87, 0], [.09, .93, 0], [.09, .5, 0], [.09, .09, 0], [-.09, .93, 0], [-.09, .5, 0], [-.09, .09, 0], [0, 0, 0]]; // mod_people.js J
const BONES = ['b00_pelvis', 'b01_waist', 'b02_chest', 'b03_neck', 'b04_head', 'b05_l_shoulder', 'b06_l_elbow', 'b07_l_wrist', 'b08_r_shoulder', 'b09_r_elbow', 'b10_r_wrist', 'b11_l_hip', 'b12_l_knee', 'b13_l_ankle', 'b14_r_hip', 'b15_r_knee', 'b16_r_ankle', 'b17_weapon'];
const MORPHS = ['jawOpen', 'blink', 'smile', 'mouthWide', 'browUp', 'browKnit', 'squint', 'faceWide', 'gazeL', 'gazeR', 'gazeU', 'gazeD'];
const BUDGET = { body: [8000, 18000], body_f: [8000, 18000], body_lod1: [2500, 6500], body_f_lod1: [2500, 6500], arms_fp: [1000, 9000], head: [6000, 14000], head_lod1: [1500, 3600], hair: [200, 6000] }; // PEOPLE3 §2 (after meshopt) · heads incl. eyes · min = not a placeholder
const TOL = .0005;
const a = process.argv.slice(2), has = k => a.includes('--' + k);
let fails = 0, warns = 0; const fail = (id, m) => { fails++; console.log(`FAIL ${id}: ${m}`); }, warn = (id, m) => { warns++; console.log(`WARN ${id}: ${m}`); };

function which(c) { for (const d of (process.env.PATH || '').split(path.delimiter)) { const f = path.join(d, c); if (d && fs.existsSync(f)) return f; } return null; }
function gltfTransform() { for (const f of [process.env.GLTF_TRANSFORM, path.join(REPO, 'tools', 'node_modules', '.bin', 'gltf-transform'), path.join(S, 'node_modules', '.bin', 'gltf-transform'), which('gltf-transform')]) if (f && fs.existsSync(f)) return f; throw new Error('gltf-transform missing'); }
function lib(n) { try { return require(n); } catch (e) { return require(require.resolve(n, { paths: [path.join(path.dirname(fs.realpathSync(gltfTransform())), '..', '..', '..')] })); } }

async function fixSkin(doc) { // joints: rest TRS = translation to J (identity rotation · scale) · IBM = T(−J) · rig / mesh nodes identity (PEOPLE3 §1)
  const root = doc.getRoot(); let n = 0;
  for (const skin of root.listSkins()) {
    const js = skin.listJoints(), names = js.map(j => j.getName());
    if (names.join() !== BONES.join()) throw new Error('joint order ' + names.join());
    const idx = new Map(js.map((j, i) => [j, i]));
    js.forEach((j, i) => { const p = j.getParentNode(), pi = p && idx.has(p) ? idx.get(p) : -1, t = pi < 0 ? J[i] : J[i].map((v, k) => v - J[pi][k]); j.setTranslation(t).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]); });
    const ibm = skin.getInverseBindMatrices(), arr = new Float32Array(js.length * 16);
    js.forEach((j, i) => arr.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -J[i][0], -J[i][1], -J[i][2], 1], i * 16));
    ibm.setArray(arr); skin.setSkeleton(null); n++;
    for (const j of js) { let p = j.getParentNode(); while (p && !idx.has(p)) { p.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]); p = p.getParentNode(); } }
  }
  for (const nd of root.listNodes()) if (nd.getMesh()) nd.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  return n;
}

function truncPositions(doc, bits) { // float positions / morph deltas: keep `bits` mantissa bits (13 → ≤ 0.12 mm at 1–2 m) so meshopt sees zero low bytes — stays FLOAT, IBMs stay T(−J)
  const u = new Uint32Array(1), f = new Float32Array(u.buffer), seen = new Set();
  const tr = (ac, b) => { if (!ac || seen.has(ac) || ac.getComponentType() !== 5126) return; seen.add(ac); const keep = 0xffffffff << (23 - b), a = ac.getArray(); for (let i = 0; i < a.length; i++) { f[0] = a[i]; u[0] = (u[0] + (1 << (22 - b))) & keep; a[i] = f[0]; } ac.setArray(a); };
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { tr(p.getAttribute('POSITION'), bits); for (const t of p.listTargets()) tr(t.getAttribute('POSITION'), Math.min(bits, 7)); } // morph deltas (≤ 2 cm): 7 bits = ≤ 0.1 mm error
}

async function optimizeChar(raw, out, maps) { // like make.js optimize, but positions and morph targets stay float (quantising them would put a dequantisation transform into the IBMs = no longer T(−J))
  const mid = raw.replace(/\.glb$/, '') + '.opt.glb'; tagMaterials(raw); // materials keep their class names through dedup (P10c keys skin / leather / rubber … on them)
  const r = spawnSync(gltfTransform(), ['optimize', raw, mid, '--compress', 'false', '--texture-compress', 'webp', '--texture-size', String(maps), '--simplify', 'false', '--join', 'false', '--flatten', 'false', '--instance', 'false', '--palette', 'false', '--prune', 'false', '--weld', 'false'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('gltf-transform optimize: ' + (r.stderr || r.stdout).slice(-600));
  const { io, MeshoptEncoder } = await MK.gtIO(), F = lib('@gltf-transform/functions'), { Logger } = lib('@gltf-transform/core'), E = lib('@gltf-transform/extensions');
  const doc = await io.read(mid); doc.setLogger(new Logger(Logger.Verbosity.WARN));
  await fixSkin(doc);
  await doc.transform(F.reorder({ encoder: MeshoptEncoder, target: 'size' }), F.quantize({ pattern: /^(NORMAL|TEXCOORD|JOINTS|WEIGHTS)(_\d+)?$/, patternTargets: /^NORMAL$/, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8, normalizeWeights: true }));
  for (const a of doc.getRoot().listAccessors()) if (a.getSparse()) a.setSparse(false); // dense morphs compress far better under meshopt than raw sparse
  shareArms(doc); shareMorphs(doc); shareIndices(doc);
  doc.createExtension(E.EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: E.EXTMeshoptCompression.EncoderMethod.FILTER });
  await doc.transform(F.unpartition());
  await io.write(out, doc); fs.rmSync(mid, { force: true });
  await expPositions(out, 12); // 12 bits ≈ 0.25 mm at 1–2 m
}

function tagMaterials(file) { const b = fs.readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString()); for (const m of j.materials || []) m.extras = Object.assign({}, m.extras, { cls: m.name }); let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const rest = b.slice(20 + jl), hdr = Buffer.alloc(20); hdr.writeUInt32LE(0x46546c67, 0); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(20 + js.length + rest.length, 8); hdr.writeUInt32LE(js.length, 12); hdr.writeUInt32LE(0x4e4f534a, 16); fs.writeFileSync(file, Buffer.concat([hdr, js, rest])); }

function shareIndices(doc) { // look variants (arms_fp_v1 / _v3 …) end up with byte-identical index buffers: keep one
  const seen = new Map(); let n = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const a = p.getIndices(); if (!a) continue; const arr = a.getArray(), k = a.getComponentType() + ':' + crypto.createHash('sha1').update(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength)).digest('hex');
    const s = seen.get(k); if (!s) { seen.set(k, a); continue; } if (s === a) continue;
    p.setIndices(s); n++; if (!a.listParents().some(x => x.propertyType !== 'Root')) a.dispose();
  }
  if (n) console.log('  shareIndices: ' + n + ' index buffers shared');
}

function shareMorphs(doc) { // heads of one sex carry the same morph deltas (char_lib share_morphs): point them at one accessor each
  const ref = new Map(); let n = 0;
  for (const m of doc.getRoot().listMeshes()) m.listPrimitives().forEach((p, pi) => {
    const T = p.listTargets(); if (!T.length) return;
    const key = pi + ':' + p.getAttribute('POSITION').getCount() + ':' + T.length + ':' + Array.from(p.getIndices().getArray().subarray(0, 60)).join(',');
    if (!ref.has(key)) ref.set(key, []);
    const L = ref.get(key);
    T.forEach((t, i) => { const a = t.getAttribute('POSITION'); if (!a) return; const x = a.getArray();
      for (const q of L) { const b = q.listTargets()[i] && q.listTargets()[i].getAttribute('POSITION'); if (!b || a === b) continue; const y = b.getArray(); let d = 0; for (let k = 0; k < x.length && d < 4e-4; k++) d = Math.max(d, Math.abs(x[k] - y[k])); if (d < 4e-4) { t.setAttribute('POSITION', b); if (!a.listParents().some(z => z.propertyType !== 'Root')) a.dispose(); n++; break; } } });
    L.push(p);
  });
  if (n) console.log(`  shareMorphs: ${n} morph targets share their accessors`);
}

function shareArms(doc) { // arms_fp = faces of body: point its primitives at the body's vertex accessors (own index buffer only)
  const root = doc.getRoot(), byName = n => root.listNodes().find(x => x.getName() === n && x.getMesh());
  for (const [fpn, bn] of [['arms_fp', 'body'], ...[1, 2, 3].map(v => ['arms_fp_v' + v, 'body_v' + v])]) {
    const fp = byName(fpn), bd = byName(bn); if (!fp || !bd) continue;
    for (const p of fp.getMesh().listPrimitives()) {
      const keys = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'], key = (pr, i) => keys.map(k => { const a = pr.getAttribute(k), n = a.getElementSize(), arr = a.getArray(); return Array.from(arr.subarray(i * n, i * n + n)).join(','); }).join('|');
      const n = p.getAttribute('POSITION').getCount(); let q = null, remap = null;
      for (const c of bd.getMesh().listPrimitives().filter(x => x.getMaterial() === p.getMaterial())) {
        const map = new Map(); for (let i = 0; i < c.getAttribute('POSITION').getCount(); i++) map.set(key(c, i), i);
        const r = new Uint32Array(n); let ok = true;
        for (let i = 0; i < n && ok; i++) { const k = map.get(key(p, i)); if (k === undefined) ok = false; else r[i] = k; }
        if (ok) { q = c; remap = r; break; }
      }
      if (!q) { console.log(`  shareArms: ${fpn} primitive keeps its own vertices (no exact match in ${bn})`); continue; }
      const idx = p.getIndices().getArray(), ni = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) ni[i] = remap[idx[i]];
      const old = keys.map(k => p.getAttribute(k));
      p.setIndices(doc.createAccessor().setType('SCALAR').setArray(ni).setBuffer(p.getIndices().getBuffer()));
      for (const k of keys) p.setAttribute(k, q.getAttribute(k));
      for (const o of old) if (o && !o.listParents().some(x => x.propertyType !== 'Root')) o.dispose();
    }
  }
}

async function expPositions(file, bits) { // meshopt EXPONENTIAL filter on float POSITION / morph POSITION views: decodes to FLOAT (IBMs stay T(−J)), ~35 % smaller than plain float
  const { MeshoptEncoder, MeshoptDecoder } = lib('meshoptimizer'); await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString()), bin = b.slice(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));
  const pos = new Map(); for (const m of j.meshes || []) for (const p of m.primitives) { pos.set(p.attributes.POSITION, bits); for (const t of p.targets || []) if (t.POSITION !== undefined && !pos.has(t.POSITION)) pos.set(t.POSITION, Math.min(bits, 8)); } // morph deltas: 8 bits per shared exponent (≤ 0.4 % of the delta)
  const views = new Map(); for (const ai of pos.keys()) { const ac = j.accessors[ai]; if (ac.componentType === 5126 && !ac.byteOffset) views.set(ac.bufferView, ai); }
  const chunks = []; let off = 0;
  j.bufferViews.forEach((v, i) => {
    const e = v.extensions && v.extensions.EXT_meshopt_compression; let data;
    if (e) {
      data = bin.slice(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength);
      if (views.has(i) && !e.filter && e.byteStride === 12) {
        const raw = new Uint8Array(e.count * 12); MeshoptDecoder.decodeGltfBuffer(raw, e.count, 12, data, e.mode, 'NONE');
        const enc = MeshoptEncoder.encodeFilterExp(new Float32Array(raw.buffer), e.count, 12, pos.get(views.get(i)), 'Clamped'), c = MeshoptEncoder.encodeGltfBuffer(enc, e.count, 12, 'ATTRIBUTES');
        const back = new Uint8Array(e.count * 12); MeshoptDecoder.decodeGltfBuffer(back, e.count, 12, c, 'ATTRIBUTES', 'EXPONENTIAL');
        const f = new Float32Array(back.buffer), ac = j.accessors[views.get(i)], mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
        for (let k = 0; k < e.count; k++) for (let c3 = 0; c3 < 3; c3++) { const x = f[k * 3 + c3]; if (x < mn[c3]) mn[c3] = x; if (x > mx[c3]) mx[c3] = x; }
        ac.min = mn; ac.max = mx; e.filter = 'EXPONENTIAL'; data = Buffer.from(c);
      }
      e.byteOffset = off; e.byteLength = data.length;
    } else if ((v.buffer || 0) === 0) { data = bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); v.byteOffset = off; }
    else return;
    chunks.push(data); off += data.length; const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; }
  });
  j.buffers[0].byteLength = off;
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
  const body = Buffer.concat(chunks), hdr = Buffer.alloc(12); hdr.writeUInt32LE(0x46546c67, 0); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(12 + 8 + js.length + 8 + body.length, 8);
  const c0 = Buffer.alloc(8); c0.writeUInt32LE(js.length, 0); c0.writeUInt32LE(0x4e4f534a, 4); const c1 = Buffer.alloc(8); c1.writeUInt32LE(body.length, 0); c1.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync(file, Buffer.concat([hdr, c0, js, c1, body]));
}

function sidecar(id, src, hdr, st, extra) {
  const o = { name: 'common/' + id, games: hdr.games, sha256: st.sha256, bytes: st.bytes, tris: st.tris };
  if (st.tris_lod1) o.tris_lod1 = st.tris_lod1;
  Object.assign(o, { maps: hdr.maps, res: extra.res || null, budget: { tris: hdr.tris, mb: hdr.mb }, empties: st.empties, pivots: st.pivots, nodes: st.nodes, bbox: st.bbox, src: path.relative(REPO, src).split(path.sep).join('/'), tools: { blender: extra.blender || '?', 'gltf-transform': '4', skw3: 1, char: 1 }, node_tris: extra.tris || {} });
  return JSON.stringify(o, null, 1).replace(/\[\n\s+(-?[\d.e-]+),\n\s+(-?[\d.e-]+),\n\s+(-?[\d.e-]+)\n\s+\]/g, '[$1, $2, $3]') + '\n';
}

async function make(name) {
  const src = path.join(HERE, name + '.py'), hdr = MK.header(src), tmp = path.join(S, 'tmp', 'a5make', name + '-' + process.pid); fs.mkdirSync(tmp, { recursive: true });
  const env = { ...process.env, PYTHONPATH: path.join(S, 'pydeps312') }, cmd = ['blender', '-b', '--factory-startup', '--python-use-system-env', '--python-exit-code', '1', '--python', src, '--', tmp];
  if (has('nobake')) cmd.push('--nobake'); if (has('fast')) cmd.push('--fast'); if (has('turntable')) cmd.push('--turntable', path.join(S, 'shots', 'assets', 'A5'));
  const h = !has('nobake') && process.env.SKW3_NOLOCK !== '1' ? which('h') : null, t0 = Date.now();
  const r = spawnSync(h || cmd[0], h ? cmd : cmd.slice(1), { env, encoding: 'utf8', maxBuffer: 512 << 20 });
  const outp = (r.stdout || '') + (r.stderr || ''), m = /^SKW3_STATS (.+)$/m.exec(outp);
  for (const l of outp.split('\n')) if (/^\[char\]|Error|Traceback|File "/.test(l)) console.log('  ' + l);
  if (r.status !== 0 || !m) throw new Error(`blender failed (${r.status}) ${name}`);
  const st0 = JSON.parse(m[1]), raw = path.join(tmp, name + '.glb'), out = path.join(GLB, name + '.glb');
  if (has('nobake') || has('fast')) { const o2 = path.join(tmp, name + '.out.glb'); await optimizeChar(raw, o2, hdr.maps); console.log(`  test build (not committed): ${o2} ${fs.statSync(o2).size} B`); return; }
  fs.mkdirSync(GLB, { recursive: true });
  await optimizeChar(raw, out, hdr.maps);
  const st = MK.glbStats(out);
  fs.writeFileSync(path.join(GLB, name + '.json'), sidecar(name, src, hdr, st, st0));
  console.log(`  → ${path.relative(REPO, out)} ${st.bytes} B · ${st.tris} tris · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (!has('keep')) fs.rmSync(tmp, { recursive: true, force: true });
}

function acc(j, bin, i) { // accessor → Float32Array (float only; IBMs / positions stay float by design)
  const ac = j.accessors[i], bv = j.bufferViews[ac.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[ac.type];
  if (ac.componentType !== 5126) return null;
  const off = (bv.byteOffset || 0) + (ac.byteOffset || 0), st = bv.byteStride || n * 4, out = new Float32Array(ac.count * n);
  for (let k = 0; k < ac.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bin.readFloatLE(off + k * st + c * 4);
  return out;
}

async function check(file) {
  const id = path.basename(file, '.glb'), st = MK.glbStats(file), j = st.json, N = j.nodes || [];
  let doc = null; try { const { io } = await MK.gtIO(); doc = await io.read(file); } catch (e) { return fail(id, 'decode ' + e.message); }
  const root = doc.getRoot(), skins = root.listSkins();
  if (!skins.length) fail(id, 'no skin');
  for (const sk of skins) {
    const js = sk.listJoints(), names = js.map(x => x.getName());
    if (names.join() !== BONES.join()) fail(id, 'bones ' + names.join());
    const ibm = sk.getInverseBindMatrices().getArray(); let bad = 0;
    js.forEach((x, i) => { const m = ibm.slice(i * 16, i * 16 + 16), want = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -J[i][0], -J[i][1], -J[i][2], 1]; if (m.some((v, k) => Math.abs(v - want[k]) > TOL)) bad++; const w = x.getWorldMatrix(); if (Math.abs(w[12] - J[i][0]) > TOL || Math.abs(w[13] - J[i][1]) > TOL || Math.abs(w[14] - J[i][2]) > TOL || Math.abs(w[0] - 1) > 1e-5 || Math.abs(w[5] - 1) > 1e-5) bad++; });
    if (bad) fail(id, `${bad} joints: IBM ≠ T(−J) or rest world ≠ T(J) (±0.5 mm)`);
  }
  const nt = {};
  for (const nd of root.listNodes()) {
    const me = nd.getMesh(); if (!me) continue; const nm = nd.getName();
    let t = 0, maxJ = 0, wbad = 0;
    for (const p of me.listPrimitives()) {
      t += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3;
      if (p.getAttribute('POSITION').getComponentType() !== 5126) fail(id, nm + ': POSITION quantised (IBM would carry the dequantisation)');
      const jt = p.getAttribute('JOINTS_0'), wt = p.getAttribute('WEIGHTS_0');
      if (!jt || !wt) { fail(id, nm + ': not skinned'); continue; }
      const ja = jt.getArray(), wa = wt.getArray(), ws = wt.getNormalized() ? (wa.BYTES_PER_ELEMENT === 1 ? 255 : 65535) : 1;
      for (let k = 0; k < wt.getCount(); k++) { let s = 0; for (let c = 0; c < 4; c++) { const w = wa[k * 4 + c] / ws; s += w; if (w > 0 && ja[k * 4 + c] === 17) wbad++; maxJ = Math.max(maxJ, ja[k * 4 + c]); } if (Math.abs(s - 1) > .02) wbad++; }
      if (/^head_/.test(nm) && !/_lod1$/.test(nm)) { const tn = (me.getExtras() || {}).targetNames || []; if (tn.join() !== MORPHS.join()) fail(id, `${nm}: morphs [${tn.join(' ')}] ≠ [${MORPHS.join(' ')}]`); }
    }
    nt[nm] = t;
    if (wbad) fail(id, `${nm}: ${wbad} bad weights (sum ≠ 1 or on b17_weapon)`);
    const k = /^head_/.test(nm) ? (/_lod1$/.test(nm) ? 'head_lod1' : 'head') : /^hair_/.test(nm) ? 'hair' : nm, B = BUDGET[k];
    if (B && (t < B[0] || t > B[1])) fail(id, `${nm}: ${t} tris outside ${B[0]}–${B[1]}`);
  }
  if (!st.roots.length || st.roots[0].name !== id) fail(id, 'root node ≠ ' + id);
  console.log(`ok   ${id.padEnd(18)} ${String(st.bytes).padStart(8)} B  ` + Object.entries(nt).map(([k, v]) => k + ' ' + v).join(' · '));
}

(async () => {
  const ri = a.indexOf('--reopt'); // --reopt <name> <raw blender glb> [<stats json>]: optimise + sidecar again from a kept Blender export (no Blender run)
  if (ri >= 0) { const name = a[ri + 1], raw = a[ri + 2], src = path.join(HERE, name + '.py'), hdr = MK.header(src), out = path.join(GLB, name + '.glb'), st0 = a[ri + 3] ? JSON.parse(fs.readFileSync(a[ri + 3], 'utf8')) : {}; await optimizeChar(raw, out, hdr.maps); const st = MK.glbStats(out); fs.writeFileSync(path.join(GLB, name + '.json'), sidecar(name, src, hdr, st, st0)); console.log(`  → ${path.relative(REPO, out)} ${st.bytes} B`); }
  const mi = a.indexOf('--make');
  if (mi >= 0) { for (const n of a.slice(mi + 1).filter(x => !x.startsWith('--'))) await make(n); }
  const files = fs.existsSync(GLB) ? fs.readdirSync(GLB).filter(f => /^char_.*\.glb$/.test(f)).map(f => path.join(GLB, f)) : [];
  for (const f of files) await check(f);
  console.log(fails ? `char_check: FAIL ${fails} (${warns} warn) · ${files.length} glb` : `char_check: PASS ${files.length} glb (${warns} warn)`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('char_check: FAIL ' + (e.stack || e)); process.exit(1); });
