# Feasibility spikes: Three.js r187 (WebGPURenderer + TSL) + Blender glTF for TKW/SKW

All work is in `/tmp/claude-0/-home-user-SKW/7742648a-7a7c-5efd-b5e7-4c312f4bed53/scratchpad/three/spike/` (written as `$SP` below). Nothing in the repo was touched. The only repo files used were a copy of `third/index.html` (to get a baseline in this browser) and read-only greps.

**Environment.** 4 vCPU, 15 GB RAM, Node 22.23.5, three 0.187.0, esbuild 0.28.2 (the same version the repo uses), Playwright Chromium **157.0.8103.78** (`/opt/pw-browsers/chromium-1243`; `chromium.launch()` uses the headless shell by default), Blender **4.0.2+dfsg-1ubuntu8** (Ubuntu apt package, `/usr/bin/blender`), @gltf-transform/cli 4.5.1.

## 0. Verdict

| Question | Result |
|---|---|
| Can three/webgpu + TSL + addons be one classic `<script>` / eval'd string? | **Yes.** It is an esbuild IIFE exposing `globalThis.THREE3`. The full bundle is 1385 KB minified / **415 KB gzip**. It works inside a build.js-style self-extracting HTML (gzip → base64 → DecompressionStream → `(0,eval)`). Two build fixes are needed: an `import.meta.url` define and an alias from bare `three` to `three.webgpu.js`. |
| WebGPU backend on SwiftShader | **Yes**, `renderer.backend.isWebGPUBackend === true`, but **only with the right flags** (see §2.1). The repo's current flags (`--use-webgpu-adapter=swiftshader`) kill the device as soon as anything is presented to a WebGPU canvas. |
| `forceWebGL: true` → WebGL2 backend | **Yes** (`isWebGLBackend`, ANGLE on Vulkan/SwiftShader). The images match the WebGPU ones. Without a usable WebGPU adapter, three **falls back to WebGL2 on its own**. |
| Pixel readback / screenshots | **Yes** on both backends: element screenshots, `canvas.toDataURL()` right after a render, and `renderer.readRenderTargetPixelsAsync()`. With the repo flags, WebGPU works **offscreen only** (RenderTarget + readback), which is the same idea as the current `G.test.snap`. |
| PBR + soft shadows + PMREM + SkinnedMesh + instancing + GTAO + bloom + TRAA/FXAA/SMAA + SSR + tone mapping | **All render on both backends with no console errors**. Screenshots were checked. |
| Frame time on SwiftShader, 640×360, full chain | WebGPU **~200–320 ms** (3–5 fps); WebGL2 **~100–125 ms** (8–10 fps). The first frame takes **2.3–3.4 s** (pipeline compilation). |
| Blender headless: procedural hard-surface + Cycles bake + glb | **Yes** after one fix: the Ubuntu Blender needs **numpy** for the glTF exporter. Build + 2×512² bake + 3 exports take 1.5 s total. A 2048² bake takes 9 s for color, 9 s for normal and 128 s for AO (64 spp). |
| Blender Draco export | **Not available** in the Ubuntu build (`libextern_draco.so` is missing). It fails **silently** and writes an uncompressed file. Use gltf-transform instead. |
| Rigged + animated glb → AnimationMixer, SkeletonUtils.clone | **Yes**. Two actions were exported (`Bend` 2.00 s, `Nod` 1.50 s). They play on the original and on a clone, and the bone world position is readable on the CPU. |
| gltf-transform meshopt / draco / webp / avif offline | **Yes** (wasm + prebuilt sharp, no network). **KTX2 (etc1s/uastc) is not available offline**: the `ktx` binary is missing and is not in apt. With the official KTX-Software 4.4.2 Linux release downloaded from GitHub it works, and three loads the KTX2 result on both backends. |

---

## 1. Bundling three r187 into one classic script

### 1.1 Files
- `$SP/three-entry.js` is the **full** entry:
  - `export * from 'three/webgpu'` and `export * as TSL from 'three/tsl'`
  - GLTFLoader, DRACOLoader, KTX2Loader, MeshoptDecoder, RoomEnvironment
  - `SkeletonUtils` and `BufferGeometryUtils` as namespaces
  - TSL display nodes: `bloom, ao (GTAO), ssr, traa, fxaa, smaa, denoise, dof, motionBlur, lut3D, film`
  - `CSMShadowNode` and `SkyMesh`
- `$SP/three-entry-min.js` is the minimal entry: renderer, TSL, GLTF+meshopt, RoomEnvironment, bloom/ao/traa/fxaa.
- `$SP/three-entry-named.js` imports a realistic **named** subset of about 70 classes and about 50 TSL functions. It shows how much tree-shaking can save.
- `$SP/build-bundle.js` builds all variants into `$SP/dist/` and prints the size table. Run it with `node build-bundle.js` and `node build-bundle.js named`.

