'use strict';
{ // ═══ MESH3 (engine 3 · registers as 'mesh'): G.addMesh / G.draw → one InstancedMesh pool per name (chunks of 128 · DynamicDrawUsage · update range count×16 · frustumCulled = false) · per-vertex mat → PBR · G.useModel (glTF node under a procedural name) · G.cull + pool job cull.inst · ?model= turntable viewer ═══
  const T3 = THREE3, { Fn, If, attribute, vec3, vec4, float, select, smoothstep, clamp, max, mx_noise_float, time, materialColor, materialEmissive } = T3.TSL;
  const CH = 128, MAXI = 1 << 16, H3 = Math.hypot; // instances per chunk (every chunk the same size → one shader for all pools) · per-name limit per frame (more → dropped, counted in G.meshes[name].drop)
  const pools = new Map(), root = new T3.Group(); root.name = 'mesh3'; root.matrixAutoUpdate = false; G.mesh3 = root; G.scene.add(root);
  const tint = attribute('itint', 'vec4'), heat = Fn(() => { // tint.a = heat: h·(5, 1.2, .2) + h³·(6, 6, 4), flickering with model-space noise (old mod_mesh rule)
    const h = tint.w, o = vec3(0).toVar();
    If(h.greaterThan(0), () => { const P = attribute('position', 'vec3'), k = h.mul(mx_noise_float(vec3(P.z.mul(.77).add(P.x.mul(.5)), P.y.mul(.77), time.mul(3.8))).mul(.5).add(1)); o.assign(k.mul(vec3(5, 1.2, .2)).add(k.mul(k).mul(k).mul(vec3(6, 6, 4)))); });
    return o;
  });
  const procMat = (() => { // one material for every procedural pool: mat −2 matte · −1 terrain · 0..1 gloss · ≥ 2 emissive (× (mat − 1), × 3 at night)
    const m = new T3.MeshStandardNodeMaterial(); m.name = 'mesh3.proc';
    const C = attribute('color', 'vec3'), K = attribute('mat', 'float'), em = K.greaterThanEqual(1.999), col = C.mul(tint.rgb);
    m.colorNode = select(em, vec3(0), col);
    m.roughnessNode = select(K.lessThan(-1.5), float(.92), select(K.lessThan(-.5), float(.95), select(em, float(1), float(.95).sub(clamp(K, 0, 1).mul(.8)))));
    m.metalnessNode = float(0);
    m.emissiveNode = select(em, col.mul(max(K.sub(1), 0)).mul(float(3).sub(smoothstep(.05, .4, G.U.sunDir.y).mul(2))), vec3(0)).add(heat());
    return m;
  })();
  const KEYS = 'name color map roughness metalness roughnessMap metalnessMap normalMap normalMapType normalScale aoMap aoMapIntensity emissive emissiveMap emissiveIntensity alphaMap alphaTest transparent opacity side envMapIntensity lightMap lightMapIntensity bumpMap bumpScale flatShading vertexColors depthWrite depthTest'.split(' ');
  const PHYS = 'clearcoat clearcoatMap clearcoatRoughness clearcoatRoughnessMap clearcoatNormalMap clearcoatNormalScale ior specularIntensity specularIntensityMap specularColor specularColorMap sheen sheenColor sheenColorMap sheenRoughness sheenRoughnessMap transmission transmissionMap thickness thicknessMap attenuationDistance attenuationColor'.split(' ');
  const cv = new WeakMap();
  const conv = s => { // glTF material → Standard / Physical node material with the instance tint and heat (cached per source material)
    if (Array.isArray(s)) return s.map(conv);
    let m = cv.get(s); if (m) return m;
    m = s.isMeshPhysicalMaterial ? new T3.MeshPhysicalNodeMaterial() : new T3.MeshStandardNodeMaterial();
    for (const k of s.isMeshPhysicalMaterial ? KEYS.concat(PHYS) : KEYS) { const v = s[k]; if (v === undefined || m[k] === undefined) continue; if (v && (v.isColor || v.isVector2) && m[k] && m[k].copy) m[k].copy(v); else m[k] = v; }
    m.colorNode = vec4(materialColor).mul(vec4(tint.rgb, 1)); m.emissiveNode = materialEmissive.add(heat());
    cv.set(s, m); return m;
  };

  const chunk = (P, part) => { // one InstancedMesh of CH instances: geometry shares the part's vertex attributes + its own 'itint' (rgb tint · a heat)
    const g = new T3.BufferGeometry(); for (const k in part.attrs) g.setAttribute(k, part.attrs[k]);
    if (part.index) g.setIndex(part.index); for (const q of part.groups) g.addGroup(q.start, q.count, q.materialIndex);
    const ta = new T3.InstancedBufferAttribute(new Float32Array(CH * 4), 4); ta.setUsage(T3.DynamicDrawUsage); g.setAttribute('itint', ta); g.boundingSphere = part.sphere;
    const m = new T3.InstancedMesh(g, part.mat, CH); m.instanceMatrix.setUsage(T3.DynamicDrawUsage);
    m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = part.cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = P.name + '#' + part.chunks.length; m.userData.mesh3 = P.name;
    const c = { mesh: m, geo: g, im: m.instanceMatrix.array, ia: m.instanceMatrix, ti: ta.array, ta };
    part.chunks.push(c); if (P.parts.includes(part)) P.group.add(m);
    return c;
  };
  const warmPart = part => { const c = part.chunks[0]; if (!c) return; const m = c.mesh, v = m.visible, n = m.count; m.visible = true; m.count = 1; G.warm(m); m.visible = v; m.count = n; }; // the zoo copy keeps count 1 · visible (shares the instance buffers)
  const pool = name => {
    let P = pools.get(name); if (P) return P;
    const grp = new T3.Group(); grp.name = name; grp.matrixAutoUpdate = false; root.add(grp);
    P = { name, group: grp, proc: [], model: null, parts: [], n: 0, f: -1, last: 0, drop: 0, lodK: 0 };
    P.info = { name, verts: null, count: 0, lod: 0, r: 0, get n() { return P.f === G.frame ? P.n : 0; }, get shown() { return P.last; }, get drop() { return P.drop; }, get model() { return P.model ? P.model.src : null; }, get chunks() { return P.parts.reduce((s, p) => s + p.chunks.length, 0); } };
    pools.set(name, P); return P;
  };
  const setParts = (P, parts) => { // swap the active parts (procedural ↔ model): chunks of the inactive set leave the scene graph (kept for a later swap back)
    for (const p of P.parts) for (const c of p.chunks) P.group.remove(c.mesh);
    P.parts = parts; for (const p of parts) for (const c of p.chunks) P.group.add(c.mesh);
  };
  const drop = parts => { for (const p of parts) for (const c of p.chunks) { c.mesh.removeFromParent(); c.geo.dispose(); c.mesh.dispose(); } }; // replaced data (G.addMesh again on a name): free the GPU buffers

  G.meshes = {};
  G.addMesh = (name, verts, meta = {}) => { // verts: Float32Array, 10 floats per vertex [pos3 nrm3 rgb3 mat1] (non-indexed triangles) · meta.lod = vertex count of the low-detail prefix · meta → G.modelData[name]
    if (!(verts instanceof Float32Array)) verts = Float32Array.from(verts || []);
    const P = pool(name), n = verts.length / 10 | 0, ib = new T3.InterleavedBuffer(verts, 10); let r = 0, emis = n > 0;
    for (let i = 0; i < n * 10; i += 10) { r = Math.max(r, H3(verts[i], verts[i + 1], verts[i + 2])); if (verts[i + 9] < 1.999) emis = false; }
    const attrs = { position: new T3.InterleavedBufferAttribute(ib, 3, 0), normal: new T3.InterleavedBufferAttribute(ib, 3, 3), color: new T3.InterleavedBufferAttribute(ib, 3, 6), mat: new T3.InterleavedBufferAttribute(ib, 1, 9) };
    const part = { attrs, index: null, groups: [], mat: procMat, cast: !emis, L: null, chunks: [], sphere: new T3.Sphere(new T3.Vector3(), r || 1) }; // pools of emissive-only shapes (glints, markers) cast no shadow
    drop(P.proc); P.proc = [part]; if (!P.model) P.parts = P.proc; chunk(P, part);
    const lod = meta.lod > 0 && meta.lod < n ? meta.lod | 0 : n;
    Object.assign(P.info, { verts, count: n, lod, r }); P.lodK = n;
    G.meshes[name] = P.info; G.modelData[name] = { verts, ...meta };
    return P.info;
  };
  const mul = (o, b, A, B) => { // o[b..b+15] = A · B (column-major 4×4)
    for (let c = 0; c < 16; c += 4) { const x = B[c], y = B[c + 1], z = B[c + 2], w = B[c + 3];
      o[b + c] = A[0] * x + A[4] * y + A[8] * z + A[12] * w; o[b + c + 1] = A[1] * x + A[5] * y + A[9] * z + A[13] * w;
      o[b + c + 2] = A[2] * x + A[6] * y + A[10] * z + A[14] * w; o[b + c + 3] = A[3] * x + A[7] * y + A[11] * z + A[15] * w; }
  };
  const grow = (P, part, k) => { while (part.chunks.length <= k) chunk(P, part); return part.chunks[k]; }; // a new chunk only when this name needs more instances than ever before
  G.draw = (name, M, t) => { // one instance of pool `name` this frame: M = world matrix (16, column-major, copied straight in) · t = [r, g, b, heat] (missing entries 0; no t = white, no heat) · → instance index (-1 = unknown name / over the limit)
    const P = pools.get(name); if (!P) return -1;
    if (P.f !== G.frame) { P.f = G.frame; P.n = 0; } // counts reset per frame (lazily: also right for harnesses that never render)
    const i = P.n; if (i >= MAXI) { P.drop++; return -1; } P.n = i + 1;
    const k = i / CH | 0, o = i - k * CH, b = o * 16, q = o * 4, r = t ? t[0] || 0 : 1, g = t ? t[1] || 0 : 1, bl = t ? t[2] || 0 : 1, h = t ? t[3] || 0 : 0;
    for (let j = 0; j < P.parts.length; j++) {
      const part = P.parts[j], c = part.chunks[k] || grow(P, part, k);
      if (part.L) mul(c.im, b, M, part.L); else c.im.set(M.length === 16 ? M : Array.prototype.slice.call(M, 0, 16), b);
      const ti = c.ti; ti[q] = r; ti[q + 1] = g; ti[q + 2] = bl; ti[q + 3] = h;
    }
    return i;
  };
  const flush = () => { // before render (compute hook, after every prepare): instance counts + update ranges · a paused frame keeps the last instances
    const fr = G.frame, hold = G.paused, cam = G.cam, pm = cam && cam.proj, vp = cam && cam.viewProj, th = G.targets && G.targets.h || 0;
    for (const P of pools.values()) {
      const fresh = P.f === fr, n = fresh ? P.n : hold ? P.last : 0, pr = P.parts === P.proc && P.info.lod < P.info.count; P.last = n;
      if (fresh && pr) { // low-detail prefix when even the nearest instance is small on screen (old rule: 1 px ≥ 0.3 units)
        let wm = 1e9; const c0 = P.parts[0];
        if (vp && pm && th) for (let i = 0; i < n; i++) { const a = c0.chunks[i / CH | 0].im, b = (i % CH) * 16; wm = Math.min(wm, vp[3] * a[b + 12] + vp[7] * a[b + 13] + vp[11] * a[b + 14] + vp[15]); }
        P.lodK = vp && pm && th && wm * 2 / (pm[5] * th) > .3 ? P.info.lod : P.info.count;
      }
      for (const part of P.parts) for (let k = 0; k < part.chunks.length; k++) {
        const c = part.chunks[k], m = c.mesh, cnt = Math.max(0, Math.min(CH, n - k * CH));
        m.count = cnt; m.visible = cnt > 0;
        if (cnt && fresh) { c.ia.clearUpdateRanges(); c.ia.addUpdateRange(0, cnt * 16); c.ia.needsUpdate = true; c.ta.clearUpdateRanges(); c.ta.addUpdateRange(0, cnt * 4); c.ta.needsUpdate = true; }
        if (pr) { const dc = P.lodK < P.info.count ? P.lodK : Infinity; if (c.geo.drawRange.count !== dc) c.geo.setDrawRange(0, dc); }
      }
    }
  };

  const tmpM = new T3.Matrix4();
  G.useModel = (name, obj, o = {}) => { // replace the procedural mesh `name` with a glTF node (Object3D: its meshes, placed relative to obj) — G.draw(name, …) then draws the model · null = back to the procedural mesh · o.cast = shadow casting (default: as the procedural mesh did, else true; transparent-only meshes do not cast unless the node says so) · init / segment start only (registers the new material variants with G.warm)
    const P = pool(name);
    if (!obj) { if (P.model) { setParts(P, P.proc); P.model = null; } return P.info; }
    if (P.model && P.model.src === obj) return P.info;
    const prev = P.model; obj.updateMatrixWorld(true); const inv = new T3.Matrix4().copy(obj.matrixWorld).invert(), parts = [];
    const cast = o.cast !== undefined ? !!o.cast : P.proc[0] ? P.proc[0].cast : true; // Object3D.castShadow defaults to false and GLTFLoader / G.assets.clone never set it → inherit from the procedural part
    obj.traverse(x => {
      if (!x.isMesh || x.isInstancedMesh || x.isSkinnedMesh || !x.geometry) return;
      const src = x.geometry, attrs = {}; for (const k in src.attributes) attrs[k] = src.attributes[k];
      if (!src.boundingSphere) src.computeBoundingSphere();
      const mat = conv(x.material), clear = [].concat(mat).every(m => m && m.transparent);
      parts.push({ attrs, index: src.index, groups: src.groups.slice(), mat, cast: x.castShadow || (cast && !clear), L: Float32Array.from(tmpM.multiplyMatrices(inv, x.matrixWorld).elements), chunks: [], sphere: src.boundingSphere });
    });
    for (const p of parts) chunk(P, p);
    P.model = { src: obj, parts }; setParts(P, parts); if (prev) drop(prev.parts);
    for (const p of parts) warmPart(p);
    if (!G.meshes[name]) { G.meshes[name] = P.info; G.modelData[name] = G.modelData[name] || { verts: null, model: 1 }; }
    return P.info;
  };

  const CULL = function (a) { // pool job cull.inst: {pos (x y z [r] per stride), n, r, vp (column-major view-projection), cam [x y z], near, far, lod [d1 < d2 …], max, sort} → {n, cnt (per LOD level), off, idx (visible indices grouped by level, nearest first), tag}
    const P = a.pos, st = a.stride || 4, n = Math.min(a.n === undefined || a.n === null ? 1e9 : a.n, Math.floor(P.length / st)), m = a.vp, c = a.cam || [0, 0, 0], lod = a.lod || [], R0 = a.r || 0, L = lod.length;
    const pl = []; let wl = 1;
    if (m) { for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const x = m[3] + s * m[i], y = m[7] + s * m[4 + i], z = m[11] + s * m[8 + i], w = m[15] + s * m[12 + i], l = Math.hypot(x, y, z) || 1; pl.push(x / l, y / l, z / l, w / l); } wl = Math.hypot(m[3], m[7], m[11]) || 1; } // side planes from rows w ± x, w ± y (the z row differs between reversed and standard depth)
    const near = a.near || 0, far = a.far || 1e12, mx = a.max || 1e12, lv = new Uint8Array(n), dd = new Float32Array(n), cnt = new Int32Array(L + 1); let v = 0;
    for (let i = 0; i < n; i++) {
      const o = i * st, x = P[o], y = P[o + 1], z = P[o + 2], r = st > 3 && P[o + 3] > 0 ? P[o + 3] : R0; let ok = 1;
      for (let k = 0; k < pl.length; k += 4) if (pl[k] * x + pl[k + 1] * y + pl[k + 2] * z + pl[k + 3] < -r) { ok = 0; break; }
      if (ok && m) { const w = (m[3] * x + m[7] * y + m[11] * z + m[15]) / wl; if (w < near - r || w > far + r) ok = 0; } // view depth: past the near plane, before the far plane
      const d = ok ? Math.hypot(x - c[0], y - c[1], z - c[2]) : 0;
      if (!ok || d > mx + r) { lv[i] = 255; continue; }
      let l = 0; while (l < L && d > lod[l]) l++;
      lv[i] = l; dd[i] = d; cnt[l]++; v++;
    }
    const idx = new Uint32Array(v), off = new Int32Array(L + 1); for (let l = 1; l <= L; l++) off[l] = off[l - 1] + cnt[l - 1];
    const w2 = off.slice(); for (let i = 0; i < n; i++) if (lv[i] !== 255) idx[w2[lv[i]]++] = i;
    if (a.sort !== 0) for (let l = 0; l <= L; l++) idx.subarray(off[l], off[l] + cnt[l]).sort((p, q) => dd[p] - dd[q] || p - q);
    return { result: { n: v, cnt, off, idx, tag: a.tag }, transfer: [idx.buffer, cnt.buffer, off.buffer] };
  };
  const cvp = new Float32Array(16);
  const cArgs = (pos, o) => { const c = G.cam || {}, vp = o.vp || c.viewProj; if (vp) cvp.set(vp); return { pos, stride: o.stride || 4, n: o.n, r: o.r || 0, lod: o.lod, max: o.max, sort: o.sort, near: o.near ?? c.near ?? .1, far: o.far ?? c.far ?? 30000, vp: vp ? cvp : null, cam: o.cam || c.pos || [0, 0, 0], tag: G.frame }; };
  G.cull = (key, pos, o = {}) => { // per-frame culling of a large instance set on the CPU pool → last result {n, cnt, off, idx, tag = G.frame it was computed for} (1-frame latency, undefined at first; sync under ?step) · key = one slot per caller · pos is copied (never transferred)
    const a = cArgs(pos, o);
    if (G.pool && G.pool.frame) return G.pool.frame('cull.inst', a, undefined, key);
    return CULL(a).result;
  };
  G.cull.sync = (pos, o = {}) => CULL(cArgs(pos, o)).result; // the same job on the main thread, this frame
  if (G.pool && G.pool.def) G.pool.def('cull.inst', CULL, () => { // verify_pool sample: 2000 seeded instances, a 60° camera at the origin looking down −z
    const N = 2000, pos = new Float32Array(N * 4); let s = 12345; const rn = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < N; i++) pos.set([(rn() - .5) * 800, rn() * 40, (rn() - .5) * 800, .5 + rn() * 4], i * 4);
    const f = 1 / Math.tan(Math.PI / 6), A = 16 / 9, vp = [f / A, 0, 0, 0, 0, f, 0, 0, 0, 0, -1, -1, 0, 0, -.2, 0];
    return [{ pos, stride: 4, vp, cam: [0, 0, 0], near: .1, far: 2000, lod: [60, 200], sort: 1, tag: 1 }, { pos, stride: 4, vp: null, cam: [0, 0, 0], lod: [], max: 150, sort: 0, tag: 2 }];
  });

  const viewer = name => { // ?model=<asset> turntable: the asset alone on a ground disc, orbit camera, 3 lighting presets (day · dusk · night) · &light=0|1|2 &yaw=deg &pitch=deg &spin=1 · live: drag = orbit, wheel = zoom, keys 1 2 3, Space = spin
    const L = G.L, grp = new T3.Group(); grp.name = 'meshview'; let ok = 0, cx = 0, cy = 0, cz = 0, r = 1, dist = 4, floorY = 0; const key = { pos: [0, 0, 0], rgb: [1, .86, .7], intensity: 0, radius: 10, life: 1, max: 1 }; // night key light: one G.lights entry kept alive
    const num = (k, d) => { const v = parseFloat(G.params.get(k)); return Number.isFinite(v) ? v : d; };
    const V = { light: G.clamp(num('light', 0) | 0, 0, 2), yaw: num('yaw', 35), pitch: G.clamp(num('pitch', 12), -10, 85), spin: G.params.get('spin') === '1', zoom: 1, drag: null };
    const ENV = [{ sunAz: 35, sunEl: 38, cloud: .2, haze: .2, indoor: 0, exposure: 1 }, { sunAz: 255, sunEl: 5, cloud: .35, haze: .55, indoor: 0, exposure: 1 }, { sunAz: 200, sunEl: -18, cloud: .15, haze: .3, indoor: 0, exposure: 1 }];
    const PN = [L('낮', 'Day'), L('노을', 'Dusk'), L('밤', 'Night')];
    G.css(`#mview{position:absolute;left:12px;bottom:12px;max-width:calc(100% - 24px);font:12px/1.6 ui-monospace,monospace;color:#cde;background:#012b;border:1px solid #3577;border-radius:8px;padding:4px 10px;pointer-events:none}body.mview #ui>:not(#mview){display:none!important}`);
    document.body.classList.add('mview');
    const lab = G.el('div', { id: 'mview' });
    const label = () => { lab.textContent = [L('모델 보기', 'Model view'), name, ok ? PN[V.light] : L('자산 없음', 'Asset missing'), ok && !G.params.has('step') ? L('끌기 회전 · 휠 확대 · 1 2 3 조명 · Space 회전', 'drag orbit · wheel zoom · 1 2 3 light · Space spin') : ''].filter(Boolean).join(' · '); };
    const keep = x => x === grp || x === G.zoo || x.isLight || /sky|cloud|star|moon|atmo|sun/i.test(x.name || '') || !!(x.userData && x.userData.env3);
    const cam = dt => { // orbit camera + preset env (update and prepare: also while the game is paused)
      if (!ok) return;
      if (V.spin && dt > 0) V.yaw += 20 * dt;
      const y = V.yaw * Math.PI / 180, p = V.pitch * Math.PI / 180, d = dist * V.zoom;
      G.cam.pos = [cx + Math.sin(y) * Math.cos(p) * d, cy + Math.sin(p) * d, cz + Math.cos(y) * Math.cos(p) * d]; G.cam.target = [cx, cy, cz]; G.cam.up = [0, 1, 0]; G.cam.fov = 35 * Math.PI / 180; G.cam.near = Math.max(.01, r / 50); G.cam.far = Math.max(200, r * 60);
      G.shadowFocus = [cx, floorY, cz]; G.shadowRange = Math.max(4, r * 2.5);
      const e = ENV[V.light], E = G.env; if (E.sunAz !== e.sunAz || E.sunEl !== e.sunEl || E.cloud !== e.cloud || E.haze !== e.haze || E.indoor !== e.indoor || E.exposure !== e.exposure) G.setEnv(e);
      if (V.light === 2) { key.pos = [cx + r * 1.2, cy + r * 1.5, cz + r * 1.6]; key.intensity = .4 * r * r; key.radius = r * 10; key.life = key.max = 1; if (!G.lights.includes(key)) G.lights.push(key); } // ≈ 1.5 × daylight illuminance at the asset (three: I·K_LIGHT / d²)
    };
    G.register('meshview', { // registered during mesh init → G.order runs it after every module (its init too), so its camera and env win
      async init() {
        label(); G.scene.add(grp);
        if (!G.assets || !G.assets.has(name)) return;
        const [a] = await G.assets.load([name]); if (!a) return;
        let obj; const box = new T3.Box3();
        if (a.isTexture) { const m = new T3.MeshStandardNodeMaterial({ map: a, roughness: .8 }); obj = new T3.Group(); const s = new T3.Mesh(new T3.SphereGeometry(1, 64, 32), m), q = new T3.Mesh(new T3.PlaneGeometry(2, 2), m); s.position.set(-1.2, 1, 0); q.position.set(1.2, 1, 0); obj.add(s, q); box.set(new T3.Vector3(-2.2, 0, -1), new T3.Vector3(2.2, 2, 1)); }
        else { obj = G.assets.clone(name); if (!obj) return; obj.updateMatrixWorld(true); box.setFromObject(obj); }
        if (box.isEmpty()) box.set(new T3.Vector3(-1, 0, -1), new T3.Vector3(1, 2, 1));
        obj.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
        const s = box.getBoundingSphere(new T3.Sphere()); cx = s.center.x; cy = s.center.y; cz = s.center.z; r = Math.max(s.radius, .05); floorY = box.min.y; dist = r / Math.sin(35 * Math.PI / 360);
        const gnd = new T3.Mesh(new T3.CircleGeometry(r * 4, 64), new T3.MeshStandardNodeMaterial({ color: 0x3b3e42, roughness: .95, metalness: 0 })); gnd.rotation.x = -Math.PI / 2; gnd.position.set(cx, floorY - r * .002, cz); gnd.receiveShadow = true; gnd.name = 'meshview.ground';
        grp.add(obj, gnd); G.warm(obj); G.warm(gnd); ok = 1; label(); cam(0);
        if (!G.params.has('step')) { // live controls
          addEventListener('pointerdown', e => { V.drag = [e.clientX, e.clientY]; });
          addEventListener('pointerup', () => { V.drag = null; }); addEventListener('pointercancel', () => { V.drag = null; });
          addEventListener('pointermove', e => { if (!V.drag) return; V.yaw -= (e.clientX - V.drag[0]) * .4; V.pitch = G.clamp(V.pitch + (e.clientY - V.drag[1]) * .3, -10, 85); V.drag = [e.clientX, e.clientY]; });
          addEventListener('wheel', e => { V.zoom = G.clamp(V.zoom * Math.exp(e.deltaY * .001), .25, 6); }, { passive: true });
          addEventListener('keydown', e => { const k = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (k !== undefined) { V.light = k; label(); } else if (e.code === 'Space') V.spin = !V.spin; });
        }
      },
      update(dt) { cam(dt); },
      prepare() {
        for (const x of G.scene.children) if (x.visible && !keep(x)) x.visible = false; // the asset alone (lights · sky · zoo stay)
        cam(0);
      },
      get state() { return { ok, name, light: V.light, yaw: V.yaw, pitch: V.pitch, r, center: [cx, cy, cz] }; },
    });
  };

  const warm = { name: 'mesh3.warm', group: new T3.Group(), parts: [] }; // the procedural variant (one material · one vertex layout) for the warm-up zoo
  warm.parts.push((() => { const ib = new T3.InterleavedBuffer(new Float32Array(30), 10); return { attrs: { position: new T3.InterleavedBufferAttribute(ib, 3, 0), normal: new T3.InterleavedBufferAttribute(ib, 3, 3), color: new T3.InterleavedBufferAttribute(ib, 3, 6), mat: new T3.InterleavedBufferAttribute(ib, 1, 9) }, index: null, groups: [], mat: procMat, cast: true, L: null, chunks: [], sphere: new T3.Sphere(new T3.Vector3(), 1) }; })());
  G.register('mesh', {
    init() {
      chunk(warm, warm.parts[0]); warmPart(warm.parts[0]);
      const mv = G.params.get('model'); if (mv) viewer(mv);
    },
    compute() { flush(); },
  });
}
