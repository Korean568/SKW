'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'); // node source/vendor/build-three3.js → source/vendor/three3.js (committed; CI never runs npm for three)
const D = __dirname, ENTRY = path.join(D, 'three3-entry.js'), OUT = path.join(D, 'three3.js'); // pins: three 0.187.0 + esbuild 0.28.2 (recipe: spike/build-bundle.js)
const PIN = { three: '0.187.0', esbuild: '0.28.2' };
const die = m => { console.error('[build-three3] ' + m); process.exit(1); };
const dirs = [process.env.THREE3_NODE_MODULES, ...(process.env.NODE_PATH || '').split(path.delimiter), path.join(D, 'node_modules'), path.join(D, '..', '..', 'tools', 'node_modules')].filter(Boolean); // $S/node_modules comes in through NODE_PATH (env.sh)
const find = p => dirs.find(d => fs.existsSync(path.join(d, p, 'package.json')));
const NM = find('three') || die('three ' + PIN.three + ' not found (set NODE_PATH or THREE3_NODE_MODULES)');
const EB = find('esbuild') || NM;
const ver = (d, p) => JSON.parse(fs.readFileSync(path.join(d, p, 'package.json'), 'utf8')).version;
if (ver(NM, 'three') !== PIN.three) die(`three ${ver(NM, 'three')} in ${NM} — pinned ${PIN.three}`);
const esbuild = require(path.join(EB, 'esbuild'));
if (esbuild.version !== PIN.esbuild) die(`esbuild ${esbuild.version} — pinned ${PIN.esbuild}`);
const T = path.join(NM, 'three');
const RNG = 'let _s3=0x2545F491;const _r3=()=>{_s3^=_s3<<13;_s3^=_s3>>>17;_s3^=_s3<<5;return(_s3>>>0)/4294967296;};\n'; // private seeded xorshift32: three's generateUUID / random() never touch the game's (test-seeded) Math.random (DESIGN §1.2, verify_diff GOLD)
let swapped = 0;
const plugin = { name: 'three3', setup(b) {
  b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(T, 'build', 'three.webgpu.js') })); // addons import bare 'three' → the webgpu build (one copy of the classes)
  b.onLoad({ filter: /[\\/]three[\\/](build[\\/]three\.core\.js|src[\\/]math[\\/]MathUtils\.js)$/ }, a => { // MathUtils lives in build/three.core.js in the bundle (three/webgpu imports the prebuilt core)
    const src = fs.readFileSync(a.path, 'utf8'), n = (src.match(/Math\.random\(\)/g) || []).length;
    swapped += n;
    return { contents: n ? RNG + src.replace(/Math\.random\(\)/g, '_r3()') : src, loader: 'js' };
  });
} };
const sha = crypto.createHash('sha256').update(fs.readFileSync(ENTRY)).digest('hex');
const LIC = fs.readFileSync(path.join(T, 'LICENSE'), 'utf8').trim().replace(/\*\//g, '* /');
const banner = `/*! three3.js — three@${PIN.three} (r${PIN.three.split('.')[1]}) three/webgpu + TSL + addons as one IIFE (globalThis.THREE3), built by source/vendor/build-three3.js with esbuild ${PIN.esbuild}; entry three3-entry.js sha256 ${sha}; Math.random → private xorshift _r3\n${LIC}\n\nmeshoptimizer decoder (examples/jsm/libs/meshopt_decoder.module.js): MIT License, Copyright (C) 2016-2026, by Arseny Kapoulkine (arseny.kapoulkine@gmail.com) */`;
(async () => {
const r = await esbuild.build({ entryPoints: [ENTRY], bundle: true, minify: true, format: 'iife', globalName: 'THREE3', target: 'es2022', charset: 'utf8', legalComments: 'none', write: false,
  absWorkingDir: D, nodePaths: [NM], define: { 'import.meta.url': '"https://three3.invalid/examples/jsm/loaders/x.js"' }, plugins: [plugin], banner: { js: banner }, logLevel: 'warning', metafile: true });
if (r.errors.length) die(r.errors.map(e => e.text).join('\n'));
const code = Buffer.from(r.outputFiles[0].contents), s = code.toString('utf8');
if (!swapped) die('Math.random() was not found in three.core.js — the r187 layout changed, check the onLoad filter');
const stray = (s.match(/Math\.random\(/g) || []).length;
if (stray) die(`${stray} Math.random( left in three3.js (G-RAND) — add the file to the onLoad filter`);
if (!/^var THREE3=/m.test(s)) die('no var THREE3= in the output');
const old = fs.existsSync(OUT) ? fs.readFileSync(OUT) : null;
fs.writeFileSync(OUT, code);
const gz = zlib.gzipSync(code, { level: 9 }).length;
console.log(`[build-three3] three ${PIN.three} · esbuild ${PIN.esbuild} · ${Object.keys(r.metafile.inputs).length} inputs · Math.random → _r3: ${swapped} · ${OUT}: ${(code.length / 1024).toFixed(0)} KB · gzip ${(gz / 1024).toFixed(0)} KB · sha256 ${crypto.createHash('sha256').update(code).digest('hex').slice(0, 16)}… · ${old ? (old.equals(code) ? 'unchanged' : 'CHANGED') : 'new'}`);
})().catch(e => die(e.message));
