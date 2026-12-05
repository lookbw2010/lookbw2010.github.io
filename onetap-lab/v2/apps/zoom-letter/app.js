(function () {
'use strict';

/* ════════════ 유틸 ════════════ */
var $ = function (s, r) { return (r || document).querySelector(s); };
var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
var smooth = function (e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function strip(s, max) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max || 2000);
}
function stripMulti(s, max) {
  return String(s == null ? '' : s)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max || 200);
}

var DEFAULT_MINE = '오늘 하루도 고마웠어요.\n이 편지가 닿는 곳에 작은 빛이 있기를.';
var DEFAULT_GUEST = '누군가 당신에게 마음을 보냈어요.\n이 편지가 닿는 곳에 작은 빛이 있기를.';

/* ════════════ 상태 ════════════ */
var state = {
  message: '',
  from: '',
  url: '',
  linkLabel: '',
  arrive: 0,
  justBuilt: false,
  isSharedView: false,
  liked: false
};
var soundOn = true;
var sheetReply = false;

/* ════════════ DOM ════════════ */
var canvas = $('#scene');
var ctx = canvas.getContext('2d', { alpha: false });
var dom = {
  startHint: $('#startHint'),
  gaugeFill: $('#gaugeFill'),
  gaugeDot: $('#gaugeDot'),
  gaugePct: $('#gaugePct'),
  cta: $('#zoomCta'),
  ctaText: $('#ctaText'),
  bottomNote: $('#bottomNote'),
  letterWrap: $('#letterWrap'),
  lMsg: $('#lMsg'),
  lFrom: $('#lFrom'),
  lLink: $('#lLink'),
  lLinkTxt: $('#lLinkTxt'),
  lArrive: $('#lArrive'),
  viralBtn: $('#viralBtn'),
  likeBtn: $('#likeBtn'),
  sheet: $('#sheet'),
  scrim: $('#scrim'),
  msgInput: $('#msgInput'),
  fromInput: $('#fromInput'),
  urlInput: $('#urlInput'),
  ltInput: $('#ltInput'),
  msgClear: $('#msgClear'),
  fromClear: $('#fromClear'),
  urlClear: $('#urlClear'),
  ltClear: $('#ltClear'),
  msgCount: $('#msgCount'),
  fieldLt: $('#fieldLt'),
  urlError: $('#urlError'),
  applyBtn: $('#applyBtn'),
  sheetTitle: $('#sheetTitle'),
  sheetSub: $('#sheetSub'),
  toast: $('#toast'),
  live: $('#live'),
  soundBtn: $('#soundBtn'),
  letterCard: $('#letterCard')
};

/* ════════════ 스프라이트 ════════════ */
function makeDot(inner, mid, size) {
  var s = size || 64;
  var c = document.createElement('canvas');
  c.width = c.height = s;
  var g = c.getContext('2d');
  var rg = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.14, inner);
  rg.addColorStop(0.42, mid);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, s, s);
  return c;
}
var SP = {
  gold: makeDot('rgba(255,226,168,1)', 'rgba(246,181,92,.42)'),
  warm: makeDot('rgba(255,240,214,1)', 'rgba(240,150,70,.30)'),
  ice: makeDot('rgba(226,239,255,1)', 'rgba(150,180,235,.34)'),
  glow: makeDot('rgba(255,232,186,.95)', 'rgba(246,170,80,.22)', 128)
};

