# Weapons and city ruins: mod_guns · mod_arms · mod_ruins (with the mod_people gun path)

Read-only study of `source/mod_guns.js` (346 lines), `source/mod_arms.js` (836), `source/mod_ruins.js` (730), plus the parts of `mod_people.js`, `mod_fx.js`, `mod_tkwbase.js` and `mod_tkwnet.js` that draw or use guns. `mod_models.js` is **not in TKW**: build.js puts `models` in the `NAVAL` list (Ship War ship meshes), and no TKW or SKW story module reads it. Leave it alone.

Line numbers refer to the files as of this study. Coordinates are in metres.

---

## 0. TL;DR: what each game actually uses

| | TKW (port this week) | SKW (next week) |
|---|---|---|
| **Guns rendered** | K2 (player slot 1; T key mounts a 3.5× scope, because K2 has `sc:1`), K5 (`'pistol'`: player slot 2, NK officers, escorts, co-op avatars), AKM (`'ak'`: all NK soldiers), syringe `syr` (defined in mod_tkwbase), radio (mod_people built-in), fists placeholder | all 13 guns + RPG rocket + 6 utilities + rope + knife + radio + T-scope |
| **mod_arms features** | slots, 2 guns with infinite reserve (`inf`), fists (punch/KO), syringe stab/throw (`onSyr`/`syrThrow`), ADS, T-scope overlay, muzzle flash and tracers. No floor drops, rocket, M134, utilities or glint. | everything |
| **mod_ruins** | **only the Mi-8 helicopter** (`G.ruins.ext = {heli:1, pose}`, door and rotor state). The city is never switched on (`RU.on` stays false), but `init()` still builds the whole city geometry, about 43k vertices and a 1024² sign atlas. That is wasted work. | Story 4: the whole ruined Seogang city and the heli. Story 5: heli only (`ext`). |
| **Render owner** | Guns are **not drawn by mod_guns or mod_arms**. mod_guns only supplies the procedural geometry (`build(K, lo, lod)`). mod_people meshes it into its skinned-people buffer and draws it on **bone 17** of each person or prop, or of the first-person rig. mod_ruins owns its own pipelines, WGSL, buffers and passes. | same |

Game logic never reads GPU state. The coupling points are CPU-side data owned by mod_people: `P._j` (CPU joint positions used for bullet capsules), `P._mz` (muzzle point and direction), `G.people.muzzle()`, `G.people.ray()`, the `G.people.fp` field contract, the `G.people.props` array, `G.gunModels[id]` existence and `pt` data, and `G.project()` for DOM markers. If the Three.js port keeps these CPU contracts, mod_arms, mod_tkwbase and the online code need **no changes**.

---

## 1. Module wiring and engine hooks

- Build order (TKW): `… people guns arms ruins net tkwemb tkw tkwmap tkwbase …`. mod_guns has no hooks. It fills `G.gunModels` at load time, plus the dev turntable `?gunview=` (l.329–345: pushes a prop, writes `G.cam`, `G.setEnv`, `G.shadowFocus`).
- mod_arms `G.register('arms', {init, prepare, update}, 'story')` (l.795):
  - `init` creates the DOM HUD `#wa` (scope SVG overlays `#wsc`/`#wrg`/`#wpg`, ▼ markers `.wmk`, ammo HUD `#wh`, prompt `#whp`), registers the glint mesh `G.addMesh('wglint', glintMesh())` and adds mouse listeners.
  - `prepare` silences the M134, rocket and fire sound loops while paused.
  - `update` (UI only: glint, markers, overlay opacity, HUD text) runs every frame.
  - The simulation is **not** in `update`. The game segment calls `G.arms.step(dt)` after moving the player (TKW: mod_tkwbase).
- mod_ruins `G.register('ruins', {init, onQuality, update, prepare, shadow, opaque, transparent}, 'story')` (l.669). It is a raw WebGPU module: its own bind group layout (group 1: uniform `U`, sign atlas texture, plume uniform `PU`), 4 pipelines (`pipe` opaque, `pipeS` shadow, `pipeP` smoke plumes, `pipeD` rotor discs), and pipelines rebuilt per MSAA count in `onQuality`.
- mod_people (gun drawing): `init`/`onQuality` (calls `build(lo)` to make the mesh groups), `prepare` (solves every skeleton on the CPU, fills the palette `PAL` and the instance lists `GL`), `opaque` and `shadow`.

---

## 2. mod_guns: data format and how a gun is modelled

### 2.1 Registry entry
`G.gunModels[id] = {cls, name, scope?, build(K, lo, lod), pt:{…}, fp:{hip, ads, dir}, tp:{e}}` (header l.3). `D(o)` (l.56) supplies defaults:
- `fp.hip = [.042, -.015, .25]`
- `fp.ads = [.167, .147 - pt.eye[0], .26]`
- `fp.dir = [0, 0]`
- `tp.e = [.36, .05, -.07]`

`U(o)` (l.296) does the same for utilities, with `tp.e = [.5, .15, .04]`.

- `cls`: `rifle | smg | bullpup | shoulder | hip | pistol | rocket | rope`. It decides first-person stance (`hip` = M134 with no ADS; `shoulder` = RPG reload pose), the default left-hand point, and the third-person aim (`pst` = pistol).
- **Weapon frame = bone 17**: origin at the **centre of the right fist on the pistol grip**, +Z toward the muzzle, +Y up, **+X the gun's left**. This is the same handedness as glTF: right-handed, +Y up, +Z forward, +X left. See §8.4 for how to export from Blender.
- `pt` attachment points, all in the bone-17 frame:
  - `mz`: muzzle (flash and tracer origin; NPC muzzle)
  - `h2`: left-hand IK target (support hand)
  - `butt`: z of the butt (gunview framing)
  - `eye: [sightLineY, zRear, zFront]`: iron-sight line height and the rear/front sight z
  - `mount`: T-scope rail point (only K2-family/AKM/M16 have one)
  - `gl`: glint point on floor guns
  - `opt`: RPG PGO-7 eyepiece
  - `bip`: K14 bipod hinge
  - `grip2`: M134 carry handle
  - `spin: [x, y, z, r]`: M134 barrel axis and radius
  - `rkt`: rocket seat
  - `dot`: K2C has a red dot sight
  - `c`: utility centre (spin pivot in flight)
  - `r`: centre-to-floor distance (stand on floor)
- `fp`: first-person **right-fist target in camera space** at hip (`aim` 0) and at ADS (`aim` 1), plus `dir` (barrel yaw/pitch offset at hip). Calibrated so that at 1280×720 the sight line `pt.eye` (RPG: `pt.opt`) sits at screen centre within ±1 px, measured with `G.people.fpAt(q)`.
- `tp.e`: third-person aim stance. The right fist sits `e[0]` forward along the aim, `e[1]` sideways and `e[2]` up, in the body frame (mod_people l.558).

### 2.2 Geometry: procedural "lofts", no files
`build(K, lo, lod)` calls `K.loft` (mod_people l.20) through a small kit (`kit()`, l.12–28). Every primitive is a **ring loft**: rings of `n` vertices joined into a closed tube, with ends capped by radius-0 rings. Each vertex carries a **material id**, a bone pair (all `[9,17,17,1]`, so 100 % bone 17) and a normal accumulated from face normals at build time.
- `T(rows, mat, n, y, x, fn)`: tube along Z. Rows are `[z, rX, rY?]`, centred at (x, y). The optional `fn` is a vertex warp (`rib()` cuts K2/M16 handguard ribs).
- `B(rows, mat, n, x)`: rounded box along Z. Rows are `[z, halfW, halfH, yCentre, xOff]` (superellipse exponent .32, so nearly square).
- `V(rows, mat, n, x, z, ex)`: vertical loft (grips, magazines). Rows are `[y, halfW(x), halfDepth(z), xOff, zOff]`.
- `S(a, b, r0, mat, n, r1)`: cylinder between two points; elliptical when `r = [w, h]`.
- `P(points, r, mat)`: polyline of `S` (trigger guards, slings, hook prongs).
- Shared parts:
  - `pgrip` pistol grip: 7 cm below the fist centre, raked back by `rk` .3
  - `guard` trigger guard
  - `stanag` curved 30-round magazine: bottom at y −.10, half-width .0125, front-to-back .066
  - `flashHider`
  - `k2front` (barrel, flash hider, gas block with front-sight tower and ears, two gas tubes)
  - `k2rx` receiver and magazine well
  - `m4stock` buffer tube with 6-position stock and rubber pad
  - `hinge`, `rail`
  - `quad` quad rail