The esbuild call:
```js
esbuild.build({ entryPoints:[entry], bundle:true, minify:true, format:'iife', globalName:'THREE3', target:'es2022',
  charset:'utf8', legalComments:'none', absWorkingDir: ROOT,
  define: { 'import.meta.url': '"https://three3.invalid/examples/jsm/loaders/x.js"' },   // PITFALL 1
  plugins: [{ name:'three-to-webgpu', setup(b){ b.onResolve({ filter:/^three$/ }, () => ({ path: ROOT+'/node_modules/three/build/three.webgpu.js' })); } }] }) // PITFALL 2
```

### 1.2 Sizes (bytes measured with Node zlib level 9; "b64(gzip)" = what build.js's self-extracting wrapper would store)

| Bundle | min | gzip9 | brotli | b64(gzip) | build time |
|---|---|---|---|---|---|
| `three3.iife.js` (full, alias on) | **1385 KB** | **415 KB** | 337 KB | **553 KB** | 2.6 s |
| `three3.noalias.iife.js` (full, no alias) | 1544 KB | 445 KB | 361 KB | 593 KB | 2.8 s |
| `three3.min.iife.js` (minimal entry) | 1203 KB | 333 KB | 265 KB | 444 KB | 2.3 s |
| `three3.named.iife.js` (named subset) | **957 KB** | **262 KB** | 213 KB | 350 KB | 1.8 s |
| `three3.readable.iife.js` (not minified) | 3647 KB | 696 KB | 514 KB | 928 KB | 7 s |

For scale, the whole current `third/index.html` is 425 KB. The full bundle roughly doubles the base HTML. `export *` stops tree-shaking: the WebGPU node system cannot be removed, so even the minimal entry is 1.2 MB minified. A generated named-import entry (made from a grep of `THREE3.X` usages at build time) saves about 150 KB gzip.

Decoders that are not inside the bundle (they are fetched by the loaders at runtime):
- Draco (gltf build): `draco_wasm_wrapper.js` 57 KB + `draco_decoder.wasm` 188 KB = **73 KB gzip**.
- Basis/KTX2: `basis_transcoder.js` 56 KB + `.wasm` 515 KB = **257 KB gzip**.
- The Meshopt decoder is **inside** the bundle (`meshopt_decoder.module.js` is 29 KB source with the wasm inlined as base64), so it needs nothing extra.

### 1.3 Single-HTML self-extracting test
`$SP/make-single.js` writes `$SP/www/single.html`. It mimics build.js `unpack()`: gzip+base64 payload → `DecompressionStream('gzip')` → `(0,eval)`. The payload is `three3.iife.js` + `glbdata.js` (7 glbs + Draco + Basis decoders as base64) + the glb scene script.
- Sizes: payload JS 3.67 MB → gzip 1.86 MB → HTML **2.48 MB**. Note `var THREE3` becomes a global under indirect eval.
- In Chromium (`__unpack`): `atobMs` 168 ms, `gunzipMs` 33 ms, eval start to first statement 64 ms.
- The page renders correctly: `shots/single.png`, WebGPU backend, no errors.

### 1.4 Base64 decode speed (`$SP/www/b64bench.html`, 20 MB of random data = 26.7 MB of base64)

| Method | ms |
|---|---|
| `Uint8Array.from(atob(z), c => c.charCodeAt(0))` (**what build.js l.74 uses today**) | **1387–1398** |
| `atob` + plain `for` loop with `charCodeAt` | 87–111 |
| `fetch('data:…;base64,…').arrayBuffer()` | 459–520 |
| `Uint8Array.fromBase64(b64)` (exists in Chrome 157) | **23–33** |

If tens of MB of assets ship inside the HTML, change the unpack wrapper and the asset decode to `Uint8Array.fromBase64 ?? loop`. Keep large binary assets **out of** the eval'd JS string, for example in separate `<script type="application/octet-stream" id=…>` base64 blocks, or at least as plain string literals that are decoded lazily. Compressed glb data (WebP, meshopt, Draco, KTX2) does not shrink under gzip, so the final HTML is about **1.33× the asset bytes** (rifle_png: glb 675 KB → base64 900 KB → gzip(base64) 636 KB → +33% when build.js base64s the gzip again).

---

## 2. Three.js test page in headless Chromium

Files:
- `$SP/serve.js`: static server on 127.0.0.1:8765.
- `$SP/www/scene.html`: the main scene.
- `$SP/run-scene.js`: case runner. Run it as `NODE_PATH=$(npm root -g) node run-scene.js <page> <case…>`. It writes `shots/<page>_<case>.png` and prints the JSON from `window.__result` plus non-log console lines.
- `$SP/logs_scene_matrix.txt`: the raw output of the matrix run.

