'use strict';
const fs = require('fs'), path = require('path'), { glbStats, header, gtIO, zeroTris, ORM_HALF } = require('./make.js'); // 엔진 3 자산 검사 (DESIGN §3.2–3.4) — node source/assets/check.js [common/k2 ...] [--quiet]
const A = __dirname, REPO = path.join(A, '..', '..'), MIB = 1048576, TOL = .001; // 빈 노드 허용 오차 1 mm
const PKG = { P04: /^(glb\/common\/(k2|k5|akm|syr|radio|muzzle_cards)|tex\/common\/(?!gear_|mi8|pine).*)$/ }, CAP = { P04: 3.0 }; // tools/sizegate.js 와 같은 묶음 · MiB
const NAME = /^[A-Za-z0-9_.-]+$/, BAD_EXT = ['KHR_draco_mesh_compression', 'KHR_texture_basisu'];

let fails = 0, warns = 0; const quiet = process.argv.includes('--quiet');
const fail = (id, m) => { fails++; console.log(`FAIL ${id}: ${m}`); };
const warn = (id, m) => { warns++; console.log(`WARN ${id}: ${m}`); };
const info = m => { if (!quiet) console.log(m); };
const rel = f => path.relative(A, f).split(path.sep).join('/');
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= TOL);
const fmt = v => '[' + v.map(x => (+x).toFixed(4)).join(', ') + ']';

function imgSize(b) { // PNG · JPEG(생략) · WebP 머리에서 가로 세로
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20), 'png'];
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const t = b.toString('ascii', 12, 16);
    if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff, 'webp'];
    if (t === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1, 'webp']; }
    if (t === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1, 'webp'];
  }
  return [0, 0, '?'];
}

function codePt(spec) { // 코드 상수 다시 읽기: anchors.json 의 src "file:line" + find "R.k2 = D(" → pt: { ... } 객체
  const [file, line] = spec.src.split(':'), f = path.join(REPO, file);
  if (!fs.existsSync(f)) return null;
  const txt = fs.readFileSync(f, 'utf8'), lines = txt.split('\n'), at = lines.slice(0, Math.max(0, (+line || 1) - 1)).join('\n').length;
  let best = -1;
  for (let i = txt.indexOf(spec.find); i >= 0; i = txt.indexOf(spec.find, i + 1)) if (best < 0 || Math.abs(i - at) < Math.abs(best - at)) best = i; // 줄 번호에 가장 가까운 것
  if (best < 0) return null;
  const s = txt.indexOf('pt:', best); if (s < 0 || s - best > 2000) return null;
  let d = 0, e = txt.indexOf('{', s);
  for (let i = e; i < txt.length; i++) { if (txt[i] === '{') d++; else if (txt[i] === '}' && --d === 0) { e = i; break; } }
  const body = txt.slice(txt.indexOf('{', s) + 1, e), pt = {};
  for (const m of body.matchAll(/(\w+)\s*:\s*(\[[^\]]*\]|-?[\d.]+(?:e-?\d+)?)/g)) pt[m[1]] = m[2].startsWith('[') ? m[2].slice(1, -1).split(',').map(Number) : Number(m[2]);
  return { pt, line: txt.slice(0, best).split('\n').length };
}
function expectFromPt(pt) { // G.gunModels[id].pt → 빈 노드 기대값 (eye: [sightY, zRear, zFront] · butt: z 만 · r 은 반지름이라 뺌)
  const o = {};
  for (const [k, v] of Object.entries(pt)) {
    if (k === 'eye') { o.pt_eye_rear = { v: [0, v[0], v[1]] }; o.pt_eye_front = { v: [0, v[0], v[2]] }; }
    else if (k === 'butt') o.pt_butt = { z: v };
    else if (Array.isArray(v) && v.length === 3) o['pt_' + k] = { v };
  }
  return o;
}
function cmpEmpty(id, name, want, got) { // want {v:[x,y,z]} 또는 {z}
  if (!got) return fail(id, `빈 노드 ${name} 없음`);
  if (want.v && !near(want.v, got)) return fail(id, `${name} ${fmt(got)} ≠ 기대 ${fmt(want.v)} (±1 mm)`);
  if (want.z !== undefined && Math.abs(want.z - got[2]) > TOL) return fail(id, `${name}.z ${got[2]} ≠ 기대 ${want.z}`);
  return true;
}