- **LOD**:
  - `lod = 1` builds a second, coarser mesh (rings of 4–5 vertices, small details skipped by `if(!lod)`).
  - `lo = 1` (quality level 0) drops 2 ring vertices everywhere.
  - Detail versus LOD is chosen per instance (§3).

### 2.3 Gun materials (ids in vertex data → mod_people fragment shader, l.228–250 and l.393–396)

All guns are very dark, tuned for the old lighting model. "gl" is the old gloss factor (specular power `8 + 200·gl²`), not PBR roughness. Patterns use bone-space coordinates `b` and value noise `n3`, blurred by pixel footprint.

| id | meaning | albedo (linear) · gl | notes |
|---|---|---|---|
| 10 | steel | .035,.036,.04 · .65 | syringe needle, BDS grip medallions |
| 11 | AKM red-brown wood | .12,.034,.015 · .45 | grain noise stretched along Z |
| 12 | resin | .02 · .3 (fallback branch) | M134 motor, radio antenna |
| 13 | T-scope black | .022,.022,.025 · .55 | lens discs at the tube ends, coated tint |
| 17 | satin steel | .15,.155,.16 · .62 | knife blade, handcuffs; adds env reflection |
| 18 | radio olive polymer | .085,.095,.058 · .32 | speaker grooves on the +X face |
| 19 | matte polymer | .05,.05,.054 · .36 | most furniture |
| 20 | parkerized steel | .054,.056,.06 · .5 | barrels, sights, slides |
| 21 | anodized rail | .046,.049,.056 · .62 | cross grooves every ≈ 9.5 mm |
| 22 / 43 | rubber | .025 · .18 | cloth micro-normal .2 |
| 23 | AUG olive | .085,.083,.058 · .32 | also the grenade body |
| 24 | amber translucent | .2,.1,.025 → .32,.2,.06 with round stripes · .75 | fake transmission tint `tc` (AUG magazine, molotov bottle, syringe liquid) |
| 25 | RPG varnished wood | .22,.09,.035 · .55 | |
| 26 | warhead khaki | .3,.27,.12 · .4 | hidden when unloaded (part bit 16) |
| 27 / 31 | gunmetal | .06 · .55 | 31 = M134 barrels (spin) |
| 28 | brass | .45,.32,.1 · .8 | declared, unused |
| 29 | webbing / sling | .07,.075,.045 · .08 | cloth .8 (RPG sling, M134 chute, rag, rope) |
| 30 | AKM plum grip | .07,.03,.025 · .38 | |
| 32 | red | .35,.02,.02 · .5 | M134 button, syringe plunger head |
| 33 / 39 | coated lens | .004 · .9 | tint by normal. 39 = K2C dot lens (red dot at ADS, emissive 6,.15,.08 HDR) |
| 34 | rocket steel | .08 · .5 | hidden when unloaded |
| 35 | bipod (parkerized) | | animated: unfold |
| 36 | bolt handle | ×1.4 brighter, gl .6 | animated: bolt cycle |
| 37 | scope rings | | moves with the scope mount offset |
| 38 | dot-sight body (polymer) | | hidden when the T-scope is on (bit 64) |
| 40 | light-grey STANAG / syringe barrel | .09 · .45 | |
| 41 | M16 rear aperture drum | | first person: Ø 9 mm hole discarded at (0, .157) |
| 42 / 43 | K7 folding stock / its pad | | animated: fold |

The floor-gun glint is a white additive spot at `(0, pt.gl.y, pt.gl.z)` on props, using `G.time`.

### 2.4 Animated parts and pivots
These are vertex-shader deforms in mod_people `gx()` (l.159), selected by **material id**. Parameters come from palette row 19 (`gpar`, l.795): `[spinAngle, boltCyc, bipod, scopeDy, scopeDz, dot, glint, glintY, glintZ, fold]`.

| part (material) | pivot / axis (bone-17 frame) | motion | driven by |
|---|---|---|---|
| M134 barrels (31) | axis ∥Z through (0, .02) | rotate by angle | `fp.spin` / prop `spin` = `st.spa` (+= spin·40 rad/s) |
| K14 bipod (35) | hinge axis ∥X through (y .035, z .38) | swing down 1.45·b rad; legs splay ±x by .36·b·depth | `fp.bip` / prop `bip` (1 when crouched and still) |
| K14 bolt (36) | axis ∥Z through (0, .07) | lift −1.05 rad (cyc 0–.22), slide back .08 m (.22–.4), forward (.6–.78), down (.78–1) | `fp.cyc` (0→1 over .95 s after each shot) |
| T-scope (13, 37; mesh group "scope") | none | translate (0, mount.y − .125, mount.z − .07) | `P.scope` / `fp.scope` |
| K7 stock (42, 43) | vertical axis through (x −.025, z −.07) | rotate π·fold (folds to the right) | prop default fold 1; people/first person 0 |
| RPG rocket (26, 34) | none | visibility | part bit 16 = `loaded` |
| K2C dot (38, 39) | none | visibility, plus first-person ADS cutouts | bit 64 = no T-scope; `fp.dot` |

**Missing animations**: trigger, slide or charging handle, magazine drop/insert, hammer, and pistol slide recoil are all absent. Reload is a whole-gun pose dip: `fp.reload` 0→1 gives `sin(π·r)` lowering and tilting; on the RPG the tube tilts and the left hand goes to the muzzle. Recoil is `fp.kick`: the gun moves back .045 and up, and the camera pitch is changed through `adapter.recoil`.

### 2.5 Every model: Blender reference
Sizes are bounding boxes of the detail mesh, computed by running `build()` (tool: `scratchpad/three/tools/gunbox.js` → `gunbox.json`). Order is x (width) × y (height) × z (length). Vertex counts are detail/LOD; the y range includes the magazine and grip.

**TKW-critical**

- **K2** `k2`, rifle. 0.074 × 0.253 × 0.963 (z −.303….66; y −.106….147). 1072/400 verts.
  - Bore axis y .075.
  - Barrel z .18→.66, r .011→.0085. Flash hider z .61–.66, r .0115.
  - Gas block and front-sight tower z .478–.522 (half-width .012, y .067–.107). Two protective ears x ±.012 rising to y .147; post to y .139. Gas tubes z .37–.5 at y .103 (r .006) and y .089, x .012.
  - **Round ribbed handguard** z .172–.38, r .0275–.029 (8 ribs).
  - Receiver z −.045→.183, y .03–.115, half-width .025. Magazine well z .06–.155.
  - Rear sight drum z .03–.072, top y .138. Charging handle on the right side (x −.03…−.045, y .1, z .09–.13).
  - Pistol grip down to y −.077. Trigger guard z −.01….07.
  - STANAG magazine (40) z ≈ .105–.183, down to y −.106.
  - Folding hinge z −.057…−.039, y .08.
  - Solid folding stock z −.05→−.303: deepens toward the butt (height .072 at the front to .12 at the butt), heel high.
  - Materials 19 (polymer), 20 (parkerized metal), 40 (magazine).
  - `pt`: `mz [0,.075,.66]`, `h2 [0,-.005,.27]` (left hand on the handguard), `eye [.143, 0, .5]`, `mount [0,.175,.07]`, `gl [0,.118,.06]`.
  - `fp`: `hip [.042,-.015,.25]`, `ads [.167,.004,.26]`.
- **K5** `k5`, pistol (NPC and TKW player). 0.026 × 0.151 × 0.21. 166/45 verts.
  - Slide (20) z −.05→.16, half-width .011, half-height .013–.016, centred y .045 (top .061).
  - Grip and frame (19) from y .03 down to −.09, raked back to z −.031 (half-width .012–.013, half-depth .018–.02).
  - Trigger guard z −.005….045.
  - `pt`: `mz [0,.045,.16]`, `h2 [.03,-.025,.02]` (left hand cups the right), `eye [.07,-.04,.14]`.
  - `fp`: `hip [.072,.01,.34]`, `ads [.172,.072,.3]`. `tp.e [.5,.15,.04]`.