`scene.html` contents (query params `webgl, w, h, post, aa=traa|fxaa|smaa|none, ao, bloom, ssr, shadow=pcf|vsm|none, env, compile, offscreen, frames`):
- `new WebGPURenderer({antialias:false, forceWebGL})`, `setPixelRatio(1)`, ACES tone mapping, `shadowMap.type = PCFShadowMap` (or VSM), then `await renderer.init()`.
- PMREM: `new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture` assigned to `scene.environment` (`environmentIntensity` 0.6). This takes 77–270 ms.
- DirectionalLight with `castShadow`, 2048² map, `shadow.radius = 4`, ortho bounds ±10 (call `updateProjectionMatrix()` after editing bounds); HemisphereLight.
- 5 `MeshStandardNodeMaterial` spheres (roughness ramp, metal and dielectric).
- `MeshPhysicalNodeMaterial` with clearcoat on a box, and a torus knot with clearcoat + sheen + iridescence.
- Emissive sphere with intensity 12 as the bloom source.
- `InstancedMesh` of 400 boxes with `setColorAt`.
- `SkinnedMesh`: a cylinder with a 3-bone chain built in code (`skinIndex`/`skinWeight` attributes), driven by an `AnimationClip` of two `QuaternionKeyframeTrack('b1.quaternion' …)` tracks and an `AnimationMixer`.
- Post chain (`RenderPipeline`; `PostProcessing` was renamed in r183):
```js
const scenePass = pass(scene, camera);
scenePass.setMRT(mrt({ output, normal: packNormalToRGB(normalView), velocity /*, metalrough: vec2(metalness, roughness) for SSR */ }));
scenePass.getTexture('normal').type = UnsignedByteType;
const sColor = scenePass.getTextureNode('output'), sDepth = scenePass.getTextureNode('depth'), sNormal = scenePass.getTextureNode('normal'), sVel = scenePass.getTextureNode('velocity');
const normalNode = sample(uv => unpackRGBToNormal(sNormal.sample(uv)));
const aoPass = ao(sDepth, normalNode, camera); aoPass.resolutionScale = 0.5; aoPass.radius.value = 0.5; aoPass.samples.value = 8;
let c = sColor.mul(aoPass.getTextureNode().sample(screenUV).r);
// SSR: c = blendColor(c, ssr(sColor, sDepth, normalNode, { metalnessNode: mr.r, roughnessNode: mr.g, camera }))  (resolutionScale .5)
c = c.add(bloom(c, 0.6, 0.3, 0.85));
pipeline.outputNode = traa(c, sDepth, sVel, camera);                       // TRAA in HDR; pipeline adds tone map + sRGB
// FXAA/SMAA must run AFTER tone mapping: pipeline.outputColorTransform = false; pipeline.outputNode = fxaa(renderOutput(c));
```
The cleaner AO variant documented in GTAONode r187 uses a normal/depth prepass and `scenePass.contextNode = builtinAOContext(aoTex.sample(screenUV).r)`. That applies AO to indirect light only but costs a second scene pass. It was not timed.

### 2.1 Chromium flags (the biggest pitfall)

`$SP/run-probe.js` checked which flag sets give an adapter. `$SP/www/raw.html` with `$SP/run-raw*.js` is a raw-WebGPU triangle test that needs no three.

| Flags | `requestAdapter()` | WebGPU **canvas** submit + `onSubmittedWorkDone`/`mapAsync` | WebGL2 |
|---|---|---|---|
| none | null | – | ANGLE Vulkan SwiftShader |
| `--enable-unsafe-webgpu` | swiftshader adapter (`isFallbackAdapter` true) | **FAIL** | yes |
| `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader` (**repo: verify.js:6, shot.js:12, verify_tkw_online.js:25**) | yes | **FAIL** | yes |
| `--enable-unsafe-webgpu --enable-features=Vulkan --use-angle=swiftshader` | yes | **FAIL** | yes |
| **`--enable-unsafe-webgpu --enable-features=Vulkan --use-vulkan=swiftshader --use-angle=vulkan`** | yes | **OK** (`shots/raw_vulkan_canvas.png` shows the triangle) | yes |
| 9 other variants (`--use-angle=swiftshader-webgl`, `--in-process-gpu`, `--disable-gpu-sandbox`, SkiaGraphite on/off, `channel:'chromium'` new headless, …) | yes | FAIL | yes |
| `--disable-gpu --disable-features=WebGPU` (repo "nowebgpu" case) | null | – | **yes (SwiftShader)** |

