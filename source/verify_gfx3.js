'use strict'; // G-VIS (P05): 엔진 3 화면 검사 — 장면마다 · 백엔드마다 · 등급마다 페이지 하나 (dev.html?step) → G.errors · [3D] · G.warn3 · #snap 표준편차 · 백엔드 · (t7) 그리기 호출 수 + PNG · JSON
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
const F3 = require('./flags3');
const USAGE = `node source/verify_gfx3.js --game tkw|skw --scene <list|all> [--backend webgpu,webgl] [--q 1,4] [--out dir] [--w 640 --h 360] [--drawgate 600] [--frames 4] [--sd 8] [--extra "&noassets=1"] [--lang ko|en] [--eng1] [--allow-empty]
  scenes tkw: home base heli nuke zoo model:<asset> · skw: home s1cabin s1crash s2village s3palace s4ruins s5grounds zoo model:<asset>
  --eng1 = old engine (&eng=1): webgpu only, no backend / G.warn3 / draw-call / empty-scene checks (until M1)
  --drawgate N = drawCalls <= N on every t7 shot; a scene/backend with no t7 shot FAILs (add 7 to --q)
  --allow-empty = engine 3 only: let a scene that draws background only pass (render modules not merged yet; printed as NOTE)
  summary JSON <out>/gfx3_<game>.json merges every run into the same --out (results keyed by png, runs[] = history)`;
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : (A[i + 1] ?? ''); }, has = k => A.includes('--' + k);
if (has('help')) { console.log(USAGE); process.exit(0); }
const GAME = opt('game', 'tkw'), ENG1 = has('eng1'), W = +opt('w', 640), H = +opt('h', 360), FR = Math.max(2, +opt('frames', 4) | 0), SD = +opt('sd', 8), DT = 1 / 30;
const DRAW = opt('drawgate', null) == null ? null : +opt('drawgate'), EXTRA = opt('extra', ''), LANG = opt('lang', 'ko'), EMPTY_OK = has('allow-empty');
if (DRAW != null && !(DRAW > 0)) { console.log('bad --drawgate ' + opt('drawgate') + '\n' + USAGE); process.exit(2); }
if (DRAW != null && ENG1) { console.log('--drawgate needs engine 3 (the old engine has no drawCalls): drop --eng1'); process.exit(2); }
const OUT = path.resolve(opt('out', process.env.GFX3_OUT || path.join(os.tmpdir(), 'gfx3'))); // 저장소 밖 (기본 $TMPDIR/gfx3)
const TMODS = 'gpu,sky,post,mesh,fx,audio,i18n,people,guns,arms,ruins,touch,enui,enarms,net,tkwemb,tkw,tkwmap,tkwbase,tkwair,tkwnet,entkw,entkwair,entkwnet'; // verify_tkw_online 과 같은 목록
const MODS = { tkw: TMODS, skw: 'all' }, PREP = { tkw: ['people', 'tkwbase', 'tkwair', 'tkwnet'], skw: ['people', 'coop', 'lobby'] }; // 로직만 STEP 의 prepare (각 게임 시험과 같음)
const WARN3_OK = [/WebGPU is not available, running under WebGL2 backend/, /Unable to use reversed depth buffer/]; // DESIGN §1.9 허용 목록 (G.warn3 에 이것만)
const LIB = keys => { const sleep = ms => new Promise(r => setTimeout(r, ms)); window.__g3 = { sleep, keys, step(n = 1, dt = .05) { for (let i = 0; i < n; i++) { G.time += dt; G.dt = G.paused ? 0 : dt; G.frame++; G.lights.length = 0; if (!G.paused) for (const m of G.order) m.update && m.update(dt); for (const k of keys) G.mods[k] && G.mods[k].prepare && G.mods[k].prepare(); } }, async until(f, sec = 40, n = 2) { const t = Date.now() + sec * 1000; while (Date.now() < t) { let v = 0; try { v = f(); } catch (e) { } if (v) return v; this.step(n); await sleep(25); } return 0; } }; return 1; }; // 페이지 안 도우미: 그리지 않고 게임 시간만 (카드는 실제 시간 → until 은 잠깐씩 쉼)
const CLOSE = async o => { // tkw 기지: 살아 있는 가장 가까운 보초 앞 2–5 m 빈자리로 옮겨 머리를 봄 (보초는 나를 못 봄) · o.crowd = 다른 보초 둘을 옆에 세움 (zoo)
  await __g3.sleep(120); if (!await __g3.until(() => G.tkwBase && G.tkwBase.on && G.tkwBase.live() && !G.tkw.busy, 60, 2)) return { err: 'base not live (card/segment)' };
  const B = G.tkwBase.dbg, M = G.tkwMap, E = B.E(), me = B.me.p.slice(), ok = e => !e.P.dead && e.st !== 'dead' && e.st !== 'ko'; B.calm(); for (let j = 0; j < E.length; j++) B.see(j, 0, false);
  const ord = E.map((e, i) => [Math.hypot(e.P.p[0] - me[0], e.P.p[2] - me[2]), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]); let best = null;
  for (const i of ord) { const e = E[i]; if (!ok(e) || Math.abs(e.P.p[1] - M.ground(e.P.p[0], e.P.p[2])) > .4) continue; const f = e.mode === 'post' ? e.hy : e.P.yaw; // 땅에 선 보초만 (망루 위 제외)
    for (const d of [2.6, 3.2, 2.2, 4, 5]) { for (let k = 0; k < 12 && !best; k++) { const a = f + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, q = [e.P.p[0] + Math.sin(a) * d, 0, e.P.p[2] + Math.cos(a) * d]; q[1] = M.ground(q[0], q[2]); if (Math.abs(q[1] - e.P.p[1]) > .4) continue; const c = q.slice(); M.collide(c, .35); if (Math.hypot(c[0] - q[0], c[2] - q[2]) > .01) continue; if (!M.see([q[0], q[1] + 1.62, q[2]], [e.P.p[0], e.P.p[1] + 1.5, e.P.p[2]])) continue; best = { i, q, yaw: Math.atan2(e.P.p[0] - q[0], e.P.p[2] - q[2]), d }; } if (best) break; }
    if (best) break; }
  if (!best) return { err: 'no close-up spot' };
  const g = E[best.i]; g.wait = 99; let crowd = 0;
  if (o && o.crowd) for (const j of ord) { if (j === best.i || !ok(E[j]) || crowd >= 2) continue; const s = crowd ? -1 : 1, r = [Math.cos(best.yaw) * s * 1.1, 0, -Math.sin(best.yaw) * s * 1.1], p = [g.P.p[0] + r[0], 0, g.P.p[2] + r[2]]; p[1] = M.ground(p[0], p[2]); E[j].P.p = p; E[j].P.yaw = best.yaw + Math.PI; E[j].wait = 99; crowd++; }
  B.place(best.q, best.yaw); B.aimAt(best.i, o && o.crowd ? 'body' : 'head'); __g3.step(3); B.aimAt(best.i, o && o.crowd ? 'body' : 'head');
  return { guard: best.i, d: best.d, crowd, alarm: G.tkwBase.S.alarm };
};
const AIR = async seg => { await __g3.sleep(120); if (!await __g3.until(() => G.tkw.seg === seg && G.tkwAir.on && !G.tkw.busy, 60, 2)) return { err: seg + ' not on (card/segment)' }; const D = G.tkwAir.dbg;
  if (seg === 'heli') { await __g3.until(() => D.S.ph === 'fly', 40, 4); __g3.step(40); } else { __g3.step(4); D.jump('boom'); __g3.step(30); }
  const r = { ph: D.S.ph, p: D.S.p.map(v => Math.round(v)) }, want = seg === 'heli' ? 'fly' : 'boom'; return r.ph === want ? r : { ...r, err: `${seg} phase ${r.ph} (want ${want})` }; }; // 단계가 안 맞으면 실패 (다른 순간을 찍지 않게)
