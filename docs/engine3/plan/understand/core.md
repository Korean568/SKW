# Engine core slice: what it does today and what a Three.js r187 port needs

Scope: `source/core.js` (606 lines), `mod_gpu.js` (218), `mod_post.js` (137), `mod_sky.js` (183), `mod_mesh.js` (202), `stubs.js`, `dev.html`, `template.html`, `shot.js` (+ `srv.js`), `build.js`, `clkky-opening.js`. Line numbers refer to the current branch `claude/vigilant-lovelace-4stusw`. `core.js` is the source of truth. Where it disagrees with CONTRACT.md, the doc is out of date. For example, the contract says "top 4 point lights" but the code uses up to 8, and it says "shadows HIGH only" but shadows run from tier 3 up.

Sizes for the TKW build (`--readable` build into the scratchpad): the readable source is 985 KB, made up of core 51.3, gpu 21.6, sky 12.5, post 9.6, mesh 14.4, fx 17.7, people 83.3, arms 68.1, ruins 55.4, tkwemb 114.5, tkwair 153.2 KB, and so on. The shipped `third/index.html` is 425,554 B: minified, gzipped, base64, self-extracting.

---

## 1. Boot and the fatal path

The order of execution:

1. **HTML shell**: `template.html`, described in §13.
2. **Unpack**: `build.js unpack()`, l.56-76. It fails before any game code runs when `DecompressionStream` is missing (`throw 0`) or the eval throws. In that case it writes its own `#fatal` page: language from `?lang`, `localStorage 'skw-lang'`, then `navigator.languages`; OS-specific tips; for code 0 the text "This browser cannot run the game … needs WebGPU".
3. **`core.js` top level**:
   - Builds `G`, `V3`, `M4`, `G.err`, the error box `#skwerr`, the global `error` and `unhandledrejection` handlers (benign errors and browser extensions are filtered, l.108-111), and `G.mode`. For TKW, `build.js` replaces the `?mode` line with `G.mode = 'story'`.
   - Defines `G.register`, `G.ui = #ui`, `G.el`, `G.css`, `G.fatal`, `G.gpuTips`, the tier tables, `G.env`, the WGSL string, `G.resize`, `G.setQuality`, `writeGlobals`, `G.tick`, `G.test` and `G.boot`.
   - Then every module file runs its top level and calls `G.register` in build order.
   - Finally, `build.js` appends `G.boot();`.
4. **`G.boot()`** (l.516-606):
   - `navigator.gpu` missing, or `?nogpu` → `G.fatal('WebGPU 를 사용할 수 없습니다', [secure-context hint] + G.gpuTips(), detail)` and return. `G.gpuTips()` (l.126-150) shows per-OS lines (iOS/iPadOS 26 Safari, Android 12 + Chrome, PC Chrome/Edge/Safari 26/Firefox 141 Windows), the in-app-browser hint and the hardware-acceleration hint. Inside the iOS app shell (`window.skwDesktop.platform==='ios'`) it shows app-only text.
   - `requestAdapter({powerPreference:'high-performance'})`, falling back to a plain `requestAdapter()`. `null` → fatal.
   - `requestDevice({requiredFeatures: ['timestamp-query'] when available})`. `uncapturederror` → `G.err('[GPU] …')`.
   - **Device lost.** `G.lost(why)` (l.531-549) is fed by `dev.lost` and by the watchdog. It ignores the event while the page is being hidden (`pagehide`) and under `navigator.webdriver` unless `?losttest`. Otherwise it shows `G.fatal('GPU 장치 연결이 끊어졌습니다')` and auto-reloads once; a second loss within 30 s gets no reload. The timestamp is kept in `sessionStorage.skw_r` and `history.state`. A page restored from the back/forward cache (`pageshow` persisted) reloads.
   - Canvas `#c` → `G.canvas`; `G.ctx = getContext('webgpu')`; `G.fmt = getPreferredCanvasFormat()` (usually `bgra8unorm`, so post applies gamma by hand); `configure({alphaMode:'opaque'})`.
   - Shared resources:
     - `G.globalsBuf`: 784 B uniform.
     - `G.bgl0`: six bindings, visible to vertex, fragment and compute.
     - Samplers: `G.shadowSamp` (compare `less`, linear), `G.linSamp` (linear, repeat), `G.clampSamp`.
     - Noise texture: 256² rgba8 white noise from `G.rng(7)`.
     - `G.dummyView` (1×1 rgba16f) and `G.dummyDepthView` (1×1 depth32f).
   - Keyboard: `G.keys[e.code]`. `Tab` and `Space` call `preventDefault`. `blur` clears the map.
   - `G.setEnv()` with defaults.
   - MSAA depth-resolve pipeline `G.pipeDR`: a fullscreen triangle that writes `frag_depth = textureLoad(msDepth, p, 0)`.
   - Timestamp query set `G.ts` (2 queries), except under `?step`.
   - `G.gpuInfo = await G.mods.gpu.detect(adapter, dev)`. A gpu module is mandatory; `stubs.js` supplies one in dev.
   - `G.setQuality(G.tierOf(?q) || G.gpuInfo.tier, !!?q)`.
   - `for m of G.order: await m.init()`, sequential and awaited. Then `G.ready = true`, `hook('onQuality', G.Q)`, `hook('onResize')`.
   - `resize` listener: under `?step` it calls `G.resize()` at once; otherwise it sets a flag that is handled once per rAF.
   - `?debug` shows the error box with adapter features and limits.
   - Under `?step` boot returns here: no loop, no watchdog.
   - **Watchdog** (l.589-595): every 2 s it checks `queue.onSubmittedWorkDone()` while the page is visible. More than 6 checks (12 s) once armed, or more than 30 checks (60 s) before the first answer or after `G.wdReset()`, → `G.lost('watchdog…')`. `G.wdReset` is called by `G.shader` (new module) and by `G.setQuality`.
   - **rAF loop** (l.597-604): `G.fps` is an EMA with α 0.06; the pending resize runs; `G.tick(min(raw, 0.05))`. Both are wrapped in try/catch → `G.err`.
   - Any exception during boot → `G.fatal('초기화 실패', …+tip, stack)`.
5. **`G.fatal(title, html, detail)`** (l.120-124) sets `G.dead = true`, which stops the loop, the tick and the error box. It writes `#fatal` with a Reload button, the detail in `<code>`, the first three errors and `G.diag()`: UA, GPU name, tier name, render size, canvas format, timestamp state, mode. CSS comes from `ensureCss()` (scrollable on short screens) plus the template's `#fatal` rules. English strings live in `mod_enui.js` l.38-56 (one Korean key → one English string). mod_i18n translates DOM text, and `G.L(ko, en)` is used directly in core.

## 2. Modules and hooks

`G.register(name, mod, mode)` (l.114) stores `G.mods[name] = mod` and pushes onto `G.order`. A module whose `mode` is not `G.mode` is skipped. `hook(h, ...a)` (l.349) calls `m[h](...a)` for every module in `G.order` that defines `h`. **There is no try/catch per hook.** An exception aborts the rest of the frame, so the encoder is never submitted, and the loop's catch reports it through `G.err`. Under `G.test.run` the exception propagates to the caller.

**TKW `G.order`** (build order; `guns`, `enui`, `enarms`, `entkw*` register nothing): gpu, sky, post, mesh, fx, audio, i18n, people, arms, ruins, net, tkwemb, tkw, tkwmap, tkwbase, tkwair, tkwnet, touch.

Who implements each hook in TKW (from the `G.register` blocks):

