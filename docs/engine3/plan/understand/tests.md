# Tests and tooling that touch rendering (TKW now, SKW next) — Three.js r187 impact study

Branch: claude/vigilant-lovelace-4stusw. Read-only study; no repo file was edited. Line numbers are from the current tree.
Two headless probes were run from the scratchpad (`probe/gpu.js`, `probe/comp.js`) against the installed Playwright Chromium; results in section 4.

---

## 0. Bottom line

1. **Every browser test goes through one door: `source/dev.html?step&q=LOW&mods=...` + `G.ready || G.dead` + `G.test.run(n, dt)` + `G.errors`.**
   If the Three port keeps that door (same globals, same `?step` semantics, same promise that resolves to `G.errors`), nearly all TKW tests survive untouched. The tests do not inspect GPU buffers, pipelines, WGSL or pixels in TKW (only screenshots for humans). SKW has 1 pixel-reading test (verify_story4 `#snap`).
2. **The real coupling is not drawing, it is CPU work that lives inside render hooks**: `mod_people.prepare` solves skeletons (`P._j`, `P._ok`) that `G.people.ray` hit tests depend on; `mod_tkwnet.prepare` / `mod_tkwair.prepare` / `mod_tkwbase.prepare` contain game/net logic (pause propagation, tag placement, audio pause). Tests call these `prepare()` hooks directly in a logic-only `STEP` string with **no rendering**. The port must keep each of these callable standalone and synchronous, with the GPU upload part either split out or harmless without a frame.
3. **Console hygiene is part of the contract.** TKW online test fails on any console `error` not matching `/favicon|WebGPU|GPU|Autoplay|AudioContext/i`; most SKW tests fail on any console `warning` too. Three.js r187 prints `console.warn` in several situations (WebGPU not available → fallback, deprecated APIs, missing textures, shader compile info). Must be silenced/routed or the SKW suite breaks next week.
4. **Headless WebGPU canvas is never composited and the device gets destroyed after the first present** (confirmed again on Chromium 157). Step mode must keep rendering into an offscreen target and reading back into `canvas#snap`. With Three that means: render to a `RenderTarget`, `renderer.readRenderTargetPixelsAsync`, `putImageData` into `#snap`, never present to `#c` in step mode.
5. **A WebGL2 fallback widens real-world support a lot** (iOS < 26, Android < 12 / no Vulkan 1.1, old desktop drivers, Lockdown Mode), but every place that currently *requires* WebGPU (Android manifest + minSdk + native shim notice, iOS deployment target + self-test expectations, core `G.fatal`/`G.gpuTips`, verify.js "unsupported" test, README/release-note text) must be changed deliberately or it will still block/contradict. The test harness flag `--disable-features=WebGPU` does **not** disable WebGL2, so the "no GPU" test needs a new switch (`?nogpu` already exists in core and is the cleanest).
6. **Packaging limits matter if Blender assets are embedded**: installed Android/iOS shells reject content updates > 16 MB gz / 32 MB HTML; PC/Android updater download timeout 90 s; GitHub 100 MB per-file hard limit on `third/index.html` and `third/update/game.gz`; iOS scheme handler serves **only** `index.html` (no side files). Keep the single-file self-extracting build and budget assets to a few MB, or bump `minShell` and ship new shells.

---

## 1. Inventory of the slice

| File | Lines | Touches rendering how |
|---|---|---|
| `source/srv.js` | 10 | Static server for tests. MIME map: html/js/json/png/css only (everything else `application/octet-stream`), `cache-control: no-store`, root = repo root, 127.0.0.1 random port, `s.unref()`. |
| `source/shot.js` | 39 | Screenshot/debug CLI. Launches Chromium with WebGPU flags, waits for `G.ready||G.dead`, step mode `G.test.run(frames, dt)` else wall-clock wait, prints a G.* info dump. |
| `source/dev.html` | 28 | The page under test. Classic `<script>` + `document.write` loader: `core.js` → `mod_<m>.js` in a fixed SKW order → any `tkw*`/`entkw*` in `?mods` order → `stubs.js` → `G.boot()`. |
| `source/stubs.js` | 179 | Dev-only stand-ins for gpu/sky/post/ocean/mesh/models/fx/audio/hazard when a module is not loaded. For TKW's module list only `G.ocean` and `G.hazard` stubs are active (render modules are real). |
| `source/verify_tkw_online.js` | 959 | The TKW test (solo, room, base, flow, heli, nuke, edge, relay). 2–6 concurrent pages, local PeerJS server. |
| `source/verify_nodlg.js` + `nodlg.golden.json` | 147 | Node-only dialogue audit (hash of story arrays, voice data, call counts). No browser, no renderer. |
| `source/core.js` | 606 | Owns `G.test`, `?step`, `G.boot`, `G.tick`, `G.setQuality`, `G.project`, `G.fatal`, `G.err`. This is what the tests actually talk to. |
| `source/mod_gpu.js` | 218 | GPU detect/tiering/benchmark, `G.gpu.pick`, `#perf` pill, dynamic resolution, auto-downgrade. |
| `source/build.js` | 142 | `--tkw` single-file self-extracting build (gzip+base64 → `DecompressionStream` → `(0,eval)`), WGSL minifier. |
| `desktop/main.js`, `desktop/preload.js`, `desktop/scripts/publish-update.js`, `desktop/scripts/build-story.js`, `desktop/tkw-builder.js` | | Electron shell + content updater for TKW. |
| `android/app/build.gradle`, `AndroidManifest.xml`, `MainActivity.java`, `Updater.java`, `scripts/android-shim.js`, `scripts/prepare-assets.js` | | Android WebView shell. |
| `ios/project-tkw.yml`, `GameViewController.swift`, `GameSchemeHandler.swift`, `Updater.swift`, `SelfTest.swift`, `scripts/ios-shim.js`, `scripts/check-selftest.js`, `scripts/webgpu-host-probe.swift` | | iOS WKWebView shell. |
| `.github/workflows/{web,desktop,android,ios}.yml` | | All take `game: skw|tkw`. **No workflow runs the Playwright `verify_*` suites**; they run locally with SwiftShader. `web.yml` rebuilds TKW and compares decompressed content with committed `third/index.html`. |

