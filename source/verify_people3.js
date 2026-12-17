'use strict'; // node source/verify_people3.js [--three <three3.js>] — P10a 시험 (Node 만, 브라우저 없음): 사람 렌더 절반 = 로프트 → BufferGeometry · 4가중치 스킨 · 모프 타깃 · 부품 비트 · 칸 → 메시 동기화
const fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, rd = f => fs.readFileSync(path.join(D, f), 'utf8'), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ctx = vm.createContext({ console, URLSearchParams, performance });
const core = rd('core.js'), a = core.indexOf('const V3 = {'), b = core.indexOf('G.err ='); // core.js 의 V3 · M4 · G.clamp · G.lerp · G.rng (읽기만)
vm.runInContext(`const G={mods:{},order:[],errors:[],params:new URLSearchParams(''),time:0,dt:1/60,frame:0,fps:60,keys:{},lights:[],modelData:{},targets:{w:1280,h:720,cw:1280,ch:720},cam:{pos:[0,1.6,-3.2],target:[0,1.2,0],up:[0,1,0],fov:.87},Q:{level:1,tier:4,peopleShadowM:25}};
globalThis.G=G;G.register=(n,h)=>{G.mods[n]=h;G.order.push(h);};G.err=m=>{G.errors.push(String(m));};` + core.slice(a, b) + ';globalThis.V3=V3;globalThis.M4=M4;', ctx);
const t3 = arg('--three') || path.join(D, 'vendor/three3.js'), has3 = fs.existsSync(t3);
if (has3) vm.runInContext(fs.readFileSync(t3, 'utf8') + ';globalThis.THREE3=THREE3;', ctx, { filename: 'three3.js' });
console.log(has3 ? 'three ' + ctx.THREE3.REVISION + ' (' + t3 + ')' : 'three3.js 없음 → BufferGeometry · 메시 동기화 시험은 건너뜀 (순수 JS 시험만)');
for (const f of ['mod_people.js', 'mod_guns.js']) vm.runInContext(rd(f), ctx, { filename: f });
const G = ctx.G, P3 = G.people, d0 = P3.data3(), { MORPH, PART, CK, PAL } = d0, NM = MORPH.length, NB = 20, YC = 1.635;
ok(G.errors.length === 0, 'load: G.errors = ' + JSON.stringify(G.errors));

