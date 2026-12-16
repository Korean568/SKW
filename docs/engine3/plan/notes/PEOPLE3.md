# PEOPLE3 — realistic Blender characters (owner request 2026-12-16 ~11:40 UTC: "사람도 리얼하게 만들어야 한다")

Supersedes DESIGN §3.5 "Why not full Blender characters this week": the deadline moved to Sat 12-19, and the owner wants
realistic people. This pulls in the planned upgrade path: Blender skinned characters authored in OUR bind pose and driven by
the unchanged CPU skeleton (PAL). Gameplay, poses, IK, capsules, hit detection, online lock-step: UNCHANGED (CPU half of
mod_people.js byte-for-byte). Quality bar: notes/QUALITY.md (Modern-Warfare-like realism) applied to humans.

Two packages: **A5** (Blender character assets) and **P10c** (render hookup in mod_people render half + mod_pmat3).
They work in parallel against THIS contract. Change the contract only by appending a dated line here (both must agree).

## 1. Skeleton (exact, from mod_people.js L7-8 `J`, metres, +Z forward, +X = character's LEFT, feet at y = 0)
Armature object `rig` (glTF skin), 18 bones, in this ORDER and with these NAMES, heads at J[i] (±0.5 mm, check.js):
`b00_pelvis (0,.93,0) b01_waist (0,1.05,0) b02_chest (0,1.24,0) b03_neck (0,1.49,0) b04_head (0,1.57,.005)
 b05_l_shoulder (.172,1.42,0) b06_l_elbow (.172,1.13,0) b07_l_wrist (.172,.87,0)
 b08_r_shoulder (-.172,1.42,0) b09_r_elbow (-.172,1.13,0) b10_r_wrist (-.172,.87,0)
 b11_l_hip (.09,.93,0) b12_l_knee (.09,.5,0) b13_l_ankle (.09,.09,0) b14_r_hip (-.09,.93,0) b15_r_knee (-.09,.5,0) b16_r_ankle (-.09,.09,0)
 b17_weapon (0,0,0)` (no vertex weights on b17).
Bind pose = arms hanging straight down (NOT T/A-pose), facing +Z. Bone rest orientation is irrelevant to the engine
(PAL = world · B[i] · T(−J[i]) is used directly as boneMatrix with identity bindMatrix), but the inverse bind matrices
must be pure translations T(−J[i]) — i.e. export with the mesh in bind pose at the origin and bones with identity rest
rotation in the engine frame (check.js / verify_people3 assert this). Up to 4 influences per vertex, normalised.
Fist centre = .075 below the wrist joint along the hand; hand mesh must close around a grip at that point (weapon bone).
Head centre YC = 1.635. Engine frame → Blender: engine +Z = Blender −Y, engine +Y = Blender +Z, engine +X = Blender +X.

## 2. Files and node names (source/assets/glb/common/, games: both)
- `char_<kind>.glb` for the 8 kinds `rok mask nk civ nko nkf vil suit` (mod_people KIND): skinned body + outfit + hands +
  boots, NO head, NO headgear, NO helmet/plate (rigid gear = A3/P11). Nodes: `body` (LOD0 SkinnedMesh), `body_lod1`
  (≈ 35 % tris), optional part nodes the part mask toggles: `holster` (pm bit 8), `skirt` (nkf, pm bit 2 — may be in body),
  `kneepads` (pm bit 1), `epaulets`. civ and vil: male AND female bodies in the same file: `body`/`body_lod1` (male) and
  `body_f`/`body_f_lod1` (female). nkf: female only (`body`). Outfit fits under gear_plate (chest ≤ the loft chest + 1 cm).
- `char_heads.glb`: skinned to the same `rig` (b03_neck / b04_head / b02_chest weights only): male heads `head_m0 … head_m3`,
  female `head_f0 … head_f2` (different ethnic-Korean adult faces, ages 20–55), each with `_lod1`; hair as separate nodes
  `hair_m0 … hair_m3`, `hair_f0 … hair_f2`, `hair_bun` (pm bit 4), `hair_short_cap` (worn under caps/helmets); eyes are part
  of the head (iris/cornea geometry), lashes/brows as alpha cards (alphaTest, no blending).
- Morph targets (shape keys) on every head, EXACT names (weight 1 = full): `jawOpen blink smile mouthWide browUp browKnit
  squint faceWide gazeL gazeR gazeU gazeD`. On bodies (optional): `bulk`. P10c maps mod_people params to them:
  X[1].x eyeClose→blink · X[1].y/z gaze→gazeL/R/U/D · X[1].w jawOpen→jawOpen · X[2].z faceWidth (.96+K2·.09)→faceWide
  ((v−.96)/.09) · X[2].y bulk→bulk · Y[2].z mouthWide · Y[3] browUp browKnit smile squint · vmo() lip-sync → jawOpen.
- Materials: skin (base, ORM, normal with pores at 1k–2k on heads; SSS-friendly: P10c uses MeshSSSNodeMaterial), eyes,
  hair (alphaTest cards or strand-mesh shells), cloth (weave, seams, stitching, folds baked into normal, wear/dirt per
  QUALITY.md), boots (leather/rubber, mud), gloves. Skin tone variation is done by P10c (tint from X[0].z), so bake the
  head base colour at a mid Korean skin tone with natural redness/variation; no tattoos/logos/real insignia.
- Tri budgets (after meshopt): body LOD0 10–18 k, LOD1 4–6 k; head LOD0 8–14 k incl. eyes, LOD1 3 k; hair 2–6 k.
- Size cap A5 = 2.0 MB total (tools/sizegate.js 'A5'): share textures between kinds (one cloth detail set + per-kind
  1k base colour), heads 1k (2k only head_m0/head_f0 if the cap allows).

## 3. Deformation acceptance (A5)
Weights must hold up in the extreme procedural poses: aim (both arms forward), kneel, sitchair, handsup, salute, cower,
prone/sleep, crouch-walk, death. A5 renders a pose sheet with the real engine (P10c's hookup or a local viewer using PAL
from mod_people) — no candy-wrapper elbows, no collapsing shoulders/hips, no hand/gun interpenetration at the grip.

## 4. Render hookup (P10c)
- Tier gate: glb characters at tier ≥ 3 when `G.assets` has them; the loft path stays for t ≤ 2, `?char3=0` (A/B and
  fallback), missing glbs, and as the head0 far LOD if cheaper. Bodies beyond 40 m on t ≤ 4 use `body_lod1`/head `_lod1`.
- One SkinnedMesh per visible part per person (body, head, hair) sharing geometry; `skeleton.update` copies PAL slot rows
  0..17 (no math), bindMatrix = I, matrixWorld = I, frustumCulled false + manual sphere cull; no per-frame allocation;
  `prepare()` stays sync and works with no renderer (verify_tkw_online headless).
- Head choice from the person's seed (`hs()` / X[0].y), never Math.random. Female per mod_people `fem()`.
- First-person arms: sleeves/gloves of the player's kind from `char_<kind>.glb` (arms only, via a vertex mask or a
  dedicated `arms_fp` node if A5 provides one — A5: please add `arms_fp` (both arms from the shoulder down)).
- Draw gate stays: drawCalls ≤ 600 at t7 in G-VIS tkw:base and skw:s5grounds (shadows included).
- Gear (P11 mod_gear3) keeps attaching helmets/plates/caps to bones; hair switches to `hair_short_cap` under headgear.
