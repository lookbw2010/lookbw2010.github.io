/* ═══════════════════════════════════════════════════════════
   고민 블랙홀 × 황금 각인
   · 밤하늘 금빛 은하(Canvas 2D 다층 입자) → 날려버리기
   · 샴페인 골드 나선 → 황금 각인 카드
   서버 없음 · 적은 글은 저장하지 않음(각인만 기기 보관함)
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var TAU = Math.PI * 2;
  var DPR = Math.min(1.5, window.devicePixelRatio || 1);
  var FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",system-ui,-apple-system,"Segoe UI",sans-serif';
  var SERIF = '"AppleMyungjo","Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",Georgia,serif';
  var isTouch = window.matchMedia('(pointer: coarse)').matches;
  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var STORE_ITEMS = 'spiralMind.v1.items';
  var STORE_SOUND = 'spiralMind.v1.sound';

  var cvDark = $('#cvDark'), cvGold = $('#cvGold'), cvFx = $('#cvFx');
  var writeScreen = $('#writeScreen'), keepScreen = $('#keepScreen');
  var writeForm = $('#writeForm'), note = $('#note'), clearBtn = $('#clearBtn');
  var cnt = $('#cnt'), boxCount = $('#boxCount'), menuBoxCount = $('#menuBoxCount');
  var goldCard = $('#goldCard'), cardText = $('#cardText'), cardDate = $('#cardDate');
  var ownActions = $('#ownActions'), sharedActions = $('#sharedActions'), fromLine = $('#fromLine');
  var keepMain = $('#keepMain');
  var toastEl = $('#toast');
  var blowDone = $('#blowDone'), chipPrivate = $('#chipPrivate'), chipPublic = $('#chipPublic');
  var bdHint = $('#bdHint'), shareBlowBtn = $('#shareBlowBtn'), newWriteBtn = $('#newWriteBtn');
  var blowRecv = $('#blowRecv'), brStage = $('#brStage'), brText = $('#brText'), brFoot = $('#brFoot');
  var replayBtn = $('#replayBtn'), joinBtn = $('#joinBtn');

  var S = {
    mode: 'write',
    modeSince: 0,
    shared: false,
    busy: false,
    items: [],
    sound: true,
    current: null,
    blown: null,        /* 방금 날려버린 글 — 메모리에만, 어디에도 저장하지 않음 */
    blowMode: 'private',
    recv: false
  };

  function p_scale(t) { return 0.3 + 0.7 * t; }

  var view = { W: 390, H: 844, write: { cx: 195, cy: 338, R: 180 } };

  /* ─────────────── 작은 도구들 ─────────────── */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr(d) {
    d = d || new Date();
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }
  function uid() { return 'sm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('on'); }, 2900);
  }

  function shakeCard() {
    var card = writeForm;
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
    setTimeout(function () { card.classList.remove('shake'); }, 500);
    toast('먼저 오늘의 마음을 적어 주세요');
    try { note.focus({ preventScroll: true }); } catch (e) { note.focus(); }
  }

  /* ─────────────── 소리 (Web Audio) ─────────────── */
  var AU = {
    ctx: null, master: null, on: true,
    init: function () {
      if (this.ctx) return;
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      try {
        this.ctx = new C();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.on ? 0.9 : 0;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; }
    },
    kick: function () {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') { this.ctx.resume(); }
    },
    setOn: function (on) {
      this.on = !!on;
      if (this.master) this.master.gain.value = on ? 0.9 : 0;
    },
    noise: function (dur) {
      var ctx = this.ctx, len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var src = ctx.createBufferSource();
      src.buffer = buf;
      return src;
    },
    /* 후회가 바람에 흩어지며 빨려 들어가는 소리 */
    whoosh: function () {
      this.kick();
      if (!this.ctx || !this.on) return;
      var ctx = this.ctx, t = ctx.currentTime, dur = 1.9;
      var src = this.noise(dur);
      var bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 1.05;
      bp.frequency.setValueAtTime(2100, t);
      bp.frequency.exponentialRampToValueAtTime(240, t + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.20, t + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + dur);

      var o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(130, t + 0.85);
      o.frequency.exponentialRampToValueAtTime(44, t + 1.7);
      og.gain.setValueAtTime(0.0001, t + 0.85);
      og.gain.exponentialRampToValueAtTime(0.17, t + 1.0);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      o.connect(og); og.connect(this.master);
      o.start(t + 0.85); o.stop(t + 1.85);
    },
    /* 솟아오르는 바람 */
    rise: function () {
      this.kick();
      if (!this.ctx || !this.on) return;
      var ctx = this.ctx, t = ctx.currentTime, dur = 1.25;
      var src = this.noise(dur);
      var bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(300, t);
      bp.frequency.exponentialRampToValueAtTime(3200, t + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.075, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + dur);
    },
    /* 각인 완성 차임 */
    chime: function () {
      this.kick();
      if (!this.ctx || !this.on) return;
      var ctx = this.ctx, t0 = ctx.currentTime + 0.06;
      var notes = [[1046.5, 0], [1318.5, 0.11], [1568.0, 0.23], [2093.0, 0.37]];
      var self = this;
      notes.forEach(function (n) {
        var f = n[0], t = t0 + n[1];
        [1, 2.005].forEach(function (mult, k) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = k ? 'sine' : 'sine';
          o.frequency.value = f * mult;
          var peak = k ? 0.055 : 0.13;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t + (k ? 0.9 : 1.7));
          o.connect(g); g.connect(self.master);
          o.start(t); o.stop(t + 1.8);
        });
      });
      var o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = 'sine'; o2.frequency.value = 523.25;
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.exponentialRampToValueAtTime(0.09, t0 + 0.3);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
      o2.connect(g2); g2.connect(this.master);
      o2.start(t0); o2.stop(t0 + 2.3);
    }
  };

  /* ─────────────── 캔버스 공통 ─────────────── */
  function makeSprite(stops) {
    var s = 64, c = document.createElement('canvas');
    c.width = c.height = s;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (var i = 0; i < stops.length; i++) rg.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = rg;
    g.fillRect(0, 0, s, s);
    return c;
  }
  var TILT = -0.32, COS32 = Math.cos(TILT), SIN32 = Math.sin(TILT);

  var SPR_WARM = makeSprite([[0, 'rgba(255,252,238,1)'], [0.22, 'rgba(255,226,160,.9)'], [0.55, 'rgba(255,184,86,.32)'], [1, 'rgba(255,150,40,0)']]);
  var SPR_AMBER = makeSprite([[0, 'rgba(255,236,196,.95)'], [0.28, 'rgba(244,178,74,.7)'], [0.62, 'rgba(220,140,40,.22)'], [1, 'rgba(200,120,30,0)']]);
  var SPR_INK = makeSprite([[0, 'rgba(172,116,34,.95)'], [0.28, 'rgba(198,144,54,.62)'], [0.62, 'rgba(214,168,92,.18)'], [1, 'rgba(222,182,112,0)']]);
  var SPR_INK_SOFT = makeSprite([[0, 'rgba(206,158,74,.5)'], [0.35, 'rgba(212,168,96,.28)'], [0.7, 'rgba(220,180,112,.08)'], [1, 'rgba(226,190,124,0)']]);
  var SPR_WHITE = makeSprite([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,245,220,.6)'], [0.7, 'rgba(255,220,150,.12)'], [1, 'rgba(255,210,140,0)']]);

  function drawSprite(g, spr, x, y, size, alpha) {
    if (alpha <= 0.004 || size <= 0.1) return;
    g.globalAlpha = alpha;
    g.drawImage(spr, x - size / 2, y - size / 2, size, size);
  }

  /* ═══════════ 밤하늘 · 금빛 은하 ═══════════ */
  var dark = {
    g: null,
    dust: [], sparks: [], stars: [], neb: [], smoke: [], feathers: [], clumps: [],
    rot: 0,
    TURNS: 0.78,
    SQUASH: 0.68,
    init: function () {
      this.g = cvDark.getContext('2d');
      var i, self = this;
      function mk(opts) {
        return {
          t: opts.tmin + (1 - opts.tmin) * Math.pow(Math.random(), opts.pow),
          aoff: opts.halo ? Math.random() * TAU : (i % 2) * Math.PI + (Math.random() * 2 - 1) * 0.03,
          wob: (Math.random() * 2 - 1) * (opts.wob || 0.05),
          nz: Math.random() * TAU,
          w: Math.random() * TAU,
          ox: (Math.random() * 2 - 1),
          oy: (Math.random() * 2 - 1),
          size: opts.s0 + Math.random() * opts.s1,
          a: opts.a0 + Math.random() * opts.a1,
          sp: opts.p0 + Math.random() * opts.p1,
          arm: (i % 2),
          halo: !!opts.halo
        };
      }
      var q = window.innerWidth < 620 ? 0.62 : 0.82;
      var N_DUST = Math.round(3800 * q), N_HALO = Math.round(700 * q), N_SPARK = Math.round(340 * q);
      /* 나선 팔의 고운 먼지 */
      for (i = 0; i < N_DUST; i++) {
        this.dust.push(mk({ pow: 0.78, tmin: 0.03, s0: 0.7, s1: 1.6, a0: 0.13, a1: 0.30, p0: 0.55, p1: 0.7, wob: 0.05 }));
      }
      /* 원반 전체의 옅은 안개 */
      for (i = 0; i < N_HALO; i++) {
        this.dust.push(mk({ halo: true, pow: 0.55, tmin: 0.04, s0: 2.2, s1: 5.4, a0: 0.02, a1: 0.05, p0: 0.25, p1: 0.4, wob: 0.24 }));
      }
      /* 반짝이는 입자 */
      for (i = 0; i < N_SPARK; i++) {
        this.sparks.push(mk({ pow: 0.7, tmin: 0.03, s0: 1.5, s1: 3.2, a0: 0.42, a1: 0.48, p0: 0.6, p1: 0.7, wob: 0.04 }));
      }
      for (i = 0; i < 170; i++) {
        this.stars.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 1.3, p: Math.random() * TAU, a: 0.12 + Math.random() * 0.55 });
      }
      for (i = 0; i < 7; i++) {
        this.neb.push({ x: Math.random(), y: Math.random(), r: 0.22 + Math.random() * 0.3, h: i % 2 ? '110,140,255' : '90,110,220', a: 0.035 + Math.random() * 0.035 });
      }
      /* 팔을 따라 흐르는 연기 덩어리 */
      for (i = 0; i < 200; i++) {
        var st = 0.14 + 0.86 * Math.pow(Math.random(), 0.8);
        this.smoke.push({
          t: st,
          aoff: (i % 2) * Math.PI + (Math.random() * 2 - 1) * 0.05,
          ox: (Math.random() * 2 - 1) * 1.6,
          oy: (Math.random() * 2 - 1) * 1.6,
          size: 30 + Math.random() * 60,
          a: 0.025 + Math.random() * 0.05
        });
      }
      /* 밝게 뭉치는 덩어리 — 한쪽 팔이 더 밝게 보이도록 */
      for (i = 0; i < 7; i++) {
        this.clumps.push({
          t: 0.35 + Math.random() * 0.6,
          aoff: (i % 2) * Math.PI,
          ox: (Math.random() * 2 - 1) * 0.6,
          oy: (Math.random() * 2 - 1) * 0.6,
          size: 90 + Math.random() * 110,
          a: 0.06 + Math.random() * 0.07,
          w: Math.random() * TAU
        });
      }

      /* 팔의 결을 만드는 길쭉한 붓터치 */
      for (i = 0; i < 300; i++) {
        var ft = 0.10 + 0.90 * Math.pow(Math.random(), 0.85);
        this.feathers.push({
          t: ft,
          aoff: (i % 2) * Math.PI,
          ox: (Math.random() * 2 - 1) * 0.9,
          oy: (Math.random() * 2 - 1) * 0.9,
          w: 54 + Math.random() * 96,
          h: 16 + Math.random() * 26,
          a: 0.028 + Math.random() * 0.045
        });
      }
    },
    arm: function (t, aoff, cx, cy, R) {
      var ang = aoff + (1 - t) * this.TURNS * TAU + this.rot;
      var rad = t * R;
      var x0 = Math.cos(ang) * rad;
      var y0 = Math.sin(ang) * rad * this.SQUASH;
      return {
        x: cx + x0 * COS32 - y0 * SIN32,
        y: cy + x0 * SIN32 + y0 * COS32
      };
    },
    pos: function (t, aoff, wob, ox, oy, cx, cy, R) {
      var ang = aoff + (1 - t) * this.TURNS * TAU + wob + this.rot;
      var rad = t * R;
      var spread = (0.014 + 0.06 * t) * R;
      var x0 = Math.cos(ang) * rad + ox * spread;
      var y0 = Math.sin(ang) * rad * this.SQUASH + oy * spread * 0.85;
      return {
        x: cx + x0 * COS32 - y0 * SIN32,
        y: cy + x0 * SIN32 + y0 * COS32
      };
    },
    step: function (list, dt, cx, cy, R) {
      var g = this.g;
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        p.t -= (0.070 + 0.34 * (1 - p.t)) * p.sp * dt;
        if (p.t <= 0.02) {
          p.t = 1;
          p.w = Math.random() * TAU;
          p.ox = Math.random() * 2 - 1;
          p.oy = Math.random() * 2 - 1;
          p.aoff = p.halo ? Math.random() * TAU : ((Math.random() * 2) | 0) * Math.PI + (Math.random() * 2 - 1) * 0.03;
        }
        var wob = p.wob * Math.sin(p.w + p.t * 6.0);
        var q = this.pos(p.t, p.aoff, wob, p.ox, p.oy, cx, cy, R);
        var fadeIn = clamp((1 - p.t) * 4.2, 0, 1);
        var near = Math.pow(1 - p.t, 1.35);
        var alpha = p.a * (0.22 + 0.95 * near) * fadeIn;
        var size = p.size * (0.7 + near * 1.4);
        if (!p.halo) alpha *= (p.arm ? 0.8 : 1.22) * (0.72 + 0.46 * Math.sin(p.t * 9 + p.nz));
        drawSprite(g, near > 0.62 ? SPR_WHITE : SPR_WARM, q.x, q.y, size, alpha);
      }
    },
    ensureCache: function () {
      if (!this.cache) {
        this.cache = document.createElement('canvas');
        this.cc = this.cache.getContext('2d');
        this.cacheRot = -99;
        this.cacheW = 0;
      }
      var W = view.W, H = view.H;
      if (this.cacheW !== W || this.cacheH !== H) {
        var cd = DPR * 0.75;
        this.cache.width = Math.round(W * cd);
        this.cache.height = Math.round(H * cd);
        this.cc.setTransform(cd, 0, 0, cd, 0, 0);
        this.cacheW = W; this.cacheH = H;
        this.cacheRot = -99;
        this.core = null;
      }
    },
    drawStatic: function () {
      var cc = this.cc, W = view.W, H = view.H;
      var cx = view.write.cx, cy = view.write.cy, R = view.write.R;
      var time = performance.now() / 1000;
      cc.clearRect(0, 0, W, H);
      cc.globalCompositeOperation = 'lighter';

      /* 성운 */
      for (var n = 0; n < this.neb.length; n++) {
        var nb = this.neb[n], nx = nb.x * W, ny = nb.y * H, nr = nb.r * Math.min(W, H);
        var rg = cc.createRadialGradient(nx, ny, 0, nx, ny, nr);
        rg.addColorStop(0, 'rgba(' + nb.h + ',' + nb.a + ')');
        rg.addColorStop(1, 'rgba(' + nb.h + ',0)');
        cc.globalAlpha = 1;
        cc.fillStyle = rg;
        cc.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
      }

      /* 은하 전체의 부드러운 빛 */
      var haloR = R * 1.16;
      var hg = cc.createRadialGradient(cx, cy, 0, cx, cy, haloR);
      hg.addColorStop(0, 'rgba(255,206,130,.20)');
      hg.addColorStop(0.35, 'rgba(255,186,104,.10)');
      hg.addColorStop(0.72, 'rgba(250,170,90,.03)');
      hg.addColorStop(1, 'rgba(240,160,80,0)');
      cc.globalAlpha = 1;
      cc.fillStyle = hg;
      cc.beginPath();
      cc.arc(cx, cy, haloR, 0, TAU);
      cc.fill();

      /* 밝게 뭉치는 덩어리 */
      for (var c2 = 0; c2 < this.clumps.length; c2++) {
        var cl = this.clumps[c2];
        var cq = this.pos(cl.t, cl.aoff, Math.sin(time * 0.4 + cl.w) * 0.02, cl.ox, cl.oy, cx, cy, R);
        drawSprite(cc, SPR_AMBER, cq.x, cq.y, cl.size, cl.a * (1 + 0.25 * Math.sin(time * 0.9 + cl.w)));
      }

      /* 팔의 결 — 길쭉한 붓터치 */
      for (var f = 0; f < this.feathers.length; f++) {
        var fe = this.feathers[f];
        var p1 = this.arm(fe.t, fe.aoff, cx, cy, R);
        var p2 = this.arm(clamp(fe.t + 0.012, 0, 1), fe.aoff, cx, cy, R);
        var angF = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        var spread = (0.02 + 0.10 * fe.t) * R;
        var fx = p1.x + fe.ox * spread;
        var fy = p1.y + fe.oy * spread * 0.85;
        var near = Math.pow(1 - fe.t, 1.25);
        cc.save();
        cc.translate(fx, fy);
        cc.rotate(angF);
        cc.globalAlpha = fe.a * (0.30 + near * 1.05) * (fe.aoff ? 0.78 : 1.25);
        cc.drawImage(SPR_AMBER, -fe.w / 2, -fe.h / 2, fe.w, fe.h);
        cc.restore();
      }

      /* 팔을 따라 흐르는 연기 */
      for (var m = 0; m < this.smoke.length; m++) {
        var sm = this.smoke[m];
        var sq = this.pos(sm.t, sm.aoff, 0, sm.ox, sm.oy, cx, cy, R);
        var snear = Math.pow(1 - sm.t, 1.1);
        drawSprite(cc, SPR_AMBER, sq.x, sq.y, sm.size * (0.7 + snear * 0.9), sm.a * (0.4 + snear * 1.2));
      }
      cc.globalAlpha = 1;
      this.cacheRot = this.rot;
    },
    coreSprite: function () {
      if (this.core) return this.core;
      var R = view.write.R, cr = R * 0.30;
      var size = Math.ceil(cr * 2 + 4);
      var c = document.createElement('canvas');
      c.width = size; c.height = size;
      var g = c.getContext('2d');
      var cg = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, cr);
      cg.addColorStop(0, 'rgba(255,253,242,.96)');
      cg.addColorStop(0.06, 'rgba(255,240,196,.66)');
      cg.addColorStop(0.2, 'rgba(255,198,112,.22)');
      cg.addColorStop(0.55, 'rgba(255,160,70,.06)');
      cg.addColorStop(1, 'rgba(255,140,50,0)');
      g.fillStyle = cg;
      g.beginPath();
      g.arc(size / 2, size / 2, cr, 0, TAU);
      g.fill();
      this.core = c;
      return c;
    },
    frame: function (dt) {
      var g = this.g;
      if (!g) return;
      var W = view.W, H = view.H, cx = view.write.cx, cy = view.write.cy, R = view.write.R;
      this.ensureCache();
      this.rot += dt * 0.075;
      if (Math.abs(this.rot - this.cacheRot) > 0.03) this.drawStatic();

      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 1;
      g.drawImage(this.cache, 0, 0, W, H);

      /* 별 (반짝임은 매 프레임) */
      var time = performance.now() / 1000;
      for (var s = 0; s < this.stars.length; s++) {
        var st = this.stars[s];
        var tw = 0.55 + 0.45 * Math.sin(time * 1.1 + st.p);
        g.globalAlpha = st.a * tw;
        g.fillStyle = '#FFF3D6';
        g.fillRect(st.x * W, st.y * H, st.s, st.s);
      }
      g.globalAlpha = 1;

      /* 나선 입자 */
      this.step(this.dust, dt, cx, cy, R);
      this.step(this.sparks, dt, cx, cy, R);

      /* 중심 핵 */
      var core = this.coreSprite();
      g.globalAlpha = 1;
      g.drawImage(core, cx - core.width / 2, cy - core.height / 2);

      var pulse = 0.86 + 0.14 * Math.sin(time * 2.1);
      drawSprite(g, SPR_AMBER, cx, cy, R * 0.52, 0.30);
      drawSprite(g, SPR_WHITE, cx, cy, R * 0.125 * pulse, 0.95);
      g.globalAlpha = 1;
    }
  };

  /* ═══════════ 샴페인 골드 · 솟는 나선 ═══════════ */
  var gold = {
    g: null,
    parts: [], pearls: [], spine: [], t: 0, p0: 0,
    init: function () {
      this.g = cvGold.getContext('2d');
      var i;
      for (i = 0; i < 1250; i++) {
        this.parts.push({
          u: Math.random(),
          sp: 0.05 + Math.random() * 0.095,
          amp: 0.55 + Math.random() * 0.95,
          phase: (Math.random() * 2 - 1) * 0.55,
          size: 1.4 + Math.random() * 2.6,
          a: 0.27 + Math.random() * 0.52,
          warm: Math.random() > 0.5
        });
      }
      for (i = 0; i < 70; i++) {
        this.parts.push({
          u: Math.random(), sp: 0.05 + Math.random() * 0.08,
          amp: 0.5 + Math.random() * 0.85, phase: (Math.random() * 2 - 1) * 0.5,
          size: 3.2 + Math.random() * 3.6, a: 0.5 + Math.random() * 0.4, warm: false
        });
      }
      /* 나선의 밝은 심 */
      for (i = 0; i < 200; i++) {
        this.spine.push({
          u: Math.random(), sp: 0.06 + Math.random() * 0.07,
          amp: 0.25 + Math.random() * 0.3,
          phase: (Math.random() * 2 - 1) * 0.45,
          size: 1.6 + Math.random() * 2.2,
          a: 0.5 + Math.random() * 0.4
        });
      }
      for (i = 0; i < 34; i++) {
        this.pearls.push({ x: Math.random(), y: Math.random(), r: 4 + Math.random() * 7, p: Math.random() * TAU, sp: 0.4 + Math.random() * 0.8, tw: 1.2 + Math.random() * 1.4 });
      }
      for (i = 0; i < 22; i++) {
        this.pearls.push({ x: Math.random(), y: 0.08 + Math.random() * 0.8, r: 2 + Math.random() * 6.5, p: Math.random() * TAU, sp: 0.1 + Math.random() * 0.2 });
      }
    },
    helix: function (u, amp, phase, cx, H, W) {
      var y = H * 1.02 - u * H * 1.12;
      var taper = Math.sin(Math.PI * clamp(u, 0, 1));
      var a = Math.min(W * 0.115, 132) * amp * p_scale(taper);
      return {
        x: cx + Math.sin(u * TAU * 2.1 + phase) * a,
        y: y
      };
    },
    frame: function (dt) {
      var g = this.g;
      if (!g) return;
      var W = view.W, H = view.H, cx = W / 2;
      this.t += dt;
      this.p0 += dt * 0.22;
      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';

      /* 바닥 모래 물결 */
      var ry0 = H * 0.862;
      var poolR = Math.min(W * 0.66, 660);
      var pool = g.createRadialGradient(cx, ry0, 0, cx, ry0, poolR);
      pool.addColorStop(0, 'rgba(255,248,222,.55)');
      pool.addColorStop(0.45, 'rgba(255,232,180,.20)');
      pool.addColorStop(1, 'rgba(255,222,160,0)');
      g.globalAlpha = 1;
      g.fillStyle = pool;
      g.beginPath();
      g.ellipse(cx, ry0, poolR, poolR * 0.26, 0, 0, TAU);
      g.fill();

      for (var r = 0; r < 16; r++) {
        var rx = Math.min(W * (0.05 + r * 0.041), 700);
        var ry = rx * 0.16;
        var shimmer = 0.07 + 0.05 * Math.sin(this.t * 0.55 + r * 0.7);
        g.globalAlpha = 1;
        g.strokeStyle = 'rgba(178,132,58,' + shimmer.toFixed(3) + ')';
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(cx, ry0, rx, ry, 0, 0, TAU);
        g.stroke();
      }

      /* 위에서 내려오는 빛 — 가장자리 없는 부드러운 기둥 */
      var colR = Math.min(W * 0.34, 300);
      var colG = g.createRadialGradient(cx, H * 0.42, 0, cx, H * 0.42, colR * 1.6);
      colG.addColorStop(0, 'rgba(255,252,238,.42)');
      colG.addColorStop(0.45, 'rgba(255,242,205,.18)');
      colG.addColorStop(1, 'rgba(255,236,190,0)');
      g.save();
      g.globalAlpha = 0.75;
      g.translate(cx, H * 0.46);
      g.scale(1, (H * 0.62) / (colR * 1.6));
      g.fillStyle = colG;
      g.beginPath();
      g.arc(0, 0, colR * 1.6, 0, TAU);
      g.fill();
      g.restore();

      var i, p2;
      /* 나선의 밝은 심 */
      for (i = 0; i < this.spine.length; i++) {
        p2 = this.spine[i];
        p2.u += p2.sp * dt;
        if (p2.u > 1) p2.u = 0;
        var q0 = this.helix(p2.u, p2.amp * 0.5, p2.phase + this.p0, cx, H, W);
        var taper0 = Math.sin(Math.PI * clamp(p2.u, 0, 1));
        drawSprite(g, SPR_INK, q0.x, q0.y, p2.size * (0.8 + taper0 * 0.7), p2.a * (0.22 + 0.8 * taper0));
      }

      /* 솟아오르는 나선 입자 */
      for (i = 0; i < this.parts.length; i++) {
        p2 = this.parts[i];
        p2.u += p2.sp * dt;
        if (p2.u > 1) { p2.u = 0; }
        var q = this.helix(p2.u, p2.amp, p2.phase + this.p0, cx, H, W);
        var taper = Math.sin(Math.PI * clamp(p2.u, 0, 1));
        var alpha = p2.a * (0.2 + 0.9 * taper);
        var size = p2.size * (0.65 + taper * 0.85);
        drawSprite(g, p2.warm ? SPR_INK : SPR_INK_SOFT, q.x, q.y, size, alpha * 0.95);
      }

      /* 반짝이는 진주빛 */
      for (var k = 0; k < this.pearls.length; k++) {
        var pe = this.pearls[k];
        var px = pe.x * W + Math.sin(this.t * pe.sp + pe.p) * 7;
        var py = pe.y * H + Math.cos(this.t * pe.sp * 0.7 + pe.p) * 6;
        var twk = pe.tw ? (0.5 + 0.5 * Math.sin(this.t * pe.tw + pe.p)) : 0.5;
        drawSprite(g, SPR_INK, px, py, pe.r * (pe.tw ? 1.7 : 2.1), (pe.tw ? 0.18 + 0.42 * twk : 0.28 + 0.2 * Math.sin(this.t * 1.7 + pe.p)));
      }
      g.globalAlpha = 1;
    }
  };

  /* ═══════════ 효과 레이어 (날려버리기 · 각인 폭발) ═══════════ */
  var fx = {
    g: null,
    mode: 'idle',
    t0: 0, dur: 0,
    parts: [],
    burstParts: [],
    recvParts: [],
    recvKind: 'private',
    recvT0: 0,
    recvDur: 0,
    flash: 0,
    dirty: false,
    init: function () { this.g = cvFx.getContext('2d'); },
    clear: function () {
      if (!this.g) return;
      this.g.clearRect(0, 0, view.W, view.H);
      this.dirty = false;
    },
    /* 진행 중인 효과를 즉시 끝내고 캔버스를 비운다 (화면을 떠날 때 잔류 0) */
    stop: function () {
      this.mode = 'idle';
      this.parts.length = 0;
      this.recvParts.length = 0;
      this.burstParts.length = 0;
      this.ghost = null;
      this.flash = 0;
      this.clear();
    },
    /* 문장을 캔버스에 새겨 입자 좌표로 뽑아낸다 */
    textLayer: function (text, opts) {
      opts = opts || {};
      var W = view.W, H = view.H;
      var maxW = Math.min(W - 44, 560);
      var boxH = Math.min(H * (opts.boxH || 0.30), 320);
      var fs = clamp(Math.round(W * (opts.fs || 0.082)), 19, 38);
      var off = document.createElement('canvas');
      off.width = Math.round(W);
      off.height = Math.round(boxH + 60);
      var o = off.getContext('2d');
      var lines = [], textH = 0, lineH = 0;

      while (fs >= 14) {
        o.font = '800 ' + fs + 'px ' + FONT;
        lineH = fs * 1.45;
        lines = wrapText(o, text, maxW);
        textH = lines.length * lineH;
        if (textH <= boxH) break;
        fs -= 1;
      }
      o.clearRect(0, 0, off.width, off.height);
      o.font = '800 ' + fs + 'px ' + FONT;
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      o.fillStyle = '#fff';
      var top = (off.height - textH) / 2;
      for (var l = 0; l < lines.length; l++) {
        o.fillText(lines[l], off.width / 2, top + lineH * (l + 0.5));
      }

      /* 같은 글자를 금빛으로 한 겹 — 입자가 흩어지는 동안 밑에서 은은하게 빛난다 */
      var ghost = null;
      if (opts.ghost) {
        ghost = document.createElement('canvas');
        ghost.width = off.width; ghost.height = off.height;
        var gg = ghost.getContext('2d');
        gg.font = '800 ' + fs + 'px ' + FONT;
        gg.textAlign = 'center';
        gg.textBaseline = 'middle';
        var tg = gg.createLinearGradient(0, top, 0, top + textH);
        tg.addColorStop(0, '#FFF0CC');
        tg.addColorStop(0.6, '#F6C979');
        tg.addColorStop(1, '#E4A443');
        gg.fillStyle = tg;
        gg.shadowColor = 'rgba(255,190,100,.85)';
        gg.shadowBlur = Math.max(6, fs * 0.28);
        for (var l2 = 0; l2 < lines.length; l2++) {
          gg.fillText(lines[l2], off.width / 2, top + lineH * (l2 + 0.5));
        }
      }

      var data = o.getImageData(0, 0, off.width, off.height).data;
      var step = 2;
      var pts = [];
      for (var y = 0; y < off.height; y += step) {
        for (var x = 0; x < off.width; x += step) {
          if (data[(y * off.width + x) * 4 + 3] > 140) pts.push(x, y);
        }
      }
      var total = pts.length / 2;
      var keep = Math.min(total, opts.maxParts || 5200);
      var stride = total > keep ? total / keep : 1;
      return {
        pts: pts, keep: keep, stride: stride,
        ghost: ghost,
        ghostY: H * (opts.center || 0.215) - off.height / 2
      };
    },
    buildSink: function (text) {
      this.parts.length = 0;
      this.burstParts.length = 0;
      var lay = this.textLayer(text, { ghost: true, maxParts: 5200 });
      var cx = view.write.cx, cy = view.write.cy;
      this.ghost = lay.ghost;
      this.ghostY = lay.ghostY;
      for (var i = 0; i < lay.keep; i++) {
        var idx = Math.floor(i * lay.stride) * 2;
        var px = lay.pts[idx], py = lay.pts[idx + 1] + lay.ghostY;
        var dx = px - cx, dy = py - cy;
        this.parts.push({
          x: px, y: py,
          r0: Math.max(12, Math.sqrt(dx * dx + dy * dy)),
          a0: Math.atan2(dy, dx),
          delay: 0.10 + Math.random() * 0.30,
          size: 1.4 + Math.random() * 1.8,
          spin: 1.6 + Math.random() * 1.8,
          tw: Math.random() * TAU
        });
      }
    },
    /* 받은 날려버리기 — 비공개: 고요히 피어올랐다 흩어짐 / 공개: 떠올랐다가 블랙홀로 빨려 들어감 */
    startRecv: function (text, kind) {
      this.recvParts.length = 0;
      this.burstParts.length = 0;
      this.recvKind = kind === 'public' ? 'public' : 'private';
      var lay = this.textLayer(text, { ghost: false, maxParts: 3600, fs: 0.075 });
      var cx = view.write.cx, cy = view.write.cy;
      for (var i = 0; i < lay.keep; i++) {
        var idx = Math.floor(i * lay.stride) * 2;
        var px = lay.pts[idx], py = lay.pts[idx + 1] + lay.ghostY;
        var dx = px - cx, dy = py - cy;
        this.recvParts.push({
          x: px, y: py,
          r0: Math.max(10, Math.sqrt(dx * dx + dy * dy)),
          a0: Math.atan2(dy, dx),
          spin: 1.7 + Math.random() * 1.6,
          delay: Math.random() * 0.34,
          size: 1.5 + Math.random() * 1.9,
          tw: Math.random() * TAU,
          vx: (Math.random() * 2 - 1) * 54,
          vy: 22 + Math.random() * 58
        });
      }
      this.recvT0 = performance.now();
      this.recvDur = this.recvKind === 'public' ? 5900 : 4800;
      this.mode = 'recv';
      this.dirty = true;
    },
    startSink: function (text) {
      this.buildSink(text);
      this.mode = 'sink';
      this.t0 = performance.now();
      this.dur = 3200;
      this.flash = 0;
      this.dirty = true;
    },
    burst: function (rect) {
      this.burstParts.length = 0;
      var n = 96;
      for (var i = 0; i < n; i++) {
        var side = i % 4;
        var x, y;
        if (side === 0) { x = rect.left + Math.random() * rect.width; y = rect.top; }
        else if (side === 1) { x = rect.right; y = rect.top + Math.random() * rect.height; }
        else if (side === 2) { x = rect.left + Math.random() * rect.width; y = rect.bottom; }
        else { x = rect.left; y = rect.top + Math.random() * rect.height; }
        var dx = (x - rect.left - rect.width / 2) / (rect.width / 2);
        var dy = (y - rect.top - rect.height / 2) / (rect.height / 2);
        var len = Math.max(0.2, Math.sqrt(dx * dx + dy * dy));
        this.burstParts.push({
          x: x, y: y,
          vx: (dx / len) * (40 + Math.random() * 90),
          vy: (dy / len) * (40 + Math.random() * 90) - 30,
          life: 0,
          max: 0.9 + Math.random() * 0.7,
          size: 1.6 + Math.random() * 3.2
        });
      }
      this.burstT0 = performance.now();
      this.dirty = true;
    },
    frame: function (dt, now) {
      var g = this.g;
      if (!g) return;
      if (this.mode === 'idle' && !this.burstParts.length) {
        if (this.dirty) this.clear();
        return;
      }

      /* 잔상 */
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = 'rgba(0,0,0,0.34)';
      g.fillRect(0, 0, view.W, view.H);
      g.globalCompositeOperation = 'lighter';

      var cx = view.write.cx, cy = view.write.cy;

      if (this.mode === 'sink') {
        var p = clamp((now - this.t0) / this.dur, 0, 1);
        if (this.ghost) {
          var gp = clamp((p - 0.18) / 0.52, 0, 1);
          g.globalAlpha = (1 - gp) * 0.62 * clamp(p / 0.05, 0, 1);
          g.drawImage(this.ghost, 0, this.ghostY);
          g.globalAlpha = 1;
        }
        var fadeIn = clamp((p - 0.015) / 0.09, 0, 1);
        for (var i = 0; i < this.parts.length; i++) {
          var q = this.parts[i];
          var local = clamp((p - q.delay) / (1 - q.delay), 0, 1);
          if (local <= 0) {
            var tw = 0.86 + 0.14 * Math.sin(now / 190 + q.tw);
            drawSprite(g, SPR_WARM, q.x, q.y, q.size * 1.55, 0.88 * fadeIn * tw);
            continue;
          }
          var e = Math.pow(local, 2.4);
          var rr = q.r0 * Math.pow(1 - e, 2.0);
          var ang = q.a0 + e * q.spin * 2.6;
          var x = cx + Math.cos(ang) * rr;
          var y = cy + Math.sin(ang) * rr;
          var alpha = fadeIn * (1 - Math.pow(e, 3.4)) * 0.95;
          drawSprite(g, e > 0.62 ? SPR_WHITE : SPR_WARM, x, y, q.size * (1.3 - e * 0.55) + 0.4, alpha);
        }
        if (p > 0.84) {
          this.flash = ((p - 0.84) / 0.16);
          var fl = this.flash;
          drawSprite(g, SPR_WHITE, cx, cy, view.write.R * (0.35 + fl * 0.55), 0.45 * (1 - fl) + 0.25);
        }
        if (p >= 1) {
          this.mode = 'idle';
          this.parts.length = 0;
          this.ghost = null;
          this.flash = 0;
          this.dirty = true;
        }
      }

      if (this.mode === 'recv') {
        var e2 = now - this.recvT0;
        var pub = this.recvKind === 'public';
        var holdEnd = pub ? 2800 : 3200;
        for (var k2 = 0; k2 < this.recvParts.length; k2++) {
          var rp = this.recvParts[k2];
          var px2, py2, a2, s2;
          if (e2 < holdEnd) {
            /* 블랙홀에서 금빛으로 떠오르기 */
            var tRise = clamp((e2 - rp.delay * 420) / (pub ? 1150 : 1450), 0, 1);
            var eR = 1 - Math.pow(1 - tRise, 3);
            var sy = rp.y + (pub ? 66 : 18);
            px2 = cx + (rp.x - cx) * eR;
            py2 = cy + (sy - cy) * eR;
            a2 = 0.92 * eR;
            s2 = rp.size * (1.15 - eR * 0.15);
          } else if (pub) {
            /* 블랙홀로 다시 빨려 들어가기 */
            var eS = clamp((e2 - holdEnd) / 2700, 0, 1);
            var eS2 = Math.pow(eS, 2.4);
            var rr2 = rp.r0 * Math.pow(1 - eS2, 2.0);
            var ang2 = rp.a0 + eS2 * rp.spin * 2.6;
            px2 = cx + Math.cos(ang2) * rr2;
            py2 = cy + Math.sin(ang2) * rr2;
            a2 = (1 - Math.pow(eS, 3.2)) * 0.92;
            s2 = rp.size * (1.25 - eS * 0.6) + 0.4;
          } else {
            /* 바람에 고요히 흩어지기 */
            var eD = clamp((e2 - holdEnd - rp.delay * 240) / 1500, 0, 1);
            px2 = rp.x + rp.vx * eD;
            py2 = rp.y - rp.vy * eD - 34 * eD * eD;
            a2 = (1 - eD) * 0.85;
            s2 = rp.size * (1 - eD * 0.45);
          }
          var twk2 = 0.9 + 0.1 * Math.sin(now / 180 + rp.tw);
          drawSprite(g, e2 > holdEnd && pub ? SPR_WHITE : SPR_WARM, px2, py2, s2 * 1.35, a2 * twk2);
        }
        if (pub && e2 > 5250) {
          var fl2 = clamp((e2 - 5250) / 440, 0, 1);
          drawSprite(g, SPR_WHITE, cx, cy, view.write.R * (0.35 + fl2 * 0.55), 0.42 * (1 - fl2) + 0.18);
        }
        if (e2 >= this.recvDur) {
          this.mode = 'idle';
          this.recvParts.length = 0;
          this.dirty = true;
        }
      }

      if (this.burstParts.length) {
        var t = (now - this.burstT0) / 1000;
        for (var b = 0; b < this.burstParts.length; b++) {
          var bp = this.burstParts[b];
          if (t > bp.max) continue;
          var life = t / bp.max;
          var bx = bp.x + bp.vx * t;
          var by = bp.y + bp.vy * t + 42 * t * t;
          drawSprite(g, SPR_WARM, bx, by, bp.size * (1.1 - life * 0.6), (1 - life) * 0.9);
        }
        if (t > 1.7) this.burstParts.length = 0;
      }
      g.globalAlpha = 1;
    }
  };

  /* ═══════════ 텍스트 줄바꿈 ═══════════ */
  function wrapText(ctx, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (par) {
      var words = par.split(/(\s+)/);
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (!w) continue;
        var test = line + w;
        if (ctx.measureText(test).width <= maxW) { line = test; continue; }
        if (line.trim()) { out.push(line.replace(/\s+$/, '')); line = ''; }
        var bare = w.replace(/^\s+/, '');
        if (!bare) continue;
        if (ctx.measureText(bare).width <= maxW) { line = bare; continue; }
        var cur = '';
        for (var c = 0; c < bare.length; c++) {
          var ch = bare.charAt(c);
          if (ctx.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ch; }
          else { cur += ch; }
        }
        line = cur;
      }
      out.push(line.replace(/\s+$/, ''));
    });
    return out;
  }

  /* ═══════════ 보관함 ═══════════ */
  function loadItems() {
    try {
      var raw = localStorage.getItem(STORE_ITEMS);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (x) { return x && typeof x.text === 'string' && x.text.trim(); }).slice(0, 200);
    } catch (e) { return []; }
  }
  function saveItems() {
    try { localStorage.setItem(STORE_ITEMS, JSON.stringify(S.items)); } catch (e) { /* 용량 초과 등 */ }
  }
  function updateBadge() {
    var n = S.items.length;
    boxCount.textContent = String(n);
    menuBoxCount.textContent = n ? n + '개' : '';
  }

  function renderBox() {
    var list = $('#boxList');
    list.innerHTML = '';
    $('#boxSub').textContent = S.items.length
      ? '이 기기에만 저장돼요 · ' + S.items.length + '개'
      : '이 기기에만 저장돼요';
    if (!S.items.length) {
      var empty = document.createElement('div');
      empty.className = 'box-empty';
      empty.innerHTML = '아직 각인한 순간이 없어요.<br>좋았던 순간을 <b>💎 황금 각인</b>으로 남겨 보세요.';
      list.appendChild(empty);
      return;
    }
    S.items.forEach(function (it) {
      var row = document.createElement('div');
      row.className = 'box-item';

      var open = document.createElement('button');
      open.type = 'button';
      open.className = 'box-open';
      var d = document.createElement('span');
      d.className = 'bi-date';
      d.textContent = it.date + ' 각인';
      var tx = document.createElement('span');
      tx.className = 'bi-text';
      tx.textContent = it.text;
      open.appendChild(d);
      open.appendChild(tx);
      open.addEventListener('click', function () {
        closeSheet('box');
        openCard(it, false);
        setMode('keep');
      });

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'bi-del';
      del.setAttribute('aria-label', '이 각인 삭제');
      del.textContent = '🗑';
      del.addEventListener('click', function () {
        S.items = S.items.filter(function (x) { return x.id !== it.id; });
        saveItems();
        updateBadge();
        renderBox();
        toast('보관함에서 지웠어요');
      });

      row.appendChild(open);
      row.appendChild(del);
      list.appendChild(row);
    });
  }

  /* ═══════════ 시트 열고 닫기 ═══════════ */
  var openSheets = {};
  function openSheet(name) {
    var wrap = name === 'box' ? $('#boxWrap') : (name === 'menu' ? $('#menuWrap') : $('#previewWrap'));
    if (!wrap) return;
    if (name === 'box') renderBox();
    wrap.hidden = false;
    openSheets[name] = true;
  }
  function closeSheet(name) {
    var wrap = name === 'box' ? $('#boxWrap') : (name === 'menu' ? $('#menuWrap') : $('#previewWrap'));
    if (!wrap) return;
    wrap.hidden = true;
    openSheets[name] = false;
    if (name === 'preview') {
      var img = $('#previewImg');
      if (img && img.dataset.url) { URL.revokeObjectURL(img.dataset.url); img.removeAttribute('src'); delete img.dataset.url; }
    }
  }
  function closeAllSheets() { Object.keys(openSheets).forEach(function (k) { if (openSheets[k]) closeSheet(k); }); }

  /* ═══════════ 화면 전환 ═══════════ */
  function setMode(m) {
    if (S.mode === m) return;
    S.mode = m;
    S.modeSince = performance.now();
    document.body.classList.toggle('mode-keep', m === 'keep');
    document.body.classList.toggle('mode-write', m === 'write');
    writeScreen.classList.toggle('is-on', m === 'write');
    keepScreen.classList.toggle('is-on', m === 'keep');
    writeScreen.setAttribute('aria-hidden', m !== 'write' ? 'true' : 'false');
    keepScreen.setAttribute('aria-hidden', m !== 'keep' ? 'true' : 'false');
  }

  function fitCardText() {
    var base = window.innerWidth >= 760 ? 30 : 28;
    /* 카드 높이 = 본문 + (별·괘선·날짜·여백 약 130px), 머리말·하단 버튼 자리까지 빼고 맞춘다 */
    var chrome = 356 + (S.shared ? 46 : 0);
    var avail = Math.max(120, window.innerHeight - chrome);
    var size = base;
    cardText.style.fontSize = size + 'px';
    while (size > 16 && cardText.getBoundingClientRect().height > avail) {
      size -= 1;
      cardText.style.fontSize = size + 'px';
    }
  }

  function openCard(item, shared) {
    S.current = item;
    S.shared = !!shared;
    cardText.textContent = item.text;
    cardDate.textContent = item.date + ' 각인됨';
    ownActions.hidden = !!shared;
    sharedActions.hidden = !shared;
    fromLine.hidden = !shared;
    fitCardText();
    keepMain.scrollTop = 0;
    goldCard.classList.remove('in', 'shine');
    void goldCard.offsetWidth;
    goldCard.classList.add('in');
    setTimeout(function () { goldCard.classList.add('shine'); }, 240);
  }

  /* ═══════════ 날려버리기 ═══════════ */
  var sinkTimers = [];
  function clearSinkTimers() { sinkTimers.forEach(clearTimeout); sinkTimers = []; }

  function doSink() {
    var text = note.value.trim();
    if (!text) { shakeCard(); return; }
    if (S.busy) return;
    S.busy = true;
    closeAllSheets();
    S.blown = text;
    AU.whoosh();
    writeScreen.classList.add('sinking');
    fx.startSink(text);

    sinkTimers.push(setTimeout(function () {
      note.value = '';
      syncCount();
      writeScreen.classList.remove('sinking');
      S.busy = false;
      try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('done'); } catch (e) { }
      if (S.mode === 'write') showDone();
    }, 3180));
  }

  /* ═══════════ 황금 각인 ═══════════ */
  function doKeep() {
    var text = note.value.trim();
    if (!text) { shakeCard(); return; }
    if (S.busy) return;
    S.busy = true;
    closeAllSheets();

    var item = { id: uid(), text: text, date: todayStr(), ts: Date.now() };
    try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('done'); } catch (e) { }
    S.items.unshift(item);
    if (S.items.length > 200) S.items.length = 200;
    saveItems();
    updateBadge();

    note.value = '';
    syncCount();

    AU.chime();
    AU.rise();
    setMode('keep');
    openCard(item, false);

    setTimeout(function () {
      var r = goldCard.getBoundingClientRect();
      if (r.width) fx.burst({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
    }, 760);

    setTimeout(function () { S.busy = false; }, 1000);
  }

  /* ═══════════ 새로 쓰기 ═══════════ */
  function goWrite() {
    closeAllSheets();
    hideRecv();
    hideDone();
    S.shared = false;
    S.current = null;
    S.blown = null;
    note.value = '';
    syncCount();
    setMode('write');
    if (location.search) {
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    }
    fx.stop();
    setTimeout(function () {
      try { note.focus({ preventScroll: true }); } catch (e) {}
    }, 80);
  }

  /* ═══════════ 공유 링크 ═══════════ */
  function shareURL(item) {
    return location.origin + location.pathname +
      '?k=' + encodeURIComponent(item.text) + '&d=' + encodeURIComponent(item.date);
  }
  function shareOrCopy() {
    if (!S.current) return;
    try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('share'); } catch (e) { }
    var url = shareURL(S.current);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        toast('공유 링크를 복사했어요 · 붙여넣어 보내세요');
      }, function () { fallbackCopy(url); });
    } else {
      fallbackCopy(url);
    }
  }
  function fallbackCopy(url, msg) {
    msg = msg || '공유 링크를 복사했어요 · 붙여넣어 보내세요';
    var ta = document.createElement('textarea');
    ta.value = url;
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    if (ok) { toast(msg); return; }
    if (navigator.share && window.BANBAN && BANBAN.mobile) {   /* PC에서는 OS 공유창 대신 링크 복사 */
      navigator.share({ title: '고민 블랙홀 × 황금 각인', text: '고민은 날려버리고, 좋은 순간은 각인하기', url: url })
        .catch(function () { toast('복사가 안 되면 주소창의 링크를 복사해 주세요'); });
      return;
    }
    toast('복사가 안 되면 주소창의 링크를 복사해 주세요');
  }

  /* ═══════════ 날려버리기 완료 · 공개/비공개 공유 ═══════════ */
  function paintBlowMode() {
    var priv = S.blowMode !== 'public';
    chipPrivate.classList.toggle('is-on', priv);
    chipPublic.classList.toggle('is-on', !priv);
    chipPrivate.setAttribute('aria-pressed', priv ? 'true' : 'false');
    chipPublic.setAttribute('aria-pressed', !priv ? 'true' : 'false');
    bdHint.textContent = priv
      ? '글 내용은 링크에 담기지 않아요'
      : '방금 적은 문장이 링크에 함께 담겨요';
  }

  function showDone() {
    S.blowMode = 'private';
    paintBlowMode();
    writeScreen.classList.add('is-done');
    document.body.classList.add('blow-done-on');
    blowDone.hidden = false;
    setTimeout(function () {
      try { shareBlowBtn.focus({ preventScroll: true }); } catch (e) {}
    }, 60);
  }
  function hideDone() {
    writeScreen.classList.remove('is-done');
    document.body.classList.remove('blow-done-on');
    blowDone.hidden = true;
  }

  function blowURL() {
    var base = location.origin + location.pathname + '?mode=blow';
    if (S.blowMode === 'public' && S.blown) base += '&b=' + encodeURIComponent(S.blown);
    return base;
  }

  function shareBlow() {
    try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('share'); } catch (e) { }
    var url = blowURL();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        toast('공유 링크를 복사했어요');
      }, function () { fallbackCopy(url, '공유 링크를 복사했어요'); });
    } else {
      fallbackCopy(url, '공유 링크를 복사했어요');
    }
  }

  /* ═══════════ 공유받은 날려버리기 ═══════════ */
  var recvTimers = [];
  function clearRecvTimers() { recvTimers.forEach(clearTimeout); recvTimers = []; }

  function fitRecvText() {
    var base = window.innerWidth >= 760 ? 29 : (window.innerHeight <= 720 ? 22 : 25);
    var max = Math.max(130, brStage.clientHeight - 26);
    var size = base;
    brText.style.fontSize = size + 'px';
    while (size > 15 && brText.getBoundingClientRect().height > max) {
      size -= 1;
      brText.style.fontSize = size + 'px';
    }
  }

  function startBlowRecv(rawText) {
    var text = rawText ? String(rawText).slice(0, 200) : '';
    S.recv = true;
    S.blown = text || null;
    S.blowMode = text ? 'public' : 'private';
    writeScreen.classList.add('is-recv');
    blowRecv.hidden = false;
    hideDone();
    setMode('write');
    playRecv();
  }

  function playRecv() {
    clearRecvTimers();
    var pub = S.blowMode === 'public';
    brText.classList.remove('on');
    brText.textContent = '';
    brText.style.fontSize = '';
    brFoot.classList.remove('on');
    brFoot.textContent = pub ? '‘' + S.blown + '’' : '';
    fx.startRecv(pub ? S.blown : '누군가 오늘의 고민 하나를\n바람에 날려 보냈어요 ✨', pub ? 'public' : 'private');
    if (pub) {
      /* 문장은 입자로 떠올랐다가 빨려 들어가고, 끝에 한 줄 남긴다 */
      recvTimers.push(setTimeout(function () {
        brText.textContent = '그 고민, 블랙홀이 대신 삼켜버렸어요 ✨';
        fitRecvText();
        brText.classList.add('on');
      }, 5350));
      recvTimers.push(setTimeout(function () {
        brFoot.classList.add('on');
      }, 5700));
    } else {
      recvTimers.push(setTimeout(function () {
        brFoot.textContent = '누군가 오늘의 고민 하나를 바람에 날려 보냈어요 ✨';
        brFoot.classList.add('on');
      }, 4800));
    }
  }

  function hideRecv() {
    clearRecvTimers();
    S.recv = false;
    writeScreen.classList.remove('is-recv');
    blowRecv.hidden = true;
    brText.classList.remove('on');
    brText.textContent = '';
    brFoot.classList.remove('on');
    brFoot.textContent = '';
    fx.stop();
  }
  /* ═══════════ 이미지 저장 (9:16 · 1080×1920) ═══════════ */
  function seeded(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function buildCardCanvas(item) {
    var CW = 1080, CH = 1920;
    var c = document.createElement('canvas');
    c.width = CW; c.height = CH;
    var g = c.getContext('2d');
    var rnd = seeded(0);
    var i;

    var bg = g.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#FFFDF6');
    bg.addColorStop(0.42, '#FBEFD6');
    bg.addColorStop(0.75, '#F2DFB8');
    bg.addColorStop(1, '#E9D09F');
    g.fillStyle = bg;
    g.fillRect(0, 0, CW, CH);

    var glow = g.createRadialGradient(CW / 2, 560, 0, CW / 2, 560, 820);
    glow.addColorStop(0, 'rgba(255,255,255,.92)');
    glow.addColorStop(0.55, 'rgba(255,250,232,.35)');
    glow.addColorStop(1, 'rgba(255,245,215,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, CW, CH);

    g.globalCompositeOperation = 'source-over';

    /* 바닥 물결 */
    for (i = 0; i < 16; i++) {
      var rx = 60 + i * 34;
      var ry = rx * 0.15;
      g.strokeStyle = 'rgba(184,138,62,' + (0.10 - i * 0.004).toFixed(3) + ')';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(CW / 2, 1700, rx, ry, 0, 0, TAU);
      g.stroke();
    }

    /* 솟는 나선 */
    for (i = 0; i < 620; i++) {
      var u = rnd();
      var y = 1730 - u * 1900;
      var taper = Math.sin(Math.PI * clamp(u, 0, 1));
      var amp = 190 * (0.5 + 0.75 * taper) * (0.7 + rnd() * 0.6);
      var x = CW / 2 + Math.sin(u * TAU * 2.05 + rnd() * TAU) * amp;
      var size = 2 + rnd() * 7 * (0.6 + taper);
      var alpha = (0.13 + rnd() * 0.55) * (0.25 + 0.85 * taper);
      drawSprite(g, rnd() > 0.5 ? SPR_INK : SPR_INK_SOFT, x, y, size, alpha);
    }
    /* 보케 */
    for (i = 0; i < 20; i++) {
      var bx = rnd() * CW, by = rnd() * CH, br = 8 + rnd() * 26;
      drawSprite(g, SPR_INK, bx, by, br * 2.4, 0.06 + rnd() * 0.10);
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;

    /* ── 카드 ── */
    var cardW = 900, padX = 78, padY = 66;
    var maxTextW = cardW - padX * 2;
    var fs = 82, lines = [], lineH = 0, textH = 0;
    while (fs >= 34) {
      g.font = '700 ' + fs + 'px ' + SERIF;
      lineH = Math.round(fs * 1.52);
      lines = wrapText(g, item.text, maxTextW);
      textH = lines.length * lineH;
      if (textH <= 640) break;
      fs -= 2;
    }
    var ruleH = 92, dateH = 62, sparkH = 74;
    var cardH = padY + sparkH + textH + ruleH + dateH + padY - 20;
    var cardX = (CW - cardW) / 2;
    var cardY = Math.max(300, 940 - cardH / 2);

    g.save();
    g.shadowColor = 'rgba(150,110,40,.26)';
    g.shadowBlur = 60;
    g.shadowOffsetY = 26;
    roundRect(g, cardX, cardY, cardW, cardH, 40);
    var cardGrad = g.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    cardGrad.addColorStop(0, '#FFFDF9');
    cardGrad.addColorStop(0.6, '#FCF4E4');
    cardGrad.addColorStop(1, '#F8EBD3');
    g.fillStyle = cardGrad;
    g.fill();
    g.restore();

    roundRect(g, cardX, cardY, cardW, cardH, 40);
    g.strokeStyle = '#C9A24B';
    g.lineWidth = 3;
    g.stroke();

    roundRect(g, cardX + 18, cardY + 18, cardW - 36, cardH - 36, 28);
    g.strokeStyle = 'rgba(201,162,75,.4)';
    g.lineWidth = 1.6;
    g.stroke();

    /* 별 */
    g.fillStyle = '#C9A24B';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '500 40px ' + SERIF;
    g.fillText('✦', CW / 2, cardY + padY + 6);

    /* 본문 */
    g.fillStyle = '#2B2117';
    g.font = '700 ' + fs + 'px ' + SERIF;
    var textTop = cardY + padY + sparkH + lineH * 0.5;
    for (i = 0; i < lines.length; i++) {
      g.fillText(lines[i], CW / 2, textTop + i * lineH);
    }

    /* 괘선 */
    var ruleY = cardY + padY + sparkH + textH + 32;
    var lineGrad = g.createLinearGradient(cardX + 120, 0, cardX + cardW - 120, 0);
    lineGrad.addColorStop(0, 'rgba(201,162,75,0)');
    lineGrad.addColorStop(0.5, 'rgba(201,162,75,.85)');
    lineGrad.addColorStop(1, 'rgba(201,162,75,0)');
    g.strokeStyle = lineGrad;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cardX + 120, ruleY);
    g.lineTo(cardX + cardW - 120, ruleY);
    g.stroke();
    g.fillStyle = '#C9A24B';
    g.beginPath();
    g.arc(CW / 2, ruleY, 4.5, 0, TAU);
    g.fill();

    /* 날짜 */
    g.fillStyle = '#8A7856';
    g.font = '600 44px ' + FONT;
    g.fillText(item.date + ' 각인됨', CW / 2, ruleY + 62);

    /* 푸터 */
    g.fillStyle = 'rgba(160,120,52,.78)';
    g.font = '800 32px ' + FONT;
    g.fillText('고민 블랙홀 × 황금 각인', CW / 2, CH - 92);
    g.fillStyle = 'rgba(160,120,52,.45)';
    g.font = '600 24px ' + FONT;
    g.fillText('banban.co.kr/apps/spiral-mind', CW / 2, CH - 52);

    return c;
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function savePng() {
    if (!S.current) return;
    var item = S.current;
    var canvas;
    try { canvas = buildCardCanvas(item); } catch (e) { toast('이미지를 만들지 못했어요'); return; }
    var fname = 'spiral-mind-' + item.date.replace(/\./g, '') + '.png';

    function deliver(blob) {
      var url = URL.createObjectURL(blob);
      if (isIOS) {
        showPreview(url);
        toast('이미지를 길게 눌러 저장해 주세요');
        return;
      }
      var a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 5000);
      toast('카드 이미지를 저장했어요');
    }

    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (blob) deliver(blob); else toast('이미지를 만들지 못했어요');
      }, 'image/png');
    } else {
      var a2 = document.createElement('a');
      a2.href = canvas.toDataURL('image/png');
      a2.download = fname;
      a2.click();
    }
  }

  function showPreview(url) {
    var img = $('#previewImg');
    if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
    img.dataset.url = url;
    img.src = url;
    openSheet('preview');
  }

  /* ═══════════ 입력 상태 ═══════════ */
  function syncCount() {
    var v = note.value;
    cnt.textContent = String(v.length);
    clearBtn.hidden = v.length === 0;
    note.style.height = 'auto';
    var target = Math.min(note.scrollHeight, window.innerHeight * 0.24);
    note.style.height = Math.max(92, target) + 'px';
  }

  /* ═══════════ 링크로 들어온 받는 사람 ═══════════ */
  function readLink() {
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { return false; }
    if (q.get('mode') === 'blow') {
      startBlowRecv(q.get('b'));
      return 'blow';
    }
    var k = q.get('k');
    if (!k) return false;
    var text = k.slice(0, 200);
    var d = q.get('d') || '';
    if (!/^\d{4}\.\d{2}\.\d{2}$/.test(d)) d = todayStr();
    openCard({ id: 'shared', text: text, date: d, ts: 0 }, true);
    setMode('keep');
    return 'keep';
  }

  /* ═══════════ 이벤트 연결 ═══════════ */
  function bind() {
    note.addEventListener('input', syncCount);
    clearBtn.addEventListener('click', function () {
      note.value = '';
      syncCount();
      note.focus({ preventScroll: true });
    });
    writeForm.addEventListener('submit', function (e) { e.preventDefault(); doSink(); });
    $('#keepBtn').addEventListener('click', doKeep);
    $('#backBtn').addEventListener('click', goWrite);
    $('#menuBtn').addEventListener('click', function () { openSheet('menu'); });
    $('#menuBtn2').addEventListener('click', function () { openSheet('menu'); });
    $('#boxBadge').addEventListener('click', function () { openSheet('box'); });
    $('#boxBtn').addEventListener('click', function () { openSheet('box'); });
    $('#menuBox').addEventListener('click', function () { closeSheet('menu'); openSheet('box'); });
    $('#menuWrite').addEventListener('click', function () { closeSheet('menu'); goWrite(); });
    $('#menuSound').addEventListener('click', function () {
      S.sound = !S.sound;
      AU.setOn(S.sound);
      try { localStorage.setItem(STORE_SOUND, S.sound ? '1' : '0'); } catch (e) {}
      paintSound();
      toast(S.sound ? '소리를 켰어요' : '소리를 껐어요');
    });
    $('#saveBtn').addEventListener('click', savePng);
    $('#saveBtn2').addEventListener('click', savePng);
    $('#linkBtn').addEventListener('click', shareOrCopy);
    $('#mineBtn').addEventListener('click', goWrite);

    chipPrivate.addEventListener('click', function () {
      S.blowMode = 'private';
      paintBlowMode();
    });
    chipPublic.addEventListener('click', function () {
      S.blowMode = 'public';
      paintBlowMode();
    });
    shareBlowBtn.addEventListener('click', shareBlow);
    newWriteBtn.addEventListener('click', goWrite);
    replayBtn.addEventListener('click', playRecv);
    joinBtn.addEventListener('click', goWrite);

    document.querySelectorAll('[data-close]').forEach(function (el) {
      el.addEventListener('click', function () { closeSheet(el.getAttribute('data-close')); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllSheets();
    });
    document.addEventListener('pointerdown', function once() {
      AU.kick();
      document.removeEventListener('pointerdown', once);
    }, { passive: true });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        resize();
        if (S.mode === 'keep' && S.current) fitCardText();
        if (S.recv) fitRecvText();
      }, 120);
    });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { resize(); if (S.current) fitCardText(); }, 300);
    });
  }

  function paintSound() {
    $('#soundIco').textContent = S.sound ? '🔊' : '🔇';
    $('#soundLabel').textContent = S.sound ? '소리 켜짐' : '소리 꺼짐';
  }

  /* ═══════════ 캔버스 크기·그리기 루프 ═══════════ */
  function resize() {
    var r = cvDark.getBoundingClientRect();
    var W = Math.max(1, r.width), H = Math.max(1, r.height);
    view.W = W; view.H = H;
    [cvDark, cvGold, cvFx].forEach(function (c) {
      var w = Math.round(W * DPR), h = Math.round(H * DPR);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      var g = c.getContext('2d');
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
    });
    view.write.cx = W / 2;
    view.write.cy = H * 0.40;
    view.write.R = Math.min(W * 0.56, H * 0.58, 340);
    dark.cacheW = 0;
    dark.core = null;
    if (S.busy) fx.clear();
  }

  var last = 0;
  var perf = { acc: 0, n: 0, level: 2 };
  /* 약한 기기에서도 60fps를 지키도록 입자 수를 한 단계씩 줄인다 */
  function degrade() {
    if (perf.level <= 0) return;
    perf.level--;
    var k = perf.level === 1 ? 0.74 : 0.55;
    var thin = function (arr) {
      for (var i = arr.length - 1; i >= 0; i--) { if (Math.random() > k) arr.splice(i, 1); }
    };
    thin(dark.dust);
    thin(dark.sparks);
    dark.cacheRot = -99;
  }
  function loop(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    var fading = now - S.modeSince < 1200;
    if (S.mode === 'write' || fading) dark.frame(dt);
    if (S.mode === 'keep' || fading) gold.frame(dt);
    fx.frame(dt, now);

    if (now > 3200) {
      perf.acc += dt; perf.n++;
      if (perf.n >= 100) {
        var avg = perf.acc / perf.n;
        if (avg > 0.0205 && perf.level > 0 && S.mode === 'write' && !S.busy) {
          degrade();
          perf.acc = 0; perf.n = 0;
        } else { perf.acc = 0; perf.n = 0; }
      }
    }
    requestAnimationFrame(loop);
  }

  /* ═══════════ 시작 ═══════════ */
  function start() {
    document.documentElement.setAttribute('data-ver', 'feather-1');
    try {
      var sv = localStorage.getItem(STORE_SOUND);
      S.sound = sv === null ? true : sv === '1';
    } catch (e) { S.sound = true; }
    AU.setOn(S.sound);
    paintSound();

    S.items = loadItems();
    updateBadge();
    syncCount();

    dark.init();
    gold.init();
    fx.init();
    resize();
    bind();

    S.modeSince = performance.now();
    var shared = readLink();
    if (shared === 'keep') setMode('keep');
    else setMode('write');

    requestAnimationFrame(function (t) { last = t; requestAnimationFrame(loop); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
