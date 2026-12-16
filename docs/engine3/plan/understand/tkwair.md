# TKW air slice — mod_tkwair.js (+ render touchpoints of mod_tkwnet / mod_touch / mod_net)

Read-only study for the Three.js r187 port. Line numbers are `source/mod_tkwair.js` unless noted. "model space" = engine convention: **+Z forward (nose), +Y up, +X = port/left**, metres, column-major `Float32Array(16)` matrices, `M4.trs(pos, yaw, pitch, roll, scale)`.

---

## 0. One-paragraph summary

`mod_tkwair.js` (1642 lines) runs the two flying segments of TKW: **heli** (first-person M134 door gunner in a friendly transport helicopter flying up a river valley, shooting NK/CN helicopters, then landing at an LZ to pick up an agent) and **nuke** (third-person stealth flying-wing bomber dodging flak and SAMs (flares), opening the bomb bay, aligning a ground reticle on a fictional Chinese base, dropping a bomb, watching flash, shock ring and mushroom cloud from a distance). **Every visible model is built procedurally on the CPU at segment start** (29 meshes, `G.addMesh` with 10-float vertices) and drawn in immediate mode each frame via `G.draw(name, mat4, tint)` (instanced opaque pipeline owned by mod_mesh). The module owns **exactly one WGSL module** (`PUFF`, l.393–439: one vertex and one fragment entry point, 5 sub-modes: cloud puff, additive glow, ground shock ring, rotor blur disc, shock shell), drawn in the `transparent` hook as sorted instanced billboards. It writes `G.cam` directly every frame (6 camera modes), sets `G.env` (sun/fog/clouds) and `G.shadowFocus/Range`, emits lots of `G.fx` particles and `G.addLight` flashes, attaches `G.people` riders to the heli by a shared parent matrix, and projects HUD markers with `G.project`. All gameplay (AI, hits, terrain height, network) is analytic CPU code that does **not** read GPU state, so it can be kept as is. The Three port mostly needs: a `G.draw`/`G.addMesh` shim backed by InstancedMesh pools (or glTF nodes with the same names and pivots), a TSL port of PUFF (or better replacements), point-light pool, shadow focus, and `G.project`/`G.cam` on top of a THREE camera.

---

## 1. Public API / lifecycle (what other modules call)

`G.tkwAir = A` (l.16–25, CONTRACT top section):
- `on`, `seg` (`'heli'|'nuke'|''`), `EZ` (fixed easy constants l.20).
- `start(seg, o)` l.594: rejects unless `G.addMesh && G.draw`; **builds meshes on first use** (`built.h` → `buildHeli(); buildEnemies(); buildLand()`; `built.n` → `buildNuke()`), saves `SV = {env, cam.fov, cam.near, cam.up, shadowFocus, shadowRange}` (l.604), creates HUD (`mkUI`), adds listeners, runs `heliInit`/`nukeInit`. `o = {onDone, obj(textKo), lang, net?: {role,pid,slot,late}}`.
- `stop()` l.612: removes listeners, exits pointer lock, removes people, stops loops/rotor audio, music `'off'`, clears `E PJ FL`, puff count, removes HUD, **restores env/cam/shadow from SV** (deletes `cloudBase/cloudTop` if they were absent).
- `retry()`, `live()` (control phases `fly|run` and no card), `touch()` → `{move:0, look:0, set:''}` (mod_touch then shows only its pause button; this module has its own touch overlay).
- `net` hook object (l.1523) called by mod_tkwnet: `live joinable self enc dec ienc idec late gone hurt fail`.
- `dbg` (l.1590) test hooks, see §10.
- Registration (l.1612): hooks `init` (wireNet), `onQuality` (create PUFF pipeline), `update` (whole simulation + all draws; also standalone `?tkwair=` auto-start when `!G.tkw`), `prepare` (pause audio handling + sort/upload puffs), `transparent` (draw puffs).
- Load order matters: tkwair is after tkw/tkwbase so its `G.cam` write wins while `on` (CONTRACT l.2).

---

## 2. Every render API used (complete list)

| API | where | notes for port |
|---|---|---|
| `G.addMesh(name, Float32Array)` | `mk()` l.49 | non-indexed triangles, 10 floats/vertex `pos3 nrm3 rgb3 mat1`; no meta passed (so no LOD, `G.modelData[name].verts` exists but nobody in this slice reads it) |
| `G.draw(name, M, tint)` | wrapper `draw()` l.456 (skipped when `noDraw` for `dbg.sim`) | tint = `[r,g,b,heat]`; rgb multiplies vertex colour (hit flash >1), `heat` 0..1 adds animated orange glow (falling .35, wreck .55); flare uses `[k,k,k,0]` to fade emission |
| `G.shader(PUFF,'tkw-puff')`, `G.layout()`, `G.dev.createBuffer`, `G.dev.createRenderPipeline`, `G.dev.queue.writeBuffer`, `G.DEPTH`, `G.HDR`, `Q.msaa`, `GPUBufferUsage` | `onQuality` l.1614–1624, `prepare` l.1633–1639 | the only raw WebGPU code in the module |
| hook `transparent(pass)` | l.1640 | `setPipeline / setVertexBuffer(0) / draw(4, PN)` |
| `G.cam.pos/target/up/fov/near` (write) | `camSet` l.625 | written every frame; read `G.cam.pos` for puff sort (l.447) and rotor-blur cull (1400 m) |
| `G.project(p)` → `[cssX, cssY, w]` | `mark` l.518, nukeHUD l.1175–1176 | HUD markers/target box/reticle (DOM) |
| `G.setEnv / G.env` | l.646, 961, 604, 620 | adds keys `cloudBase`, `cloudTop` (read by mod_sky), `indoor:0`, `sea:0` |
| `G.shadowFocus / G.shadowRange` | l.757, 767, 1054 | single ortho sun shadow map, see §6 |
| `G.addLight(pos, rgb, int, radius, life)` | l.815, 820, 863, 1115, 1119, 1288, 1295, 1304 | short point lights; `G.lights` array cleared directly by `dbg.sim` and by the test STEP |
| `G.fx.burst / trail / tracer` | ~40 call sites | see §7 |
| `G.people.add/remove` + `P.p/yaw/pose/look/M/vis` | l.648–651, 899–901, 1241, 1265–1267 | riders parented by matrix `M: S.HP` |
| `G.Q.level` | l.865, 1125, 1145, 1147, 1316 | wreck fire duration, mushroom-cloud puff counts |
| `G.time, G.dt, G.keys, G.paused, G.canvas (pointer lock), G.params, G.el, G.css, G.err, G.rng, G.clamp, G.lerp, V3, M4` | everywhere | non-render core, keep |
| `G.sfx.*` (play/loop/music/listener/init/ctx/vbus) | l.454–455, 577–591 | rotor "thump" is raw WebAudio on `G.sfx.ctx()` |