- **AKM** `akm` (NPC alias `ak`), rifle. 0.057 × 0.262 × 0.902. 986/425 verts.
  - Bore y .07. Barrel z .2→.57, r .0095. Slant brake z .565–.61, r .011. Front-sight base z .535–.56 with post and ears to y .12. Gas block z .44–.465. Gas tube z .39–.45 at y .094.
  - Upper wood (11) z .268–.39, r .017, at y .096. Lower wood z .205–.37 (half-width .026, height ±.0235, centre y .06).
  - Stamped receiver z −.03→.205, y .034–.102. Dust cover r .017–.0185 at y .094. Rear sight z .19–.215.
  - Selector on the right (x −.022, z .05–.14).
  - **Curved magazine**: 14 rings, top y .035, bottom ≈ −.14, curving forward from z .14 to .225; half-width .014, depth .065–.073.
  - Plum grip (30), 18°, down to y −.072. Trigger guard z −.01….075.
  - Fixed wooden stock (11) z −.03→−.285, butt height ≈ .1 centred y .033. Butt plate (20) z −.284…−.292.
  - `pt`: `mz [0,.07,.61]`, `h2 [0,-.01,.3]`, `eye [.118,0,.55]`, `mount [0,.175,.07]`.
  - `fp`: `hip [.052,-.05,.19]`, `ads [.1674,.0274,.27]`, `dir [.1,-.15]` (barrel canted in at hip).
- **Syringe** `syr` (defined in `mod_tkwbase.js` l.35–48 using the mod_guns conventions; drawn only when `G.gunModels.syr` exists). 0.04 × 0.024 × 0.232. 224/114 verts.
  - Plunger head (32 red) z −.062…−.055, r .012. Plunger rod (40) z −.055…−.004, r .0035. Finger flange (40) z −.007….001, .042 × .014.
  - Barrel (40, opaque grey today, glass in a remake) z 0→.113, r .0095 tapering to .0032.
  - Liquid (24 amber) z .006–.072, r .0099. Needle (10) z .113→.17, r .0014→.0009.
  - `pt`: `mz [0,0,.17]`, `c [0,0,.06]` (flight pivot), `r .012`.
  - `fp`: `hip [.08,-.05,.3]`, `ads [.13,-.01,.5]` (= stab forward).
  - **The thrown dart prop is drawn at 1.8× scale**: `M4.fromDir(p, dir, roll, 1.8)`, mod_tkwbase l.298 and l.341.
- **Radio**: built into mod_people (`radio()` l.149, mesh group 3), not in `G.gunModels`.
  - Rounded box y −.075….124 (≈20 cm tall), x ±.021, z ±.04. Material 18.
  - Rubber antenna (12) at z −.024, y .12→.19, r .007→.0048. Channel knob at z +.022, y .12–.138, r .0075.
  - Speaker grooves on the +X face (y .02–.1).
  - **Attached to the LEFT fist.** It follows the head, tilted 20° (l.677).
  - TKW: first person `fp.gun='radio'` during the radio phase (tkwbase l.423, `aim .55` with a bob); co-op avatars use `AVG[3]`.
- **T-scope**: mod_people `scope()` l.137, mesh group 1, materials 13 and 37.
  - Axis at y .105 + `(mount.y − .125)`, giving y .155 on K2.
  - Objective bell z .162–.19, r .022. Tube z −.005….132, r .0135. Eyepiece z −.068…−.035, r .018.
  - Rings at z .1 and .012 (r .0165), bases at y .08.
  - Drawn for first person when `fp.scope`, and for NPCs with `P.scope`.
- **Fists** `fist`: 6 mm rubber ball (22) hidden in the hand, because a model must exist for the hand pose to be drawn. The real fists are mod_people hands. `fp.ads [.15,.03,.52]` = extended punch.

**SKW-only**

- **K2C1** 0.066 × 0.253 × 0.983.
  - Like K2, with barrel/gas lengths changed: muzzle .685, gas tube starts at .4.
  - Quad rail (21) z .22–.4, square half-size .029, with polymer side covers z .25–.37.
  - Vertical foregrip (22) at z .265, y .047→−.056, r .015. Top rail z −.03….2 at y .116.
  - Hinge z −.067…−.049. Buffer tube (21) z −.06…−.165, r .0145.
  - Skeleton stock (19) z −.15…−.276: cheek bar y .079–.083, lower strut, rubber pad (22) z −.272…−.298, 13 cm tall.
  - `h2 [0,-.005,.265]` = foregrip.
- **K2C** 0.058 × 0.289 × 0.838.
  - Muzzle .505; large flash hider to .54. Quad rail z .17–.36. Foregrip z .29. Top rail.
  - Riser (38) z .02–.08 at y .128. **Dot-sight tube** (38) z 0–.1, r .0225, at y .155, with lenses (39) at both ends, rear rubber cap (22) and adjustment knob.
  - M4 stock to z −.29.
  - `eye [.155,0,.1]`, `dot:1`.
- **K2A** 0.058 × 0.253 × 0.988. Long rail handguard z .155–.36 with side slots. Low rear sight (20) z 0–.025 at y .13. M4 stock to −.31.
- **K7** SMG 0.054 × 0.275 × 0.772.
  - Integral suppressor z .17–.47, r .021–.0225, at y .065. 12 cooling fins z .1–.172.
  - Front sight z .095–.115 with ears. Receiver z −.075….105.
  - Straight 9 mm magazine at z ≈ .073, y .03→−.145.
  - **Folding skeleton stock**: rods (42) from (0,.085,−.07)→(0,.065,−.282) and (0,.036,−.07)→(0,−.025,−.27); butt plate (43) z −.27…−.302, 13 cm tall. Hinge at (x −.025, z −.07).
  - `eye [.128,0,.1]`.
- **K14** sniper 0.092 × 0.282 × 1.346.
  - Suppressor z .74–.95, r .0225. Barrel z .2–.74. Octagonal free-float forend (21) z .205–.435. Top rail z −.03….43 at y .103. Round receiver.
  - **Bolt handle (36)** on the right, (−.02,.075,.03)→(−.055,.055,.03), knob r .0095.
  - 5-round box magazine down to y −.064.
  - **Scope** (19 body, 33 lenses), axis y .137, z −.106….272: objective bell r .028, tube .015, ocular bell .0225, top and side turrets at z .07, rings (21) at z .02 and .12.
  - **Bipod** (35): legs at x ±.013 folded under the barrel z .38→.585; hinge (y .035, z .38); mount (20) z .37–.39.
  - Thumbhole stock to z −.375 with cheek rest, lower bar, rubber pad (22) to −.396, rear monopod nub.
  - `eye [.137,-.1,.27]` (scope), `bip [0,.035,.38]`.
- **RPG-7** shoulder 0.132 × 0.31 × 1.34 including the rocket.
  - Tube (20) z −.74→.21, r .026–.028, at y .085. Venturi flare at the back (r .045 at −.74).
  - **Wooden heat shield** (25) z −.569…−.226, r .0385. Ring at z −.43.
  - Front grip (25) at the origin (right fist), y .04→−.116. **Rear grip** at z −.15 = `h2`. Trigger housing.
  - Front sight z .18. **PGO-7 optic on the LEFT** (x +.06, axis y .165, z −.17…−.043), rubber eyecup (22) to −.205, bracket.
  - Sling (29).
  - **Rocket PG-7**: motor neck (34) z .21–.31; warhead (26) z .305–.58, max r .0425; tip to .6.
  - `opt [.06,.165,-.205]`, `rkt [0,.085,.21]`.
- **PG-7 flying rocket** `rpg7r`: same rocket, origin at its base, `mz [0,0,.39]`, used as a prop in flight.
- **M16A2** 0.072 × 0.277 × 1.007.
  - Flash hider to .71. **Triangular front-sight tower** at z .555 rising to the post at y .157.
  - Ribbed round handguard (19) z .2–.525, r .031–.036, with delta ring.
  - Upper receiver (20) and lower receiver. **Carry handle**: front post, top bar at y .142, rear sight body, **aperture drum (41)** at y .157.
  - STANAG magazine (20) to −.105. A2 fixed stock to −.29, rubber pad.
  - `mount [0,.21,.07]`.
- **AUG A1** bullpup 0.064 × 0.259 × 0.795.
  - Barrel z .05–.43. Olive stock body (23) z .105→−.365, butt hook −.057.
  - Big trigger-guard loop. Folding foregrip at z .16. **Translucent magazine** (24) z ≈ −.16…−.14, down to y −.095.
  - Integral 1.5× scope (19, 33) z −.1….1 at y .145, two legs.
  - `eye [.145,-.1,.1]`.
