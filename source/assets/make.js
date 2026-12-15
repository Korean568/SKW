'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { spawnSync } = require('child_process'); // 엔진 3 자산 만들기 (DESIGN §3.1–3.2) — node source/assets/make.js [common/k2 | common | all | tex] [--turntable] [--fast] [--keep]
const A = __dirname, REPO = path.join(A, '..', '..'), BL = path.join(A, 'blender'), S = process.env.S || path.join(os.tmpdir(), 'skw3'); // S = 공용 작업 폴더 (env.sh) · 없으면 임시 폴더
const SHOTS = path.join(S, 'shots', 'assets'), TMP = path.join(S, 'tmp', 'make3'), PYDEPS = process.env.SKW3_PYDEPS || path.join(S, 'pydeps312');
const FAST = path.join(TMP, 'fast'); // --fast (256² · 1–4 spp) 결과는 여기만: glb/<game>/ · tex/common/ · shots/ — 저장소 출력 · 검토 샷 ($S/shots/assets) 은 안 건드림
const TEXQ = { c: 82, orm: 72 }; // 타일 텍스처 WebP 품질 (BaseColor · ORM)

function which(cmd) { for (const d of (process.env.PATH || '').split(path.delimiter)) { const f = path.join(d, cmd); if (d && fs.existsSync(f)) return f; } return null; }
function gltfTransform() { // $GLTF_TRANSFORM → tools/node_modules/.bin → $S/node_modules/.bin → PATH (DESIGN §3.2)
  const c = [process.env.GLTF_TRANSFORM, path.join(REPO, 'tools', 'node_modules', '.bin', 'gltf-transform'), path.join(S, 'node_modules', '.bin', 'gltf-transform'), which('gltf-transform')];
  for (const f of c) if (f && fs.existsSync(f)) return f;
  throw new Error('gltf-transform 없음: GLTF_TRANSFORM 을 정하거나 npm i @gltf-transform/cli');
}
function nodeLib(name) { // @gltf-transform/{core,extensions,functions} · meshoptimizer: NODE_PATH ($S/node_modules) → gltf-transform CLI 옆 node_modules
  try { return require(name); } catch (e) { return require(require.resolve(name, { paths: [path.join(path.dirname(fs.realpathSync(gltfTransform())), '..', '..', '..')] })); }
}
function gtVersion() { try { const bin = gltfTransform(), p = path.join(path.dirname(fs.realpathSync(bin)), '..', 'package.json'); return JSON.parse(fs.readFileSync(p, 'utf8')).version; } catch (e) { return '?'; } } // @gltf-transform/cli 버전 (사이드카 기록용)
function header(file) { // 스크립트 머리 줄: # games: tkw skw · # budget: <tris> <MB> · # maps: 512|1k|2k
  const h = { games: ['tkw', 'skw'], tris: null, mb: null, maps: 1024 };
  for (const ln of fs.readFileSync(file, 'utf8').split('\n').slice(0, 40)) {
    const m = /^#\s*(games|budget|maps)\s*:\s*(.+)$/.exec(ln.trim()); if (!m) continue;
    const v = m[2].split('#')[0].trim();
    if (m[1] === 'games') h.games = v.split(/\s+/);
    else if (m[1] === 'budget') { const p = v.split(/\s+/); h.tris = +p[0]; h.mb = p[1] ? +p[1] : null; }
    else h.maps = { 256: 256, 512: 512, '1k': 1024, '2k': 2048, '4k': 4096 }[v] || parseInt(v, 10) || 1024;
  }
  return h;
}