---

## 2. Per-file analysis

### 2.1 `srv.js`
- `ROOT = path.join(__dirname, '..')`; serves any path under repo root.
- MIME gaps: `.mjs` (ES module scripts are rejected with octet-stream under strict MIME checking), `.wasm` (`WebAssembly.instantiateStreaming` requires `application/wasm`), `.glb/.gltf/.ktx2/.bin/.hdr/.svg/.webp` (fetch works but no proper type). If the Three port loads anything as ES module or WASM (e.g. KTX2/Basis transcoder, Draco/meshopt decoders) in dev, srv.js needs entries. If everything is vendored into a classic IIFE and assets are embedded as base64/JS, no change is needed.
- `no-store` means every page in a multi-page test re-downloads every module: a large vendored `three.webgpu.js` (~1.3–1.6 MB unminified) × 6 pages is fine locally but adds parse time per page under SwiftShader.

### 2.2 `shot.js`
- Usage: `node shot.js "<dev.html query or URL>" out.png [--frames 20] [--dt 0.0333] [--w 960] [--h 540] [--wait 1500] [--pre|--prefile] [--eval] [--nowebgpu] [--click] [--logs]`.
- Launch args (line 22) unless `--nowebgpu`: `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --autoplay-policy=no-user-gesture-required`.
- Default URL `http://localhost:${PORT}/source/dev.html?…`; rewrites `localhost:8765` URLs onto its own port.
- `waitForFunction(() => window.G && (G.ready || G.dead), {timeout: 120000})`.
- Step mode: `G.dead ? 0 : G.test.run(frames, dt)`, prints ms/frame labelled "(SwiftShader CPU 렌더)". After `--eval` in step mode it runs `G.test.run(1, 1e-4)` to refresh `#snap`. Non-step: `waitForTimeout(wait)` then screenshot (headless WebGPU canvas would be blank — see 4.2).
- Info dump read after the run: `G.dead, G.Q.name, G.qManual, G.gpuInfo, G.fps, G.frame, G.time, G.targets.w/h, G.errors, #fatal.innerText`. All of these must exist in the port (`G.fps.toFixed` → must be a number).
- `--nowebgpu` path: with a WebGL2 fallback this becomes the natural way to screenshot the WebGL2 backend (a WebGL canvas *is* composited headless).

### 2.3 `dev.html`
- `<canvas id="c">`, `<div id="ui">`; scripts are classic, loaded synchronously via `document.write`, then `stubs.js` then `G.boot()` (sync call, boot is async internally).
- Fixed module order list (SKW + en*) is filtered by `?mods` (or `all`); TKW modules (`/^(en)?tkw[a-z0-9]*$/`) are appended in `?mods` order. **Dev order differs from build TKW order** (`build.js` line 16: `… net tkwemb tkw tkwmap tkwbase tkwair tkwnet touch enui enarms entkw …`; dev puts `touch, net, enui, enarms` before all `tkw*`). Hence `G.order` (hook execution order) differs between test and shipped build. Any Three port that relies on hook order (e.g. "scene graph module must init before tkwmap adds meshes") must hold in both orders, or dev.html must learn the build order.
- Three.js r187 ships only ES modules (`three.module.js`, `three.webgpu.js`, `three.tsl.js`); there is no UMD build since r160. dev.html cannot `document.write` an ES module and keep synchronous ordering. Options: (a) vendor a pre-bundled IIFE (`esbuild --format=iife --global-name=THREE` of `three/webgpu` + `three/tsl`) as `source/vendor/three.webgpu.iife.js`, loaded first as a classic script — keeps dev.html, build.js concatenation and esbuild minify unchanged; (b) switch dev.html to `<script type="module">` with an import map — breaks the classic-script `G` model and build concatenation. (a) is the low-risk path.
- Naval/SKW keep using the same dev.html. If TKW moves to a new core while SKW stays on the old one for a week, either `dev.html` needs an engine switch (e.g. `?eng=three` or "any tkw mod present → load core3.js/three") or a parallel `dev3.html` and the TKW test's page path changes (`verify_tkw_online.js` line ~52 builds the URL).

### 2.4 `stubs.js`
- Dev-only. Defines stand-ins only when the real module is missing: `gpu.detect → {name:'stub GPU', tier:'MEDIUM'}`, WGSL sky (uses `G.layout()`, `G.HDR`, `G.DEPTH`, `G.Q.msaa`, `depthCompare 'equal'`), ACES post (`G.targets.hdrView`, `G.clampSamp`, `G.fmt`), naval Gerstner ocean, mesh (`G.addMesh(name, Float32Array 10 floats/vertex, meta)`, `G.draw(name, mat, tint)` 80 B/instance), naval demo scene, fx `{burst, trail, tracer, emit}`, `G.sfx`, `G.hazard {stub:1}`, `G.ocean {wake(){}, ripple(){}}`.
- All WGSL/raw-WebGPU stubs become dead or wrong under Three. For TKW tests they are not active (TMODS loads the real gpu/sky/post/mesh/fx/audio), only `G.ocean`/`G.hazard` no-op objects are used — those are renderer-agnostic and must stay.
- For SKW next week the stubs are used by `shot.js` ad-hoc runs with partial module lists; a Three version (`stubs3.js`) only needs the API shapes (`G.addMesh`, `G.draw`, fx) if any SKW test loads a partial list. The SKW verify_* files all load full module lists, so stubs are mainly a dev convenience.

### 2.5 `verify_tkw_online.js` (the TKW test)
Environment: `SKW_SIG` (folder with `peer@1.0.2` + express), `NODE_PATH` global, local PeerJS server, sections `solo|room|base|flow|heli|nuke|edge|relay`, `NET_RELAY=1` adds `?netp2p=0`, `TKW_SHOT` screenshot dir (default `os.tmpdir()/tkw_online`).

