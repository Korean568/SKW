# QUALITY BAR — owner request 2026-12-16 11:20 UTC (binding for A1 A2 A3 A4 AQ AF and every later asset change)

Owner: "블렌더에서 좀 더 현실적이고 사실적으로 (그래픽이 거의 모던워페어 시리즈 수준으로). 모든 건 토요일까지."
=> Target = the look of a modern military FPS (Call of Duty: Modern Warfare 2019+ style realism) as far as a browser build
with Blender-4.0 headless scripts and ~12 MB of assets per game allows. New deadline: EVERYTHING (TKW 2.00 and SKW 2.00)
released by Sat 2026-12-19. Asset work therefore has Wed–Thu; AQ/AF polish Thu–Fri. Cut C5/C6 are CANCELLED — do every
owned asset properly; do not ship boxy placeholders.

## 1. Modelling (silhouette first)
- Real-world dimensions and proportions from reference knowledge (write the key real measurements as end-of-line comments).
  Anchors / node names / empties from the code constants stay exactly as they are (check.js ±1 mm).
- Primary forms correct, then SECONDARY detail everywhere the camera can get close: bolts, screw heads, rivet rows, panel
  seams, hinges, latches, handles, grab bars, vents/louvres, antennas, cables and hoses with sag, welds, access hatches,
  steps, tie-downs, lights with lens + housing, sights, slings swivels, mag release, selector, ejection port, etc.
- Curved silhouettes must not look faceted at play distance (enough segments where it shows in the outline; fewer inside).
- Every hard edge bevelled (skw3 bevel + weighted normals). No razor-sharp CG edges, no floating or intersecting junk.
- Tri budgets (glTF after meshopt): first-person guns 25–45 k, helis/bomber 50–90 k incl. interior, enemy heli 30–50 k,
  buildings 8–25 k, props 1–6 k per node, gear 4–12 k. Spend tris on silhouette, put micro detail in the normal map.

## 2. Surface detail through the bake (skw3.bake: base / ORM / normal)
- Height channel of the material recipes carries tertiary detail baked into the tangent normal map: panel lines, rivet
  domes, small screws, knurling, polymer stippling, anti-slip floor patterns, canvas/nylon weave, wood grain, cast-metal
  pitting, weld beads, concrete pores, corrugation.
- Bake resolution: first-person guns 2k; helis / bomber main body 2k if the package cap allows (else 1k + tileable detail);
  buildings 1k + the common tileables; props/gear 512²–1k. Keep texel density consistent inside one asset.

## 3. Materials — layered, never flat (the biggest realism win)
Every baked material = base finish + at least four of these layers, driven by the skw3 masks (R edge, G cavity, B AO):
- large-scale hue/value variation of the paint (faded panels, slightly different repaint patches, sun bleach on top faces);
- edge wear: paint chipped to primer and then bare metal on exposed edges (edge mask × breakup noise), polished metal on
  handled spots (gun grips, charging handle, door handles, steps);
- cavity grime / dirt / oil in crevices (cavity + AO), dust and sand on upward faces (normal.z), mud splashes low on
  vehicles and buildings;
- streaks: rain / oil / exhaust stains running DOWN from rivets, vents, windows and roof edges;
- scratches (fine directional noise, mostly in roughness), fingerprints / hand polish on guns;
- ROUGHNESS VARIATION everywhere (worn = smoother, dusty = rougher, oily = glossy). A constant roughness looks CG — forbidden;
- decals / stencils baked into base colour: serial numbers, unit numbers, warning stripes, "위험" / "출입금지" / "NO STEP"
  style stencils, data plates, rescue arrows on helis, ammo-crate markings. Invented markings only (no real unit or brand
  logos, no real-world insignia copies).
- Metals PBR-correct (metal = 1 only on bare metal; painted metal = 0). Glass and lenses tinted, with dirt on the glass.

## 4. Self-review loop per asset (before READY)
1. Bake, `node source/assets/check.js <game>/` PASS (0 warn), then turntables: `h node source/verify_gfx3.js` model viewer
   (`?model=<game>/<name>`, G-VIS lighting) or skw3 `--turntable`, t7, webgpu, 4 angles + 1 close-up → $S/shots/assets/.