/* ════════════ 비밀 정원 (한 번만 그려 두고 확대) ════════════ */
var GARDEN = (function () {
  var S = 1024, K = S / 200;           // 로컬 단위 -100..100
  var c = document.createElement('canvas');
  c.width = c.height = S;
  var g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  g.scale(K, K);
  var rnd = mulberry32(20261130);

  function circlePath(cx, cy, r) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); }

  /* 1. 배경 */
  var bg = g.createRadialGradient(0, -6, 4, 0, 4, 104);
  bg.addColorStop(0, '#7C5F26');
  bg.addColorStop(0.3, '#4F441C');
  bg.addColorStop(0.62, '#2B3316');
  bg.addColorStop(1, '#111708');
  g.fillStyle = bg;
  g.fillRect(-100, -100, 200, 200);

  /* 2. 땅 */
  var gr = g.createLinearGradient(0, 6, 0, 104);
  gr.addColorStop(0, 'rgba(76,90,40,0)');
  gr.addColorStop(0.16, 'rgba(76,90,40,.62)');
  gr.addColorStop(0.3, '#4C5A28');
  gr.addColorStop(0.6, '#33401F');
  gr.addColorStop(1, '#161F0E');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(-100, 34);
  g.bezierCurveTo(-62, 14, 62, 14, 100, 34);
  g.lineTo(100, 100); g.lineTo(-100, 100);
  g.closePath(); g.fill();

  /* 3. 풀잎 */
  for (var i = 0; i < 760; i++) {
    var a = rnd() * Math.PI * 2, rr = 18 + Math.pow(rnd(), 0.7) * 82;
    var x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.94;
    if (y < 16) continue;
    var h = 2.2 + rnd() * 8.5;
    var lean = (rnd() - 0.5) * 5;
    g.strokeStyle = 'rgba(' + (52 + 46 * rnd() | 0) + ',' + (66 + 52 * rnd() | 0) + ',' + (26 + 26 * rnd() | 0) + ',' + (0.28 + rnd() * 0.5).toFixed(2) + ')';
    g.lineWidth = 0.55 + rnd() * 0.9;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + lean * 0.4, y - h * 0.6, x + lean, y - h);
    g.stroke();
  }

  /* 4. 카드 뒤의 따뜻한 빛 */
  var coreGlow = g.createRadialGradient(0, -2, 2, 0, -2, 62);
  coreGlow.addColorStop(0, 'rgba(255,226,170,.42)');
  coreGlow.addColorStop(0.45, 'rgba(246,190,110,.16)');
  coreGlow.addColorStop(1, 'rgba(246,190,110,0)');
  g.fillStyle = coreGlow;
  g.beginPath(); g.arc(0, -2, 62, 0, Math.PI * 2); g.fill();

  /* 4-1. 가운데로 이어지는 빛 + 돌길 */
  var pathGlow = g.createRadialGradient(0, 34, 2, 0, 34, 62);
  pathGlow.addColorStop(0, 'rgba(255,214,150,.34)');
  pathGlow.addColorStop(0.5, 'rgba(220,160,80,.14)');
  pathGlow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = pathGlow;
  g.fillRect(-100, -30, 200, 140);

  /* 빛의 길 — 작은 발광 조약돌 */
  for (var s = 0; s < 22; s++) {
    var t2 = Math.pow(s / 21, 0.8);
    var yy = 102 - t2 * 52;
    var xx = Math.sin(t2 * 6.2) * (9 - t2 * 4) + (rnd() - 0.5) * 4;
    var rr2 = 1.1 + (1 - t2) * 2.2 + rnd() * 0.8;
    var pg2 = g.createRadialGradient(xx, yy, 0, xx, yy, rr2 * 2.6);
    pg2.addColorStop(0, 'rgba(255,244,214,' + (0.5 - t2 * 0.18).toFixed(2) + ')');
    pg2.addColorStop(0.45, 'rgba(246,198,124,' + (0.22 - t2 * 0.08).toFixed(2) + ')');
    pg2.addColorStop(1, 'rgba(246,198,124,0)');
    g.fillStyle = pg2;
    g.beginPath(); g.arc(xx, yy, rr2 * 2.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,248,228,' + (0.55 - t2 * 0.2).toFixed(2) + ')';
    g.beginPath(); g.ellipse(xx, yy, rr2, rr2 * 0.55, 0, 0, Math.PI * 2); g.fill();
  }

  /* 5. 이끼 덩어리 · 가장자리 */
  for (var m = 0; m < 130; m++) {
    var am = rnd() * Math.PI * 2, rm = 74 + rnd() * 26;
    var mx = Math.cos(am) * rm, my = Math.sin(am) * rm;
    g.fillStyle = 'rgba(' + (44 + 34 * rnd() | 0) + ',' + (60 + 40 * rnd() | 0) + ',' + (28 + 22 * rnd() | 0) + ',' + (0.2 + rnd() * 0.35).toFixed(2) + ')';
    g.beginPath();
    g.ellipse(mx, my, 2 + rnd() * 6, 1.4 + rnd() * 4, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }

  /* 6. 꽃 */
  var PAIRS = [
    ['#F8F1DC', '#EFC25E'], ['#F8F1DC', '#EFC25E'],
    ['#F3A9BE', '#F6D07C'], ['#F3A9BE', '#F6D07C'],
    ['#D9B7EA', '#F2CB74'], ['#F7C6A2', '#F5D276']
  ];
  function flower(x, y, r, petal, core, n, rot) {
    g.save();
    g.translate(x, y);
    var fg = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.3);
    fg.addColorStop(0, 'rgba(255,230,175,.26)');
    fg.addColorStop(0.55, 'rgba(255,214,140,.10)');
    fg.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = fg;
    g.beginPath(); g.arc(0, 0, r * 2.3, 0, Math.PI * 2); g.fill();
    g.rotate(rot);
    g.strokeStyle = 'rgba(58,74,32,.85)';
    g.lineWidth = Math.max(0.7, r * 0.11);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.22, r * 0.9, -r * 0.1, r * 1.7); g.stroke();
    for (var p = 0; p < n; p++) {
      g.save();
      g.rotate((p / n) * Math.PI * 2);
      var pg = g.createLinearGradient(0, 0, 0, -r);
      pg.addColorStop(0, petal);
      pg.addColorStop(1, 'rgba(255,255,255,.98)');
      g.fillStyle = pg;
      g.globalAlpha = 1;
      g.beginPath();
      g.ellipse(0, -r * 0.58, r * 0.23, r * 0.52, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(132,104,60,.16)';
      g.lineWidth = Math.max(0.25, r * 0.02);
      g.stroke();
      g.restore();
    }
    var cg = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.34);
    cg.addColorStop(0, '#FFE9A8');
    cg.addColorStop(1, core);
    g.fillStyle = cg;
    circlePath(0, 0, r * 0.32); g.fill();
    g.restore();
  }
  var FL = [
    [-62, 40, 9.5], [-40, 66, 8], [-14, 78, 7], [18, 80, 8.6], [46, 68, 7.6],
    [68, 44, 9], [80, 16, 7.4], [-80, 16, 7], [-74, 4, 6], [72, -6, 6.4],
    [-56, -18, 6], [56, -22, 6.2], [-30, 52, 6.4], [34, 54, 6.8],
    [-88, 34, 5.6], [88, 30, 5.4], [-6, 88, 6], [8, 40, 4.6]
  ];
  FL.forEach(function (f, idx) {
    var pair = PAIRS[idx % PAIRS.length];
    flower(f[0], f[1], f[2], pair[0], pair[1], 7 + (idx % 3), rnd() * 3);
  });
  /* 작은 봉오리 */
  for (var b = 0; b < 26; b++) {
    var ab = rnd() * Math.PI * 2, rb = 30 + rnd() * 62;
    var bx = Math.cos(ab) * rb, by = Math.sin(ab) * rb * 0.9 + 14;
    if (by < 20) continue;
    g.fillStyle = 'rgba(' + (232 + 18 * rnd() | 0) + ',' + (170 + 50 * rnd() | 0) + ',' + (150 + 40 * rnd() | 0) + ',.8)';
    g.beginPath(); g.arc(bx, by, 0.9 + rnd() * 1.6, 0, Math.PI * 2); g.fill();
  }

  /* 7. 등불 */
  (function lantern() {
    var lx = 64, ly = 16;
    var lg = g.createRadialGradient(lx, ly, 0, lx, ly, 30);
    lg.addColorStop(0, 'rgba(255,228,166,.62)');
    lg.addColorStop(0.3, 'rgba(246,178,86,.26)');
    lg.addColorStop(1, 'rgba(246,178,86,0)');
    g.fillStyle = lg;
    g.fillRect(lx - 34, ly - 34, 68, 68);
    /* 기둥 */
    g.fillStyle = 'rgba(52,46,32,.92)';
    g.fillRect(lx - 0.7, ly + 6, 1.4, 16);
    /* 등 머리 */
    var cg2 = g.createLinearGradient(lx, ly - 6, lx, ly + 6);
    cg2.addColorStop(0, '#FFEEC4');
    cg2.addColorStop(0.55, '#FBC46E');
    cg2.addColorStop(1, '#E08B33');
    g.fillStyle = cg2;
    g.beginPath();
    g.roundRect ? g.roundRect(lx - 4.6, ly - 5.2, 9.2, 10.6, 2.4) : g.rect(lx - 4.6, ly - 5.2, 9.2, 10.6);
    g.fill();
    g.strokeStyle = 'rgba(78,56,26,.85)';
    g.lineWidth = 0.8;
    g.stroke();
    /* 위 뚜껑 */
    g.fillStyle = 'rgba(64,54,34,.95)';
    g.beginPath(); g.ellipse(lx, ly - 5.6, 5.4, 1.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath(); g.arc(lx - 1.4, ly - 0.6, 1.2, 0, Math.PI * 2); g.fill();
  })();

  /* 8. 테두리로 갈수록 어두워지게 */
  var vg = g.createRadialGradient(0, 0, 40, 0, 0, 100);
  vg.addColorStop(0, 'rgba(8,10,6,0)');
  vg.addColorStop(0.66, 'rgba(8,10,6,.22)');
  vg.addColorStop(0.88, 'rgba(6,7,5,.72)');
  vg.addColorStop(1, 'rgba(4,5,4,1)');
  g.fillStyle = vg;
  g.beginPath(); g.arc(0, 0, 100, 0, Math.PI * 2); g.fill();

  return c;
})();

/* ════════════ 화면 크기 ════════════ */
var W = 0, H = 0, DPR = 1, CX = 0, CY = 0, U = 300, MAXR = 900;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  CX = W / 2; CY = H / 2;
  U = Math.min(W, H) / 2;
  MAXR = Math.hypot(W, H) * 0.58;
}
window.addEventListener('resize', resize, { passive: true });
window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

/* ════════════ 장면 데이터 ════════════ */
var FLOW = 8;
var rnd = mulberry32(770131);
var stars = [], rings = [], planets = [], flies = [];

