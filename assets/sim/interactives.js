/* netcn Ask · 交互式原理模块（原生 JS / Canvas，无第三方依赖） */
(function () {
  'use strict';

  var HOSTS = document.querySelectorAll('.nc-sim[data-sim]');
  if (!HOSTS.length) return;

  function isEn() {
    var r = document.documentElement;
    return r.getAttribute('data-nc-lang') === 'en' || r.getAttribute('lang') === 'en';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c];
    });
  }
  function bi(zh, en) {
    return '<span class="lang-zh">' + esc(zh) + '</span><span class="lang-en">' + esc(en) + '</span>';
  }
  function fmt(v, d) {
    if (!isFinite(v)) return '—';
    d = d == null ? 2 : d;
    return Number(v).toLocaleString(isEn() ? 'en-US' : 'zh-CN', {maximumFractionDigits: d});
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fitCanvas(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(260, Math.round(rect.width || 520));
    var h = Math.max(190, Math.round(rect.height || 230));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return {ctx: ctx, w: w, h: h};
  }
  function colors() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return dark ? {fg: '#e2e8f0', dim: '#94a3b8', grid: 'rgba(148,163,184,.25)', bg: 'rgba(15,23,42,.55)'}
      : {fg: '#0f172a', dim: '#64748b', grid: 'rgba(100,116,139,.2)', bg: 'rgba(255,255,255,.72)'};
  }
  function arrow(ctx, x1, y1, x2, y2, color, width) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width || 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    var a = Math.atan2(y2 - y1, x2 - x1), s = 6;
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - s * Math.cos(a - 0.42), y2 - s * Math.sin(a - 0.42));
    ctx.lineTo(x2 - s * Math.cos(a + 0.42), y2 - s * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
  }
  function label(ctx, text, x, y, color, align, font) {
    ctx.fillStyle = color || colors().fg;
    ctx.font = font || '12px system-ui,sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }
  function logGamma(z) {
    var g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1; var x = c[0];
    for (var i = 1; i < g + 2; i++) x += c[i] / (z + i);
    var t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }
  function logC(n, k) { return logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1); }

  /* ---------- module definitions ---------- */
  var MODS = {};

  MODS.lens = {
    controls: [
      {id: 'do', zh: '物距 u', en: 'Object distance u', min: 6, max: 120, step: 1, value: 45, unit: 'cm'},
      {id: 'f', zh: '焦距 f', en: 'Focal length f', min: 5, max: 60, step: 1, value: 20, unit: 'cm'}
    ],
    presets: [{zh: 'u > 2f', en: 'u > 2f', values: {do: 60, f: 20}}, {zh: 'u < f', en: 'u < f', values: {do: 12, f: 20}}],
    outputs: [{id: 'di', zh: '像距 v', en: 'Image distance v'}, {id: 'm', zh: '放大率 m', en: 'Magnification m'}, {id: 'type', zh: '成像性质', en: 'Image type'}],
    compute: function (v) {
      var u = v.do, f = v.f, den = 1 / f - 1 / u;
      var di = Math.abs(den) < 1e-6 ? Infinity : 1 / den;
      var m = isFinite(di) ? -di / u : Infinity;
      var type = !isFinite(di) ? (isEn() ? 'Parallel rays' : '平行光出射') : (di > 0 ? (isEn() ? 'Real, inverted' : '实像，倒立') : (isEn() ? 'Virtual, upright' : '虚像，正立'));
      return {di: di, m: m, type: type};
    },
    format: function (o) {
      return {di: isFinite(o.di) ? fmt(o.di, 1) + ' cm' : '∞', m: isFinite(o.m) ? fmt(o.m, 2) + '×' : '—', type: o.type};
    },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), u = v.do, f = v.f, den = 1 / f - 1 / u, di = Math.abs(den) < 1e-6 ? 1e6 : 1 / den;
      var mx = w / 2, hy = h / 2;
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(16, hy); ctx.lineTo(w - 16, hy); ctx.stroke();
      ctx.strokeStyle = c.dim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx, 22); ctx.lineTo(mx, h - 22); ctx.stroke();
      label(ctx, isEn() ? 'lens' : '透镜', mx + 8, 28, c.dim);
      var maxSpan = Math.max(u, Math.abs(isFinite(di) ? di : u), 2 * f) * 1.15;
      var scale = Math.min((w * 0.44) / Math.max(u, 1), (w * 0.46) / Math.max(Math.abs(di), 10));
      scale = Math.min(scale, (w * 0.45) / maxSpan);
      var objX = mx - u * scale, imgX = mx + clamp(di, -maxSpan, maxSpan) * scale;
      var fpx = f * scale;
      [mx - fpx, mx + fpx].forEach(function (x) { ctx.fillStyle = c.dim; ctx.beginPath(); ctx.arc(x, hy, 3, 0, 6.3); ctx.fill(); });
      label(ctx, 'F', mx - fpx, hy - 12, c.dim, 'center'); label(ctx, 'F', mx + fpx, hy - 12, c.dim, 'center');
      var objH = 38;
      arrow(ctx, objX, hy, objX, hy - objH, '#0e7490', 3);
      label(ctx, isEn() ? 'object' : '物', objX, hy + 14, '#0e7490', 'center');
      if (isFinite(di)) {
        var m = -di / u, imgH = clamp(objH * m, -h * 0.36, h * 0.36);
        var real = di > 0;
        ctx.strokeStyle = real ? '#dc2626' : '#7c3aed'; ctx.fillStyle = real ? '#dc2626' : '#7c3aed'; ctx.lineWidth = 3;
        if (!real) ctx.setLineDash([5, 4]);
        arrow(ctx, imgX, hy, imgX, hy + imgH, ctx.strokeStyle, 3);
        ctx.setLineDash([]);
        ctx.strokeStyle = real ? 'rgba(220,38,38,.45)' : 'rgba(124,58,237,.45)'; ctx.lineWidth = 1;
        [[objX, hy - objH, imgX, hy + imgH], [objX, hy - objH, mx, hy], [mx, hy, imgX, hy + imgH]].forEach(function (seg) {
          ctx.beginPath(); ctx.moveTo(seg[0], seg[1]); ctx.lineTo(seg[2], seg[3]); ctx.stroke();
        });
        label(ctx, isEn() ? 'image' : '像', imgX, hy + imgH + (imgH > 0 ? 14 : -14), ctx.strokeStyle, 'center');
      } else {
        label(ctx, isEn() ? 'image at infinity' : '像在无穷远', mx + 12, hy + 34, c.dim);
      }
      label(ctx, 'u = ' + fmt(u, 0) + ' cm', mx - 8, h - 16, c.dim, 'right');
    }
  };

  MODS.refraction = {
    controls: [
      {id: 'a', zh: '入射角 θ₁', en: 'Incident angle θ₁', min: 0, max: 89, step: 1, value: 35, unit: '°'},
      {id: 'n1', kind: 'select', zh: '入射介质 n₁', en: 'From medium n₁', options: [{value: 1, zh: '空气 1.00', en: 'Air 1.00'}, {value: 1.5, zh: '玻璃 1.50', en: 'Glass 1.50'}, {value: 1.33, zh: '水 1.33', en: 'Water 1.33'}], value: 1},
      {id: 'n2', kind: 'select', zh: '折射介质 n₂', en: 'To medium n₂', options: [{value: 1, zh: '空气 1.00', en: 'Air 1.00'}, {value: 1.33, zh: '水 1.33', en: 'Water 1.33'}, {value: 1.5, zh: '玻璃 1.50', en: 'Glass 1.50'}, {value: 2.42, zh: '钻石 2.42', en: 'Diamond 2.42'}], value: 1.5}
    ],
    presets: [{zh: '空气 → 水', en: 'Air → water', values: {n1: 1, n2: 1.33, a: 45}}, {zh: '玻璃 → 空气', en: 'Glass → air', values: {n1: 1.5, n2: 1, a: 50}}],
    outputs: [{id: 'a2', zh: '折射角 θ₂', en: 'Refracted angle θ₂'}, {id: 'crit', zh: '临界角 θc', en: 'Critical angle θc'}, {id: 'state', zh: '现象', en: 'Behavior'}],
    compute: function (v) {
      var a = v.a * Math.PI / 180, n1 = +v.n1, n2 = +v.n2;
      var s2 = n1 / n2 * Math.sin(a), tir = s2 > 1;
      var a2 = tir ? null : Math.asin(clamp(s2, -1, 1));
      var crit = n1 > n2 ? Math.asin(n2 / n1) : null;
      var state = tir ? (isEn() ? 'Total internal reflection' : '全反射') : (isEn() ? 'Refraction + partial reflection' : '折射 + 部分反射');
      return {a2: a2 == null ? null : a2 * 180 / Math.PI, crit: crit == null ? null : crit * 180 / Math.PI, state: state, tir: tir};
    },
    format: function (o) {
      return {a2: o.a2 == null ? '—' : fmt(o.a2, 1) + '°', crit: o.crit == null ? '—' : fmt(o.crit, 1) + '°', state: o.state};
    },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), a = (+v.a) * Math.PI / 180, n1 = +v.n1, n2 = +v.n2;
      var mx = w / 2, my = h / 2 + 10;
      ctx.fillStyle = 'rgba(14,116,144,.08)'; ctx.fillRect(0, 0, w, my);
      ctx.fillStyle = 'rgba(99,102,241,.10)'; ctx.fillRect(0, my, w, h - my);
      ctx.strokeStyle = c.dim; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(20, my); ctx.lineTo(w - 20, my); ctx.stroke();
      ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(mx, 16); ctx.lineTo(mx, h - 16); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, 'θ₁', mx - 34, my - 36, c.fg, 'right'); label(ctx, 'θ₂', mx + 34, my + 36, c.fg, 'left');
      var len = 105;
      var ix = mx - Math.sin(a) * len, iy = my - Math.cos(a) * len;
      arrow(ctx, ix, iy, mx, my, '#0e7490', 2.5);
      var s2 = n1 / n2 * Math.sin(a);
      if (s2 <= 1) {
        var a2 = Math.asin(s2), rx = mx + Math.sin(a2) * len, ry = my + Math.cos(a2) * len;
        arrow(ctx, mx, my, rx, ry, '#dc2626', 2.5);
      } else {
        var rfx = mx + Math.sin(a) * len, rfy = my - Math.cos(a) * len;
        arrow(ctx, mx, my, rfx, rfy, '#7c3aed', 2.5);
        label(ctx, isEn() ? 'TIR' : '全反射', mx + 14, my - 26, '#7c3aed');
      }
      function lab(txt, x, y) {
        ctx.fillStyle = c.fg; ctx.font = '13px system-ui,sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(txt, x, y);
      }
      lab('n₁ = ' + n1, 16, 22); lab('n₂ = ' + n2, 16, h - 16);
    }
  };

  MODS.wave = {
    animate: true,
    controls: [
      {id: 'f', zh: '频率 f', en: 'Frequency f', min: 0.5, max: 4, step: 0.1, value: 1.5, unit: 'Hz'},
      {id: 'lam', zh: '波长 λ', en: 'Wavelength λ', min: 0.5, max: 4, step: 0.1, value: 1.8, unit: 'm'},
      {id: 'amp', zh: '振幅 A', en: 'Amplitude A', min: 10, max: 50, step: 1, value: 30, unit: ''}
    ],
    presets: [{zh: '低频长波', en: 'Low f, long λ', values: {f: 0.8, lam: 3, amp: 30}}, {zh: '高频短波', en: 'High f, short λ', values: {f: 3, lam: 0.9, amp: 22}}],
    outputs: [{id: 'v', zh: '波速 v = fλ', en: 'Wave speed v = fλ'}, {id: 'T', zh: '周期 T = 1/f', en: 'Period T = 1/f'}],
    compute: function (v) { return {v: v.f * v.lam, T: 1 / v.f}; },
    format: function (o) { return {v: fmt(o.v, 2) + ' m/s', T: fmt(o.T, 2) + ' s'}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), hy = h / 2, pxPerM = Math.min(78, (w - 40) / 4);
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(20, hy); ctx.lineTo(w - 20, hy); ctx.stroke();
      var phase = p.phase || 0;
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2.5; ctx.beginPath();
      for (var x = 20; x <= w - 20; x += 2) {
        var y = hy + Math.sin((x - 20) / pxPerM / v.lam * 2 * Math.PI - phase) * v.amp;
        if (x === 20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      var lamPx = v.lam * pxPerM;
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(20, h - 24); ctx.lineTo(20 + lamPx, h - 24); ctx.stroke();
      label(ctx, 'λ = ' + fmt(v.lam, 1) + ' m', 26 + lamPx, h - 24, '#dc2626');
      label(ctx, 'v = ' + fmt(v.f * v.lam, 2) + ' m/s', 22, 22, c.fg);
    }
  };

  MODS.photoelectric = {
    controls: [
      {id: 'f', zh: '光频率 f', en: 'Light frequency f', min: 0.5, max: 3.2, step: 0.05, value: 1.5, unit: '×10¹⁵ Hz'},
      {id: 'W', zh: '逸出功 W₀', en: 'Work function W₀', min: 1, max: 5, step: 0.1, value: 2.3, unit: 'eV'}
    ],
    presets: [{zh: '钠（2.3 eV）', en: 'Sodium (2.3 eV)', values: {W: 2.3, f: 1.2}}, {zh: '锌（4.3 eV）', en: 'Zinc (4.3 eV)', values: {W: 4.3, f: 1.5}}],
    outputs: [{id: 'E', zh: '光子能量 hf', en: 'Photon energy hf'}, {id: 'f0', zh: '截止频率 f₀', en: 'Cutoff frequency f₀'}, {id: 'ke', zh: '最大初动能', en: 'Max kinetic energy'}],
    compute: function (v) {
      var h = 4.135667696; // eV·fs × 10^15 Hz => eV
      var E = h * v.f, ke = Math.max(0, E - v.W), f0 = v.W / h;
      return {E: E, ke: ke, f0: f0};
    },
    format: function (o) { return {E: fmt(o.E, 2) + ' eV', f0: fmt(o.f0, 2) + ' ×10¹⁵ Hz', ke: fmt(o.ke, 2) + ' eV'}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), left = 54, right = w - 24, y0 = h - 32, top = 26;
      ctx.strokeStyle = c.grid; ctx.beginPath(); ctx.moveTo(left, y0); ctx.lineTo(right, y0); ctx.stroke();
      var maxE = 14, bw = right - left;
      function bx(e) { return left + bw * clamp(e / maxE, 0, 1); }
      [0, 2, 4, 6, 8, 10, 12, 14].forEach(function (e) { label(ctx, String(e), bx(e), y0 + 14, c.dim, 'center', '11px system-ui'); });
      var xw = bx(v.W), xe = bx(p.E), xke = bx(p.ke);
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(left, y0 - 34); ctx.lineTo(xw, y0 - 34); ctx.stroke();
      label(ctx, 'W₀', xw, y0 - 46, '#0e7490', 'center');
      ctx.strokeStyle = '#0891b2'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(left, y0 - 78); ctx.lineTo(xe, y0 - 78); ctx.stroke();
      label(ctx, 'hf = ' + fmt(p.E, 2) + ' eV', xe, y0 - 96, '#0891b2', 'center');
      if (p.E > v.W) {
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(xw, y0 - 78); ctx.lineTo(xke, y0 - 78); ctx.stroke();
        label(ctx, 'KEmax = ' + fmt(p.ke, 2) + ' eV', (xw + xke) / 2, y0 - 60, '#dc2626', 'center');
      } else {
        label(ctx, isEn() ? 'No emission (hf < W₀)' : '不逸出（hf < W₀）', w / 2, 24, '#dc2626', 'center');
      }
    }
  };

  MODS.orbit = {
    controls: [
      {id: 'M', zh: '中心天体质量 M', en: 'Central mass M', min: 0.1, max: 10, step: 0.1, value: 1, unit: '× 地球'},
      {id: 'R', zh: '轨道半径 R', en: 'Orbit radius R', min: 0.5, max: 3, step: 0.05, value: 1, unit: '× 地球半径'}
    ],
    presets: [{zh: '近地轨道', en: 'Low Earth orbit', values: {M: 1, R: 1.06}}, {zh: '火星表面', en: 'Mars surface', values: {M: 0.107, R: 0.532}}],
    outputs: [{id: 'v', zh: '轨道速度 v', en: 'Orbital speed v'}, {id: 'T', zh: '轨道周期 T', en: 'Orbital period T'}, {id: 'ratio', zh: '相对第一宇宙速度', en: 'Vs Earth low-orbit'}],
    compute: function (v) {
      var vv = 7.91 * Math.sqrt(v.M / v.R);
      var T = 2 * Math.PI * (v.R * 6371) / vv; // seconds
      return {v: vv, T: T / 60, ratio: vv / 7.91};
    },
    format: function (o) { return {v: fmt(o.v, 2) + ' km/s', T: fmt(o.T, 1) + ' min', ratio: fmt(o.ratio, 2) + '×'}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), cx = w / 2, cy = h / 2, rr = Math.min(w, h) * 0.17 * Math.pow(clamp(v.R, 0.5, 3), 0.35);
      var orb = Math.min(w, h) * 0.36;
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, orb, 0, 6.3); ctx.stroke();
      var g = ctx.createRadialGradient(cx - rr * 0.3, cy - rr * 0.3, rr * 0.1, cx, cy, rr);
      g.addColorStop(0, '#38bdf8'); g.addColorStop(1, '#0e7490');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.3); ctx.fill();
      var ang = (p.phase || 0.6);
      var sx = cx + Math.cos(ang) * orb, sy = cy + Math.sin(ang) * orb;
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(sx, sy, 7, 0, 6.3); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, 13, 0, 6.3); ctx.stroke();
      label(ctx, 'v = ' + fmt(p.v, 2) + ' km/s', 16, 22, c.fg);
      label(ctx, 'T = ' + fmt(p.T, 1) + ' min', 16, 42, c.dim);
    }
  };

  MODS.ohm = {
    controls: [
      {id: 'V', zh: '电压 U', en: 'Voltage U', min: 1, max: 240, step: 1, value: 12, unit: 'V'},
      {id: 'R', zh: '电阻 R', en: 'Resistance R', min: 1, max: 1000, step: 1, value: 24, unit: 'Ω'},
      {id: 't', zh: '通电时间 t', en: 'Time t', min: 0.5, max: 24, step: 0.5, value: 2, unit: 'h'}
    ],
    presets: [{zh: '低电压小灯泡', en: 'Low-voltage lamp', values: {V: 12, R: 24, t: 2}}, {zh: '家用电水壶', en: 'Kettle (est.)', values: {V: 220, R: 24, t: 0.5}}],
    outputs: [{id: 'I', zh: '电流 I = U/R', en: 'Current I = U/R'}, {id: 'P', zh: '电功率 P = UI', en: 'Power P = UI'}, {id: 'E', zh: '电能 W = Pt', en: 'Energy W = Pt'}],
    compute: function (v) { var I = v.V / v.R, P = v.V * I; return {I: I, P: P, E: P * v.t / 1000}; },
    format: function (o) { return {I: fmt(o.I, 3) + ' A', P: fmt(o.P, 2) + ' W', E: fmt(o.E, 3) + ' kWh'}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), x = 28, y = h / 2 - 34, bw = w - 56, bh = 68;
      ctx.strokeStyle = c.fg; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, bw, bh);
      ctx.fillStyle = c.bg; ctx.fillRect(x + bw * 0.13, y - 10, 30, bh + 20);
      ctx.strokeStyle = c.fg; ctx.lineWidth = 2.5; ctx.strokeRect(x + bw * 0.13, y - 10, 30, bh + 20);
      ctx.strokeRect(x + bw * 0.66, y + 6, 58, bh - 12);
      label(ctx, 'U = ' + fmt(v.V, 0) + ' V', x + bw * 0.13 + 15, y - 22, c.fg, 'center');
      label(ctx, 'R = ' + fmt(v.R, 0) + ' Ω', x + bw * 0.66 + 29, y + bh / 2, c.fg, 'center');
      label(ctx, 'I = ' + fmt(p.I, 3) + ' A', x + bw * 0.4, y + bh / 2, '#0e7490', 'center');
      var heat = clamp(Math.log10(p.P + 1) * 10, 0, 100);
      ctx.fillStyle = 'rgba(220,38,38,' + (0.12 + heat / 180) + ')'; ctx.fillRect(x + bw * 0.66, y + 6, 58, bh - 12);
      arrow(ctx, x + bw * 0.25, y + bh / 2, x + bw * 0.36, y + bh / 2, '#0e7490', 2);
    }
  };

  MODS.kinematics = {
    controls: [
      {id: 'v0', zh: '初速度 v₀', en: 'Initial velocity v₀', min: 0, max: 30, step: 0.5, value: 8, unit: 'm/s'},
      {id: 'a', zh: '加速度 a', en: 'Acceleration a', min: -10, max: 10, step: 0.5, value: 2, unit: 'm/s²'},
      {id: 't', zh: '时间 t', en: 'Time t', min: 0.5, max: 12, step: 0.5, value: 4, unit: 's'}
    ],
    presets: [{zh: '匀加速', en: 'Accelerating', values: {v0: 8, a: 2, t: 4}}, {zh: '刹车减速', en: 'Braking', values: {v0: 15, a: -3, t: 4}}],
    outputs: [{id: 'v', zh: '末速度 v', en: 'Final velocity v'}, {id: 'x', zh: '位移 x', en: 'Displacement x'}, {id: 'avg', zh: '平均速度', en: 'Average velocity'}],
    compute: function (v) { var vf = v.v0 + v.a * v.t, x = v.v0 * v.t + 0.5 * v.a * v.t * v.t; return {v: vf, x: x, avg: x / v.t}; },
    format: function (o) { return {v: fmt(o.v, 2) + ' m/s', x: fmt(o.x, 2) + ' m', avg: fmt(o.avg, 2) + ' m/s'}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), left = 48, right = w - 24, top = 24, bot = h - 32;
      ctx.strokeStyle = c.grid; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bot); ctx.lineTo(right, bot); ctx.stroke();
      var vmax = Math.max(10, Math.abs(v.v0), Math.abs(p.v)), tmax = Math.max(1, v.t);
      function X(t) { return left + (right - left) * t / tmax; }
      function Y(val) { return bot - (bot - top) * (val + 2) / (vmax + 3); }
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X(0), Y(v.v0)); ctx.lineTo(X(v.t), Y(p.v)); ctx.stroke();
      ctx.fillStyle = '#0e7490'; ctx.beginPath(); ctx.arc(X(v.t), Y(p.v), 4, 0, 6.3); ctx.fill();
      label(ctx, 'v (m/s)', 12, 18, c.dim, 'left', '11px system-ui'); label(ctx, 't (s)', right - 4, bot + 16, c.dim, 'right', '11px system-ui');
      label(ctx, 'v = ' + fmt(p.v, 2) + ' m/s', 58, 24, c.fg);
      label(ctx, 'x = ' + fmt(p.x, 2) + ' m', 58, 44, '#0e7490');
    }
  };

  MODS.dilution = {
    controls: [
      {id: 'C1', zh: '初始浓度 C₁', en: 'Initial C₁', min: 0.01, max: 5, step: 0.01, value: 1, unit: 'mol/L'},
      {id: 'V1', zh: '初始体积 V₁', en: 'Initial V₁', min: 10, max: 500, step: 5, value: 100, unit: 'mL'},
      {id: 'V2', zh: '定容体积 V₂', en: 'Final V₂', min: 10, max: 2000, step: 10, value: 500, unit: 'mL'}
    ],
    presets: [{zh: '1 M → 500 mL', en: '1 M → 500 mL', values: {C1: 1, V1: 100, V2: 500}}, {zh: '0.1 M 盐酸', en: '0.1 M acid', values: {C1: 1, V1: 50, V2: 500}}],
    outputs: [{id: 'C2', zh: '稀释后浓度 C₂', en: 'Final C₂'}, {id: 'n', zh: '溶质物质的量', en: 'Amount of solute'}, {id: 'pH', zh: '估算 pH（一元强酸）', en: 'Estimated pH (strong acid)'}],
    compute: function (v) {
      var C2 = v.C1 * v.V1 / v.V2, n = v.C1 * v.V1 / 1000, pH = -Math.log10(Math.max(C2, 1e-14));
      return {C2: C2, n: n, pH: pH};
    },
    format: function (o) { return {C2: fmt(o.C2, 4) + ' mol/L', n: fmt(o.n, 4) + ' mol', pH: fmt(o.pH, 2)}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), y0 = h - 30, bw = 58, gap = 70, x1 = w * 0.30, x2 = w * 0.66, maxV = Math.max(v.V1, v.V2, 1);
      function beaker(cx, vol, color, txt) {
        var bh = (h - 74) * (0.25 + 0.75 * vol / maxV);
        ctx.strokeStyle = c.fg; ctx.lineWidth = 2; ctx.strokeRect(cx - bw / 2, y0 - (h - 74), bw, h - 74);
        ctx.fillStyle = color; ctx.fillRect(cx - bw / 2 + 2, y0 - bh, bw - 4, bh - 2);
        label(ctx, txt, cx, y0 + 16, c.fg, 'center');
      }
      beaker(x1, v.V1, 'rgba(14,116,144,.42)', 'V₁=' + fmt(v.V1, 0) + ' mL');
      beaker(x2, v.V2, 'rgba(14,116,144,.18)', 'V₂=' + fmt(v.V2, 0) + ' mL');
      arrow(ctx, x1 + bw / 2 + 10, y0 - 60, x2 - bw / 2 - 10, y0 - 60, c.dim, 2);
      label(ctx, 'C₂ = ' + fmt(p.C2, 4) + ' M', w / 2, 22, c.fg, 'center');
      if (v.V2 < v.V1) label(ctx, isEn() ? 'V₂ < V₁: concentrating' : 'V₂ < V₁：实际为浓缩', w / 2, 42, '#dc2626', 'center');
    }
  };

  MODS.equilibrium = {
    controls: [
      {id: 'T', zh: '温度 T', en: 'Temperature T', min: 250, max: 500, step: 5, value: 300, unit: 'K'},
      {id: 'P', zh: '总压 P', en: 'Total pressure P', min: 0.2, max: 5, step: 0.1, value: 1, unit: 'atm'}
    ],
    presets: [{zh: '低温高压', en: 'Low T, high P', values: {T: 270, P: 4}}, {zh: '高温低压', en: 'High T, low P', values: {T: 430, P: 0.3}}],
    outputs: [{id: 'K', zh: '平衡常数 Kp', en: 'Equilibrium constant Kp'}, {id: 'a', zh: '解离度 α', en: 'Degree of dissociation α'}, {id: 'y', zh: 'NO₂ 分子分数', en: 'NO₂ molecule fraction'}],
    compute: function (v) {
      var R = 8.314, dH = 57200, K = 0.144 * Math.exp(-(dH / R) * (1 / v.T - 1 / 298));
      var a = Math.sqrt(Math.max(0, K / (K + 4 * v.P)));
      var y = 2 * a / (1 + a);
      return {K: K, a: a, y: y};
    },
    format: function (o) { return {K: fmt(o.K, 3) + ' atm', a: fmt(o.a * 100, 1) + '%', y: fmt(o.y * 100, 1) + '%'}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), x = w / 2, y = h / 2;
      var b = Math.round(255 - p.y * 135), g = Math.round(255 - p.y * 215), bl = Math.round(255 - p.y * 240);
      ctx.fillStyle = 'rgb(' + Math.max(80, b) + ',' + Math.max(60, g) + ',' + Math.max(50, bl) + ')';
      ctx.fillRect(x - 86, y - 52, 172, 104);
      ctx.strokeStyle = c.fg; ctx.lineWidth = 2; ctx.strokeRect(x - 86, y - 52, 172, 104);
      label(ctx, 'N₂O₄ ⇌ 2NO₂', x, 22, c.fg, 'center', 'bold 15px system-ui');
      label(ctx, isEn() ? 'colourless ⇌ brown' : '无色 ⇌ 红棕色', x, y + 72, c.dim, 'center');
      label(ctx, 'α = ' + fmt(p.a * 100, 1) + '%', x, y, '#0f172a', 'center', 'bold 14px system-ui');
      label(ctx, 'T = ' + fmt(v.T, 0) + ' K  ·  P = ' + fmt(v.P, 1) + ' atm', 12, h - 14, c.dim);
    }
  };

  MODS.probability = {
    controls: [
      {id: 'n', zh: '试验次数 n', en: 'Trials n', min: 1, max: 20, step: 1, value: 10, unit: ''},
      {id: 'p', zh: '单次概率 p', en: 'Probability p', min: 0.05, max: 0.95, step: 0.05, value: 0.5, unit: ''},
      {id: 'k', zh: '关注次数 k', en: 'Target k', min: 0, max: 20, step: 1, value: 5, unit: ''}
    ],
    presets: [{zh: '公平硬币 ×10', en: 'Fair coin ×10', values: {n: 10, p: 0.5, k: 5}}, {zh: '命中率 30% ×12', en: 'p=0.3 ×12', values: {n: 12, p: 0.3, k: 4}}],
    outputs: [{id: 'pmf', zh: 'P(X = k)', en: 'P(X = k)'}, {id: 'cdf', zh: 'P(X ≤ k)', en: 'P(X ≤ k)'}, {id: 'mean', zh: '均值 np', en: 'Mean np'}, {id: 'sd', zh: '标准差', en: 'Std. deviation'}],
    compute: function (v) {
      var n = Math.round(v.n), p = v.p, k = clamp(Math.round(v.k), 0, n);
      var pmf = Math.exp(logC(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
      var cdf = 0; for (var i = 0; i <= k; i++) cdf += Math.exp(logC(n, i) + i * Math.log(p) + (n - i) * Math.log(1 - p));
      return {pmf: pmf, cdf: cdf, mean: n * p, sd: Math.sqrt(n * p * (1 - p)), kUse: k};
    },
    format: function (o) { return {pmf: fmt(o.pmf * 100, 2) + '%', cdf: fmt(o.cdf * 100, 2) + '%', mean: fmt(o.mean, 2), sd: fmt(o.sd, 2)}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), left = 36, right = w - 16, top = 20, bot = h - 34, n = Math.round(v.n);
      var pmfs = [], max = 0;
      for (var i = 0; i <= n; i++) { var q = Math.exp(logC(n, i) + i * Math.log(v.p) + (n - i) * Math.log(1 - v.p)); pmfs.push(q); max = Math.max(max, q); }
      var bw = (right - left) / (n + 1);
      ctx.strokeStyle = c.grid; ctx.beginPath(); ctx.moveTo(left, bot); ctx.lineTo(right, bot); ctx.stroke();
      for (var k = 0; k <= n; k++) {
        var bh = (bot - top) * pmfs[k] / (max || 1);
        ctx.fillStyle = k === p.kUse ? '#dc2626' : 'rgba(14,116,144,.72)';
        ctx.fillRect(left + k * bw + bw * 0.12, bot - bh, bw * 0.76, bh);
      }
      label(ctx, 'k=' + p.kUse + '  P=' + fmt(p.pmf * 100, 1) + '%', left, 16, c.dim);
      label(ctx, '0', left, bot + 14, c.dim, 'center', '11px system-ui');
      label(ctx, String(n), right, bot + 14, c.dim, 'center', '11px system-ui');
    }
  };

  MODS.statistics = {
    controls: [
      {id: 'x', zh: '新增数据点 x', en: 'Extra data point x', min: 5, max: 60, step: 1, value: 45, unit: ''},
      {id: 'inc', kind: 'check', zh: '纳入离群值', en: 'Include outlier', value: true}
    ],
    presets: [{zh: '接近原数据', en: 'Near original', values: {x: 17, inc: true}}, {zh: '极端离群值', en: 'Extreme outlier', values: {x: 58, inc: true}}],
    outputs: [{id: 'mean', zh: '均值', en: 'Mean'}, {id: 'median', zh: '中位数', en: 'Median'}, {id: 'sd', zh: '样本标准差 s', en: 'Sample SD s'}],
    compute: function (v) {
      var base = [12, 14, 15, 16, 18, 20];
      var arr = base.slice(); if (v.inc) arr.push(v.x);
      var mean = arr.reduce(function (a, b) { return a + b; }, 0) / arr.length;
      var sorted = arr.slice().sort(function (a, b) { return a - b; }), m = sorted.length;
      var median = m % 2 ? sorted[(m - 1) / 2] : (sorted[m / 2 - 1] + sorted[m / 2]) / 2;
      var sd = Math.sqrt(arr.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / Math.max(1, m - 1));
      return {mean: mean, median: median, sd: sd, arr: arr};
    },
    format: function (o) { return {mean: fmt(o.mean, 2), median: fmt(o.median, 2), sd: fmt(o.sd, 2)}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), left = 30, right = w - 24, y = h / 2, min = 0, max = 65;
      function X(vv) { return left + (right - left) * clamp((vv - min) / (max - min), 0, 1); }
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
      [0, 10, 20, 30, 40, 50, 60].forEach(function (t) { label(ctx, String(t), X(t), y + 24, c.dim, 'center', '11px system-ui'); });
      p.arr.forEach(function (val, i) {
        ctx.fillStyle = i === p.arr.length - 1 && v.inc ? '#dc2626' : '#0e7490';
        ctx.beginPath(); ctx.arc(X(val), y - 10 + ((i % 3) - 1) * 12, 5, 0, 6.3); ctx.fill();
      });
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(p.mean), y - 54); ctx.lineTo(X(p.mean), y + 8); ctx.stroke();
      label(ctx, isEn() ? 'mean' : '均值', X(p.mean), y - 64, '#0e7490', 'center');
      ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(p.median), y - 42); ctx.lineTo(X(p.median), y - 16); ctx.stroke();
      label(ctx, isEn() ? 'median' : '中位数', X(p.median), y - 76, '#7c3aed', 'center');
    }
  };

  MODS.gradient = {
    controls: [
      {id: 'lr', zh: '学习率 η', en: 'Learning rate η', min: 0.001, max: 0.12, step: 0.001, value: 0.03, unit: ''},
      {id: 'steps', zh: '迭代步数', en: 'Iterations', min: 1, max: 100, step: 1, value: 30, unit: ''}
    ],
    presets: [{zh: '小步收敛', en: 'Small step', values: {lr: 0.01, steps: 60}}, {zh: '过大发散', en: 'Too large', values: {lr: 0.11, steps: 30}}],
    outputs: [{id: 'x', zh: '最终 x', en: 'Final x'}, {id: 'loss', zh: '最终损失 f(x)', en: 'Final loss f(x)'}, {id: 'state', zh: '状态', en: 'Status'}],
    compute: function (v) {
      function f(x) { return x * x * x * x - 3 * x * x + x + 4; }
      function g(x) { return 4 * x * x * x - 6 * x + 1; }
      var x = -2.2, loss = f(x), diverged = false, nn = Math.round(v.steps), path = [x];
      for (var i = 0; i < nn; i++) {
        x = x - v.lr * g(x); path.push(x);
        if (!isFinite(x) || Math.abs(x) > 50) { diverged = true; break; }
      }
      loss = f(x);
      return {x: x, loss: loss, state: diverged ? (isEn() ? 'Diverged' : '发散') : (isEn() ? 'Converged / stable' : '收敛/稳定'), path: path, diverged: diverged};
    },
    format: function (o) { return {x: isFinite(o.x) ? fmt(o.x, 3) : '∞', loss: isFinite(o.loss) ? fmt(o.loss, 3) : '∞', state: o.state}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), left = 40, right = w - 20, top = 24, bot = h - 34;
      function f(x) { return x * x * x * x - 3 * x * x + x + 4; }
      var xs = p.path.filter(isFinite).map(function (x) { return clamp(x, -3, 3); });
      var maxLoss = 40;
      function X(x) { return left + (right - left) * (clamp(x, -3, 3) + 3) / 6; }
      function Y(y) { return bot - (bot - top) * clamp(y, 0, maxLoss) / maxLoss; }
      ctx.strokeStyle = c.grid; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bot); ctx.lineTo(right, bot); ctx.stroke();
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2.5; ctx.beginPath();
      for (var i = 0; i <= 180; i++) { var x = -3 + 6 * i / 180, px = X(x), py = Y(f(x)); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      for (var j = 0; j < p.path.length; j += Math.max(1, Math.floor(p.path.length / 40))) {
        if (!isFinite(p.path[j])) continue;
        ctx.beginPath(); ctx.arc(X(p.path[j]), Y(f(p.path[j])), 3, 0, 6.3); ctx.fill();
      }
      var fx = p.path[p.path.length - 1];
      if (isFinite(fx)) { ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(X(fx), Y(f(fx)), 6, 0, 6.3); ctx.fill(); }
      label(ctx, 'f(x) = x⁴ − 3x² + x + 4', left + 8, 16, c.dim);
      label(ctx, 'x = ' + (isFinite(fx) ? fmt(fx, 3) : '∞'), right, 16, c.fg, 'right');
    }
  };

  MODS.selection = {
    controls: [
      {id: 'p0', zh: '初始 A 等位基因频率', en: 'Initial allele A frequency', min: 0.05, max: 0.95, step: 0.01, value: 0.5, unit: ''},
      {id: 's', zh: '隐性纯合子选择劣势 s', en: 'Selection against aa (s)', min: 0, max: 0.5, step: 0.01, value: 0.15, unit: ''},
      {id: 'gens', zh: '繁殖代数', en: 'Generations', min: 10, max: 200, step: 5, value: 80, unit: '代'}
    ],
    presets: [{zh: '无选择（理想平衡）', en: 'No selection', values: {p0: 0.5, s: 0, gens: 80}}, {zh: '强选择', en: 'Strong selection', values: {p0: 0.5, s: 0.4, gens: 80}}, {zh: '从低频开始', en: 'Start rare', values: {p0: 0.1, s: 0.2, gens: 120}}],
    outputs: [{id: 'pf', zh: '最终 A 频率', en: 'Final A frequency'}, {id: 'dp', zh: '频率变化', en: 'Change in frequency'}, {id: 'state', zh: '状态', en: 'Status'}],
    compute: function (v) {
      var p = +v.p0, s = +v.s, n = Math.round(v.gens), path = [p], q = 1 - p;
      for (var i = 0; i < n; i++) {
        q = 1 - p;
        var wbar = p * p + 2 * p * q + q * q * (1 - s);
        p = wbar > 0 ? (p * p + p * q) / wbar : p;
        path.push(p);
      }
      var state = s <= 0 ? (isEn() ? 'No selection: allele frequencies stay put' : '无选择：频率不变') :
        (p > 0.99 ? (isEn() ? 'A nearly fixed' : 'A 接近固定') : (isEn() ? 'A still spreading' : 'A 仍在扩散'));
      return {pf: p, dp: p - v.p0, state: state, path: path, n: n};
    },
    format: function (o) { return {pf: fmt(o.pf * 100, 1) + '%', dp: (o.dp >= 0 ? '+' : '') + fmt(o.dp * 100, 1) + '%', state: o.state}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), left = 48, right = w - 24, top = 24, bot = h - 34;
      function X(i) { return left + (right - left) * i / Math.max(1, p.n); }
      function Y(pv) { return bot - (bot - top) * clamp(pv, 0, 1); }
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bot); ctx.lineTo(right, bot); ctx.stroke();
      [0, 0.5, 1].forEach(function (pv) { label(ctx, Math.round(pv * 100) + '%', left - 8, Y(pv), c.dim, 'right', '11px system-ui'); });
      ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(left, Y(0.5)); ctx.lineTo(right, Y(0.5)); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2.6; ctx.beginPath();
      for (var i = 0; i < p.path.length; i++) { var x = X(i), y = Y(p.path[i]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(X(p.n), Y(p.pf), 5, 0, 6.3); ctx.fill();
      label(ctx, isEn() ? 'Generations →' : '繁殖代数 →', right, bot + 18, c.dim, 'right');
      label(ctx, (isEn() ? 'A frequency ' : 'A 频率 ') + fmt(p.pf * 100, 1) + '%', left + 8, 16, c.fg);
    }
  };

  MODS.punnett = {
    controls: [
      {id: 'g1', kind: 'select', zh: '亲本 1 基因型', en: 'Parent 1 genotype', options: [{value: 2, zh: 'AA 显性纯合', en: 'AA homozygous dominant'}, {value: 1, zh: 'Aa 杂合携带', en: 'Aa heterozygous carrier'}, {value: 0, zh: 'aa 隐性纯合', en: 'aa homozygous recessive'}], value: 1},
      {id: 'g2', kind: 'select', zh: '亲本 2 基因型', en: 'Parent 2 genotype', options: [{value: 2, zh: 'AA 显性纯合', en: 'AA homozygous dominant'}, {value: 1, zh: 'Aa 杂合携带', en: 'Aa heterozygous carrier'}, {value: 0, zh: 'aa 隐性纯合', en: 'aa homozygous recessive'}], value: 1}
    ],
    presets: [{zh: '两个携带者', en: 'Two carriers', values: {g1: 1, g2: 1}}, {zh: '携带者 × 患者', en: 'Carrier × affected', values: {g1: 1, g2: 0}}, {zh: '纯合显性 × 隐性', en: 'AA × aa', values: {g1: 2, g2: 0}}],
    outputs: [{id: 'geno', zh: '基因型比例', en: 'Genotype ratio'}, {id: 'pheno', zh: '表型比例', en: 'Phenotype ratio'}, {id: 'carrier', zh: '携带者概率', en: 'Carrier probability'}],
    compute: function (v) {
      function gam(g) { g = Math.round(g); return g === 2 ? ['A', 'A'] : g === 1 ? ['A', 'a'] : ['a', 'a']; }
      var a = gam(v.g1), b = gam(v.g2), cells = [], cnt = {AA: 0, Aa: 0, aa: 0};
      for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
        var x = a[i], y = b[j], gt = (x === 'A' && y === 'A') ? 'AA' : (x === 'a' && y === 'a') ? 'aa' : 'Aa';
        cells.push({gt: gt, x: x, y: y}); cnt[gt]++;
      }
      var dom = cnt.AA + cnt.Aa;
      return {geno: 'AA ' + cnt.AA / 4 * 100 + '% · Aa ' + cnt.Aa / 4 * 100 + '% · aa ' + cnt.aa / 4 * 100 + '%',
        pheno: (isEn() ? 'Dominant ' : '显性 ') + dom / 4 * 100 + '% · ' + (isEn() ? 'recessive ' : '隐性 ') + cnt.aa / 4 * 100 + '%',
        carrier: fmt(cnt.Aa / 4 * 100, 1) + '%', cells: cells, ga: a, gb: b};
    },
    format: function (o) { return {geno: o.geno, pheno: o.pheno, carrier: o.carrier}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), cell = Math.max(40, Math.min(66, Math.floor(Math.min((w - 150) / 2, (h - 96) / 2))));
      var x0 = Math.round((w - cell * 2 - 34) / 2) + 20, y0 = 46;
      label(ctx, isEn() ? 'Gametes from parent 2 →' : '亲本 2 配子 →', x0 + cell, y0 - 26, c.dim, 'center', '11px system-ui');
      label(ctx, isEn() ? 'Parent 1' : '亲本 1', x0 - 12, y0 + cell, c.dim, 'right', '11px system-ui');
      for (var j = 0; j < 2; j++) {
        label(ctx, p.gb[j], x0 + j * cell + cell / 2, y0 - 8, '#0e7490', 'center', 'bold 14px system-ui');
        label(ctx, p.ga[j], x0 - 10, y0 + j * cell + cell / 2, '#0e7490', 'center', 'bold 14px system-ui');
      }
      for (var k = 0; k < 4; k++) {
        var r = Math.floor(k / 2), col = k % 2, cx = x0 + col * cell, cy = y0 + r * cell, gt = p.cells[k].gt;
        ctx.fillStyle = gt === 'aa' ? 'rgba(220,38,38,.15)' : 'rgba(15,118,110,.14)';
        ctx.fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
        ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.strokeRect(cx + 2, cy + 2, cell - 4, cell - 4);
        label(ctx, gt, cx + cell / 2, cy + cell / 2, gt === 'aa' ? '#dc2626' : '#0f766e', 'center', 'bold 16px system-ui');
      }
    }
  };

  MODS.cardiac = {
    controls: [
      {id: 'hr', zh: '心率', en: 'Heart rate', min: 40, max: 180, step: 1, value: 70, unit: '次/分'},
      {id: 'sv', zh: '每搏输出量', en: 'Stroke volume', min: 40, max: 160, step: 5, value: 70, unit: 'mL'},
      {id: 'need', kind: 'select', zh: '机体需血量', en: 'Body demand', options: [{value: 5, zh: '静息 5 L/min', en: 'Rest 5 L/min'}, {value: 10, zh: '步行 10 L/min', en: 'Walking 10 L/min'}, {value: 20, zh: '剧烈运动 20 L/min', en: 'Hard exercise 20 L/min'}], value: 5}
    ],
    presets: [{zh: '静息', en: 'At rest', values: {hr: 65, sv: 70, need: 5}}, {zh: '中等运动', en: 'Moderate exercise', values: {hr: 130, sv: 110, need: 20}}, {zh: '心动过缓', en: 'Slow heart rate', values: {hr: 45, sv: 70, need: 5}}],
    outputs: [{id: 'co', zh: '心输出量', en: 'Cardiac output'}, {id: 'ratio', zh: '占需血量', en: 'Share of demand'}, {id: 'state', zh: '判断', en: 'Assessment'}],
    compute: function (v) {
      var co = v.hr * v.sv / 1000, ratio = co / v.need;
      var state = ratio < 0.95 ? (isEn() ? 'Below demand—may not sustain this load' : '低于需求——可能无法维持该负荷') : ratio > 1.3 ? (isEn() ? 'Ample reserve' : '储备充足') : (isEn() ? 'Matches demand' : '基本满足需求');
      return {co: co, ratio: ratio, state: state};
    },
    format: function (o) { return {co: fmt(o.co, 2) + ' L/min', ratio: fmt(o.ratio * 100, 0) + '%', state: o.state}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), cx = w * 0.27, cy = h / 2, r = Math.min(w * 0.16, h * 0.3);
      ctx.save(); ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.95);
      ctx.bezierCurveTo(cx - r * 1.75, cy - r * 0.05, cx - r * 0.75, cy - r * 1.05, cx, cy - r * 0.38);
      ctx.bezierCurveTo(cx + r * 0.75, cy - r * 1.05, cx + r * 1.75, cy - r * 0.05, cx, cy + r * 0.95);
      var g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      g.addColorStop(0, '#fb7185'); g.addColorStop(1, '#be123c');
      ctx.fillStyle = g; ctx.fill(); ctx.restore();
      label(ctx, 'SV', cx, cy - 4, '#fff', 'center', 'bold 13px system-ui');
      label(ctx, fmt(v.sv, 0) + ' mL', cx, cy + 14, '#fff', 'center', '11px system-ui');
      var bx = w * 0.52, br = w - 26, by = h * 0.55, max = 30, bw = br - bx;
      label(ctx, 'CO = HR × SV', bx, 22, c.fg);
      ctx.fillStyle = c.grid; ctx.fillRect(bx, by - 9, bw, 18);
      ctx.fillStyle = p.co > p.need ? '#0e7490' : '#d97706';
      ctx.fillRect(bx, by - 9, bw * clamp(p.co / max, 0, 1), 18);
      var nx = bx + bw * clamp(v.need / max, 0, 1);
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(nx, by - 20); ctx.lineTo(nx, by + 20); ctx.stroke();
      label(ctx, (isEn() ? 'demand ' : '需求 ') + v.need + ' L/min', nx, by + 32, '#dc2626', 'center', '11px system-ui');
      label(ctx, fmt(p.co, 1) + ' L/min', bx + bw * clamp(p.co / max, 0, 1) / 2, by - 24, c.fg, 'center', 'bold 12px system-ui');
      label(ctx, '0', bx, by + 32, c.dim, 'center', '11px system-ui');
      label(ctx, max + ' L/min', br, by + 32, c.dim, 'right', '11px system-ui');
    }
  };

  MODS.memory = {
    controls: [
      {id: 'day', zh: '查看第几天', en: 'Day to inspect', min: 0, max: 60, step: 1, value: 7, unit: '天'},
      {id: 'reviews', zh: '间隔复习次数', en: 'Spaced reviews', min: 0, max: 4, step: 1, value: 2, unit: '次'}
    ],
    presets: [{zh: '只学一次', en: 'Learn once', values: {reviews: 0, day: 3}}, {zh: '复习两次', en: 'Two reviews', values: {reviews: 2, day: 14}}, {zh: '复习四次', en: 'Four reviews', values: {reviews: 4, day: 30}}],
    outputs: [{id: 'ret', zh: '当天记忆保持率', en: 'Retention on that day'}, {id: 'stab', zh: '当前稳定度 S', en: 'Current stability S'}, {id: 'next', zh: '下次复习日', en: 'Next review day'}],
    compute: function (v) {
      var RD = [1, 3, 7, 16], n = clamp(Math.round(v.reviews), 0, 4), day = clamp(Math.round(v.day), 0, 60);
      function ret(d) {
        var last = 0, cnt = 0;
        for (var i = 0; i < n; i++) if (RD[i] <= d) { last = RD[i]; cnt = i + 1; }
        var elapsed = d <= 0 ? 0 : Math.max(0, d - last), S = 1.5 * Math.pow(1.9, cnt);
        return {r: Math.exp(-elapsed / S), S: S, last: last, cnt: cnt};
      }
      var cur = ret(day), next = '—';
      for (var i = 0; i < n; i++) if (RD[i] > day) { next = RD[i] + (isEn() ? ' d' : ' 天'); break; }
      var curve = [];
      for (var d = 0; d <= 60; d++) curve.push(ret(d).r);
      return {ret: cur.r, stab: cur.S, next: next, curve: curve, RD: RD.slice(0, n), day: day};
    },
    format: function (o) { return {ret: fmt(o.ret * 100, 1) + '%', stab: fmt(o.stab, 1) + (isEn() ? ' days' : ' 天'), next: o.next}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), left = 46, right = w - 22, top = 24, bot = h - 32;
      function X(d) { return left + (right - left) * d / 60; }
      function Y(r) { return bot - (bot - top) * clamp(r, 0, 1); }
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bot); ctx.lineTo(right, bot); ctx.stroke();
      [0, 0.5, 1].forEach(function (r) { label(ctx, Math.round(r * 100) + '%', left - 8, Y(r), c.dim, 'right', '11px system-ui'); });
      p.RD.forEach(function (rd) {
        ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(217,119,6,.55)'; ctx.beginPath(); ctx.moveTo(X(rd), top); ctx.lineTo(X(rd), bot); ctx.stroke(); ctx.setLineDash([]);
        label(ctx, isEn() ? 'review' : '复习', X(rd), top - 8, '#d97706', 'center', '10px system-ui');
      });
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2.4; ctx.beginPath();
      for (var d = 0; d <= 60; d++) { var x = X(d), y = Y(p.curve[d]); if (d === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
      var xd = X(p.day), yd = Y(p.ret);
      ctx.strokeStyle = 'rgba(220,38,38,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xd, top); ctx.lineTo(xd, bot); ctx.stroke();
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(xd, yd, 5, 0, 6.3); ctx.fill();
      label(ctx, (isEn() ? 'day ' : '第 ') + p.day + (isEn() ? '' : ' 天'), xd, bot + 16, c.fg, 'center', '11px system-ui');
      label(ctx, fmt(p.ret * 100, 1) + '%', xd + 8, yd - 12, '#dc2626');
    }
  };

  MODS.tax = {
    controls: [
      {id: 'tax', zh: '每单位商品税', en: 'Tax per unit', min: 0, max: 10, step: 0.5, value: 3, unit: '元'}
    ],
    presets: [{zh: '无税', en: 'No tax', values: {tax: 0}}, {zh: '小幅征税', en: 'Small tax', values: {tax: 2}}, {zh: '大幅征税', en: 'Large tax', values: {tax: 7}}],
    outputs: [{id: 'pb', zh: '消费者支付价', en: 'Price paid by buyers'}, {id: 'ps', zh: '生产者实得价', en: 'Price received by sellers'}, {id: 'q', zh: '交易量', en: 'Quantity'}, {id: 'rev', zh: '税收收入', en: 'Tax revenue'}, {id: 'dwl', zh: '无谓损失', en: 'Deadweight loss'}],
    compute: function (v) {
      var t = clamp(+v.tax, 0, 10), pb = (12 + t) / 2, ps = (12 - t) / 2, q = (12 - t) / 2;
      return {pb: pb, ps: ps, q: q, rev: t * q, dwl: 0.25 * t * t};
    },
    format: function (o) { return {pb: fmt(o.pb, 1) + ' 元', ps: fmt(o.ps, 1) + ' 元', q: fmt(o.q, 1) + ' 件', rev: fmt(o.rev, 1) + ' 元', dwl: fmt(o.dwl, 1) + ' 元'}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), left = 44, right = w - 20, top = 22, bot = h - 30;
      function X(q) { return left + (right - left) * clamp(q, 0, 12) / 12; }
      function Y(pr) { return bot - (bot - top) * clamp(pr, 0, 12) / 12; }
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bot); ctx.lineTo(right, bot); ctx.stroke();
      label(ctx, 'P', left - 10, top, c.dim, 'right', '12px system-ui'); label(ctx, 'Q', right, bot + 16, c.dim, 'right', '12px system-ui');
      var t = clamp(+v.tax, 0, 10), qe = 6, p0 = 6;
      ctx.fillStyle = 'rgba(220,38,38,.16)';
      ctx.beginPath(); ctx.moveTo(X(p.q), Y(p.pb)); ctx.lineTo(X(p.q), Y(p.ps)); ctx.lineTo(X(qe), Y(p0)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(X(0), Y(12)); ctx.lineTo(X(12), Y(0)); ctx.stroke();
      label(ctx, 'D', X(11.4), Y(0.9), '#0e7490');
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(12), Y(12)); ctx.stroke();
      label(ctx, 'S', X(11.2), Y(10.8), '#16a34a');
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(X(0), Y(t)); ctx.lineTo(X(12 - t), Y(12)); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, 'S + tax', X(11 - t * 0.45), Y(11.2), '#d97706');
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(p.q), Y(p.ps)); ctx.lineTo(X(p.q), Y(p.pb)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(p.q), Y(p.pb)); ctx.lineTo(X(p.q), Y(0)); ctx.stroke();
      label(ctx, 'P_b ' + fmt(p.pb, 1), X(p.q) + 6, Y(p.pb) + 2, '#dc2626');
      label(ctx, 'P_s ' + fmt(p.ps, 1), X(p.q) + 6, Y(p.ps) - 10, '#dc2626');
      label(ctx, (isEn() ? 'DWL ' : '无谓损失 ') + fmt(p.dwl, 1), X(qe) + 12, Y(p0) - 12, '#b91c1c');
    }
  };

  MODS.seismic = {
    controls: [
      {id: 'd', zh: '震中距（地表距离）', en: 'Epicentral distance', min: 10, max: 500, step: 5, value: 120, unit: 'km'},
      {id: 'z', zh: '震源深度', en: 'Focal depth', min: 0, max: 40, step: 1, value: 10, unit: 'km'}
    ],
    presets: [{zh: '近震', en: 'Nearby', values: {d: 30, z: 10}}, {zh: '中距离', en: 'Regional', values: {d: 120, z: 10}}, {zh: '远震', en: 'Distant', values: {d: 300, z: 20}}],
    outputs: [{id: 'tp', zh: 'P 波到达时间', en: 'P-wave arrival'}, {id: 'ts', zh: 'S 波到达时间', en: 'S-wave arrival'}, {id: 'lag', zh: 'S−P 时间差', en: 'S−P interval'}, {id: 'est', zh: '按时间差估算震中距', en: 'Distance estimated from lag'}],
    compute: function (v) {
      var r = Math.sqrt(v.d * v.d + v.z * v.z), tp = r / 6.0, ts = r / 3.5, lag = ts - tp;
      return {tp: tp, ts: ts, lag: lag, est: lag * 8, r: r};
    },
    format: function (o) { return {tp: fmt(o.tp, 1) + ' s', ts: fmt(o.ts, 1) + ' s', lag: fmt(o.lag, 1) + ' s', est: fmt(o.est, 0) + ' km'}; },
    draw: function (ctx, w, h, v, p) {
      var c = colors(), gy = h * 0.42, ex = w * 0.22, sx = w * 0.78;
      ctx.fillStyle = 'rgba(14,116,144,.07)'; ctx.fillRect(0, gy, w, h - gy);
      ctx.strokeStyle = c.dim; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(14, gy); ctx.lineTo(w - 14, gy); ctx.stroke();
      var fy = gy + Math.min(h * 0.26, 10 + v.z * (h * 0.22 / 40));
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(ex, fy, 5, 0, 6.3); ctx.fill();
      label(ctx, isEn() ? 'focus' : '震源', ex + 10, fy, '#dc2626');
      ctx.setLineDash([4, 4]); ctx.strokeStyle = c.fg; ctx.beginPath(); ctx.moveTo(ex, gy); ctx.lineTo(ex, fy); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, 'z = ' + fmt(v.z, 0) + ' km', ex + 6, (gy + fy) / 2, c.dim, 'left', '11px system-ui');
      label(ctx, isEn() ? 'epicentre' : '震中', ex, gy - 9, c.fg, 'center', '11px system-ui');
      ctx.fillStyle = '#0e7490'; ctx.beginPath(); ctx.moveTo(sx, gy - 12); ctx.lineTo(sx - 7, gy); ctx.lineTo(sx + 7, gy); ctx.closePath(); ctx.fill();
      label(ctx, isEn() ? 'station' : '台站', sx, gy - 22, '#0e7490', 'center', '11px system-ui');
      ctx.setLineDash([3, 5]); ctx.strokeStyle = '#d97706'; ctx.beginPath(); ctx.moveTo(ex, fy); ctx.lineTo(sx, gy); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, fmt(v.d, 0) + ' km', (ex + sx) / 2, gy + 14, '#d97706', 'center', '11px system-ui');
      var left = 34, right = w - 14, maxT = Math.max(10, p.ts * 1.18);
      function XT(t) { return left + (right - left) * clamp(t / maxT, 0, 1); }
      var y1 = h * 0.62, y2 = h * 0.83;
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1;
      [y1, y2].forEach(function (yy) { ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(right, yy); ctx.stroke(); });
      label(ctx, 'P', left - 10, y1, '#0e7490', 'right', 'bold 12px system-ui');
      label(ctx, 'S', left - 10, y2, '#dc2626', 'right', 'bold 12px system-ui');
      var xp = XT(p.tp), xs = XT(p.ts);
      ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 1.6; ctx.beginPath();
      for (var x = left; x <= right; x += 2) { var dt = (x / (right - left)) * maxT; var amp = dt < p.tp ? 0 : 7 * Math.exp(-(dt - p.tp) / (maxT * 0.28)) * Math.sin((x - xp) * 0.55); if (x === left) ctx.moveTo(x, y1 + amp); else ctx.lineTo(x, y1 + amp); }
      ctx.stroke();
      ctx.strokeStyle = '#dc2626'; ctx.beginPath();
      for (var x2 = left; x2 <= right; x2 += 2) { var dt2 = (x2 / (right - left)) * maxT; var amp2 = dt2 < p.ts ? 0 : 16 * Math.exp(-(dt2 - p.ts) / (maxT * 0.3)) * Math.sin((x2 - xs) * 0.26); if (x2 === left) ctx.moveTo(x2, y2 + amp2); else ctx.lineTo(x2, y2 + amp2); }
      ctx.stroke();
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xp, gy + 24); ctx.lineTo(xp, h - 8); ctx.moveTo(xs, gy + 24); ctx.lineTo(xs, h - 8); ctx.stroke();
      label(ctx, 'P ' + fmt(p.tp, 1) + ' s', xp + 4, h - 16, '#0e7490');
      label(ctx, 'S ' + fmt(p.ts, 1) + ' s', xs + 4, h - 16, '#dc2626');
      label(ctx, 'S−P = ' + fmt(p.lag, 1) + ' s', (xp + xs) / 2, h - 34, '#d97706', 'center', 'bold 12px system-ui');
    }
  };

  /* ---------- generic mount ---------- */
  function mount(host) {
    var id = host.getAttribute('data-sim');
    var def = MODS[id];
    if (!def) return;
    var state = {};
    var langEn = isEn();
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    def.controls.forEach(function (c) { state[c.id] = c.value; });

    host.innerHTML = '<div class="nc-sim-head"><span class="nc-sim-badge">' + bi('互动实验', 'Interactive') + '</span><h3 class="nc-sim-title">' + bi(host.dataset.titleZh || '', host.dataset.titleEn || '') + '</h3></div>' +
      '<p class="nc-sim-desc">' + bi(host.dataset.descZh || '', host.dataset.descEn || '') + '</p>' +
      '<div class="nc-sim-stage"><canvas role="img" aria-label="' + esc((host.dataset.titleZh || '') + ' / ' + (host.dataset.titleEn || '')) + '"></canvas></div>' +
      '<div class="nc-sim-controls"></div>' +
      '<div class="nc-sim-readouts"></div>' +
      '<div class="nc-sim-actions"><button type="button" class="nc-sim-btn nc-sim-reset">' + bi('重置', 'Reset') + '</button><span class="nc-sim-presets"></span><span class="nc-sim-links"></span></div>';

    var controlsEl = host.querySelector('.nc-sim-controls');
    var readoutsEl = host.querySelector('.nc-sim-readouts');
    var presetsEl = host.querySelector('.nc-sim-presets');
    var linksEl = host.querySelector('.nc-sim-links');
    var canvas = host.querySelector('canvas');

    (def.links || []).forEach(function (l) {
      var a = document.createElement('a'); a.href = l.href; a.innerHTML = bi(l.zh, l.en); linksEl.appendChild(a);
    });
    if (host.dataset.hubHref) {
      var a2 = document.createElement('a'); a2.href = host.dataset.hubHref; a2.innerHTML = bi(host.dataset.hubZh || '返回正文', host.dataset.hubEn || 'Back to article'); linksEl.appendChild(a2);
    }

    function makeControl(c) {
      var wrap = document.createElement('div'); wrap.className = 'nc-sim-field';
      var lab = document.createElement('label');
      lab.innerHTML = '<span>' + bi(c.zh, c.en) + '</span>';
      wrap.appendChild(lab);
      if (c.kind === 'select') {
        var sel = document.createElement('select'); sel.id = 'sim-' + id + '-' + c.id;
        c.options.forEach(function (o) {
          var opt = document.createElement('option'); opt.value = o.value; opt.innerHTML = bi(o.zh, o.en); sel.appendChild(opt);
        });
        sel.addEventListener('change', function () { state[c.id] = parseFloat(sel.value); update(); });
        wrap.appendChild(sel);
        wrap._set = function (val) { sel.value = String(val); state[c.id] = parseFloat(sel.value); };
      } else if (c.kind === 'check') {
        var chk = document.createElement('input'); chk.type = 'checkbox'; chk.checked = !!c.value; chk.id = 'sim-' + id + '-' + c.id;
        chk.addEventListener('change', function () { state[c.id] = chk.checked; update(); });
        wrap.appendChild(chk);
        wrap._set = function (val) { chk.checked = !!val; state[c.id] = chk.checked; };
      } else {
        var inp = document.createElement('input'); inp.type = 'range'; inp.min = c.min; inp.max = c.max; inp.step = c.step; inp.value = c.value; inp.id = 'sim-' + id + '-' + c.id;
        var out = document.createElement('output');
        lab.appendChild(out);
        function sync() {
          state[c.id] = parseFloat(inp.value);
          out.textContent = fmt(state[c.id], c.step < 0.01 ? 3 : c.step < 1 ? 2 : 0) + (c.unit ? ' ' + c.unit : '');
        }
        inp.addEventListener('input', function () { sync(); update(); });
        wrap.appendChild(inp);
        sync();
        wrap._set = function (val) { inp.value = String(val); sync(); };
      }
      return wrap;
    }

    var controlEls = {};
    def.controls.forEach(function (c) { var el = makeControl(c); controlEls[c.id] = el; controlsEl.appendChild(el); });

    var outputEls = {};
    def.outputs.forEach(function (o) {
      var d = document.createElement('div'); d.className = 'nc-sim-readout';
      d.innerHTML = '<span>' + bi(o.zh, o.en) + '</span><b>—</b>';
      outputEls[o.id] = d.querySelector('b'); readoutsEl.appendChild(d);
    });

    (def.presets || []).forEach(function (ps) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'nc-sim-btn'; b.innerHTML = bi(ps.zh, ps.en);
      b.addEventListener('click', function () {
        Object.keys(ps.values).forEach(function (k) { if (controlEls[k]) controlEls[k]._set(ps.values[k]); });
        update();
      });
      presetsEl.appendChild(b);
    });
    host.querySelector('.nc-sim-reset').addEventListener('click', function () {
      def.controls.forEach(function (c) { if (controlEls[c.id]) controlEls[c.id]._set(c.value); });
      update();
    });

    var phase = 0, raf = null, last = 0;
    function update() {
      var out = def.compute(state);
      var formatted = def.format ? def.format(out) : {};
      def.outputs.forEach(function (o) { if (outputEls[o.id]) outputEls[o.id].textContent = formatted[o.id] != null ? formatted[o.id] : '—'; });
      var ctxPack = fitCanvas(canvas);
      var pass = Object.assign({}, state, out);
      pass.phase = phase;
      def.draw(ctxPack.ctx, ctxPack.w, ctxPack.h, state, pass);
      host.setAttribute('data-ready', '1');
    }
    function loop(ts) {
      if (!def.animate || reduced || document.hidden) { raf = null; return; }
      if (!last) last = ts;
      var dt = Math.min(0.05, (ts - last) / 1000); last = ts;
      phase += dt * Math.max(0.4, state.f || 1) * 1.8;
      update();
      raf = window.requestAnimationFrame(loop);
    }
    if (def.animate && !reduced) raf = window.requestAnimationFrame(loop);
    window.addEventListener('resize', function () { update(); });
    document.addEventListener('ncn:lang', function () { langEn = isEn(); update(); });
    update();
  }

  HOSTS.forEach(mount);
})();