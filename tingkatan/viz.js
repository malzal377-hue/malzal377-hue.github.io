/* Genius Tingkatan — pelukis rajah, carta dan jadual untuk nota.
 * Item nota boleh berupa objek {d: jenis, ...}. Semua dilukis sebagai HTML/SVG (berfungsi luar talian & mod gelap).
 * Jenis: table, bar, pie, line, plot, flow, cycle, timeline, venn, atom, tri, icons, box, numline, fig
 */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  var PAL = ['#7c5cff', '#2bb3a3', '#f2994a', '#eb5757', '#2d9cdb', '#f2c94c', '#9b51e0', '#27ae60', '#e67ea8', '#56ccf2'];
  function cap(o) { return o.cap ? '<figcaption>' + fmt(o.cap) + '</figcaption>' : ''; }
  function wrap(o, inner, cls) { return '<figure class="viz ' + (cls || '') + '">' + inner + cap(o) + '</figure>'; }
  function svg(w, h, body) { return '<svg class="dg" viewBox="0 0 ' + w + ' ' + h + '" role="img" xmlns="http://www.w3.org/2000/svg">' + body + '</svg>'; }
  function t(x, y, s, a, cls) { return '<text x="' + x + '" y="' + y + '" text-anchor="' + (a || 'middle') + '" class="' + (cls || 't') + '">' + esc(s) + '</text>'; }
  function lbl(x1, y1, x2, y2, s, a) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="ld"/>' + t(x2 + (a === 'end' ? -3 : a === 'start' ? 3 : 0), y2 + 4, s, a); }
  var ARROW = '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ahd"/></marker></defs>';
  function nice(max) { if (!(max > 0)) return 1; var p = Math.pow(10, Math.floor(Math.log10(max))), m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  function num(v) { return Math.abs(v) >= 1000 ? v.toLocaleString('ms-MY') : String(Math.round(v * 100) / 100); }

  var R = {};
  R.table = function (o) {
    var h = '<div class="tbl-wrap"><table class="vt">' + (o.h ? '<thead><tr>' + o.h.map(function (c) { return '<th>' + fmt(c) + '</th>'; }).join('') + '</tr></thead>' : '') +
      '<tbody>' + o.r.map(function (row) { return '<tr>' + row.map(function (c, i) { return (i === 0 && o.rh ? '<th>' : '<td>') + fmt(c) + (i === 0 && o.rh ? '</th>' : '</td>'); }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    return wrap(o, h);
  };
  R.bar = function (o) {
    var max = Math.max.apply(null, o.data.map(function (d) { return d[1]; }));
    var h = '<div class="bars">' + o.data.map(function (d, i) {
      return '<div class="br"><span class="bl">' + fmt(d[0]) + '</span><span class="bt"><i style="width:' + Math.max(2, d[1] / max * 100) + '%;background:' + (d[2] || PAL[i % PAL.length]) + '"></i></span><span class="bv">' + num(d[1]) + (o.unit ? ' ' + esc(o.unit) : '') + '</span></div>';
    }).join('') + '</div>';
    return wrap(o, h);
  };
  R.pie = function (o) {
    var tot = o.data.reduce(function (s, d) { return s + d[1]; }, 0), a0 = -Math.PI / 2, b = '';
    o.data.forEach(function (d, i) {
      var a1 = a0 + d[1] / tot * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
      var x0 = 80 + 70 * Math.cos(a0), y0 = 80 + 70 * Math.sin(a0), x1 = 80 + 70 * Math.cos(a1), y1 = 80 + 70 * Math.sin(a1);
      b += d[1] / tot > 0.999 ? '<circle cx="80" cy="80" r="70" fill="' + PAL[i % PAL.length] + '"/>' :
        '<path d="M80,80 L' + x0 + ',' + y0 + ' A70,70 0 ' + large + ' 1 ' + x1 + ',' + y1 + ' Z" fill="' + (d[2] || PAL[i % PAL.length]) + '" class="pw"/>';
      a0 = a1;
    });
    b += '<circle cx="80" cy="80" r="34" class="hole"/>';
    var leg = '<ul class="leg">' + o.data.map(function (d, i) { return '<li><i style="background:' + (d[2] || PAL[i % PAL.length]) + '"></i>' + fmt(d[0]) + ' <b>' + num(d[1] / tot * 100) + '%</b></li>'; }).join('') + '</ul>';
    return wrap(o, '<div class="pie">' + svg(160, 160, b) + leg + '</div>');
  };
  function axes(o, xr, yr, inner) {
    var W = 320, H = 210, L = 38, B = 28, T = 10, Rr = 12, pw = W - L - Rr, ph = H - B - T;
    function X(v) { return L + (v - xr[0]) / (xr[1] - xr[0]) * pw; }
    function Y(v) { return T + ph - (v - yr[0]) / (yr[1] - yr[0]) * ph; }
    var g = '', v;
    function steps(r, n) { var st = o.step || nice((r[1] - r[0]) / n); if (st > (r[1] - r[0]) / 3) st = nice((r[1] - r[0]) / 4) / 2 || st; var a = [], k = Math.ceil(r[0] / st - 1e-9) * st; for (; k <= r[1] + 1e-9; k += st) a.push(Math.round(k * 1e6) / 1e6); return a; }
    (o.xticks || steps(xr, 6)).forEach(function (v) { var lb = Array.isArray(v) ? v[1] : num(v); v = Array.isArray(v) ? v[0] : v; g += '<line x1="' + X(v) + '" y1="' + T + '" x2="' + X(v) + '" y2="' + (T + ph) + '" class="gr"/>' + t(X(v), H - B + 14, lb, 'middle', 'ts'); });
    (o.yticks || steps(yr, 5)).forEach(function (v) { g += '<line x1="' + L + '" y1="' + Y(v) + '" x2="' + (L + pw) + '" y2="' + Y(v) + '" class="gr"/>' + t(L - 4, Y(v) + 3, num(v), 'end', 'ts'); });
    if (xr[0] <= 0 && xr[1] >= 0) g += '<line x1="' + X(0) + '" y1="' + T + '" x2="' + X(0) + '" y2="' + (T + ph) + '" class="ax"/>';
    if (yr[0] <= 0 && yr[1] >= 0) g += '<line x1="' + L + '" y1="' + Y(0) + '" x2="' + (L + pw) + '" y2="' + Y(0) + '" class="ax"/>';
    g += '<rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" class="frame"/>';
    g += inner(X, Y);
    if (o.xl) g += t(L + pw, H - 2, o.xl, 'end', 'ts b');
    if (o.yl) g += t(L + 2, T + 10, o.yl, 'start', 'ts b');
    return svg(W, H, g);
  }
  R.line = function (o) {
    var pts = []; o.series.forEach(function (s) { pts = pts.concat(s.p); });
    var xr = o.xr || [Math.min.apply(null, pts.map(function (p) { return p[0]; })), Math.max.apply(null, pts.map(function (p) { return p[0]; }))];
    var ymax = Math.max.apply(null, pts.map(function (p) { return p[1]; })), ymin = Math.min(0, Math.min.apply(null, pts.map(function (p) { return p[1]; })));
    var yr = o.yr || [ymin, nice(ymax)];
    var leg = o.series.length > 1 ? '<ul class="leg row">' + o.series.map(function (s, i) { return '<li><i style="background:' + PAL[i] + '"></i>' + fmt(s.n) + '</li>'; }).join('') + '</ul>' : '';
    return wrap(o, axes(o, xr, yr, function (X, Y) {
      return o.series.map(function (s, i) {
        var d = s.p.map(function (p, j) { return (j ? 'L' : 'M') + X(p[0]) + ',' + Y(p[1]); }).join(' ');
        return '<path d="' + d + '" class="ln" style="stroke:' + PAL[i] + '"/>' + s.p.map(function (p) { return '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="3" fill="' + PAL[i] + '"/>'; }).join('');
      }).join('');
    }) + leg);
  };
  R.plot = function (o) {
    var fns = o.f.map(function (f) { try { return new Function('x', 'with(Math){return (' + f + ');}'); } catch (e) { return function () { return NaN; }; } });
    var xr = o.x || [-5, 5], yr = o.y || [-5, 5];
    var leg = o.f.length > 1 || o.n ? '<ul class="leg row">' + o.f.map(function (f, i) { return '<li><i style="background:' + PAL[i] + '"></i>' + esc((o.n && o.n[i]) || ('y = ' + f)) + '</li>'; }).join('') + '</ul>' : '';
    return wrap(o, axes(o, xr, yr, function (X, Y) {
      return fns.map(function (fn, i) {
        var d = '', pen = false;
        for (var k = 0; k <= 200; k++) {
          var x = xr[0] + (xr[1] - xr[0]) * k / 200, y = fn(x);
          if (!isFinite(y) || y < yr[0] - (yr[1] - yr[0]) || y > yr[1] + (yr[1] - yr[0])) { pen = false; continue; }
          d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ',' + Y(y).toFixed(1) + ' '; pen = true;
        }
        return '<path d="' + d + '" class="ln" style="stroke:' + PAL[i] + '" clip-path="url(#none)"/>';
      }).join('') + (o.pts || []).map(function (p) { return '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="3.5" class="pt"/>' + (p[2] ? t(X(p[0]) + 6, Y(p[1]) - 6, p[2], 'start', 'ts b') : ''); }).join('');
    }) + leg);
  };
  R.flow = function (o) {
    var h = '<div class="flow' + (o.v ? ' v' : '') + '">' + o.items.map(function (it, i) {
      var main = Array.isArray(it) ? it[0] : it, sub = Array.isArray(it) ? it[1] : '';
      return (i ? '<span class="fa">' + (o.v ? '↓' : '→') + '</span>' : '') + '<span class="fb" style="border-color:' + PAL[i % PAL.length] + '"><b>' + fmt(main) + '</b>' + (sub ? '<small>' + fmt(sub) + '</small>' : '') + '</span>';
    }).join('') + '</div>';
    return wrap(o, h);
  };
  R.cycle = function (o) {
    var n = o.items.length, cx = 160, cy = 120, r = 85, b = ARROW;
    b += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="cyc"/>';
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + i / n * Math.PI * 2, am = a + Math.PI / n;
      b += '<path d="M' + (cx + r * Math.cos(am - 0.12)) + ',' + (cy + r * Math.sin(am - 0.12)) + ' L' + (cx + r * Math.cos(am + 0.12)) + ',' + (cy + r * Math.sin(am + 0.12)) + '" class="arw" marker-end="url(#ah)"/>';
    }
    for (i = 0; i < n; i++) {
      a = -Math.PI / 2 + i / n * Math.PI * 2;
      var x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), s = o.items[i], w = Math.min(120, s.length * 6.4 + 14);
      b += '<rect x="' + (x - w / 2) + '" y="' + (y - 12) + '" width="' + w + '" height="24" rx="12" fill="' + PAL[i % PAL.length] + '"/>' + t(x, y + 4, s, 'middle', 'tw');
    }
    if (o.c) b += t(cx, cy + 4, o.c, 'middle', 't b');
    return wrap(o, svg(320, 240, b));
  };
  R.timeline = function (o) {
    return wrap(o, '<ol class="tl">' + o.items.map(function (it, i) { return '<li><span class="ty" style="background:' + PAL[i % PAL.length] + '">' + esc(it[0]) + '</span><span>' + fmt(it[1]) + '</span></li>'; }).join('') + '</ol>');
  };
  function wrapTxt(str, n) {
    var out = [];
    str.split(/[,;]\s*/).forEach(function (ph) {
      var cur = '';
      ph.split(/\s+/).forEach(function (w) { if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
      if (cur) out.push(cur);
    });
    return out.slice(0, 7);
  }
  R.venn = function (o) {
    var b = '<rect x="2" y="2" width="316" height="196" rx="10" class="frame"/>' + (o.u ? t(14, 18, o.u, 'start', 'ts b') : '') +
      '<circle cx="120" cy="105" r="72" fill="' + PAL[0] + '" class="vc"/><circle cx="200" cy="105" r="72" fill="' + PAL[1] + '" class="vc"/>' +
      t(80, 30, o.a, 'middle', 't b') + t(240, 30, o.b, 'middle', 't b');
    function col(items, x, n) { if (typeof items === 'string') items = wrapTxt(items, n || 14); return (items || []).map(function (s, i) { return t(x, 92 + i * 15 - (items.length - 1) * 4, s, 'middle', 'ts'); }).join(''); }
    b += col(o.ao, 86) + col(o.ab, 160, 9) + col(o.bo, 234) + (o.out ? t(300, 188, o.out, 'end', 'ts') : '');
    return wrap(o, svg(320, 200, b));
  };
  R.atom = function (o) {
    var cx = 110, cy = 100, b = '<circle cx="' + cx + '" cy="' + cy + '" r="16" fill="' + PAL[3] + '"/>' + t(cx, cy + 3, o.n || '', 'middle', 'tw sm');
    o.shells.forEach(function (k, i) {
      var r = 32 + i * 22; b += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="sh"/>';
      for (var j = 0; j < k; j++) { var a = j / k * Math.PI * 2 - Math.PI / 2; b += '<circle cx="' + (cx + r * Math.cos(a)) + '" cy="' + (cy + r * Math.sin(a)) + '" r="4" fill="' + PAL[4] + '"/>'; }
    });
    b += t(240, 70, o.el || '', 'middle', 't b') + t(240, 92, 'Susunan elektron', 'middle', 'ts') + t(240, 112, o.shells.join('.'), 'middle', 't b') + (o.note ? t(240, 134, o.note, 'middle', 'ts') : '');
    return wrap(o, svg(320, 200, b));
  };
  R.tri = function (o) {
    var b = '<polygon points="40,170 260,170 260,40" class="shp"/><rect x="248" y="158" width="12" height="12" class="ra"/>' +
      '<path d="M78,170 A38,38 0 0 0 73,152" class="ang"/>' + t(88, 162, o.ang || 'θ', 'start', 't b') +
      t(150, 190, o.adj || 'bersebelahan', 'middle', 't') + t(266, 108, o.opp || 'bertentangan', 'start', 't') + t(138, 96, o.hyp || 'hipotenus', 'end', 't');
    return wrap(o, svg(340, 200, b));
  };
  R.icons = function (o) {
    return wrap(o, '<div class="icons">' + o.items.map(function (it) { return '<div class="ic"><span class="ie">' + it[0] + '</span><b>' + fmt(it[1]) + '</b>' + (it[2] ? '<small>' + fmt(it[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>');
  };
  R.box = function (o) {
    return '<div class="kbox"><div class="kt">' + fmt(o.t || 'Rumus penting') + '</div>' + o.b.map(function (l) { return '<div class="kl">' + fmt(l) + '</div>'; }).join('') + '</div>';
  };
  R.numline = function (o) {
    var a = o.from, z = o.to, W = 320, X = function (v) { return 20 + (v - a) / (z - a) * (W - 40); }, b = ARROW;
    b += '<line x1="10" y1="40" x2="' + (W - 10) + '" y2="40" class="ax" marker-end="url(#ah)" marker-start="url(#ah)"/>';
    var st = typeof o.seg === 'number' ? (z - a) / o.seg : 1; for (var v = a; v <= z + 1e-9; v += st) { var vv = Math.round(v * 1000) / 1000; b += '<line x1="' + X(vv) + '" y1="35" x2="' + X(vv) + '" y2="45" class="ax"/>' + t(X(vv), 62, vv, 'middle', 'ts'); }
    (o.marks || []).forEach(function (m) {
      var x = X(m.v), x2 = m.dir === 'r' ? W - 14 : m.dir === 'l' ? 14 : x;
      if (m.dir) b += '<line x1="' + x + '" y1="22" x2="' + x2 + '" y2="22" class="ln" style="stroke:' + PAL[0] + '" marker-end="url(#ah)"/>';
      b += '<circle cx="' + x + '" cy="22" r="5" ' + (m.open ? 'class="opn"' : 'fill="' + PAL[0] + '"') + '/>';
    });
    if (Array.isArray(o.seg)) b += '<line x1="' + X(o.seg[0]) + '" y1="22" x2="' + X(o.seg[1]) + '" y2="22" class="ln" style="stroke:' + PAL[0] + '"/>';
    return wrap(o, svg(W, 72, b));
  };

  R.boxplot = function (o) {
    var a = o.from, z = o.to, W = 320, X = function (v) { return 24 + (v - a) / (z - a) * (W - 48); }, v = o.v, b = '';
    b += '<line x1="' + X(a) + '" y1="88" x2="' + X(z) + '" y2="88" class="ax"/>';
    var st = (z - a) / (o.seg || 5);
    for (var k = a; k <= z + 1e-9; k += st) b += '<line x1="' + X(k) + '" y1="84" x2="' + X(k) + '" y2="92" class="ax"/>' + t(X(k), 106, Math.round(k * 100) / 100, 'middle', 'ts');
    b += '<line x1="' + X(v[0]) + '" y1="48" x2="' + X(v[1]) + '" y2="48" class="ax" style="stroke-width:2"/><line x1="' + X(v[3]) + '" y1="48" x2="' + X(v[4]) + '" y2="48" class="ax" style="stroke-width:2"/>';
    b += '<line x1="' + X(v[0]) + '" y1="38" x2="' + X(v[0]) + '" y2="58" class="ax" style="stroke-width:2"/><line x1="' + X(v[4]) + '" y1="38" x2="' + X(v[4]) + '" y2="58" class="ax" style="stroke-width:2"/>';
    b += '<rect x="' + X(v[1]) + '" y="28" width="' + (X(v[3]) - X(v[1])) + '" height="40" rx="3" fill="' + PAL[0] + '" class="vc"/>';
    b += '<line x1="' + X(v[2]) + '" y1="28" x2="' + X(v[2]) + '" y2="68" class="ax" style="stroke-width:3"/>';
    var lb = o.labels || ['Min', 'Q1', 'Median', 'Q3', 'Maks'];
    v.forEach(function (x, i) { b += t(X(x), i % 2 ? 20 : 16 + (i === 2 ? 0 : 0), lb[i] + ' ' + x, 'middle', 'ts'); });
    return wrap(o, svg(W, 116, b));
  };

  // ---------- Rajah bernama ----------
  var F = {};
  F['sel-tumbuhan'] = function () {
    return svg(340, 210, '<rect x="20" y="20" width="200" height="170" rx="14" class="f-wall"/><rect x="30" y="30" width="180" height="150" rx="10" class="f-cyto"/>' +
      '<rect x="80" y="55" width="110" height="100" rx="30" class="f-vac"/><circle cx="62" cy="70" r="20" class="f-nuc"/><circle cx="62" cy="70" r="7" class="f-dark"/>' +
      '<ellipse cx="55" cy="140" rx="14" ry="7" class="f-chl"/><ellipse cx="130" cy="168" rx="14" ry="6" class="f-chl"/><ellipse cx="200" cy="100" rx="6" ry="13" class="f-chl"/>' +
      lbl(218, 30, 250, 28, 'Dinding sel', 'start') + lbl(209, 45, 250, 50, 'Membran sel', 'start') + lbl(70, 52, 250, 72, 'Nukleus', 'start') +
      lbl(185, 95, 250, 96, 'Vakuol', 'start') + lbl(200, 115, 250, 122, 'Kloroplas', 'start') + lbl(150, 178, 250, 176, 'Sitoplasma', 'start'));
  };
  F['sel-haiwan'] = function () {
    return svg(340, 210, '<path d="M40,100 C30,40 120,15 170,40 C230,60 220,150 170,175 C110,200 50,170 40,100 Z" class="f-cyto f-mem"/>' +
      '<circle cx="120" cy="95" r="26" class="f-nuc"/><circle cx="120" cy="95" r="9" class="f-dark"/>' +
      '<ellipse cx="75" cy="140" rx="16" ry="8" class="f-mito"/><ellipse cx="175" cy="120" rx="16" ry="8" class="f-mito"/><circle cx="165" cy="65" r="5" class="f-dark"/>' +
      lbl(165, 65, 250, 40, 'Ribosom', 'start') + lbl(140, 82, 250, 70, 'Nukleus', 'start') + lbl(190, 120, 250, 104, 'Mitokondria', 'start') +
      lbl(212, 140, 250, 136, 'Membran sel', 'start') + lbl(110, 165, 250, 172, 'Sitoplasma', 'start'));
  };
  F.jantung = function () {
    return svg(340, 272, ARROW + '<g transform="translate(20,40)"><rect x="70" y="50" width="80" height="60" rx="10" class="f-blue"/><rect x="150" y="50" width="80" height="60" rx="10" class="f-red"/>' +
      '<rect x="70" y="110" width="80" height="90" rx="14" class="f-blue"/><rect x="150" y="110" width="80" height="90" rx="14" class="f-red"/>' +
      t(110, 84, 'Atrium kanan', 'middle', 'tw') + t(190, 84, 'Atrium kiri', 'middle', 'tw') + t(110, 160, 'Ventrikel', 'middle', 'tw') + t(110, 174, 'kanan', 'middle', 'tw') + t(190, 160, 'Ventrikel', 'middle', 'tw') + t(190, 174, 'kiri', 'middle', 'tw') +
      '<path d="M20,80 L68,80" class="arw" marker-end="url(#ah)"/><path d="M120,50 L120,10" class="arw" marker-end="url(#ah)"/><path d="M190,50 L190,10" class="arw" marker-end="url(#ah)"/><path d="M290,80 L232,80" class="arw" marker-end="url(#ah)"/></g>' +
      t(4, 108, 'Vena kava', 'start', 'ts b') + t(4, 136, '(dari badan)', 'start', 'ts') + t(140, 34, 'Arteri pulmonari', 'end', 'ts b') + t(140, 46, '→ peparu', 'end', 'ts') +
      t(214, 34, 'Aorta', 'start', 'ts b') + t(214, 46, '→ seluruh badan', 'start', 'ts') + t(336, 108, 'Vena pulmonari', 'end', 'ts b') + t(336, 136, '(dari peparu)', 'end', 'ts') +
      t(170, 266, 'Biru: tanpa oksigen · Merah: beroksigen', 'middle', 'ts'));
  };
  F.bunga = function () {
    return svg(340, 220, '<path d="M150,200 L150,130" class="f-stem"/><ellipse cx="110" cy="105" rx="40" ry="18" class="f-pet" transform="rotate(-25 110 105)"/><ellipse cx="190" cy="105" rx="40" ry="18" class="f-pet" transform="rotate(25 190 105)"/>' +
      '<path d="M135,130 Q150,150 165,130 L162,105 Q150,95 138,105 Z" class="f-green"/><path d="M150,105 L150,55" class="f-styl"/><ellipse cx="150" cy="50" rx="9" ry="6" class="f-stig"/>' +
      '<path d="M140,108 L120,62" class="f-fil"/><path d="M160,108 L180,62" class="f-fil"/><ellipse cx="119" cy="58" rx="7" ry="5" class="f-anth"/><ellipse cx="181" cy="58" rx="7" ry="5" class="f-anth"/>' +
      lbl(158, 50, 230, 25, 'Stigma', 'start') + lbl(152, 80, 240, 48, 'Stil', 'start') + lbl(160, 125, 250, 140, 'Ovari (ovul)', 'start') + lbl(212, 110, 250, 110, 'Kelopak', 'start') +
      lbl(116, 58, 60, 30, 'Anter', 'end') + lbl(130, 85, 60, 75, 'Filamen', 'end') + t(60, 52, '(Stamen ♂)', 'end', 'ts') + t(270, 72, '(Pistil ♀)', 'middle', 'ts'));
  };
  F.daun = function () {
    var cells = ''; for (var i = 0; i < 9; i++) cells += '<rect x="' + (32 + i * 22) + '" y="42" width="18" height="40" rx="6" class="f-green"/>';
    var sp = ''; for (i = 0; i < 8; i++) sp += '<circle cx="' + (40 + i * 25 + (i % 2) * 6) + '" cy="' + (100 + (i % 2) * 10) + '" r="9" class="f-green2"/>';
    return svg(340, 170, '<g transform="translate(-10,0)"></g><rect x="28" y="22" width="200" height="6" class="f-wax"/><rect x="28" y="28" width="200" height="12" class="f-epi"/>' + cells + sp +
      '<rect x="28" y="124" width="200" height="12" class="f-epi"/><path d="M118,136 q10,-12 20,0" class="f-guard"/>' +
      lbl(228, 25, 240, 18, 'Kutikel', 'start') + lbl(228, 34, 240, 38, 'Epidermis atas', 'start') + lbl(228, 62, 240, 62, 'Palisad', 'start') +
      lbl(228, 104, 240, 98, 'Berspan', 'start') + lbl(228, 130, 240, 128, 'Epidermis bawah', 'start') + lbl(128, 140, 200, 158, 'Stoma (sel pengawal)', 'start'));
  };
  F.mata = function () {
    return svg(340, 200, '<g transform="translate(30,0)"><circle cx="140" cy="100" r="70" class="f-eye"/><path d="M75,70 A70,70 0 0 0 75,130" class="f-cornea"/><ellipse cx="88" cy="100" rx="10" ry="26" class="f-lens"/>' +
      '<path d="M200,55 A70,70 0 0 1 200,145" class="f-ret"/><path d="M208,100 L260,100" class="f-nerve"/>' +
      lbl(72, 75, 30, 40, 'Kornea', 'end') + lbl(88, 120, 40, 160, 'Kanta', 'end') + lbl(78, 100, 20, 100, 'Pupil/iris', 'end') +
      lbl(205, 70, 240, 50, 'Retina', 'start') + lbl(235, 100, 240, 124, 'Saraf optik', 'start') + lbl(140, 110, 200, 180, 'Gel vitreus', 'start') + '</g>');
  };
  F.bumi = function () {
    return svg(340, 200, '<path d="M20,190 A150,150 0 0 1 320,190 Z" class="f-crust"/><path d="M30,190 A140,140 0 0 1 310,190 Z" class="f-mantle"/>' +
      '<path d="M95,190 A75,75 0 0 1 245,190 Z" class="f-outer"/><path d="M130,190 A40,40 0 0 1 210,190 Z" class="f-inner"/>' +
      t(170, 50, 'Kerak (pepejal, 5–70 km)', 'middle', 't b') + t(170, 95, 'Mantel (separa cecair)', 'middle', 't') + t(170, 140, 'Teras luar (cecair)', 'middle', 'tw') + t(170, 182, 'Teras dalam', 'middle', 'tw'));
  };
  F['litar-sesiri'] = function () {
    return svg(320, 170, '<rect x="40" y="30" width="240" height="110" class="f-wire"/>' + cell(160, 140) + bulb(110, 30) + bulb(210, 30) + sw(280, 85) +
      t(160, 165, 'Bateri', 'middle', 'ts') + t(110, 14, 'Mentol 1', 'middle', 'ts') + t(210, 14, 'Mentol 2', 'middle', 'ts') + t(300, 85, 'Suis', 'start', 'ts') + t(160, 90, 'Satu laluan arus', 'middle', 't'));
  };
  F['litar-selari'] = function () {
    return svg(320, 190, '<rect x="40" y="30" width="240" height="130" class="f-wire"/><line x1="40" y1="95" x2="280" y2="95" class="f-wire"/>' + cell(160, 160) + bulb(160, 30) + bulb(160, 95) +
      t(160, 185, 'Bateri', 'middle', 'ts') + t(210, 26, 'Mentol 1', 'start', 'ts') + t(210, 91, 'Mentol 2', 'start', 'ts') + t(160, 130, 'Dua laluan — voltan sama', 'middle', 't'));
  };
  function cell(x, y) { return '<rect x="' + (x - 14) + '" y="' + (y - 14) + '" width="28" height="28" class="f-bg"/><line x1="' + (x - 6) + '" y1="' + (y - 14) + '" x2="' + (x - 6) + '" y2="' + (y + 14) + '" class="f-wire3"/><line x1="' + (x + 6) + '" y1="' + (y - 7) + '" x2="' + (x + 6) + '" y2="' + (y + 7) + '" class="f-wire3"/>'; }
  function bulb(x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="12" class="f-bulb"/><path d="M' + (x - 8) + ',' + (y - 8) + ' L' + (x + 8) + ',' + (y + 8) + ' M' + (x + 8) + ',' + (y - 8) + ' L' + (x - 8) + ',' + (y + 8) + '" class="f-wire"/>'; }
  function sw(x, y) { return '<rect x="' + (x - 6) + '" y="' + (y - 16) + '" width="12" height="32" class="f-bg"/><circle cx="' + x + '" cy="' + (y + 12) + '" r="3" class="pt"/><circle cx="' + x + '" cy="' + (y - 12) + '" r="3" class="pt"/><line x1="' + x + '" y1="' + (y + 12) + '" x2="' + (x + 12) + '" y2="' + (y - 10) + '" class="f-wire"/>'; }
  F['kanta-cembung'] = function () {
    var b = ARROW + '<line x1="10" y1="100" x2="330" y2="100" class="ax"/><path d="M170,30 Q192,100 170,170 Q148,100 170,30 Z" class="f-lens"/>' +
      '<circle cx="250" cy="100" r="4" class="pt"/><circle cx="90" cy="100" r="4" class="pt"/>' + t(250, 120, 'F', 'middle', 't b') + t(90, 120, 'F', 'middle', 't b');
    [60, 80, 120, 140].forEach(function (y) { b += '<path d="M20,' + y + ' L170,' + y + ' L320,' + (y + (100 - y) * 1.875) + '" class="ray" marker-end="url(#ah)"/>'; });
    return svg(340, 200, b + t(250, 190, 'Sinar selari menumpu di titik fokus F', 'middle', 'ts'));
  };
  F.prisma = function () {
    var cols = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#3949ab', '#8e24aa'], b = '<polygon points="140,30 80,170 200,170" class="f-glass"/><line x1="10" y1="120" x2="112" y2="105" class="ray-w"/>';
    cols.forEach(function (c, i) { b += '<line x1="168" y1="' + (108 + i * 2) + '" x2="268" y2="' + (62 + i * 19) + '" stroke="' + c + '" stroke-width="3"/>'; });
    ['Merah', 'Jingga', 'Kuning', 'Hijau', 'Biru', 'Indigo', 'Ungu'].forEach(function (s, i) { b += t(274, 66 + i * 19, s, 'start', 'ts'); });
    return svg(340, 200, b + t(10, 108, 'Cahaya putih', 'start', 'ts b'));
  };
  F['keadaan-jirim'] = function () {
    var b = '', i, j;
    b += '<rect x="10" y="20" width="96" height="96" rx="8" class="f-bg"/>'; for (i = 0; i < 5; i++) for (j = 0; j < 5; j++) b += '<circle cx="' + (26 + i * 16) + '" cy="' + (36 + j * 16) + '" r="7" fill="' + PAL[0] + '"/>';
    b += '<rect x="122" y="20" width="96" height="96" rx="8" class="f-bg"/>'; var cp = [[140, 100], [156, 98], [172, 101], [188, 99], [204, 100], [146, 84], [163, 82], [180, 85], [197, 83], [152, 68], [170, 67], [190, 70]];
    cp.forEach(function (p) { b += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7" fill="' + PAL[1] + '"/>'; });
    b += '<rect x="234" y="20" width="96" height="96" rx="8" class="f-bg"/>'; [[250, 40], [300, 35], [275, 70], [316, 95], [252, 100], [290, 100]].forEach(function (p) { b += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7" fill="' + PAL[2] + '"/>'; });
    return svg(340, 160, b + t(58, 136, 'Pepejal', 'middle', 't b') + t(58, 152, 'rapat, tersusun', 'middle', 'ts') + t(170, 136, 'Cecair', 'middle', 't b') + t(170, 152, 'rapat, tak tersusun', 'middle', 'ts') + t(282, 136, 'Gas', 'middle', 't b') + t(282, 152, 'jauh, bebas', 'middle', 'ts'));
  };
  F['sistem-suria'] = function () {
    var names = ['Utarid', 'Zuhrah', 'Bumi', 'Marikh', 'Musytari', 'Zuhal', 'Uranus', 'Neptun'], sz = [3, 5, 5, 4, 11, 9, 7, 7], b = '<circle cx="0" cy="110" r="46" fill="#f2c94c"/>' + t(6, 172, 'Matahari', 'start', 't b');
    names.forEach(function (n, i) { var x = 70 + i * 36; b += '<circle cx="' + x + '" cy="110" r="' + sz[i] + '" fill="' + PAL[(i + 1) % PAL.length] + '"/>' + t(x, i % 2 ? 140 : 88, n, 'middle', 'ts'); });
    return svg(340, 170, b + t(170, 165, 'Tidak mengikut skala', 'middle', 'ts'));
  };
  F.gelombang = function () {
    var d = ''; for (var x = 0; x <= 300; x += 3) d += (x ? 'L' : 'M') + (20 + x) + ',' + (90 - 45 * Math.sin(x / 300 * 4 * Math.PI)).toFixed(1);
    return svg(340, 180, ARROW + '<line x1="20" y1="90" x2="330" y2="90" class="ax"/><path d="' + d + '" class="ln" style="stroke:' + PAL[0] + '"/>' +
      '<path d="M57,40 L57,90" class="arw" marker-end="url(#ah)" marker-start="url(#ah)"/>' + t(30, 66, 'A', 'middle', 't b') + t(250, 150, 'A = amplitud', 'start', 'ts') +
      '<path d="M57,30 L207,30" class="arw" marker-end="url(#ah)" marker-start="url(#ah)"/>' + t(132, 24, 'Panjang gelombang λ', 'middle', 'ts') +
      t(57, 58, 'Puncak', 'middle', 'ts') + t(132, 152, 'Lembangan', 'middle', 'ts'));
  };
  F.kompas = function () {
    var b = ARROW, dirs = ['U 000°', 'TL 045°', 'T 090°', 'TG 135°', 'S 180°', 'BD 225°', 'B 270°', 'BL 315°'];
    dirs.forEach(function (s, i) { var a = i / 8 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 60 : 78; b += '<line x1="170" y1="100" x2="' + (170 + r * Math.cos(a)) + '" y2="' + (100 + r * Math.sin(a)) + '" class="' + (i % 2 ? 'ld' : 'arw') + '"' + (i % 2 ? '' : ' marker-end="url(#ah)"') + '/>' + t(170 + (r + 22) * Math.cos(a), 104 + (r + 12) * Math.sin(a), s, 'middle', i % 2 ? 'ts' : 't b'); });
    return svg(340, 200, b + '<circle cx="170" cy="100" r="5" class="pt"/>');
  };
  F.astc = function () {
    return svg(320, 220, '<line x1="20" y1="110" x2="300" y2="110" class="ax"/><line x1="160" y1="10" x2="160" y2="210" class="ax"/><circle cx="160" cy="110" r="80" class="sh"/>' +
      t(230, 50, 'I: Semua +', 'middle', 't b') + t(90, 50, 'II: sin +', 'middle', 't b') + t(90, 175, 'III: tan +', 'middle', 't b') + t(230, 175, 'IV: kos +', 'middle', 't b') +
      t(305, 106, '0°/360°', 'end', 'ts') + t(165, 22, '90°', 'start', 'ts') + t(24, 106, '180°', 'start', 'ts') + t(165, 206, '270°', 'start', 'ts'));
  };
  F.ph = function () {
    var cols = ['#d32f2f', '#e53935', '#f4511e', '#fb8c00', '#fdd835', '#c0ca33', '#7cb342', '#43a047', '#00897b', '#039be5', '#1e88e5', '#3949ab', '#5e35b1', '#6a1b9a', '#4a148c'], b = '';
    cols.forEach(function (c, i) { b += '<rect x="' + (10 + i * 21) + '" y="40" width="21" height="34" fill="' + c + '"/>' + t(20.5 + i * 21, 90, i, 'middle', 'ts'); });
    return svg(340, 150, b + t(40, 30, '← Asid kuat', 'start', 't b') + t(170, 30, 'Neutral (7)', 'middle', 't b') + t(330, 30, 'Alkali kuat →', 'end', 't b') +
      t(30, 112, 'Asid perut', 'middle', 'ts') + t(73, 126, 'Cuka/jus limau', 'middle', 'ts') + t(157, 112, 'Air suling', 'middle', 'ts') + t(220, 126, 'Ubat gigi', 'middle', 'ts') + t(283, 112, 'Ammonia', 'middle', 'ts') + t(312, 140, 'NaOH', 'middle', 'ts'));
  };
  F.em = function () {
    var n = ['Radio', 'Mikro', 'IM', 'Nampak', 'UV', 'Sinar-X', 'Gama'], b = '';
    n.forEach(function (s, i) { b += '<rect x="' + (10 + i * 46) + '" y="40" width="46" height="40" fill="' + PAL[i] + '"/>' + t(33 + i * 46, 64, s, 'middle', 'tw sm'); });
    return svg(340, 130, b + t(10, 30, 'λ panjang, f rendah', 'start', 'ts b') + t(330, 30, 'λ pendek, f tinggi', 'end', 'ts b') + t(170, 105, 'Semua bergerak 3 × 10⁸ m/s dalam vakum', 'middle', 'ts') + t(170, 122, 'IM = inframerah · tenaga foton bertambah →', 'middle', 'ts'));
  };
  F.neuron = function () {
    return svg(340, 120, ARROW + '<circle cx="50" cy="60" r="22" class="f-nuc"/><circle cx="50" cy="60" r="7" class="f-dark"/><path d="M30,48 L10,35 M30,72 L10,85 M45,38 L40,15" class="f-fil"/>' +
      '<line x1="72" y1="60" x2="270" y2="60" class="f-axon"/>' + [100, 140, 180, 220].map(function (x) { return '<rect x="' + x + '" y="53" width="26" height="14" rx="7" class="f-myel"/>'; }).join('') +
      '<path d="M270,60 L300,40 M270,60 L300,60 M270,60 L300,80" class="f-fil"/><path d="M90,92 L250,92" class="arw" marker-end="url(#ah)"/>' +
      t(50, 105, 'Badan sel', 'middle', 'ts') + t(170, 44, 'Akson + salut mielin', 'middle', 'ts') + t(300, 100, 'Terminal', 'middle', 'ts') + t(170, 112, 'Arah impuls', 'middle', 'ts'));
  };
  R.fig = function (o) { var f = F[o.n]; return f ? wrap(o, f(), 'fig') : ''; };

  window.GTViz = { render: function (o) { try { return (R[o.d] || function () { return ''; })(o); } catch (e) { return ''; } }, figs: Object.keys(F), types: Object.keys(R) };
})();
