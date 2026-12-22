# ENGINE 3 — Three.js r187 port of TKW + SKW (FINAL design, 2026-12-14 12:00; critic round 2 applied)

Owner goal: both games on Three.js `three@0.187.0` (`three/webgpu` `WebGPURenderer`, automatic WebGL2 fallback) with Blender-made embedded models, a "wow" look, and a CPU worker pool of `floor(hardwareConcurrency*0.75)` (min 1) doing real work. **Staggered release: TKW 2.00 Wed 2026-12-16 20:00, SKW Thu 2026-12-17 18:00** (hard stop Fri 12-18 morning). Web + update feeds + itch only; app shells are not rebuilt this week (they already run the new build on WebGPU devices).

Honest framing for the owner: we can reach a **modern AAA-style look in stills and in motion on mid/high GPUs** (PBR, real soft shadows, ambient occlusion, temporal AA, volumetric clouds/light shafts, bloom, filmic grade, Blender hard-surface models with baked wear) in 3.5 days. Not reachable this week: photoscanned humans, mocap animation, full ray tracing, hand-authored 4K textures everywhere. Characters stay procedural bodies with much better shading plus Blender gear. About 30 Blender **hero** assets (guns, helis, bomber, base kit, Mi-8, pines, gear) are reviewed against references; everything else stays procedural with new PBR materials. Most players will run tiers 2–4, so the night "wow" pack is designed to show from tier 3 up (§2.2), and the owner signs off on t2/t4 shots, not only t10.

Inputs (read; this doc replaces most code reading): `understand/{core,people,arms,tkwground,tkwair,tests,spike}.md`, `source/CONTRACT.md` (TKW section on top). Paths below: `S=/tmp/claude-0/s/018716158753/scratchpad/three`, repo `R=/home/user/SKW`, base commit `0d648b0` (branch `claude/vigilant-lovelace-4stusw`).

Verified while writing this (not assumptions):
- `node source/build.js` with esbuild 0.28.2 from `$S/node_modules` reproduces `shipwar/index.html` **byte-identically today** (97,494 B). The Ship War gate is a plain `cmp`.
- r187 `NodeMaterial.setupPosition` applies `positionNode` **after** morph, skinning and instancing (NodeMaterial.js L770–806). Pre-skin deformations must therefore be **morph targets**.
- r187 has `MeshSSSNodeMaterial`, `VolumeNodeMaterial`, `CSMShadowNode`, `TileShadowNode`, `ClusteredLighting` (WebGPU), and the TSL display nodes `GTAONode SSRNode SSGINode TRAANode TAAUNode FXAANode SMAANode BloomNode GodraysNode LensflareNode lensDirt FilmNode Lut3DNode DepthOfFieldNode MotionBlur FSR1Node OITPassNode`, `PassNode.setResolutionScale()`, `Renderer.onDeviceLost`, `resolveTimestampsAsync`, `compileAsync`, `readRenderTargetPixelsAsync`, `setConsoleFunction`, the `reversedDepthBuffer` option (WebGL2 needs `EXT_clip_control`, otherwise three **warns** and falls back), and `MeshoptDecoder.useWorkers(n)`.
- No story module draws an ocean. `mod_ocean` is naval-only, and `sea` in the stories only drives audio and `env.sea`. So "naval scenes in the stories" need no water renderer. The only water to render is the TKW heli-segment river.
- Raw old-GPU references outside the frozen files (`G.dev|shader|layout|HDR|DEPTH|bg0|fmt`): people 10, tkwmap 11, ruins 12, tkwair 6, cabin 10, village 8, palace 8, grounds 10; `G.draw/addMesh` users: arms, story3, tkwair; `G.meshes` readers: mod_arms L754, mod_story3 L660. Story modules 2–5 and the glue modules only use `G.project/lights/addLight/fx/post.flash` (no raw GPU).
- r187 `Renderer.render()` always calls `_animation.start()` (a permanent rAF that runs `nodeFrame.update()`); `Animation.setContext()` exists, so step mode can stub it. `WebGPUBackend` passes `parameters.requiredLimits` (default `{}`) to `requestDevice`.
- verify_diff compares the count and per-module order of `Math.random` calls (module from the stack) against GOLD; core/gpu/sky/post/mesh/fx make 0 calls today, people 2, tkwair 1, arms 1.

## 0. Decisions log (critic round 2, 25 points)

| # | point | decision |
|---|---|---|
| 1 | null-GPU shim so unported modules boot on core3 | **Accept.** core3 ships `G.dev` Proxy / `G.shader` / `G.layout` / `G.bg0` → `{}`, `G.HDR`/`G.DEPTH`/`G.fmt` strings, `G.legacyHits` counter; removed hooks are never called. M5 gate G-LEGACY then the shim is deleted (§1.5). |
| 2 | three's `generateUUID` consumes game `Math.random` → verify_diff GOLD | **Accept.** build-three3.js patches `MathUtils.js` to a private xorshift; build asserts 0 stray `Math.random`; `verify_diff same` added to P09/P10a/P10b/P19 acceptance; mod_people L616 untouched (§1.2). |
| 3 | own rAF races three's internal rAF | **Accept.** Live: `renderer.setAnimationLoop`; step: stubbed animation context + `stepFrame()` (`info.reset`, `nodeFrame.update`) per stepped frame (§1.6). |
| 4 | 2 heavy slots flaky for multi-page suites | **Accept.** `hx` exclusive lock (both slots) for multi-page suites; `?pool=1` default under `navigator.webdriver`; minimal t1 boot jobs under webdriver; G-VIS at 640×360; heavy budget ≤ 12 min per agent-hour, lead watches `$L/queue.log` (§5.0). |
| 5 | no real buffer; stagger releases | **Accept.** TKW RC Wed 12:00 → TKW 2.00 Wed 20:00; SKW RC Thu 10:00 → SKW Thu 18:00 (§5.3). |
| 6 | people3 critical path under-scoped | **Accept.** Split P10a (geometry/skin/mask, 4 h, starts Mon 12:00 with pure-JS phase) + P10b (TSL materials in new `mod_pmat3.js`, 5 h, starts Mon 16:00); owner face sign-off Tue 12:00. |
| 7 | SKW packages infeasible at 6 h with Blender kits | **Accept.** C7 is the default: SKW ports use procedural geometry → BufferGeometry + TSL PBR + common assets. Optional SKW hero kit = package A4, merged only if check.js + G-VIS pass by Wed 14:00. |
| 8 | drop app-shell rebuilds this week | **Accept.** C11 default: web + feeds + itch only; shells (minSdk, iOS target, caps, gpuStatus) next week; feeds stay under old caps (§6). |
| 9 | async segment jobs pop in under `?step` | **Accept (modified).** `G.pending` set; `G.test.run` and `G.ready` await it; `pool.frame` inline under step; `run/map` stay on workers (pure, deterministic) but are tracked in `G.pending`. |
| 10 | default WebGPU limits → 16 sampled textures | **Accept.** Request adapter `maxSampledTexturesPerShaderStage`/`maxSamplersPerShaderStage`; at 16: CSM ≤ 3, spot shadows ≤ 2; cloud shadow folded into the sun `colorNode`; G-VIS t10 case with people + gear + viewmodel on SwiftShader. |
| 11 | never logarithmic depth | **Accept (modified).** Standard depth + per-segment near/far (near ≥ 0.1, far 3–8 km) + polygonOffset on roads/decals; `!G.revZ` forces SSR off and fades GTAO beyond 150 m (GTAO/godrays stay: they work with standard depth). |
| 12 | castShadow toggling recompiles | **Accept.** castShadow and light counts fixed per tier; dark sun = `shadow.autoUpdate=false` + intensity 0; lights only added/removed in `setQuality`. |
| 13 | godrays vs CSM | **Accept.** godrays get the CSM far-cascade light (`csm.lights.at(-1)`) when csm > 1, else the sun; fallback a 1024 shadow-only light if empty in G-VIS heli. |
| 14 | dyn-res + TRAA mismatch | **Accept (modified).** TRAA only at resolution scale 1; s < 1 → `taau()`; s > 1 (t8–10 supersample) is done with `setPixelRatio`, not `setResolutionScale`; `G.dyn` quantised to 0.1 with ≥ 5 s hysteresis. |
| 15 | InstancedMesh stale bounds + `G.meshes` | **Accept.** Pools `frustumCulled=false` (cull via `cull.inst`), `DynamicDrawUsage` + update range count×16; `G.meshes[name]` exposed. |
| 16 | people draw calls + gun moving parts | **Accept.** One SkinnedMesh per person, per-object part-mask uniform collapsing hidden vertices post-skin, one material per kind branching on material id, procedural gun parts as `PAL17·gx(positionGeometry)`; gate drawCalls ≤ 600 incl. shadows at t7 (G-VIS base, s5grounds). |
| 17 | compile hitches | **Accept.** Warm-up zoo (`G.warm(obj)` registry) compiled + one 64×64 offscreen frame at boot, after `setQuality`, behind each segment card; skipped under `?step&q=LOW`. |
| 18 | WebGPU init throw loses WebGL2 users | **Accept.** Replace `#c` with a fresh canvas, rebind input + pointer lock, retry `forceWebGL`; fatal only if that throws. `trackTimestamp` only on WebGPU and never under `?step`. |
| 19 | console policy holes | **Accept.** `msg.replace(/WebGPU|GPU/gi,'w-gpu')` before `G.err('[3D] '+…)`; G-VIS/TKW assert no `[3D]` errors; P05 adds `source/flags3.js` (FLAGS, gl-only native-warning allowlist, `SKW_BACKEND=gl` → `--disable-features=WebGPU`) used by every verify_* via a one-line require. |
| 20 | size budgets + late cut decision + built outputs in git | **Accept.** Tileables 512² BaseColor+ORM (detail normals from pool `tex.gen`); 2k only for TKW viewmodel k2/k5; `tools/sizegate.js --projected` at 18:00 Mon and M3a with per-package caps; agents never commit built outputs. |
| 21 | asset loading all at init | **Accept.** Per-segment loading (base at boot, heli/nuke/story scenes behind their cards); decode downscale to `Q.texMax` on t ≤ 4 and touch; `?noassets=1` on all but one page of multi-page online tests. |
| 22 | `gh` refactor risks gameplay drift | **Accept.** Main thread samples the real `gh` into a Float32Array grid once per segment (cached) and transfers it; gameplay code untouched; the 1,000-point equality test is dropped. |
| 23 | build script compatibility | **Accept.** Build log lines and the clkky-opening line verbatim; `const ALL`/`const NAVAL` stay parseable; new `const ALL3 = [` read by verify_campaign (P05 one-line edit); P01 acceptance runs `build-story.js` for tkw and story. |
| 24 | bpy kit-bash quality | **Accept.** ≈ 8 hero assets per asset agent, turntable shots reviewed by a critic agent (package AQ) before merge, fixes in AF; the rest procedural with good TSL materials. |
| 25 | wow lands where few players look | **Accept.** Night pack from t ≥ 3 (shadowed nearest searchlight, analytic noise cones, lamp halos + bloom, wet-asphalt roughness + PMREM, moon rim light); owner sign-off on t2 and t4 shots; cost checked against an Iris Xe-class budget via SwiftShader ms ratios. |

Where this log changes a rule, the sections below have been rewritten to match; packages.json prompts are the binding per-package instructions.

---

## 1. Architecture

### 1.1 Decision: port shared modules in place, engine core in new `*3` files, naval build frozen on the old engine

The naval build (Ship War, default `node source/build.js` → `shipwar/index.html`) uses exactly these files. They are **FROZEN**: no edits until after release, enforced by the gate `G-FROZEN` below.