The failure looks like this:
- `OperationError: A valid external Instance reference no longer exists.` from `onSubmittedWorkDone`.
- `AbortError: Failed to execute 'mapAsync'…` from `mapAsync`.
- Then `device.lost` resolves with reason `destroyed`. Inside three it shows up as many `Instance dropped in popErrorScope` rejections and a blank canvas.

What triggers it: any submit that targets `context.getCurrentTexture()`, followed by any queue/map sync, even after a rAF or a timeout. Offscreen textures work with every flag set (`raw.html?off=1`: OK). Keeping the adapter alive (`window.__adapter`) or forcing GC makes no difference.

The current engine is affected in the same way. Its step mode renders into `G.test.tex` (offscreen) and `G.test.snap` uses `mapAsync`. That works here: `run-tkw-old.js` gives `G.test.run(3)` OK at about 1.3 s per tick (q=LOW, 960×540, including readback). Its live canvas path plus the watchdog's `onSubmittedWorkDone` (core.js l.589-595) would hit this bug, which is consistent with tests.md's "headless WebGPU canvas would be blank".

**Test recommendation.** Do both:
1. Switch the Playwright WebGPU flags to `['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=vulkan','--autoplay-policy=no-user-gesture-required']`. With this set the live canvas, `toDataURL`, the rAF loop and `onSubmittedWorkDone` all work.
2. Keep step-mode snapshots **offscreen**: `renderer.setRenderTarget(rt); pipeline.render(); renderer.setRenderTarget(null); await renderer.readRenderTargetPixelsAsync(rt,0,0,w,h)` → 2D `#snap` canvas. This is proven with the **old flags** too (case `gpu_repoflags_offscreen`: WebGPU, 192 ms/frame, mean 179.1, identical to the canvas image).

Readback details:
- The WebGL backend returns rows **bottom-up**; flip them. WebGPU returns them top-down.
- **Do not** set `rt.texture.colorSpace = SRGBColorSpace` on the offscreen target. The pipeline already applies sRGB, so it gets encoded twice and the image washes out (mean 217 instead of 179).

**Fallback behaviour change.** Without flags, or with `--disable-gpu --disable-features=WebGPU`, three logs `WebGPU is not available, running under WebGL2 backend` and **renders normally** (cases `auto_noflags`, `auto_nowebgpu`; `shots/scene_auto_nowebgpu.png`). So:
- verify.js:36's "no WebGPU → fatal screen" assertion becomes invalid.
- build.js `unpack()`'s "needs WebGPU" message (l.67) and core.js's `requestAdapter() → null` fatal must be reworded or moved to "no WebGPU *and* no WebGL2".

### 2.2 Results matrix (640×360 unless stated, SwiftShader, 30 measured frames after 5 warm-up frames)

Column meanings:
- `firstFrameMs` is the first `render()` plus waiting for the GPU (shader/pipeline compilation).
- `gpuDone` is render + `onSubmittedWorkDone` (WebGPU) or a fenceSync poll (WebGL), serialized per frame.
- `cpu` is JS submit time only.
- `rAF fps` is the throughput of the free-running `setAnimationLoop` over 3 s.

| Case (flags) | Backend | firstFrame ms | cpu ms | **gpuDone ms/frame** | rAF fps | errors |
|---|---|---|---|---|---|---|
| gpu_full (vk) GTAO+bloom+TRAA | WebGPU | 2369 | 9.1 | **316** (196 in a rerun) | 3.3 | 0 |
| gl_full (vk) | WebGL2 | 2615 | 6.8 | **122** | 25.1* | 0 |
| gl_full_repoflags | WebGL2 | 2314 | 4.4 | 102 | 10.6 | 0 |
| gpu_repoflags (old flags, canvas) | WebGPU | – | – | **fatal: Instance dropped** | – | 21 |
| gpu_repoflags_offscreen | WebGPU | 2989 | 3.8 | 192 | n/a | 0 |
| gpu_fxaa / gl_fxaa | GPU / GL | 3353 / 2185 | | 249 / 123 | 5.9 / 25.2* | 0 |
| gpu_smaa | WebGPU | 3256 | | 242 | 5.3 | 0 |
| gpu_noao (bloom+TRAA) | WebGPU | 3201 | | 183 | 6.1 | 0 |
| gpu_ssr / gl_ssr (+SSR half-res) | GPU / GL | 2701 / 2415 | | 237 / 139 | 5.0 / 22.5* | 0 |
| gpu_vsm (VSM shadows + FXAA) | WebGPU | 4321 | | **1149** | 1.5 | 0 |
| gpu_nopost / gl_nopost (shadows+PBR only) | GPU / GL | 2906 / 1773 | | 116 / 63 | 9.1 / 32.8* | 0 |
| gpu_1280 / gl_1280 (1280×720 full chain) | GPU / GL | 5075 / 2664 | | **1009 / 327** | 1.9 / 21.3* | 0 |
| gpu_compile / gl_compile (`await renderer.compileAsync(scene,camera)` first) | GPU / GL | 2720 / 2655 | | 196 / 110 | | 0 |
| auto_noflags / auto_nowebgpu | WebGL2 (auto) | 2455 / 2708 | | 98 / 102 | | 0 |