function buildScene() {
  stars = []; rings = []; planets = []; flies = [];
  var N = 340;
  for (var i = 0; i < N; i++) {
    stars.push({
      b: 0.5 + (i / N) * 7.35 + rnd() * 0.12,
      a: rnd() * Math.PI * 2,
      sp: 2 + rnd() * 2.6,
      ax: 0.9 + rnd() * 0.16,
      tw: rnd() * 6.28,
      tws: 0.6 + rnd() * 1.8,
      k: rnd() < 0.72 ? 0 : (rnd() < 0.55 ? 1 : 2),
      al: 0.35 + rnd() * 0.55
    });
  }
  var R = 7;
  for (var j = 0; j < R; j++) {
    var dots = [];
    var n = 38 + (j % 3) * 10;
    for (var d = 0; d < n; d++) {
      dots.push({ a: rnd() * Math.PI * 2, k: 0.84 + rnd() * 0.32, s: 0.5 + rnd() * 1.7, al: 0.3 + rnd() * 0.6 });
    }
    rings.push({ b: 0.9 + (j / R) * 6.7, dots: dots });
  }
  planets = [
    { b: 1.75, a: Math.PI * 0.80, r0: 7.4, kind: 'saturn', tint: '#E9C894' },
    { b: 2.75, a: Math.PI * 1.20, r0: 6.2, kind: 'rock', tint: '#9FAABE' },
    { b: 3.85, a: Math.PI * 0.66, r0: 8.2, kind: 'gas', tint: '#D6A97A' },
    { b: 4.95, a: Math.PI * 1.34, r0: 5.2, kind: 'moon', tint: '#CBd3DE' }
  ];
  for (var f = 0; f < 26; f++) {
    var aa = rnd() * Math.PI * 2;
    var rr = 16 + Math.pow(rnd(), 0.65) * 76;
    flies.push({
      x: Math.cos(aa) * rr,
      y: Math.sin(aa) * rr * 0.92,
      ph: rnd() * 6.28, sp: 0.4 + rnd() * 0.8,
      sz: 1.6 + rnd() * 2.6, amp: 1.5 + rnd() * 3
    });
  }
}
buildScene();

/* ════════════ 뷰 상태 ════════════ */
var view = {
  p: 0, pt: 0,
  revealed: false,
  openT: 0,
  holding: false,
  likeT: -99,
  flash: 0,
  lastP: 0
};

/* ════════════ 그리기 ════════════ */
var lastGauge = -1;

function drawStar(sp, x, y, size, alpha) {
  if (alpha <= 0.004 || size <= 0.4) return;
  ctx.globalAlpha = alpha > 1 ? 1 : alpha;
  ctx.drawImage(sp, x - size / 2, y - size / 2, size, size);
}

function roundRect(c, x, y, w, h, r) {
  var rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

function drawCard(t, openT, R) {
  var pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
  var sc = 1 + 0.3 * easeOut(openT);
  /* 화면 기준 크기: 모바일에서 화면의 약 60%, 넓은 화면에서는 320px 상한 */
  var cw = Math.min(R * 0.8, 380);
  var w = cw;
  var h = w * 1.27;
  var fs = w * 0.2;

  ctx.save();
  ctx.translate(0, -h * 0.06);
  ctx.scale(sc, sc);

  /* 빛무리 */
  var gl = ctx.createRadialGradient(0, 0, w * 0.05, 0, 0, w * 1.15);
  gl.addColorStop(0, 'rgba(255,223,164,' + (0.32 + pulse * 0.09) + ')');
  gl.addColorStop(0.42, 'rgba(246,178,86,' + (0.12 + pulse * 0.04) + ')');
  gl.addColorStop(1, 'rgba(246,178,86,0)');
  ctx.fillStyle = gl;
  ctx.beginPath(); ctx.arc(0, 0, w * 1.15, 0, Math.PI * 2); ctx.fill();

  /* 그림자 */
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.75)';
  ctx.shadowBlur = w * 0.22;
  ctx.shadowOffsetY = w * 0.09;
  var cg = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  cg.addColorStop(0, '#FFFCF2');
  cg.addColorStop(0.48, '#FAEEDA');
  cg.addColorStop(1, '#EBD3AA');
  ctx.fillStyle = cg;
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.075);
  ctx.fill();
  ctx.restore();

  /* 테두리 */
  ctx.strokeStyle = 'rgba(246,197,106,.9)';
  ctx.lineWidth = Math.max(0.5, w * 0.012);
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.075);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(198,156,86,.34)';
  ctx.lineWidth = Math.max(0.35, w * 0.007);
  roundRect(ctx, -w / 2 + w * 0.045, -h / 2 + w * 0.045, w - w * 0.09, h - w * 0.09, w * 0.05);
  ctx.stroke();

  /* 접힌 카드 느낌의 세로 결 */
  var sg = ctx.createLinearGradient(-w / 2, 0, -w / 2 + w * 0.2, 0);
  sg.addColorStop(0, 'rgba(196,158,98,.2)');
  sg.addColorStop(1, 'rgba(196,158,98,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(-w / 2 + w * 0.03, -h / 2 + w * 0.045, w * 0.18, h - w * 0.09);

  /* FOR YOU */
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#C08F3E';
  if ('letterSpacing' in ctx) ctx.letterSpacing = (fs * 0.17).toFixed(1) + 'px';
  ctx.font = '700 ' + fs.toFixed(1) + 'px Georgia, "Times New Roman", serif';
  ctx.fillText('FOR', fs * 0.09, -h * 0.155);
  ctx.fillText('YOU', fs * 0.09, h * 0.05);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  /* 하트 */
  var hy = h * 0.3, hs = w * 0.055;
  ctx.fillStyle = 'rgba(214,158,66,.92)';
  ctx.beginPath();
  ctx.moveTo(0, hy + hs * 0.9);
  ctx.bezierCurveTo(-hs * 1.7, hy - hs * 0.3, -hs * 0.9, hy - hs * 1.5, 0, hy - hs * 0.45);
  ctx.bezierCurveTo(hs * 0.9, hy - hs * 1.5, hs * 1.7, hy - hs * 0.3, 0, hy + hs * 0.9);
  ctx.fill();

  ctx.restore();
}

