# Slice report: characters (mod_people.js) + effects (mod_fx.js)

Scope: `source/mod_people.js` (862 lines), `source/mod_fx.js` (222 lines), the gun-model registry `source/mod_guns.js`, which builds its meshes *through* mod_people, and every TKW call site. Line numbers refer to the current branch `claude/vigilant-lovelace-4stusw`.
`source/poses.js` is **not** part of this slice. Despite the name, it is a naval (Ship War) Playwright screenshot script (`p1_hero … p9_title`, `G.game.spawn('ssm')`) with no character code. Ignore it.

---

## 0. TL;DR for the design team

* **Characters are 100 % procedural.** The meshes are lofted ring profiles generated on the CPU at startup (`loft()`). There are no SDFs, no textures and no image or model files. Skinning is **GPU linear blend skinning with 2 bones per vertex**, driven by an 18-bone skeleton. The pose comes from an **analytic, hand-written CPU pose generator** (`tgt()`, 30+ named poses) plus **2-bone IK** for arms and legs (`solve()`). There are no animation clips, no keyframes and no ragdoll.
* Almost all gameplay depends only on the **CPU joint data** (`P._j`, `P._mz`, `P._e`, `P._ok`). It never depends on the mesh. Hit detection is CPU **capsules between joints** (`G.people.ray`). There is no GPU readback and no mesh raycast. This means **the whole render side can be replaced without touching gameplay**, as long as the CPU half (`mk/step/tgt/fpose/solve/ray/muzzle/eye/arm/hop`) and `G.mods.people.prepare()` survive unchanged.
* The trap: the CPU pose solve runs inside the **render hook `prepare()`**, and the TKW online test calls `G.mods.people.prepare()` **headless** (verify_tkw_online.js L26). The solve must stay callable without a GPU.
* **Faces, eyes, outfits, insignia and gun materials are all fragment-shader procedural**, written as roughly 200 lines of WGSL. The shader branches on a per-vertex material id (0–43) and per-person parameters. Porting that shader one-to-one to TSL is a large job. Replacing bodies, heads and outfits with Blender glb is the bigger quality win.
* **Key fact for the glb plan:** palette slots 0–17 (`PAL`) are already exactly Three.js `skeleton.boneMatrices` = world · bone · bindInverse. This holds when a glb is authored in **our bind pose** (arms hanging straight down, facing +Z, 1 unit = 1 m, pivots at the `J` joint positions) and the SkinnedMesh has identity `bindMatrix` and identity `matrixWorld`. Overriding `skeleton.update()` to copy PAL drives Blender characters with zero retargeting math. Three r187 `SkinningNode` calls `skeleton.update()` once per frame and keeps `previousBoneMatrices` for TAA velocity (verified in `node_modules/three/src/nodes/accessors/Skinning.js` L245-266).
* **FX are a GPU-compute particle system**: 1 compute pass plus 1 instanced billboard draw, ring buffers, and world-space-noise "volume" sprites. TKW uses only `burst(muzzle|hit|smoke|explosion|flash|launch)`, `trail(fire|missile|jet)` and `tracer`. The water types (spray 3, foam 5, `splash`, `stack`) are naval-only and can be dropped. **mod_fx.js is in the SHARED list (Ship War)**, so the Three version must be a *new* module. The old file must stay untouched.

---

## 1. mod_people.js — map of the file