const SKW1 = async w => { // w = {n: 처음 걸음, k: 켜져 있어야 할 스토리 ('story' = 스토리 1 · 'story2'..'story5'), beats: 허용 장면, on: 스토리 1 이 진행 중이어야 함 (기본 예), fps: 1인칭 전투} → 장면 점프가 안 되면 err
  __g3.step(w.n); const cur = () => { const k = ['story2', 'story3', 'story4', 'story5'].find(k => G[k] && G[k].on) || 'story', S = (G[k] || {}).S || {}; return { story: k, on: k === 'story' ? !!S.on : true, beat: S.beat, fps: !!(G.fps && G.fps.on) }; };
  const ok = s => s.story === w.k && s.on === (w.on ?? true) && w.beats.includes(s.beat) && (!w.fps || s.fps);
  if (!ok(cur())) await __g3.until(() => ok(cur()), 30, 2); const s = cur(); // 제목 카드 · 밝아짐이 길면 조금 더 (최대 30 s 실제 시간)
  return ok(s) ? s : { ...s, err: `scene jump failed: want ${w.k}${w.on === false ? ' (title)' : ''} ${w.beats.join('|')}${w.fps ? ' + fps' : ''}, got ${s.story}${s.on ? '' : ' (title)'} ${s.beat}${s.fps ? ' + fps' : ''}` }; };