function drawPlanet(p, L, t) {
  var r = p.r0 * Math.exp(1.55 * (L - p.b));
  if (r < 6 || r > MAXR * 1.4) return;
  var x = Math.cos(p.a) * r * 1.18;
  var y = Math.sin(p.a) * r * 0.74;
  if (Math.abs(x) > W * 0.95 || Math.abs(y) > H * 0.95) return;
  var size = clamp(r * 0.15, 3, 150);
  var inA = smooth(0, 0.5, L - p.b);
  var outA = 1 - smooth(MAXR * 1.0, MAXR * 1.4, r);
  var al = inA * outA;
  if (al <= 0.01) return;

  ctx.save();
  ctx.translate(CX + x, CY + y);
  ctx.globalAlpha = al;

  /* 뒤쪽 후광 */
  var hg = ctx.createRadialGradient(0, 0, size * 0.6, 0, 0, size * 2.4);
  hg.addColorStop(0, 'rgba(255,220,170,.18)');
  hg.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, 0, size * 2.4, 0, Math.PI * 2); ctx.fill();

  if (p.kind === 'saturn') {
    ctx.save();
    ctx.rotate(-0.42 + Math.sin(t * 0.25) * 0.02);
    ctx.strokeStyle = 'rgba(240,208,158,.72)';
    ctx.lineWidth = Math.max(0.7, size * 0.14);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 1.75, size * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200,166,118,.45)';
    ctx.lineWidth = Math.max(0.5, size * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 2.05, size * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  var bg = ctx.createRadialGradient(-size * 0.35, -size * 0.35, size * 0.1, 0, 0, size);
  bg.addColorStop(0, '#FFF3DC');
  bg.addColorStop(0.35, p.tint);
  bg.addColorStop(0.85, 'rgba(58,44,32,.95)');
  bg.addColorStop(1, 'rgba(16,12,10,.98)');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();

  /* 줄무늬(가스형) */
  if (p.kind === 'gas' && size > 10) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.clip();
    ctx.globalAlpha = al * 0.28;
    ctx.fillStyle = '#7A4E2C';
    for (var b2 = -2; b2 <= 2; b2++) {
      ctx.beginPath();
      ctx.ellipse(0, b2 * size * 0.4, size * 1.05, size * 0.13, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* 달 */
  if (p.kind === 'moon' && size > 8) {
    ctx.globalAlpha = al * 0.9;
    ctx.fillStyle = 'rgba(196,204,216,.85)';
    ctx.beginPath(); ctx.arc(size * 1.5, -size * 0.5, size * 0.28, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function render(t, dt) {
  var p = view.p;
  var L = p * FLOW;
  var intro = smooth(0.004, 0.085, p);
  var g = smooth(0.54, 0.96, p);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#05040A';
  ctx.fillRect(0, 0, W, H);

  /* 아주 옅은 성운 */
  var neb = ctx.createRadialGradient(CX - U * 0.25, CY - U * 0.2, 0, CX - U * 0.25, CY - U * 0.2, U * 1.5);
  neb.addColorStop(0, 'rgba(92,64,28,.16)');
  neb.addColorStop(0.55, 'rgba(48,38,30,.07)');
  neb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, W, H);
  var neb2 = ctx.createRadialGradient(CX + U * 0.55, CY + U * 0.5, 0, CX + U * 0.55, CY + U * 0.5, U * 1.2);
  neb2.addColorStop(0, 'rgba(38,50,74,.13)');
  neb2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, W, H);

  /* ── 별빛 터널 고리 ── */
  var i, s, rr, ang, x, y, sz, al, k;
  if (intro > 0) {
    for (i = 0; i < rings.length; i++) {
      var ring = rings[i];
      var dr = L - ring.b;
      if (dr < 0) continue;
      rr = U * 0.085 * Math.exp(1.5 * dr);
      if (rr > MAXR * 1.05) continue;
      var rin = smooth(0, 0.45, dr);
      var rout = 1 - smooth(MAXR * 0.72, MAXR * 1.05, rr);
      var ral = rin * rout * intro * 0.9;
      if (ral <= 0.01) continue;
      /* 터널 벽의 옅은 먼지 띠 */
      ctx.globalAlpha = 1;
      for (var band = 0; band < 2; band++) {
        var brad = rr * (0.965 + band * 0.07);
        ctx.strokeStyle = 'rgba(246,190,116,' + (ral * (band ? 0.07 : 0.11)).toFixed(3) + ')';
        ctx.lineWidth = Math.max(1.5, rr * 0.035);
        ctx.beginPath();
        ctx.arc(CX, CY, brad, 0, Math.PI * 2);
        ctx.stroke();
      }
      var spin = 0.22 * dr;
      for (k = 0; k < ring.dots.length; k++) {
        var d = ring.dots[k];
        ang = d.a + spin;
        var rad = rr * d.k;
        x = CX + Math.cos(ang) * rad;
        y = CY + Math.sin(ang) * rad * 0.96;
        sz = clamp(1.1 + d.s * 1.5, 1.1, 4.5);
        drawStar(SP.gold, x, y, sz * 2.6, ral * d.al);
      }
    }
  }

  /* ── 행성 ── */
  if (intro > 0) {
    for (i = 0; i < planets.length; i++) drawPlanet(planets[i], L, t);
  }

  /* ── 별 입자 ── */
  if (intro > 0) {
    for (i = 0; i < stars.length; i++) {
      s = stars[i];
      var d2 = L - s.b;
      if (d2 < 0) continue;
      rr = s.sp * Math.exp(1.55 * d2);
      if (rr > MAXR) continue;
      var ain = smooth(0, 0.32, d2);
      var aout = 1 - smooth(MAXR * 0.82, MAXR, rr);
      var a = ain * aout * s.al * intro * (0.62 + 0.38 * Math.sin(t * s.tws + s.tw));
      if (a <= 0.01) continue;
      ang = s.a + 0.34 * d2;
      x = CX + Math.cos(ang) * rr * s.ax;
      y = CY + Math.sin(ang) * rr * 0.94;
      sz = clamp(1.4 + rr * 0.032, 1.4, 26);
      drawStar(s.k === 0 ? SP.gold : s.k === 1 ? SP.warm : SP.ice, x, y, sz, a);
    }
  }

  /* ── 터널 끝의 빛 ── */
  var lightR = U * (0.16 + 1.15 * g) + U * 0.05 * smooth(0.1, 0.6, p);
  var lightA = smooth(0.12, 0.95, p) * 0.55;
  if (lightA > 0.01) {
    var lg = ctx.createRadialGradient(CX, CY, 0, CX, CY, lightR);
    lg.addColorStop(0, 'rgba(255,226,170,' + Math.min(0.7, lightA) + ')');
    lg.addColorStop(0.35, 'rgba(246,186,104,' + (lightA * 0.4) + ')');
    lg.addColorStop(1, 'rgba(246,170,80,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(CX, CY, lightR, 0, Math.PI * 2); ctx.fill();
  }

  /* ── 비밀 정원 ── */
  if (g > 0.001) {
    var R = U * (0.03 + 1.55 * Math.pow(g, 2.0));
    /* 정원 입구에서 새어 나오는 빛 */
    var rim = ctx.createRadialGradient(CX, CY, R * 0.78, CX, CY, R * 1.3);
    rim.addColorStop(0, 'rgba(255,206,138,0)');
    rim.addColorStop(0.32, 'rgba(255,206,138,' + (0.16 * Math.min(1, g * 2)).toFixed(3) + ')');
    rim.addColorStop(1, 'rgba(255,180,96,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = rim;
    ctx.beginPath(); ctx.arc(CX, CY, R * 1.32, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(CX, CY);
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.clip();
    var s2 = (R * 2) / 200;
    ctx.drawImage(GARDEN, -100 * s2, -100 * s2, 200 * s2, 200 * s2);

    /* 반딧불이 */
    var likeBoost = view.liked ? clamp(1 - (t - view.likeT) / 3.2, 0, 1) : 0;
    for (i = 0; i < flies.length; i++) {
      var fl = flies[i];
      var fx = fl.x + Math.sin(t * fl.sp + fl.ph) * fl.amp;
      var fy = fl.y + Math.cos(t * fl.sp * 0.8 + fl.ph * 1.7) * fl.amp * 0.8;
      var tw2 = 0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(t * (0.9 + fl.sp) + fl.ph)), 2);
      var fs = (5 + fl.sz * 2.6) * (1 + likeBoost * 0.7);
      drawStar(SP.glow, fx * s2, fy * s2, fs * s2, (0.34 + 0.4 * tw2) * Math.min(1, g * 3) );
      if (likeBoost > 0.02) {
        drawStar(SP.warm, fx * s2, fy * s2, fs * s2 * 2.1, 0.28 * likeBoost * tw2);
      }
    }

    ctx.globalAlpha = 1;
    drawCard(t, view.openT, R);
    ctx.restore();
  }

  /* ── 씨앗 점 ── */
  var seedA = 1 - smooth(0.015, 0.14, p);
  if (seedA > 0.01) {
    var pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    ctx.globalAlpha = 1;
    var halo = ctx.createRadialGradient(CX, CY, 0, CX, CY, 34 + pulse * 8);
    halo.addColorStop(0, 'rgba(255,231,181,' + (0.5 * seedA) + ')');
    halo.addColorStop(0.3, 'rgba(246,186,96,' + (0.16 * seedA) + ')');
    halo.addColorStop(1, 'rgba(246,186,96,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(CX, CY, 42, 0, Math.PI * 2); ctx.fill();
    drawStar(SP.gold, CX, CY, 12 + pulse * 3, seedA);
    drawStar(SP.warm, CX, CY, 3.4 + pulse * 0.8, seedA);
  }

  /* ── 펼쳐질 때의 빛 번짐 ── */
  if (view.flash > 0.005) {
    var fg = ctx.createRadialGradient(CX, CY, 0, CX, CY, Math.max(W, H) * 0.7);
    fg.addColorStop(0, 'rgba(255,240,206,' + (0.55 * view.flash) + ')');
    fg.addColorStop(0.35, 'rgba(255,216,150,' + (0.22 * view.flash) + ')');
    fg.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.globalAlpha = 1;

  /* 게이지 */
  var pct = Math.round(p * 100);
  if (pct !== lastGauge) {
    lastGauge = pct;
    dom.gaugePct.textContent = pct + '%';
    dom.gaugeFill.style.height = pct + '%';
    dom.gaugeDot.style.bottom = pct + '%';
  }
  dom.startHint.classList.toggle('gone', p > 0.06);
}

/* ════════════ 루프 ════════════ */
var lastT = 0;
function loop(now) {
  var t = now / 1000;
  var dt = lastT ? Math.min(0.05, t - lastT) : 0.016;
  lastT = t;

  if (view.holding) view.pt = clamp(view.pt + dt * 0.34, 0, 1);
  var ease = 1 - Math.pow(0.0016, dt);
  view.p += (view.pt - view.p) * ease;
  if (Math.abs(view.pt - view.p) < 0.0004) view.p = view.pt;

  if (view.revealed && view.openT < 1) view.openT = Math.min(1, view.openT + dt * 2.4);
  if (view.flash > 0) view.flash = Math.max(0, view.flash - dt * 1.8);

  /* 끝까지 확대하면 저절로 펼쳐진다 */
  if (!view.revealed && view.pt > 0.995 && view.p > 0.982) openLetter();

  render(t, dt);

  if (soundOn && ac && filter) {
    filter.frequency.setTargetAtTime(420 + 1700 * view.p, ac.currentTime, 0.4);
  }
  requestAnimationFrame(loop);
}

/* ════════════ 오디오 ════════════ */
var ac = null, master = null, filter = null, swell = null, audioReady = false;
function initAudio() {
  if (audioReady) return;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ac = new AC(); } catch (e) { return; }
  audioReady = true;
  master = ac.createGain();
  master.gain.value = 0.0001;
  master.connect(ac.destination);
  swell = ac.createGain();
  swell.gain.value = 0.8;
  swell.connect(master);
  filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  filter.Q.value = 0.5;
  filter.connect(swell);

  [146.83, 220, 293.66, 369.99, 440].forEach(function (f, i) {
    var o = ac.createOscillator();
    o.type = i % 2 ? 'sine' : 'triangle';
    o.frequency.value = f;
    o.detune.value = (i - 2) * 5;
    var gn = ac.createGain();
    gn.gain.value = 0.34 / (1 + i * 0.55);
    o.connect(gn);
    gn.connect(filter);
    o.start();
  });
  var lfo = ac.createOscillator();
  lfo.frequency.value = 0.075;
  var lfoG = ac.createGain();
  lfoG.gain.value = 0.16;
  lfo.connect(lfoG);
  lfoG.connect(swell.gain);
  lfo.start();
  if (ac.state === 'suspended') ac.resume();
  master.gain.linearRampToValueAtTime(0.055, ac.currentTime + 2.2);
}
function ping(freqs, vol, dur) {
  if (!soundOn || !ac) return;
  var now = ac.currentTime;
  freqs.forEach(function (f, i) {
    var o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    var gn = ac.createGain();
    var t0 = now + i * 0.1;
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(vol || 0.09, t0 + 0.02);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 1.5));
    o.connect(gn);
    gn.connect(ac.destination);
    o.start(t0);
    o.stop(t0 + (dur || 1.5) + 0.1);
  });
}
function setSound(on) {
  soundOn = on;
  dom.soundBtn.setAttribute('aria-pressed', String(on));
  dom.soundBtn.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
  if (on) {
    initAudio();
    if (master) {
      master.gain.cancelScheduledValues(ac.currentTime);
      master.gain.linearRampToValueAtTime(0.055, ac.currentTime + 0.8);
    }
  } else if (ac && master) {
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.35);
  }
}
dom.soundBtn.addEventListener('click', function () { setSound(!soundOn); });

/* ════════════ 조작 ════════════ */
var pointers = new Map();
var gesture = null;

/* 화면을 꾹 누르면 연속 확대 — 220ms 동안 8px 넘게 움직이지 않으면 시작 */
var HOLD_MS = 220, HOLD_MOVE = 8;
var pressTimer = null;
function cancelPress() {
  if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
}
function armPress(g) {
  cancelPress();
  pressTimer = setTimeout(function () {
    pressTimer = null;
    if (gesture !== g || pointers.size !== 1 || view.revealed || g.moved > HOLD_MOVE) return;
    g.held = true;
    view.holding = true;
    canvas.classList.add('holding');
  }, HOLD_MS);
}
function releaseHold() {
  cancelPress();
  view.holding = false;
  canvas.classList.remove('holding');
}

function stepZoom(amount) {
  view.pt = clamp(view.pt + amount, 0, 1);
  if (view.pt > 0.995 && !view.revealed && view.p > 0.9) openLetter();
}

canvas.addEventListener('pointerdown', function (e) {
  if (audioReady === false) { if (soundOn) initAudio(); }
  /* 새 제스처의 첫 포인터(마우스·첫 손가락)면 남아 있는 포인터를 정리한다 */
  if (e.isPrimary) { pointers.clear(); gesture = null; }
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  releaseHold();   /* 새 포인터가 들어오면 꾹 누르기 대기·상태를 먼저 정리 */

  if (pointers.size === 2) {
    var pts = Array.from(pointers.values());
    gesture = {
      mode: 'pinch',
      dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
      p0: view.pt
    };
  } else if (pointers.size === 1) {
    gesture = { mode: 'drag', y: e.clientY, x: e.clientX, p0: view.pt, moved: 0, t0: Date.now(), held: false };
    armPress(gesture);
  }
});

canvas.addEventListener('pointermove', function (e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gesture) return;

  if (gesture.mode === 'pinch' && pointers.size === 2) {
    var pts = Array.from(pointers.values());
    var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (gesture.dist > 12) {
      var ratio = d / gesture.dist;
      view.pt = clamp(gesture.p0 + Math.log2(Math.max(0.25, ratio)) * 0.2, 0, 1);
    }
  } else if (gesture.mode === 'drag' && pointers.size === 1) {
    var dy = e.clientY - gesture.y;
    var dx = e.clientX - gesture.x;
    gesture.moved = Math.max(gesture.moved, Math.hypot(dx, dy));

    /* 살짝이라도 위아래로 움직이면 꾹 누르기 대기를 접고 드래그로 넘긴다 */
    if (gesture.moved > HOLD_MOVE) cancelPress();

    /* 꾹 누르며 확대하던 중에 손을 움직이면 그 지점에서부터 드래그 확대로 이어 간다 */
    if (view.holding) {
      if (gesture.moved <= HOLD_MOVE) return;
      view.holding = false;
      canvas.classList.remove('holding');
      gesture.x = e.clientX; gesture.y = e.clientY; gesture.p0 = view.pt;
      return;
    }
    view.pt = clamp(gesture.p0 - dy / (H * 0.75), 0, 1);
  }
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    releaseHold();
    /* 꾹 눌렀던 손은 짧은 탭으로 치지 않는다 */
    if (gesture && gesture.mode === 'drag' && !gesture.held && gesture.moved < 9 && Date.now() - gesture.t0 < 420) {
      tap();
    }
    gesture = null;
  } else if (pointers.size === 1) {
    releaseHold();
    var pts = Array.from(pointers.values());
    gesture = { mode: 'drag', y: pts[0].y, x: pts[0].x, p0: view.pt, moved: 99, t0: 0 };
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

function tap() {
  if (view.revealed) return;
  if (view.p > 0.86) { openLetter(); return; }
  stepZoom(0.12);
}

/* 꾹 누를 때 iOS의 텍스트 선택·확대경 같은 팝업이 뜨지 않게 */
canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

canvas.addEventListener('wheel', function (e) {
  if (dom.sheet.classList.contains('on')) return;
  e.preventDefault();
  var d = e.deltaY;
  if (e.deltaMode === 1) d *= 18;
  view.pt = clamp(view.pt - d * 0.0006, 0, 1);
}, { passive: false });

window.addEventListener('keydown', function (e) {
  if (dom.sheet.classList.contains('on')) {
    if (e.key === 'Escape') closeSheet();
    return;
  }
  if (e.key === 'Escape') { if (view.revealed) rewind(); return; }
  if (e.key === 'ArrowUp' || e.key === '+' || e.key === '=' || e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    if (view.revealed) return;
    if (e.key === 'Enter' || e.key === ' ') { if (view.p > 0.8) openLetter(); else stepZoom(0.14); }
    else stepZoom(0.09);
  } else if (e.key === 'ArrowDown' || e.key === '-' || e.key === '_') {
    e.preventDefault();
    stepZoom(-0.09);
  } else if (e.key === 'Home') {
    e.preventDefault();
    rewind();
  }
});

/* 하단 CTA — 꾹 누르면 연속 확대, 짧게 누르면 단계 확대 */
var holdTimer = null, holdStart = 0;
dom.cta.addEventListener('pointerdown', function (e) {
  if (state.justBuilt || (view.revealed && state.isSharedView)) return;   /* 공유·나도 보내기 버튼일 때는 click이 처리 */
  e.preventDefault();
  if (audioReady === false) { if (soundOn) initAudio(); }
  holdStart = Date.now();
  view.holding = true;
  dom.cta.classList.add('holding');
  try { dom.cta.setPointerCapture(e.pointerId); } catch (err) {}
});
function stopHold() {
  if (!view.holding) return;
  view.holding = false;
  dom.cta.classList.remove('holding');
  var held = Date.now() - holdStart;
  if (held < 300 && view.pt < 0.97) stepZoom(0.12);
}
dom.cta.addEventListener('pointerup', stopHold);
dom.cta.addEventListener('pointercancel', stopHold);
dom.cta.addEventListener('pointerleave', stopHold);
dom.cta.addEventListener('click', function () {
  if (state.justBuilt) { shareOrCopy(); return; }
  if (view.revealed && state.isSharedView) { openSheet({ reply: true }); return; }
});
dom.cta.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' || e.key === ' ') {
    if (state.justBuilt || (view.revealed && state.isSharedView)) return;
    e.preventDefault(); stepZoom(0.12);
  }
});