\* WebGL rAF numbers are pipelined and do not wait for the GPU. Use `gpuDone` for budgets. WebGPU timings varied by ±30% between identical runs.

Other measurements:
- Per-frame `renderer.info.render`: **36 draw calls**, 48,442 triangles (scene + shadow + post quads); 42 calls with SSR.
- `compileAsync` takes only ~230–250 ms but does **not** remove the first-frame cost (still ~2.7 s). Shadow-pass and post materials and the SwiftShader pipeline JIT happen at the first draw. Tests should render 1–2 warm-up frames before the timing windows (see tests.md §"Timing assumptions").
- Readback: `toDataURL()` in the same task after a render gives a 305 KB PNG, mean 179, 100% non-black, on **both** backends with vk flags. `readRenderTargetPixelsAsync(rt 64×36)` → `Uint8Array(9216)` with mean 105.2 (WebGPU) and 105.4 (WebGL2).
- Console:
  - Only deprecation warnings: `directionToColor()` → `packNormalToRGB()` and `colorToDirection()` → `unpackRGBToNormal()` (renamed in r187), and `DRACOLoader.setDecoderConfig` (removed in r194).
  - On WebGL: `GL Driver Message … GPU stall due to ReadPixels` (only because of my readback).

Screenshots checked: `scene_gpu_full.png` and `scene_gl_full.png` are visually identical apart from the animation phase. Both show PBR spheres, clearcoat box, iridescent knot, bloom halo, AO contact darkening and TRAA-smooth edges. `scene_gpu_shadowcheck.png` (env off) shows the PCF soft shadows clearly. Also checked: `scene_gpu_ssr.png`, `scene_gpu_vsm.png`, `scene_gpu_repoflags_offscreen.png` and `scene_auto_nowebgpu.png`.

### 2.3 TSL compute (relevant for the fx/particles port)
`$SP/www/compute.html` runs 20,000 particles with `instancedArray` positions and velocities, an `Fn().compute(N)` init and update with `If` and ground bounce, rendered by a `SpriteNodeMaterial` with `positionNode = pos.toAttribute()` and `sprite.count = N`.
- It runs on **both** backends. The WebGL2 backend uses transform feedback.
- Pixel counts are identical: 13,854 (WebGPU) vs 13,860 (WebGL2) lit pixels.
- `computeAsync(init)` takes 14–24 ms.

---

## 3. Blender (headless) → glb → three

### 3.1 Setup pitfalls
- Ubuntu's Blender runs on **system Python 3.12** (`/usr/bin/python3.12`). The default `python3` here is 3.13.
- The bundled glTF exporter imports **numpy**, which is not installed. Without it every export fails with `ModuleNotFoundError: No module named 'numpy'`.
- Fix used, with no system change:
  ```
  pip3 install --target $S/pydeps312 --python-version 3.12 --only-binary=:all: --platform manylinux2014_x86_64 "numpy<2.3"
  PYTHONPATH=$S/pydeps312 blender -b --factory-startup --python-use-system-env --python script.py -- <outdir>
  ```
  (`--python-use-system-env` is required so PYTHONPATH is honoured.) The alternative is `apt install python3-numpy`.
- **Draco**: `ERROR: Draco mesh compression is not available because library could not be found at /usr/bin/4.0/python/lib/python3.12/site-packages/libextern_draco.so`. The export **still succeeds without compression**: `rifle_draco.glb` has exactly the same 691,128 bytes as `rifle.glb`. Use gltf-transform for Draco or meshopt, or the official blender.org tarball if Draco from Blender is really wanted.
- API: `me.use_auto_smooth` / `auto_smooth_angle` exist in 4.0 but were removed in 4.1. Pin the Blender version in the pipeline docs.

### 3.2 Rifle (`$SP/blender_rifle.py`)
Steps:
1. Geometry: `bmesh.ops.create_cube` and `create_cone` for 11 parts (receiver, handguard, barrel, muzzle, magazine and grip rotated about X, stock, rail, scope tube, objective, mount). Then a **Bevel** modifier (width 3 mm, 2 segments, ANGLE limit, harden normals) and a **WeightedNormal** modifier, both applied. Then `uv.smart_project(66°, margin .02)`.
2. Material: Principled BSDF with noise → ColorRamp base color (gunmetal/polymer), a Voronoi → Bump normal, metallic 0.6, roughness 0.45.
3. Bake: Cycles CPU, 4 spp. `bake(type='DIFFUSE', pass_filter={'COLOR'})` into a 512² sRGB image, then `bake(type='NORMAL', normal_space='TANGENT')` into a 512² Non-Color image (AO optional with `BAKE_AO=1`). The baked image nodes are rewired into the BSDF (Image → Base Color; Image → Normal Map → Normal) and the procedural nodes are deleted, because the exporter only understands image textures.
4. Export: `export_scene.gltf(export_format='GLB', export_apply=True, export_image_format='AUTO'|'WEBP')`.