let ioP = null;
async function zeroCount(file) { // 디코드 (meshopt) 해서 위치가 겹친 면적 0 삼각형 수 — make.js 가 빼므로 0 이어야 함 · 라이브러리 없으면 null
  try { ioP = ioP || gtIO(); const { io } = await ioP, doc = await io.read(file); let n = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += zeroTris(p).n; return n; } catch (e) { return null; }
}

async function checkGlb(file, totals) {
  const id = rel(file).replace(/^glb\//, '').replace(/\.glb$/, ''), dir = path.dirname(file), name = path.basename(file, '.glb');
  if (!NAME.test(name)) fail(id, '이름 규칙 [A-Za-z0-9_.-] 위반');
  let st; try { st = glbStats(file); } catch (e) { return fail(id, 'glb 읽기 실패 ' + e.message); }
  totals.push([rel(file), st.bytes]);
  const sc = path.join(dir, name + '.json'), side = fs.existsSync(sc) ? JSON.parse(fs.readFileSync(sc, 'utf8')) : null;
  const srcPy = side && side.src ? path.join(REPO, side.src) : path.join(A, 'blender', path.basename(dir), name + '.py');
  const hdr = fs.existsSync(srcPy) ? header(srcPy) : null;
  if (!side) warn(id, '사이드카 json 없음 (build.js 는 두 게임 모두에 넣음)');
  else {
    if (side.sha256 !== st.sha256) fail(id, '사이드카 sha256 이 glb 와 다름 (make.js 로 다시 만들 것)');
    if (side.tris !== st.tris) fail(id, `사이드카 tris ${side.tris} ≠ glb ${st.tris}`);
    if (!Array.isArray(side.games) || !side.games.length || side.games.some(g => !['tkw', 'skw'].includes(g))) fail(id, 'games 는 tkw · skw 중에서');
    if (side.fast) fail(id, '--fast 빌드 (256² 굽기 · 1–4 spp) — make.js 로 다시 만들 것 (--fast 없이)');
  }
  if (!hdr) warn(id, '원본 스크립트 없음: ' + rel(srcPy));
  else {
    if (hdr.tris && st.tris > hdr.tris) fail(id, `삼각형 ${st.tris} > 예산 ${hdr.tris}`);
    if (hdr.mb && st.bytes > hdr.mb * MIB) fail(id, `${(st.bytes / MIB).toFixed(3)} MiB > 예산 ${hdr.mb} MiB`);
    if (side && side.res && side.res < hdr.maps) fail(id, `굽기 ${side.res}² < maps ${hdr.maps} (--fast 또는 --res 빌드) — make.js 로 다시 만들 것`);
    const baked = new RegExp('^' + name + '_(base|orm|normal)$'); // skw3.bake 가 만든 맵 (손으로 만든 텍스처는 제외: muzzle_flash 등)
    for (const im of st.json.images || []) { // --texture-size 가 지켜졌나 · 구운 맵이 maps 크기 그대로인가 (작으면 --fast 256² 빌드)
      const bv = st.json.bufferViews[im.bufferView]; if (!bv) continue;
      const b = st.bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength), [w, h, k] = imgSize(b);
      if (k !== 'webp') fail(id, `이미지 ${im.name || '?'} 가 WebP 아님 (${k})`);
      if (Math.max(w, h) > hdr.maps) fail(id, `이미지 ${im.name || '?'} ${w}×${h} > maps ${hdr.maps}`);
      else if (baked.test(im.name || '')) { // maps ≥ ORM_HALF: ORM 은 maps/2 (make.js halveOrm)
        const want = hdr.maps >= ORM_HALF && im.name === name + '_orm' ? hdr.maps / 2 : hdr.maps;
        if (Math.max(w, h) < want) fail(id, `구운 맵 ${im.name} ${w}×${h} < ${want} (--fast 빌드?) — make.js 로 다시 만들 것`);
        else if (Math.max(w, h) > want) warn(id, `구운 맵 ${im.name} ${w}×${h} > ${want} — node source/assets/make.js ${id} --orm-half`);
      }
    }
  }
  const zt = await zeroCount(file);
  if (zt === null) warn(id, '면적 0 삼각형 검사 생략 (@gltf-transform/core · meshoptimizer 없음: env.sh 의 NODE_PATH)');
  else if (zt) warn(id, `면적 0 삼각형 ${zt}개 (양자화로 겹친 꼭짓점; tris 예산에 들어감) — 지금 make.js 로 다시 만들면 빠짐`);
  for (const e of BAD_EXT) if (st.ext.includes(e)) fail(id, e + ' 금지 (DESIGN §0)');
  if ((st.json.meshes || []).length && !st.ext.includes('EXT_meshopt_compression')) warn(id, 'meshopt 압축 없음');
  const ds = (st.json.materials || []).filter(m => m.doubleSided && (m.alphaMode || 'OPAQUE') === 'OPAQUE').map(m => m.name); // 닫힌 고체는 한 면 (Blender use_backface_culling) · 양면은 카드 (BLEND / MASK) 만
  if (ds.length) warn(id, `불투명 재질 양면 (doubleSided): ${ds.join(' ')} — 뒷면도 그려서 채우기 비용 2배`);
  for (const r of st.roots) { // Y-up: 뿌리 노드는 회전 · 크기 없음 (glTF 내보내기 export_yup)
    if (r.rotation && Math.abs(r.rotation[3]) < .99999) fail(id, `뿌리 ${r.name} 회전 있음 (Y-up 아님)`);
    if (r.scale && r.scale.some(s => Math.abs(s - 1) > 1e-6)) fail(id, `뿌리 ${r.name} 크기 ${r.scale}`);
  }
  const mz = st.empties.pt_mz, bb = st.bbox; // 총: 총구가 +Z 맨 앞, 길이 (Z) > 높이 (Y) → Y-up · +Z 앞 (Z-up 이나 뒤집힌 내보내기 잡기)
  if (mz && bb && (Math.abs(bb.max[2] - mz[2]) > .03 || bb.max[2] - bb.min[2] < bb.max[1] - bb.min[1])) fail(id, `pt_mz z ${mz[2]} 가 +Z 앞끝 ${bb.max[2]} 아님 / 길이 < 높이 (Y-up · +Z 앞 아님)`);
  if (st.roots.length !== 1 || st.roots[0].name !== name) warn(id, `뿌리 노드 1개 '${name}' 가 아님: ${st.roots.map(r => r.name)}`);
  const af = path.join(dir, name + '.anchors.json'), an = fs.existsSync(af) ? JSON.parse(fs.readFileSync(af, 'utf8')) : null;
  let ok = 0, n = 0;
  if (!an) warn(id, '앵커 사이드카 ' + name + '.anchors.json 없음 (빈 노드 검사 생략)');
  else {
    for (const nd of an.nodes || []) if (!st.nodes.includes(nd)) fail(id, `노드 ${nd} 없음`);
    let want = { ...(an.empties || {}) };
    if (an.code) { // 코드 상수 → 기대값 (사이드카 값과도 비교)
      const c = codePt(an.code);
      if (!c) warn(id, `코드 상수 못 읽음 ${an.code.src} '${an.code.find}' → 사이드카 값으로 검사`);
      else {
        const fromCode = expectFromPt(c.pt);
        for (const [k, w] of Object.entries(fromCode)) {
          const s = want[k];
          if (s && ((w.v && s.v && !near(w.v, s.v)) || (w.z !== undefined && s.z !== undefined && Math.abs(w.z - s.z) > TOL))) fail(id, `${k}: anchors.json 값이 코드 ${an.code.src.split(':')[0]}:${c.line} 와 다름 → 갱신`);
          want[k] = { ...s, ...w, src: `${an.code.src.split(':')[0]}:${c.line}` };
        }
      }
    }
    for (const [k, w] of Object.entries(want)) { n++; if (cmpEmpty(id, k, w, st.empties[k]) === true) ok++; }
    for (const k of Object.keys(st.empties)) if (!want[k] && !(an.extra || []).includes(k)) warn(id, `예상에 없는 빈 노드 ${k}`);
  }
  info(`ok   ${id.padEnd(20)} ${String(st.bytes).padStart(8)} B  ${String(st.tris).padStart(6)} tris${st.tris_lod1 ? ' +lod1 ' + st.tris_lod1 : ''}  empties ${ok}/${n}  ${hdr ? 'maps ' + hdr.maps + ' budget ' + hdr.tris + '/' + hdr.mb : ''}`);
}