const ZOO1 = async w => { const s = await window.__skw1(w); if (s.err) return s; // skw zoo: 1인칭 전투 · 카메라에서 2–5 m 안 가장 가까운 사람 (장비 · 총) 을 겨눔 + 1인칭 총 (표본 16개 경우)
  const PP = G.people, pl = G.fps.pl, ok = P => !P.dead && P.pose !== 'dead' && P.vis !== false && P._ok;
  const near = () => { const c = G.cam.pos; let b = null, n = 0; for (const P of PP.list) { if (!ok(P)) continue; const e = PP.eye(P), d = Math.hypot(e[0] - c[0], e[1] - c[1], e[2] - c[2]); if (d <= 5) n++; if (d >= 2 && d <= 5 && (!b || d < b.d)) b = { P, e, d }; } return b && { ...b, n }; };
  const aim = b => { const c = G.cam.pos, dx = b.e[0] - c[0], dy = b.e[1] - .45 - c[1], dz = b.e[2] - c[2]; pl.yaw = Math.atan2(dx, dz); pl.pit = Math.atan2(dy, Math.hypot(dx, dz)); return [dx, dy, dz]; }; // 가슴 높이 (눈 − 45 cm)
  let b = near(); if (!b) return { ...s, err: 'no person 2–5 m from the camera (G.cam.pos)' }; aim(b); __g3.step(2);
  b = near(); if (!b) return { ...s, err: 'person left the 2–5 m range after aiming' }; const v = aim(b); __g3.step(1);
  const c = G.cam.pos, t = G.cam.target, f = [t[0] - c[0], t[1] - c[1], t[2] - c[2]], cos = (f[0] * v[0] + f[1] * v[1] + f[2] * v[2]) / (Math.hypot(...f) * Math.hypot(...v) || 1), off = Math.acos(Math.min(1, Math.max(-1, cos))) * 180 / Math.PI;
  const r = { ...s, near: +b.d.toFixed(2), n: b.n, kind: b.P.kind, gun: b.P.gun || null, vm: !!(PP.fp && PP.fp.on), off: +off.toFixed(1) };
  return !r.vm ? { ...r, err: 'viewmodel off (G.people.fp.on)' } : off > 15 ? { ...r, err: `camera ${r.off}° off the person` } : r; };