Run results (`out/blender_rifle.log`):
- `RIFLE_STATS {"geometry_s":0.06,"tris":1892,"verts":968,"bake_rifle_basecolor_s":0.5,"bake_rifle_normal_s":0.58,"export_rifle.glb":{"s":0.2,"bytes":691128},"export_rifle_webp.glb":{"s":0.07,"bytes":106556},"total_s":1.45}`. Wall time including Blender start: **1.96 s**.
- At 2048² (`BAKE_RES=2048 BAKE_AO=1 SUF=_2k`): basecolor 8.99 s, normal 8.79 s, **AO (64 spp) 127.6 s**. `rifle_2k.glb` (PNG) is 5.29 MB; `rifle_webp_2k.glb` is 248 KB.
- The baked textures were checked visually: `out/rifle_basecolor.png` shows UV islands with a noise pattern; `out/rifle_normal.png` shows fine Voronoi bump.
- The glb JSON has attributes `POSITION, NORMAL, TEXCOORD_0` and **no TANGENT**. Three then perturbs normals using screen-space derivatives. For a MikkTSpace-baked normal map, export with `export_tangents=True` to avoid seams. This was not compared visually.

### 3.3 Character (`$SP/blender_char.py`)
- Armature `Rig` with bones `Root (0→0.95) → Spine (→1.50) → Head (→1.85)`, connected.
- Body built from boxes (legs, torso, arms, head), each subdivided with 4 cuts.
- Weights are assigned by height with smoothstep blends at 0.85–1.05 and 1.48–1.56, so no auto-weights are needed. There is an Armature modifier.
- Two actions with keyframed `rotation_euler`: `Bend` (Spine X 0.6, Head X -0.3, frames 1–48) and `Nod` (Head Z ±0.7, frames 1–36), both with `use_fake_user`.
- Export: `export_skins=True, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True` → `char.glb` **77,100 bytes**, build 0.05 s, export 0.16 s. The JSON has 1 skin, animations `['Bend','Nod']`, and attributes `JOINTS_0, WEIGHTS_0`.

### 3.4 Loading in three (`$SP/www/glb.html`, data from `$SP/make-glbdata.js` → `out/glbdata.js`, all base64 as if inlined)

Loader setup:
```js
const mgr = new LoadingManager(); mgr.setURLModifier(u => u.endsWith('draco_wasm_wrapper.js') ? dracoJSBlobURL : u.endsWith('draco_decoder.wasm') ? dracoWasmBlobURL
                                                   : u.endsWith('basis_transcoder.js') ? basisJSBlobURL : u.endsWith('basis_transcoder.wasm') ? basisWasmBlobURL : u);
const draco = new DRACOLoader(mgr); draco.setDecoderPath('embedded/');          // decoder bytes come from base64 → Blob URLs
const ktx2 = new KTX2Loader(mgr).setTranscoderPath('embedded/').detectSupport(renderer);
const loader = new GLTFLoader(); loader.setDRACOLoader(draco); loader.setMeshoptDecoder(MeshoptDecoder); loader.setKTX2Loader(ktx2);
const gltf = await loader.parseAsync(bytes.buffer, '');
```
For animated assets: `new AnimationMixer(gltf.scene).clipAction(clip).play()`, plus a clone via `SkeletonUtils.clone(gltf.scene)` playing the other clip.

Parse times on WebGPU (WebGL2 values are similar), all with no errors:

| asset | glb | parse ms | notes |
|---|---|---|---|
| rifle_png (Blender, PNG) | 675 KB | 26–37 | map + normalMap 512² |
| rifle_webp_blender (Blender `export_image_format='WEBP'`) | 104 KB | 9–24 | |
| rifle_draco (gltf-transform draco) | 608 KB | 34–50 | Draco worker from Blob URL |
| rifle_meshopt_webp (gltf-transform optimize meshopt+webp) | 57 KB | 12–20 | |
| rifle_ktx2_etc1s (+meshopt) | 102.5 KB | **106–225** | Basis transcode; `isCompressedTexture`, format 37492 (ETC2 on SwiftShader) |
| char (skinned + 2 clips) | 75 KB | 4–9 | |
| char_meshopt (optimize) | 10.7 KB | 2–7 | tris 1800 → **514** (see pitfall) |