function checkTex(file, totals) {
  const id = rel(file), b = fs.readFileSync(file), [w, h, k] = imgSize(b);
  totals.push([id, b.length]);
  if (!NAME.test(path.basename(file, '.webp'))) fail(id, '이름 규칙 위반');
  if (k !== 'webp') return fail(id, 'WebP 아님');
  if (w !== h || (w & (w - 1))) fail(id, `${w}×${h} 정사각 2의 거듭제곱 아님`);
  if (/^tex\/common\//.test(id) && PKG.P04.test(id.replace(/\.webp$/, '')) && w !== 512) fail(id, `공용 타일 ${w}² ≠ 512²`);
  const m = /^(.*)_(c|orm|n)\.webp$/.exec(path.basename(file));
  if (m && m[2] === 'c' && !fs.existsSync(path.join(path.dirname(file), m[1] + '_orm.webp'))) warn(id, '짝 _orm 없음');
  const sc = file.replace(/\.webp$/, '.json'); // 곁 파일 games (build.js assets3): 이 텍스처를 넣을 게임 · [] = 아무 게임에도 안 넣음 (코드가 안 읽음)
  if (fs.existsSync(sc)) { let g; try { g = JSON.parse(fs.readFileSync(sc, 'utf8')).games; } catch (e) { return fail(id, '곁 파일 json 깨짐 ' + e.message); } if (!Array.isArray(g) || g.some(x => !['tkw', 'skw'].includes(x))) fail(id, '곁 파일 games 는 tkw · skw 중에서 (빈 배열 = 넣지 않음)'); }
}

function walk(d, ext, out = []) { if (!fs.existsSync(d)) return out; for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p, ext, out); else if (f.endsWith(ext)) out.push(p); } return out; }