| hook | when (core.js) | TKW implementers |
|---|---|---|
| `init()` (may be async) | boot, after the first `setQuality` | gpu (pill), sky, post, mesh, fx, i18n, people, arms, ruins, net (empty), tkwemb, tkw, tkwmap, tkwbase, tkwair, tkwnet, touch |
| `onQuality(Q)` | after init, and on every `setQuality` once ready (targets already rebuilt) | gpu, sky, mesh, fx, people, ruins, tkwmap, tkwair |
| `onResize()` | after `onQuality`; on every resize; on every dynamic-resolution change (`G.resize()`) | sky, post, fx |
| `update(dt)` | start of tick, skipped while `G.paused` | gpu, sky, fx, audio (`G.sfx.tick`), arms, ruins, tkw, tkwmap, tkwbase, tkwair, tkwnet, touch |
| `prepare()` | after `writeGlobals()`; uploads per-frame buffers | mesh, fx, people (**also the CPU pose solve, see §15**), arms, ruins, tkwmap, tkwair, tkwnet, touch |
| `compute(enc)` | own passes on the frame encoder | sky (cloud buffer + cloud shadow map), fx (particle compute) |
| `shadow(pass)` | only when `Q.shadows`; depth-only, group 0 = `G.bg0s` | mesh, people, ruins |
| `opaque(pass)` | pass A (cleared) | mesh, people, ruins, tkwmap |
| `sky(pass)` | pass A, after opaque | sky |
| `water(pass)` | pass B (load) | **none in TKW** (ocean is naval-only) |
| `transparent(pass)` | pass B, after water | fx, ruins, tkwmap, tkwair (puff sprites) |
| `G.mods.post.run(enc, dstView)` | called directly, not as a hook; **required** | post |

Several modules issue raw WebGPU calls inside these hooks: people, ruins, tkwmap, fx and the tkwair puffs each own their pipelines (`G.shader`, `G.layout`, `G.dev.createRenderPipeline`, `p.setPipeline/draw`). Only tkwair's solid geometry and the arms glint go through the shared `G.draw` mesh path.

## 3. The frame: `G.tick(dt)` (l.455-497)

```
if G.paused: dt = 0                          (update hooks are skipped; rendering continues)
G.rawDt = dt; if 0 < G.timeK < 1: dt *= G.timeK   (slow motion; dialogue clocks use rawDt)
G.dt = dt; G.time += dt; G.frame++
hook update(dt)            → game writes G.cam, calls G.draw / G.addLight / G.fx…
writeGlobals()             → G.cam.view/proj/viewProj, shadowVP, light list decay/sort, uniform upload
hook prepare()
enc = createCommandEncoder
[timestamp 0: empty compute pass with timestampWrites]
hook compute(enc)
if Q.shadows: shadow pass (depth-only into G.shadowView, clear 1, compare 'less') → setBindGroup(0, G.bg0s) → hook shadow
PASS A: color T.sceneView (MSAA tex or hdr), clear (0,0,0,1); depth T.sceneDepthView clear 0 (reversed-Z)
        resolveTarget = hdrCopyView only when msaa && refract
        setBindGroup(0, G.bg0) → hook opaque → hook sky
if Q.refract: msaa ? depthResolve → depthCopyView : copyTextureToTexture hdr→hdrCopy, depth→depthCopy
PASS B: load colour and depth; resolveTarget = hdrView when msaa → hook water → hook transparent
if msaa: depthResolve(ms depth → T.depthView)
G.mods.post.run(enc, G.test.tex ? test view : ctx.getCurrentTexture().createView())
[timestamp 1 + resolveQuerySet + copy to readback, unless the previous readback is still busy]
queue.submit; async map → tsFeed(ms) → G.gpuMs (EMA 0.1). Values that are invalid, or constant for 120 frames, → G.tsOff(why)
```

Pass A depth is cleared to 0 and opaque pipelines use `greater`. The sky pipeline uses `equal` at z = 0 with no depth write, so it fills only pixels nothing else covered. Pass B is the transparent pass: depth test on, depth write off, premultiplied blending (`one`, `one-minus-src-alpha`), and no sorting across modules (fx, ruins, tkwmap, tkwair in that order).

## 4. Render targets, resize, MSAA, dynamic resolution

`G.HDR = 'rgba16float'`, `G.DEPTH = 'depth32float'` (l.153).

**`G.resize(quiet)`** (l.351-377):
- Canvas size: `cw = innerWidth × min(dpr, Q.dprCap)`, and `ch` likewise.
- Render scale: `s = min(Q.scale·G.dyn, sqrt(Q.maxPx/(cw·ch))·G.dyn, maxTex/cw, maxTex/ch)`. Then `T.w = round(cw·s) & ~1` (minimum 16), and `T.h` likewise.
- It destroys and recreates:
  - `T.hdr` (+ `hdrView`) and `T.depth` (+ `depthView`): single-sample, the post module's inputs.
  - `T.ms` and `T.msDepth` when `Q.msaa > 1` (4×), and `G.bgDR` (bind group for the depth resolve).
  - `T.hdrCopy` and `T.depthCopy` only when `Q.refract`. Otherwise those views point at the dummies.
  - `G.test.tex` (canvas size, `G.fmt`) under `?step`.
- `T.sceneView` and `T.sceneDepthView` point to the MSAA or single-sample attachments.
- `onResize` runs unless `quiet`.

**`G.targets`** = `{w, h, cw, ch, hdr, hdrView, depth, depthView, sceneView, sceneDepthView, ms, msDepth, hdrCopy(View), depthCopy(View)}`. In TKW only fx reads `depthCopyView` (soft particles; a 1×1 dummy on tiers 1-5), and only post reads `hdrView` and `depthView`. `T.h` is read by people (head LOD) and mesh (LOD). `shot.js` reports `G.targets.w/h`.

**`G.setQuality(name, manual)`** (l.380-396):
- `Q = G.tierOf(name) || Medium`. An automatic pick is capped at `G.tierCap`.
- Recreates the shadow texture: `min(Q.shadowRes, maxTex)`², depth32f.
- Redefines `G.bindGlobals()`, which builds `G.bg0` (with the shadow view) and `G.bg0s` (with the dummy depth, for the shadow pass). It is also called by `G.setCloudMap`. **Nobody may cache `G.bg0`.**
- Calls `G.resize(1)`, then `onQuality(Q)` and `onResize` when ready, then `G.wdReset()`.

**Dynamic resolution `G.dyn`** (0.5-1) is driven by `mod_gpu.update` (§7) and applied through `G.resize()`, which recreates every size-dependent target and calls `onResize` on all modules, every few seconds.

## 5. The globals uniform and shared WGSL (`G.WGSL`, l.228-337)

`G.shader(code, label, common=true)` prepends `G.WGSL` and reports compile errors as `[WGSL label] L<line − WGSL_LINES>`. `G.layout(...bgls)` returns `[G.bgl0, ...bgls]`. Each module's own bind groups start at group 1.

**Group 0:**

| binding | resource |
|---|---|
| 0 | `g: Globals` uniform |
| 1 | `shadowTex` (texture_depth_2d) |
| 2 | `shadowSamp` (sampler_comparison) |
| 3 | `noiseTex` (256² RGBA white noise, repeat) |
| 4 | `linSamp` (linear, repeat) |
| 5 | `cloudTex` (cloud shadow map: r = sunlight reaching the ground) |

**Globals layout** (`GF = Float32Array(196)`, written by `writeGlobals()` l.402-430):

| floats | WGSL field | content |
|---|---|---|
| 0-15 | `viewProj` | proj·view (reversed-Z, infinite far) |
| 16-31 | `invViewProj` | inverse(proj·view with translation removed): clip → **camera-relative** world; used only through `worldAt`/`viewRay` |
| 32-47 | `shadowVP` | world → shadow clip (standard z 0..1) |
| 48-51 | `cam` | camera pos xyz, w = `G.time` |
| 52-55 | `sun` | sun direction (surface → sun), **w = `Q.level` 0/1/2**, the coarse quality knob used by many shaders |
| 56-59 | `sunCol` | HDR sun rgb, w = shadows on 0/1 |
| 60-63 | `res` | render w, h, 1/w, 1/h |
| 64-67 | `fog` | fogDen (/m), cloud 0..1, haze 0..1, sea 0..1 |
| 68-71 | `wind` | sin(windDir), cos(windDir), windSpd, **w = indoor 0..1** |
| 72-75 | `misc` | near, dt, frame, exposure |
| 76-123 | `waves[12]` | 6 Gerstner waves × (dirx, dirz, amplitude, k \| ω, Q, phase, 0) |
| 124-187 | `lights[16]` | 8 point lights × (pos, radius \| rgb·intensity·(life/max)², 0); only the first `Q.lights` are filled |
| 188-191 | `cmap` | cloud map centre x, z, 1/size, on |
| 192-195 | `qual` | tier 1..10, PCF radius, light count, (tier−1)/9 |