- **Flags (line 25):** `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --autoplay-policy=no-user-gesture-required --allow-loopback-in-peer-connection`.
- **Logic-only STEP (line 26):**
  ```js
  {const dt=.05;G.time+=dt;G.dt=G.paused?0:dt;G.frame++;G.lights.length=0;
   if(!G.paused)for(const m of G.order)m.update&&m.update(dt);
   for(const k of ['people','tkwbase','tkwair','tkwnet'])G.mods[k]&&G.mods[k].prepare&&G.mods[k].prepare();}
  ```
  Reads/writes `G.time, G.dt, G.paused, G.frame, G.lights (array with .length), G.order (iterable of hook objects with .update), G.mods[name].prepare`. No `G.tick`, no GPU submit. Any prepare that assumes a frame in flight (e.g. writes into a Three `BufferAttribute` and sets `needsUpdate`) is fine; any that calls `renderer.*` or awaits is not.
- **TMODS:** `gpu,sky,post,mesh,fx,audio,i18n,people,guns,arms,ruins,touch,enui,enarms,net,tkwemb,tkw,tkwmap,tkwbase,tkwair,tkwnet,entkw,entkwair,entkwnet`. Module names `gpu, sky, post, mesh, fx, audio` are render modules; if the port renames/merges them (e.g. `three`, `scene`, `mat`), update TMODS and dev.html's list together.
- **open():** new browser context, `deviceScaleFactor: 1`, viewport 1280×720 (844×390 touch for heli/nuke page B), `addInitScript(SPY(seed))` (seeded `Math.random`, counts WebSocket/RTCDataChannel send sizes into `__n`), URL `http://127.0.0.1:${PORT}/source/dev.html?step&desktop&q=LOW&lang=..&netsig=ws://127.0.0.1:SP/peerjs&netice=none&mods=TMODS…`, `waitForFunction(G.ready||G.dead, 180000)`, snapshots `localStorage` right after boot.
  - **Seeded `Math.random`** is installed before any script: Three uses `Math.random` in `MathUtils.generateUUID` (every Object3D/Material/Texture). Harmless for determinism (the sequence is just consumed), but it shifts game-side random streams relative to today if Three objects are created between game random calls. Tests assert behaviour, not exact random values, so this is acceptable; just do not seed-dependent golden values.
- **Error filter (line 64):** `[...p.logs, ...G.errors.map(String)].filter(s => !/favicon|WebGPU|GPU|Autoplay|AudioContext/i.test(s))` — `p.logs` collects console `error` + `pageerror` only. So anything Three logs with `console.error` that does not contain "GPU"/"WebGPU" fails the test (e.g. `THREE.WebGLProgram: Shader Error`, `THREE.TSL: …`, `THREE.Renderer: .render() called before the backend is initialized`). Three's own WebGPU messages usually contain "WebGPU" and slip through — which also means real WebGPU errors are invisible to this test (and `G.err('[GPU] …')` from `uncapturederror` is also filtered).
- **Screenshots (line 67):** `p.screenshot` into SHOT dir inside try/catch, **no pixel assertions**. Names: `solo_syr_kill, lobby_room_ko/en, lobby_msg_ko/en, lobby_join_ko/en, game_tags_en, game_down_ko, game_hostpaused_ko, game_chips_ko, air_heli_touch_en, air_heli_ko, air_heli_fail_en/ko, air_heli_ok_en, air_nuke_touch_en, air_nuke_ok_en, lobby_relay_en`. These are page screenshots, so the 3D image comes from `#snap` (step readback), HUD from DOM.
- **`render(p, n=1)` (line 68):** `p.evaluate(n => G.test.run(n, .05).then(() => 1), n)`. Comment at line 314 "화면 위치 (G.project) 는 그린 뒤에 맞음": `render(B, 2)` is called before reading `#tkg` tag positions because `tkwnet.prepare → tagDraw()` uses `G.project`, and `G.cam.viewProj` is only refreshed by a real `G.tick` (`writeGlobals`). Port must keep: (a) `G.project(p) → [x, y, w]` in CSS px (via `innerWidth/innerHeight`), (b) matrices updated by `G.test.run`, (c) or better, make `G.project` compute from current `G.cam` on demand (then the extra render is harmless).
- **Render-adjacent CPU reads:** `G.people.ray(c.pos, d)` (lines ~340/345; capsule tests over `P._j`, requires `P._ok` set by `people.prepare/solve`), `G.tkwMap.solid/see/collide/ground` (SPOT helper; CPU collision, independent of GPU), `G.cam.pos/target` writes, `G.canvas` (line ~745 overrides `document.pointerLockElement` to return `G.canvas`), `G.keys`, `G.paused`, `G.desktop.pause/resume`, `G.tkwBase.dbg.*`, `G.tkwAir.dbg.{aimAt, fire, slot, S, PJ, FL, log}`, `G.tkwNet.*`, `G.net.*`, HUD DOM ids `#tkl #tkcard #tkg #tkd #tkn #tko #tbr #tbx #tke #tkac #tkaT #tkap #wh #tkc #tkw #tkt #ov`.
- **ends() invariants:** per page `__n.big === 0`, `G.tkwNet.D.snapMax ≤ 1100`, `inMax ≤ 64`, `localStorage` equal to post-boot snapshot (**renderer must not write localStorage after boot**; `skw_q` is only written by `G.gpu.pick`), errors empty.
- **Timing assumptions:** boot ≤ 180 s per page under SwiftShader (×2–6 pages in parallel); poll sleeps 60 ms; real-time network windows: join fail 28–45 s, relay join 6–20 s, leave/close < 3 s, relay rate 4–15.5 msg/s over a 3 s sleep, host-lost 4 s. These are wall-clock and independent of rendering *only because* step mode has no rAF. If a Three port keeps a rAF loop alive in step mode, or if `G.test.run` gets much slower (TSL node compile on first frame is heavy under SwiftShader: several seconds per material set), the net timing windows that overlap with `render()` calls can be missed. Pre-compile in `init` (`renderer.compileAsync(scene, camera)`) before `G.ready = true`.
- **Concurrency/memory:** up to ~6 pages (relay: H, O, F, F2, N, R), 5 in room, 4 in base/heli/nuke. Each page holds a SwiftShader device; Three WebGPURenderer + node material caches + vendored lib ≈ +50–150 MB per page. Fine on the dev box, keep `q=LOW` cheap (no shadows/bloom at tier 1).