```
source/core.js  source/template.html  source/build.js (naval branch: lists SHARED/NAVAL, minWgsl, shrinkWgsl, esbuild options, unpack wrapper text, CSS minify)
source/mod_gpu.js mod_sky.js mod_post.js mod_mesh.js mod_fx.js mod_ocean.js mod_models.js mod_game.js
source/mod_audio.js mod_i18n.js mod_enui.js mod_ennav.js
(dev only) source/stubs.js  source/poses.js  clkky-opening.js
```

- The story and TKW builds stop loading `core.js`, `mod_gpu/sky/post/mesh/fx`. They load new files that register **under the same module names** (`gpu sky post mesh fx`), so `G.mods.*`, `G.order`, the TMODS lists in the tests and `G.mods.post.flash` keep working without edits:
  `core3.js`, `mod_gpu3.js`, `mod_sky3.js`, `mod_post3.js`, `mod_mesh3.js`, `mod_fx3.js`.
- New engine-only modules: `mod_pool.js` (`G.pool`), `mod_pmat3.js` (`G.pmat3`, people TSL materials), `mod_gear3.js` (guns/gear/viewmodel/props renderer), `mod_engfx.js` (English strings for new graphics UI, story/TKW only; `mod_enui.js` stays frozen).
- build.js story/TKW module lists are the current `TKW` and `ALL − NAVAL` lists with these changes:
  - `gpu sky post mesh fx` → `gpu3 sky3 post3 mesh3 fx3`;
  - `pool` right after core3;
  - `pmat3 gear3` right after `people`;
  - `engfx` right after `enui`.

  For example, TKW3 = `pool gpu3 sky3 post3 mesh3 fx3 audio i18n people pmat3 gear3 guns arms ruins net tkwemb tkw tkwmap tkwbase tkwair tkwnet touch enui engfx enarms entkw entkwair entkwnet`.
  - build.js keeps `const ALL = [` / `const NAVAL = [` / `const TKW = [` byte-identical (naval branch + verify_campaign parsing) and adds `const ALL3 = [` (story list in **dev.html script order**, file stems) and `const TKW3 = [`. verify_campaign `storyMods()` reads `ALL3` when present (P05).
- Every non-naval module is **ported in place**, because nothing in it reaches the naval build: `mod_people guns arms ruins net touch tkw* story* cabin village palace grounds fps hazard coop lobby credits voice desktop logo brand en*`. Only its render half changes. Game logic, wire formats and DOM stay byte-for-byte where possible.
- `mod_audio.js`, `mod_i18n.js` and `mod_enui.js` are shared with the stories but frozen for Ship War. New Korean strings use `G.L(ko,en)` or `mod_engfx.js`.
- **Why this option.** It needs zero duplication of the ~20 game modules and keeps zero risk to Ship War, because the old engine files are untouched. Each module port is one file owned by one package, so ~10 agents never edit the same file. The cost is that the old SKW build can no longer be rebuilt from the tree after the port. The published 2.12.3 artifacts remain the fallback (cut C13).
- `build.js` gets a new **story/TKW branch** next to the frozen naval branch. `--naval` (dev "everything") is **retired**: it prints `--naval retired: Ship War = default build, stories = --story` and exits 1.

### 1.2 Vendored three bundle

- `source/vendor/build-three3.js` is pinned to three 0.187.0 + esbuild 0.28.2 and uses the recipe from `spike/build-bundle.js`: IIFE, `globalName:'THREE3'`, `define import.meta.url`, alias `three` → `three.webgpu.js`, `legalComments:'none'` + a header comment with the MIT notice, the version and the sha256 of the entry.
  - Entry `source/vendor/three3-entry.js`: `three/webgpu`, `TSL` namespace, GLTFLoader, MeshoptDecoder, SkeletonUtils, BufferGeometryUtils, CSMShadowNode, and the display nodes (ao, ssr, traa, taau, fxaa, smaa, bloom, godrays, lensflare, lensDirt, film, lut3D, dof, denoise). **No Draco and no KTX2**: no wasm side files, and iOS cannot serve them.
- **Math.random isolation**: an esbuild `onLoad` plugin for `three/src/math/MathUtils.js` replaces `Math.random()` with a private seeded xorshift (`_r3()`), so `generateUUID` never touches the game's (test-seeded) `Math.random`. The build asserts `three3.js` contains no `Math.random` except inside `randInt/randFloat/randFloatSpread` (unused by us) and fails otherwise (gate G-RAND).
- The output `source/vendor/three3.js` (≈1.4 MB min / 415 KB gz) is **committed**. CI never runs npm for three, so web.yml stays reproducible.
- W3 optional optimisation: generate a named-import entry from a grep of `THREE3.` usage (saves ≈150 KB gz; cut-able).
- Load order:
  - `dev.html`: `vendor/three3.js` → `core3.js` → modules.
  - `build.js` story/TKW branch: `payload = three3.js + '\n' + esbuild.transformSync(shrinkWgsl(gameCode))`. **three3.js is never passed through `shrinkWgsl`** (it would strip `//` in URLs and GLSL and collapse `#define` lines) and never re-minified. `gameCode` is `core3.js` + modules as today, inside the strict IIFE. `THREE3` stays global, and modules alias it as `const T3 = THREE3, {…} = T3.TSL`.

### 1.3 HTML shell, assets, unpack (story/TKW branch only)

- `source/template3.html` is a copy of template.html plus:
  - a `#load3` loading line (top of body, before the asset blocks, so web users see progress while 15–20 MB download);
  - the slot `<!--__ASSETS__-->` placed **before** `<script>/*__CODE__*/</script>`.
