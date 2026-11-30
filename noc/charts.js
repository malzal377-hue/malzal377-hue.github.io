/* Tiny canvas chart kit: time-series line/area chart with crosshair tooltip, bar chart with hover, SVG sparkline. */
(function () {
  'use strict';
  var tipEl;
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function color(c) { return c && c.indexOf('--') === 0 ? css(c) : c; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function showTip(x, y, html) {
    tipEl = tipEl || document.getElementById('tip');
    tipEl.innerHTML = html; tipEl.hidden = false;
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    var left = x + 14, top = y + 14;
    if (left + w > vw - 8) left = x - w - 14;
    if (top + h > vh - 8) top = y - h - 14;
    tipEl.style.left = Math.max(8, left) + 'px'; tipEl.style.top = Math.max(8, top) + 'px';
  }
  function hideTip() { if (tipEl) tipEl.hidden = true; }

  function niceMax(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    var n = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10;
    return n * p;
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function timeLabel(t, span) {
    var d = new Date(t);
    if (span > 2 * 86400000) return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ' + d.getDate();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fullTime(t) { var d = new Date(t); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }

  function setupCanvas(el, h) {
    var cv = el.querySelector('canvas');
    if (!cv) { cv = document.createElement('canvas'); el.appendChild(cv); }
    var dpr = window.devicePixelRatio || 1, w = el.clientWidth || 300;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px';
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { cv: cv, ctx: ctx, w: w, h: h };
  }

  /* Line chart.
     opts: { height, times:[ms], series:[{name, color:'--s1', values:[], dash:bool, fill:bool}], fmt:fn(v), yMax, thresholds:[{v, label}], hover:true } */
  function LineChart(el, opts) { this.el = el; this.set(opts); var self = this;
    if (window.ResizeObserver) { var lw = el.clientWidth; new ResizeObserver(function () { if (el.clientWidth !== lw) { lw = el.clientWidth; self.draw(); } }).observe(el); }
    el.addEventListener('mousemove', function (e) { self.hover(e); });
    el.addEventListener('mouseleave', function () { self.hi = -1; self.draw(); hideTip(); });
    el.addEventListener('touchstart', function (e) { var t = e.touches[0]; self.hover(t); }, { passive: true });
  }
  LineChart.prototype.set = function (opts) { this.o = opts; this.hi = -1; this.draw(); };
  LineChart.prototype.draw = function () {
    var o = this.o, S = setupCanvas(this.el, o.height || 220), ctx = S.ctx, w = S.w, h = S.h;
    var padL = 58, padR = 12, padT = 10, padB = 24;
    var pw = w - padL - padR, ph = h - padT - padB;
    var n = o.times.length, mx = 0;
    o.series.forEach(function (s) { s.values.forEach(function (v) { if (v != null && v > mx) mx = v; }); });
    (o.thresholds || []).forEach(function (t) { if (t.v > mx && t.v < mx * 1.6) mx = t.v; });
    var ymax = o.yMax || niceMax(mx * 1.08);
    var t0 = o.times[0], t1 = o.times[n - 1], span = t1 - t0 || 1;
    var X = function (t) { return padL + (t - t0) / span * pw; }, Y = function (v) { return padT + ph - (v / ymax) * ph; };
    this.geo = { padL: padL, pw: pw, X: X, Y: Y, t0: t0, span: span };
    ctx.clearRect(0, 0, w, h);
    ctx.font = '11px system-ui, sans-serif'; ctx.textBaseline = 'middle';
    // grid + y labels
    var ticks = 4; ctx.lineWidth = 1;
    for (var i = 0; i <= ticks; i++) {
      var v = ymax * i / ticks, y = Math.round(Y(v)) + 0.5;
      ctx.strokeStyle = i === 0 ? css('--axis') : css('--line'); ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillStyle = css('--ink-2'); ctx.textAlign = 'right'; ctx.fillText(o.fmt ? o.fmt(v) : v.toFixed(0), padL - 8, y);
    }
    // x labels
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    var xt = Math.max(2, Math.min(7, Math.floor(pw / 90)));
    for (var j = 0; j <= xt; j++) { var tt = t0 + span * j / xt; ctx.fillStyle = css('--ink-2'); ctx.fillText(timeLabel(tt, span), Math.min(Math.max(X(tt), padL + 16), w - padR - 16), padT + ph + 7); }
    // thresholds
    (o.thresholds || []).forEach(function (t) {
      if (t.v > ymax) return; var y = Math.round(Y(t.v)) + 0.5;
      ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = css('--ink-3'); ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke(); ctx.restore();
      ctx.fillStyle = css('--ink-2'); ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(t.label, w - padR - 2, y - 2);
    });
    // series
    o.series.forEach(function (s) {
      var c = color(s.color); ctx.save();
      ctx.beginPath(); var started = false, firstX = 0, lastX = 0;
      for (var k = 0; k < n; k++) { var vv = s.values[k]; if (vv == null) { continue; } var px = X(o.times[k]), py = Y(Math.min(vv, ymax)); if (!started) { ctx.moveTo(px, py); started = true; firstX = px; } else ctx.lineTo(px, py); lastX = px; }
      if (s.fill && started) {
        ctx.save(); ctx.lineTo(lastX, Y(0)); ctx.lineTo(firstX, Y(0)); ctx.closePath();
        var g = ctx.createLinearGradient(0, padT, 0, padT + ph); g.addColorStop(0, c + '55'); g.addColorStop(1, c + '05');
        ctx.fillStyle = g; ctx.fill(); ctx.restore();
        ctx.beginPath(); started = false;
        for (var k2 = 0; k2 < n; k2++) { var v2 = s.values[k2]; if (v2 == null) continue; var px2 = X(o.times[k2]), py2 = Y(Math.min(v2, ymax)); if (!started) { ctx.moveTo(px2, py2); started = true; } else ctx.lineTo(px2, py2); }
      }
      if (s.dash) ctx.setLineDash([5, 4]);
      ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
    });
    // hover crosshair
    if (this.hi >= 0) {
      var hx = Math.round(X(o.times[this.hi])) + 0.5;
      ctx.strokeStyle = css('--axis'); ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, padT + ph); ctx.stroke();
      var surf = css('--surface');
      o.series.forEach(function (s) { var v = s.values[this.hi]; if (v == null) return; ctx.beginPath(); ctx.arc(hx, Y(Math.min(v, ymax)), 4.5, 0, 7); ctx.fillStyle = color(s.color); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = surf; ctx.stroke(); }, this);
    }
  };
  LineChart.prototype.hover = function (e) {
    var g = this.geo, o = this.o; if (!g) return;
    var r = this.el.getBoundingClientRect(), x = e.clientX - r.left;
    if (x < g.padL - 10) { this.hi = -1; this.draw(); hideTip(); return; }
    var t = g.t0 + (x - g.padL) / g.pw * g.span, best = 0, bd = Infinity;
    for (var i = 0; i < o.times.length; i++) { var d = Math.abs(o.times[i] - t); if (d < bd) { bd = d; best = i; } }
    this.hi = best; this.draw();
    var rows = o.series.map(function (s) {
      var v = s.values[best];
      return '<div class="r"><span><i class="sw" style="background:' + color(s.color) + '"></i>' + esc(s.name) + '</span><b>' + (v == null ? '—' : (o.fmt ? o.fmt(v) : v)) + '</b></div>';
    }).join('');
    showTip(e.clientX, e.clientY, '<div class="t">' + fullTime(o.times[best]) + '</div>' + rows + (o.tipExtra ? o.tipExtra(best) : ''));
  };

  /* Bar chart (vertical). opts: { height, bars:[{label, value, color, tip:html}], yMin, yMax, fmt, thresholds:[{v,label}], base } */
  function BarChart(el, opts) { this.el = el; this.set(opts); var self = this;
    if (window.ResizeObserver) { var lw = el.clientWidth; new ResizeObserver(function () { if (el.clientWidth !== lw) { lw = el.clientWidth; self.draw(); } }).observe(el); }
    el.addEventListener('mousemove', function (e) { self.hover(e); });
    el.addEventListener('mouseleave', function () { self.hi = -1; self.draw(); hideTip(); });
  }
  BarChart.prototype.set = function (opts) { this.o = opts; this.hi = -1; this.draw(); };
  BarChart.prototype.draw = function () {
    var o = this.o, S = setupCanvas(this.el, o.height || 200), ctx = S.ctx, w = S.w, h = S.h;
    var padL = 48, padR = 8, padT = 10, padB = 34, pw = w - padL - padR, ph = h - padT - padB;
    var lo = o.yMin, hi = o.yMax, base = o.base != null ? o.base : lo;
    var Y = function (v) { return padT + ph - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * ph; };
    ctx.clearRect(0, 0, w, h); ctx.font = '11px system-ui, sans-serif';
    for (var i = 0; i <= 4; i++) {
      var v = lo + (hi - lo) * i / 4, y = Math.round(Y(v)) + 0.5;
      ctx.strokeStyle = i === 0 ? css('--axis') : css('--line'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillStyle = css('--ink-2'); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(o.fmt ? o.fmt(v) : v, padL - 6, y);
    }
    var n = o.bars.length || 1, slot = pw / n, bw = Math.max(3, Math.min(28, slot - 2));
    this.geo = { padL: padL, slot: slot };
    var by = Y(base), every = Math.ceil(n / Math.max(1, Math.floor(pw / 46)));
    o.bars.forEach(function (b, k) {
      var x = padL + k * slot + (slot - bw) / 2, y = Y(b.value);
      var top = Math.min(y, by), hh = Math.max(1.5, Math.abs(by - y));
      ctx.fillStyle = color(b.color); ctx.globalAlpha = this.hi >= 0 && this.hi !== k ? 0.45 : 1;
      var r = Math.min(4, bw / 2, hh / 2);
      ctx.beginPath();
      if (y <= by) { ctx.moveTo(x, top + hh); ctx.lineTo(x, top + r); ctx.quadraticCurveTo(x, top, x + r, top); ctx.lineTo(x + bw - r, top); ctx.quadraticCurveTo(x + bw, top, x + bw, top + r); ctx.lineTo(x + bw, top + hh); }
      else { ctx.moveTo(x, top); ctx.lineTo(x, top + hh - r); ctx.quadraticCurveTo(x, top + hh, x + r, top + hh); ctx.lineTo(x + bw - r, top + hh); ctx.quadraticCurveTo(x + bw, top + hh, x + bw, top + hh - r); ctx.lineTo(x + bw, top); }
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      if (k % every === 0) { ctx.fillStyle = css('--ink-2'); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(b.label, x + bw / 2, padT + ph + 6); }
      if (b.mark) { ctx.fillStyle = css('--ink'); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(b.mark, x + bw / 2, top - 2); }
    }, this);
    (o.thresholds || []).forEach(function (t, ti) {
      var y = Math.round(Y(t.v)) + 0.5; ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = css('--ink-3'); ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke(); ctx.restore();
      // first label above its line, later ones below, so close thresholds never overlap
      var tw = ctx.measureText(t.label).width, ly = ti === 0 ? y - 9 : y + 9;
      ctx.fillStyle = css('--surface'); ctx.globalAlpha = 0.85; ctx.fillRect(padL + 4, ly - 7, tw + 6, 14); ctx.globalAlpha = 1;
      ctx.fillStyle = css('--ink-2'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t.label, padL + 7, ly);
    });
  };
  BarChart.prototype.hover = function (e) {
    var g = this.geo; if (!g) return; var r = this.el.getBoundingClientRect(), k = Math.floor((e.clientX - r.left - g.padL) / g.slot);
    if (k < 0 || k >= this.o.bars.length) { this.hi = -1; this.draw(); hideTip(); return; }
    if (k !== this.hi) { this.hi = k; this.draw(); }
    showTip(e.clientX, e.clientY, this.o.bars[k].tip || esc(this.o.bars[k].label));
  };

  function spark(values, colorVar, w, h) {
    w = w || 90; h = h || 24;
    var mx = 0; values.forEach(function (v) { if (v > mx) mx = v; }); mx = mx || 1;
    var pts = values.map(function (v, i) { return (i / (values.length - 1) * w).toFixed(1) + ',' + (h - 2 - (v || 0) / mx * (h - 4)).toFixed(1); }).join(' ');
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="var(' + colorVar + ')" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  }

  window.Charts = { LineChart: LineChart, BarChart: BarChart, spark: spark, showTip: showTip, hideTip: hideTip, color: color, fullTime: fullTime, esc: esc };
})();