- `cloneOk: true`.
- After `mixer.update` + `scene.updateMatrixWorld(true)`, `Head` bone `getWorldPosition` = `[0.75, 1.404, -0.289]` (rest position is (0.75, 1.5, -0.6), so the Bend pose is applied). This is the kind of CPU-side socket read the game needs for muzzle, eye and hand positions.
- Screenshots: `shots/glb_glb_gpu.png`, `glb_glb_gl.png` and `glb_glb_gpu_off.png` (5 rifles: PNG/WebP/Draco/meshopt+WebP/KTX2, all identical; 4 characters: 2 assets × original+clone, Nod head tilt visible, soft shadows), and `shots/single.png` (the same scene from the single self-extracting HTML).

---

## 4. gltf-transform CLI 4.5.1 (`npm i @gltf-transform/cli`, run as `$S/node_modules/.bin/gltf-transform`)

Native dependencies installed offline with npm: `sharp` 0.35.6 with prebuilt `@img/sharp-libvips-linux-x64` (libvips 8.18.8, webp 1.6.0, aom/heif), `draco3dgltf` (wasm), `meshoptimizer` (wasm), `ktx-parse`.

| Command (input `rifle.glb` 691,128 B; char.glb 77,100 B) | rc | time | output bytes |
|---|---|---|---|
| `meshopt rifle.glb rifle_meshopt.glb` | 0 | 264 ms | 634,420 (geometry ~80 KB → ~23 KB) |
| `draco rifle.glb rifle_gtdraco.glb` | 0 | 362 ms | 622,280 (geometry → ~11 KB) |
| `webp rifle.glb rifle_gtwebp.glb --quality 85` | 0 | 345 ms | 129,560 |
| `optimize rifle.glb rifle_opt.glb --compress meshopt --texture-compress webp` | 0 | 403 ms | **58,324** |
| `avif rifle.glb rifle_avif.glb` | 0 | 1541 ms | 102,916 |
| `resize … --width 256 --height 256` | 0 | 311 ms | 249,500 |
| `meshopt char.glb` / `optimize char.glb --compress meshopt` | 0 | ~300 ms | 15,876 / 10,984 |
| `etc1s` / `uastc` (no ktx installed) | **1** | | `error: Command failed: command -v ktx …` |
| `etc1s` / `uastc` with KTX-Software 4.4.2 (`ktx`/`toktx` from the GitHub release tarball, `PATH=$K/bin LD_LIBRARY_PATH=$K/lib`) | 0 | 654 / 926 ms (2k etc1s: 2676 ms) | 161,720 / 519,824 (2k: 5.29 MB → 804 KB) |

`toktx` and `ktx` are **not** installed and are **not** in Ubuntu apt (`apt-cache search ktx` only finds a Quake mod). The GitHub API returns 403 through the proxy, but the direct release URL `https://github.com/KhronosGroup/KTX-Software/releases/download/v4.4.2/KTX-Software-4.4.2-Linux-x86_64.tar.bz2` (7.0 MB) downloads. It was extracted into its own folder (`$S/ktxdl/x/…`).

**Pitfall:** `gltf-transform optimize` **simplifies meshes by default**. The character went from 1800 to 514 triangles and the rifle from 1892 to 1854. For hand-made art use `--simplify false`. Also consider `--join false --flatten false --instance false` so named nodes and bones that the game uses as sockets survive.

---

## 5. What this means for the port (exact list)

**Build (`source/build.js`):**
1. Add a vendored step that runs esbuild on a `three-entry.js` (or a generated named-import entry). It needs the `import.meta.url` define and the `three` → `three.webgpu.js` alias. Prepend the IIFE (it defines `THREE3`) to the module concatenation before gzip.
2. Embed asset blobs separately from the JS string.
3. Change `Uint8Array.from(atob(z), …)` to `Uint8Array.fromBase64?.(z) ?? loop`. This is 40× faster at 20 MB.
4. Rewrite the "needs WebGPU" texts, because WebGL2 fallback now works.

**Engine runtime:**
- Renderer: `new WebGPURenderer({antialias:false})` + `await renderer.init()`. Read `renderer.backend.isWebGPUBackend` for the diag/pill.
- Use `RenderPipeline` (not `PostProcessing`).
- Shadows: PCF with `shadow.radius` (soft, 5-tap Vogel, cleaned by TRAA). **Avoid VSM**: about 6× more expensive on SwiftShader, 1.15 s/frame. `PCFSoftShadowMap` has been removed: WebGPURenderer warns and falls back to PCFShadowMap.
- Tier mapping suggestion:

  | Tiers | Post chain |
  |---|---|
  | 1–2 | no post |
  | 3–5 | bloom + FXAA |
  | 6+ | GTAO half-res + bloom + TRAA |
  | 8+ | SSR |

  FXAA/SMAA need `outputColorTransform=false` + `renderOutput()`. TRAA needs a `velocity` MRT and MSAA off.