/* ════════════ 링크 · 상태 ════════════ */
function normalizeLink(v) {
  var s = String(v || '').trim();
  if (!s) return { url: '' };
  if (/^[a-z][a-z0-9+.\-]*:/i.test(s) && !/^https?:/i.test(s)) {
    return { error: 'http:// 또는 https:// 주소만 연결할 수 있어요' };
  }
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
  try {
    var u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return { error: 'http:// 또는 https:// 주소만 연결할 수 있어요' };
    if (!u.hostname || u.hostname.indexOf('.') < 0) return { error: '주소 형식을 확인해 주세요 (예: https://example.com)' };
    return { url: u.href };
  } catch (err) {
    return { error: '주소 형식을 확인해 주세요 (예: https://example.com)' };
  }
}

function shareUrl() {
  var u = new URL(location.href);
  u.hash = '';
  u.search = '';
  var m = state.message || '';
  if (m) u.searchParams.set('m', m.slice(0, 200));
  if (state.from) u.searchParams.set('f', state.from);
  if (state.url) u.searchParams.set('u', state.url);
  if (state.url && state.linkLabel) u.searchParams.set('lt', state.linkLabel);
  u.searchParams.set('t', String(state.arrive || Date.now()));
  return u.toString();
}

function readLink() {
  var q = new URLSearchParams(location.search);
  var m = q.get('m'), f = q.get('f'), u = q.get('u'), lt = q.get('lt'), t = q.get('t');
  var has = [m, f, u, lt, t].some(function (v) { return v != null && String(v).trim() !== ''; });
  state.isSharedView = has;
  if (!has) return;
  state.message = stripMulti(m || '', 200);
  state.from = strip(f || '', 20);
  var link = normalizeLink(u || '');
  state.url = link.error ? '' : link.url;
  state.linkLabel = state.url ? strip(lt || '', 24) : '';
  var ts = parseInt(t || '0', 10);
  state.arrive = isFinite(ts) && ts > 0 ? ts : 0;
}