async function main() {
  const want = process.argv.slice(2).filter(a => !a.startsWith('--')), totals = [], ids = new Map();
  const glbs = walk(path.join(A, 'glb'), '.glb').filter(f => !want.length || want.some(w => rel(f).includes(w)));
  const texs = walk(path.join(A, 'tex'), '.webp').filter(f => !want.length || want.some(w => rel(f).includes(w)));
  for (const f of [...glbs, ...texs]) { const k = rel(f).replace(/^(glb|tex)\//, '').replace(/\.(glb|webp)$/, ''); if (ids.has(k)) fail(k, 'id 겹침: ' + ids.get(k) + ' · ' + rel(f)); ids.set(k, rel(f)); }
  for (const f of glbs) await checkGlb(f, totals);
  for (const f of texs) checkTex(f, totals);
  const groups = {};
  for (const [id, b] of totals) { const g = id.split('/').slice(0, 2).join('/'); groups[g] = (groups[g] || 0) + b; }
  for (const [g, b] of Object.entries(groups)) info(`sum  ${g.padEnd(20)} ${(b / MIB).toFixed(3)} MiB`);
  for (const [p, re] of Object.entries(PKG)) {
    const b = totals.filter(([id]) => re.test(id.replace(/\.(glb|webp)$/, ''))).reduce((s, [, x]) => s + x, 0);
    console.log(`pkg  ${p} ${(b / MIB).toFixed(3)} MiB / ${CAP[p]} MiB`);
    if (!want.length && b > CAP[p] * MIB) fail(p, `${(b / MIB).toFixed(3)} MiB > ${CAP[p]} MiB`);
  }
  console.log(fails ? `check: FAIL ${fails} (${warns} warn) · ${glbs.length} glb · ${texs.length} tex` : `check: PASS ${glbs.length} glb · ${texs.length} tex (${warns} warn)`);
  process.exit(fails ? 1 : 0);
}
main().catch(e => { console.log('check: FAIL ' + e.stack); process.exit(1); });
