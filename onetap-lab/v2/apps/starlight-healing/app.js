/* ══════════════════════════════════════════════════════════════════════
   밤하늘 별 잇기 (starlight-healing) — 반반 BANBAN V2
   · 네 개의 밤하늘이 가로로 이어지는 파노라마(화면 폭 × 4)
       1 깊은 밤 · 강변  2 은하수 성운  3 북극 오로라  4 새벽 여명
   · 별에서 시작한 드래그는 별을 잇고, 빈 하늘 드래그는 밤하늘을 민다
   · 구역 인디케이터(4점 + 좌우 화살표)로 구역 이동
   · 한 구역에서 8개 이상 이어 완성하면 별똥별과 함께 다음 구역으로 안내
   · 하단 지평선(산·호수·숲)은 화면 높이의 11% 이하, 밤하늘은 75% 이상
   · Web Audio 펜타토닉 오르골, 점수·타이머·입력 없음, 저장 없음
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ────────────────────────────── 0. 유틸 ────────────────────────────── */
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  /* 시드 고정 난수 — 화면 크기가 바뀌어도 같은 밤하늘이 다시 그려지도록 */
  function seedRnd(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    var u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }
  var REDUCE = false;
  try { REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ────────────────────────── 1. 구역 정의 ────────────────────────── */
  var ZONE_COUNT = 4;
  var ZONE_NAMES = ['깊은 밤 · 강변', '은하수 성운', '북극 오로라', '새벽 여명'];

  /* ────────────────────────── 2. 캔버스 ────────────────────────── */
  var cv = document.getElementById('sky');
  var ctx = cv.getContext('2d', { alpha: true });
  var W = 0, H = 0, DPR = 1;
  var WORLD_W = 0;
  /* 배경 파노라마는 화면 폭 × 4 — 한 장의 캔버스에 그려 두고 매 프레임 한 조각만 잘라 그린다.
     (구역 경계에 이음매가 생기지 않고, 팬 중에도 다시 그리지 않아 60fps가 유지된다) */
  var world = document.createElement('canvas');
  var wx = world.getContext('2d');
  var ws = 1;                       /* 배경 캔버스 배율 */
  var cam = 0, camTarget = null, camVel = 0;

  /* ────────────────────── 3. 별자리 별 (구역별 14개) ──────────────────────
     x·y 는 구역 안에서의 정규화 좌표(0~1). y 0 = 상단 여백 아래, 1 = 산맥 바로 위. */
  var STAR_DEFS = [
    /* 1 · 깊은 밤 & 강변 산맥 */
    [[0.12, 0.06, 2.5, 0.96], [0.42, 0.03, 1.9, 0.82], [0.72, 0.08, 2.6, 1.00], [0.93, 0.17, 1.8, 0.74],
     [0.27, 0.22, 2.2, 0.90], [0.56, 0.18, 2.4, 0.95], [0.83, 0.28, 1.7, 0.70], [0.10, 0.44, 1.6, 0.66],
     [0.38, 0.38, 2.5, 0.98], [0.65, 0.47, 1.8, 0.74], [0.22, 0.66, 2.1, 0.88], [0.50, 0.60, 2.6, 1.00],
     [0.79, 0.70, 1.9, 0.80], [0.34, 0.87, 2.0, 0.86]],
    /* 2 · 은하수 성운 (촘촘한 별빛) */
    [[0.08, 0.09, 2.3, 0.92], [0.35, 0.05, 2.6, 1.00], [0.63, 0.10, 1.8, 0.76], [0.89, 0.06, 2.4, 0.96],
     [0.20, 0.24, 1.7, 0.72], [0.47, 0.19, 2.2, 0.90], [0.75, 0.27, 2.5, 0.98], [0.94, 0.33, 1.6, 0.68],
     [0.12, 0.43, 2.4, 0.94], [0.39, 0.40, 1.9, 0.80], [0.66, 0.48, 2.6, 1.00], [0.16, 0.66, 2.0, 0.86],
     [0.54, 0.61, 1.7, 0.72], [0.45, 0.89, 2.2, 0.90]],
    /* 3 · 북극 오로라 */
    [[0.11, 0.07, 2.2, 0.90], [0.39, 0.04, 1.8, 0.76], [0.68, 0.09, 2.5, 0.98], [0.91, 0.15, 1.9, 0.80],
     [0.24, 0.23, 2.6, 1.00], [0.53, 0.20, 1.7, 0.70], [0.80, 0.29, 2.3, 0.92], [0.09, 0.40, 1.6, 0.66],
     [0.35, 0.36, 2.4, 0.96], [0.63, 0.45, 2.0, 0.84], [0.90, 0.50, 1.8, 0.74], [0.18, 0.62, 2.2, 0.90],
     [0.47, 0.58, 2.5, 0.98], [0.74, 0.68, 1.9, 0.80]],
    /* 4 · 새벽 여명 & 초승달 */
    [[0.13, 0.08, 2.4, 0.94], [0.44, 0.05, 1.8, 0.72], [0.71, 0.12, 2.6, 1.00], [0.92, 0.22, 1.7, 0.66],
     [0.28, 0.25, 2.1, 0.86], [0.57, 0.20, 1.9, 0.78], [0.83, 0.33, 2.3, 0.90], [0.10, 0.44, 1.6, 0.62],
     [0.37, 0.42, 2.5, 0.96], [0.64, 0.50, 1.8, 0.72], [0.21, 0.62, 2.0, 0.82], [0.49, 0.58, 2.4, 0.92],
     [0.76, 0.72, 1.7, 0.66], [0.31, 0.86, 2.2, 0.88]]
  ];

  var STARS = [];
  var SKY_TOP = 0, SKY_BOT = 0;

  /* ────────────────────── 4. 밤하늘 배경(파노라마) ────────────────────── */
  function worldScale() {
    /* 배경 캔버스는 4배 넓이 — 메모리 예산(약 3.2M 픽셀) 안에서 최대 배율을 고른다 */
    var budget = 1800000;
    var base = Math.min(DPR, 2);
    var need = W * ZONE_COUNT * H;
    if (!need) return 1;
    var s = Math.sqrt(budget / need);
    return Math.min(base, Math.max(1, s));
  }

  /* 부드러운 타원 빛덩이 — 성운·색 기운·안개를 모두 이걸로 그린다 */
  function softEllipse(g, cx, cy, rx, ry, stops) {
    if (rx <= 0 || ry <= 0) return;
    g.save();
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    var rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    for (var i = 0; i < stops.length; i++) rg.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = rg;
    g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
    g.restore();
  }

  /* 지평선 능선 높이 — 구역마다 다른 산세(강변 산맥 / 낮은 사구 / 뾰족한 설산 / 완만한 언덕) */
  var AMP_KEYS = [[0, 1.00], [0.75, 0.95], [1.35, 0.42], [1.75, 0.40], [2.35, 1.42], [2.75, 1.30], [3.35, 0.60], [4, 0.55]];
  function ampAt(x) {
    var u = x / W;
    for (var i = 0; i < AMP_KEYS.length - 1; i++) {
      var a = AMP_KEYS[i], b = AMP_KEYS[i + 1];
      if (u <= b[0]) {
        var t = (u - a[0]) / (b[0] - a[0]);
        t = clamp(t, 0, 1);
        t = t * t * (3 - 2 * t);
        return lerp(a[1], b[1], t);
      }
    }
    return AMP_KEYS[AMP_KEYS.length - 1][1];
  }

  function renderWorld() {
    if (!W || !H) return;
    WORLD_W = W * ZONE_COUNT;
    ws = worldScale();
    world.width = Math.max(1, Math.round(WORLD_W * ws));
    world.height = Math.max(1, Math.round(H * ws));
    var g = wx;
    g.setTransform(ws, 0, 0, ws, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, WORLD_W, H);

    drawSkyBase(g);
    drawZoneTints(g);
    drawNebula(g);
    drawFieldStars(g);
    drawAurora(g);
    drawDawn(g);
    drawLand(g);
  }

  /* ① 밤하늘 바탕 — 파노라마 전체에 하나의 수직 그라데이션 */
  function drawSkyBase(g) {
    var sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0.00, '#010206');
    sky.addColorStop(0.16, '#02040C');
    sky.addColorStop(0.34, '#030614');
    sky.addColorStop(0.52, '#04081A');
    sky.addColorStop(0.68, '#060B22');
    sky.addColorStop(0.82, '#080E29');
    sky.addColorStop(0.93, '#0B1130');
    sky.addColorStop(1.00, '#0C1232');
    g.fillStyle = sky;
    g.fillRect(0, 0, WORLD_W, H);

    /* 하늘 위쪽 아주 옅은 미세한 얼룩 — 넓은 화면의 밴딩을 흐트러뜨린다 */
    var rnd = seedRnd(5150);
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 18; i++) {
      var x = rnd() * WORLD_W, y = rnd() * H * 0.9;
      var r = W * (0.20 + rnd() * 0.35);
      softEllipse(g, x, y, r, r * (0.4 + rnd() * 0.5), [
        [0, 'rgba(38,52,110,0.014)'], [0.6, 'rgba(30,40,90,0.007)'], [1, 'rgba(20,28,70,0)']
      ]);
    }
    g.globalCompositeOperation = 'source-over';
  }

  /* ② 구역별 색 기운 — 겹치는 큰 빛덩이로 경계가 저절로 부드럽게 넘어간다 */
  function drawZoneTints(g) {
    g.globalCompositeOperation = 'lighter';

    /* 1 · 강변의 따뜻한 지평선 기운 (능선 바로 위 하늘을 살짝 들어 올린다) */
    softEllipse(g, W * 0.50, H * 0.872, W * 0.78, H * 0.072, [
      [0, 'rgba(255,166,108,0.520)'], [0.30, 'rgba(240,132,104,0.220)'], [0.66, 'rgba(196,112,132,0.060)'], [1, 'rgba(160,100,150,0)']
    ]);
    softEllipse(g, W * 0.24, H * 0.876, W * 0.42, H * 0.044, [
      [0, 'rgba(255,200,152,0.260)'], [1, 'rgba(255,170,120,0)']
    ]);

    /* 2 · 은하수 성운의 보랏빛·남색 기운 */
    softEllipse(g, W * 1.50, H * 0.42, W * 0.95, H * 0.80, [
      [0, 'rgba(74,44,140,0.300)'], [0.45, 'rgba(58,36,120,0.130)'], [1, 'rgba(40,26,90,0)']
    ]);
    softEllipse(g, W * 1.86, H * 0.28, W * 0.60, H * 0.46, [
      [0, 'rgba(126,62,150,0.185)'], [0.5, 'rgba(96,48,132,0.070)'], [1, 'rgba(70,36,110,0)']
    ]);
    softEllipse(g, W * 1.18, H * 0.66, W * 0.55, H * 0.42, [
      [0, 'rgba(40,62,152,0.165)'], [0.5, 'rgba(32,50,124,0.060)'], [1, 'rgba(24,38,100,0)']
    ]);

    /* 3 · 오로라의 청록 기운 */
    softEllipse(g, W * 2.50, H * 0.30, W * 1.00, H * 0.72, [
      [0, 'rgba(16,116,106,0.185)'], [0.45, 'rgba(12,90,96,0.075)'], [1, 'rgba(10,70,80,0)']
    ]);
    softEllipse(g, W * 2.50, H * 0.872, W * 0.82, H * 0.068, [
      [0, 'rgba(38,186,172,0.300)'], [0.38, 'rgba(24,132,140,0.100)'], [1, 'rgba(16,90,110,0)']
    ]);

    /* 4 · 새벽 여명 — 남보라에서 주황으로 */
    softEllipse(g, W * 3.34, H * 0.66, W * 0.95, H * 0.52, [
      [0, 'rgba(118,58,126,0.250)'], [0.45, 'rgba(92,44,108,0.100)'], [1, 'rgba(70,34,90,0)']
    ]);
    softEllipse(g, W * 3.50, H * 0.872, W * 0.92, H * 0.086, [
      [0, 'rgba(255,152,98,0.640)'], [0.28, 'rgba(250,120,92,0.260)'], [0.66, 'rgba(218,96,96,0.070)'], [1, 'rgba(200,90,90,0)']
    ]);
    softEllipse(g, W * 3.18, H * 0.876, W * 0.40, H * 0.046, [
      [0, 'rgba(255,202,152,0.300)'], [1, 'rgba(255,180,120,0)']
    ]);

    g.globalCompositeOperation = 'source-over';
  }

  /* ③ 은하수 성운 — 대각선 성운 띠 + 암흑대 (구역 2), 구역 1에는 옅은 은하수 */
  function drawNebula(g) {
    var rnd = seedRnd(918273);

    var PAL = [
      ['88,58,170'], ['124,70,178'], ['56,80,186'], ['148,104,206'],
      ['196,164,220'], ['44,50,132'], ['76,44,150']
    ];

    g.globalCompositeOperation = 'lighter';

    /* ── 구역 2: 중심 성운 ── */
    var ax = W * 0.86, ay = -H * 0.18, bx = W * 2.24, by = H * 1.20;
    var dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy);
    var ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    var i, t, off, cx, cy, rad, al, p;

    for (i = 0; i < 150; i++) {
      t = rnd();
      var spread = W * (0.075 + 0.175 * Math.sin(Math.PI * clamp(t * 0.92 + 0.04, 0, 1)));
      off = gauss(rnd) * spread * 0.86;
      cx = ax + ux * (L * t) + nx * off;
      cy = ay + uy * (L * t) + ny * off;
      rad = W * (0.09 + rnd() * 0.19);
      al = 0.050 + 0.048 * rnd();
      al *= 0.50 + 0.95 * Math.sin(Math.PI * clamp(t * 0.95 + 0.03, 0, 1));
      p = PAL[(rnd() * PAL.length) | 0];
      softEllipse(g, cx, cy, rad, rad * (0.68 + rnd() * 0.55), [
        [0, 'rgba(' + p + ',' + al.toFixed(4) + ')'],
        [0.44, 'rgba(' + p + ',' + (al * 0.40).toFixed(4) + ')'],
        [1, 'rgba(' + p + ',0)']
      ]);
    }

    /* 성운핵 — 밝은 덩어리 */
    for (i = 0; i < 3; i++) {
      t = 0.46 + i * 0.07;
      cx = ax + ux * (L * t) + nx * gauss(rnd) * W * 0.06;
      cy = ay + uy * (L * t) + ny * gauss(rnd) * W * 0.06;
      rad = W * (0.24 + rnd() * 0.14);
      softEllipse(g, cx, cy, rad, rad * 0.82, [
        [0, 'rgba(206,196,246,0.075)'], [0.45, 'rgba(168,166,232,0.034)'], [1, 'rgba(140,140,216,0)']
      ]);
    }

    /* ── 구역 1: 옅은 은하수 띠 ── */
    var ax1 = -W * 0.10, ay1 = -H * 0.22, bx1 = W * 1.16, by1 = H * 1.22;
    var dx1 = bx1 - ax1, dy1 = by1 - ay1, L1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
    var ux1 = dx1 / L1, uy1 = dy1 / L1, nx1 = -uy1, ny1 = ux1;
    for (i = 0; i < 46; i++) {
      t = rnd();
      var spread1 = W * (0.070 + 0.155 * Math.sin(Math.PI * clamp(t * 0.92 + 0.04, 0, 1)));
      off = gauss(rnd) * spread1 * 0.82;
      cx = ax1 + ux1 * (L1 * t) + nx1 * off;
      cy = ay1 + uy1 * (L1 * t) + ny1 * off;
      rad = W * (0.09 + rnd() * 0.17);
      al = 0.028 + 0.026 * rnd();
      p = PAL[(rnd() * PAL.length) | 0];
      softEllipse(g, cx, cy, rad, rad * (0.7 + rnd() * 0.5), [
        [0, 'rgba(' + p + ',' + al.toFixed(4) + ')'],
        [0.5, 'rgba(' + p + ',' + (al * 0.34).toFixed(4) + ')'],
        [1, 'rgba(' + p + ',0)']
      ]);
    }

    /* ── 암흑대 — 성운을 가로지르는 먼지 결 (성운 빛을 걷어낸다) ── */
    g.globalCompositeOperation = 'source-over';
    for (i = 0; i < 8; i++) {
      t = 0.16 + rnd() * 0.68;
      var sp2 = W * (0.028 + rnd() * 0.050);
      off = gauss(rnd) * sp2;
      cx = ax + ux * (L * t) + nx * off;
      cy = ay + uy * (L * t) + ny * off;
      var rx = W * (0.10 + rnd() * 0.16), ry = W * (0.014 + rnd() * 0.030);
      g.save();
      g.translate(cx, cy);
      g.rotate(Math.atan2(uy, ux) + (rnd() - 0.5) * 0.32);
      var rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      rg.addColorStop(0, 'rgba(4,6,14,0.16)');
      rg.addColorStop(0.5, 'rgba(4,6,14,0.070)');
      rg.addColorStop(1, 'rgba(4,6,14,0)');
      g.fillStyle = rg;
      g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
  }

  /* ④ 별 — 구역마다 밀도를 다르게 (성운은 촘촘하게, 새벽은 성기게) */
  function drawFieldStars(g) {
    var horizon = H * 0.885;
    var rnd = seedRnd(20261211);
    var counts = [1250, 2350, 880, 430];
    var i, x, y, b, a, col;

    g.save();
    g.globalCompositeOperation = 'lighter';

    for (var z = 0; z < ZONE_COUNT; z++) {
      var n = REDUCE ? Math.round(counts[z] * 0.4) : counts[z];
      for (i = 0; i < n; i++) {
        x = (z + rnd()) * W;
        y = rnd() * horizon;
        b = Math.pow(rnd(), 3.0);
        a = 0.032 + b * 0.36;
        if (z === 3) a *= 0.72;
        col = rnd() < 0.76 ? '214,224,255' : '255,236,208';
        g.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
        g.beginPath(); g.arc(x, y, 0.20 + b * 0.50, 0, TAU); g.fill();
      }
    }

    /* 구역 1 은하수 띠 안의 별가루 */
    var A1 = { ax: -W * 0.10, ay: -H * 0.22, bx: W * 1.16, by: H * 1.22 };
    bandFine(g, rnd, A1, W * 0.09, REDUCE ? 900 : 1800);

    /* 구역 2 성운 띠 안의 별가루 — 가장 촘촘하게 */
    var A2 = { ax: W * 0.86, ay: -H * 0.18, bx: W * 2.24, by: H * 1.20 };
    bandFine(g, rnd, A2, W * 0.11, REDUCE ? 1600 : 3800);

    /* 조금 큰 별 — 은은한 헤일로와 짧은 십자 */
    var bigs = [
      [0.06, 0.05], [0.26, 0.13], [0.45, 0.05], [0.66, 0.16], [0.86, 0.07], [0.95, 0.30],
      [1.10, 0.22], [1.28, 0.09], [1.44, 0.31], [1.62, 0.15], [1.78, 0.36], [1.95, 0.24],
      [2.08, 0.06], [2.26, 0.26], [2.42, 0.10], [2.60, 0.33], [2.76, 0.16], [2.94, 0.28],
      [3.06, 0.09], [3.22, 0.40], [3.38, 0.12], [3.56, 0.31], [3.74, 0.20], [3.92, 0.44]
    ];
    for (var j = 0; j < bigs.length; j++) {
      var bx2 = bigs[j][0] * W + (rnd() - 0.5) * 7;
      var by2 = bigs[j][1] * H + (rnd() - 0.5) * 7;
      var br = 0.62 + rnd() * 0.5;
      var halo = g.createRadialGradient(bx2, by2, 0, bx2, by2, br * 6.0);
      halo.addColorStop(0, 'rgba(255,247,228,0.125)');
      halo.addColorStop(0.30, 'rgba(224,230,255,0.038)');
      halo.addColorStop(1, 'rgba(200,212,255,0)');
      g.fillStyle = halo;
      g.beginPath(); g.arc(bx2, by2, br * 6.0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,252,244,0.68)';
      g.beginPath(); g.arc(bx2, by2, br * 0.5, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,250,238,0.075)';
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(bx2 - br * 2.6, by2); g.lineTo(bx2 + br * 2.6, by2);
      g.moveTo(bx2, by2 - br * 2.6); g.lineTo(bx2, by2 + br * 2.6);
      g.stroke();
    }
    g.restore();
  }

  function bandFine(g, rnd, A, sig, count) {
    var dx = A.bx - A.ax, dy = A.by - A.ay, L = Math.sqrt(dx * dx + dy * dy);
    var ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    for (var i = 0; i < count; i++) {
      var t = rnd();
      var s = sig * (0.62 + 0.85 * Math.sin(Math.PI * clamp(t * 0.93 + 0.05, 0, 1)));
      var off = gauss(rnd) * s;
      var x = A.ax + ux * (L * t) + nx * off;
      var y = A.ay + uy * (L * t) + ny * off;
      if (x < -10 || x > WORLD_W + 10 || y < -10 || y > H * 0.9) continue;
      var b = Math.pow(rnd(), 3.0);
      var c = rnd();
      var col = c < 0.54 ? '204,216,255' : (c < 0.88 ? '255,255,255' : '255,226,196');
      g.fillStyle = 'rgba(' + col + ',' + (0.028 + b * 0.26).toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, 0.17 + b * 0.38, 0, TAU); g.fill();
    }
  }

  /* ⑤ 오로라 — 구역 3의 세로 커튼
     커튼의 결(빛줄기)은 흰 마스크에 그리고, 세로 그라데이션으로 색을 입힌 뒤
     좌우를 페이드해 얹는다. (줄마다 그라데이션을 만들면 가로 줄무늬가 남는다) */
  var auroCv = document.createElement('canvas');
  var auroTmp = document.createElement('canvas');

  function drawAurora(g) {
    var x0 = W * 1.72, x1 = W * 3.62, aw = x1 - x0;
    if (aw <= 0) return;
    var sc = 0.62;
    var cw = Math.max(2, Math.round(aw * sc)), ch = Math.max(2, Math.round(H * sc));

    /* ① 흰 빛줄기 마스크 */
    auroTmp.width = cw; auroTmp.height = ch;
    var t = auroTmp.getContext('2d');
    t.setTransform(sc, 0, 0, sc, -x0 * sc, 0);
    t.clearRect(x0, 0, aw, H);
    t.globalCompositeOperation = 'lighter';
    t.lineCap = 'round';

    var curtains = [
      { base: 0.71, h: 0.40, ph: 3.3, al: 0.30, w: 2.30, lean: 0.010 },
      { base: 0.67, h: 0.62, ph: 0.4, al: 0.62, w: 2.10, lean: 0.016 },
      { base: 0.60, h: 0.58, ph: 2.1, al: 0.72, w: 2.40, lean: 0.012 },
      { base: 0.73, h: 0.50, ph: 4.3, al: 0.55, w: 2.20, lean: 0.018 },
      { base: 0.65, h: 0.34, ph: 1.2, al: 0.28, w: 2.00, lean: 0.008 }
    ];

    for (var k = 0; k < curtains.length; k++) {
      var C = curtains[k];
      var spanW = W * C.w, cxW = W * 2.5;
      var baseY0 = H * C.base, hW = H * C.h;
      var N = REDUCE ? 70 : 150;

      for (var i = 0; i < N; i++) {
        var u = i / (N - 1);
        var x = cxW + (u - 0.5) * spanW;
        if (x < x0 - 60 || x > x1 + 60) continue;
        var prof = Math.pow(Math.sin(Math.PI * u), 0.9);
        if (prof < 0.04) continue;

        var by = baseY0 + H * 0.020 * Math.sin(u * 5.6 + C.ph) + H * 0.008 * Math.sin(u * 13.1 + C.ph * 1.7);
        var len = hW * (0.55 + 0.45 * prof);
        var topY = by - len;
        var lean = Math.sin(u * 8.2 + C.ph) * W * C.lean;

        var flick = 0.55
          + 0.26 * Math.sin(u * 14.3 + C.ph * 2.1)
          + 0.18 * Math.sin(u * 31.7 + C.ph * 3.7)
          + 0.10 * Math.sin(u * 58.0 + C.ph);
        flick = clamp(flick, 0.10, 1);
        var al = C.al * prof * (0.020 + 0.038 * flick);

        t.strokeStyle = 'rgba(255,255,255,' + al.toFixed(4) + ')';
        t.lineWidth = W * (0.012 + 0.026 * prof) * (0.7 + 0.5 * flick);
        t.beginPath(); t.moveTo(x, by); t.lineTo(x + lean, topY); t.stroke();
      }
    }

    /* ② 세로 그라데이션으로 색 입히기 */
    auroCv.width = cw; auroCv.height = ch;
    var a = auroCv.getContext('2d');
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.clearRect(0, 0, cw, ch);
    a.globalCompositeOperation = 'source-over';
    a.drawImage(auroTmp, 0, 0);

    a.globalCompositeOperation = 'source-in';
    var grd = a.createLinearGradient(0, 0, 0, ch);
    grd.addColorStop(0.00, 'rgba(104,112,240,0)');
    grd.addColorStop(0.07, 'rgba(96,116,238,0.10)');
    grd.addColorStop(0.17, 'rgba(66,146,224,0.40)');
    grd.addColorStop(0.30, 'rgba(66,206,206,0.82)');
    grd.addColorStop(0.41, 'rgba(116,252,214,1.00)');
    grd.addColorStop(0.50, 'rgba(112,244,208,0.74)');
    grd.addColorStop(0.60, 'rgba(104,232,202,0.34)');
    grd.addColorStop(0.71, 'rgba(96,214,192,0.11)');
    grd.addColorStop(0.82, 'rgba(90,200,184,0.02)');
    grd.addColorStop(1.00, 'rgba(90,200,184,0)');
    a.fillStyle = grd;
    a.fillRect(0, 0, cw, ch);

    /* ③ 좌우 페이드 — 커튼 끝이 직선으로 드러나지 않게 */
    a.globalCompositeOperation = 'destination-in';
    var mg = a.createLinearGradient(0, 0, cw, 0);
    mg.addColorStop(0, 'rgba(0,0,0,0)');
    mg.addColorStop(0.15, 'rgba(0,0,0,1)');
    mg.addColorStop(0.62, 'rgba(0,0,0,1)');
    mg.addColorStop(0.90, 'rgba(0,0,0,0)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = mg;
    a.fillRect(0, 0, cw, ch);

    /* 빛줄기 끝(밑동)이 가로로 드러나지 않도록 아래쪽도 한 번 더 지운다 */
    var vm = a.createLinearGradient(0, 0, 0, ch);
    vm.addColorStop(0, 'rgba(0,0,0,1)');
    vm.addColorStop(0.52, 'rgba(0,0,0,1)');
    vm.addColorStop(0.62, 'rgba(0,0,0,0.62)');
    vm.addColorStop(0.72, 'rgba(0,0,0,0.20)');
    vm.addColorStop(0.84, 'rgba(0,0,0,0)');
    vm.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = vm;
    a.fillRect(0, 0, cw, ch);

    g.save();
    g.globalCompositeOperation = 'lighter';
    g.drawImage(auroCv, 0, 0, cw, ch, x0, 0, aw, H);
    g.restore();

    /* 지평선 위 넓은 청록 기운 */
    g.save();
    g.globalCompositeOperation = 'lighter';
    softEllipse(g, W * 2.50, H * 0.62, W * 0.70, H * 0.36, [
      [0, 'rgba(28,178,158,0.070)'], [0.5, 'rgba(22,140,140,0.026)'], [1, 'rgba(18,110,130,0)']
    ]);
    g.restore();
  }

  /* ⑥ 새벽 — 지평선의 따뜻한 빛, 초승달, 얇은 구름 */
  function drawDawn(g) {
    var rnd = seedRnd(7321);
    g.save();
    g.globalCompositeOperation = 'lighter';

    /* 지평선 여명 — 사각 띠 대신 부드러운 빛덩이로(구역 경계에 이음매가 남지 않게) */
    softEllipse(g, W * 3.50, H * 0.855, W * 0.85, H * 0.155, [
      [0, 'rgba(255,152,104,0.120)'], [0.45, 'rgba(240,120,96,0.040)'], [1, 'rgba(220,100,96,0)']
    ]);
    softEllipse(g, W * 3.20, H * 0.760, W * 0.55, H * 0.120, [
      [0, 'rgba(255,150,120,0.045)'], [1, 'rgba(240,120,110,0)']
    ]);

    /* 얇은 새벽 구름 */
    for (var i = 0; i < 7; i++) {
      var cx = W * (3.02 + rnd() * 0.95);
      var cy = H * (0.62 + rnd() * 0.20);
      var rx = W * (0.16 + rnd() * 0.26);
      softEllipse(g, cx, cy, rx, H * (0.008 + rnd() * 0.010), [
        [0, 'rgba(255,178,150,' + (0.045 + rnd() * 0.045).toFixed(3) + ')'],
        [0.6, 'rgba(214,140,160,0.018)'], [1, 'rgba(180,120,160,0)']
      ]);
    }
    g.restore();

    drawMoon(g, W * 3.30, H * 0.175, Math.max(9, W * 0.030));
  }

  function drawMoon(g, cx, cy, r) {
    /* ① 빛무리는 메인 캔버스에 직접 */
    g.save();
    g.globalCompositeOperation = 'lighter';
    softEllipse(g, cx, cy, r * 7.0, r * 7.0, [
      [0, 'rgba(255,236,198,0.150)'], [0.22, 'rgba(255,220,168,0.070)'],
      [0.55, 'rgba(255,200,150,0.020)'], [1, 'rgba(255,190,140,0)']
    ]);
    g.restore();

    /* ② 초승달 — 별도 캔버스에 그린 뒤 지운다(빛무리를 함께 지우지 않게) */
    var size = Math.ceil(r * 4.2);
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var x = c.getContext('2d');
    var m = size / 2;

    var disc = x.createRadialGradient(m - r * 0.22, m - r * 0.28, r * 0.08, m, m, r * 1.04);
    disc.addColorStop(0, 'rgba(255,253,244,1)');
    disc.addColorStop(0.55, 'rgba(255,243,214,0.99)');
    disc.addColorStop(1, 'rgba(255,226,180,0.96)');
    x.fillStyle = disc;
    x.beginPath(); x.arc(m, m, r, 0, TAU); x.fill();

    x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.arc(m + r * 0.52, m - r * 0.28, r * 1.02, 0, TAU); x.fill();

    g.save();
    g.globalCompositeOperation = 'lighter';
    g.drawImage(c, cx - size / 2, cy - size / 2, size, size);
    g.restore();
  }

  /* ⑦ 지평선 — 산·호수·숲 (화면 높이의 11% 이하) */
  function landMetrics() {
    var landH = Math.min(Math.max(H * 0.105, 56), 104);
    return { h: landH, top: H - landH };
  }

  function ridgeY(x, baseY, amp, ph) {
    var v = 0.55 * Math.sin(x * 0.0125 + ph[0])
      + 0.30 * Math.sin(x * 0.0295 + ph[1])
      + 0.15 * Math.sin(x * 0.0613 + ph[2]);
    return baseY - v * amp * ampAt(x);
  }

  function ridgePath(g, baseY, amp, ph) {
    g.beginPath();
    g.moveTo(-30, H + 6);
    for (var x = -30; x <= WORLD_W + 30; x += 6) {
      g.lineTo(x, ridgeY(x, baseY, amp, ph));
    }
    g.lineTo(WORLD_W + 30, H + 6);
    g.closePath();
  }

  /* 능선 위쪽 선만 따라가는 경로 — 설산 하이라이트·윤곽선용 */
  function ridgeLine(g, baseY, amp, ph) {
    g.beginPath();
    for (var x = -30; x <= WORLD_W + 30; x += 6) {
      var y = ridgeY(x, baseY, amp, ph);
      if (x === -30) g.moveTo(x, y); else g.lineTo(x, y);
    }
  }

  function drawLand(g) {
    var L = landMetrics();
    var top = L.top, lh = L.h;

    /* 물·땅 바탕 */
    var wg = g.createLinearGradient(0, top, 0, H);
    wg.addColorStop(0, '#141a33');
    wg.addColorStop(0.16, '#0b1024');
    wg.addColorStop(0.48, '#05070f');
    wg.addColorStop(1, '#010206');
    g.fillStyle = wg;
    g.fillRect(0, top, WORLD_W, lh + 2);

    /* 구역별 지평선 기운 — 물빛에 비치는 색 */
    g.globalCompositeOperation = 'lighter';
    softEllipse(g, W * 0.50, top + 2, W * 0.66, lh * 0.85, [
      [0, 'rgba(255,168,110,0.190)'], [0.35, 'rgba(240,140,110,0.070)'], [1, 'rgba(255,150,100,0)']
    ]);
    softEllipse(g, W * 1.50, top + 2, W * 0.62, lh * 0.75, [
      [0, 'rgba(104,78,178,0.130)'], [0.4, 'rgba(80,60,150,0.045)'], [1, 'rgba(80,60,150,0)']
    ]);
    softEllipse(g, W * 2.50, top + 2, W * 0.64, lh * 0.80, [
      [0, 'rgba(42,178,166,0.150)'], [0.4, 'rgba(30,140,140,0.050)'], [1, 'rgba(30,140,140,0)']
    ]);
    softEllipse(g, W * 3.50, top + 2, W * 0.70, lh * 0.90, [
      [0, 'rgba(255,152,98,0.260)'], [0.34, 'rgba(240,120,96,0.090)'], [1, 'rgba(255,130,90,0)']
    ]);
    g.globalCompositeOperation = 'source-over';

    var phA = [0.7, 2.1, 4.4], phB = [3.2, 0.4, 5.1], phC = [1.9, 5.6, 2.6];

    /* 먼 능선 — 안개에 잠긴 남보랏빛 */
    ridgePath(g, top + lh * 0.55, lh * 0.40, phA);
    g.fillStyle = 'rgba(26,30,56,0.94)';
    g.fill();

    /* 먼 능선 윗선의 옅은 빛 — 실루엣이 하늘과 구분되게 */
    g.save();
    ridgeLine(g, top + lh * 0.55, lh * 0.40, phA);
    g.strokeStyle = 'rgba(198,178,216,0.05)';
    g.lineWidth = 1.0;
    g.stroke();
    g.restore();

    /* 가운데 능선 — 지평선의 주인공 */
    ridgePath(g, top + lh * 0.80, lh * 0.62, phB);
    var rg = g.createLinearGradient(0, top, 0, H);
    rg.addColorStop(0, '#1a1f36');
    rg.addColorStop(0.26, '#0a0e1b');
    rg.addColorStop(1, '#02040a');
    g.fillStyle = rg;
    g.fill();

    /* 설산 하이라이트 — 구역 3의 뾰족한 능선 위에 눈빛 */
    g.save();
    g.beginPath(); g.rect(W * 1.85, 0, W * 1.34, H); g.clip();
    ridgeLine(g, top + lh * 0.80, lh * 0.62, phB);
    g.strokeStyle = 'rgba(196,232,242,0.30)';
    g.lineWidth = 1.3;
    g.stroke();
    g.restore();

    /* 앞 능선 — 거의 검정 */
    ridgePath(g, top + lh * 1.02, lh * 0.26, phC);
    g.fillStyle = '#04060e';
    g.fill();

    /* 강변·새벽의 물결 반사 */
    g.save();
    g.globalCompositeOperation = 'lighter';
    var refl = seedRnd(9911);
    for (var i = 0; i < 34; i++) {
      var zone = i < 17 ? 0 : 3;
      var cx2 = W * (zone + 0.10 + refl() * 0.80);
      var cy2 = top + 2 + refl() * (lh * 0.72);
      var len = W * (0.06 + refl() * 0.18);
      var al = (zone === 0 ? 0.10 : 0.14) * (1 - (cy2 - top) / (lh * 1.0));
      if (al <= 0.004) continue;
      var lgr = g.createLinearGradient(cx2 - len, cy2, cx2 + len, cy2);
      lgr.addColorStop(0, 'rgba(255,190,140,0)');
      lgr.addColorStop(0.5, 'rgba(255,208,160,' + al.toFixed(3) + ')');
      lgr.addColorStop(1, 'rgba(255,190,140,0)');
      g.strokeStyle = lgr;
      g.lineWidth = 0.9 + refl() * 1.6;
      g.beginPath(); g.moveTo(cx2 - len, cy2); g.lineTo(cx2 + len, cy2); g.stroke();
    }
    g.restore();

    /* 전나무 숲 — 구역 1 왼쪽 언덕, 구역 4 오른쪽 언덕 */
    var firs = seedRnd(3311);
    for (var f = 0; f < 26; f++) {
      var leftSide = f < 14;
      var fx = leftSide ? W * (-0.02 + firs() * 0.36) : W * (3.64 + firs() * 0.40);
      var fy = H + 6 - firs() * lh * 0.30;
      var fs = 0.34 + firs() * 0.50;
      drawFir(g, fx, fy, fs);
    }
  }

  function drawFir(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = '#02040a';
    g.beginPath();
    g.moveTo(0, -62); g.lineTo(9, -34); g.lineTo(17, -4); g.lineTo(23, 12);
    g.lineTo(-23, 12); g.lineTo(-17, -4); g.lineTo(-9, -34);
    g.closePath();
    g.fill();
    g.restore();
  }

  /* ────────────────────── 5. 별 · 연결 상태 ────────────────────── */
  var LINKS = [];          /* {a,b,p}  a,b = STARS 인덱스 */
  var LIT = [];            /* 각 별의 점등 정도 0~1 */
  var FLASH = [];          /* 별이 잡힐 때의 섬광 0~1 */
  var ZONE_DONE = [false, false, false, false];
  var LINK_GOAL = 7;

  function placeStars() {
    /* 별자리 영역 = 상단 여백(8.5%) 아래부터 하단 산맥 띠 바로 위까지 → 화면 높이의 약 77% */
    SKY_TOP = H * 0.085;
    SKY_BOT = H * 0.860;
    STARS = [];
    for (var z = 0; z < ZONE_COUNT; z++) {
      var defs = STAR_DEFS[z];
      for (var k = 0; k < defs.length; k++) {
        var d = defs[k];
        STARS.push({
          i: STARS.length,
          z: z,
          x: (z + 0.05 + d[0] * 0.90) * W,
          y: SKY_TOP + (SKY_BOT - SKY_TOP) * d[1],
          r: d[2] * (W < 380 ? 0.92 : 1),
          b: d[3],
          ph: (STARS.length * 1.37) % TAU
        });
      }
    }
    if (LIT.length !== STARS.length) {
      LIT = STARS.map(function () { return 0; });
      FLASH = STARS.map(function () { return 0; });
    }
  }

  /* ────────────────────────────── 6. 효과음 ────────────────────────────── */
  var AC = null, MASTER = null, REV = null, soundOn = true;
  try { soundOn = localStorage.getItem('sl_sound') !== '0'; } catch (e) {}

  function makeIR() {
    var sr = AC.sampleRate, len = Math.floor(sr * 2.8), buf = AC.createBuffer(2, len, sr);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < len; i++) {
        var t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.0);
      }
    }
    return buf;
  }
  function ensureAudio() {
    if (AC) { resumeAudio(); return; }
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      AC = new Ctx();
      MASTER = AC.createGain();
      MASTER.gain.value = soundOn ? 0.85 : 0;
      MASTER.connect(AC.destination);
      var conv = AC.createConvolver();
      conv.buffer = makeIR();
      var wet = AC.createGain();
      wet.gain.value = 0.62;
      conv.connect(wet); wet.connect(MASTER);
      REV = AC.createGain(); REV.gain.value = 1; REV.connect(conv);
      resumeAudio();
    } catch (e) { AC = null; }
  }
  function resumeAudio() {
    try { if (AC && AC.state === 'suspended') AC.resume(); } catch (e) {}
  }

  /* 오르골 한 음 — 사인 + 트라이앵글 배음, 긴 잔향 */
  function tone(freq, when, dur, gain, pan) {
    if (!AC || !soundOn) return;
    var t0 = Math.max(AC.currentTime + 0.005, when || 0);
    var bus = AC.createGain();
    bus.gain.value = 1;
    if (AC.createStereoPanner) {
      var pn = AC.createStereoPanner();
      pn.pan.value = clamp(pan || 0, -1, 1);
      bus.connect(pn); pn.connect(MASTER); pn.connect(REV);
    } else {
      bus.connect(MASTER); bus.connect(REV);
    }
    var parts = [
      { type: 'sine', mult: 1, g: 1.00, d: dur },
      { type: 'triangle', mult: 2.004, g: 0.20, d: dur * 0.52 },
      { type: 'sine', mult: 3.012, g: 0.085, d: dur * 0.34 }
    ];
    for (var i = 0; i < parts.length; i++) {
      var o = AC.createOscillator(), og = AC.createGain();
      o.type = parts[i].type;
      o.frequency.value = freq * parts[i].mult;
      var pk = gain * parts[i].g;
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.exponentialRampToValueAtTime(pk, t0 + 0.016);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + parts[i].d);
      o.connect(og); og.connect(bus);
      o.start(t0); o.stop(t0 + parts[i].d + 0.05);
    }
    var sub = AC.createOscillator(), sg = AC.createGain();
    sub.type = 'sine'; sub.frequency.value = freq / 2;
    sg.gain.setValueAtTime(0.0001, t0);
    sg.gain.exponentialRampToValueAtTime(gain * 0.16, t0 + 0.05);
    sg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 1.15);
    sub.connect(sg); sg.connect(bus);
    sub.start(t0); sub.stop(t0 + dur * 1.2);
  }

  var PENTA = [392.00, 440.00, 493.88, 587.33, 659.25, 783.99, 880.00, 987.77, 1174.66, 1318.51];
  var SEQ = [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 7, 6, 8, 7, 9];
  function playStarNote(star) {
    if (!AC || !soundOn) return;
    var idx = SEQ[LINKS.length % SEQ.length];
    var f = PENTA[idx] * (1 + (Math.random() - 0.5) * 0.0016);
    var pan = ((star.x - cam) / W - 0.5) * 1.2;
    tone(f, 0, 2.9, 0.115, pan);
  }
  function playSoftBlip() {
    if (!AC || !soundOn) return;
    tone(261.63, 0, 1.4, 0.045, 0);
  }
  function playComplete() {
    if (!AC || !soundOn) return;
    var t = AC.currentTime + 0.02;
    var chord = [392.00, 493.88, 587.33, 783.99, 987.77];
    for (var i = 0; i < chord.length; i++) {
      tone(chord[i], t + i * 0.15, 3.8, 0.085, (i / (chord.length - 1) - 0.5) * 0.6);
    }
    var padFreqs = [196.00, 293.66];
    for (var k = 0; k < padFreqs.length; k++) {
      var o = AC.createOscillator(), g2 = AC.createGain();
      var pn2 = AC.createStereoPanner ? AC.createStereoPanner() : null;
      o.type = 'sine'; o.frequency.value = padFreqs[k];
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.exponentialRampToValueAtTime(0.05, t + 1.1);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 6.4);
      o.connect(g2);
      if (pn2) { pn2.pan.value = 0; g2.connect(pn2); pn2.connect(MASTER); pn2.connect(REV); }
      else { g2.connect(MASTER); g2.connect(REV); }
      o.start(t); o.stop(t + 6.6);
    }
  }
  /* 구역이 바뀔 때의 조용한 안내음 */
  function playZoneCue(dir) {
    if (!AC || !soundOn) return;
    var base = dir >= 0 ? 587.33 : 493.88;
    tone(base, 0, 2.2, 0.055, -0.35);
    tone(base * 1.5, 0.13, 2.4, 0.045, 0.35);
  }

  /* ────────────────────────────── 7. 파티클 · 별똥별 ────────────────────────────── */
  var DUST = [];
  var METS = [];
  var MOTES = [];

  function spawnMotes() {
    MOTES = [];
    var n = REDUCE ? 10 : 26;
    for (var i = 0; i < n; i++) {
      MOTES.push({
        x: rand(0, WORLD_W), y: rand(H * 0.08, H * 0.78),
        r: rand(1.4, 4.6), vx: rand(-2.2, 2.2), vy: rand(-5.5, -1.4),
        a: rand(0.045, 0.13), ph: rand(0, TAU), sp: rand(0.25, 0.75)
      });
    }
  }

  function burstDust(x, y, n, power, warm) {
    for (var i = 0; i < n; i++) {
      var ang = rand(0, TAU);
      var sp = rand(0.15, 1) * power;
      DUST.push({
        x: x + Math.cos(ang) * rand(0, 6),
        y: y + Math.sin(ang) * rand(0, 6),
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - rand(0, 14),
        life: 0, max: rand(1.6, 3.6),
        r: rand(0.45, 1.35),
        warm: warm !== false,
        tw: rand(0, TAU)
      });
    }
  }

  function spawnMeteor(delay, opts) {
    var o = opts || {};
    var startX = o.x != null ? o.x : cam + rand(W * 0.45, W * 1.02);
    var startY = o.y != null ? o.y : rand(-H * 0.02, H * 0.22);
    var ang = o.ang != null ? o.ang : Math.PI * (0.72 + rand(-0.06, 0.06));
    var sp = o.speed || rand(420, 560);
    METS.push({
      x: startX, y: startY,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      len: rand(180, 330), w: rand(1.1, 2.0),
      life: -(delay || 0) / 1000, max: o.max || 2.6
    });
  }

  /* ────────────────────────────── 8. 카메라(파노라마) ────────────────────────────── */
  function maxCam() { return Math.max(0, WORLD_W - W); }
  function zoneOf(x) { return clamp(Math.floor(x / W), 0, ZONE_COUNT - 1); }
  function goZone(z, silent) {
    z = clamp(z, 0, ZONE_COUNT - 1);
    camTarget = clamp(z * W, 0, maxCam());
    camVel = 0;
    if (!silent) playZoneCue(z * W > cam ? 1 : -1);
  }
  function setCam(v) {
    cam = clamp(v, 0, maxCam());
  }

  /* ────────────────────────────── 9. 상호작용 ────────────────────────────── */
  var pointer = { active: false, id: null, x: 0, y: 0, sx: 0, mode: 'link' };
  var panInfo = { camStart: 0, x0: 0, moved: false, lastX: 0, lastT: 0 };
  var TRAIL = [];
  var lastStar = -1;
  var interacted = false;
  var hintEl = document.getElementById('hint');
  var liveEl = document.getElementById('live');

  function hideHint() {
    if (interacted) return;
    interacted = true;
    if (hintEl) hintEl.classList.add('gone');
  }
  function captureRadius() { return Math.min(40, Math.max(27, Math.min(W, H) * 0.076)); }

  function nearestStar(x, y, rad) {
    var best = -1, bd = rad * rad;
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i];
      if (s.x < cam - rad || s.x > cam + W + rad) continue;
      var dx = s.x - x, dy = s.y - y;
      var d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function registerHit(i) {
    if (i < 0) return;
    var s = STARS[i];
    FLASH[i] = 1;
    LIT[i] = Math.min(1, LIT[i] + 0.9);
    if (lastStar >= 0 && lastStar !== i) {
      var dup = false;
      for (var k = 0; k < LINKS.length; k++) {
        if ((LINKS[k].a === lastStar && LINKS[k].b === i) || (LINKS[k].a === i && LINKS[k].b === lastStar)) { dup = true; break; }
      }
      if (!dup) {
        LINKS.push({ a: lastStar, b: i, p: 0 });
        burstDust(s.x, s.y, REDUCE ? 4 : 9, 26, true);
        playStarNote(s);
        checkZones();
        checkComplete();
      } else {
        playSoftBlip();
      }
    }
    lastStar = i;
  }

  /* 한 구역에서 8개 이상 이어지면 구역 완성 → 별똥별 + 다음 밤하늘로 안내 */
  function checkZones() {
    for (var z = 0; z < ZONE_COUNT; z++) {
      if (ZONE_DONE[z]) continue;
      var n = 0;
      for (var k = 0; k < LINKS.length; k++) {
        var a = STARS[LINKS[k].a], b = STARS[LINKS[k].b];
        if (a && b && a.z === z && b.z === z) n++;
      }
      if (n >= 8) {
        ZONE_DONE[z] = true;
        celebrateZone(z);
      }
    }
  }

  var zoneTimer = null;
  function celebrateZone(z) {
    var cx = W * (z + 0.5), cy = H * 0.42;
    if(window.bbCount)window.bbCount('done');
    var count = 0, sx = 0, sy = 0;
    for (var i = 0; i < STARS.length; i++) {
      if (STARS[i].z !== z || LIT[i] <= 0.2) continue;
      sx += STARS[i].x; sy += STARS[i].y; count++;
    }
    if (count) { cx = sx / count; cy = sy / count; }
    burstDust(cx, cy, REDUCE ? 34 : 120, 190, true);
    for (var m = 0; m < (REDUCE ? 1 : 3); m++) {
      spawnMeteor(m * 420, {
        x: cx + rand(-W * 0.4, W * 0.6),
        y: rand(-H * 0.24, -H * 0.04),
        ang: Math.PI * (0.60 + rand(-0.05, 0.05)),
        speed: rand(340, 470),
        max: 2.8
      });
    }
    playComplete();
    if (liveEl) liveEl.textContent = ZONE_NAMES[z] + ' 별자리가 완성되었어요.';
    for (var j = 0; j < LIT.length; j++) if (STARS[j].z === z && LIT[j] > 0.2) LIT[j] = 1;

    /* 손을 뗀 뒤 부드럽게 다음 밤하늘로 (마지막 구역이면 그대로 머문다) */
    if (z < ZONE_COUNT - 1) {
      clearTimeout(zoneTimer);
      var step = function () {
        /* 아직 손가락이 화면에 있으면 잠깐 미룬다 */
        if (pointer.active) { zoneTimer = setTimeout(step, 900); return; }
        if (liveEl) liveEl.textContent = ZONE_NAMES[z + 1] + ' 밤하늘로 이어집니다.';
        goZone(z + 1);
      };
      zoneTimer = setTimeout(step, 1250);
    }
  }

  function checkComplete() {
    if (LINKS.length < LINK_GOAL) return;
    var anyDone = ZONE_DONE[0] || ZONE_DONE[1] || ZONE_DONE[2] || ZONE_DONE[3];
    if (anyDone) return;                 /* 구역 완성 연출과 겹치지 않게 */
    var cx = 0, cy = 0, n = 0;
    for (var i = 0; i < STARS.length; i++) {
      if (LIT[i] > 0.2) { cx += STARS[i].x; cy += STARS[i].y; n++; }
      FLASH[i] = Math.max(FLASH[i], 0.8);
    }
    if (!n) { cx = cam + W * 0.5; cy = H * 0.35; } else { cx /= n; cy /= n; }
    burstDust(cx, cy, REDUCE ? 30 : 100, 180, true);
    for (var m = 0; m < (REDUCE ? 1 : 2); m++) {
      spawnMeteor(m * 950, {
        x: cam + rand(W * 1.02, W * 1.22),
        y: rand(-H * 0.22, -H * 0.06),
        ang: Math.PI * (0.60 + rand(-0.04, 0.04)),
        speed: rand(340, 450),
        max: 2.8
      });
    }
    playComplete();
    if (liveEl) liveEl.textContent = '별자리가 완성되었어요.';
    for (var j = 0; j < LIT.length; j++) if (LIT[j] > 0.2) LIT[j] = 1;
  }

  function toLocal(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e) {
    if (pointer.active) return;
    var p = toLocal(e);
    hideHint();
    ensureAudio();
    camTarget = null; camVel = 0;

    var hit = nearestStar(cam + p.x, p.y, captureRadius());
    pointer.active = true;
    pointer.id = e.pointerId;
    pointer.x = cam + p.x; pointer.y = p.y;
    pointer.sx = p.x;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}

    if (hit >= 0) {
      pointer.mode = 'link';
      TRAIL.length = 0;
      TRAIL.push({ x: pointer.x, y: pointer.y, t: performance.now() });
      registerHit(hit);
    } else {
      /* 빈 하늘 → 좌우로 밀어 밤하늘을 넘긴다 */
      pointer.mode = 'pan';
      lastStar = -1;
      TRAIL.length = 0;
      panInfo.camStart = cam;
      panInfo.x0 = p.x;
      panInfo.lastX = p.x;
      panInfo.lastT = performance.now();
      panInfo.moved = false;
    }
    if (e.cancelable) e.preventDefault();
  }

  function onMove(e) {
    if (!pointer.active || (pointer.id !== null && e.pointerId !== pointer.id)) return;
    var p = toLocal(e);
    var now = performance.now();

    if (pointer.mode === 'pan') {
      var dx = p.x - panInfo.x0;
      if (Math.abs(dx) > 3) panInfo.moved = true;
      setCam(panInfo.camStart - dx);
      var dt = Math.max(1, now - panInfo.lastT);
      var vx = (p.x - panInfo.lastX) / dt * 1000;
      if (now - panInfo.lastT > 90) vx = 0;
      camVel = clamp(lerp(camVel, -vx, 0.40), -1600, 1600);
      panInfo.lastX = p.x;
      panInfo.lastT = now;
      if (e.cancelable) e.preventDefault();
      return;
    }

    var wpx = cam + p.x;
    var dist = Math.sqrt((wpx - pointer.x) * (wpx - pointer.x) + (p.y - pointer.y) * (p.y - pointer.y));
    var steps = Math.min(8, Math.max(1, Math.round(dist / 10)));
    var rad = captureRadius();
    for (var s = 1; s <= steps; s++) {
      var mx = lerp(pointer.x, wpx, s / steps), my = lerp(pointer.y, p.y, s / steps);
      var hit = nearestStar(mx, my, rad);
      if (hit >= 0 && hit !== lastStar) registerHit(hit);
      TRAIL.push({ x: mx, y: my, t: now });
    }
    while (TRAIL.length > 80) TRAIL.shift();
    pointer.x = wpx; pointer.y = p.y;
    if (e.cancelable) e.preventDefault();
  }

  function onUp(e) {
    if (!pointer.active) return;
    if (e && pointer.id !== null && e.pointerId !== pointer.id) return;
    pointer.active = false; pointer.id = null; lastStar = -1;
    TRAIL.length = 0;
    if (pointer.mode === 'pan' && Math.abs(camVel) > 60) {
      /* 손을 뗀 뒤의 관성 — 한 번 더 밀리는 느낌만 남기고 곧 멎는다 */
      camVel = clamp(camVel * 0.42, -620, 620);
    } else {
      camVel = 0;
    }
    try { if (e && e.pointerId != null) cv.releasePointerCapture(e.pointerId); } catch (err) {}
  }

  cv.addEventListener('pointerdown', onDown, { passive: false });
  cv.addEventListener('pointermove', onMove, { passive: false });
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* 데스크톱: 휠(가로/세로)로도 밤하늘을 넘긴다 */
  cv.addEventListener('wheel', function (e) {
    if (!WORLD_W) return;
    var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY * 0.55;
    setCam(cam + d);
    camVel = 0; camTarget = null;
    hideHint();
    if (e.cancelable) e.preventDefault();
  }, { passive: false });

  /* 키보드: ← → 로 구역 이동, 1~4 로 바로 이동 */
  window.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { goZone(zoneAtCam() - 1); hideHint(); }
    else if (e.key === 'ArrowRight') { goZone(zoneAtCam() + 1); hideHint(); }
    else if (e.key >= '1' && e.key <= '4') { goZone(parseInt(e.key, 10) - 1); hideHint(); }
  });

  /* ── iOS Safari·인앱 웹뷰: 화면 자체가 밀려 내려오는 바운스·당겨서 새로고침·핀치 확대 차단 ──
     · iOS는 CSS touch-action:none 만으로는 Safari가 제스처를 가져가므로,
       touchstart·touchmove의 기본 동작을 직접 막아야 확실하다(첫 touchmove를 막아야 스크롤이 시작되지 않는다).
     · 예외: '? 플레이 방법' 시트(#bbFoot) 내부 스크롤 · 입력 요소 · 버튼/링크/FAQ 탭
       → 이들 위에서는 기본 동작을 그대로 두어 시트 스크롤과 탭이 100% 정상 동작한다. */
  var footEl = null;
  function footNode() {
    if (!footEl || !footEl.isConnected) footEl = document.getElementById('bbFoot');
    return footEl;
  }
  function touchAllowed(el) {
    if (!el || !el.closest) return false;
    if (el.closest('input,textarea,select,[contenteditable="true"]')) return true;
    var f = footNode();
    if (f && document.documentElement.classList.contains('bb-foot-open') && f.contains(el)) return true;
    return false;
  }
  function stopGesture(e) {
    if (!e.cancelable) return;
    if (touchAllowed(e.target)) return;
    e.preventDefault();
  }
  function stopTouchStart(e) {
    if (!e.cancelable) return;
    var el = e.target;
    if (!el || !el.closest) return;
    if (touchAllowed(el)) return;
    if (el.closest('a,button,summary,details,label,[role="button"]')) return;
    e.preventDefault();
  }
  document.addEventListener('touchstart', stopTouchStart, { passive: false });
  document.addEventListener('touchmove', stopGesture, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (n) {
    document.addEventListener(n, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
  });

  /* ────────────────────────────── 10. 구역 인디케이터 ────────────────────────────── */
  var zonesEl = document.getElementById('zones');
  var zNameEl = document.getElementById('zName');
  var zPrev = document.getElementById('zPrev');
  var zNext = document.getElementById('zNext');
  var zDots = [];
  if (zonesEl) zDots = Array.prototype.slice.call(zonesEl.querySelectorAll('.zdot'));
  var paintedZone = -1;

  function zoneAtCam() { return clamp(Math.round(cam / W), 0, ZONE_COUNT - 1); }

  function paintZones(force) {
    var z = zoneAtCam();
    if (!force && z === paintedZone) return;
    var prev = paintedZone;
    paintedZone = z;
    for (var i = 0; i < zDots.length; i++) {
      if (i === z) zDots[i].setAttribute('aria-current', 'true');
      else zDots[i].removeAttribute('aria-current');
    }
    if (zPrev) zPrev.disabled = z === 0;
    if (zNext) zNext.disabled = z === ZONE_COUNT - 1;
    if (zNameEl) zNameEl.textContent = ZONE_NAMES[z];
    if (prev >= 0 && prev !== z && pointer.active) playZoneCue(z > prev ? 1 : -1);
  }

  zPrev && zPrev.addEventListener('click', function () { goZone(zoneAtCam() - 1); hideHint(); });
  zNext && zNext.addEventListener('click', function () { goZone(zoneAtCam() + 1); hideHint(); });
  zDots.forEach(function (b, i) {
    b.addEventListener('click', function () { goZone(i); hideHint(); });
  });

  /* ────────────────────────────── 11. 그리기 ────────────────────────────── */
  function drawGlowStar(s, lit, flash, t) {
    var sx = s.x - cam;
    var breathe = 0.88 + 0.12 * Math.sin(t * 0.0011 + s.ph);
    var litAmt = clamp(lit, 0, 1);
    var fl = clamp(flash, 0, 1);
    var core = s.r * (0.80 + 0.14 * litAmt + 0.26 * fl);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    var hR = s.r * (5.2 + 4.4 * litAmt + 5.5 * fl);
    var hg = ctx.createRadialGradient(sx, s.y, 0, sx, s.y, hR);
    if (litAmt > 0.05) {
      hg.addColorStop(0.00, 'rgba(255,246,224,' + (0.40 * litAmt + 0.20 * fl).toFixed(3) + ')');
      hg.addColorStop(0.22, 'rgba(255,214,146,' + (0.22 * litAmt + 0.13 * fl).toFixed(3) + ')');
      hg.addColorStop(0.56, 'rgba(255,190,110,' + (0.070 * litAmt).toFixed(3) + ')');
      hg.addColorStop(1.00, 'rgba(255,180,96,0)');
    } else {
      hg.addColorStop(0.00, 'rgba(226,236,255,' + (0.18 * breathe).toFixed(3) + ')');
      hg.addColorStop(0.30, 'rgba(196,212,255,' + (0.048 * breathe).toFixed(3) + ')');
      hg.addColorStop(1.00, 'rgba(170,190,255,0)');
    }
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(sx, s.y, hR, 0, TAU); ctx.fill();

    var spikeLen = core * (litAmt > 0.05 ? (5.8 + 4.2 * litAmt + 5.4 * fl) : (4.0 + 1.6 * s.b));
    var spikeA = litAmt > 0.05 ? (0.26 + 0.26 * litAmt + 0.24 * fl) : (0.10 + 0.08 * s.b);
    var col = litAmt > 0.05 ? '255,228,172' : '226,237,255';
    var sg = ctx.createLinearGradient(sx - spikeLen, s.y, sx + spikeLen, s.y);
    sg.addColorStop(0, 'rgba(' + col + ',0)');
    sg.addColorStop(0.5, 'rgba(' + col + ',' + spikeA.toFixed(3) + ')');
    sg.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.strokeStyle = sg;
    ctx.lineWidth = Math.max(0.5, core * 0.26);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - spikeLen, s.y); ctx.lineTo(sx + spikeLen, s.y);
    ctx.moveTo(sx, s.y - spikeLen * 0.76); ctx.lineTo(sx, s.y + spikeLen * 0.76);
    ctx.stroke();

    var cR = core * 1.25;
    var cg = ctx.createRadialGradient(sx, s.y, 0, sx, s.y, cR);
    if (litAmt > 0.05) {
      cg.addColorStop(0.00, 'rgba(255,253,246,1)');
      cg.addColorStop(0.42, 'rgba(255,240,208,0.92)');
      cg.addColorStop(0.72, 'rgba(255,216,150,0.34)');
      cg.addColorStop(1.00, 'rgba(255,200,120,0)');
    } else {
      cg.addColorStop(0.00, 'rgba(255,255,255,' + (0.80 + 0.16 * s.b).toFixed(3) + ')');
      cg.addColorStop(0.40, 'rgba(242,247,255,0.60)');
      cg.addColorStop(0.72, 'rgba(212,224,255,0.20)');
      cg.addColorStop(1.00, 'rgba(190,208,255,0)');
    }
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(sx, s.y, cR, 0, TAU); ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * Math.max(litAmt, fl)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(sx, s.y, Math.max(0.5, core * 0.30), 0, TAU); ctx.fill();

    if (fl > 0.02) {
      var rr = core * (2.0 + (1 - fl) * 8);
      ctx.strokeStyle = 'rgba(255,225,164,' + (fl * 0.34).toFixed(3) + ')';
      ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.arc(sx, s.y, rr, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawLinks(now) {
    if (!LINKS.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var i = 0; i < LINKS.length; i++) {
      var l = LINKS[i];
      var a = STARS[l.a], b = STARS[l.b];
      if (!a || !b) continue;
      var ax = a.x - cam, bx = b.x - cam;
      if (Math.max(ax, bx) < -40 || Math.min(ax, bx) > W + 40) continue;
      var p = clamp(l.p, 0, 1);
      var ex = lerp(ax, bx, p), ey = lerp(a.y, b.y, p);
      var shimmer = 0.88 + 0.12 * Math.sin(now * 0.0016 + i * 1.7);
      var g = ctx.createLinearGradient(ax, a.y, bx, b.y);
      g.addColorStop(0, 'rgba(255,220,158,' + (0.50 * shimmer).toFixed(3) + ')');
      g.addColorStop(0.5, 'rgba(255,240,208,' + (0.76 * shimmer).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,220,158,' + (0.50 * shimmer).toFixed(3) + ')');

      ctx.strokeStyle = 'rgba(255,190,100,' + (0.085 * shimmer).toFixed(3) + ')';
      ctx.lineWidth = 7.0;
      ctx.beginPath(); ctx.moveTo(ax, a.y); ctx.lineTo(ex, ey); ctx.stroke();

      ctx.strokeStyle = g;
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(ax, a.y); ctx.lineTo(ex, ey); ctx.stroke();

      ctx.strokeStyle = 'rgba(255,250,236,' + (0.82 * shimmer).toFixed(3) + ')';
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(ax, a.y); ctx.lineTo(ex, ey); ctx.stroke();
    }
    ctx.restore();
  }

  function drawTrail(now) {
    var pts = [];
    for (var i = 0; i < TRAIL.length; i++) {
      var age = now - TRAIL[i].t;
      if (age < 240) pts.push(TRAIL[i]);
    }
    if (pointer.active && pointer.mode === 'link') pts.push({ x: pointer.x, y: pointer.y, t: now });

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (var k = 1; k < pts.length; k++) {
      var p0 = pts[k - 1], p1 = pts[k];
      var a = clamp(1 - (now - p1.t) / 240, 0, 1) * 0.5;
      if (a <= 0.01) continue;
      var x0 = p0.x - cam, x1 = p1.x - cam;
      if (Math.max(x0, x1) < -30 || Math.min(x0, x1) > W + 30) continue;
      ctx.strokeStyle = 'rgba(255,206,132,' + (a * 0.30).toFixed(3) + ')';
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(x0, p0.y); ctx.lineTo(x1, p1.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,198,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1.35;
      ctx.beginPath(); ctx.moveTo(x0, p0.y); ctx.lineTo(x1, p1.y); ctx.stroke();
    }

    if (pointer.active && pointer.mode === 'link') {
      var px = pointer.x - cam;
      var R = Math.max(20, Math.min(W, H) * 0.060);
      var g = ctx.createRadialGradient(px, pointer.y, 0, px, pointer.y, R);
      g.addColorStop(0, 'rgba(255,246,222,0.38)');
      g.addColorStop(0.28, 'rgba(255,212,140,0.18)');
      g.addColorStop(0.65, 'rgba(255,190,110,0.055)');
      g.addColorStop(1, 'rgba(255,180,96,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, pointer.y, R, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawMotes(dt, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < MOTES.length; i++) {
      var m = MOTES[i];
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.y < H * 0.04) { m.y = H * 0.78; m.x = rand(cam - 40, cam + W + 40); }
      if (m.x < cam - 80) m.x = cam + W + 60;
      if (m.x > cam + W + 80) m.x = cam - 60;
      var a = m.a * (0.55 + 0.45 * Math.sin(t * m.sp + m.ph));
      if (a <= 0.005) continue;
      var sx = m.x - cam;
      var g = ctx.createRadialGradient(sx, m.y, 0, sx, m.y, m.r * 2.4);
      g.addColorStop(0, 'rgba(255,226,178,' + a.toFixed(3) + ')');
      g.addColorStop(0.5, 'rgba(255,206,146,' + (a * 0.32).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, m.y, m.r * 2.4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawDust(dt, t) {
    if (!DUST.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = DUST.length - 1; i >= 0; i--) {
      var d = DUST[i];
      d.life += dt;
      if (d.life >= d.max) { DUST.splice(i, 1); continue; }
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.vx *= 0.986; d.vy = d.vy * 0.986 + 9 * dt;
      var k = d.life / d.max;
      var a = Math.sin(Math.min(1, k * 1.25) * Math.PI) * (0.55 + 0.45 * Math.sin(t * 0.006 + d.tw));
      a *= 0.9;
      if (a <= 0.01) continue;
      var sx = d.x - cam;
      if (sx < -80 || sx > W + 80) continue;
      var col = d.warm ? '255,215,150' : '230,238,255';
      var g = ctx.createRadialGradient(sx, d.y, 0, sx, d.y, d.r * 3.4);
      g.addColorStop(0, 'rgba(' + col + ',' + clamp(a * 1.15, 0, 1).toFixed(3) + ')');
      g.addColorStop(0.35, 'rgba(' + col + ',' + (a * 0.3).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, d.y, d.r * 3.4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawMeteors(dt) {
    if (!METS.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = METS.length - 1; i >= 0; i--) {
      var m = METS[i];
      m.life += dt;
      if (m.life < 0) continue;
      if (m.life > m.max) { METS.splice(i, 1); continue; }
      m.x += m.vx * dt; m.y += m.vy * dt;
      var k = m.life / m.max;
      var fade = Math.sin(clamp(k, 0, 1) * Math.PI);
      var sp = Math.sqrt(m.vx * m.vx + m.vy * m.vy);
      var dx = m.vx / sp, dy = m.vy / sp;
      var hx = m.x - cam;
      var tx = hx - dx * m.len, ty = m.y - dy * m.len;

      var g = ctx.createLinearGradient(hx, m.y, tx, ty);
      g.addColorStop(0, 'rgba(255,250,236,' + (0.92 * fade).toFixed(3) + ')');
      g.addColorStop(0.10, 'rgba(255,228,172,' + (0.52 * fade).toFixed(3) + ')');
      g.addColorStop(0.34, 'rgba(255,198,124,' + (0.16 * fade).toFixed(3) + ')');
      g.addColorStop(0.70, 'rgba(255,186,104,0.03)');
      g.addColorStop(1, 'rgba(255,180,96,0)');
      ctx.lineCap = 'round';

      ctx.strokeStyle = 'rgba(255,198,126,' + (0.045 * fade * fade).toFixed(3) + ')';
      ctx.lineWidth = m.w * 2.2;
      ctx.beginPath(); ctx.moveTo(hx, m.y); ctx.lineTo(tx, ty); ctx.stroke();

      ctx.strokeStyle = g;
      ctx.lineWidth = m.w * 0.85;
      ctx.beginPath(); ctx.moveTo(hx, m.y); ctx.lineTo(tx, ty); ctx.stroke();

      var hr = 2.2 + 1.1 * Math.sin(k * Math.PI);
      var hg = ctx.createRadialGradient(hx, m.y, 0, hx, m.y, hr * 3.2);
      hg.addColorStop(0, 'rgba(255,255,250,' + (0.98 * fade).toFixed(3) + ')');
      hg.addColorStop(0.26, 'rgba(255,236,190,' + (0.45 * fade).toFixed(3) + ')');
      hg.addColorStop(1, 'rgba(255,205,130,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(hx, m.y, hr * 3.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ────────────────────────────── 12. 루프 ────────────────────────────── */
  var lastT = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - (lastT || now)) / 1000);
    lastT = now;

    /* 카메라 */
    if (camTarget != null) {
      var d = camTarget - cam;
      if (Math.abs(d) < 0.6) { cam = camTarget; camTarget = null; }
      else cam += d * Math.min(1, dt * 6.5);
      camVel = 0;
    } else if (Math.abs(camVel) > 2) {
      cam += camVel * dt;
      camVel *= Math.pow(0.00022, dt);   /* 약 8.2/s 로 감쇠 — 0.1초에 45% */
      if (cam <= 0) { cam = 0; camVel = 0; }
      if (cam >= maxCam()) { cam = maxCam(); camVel = 0; }
    }
    setCam(cam);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);

    if (world.width) {
      var sw = W * ws;
      var sx = clamp(cam * ws, 0, Math.max(0, world.width - sw));
      ctx.drawImage(world, sx, 0, sw, world.height, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#04070F';
      ctx.fillRect(0, 0, W, H);
    }

    for (var i = 0; i < LINKS.length; i++) {
      if (LINKS[i].p < 1) LINKS[i].p = Math.min(1, LINKS[i].p + dt * 6.5);
    }
    for (var j = 0; j < FLASH.length; j++) {
      if (FLASH[j] > 0) FLASH[j] = Math.max(0, FLASH[j] - dt * 1.85);
    }

    drawMotes(dt, now);
    drawLinks(now);
    for (var s = 0; s < STARS.length; s++) {
      var st = STARS[s];
      if (st.x - cam < -70 || st.x - cam > W + 70) continue;
      drawGlowStar(st, LIT[s], FLASH[s], now);
    }
    drawTrail(now);
    drawDust(dt, now);
    drawMeteors(dt, now);

    paintZones(false);
    requestAnimationFrame(frame);
  }

  /* ────────────────────────────── 13. 크기 ────────────────────────────── */
  var resizeTimer = null;
  function resize(force) {
    var w = Math.round(window.innerWidth);
    var h = Math.round(window.innerHeight);
    if (!force && Math.abs(w - W) < 2 && Math.abs(h - H) < 3) return;
    W = w; H = h;
    DPR = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    WORLD_W = W * ZONE_COUNT;
    renderWorld();
    placeStars();
    if (!MOTES.length) spawnMotes();
    setCam(cam);
    paintZones(true);
  }
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(false); }, 90);
  });
  window.addEventListener('orientationchange', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(true); }, 220);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { resize(false); }, 120);
    });
  }

  /* ────────────────────────────── 14. 도구 버튼 ────────────────────────────── */
  var soundBtn = document.getElementById('soundBtn');
  var resetBtn = document.getElementById('resetBtn');
  var shareBtn = document.getElementById('shareBtn');

  function paintSound() {
    soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', soundOn ? '소리 끄기' : '소리 켜기');
  }
  soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    try { localStorage.setItem('sl_sound', soundOn ? '1' : '0'); } catch (e) {}
    paintSound();
    if (soundOn) {
      ensureAudio();
      if (MASTER) { try { MASTER.gain.setTargetAtTime(0.85, AC.currentTime, 0.08); } catch (e) { MASTER.gain.value = 0.85; } }
      tone(PENTA[0], 0, 1.8, 0.06, 0);
    } else if (MASTER) {
      try { MASTER.gain.setTargetAtTime(0, AC.currentTime, 0.05); } catch (e) { MASTER.gain.value = 0; }
    }
    hideHint();
  });

  resetBtn.addEventListener('click', function () {
    LINKS.length = 0;
    for (var i = 0; i < LIT.length; i++) { LIT[i] = 0; FLASH[i] = 0; }
    ZONE_DONE = [false, false, false, false];
    clearTimeout(zoneTimer);
    lastStar = -1;
    TRAIL.length = 0;
    for (var d = 0; d < 22; d++) {
      burstDust(cam + rand(W * 0.12, W * 0.88), rand(H * 0.12, H * 0.66), 1, 20, true);
    }
    if (liveEl) liveEl.textContent = '별자리를 지우고 새 밤하늘을 준비했어요.';
    playSoftBlip();
    hideHint();
  });

  /* ── 반반 복귀 링크 — 실행 위치로 자동 분기 ─────────────────────────────
     어드민이 ZIP을 올리면 저장된 HTML 하나를 blob: URL로 연다. blob: 문서에서는
     location.hostname 이 비고 location.origin 만 부모 페이지(상용이면
     https://banban.co.kr)를 가리키며, '../../' 상대경로도 해석되지 않아 링크가 죽는다.
     실행 위치로 사이트 루트를 구해 상단 ·하단 복귀/정책 링크를 절대 주소로 바꾼다.
     (정적 배포에서는 상대경로가 가리키던 값과 같다.) */
  var BB_SITE = (function () {
    var O = String(location.origin || '');
    var H = '';
    try { H = O && O !== 'null' ? new URL(O).hostname : ''; } catch (e) { H = ''; }
    if (!H) H = String(location.hostname || '');
    if (/(^|\.)banban\.co\.kr$/i.test(H)) return 'https://banban.co.kr/';
    if (/lookbw2010/i.test(H)) return O + '/onetap-lab/v2/';
    if (location.protocol === 'blob:') return O.replace(/\/+$/, '') + '/';
    try { return new URL('../../', location.href).href; }
    catch (e) { return O.replace(/\/+$/, '') + '/'; }
  })();
  (function fixSiteLinks() {
    if (location.protocol !== 'blob:' && location.protocol !== 'file:') return;
    function run() {
      var list = document.querySelectorAll('a[href^="../../"]');
      for (var i = 0; i < list.length; i++) {
        list[i].setAttribute('href', BB_SITE + list[i].getAttribute('href').replace(/^(\.\.\/)+/, ''));
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
  })();

  function doShare() {
    var url = location.href.split('#')[0];
    var title = '밤하늘 별 잇기 — 반반';
    var text = '나 이거 하면서 쉬는 중, 너도 해봐';
    if (window.BANBAN && window.BANBAN.share) {
      window.BANBAN.share({ title: title, text: text, url: url });
      return;
    }
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: url }).catch(function () { copyUrl(url); });
    } else copyUrl(url);
  }
  function copyUrl(url) {
    var done = function () { if (window.BANBAN && window.BANBAN.toast) window.BANBAN.toast('링크가 복사되었습니다!'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, legacy);
    } else legacy();
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = url; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
  }
  shareBtn.addEventListener('click', function () { doShare(); hideHint(); });

  /* ────────────────────────────── 15. 시작 ────────────────────────────── */
  (function grain() {
    var g = document.getElementById('grain');
    if (!g) return;
    try {
      var c = document.createElement('canvas');
      c.width = c.height = 150;
      var x = c.getContext('2d');
      var img = x.createImageData(150, 150);
      for (var i = 0; i < img.data.length; i += 4) {
        var v = 118 + Math.random() * 137;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 24;
      }
      x.putImageData(img, 0, 0);
      g.style.backgroundImage = 'url(' + c.toDataURL('image/png') + ')';
    } catch (e) {}
  })();

  resize(true);
  paintSound();
  requestAnimationFrame(frame);

  setTimeout(function () { if (!interacted && hintEl) hintEl.classList.add('gone'); }, 11000);

  var kick = function () {
    ensureAudio();
    window.removeEventListener('pointerdown', kick);
    window.removeEventListener('keydown', kick);
    window.removeEventListener('touchstart', kick);
  };
  window.addEventListener('pointerdown', kick, { passive: true });
  window.addEventListener('touchstart', kick, { passive: true });
  window.addEventListener('keydown', kick);

  /* QA·검수용 (주소에 ?debug=1 을 붙였을 때만) */
  if (/[?&]debug=1/.test(location.search)) {
    window.__SL = {
      stars: function () {
        return STARS.map(function (s) { return { x: Math.round(s.x - cam), y: Math.round(s.y), z: s.z }; });
      },
      allStars: function () {
        return STARS.map(function (s) { return { x: Math.round(s.x), y: Math.round(s.y), z: s.z }; });
      },
      state: function () {
        return {
          links: LINKS.length,
          cam: Math.round(cam),
          zone: zoneAtCam(),
          worldW: WORLD_W,
          zonesDone: ZONE_DONE.slice(),
          lit: LIT.filter(function (v) { return v > 0.2; }).length,
          bg: [world.width, world.height, +ws.toFixed(2)]
        };
      },
      goZone: function (z) { goZone(z, true); },
      pan: function (x) { camTarget = null; camVel = 0; setCam(x); },
      reset: function () { resetBtn.click(); },
      mets: function () { return METS.map(function (m) { return { x: Math.round(m.x), y: Math.round(m.y), life: +m.life.toFixed(2) }; }); },
      auroraPng: function () { return auroCv.toDataURL('image/png'); }
    };
  }
})();