### 2.6 `verify_nodlg.js`
- Pure Node: sha256 of story arrays (`mod_story.js` `G.STORY=[`, `mod_story2..5` `const SC=[`), row counts 66/48/56/36/88, `NARR/LAST/ME` consts, `mod_voice.js /*@voice-data*/` block, per-module counts of `say(`, `.voice.say(`, `ui.dl.innerHTML`, `ui.cap.textContent`, `ui.ttl.textContent` across **all `mod_*.js`** ≤ golden, plus an info list of new Hangul literals outside `mod_en*.js` (via git diff).
- Rendering-independent. Only two interactions with a port: new `mod_*.js` files (e.g. `mod_three.js`, `mod_tkwgfx.js`) are scanned and have golden 0, so they must not contain `say(` / `ui.dl.innerHTML` etc.; new Korean string literals in them are listed (info only). Do not name a renderer helper `say`.

### 2.7 Other `verify_*.js` (SKW, next week) — what they read
All use the same FLAGS + `dev.html?step&q=LOW`.
- STEP strings call `G.mods.people.prepare` (all), `coop/lobby.prepare` (verify_online), `touch.prepare` (verify_jump, verify_story5), `arms.prepare` (verify_arms), `voice.prepare` (verify_voice).
- `verify.js` line 17 quality sweep: `for q of ['HIGH','LOW','MEDIUM','HIGH'] { G.setQuality(q, 1); await G.test.run(2) }; G.dyn = .7; G.resize(); …` → `G.errors` must stay `[]`. Port: `setQuality` must rebuild render targets/shadow maps/post chain synchronously enough that the next `test.run` works, with no errors; legacy names HIGH/LOW/MEDIUM must map.
- `verify.js` realtime-loop test: no `?step`, retries up to 6 times for headless device loss, expects `G.frame > 20` → rAF loop must advance `G.frame` and survive/ignore device loss under `navigator.webdriver` (core `G.lost` ignores loss unless `?losttest`). With Three, `renderer.setAnimationLoop` or own rAF are both fine, but a device-lost inside Three's backend must not throw into the loop.
- `verify.js` line 36: launches with `--disable-gpu --disable-features=WebGPU` and expects `#fatal` text matching `/WebGPU/`. **Probe: in that config `navigator.gpu` is still defined, adapter is null, and WebGL2 is still available.** With a WebGL2 fallback the game would boot → test fails. Rewrite to `?nogpu` (force-all-backends-off) or add `--disable-webgl --disable-3d-apis`, and decide the new expected text ("WebGPU or WebGL2 …").
- `verify_story4` line 23: reads `#snap` canvas pixels at `G.project` positions (`sx = cv.width / innerWidth`) → `#snap` must remain a canvas whose pixel grid maps to CSS px via that ratio and that is filled by `G.test.run`.
- `verify_home`: snap = `G.test.run(2)` + screenshots. `verify_campaign`: `drawTick` calls `G.tick` and `G.test.run`, flags console warnings matching `/\[SKW\] GPU/`.
- **Warning sensitivity:** verify.js, home, story5, jump, diff, arms*, voice fail on any console `warning` except `/CONTEXT_LOST|404|Failed to load/`. Three r187 `console.warn`s seen in practice: `THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend.`, deprecation notes, `THREE.Texture: … not power of two`, `THREE.WebGLRenderer: … extension not supported`, TSL "Unrecognized" warnings. Fix with a single wrapper: during boot, set `THREE.setConsoleFunction?` (r16x+ has `THREE.setConsoleFunction`/`getConsoleFunction` in core `utils.js` — verify for r187) or monkey-patch `console.warn` filtering `/^THREE\./` into `G.diag`.

---

## 3. G.* render internals the tests read (core.js line refs)