2. LOOK at the PNGs (Read tool) and list the 5 things that most give it away as CG compared with real photographs of
   that object (proportions, missing secondary detail, flat roughness, too clean, wrong colour, faceting, scale).
3. Fix them and repeat at least once more. Write the final 5-point self-critique into your notes file.

## 5. Budgets (tools/sizegate.js, raised 2026-12-16 by the lead, e3/int 70dc51c)
A1 4.0 MB · A2 4.0 MB · A3 3.0 MB · P04 3.0 MB · A4 3.0 MB · per game 12 MB raw (HTML ≤ 22 MB, gzip ≤ 15.5 MB — installed
updater caps; these never move). Trade bytes smartly: 2k only on heroes, ORM soften, shared tileables, trims.

## 6. Renderer side (later packages LOOK / V1 / V2, not the asset agents)
Lighting does half of the "Modern Warfare" look: physically based sun/sky exposure, soft CSM shadows with contact
hardening, GTAO, SSR on wet/metal, volumetric fog and light shafts, filmic tonemap + per-scene grade, TAA, bloom, lens
dirt, subtle chromatic aberration, film grain, motion blur on t ≥ 7. Asset agents only make sure their materials are PBR-
correct so that lighting can work.

## 7. Guns: working controls (owner 2026-12-16 ~12:10 UTC: "노리쇠 전진기랑 노리쇠 멈치도 구현해야지")
Every gun models the controls the REAL gun has, as separate glTF nodes with their pivot at the real hinge/axis, so the
viewmodel can animate them (P11 / P11b): `bolt` (carrier, slides −Z), `charging_handle`, `bolt_catch` (노리쇠 멈치:
rotates about its pin; pressed = releases the bolt), `fwd_assist` (노리쇠 전진기: plunger, slides along its axis), `mag`,
`mag_release`, `selector` (rotates; stops at the real positions), `trigger`, `dust_cover` (hinged, opens on the first
shot), `slide` / `slide_stop` / `hammer` (pistols), `safety`. Only on guns that really have them — e.g. M16: bolt_catch +
fwd_assist + dust_cover; K2 / K2C1: bolt_catch, no forward assist (check the real gun and say what you found in the
notes); AKM: no bolt hold-open; K5: slide_stop. Never move gameplay anchors (pt_*). Behaviour (render only, driven by the
existing ammo / reload state, no timing or gameplay change): the bolt locks back on the last shot (bolt + bolt_catch held),
an empty reload ends with the hand slapping bolt_catch (bolt slams home), a tactical reload skips it, the dust cover pops
open on the first shot, M16 gets a forward-assist tap after an empty reload when the animation length allows.

## 8. Shell-casing ejection (owner 2026-12-16 ~12:15 UTC: "탄피 배출도 구현해")
Not in the game yet. Assets: every gun that ejects gets an empty `pt_ej` at the centre of its ejection port with its +Z
axis = the real ejection direction (right, slightly up and back for AR-pattern rifles; up-right for the AKM; up-back for
the K5 pistol; K14 bolt action ejects on the bolt cycle; RPG-7 / syringe / radio: none). Empties are ADDITIONS (keep every
existing empty). P04b makes `common/casings.glb` with nodes `case_556` (K2 / K2C1 / M16 / K1 / AUG, brass), `case_762x39`
(AKM, lacquered steel, green-grey), `case_9mm` (K5 / K7, brass), `case_762x51` (K14, M134, brass) and `link_m134`
(steel belt link): real dimensions (5.56: 44.7 mm long, 9.6 mm rim), headstamp + primer detail in the normal map, fired
look (powder soot at the mouth, extractor scratch), ≤ 400 tris each, one shared 256² texture set.
Code (package P11b, after P11): CPU-simulated casings from `pt_ej` (first person from the viewmodel, third person from
every NPC/online gun at bone 17): ejection velocity/spin per gun, gravity, bounce + roll on the ground and on surfaces
with known height, settle and fade after ~8 s (pool, InstancedMesh, cap 96 live), no Math.random (seeded hash), no
per-frame allocation, render only (prepare() stays sync without a renderer). Tinkle sounds on landing (brass vs steel)
through the audio engine (mod_audio is FROZEN for Ship War — synthesise in the new module on G.sfx's context if exposed).
M134: casings + links pour out under the door gun.
