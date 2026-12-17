'use strict';
{ /* ═══ TKW MAP — 제 3차 한국전쟁: 밤의 북한군 기지 (통일된 한반도의 북쪽 산골) ═══
     울타리(남쪽 정문 · 서쪽 뚫린 구멍) · 감시탑 4 (탐조등) · 막사 2 · 지휘소(정보실 · 통신실 · 고선옥 집무실) · 헬기장 · 차량 정비장 · 지휘 천막 · 창고 · 숲
     그리기: 자기 셰이더 하나 (정적 메시 1개 · 밤 조명: 가로등 · 실내등(방마다 따로 — 벽을 뚫지 않음) · 탐조등 4 · 달빛) + 탐조등 빛기둥 (더하기 혼합)
     충돌 · 광선: 축 정렬 상자 목록 (벽 · 차량 · 상자 · 나무) — 플레이어 · 북한군 시야 · G.arms 총탄이 같은 것을 씀
     G.tkwMap = { on, solid(o,d,max) → t, collide(p,r) → p, ground(x,z) → y, zone(p), light(p) → 밝기, spots, items, nav, … } */
  const { sin, cos, abs, min, max, hypot, atan2, PI, sqrt, floor, exp } = Math;
  const cl = G.clamp, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = G.rng(5150), rnd = () => rng();
  const M = G.tkwMap = { on: false, alarm: 0, spots: [], lamps: [], items: [], boxes: [], trees: [], nav: [] };

  /* ── 지형: 기지 둘레 120 m 는 평평 · 그 밖은 구릉 → 먼 산 ── */
  const gh = (x, z) => {
    const r = hypot(x, z); if (r < 118) return 0;
    const k = ss(118, 260, r);
    return k * (9 + 7 * sin(x * .013 + 1) * cos(z * .011) + 4 * sin(x * .031 + z * .027)) + ss(260, 1600, r) * (160 + 90 * sin(atan2(z, x) * 3 + 1) + 50 * sin(atan2(z, x) * 7));
  };
  M.ground = (x, z) => gh(x, z);

  /* ── 배치 (단위 m · +Z 북쪽 · 기지 중심 0,0) ── */
  const FX = 60, FZ = 45, FH = 3.2; // 울타리 반폭 · 반길이 · 높이
  const HOLE = [-30, -27]; // 서쪽 울타리에 뚫린 구멍 (z 범위)
  const GATE = 6; // 남쪽 정문 반폭 (닫혀 있음 · 철망 판 3 m 단위에 맞춤)
  M.FENCE = { x: FX, z: FZ, hole: HOLE };
  M.START = { p: [-92, 0, -40], yaw: 1.2 }; // 남서쪽 숲 (국정원 요원이 들어오는 곳)
  M.HOLE = [-60, 0, -28.5];
  M.EXTRACT = [-88, 0, 8]; // 북서쪽 숲속 빈터 = 탈출 지점
  M.HELI = { p: [38, 0, 28], yaw: -PI / 2 }; // 헬기장 (헬기는 기수를 서쪽으로)
  M.HQ = { x0: -12, z0: 14, x1: 12, z1: 28 };
  M.OFFICE = [8, 0, 24]; // 고선옥 집무실
  M.TOWERS = [[-56, -41], [56, -41], [-56, 41], [56, 41]];
  // 도로 (아스팔트) · 연병장 · 헬기장 — 셰이더 지면과 같은 값
  const ROADS = [[-3.5, -75, 3.5, 12.5], [-54, 8, 54, 12.5], [-54, -22, 54, -18], [14, -18, 19, 8]];
  const PARADE = [-14, -14, 14, 4];
  // 실내 구역 (조명이 방 밖으로 새지 않게): 1 막사 · 2 지휘소 · 3 정문 초소
  const ZONES = [[-49.8, 18.2, -22.2, 26.8], [-11.8, 14.2, 11.8, 27.8], [6.2, -43.3, 9.3, -40.7], [0, 0, 0, 0]], ZH = [3.49, 3.79, 2.79, 0]; // ZH 구역 천장 높이 (지붕 윗면은 바깥)

  /* ── 메시 만들기 (꼭짓점 40 B: 위치 3 · 법선 3 · 색 3 (특수 재질은 uv) · 재질 1) ── */
  let V = [], X = [], nv = 0, PV = [], pc = 0; // PV: piece index per vertex (render only: which kit piece made it → replaced by a Blender asset when one is loaded)
  const PCS = [{ k: 'misc' }], pce = (k, o, fn) => { const pv = pc; PCS.push(Object.assign({ k }, o)); pc = PCS.length - 1; fn(); pc = pv; }; // render-only bookkeeping (no effect on S / LOS / nav / lamps)
  const S = M.boxes, LOS = []; // S: 충돌 상자 [x0,y0,z0,x1,y1,z1] (사람이 못 지나감 · 시야도 막음) · LOS: 시야만 막는 것 (나무 잎)
  const vt = (p, n, c, m) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m); PV.push(pc); return nv++; };
  const quad = (a, b, c, d, n, col, m, uv) => {
    const i = vt(a, n, uv ? uv[0] : col, m); vt(b, n, uv ? uv[1] : col, m); vt(c, n, uv ? uv[2] : col, m); vt(d, n, uv ? uv[3] : col, m);
    X.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const box = (x0, y0, z0, x1, y1, z1, col, m, o = {}) => { // o.solid false · o.los (시야만) · o.nb 바닥 면 없음 · o.top 윗면 색/재질
    quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], col, m);
    quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], col, m);
    quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], o.tc || col, o.tm != null ? o.tm : m);
    if (!o.nb) quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0], col, m);
    quad([x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [0, 0, 1], col, m);
    quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1], col, m);
    if (o.solid !== false) S.push([min(x0, x1), y0, min(z0, z1), max(x0, x1), y1, max(z0, z1)]);
    else if (o.los) LOS.push([min(x0, x1), y0, min(z0, z1), max(x0, x1), y1, max(z0, z1)]);
  };
  const cyl = (x, z, y0, y1, r, n, col, m, cap = 1, r1 = r) => {
    for (let k = 0; k < n; k++) {
      const a0 = k / n * 2 * PI, a1 = (k + 1) / n * 2 * PI, c0 = cos(a0), s0 = sin(a0), c1 = cos(a1), s1 = sin(a1), am = (a0 + a1) / 2;
      quad([x + c0 * r, y0, z + s0 * r], [x + c0 * r1, y1, z + s0 * r1], [x + c1 * r1, y1, z + s1 * r1], [x + c1 * r, y0, z + s1 * r], [cos(am), (r - r1) / (y1 - y0), sin(am)], col, m);
      if (cap && r1 > 0) { const i = vt([x, y1, z], [0, 1, 0], col, m); vt([x + c0 * r1, y1, z + s0 * r1], [0, 1, 0], col, m); vt([x + c1 * r1, y1, z + s1 * r1], [0, 1, 0], col, m); X.push(i, i + 1, i + 2); }
    }
  };
  // 돌린 묶음: fn 으로 원점에 만든 뒤 yaw 만큼 돌려 (x,z) 로 옮김 (충돌 상자도 — 90° 단위면 정확)
  const grp = (x, z, yaw, fn) => {
    const v0 = V.length, s0 = S.length, l0 = LOS.length, c = cos(yaw), s = sin(yaw);
    fn();
    for (let i = v0; i < V.length; i += 10) {
      const px = V[i], pz = V[i + 2], nx = V[i + 3], nz = V[i + 5];
      V[i] = x + px * c + pz * s; V[i + 2] = z - px * s + pz * c; V[i + 3] = nx * c + nz * s; V[i + 5] = -nx * s + nz * c;
    }
    for (const L of [[S, s0], [LOS, l0]]) for (let i = L[1]; i < L[0].length; i++) {
      const b = L[0][i], P = [[b[0], b[2]], [b[3], b[2]], [b[0], b[5]], [b[3], b[5]]].map(([px, pz]) => [x + px * c + pz * s, z - px * s + pz * c]);
      L[0][i] = [min(...P.map(q => q[0])), b[1], min(...P.map(q => q[1])), max(...P.map(q => q[0])), b[4], max(...P.map(q => q[1]))];
    }
  };

  /* 색 */
  const C = {
    con: [.42, .41, .39], conD: [.3, .3, .29], wood: [.36, .25, .15], woodD: [.22, .15, .09], met: [.3, .31, .3], ol: [.2, .22, .13], olD: [.13, .14, .09],
    roof: [.26, .25, .24], rust: [.33, .22, .15], white: [.7, .7, .66], red: [.45, .05, .04], sand: [.42, .37, .26], blk: [.05, .05, .055],
    win: [1.4, .9, .45], winC: [.6, .85, 1.2], winD: [.03, .04, .06], lino: [.28, .27, .22], wall: [.55, .52, .45], navy: [.08, .1, .14],
  };

  /* ── 벽 (축 정렬, 문 구멍 · 창) ── 벽 한 줄: a→b (x 또는 z 방향) · 두께 th · 문 [가운데, 폭] · 창 [가운데, 폭, 켜짐] */
  function wall(ax, az, bx, bz, h, th, col, m, doors = [], wins = [], wc = C.win) {
    const alongX = abs(bz - az) < 1e-6, a = alongX ? min(ax, bx) : min(az, bz), b = alongX ? max(ax, bx) : max(az, bz), c0 = alongX ? az : ax;
    const seg = (u0, u1, y0, y1) => { if (u1 - u0 < .01) return; alongX ? box(u0, y0, c0 - th / 2, u1, y1, c0 + th / 2, col, m) : box(c0 - th / 2, y0, u0, c0 + th / 2, y1, u1, col, m); };
    const ds = doors.map(d => [d[0] - d[1] / 2, d[0] + d[1] / 2]).sort((p, q) => p[0] - q[0]);
    let u = a; for (const [d0, d1] of ds) { seg(u, d0, 0, h); seg(d0, d1, 2.25, h); u = d1; } seg(u, b, 0, h);
    for (const [wcn, ww, on] of wins) { // 창: 벽 양면에 얇은 판 (켜진 창 = 빛 · 꺼진 창 = 검푸른 유리)
      const u0 = wcn - ww / 2, u1 = wcn + ww / 2, y0 = 1.05, y1 = 2.05, e = th / 2 + .012, col2 = on ? wc : C.winD, m2 = on ? 5 : 14;
      for (const sd of [-1, 1]) {
        const k = c0 + sd * e;
        if (alongX) quad([u0, y0, k], [u0, y1, k], [u1, y1, k], [u1, y0, k], [0, 0, sd], col2, m2);
        else quad([k, y0, u0], [k, y1, u0], [k, y1, u1], [k, y0, u1], [sd, 0, 0], col2, m2);
      }
    }
  }
  // 건물: 바깥 벽 4 · 지붕 · 천장 · 바닥 — o.doors {s,n,e,w: [[가운데, 폭]]} · o.wins 같은 꼴 [가운데, 폭, 켜짐] · o.hollow 실내 있음
  function bld(x0, z0, x1, z1, h, o = {}) {
    const th = .25, col = o.col || C.con, m = o.m != null ? o.m : 1, D = o.doors || {}, W = o.wins || {};
    wall(x0, z0, x1, z0, h, th, col, m, D.s, W.s, o.wc); wall(x0, z1, x1, z1, h, th, col, m, D.n, W.n, o.wc);
    wall(x0, z0, x0, z1, h, th, col, m, D.w, W.w, o.wc); wall(x1, z0, x1, z1, h, th, col, m, D.e, W.e, o.wc);
    if (!o.hollow) { S.push([x0, 0, z0, x1, h, z1]); } // 속이 찬 건물: 통째로 막음
    // 지붕 (처마) · 천장
    box(x0 - .35, h, z0 - .35, x1 + .35, h + .22, z1 + .35, o.rc || C.roof, o.rm != null ? o.rm : 2, { solid: false });
    if (o.hollow) {
      quad([x0, h - .02, z0], [x1, h - .02, z0], [x1, h - .02, z1], [x0, h - .02, z1], [0, -1, 0], C.wall, 13);
      quad([x0, .015, z0], [x0, .015, z1], [x1, .015, z1], [x1, .015, z0], [0, 1, 0], C.lino, 12);
    }
  }
  const lampPost = (x, z, o = {}) => { // 가로등: 기둥 + 등 (빛은 M.lamps)
    const h = o.h || 6;
    pce(h === 4 ? 'lamp4' : 'lamp6', { x, z, yaw: 0 }, () => {
      cyl(x, z, 0, h, .07, 6, C.met, 4, 0);
      box(x - .1, h - .05, z - .1, x + .55, h + .05, z + .1, C.met, 4, { solid: false });
      box(x + .3, h - .14, z - .14, x + .62, h - .05, z + .14, [7, 4.4, 2.1], 9, { solid: false });
    });
    S.push([x - .12, 0, z - .12, x + .12, h, z + .12]);
    M.lamps.push({ p: [x + .46, h - .3, z], c: o.c || [1, .62, .3], I: o.I || 2, r: o.r || 18, zn: 0 });
  };
  const inLamp = (x, y, z, zn, I = 1.5, r = 9, c = [1, .82, .58]) => { // 실내등: 천장 등 + 빛
    box(x - .45, y - .06, z - .12, x + .45, y, z + .12, [6, 5.2, 4], 9, { solid: false });
    M.lamps.push({ p: [x, y - .25, z], c, I, r, zn });
  };
  const crate = (x, z, s = 1.2, h = s, yaw = 0) => pce(h === 2.4 && s === 1.2 ? 'crate_tall' : 'crate', { x, z, yaw, s }, () => grp(x, z, yaw, () => { box(-s / 2, 0, -s / 2, s / 2, h, s / 2, C.wood, 3); box(-s / 2 - .01, h * .45, -s / 2 - .01, s / 2 + .01, h * .55, s / 2 + .01, C.woodD, 3, { solid: false }); }));
  const sandbags = (x, z, len, yaw = 0, h = 1.05) => pce('sandbags', { x, z, yaw, len }, () => grp(x, z, yaw, () => {
    for (let r = 0; r < 3; r++) for (let k = 0; k < len / .6; k++) {
      const u = -len / 2 + k * .6 + (r % 2) * .3; if (u + .58 > len / 2 + .01) continue;
      box(u, r * .35, -.32, u + .58, r * .35 + .34, .32, C.sand, 11, { solid: false });
    }
    S.push([-len / 2, 0, -.32, len / 2, h, .32]);
  }));
  const drum = (x, z, c = C.ol) => { pce(c === C.rust ? 'drum_rust' : 'drum', { x, z, yaw: 0 }, () => cyl(x, z, 0, .9, .3, 10, c, 4)); S.push([x - .3, 0, z - .3, x + .3, .9, z + .3]); };
  const truck = (x, z, yaw, cargo = 1) => grp(x, z, yaw, () => { // 군용 트럭 (길이 7 m · z 가 앞)
    box(-1.15, .55, 1.4, 1.15, 2.4, 3.4, C.ol, 4); // 운전석
    quad([-1.0, 1.6, 3.415], [-1.0, 2.25, 3.415], [1.0, 2.25, 3.415], [1.0, 1.6, 3.415], [0, 0, 1], C.winD, 14);
    box(-1.2, .55, -3.6, 1.2, 1.2, 1.3, C.olD, 4); // 짐칸 바닥
    if (cargo) box(-1.2, 1.2, -3.6, 1.2, 3.0, 1.3, [.25, .26, .16], 8); // 짐칸 덮개 (천)
    for (const zz of [2.6, -1.6, -2.9]) for (const sx of [-1, 1]) box(sx * 1.25 - .15, 0, zz - .48, sx * 1.25 + .15, .96, zz + .48, C.blk, 4, { solid: false });
    S.push([-1.3, 0, -3.6, 1.3, 3, 3.4]);
  });
  const jeep = (x, z, yaw) => grp(x, z, yaw, () => {
    box(-.85, .45, -1.9, .85, 1.25, 1.9, C.ol, 4); box(-.8, 1.25, -1.4, .8, 1.75, .4, C.olD, 8);
    quad([-.75, 1.3, .43], [-.75, 1.7, .43], [.75, 1.7, .43], [.75, 1.3, .43], [0, 0, 1], C.winD, 14);
    for (const zz of [1.3, -1.3]) for (const sx of [-1, 1]) box(sx * .9 - .14, 0, zz - .36, sx * .9 + .14, .72, zz + .36, C.blk, 4, { solid: false });
    S.push([-1, 0, -1.9, 1, 1.75, 1.9]);
  });

  /* ── 장면 만들기 ── */
  function build() {
    V = []; X = []; nv = 0; PV = []; PCS.length = 1; pc = 0; S.length = 0; LOS.length = 0; M.lamps.length = 0; M.trees.length = 0; M.items.length = 0;
    // 지면: 극좌표 격자 (가운데 촘촘 · 3 km)
    {
      const NR = 96, NA = 144, R0 = 2800, rr = j => j === 0 ? 0 : R0 * (j / NR) ** 2.15, base = nv, pv = pc; PCS.push({ k: 'terrain' }); pc = PCS.length - 1;
      for (let j = 0; j <= NR; j++) for (let a = 0; a < NA; a++) {
        const r = rr(j), an = a / NA * 2 * PI, x = cos(an) * r, z = sin(an) * r, e = max(.5, r * .01);
        const n = [gh(x - e, z) - gh(x + e, z), 2 * e, gh(x, z - e) - gh(x, z + e)], L = hypot(...n);
        vt([x, gh(x, z), z], [n[0] / L, n[1] / L, n[2] / L], [1, 1, 1], 0);
      }
      for (let j = 0; j < NR; j++) for (let a = 0; a < NA; a++) { const a1 = (a + 1) % NA, i0 = base + j * NA; X.push(i0 + a, i0 + NA + a, i0 + NA + a1, i0 + a, i0 + NA + a1, i0 + a1); }
      pc = pv;
    }
    // 울타리: 기둥 3 m 마다 · 철망 · 윗단 철조망 받침 (서쪽 구멍 · 남쪽 정문)
    {
      const post = (x, z, yaw) => pce('post', { x, z, yaw }, () => box(x - .06, 0, z - .06, x + .06, FH + .45, z + .06, C.met, 4, { solid: false }));
      const run = (ax, az, bx, bz, gaps) => { // 한 변: 철망 판 (구멍은 비움)
        const L = hypot(bx - ax, bz - az), n = Math.ceil(L / 3), dx = (bx - ax) / n, dz = (bz - az) / n, nrm = [-(bz - az) / L, 0, (bx - ax) / L];
        const yw = atan2(nrm[0], nrm[2]); for (let k = 0; k <= n; k++) post(ax + dx * k, az + dz * k, yw);
        for (let k = 0; k < n; k++) {
          const x0 = ax + dx * k, z0 = az + dz * k, x1 = x0 + dx, z1 = z0 + dz, u0 = abs(bx - ax) > 0 ? x0 : z0, u1 = abs(bx - ax) > 0 ? x1 : z1;
          if (gaps.some(g => min(u0, u1) < g[1] - .01 && max(u0, u1) > g[0] + .01)) continue;
          pce('panel', { x: (x0 + x1) / 2, z: (z0 + z1) / 2, yaw: yw }, () => {
            quad([x0, .05, z0], [x0, FH, z0], [x1, FH, z1], [x1, .05, z1], nrm, [.5, .52, .5], 6);
            quad([x0, FH, z0], [x0 + nrm[0] * .35, FH + .4, z0 + nrm[2] * .35], [x1 + nrm[0] * .35, FH + .4, z1 + nrm[2] * .35], [x1, FH, z1], [nrm[0], .7, nrm[2]], [.45, .45, .45], 6);
          });
        }
      };
      run(-FX, FZ, FX, FZ, []); run(FX, -FZ, FX, FZ, []); run(-FX, -FZ, -FX, FZ, [HOLE]); run(-FX, -FZ, FX, -FZ, [[-GATE, GATE]]);
      // 충돌: 변마다 얇은 상자 (구멍 제외)
      S.push([-FX - .1, 0, FZ - .1, FX + .1, FH + .4, FZ + .1], [FX - .1, 0, -FZ - .1, FX + .1, FH + .4, FZ + .1]);
      S.push([-FX - .1, 0, -FZ - .1, -FX + .1, FH + .4, HOLE[0]], [-FX - .1, 0, HOLE[1], -FX + .1, FH + .4, FZ + .1]);
      S.push([-FX - .1, 0, -FZ - .1, -GATE, FH + .4, -FZ + .1], [GATE, 0, -FZ - .1, FX + .1, FH + .4, -FZ + .1]);
      // 정문: 닫힌 철문 두 짝 + 차단기
      pce('gate', { x: 0, z: -FZ, yaw: 0 }, () => {
        for (const sd of [-1, 1]) { quad([0, .05, -FZ], [0, FH - .3, -FZ], [sd * GATE, FH - .3, -FZ], [sd * GATE, .05, -FZ], [0, 0, 1], [.55, .57, .55], 6); box(sd * GATE - .15, 0, -FZ - .15, sd * GATE + .15, FH + .2, -FZ + .15, C.conD, 1); }
        box(-GATE, FH - .35, -FZ - .05, GATE, FH - .25, -FZ + .05, C.met, 4, { solid: false });
      });
      S.push([-GATE, 0, -FZ - .1, GATE, FH, -FZ + .1]);
      pce('barrier', { x: 0, z: -FZ + 2.26, yaw: 0 }, () => box(-3.6, .95, -FZ + 2.2, 3.6, 1.08, -FZ + 2.32, C.red, 4, { solid: false })); // 차단기 (빨강)
      // 뚫린 구멍: 찢어져 말린 철망 자국
      pce('torn', { x: -FX, z: (HOLE[0] + HOLE[1]) / 2, yaw: -PI / 2 }, () => quad([-FX, .05, HOLE[0]], [-FX + .4, 1.1, HOLE[0] + .5], [-FX + .3, 2.0, HOLE[0] + .2], [-FX, FH, HOLE[0]], [1, 0, 0], [.5, .52, .5], 6));
    }
    // 감시탑 4: 다리 · 발판(6 m) · 난간 · 지붕 · 탐조등
    for (const [tx, tz] of M.TOWERS) {
      const sx = tx > 0 ? -1 : 1, sz = tz > 0 ? -1 : 1, pv = pc; PCS.push({ k: 'tower', x: tx, z: tz, yaw: tx < 0 ? (tz < 0 ? 0 : PI / 2) : (tz < 0 ? -PI / 2 : PI), i: M.spots.length }); pc = PCS.length - 1;
      for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(tx + a * 1.3, tz + b * 1.3, 0, 6, .1, 6, C.woodD, 3, 0, .08);
      box(tx - 1.7, 6, tz - 1.7, tx + 1.7, 6.18, tz + 1.7, C.wood, 3);
      for (const [a, b, c, d] of [[-1.7, -1.7, 1.7, -1.6], [-1.7, 1.6, 1.7, 1.7], [-1.7, -1.7, -1.6, 1.7], [1.6, -1.7, 1.7, 1.7]]) box(tx + a, 6.18, tz + b, tx + c, 7.15, tz + d, C.wood, 3, { solid: false });
      for (const a of [-1, 1]) for (const b of [-1, 1]) box(tx + a * 1.6 - .05, 6.18, tz + b * 1.6 - .05, tx + a * 1.6 + .05, 8.5, tz + b * 1.6 + .05, C.woodD, 3, { solid: false });
      box(tx - 2, 8.5, tz - 2, tx + 2, 8.7, tz + 2, C.rust, 2, { solid: false });
      cyl(tx + sx * 1.1, tz + sz * 1.1, 7.15, 7.5, .09, 6, C.met, 4, 0);
      S.push([tx - 1.45, 0, tz - 1.45, tx + 1.45, 6, tz + 1.45]); // 다리 사이만 막음 (발판 밑까지) — 발판 위 보초의 눈 · 몸이 상자 안에 들지 않게 (안에서 쏜 광선은 늘 막힘)
      for (let k = 0; k < 6; k++) box(tx - .2, k * 1 + .5, tz + sz * 1.35 - .04, tx + .2, k * 1 + .56, tz + sz * 1.35 + .04, C.woodD, 3, { solid: false }); // 사다리 (장식)
      pc = pv;
      M.spots.push({ o: [tx + sx * 1.1, 7.75, tz + sz * 1.1], base: atan2(-tx, -tz), yaw: atan2(-tx, -tz), pit: -.32, I: 15, cs: cos(.11), dir: [0, -1, 0], hit: [tx, 0, tz], on: 1, t: rnd() * 9 });
    }
    // 막사 1 (안에 들어갈 수 있음 · 정보 4번) · 막사 2 (닫힘)
    {
      const w = (n, on) => Array.from({ length: n }, (_, k) => [-47.5 + k * 3.5, 1.3, on(k)]);
      bld(-50, 18, -22, 27, 3.5, { hollow: 1, doors: { s: [[-36, 1.5]] }, wins: { s: w(8, k => k !== 4 && k % 3 !== 1).map(q => [q[0], q[1], q[2]]).filter(q => abs(q[0] + 36) > 1.5), n: w(8, k => k % 2 === 0) } });
      for (let k = 0; k < 6; k++) { // 2층 침대
        for (const zz of [19, 24.8]) { const x = -47.5 + k * 4.2; if (abs(x + 36) < 2.4) continue; box(x - .5, .35, zz, x + .5, .55, zz + 2, C.olD, 4); box(x - .5, 1.5, zz, x + .5, 1.7, zz + 2, C.olD, 4, { solid: false }); for (const a of [-1, 1]) for (const b of [0, 2]) box(x + a * .48 - .03, 0, zz + b - .03, x + a * .48 + .03, 1.75, zz + b + .03, C.met, 4, { solid: false }); }
      }
      box(-37.4, 0, 21.6, -34.6, .78, 23.4, C.wood, 3); // 탁자
      inLamp(-43, 3.48, 22.5, 1); inLamp(-29, 3.48, 22.5, 1);
      bld(-50, -10, -22, -1, 3.5, { wins: { n: w(8, k => k % 3 !== 2), s: w(8, k => k % 2 === 1) } });
      box(-36.7, 0, -10.2, -35.3, 2.2, -10.1, C.woodD, 3, { solid: false });
    }
    // 지휘소: 복도(남) · 정보실(서) · 통신실(가운데) · 고선옥 집무실(동)
    {
      const H0 = M.HQ, h = 3.8, wn = (a, b) => [a, 1.4, b];
      bld(H0.x0, H0.z0, H0.x1, H0.z1, h, { hollow: 1, col: [.47, .45, .4], doors: { s: [[0, 1.6]], e: [[16.6, 1.4]], w: [[16.6, 1.4]] },
        wins: { s: [wn(-8, 1), wn(-4, 0), wn(4, 1), wn(8, 1)], n: [wn(-8, 1), wn(0, 1), wn(8, 1)], w: [wn(23.5, 1)], e: [wn(23.5, 1)] } });
      const iw = [.6, .58, .52];
      wall(H0.x0, 19.5, H0.x1, 19.5, h - .02, .16, iw, 1, [[-8, 1.2], [0, 1.2], [8, 1.2]]);
      wall(-4, 19.5, -4, H0.z1, h - .02, .16, iw, 1); wall(4, 19.5, 4, H0.z1, h - .02, .16, iw, 1);
      inLamp(-6, 3.75, 16.8, 2, 1.4); inLamp(6, 3.75, 16.8, 2, 1.4); inLamp(-8, 3.75, 23.8, 2); inLamp(0, 3.75, 23.8, 2, 1.4, 9, [.75, .9, 1]); inLamp(8, 3.75, 23.8, 2, 1.5, 9, [1, .75, .5]);
      // 정보실: 큰 탁자 · 벽 지도 · 서류장
      box(-9.6, 0, 22.8, -6.4, .8, 25, C.wood, 3);
      quad([-11.86, .9, 21], [-11.86, 2.6, 21], [-11.86, 2.6, 26.5], [-11.86, .9, 26.5], [1, 0, 0], [0, 0, 0], 16, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]);
      for (let k = 0; k < 3; k++) box(-11.8, 0, 26.4 - k * .9, -11.2, 1.8, 27.2 - k * .9, C.met, 4);
      // 통신실: 무전 장비 책상 · 장비 선반 (불빛)
      box(-2.8, 0, 26.6, 2.8, .82, 27.7, C.met, 4); box(-2.6, .82, 27.1, -.4, 1.4, 27.6, [.12, .13, .12], 4, { solid: false }); box(.4, .82, 27.1, 2.6, 1.4, 27.6, [.12, .13, .12], 4, { solid: false });
      for (let k = 0; k < 6; k++) box(-2.3 + k * .8, 1.1, 27.09, -2.2 + k * .8, 1.16, 27.1, k % 2 ? [.2, 2.5, .3] : [2.5, .6, .1], 9, { solid: false });
      box(-1, 0, 23.5, 1, .78, 25, C.wood, 3);
      // 집무실 (고선옥): 책상 · 의자 · 후조선 깃발 · 초상 액자
      box(6.6, 0, 24.4, 9.4, .8, 25.6, C.woodD, 3); box(7.6, 0, 26.1, 8.4, 1.1, 26.7, C.blk, 4, { solid: false });
      quad([10, 1.0, 27.86], [10, 2.9, 27.86], [6, 2.9, 27.86], [6, 1.0, 27.86], [0, 0, -1], [0, 0, 0], 10, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]);
      quad([4.09, 1.5, 22.8], [4.09, 2.6, 22.8], [4.09, 2.6, 21.8], [4.09, 1.5, 21.8], [1, 0, 0], [0, 0, 0], 15, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]);
      cyl(11, 26.8, 0, 2.3, .03, 5, C.met, 4); quad([11, 1.3, 26.8], [11, 2.25, 26.8], [11, 2.25, 25.4], [11, 1.3, 25.4], [1, 0, 0], [0, 0, 0], 10, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]);
      // 복도: 의자 · 화분 대신 소화기 · 게시판
      box(-11.2, 0, 14.6, -9.8, .9, 15.2, C.met, 4); box(9.8, 0, 14.6, 11.2, .9, 15.2, C.met, 4);
      // 입구 위 간판 · 모래주머니
      box(-2.6, 2.6, H0.z0 - .2, 2.6, 3.3, H0.z0 - .12, C.red, 4, { solid: false });
      sandbags(-5.2, 11.8, 3.6); sandbags(5.2, 11.8, 3.6);
    }
    // 헬기장: 바닥 표시는 셰이더 · 가장자리 등
    for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI, x = M.HELI.p[0] + cos(a) * 9.2, z = M.HELI.p[2] + sin(a) * 9.2; box(x - .12, 0, z - .12, x + .12, .22, z + .12, k % 2 ? [.2, 3, .4] : [3, 2.2, .3], 9, { solid: false }); }
    // 차량 정비장: 트럭 3 · 지프 2 · 드럼통
    truck(24, -2.5, 0); truck(30, -2.5, 0); truck(36, -2.5, 0, 0); jeep(44, -3, PI / 2); jeep(44, 1.5, PI / 2);
    for (let k = 0; k < 7; k++) drum(47 + (k % 3) * .7, -9 - floor(k / 3) * .7, k % 4 ? C.ol : C.rust);
    pce('generator', { x: 22, z: -9, yaw: 0 }, () => box(20.5, 0, -10.5, 23.5, 2.6, -7.5, C.met, 4)); // 발전기
    // 지휘 천막 (정보 5번): 기둥 4 · 천 지붕 · 탁자
    {
      const tx = 45, tz = -26;
      for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(tx + a * 2.4, tz + b * 2, 0, 2.5, .05, 5, C.met, 4, 0);
      grp(tx, tz, 0, () => {
        quad([-2.7, 2.5, -2.3], [-2.7, 2.5, 2.3], [0, 3.2, 2.3], [0, 3.2, -2.3], [-.25, 1, 0], [.24, .25, .15], 8);
        quad([0, 3.2, -2.3], [0, 3.2, 2.3], [2.7, 2.5, 2.3], [2.7, 2.5, -2.3], [.25, 1, 0], [.24, .25, .15], 8);
      });
      box(tx - 1, 0, tz - .6, tx + 1, .78, tz + .6, C.woodD, 3);
      box(tx + 1.6, 0, tz + 1.3, tx + 2.3, 1.1, tz + 1.8, C.met, 4); // 무전기 상자
      M.lamps.push({ p: [tx, 2.3, tz], c: [1, .78, .5], I: 2, r: 8, zn: 0 });
      box(tx - .15, 2.32, tz - .15, tx + .15, 2.4, tz + .15, [6, 4.5, 3], 9, { solid: false });
    }
    // 창고 2 · 정문 초소
    bld(15, -34, 25, -28, 3.2, { col: C.rust, m: 2, rc: C.rust, wins: {} });
    bld(31, -36, 41, -30, 3.2, { col: [.3, .3, .28], m: 2, wins: {} });
    bld(6, -43.5, 9.5, -40.5, 2.8, { wins: { w: [[-42, 1.4, 1]], n: [[7.75, 1.4, 1]] } });
    inLamp(7.75, 2.75, -42, 3, 1.6, 4);
    // 상자 · 모래주머니 (엄폐물)
    for (const q of [[-50, -34, 1.2], [-48.6, -34.2, 1.2, 2.4], [-44, -23, 1.4], [-42.5, -23.3, 1.1], [-30, -37, 1.3], [-20, -30, 1.2, 2.4], [-20, -28.6, 1.2],
      [10, -24, 1.3], [28, -24.5, 1.2], [29.4, -24.3, 1.2, 2.4], [26, -14, 1.2], [-8, -26, 1.2], [-17, 15, 1.1], [16, 15, 1.2], [-53, 2, 1.2], [52, 14, 1.3], [52, -20, 1.2], [-26, -15, 1.2]])
      crate(q[0], q[1], q[2], q[3] || q[2], (q[0] * 7) % 1.5);
    sandbags(-7, -38, 4.2); sandbags(7, -38, 4.2); sandbags(30, 20, 3.6, PI / 2); sandbags(-56, -20, 3, PI / 2); sandbags(56, 0, 3, PI / 2);
    // 연병장 깃대 + 후조선 깃발
    cyl(0, -2, 0, 11, .08, 8, C.met, 4); quad([0, 8.6, -2], [0, 10.8, -2], [-3.4, 10.8, -2], [-3.4, 8.6, -2], [0, 0, 1], [0, 0, 0], 10, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]);
    box(-1.2, 0, -3.2, 1.2, .3, -.8, C.con, 1);
    // 가로등
    for (const q of [[4.5, -38], [-4.5, -28], [4.5, -16], [-4.5, -4], [4.5, 6], [-6.5, 13.3, { h: 4 }], [6.5, 13.3, { h: 4 }], [-20, 13], [-38, 13], [20, 13], [30, 6], [46, -6], [26, -23.2], [-30, -23.2], [-46, -16], [36, -30],
      [28, 20], [48, 20], [-52, 30], [-5.5, -47.5], [5.5, -47.5]]) lampPost(q[0], q[1], q[2]);
    // 숲 (소나무): 기지 밖 둘레 · 접근로 · 탈출 빈터는 비움
    {
      const clear = (x, z) => (abs(x) < FX + 7 && abs(z) < FZ + 7) || (abs(x) < 9 && z < -40) || hypot(x - M.EXTRACT[0], z - M.EXTRACT[2]) < 9 || hypot(x - M.START.p[0], z - M.START.p[2]) < 5;
      const near = (x, z) => M.trees.some(t => hypot(t[0] - x, t[1] - z) < 2.6);
      for (let k = 0; k < 2200 && M.trees.length < 520; k++) {
        const a = rnd() * 2 * PI, r = 66 + rnd() ** 1.25 * 480, x = cos(a) * r, z = sin(a) * r;
        if (clear(x, z) || r < 140 && near(x, z)) continue;
        const s = .8 + rnd() * .7 + r / 900, y = gh(x, z);
        M.trees.push([x, z, s]);
        pce('tree', { x, z, s, y }, () => {
          cyl(x, z, y - .3, y + 2.2 * s, .18 * s, 5, [.18, .13, .09], 7, 0, .12 * s);
          for (let j = 0; j < 3; j++) cyl(x, z, y + (1.6 + j * 1.9) * s, y + (4.6 + j * 1.9) * s, (2.1 - j * .5) * s, 7, [.07, .1, .06], 7, 0, 0);
        });
        if (r < 160) { S.push([x - .25 * s, y, z - .25 * s, x + .25 * s, y + 3 * s, z + .25 * s]); LOS.push([x - 1.5 * s, y + 1.7 * s, z - 1.5 * s, x + 1.5 * s, y + 7 * s, z + 1.5 * s]); }
      }
    }
    // 정보 (중요정보 5): 재질 20+k — 주우면 셰이더가 숨김
    const IT = [
      ['작전 지도', [-8.2, .8, 23.9], [.75, .68, .45]], ['암호 문서', [0, .78, 24.3], [.8, .78, .7]], ['후조선 수립 계획서', [8, .8, 25], [.62, .1, .08]],
      ['부대 배치도', [-36, .78, 22.5], [.72, .7, .55]], ['중국군 연락 문서', [45, .78, -26], [.75, .72, .62]],
    ];
    IT.forEach(([n, p, c], k) => {
      grp(p[0], p[2], k * .7, () => {
        box(-.2, p[1], -.15, .2, p[1] + .03, .15, c, 20 + k, { solid: false });
        if (k === 0) box(-.05, p[1], -.3, .05, p[1] + .1, .3, [.5, .4, .25], 20 + k, { solid: false }); // 말린 지도
        if (k === 1) box(-.15, p[1] + .03, -.1, .15, p[1] + .08, .1, [.15, .15, .17], 20 + k, { solid: false }); // 저장 장치
        if (k === 4) box(.05, p[1] + .03, -.12, .18, p[1] + .1, .12, [.5, .1, .08], 20 + k, { solid: false });
      });
      M.items.push({ k, name: n, p: [p[0], p[1] + .05, p[2]], got: false });
    });
    M.boxes = S; M.los = LOS;
    // 길 찾기 점 (탁 트인 곳): 서로 보이면 이어짐
    const NV = [[-18, 13], [-18, -15], [-52, -15], [-52, 14], [-52, 32], [-52, -38], [-30, -38], [-10, -38], [10, -38], [30, -38], [50, -38], [52, -16], [52, 6], [50, 38], [20, 38], [-20, 38],
      [-36, 13], [-36, 16.5], [-36, 19.6], [-41, 23], [-31, 23], [0, 12.5], [0, 15.5], [-8, 16.5], [8, 16.5], [-8, 21], [-8, 22.2], [-5, 23.5], [0, 21], [0, 22.6], [8, 21], [8, 23.2], [-14, 16.6], [14, 16.6],
      [26, 32], [36, 20], [12, -15], [20, 4], [19, -12], [44, -12], [48, 4], [40, -18], [44, -21], [-6, 0], [8, -8], [0, -30], [-40, -28], [-56, -28.5], [-64, -28.5], [-75, -30], [-86, -36], [-78, -14], [-86, 6],
      [-10, 6], [10, 6], [-30, 5], [-30, -14]];
    M.nav = NV.map(q => [q[0], 0, q[1]]);
    M.navE = M.nav.map(() => []);
    M.nav.forEach((a, i) => M.nav.forEach((b, j) => { if (j > i && hypot(a[0] - b[0], a[2] - b[2]) < 46 && clearPath(a, b)) { M.navE[i].push(j); M.navE[j].push(i); } }));
  }
  // 두 점 사이를 사람이 걸어갈 수 있나 (무릎 · 허리 높이 광선 + 양옆 .3 m)
  function clearPath(a, b) {
    const d = [b[0] - a[0], 0, b[2] - a[2]], L = hypot(d[0], d[2]); if (L < .01) return true; d[0] /= L; d[2] /= L;
    const sx = -d[2] * .3, sz = d[0] * .3;
    for (const o of [[0, 0], [sx, sz], [-sx, -sz]]) for (const y of [.4, 1.1]) if (solidB([a[0] + o[0], y, a[2] + o[1]], d, L, S) < L - .05) return false;
    return true;
  }
  M.clearPath = clearPath; M.build = build; // build: 시험용 (init 이 한 번 부름)

  /* ── 광선 · 충돌 ── */
  function slab(o, d, b, tmax) {
    let t0 = 0, t1 = tmax;
    for (let k = 0; k < 3; k++) {
      const lo = b[k], hi = b[k + 3];
      if (abs(d[k]) < 1e-9) { if (o[k] < lo || o[k] > hi) return 1e9; continue; }
      let a = (lo - o[k]) / d[k], c = (hi - o[k]) / d[k]; if (a > c) { const q = a; a = c; c = q; }
      if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return 1e9;
    }
    return t0;
  }
  function solidB(o, d, max, L) { let t = max; for (const b of L) { const h = slab(o, d, b, t); if (h < t) t = h; } return t; }
  M.dyn = []; // 움직이는 막힘 (세워 둔 헬기 등): [x0,y0,z0,x1,y1,z1]
  M.solid = (o, d, mx = 1e9) => { // 벽 · 차량 · 나무 줄기 · 잎 · 땅 → 처음 닿는 거리 (없으면 mx)
    let t = solidB(o, d, mx, S); t = solidB(o, d, t, LOS); t = solidB(o, d, t, M.dyn);
    if (d[1] < -1e-6) { const tg = (o[1] - M.ground(o[0], o[2])) / -d[1]; if (tg > 0 && tg < t) t = tg; }
    return t;
  };
  M.see = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hypot(...d); if (L < .01) return true; return M.solid(a, [d[0] / L, d[1] / L, d[2] / L], L) >= L - .05; };
  M.collide = (p, r = .3) => { // 원(반지름 r) vs 상자 (몸 높이와 겹치는 것만) → 밀어냄
    for (let it = 0; it < 2; it++) for (const b of S.concat(M.dyn)) {
      if (b[4] < p[1] + .4 || b[1] > p[1] + 1.7) continue;
      const cx = cl(p[0], b[0], b[3]), cz = cl(p[2], b[2], b[5]), dx = p[0] - cx, dz = p[2] - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = sqrt(d2), k = (r - d) / d; p[0] += dx * k; p[2] += dz * k; }
      else { const e = [p[0] - b[0] + r, b[3] + r - p[0], p[2] - b[2] + r, b[5] + r - p[2]], m = min(...e), i = e.indexOf(m); if (i === 0) p[0] = b[0] - r; else if (i === 1) p[0] = b[3] + r; else if (i === 2) p[2] = b[2] - r; else p[2] = b[5] + r; }
    }
    const R = hypot(p[0], p[2]); if (R > 125) { p[0] *= 125 / R; p[2] *= 125 / R; } // 숲 끝: 보이지 않는 경계
    p[1] = M.ground(p[0], p[2]);
    return p;
  };
  M.zone = p => { for (let k = 0; k < 3; k++) { const r = ZONES[k]; if (p[1] < ZH[k] && p[0] > r[0] && p[0] < r[2] && p[2] > r[1] && p[2] < r[3]) return k + 1; } return 0; };
  M.light = p => { // 그 자리 밝기 (북한군 시야용): 등 · 탐조등 · 달빛 (셰이더와 비슷한 값)
    const zn = M.zone(p); let L = zn ? .05 : .08;
    for (const l of M.lamps) { if (l.zn !== zn) continue; const d = hypot(l.p[0] - p[0], l.p[1] - p[1] - 1, l.p[2] - p[2]), f = max(0, 1 - d / l.r); L += l.I * f * f * .75; }
    if (!zn) for (const s of M.spots) { if (!s.on) continue; const v = [p[0] - s.o[0], p[1] + 1 - s.o[1], p[2] - s.o[2]], d = hypot(...v), c = (v[0] * s.dir[0] + v[1] * s.dir[1] + v[2] * s.dir[2]) / d; if (c > s.cs) L += 3 * ss(s.cs, s.cs + (1 - s.cs) * .5, c); }
    return L;
  };
  M.inSpot = p => M.spots.some(s => { if (!s.on) return false; const v = [p[0] - s.o[0], p[1] + 1 - s.o[1], p[2] - s.o[2]], d = hypot(...v); return (v[0] * s.dir[0] + v[1] * s.dir[1] + v[2] * s.dir[2]) / d > s.cs + (1 - s.cs) * .15; });
  M.path = (a, b) => { // 길 찾기: a → b (가까운 길 점 사이 최단) — 돌려줌 점 목록 (b 포함)
    if (clearPath(a, b)) return [b.slice()];
    const N = M.nav, E = M.navE, near = (p) => { let bi = -1, bd = 1e9; N.forEach((q, i) => { const d = hypot(q[0] - p[0], q[2] - p[2]); if (d < bd && clearPath(p, q)) { bd = d; bi = i; } }); return bi; };
    const s = near(a), g = near(b); if (s < 0 || g < 0) return [b.slice()];
    const D = N.map(() => 1e9), P = N.map(() => -1), Q = new Set(N.map((_, i) => i)); D[s] = 0;
    while (Q.size) {
      let u = -1, ud = 1e9; for (const i of Q) if (D[i] < ud) { ud = D[i]; u = i; }
      if (u < 0 || u === g) break; Q.delete(u);
      for (const v of E[u]) { const w = ud + hypot(N[u][0] - N[v][0], N[u][2] - N[v][2]); if (w < D[v]) { D[v] = w; P[v] = u; } }
    }
    const out = [b.slice()]; for (let u = g; u >= 0; u = P[u]) { out.unshift(N[u].slice()); if (u === s) break; }
    return out;
  };

  /* ── 밤 환경 · 탐조등 움직임 · 사람 조명 (CPU — 그리기와 상관없음) ── */
  M.items_on = [1, 1, 1, 1, 1];
  M.moon = { dir: V3.norm([-.45, .62, .5]), col: [.55, .66, .95], I: .16 };
  M.night = () => { // 밤 환경 (기지 · 홈 화면)
    G.setEnv({ sunEl: -9, sunAz: 200, cloud: .25, haze: .25, indoor: 0, exposure: 2.6, fogDen: 1 / 1400, sea: 0 });
  };
  const T3 = typeof THREE3 !== 'undefined' ? THREE3 : null; // 엔진 3 (Three.js r187) — 없으면 (Node 검사) CPU 만
  // 사람 조명용: 카메라 가까운 등 몇 개 · 탐조등이 닿은 곳 → G.lights (내 것만 매 프레임 바꿈) · 엔진 3 은 달빛을 진짜 방향광 (core3 G.sunLight) 으로 그림 → 먼 점광 달빛은 넣지 않음 (점광 풀 자리만 차지)
  function peopleLights() {
    G.lights = G.lights.filter(l => !l.tkw);
    if (!M.on) return;
    const c = G.cam.pos, zc = M.zone(c), L = (pos, rgb, I, r) => G.lights.push({ pos, rgb, intensity: I, radius: r, life: 10, max: 10, tkw: 1 });
    if (!T3) L(V3.add(c, V3.mul(M.moon.dir, 2500)), M.moon.col.map(v => v * .0042), 100, 5000); // 달빛 (사람이 너무 검은 그림자로만 보이지 않게)
    const near = M.lamps.filter(l => l.zn === zc || !zc && !l.zn).map(l => [hypot(l.p[0] - c[0], l.p[2] - c[2]), l]).sort((a, b) => a[0] - b[0]).slice(0, 3);
    for (const [, l] of near) L(l.p, l.c, l.I * .9, l.r * 1.05);
    if (!zc) for (const s of M.spots) if (s.on && s.hit) L([s.hit[0], s.hit[1] + 2.2, s.hit[2]], [.8, .88, 1], 2.4, 7.5);
  }
  function spotDir(s) { s.dir = [sin(s.yaw) * cos(s.pit), sin(s.pit), cos(s.yaw) * cos(s.pit)]; const d = s.dir, t = d[1] < -.02 ? s.o[1] / -d[1] : 60; s.len = min(t, 70); s.hit = [s.o[0] + d[0] * s.len, max(0, s.o[1] + d[1] * s.len), s.o[2] + d[2] * s.len]; }
  M.sweep = (dt, track) => { // 탐조등: 평소 = 안쪽을 천천히 훑음 · track(i) → 목표 점이면 그쪽을 따라감
    M.spots.forEach((s, i) => {
      s.t += dt; const tg = track && track(i);
      if (tg) { const v = [tg[0] - s.o[0], tg[1] - s.o[1], tg[2] - s.o[2]], y = atan2(v[0], v[2]), p = atan2(v[1], hypot(v[0], v[2])); s.yaw += Math.atan2(sin(y - s.yaw), cos(y - s.yaw)) * min(1, dt * 2.4); s.pit += (p - s.pit) * min(1, dt * 2.4); }
      else { const y = s.base + .62 * sin(s.t * .23 + i * 1.7), p = -.2 - .1 * (.5 + .5 * sin(s.t * .37 + i)); s.yaw += Math.atan2(sin(y - s.yaw), cos(y - s.yaw)) * min(1, dt * .8); s.pit += (p - s.pit) * min(1, dt * .8); }
      spotDir(s);
    });
  };


  const TERRAIN = function (a) { // ═══ 엔진 3 그리기 (P12) — Blender 기지 부품 (A2) 을 build() 좌표에 · 풀 작업 지형 (geo.terrain) · 풀 작업 풀/솔잎/돌 (geo.scatter) · TSL 재질 · 밤 묶음 (t ≥ 3) ═══ 충돌 (S · LOS) · 길 찾기 · M.light 는 build() 그대로 — 여기는 보이는 것만 · 풀 작업 geo.terrain (P13 도 씀) — args: { kind: 'polar' | 'rect', h: Float32Array 높이 격자 (주 스레드가 진짜 gh 로 샘플), polar: nr, na, r0, pw (고리 j 반경 = r0·(j/nr)^pw · 꼭짓점 (j, a) = h[j·na + a]), cx, cz ·  rect: nx, nz, x0, z0, dx, dz (h[j·nx + i] = (x0 + i·dx, z0 + j·dz)), j0, j1 (이 작업이 만들 줄 범위 · 기본 전부), e0 (법선 차분 최소 m, 기본 .5), ao: { dirs, steps, len, lift } | 0 (지평선 AO: 방향 × 걸음, 걸음 길이 len·((k+1)/steps)²), rock: [r0, r1, ny0, ny1] (중심 (cx, cz) 거리 ramp × 경사 ramp → R) · band: [r0, r1] (숲 바닥 → G) · dirt: [x0, z0, x1, z1, soft] (그 안 → B) } → { j0, j1, n, pos: Float32Array n·3, nrm: Float32Array n·3, spl: Uint8Array n·4 (R 바위 · G 숲 바닥 · B 흙 · A 지평선 AO 255 = 트임) } (버퍼는 transfer)
    const pol = a.kind !== 'rect', H = a.h, NI = pol ? a.na : a.nx, NJ = pol ? a.nr + 1 : a.nz, P2 = Math.PI * 2;
    const j0 = a.j0 | 0, j1 = a.j1 == null ? NJ : Math.min(NJ, a.j1), n = (j1 - j0) * NI;
    const ss = (e0, e1, x) => { let t = (x - e0) / (e1 - e0); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    const cx = a.cx || 0, cz = a.cz || 0, ip = pol ? 1 / a.pw : 1;
    const hAt = (x, z) => {
      let fi, fj;
      if (pol) { const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz); fj = r >= a.r0 ? a.nr : a.nr * Math.pow(r / a.r0, ip); let t = Math.atan2(dz, dx); if (t < 0) t += P2; fi = t / P2 * NI; }
      else { fi = (x - a.x0) / a.dx; fj = (z - a.z0) / a.dz; fi = fi < 0 ? 0 : fi > NI - 1 ? NI - 1 : fi; }
      fj = fj < 0 ? 0 : fj > NJ - 1 ? NJ - 1 : fj;
      let j = Math.floor(fj); if (j > NJ - 2) j = NJ - 2; const v = fj - j;
      let i = Math.floor(fi), u = fi - i, i1;
      if (pol) { i = ((i % NI) + NI) % NI; i1 = (i + 1) % NI; } else { if (i > NI - 2) { i = NI - 2; u = 1; } i1 = i + 1; }
      const r0 = j * NI, r1 = r0 + NI;
      return (H[r0 + i] * (1 - u) + H[r0 + i1] * u) * (1 - v) + (H[r1 + i] * (1 - u) + H[r1 + i1] * u) * v;
    };
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), spl = new Uint8Array(n * 4), ao = a.ao, e0 = a.e0 || .5;
    const D = ao ? ao.dirs | 0 : 0, ST = ao ? ao.steps | 0 : 0, dc = new Float32Array(D * 2);
    for (let k = 0; k < D; k++) { const t = (k + .5) / D * P2; dc[k * 2] = Math.cos(t); dc[k * 2 + 1] = Math.sin(t); }
    let o = 0;
    for (let j = j0; j < j1; j++) for (let i = 0; i < NI; i++, o++) {
      let x, z;
      if (pol) { const r = a.r0 * Math.pow(j / a.nr, a.pw), t = i / NI * P2; x = cx + Math.cos(t) * r; z = cz + Math.sin(t) * r; } else { x = a.x0 + i * a.dx; z = a.z0 + j * a.dz; }
      const y = H[j * NI + i], rc = Math.hypot(x - cx, z - cz), e = pol ? Math.max(e0, rc * .01) : Math.max(e0, Math.abs(a.dx));
      let nx = hAt(x - e, z) - hAt(x + e, z), ny = 2 * e, nz = hAt(x, z - e) - hAt(x, z + e); const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
      pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z; nrm[o * 3] = nx; nrm[o * 3 + 1] = ny; nrm[o * 3 + 2] = nz;
      let occ = 1;
      if (D) {
        const lift = ao.lift == null ? .3 : ao.lift, y0 = y + lift; let s = 0;
        for (let k = 0; k < D; k++) {
          let m = 0; const ux = dc[k * 2], uz = dc[k * 2 + 1];
          for (let q = 0; q < ST; q++) { const f = (q + 1) / ST, d = ao.len * f * f + .5, sl = (hAt(x + ux * d, z + uz * d) - y0) / d; if (sl > m) m = sl; }
          s += m / Math.sqrt(1 + m * m);
        }
        occ = 1 - s / D;
      }
      const rk = a.rock ? ss(a.rock[0], a.rock[1], rc) * ss(a.rock[2], a.rock[3], ny) : 0, bd = a.band ? ss(a.band[0], a.band[1], rc) : 0;
      let dt = 0; if (a.dirt) { const b = a.dirt, sf = b[4] || 1, ex = Math.max(b[0] - x, x - b[2]), ez = Math.max(b[1] - z, z - b[3]); dt = ss(sf, 0, Math.max(ex, ez)); }
      spl[o * 4] = Math.round(rk * 255); spl[o * 4 + 1] = Math.round(bd * 255); spl[o * 4 + 2] = Math.round(dt * 255); spl[o * 4 + 3] = Math.round(Math.max(0, Math.min(1, occ)) * 255);
    }
    return { result: { j0, j1, n, pos, nrm, spl }, transfer: [pos.buffer, nrm.buffer, spl.buffer] };
  };
  const SCATTER = function (a, L) { // 풀 작업 geo.scatter (P13 · P16 도 씀) — args: { seed, h, (geo.terrain 과 같은 격자: kind polar|rect + 그 값들), cx, cz, kinds: [{ n (목표 개수), r0, r1 (중심 거리 고리), d (격자 칸 m · 대략 최소 간격), s0, s1 (크기), w: 'grass' | 'band' | 'any', inner (울타리 안 비율 0..1) }], band: [r0, r1] (숲 바닥 고리), inner: [x0, z0, x1, z1] (안마당 사각형), rects: Float32Array [x0, z0, x1, z1]·k (빼는 곳 — 길 · 건물 · 상자 발자국), circ: Float32Array [x, z, r]·k (빼는 원), maxSlope (높이차/m) } → { kinds: [{ n, m: Float32Array n·16 (InstancedMesh 행렬: 열 우선 · y 회전 · 균등 크기 · 지면 높이) }] } (버퍼는 transfer) · 같은 args → 같은 결과 (rng = seed)
    const pol = a.kind !== 'rect', H = a.h, NI = pol ? a.na : a.nx, NJ = pol ? a.nr + 1 : a.nz, P2 = Math.PI * 2, cx = a.cx || 0, cz = a.cz || 0, ip = pol ? 1 / a.pw : 1;
    const hAt = (x, z) => {
      let fi, fj;
      if (pol) { const dx = x - cx, dz = z - cz, r = Math.sqrt(dx * dx + dz * dz); fj = r >= a.r0 ? a.nr : a.nr * Math.pow(r / a.r0, ip); let t = Math.atan2(dz, dx); if (t < 0) t += P2; fi = t / P2 * NI; }
      else { fi = (x - a.x0) / a.dx; fj = (z - a.z0) / a.dz; fi = fi < 0 ? 0 : fi > NI - 1 ? NI - 1 : fi; }
      fj = fj < 0 ? 0 : fj > NJ - 1 ? NJ - 1 : fj;
      let j = Math.floor(fj); if (j > NJ - 2) j = NJ - 2; const v = fj - j;
      let i = Math.floor(fi), u = fi - i, i1;
      if (pol) { i = ((i % NI) + NI) % NI; i1 = (i + 1) % NI; } else { if (i > NI - 2) { i = NI - 2; u = 1; } i1 = i + 1; }
      const r0 = j * NI, r1 = r0 + NI;
      return (H[r0 + i] * (1 - u) + H[r0 + i1] * u) * (1 - v) + (H[r1 + i] * (1 - u) + H[r1 + i1] * u) * v;
    };
    const ss = (e0, e1, x) => { let t = (x - e0) / (e1 - e0); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    const R = a.rects || [], C = a.circ || [], I = a.inner, B = a.band, out = [], ms = a.maxSlope || .6;
    const rngF = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    a.kinds.forEach((K, ki) => {
      const rnd = rngF((a.seed | 0) * 7919 + ki * 104729 + 17), d = K.d, r1 = K.r1, r0 = K.r0 || 0, ncell = Math.ceil(2 * r1 / d);
      const area = Math.PI * (r1 * r1 - r0 * r0), cells = area / (d * d), p0 = Math.min(1, K.n / Math.max(1, cells)), buf = [];
      for (let gz = 0; gz < ncell; gz++) for (let gx = 0; gx < ncell; gx++) {
        const u = rnd(), v = rnd(), w = rnd(), q = rnd(), yw = rnd() * P2, sc = rnd();
        const x = cx - r1 + (gx + u) * d, z = cz - r1 + (gz + v) * d, r = Math.hypot(x - cx, z - cz);
        if (r < r0 || r > r1) continue;
        let p = p0;
        const inn = I && x > I[0] && x < I[2] && z > I[1] && z < I[3];
        const bd = B ? ss(B[0], B[1], r) : 0;
        if (K.w === 'grass') p *= (inn ? (K.inner || 0) : 1) * (1 - .85 * bd) * (r > r1 * .8 ? ss(r1, r1 * .8, r) : 1);
        else if (K.w === 'band') p *= (inn ? 0 : .15 + .85 * bd) * (r > r1 * .8 ? ss(r1, r1 * .8, r) : 1);
        else p *= inn ? (K.inner || 0) : 1;
        if (w >= p) continue;
        let bad = 0;
        for (let k = 0; k < R.length; k += 4) if (x > R[k] && x < R[k + 2] && z > R[k + 1] && z < R[k + 3]) { bad = 1; break; }
        if (!bad) for (let k = 0; k < C.length; k += 3) { const dx = x - C[k], dz = z - C[k + 1]; if (dx * dx + dz * dz < C[k + 2] * C[k + 2]) { bad = 1; break; } }
        if (bad) continue;
        const y = hAt(x, z), gxs = (hAt(x + .7, z) - hAt(x - .7, z)) / 1.4, gzs = (hAt(x, z + .7) - hAt(x, z - .7)) / 1.4;
        if (Math.hypot(gxs, gzs) > ms) continue;
        const s = K.s0 + (K.s1 - K.s0) * sc * sc * (q < .08 ? 1.6 : 1), c = Math.cos(yw) * s, sn = Math.sin(yw) * s;
        buf.push(c, 0, -sn, 0, 0, s, 0, 0, sn, 0, c, 0, x, y - .02 * s, z, 1);
      }
      const m = new Float32Array(buf); out.push({ n: m.length / 16, m });
    });
    return { result: { kinds: out }, transfer: out.map(k => k.m.buffer) };
  };
  if (G.pool && G.pool.def) {
    const sh = (nr, na) => { const h = new Float32Array((nr + 1) * na); for (let j = 0; j <= nr; j++) for (let i = 0; i < na; i++) h[j * na + i] = Math.sin(i * .7) * j * .4 + j * j * .02; return h; };
    G.pool.def('geo.terrain', TERRAIN, () => [{ kind: 'polar', h: sh(12, 16), nr: 12, na: 16, r0: 300, pw: 2, ao: { dirs: 6, steps: 5, len: 120 }, rock: [100, 250, .9, .6], band: [60, 80], dirt: [-40, -30, 40, 30, 2] },
      { kind: 'rect', h: sh(9, 10), nx: 10, nz: 10, x0: -50, z0: -50, dx: 10, dz: 10, j0: 2, j1: 7, ao: 0 }]);
    G.pool.def('geo.scatter', SCATTER, () => [{ seed: 5, kind: 'polar', h: sh(12, 16), nr: 12, na: 16, r0: 300, pw: 2, band: [40, 60], inner: [-20, -15, 20, 15], rects: new Float32Array([-3, -60, 3, 60]), circ: new Float32Array([30, 0, 6]),
      kinds: [{ n: 200, r1: 70, d: 2, s0: .5, s1: 1, w: 'grass', inner: .1 }, { n: 40, r1: 80, d: 4, s0: .3, s1: .8, w: 'band' }, { n: 20, r1: 80, d: 5, s0: .2, s1: .6, w: 'any' }] }]);
  }

  const RS = { assets: {}, pieces: {}, terrain: null, scatter: null, inst: 0, meshes: 0, lamps: 0, spotsShadow: 0, draws: 0, tris: 0, tier: 0 }; // G.tkwmap.renderStats (render-side numbers · tests / ?debug)
  G.tkwmap = { renderStats: RS };
  const KIT = { // A2 부품 노드 (A2 의 source/assets/blender/tkw/*.py · glb/tkw/*.json 이름 그대로) — 자산이 없으면 그 부품은 build() 의 절차 메시로 남음
    lamp6: ['tkw/base_lamp', 'lamp6'], lamp4: ['tkw/base_lamp', 'lamp4'], post: ['tkw/base_fence', 'post'], panel: ['tkw/base_fence', 'panel'], torn: ['tkw/base_fence', 'torn'],
    gate: ['tkw/base_fence', 'gate'], barrier: ['tkw/base_fence', 'barrier'], crate: ['tkw/base_props', 'crate'], crate_tall: ['tkw/base_props', 'crate_tall'],
    drum: ['tkw/base_props', 'drum'], drum_rust: ['tkw/base_props', 'drum_rust'], generator: ['tkw/base_props', 'generator'], sandbags: ['tkw/base_props', 'sandbag'], tower: ['tkw/base_watchtower', 'body'],
  };
  const ANAMES = ['tkw/base_lamp', 'tkw/base_fence', 'tkw/base_props', 'tkw/base_watchtower', 'common/pine'];
  const TEXN = ['grass', 'dirt', 'rock', 'asphalt', 'concrete', 'metal', 'wood', 'canvas', 'plaster', 'bark'].map(k => 'common/' + k + '_c');
  const TMEAN = { grass: [.057, .114, .009], dirt: [.136, .077, .035], rock: [.128, .119, .102], asphalt: [.044, .044, .045], concrete: [.236, .226, .2], metal: [.226, .232, .237], wood: [.169, .071, .022], canvas: [.122, .113, .064], plaster: [.534, .514, .456], bark: [.071, .052, .033] }; // 타일 텍스처 평균 (선형) → 세부 = tex / 평균 (옛 색 수준 유지)
  if (G.pool && G.pool.want) { G.pool.want.add('noise'); G.pool.want.add('puddle'); G.pool.want.add('normal'); } // 풀 boot 작업 (tex.gen)
  let R = null; // 엔진 3 그리기 상태 (init 에서 만듦)

  async function mk3() { // 엔진 3: 장면 만들기 (init · 한 번)
    const TS = T3.TSL, { Fn, If, Loop, float, int, vec2, vec3, vec4, uniform, uniformArray, attribute, mix, select, max, min, abs, fract, floor, sin, cos, pow, sqrt, length, normalize, dot, cross, smoothstep, clamp, exp, fwidth, dFdx, dFdy, sign,
      texture, texture3D, positionWorld, positionLocal, positionGeometry, positionView, normalWorld, normalView, normalLocal, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, modelViewMatrix, materialEmissive, materialColor, hash, instanceIndex, normalMap, uv, transformNormalToView } = TS;
    const AM = [], Q = G.Q || {}, U = G.U, root = new T3.Group(); root.name = 'tkwmap'; root.visible = false; G.scene.add(root);
    const V3n = (x, y, z) => vec3(x, y === undefined ? x : y, z === undefined ? x : z);
    const C = v => typeof v === 'number' ? float(v) : v, ss = (a, b, x) => { const t = (typeof a === 'number' && typeof b === 'number' ? x.sub(a).mul(1 / (b - a)) : x.sub(a).div(C(b).sub(a))).clamp(0, 1); return t.mul(t).mul(t.mul(-2).add(3)); }; // smoothstep (e0 > e1 도 됨 · GLSL 은 정의 안 됨)
    const ph = (n, f) => { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) f(d, i * 4, i % n, (i / n) | 0); const t = new T3.DataTexture(d, n, n, T3.RGBAFormat, T3.UnsignedByteType); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = T3.NoColorSpace; t.name = 'tkwmap.ph'; t.needsUpdate = true; return t; }; // 자리표시 (같은 형식 → 같은 셰이더 · 진짜 텍스처가 오면 .value 만 바꿈)
    const hsh = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) & 255; };
    const NT = texture(ph(64, (d, o, x, y) => { d[o] = hsh(x, y); d[o + 1] = hsh(y, x + 7); d[o + 2] = hsh(x + 3, y + 5); d[o + 3] = hsh(x + 9, y); }));
    const PT = texture(ph(4, (d, o) => { d[o] = d[o + 1] = 128; d[o + 2] = 255; d[o + 3] = 0; })), DN = texture(ph(4, (d, o) => { d[o] = d[o + 1] = 128; d[o + 2] = 255; d[o + 3] = 128; }));
    const TX = {}; for (const k of Object.keys(TMEAN)) { const m = TMEAN[k]; TX[k] = texture(ph(4, (d, o) => { d[o] = Math.round(255 * m[0] ** (1 / 2.2)); d[o + 1] = Math.round(255 * m[1] ** (1 / 2.2)); d[o + 2] = Math.round(255 * m[2] ** (1 / 2.2)); d[o + 3] = 255; })); TX[k].value.colorSpace = T3.SRGBColorSpace; }
    const poolTex = (k, node) => { if (G.pool && G.pool.tex) G.track(G.pool.tex(k).then(t => { if (t) node.value = t; })); };
    poolTex('noise', NT); poolTex('puddle', PT); poolTex('normal', DN);
    const aload = G.assets ? G.assets.load(ANAMES.concat(TEXN)) : Promise.resolve([]);
    const got = await aload;
    TEXN.forEach((n, i) => { const t = got[ANAMES.length + i]; RS.assets[n] = !!t; if (t) TX[n.slice(7, -2)].value = t; });
    ANAMES.forEach((n, i) => { RS.assets[n] = !!got[i]; });
    const GL = n => G.assets && G.assets.has(n) && RS.assets[n] ? G.assets.gltf(n) : null;

    const NL = 32, uLP = uniformArray(Array.from({ length: NL }, () => new T3.Vector4(0, -1e4, 0, 1)), 'vec4'), uLC = uniformArray(Array.from({ length: NL }, () => new T3.Vector4(0, 0, 0, -9)), 'vec4'); // 공용 조명 항 (옛 셰이더 lamps() 그대로: 같은 구역 등만 · 탐조등은 바깥만 · (1 − d/r)² — M.light 와 같은 표)
    const uSP = uniformArray(Array.from({ length: 8 }, () => new T3.Vector4(0, -1e4, 0, 1)), 'vec4'), uLN = uniform(0, 'int'), uWet = uniform(0), uGlow = uniform(1), uIt = uniform(new T3.Vector4(1, 1, 1, 1)), uIt4 = uniform(1), uNight = uniform(1);
    const MOONA = V3n(.55 * .16 * .28, .66 * .16 * .28, .95 * .16 * .28);
    const zoneOf = P => { let z = float(0); for (let k = 2; k >= 0; k--) { const r = ZONES[k]; z = select(P.y.lessThan(ZH[k]).and(P.x.greaterThan(r[0])).and(P.x.lessThan(r[2])).and(P.z.greaterThan(r[1])).and(P.z.lessThan(r[3])), float(k + 1), z); } return z; };
    const lampTerm = Fn(([P, N, al, ks, sh, rw]) => { // → 더할 빛 (옛 값: 반사율 × 등 · 탐조등 · 달 환경광) · ks/sh = 젖은 면 반짝임 (등이 웅덩이에 비침)
      const zn = zoneOf(P.add(N.mul(.03))).toVar(), c = vec3(0).toVar(), Vd = normalize(cameraPosition.sub(P)).toVar();
      Loop({ start: int(0), end: uLN, type: 'int', condition: '<' }, ({ i }) => {
        const a = uLP.element(i), b = uLC.element(i);
        If(abs(b.w.sub(zn)).lessThan(.5), () => {
          const v = a.xyz.sub(P), d = length(v), Ld = v.div(max(d, 1e-3)), f = max(d.div(a.w).oneMinus(), 0), Hh = normalize(Ld.add(Vd));
          c.addAssign(b.rgb.mul(f.mul(f)).mul(al.mul(max(dot(N, Ld), 0).mul(.85).add(.15)).add(pow(max(dot(N, Hh), 0), sh).mul(ks))));
        });
      });
      If(zn.lessThan(.5), () => {
        Loop(4, ({ i }) => {
          const a = uSP.element(i.mul(2)), b = uSP.element(i.mul(2).add(1));
          If(b.w.greaterThan(0), () => {
            const v = a.xyz.sub(P), d = length(v), Ld = v.div(max(d, 1e-3)), cs = dot(Ld.negate(), b.xyz), Hh = normalize(Ld.add(Vd));
            const k = ss(a.w, mix(a.w, 1, .5), cs).mul(b.w).div(d.mul(d).mul(.0022).add(1));
            c.addAssign(V3n(.82, .9, 1).mul(k).mul(al.mul(max(dot(N, Ld), 0).mul(.9).add(.1)).add(pow(max(dot(N, Hh), 0), sh).mul(ks))));
          });
        });
        const rim = pow(max(dot(N, Vd), 0).oneMinus(), 5).mul(max(dot(N, U.sunDir).mul(.5).add(.5), 0)).mul(abs(N.y).oneMinus().mul(.85).add(.15)); // 차가운 달빛 테두리 (세운 면 윤곽만 · rw = 재질별 세기 — 지형 · 풀은 0: 비스듬히 보는 땅 전체가 눈처럼 하얘졌음)
        c.addAssign(al.mul(MOONA).mul(N.y.mul(.4).add(.6)).add(V3n(.05, .065, .11).mul(rim).mul(uNight).mul(rw)));
      }).Else(() => { c.addAssign(al.mul(V3n(.012, .012, .014))); });
      return c;
    });
    const nFlip = () => { const g = normalize(TS.normalViewGeometry); return select(dot(g, positionView).greaterThan(0), g.negate(), g); }; // 옛 셰이더처럼 카메라 쪽으로 뒤집은 법선 (절차 메시의 감김 방향이 섞여 있음)
    const bump = (N0, h) => { const dpx = dFdx(positionView), dpy = dFdy(positionView), r1 = cross(dpy, N0), r2 = cross(N0, dpx), det = dot(dpx, r1), g = sign(det).mul(dFdx(h).mul(r1).add(dFdy(h).mul(r2))); return normalize(abs(det).mul(N0).sub(g)); }; // 절차 높이 → 화면 미분 범프 (탄젠트 없이)
    const nz = p => NT.sample(p.mul(.0039)).r; // 옛 noiseTex 자리 (풀 noise R = fBm)
    const boxUV = (P, N) => select(abs(N.y).greaterThan(.7), P.xz, select(abs(N.x).greaterThan(abs(N.z)), P.zy, P.xy));
    const det = (k, u) => TX[k].sample(u).rgb.div(V3n(...TMEAN[k])); // 타일 세부 (평균 1)
    const RSV = () => ({ al: vec3(0).toVar(), r: float(.85).toVar(), m: float(0).toVar(), em: vec3(0).toVar(), ks: float(0).toVar() });

    const NV0 = V.length / 10, has = {}; // ── 기지 정적 메시 (build() 의 V/X — 지형 · 나무 · 자산으로 바뀐 부품 · 철망 · 깃발 은 뺌) ──
    for (const k in KIT) { const g = GL(KIT[k][0]); has[k] = !!(g && g.nodes.get(KIT[k][1])); RS.pieces[k] = has[k] ? 'glb' : 'proc'; }
    const drop = new Uint8Array(PCS.length); PCS.forEach((p, i) => { drop[i] = p.k === 'terrain' || p.k === 'tree' || has[p.k] ? 1 : 0; });
    const part = { solid: [], fence: [] };
    for (let t = 0; t < X.length; t += 3) {
      const a = X[t], b = X[t + 1], c = X[t + 2]; if (drop[PV[a]]) continue;
      const m = V[a * 10 + 9];
      if (m === 10) continue;
      (m === 6 ? part.fence : part.solid).push(a, b, c);
    }
    const flagQ = []; for (let i = 0; i < NV0; i++) if (V[i * 10 + 9] === 10 && !drop[PV[i]] && (flagQ.length === 0 || i >= flagQ[flagQ.length - 1] + 4)) flagQ.push(i); // 깃발 사각형 (꼭짓점 4개씩)
    const mkGeo = idx => { // 쓰는 꼭짓점만 모아 BufferGeometry (position · normal · col · mid)
      const map = new Int32Array(NV0).fill(-1), P = [], Nn = [], Cc = [], Mm = [], I = new Uint32Array(idx.length); let n = 0;
      for (let k = 0; k < idx.length; k++) { const v = idx[k]; if (map[v] < 0) { map[v] = n++; const o = v * 10; P.push(V[o], V[o + 1], V[o + 2]); Nn.push(V[o + 3], V[o + 4], V[o + 5]); Cc.push(V[o + 6], V[o + 7], V[o + 8]); Mm.push(V[o + 9]); } I[k] = map[v]; }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(Nn, 3)); g.setAttribute('col', new T3.Float32BufferAttribute(Cc, 3)); g.setAttribute('mid', new T3.Float32BufferAttribute(Mm, 1)); g.setIndex(new T3.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
    };
    const mid = floor(attribute('mid', 'float').add(.5)), col = attribute('col', 'vec3');
    const baseMat = () => {
      const mt = new T3.MeshStandardNodeMaterial({ roughness: .85, metalness: 0, side: T3.DoubleSide }); mt.name = 'tkwmap:base';
      const S = RSV(), P = positionWorld, Nw = normalize(normalWorld);
      mt.positionNode = Fn(() => { const k = mid.sub(20), on = select(k.lessThan(3.5), select(k.lessThan(.5), uIt.x, select(k.lessThan(1.5), uIt.y, select(k.lessThan(2.5), uIt.z, uIt.w))), uIt4); return select(mid.greaterThan(19.5).and(on.lessThan(.5)), vec3(0, -80, 0), positionLocal); })(); // 주운 정보 → 땅 밑으로
      mt.colorNode = Fn(() => {
        const t = U.time, n1 = nz(P.xz.mul(.9).add(P.y.mul(.7))), n2 = nz(vec2(P.x.add(P.z), P.y).mul(2.3)), bu = boxUV(P, Nw), al = S.al, c0 = col;
        al.assign(c0); S.r.assign(.85); S.m.assign(0); S.em.assign(vec3(0)); S.ks.assign(.04);
        If(mid.equal(1), () => { al.assign(c0.mul(det('concrete', bu.mul(.5))).mul(n1.mul(.3).add(.8)).mul(ss(.55, .9, nz(vec2(P.x.add(P.z), P.y.mul(.3)).mul(1.4))).mul(ss(1.2, 0, P.y)).mul(-.25).add(1))); S.r.assign(.9); })
          .ElseIf(mid.equal(2), () => { al.assign(c0.mul(det('metal', bu.mul(.7))).mul(sin(P.x.add(P.z).mul(22)).mul(.1).add(.85).add(n1.mul(.3)))); S.r.assign(.68); S.m.assign(.15); S.ks.assign(.25); })
          .ElseIf(mid.equal(3), () => { al.assign(c0.mul(det('wood', vec2(P.x.add(P.z).mul(.6), P.y.mul(.35)))).mul(nz(vec2(P.x.add(P.z).mul(.6), P.y.mul(9))).mul(.4).add(.75))); S.r.assign(.8); })
          .ElseIf(mid.equal(4), () => { al.assign(c0.mul(det('metal', bu)).mul(n2.mul(.25).add(.85))); S.r.assign(.5); S.m.assign(.3); S.ks.assign(.2); })
          .ElseIf(mid.equal(5), () => { const f = fract(vec2(P.x.add(P.z), P.y).mul(vec2(1.8, 2))), fr = max(f.x.lessThan(.06).select(1, 0), f.y.lessThan(.06).select(1, 0)); S.em.assign(c0.mul(fr.mul(-.9).add(1)).mul(sin(t.mul(3).add(P.x)).mul(.1).add(.9))); al.assign(V3n(.05)); S.r.assign(.2); })
          .ElseIf(mid.equal(7), () => { al.assign(c0.mul(nz(P.xz.mul(3).add(P.y)).mul(.5).add(.75))); })
          .ElseIf(mid.equal(8), () => { al.assign(c0.mul(det('canvas', vec2(P.x.add(P.z), P.y).mul(.8))).mul(nz(vec2(P.x.add(P.z), P.y).mul(4)).mul(.3).add(.8))); S.r.assign(.95); })
          .ElseIf(mid.equal(9), () => { S.em.assign(c0); al.assign(V3n(.1)); S.r.assign(.3); })
          .ElseIf(mid.equal(11), () => { const q = fract(vec2(P.x.add(P.z), P.y).mul(vec2(1.67, 2.86))); al.assign(c0.mul(det('canvas', vec2(P.x.add(P.z), P.y).mul(1.3))).mul(n2.mul(.3).add(.75)).mul(ss(.4, .5, abs(q.x.sub(.5))).mul(-.4).sub(ss(.38, .5, abs(q.y.sub(.5))).mul(.3)).add(1))); S.r.assign(.95); })
          .ElseIf(mid.equal(12), () => { const q = abs(fract(P.xz.div(.6)).sub(.5)), px = length(fwidth(P)).add(1e-4); al.assign(c0.mul(n1.mul(.2).add(.85)).mul(ss(0, px.add(.02), min(q.x.oneMinus().sub(.5), q.y.oneMinus().sub(.5))).oneMinus().mul(-.3).add(1))); S.r.assign(.45); S.ks.assign(.15); })
          .ElseIf(mid.equal(13), () => { al.assign(c0.mul(det('plaster', bu.mul(.6))).mul(n1.mul(.15).add(.9))); S.r.assign(.92); })
          .ElseIf(mid.equal(14), () => { al.assign(V3n(.02, .025, .035)); S.r.assign(.06); S.ks.assign(.6); })
          .ElseIf(mid.equal(15), () => { const u = c0.xy, q = u.sub(vec2(.5, .58)), inner = u.x.greaterThan(.08).and(u.x.lessThan(.92)).and(u.y.greaterThan(.08)).and(u.y.lessThan(.92)); al.assign(select(inner, select(u.y.lessThan(.35), V3n(.05, .05, .06), mix(V3n(.12, .1, .09), V3n(.35, .28, .22), ss(.3, .05, length(q.mul(vec2(1, .8)))))), V3n(.5, .4, .2))); S.r.assign(.6); })
          .ElseIf(mid.equal(16), () => { const u = c0.xy, k = nz(u.mul(vec2(40, 25)).mul(256)); let a2 = V3n(.55, .5, .38).mul(nz(u.mul(90).mul(256)).mul(.1).add(.9)); a2 = mix(a2, V3n(.25, .35, .2), ss(.55, .6, k).mul(.6)); a2 = mix(a2, V3n(.15, .2, .35), ss(.02, 0, abs(u.x.sub(.35).sub(sin(u.y.mul(9)).mul(.1)))).mul(.8)); a2 = mix(a2, V3n(.6, .05, .03), ss(.012, 0, abs(length(u.sub(vec2(.6, .55))).sub(.12))).mul(.9)); al.assign(a2); S.r.assign(.8); })
          .ElseIf(mid.greaterThan(19.5), () => { S.em.assign(c0.mul(sin(t.mul(4)).mul(.25).add(.25)).mul(uGlow)); S.r.assign(.6); });
        return vec4(al, 1);
      })();
      mt.roughnessNode = S.r; mt.metalnessNode = S.m;
      mt.normalNode = Fn(() => { const ny = abs(TS.normalWorldGeometry.y), h = select(mid.equal(2), sin(P.x.add(P.z).mul(22)).mul(.006).mul(ny.oneMinus()), select(mid.equal(1).or(mid.equal(13)), nz(P.xz.add(P.y).mul(7)).mul(.004), float(0))); return bump(nFlip(), h); })();
      mt.emissiveNode = S.em.add(lampTerm(P, Nw, S.al, S.ks, float(40), float(.35)));
      return mt;
    };
    const fenceMat = () => { // 철망 (절차 · 자산이 없을 때): 마름모 철사 → alpha hash (TAA 에 안정 · 옛 화면 점무늬 대신)
      const mt = new T3.MeshStandardNodeMaterial({ roughness: .5, metalness: .6, side: T3.DoubleSide }); mt.name = 'tkwmap:fence'; AM.push(mt); alphaMode(mt); mt.normalNode = nFlip();
      const P = positionWorld, Nw = normalize(normalWorld);
      mt.colorNode = Fn(() => { const q = vec2(P.x.add(P.z), P.y).mul(7), d = vec2(fract(q.x.add(q.y)), fract(q.x.sub(q.y))), w = min(min(d.x, d.x.oneMinus()), min(d.y, d.y.oneMinus())), px = length(fwidth(q)).add(1e-4); const a = ss(px.mul(.6).add(.07), max(float(.07).sub(px.mul(.6)), 0), w).max(ss(.15, .6, px).mul(.3)); return vec4(V3n(.42, .44, .43), clamp(a, 0, 1)); })();
      mt.emissiveNode = lampTerm(P, Nw, V3n(.42, .44, .43), float(.2), float(30), float(0)); return mt;
    };
    const flagMat = () => { // 후조선 깃발 (가상의 깃발) · 꼭짓점 물결
      const mt = new T3.MeshStandardNodeMaterial({ roughness: .9, metalness: 0, side: T3.DoubleSide }); mt.name = 'tkwmap:flag'; mt.normalNode = nFlip();
      const u0 = uv(), wav = attribute('wav', 'float');
      mt.positionNode = Fn(() => { const w = sin(u0.x.mul(9).sub(U.time.mul(4))).mul(.12).mul(u0.x).add(sin(u0.x.mul(17).sub(U.time.mul(6.3)).add(u0.y.mul(3))).mul(.035).mul(u0.x)).mul(wav); return positionLocal.add(normalLocal.mul(w)); })();
      const al = Fn(() => { const u = u0; let c = V3n(.42, .03, .03); c = select(u.y.lessThan(.17).or(u.y.greaterThan(.83)), V3n(.04, .06, .2), c); c = select(abs(u.y.sub(.17)).lessThan(.025).or(abs(u.y.sub(.83)).lessThan(.025)), V3n(.7, .68, .6), c);
        const q = u.sub(vec2(.33, .5)).mul(vec2(1.6, 1)), d = length(q); c = select(d.lessThan(.2), V3n(.75, .55, .12), c); c = select(d.lessThan(.17), V3n(.7, .66, .58), c); const an = TS.atan(q.y, q.x), st = cos(an.mul(5).add(1.5708)).mul(.45).add(.55).mul(.15); c = select(d.lessThan(st).and(d.lessThan(.17)), V3n(.03), c);
        return c.mul(sin(u.x.mul(9).sub(U.time.mul(4))).mul(.12).mul(wav).add(.88)); })().toVar();
      mt.colorNode = vec4(al, 1); mt.emissiveNode = lampTerm(positionWorld, normalize(normalWorld), al, float(.05), float(20), float(.3)); return mt;
    };
    const solid = new T3.Mesh(mkGeo(part.solid), baseMat()); solid.name = 'tkwmap:solid'; solid.castShadow = solid.receiveShadow = true; root.add(solid);
    let fence = null; if (part.fence.length) { fence = new T3.Mesh(mkGeo(part.fence), fenceMat()); fence.name = 'tkwmap:fence'; fence.receiveShadow = true; root.add(fence); }
    if (flagQ.length) { // 깃발: 사각형 하나 → 16 × 8 칸 (물결) · 벽에 걸린 깃발은 물결 없음
      const P = [], Nn = [], UVa = [], W = [], I = [], NX = 16, NY = 8; let base = 0;
      for (const i0 of flagQ) {
        const c = k => [V[(i0 + k) * 10], V[(i0 + k) * 10 + 1], V[(i0 + k) * 10 + 2]], uvq = k => [V[(i0 + k) * 10 + 6], V[(i0 + k) * 10 + 7]], n = [V[i0 * 10 + 3], V[i0 * 10 + 4], V[i0 * 10 + 5]];
        const A = c(0), Bq = c(1), Cq = c(2), Dq = c(3), wall = Math.abs(Dq[2] - 27.86) < .05 || Math.abs(A[2] - 27.86) < .05 ? 0 : 1; // A(0,0) B(0,1) C(1,1) D(1,0) (uv)
        for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) {
          const u = x / NX, v = y / NY, L2 = (p, q, t) => p.map((e, k) => e + (q[k] - e) * t), bot = L2(A, Dq, u), top = L2(Bq, Cq, u), p = L2(bot, top, v);
          P.push(...p); Nn.push(...n); UVa.push(u, v); W.push(wall);
        }
        for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const a = base + y * (NX + 1) + x; I.push(a, a + 1, a + NX + 2, a, a + NX + 2, a + NX + 1); }
        base += (NX + 1) * (NY + 1); void uvq;
      }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(UVa, 2)); g.setAttribute('wav', new T3.Float32BufferAttribute(W, 1)); g.setIndex(I); g.computeBoundingSphere();
      const f = new T3.Mesh(g, flagMat()); f.name = 'tkwmap:flags'; f.receiveShadow = true; root.add(f);
    }

    const cvC = new Map(), MK = ['color', 'map', 'emissive', 'emissiveMap', 'emissiveIntensity', 'roughness', 'metalness', 'roughnessMap', 'metalnessMap', 'aoMap', 'aoMapIntensity', 'normalMap', 'normalScale', 'normalMapType', 'alphaMap', 'opacity', 'transparent', 'side', 'vertexColors', 'flatShading']; // ── 자산 부품 (A2): 같은 노드는 InstancedMesh 하나 · 재질 = glTF → 노드 재질 + 등 빛 ──
    const conv = (s, blend) => { // glTF 재질 → MeshStandardNodeMaterial (+ 옛 등 빛 항) · blend (철망 부품): alphaTest → 덮임 비율로 섞기 · 그 밖 (솔잎 등): alphaTest 오려내기 그대로
      const ck = s.uuid + (blend ? 'b' : ''); let m = cvC.get(ck); if (m) return m;
      m = new T3.MeshStandardNodeMaterial(); for (const k of MK) { const v = s[k]; if (v === undefined || m[k] === undefined) continue; if (v && (v.isColor || v.isVector2) && m[k] && m[k].copy) m[k].copy(v); else m[k] = v; }
      if (s.alphaTest > 0 && blend) { AM.push(m); alphaMode(m); } else if (s.alphaTest > 0) { m.alphaTest = s.alphaTest; m.alphaToCoverage = true; } m.name = 'tkwmap:' + (s.name || 'glb');
      const P = positionWorld, Nw = normalize(normalWorld), wet = /metal|steel|glass|lens/i.test(s.name || '') ? .3 : .05;
      m.emissiveNode = materialEmissive.add(lampTerm(P, Nw, materialColor.rgb, float(wet), float(40), float(m.transparent ? 0 : .35)));
      cvC.set(ck, m); return m;
    };
    const tmpM = new T3.Matrix4(), tmpQ = new T3.Quaternion(), tmpS = new T3.Vector3(), tmpP = new T3.Vector3(), Yax = new T3.Vector3(0, 1, 0);
    const inst = (key, list, o = {}) => { // list: [{x, y, z, yaw, s}] → node meshes instanced
      const [an, nn] = KIT[key], g = GL(an), node = g && g.nodes.get(nn); if (!node || !list.length) return [];
      node.updateMatrixWorld(true); const inv = node.parent ? node.parent.matrixWorld.clone().invert() : new T3.Matrix4(), out = []; // 부모 기준: 메시 노드 자체 변환 (양자화 복원 T·S) 유지
      node.traverse(x => {
        if (!x.isMesh || !x.geometry) return;
        const rel = new T3.Matrix4().multiplyMatrices(inv, x.matrixWorld), mats = [].concat(x.material).map(q => conv(q, o.blend)), alpha = mats.some(mm => AM.includes(mm));
        const im = new T3.InstancedMesh(x.geometry, Array.isArray(x.material) ? mats : mats[0], list.length); im.name = 'tkwmap:' + key + ':' + x.name;
        list.forEach((q, i) => { tmpQ.setFromAxisAngle(Yax, q.yaw || 0); tmpS.setScalar(q.s || 1); tmpP.set(q.x, q.y || 0, q.z); tmpM.compose(tmpP, tmpQ, tmpS).multiply(rel); im.setMatrixAt(i, tmpM); });
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = o.cast !== false && !alpha; im.receiveShadow = true; root.add(im); out.push(im); RS.inst++;
      });
      return out;
    };
    const byK = k => PCS.filter(p => p.k === k);
    for (const k of ['lamp6', 'lamp4', 'post', 'panel', 'torn', 'gate', 'barrier', 'drum', 'drum_rust', 'generator', 'tower']) if (has[k]) inst(k, byK(k).map(p => ({ x: p.x, z: p.z, yaw: p.yaw })), { blend: k === 'panel' || k === 'torn' || k === 'gate' });
    if (has.crate) inst('crate', byK('crate').map(p => ({ x: p.x, z: p.z, yaw: p.yaw, s: p.s / 1.2 })));
    if (has.crate_tall) inst('crate_tall', byK('crate_tall').map(p => ({ x: p.x, z: p.z, yaw: p.yaw })));
    if (has.sandbags) { // 모래주머니 벽 = 주머니 하나씩 (sandbag · sandbag_b 번갈아)
      const A = [], B = [];
      for (const w of byK('sandbags')) { const c = Math.cos(w.yaw), s = Math.sin(w.yaw); let n = 0;
        for (let r = 0; r < 3; r++) for (let k = 0; k < w.len / .6; k++) { const u = -w.len / 2 + k * .6 + (r % 2) * .3; if (u + .58 > w.len / 2 + .01) continue; const lx = u + .29; (n++ % 2 ? B : A).push({ x: w.x + lx * c, y: r * .35, z: w.z - lx * s, yaw: w.yaw + (n % 3 - 1) * .04 }); } }
      inst('sandbags', A); const gb = GL('tkw/base_props'); if (gb && gb.nodes.get('sandbag_b')) { KIT.sandbag_b = ['tkw/base_props', 'sandbag_b']; inst('sandbag_b', B); } else inst('sandbags', B);
    }
    const heads = []; // 감시탑 탐조등 머리 (탑마다 복제 · 탐조등 방향을 따라 돎)
    if (has.tower) {
      const g = GL('tkw/base_watchtower'), yawN = g.nodes.get('spot_yaw');
      if (yawN) for (const p of byK('tower')) {
        const grp = new T3.Group(); grp.position.set(p.x, 0, p.z); grp.rotation.y = p.yaw; const c = yawN.clone(true); const lens = [];
        c.traverse(x => { if (x.isMesh) { x.material = [].concat(x.material).map(s => { const m = conv(s); if (/lens/i.test(s.name || '')) { const l = m.clone(); lens.push(l); return l; } return m; }); if (x.material.length === 1) x.material = x.material[0]; x.castShadow = true; x.receiveShadow = true; } });
        let hd = null; c.traverse(x => { if (x.name === 'spot_head') hd = x; });
        grp.add(c); root.add(grp); heads.push({ i: p.i, yaw: p.yaw, y: c, h: hd, lens, e0: lens.map(l => l.emissiveIntensity) });
      }
    }

    let trees = null; const pines = { near: [], far: [] }; // ── 나무 (소나무 520 · M.trees 자리 그대로) — common/pine (A2) 이 오면 pine_a · pine_b 의 lod0 (가까이 · t ≥ 4) / lod1, 없으면 절차 소나무 (InstancedMesh 하나) ──
    {
      const T = M.trees, gp = GL('common/pine'); let geo = null, mat = null;
      if (gp && gp.nodes.get('pine_a_lod1')) { // A2 소나무: 종 a · b 번갈아 · 기지에서 105 m 안 = lod0 (t ≥ 4) · 그 밖 = lod1 · 키를 절차 소나무 (8.4 m × s) 에 맞춤
        const sc = {}; for (const sp of ['a', 'b']) { const nd = gp.nodes.get('pine_' + sp + '_lod0') || gp.nodes.get('pine_' + sp + '_lod1'); const bb = nd ? new T3.Box3().setFromObject(nd) : null; sc[sp] = bb && bb.max.y - bb.min.y > 1 ? 8.4 / (bb.max.y - bb.min.y) : 1; }
        for (const sp of ['a', 'b']) for (const lod of [0, 1]) { const n = 'pine_' + sp + '_lod' + lod; if (gp.nodes.get(n)) KIT['pine' + sp + lod] = ['common/pine', n]; }
        const L = { a0: [], a1: [], b0: [], b1: [], a1n: [], b1n: [] };
        T.forEach((t, i) => { const sp = i % 2 && KIT.pineb1 ? 'b' : 'a', q = { x: t[0], y: gh(t[0], t[1]), z: t[1], yaw: (i * 2.399) % (2 * PI), s: t[2] * sc[sp] }; if (hypot(t[0], t[1]) < 105 && KIT['pine' + sp + '0']) { L[sp + '0'].push(q); L[sp + '1n'].push(q); } else L[sp + '1'].push(q); });
        for (const sp of ['a', 'b']) { if (!KIT['pine' + sp + '1']) continue; inst('pine' + sp + '1', L[sp + '1']); pines.near.push(...inst('pine' + sp + '0', L[sp + '0'])); pines.far.push(...inst('pine' + sp + '1', L[sp + '1n'])); }
        RS.pieces.pine = 'glb';
      }
      if (!RS.pieces.pine && !geo) { // 절차 소나무: 줄기 + 처진 원뿔 5단 (톱니 테두리) · 꼭짓점 tm 0 줄기 / 1 잎
        const P = [], Nn = [], TM = [], I = [];
        const ring = (y, r, n, t, jag) => { const b = P.length / 3; for (let k = 0; k <= n; k++) { const a = k / n * 2 * PI, rr = r * (1 + (k % 2 ? -jag : jag)); P.push(Math.cos(a) * rr, y, Math.sin(a) * rr); Nn.push(Math.cos(a), .35, Math.sin(a)); TM.push(t); } return b; };
        const strip = (b0, b1, n) => { for (let k = 0; k < n; k++) I.push(b0 + k, b1 + k, b1 + k + 1, b0 + k, b1 + k + 1, b0 + k + 1); };
        strip(ring(-.3, .18, 6, 0, 0), ring(2.4, .1, 6, 0, 0), 6);
        for (let j = 0; j < 5; j++) { const y0 = 1.5 + j * 1.25, r = 2.15 - j * .38, n = 12, b0 = ring(y0 - .25, r, n, 1, .12), b1 = ring(y0 + .15, r * .55, n, 1, .05), tip = P.length / 3; P.push(0, y0 + 2.3 - j * .1, 0); Nn.push(0, 1, 0); TM.push(1); strip(b0, b1, n); for (let k = 0; k < n; k++) I.push(b1 + k, tip, b1 + k + 1); }
        geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T3.Float32BufferAttribute(Nn, 3)); geo.setAttribute('tm', new T3.Float32BufferAttribute(TM, 1)); geo.setIndex(I); geo.computeVertexNormals();
        mat = new T3.MeshStandardNodeMaterial({ roughness: .9, metalness: 0 }); mat.name = 'tkwmap:pine';
        const tm = attribute('tm', 'float'), hi = hash(instanceIndex.add(7)), Pw = positionWorld, Nw = normalize(normalWorld);
        mat.positionNode = Fn(() => { const h = positionGeometry.y, s = sin(U.time.mul(.9).add(hi.mul(20))).mul(.012).mul(h.mul(h)); return positionLocal.add(vec3(s, 0, s.mul(.6))); })();
        const al = mix(V3n(.07, .05, .035).mul(nz(Pw.xz.mul(9).add(Pw.y.mul(14))).mul(.5).add(.75)), mix(V3n(.035, .055, .03), V3n(.06, .075, .04), hi).mul(nz(Pw.xz.mul(5).add(Pw.y.mul(3))).mul(.6).add(.7)), tm).toVar();
        mat.colorNode = vec4(al, 1); mat.emissiveNode = lampTerm(Pw, Nw, al, float(0), float(8), float(.5));
      }
      if (!RS.pieces.pine) { RS.pieces.pine = 'proc'; trees = new T3.InstancedMesh(geo, mat, T.length); trees.name = 'tkwmap:pines';
      T.forEach((t, i) => { const s = t[2]; tmpQ.setFromAxisAngle(Yax, (i * 2.399) % (2 * PI)); tmpS.setScalar(s); tmpP.set(t[0], gh(t[0], t[1]), t[1]); tmpM.compose(tmpP, tmpQ, tmpS); trees.setMatrixAt(i, tmpM); });
      trees.instanceMatrix.needsUpdate = true; trees.computeBoundingSphere(); trees.castShadow = trees.receiveShadow = true; root.add(trees); }
    }

    const terrMat = (() => { // ── 지형 (geo.terrain: 법선 · 흙/풀/솔잎/바위 비율 · 지평선 AO) — 아스팔트 길 · 연병장 · 헬기장 표시는 TSL (같은 ROADS / PARADE / HELI 값) ──
      const mt = new T3.MeshStandardNodeMaterial({ roughness: .9, metalness: 0 }); mt.name = 'tkwmap:terrain';
      const sp = attribute('spl', 'vec4'), P = positionWorld, Nw = normalize(normalWorld), S = RSV();
      const sdb = (p, b) => { const c = vec2((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), h = vec2((b[2] - b[0]) / 2, (b[3] - b[1]) / 2), d = abs(p.sub(c)).sub(h); return length(max(d, vec2(0))).add(min(max(d.x, d.y), 0)); };
      mt.colorNode = Fn(() => {
        const px = length(fwidth(P)).add(1e-4).toVar(), a = nz(P.xz.mul(.05)), b = nz(P.xz.mul(.37)).mul(.6).add(nz(P.xz.mul(1.7)).mul(.4)), u1 = P.xz.mul(.33), u2 = P.xz.mul(.071);
        const gr = TX.grass.sample(u1).rgb.mul(TX.grass.sample(u2).rgb.mul(1.6).add(.2)).mul(V3n(1.25, 1.0, 2.2)).mul(a.mul(.4).add(.8));
        const dirt = TX.dirt.sample(u1).rgb.mul(V3n(1.9, 2.5, 4.2)).mul(b.mul(.3).add(.85)).mul(ss(.6, .78, nz(P.xz.mul(.11).add(3))).mul(-.35).add(1));
        const ndl = TX.dirt.sample(u1.mul(1.4)).rgb.mul(V3n(.9, 1.0, 1.3)).mul(b.mul(.4).add(.7)), rock = TX.rock.sample(P.xz.mul(.11)).rgb.mul(1.5).mul(a.mul(.3).add(.85));
        const al = S.al; al.assign(mix(mix(mix(gr, dirt, sp.b), ndl, sp.g.mul(sp.b.oneMinus())), rock, sp.r)); S.r.assign(.92); S.ks.assign(.02);
        let road = float(1e9); for (const q of ROADS) road = min(road, sdb(P.xz, q));
        const rd = ss(-.1, px.add(.25), road).oneMinus(), pud = PT.sample(P.xz.mul(.045)).a, wet = ss(.25, .6, pud).mul(uWet).toVar();
        const asp = TX.asphalt.sample(P.xz.mul(.25)).rgb.mul(1.7).mul(b.mul(.3).add(.85)).mul(wet.mul(-.45).add(1));
        al.assign(mix(al, asp, rd)); S.r.assign(mix(S.r, mix(float(.72), float(.06), wet), rd)); S.ks.assign(mix(S.ks, mix(float(.08), float(1.4), wet), rd));
        const pa = ss(-.05, px.add(.1), sdb(P.xz, PARADE)).oneMinus(), jt = abs(fract(P.xz.div(4)).sub(.5)).mul(4), cn = TX.concrete.sample(P.xz.mul(.3)).rgb.mul(1.25);
        al.assign(mix(al, cn.mul(b.mul(.25).add(.85)).mul(ss(0, px.add(.06), min(jt.x, jt.y)).oneMinus().mul(-.4).add(1)), pa)); S.r.assign(mix(S.r, float(.85), pa));
        const hp = P.xz.sub(vec2(M.HELI.p[0], M.HELI.p[2])), hr = length(hp), hm = ss(9, 9.4, hr).oneMinus();
        al.assign(mix(al, cn.mul(1.05), hm)); const ring = ss(.25, px.add(.25), abs(hr.sub(7.6))).oneMinus().mul(hm); al.assign(mix(al, V3n(.7, .55, .1), ring.mul(.9)));
        const h = abs(hp), Hm = max(h.y.lessThan(2.6).and(abs(h.x.sub(1.3)).lessThan(.32)).select(1, 0), h.x.lessThan(1.3).and(h.y.lessThan(.32)).select(1, 0)).mul(hm); al.assign(mix(al, V3n(.75, .75, .72), Hm.mul(.9)));
        al.assign(al.mul(mix(float(.55), float(1), sp.a)));
        return vec4(al, 1);
      })();
      mt.roughnessNode = S.r; mt.aoNode = sp.a;
      mt.normalNode = normalize(mix(normalize(TS.normalViewGeometry), normalMap(DN.sample(uv()), vec2(.6)), .7));
      mt.emissiveNode = lampTerm(P, Nw, S.al, S.ks, float(60), float(0));
      return mt;
    })();
    const tg0 = new T3.BufferGeometry(); tg0.setAttribute('position', new T3.Float32BufferAttribute([0, -50, 0, 1, -50, 0, 0, -50, 1], 3)); tg0.setAttribute('normal', new T3.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); tg0.setAttribute('spl', new T3.BufferAttribute(new Uint8Array(12), 4, true)); tg0.setAttribute('uv', new T3.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); // 자리표시 (풀 작업이 끝나면 바꿈 · 같은 속성 → 같은 파이프라인)
    const terr = new T3.Mesh(tg0, terrMat); terr.name = 'tkwmap:terrain'; terr.receiveShadow = true; terr.frustumCulled = false; root.add(terr);

    const grassGeo = (() => { const P = [], C = [], I = []; for (let k = 0; k < 5; k++) { const a = k / 5 * PI + .3, c = Math.cos(a), s = Math.sin(a), w = .05, h = .32 + (k % 3) * .09, lean = (k % 2 ? .07 : -.05), b = P.length / 3; P.push(-c * w, 0, -s * w, c * w, 0, s * w, lean * s, h, -lean * c); C.push(0, 0, 1); I.push(b, b + 1, b + 2); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('gh', new T3.Float32BufferAttribute(C, 1)); g.setIndex(I); g.computeBoundingSphere(); return g; })(); // ── 풀 · 솔잎 덤불 · 돌 (geo.scatter, Q.veg) ──
    const fernGeo = (() => { const P = [], I = []; for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI, c = Math.cos(a), s = Math.sin(a), b = P.length / 3; P.push(-s * .06, .02, c * .06, s * .06, .02, -c * .06, c * .55, .28, s * .55, c * .75, .12, s * .75); I.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; })();
    const rockGeo = (() => { const g = new T3.IcosahedronGeometry(.5, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .75 + .25 * Math.sin(x * 9.1 + z * 5.3) * Math.cos(y * 7.7); p.setXYZ(i, x * k * 1.2, Math.max(-.1, y * k * .55), z * k); } g.computeVertexNormals(); return g; })();
    const vegMat = (kind) => {
      const mt = new T3.MeshStandardNodeMaterial({ roughness: .85, metalness: 0, side: kind === 'rock' ? T3.FrontSide : T3.DoubleSide }); mt.name = 'tkwmap:' + kind;
      const hi = hash(instanceIndex.add(kind === 'grass' ? 3 : 11)), Pw = positionWorld, Nw = normalize(normalWorld);
      mt.positionNode = Fn(() => { const pl = positionLocal, h = positionGeometry.y, dl = length(pl.sub(cameraPosition)), fade = ss(70, 48, dl), sw = kind === 'rock' ? vec3(0) : vec3(sin(U.time.mul(1.7).add(hi.mul(31)).add(pl.x.mul(.2))), 0, cos(U.time.mul(1.3).add(hi.mul(17)).add(pl.z.mul(.2)))).mul(h.mul(h).mul(.25)); return kind === 'rock' ? pl : pl.add(sw).sub(vec3(0, fade.oneMinus().mul(.6), 0)); })();
      const al = (kind === 'grass' ? mix(V3n(.04, .055, .02), V3n(.075, .075, .03), hi).mul(positionGeometry.y.mul(1.1).add(.55)) : kind === 'fern' ? mix(V3n(.07, .05, .03), V3n(.04, .06, .03), hi).mul(.9) : TX.rock.sample(Pw.xz.add(Pw.y).mul(.7)).rgb.mul(1.6).mul(hi.mul(.4).add(.7))).toVar();
      mt.colorNode = vec4(al, 1); mt.emissiveNode = lampTerm(Pw, Nw, al, float(kind === 'rock' ? .03 : 0), float(20), float(0)); return mt;
    };
    const veg = { grass: { geo: grassGeo, mat: vegMat('grass'), mesh: null }, fern: { geo: fernGeo, mat: vegMat('fern'), mesh: null }, rock: { geo: rockGeo, mat: vegMat('rock'), mesh: null } };
    for (const k in veg) { const v = veg[k], m = new T3.InstancedMesh(v.geo, v.mat, 1); m.count = 0; m.name = 'tkwmap:' + k; m.receiveShadow = true; m.castShadow = k === 'rock'; m.frustumCulled = false; root.add(m); v.mesh = m; G.warm(m); }

    const NOI3 = G.pool && G.pool.vol ? await G.pool.vol() : null, uBL = uniformArray([30, 30, 30, 30], 'float'); // ── 탐조등 빛기둥 (해석적 원뿔: 시선이 원뿔 축을 지나는 길이 × 먼지 잡음) · 등 후광 ──
    const beamMat = (() => {
      const mt = new T3.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T3.BackSide, blending: T3.AdditiveBlending }); mt.name = 'tkwmap:beam'; mt.fog = true;
      const sid = attribute('sid', 'float'), cz = attribute('cz', 'vec3');
      const elem = k => { const ia = int(sid).mul(2).add(k); return uSP.element(ia); };
      mt.positionNode = Fn(() => { const a = elem(0), b = elem(1), dr = b.xyz, up = select(abs(dr.y).greaterThan(.95), vec3(1, 0, 0), vec3(0, 1, 0)), ex = normalize(cross(up, dr)), ey = cross(dr, ex), tn = sqrt(max(a.w.mul(a.w).oneMinus(), 0)).div(max(a.w, .01)), L = uBL.element(int(sid)); return a.xyz.add(dr.mul(cz.z).mul(L)).add(ex.mul(cz.x).add(ey.mul(cz.y)).mul(cz.z).mul(L).mul(tn).mul(1.05)); })();
      mt.colorNode = Fn(() => {
        const a = elem(0), b = elem(1), P = positionWorld, C = cameraPosition, v = normalize(P.sub(C)), D = b.xyz, w0 = C.sub(a.xyz), bb = dot(v, D), dd = dot(v, w0), ee = dot(D, w0), den = max(bb.mul(bb).oneMinus(), 1e-4);
        const tA = ee.sub(bb.mul(dd)).div(den).max(0), sV = bb.mul(ee).sub(dd).div(den).max(0), q = C.add(v.mul(sV)).sub(a.xyz.add(D.mul(tA))), dAx = length(q), tn = sqrt(max(a.w.mul(a.w).oneMinus(), 0)).div(max(a.w, .01)), rad = tA.mul(tn).add(.08);
        const ch = sqrt(max(dAx.div(rad).mul(dAx.div(rad)).oneMinus(), 0)), L = uBL.element(int(sid)), along = clamp(tA.div(max(L, 1)), 0, 1);
        const mpos = a.xyz.add(D.mul(tA)), n3 = NOI3 ? texture3D(NOI3, mpos.mul(.045).add(vec3(U.time.mul(.012), U.time.mul(-.006), U.time.mul(.009)))).r : nz(mpos.xz.mul(3).add(mpos.y)), dust = n3.mul(.9).add(.35);
        const k = pow(along.oneMinus(), 1.4).mul(.8).add(.08).mul(ch.mul(ch.sqrt())).mul(dust).mul(abs(b.w)).mul(.0065).mul(tA.mul(.25).min(1)).mul(ss(1, .72, along)); // 끝 28 % 는 서서히 사라짐 (땅에 안 닿는 빛기둥 · 원뿔 안에서 본 끝이 하늘에 곧은 경계로 보였음) · 옆 가장자리도 부드럽게 (ch^1.5)
        return vec4(V3n(.55, .62, .75).mul(k), 1);
      })();
      return mt;
    })();
    let beams = null;
    { const P = [], SID = [], CZ = [], I = [], NS = 24; for (let s = 0; s < 4; s++) { const b = P.length / 3; P.push(0, 0, 0); SID.push(s); CZ.push(0, 0, 0); for (let k = 0; k <= NS; k++) { const a = k / NS * 2 * PI; P.push(0, 0, 0); SID.push(s); CZ.push(Math.cos(a), Math.sin(a), 1); } for (let k = 0; k < NS; k++) I.push(b, b + 1 + k, b + 2 + k); }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('sid', new T3.Float32BufferAttribute(SID, 1)); g.setAttribute('cz', new T3.Float32BufferAttribute(CZ, 3)); g.setIndex(I);
      beams = new T3.Mesh(g, beamMat); beams.name = 'tkwmap:beams'; beams.frustumCulled = false; beams.renderOrder = 5; root.add(beams); }
    let halos = null; const HS = []; // 후광: 가로등 · 실내등 · 탐조등 머리 (화면을 향한 사각형 · 더하기)
    {
      const P = [], CO = [], CL = [], SZ = [], I = [];
      const add = (p, c, s, kind) => { const b = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p[0], p[1], p[2]); CO.push(x, y, kind); CL.push(c[0], c[1], c[2]); SZ.push(s); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); HS.push(kind); };
      for (const l of M.lamps) add(l.zn ? [l.p[0], l.p[1] + .2, l.p[2]] : [l.p[0], l.p[1] + .16, l.p[2]], l.c.map(v => v * l.I), l.zn ? .7 : 1.2, -1);
      M.spots.forEach((s, i) => add(s.o, [.82, .9, 1], 1.6, i));
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('co', new T3.Float32BufferAttribute(CO, 3)); g.setAttribute('hc', new T3.Float32BufferAttribute(CL, 3)); g.setAttribute('hs', new T3.Float32BufferAttribute(SZ, 1)); g.setIndex(I); g.computeBoundingSphere();
      const mt = new T3.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending }); mt.name = 'tkwmap:halo';
      const co = attribute('co', 'vec3'), hc = attribute('hc', 'vec3'), hs = attribute('hs', 'float');
      mt.vertexNode = Fn(() => { const mv = cameraViewMatrix.mul(vec4(positionGeometry, 1)), d = length(mv.xyz), s = hs.mul(d.mul(.012).add(1)); return cameraProjectionMatrix.mul(vec4(mv.xy.add(co.xy.mul(s)), mv.z.add(s.mul(.6)), 1)); })();
      mt.colorNode = Fn(() => {
        const r = length(co.xy), core = exp(r.mul(r).mul(-14)), glow = exp(r.mul(-4.5)).mul(r.oneMinus().max(0)), kind = co.z;
        const sk = select(kind.lessThan(-.5), float(1), Fn(() => { const ia = int(max(kind, 0)).mul(2), a = uSP.element(ia), b = uSP.element(ia.add(1)), bw = abs(b.w), toC = normalize(cameraPosition.sub(a.xyz)); return pow(max(dot(toC, b.xyz), 0), 6).mul(bw).mul(.12).add(bw.greaterThan(0).select(.15, 0)); })());
        return vec4(hc.mul(core.mul(.9).add(glow.mul(.35))).mul(sk).mul(.6), 1);
      })();
      halos = new T3.Mesh(g, mt); halos.name = 'tkwmap:halos'; halos.frustumCulled = false; halos.renderOrder = 6; root.add(halos);
    }

    let colv = null; // ── ?colview=1 : 충돌 상자 S (빨강) · 시야 상자 LOS (초록) 겹쳐 그림 ──
    if (G.params && G.params.get('colview') === '1') {
      const P = [], C = [], E = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      const addB = (b, c) => { const v = k => [k & 1 ? b[3] : b[0], k & 4 ? b[4] : b[1], k & 2 ? b[5] : b[2]]; for (const [p, q] of E) { P.push(...v(p), ...v(q)); C.push(...c, ...c); } };
      for (const b of S) addB(b, [3, .2, .1]); for (const b of LOS) addB(b, [.2, 2, .3]);
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(C, 3));
      const mt = new T3.LineBasicNodeMaterial({ vertexColors: true, depthTest: false, transparent: true }); mt.name = 'tkwmap:colview'; colv = new T3.LineSegments(g, mt); colv.renderOrder = 20; colv.frustumCulled = false; root.add(colv);
    }

    for (const o of root.children) if (o !== root) { G.warm(o); RS.meshes++; }
    R = { AM, root, solid, fence, trees, pines, terr, veg, beams, halos, heads, colv, uLP, uLC, uSP, uLN, uWet, uGlow, uIt, uIt4, uNight, uBL, order: new Int32Array(M.lamps.length), dd: new Float32Array(M.lamps.length), tKey: '', vKey: '', tGen: 0, vGen: 0, H: null };
    tier(G.Q || Q);
  }

  const alphaMode = m => { if (m._am) return; m._am = 1; m.alphaHash = false; m.transparent = true; m.depthWrite = false; m.alphaTest = .02; m.needsUpdate = true; }; // 철망: 모든 등급 = 해석적 덮임 비율로 섞기 (alpha hash 는 TRAA 가 덜 모인 프레임 · 6 프레임 시험 화면에서 땅 · 나무 위 점무늬로 보였음) · 깊이는 안 씀 (뒤 빛기둥이 가려지지 않게) — 한 번만 · 지형 · 풀 (풀 작업) — 등급마다 격자 크기 · AO · 풀 밀도 (캐시: 같은 키면 다시 안 함)
  const TGRID = t => t <= 1 ? [72, 112, 0] : t <= 3 ? [112, 176, 8] : t <= 6 ? [160, 256, 16] : [224, 352, 16]; // [고리 nr, 방향 na, AO 방향 수] (AO 걸음 = 방향 × 2)
  const hCache = new Map();
  function heights(nr, na, r0, pw) { // 주 스레드: 진짜 gh 를 격자로 샘플 (구간마다 한 번 · 캐시)
    const key = nr + ':' + na; let h = hCache.get(key); if (h) return h;
    h = new Float32Array((nr + 1) * na);
    for (let j = 0; j <= nr; j++) { const r = r0 * (j / nr) ** pw; for (let a = 0; a < na; a++) { const t = a / na * 2 * PI; h[j * na + a] = gh(cos(t) * r, sin(t) * r); } }
    hCache.set(key, h); return h;
  }
  function tier(Q) {
    if (!R) return;
    const t = Q.tier || 1, wd = typeof navigator !== 'undefined' && navigator.webdriver, step = G.params && G.params.has('step');
    for (const m of R.pines.near) m.visible = t >= 4; for (const m of R.pines.far) m.visible = t < 4; // A2 소나무: 가까운 나무 lod0 은 t ≥ 4
    R.uLN.value = t <= 1 ? 12 : t <= 2 ? 20 : NL_ALL; R.uWet.value = t >= 3 ? 1 : .35; RS.tier = t; RS.lamps = R.uLN.value;
    const [nr, na, ad] = TGRID(wd && t <= 1 ? 1 : t), r0 = 2800, pw = 2.15, tk = nr + ':' + na + ':' + ad;
    if (tk !== R.tKey) { // 지형
      R.tKey = tk; const gen = ++R.tGen, H = heights(nr, na, r0, pw), T0 = performance.now(), n = G.pool ? Math.max(1, Math.min(8, G.pool.size || 1)) : 1, rows = nr + 1, per = Math.ceil(rows / n), args = [];
      const base = { kind: 'polar', nr, na, r0, pw, cx: 0, cz: 0, ao: ad ? { dirs: ad, steps: ad * 2, len: 260 } : 0, rock: [150, 400, .85, .6], band: [66, 80], dirt: [-FX - .5, -FZ - .5, FX + .5, FZ + .5, 1.5] };
      for (let j = 0; j < rows; j += per) args.push(Object.assign({ h: H, j0: j, j1: Math.min(rows, j + per) }, base));
      const run = G.pool && G.pool.map ? G.pool.map('geo.terrain', args) : Promise.resolve(args.map(a => TERRAIN(a).result));
      G.track(run.then(parts => {
        if (gen !== R.tGen) return;
        const N = rows * na, pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), spl = new Uint8Array(N * 4);
        for (const p of parts) { const o = p.j0 * na; pos.set(p.pos, o * 3); nrm.set(p.nrm, o * 3); spl.set(p.spl, o * 4); }
        const I = new Uint32Array(nr * na * 6); let k = 0;
        for (let j = 0; j < nr; j++) for (let a = 0; a < na; a++) { const a1 = (a + 1) % na, i0 = j * na; I[k++] = i0 + a; I[k++] = i0 + na + a1; I[k++] = i0 + na + a; I[k++] = i0 + a; I[k++] = i0 + a1; I[k++] = i0 + na + a1; }
        const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.BufferAttribute(nrm, 3)); g.setAttribute('spl', new T3.BufferAttribute(spl, 4, true)); { const uvA = new Float32Array(N * 2); for (let i = 0; i < N; i++) { uvA[i * 2] = pos[i * 3] * .5; uvA[i * 2 + 1] = pos[i * 3 + 2] * .5; } g.setAttribute('uv', new T3.BufferAttribute(uvA, 2)); } g.setIndex(new T3.BufferAttribute(I, 1)); g.computeBoundingSphere(); // uv = 세계 xz / 2 m (세부 법선 탄젠트)
        const old = R.terr.geometry; R.terr.geometry = g; old.dispose();
        RS.terrain = { verts: N, tris: nr * na * 2, ao: ad ? ad + '×' + ad * 2 : 0, jobs: args.length, ms: Math.round(performance.now() - T0) };
      }));
    }
    const vg = Q.veg || 0, vk = vg + ':' + nr;
    if (vk !== R.vKey) { // 풀 · 덤불 · 돌
      R.vKey = vk; const gen = ++R.vGen, T0 = performance.now();
      if (!(vg > 0) || (wd && step && t <= 1)) { for (const k in R.veg) R.veg[k].mesh.count = 0; RS.scatter = { grass: 0, fern: 0, rock: 0 }; }
      else {
        const rects = []; for (const q of ROADS) rects.push(q[0] - .6, q[1] - .6, q[2] + .6, q[3] + .6); rects.push(PARADE[0] - .4, PARADE[1] - .4, PARADE[2] + .4, PARADE[3] + .4);
        for (const b of S) if (b[1] < .6 && (b[3] - b[0]) * (b[5] - b[2]) > .05) rects.push(b[0] - .25, b[2] - .25, b[3] + .25, b[5] + .25);
        const circ = [M.HELI.p[0], M.HELI.p[2], 10.2, M.START.p[0], M.START.p[2], 1.2]; for (const tr of M.trees) if (hypot(tr[0], tr[1]) < 200) circ.push(tr[0], tr[1], .5 * tr[2]);
        const H = heights(nr, na, r0, pw);
        const a = { seed: 5150 + t, kind: 'polar', h: H, nr, na, r0, pw, cx: 0, cz: 0, band: [66, 80], inner: [-FX, -FZ, FX, FZ], rects: new Float32Array(rects), circ: new Float32Array(circ), maxSlope: .7,
          kinds: [{ n: Math.round(46000 * vg), r1: 175, d: .45, s0: .7, s1: 1.4, w: 'grass', inner: .05 }, { n: Math.round(7000 * vg), r1: 190, d: 1.1, s0: .6, s1: 1.3, w: 'band' }, { n: Math.round(1400 * vg), r1: 190, d: 2.2, s0: .25, s1: .9, w: 'any', inner: .02 }] };
        const run = G.pool && G.pool.run ? G.pool.run('geo.scatter', a) : Promise.resolve(SCATTER(a).result);
        G.track(run.then(r => {
          if (gen !== R.vGen) return;
          ['grass', 'fern', 'rock'].forEach((k, i) => {
            const v = R.veg[k], d = r.kinds[i], n = d.n, old = v.mesh;
            const m = new T3.InstancedMesh(v.geo, v.mat, Math.max(1, n)); m.instanceMatrix = new T3.InstancedBufferAttribute(n ? d.m : new Float32Array(16), 16); m.count = n; m.name = old.name; m.receiveShadow = true; m.castShadow = old.castShadow; m.frustumCulled = false;
            R.root.remove(old); old.dispose(); R.root.add(m); v.mesh = m;
          });
          RS.scatter = { grass: r.kinds[0].n, fern: r.kinds[1].n, rock: r.kinds[2].n, ms: Math.round(performance.now() - T0) };
          if (G.ready) G.warmAsync();
        }));
      }
    }
  }
  const NL_ALL = 32;
  function sync3() { // prepare: 매 프레임 (할당 없음) — 등 (카메라에서 가까운 순) · 탐조등 · 정보 · 그림자 탐조등 · 탐조등 머리
    const r = R, c = G.cam.pos, Ls = M.lamps, n = Ls.length, od = r.order, dd = r.dd;
    for (let i = 0; i < n; i++) { const p = Ls[i].p; dd[i] = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; od[i] = i; }
    for (let i = 1; i < n; i++) { const v = od[i], dv = dd[v]; let j = i - 1; while (j >= 0 && dd[od[j]] > dv) { od[j + 1] = od[j]; j--; } od[j + 1] = v; } // 삽입 정렬 (할당 없음)
    const NLn = Math.min(32, n);
    for (let k = 0; k < 32; k++) { const P = r.uLP.array[k], C = r.uLC.array[k]; if (k < NLn) { const l = Ls[od[k]]; P.set(l.p[0], l.p[1], l.p[2], l.r); C.set(l.c[0] * l.I, l.c[1] * l.I, l.c[2] * l.I, l.zn); } else { P.set(0, -1e4, 0, 1); C.set(0, 0, 0, -9); } }
    const sp = G.spots || [], nsh = Math.min(sp.length, 2); let used0 = -1, used1 = -1;
    if (nsh) { let b0 = -1, b1 = -1, d0 = 1e18, d1 = 1e18; M.spots.forEach((s, i) => { if (!s.on || !s.hit) return; const d = (s.hit[0] - c[0]) ** 2 + (s.hit[2] - c[2]) ** 2 + .3 * ((s.o[0] - c[0]) ** 2 + (s.o[2] - c[2]) ** 2); if (d < d0) { d1 = d0; b1 = b0; d0 = d; b0 = i; } else if (d < d1) { d1 = d; b1 = i; } }); used0 = b0; used1 = nsh > 1 ? b1 : -1; }
    M.spots.forEach((s, i) => { const a = r.uSP.array[i * 2], b = r.uSP.array[i * 2 + 1], d = s.dir || [0, -1, 0]; a.set(s.o[0], s.o[1], s.o[2], s.cs); b.set(d[0], d[1], d[2], s.on ? (i === used0 || i === used1 ? -s.I : s.I) : 0); r.uBL.array[i] = s.len || 30; }); // 빛기둥 · 후광은 켜진 탐조등 모두 (음수 = 진짜 SpotLight 가 바닥을 비춤 → 해석 항은 건너뜀)
    for (let k = 0; k < sp.length; k++) {
      const L = sp[k], i = k === 0 ? used0 : k === 1 ? used1 : -1;
      if (i < 0) { L.intensity = 0; continue; }
      const s = M.spots[i]; L.position.set(s.o[0], s.o[1], s.o[2]); L.target.position.set(s.o[0] + s.dir[0] * 40, s.o[1] + s.dir[1] * 40, s.o[2] + s.dir[2] * 40); L.target.updateMatrixWorld();
      L.color.setRGB(.82, .9, 1); L.angle = .125; L.penumbra = .45; L.distance = 0; L.decay = 2; L.intensity = s.I * PI * 420;
    }
    RS.spotsShadow = (used0 >= 0 ? 1 : 0) + (used1 >= 0 ? 1 : 0);
    r.uIt.value.set(M.items_on[0], M.items_on[1], M.items_on[2], M.items_on[3]); r.uIt4.value = M.items_on[4];
    r.uNight.value = G.Q && G.Q.tier >= 3 ? 1 : .4;
    for (const h of r.heads) { const s = M.spots[h.i]; if (!s) continue; h.y.rotation.y = s.yaw - h.yaw; if (h.h) h.h.rotation.x = -s.pit; h.lens.forEach((l, k) => { l.emissiveIntensity = s.on ? h.e0[k] : 0; }); }
    const inf = G.R && G.R.info && G.R.info.render; if (inf) { RS.draws = inf.drawCalls; RS.tris = inf.triangles; }
  }
  let farSet = 0, farOld;
  function farPlane() { // 구간마다 근 · 원 평면: 기지 = 원 4.2 km (지형 2.8 km + 안개) · 기지를 끄면 원래 값으로
    if (M.on && !farSet) { farSet = 1; farOld = G.cam.far; }
    if (M.on) G.cam.far = 4200;
    else if (farSet) { farSet = 0; if (farOld === undefined) delete G.cam.far; else G.cam.far = farOld; }
  }

  G.register('tkwmap', {
    async init() {
      try { build(); } catch (e) { G.err('[tkwmap] build ' + (e.stack || e)); }
      M.stats = { verts: nv, tris: X.length / 3, boxes: S.length, los: LOS.length, lamps: M.lamps.length, trees: M.trees.length };
      for (const s of M.spots) spotDir(s);
      if (T3 && G.scene) try { await mk3(); } catch (e) { G.err('[tkwmap] 3D ' + (e.stack || e)); }
      V = X = PV = null;
    },
    onQuality(Q) { try { tier(Q); } catch (e) { G.err('[tkwmap] quality ' + (e.stack || e)); } },
    update() { try { peopleLights(); farPlane(); } catch (e) { G.err('[tkwmap] ' + (e.stack || e)); } },
    prepare() { if (!R) return; const on = !!M.on; R.root.visible = on; if (on) try { sync3(); } catch (e) { G.err('[tkwmap] ' + (e.stack || e)); } else if (R.was) for (const L of G.spots || []) L.intensity = 0; R.was = on; }, // 기지를 끄는 순간 한 번만 그림자 탐조등을 끔 (다른 구간이 G.spots 를 쓸 수 있음)
  }, 'story');
}