/* ════════════ 편지 화면 ════════════ */
function arriveLabel(ts) {
  if (!ts) return '';
  var d = new Date(ts);
  if (isNaN(d.getTime())) return '';
  var h = d.getHours();
  var when = h < 5 ? '새벽' : h < 12 ? '아침' : h < 18 ? '낮' : h < 22 ? '저녁' : '밤';
  var now = new Date();
  var sameYear = d.getFullYear() === now.getFullYear();
  return (sameYear ? '' : d.getFullYear() + '년 ') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + when + '에 도착한 편지';
}

function renderLetter() {
  var msg = state.message || (state.isSharedView ? DEFAULT_GUEST : DEFAULT_MINE);
  dom.lMsg.textContent = msg;
  dom.lFrom.textContent = state.from ? 'From. ' + state.from : '';
  dom.lArrive.textContent = arriveLabel(state.arrive);
  if (state.url) {
    dom.lLink.hidden = false;
    dom.lLink.href = state.url;
    dom.lLinkTxt.textContent = state.linkLabel || '편지에 담긴 링크 열기';
  } else {
    dom.lLink.hidden = true;
    dom.lLink.removeAttribute('href');
  }
  dom.viralBtn.textContent = (state.isSharedView && !state.justBuilt) ? '✨ 나도 편지 보내기' : '✏️ 이 편지 고치기';
  dom.likeBtn.classList.toggle('on', state.liked);
  dom.likeBtn.setAttribute('aria-pressed', String(state.liked));
  paintCta();
}

function openLetter() {
  if (view.revealed) return;
  try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('done'); } catch (e) { }
  releaseHold();
  view.revealed = true;
  view.pt = 1;
  view.flash = 1;
  renderLetter();
  paintCta();
  dom.letterWrap.hidden = false;
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { dom.letterWrap.classList.add('on'); });
  });
  dom.live.textContent = '편지가 도착했습니다';
  ping([587.33, 880, 1174.66], 0.075, 1.9);
}