- **M134** hip 0.177 × 0.432 × 0.899.
  - 6 barrels (31) z .38–.86, r .0095, on a circle of r .032 around (0,.02). Clamps at z .38, .6, .79–.862.
  - Front drum (27) z .27–.39, r .075. Body z .04–.29 (≈ .14 × .16). Motor (12) on top. Feeder below. Ammo chute (29).
  - **Rear spade grips** (22) at x ±.07 (vertical, ±.075) with cross bars and a red button (32).
  - Top carry handle at z .16–.32 = `h2`/`grip2 [0,.1,.26]`.
  - `spin [0,.02,.6,.032]`. First person: lower right, turned 7° inward.
- **Baekdusan pistol** `bds` (Story 3): CZ-75-like, 0.031 × 0.151 × 0.239.
  - Slide z −.046….166 with rear serrations. Frame rails and dust cover. Beavertail. Grip with steel straps, rubber panels (22) and steel medallions (10).
  - Round trigger guard, curved trigger, ring hammer, sights, left slide stop, safety, muzzle crown (27).
  - Same reference points as K5.
- **Utilities** (SKW Story 1–5 slot 4; all `cls 'pistol'`):
  - **Grenade** `nade`: olive egg (23) r .033, y .016–.085; fuse head (20) to y .098; spoon and pin ring. `c [0,.05,.015]`, `r .034`.
  - **Molotov** `molo`: amber bottle (24) y −.04….171 (r .034, neck .012); rag wick (29) to y .208.
  - **Handcuffs** `cuff`: two rings (17) r .03 lying flat at z .07 and .15, lock boxes, chain.
  - **Grappling hook** `hook`: shaft (20) z −.03….135, rear ring, 3 prongs out to r .046.
  - **Rope** `rope`: (29) r .006, **exactly 1 m along +Z**. mod_arms stretches it with a non-uniform Z scale (`segM`, l.323).
- **Knife** (mod_people `knife()` l.143, group 2): origin at the handle centre, blade +Z (17 cm clip point), material 17.

---

## 3. How guns are drawn today (mod_people)

1. **Mesh build** `build(lo)` (l.768):
   - Mesh groups in order: 0 body, 1 scope, 2 knife, 3 radio, then for every key of `G.gunModels` that has a `build`: `4+2i` detail and `5+2i` LOD, then 5 head LODs.
   - Everything goes into **one** vertex buffer (40 B/vertex: pos, normal, bone pair+weight, material) with **uint16 indices**, so the hard cap is 65 535 vertices for all people and guns together (`G.err('people: vertex budget')`; comments in mod_guns say "keep vertices low").
   - It rebuilds when the key list of `G.gunModels` changes. That is how the syringe added later by mod_tkwbase gets meshed.
   - `GX[k]` = mesh x-extent, used for floor props (with the K7 fold applied).
2. **Instances** (`prepare`, l.811–856):
   - Each person `P` gets palette slot `n`: 20 mat4 per slot. Rows 0–17 are skin matrices (row 17 = **weapon bone world matrix**; its bind joint is at the origin, so row 17 is the bone matrix itself). Row 18 holds per-person params; row 19 holds gun params.
   - `pushG(P.gun, n, det)` appends the slot to that gun's detail group when `level ≥ 1` and the person is within 6 m, otherwise to its LOD group. NPC aliases: `ak → akm`, `rifle → k2c1`, `pistol → k5`.
   - **Props** (`G.people.props`; floor guns, flying rocket, thrown utilities, rope, TKW darts) take a slot with row 17 = `Q.M`. Row 18 has kind −1 and parts bits (`loaded` → 16, plus 64). Detail when within 4 m or `Q.lod === 0`.
   - Floor guns lying on their side (`_arms && |M[1]| > .9`) are lifted by the mesh's half-width on the down side, so the K14 bolt, PGO-7 and M134 never sink into the floor.
   - The **first-person rig** is always the last slot, always detailed.
3. **Draw** (`draw`, l.761): one `drawIndexed` per group with instance ranges. The first-person instance is drawn with a cull-none pipeline. The shadow pass skips the first-person instance. The vertex shader skins with 2 bones, applies `gx()` for animated parts, and hides parts by bitmask (rocket, dot, holster, etc.). In first person it hides everything except the arms and gun.
4. **Hit tests never use the mesh.** `G.people.ray` (l.745) tests 10 CPU capsules on `P._j` (joints written by the CPU skeleton solver `solve`, l.644). Gun meshes have no collision.

---

## 4. First-person viewmodel