function readGlb(file) { // glb → {json, bin, bytes}
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('glb 아님: ' + file);
  let o = 12, json = null, bin = null;
  while (o < b.length) { const n = b.readUInt32LE(o), t = b.readUInt32LE(o + 4), d = b.subarray(o + 8, o + 8 + n); if (t === 0x4e4f534a) json = JSON.parse(d.toString('utf8')); else if (t === 0x004e4942) bin = d; o += 8 + n; }
  return { json, bin, bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') };
}
const M4 = { // 열 우선 4×4 (glTF 와 같음)
  I: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) { const r = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) for (let k = 0; k < 4; k++) r[c * 4 + rr] += a[k * 4 + rr] * b[c * 4 + k]; return r; },
  trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) { const [x, y, z, w] = q; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; },
  pt(m, p) { return [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]); },
};
function glbStats(file) { // 노드 · 빈 노드 위치 (월드 = 엔진 좌표) · 삼각형 수 (lod1 따로) · bbox · 확장
  const g = readGlb(file), j = g.json, N = j.nodes || [], par = new Array(N.length).fill(-1);
  N.forEach((n, i) => (n.children || []).forEach(c => { par[c] = i; }));
  const local = n => n.matrix ? n.matrix.slice() : M4.trs(n.translation, n.rotation, n.scale), W = [];
  const world = i => W[i] || (W[i] = par[i] < 0 ? local(N[i]) : M4.mul(world(par[i]), local(N[i])));
  const under = (i, suf) => { for (let k = i; k >= 0; k = par[k]) if ((N[k].name || '').endsWith(suf)) return true; return false; }; // <name>_lod1 (arms.md §8.4)
  const r5 = v => v.map(x => Math.round(x * 1e5) / 1e5 + 0);
  let tris = 0, tris1 = 0; const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], empties = {}, pivots = {};
  N.forEach((n, i) => {
    if (n.mesh === undefined) { if (par[i] >= 0) (n.name.startsWith('pt_') ? empties : pivots)[n.name] = r5(M4.pt(world(i), [0, 0, 0])); return; }
    const lod1 = under(i, '_lod1');
    for (const p of j.meshes[n.mesh].primitives) {
      const t = p.indices !== undefined ? j.accessors[p.indices].count / 3 : j.accessors[p.attributes.POSITION].count / 3;
      if (lod1) tris1 += t; else tris += t;
      const a = j.accessors[p.attributes.POSITION]; if (!a.min || lod1) continue;
      const dq = a.normalized ? 1 / ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] || 1) : 1; // KHR_mesh_quantization
      for (const c of [0, 1, 2, 3, 4, 5, 6, 7]) { const q = M4.pt(world(i), [(c & 1 ? a.max[0] : a.min[0]) * dq, (c & 2 ? a.max[1] : a.min[1]) * dq, (c & 4 ? a.max[2] : a.min[2]) * dq]); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); } }
    }
  });
  const pv = pivots; for (const k of Object.keys(pv)) if (k.endsWith('_lod0')) delete pv[k];
  return { bytes: g.bytes, sha256: g.sha256, tris: Math.round(tris), tris_lod1: tris1 ? Math.round(tris1) : undefined, nodes: N.map(n => n.name).filter(Boolean).sort(), empties, pivots: pv, bbox: { min: r5(mn), max: r5(mx) }, ext: j.extensionsUsed || [], images: (j.images || []).map(im => ({ name: im.name, mime: im.mimeType, bytes: im.bufferView !== undefined ? j.bufferViews[im.bufferView].byteLength : 0 })), roots: (j.scenes[j.scene || 0].nodes || []).map(i => N[i]), json: j, bin: g.bin };
}

function scripts(target) { // 'common/k2' · 'common' · 'all' → [{game, name, file}]
  const out = [], games = fs.existsSync(BL) ? fs.readdirSync(BL).filter(d => d !== 'lib' && fs.statSync(path.join(BL, d)).isDirectory()) : [];
  for (const g of games) for (const f of fs.readdirSync(path.join(BL, g)).filter(f => f.endsWith('.py')).sort()) {
    const name = f.slice(0, -3), id = g + '/' + name;
    if (target === 'all' || target === g || target === id || target === name) out.push({ game: g, name, id, file: path.join(BL, g, f) });
  }
  return out;
}

