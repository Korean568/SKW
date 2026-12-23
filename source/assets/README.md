# ENGINE 3 assets (Blender → glTF)

Source of truth for every baked asset of the Three.js engine (DESIGN §3). Blender scripts are the **source**; the
optimised `.glb` / `.webp` files are **committed outputs** that `source/build.js` embeds (CI never runs Blender).

```
blender/lib/skw3.py          shared Blender 4.0 helpers (Kit builder, PBR presets, bake, empties, export, turntable)
blender/lib/tileables.py     the 12 seamless 512² tileables (numpy only)
blender/<game>/<name>.py     one script per asset (game = common | tkw | skw)
make.js                      runs Blender (through `h`) + gltf-transform, writes glb + sidecar json
check.js                     validates names, empties vs code constants, budgets, extensions, Y-up, byte totals
glb/<game>/<name>.glb        committed output          glb/<game>/<name>.json          sidecar (written by make.js)
glb/<game>/<name>.anchors.json   expectations for check.js (hand-written)
tex/<game>/<name>_{c,orm}.webp   tileables: BaseColor (sRGB) + ORM (R occlusion, G roughness, B metallic)
```

## Commands

```
source $S/bin/env.sh                       # puts h, hx on PATH; S = shared scratch
node source/assets/make.js common/k2       # one script (also: k2, common, all, tex)
node source/assets/make.js all --turntable # every script + tileables; review shots -> $S/shots/assets/<name>_{0..3}.png
node source/assets/make.js common/k5 --fast --keep   # quick geometry check (256² maps, 1-4 spp), keep the raw Blender glb;
                                           # --fast writes ONLY to $S/tmp/make3/fast/{glb,tex,shots}/ (never the committed glb/tex or $S/shots/assets)
node source/assets/check.js                # all assets; exit 1 on any FAIL
node source/assets/check.js common/k2      # just one
```

- Blender: `PYTHONPATH=$S/pydeps312 h blender -b --factory-startup --python-use-system-env --python <script> -- <tmpdir> [--turntable <dir>] [--fast]`
  (make.js does this; `SKW3_NOLOCK=1` skips `h`, `SKW3_PYDEPS` overrides the numpy path).
- gltf-transform is resolved from `$GLTF_TRANSFORM`, `tools/node_modules/.bin`, `$S/node_modules/.bin`, then `PATH`
  (`@gltf-transform/{core,extensions,functions}` and `meshoptimizer` from `NODE_PATH` or next to that CLI). Two stages:
  1. `optimize --compress false --texture-compress webp --texture-size <maps> --simplify false --join false --flatten false
     --instance false --palette false --prune false` (dedup, weld, WebP, resize). **`--prune false` is required**:
     optimize's prune runs with `keepLeaves: false` and deletes the `pt_*` empties.
  2. in make.js: `meshopt({level: 'high'})` (the same reorder + 14-bit position quantisation that `--compress meshopt` runs),
     then every triangle whose corners share a quantised position is dropped (zero area, draws nothing: sub-step bevel
     edges and clamp-overlap zero-width faces; e.g. half of the K5 slide) and the primitive compacted; then the meshopt
     encode. With nothing to drop the output is byte-identical to the one-shot `optimize --compress meshopt`.
- Blender exports PNG textures; the only lossy encode is the WebP step (gltf-transform for glb textures, sharp for tileables:
  quality 82 BaseColor / 72 ORM).
- `# maps: 2k` (≥ `ORM_HALF` = 2048): make.js then halves the baked ORM (`<name>_orm`, lanczos3, WebP q80) to 1024² — roughness / AO
  / metal are smooth signals and phones · t ≤ 4 already decode every map at ≤ 1024 (core3 `texLim`); base and normal stay 2k. Only
  the image bytes change (meshopt data byte-identical). `node source/assets/make.js <common/k2 | all> --orm-half` applies it to
  committed glbs without Blender (idempotent; rewrites the sidecar sha256 / bytes); check.js expects `_orm` = maps/2 there.
- Tileables are embedded only in the games whose code loads them: optional sidecar `tex/common/<name>.json`
  `{"games": ["skw"]}` (same rule as glb sidecars; `[]` = embedded nowhere). E4 (2026-12-22): only cabin (`fabric grass dirt`)
  and tkwair (`grass dirt rock`) read `_orm` tileables; `bark_c` is TKW-only, `marble_c fabric_c` SKW-only. **A module that
  starts loading one of them must add its game to that sidecar** (otherwise `G.assets.has` is false → procedural fallback).
- Tileables: `make.js tex` runs `blender/lib/tileables.py` (numpy; Blender is only the Python 3.12 + numpy host) and encodes
  `tex/common/<name>_{c,orm}.webp`; `--turntable` writes the 2×2-tiled contact sheet `$S/shots/assets/tex_common.png`.

## Script header (read by make.js, check.js and skw3)

