/*!
 * MotionLoaders 1.0.0 — 25 AI thinking motion loaders in pure code.
 * Zero dependency. Canvas 2D + one SVG gooey filter (liquid-merge).
 *
 *   <script src="motion-loaders.js"></script>
 *   const inst = MotionLoaders.mount('#loader', 'pulse-core', { theme: 'dark', accent: '#FF6B57' });
 *   inst.update({ speed: 1.4 }); inst.setState('done'); inst.pause(); inst.resume(); inst.destroy();
 *   MotionLoaders.list(); MotionLoaders.snippet('pulse-core', { theme: 'paper', size: 84 });
 *
 * UMD: window.MotionLoaders / CommonJS module.exports / ESM via motion-loaders.mjs
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.MotionLoaders = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var TAU = Math.PI * 2;

  /* =====================================================================
   * Shared helpers (kept self-contained: they are serialized into snippets)
   * ===================================================================== */

  function hexToRgb(hex) {
    var h = String(hex == null ? '#000000' : hex).replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) n = 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')';
  }

  function clamp(x, lo, hi) {
    return x < lo ? lo : x > hi ? hi : x;
  }

  function mix(a, b, k) {
    var A = hexToRgb(a), B = hexToRgb(b);
    k = clamp(k, 0, 1);
    var n = (Math.round(A[0] + (B[0] - A[0]) * k) << 16) |
            (Math.round(A[1] + (B[1] - A[1]) * k) << 8) |
            Math.round(A[2] + (B[2] - A[2]) * k);
    return '#' + ('000000' + n.toString(16)).slice(-6);
  }

  function easeIO(u) {
    u = clamp(u, 0, 1);
    return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  }

  /* Rounded-rect path (starts a new path). */
  function rr(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.arcTo(x + w, y, x + w, y + rad, rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y + h - rad, rad);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
    return ctx;
  }

  /* Soft radial glow that scales with the transform (device-pixel independent). */
  function halo(ctx, x, y, r, color, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a));
    g.addColorStop(0.45, rgba(color, a * 0.32));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  var HELPERS = [hexToRgb, rgba, clamp, mix, easeIO, rr, halo];

  /* =====================================================================
   * 25 loaders. Every draw() works in a centered 100×100 design box
   * (-50..50), so one draw() scales cleanly from 32px to 240px.
   * E = { c:{accent,primary,muted}, stroke, size, text, state, no, uid }
   * ===================================================================== */

  /* 01 ── Pulse Core ─────────────────────────────────────────────────── */
  function drawPulseCore(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    for (var i = 0; i < 2; i++) {
      var p = ((t / 2.0) + i * 0.5) % 1;
      var r = 5 + p * 38;
      var a = Math.pow(1 - p, 1.7);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
      ctx.strokeStyle = rgba(i === 0 ? c.accent : c.primary, a * (i === 0 ? 0.85 : 0.5));
      ctx.lineWidth = sw * (0.5 + 1.9 * (1 - p));
      ctx.stroke();
    }
    var br = Math.sin(t * 1.9);
    ctx.beginPath(); ctx.arc(0, 0, 15.5 + 1.8 * br, 0, TAU);
    ctx.strokeStyle = rgba(c.primary, 0.9); ctx.lineWidth = sw * 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 25 - 1.6 * br, 0, TAU);
    ctx.strokeStyle = rgba(c.primary, 0.42); ctx.lineWidth = sw * 1.1; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 9.6 + 0.6 * br, 0, TAU);
    ctx.strokeStyle = rgba(c.accent, 0.75); ctx.lineWidth = sw * 1.2; ctx.stroke();
    var pr = 5.0 + 0.7 * Math.sin(t * 2.6);
    halo(ctx, 0, 0, 17, c.accent, 0.42);
    ctx.beginPath(); ctx.arc(0, 0, pr, 0, TAU);
    ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 02 ── Token Stream ───────────────────────────────────────────────── */
  function drawTokenStream(ctx, t, E) {
    var c = E.c;
    var rows = [
      { y: -15, vel: 20, widths: [15, 8, 20, 9], gap: 4, phase: 0, tone: 0 },
      { y: 0,  vel: 14, widths: [10, 17, 8, 13], gap: 4, phase: 11, tone: 1 },
      { y: 15, vel: 25, widths: [17, 10, 8, 14, 6], gap: 4, phase: 23, tone: 2 }
    ];
    var left = -38, right = 38, H = 8.4;
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var total = 0, i;
      for (i = 0; i < row.widths.length; i++) total += row.widths[i] + row.gap;
      var scroll = (t * row.vel + row.phase) % total;
      for (var k = 0; k < row.widths.length; k++) {
        var s = 0;
        for (var j = 0; j < k; j++) s += row.widths[j] + row.gap;
        var w = row.widths[k];
        var baseX = left + ((s + scroll) % total) - row.gap;
        for (var rep = -1; rep <= 1; rep++) {
          var x = baseX + rep * total;
          if (x >= right || x + w <= left) continue;
          var cx = x + w / 2;
          var edge = Math.min(1, (cx - left) / 9, (right - cx) / 9);
          if (edge <= 0) continue;
          var kind = (k + row.tone) % 4;
          var col = kind === 0 ? c.accent : (kind === 3 ? c.muted : c.primary);
          var alpha = (kind === 3 ? 0.62 : 0.95) * edge;
          rr(ctx, x, row.y - H / 2, w, H, H / 2);
          ctx.fillStyle = rgba(col, alpha); ctx.fill();
        }
      }
    }
  }

  /* 03 ── Matrix Scan ────────────────────────────────────────────────── */
  function drawMatrixScan(ctx, t, E) {
    var c = E.c;
    var gap = 15.2, n = 4, base = -(n - 1) * gap / 2;
    for (var i = 0; i < n; i++) {
      for (var j = 0; j < n; j++) {
        var x = base + i * gap, y = base + j * gap;
        var diag = (i + j) / (2 * (n - 1));
        var wave = Math.pow(0.5 + 0.5 * Math.cos(t * 2.4 - diag * 5.4), 1.6);
        var rad = 2.1 + 3.7 * wave;
        var col = mix(c.muted, c.primary, Math.min(1, wave * 1.4));
        col = mix(col, c.accent, Math.max(0, wave * 1.6 - 0.85) * 2.2);
        if (wave > 0.72) halo(ctx, x, y, rad * 3.2, c.accent, 0.30 * (wave - 0.5));
        ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU);
        ctx.fillStyle = rgba(col, 0.32 + 0.68 * wave); ctx.fill();
      }
    }
  }

  /* 04 ── Orbital Pair ───────────────────────────────────────────────── */
  function drawOrbitalPair(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var rot = -0.42, rx = 35, ry = 13.5;
    ctx.save();
    ctx.rotate(rot);
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.strokeStyle = rgba(c.primary, 0.28); ctx.lineWidth = sw * 1.1; ctx.stroke();
    var th = t * 2.1;
    for (var k = 0; k < 2; k++) {
      var head = th + k * Math.PI;
      var col = k === 0 ? c.primary : c.accent;
      for (var g = 10; g >= 1; g--) {
        var a = head - g * 0.075;
        var a2 = Math.pow(1 - g / 11, 2.1) * 0.75;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rx, Math.sin(a) * ry, 4.6 * (1 - g / 13), 0, TAU);
        ctx.fillStyle = rgba(col, a2); ctx.fill();
      }
      var hx = Math.cos(head) * rx, hy = Math.sin(head) * ry;
      var depth = (Math.sin(head) + 1) / 2;
      var rad = 3.4 + 1.3 * depth;
      halo(ctx, hx, hy, rad * 3.4, col, 0.4);
      ctx.beginPath(); ctx.arc(hx, hy, rad, 0, TAU);
      ctx.fillStyle = rgba(col, 0.6 + 0.4 * depth); ctx.fill();
    }
    ctx.restore();
  }

  /* 05 ── Neural Spark ───────────────────────────────────────────────── */
  function drawNeuralSpark(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var L = [
      [[-30, -12], [-30, 12]],
      [[0, -21], [0, 0], [0, 21]],
      [[30, -12], [30, 12]]
    ];
    var edges = [], a, b, d;
    for (a = 0; a < 2; a++) for (b = 0; b < 3; b++) edges.push([0, a, 1, b]);
    for (b = 0; b < 3; b++) for (d = 0; d < 2; d++) edges.push([1, b, 2, d]);
    var PATH = [[0, 0, 0], [0, 1, 1], [1, 0, 0], [1, 1, 1], [0, 2, 1], [1, 2, 0]];
    var cycle = 1.7, ci = Math.floor(t / cycle) % PATH.length, u = (t % cycle) / cycle;
    var path = PATH[ci];
    var seg = u < 0.5 ? 0 : 1;
    var v = u < 0.5 ? u / 0.5 : (u - 0.5) / 0.5;
    var A0 = L[0][path[0]], A1 = L[1][path[1]], A2 = L[2][path[2]];
    var sx, sy;
    if (seg === 0) { sx = A0[0] + (A1[0] - A0[0]) * v; sy = A0[1] + (A1[1] - A0[1]) * v; }
    else { sx = A1[0] + (A2[0] - A1[0]) * v; sy = A1[1] + (A2[1] - A1[1]) * v; }

    for (var i = 0; i < edges.length; i++) {
      var e = edges[i], A = L[e[0]][e[1]], B = L[e[2]][e[3]];
      var hot = (e[0] === 0 && e[1] === path[0] && e[2] === 1 && e[3] === path[1]) ||
                (e[0] === 1 && e[1] === path[1] && e[2] === 2 && e[3] === path[2]);
      var onSeg = hot && ((e[0] === 0 && seg === 0) || (e[0] === 1 && seg === 1));
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]);
      if (onSeg) { ctx.strokeStyle = rgba(c.accent, 0.92); ctx.lineWidth = sw * 2.0; }
      else if (hot) { ctx.strokeStyle = rgba(c.accent, 0.38); ctx.lineWidth = sw * 1.4; }
      else { ctx.strokeStyle = rgba(c.primary, 0.24); ctx.lineWidth = sw * 1.1; }
      ctx.stroke();
    }
    for (var ly = 0; ly < 3; ly++) {
      for (var ni = 0; ni < L[ly].length; ni++) {
        var P = L[ly][ni];
        var lit = (ly === 0 && ni === path[0]) || (ly === 1 && ni === path[1]) || (ly === 2 && ni === path[2]);
        if (lit) halo(ctx, P[0], P[1], 12, c.accent, 0.36);
        ctx.beginPath(); ctx.arc(P[0], P[1], lit ? 3.5 : 2.9, 0, TAU);
        ctx.fillStyle = lit ? c.primary : rgba(c.primary, 0.55); ctx.fill();
        if (lit) { ctx.strokeStyle = c.accent; ctx.lineWidth = sw * 1.3; ctx.stroke(); }
      }
    }
    halo(ctx, sx, sy, 13, c.accent, 0.55);
    ctx.beginPath(); ctx.arc(sx, sy, 3.6, 0, TAU); ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 06 ── Waveform ───────────────────────────────────────────────────── */
  function drawWaveform(ctx, t, E) {
    var c = E.c;
    var n = 9, bw = 3.8, gap = 3.4, total = n * bw + (n - 1) * gap, x0 = -total / 2 + bw / 2;
    var wts = [0.34, 0.52, 0.70, 0.86, 1.0, 0.86, 0.70, 0.52, 0.34];
    for (var i = 0; i < n; i++) {
      var w = wts[i];
      var osc = 0.5 + 0.5 * Math.sin(t * 3.4 - Math.abs(i - 4) * 0.62);
      var h = 5 + 39 * w * (0.18 + 0.82 * osc);
      var x = x0 + i * (bw + gap);
      var col = mix(c.primary, c.accent, Math.pow(w, 4));
      rr(ctx, x - bw / 2, -h / 2, bw, h, bw / 2);
      ctx.fillStyle = rgba(col, 0.55 + 0.45 * w); ctx.fill();
    }
  }

  /* 07 ── Phase Dial ─────────────────────────────────────────────────── */
  function drawPhaseDial(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var N = 16, head = t * 1.5;
    for (var i = 0; i < N; i++) {
      var a = i / N * TAU - Math.PI / 2;
      var d = (head - i / N * TAU) % TAU; if (d < 0) d += TAU;
      var br = d < TAU * 0.82 ? Math.pow(1 - d / (TAU * 0.82), 2.0) : 0;
      var r0 = 22, r1 = 28 + 10 * br;
      var ca = Math.cos(a), sa = Math.sin(a);
      ctx.beginPath(); ctx.moveTo(ca * r0, sa * r0); ctx.lineTo(ca * r1, sa * r1);
      ctx.strokeStyle = rgba(mix(c.primary, c.accent, br * br), 0.16 + 0.84 * br);
      ctx.lineWidth = sw * (1.4 + 1.4 * br);
      ctx.stroke();
    }
    halo(ctx, 0, 0, 9, c.accent, 0.35);
    ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, TAU); ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 08 ── Pendulum ───────────────────────────────────────────────────── */
  function drawPendulum(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var px = 0, py = -32, L = 46, amp = 0.92;
    function ang(tt) { return amp * Math.sin(tt * 2.05); }
    for (var g = 14; g >= 1; g--) {
      var thg = ang(t - g * 0.05);
      var bxg = px + L * Math.sin(thg), byg = py + L * Math.cos(thg);
      var a = Math.pow(1 - g / 15, 2.2) * 0.55;
      ctx.beginPath(); ctx.arc(bxg, byg, 6.0 * (1 - g / 20), 0, TAU);
      ctx.fillStyle = rgba(c.accent, a); ctx.fill();
    }
    var th0 = ang(t);
    var bx0 = px + L * Math.sin(th0), by0 = py + L * Math.cos(th0);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx0, by0);
    ctx.strokeStyle = rgba(c.primary, 0.85); ctx.lineWidth = sw * 1.7; ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, 2.8, 0, TAU); ctx.fillStyle = c.primary; ctx.fill();
    halo(ctx, bx0, by0, 20, c.accent, 0.42);
    ctx.beginPath(); ctx.arc(bx0, by0, 6.4, 0, TAU); ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 09 ── Cube Wire ──────────────────────────────────────────────────── */
  function drawCubeWire(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var V = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
    var EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    var ry = t * 1.25, rx = 0.62 + 0.22 * Math.sin(t * 0.9), rz = 0.16 * Math.sin(t * 0.55);
    var cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    var P = [], i;
    for (i = 0; i < 8; i++) {
      var x = V[i][0], y = V[i][1], z = V[i][2];
      var x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      var y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
      var x2 = x1 * cz - y1 * sz, y2 = x1 * sz + y1 * cz;
      var dd = 3.0, f = 15.2 * dd / (dd - z2);
      P.push([x2 * f, y2 * f, z2]);
    }
    var list = EDGES.slice().sort(function (a, b) {
      return (P[a[0]][2] + P[a[1]][2]) - (P[b[0]][2] + P[b[1]][2]);
    });
    for (var e = 0; e < list.length; e++) {
      var A = P[list[e][0]], B = P[list[e][1]];
      var depth = ((A[2] + B[2]) / 2 + 1.4) / 2.8;
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]);
      ctx.strokeStyle = rgba(c.primary, 0.32 + 0.62 * depth);
      ctx.lineWidth = sw * (1.2 + 0.8 * depth);
      ctx.stroke();
    }
    for (var v2 = 0; v2 < 8; v2++) {
      ctx.beginPath(); ctx.arc(P[v2][0], P[v2][1], 1.5, 0, TAU);
      ctx.fillStyle = rgba(c.primary, 0.78); ctx.fill();
    }
    var pr = 2.8 + 0.7 * Math.sin(t * 3.1);
    halo(ctx, 0, 0, 14, c.accent, 0.45);
    ctx.beginPath(); ctx.arc(0, 0, pr, 0, TAU); ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 10 ── Folding Grid ───────────────────────────────────────────────── */
  function drawFoldingGrid(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var cell = 16.5, gap = 4.5, o = (cell + gap) / 2;
    var pos = [[-o, -o], [o, -o], [o, o], [-o, o]];
    var p = (t * 1.15) % 4;
    for (var i = 0; i < 4; i++) {
      var d = (p - i + 4) % 4;
      var x = pos[i][0], y = pos[i][1];
      var sy = 1, col = c.muted, alpha = 0.34, active = false;
      if (d < 1) {
        sy = Math.max(0.1, Math.abs(Math.cos(Math.PI * d)));
        col = mix(c.primary, c.accent, d);
        alpha = 0.96; active = true;
      } else if (d < 2.2) {
        var k = 1 - (d - 1) / 1.2;
        col = mix(c.muted, c.primary, k);
        alpha = 0.34 + 0.42 * k;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, sy);
      rr(ctx, -cell / 2, -cell / 2, cell, cell, 4);
      ctx.fillStyle = rgba(col, alpha); ctx.fill();
      if (active) {
        ctx.strokeStyle = rgba(c.accent, 0.55 + 0.35 * Math.sin(Math.PI * d));
        ctx.lineWidth = sw * 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* 11 ── Ripple Ping ────────────────────────────────────────────────── */
  function drawRipplePing(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    for (var i = 0; i < 3; i++) {
      var p = ((t / 2.4) + i / 3) % 1;
      var r = 7 + p * 37;
      var a = Math.pow(1 - p, 1.5);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
      ctx.strokeStyle = rgba(mix(c.accent, c.primary, i * 0.5), a * 0.9);
      ctx.lineWidth = sw * (0.7 + 2.1 * (1 - p));
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 10.5 + 1.5 * Math.sin(t * 2.2), 0, TAU);
    ctx.strokeStyle = rgba(c.primary, 0.55); ctx.lineWidth = sw * 1.3; ctx.stroke();
    halo(ctx, 0, 0, 16, c.accent, 0.45);
    ctx.beginPath(); ctx.arc(0, 0, 4.6 + 0.5 * Math.sin(t * 2.2), 0, TAU);
    ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 12 ── Cipher Lock ────────────────────────────────────────────────── */
  function drawCipherLock(ctx, t, E) {
    var c = E.c;
    var word = String(E.text || 'SYNC').toUpperCase().slice(0, 16);
    var n = word.length;
    var fs = Math.min(21, 76 / ((n - 1) * 0.76 + 0.66));
    var adv = fs * 0.78;
    var startX = -(n - 1) * adv / 2;
    var GLY = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@';
    var cycle = 2.5, p = (t % cycle) / cycle;
    var lockStart = 0.34, lockStep = 0.42 / n;
    ctx.font = '700 ' + fs + 'px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tick = Math.floor(t * 16);
    for (var i = 0; i < n; i++) {
      var x = startX + i * adv;
      var ch = word[i];
      var lockedAt = lockStart + i * lockStep;
      var drawCh, col, a = 1, dy = 0;
      if (p < lockedAt) {
        var rnd = Math.abs(Math.sin((tick + i * 17) * 12.9898) * 43758.5453) % 1;
        drawCh = GLY[Math.floor(rnd * GLY.length)];
        col = p > lockedAt - 0.07 ? c.accent : mix(c.muted, c.primary, 0.35);
        a = 0.85;
        dy = (rnd - 0.5) * 1.8;
      } else {
        drawCh = ch;
        var flash = Math.max(0, 1 - (p - lockedAt) / 0.09);
        col = mix(c.primary, c.accent, flash);
        if (flash > 0.05) halo(ctx, x, 0, fs * 1.2, c.accent, 0.45 * flash);
      }
      ctx.fillStyle = rgba(col, a);
      ctx.fillText(drawCh, x, dy);
    }
    // 잠금 완료 뒤: 끝에 작은 커서가 천천히 깜박여 멈춘 듯 보이지 않게
    var allLocked = lockStart + lockStep * (n - 1);
    if (p >= allLocked + 0.03) {
      var blink = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * 5.2), 2);
      var curW = fs * 0.46, curH = fs * 0.13;
      rr(ctx, startX + (n - 1) * adv + adv * 0.5 - curW / 2, fs * 0.46, curW, curH, curH / 2);
      ctx.fillStyle = rgba(c.accent, blink); ctx.fill();
    }
  }

  /* 13 ── Shimmer Bar ────────────────────────────────────────────────── */
  function drawShimmerBar(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    rr(ctx, -33, -23, 66, 46, 7);
    ctx.fillStyle = rgba(c.primary, 0.06); ctx.fill();
    ctx.strokeStyle = rgba(c.primary, 0.24); ctx.lineWidth = sw * 1.2; ctx.stroke();
    var lines = [
      { x: -23, y: -11.5, w: 30, h: 4.8 },
      { x: -23, y: -2.4, w: 46, h: 4.8 },
      { x: -23, y: 6.7, w: 36, h: 4.8 }
    ];
    var p = (t / 1.9) % 1;
    var shX = -48 + p * 96;
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      rr(ctx, L.x, L.y, L.w, L.h, L.h / 2);
      ctx.fillStyle = rgba(c.primary, 0.24); ctx.fill();
      ctx.save();
      ctx.clip();
      var g = ctx.createLinearGradient(shX - 13, 0, shX + 13, 0);
      g.addColorStop(0, rgba(c.accent, 0));
      g.addColorStop(0.5, rgba(mix(c.accent, '#ffffff', 0.25), 0.95));
      g.addColorStop(1, rgba(c.accent, 0));
      ctx.fillStyle = g;
      ctx.fillRect(L.x - 2, L.y - 2, L.w + 4, L.h + 4);
      ctx.restore();
    }
  }

  /* 14 ── Liquid Merge (SVG gooey filter) ────────────────────────────── */
  function svgLiquidMerge(E) {
    var id = 'mlgoo-' + E.uid;
    return '<defs><filter id="' + id + '" filterUnits="userSpaceOnUse" x="-50" y="-50" width="100" height="100" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceGraphic" stdDeviation="3.6" result="blur"/>' +
      '<feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -10" result="goo"/>' +
      '</filter></defs>' +
      '<g filter="url(#' + id + ')">' +
      '<circle class="ml-a" cx="-10" cy="0" r="12.5" fill="' + E.c.primary + '"/>' +
      '<circle class="ml-b" cx="10" cy="0" r="12.5" fill="' + E.c.accent + '"/>' +
      '</g>';
  }
  function drawLiquidMerge(svg, t, E) {
    var a = svg.querySelector('.ml-a'), b = svg.querySelector('.ml-b');
    if (!a || !b) return;
    var sep = 10.5 + 9.5 * Math.sin(t * 1.7);
    var bob = 2.8 * Math.sin(t * 3.4);
    a.setAttribute('cx', (-sep).toFixed(2)); a.setAttribute('cy', (-bob).toFixed(2));
    b.setAttribute('cx', sep.toFixed(2)); b.setAttribute('cy', bob.toFixed(2));
  }

  /* 15 ── Radar Sweep ────────────────────────────────────────────────── */
  function drawRadarSweep(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var rings = [12.5, 25, 37], i;
    for (i = 0; i < rings.length; i++) {
      ctx.beginPath(); ctx.arc(0, 0, rings[i], 0, TAU);
      ctx.strokeStyle = rgba(c.primary, i === 2 ? 0.42 : 0.22);
      ctx.lineWidth = sw * 1.1; ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-37, 0); ctx.lineTo(37, 0); ctx.moveTo(0, -37); ctx.lineTo(0, 37);
    ctx.strokeStyle = rgba(c.primary, 0.13); ctx.lineWidth = sw * 1; ctx.stroke();
    var ang = t * 1.9, slices = 18, span = 1.15;
    for (var s = 0; s < slices; s++) {
      var a1 = ang - span * (s / slices), a2 = ang - span * ((s + 1) / slices);
      var al = Math.pow(1 - s / slices, 2.2) * 0.42;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 37, a2, a1); ctx.closePath();
      ctx.fillStyle = rgba(c.accent, al); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * 37, Math.sin(ang) * 37);
    ctx.strokeStyle = rgba(c.accent, 0.95); ctx.lineWidth = sw * 1.7; ctx.stroke();
    var blips = [[0.9, 20], [2.6, 31], [4.3, 18], [5.4, 28]];
    for (var b = 0; b < blips.length; b++) {
      var ba = blips[b][0], br = blips[b][1];
      var dd = (ang - ba) % TAU; if (dd < 0) dd += TAU;
      var lit = dd < 1.4 ? Math.pow(1 - dd / 1.4, 2) : 0;
      var bx = Math.cos(ba) * br, by = Math.sin(ba) * br;
      if (lit > 0.02) halo(ctx, bx, by, 10, c.accent, 0.5 * lit);
      ctx.beginPath(); ctx.arc(bx, by, 2.0 + 1.6 * lit, 0, TAU);
      ctx.fillStyle = rgba(mix(c.primary, c.accent, lit), 0.5 + 0.5 * lit); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, TAU); ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 16 ── Step Ladder ────────────────────────────────────────────────── */
  function drawStepLadder(ctx, t, E) {
    var c = E.c;
    var n = 4, w = 54, h = 7.6, gap = 8.2;
    var y0 = -(n * h + (n - 1) * gap) / 2 + h / 2;
    var cycle = 2.5, p = (t % cycle) / cycle * n;
    for (var i = 0; i < n; i++) {
      var y = y0 + i * (h + gap);
      rr(ctx, -w / 2, y - h / 2, w, h, h / 2);
      ctx.fillStyle = rgba(c.primary, 0.14); ctx.fill();
      var prog = Math.max(0, Math.min(1, p - i));
      if (prog > 0) {
        var active = prog < 1;
        ctx.save();
        rr(ctx, -w / 2, y - h / 2, w, h, h / 2);
        ctx.clip();
        ctx.fillStyle = active ? c.accent : rgba(c.primary, 0.92);
        ctx.fillRect(-w / 2, y - h / 2, w * prog, h);
        ctx.restore();
        if (active) halo(ctx, -w / 2 + w * prog, y, 10, c.accent, 0.5);
      }
    }
  }

  /* 17 ── Prism Split ────────────────────────────────────────────────── */
  function drawPrismSplit(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var P0 = [-38, 0];
    var rays = [
      { p1: [-10, -8], p2: [34, -21], col: '#6FA8FF' },
      { p1: [-8, -2], p2: [37, -4], col: c.primary },
      { p1: [-10, 8], p2: [34, 19], col: c.accent }
    ];
    function B(r, u) {
      var v = 1 - u;
      return [
        v * v * P0[0] + 2 * v * u * r.p1[0] + u * u * r.p2[0],
        v * v * P0[1] + 2 * v * u * r.p1[1] + u * u * r.p2[1]
      ];
    }
    for (var i = 0; i < rays.length; i++) {
      var r = rays[i];
      ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.quadraticCurveTo(r.p1[0], r.p1[1], r.p2[0], r.p2[1]);
      ctx.strokeStyle = rgba(r.col, 0.42); ctx.lineWidth = sw * 1.5; ctx.stroke();
      var u = (t * 0.5 + i * 0.27) % 1;
      var fade = u > 0.82 ? (1 - u) / 0.18 : 1;
      for (var g = 8; g >= 0; g--) {
        var uu = u - g * 0.035;
        if (uu < 0.02) continue;
        var pt = B(r, Math.min(1, uu));
        var al = Math.pow(1 - g / 9, 2) * 0.9 * fade;
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 2.6 * (1 - g / 12), 0, TAU);
        ctx.fillStyle = rgba(r.col, al); ctx.fill();
      }
      var hp = B(r, u);
      halo(ctx, hp[0], hp[1], 10, r.col, 0.5 * fade);
      ctx.beginPath(); ctx.arc(r.p2[0], r.p2[1], 1.8, 0, TAU);
      ctx.fillStyle = rgba(r.col, 0.85); ctx.fill();
    }
    halo(ctx, P0[0], P0[1], 13, c.primary, 0.4);
    ctx.beginPath(); ctx.arc(P0[0], P0[1], 4.2, 0, TAU); ctx.fillStyle = c.primary; ctx.fill();
  }

  /* 18 ── Morph Poly ─────────────────────────────────────────────────── */
  function drawMorphPoly(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var rot = t * 0.65;
    var n = 3.1 + 1.5 * Math.sin(t * 1.3);
    var R = 27, N = 72;
    ctx.beginPath();
    for (var k = 0; k <= N; k++) {
      var th = k / N * TAU;
      var cxx = Math.cos(th), syy = Math.sin(th);
      var x = Math.sign(cxx) * Math.pow(Math.abs(cxx), 2 / n) * R;
      var y = Math.sign(syy) * Math.pow(Math.abs(syy), 2 / n) * R;
      var m = 1 + 0.085 * Math.sin(2 * th + t * 1.7) + 0.045 * Math.sin(3 * th - t * 1.1);
      x *= m; y *= m;
      var xr = x * Math.cos(rot) - y * Math.sin(rot);
      var yr = x * Math.sin(rot) + y * Math.cos(rot);
      if (k === 0) ctx.moveTo(xr, yr); else ctx.lineTo(xr, yr);
    }
    ctx.closePath();
    ctx.strokeStyle = rgba(c.primary, 0.95); ctx.lineWidth = sw * 2.0; ctx.stroke();
    var pr = 3.2 + 0.8 * Math.sin(t * 3.2);
    halo(ctx, 0, 0, 14, c.accent, 0.45);
    ctx.beginPath(); ctx.arc(0, 0, pr, 0, TAU); ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 19 ── Elastic Dots ───────────────────────────────────────────────── */
  function drawElasticDots(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var xs = [-25, 0, 25], base = 15, period = 1.5;
    for (var i = 0; i < 3; i++) {
      var u = ((t / period) + i * 0.28) % 1;
      var h = 0, sy = 1;
      if (u < 0.62) {
        var v = u / 0.62;
        h = 34 * 4 * v * (1 - v);
        sy = 1 + 0.30 * Math.pow(Math.abs(1 - 2 * v), 1.4);
      } else {
        var w2 = (u - 0.62) / 0.38;
        sy = 1 - 0.30 * Math.pow(Math.sin(w2 * Math.PI), 2);
      }
      var rx = 5.6 / Math.sqrt(sy), ry = 5.6 * sy;
      var y = base - h;
      var col = i === 1 ? c.accent : c.primary;
      if (h > 1) halo(ctx, xs[i], y, 14, col, 0.3);
      ctx.beginPath(); ctx.ellipse(xs[i], y, rx, ry, 0, 0, TAU);
      ctx.fillStyle = col; ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(-36, base + 7.5); ctx.lineTo(36, base + 7.5);
    ctx.strokeStyle = rgba(c.primary, 0.16); ctx.lineWidth = sw * 1.1; ctx.stroke();
  }

  /* 20 ── Type Cursor ────────────────────────────────────────────────── */
  function drawTypeCursor(ctx, t, E) {
    var c = E.c;
    var text = String(E.text || 'THINK').slice(0, 18);
    var n = text.length;
    var fs = Math.min(17.5, 76 / ((n + 2) * 0.62));
    var typeT = 0.12 * n, hold = 1.05, delT = 0.055 * n, gapT = 0.35;
    var T = typeT + hold + delT + gapT;
    var p = t % T;
    var count, typing;
    if (p < typeT) { count = Math.floor(p / 0.12); typing = true; }
    else if (p < typeT + hold) { count = n; typing = false; }
    else if (p < typeT + hold + delT) {
      count = Math.max(0, n - Math.floor((p - typeT - hold) / 0.055) - 1);
      typing = true;
    } else { count = 0; typing = false; }
    ctx.font = '700 ' + fs + 'px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var cw = ctx.measureText('M').width || fs * 0.62;
    var x0 = -38, cy = 0;
    var shown = '> ' + text.slice(0, Math.max(0, count));
    ctx.fillStyle = c.primary;
    ctx.fillText(shown, x0, cy);
    var curW = fs * 0.56, curH = fs * 1.14;
    var cx = x0 + shown.length * cw + 1.8;
    var on = typing ? true : (Math.floor(t * 2.2) % 2 === 0);
    if (on) {
      halo(ctx, cx + curW / 2, cy, curW * 2.4, c.accent, 0.38);
      rr(ctx, cx, cy - curH / 2, curW, curH, 1.4);
      ctx.fillStyle = c.accent; ctx.fill();
    }
  }

  /* 21 ── Focus Frame ────────────────────────────────────────────────── */
  function drawFocusFrame(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var s = 28 + 3.2 * Math.sin(t * 1.8), len = 11;
    var corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    ctx.strokeStyle = c.primary; ctx.lineWidth = sw * 2.4;
    for (var i = 0; i < 4; i++) {
      var sx = corners[i][0], sy = corners[i][1];
      ctx.beginPath();
      ctx.moveTo(sx * s, sy * (s - len));
      ctx.lineTo(sx * s, sy * s);
      ctx.lineTo(sx * (s - len), sy * s);
      ctx.stroke();
    }
    var p = (t / 1.7) % 1;
    ctx.beginPath(); ctx.arc(0, 0, 5 + p * 13, 0, TAU);
    ctx.strokeStyle = rgba(c.accent, Math.pow(1 - p, 1.5) * 0.85);
    ctx.lineWidth = sw * (0.6 + 1.5 * (1 - p));
    ctx.stroke();
    halo(ctx, 0, 0, 11, c.accent, 0.4);
    ctx.beginPath(); ctx.arc(0, 0, 2.8 + 0.5 * Math.sin(t * 3), 0, TAU);
    ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 22 ── Lissajous ──────────────────────────────────────────────────── */
  function drawLissajous(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var A = 32, B = 21, rot = -0.55;
    var cr = Math.cos(rot), sr = Math.sin(rot);
    function PT(th) {
      var x = A * Math.sin(2 * th), y = B * Math.sin(th);
      return [x * cr - y * sr, x * sr + y * cr];
    }
    ctx.beginPath();
    for (var k = 0; k <= 120; k++) {
      var pt = PT(k / 120 * TAU);
      if (k === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.strokeStyle = rgba(c.primary, 0.26); ctx.lineWidth = sw * 1.35; ctx.stroke();
    var head = t * 1.25;
    for (var g = 30; g >= 1; g--) {
      var p = PT(head - g * 0.05);
      var a = Math.pow(1 - g / 31, 1.9) * 0.9;
      ctx.beginPath(); ctx.arc(p[0], p[1], 4.6 * (1 - g / 40), 0, TAU);
      ctx.fillStyle = rgba(c.accent, a); ctx.fill();
    }
    var hp = PT(head);
    halo(ctx, hp[0], hp[1], 16, c.accent, 0.5);
    ctx.beginPath(); ctx.arc(hp[0], hp[1], 4.2, 0, TAU); ctx.fillStyle = c.accent; ctx.fill();
  }

  /* 23 ── Hourglass ──────────────────────────────────────────────────── */
  function drawHourglass(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var cycle = 3.0, p = (t % cycle) / cycle;
    var f, rot;
    if (p < 0.8) { f = 1 - p / 0.8; rot = 0; }
    else {
      var u = (p - 0.8) / 0.2;
      rot = Math.PI * (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
      f = 0;
    }
    ctx.save();
    ctx.rotate(rot);
    var hw = 13, top = -30, bot = 30;
    if (f > 0.004) {
      var yT = -30 + (1 - f) * 27;
      var wT = -hw * yT / 30;
      ctx.beginPath();
      ctx.moveTo(-hw, top); ctx.lineTo(hw, top);
      ctx.lineTo(wT, yT); ctx.lineTo(-wT, yT); ctx.closePath();
      ctx.fillStyle = rgba(c.accent, 0.92); ctx.fill();
    }
    var bf = 1 - f;
    if (bf > 0.004) {
      var yB = 30 - bf * 27;
      var wB = hw * yB / 30;
      ctx.beginPath();
      ctx.moveTo(-hw, bot); ctx.lineTo(hw, bot);
      ctx.lineTo(wB, yB); ctx.lineTo(-wB, yB); ctx.closePath();
      ctx.fillStyle = rgba(c.accent, 0.92); ctx.fill();
      if (p < 0.8 && f > 0.02) {
        for (var d = 0; d < 3; d++) {
          var fp = ((t * 2.2) + d / 3) % 1;
          var fy = fp * Math.max(2, yB);
          ctx.beginPath(); ctx.arc(0, fy, 1.5, 0, TAU);
          ctx.fillStyle = rgba(c.accent, 0.9 * (1 - fp * 0.4)); ctx.fill();
        }
      }
    }
    ctx.strokeStyle = rgba(c.primary, 0.95); ctx.lineWidth = sw * 2.0;
    ctx.beginPath();
    ctx.moveTo(-15, top); ctx.lineTo(15, top);
    ctx.moveTo(-15, bot); ctx.lineTo(15, bot);
    ctx.moveTo(-hw, top); ctx.lineTo(hw, bot);
    ctx.moveTo(hw, top); ctx.lineTo(-hw, bot);
    ctx.stroke();
    ctx.restore();
  }

  /* 24 ── Orbit Ring ─────────────────────────────────────────────────── */
  function drawOrbitRing(ctx, t, E) {
    var c = E.c, sw = E.stroke;
    var R = 26;
    var arcs = [
      { a: t * 1.55, span: 1.25, col: c.primary, w: 4.2, alpha: 0.95 },
      { a: -t * 1.05 + 2.2, span: 1.05, col: c.accent, w: 4.6, alpha: 1 },
      { a: t * 0.6 + 4.4, span: 0.9, col: mix(c.primary, c.muted, 0.55), w: 3.4, alpha: 0.85 }
    ];
    for (var i = 0; i < arcs.length; i++) {
      var A = arcs[i];
      ctx.beginPath(); ctx.arc(0, 0, R, A.a, A.a + A.span);
      ctx.strokeStyle = rgba(A.col, A.alpha); ctx.lineWidth = A.w * sw; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU);
    ctx.fillStyle = rgba(c.accent, 0.9); ctx.fill();
  }

  /* 25 ── Spark Burst ────────────────────────────────────────────────── */
  function drawSparkBurst(ctx, t, E) {
    var c = E.c;
    for (var i = 0; i < 3; i++) {
      var a = t * 1.4 + i * TAU / 3;
      var rad = 25 + 2 * Math.sin(t * 2.2 + i);
      var x = Math.cos(a) * rad, y = Math.sin(a) * rad * 0.9;
      var dcol = i === 2 ? c.accent : c.primary;
      ctx.beginPath(); ctx.arc(x, y, i === 2 ? 2.2 : 2.0, 0, TAU);
      ctx.fillStyle = rgba(dcol, 0.85); ctx.fill();
    }
    var pop = 0.84 + 0.24 * Math.pow(Math.abs(Math.sin(t * 1.9)), 0.7);
    var R = 17 * pop, rot = t * 0.95;
    ctx.save();
    ctx.rotate(rot);
    halo(ctx, 0, 0, R * 2.1, c.accent, 0.42);
    ctx.beginPath();
    for (var k = 0; k < 8; k++) {
      var ang = k * Math.PI / 4;
      var rad = (k % 2 === 0) ? R : R * 0.22;
      var px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = c.accent; ctx.fill();
    ctx.restore();
  }

  /* =====================================================================
   * Metadata (25 items · 01–25 · no gaps)
   * ===================================================================== */

  var CATEGORIES = [
    { id: 'all', ko: '전체' },
    { id: 'geometry', ko: '기하/궤도' },
    { id: 'scan', ko: '파형/스캔' },
    { id: 'ui', ko: '텍스트/UI' },
    { id: 'organic', ko: '물리/유기' }
  ];

  var THEMES = {
    dark: { id: 'dark', ko: '다크', primary: '#F4F4F2', accent: '#FF6B57', muted: '#5A5A60', bg: 'transparent', pageBg: '#0B0B0E' },
    light: { id: 'light', ko: '라이트', primary: '#1A1A1A', accent: '#FF6B57', muted: '#5A5A60', bg: 'transparent', pageBg: '#FFFFFF' },
    paper: { id: 'paper', ko: '한지 크림', primary: '#2B2620', accent: '#FF6B57', muted: '#8E8271', bg: 'transparent', pageBg: '#F4F0E8' }
  };

  var ACCENTS = [
    { id: 'coral', ko: '코랄', hex: '#FF6B57' },
    { id: 'blue', ko: '블루', hex: '#4C8DFF' },
    { id: 'emerald', ko: '에메랄드', hex: '#1FC98A' },
    { id: 'gold', ko: '골드', hex: '#F2B33D' },
    { id: 'purple', ko: '퍼플', hex: '#A77BFF' }
  ];

  var DEFS = [
    { no: 1, id: 'pulse-core', name: 'Pulse Core', ko: '펄스 코어', category: 'geometry', still: 0.95,
      descKo: '중심 코어가 숨 쉬듯 맥동하고 동심원 펄스가 바깥으로 퍼져 나가요.',
      uses: ['AI 답변 대기', '로딩 화면', '채팅 상태'], draw: drawPulseCore },
    { no: 2, id: 'token-stream', name: 'Token Stream', ko: '토큰 스트림', category: 'ui', still: 1.1,
      descKo: '토큰 캡슐 세 줄이 생성되듯 왼쪽에서 오른쪽으로 흐르며 색과 길이를 바꿔요.',
      uses: ['텍스트 생성 중', 'AI 채팅', '업로드'], draw: drawTokenStream },
    { no: 3, id: 'matrix-scan', name: 'Matrix Scan', ko: '매트릭스 스캔', category: 'scan', still: 0.9,
      descKo: '4×4 도트 매트릭스를 대각선 스캔 파동이 밝기와 크기를 바꾸며 지나가요.',
      uses: ['데이터 분석 중', '스캔·검사', '로딩'], draw: drawMatrixScan },
    { no: 4, id: 'orbital-pair', name: 'Orbital Pair', ko: '오비탈 페어', category: 'geometry', still: 0.9,
      descKo: '기울어진 타원 궤도 위 두 광점이 잔상을 남기며 반대편에서 공전해요.',
      uses: ['연결·동기화', 'AI 대기', '허브 로딩'], draw: drawOrbitalPair },
    { no: 5, id: 'neural-spark', name: 'Neural Spark', ko: '뉴럴 스파크', category: 'geometry', still: 0.95,
      descKo: '3계층 노드망을 따라 간선이 켜지고 신호 스파크가 전달돼요.',
      uses: ['AI 추론 중', '신경망·검색', '분석'], draw: drawNeuralSpark },
    { no: 6, id: 'waveform', name: 'Waveform', ko: '웨이브폼', category: 'scan', still: 0.9,
      descKo: '가운데가 큰 9개 세로 막대가 음성 파형처럼 리듬 타요.',
      uses: ['음성 인식', '녹음 중', '음성 합성'], draw: drawWaveform },
    { no: 7, id: 'phase-dial', name: 'Phase Dial', ko: '페이즈 다이얼', category: 'geometry', still: 0.9,
      descKo: '16개 방사형 눈금이 시계 방향으로 하나씩 켜지며 회전해요.',
      uses: ['진행률 표시', '분석 중', '로딩'], draw: drawPhaseDial },
    { no: 8, id: 'pendulum', name: 'Pendulum', ko: '펜듈럼', category: 'organic', still: 0.9,
      descKo: '고정된 피벗에 매달린 진자가 부드럽게 흔들리며 잔상 꼬리를 남겨요.',
      uses: ['생각 중', '집중 대기', '타이머'], draw: drawPendulum },
    { no: 9, id: 'cube-wire', name: 'Cube Wire', ko: '큐브 와이어', category: 'geometry', still: 0.9,
      descKo: '3D 투영 와이어프레임 정육면체가 연속 회전하고 중심에 작은 코어가 숨 쉬어요.',
      uses: ['3D·공간 로딩', '모델 처리 중', '허브 로딩'], draw: drawCubeWire },
    { no: 10, id: 'folding-grid', name: 'Folding Grid', ko: '폴딩 그리드', category: 'ui', still: 0.9,
      descKo: '2×2 타일이 시계 방향으로 하나씩 3D 플립하며 강조색으로 바뀌어요.',
      uses: ['단계 처리', '앱 타일 로딩', '버튼 대기'], draw: drawFoldingGrid },
    { no: 11, id: 'ripple-ping', name: 'Ripple Ping', ko: '리플 핑', category: 'scan', still: 0.9,
      descKo: '중심 점에서 소나 링 세 겹이 동심원으로 퍼져 나가요.',
      uses: ['감지·탐색', '알림 대기', '로딩'], draw: drawRipplePing },
    { no: 12, id: 'cipher-lock', name: 'Cipher Lock', ko: '사이퍼 락', category: 'ui', still: 1.58, defaultText: 'SYNC',
      descKo: '단어의 글자가 글리프 스크램블을 거쳐 한 글자씩 잠겨요. 문구를 바꿀 수 있어요.',
      uses: ['AI 답변 생성', '보안·인증', '제목 로딩'], draw: drawCipherLock },
    { no: 13, id: 'shimmer-bar', name: 'Shimmer Bar', ko: '시머 바', category: 'ui', still: 0.9,
      descKo: '둥근 카드의 스켈레톤 세 줄 위로 빛줄기 시머가 쓸고 지나가요.',
      uses: ['카드 로딩', '목록 불러오기', 'AI 요약 대기'], draw: drawShimmerBar },
    { no: 14, id: 'liquid-merge', name: 'Liquid Merge', ko: '리퀴드 머지', category: 'organic', still: 2.77, svg: true,
      descKo: '두 원이 가까워졌다 멀어지며 액체처럼 융합하고 분리돼요. SVG 고이 필터.',
      uses: ['AI 생각 중', '연결 중', '브랜드 로딩'], draw: drawLiquidMerge, svgInit: svgLiquidMerge },
    { no: 15, id: 'radar-sweep', name: 'Radar Sweep', ko: '레이더 스윕', category: 'scan', still: 0.9,
      descKo: '동심원 레이더 위로 부채꼴 빔이 돌고 탐지 점이 반짝여요.',
      uses: ['검색·탐색 중', '모니터링', '보안 점검'], draw: drawRadarSweep },
    { no: 16, id: 'step-ladder', name: 'Step Ladder', ko: '스텝 래더', category: 'scan', still: 0.9,
      descKo: '가로 바 4개가 위에서 아래로 차례로 채워지고 현재 단계가 강조돼요.',
      uses: ['진행 단계', '설문·퀴즈', '온보딩'], draw: drawStepLadder },
    { no: 17, id: 'prism-split', name: 'Prism Split', ko: '프리즘 스플릿', category: 'scan', still: 0.9,
      descKo: '왼쪽 백색 점에서 파랑·흰색·코랄 세 갈래 빛줄기가 갈라져 흘러요.',
      uses: ['분기 처리', 'AI 프롬프트', '시각 아이덴티티'], draw: drawPrismSplit },
    { no: 18, id: 'morph-poly', name: 'Morph Poly', ko: '모프 폴리', category: 'organic', still: 0.9,
      descKo: '둥근 다각형 윤곽선이 유기적으로 모핑·회전하고 중심 코어가 맥동해요.',
      uses: ['생각 중', '생성 대기', '브랜드 로딩'], draw: drawMorphPoly },
    { no: 19, id: 'elastic-dots', name: 'Elastic Dots', ko: '엘라스틱 닷', category: 'organic', still: 0.72,
      descKo: '점 세 개가 사인파로 통통 튀며 스쿼시 & 스트레치로 탄성을 살려요.',
      uses: ['가벼운 로딩', '챗봇 대기', '업로드'], draw: drawElasticDots },
    { no: 20, id: 'type-cursor', name: 'Type Cursor', ko: '타입 커서', category: 'ui', still: 1.05, defaultText: 'THINK',
      descKo: '> THINK 같은 문구가 타이핑·삭제를 반복하고 블록 커서가 깜빡여요. 문구를 바꿀 수 있어요.',
      uses: ['AI 생각 중', '터미널·코드', '히어로 문구'], draw: drawTypeCursor },
    { no: 21, id: 'focus-frame', name: 'Focus Frame', ko: '포커스 프레임', category: 'ui', still: 0.9,
      descKo: '네 모서리 L 브래킷이 숨 쉬듯 오르내리고 중앙 핑 코어가 반짝여요.',
      uses: ['스캔·캡처', 'AI 시선', '포커스 대기'], draw: drawFocusFrame },
    { no: 22, id: 'lissajous', name: 'Lissajous', ko: '리사주', category: 'scan', still: 0.9,
      descKo: '8자 리사주 곡선 위를 혜성 점이 꼬리를 남기며 달려요.',
      uses: ['생각 중', '궤도 로딩', '음악·사운드'], draw: drawLissajous },
    { no: 23, id: 'hourglass', name: 'Hourglass', ko: '아워글래스', category: 'organic', still: 1.0,
      descKo: '모래시계의 모래가 위에서 아래로 흐른 뒤 회전하며 뒤집혀요.',
      uses: ['시간 대기', '타이머', '집중 모드'], draw: drawHourglass },
    { no: 24, id: 'orbit-ring', name: 'Orbit Ring', ko: '오비트 링', category: 'geometry', still: 0.9,
      descKo: '분할된 호 세 개가 서로 다른 속도와 방향으로 궤도를 돌아요.',
      uses: ['AI 대기', '동시 작업', '로딩'], draw: drawOrbitRing },
    { no: 25, id: 'spark-burst', name: 'Spark Burst', ko: '스파크 버스트', category: 'organic', still: 0.9,
      descKo: '4각 별이 팝처럼 회전하며 작은 점들이 주위를 공전해요.',
      uses: ['완료·반짝', 'AI 생성 중', '강조 로딩'], draw: drawSparkBurst }
  ];

  var BY_ID = {};
  for (var _i = 0; _i < DEFS.length; _i++) BY_ID[DEFS[_i].id] = DEFS[_i];
  var CAT_KO = {};
  for (var _j = 0; _j < CATEGORIES.length; _j++) CAT_KO[CATEGORIES[_j].id] = CATEGORIES[_j].ko;

  /* =====================================================================
   * Option resolution
   * ===================================================================== */

  var DEFAULTS = {
    theme: 'dark', accent: null, primary: null, muted: null, bg: null,
    size: 84, speed: 1, stroke: 1, text: null, paused: false,
    reducedMotion: 'auto', state: 'thinking', ariaLabel: null
  };

  var STATE_SPEED = { thinking: 1, idle: 0.55, active: 1.45, done: 0.35 };
  var STATE_ALPHA = { thinking: 1, idle: 0.72, active: 1, done: 1 };

  function resolveOptions(opts, def) {
    opts = opts || {};
    var themeName = THEMES[opts.theme] ? opts.theme : 'dark';
    var th = THEMES[themeName];
    var size = clamp(Number(opts.size == null ? DEFAULTS.size : opts.size) || 84, 32, 240);
    var speed = clamp(Number(opts.speed == null ? DEFAULTS.speed : opts.speed), 0.25, 3);
    var stroke = clamp(Number(opts.stroke == null ? DEFAULTS.stroke : opts.stroke), 0.6, 2);
    var state = STATE_SPEED[opts.state] ? opts.state : 'thinking';
    var text = opts.text == null || String(opts.text) === '' ? (def && def.defaultText ? def.defaultText : '') : String(opts.text).slice(0, 18);
    return {
      theme: themeName,
      accent: opts.accent || th.accent,
      primary: opts.primary || th.primary,
      muted: opts.muted || th.muted,
      bg: opts.bg || 'transparent',
      size: size,
      speed: speed,
      stroke: stroke,
      text: text,
      paused: !!opts.paused,
      reducedMotion: opts.reducedMotion === 'off' ? 'off' : 'auto',
      state: state,
      ariaLabel: opts.ariaLabel || null
    };
  }

  /* =====================================================================
   * Runtime
   * ===================================================================== */

  var INSTANCES = [];
  var running = false, lastTs = 0, uidSeq = 0;
  var mqList = null;

  function injectCSS() {
    if (typeof document === 'undefined' || document.getElementById('motion-loaders-css')) return;
    var st = document.createElement('style');
    st.id = 'motion-loaders-css';
    st.textContent =
      '.ml-host{position:relative;display:inline-block;line-height:0;vertical-align:middle;flex:none;box-sizing:border-box}' +
      '.ml-host>canvas,.ml-host>svg{display:block;width:100%;height:100%;overflow:visible}' +
      '.ml-host .ml-ring{position:absolute;left:5%;top:5%;right:5%;bottom:5%;border-radius:50%;border:2px solid var(--ml-accent,#FF6B57);opacity:0;pointer-events:none}' +
      '.ml-host.ml-done .ml-ring{animation:mlDone .9s ease-out 1}' +
      '@keyframes mlDone{0%{opacity:.95;transform:scale(.55)}100%{opacity:0;transform:scale(1.32)}}';
    (document.head || document.documentElement).appendChild(st);
  }

  function prefersReduced() {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function isStatic(inst) {
    return inst.opts.reducedMotion !== 'off' && prefersReduced();
  }

  function render(inst) {
    var E = inst.E, def = inst.def;
    if (inst.dead) return;
    if (def.svg) {
      if (inst.svg) { try { def.draw(inst.svg, inst.t, E); } catch (e) {} }
      return;
    }
    var cv = inst.canvas, ctx = inst.ctx;
    if (!ctx) return;
    var W = cv.width, H = cv.height;
    var k = W / 100;
    ctx.setTransform(k, 0, 0, W === H ? k : H / 100, W / 2, H / 2);
    ctx.globalAlpha = 1;
    ctx.clearRect(-50, -50, 100, 100);
    if (inst.opts.bg && inst.opts.bg !== 'transparent') {
      ctx.fillStyle = inst.opts.bg;
      ctx.fillRect(-50, -50, 100, 100);
    }
    ctx.globalAlpha = STATE_ALPHA[inst.state] || 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    try { def.draw(ctx, inst.t, E); } catch (e) {}
    ctx.globalAlpha = 1;
  }

  function kick() {
    if (running) return;
    if (typeof requestAnimationFrame === 'undefined') return;
    running = true;
    lastTs = 0;
    requestAnimationFrame(tick);
  }

  function tick(ts) {
    running = false;
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    var any = false;
    for (var i = 0; i < INSTANCES.length; i++) {
      var inst = INSTANCES[i];
      if (inst.dead) continue;
      if (inst.paused || isStatic(inst)) continue;
      var sm = STATE_SPEED[inst.state] || 1;
      inst.t += dt * inst.opts.speed * sm;
      render(inst);
      any = true;
    }
    if (any) {
      running = true;
      requestAnimationFrame(tick);
    }
  }

  function retriggerDone(inst) {
    if (!inst.host) return;
    inst.host.classList.remove('ml-done');
    void inst.host.offsetWidth;
    inst.host.classList.add('ml-done');
    if (inst._doneTimer) clearTimeout(inst._doneTimer);
    inst._doneTimer = setTimeout(function () {
      if (inst.host) inst.host.classList.remove('ml-done');
    }, 1000);
  }

  function applyOptions(inst, raw, first) {
    var def = inst.def, opts = inst.opts, k;
    var prevState = inst.state;
    for (k in raw) {
      if (Object.prototype.hasOwnProperty.call(raw, k) && k in DEFAULTS) opts[k] = raw[k];
    }
    var eff = resolveOptions(opts, def);
    inst.opts = eff;
    inst.paused = eff.paused;
    inst.state = eff.state;

    // host box
    inst.host.style.width = eff.size + 'px';
    inst.host.style.height = eff.size + 'px';
    inst.host.style.background = eff.bg && eff.bg !== 'transparent' ? eff.bg : 'transparent';
    inst.host.style.opacity = STATE_ALPHA[eff.state] || 1;
    inst.host.style.setProperty('--ml-accent', eff.accent);
    inst.host.dataset.state = eff.state;
    inst.host.dataset.theme = eff.theme;
    inst.host.setAttribute('aria-label', eff.ariaLabel || (def.name + ' — ' + def.descKo));

    // E payload for draw functions
    inst.E = {
      c: { accent: eff.accent, primary: eff.primary, muted: eff.muted },
      stroke: eff.stroke,
      size: eff.size,
      text: eff.text,
      state: eff.state,
      no: def.no,
      uid: inst.uid
    };

    if (def.svg) {
      var svgNs = 'http://www.w3.org/2000/svg';
      var svgEl = inst.host.querySelector('svg');
      if (!svgEl) {
        svgEl = document.createElementNS(svgNs, 'svg');
        svgEl.setAttribute('viewBox', '-50 -50 100 100');
        svgEl.setAttribute('aria-hidden', 'true');
        inst.host.appendChild(svgEl);
      }
      svgEl.innerHTML = def.svgInit(inst.E);
      inst.svg = svgEl;
    } else {
      if (!inst.canvas) {
        var dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 3);
        var px = Math.max(1, Math.round(eff.size * dpr));
        var cv = document.createElement('canvas');
        cv.width = px; cv.height = px;
        cv.style.width = '100%'; cv.style.height = '100%';
        inst.host.appendChild(cv);
        inst.canvas = cv;
        inst.ctx = cv.getContext('2d');
      }
      var dpr2 = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 3);
      var want = Math.max(1, Math.round(eff.size * dpr2));
      if (inst.canvas.width !== want) { inst.canvas.width = want; inst.canvas.height = want; }
    }

    if (!first && eff.state === 'done' && prevState !== 'done') retriggerDone(inst);
    if (first && eff.state === 'done') retriggerDone(inst);

    render(inst);
  }

  function destroy(inst) {
    inst.dead = true;
    if (inst._doneTimer) clearTimeout(inst._doneTimer);
    var idx = INSTANCES.indexOf(inst);
    if (idx >= 0) INSTANCES.splice(idx, 1);
    if (inst.host && inst.host.parentNode) inst.host.parentNode.removeChild(inst.host);
  }

  function mount(target, id, options) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) throw new Error('MotionLoaders.mount: target element not found');
    var def = BY_ID[id];
    if (!def) throw new Error('MotionLoaders.mount: unknown loader id "' + id + '"');
    injectCSS();

    var inst = {
      id: id, def: def, el: el, opts: {}, t: def.still != null ? def.still : 0.9,
      paused: false, state: 'thinking', host: null, canvas: null, ctx: null, svg: null,
      E: null, uid: ++uidSeq, dead: false, _doneTimer: 0
    };
    inst.host = document.createElement('span');
    inst.host.className = 'ml-host ml-' + id;
    inst.host.setAttribute('role', 'img');
    var ring = document.createElement('i');
    ring.className = 'ml-ring';
    ring.setAttribute('aria-hidden', 'true');
    inst.host.appendChild(ring);
    el.appendChild(inst.host);

    var initial = {};
    for (var kk in options) if (Object.prototype.hasOwnProperty.call(options, kk)) initial[kk] = options[kk];
    applyOptions(inst, initial, true);

    INSTANCES.push(inst);
    kick();

    return {
      id: id,
      el: inst.host,
      host: inst.host,
      update: function (o) {
        applyOptions(inst, o || {}, false);
        kick();
        return this;
      },
      pause: function () { inst.paused = true; return this; },
      resume: function () { inst.paused = false; kick(); return this; },
      toggle: function () { inst.paused = !inst.paused; if (!inst.paused) kick(); return !inst.paused; },
      setState: function (s) {
        if (!STATE_SPEED[s]) s = 'thinking';
        applyOptions(inst, { state: s }, false);
        if (s === 'done') retriggerDone(inst);
        kick();
        return this;
      },
      getOptions: function () { return JSON.parse(JSON.stringify(inst.opts)); },
      getState: function () { return inst.state; },
      isPaused: function () { return inst.paused; },
      destroy: function () { destroy(inst); }
    };
  }

  /* =====================================================================
   * Public metadata API
   * ===================================================================== */

  function list() {
    return DEFS.map(function (d) {
      return {
        no: d.no, id: d.id, name: d.name, ko: d.ko,
        category: d.category, categoryKo: CAT_KO[d.category] || d.category,
        descKo: d.descKo, uses: d.uses.slice(),
        defaultText: d.defaultText || null,
        hasText: !!d.defaultText,
        svg: !!d.svg
      };
    });
  }

  function get(id) { return BY_ID[id] || null; }

  /* =====================================================================
   * Standalone snippet generator — one loader, one copy-pasteable HTML file
   * ===================================================================== */

  function jsonSafe(v) {
    return JSON.stringify(v).replace(/</g, '\\u003c');
  }

  function snippet(id, options) {
    var def = BY_ID[id];
    if (!def) throw new Error('MotionLoaders.snippet: unknown loader id "' + id + '"');
    var o = resolveOptions(options || {}, def);
    var opt = {
      theme: o.theme, accent: o.accent, primary: o.primary, muted: o.muted, bg: o.bg,
      size: o.size, speed: o.speed, stroke: o.stroke, text: o.text,
      paused: o.paused, reducedMotion: o.reducedMotion, state: o.state
    };
    var pageBg = THEMES[o.theme].pageBg;
    var helpers = 'var TAU = Math.PI * 2;\n' + HELPERS.map(function (f) { return f.toString(); }).join('\n');
    var defSrc = '{ no: ' + def.no + ', id: ' + jsonSafe(def.id) + ', name: ' + jsonSafe(def.name) +
      ', ko: ' + jsonSafe(def.ko) + ', svg: ' + (def.svg ? 'true' : 'false') +
      ', still: ' + (def.still != null ? def.still : 0.9) +
      ',\n  draw: ' + def.draw.toString() +
      (def.svgInit ? ',\n  svgInit: ' + def.svgInit.toString() : '') + ' }';
    var title = def.no + '. ' + def.name + ' — ' + def.ko + ' · MotionLoaders';

    var out =
'<!doctype html>\n' +
'<html lang="ko">\n' +
'<head>\n' +
'<meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
'<title>' + title + '</title>\n' +
'<style>\n' +
'  html, body { height: 100%; margin: 0; }\n' +
'  body { display: grid; place-items: center; background: ' + pageBg + '; }\n' +
'  #ml-root { display: grid; place-items: center; }\n' +
'  .ml-host { position: relative; display: inline-block; line-height: 0; }\n' +
'  .ml-host > canvas, .ml-host > svg { display: block; width: 100%; height: 100%; overflow: visible; }\n' +
'</style>\n' +
'</head>\n' +
'<body>\n' +
'<div id="ml-root"></div>\n' +
'<script>\n' +
'(function () {\n' +
'  var OPT = ' + jsonSafe(opt) + ';\n' +
'  var DEF = ' + defSrc + ';\n' +
'  ' + helpers.replace(/\n/g, '\n  ') + '\n' +
'  var STATE_SPEED = { thinking: 1, idle: 0.55, active: 1.45, done: 0.35 };\n' +
'  var STATE_ALPHA = { thinking: 1, idle: 0.72, active: 1, done: 1 };\n' +
'  var root = document.getElementById("ml-root") || document.body;\n' +
'  var host = document.createElement("span");\n' +
'  host.className = "ml-host";\n' +
'  host.style.width = OPT.size + "px";\n' +
'  host.style.height = OPT.size + "px";\n' +
'  host.style.background = OPT.bg && OPT.bg !== "transparent" ? OPT.bg : "transparent";\n' +
'  host.setAttribute("role", "img");\n' +
'  host.setAttribute("aria-label", "로딩 모션: " + DEF.name);\n' +
'  root.appendChild(host);\n' +
'  var E = { c: { accent: OPT.accent, primary: OPT.primary, muted: OPT.muted }, stroke: OPT.stroke, size: OPT.size, text: OPT.text, state: OPT.state || "thinking", no: DEF.no, uid: 0 };\n' +
'  var cv, ctx, svg;\n' +
'  if (DEF.svg) {\n' +
'    var tmp = document.createElement("div");\n' +
'    tmp.innerHTML = \'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" width="100%" height="100%">\' + DEF.svgInit(E) + "</svg>";\n' +
'    svg = tmp.firstChild;\n' +
'    host.appendChild(svg);\n' +
'  } else {\n' +
'    cv = document.createElement("canvas");\n' +
'    var dpr = Math.min(window.devicePixelRatio || 1, 3);\n' +
'    cv.width = Math.max(1, Math.round(OPT.size * dpr));\n' +
'    cv.height = cv.width;\n' +
'    cv.style.width = "100%"; cv.style.height = "100%"; cv.style.display = "block";\n' +
'    host.appendChild(cv);\n' +
'    ctx = cv.getContext("2d");\n' +
'  }\n' +
'  host.style.opacity = STATE_ALPHA[E.state] || 1;\n' +
'  var t = DEF.still, last = 0, paused = !!OPT.paused;\n' +
'  function render() {\n' +
'    if (DEF.svg) { DEF.draw(svg, t, E); return; }\n' +
'    var W = cv.width, k = W / 100;\n' +
'    ctx.setTransform(k, 0, 0, k, W / 2, W / 2);\n' +
'    ctx.globalAlpha = 1;\n' +
'    ctx.clearRect(-50, -50, 100, 100);\n' +
'    if (OPT.bg && OPT.bg !== "transparent") { ctx.fillStyle = OPT.bg; ctx.fillRect(-50, -50, 100, 100); }\n' +
'    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.shadowBlur = 0;\n' +
'    ctx.globalAlpha = STATE_ALPHA[E.state] || 1;\n' +
'    DEF.draw(ctx, t, E);\n' +
'    ctx.globalAlpha = 1;\n' +
'  }\n' +
'  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;\n' +
'  var reduce = OPT.reducedMotion !== "off" && mq && mq.matches;\n' +
'  window.__motionLoader = {\n' +
'    el: host,\n' +
'    pause: function () { paused = true; },\n' +
'    resume: function () { paused = false; last = 0; kick(); },\n' +
'    setState: function (s) { E.state = s; host.style.opacity = STATE_ALPHA[s] || 1; render(); },\n' +
'    update: function (o) {\n' +
'      Object.assign(OPT, o || {});\n' +
'      if (o && o.accent) E.c.accent = o.accent;\n' +
'      render();\n' +
'    },\n' +
'    destroy: function () { if (host.parentNode) host.parentNode.removeChild(host); }\n' +
'  };\n' +
'  render();\n' +
'  if (reduce || paused) return;\n' +
'  function kick() { last = 0; requestAnimationFrame(frame); }\n' +
'  function frame(ts) {\n' +
'    if (paused) { last = 0; return; }\n' +
'    if (!last) last = ts;\n' +
'    var dt = Math.min(0.05, (ts - last) / 1000);\n' +
'    last = ts;\n' +
'    t += dt * (OPT.speed || 1) * (STATE_SPEED[E.state] || 1);\n' +
'    render();\n' +
'    requestAnimationFrame(frame);\n' +
'  }\n' +
'  requestAnimationFrame(frame);\n' +
'})();\n' +
'<\/script>\n' +
'</body>\n' +
'</html>\n';
    return out;
  }

  return {
    version: VERSION,
    mount: mount,
    list: list,
    get: get,
    snippet: snippet,
    themes: THEMES,
    accents: ACCENTS,
    categories: CATEGORIES,
    states: ['thinking', 'idle', 'active', 'done']
  };
});

/* --- ESM exports (motion-loaders.mjs) ------------------------------------ */
const __ML = globalThis.MotionLoaders;
export default __ML;
export const version = __ML.version;
export const mount = __ML.mount;
export const list = __ML.list;
export const get = __ML.get;
export const snippet = __ML.snippet;
export const themes = __ML.themes;
export const accents = __ML.accents;
export const categories = __ML.categories;
export const states = __ML.states;
