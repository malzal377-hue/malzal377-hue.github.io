/* Aurum charts: small SVG chart kit. Every chart is drawn at its container's real
   width (re-drawn on resize) so text stays 11px on phones and desktops alike.
   Hover/touch: marks carry data-tip (tooltip HTML); line charts get a crosshair. */
(function () {
  'use strict';
  var C = {};
  var fmt = function (v) { return String(Math.round(v)); };
  var fmtShort = function (v) { return String(Math.round(v)); };
  C.setFormat = function (f, s) { fmt = f; fmtShort = s || f; };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  C.esc = esc;

  /* "Nice" axis ticks: 0 .. max in 3-5 round steps. */
  function ticks(max, n) {
    if (!(max > 0)) return [0, 1];
    var raw = max / (n || 4), mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
    var step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag, out = [];
    for (var v = 0; v <= max + step * 0.001; v += step) out.push(v);
    if (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
    return out;
  }
  function ticksRange(min, max) {
    if (min >= 0) return ticks(max);
    var span = max - min, t = ticks(span), step = t[1] - t[0], lo = Math.floor(min / step) * step, out = [];
    for (var v = lo; v <= max + step * 0.999; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : v);
    return out;
  }

  /* Rounded-top bar path anchored square on the baseline (4px data-end radius). */
  function barPath(x, y, w, h, up) {
    if (h <= 0.5) return '';
    var r = Math.min(4, w / 2, h);
    if (up) return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
    return 'M' + x + ',' + y + 'V' + (y + h - r) + 'Q' + x + ',' + (y + h) + ' ' + (x + r) + ',' + (y + h) + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + (y + h) + ' ' + (x + w) + ',' + (y + h - r) + 'V' + y + 'Z';
  }

  /* ---- mounting & resize ---- */
  var mounted = [];
  C.mount = function (el, draw) {
    if (!el) return;
    el._draw = draw;
    mounted.push(el);
    render(el);
  };
  function render(el) {
    var w = Math.max(240, Math.floor(el.clientWidth || el.getBoundingClientRect().width || 320));
    el._w = w;
    el.innerHTML = el._draw(w);
  }
  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      mounted = mounted.filter(function (el) { return document.body.contains(el); });
      mounted.forEach(function (el) { if (Math.abs((el.clientWidth || 0) - el._w) > 4) render(el); });
    }, 120);
  });

  /* ---- grouped bars: groups [{label, values:[], tip}] series [{name, cls}] ---- */
  C.bars = function (groups, series, o) {
    o = o || {};
    return function (W) {
      var H = o.height || 200, padL = 44, padR = 6, padT = 10, padB = 24;
      var max = 0, min = 0;
      groups.forEach(function (g) { g.values.forEach(function (v) { if (v > max) max = v; if (v < min) min = v; }); });
      var t = ticksRange(min, max), top = t[t.length - 1], bot = t[0];
      var ih = H - padT - padB, iw = W - padL - padR;
      var y = function (v) { return padT + ih * (top - v) / (top - bot || 1); };
      var bw = iw / groups.length, ns = series.length;
      var inner = Math.min(bw * 0.72, ns * 22), gap = ns > 1 ? 2 : 0;
      var each = (inner - gap * (ns - 1)) / ns;
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" height="' + H + '" role="img" aria-label="' + esc(o.label || 'Bar chart') + '">';
      t.forEach(function (v) {
        s += '<line class="' + (v === 0 ? 'ax' : 'gl') + '" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>';
        s += '<text x="' + (padL - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(fmtShort(v)) + '</text>';
      });
      var every = Math.ceil(groups.length / Math.max(1, Math.floor(iw / 34)));
      groups.forEach(function (g, i) {
        var gx = padL + bw * i + (bw - inner) / 2;
        g.values.forEach(function (v, k) {
          var x = gx + k * (each + gap), y0 = y(0), yv = y(v);
          var d = v >= 0 ? barPath(x, yv, each, y0 - yv, true) : barPath(x, y0, each, yv - y0, false);
          if (d) s += '<path class="mk ' + (g.cls ? g.cls[k] : series[k].cls) + '" d="' + d + '"/>';
        });
        s += '<rect class="hit" x="' + (padL + bw * i) + '" y="' + padT + '" width="' + bw + '" height="' + ih + '" data-tip="' + esc(g.tip || '') + '" data-grp="' + i + '"/>';
        if (i % every === 0) s += '<text x="' + (padL + bw * i + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(g.label) + '</text>';
      });
      return s + '</svg>';
    };
  };

  /* ---- line / area with crosshair: points [{label, v, tip}] ---- */
  var lineData = {}, lineSeq = 0;
  C.line = function (points, o) {
    o = o || {};
    return function (W) {
      var H = o.height || 190, padL = o.axis === false ? 0 : 48, padR = 8, padT = 12, padB = o.axis === false ? 4 : 24;
      var vs = points.map(function (p) { return p.v; });
      var mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs);
      var t;
      if (o.axis === false) { var pad = (mx - mn) * 0.12 || Math.abs(mx) * 0.1 || 1; t = [mn - pad, mx + pad]; }
      else { t = mn >= 0 && o.zero ? ticks(mx) : niceRange(mn, mx); }
      var lo = t[0], hi = t[t.length - 1];
      var iw = W - padL - padR, ih = H - padT - padB;
      var x = function (i) { return padL + (points.length < 2 ? iw / 2 : iw * i / (points.length - 1)); };
      var y = function (v) { return padT + ih * (hi - v) / (hi - lo || 1); };
      var id = 'ln' + (++lineSeq), cls = o.cls || 'l1', fillVar = o.color || 'var(--s1)';
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" height="' + H + '" role="img" aria-label="' + esc(o.label || 'Line chart') + '">';
      s += '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + fillVar + '" stop-opacity=".32"/><stop offset="1" stop-color="' + fillVar + '" stop-opacity="0"/></linearGradient></defs>';
      if (o.axis !== false) {
        t.forEach(function (v) {
          s += '<line class="gl" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>';
          s += '<text x="' + (padL - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(fmtShort(v)) + '</text>';
        });
        var every = Math.ceil(points.length / Math.max(1, Math.floor(iw / 52)));
        points.forEach(function (p, i) {
          if (i % every === 0 || i === points.length - 1 && points.length < 14) s += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(p.label) + '</text>';
        });
      }
      var path = points.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.v).toFixed(1); }).join('');
      s += '<path d="' + path + 'L' + x(points.length - 1) + ',' + (padT + ih) + 'L' + x(0) + ',' + (padT + ih) + 'Z" fill="url(#' + id + 'g)"/>';
      s += '<path class="' + cls + '" d="' + path + '" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      var last = points.length - 1;
      s += '<circle class="pt" cx="' + x(last) + '" cy="' + y(points[last].v) + '" r="4.5" style="fill:' + fillVar + '"/>';
      s += '<g class="xhg" style="display:none"><line class="xh" y1="' + padT + '" y2="' + (padT + ih) + '"/><circle class="pt" r="5" style="fill:' + fillVar + '"/></g>';
      s += '<rect class="hit" data-line="' + id + '" x="' + padL + '" y="0" width="' + iw + '" height="' + H + '"/>';
      lineData[id] = { xs: points.map(function (p, i) { return x(i); }), ys: points.map(function (p) { return y(p.v); }), tips: points.map(function (p) { return p.tip; }), W: W };
      return s + '</svg>';
    };
  };
  function niceRange(mn, mx) {
    if (mn === mx) { mn -= 1; mx += 1; }
    var t = ticks(mx - mn, 4), step = t[1] - t[0], lo = Math.floor(mn / step) * step, out = [];
    for (var v = lo; v < mx + step; v += step) out.push(v);
    return out;
  }

  /* ---- donut: items [{name, value, cls, tip}] ---- */
  C.donut = function (items, o) {
    o = o || {};
    return function () {
      var S = 170, r = 76, w = 20, cx = S / 2, cy = S / 2, tot = items.reduce(function (a, b) { return a + b.value; }, 0);
      var s = '<svg viewBox="0 0 ' + S + ' ' + S + '" width="' + S + '" height="' + S + '" role="img" aria-label="' + esc(o.label || 'Donut chart') + '">';
      if (!tot) return s + '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r - w / 2) + '" fill="none" stroke="var(--seq0)" stroke-width="' + w + '"/></svg>';
      var a0 = -Math.PI / 2, gapA = items.length > 1 ? 2 / (r - w / 2) : 0; /* 2px surface gap between segments */
      items.forEach(function (it, i) {
        var frac = it.value / tot, a1 = a0 + frac * Math.PI * 2;
        var s0 = a0 + gapA / 2, s1 = Math.max(s0 + 0.001, a1 - gapA / 2);
        if (frac >= 0.9999) { s0 = -Math.PI / 2; s1 = s0 + Math.PI * 2 - 0.0001; }
        var ro = r, ri = r - w, large = s1 - s0 > Math.PI ? 1 : 0;
        var p = 'M' + (cx + ro * Math.cos(s0)) + ',' + (cy + ro * Math.sin(s0)) +
          'A' + ro + ',' + ro + ' 0 ' + large + ' 1 ' + (cx + ro * Math.cos(s1)) + ',' + (cy + ro * Math.sin(s1)) +
          'L' + (cx + ri * Math.cos(s1)) + ',' + (cy + ri * Math.sin(s1)) +
          'A' + ri + ',' + ri + ' 0 ' + large + ' 0 ' + (cx + ri * Math.cos(s0)) + ',' + (cy + ri * Math.sin(s0)) + 'Z';
        s += '<path class="mk ' + it.cls + '" d="' + p + '" data-tip="' + esc(it.tip || '') + '"/>';
        a0 = a1;
      });
      s += '<text class="donut-center" x="' + cx + '" y="' + (cy - 6) + '" text-anchor="middle">' + esc(o.caption || 'Total') + '</text>';
      s += '<text class="donut-total" x="' + cx + '" y="' + (cy + 14) + '" text-anchor="middle">' + esc(fmtShort(tot)) + '</text>';
      return s + '</svg>';
    };
  };

  /* ---- tooltip & hover ---- */
  var tip;
  function showTip(html, ev) {
    tip = tip || document.getElementById('tip');
    if (!html) return hideTip();
    tip.innerHTML = html;
    tip.hidden = false;
    var r = tip.getBoundingClientRect(), x = ev.clientX + 14, y = ev.clientY - r.height - 12;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (x < 8) x = 8;
    if (y < 8) y = ev.clientY + 18;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function hideTip() { if (tip) tip.hidden = true; }
  function clearHot(chart) {
    if (!chart) return;
    chart.classList.remove('dim');
    chart.querySelectorAll('.hot').forEach(function (n) { n.classList.remove('hot'); });
    var g = chart.querySelector('.xhg'); if (g) g.style.display = 'none';
  }
  var active = null;
  function onMove(ev) {
    var t = ev.target;
    if (!(t instanceof Element)) return;
    var chart = t.closest('.chart');
    if (active && active !== chart) { clearHot(active); active = null; }
    if (!chart) { hideTip(); return; }
    var ln = t.getAttribute('data-line');
    if (ln && lineData[ln]) {
      var d = lineData[ln], svg = t.ownerSVGElement, rect = svg.getBoundingClientRect();
      var px = (ev.clientX - rect.left) * (d.W / rect.width), best = 0;
      d.xs.forEach(function (xv, i) { if (Math.abs(xv - px) < Math.abs(d.xs[best] - px)) best = i; });
      var g = svg.querySelector('.xhg');
      g.style.display = '';
      g.querySelector('line').setAttribute('x1', d.xs[best]); g.querySelector('line').setAttribute('x2', d.xs[best]);
      g.querySelector('circle').setAttribute('cx', d.xs[best]); g.querySelector('circle').setAttribute('cy', d.ys[best]);
      active = chart;
      return showTip(d.tips[best], ev);
    }
    var html = t.getAttribute('data-tip');
    if (html != null) {
      clearHot(chart);
      chart.classList.add('dim');
      if (t.classList.contains('mk')) t.classList.add('hot');
      var grp = t.getAttribute('data-grp');
      if (grp != null) {
        var mks = [];
        /* bars of this group are the .mk paths drawn just before its hit rect */
        var n = t.previousElementSibling;
        while (n && n.classList.contains('mk')) { mks.push(n); n = n.previousElementSibling; }
        mks.forEach(function (m) { m.classList.add('hot'); });
      }
      active = chart;
      return showTip(html, ev);
    }
    clearHot(chart); hideTip();
  }
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerdown', onMove, { passive: true });
  document.addEventListener('scroll', function () { hideTip(); if (active) { clearHot(active); active = null; } }, { passive: true, capture: true });

  window.Charts = C;
})();