```
# games: tkw skw        builds that embed a common/ asset (copied to the sidecar "games"; build.js reads it)
# budget: <tris> <MiB>  check.js limits: LOD0 triangles, bytes after optimisation
# maps: 512|1k|2k       bake size = --texture-size
```

## Coordinates and names

- Author in the **engine frame**: metres, +X = left (port), +Y up, +Z forward. `skw3.g2b` maps to Blender (x, −z, y);
  the exporter (`export_yup`) writes the engine frame back. Origin = gameplay pivot (guns: right-fist grip centre).
- Root node = the asset name (`k2`). Static mesh = node `body`. With a LOD (`K.run(g, lod=dict(target=N))`) the root holds
  `<name>_lod0` (body + every moving-part node), `<name>_lod1` (one static mesh in the rest pose, same material, no moving
  parts) and the `pt_*` empties; show one of the two groups (arms.md §8.1: NPCs beyond 6 m and props beyond 4 m use lod1).
- A **moving part** `<node>` is an EMPTY at its pivot with an identity mesh child `<node>_mesh` (rotate/translate the
  EMPTY; meshopt quantisation may rewrite mesh-node TRS, never the empty's). Sockets / gameplay anchors are EMPTY nodes
  `pt_<name>` (identity rotation: engine +Z = the shot direction) — always direct children of the root.
- Guns: `pt_mz pt_h2 pt_eye_rear pt_eye_front pt_mount pt_gl pt_butt` = `G.gunModels[id].pt`
  (`eye: [sightY, zRear, zFront]` → `pt_eye_rear = (0, sightY, zRear)`, `pt_eye_front = (0, sightY, zFront)`;
  `butt` is a z value: only `pt_butt.z` is checked; `r` is a radius, no empty). Keys missing from `pt` have no empty
  (K5 has no `pt_mount`).
- Materials are **single-sided** (`doubleSided: false`): skw3 sets `use_backface_culling = True` on every kit and baked
  material because kit solids are closed with outward normals. Opt out per material (cards, foliage) with
  `g.mat('<name>').use_backface_culling = False` (muzzle_cards does).

## P04 assets

| glb | games | maps | nodes (EMPTY → `<node>_mesh`) | empties |
|---|---|---|---|---|
| `common/k2` | tkw skw | 2k | `bolt` (slides −Z ~.09, incl. carrier), `mag` (drops −Y), `stock` (folds right about +Y, to ~−180°), `trigger`, `selector` (about +X) | `pt_mz pt_h2 pt_eye_rear pt_eye_front pt_mount pt_gl pt_butt` |
| `common/k5` | tkw skw | 2k | `slide` (−Z up to .045), `mag` (−Y), `hammer`, `trigger` (about +X) | `pt_mz pt_h2 pt_eye_rear pt_eye_front pt_gl pt_butt` |
| `common/akm` | tkw skw | 1k | `bolt` (−Z ~.11), `mag` (rock about +X at the front lug, then drop), `trigger`, `selector` | as k2 |
| `common/syr` | tkw | 1k | `plunger` (+Z up to ~.09 to inject), `liquid` (scale Z; pivot = its front end); glass barrel = KHR transmission | gun set + `pt_c` |
| `common/radio` | tkw skw | 1k | `knob` (about +Y), `ptt` (press +Z ~1.5 mm); origin = LEFT-fist centre | `pt_antenna_tip pt_speaker` |
| `common/muzzle_cards` | tkw skw | 512 | `star0 star1 star2`: one flash each (front star card + 2 crossed side cards); origin = muzzle, +Z forward; material `muzzle_flash` = RGBA atlas (alpha = coverage), emissive, double-sided, BLEND | — |

LOD1 (`<name>_lod1`): k2 ≈ 1.75k, akm ≈ 1.8k, k5 ≈ 0.9k, radio ≈ 0.5k triangles (the sidecar has `tris_lod1`); syr and
muzzle_cards have none. Exact triangle counts and bytes are in each sidecar `<name>.json`: `{name, games, sha256, bytes,
tris, tris_lod1, zero_tris_dropped, maps, res (actual bake size from skw3), fast (only on --fast builds), budget, empties,
pivots, nodes, bbox, src, tools}`.

Tileables `tex/common/{concrete,asphalt,dirt,grass,rock,bark,canvas,wood,plaster,marble,fabric,metal}_{c,orm}.webp`
(512², seamless; detail normals come from the pool's `tex.gen`). Load with `G.assets.tex('common/concrete_c')`.

## skw3.py API (Blender side)

```python
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
g = K.Kit('k2', detail=.8)   # empty scene; res from '# maps:' (or --res); detail < 1: fewer segments + 1-seg bevels < 0.7 mm
```

- Profiles: `fillet(pts, r, n)`, `bez`, `arc`, `rrect(hw, y0, y1, rt, rb, n)`, `resample(sec, n)`, `superellipse(hx, hz, p, n)`.
- Primitives (engine frame; `mat` = preset name or `g.define(name, preset, **over)`; `node='body'` or a moving part;
  `bevel` = width in m, applied in `finish()` with harden normals + weighted normals):
  `prism(name, prof[(z,y)], hw, mat, x, xs, taper)`, `hprism(name, prof[(x,z)], y0, y1, mat)`,
  `lathe(name, prof[(z,r)], mat, segs, c=(x,y), rmod, closed)`, `ylathe(name, prof[(y,r)], mat, c=(x,z))`,
  `loft(name, [(z, sec[(x,y)])], mat)`, `vloft(name, [(y, sec[(x,z)])], mat)`, `box(name, c, hs, mat, rx, ry, rz)`,
  `cyl(name, a, b, r, mat, segs, r1)`, `tube(name, pts, r, mat, smooth_path)`, `ring(name, c, axis, R, r, mat)`,
  `screw(name, c, axis, r, mat, slot)`, `mesh(name, verts, faces, mat, uvs=)`.
- Edits: `cut(target, cutter)`, `cut_many(target, cutters)`, `union`, `intersect`, `mirror_x`, `deform(ob, fn)`, `setmat`, `drop`.
- Pivots / sockets: `pivot(node, p)`, `nest(child, parent)`, `anchor('mz', p)` (= EMPTY `pt_mz`), `empty(name, p)`.
- `g.finish()` → bevel + weighted normals applied, one mesh per node, triangulated. Blender's triangle count still holds
  zero-area triangles (bevel edges shorter than the 14-bit quantisation step of that mesh); make.js drops them after
  quantisation, so the sidecar `tris` (and the budget check) count only real triangles.
- `K.run(g, bake_kw=None|False, lod=None|dict(target=), turntable_kw=None)` = `unwrap` → `bake` → `empties` → (`lod1`) →
  `export` → `<out>/<name>.glb` + `<out>/<name>.stats.json` + a `SKW3_STATS {json}` line (+ `turntable` with `--turntable`).
  `bake_kw=False` skips UV + bake (hand-made materials, e.g. muzzle_cards).
- `bake(kit, res, ao_spp=16, edge_r, cav_d, ao_d, scale=1, normal=True, orm_soften=1)`: Cycles CPU, 2 threads; mask pass
  (R edge from the Bevel node, G cavity AO, B broad AO) at 16 spp + numpy blur (OpenImageDenoise is not in the Ubuntu
  Blender 4.0 build), then BaseColor / ORM / tangent normal at 4 spp; one glTF material `<name>_mat`. For big assets pass
  `edge_r/cav_d/ao_d` in that asset's metres and `scale≈.05`.
- Presets (`PRESETS`): the 10 documented ones `painted_steel parkerized polymer rubber wood canvas concrete corrugated glass ram`
  plus gun finishes `parker grip anodized steel slide blackened blued paint_blk mag plum olive red whitepl brass paint_wht
  paint_red checker scope`; not baked (plain glTF factors): `glass lens amber liquid emissive`.
- `turntable(kit, prefix, size=512, spp)`: 4 Cycles views (right 3/4, left 3/4, rear 3/4, front-top) in a neutral studio.
- `export(kit, path)`: GLB, `export_apply`, `export_yup`, tangents, extras, PNG images.
- `lod1(kit, target, min_island)`: optional `lod0`/`lod1` groups (same material); renderers show one of them.

## check.js

Per glb: name rule, sidecar sha256/tris/games, **FAIL on a `--fast` build** (sidecar `fast`, sidecar `res` < `maps`, or a
baked map `<name>_{base,orm,normal}` smaller than `maps`), header budget (tris, MiB), every image WebP and ≤ `maps`,
WARN on zero-area triangles (decoded with meshopt; 0 for anything built by the current make.js), no
`KHR_draco_mesh_compression` / `KHR_texture_basisu`, meshopt present, warn on a doubleSided OPAQUE material, root without rotation/scale (Y-up), guns: `pt_mz` at the +Z front of the bbox and length (Z) > height (Y)
(catches Z-up or flipped exports), single root named
after the file, required `nodes`, and every expected empty within **1 mm**. Expectations come from `<name>.anchors.json`:

```json
{ "code": { "src": "source/mod_guns.js:59", "find": "R.k2 = D(" },
  "nodes": ["k2", "body", "bolt", "bolt_mesh", "mag", "mag_mesh"],
  "empties": { "pt_mz": { "v": [0, 0.075, 0.66] }, "pt_butt": { "z": -0.3 } } }
```

With `code`, check.js re-reads the `pt: { … }` object after `find` (nearest to the given line) and derives the expected
empties from the code itself (and fails when the sidecar values went stale). Without it the sidecar values are used.
Per tex: WebP, square power of two (512² for `tex/common`), `_c` has its `_orm`. Prints per-directory MiB and the P04
total against its 3.0 MiB cap (same file set as `tools/sizegate.js`).