- **Contract object** `G.people.fp` (mod_people l.608):
  - mod_arms `outView()` (l.591) writes: `gun, aim, kick, hide, scope, reload, cyc, spin, loaded, bip, dot, fire, lower`.
  - The segment writes `on, bob, sway`. TKW also sets `kind 'rok', hg 9, pm 8, vr 1` (Kim Minsu's look: hair, no plates, holster, navy plain-clothes tactical suit), from `G.tkwChars.FP`.
  - `fp.on = 0` while dead or while `view.hide` is set (tkwbase l.380).
- **Space**: camera space. `FP._W = [x = cross(up, z), y, z = forward, camPos]` (l.849): +X left, +Y up, +Z forward, the same convention as model space.
  - `fpose()` (l.610) places the body root at (0, −.63, .12). The right fist target is `lerp(fp.hip, fp.ads, aim)` plus bob, kick (−.045 z, +.01 y), reload (sin dip) and sway. The weapon axis is `(sway·.4 + dir·(1−aim), …, 1)`.
  - The arms are solved by IK to the fist and to `pt.h2`. The fingers curl around a grip axis 2.6 cm from the palm (vertex shader).
- **FOV**: the **same projection as the world camera**; there is no separate viewmodel FOV. In TKW base:
  - `c.fov = (1.13 rad + .06 when running) × view.fovK`, `c.near = .08`. 1.13 rad is a vertical FOV of 64.7°.
  - ADS without optics: `fovK = 1 − (1 − fv)·ads` (fv .8 for rifles, .85 for pistols/SMG).
  - Optics with zoom `z` (scope 3.5, AUG 1.5, PGO 2.7, K14 6): `fovK = 2·atan(tan(.565)/z)/1.13`, and mouse sensitivity is divided by z.
- **Depth**: the projection is reversed-Z with an infinite far plane (`M4.persp`). The first-person vertex shader **compresses clip z** to `c.z = .9·w + .1·z` (l.199), so the viewmodel occupies NDC depth .9–1 and draws in front of everything farther than about 9 cm. It does not clip into walls. The same `viewProj` is used, so the screen position is exact; only depth is cheated.
- **Lighting**: the same lit shader; ambient ×1.6 for the first-person instance (`fpv`). It does not cast shadows.
- **First-person-only shader tricks**:
  - K2C at ADS: the dot-tube caps (38, 22) are discarded and the lens (39) shows only an emissive red dot.
  - M16: the rear aperture (41) gets a Ø 9 mm hole.
  - These matter for SKW, not TKW.
- **Scopes and overlays**:
  - `view.ovA` (mod_arms l.528): overlay fades in after ADS > .6 (PGO .3, AUG ring .45). DOM SVG: mil-dot `#wsc`, AUG ring `#wrg`, PGO-7 chevrons `#wpg`.
  - When the overlay passes .3, `view.hide = 1`, so `fp.hide` is set and TKW sets `fp.on = 0`.
  - These overlays are pure DOM and survive the port unchanged.
- **Muzzle point in first person**: `G.people.muzzle(G.people.fp)` (l.744) gives the world position of the bone-17 origin plus `pt.mz`, and the bone Z direction. mod_arms uses an eye-based point (`eye + f·.5 − up·.08`) instead when the overlay passes .3 (l.199).

---

## 5. Muzzle flash, tracers, lights, impacts (mod_arms → mod_fx, core lights)

Everything is spawned procedurally through `G.fx` (GPU particles, owned by the fx slice) and `G.addLight(pos, rgb, intensity, radius, life)`. The core light list is uploaded as 8 point lights.

- **Per shot** (`shoot`, l.207):
  - `G.fx.burst('muzzle', mo, {size: w.fl, dir: d})`. `fl`: rifles .02, K7 .008 (suppressed), K14 .015, M134 .03 on every 2nd round, RPG 0.
  - `G.addLight(eye + f·.9, [1,.78,.45], 2.2 (quiet .66), r 4, life .05)`. M134: one light refreshed every .05 s.
- **Tracers**: `G.fx.tracer(mo, dir, 380 m/s, .01)` on every shot with `tr: 1`. That covers all rifles, **K5 included**. K7 has `tr: 0`; M134 gets one on every 3rd round. The tracer start is the muzzle and the end is the hit distance.
- **Impacts**: world hit → `burst('hit', {size .14})` and `burst('smoke', .04)`. Person hit → `burst('hit', .1)`. Punch → `'hit'` .05.
- **RPG**:
  - `burst('launch')`, back-blast smoke, light 8.
  - Rocket trail `G.fx.trail(p, v, 'missile', dt)`.
  - Explosion `boomFx` (l.290): `burst('explosion', .6)` + `'flash'` + light 25/18. Shake and sound only, no damage.
- **Molotov fires**: 5 `trail('fire')` emitters on a 2.1 m ring plus a flickering light (l.374).
- **TKW enemy fire** (tkwbase l.229 and l.756): `PP().muzzle(P)` (NPC bone 17 + `pt.mz`) gives `burst('muzzle', .35)`, a light, and tracers at 700 m/s half the time.
- **TKW co-op avatars** (tkwnet l.239): `PP.muzzle(P)` gives tracer, muzzle burst and light per received shot.

---

## 6. mod_arms: logic versus render coupling

### 6.1 Pure logic (portable unchanged)
- Weapon table `W` (l.15–34): `slot P/S/H`, calibre, magazine size, fire rate, modes, damage, spread (`sp` hip, `ad` ADS factor), kick, reload time (`rl`), `fv` ADS FOV, `zm` zoom, `ov` overlay, `sc` scope (0 none / 1 T-mountable / 2 built-in), `tr`, `fl`, `pk` floor ammo, `ch` chamber +1, `fb` fallback model, `mg` magnet cone.
- Calibre pools with caps (`CAP`).
- Utilities `UT = nade molo hook cuff`, `UX = +syr`. `W.fist/nade/…/syr` are frozen, non-enumerable placeholders.
- Inventory `inv` (4 slots: `[0]` rifle, `[1]` pistol/SMG, `[2]` any gun or fists, `[3]` utilities), `take`/`dropGun`/`give`/`kit`/`snap`/`restore`/`topUp`, `sw`/`cycle`/`ucycle`, `reload`/`reloadDone`.
- Fire modes (auto, burst 3, semi, bolt, spin), `spread()`, `recoil()` → `A.recoil`, the M134 spin-up state machine, `magnet()` aim assist (uses `A.targets` and `pts(P)` from `P._j`).
- Hitscan through `A.solid` (world) then `ray()` (`A.ray` or `G.people.ray`). K14 penetrates one target.
- RPG rocket physics (60→150 m/s, gravity 3, arming at 5 m, blast `blastF` 7 m).
- Utilities physics (17 m/s throw, bounce, 2.5 s fuse, molotov 3.5 m fire for 7 s), hook pull, cuffs.
- Floor drops `scatter`/`add`/`pick`/`grab`/`seen`; prompts; HUD HTML; online `onFx`/`fx`; test hooks `dbg`/`D`.

### 6.2 Render coupling points (the port must keep these contracts)

1. **`G.people.fp`** fields (§4), written every frame by `outView`. `fpOff()` reads `fp.on`/`fp.hide` to block ADS.
2. **`G.people.props` array** (identity matters: `props()` l.58 falls back to a private array). Entries are `{id, M (Float32Array 16, column-major world), vis, loaded, spin, bip, fold?, glint?, lod?, _arms | _tkd}`:
   - floor guns and utilities (`add` l.613)
   - flying rocket (`rk.prop`, id `rpg7r`, `M4.fromDir`)
   - thrown nade/molotov (`addPj`, `uM` pivots at `pt.c`, stood on the floor with `pt.r`)
   - rope (`segM`, 1 m model stretched)
   - TKW darts (tkwbase)
3. **`G.gunModels` existence affects logic.**
   - `mkey(id)` (l.66) returns the id only if `G.gunModels[id]` exists **and** `props` is an array; otherwise the fallback `fb` (`'rifle' | 'ak' | 'pistol'`).
   - `mdl(id)` decides `prop.vis`. `uM` reads `pt.c`/`pt.r`.
   - `rk.prop.vis` needs `G.gunModels`.
   - **Keep the registry with every id and its `pt`/`fp`/`tp`/`cls` data even when meshes come from glb.**
4. **`G.people.muzzle(fp)`** for flash and tracer origin (needs the CPU bone solve plus `pt.mz`).
5. **`G.people.ray`** (CPU capsules) for bullets, punch, cuff and syringe stab; `pts(P)` reads `P._j`. tkwnet monkey-patches `PP.ray` so co-op avatars are transparent to bullets (l.425).
6. `G.fx.burst/trail/tracer`, `G.addLight`, `G.sfx` (§5).
7. **`G.project(p)`** → CSS px, for the ▼ pickup markers (`markers` l.737).
8. **Floor glint**: `G.draw('wglint', M4.trs(p, …, scale), [g,g,g,0])` with the procedural 4-point star mesh `glintMesh()` (l.762), through mod_mesh. SKW only.
9. **`view`** (`fovK, zoom, ov, ovA, kick, hide, sens, mv, ads, lock, scope, nosprint`) is consumed by the segment's camera code (TKW: `player()` in tkwbase l.360–380).

### 6.3 TKW adapter and hooks (mod_tkwbase l.347–357, l.129)
- `bind({story:0, hits:'enemy', hud:'lite', eye, fwd, solid: tkwMap.solid, ground, collide, me, recoil, onHit, onSyr, syrThrow, onBlast: ()=>0, hurtSelf: ()=>{}, inf, allow, busyE, people})`, then:
  - `kit(0)`: empty, no utilities
  - `give('k2', 0)`
  - `give('k5', 0)`
  - `util.give('syr', 3)`
  - `dbg.sel(0)`: holding K2
- **`inf(id)`** → `id === 'k2' || 'k5' || 'syr'`. mod_arms `inf()` (l.64) makes the reserve and the syringe count never drop. The HUD shows ∞. Magazines still empty and still need R (`reload` allows it when `inf`; `reloadDone` fills to the magazine size).
- **`syrU()`** (l.424):
  1. Ray to 6 m. If there is no live person within 1.8 m **and** `A.syrThrow` is a function, call `A.syrThrow(hand3(), fwd, eye)`. `hand3` = eye + .4·fwd + .13·right − .13 up. A truthy return gives `st.uk = 'syrt'`, cooldown .6 s, and returns `'syrt'`. First person shows `'fist'` from .16 to .45 s after the throw (the hand is empty).
  2. Otherwise, a stab within 1.8 m calls `A.onSyr(P, hit)`. Truthy gives the "조용히 처치" note and cooldown .8 s.
  3. The stab animation is `haim()`: `fp.aim` follows `sin(π·u)` over .4 s, pushing the syringe to `fp.ads`.
- **`throwSyr`** (tkwbase l.288): a dart of 34 m/s with a slight upward bias, gravity 2.6, range 25 m. Walls and ground come from `tkwMap.solid`/`ground`. **Body hits use a CPU vertical cylinder** (r .32, feet +.1…+1.85), not the mesh. The visual is a `props` entry `{id:'syr', M: fromDir(p, v, spin, 1.8), _tkd:1}`, with a small light while flying. In co-op the host judges hits and guests send `bj` and draw locally.
- Fists: `onHit` with fists on an unaware guard gives a knockout. Gunshots raise the alarm.
- **Co-op avatars** (tkwnet `AVG = ['pistol', 0, 'syr', 'radio', 0, 'k2']`): mod_people persons with the gun visible in third person, poses `fire`/`aim`, tracers through `PP.muzzle`.
- Tests: `verify_tkw_online.js` drives `G.arms.dbg.state/sel/punch/fire/use`, `G.arms.st.ads/spr` and `G.tkwBase.dbg.aimAt` (which aims at `P._j` head joints). None of these read rendering, so they survive the port if the CPU skeleton stays.

---

## 7. mod_ruins

### 7.1 What it is
Story 4: grey-dawn ruined Seogang boulevard right after a battle, plus a North Korean **Mi-8/17-class transport helicopter**.
- World frame: squad cover at the origin, **+Z = forward along the boulevard**.
- Public API `G.ruins = {on, K, S:{heli, rotor, door}, ext, ground(x,z), collide(p, r=.3), ray(o, d, mx=200), heliPos(), heliM(), ENV}`.
- `RU.ext` (Stories 5 and TKW) = `{heli:1, pose:{p, yaw, pitch, roll}, dust?}`. With `!on && ext.heli`, **only the heli is drawn**: no city, environment, fires or smoke. Rotor discs and door state still apply.
- `RU.K` gives Story 4 staging points: `start`, `squad[5]`, `lz [0,0,26]`, `meet`, `crew[4]`.
- `RU.ENV = {sunEl 8, sunAz 32, cloud .85, haze .8, fogDen 1/1100, cloudBase 900, cloudTop 2600, exposure 1.15}`, applied with `G.setEnv` when the city turns on.

### 7.2 Geometry pipeline
- Generators (l.55–86) all go through `surf(nu, nv, f(u,v), color, mat, flip)`: a parametric grid with numeric normals.
  - `pill`: superellipsoid; `blk` (box) is a pill with exponent 10.
  - `loft`: Z axis with superellipse cross-sections.
  - `lathe`, `tube` (sweep along a curve), `wheel` (torus on X).
  - Rough-stone warp `rough(a, k, s)` uses a trigonometric noise `noi`.
- **Vertex format**: 10 floats = pos3, normal3, colour3, material.
- **Instance format**: 20 floats = mat4 (non-uniform scale allowed; normals use `col/|col|²`), `part`, `rnd` (soot seed), 0, `w` (paint index / atlas cell / car flag).
- `bat(fn, instances, flags)` records `{i0, n, f, c, fl}`. Flags: 1 casts a shadow, 2 heli (dynamic instance buffer), 4 skipped on LOW, 8 half the instances on LOW.
- **One shared RNG `G.rng(41)`** drives both geometry and collision placement. Heap positions, chunks and car tilt all consume `rnd()` in build order.
- Totals (measured with `scratchpad/three/tools/ruinscount.js`): **42 769 vertices, 76 960 unique triangles, 1 333 instances (≈ 771k instanced triangles), 35 batches, ≈ 2.7 MB of GPU buffers**, plus a 1024² RGBA sign atlas.

### 7.3 City layout (for a Blender kit)
- **Ground** `terr(x,z) = .15·smoothstep(12.92, 13.08, |x|)`: road at 0, sidewalks +.15 for |x| > 13.
  - Concrete curbs at x ±13 run the full z −150…320.
  - Near grid x −60…60 (1 m inside the road, 3 m outside) × z −150…320 (2 m). A far polar disc out to 3 860 m at y −.4 with gentle undulation.
  - Ground material 0 is fully procedural in WGSL: faded asphalt with patches and cracks; centre double yellow at |x| .22; white dashes at |x| 4.3 and 8.6 (9 m period); edge line 12.4; **crosswalk z 36–41** (1.1 m stripes); sidewalk 0.3 m pavers for |x| > 13.05; rubble dust near buildings; 4 scorch craters `CT`; far rubble soil.
  - Ground contact AO under the heli (body box and wheels, fading with altitude), from uniform `k`.
- **Buildings**:
  - Facades at **x = ±20**, built from bays of **3.4 m (BW) × 2.9 m storeys (SH)**, depth 6.6 m (DEP), wall thickness .24 (WT), floor lift .15 (FY).
  - `s = +1`: east side, facade faces −X, bays advance +Z. `s = −1`: west side.
  - `BLD` (l.91) rows are `{s, z start, n bays, f floors, dm damage, cf per-bay standing floors}`:
    - East: z −64 n8 f9 · z −30 n8 f8 (collapsing to 3) · z 3 n9 f12 (to 2) · z 40 n7 f4 · z 64.5 n3 f6
    - West: z −66 n9 f10 · z −30 n11 f10 · **z 13 n5 f6 dm .8 (cf 3,2,1,1,2; bay 2 = ice-cream shop)** · z 36 n8 f14 · z 64.5 n3 f5
  - Each building picks paint colour index `col` 0–3: cream, grey, beige, blue-grey.
- **Bay variants** (one mesh each, instanced by matrices):

  | variant | instances | content |
  |---|---|---|
  | `bays[0]` intact | 339 | pillar .55 wide · spandrel to .92 m · lintel from 2.3 m · slab band · room box (floor, back wall at −6.6, side wall) · window-frame remnants |
  | `bays[1]` damaged | 100 | rough broken spandrel and lintel · rebar · debris |
  | `bays[2]` blown-out | 52 | pillar, slab, scorched room, rubble, rebar only |
  | `shop` ground floor | 71 | pillar, sign band, dark interior with 3 counters |
  | `tops` intact | 47 | roof slab with 1.05 m parapet |
  | `tops` broken | 24 | broken slab edge |
  | `hang` | 32 | collapse slab hinged at the break, pitched −.3…−.75 rad, rebar; plus sideways slabs from taller neighbours |
  | `shut` | 54 | corrugated roller shutter, pulled .4–2.2 m down |
  | `signs` | 50 | quad, atlas cell 0–9; 20 % lying fallen on the sidewalk |
  | `heaps` | 24 + 1 | rubble mound with unit-size noise, street side of collapsed bays (scale 2.6–3.6 × .9+ × 2.4–3.4) + one at the overpass |
  | `side` walls | | rough end walls per building |

- **Ice-cream shop** (`IC` table l.101): `BLD[7]` bay 2, x = −20, z 19.8–23.2.
  - Band sign (atlas cell 10: cream background, logo badge, pink 아이스크림).
  - Round blade sign (cell 11: logo badge on both faces) on a bracket .9 m out at 3.05 m.
  - Torn pink/cream striped awning (10 stripes).
  - Chest freezer (1.05 × .62 × .84 m, glass lid open .38 rad).
  - The logo is `G.logo.bara`. That module is absent in TKW, so a fallback pink badge is drawn.
- **Scatter**:
  - 150 concrete chunks in 3 variants, each scaled .15–.75.
  - Sandbag wall at z ≈ 1.1, x −7…6, 6 courses of bags .56 × .156 × .33 (198 instances).
  - 4 jersey barriers (2 × .64 × .82).
  - **6 burnt cars** (4.5 × 1.76 × ≈1.43; tyres burnt down to the rims) at (9,−6) (−10.5,9) (11,40) (−6.5,46) (−11.4,−12) (9.5,3.5).
  - **1 burnt bus** (11 × 2.5 × 3.05) at (−9.6, 56), with windows every 1.2 m.
  - **7 concrete utility poles** (10 m, 2 m crossarm at 9 m, 4 insulators, transformer at 7.6 m) at x ±14.6, plus one fallen at (14.6, 36) with tangled wires. Wires sag .8–.9.
  - **Overpass** at z 84, deck top 8.2 m: spans of 31/32 m, 16 m wide, 1 m parapets, piers 2 × 2.6 with 12 m caps. The span right of the road has collapsed into a ramp.
  - **Skyline**: 46 random towers 180–830 m away plus 14 lining the road at z 100–250, in 2 variants (intact / broken top), with procedural window grids.
- **Fires and smoke** (`update`):
  - `FIRES` `trail('fire')` at (30,5,−42) and (−24,7,22).
  - Flickering light at the bus (−9.6, 2.5, 57).
  - Smoke bursts at 4 spots.
  - **6 smoke plumes** (`PLUME`: base, height, width, puff count, period, fire glow) drawn by a stateless instanced billboard shader (`vp`/`fp`: puff = instance index + time, fbm alpha, lit by sun and ambient, premultiplied). Puff count scales by quality.

### 7.4 Ruins WGSL (one module, l.354–552)
- **`vs`/`vsS`**: instanced static mesh and the heli, sharing one shader.
  - Main-rotor blades (`m == 24`) **droop at rest and cone when spinning**: `p.y += mix(−.5, .18, rotorSpeed)·r²`.
  - Uniform `U = {s: time, rotorSpeed, door, quality · h: blink, heliOnly, ext · k: heliX, altitude, heliZ, yaw}`.
- **`fs`** materials:

  | id | surface |
  |---|---|
  | 0 | ground |
  | 1 / 16 | painted concrete: 4 paints, rain streaks, peeling, fire soot by `rnd`, bullet pocks |
  | 2 | interior: darkens and loses sun with depth `−o.z` |
  | 3 / 9 | raw concrete / rubble |
  | 4 | rebar rust |
  | 5 | burnt car: char, rust, paint remnants, dark windows |
  | 6 | sandbag weave |
  | 7 | sign atlas cell by `w`: back faces grey, soot |
  | 8 | frame remnants |
  | 10 | far towers: window grid and soot |
  | 11 / 14 / 15 | overpass / barrier / pole concrete (11 also cracked) |
  | 12 | black |
  | 13 | shop props, awning, metal with soot |
  | 20 | heli olive paint: panel lines every 1.05 m (Z) and .62 m (Y), rivets, belly dirt, exhaust soot, glass, door opening, round windows, red star |
  | 21 | black gloss |
  | 22 | dark metal |
  | 23 | tyres |
  | 24 | blades (dark, **yellow tips** past r 9.9) |
  | 26 | exhaust soot gradient |
  | 27 | nav lights (emissive) |
  | 28 | blinking beacons (`u.h.x`) |

  - Ground-contact AO is applied to buildings, cars and rubble.
  - Lighting: sun × `shadowAt` × `cloudVis`, ambient `ambAt`, `pointLights`, Blinn specular, sky reflection with Fresnel, battle-dust haze, `fogAt`.
- **Ext-mode discards** (`u.h.z`, Story 5 and TKW): cut the **open-door hole** (z 3.55…4.95 − door slide) and **cabin-interior intrusions** so a camera inside the cabin can see out.
- **`vp`/`fp`**: smoke plumes (above).
- **`vd`/`fdsk`**: **rotor blur discs**. 2 instanced quads (main r 10.65 with 5 blades, tail r 1.95 with 3 blades), angular streaks following the rotor angle, alpha fading in at `smoothstep(.3, .75, rotorSpeed)`.
- **Pipelines**:
  - opaque: `depthCompare 'greater'` (reversed Z), cull none, MSAA
  - shadow: `'less'`, depth bias 2 / slope 2
  - transparent: triangle-strip, premultiplied `one, one−srcAlpha`, no depth write

### 7.5 Collision: separate simplified primitives, the same generator
- `RECT [cx, cz, yaw, hx, hz, h, y0?]` (45) and `ROUND [x, z, r, h]` (31), filled **inside `build()`**:
  - per building: the whole footprint box (DEP + .8 deep, height f·SH) and 2 side walls
  - heaps r 2 (h 1)
  - sandbag wall (−.5, 1.15, 6.7 × .42, h 1)
  - jersey barriers
  - cars (2.2 × .9, h 1.4) and bus (5.5 × 1.3, h 3)
  - poles r .22, h 9
  - 3 overpass piers
  - the landed heli box (`HB`: 2.1 × 7, h 3.1, y0 .3) when `RU.on` and the heli is down
- `RU.collide(p, r)` pushes the xz circle out of rotated boxes and circles and returns `[x, terr, z]`. `RU.ray` does slab tests against rects (with y range), vertical cylinders, and a 2-step terrain test.
- **Rendering meshes are never used for collision**, but **positions come from the same `rnd()` stream**. If the port changes how many `rnd()` calls the geometry code makes, heap and chunk positions and the heap colliders move.
- Story 4 is tuned against these positions: search spots ("the bay-2 rubble heap ROUND r 2 at x ≈ −18 blocks the 1.5 m facade spot"), drop placement in `verify_arms_story.js` (uses `G.ruins.collide`), and `G.ruins.K`.
- Consumers: Story 4 (`rc('collide' | 'ground' | 'ray' | 'heliPos' | 'heliM')`) and Story 5 (`collide`, `ground`, `ray`, `heliM`). TKW uses **none** of them; its heli collider is a `tkwMap.dyn` box `[24,0,26.6, 43,4,29.4]` (tkwbase l.181).

### 7.6 Helicopter (the only ruins content TKW needs)
- **Model frame**: origin on the ground below the main-rotor hub, **+Z nose, +X port (door side)**, metres.

| part | geometry |
|---|---|
| Fuselage `fus(v)` (l.301) | length z −14.1…8.65 (22.75 m) |
| Nose | z 6–8.65, tapering glazed nose |
| Cabin | z −2.6…6: half-width 1.25, y .75–3.0, superellipse exponent 3.2 |
| Tail transition | z −5.4…−2.6 |
| Tail boom | z −14.1…−5.4: r .45→.27, centre height 2.47→2.8 |
| Engine cowl | z −5.8…5.05: half-width .98, y 2.75…3.98 |
| Intakes | x ±.52, y 3.42, z 4.3–5.35, r .36–.4, dark plugs |
| Exhausts | from (±.82, 3.38, −.9) back to (±1.37, 3.26, −2), r .2–.25 |
| Mast | r .17, y 3.85–4.5 |
| External fuel tanks | x ±1.74, z −.1…2.95, y 1.18, r .47, with straps |
| Horizontal stabilizer | span ±1.75 at z ≈ −12.45, y 2.55 |
| Tail fin | y 2.55→4.75, z −13.75→−14.55, chord 1.35→.75 |
| Gear | nose 2 × (x ±.21, y .31, z 6.45, r .31); mains x ±2.08, y .5, z −.9, r .5, with struts |
| Small parts | pitots (±.55, 1.75, 7.8→8.9) · aerial |
| Lights | port red (1.76, 2.55, −12.45) · starboard green · tail white (0, 2.82, −14.12) · beacons (0, 3.12, −6.6) and (0, .74, 1.6), blinking 12 % of every .9 s |
| **Sliding door** | port side (x = 1.285), z 3.55–4.95, y .8–2.62, one round window at (z 4.25, y 2.15) r .215 |
| Rotor hub | `HUB [0, 4.58, .15]`: r .5→.35, 5 arms, cap |
| **Main blades** | ×5 at 72°, r .8→10.65, chord .53 (tip .6×), −.12 rad twist |
| **Tail rotor** | `TR [.42, 4.3, −14.45]`: 3 blades r .18→1.95, chord .26, **spins about X** |

- **Painted details** (shader, not geometry; a Blender artist should model or texture them):
  - Cockpit side windows: z 5.85–7.15, y 2.08–2.86, |x| > .72
  - Windscreen: z > 6.45, y > 2.25, |x| < 1.05
  - Glazed nose: z > 7.6, y 1.1–2.25, frame grid .42 × .5
  - Round cabin windows: r .215, every 1.08 m along z −2.3…5.6 at y 2.15 (none in the door area)
  - Red star on the tail boom: z centre −8.5, y 2.62; white disc r .47, red ring .47–.56, red star r .42
- **Per-frame instances** `HBUF` (9 × 20 floats):
  - 0: body
  - 1: door, `M·T(0, 0, −1.45·door)` (slides aft; `S.door` 1 = open)
  - 2: hub, `M·T(HUB)·Ry(ang)`
  - 3–7: blades at `ang + k·72°`; zeroed (hidden) when rotor speed passes ≈ .8, where the blur discs take over
  - 8: tail rotor, `M·T(TR)·Rx(tang)`
  - Rotor speed `rs` eases toward `S.rotor`. Main rotor: `ang += 20.5·rs` rad/s; tail: `tang += 105·rs`.
- **Pose**:
  - `poseRU` (Story 4): Hermite flight path `HP`/`HS` from far sky (−190, 200, 574 relative to the LZ) to the LZ, driven by `S.heli` 0→1. Yaw and roll come from path curvature, pitch flares, then hover sway and a landing bounce.
  - `poseExt` (Story 5 / TKW): the given pose verbatim. `prepare()` re-poses with the final pose of the frame so a camera inside the heli does not lag.
- **Downwash dust**: `G.fx.burst('smoke')` around the heli, only with a ground function (`ext.dust` or the city). TKW sets neither, so there is no dust in TKW.
- **TKW usage** (tkwbase l.177–183 and l.465–477):
  - Parked at `tkwMap.HELI.p` (38, 0, 28), yaw π/2, door open, rotor 0.
  - After Seon-ok and her escorts board: the door closes at 2.6 s and the rotor spins up from 3 s. Lift-off climbs to 32 m and flies away; gone after 24 s.
  - Co-op: the host's snapshot carries rotor and pitch (l.684), and guests rebuild `HE` (l.779).

---

## 8. Three.js r187 port: what to rebuild, what stays, risks

### 8.1 Rebuild
1. **Gun asset path**: `gun_<id>.glb` (embedded) per weapon, with detail and LOD.
   - A loader fills `G.gunModels[id].mesh` and **keeps** `cls/name/pt/fp/tp/scope`.
   - Read `pt` from named empties (§8.4) and assert they match the current `pt` values. `fp.ads` was measured against `pt.eye`/`mount`.
   - Fallback: convert the existing `build(K, lo, lod)` loft output to `BufferGeometry` (positions, normals, one group per material id). Every SKW gun stays drawable before its glb exists. This is cheap: copy `loft` into a geometry builder.
2. **Gun renderer**: replaces mod_people groups 1, 2, 3 and 4+. For every person, prop and first-person instance per frame, `matrix = bone-17 world` (palette row 17, or `Q.M` for props).
   - Use one `InstancedMesh` per gun × LOD for NPCs and props.
   - The first-person gun is a separate non-instanced mesh.
   - LOD rule: people within 6 m and level ≥ 1; props within 4 m; first person always detailed.
   - Moving parts become child nodes rotated or translated in JS (no `gx()`): M134 barrels, K14 bolt and bipod, K7 stock, scope offset, RPG rocket visibility, K2C dot visibility.
   - Floor-gun lying offset: use the glb bounding box (with the K7 folded) instead of `GX`.
   - Floor glint: emissive sprite at `pt.gl`.
3. **Materials**: PBR (`MeshStandardNodeMaterial`/`MeshPhysicalNodeMaterial`) replacing ids 10–43.
   - Metal 1, roughness about .35–.5: steel, parkerized, gunmetal, rail, brass, scope.
   - Dielectric, roughness .55–.7: polymer, furniture.
   - Rubber about .9. Wood with a grain normal map.
   - **Amber or translucent** via physical transmission and attenuation: AUG magazine, molotov bottle, syringe barrel and liquid.
   - Coated lens: clearcoat with a tint. **Emissive** red dot.
   - All current albedos are 0.02–0.1 and were tuned for the old renderer and exposure. Re-tune under the new tonemapping, especially at night in TKW.
4. **Viewmodel pass**: the same camera, the same projection and FOV formulae (§4), `castShadow = false`.
   - Draw it so it never clips: either a second scene render after clearing depth, or a TSL vertex override that remaps clip z (the equivalent of `.9·w + .1·z`; check the reversed-depth setting of WebGPURenderer).
   - Exclude it from SSR, SSAO and GTAO (mask in MRT), and handle TAA jitter and motion vectors so it does not smear.
   - Keep the ×1.6 ambient boost or an equivalent fill light.
   - First-person cutouts (K2C dot, M16 aperture) are SKW-only. They can become real geometry: an open tube and a holed drum.
5. **Effects bridge**: `G.fx.*` and `G.addLight` keep their signatures (fx slice). Muzzle flash could gain a mesh "star" card at `pt.mz` for quality.
6. **`G.project`**: re-implement on the Three camera with the same `[x, y, w]` CSS-px contract (markers, tkwnet tags).
7. **Heli** (TKW): Mi-8 glb with nodes `heli_body`, `heli_door` (slides −Z 1.45 m), `heli_hub` (Y), `heli_blade` (×5 instances or 5 nodes), `heli_tailrotor` (X, at TR), plus light emitters.
   - Port `poseHeli`/`poseExt`/`poseRU` math unchanged (pure JS) and set node matrices from it.
   - Rotor blur disc: TSL transparent material.
   - Blade droop and coning: TSL `positionNode` or a bone.
   - Beacon blink: emissive.
   - Model a **real door opening and cabin interior** instead of the discard hacks; Story 5 cameras sit inside.
   - The heli now casts real shadows. Optionally add a contact-AO decal (the old ground AO lived in the city's ground shader, so TKW never had it).
8. **City** (SKW Story 4): keep `build()`'s **placement and collision logic and its `rnd()` call order**, but output instance matrices per kit piece to `InstancedMesh`.
   - Geometry can come from glb kit pieces (§8.4), or, as a first step, from the existing `surf` output turned into `BufferGeometry` per batch.
   - Port the procedural materials to TSL `Fn`s: asphalt, lane markings, pavers, craters (or switch to textures and decals); facade paint by instance attribute; soot and pocks; interior depth darkening; far-tower windows.
   - Sign atlas: `CanvasTexture` (needs a Korean font, same as today).
   - Smoke plumes: TSL sprite/instanced billboards (stateless formula). Rotor discs: as above.
   - In TKW, skip the city build entirely: load only the heli.

### 8.2 Stays as is (no or trivial edits)
- mod_arms logic and DOM UI in full (§6.1), plus the SVG scope overlays and touch wiring.
- mod_guns `pt`/`fp`/`tp`/`cls` data and the `?gunview=` turntable (useful for glb vs procedural comparisons).
- `G.people.props`/`fp` contracts, provided the people slice keeps them.
- `RU.collide`/`ray`/`ground`/`K`/`S`/`ext`/`heliPos`/`heliM` and the pose math.
- mod_tkwbase syringe model data, the dart physics and its cylinder hit test, the adapter and the online messages.

### 8.3 Risks
1. **ADS alignment** (±1 px): glb sights must sit exactly on `pt.eye` (K2: y .143, rear z 0, front z .5) and `pt.mount`, with the origin at the right-fist centre. Otherwise re-measure `fp.ads` with `fpAt`.
2. **Hands**: the procedural hand closes around a grip 7 cm below the fist centre, with the support hand at `pt.h2`. A glb grip or handguard shaped differently gives floating or intersecting fingers. This depends on the people slice keeping the procedural hands or switching to a skinned glb rig.
3. **Registry semantics**: `mkey`/`mdl` and mod_people `build` key off `G.gunModels` entries with `build()`. Removing `build` or ids silently swaps models to fallbacks or hides props. The syringe arrives late (mod_tkwbase), so the renderer must pick up registry changes.
4. **Ruins RNG order** couples visuals to colliders, Story 4 search spots and tests.
5. **Muzzle and hit depend on the CPU skeleton** (`P._mz`, `P._j`). If the people slice moves skinning fully to a GPU glb skeleton, it must still produce these on the CPU every frame (`prepare` order: people solve happens before arms reads `muzzle` in the next `step`).
6. The viewmodel interacts badly with TAA, SSR, AO and bloom (ghosting, AO halos on the gun); the fast rotor interacts with TAA too.
7. The 1.8× dart scale and the very dark albedos were tuned for the old look.
8. **Performance**: about 128 skinned people, each with a gun; use instancing. Thrown props can come and go every frame.
9. The 10 quality tiers currently map to `G.Q.level` 0–2 for gun LOD, ring density and plume counts. Decide the glb LOD and tier mapping.

### 8.4 Blender spec (applies to every gun/prop above)
- Units: metres. **Origin = centre of the right fist on the grip.**
  - Blender axes: **muzzle toward −Y (faces you in Front view), Z up**. The default glTF export (+Y up) then gives engine +Z forward, +Y up, +X = the gun's left.
  - Utilities: origin = the grip point; `pt.c` = spin pivot. Rope: 1 m along −Y in Blender.
  - The radio is held in the **left** hand.
- **Empties** named like `pt_mz` (−Y axis = shot direction), `pt_h2`, `pt_eye_rear`, `pt_eye_front`, `pt_mount`, `pt_gl`, `pt_c`, `pt_opt`, `pt_bip`, `pt_spin`, `pt_grip2`, `pt_rkt`.
- **Pivot nodes** for moving parts, with the origin at the pivot listed in §2.4: `bolt`, `bipod`, `barrels`, `stock`, `rocket`, `dot_sight`, `scope_t`. Optional new parts need new code hooks: `mag`, `trigger`, `slide`, `charging_handle`, `hammer`.
- LODs as `*_lod1`. Material slots named after the ids in §2.3.
- **TKW minimum set**: K2 (+ the T-scope attachment), K5, AKM, syringe (glass barrel), radio, a fists placeholder (or none, if the renderer allows an empty model), and the Mi-8 with door, hub, blade and tail-rotor nodes, interior and lights.
- **SKW set**: the other 9 guns + PG-7 rocket, 5 utilities + rope, knife, Baekdusan pistol, and the city kit:

  | kit piece | instances |
  |---|---|
  | bay intact / damaged / blown | 339 / 100 / 52 |
  | shop bay | 71 |
  | roof / broken roof | 47 / 24 |
  | hanging slab | 32 |
  | shutter | 54 |
  | sign board | 50 |
  | rubble heap | 25 |
  | end wall | |
  | concrete chunks (3 variants) | 236 |
  | sandbag | 198 |
  | jersey barrier | 4 |
  | burnt car | 6 |
  | burnt bus | 1 |
  | utility pole + wire | 8 |
  | overpass deck 31/32 + pier | |
  | tower, intact / broken | 34 / 26 |
  | ice-cream shop set: blade sign, awning, freezer | 1 |