const MODEL = async n => { __g3.step(2); const r = { model: n }; // model:<asset> (P06 ?model= 보기): 자산이 없거나 못 읽으면 실패
  if (!G.assets) return { ...r, err: 'G.assets missing (needs core3 with G.assets — P02b; the old engine has none)' }; if (!G.assets.has(n)) return { ...r, err: 'asset missing: G.assets.has(' + JSON.stringify(n) + ') = false' };
  const g = await G.assets.load([n]), a = g && g[0]; if (!a) return { ...r, err: 'asset failed to load: ' + n }; return { ...r, kind: a.isTexture ? 'tex' : 'glb', nodes: a.nodes ? a.nodes.size : null }; };
const SCN = { // 장면 = dev.html 쿼리 덧붙임 + 그 순간으로 가는 pre (페이지 안에서 · 기존 시험 훅만 씀) · home · model: 밖 장면은 엔진 3 에서 장면이 비면 (배경만) 실패 (--allow-empty)
  tkw: {
    home: { q: '', pre: async () => { __g3.step(2); return { seg: G.tkw && G.tkw.seg }; }, bg: 1 },
    base: { q: '&tkw=base&god', pre: CLOSE, arg: {} },
    zoo: { q: '&tkw=base&god', pre: CLOSE, arg: { crowd: 1 }, defQ: '10' },
    heli: { q: '&tkw=heli&god', pre: AIR, arg: 'heli' },
    nuke: { q: '&tkw=nuke&god', pre: AIR, arg: 'nuke' },
  },
  skw: {
    home: { q: '', pre: SKW1, arg: { n: 3, k: 'story', beats: ['title'], on: false }, bg: 1 },
    s1cabin: { q: '&scene=talk', pre: SKW1, arg: { n: 40, k: 'story', beats: ['talk'] } },
    s1crash: { q: '&scene=fight&god', pre: SKW1, arg: { n: 40, k: 'story', beats: ['fight'], fps: 1 } },
    s2village: { q: '&story=2&scene=square', pre: SKW1, arg: { n: 200, k: 'story2', beats: ['square', 'gather'] } }, // 제목 카드 4.4 s + 밝아짐 1.6 s + 자막 뒤 (게임 시간 10 s) · square 또는 바로 뒤 gather
    s3palace: { q: '&story=3&scene=escort&god', pre: SKW1, arg: { n: 40, k: 'story3', beats: ['escort', 'escort2'] } },
    s4ruins: { q: '&story=4&scene=approach&god', pre: SKW1, arg: { n: 40, k: 'story4', beats: ['approach'] } },
    s5grounds: { q: '&story=5&scene=b1&god', pre: SKW1, arg: { n: 40, k: 'story5', beats: ['b1', 'b1b'] } },
    zoo: { q: '&scene=fight&god', pre: ZOO1, arg: { n: 40, k: 'story', beats: ['fight'], fps: 1 }, defQ: '10' }, // 추락 현장 1인칭 전투: 아군 (장비 · 총) 이 2–5 m 앞 + 1인칭 총 = 표본 16개 경우
  },
};
const COLLECT = () => { // 페이지 안: 마지막 프레임의 상태 + #snap 밝기 표준편차 (3 픽셀마다)
  const cv = document.getElementById('snap'); let snap = null;
  if (cv && cv.width && cv.height) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0, s = 0, s2 = 0; for (let i = 0; i < d.length; i += 12) { const y = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; n++; s += y; s2 += y * y; } const m = s / n; snap = { w: cv.width, h: cv.height, mean: +m.toFixed(1), sd: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(2) }; }
  const inf = G.R && G.R.info && G.R.info.render, lh = G.legacyHits && Object.values(G.legacyHits).reduce((a, b) => a + (+b || 0), 0);
  let objs = null; if (G.scene && G.scene.traverseVisible) { objs = 0; G.scene.traverseVisible(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || o.isInstancedMesh && !(o.count > 0)) return; const g = o.geometry; if (g && g.drawRange && g.drawRange.count === 0) return; if (g && !g.boundingSphere && g.computeBoundingSphere) try { g.computeBoundingSphere(); } catch (e) { } const r = g && g.boundingSphere ? g.boundingSphere.radius * o.getWorldScale(new o.position.constructor()).toArray().reduce((a, b) => Math.max(a, Math.abs(b)), 0) : 0; if (r < 2e4) objs++; }); } // 엔진 3: 보이는 메시 · 점 · 선 (워밍업 zoo 는 숨김 · 20 km 넘는 하늘 껍질은 셈에서 뺌)
  return { dead: !!G.dead, fatal: (document.getElementById('fatal') || {}).innerText || '', errors: (G.errors || []).map(String), warn3: Array.isArray(G.warn3) ? G.warn3.map(String) : null, backend: G.gpuInfo && G.gpuInfo.backend || null, gpu: G.gpuInfo && G.gpuInfo.name || null,
    q: G.Q && G.Q.name, tier: G.Q && G.Q.tier, draws: inf ? inf.drawCalls : null, tris: inf ? inf.triangles : null, objs, rev: window.THREE3 ? THREE3.REVISION : null, revZ: G.revZ ?? null, legacy: lh ?? null, pool: G.pool ? G.pool.size : null, targets: G.targets ? [G.targets.w, G.targets.h] : null, snap };
};
const withT = (p, ms, what) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error(what + ' timeout ' + (ms / 1000) + ' s')), ms))]);
const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
(async () => {
  if (!SCN[GAME]) { console.log('unknown --game ' + GAME + '\n' + USAGE); process.exit(2); }
  const want = list(opt('scene', 'home')), scenes = (want.includes('all') ? Object.keys(SCN[GAME]) : want).map(n => { if (/^model:/.test(n)) return { n, q: '&model=' + encodeURIComponent(n.slice(6)), pre: MODEL, arg: n.slice(6), model: 1, bg: 1 }; const s = SCN[GAME][n]; if (!s) { console.log(`unknown scene '${n}' for ${GAME}\n${USAGE}`); process.exit(2); } return { n, ...s }; });
  const bes = list(opt('backend', 'webgpu,webgl')).map(b => /^(gl|webgl2?)$/i.test(b) ? 'webgl' : b === 'webgpu' ? 'webgpu' : (console.log('unknown backend ' + b), process.exit(2)));
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = await require('./srv.js')(), t0 = Date.now(), res = [], RUN = new Date(t0).toISOString();
  let b = await chromium.launch({ args: F3.FLAGS }); if (F3.backend === 'gl' && bes.includes('webgpu')) console.log('INFO SKW_BACKEND=gl: WebGPU is disabled in this browser, webgpu shots will fail the backend check');
  for (const sc of scenes) for (const be of bes) for (const q of list(opt('q', sc.defQ || '1'))) {
    const tag = `${GAME}/${sc.n} ${be} t${q}`, png = path.join(OUT, `${GAME}_${sc.n.replace(/[^a-z0-9_-]+/gi, '_')}_${be}_t${q}.png`), r = { game: GAME, scene: sc.n, backend: be, q, png, when: RUN, fails: [] };
    if (ENG1 && be === 'webgl') { console.log(`SKIP G-VIS ${tag} (old engine has no WebGL2 backend)`); continue; }
    if (!b.isConnected()) b = await chromium.launch({ args: F3.FLAGS });
    const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), p = await c.newPage(), logs = [];
    const aURL = u => sc.model && /\/assets\//.test(u || ''); // model: 장면에서는 /assets/ 404 를 거르지 않음
    p.on('console', m => { const t = m.text(), k = m.type(), u = (m.location() || {}).url; if ((k === 'error' || k === 'warning') && !(/favicon|404 \(Not Found\)|Failed to load resource/.test(t) && !aURL(u)) && !F3.warnOK(t, be === 'webgl')) logs.push(k + ': ' + t.slice(0, 240) + (aURL(u) ? ' ' + u.replace(/^https?:\/\/[^/]+/, '') : '')); });
    if (sc.model) p.on('response', q => { if (q.status() >= 400 && aURL(q.url())) logs.push(`http ${q.status()}: ${q.url().replace(/^https?:\/\/[^/]+/, '')}`); });
    p.on('pageerror', e => logs.push('pageerror: ' + (e.message || e).toString().slice(0, 240))); p.on('crash', () => logs.push('crash: page crashed'));
    const url = `http://127.0.0.1:${PORT}/source/dev.html?step&q=${q}&lang=${LANG}${GAME === 'tkw' ? '&desktop' : ''}${be === 'webgl' ? '&gl=1' : ''}${ENG1 ? '&eng=1' : ''}&mods=${MODS[GAME]}${sc.q}${EXTRA}`; r.url = url.replace(/^http:\/\/127\.0\.0\.1:\d+/, '');
    try {
      let t = Date.now(); await withT(p.goto(url), 60000, 'goto'); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 }); r.bootMs = Date.now() - t;
      let st = await p.evaluate(COLLECT); if (st.dead) throw new Error('dead: ' + st.fatal.replace(/\s+/g, ' ').slice(0, 160));
      await p.evaluate(LIB, PREP[GAME]); if (GAME === 'skw') await p.evaluate('window.__skw1 = ' + SKW1); t = Date.now(); r.pre = await withT(p.evaluate(sc.pre, sc.arg ?? null), 150000, 'pre'); r.preMs = Date.now() - t; // pre 는 페이지로 직렬화됨 → ZOO1 이 쓰는 SKW1 을 페이지에 둠
      if (r.pre && r.pre.err) r.fails.push('pre: ' + r.pre.err);
      t = Date.now(); await withT(p.evaluate(dt => G.test.run(1, dt), DT), 120000, 'first frame'); r.firstMs = Date.now() - t;
      t = Date.now(); await withT(p.evaluate(([n, dt]) => G.test.run(n, dt), [FR - 1, DT]), 180000, 'frames'); r.msFrame = Math.round((Date.now() - t) / (FR - 1));
      st = await p.evaluate(COLLECT); Object.assign(r, { backendGot: st.backend, gpu: st.gpu, qName: st.q, tier: st.tier, draws: st.draws, tris: st.tris, objs: st.objs, rev: st.rev, revZ: st.revZ, legacy: st.legacy, pool: st.pool, targets: st.targets, snap: st.snap, warn3: st.warn3, errors: st.errors });
      await p.screenshot({ path: png }).catch(e => r.fails.push('screenshot: ' + e.message));
      if (st.dead) r.fails.push('dead: ' + st.fatal.replace(/\s+/g, ' ').slice(0, 160));
      const e3 = st.errors.filter(s => s.includes('[3D]')); if (e3.length) r.fails.push(`[3D] errors ${e3.length}: ${JSON.stringify(e3.slice(0, 3))}`);
      if (st.errors.length) r.fails.push(`G.errors ${st.errors.length}: ${JSON.stringify(st.errors.slice(0, 3))}`);
      if (!ENG1) { const bad = (st.warn3 || []).filter(w => !WARN3_OK.some(x => x.test(w))); if (bad.length) r.fails.push(`G.warn3 outside allowlist ${bad.length}: ${JSON.stringify(bad.slice(0, 3))}`); if (st.warn3 == null) r.fails.push('G.warn3 missing (core3?)'); }
      if (!st.snap) r.fails.push('#snap missing'); else if (!(st.snap.sd > SD)) r.fails.push(`#snap stddev ${st.snap.sd} <= ${SD} (flat image, mean ${st.snap.mean})`);
      const exp = be === 'webgl' ? 'webgl2' : 'webgpu'; if (!ENG1 && st.backend !== exp) r.fails.push(`backend ${st.backend} (want ${exp})`);
      if (DRAW != null && String(q) === '7') { r.drawgate = DRAW; if (st.draws == null) r.fails.push('drawCalls unavailable (G.R.info.render)'); else if (st.draws > DRAW) r.fails.push(`drawCalls ${st.draws} > ${DRAW} at t7`); }
      if (!ENG1 && !sc.bg && (st.objs === 0 || st.draws != null && st.draws <= 2)) { const m = `empty scene: ${st.objs} visible objects in G.scene, ${st.draws} draws (background only)`; if (EMPTY_OK) { r.note = m + ' — allowed by --allow-empty'; } else r.fails.push(m + ' — pass --allow-empty only while this scene\'s render modules are not merged'); }
    } catch (e) { r.fails.push(String(e.message || e).split('\n')[0].slice(0, 240)); await p.screenshot({ path: png }).catch(() => 0); }
    if (logs.length) r.fails.push(`console ${logs.length}: ${JSON.stringify(logs.slice(0, 3))}`); r.logs = logs.slice(0, 20);
    r.ok = !r.fails.length; res.push(r); await c.close().catch(() => 0);
    const info = [r.backendGot || '?', r.draws != null ? r.draws + ' draws' : null, r.objs != null ? r.objs + ' objs' : null, r.msFrame != null ? `${r.msFrame} ms/frame (first ${r.firstMs})` : null, r.snap ? `sd ${r.snap.sd}` : null, r.bootMs != null ? `boot ${(r.bootMs / 1000).toFixed(1)} s` : null, r.pre ? 'pre ' + JSON.stringify(r.pre).slice(0, 90) : null].filter(Boolean).join(' · ');
    console.log(`${r.ok ? 'PASS' : 'FAIL'} G-VIS ${tag} · ${info} → ${png}${r.ok ? '' : '\n     ' + r.fails.join('\n     ')}${r.note ? '\n     NOTE ' + r.note : ''}`);
  }
  await b.close().catch(() => 0);
  if (DRAW != null) for (const sc of scenes) for (const be of bes) if (!res.some(r => r.scene === sc.n && r.backend === be && r.drawgate != null)) { // --drawgate 을 줬는데 t7 장면이 없음 → 조용히 건너뛰지 않고 실패
    const r = { game: GAME, scene: sc.n, backend: be, q: null, png: null, key: `drawgate:${sc.n}:${be}`, when: RUN, fails: [`drawgate ${DRAW} not evaluated (no t7 shot; add 7 to --q)`], ok: false }; res.push(r);
    console.log(`FAIL G-VIS ${GAME}/${sc.n} ${be} drawgate\n     ${r.fails[0]}`); }
  const bad = res.filter(r => !r.ok).length, sum = path.join(OUT, `gfx3_${GAME}.json`), run = { when: RUN, argv: A, flags: F3.FLAGS, flagsBackend: F3.backend, w: W, h: H, frames: FR, wallMs: Date.now() - t0, shots: res.length, failed: bad };
  let old = null; try { old = JSON.parse(fs.readFileSync(sum, 'utf8')); } catch (e) { } // 같은 --out 의 앞 실행 결과를 지우지 않고 합침 (png 별 최신 · runs = 실행 기록)
  const keep = new Map(), key = r => r.key || r.png || JSON.stringify([r.scene, r.backend, r.q]); for (const r of old && Array.isArray(old.results) ? old.results : []) keep.set(key(r), { when: old.when, ...r }); for (const r of res) { keep.set(key(r), r); if (r.drawgate != null) keep.delete(`drawgate:${r.scene}:${r.backend}`); }
  const runs = [...(old && Array.isArray(old.runs) ? old.runs : old && old.when ? [{ when: old.when, argv: old.argv }] : []), run].slice(-100);
  fs.writeFileSync(sum, JSON.stringify({ ...run, runs, results: [...keep.values()] }, null, 1));
  console.log(`${bad ? `=== G-VIS ${bad} / ${res.length} FAILED ===` : `=== G-VIS ALL PASS (${res.length}) ===`} · ${((Date.now() - t0) / 1000).toFixed(0)} s · ${sum}`);
  process.exit(bad || !res.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
