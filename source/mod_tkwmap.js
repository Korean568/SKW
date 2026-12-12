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
  let V = [], X = [], nv = 0;
  const S = M.boxes, LOS = []; // S: 충돌 상자 [x0,y0,z0,x1,y1,z1] (사람이 못 지나감 · 시야도 막음) · LOS: 시야만 막는 것 (나무 잎)
  const vt = (p, n, c, m) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m); return nv++; };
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
    cyl(x, z, 0, h, .07, 6, C.met, 4, 0);
    box(x - .1, h - .05, z - .1, x + .55, h + .05, z + .1, C.met, 4, { solid: false });
    box(x + .3, h - .14, z - .14, x + .62, h - .05, z + .14, [7, 4.4, 2.1], 9, { solid: false });
    S.push([x - .12, 0, z - .12, x + .12, h, z + .12]);
    M.lamps.push({ p: [x + .46, h - .3, z], c: o.c || [1, .62, .3], I: o.I || 2, r: o.r || 18, zn: 0 });
  };
  const inLamp = (x, y, z, zn, I = 1.5, r = 9, c = [1, .82, .58]) => { // 실내등: 천장 등 + 빛
    box(x - .45, y - .06, z - .12, x + .45, y, z + .12, [6, 5.2, 4], 9, { solid: false });
    M.lamps.push({ p: [x, y - .25, z], c, I, r, zn });
  };
  const crate = (x, z, s = 1.2, h = s, yaw = 0) => grp(x, z, yaw, () => { box(-s / 2, 0, -s / 2, s / 2, h, s / 2, C.wood, 3); box(-s / 2 - .01, h * .45, -s / 2 - .01, s / 2 + .01, h * .55, s / 2 + .01, C.woodD, 3, { solid: false }); });
  const sandbags = (x, z, len, yaw = 0, h = 1.05) => grp(x, z, yaw, () => {
    for (let r = 0; r < 3; r++) for (let k = 0; k < len / .6; k++) {
      const u = -len / 2 + k * .6 + (r % 2) * .3; if (u + .58 > len / 2 + .01) continue;
      box(u, r * .35, -.32, u + .58, r * .35 + .34, .32, C.sand, 11, { solid: false });
    }
    S.push([-len / 2, 0, -.32, len / 2, h, .32]);
  });
  const drum = (x, z, c = C.ol) => { cyl(x, z, 0, .9, .3, 10, c, 4); S.push([x - .3, 0, z - .3, x + .3, .9, z + .3]); };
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
    V = []; X = []; nv = 0; S.length = 0; LOS.length = 0; M.lamps.length = 0; M.trees.length = 0; M.items.length = 0;
    // 지면: 극좌표 격자 (가운데 촘촘 · 3 km)
    {
      const NR = 96, NA = 144, R0 = 2800, rr = j => j === 0 ? 0 : R0 * (j / NR) ** 2.15, base = nv;
      for (let j = 0; j <= NR; j++) for (let a = 0; a < NA; a++) {
        const r = rr(j), an = a / NA * 2 * PI, x = cos(an) * r, z = sin(an) * r, e = max(.5, r * .01);
        const n = [gh(x - e, z) - gh(x + e, z), 2 * e, gh(x, z - e) - gh(x, z + e)], L = hypot(...n);
        vt([x, gh(x, z), z], [n[0] / L, n[1] / L, n[2] / L], [1, 1, 1], 0);
      }
      for (let j = 0; j < NR; j++) for (let a = 0; a < NA; a++) { const a1 = (a + 1) % NA, i0 = base + j * NA; X.push(i0 + a, i0 + NA + a, i0 + NA + a1, i0 + a, i0 + NA + a1, i0 + a1); }
    }
    // 울타리: 기둥 3 m 마다 · 철망 · 윗단 철조망 받침 (서쪽 구멍 · 남쪽 정문)
    {
      const post = (x, z) => { box(x - .06, 0, z - .06, x + .06, FH + .45, z + .06, C.met, 4, { solid: false }); };
      const run = (ax, az, bx, bz, gaps) => { // 한 변: 철망 판 (구멍은 비움)
        const L = hypot(bx - ax, bz - az), n = Math.ceil(L / 3), dx = (bx - ax) / n, dz = (bz - az) / n, nrm = [-(bz - az) / L, 0, (bx - ax) / L];
        for (let k = 0; k <= n; k++) post(ax + dx * k, az + dz * k);
        for (let k = 0; k < n; k++) {
          const x0 = ax + dx * k, z0 = az + dz * k, x1 = x0 + dx, z1 = z0 + dz, u0 = abs(bx - ax) > 0 ? x0 : z0, u1 = abs(bx - ax) > 0 ? x1 : z1;
          if (gaps.some(g => min(u0, u1) < g[1] - .01 && max(u0, u1) > g[0] + .01)) continue;
          quad([x0, .05, z0], [x0, FH, z0], [x1, FH, z1], [x1, .05, z1], nrm, [.5, .52, .5], 6);
          quad([x0, FH, z0], [x0 + nrm[0] * .35, FH + .4, z0 + nrm[2] * .35], [x1 + nrm[0] * .35, FH + .4, z1 + nrm[2] * .35], [x1, FH, z1], [nrm[0], .7, nrm[2]], [.45, .45, .45], 6);
        }
      };
      run(-FX, FZ, FX, FZ, []); run(FX, -FZ, FX, FZ, []); run(-FX, -FZ, -FX, FZ, [HOLE]); run(-FX, -FZ, FX, -FZ, [[-GATE, GATE]]);
      // 충돌: 변마다 얇은 상자 (구멍 제외)
      S.push([-FX - .1, 0, FZ - .1, FX + .1, FH + .4, FZ + .1], [FX - .1, 0, -FZ - .1, FX + .1, FH + .4, FZ + .1]);
      S.push([-FX - .1, 0, -FZ - .1, -FX + .1, FH + .4, HOLE[0]], [-FX - .1, 0, HOLE[1], -FX + .1, FH + .4, FZ + .1]);
      S.push([-FX - .1, 0, -FZ - .1, -GATE, FH + .4, -FZ + .1], [GATE, 0, -FZ - .1, FX + .1, FH + .4, -FZ + .1]);
      // 정문: 닫힌 철문 두 짝 + 차단기
      for (const sd of [-1, 1]) { quad([0, .05, -FZ], [0, FH - .3, -FZ], [sd * GATE, FH - .3, -FZ], [sd * GATE, .05, -FZ], [0, 0, 1], [.55, .57, .55], 6); box(sd * GATE - .15, 0, -FZ - .15, sd * GATE + .15, FH + .2, -FZ + .15, C.conD, 1); }
      box(-GATE, FH - .35, -FZ - .05, GATE, FH - .25, -FZ + .05, C.met, 4, { solid: false });
      S.push([-GATE, 0, -FZ - .1, GATE, FH, -FZ + .1]);
      box(-3.6, .95, -FZ + 2.2, 3.6, 1.08, -FZ + 2.32, C.red, 4, { solid: false }); // 차단기 (빨강)
      // 뚫린 구멍: 찢어져 말린 철망 자국
      quad([-FX, .05, HOLE[0]], [-FX + .4, 1.1, HOLE[0] + .5], [-FX + .3, 2.0, HOLE[0] + .2], [-FX, FH, HOLE[0]], [1, 0, 0], [.5, .52, .5], 6);
    }
    // 감시탑 4: 다리 · 발판(6 m) · 난간 · 지붕 · 탐조등
    for (const [tx, tz] of M.TOWERS) {
      const sx = tx > 0 ? -1 : 1, sz = tz > 0 ? -1 : 1;
      for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(tx + a * 1.3, tz + b * 1.3, 0, 6, .1, 6, C.woodD, 3, 0, .08);
      box(tx - 1.7, 6, tz - 1.7, tx + 1.7, 6.18, tz + 1.7, C.wood, 3);
      for (const [a, b, c, d] of [[-1.7, -1.7, 1.7, -1.6], [-1.7, 1.6, 1.7, 1.7], [-1.7, -1.7, -1.6, 1.7], [1.6, -1.7, 1.7, 1.7]]) box(tx + a, 6.18, tz + b, tx + c, 7.15, tz + d, C.wood, 3, { solid: false });
      for (const a of [-1, 1]) for (const b of [-1, 1]) box(tx + a * 1.6 - .05, 6.18, tz + b * 1.6 - .05, tx + a * 1.6 + .05, 8.5, tz + b * 1.6 + .05, C.woodD, 3, { solid: false });
      box(tx - 2, 8.5, tz - 2, tx + 2, 8.7, tz + 2, C.rust, 2, { solid: false });
      cyl(tx + sx * 1.1, tz + sz * 1.1, 7.15, 7.5, .09, 6, C.met, 4, 0);
      S.push([tx - 1.45, 0, tz - 1.45, tx + 1.45, 6, tz + 1.45]); // 다리 사이만 막음 (발판 밑까지) — 발판 위 보초의 눈 · 몸이 상자 안에 들지 않게 (안에서 쏜 광선은 늘 막힘)
      for (let k = 0; k < 6; k++) box(tx - .2, k * 1 + .5, tz + sz * 1.35 - .04, tx + .2, k * 1 + .56, tz + sz * 1.35 + .04, C.woodD, 3, { solid: false }); // 사다리 (장식)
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
    box(20.5, 0, -10.5, 23.5, 2.6, -7.5, C.met, 4); // 발전기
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
        cyl(x, z, y - .3, y + 2.2 * s, .18 * s, 5, [.18, .13, .09], 7, 0, .12 * s);
        for (let j = 0; j < 3; j++) cyl(x, z, y + (1.6 + j * 1.9) * s, y + (4.6 + j * 1.9) * s, (2.1 - j * .5) * s, 7, [.07, .1, .06], 7, 0, 0);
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

  /* ── 셰이더 ── */
  const v4 = a => `vec4f(${a.map(x => (+x).toFixed(2)).join(',')})`;
  const WGSL = /* wgsl */`
struct U{t:vec4f,moon:vec4f,mc:vec4f,it:vec4f,it2:vec4f,zh:vec4f,bl:vec4f,zr:array<vec4f,4>,sp:array<vec4f,8>,lm:array<vec4f,64>}; // t: x 시간 y 경보 z 등급 w 정보 반짝임 / moon: xyz 방향 w 세기 / it: 정보 보임 / zh 구역 천장 / bl 빛기둥 길이 / zr 실내 구역 / sp 탐조등 (원점·cos, 방향·세기) / lm 등 (위치·반경, 색·구역)
@group(1)@binding(0)var<uniform>u:U;
struct I{@location(0)p:vec3f,@location(1)n:vec3f,@location(2)c:vec3f,@location(3)m:f32};
struct V{@builtin(position)p:vec4f,@location(0)w:vec3f,@location(1)n:vec3f,@location(2)c:vec3f,@location(3)@interpolate(flat)m:f32};
var<private> RD:array<vec4f,${ROADS.length}>=array<vec4f,${ROADS.length}>(${ROADS.map(v4).join(',')});
fn itemOn(k:i32)->f32{if(k<4){return u.it[k];}return u.it2.x;}
@vertex fn vs(i:I)->V{
var p=i.p;if(i.m>19.5){if(itemOn(i32(i.m-19.5))<.5){p=vec3f(0.,-80.,0.);}}
return V(g.viewProj*vec4f(p,1.),p,i.n,i.c,i.m);
}
fn nz(p:vec2f)->f32{return textureSampleLevel(noiseTex,linSamp,p*.0039,0.).x;}
fn sdb(p:vec2f,b:vec4f)->f32{let c=(b.xy+b.zw)*.5;let h=(b.zw-b.xy)*.5;let d=abs(p-c)-h;return length(max(d,vec2f(0.)))+min(max(d.x,d.y),0.);}
fn zoneOf(P:vec3f)->f32{for(var k=0;k<3;k++){let r=u.zr[k];if(P.y<u.zh[k]&&P.x>r.x&&P.x<r.z&&P.z>r.y&&P.z<r.w){return f32(k+1);}}return 0.;}
fn lamps(P:vec3f,N:vec3f,zn:f32)->vec3f{
var c=vec3f(0.);
for(var k=0;k<32;k++){let a=u.lm[k*2];if(a.w<=0.){continue;}let b=u.lm[k*2+1];if(abs(b.w-zn)>.5){continue;}
let v=a.xyz-P;let d=length(v);let f=max(1.-d/a.w,0.);c+=b.rgb*f*f*(max(dot(N,v/max(d,1e-3)),0.)*.85+.15);}
if(zn<.5){for(var k=0;k<4;k++){let a=u.sp[k*2];let b=u.sp[k*2+1];if(b.w<=0.){continue;}
let v=a.xyz-P;let d=length(v);let L=v/max(d,1e-3);let cs=dot(-L,b.xyz);
c+=vec3f(.82,.9,1.)*b.w*smoothstep(a.w,mix(a.w,1.,.5),cs)*(max(dot(N,L),0.)*.9+.1)/(1.+d*d*.0022);}}
return c;
}
fn ground(P:vec3f,N:vec3f,px:f32,gl:ptr<function,f32>)->vec3f{
let r=length(P.xz);let a=nz(P.xz*.05);let b=nz(P.xz*.37)*.6+nz(P.xz*1.7)*.4;let e=nz(P.xz*6.1);
let inb=step(abs(P.x),${FX + .5})*step(abs(P.z),${FZ + .5});
var dirt=mix(vec3f(.25,.23,.2),vec3f(.33,.3,.26),b)*(.85+.3*e*clamp(1.-px*30.,0.,1.));
dirt=mix(dirt,vec3f(.18,.16,.14),smoothstep(.6,.78,nz(P.xz*.11+3.))*.6);
var gr=mix(vec3f(.09,.11,.06),vec3f(.14,.14,.08),b)*(.8+.4*a);
let fs=smoothstep(${FX + 2},${FX + .5},abs(P.x))*smoothstep(${FZ + 2},${FZ + .5},abs(P.z));
var al=mix(gr,dirt,max(fs,inb));
al=mix(al,mix(vec3f(.1,.08,.06),vec3f(.15,.12,.08),b),smoothstep(66.,80.,r)); // 숲 바닥 (솔잎)
al=mix(al,mix(vec3f(.16,.15,.11),vec3f(.22,.21,.19),a),smoothstep(150.,400.,r)*smoothstep(.85,.6,N.y)); // 바위
var road=1e9;for(var k=0;k<${ROADS.length};k++){road=min(road,sdb(P.xz,RD[k]));}
let rd=1.-smoothstep(-.1,.25+px,road);
var asp=vec3f(.075,.075,.08)*(.85+.3*b)*(1.-.35*smoothstep(.72,.8,nz(P.xz*.9)));
al=mix(al,asp,rd);*gl=mix(*gl,.25,rd);
let pa=1.-smoothstep(-.05,.1+px,sdb(P.xz,${v4(PARADE)}));let jt=abs(fract(P.xz/4.)-.5)*4.;
al=mix(al,vec3f(.3,.3,.29)*(.85+.25*b)*(1.-.4*(1.-smoothstep(.0,.06+px,min(jt.x,jt.y)))),pa);
let hp=P.xz-vec2f(${M.HELI.p[0]},${M.HELI.p[2]});let hr=length(hp);
if(hr<9.4){al=mix(al,vec3f(.32,.32,.31)*(.9+.2*b),1.-smoothstep(9.,9.4,hr));
let ring=1.-smoothstep(.25,.25+px,abs(hr-7.6));al=mix(al,vec3f(.7,.55,.1),ring*.9);
let h=abs(hp);let H=max(step(h.y,2.6)*step(abs(h.x-1.3),.32),step(h.x,1.3)*step(h.y,.32));al=mix(al,vec3f(.75,.75,.72),H*.9);}
return al;
}
fn flag(uv:vec2f)->vec3f{ // 후조선 깃발 (가상의 깃발): 검붉은 바탕 · 위아래 남색 띠 · 금빛 원 속 검은 별
var c=vec3f(.42,.03,.03);if(uv.y<.17||uv.y>.83){c=vec3f(.04,.06,.2);}if(abs(uv.y-.17)<.025||abs(uv.y-.83)<.025){c=vec3f(.7,.68,.6);}
let q=(uv-vec2f(.33,.5))*vec2f(1.6,1.);let d=length(q);if(d<.2){c=vec3f(.75,.55,.12);}if(d<.17){c=vec3f(.7,.66,.58);}
let an=atan2(q.y,q.x);let st=.15*(.55+.45*cos(5.*an+1.5708));if(d<st&&d<.17){c=vec3f(.03,.03,.03);}
return c;
}
@fragment fn fs(i:V)->@location(0)vec4f{
let P=i.w;let m=i.m;let px=length(fwidth(P))+1e-4;let t=u.t.x;
let E=normalize(g.cam.xyz-P);var N=normalize(i.n);if(dot(N,E)<0.){N=-N;}
var al=i.c;var gl=.05;var em=vec3f(0.);
let n1=nz(P.xz*.9+P.y*.7);let n2=nz(vec2f(P.x+P.z,P.y)*2.3);
if(m<.5){al=ground(P,N,px,&gl);}
else if(m<1.5){al*=.8+.3*n1;al*=1.-.25*smoothstep(.55,.9,nz(vec2f(P.x+P.z,P.y*.3)*1.4))*smoothstep(1.2,0.,P.y);} // 콘크리트: 얼룩 · 아래쪽 때
else if(m<2.5){let rg=sin((P.x+P.z)*22.);N=normalize(N+vec3f(cos((P.x+P.z)*22.)*.25,0.,0.)*(1.-abs(N.y)));al*=.8+.2*rg*.5+.3*n1;gl=.3;} // 골함석
else if(m<3.5){al*=.75+.4*nz(vec2f((P.x+P.z)*.6,P.y*9.));} // 나무
else if(m<4.5){al*=.85+.25*n2;gl=.22;}
else if(m<5.5){let f=fract(vec2f(P.x+P.z,P.y)*vec2f(1.8,2.));let fr=max(step(f.x,.06),step(f.y,.06));em=i.c*(1.-fr*.9)*(.9+.1*sin(t*3.+P.x));al=vec3f(.05);} // 켜진 창 (창살)
else if(m<6.5){ // 철망 (마름모 · 멀면 반투명 대신 성기게)
let q=vec2f(P.x+P.z,P.y)*7.;let d=vec2f(fract(q.x+q.y),fract(q.x-q.y));let w=min(min(d.x,1.-d.x),min(d.y,1.-d.y));
if(px<.06){if(w>.07+px*2.5){discard;}}else if((u32(i.p.x)+u32(i.p.y))%3u!=0u){discard;}al=vec3f(.42,.44,.43);gl=.5;} // 멀면 화면 점무늬로 비침 (벽처럼 막히지 않게)
else if(m<7.5){al*=.75+.5*nz(P.xz*3.+P.y);}
else if(m<8.5){al*=.8+.3*nz(vec2f(P.x+P.z,P.y)*4.);}
else if(m<9.5){em=i.c;al=vec3f(.1);}
else if(m<10.5){al=flag(i.c.xy);let w=sin(i.c.x*9.-t*4.)*.12;al*=.85+w;}
else if(m<11.5){let q=fract(vec2f(P.x+P.z,P.y)*vec2f(1.67,2.86));al*=(.75+.3*n2)*(1.-.4*smoothstep(.4,.5,abs(q.x-.5))-.3*smoothstep(.38,.5,abs(q.y-.5)));}
else if(m<12.5){let q=abs(fract(P.xz/.6)-.5);al*=(.85+.2*n1)*(1.-.3*(1.-smoothstep(.0,.02+px,min(.5-q.x,.5-q.y))));gl=.35;} // 실내 바닥
else if(m<13.5){al*=.9+.15*n1;}
else if(m<14.5){al=vec3f(.02,.025,.035);gl=.9;}
else if(m<15.5){let uv=i.c.xy;al=vec3f(.5,.4,.2);if(uv.x>.08&&uv.x<.92&&uv.y>.08&&uv.y<.92){let q=uv-vec2f(.5,.58);al=mix(vec3f(.12,.1,.09),vec3f(.35,.28,.22),smoothstep(.3,.05,length(q*vec2f(1.,.8))));if(uv.y<.35){al=vec3f(.05,.05,.06);}}} // 액자 (초상: 얼굴 없이 어두운 형체)
else if(m<16.5){let uv=i.c.xy;al=vec3f(.55,.5,.38)*(.9+.1*nz(uv*90.));let k=nz(uv*vec2f(40.,25.));al=mix(al,vec3f(.25,.35,.2),smoothstep(.55,.6,k)*.6);
al=mix(al,vec3f(.15,.2,.35),smoothstep(.02,.0,abs(uv.x-.35-.1*sin(uv.y*9.)))*.8);al=mix(al,vec3f(.6,.05,.03),smoothstep(.012,.0,abs(length(uv-vec2f(.6,.55))-.12))*.9);} // 벽 작전 지도
else if(m>19.5){al=i.c;em=i.c*(.25+.25*sin(t*4.))*u.t.w;gl=.2;} // 정보: 은은히 빛나 보임
let zn=zoneOf(P+N*.03);
let ml=u.mc.rgb*u.moon.w;
var c=al*lamps(P,N,zn)+al*pointLights(P,N);
if(zn<.5){c+=al*(ml*max(dot(N,u.moon.xyz),0.)+ml*.28*(.6+.4*N.y)+ambAt(N)*.6);}else{c+=al*vec3f(.012,.012,.014);}
c+=gl*ml*pow(max(dot(N,normalize(u.moon.xyz+E)),0.),40.)*step(zn,.5);
c+=em;
return vec4f(fogAt(c,P),1.);
}
// 탐조등 빛기둥: 원뿔 (꼭짓점 = 등) — 꼭짓점 번호로 만듦 · 더하기 혼합
struct BV{@builtin(position)p:vec4f,@location(0)k:vec3f};
@vertex fn vb(@builtin(vertex_index)vi:u32,@builtin(instance_index)ii:u32)->BV{
let a=u.sp[ii*2u];let b=u.sp[ii*2u+1u];let seg=vi/3u;let c=vi%3u;
let L=u.bl[ii];let tn=sqrt(max(1.-a.w*a.w,0.))/max(a.w,.01);
let up=select(vec3f(0.,1.,0.),vec3f(1.,0.,0.),abs(b.y)>.95);let x=normalize(cross(up,b.xyz));let y=cross(b.xyz,x);
var p=a.xyz;var k=vec3f(0.,0.,0.);
if(c>0u){let an=f32(seg+c-1u)/24.*6.2831853;p=a.xyz+b.xyz*L+(x*cos(an)+y*sin(an))*L*tn;k=vec3f(1.,an,L);}
return BV(g.viewProj*vec4f(p,1.),vec3f(k.x,f32(ii),L));
}
@fragment fn fb(i:BV)->@location(0)vec4f{
let b=u.sp[u32(i.k.y)*2u+1u];let f=pow(1.-i.k.x,1.6)*.75+.06;
return vec4f(vec3f(.5,.56,.66)*b.w*.0042*f,0.);
}`;

  /* ── GPU ── */
  let mod, bgl, bg, vb, xb, ub, pipe, pipeB, ms = 0, nIdx = 0;
  const UB = new Float32Array(4 * (7 + 4 + 8 + 64));
  const mkp = (o) => G.dev.createRenderPipeline({
    layout: G.layout(bgl), vertex: { module: mod, entryPoint: 'vs', buffers: [{ arrayStride: 40, attributes: [[0, 0, 'x3'], [1, 12, 'x3'], [2, 24, 'x3'], [3, 36, '']].map(([l, of, f]) => ({ shaderLocation: l, offset: of, format: 'float32' + f })) }] },
    fragment: { module: mod, entryPoint: 'fs', targets: [{ format: G.HDR }] }, primitive: { cullMode: 'none' }, ...o
  });
  M.items_on = [1, 1, 1, 1, 1];
  M.moon = { dir: V3.norm([-.45, .62, .5]), col: [.55, .66, .95], I: .16 };
  M.night = () => { // 밤 환경 (기지 · 홈 화면)
    G.setEnv({ sunEl: -9, sunAz: 200, cloud: .25, haze: .25, indoor: 0, exposure: 2.6, fogDen: 1 / 1400, sea: 0 });
  };
  function upload() {
    const t = G.time; UB.fill(0);
    UB.set([t, M.alarm, G.Q ? G.Q.level : 1, 1], 0);
    UB.set([...M.moon.dir, M.moon.I], 4); UB.set([...M.moon.col, 0], 8);
    UB.set(M.items_on.slice(0, 4), 12); UB[16] = M.items_on[4];
    UB.set(ZH, 20);
    for (let k = 0; k < 3; k++) UB.set(ZONES[k], 28 + k * 4);
    M.spots.forEach((s, k) => { UB.set([...s.o, s.cs], 44 + k * 8); UB.set([...s.dir, s.on ? s.I : 0], 48 + k * 8); UB[24 + k] = s.len || 30; });
    M.lamps.slice(0, 32).forEach((l, k) => { const o = 76 + k * 8; UB.set([...l.p, l.r], o); UB.set([l.c[0] * l.I, l.c[1] * l.I, l.c[2] * l.I, l.zn], o + 4); });
  }
  // 사람 조명용: 카메라 가까운 등 몇 개 · 탐조등이 닿은 곳 · 달빛 (먼 점광) → G.lights (내 것만 매 프레임 바꿈)
  function peopleLights() {
    G.lights = G.lights.filter(l => !l.tkw);
    if (!M.on) return;
    const c = G.cam.pos, zc = M.zone(c), L = (pos, rgb, I, r) => G.lights.push({ pos, rgb, intensity: I, radius: r, life: 10, max: 10, tkw: 1 });
    L(V3.add(c, V3.mul(M.moon.dir, 2500)), M.moon.col.map(v => v * .0042), 100, 5000); // 달빛 (사람이 너무 검은 그림자로만 보이지 않게)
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

  G.register('tkwmap', {
    init() {
      try { build(); } catch (e) { G.err('[tkwmap] build ' + (e.stack || e)); }
      const dev = G.dev, U = GPUBufferUsage, buf = (a, usage) => { const b = dev.createBuffer({ size: (a.byteLength + 3) & ~3, usage: usage | U.COPY_DST }); dev.queue.writeBuffer(b, 0, a); return b; };
      vb = buf(new Float32Array(V), U.VERTEX); xb = buf(new Uint32Array(X), U.INDEX); nIdx = X.length; ub = buf(UB, U.UNIFORM);
      M.stats = { verts: nv, tris: X.length / 3, boxes: S.length, los: LOS.length, lamps: M.lamps.length, trees: M.trees.length }; V = X = null;
      bgl = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: {} }] });
      bg = dev.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: ub } }] });
      mod = G.shader(WGSL, 'tkwmap');
      for (const s of M.spots) spotDir(s);
    },
    onQuality({ msaa: n }) {
      if (n == ms) return; ms = n;
      pipe = mkp({ multisample: { count: n }, depthStencil: { format: G.DEPTH, depthWriteEnabled: true, depthCompare: 'greater' } });
      pipeB = G.dev.createRenderPipeline({
        layout: G.layout(bgl), vertex: { module: mod, entryPoint: 'vb' }, primitive: { cullMode: 'none' }, multisample: { count: n },
        fragment: { module: mod, entryPoint: 'fb', targets: [{ format: G.HDR, blend: { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } } }] },
        depthStencil: { format: G.DEPTH, depthWriteEnabled: false, depthCompare: 'greater' }
      });
    },
    update() { try { peopleLights(); } catch (e) { G.err('[tkwmap] ' + (e.stack || e)); } },
    prepare() { if (M.on && ub) { upload(); G.dev.queue.writeBuffer(ub, 0, UB); } },
    opaque(p) { if (!M.on || !pipe) return; p.setPipeline(pipe); p.setBindGroup(1, bg); p.setVertexBuffer(0, vb); p.setIndexBuffer(xb, 'uint32'); p.drawIndexed(nIdx); },
    transparent(p) { if (!M.on || !pipeB) return; p.setPipeline(pipeB); p.setBindGroup(1, bg); p.draw(72, M.spots.length); },
  }, 'story');
}
