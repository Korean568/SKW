'use strict'; // A5 reference shots of the CURRENT in-game people (PEOPLE3 §6): node char_ref.js <out dir> [id:kind:seed:vr[:fem] ...] — SKW dev page, Story 1 crash site (first person), each person stood 1–2.4 m in front of the camera → <id>_full.png · <id>_face.png · <id>_q34.png (loft look at t7, webgpu)
const path = require('path'), fs = require('fs'), SRC = path.join(__dirname, '..', '..', '..');
const { chromium } = require(require.resolve('playwright', { paths: [SRC, process.env.NODE_PATH || ''] }));
const out = process.argv[2], list = process.argv.slice(3).map(s => { const [id, kind, seed, vr, pose] = s.split(':'); return { id, kind, seed: +seed, vr: +(vr || 0), pose: pose || 'stand' }; });
const MODS = 'gpu,sky,post,mesh,fx,audio,i18n,logo,brand,people,guns,arms,hazard,cabin,fps,village,story2,palace,story3,ruins,story4,grounds,story5,story,credits,voice,desktop,touch,en1,en2,en3,en4,en5,enui,enarms';
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const FLAGS = (() => { try { return require(path.join(SRC, 'flags3')).FLAGS; } catch (e) { return ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=vulkan']; } })();
  const PORT = await require(path.join(SRC, 'srv.js'))();
  const b = await chromium.launch({ args: FLAGS }), p = await b.newPage({ viewport: { width: 512, height: 512 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/source/dev.html?step&q=7&lang=ko&ext=0&diff=easy&god&mods=${MODS}`);
  await p.waitForFunction(() => window.G && (G.ready || G.dead), null, { timeout: 180000 });
  await p.evaluate(async () => { const R = n => G.test.run(n, .05), St = G.story; St.title(1); St.begin(1); St.go('fight'); await R(14); G.fps.bot = false; G.arms.bot = false; G.paused = false; for (const P of G.people.list) P.vis = false; await R(2); });
  for (const c of list) {
    for (const [view, d, dy, side] of [['full', 2.4, -.65, 0], ['face', .62, 0, 0], ['q34', .7, 0, .8]]) {
      const r = await p.evaluate(async ([c, d, dy, side]) => {
        const R = n => G.test.run(n, .05), pl = G.fps.pl, f = [Math.sin(pl.yaw), Math.cos(pl.yaw)], e = G.cam.pos;
        if (!window.__ref || window.__ref.id !== c.id) { if (window.__ref) window.__ref.P.vis = false; const P = G.people.add(c.kind, { seed: c.seed, vr: c.vr, pose: c.pose, gun: 0, p: [0, 0, 0], yaw: 0 }); window.__ref = { id: c.id, P }; }
        const P = window.__ref.P, gy = e[1] - 1.62; P.p = [e[0] + f[0] * d, gy, e[2] + f[1] * d]; P.yaw = pl.yaw + Math.PI + side; P.look = [e[0], e[1], e[2]]; P.vis = true;
        pl.pit = Math.atan2(dy + (gy + 1.62 - e[1]) * 0, d); await R(8); return { e: e.map(v => +v.toFixed(2)), y: P.p[1] };
      }, [c, d, dy, side]);
      await p.screenshot({ path: path.join(out, `${c.id}_${view}.png`) });
      console.log(c.id, view, JSON.stringify(r));
    }
  }
  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'ok');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