| API | Where defined | Who reads it | Notes for port |
|---|---|---|---|
| `G.ready`, `G.dead` | core boot l.516 / fatal l.120 | every test, shot.js, iOS self-test | `G.ready = true` only after init hooks and (new) shader precompile. |
| `G.errors`, `G.err(msg)` | l.3 / l.69 (≤40 unique, `console.error('[SKW] …')`) | all tests | Keep `[GPU]` prefix for device errors (filtered by TKW test). Route Three errors here. |
| `G.test.run(n, dt) → Promise<G.errors>` | l.500–514 | all browser tests | ticks n times with fixed dt, then `snap()`. Must resolve only after readback finishes. |
| `G.test.snap()` / `canvas#snap` | l.500–514 | screenshots, verify_story4 pixels | `copyTextureToBuffer → mapAsync → putImageData`, BGRA swizzle, `#snap` inserted before `G.ui`, fixed fullscreen. Three: `readRenderTargetPixelsAsync` (returns RGBA, flip Y on WebGL2 backend, no swizzle on WebGPU RGBA8 target; padded rows on WebGPU need stride handling — Three handles it). |
| `G.test.tex` | `G.resize` l.351 (step only) | internal | Replace with a `RenderTarget(w, h)` sized `G.targets.w/h`. |
| `?step` | boot | all tests | no rAF, no watchdog, no timestamp queries, deterministic dt. Must also not call `renderer.setAnimationLoop`. |
| `G.tick(rawDt)` | l.455 | verify_campaign, test.run | Order: paused → dt 0, `timeK`, update hooks, writeGlobals (cam matrices), prepare, compute, shadow, opaque+sky, refract copy, water+transparent, post, timestamp. Three's `renderer.render()` is sync once `await renderer.init()` was done in boot; keep `G.tick` sync. |
| `G.order`, `G.mods`, `G.register(name, hooks, mode)` | core | STEP strings | hook names `update, prepare, compute, shadow, opaque, sky, water, transparent, onQuality, onResize, init`. Three port can leave GPU-pass hooks unused, but `update` + `prepare` semantics must hold. |
| `G.time, G.dt, G.frame, G.lights, G.paused, G.timeK, G.rawDt` | core | STEP strings, many modules | `G.lights` must stay an array (STEP does `.length = 0`). |
| `G.cam {pos, target, up, fov, near}`, `G.cam.view/proj/viewProj` | writeGlobals | tests write pos/target; tkwmap WGSL uses `g.viewProj` | Three camera must be driven from `G.cam` each tick (not the reverse). Reversed-Z infinite projection today; Three uses its own (r187 supports `reversedDepthBuffer`/logarithmic options) — `G.project` must use the same matrix Three renders with. |
| `G.project(p) → [x, y, w]` | l.431 | tkwnet tags, tkwair markers, tkwbase, verify_story4 | CSS px from `innerWidth/innerHeight`; `w` sign used for behind-camera culling. |
| `G.canvas` (#c), `G.ui` (#ui) | core | pointer lock, tests | Three must render into the existing `#c` (`new WebGPURenderer({canvas: G.canvas})`). |
| `G.Q` (`name, tier, level, msaa, lights, shadows, bloom, particles, …`) | `setQuality` l.380 | shot.js, tkwair fx counts, tkwmap, touch | Keep shape; values feed Three settings. |
| `G.TIERS`, `G.TIER_NAMES`, `G.PRESETS`, `G.tierOf`, `G.tierCap` | l.161–183 | gpu, touch, tkw settings | Legacy LOW=tier1 Very Low, MEDIUM=4, HIGH=7. `?q=LOW` forces manual. |
| `G.setQuality(name, manual)`, `G.qManual` | l.380 | verify.js, tkw settings, touch | Fires `onQuality`/`onResize`. |
| `G.resize()`, `G.dyn`, `G.targets {w, h, cw, ch, …}` | l.351 | shot.js, verify.js, gpu pill, people head LOD | `renderer.setSize(w, h, false)` + `setPixelRatio`; keep `G.targets.w/h` numbers. |
| `G.gpuInfo {name, vendor, tier, detN…}`, `G.gpu.pick/auto/detect`, `G.gpuMs`, `G.fps` | mod_gpu | shot.js, touch, self-test | `detect` today uses `adapter.info` + WebGL renderer string + WebGPU bench. Three: `renderer.backend.isWebGPUBackend`, adapter via `renderer.backend.adapter` (WebGPU) or `WEBGL_debug_renderer_info` (WebGL2). SwiftShader/fallback → tier 1. |
| `G.fatal(msg)`, `#fatal`, `G.gpuTips` | l.120 | verify.js, iOS self-test | Text must contain "WebGPU" (self-test + verify.js) unless tests are updated; tips mention "iOS / iPadOS 26 이상", Android 12+, Chrome/Edge/Safari 26/Firefox 141. |
| `G.lost`, `navigator.webdriver`, `?losttest`, `?nogpu`, `?q=`, `?dyn=0`, `?debug` | boot / gpu | tests | Keep all URL switches. |
| `G.people.ray/eye/muzzle/fpAt`, `P._j`, `P._ok`, PAL | mod_people l.745 / l.817 | TKW + SKW hit tests | Split `prepare` into CPU solve (always) + GPU upload (only when rendering). |
| `G.tkwMap.solid/see/collide/ground` | mod_tkwmap | TKW test SPOT | CPU; keep independent of mesh creation. |
| localStorage | gpu `skw_q` | ends() | Three must not persist anything (no caches in localStorage). |

---

## 4. Headless Chromium, SwiftShader, probe results

Installed: Playwright 1.63, Chromium 157.0.8103.78 (`/opt/pw-browsers/chromium-1243` + headless_shell). Page must be a secure context (http://127.0.0.1 OK, `data:` not OK → `navigator.gpu` undefined).

### 4.1 `probe/gpu.js` (capabilities)
- With test FLAGS: adapter OK, `info = google | swiftshader`, `isFallbackAdapter = true`, `timestamp-query` true, `maxTextureDimension2D 8192`, `maxColorAttachments 8`, `maxBindGroups 4`, `maxStorageBuffersPerShaderStage 10`, features incl. `float32-filterable`, `float32-blendable`, `rg11b10ufloat-renderable`, `texture-compression-bc/etc2/astc`, `subgroups`. Three WebGPURenderer's required features/limits are satisfied.
- WebGL2 in the same browser: available (ANGLE → Vulkan → SwiftShader), `EXT_color_buffer_float` true, `MAX_SAMPLES 4`. So Three's WebGL2 backend is testable headless too (`forceWebGL: true`).
- No flags: `navigator.gpu` exists, adapter null; WebGL2 true.
- verify.js no-WebGPU flags (`--disable-gpu --disable-features=WebGPU`): `navigator.gpu` **still defined**, adapter null, **WebGL2 still available**.
- `--enable-unsafe-swiftshader`: no difference.

### 4.2 `probe/comp.js` (compositing)
- After presenting a WebGPU canvas: `device.lost` → "destroyed Device was destroyed."; `queue.onSubmittedWorkDone()` rejects "A valid external Instance reference no longer exists". The WebGPU canvas is **not** in Playwright screenshots (page background shows).
- A WebGL2 canvas **is** composited and visible in screenshots (with and without rAF).
- Consequence: under the WebGPU backend, step mode must render to an offscreen target and read back (existing `#snap` approach); never let Three present to `#c` in step mode (do not call `renderer.render(scene, cam)` with the canvas as target in step; set `renderer.setRenderTarget(rt)` first and keep post-processing output into `rt`). Under the WebGL2 backend, a direct screenshot would work, but keep the same readback path for uniformity.
- CONTRACT.md §1 Testing (l.322–334) already documents: screenshots only with step, SwiftShader slow, `onSubmittedWorkDone` unreliable, errors must be `[]` across preset switches.

### 4.3 Three-specific headless concerns
- `await renderer.init()` must complete before `G.ready`; under SwiftShader WebGPU it is ~100–500 ms, but first-frame TSL → WGSL compile of every material can take seconds; precompile with `renderer.compileAsync`.
- Three's WebGPU backend uses `onSubmittedWorkDone` in some paths (e.g. `renderer.waitForGPU`, timestamp resolve). Avoid `waitForGPU`, disable `trackTimestamp` in step mode (core already skips timestamp queries in step).
- Device loss after present: Three r187 `backend.device.lost` handler logs `console.error('THREE.WebGPURenderer: Device Lost …')` (contains "WebGPU" → filtered by TKW test, but SKW tests and `G.err` would see it). Hook `renderer.onDeviceLost` and route to `G.lost` logic (ignore under `navigator.webdriver` unless `?losttest`).

---

## 5. What breaks if the renderer becomes Three.js r187 (three/webgpu, WebGL2 fallback, TSL)

Ordered by likelihood × impact.

1. **`prepare()` hooks called standalone** (STEP in every test). `mod_people.prepare` = `step()` + `solve()` (CPU skeleton) + `G.dev.queue.writeBuffer` (GPU). If the port moves skinning into Three `SkinnedMesh`/bones updated in `renderer.render` (`skeleton.update()` happens at render), `P._j` would no longer be filled without rendering → `G.people.ray` misses → hit tests fail. Keep the CPU solve producing `P._j`/`P._ok` in `prepare`, then copy into Three bone matrices / instance attributes.
2. **`G.dev` references.** Many modules call `G.dev.queue.writeBuffer` in `prepare`. If `G.dev` disappears, these throw in STEP. Every remaining `G.dev`/`G.layout`/`G.fmt`/`G.HDR` use in a TKW module must be ported, and nothing may be left that TMODS loads (the old `mod_sky/post/mesh/fx` would also need replacing in TMODS).
3. **Game logic inside `tkwnet.prepare` / `tkwair.prepare` / `tkwbase.prepare`.** Pause propagation (`G.paused = hostPaused || hostLost`, `tpause` broadcast), tag placement, wait UI, chips, down UI, audio pause. Port must not move these into a Three `onBeforeRender` or into the render path.
4. **Console output.** Three `console.warn` → SKW tests fail; Three `console.error` without "GPU" → TKW test fails. Install a console filter/forwarder before creating the renderer.
5. **Async renderer init vs sync boot/tick.** `G.boot` is already async (adapter request), so add `await renderer.init()` there. `G.tick` must stay sync; use `renderer.render` (sync after init) not `renderAsync`. `G.test.run` must await readback of the last frame only.
6. **`#snap` readback.** WebGPU row padding (256-byte alignment), RGBA vs BGRA, Y-flip on WebGL2. Use `renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h)` into a `Uint8ClampedArray`, flip if `renderer.backend.isWebGLBackend`. Keep the `#snap` element identity/position (`verify_story4` scale math).
7. **Quality switching** (`setQuality` HIGH/LOW/MEDIUM/HIGH + `G.resize`) must dispose/recreate shadow maps, post passes (`PostProcessing`/`RenderPipeline` in r187), MSAA (`samples` on RenderTarget; WebGL2 max 4 under SwiftShader) without errors and without leaking enough to OOM 6 SwiftShader pages.
8. **`G.project` freshness.** Today `viewProj` updates only in `G.tick`. If Three's `camera.updateMatrixWorld()` runs only inside `render()`, the same "render then read" rule applies. Better: compute from `G.cam` on demand.
9. **Hook order dev vs build** (2.3) — a Three scene module must not depend on `G.order` position.
10. **dev.html loader.** ES-module-only Three needs an IIFE vendor bundle (or dev.html rewrite). `srv.js` MIME additions needed only if `.mjs`/`.wasm`/binary assets are fetched.
11. **Seeded `Math.random`** consumed by Three UUIDs — harmless unless someone adds seed-exact asserts.
12. **localStorage** — Three does not write it; keep it that way (no `localStorage`-based shader cache).
13. **verify.js unsupported test** (next week) breaks with WebGL2 fallback (4.1).
14. **verify_nodlg** — only if new `mod_*.js` contain `say(` / `ui.*` dialogue writes.

Not broken by the port: `verify_nodlg` hashes; network/relay/`__n` checks; HUD DOM ids; CPU map collision; screenshots (no pixel asserts in TKW).

---

## 6. Exact API to preserve (contract for the Three core)

```
Lifecycle   G.boot()  G.ready  G.dead  G.fatal(msg)  #fatal (text contains "WebGPU" until tests change)  G.gpuTips
Errors      G.errors[]  G.err(msg)  ('[SKW]' console.error, ≤40 unique)  '[GPU] …' prefix for device errors  G.diag
Test        G.test.run(n, dt=1/30) -> Promise<G.errors>   G.test.snap()   canvas#snap (before G.ui, fixed fullscreen, CSS px ratio)
URL         ?step  ?q=<tier|LOW|MEDIUM|HIGH>  ?nogpu  ?losttest  ?dyn=0  ?debug  ?desktop  ?mods=  ?lang=
Loop        G.tick(rawDt)  G.time  G.dt  G.rawDt  G.timeK  G.frame  G.paused  G.fps  G.gpuMs  G.lights[]
Modules     G.register(name, hooks, mode)  G.mods  G.order  hooks: init update prepare onQuality onResize (+ draw hooks of the new core)
Camera      G.cam {pos, target, up, fov, near}  G.cam.viewProj  G.project(p) -> [x, y, w]
DOM         G.canvas (#c)  G.ui (#ui)  G.keys
Quality     G.Q {name, tier, level, msaa, lights, shadows, bloom, particles, …}  G.TIERS  G.TIER_NAMES  G.PRESETS  G.tierOf  G.tierCap
            G.setQuality(name, manual)  G.qManual  G.dyn  G.resize()  G.targets {w, h, cw, ch}
GPU info    G.gpuInfo {name, vendor, tier, …}  G.gpu.{pick, auto, detect, tier, classify, score}  localStorage 'skw_q' only via pick
Lost        G.lost handling: ignore under navigator.webdriver unless ?losttest
CPU queries G.people.{ray, eye, muzzle, fpAt} + P._j/P._ok filled by people.prepare()  G.tkwMap.{solid, see, collide, ground}
Standalone  G.mods.{people, tkwbase, tkwair, tkwnet, touch, arms, voice, coop, lobby}.prepare() callable with no frame, sync, no throw
Stubs       G.ocean {wake, ripple}  G.hazard  (no-op when absent)
Hygiene     no console.warn (SKW suite), no console.error without "GPU" (TKW suite), no localStorage writes after boot
```

---

## 7. Test/tool changes needed (and what can stay)

| Item | Change |
|---|---|
| `verify_tkw_online.js` | Ideally none. If render module names change, update TMODS (line ~30) and dev.html list. Optionally add a WebGL2 pass: rerun one section with `?gl=1` (new switch forcing `forceWebGL`) to cover the fallback; consider removing `WebGPU|GPU` from the error filter for that run so real backend errors are caught. |
| `verify_nodlg.js` | None. |
| `shot.js` | None if API kept; add `--gl` convenience mapping to the WebGL2 switch. |
| `srv.js` | Add `.mjs: text/javascript`, `.wasm: application/wasm`, `.glb: model/gltf-binary`, `.ktx2: image/ktx2`, `.bin: application/octet-stream` only if dev loads such files. |
| `dev.html` | Load vendored Three IIFE first (classic script); engine switch while SKW stays on old core (or `dev3.html`). Consider using the build's TKW module order when any tkw mod is present. |
| `stubs.js` | TKW: only `G.ocean/G.hazard` needed. SKW port: Three-shaped stubs or drop the WGSL stubs. |
| New tests (cheap, Node + Playwright) | (1) boot both backends (`forceWebGL` and WebGPU SwiftShader), `G.errors` empty, `#snap` non-uniform pixels; (2) quality sweep over all 10 tiers + `G.resize` + `G.dyn`; (3) STEP-only run asserts `G.people.ray` hits a known target with no `G.test.run`; (4) console spy: zero warn/error during boot + 60 frames; (5) build size gate: `third/index.html` and gz under budget (e.g. ≤ 12 MB gz). |
| SKW next week | verify.js unsupported test → `?nogpu` or `--disable-3d-apis`; expected text; story4 `#snap` pixel test stays valid if readback kept; warnings filter. |

---

## 8. App shells: how they load the game and what they require

### 8.1 Desktop (Electron 45.4.1)
- `desktop/main.js`: `GAME` from package.json `"game": "tkw"` or `--game=tkw`. Loads `app://skw/index.html`; `serveApp` special-cases `/index.html` (from memory: downloaded update in userData or bundled `app/index.html`), other paths from `app/` (so side files *are* possible on desktop, unlike iOS).
- Switches (l.206–211): `ignore-gpu-blocklist`, `enable-unsafe-webgpu`, Linux `enable-features=Vulkan`, `disable-renderer-backgrounding`. Scheme `app` privileged (standard, secure → WebGPU allowed). Harmless for Three; WebGL2 fallback works out of the box in Electron (bundled Chromium).
- Window 1280×720, min 960×540, fullscreen; `render-process-gone` → reload ≤ 2; permissions: pointerLock, fullscreen only.
- Auto-update: `T_GAME = 90000` ms timeout for `game.gz`, sources `third/update/` via raw.githubusercontent and github.io; `latest.json {version, label, file, sha256, size, minShell '1.0.0', date, game: 'tkw'}` made by `desktop/scripts/publish-update.js --tkw` (uses `build-story.js` → `source/build.js --tkw`, strips the clkky-opening script, `readFileSync(…, 'utf8')`). A much bigger game file risks the 90 s timeout on slow links.
- `desktop/preload.js`: `window.skwDesktop {quit, setFullscreen, isFullscreen, openExternal, version, gameVersion, label, platform, update{status, check, apply, onStatus}}` — no GPU logic. README-itch: "WebGPU 를 지원하는 GPU", Linux Vulkan driver.

### 8.2 Android (WebView)
- `app/build.gradle`: `minSdk 31` (comment "Android 12: WebGPU 가 여기부터"), `targetSdk 36`, `-Pgame=tkw` → `com.thirdkoreanwars.game`.
- `AndroidManifest.xml`: `<uses-feature android:name="android.hardware.vulkan.version" android:version="0x00401000" android:required="true"/>` (Vulkan 1.1 → Play Store filters out devices), `hardwareAccelerated`.
- `MainActivity`: WebView + `WebViewAssetLoader`, `START_URL = https://appassets.androidplatform.net/assets/index.html`, JS + DOM storage, media without gesture, `onRenderProcessGone` → recreate (3 in 30 s → notice), `Bridge.gpuStatus` → native notice (`gpu_none`/`gpu_noadapter`, "update Android System WebView" button).
- `scripts/android-shim.js` l.107–112: `if (!navigator.gpu) report('none'); else navigator.gpu.requestAdapter().then(a => { if (!a) report('noadapter') })` → **the native notice covers the game even if a WebGL2 fallback would run**. Must be changed to report only when both WebGPU and WebGL2 are unavailable (or let the game decide via `G.fatal`).
- `Updater.java` l.76: `MAX_JSON = 64*1024, MAX_GZ = 16 << 20, MAX_HTML = 32 << 20` (comment "게임은 1~2 MB"), `GAME_MS 90 s`; `gameHtml` reads whole HTML into a Java `String` and injects the shim (memory ×2–3 of HTML size). `prepare-assets.js` injects the shim after `<meta charset>`, adds `viewport-fit=cover`.
- WebGPU in Android WebView: Chrome/WebView 121+ on Android 12+ with Vulkan 1.1-capable GPUs (Adreno/Mali). WebGL2 works on essentially all Android 7+ WebViews.

### 8.3 iOS (WKWebView)
- `ios/project-tkw.yml`: `deploymentTarget: iOS "26.0"` (comment "WebGPU 가 iOS 26 부터 (Safari 26 · WKWebView)").
- `GameViewController`: WKWebView; `GameSchemeHandler` serves only `skw://game/` or `/index.html` from memory; **every other path 404** → no side files (assets, wasm, workers by URL) are possible; everything must be inside index.html (blob/data URLs OK).
- `webContentProcessDidTerminate` → reload (3 in 30 s → notice). `ios-shim.js` GPU check only logs (game shows its own notice).
- `Updater.swift` l.34: `maxJSON = 64 * 1024, maxGz = 16 << 20, maxHTML = 32 << 20`.
- Self-test (`SelfTest.swift` + `scripts/check-selftest.js`, CI on macOS runners): main run expects adapter → title screen (`G.ready`) else an "unsupported" fatal matching `/WebGPU|GPU/`; `nogpu` run (removes `navigator.gpu`) expects fatal containing "WebGPU" and tips containing "26". Records `G.Q.name`, `G.gpuInfo.name`, `G.errors`. GitHub macOS runners: `requestAdapter()` returns null (Paravirtual Metal device), so CI currently only proves the "no adapter" notice path. **With a WebGL2 fallback, both runs would boot to the title on WebGL2** → check-selftest expectations must change (expect `G.ready` with `G.gpuInfo.backend === 'webgl2'`), which is actually a stronger CI signal than today (the game would render in CI for the first time).
- WKWebView has WebGL2 since iOS 15; Lockdown Mode disables WebGPU (README) but WebGL generally remains.

### 8.4 CI
- `web.yml`, `desktop.yml`, `android.yml`, `ios.yml` all accept `game: skw|tkw`. None runs `verify_*`. `web.yml` rebuilds TKW and compares decompressed content with committed `third/index.html` → the vendored Three bundle and esbuild version must be deterministic (pin versions; vendor the IIFE file into the repo rather than fetching from npm in CI).
- Release notes text: "아이폰은 iOS 26 이상 Safari". READMEs: Android 12+, WebGPU GPU required; iOS 26+; desktop WebGPU GPU required.

---

## 9. Does a WebGL2 fallback widen support? Yes — and what must change to actually get it

| Platform | Today (WebGPU only) | With Three WebGL2 fallback | Required changes |
|---|---|---|---|
| iOS app | iOS/iPadOS 26+ (`deploymentTarget 26.0`) | iOS 15+ technically (WKWebView WebGL2); practical floor iOS 16/17 for perf and `DecompressionStream` (iOS 16.4+) | lower `deploymentTarget` (16.4 suggested because the self-extractor needs `DecompressionStream`), update self-test expectations, `G.gpuTips`, README, release notes. |
| iOS Safari (web) | 26+ | 16.4+ (DecompressionStream) | tips/README text. |
| Android app | Android 12+ (minSdk 31) and Vulkan 1.1 required (Play filter) | Android 8–11 WebView with WebGL2; devices without Vulkan 1.1 | `minSdk` down (e.g. 26), Vulkan `uses-feature required="false"` (or remove), android-shim `gpuStatus` only when WebGL2 also missing, strings. Note WebView updatability on old Android. |
| Desktop | GPUs/drivers on Chrome's WebGPU allow-list (Electron flags `ignore-gpu-blocklist` + `enable-unsafe-webgpu` already widen this) | Any GL ES 3.0-capable driver via ANGLE | `G.fatal` text, README-itch. |
| Browsers | Chrome/Edge 113+, Safari 26, Firefox 141 (Windows) | + Firefox all platforms, older Safari, most in-app browsers (KakaoTalk/Naver in-app often lack WebGPU) | `G.gpuTips`, in-app browser tip text. |

Caveats:
- Visual parity: TSL compiles to GLSL for WebGL2; compute shaders (TSL `compute()`) are **not supported on the WebGL2 backend** (r187 emulates some via transform feedback only for simple cases). Any GPU particles/water simulation must have a CPU or vertex-shader path for WebGL2, or be tier-gated off. Storage buffers/textures likewise. Timestamp queries become `EXT_disjoint_timer_query_webgl2` (often unavailable) → `G.gpuMs` may be 0.
- Tier mapping: WebGL2 backend should start at Very Low/Low and use the same auto-downgrade; SwiftShader/fallback → tier 1.
- Tests: add an explicit backend switch (e.g. `?gl=1` → `forceWebGL: true`) so both backends are covered headless (both work on SwiftShader per probe).

---

## 10. Risks and recommendations (for the Friday deadline, tests included)

1. Keep the contract in section 6 byte-compatible; write the Three core as a drop-in `core.js` replacement for TKW (or `core3.js` selected by dev.html/build.js for TKW only) so `verify_tkw_online.js` runs unchanged on day 1 of the port. Run it after every module port, not at the end (full run is long: several minutes with up to 6 SwiftShader pages).
2. Split every render module into "CPU state (prepare)" and "GPU sync (draw)"; STEP must never require the GPU part.
3. Vendor `three@0.187.x` as an IIFE (`three.webgpu` + `three/tsl` in one global, minified) under `source/vendor/`, include it first in both dev.html and build.js; pin the esbuild version used to make it. Check the license header is preserved (MIT).
4. Console guard at boot: forward `THREE.*` warn/error to `G.diag` (warn) / `G.err` (error with `[GPU]` prefix when backend-related).
5. Step mode: `RenderTarget` + `readRenderTargetPixelsAsync` → `#snap`; no `setAnimationLoop`; `trackTimestamp: false`; `compileAsync` before `G.ready`.
6. Device lost: `renderer.onDeviceLost = info => G.lost(info)` honoring `navigator.webdriver`/`?losttest`.
7. Asset budget: keep TKW single-file build ≤ ~12 MB gz / ≤ 30 MB HTML (installed shells cap 16 MB gz / 32 MB HTML; GitHub warns at 50 MB, rejects 100 MB; 90 s updater timeout). Use meshopt/quantized glTF embedded as base64 (no Draco/KTX2 WASM side files — iOS cannot serve them; decoders would have to be inlined as blob workers). If over budget: bump `minShell` in `publish-update.js` and ship new shells with higher caps.
8. If the WebGL2 fallback ships, change in one pass: core `G.fatal`/`G.gpuTips`, android-shim gpuStatus, Android `minSdk`/Vulkan feature, iOS deployment target + self-test, verify.js unsupported test, READMEs, release-note text. Otherwise the shells still block users the engine could serve.
9. Next week (SKW): same contract; additionally fix warning filters, verify.js unsupported test, verify_story4 pixel read (keep `#snap`), `G.mods.touch/arms/voice/coop/lobby.prepare` standalone.