- Assets are embedded as one block per file, so they stay outside the eval'd JS and outside gzip (they are already compressed):
  `<script type="application/octet-stream" id="a:tkw/heli_808" data-sha="…">BASE64</script>`.
  E4 (2026-12-22): a glb block is `base64(gzip(glb))` with `data-z="gzip"` when gzip saves > 3 % (every glb: meshopt bytes shrink ~35 %,
  but once base64'd the outer gzip finds little of it) — HTML −3.7 MB · gzip(HTML) −0.7 MB per game. `data-sha` stays the sha256 of
  the original file. core3 `G.assets` gunzips it with `DecompressionStream` inside `load()` (same API the unpack wrapper needs);
  WebP blocks stay plain base64. `build.js` `block3()` is the one encoder (`tools/sizegate.js` uses it too).
- The new unpack wrapper (story/TKW only) uses `Uint8Array.fromBase64?.(z) ?? loop` (40× faster) and the same `DecompressionStream` → `(0,eval)`. The code-0 text becomes "이 브라우저는 게임을 실행할 수 없습니다 (WebGPU 또는 WebGL2 필요)" / "needs WebGPU or WebGL2". The naval wrapper string is byte-identical to today.
- Asset discovery needs no shared manifest: build.js embeds `source/assets/glb/<game>/*.glb` (game ∈ `tkw|skw`) plus those `source/assets/glb/common/*.glb` whose sidecar `<name>.json` lists the game (`"games":["tkw","skw"]`, written by make.js from the script header line `# games: tkw skw`). Textures in `source/assets/tex/{common,<game>}/*.webp` follow the same rule (a texture with no sidecar goes to both games; `tex/common/<name>.json` `"games": []` = embedded nowhere). Files are sorted by name, so the output is deterministic.
- **Size gate** (in build.js, fails the build):
  - assets raw ≤ 12.0 MB per game;
  - HTML ≤ 22 MB;
  - gzip(HTML) ≤ 15.5 MB.
  These fit the installed Android/iOS updater caps (16 MB gz / 32 MB HTML) and the 90 s timeout at ≥1.5 Mbit/s, so **no minShell bump** is needed.
- `tools/sizegate.js --projected` sums the committed `glb`/`webp` per game + the code estimate and prints per-package totals against the caps in §3.3 (runs Mon 18:00 and at M3a; over-cap packages drop P1 assets immediately, not on Thursday).
- **Agents never commit built outputs** (`third/`, `play/`, `shipwar/`, `third/update/`, `desktop/update/`): only R commits builds (≈ 70 MB per release otherwise lands in history).

### 1.4 Asset runtime `G.assets` (core3)

```
G.assets.has(name)                 // 'tkw/heli_808' | 'common/k2' …
G.assets.bytes(name) → Uint8Array  // sync from the embedded block (cached; block text dropped after decode)
G.assets.load(names[]) → Promise   // decode + GLTFLoader.parseAsync on the pool-enabled loader; idempotent
G.assets.gltf(name)  → {scene, nodes: Map(name→Object3D), anims, empties: {pt_mz:{p,q}, …}, bbox}
G.assets.clone(name) → Object3D    // SkeletonUtils.clone; created only at init/segment start, never per frame
G.assets.tex(name)   → Texture     // WebP via createImageBitmap(Blob)
```

- **Dev** (`dev.html`): `bytes()` is replaced by `fetch('assets/glb/<name>.glb')`. `load()` is async on both paths, so module code is identical.
- GLTFLoader + `MeshoptDecoder.useWorkers(max(1, G.pool.size-1))`.
- Missing asset: `load` resolves with `null` and **the module keeps its procedural fallback**. A partially finished asset set always runs. `?noassets=1` forces every `has()` to false.
- **Per-segment loading**: modules load only what the first screen needs in `init` (TKW: base kit + guns + people gear; SKW: home scene), and the rest at segment start behind the black card (`tkw` cards, story scene changes): `G.assets.load([...])` is registered in `G.pending`.
- **Texture downscale at decode**: `createImageBitmap(blob, {resizeWidth: min(w, Q.texMax)})` on t ≤ 4 and on touch devices; block text and Blob dropped after decode.
- `G.pending` (core3): a `Set` of in-flight promises (asset loads, pool `run/map` for terrain/scatter). `G.ready` waits for the boot set; `G.test.run(n)` first awaits `Promise.all(G.pending)`, so stepped screenshots never show pop-in.

### 1.5 Boot / fatal (`core3.js`)

1. `G` / `V3` / `M4` / errors / `G.register` / tiers: copied from core.js. The WGSL is deleted. **Null-GPU shim** (temporary, until gate G-LEGACY at M5): `G.dev` = a Proxy whose every property is a function returning another such Proxy (so `G.dev.createBuffer(...).getMappedRange()` etc. never throw), `G.shader()/G.layout()/G.bg0` → `{}`, `G.HDR='rgba16float'`, `G.DEPTH='depth32float'`, `G.fmt='bgra8unorm'`; every access increments `G.legacyHits[name]` (shown in `?debug`). The removed hooks (`shadow/opaque/sky/water/transparent`) are **never called**, so unported modules init, run their CPU logic (prepare/update) and draw nothing.
2. `?nogpu` → `G.fatal(G.L('WebGPU · WebGL2 를 사용할 수 없습니다','WebGPU / WebGL2 not available'), tips)`. The text keeps the substring "WebGPU" for verify.js and the iOS self-test.
3. Pre-probe, so the renderer is created exactly once and three prints no fallback warnings:
   - `wgpu = !?gl && await navigator.gpu?.requestAdapter()`;
   - if there is no adapter, probe a throwaway `webgl2` context for `EXT_clip_control`.

   Then `new THREE3.WebGPURenderer({canvas: G.canvas, antialias:false, forceWebGL: !wgpu, reversedDepthBuffer: wgpu || clipCtl, trackTimestamp: wgpu && !step, powerPreference:'high-performance', requiredLimits: wgpu ? {maxSampledTexturesPerShaderStage: A.limits.maxSampledTexturesPerShaderStage, maxSamplersPerShaderStage: A.limits.maxSamplersPerShaderStage} : undefined})` → `await renderer.init()`. **Never `logarithmicDepthBuffer`**: without `EXT_clip_control` we use a standard depth buffer with per-segment near/far (`G.cam.near ≥ 0.1`, far 3–8 km) and `polygonOffset` on roads/decals; `G.revZ=false` forces SSR off and fades GTAO beyond 150 m.
   - `G.texLimit` = the granted sampled-texture limit (WebGL2: `MAX_TEXTURE_IMAGE_UNITS`). At ≤ 16, mod_gpu3 caps `Q.csm ≤ 3` and spot shadows ≤ 2, and the cloud shadow is folded into the sun light's `colorNode` (no per-material sampler).
   - **Fallback retry**: if WebGPU `init()` throws, replace `#c` with a fresh `<canvas id="c">` (a canvas that called `getContext('webgpu')` can never give webgl2), rebind `G.canvas`, the input handlers and pointer lock (core3 owns these listeners through one `bindCanvas(c)` function), and retry with `forceWebGL:true`. Only if that also throws → fatal ("초기화 실패" + tips).
   - Record `G.gpuInfo.backend = renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2'` and `G.revZ = renderer.reversedDepthBuffer`.
4. Device loss: `renderer.onDeviceLost = i => G.lost('[GPU] '+i.message)` and the WebGL `webglcontextlost` event. Keep core.js `G.lost` semantics: ignore under `navigator.webdriver` unless `?losttest`, reload once, the 30 s rule. The watchdog only runs on WebGPU and never under `?step`.
5. `await G.mods.gpu.detect()` (mod_gpu3) → `setQuality`. `for m of G.order await m.init()`: modules start their first-screen `G.assets.load` here, behind `#load3` with progress. Then `await Promise.all(G.pending)`, then the **warm-up zoo**: `G.warm(obj)` lets every module register one hidden instance of each material/geometry variant (fx kinds, muzzle cards, nuke fireball/volume, gear, viewmodel, each people kind with morphs) into `G.zoo` (a Group, `visible=false` except during warm-up); core3 runs `await renderer.compileAsync(G.zoo, G.camera)` + one 64×64 offscreen frame through the real post pipeline with the zoo visible, at boot, after every `setQuality`, and via `G.warmAsync()` behind each segment card. Skipped under `?step&q=LOW`. Then `G.ready = true`, `onQuality`, `onResize`.
6. The gpuTips text changes: WebGL2 browsers are now fine. The "needs iOS 26" line goes; slow-device advice stays.

### 1.6 Frame loop and hook mapping

```
G.tick(rawDt)  (sync; identical paused/timeK/rawDt/time/frame rules)
  hook update(dt)                     game writes G.cam, G.draw, G.addLight, G.fx … (unchanged)
  syncCamera(); syncEnv(); syncLights(); syncShadow()   core3
  hook prepare()                      CPU solve + "sync my Object3Ds" (must work with no renderer frame)
  hook compute()                      WebGPU compute dispatch via G.R.compute(node) (fx3, sky3); skipped in logic STEP
  G.mods.post.render(target)          post3 owns RenderPipeline; fallback renderer.render(G.scene, G.camera)
```

- The `shadow/opaque/sky/water/transparent` hooks no longer exist. Modules own Object3Ds under `G.scene`, add them at init or segment start, and toggle `visible` from their `on` flags. core3 warns once in `?debug` if a module still defines a removed hook.
- Hard rules:
  - **Never create Three objects per frame.** Each one costs GC (UUIDs no longer touch `Math.random`, §1.2, but per-frame allocation is still banned). PMREM regeneration reuses one `PMREMGenerator` and one render target, ≤ 1 per 0.5 s.
  - `prepare()` never calls `renderer.*`.
  - Nothing renders inside logic-only STEPs.
- Loop (live): `G.R.setAnimationLoop(t => G.tick(dtFrom(t)))` with the FPS EMA and dt clamp .05 inside, so three's `nodeFrame.update()` (frameId, velocity previous matrices, `previousBoneMatrices`) runs exactly once before each tick.
- Step mode (`?step`): right after construction core3 calls `G.R._animation.setContext({requestAnimationFrame: () => 1, cancelAnimationFrame() {}})`, so no rAF ever runs; `G.tick` then calls `stepFrame()` = `G.R.info.reset(); G.R._nodes.nodeFrame.update(); G.R.info.frame = nodeFrame.frameId` before rendering each stepped frame (private API, acceptable with r187 pinned; P02 adds a boot assert that these members exist).

### 1.7 Engine API equivalents

| API | core3 implementation |
|---|---|
| `G.R`, `G.scene`, `G.camera`, `T3` | the renderer, the root `Scene`, a `PerspectiveCamera` |
| `G.cam {pos,target,up,fov,near,far?}` | Synced after update: `position`, `up`, `lookAt(target)`, `fov` in degrees, `near`, `far = cam.far ?? 30000`, `aspect = T.cw/T.ch`; `updateProjectionMatrix` only on change. Then `G.cam.view/proj/viewProj` (Float32Array) come from Three's matrices. |
| `G.project(p)` | Same `[cssX, cssY, w]` contract. Computed **on demand from the current `G.cam`** (cached matrix, rebuilt when the fields change), so the tests' "render before reading tags" still works and the 1-frame lag is gone. |
| `G.env`, `G.setEnv(patch)`, `G.sun {dir,col}`, `G.waveAt` | Same maths (copied). `setEnv` sets `G.envDirty` → sky3 `onEnv()` regenerates the sky, fog and PMREM (only when the value changes, ≤ 1 per 0.5 s). `G.U` = shared TSL `uniform()` nodes: `sunDir sunCol fogDen haze cloud wind indoor exposure time tier level cmap`. |
| sun / moon light | One `DirectionalLight` (dir and colour from `G.sun`; at night (sunEl < −2) it becomes the moon: dir from `G.env.moon` or tkwmap `M.moon`, colour 0.08·[.6,.7,1]) + `scene.environmentNode` from sky3. Indoor = `environmentIntensity·.12` and no sun. |
| `G.addLight(pos,rgb,I,r,life)`, `G.lights[]` | Same CPU list and decay/sort. Top `Q.lights` are copied into a **fixed pool of PointLights per tier** (created in `setQuality`; unused → intensity 0), so the light count changes only on a tier switch. `distance = r`, `decay = 2`, `intensity = I·K_LIGHT·(life/max)²`, with K_LIGHT tuned in polish. `G.lights` stays a plain array (tests do `.length = 0`). |
| shadows | `G.shadowFocus/Range` → sun `shadow.camera` ortho ±Range·Q.shadowDist, near 1 / far 900, **texel snapping** of the target and the position, `mapSize = Q.shadowRes`, PCF with `shadow.radius = Q.pcf`. Tiers with `Q.csm > 1` use `CSMShadowNode` (cascades = min(Q.csm, texLimit ≤ 16 ? 3 : 4), maxFar = Range·Q.shadowDist·4). `light.castShadow` and the light pool sizes are **fixed per tier** (set only in `setQuality`); when sun and moon colour < 0.02 the shadow is skipped with `shadow.autoUpdate=false` + light intensity 0 (no recompiles). Per-object `castShadow` belongs to the modules and is set once at object creation. Godrays get `G.godLight` = the CSM far-cascade light (`csm.lights.at(-1)`) when csm > 1, else the sun. |
| `G.Q`, `G.TIERS`, `TIER_NAMES`, `PRESETS`, `tierOf`, `tierCap`, `setQuality`, `qManual` | Same names, legacy LOW=1 / MEDIUM=4 / HIGH=7, old fields kept (mod_touch mutates them) + new fields (§2.3). `setQuality` disposes and rebuilds: shadow maps, light pool, post pipeline (post3 `onQuality`), sky targets. It must leave `G.errors` empty across HIGH→LOW→MEDIUM→HIGH + resize (verify.js). |
| `G.resize()`, `G.dyn`, `G.targets {w,h,cw,ch}` | `setSize(innerWidth, innerHeight, false)`. Internal scale `s = min(Q.scale·G.dyn, sqrt(Q.maxPx/(cw·ch))·G.dyn)`. **s > 1** (t8–10 supersample) is applied through `renderer.setPixelRatio(min(dpr,Q.dprCap)·s)` so TRAA's drawing-buffer jitter stays correct; **s = 1** → TRAA; **s < 1** → `G.mods.post.setScale(s)` = `scenePass.setResolutionScale(s)` + `taau()` instead of TRAA. `G.dyn` is quantised to 0.1 steps with ≥ 5 s hysteresis (mod_gpu3), so buffers change rarely. `T.w/T.h` = internal size, `T.cw/T.ch` = canvas size. |
| `G.gpuMs` | WebGPU: `trackTimestamp` + `resolveTimestampsAsync('render')` every 4th frame. WebGL2: 0 → the FPS controller (already in mod_gpu). |
| `G.test.run(n,dt)`, `G.test.snap()`, `#snap` | `?step` (awaits `G.pending` first): `RenderTarget(T.cw,T.ch)` (no sRGB colorSpace on the RT; the pipeline already encodes); post renders into it; `await readRenderTargetPixelsAsync`; Y-flip on the WebGL backend; `putImageData` into a 2D `#snap` inserted before `#ui` (same CSS so verify_story4's ratio maths holds). It resolves with `G.errors` after the readback. **Never present to `#c` under step.** |
| `G.canvas`, `G.ui`, `G.keys`, `G.paused`, `G.timeK`, `G.fps`, `G.ready`, `G.dead`, `G.err`, `G.errors`, `G.diag`, `G.fatal` | unchanged (G.diag adds backend, three rev, revZ, pool size) |
| `G.draw/G.addMesh/G.modelData/G.meshes` | mod_mesh3 façade (P06): one InstancedMesh pool per name, `frustumCulled=false` (culling via pool `cull.inst` or the module), `DynamicDrawUsage` with update range count×16 per frame, `G.meshes[name]` exposed (mod_arms L754 `wglint`, mod_story3 L660 `s3knife` read it) + `G.useModel(name, Object3D)` to replace a procedural mesh with a glTF node under the same name |
| `G.fx.*`, `G.post.flash(v)` | mod_fx3 / mod_post3, same signatures, plain writable properties (verify_diff wraps them) |

### 1.8 Test-mode flags

- `?step` (as today), `?gl=1` (force the WebGL2 backend), `?nogpu` (fatal path), `?q=`, `?dyn=0`, `?losttest`, `?debug`.
- New: `?pool=N` (pool size override; `0` = inline; `auto` = the 75 % formula even under webdriver), `?fxcpu=1` (CPU particles on WebGPU), `?fv3=0` (people shading A/B), `?noassets=1` (force procedural fallbacks; proves the fallbacks work), `?model=<asset>` turntable viewer (P06), `?colview=1`.
- Under `navigator.webdriver` (all tests): pool size defaults to 1 unless `?pool=` is given, and the boot jobs are minimal at t1 (noise3 32³, no terrain AO, no scatter), so 4–6 SwiftShader pages fit on 4 cores.
- Playwright flags for WebGPU (from spike §2.1):
  `['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=vulkan','--autoplay-policy=no-user-gesture-required']` (+ `--allow-loopback-in-peer-connection` for online tests).
  - They live in **`source/flags3.js`** (P05): `module.exports = {FLAGS, NET_FLAGS, warnOK(text), backend}`; `SKW_BACKEND=gl` swaps in `--disable-features=WebGPU` (WebGL2 run of any suite). Every verify_*.js replaces its FLAGS constant with a one-line `require('./flags3')`; `warnOK` is a native-warning allowlist that applies only on gl (e.g. Chrome's `GL Driver Message … GPU stall due to ReadPixels`). Other test edits: verify.js unsupported → `?nogpu`, verify_campaign `storyMods()` reads `ALL3`, and `&noassets=1` on all but the first page in verify_tkw_online / verify_online.
  - The step path stays offscreen, so the old flags would still work too.

### 1.9 Console policy

- Before the renderer is created, core3 calls `T3.setConsoleFunction(fn)` and wraps `console.warn` / `console.error` for messages that start with `THREE.` or contain `WebGPURenderer` / `TSL`.
  - Warn/log → `G.warn3[]` (≤ 60, shown in `?debug` and in the #perf detail panel). Never printed, because the SKW suites fail on any warning.
  - Error → `G.err('[3D] ' + msg.replace(/WebGPU|GPU/gi, 'w-gpu'))`, so the TKW filter `/favicon|WebGPU|GPU|Autoplay|AudioContext/` cannot hide real shader errors (most three messages start `THREE.WebGPURenderer:`). Only device loss uses `[GPU]`. G-VIS and the TKW runs assert that no `G.errors` entry contains `[3D]`.
- Allowlist for `G.warn3` (the visual-check test asserts nothing else appears): `WebGPU is not available, running under WebGL2 backend`, `Unable to use reversed depth buffer`.
- **No `localStorage` writes** after boot (the TKW `ends()` invariant). Only `skw_q` via `G.gpu.pick`.

### 1.10 dev.html (P01)

- It parses `location.search` first.
  - **Old engine** when `?eng=1`, `?mode=naval`, or `mods` contains `ocean|game|models`: the exact current behaviour.
  - Otherwise **engine 3**: `vendor/three3.js`, `core3.js`, `mod_pool.js`, `mod_engfx.js`. Then the same fixed list with `gpu sky post mesh fx` mapped to `*3` files, `mod_pmat3.js` + `mod_gear3.js` written right after `mod_people.js`, NAVAL names dropped from `all`, tkw modules appended as today, then `stubs3.js` (only `G.ocean {wake(){},ripple(){}}`, `G.hazard {stub:1}`, `G.sfx` no-ops, when absent) and `G.boot()`.
- The tests' TMODS and `mods=all` stay unchanged.
- **Hook order**: keep dev's order, but the engine-3 rule is that no module may depend on `G.order` position, except `people` before `pmat3` and `gear3` (both dev and build guarantee it). `ALL3` in build.js equals dev's script order for `mods=all` (verify_campaign `--dev` compares them).

---

## 2. Visual target and techniques

### 2.1 Common look stack (all scenes, tier-gated per §2.3)

- **Materials**:
  - `MeshStandardNodeMaterial` / `MeshPhysicalNodeMaterial` from glTF (BaseColor + ORM + Normal, WebP, 512²–1k; 2k only for the TKW viewmodel k2/k5; tileables are 512² BaseColor + ORM with pool detail normals).
  - Procedural TSL materials for terrain, roads and cloth patterns, with detail normals from a tileable noise texture generated by the pool.
  - Emissives in HDR (3–40) feed bloom.
  - Skin uses `MeshSSSNodeMaterial`. Glass uses transmission only on tier ≥ 7, otherwise alpha + env reflection.
- **Lighting**: sun/moon `DirectionalLight` + PCF/CSM, environment from a PMREM of the TSL sky (regenerated on `setEnv`), point-light pool, SpotLights for searchlights and car/heli spots, contact AO via GTAO.
- **Post** (mod_post3 RenderPipeline):
  - scene pass MRT (`output`, `normal` packed, `velocity`, `metalrough` when SSR);
  - GTAO → SSR (blend by roughness) → bloom → Godrays → TRAA, or FXAA/SMAA after the tone map;
  - grade `Fn` = the current ACES-fit + split tone + S-curve + exposure semantics (keeps today's look calibration), optional per-scene `Lut3D` (LUTs generated by the pool);
  - vignette, FilmNode grain, chromatic aberration and lensDirt on tier ≥ 8–9, TPDF dither;
  - `G.post.flash` exposure kick.
- **Sky** (mod_sky3, ported `skyBase` → TSL):
  - physical-ish atmosphere (sun-height ramps, Rayleigh/Mie tint);
  - stars + Milky Way band + **visible moon with phase** at night;
  - volumetric cumulus = TSL fullscreen ray-march at ½–¼ resolution over a pool-generated 3D Worley fBm (`Data3DTexture` r8, 64³ / 128³ on t ≥ 7), dual-lobe HG, powder, silver lining, temporal jitter + `TemporalReprojectNode` on t ≥ 8;
  - cloud shadow map (render-target pass) multiplied into the sun term;
  - far procedural ground below the horizon;
  - `fogAt` ported as `scene.fogNode` (height fog, per-channel extinction, sky in-scatter).
- **Particles** (mod_fx3, same `G.fx` API):
  - WebGPU: TSL `compute()` over `instancedArray`.
  - WebGL2 (or `?fxcpu`): pool CPU sim (§4) → `InstancedBufferAttribute` partial upload.
  - Render: one instanced quad material (billboard / velocity capsule / pixel-width lines), volume sprites eroded by 3D noise (texture lookup instead of ALU), fire temperature ramp, sun/ambient-lit smoke with self-shadow gradient, soft particles via `viewportLinearDepth` on t ≥ 5, premultiplied blend.
- **Combat effects**:
  - muzzle flash = 3 Blender star-card meshes (emissive, random roll) + PointLight pulse + smoke puff;
  - tracers = HDR stretched billboards → bloom;
  - impacts = sparks + dust + decal-less puff;
  - explosions = fireball sprites + shock flash light + debris chunks (pool sim) + lingering smoke column;
  - heat haze (viewportSharedTexture offset) on t ≥ 8;
  - rotor blur = TSL disc with angular blade-shadow streaks, opacity by rotor speed (blades fade out above .8).

### 2.2 Per scene

**TKW: night base infiltration** (mod_tkwmap + tkwbase). Target: a moonlit, damp compound, with sodium-orange lamp pools, cold searchlight shafts cutting through haze, dark pines on the ridge line and a starfield with the moon.
- Blender buildings, fence and props placed at the exact `build()` coordinates.
- Terrain from `gh()`: dirt/grass/needle splat + damp asphalt with **puddles reflecting lamps** (SSR t ≥ 8, env reflection below).
- Searchlights = SpotLights (shadowed: 1 nearest on t3–5, 2 on t6–10, capped by `G.texLimit`) + beam cones (analytic noise-modulated cone on t2–7; ray-marched in-scatter with shadow-map occlusion t ≥ 8, cut C2).
- Lamp heads emissive + bloom + halo sprites; the nearest lamps come from the light pool, as today.
- Chain-link fence uses an alpha-hash material (TAA-stable), corrugated metal normal maps, a waving flag (vertex wave), intel items with an emissive pulse.
- Height fog 1/1400.
- Exposure is re-tuned, but **`M.light()` stays the stealth truth**: polish checks that rendered brightness matches it at 3 spots.
- **Night pack from t ≥ 3** (most players run t2–t4, so this is where the "wow" must land): one shadowed SpotLight on the nearest searchlight (1024 map, fixed per tier), analytic noise-modulated beam cones for all searchlights, lamp halo sprites + bloom, wet-asphalt roughness variation (puddle mask from pool `tex.gen`) reflecting the PMREM, a cold moon rim light (the moon DirectionalLight with a rim term in the cloth/skin materials). t2 gets halos + analytic cones without shadows. Cost target: ≤ 2.5 ms on an Iris Xe-class GPU at 1080p, estimated from SwiftShader ms ratios against t1.

**TKW: heli door-gunner sortie** (tkwair heli). Target: sunlit river valley at 30°, a hazy aerial perspective over kilometres, rotor shadow flicker, brass and tracer streams, burning wrecks with towering smoke.
- Friendly heli with a full Blender cabin interior (seats, straps, red cabin light, door frame cut-out for the gun arc), M134 with a spinning barrel node.
- Terrain from `gh0`/`gh` (pool-built, horizon AO baked into vertex attributes by the pool) with splat + detail normal.
- River water: normal-mapped, Fresnel env/SSR reflections, bank foam.
- 2,600 trees → instanced pine/broadleaf LOD0/LOD1 + impostor cards, culled by pool `cull.inst`.
- Godrays from the sun, volumetric cumulus at 1500–3300 m with cloud shadows sweeping the ground.
- Enemy helis use livery textures (NK olive, CN digital camo).
- CSM 3–4 cascades (cabin 14 m up to the valley).

**TKW: stealth-bomber nuke run** (tkwair nuke). Target: dawn at a 5° sun, a long golden rim on the flying wing, flak bursts, SAM smoke ribbons and flares, then the nuke.
- Bomber with an anisotropic RAM-coated dark material and bay doors.
- The base gets real **surrounding terrain** (flat at y 0 under the base and its sites), runway lights, hangars, radomes.
- Nuke timeline:
  - white flash (`G.post.flash` + sun-like light pulse);
  - HDR fireball sphere (emissive noise) → bloom + LensflareNode;
  - condensation (Wilson) ring t ≥ 7;
  - ground shock ring as a projected decal + refraction distortion t ≥ 6;
  - **mushroom cloud as a `VolumeNodeMaterial` ray-march** (stem + torus cap density from the pool 3D noise, lit by the fireball inside then by the sun) on t ≥ 5; puff billboards below that;
  - dust skirt.

**TKW: menus/cards**. The home orbit over the night base with cinematic DOF (t ≥ 6) and slow drift. DOM cards are unchanged. The settings menu tier row is unchanged; the #perf pill gains the backend and CPU pool readout.

**SKW** (each SKW package starts with a 45-min study of its module):
- **Airliner cabin + crash site** (mod_cabin, Story 1): Blender airliner (cabin seats, overhead bins, galley, window bezels, oxygen masks node) with fabric sheen, plastic and leather. Window light shafts (Godrays + SpotLights) when the sun is low. Turbulence camera shake (existing). Crash site: torn fuselage pieces, burning debris (fx3), smoke columns, scorched ground decals, dusk sky.
- **Village** (mod_village, Story 2: late-autumn morning farm): Blender houses (tile roofs, mud walls, wooden doors), instanced dry-grass/stubble scatter from the pool, low mist (height fog), long morning shadows (CSM), smoke from chimneys.
- **Palace interior** (mod_palace, Story 3/5, evening): marble floor with SSR (t ≥ 8) / env reflection, chandeliers (emissive + point pool), columns, red carpets with sheen, gold trim, sunset window shafts.
- **Palace grounds** (mod_grounds, Story 5): facade/colonnade, plaza, destructible structures with debris (pool sim), heli cabin, parachute cloth (vertex sim), evening sky with volumetric clouds.
- **Ruins city** (mod_ruins, Story 4, grey dawn): the existing procedural kit converted to `BufferGeometry` per batch → InstancedMesh, with TSL PBR materials (asphalt with cracks and lane paint, facade paint by instance, soot, pocks), smoke plumes, the Mi-8 Blender model, overcast lighting with GTAO doing the heavy lifting.
- **Naval/ocean in stories**: none (see "Verified" above).

### 2.3 The 10 tiers

New `G.Q` fields: `aa ('none'|'fxaa'|'smaa'|'traa'), csm, ao (0|0.5|1 res), aoSamples, ssr (0|0.5|1), godrays, beams (0 analytic|steps), volMush, envRes, texMax, lodBias, veg (scatter density), peopleShadowM, dof, flare, heat, fxCpuMax`. The old fields stay. `msaa` is always reported as 1 (TRAA replaces it).

| t | name | real-GPU reference (60 fps at the native res shown) | internal px (scale / maxPx / dprCap) | AA | shadows (res × cascades, PCF r) | AO | SSR | bloom / shafts / extras | clouds (steps ÷ div) / volumetrics | particles | lights | env / tex / veg |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 Very Low | Mali-G52 / Adreno 610 phones, UHD 620, SwiftShader | .75 / 1.4M / 1 | none | none (blob contact discs under people/vehicles) | – | – | grade only | 2D cloud layer (no march), analytic fog | 300 | 2 | 32 / 512 / 0 |
| 2 Low | Adreno 650, Mali-G78, Iris Plus | .8 / 1.5M / 1 | FXAA | 1024 × 1, r1 (actors only) | – | – | bloom 3 mips | 14 ÷ 3 | 800 | 3 | 64 / 1k / .2 |
| 3 Medium Low | A15/M1 iPad, Iris Xe, GTX 1050 | .9 / 2M / 1.25 | FXAA | 2048 × 1, r1 | – | – | bloom 4 | 18 ÷ 3 + cloud shadows 256 | 2000 | 4 | 64 / 1k / .35 |
| 4 Medium | GTX 1650, RX 570, M1 | 1 / 2.4M / 1.5 | SMAA | 2048 × 2, r2 | – | – | bloom 5, godrays ¼ (32 taps) | 22 ÷ 3 | 3000 | 4 | 128 / 1k / .5 |
| 5 Medium High | GTX 1660S, RX 5600, M1 Pro | 1 / 3M / 1.75 | TRAA | 2048 × 2, r2 | GTAO ½, 8 | – | + soft particles, mushroom volume | 28 ÷ 2.5 | 4500 | 5 | 128 / 1k / .6 |
| 6 Medium Super | RTX 2060, RX 6600, M2 | 1 / 3.6M / 2 | TRAA | 2048 × 3 + 2 spot shadows 1024 (night: from t3, 1 spot) | GTAO ½, 12 | – | godrays ½, DOF menus, shock distortion | 36 ÷ 2 | 7000 | 6 | 256 / 2k hero / .75 |
| 7 High | RTX 3060, RX 6700, M2 Pro | 1 / 4.2M / 2 | TRAA | 4096 × 3, r2 | GTAO ½, 16 | – | + lens flare, condensation ring, glass transmission | 48 ÷ 2, 128³ volume | 12000 | 6 | 256 / 2k / 1 |
| 8 Super | RTX 3070, RX 6800, M3 Pro | 1.15 (pixel ratio) / 5.6M / 2 | TRAA | 4096 × 4 (3 at texLimit 16) + spot 1024 × 2 | GTAO full, 16 | ½ (WebGPU) | + heat haze, ray-marched beams 24 | 56 ÷ 2 + temporal reprojection | 16000 | 8 | 256 / 2k / 1.25 |
| 9 Max | RTX 3080/4070, RX 7800 | 1.3 / 7.4M / 2 | TRAA | 6144 × 4, 4 spots | GTAO full, 20 | ½ | + chromatic, lens dirt | 64 ÷ 2 | 20000 | 8 | 512 / 2k / 1.5 |
| 10 Ultra | RTX 4080/4090, RX 7900 | 1.5 / 10M / 2 | TRAA | 8192 × 4, 4 spots | GTAO full, 24 | full | all | 72 ÷ 1.5 | 24000 | 8 | 512 / 2k / 2 |

**Budget reasoning** (16.6 ms frame, keep ≥ 20 % headroom; estimates from public per-effect costs of comparable WebGPU/WebGL engines, scaled by pixel count):

- **t7 on an RTX 3060 at 1080p (2.1 MPx)**:

  | item | cost |
  |---|---|
  | scene MRT pass (≤ 800k tris, ≤ 350 draws) | ≈ 3.5 ms |
  | CSM 3 × 4096 (casters culled per cascade) | ≈ 2.0 |
  | GTAO ½ | 0.8 |
  | clouds ½ at 48 steps | 1.5 |
  | bloom + godrays | 0.8 |
  | TRAA | 0.4 |
  | particles (12k, overdraw-limited) | 0.8 |
  | grade | 0.2 |
  | **total** | **≈ 10 ms** |

- **t10 on an RTX 4080 at 1440p ×1.5 supersample ≈ 10 MPx** (≈ 4.8× the pixels of t7). The 4080 is ≈ 2.6× a 3060, so pixel-bound passes cost ≈ 1.8× t7 ≈ 14 ms. That is why t10 is "Ultra = owner's showcase", and the dyn-res controller (`G.dyn` → `setResolutionScale`) keeps it at 60.
- **t4 on a GTX 1650 at 1080p**: no AO and no SSR, 2 × 2048 shadows ≈ 1.2 ms, scene ≈ 5 ms at ≈ 3× slower ALU, clouds 22 steps ⅓ ≈ 1.2, bloom + SMAA ≈ 1, ≈ 9 ms.
- **t1** must be **no slower than today's engine** on the same machine (no shadows, no post, 2 lights, 2D clouds). The polish step measures both on the same box.

**What WebGL2 drops / caps** (mod_gpu3 applies them):
- No compute → particles go to the pool CPU path, capped at 8000.
- SSR off below t9.
- CSM ≤ 2 cascades, spot shadows ≤ 1, no ClusteredLighting.
- Timestamps usually unavailable → FPS controller.
- Reversed depth only with `EXT_clip_control`, else a standard depth buffer with per-segment near/far (never log depth); SSR forced off and GTAO faded beyond 150 m when `!G.revZ`.
- Sampled-texture limit 16 (WebGL2 `MAX_TEXTURE_IMAGE_UNITS`, WebGPU default): CSM ≤ 3, spot shadows ≤ 2, cloud shadow in the sun `colorNode`. G-VIS has a t10 case on SwiftShader with people + gear + viewmodel in frame.
- Automatic start tier capped at 4 (6 for known discrete GPUs by name score), manual pick up to 10.
- Touch/mobile: the existing `G.tierCap = 4` (mod_touch) still applies.

---

## 3. Blender asset pipeline

### 3.1 Recipe (headless, reproducible locally; CI never runs Blender)

```
export PYTHONPATH=$S/pydeps312                     # numpy<2.3 for the glTF exporter (Ubuntu Blender 4.0.2 runs on Python 3.12)
h blender -b --factory-startup --python-use-system-env --python source/assets/blender/<name>.py -- <outdir>
# exporter: export_format='GLB', export_apply=True, export_tangents=True, export_image_format='WEBP',
#           export_yup=True, export_extras=True, (skinned: export_skins, export_animation_mode='ACTIONS')
gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size <1024|2048> \
   --simplify false --join false --flatten false --instance false --prune true   # keeps named nodes/empties/sockets
```

- `h` = the heavy-job helper (§5.0). Blender bakes are CPU-heavy, and 10 agents share 4 cores.
- Bake rules:
  - 512² maps by default, 1k for vehicles/helis, 2k only for the TKW viewmodel k2/k5;
  - AO 16 spp + denoise (not 64);
  - review loop: every hero gets 4 turntable shots (`?model=` viewer, G-VIS lighting) reviewed by the AQ critic agent against reference photos/knowledge (silhouette, bevels, wear, scale) before merge;
  - `cycles.device='CPU'`, `render.threads = 2`.
- Blender **4.0 pin** (`use_auto_smooth` was removed in 4.1). Draco from Blender silently does nothing: never use it. No KTX2.
- Coordinates:
  - metres;
  - engine +Z forward = **Blender −Y**, engine +Y up = Blender +Z, engine +X (left/port) = Blender +X;
  - origin = gameplay pivot: guns = right-fist grip centre, helis = per §3.4, buildings = the footprint centre at ground y 0 unless the placement table says otherwise.

### 3.2 Repo layout and source of truth

```
source/assets/blender/lib/skw3.py      shared helpers: bevel+weighted normals, PBR node presets (painted steel, parkerized, polymer, rubber, wood,
                                       canvas, concrete, corrugated, glass, RAM coat), edge-wear via pointiness/AO masks, bake(), empties(), export()
source/assets/blender/<game>/<name>.py one script per asset (procedural modelling + materials + bake + export) — the SOURCE
source/assets/make.js                  runs blender + gltf-transform for one/all scripts, writes glb + a sidecar json (sha256, tris, bytes, empties)
source/assets/check.js                 validates: names/empties present, empties == code constants (±1 mm), tri/byte budgets, no Draco/KTX2, Y-up
source/assets/glb/{common,tkw,skw}/<name>.glb  + <name>.json     COMMITTED outputs (build input)
source/assets/tex/{common,tkw,skw}/<name>.webp                    tileable textures (concrete, asphalt, dirt, grass, rock, bark, canvas, …)
```

- **The `.glb` outputs are committed.** web.yml rebuilds `third/index.html` from source and compares. Blender, Cycles noise and sharp/WebP versions are not reproducible in CI, so the build must only embed committed bytes.
- `check.js` runs locally and in the integration step. To limit git-history growth, each asset package commits its glbs **once at the end** (squash its re-exports).
- Tools: `gltf-transform` is in `$S/node_modules/.bin`. make.js resolves `$GLTF_TRANSFORM`, then `tools/node_modules/.bin`, then `$S/node_modules/.bin`.

### 3.3 Asset list, priorities, budgets

Decision (critic #24): **about 8 hero assets per asset agent**, each made well (bevels + weighted normals, baked AO/curvature wear, correct scale) and reviewed; **everything else stays procedural** with the new TSL PBR materials and the tileables. Bytes are after optimisation; the per-package caps are hard (`tools/sizegate.js --projected`).

| pkg | assets (glb names) | game | maps | cap MB | anchors |
|---|---|---|---|---|---|
| P04 | `common/k2`, `common/k5` (2k viewmodel grade), `common/akm`, `common/syr`, `common/radio`, `common/muzzle_cards`; tileables `tex/common/{concrete,asphalt,dirt,grass,rock,bark,canvas,wood,plaster,marble,fabric,metal}_{c,orm}.webp` at 512² (BaseColor + ORM only; detail normals come from pool `tex.gen`) | both | guns 1k (k2/k5 2k) | 3.0 (guns 1.0 + tex 2.0) | `pt_mz pt_h2 pt_eye_rear pt_eye_front pt_mount pt_gl` = `G.gunModels[id].pt`; moving nodes `bolt mag`; syringe `pt_c` |
| A1 | `tkw/heli_808` (cabin interior, seats, straps, door frame), `tkw/m134` (`barrels` node), `tkw/bomber` (`bay_l bay_r`, nav empties), `tkw/nka` (enemy heli; `cna` = same mesh + CN livery texture), `tkw/sam` (yaw + tubes), `tkw/aa_site` (base/turret/barrels), `tkw/ordnance` (missile, rocket, flare, bomb as nodes), `tkw/cnbase_hangar` | tkw | 1k | 3.0 | `HUB [0,2.62,.3]`, `TRH [−.16,2.55,−9.95]`, `PIV [1.1,.8,.5]`, `SEAT×3`, `DOOR`, `BAY [0,−.85,1.6]`, hinges `[±2.3,−1.25,0]`, `ED[*].hub/th/gun/rk` (tkwair.md §4.4) |
| A2 | `tkw/base_barracks`, `tkw/base_watchtower` (+`spot_head`), `tkw/base_fence` (panel/post/torn/gate/barrier nodes), `tkw/base_lamp` (6 m/4 m nodes), `tkw/base_gatehut`, `tkw/base_props` (crate, drum, sandbag, generator nodes), `common/mi8` (`body door hub blade×5 tailrotor`, light empties), `common/pine` (2 species × LOD0/LOD1/card nodes) | tkw (+ mi8, pine: both) | 512²–1k | 3.5 | coordinates from `build()` (tkwground §8); mi8 `HUB [0,4.58,.15]`, `TR [.42,4.3,−14.45]`, door slides −Z 1.45 m |
| A3 | `common/gear_helmet_hc` (+`nvg` node), `common/gear_helmet_steel`, `common/gear_plate` (carrier + pouches), `common/gear_cap` (peaked + soft nodes), and the 4 most-spawned SKW gun ids (A3 greps the stories; expected among m16, k1, rpg7 + `rocket` node, aug) | both (gear) / skw (guns) | 512²–1k | 2.5 | gear origin = bone pivot `J[i]` in bind pose (head 4, chest 2, pelvis 0); gun empties = `G.gunModels[id].pt`; pivots per arms.md §8.4 |
| A4 (optional) | `skw/airliner_cabin` (seat-row module, bins, galley, window bezel, mask node), `skw/village_house` (2 variants as nodes), `skw/palace_set` (column, chandelier, door) | skw | 512²–1k | 3.0 (1.0 each) | merged only if check.js + G-VIS pass by **Wed 14:00**; ports work without them |

Projected raw totals (cap 12.0 MB each; `common/` embedded per game via the sidecar `games` list): **TKW ≈ 10.1 MB** (P04 3.0 + A1 3.0 + A2 3.5 + gear 0.6); **SKW ≈ 9.8 MB** (P04 3.0 + mi8/pine 1.3 + A3 2.5 + A4 3.0). Projected size checks: Mon 18:00 and M3a.

### 3.4 Gameplay anchors (never change gameplay numbers)

- Guns: the loader reads the `pt_*` empties and `check.js` asserts they equal `G.gunModels[id].pt` (±1 mm). `fp.hip/ads` are unchanged, and P11 re-measures ADS alignment ±1 px with `G.people.fpAt`. `GX` (floor-prop lift) comes from the glb bbox.
- Helis, bomber and props: the code constants (`HUB`, `TRH`, `PIV`, `ED`, `BAY` …) stay the truth. Empties must match (check.js prints the delta). Node names are fixed in §3.3.
- Static worlds: Blender only makes kit pieces. **Placement stays in code** (`build()` coordinates, `RU` placement with its `rnd()` order, `M.trees`). Collision, LOS, nav and `M.light` are unchanged. A `?colview=1` debug overlay draws `S/LOS` boxes over the scene for visual-collision drift checks.

### 3.5 Characters (decision: keep the CPU skeleton, render as SkinnedMesh with PBR, add Blender gear)

Design (P10/P11):
1. **The CPU half is untouched**: `mk/step/tgt/fpose/solve/ray/muzzle/eye/arm/hop/fpAt/props/fp`, PAL, `P._j/_mz/_e/_ok`. `G.mods.people.prepare()` stays sync and works with no renderer.
2. **Geometry**: the loft output → `BufferGeometry` (Uint32 indices), cached per `lo` + gun key. Tier ≥ 6 uses a denser ring count (16 → 24 segments). The 2-bone height weights get **one Laplacian smoothing pass** into 4 influences (softer shoulders and elbows; IK and capsules unaffected).
3. **Skinning**: one `Skeleton` per person slot (pooled, 128 max) with `skeleton.update = () => boneMatrices.set(PAL slot rows 0..17)` (PAL is already world · bone · bindInverse), `bindMatrix = I`, mesh `matrixWorld = I`, `frustumCulled = false` + a manual sphere cull from `_j`. TRAA velocity is automatic (`previousBoneMatrices`).
4. **Pre-skin morphs as morph targets**, because r187 `positionNode` runs after skinning. The deltas are computed once by a JS port of the WGSL `wp()` formulas at weight 1: face width, mouth width, smile, jaw open (small-angle), female body, bulk, finger curl, officer breeches, villager flare, fp neck flatten. Influences are set per person from the `X`/`Y` params in `prepare` (no allocation).
5. **Part visibility**: **one SkinnedMesh per person** (one draw + its shadow draws). A per-object `uniform` part mask (`uniform(0).onObjectUpdate(({object}) => object.userData.mask)`) is tested in `positionNode` (post-skin) and collapses hidden part vertices (headgear 6–9, 14 / plate 5 / skirt 15 / holster + epaulets 16 / ears / gun) to a degenerate point, as the old WGSL did with w=0. Procedural gun moving parts (M134 barrel spin, bipod, bolt, K7 stock fold: rotations in bone-17 space) are computed in `positionNode` as `PAL17 · gx(positionGeometry)` for gun-material vertices, with PAL17 and the gx params as per-object uniforms. Blender guns (P11) are separate rigid meshes whose moving parts are glTF nodes.
6. **Materials** (P10b, `mod_pmat3.js`): **one TSL material per kind** branching on the material id vertex attribute (`select`/`If` chains),  porting the cheap parts of the WGSL `fs` as TSL colour/roughness/normal nodes in bind-space coordinates (`positionGeometry`): uniforms by kind, belts, tabs, buttons, insignia, gloves, quilting, cloth weave + micro-wrinkle normals, sheen for wool/cotton, clearcoat for leather/boots.
   - Skin = `MeshSSSNodeMaterial` (fake translucency on ears and hands).
   - **Faces**: the owner-approved shape (`fv=c`, head2 53 rings) is unchanged, with better shading only: analytic eyeball in TSL (iris fibres, limbal ring, wet clearcoat highlight), lids/brows/lips/stubble from the old fs, pore normal on t ≥ 6, SSS. A/B with `?fv3=0`.
7. **Blender gear (P11, mod_gear3)**: rigid gear meshes instanced per bone (`matrix = boneWorld = PAL[i]·T(J[i])`) replace the loft headgear and plate at tier ≥ 3. Guns are attached at bone 17 / `Q.M` (props) / the first-person rig.
8. **Viewmodel**: arms + gun in the main pass with `material.vertexNode` clip-z compression (reversed: `z' = .9w + .1z`, standard: `z' = .1z`), `castShadow = false`, ambient fill ×1.6, DoubleSide, correct velocity (PAL world space).
9. **Draw budget**: one draw per person + Blender gun + ≤ 2 gear pieces; shadows only for people within `Q.peopleShadowM` (25 m at t ≤ 6, 60 m at t ≥ 7). **Gate: `renderer.info.render.drawCalls ≤ 600` including shadow passes at t7** in G-VIS `tkw:base` and `skw:s5grounds`. On t ≤ 4, people beyond 40 m use head0 and no gear.

**Why not full Blender characters this week.** It needs 8 kinds × variants, face blendshapes matched to the expression params, and a rig that reproduces 18 joint positions exactly (CAP radii .05–.19, IK lengths .43/.41/.29/.26, ADS ±1 px). On top of that, 30+ procedural poses are coupled to that joint layout, and online peers must stay in lock-step. That does not fit 3.5 days with ~10 agents without endangering gameplay and tests. Faces were tuned by the owner on 12-07.

The realism win per hour is in **lighting and shading** (shadows, GTAO, SSS skin, PBR cloth, TAA) and in **hard-surface gear silhouettes** (helmets, NVG, plates), which Blender does well and rigid attachment makes risk-free. Full rigged characters are the next-week upgrade path: author them in our bind pose with 18 bones named and ordered as `J`, and PAL drives them unchanged.

---

## 4. CPU pool (75 %)

### 4.1 API (`mod_pool.js`, loaded right after core3)

```
G.pool.size        = ?pool (N | 'auto') ?? (navigator.webdriver ? 1 : Math.max(1, Math.floor((navigator.hardwareConcurrency || 4) * 0.75)))
G.pool.mode        'workers' | 'inline'  (inline if size 0 via ?pool=0, if new Worker(blob) throws, or per-frame jobs under ?step)
G.pool.def(name, fn)            // fn(args, L) → result | {result, transfer:[ArrayBuffer]}; MUST be self-contained (no closure refs; L = pool lib)
G.pool.run(name, args, transfer?) → Promise<result>        // least-busy worker
G.pool.map(name, argsList)        → Promise<result[]>      // fan-out (slabs/tiles); deterministic merge by index
G.pool.frame(name, args)          → last completed result  // per-frame double-buffered job (1-frame latency); inline+sync under ?step
G.pool.stats {jobs, busy (0..1 EMA across workers), queue, ms}   G.pool.lib (source string)   G.pool.terminate()
```

- Workers are created lazily from **one Blob URL** (single-file safe; iOS `skw://`, Android appassets and Electron `app://` all allow blob workers; inline fallback otherwise). The bootstrap holds `L` = pure copies of `hash/rng(seed)/V3/M4/smoothstep/noise3d/worley` + a `def` message that ships `fn.toString()`.
- esbuild minification keeps functions self-contained as long as they do not reference outer names. `verify_pool.js` runs every registered job in a fresh worker and compares the result with inline execution, so outer references surface as errors.
- Readout: the #perf detail line `CPU 6/8 · 41% · WebGPU` (`G.pool.size`/hc · busy · backend). It is also in `G.diag` and `shot.js` output.

### 4.2 Real jobs (owner of each in brackets)

| job | when | work | why it matters |
|---|---|---|---|
| `noise3` (Worley fBm r8 volume, z-slabs) | boot, per tier | 64³ (t ≤ 6) / 128³ (t ≥ 7) ≈ 20M / 170M distance tests | cloud shapes, mushroom density, smoke erosion [P03 + P07] |
| `tex.gen` (tileable noise / weave / crack / chain-link alpha, 1k²) | boot | ≈ 6 textures × 1M px, parallel | detail normals without asset bytes [P03] |
| `lut.gen` (32³ grading LUT per scene mood) | boot | small | per-scene grade [P08] |
| `geo.terrain` (normals + splat weights + **horizon AO** from a height grid the main thread sampled from the real `gh`) | segment start | TKW base (r 2.8 km), valley (4.3 × 7.3 km), nuke surroundings: 100k–400k verts, AO = 16 directions × 32 steps per vertex | the biggest boot win [P12/P13] |
| `geo.scatter` (Poisson grass / stubble / rocks with road/building/clearing masks) | segment start | 50k–300k instances by `Q.veg` | dense ground cover = "wow" at t ≥ 7 [P12/P13/P16] |
| `cull.inst` (frustum + LOD + distance sort for large instanced sets) | per frame (`frame`) | trees 3,120, grass tiles, ruins 1,333 instances | GPU savings [P06 helper, used by modules] |
| `fx.sim` (particle integration) | per frame on WebGL2 / `?fxcpu` | up to 8k particles, split by ring ranges | WebGL2 has no compute [P09] |
| `fx.debris` (rigid chunks vs height function) | after explosions | 64–256 chunks | visual-only debris [P09] |
| meshopt decode | asset load | `MeshoptDecoder.useWorkers(size−1)` | load time [P02] |

### 4.3 Rules

- **Determinism/online**: pool output **never** feeds simulation, AI, collision or network state. Collision, `gh()` truth and nav stay on the main thread and their code is **not edited**. For terrain, the main thread samples the real `gh` into a `Float32Array` grid once per segment (≈ 0.2–0.5 s, cached by segment key, behind the card) and transfers it; the pool computes normals, horizon AO, splat and scatter from the grid only.
- Jobs are seeded by args (`G.rng` seeds), no `Math.random`. Main-thread `Math.random` call counts (verify_diff) are unaffected.
- `?step`: boot and segment jobs may use workers but are tracked in `G.pending` (awaited before `G.ready` and at the start of every `G.test.run`); `frame()` jobs run inline and sync → deterministic screenshots. Under `navigator.webdriver` the default size is 1 (`?pool=auto` for the real formula).
- Honesty: the pool is sized to 75 % of logical cores and gets saturated during loads and segment starts. In steady play it runs particle/culling/debris work (typically 15–40 % busy). `Q.veg` and the volume sizes scale with tier, so the headroom turns into visible quality.

---

## 5. Work packages

The binding per-package instructions are the `prompt` fields in `$S/packages.json` (35 packages, ≈ 179 agent-hours). This section is the overview.

### 5.0 Conventions for every package

- One git worktree per package: `/home/user/wt/<id>`, branch `e3/<id>`, created from the integration branch `e3/int` (the lead creates it from `0d648b0` at start). Commit only there, never push, never merge other packages' branches. The lead merges into `e3/int` at the checkpoints and appends them to `$S/notes/MERGED`; packages then `git merge e3/int`.
- Edit **only the files listed under Owns**. Anything else → a request in `$S/notes/<id>.md`, and the lead routes it. Every package writes its API notes, status and PASS lines there (merged into CONTRACT.md by I-TKW / I-SKW).
- **Never commit built outputs** (`third/`, `play/`, `shipwar/`, `third/update/`, `desktop/update/`). Only R-TKW / R-SKW commit builds.
- `//` comments only at the end of a code line. No `say(`, no `ui.dl.innerHTML` / `ui.cap.textContent` / `ui.ttl.textContent` writes in new code. New UI text through `G.L(ko,en)` or `mod_engfx.js`.
- Environment (helpers already exist in `$S/bin`): `source $S/bin/env.sh; export PKG=<id>` sets `S`, `L`, `NODE_PATH` (esbuild 0.28.2 + playwright), `PATH` (`h`, `hx`, `gate`, `sig`, gltf-transform) and `SKW_SIG`.
  - `h <cmd>`: one of 2 heavy slots (any SwiftShader page, any Blender bake).
  - `hx <cmd>`: both slots, exclusive (multi-page suites: verify_tkw_online, verify_online, verify_campaign, the full G-VIS matrix).
  - Every call is logged to `$L/queue.log`; the lead watches it. Budget ≤ 12 heavy-minutes per agent-hour, no single `h` run > 8 min. A timeout under contention is rerun once when the queue is quiet, never "fixed" in game code.
  - `sig` prints (and creates once, under a lock) the PeerJS + express folder for `SKW_SIG`.
- Gates (`gate <name>` inside a worktree; `tools/gates.sh` in the repo after P05):
  - **G-SW** `gate sw`: `node source/build.js` → `cmp` with `shipwar/index.html`.
  - **G-FROZEN** `gate frozen`: no diff vs `0d648b0` in the frozen list (§1.1).
  - **G-NODLG** `gate nodlg`: `node source/verify_nodlg.js`.
  - **G-RAND** `gate rand`: `three3.js` has no stray `Math.random`.
  - **G-LEGACY** `gate legacy` (M5): no `G.(dev|shader|layout|HDR|DEPTH|bg0|fmt)` in non-frozen `mod_*.js`; then the core3 shim is deleted.
  - **G-VIS** `h node source/verify_gfx3.js --game <tkw|skw> --scene <list> --backend webgpu,webgl --q <tiers> [--drawgate 600] --out $S/shots/<id>` (640×360; asserts `G.errors=[]`, no `[3D]` entry, `G.warn3 ⊆ allowlist`, `#snap` stddev > 8, expected backend). Package runs: 1–2 scenes × 2–3 tiers.
  - **G-TKW-<sec>** `hx env SKW_SIG=$(sig) node source/verify_tkw_online.js <sec>` (from `source/`).
  - **G-DIFF** `h node source/verify_diff.js same` (Math.random fingerprint vs GOLD).
  - **G-SIZE** `node tools/sizegate.js --projected` (Mon 18:00, M3a) / `--html <file>` (RC).

### 5.1 Packages

| id | wave | title | start | deps | h |
|---|---|---|---|---|---|
| **P01** | W1 | BUILD + dev harness + vendored three bundle | Mon 12:00 (immediately) | – | 4 |
| **P02a** | W1 | CORE3 skeleton (boot, renderer, loop, step snapshot, null-GPU shim) | Mon 12:00 (immediately; critical path) | – | 2.5 |
| **P02b** | W1 | CORE3 complete (assets, lights, shadows, warm-up zoo, device loss, resize) | right after P02a (Mon ~14:30) | P02a | 3.5 |
| **P03** | W1 | CPU POOL (75 % worker pool + boot jobs) | Mon 12:00 (immediately) | – | 4 |
| **P04** | W1 | ASSET KIT (Blender lib, make.js, check.js) + common guns + tileables | Mon 12:00 (immediately) | – | 6 |
| **P05** | W1 | TEST KIT (flags3, verify_gfx3, gates, test edits) | Mon 12:00 (immediately) | – | 4 |
| **A1** | W1 | TKW AIR hero assets (heli_808, m134, bomber, enemy heli, SAM, AA, ordnance, hangar) | Mon 12:00 (spike helpers until M0 at 14:00, then the P04 lib) | – | 6 |
| **A2** | W1 | TKW BASE hero kit + Mi-8 + pines | Mon 12:00 (spike helpers until M0, then the P04 lib) | – | 6 |
| **A3** | W1 | Character gear + SKW gun heroes | Mon 12:00 (spike helpers until M0, then the P04 lib) | – | 6 |
| **P10a** | W1 | PEOPLE3 geometry, skinning, part mask (render half of mod_people) | Mon 12:00 (pure-JS phase first; engine phase after M1) | – | 4 |
| **P06** | W1b | GPU3 (detect, tiers, pill, dyn-res) + MESH3 façade + ENGFX strings | M1 (Mon 16:00) | P01, P02a, P03, P05 | 5 |
| **P07** | W1b | SKY3 (atmosphere, volumetric clouds, stars/moon, fog, PMREM env) | M1 (Mon 16:00) | P01, P02a, P03, P05 | 5 |
| **P08** | W1b | POST3 (RenderPipeline per tier, AA, AO, SSR, bloom, godrays, grade) | M1 (Mon 16:00) | P01, P02a, P03, P05 | 5 |
| **P09** | W1b | FX3 (particles: TSL compute + pool CPU path, combat effects) | M1 (Mon 16:00) | P01, P02a, P03, P05 | 5 |
| **P10b** | W1b | PEOPLE3 materials (TSL cloth, skin SSS, faces, eyes) in mod_pmat3 | after P10a (Mon ~16:00) | P10a | 5 |
| **P11** | W2a | GEAR3 + VIEWMODEL (Blender guns on bones, gear, first-person rig) | Mon ~18:00 (after P10a, P04, A3) | P10a, P04, A3, P02b | 5 |
| **P12** | W2a | TKW GROUND (night base render half + night pack) | Mon ~18:00 (merge e3/int again at M2 ~22:00) | P02b, P03, A2 | 6 |
| **P13** | W2a | TKW AIR (heli sortie + nuke run render half) | Mon ~18:00 (merge e3/int at M2 ~22:00) | P02b, P03, A1 | 6 |
| **P14** | W2a | RUINS3 (Mi-8 + Story 4 city render half) | Mon ~18:00 | P02b, A2 | 6 |
| **P19** | W2a | SKW GLUE (fps, hazard, coop, story4, touch, lobby, credits, desktop, logo, brand, voice, arms) + SKW home | Mon ~18:00 | P02b | 5 |
| **P15** | W2b | SKW CABIN + Story 1 (procedural -> Three, C7 default) | M2 (Mon ~21:00–22:00) | P06, P07, P08, P09, P10b | 6 |
| **P16** | W2b | SKW VILLAGE + Story 2 (procedural -> Three, C7 default) | M2 (Mon ~21:00–22:00) | P06, P07, P08, P09, P10b | 6 |
| **P17** | W2b | SKW PALACE + Story 3 (procedural -> Three, C7 default) | M2 (Mon ~21:00–22:00) | P06, P07, P08, P09, P10b | 6 |
| **P18** | W2b | SKW GROUNDS + Story 5 (procedural -> Three, C7 default) | M2 (Mon ~21:00–22:00) | P06, P07, P08, P09, P10b | 6 |
| **A4** | W2b | SKW hero kit (optional): airliner cabin, village house, palace set | when a slot frees after M2 (target Mon 21:00); merge cutoff Wed 14:00 | P04 | 6 |
| **AQ** | W2c | ASSET REVIEW (critic agent for all hero assets) | after A1–A3, P04 and P06 (Mon ~23:00) | P04, A1, A2, A3, P06 | 3 |
| **AF** | W2c | ASSET FIX round (applies AQ findings) | after AQ (Tue ~02:00) | AQ | 5 |
| **I-TKW** | W3 | TKW INTEGRATION (with the lead) -> TKW RC Wed 12:00 | M3a (Tue ~00:30) through Wed 12:00, in shifts | P06, P07, P08, P09, P10b, P11, P12, P13, P14 | 8 |
| **V1** | W3 | TKW LOOK POLISH (night pack, exposure, light parity, perf) | Tue ~01:00 (after M3a) | P07, P08, P12, P13 | 6 |
| **F1** | W3 | FIX SLOT F1 (failures routed by the lead) | on assignment (from Tue ~02:00) | – | 4 |
| **F2** | W3 | FIX SLOT F2 (failures routed by the lead) | on assignment (from Tue ~02:00) | – | 4 |
| **R-TKW** | W3 | RELEASE TKW 2.00 (web + feed + itch; no shell rebuilds) | prep Wed 12:00 after the TKW RC; execute Wed 18:00 -> released 20:00 | I-TKW, V1 | 3 |
| **I-SKW** | W3 | SKW INTEGRATION (with the lead) -> SKW RC Thu 10:00 + shim removal (M5) | M4 (Tue ~03:00) through Thu 10:00, in shifts | P15, P16, P17, P18, P19, P14, P11 | 8 |
| **V2** | W3 | SKW LOOK POLISH | Tue ~03:00 (after M4) | P15, P16, P17, P18, P14 | 6 |
| **R-SKW** | W4 | RELEASE SKW 2.00 (play/ + desktop feed + itch; no shell rebuilds) | Thu 12:00 -> released 18:00 | I-SKW, V2, R-TKW | 3 |

Notes:
- **W1** (★ Mon 12:00, 9 agents): P01, P02a, P03, P04, P05, A1, A2, A3, P10a. P02b follows P02a in the same agent. A1–A3 use the spike helpers until **M0** (Mon 14:00: P04 lib + make.js + check.js merged).
- **W1b** (◆ M1 = Mon 16:00: P01 + P02a + P03 + P05 merged): P06, P07, P08, P09, P10b (10 agents with P02b, P04, A1–A3).
- **W2a** (Mon ~18:00 as W1 agents finish): P11, P12, P13, P14, P19. P12/P13/P14 work on core3 + their own Object3Ds first and merge `e3/int` again at M2.
- **W2b** (M2 ≈ Mon 21:00–22:00: engine merged): P15, P16, P17, P18 (C7: procedural → Three, no Blender kits), A4 (optional SKW hero kit, merge cutoff Wed 14:00).
- **W2c**: AQ (critic review of every hero asset, Mon ~23:00), AF (fix round, Tue ~02:00).
- **W3**: I-TKW + V1 from M3a (Tue ~00:30), F1/F2 fix slots on assignment, I-SKW + V2 from M4 (Tue ~03:00), R-TKW (Wed 12:00 prep → 18:00 execute).
- **W4**: R-SKW Thu 12:00.

### 5.2 File-ownership matrix (conflict check)

- **Single owners**: build.js / dev.html / template3 / vendor / srv / shot / stubs3 / web.yml / tools/sizegate.js → P01. core3 → P02a → P02b → (M5) I-SKW. pool + verify_pool → P03. assets lib / make / check / common guns / tileables → P04 → (after AQ) AF. flags3 / verify_gfx3 / tools/gates.sh / the listed one-line edits in verify_*.js → P05. Asset scripts: A1 (tkw air), A2 (tkw base, mi8, pine), A3 (gear, SKW guns) → AF after AQ; A4 (skw kits). gpu3 / mesh3 / engfx → P06. sky3 → P07. post3 → P08. fx3 → P09. mod_people + verify_people3 → P10a. pmat3 → P10b. gear3 / guns → P11. tkwmap / tkw (+ tkwbase on request) → P12. tkwair (+ tkwnet on request) → P13. ruins → P14. cabin / story → P15. village / story2 → P16. palace / story3 → P17. grounds / story5 → P18. fps / hazard / coop / story4 / touch / lobby / credits / desktop / logo / brand / voice / arms → P19. Tuning constants after M3a → V1 (TKW) / V2 (SKW), coordinated with I-TKW / I-SKW. Versions + built outputs → R-TKW / R-SKW. CONTRACT.md → I-TKW / I-SKW.
- Placeholders `mod_{gpu3,sky3,post3,mesh3,fx3,pmat3,gear3,engfx}.js` are created by P01 and land at M1; their owners start after M1 from `e3/int`, so there are no add/add conflicts.
- `mod_net`, `mod_tkwemb`, `mod_en*` need no edits (no render code).

### 5.3 Critical path and timeline

```
Mon 12-14 12:00 ★ W1: P01 P02a P03 P04 P05 A1 A2 A3 P10a (9 agents)
          14:00 M0  P04 lib/make/check merged (asset agents switch to it)
          14:30 P02a skeleton committed → P02b starts (same agent)
          16:00 M1  P01 + P02a + P03 + P05 merged → ◆ P06 P07 P08 P09 P10b (10 agents)
          18:00 P02b, P04, A1–A3 done → W2a: P11 P12 P13 P14 P19 · G-SIZE --projected #1
          21:00 P06–P09, P10b done → M2 ≈ 22:00 engine merged (TKW boots both backends with real modules) → W2b: P15 P16 P17 P18 A4
          23:00 P11, P19 done → AQ asset review
Tue 12-15 00:30 M3a TKW content merged (P10–P14) → I-TKW: TKW suites serially under hx (~2 h) · G-SIZE #2 · V1 starts
          02:00 AQ done → AF asset fixes; F1/F2 take the first failures
          03:00 P15–P18, A4 done → M4 SKW merged → I-SKW: SKW suites serially under hx (~4 h) · V2 starts
          12:00 owner sign-off #1: faces (?fv3=0 A/B) + TKW t2/t4/t7 shots
          22:00 M3b TKW feature-complete and polished; full TKW G-VIS matrix
Wed 12-16 12:00 TKW RC (all TKW gates green) · owner sign-off #2
          14:00 A4 merge cutoff (check.js + G-VIS) · SKW full suites overnight Wed → Thu
          18:00 R-TKW executes → 20:00 TKW 2.00 released (third/ + third/update + itch)
Thu 12-17 10:00 SKW RC (M5: G-LEGACY, shim removed, all SKW suites green)
          12:00 R-SKW executes → 18:00 SKW 2.00 released (play/ + desktop/update + itch)
Fri 12-18 08:00 hard stop (buffer)
```

**Critical path**: P02a skeleton (2.5 h) → M1 → P06–P09 (5 h) → M2 → P12/P13 finish on the merged engine (started at 18:00, done ≈ 00:30) → M3a → TKW suites (2 h) → I-TKW / V1 → TKW RC Wed 12:00. The nominal path reaches TKW feature-complete around Tue 08:00, so Tue 08:00 → Wed 12:00 (28 h) is integration, polish and slip buffer for TKW. SKW is feature-complete around Tue 07:00 (M4 + suites) and has until Thu 10:00 (≈ 51 h) for integration and polish. The staggered releases spread the serial suites over Tue–Thu, so cut C13 should not be needed.

The scarcest resource is the **4 shared cores**: `hx` windows (TKW suites Tue 00:30–03:00, SKW suites Tue 03:00–08:00 and Wed night) block everyone else's SwiftShader runs; packages plan Node-only work for those windows.

---

## 6. Release (TKW Wed 12-16, SKW Thu 12-17)

1. Scope this week = **web + update feeds + itch.io only** (critic #8, cut C11 taken by default). App shells are not rebuilt: the installed Electron, Android (12+ with Vulkan) and iOS 26 shells already have WebGPU and run the new build through their content updaters; the feeds stay within the old updater caps.
2. Versions:
   - TKW: `source/tkw-version.json` = `{"version":"2.0.0","label":"2.00"}`.
   - SKW: `desktop/package.json` `version 3.0.0`, `skwLabel "2.00"`, `skwLock false`.
   - Online version gates (TKW `tkw1:<ver>` tag, SKW `PROTO`) are unchanged; the wire format is unchanged.
3. Builds:
   - TKW (R-TKW, Wed 18:00): `node source/build.js --tkw` → `third/index.html`; `node desktop/scripts/publish-update.js --tkw` → `third/update/{game.gz,latest.json}`.
   - SKW (R-SKW, Thu 12:00): `node web/scripts/build-web.js` → `play/index.html`; `publish-update.js` → `desktop/update/*`.
   - G-SW: `shipwar/index.html` is **not rebuilt** and stays byte-identical.
   - `minShell` stays `1.0.0`. `tools/sizegate.js --html`: HTML ≤ 22 MB, gzip ≤ 15.5 MB (installed caps 32 / 16 MB), each file < 100 MB. If a build cannot fit, P1 assets are dropped (never a minShell bump this week).
4. `verify.js`: the unsupported test uses `?nogpu` (P05). The realtime-loop test is unchanged.
5. Hub page (`hub/`), READMEs and release notes: "WebGPU 또는 WebGL2 (대부분의 기기)", new screenshots from G-VIS / V1 / V2, versions 2.00.
6. CONTRACT.md: a new top section "★ ENGINE 3" (I-TKW, completed by I-SKW).
7. Publish order (lead): commit builds + feeds → push → GitHub Pages → itch.io html5 zip (existing flow).
8. **Next week** (not this release): android-shim `gpuStatus` only when neither WebGPU nor WebGL2, minSdk 26 with NewApi guards, iOS deployment target 16.4 + self-test on WebGL2, streaming shim injection in `Updater.java` (no whole-HTML Strings), raised updater caps and timeouts, then new shell releases with a minShell bump only if needed.

---

## 7. Risks and cut lines

### 7.1 Risks (with mitigation)

1. **Headless test time.** Three on SwiftShader: first frame 2–5 s, up to 6 pages.
   - `q=LOW` = t1 = no post or shadows.
   - Warm-up zoo skipped under `?step&q=LOW`; `?pool=1` and minimal boot jobs under webdriver; `?noassets=1` on secondary pages; boot ≤ 180 s holds.
   - Multi-page suites only under `hx`; packages run only targeted sections; G-VIS at 640×360.
2. **Shader-compile hitches on real GPUs**: the warm-up zoo (§1.5) at boot, after `setQuality` and behind every segment card; light counts and castShadow only change on a tier switch.
3. **WebGL2 parity**: every TSL node uses `Fn` only (no `wgslFn`). G-VIS runs both backends in every package. Compute is never required (pool fallback).
4. **Console warnings** breaking the SKW suites: the §1.9 filter. G-VIS asserts the allowlist.
5. **Visual ↔ collision / light drift**: placement from code, `?colview`, `M.light` parity check in V1.
6. **Asset size vs updater caps / iOS memory**: the build size gate; 1k textures default, 2k only for heroes on t ≥ 6 (`Q.texMax` downscales at load via `ImageBitmap` resize); block text dropped after decode.
7. **CPU contention** (Blender bakes + SwiftShader on 4 cores): `h` (2 slots) / `hx` (exclusive), ≤ 12 heavy-min per agent-hour, `$L/queue.log` watched by the lead; bakes at 512²–1k / 16 spp / 2 threads.
8. **Face regression vs the owner-tuned look**: shape unchanged, `?fv3=0` A/B, owner screenshot sign-off Tue 12:00.
13. **verify_diff drift**: three's UUIDs isolated from `Math.random` (G-RAND); `verify_diff same` in P09/P10a/P10b/P19; no per-frame Three allocations.
14. **Sampler limits** (16 on WebGL2 and default WebGPU): adapter limits requested, CSM/spot caps at 16, G-VIS `zoo` t10 case.
15. **Stale TRAA history**: three's animation loop drives the frame (§1.6); TRAA only at scale 1, TAAU below, supersampling via pixel ratio.
16. **Asset quality**: ≈ 8 heroes per agent, AQ critic review + AF fix round; anything rejected falls back to procedural PBR.
9. **TAA ghosting** on tracers, rotors and the viewmodel: correct velocities (skinned/instanced), tracers additive with short life, rotor blur discs instead of fast blades.
10. **Merge conflicts**: the single-owner matrix §5.2; the lead merges at M1–M5 only.
11. **Blob workers blocked** in some shell: inline fallback (same results, slower); the iOS self-test records `G.pool.mode`.
12. **r187 API surprises**: pin 0.187.0. The spike recipes are proven: RenderPipeline, `packNormalToRGB`, no `PCFSoftShadowMap`, no VSM.

### 7.2 Cut lines (drop in this order; each keeps the dramatic upgrade: new renderer, PBR, shadows, GTAO, bloom, TAA, clouds, Blender guns / helis / bomber / base kit, new particles)

Already taken by default (critic round 2): **C7** (SKW scene Blender kits → procedural + TSL PBR; A4 optional) and **C11** (no app-shell releases this week).

| # | cut | saves |
|---|---|---|
| C1 | SSR everywhere (puddles / marble use env reflections) | P08 1 h, perf risk |
| C2 | ray-marched searchlight shafts → analytic cones only (t ≥ 3 night pack stays) | P12 1.5 h |
| C3 | cloud temporal reprojection, per-scene LUTs, lens dirt / chromatic / heat haze / DOF | P07 / P08 2 h |
| C4 | mushroom `VolumeNodeMaterial` → improved billboard puffs | P13 1.5 h |
| C5 | sam / aa_site / cnbase_hangar / ordnance assets → procedural with PBR | A1 2 h |
| C6 | Blender gear on characters → loft headgear with PBR | A3 / P11 2 h |
| C8 | pool `geo.scatter` grass → none (the pool still does noise / terrain AO / culling / fx.sim) | 2 h |
| C9 | named-import bundle optimisation, impostor trees (use LOD1 only) | 1 h |
| C10 | WebGL2 CPU particle path → TSL compute on WebGL2 (transform feedback works per spike §2.3) | P09 1.5 h |
| C12 | people morph targets beyond jaw / blink / female → drop to those 3 | P10a 1.5 h |
| C14 | A4 SKW hero kit not merged (decided Wed 14:00) | A4 |
| C13 (last resort) | ship **TKW 2.00 only**; SKW stays on published 2.12.3 (artifacts untouched; the SKW port finishes next week) | all SKW W3 time |

**Never cut**: G-SW / G-FROZEN, the online wire formats, the tests listed in §5, i18n Korean + English, touch, the 10 tiers + #perf + F2, auto-update feeds, no-dialogue, the verify_diff fingerprint.


## Addendum (owner, Tue): GPU 75 %
The owner also asked for the GPU to be used at about 75 %: mod_gpu3 gets a GPU governor (package P06) that measures GPU time (timestamps on WebGPU, timer query on WebGL2, else an estimate) and steers render scale and the auto tier so GPU busy time ≈ 75 % of the frame budget, with hysteresis; off in ?step/tests; G.gpuLoad + G.gpuGov exposed; readout next to the CPU pool readout.

## Addendum (owner, Wed 12-16 11:20 UTC): realism bar + new deadline
Owner: realism close to the Modern Warfare series, everything finished by Sat 12-19. Binding bar: notes/QUALITY.md.
New plan: Wed–Thu A1 A2 A3 to the bar (e3-assets.js: build → 2 art-director critique/fix rounds → contract check) while
P11–P14 port TKW; Thu M3 TKW merge → AQ-style LOOK pass (renderer realism, QUALITY.md §6) + V1 → Fri R-TKW (TKW 2.00);
Thu–Fri P15–P19 (+A4 to the bar) → I-SKW + V2 → Sat R-SKW (SKW 2.00). Cuts C5 and C6 cancelled. Size caps A1 4.0 · A2 4.0 · A3 3.0.