function rewind() {
  dom.letterWrap.classList.remove('on');
  setTimeout(function () {
    if (!dom.letterWrap.classList.contains('on')) dom.letterWrap.hidden = true;
  }, 460);
  view.revealed = false;
  view.openT = 0;
  view.pt = 0;
  view.holding = false;
  paintCta();
  dom.live.textContent = '처음으로 되감았습니다';
}

/* ════════════ 만들기 시트 ════════════ */
function paintClear(input, btn) {
  if (!input || !btn) return;
  btn.hidden = input.value.length === 0;
}
function paintClears() {
  paintClear(dom.msgInput, dom.msgClear);
  paintClear(dom.fromInput, dom.fromClear);
  paintClear(dom.urlInput, dom.urlClear);
  paintClear(dom.ltInput, dom.ltClear);
}
function paintLtField() {
  var has = dom.urlInput.value.trim() !== '';
  dom.fieldLt.hidden = !has;
}
function bindClear(input, btn) {
  input.addEventListener('input', function () {
    paintClear(input, btn);
    if (input === dom.msgInput) dom.msgCount.textContent = input.value.length + ' / 200';
    if (input === dom.urlInput) paintLtField();
  });
  btn.addEventListener('click', function () {
    input.value = '';
    paintClear(input, btn);
    if (input === dom.msgInput) dom.msgCount.textContent = '0 / 200';
    if (input === dom.urlInput) paintLtField();
    input.focus();
  });
}
bindClear(dom.msgInput, dom.msgClear);
bindClear(dom.fromInput, dom.fromClear);
bindClear(dom.urlInput, dom.urlClear);
bindClear(dom.ltInput, dom.ltClear);

function openSheet(opts) {
  if (dom.sheet.classList.contains('on')) return;
  var reply = !!(opts && opts.reply);
  var fresh = reply || (state.isSharedView && !state.justBuilt);
  sheetReply = reply;

  if (fresh) {
    dom.msgInput.value = '';
    dom.fromInput.value = '';
    dom.urlInput.value = '';
    dom.ltInput.value = '';
  } else {
    dom.msgInput.value = state.message || '';
    dom.fromInput.value = state.from || '';
    dom.urlInput.value = state.url || '';
    dom.ltInput.value = state.linkLabel || '';
  }
  dom.msgCount.textContent = dom.msgInput.value.length + ' / 200';
  dom.sheetTitle.textContent = reply ? '나도 편지 보내기' : '내 마음을 점 하나에 숨기기';
  dom.sheetSub.textContent = reply ? '빈 편지에 내 마음을 담아 새로 보내요' : '받는 사람은 확대하다가 이 편지를 만나요';
  dom.applyBtn.textContent = reply ? '내 편지 숨기기' : '편지 숨기기';
  dom.urlError.hidden = true;
  paintLtField();
  paintClears();

  dom.sheet.hidden = false;
  dom.scrim.hidden = false;
  requestAnimationFrame(function () {
    dom.scrim.classList.add('on');
    dom.sheet.classList.add('on');
  });
  document.body.classList.add('sheetOpen');
}

function closeSheet() {
  if (!dom.sheet.classList.contains('on')) return;
  dom.sheet.classList.remove('on');
  dom.scrim.classList.remove('on');
  document.body.classList.remove('sheetOpen');
  setTimeout(function () {
    if (!dom.sheet.classList.contains('on')) {
      dom.sheet.hidden = true;
      dom.scrim.hidden = true;
    }
  }, 440);
}

function toast(msg) {
  dom.toast.textContent = msg;
  dom.toast.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { dom.toast.classList.remove('on'); }, 2800);
}

function applyLetter() {
  var msg = stripMulti(dom.msgInput.value, 200);
  var from = strip(dom.fromInput.value, 20);
  var link = normalizeLink(dom.urlInput.value);
  if (link.error) {
    dom.urlError.hidden = false;
    dom.urlError.textContent = link.error;
    dom.urlInput.focus();
    return;
  }
  dom.urlError.hidden = true;

  state.message = msg;
  state.from = from;
  state.url = link.url;
  state.linkLabel = link.url ? strip(dom.ltInput.value, 24) : '';
  state.arrive = 0;
  state.justBuilt = true;
  var wasShared = state.isSharedView;
  state.isSharedView = false;

  /* 남이 보낸 링크에서 내 편지를 만들었으면 주소의 원 발신자 값은 지운다 */
  if (wasShared && location.search) {
    try { history.replaceState(null, '', location.pathname); } catch (err) {}
  }

  renderLetter();
  paintCta();
  closeSheet();
  dom.live.textContent = '편지를 점 하나에 숨겼습니다';
  toast('편지를 점 하나에 숨겼어요 · 아래 버튼으로 바로 공유하세요');
  ping([659.25, 987.77], 0.06, 1.2);
}

/* ════════════ 하단 바 ════════════ */
function paintCta() {
  /* 받은 사람이 편지를 다 열었을 때만 '나도 편지 보내기'
     만든 사람(justBuilt)은 끝까지 확대해 펼쳐 봐도 계속 '만든 편지 공유하기' */
  var viral = view.revealed && state.isSharedView && !state.justBuilt;
  var share = state.justBuilt;
  dom.cta.classList.toggle('viral', viral);
  dom.cta.classList.toggle('share', share && !viral);
  if (share) {
    dom.ctaText.innerHTML = '🔗 만든 편지 공유하기<em>눌러서 링크 복사 · 바로 붙여넣어 보내세요</em>';
    dom.cta.setAttribute('aria-label', '만든 편지 공유하기 — 링크 복사');
    dom.bottomNote.textContent = '받는 사람도 똑같이 확대해서 열어요';
  } else if (viral) {
    dom.ctaText.innerHTML = '✨ 나도 편지 보내기<em>같은 점 하나에 내 마음을 숨겨 보세요</em>';
    dom.cta.setAttribute('aria-label', '나도 편지 보내기 — 만들기 열기');
    dom.bottomNote.textContent = '이 편지가 마음에 닿았다면, 나도 보내보세요';
  } else {
    dom.ctaText.innerHTML = '확대해서 열기<em>꾹 누르고 있으면 계속 확대돼요</em>';
    dom.cta.setAttribute('aria-label', '확대해서 열기 — 꾹 누르면 계속 확대');
    dom.bottomNote.textContent = state.isSharedView ? '받은 편지가 점 안에 숨어 있어요' : '작은 점 하나에 편지가 숨어 있어요';
  }
}

async function shareOrCopy() {
  try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('share'); } catch (e) { }
  var url = shareUrl();
  var mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
  if (navigator.share && mobile) {
    try {
      await navigator.share({ title: '무한 줌인 편지 🔭', text: '점 하나를 확대하면 편지가 나와요', url: url });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('공유 링크를 복사했어요 · 바로 붙여넣어 보내세요');
  } catch (err) {
    var ta = document.createElement('textarea');
    ta.value = url;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('공유 링크를 복사했어요 · 바로 붙여넣어 보내세요'); }
    catch (e2) { toast('복사가 안 되면 주소창의 링크를 복사해 주세요'); }
    ta.remove();
  }
}