const ssR = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, gsR = (a, b) => Math.exp(-a * a - b * b), mix = (a, b, t) => a * (1 - t) + b * t, sgn = Math.sign; // ── 독립 WGSL 이식 (base 0d648b0 의 mod_people.js wp() · hd 를 글자 그대로 옮김 — 모듈의 wpj 와 따로 씀) ──
function wpRef(P, N, bA, bB, m, X, Z) { // X · Z = PAL 18 · 19 행 (열 우선: X[c][r] = X[c*4+r])
  let p = [P[0], P[1], P[2]]; const X0 = X.slice(0, 4), X1 = X.slice(4, 8), X2 = X.slice(8, 12), X3 = X.slice(12, 16), Z2 = Z.slice(8, 12), Z3 = Z.slice(12, 16);
  if (X2[0] > 1.5 && m < 2.5 && p[1] > 1.47 && Math.max(bA, bB) < 4.5) p = [p[0] * .6, 1.47, p[2] * .6];
  const mx = Math.max(bA, bB), kd = X0[0], sg = sgn(p[0]), hy = p[1] - YC;
  if (m == 8 && kd > 3.5 && kd < 5.5 && hy > .07) { const s = 1 + (.15 - .05 * X3[0]) * ssR(.078, .106, hy); p[0] *= s; p[2] = .008 + (p[2] - .008) * s; p[1] += .012 * ssR(.078, .13, hy); }
  if (m > 2.5 && m < 4.5 && mx > 10.5) {
    const c = sg * .09; let kx = 1, kz = 1;
    if (kd > 3.5 && kd < 4.5) { const f = gsR((p[1] - .74) / .1, 0); kx = 1 + .32 * f * ((p[0] - c) * sg >= 0 ? 1 : 0) - .05 * ssR(.47, .42, p[1]) * ssR(.25, .3, p[1]); kz = 1 + .1 * f; }
    if (kd > 5.5) { kx = 1 + .34 * ssR(.31, .25, p[1]) * ssR(.075, .13, p[1]); kz = kx; }
    p[0] = c + (p[0] - c) * kx; p[2] *= kz;
  }
  if (X3[0] > .5) {
    if (m < .5 || (m > 5.5 && m < 9.5) || m == 14) {
      p = [p[0] * .955, YC + (p[1] - YC) * .955, .012 + (p[2] - .012) * .955];
      if (m < .5) { p[0] *= 1 - .05 * ssR(-.02, -.09, hy); const q2 = p[1] - YC; if (q2 < -.057) p[1] = YC - .057 + (q2 + .057) * .86; p[2] -= .004 * ssR(-.07, -.11, hy); }
    } else if (m < 4.5 || m == 16) {
      if (mx > 4.5 && mx < 10.5) { const c = sg * .172, k = mix(.87, .8, ssR(.92, .88, p[1])); p[0] = c + (p[0] - c) * k - sg * .016; p[2] *= k; if (p[1] < .89) p[1] = .89 + (p[1] - .89) * .88; }
      else if (mx > 10.5) { const c = sg * .09; p[0] = c + (p[0] - c) * .87 - sg * .014 * ssR(.65, .9, p[1]); p[2] = p[1] < .1 ? .035 + (p[2] - .035) * .86 : p[2] * .88; }
      else {
        const y = p[1]; p[0] *= 1 - .11 * ssR(1.33, 1.46, y) - .06 * gsR((y - 1.28) / .07, 0) - .15 * gsR((y - 1.07) / .09, 0) + .1 * gsR((y - .855) / .07, 0);
        p[2] *= 1 - .08 * gsR((y - 1.07) / .09, 0) + .06 * gsR((y - .84) / .06, 0); p[2] += .012 * (p[2] >= 0 ? 1 : 0) * gsR((y - 1.3) / .045, (Math.abs(p[0]) - .068) / .045);
      }
    }
  }
  if (m < .5) {
    p[0] *= X2[2]; const hy2 = p[1] - YC, wl = gsR((hy2 + .066) / .0095, 0) * ssR(.04, .08, p[2]);
    p[0] *= 1 + .1 * Z2[2] * wl; p[1] += .0035 * Z3[2] * wl * ssR(.006, .022, Math.abs(p[0]));
    const jy = p[1] - (YC - .012), jz = p[2] + .008, ja = X1[3] * .16, wj = ssR(-.0625, -.071, hy2) * ssR(-.03, .02, p[2]), cj = Math.cos(ja), sj = Math.sin(ja);
    const r = [p[0], YC - .012 + jy * cj - jz * sj, -.008 + jy * sj + jz * cj + ja * .03]; p = [mix(p[0], r[0], wj), mix(p[1], r[1], wj), mix(p[2], r[2], wj)];
  } else if (m < 3.5) { const l = Math.hypot(N[0], N[1], N[2]), e = X2[1] + ((kd > 5.5 && kd < 6.5 && m > 1.5 && mx < 10.5) ? .009 : 0); p = [p[0] + N[0] / l * e, p[1] + N[1] / l * e, p[2] + N[2] / l * e]; }
  if (m > .5 && m < 1.5 && p[1] < .79 && X2[3] > .01) {
    const k = sgn(p[0]), R = .026 / X2[3], s = .79 - p[1], t = (k * .172 - p[0]) * k, th = Math.min(s / R, 4.2), ex = s - th * R;
    p = [k * (.172 - R) + (R - t) * k * Math.cos(th) + ex * (-k * Math.sin(th)), .79 + (R - t) * (-Math.sin(th)) + ex * (-Math.cos(th)), p[2]];
  }
  return p;
}
function hdRef(m, mx, X) { // 예전 보임 판정 (true = 숨김)
  const X0 = X.slice(0, 4), X2 = X.slice(8, 12), X3 = X.slice(12, 16), pm = X3[1] >>> 0;
  const pb = m == 5 ? 1 : m == 15 ? 2 : m == 14 ? 4 : m == 16 ? 8 : (m == 26 || m == 34) ? 16 : (m == 38 || m == 39) ? 64 : 0, fb = X2[0] > 1.5;
  return (m > 5.5 && m < 9.5 && (Math.abs(m - X0[3]) > .5 || fb)) || (Math.abs(m - .125) < .06 && (X3[0] > .5 || X3[2] > .5)) || ((pm & pb) != pb) || (X2[0] > .5 && ((fb ? m < .5 : mx < 4.5) || (mx > 10.5 && mx < 16.5)));
}
const setRow = (s, X, Z) => { PAL.fill(0, (s * NB + 18) * 16, (s * NB + 20) * 16); PAL.set(X, (s * NB + 18) * 16); PAL.set(Z, (s * NB + 19) * 16); };
const rng = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(77);

