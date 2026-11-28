/* 우리의 인연 궤적 — 두 이름/숫자가 만드는 결정론적 궤적 아트
   - 입력 2개 → 각각 속도(유리수)로 변환 → 원 위 두 점의 현(chord) 궤적
   - 50바퀴 안에서 두 점이 같은 자리로 돌아오는(만나는) 바퀴를 계산
   - 화면 60fps Canvas / 9:16 고해상도 카드 PNG 저장 / ?a=&b= 링크 공유
   - 외부 라이브러리 없음 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- const */
  var LAPS_MAX = 50;          // 만남을 찾는 최대 바퀴 수
  var MEET_TOL = 0.008;       // 근접 만남 허용 오차(바퀴 비율, 약 2.9°)
  var CHORD_TOTAL = 1150;     // 궤적 전체를 이루는 현의 기본 개수
  var ENDLESS_LAPS = 40;      // 끝없이 맴도는 조합에서 그리는 바퀴 수
  var GOLD = [243, 208, 138];
  var GOLD_HI = [255, 236, 190];
  var SILVER = [226, 236, 252];

  /* ---------------------------------------------------------------- utils */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }

  function hash32(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 13;
    return h >>> 0;
  }

  var NUM_RE = /^\d{1,9}(?:[.,]\d{1,9})?$/;

  function parseFraction(raw) {
    if (!NUM_RE.test(raw)) return null;
    var s = raw.replace(',', '.');
    var parts = s.split('.');
    var frac = parts[1] || '';
    var num = parseInt(parts[0] + frac, 10);
    var den = Math.pow(10, frac.length);
    if (!isFinite(num) || !isFinite(den) || num <= 0) return null;
    return { num: num, den: den };
  }

  /* 입력 한 칸 → {num, den} 유리수 (숫자면 수치, 이름이면 결정론적 해시) */
  function speedOf(raw) {
    var f = parseFraction(raw);
    if (f) return f;
    var h = hash32(raw.toLowerCase());
    var v = 1200 + (h % 7601);          // 1.200 ~ 8.800
    return { num: v, den: 1000 };
  }

  /* 두 값의 비율을 가장 잘 닫아주는 단순 분수 p/q (q <= LAPS_MAX)
     q바퀴째에 두 점의 위상차가 가장 작아지는 q를 고른다 (위상 오차 기준) */
  function bestHarmony(pn, pd, maxQ) {
    var r = pn / pd;
    var best = null;
    for (var q = 1; q <= maxQ; q++) {
      var p = Math.round(q * r);
      if (p < 1 || p >= q) continue;
      var drift = Math.abs(q * r - p);
      if (!best || drift < best.drift - 1e-12) best = { p: p, q: q, drift: drift };
    }
    return best || { p: 0, q: 1, drift: 1 };
  }

  /* 두 입력 → 궤적 사양
     - 두 값의 비율을 가장 가까운 단순 분수 p/q로 물려(음정처럼) 궤적을 그린다
     - q바퀴 만에 두 점이 같은 자리로 돌아오면 '만남', 아니면 '끝없이' */
  function analyze(rawA, rawB) {
    var A = speedOf(rawA), B = speedOf(rawB);
    var same = (A.num * B.den === B.num * A.den);

    var aVal = A.num / A.den, bVal = B.num / B.den;
    var slow = aVal <= bVal ? A : B;
    var fast = aVal <= bVal ? B : A;

    var pn = slow.num * fast.den, pd = slow.den * fast.num;
    var g = gcd(pn, pd) || 1;
    pn = Math.round(pn / g); pd = Math.round(pd / g);
    var rho = pn / pd;

    var ap = bestHarmony(pn, pd, LAPS_MAX);
    var drift = ap.drift;

    var meet = null;
    if (!same && ap.q >= 1 && ap.p >= 1 && ap.q <= LAPS_MAX && drift <= MEET_TOL) {
      meet = { n: ap.q, p: ap.p, q: ap.q, gap: drift };
    }

    var laps = meet ? meet.n : ENDLESS_LAPS;

    /* 그리는 비율: 만남이면 정확히 p/q로 물려 그림이 딱 닫히게, 아니면 실제 비율 그대로 */
    var drawRho = same ? 0.876 : (meet ? meet.p / meet.q : rho);
    drawRho = clamp(drawRho, 0.02, 0.9985);

    /* 현의 개수: 닫히는 도형은 q에 비례, 끝없는 궤적은 촘촘한 그물 */
    var chordCount = meet ? clamp(Math.round(meet.q * 85), 320, 1300) : CHORD_TOTAL;
    if (laps > 1) chordCount = pickCoprime(chordCount, laps);

    var rot = (hash32(rawA + '|' + rawB) % 1000) / 1000 * Math.PI * 2;

    return {
      aLabel: rawA, bLabel: rawB,
      same: same, rho: drawRho, mathRho: rho,
      meet: meet, laps: laps, chordCount: chordCount, drift: drift,
      duration: clamp(4.4 + laps * 0.18, 5.2, 10.5),
      rot: rot
    };
  }

  /* 현의 개수를 바퀴 수와 서로소로 맞춰, 한 바퀴에서 같은 각도에만 멈추는 얼룩을 없앤다 */
  function pickCoprime(n, m) {
    n = Math.max(12, Math.round(n));
    var guard = 0;
    while (gcd(n, m) !== 1 && guard < 64) { n -= 1; guard++; }
    return n;
  }

  /* 그려질 현의 총 개수(중복 제거) 미리 계산 */
  function chordStepOf(spec) { return spec.laps / (spec.chordCount || CHORD_TOTAL); }

  /* 궤적의 현 전체를 한 번에 계산 (같은 입력이면 언제나 같은 목록) */
  function buildChordList(spec) {
    var list = [], seen = new Set(), step = chordStepOf(spec);
    for (var t = 0; t <= spec.laps + 1e-9; t += step) {
      var ka = Math.round((((t % 1) + 1) % 1) * BUCKETS) % BUCKETS;
      var kb = Math.round(((((t * spec.rho) % 1) + 1) % 1) * BUCKETS) % BUCKETS;
      var key = ka * BUCKETS + kb;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(ka / BUCKETS, kb / BUCKETS);
    }
    return list;
  }

  var BUCKETS = 3600; // 0.1° 격자로 중복 현 제거

  /* 바탕에 쌓을 현의 진하기: 겹침 횟수를 고려해 전체 밝기가 일정하게 */
  /* 겹침 수는 화면·카드 어디서나 'R 대비 선 굵기'로 같다 (해상도 무관) */
  function webAlphaFor(unique) {
    var overlaps = Math.max(0.8, unique * 2 * 0.95 / (Math.PI * 165));
    var a = 1 - Math.pow(0.32, 1 / overlaps);
    return clamp(a, 0.045, 0.5);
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
      lp.type = 'lowpass'; lp.frequency.value = 5400;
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
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.05);
      return o;
    }

    return {
      unlocked: function () { return ready; },
      boot: boot,
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = m;
        if (master) master.gain.value = m ? 0 : 0.85;
      },
      tick: function (i) {
        var f = SCALE[i % SCALE.length];
        tone(f, 0, 0.55, 0.022, 'sine');
        if (i % 4 === 0) tone(f * 2, 0.004, 0.35, 0.008, 'triangle');
      },
      meet: function () {
        var chord = [523.25, 659.25, 783.99, 1046.50];
        chord.forEach(function (f, i) { tone(f, i * 0.07, 2.9, 0.052, 'sine'); });
        tone(130.81, 0, 3.4, 0.05, 'sine');
        tone(261.63, 0.02, 3.0, 0.026, 'triangle');
      },
      chime: function () {
        tone(783.99, 0, 1.1, 0.03, 'sine');
        tone(1046.50, 0.06, 1.3, 0.024, 'sine');
      }
    };
  })();

  /* ---------------------------------------------------------------- canvas */
  var cv, ctx, web, wctx, disp, dctx, mask, mctx;
  var cssW = 0, cssH = 0, dpr = 1, R = 160, cx = 0, cy = 0;
  var stars = [], starSeed = 0;

  var state = {
    spec: null,
    t: 0,
    acc: 0,
    building: false,
    built: false,
    chords: [],
    painted: 0,
    alpha: 0.05,
    flash: null,
    pulse: null,
    last: 0,
    tickAt: 0,
    running: false
  };

  function anglePoint(turns, px, py, rad) {
    var a = turns * Math.PI * 2 + state.spec.rot;
    return [px + rad * Math.cos(a), py - rad * Math.sin(a)];
  }

  function sizeCanvas() {
    var w = Math.max(200, Math.round(cv.clientWidth));
    var h = Math.max(200, Math.round(cv.clientHeight));
    var d = Math.min(3, window.devicePixelRatio || 1);
    if (w === cssW && h === cssH && d === dpr) return false;
    cssW = w; cssH = h; dpr = d;

    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    ctx = cv.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);

    web = document.createElement('canvas');
    web.width = cv.width; web.height = cv.height;
    wctx = web.getContext('2d');
    wctx.setTransform(d, 0, 0, d, 0, 0);

    disp = document.createElement('canvas');
    disp.width = cv.width; disp.height = cv.height;
    dctx = disp.getContext('2d');

    mask = document.createElement('canvas');
    mask.width = cv.width; mask.height = cv.height;
    mctx = mask.getContext('2d');

    R = Math.min(w, h) * 0.468;
    cx = w / 2; cy = h / 2;

    makeStars();
    buildMask();
    state.painted = 0;
    paintNew(true);
    recompose();
    return true;
  }

  function makeStars() {
    stars = [];
    starSeed = (starSeed || 1) * 1;
    var rnd = mulberry(hash32('stars' + Math.round(cssW) + 'x' + Math.round(cssH)));
    var n = Math.round(cssW * cssH / 5200);
    n = clamp(n, 26, 90);
    for (var i = 0; i < n; i++) {
      stars.push({
        x: rnd() * cssW,
        y: rnd() * cssH,
        r: 0.5 + rnd() * 1.3,
        p: rnd() * Math.PI * 2,
        s: 0.5 + rnd() * 1.4,
        sp: rnd() < 0.16
      });
    }
  }

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---- web layers ---- */
  function chordPath(c, c0, c1, px, py, rad, rot) {
    var a0 = c0 * Math.PI * 2 + rot, a1 = c1 * Math.PI * 2 + rot;
    c.moveTo(px + rad * Math.cos(a0), py - rad * Math.sin(a0));
    c.lineTo(px + rad * Math.cos(a1), py - rad * Math.sin(a1));
  }

  function paintChords(c, chords, from, to, px, py, rad, rot, alpha, scale) {
    if (to <= from) return;
    var CHUNK = 6;                                    // 한 번의 stroke에 담는 현 개수
    var thin = Math.max(0.6, 0.95 * scale);
    var glow = Math.max(1.2, 2.2 * scale);
    var thinStyle = 'rgba(250,228,178,' + alpha.toFixed(4) + ')';
    var glowStyle = 'rgba(243,205,130,' + (alpha * 0.12).toFixed(4) + ')';

    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    for (var s = from; s < to; s += CHUNK * 2) {
      var e = Math.min(to, s + CHUNK * 2);

      c.beginPath();
      for (var i = s; i < e; i += 2) chordPath(c, chords[i], chords[i + 1], px, py, rad, rot);
      c.strokeStyle = glowStyle;
      c.lineWidth = glow;
      c.stroke();

      c.beginPath();
      for (var j = s; j < e; j += 2) chordPath(c, chords[j], chords[j + 1], px, py, rad, rot);
      c.strokeStyle = thinStyle;
      c.lineWidth = thin;
      c.stroke();
    }
    c.restore();
  }

  function paintNew(force) {
    if (!state.spec || !wctx) return;
    if (state.painted >= state.chords.length) return;
    var scale = R / 165;
    paintChords(wctx, state.chords, state.painted, state.chords.length, cx, cy, R, state.spec.rot, state.alpha, scale);
    state.painted = state.chords.length;
    recompose();
  }

  function revealUpto(n) {
    var list = state.all || [];
    var target = Math.min(list.length / 2, n);
    while (state.reveal < target) {
      var i = state.reveal * 2;
      state.chords.push(list[i], list[i + 1]);
      state.reveal++;
    }
  }

  /* ---- 궤적 위에 씌우는 빛의 그라데이션(가운데는 어둡게, 테두리는 밝게) ---- */
  function maskGradient(c, cxp, cyp, rad) {
    var g = c.createRadialGradient(cxp, cyp, 0, cxp, cyp, rad);
    g.addColorStop(0.00, 'rgba(0,0,0,0.10)');
    g.addColorStop(0.16, 'rgba(0,0,0,0.22)');
    g.addColorStop(0.34, 'rgba(0,0,0,0.52)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.82)');
    g.addColorStop(0.78, 'rgba(0,0,0,0.96)');
    g.addColorStop(0.93, 'rgba(0,0,0,1)');
    g.addColorStop(1.00, 'rgba(0,0,0,0.55)');
    return g;
  }

  function buildMask() {
    if (!mctx) return;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, mask.width, mask.height);
    mctx.fillStyle = maskGradient(mctx, cx * dpr, cy * dpr, R * 1.12 * dpr);
    mctx.fillRect(0, 0, mask.width, mask.height);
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

  /* ---- scene ---- */
  function drawStars(now) {
    var tsec = now / 1000;
    ctx.save();
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = 0.34 + 0.46 * (0.5 + 0.5 * Math.sin(tsec * s.s + s.p));
      var a = tw * (s.sp ? 0.62 : 0.42);
      ctx.fillStyle = 'rgba(214,228,255,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fill();
      if (s.sp && tw > 0.72) {
        var r2 = 4 + s.r * 2.4;
        ctx.strokeStyle = 'rgba(226,238,255,' + (a * 0.32).toFixed(3) + ')';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(s.x - r2, s.y); ctx.lineTo(s.x + r2, s.y);
        ctx.moveTo(s.x, s.y - r2); ctx.lineTo(s.x, s.y + r2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawRings() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    ctx.strokeStyle = 'rgba(243,208,138,0.16)';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.stroke();

    ctx.strokeStyle = 'rgba(243,208,138,0.09)';
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.062, 0, 6.2832); ctx.stroke();

    /* 점선 눈금 테 */
    ctx.strokeStyle = 'rgba(243,208,138,0.13)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([1.5, R * 0.055]);
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.032, 0, 6.2832); ctx.stroke();
    ctx.setLineDash([]);

    /* 중앙 십자 실 */
    ctx.strokeStyle = 'rgba(200,215,245,0.07)';
    ctx.lineWidth = 0.6;
    var e = R * 1.09;
    ctx.beginPath();
    ctx.moveTo(cx - e, cy); ctx.lineTo(cx + e, cy);
    ctx.moveTo(cx, cy - e); ctx.lineTo(cx, cy + e);
    ctx.stroke();
    ctx.restore();
  }

  function drawTrail() {
    var s = state.spec;
    if (!s) return;
    var N = 46, dt = 0.0052;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var i = N; i >= 0; i--) {
      var tt = state.t - i * dt;
      if (tt < 0) continue;
      var k = 1 - i / N;
      var p = anglePoint(tt, cx, cy, R);
      var q = anglePoint(tt * s.rho, cx, cy, R);
      ctx.strokeStyle = 'rgba(255,240,202,' + (0.30 * Math.pow(k, 2.4)).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + 1.05 * k;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    ctx.restore();
  }

  function drawDot(p, rgb, rad) {
    var g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad * 7);
    g.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.95)');
    g.addColorStop(0.18, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.55)');
    g.addColorStop(0.55, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.14)');
    g.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p[0], p[1], rad * 7, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p[0], p[1], rad + 2.4, 0, 6.2832); ctx.stroke();
  }

  function drawDots() {
    var s = state.spec;
    if (!s) return;
    var pa = anglePoint(state.t, cx, cy, R);
    var pb = anglePoint(state.t * s.rho, cx, cy, R);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawDot(pb, GOLD, 4.0);
    drawDot(pa, SILVER, 3.5);
    ctx.restore();
  }

  function drawFlash(now) {
    if (!state.flash) return;
    var e = (now - state.flash.t) / 1000;
    var DUR = 2.6;
    if (e > DUR) { state.flash = null; return; }
    var k = e / DUR;
    var a = Math.pow(1 - k, 2.1);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    /* 중앙에서 퍼지는 후광 */
    var rr = R * (0.12 + 1.55 * Math.pow(k, 0.55));
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
    g.addColorStop(0, 'rgba(255,248,224,' + (0.9 * a).toFixed(3) + ')');
    g.addColorStop(0.28, 'rgba(250,214,146,' + (0.42 * a).toFixed(3) + ')');
    g.addColorStop(0.62, 'rgba(243,196,116,' + (0.15 * a).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(243,196,116,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.fill();

    /* 퍼져나가는 얇은 고리 */
    for (var i = 0; i < 2; i++) {
      var kk = clamp(k * 1.15 - i * 0.22, 0, 1);
      var r2 = R * (0.1 + 1.35 * Math.pow(kk, 0.6));
      ctx.strokeStyle = 'rgba(255,240,206,' + (0.30 * Math.pow(1 - kk, 2)).toFixed(3) + ')';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, r2, 0, 6.2832); ctx.stroke();
    }

    /* 스치는 빛살 */
    var rays = 10;
    for (var j = 0; j < rays; j++) {
      var ang = state.spec.rot + j * (Math.PI * 2 / rays);
      var r0 = R * 0.05, r1 = R * (0.3 + 0.9 * Math.pow(k, 0.6));
      ctx.strokeStyle = 'rgba(255,244,214,' + (0.22 * a).toFixed(3) + ')';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPulse(now) {
    if (!state.pulse) return;
    var e = (now - state.pulse) / 1000;
    if (e > 1.6) { state.pulse = null; return; }
    var a = Math.pow(1 - e / 1.6, 2) * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
    g.addColorStop(0, 'rgba(255,236,196,0)');
    g.addColorStop(0.7, 'rgba(255,236,196,' + (a * 0.18).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,236,196,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.02, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  function drawScene(now) {
    ctx.clearRect(0, 0, cssW, cssH);
    drawStars(now);
    drawRings();
    if (disp) ctx.drawImage(disp, 0, 0, cssW, cssH);
    drawTrail();
    drawDots();
    drawPulse(now);
    drawFlash(now);
  }

  /* ---- loop ---- */
  function loop(now) {
    if (!state.running) return;
    var dt = state.last ? Math.min(0.06, (now - state.last) / 1000) : 0.016;
    state.last = now;

    var s = state.spec;
    if (s) {
      var lapsPerSec = s.laps / s.duration;
      if (state.building) {
        var prev = state.t;
        state.t += lapsPerSec * dt;
        var frac = clamp(state.t / s.laps, 0, 1);
        revealUpto(Math.round(frac * (state.all.length / 2)));

        if (s.meet && prev < s.meet.n && state.t >= s.meet.n) {
          state.flash = { t: now };
          Sound.meet();
        }

        if (state.t >= s.laps) {
          state.t = s.laps;
          state.building = false;
          state.built = true;
          state.pulse = now;
          if (!s.meet) Sound.chime();
        }

        if (now - state.tickAt > 235 && state.building) {
          state.tickAt = now;
          Sound.tick(Math.floor(state.chords.length / 260));
        }
        paintNew();
      } else {
        state.t += lapsPerSec * dt * 0.52;
      }
    }

    drawScene(now);
    requestAnimationFrame(loop);
  }

  /* --------------------------------------------------------------- build */
  function startBuild(spec, instant) {
    state.spec = spec;
    state.chords = [];
    state.reveal = 0;
    state.painted = 0;
    state.t = 0;
    state.building = true;
    state.built = false;
    state.flash = null;
    state.pulse = null;
    state.tickAt = 0;

    state.all = buildChordList(spec);
    state.alpha = webAlphaFor(state.all.length / 2);

    if (wctx) {
      wctx.clearRect(0, 0, cssW, cssH);
      wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (instant) {
      revealUpto(state.all.length / 2);
      state.t = spec.laps;
      state.building = false;
      state.built = true;
      paintNew();
    }
    updateCaption(spec);
  }

  /* -------------------------------------------------------------- caption */
  function updateCaption(spec) {
    var pair = document.querySelector('#caption .pair');
    var tail = document.getElementById('captionTail');
    var cap = document.getElementById('caption');
    if (!pair || !tail) return;
    pair.textContent = spec.aLabel + ' × ' + spec.bLabel;
    var text;
    if (spec.same) text = '같은 자리를 함께 도는 궤적';
    else if (spec.meet) text = spec.meet.n + '번째 바퀴에서 만남';
    else text = '끝없이 서로를 맴돌며 그린 궤적';
    tail.textContent = '— ' + text;
    cap.classList.remove('flash-in');
    void cap.offsetWidth;
    cap.classList.add('flash-in');
  }

  /* ------------------------------------------------------------- card PNG */
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function fitText(c, text, maxW, startPx, weight, fam) {
    var px = startPx;
    for (var i = 0; i < 40; i++) {
      c.font = weight + ' ' + px + 'px ' + fam;
      if (c.measureText(text).width <= maxW || px <= 22) break;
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

    /* 배경 */
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1226');
    bg.addColorStop(0.42, '#070d1f');
    bg.addColorStop(1, '#04081a');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    var halo = g.createRadialGradient(W / 2, 980, 40, W / 2, 980, 700);
    halo.addColorStop(0, 'rgba(60,96,168,0.30)');
    halo.addColorStop(0.55, 'rgba(30,48,96,0.12)');
    halo.addColorStop(1, 'rgba(10,18,38,0)');
    g.fillStyle = halo; g.fillRect(0, 0, W, H);

    var top = g.createRadialGradient(W / 2, -160, 20, W / 2, -160, 900);
    top.addColorStop(0, 'rgba(44,70,132,0.42)');
    top.addColorStop(1, 'rgba(10,18,38,0)');
    g.fillStyle = top; g.fillRect(0, 0, W, H);

    /* 별 */
    var rnd = mulberry(hash32(spec.aLabel + '#' + spec.bLabel + '#card'));
    g.save();
    for (var i = 0; i < 120; i++) {
      var x = rnd() * W, y = rnd() * H, r = 0.7 + rnd() * 1.9;
      var al = 0.15 + rnd() * 0.6;
      g.fillStyle = 'rgba(216,230,255,' + al.toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
      if (rnd() < 0.09) {
        g.strokeStyle = 'rgba(226,238,255,' + (al * 0.4).toFixed(3) + ')';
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
    var titlePx = fitText(g, '우리의 인연 궤적', W - 180, 118, '600', fam);
    g.font = '600 ' + titlePx + 'px ' + fam;
    g.fillStyle = grad;
    g.fillText('우리의 인연 궤적', W / 2, 268);

    /* 제목 아래 궤도선 */
    g.save();
    g.strokeStyle = 'rgba(243,208,138,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(W / 2, 300, 420, 20, 0, 0.06 * Math.PI, 0.94 * Math.PI, true);
    g.stroke();
    g.restore();

    /* 별빛 반짝임 */
    function sparkle(x, y, r, a) {
      g.save();
      g.translate(x, y);
      var sg = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
      sg.addColorStop(0, 'rgba(255,248,224,' + a + ')');
      sg.addColorStop(1, 'rgba(255,248,224,0)');
      g.fillStyle = sg;
      g.beginPath(); g.arc(0, 0, r * 2.6, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(255,250,232,' + (a * 0.8) + ')';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-r * 2.4, 0); g.lineTo(r * 2.4, 0);
      g.moveTo(0, -r * 2.4); g.lineTo(0, r * 2.4);
      g.stroke();
      g.restore();
    }
    sparkle(112, 214, 11, 0.9);
    sparkle(966, 240, 8, 0.7);
    sparkle(150, 300, 6, 0.55);

    /* 서브타이틀 */
    var sub = spec.aLabel + ' × ' + spec.bLabel;
    var subPx = fitText(g, sub, W - 260, 42, '400', fam);
    g.font = '400 ' + subPx + 'px ' + fam;
    g.fillStyle = 'rgba(240,246,255,0.94)';
    g.fillText(sub, W / 2, 382);

    var mid;
    if (spec.same) mid = '같은 자리를 함께 도는 궤적';
    else if (spec.meet) mid = spec.meet.n + '번째 바퀴에서 만남';
    else mid = '끝없이 서로를 맴돌며 그린 궤적';
    var midPx = fitText(g, '— ' + mid, W - 220, 38, '400', fam);
    g.font = '400 ' + midPx + 'px ' + fam;
    g.fillStyle = 'rgba(243,216,168,0.92)';
    g.fillText('— ' + mid, W / 2, 442);

    /* 만다라 */
    var mR = 372, mCx = W / 2, mCy = 946;
    var artAlpha = webAlphaFor(spec.unique || 1150) * 0.78;

    g.save();
    g.strokeStyle = 'rgba(243,208,138,0.16)';
    g.lineWidth = 1.4;
    g.beginPath(); g.arc(mCx, mCy, mR, 0, 6.2832); g.stroke();
    g.strokeStyle = 'rgba(243,208,138,0.09)';
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(mCx, mCy, mR * 1.062, 0, 6.2832); g.stroke();
    g.setLineDash([3, mR * 0.055]);
    g.strokeStyle = 'rgba(243,208,138,0.13)';
    g.beginPath(); g.arc(mCx, mCy, mR * 1.032, 0, 6.2832); g.stroke();
    g.setLineDash([]);
    g.restore();

    var artSize = Math.ceil(mR * 2.3);
    var art = document.createElement('canvas');
    art.width = artSize; art.height = artSize;
    var ac = art.getContext('2d');
    paintChords(ac, spec.chords, 0, spec.chords.length, artSize / 2, artSize / 2, mR, spec.rot, artAlpha, mR / 165);
    ac.globalCompositeOperation = 'destination-in';
    ac.fillStyle = maskGradient(ac, artSize / 2, artSize / 2, mR * 1.12);
    ac.fillRect(0, 0, artSize, artSize);
    ac.globalCompositeOperation = 'source-over';
    g.drawImage(art, mCx - artSize / 2, mCy - artSize / 2);

    /* 두 점 */
    g.save();
    g.globalCompositeOperation = 'lighter';
    var endT = spec.laps;
    var pa = anglePointAt(endT, mCx, mCy, mR, spec.rot);
    var pb = anglePointAt(endT * spec.rho, mCx, mCy, mR, spec.rot);
    cardDot(g, pb, GOLD, 11);
    cardDot(g, pa, SILVER, 9.5);
    g.restore();

    /* 하단 문구 */
    g.textAlign = 'center';
    g.font = '400 34px ' + fam;
    g.fillStyle = 'rgba(214,226,246,0.72)';
    g.fillText('숫자 두 개가 그려낸, 우리 사이의 궤적', W / 2, 1540);

    g.font = '500 26px ' + sans;
    g.fillStyle = 'rgba(243,208,138,0.5)';
    g.fillText('lookbw2010.github.io/orbit-card', W / 2, 1832);

    return c;
  }

  function anglePointAt(turns, px, py, rad, rot) {
    var a = turns * Math.PI * 2 + rot;
    return [px + rad * Math.cos(a), py - rad * Math.sin(a)];
  }

  function cardDot(c, p, rgb, rad) {
    var g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad * 6);
    g.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.95)');
    g.addColorStop(0.16, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.6)');
    g.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(p[0], p[1], rad * 6, 0, 6.2832); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.97)';
    c.beginPath(); c.arc(p[0], p[1], rad, 0, 6.2832); c.fill();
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
    if (!state.spec) return;
    /* iOS는 새 탭으로 그림을 띄워 길게 눌러 사진에 저장하게 한다 */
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
        var spec = state.spec;
        spec.chords = state.all || state.chords;
        spec.unique = spec.chords.length / 2;
        var c = buildCard(spec);
        c.toBlob(function (blob) {
          btn.disabled = false;
          btn.textContent = prev;
          if (!blob) { toast('카드를 만들지 못했어요'); return; }
          var url = URL.createObjectURL(blob);
          if (previewWin) {
            try {
              previewWin.location.href = url;
              toast('그림을 길게 눌러 사진에 저장하세요');
            } catch (e) {
              previewWin = null;
            }
          }
          if (!previewWin) {
            var a = document.createElement('a');
            a.href = url;
            a.download = cardFileName(spec);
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
        if (previewWin) { try { previewWin.close(); } catch (e) { } }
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

  function fieldOf(input) {
    return input.closest('.field');
  }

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

    var spec = analyze(a, b);
    startBuild(spec, false);
    Sound.boot();

    var qs = '?a=' + encodeURIComponent(a) + '&b=' + encodeURIComponent(b);
    try { history.replaceState(null, '', location.pathname + qs); } catch (e) { /* noop */ }
  }

  function copyLink() {
    var a = (document.getElementById('inA').value || '').trim();
    var b = (document.getElementById('inB').value || '').trim();
    if (!a || !b) {
      toast('먼저 두 칸을 채워 주세요');
      return;
    }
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

    /* 소리 토글 */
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

    /* 첫 터치에 오디오 준비 */
    var unlock = function () {
      Sound.boot();
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock);

    /* 리사이즈 */
    var rt = null;
    function onResize() {
      clearTimeout(rt);
      rt = setTimeout(function () {
        var changed = sizeCanvas();
        if (changed && state.spec) {
          state.painted = 0;
          if (wctx) wctx.clearRect(0, 0, cssW, cssH);
          state.alpha = webAlphaFor((state.all ? state.all.length : state.chords.length) / 2 || 1150);
          paintNew();
        }
      }, 160);
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    /* 시작: URL 파라미터 또는 기본 예시 */
    var params = new URLSearchParams(location.search);
    var pa = (params.get('a') || '').trim().slice(0, 16);
    var pb = (params.get('b') || '').trim().slice(0, 16);
    var hasUrl = !!pa && !!pb;
    if (!hasUrl) { pa = '11.06'; pb = '03.14'; }

    inA.value = pa; inB.value = pb;
    syncField(inA); syncField(inB);

    var spec = analyze(pa, pb);
    startBuild(spec, true);   /* 첫 화면은 완성된 상태로 조용히 돌고, 다시 그릴 때 애니메이션 */
  }

  /* 디버그·테스트용 공개 훅 (읽기 전용) */
  window.OrbitCard = {
    analyze: analyze,
    state: state,
    meta: function () {
      return {
        chords: state.chords.length / 2,
        painted: state.painted / 2,
        alpha: state.alpha,
        rho: state.spec && state.spec.rho,
        laps: state.spec && state.spec.laps,
        meet: state.spec && state.spec.meet,
        unique: state.all ? state.all.length / 2 : null,
        R: R, cssW: cssW, cssH: cssH, dpr: dpr
      };
    },
    render: function (opts) {
      var spec = analyze(opts.a, opts.b);
      if (opts.chords) spec.chordCount = opts.chords;
      startBuild(spec, true);
      if (opts.alpha) {
        state.alpha = opts.alpha;
        state.painted = 0;
        if (wctx) wctx.clearRect(0, 0, cssW, cssH);
        paintNew();
      }
      drawScene(performance.now());
      return { alpha: state.alpha, chords: state.chords.length / 2, laps: spec.laps, meet: spec.meet, rho: spec.rho };
    },
    webStats: function () {
      if (!web) return null;
      var g = web.getContext('2d');
      var d = g.getImageData(0, 0, web.width, web.height).data;
      var n = 0, mx = 0, sum = 0;
      for (var i = 3; i < d.length; i += 4) { if (d[i] > 4) { n++; sum += d[i]; } if (d[i] > mx) mx = d[i]; }
      return { lit: n, total: d.length / 4, maxAlpha: mx, avgAlpha: n ? sum / n : 0 };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