/* ════════════ 이벤트 ════════════ */
$('#menuBtn').addEventListener('click', function () { openSheet({}); });
$('#closeBtn').addEventListener('click', closeSheet);
dom.scrim.addEventListener('click', closeSheet);
dom.applyBtn.addEventListener('click', applyLetter);
$('#viralBtn').addEventListener('click', function () {
  openSheet({ reply: state.isSharedView && !state.justBuilt });
});
$('#rewindBtn').addEventListener('click', rewind);
$('#againBtn').addEventListener('click', rewind);
$('#shareBtn').addEventListener('click', shareOrCopy);
dom.likeBtn.addEventListener('click', function () {
  state.liked = !state.liked;
  dom.likeBtn.classList.toggle('on', state.liked);
  dom.likeBtn.setAttribute('aria-pressed', String(state.liked));
  if (state.liked) { view.likeT = performance.now() / 1000; ping([1046.5, 1318.5], 0.05, 0.9); }
});
$('#saveBtn').addEventListener('click', savePng);

/* ════════════ 이미지 저장 ════════════ */
function wrapLines(g, text, maxW) {
  var out = [];
  String(text).split('\n').forEach(function (par) {
    var line = '';
    for (var i = 0; i < par.length; i++) {
      var ch = par[i];
      var test = line + ch;
      if (g.measureText(test).width > maxW && line) { out.push(line); line = ch; }
      else line = test;
    }
    out.push(line);
  });
  return out;
}

function buildCardCanvas() {
  var CW = 1080, CH = 1350;
  var c = document.createElement('canvas');
  c.width = CW; c.height = CH;
  var g = c.getContext('2d');
  var KF = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

  /* ── 우주 배경 ── */
  g.fillStyle = '#0A0705';
  g.fillRect(0, 0, CW, CH);
  var rg = g.createRadialGradient(CW / 2, CH * 0.34, 40, CW / 2, CH * 0.42, CW * 0.95);
  rg.addColorStop(0, '#3A2A14');
  rg.addColorStop(0.45, '#1B140D');
  rg.addColorStop(1, '#080605');
  g.fillStyle = rg;
  g.fillRect(0, 0, CW, CH);

  var r2 = mulberry32(4242);
  for (var i = 0; i < 90; i++) {
    var x = r2() * CW, y = r2() * CH, s = 1 + r2() * 2.6;
    g.globalAlpha = 0.1 + r2() * 0.45;
    var dg = g.createRadialGradient(x, y, 0, x, y, s * 5);
    dg.addColorStop(0, 'rgba(255,235,196,1)');
    dg.addColorStop(1, 'rgba(246,180,90,0)');
    g.fillStyle = dg;
    g.beginPath(); g.arc(x, y, s * 5, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;

  g.strokeStyle = 'rgba(246,197,106,.45)';
  g.lineWidth = 2;
  roundRect(g, 46, 46, CW - 92, CH - 92, 30);
  g.stroke();

  /* ── 도착 시각 ── */
  var arrive = state.arrive ? arriveLabel(state.arrive) : '';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (arrive) {
    g.fillStyle = 'rgba(226,196,146,.8)';
    g.font = '700 24px ' + KF;
    g.fillText(arrive, CW / 2, 116);
  }

  /* ── 편지 패널 ── */
  var PW = 900, PX = (CW - PW) / 2, PY = 148, PR = 44;
  var msg = state.message || (state.isSharedView ? DEFAULT_GUEST : DEFAULT_MINE);
  var maxW = PW - 140;
  var size = 44, lh = 1.5, lines;
  for (;;) {
    g.font = '600 ' + size + 'px ' + KF;
    lines = wrapLines(g, msg, maxW);
    if (lines.length * size * lh <= 600 || size <= 30) break;
    size -= 2;
  }
  var msgTop = PY + 150;
  var msgBottom = msgTop + (lines.length - 1) * size * lh;
  var linkH = state.url ? 96 : 0;
  var linkY = msgBottom + (state.url ? 62 : 0) + (state.url ? 48 : 0);
  var fromY = (state.url ? linkY + 48 : msgBottom) + 86;
  var panelH = Math.max(540, fromY + 40 - PY);
  var panelY = PY + Math.max(0, (1002 - panelH) / 2);
  var dy = panelY - PY;
  linkY += dy;
  msgBottom += dy;
  fromY = panelY + panelH - 80;

  g.save();
  g.shadowColor = 'rgba(0,0,0,.55)';
  g.shadowBlur = 46;
  g.shadowOffsetY = 18;
  var pg = g.createLinearGradient(PX, panelY, PX + PW, panelY + panelH);
  pg.addColorStop(0, '#FFFDF6');
  pg.addColorStop(0.5, '#FBF1DC');
  pg.addColorStop(1, '#F1DFBE');
  g.fillStyle = pg;
  roundRect(g, PX, panelY, PW, panelH, PR);
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(246,197,106,.7)';
  g.lineWidth = 2;
  roundRect(g, PX, panelY, PW, panelH, PR);
  g.stroke();

  /* FOR YOU */
  if ('letterSpacing' in g) g.letterSpacing = '16px';
  g.fillStyle = '#C08F3E';
  g.font = '700 30px Georgia, "Times New Roman", serif';
  g.fillText('FOR YOU', CW / 2 + 8, panelY + 78);
  if ('letterSpacing' in g) g.letterSpacing = '0px';

  /* 메시지 */
  g.fillStyle = '#2C2113';
  g.font = '600 ' + size + 'px ' + KF;
  lines.forEach(function (ln, idx) {
    g.fillText(ln, CW / 2, msgTop + idx * size * lh);
  });

  /* 연결 링크 */
  if (state.url) {
    var label = state.linkLabel || '편지에 담긴 링크 열기';
    g.font = '700 32px ' + KF;
    var lw = Math.min(maxW, g.measureText('→ ' + label).width + 88);
    g.fillStyle = '#2C2114';
    roundRect(g, CW / 2 - lw / 2, linkY - 48, lw, 96, 26);
    g.fill();
    g.strokeStyle = 'rgba(246,197,106,.45)';
    g.lineWidth = 2;
    roundRect(g, CW / 2 - lw / 2, linkY - 48, lw, 96, 26);
    g.stroke();
    g.fillStyle = '#FFDCA0';
    g.fillText('→ ' + label, CW / 2, linkY + 2);
  }

  /* From. */
  if (state.from) {
    g.textAlign = 'right';
    g.fillStyle = '#6A5333';
    g.font = '800 38px ' + KF;
    g.fillText('From. ' + state.from, PX + PW - 70, fromY);
    g.textAlign = 'center';
  }

  /* 푸터 */
  g.fillStyle = 'rgba(226,196,146,.82)';
  g.font = '700 24px ' + KF;
  g.fillText('무한 줌인 편지 · 점 하나에서 시작한 마음', CW / 2, 1238);
  g.fillStyle = 'rgba(226,196,146,.42)';
  g.font = '600 20px ' + KF;
  g.fillText('banban.co.kr/apps/zoom-letter', CW / 2, 1278);

  return c;
}

function savePng() {
  var c = buildCardCanvas();
  function go(blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'zoom-letter.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
    toast('편지 카드를 저장했어요 · 안 되면 이미지를 길게 눌러 저장해 주세요');
  }
  if (c.toBlob) c.toBlob(go, 'image/png');
  else {
    var a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'zoom-letter.png';
    a.click();
  }
}

/* ════════════ 시작 ════════════ */
resize();
readLink();
renderLetter();
paintCta();
dom.soundBtn.setAttribute('aria-pressed', String(soundOn));
requestAnimationFrame(loop);

/* 첫 터치에서 소리 활성화 */
window.addEventListener('pointerdown', function onceAudio() {
  if (soundOn) initAudio();
  window.removeEventListener('pointerdown', onceAudio);
}, { passive: true });

})();