const LV = { 0: { level: 0, tier: 1, peopleShadowM: 0 }, 1: { level: 1, tier: 4, peopleShadowM: 25 }, 2: { level: 2, tier: 7, peopleShadowM: 60 } }; // ── 1. 묶음 · 정점 / 색인 수 (등급별) ──
let LV1BODY = 0; const KN = ['rok', 'mask', 'nk', 'civ', 'nko', 'nkf', 'vil', 'suit'];
for (const lv of [0, 1, 2]) {
  G.Q = LV[lv]; const t0 = performance.now(), d = P3.data3(); d.build(lv); const ms = performance.now() - t0, e = P3.data3(), GS = P3.stats();
  const MR = e.MR, HD = e.HD, V = e.V, I = e.I;
  let okI = true; for (let k = 0; k < MR.length; k++) { const [t0_, tn, v0, vn] = MR[k]; for (let t = t0_; t < t0_ + tn; t++) if (I[t] < v0 || I[t] >= v0 + vn) { okI = false; break; } }
  ok(okI && I.length % 3 === 0, `lv${lv} build ${ms.toFixed(0)} ms: body ${GS.body} · head0/1/2/1f/2f ${[0, 1, 2, 3, 4].map(k => GS['head' + k]).join(' ')} · total ${GS.total} (verts, tris) · indices in bundle range`);
  if (lv === 2) ok(GS.body[0] > LV1BODY, `lv2 body uses 24 ring segments: ${GS.body[0]} verts > lv1 ${LV1BODY}`);
  if (lv === 1) LV1BODY = GS.body[0];
  if (has3) {
    const PG = e.PG, WG = e.WG, g = PG[2], A = g.attributes, nv = A.position.count;
    const okA = ['position', 'normal', 'skinIndex', 'skinWeight', 'mid', 'bpos', 'part'].every(k => A[k] && A[k].count === nv) && g.morphAttributes.position.length === NM && g.morphAttributes.position.every((m, i) => m.count === nv && m.name === MORPH[i]) && g.morphTargetsRelative;
    const same = PG.every(q => q.attributes.position === A.position && q.morphAttributes.position === g.morphAttributes.position), u32 = PG.every(q => q.index.array.constructor.name === "Uint32Array");
    let iok = true; for (const q of PG) for (const x of q.index.array) if (x >= nv) { iok = false; break; }
    ok(okA && same && u32 && iok, `lv${lv} person pool ${nv} verts · ${NM} morph targets · 6 combos share attributes (one program, one morph texture) · Uint32 · ` + PG.map(q => q.name.slice(12) + ' ' + q.index.count / 3).join(' · ') + ' tris');
    const wn = WG.filter(Boolean); ok(wn.length > 20 && wn.every(q => q.index.array.constructor.name === "Uint32Array" && q.attributes.mid && q.attributes.part && !q.morphAttributes.position), `lv${lv} weapon bundles: ${wn.length} rigid geometries (no morph/skin deformation) · e.g. k2c1 ${GS.k2c1} akm ${GS.akm} m134 ${GS.m134}`);
    if (lv === 2) { // 종류별로 실제로 그리는 수 (기본 성별 · 머리쓰개 · 부품): 마스크로 숨는 삼각형 제외
      const part = A.part.array, rows = [];
      for (let k = 0; k < 8; k++) {
        const fe = k === 5 ? 1 : 0, hg = k < 2 ? 6 : k === 2 ? 7 : k === 4 || k === 5 ? 8 : 9, pm = (k < 3 ? 1 : 0) | (k === 4 || k === 5 ? 8 : 0) | (k === 5 ? 2 : 0) | (fe && k > 2 ? 4 : 0) | 16;
        const X = [k, .5, .5, hg, 0, 0, 0, 0, 0, 0, 1, .2, fe, pm, 0, 0]; setRow(0, X, new Array(16).fill(0)); const mk = e.msk(0);
        for (const hl of [0, 1, 2]) { const q = PG[hl * 2 + fe], ix = q.index.array; let tv = 0; for (let t = 0; t < ix.length; t += 3) if (!((part[ix[t]] | part[ix[t + 1]] | part[ix[t + 2]]) & ~mk)) tv++; rows[k] = (rows[k] || KN[k] + ':') + ' h' + hl + ' ' + tv; }
      }
      console.log('INFO lv2 drawn triangles per kind (after part mask): ' + rows.join(' | '));
    }
  }
}

G.Q = LV[2]; P3.data3().build(2); const E = P3.data3(), V = E.V, MR = E.MR, HD = E.HD; // ── 2. 부품 비트: 모든 재질 id 가 분류되고, 새 마스크 = 예전 hd 판정 (모든 (재질, 최대 뼈) 쌍 × 2400 매개 조합) ──
const PERSON_M = [0, .125, 1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 16], pairs = new Map(); let unknown = [];
for (let k = 0; k < MR.length; k++) { const [, , v0, vn] = MR[k], wpn = k > 0 && k < HD; for (let v = v0; v < v0 + vn; v++) { const i = v * 10, m = V[i + 9], mx = wpn ? 17 : Math.max(V[i + 6], V[i + 7]); pairs.set(m + ':' + mx, [m, mx]); if (!wpn && !PERSON_M.includes(m) || wpn && !(m >= 10 && m <= 43)) unknown.push(k + ':' + m); } }
ok(!unknown.length, `every material id is classified (person ids ${PERSON_M.join(',')} · weapon ids 10–43) · ${pairs.size} (mat, bone) pairs` + (unknown.length ? ' unknown ' + [...new Set(unknown)].slice(0, 9) : ''));
const bitOf = { 5: 1, 15: 2, 14: 4, 16: 8, 26: 16, 34: 16, 38: 64, 39: 64, 6: 128, 7: 256, 8: 512, 9: 1024 };
let cover = true; for (const [m, mx] of pairs.values()) { const pb = E.pbit(m, mx); if (bitOf[m] && !(pb & (bitOf[m] | (m === 5 ? PART.knee : 0)))) cover = false; if (m < .5 && !(pb & PART.head)) cover = false; if (Math.abs(m - .125) < .06 && !(pb & PART.ears)) cover = false; if (mx < 4.5 && !(pb & PART.torso)) cover = false; if (mx > 10.5 && mx < 16.5 && !(pb & PART.legs)) cover = false; }
ok(cover, 'part bits cover every optional material id (plate 5 · skirt 15 · bun 14 · holster/epaulets 16 · rocket 26/34 · dot 38/39 · headgear 6–9 · ears · head · torso · legs)');
let nCase = 0, bad = 0, ex = '';
for (let kd = 0; kd < 8; kd++) for (const fe of [0, 1]) for (const sc of [0, 1]) for (const fp of [0, 1, 2]) for (const hg of [6, 7, 8, 9, 0]) for (const pm of [0, 1, 15, 80, 127]) {
  const X = [kd, .3, .4, hg, 0, 0, 0, 0, fp, 0, 1, .2, fe, pm, sc, 0]; setRow(1, X, new Array(16).fill(0)); const mk = E.msk(1);
  for (const [m, mx] of pairs.values()) { nCase++; const o = hdRef(m, mx, X), q = (E.pbit(m, mx) & ~mk) !== 0; if (o !== q) { bad++; if (!ex) ex = JSON.stringify({ kd, fe, sc, fp, hg, pm, m, mx, old: o, now: q }); } }
}
ok(bad === 0, `part mask == old WGSL visibility on ${nCase} (material, bone, params) cases` + (bad ? ` · ${bad} differ e.g. ${ex}` : ''));