**Tests:**
- Switch the flags to the vk set (§2.1).
- Do step-mode snapshots via an offscreen RT + `readRenderTargetPixelsAsync` (flip on WebGL).
- Render warm-up frames before timing windows (first frame 2.3–5 s).
- Budget roughly 100–320 ms per frame at 640×360 with the full chain, and about 1 s at 1280×720 on WebGPU/SwiftShader. Use smaller test viewports or `q=LOW` without post.
- Add a `forceWebGL` run to every visual test.
- Drop or replace the "nowebgpu → fatal" assertion in verify.js.
- Restrict the watchdog `onSubmittedWorkDone` to `backend.isWebGPUBackend`.

**Assets:**
- Blender 4.0 scripts run headless as above (numpy via PYTHONPATH).
- Bake on CPU: 512² takes about 0.5 s per map; 2048² about 9 s per map; AO 64 spp at 2k about 2 min.
- Export with `export_tangents=True` for normal maps.
- Post-process with `gltf-transform optimize --compress meshopt --texture-compress webp --simplify false`. This was the best size here (57 KB vs 691 KB). Meshopt also compresses animations and needs no extra decoder download.
- Use Draco only if needed (+73 KB gzip decoder, Blob worker).
- KTX2 ETC1S only if GPU memory matters: +257 KB gzip transcoder, 100–225 ms transcode per 2 maps on SwiftShader, and the `ktx` binary must be vendored into the pipeline.

**Risks:**
- The headless WebGPU canvas bug depends on the Chromium version (it was seen on 157). Pin the flags and keep the offscreen path as a fallback.
- Bundle size: +415 KB gzip on a 425 KB game.
- First-frame compile stalls. `compileAsync` does not cover post/shadow pipelines.
- r187 API churn (renamed TSL functions, deprecated `setDecoderConfig` in r194, `RenderPipeline` rename): pin `three@0.187.0`.

---

## 6. Reproduce (exact commands)
```bash
S=/tmp/claude-0/-home-user-SKW/7742648a-7a7c-5efd-b5e7-4c312f4bed53/scratchpad/three; SP=$S/spike; cd $SP
npm i --prefix $S esbuild@0.28.2 @gltf-transform/cli          # three@0.187.0 already there
node build-bundle.js && node build-bundle.js named           # dist/three3*.iife.js + size table
export NODE_PATH=$(npm root -g)
node run-probe.js                                            # adapter/WebGL2 per flag set
node run-raw-flags.js                                        # raw WebGPU canvas survival per flag set
node run-scene.js scene gpu_full gl_full gpu_repoflags gpu_repoflags_offscreen auto_noflags auto_nowebgpu   # see CASES in run-scene.js
node run-scene.js compute cmp_gpu cmp_gl
pip3 install --target $S/pydeps312 --python-version 3.12 --only-binary=:all: --platform manylinux2014_x86_64 "numpy<2.3"
export PYTHONPATH=$S/pydeps312
blender -b --factory-startup --python-use-system-env --python blender_rifle.py -- $SP/out
BAKE_RES=2048 BAKE_AO=1 SUF=_2k blender -b --factory-startup --python-use-system-env --python blender_rifle.py -- $SP/out
blender -b --factory-startup --python-use-system-env --python blender_char.py -- $SP/out
cd out && ../../node_modules/.bin/gltf-transform optimize rifle.glb rifle_opt.glb --compress meshopt --texture-compress webp   # add --simplify false for art
../../node_modules/.bin/gltf-transform draco rifle.glb rifle_gtdraco.glb && ../../node_modules/.bin/gltf-transform optimize char.glb char_opt.glb --compress meshopt
PATH=$S/ktxdl/x/KTX-Software-4.4.2-Linux-x86_64/bin:$PATH LD_LIBRARY_PATH=$S/ktxdl/x/KTX-Software-4.4.2-Linux-x86_64/lib ../../node_modules/.bin/gltf-transform etc1s rifle.glb rifle_etc1s.glb
cd .. && node make-glbdata.js rifle_png=out/rifle.glb rifle_webp_blender=out/rifle_webp.glb rifle_draco=out/rifle_gtdraco.glb rifle_meshopt_webp=out/rifle_opt.glb rifle_ktx2_etc1s=out/rifle_etc1s_meshopt.glb char=out/char.glb char_meshopt=out/char_opt.glb
node run-scene.js glb glb_gpu glb_gl glb_gpu_off
node make-single.js && node run-single.js                    # single self-extracting HTML + base64 decode bench
```
