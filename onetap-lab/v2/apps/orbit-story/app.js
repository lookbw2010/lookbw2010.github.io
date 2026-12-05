/* 우리의 인연 궤적 — 두 이름/숫자가 만드는 결정론적 궤적 아트 (v2)
   · 두 값의 비율로 '마주 서는 바퀴(N)'를 정하고, N바퀴에서 두 점이 정확히 마주 선다.
   · 궤적은 얇은 골드·실버 망(토러스 매듭)으로 그려지고, 마지막에 두 점에서
     중심을 향해 뻗은 빛줄기 두 개가 별빛에서 하나로 이어진다.
   · 화면 60fps Canvas / 9:16 카드 PNG 저장 / ?a=&b= 링크 공유 / 외부 라이브러리 없음 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- const */
  var T_BUILD = 3.40;        // 궤적을 그리는 시간(초)
  var T_BEAT = 0.18;         // 도착 후 숨 고르기
  var T_JOIN = 1.10;         // 두 빛줄기가 이어지는 시간
  var TOTAL = T_BUILD + T_BEAT + T_JOIN;
  var MEET_AT = T_BUILD + T_BEAT + T_JOIN * 0.62;   // 별빛이 터지는 순간

  var LAPS_MIN = 12, LAPS_MAX = 48;

  var GOLD = [243, 203, 138];
  var GOLD_CORE = [255, 242, 209];
  var SILV = [212, 227, 255];
  var SILV_CORE = [245, 250, 255];

  /* ---------------------------------------------------------------- utils */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function hash32(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 13;
    return h >>> 0;
  }

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  var NUM_RE = /^\d{1,9}(?:[.,]\d{1,9})?$/;

  /* 입력 한 칸 → 수치 (숫자면 그 값, 이름이면 결정론적 해시) */
  function valueOf(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (NUM_RE.test(s)) {
      var p = s.replace(',', '.').split('.');
      var frac = p[1] || '';
      var n = parseInt(p[0] + frac, 10), d = Math.pow(10, frac.length);
      if (isFinite(n) && n > 0) return { num: n / d };
    }
    var h = hash32(s.toLowerCase());
    return { num: 1.19 + (h % 5231) / 1000 };      // 1.190 ~ 6.420
  }

  /* 두 값 → 궤적 사양
     rho  : 두 점의 상대 속도(느린 쪽/빠른 쪽)
     laps : 두 점이 정확히 마주 서는 바퀴 (12~48)
     rho 는 이 바퀴에서 위상차가 정확히 π가 되도록 스냅한다 → 마지막에 S자가 대칭 */
  function analyze(a, b) {
    var A = valueOf(a), B = valueOf(b);
    var same = Math.abs(A.num - B.num) < 1e-9;
    var lo = Math.min(A.num, B.num), hi = Math.max(A.num, B.num);
    var rhoRaw = clamp(hi > 0 ? lo / hi : 1, 0.16, 0.84);

    var laps = LAPS_MIN, best = 9;
    for (var q = LAPS_MIN; q <= LAPS_MAX; q++) {
      var f = q * rhoRaw, fr = f - Math.floor(f);
      var d = Math.abs(fr - 0.5);
      if (d < best - 1e-9) { best = d; laps = q; }
    }
    if (same) { laps = 12; best = 0; }

    var k = Math.round(laps * rhoRaw - 0.5);
    var rho = same ? 1 : clamp((k + 0.5) / laps, 0.06, 0.97);

    var seed = hash32(String(a) + '|' + String(b));
    var rnd = mulberry(seed);

    var endA = (150 - 14 + rnd() * 28) * Math.PI / 180;   // 실버(나)가 서는 각도
    var sweep = 1.18 + rnd() * 0.34;                      // 빛줄기가 감기는 각도
    var rot = rnd() * Math.PI * 2;

    return {
      aLabel: String(a), bLabel: String(b), same: same,
      rho: rho, rhoRaw: rhoRaw, laps: laps,
      meetGap: best * 360, endA: endA, sweep: sweep,
      rot: rot, seed: seed
    };
  }

  /* 그리는 진행률: 앞쪽은 빠르게 휘몰아치고 마지막 2~3바퀴는 천천히 도착 */
  function weaveP(u) {
    u = clamp(u, 0, 1);
    return 0.80 * (1 - Math.pow(1 - u, 2.2)) + 0.20 * u;
  }
  function joinP(u) {
    u = clamp(u, 0, 1);
    return 1 - Math.pow(1 - u, 3.2);
  }

  /* ---------------------------------------------------------------- audio */
  var Sound = (function () {
    var actx = null, master = null, muted = false, ready = false;
    var SCALE = [392.00, 440.00, 523.25, 587.33, 659.25, 783.99];

    function boot() {
      if (actx) { if (actx.state === 'suspended') actx.resume(); return actx; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
      master = actx.createGain();
      master.gain.value = muted ? 0 : 0.85;
      var lp = actx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 5200;
      master.connect(lp); lp.connect(actx.destination);
      ready = true;
      return actx;
    }

    function tone(freq, at, dur, gain, type) {
      if (!actx || muted) return;
      var t0 = actx.currentTime + at;
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.05);
      return o;
    }

    return {
      boot: boot,
      isMuted: function () { return muted; },
      setMuted: function (m) { muted = m; if (master) master.gain.value = m ? 0 : 0.85; },
      tick: function (i) {
        var f = SCALE[i % SCALE.length];
        tone(f, 0, 0.42, 0.012, 'sine');
      },
      meet: function () {
        var chord = [523.25, 659.25, 783.99, 1046.50];
        chord.forEach(function (f, i) { tone(f, i * 0.08, 3.0, 0.05, 'sine'); });
        tone(130.81, 0, 3.4, 0.045, 'sine');
        tone(261.63, 0.02, 3.0, 0.022, 'triangle');
      },
      chime: function () {
        tone(783.99, 0, 1.1, 0.028, 'sine');
        tone(1046.50, 0.06, 1.3, 0.022, 'sine');
      }
    };
  })();

  /* --------------------------------------------------------------- canvas */
  var cv, ctx, web, wctx, disp, dctx, mask, mctx;
  var cssW = 0, cssH = 0, dpr = 1, R = 160, cx = 0, cy = 0;
  var stars = [];

  var state = {
    spec: null,
    clock: 0,            // 애니메이션 시간(초)
    running: false,
    last: 0,
    strands: [],
    painted: false,      // web 캔버스에 하나라도 그려졌는지
    pProgress: 0,
    lap: 0,
    tickAt: -1,
    metAt: -1,           // 만난 시각(clock)
    headline: ''
  };

  /* ------------------------------------------------------------- geometry */
  function pt(r, ang) { return [cx + r * Math.cos(ang), cy - r * Math.sin(ang)]; }

  function sizeCanvas() {
    var w = Math.max(200, Math.round(cv.clientWidth));
    var h = Math.max(200, Math.round(cv.clientHeight));
    var d = Math.min(3, window.devicePixelRatio || 2);
    if (w === cssW && h === cssH && d === dpr) return false;
    cssW = w; cssH = h; dpr = d;

    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    ctx = cv.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);

    web = document.createElement('canvas');
    web.width = cv.width; web.height = cv.height;
    wctx = web.getContext('2d');
    wctx.setTransform(d, 0, 0, d, 0, 0);
    wctx.globalCompositeOperation = 'lighter';

    disp = document.createElement('canvas');
    disp.width = cv.width; disp.height = cv.height;
    dctx = disp.getContext('2d');

    mask = document.createElement('canvas');
    mask.width = cv.width; mask.height = cv.height;
    mctx = mask.getContext('2d');

    R = Math.min(w, h) * 0.452;
    cx = w / 2; cy = h / 2;

    makeStars();
    buildMask();
    resetPaint();
    return true;
  }

  function makeStars() {
    stars = [];
    var rnd = mulberry(hash32('stars' + Math.round(cssW) + 'x' + Math.round(cssH)));
    var n = clamp(Math.round(cssW * cssH / 5400), 24, 80);
    for (var i = 0; i < n; i++) {
      stars.push({
        x: rnd() * cssW, y: rnd() * cssH,
        r: 0.45 + rnd() * 1.25,
        p: rnd() * Math.PI * 2,
        s: 0.45 + rnd() * 1.3,
        sp: rnd() < 0.14
      });
    }
  }

  /* ---- 궤적 망(토러스 매듭) ---- */
  function buildStrands(spec) {
    var rnd = mulberry(spec.seed);
    var list = [];

    function fam(p, n, alpha, Rm, Rv, tilt, rot, jit) {
      for (var i = 0; i < n; i++) {
        var phi = i * Math.PI * 2 / n + 0.35 + (rnd() - 0.5) * 0.11;
        var rm = Rm + (rnd() - 0.5) * jit * 0.045;
        var rv = Rv + (rnd() - 0.5) * jit * 0.045;
        var tl = tilt + (rnd() - 0.5) * jit * 0.09;
        var rt = rot + (rnd() - 0.5) * jit * 0.10;
        var ct = Math.cos(tl), st = Math.sin(tl), cr = Math.cos(rt), sr = Math.sin(rt);
        var pts = [];
        for (var t = 0; t <= 200; t++) {
          var v = t / 200 * Math.PI * 2, u = p * v + phi;
          var rr = rm + rv * Math.cos(u), z = rv * Math.sin(u);
          var px = rr * Math.cos(v);
          var py = (rr * Math.sin(v) * ct + z * st) * 0.965;
          pts.push(px * cr - py * sr, px * sr + py * cr);
        }
        list.push({ pts: pts, silver: (i % 5 === 4), a: alpha * (0.70 + rnd() * 0.58) * (i === 0 ? 2.1 : 1), drawn: 0 });
      }
    }

    fam(2, 20, 0.230, 0.690, 0.300, 0.44, 0.12 + spec.rot, 1.00);
    fam(3, 13, 0.160, 0.725, 0.260, 0.54, 0.52 + spec.rot, 0.80);
    fam(5, 9, 0.115, 0.815, 0.170, 0.30, 1.05 + spec.rot, 0.60);
    fam(4, 7, 0.105, 0.600, 0.360, 0.58, 0.78 + spec.rot, 0.70);

    /* 그리는 순서: 결정론적 셔플 → 손으로 엮는 듯이 */
    var order = list.map(function (s, i) { return i; });
    var r2 = mulberry((spec.seed ^ 0x9e3779b9) >>> 0);
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(r2() * (i + 1));
      var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    order.forEach(function (idx, k) {
      var s0 = k / list.length * 0.68;
      list[idx].s0 = s0;
      list[idx].s1 = Math.min(1, s0 + 0.32);
    });
    return list;
  }

  function strokeRange(c, s, from, to, scale, ox, oy, aMul) {
    var pts = s.pts, col = s.silver ? SILV : GOLD;
    var i0 = Math.max(0, from - 1);
    var x0 = ox + pts[i0 * 2] * scale, y0 = oy + pts[i0 * 2 + 1] * scale;

    c.beginPath();
    c.moveTo(x0, y0);
    for (var i = from; i < to; i++) c.lineTo(ox + pts[i * 2] * scale, oy + pts[i * 2 + 1] * scale);

    var a = s.a * (aMul == null ? 1 : aMul);
    var unit = scale / 160;
    c.globalAlpha = 1;
    c.strokeStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (a * 0.26).toFixed(3) + ')';
    c.lineWidth = Math.max(1.1, 1.9 * unit);
    c.stroke();
    c.strokeStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + a.toFixed(3) + ')';
    c.lineWidth = Math.max(0.65, 0.95 * unit);
    c.stroke();
  }

  function resetPaint() {
    if (!wctx) return;
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.clearRect(0, 0, web.width, web.height);
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var i = 0; i < state.strands.length; i++) state.strands[i].drawn = 0;
    state.pProgress = 0;
    if (dctx) { dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.clearRect(0, 0, disp.width, disp.height); }
  }

  function paintTo(progress) {
    if (!wctx || !state.strands.length) return false;
    var changed = false;
    for (var i = 0; i < state.strands.length; i++) {
      var s = state.strands[i];
      var span = (s.s1 - s.s0) || 1;
      var tt = clamp((progress - s.s0) / span, 0, 1);
      var n = s.pts.length / 2;
      var target = Math.min(n, Math.floor(tt * (n - 1)) + 1);
      if (target <= s.drawn) continue;
      strokeRange(wctx, s, s.drawn, target, R, cx, cy, 1);
      s.drawn = target;
      changed = true;
    }
    if (changed) recompose();
    state.pProgress = progress;
    return changed;
  }

  function maskGradient(c, rad) {
    var g = c.createRadialGradient(0, 0, 0, 0, 0, rad);
    g.addColorStop(0.00, 'rgba(0,0,0,0)');
    g.addColorStop(0.30, 'rgba(0,0,0,0)');
    g.addColorStop(0.46, 'rgba(0,0,0,1)');
    g.addColorStop(0.94, 'rgba(0,0,0,1)');
    g.addColorStop(1.00, 'rgba(0,0,0,0.30)');
    return g;
  }

  function buildMask() {
    if (!mctx) return;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, mask.width, mask.height);
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mctx.translate(cx, cy);
    mctx.fillStyle = maskGradient(mctx, R * 1.12);
    mctx.fillRect(-cx, -cy, cssW, cssH);
  }

  function recompose() {
    if (!dctx || !web) return;
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.clearRect(0, 0, disp.width, disp.height);
    dctx.globalCompositeOperation = 'source-over';
    dctx.drawImage(web, 0, 0);
    dctx.globalCompositeOperation = 'destination-in';
    dctx.drawImage(mask, 0, 0);
    dctx.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------- the scene */
  function drawStars(now) {
    var tsec = now / 1000;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = 0.30 + 0.50 * (0.5 + 0.5 * Math.sin(tsec * s.s + s.p));
      var a = tw * (s.sp ? 0.60 : 0.36);
      ctx.fillStyle = 'rgba(214,228,255,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill();
      if (s.sp && tw > 0.70) {
        var r2 = 4 + s.r * 2.2;
        ctx.strokeStyle = 'rgba(226,238,255,' + (a * 0.30).toFixed(3) + ')';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(s.x - r2, s.y); ctx.lineTo(s.x + r2, s.y);
        ctx.moveTo(s.x, s.y - r2); ctx.lineTo(s.x, s.y + r2);
        ctx.stroke();
      }
    }
  }

  function drawRings() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(243,203,138,0.15)';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.stroke();

    ctx.strokeStyle = 'rgba(243,203,138,0.075)';
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.064, 0, 6.2832); ctx.stroke();

    ctx.strokeStyle = 'rgba(243,203,138,0.13)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([1.4, R * 0.052]);
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.033, 0, 6.2832); ctx.stroke();
    ctx.setLineDash([]);

    /* 작은 금빛 점들 — 궤도 위의 다른 별 */
    var rnd = mulberry(hash32('beads' + (state.spec ? state.spec.seed : 7)));
    for (var i = 0; i < 6; i++) {
      var ang = (i / 6) * Math.PI * 2 + (rnd() - 0.5) * 0.7, rr = R * (1.055 + rnd() * 0.075);
      var p = pt(rr, ang);
      var g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 3.6);
      g.addColorStop(0, 'rgba(255,240,196,0.95)');
      g.addColorStop(0.4, 'rgba(248,214,150,0.55)');
      g.addColorStop(1, 'rgba(243,203,138,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p[0], p[1], 3.6, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,214,0.9)';
      ctx.beginPath(); ctx.arc(p[0], p[1], 0.95, 0, 6.2832); ctx.fill();
    }

    /* 중심 십자 실 */
    ctx.strokeStyle = 'rgba(200,215,245,0.055)';
    ctx.lineWidth = 0.6;
    var e = R * 1.02;
    ctx.beginPath();
    ctx.moveTo(cx - e, cy); ctx.lineTo(cx + e, cy);
    ctx.moveTo(cx, cy - e); ctx.lineTo(cx, cy + e);
    ctx.stroke();
    ctx.restore();
  }

  /* 두 점의 각도 */
  function angleOf(kind, t) {
    var s = state.spec;
    return kind === 'b'
      ? s.endA + Math.PI + Math.PI * 2 * s.rho * (t - s.laps)
      : s.endA + Math.PI * 2 * (t - s.laps);
  }

  /* 빠른 이동은 길게 번지고 흐리게, 느린 도착은 또렷하게 */
  function speedToStyle(w) {           // w: rad/s (절대값)
    var k = clamp((w - 2.2) / 26, 0, 1);
    return { blur: k, alpha: 1 - 0.55 * k, tail: 0.30 + 1.9 * k, scale: 1 - 0.22 * k };
  }

  function drawComet(ang, dirSign, style, rgb, core, rr) {
    var N = 9;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < N; i++) {
      var k0 = i / N, k1 = (i + 1) / N;
      var a0 = ang - dirSign * style.tail * k0;
      var a1 = ang - dirSign * style.tail * k1;
      var al = style.alpha * Math.pow(1 - k0, 2.1) * 0.55;
      ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + al.toFixed(3) + ')';
      ctx.lineWidth = (1.2 + 2.6 * (1 - k0)) * style.scale;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, -a0, -a1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDot(p, rgb, core, rad, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad * 7.5);
    g.addColorStop(0, 'rgba(' + core[0] + ',' + core[1] + ',' + core[2] + ',' + (0.95 * alpha) + ')');
    g.addColorStop(0.16, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (0.55 * alpha) + ')');
    g.addColorStop(0.5, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (0.14 * alpha) + ')');
    g.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p[0], p[1], rad * 7.5, 0, 6.2832); ctx.fill();

    ctx.fillStyle = 'rgba(' + core[0] + ',' + core[1] + ',' + core[2] + ',' + (0.98 * alpha) + ')';
    ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  /* 두 점에서 중심으로 뻗는 빛줄기 (점대칭 → 중심에서 매끄럽게 이어진다) */
  var STRAND_N = 96;
  function strandPts(ang0, sweep) {
    var out = [];
    for (var i = 0; i <= STRAND_N; i++) {
      var u = i / STRAND_N;
      var r = R * (1 - Math.pow(u, 1.32));
      var a = ang0 - sweep * u;
      out.push(cx + r * Math.cos(a), cy - r * Math.sin(a));
    }
    return out;
  }

  function drawStrand(pts, grow, rgb, core, glowA) {
    var n = Math.floor(grow * STRAND_N);
    if (n < 1) return;
    var head = [pts[n * 2], pts[n * 2 + 1]];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    function path() {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (var i = 1; i <= n; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
    }

    path(); ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (0.055 * glowA).toFixed(3) + ')';
    ctx.lineWidth = 15; ctx.stroke();
    path(); ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (0.10 * glowA).toFixed(3) + ')';
    ctx.lineWidth = 7.5; ctx.stroke();
    path(); ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (0.34 * glowA).toFixed(3) + ')';
    ctx.lineWidth = 3.4; ctx.stroke();
    path(); ctx.strokeStyle = 'rgba(' + core[0] + ',' + core[1] + ',' + core[2] + ',' + (0.95 * glowA).toFixed(3) + ')';
    ctx.lineWidth = 1.35; ctx.stroke();

    /* 진행하는 끝의 빛 */
    if (grow < 0.995) {
      var g2 = ctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], 13);
      g2.addColorStop(0, 'rgba(' + core[0] + ',' + core[1] + ',' + core[2] + ',0.9)');
      g2.addColorStop(0.35, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.45)');
      g2.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(head[0], head[1], 13, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  function drawCenterGlow(k) {
    if (k <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var rr = R * (0.10 + 0.16 * k);
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
    g.addColorStop(0, 'rgba(255,246,220,' + (0.30 * k).toFixed(3) + ')');
    g.addColorStop(0.45, 'rgba(243,203,138,' + (0.14 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(243,203,138,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  /* 중심의 별 — 만남의 순간에 터진다 */
  function drawStar(k, tw) {
    if (k <= 0) return;
    var burst = 0.55 + 0.45 * k;
    var coreR = R * 0.032 * (0.55 + burst);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.30 * burst);
    g.addColorStop(0, 'rgba(255,252,240,' + (0.95 * k).toFixed(3) + ')');
    g.addColorStop(0.12, 'rgba(255,244,214,' + (0.55 * k).toFixed(3) + ')');
    g.addColorStop(0.38, 'rgba(255,230,180,' + (0.18 * k).toFixed(3) + ')');
    g.addColorStop(0.70, 'rgba(243,203,138,' + (0.07 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(243,203,138,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.30 * burst, 0, 6.2832); ctx.fill();

    ctx.fillStyle = 'rgba(255,254,250,' + (0.98 * k).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, 6.2832); ctx.fill();

    /* 네 갈래 긴 빛살 + 짧은 대각선 */
    function ray(ang, len, wid, a) {
      var p0 = [cx + Math.cos(ang) * coreR * 0.5, cy - Math.sin(ang) * coreR * 0.5];
      var p1 = [cx + Math.cos(ang) * len, cy - Math.sin(ang) * len];
      var g2 = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
      g2.addColorStop(0, 'rgba(255,253,244,' + (a * k).toFixed(3) + ')');
      g2.addColorStop(0.30, 'rgba(255,240,206,' + (a * 0.55 * k).toFixed(3) + ')');
      g2.addColorStop(1, 'rgba(243,203,138,0)');
      ctx.strokeStyle = g2;
      ctx.lineWidth = wid;
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }
    var flick = 0.86 + 0.14 * Math.sin(tw * 2.4);
    ray(0, R * 0.34 * burst * flick, 7, 0.13);
    ray(Math.PI, R * 0.34 * burst * flick, 7, 0.13);
    ray(Math.PI / 2, R * 0.36 * burst * flick, 7, 0.13);
    ray(-Math.PI / 2, R * 0.36 * burst * flick, 7, 0.13);
    ray(0, R * 0.34 * burst * flick, 1.9, 1.0);
    ray(Math.PI, R * 0.34 * burst * flick, 1.9, 1.0);
    ray(Math.PI / 2, R * 0.36 * burst * flick, 2.0, 1.0);
    ray(-Math.PI / 2, R * 0.36 * burst * flick, 2.0, 1.0);
    for (var i = 0; i < 4; i++) {
      ray(Math.PI / 4 + i * Math.PI / 2, R * 0.085 * burst, 1.5, 0.6);
    }
    ctx.restore();
  }

  function drawFlash(e) {           // e: 만난 뒤 흐른 초
    if (e < 0 || e > 2.4) return;
    var k = e / 2.4;
    var a = Math.pow(1 - k, 2.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 2; i++) {
      var kk = clamp(k * 1.1 - i * 0.20, 0, 1);
      var r2 = R * (0.06 + 1.45 * Math.pow(kk, 0.62));
      ctx.strokeStyle = 'rgba(255,240,206,' + (0.30 * Math.pow(1 - kk, 2.4)).toFixed(3) + ')';
      ctx.lineWidth = 1.5 * (1 - kk) + 0.4;
      ctx.beginPath(); ctx.arc(cx, cy, r2, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
  }

  /* --------------------------------------------------------------- frame */
  function drawScene(now) {
    ctx.clearRect(0, 0, cssW, cssH);
    drawStars(now);
    drawRings();

    if (disp && state.painted) ctx.drawImage(disp, 0, 0, cssW, cssH);

    var s = state.spec;
    if (!s) return;

    var clock = state.clock;
    var t = clock < T_BUILD ? s.laps * weaveP(clock / T_BUILD) : s.laps;
    var joinU = clock <= T_BUILD + T_BEAT ? 0 : clamp((clock - T_BUILD - T_BEAT) / T_JOIN, 0, 1);

    /* 중심이 서서히 밝아진다 (만남이 다가온다) */
    drawCenterGlow(clamp(t / s.laps, 0, 1) * 0.55);

    /* 두 점 */
    var angA = angleOf('a', t), angB = angleOf('b', t);
    var dt = 1 / 60;
    var spA = Math.abs(angleOf('a', t + dt) - angA) / dt;
    var spB = Math.abs(angleOf('b', t + dt) - angB) / dt;
    var stA = speedToStyle(clock < T_BUILD ? spA : 0);
    var stB = speedToStyle(clock < T_BUILD ? spB : 0);

    var pa = pt(R, angA), pb = pt(R, angB);

    if (joinU > 0) {
      var gp = joinP(joinU);
      var sA = strandPts(s.endA, s.sweep);
      var sB = strandPts(s.endA + Math.PI, s.sweep);
      drawStrand(sA, gp, SILV, SILV_CORE, 1);
      drawStrand(sB, gp, GOLD, GOLD_CORE, 1);
    } else {
      drawComet(angA, 1, stA, SILV, SILV_CORE, R);
      drawComet(angB, 1, stB, GOLD, GOLD_CORE, R);
    }

    drawDot(pb, GOLD, GOLD_CORE, 4.4 * (0.9 + 0.1 * s.rho), stB.alpha);
    drawDot(pa, SILV, SILV_CORE, 3.8, stA.alpha);

    /* 만남의 별 */
    var e = state.metAt >= 0 ? (clock - state.metAt) : -1;
    var starK = e < 0 ? 0 : clamp(e / 0.45, 0, 1) * (0.75 + 0.25 * Math.sin(now / 620));
    drawStar(starK, now / 1000);
    drawFlash(e);
  }

  /* --------------------------------------------------------------- state */
  function applyClock() {
    var s = state.spec;
    if (!s) return;
    var clock = state.clock;
    if (clock < T_BUILD) {
      var p = weaveP(clock / T_BUILD);
      paintTo(p);
    } else if (state.pProgress < 1) {
      paintTo(1);
    }
    /* 만남 시점 기록 */
    if (clock >= MEET_AT && state.metAt < 0) {
      state.metAt = MEET_AT;
      Sound.meet();
    }
    if (clock < MEET_AT) state.metAt = -1;
  }

  function loop(now) {
    if (!state.running) return;
    var dt = state.last ? Math.min(0.05, (now - state.last) / 1000) : 0.016;
    state.last = now;

    if (state.spec) {
      if (!state.frozen && state.clock < TOTAL + 0.001) {
        state.clock = Math.min(TOTAL, state.clock + dt);
        applyClock();
      } else if (state.metAt < 0 && state.clock >= MEET_AT) {
        state.metAt = MEET_AT;
      }
      updateCaption();
    }

    drawScene(now);
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------- caption */
  function updateCaption() {
    var s = state.spec;
    if (!s) return;
    var pair = document.getElementById('captionPair');
    var tail = document.getElementById('captionTail');
    if (!pair || !tail) return;

    var pairText = s.aLabel + ' × ' + s.bLabel;
    if (pair.textContent !== pairText) pair.textContent = pairText;

    var head, phaseKey;
    if (state.clock < MEET_AT) {
      var lap = Math.min(s.laps, Math.floor(s.laps * weaveP(Math.min(1, state.clock / T_BUILD))) + 1);
      phaseKey = 'w';
      if (s.same) head = '— 같은 궤적을 함께 도는 중';
      else head = '— <b>' + lap + '</b> / ' + s.laps + '번째 바퀴' + (lap < s.laps ? '…' : '');
    } else {
      phaseKey = 'm';
      if (s.same) head = '— 같은 자리에서 하나가 된 궤적';
      else head = '— ' + s.laps + '번째 바퀴에서 만남';
    }
    if (state.headline !== head) {
      state.headline = head;
      tail.innerHTML = head;
      /* 숫자가 오르는 동안에는 다시 페이드되지 않고, 단계가 바뀔 때만 한 번 */
      if (state.capPhase !== phaseKey) {
        state.capPhase = phaseKey;
        var cap = document.getElementById('caption');
        cap.classList.remove('flash-in');
        void cap.offsetWidth;
        cap.classList.add('flash-in');
      }
    }
  }

  /* ---------------------------------------------------------------- build */
  function start(spec, autoplay) {
    state.spec = spec;
    state.strands = buildStrands(spec);
    state.clock = 0;
    state.metAt = -1;
    state.headline = '';
    state.capPhase = '';
    state.painted = false;
    resetPaint();
    if (!autoplay) {
      state.clock = TOTAL;
      state.metAt = T_BUILD + T_BEAT;
      paintTo(1);
    }
    state.painted = true;
    updateCaption();
    applyClock();
  }

  /* ------------------------------------------------------------- card PNG */

  function fitText(c, text, maxW, startPx, weight, fam) {
    var px = startPx;
    for (var i = 0; i < 40; i++) {
      c.font = weight + ' ' + px + 'px ' + fam;
      if (c.measureText(text).width <= maxW || px <= 20) break;
      px -= 2;
    }
    return px;
  }

  function buildCard(spec) {
    var W = 1080, H = 1920;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    var fam = '"Noto Serif KR","AppleMyungjo","Nanum Myeongjo","Noto Serif CJK KR",serif';
    var sans = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1226');
    bg.addColorStop(0.42, '#070d1f');
    bg.addColorStop(1, '#04081a');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    var halo = g.createRadialGradient(W / 2, 980, 40, W / 2, 980, 720);
    halo.addColorStop(0, 'rgba(58,94,168,0.28)');
    halo.addColorStop(0.55, 'rgba(30,48,96,0.12)');
    halo.addColorStop(1, 'rgba(10,18,38,0)');
    g.fillStyle = halo; g.fillRect(0, 0, W, H);

    var top = g.createRadialGradient(W / 2, -160, 20, W / 2, -160, 900);
    top.addColorStop(0, 'rgba(44,70,132,0.40)');
    top.addColorStop(1, 'rgba(10,18,38,0)');
    g.fillStyle = top; g.fillRect(0, 0, W, H);

    /* 별 */
    var rnd = mulberry(hash32(spec.aLabel + '#' + spec.bLabel + '#card'));
    g.save();
    for (var i = 0; i < 110; i++) {
      var x = rnd() * W, y = rnd() * H, r = 0.7 + rnd() * 1.8;
      var al = 0.14 + rnd() * 0.55;
      g.fillStyle = 'rgba(216,230,255,' + al.toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
      if (rnd() < 0.08) {
        g.strokeStyle = 'rgba(226,238,255,' + (al * 0.38).toFixed(3) + ')';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x - 9, y); g.lineTo(x + 9, y);
        g.moveTo(x, y - 9); g.lineTo(x, y + 9);
        g.stroke();
      }
    }
    g.restore();

    /* 제목 */
    var grad = g.createLinearGradient(0, 170, 0, 300);
    grad.addColorStop(0, '#fff8e6');
    grad.addColorStop(0.4, '#f7ddaa');
    grad.addColorStop(0.72, '#e3b970');
    grad.addColorStop(1, '#c08e3f');
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    var titlePx = fitText(g, '우리의 인연 궤적', W - 180, 112, '600', fam);
    g.font = '600 ' + titlePx + 'px ' + fam;
    g.fillStyle = grad;
    g.fillText('우리의 인연 궤적', W / 2, 262);

    g.save();
    g.strokeStyle = 'rgba(243,203,138,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(W / 2, 296, 410, 19, 0, 0.06 * Math.PI, 0.94 * Math.PI, true);
    g.stroke();
    g.restore();

    /* 서브타이틀 */
    var sub = spec.aLabel + ' × ' + spec.bLabel;
    var subPx = fitText(g, sub, W - 260, 40, '400', fam);
    g.font = '400 ' + subPx + 'px ' + fam;
    g.fillStyle = 'rgba(240,246,255,0.94)';
    g.fillText(sub, W / 2, 372);

    var mid = spec.same ? '같은 자리에서 하나가 된 궤적' : spec.laps + '번째 바퀴에서 만남';
    var midPx = fitText(g, '— ' + mid, W - 200, 38, '400', fam);
    g.font = '400 ' + midPx + 'px ' + fam;
    g.fillStyle = 'rgba(243,216,168,0.95)';
    g.fillText('— ' + mid, W / 2, 432);

    /* 궤적 */
    var mR = 396, mCx = W / 2, mCy = 996;

    g.save();
    g.strokeStyle = 'rgba(243,203,138,0.16)';
    g.lineWidth = 1.4;
    g.beginPath(); g.arc(mCx, mCy, mR, 0, 6.2832); g.stroke();
    g.strokeStyle = 'rgba(243,203,138,0.075)';
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(mCx, mCy, mR * 1.064, 0, 6.2832); g.stroke();
    g.setLineDash([3, mR * 0.052]);
    g.strokeStyle = 'rgba(243,203,138,0.13)';
    g.beginPath(); g.arc(mCx, mCy, mR * 1.033, 0, 6.2832); g.stroke();
    g.setLineDash([]);
    g.restore();

    /* 망 */
    var artSize = Math.ceil(mR * 2.32);
    var art = document.createElement('canvas');
    art.width = artSize; art.height = artSize;
    var ac = art.getContext('2d');
    ac.globalCompositeOperation = 'lighter';
    var strands = buildStrands(spec);
    for (var si = 0; si < strands.length; si++) {
      strokeRange(ac, strands[si], 1, strands[si].pts.length / 2, mR, artSize / 2, artSize / 2, 1);
    }
    ac.globalCompositeOperation = 'destination-in';
    ac.save();
    ac.translate(artSize / 2, artSize / 2);
    ac.fillStyle = maskGradient(ac, mR * 1.12);
    ac.fillRect(-artSize / 2, -artSize / 2, artSize, artSize);
    ac.restore();
    ac.globalCompositeOperation = 'source-over';
    g.drawImage(art, mCx - artSize / 2, mCy - artSize / 2);

    /* 빛줄기 + 두 점 + 별 */
    function mPt(r, ang) { return [mCx + r * Math.cos(ang), mCy - r * Math.sin(ang)]; }

    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    [['a', SILV, SILV_CORE], ['b', GOLD, GOLD_CORE]].forEach(function (row) {
      var a0 = row[0] === 'b' ? spec.endA + Math.PI : spec.endA;
      var rgb = row[1], core = row[2];
      var p = [];
      for (var i = 0; i <= 120; i++) {
        var u = i / 120;
        var rr = mR * (1 - Math.pow(u, 1.32));
        var ang = a0 - spec.sweep * u;
        p.push(mPt(rr, ang));
      }
      function path() { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); }
      path(); g.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.055)'; g.lineWidth = 30; g.stroke();
      path(); g.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.10)'; g.lineWidth = 15; g.stroke();
      path(); g.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.34)'; g.lineWidth = 7; g.stroke();
      path(); g.strokeStyle = 'rgba(' + core[0] + ',' + core[1] + ',' + core[2] + ',0.96)'; g.lineWidth = 2.8; g.stroke();
    });

    /* 별 */
    var gs = g.createRadialGradient(mCx, mCy, 0, mCx, mCy, mR * 0.28);
    gs.addColorStop(0, 'rgba(255,252,240,0.96)');
    gs.addColorStop(0.13, 'rgba(255,244,214,0.52)');
    gs.addColorStop(0.40, 'rgba(255,230,180,0.16)');
    gs.addColorStop(0.72, 'rgba(243,203,138,0.06)');
    gs.addColorStop(1, 'rgba(243,203,138,0)');
    g.fillStyle = gs;
    g.beginPath(); g.arc(mCx, mCy, mR * 0.28, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(255,254,250,0.99)';
    g.beginPath(); g.arc(mCx, mCy, mR * 0.024, 0, 6.2832); g.fill();
    [[0, 0.34, 16, 0.12], [Math.PI, 0.34, 16, 0.12], [Math.PI / 2, 0.36, 16, 0.12], [-Math.PI / 2, 0.36, 16, 0.12],
     [0, 0.34, 4.2, 0.95], [Math.PI, 0.34, 4.2, 0.95], [Math.PI / 2, 0.36, 4.4, 0.95], [-Math.PI / 2, 0.36, 4.4, 0.95]
    ].forEach(function (r) {
      var ang = r[0], len = mR * r[1], wid = r[2], al = r[3];
      var p0 = mPt(mR * 0.006, ang), p1 = mPt(len, ang);
      var lg = g.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
      lg.addColorStop(0, 'rgba(255,253,244,' + al + ')');
      lg.addColorStop(0.32, 'rgba(255,240,206,' + (al * 0.5) + ')');
      lg.addColorStop(1, 'rgba(243,203,138,0)');
      g.strokeStyle = lg; g.lineWidth = wid;
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
    });
    for (var q = 0; q < 4; q++) {
      var ang2 = Math.PI / 4 + q * Math.PI / 2;
      var q0 = mPt(mR * 0.005, ang2), q1 = mPt(mR * 0.085, ang2);
      var lg2 = g.createLinearGradient(q0[0], q0[1], q1[0], q1[1]);
      lg2.addColorStop(0, 'rgba(255,250,232,0.68)');
      lg2.addColorStop(1, 'rgba(243,203,138,0)');
      g.strokeStyle = lg2; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(q0[0], q0[1]); g.lineTo(q1[0], q1[1]); g.stroke();
    }

    /* 두 점 */
    var endPa = mPt(mR, spec.endA), endPb = mPt(mR, spec.endA + Math.PI);
    function cardDot(p, rgb, core, rad) {
      var dg = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad * 6.5);
      dg.addColorStop(0, 'rgba(' + core[0] + ',' + core[1] + ',' + core[2] + ',0.95)');
      dg.addColorStop(0.18, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.55)');
      dg.addColorStop(0.5, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.13)');
      dg.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
      g.fillStyle = dg;
      g.beginPath(); g.arc(p[0], p[1], rad * 6.5, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(' + core[0] + ',' + core[1] + ',' + core[2] + ',0.98)';
      g.beginPath(); g.arc(p[0], p[1], rad, 0, 6.2832); g.fill();
    }
    cardDot(endPb, GOLD, GOLD_CORE, 10);
    cardDot(endPa, SILV, SILV_CORE, 8.6);
    g.restore();

    /* 하단 문구 */
    g.textAlign = 'center';
    g.font = '400 34px ' + fam;
    g.fillStyle = 'rgba(214,226,246,0.70)';
    g.fillText('두 사람의 숫자가 그려낸, 만나는 궤적', W / 2, 1618);

    g.font = '500 26px ' + sans;
    g.fillStyle = 'rgba(243,203,138,0.48)';
    g.fillText('banban.co.kr/apps/orbit-story', W / 2, 1836);

    return c;
  }

  function cardFileName(spec) {
    var clean = function (s) { return s.replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 24); };
    return '우리의-인연-궤적-' + clean(spec.aLabel) + '-' + clean(spec.bLabel) + '.png';
  }

  function isIOS() {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  }

  function saveCard() {
    try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('share'); } catch (e) { }
    if (!state.spec) return;
    var previewWin = null;
    if (isIOS()) {
      try { previewWin = window.open('', '_blank'); } catch (e) { previewWin = null; }
    }
    var btn = document.getElementById('saveBtn');
    btn.disabled = true;
    var prev = btn.textContent;
    btn.textContent = '카드를 만드는 중…';

    var run = function () {
      try {
        var c = buildCard(state.spec);
        c.toBlob(function (blob) {
          btn.disabled = false;
          btn.textContent = prev;
          if (!blob) { toast('카드를 만들지 못했어요'); return; }
          var url = URL.createObjectURL(blob);
          if (previewWin) {
            try {
              previewWin.location.href = url;
              toast('그림을 길게 눌러 사진에 저장하세요');
            } catch (e2) { previewWin = null; }
          }
          if (!previewWin) {
            var a = document.createElement('a');
            a.href = url;
            a.download = cardFileName(state.spec);
            document.body.appendChild(a);
            a.click();
            setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
            toast('궤적 카드를 저장했어요');
          }
          Sound.chime();
        }, 'image/png');
      } catch (err) {
        btn.disabled = false;
        btn.textContent = prev;
        if (previewWin) { try { previewWin.close(); } catch (e3) { } }
        toast('카드를 만들지 못했어요');
      }
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { setTimeout(run, 30); });
    } else {
      setTimeout(run, 30);
    }
  }

  /* ------------------------------------------------------------------ UI */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2300);
  }

  function fieldOf(input) { return input.closest('.field'); }

  function syncField(input) {
    var f = fieldOf(input);
    if (!f) return;
    f.classList.toggle('filled', input.value.length > 0);
  }

  function draw() {
    var a = (document.getElementById('inA').value || '').trim().replace(/\s+/g, ' ');
    var b = (document.getElementById('inB').value || '').trim().replace(/\s+/g, ' ');
    if (!a || !b) {
      var target = !a ? document.getElementById('inA') : document.getElementById('inB');
      var f = fieldOf(target);
      f.classList.remove('shake');
      void f.offsetWidth;
      f.classList.add('shake');
      target.focus();
      toast('두 칸을 모두 채워 주세요');
      return;
    }
    if (a.length > 16) a = a.slice(0, 16);
    if (b.length > 16) b = b.slice(0, 16);

    Sound.boot();
    start(analyze(a, b), true);
    try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('done'); } catch (e) { }

    var qs = '?a=' + encodeURIComponent(a) + '&b=' + encodeURIComponent(b);
    try { history.replaceState(null, '', location.pathname + qs); } catch (e) { /* noop */ }
  }

  function copyLink() {
    try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('share'); } catch (e) { }
    var a = (document.getElementById('inA').value || '').trim();
    var b = (document.getElementById('inB').value || '').trim();
    if (!a || !b) { toast('먼저 두 칸을 채워 주세요'); return; }
    var url = location.origin + location.pathname + '?a=' + encodeURIComponent(a) + '&b=' + encodeURIComponent(b);
    var done = function () { toast('이 궤적 링크를 복사했어요'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { legacyCopy(url, done); });
    } else {
      legacyCopy(url, done);
    }
  }

  function legacyCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast(text); }
    ta.remove();
  }

  /* --------------------------------------------------------------- start */
  function init() {
    cv = document.getElementById('sky');
    sizeCanvas();
    state.running = true;
    requestAnimationFrame(loop);

    var inA = document.getElementById('inA');
    var inB = document.getElementById('inB');

    Array.prototype.forEach.call(document.querySelectorAll('.clear'), function (btn) {
      btn.addEventListener('click', function () {
        var input = document.getElementById(btn.getAttribute('data-clear'));
        input.value = '';
        syncField(input);
        input.focus();
      });
    });

    [inA, inB].forEach(function (input) {
      input.addEventListener('input', function () { syncField(input); });
      input.addEventListener('focus', function () { syncField(input); });
    });

    document.getElementById('form').addEventListener('submit', function (e) {
      e.preventDefault();
      draw();
      inA.blur(); inB.blur();
    });

    document.getElementById('saveBtn').addEventListener('click', saveCard);
    document.getElementById('copyBtn').addEventListener('click', copyLink);

    var soundBtn = document.getElementById('soundBtn');
    var muted = false;
    try { muted = localStorage.getItem('orbit-muted') === '1'; } catch (e) { }
    Sound.setMuted(muted);
    soundBtn.classList.toggle('off', muted);
    soundBtn.classList.toggle('on', !muted);
    soundBtn.setAttribute('aria-pressed', String(!muted));
    soundBtn.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
    soundBtn.addEventListener('click', function () {
      muted = !muted;
      Sound.setMuted(muted);
      soundBtn.classList.toggle('off', muted);
      soundBtn.classList.toggle('on', !muted);
      soundBtn.setAttribute('aria-pressed', String(!muted));
      soundBtn.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
      try { localStorage.setItem('orbit-muted', muted ? '1' : '0'); } catch (e) { }
      if (!muted) { Sound.boot(); Sound.chime(); }
    });

    var unlock = function () {
      Sound.boot();
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock);

    var rt = null;
    function onResize() {
      clearTimeout(rt);
      rt = setTimeout(function () {
        var changed = sizeCanvas();
        if (changed && state.spec) {
          state.strands = buildStrands(state.spec);
          var clock = state.clock;
          resetPaint();
          applyClock();
          if (clock >= TOTAL) paintTo(1);
        }
      }, 160);
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    var params = new URLSearchParams(location.search);
    var pa = (params.get('a') || '').trim().slice(0, 16);
    var pb = (params.get('b') || '').trim().slice(0, 16);
    if (!pa || !pb) { pa = '05.21'; pb = '08.17'; }

    inA.value = pa; inB.value = pb;
    syncField(inA); syncField(inB);

    start(analyze(pa, pb), true);   /* 첫 화면도 연출을 처음부터 보여준다 */
  }

  /* 디버그·검증용 공개 훅 */
  window.OrbitCard = {
    analyze: analyze,
    state: state,
    meta: function () {
      return {
        clock: state.clock,
        laps: state.spec && state.spec.laps,
        rho: state.spec && state.spec.rho,
        gapDeg: state.spec && state.spec.meetGap,
        strands: state.strands.length,
        painted: state.pProgress,
        dur: TOTAL,
        R: R, cssW: cssW, cssH: cssH, dpr: dpr,
        headline: state.headline
      };
    },
    seek: function (sec) {
      state.frozen = true;
      state.clock = clamp(sec, 0, TOTAL);
      state.strands = buildStrands(state.spec);
      resetPaint();
      state.metAt = -1;
      state.headline = '';
      state.capPhase = '';
      paintTo(sec < T_BUILD ? weaveP(sec / T_BUILD) : 1);
      if (state.clock >= MEET_AT) state.metAt = MEET_AT;
      updateCaption();
      drawScene(performance.now());
      return this.meta();
    },
    pause: function (v) { state.frozen = v === undefined ? true : !!v; return this.meta(); },
    render: function (a, b) {
      start(analyze(a, b), false);
      drawScene(performance.now());
      return this.meta();
    },
    card: function () { return buildCard(state.spec); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