const Dm = new Float64Array(NM * 3), infl = new Array(NM).fill(0); // ── 3. 모프: 바탕 + Σ 가중·Δ  vs  독립 WGSL 이식 ──
const verts = []; // [bundle, vertex, head?, female head?]
for (const [k, hd, sx] of [[0, 0, 0], [HD, 1, 0], [HD + 1, 1, 0], [HD + 2, 1, 0], [HD, 1, 1], [HD + 3, 1, 1], [HD + 4, 1, 1]]) { const [, , v0, vn] = MR[k]; for (let v = v0; v < v0 + vn; v++)verts.push([v, hd, sx]); }
const morphErr = (X, Z, fe) => { // 사람 하나 (성별 fe 의 머리 묶음 + 몸) 의 보이는 정점 최대 오차 (가린 부품은 위치노드가 접음)
  setRow(2, X, Z); E.inf(infl, 2); const mk = E.msk(2); let mxe = 0;
  for (const [v, hd, sx] of verts) {
    if (hd && sx !== fe) continue; const i = v * 10; if (E.pbit(V[i + 9], Math.max(V[i + 6], V[i + 7])) & ~mk) continue; const base = E.mtg(V, i, hd, sx, Dm), r = wpRef([V[i], V[i + 1], V[i + 2]], [V[i + 3], V[i + 4], V[i + 5]], V[i + 6], V[i + 7], V[i + 9], X, Z);
    for (let c = 0; c < 3; c++) { let p = base[c]; for (let t = 0; t < NM; t++)p += infl[t] * Dm[t * 3 + c]; mxe = Math.max(mxe, Math.abs(p - r[c])); }
  }
  return mxe;
};
const keySets = [], rndSets = []; // 키 조합: 각 연속 매개가 정확히 선형이거나 키 값 (손가락 .2 · .6 · 1, 턱 0 · 1), 교차항 없음 (체격 × 손가락은 교차 타깃이 있어 정확)
const KS = [[0, 0, 1, 0, 0, 0, 0, .2, 0], [1, 0, 1.04, 0, 0, 0, .006, 0, 0], [2, 0, .97, 0, 0, 0, -.004, 0, 0], [3, 0, 1, .8, 0, 0, 0, 1, 0], [4, 0, 1, 0, .7, 0, .003, 0, 0], [4, 1, 1, 0, 0, 1, 0, .6, 0], [5, 1, 1.02, 0, 0, 0, 0, 1, 0], [5, 1, 1, -.5, 0, 0, .002, 0, 0],
  [6, 0, 1, 0, 0, 0, .004, 0, 0], [6, 1, .99, 0, 0, 0, -.003, 0, 0], [6, 1, 1, 0, 1, 0, 0, .2, 0], [7, 0, 1, 0, 0, 1, 0, 0, 0], [7, 1, 1.05, 0, 0, 0, 0, .6, 0], [0, 0, 1, 0, 0, 0, 0, 1, 1], [0, 0, 1, 0, 0, 0, 0, .2, 2], [5, 1, 1, 0, 0, 0, 0, 1, 2], [2, 0, 1, 0, 0, 1, 0, 0, 0], [1, 1, 1, 0, -.6, 0, 0, 0, 0], [3, 1, 1.01, 0, 0, 0, .007, 0, 0], [0, 1, 1, 0, 0, 0, 0, .2, 1]];