| Lines | What |
|---|---|
| 4–15 | constants: `NB=20` (palette mats per instance), `MAXP=128` instances, `KIND`, `SIT`, `BD` (pose blend durations), `NA=52` (pose vector length), gun alias table, `hs()` pure hash (no Math.random, for verify_diff), `vmo()` lip-sync from `G.voice.mouth()` (SKW only) |
| 18–38 | `loft(R,n,x0,z0,jt,mt,mir,rot,fn,aw,ex)`: the only geometry primitive. Rings `[y,rx,rz,dx,dz]` along Y, superellipse section (`ex`), capped ends, optional mirror, Y→Z rotation (guns), per-vertex deform `fn`, front-dense angular warp `aw`. **2-bone weights assigned by height**: nearest `jt` entry `[jointY, boneA, boneB, blendWidth]` → `smoothstep`. Material id is per vertex `mt(y)`. |
| 39–84 | heads: `face()` (old smooth face), `face2()` (detailed: nose, brow ridge, lids, cheeks, philtrum, cupid's bow, lips, chin; female variant `FF`), `faceC` = average of both (default `?fv=c`), ring tables `Y1` (29 rings), `Y2` (53 rings), ear lofts `E1/E2` (material .125). `head(l,lo,fm)` builds head0/1/2 and female heads. |
| 85–127 | `body(lo)`: shirt (neck→collar→shoulders→chest→bloused hem), legs (cargo thigh→knee→calf→boot), knee pads (5), arms (deltoid→elbow→cuff→wrist→palm→mitten fingers) + thumb, plate carrier + 4 pouches (5), skirt (15, custom weights to thigh bones), holster (16), epaulets (16), **all headgear in the body mesh**: high-cut helmet + rails + NVG mount (6), steel helmet (7), peaked cap + visor (8), hair cap (9), bun/scarf knot (14). The visible variant is chosen per instance in the VS. |
| 128–153 | built-in fallback guns `gun(k)` (AK/K2/pistol, only if mod_guns is absent), `scope()`, `knife()`, `radio()` |
| 154–418 | **WGSL** (one module, entry points `vs`, `vsS`, `fs`), see §3 |
| 420–454 | skeleton math: `B` (18 model-space bone mats), `T`, `PAL` (Float32Array 128×20×16), `TA`, `IB`, `GL` bundles, head-LOD scratch; `mm`, `rot`, `fk`, `axes`, `ik` (2-bone), `wm(P)` world matrix, `toL(P,q)` world→model, `fem()` |
| 456–607 | `tgt(P,a,t,dt)`: **the pose generator** (writes pose vector `a[52]`) |
| 608–637 | `F` = `G.people.fp` (first-person state) + `fpose(a)` |
| 638–690 | `wax` (weapon axes), `solve(P,a,slot)`: FK spine/head, leg IK + foot, arm IK (2 iterations), weapon bone, muzzle, eye, writes world skin mats to PAL, joint world positions to `P._j`, params to slots 18/19 |
| 691–710 | `mk(kind,o)` person factory (seeded by `G.rng(seed*7919+131)`), `step(P,t,dt)` state machine + 0.3 s crossfade |
| 711–719 | `list`, `FP` (first-person person), `CAP` capsule table, `rc()` ray–capsule |
| 720–753 | **public API `G.people`** |
| 755–800 | GPU state, `mkp` pipeline factory, `draw()`, `build(lo)` mesh bundles, `K={loft}`, `pushG`, `gpar` |
| 801–861 | `G.register('people', {init,onQuality,stats,prepare,opaque,shadow}, 'story')` |

### 1.1 Mesh data format (CPU-built once per quality level and gun set)
* `V`: 10 floats per vertex = `pos.xyz`, `normal.xyz` (accumulated face normals, L781-784), `boneA`, `boneB`, `weightB` (blend A→B), `materialId` (float). Vertex buffer stride 40 B (`mkp` L756-760).
* `I`: **Uint16** indices. The total vertex budget across *all* bundles is 65 535 (`G.err('people: vertex budget')`, L780).
* Instance buffer: 1 × `u32` = palette slot index (`IB`).
* **Bundles** (`build`, L768-789), each an index range `MR[k]` in the one big buffer:
  `0 body · 1 scope · 2 knife · 3 radio · 4+2i gun i detail · 5+2i gun i LOD · HD+0 head0 · HD+1 head1 · HD+2 head2 · HD+3 female head1 · HD+4 female head2`.
  Guns come from `G.gunModels[id].build(K, lo, lod)`, where `K = {loft}` (mod_guns and the TKW syringe in mod_tkwbase L35-47 call `K.loft`). The bundles are rebuilt when the gun key set or `lo` changes.
* Measured with a Node harness that runs the real build. Counts are verts / tris.

| bundle | level 0 (tiers 1–2) | level 2 (tiers 6–10) |
|---|---|---|
| body (incl. all headgear, plate, skirt…) | 2 042 / 3 628 | 3 210 / 5 756 |
| head0 (old) | 320 / 600 | 832 / 1 600 |
| head1 m / f | 1 352 / 2 592 · 1 240 / 2 400 | same |
| head2 m / f | not built | 3 740 / 7 312 · 3 520 / 6 912 |
| AKM det / lod | 876 / 1 420 · 425 / 700 | 986 / 1 610 · 425 / 700 |
| K2 det / lod | 946 / 1 556 · 400 / 670 | 1 072 / 1 774 · 400 / 670 |
| K5 det / lod | 166 / 256 · 45 / 72 | 166 / 258 · 45 / 72 |
| syringe det / lod | 188 / 290 · 114 / 176 | 224 / 346 · 114 / 176 |
| **total (all 21 gun ids)** | **24 559 / 40 920** | **34 933 / 60 726** |

  A close character at tier 10 is about 5.8k (body) + 7.3k (head2) + about 1.7k (gun) ≈ **15k triangles**, which is very low-poly. Weights are 2 influences, assigned by height only, so expect candy-wrapper elbows and shoulders under good lighting.

### 1.2 Skeleton (bind pose `J`, L7-8, metres, model space +Z forward, +X = character's left, feet at y = 0)
`0 pelvis (0,.93,0) · 1 waist (0,1.05,0) · 2 chest (0,1.24,0) · 3 neck (0,1.49,0) · 4 head (0,1.57,.005) · 5/6/7 L shoulder/elbow/wrist (.172, 1.42/1.13/.87, 0) · 8/9/10 R arm (−.172 …) · 11/12/13 L hip/knee/ankle (.09, .93/.5/.09, 0) · 14/15/16 R leg (−.09 …) · 17 weapon (origin = right-fist grip centre, +Z muzzle)`.
The bind pose is an **"arms straight down" pose**. It is not a T-pose and not an A-pose. IK lengths: legs .43/.41, arms .29/.26. The fist centre is .075 down the hand bone. Head centre `YC = 1.635`. Each bone frame has its origin at the joint, −Y pointing along the bone and X as the hinge axis (`axes()`).

### 1.3 Palette (`PAL`, storage buffer `pal: array<mat4x4f>`, 20 mat4 per instance slot, uploaded every frame `n*NB*64` bytes)
* `0..17`: **world skin matrix** = `W · B[i] · T(−J[i])` (L681-684). `W = wm(P)` = optional parent `P.M` × `trs(P.p, P.yaw, scale P._sc)`. For first person, `P._W` = camera basis. **This is exactly what Three calls a bone matrix.** Slot 17 = weapon frame in world space (J17 = 0).
* `18` = `X` person params (L689): `X[0]=(kind, seedRand _r, skinTone K0, headgear hg)` · `X[1]=(eyeClose a30, gazeX, gazeY, jawOpen a31)` · `X[2]=(fp flag 0/1/2, bulk (K1−.4)·.012, faceWidth .96+K2·.09, fingerCurl)` · `X[3]=(female, partMask pm, headscarf, eyeConvergence _cv)`.
  For props: `X[0].x=−1`, `X[2].z=1`, `X[3].y = loaded<<4 | 64`.
* `19` = `Y` gun + expression params (`gpar` L795-800, L826): `Y[0]=(M134 spin, K14 bolt cycle, bipod, scope dy)` · `Y[1]=(scope dz, K2C dot, floor glint, glint y)` · `Y[2]=(glint z, K7 stock fold, mouth width X4, look variant P.vr)` · `Y[3]=(brow raise, brow knit, smile, squint)`.
* Part-mask bits `pm`: 1 plate carrier + knee pads (default for rok/mask/**nk**) · 2 skirt (nkf) · 4 bun (female kind > 2) · 8 holster (nko/nkf) · 16 rocket loaded (RPG) · 64 K2C dot body hidden (`P.scope` → 0).
  `hg`: 6 high-cut helmet (rok/mask) · 7 steel helmet / 8 peaked cap (nk by seed K3 > .35) · 8 cap (officers, male villager with K1 > .6) · 9 hair.

### 1.4 Draw path (`prepare` L817-858, `draw` L761-767)
* Per frame, for each person in `list` (skipped if `vis===false` or slots full, `n >= MAXP−1`): `step()` → `solve()` → slot `n`. Body bundle 0, gun bundle (`pushG`: detail when `level ≥ 1 && dist < 6 m`), head LOD bundle. Then `G.people.props` (floor guns, rockets, darts, grenades, rope: gun bundle only, matrix `Q.M` into slot 17), then the first-person instance as **the last slot of each bundle**.
* One `drawIndexed(indexCount, instanceCount, firstIndex, 0, firstInstance)` per non-empty bundle, typically 8–12 draws plus 1 shadow draw per bundle. Pipelines: `pipe` (cull back, depth `greater` = reversed-Z, HDR target, MSAA from `Q.msaa`), `pipeN` (cull none, used only for the first-person instance), `spipe` (`vsS`, depth `less`, bias 2 / slope 2, shadow pass, **excludes the first-person instance**).
* **Head LOD** (L830-835): screen height `px = pk / dist`, where `pk = .24·targetH / (2·tan(fov/2))`. Thresholds with ±12 % hysteresis (`P._hl`): head1 ≥ `t1` = 40/35/30 px (tiers ≤2 / ≤5 / ≥6). head2 ≥ `t2` = ∞/110/80 px. Count caps are applied nearest first: head1 ≤ 4 (tier 1) / 6 (tier 2), head2 ≤ 0 (level 0) / 4, 6, 8 (tiers 3–5) / 10, 12, 14, 16, 20 (tiers 6–10). Heads behind the camera → head0.
* Body LOD: only `lo = level < 1` (ring segments 10 vs 16, head0 14×20 vs 24×32). There is no distance LOD for bodies.

---

## 2. Pose / animation system (CPU)

### 2.1 Person object (`mk`, L691-696; public fields, plain data, no setters)
`kind` (`rok mask nk civ nko nkf vil suit`) · `p[3]` feet (world, or parent space if `M`) · `yaw` · `pose` · `look[3]|null` (world point for head/eyes) · `aim[3]|null` (world point for the weapon) · `talk 0..1` · `gun` (`0|'pistol'|'ak'|'rifle'|'knife'|'radio'|any G.gunModels id`; aliases ak→akm, rifle→k2c1, pistol→k5) · `seed` · `hp` · `dead` · `M` (parent mat4, e.g. helicopter) · `vis`.
Optional: `hands` (`'head'` kneel with hands on head, `'held'` arms restrained) · `fall` (±1) · `lay` (start already dead-lying) · `fem` · `hg` · `pm` · `vr` (look variant 1 = NIS agent navy plainclothes, no stubble; 2 = black officer uniform) · `curl` · `loaded` · `scope` · `spin/cyc/bip/fold/glint` (gun parts) · `cuf`/`_q` (SKW cuffed twin, mod_fps).
Private state (written by people, some read outside): `_j` Float32Array(54) = world joint origins 0..16 + **head centre at [51..53]** (read by mod_arms `pts`, tkwbase `partP`, SKW story5) · `_ok` = solved at least once (read by arms, tkwbase, tkwnet, coop, story5) · `_mz[6]` muzzle pos+dir (model space) · `_e[3]` eye (model space) · `_a/_s` current/blend-from pose vectors (`mod_fps` copies `_a`/`_cp` for the cuffed twin) · `_cp` current pose · `_r,_k[4]` seed randoms (K0 skin tone, K1 bulk/cap/scarf, K2 face width, K3 helmet/female) · `_sc` scale .96–1.04 (×.95 female) · `_v` speed · `_ph` gait phase · `_ex[8]` expressions · `_g` gaze · `_hl` head LOD · `_W` world override (first person).

### 2.2 `step(P,t,dt)` (L697-710)
Pose transitions: `'hit'` and `'throw'` are **one-shot overlays**. Each records a time (`_ht` / `_tt`) and reverts `pose` to the previous one. On a pose change it crossfades from a snapshot (`_s`) over `BD[pose]` (default .3 s, kneel .8, cower .6 …). Speed `_v` comes from the change in `p` (so walk/run stride is driven by real movement and planted feet don't slide). The gait phase advances with speed. `'stumble'` auto-returns to `'stand'` after 2.5 s. `'dead'` from kneel/cower → forward slump (`_dk`).

### 2.3 `tgt()` poses (L458-607) → pose vector `a[52]`
`a`: 0-2 pelvis pos · 3-5 pelvis rot (pitch, yaw, roll) · 6-8 spine · 9-11 head · 12-14 / 15-17 L/R fist target (shoulder-relative) · 18-20 / 21-23 L/R foot · 24-26 weapon Z axis · 27 two-hand grip weight (left hand to gun `pt.h2`) · 28/29 wrist bend · 30 eye close · 31 jaw · 32 absolute hand targets · 33/34 hands relative to head/chest bone · 35-38 elbow pole + weight · 39 left hand to head (radio) · 40/41 per-arm pole disable · 43 weapon roll · 44/45 salute hand to head + wrist yaw · 46-49 K14 bolt hand · 50 left hand to chest (finale).
Poses: `stand` (breathing, weight shift) · `sit` / `sleep` / `brace` (seat) · `sitchair` (uses `G.palace.ground`) · `walk run drag escort` (real stride) · `grip` (grab `look` with both hands) · `kneel` (`hands:'head'` or behind back) · `cower` · `point` · `shake` · `handsup` · `salute` · `stumble` · `dead` (seated slump / kneel-forward / fall back or forward with `fall`, time curve `k=(u/.9)^2.2`, limbs settle later) · `aim fire crouch` (layered: rifle shouldered toward `aim` using `G.gunModels[id].tp.e`, pistol, knife stab cycle 0.8 s, fire = recoil kick at 9 Hz) · `held` · rifle "port arms" when idle · radio to the left ear · `throw` overlay (.62 s).
Layered on every pose: look (head follows smoothly, eyes lead, ±1.2/±.6 rad) · micro-saccades every 0.4–1.5 s (from the hash, not Math.random) · blink (2–6 s, double blink 15 %, blink on head turns > 30°) · talk (head nods, jaw from `G.voice.mouth()` or procedural, right-hand gestures) · hit flinch .4 s · expressions `_ex` (fear / concentration / pain targets) → brow raise, knit, smile, squint, mouth width.

### 2.4 `solve()` (L644-690)
`rot` pelvis → FK waist/chest (spine split in halves), neck/head (.4/.6) → **leg IK** (pole forward, foot pitch follows the shin) → **arm IK, right arm first** (2 iterations so the *fist centre* hits the target, elbow pole blend `a[35..38]`, hand targets blended in pelvis/head/chest frames) → weapon bone (`wax`: origin = right fist, Z = `a[24..26]`, roll `a[43]`) → left hand snaps to the gun's `pt.h2` with weight `a[27]` → muzzle `P._mz` from `pt.mz` → radio bone override → eye `P._e` → PAL + `P._j` + params. It is allocation-free apart from `wm()`/`toL()`.

### 2.5 First person (`F = G.people.fp`, `fpose` L608-637)
Fields read: `on, gun, kind, aim (ADS 0..1), kick, reload, bob, sway[2], scope, hide, throw, lower, cyc, spin, bip, dot, fire, loaded, cl, dn, body, pulse, curl, hg, pm, vr` (+ `fold/glint` via `gpar`).
The FP person `FP = mk('rok',{seed:3})` (L711) gets `P._W` = camera basis matrix built from `G.cam` (L848-849), so model space = camera space. Fist targets are lerped hip ↔ ADS from `G.gunModels[id].fp.{hip,ads,dir}`, and the scope `mount` overrides. Reload/kick/bob/sway are procedural. K14 bolt hand, knife stab/throw, RPG reload and the Story 5 finale (chest clutch, body visible) are special cases. The M134 hip-fire jitter uses **Math.random** (L615), the only Math.random call in the module.
It is drawn with the full body mesh. The VS hides everything except arms and gun (`X[2].x = 1`). With `X[2].x = 2` (finale) the torso is also shown and the neck is flattened. The depth is compressed toward the camera, `c.z = c.w·.9 + c.z·.1` (reversed-Z), so it never clips into walls. It uses cull none (`pipeN`). It does not cast shadows but receives them (world-space position). **ADS sight alignment is tuned to ±1 px at 1280×720** through this exact chain (camera fov → fpose → IK → bone 17 → `pt.eye`), measured with the test hook `G.people.fpAt(q)` (gun-local point → world via PAL slot 17).

### 2.6 Hit detection, CPU only (`rc`, `CAP`, `ray`, L713-752)
`CAP` = 10 capsules over `P._j`: `[0→3 r .19] = 'body'`, `[51 head centre, sphere r .12] = 'head'` (index "17" × 3 = 51, which is the head centre written at L685), and 8 limb capsules `5-6 .06, 6-7 .05, 8-9 .06, 9-10 .05, 11-12 .09, 12-13 .07, 14-15 .09, 15-16 .07` = `'limb'`.
`ray(o,d,max)` → nearest `{P,t,part}`. It skips `dead`, `pose==='dead'`, `vis===false` and `!_ok`. Joint positions come from the **previous** `prepare()` (update runs before prepare), so there is a 1-frame lag, which the tests are tuned around.
Other gameplay geometry: `muzzle(P)` → `[x,y,z,dx,dy,dz]` world (for `fp` it uses `FP`). `eye(P)` → world. `arm(P,s)` → mid upper arm (target of the 'grip' pose). The tkwbase dart hits use their **own** vertical cylinder test on `P.p` (r .32, y +.1…+1.85, mod_tkwbase L305-317). mod_arms magnet aim `pts(P)` uses `_j` 0/3 midpoint + head (L233-236).
One mesh-derived value feeds gameplay: `GX` (L777), the lateral bounds of each built gun mesh, used to lift sideways-lying floor props (`_arms`, L841-842) so bolts and scopes don't sink.

### 2.7 Other API: `hop(j,dt,ok,cap,land)` (L732-743)
Jump physics (3.1 m/s, 9.8 m/s², returns a camera offset). It is pure logic and stays as is.

### 2.8 Public API and TKW call sites

| API | TKW users (line) |
|---|---|
| `add(kind,o)` | tkwbase L30-31 `G.tkwChars.minsu` (`'rok'`, seed 3, `hg 9, pm 8, vr 1`, pistol), `seonok` (`'nkf'`, seed 73, `vr 2`); L167 squad spawn (`SQUAD` L65-74: 15 × `'nk'`+`'ak'`, 1 × `'nko'`+pistol; also the title background `ambSpawn` L577); L174 two `'nko'` escorts · tkwair L650 agent `'suit'` seed 21, L651 two `'rok'` `pose:'sit', M:S.HP` (helicopter parent matrix, later boarded L901/L1265 via `Object.assign(ag,{M,p,yaw,pose:'sit'})`) · tkwnet L235 co-op avatars `'rok'` (seed 900+13·pid, hg 9, pm 8, vr 1) |
| `remove(P)` | tkwbase L146/477/575/740 · tkwair L617/649/962 · tkwnet L229/248 |
| `list` | arms L664 (drop scatter keep-away) |
| `fp` | tkwbase L130 `Object.assign(F, {kind:'rok',hg:9,pm:8,vr:1}, {on:1, reload:0})`, L141 off + `delete hg/pm/vr`, L380 `bob/sway/on`, L423-443 radio phase (`gun:'radio', aim .55 ± osc`) · arms L592-602 `outView` writes `gun aim kick hide scope reload cyc spin loaded bip dot fire lower`, L777 reset, L65 `fpOff` |
| `muzzle(P)` | tkwbase L229/756 (enemy fire → `fx.burst('muzzle')`, tracer, `addLight`) · tkwnet L243 (avatar shots) · arms L200-201 `muzzle(fp)` = tracer origin |
| `eye(P)` | tkwnet L246 (name tag above head) |
| `ray(o,d,max)` | arms L198 (TKW adapter has no `A.ray`, adapter L356) · **tkwnet L425 monkey-patches `G.people.ray`** to hide avatars for the call (friendly bullets pass) · verify_tkw_online L340/345 |
| `props` | tkwbase L299/302 syringe darts `{id:'syr', M, vis, spin, loaded, _tkd}` · arms L58/257/333/396/617/624 (RPG rocket `rpg7r`, thrown utilities, rope, floor drops, `_arms:1`) · guns L335 `?gunview` |
| `hop` | tkwbase L372 |
| `P._j`, `P._ok` | tkwbase L756/L836 (`partP` head = `_j[51..53]+.06`) · arms L233 · tkwnet L242/246 |
| person fields | tkwbase AI L225-564 writes `pose` (`stand walk run aim fire hit dead`), `aim` (=chest), `look` (=head), `yaw`, `p`, `vis`, `dead`; net snapshot pose index `PZ` L57 · tkwnet L236-240 writes `p yaw gun vis dead pose(dead/fire/aim/crouch/run/walk/stand) aim look` |
| `G.gunModels` | guns (12 guns + rocket + fist/nade/molo/cuff/hook/rope), tkwbase L35 adds `syr` |

TKW kinds actually used: `rok, nk, nko, nkf, suit`. Poses used: `stand walk run aim fire hit dead crouch sit`. `talk`, voice, kneel and the other poses are SKW-only.
Characters on screen in TKW: base segment ≤ 16 squad + 3 (선옥 + 2 escorts) + ≤ 9 co-op avatars + 1 first person, plus up to 24 dart props and drops. Heli segment: 3. Nuke segment: 0. The CONTRACT budget is 60 visible on HIGH and about 25 on LOW. The hard cap is 127 slots.

### 2.9 Death
There is no ragdoll and no physics. `'dead'` is an analytic fall curve. The pelvis drops to .12 m above `P.p[1]`, assuming flat ground, so bodies on slopes or stairs float or clip, as they do today. Corpses persist (`dead=true`, skipped by `ray`). `lay:true` starts already fallen. The death and kill logic lives in the game modules (`ko()` tkwbase L344).

---

## 3. The people WGSL (L154-418): what each entry point draws

Bind group 1: `pal` storage (read in VS and FS). Group 0 is the shared globals `g` (viewProj, shadowVP, cam, sun, sunCol, `qual.x` = tier, `wind.w` = indoor, lights) plus `noiseTex`/`linSamp`. Shared helpers come from `G.WGSL`/mesh: `sunAt` (shadow map × cloud), `ambAt`, `pointLights` (top 4–8), `fogAt`.

* **`gx(m,v,Y,w)`**: animated gun parts, selected by material id in bone-17 space before skinning: 31 M134 barrel spin (`Y[0].x`) · 35 K14 bipod deploy (`Y[0].z`) · 36 K14 bolt cycle (`Y[0].y`) · 13/37 scope + rings offset (`Y[0].w`, `Y[1].x`) · 42/43 K7 stock fold (`Y[2].y`).
* **`wp(i)` → world position + visibility** (this is where most of the vertex logic lives):
  1. gun parts `gx`;
  2. first-person body: neck flattened;
  3. officer cap enlarged (kind 4/5, material 8);
  4. legs: officer breeches + boots (kind 4) / Mao-suit and villager trouser flare (kind > 5);
  5. **female body morph** (`X[3].x`): head ×.955, narrower jaw, shorter lower face; narrower shoulders and waist, wider hips, thinner limbs, smaller hands and feet, bust;
  6. face width `X[2].z` + mouth width `Z[2].z` + smile lifting the mouth corners `Z[3].z` + **jaw rotation** about the TMJ axis (`X[1].w`);
  7. bulk inflation along the normal `X[2].y` (+ quilted padding for villagers);
  8. **finger curl** around a grip axis (`X[2].w`);
  9. **visibility**: headgear 6–9 other than `hg`, ears when female or scarfed, part-mask bits, first-person hides head/torso/legs → `w=0`. `vs` then outputs `vec4(0,0,2,1)` (clipped). Hidden parts are culled **per vertex**, and the whole mesh is always drawn.
  10. 2-bone LBS with `pal[o+boneA/B]`.
* **`vs`**: skinned normal (gun parts rotate normals too), viewProj, first-person depth compression. Flat varyings: `m=(mat, kind, seed, skinTone)`, `q=X[1]`, `e=(female, pm, scarf, maxBone + 32/64 fp flags)`, `u=(dot, glint, glintY, glintZ)`, bind-space position `b`, instance `ii`.
* **`vsS`**: same `wp`, `g.shadowVP`, depth only.
* **`fs`** (L222-418): `switch` on material id. Bind-space `b` drives every pattern, `fwidth` fades detail, and there are no textures except `noiseTex`.
  - **Gun materials 19–43** (matte polymer, parkerized steel, rail grooves, rubber, AUG olive, amber magazine with round lines, RPG varnished wood, warhead khaki, gunmetal, brass, sling, plum grip, red button, lens with coating tint, bright STANAG). First-person K2C dot-sight see-through (discard) and M16 rear aperture discard. Floor-gun glint sparkle. 17 satin knife blade with environment reflection. 18 radio.
  - **Skin 0/1**: skin tone mix by `K0`, villagers tanned. **Hands**: procedural height field (finger grooves, knuckles, tendons) → derivative bump normal. Black tactical gloves for rok/mask.
  - **Face (0)**: cheeks (+smile blush), stubble (+ noise dots at tier ≥ 3), T-zone gloss (tier ≥ 4), painted short-hair hairline (female wraps the ears), headscarf, ears (concha AO, red tint, back-light translucency at tier ≥ 6), **eyes**: at tier ≥ 2 an **analytic eyeball**, a world-space ray–sphere hit using the head bone matrix `pal[o+4]`, gaze rotation (`X[1].yz` + convergence `X[3].w`), iris (procedural fibres at tier ≥ 3), limbal ring, pupil (bigger indoors), corneal reflection; at tier 1 painted eyes. Lids follow gaze and blink, squint raises the lower lid, lash line, lower lid line, double-eyelid crease, brows (raise/knit, hair grain at tier ≥ 3), lips (cupid's bow, glossy lower lip, female tint), **mouth interior when talking** (teeth with per-seed gaps, tongue), helmet chin strap, black mask (kind 1).
  - **Cloth 2/3/8/15/16, by kind**: rok/mask black counter-terror suit with a grey flag patch (right arm) and a unit patch (left arm); `vr=1` navy plainclothes. nk KPA khaki with leather belt, cross strap, pouches, brass buckle, red collar tabs; cap red band + black visor. civ seeded shirt/trousers. nko/nkf officer fine wool, leather belt and strap, red tabs, gold buttons, gold epaulets with stars, holster, peaked cap with badge and gold cord, boots, female stockings; `vr=2` black wool. vil quilted cotton (stitch rows, normal ridges) with seeded colours and a headscarf. suit Mao suit with four pockets, buttons, white shirt collar and cuffs, ribbon bar by seed. Elbow/knee wrinkles, pocket stitching, cloth micro-wrinkle normal + weave (tier/level gated).
  - 4 boots/shoes, 5 plate carrier (MOLLE rows, pouch flaps), 6 high-cut helmet (velcro, rails, NVG shroud), 7 steel helmet, 9/14 hair + bun (anisotropic hair highlight at tier ≥ 5), 10–13 old gun materials. First-person finale chest wound + blood on the glove.
  - **Lighting is custom**: wrap diffuse (red-shifted wrap for skin = fake SSS), `sunAt` shadow, `ambAt`, front+back point lights for skin, Blinn spec `8+200·gl²`, cloth/skin rim, ear translucency, first-person ambient ×1.6 + an eye fill light in the finale, then `fogAt`.

---

## 4. mod_fx.js: particles and combat effects

### 4.1 Data layout
* Particle struct `P` = 16 floats (64 B): `p.xyz, age | v.xyz, life | s = (size0, size1, type, seed) | c = (shade (water: drag), intensity, stretch, sunSideDot)`. `S` is the CPU mirror. `buf` is the STORAGE|VERTEX buffer, `ceil(N/64)·4096` B.
* `N = Q.particles` per tier: **300, 800, 2 000, 3 000, 4 500, 7 000, 12 000, 16 000, 20 000, 24 000**.
  There are **two rings**: short-lived (life < .5 s) in `[0, N/4)` and long-lived in `[N/4, N)`, with cursors `C[c]` and write counters `W[c]`. `prepare()` uploads only the newly written ranges (wrap-aware). `die[]` holds CPU death times, used for `G.fx.alive`.
* Tier multipliers (`onQuality`, by `Q.level` 0/1/2): `[count KN, life KL, size KS, intensity KA]` = `[.5,.7,1.4,1.3] / [1,1,1,1] / [2.5,1.2,.8,1]`. `stack` emits nothing at level 0.
* Types: **0 fire · 1 smoke** (with `c.z > 0` it is a *trail segment*) · **2 sparks · 3 water spray · 4 flash / glow point · 5 water-surface foam · 6 tracer** · (7 CPU debris pool `FR`, 64 × [p, v, life], with no mesh, only emitting the `frag` trail) · (8 → `G.addLight`, a light pulled 14 m toward the camera and raised 6 m).

### 4.2 Emission tables (rows `[type, count | per-second, life, size0, size1, sphereSpeed, radius, dirSpeed | inherit (<0 = trail segments), intensity, shade, vFlatten]`; `r[11]` is mutated as a fractional carry)
* `B` bursts: `explosion` (smoke 34, fire 30, light 450 m radius, sparks 24, flash, foam, 3 debris) · `flash` (air-burst) · `splash` (naval) · `launch` · `muzzle` (smoke 6, fire 6 for .15 s, flash) · `hit` (smoke 3, sparks 18, flash) · `smoke` (1 puff).
* `T` trails (per second × dt): `missile` (smoke segments + flame + glow) · `jet` · `fire` (burning wreck: big smoke, flames, embers, glow, flickering light) · `stack` (naval funnel) · `frag` (debris trail).
* `run(rows,p,d,v,s,td)` (L137-171): count = `rows·KN·size + .99` for bursts, `rate·dt` with carry for trails. **Trail segments** use the per-emitter accumulator `AC[ci]`, where `ci` = call order within the frame (mod 32, reset each frame, L174), so trails are seamless only if each emitter calls `trail()` once per frame in a stable order. Uses its own `R = G.rng(5)`, never Math.random.

### 4.3 API (`G.fx`, L172-185; all are plain writable properties, because verify_diff wraps `burst/tracer/trail/emit` to hash call order)
* `burst(kind, p, {dir=[0,1,0], vel=[0,0,0], size=1})`
* `trail(p, v, kind, dt)`: once per frame per emitter
* `tracer(p, dirUnit, speed=900, ld=0)`: a type-6 particle flying at `speed`, life about .9 s, brightness `.4+3R²`. There are 2 tracers when `speed > 999` (the `KN > .3` guard is always true with the current multipliers), and a muzzle glow + puff (`TM`) every second call. `ld` = time already flown.
* `alive` getter (CPU count).

**TKW uses**: arms `burst muzzle|hit|smoke|launch|explosion|flash`, `tracer(mo,d,380,.01)`, `trail missile` (RPG), `trail fire` (molotov). tkwbase `burst('muzzle',{size:.35})`, `tracer(…,700)`. tkwnet `muzzle size .03`, `tracer 380`. tkwair `explosion flash hit smoke launch muzzle`, `trail fire|missile|jet`, `tracer 650/900`. ruins `smoke` + `trail fire` (ambient fires) + `addLight`. **No `splash`, `stack`, spray or foam in TKW or any story module** (only mod_game, which is naval). The CONTRACT's optional `'dust'|'blood'|'debris'` were **never implemented**.
Note: tkwair has its **own** CPU-sorted billboard "puff" renderer (`PUFF` shader, `PMAX=420`, L440-443, L1616-1636). It belongs to the air slice and must be ported there.

### 4.4 WGSL (L8-118)
* **`cs` compute** (workgroup 64, over all N): per-type gravity/drag (`GRAV`, `DRAG`). Smoke: buoyancy that decays with age, wind with height shear, sinusoidal turbulence. Spray: crown spreading near the top. **Trail segments** drift with wind and spatially coherent turbulence (no velocity). Sparks and spray die below y = −1. `dt` = `g.misc.y`.
* **`vs`** (4-vertex strip per instance; the instance attributes *are* the storage buffer): dead → degenerate. Camera-facing quad. **Velocity capsules** when stretch > 0, with the axis projected to the screen. Sparks and tracers become **pixel-width lines** (2.5/4 px, length capped at 3/14 px half-length, faded by distance). Flash min 7 px. Foam is a horizontal disc on the `gerstner()` wave height (naval). Depth is nudged for type > 3. **Per-vertex lighting**: sun × `shadowAt` × `cloudVis` × fog transmittance, sky ambient `skyBase`, the 4 nearest point lights (fire glow under smoke), an emissive young-trail glow, fog in-scatter.
* **`fs`**:
  - sparks/tracer: teardrop, additive (tracer = white-hot core + orange halo);
  - flash: radial falloff, additive;
  - foam: noise ring;
  - **volume sprites (fire/smoke/spray)**: soft circle mask eroded by **world-space 3D value noise** (2 octaves, faded by pixel footprint), so overlapping sprites erode as one mass;
  - **soft particles** from `depthCopyView` (only `g.sun.w > 1.5` = level 2, tiers 6–10);
  - fire: temperature ramp from noise × youth (HDR up to about 5×), turning to soot;
  - smoke: sun-side lighting + density-gradient self-shadowing (level ≥ 1) + back-light rim, optical-thickness alpha; trail segments cross-fade seamlessly.
* Pipeline: blend `one, one-minus-src-alpha` (**premultiplied; alpha 0 = additive**), depth `greater` test, no depth write, MSAA. **No sorting.** Pass B (`transparent`), after water.

---

## 5. What depends on rendering internals (must be preserved or consciously re-done)

1. **`G.mods.people.prepare()` = the CPU pose and IK solve.** Game code reads the outputs (`_j _mz _e _ok`) during the next frame's `update` (1-frame lag). verify_tkw_online's `STEP` calls `G.mods.people.prepare()` without rendering. Keep the module name `people`, the hook name, the ordering (after all `update`, after the camera is set), and the gate "only `vis !== false` persons are solved".
2. `G.people.ray` must remain a **reassignable property** (tkwnet wraps it).
3. `G.fx.burst/trail/tracer` must remain plain wrappable properties (verify_diff, SKW).
4. **Math.random fingerprint (SKW verify_diff "same")** hashes Math.random call counts per frame and module. Three.js `MathUtils.generateUUID()` calls `Math.random()` 4 times (r187 `src/math/MathUtils.js` L21-24) for every `Object3D`, `Material`, `BufferGeometry` and `Texture`. **Never create Three objects per frame** (pool everything at init or segment start). This matters for SKW next week. TKW has no such test.
5. ADS ±1 px sight alignment: the camera projection (vertical fov, aspect, near) must match `M4.persp`, and the bone-17 chain and `pt.eye` must not change. Re-measure with `fpAt` if guns or arms change.
6. `GX` floor-prop lift uses built gun mesh bounds. With glb guns, compute it from the glb bbox.
7. `G.project` (name tags and markers over heads from `G.people.eye` / `P.p+2.15`) uses `G.cam.viewProj`, which must stay consistent with the Three camera (core slice).
8. Seated people on moving vehicles via `P.M` (helicopter `S.HP`). Any Three scene-graph parenting must reproduce `M · trs(p, yaw, scale)` exactly.
9. Lip sync `G.voice.mouth()` and `G.palace.ground` (SKW only).

---

## 6. Three.js r187 port: options and recommendation

### 6.1 Keep as-is (move into a renderer-agnostic `people-core`)
`loft` data and heads (as a fallback or LOD), `mk`, `step`, `tgt`, `fpose`, `wax`, `solve` (including PAL writing), `rc/CAP/ray`, `muzzle/eye/arm/hop/fpAt`, the `props` list, the `fp` object, the head-LOD selection logic, the `G.gunModels` registry contract (`pt`, `fp`, `tp`, `cls`), and the `G.people` API object. Remove the `G.dev`/`writeBuffer`/pipeline code from this half. `prepare()` = solve + hand-off to the renderer adapter.

### 6.2 Rendering options
| | A. Port procedural mesh 1:1 | **B. SkinnedMesh driven by PAL** (recommended) | C. Full Blender characters |
|---|---|---|---|
| Geometry | loft → `BufferGeometry` (pos, normal, `skinIndex`, `skinWeight`, `matId`) | start with the loft geometry, swap in glb later | glb per outfit + heads + gear |
| Skinning | InstancedMesh per bundle; palette in a `DataTexture` RGBA32F (128×20×4 texels) read with `textureLoad(instanceIndex…)` in a custom `positionNode` | one `SkinnedMesh` per person part; **`skeleton.update = () => boneMatrices.set(PAL slot 0..17)`**; `bindMatrix = I`, mesh `matrixWorld = I`, `frustumCulled = false` (or a bounding sphere from `_j`) | same as B |
| VS morphs (jaw, smile, face width, female, bulk, finger curl, officer cap/breeches) | TSL `positionNode` (pre-skin, as now) | TSL `positionNode` with per-object params via `userData(...)` / `reference()` nodes; **or** morph targets | blendshapes authored in Blender (jawOpen, blink, smile, browUp, browKnit, squint, mouthWide, female/bulk shape keys); finger curl = bones or a "fist" shape key |
| Hidden parts | collapse vertices to a degenerate point in `positionNode` | split headgear, plate, skirt, holster, bun, scarf into separate meshes → `visible` flag | same |
| Materials | TSL port of the 200-line `fs` as albedo/roughness/normal/emissive nodes (drop the custom lighting) | phase 1: simplified TSL PBR per material id; phase 2: glb PBR textures | PBR texture sets (BaseColor/ORM/Normal), cloth sheen, hair anisotropy, skin SSS (`MeshPhysicalNodeMaterial`) |
| TAA velocity | must supply the previous palette yourself | **automatic** (`SkinningNode` keeps `previousBoneMatrices`) | automatic |
| Shadows | positionNode is reused by the shadow pass (Renderer L3758-3762, `castShadowPositionNode` available) | built-in | built-in |
| Draws (TKW ≈ 30 people) | about 10 | about 30 × 3–5 parts + shadows ≈ 200–300 (fine on desktop; merge parts per variant for mobile tiers) | same as B |

**Recommendation**: build adapter B in week 1. Feed it with the existing loft geometry so everything works immediately (shadows, PBR, TAA, Three lights). Then replace bodies, heads and outfits with Blender glb **authored in our bind pose with 18 deform bones named/ordered as `J`** (pivot positions = `J`). PAL then feeds them unchanged, and hitboxes and IK lengths stay valid. If the artists want a richer rig (clavicles, extra spine, fingers, twist bones), add helper bones driven procedurally from the 18 (twist = fraction of the forearm roll, fingers from `curl`), and keep the 18 as the gameplay skeleton.
Guns: keep the procedural `K.loft` guns at first (port `gx` to TSL or build the moving parts as child meshes). Then glb guns in the **bone-17 frame** (origin = right-fist grip centre, +Z muzzle, +Y up, +X = gun's left), with named sub-nodes for the moving parts (M134 barrels, K14 bipod and bolt, K7 stock, RPG rocket, K2C dot, scope rings). Keep `pt.mz/h2/eye/mount/gl` and re-measure `fp.ads` with `fpAt`. Attach as a plain `Mesh` with `matrixAutoUpdate = false` and `matrixWorld` = PAL slot 17.

### 6.3 Exact rebuild list (people)
1. Geometry builders → `BufferGeometry` (loft output: `skinIndex = (boneA, boneB, 0, 0)`, `skinWeight = (1−w, w, 0, 0)`; flip the index winding if needed), cached per `lo` and gun key. Use Uint32 indices (no 65k budget).
2. Per-person render object pool: body/outfit, head (LOD 0/1/2, male/female), headgear (6/7/8/9 + bun/scarf), part meshes (plate+knee, skirt, holster+epaulets), gun (detail/LOD). Created at segment start, never per frame (point 4 in §5).
3. Skeleton driver: override `update` to copy PAL. Mark the texture dirty only when it changed.
4. Per-person parameter uniforms: `X`/`Y` (kind, skin tone, face width, bulk, eye close, gaze, jaw, expressions, fp flags, part mask, gun part states).
5. Materials: one `MeshPhysicalNodeMaterial` family keyed by material id, with faction colour/pattern nodes. For phase 1, port the cheap parts of `fs` (cloth colours, belts, buttons, tabs, gloves, helmets, gun materials) and replace the custom lighting with Three PBR.
6. Faces: phase 1 ports the eyes (the analytic eyeball is cheap in TSL), brows, lips and hairline as colour/normal nodes. Phase 2 uses glb heads with textures and blendshapes driven from `X[1]` and `P._ex`, plus eye meshes rotated by `P._g`.
7. First person: a dedicated arms mesh (high-detail gloves, sleeves, hands; only bones 5–10 + 17) or the body with hidden parts. Use `material.vertexNode` to reproduce the depth compression. Three's default depth is *not* reversed (`reversedDepthBuffer: false`), so use `z' = z·.1` (standard) or `w·.9 + z·.1` (reversed). The alternative is a second render pass with a depth clear. Set `side = DoubleSide` and `castShadow = false`. Decide whether SSR/GTAO/TAA apply to the view model (TAA ghosting on a fast-moving view model is a known issue: give it correct velocity or composite it after TRAA).
8. Head-LOD and gun-LOD switching (keep the px thresholds and tier caps, but switch Three meshes).
9. Props: the same gun meshes with `matrixWorld = Q.M`, the glint uniform, the sideways lift (`GX` from the bbox), K7 fold for props.
10. Test hooks: `fpAt`, `stats()`. Keep `G.mods.people.prepare()` working headless (the renderer adapter is a no-op when there is no renderer).

### 6.4 FX rebuild list
* New module (for example `mod_fx3.js`) registered as `fx` in Three builds. **mod_fx.js stays for Ship War.** Same API, tables and tier multipliers. Drop types 3 and 5 (and `gerstner`).
* Simulation: TSL compute over `instancedArray` (WebGPU; r187 WebGLBackend runs compute through transform feedback, which must be verified on the target GPUs) **or** a CPU integrator (N ≤ 24k is cheap in JS; upload ≈ 1.5 MB/frame at tier 10, tiny at tiers 1–3). Keep the two-ring allocation and the partial uploads.
* Render: one `InstancedMesh` quad (or `SpriteNodeMaterial`-based) with a custom `vertexNode` (billboard, velocity capsule, pixel-width lines) and `colorNode`/`opacityNode` (noise-eroded volume, fire ramp, teardrop tracers). Use `CustomBlending` One / OneMinusSrcAlpha with premultiplied output, `depthWrite = false`, rendering after opaque. Soft particles via `viewportDepthTexture`/`viewportLinearDepth` (tiers 6–10). Lighting stays custom (uniforms: sun dir/colour, sky ambient, top-4 point lights, fog), because Three lights on 24k sprites are too costly.
* Explosion and fire lights (`type 8` → `G.addLight`) need a Three point-light pool. r187 has `examples/jsm/lighting/DynamicLighting.js` and `ClusteredLighting.js`. This is a core/lighting slice decision, but fx and all game modules depend on `G.addLight(pos, rgb, intensity, radius, life)`.
* Post: re-tune HDR gains (`GAIN` flash 40, tracer 14, fire ramp ×5) for Three tone mapping + `bloom()`. Keep particles out of TAA history (render after TRAA, or write zero velocity and accept the smear) to avoid tracer ghosting. r187 also ships `OITPassNode` if sorting artefacts appear.

### 6.5 Risks
* **Visual regression on faces**: the procedural face is the product of many tuning rounds (2026-12-07 owner choice `fv=c`). A rushed TSL port or glb head will look different, so get owner sign-off early. Keep `?fv=` style A/B toggles.
* The 2-weight height-based skinning will look worse under PBR and soft shadows than under the current wrap lighting. glb with proper 4-weight skinning fixes this.
* Blender bodies must keep the joint positions and proportions: the CAP radii (body .19, head .12, limbs .05–.09) define hit difficulty, and the IK lengths define reach (`pt.h2` support hand, fist .075). If the proportions change, update `J`, IK lengths and CAP together. All online peers must run the same version (tag `tkw1:<ver>`).
* Custom VS morphs (female shape, officer breeches, villager flare) must be reproduced as shape keys or separate meshes, otherwise the character variety drops.
* The draw-call count grows with per-person SkinnedMesh (fine for TKW; SKW crowds of 40–60 people need merged variants or a custom instanced skinning path, i.e. option A's palette texture).
* Frustum culling: SkinnedMesh bounds don't follow the CPU pose, so disable culling or set bounds from `_j` every frame.
* WebGL2 fallback: avoid `wgslFn`; everything must be TSL `Fn`. Compute through transform feedback has limits (no atomics), and the fx compute needs none.
* Per-frame allocations: `solve` is allocation-light, but a Three adapter must not allocate (GC hitches, and the Math.random UUID issue in §5).
* Slow motion (`G.timeK`, SKW finale) and pause (`dt = 0`) freeze people, because `step` uses `G.time`/`G.dt`. Keep feeding the same values.