WGSL shared names used by PUFF: `g.viewProj`, `g.cam` (xyz + w = time), `g.sun`, `g.sunCol`, `skyBase()`, `fogAt()`, `noiseTex`, `linSamp`.

---

## 3. The WGSL: `PUFF` (l.393–439) — "반투명 덩이 파이프라인"

Note: the task brief says "3 WGSL"; the file contains **one** WGSL string with one `@vertex vs` and one `@fragment fs` (and the 5-way type switch). All solid models use mod_mesh's shader; particles/tracers use mod_fx's; humans use mod_people's.

### 3.1 Pipeline (l.1616–1622)
- Instance buffer `pbuf`, `PMAX = 420` instances × 80 B (5 × `vec4f`, `stepMode:'instance'`, locations 0..4). Topology `triangle-strip`, `draw(4, PN)` (quad corners from `vertex_index`).
- Blend premultiplied: colour and alpha `one, one-minus-src-alpha` (additive mode = output alpha 0).
- Depth: `G.DEPTH`, `depthCompare:'greater'` (reversed-Z), **no depth write**. MSAA `Q.msaa` (rebuilt when it changes). Target `G.HDR` (rgba16float linear).
- CPU side `puff(c, s, ty, col, a, em, emb, U, V, sd)` l.441: fills `PF[PFn].f` (20 floats), stores squared distance to `G.cam.pos`; rejects `s<=0`, `a<=.002`, overflow. `PFn` reset to 0 at the start of every `update` (l.1626). `prepare` sorts `PF[0..PFn]` **far→near** and writes `PD` → `pbuf` (l.1636–1638).

### 3.2 Instance layout (per puff)
| loc | xyz | w |
|---|---|---|
| a | centre (world) | size = half-width (m) |
| b | U axis (world) or 0 | type 0..4 |
| c | V axis (world) or 0 | seed |
| d | colour rgb (linear, may be HDR) | alpha |
| e | emissive rgb | emissive bias (0 = uniform, 1 = only lower half glows) |

### 3.3 Vertex shader
`qd = (vi&1, vi>>1)*2-1` ∈ [-1,1]². If U is ~0 → camera-facing billboard (`r = normalize(cross(up, f))`, `u = cross(f, r)`, `f` = centre→camera), else oriented quad in plane (U,V). `w = c + (r*qd.x + u*qd.y)*size`; passes uv, world pos, colour, emissive, `k = (type, seed, size)`, axes.

### 3.4 Fragment sub-modes (discard if `r2 > 1`)
| ty | name | draws | alpha / colour |
|---|---|---|---|
| 0 | 구름 덩이 cloud puff | mushroom-cloud cap / stem / dust skirt balls | two noise taps (`noiseTex` 256², uv·7 and uv·19 offset by seed) erode the disc: `a = smoothstep(0,.3,(1-r2) - n*.5)`; fake sphere normal from uv; lit (below) |
| 1 | 빛무리 glow (additive) | nuke fireball, flare halos | `gl = exp(-6 r2) + .3 exp(-1.6 r2)(1-r2)`; returns `vec4(col*gl*a, 0)` — pure additive HDR, no lighting/fog |
| 2 | 땅 충격파 고리 ground shock ring | flat ring on the ground after the nuke (U=[1,0,0], V=[0,0,1]) | annulus `smoothstep(.6,.9,rr)*(1-smoothstep(.9,1,rr))`, modulated by angular noise (atan·24, rr·5); normal = +Y |
| 3 | 회전날개 흐림 rotor blur | translucent disc at every rotor hub, in the rotor plane (U = model X, V = model Z) | `smoothstep(1,.94,rr)*smoothstep(.05,.12,rr)*(.5+.5 s²)*(.6+.4 rr)` with `s = sin(angle*2 - time*33)` → 2 rotating streaks; normal = disc normal flipped to face camera |
| 4 | 충격 구름 껍질 shock shell | expanding camera-facing ring (condensation shell) | rim `smoothstep(.5,.98,rr)*(1-smoothstep(.98,1,rr))`, unlit-ish (N = view dir) |

Lighting for 0/2/3/4 (l.434–438): `dif = max(N·sun,0)*.85+.15`, `amb = skyBase(N with y folded up)*.9`, `col = col*(sunCol*dif*.5 + amb) + em*mix(1, saturate(.55 - uv.y*.75), emb)`, then `fogAt(col, worldPos)`, output premultiplied `vec4(col*a, a)`.

### 3.5 Who emits puffs (all call sites)
- l.776 own heli rotor blur: centre `M·(HUB+[0,.06,0])`, size 7.8, ty3, col [.05,.05,.05], a .22.
- l.870 / l.1319 enemy rotor blur (host AI / guest puppet), only if < 1400 m from camera, size `d.R`, a .2.
- l.1282 mates' heli rotor blur.
- l.1114 flare halo: ty1, size `9k+3`, col [6,3.4,1.2], a=k (k = 1 - t/3.6).
- l.1131–1148 nuke (see §8): ground ring ty2, shock shell ty4, fireball ty1, cap/stem/skirt ty0.
- Budget: heli ≈ 1 + enemies + mates; nuke boom ≤ 84 (level 2) + flares. PMAX 420.