keySets.push(...KS);
for (let s = 0; s < 20; s++) rndSets.push([Math.floor(rng() * 8), rng() < .4 ? 1 : 0, .96 + rng() * .09, rng() * 1.2 - .4, rng() * 1.2 - .3, rng(), (rng() - .4) * .012, [0, .2, .6, 1][Math.floor(rng() * 4)], [0, 0, 1, 2][Math.floor(rng() * 4)]]);
const run = S => S.map(([kd, fe, fw, mw, sm, ja, bk, cu, fp]) => morphErr([kd, .5, .5, 9, 0, 0, 0, ja, fp, bk, fw, cu, fe, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, mw, 0, 0, 0, sm, 0], fe));
const ek = run(keySets), er = run(rndSets);
ok(Math.max(...ek) < 1e-5, `morph deltas == WGSL wp() port at 20 key parameter sets (kind × sex × fp × face width × bulk × curl .2/.6/1 × one of mouth/smile/jaw): max |Δ| ${Math.max(...ek).toExponential(2)} m`);
ok(Math.max(...er) < 1.5e-3, `morph blend vs WGSL port at 20 random sets (continuous face/jaw/bulk · game curl values 0/.2/.6/1 · residual = face width×mouth×smile×jaw and bulk×curl secant): max ${(Math.max(...er) * 1000).toFixed(2)} mm · median ${(er.slice().sort((a, b) => a - b)[10] * 1000).toFixed(2)} mm`);
{ const ec = [.1, .4, .8].map(cu => morphErr([0, .5, .5, 9, 0, 0, 0, 0, 0, 0, 1, cu, 0, 0, 0, 0], new Array(16).fill(0), 0)); console.log(`INFO in-between curl (not used by the game: P.curl is 0/.2/.6/1) is linear between keys: max ${(Math.max(...ec) * 1000).toFixed(1)} mm at curl .1/.4/.8`); }
{ const one = []; for (let t = 0; t < NM; t++) { let mx = 0; for (const [v, hd, sx] of verts) { E.mtg(V, v * 10, hd, sx, Dm); mx = Math.max(mx, Math.hypot(Dm[t * 3], Dm[t * 3 + 1], Dm[t * 3 + 2])); } one.push(MORPH[t] + ' ' + (mx * 1000).toFixed(1)); } console.log('INFO max morph delta (mm): ' + one.join(' · ')); }
if (has3) { const g = E.PG[2], at = g.attributes, mp = g.morphAttributes.position; let mxd = 0; // 풀 순서: 몸 → head0 → head0f → head1 …
  const [, , b0, bn] = MR[0]; for (let o = 0; o < bn; o += 3) { E.mtg(V, (b0 + o) * 10, 0, 0, Dm); for (let t = 0; t < NM; t++)for (let c = 0; c < 3; c++)mxd = Math.max(mxd, Math.abs(mp[t].array[o * 3 + c] - Dm[t * 3 + c])); }
  ok(mxd < 1e-6, `geometry morph attributes == mtg() (body vertices, f32): max ${mxd.toExponential(2)}`); }