**Shared WGSL helpers** (do not redefine these names), with their TKW users:

| helper | what it does | used by |
|---|---|---|
| `vsFull`, `FSOut` | fullscreen triangle at z = 0 (far plane); uv with y pointing down | sky, post |
| `hash21`, `hash33`, `vnoise`, `fbm` | value noise | ruins, sky, mesh |
| `worldAt(uv, depth)`, `viewRay(uv)` | reconstruct a world point or a view ray from reversed-Z depth | sky, post |
| `skyBase(rd)` | analytic atmosphere colour (zenith/horizon from sun height, warm sun lobes, haze): sky, reflections, ambient and fog colour | sky, mesh, fx, ruins, tkwair |
| `fogAt(col, P)` | **the last step of every lit shader**: per-channel extinction (r .8, g 1, b 1.3) with fogDen·(1+2·haze), height falloff (1200 m scale height, camera-height term), in-scatter = `skyBase` of a flattened direction; NaN → 0 by bit test, clamp 40 | sky, mesh, fx, people, ruins, tkwmap, tkwair |
| `shadowAt(P, N)` | normal offset 0.3 m, bias 0.0005, PCF (2r+1)² with r = `qual.y` (1 or 2), fades over the outer 6% of the map | mesh, fx, ruins |
| `cloudVis(P)` | cloud-shadow map lookup; blends toward the average 1−0.45·cloud when the sun is low | mesh, fx, ruins |
| `sunAt(P, N)` | shadow × cloud; returns 0 indoors when there is no shadow map | people |
| `ambAt(N)` | sky-hemisphere ambient, 12% when indoor | people, ruins, tkwmap |
| `gerstner(xz, t)` | matches `G.waveAt` | mesh, fx |
| `pointLights(P, N)` | Σ rgb·(1−d/r)²·N·L over `qual.z` lights, no shadows | mesh, people, ruins, tkwmap |

## 6. Camera, projection, maths conventions, `G.project`

- **Units and axes**: metres, +Y up, right-handed. **Model forward is +Z, up +Y, +X = left (port).** `M4.trs(p, yaw, pitch, roll, s)` = T·Ry·Rx(−pitch)·Rz·S (l.56-62); `M4.fromDir(p, d, roll, s)`; `M4.point`; `M4.mul`; `M4.invert`; `M4.lookAt` (view matrix, the camera looks down −Z like a GL camera). Matrices are column-major `Float32Array(16)`, the same layout as three.js `Matrix4.fromArray`.
- **`G.cam = {pos, target, up, fov (vertical, radians), near}`** (l.399). The game writes these fields every frame. `writeGlobals` derives `G.cam.view`, `G.cam.proj` and `G.cam.viewProj` **after the update hooks**. Readers of the derived matrices: mesh culling (`viewProj`), mesh LOD (`proj[5]`), post's back-light exposure (`view[2,6,10]`, the camera forward).
- **`M4.persp`** (l.24) is **reversed-Z with an infinite far plane**: clip z = near and w = −z_view, so ndc z = near/distance. Depth is cleared to 0 and compared with `greater`. View distance = `g.misc.x / depth`; post uses this. Aspect = `T.w/T.h`. Near-plane values in TKW: 0.08 m (base, first person), 0.1 (air default), 0.3 (home), 0.05 (guns preview). Scene extents run from tens of metres up to about 26 km: nuke flash light radius 26000, sites drawn up to 12 km, the sky's far ground ray up to 400 km.
- **`G.project(p)`** (l.431-435) → `[cssX, cssY, w]` using `G.cam.viewProj` together with `innerWidth/innerHeight`. `w ≤ 0` means the point is behind the camera; w is the view distance. When it is called from `update` it uses the previous frame's matrix (harmless one-frame lag). TKW callers:
  - `mod_arms.js:745`: floor weapon labels.
  - `mod_tkwbase.js:101`: markers.
  - `mod_tkwair.js:518`, `:1175`, `:1176`: edge arrow, ground target, bomb-release reticle.
  - `mod_tkwnet.js:199`: call-sign tags.
  - SKW uses it in another 13 places (story*, fps, coop, hazard, game).
- **Shadow framing**: `G.shadowFocus` (world point) and `G.shadowRange` (half-extent in metres). TKW writers:
  - tkw home: 0,0,0 / 80
  - tkwbase: player / 60
  - tkwair: 40 / 14 / 45 / 950 near the nuke base
  - guns preview: [0,50,0] / 4

## 7. Environment, sun, lights, cloud map

