# TKW ground slice: flow, night base map, base segment, emblems — what exists and what a Three.js r187 port needs

Scope: `source/mod_tkw.js` (422 lines, shell/flow/UI), `source/mod_tkwmap.js` (544, the night base: geometry + collision + lights + the only WGSL in this slice), `source/mod_tkwbase.js` (852, base infiltration gameplay, AI, co-op glue, HUD), `source/mod_tkwemb.js` (111, unit emblems as embedded WebP + DOM). Line numbers are from branch `claude/vigilant-lovelace-4stusw`. Coordinates: metres, Y up, **+Z = north**, base centre = (0,0,0), yaw 0 = facing +Z, `fwd(yaw,pitch) = [sin y·cos p, sin p, cos y·cos p]`.

## 0. TL;DR

- **Only one WGSL module in this slice** (mod_tkwmap L377-475): 2 vertex + 2 fragment entry points = **2 pipelines**: (1) `vs/fs` draws the *entire* static night base as **one indexed mesh** (85,681 verts, 63,463 tris, 40-byte vertices, 17 material IDs switched in the fragment shader, one `drawIndexed`), (2) `vb/fb` draws the 4 searchlight beams as additive cones generated from `vertex_index` (`draw(72, 4)`). There are not five shaders; mod_tkw, mod_tkwbase and mod_tkwemb contain no GPU code. mod_tkwbase adds one procedural CPU model (the cyanide syringe, `G.gunModels.syr`, drawn by mod_people's prop/gun path).
- **Everything else in the slice is DOM + game logic** that can stay as-is: menus, cards, credits, HUD, radio panel, emblems (5 WebP data URIs, 80 KB binary) and all AI/co-op code.
- **Game logic depends on CPU copies of the scene**: the AABB list `S` (290 solid boxes) + `LOS` (134 foliage boxes) + `M.dyn` (parked heli) + analytic terrain `gh(x,z)` give `M.solid / M.see / M.collide / M.ground / M.path` used by the player, AI vision, bullets (mod_arms adapter), darts and the nav graph. `M.light(p)` / `M.inSpot(p)` / `M.zone(p)` re-implement the shader's lamp/spotlight/moon lighting on the CPU so guards see you less in the dark. These are produced *by the same `build()` calls that emit the visual mesh* — the main port risk is visual/collision/light drift once the mesh becomes Blender glTF.
- **Render API used by the slice**: `G.cam` (pos/target/up/fov rad vertical/near), `G.project` (HUD markers), `G.setEnv` (night), `G.lights` / `G.addLight` (muzzle flashes, dart glow, fake people lights), `G.shadowFocus/Range`, `G.fx.burst/tracer`, `G.people.*` (add/remove/fp/muzzle/props/hop), `G.ruins.ext` (parked Mi-8), `G.gunModels`, hooks `opaque/transparent/prepare/update/onQuality`, `G.shader/G.layout/G.HDR/G.DEPTH`, `G.Q.level`, `G.canvas` (pointer lock), `G.gpu.pick` (graphics menu).
- **Port plan in one line**: keep `build()` as a *collision/light/nav-only* data builder (same coordinates), render Blender-made glTF models placed at exactly those coordinates (trees instanced at `M.trees`), drive Three lights from `M.lamps` / `M.spots` / `M.moon`, keep `G.cam`/`G.project`/hook semantics so mod_tkw, mod_tkwbase and the tests do not change.

---

## 1. mod_tkw.js — game shell (`G.tkw`)

### 1.1 Flow (solo `run(from)`, L71-86)
`home → 멀티플레이 panel → 바로 진행 (solo)` or `방 만들기 / 방 참가 (G.tkwNet lobby)`.
Solo chain (each step = a black title card `card(lines,{hold,mid,out,emb,buttons,cls})`, L21-34):
1. Card "스토리 · 대한민국편 / 북한 기지 : 고선옥을 찾아서 / 플레이어 · 국정원 요원 김민수 / K2 소총 · K5 권총 · 주먹 · 청산가리 주사기" (hold 3.4 s). `mid` (700 ms in = full black) → `baseStart()` → `G.tkwBase.start({cp, obj, note, onDone, onFail})`. Waits on `T._baseDone`.
2. `airSeg('heli', …)` (L64-70): role card with emblem `'808'` (wolf) → at card `mid`: `G.tkwBase.stop(); airStop(); T.obj('')` → at card `out`: `airGo('heli')` → `G.tkwAir.start(seg,{onDone,obj,lang})` (sets `G.tkwMap.on=false`). If tkwAir is missing / returns false → card "헬리콥터 구간 / 준비 중".
3. `airSeg('nuke', …)` role card emblem `'cia'`.
4. End card "제 3차 한국전쟁 / 끝" → `stopAll()` at black → `credits(1)` → home.
Death in base: `failed()` (L94) card "임무 실패 / 북한군에게 당했다" buttons 체크포인트에서 다시 (→ `G.tkwBase.retry(); lock()`) / 처음 화면으로 (→ `toHome()`).
`T.start(from)` L87; `?tkw=base|heli|nuke` jumps in (L413), `?tkwcr` opens credits (L414), `?god` = no damage (read in tkwbase `hurt`).

### 1.2 Online flow (host-driven, L112-174)
`T.netGo(seg,{cp,late})` (L120-129) = same cards, but the segment is whatever the host's `tgo` says; `ngo = {seg, e: ep, cp, st, cd, fail}` guards against stale epochs. `netFailed()` (host, L130), `gWait()` (guest wait card, L142), `T.netFail / netRetry / netBack / netClosed` (L152-174). Base segment starts with `G.tkwBase.start({cp, net:{role,pid,slot,late}, …})`. None of this touches rendering.

### 1.3 Screens (all DOM inside `G.ui`, CSS injected in `init` L313-359)
| id | what | z |
|---|---|---|
| `#ov.tkh` | home: CLKKY STUDIO / THIRD KOREAN WARS / 제 3차 한국전쟁; panels `data-p=home` (멀티플레이 · 설정 · 크레딧 · [게임 종료 PC app]) and `data-p=mp` (방 만들기 · 방 참가 · 바로 진행 · 뒤로); `v1.00` label, `.upd` update button | — (left gradient over the 3D home scene) |
| `#tkcard` | title/role/fail cards (black, fades 0.6 s), optional emblem `<img class=tke-c>` | 8 |
| `#tkm` | pause (계속하기 · 설정 · 체크포인트에서 다시 · 처음 화면으로 · 방으로 돌아가기 · 방 나가기), confirm `cf`, settings (난이도 쉬움 fixed · 그래픽 자동/낮음/보통/높음/최고 · 소리 · 마우스/시점 감도 · 언어) | 7 |
| `#tkc` | credits roll (52 s, black bg, emblem row) | 8 |
| `#tko` | objective box (top-left) + `small` sub line | — |
| `#tkn` | short note (top centre) | — |
| `#tkt` | toast | 9 |

Graphics buttons: `G.gpu.pick(q)` with `q ∈ {'', 'Low','Medium','High','Max'}` (fallback `G.setQuality`), saved in `localStorage 'tkw-cfg' = {q, vol, sens}` (L12-13, L387). The 10-tier engine is selected through those names.

### 1.4 Input / shell glue
- Keyboard nav for menus (L271-286), Esc → pause, F11 fullscreen in desktop apps.
- Pointer lock on **`G.canvas`** (`lock()` L110, canvas click L402); losing it while `G.tkwBase.live()` or `G.tkwAir.live()` opens pause (L287-292); `visibilitychange` → pause.
- **Mouse sensitivity is applied by patching `MouseEvent.prototype.movementX/Y`** (L404-407) — any engine must keep using raw `movementX/Y` reads (no Three.js controls).
- `G.desktop` (L230-235: menu/pause/resume/back/settings/toTitle/hold) and `G.lobby.back()` (L268) are the hooks mod_touch and the apps call. `G.touch.ext = tExt` (L295-300) tells mod_touch which control set to show.
- `update(dt)` (L416-420): shows the update button; **if home or credits → `homeCam(dt)` + `G.tkwMap.night()`**; else if air segment or not base → `G.tkwMap.on = false`; feeds `G.sfx.listener(G.cam.pos, dir)`.

### 1.5 Home camera (`homeCam`, L303-309) — the only camera this file writes
`M.on = true; M.alarm = 0; M.sweep(dt)`; orbit `a = homeT·0.045 + 2.2`, radius 74 m: `pos = [sin a·74, 26 + 4 sin(homeT·0.11), cos a·74 − 4]`, `target = [sin(a+0.9)·14, 2, cos(a+0.9)·10 + 6]`, `fov = 0.9 rad` (51.6° vertical), `near = 0.3`, `G.shadowFocus=[0,0,0]`, `G.shadowRange=80`. It also runs behind the opaque black credits (wasted work; a port can skip rendering while `#tkc` is up). Quirk: on home, `M.sweep` runs twice per frame (here and in tkwbase `ambStep`), so searchlights sweep at double speed.

---

## 2. Scenes and camera modes (whole slice)

| Scene | Who owns `G.cam` | What is drawn | Map `on` |
|---|---|---|---|
| Home / credits background | mod_tkw `homeCam` (orbit, r 74 m, h 22-30 m) | night base + ambient patrol puppets (tkwbase `ambSpawn`: all route/pp guards, 60 % of posts, 4 tower guards; no AI vision) + Seon-ok's parked Mi-8 (`heliPark`) | true |
| Base segment (first person) | mod_tkwbase `player()` (L361-381): eye = feet + 1.62 (−0.62 crouch, + jump, head-bob ±0.025/0.04), `fov = (1.13 + 0.06 running)·fovK` rad (64.7° vertical, ADS narrows via mod_arms `view.fovK`), `near = 0.08`, `up` tilted on death; `G.shadowFocus = me.p`, `G.shadowRange = 60` | night base, 16 enemies, Seon-ok + 2 escorts, Mi-8 (parked → lifts off), first-person arms/gun (`G.people.fp`), thrown syringes, co-op avatars (mod_tkwnet), fx | true |
| Death | same, `dk` 0→1 over 1.1 s: eye drops 1.1 m, yaw +0.5, pitch → 0.25, camera rolls | — | true |
| Cards (between segments) | previous owner (scene keeps rendering under the black `#tkcard`) | — | toggled at card `mid` |
| Heli / Nuke | mod_tkwair (other slice) | own terrain/aircraft | **false** |
| Paused | unchanged (`G.paused` ⇒ dt = 0, frame still rendered) | — | — |

Camera convention to preserve: `G.cam = {pos, target, up, fov (radians, vertical), near}`; core builds a reversed-Z infinite-far projection (`M4.persp`, core.js L24) and `G.cam.viewProj` in `writeGlobals()`; `G.project(p)` (core L431) returns `[x_css, y_css, w]` using `innerWidth/innerHeight`, valid only after a frame has been written (the online test renders before reading tags: verify_tkw_online.js L314).

---

## 3. mod_tkwmap.js — the night North-Korean base (`G.tkwMap`)

### 3.1 Terrain (CPU, analytic) — L13-18
```
gh(x,z): r = hypot(x,z); r < 118 → 0 (flat base disc)
  k = smoothstep(118,260,r)·(9 + 7 sin(0.013x+1)·cos(0.011z) + 4 sin(0.031x+0.027z))     // rolling hills
  + smoothstep(260,1600,r)·(160 + 90 sin(3θ+1) + 50 sin(7θ))                             // mountain ring, θ = atan2(z,x)
M.ground = gh
```
Sampled heights (x-axis / z-axis): r150 → 0.8/0.7 m, r200 → 3.4/1.5, r260 → 6.3/6.0, r400 → 14.9/5.1, r800 → 85/28, r1600 → 244/69, r2800 → 239/76. Everything the player can reach (`M.collide` clamps to r ≤ 125 m) is at y = 0, so in practice only trees/darts/rays use non-zero ground.

### 3.2 Layout constants (L21-36) — keep these exact in any port (AI routes, nav points, tests and net snapshots use them)
- Fence `FX=60, FZ=45, FH=3.2` (120 × 90 m, 3.2 m high); `HOLE = z∈[-30,-27]` on the west side (`M.HOLE = [-60,0,-28.5]`); closed south gate half-width `GATE=6`.
- `M.START = {p:[-92,0,-40], yaw:1.2}` (SW forest), `M.EXTRACT = [-88,0,8]` (NW forest clearing), `M.HELI = {p:[38,0,28], yaw:-π/2}`, `M.HQ = {x0:-12,z0:14,x1:12,z1:28}`, `M.OFFICE = [8,0,24]`, `M.TOWERS = [[-56,-41],[56,-41],[-56,41],[56,41]]`.
- `ROADS` (asphalt rects `[x0,z0,x1,z1]`): `[-3.5,-75,3.5,12.5]`, `[-54,8,54,12.5]`, `[-54,-22,54,-18]`, `[14,-18,19,8]`; `PARADE = [-14,-14,14,4]`. The same arrays are baked into the WGSL (`RD` constant array) — CPU and shader share them.
- Interior zones `ZONES` (rect + ceiling `ZH`): 1 barracks `[-49.8,18.2,-22.2,26.8]` h 3.49, 2 HQ `[-11.8,14.2,11.8,27.8]` h 3.79, 3 gate hut `[6.2,-43.3,9.3,-40.7]` h 2.79.

### 3.3 Mesh builder (CPU, L39-75) and vertex format
- One growing array `V` of 10 floats per vertex = **40 B: position xyz, normal xyz, colour rgb (or uv in .xy for special materials), material id (float)**; index array `X` (uint32). Built once in `init()` → GPU buffers, then `V = X = null`.
- Primitives: `quad(a,b,c,d,n,col,m,uv)`, `box(x0,y0,z0,x1,y1,z1,col,m,{solid,los,nb,tc,tm})` (6 quads; **pushes a collision AABB into `S` unless `solid:false`**, or into `LOS` if `los`), `cyl(x,z,y0,y1,r,n,col,m,cap,r1)` (cone/cylinder, no collision), `grp(x,z,yaw,fn)` (build at origin then rotate+translate the vertices *and* the AABBs created inside — exact only for 90° steps; crates use arbitrary yaw so their AABB is the rotated box's bound).
- Higher-level builders: `wall()` (axis-aligned wall with door gaps 2.25 m high and window quads on both faces, L85-98), `bld()` (4 walls 0.25 m thick + roof slab with 0.35 m overhang, 0.22 thick; `hollow` adds ceiling quad (m13) and linoleum floor (m12); non-hollow pushes one solid AABB for the whole building, L100-111), `lampPost()`, `inLamp()`, `crate()`, `sandbags()`, `drum()`, `truck()`, `jeep()` (L112-146).
- Stats from running `build()` in a stub harness: **verts 85,681 · tris 63,463 · solid boxes 290 · LOS boxes 134 · lamps 30 (22 outdoor, 2 barracks, 5 HQ, 1 gate hut) · trees 520 · nav points 57 with 196 edges**. Breakdown: terrain grid 13,968 verts / 27,648 tris (97 rings × 144 sectors, ring radius `2800·(j/96)^2.15`), pines ≈ 104 verts each ≈ 54k verts (63 % of all vertices), everything else ≈ 18k verts.

### 3.4 Material IDs (fragment shader branch on `m`, L433-453)
| m | Used for | Shading |
|---|---|---|
| 0 | terrain | `ground()`: dirt inside fence (+0.5 m) with dark patches; grass outside; pine-needle forest floor from r 66→80; rock where r > 150-400 and N.y < 0.85; asphalt roads (SDF of `RD` rects, AA via `fwidth`), parade concrete with 4 m joints; helipad: concrete disc r 9.4, yellow ring at r 7.6 (0.5 wide), white "H" (bars 0.64 wide, ~3.2 × 5.2 m) — **all procedural, no decals/textures** |
| 1 | concrete walls | noise stains + darker grime below 1.2 m |
| 2 | corrugated metal (roofs, warehouses, tower roof) | normal perturbed by `sin((x+z)·22)` ridges, gloss 0.3 |
| 3 | wood (crates, tower, furniture) | grain noise |
| 4 | painted metal (vehicles, posts, cabinets, drums, generator) | noise, gloss 0.22 |
| 5 | lit window | emissive colour × (1 − window-bar grid), slight flicker; albedo 0.05 |
| 6 | chain-link fence + barbed-wire outrigger + gate leaves | diamond mesh by `discard` when near (`px < 0.06`), **screen-door 1/3 dither when far** (`(x+y)%3`); gloss 0.5 |
| 7 | pines (trunk + 3 cones) | noise |
| 8 | canvas (truck cargo cover, jeep top, tent roof) | noise |
| 9 | emissive bulbs (lamp heads, ceiling lamps, LEDs, helipad edge lights) | `em = colour` (HDR values 2-7) |
| 10 | flags (parade 3.4 × 2.2 m, office wall 4 × 1.9 m, office pole 1.4 × 0.95 m) | procedural fictional "후조선" flag from uv: dark-red field, navy top/bottom bands with light pinstripes, gold ring, light disc, black 5-point star; fake wave shading `sin(u·9 − 4t)` (no vertex motion) |
| 11 | sandbags | staggered brick pattern 0.6 × 0.35 |
| 12 | interior floor | 0.6 m linoleum tiles, gloss 0.35 |
| 13 | interior ceiling | noise |
| 14 | dark glass (unlit windows, truck/jeep windscreens) | albedo ~0.02, gloss 0.9 |
| 15 | portrait frame in office (1.0 × 1.1 m) | gold frame + faceless dark silhouette |
| 16 | wall operation map in intel room (5.5 × 1.7 m) | procedural parchment, green patches, blue river, red circle |
| 20-24 | the 5 intel items | colour + pulsing emissive `·u.t.w`; **vertex shader moves them to y = −80 when `M.items_on[k] < .5`** (picked up) |

### 3.5 Lighting model (WGSL `fs`, L428-461)
`c = al·lamps(P,N,zone) + al·pointLights(P,N)`; outdoors add moon diffuse `ml·max(N·moon,0)` + moon ambient `ml·0.28·(0.6+0.4N.y)` + `ambAt(N)·0.6` + Blinn spec `gl·ml·pow(N·H,40)`; indoors only `al·0.012`; then `+ em`, then core `fogAt()`.
- `lamps()`: up to 32 lamps from the uniform, falloff `(1 − d/r)²·(0.85·N·L + 0.15)`, **only lamps whose zone == the fragment's zone** (zone from `P + N·0.03` against `ZONES`/`ZH`) — this is how light does not leak through walls (no shadow maps anywhere). Spotlights (outdoor fragments only): colour (0.82,0.9,1)·I·smoothstep(cs, mix(cs,1,0.5), cosθ)·(0.9 N·L+0.1)/(1+0.0022 d²).
- Moon: `M.moon = {dir: norm(-0.45,0.62,0.5), col:[0.55,0.66,0.95], I:0.16}` — lighting only; mod_sky draws stars but **no visible moon disc**.
- `M.night()` = `G.setEnv({sunEl:-9, sunAz:200, cloud:.25, haze:.25, indoor:0, exposure:2.6, fogDen:1/1400, sea:0})`, called every frame on home and in base. Sun colour is 0 at −9° so the core sun shadow pass is irrelevant here (the map has no `shadow` hook at all).
- Quirk: `peopleLights()` (L500-508) pushes into `G.lights` every frame (flag `tkw:1`, life 10): a fake "moon" point light 2,500 m away (radius 5,000, rgb moon·0.0042, I 100), the 3 nearest same-zone lamps (I·0.9, r·1.05) and, outdoors, one light 2.2 m above each searchlight hit point (I 2.4, r 7.5). They exist to light the skinned characters, but because the map shader also calls `pointLights()`, the map receives them too (near lamps counted twice, zone-unaware). Visual tuning in a port will differ; that is fine.

### 3.6 Uniform block (`UB`, 332 floats = 1,328 B, written in `prepare` each frame when `M.on`, L489-498)
`t` = [time, alarm, Q.level, items glow 1] (alarm and Q.level are uploaded but **unused** in WGSL) · `moon` = [dir, I] · `mc` = [col, 0] · `it` = items_on[0..3] · `it2.x` = items_on[4] · `zh` = zone ceilings · `bl` = beam length per spot · `zr[4]` = zone rects · `sp[8]` = per spot (origin xyz, cos half-angle) + (dir xyz, I or 0 if off) · `lm[64]` = per lamp (pos xyz, radius) + (rgb·I, zone).
Bind group 1 = this buffer only; group 0 = core globals (viewProj, cam, noiseTex, linSamp, lights, fog...).

### 3.7 Pipelines and hooks (L477-543)
- `init`: `build()`, create VB/IB/UB, bind group layout (1 uniform), `G.shader(WGSL,'tkwmap')` (core prepends `G.WGSL`), `spotDir` for each spot; sets `M.stats`.
- `onQuality({msaa})`: rebuild `pipe` (vs/fs, `cullMode:'none'`, depth32float **greater** (reversed Z), write on, target `G.HDR` rgba16float) and `pipeB` (vb/fb, additive one+one, depth test greater, no write) for the MSAA count.
- `update`: `peopleLights()` (runs even when off: it only removes its lights).
- `prepare`: upload `UB`.
- `opaque(p)`: one `drawIndexed(nIdx)` (190,389 indices).
- `transparent(p)`: `draw(72, spots.length)` — 24 triangles per instance: apex at the lamp, rim at `o + dir·len + (x cos a + y sin a)·len·tan(halfAngle)`; fragment = (0.5,0.56,0.66)·I·0.0042·(pow(1−k,1.6)·0.75+0.06), bright at the apex fading to the rim; **no soft depth fade, no noise, no ground pool decal**.
- Everything is gated on `M.on`.

### 3.8 Searchlights (data + motion, L198, L509-517)
4 spots, origin `[tx ± 1.1, 7.75, tz ± 1.1]` (inner corner of each tower), `base` yaw points at the base centre (±0.94 / ±2.2 rad), pitch −0.32 start, `cs = cos(0.11)` (6.3° half-angle), `I = 15`, `on = 1` (set to 0 when the tower guard dies). `spotDir(s)` computes `s.dir`, `s.len = min(dist to ground plane, 70)` (≈ 24.6 m at rest) and `s.hit`. `M.sweep(dt, track)`: idle sweep `yaw = base + 0.62 sin(0.23t + 1.7i)`, pitch −0.2…−0.3, rate 0.8/s; with `track(i)` returning a point, follows it at rate 2.4/s (tkwbase passes the spotted player's position when the tower guard is alive, sees him and alarm/alert/sus > 0.6). The co-op snapshot carries yaw/pitch/on per spot; guests call `M.sweep(0)` only to recompute dir.

### 3.9 CPU geometry API (what gameplay calls) — pure JS, renderer-independent
| function | lines | semantics | callers |
|---|---|---|---|
| `M.ground(x,z)` | 18 | analytic height `gh` | collide, darts, arms adapter |
| `M.solid(o,d,max)` | 335-339 | ray vs `S` ∪ `LOS` ∪ `M.dyn` (slab test) + ground plane at `ground(o.x,o.z)` → first hit distance or `max` | AI vision (`M.see`), mod_arms bullets via adapter `solid`, darts, throw-origin check, test |
| `M.see(a,b)` | 340 | `solid(a→b) ≥ |b−a| − 0.05` | AI vision, body discovery, co-op validation (`bj`), `slotP`, `nearMate` |
| `M.collide(p,r=.3)` | 341-352 | circle vs AABBs overlapping body height (`p.y+0.4 … p.y+1.7`), 2 iterations, push out; clamp to r ≤ 125 m; sets `p.y = ground` | player, enemies (r .28), slots |
| `M.zone(p)` | 353 | 0 outdoor / 1 barracks / 2 HQ / 3 gate hut | light, AI (other room → sight × 0.5) |
| `M.light(p)` | 354-359 | CPU mirror of the shader: base 0.08 (0.05 indoors) + Σ same-zone lamps `I·(1−d/r)²·0.75` (d measured to p + 1 m) + outdoors 3·smoothstep per lit spot cone | AI sight range `cl(.25 + lit·.55, .3, 1.5)`, enemy hit chance, body-found range |
| `M.inSpot(p)` | 360 | inside a lit cone (+15 % margin) | AI (tower spot → sight ≥ 56/27 m, suspicion × 2.2) |
| `M.clearPath(a,b)` | 314-319 | 6 rays (3 lateral offsets ±0.3 × heights 0.4/1.1) vs `S` | nav graph build, AI path shortcuts |
| `M.path(a,b)` | 361-373 | Dijkstra over 57 hand-placed `M.nav` points (edges = mutually clear and < 46 m) | AI `goTo` |
| `M.sweep(dt,track)` | 510-517 | searchlight motion | home, base |
| `M.night()` | 486-488 | night `G.setEnv` | home, base |
| `M.build()` | 149-312 | rebuilds everything (test only; `init` calls it once) | — |
| data | | `M.boxes (=S)`, `M.los`, `M.dyn`, `M.items [{k,name,p,got,pend}]`, `M.items_on[5]`, `M.spots`, `M.lamps [{p,c,I,r,zn}]`, `M.trees [[x,z,s]]`, `M.nav`, `M.navE`, `M.moon`, `M.alarm`, `M.on`, `M.stats`, `M.FENCE` | |

Gameplay-relevant facts hidden in the collision data: fence panels are solid AABBs in `S`, so **guards cannot see or shoot through the chain-link fence** (only through the west hole and over/around it) even though it renders see-through; tower AABBs cover only the leg area up to 6 m (`[t±1.45, 0…6]`), so platform guards are not inside a box; non-hollow buildings are one big solid box; pine trunks within r < 160 are solid (0.5 s m square, 3 s high) and their crowns are LOS-only boxes (3 s m square, y 1.7 s…7 s); `M.dyn = [[24,0,26.6,43,4,29.4]]` is the parked Mi-8 while it sits on the pad.

---

## 4. mod_tkwbase.js — base infiltration segment (`G.tkwBase`, `G.tkwChars`)

### 4.1 Segment rules
Phases `S.phase`: `'intel'` (steal 5 intel items with [E]) → `'escape'` (reach `M.EXTRACT`, < 4.5 m solo / everyone in the segment within 6 m online) → `'radio'` (weapons unbound, first-person radio, call 5 units with keys 1-5 or the `#tbr` buttons; each answers after 1.4 s) → `'done'` (2.2 s later `onDone`). Death → 1.7 s → `onFail` (solo) / 10 s respawn next to a mate (online, `TN().down`). Checkpoint `S.cp = {p, yaw, intel[], phase, sgo}` saved on each pickup / phase change (`save`, L407). Always-easy tuning `EZ` (L22). Loadout (L129): `G.arms.bind(adapter())`, K2 (slot 1, held), K5, fists, syringe (key 4), infinite reserves via adapter `inf()`.

### 4.2 Characters (via `G.people`, other slice)
- `SQUAD` (L65-74): 16 enemies — 15 × `'nk'` soldier with AK (2 gate posts, 2 opposite perimeter loops, 1 west loop, 2 HQ door posts, 1 motor-pool loop, 1 helipad post at (28,24), 1 south back-and-forth, 1 tent post at (42,−22), 4 tower guards standing on the 6.18 m platform) + 1 `'nko'` officer with pistol pacing inside the HQ corridor.
- Ko Seon-ok `G.tkwChars.seonok()` = `'nkf'` seed 73 `vr:2` (black officer's uniform) + 2 `'nko'` escorts (seeds 31/32, pistols) in the office; cannot be harmed (bullets 0 dmg, darts bounce, syringe refused).
- Player Kim Min-su: first person `G.people.fp` overridden with `FP = {kind:'rok', hg:9, pm:8, vr:1}` (hair instead of helmet, no armour plates, holster, dark navy civilian tactical clothes); online avatars (mod_tkwnet L235) use the same look via `G.people.add('rok', {hg:9, pm:8, vr:1, gun:'pistol'})`.
- Seon-ok script `seon()` (L447-479): when someone gets within 26 m of (0,20) or 3 s after the first intel pickup she walks `SPATH` to the helicopter (escorts follow with lateral offsets), boards (each `P.vis=false` after 0.6/1.3/2.0 s), door closes (`G.ruins.S.door`), rotor spins up (`G.ruins.S.rotor`), at 8 s lifts off along a scripted curve (32 m up, then forward +x/+z), removed after 24 s (`heliGone`).

### 4.3 AI (`think`, L495-569) — CPU only, uses map queries
States `post / patrol / sus / alert / body / hunt / ko / dead (/ syr)`. Vision `seeP(e,q)` (L187-198): range `(tower 34 | guard 24)·0.8·clamp(0.25 + M.light(q.p)·0.55, 0.3, 1.5)·(crouch .62)·(run 1.15)·(alarm 1.5)·(alert/hunt 1.4)`, raised to `EZ.spot` inside a searchlight, halved across zones; FOV half-angle 0.85 (hunt 1.1; tower 0.55 or π inside its spot); LOS = `M.see(eye, head) || M.see(eye, chest)`. Suspicion → alert (1.8 s to alarm) → alarm: everyone hunts, siren, combat music, calms after 25 s unseen. Running heard within 7 m; bodies found within 12/6 m (lit/dark). Shooting `shoot()` (L224-237) uses `G.people.muzzle(P)` (CPU bone-derived muzzle position + direction), `G.fx.burst('muzzle')`, `G.addLight(mp,[1,.7,.35],6,9,.06)`, 50 % `G.fx.tracer`, hit chance from distance/crouch/movement/`M.light`.
Movement: `goTo()` (L482-494) uses `M.path` + `M.clearPath` shortcuts + `M.collide(P.p,.28)`, re-plans when stuck.

### 4.4 Player (`player`, L361-381)
WASD, walk 3 m/s (crouch × 0.55, ADS × 0.65), run 5.4 m/s, radius 0.3 via `M.collide`, jump via `G.people.hop`, mouse look 0.0022 rad/px × sens, pitch ±1.35. Writes `G.cam` (see §2), `G.people.fp.bob/sway/on`.

### 4.5 Cyanide syringe and darts
- Model (L35-48): registered as `G.gunModels.syr` with mod_guns conventions (origin = right fist, +Z = needle tip; `build(K, lo, lod)` lofts radius profiles: plunger head r 12 mm (mat 32 red), plunger rod r 3.5 mm, finger flange r 21 mm, barrel r 9.5 mm × 113 mm (mat 40 light grey), liquid (mat 24 amber), needle 57 mm r 1.4→0.9 mm (mat 10 steel); total ≈ 0.23 m).
- Stab: target ≤ 1.8 m (mod_arms) → `onSyr` → silent kill. Throw: `throwSyr(hand, dir)` (L288) → dart 34 m/s, gravity 2.6, range 25 m (then drops), sub-stepped ray vs `M.solid` + `dartHit` (vertical cylinder r 0.32, feet+0.1…+1.85) — CPU only. Visual = a `G.people.props` entry `{id:'syr', M: M4.fromDir(p, dir, spin, 1.8)}` (**drawn at 1.8× scale**) plus `G.addLight(p,[.7,.9,1],.35,1.6,.06)` every 50 ms while flying; disappears 3 s after landing.

### 4.6 HUD (DOM, `mkUI` L77-97, `hud` L596-618)
`#tbh` health bar · `#tba` suspicion bar / alarm banner with countdown · `#tbp` pickup prompt · `#tbm` world markers (**positioned with `G.project`**: `?`/`!` at enemy feet + 2.15 m, ◆ on each remaining intel item + 0.55 m with distance to the nearest, extraction marker at y 2.2) · `#tbr` radio panel (5 unit buttons + emblem slot row) · `#tbf` red damage vignette · `#tbx` centre dot.

### 4.7 Parked/lifting helicopter
Drawn by mod_ruins in "heli only" mode: `G.ruins.ext = {heli:1, pose: HE}` with `HE = {p, yaw, pitch, roll}` and `G.ruins.S.rotor` (0…1.2), `G.ruins.S.door` (1 open / 0 closed). Placed at `[38,0,28]`, yaw π/2 on home and in base until it leaves.

### 4.8 Co-op glue (no rendering)
`B.net = {live, joinable, self, enc, dec, ienc, idec, late, gone, hurt, fail}` (L668-707): 293 B snapshot (phase, intel mask, alarm, radio, Seon-ok state, 4 spots × 5 B, NPC poses × 9 B, heli 24 B, 16 enemies × 13 B = 11+1+20+1+27+24+1+208 B). Guests run no AI: `gApply/gStep` interpolate puppets (`TN().ib`) and replay muzzle flashes (`gFire`). Requests `bh bs bj bt bc` / notices `bk bi bd bn` (`wireNet`, L785-829).

---

## 5. mod_tkwemb.js — unit emblems (`G.tkwEmb`)

- **Images, not procedural**: `SRC` (L8-14) holds 5 transparent **WebP data URIs**: `808` (wolf, 256×256), `sdt` (225×256), `sou` (256×256), `cia` (256×256), `fbi` (249×256), ~107 KB of base64 total. Regenerated by `tools/tkw_emblems.js` from originals not in the repo. This is the existing precedent for embedding binary art in the single HTML.
- API: `units, name(u), key(koreanName), src(u), img(u, cls)` → `<img data-emb … alt="이름 마크">`, `row(names)` (credits tile row), `radio = {reset, call(i), ok(i), off, dbg}` (L55-79): `reset` adds 5 dim 26 px slots into `#tbr h4`; `call` pops a large emblem `#tke .p` (z 3) placed by `lay()` (left of `#tbr`, avoiding `#tko`, the crosshair `#tbx` and `#tbh` using `getBoundingClientRect`); `ok` shows ✓ then CSS-flies the emblem into its slot. All DOM/CSS, renderer-independent; used on role cards (`.tke-c`) and credits (`.tke-u`).

---

## 6. Render API surface used by the slice (port checklist)

| API | Where | Semantics today | Port action |
|---|---|---|---|
| `G.register(name, {init, update, prepare, opaque, transparent, onQuality}, 'story')` | all 4 | core hook order: update → writeGlobals → prepare → shadow → opaque+sky → water+transparent → post | keep `update`/`prepare` semantics; `opaque/transparent/onQuality` disappear for tkwmap (scene graph instead) |
| `G.shader`, `G.layout`, `G.HDR`, `G.DEPTH`, `G.dev` | tkwmap | raw WebGPU | replaced |
| `G.cam {pos,target,up,fov,near}` | tkw homeCam, tkwbase player/aimAt, test | world camera, fov = vertical radians | adapter → `THREE.PerspectiveCamera` (fov in degrees, far ≥ 5 km for 2.8 km terrain) |
| `G.project(p)` | tkwbase markers, tkwnet tags, tkwair | CSS px from last written viewProj, `w ≤ 0` behind | must keep identical output (CSS px via innerWidth/innerHeight, `[x,y,w]`) and timing |
| `G.setEnv({...})` | tkwmap `night()` every frame | sun/fog/exposure | map to Three fog/tone-mapping exposure/sky; keep signature |
| `G.lights.push / filter`, `G.addLight(pos,rgb,I,r,life)` | tkwmap peopleLights, tkwbase muzzle/dart | short-lived point lights (≤ Q.lights 2-8 used) | pool of Three PointLights; drop peopleLights hack once characters are lit by real lights |
| `G.shadowFocus`, `G.shadowRange` | homeCam, player | sun shadow cascade centre | at night drive moon/spot shadow centre instead |
| `G.time`, `G.dt`, `G.frame`, `G.paused`, `G.keys`, `G.params`, `G.rng`, `G.clamp`, `V3`, `M4` | all | — | keep |
| `G.Q.level` / `G.gpu.pick(q)` / `G.setQuality` | tkwmap UB (unused), tkw settings | tier selection | keep names; tiers map to Three settings |
| `G.fx.burst('muzzle',p,{dir,size})`, `G.fx.tracer(p,v,speed)` | tkwbase shoot/gFire | particles | fx slice |
| `G.people.add/remove/fp/muzzle/hop/props/ray`, `P.p/yaw/pose/aim/look/gun/vis/dead/_j/_ok` | tkwbase | skinned characters, CPU bones | people slice; `muzzle` and `_j` (head joint at `_j[51..53]`) must stay CPU-computed |
| `G.ruins.ext = {heli:1,pose}`, `G.ruins.S.rotor/door` | tkwbase | Mi-8 drawn by mod_ruins | glTF heli with rotor/door animation driven by the same fields |
| `G.gunModels.syr = {cls, pt, fp, build(K,lo,lod)}` | tkwbase | procedural loft | replace with glTF syringe keeping attach points `pt.mz/h2/eye/gl/c`, `fp.hip/ads` |
| `G.canvas` (pointer lock target), `G.ui`, `G.el`, `G.css` | tkw, tkwbase, tkwemb | DOM | `renderer.domElement` must be `G.canvas`; overlay stays |
| `G.sfx.*` | all | audio | unchanged |

---

## 7. Game logic that depends on rendering internals

1. **Collision/vision/bullets come from the same `build()` that makes the mesh** (`box()` pushes into `S`/`LOS`). Replacing the mesh with glTF does not automatically change collision; changing collision changes the nav graph (computed from `S` at build time), AI behaviour, and the online test's safe spots.
2. **CPU light model mirrors the shader** (`M.light`, `M.inSpot`, `M.zone`) and decides how far guards see (and their hit chance). If the new renderer makes an area look darker/brighter than `M.light` says, stealth feels unfair. Treat `M.lamps` / `M.spots` / `M.moon` as the single source and generate Three lights from them; tune the visual falloff to match `(1 − d/r)²`.
3. **Intel visibility**: shader hides items via `M.items_on[k]`; a port must hide the item nodes (`visible = !it.got`) from the same array.
4. **Searchlights**: cone origin/dir/len/hit are CPU data (`spotDir`), consumed by beams, `M.light`, `M.inSpot`, people lights and the net snapshot. The tower guard death sets `spots[i].on = 0`.
5. **`G.project`** is used for every world-space HUD marker (tkwbase), co-op call-sign tags (tkwnet L199), and air HUD (tkwair).
6. **CPU skeleton**: `G.people.muzzle(P)` for enemy fire origin/direction and tracers; `P._j[51..53]` (head) in `B.dbg.aimAt`; `G.people.ray` for player bullets (the test asserts hit parts).
7. **`G.cam.pos/target`** are read by gameplay: syringe throw origin (eye), pickup selection (look direction cone k > 0.55 within 2.4 m), the arms adapter `eye()/fwd()`, the audio listener.
8. **`M.dyn`** (heli AABB) is toggled by the heli script (park → lift).
9. **Online test `STEP`** (verify_tkw_online.js L26) runs `update` of every module plus `prepare` of `people, tkwbase, tkwair, tkwnet` (not tkwmap) without rendering, then `G.test.run(n, .05)` to render when positions on screen matter. Logic must not move into render callbacks.

---

## 8. Visible objects — inventory with sizes (for the Blender artist)

All positions are world metres (+Z north). "Count" is how many instances the map places. Colours are the current albedo hints.

### 8.1 Terrain and ground
| Item | Size / extent | Notes |
|---|---|---|
| Terrain | disc r 2,800 m; flat (y 0) r < 118; hills 118-260 m up to ~±16 m; mountain ring 260-1,600 m rising to ~100-250 m (3- and 7-lobed ridges) | **must match `gh(x,z)`** (or switch the CPU to sample the same heightmap). Playable area r ≤ 125 m. Night: mostly seen as silhouettes |
| Ground materials | dirt (inside fence), grass (outside), pine-needle forest floor (r > 66-80), rock on steep far slopes | currently procedural noise |
| Asphalt roads | main N-S road 7 × 87.5 m (x ±3.5, z −75…12.5) leaving through the south gate into the forest; E-W 108 × 4.5 m at z 8…12.5; E-W 108 × 4 m at z −22…−18; N-S connector 5 × 26 m at x 14…19 | slightly worn, dark (0.075 albedo) |
| Parade ground | concrete 28 × 18 m (x ±14, z −14…4), 4 m slab joints | |
| Helipad | concrete disc Ø 18.8 m at (38, 28); yellow ring r 7.6 (0.5 wide); white "H" ~3.2 × 5.2 m; 8 edge lights 0.24 × 0.22 m on r 9.2 (alternating green / amber, emissive) | |

### 8.2 Perimeter
| Item | Size | Count / place |
|---|---|---|
| Chain-link fence panel | 3 m wide × 3.2 m high (mesh diamonds ~0.1 m) + barbed-wire outrigger panel 0.35 m out / 0.4 m up | around 120 × 90 m rectangle (~140 panels) |
| Fence post | 0.12 × 0.12 × 3.65 m metal | every 3 m |
| Torn fence hole | 3 m gap at x −60, z −30…−27, curled torn mesh flap | 1 (the player's entry) |
| South gate | two closed leaves 6 × 2.9 m (chain-link), concrete pillars 0.3 × 0.3 × 3.4 m at x ±6, top rail 12 m | 1 at z −45 |
| Boom barrier | red bar 7.2 × 0.13 × 0.12 m at h ~1 m, z −42.8 | 1 |
| Watchtower | 4 wooden legs (Ø 0.2→0.16, 6 m) on a 2.6 m square; platform 3.4 × 3.4 × 0.18 m at 6 m; plank railing 0.97 m; 4 corner posts to 8.5 m; rusty corrugated roof 4 × 4 m at 8.5 m; ladder (6 rungs, 0.4 m wide) on the inner side; searchlight pole at the inner corner | 4 at (±56, ±41) — **searchlight housing not modelled today (light origin at y 7.75)**; model a 0.5 m drum lamp that rotates with `spot.yaw/pit` |

### 8.3 Buildings (walls 0.25 m thick, roof slab overhang 0.35 m, 0.22 m thick)
| Building | Footprint × height | Interior | Place |
|---|---|---|---|
| Barracks 1 (enterable, intel #4) | 28 × 9 × 3.5 m (x −50…−22, z 18…27), concrete | south door at x −36 (1.5 × 2.25 m); 8 windows each long side (1.3 × 1.0 m, sill 1.05) some lit; 10 two-tier metal bunks (5 per row, gap at the door) (1 × 2 m, beds at 0.35-0.55 and 1.5-1.7 m); table 2.8 × 1.8 × 0.78; 2 ceiling lamps; linoleum floor, ceiling | NW |
| Barracks 2 (closed) | 28 × 9 × 3.5 m (x −50…−22, z −10…−1) | none (solid); dummy door panel 1.4 × 2.2 on south wall; windows both long sides | W |
| HQ / command post (enterable, intel #1-3) | 24 × 14 × 3.8 m (x −12…12, z 14…28), beige concrete | doors S (centre, 1.6 m), E and W (z 16.6, 1.4 m); corridor along the south side (z 14-19.5), inner wall z 19.5 with 3 doors (x −8, 0, 8; 1.2 m), partitions at x ±4 → **intel room** (W: table 3.2 × 2.2 × 0.8, wall operation map 5.5 × 1.7 m, 3 filing cabinets 0.6 × 0.8 × 1.8), **comms room** (centre: radio desk 5.6 × 1.1 × 0.82 with two equipment stacks 2.2 × 0.5 × 0.58 and 6 red/green LEDs, table 2 × 1.5 × 0.78, blue-white lamp), **Ko Seon-ok's office** (E: dark desk 2.8 × 1.2 × 0.8, black chair 0.8 × 0.6 × 1.1, wall flag 4 × 1.9 m, framed portrait 1.0 × 1.1 m, standing flag on a 2.3 m pole, warm lamp); corridor: 2 metal benches/boxes 1.4 × 0.6 × 0.9; 5 ceiling lamps | north centre |
| HQ entrance dressing | red sign 5.2 × 0.7 m above the door; two 3.6 m sandbag walls at x ±5.2, z 11.8; two 4 m lamp posts | |
| Warehouse A | 10 × 6 × 3.2 m rusty corrugated metal (x 15…25, z −34…−28) | solid | S |
| Warehouse B | 10 × 6 × 3.2 m grey corrugated (x 31…41, z −36…−30) | solid | SE |
| Gate guard hut | 3.5 × 3 × 2.8 m (x 6…9.5, z −43.5…−40.5), 2 lit windows (W, N), interior lamp | solid (lit interior seen through windows) | by the south gate |
| Command tent (intel #5) | gable canvas roof 5.4 × 4.6 m, eaves 2.5 m, ridge 3.2 m, 4 metal poles, no walls; table 2 × 1.2 × 0.78; radio box 0.7 × 0.5 × 1.1; hanging warm lamp | (45, −26) |

### 8.4 Vehicles
| Vehicle | Size | Count / place |
|---|---|---|
| Military cargo truck (6-wheel, olive) | 7.0 L × 2.6 W × 3.0 H; cab 2.3 × 2.0 × 1.85 (from 0.55 m), windscreen; bed 4.9 m with olive canvas cover to 3.0 m; wheels Ø 0.96 × 0.3 | 3 at x 24/30/36, z −2.5, facing north (third one without canvas) |
| Jeep (UAZ-469-like) | 3.8 × 1.7 × 1.75 m, canvas top, Ø 0.72 wheels | 2 at (44, −3) and (44, 1.5), facing east |
| Mi-8/17-class transport helicopter (owned by mod_ruins) | fuselage incl. tail boom ≈ 22.8 m (z −14.1…8.65 in model space), body 2.5 m wide, ~4.6 m to the rotor hub; 5-blade main rotor Ø 21.3 m; 3-blade tail rotor Ø 3.9 m; sliding door on the port side; external fuel tanks; nav/anti-collision lights; red star on tail boom | 1, parked on the helipad (yaw π/2), lifts off in the script |

### 8.5 Props
| Prop | Size | Count |
|---|---|---|
| Wooden crate (with darker middle band) | cubes 1.1-1.4 m; some 1.2 × 1.2 × 2.4 tall stacks; arbitrary yaw | 18 |
| Sandbag wall | bags 0.58 × 0.34 × 0.64, 3 staggered rows, 1.05 m high; lengths 3.0-4.2 m | 7 (2 at HQ door, 2 inside the south gate, 3 others) |
| Oil drum | Ø 0.6 × 0.9 m, olive or rust | 7 (cluster at x ~47-48, z ~−9…−10.4) |
| Generator | 3 × 3 × 2.6 m metal box | 1 at (22, −9) |
| Street lamp | pole Ø 0.14 × 6 m (two are 4 m), arm 0.65 m, warm lamp head 0.32 × 0.28 × 0.09 | 21 |
| Ceiling lamp | 0.9 × 0.24 × 0.06 m fluorescent box | 8 interior |
| Parade flagpole | 11 m, Ø 0.16; flag 3.4 × 2.2 m (fictional "후조선" flag: dark red, navy top/bottom bands with light pinstripes, gold ring, black star on a light disc); concrete plinth 2.4 × 2.4 × 0.3 | 1 at (0, −2) — good candidate for a cloth-simulated / vertex-animated flag |
| Intel items (pick-ups, emissive pulse) | #0 작전 지도 operation map 0.4 × 0.3 + rolled map 0.6 m (intel room table); #1 암호 문서 cipher papers + storage device 0.3 × 0.2 × 0.05 (comms table); #2 후조선 수립 계획서 red plan folder (office desk); #3 부대 배치도 deployment chart (barracks table); #4 중국군 연락 문서 PLA liaison papers + red folder (tent table) | 5; positions in `M.items` |

### 8.6 Nature
| Item | Size | Count |
|---|---|---|
| Pine tree | trunk Ø 0.36 s → 0.24 s, 2.5 s m; 3 stacked cones (r 2.1 s / 1.6 s / 1.1 s, 3 s m tall each, bases at 1.6 s / 3.5 s / 5.4 s); total ≈ 8.4 s m; s = 0.89…2.06 (≈ 7.5-17 m) | 520, ring r 67-543 m from centre (deterministic `G.rng(5150)`); clearings: base + 7 m, south road corridor, extraction clearing r 9 at (−88, 8), start clearing r 5 at (−92, −40). Need 2-3 LODs + impostor; place from `M.trees` |

### 8.7 Characters and handhelds (other slices, listed for completeness)
NK soldier `nk` with AK (15), NK officer `nko` with pistol (3), Ko Seon-ok `nkf` vr 2 black officer uniform (1), Kim Min-su `rok` vr 1 (player arms + up to 3 co-op avatars); K2 rifle, K5 pistol, fists, cyanide syringe (§4.5, 0.23 m, drawn 1.8× when thrown), walkie-talkie radio (mod_people), AK.

---

## 9. Test and debug hooks

- URL: `?tkw=base|heli|nuke`, `?tkwcr`, `?god` (plus engine-wide `?step`, `?debug`, etc.).
- `G.tkw`: `on, seg ('base'|'heli'|'nuke'|''), ver, cfg, busy (card count), cr, card(), cardEnd(), obj(), sub(), note(), start(from), home(), netGo/netFail/netRetry/netBack/netClosed, credits(), toast(), panel()`, internal `_baseDone`.
- `G.tkwBase`: `on, EZ, S (live state), start, stop, retry(cp), cp(), ambient(v), live(), touch(), net, dbg = {me, E(), seon(), esc(), tp(x,z,yaw), take(k), all(), alarm(), calm(), call(i), hurt(dm), state(), place(p,yaw), aimAt(i,part), see(i,pid,on), syr(i), aimP(p), darts(), takeK(k), callR(i), mates(), fail(), log()}`.
- `G.tkwMap`: `build()` (rebuild), `stats`, `clearPath`, all data arrays (§3.9).
- `G.tkwEmb.radio.dbg()` → `{shown, slots, on, fly, box, log, alt}`.
- `source/verify_tkw_online.js [solo|room|base|flow|heli|nuke|edge|relay]` (Playwright, SwiftShader WebGPU) drives everything above, uses `G.test.run(n,.05)` for rendering, `p.screenshot()` for pictures, `G.tkwMap.solid` and `G.people.ray` directly, sets `G.cam` before `G.arms.dbg.fire`. There is no pixel-comparison test for the map; screenshots are for humans.

---

## 10. Three.js r187 port of this slice

### 10.1 Can stay exactly as-is
- **mod_tkw.js** entirely (DOM shell, flow, net flow, input, settings), provided core keeps `G.cam`, `G.project`, `G.canvas`, `G.gpu.pick` names/semantics. Only `homeCam` writes the camera (keep the same fields).
- **mod_tkwemb.js** entirely (DOM + WebP).
- **mod_tkwbase.js** entirely except two render touch points: the syringe model registration (`G.gunModels.syr.build` → glTF) and the Mi-8 via `G.ruins.ext` (keep the interface; the heli's renderer moves to the new engine).
- **mod_tkwmap CPU half**: `gh`, layout constants, `S/LOS/dyn`, `slab/solidB/solid/see/collide/zone/light/inSpot/clearPath/path/sweep/spotDir`, `M.items`, `M.nav`, `M.lamps`, `M.spots`, `M.trees`, `M.moon`, `M.night`. Split them into a renderer-agnostic "tkwmap-core" (run `build()` with mesh emission turned off, or keep emitting the old mesh for a debug "collision view").

### 10.2 Must be rebuilt
1. **Static world rendering** (replaces `vs/fs`, `opaque`, `UB`, `onQuality`): a Three scene group built from Blender glTF — buildings (barracks ×2, HQ with interior, warehouse ×2, gate hut, tent), fence kit (panel, post, outrigger, torn panel, gate, pillars, barrier), watchtower (+ separate searchlight head node), lamp post (6 m / 4 m), sandbag segment, crate, drum, generator, truck (with/without canvas), jeep, flagpole + cloth flag, helipad lights, interior furniture set, 5 intel items, pine (LODs + impostor, `InstancedMesh` placed from `M.trees`). Place every model at the coordinates in §8 (from `build()`), not where the artist happened to put it.
2. **Terrain**: generate a `BufferGeometry` from `gh()` in JS at load (same polar grid or a better adaptive one) so it can never disagree with `M.ground`; TSL splat material (dirt / grass / needles / rock / asphalt SDF roads / parade joints / helipad markings) or Blender-baked textures for the inner 130 m + procedural far ring. Note asphalt/parade/helipad come from the same `ROADS`/`PARADE`/`HELI` constants — reuse them in TSL.
3. **Lighting**: moon = `DirectionalLight` (dir `M.moon.dir`, shadows centred on the player / home orbit, replacing `G.shadowFocus/Range` meaning); 4 searchlights = `SpotLight` (angle 0.11, position `s.o`, target `s.hit`, intensity from `s.on`), shadow-casting on higher tiers; 30 lamps from `M.lamps` — too many shadowed point lights for forward rendering on mobile and the WebGL2 fallback: **recommend baking static lamp light + AO into lightmaps in Blender** (interiors then stay isolated "for free", replacing the zone trick) and keeping only a few nearest lamps dynamic on high tiers (tiled lighting is WebGPU-only, so it cannot be the only path). Emissive windows/bulbs/LEDs → emissive + bloom.
4. **Searchlight beams** (replaces `vb/fb`): additive cone mesh per spot with TSL soft depth fade, noise/dust, falloff along length and to the edges, plus a ground pool (the SpotLight itself); optional volumetric node material on top tiers.
5. **Special materials**: chain-link fence (alpha-tested texture with alpha-to-coverage / alpha hash so it is TAA-friendly — today far fences dither 1/3 and shimmer), dark glass (reflective, SSR candidate), corrugated metal normal maps, linoleum, flags (vertex wave or cloth anim), intel items (emissive pulse; hide with `visible = !M.items[k].got` / `M.items_on[k]`).
6. **Night environment**: `M.night()`/`G.setEnv` → Three fog matching `fogAt` density (1/1400) and a night sky with stars **and a visible moon** at `M.moon.dir` (absent today); exposure 2.6 must be re-tuned for the new tone mapper.
7. **Heli** (mod_ruins slice): glTF Mi-8 with animated rotor (speed from `S.rotor`), sliding door (`S.door`), lights; pose from `G.ruins.ext.pose`.
8. **Syringe**: glTF model honouring the `pt`/`fp` attach points; thrown dart = the same model at 1.8× with a small point light.
9. **People lighting hack** `peopleLights()` can be deleted once characters are lit by the same Three lights (but keep `G.lights` / `G.addLight` working for muzzle flashes and dart glow).

### 10.3 Risks and decisions to take early
- **Visual ↔ collision drift**: keep `build()` as the authority for collision and nav; import models at its coordinates; add a dev overlay that draws `S`/`LOS` boxes over the glTF scene and a test that compares `M.stats.boxes/los`, nav edge count (196) and a few `M.solid` ray results before/after. If Blender geometry must change (e.g. thicker walls), update `S` and re-run the online base test.
- **Light parity with AI**: `M.light()` drives stealth balance. Generate Three lights from the same table, keep `(1−d/r)²` falloff in mind when tuning, and verify by sampling `M.light` vs rendered luminance at a few spots (dark corner by the hole, under a lamp, inside a searchlight).
- **Interiors**: without the zone trick, unshadowed lamps will leak through walls; baked lightmaps or shadowed lights are required (decide per tier).
- **Fence semantics**: fence panels block AI sight and bullets (they are in `S`) though rendered see-through; keep that unless the design team decides otherwise (it changes difficulty).
- **Tree positions** are deterministic and 134 of them are colliders/LOS blockers: instance the pine at `M.trees`; do not scatter trees in Blender inside r 160 m.
- **Depth range**: near 0.08 m with terrain to 2.8 km; use reversed/logarithmic depth if the r187 WebGPURenderer setup allows, or z-fighting appears on far ridges.
- **Performance**: home screen orbit sees the whole base plus 520 trees; base gameplay has up to 22 skinned characters (16 enemies + Seon-ok + 2 escorts + 3 co-op avatars) plus the first-person arms. Budget draw calls (instancing for trees, crates, drums, sandbags, posts, fence panels; merge static buildings per material) and give each tier a lamp/shadow budget.
- **Single-HTML size**: embedded glTF base64 adds 33 %; prefer meshopt (small decoder) over Draco, WebP textures (precedent: emblems), and lightmaps at modest resolution; decoder wasm must also be inlined.
- **Tests**: keep `G.test.run` and post-render `G.project`; SwiftShader WebGPU must run the WebGPURenderer path (or force the WebGL2 backend in tests); keep all gameplay in `update` hooks because the online test steps logic without rendering; screenshots should still capture the canvas.
- **Pointer lock + sensitivity patch**: `renderer.domElement` must be `G.canvas`, and no Three.js controls should consume mouse events.
