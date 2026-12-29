/* Sentinel asset map \u2014 offline canvas renderer (no tiles, no external requests).
 * Draws a dotted world from geo-land.js, places sites at their coordinates, links them to an optional hub,
 * and supports pan / zoom / pinch / hover / click.
 *   var map = SentinelMap.create(containerEl, { wheel: true, onSelect: fn, tooltip: fn(node) -> html });
 *   map.setNodes([{ id, name, code, lat, lon, status: 'up'|'slow'|'down'|'pending', count }], hubNode|null);
 *   map.fit(); map.zoomBy(1.5); map.view('malaysia'|'world'|{lat,lon,zoom}); map.destroy();
 */
(function (global) {
  'use strict';

  // ---- gazetteer: "site": "<name>" in monitors.json resolves here (case/punctuation-insensitive) ----
  var PLACES = {
    // Malaysia \u2014 Peninsular
    'Kuala Lumpur': [3.139, 101.687], 'KL': [3.139, 101.687], 'Mindef KL': [3.139, 101.687], 'MINDEF KL': [3.139, 101.687], 'Putrajaya': [2.926, 101.696], 'Cyberjaya': [2.922, 101.650],
    'Petaling Jaya': [3.107, 101.607], 'PJ': [3.107, 101.607], 'Shah Alam': [3.073, 101.518], 'Subang': [3.130, 101.549],
    'Klang': [3.044, 101.445], 'Sepang': [2.743, 101.700], 'Port Dickson': [2.522, 101.796], 'Seremban': [2.725, 101.938],
    'Gemas': [2.580, 102.611], 'Melaka': [2.189, 102.250], 'Malacca': [2.189, 102.250], 'Johor Bahru': [1.492, 103.741],
    'JB': [1.492, 103.741], 'Kluang': [2.030, 103.318], 'Batu Pahat': [1.850, 102.933], 'Mersing': [2.431, 103.836],
    'Kota Tinggi': [1.738, 103.899], 'Kuantan': [3.808, 103.326], 'Temerloh': [3.450, 102.418], 'Kuala Lipis': [4.184, 102.042],
    'Kemaman': [4.233, 103.420], 'Kuala Terengganu': [5.330, 103.137], 'Gong Kedak': [5.799, 102.484], 'Kota Bharu': [6.125, 102.238],
    'Alor Setar': [6.121, 100.367], 'Jitra': [6.268, 100.421], 'Sungai Petani': [5.647, 100.488], 'Kangar': [6.441, 100.198],
    'Langkawi': [6.350, 99.800], 'George Town': [5.414, 100.329], 'Penang': [5.414, 100.329], 'Butterworth': [5.399, 100.363],
    'Ipoh': [4.597, 101.090], 'Taiping': [4.851, 100.741], 'Lumut': [4.232, 100.629], 'Pangkalan TLDM Lumut': [4.236, 100.616], 'Teluk Intan': [4.025, 101.021],
    'Kuala Kubu Bharu': [3.566, 101.659], 'Rawang': [3.321, 101.577], 'Bentong': [3.522, 101.909], 'Raub': [3.793, 101.857],
    // Malaysia \u2014 Borneo
    'Kuching': [1.553, 110.359], 'Sibu': [2.288, 111.830], 'Bintulu': [3.171, 113.041], 'Miri': [4.399, 113.991],
    'Kota Kinabalu': [5.980, 116.073], 'Kem Lok Kawi': [5.87, 116.06], 'Lok Kawi': [5.87, 116.06], 'KK': [5.980, 116.073], 'Sandakan': [5.839, 118.117], 'Tawau': [4.245, 117.891],
    'Lahad Datu': [5.030, 118.340], 'Labuan': [5.283, 115.243], 'Kudat': [6.883, 116.833], 'Semporna': [4.479, 118.611],
    'Limbang': [4.750, 115.000], 'Sri Aman': [1.237, 111.462],
    // Region
    'Singapore': [1.352, 103.820], 'Jakarta': [-6.208, 106.846], 'Bandar Seri Begawan': [4.903, 114.940], 'Bangkok': [13.756, 100.502],
    'Manila': [14.600, 120.984], 'Hanoi': [21.028, 105.834], 'Ho Chi Minh City': [10.823, 106.630], 'Phnom Penh': [11.556, 104.928],
    'Yangon': [16.840, 96.173], 'Hong Kong': [22.320, 114.170], 'Taipei': [25.033, 121.565], 'Tokyo': [35.676, 139.650],
    'Seoul': [37.567, 126.978], 'Beijing': [39.904, 116.407], 'Shanghai': [31.230, 121.474], 'Sydney': [-33.869, 151.209],
    'Melbourne': [-37.814, 144.963], 'Perth': [-31.951, 115.861], 'Darwin': [-12.463, 130.842], 'Auckland': [-36.848, 174.763],
    'New Delhi': [28.614, 77.209], 'Mumbai': [19.076, 72.878], 'Chennai': [13.083, 80.270], 'Dubai': [25.205, 55.271],
    'Riyadh': [24.713, 46.675], 'Istanbul': [41.008, 28.978], 'Cairo': [30.044, 31.236], 'Nairobi': [-1.292, 36.822],
    'Johannesburg': [-26.204, 28.047], 'Cape Town': [-33.925, 18.424], 'London': [51.507, -0.128], 'Dublin': [53.350, -6.260],
    'Paris': [48.857, 2.352], 'Brussels': [50.850, 4.352], 'Amsterdam': [52.368, 4.904], 'Frankfurt': [50.110, 8.682],
    'Stockholm': [59.329, 18.069], 'Washington': [38.907, -77.037], 'Ashburn': [39.044, -77.487], 'New York': [40.713, -74.006],
    'Toronto': [43.653, -79.383], 'Seattle': [47.606, -122.332], 'San Francisco': [37.775, -122.419], 'Los Angeles': [34.052, -118.244],
    'Sao Paulo': [-23.551, -46.633], 'S\u00e3o Paulo': [-23.551, -46.633]
  };
  var VIEWS = { world: { b: [-170, -56, 190, 80] }, malaysia: { b: [99.3, 0.6, 119.6, 7.6] }, asean: { b: [92, -11, 128, 24] } };
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  var INDEX = {};
  Object.keys(PLACES).forEach(function (k) { INDEX[norm(k)] = PLACES[k]; });
  function place(name) { return INDEX[norm(name)] || null; }
  function placeNames() { return Object.keys(PLACES).filter(function (k) { return k.length > 3 && k !== 'S\u00e3o Paulo'; }); }
  function codeFor(name) {
    var w = String(name || '?').replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/);
    return (w.length > 1 ? w.map(function (x) { return x[0]; }).join('') : w[0].slice(0, 3)).toUpperCase().slice(0, 4);
  }

  var land = null;
  function decode() {
    if (land) return land;
    land = (global.SENTINEL_LAND || []).map(function (r) {
      var pts = new Float32Array(r.length), x = r[0], y = r[1];
      pts[0] = x / 20; pts[1] = y / 20;
      for (var i = 2; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; pts[i] = x / 20; pts[i + 1] = y / 20; }
      return pts;
    });
    return land;
  }

  function create(el, opts) {
    opts = opts || {};
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    var off = document.createElement('canvas'), octx = off.getContext('2d', { willReadFrequently: true });
    var tip = document.createElement('div');
    tip.className = 'map-tip'; tip.hidden = true;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', opts.label || 'Map of monitored sites');
    el.appendChild(cv); el.appendChild(tip);
    var V = { cx: 10, cy: 15, z: 1 }, W = 0, H = 0, dpr = 1, dots = null, nodes = [], hub = null, hover = null, routes = [];
    var timer = 0, raf = 0, alive = true, t0 = performance.now(), userMoved = false;
    var reduce = (global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || opts.animate === false;

    function css(name, fb) { var v = getComputedStyle(el).getPropertyValue(name).trim(); return v || fb; }
    function pal() {
      return { land: css('--map-land', '#2c5a4c'), grid: css('--map-grid', 'rgba(120,160,150,.07)'), up: css('--ok', '#3ddc97'),
        slow: css('--warn', '#f0b429'), down: css('--bad', '#f0524f'), pending: css('--dim', '#8a9993'), hub: css('--info', '#6c9eff'), threat: css('--threat', '#f2a46e'),
        label: css('--text', '#e8efec'), labelBg: css('--map-label-bg', 'rgba(10,14,13,.78)'), line: css('--line', '#1e2724') };
    }
    function scale() { return W / 360 * V.z; }
    function proj(lon, lat) { var s = scale(); return [W / 2 + (lon - V.cx) * s, H / 2 - (lat - V.cy) * s]; }
    function clamp() {
      var minZ = Math.max(1, (W / 360) > 0 ? (H / 140) / (W / 360) : 1);
      V.z = Math.max(Math.min(minZ, 1.6), Math.min(60, V.z));
      var s = scale(), hw = W / 2 / s, hh = H / 2 / s;
      V.cx = hw >= 180 ? 0 : Math.max(-180 + hw, Math.min(180 - hw, V.cx));
      var top = 84, bot = -58;
      V.cy = hh * 2 >= top - bot ? (top + bot) / 2 : Math.max(bot + hh, Math.min(top - hh, V.cy));
    }
    function setBounds(b, pad) {
      var w = Math.max(b[2] - b[0], 2), h = Math.max(b[3] - b[1], 1.5);
      pad = pad || 1.25;
      V.cx = (b[0] + b[2]) / 2; V.cy = (b[1] + b[3]) / 2;
      V.z = Math.min(360 / (w * pad), (360 * H / W) / (h * pad));
      clamp(); dots = null; draw();
    }
    var scope = opts.scope || 'auto';  // 'auto' | 'world' | 'region'
    function fit() {
      userMoved = false;
      // 'region' frames your own sites; 'world' (or 'auto' when threat routes exist) frames everything incl. origins
      var own = nodes.filter(function (n) { return n.status !== 'threat'; });
      var wide = scope === 'world' || (scope === 'auto' && routes.length > 0);
      var pts = (wide || !own.length ? nodes : own).concat(hub ? [hub] : []).filter(function (n) { return isFinite(n.lat) && isFinite(n.lon); });
      if (wide) return view('world');   // whole world, like a global threat map
      if (!pts.length) return view(opts.defaultView || 'world');
      var b = [180, 90, -180, -90];
      pts.forEach(function (n) { b[0] = Math.min(b[0], n.lon); b[1] = Math.min(b[1], n.lat); b[2] = Math.max(b[2], n.lon); b[3] = Math.max(b[3], n.lat); });
      var w = b[2] - b[0], h = b[3] - b[1], mw = Math.max(0, 8 - w) / 2, mh = Math.max(0, 5 - h) / 2;
      if (wide) { mw = Math.max(mw, w * 0.08); mh = Math.max(mh, h * 0.12 + 6); }
      setBounds([b[0] - mw, b[1] - mh, b[2] + mw, b[3] + mh], wide ? 1.1 : 1.45);
    }
    function view(v) {
      if (v && typeof v === 'object' && isFinite(v.lat) && isFinite(v.lon)) { V.cy = +v.lat; V.cx = +v.lon; V.z = +v.zoom || 4; clamp(); dots = null; draw(); return; }
      setBounds((VIEWS[v] || VIEWS.world).b, 1.05);
    }
    function resize() {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      dpr = Math.min(2, global.devicePixelRatio || 1); W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (!userMoved) { fit(); return; }
      clamp(); dots = null; draw();
    }
    function buildDots() {
      var sp = Math.max(6, Math.min(8, 5.5 + Math.log2(V.z + 1) * 1.1));
      var gw = Math.ceil(W / sp), gh = Math.ceil(H / sp), k = 1 / sp;
      off.width = gw; off.height = gh;
      octx.clearRect(0, 0, gw, gh);
      octx.fillStyle = '#000';
      octx.beginPath();
      decode().forEach(function (r) {
        for (var i = 0; i < r.length; i += 2) { var p = proj(r[i], r[i + 1]); if (i) octx.lineTo(p[0] * k, p[1] * k); else octx.moveTo(p[0] * k, p[1] * k); }
        octx.closePath();
      });
      octx.fill('evenodd');
      var d = octx.getImageData(0, 0, gw, gh).data, pts = [];
      for (var y = 0; y < gh; y++) for (var x = 0; x < gw; x++) if (d[(y * gw + x) * 4 + 3] > 80) pts.push((x + 0.5) * sp, (y + 0.5) * sp);
      dots = { pts: pts, r: Math.max(1.3, sp * 0.3) };
    }
    function colorOf(st, c) { return st === 'down' ? c.down : st === 'slow' ? c.slow : st === 'up' ? c.up : st === 'threat' ? c.threat : c.pending; }
    function alpha(col, a) {
      if (/^#([0-9a-f]{6})$/i.test(col)) { var n = parseInt(col.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
      return col;
    }
    // arc control point: always bends "upwards" like a great-circle route; long routes bend more
    function ctrl(a, b) {
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      var nx = -dy / d, ny = dx / d; if (ny > 0) { nx = -nx; ny = -ny; }
      var bend = Math.min(d * 0.32, 18 + Math.abs(dx) * 0.29, 140);
      return [mx + nx * bend, my + ny * bend];
    }
    function qpt(a, c, b, t) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; }
    var RANK = { down: 0, slow: 1, up: 2, pending: 3, threat: 4 };
    // group nodes that would overlap on screen into one cluster (e.g. all Malaysian sites at world zoom)
    var clusters = [], clusterOf = {};
    function buildClusters() {
      var all = nodes.slice(); if (hub && nodes.indexOf(hub) < 0) all.push(hub);
      all.sort(function (a, b) { return (b === hub) - (a === hub) || (a.status === 'threat') - (b.status === 'threat') || (b.count || b.threats || 0) - (a.count || a.threats || 0); });
      clusters = []; clusterOf = {};
      var R = V.z < 2.5 ? 30 : 20;
      all.forEach(function (n) {
        var q = proj(n.lon, n.lat), cl = null;
        for (var i = 0; i < clusters.length; i++) {
          var c = clusters[i];
          if ((c.threat === (n.status === 'threat')) && Math.hypot(c.x - q[0], c.y - q[1]) < R) { cl = c; break; }
        }
        if (!cl) { cl = { x: q[0], y: q[1], lead: n, members: [], threat: n.status === 'threat', hub: false }; clusters.push(cl); }
        cl.members.push(n);
        if (n === hub || n.isHub) cl.hub = true;
        clusterOf[n.id] = cl;
      });
      clusters.forEach(function (c) {
        var st = 'pending';
        c.members.forEach(function (m) { if (m !== hub || m.isHub) { if ((RANK[m.status] != null ? RANK[m.status] : 3) < RANK[st]) st = m.status; } });
        c.status = c.threat ? 'threat' : c.members.length === 1 && c.lead === hub && !hub.isHub ? 'hub' : st;
        c.down = c.members.filter(function (m) { return m.status === 'down'; }).length;
      });
    }
    function draw() {
      if (!alive || !W) return;
      if (!el.isConnected) { destroy(); return; }
      if (!dots) buildDots();
      buildClusters();
      var c = pal(), now = performance.now(), i;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // graticule
      var step = V.z >= 8 ? 2 : V.z >= 4 ? 5 : V.z >= 2 ? 10 : 30;
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.beginPath();
      for (var lon = -180; lon <= 180; lon += step) { var x = proj(lon, 0)[0]; if (x >= 0 && x <= W) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } }
      for (var lat = -60; lat <= 90; lat += step) { var y = proj(0, lat)[1]; if (y >= 0 && y <= H) { ctx.moveTo(0, y); ctx.lineTo(W, y); } }
      ctx.stroke();
      // land: small diamonds
      ctx.fillStyle = c.land; ctx.beginPath();
      var p = dots.pts, r = dots.r;
      for (i = 0; i < p.length; i += 2) { ctx.moveTo(p[i], p[i + 1] - r); ctx.lineTo(p[i] + r, p[i + 1]); ctx.lineTo(p[i], p[i + 1] + r); ctx.lineTo(p[i] - r, p[i + 1]); }
      ctx.fill();
      var animOn = !reduce && (nodes.length > 0 || routes.length > 0);
      function arc(a, b, col, w, dash, k, speed, trail) {
        var q = ctrl(a, b);
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(q[0], q[1], b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
        if (animOn && trail) {
          var t = ((now - t0) / speed + k * 0.173) % 1;
          for (var j = 0; j < 5; j++) { var m = qpt(a, q, b, Math.max(0, t - j * 0.022)); ctx.fillStyle = alpha(trail, 0.95 - j * 0.18); ctx.beginPath(); ctx.arc(m[0], m[1], 2.3 - j * 0.35, 0, 6.2832); ctx.fill(); }
        }
      }
      // network links: hub cluster -> every other site cluster
      var hc = hub ? clusterOf[hub.id] : null;
      if (hc) clusters.forEach(function (cl, k) {
        if (cl === hc || cl.threat) return;
        var col = colorOf(cl.status, c), down = cl.status === 'down';
        arc([hc.x, hc.y], [cl.x, cl.y], alpha(col, down ? 0.8 : 0.5), down ? 1.6 : 1.25, down ? [4, 4] : null, k, 3000, down ? null : col);
      });
      // threat routes: origin cluster -> target cluster
      var agg = {}, maxR = 1;
      routes.forEach(function (rt) {
        var a = clusterOf[rt.from.id], b = clusterOf[rt.to.id]; if (!a || !b || a === b) return;
        var key = clusters.indexOf(a) + '>' + clusters.indexOf(b);
        (agg[key] = agg[key] || { a: a, b: b, count: 0 }).count += rt.count || 1;
      });
      Object.keys(agg).forEach(function (k) { maxR = Math.max(maxR, agg[k].count); });
      Object.keys(agg).forEach(function (k, n) {
        var g = agg[k], f = g.count / maxR;
        arc([g.a.x, g.a.y], [g.b.x, g.b.y], alpha(c.threat, 0.4 + 0.35 * f), 1 + 1.1 * f, null, n, 2400, c.threat);
      });
      // nodes
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      var showLabels = clusters.length <= 16 || V.z >= 3;
      clusters.forEach(function (cl) {
        var q = [cl.x, cl.y];
        if (q[0] < -20 || q[0] > W + 20 || q[1] < -20 || q[1] > H + 20) return;
        var isHubOnly = cl.status === 'hub', col = isHubOnly ? c.hub : colorOf(cl.status, c), hov = hover === cl;
        if (cl.hub && !isHubOnly) {
          ctx.strokeStyle = c.hub; ctx.lineWidth = 1.6; ctx.beginPath();
          ctx.moveTo(q[0], q[1] - 12); ctx.lineTo(q[0] + 12, q[1]); ctx.lineTo(q[0], q[1] + 12); ctx.lineTo(q[0] - 12, q[1]); ctx.closePath(); ctx.stroke();
        }
        if (cl.status === 'down' && animOn) {
          var ph = ((now - t0) / 1400) % 1;
          ctx.strokeStyle = alpha(col, 0.6 * (1 - ph)); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(q[0], q[1], 5 + ph * 14, 0, 6.2832); ctx.stroke();
        }
        ctx.fillStyle = alpha(col, 0.07); ctx.beginPath(); ctx.arc(q[0], q[1], 15, 0, 6.2832); ctx.fill();
        ctx.fillStyle = alpha(col, 0.16); ctx.beginPath(); ctx.arc(q[0], q[1], 8.5, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = alpha(col, 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q[0], q[1], 7, 0, 6.2832); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath();
        if (isHubOnly) { ctx.moveTo(q[0], q[1] - 6); ctx.lineTo(q[0] + 6, q[1]); ctx.lineTo(q[0], q[1] + 6); ctx.lineTo(q[0] - 6, q[1]); ctx.closePath(); }
        else ctx.arc(q[0], q[1], hov ? 4.8 : 3.6, 0, 6.2832);
        ctx.fill();
        if (showLabels || hov || cl.members.length > 1 || cl.hub) {
          var label = (cl.lead.code || codeFor(cl.lead.name)) + (cl.members.length > 1 ? ' +' + (cl.members.length - 1) : ''), tw = ctx.measureText(label).width;
          var lx = q[0] + 10, ly = q[1] - 8;
          ctx.fillStyle = c.labelBg; ctx.strokeStyle = alpha(col, 0.55); ctx.lineWidth = 0.8;
          ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(lx, ly, tw + 8, 14, 2); else ctx.rect(lx, ly, tw + 8, 14); ctx.fill(); ctx.stroke();
          ctx.fillStyle = c.label; ctx.fillText(label, lx + 4, ly + 10.5);
        }
      });
      if (animOn && !document.hidden) { clearTimeout(timer); timer = setTimeout(function () { raf = requestAnimationFrame(draw); }, 40); }
    }
    function nodeAt(x, y) {
      var best = null, bd = 16;
      clusters.forEach(function (cl) { var d = Math.hypot(cl.x - x, cl.y - y); if (d < bd) { bd = d; best = cl; } });
      return best;
    }
    function clusterTip(cl) {
      if (cl.members.length === 1) return opts.tooltip ? opts.tooltip(cl.lead) : '';
      var rows = cl.members.slice(0, 8).map(function (m) {
        return '<div class="tip-row"><i class="dotst ' + (m === hub && !m.isHub ? 'hub' : m.status) + '"></i>' + String(m.name).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }) + '</div>';
      }).join('');
      return '<b>' + cl.members.length + ' ' + (cl.threat ? 'threat origins' : 'sites') + '</b>' + (cl.down ? ' <span class="bad">\u00b7 ' + cl.down + ' down</span>' : '') + rows +
        (cl.members.length > 8 ? '<div class="dim">+' + (cl.members.length - 8) + ' more</div>' : '') + '<div class="dim">Click to zoom in</div>';
    }
    function zoomAt(f, x, y) {
      var s0 = scale(), lon = V.cx + (x - W / 2) / s0, lat = V.cy - (y - H / 2) / s0;
      V.z *= f; clamp();
      var s1 = scale(); V.cx = lon - (x - W / 2) / s1; V.cy = lat + (y - H / 2) / s1;
      clamp(); dots = null; userMoved = true; draw();
    }
    // pointer: pan, pinch, hover, click
    var ptrs = {}, drag = null, pinch = null, moved = false;
    function local(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    cv.addEventListener('pointerdown', function (e) {
      ptrs[e.pointerId] = local(e); cv.setPointerCapture(e.pointerId); moved = false;
      var ids = Object.keys(ptrs);
      if (ids.length === 1) drag = { p: ptrs[e.pointerId], cx: V.cx, cy: V.cy };
      else if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: V.z }; drag = null; }
    });
    cv.addEventListener('pointermove', function (e) {
      var p = local(e);
      if (ptrs[e.pointerId]) ptrs[e.pointerId] = p;
      var ids = Object.keys(ptrs);
      if (pinch && ids.length === 2) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        var f = (pinch.z * d / pinch.d) / V.z; zoomAt(f, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); moved = true; return;
      }
      if (drag) {
        var dx = p[0] - drag.p[0], dy = p[1] - drag.p[1];
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        if (moved) { var s = scale(); V.cx = drag.cx - dx / s; V.cy = drag.cy + dy / s; clamp(); dots = null; userMoved = true; draw(); }
        return;
      }
      var n = nodeAt(p[0], p[1]);
      if (n !== hover) { hover = n; cv.style.cursor = n ? 'pointer' : 'grab'; draw(); }
      if (n && (opts.tooltip || n.members.length > 1)) {
        tip.innerHTML = clusterTip(n); tip.hidden = false;
        var tx = Math.min(p[0] + 14, W - tip.offsetWidth - 6), ty = p[1] + 14 + tip.offsetHeight > H ? p[1] - tip.offsetHeight - 10 : p[1] + 14;
        tip.style.left = Math.max(6, tx) + 'px'; tip.style.top = Math.max(6, ty) + 'px';
      } else tip.hidden = true;
    });
    function up(e) {
      var p = ptrs[e.pointerId]; delete ptrs[e.pointerId];
      if (Object.keys(ptrs).length < 2) pinch = null;
      if (!Object.keys(ptrs).length) {
        if (!moved && p && drag) {
          var n = nodeAt(p[0], p[1]);
          if (n && n.members.length > 1) {   // zoom into the group and centre it
            var sc0 = scale(), lon = V.cx + (n.x - W / 2) / sc0, lat = V.cy - (n.y - H / 2) / sc0;
            V.z *= 4; V.cx = lon; V.cy = lat; clamp(); dots = null; userMoved = true; tip.hidden = true; draw();
          }
          else if (n && opts.onSelect) opts.onSelect(n.lead);
        }
        drag = null;
      }
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', function () { if (hover) { hover = null; draw(); } tip.hidden = true; });
    cv.addEventListener('dblclick', function (e) { var p = local(e); zoomAt(2, p[0], p[1]); });
    if (opts.wheel) cv.addEventListener('wheel', function (e) { e.preventDefault(); var p = local(e); zoomAt(Math.exp(-e.deltaY * 0.0015), p[0], p[1]); }, { passive: false });
    cv.style.cursor = 'grab'; cv.style.touchAction = 'none';
    var ro = global.ResizeObserver ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(el); else global.addEventListener('resize', resize);
    function onVis() { if (!document.hidden) draw(); }
    document.addEventListener('visibilitychange', onVis);
    function destroy() {
      alive = false; clearTimeout(timer); cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); else global.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    }
    resize();
    return {
      setNodes: function (list, h, rts) {
        routes = (rts || []).filter(function (x) { return x.from && x.to && isFinite(x.from.lat) && isFinite(x.to.lat); });
        var phase = {}; nodes.forEach(function (n) { phase[n.id] = n; });
        nodes = (list || []).filter(function (n) { return isFinite(n.lat) && isFinite(n.lon); });
        hub = h && isFinite(h.lat) && isFinite(h.lon) ? h : null;
        nodes.forEach(function (n) { n.isHub = false; });
        if (hub) {
          var same = nodes.filter(function (n) { return Math.abs(n.lat - hub.lat) < 0.05 && Math.abs(n.lon - hub.lon) < 0.05; })[0];
          if (same) { same.isHub = true; hub = same; }
        }
        if (!userMoved) fit(); else draw();
      },
      fit: fit, view: view, destroy: destroy,
      setScope: function (sc) { scope = sc || 'auto'; fit(); },
      zoomBy: function (f) { zoomAt(f, W / 2, H / 2); },
      redraw: function () { dots = null; draw(); }
    };
  }

  global.SentinelMap = { create: create, place: place, placeNames: placeNames, codeFor: codeFor };
})(window);