- **`G.env`** (l.197) = `{indoor, sunAz, sunEl (degrees), cloud, haze, sea, windDir, windSpd, fogDen, exposure}`, plus the optional `cloudBase` and `cloudTop` read by sky. `G.setEnv(patch)` (l.200) merges the patch, then:
  - computes `G.sun.dir` from azimuth and elevation;
  - computes `G.sun.col`, which gets warmer when the sun is low and is ×0 once the sun is more than 2° below the horizon (so TKW's night base has no sun light);
  - rebuilds `G.waves`, which are all 0 when `sea: 0`.
- **TKW environment presets**:

  | scene | sunEl | sunAz | cloud | cloudBase / Top | haze | fogDen | exposure | other |
  |---|---|---|---|---|---|---|---|---|
  | tkwmap, night base and home (`mod_tkwmap.js:487`) | −9 | 200 | .25 | default | .25 | 1/1400 | 2.6 | |
  | heli (`mod_tkwair.js:646`) | 30 | — | .42 | 1500 / 3300 | — | 1/8500 | — | |
  | nuke, dawn (`:961`) | 5 | — | .32 | 3400 / 5400 | .5 | 1/14000 | 1.08 | |
  | ruins (`RU.ENV`) | 8 | — | .85 | 900 / 2600 | — | 1/1100 | 1.15 | |

  tkwair saves and restores `G.env`, the camera fov/near/up and the shadow focus (l.604, l.620).
- **Point lights**: `G.addLight(pos, rgb, intensity=30, radius=400, life=.4)` pushes onto `G.lights`. Each frame `writeGlobals` decrements `life` by dt, drops dead lights, sorts by intensity·life/max, and uploads the first `Q.lights` (2..8) with fade (life/max)².
  - TKW callers: fx bursts, arms (muzzle flashes, M134, rockets, fires), tkwbase (muzzles, darts), tkwair (8 calls: muzzles, explosions, flares, nuke flash 70 @ 26 km), tkwnet (remote muzzles), ruins.
  - **tkwmap writes `G.lights` directly**: persistent lamps, spotlight hits and moonlight tagged `tkw:1` with life 10, replaced every frame (`mod_tkwmap.js:499-503`).
  - ruins truncates `G.lights.length` back after its temporary push.
  - The online test's STEP does `G.lights.length = 0`.
- **Cloud shadow map**: `G.cloudMap {view, x, z, size}` and `G.setCloudMap(view, size)` rebuild group 0. The sky module owns it and texel-snaps the centre to the camera.

## 8. Shadow map

- **Projection** (`writeGlobals` l.408-415): orthographic along the sun, half-extent `R = shadowRange × Q.shadowDist` (1, 1.25 or 1.5), depth from 1 to 900 m, eye = focus + sunDir·450. Up is [0,0,1] when the sun is near the zenith. The focus is snapped to whole texels in light space, which prevents shimmer.
- **Texture**: `Q.shadowRes`² depth32f (0 / 1024 … 8192; capped at 4096 on mobile by touch), one cascade, no cascades.
- **Casters** render in the `shadow` hook (mesh, people, ruins), each with its own `vsS` and slope-scale bias.
- **Receivers** call `shadowAt`, `sunAt` or `cloudVis`.
- The shadow pass also runs at night (TKW base, where sun colour is 0). That is wasted work.

## 9. The 10 tiers (`G.TIERS`, l.154-182) and mod_gpu

`G.TIER_NAMES = ['Very Low','Low','Medium Low','Medium','Medium High','Medium Super','High','Super','Max','Ultra']`. Each tier object has `{name, tier 1..10, level (0: t1-2, 1: t3-5, 2: t6-10), scale, dprCap, maxPx, msaa, shadowRes, pcf, shadowDist, cloudSteps, cloudDiv, cloudMap, bloomLv, particles, lights, aniso, ocean, refract, clouds (= level), bloom (bloomLv > 0), shadows (shadowRes > 0)}`. Outside story mode, tiers below 5 have no shadows; TKW is story mode.

| t | scale | dprCap | maxPx | msaa | shadowRes | pcf | shDist | cloudSteps | cloudDiv | cloudMap | bloomLv | particles | lights | aniso | refract |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | .75 | 1 | 1.4e6 | 1 | 0 | 0 | 1 | 10 | 4 | 0 | 0 | 300 | 2 | 1 | 0 |
| 2 | .8 | 1 | 1.5e6 | 1 | 0 | 0 | 1 | 14 | 3 | 0 | 3 | 800 | 3 | 2 | 0 |
| 3 | .9 | 1.25 | 2e6 | 4 | 1024 | 1 | 1 | 18 | 3 | 256 | 4 | 2000 | 4 | 4 | 0 |
| 4 | 1 | 1.5 | 2.4e6 | 4 | 2048 | 1 | 1 | 22 | 3 | 256 | 5 | 3000 | 4 | 4 | 0 |
| 5 | 1 | 1.75 | 3e6 | 4 | 2048 | 1 | 1 | 28 | 2.5 | 256 | 5 | 4500 | 4 | 8 | 0 |
| 6 | 1 | 2 | 3.6e6 | 4 | 3072 | 1 | 1 | 36 | 2 | 512 | 6 | 7000 | 5 | 8 | 1 |
| 7 | 1 | 2 | 4.2e6 | 4 | 4096 | 1 | 1 | 48 | 2 | 512 | 6 | 12000 | 6 | 8 | 1 |
| 8 | 1.15 | 2 | 5.6e6 | 4 | 4096 | 2 | 1 | 56 | 2 | 512 | 7 | 16000 | 6 | 16 | 1 |
| 9 | 1.3 | 2 | 7.4e6 | 4 | 6144 | 2 | 1.25 | 64 | 2 | 768 | 7 | 20000 | 8 | 16 | 1 |
| 10 | 1.5 | 2 | 10e6 | 4 | 8192 | 2 | 1.5 | 72 | 1.5 | 1024 | 8 | 24000 | 8 | 16 | 1 |

Notes on the table:
- `aniso` and `ocean` are unused in TKW.
- **mod_touch** changes the table at load time on touch devices and in the Android/iOS apps (`mod_touch.js:23-38`): `dprCap` clamped to 1.5–2, `maxPx` capped at 0.52–2.9 M, `shadowRes` ≤ 4096, `G.tierCap = 4`. It also wraps `gpu.detect` so that mobile GPUs start at tier 1, and from l.382-391 it raises the automatic tier one step after 20 s of headroom.

**Tier API**:
- `G.PRESETS[name]`, with the legacy aliases LOW → t1, MEDIUM → t4, HIGH → t7.
- `G.tierOf(7 | '7' | 'ultra' | 'medium_high' | 'LOW' …)`.
- `G.tierCap` (cap for automatic picks).
- `G.qManual`.
- TKW's settings menu (`mod_tkw.js:204`, `QL` = 자동 '', 낮음 Low, 보통 Medium, 높음 High, 최고 Max) → `G.gpu.pick(q)`, saved in `localStorage 'tkw-cfg'`.

**mod_gpu**:

- **`detect(adapter, dev)`** (l.126-155):
  - GPU name from `adapter.info`, plus a WebGL probe (`glName()` l.63-72) that creates a WebGL context, reads `UNMASKED_RENDERER_WEBGL`, then calls `loseContext`. On Firefox the reported name ends in "or similar" (`glSim`), and such names are distrusted.
  - `score(name)` uses lookup tables (NV, NVL, AMD, AMDM, AMDI, ARC, APPLE; Time Spy/1000) → `tierOfScore` with 9 card boundaries (`BOUNDS`).
  - **`bench(dev)`** (l.74-112) is a raw WebGPU benchmark: a compute pass over 262k vec4 plus a fragment pass on 1024² rgba16f, calibrated to about 20 ms and measured over 10 frames via `mapAsync`, giving score = 16/ms.
  - Final tier: by name. If the name is unknown, the benchmark tier capped at 7. If the benchmark is less than ¼ of the name score, the geometric mean of the two. Unknown Macs cap at 4, mobile Apple at 1, software renderers at 1.
  - Returns `{name, vendor, arch, tier (name), tierN, detN, nameTier/benchTier (legacy names), nameTierN, benchTierN, nameScore, benchScore, benchMs, benchFrames, benchScale, apple?, mobile?}`.
- **`init()`**: the **performance pill `#perf`**, a child of `#ui` positioned at the top right (`right:12px; top:12px`) with `pointer-events:auto`.
  - Collapsed line: `<i>GPU name</i><b class=t{level}>Tier</b> · N FPS`.
  - Hovering or clicking `.op` opens the detail panel: name tier, benchmark tier and ms, a status line `tier/10 · 수동|자동(↓↑) · WxH (dyn%) · MSAA4 · GPU x ms · ≤cap fps`, and buttons 자동 plus the 10 tiers.
  - **F2** cycles Auto → Very Low → … → Ultra → Auto.
  - It restores a manual pick from `localStorage 'skw_q'` unless `?q` is set.
  - Touch CSS override: `mod_touch.js:319`.
- **`pick(q)`**: stores the pick and resets the controller; '' returns to the detected tier.
- **`update(dt)`** (l.182-216), the dynamic-resolution controller. It runs once per second while visible; it is disabled under `?step` and `?dyn=0`.
  - With GPU timing (`G.gpuMs > 0`): `k = clamp(sqrt(11.7/gpuMs), .75, 1.15)` when outside 9.8–13.6 ms. Timer values that disagree with the frame time for 5 s → `G.tsOff`.
  - Without GPU timing it uses FPS. It lowers ×0.9 when below 87% of target, and probes ×1.08 upward. When lowering does not raise FPS by 8%, it treats the limit as a frame cap or a CPU bound: it restores the scale, adopts that FPS as the target and holds for 10 s. `nores` is set when below 26 fps and resolution does not help.
  - `G.dyn = clamp(dyn·k, .5, 1)` → `G.resize()` when the change exceeds 3%.
  - **Automatic downgrade**: in auto mode, 4 s below 47% of target with dyn < .56, or `nores`, → `setQuality(tier−1)`. It never upgrades automatically except the touch rule above.
  - Pill text refreshes at 4 Hz.
- **`G.gpu` API**: `{classify, score, tierOfScore, TIERS, BOUNDS, LEGACY, fpsTarget, pick, auto, tier, detected}`.

## 10. mod_mesh: the shared instanced mesh pipeline (`G.addMesh` / `G.draw`)

- **`G.addMesh(name, Float32Array verts, meta={})`** (l.7-12):
  - Non-indexed triangle list, CCW = front. **10 floats per vertex: pos3, normal3, rgb3, mat1** (40-byte stride).
  - Stores `G.meshes[name] = {verts, count, lod (meta.lod or count; a vertex-count prefix used as the LOD), q (instance queue), n, r (bounding radius from the origin), c, f}` and `G.modelData[name] = {verts, ...meta}`.
  - Replacing a mesh destroys the old vertex buffer. The GPU vertex buffer is created lazily at the first visible draw.
- **`G.draw(name, mat4, tint)`** (l.13-18) is immediate mode. It appends 20 floats (16 matrix + tint rgb + heat) to that mesh's queue. Default tint is [1,1,1,0]; when `tint` is given, missing entries become 0. **It must be called every frame**, in `update` or in a `prepare` that runs before mesh's own `prepare`. The queue is cleared at the end of mesh `prepare`.
- **`prepare()`** (l.180-198) culls each instance's bounding sphere (r × matrix scale) against the clip-space X/Y planes only, with no near/far test. It does this twice: for the camera (`G.cam.viewProj`) and for the shadow (`G.shadowVP`). Survivors are packed into one shared instance buffer `M.ib` (80-byte stride): [camera-visible instances of all meshes][shadow-visible instances of all meshes]. LOD: on MSAA-1 tiers, when the nearest instance covers more than 0.3 m per pixel, only the first `lod` vertices are drawn. No TKW mesh sets `meta.lod`.
- **Draw**: one instanced `draw(count, instances, 0, firstInstance)` per mesh per pass.
- **Pipelines**:
  - main: `vs/fs`, cull back, depth `greater` with write, cached per MSAA count `M.P[n]` (rebuilt in `onQuality`);
  - shadow: `vsS` (`shadowVP·M·p`, z −= 0.0006), cull none, `less`, slope bias 2.5, clamp 0.004.
- **Vertex inputs**: loc 0 p, 1 n, 2 c, 3 m; instance loc 4-7 matrix columns, loc 8 tint. The vertex shader computes per-vertex ambient (sky hemisphere via `skyBase` + a sea-bounce tint + a floor term) and passes model-space position and model `n.y` (`i.o`).
- **Fragment material by `mat`** (`fs` l.40-97):

  | mat | treatment |
  |---|---|
  | ≥ 2 | **emissive**, colour·(mat−1), ×3 at night |
  | 0 to < 2 | **"ship steel"** (naval heritage): gloss = mat; a fake side curvature on the normal; wet lower part; HQ tiers (level ≥ 1) add procedural plate panels, warp, rust streaks and salt from `noiseTex` with derivative-based fading; LOW adds a deck-strip fix |
  | −1.5 to < 0 (i.e. −1) | **procedural terrain**: vertex colour r = relative altitude and g = baked valley AO; albedo comes from noise (rock, forest, grass, dry grass, beach); ridge-noise bump; self-shadow `sf`; extra haze for distant islands |
  | ≤ −1.5 (TKW uses −2) | **matte prop**: albedo = vertex colour, gloss 0 |

  Common to all lit materials:
  - A **waterline "wet band"**: `y` = world y minus Gerstner when below 6 m; everything within roughly 1.2–3 m of y = 0 darkens. This is naval-specific and also affects TKW props near y = 0.
  - Lighting: `shadowAt × mix(.35, 1, cloudVis) × sf`; Blinn-Phong with Schlick (spec power 6+420·gloss²) plus broad gloss; `pointLights` diffuse plus a reflected term; a back-rim term; on HQ tiers a `skyBase` reflection mix.
  - **Heat**: tint.a → noise-modulated orange-white glow.
  - The final colour goes through `fogAt`.
- **Built-in terrain**: `init` builds `island0` (R 600, H 185, 120² grid) and `island1` (R 250, lighthouse) on the CPU. They are naval assets and **are built but never drawn in TKW**: CPU time wasted at boot.
- **Who calls the shared mesh path** (all modules):

  | module | `G.addMesh` sites | `G.draw` sites | meshes |
  |---|---|---|---|
  | **mod_tkwair** | 1 (`mk()` l.49) | 1 (`draw` wrapper l.456, 26 call sites, suppressed by `noDraw` during `sim()`) | **29 meshes**: `tka_kh/kr/ktr` (player heli body, rotor, tail rotor), `tka_g/gb` (M134 body, barrels), `tka_man`, `tka_nka(+r,t)`, `tka_nkt(+r,t)`, `tka_cna(+r,t)`, `tka_cnt(+r,t)` (four enemy helis with rotors), `tka_rk`, `tka_land`, `tka_bmb`, `tka_bdl/bdr`, `tka_bomb`, `tka_aa`, `tka_sl`, `tka_msl`, `tka_fl`, `tka_base`. Mats used: −2, −1, 0.3–0.4 and emissive |
  | **mod_arms** | 1 (`'wglint'`, an emissive mat 2 star) | 1 (l.759, floor-weapon glint, scale from distance) | |
  | mod_mesh | 1 (islands) | — | |

  people, ruins, tkwmap and tkwbase do not use `G.draw`. In SKW (next week), `G.draw` appears in mod_game (8) and mod_story3 (6, plus 4 `addMesh`), and mod_models has 1 `addMesh`. `G.modelData` is not read by any TKW module. Note that **one tkwair mesh mixes several mat values**, so material parameters must stay per vertex.

## 11. mod_sky

- **Group 1**: `cl` (low-res cloud buffer), `vol` (64³ r8 tiling 3D Worley fBm, generated on the CPU in `noise3()`, about 21 M distance tests at init), and uniform `cu` = (cloudBase m, thickness m, story flag 1, steps `Q.cloudSteps`).
  - `cu` defaults: base 1000 (story), top = base + 2000. TKW overrides them via `env.cloudBase` and `env.cloudTop`.
  - Shared helpers: `dens(p, fine)` (cloud density with wind drift `wind.xy·windSpd·time·4`), `above()`, `low()`, `sunc()`, `amb()`.
- **`compute(enc)`**:
  1. **VOL `fs`** draws into `ct`, sized to the render size ÷ `Q.cloudDiv` (4 → 1.5), using `G.bg0`. It ray-marches the cloud slab with N = `Q.cloudSteps` (10–72) steps: uniform steps from below, distance-proportional inside or above, a static 2×2 jitter, and up to 2 or 4 sun taps for optical depth. Lighting: dual-lobe HG phase, multiple-scattering approximation, powder term, height-based top/bottom tint, aerial fade, silver lining. Output: premultiplied rgb + alpha. It returns early when `fog.y` (cloud) is ≤ 0.
  2. **`fm`** writes the **cloud shadow map** (`Q.cloudMap`², 0 on tiers 1–2): 8 density samples along the sun direction, from the ground or from the camera height, written as transmittance. It uses its own group 0 `this.b0` (dummy cloud texture, to avoid a read/write hazard). Registered with `G.setCloudMap(view)`. `update()` snaps the centre to the camera.
- **`sky(pass)`**: the **SKY `fs`** pipeline is rebuilt per MSAA count, `depthCompare 'equal'` at depth 0. Inputs: `viewRay`. Layers: `skyBase` + haze band (blue by day, rose at dusk); below the horizon in story mode, a procedural far ground (hills, fields and forest from the 3D noise, slope shading, cloud shadows, `fogAt` transmittance); stars at night; sun halo; cirrus at 9 km; volumetric cumulus composited from `cl` (4-tap tent + full-res erosion); an anti-aliased sun disc attenuated by cloud transmittance.
- No sky module in TKW writes depth. The far plane is "infinite" and sky pixels keep depth 0.

## 12. mod_post (`G.mods.post.run`)

- **Group 1**: `src`, `blm` (bloom mip chain), `smp` (`G.clampSamp`), uniform `u` = (exposure, bloom on, shaft strength, upscale mode), `dep` (`T.depthView`, reversed-Z), `shf` (shaft buffer).
- **`onResize`**: n = bloom ? min(`Q.bloomLv`, log2 h) : 0. One half-resolution rgba16f texture with n mips; two quarter-resolution shaft textures.
- **`run(enc, dst)`** (l.124-135), six fullscreen passes. `pass()` binds `G.bg0` plus its own group.
  1. `fd` downsample ×n (5-tap box with Karis weighting on the first level).
  2. When bloom is on: `fm` sun-shaft mask (bright sky pixels where depth is 0, weighted toward the sun direction), then `fr` and `fq`, two radial blurs toward the sun (4+12·level and 8 samples).
  3. `fu` upsample, a tent filter alpha-blended upward (.62+.04·level).
  4. **`fc` composite → `G.fmt` at canvas size**:
     - Resampling depends on `u.w`. Render smaller than the canvas → Catmull-Rom 5-tap + an edge-directed blend (a cheap AA). Supersampled (tiers 8–10) → 4-tap box downsample. Same size → a 4-neighbour sharpen on level ≥ 1.
     - Shafts × a scattering term from depth distance.
     - Bloom veil + bright-source bloom.
     - Local exposure from bloom mip 4.
     - Vignette, highlight desaturation, long shoulder, **ACES fit (Narkowicz)**, split tone (cool shadows, warm highlights), S-curve.
     - Manual gamma `pow(1/2.2)` when the canvas format is not sRGB.
     - TPDF dither.
     - NaN and Inf are clamped by bit test.
- **Exposure**: `U[0] = env.exposure·.345·(1+2·flash)·(1+.6·lowSun²)·(1 − (.2 | .32)·backlit⁴)`. `G.post.flash(v)` is an exposure kick that decays at 12/s; no TKW module calls it.
- **Anti-aliasing**: MSAA 4× on tiers 3+ plus the edge-aware upscale. No TAA, FXAA, SSAO or SSR.

## 13. HTML shell, opening, canvas

- **`template.html`** (24 lines), in order:
  1. `<head>` begins with `<script src="clkky-opening.js" data-game="skw" data-skip="any" data-skip-if="step">`. For TKW, `build.js` l.120-125 rewrites this to `../clkky-opening.js` with `data-game="tkw"` and also replaces the title and SVG icon.
  2. Viewport meta: no zoom, `viewport-fit=cover`.
  3. CSS: `html,body` overflow hidden on `#05080c`; `#c` (`position:fixed; inset:0; 100%×100%`); `#ui` (fixed overlay, `pointer-events:none`, root of all HUD via `G.el`); `#fatal` styles.
  4. `<body><canvas id="c"></canvas><div id="ui"></div><script>/*__CODE__*/</script>`.
- **Canvas**: the canvas backing size is set by `G.resize`. Pointer lock and clicks use **`G.canvas`** (arms, tkw, tkwbase, tkwair, touch). mod_touch fakes `document.pointerLockElement` to return `G.canvas`, so the renderer must keep drawing into `#c`. Under `?step`, `G.test.snap` inserts `<canvas id="snap">` before `#ui`.
- **`clkky-opening.js`** (72 KB, generated elsewhere; do not edit): the studio intro runs inside a full-screen **iframe** (z 2147483647) that loads **three r128 from cdnjs**. It plays once per tab per game (`sessionStorage 'clkky-opening:tkw'`) and is skipped under `?step`, under `navigator.webdriver`, or when three fails to load (12 s or 60 s watchdog). With `data-skip=any`, any key or click skips it. **The Electron, Android and iOS apps strip it** (`desktop/scripts/build-story.js` l.22-23, `OPENING_TKW`). Being isolated in an iframe, it cannot conflict with an embedded three r187.

## 14. Build: `build.js` (142 lines)

1. **Module list**: `--tkw` → `TKW` = `gpu sky post mesh fx audio i18n people guns arms ruins net tkwemb tkw tkwmap tkwbase tkwair tkwnet touch enui enarms entkw entkwair entkwnet`. Missing files are skipped.
2. **Concatenation**:
   - `code = core.js` (with `'use strict'` stripped), with `G.mode = 'story'` substituted (l.79).
   - TKW appends `G.TKW_LABEL` and `G.TKW_VERSION` from `tkw-version.json`, validated as `1.00` and `1.0.2` patterns; an invalid file stops the build. The SKW `G.LABEL`, `G.VERSION` and `G.LOCKED` are not added.
   - Then each `mod_*.js` follows (+ `stubs.js` with `--stubs`), then `G.boot();`.
3. **`--readable`**: inserts the plain code into the `/*__CODE__*/` slot.
4. **Default build**:
   - **`shrinkWgsl(code)`** (l.26-51) is a hand-written JS tokenizer. It treats `//` and `/* */` comments and `"` / `'` strings as opaque, and it does **not** understand regex literals: core l.80 escapes quotes inside a regex for this reason. For every template literal whose non-`${}` text matches `/@(vertex|fragment|compute)\b|\bfn \w+\s*\(|@group\(|\b(vec[234][fiu]|mat\dx\df)\(|\b(let|var) \w+\s*[:=]/`, it runs `minWgsl`: strip `//` comments, collapse whitespace, drop spaces around punctuation, keep `+`/`-` from forming `++`/`--`. It keeps newlines at `${}` boundaries.
   - Then `esbuild.transformSync('(()=>{\'use strict\';' + code + '})();', {minify, target:'es2022'})`. This is a transform, not a bundle: **no imports are allowed**, and `G`, `V3`, `M4` are closure-scoped (only `window.G` is global).
   - The result is gzipped (level 9), base64-encoded, and embedded as one string literal in the minified `unpack()` wrapper (es2020).
   - `unpack` does `Uint8Array.from(atob(z), c => c.charCodeAt(0))` → `Blob.stream().pipeThrough(new DecompressionStream('gzip'))` → `(0, eval)(text)`.
   - CSS is minified with esbuild; whitespace between tags is collapsed.
   - esbuild is resolved from `require('esbuild')` or `../tools/node_modules/esbuild`. It is **not installed in this container**; CI installs it via desktop `npm ci`.
5. **Downstream**:
   - `desktop/scripts/publish-update.js --tkw` gzips the built HTML (opening stripped) into `third/update/game.gz` + `latest.json` (sha256, size, version). Installed apps download this content feed.
   - The Android and iOS workflows rebuild from source with `SKW_GAME=tkw`.
   - Electron's `main.js` holds the whole game HTML in memory (`game.buf`).

## 15. Test infrastructure

- **`?step`**: no rAF loop, no watchdog, no timestamps; dynamic resolution and auto-downgrade are off (gpu `update` checks it); resize is immediate; `G.test.tex` is created. **`G.test.run(n = 1, dt = 1/30)`** (l.500-513) runs `G.tick(dt)` n times synchronously, then `snap()`. `snap()` copies `G.test.tex` (canvas size, post output) into a mapped buffer and draws it, with BGR → RGB swap, into `#snap`, a 2D canvas laid over the page so that a headless screenshot captures it. It returns `G.errors`. `G.tsFeed(ms)` injects fake GPU times for tests.
- **`shot.js`**:
  - Launches Playwright Chromium with `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader` (CPU WebGPU), or without those flags under `--nowebgpu`.
  - Uses `srv.js`, a static server on a random port rooted at the repo root, and opens `source/dev.html?<query>`.
  - Waits for `G.ready || G.dead` (120 s), then optionally `--click`, `--pre`/`--prefile` JS, then `G.test.run(frames, dt)` under step (otherwise waits `--wait` ms), then `--eval`, then one more `G.test.run(1, 1e-4)`, then a screenshot.
  - Prints `{dead, q, manual, gpu, fps, frame, time, target [w,h], errors, fatal text}` and the console.
- **`dev.html`**: loads `core.js`, then `document.write`s `mod_<m>.js` for every name in `?mods=` (fixed SKW order, then TKW `mod_tkw*` / `mod_entkw*` in `?mods` order), then `stubs.js`, then `G.boot()`. It has no opening and slightly different CSS.
- **`stubs.js`** (dev only, never shipped) fills absent modules:
  - gpu → MEDIUM;
  - simple sky / post (ACES + gamma) / mesh (same `addMesh`/`draw` signatures and same vertex and instance layout);
  - naval ocean, box stub models, a demo naval scene (`?cam`, `?show`);
  - fx, audio and hazard no-ops.
- **TKW online test** `verify_tkw_online.js` (8 pages, SwiftShader, `?step&desktop&q=LOW`, `TMODS` = the full TKW list) **does not render most of the time**. Its `STEP` (l.26) is a logic-only step: `G.time += .05; G.dt; G.frame++; G.lights.length = 0; update hooks of G.order; then prepare() of people, tkwbase, tkwair, tkwnet only`. It calls `G.test.run(n, .05)` only to render screenshots.
  - The port must keep these names: `G.order`, `m.update`, `G.mods[k].prepare`, `G.lights`, `G.test.run`, `G.paused`, `G.errors`, `G.ready`, `G.dead`.
  - It must also keep **people `prepare()` usable without a render**, because it performs the CPU animation step and IK solve (`step(P)`, `solve(P)` → `P._j` joints, eye, muzzle, hit capsules).

## 16. Game logic that depends on rendering internals (core view)

1. **`G.cam` is plain data written by the game** (pos, target, up, fov, near). Derived matrices appear after the update hooks. `G.cam.viewProj` is read by `G.project` and mesh culling, `G.cam.proj[5]` by mesh LOD, `G.cam.view` by post.
2. **`G.project`**: six TKW HUD call sites (§6). It needs viewProj and CSS size.
3. **CPU geometry**:
   - `G.addMesh` vertices are generated on the CPU (tkwair 29 meshes, arms glint). `G.modelData` keeps verts and hardpoints; it is unused in TKW but used by SKW `mod_game` and models.
   - The game's collision and raycasts are CPU-side in other modules (`G.tkwMap.solid/collide/ground`, `G.people.ray`, `G.cabin.ray`). **No game logic reads back the GPU**; the only readbacks are `G.test.snap`, the timestamps and the gpu benchmark.
4. **People joint and bone positions are computed in a render hook** (`mod_people` `prepare` → `solve`) and consumed by gameplay and HUD (eye, muzzle, ray). This is a cross-slice risk.
5. **`G.lights`** is a mutable array shared between core and the game (tkwmap rewrites it every frame; tests clear it).
6. **`G.env` and `G.setEnv`**: segments save and restore the env. The `sea: 0` waves still feed the mesh waterline maths.
7. **`G.shadowFocus` / `G.shadowRange`** are set by the gameplay camera owners.
8. **`G.Q`** is read by gameplay for quality-scaled behaviour: ruins smoke and dust rates, tkwair explosion particle counts (`[9,14,20][level]`), wreck fire duration, people head-LOD caps by tier, fx counts.
9. **`G.paused` and `G.timeK`** semantics live in `G.tick`.
10. **`G.canvas`** is the pointer-lock target.
11. **`#perf`**: TKW places its online chips (`#tkp`) away from the top-right corner because the pill sits there.

---

## 17. Porting this slice to Three.js r187

### 17.1 Concept mapping

| current engine | Three.js r187 (three/webgpu + TSL) |
|---|---|
| `G.boot` adapter/device/context; fatal when there is no WebGPU | `new WebGPURenderer({canvas: #c, antialias:false, …}); await renderer.init()`. It falls back to WebGL2 automatically, so **fatal only when neither works**. Tips and texts change in core `gpuTips`, `unpack()` and `mod_enui`. Expose `renderer.backend.isWebGPUBackend` and record it in `G.diag`. |
| `dev.lost` + watchdog `onSubmittedWorkDone` | Renderer device-lost callback (`onDeviceLost`; verify the r187 name) plus WebGL `webglcontextlost`. Drop the watchdog or limit it to the WebGPU backend (`renderer.backend.device`). Wrap `compileAsync` in `G.wdReset`. |
| `G.HDR` / `G.DEPTH` targets, MSAA ms → resolve, `hdrCopy`/`depthCopy` | A TSL post graph (`PostProcessing` / `pass(scene, camera, {samples})`; check whether r187 renamed the class). `pass.getTextureNode('output'/'depth')`; MRT for normals and velocity when AO, SSR or TAA are used. Opaque-only copies for soft particles → use the scene depth node (`viewportDepthTexture` / `depth`) in particle materials. |
| reversed-Z, infinite far plane | Choose a finite `far` (e.g. 50–500 km). Use Three's reverse-Z option if available in r187 for both backends (`reversedDepthBuffer`; verify), else `logarithmicDepthBuffer`. Required: near = 0.05–0.08 m against a 26 km scene. **No custom shader may assume `distance = near/depth` any more**; use `viewZ` / linearised depth nodes. |
| `Globals` uniform + group 0 | One shared module of TSL `uniform()` nodes (sun dir and col, fog, haze, cloud, wind, indoor, exposure, time, tier/level, cloud-map transform), updated once per frame from `G.env` / `G.sun` / `G.Q`. The noise texture becomes a `DataTexture` (repeat) + `texture()` node. |
| shared WGSL helpers | Rewrite as TSL `Fn` (in priority order): `skyBase`, `fogAt` (as `scene.fogNode` or a custom fog function that every material uses; verify the r187 hook), `cloudVis`, `ambAt`/`sunAt` (largely replaced by PBR + IBL + Three shadows), `pointLights` (replaced by Three lights), hash/noise, `gerstner` (naval only, can drop). |
| `G.cam` → matrices | A `PerspectiveCamera` synced per frame: `position.fromArray(pos)`, `up.fromArray(up)`, `lookAt(target)`, `fov = rad·180/π`, `near`, `aspect = w/h`, `updateProjectionMatrix()` only on change. Keep filling `G.cam.view/proj/viewProj` (from `matrixWorldInverse` and `projectionMatrix`) for `G.project` and legacy readers. **`G.project` works unchanged on Three's matrices** (only the x, y, w rows are used). |
| `G.addLight` 8-light pool | Keep the CPU list. Map it onto a **fixed pool of 8 `PointLight`s** that always exist (intensity 0 when unused); adding or removing lights recompiles node materials. Calibrate falloff (`distance = radius`, decay 2 vs the old (1−d/r)²) and units. Shadowless. Tier controls how many are active. |
| sun light | A `DirectionalLight` whose direction comes from `G.sun.dir` and colour from `G.sun.col`. Ambient → `scene.environmentNode` from a PMREM of the TSL sky, regenerated only when `G.setEnv` changes. Indoor factor → scale environment intensity (`environmentIntensity`) and the sun. |
| single 900 m shadow map with focus/range snapping | `DirectionalLight.shadow`: `mapSize = Q.shadowRes`, ortho camera ±`shadowRange·shadowDist`, near 1 / far 900, `target` = focus, **manual texel snapping** of light position and target (Three does not stabilise on its own). PCF / PCFSoft / VSM per tier. `CSMShadowNode` is an option for tiers 8+. Skip the shadow pass at night. Per object `castShadow`/`receiveShadow`. |
| cloud shadow map | A TSL render-target pass (or compute on the WebGPU backend) baked to a texture; materials sample it in their light term (custom `lightingModel` or a sun-colour multiply node). |
| sky module | `scene.backgroundNode` = TSL sky (skyBase, stars, sun disc, cirrus, far ground) + composite of a half/quarter-res cloud ray-march RenderTarget (a fullscreen TSL quad rendered before the main pass). The 3D Worley noise → `Data3DTexture` (r8, 64³), still generated on the CPU or baked. |
| post module | TSL: `bloom()` (BloomNode), sun shafts (custom radial-blur nodes, or a built-in godrays node if r187 has one), tone mapping (keep the custom ACES-fit + grade as one TSL `Fn` and set `renderer.toneMapping = NoToneMapping`, or switch to AgX / Neutral + LUT), dither, `fxaa()`/`smaa()` on low tiers, `traa()` (TRAA) on high tiers, `ao()` (GTAO), `ssr()`. The custom upscale (Catmull-Rom) becomes part of the output pass when rendering below canvas size. |
| `G.dyn` dynamic resolution | Keep the controller in mod_gpu. Apply it through the scene pass's resolution scale (render target size) instead of the canvas, so HUD and CSS are unaffected. Never call `renderer.setPixelRatio` every few seconds; that resizes the canvas and every RT. |
| `G.gpuMs` timestamps | `WebGPURenderer({trackTimestamp:true})` + `renderer.resolveTimestampsAsync()` → `renderer.info.render.timestamp` (verify in r187). Keep the FPS fallback, which is already implemented. |
| `G.addMesh` / `G.draw` | Keep the API as a façade. Per mesh name: a `BufferGeometry` (position, normal, color + custom `mat` attribute) and an **`InstancedMesh` (or `BatchedMesh`) with a capacity that grows**. Each frame copy queued matrices straight into `instanceMatrix.array` (same column-major layout), tint into `instanceColor`, heat into an `InstancedBufferAttribute`; set `count`; `needsUpdate`. One shared `MeshStandardNodeMaterial` whose roughness, metalness and emissive come **per vertex** from `mat` (tkwair meshes mix mats). Drop the naval steel and waterline branches for TKW, or move them behind a flag. Per-instance culling is not automatic for `InstancedMesh` (set `frustumCulled = false` or use BatchedMesh's per-instance culling). Later, `G.addMesh(name, gltfScene)` lets Blender assets slot in under the same names. |
| `G.shader`, `G.layout`, `G.bg0`, `G.dev` hooks used by people, ruins, tkwmap, fx, tkwair puffs | **There is no raw-WebGPU injection into Three's passes.** Each such module must move to Three objects and TSL materials: the `opaque`/`transparent`/`shadow` hooks become "sync my Object3Ds" in `prepare`. fx's particle **compute** shader needs a TSL `compute()` path (WebGPU) and a CPU or vertex-shader fallback (WebGL2 compute is limited). Soft particles use the scene depth node. |
| `G.test.run` / `snap` | Keep the API. Render with the `G.tick` equivalent, then read back with `renderer.readRenderTargetPixelsAsync` (or draw `#c` into the 2D `#snap` canvas) so headless screenshots still work. Test both backends (WebGPU on SwiftShader, and `forceWebGL:true`). |
| mod_gpu `bench` (raw WebGPU compute + render) | Reimplement on the renderer (a small TSL fullscreen workload timed with `renderer.render` + `await` readback), or use name tables only on the WebGL2 backend. Keep the WebGL name probe. The tier model and pill UI stay. |

### 17.2 What can stay as it is

V3/M4/RNG maths; `G.err` and the error box; `G.L`, `G.os`, `G.fatal` (texts aside); `G.register` / `G.order` / hook dispatch and the hook names (with new meanings); `G.env`, `G.setEnv`, `G.sun`, `G.waveAt`; the CPU light list; the `G.cam` field API and `G.project`; `G.TIERS`, `TIER_NAMES`, `tierOf`, `tierCap`, `PRESETS` (add new fields such as `ao`, `ssr`, `taa`, `envRes`, `lod`, and reinterpret `msaa`/`refract`); mod_touch's tier overrides; mod_gpu's name scoring, pill, F2 and storage and the dynamic-resolution and auto-downgrade controller logic; `G.paused`/`timeK`/`rawDt`; `template.html` (add a loading indicator for large assets); clkky-opening; `shot.js`/`srv.js` (add flags); `dev.html` (add the three bundle before core); the version injection in `build.js`.

### 17.3 What must be rebuilt in this slice

1. Renderer init, fallback and fatal (core boot, `gpuTips`, `unpack` texts, mod_enui strings).
2. Render-target, MSAA and resize management, and the **dynamic-resolution apply step**.
3. A per-frame globals → TSL uniform bridge.
4. A TSL library replacing `G.WGSL`.
5. Camera sync.
6. Sun, environment (PMREM), shadow with snapping, and the 8-light pool.
7. The mesh façade (`addMesh`/`draw` → instanced meshes + a PBR node material, later glTF).
8. Sky (background node + cloud ray-march pass + cloud shadow map + 3D noise).
9. Post (bloom, shafts, grade/tonemap, dither, AA per tier, plus new AO/SSR/TAA).
10. GPU timing and device loss.
11. `G.test.snap` readback.
12. mod_gpu `bench`.
13. `stubs.js` equivalents.
14. **build.js**: bundle three r187 with esbuild (`bundle:true`, `format:'iife'`, or a pre-built vendor IIFE). **Exclude three's code from `shrinkWgsl`**: its regex matches any template literal containing `let x =`, `fn x(` or `vec3f(`. It strips `//`, which breaks URLs and GLSL comments, and it collapses newlines, which breaks GLSL `#define`/`#version` lines in the WebGL2 fallback. Asset embedding is a separate path (17.4).

### 17.4 Risks and things to decide early

- **Asset size and loading**. glTF at tens of MB inside the HTML breaks today's assumptions:
  - `unpack()` decodes base64 with a per-byte callback over a JS string (40 MB → about 40 M callbacks plus a 40 M-character string): slow and memory-heavy, especially on phones and iOS WKWebView.
  - Store GLBs (meshopt- or Draco-compressed geometry, KTX2 or WebP textures) as separate base64 blocks, not inside the gzipped JS (gzip gains little on them). Decode with `fetch('data:…;base64,…').arrayBuffer()` or `Uint8Array.fromBase64` where available, load per segment, and show progress (there is no loading UI today).
  - Embed the decoders: MeshoptDecoder is a small JS file; Draco and Basis need wasm as base64.
- **Repository and update-feed growth**. Every TKW release commits `third/index.html` **and** `third/update/game.gz`, so roughly 2× the asset size per release lands in git history. GitHub warns at 50 MB per file and rejects files over 100 MB. App users download the full feed on every content update.
- **Shader compile hitches**. Three compiles pipelines lazily at first use; the custom engine compiled everything in `init`/`onQuality`. Use `renderer.compileAsync(scene, camera)` at segment start and on tier switch, and avoid material variants. The light count must stay fixed: changing the light set, the fog type or the shadow on/off state per object triggers recompiles.
- **Tier switching** must stay error-free with no leaks (the contract requires `G.errors` to be `[]` across LOW→HIGH→LOW→MEDIUM and across resizes). With Three this means disposing render targets and post nodes and rebuilding the post graph per tier.
- **WebGL2 fallback parity**: compute (fx particles), storage buffers (people uses a read-only storage buffer for its bone palette), timestamps, MSAA + MRT combinations and the 3D texture format (r8). Every custom TSL node must be tested on both backends.
- **Depth semantics**. Post, fx and sky code assumes reversed-Z with sky = 0 and `distance = near/depth`. Under Three, every depth-reading node must use linear `viewZ` helpers.
- **Units and calibration**. Today's radiance scale (sunlit grey about 1.5–2, sun colour about 3, exposure ·0.345) and the hand-made ambient will not match PBR. Re-tune `G.env.exposure` per segment (night base 2.6) and the point-light intensities called from about 20 sites.
- **People skinning and logic coupling (cross-slice)**. Bone solve, hit capsules and eye/muzzle positions are computed inside `people.prepare`. A glTF and `SkinnedMesh` replacement must still provide CPU joint positions (`bone.getWorldPosition` after `skeleton.update`, or keep the solver), and it must still run in logic-only test steps with no rendering.
- **The naval look inside mod_mesh** (steel styling, wet band near y = 0) currently colours TKW tkwair props. Expect visible changes when replacing it, and decide whether the island meshes are dropped from the TKW build (they cost boot time).
- **Headless tests**: SwiftShader WebGPU is slow (seconds per frame on HIGH). Three adds JS overhead and compile time, so the `waitForFunction` 120 s budget and the tests' step counts may need adjusting.
- **Ship War and SKW**: Ship War must keep the old engine, so `build.js` must keep building the old core for `--naval`/default. SKW (next week) adds 8 `G.draw` sites in mod_game (naval only) and 6 `draw` + 4 `addMesh` in mod_story3, plus `G.post.flash` callers (story, story5, grounds, game). Keep `G.post.flash` in the new post.
