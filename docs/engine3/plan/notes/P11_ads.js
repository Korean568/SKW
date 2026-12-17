'use strict'; // P11 ADS check: node ads.js <worktree> [game=skw] [backend=webgpu|webgl] — glb sights (pt_eye_front/rear through G.gear3.fpBase) vs loft sights (G.people.fpAt(pt.eye)) in screen px at full ADS
const WT = process.argv[2] || '/home/user/wt/P11', GAME = process.argv[3] || 'skw', BE = process.argv[4] || 'webgpu';
process.chdir(WT + '/source'); module.paths.unshift(WT + '/source/node_modules');
const { chromium } = require('playwright'), F3 = require(WT + '/source/flags3');
const GUNS = process.argv[5] ? process.argv[5].split(',') : GAME === 'skw' ? ['k2', 'k5', 'akm', 'k7', 'k14', 'k2c1', 'rpg7'] : ['k2', 'k5', 'akm'];
(async () => {
  const PORT = await require(WT + '/source/srv.js')();
  const b = await chromium.launch({ args: F3.FLAGS }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), logs = [];
  p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && logs.push(m.text().slice(0, 200))); p.on('pageerror', e => logs.push('pageerror ' + e.message));
  const q = GAME === 'skw' ? '&mods=all&scene=fight&god' : '&desktop&mods=' + 'gpu,sky,post,mesh,fx,audio,i18n,people,guns,arms,ruins,touch,enui,enarms,net,tkwemb,tkw,tkwmap,tkwbase,tkwair,tkwnet,entkw,entkwair,entkwnet' + '&tkw=base&god';
  await p.goto(`http://127.0.0.1:${PORT}/source/dev.html?step&q=LOW&lang=ko${BE === 'webgl' ? '&gl=1' : ''}${q}`); await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
  const r = await p.evaluate(async (GUNS) => {
    const st = n => { for (let i = 0; i < n; i++) { const dt = .05; G.time += dt; G.dt = dt; G.frame++; G.lights.length = 0; for (const m of G.order) m.update && m.update(dt); for (const k of ['people', 'gear3', 'tkwbase', 'tkwair', 'tkwnet', 'coop', 'lobby']) G.mods[k] && G.mods[k].prepare && G.mods[k].prepare(); } };
    await G.gear3.loading; for (let i = 0; i < 80 && !(G.fps && G.fps.on) && !(G.tkwBase && G.tkwBase.on && G.tkwBase.live()); i++) st(5); await G.test.run(1, .05);
    const A = G.arms, I = A.inp, cam = G.camera, T3 = THREE3, cv = document.querySelector('canvas'), W = cv.clientWidth, H = cv.clientHeight, out = { W, H, guns: {}, stats: null };
    const px = v => { const u = new T3.Vector3(...v).project(cam); return [(u.x + 1) / 2 * W, (1 - u.y) / 2 * H]; };
    for (const id of GUNS) {
      if (!A.W[id]) { out.guns[id] = { skip: 'no arms weapon' }; continue; }
      A.give(id, 1); const hold = () => { if (G.fps) G.fps.bot = false; A.bot = true; for (const k in I) I[k] = 0; I.ads = 1; };
      const md = G.gear3.modelOf(id), g = G.gunModels[id], e = g.pt.eye, F = G.people.fp; let o = { glb: !!md, vis: 0, hid: 0 };
      if (!md) { out.guns[id] = { ...o, skip: 'no glb' }; continue; }
      const d = (a, c) => +Math.hypot(a[0] - c[0], a[1] - c[1]).toFixed(3);
      for (let i = 0; i < 60; i++) { if (i === 40) { if (o.vis) break; o.mode = 'hip: scope hides the viewmodel at ADS'; } hold(); if (i >= 40) I.ads = 0; st(1); cam.updateMatrixWorld(true); const lf0 = G.people.fpAt([0, e[0], e[2]]); if (!lf0) { o.hid++; continue; } o.vis++;
        const B = G.gear3.fpBase, wp = q => { const v = new T3.Vector3(...q).applyMatrix4(B); return [v.x, v.y, v.z]; };
        const gf = px(wp(md.emp.pt_eye_front)), gr = px(wp(md.emp.pt_eye_rear)), lf = px(lf0), lr = px(G.people.fpAt([0, e[0], e[1]]));
        o = { ...o, aim: +(F.aim || 0).toFixed(3), front: d(gf, lf), rear: d(gr, lr), frontToCenter: d(gf, [W / 2, H / 2]), rearToFront: d(gr, gf) }; }
      out.guns[id] = { ...o, held: A.inv.slot[A.inv.cur], fpOn: !!F.on, fpHide: !!F.hide, scope: !!F.scope };
    }
    await G.test.run(1, .05); out.stats = G.gear3.stats(); out.errs = G.errors.slice(0, 5); return out;
  }, GUNS);
  let bad = 0;
  for (const id of GUNS) { const g = r.guns[id], ok = g && !g.skip && g.front <= 1 && g.rear <= 1; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ADS ${GAME}/${BE} ${id}: glb vs loft sight front ${g.front} px · rear ${g.rear} px (front→center ${g.frontToCenter} px · rear→front ${g.rearToFront} px · held ${g.held} · max visible aim ${g.aim} · frames visible ${g.vis} hidden ${g.hid}${g.mode ? ' · ' + g.mode : ''})${g.skip ? ' SKIP ' + g.skip : ''}`); }
  console.log('stats', JSON.stringify(r.stats), 'errs', JSON.stringify(r.errs), 'logs', JSON.stringify(logs.slice(0, 5)));
  if (r.errs.length || logs.length) bad++;
  console.log(bad ? `=== ADS FAIL (${bad}) ===` : '=== ADS ALL PASS ==='); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