function blender(script, args, heavy = true) { // Blender 4.0 헤드리스 (h 무거운 일 자물쇠 · 2 슬롯 중 1)
  const env = { ...process.env, PYTHONPATH: PYDEPS + (process.env.PYTHONPATH ? path.delimiter + process.env.PYTHONPATH : '') };
  const cmd = ['blender', '-b', '--factory-startup', '--python-use-system-env', '--python-exit-code', '1', '--python', script, '--', ...args]; // exit code 1 on a Python exception (Blender -b exits 0 otherwise)
  const h = heavy && process.env.SKW3_NOLOCK !== '1' ? which('h') : null;
  const t0 = Date.now(), r = spawnSync(h || cmd[0], h ? cmd : cmd.slice(1), { env, encoding: 'utf8', maxBuffer: 256 << 20 });
  const outp = (r.stdout || '') + (r.stderr || ''), m = /^SKW3_STATS (.+)$/m.exec(outp);
  if (r.status !== 0 || (!m && !args.includes('--nostats'))) { console.log(outp.split('\n').filter(l => /\[skw3\]|Error|error|Traceback|File "/.test(l)).slice(-40).join('\n')); throw new Error(`blender 실패 (${r.status}) ${path.relative(REPO, script)}`); }
  for (const l of outp.split('\n')) if (/^\[(skw3|tex)\] (top tris|[a-z]+ +c |geometry|bake total|lod1|DONE|unknown)/.test(l)) console.log('  ' + l);
  return { stats: m ? JSON.parse(m[1]) : null, sec: (Date.now() - t0) / 1000 };
}

async function gtIO() { // meshopt 인코더 · 디코더를 단 NodeIO (gltf-transform CLI 와 같은 패키지)
  const { NodeIO } = nodeLib('@gltf-transform/core'), { ALL_EXTENSIONS } = nodeLib('@gltf-transform/extensions'), { MeshoptEncoder, MeshoptDecoder } = nodeLib('meshoptimizer');
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  return { io: new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), MeshoptEncoder };
}
function zeroTris(prim) { // 두 꼭짓점 위치가 똑같은 삼각형 (면적 0 · 픽셀 없음) → {keep: 남길 index 배열, n: 뺄 개수}. 양자화된 위치를 정수 그대로 비교
  const pos = prim.getAttribute('POSITION'), idx = prim.getIndices();
  if (!pos || !idx || prim.getMode() !== 4) return { keep: null, n: 0 };
  const a = idx.getArray(), P = pos.getArray(), keep = [], eq = (i, j) => i === j || (P[3 * i] === P[3 * j] && P[3 * i + 1] === P[3 * j + 1] && P[3 * i + 2] === P[3 * j + 2]);
  for (let t = 0; t + 2 < a.length; t += 3) { const i = a[t], j = a[t + 1], k = a[t + 2]; if (!eq(i, j) && !eq(j, k) && !eq(i, k)) keep.push(i, j, k); }
  return { keep, n: (a.length - keep.length) / 3 };
}
async function optimize(raw, out, maps) { // ① gltf-transform optimize --compress false (dedup · weld · WebP · --texture-size; --prune false: optimize 의 prune 은 빈 잎 노드 = pt_* 를 지움) ② meshopt (reorder + 14-bit 위치 양자화, CLI 와 같은 함수) → 양자화로 겹친 삼각형 빼기 → 쓰기
  const mid = raw.replace(/\.glb$/, '') + '.opt.glb';
  const r = spawnSync(gltfTransform(), ['optimize', raw, mid, '--compress', 'false', '--texture-compress', 'webp', '--texture-size', String(maps),
    '--simplify', 'false', '--join', 'false', '--flatten', 'false', '--instance', 'false', '--palette', 'false', '--prune', 'false'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('gltf-transform optimize 실패: ' + (r.stderr || r.stdout).slice(-600));
  const { io, MeshoptEncoder } = await gtIO(), { meshopt, compactPrimitive, unpartition } = nodeLib('@gltf-transform/functions'), { Logger } = nodeLib('@gltf-transform/core'), doc = await io.read(mid);
  doc.setLogger(new Logger(Logger.Verbosity.WARN)); // quantize 의 prune 알림 (Accessor n) 끔
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' })); // = optimize --compress meshopt (--meshopt-level high)
  let dropped = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) { // 1–40 µm 베벨 모서리 · clamp-overlap 의 폭 0 면이 양자화 격자에서 한 점이 됨 (k5 slide 의 절반)
    const { keep, n } = zeroTris(p); if (!n) continue;
    const old = p.getIndices(), Arr = old.getArray().constructor; dropped += n;
    p.setIndices(doc.createAccessor().setType('SCALAR').setBuffer(old.getBuffer()).setArray(new Arr(keep)));
    if (old.listParents().length === 1) old.dispose(); // 뿌리만 남은 옛 index (prune false 라 안 지우면 파일에 남음)
    compactPrimitive(p); // 안 쓰게 된 꼭짓점 빼기 (순서 유지)
  }
  await doc.transform(unpartition());
  await io.write(out, doc);
  fs.rmSync(mid, { force: true });
  return dropped;
}

function sidecar(it, hdr, st, extra, more) { // <name>.json: sha256 · tris · bytes · empties · games (build.js 가 games 를 읽음) · res = 실제 굽기 크기 (skw3 stats) · fast
  const o = { name: it.id, games: hdr.games, sha256: st.sha256, bytes: st.bytes, tris: st.tris };
  if (st.tris_lod1) o.tris_lod1 = st.tris_lod1;
  if (more && more.zeroDropped) o.zero_tris_dropped = more.zeroDropped;
  Object.assign(o, { maps: hdr.maps, res: (extra && extra.res) || null }, more && more.fast ? { fast: true } : {}, { budget: { tris: hdr.tris, mb: hdr.mb }, empties: st.empties, pivots: st.pivots, nodes: st.nodes, bbox: st.bbox, src: path.relative(REPO, it.file).split(path.sep).join('/'), tools: { blender: (extra && extra.blender) || '?', 'gltf-transform': gtVersion(), skw3: (extra && extra.skw3) || 1 } });
  return JSON.stringify(o, null, 1).replace(/\[\n\s+(-?[\d.e-]+),\n\s+(-?[\d.e-]+),\n\s+(-?[\d.e-]+)\n\s+\]/g, '[$1, $2, $3]') + '\n';
}

async function makeOne(it, o) {
  const hdr = header(it.file), tmp = path.join(TMP, it.game, it.name + '-' + process.pid); fs.mkdirSync(tmp, { recursive: true }); // pid: two make.js runs never share a scratch dir
  const shots = o.fast ? path.join(FAST, 'shots') : SHOTS, args = [tmp]; if (o.turntable) args.push('--turntable', shots); if (o.fast) args.push('--fast');
  console.log(`make ${it.id}  (maps ${hdr.maps} · games ${hdr.games.join(' ')} · budget ${hdr.tris ?? '-'} tris ${hdr.mb ?? '-'} MB)${o.fast ? '  --fast → ' + FAST : ''}`);
  const r = blender(it.file, args);
  const raw = path.join(tmp, it.name + '.glb'), dir = path.join(o.fast ? path.join(FAST, 'glb') : path.join(A, 'glb'), it.game), out = path.join(dir, it.name + '.glb');
  fs.mkdirSync(dir, { recursive: true });
  const zeroDropped = await optimize(raw, out, hdr.maps);
  const st = glbStats(out);
  fs.writeFileSync(path.join(dir, it.name + '.json'), sidecar(it, hdr, st, r.stats, { fast: o.fast, zeroDropped }));
  console.log(`  → ${o.fast ? out : path.relative(REPO, out)}  ${st.bytes} B · ${st.tris} tris${st.tris_lod1 ? ' (+lod1 ' + st.tris_lod1 + ')' : ''}${zeroDropped ? ' · ' + zeroDropped + ' zero-area tris dropped' : ''} · ${Object.keys(st.empties).length} empties · maps ${r.stats && r.stats.res}² · blender ${r.sec.toFixed(0)} s`);
  if (!o.keep) fs.rmSync(tmp, { recursive: true, force: true });
  return st;
}

async function makeTex(o) { // 타일 텍스처: blender/lib/tileables.py (numpy, 주기 노이즈) → PNG → WebP (sharp) → tex/common/<name>_{c,orm}.webp
  const sharp = require('sharp'), tmp = path.join(TMP, 'tex-' + process.pid); fs.mkdirSync(tmp, { recursive: true });
  const r = blender(path.join(BL, 'lib', 'tileables.py'), [tmp, ...(o.fast ? ['--fast'] : []), '--nostats']);
  const dir = o.fast ? path.join(FAST, 'tex', 'common') : path.join(A, 'tex', 'common'), shots = o.fast ? path.join(FAST, 'shots') : SHOTS; fs.mkdirSync(dir, { recursive: true });
  const pngs = fs.readdirSync(tmp).filter(f => /_(c|orm)\.png$/.test(f)).sort(); let tot = 0;
  for (const f of pngs) {
    const kind = /_orm\.png$/.test(f) ? 'orm' : 'c', out = path.join(dir, f.replace(/\.png$/, '.webp'));
    await sharp(path.join(tmp, f)).webp({ quality: TEXQ[kind], effort: 6, smartSubsample: kind === 'c' }).toFile(out);
    tot += fs.statSync(out).size;
  }
  console.log(`  → ${o.fast ? dir : 'tex/common'}: ${pngs.length} webp · ${tot} B · blender ${r.sec.toFixed(0)} s`);
  if (o.turntable) { // 검토용 한 장: 타일 2×2 반복 (이음새 확인) — BaseColor 줄 + ORM 줄
    const cs = pngs.filter(f => /_c\.png$/.test(f)), T = 192, cols = cs.length, comp = [];
    for (let i = 0; i < cols; i++) for (const [row, suf] of [[0, '_c.png'], [1, '_orm.png']]) {
      const f = path.join(tmp, cs[i].replace(/_c\.png$/, suf)); if (!fs.existsSync(f)) continue;
      const half = await sharp(f).resize(T / 2, T / 2).toBuffer();
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) comp.push({ input: half, left: i * T + dx * T / 2, top: row * T + dy * T / 2 });
    }
    fs.mkdirSync(shots, { recursive: true });
    await sharp({ create: { width: cols * T, height: 2 * T, channels: 3, background: '#000' } }).composite(comp).png().toFile(path.join(shots, 'tex_common.png'));
    console.log('  → ' + path.join(shots, 'tex_common.png'));
  }
  if (!o.keep) fs.rmSync(tmp, { recursive: true, force: true });
}

async function main() {
  const a = process.argv.slice(2), o = { turntable: a.includes('--turntable'), fast: a.includes('--fast'), keep: a.includes('--keep') };
  const t = a.filter(x => !x.startsWith('--'));
  if (!t.length) { console.log('사용: node source/assets/make.js <common/k2 | common | all | tex> [--turntable] [--fast] [--keep]'); process.exit(2); }
  let n = 0;
  for (const x of t) {
    if (x === 'tex' || x === 'tex/common') { await makeTex(o); n++; continue; }
    const L = scripts(x); if (!L.length) { console.log('스크립트 없음: ' + x); process.exitCode = 1; continue; }
    for (const it of L) { await makeOne(it, o); n++; }
    if (x === 'all') { await makeTex(o); n++; }
  }
  console.log(o.fast ? `make: ${n}개 끝 (--fast: ${FAST} 에만 씀 · 저장소 출력은 그대로)` : `make: ${n}개 끝 · 다음: node source/assets/check.js`);
}

module.exports = { readGlb, glbStats, header, scripts, M4, gtIO, zeroTris, optimize };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
