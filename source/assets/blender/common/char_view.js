'use strict'; // A5 local viewer (PEOPLE3 §3): node char_view.js --set <name> --kind rok --seed 3 [--vr 1] --glb char_rok:body,char_heads:head_m0+hair_m0 --poses stand,aim,kneel [--morph blink=1,jawOpen=.5] [--views full,face] [--out dir] — poses the real glbs with mod_people PAL (CPU half, Node vm) = engine skinning, then renders them in Blender (char_view.py)
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), { spawnSync } = require('child_process');
const HERE = __dirname, A = path.join(HERE, '..', '..'), SRC = path.join(A, '..'), GLB = path.join(A, 'glb', 'common'), S = process.env.S || path.join(os.tmpdir(), 'skw3');
const MK = require(path.join(A, 'make.js'));
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const NB = 20, KN = ['rok', 'mask', 'nk', 'civ', 'nko', 'nkf', 'vil', 'suit'];

function people() { // mod_people in a vm (same bootstrap as verify_people3, logic only)
  const rd = f => fs.readFileSync(path.join(SRC, f), 'utf8'), ctx = vm.createContext({ console, URLSearchParams, performance });
  const core = rd('core.js'), i0 = core.indexOf('const V3 = {'), i1 = core.indexOf('G.err =');
  vm.runInContext(`const G={mods:{},order:[],errors:[],params:new URLSearchParams(''),time:0,dt:1/60,frame:0,fps:60,keys:{},lights:[],modelData:{},targets:{w:1280,h:720,cw:1280,ch:720},cam:{pos:[0,1.6,-3.2],target:[0,1.2,0],up:[0,1,0],fov:.87},Q:{level:1,tier:4,peopleShadowM:25}};
globalThis.G=G;G.register=(n,h)=>{G.mods[n]=h;G.order.push(h);};G.err=m=>{G.errors.push(String(m));};` + core.slice(i0, i1) + ';globalThis.V3=V3;globalThis.M4=M4;', ctx);
  for (const f of ['mod_people.js', 'mod_guns.js']) vm.runInContext(rd(f), ctx, { filename: f });
  return ctx.G;
}

function poseAll(kind, seed, vr, poses, extra) { // → [{pose, pal: Float32Array(18*16), X: Float32Array(32)}] person at the origin facing +Z
  const G = people(), P3 = G.people, { PAL } = P3.data3();
  const L = poses.map((ps, i) => P3.add(kind, Object.assign({ seed, vr, p: [i * 40, 0, 0], yaw: 0, pose: ps, gun: /aim|fire|kneel|crouch/.test(ps) ? 'k2c1' : 0, aim: [i * 40, 1.35, 8], look: [i * 40, 1.6, 6] }, extra || {})));
  for (let f = 0; f < 60; f++) { G.time += 1 / 30; G.dt = 1 / 30; G.frame++; G.mods.people.prepare(); }
  if (G.errors.length) throw new Error('mod_people: ' + G.errors.join(' | '));
  const RS = P3.data3().RS;
  return L.map((P, i) => { const r = RS.find(x => x.P === P), o = r.slot * NB * 16, pal = Float32Array.from(PAL.subarray(o, o + 18 * 16)), X = Float32Array.from(PAL.subarray(o + 18 * 16, o + 20 * 16)); for (let b = 0; b < 18; b++)pal[b * 16 + 12] -= i * 40; return { pose: poses[i], pal, X }; });
}