G.Q = LV[1]; P3.data3().build(1); const E1 = P3.data3(), V1 = E1.V, M1 = E1.MR, H1 = E1.HD; // ── 4. 스키닝: three 공식 (bindMatrixInverse · Σ wᵢ·boneMatrix[i] · bindMatrix · p, 뼈 행렬 = PAL 행) == 예전 PAL 경로 mix(pal[a]·p, pal[b]·p, w) ──
const poses = ['stand', 'walk', 'run', 'aim', 'fire', 'crouch', 'sit', 'kneel', 'dead', 'handsup', 'salute', 'cower'], guns = ['k2c1', 'akm', 'k5', 0, 'knife', 'radio', 'rpg7', 'm134'];
for (let i = 0; i < 12; i++) P3.add(KN[i % 8], { seed: 11 + i * 7, p: [(i % 4) * 1.3 - 2, 0, Math.floor(i / 4) * 1.5 + 2], yaw: i * .7, pose: poses[i], gun: guns[i % 8], aim: [0, 1.4, -6], look: [0, 1.6, -4], talk: i % 3 === 0 ? 1 : 0 });
P3.props.push({ id: 'k2c1', M: [0, 0, 1, 0, 1, 0, 0, 0, 0, -1, 0, 0, 1, .035, 3, 1], vis: true, _arms: 1 });
P3.fp.on = 1; P3.fp.gun = 'k2c1'; P3.fp.aim = .6;
for (let f = 0; f < 40; f++) { G.time += 1 / 30; G.dt = 1 / 30; G.frame++; G.mods.people.prepare(); }
ok(G.errors.length === 0 && P3.list.every(p => p._ok), 'prepare x40 (12 people · 1 floor prop · first person) without renderer: errors ' + JSON.stringify(G.errors));
const E2 = P3.data3(), nsl = E2.n, R2 = E2.RS; ok(nsl === 14 && R2[12].kind === 'prop' && R2[13].fp === 1 && R2.slice(0, 12).every((r, i) => r.P === P3.list[i]), `slot records: ${nsl} slots (persons 0–11 · prop 12 · first person 13) · kinds ${R2.slice(0, nsl).map(r => r.kind).join(',')}`);
const bundles = [[0, 0, 0], [H1, 1, 0], [H1 + 1, 1, 0], [H1 + 2, 1, 0], [H1 + 3, 1, 1]];
let nS = 0, sk = 0, skS = 0, wsum = 0, idxOK = true;
const SI0 = new Uint16Array(4e4), SW0 = new Float32Array(4e4), SI1 = new Uint16Array(4e4), SW1 = new Float32Array(4e4);
for (const [k] of bundles) {
  const [t0, tn, v0, vn] = M1[k]; E1.smw(v0, vn, t0, t0 + tn, 0, SI0, SW0, 0); E1.smw(v0, vn, t0, t0 + tn, .5, SI1, SW1, 0);
  for (let v = 0; v < vn; v++) { let s = 0; for (let j = 0; j < 4; j++) { s += SW1[v * 4 + j]; if (SI1[v * 4 + j] > 17) idxOK = false; } wsum = Math.max(wsum, Math.abs(s - 1)); }
  for (let q = 0; q < 200; q++) {
    const v = Math.floor(rng() * vn), i = (v0 + v) * 10, sl = Math.floor(rng() * 12), p = [V1[i], V1[i + 1], V1[i + 2], 1], pal = j => (sl * NB + j) * 16;
    const mv = (o, x) => [0, 1, 2].map(r => PAL[o + r] * x[0] + PAL[o + 4 + r] * x[1] + PAL[o + 8 + r] * x[2] + PAL[o + 12 + r] * x[3]);
    const A = mv(pal(V1[i + 6]), p), B = mv(pal(V1[i + 7]), p), w = V1[i + 8], old = [0, 1, 2].map(c => A[c] * (1 - w) + B[c] * w);
    const three = (SI, SW) => { const o = [0, 0, 0]; for (let j = 0; j < 4; j++) { const q3 = mv(pal(SI[v * 4 + j]), p); for (let c = 0; c < 3; c++)o[c] += SW[v * 4 + j] * q3[c]; } return o; }; // bindMatrix = bindMatrixInverse = I
    const n0 = three(SI0, SW0), n1 = three(SI1, SW1); nS++; for (let c = 0; c < 3; c++) { sk = Math.max(sk, Math.abs(n0[c] - old[c])); skS = Math.max(skS, Math.abs(n1[c] - old[c])); }
  }
}
ok(nS === 1000 && sk < 1e-5, `skinning of ${nS} sample vertices (12 posed people): three formula with the 2-bone weights == old PAL path, max ${sk.toExponential(2)} m`);
ok(idxOK && wsum < 1e-6, `smoothed 4-influence weights: indices ≤ 17, Σw = 1 (max dev ${wsum.toExponential(1)}) · one Laplacian pass moves skinned vertices by ≤ ${(skS * 100).toFixed(1)} cm vs the old 2-bone path (softer shoulders/elbows)`);

