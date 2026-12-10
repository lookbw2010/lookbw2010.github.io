/* ══════════════════════════════════════════════════════════════════════
   밤하늘 별 잇기 (starlight-healing) — 반반 BANBAN V2
   · 딥 미드나잇 인디고 밤하늘 + 사선 은하수 + 반짝이는 배경 별
   · 하단 산·호수 실루엣, 손끝 황금빛 글로우, 별을 이으면 황금빛 선
   · Web Audio 펜타토닉 오르골, 별똥별·별가루 클라이맥스
   · 점수·타이머·입력 없음. 저장 없음. 소리 설정만 localStorage.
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

  /* ────────────────────────────── 1. 캔버스 ────────────────────────────── */
  var cv = document.getElementById('sky');
  var ctx = cv.getContext('2d', { alpha: true });
  var W = 0, H = 0, DPR = 1;
  var bg = document.createElement('canvas');
  var bgx = bg.getContext('2d');

  /* ── 별자리 별 (정규화 좌표: x 0~1, y 0~1 = 하늘 영역 안) ── */
  /* 24개 별을 밤하늘 위쪽 끝부터 하단 산맥 바로 위까지 고르게 흩어 놓는다.
     (정규화 y 0 = 상단 여백 아래, 1 = 산맥 바로 위 — 위·아래 75~80% 영역에 고르게) */
  var STAR_DEFS = [
    [0.128, 0.019, 2.4, 0.94], [0.372, 0.046, 1.9, 0.82],
    [0.612, 0.012, 2.6, 1.00], [0.842, 0.076, 1.7, 0.70],
    [0.955, 0.217, 2.1, 0.86], [0.756, 0.181, 2.4, 0.95],
    [0.548, 0.245, 1.8, 0.74], [0.318, 0.292, 2.2, 0.90],
    [0.098, 0.258, 1.6, 0.66], [0.206, 0.433, 2.5, 0.98],
    [0.436, 0.375, 1.7, 0.72], [0.622, 0.443, 2.6, 1.00],
    [0.822, 0.356, 1.9, 0.82], [0.930, 0.527, 2.2, 0.89],
    [0.712, 0.565, 2.4, 0.95], [0.506, 0.599, 2.0, 0.85],
    [0.276, 0.569, 1.7, 0.73], [0.062, 0.642, 2.1, 0.88],
    [0.166, 0.764, 2.4, 0.96], [0.386, 0.811, 1.8, 0.74],
    [0.596, 0.736, 2.6, 1.00], [0.792, 0.708, 1.7, 0.70],
    [0.944, 0.806, 2.2, 0.90], [0.508, 0.988, 2.0, 0.86]
  ];
  var STARS = [];
  var SKY_TOP = 0, SKY_BOT = 0;

  /* ────────────────────────────── 2. 밤하늘 배경 ────────────────────────────── */
  var mist = document.createElement('canvas');

  function renderSky() {
    if (!W || !H) return;
    bg.width = Math.max(1, Math.round(W * DPR));
    bg.height = Math.max(1, Math.round(H * DPR));
    bgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bgx.globalAlpha = 1;
    bgx.globalCompositeOperation = 'source-over';
    bgx.clearRect(0, 0, W, H);

    var horizonY = H * 0.815;
    var rnd = seedRnd(20261211);

    /* ① 하늘 색은 CSS(.sky)가 그린다 — 이 캔버스는 별·성운만 투명 위에 얹는다 */
    /* ③ 은하수 — 사선으로 흐르는 성운 미스트 */
    drawMilkyWay(bgx, W, H, horizonY, rnd);

    /* ④ 은하수 안의 별가루 (미스트 위에 또렷하게) */
    drawBandStars(bgx, W, H, rnd);

    /* ⑤ 은하수 밖 배경 별 */
    drawFieldStars(bgx, W, H, horizonY, rnd);

    /* 하단 산·호수·나무는 별도 SVG 레이어(.land)가 그린다 */
  }

  function bandAxis(w, h) {
    var ax = w * 0.075, ay = -h * 0.22;
    var bx = w * 0.930, by = h * 1.22;
    var dx = bx - ax, dy = by - ay;
    var L = Math.sqrt(dx * dx + dy * dy);
    return { ax: ax, ay: ay, ux: dx / L, uy: dy / L, L: L, nx: -dy / L, ny: dx / L };
  }

  /* ── 은하수: 반투명 성운을 작은 캔버스에 그린 뒤 블러해서 얹는다 ── */
  function drawMilkyWay(g, w, h, horizonY, rnd) {
    var A = bandAxis(w, h);
    var F = 0.55;
    var mw = Math.max(80, Math.round(w * F)), mh = Math.max(80, Math.round(h * F));
    mist.width = mw; mist.height = mh;
    var m = mist.getContext('2d');
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.clearRect(0, 0, mw, mh);

    var ax = A.ax * F, ay = A.ay * F, L = A.L * F, ux = A.ux, uy = A.uy, nx = A.nx, ny = A.ny;
    var wm = w * F;
    var i, t, off, cx, cy, rad, rg;

    m.globalCompositeOperation = 'lighter';

    /* 성운 기운 — 아주 옅은 덩어리를 여러 겹 */
    var PAL = [
      ['rgba(52,70,144,'], ['rgba(84,90,172,'],
      ['rgba(34,48,110,'], ['rgba(136,138,198,'],
      ['rgba(112,108,180,'], ['rgba(202,190,180,'],
      ['rgba(58,96,160,']
    ];
    for (i = 0; i < 110; i++) {
      t = rnd();
      var spread = wm * (0.085 + 0.170 * Math.sin(Math.PI * clamp(t * 0.92 + 0.04, 0, 1)));
      off = gauss(rnd) * spread * 0.82;
      cx = ax + ux * (L * t) + nx * off;
      cy = ay + uy * (L * t) + ny * off;
      rad = wm * (0.09 + rnd() * 0.17);
      var p = PAL[(rnd() * PAL.length) | 0];
      var al = 0.052 + 0.050 * rnd();
      al *= 0.55 + 0.9 * Math.sin(Math.PI * clamp(t * 0.95 + 0.03, 0, 1));
      rg = m.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rg.addColorStop(0, p[0] + al.toFixed(4) + ')');
      rg.addColorStop(0.42, p[0] + (al * 0.42).toFixed(4) + ')');
      rg.addColorStop(1, p[0] + '0)');
      m.fillStyle = rg;
      m.beginPath(); m.arc(cx, cy, rad, 0, TAU); m.fill();
    }

    /* 밝은 중심 — 은하핵 (넓고 부드럽게) */
    for (i = 0; i < 3; i++) {
      t = 0.48 + i * 0.06;
      cx = ax + ux * (L * t) + nx * gauss(rnd) * wm * 0.06;
      cy = ay + uy * (L * t) + ny * gauss(rnd) * wm * 0.06;
      rad = wm * (0.26 + rnd() * 0.13);
      rg = m.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rg.addColorStop(0, 'rgba(206,214,246,0.070)');
      rg.addColorStop(0.45, 'rgba(170,182,230,0.034)');
      rg.addColorStop(1, 'rgba(140,150,215,0)');
      m.fillStyle = rg;
      m.beginPath(); m.arc(cx, cy, rad, 0, TAU); m.fill();
    }

    /* 암흑대 — 성운을 가로지르는 먼지 결 */
    m.globalCompositeOperation = 'source-over';
    for (i = 0; i < 9; i++) {
      t = 0.12 + rnd() * 0.78;
      var spread2 = wm * (0.030 + rnd() * 0.060);
      off = gauss(rnd) * spread2;
      cx = ax + ux * (L * t) + nx * off;
      cy = ay + uy * (L * t) + ny * off;
      var rx = wm * (0.07 + rnd() * 0.12), ry = wm * (0.012 + rnd() * 0.026);
      m.save();
      m.translate(cx, cy);
      m.rotate(Math.atan2(uy, ux) + (rnd() - 0.5) * 0.30);
      rg = m.createRadialGradient(0, 0, 0, 0, 0, rx);
      rg.addColorStop(0, 'rgba(2,4,10,0.22)');
      rg.addColorStop(0.55, 'rgba(2,4,10,0.10)');
      rg.addColorStop(1, 'rgba(2,4,10,0)');
      m.fillStyle = rg;
      m.beginPath(); m.ellipse(0, 0, rx, ry, 0, 0, TAU); m.fill();
      m.restore();
    }

    /* 메인 캔버스로 — 부드럽게 번지도록 블러 */
    g.save();
    try { g.filter = 'blur(' + Math.max(6, w * 0.020).toFixed(1) + 'px)'; } catch (e) {}
    g.globalCompositeOperation = 'lighter';
    g.drawImage(mist, 0, 0, w, h);
    g.restore();
  }

  /* ── 은하수 띠 안의 별가루 ── */
  function drawBandStars(g, w, h, rnd) {
    var A = bandAxis(w, h);
    var i;
    g.save();
    g.globalCompositeOperation = 'lighter';

    /* 잔별 — 아주 작고 촘촘하게 */
    var fine = REDUCE ? 3000 : 8200;
    for (i = 0; i < fine; i++) {
      var t = rnd();
      var sig = w * (0.055 + 0.150 * Math.sin(Math.PI * clamp(t * 0.93 + 0.05, 0, 1)));
      var off = gauss(rnd) * sig;
      var x = A.ax + A.ux * (A.L * t) + A.nx * off;
      var y = A.ay + A.uy * (A.L * t) + A.ny * off;
      if (x < -8 || x > w + 8 || y < -8 || y > h + 8) continue;
      var b = Math.pow(rnd(), 3.0);
      var a = 0.030 + b * 0.30;
      var c = rnd();
      var col = c < 0.54 ? '204,216,255' : (c < 0.88 ? '255,255,255' : '255,226,196');
      g.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, 0.18 + b * 0.40, 0, TAU); g.fill();
    }

    /* 띠 안에서 조금 더 또렷한 별 — 적게, 작게 */
    for (i = 0; i < (REDUCE ? 34 : 80); i++) {
      var t2 = rnd();
      var sig2 = w * (0.045 + 0.120 * Math.sin(Math.PI * clamp(t2 * 0.93 + 0.05, 0, 1)));
      var off2 = gauss(rnd) * sig2;
      var x2 = A.ax + A.ux * (A.L * t2) + A.nx * off2;
      var y2 = A.ay + A.uy * (A.L * t2) + A.ny * off2;
      var r2 = 0.40 + Math.pow(rnd(), 2.4) * 0.55;
      var a2 = 0.18 + rnd() * 0.28;
      g.fillStyle = 'rgba(' + (rnd() < 0.76 ? '230,237,255' : '255,232,204') + ',' + a2.toFixed(3) + ')';
      g.beginPath(); g.arc(x2, y2, r2, 0, TAU); g.fill();
    }
    g.restore();
  }

  /* ── 은하수 밖 배경 별: 작고 조용한 별들 + 몇 개의 밝은 별 ── */
  function drawFieldStars(g, w, h, horizonY, rnd) {
    g.save();
    g.globalCompositeOperation = 'lighter';

    var n = REDUCE ? 480 : 980;
    for (var i = 0; i < n; i++) {
      var x = rnd() * w, y = rnd() * (horizonY - h * 0.01);
      var b = Math.pow(rnd(), 3.0);
      var a = 0.035 + b * 0.38;
      var col = rnd() < 0.76 ? '214,224,255' : '255,236,208';
      g.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, 0.20 + b * 0.50, 0, TAU); g.fill();
    }

    /* 조금 큰 별들 — 은은한 헤일로와 짧은 십자 */
    var bigs = [[0.452, 0.056], [0.915, 0.132], [0.062, 0.252], [0.936, 0.302],
      [0.132, 0.452], [0.882, 0.470], [0.052, 0.600], [0.836, 0.618],
      [0.392, 0.318], [0.712, 0.140], [0.952, 0.062], [0.258, 0.712],
      [0.806, 0.716], [0.362, 0.092], [0.760, 0.246], [0.075, 0.088]];
    for (var j = 0; j < bigs.length; j++) {
      var bx = bigs[j][0] * w + (rnd() - 0.5) * 7;
      var by = bigs[j][1] * h + (rnd() - 0.5) * 7;
      var br = 0.65 + rnd() * 0.5;
      var halo = g.createRadialGradient(bx, by, 0, bx, by, br * 6.0);
      halo.addColorStop(0, 'rgba(255,247,228,0.14)');
      halo.addColorStop(0.30, 'rgba(224,230,255,0.042)');
      halo.addColorStop(1, 'rgba(200,212,255,0)');
      g.fillStyle = halo;
      g.beginPath(); g.arc(bx, by, br * 6.0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,252,244,0.72)';
      g.beginPath(); g.arc(bx, by, br * 0.5, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,250,238,0.08)';
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(bx - br * 2.6, by); g.lineTo(bx + br * 2.6, by);
      g.moveTo(bx, by - br * 2.6); g.lineTo(bx, by + br * 2.6);
      g.stroke();
    }
    g.restore();
  }

  /* ────────────────────────────── 3. 별 · 연결 상태 ────────────────────────────── */
  var LINKS = [];          /* {a,b,p}  a,b = STAR 인덱스 */
  var LIT = [];            /* 각 별의 점등 정도 0~1 */
  var FLASH = [];          /* 별이 잡힐 때의 섬광 0~1 */
  var COMPLETE = false;
  var LINK_GOAL = 7;

  function placeStars() {
    /* 별자리 영역 = 상단 여백(9%) 아래부터 하단 산맥 띠(약 11%) 바로 위까지 → 화면 높이의 약 77% */
    SKY_TOP = H * 0.085;
    SKY_BOT = H * 0.860;
    STARS = STAR_DEFS.map(function (d, i) {
      return {
        i: i,
        x: W * (0.095 + d[0] * 0.822),
        y: SKY_TOP + (SKY_BOT - SKY_TOP) * d[1],
        r: d[2] * (W < 380 ? 0.92 : 1),
        b: d[3],
        ph: (i * 1.37) % TAU
      };
    });
    if (!LIT.length) LIT = STARS.map(function () { return 0; });
    if (!FLASH.length) FLASH = STARS.map(function () { return 0; });
  }

  /* ────────────────────────────── 4. 효과음 ────────────────────────────── */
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
    /* 아주 옅은 저음 배경 — 공간감 */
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
    var pan = (star.x / W - 0.5) * 0.7;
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

  /* ────────────────────────────── 5. 파티클 · 별똥별 ────────────────────────────── */
  var DUST = [];
  var METS = [];
  var MOTES = [];

  function spawnMotes() {
    MOTES = [];
    var n = REDUCE ? 8 : 16;
    for (var i = 0; i < n; i++) {
      MOTES.push({
        x: rand(0, W), y: rand(H * 0.08, H * 0.78),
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
    var startX = o.x != null ? o.x : rand(W * 0.45, W * 1.02);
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

  /* ────────────────────────────── 6. 상호작용 ────────────────────────────── */
  var pointer = { active: false, id: null, x: 0, y: 0 };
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
        checkComplete();
      } else {
        playSoftBlip();
      }
    }
    lastStar = i;
  }

  function checkComplete() {
    if (COMPLETE || LINKS.length < LINK_GOAL) return;
    COMPLETE = true;
    var cx = 0, cy = 0, n = 0;
    for (var i = 0; i < STARS.length; i++) {
      if (LIT[i] > 0.2) { cx += STARS[i].x; cy += STARS[i].y; n++; }
      FLASH[i] = Math.max(FLASH[i], 0.8);
    }
    if (!n) { cx = W * 0.5; cy = H * 0.35; } else { cx /= n; cy /= n; }
    burstDust(cx, cy, REDUCE ? 30 : 100, 180, true);
    for (var m = 0; m < (REDUCE ? 1 : 2); m++) {
      spawnMeteor(m * 950, {
        x: rand(W * 1.02, W * 1.22),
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
    pointer.active = true;
    pointer.id = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    var p = toLocal(e);
    pointer.x = p.x; pointer.y = p.y;
    TRAIL.length = 0;
    TRAIL.push({ x: p.x, y: p.y, t: performance.now() });
    hideHint();
    ensureAudio();
    var i = nearestStar(p.x, p.y, captureRadius());
    if (i >= 0) registerHit(i); else lastStar = -1;
    if (e.cancelable) e.preventDefault();
  }

  function onMove(e) {
    if (!pointer.active || (pointer.id !== null && e.pointerId !== pointer.id)) return;
    var p = toLocal(e);
    var now = performance.now();
    var dist = Math.sqrt((p.x - pointer.x) * (p.x - pointer.x) + (p.y - pointer.y) * (p.y - pointer.y));
    var steps = Math.min(8, Math.max(1, Math.round(dist / 10)));
    var rad = captureRadius();
    for (var s = 1; s <= steps; s++) {
      var mx = lerp(pointer.x, p.x, s / steps), my = lerp(pointer.y, p.y, s / steps);
      var hit = nearestStar(mx, my, rad);
      if (hit >= 0 && hit !== lastStar) registerHit(hit);
      TRAIL.push({ x: mx, y: my, t: now });
    }
    while (TRAIL.length > 80) TRAIL.shift();
    pointer.x = p.x; pointer.y = p.y;
    if (e.cancelable) e.preventDefault();
  }

  function onUp(e) {
    if (!pointer.active) return;
    if (e && pointer.id !== null && e.pointerId !== pointer.id) return;
    pointer.active = false; pointer.id = null; lastStar = -1;
    TRAIL.length = 0;
    try { if (e && e.pointerId != null) cv.releasePointerCapture(e.pointerId); } catch (err) {}
  }

  cv.addEventListener('pointerdown', onDown, { passive: false });
  cv.addEventListener('pointermove', onMove, { passive: false });
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ── iOS Safari·인앱 웹뷰: 화면 자체가 밀려 내려오는 바운스·당겨서 새로고침·핀치 확대 차단 ──
     · iOS는 CSS touch-action:none 만으로는 Safari가 제스처를 가져가므로,
       touchstart·touchmove의 기본 동작을 직접 막아야 확실하다(첫 touchmove를 막아야 스크롤이 시작되지 않는다).
     · 예외: '? 플레이 방법' 시트(#bbFoot) 내부 스크롤 · 입력 요소 · 버튼/링크/FAQ 탭
       → 이들 위에서는 기본 동작을 그대로 두어 시트 스크롤과 탭이 100% 정상 동작한다. */
  var footEl = null;
  function footNode() {
    /* app.js가 푸터(#bbFoot)보다 먼저 실행되므로 필요한 순간에 찾는다 */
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
  /* 버튼·링크·FAQ 탭은 touchstart 기본 동작을 건드리지 않는다(탭 반응 유지) */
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
  /* iOS 전용 두 손가락 확대 제스처 — 확대된 화면이 밀려 보이는 현상까지 막는다 */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (n) {
    document.addEventListener(n, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
  });

  /* ────────────────────────────── 7. 그리기 ────────────────────────────── */
  function drawGlowStar(s, lit, flash, t) {
    var breathe = 0.88 + 0.12 * Math.sin(t * 0.0011 + s.ph);
    var litAmt = clamp(lit, 0, 1);
    var fl = clamp(flash, 0, 1);
    var core = s.r * (0.80 + 0.14 * litAmt + 0.26 * fl);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    /* 넓은 기운 */
    var hR = s.r * (5.2 + 4.4 * litAmt + 5.5 * fl);
    var hg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, hR);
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
    ctx.beginPath(); ctx.arc(s.x, s.y, hR, 0, TAU); ctx.fill();

    /* 십자 플레어 */
    var spikeLen = core * (litAmt > 0.05 ? (5.8 + 4.2 * litAmt + 5.4 * fl) : (4.0 + 1.6 * s.b));
    var spikeA = litAmt > 0.05 ? (0.26 + 0.26 * litAmt + 0.24 * fl) : (0.10 + 0.08 * s.b);
    var col = litAmt > 0.05 ? '255,228,172' : '226,237,255';
    var sg = ctx.createLinearGradient(s.x - spikeLen, s.y, s.x + spikeLen, s.y);
    sg.addColorStop(0, 'rgba(' + col + ',0)');
    sg.addColorStop(0.5, 'rgba(' + col + ',' + spikeA.toFixed(3) + ')');
    sg.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.strokeStyle = sg;
    ctx.lineWidth = Math.max(0.5, core * 0.26);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - spikeLen, s.y); ctx.lineTo(s.x + spikeLen, s.y);
    ctx.moveTo(s.x, s.y - spikeLen * 0.76); ctx.lineTo(s.x, s.y + spikeLen * 0.76);
    ctx.stroke();

    /* 코어 — 점이 아니라 작은 빛덩이 */
    var cR = core * 1.25;
    var cg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, cR);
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
    ctx.beginPath(); ctx.arc(s.x, s.y, cR, 0, TAU); ctx.fill();

    /* 아주 작은 심 */
    ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * Math.max(litAmt, fl)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(0.5, core * 0.30), 0, TAU); ctx.fill();

    /* 잡힌 순간의 고리 */
    if (fl > 0.02) {
      var rr = core * (2.0 + (1 - fl) * 8);
      ctx.strokeStyle = 'rgba(255,225,164,' + (fl * 0.34).toFixed(3) + ')';
      ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.arc(s.x, s.y, rr, 0, TAU); ctx.stroke();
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
      var p = clamp(l.p, 0, 1);
      var ex = lerp(a.x, b.x, p), ey = lerp(a.y, b.y, p);
      var shimmer = 0.88 + 0.12 * Math.sin(now * 0.0016 + i * 1.7);
      var g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      g.addColorStop(0, 'rgba(255,220,158,' + (0.50 * shimmer).toFixed(3) + ')');
      g.addColorStop(0.5, 'rgba(255,240,208,' + (0.76 * shimmer).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,220,158,' + (0.50 * shimmer).toFixed(3) + ')');

      ctx.strokeStyle = 'rgba(255,190,100,' + (0.085 * shimmer).toFixed(3) + ')';
      ctx.lineWidth = 7.0;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, ey); ctx.stroke();

      ctx.strokeStyle = g;
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, ey); ctx.stroke();

      ctx.strokeStyle = 'rgba(255,250,236,' + (0.82 * shimmer).toFixed(3) + ')';
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, ey); ctx.stroke();
    }
    ctx.restore();
  }

  function drawTrail(now) {
    var pts = [];
    for (var i = 0; i < TRAIL.length; i++) {
      var age = now - TRAIL[i].t;
      if (age < 240) pts.push(TRAIL[i]);
    }
    if (pointer.active) pts.push({ x: pointer.x, y: pointer.y, t: now });

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (var k = 1; k < pts.length; k++) {
      var p0 = pts[k - 1], p1 = pts[k];
      var a = clamp(1 - (now - p1.t) / 240, 0, 1) * 0.5;
      if (a <= 0.01) continue;
      ctx.strokeStyle = 'rgba(255,206,132,' + (a * 0.30).toFixed(3) + ')';
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,198,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1.35;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }

    if (pointer.active) {
      var R = Math.max(20, Math.min(W, H) * 0.060);
      var g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, R);
      g.addColorStop(0, 'rgba(255,246,222,0.38)');
      g.addColorStop(0.28, 'rgba(255,212,140,0.18)');
      g.addColorStop(0.65, 'rgba(255,190,110,0.055)');
      g.addColorStop(1, 'rgba(255,180,96,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pointer.x, pointer.y, R, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawMotes(dt, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < MOTES.length; i++) {
      var m = MOTES[i];
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.y < H * 0.04) { m.y = H * 0.78; m.x = rand(0, W); }
      if (m.x < -20) m.x = W + 20;
      if (m.x > W + 20) m.x = -20;
      var a = m.a * (0.55 + 0.45 * Math.sin(t * m.sp + m.ph));
      if (a <= 0.005) continue;
      var g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 2.4);
      g.addColorStop(0, 'rgba(255,226,178,' + a.toFixed(3) + ')');
      g.addColorStop(0.5, 'rgba(255,206,146,' + (a * 0.32).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 2.4, 0, TAU); ctx.fill();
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
      var col = d.warm ? '255,215,150' : '230,238,255';
      var g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r * 3.4);
      g.addColorStop(0, 'rgba(' + col + ',' + clamp(a * 1.15, 0, 1).toFixed(3) + ')');
      g.addColorStop(0.35, 'rgba(' + col + ',' + (a * 0.3).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 3.4, 0, TAU); ctx.fill();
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
      var tx = m.x - dx * m.len, ty = m.y - dy * m.len;

      var g = ctx.createLinearGradient(m.x, m.y, tx, ty);
      g.addColorStop(0, 'rgba(255,250,236,' + (0.92 * fade).toFixed(3) + ')');
      g.addColorStop(0.10, 'rgba(255,228,172,' + (0.52 * fade).toFixed(3) + ')');
      g.addColorStop(0.34, 'rgba(255,198,124,' + (0.16 * fade).toFixed(3) + ')');
      g.addColorStop(0.70, 'rgba(255,186,104,0.03)');
      g.addColorStop(1, 'rgba(255,180,96,0)');
      ctx.lineCap = 'round';

      /* 넓은 잔광 */
      ctx.strokeStyle = 'rgba(255,198,126,' + (0.045 * fade * fade).toFixed(3) + ')';
      ctx.lineWidth = m.w * 2.2;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();

      /* 가는 심 */
      ctx.strokeStyle = g;
      ctx.lineWidth = m.w * 0.85;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();

      /* 머리 — 작고 밝게 */
      var hr = 2.2 + 1.1 * Math.sin(k * Math.PI);
      var hg = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, hr * 3.2);
      hg.addColorStop(0, 'rgba(255,255,250,' + (0.98 * fade).toFixed(3) + ')');
      hg.addColorStop(0.26, 'rgba(255,236,190,' + (0.45 * fade).toFixed(3) + ')');
      hg.addColorStop(1, 'rgba(255,205,130,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(m.x, m.y, hr * 3.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ────────────────────────────── 8. 루프 ────────────────────────────── */
  var lastT = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - (lastT || now)) / 1000);
    lastT = now;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    if (bg.width) ctx.drawImage(bg, 0, 0, W, H);
    else { ctx.fillStyle = '#04070F'; ctx.fillRect(0, 0, W, H); }

    for (var i = 0; i < LINKS.length; i++) {
      if (LINKS[i].p < 1) LINKS[i].p = Math.min(1, LINKS[i].p + dt * 6.5);
    }
    for (var j = 0; j < FLASH.length; j++) {
      if (FLASH[j] > 0) FLASH[j] = Math.max(0, FLASH[j] - dt * 1.85);
    }

    drawMotes(dt, now);
    drawLinks(now);
    for (var s = 0; s < STARS.length; s++) {
      drawGlowStar(STARS[s], LIT[s], FLASH[s], now);
    }
    drawTrail(now);
    drawDust(dt, now);
    drawMeteors(dt, now);

    requestAnimationFrame(frame);
  }

  /* ────────────────────────────── 9. 크기 ────────────────────────────── */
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
    renderSky();
    placeStars();
    if (!MOTES.length) spawnMotes();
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

  /* ────────────────────────────── 10. 도구 버튼 ────────────────────────────── */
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
    COMPLETE = false;
    lastStar = -1;
    TRAIL.length = 0;
    for (var d = 0; d < 22; d++) {
      burstDust(rand(W * 0.12, W * 0.88), rand(H * 0.12, H * 0.66), 1, 20, true);
    }
    if (liveEl) liveEl.textContent = '별자리를 지우고 새 밤하늘을 준비했어요.';
    playSoftBlip();
    hideHint();
  });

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

  /* ────────────────────────────── 11. 시작 ────────────────────────────── */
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

  setTimeout(function () { if (!interacted && hintEl) hintEl.classList.add('gone'); }, 9000);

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
      stars: function () { return STARS.map(function (s) { return { x: s.x, y: s.y }; }); },
      state: function () { return { links: LINKS.length, complete: COMPLETE, lit: LIT.filter(function (v) { return v > 0.2; }).length }; },
      reset: function () { resetBtn.click(); },
      mets: function () { return METS.map(function (m) { return { x: Math.round(m.x), y: Math.round(m.y), life: +m.life.toFixed(2) }; }); }
    };
  }
})();