async function posed(spec, pal, morph, out) { // spec = [[file, [nodes]]] → static glb (skinned on the CPU with PAL rows = engine formula, morphs applied)
  const { io } = await MK.gtIO(), lib = n => { try { return require(n); } catch (e) { return require(require.resolve(n, { paths: [path.join(S, 'node_modules'), path.join(A, '..', '..', 'tools', 'node_modules')] })); } };
  const F = lib('@gltf-transform/functions');
  let base = null;
  for (const [file, nodes] of spec) {
    const doc = await io.read(file.includes('/') ? file : path.join(GLB, file + '.glb'));
    await doc.transform(F.dequantize());
    const root = doc.getRoot();
    for (const nd of root.listNodes()) {
      const me = nd.getMesh(); if (!me) continue;
      if (!nodes.includes(nd.getName())) { nd.dispose(); continue; }
      const tn = (me.getExtras() || {}).targetNames || [], w = tn.map(n => morph[n] || 0);
      for (const p of me.listPrimitives()) {
        const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), Jt = p.getAttribute('JOINTS_0'), Wt = p.getAttribute('WEIGHTS_0'), n = P.getCount();
        const pa = P.getArray().slice(), na = N ? N.getArray().slice() : null, ja = Jt.getArray(), wa = Wt.getArray();
        p.listTargets().forEach((t, k) => { if (!w[k]) return; const d = t.getAttribute('POSITION'); if (d) { const da = d.getArray(); for (let i = 0; i < da.length; i++)pa[i] += w[k] * da[i]; } });
        const po = new Float32Array(n * 3), no = new Float32Array(n * 3);
        for (let v = 0; v < n; v++) {
          for (let c = 0; c < 4; c++) {
            const wt = wa[v * 4 + c]; if (!wt) continue; const o = ja[v * 4 + c] * 16, x = pa[v * 3], y = pa[v * 3 + 1], z = pa[v * 3 + 2];
            for (let r = 0; r < 3; r++) { po[v * 3 + r] += wt * (pal[o + r] * x + pal[o + 4 + r] * y + pal[o + 8 + r] * z + pal[o + 12 + r]); if (na) no[v * 3 + r] += wt * (pal[o + r] * na[v * 3] + pal[o + 4 + r] * na[v * 3 + 1] + pal[o + 8 + r] * na[v * 3 + 2]); }
          }
          const l = Math.hypot(no[v * 3], no[v * 3 + 1], no[v * 3 + 2]) || 1; for (let r = 0; r < 3; r++)no[v * 3 + r] /= l;
        }
        P.setArray(po); if (N) N.setArray(no);
        for (const t of p.listTargets()) { p.removeTarget(t); t.dispose(); }
        p.setAttribute('JOINTS_0', null); p.setAttribute('WEIGHTS_0', null);
      }
      me.setWeights([]); nd.setSkin(null);
    }
    for (const sk of root.listSkins()) sk.dispose();
    for (const e of root.listExtensionsUsed()) if (/meshopt|quantization|webp/.test(e.extensionName)) e.dispose();
    const sharp = lib('sharp'); for (const t of root.listTextures()) if (t.getMimeType() === 'image/webp') { t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).png().toBuffer())).setMimeType('image/png'); t.setURI((t.getURI() || t.getName() || 'tex').replace(/\.webp$/, '') + '.png'); } // Blender 4.0 imports no webp
    await doc.transform(F.prune());
    if (!base) base = doc; else { const { mergeDocuments } = F; if (mergeDocuments) mergeDocuments(base, doc); else base.merge(doc); }
  }
  for (const s of base.getRoot().listScenes().slice(1)) { for (const c of s.listChildren()) base.getRoot().listScenes()[0].addChild(c); s.dispose(); }
  await base.transform(F.unpartition()); await io.write(out, base);
}

(async () => {
  const set = opt('set', 'view'), kind = opt('kind', 'rok'), seed = +opt('seed', 3), vr = +opt('vr', 0), poses = opt('poses', 'stand').split(','), views = opt('views', 'full'), out = opt('out', path.join(S, 'shots', 'assets', 'A5'));
  const spec = opt('glb', 'char_rok:body').split(',').map(s => { const [f, n] = s.split(':'); return [f, n.split('+')]; });
  const morph = Object.fromEntries((opt('morph', '') || '').split(',').filter(Boolean).map(s => { const [k, v] = s.split('='); return [k, +v]; }));
  const tmp = path.join(S, 'tmp', 'a5view', set); fs.mkdirSync(tmp, { recursive: true }); fs.mkdirSync(out, { recursive: true });
  const R = poseAll(kind, seed, vr, poses), jobs = [];
  for (const r of R) { const f = path.join(tmp, r.pose + '.glb'); await posed(spec, r.pal, morph, f); jobs.push({ glb: f, prefix: path.join(out, set + '_' + r.pose), views: r.pose === 'stand' ? views : 'q34' }); }
  const jf = path.join(tmp, 'jobs.json'); fs.writeFileSync(jf, JSON.stringify({ jobs, spp: +opt('spp', 32), size: +opt('size', 512) }));
  if (a.includes('--norender')) return console.log('posed:', jobs.map(j => j.glb).join(' '));
  const h = a.includes('--nolock') ? null : 'h', cmd = ['blender', '-b', '--factory-startup', '--python-use-system-env', '--python', path.join(HERE, 'char_view.py'), '--', jf];
  const r = spawnSync(h || cmd[0], h ? cmd : cmd.slice(1), { encoding: 'utf8', maxBuffer: 256 << 20, env: { ...process.env, PYTHONPATH: path.join(S, 'pydeps312') } });
  for (const l of ((r.stdout || '') + (r.stderr || '')).split('\n')) if (/^\[view\]|Error|Traceback|File "/.test(l)) console.log('  ' + l);
  process.exit(r.status || 0);
})().catch(e => { console.log('char_view: FAIL ' + (e.stack || e)); process.exit(1); });