---

## 4. Procedural models (what Blender replaces)

### 4.1 Geometry helpers (l.37–107)
`vx/tri/quad/poly/qo` (face-out fix), `xf(M, f)` (transform stack via `XF`), `mk(name, f)` (collect + `G.addMesh`), `hex/box`, `grid(P, col, m, {wrap, inv, skip})` (smooth-normal surface from a point grid; colour per cell → **faceted per-cell colours**), `lathe(zs, sec, nj, …)` (superellipse cross-sections `[halfW, halfH, yc, exp, xc]` along Z; Catmull-Rom keys via `kf`), `cyl` (any-axis frustum), `ball`, `cone` (trees), `disc/star/rect` (decals), `plate` (wing/stabiliser slabs), `fin`, `fuse`, roundels `markNK` (blue/red ring, white disc, red star), `markCN` (yellow-edged red star + red bar), `markKR` (taegeuk); camo colour functions `camoNK` (value-noise blobs, belly colour below y −.05) and `camoCN` (blocky "digital" from floored noise). Value noise `vn/fb` from a 64² RNG table (seed 31).

### 4.2 Material codes in the vertex `mat` float (mod_mesh)
`0..1` = gloss/spec strength; `≥2` = emissive, intensity `mat−1` (mod_mesh multiplies emissive by `3−2·smoothstep(.05,.4,sun.y)` → ×≈2.8 at the nuke's 5° sunset); `−2` = matte prop; `−1` terrain (not used here). Albedo = vertex colour. Glass `GLS = [.03,.045,.055]` gloss .92.

### 4.3 Mesh inventory (measured by evaluating the builders; verts = non-indexed, tris = verts/3)

| name | what | size (model-space bounds, m) | tris | parts / pivots |
|---|---|---|---|---|
| `tka_kh` | friendly transport heli (fictional Surion-class, 808th unit), **origin = cabin floor centre**, left (+X) door open | x ±1.6, y −1.21..3.15, z −10.4..4.7 (≈15.1 m long) | 5 512 | outer hull (lathe, olive noise camo OL/OD, belly BL), cockpit glass, side windows, **cabin interior** (inverted lathe walls, floor + strips, front/rear bulkheads with cockpit passage, right bench + legs, ceiling rail, red interior light `mat 2.4`), door frame, door slid back (with window), M134 post + ammo box, engine cowl + intakes + exhausts, rotor mast, sponsons + fixed wheels/struts, nose wheel, tail fin, stabilisers, taegeuk roundels, antennas |
| `tka_kr` | main rotor, hub = origin, blades in XZ | R 7.8, 4 blades, chord .52, yellow tips | 132 | spins about Y at `HUB=[0,2.62,.3]`, 2.6 rev/s (`s.rot`) — **drawn for own heli only in `intro`** (l.773), always for mates |
| `tka_ktr` | tail rotor, axis X | R 1.45, 4 blades | 76 | at `TRH=[-.16,2.55,-9.95]`, `M4.trs(TRH,0,trot)` (pitch = rotation about X), 9 rev/s |
| `tka_g` | M134 body, origin = mount axis, +Z muzzle | ~.35 × .45 × .52 | 204 | oriented by `frame(piv, dw, hu)` (l.459) = +Z along aim |
| `tka_gb` | 6-barrel cluster, origin = spin axis | r .06, length .62 | 204 | drawn at `GM·trs([0,0,.1],0,0,ga)` → **rolls about Z**, rate `spin*70` rad/s (spin-up .3 s, spin-down 1.2 s) |
| `tka_man` | fallback agent when no people module | 0.58 × 1.76 m | 336 | — |
| `tka_nka` | NK attack heli (stepped tandem canopies, stub wings + 2 rocket pods/side, nose turret ball+barrel, olive camo, NK roundels) | x ±3.4 (wings), y −1.04..3.3, z −10.6..8.0 (18.6 m) | 3 188 | rotor `tka_nkar` 5×R8.6; tail `tka_nkat` 3×R1.6 |
| `tka_nkt` | NK transport (big body, round windows, external tanks) | x ±1.86, y −1.22..3.4, z −12..6.25 (18.3 m) | 3 212 | rotor `tka_nktr` 5×R10.6; tail `tka_nktt` 3×R1.9 |
| `tka_cna` | CN attack (narrow angular, tandem, stub wings with 2×2 rocket tubes, blue-grey digital camo) | x ±2.7, y −1.03..3.0, z −9.2..6.4 (15.6 m) | 2 464 | rotor `tka_cnar` 5×R6.5 (white tips); tail `tka_cnat` 4×R1.2 |
| `tka_cnt` | CN transport (low long body, big stabiliser, grey-green digital camo) | x ±2.0, y −1.15..3.2, z −11.1..5.75 (16.9 m) | 2 552 | rotor `tka_cntr` 5×R8; tail `tka_cntt` 4×R1.5 |
| `tka_rk` | enemy rocket | r .055, 1.22 m | 32 | drawn `M4.fromDir(p, v)` |
| `tka_land` | heli valley terrain + river + paddies + 2 600 cone trees + garrison + LZ + village | x −2219..2114, y 95..835, z −1060..6215 | **41 839** | one static mesh, matte `−2` with baked colours (grass/dry grass/forest/rock × AO); river gloss .45 |
| `tka_bmb` | stealth flying-wing bomber, origin = centre | span 52.2 (x ±26.1), z −9.6..10, y −1.3..2.92 | 1 988 | cockpit glass, intakes, exhaust troughs, open bay hole (skip) + bay interior box, wingtip nav lights (red at +X/port, green at −X, `mat 6`) |
| `tka_bdl` / `tka_bdr` | bomb bay doors | 2.3 × 5.9 m plates | 12 each | hinge at outer edge: drawn at `BM·trs([±2.3,-1.25,0],0,0,±bay*1.6)` (roll about Z, 0→1.6 rad over 1.6 s) |
| `tka_bomb` | bomb (+Z nose, yellow band, 4 fins) | r .45 (.59 fins), 3.9 m | 558 | in bay at `BAY=[0,-.85,1.6]`; falling: `fromDir(p, v)` |
| `tka_aa` | quad AA gun + 10 sandbag blocks on r 4.2 | 10 × 9.6 × 1.84 | 224 | **whole mesh** yawed to the player (no separate turret pivot today) |
| `tka_sl` | SAM launcher (box truck + 4 tubes pitched .9 rad) | 2.8 × 8 × 4.8 | 136 | whole mesh yawed to the player |
| `tka_msl` | SAM (4 fins) | r .2 (.7 fins), 5.6 m | 92 | `fromDir` |
| `tka_fl` | flare ball, emissive `mat 9` | r .9 | 48 | scaled `.6+.6k`, tint fades `[k,k,k,0]` |
| `tka_base` | fictional Chinese military base (target T = origin, ground y = 0) | x −1167..1091, y −.5..207, z −1700..1700 | 5 076 | static; ~4 400 emissive verts (lights) |

`tka_base` contents (l.374–389): concrete apron 960×760; runway 80 m × 3.4 km at x −780..−700 with centre stripes and both edge-light rows (emissive `mat 4`); 2 taxiways; 8 semicircular hangars (R 17, 36 m long) at z 300; 8 parked delta fighters at z 140; HQ block 90×60×18 m with emissive window band (`mat 3`) + 40×28×8 top; 42 m radar mast with red light (`mat 5`); 4 earth-covered pyramidal bunkers (52 m base, 9 m high); 3 radome buildings (16 m box + sphere r 11); 6 missile launcher trucks; 6 fuel tanks (r 13, h 11); 10 barracks 60×14×7 with emissive window strips (`mat 2.4`) and red roofs; ring road r 640–652; 40 outer warehouses (12 m) at 700–1200 m. **There is no terrain outside it** — below the horizon the nuke segment shows only sky haze (mod_sky folds the view ray; no ocean module in TKW). The 13 AA sites (up to 9 km from target) and 3 SAM sites stand on nothing.

`tka_land` contents (l.268–325): river centre `rx(z) = 380 sin(z/1300) + 150 sin(z/540+1.3)`, valley floor `hf(z) = 112 + 18 sin(z/1700)`, height `gh0` = floor + 540·smoothstep(170,1500,|x−rx|)^1.3·noise + detail − river cut; 3 flattened pads `FZ` (garrison pad at `PADX=rx(Z0)−60, Z0=−260`; LZ at `LZX=rx(ZE)−110, ZE=5200`; village). Grid: 25 m along z × 45 columns with non-linear lateral spacing (out to ±1750 m). River ribbon 92 m wide 4 m below floor. Paddies 30×30 m (4 colours) every 34 m. 2 600 trees (cones 6–12 m tall, r 2.2–4). Garrison: 30×30 pad + white H, 2 vault hangars (R 11, 32 m), 5 containers, 18 m antenna. LZ: orange cross (12×2 m ×2). Houses: 7 at the LZ village + one every 480 m along the valley (walls 2.9 m, pitched roof to 4.3 m, door, window).

People (mod_people, not built here): agent `'suit'` at `AGP` (LZ+22 m), two `'rok'` soldiers seated in the cabin (`SEAT[0..1]`, `pose:'sit'`, `M: S.HP`).

### 4.4 Hardpoints / magic offsets the gameplay uses (Blender models must keep these or export named empties)
- Player heli (local): `HUB [0,2.62,.3]`, `TRH [-.16,2.55,-9.95]`, gun pivot `PIV [1.1,.8,.5]`, `EYE [.46,1.16,.4]` (aim assist / `dbg.aimAt`), boarding door ground point `DOOR [1.95,-1.12,.45]`, seats `SEAT [[-.84,.47,.95],[-.84,.47,-1.25],[-.84,.47,-.15]]` (yaw π/2), cabin camera `[.5,1.12,-.3]`, death fire `[.6,2.3,-2.7]`, muzzle = `piv + dw*.74`, door-gunner eye = `piv − dw*.66 + up*.36`. Gun limits (local yaw/pitch): yaw −1.15..0.95, pitch −0.85..0.35. Door opening (cut in hull): x>.45, z −.62..1.55, y −.02..1.62.
- Enemies `ED` (l.630–635): per type `hub`, rotor radius `R`, tail hub `th`, `hp`, hit radius `hr`, `gun` (nose for attack types; side door for transports, X mirrored by roll sign), `rk` rocket pod points; damage smoke `[0,1.8,-2]`.
  - nka hub [0,2.78,.5] R 8.6 th [−.22,2.7,−10.1] hp 120 hr 6.4 gun [0,−.08,8] rk [±2.2,−.02,1.6]
  - nkt hub [0,3.08,.4] R 10.6 th [−.22,2.9,−11.5] hp 100 hr 7.8 gun [1.35,.9,2.4]
  - cna hub [0,2.28,.3] R 6.5 th [.18,2.4,−8.8] hp 135 hr 5.6 gun [0,−.03,6.4] rk [±2,.05,1.4]
  - cnt hub [0,2.48,.2] R 8 th [−.2,2.7,−10.6] hp 110 hr 7 gun [1.2,.9,1.4]
- Bomber: `BAY [0,-.85,1.6]`, door hinges `[±2.3,-1.25,0]`, fire `[3,0,-6]`, damage smoke `[-6,.4,-5]`, flare launch `[(i−2.5)·2.2, −1.2, −7]` (6 per press).
- Name tags (tkwnet): heli `p+[0,4.2,0]`, bomber `p+[0,9,0]`.

### 4.5 Blender replacement list (visible objects, rough size, moving parts)
| object | size | moving parts / states to model |
|---|---|---|
| Friendly transport heli (exterior + **full cabin interior seen in first person**) | 15 m long, 4.4 m tall, rotor Ø 15.6 | main rotor (4 blades, spin Y), tail rotor (4, spin X), left sliding door (fixed open today — could animate), M134 on post (yaw/pitch pivot at PIV, 6-barrel roll), crew seats, interior red light, glass; optional: blur disc, rotor droop |
| NK attack heli | 18.6 m, wings ±3.4 | 5-blade main, 3-blade tail; nose gun (static today, could be a turret pivot), rocket pods; damaged / burning / wreck variants (today: tint+heat+fire fx; rotors hidden in wreck) |
| NK transport heli | 18.3 m | 5-blade main (Ø 21), 3-blade tail, side door gun |
| CN attack heli | 15.6 m | 5-blade main (Ø 13), 4-blade tail, nose gun, 4 rocket tubes/side |
| CN transport heli | 16.9 m | 5-blade main (Ø 16), 4-blade tail, side gun |
| Rocket | 1.2 m | — |
| Stealth bomber | 52 m span, ~20 m long | 2 bomb-bay doors (hinged, 0→1.6 rad), bomb in bay, nav lights (emissive), cockpit glass |
| Bomb | 3.9 m | — |
| Quad AA gun site | ~10 m incl. sandbag ring | **split**: static base / yawing turret / pitching barrels (today the whole thing yaws) |
| SAM launcher | 8 m | yaw (today whole), tubes; missile leaving |
| SAM missile | 5.6 m | — (motor glow via fx) |
| Flare | r .9 emissive | — |
| Chinese base | 2.3 × 3.4 km | runway/edge lights, HQ (aim point), hangars, fighters, bunkers, radomes, launchers, fuel tanks, barracks, warehouses — plus **new surrounding terrain** (currently none) |
| River valley | 4.3 × 7.3 km | terrain, river, paddies, 2 600 trees (instancing), garrison pad/hangars/containers/mast, LZ marker, village houses, LZ smoke |
| Fallback agent | 1.8 m | only without mod_people |

---

## 5. Camera modes (all via `camSet(p, t, up, fov, near)` l.625; `dbg.look` overrides p/t)

| segment / phase | position | target | up | fov | near |
|---|---|---|---|---|---|
| heli `intro` (l.754) | orbit r 24 m around heli+[0,1,0], angle `.9+.22t`, height `5+.9t`, clamped ≥ ground+2.5 | heli centre | world Y | 52° | .3 |
| heli `fly`/`dead` (l.766) | door-gunner eye `piv − dw*.66 + hu*.36` + shake jitter | eye + aim·10 | `normalize(lerp(Y, heliUp, .55))` | `68 − 28·zoom`° (RMB zoom) | **.05** |
| heli `land/board/lift/done` (l.761) | cabin `M·[.5,1.12,-.3]` | smoothed look at the agent (then a point outside the door), clamped yaw ±.9, pitch −.55..+.25 in heli frame | same | 68° | .05 |
| nuke `intro` (l.1038) | orbit 70 m, height `14−t` | bomber +[0,2,0] | Y | 46° | 1 |
| nuke `fly`/`run` (l.1047) | chase: 66 m behind, 16 up (bay open: 55 back, 30 up), smoothed `s.cp` | 150 m ahead, 10 down (bay open: 260 ahead, 150 down) | `lerp(Y, bomberUp, .25)` | 52° (58° bay open) | 1 |
| nuke `drop` first 2.8 s (l.1041) | bomber − up·6 − fwd·14 | falling bomb | Y | 50° | 1 |
| nuke `drop/boom/done` (l.1043) | 60 m from bomber away from the rising cloud, +16 up, 26 m to the side, smoothed | `T + [0, 900 + min(t,22)*75, 0]` (follows cloud top) | Y | 50° | 1 |

Shake: `s.shk` decays (1.4/s heli, 1.2/s nuke), jitter ∝ shk² (×.12 m heli, ×3 m nuke). `stop()` restores fov/near/up. Distances: heli enemies 1–1.4 km, terrain to ~2 km lateral and km ahead; nuke start 16.5 km from target at 1700 m, sites drawn < 9 km, SAM < 12 km, mates < 16 km — so a 0.05 m near plane coexists with 10+ km views (engine uses reversed-Z infinite far).

---

## 6. Sky / env / shadows

- heli env (l.646): `sunEl 30, sunAz 125, cloud .42, cloudBase 1500, cloudTop 3300, haze .32, fogDen 1/8500, exposure 1, indoor 0, sea 0`. Helis fly ~210–350 m above sea level (valley floor ~112 m), clouds well above.
- nuke env (l.961): `sunEl 5 (sunset), sunAz 112, cloud .32, cloudBase 3400, cloudTop 5400, haze .5, fogDen 1/14000, exposure 1.08`. Bomber clamped 1150–2300 m; mushroom cap rises to ≈2.8 km (below cloud base).
- The module never draws sky/clouds itself; mod_sky draws volumetric clouds from `cloudBase/cloudTop` and `Q.cloudSteps`. PUFF type 0 is named "cloud puff" but is used only for the mushroom cloud.
- Shadows (one ortho sun map, texel-snapped in core): heli intro focus heli, range 40; heli fly focus `M·[0,1,0]`, **range 14** (crisp cabin-interior shadows only); land/board 40; nuke near base (run/drop/boom/done) focus T, range 950; otherwise bomber, range 45. mod_mesh draws every `G.draw` instance into the shadow pass.

---

## 7. Effects (G.fx / G.addLight) used, with sizes

- M134 (per round, 42 rounds/s while firing): tracer every 3rd (`tracer(mz,d,900,.01)`), muzzle burst every 2nd (size .05), light at muzzle `[1,.75,.42]` int 2.6 r 4 life .06 (≤ every 50 ms); impact `hit` size .9 every 3rd hit; ground hit (ray-marched vs `gh`, 30 m steps) `hit` size 1.6 every 4th miss.
- Enemy heli: MG tracers 650 m/s (bursts of 9/7 at .09 s); rocket launch → rocket `trail 'missile'` → `explosion .45`; damaged <50 % `trail 'missile'` at dt·.5 (smoke); kill: 30 % air `explosion 1.5 + flash 1` + light (60, r 300, .8 s) and mesh removed after .2 s, else `explosion .5` and spinning fall with `trail 'fire'` → ground `explosion 1.9` + light (80, r 400, 1 s) → wreck with `trail 'fire'` for 6 s (level ≥1) / 3 s, removed after 14 s.
- Player heli death: `trail 'fire'` 3 s; co-op down: `explosion 1.4 + flash .8`.
- LZ: periodic `smoke .55` at LZ+[−26,.5,22] when < 2.6 km; landing dust `smoke .5` scattered; touchdown `smoke 1.2`.
- Nuke: flak tracers 900 m/s (≤3 per frame total), flak bursts `flash .5 + smoke .8` near the bomber; SAM `launch .8`, `trail 'missile'`, detonation `flash 1`; flares `trail 'jet'` + light (30k, r 120, only 2 newest); bomber damaged <60 % `trail 'jet'`; bomber death `trail 'fire'` 4 s / co-op `explosion 2 + flash 1`.
- Nuke burst (`boomStart` l.1118): light `[1,.9,.75]` int 70 **radius 26 000 m**, life 1.8; `flash size 30` + `explosion size 10`; delayed sounds (1.6 s, 3.2 s).
- Trails rely on mod_fx's per-frame emitter slot index (call order within a frame, 32 slots) for seamless ribbons — keep call order stable when porting fx.

---

## 8. Nuke visual timeline (`boomUpd` l.1124–1152, t = seconds since burst at `BURST = 520 m` above ground)

- Shock arrival shake when `520·1.3·t > distance(bomber)` (≈676 m/s): shake 1.4 + sound.
- DOM white flash `#tkaw` opacity 1 for .12 s then `(1 − (t−.12)/1.8)^1.6`.
- Ground shock ring (ty2) at y 8, radius `380t+100`, colour [.55,.48,.4], alpha `.85(1 − t/10)`.
- Shock shell (ty4) radius `260 + 980t`, alpha `.45(1 − t/3.2)` for t < 3.2.
- Fireball glow (ty1) radius `900·hot + 200`, colour [40,26,12] HDR, alpha `hot = exp(−t/2.2)`.
- Cap: centre height `cy = 520 + 2300(1−exp(−t/8.5))`, ring radius `Rc = 160 + 720(1−exp(−t/6.5))`, puff radius `rc = .48 Rc`; `N = [9,14,20][Q.level]` puffs × 2 sub-rings (outer, inner raised), slowly rotating/bobbing, + 5 top puffs; albedo [.42,.38,.36]; emissive `em = (5.5·warm + 30·hot, 2.2·warm + 18·hot, .5·warm + 8·hot)` with `warm = exp(−t/9)`, bias .9 (glows from underneath).
- Stem: `[6,9,12][level]` puffs from y 60 to cap bottom, width 330→210, emissive fading upward.
- Base dust skirt: `[8,12,16]·1.5` puffs at y ≈120 on radius `sk = 300 + 1100(1−exp(−t/5))` (outer + inner ring), alpha up to .6, halved after 14–30 s.
- t > 12.5 card "중국 항복 / 작전 성공", t > 19.5 `ph='done'` → `finish()` (onDone; shell stops the segment at the next card).

---

## 9. Heli / nuke sequences (state machines; render-relevant bits)

- Heli phases `intro → fly → land → board → lift → done` (+ `dead`). Path: leader flies along `cruise(z) = [rx(z)−60, hf(z)+100, z]` from the garrison pad (Z0 −260) to the LZ (ZE 5200); speed 40 m/s, 18 with enemies, waits before the LZ until all 4 waves (`WV` at z 260, 1350, 2650, 3850) are cleared. Pose: bank from yaw rate, bob, pitch (l.661–673). Enemies spawn 1050–1350 m away and pick "stations" 210–380 m off the left door (l.674–689). Landing: glide to LZ+40 m, descend, agent runs to `DOOR`, then is re-parented to the heli seat (`Object.assign(ag, {M: S.HP, p: SEAT[2], pose:'sit'})`), lift 9 m, success card.
- Nuke phases `intro → fly → run (dT < 7.8 km) → drop → boom → done` (+ `dead`). Controls: A/D turn (yaw rate ≤ .22), W/S climb (±38 m/s), F flare, B bay, Space/Enter/click drop. Aim point `impact()` (l.1068) = ballistic ground point under the burst height; aligned when within `OKR 280 m` of T; overshoot teleports back to a 7.4 km re-approach.
- Hit tests are analytic: M134 ray vs sphere `hr·1.15` (l.800–803), rockets `< 5 m`, SAM `< 30 m` / proximity `< 70 m`, flak burst `< 38 m`. **No mesh raycasts** — models can change shape freely, but `hr` should roughly match new silhouettes.

---

## 10. Debug / test hooks

- `G.tkwAir.dbg` (l.1590): `bot` (auto-pilot/aim), `S` getter (state), `E` enemies, `PJ` projectiles, `FL` flares, `jump(ph)` (`'land'` heli; `'run'`/`'boom'` nuke), `sim(sec, dt)` (runs `run1` without drawing: sets `noDraw`, advances `G.time/G.dt`, **clears `G.lights.length`**, resets `PFn`), `aim(ay,ap)`, `spawn(k)`, `look` (function returning `[pos, target]` to override the camera), co-op: `log ids fire flare drop aimAt slot force align sam`.
- URL: `dev.html?mods=…&tkwair=heli|nuke` standalone (heli → nuke chain, only when `!G.tkw`), `&q=`, `&lang=en`, `&touch`, `?god` (no damage), `?step` (hides the "click to aim" hint); in the shell `?tkw=heli|nuke`.
- `source/verify_tkw_online.js` sections `solo/flow/heli/nuke/...`: drives the game by a STEP string (l.26) that **calls every module's `update` and then `prepare` of `people, tkwbase, tkwair, tkwnet` without rendering**, and renders/screenshots via `G.test.run(n, .05)` (core offscreen render + readback to a 2D canvas `#snap`). Screenshots: `air_heli_ko.png`, `air_heli_touch_en.png`, `air_heli_fail_*.png`, `air_heli_ok_en.png`, `air_nuke_touch_en.png`, `air_nuke_ok_en.png`. Checks read DOM (`#tkac`, `#tkaT [data-a=fire|flare]` class `v`, `#tkg div` tags) and `dbg` state; none read pixels or GPU objects.

---

## 11. Game logic that depends on "rendering" data (must survive the port)

1. **Terrain height `gh(x,z)` (l.278)** is the single truth for both the terrain mesh and gameplay: enemy min altitude (+35/+45/+60 m), formation slots (`wingP` l.1213), tracer ground hits, rockets hitting ground, agent running, intro camera clamp, LZ/pad flattening. A Blender terrain must be generated from / baked to the same heightfield (or `gh` replaced by a sampled heightmap that every client has identically — co-op guests compute `wingP` locally).
2. **Nuke ground = plane y = 0**: `impact()`, `BURST`, sites at y 0, host drop validation (`nd` l.1568–1574). New terrain must stay flat at y≈0 over the base and all 16 site positions (or code changes).
3. **Hardpoints** in §4.4 (rotor hubs, gun pivot, seats, door, bay, hinges, fx offsets).
4. **People attached by matrix**: `M: S.HP` — a `Float32Array(16)` that is mutated in place every frame (`S.HP.set(S.HM)`), and guests use `S.LM` (leader heli) for the boarded agent. Three port: parent people under the heli Object3D or keep the matrix contract in the people shim.
5. **`G.project`** for HUD markers (enemy/agent/SAM/"target direction" `.tkmk` ×9, target box `#tkaG` over `[0,30,0]`, release reticle `#tkaR` at `impact()`), and tkwnet call-sign tags. Contract: CSS px from `innerWidth/innerHeight`, third value `w ≤ 0` = behind camera. Today it uses last frame's `viewProj` when called from `update` (one-frame lag; tkwnet calls it in `prepare` after globals = current frame).
6. **`G.cam` written directly** (pos/target/up/fov/near) every frame; `G.sfx.listener` follows it.
7. **Tint/heat per instance** (hit flash, burning) and **emissive fade** (flares) via `G.draw` tint.
8. Pause: core skips `update` while `G.paused`; puffs persist (PF list kept, re-sorted in `prepare`), whereas `G.draw` instances are only queued in `update` (as far as mod_mesh reads, they are not re-queued during pause). tkwair also mutes loops on pause in `prepare`.

---

## 12. Render touchpoints of the friend modules

### mod_tkwnet.js (451 lines)
- `tag(pid, p)` l.195 + `tagDraw()` l.196–205 (called in `prepare` l.448): projects call-sign tags (`#tkg div`, z 4) with `G.project`, translate(-50%,-100%), hidden when behind (`w ≤ 0`) or stale (> 1 frame unless paused). tkwair feeds tags for heli/bomber mates.
- `avSync` l.230–248 (base segment only, `av.on`): creates mate avatars with `G.people.add('rok', {hg:9, pm:8, vr:1, gun, p, yaw})`, sets `pose/aim/look/gun/dead/vis` each frame, fires remote shots with `PP.muzzle(P)` + `G.fx.tracer(o,d,380)` + `G.fx.burst('muzzle', .03)` + `G.addLight(o,[1,.7,.35],2.5,4,.05)`, tags at `PP.eye(P)`. Wraps `G.people.ray` (l.425) so avatars are invisible to raycasts.
- `G.paused` control (l.445–446): guests mirror host pause; host broadcasts `tpause`.
- Interpolation buffer `ib(n, angIdx)` l.46–63 (8-slot ring, 150 ms extrapolation) used by tkwair puppets (enemies, rockets, SAMs, mates). Render-independent.
- Snapshot/input binary (l.102–149) is built from game state on mod_net's 50 ms `setInterval` pump, not the render loop.
- DOM overlays: lobby `#tkl` (z 7), chips `#tkp` (z 5), tags `#tkg` (z 4), down banner `#tkd` (z 5), host wait `#tkw` (z 6). Keep as is.

### mod_touch.js (402 lines)
- Tier tweaks for phones (l.20–27): clamps every `G.TIERS[i].dprCap` to 1.5–2, `maxPx` to a per-tier pixel budget, `shadowRes ≤ 4096`; `G.tierCap ≤ 4`; wraps `G.mods.gpu.detect` to start mobile GPUs at tier 1 (l.32–40); auto-raises tier via `G.setQuality` after 20 s of headroom using `G.dyn`, `G.fps`, `G.gpu.fpsTarget`, `G.gpuInfo` (l.385–392). The Three engine must keep these tier fields meaningful (pixel ratio / max pixels / shadow map size) or these become no-ops.
- Pointer-lock emulation: `document.pointerLockElement` getter returns `G.canvas || #c` (l.44), `G.canvas.requestPointerLock = () => {}` in `init` (l.297), synthetic `mousemove` dispatched on `G.canvas` (l.55). → The Three renderer canvas must be `G.canvas` (keep id `c`) before module `init`.
- `T.ext()` (provided by mod_tkw l.297–298/408) → during air segments returns `{n:'tkw', move:0, look:0, set:''}`; tkwair's own overlay `#tkaT` (z 3) takes all touches (look drag, joystick for bomber on the left 45 %, buttons fire/flare/bay/drop).

### mod_net.js (443 lines)
- **No render touchpoints** (only `G.err`, `G.net`, `G.lang`, `G.VERSION`, `G.params`, `G.register`). Its pump is a 50 ms `setInterval` (l.375–378), independent of `G.tick` — unaffected by switching to `renderer.setAnimationLoop`.

---

## 13. What a Three.js port of this slice needs

### Keep as is (no change, or only names)
- All simulation: phases, AI, waves, hit tests, damage, flares/SAM guidance, bomb ballistics, co-op enc/dec/messages, `dbg` hooks, HUD DOM/CSS (`#tka`, `#tkaT`), WebAudio rotor, input/pointer-lock code (needs `G.canvas` = renderer canvas).
- `gh/rx/hf/FZ/LZ/AGP` terrain functions (gameplay truth).
- `camSet` writing `G.cam` → engine syncs a `THREE.PerspectiveCamera` (`position`, `up`, `lookAt(target)`, `fov` in degrees, `near`) each frame.
- Calls to `G.draw/G.fx/G.addLight/G.project/G.setEnv/G.shadowFocus` if the new engine keeps these APIs (recommended: zero edits to gameplay code).

### Rebuild
1. **Model source**: replace `buildHeli/buildEnemies/buildLand/buildNuke` (l.130–390) with glTF assets embedded in the HTML. Simplest compatible path: export each moving part as its own named node with origin at its pivot and keep the current names (`tka_kh`, `tka_kr`, `tka_ktr`, `tka_g`, `tka_gb`, `tka_nka/nkar/nkat`, …, `tka_bdl/bdr`), so existing `G.draw(name, M4.mul(M, M4.trs(HUB, rot)))` calls keep working. Export hardpoints as empties and read them into `ED`/constants (or verify they match). Keep the procedural builders as a fallback (e.g. missing asset / Very Low).
2. **`G.draw(name, mat4, tint)` shim**: per-name `InstancedMesh` pool (per sub-mesh/material of the glTF), instance count reset per frame, `instanceMatrix` from the column-major Float32Array (same layout as THREE.Matrix4.elements), per-instance colour multiplier + heat (TSL attribute → emissive orange noise like mod_mesh's `h*(5,1.2,.2)+h³(6,6,4)`), emissive fade for flares. Frustum culling per instance (today sphere test in mod_mesh). Shadow casting for all.
3. **PUFF → TSL**: one `InstancedBufferGeometry` quad (or `SpriteNodeMaterial`) with 5 `vec4` instance attributes, `CustomBlending One / OneMinusSrcAlpha` (premultiplied), `depthWrite:false`, depth test on, single draw, CPU far→near sort as today, `renderOrder` after fx particles (today fx draws before tkwair in the transparent pass). Needs TSL versions of the shared `skyBase()` / `fogAt()` and a 256² noise texture (or TSL noise) so puffs sit in the same atmosphere. Better-quality options: rotor blur as a TSL disc mesh child of the hub (+ real blade motion blur), mushroom cloud as raymarched/volumetric TSL or textured flipbook puffs with soft particles (depth fade), shock ring as a decal/ground projected ring, fireball as bloom-driving emissive sphere.
4. **Point lights**: `G.addLight` → fixed-size pool of `PointLight`s (count per tier = `Q.lights` 2..8, never add/remove at runtime to avoid node-material recompiles), intensity `int·(life/max)²`, `distance = radius`. Keep `G.lights` a plain array (tests do `G.lights.length = 0`).
5. **Shadows**: map `G.shadowFocus/G.shadowRange` onto the sun `DirectionalLight` shadow camera (ortho ±range around focus, texel snapping) or a CSM whose first cascade honours the range (14 m cabin vs 950 m base).
6. **Env**: `G.setEnv` keys (incl. `cloudBase/cloudTop`, `exposure`) → sky/fog/sun/tonemapping uniforms (sky slice). Emissives and fireball are HDR (3–40) → HalfFloat targets + bloom + same exposure.
7. **`G.project`**: `v.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)` → same `[x, y, w]` (w = clip w), CSS px from `innerWidth/innerHeight`. Prefer the current-frame camera (removes today's 1-frame lag).
8. **Test harness**: reimplement `G.test.run/snap` (offscreen render + readback) for WebGPU and WebGL2 backends; keep `prepare()` callable without a following render (the STEP harness calls it).
9. **Nuke terrain**: add ground around the base (now pure haze below the horizon) — must be flat at y 0 under the base and the 16 site positions.

### Risks / gotchas
- **Depth range**: near .05 m (cabin) with 10–16 km views; engine relies on reversed-Z infinite far. In Three use a reversed depth buffer if the r187 WebGPU backend supports it on both backends, else `logarithmicDepthBuffer` (costs early-Z; check node-material support), or split cabin and world rendering.
- **First-person cabin**: interior walls, floor, bench and door frame are seen at ~0.3–1 m; the Blender heli needs a proper interior and a hull cut-out exactly where the gun swings (yaw −1.15..0.95, pitch −0.85..0.35 around PIV), or the gun/view clips.
- **Coordinate convention**: model +Z nose, +X port. For the Blender → glTF (Y-up) exporter: nose toward Blender −Y, port side toward Blender +X, top +Z; origin at the part's pivot.
- **Terrain/height consistency** for co-op (all clients compute positions from `gh`); version gate already blocks mixed builds.
- **Current look depends on mod_mesh quirks** that won't carry over: emissive ×2.8 at low sun; "waterline" darkening of surfaces below world y ≈1.2 m (the nuke base slab at y .2 is rendered ≈40 % darker); naval hull-curvature normal bend and steel-plate noise on glossy materials (helis, bomber). Re-tune colours rather than replicate.
- **Faceted vertex-colour camo and decals** (roundels are stacked discs offset .006 m along the normal) → replace with textures in Blender; z-fighting risk disappears.
- **Instance counts are small** (heli: land 1, helis ≤ ~16 incl. mates/enemies × 3 parts, rockets ≤ 8; nuke: base 1, bombers ≤ 4 × 4 parts, AA ≤ 13, SAM ≤ 3, missiles ≤ 6, flares ~24–40), so draw calls are not the bottleneck; the 2 600 trees and the 42k-tri terrain become the main cost with high-poly Blender assets → instancing + LOD.
- **Transparent ordering** between PUFF and fx particles is by module order, not depth; mushroom-cloud overdraw (≤ 84 big billboards up to ~1 km radius) is the heaviest fill cost on low tiers.
- **Pause**: a retained Three scene would keep showing the frozen frame (fine, arguably better); make sure the `G.draw` shim doesn't clear instances on frames where `update` didn't run, or clear them consistently.
- **mod_touch** mutates `G.TIERS` fields and wraps `G.mods.gpu.detect`; keep those fields/hooks or port the logic.