if (has3) { // ── 5. 칸 → three 메시 (렌더러 없이: init · prepare · sync) ──
  const T = ctx.THREE3; G.scene = new T.Scene(); G.camera = new T.PerspectiveCamera(50, 16 / 9, .1, 3000); G.camera.position.set(0, 1.6, -3.2); G.camera.lookAt(0, 1.2, 0); G.camera.updateProjectionMatrix();
  const warm = []; G.warm = o => { warm.push(o); return o; }; G.Q = LV[2];
  G.mods.people.init(); G.mods.people.onQuality(G.Q); const R = P3.rend;
  const MSI = P3.data3().MS; ok(!!R && R.slots.length === 128 && MSI.length === 128 && MSI.every(q => q.m.isSkinnedMesh && q.g.isMesh && q.a.isMesh && q.m.parent === R.group && !q.P) && R.slots.every(r => r.mesh === null && r.ms === -1) && R.group.parent === G.scene, 'init: rend · 128 mesh sets (SkinnedMesh + gun Mesh + aux Mesh) under G.scene · slot records free (mesh null) · ' + warm.length + ' warm instances (' + warm.map(w => w.name.slice(12)).join(' ') + ')');
  for (let f = 0; f < 3; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); }
  const E3 = P3.data3(), RS = R.slots, m0 = RS[0].mesh, X = new T.Matrix4(), q = new T.Vector3();
  const vis = RS.slice(0, E3.n).filter(r => r.vis).length, hidden = RS.slice(E3.n).every(r => !r.mesh && !r.vis && r.ms === -1) && E3.MS.every(q => q.P || !q.m.visible && !q.g.visible && !q.a.visible) && RS.slice(0, E3.n).every(r => r.ms >= 0 && E3.MS[r.ms].P === r.P && r.mesh === E3.MS[r.ms].m);
  ok(G.errors.length === 0 && vis > 0 && hidden, `prepare + sync: ${vis}/${E3.n} slots visible (manual sphere cull) · unused slots hidden · errors ${JSON.stringify(G.errors)}`);
  const s0 = 0, inf0 = new Array(NM).fill(0); E3.inf(inf0, s0);
  ok(m0.geometry === E3.PG[RS[0].hl * 2 + RS[0].fe] && m0.morphTargetInfluences.every((v, i) => Math.abs(v - inf0[i]) < 1e-7) && m0.userData.mask === E3.msk(s0) && m0.bindMatrix.equals(new T.Matrix4()),
    `slot 0 (${RS[0].kind}, head LOD ${RS[0].hl}): combo geometry · morph influences [${inf0.map(v => +v.toFixed(3)).join(',')}] · mask ${m0.userData.mask} · bindMatrix = I`);
  m0.skeleton.update(); let bm = 0; for (let k = 0; k < 288; k++)bm = Math.max(bm, Math.abs(m0.skeleton.boneMatrices[k] - PAL[k]));
  const g1 = RS.find(r => r.gun && r.gun.visible), gm = g1 && g1.gun.matrixWorld.elements.every((v, k) => Math.abs(v - PAL[(g1.slot * NB + 17) * 16 + k]) < 1e-7);
  R.bone(P3.list[0], 0, X); q.setFromMatrixPosition(X); const j0 = P3.list[0]._j;
  ok(bm < 1e-7 && gm && Math.hypot(q.x - j0[0], q.y - j0[1], q.z - j0[2]) < 1e-5 && R.bone(P3.fp, 17, X) === X, `skeleton.update copies PAL rows 0..17 · gun matrixWorld = PAL 17 · bone(P,0) = pelvis world (${q.toArray().map(v => v.toFixed(3))}) · bone(fp,17)`);
  const fpr = RS[E3.n - 1], prr = RS[E3.n - 2];
  ok(fpr.fp === 1 && fpr.mesh.visible && fpr.mesh.material.side === T.DoubleSide && !!fpr.mesh.material.vertexNode && !fpr.mesh.castShadow && fpr.mesh.userData.mask === E3.msk(E3.n - 1) && (fpr.mesh.userData.mask & PART.torso) === 0 && prr.kind === 'prop' && !prr.mesh.visible && prr.gun.visible,
    'first person: DoubleSide · vertexNode (depth compression) · no shadow · mask hides torso/head/legs · floor prop = weapon mesh only');
  R.gunFn = () => true; R.maskFn = (P, r, k) => k & ~PART.plate; G.mods.people.prepare(); ok(RS.every(r => !r.gun || !r.gun.visible) && (RS[0].mesh.userData.mask & PART.plate) === 0, 'hooks: rend.gunFn hides the loft gun · rend.maskFn clears part bits'); R.gunFn = R.maskFn = null;
  ok(['body+head0', 'body+head2f', 'nk', 'nkf', 'scope', 'knife', 'radio', 'k2c1', 'k2c1:lod', 'akm'].every(k => R.geo(k) && R.geo(k).isBufferGeometry) && R.geo('nkf') === E3.PG[3] && R.geo('nope') === null && R.geo('rok') === E3.PG[2] && R.geo('rok', 1) === E3.PG[0] && R.geo('nkf', 1) === E3.PG[1] && R.geo('k2c1', 1) === R.geo('k2c1:lod') && R.geo('k2c1', 1) !== R.geo('k2c1') && R.geo('k2c1', 0) === R.geo('k2c1'), 'rend.geo(name) and geo(kind, lo) / geo(gunId, lo): person combos (lo → body+head0), kinds, weapon bundles');
  { // lod 1 = 먼 사람만 (등급 ≤ 4 · 40 m 밖) — 화면 크기 머리 LOD 0 은 lod 0 그대로
    G.Q = { level: 2, tier: 4, peopleShadowM: 25 }; const far = P3.list[3], fp0 = far.p.slice(); far.p = [0, 0, 70]; for (let f = 0; f < 2; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); }
    const rs = R.slots.slice(0, P3.data3().n).filter(r => !r.fp && r.kind !== 'prop'), rf = rs.find(r => r.P === far), near0 = rs.filter(r => r !== rf && r.hl === 0);
    const okT4 = rf && rf.lod === 1 && rf.hl === 0 && near0.length > 0 && near0.every(r => r.lod === 0 && r.d < 40) && rs.filter(r => r !== rf).every(r => r.lod === 0); const fd = rf ? rf.d.toFixed(0) : '?', fl = rf ? rf.lod : '?';
    G.Q = LV[2]; for (let f = 0; f < 2; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); } const okT7 = R.slots.slice(0, P3.data3().n).every(r => r.lod === 0);
    far.p = fp0; for (let f = 0; f < 2; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); }
    ok(okT4 && okT7, `slot lod: 1 only beyond 40 m on tier ≤ 4 (far person d ${fd} m → lod ${fl}) · ${near0.length} near people with head LOD 0 keep lod 0 · tier 7: all lod 0`);
  }
  { // 메시 묶음은 주인을 따라감 (앞 사람이 빠져 칸이 밀려도) · 새 주인 / 다시 보임 → 이전 뼈 행렬 = 지금
    const rsN = () => R.slots.slice(0, P3.data3().n), before = new Map(rsN().map(r => [r.P, r.mesh])), gb = new Map(rsN().map(r => [r.P, r.gun])), P0 = P3.list[0];
    P0.vis = false; G.time += 1 / 30; G.frame++; G.mods.people.prepare(); const E5 = P3.data3(), rs1 = rsN();
    const kept = rs1.every(r => before.get(r.P) === r.mesh && gb.get(r.P) === r.gun) && rs1[0].P === P3.list[1] && rs1[0].mesh === before.get(P3.list[1]);
    const freed = E5.MS.find(q => q.m === before.get(P0)), hid = freed && !freed.P && !freed.m.visible && !freed.g.visible && !freed.a.visible;
    let skOK = true; for (const r of rs1) if (r.mesh.visible) { const sk2 = r.mesh.skeleton; sk2.update(); for (let k = 0; k < 288; k++) if (Math.abs(sk2.boneMatrices[k] - PAL[r.slot * NB * 16 + k]) > 1e-7) { skOK = false; break; } }
    const pv = []; for (const r of rs1) if (r.mesh.visible) pv.push([r, r.mesh.skeleton.boneMatrices.slice()]); for (const [r] of pv) for (let k = 0; k < 288; k++) r.mesh.skeleton.boneMatrices[k] = -7;
    P0.vis = true; G.time += 1 / 30; G.frame++; G.mods.people.prepare(); const r0 = R.slots[0], rs2 = rsN();
    let reset = r0.P === P0 && r0.mesh && r0.mesh.visible; if (reset) for (let k = 0; k < 288; k++) if (Math.abs(r0.mesh.skeleton.boneMatrices[k] - PAL[k]) > 1e-7) { reset = false; break; }
    const others = rs2.filter(r => r.P !== P0).every(r => before.get(r.P) === r.mesh) && pv.filter(([r]) => r.P !== P0 && r.mesh.visible).every(([r]) => r.mesh.skeleton.boneMatrices[0] === -7);
    ok(kept && hid && skOK && reset && others, `mesh sets follow their owner: hiding person 0 shifts ${rs1.length} slots but every person keeps its SkinnedMesh + gun (TRAA previous bones / matrix stay its own) · freed set hidden · skeleton.update reads the owner's current slot · a new owner's previous bones = current (no ghost), the others are untouched`);
  }
  { // pmat3 가 사람 init 뒤에 옴 → onQuality 에서 재질을 다시 만듦 (예열 메시는 다시 씀)
    const made = {}, n0 = warm.length, w0 = P3.data3().WM.size + P3.data3().WF.length; G.pmat3 = { make: (k, o) => made[k + o.fp + o.lod] || (made[k + o.fp + o.lod] = Object.assign(new T.MeshStandardNodeMaterial(), { name: 'pm3:' + k + o.fp + o.lod })) };
    G.mods.people.onQuality(G.Q); const n1 = warm.length; G.mods.people.onQuality(G.Q); const n2 = warm.length; G.time += 1 / 30; G.frame++; G.mods.people.prepare();
    const E6 = P3.data3(), wl = [...E6.WM.values(), ...E6.WF], pm3 = m => m && /^pm3:/.test(m.name);
    const okM = wl.every(w => pm3(w.material)) && E6.WM.size === 36 && R.slots.some(r => r.mesh && r.mesh.visible) && R.slots.filter(r => r.mesh && r.vis).every(r => (!r.mesh.visible || pm3(r.mesh.material)) && (!r.gun.visible || pm3(r.gun.material))) && [...E6.WM.keys()].every(m => m.positionNode === P3.posNode(/^pm3:prop/.test(m.name) ? 'prop' : 'rok'));
    ok(okM && n1 - n0 === 36 - w0 && n2 === n1, `late G.pmat3: onQuality re-makes every material (36 kind × fp × lod variants, positionNode set) · slot meshes switch to them · ${n1 - n0} new warm instances (${w0} re-used) · a second onQuality adds none`);
    delete G.pmat3; G.mods.people.onQuality(G.Q); G.time += 1 / 30; G.frame++; G.mods.people.prepare(); ok(R.slots.filter(r => r.mesh && r.mesh.visible).every(r => /^people:fb-/.test(r.mesh.material.name)) && [...P3.data3().WM.keys()].every(m => /^people:fb-/.test(m.name)) && warm.length === n2, 'G.pmat3 removed → back to the fallback materials without new warm instances');
  }
  const pn = P3.posNode('rok'), pw = P3.posNode('prop'); ok(pn && pn.isNode && pw && pw.isNode && pn !== pw && P3.fpNode && P3.fpNode.isNode, 'TSL nodes: posNode(person) · posNode(prop) (mask + gx) · fpNode');
  const nObj = (() => { let c = 0; G.scene.traverse(() => c++); return c; })(); for (let f = 0; f < 20; f++) { G.time += 1 / 30; G.frame++; G.mods.people.prepare(); } let c2 = 0; G.scene.traverse(() => c2++);
  ok(c2 === nObj && G.errors.length === 0, `no Object3D created per frame (${nObj} objects before and after 20 frames)`);
}
console.log(fails ? `FAIL verify_people3 (${fails})` : 'PASS verify_people3');
process.exit(fails ? 1 : 0);
