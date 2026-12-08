/* FiberNMS UI: hash-routed single-page app. Data lives in this browser (localStorage); export/import JSON to move it. */
(function () {
  'use strict';
  var N = window.NMS, KEY = 'fibernms-v1', THEME_KEY = 'fibernms-theme';
  var S, X; // state, per-render derived caches
  var main = document.getElementById('main'), dlg = document.getElementById('dlg');
  var SITE_TYPES = ['Core POP', 'Regional POP', 'Metro POP', 'Data centre', 'Exchange', 'ILA / hut', 'Customer premises'];
  var TIA = [['Blue', '#2f6fdf'], ['Orange', '#f07d1a'], ['Green', '#1f9d3a'], ['Brown', '#8a5a2b'], ['Slate', '#7c8794'], ['White', '#e8e8e8'], ['Red', '#d93636'], ['Black', '#111'], ['Yellow', '#f2c400'], ['Violet', '#8b55d8'], ['Rose', '#f08fb0'], ['Aqua', '#2cc6c9']];

  // ---------- Persistence ----------
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var o = JSON.parse(raw); if (!N.validate(o).length) return o; }
    } catch (e) { /* fall through to sample */ }
    return window.NMS_SEED();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save: browser storage is full or blocked.'); } }
  function log(msg, sev) { S.log.unshift({ t: new Date().toISOString(), sev: sev || 'info', msg: msg }); if (S.log.length > 500) S.log.length = 500; }
  function commit(msg, sev) { if (msg) log(msg, sev); save(); render(); }

  // ---------- Helpers ----------
  function esc(v) { return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function km(v) { return (Math.round(v * 10) / 10).toLocaleString() + ' km'; }
  function dt(iso) { if (!iso) return ''; var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString([], { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function day(iso) { if (!iso) return ''; var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString([], { year: 'numeric', month: 'short', day: '2-digit' }); }
  function siteName(id) { var s = N.site(S, id); return s ? s.code : id; }
  function cableCode(id) { var c = N.cable(S, id); return c ? c.code : id; }
  function sysName(id) { var w = N.system(S, id); return w ? w.name : id; }
  function chLabel(k) { var c = N.chanInfo(k); return c ? (c.key.indexOf('CW') === 0 ? c.label : c.label + ' · ' + c.nm.toFixed(2) + ' nm') : ''; }
  function pct(n, d) { return d ? Math.round(n / d * 100) : 0; }
  function bar(p) { return '<div class="utilcell"><div class="bar' + (p >= 90 ? ' c' : p >= N.settings(S).fillWarn ? ' w' : '') + '"><i style="width:' + Math.min(100, p) + '%"></i></div><span>' + p + '%</span></div>'; }
  function lay(l) { return '<span class="lay ' + esc(l) + '">' + (l === 'DARK' ? 'Dark fibre' : esc(l)) + '</span>'; }
  var STATUS_TXT = { up: 'In service', protect: 'On protection', down: 'Down', planned: 'Planned', cut: 'Cut', maint: 'Maintenance' };
  function stat(k) { return '<span class="st ' + k + '"><i></i>' + (STATUS_TXT[k] || k) + '</span>'; }
  function verdict(v) { return v && v !== 'n/a' ? '<span class="verdict ' + v + '">' + v.toUpperCase() + '</span>' : '<span class="muted">n/a</span>'; }
  function sev(s) { return '<span class="sev ' + s + '">' + s + '</span>'; }
  function opts(list, cur) { return list.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join(''); }
  function siteOpts(cur, blank) { return (blank ? '<option value="">' + esc(blank) + '</option>' : '') + opts(S.sites.slice().sort(function (a, b) { return a.code.localeCompare(b.code); }).map(function (s) { return [s.id, s.code + ' · ' + s.name]; }), cur); }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200);
  }
  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function csv(rows) { return rows.map(function (r) { return r.map(function (v) { v = String(v === undefined || v === null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n') + '\n'; }
  function svcCables(svc, path) { return N.pathCables(S, svc, path); }

  // ---------- Routing ----------
  var NAV = [
    { sec: 'Operations' },
    { h: 'dashboard', t: 'Dashboard', i: '&#9638;' },
    { h: 'map', t: 'Network map', i: '&#9673;' },
    { h: 'faults', t: 'Faults &amp; alarms', i: '&#9888;', cnt: function () { return X.alarms.length; } },
    { sec: 'Physical layer' },
    { h: 'sites', t: 'Sites', i: '&#9635;', cnt: function () { return S.sites.length; } },
    { h: 'cables', t: 'Fibre cables', i: '&#8776;', cnt: function () { return S.cables.length; } },
    { sec: 'Optical layer' },
    { h: 'wdm', t: 'DWDM / CWDM systems', i: '&#8767;', cnt: function () { return S.wdm.length; } },
    { h: 'channels', t: 'Wavelength plan', i: '&#955;' },
    { sec: 'Services' },
    { h: 'services', t: 'Services &amp; routes', i: '&#8644;', cnt: function () { return S.services.length; } },
    { h: 'provision', t: 'Route planner', i: '&#10010;' },
    { sec: 'System' },
    { h: 'data', t: 'Data &amp; settings', i: '&#9881;' },
    { sec: 'Tools' },
    { href: '../noc/', t: 'NOC Transport Monitor', i: '&#8599;' },
    { href: '../netcomx/', t: 'NetcomX Designer', i: '&#8599;' }
  ];
  function route() {
    var h = location.hash.replace(/^#\/?/, ''), q = {}, qi = h.indexOf('?');
    if (qi >= 0) { h.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); h = h.slice(0, qi); }
    var parts = h.split('/');
    return { page: parts[0] || 'dashboard', id: parts[1] ? decodeURIComponent(parts[1]) : '', q: q };
  }
  var PAGES = {}, R;
  function render() {
    R = route();
    X = { use: N.fiberUse(S), used: N.usedChannels(S), alarms: N.alarms(S) };
    var p = PAGES[R.page] || PAGES.dashboard, out;
    try { out = p(R); } catch (e) { console.error(e); out = { title: 'Error', html: '<div class="alert err">Something went wrong drawing this page: ' + esc(e.message) + '</div>' }; }
    document.getElementById('pageTitle').textContent = out.title;
    document.title = out.title + ' · FiberNMS';
    main.innerHTML = out.html;
    if (out.after) out.after();
    renderNav();
  }
  function renderNav() {
    var navKey = { site: 'sites', cable: 'cables', service: 'services' }[R.page] || (R.page === 'wdm' ? 'wdm' : R.page);
    document.getElementById('nav').innerHTML = NAV.map(function (n) {
      if (n.sec) return '<div class="sec">' + n.sec + '</div>';
      if (n.href) return '<a href="' + n.href + '"><span aria-hidden="true">' + n.i + '</span>' + n.t + '</a>';
      var c = n.cnt ? n.cnt() : '';
      return '<a href="#/' + n.h + '"' + (navKey === n.h ? ' class="on" aria-current="page"' : '') + '><span aria-hidden="true">' + n.i + '</span>' + n.t + (c !== '' ? '<span class="cnt">' + c + '</span>' : '') + '</a>';
    }).join('');
    var crit = X.alarms.filter(function (a) { return a.sev === 'critical' || a.sev === 'major'; }).length, b = document.getElementById('alarmBadge');
    b.hidden = !crit; b.textContent = crit;
    var down = S.services.filter(function (s) { return N.svcStatus(S, s) === 'down'; }).length;
    document.getElementById('stat').innerHTML = '<span class="dot-live' + (down ? ' off' : '') + '"></span>' + (down ? down + ' service' + (down > 1 ? 's' : '') + ' down' : 'All services carried');
  }

  // ---------- Map ----------
  function mapSvg(o) {
    o = o || {};
    var H = o.h || 640, W = 1000, pad = 46, sites = S.sites.filter(function (s) { return isFinite(s.lat) && isFinite(s.lon) && s.lat !== '' && s.lon !== ''; });
    if (!sites.length) return '<div class="empty">Add sites with latitude and longitude to draw the map.</div>';
    var la = sites.map(function (s) { return +s.lat; }), lo = sites.map(function (s) { return +s.lon; });
    var minLa = Math.min.apply(0, la), maxLa = Math.max.apply(0, la), minLo = Math.min.apply(0, lo), maxLo = Math.max.apply(0, lo);
    var k = Math.cos((minLa + maxLa) / 2 * Math.PI / 180), dx = Math.max((maxLo - minLo) * k, 0.01), dy = Math.max(maxLa - minLa, 0.01);
    W = Math.round(Math.max(H * 0.75, Math.min(1400, (H - 2 * pad) * dx / dy + 2 * pad))); // canvas follows the geography
    var sc = Math.min((W - 2 * pad) / dx, (H - 2 * pad) / dy), ox = (W - dx * sc) / 2, oy = (H - dy * sc) / 2;
    var P = {};
    sites.forEach(function (s) { P[s.id] = [ox + (s.lon - minLo) * k * sc, oy + (maxLa - s.lat) * sc]; });
    var groups = {};
    S.cables.forEach(function (c) { var key = [c.a, c.b].sort().join('|'); (groups[key] = groups[key] || []).push(c.id); });
    function geom(c) {
      var A = P[c.a], B = P[c.b]; if (!A || !B) return null;
      var g = groups[[c.a, c.b].sort().join('|')], i = g.indexOf(c.id), off = (i - (g.length - 1) / 2) * 16;
      if (c.a > c.b) off = -off;
      var mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      var nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L, cx = mx + nx * off * 2, cy = my + ny * off * 2;
      return { d: 'M' + A[0].toFixed(1) + ' ' + A[1].toFixed(1) + ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + B[0].toFixed(1) + ' ' + B[1].toFixed(1), mx: (mx + cx) / 2, my: (my + cy) / 2 };
    }
    var mode = o.mode || 'fill', hl = o.hl, hw = hl ? toSet(hl.work || []) : null, hp = hl ? toSet(hl.prot || []) : null;
    var techFill = {};
    if (mode === 'DWDM' || mode === 'CWDM') S.wdm.forEach(function (w) {
      if (w.tech !== mode) return;
      var f = N.systemFill(S, w, X.used).pct;
      w.cables.forEach(function (id) { techFill[id] = Math.max(techFill[id] === undefined ? -1 : techFill[id], f); });
    });
    var out = ['<div class="mapwrap"><svg class="map" viewBox="0 0 ' + W + ' ' + H + '" data-vb="0 0 ' + W + ' ' + H + '" role="img" aria-label="Network map. Scroll to zoom, drag to pan.">'];
    S.cables.forEach(function (c) {
      var g = geom(c); if (!g) return;
      var col, wdt = 2.5 + Math.min(c.fibers, 288) / 48, dash = '', op = 1, f = N.cableFill(S, c, X.use).pct, info = '';
      if (mode === 'status') col = c.status === 'cut' ? 'var(--crit)' : c.status === 'maint' ? 'var(--warn)' : 'var(--good)';
      else if (mode === 'DWDM' || mode === 'CWDM') {
        var tf = techFill[c.id];
        if (tf === undefined) { col = 'var(--axis)'; wdt = 1.5; op = .6; info = 'no ' + mode; }
        else { col = tf >= 80 ? 'var(--crit)' : tf >= 50 ? 'var(--warn)' : mode === 'DWDM' ? 'var(--s7)' : 'var(--s3)'; info = mode + ' channel fill up to ' + tf + '%'; }
      } else col = f >= 80 ? 'var(--crit)' : f >= 50 ? 'var(--warn)' : 'var(--s1)';
      if (c.status === 'cut') { col = 'var(--crit)'; dash = ' stroke-dasharray="7 6"'; }
      else if (c.status === 'maint') dash = ' stroke-dasharray="3 4"';
      if (hl && !hw[c.id] && !hp[c.id]) op = .22;
      out.push('<path class="cb" d="' + g.d + '" stroke="' + col + '" stroke-width="' + wdt.toFixed(1) + '"' + dash + ' opacity="' + op + '"/>');
    });
    if (hl) S.cables.forEach(function (c) {
      var g = geom(c); if (!g) return;
      if (hp[c.id]) out.push('<path class="cb" d="' + g.d + '" stroke="var(--s2)" stroke-width="4" stroke-dasharray="9 6"/>');
      if (hw[c.id]) out.push('<path class="glow" d="' + g.d + '" stroke="var(--s1)" stroke-width="12"/><path class="cb" d="' + g.d + '" stroke="var(--s1)" stroke-width="4.5"/>');
    });
    S.cables.forEach(function (c) {
      var g = geom(c); if (!g) return;
      var f = N.cableFill(S, c, X.use);
      if (o.labels !== false) out.push('<text class="km" x="' + g.mx.toFixed(1) + '" y="' + (g.my - 4).toFixed(1) + '" text-anchor="middle">' + Math.round(c.lengthKm) + ' km</text>');
      out.push('<path class="hit" d="' + g.d + '" data-href="#/cable/' + esc(c.id) + '"><title>' + esc(c.code + ' · ' + siteName(c.a) + '–' + siteName(c.b) + ' · ' + c.lengthKm + ' km · ' + c.fibers + 'F ' + c.fiberType + ' · fibre fill ' + f.pct + '% · ' + (STATUS_TXT[c.status] || 'In service')) + '</title></path>');
    });
    sites.forEach(function (s) {
      var p = P[s.id], t = s.type, col = t === 'Core POP' ? 'var(--accent)' : t === 'Data centre' ? 'var(--s5)' : t === 'ILA / hut' ? 'var(--ink-3)' : t === 'Customer premises' ? 'var(--s4)' : 'var(--s3)';
      var r = t === 'Core POP' ? 9 : t === 'ILA / hut' ? 5.5 : 7;
      var dim = hl && hl.nodes && hl.nodes.indexOf(s.id) < 0 ? ' opacity=".45"' : '';
      out.push('<g class="st-node" data-href="#/site/' + esc(s.id) + '"' + dim + '><circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r + '" fill="' + col + '"/><text x="' + (p[0] + r + 4).toFixed(1) + '" y="' + (p[1] - r + 2).toFixed(1) + '">' + esc(s.code) + '</text><title>' + esc(s.name + ' (' + s.type + ')') + '</title></g>');
    });
    out.push('</svg><div class="mapctl"><button class="icon-btn" data-zoom="in" aria-label="Zoom in">+</button><button class="icon-btn" data-zoom="out" aria-label="Zoom out">&minus;</button><button class="icon-btn" data-zoom="reset" aria-label="Fit map">&#8634;</button></div></div>');
    return out.join('');
  }
  function toSet(a) { var o = {}; a.forEach(function (x) { o[x] = true; }); return o; }
  function mapLegend(mode, hl) {
    var L = [];
    if (hl) L.push('<span><i class="ln" style="background:var(--s1);height:4px"></i>Working path</span>', '<span style="color:var(--s2)"><i class="ln dash"></i>Protection path</span>');
    if (mode === 'status') L.push('<span><i class="ln" style="background:var(--good)"></i>In service</span>', '<span><i class="ln" style="background:var(--warn)"></i>Maintenance</span>', '<span><i class="ln" style="background:var(--crit)"></i>Cut</span>');
    else if (mode === 'DWDM' || mode === 'CWDM') L.push('<span><i class="ln" style="background:var(--' + (mode === 'DWDM' ? 's7' : 's3') + ')"></i>' + mode + ' fill &lt;50%</span>', '<span><i class="ln" style="background:var(--warn)"></i>50–79%</span>', '<span><i class="ln" style="background:var(--crit)"></i>≥80% or cut</span>', '<span><i class="ln" style="background:var(--axis)"></i>No ' + mode + '</span>');
    else L.push('<span><i class="ln" style="background:var(--s1)"></i>Fibre fill &lt;50%</span>', '<span><i class="ln" style="background:var(--warn)"></i>50–79%</span>', '<span><i class="ln" style="background:var(--crit)"></i>≥80% or cut</span>');
    L.push('<span><i class="sw" style="background:var(--accent);border-radius:50%"></i>Core POP</span><span><i class="sw" style="background:var(--s3);border-radius:50%"></i>POP</span><span><i class="sw" style="background:var(--s5);border-radius:50%"></i>Data centre</span><span><i class="sw" style="background:var(--ink-3);border-radius:50%"></i>ILA / hut</span>');
    return '<div class="legend">' + L.join('') + '</div>';
  }
  function pathHl(svc) {
    if (!svc) return null;
    return { work: svcCables(svc, svc.work), prot: svcCables(svc, svc.prot), nodes: allNodes(svc) };
  }
  function allNodes(svc) {
    var n = {};
    [svc.work, svc.prot].forEach(function (p) {
      if (!p) return;
      svcCables(svc, p).forEach(function (id) { var c = N.cable(S, id); if (c) { n[c.a] = 1; n[c.b] = 1; } });
    });
    return Object.keys(n);
  }

  // ---------- Pages: Dashboard ----------
  PAGES.dashboard = function () {
    var totKm = 0, totF = 0, usedF = 0;
    S.cables.forEach(function (c) { totKm += +c.lengthKm; var f = N.cableFill(S, c, X.use); totF += f.total; usedF += f.used; });
    var ch = { DWDM: [0, 0], CWDM: [0, 0] };
    S.wdm.forEach(function (w) { var f = N.systemFill(S, w, X.used); ch[w.tech][0] += f.used; ch[w.tech][1] += f.total; });
    var st = { up: 0, protect: 0, down: 0, planned: 0 }, byLayer = { DWDM: 0, CWDM: 0, DARK: 0 };
    S.services.forEach(function (s) { st[N.svcStatus(S, s)]++; byLayer[s.layer]++; });
    var sevc = { critical: 0, major: 0, warning: 0 }; X.alarms.forEach(function (a) { sevc[a.sev] = (sevc[a.sev] || 0) + 1; });
    var cut = S.cables.filter(function (c) { return c.status === 'cut'; }).length;
    function kpi(lbl, val, small, foot, href) { return '<div class="card kpi"><a class="kpi-link" href="' + href + '"><div class="lbl">' + lbl + '</div><div class="val">' + val + (small ? '<small>' + small + '</small>' : '') + '</div><div class="foot">' + foot + '</div></a></div>'; }
    var topCables = S.cables.map(function (c) { return { c: c, f: N.cableFill(S, c, X.use) }; }).sort(function (a, b) { return b.f.pct - a.f.pct; }).slice(0, 6);
    var html = '<div class="grid g5">' +
      kpi('Fibre route', Math.round(totKm).toLocaleString(), 'km', S.cables.length + ' cables · ' + S.sites.length + ' sites' + (cut ? ' · <b style="color:var(--crit)">' + cut + ' cut</b>' : ''), '#/cables') +
      kpi('Strand fill', pct(usedF, totF), '%', usedF.toLocaleString() + ' of ' + totF.toLocaleString() + ' strands in use', '#/cables') +
      kpi('DWDM channels', pct(ch.DWDM[0], ch.DWDM[1]), '%', ch.DWDM[0] + ' of ' + ch.DWDM[1] + ' λ lit · ' + S.wdm.filter(function (w) { return w.tech === 'DWDM'; }).length + ' systems', '#/wdm') +
      kpi('CWDM channels', pct(ch.CWDM[0], ch.CWDM[1]), '%', ch.CWDM[0] + ' of ' + ch.CWDM[1] + ' λ lit · ' + S.wdm.filter(function (w) { return w.tech === 'CWDM'; }).length + ' systems', '#/wdm') +
      kpi('Services', st.up + st.protect, 'carried', '<span>' + stat('up') + ' ' + st.up + '</span><span>' + stat('protect') + ' ' + st.protect + '</span><span>' + stat('down') + ' ' + st.down + '</span>', '#/services') +
      '</div>';
    html += '<div class="grid g21 mt"><div class="card"><div class="card-head"><div class="grow"><h2>Network map</h2><p class="sub">Cables coloured by strand fill. Select a cable or site for details.</p></div><a class="btn sm" href="#/map">Open map</a></div>' + mapLegend('fill') + mapSvg({ mode: 'fill', h: 560 }) + '</div>';
    html += '<div class="grid" style="align-content:start"><div class="card"><div class="card-head"><div class="grow"><h2>Active alarms</h2><p class="sub">' + sev('critical') + ' ' + sevc.critical + ' &nbsp; ' + sev('major') + ' ' + sevc.major + ' &nbsp; ' + sev('warning') + ' ' + sevc.warning + '</p></div><a class="btn sm" href="#/faults">All</a></div>' +
      (X.alarms.length ? '<table><tbody>' + X.alarms.slice(0, 7).map(function (a) { return '<tr class="click" data-href="' + a.href + '"><td>' + sev(a.sev) + '</td><td>' + esc(a.text) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">No active alarms</div>') + '</div>' +
      '<div class="card"><h2>Services by layer</h2><p class="sub">' + S.services.length + ' services, ' + st.planned + ' planned</p><div class="steps">' +
      ['DWDM', 'CWDM', 'DARK'].map(function (l) { return '<a class="field" href="#/services?layer=' + l + '" style="color:inherit">' + lay(l) + '<b style="font-size:22px">' + byLayer[l] + '</b></a>'; }).join('') + '</div></div></div></div>';
    html += '<div class="grid g2 mt"><div class="card"><h2>Fullest cables</h2><p class="sub">Strands used by WDM systems, dark fibre services and reservations</p><table><tbody>' +
      topCables.map(function (x) { return '<tr class="click" data-href="#/cable/' + esc(x.c.id) + '"><td class="mono">' + esc(x.c.code) + '</td><td class="muted">' + esc(siteName(x.c.a) + '–' + siteName(x.c.b)) + '</td><td class="num nowrap">' + x.f.used + '/' + x.f.total + '</td><td style="width:40%">' + bar(x.f.pct) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="card"><h2>WDM channel fill</h2><p class="sub">Lit wavelengths per line system</p><table><tbody>' +
      S.wdm.slice().sort(function (a, b) { return N.systemFill(S, b, X.used).pct - N.systemFill(S, a, X.used).pct; }).slice(0, 8).map(function (w) { var f = N.systemFill(S, w, X.used); return '<tr class="click" data-href="#/wdm/' + esc(w.id) + '"><td>' + esc(w.name) + '</td><td>' + lay(w.tech) + '</td><td class="num nowrap">' + f.used + '/' + f.total + '</td><td style="width:36%">' + bar(f.pct) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    html += '<div class="card mt"><div class="card-head"><div class="grow"><h2>Recent events</h2></div></div><div class="log">' + logRows(8) + '</div></div>';
    return { title: 'Dashboard', html: html };
  };
  function logRows(n) {
    return S.log.length ? S.log.slice(0, n).map(function (l) { return '<div><time>' + esc(dt(l.t)) + '</time>' + (l.sev !== 'info' ? sev(l.sev) : '') + '<span>' + esc(l.msg) + '</span></div>'; }).join('') : '<div class="muted">No events yet.</div>';
  }

  // ---------- Map page ----------
  var mapState = { mode: 'fill', labels: true };
  PAGES.map = function (r) {
    var svc = r.q.svc ? N.service(S, r.q.svc) : null;
    var modes = [['fill', 'Strand fill'], ['DWDM', 'DWDM'], ['CWDM', 'CWDM'], ['status', 'Status']];
    var html = '<div class="toolbar"><div class="seg" role="group" aria-label="Colour cables by">' + modes.map(function (m) { return '<button data-act="mapMode" data-v="' + m[0] + '"' + (mapState.mode === m[0] ? ' class="on"' : '') + '>' + m[1] + '</button>'; }).join('') + '</div>' +
      '<label class="chip"><input type="checkbox" data-chg="mapLabels"' + (mapState.labels ? ' checked' : '') + '> Distances</label><span class="grow"></span>' +
      '<label class="muted" for="mapSvc">Trace service</label><select id="mapSvc" data-chg="mapSvc"><option value="">None</option>' + opts(S.services.map(function (s) { return [s.id, s.name]; }), svc ? svc.id : '') + '</select></div>';
    html += '<div class="card">' + mapLegend(mapState.mode, svc) + mapSvg({ mode: mapState.mode, hl: pathHl(svc), labels: mapState.labels, h: 760 }) + '</div>';
    if (svc) html += '<div class="card mt"><h2><a href="#/service/' + esc(svc.id) + '">' + esc(svc.name) + '</a></h2><p class="sub">' + lay(svc.layer) + ' ' + stat(N.svcStatus(S, svc)) + '</p>' + pathBlock(svc, svc.work, 'Working') + (svc.prot ? pathBlock(svc, svc.prot, 'Protection') : '') + '</div>';
    return { title: 'Network map', html: html };
  };

  // ---------- Sites ----------
  PAGES.sites = function (r) {
    var q = (r.q.q || '').toLowerCase();
    var rows = S.sites.filter(function (s) { return !q || (s.code + ' ' + s.name + ' ' + s.type).toLowerCase().indexOf(q) >= 0; });
    var html = '<div class="toolbar"><input type="search" placeholder="Search sites" value="' + esc(r.q.q || '') + '" data-search="sites" aria-label="Search sites"><span class="grow"></span><button class="btn" data-act="exportSites">Export CSV</button><button class="btn primary" data-act="siteForm">+ Add site</button></div>';
    html += '<div class="card"><div class="tbl-wrap"><table><thead><tr><th>Code</th><th>Name</th><th>Type</th><th class="num">Cables</th><th class="num">WDM add/drop</th><th class="num">Services</th><th>Location</th></tr></thead><tbody>' +
      rows.map(function (s) {
        var nc = S.cables.filter(function (c) { return c.a === s.id || c.b === s.id; }).length;
        var nw = S.wdm.filter(function (w) { return w.a === s.id || w.b === s.id; }).length;
        var ns = S.services.filter(function (v) { return v.a === s.id || v.b === s.id; }).length;
        return '<tr class="click" data-href="#/site/' + esc(s.id) + '"><td class="mono"><b>' + esc(s.code) + '</b></td><td>' + esc(s.name) + '</td><td>' + esc(s.type) + '</td><td class="num">' + nc + '</td><td class="num">' + nw + '</td><td class="num">' + ns + '</td><td class="mono muted">' + (+s.lat).toFixed(3) + ', ' + (+s.lon).toFixed(3) + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (rows.length ? '' : '<div class="empty">No sites match.</div>') + '</div>';
    return { title: 'Sites', html: html };
  };
  PAGES.site = function (r) {
    var s = N.site(S, r.id);
    if (!s) return { title: 'Site not found', html: '<div class="empty">This site does not exist. <a href="#/sites">Back to sites</a></div>' };
    var cables = S.cables.filter(function (c) { return c.a === s.id || c.b === s.id; });
    var sys = S.wdm.filter(function (w) { return w.a === s.id || w.b === s.id; });
    var express = S.wdm.filter(function (w) { return w.a !== s.id && w.b !== s.id && w.cables.some(function (id) { var c = N.cable(S, id); return c && (c.a === s.id || c.b === s.id); }); });
    var svcs = S.services.filter(function (v) { return v.a === s.id || v.b === s.id; });
    var html = '<div class="toolbar"><a class="btn sm" href="#/sites">&larr; Sites</a><span class="grow"></span><button class="btn" data-act="siteForm" data-id="' + esc(s.id) + '">Edit</button><button class="btn danger" data-act="siteDel" data-id="' + esc(s.id) + '">Delete</button></div>';
    html += '<div class="grid g21"><div class="card"><h2>' + esc(s.code) + ' · ' + esc(s.name) + '</h2><p class="sub">' + esc(s.type) + '</p><dl class="kv"><dt>Coordinates</dt><dd class="mono">' + esc(s.lat) + ', ' + esc(s.lon) + '</dd><dt>Address</dt><dd>' + (esc(s.address) || '<span class="muted">—</span>') + '</dd><dt>Notes</dt><dd>' + (esc(s.notes) || '<span class="muted">—</span>') + '</dd><dt>WDM terminals</dt><dd>' + (sys.length ? sys.map(function (w) { return '<a href="#/wdm/' + esc(w.id) + '">' + esc(w.name) + '</a>'; }).join(', ') : '<span class="muted">None</span>') + '</dd><dt>Express (ILA / pass-through)</dt><dd>' + (express.length ? express.map(function (w) { return '<a href="#/wdm/' + esc(w.id) + '">' + esc(w.name) + '</a>'; }).join(', ') : '<span class="muted">None</span>') + '</dd></dl></div>';
    html += '<div class="card"><h2>Location</h2>' + mapSvg({ mode: 'fill', h: 420, labels: false, hl: { work: cables.map(function (c) { return c.id; }), prot: [], nodes: [s.id].concat(cables.map(function (c) { return N.otherEnd(c, s.id); })) } }) + '</div></div>';
    html += '<div class="card mt"><h2>Cables</h2><p class="sub">' + cables.length + ' cables enter this site</p>' + cableTable(cables) + '</div>';
    html += '<div class="card mt"><h2>Services terminating here</h2>' + svcTable(svcs) + '</div>';
    return { title: s.code + ' · ' + s.name, html: html };
  };

  // ---------- Cables ----------
  function cableTable(list) {
    if (!list.length) return '<div class="empty">No cables.</div>';
    return '<div class="tbl-wrap"><table><thead><tr><th>Code</th><th>Route</th><th class="num">Length</th><th>Fibre</th><th>Strand fill</th><th class="num">WDM</th><th class="num">Dark svc</th><th class="num">Loss @1550</th><th>Status</th></tr></thead><tbody>' +
      list.map(function (c) {
        var f = N.cableFill(S, c, X.use), nw = S.wdm.filter(function (w) { return w.cables.indexOf(c.id) >= 0; }).length;
        var nd = S.services.filter(function (s) { return s.layer === 'DARK' && svcCables(s, s.work).concat(svcCables(s, s.prot)).indexOf(c.id) >= 0; }).length;
        var sg = N.segment(S, [c.id], { nm: 1550 });
        return '<tr class="click" data-href="#/cable/' + esc(c.id) + '"><td class="mono"><b>' + esc(c.code) + '</b></td><td>' + esc(siteName(c.a)) + ' – ' + esc(siteName(c.b)) + '</td><td class="num nowrap">' + km(c.lengthKm) + '</td><td class="nowrap">' + c.fibers + 'F ' + esc(c.fiberType) + '</td><td style="min-width:140px">' + bar(f.pct) + '</td><td class="num">' + nw + '</td><td class="num">' + nd + '</td><td class="num nowrap">' + (sg.loss - sg.aging).toFixed(1) + ' dB</td><td>' + stat(c.status === 'cut' ? 'cut' : c.status === 'maint' ? 'maint' : 'up') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  PAGES.cables = function (r) {
    var q = (r.q.q || '').toLowerCase(), fs = r.q.status || '';
    var rows = S.cables.filter(function (c) { return (!q || (c.code + ' ' + siteName(c.a) + ' ' + siteName(c.b) + ' ' + c.fiberType + ' ' + (c.srlg || '')).toLowerCase().indexOf(q) >= 0) && (!fs || (c.status || 'up') === fs); });
    var html = '<div class="toolbar"><input type="search" placeholder="Search cables" value="' + esc(r.q.q || '') + '" data-search="cables" aria-label="Search cables"><div class="chips">' +
      [['', 'All'], ['up', 'In service'], ['maint', 'Maintenance'], ['cut', 'Cut']].map(function (x) { return '<a class="chip' + (fs === x[0] ? ' on' : '') + '" href="#/cables' + (x[0] ? '?status=' + x[0] : '') + '">' + x[1] + '</a>'; }).join('') +
      '</div><span class="grow"></span><button class="btn" data-act="exportCables">Export CSV</button><button class="btn primary" data-act="cableForm">+ Add cable</button></div>';
    html += '<div class="card">' + cableTable(rows) + '</div>';
    return { title: 'Fibre cables', html: html };
  };
  PAGES.cable = function (r) {
    var c = N.cable(S, r.id);
    if (!c) return { title: 'Cable not found', html: '<div class="empty">This cable does not exist. <a href="#/cables">Back to cables</a></div>' };
    var f = N.cableFill(S, c, X.use), u = X.use[c.id], b1550 = N.segment(S, [c.id], { nm: 1550 }), b1310 = N.segment(S, [c.id], { nm: 1310 });
    var sys = S.wdm.filter(function (w) { return w.cables.indexOf(c.id) >= 0; });
    var svcs = S.services.filter(function (s) { return svcCables(s, s.work).concat(svcCables(s, s.prot)).indexOf(c.id) >= 0; });
    var st = c.status || 'up';
    var html = '<div class="toolbar"><a class="btn sm" href="#/cables">&larr; Cables</a><span class="grow"></span>' +
      (st !== 'cut' ? '<button class="btn danger" data-act="cut" data-id="' + esc(c.id) + '">Report fibre cut</button>' : '<button class="btn primary" data-act="restore" data-id="' + esc(c.id) + '">Restore (repaired)</button>') +
      (st === 'up' ? '<button class="btn" data-act="maint" data-id="' + esc(c.id) + '">Start maintenance</button>' : st === 'maint' ? '<button class="btn" data-act="restore" data-id="' + esc(c.id) + '">End maintenance</button>' : '') +
      '<a class="btn" href="#/faults?cable=' + esc(c.id) + '">Impact analysis</a><button class="btn" data-act="cableForm" data-id="' + esc(c.id) + '">Edit</button><button class="btn danger" data-act="cableDel" data-id="' + esc(c.id) + '">Delete</button></div>';
    html += '<div class="grid g3"><div class="card"><h2 class="mono">' + esc(c.code) + '</h2><p class="sub">' + stat(st === 'cut' ? 'cut' : st === 'maint' ? 'maint' : 'up') + (c.cutAt && st !== 'up' ? ' since ' + esc(dt(c.cutAt)) : '') + '</p><dl class="kv">' +
      '<dt>Route</dt><dd><a href="#/site/' + esc(c.a) + '">' + esc(siteName(c.a)) + '</a> – <a href="#/site/' + esc(c.b) + '">' + esc(siteName(c.b)) + '</a></dd><dt>Length</dt><dd>' + km(c.lengthKm) + '</dd><dt>Fibre</dt><dd>' + c.fibers + ' strands, ' + esc(c.fiberType) + '</dd><dt>Installation</dt><dd>' + esc(c.install || '—') + '</dd><dt>Owner</dt><dd>' + esc(c.owner || '—') + '</dd><dt>Shared risk (SRLG)</dt><dd>' + (esc(c.srlg) || '<span class="muted">None</span>') + '</dd><dt>Splices</dt><dd>' + (c.splices === '' || c.splices === undefined ? Math.ceil(c.lengthKm / 4) + ' (estimated, 4 km reels)' : esc(c.splices)) + '</dd><dt>Notes</dt><dd>' + (esc(c.notes) || '<span class="muted">—</span>') + '</dd></dl></div>';
    html += '<div class="card"><h2>Span loss</h2><p class="sub">Fibre + splices + 2 connectors, without ageing margin</p><table class="bud"><thead><tr><th></th><th class="num">1310 nm</th><th class="num">1550 nm</th></tr></thead><tbody>' +
      '<tr><td>Fibre attenuation</td><td class="num">' + b1310.fiber + '</td><td class="num">' + b1550.fiber + '</td></tr><tr><td>Splices</td><td class="num">' + b1310.splice + '</td><td class="num">' + b1550.splice + '</td></tr><tr><td>Connectors</td><td class="num">' + b1310.conn + '</td><td class="num">' + b1550.conn + '</td></tr>' +
      '<tr class="tot"><td>Total (dB)</td><td class="num">' + (b1310.loss - b1310.aging).toFixed(2) + '</td><td class="num">' + (b1550.loss - b1550.aging).toFixed(2) + '</td></tr><tr><td>Chromatic dispersion</td><td class="num muted">~0</td><td class="num">' + b1550.cd + ' ps/nm</td></tr></tbody></table></div>';
    html += '<div class="card"><h2>Strand fill</h2><p class="sub">' + f.used + ' of ' + f.total + ' strands used</p>' + bar(f.pct) + '<div class="legend mt"><span><i class="sw" style="background:var(--s7)"></i>DWDM</span><span><i class="sw" style="background:var(--s3)"></i>CWDM</span><span><i class="sw" style="background:var(--s4)"></i>Dark fibre</span><span><i class="sw" style="background:var(--axis)"></i>Reserved</span><span><i class="sw" style="background:var(--crit)"></i>Faulty</span></div><p class="note">Select a free strand to reserve it, mark it faulty, or free it again.</p></div></div>';
    // Strand map by buffer tube (TIA-598 colours, 12 per tube)
    var tubes = [];
    for (var t = 0; t * 12 < c.fibers; t++) {
      var cells = [];
      for (var i = 1; i <= 12 && t * 12 + i <= c.fibers; i++) {
        var n = t * 12 + i, o = u[n], cls = 'fib', ttl = 'Strand ' + n + ' (' + TIA[i - 1][0] + '): free';
        if (o) {
          if (o.kind === 'wdm') { cls += ' wdm ' + o.tech; ttl = 'Strand ' + n + ': ' + o.tech + ' system ' + o.label; }
          else if (o.kind === 'svc') { cls += ' svc'; ttl = 'Strand ' + n + ': dark fibre ' + o.label + ' (' + o.role + ')'; }
          else { cls += ' ' + o.kind; ttl = 'Strand ' + n + ': ' + o.kind; }
        }
        if (st === 'cut') cls += ' cutc';
        cells.push('<button class="' + cls + '" style="border-color:' + TIA[i - 1][1] + '" title="' + esc(ttl) + '" data-act="strand" data-id="' + esc(c.id) + '" data-n="' + n + '"' + (o && (o.kind === 'wdm' || o.kind === 'svc') ? ' data-go="' + (o.kind === 'wdm' ? '#/wdm/' : '#/service/') + esc(o.id) + '"' : '') + '>' + n + '</button>');
      }
      tubes.push('<div class="tube"><div class="th"><i class="sw" style="background:' + TIA[t % 12][1] + '"></i>Tube ' + (t + 1) + ' · ' + TIA[t % 12][0] + '</div><div class="grid12">' + cells.join('') + '</div></div>');
    }
    html += '<div class="card mt"><h2>Strand map</h2><p class="sub">Buffer tubes of 12 strands, TIA-598 colour code. Border colour = strand colour.</p><div class="strands">' + tubes.join('') + '</div></div>';
    html += '<div class="grid g2 mt"><div class="card"><h2>WDM systems on this cable</h2>' + (sys.length ? '<table><tbody>' + sys.map(function (w) { return '<tr class="click" data-href="#/wdm/' + esc(w.id) + '"><td>' + esc(w.name) + '</td><td>' + lay(w.tech) + '</td><td class="mono">F' + w.pairs[c.id].join('/') + '</td><td>' + bar(N.systemFill(S, w, X.used).pct) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">None</div>') + '</div>' +
      '<div class="card"><h2>Services routed over this cable</h2>' + svcTable(svcs, true) + '</div></div>';
    return { title: c.code, html: html };
  };

  // ---------- WDM systems ----------
  PAGES.wdm = function (r) {
    if (r.id) return wdmDetail(r.id);
    var tf = r.q.tech || '';
    var rows = S.wdm.filter(function (w) { return !tf || w.tech === tf; });
    var html = '<div class="toolbar"><div class="chips">' + [['', 'All'], ['DWDM', 'DWDM'], ['CWDM', 'CWDM']].map(function (x) { return '<a class="chip' + (tf === x[0] ? ' on' : '') + '" href="#/wdm' + (x[0] ? '?tech=' + x[0] : '') + '">' + x[1] + '</a>'; }).join('') + '</div><span class="grow"></span><button class="btn primary" data-act="wdmForm">+ Add line system</button></div>';
    html += '<div class="card"><div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Tech</th><th>Grid</th><th>Terminals</th><th>Route</th><th class="num">Length</th><th>Channel fill</th><th class="num">Residual loss</th><th>Status</th></tr></thead><tbody>' +
      rows.map(function (w) {
        var f = N.systemFill(S, w, X.used), sg = N.segment(S, w.cables, { nm: 1550, muxIL: w.muxIL, ampGain: w.ampGain });
        return '<tr class="click" data-href="#/wdm/' + esc(w.id) + '"><td><b>' + esc(w.name) + '</b></td><td>' + lay(w.tech) + '</td><td class="muted">' + esc(w.grid) + '</td><td>' + esc(siteName(w.a)) + ' – ' + esc(siteName(w.b)) + '</td><td class="muted">' + esc(sysVia(w)) + '</td><td class="num nowrap">' + km(N.systemKm(S, w)) + '</td><td style="min-width:140px">' + bar(f.pct) + '</td><td class="num nowrap">' + sg.loss.toFixed(1) + ' dB</td><td>' + stat(N.systemUp(S, w) ? 'up' : 'down') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (rows.length ? '' : '<div class="empty">No line systems yet.</div>') + '</div>';
    return { title: 'DWDM / CWDM systems', html: html };
  };
  function sysVia(w) {
    var nodes = [w.a], cur = w.a;
    w.cables.forEach(function (id) { var c = N.cable(S, id); if (c) { cur = N.otherEnd(c, cur); nodes.push(cur); } });
    return nodes.map(siteName).join(' › ');
  }
  function wdmDetail(id) {
    var w = N.system(S, id);
    if (!w) return { title: 'System not found', html: '<div class="empty">This line system does not exist. <a href="#/wdm">Back</a></div>' };
    var used = X.used[w.id], g = N.grid(w.grid), f = N.systemFill(S, w, X.used), sg = N.segment(S, w.cables, { nm: 1550, muxIL: w.muxIL, ampGain: w.ampGain, dcm: +w.dcm || 0 });
    var up = N.systemUp(S, w);
    var html = '<div class="toolbar"><a class="btn sm" href="#/wdm">&larr; Systems</a><span class="grow"></span><a class="btn" href="#/provision?layer=' + w.tech + '&a=' + esc(w.a) + '&b=' + esc(w.b) + '">+ Add wavelength</a><button class="btn" data-act="wdmForm" data-id="' + esc(w.id) + '">Edit</button><button class="btn danger" data-act="wdmDel" data-id="' + esc(w.id) + '">Delete</button></div>';
    html += '<div class="grid g3"><div class="card"><h2>' + esc(w.name) + '</h2><p class="sub">' + lay(w.tech) + ' ' + stat(up ? 'up' : 'down') + '</p><dl class="kv"><dt>Grid</dt><dd>' + esc(N.GRIDS[w.grid].label) + '</dd><dt>Terminals</dt><dd><a href="#/site/' + esc(w.a) + '">' + esc(siteName(w.a)) + '</a> – <a href="#/site/' + esc(w.b) + '">' + esc(siteName(w.b)) + '</a></dd><dt>Route</dt><dd>' + esc(sysVia(w)) + '</dd><dt>Length</dt><dd>' + km(N.systemKm(S, w)) + '</dd><dt>Equipment</dt><dd>' + esc(w.vendor || '—') + '</dd><dt>Notes</dt><dd>' + (esc(w.notes) || '<span class="muted">—</span>') + '</dd></dl></div>';
    html += '<div class="card"><h2>Line budget @1550 nm</h2><p class="sub">Terminal to terminal, before transponder optics</p><table class="bud"><tbody><tr><td>Fibre</td><td class="num">' + sg.fiber + ' dB</td></tr><tr><td>Splices + connectors</td><td class="num">' + (sg.splice + sg.conn).toFixed(2) + ' dB</td></tr><tr><td>Mux + demux insertion loss</td><td class="num">' + sg.mux + ' dB</td></tr><tr><td>Ageing / repair margin</td><td class="num">' + sg.aging + ' dB</td></tr><tr><td>Amplifier gain (booster, ILA, pre-amp)</td><td class="num">−' + sg.gain + ' dB</td></tr><tr class="tot"><td>Residual loss</td><td class="num">' + sg.loss + ' dB</td></tr><tr><td>Residual dispersion' + (w.dcm ? ' (DCM ' + w.dcm + ' ps/nm)' : '') + '</td><td class="num">' + sg.cd + ' ps/nm</td></tr></tbody></table></div>';
    html += '<div class="card"><h2>Channel fill</h2><p class="sub">' + f.used + ' of ' + f.total + ' channels lit or reserved</p>' + bar(f.pct) + '<div class="specbar mt" aria-hidden="true">' + g.map(function (c) { var u = used[c.key]; return '<i class="' + (u ? (u.reserved ? 'r' : 'u ' + w.tech) : '') + '"></i>'; }).join('') + '</div><p class="note">Fibre pairs: ' + w.cables.map(function (cid) { return '<a href="#/cable/' + esc(cid) + '">' + esc(cableCode(cid)) + '</a> F' + w.pairs[cid].join('/'); }).join(', ') + '</p></div></div>';
    html += '<div class="card mt"><div class="card-head"><div class="grow"><h2>Channel plan</h2><p class="sub">Select a free channel to reserve it; select a lit channel to open its service. Dashed = protection path.</p></div></div><div class="spectrum">' +
      g.map(function (c) {
        var u = used[c.key];
        if (u && !u.reserved) return '<a class="ch used ' + w.tech + (u.role === 'prot' ? ' prot' : '') + '" href="#/service/' + esc(u.id) + '" title="' + esc(u.label + ' (' + u.role + ')') + '"><b>' + esc(c.label) + '</b>' + (w.tech === 'DWDM' ? c.thz.toFixed(2) + ' THz<br>' : '') + '<span class="muted">' + esc(u.label.length > 14 ? u.label.slice(0, 13) + '…' : u.label) + '</span></a>';
        return '<button class="ch' + (u ? ' res' : '') + '" data-act="chRes" data-id="' + esc(w.id) + '" data-k="' + c.key + '" title="' + (u ? 'Reserved: select to free' : 'Free: select to reserve') + '"><b>' + esc(c.label) + '</b>' + (w.tech === 'DWDM' ? c.thz.toFixed(2) + ' THz<br>' + c.nm.toFixed(2) + ' nm' : '') + '<br><span class="muted">' + (u ? 'Reserved' : 'Free') + '</span></button>';
      }).join('') + '</div></div>';
    var svcs = S.services.filter(function (s) { return s.layer === w.tech && ((s.work && s.work.hops.indexOf(w.id) >= 0) || (s.prot && s.prot.hops.indexOf(w.id) >= 0)); });
    html += '<div class="card mt"><h2>Wavelength services</h2>' + svcTable(svcs, true) + '</div>';
    return { title: w.name, html: html };
  }

  // ---------- Wavelength plan (all systems) ----------
  PAGES.channels = function (r) {
    var tech = r.q.tech || 'DWDM';
    var sys = S.wdm.filter(function (w) { return w.tech === tech; });
    var keys = {};
    sys.forEach(function (w) { N.grid(w.grid).forEach(function (c) { keys[c.key] = c; }); });
    var cols = Object.keys(keys).map(function (k) { return keys[k]; }).sort(function (a, b) { return a.thz - b.thz; });
    var html = '<div class="toolbar"><div class="chips">' + ['DWDM', 'CWDM'].map(function (t) { return '<a class="chip' + (tech === t ? ' on' : '') + '" href="#/channels?tech=' + t + '">' + t + '</a>'; }).join('') + '</div><span class="grow"></span><button class="btn" data-act="exportChannels" data-tech="' + tech + '">Export CSV</button></div>';
    if (!sys.length) return { title: 'Wavelength plan', html: html + '<div class="card empty">No ' + tech + ' systems.</div>' };
    html += '<div class="card"><h2>' + tech + ' wavelength matrix</h2><p class="sub">Rows are line systems, columns are channels (low to high frequency). Lit channels show the same colour across systems when a service runs on the same wavelength end to end.</p><div class="tbl-wrap"><table style="min-width:' + (220 + cols.length * 14) + 'px"><thead><tr><th>System</th><th class="num">Fill</th><th>Channels ' + esc(cols[0].label) + ' → ' + esc(cols[cols.length - 1].label) + '</th></tr></thead><tbody>' +
      sys.map(function (w) {
        var u = X.used[w.id], has = toSet(N.grid(w.grid).map(function (c) { return c.key; }));
        return '<tr><td class="nowrap"><a href="#/wdm/' + esc(w.id) + '">' + esc(w.name) + '</a></td><td class="num">' + N.systemFill(S, w, X.used).pct + '%</td><td><div class="specbar" style="height:18px">' + cols.map(function (c) {
          var x = u[c.key];
          if (!has[c.key]) return '<i style="background:transparent"></i>';
          if (!x) return '<i title="' + esc(c.label) + ' free"></i>';
          if (x.reserved) return '<i class="r" title="' + esc(c.label) + ' reserved"></i>';
          return '<i class="u ' + tech + '" style="background:' + svcColour(x.id) + '" title="' + esc(c.label + ': ' + x.label + ' (' + x.role + ')') + '"></i>';
        }).join('') + '</div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    return { title: 'Wavelength plan', html: html };
  };
  function svcColour(id) { var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360; return 'hsl(' + h + ' 65% 55%)'; }

  // ---------- Services ----------
  function svcTable(list, compact) {
    if (!list.length) return '<div class="empty">No services.</div>';
    if (compact) return '<div class="tbl-wrap"><table style="min-width:0"><thead><tr><th>Service</th><th>Layer</th><th>Wavelength</th><th>Status</th></tr></thead><tbody>' +
      list.map(function (s) { return '<tr class="click" data-href="#/service/' + esc(s.id) + '"><td><b>' + esc(s.name) + '</b><div class="hint">' + esc(siteName(s.a) + ' – ' + siteName(s.b) + ' · ' + s.rate + (s.prot ? ' · 1+1' : '')) + '</div></td><td>' + lay(s.layer) + '</td><td class="nowrap">' + (s.layer === 'DARK' ? '<span class="muted">—</span>' : esc(chLabel(s.work.ch))) + '</td><td>' + stat(N.svcStatus(S, s)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return '<div class="tbl-wrap"><table><thead><tr><th>Service</th><th>Customer</th><th>A – Z</th><th>Layer</th><th>Rate</th><th>Wavelength</th><th>Protection</th><th>Budget</th><th>Status</th></tr></thead><tbody>' +
      list.map(function (s) {
        var st = N.svcStatus(S, s), b = s.optic ? N.budget(S, s, st === 'protect' ? s.prot : s.work) : null;
        return '<tr class="click" data-href="#/service/' + esc(s.id) + '"><td><b>' + esc(s.name) + '</b><div class="hint mono">' + esc(s.id) + '</div></td><td>' + esc(s.customer) + '</td><td class="nowrap">' + esc(siteName(s.a)) + ' – ' + esc(siteName(s.b)) + '</td><td>' + lay(s.layer) + '</td><td>' + esc(s.rate) + '</td><td class="nowrap">' + (s.layer === 'DARK' ? '<span class="muted">—</span>' : esc(chLabel(s.work.ch))) + '</td><td>' + (s.prot ? '1+1' : s.wantProt ? '<span style="color:var(--warn)">Lost</span>' : 'None') + '</td><td>' + (b ? verdict(b.verdict) : '<span class="muted">—</span>') + '</td><td>' + stat(st) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  PAGES.services = function (r) {
    var q = (r.q.q || '').toLowerCase(), lf = r.q.layer || '', sf = r.q.status || '';
    var rows = S.services.filter(function (s) {
      return (!q || (s.id + ' ' + s.name + ' ' + s.customer + ' ' + siteName(s.a) + ' ' + siteName(s.b)).toLowerCase().indexOf(q) >= 0) && (!lf || s.layer === lf) && (!sf || N.svcStatus(S, s) === sf);
    });
    function chip(k, v, l) { var qq = Object.assign({}, r.q); if (v) qq[k] = v; else delete qq[k]; var s = Object.keys(qq).map(function (x) { return x + '=' + encodeURIComponent(qq[x]); }).join('&'); return '<a class="chip' + ((r.q[k] || '') === v ? ' on' : '') + '" href="#/services' + (s ? '?' + s : '') + '">' + l + '</a>'; }
    var html = '<div class="toolbar"><input type="search" placeholder="Search services or customers" value="' + esc(r.q.q || '') + '" data-search="services" aria-label="Search services"><div class="chips">' + chip('layer', '', 'All layers') + chip('layer', 'DWDM', 'DWDM') + chip('layer', 'CWDM', 'CWDM') + chip('layer', 'DARK', 'Dark fibre') + '</div><div class="chips">' + chip('status', '', 'Any status') + chip('status', 'up', 'In service') + chip('status', 'protect', 'On protection') + chip('status', 'down', 'Down') + chip('status', 'planned', 'Planned') + '</div><span class="grow"></span><button class="btn" data-act="exportServices">Export CSV</button><a class="btn primary" href="#/provision">+ New service</a></div>';
    html += '<div class="card">' + svcTable(rows) + '</div>';
    return { title: 'Services & routes', html: html };
  };
  function pathBlock(svc, p, label, cand) {
    if (!p) return '';
    var hops = [], cur = svc.a;
    var pieces = ['<span class="hop site">' + esc(siteName(svc.a)) + '</span>'];
    p.hops.forEach(function (h) {
      var bad, name, href, next;
      if (svc.layer === 'DARK') { var c = N.cable(S, h); bad = !N.cableUp(c); name = c.code + (p.pairs && p.pairs[h] ? ' F' + p.pairs[h].join('/') : ''); href = '#/cable/' + h; next = N.otherEnd(c, cur); }
      else { var w = N.system(S, h); bad = !N.systemUp(S, w); name = w.name; href = '#/wdm/' + h; next = w.a === cur ? w.b : w.a; }
      pieces.push('<span class="arr">→</span><a class="hop' + (bad ? ' bad' : '') + '" href="' + href + '">' + esc(name) + (bad ? ' ✕' : '') + '</a><span class="arr">→</span><span class="hop site">' + esc(siteName(next)) + '</span>');
      cur = next; hops.push(h);
    });
    var up = cand ? true : N.pathUp(S, svc, p);
    return '<div class="mt"><div class="card-head" style="margin-bottom:4px"><div class="grow"><b>' + label + ' path</b> <span class="muted">· ' + km(p.km) + (p.ch ? ' · ' + esc(chLabel(p.ch)) : '') + ' · ' + svcCables(svc, p).length + ' cable sections</span></div>' + (cand ? '' : stat(up ? 'up' : 'down')) + '</div><div class="path">' + pieces.join('') + '</div></div>';
  }
  function budgetTable(svc, p, label) {
    var b = N.budget(S, svc, p);
    if (!b) return '';
    if (!b.optic) return '<p class="note">' + label + ': choose an optic to check the link budget.</p>';
    var ms = N.settings(S).marginReq;
    return '<h3 style="font-size:13px;margin:14px 0 4px">' + label + ' · ' + esc(b.optic.name) + ' ' + verdict(b.verdict) + '</h3><p class="note">Tx ' + b.optic.tx + ' dBm, Rx sensitivity ' + b.optic.sens + ' dBm → power budget ' + (b.optic.tx - b.optic.sens).toFixed(1) + ' dB; required margin ' + ms + ' dB' + (b.optic.cd ? '; CD tolerance ' + b.optic.cd + ' ps/nm' : '') + '.</p><div class="tbl-wrap"><table class="bud"><thead><tr><th>Optical section</th><th class="num">km</th><th class="num">Fibre</th><th class="num">Splice+conn</th><th class="num">Mux</th><th class="num">Ageing</th><th class="num">Amp gain</th><th class="num">Loss</th><th class="num">Margin</th><th class="num">CD ps/nm</th><th>Result</th></tr></thead><tbody>' +
      b.segs.map(function (s) { return '<tr><td>' + esc(s.name) + '</td><td class="num">' + s.km + '</td><td class="num">' + s.fiber + '</td><td class="num">' + (s.splice + s.conn).toFixed(2) + '</td><td class="num">' + s.mux + '</td><td class="num">' + s.aging + '</td><td class="num">' + (s.gain ? '−' + s.gain : '0') + '</td><td class="num"><b>' + s.loss + '</b></td><td class="num"><b>' + s.margin + '</b></td><td class="num"' + (s.cdOk ? '' : ' style="color:var(--crit)"') + '>' + s.cd + '</td><td>' + verdict(s.verdict) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  PAGES.service = function (r) {
    var s = N.service(S, r.id);
    if (!s) return { title: 'Service not found', html: '<div class="empty">This service does not exist. <a href="#/services">Back to services</a></div>' };
    var st = N.svcStatus(S, s), op = N.optic(s.optic);
    var html = '<div class="toolbar"><a class="btn sm" href="#/services">&larr; Services</a><span class="grow"></span>' + (s.admin === 'planned' ? '<button class="btn primary" data-act="activate" data-id="' + esc(s.id) + '">Activate</button>' : '') + '<button class="btn" data-act="reroute" data-id="' + esc(s.id) + '">Re-route</button><a class="btn" href="#/map?svc=' + esc(s.id) + '">Show on map</a><button class="btn" data-act="svcForm" data-id="' + esc(s.id) + '">Edit</button><button class="btn danger" data-act="svcDel" data-id="' + esc(s.id) + '">Delete</button></div>';
    if (st === 'down') html += '<div class="alert err"><b>Service down.</b> ' + (s.prot ? 'Both working and protection paths are broken.' : 'The working path is broken and there is no protection.') + ' Repair the cut cable, or use <b>Re-route</b> to move it onto a path that is up now.</div>';
    else if (st === 'protect') html += '<div class="alert warn"><b>Running on protection.</b> The working path is broken; traffic switched to the protection path. It reverts when the working path is repaired.</div>';
    else if (s.wantProt) html += '<div class="alert warn">This service was ordered with 1+1 protection, but no diverse path was free at the last re-route. Re-route again when capacity is available.</div>';
    html += '<div class="grid g21"><div class="card"><h2>' + esc(s.name) + '</h2><p class="sub">' + lay(s.layer) + ' ' + stat(st) + '</p><dl class="kv"><dt>Service ID</dt><dd class="mono">' + esc(s.id) + '</dd><dt>Customer</dt><dd>' + esc(s.customer || '—') + '</dd><dt>Endpoints</dt><dd><a href="#/site/' + esc(s.a) + '">' + esc(siteName(s.a)) + '</a> – <a href="#/site/' + esc(s.b) + '">' + esc(siteName(s.b)) + '</a></dd><dt>Rate</dt><dd>' + esc(s.rate || '—') + '</dd><dt>Optic</dt><dd>' + esc(op ? op.name : '—') + '</dd>' + (s.layer !== 'DARK' ? '<dt>Wavelength</dt><dd>' + esc(chLabel(s.work.ch)) + (s.prot && s.prot.ch !== s.work.ch ? ' (protection ' + esc(chLabel(s.prot.ch)) + ')' : '') + '</dd>' : '') + '<dt>Protection</dt><dd>' + (s.prot ? '1+1, cable and SRLG diverse' : 'None') + '</dd><dt>Created</dt><dd>' + esc(day(s.created)) + '</dd><dt>Notes</dt><dd>' + (esc(s.notes) || '<span class="muted">—</span>') + '</dd></dl>' +
      pathBlock(s, s.work, 'Working') + pathBlock(s, s.prot, 'Protection') + '</div>';
    html += '<div class="card">' + mapLegend('fill', true) + mapSvg({ mode: 'fill', hl: pathHl(s), labels: false, h: 520 }) + '</div></div>';
    html += '<div class="card mt"><h2>Link budget</h2><p class="sub">Per optical section. For wavelengths each WDM line system is one section, terminated by its mux/demux and amplifiers.</p>' + budgetTable(s, s.work, 'Working path') + (s.prot ? budgetTable(s, s.prot, 'Protection path') : '') + '</div>';
    return { title: s.name, html: html };
  };

  // ---------- Route planner ----------
  var prov = { layer: 'DWDM', protection: '1+1', admin: 'active' }, provRes = null;
  PAGES.provision = function (r) {
    if (r.q.layer || r.q.a) { prov.layer = r.q.layer || prov.layer; prov.a = r.q.a || prov.a; prov.b = r.q.b || prov.b; provRes = null; history.replaceState(null, '', '#/provision'); }
    var layerOptics = N.OPTICS.filter(function (o) { return o.layers.indexOf(prov.layer) >= 0; });
    if (!layerOptics.some(function (o) { return o.id === prov.optic; })) prov.optic = { DWDM: '100G-COH', CWDM: '10G-CWDM', DARK: '10G-ZR' }[prov.layer] || (layerOptics[0] ? layerOptics[0].id : '');
    var chOpts = [['', 'Auto (shortest path, first fit)']];
    if (prov.layer !== 'DARK') {
      var keys = {}; S.wdm.forEach(function (w) { if (w.tech === prov.layer) N.grid(w.grid).forEach(function (c) { keys[c.key] = c; }); });
      Object.keys(keys).map(function (k) { return keys[k]; }).sort(function (a, b) { return a.thz - b.thz; }).forEach(function (c) { chOpts.push([c.key, chLabel(c.key)]); });
    }
    function f(label, ctl) { return '<div class="field"><label>' + label + '</label>' + ctl + '</div>'; }
    var html = '<div class="card"><h2>Plan a service route</h2><p class="sub">Computes the shortest available path on the live network (cut cables excluded), allocates strands or a continuous wavelength, and finds a cable- and SRLG-diverse protection path.</p>' +
      '<div class="steps">' +
      f('Service name', '<input type="text" data-p="name" value="' + esc(prov.name || '') + '" placeholder="e.g. Core IP KUL-JHB 100G #2">') +
      f('Customer', '<input type="text" data-p="customer" value="' + esc(prov.customer || '') + '">') + '</div><div class="steps mt">' +
      f('A end', '<select data-p="a">' + siteOpts(prov.a, 'Choose site') + '</select>') +
      f('Z end', '<select data-p="b">' + siteOpts(prov.b, 'Choose site') + '</select>') +
      f('Layer', '<select data-p="layer">' + opts([['DWDM', 'DWDM wavelength'], ['CWDM', 'CWDM wavelength'], ['DARK', 'Dark fibre (strand pair)']], prov.layer) + '</select>') +
      f('Protection', '<select data-p="protection">' + opts([['1+1', '1+1 diverse'], ['none', 'Unprotected']], prov.protection) + '</select>') + '</div><div class="steps mt">' +
      f('Optic', '<select data-p="optic">' + opts(layerOptics.map(function (o) { return [o.id, o.name]; }), prov.optic) + '</select>') +
      (prov.layer !== 'DARK' ? f('Wavelength', '<select data-p="ch">' + opts(chOpts, prov.ch || '') + '</select>') : '') +
      f('Admin state', '<select data-p="admin">' + opts([['active', 'Activate now'], ['planned', 'Planned (reserve resources)']], prov.admin) + '</select>') + '</div>' +
      '<div class="dlg-actions" style="justify-content:flex-start"><button class="btn primary" data-act="plan">Compute route</button>' + (provRes && provRes.ok ? '<button class="btn primary" data-act="create">Create service</button>' : '') + '<button class="btn" data-act="planReset">Clear</button></div></div>';
    if (provRes) {
      if (!provRes.ok) html += '<div class="alert err">' + esc(provRes.error) + '</div>';
      else {
        var tmp = { a: prov.a, b: prov.b, layer: prov.layer, optic: prov.optic };
        if (provRes.warning) html += '<div class="alert warn">' + esc(provRes.warning) + '</div>';
        var bw = N.budget(S, tmp, provRes.work), bp = provRes.prot ? N.budget(S, tmp, provRes.prot) : null;
        html += '<div class="grid g21 mt"><div class="card"><h2>Proposed route</h2><p class="sub">' + lay(prov.layer) + ' working ' + verdict(bw.verdict) + (bp ? ' · protection ' + verdict(bp.verdict) : '') + '</p>' + pathBlock(tmp, provRes.work, 'Working', true) + (provRes.prot ? pathBlock(tmp, provRes.prot, 'Protection', true) : '') + budgetTable(tmp, provRes.work, 'Working path') + (provRes.prot ? budgetTable(tmp, provRes.prot, 'Protection path') : '') + '</div>';
        html += '<div class="card">' + mapLegend('fill', true) + mapSvg({ mode: 'fill', labels: false, h: 520, hl: { work: svcCables(tmp, provRes.work), prot: provRes.prot ? svcCables(tmp, provRes.prot) : [], nodes: null } }) + '</div></div>';
      }
    }
    return { title: 'Route planner', html: html };
  };

  // ---------- Faults ----------
  PAGES.faults = function (r) {
    var sel = r.q.cable || '', imp = sel ? N.impactOfCables(S, [sel]) : null, cutList = S.cables.filter(function (c) { return c.status !== 'up' && c.status; });
    var html = '<div class="grid g2"><div class="card"><h2>Active alarms</h2><p class="sub">Raised from cable state, WDM line state, service paths, link budgets and fill levels</p>' +
      (X.alarms.length ? '<div class="tbl-wrap"><table><thead><tr><th>Severity</th><th>Alarm</th><th>Since</th></tr></thead><tbody>' + X.alarms.map(function (a) { return '<tr class="click" data-href="' + a.href + '"><td>' + sev(a.sev) + '</td><td>' + esc(a.text) + '</td><td class="muted nowrap">' + esc(dt(a.since)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">No active alarms.</div>') +
      '<div class="toolbar mt"><span class="grow"></span><button class="btn" data-act="exportAlarms">Export CSV</button></div></div>';
    html += '<div class="grid" style="align-content:start"><div class="card"><h2>Fibre cut impact analysis</h2><p class="sub">See what a cut on a cable would take down before it happens, or report a real cut.</p><div class="toolbar"><select data-chg="impact" aria-label="Cable to analyse"><option value="">Choose a cable…</option>' + opts(S.cables.map(function (c) { return [c.id, c.code + ' (' + siteName(c.a) + '–' + siteName(c.b) + ')' + (c.status === 'cut' ? ' · CUT' : '')]; }), sel) + '</select></div>';
    if (imp) {
      var c = N.cable(S, sel), dn = imp.services.filter(function (x) { return x.effect === 'down'; }).length, sw = imp.services.filter(function (x) { return x.effect === 'switch'; }).length, un = imp.services.filter(function (x) { return x.effect === 'unprotected'; }).length;
      if (c.status === 'cut') html += '<div class="alert err">This cable is already cut. Its impact is in the alarms list.</div>';
      else html += '<div class="alert ' + (dn ? 'err' : sw || un ? 'warn' : 'ok') + '">A cut on <b>' + esc(c.code) + '</b> takes down <b>' + imp.systems.length + '</b> WDM system(s): <b>' + dn + '</b> service(s) go down, <b>' + sw + '</b> switch to protection and <b>' + un + '</b> lose their protection.</div>' +
        (imp.systems.length ? '<p class="note">Systems: ' + imp.systems.map(function (w) { return '<a href="#/wdm/' + esc(w.id) + '">' + esc(w.name) + '</a>'; }).join(', ') + '</p>' : '') +
        (imp.services.length ? '<table><tbody>' + imp.services.map(function (x) { return '<tr class="click" data-href="#/service/' + esc(x.svc.id) + '"><td>' + esc(x.svc.name) + '</td><td>' + lay(x.svc.layer) + '</td><td>' + (x.effect === 'down' ? sev('critical') + ' Down' : x.effect === 'switch' ? sev('major') + ' Switches' : sev('warning') + ' Unprotected') + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
        '<div class="dlg-actions"><button class="btn danger" data-act="cut" data-id="' + esc(c.id) + '">Report cut on ' + esc(c.code) + '</button></div>';
    }
    html += '</div><div class="card"><h2>Cables out of service</h2>' + (cutList.length ? '<table><tbody>' + cutList.map(function (c) { return '<tr><td class="mono"><a href="#/cable/' + esc(c.id) + '">' + esc(c.code) + '</a></td><td>' + stat(c.status) + '</td><td class="muted nowrap">' + esc(dt(c.cutAt)) + '</td><td class="right"><button class="btn sm" data-act="restore" data-id="' + esc(c.id) + '">Restore</button></td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">All cables in service.</div>') + '</div></div></div>';
    html += '<div class="card mt"><h2>Event log</h2><div class="log">' + logRows(200) + '</div></div>';
    return { title: 'Faults & alarms', html: html };
  };

  // ---------- Data & settings ----------
  PAGES.data = function () {
    var st = N.settings(S), bytes = JSON.stringify(S).length;
    var html = '<div class="grid g2"><div class="card"><h2>Data</h2><p class="sub">Everything is stored in this browser only (' + (bytes / 1024).toFixed(0) + ' KB). Export a JSON backup to move it or share it with a colleague.</p>' +
      '<div class="toolbar"><button class="btn primary" data-act="exportJson">Export JSON backup</button><label class="btn">Import JSON<input type="file" accept=".json,application/json" data-chg="importJson" hidden></label></div>' +
      '<div class="toolbar"><button class="btn" data-act="exportCables">Cables CSV</button><button class="btn" data-act="exportServices">Services CSV</button><button class="btn" data-act="exportChannels" data-tech="DWDM">DWDM plan CSV</button><button class="btn" data-act="exportChannels" data-tech="CWDM">CWDM plan CSV</button><button class="btn" data-act="exportSites">Sites CSV</button></div>' +
      '<h3 style="font-size:13px;margin:18px 0 6px">Start over</h3><div class="toolbar"><button class="btn" data-act="resetSample">Load sample network</button><button class="btn danger" data-act="resetEmpty">Start an empty network</button></div><p class="note">The sample network is fictional and only for trying the app. Both actions replace the data in this browser; export a backup first.</p></div>';
    html += '<div class="card"><h2>Engineering rules</h2><p class="sub">Used by every link budget and alarm</p>' +
      [['spliceLoss', 'Loss per fusion splice (dB)', 0.01], ['connLoss', 'Loss per connector (dB)', 0.05], ['agingDb', 'Ageing / repair margin per section (dB)', 0.5], ['marginReq', 'Required power margin (dB)', 0.5], ['fillWarn', 'Fill warning threshold (%)', 5]].map(function (x) {
        return '<div class="form-row"><label for="set-' + x[0] + '">' + x[1] + '</label><input id="set-' + x[0] + '" type="number" step="' + x[2] + '" min="0" value="' + st[x[0]] + '" data-set="' + x[0] + '"></div>';
      }).join('') + '<div class="dlg-actions"><button class="btn" data-act="setDefaults">Restore defaults</button><button class="btn primary" data-act="saveSettings">Save rules</button></div></div></div>';
    html += '<div class="card mt"><h2>Optics catalogue</h2><p class="sub">Typical worst-case planning values. Check the module datasheet before you commit a design.</p><div class="tbl-wrap"><table><thead><tr><th>Optic</th><th>Layer</th><th>Rate</th><th class="num">Tx min (dBm)</th><th class="num">Rx sens (dBm)</th><th class="num">Budget (dB)</th><th class="num">CD tolerance (ps/nm)</th></tr></thead><tbody>' +
      N.OPTICS.map(function (o) { return '<tr><td>' + esc(o.name) + '</td><td>' + o.layers.map(lay).join(' ') + '</td><td>' + o.rate + '</td><td class="num">' + o.tx + '</td><td class="num">' + o.sens + '</td><td class="num">' + (o.tx - o.sens).toFixed(1) + '</td><td class="num">' + (o.cd || '—') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    html += '<div class="card mt"><h2>Fibre types</h2><div class="tbl-wrap"><table><thead><tr><th>ITU-T type</th><th class="num">Attenuation 1550 (dB/km)</th><th class="num">Attenuation 1310 (dB/km)</th><th class="num">Dispersion 1550 (ps/nm·km)</th></tr></thead><tbody>' +
      Object.keys(N.FIBER_TYPES).map(function (k) { var t = N.FIBER_TYPES[k]; return '<tr><td>' + k + '</td><td class="num">' + t.att + '</td><td class="num">' + t.att1310 + '</td><td class="num">' + t.cd + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    return { title: 'Data & settings', html: html };
  };

  // ---------- Forms ----------
  function form(title, fields, vals, onSave, note) {
    dlg.innerHTML = '<h3 id="dlgTitle">' + esc(title) + '</h3>' + (note ? '<p class="note">' + note + '</p>' : '') + '<div class="dlg-grid">' + fields.map(function (f) {
      var v = vals[f.k] === undefined || vals[f.k] === null ? (f.d === undefined ? '' : f.d) : vals[f.k], id = 'f-' + f.k, ctl;
      if (f.t === 'select') ctl = '<select id="' + id + '" data-k="' + f.k + '">' + opts(f.o, v) + '</select>';
      else if (f.t === 'textarea') ctl = '<textarea id="' + id + '" data-k="' + f.k + '" rows="2">' + esc(v) + '</textarea>';
      else ctl = '<input id="' + id + '" data-k="' + f.k + '" type="' + (f.t || 'text') + '"' + (f.step ? ' step="' + f.step + '"' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + ' value="' + esc(v) + '">';
      return '<div class="field' + (f.full ? ' full' : '') + '"><label for="' + id + '">' + esc(f.l) + (f.req ? ' *' : '') + '</label>' + ctl + (f.hint ? '<span class="hint">' + esc(f.hint) + '</span>' : '') + '</div>';
    }).join('') + '</div><div id="dlgErr"></div><div class="dlg-actions"><button class="btn" data-dlg="cancel">Cancel</button><button class="btn primary" data-dlg="save">Save</button></div>';
    function submit() {
      var o = {};
      dlg.querySelectorAll('[data-k]').forEach(function (el) { o[el.dataset.k] = el.value.trim(); });
      var miss = fields.filter(function (f) { return f.req && !o[f.k]; });
      if (miss.length) { dlg.querySelector('#dlgErr').innerHTML = '<div class="alert err">Fill in: ' + esc(miss.map(function (f) { return f.l; }).join(', ')) + '</div>'; return; }
      var err = onSave(o);
      if (err) { dlg.querySelector('#dlgErr').innerHTML = '<div class="alert err">' + esc(err) + '</div>'; return; }
      dlg.close();
    }
    dlg.onclick = function (e) { var b = e.target.closest('[data-dlg]'); if (!b) return; if (b.dataset.dlg === 'save') submit(); else dlg.close(); };
    dlg.onkeydown = function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); submit(); } };
    dlg.showModal();
    var first = dlg.querySelector('input,select'); if (first) first.focus();
  }

  var A = {}; // actions
  A.siteForm = function (d) {
    var s = d.id ? N.site(S, d.id) : null;
    form(s ? 'Edit site ' + s.code : 'Add site', [
      { k: 'code', l: 'Site code', req: true, ph: 'e.g. KUL', hint: 'Short unique code shown on the map' }, { k: 'name', l: 'Name', req: true },
      { k: 'type', l: 'Type', t: 'select', o: SITE_TYPES, d: 'Regional POP' }, { k: 'address', l: 'Address' },
      { k: 'lat', l: 'Latitude', t: 'number', step: 'any', req: true }, { k: 'lon', l: 'Longitude', t: 'number', step: 'any', req: true },
      { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ], s || {}, function (v) {
      if (!isFinite(+v.lat) || Math.abs(+v.lat) > 90 || !isFinite(+v.lon) || Math.abs(+v.lon) > 180) return 'Latitude must be between -90 and 90, longitude between -180 and 180.';
      var code = v.code.toUpperCase();
      if (S.sites.some(function (x) { return x.code.toUpperCase() === code && x !== s; })) return 'Another site already uses code ' + code + '.';
      if (s) { Object.assign(s, { code: code, name: v.name, type: v.type, address: v.address, lat: +v.lat, lon: +v.lon, notes: v.notes }); commit('Site ' + code + ' updated'); }
      else { var id = code.replace(/[^A-Z0-9_-]/g, '') || N.nextId(S, 'SITE'); if (N.site(S, id)) id = N.nextId(S, 'SITE'); S.sites.push({ id: id, code: code, name: v.name, type: v.type, address: v.address, lat: +v.lat, lon: +v.lon, notes: v.notes }); commit('Site ' + code + ' added'); location.hash = '#/site/' + id; }
    });
  };
  A.siteDel = function (d) {
    var s = N.site(S, d.id), n = S.cables.filter(function (c) { return c.a === s.id || c.b === s.id; }).length;
    if (n) return toast('Remove the ' + n + ' cable(s) at ' + s.code + ' first.');
    if (!confirm('Delete site ' + s.code + '?')) return;
    S.sites = S.sites.filter(function (x) { return x !== s; }); commit('Site ' + s.code + ' deleted', 'warning'); location.hash = '#/sites';
  };
  A.cableForm = function (d) {
    var c = d.id ? N.cable(S, d.id) : null, sitesO = S.sites.map(function (s) { return [s.id, s.code + ' · ' + s.name]; });
    var usedMax = 0; if (c) { var u = X.use[c.id]; for (var i = 1; i < u.length; i++) if (u[i] && u[i].kind !== 'reserved' && u[i].kind !== 'faulty') usedMax = i; }
    form(c ? 'Edit cable ' + c.code : 'Add fibre cable', [
      { k: 'code', l: 'Cable code', req: true, ph: 'e.g. FC-KUL-CYB-02' }, { k: 'status', l: 'Status', t: 'select', o: [['up', 'In service'], ['maint', 'Maintenance'], ['cut', 'Cut']], d: 'up' },
      { k: 'a', l: 'A end', t: 'select', o: sitesO, req: true }, { k: 'b', l: 'B end', t: 'select', o: sitesO, req: true },
      { k: 'lengthKm', l: 'Route length (km)', t: 'number', step: '0.1', req: true }, { k: 'fibers', l: 'Strand count', t: 'select', o: ['12', '24', '48', '72', '96', '144', '192', '288'], d: '48' },
      { k: 'fiberType', l: 'Fibre type', t: 'select', o: Object.keys(N.FIBER_TYPES), d: 'G.652.D' }, { k: 'install', l: 'Installation', t: 'select', o: ['Underground', 'Aerial', 'Submarine', 'Building riser', 'Leased (IRU)'], d: 'Underground' },
      { k: 'att', l: 'Measured attenuation @1550 (dB/km)', t: 'number', step: '0.01', hint: 'Blank = fibre type default' }, { k: 'splices', l: 'Splice count', t: 'number', step: '1', hint: 'Blank = one every 4 km' },
      { k: 'srlg', l: 'Shared-risk groups (SRLG)', ph: 'e.g. DUCT-N1, BRIDGE-12', hint: 'Cables sharing a group are never used as each other\'s protection' }, { k: 'owner', l: 'Owner', d: 'Own build' },
      { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ], c ? Object.assign({}, c, { fibers: String(c.fibers) }) : {}, function (v) {
      if (v.a === v.b) return 'A and B end must be different sites.';
      if (!(+v.lengthKm > 0)) return 'Length must be more than 0 km.';
      if (c && +v.fibers < usedMax) return 'Strand ' + usedMax + ' is in use; the cable cannot have fewer strands than that.';
      var used = c && (S.wdm.some(function (w) { return w.cables.indexOf(c.id) >= 0; }) || S.services.some(function (s) { return s.layer === 'DARK' && svcCables(s, s.work).concat(svcCables(s, s.prot)).indexOf(c.id) >= 0; }));
      if (used && ((v.a !== c.a || v.b !== c.b) && !(v.a === c.b && v.b === c.a))) return 'This cable carries traffic; its end sites cannot change.';
      var o = { code: v.code, a: v.a, b: v.b, lengthKm: +v.lengthKm, fibers: +v.fibers, fiberType: v.fiberType, install: v.install, att: v.att, splices: v.splices, srlg: v.srlg, owner: v.owner, notes: v.notes };
      if (c) {
        if (v.status !== c.status) { o.status = v.status; o.cutAt = v.status === 'up' ? '' : new Date().toISOString(); }
        Object.assign(c, o); commit('Cable ' + c.code + ' updated');
      } else {
        o.id = N.nextId(S, 'FC'); o.status = v.status; o.cutAt = v.status === 'up' ? '' : new Date().toISOString();
        S.cables.push(o); commit('Cable ' + o.code + ' added (' + siteName(o.a) + '–' + siteName(o.b) + ', ' + o.lengthKm + ' km, ' + o.fibers + 'F)'); location.hash = '#/cable/' + o.id;
      }
    });
  };
  A.cableDel = function (d) {
    var c = N.cable(S, d.id);
    if (S.wdm.some(function (w) { return w.cables.indexOf(c.id) >= 0; }) || S.services.some(function (s) { return s.layer === 'DARK' && svcCables(s, s.work).concat(svcCables(s, s.prot)).indexOf(c.id) >= 0; })) return toast('This cable carries WDM systems or dark fibre services. Move or delete them first.');
    if (!confirm('Delete cable ' + c.code + '?')) return;
    S.cables = S.cables.filter(function (x) { return x !== c; }); if (S.marks) delete S.marks[c.id];
    commit('Cable ' + c.code + ' deleted', 'warning'); location.hash = '#/cables';
  };
  function setCable(id, status) {
    var c = N.cable(S, id), imp = status === 'cut' ? N.impactOfCables(S, [id]) : null, prev = c.status;
    c.status = status; c.cutAt = status === 'up' ? '' : new Date().toISOString();
    if (status === 'cut') {
      var dn = imp.services.filter(function (x) { return x.effect === 'down'; }), sw = imp.services.filter(function (x) { return x.effect === 'switch'; });
      log('FIBRE CUT on ' + c.code + ' (' + siteName(c.a) + '–' + siteName(c.b) + '): ' + imp.systems.length + ' WDM system(s) lost, ' + dn.length + ' service(s) down, ' + sw.length + ' switched to protection', 'critical');
      sw.forEach(function (x) { log('Protection switch: ' + x.svc.name + ' now on protection path', 'major'); });
      dn.forEach(function (x) { log('Service down: ' + x.svc.name, 'critical'); });
    } else if (status === 'maint') log('Maintenance started on ' + c.code, 'warning');
    else log((prev === 'cut' ? 'Cable repaired: ' : 'Maintenance ended: ') + c.code + ' back in service; protected services revert to working path');
    save(); render();
  }
  A.cut = function (d) { var c = N.cable(S, d.id); if (confirm('Report a fibre cut on ' + c.code + '? Everything routed over it goes down or switches to protection.')) setCable(d.id, 'cut'); };
  A.maint = function (d) { setCable(d.id, 'maint'); };
  A.restore = function (d) { setCable(d.id, 'up'); };
  A.strand = function (d, el) {
    if (el.dataset.go) { location.hash = el.dataset.go; return; }
    S.marks = S.marks || {}; var m = S.marks[d.id] = S.marks[d.id] || {}, cur = m[d.n] || '';
    var next = cur === '' ? 'reserved' : cur === 'reserved' ? 'faulty' : '';
    if (next) m[d.n] = next; else delete m[d.n];
    commit('Strand ' + d.n + ' on ' + cableCode(d.id) + ' marked ' + (next || 'free'));
  };
  A.wdmForm = function (d) {
    var w = d.id ? N.system(S, d.id) : null, sitesO = S.sites.map(function (s) { return [s.id, s.code + ' · ' + s.name]; });
    if (w) {
      form('Edit ' + w.name, [{ k: 'name', l: 'Name', req: true }, { k: 'vendor', l: 'Equipment' }, { k: 'muxIL', l: 'Mux + demux insertion loss (dB)', t: 'number', step: '0.1' }, { k: 'ampGain', l: 'Amplifier gain (dB)', t: 'number', step: '0.5', hint: 'Total booster + in-line + pre-amp gain' }, { k: 'dcm', l: 'Dispersion compensation (ps/nm)', t: 'number', step: '100' }, { k: 'notes', l: 'Notes', t: 'textarea', full: true }], w, function (v) {
        Object.assign(w, { name: v.name, vendor: v.vendor, muxIL: +v.muxIL || 0, ampGain: +v.ampGain || 0, dcm: +v.dcm || 0, notes: v.notes }); commit('Line system ' + w.name + ' updated');
      });
      return;
    }
    form('Add DWDM / CWDM line system', [
      { k: 'name', l: 'Name', req: true, ph: 'e.g. DW KUL-JHB' }, { k: 'grid', l: 'Technology and grid', t: 'select', o: Object.keys(N.GRIDS).map(function (k) { return [k, N.GRIDS[k].label]; }), d: 'DWDM-96' },
      { k: 'a', l: 'Terminal A', t: 'select', o: sitesO, req: true }, { k: 'b', l: 'Terminal B', t: 'select', o: sitesO, req: true },
      { k: 'via', l: 'Route via sites (optional)', ph: 'e.g. SRB, MKA', hint: 'Codes in order; blank = shortest path with free strands', full: true },
      { k: 'muxIL', l: 'Mux + demux insertion loss (dB)', t: 'number', step: '0.1', hint: 'Blank = 6 dB DWDM, 3 dB CWDM' }, { k: 'ampGain', l: 'Amplifier gain (dB)', ph: 'auto', hint: '"auto" sizes EDFAs to leave ' + N.AUTO_RESIDUAL + ' dB; 0 for passive' },
      { k: 'dcm', l: 'Dispersion compensation (ps/nm)', ph: '0', hint: '"auto" compensates ~90% (for 10G NRZ)' }, { k: 'vendor', l: 'Equipment' }
    ], {}, function (v) {
      if (v.a === v.b) return 'Terminals must be different sites.';
      var via = v.via ? v.via.split(/[,;\s]+/).filter(Boolean).map(function (code) { var s = S.sites.filter(function (x) { return x.code.toUpperCase() === code.toUpperCase(); })[0]; return s ? s.id : '?' + code; }) : [];
      var bad = via.filter(function (x) { return x[0] === '?'; }); if (bad.length) return 'Unknown site code: ' + bad.join(', ').replace(/\?/g, '');
      var tech = N.GRIDS[v.grid].tech, gain = v.ampGain === '' ? (tech === 'DWDM' ? 'auto' : 0) : v.ampGain;
      var r = N.createSystem(S, { name: v.name, tech: tech, grid: v.grid, a: v.a, b: v.b, via: via, muxIL: v.muxIL, ampGain: gain === 'auto' ? 'auto' : +gain, dcm: v.dcm === 'auto' ? 'auto' : +v.dcm || 0, vendor: v.vendor });
      if (!r.ok) return r.error;
      commit(tech + ' line system ' + r.sys.name + ' created over ' + r.sys.cables.length + ' cable(s)'); location.hash = '#/wdm/' + r.sys.id;
    });
  };
  A.wdmDel = function (d) {
    var w = N.system(S, d.id);
    var n = S.services.filter(function (s) { return s.layer === w.tech && ((s.work && s.work.hops.indexOf(w.id) >= 0) || (s.prot && s.prot.hops.indexOf(w.id) >= 0)); }).length;
    if (n) return toast(n + ' wavelength service(s) use this system. Re-route or delete them first.');
    if (!confirm('Delete ' + w.name + ' and free its strands?')) return;
    S.wdm = S.wdm.filter(function (x) { return x !== w; }); commit('Line system ' + w.name + ' deleted; strands freed', 'warning'); location.hash = '#/wdm';
  };
  A.chRes = function (d) {
    var w = N.system(S, d.id); w.reserved = w.reserved || [];
    var i = w.reserved.indexOf(d.k);
    if (i >= 0) w.reserved.splice(i, 1); else w.reserved.push(d.k);
    commit(chLabel(d.k) + ' on ' + w.name + (i >= 0 ? ' released' : ' reserved'));
  };
  A.svcForm = function (d) {
    var s = N.service(S, d.id);
    form('Edit ' + s.name, [{ k: 'name', l: 'Name', req: true }, { k: 'customer', l: 'Customer' }, { k: 'rate', l: 'Rate', t: 'select', o: ['1G', '10G', '25G', '100G', '200G', '400G', '800G'] }, { k: 'optic', l: 'Optic', t: 'select', o: [['', 'None']].concat(N.OPTICS.filter(function (o) { return o.layers.indexOf(s.layer) >= 0; }).map(function (o) { return [o.id, o.name]; })) }, { k: 'notes', l: 'Notes', t: 'textarea', full: true }], s, function (v) {
      Object.assign(s, v); commit('Service ' + s.name + ' updated');
    }, 'To change endpoints or layer, create a new service and delete this one; to change the path, use Re-route.');
  };
  A.svcDel = function (d) {
    var s = N.service(S, d.id);
    if (!confirm('Delete ' + s.name + ' and release its ' + (s.layer === 'DARK' ? 'strands' : 'wavelengths') + '?')) return;
    S.services = S.services.filter(function (x) { return x !== s; }); commit('Service ' + s.name + ' deleted; resources released', 'warning'); location.hash = '#/services';
  };
  A.activate = function (d) { var s = N.service(S, d.id); s.admin = 'active'; commit('Service ' + s.name + ' activated'); };
  A.reroute = function (d) {
    var s = N.service(S, d.id), before = JSON.stringify([s.work, s.prot]), r = N.reroute(S, d.id);
    if (!r.ok) return toast('Re-route failed: ' + r.error);
    if (JSON.stringify([s.work, s.prot]) === before) { toast('Already on the best available path.'); return; }
    commit('Service ' + s.name + ' re-routed: working ' + km(s.work.km) + (s.prot ? ', protection ' + km(s.prot.km) : ', no protection available'), 'major');
    toast('Re-routed.');
  };
  A.mapMode = function (d) { mapState.mode = d.v; render(); };
  A.plan = function () {
    readProv();
    provRes = N.plan(S, { a: prov.a, b: prov.b, layer: prov.layer, protection: prov.protection, ch: prov.ch || null });
    render();
  };
  A.create = function () {
    readProv();
    var p = N.plan(S, { a: prov.a, b: prov.b, layer: prov.layer, protection: prov.protection, ch: prov.ch || null });
    if (!p.ok) { provRes = p; render(); return; }
    var op = N.optic(prov.optic);
    var r = N.createService(S, { name: prov.name, customer: prov.customer, a: prov.a, b: prov.b, layer: prov.layer, rate: op ? op.rate : '', optic: prov.optic, protection: prov.protection, admin: prov.admin }, p);
    if (!r.ok) return toast(r.error);
    if (prov.protection === '1+1' && !r.svc.prot) r.svc.wantProt = true;
    log('Service ' + r.svc.name + ' ' + (prov.admin === 'planned' ? 'planned' : 'provisioned') + ': ' + siteName(r.svc.a) + '–' + siteName(r.svc.b) + ' ' + prov.layer + (r.svc.work.ch ? ' ' + chLabel(r.svc.work.ch) : '') + (r.svc.prot ? ', 1+1 protected' : ''));
    save(); provRes = null; prov = { layer: prov.layer, protection: prov.protection, admin: 'active' };
    location.hash = '#/service/' + r.svc.id;
  };
  A.planReset = function () { prov = { layer: 'DWDM', protection: '1+1', admin: 'active' }; provRes = null; render(); };
  function readProv() { main.querySelectorAll('[data-p]').forEach(function (el) { prov[el.dataset.p] = el.value; }); }

  A.exportJson = function () { download('fibernms-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(S, null, 1), 'application/json'); };
  A.exportCables = function () {
    download('fibernms-cables.csv', csv([['id', 'code', 'a', 'b', 'length_km', 'fibers', 'fiber_type', 'install', 'srlg', 'status', 'strands_used', 'fill_pct', 'loss_1550_db']].concat(S.cables.map(function (c) { var f = N.cableFill(S, c, X.use), sg = N.segment(S, [c.id], { nm: 1550 }); return [c.id, c.code, siteName(c.a), siteName(c.b), c.lengthKm, c.fibers, c.fiberType, c.install, c.srlg, c.status, f.used, f.pct, (sg.loss - sg.aging).toFixed(2)]; }))), 'text/csv');
  };
  A.exportSites = function () { download('fibernms-sites.csv', csv([['id', 'code', 'name', 'type', 'lat', 'lon', 'address']].concat(S.sites.map(function (s) { return [s.id, s.code, s.name, s.type, s.lat, s.lon, s.address]; }))), 'text/csv'); };
  A.exportServices = function () {
    download('fibernms-services.csv', csv([['id', 'name', 'customer', 'a', 'z', 'layer', 'rate', 'optic', 'status', 'protection', 'channel', 'work_km', 'work_route', 'prot_km', 'prot_route', 'budget']].concat(S.services.map(function (s) {
      var st = N.svcStatus(S, s), b = s.optic ? N.budget(S, s, s.work) : null;
      function rt(p) { return p ? p.hops.map(function (h) { return s.layer === 'DARK' ? cableCode(h) : sysName(h); }).join(' > ') : ''; }
      return [s.id, s.name, s.customer, siteName(s.a), siteName(s.b), s.layer, s.rate, s.optic, st, s.prot ? '1+1' : 'none', s.work.ch ? chLabel(s.work.ch) : '', s.work.km, rt(s.work), s.prot ? s.prot.km : '', rt(s.prot), b ? b.verdict : ''];
    }))), 'text/csv');
  };
  A.exportChannels = function (d) {
    var rows = [['system', 'tech', 'channel', 'thz', 'nm', 'state', 'service', 'role']];
    S.wdm.filter(function (w) { return w.tech === d.tech; }).forEach(function (w) {
      N.grid(w.grid).forEach(function (c) { var u = X.used[w.id][c.key]; rows.push([w.name, w.tech, c.label, c.thz, c.nm, u ? (u.reserved ? 'reserved' : 'lit') : 'free', u && !u.reserved ? u.label : '', u && u.role ? u.role : '']); });
    });
    download('fibernms-' + d.tech.toLowerCase() + '-plan.csv', csv(rows), 'text/csv');
  };
  A.exportAlarms = function () { download('fibernms-alarms.csv', csv([['severity', 'object', 'alarm', 'since']].concat(X.alarms.map(function (a) { return [a.sev, a.obj, a.text, a.since || '']; }))), 'text/csv'); };
  A.resetSample = function () { if (confirm('Replace the data in this browser with the sample network?')) { S = window.NMS_SEED(); save(); location.hash = '#/dashboard'; render(); toast('Sample network loaded.'); } };
  A.resetEmpty = function () {
    if (!confirm('Delete all sites, cables, systems and services in this browser?')) return;
    S = { version: 1, sites: [], cables: [], wdm: [], services: [], marks: {}, log: [], seq: {}, settings: S.settings || {} };
    log('Started an empty network'); save(); location.hash = '#/sites'; render();
  };
  A.saveSettings = function () {
    S.settings = S.settings || {};
    main.querySelectorAll('[data-set]').forEach(function (el) { var v = parseFloat(el.value); if (isFinite(v) && v >= 0) S.settings[el.dataset.set] = v; });
    commit('Engineering rules updated'); toast('Rules saved.');
  };
  A.setDefaults = function () { S.settings = {}; commit('Engineering rules reset to defaults'); };

  // ---------- Events ----------
  main.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]');
    if (a) { e.preventDefault(); var fn = A[a.dataset.act]; if (fn) fn(a.dataset, a); return; }
    var h = e.target.closest('[data-href]');
    if (h && !e.target.closest('a,button,input,select,label')) location.hash = h.dataset.href;
  });
  main.addEventListener('change', function (e) {
    var el = e.target, k = el.dataset.chg;
    if (el.dataset.p) { readProv(); if (el.dataset.p === 'layer' || el.dataset.p === 'a' || el.dataset.p === 'b' || el.dataset.p === 'protection' || el.dataset.p === 'ch') { provRes = null; render(); } return; }
    if (k === 'mapSvc') location.hash = '#/map' + (el.value ? '?svc=' + encodeURIComponent(el.value) : '');
    else if (k === 'mapLabels') { mapState.labels = el.checked; render(); }
    else if (k === 'impact') location.hash = '#/faults' + (el.value ? '?cable=' + encodeURIComponent(el.value) : '');
    else if (k === 'importJson' && el.files[0]) {
      var rd = new FileReader();
      rd.onload = function () {
        var o; try { o = JSON.parse(rd.result); } catch (err) { return toast('That file is not valid JSON.'); }
        var errs = N.validate(o);
        if (errs.length) return toast('Import refused: ' + errs[0]);
        if (!confirm('Replace the data in this browser with ' + o.sites.length + ' sites, ' + o.cables.length + ' cables, ' + o.wdm.length + ' systems and ' + o.services.length + ' services from the file?')) return;
        o.marks = o.marks || {}; o.log = o.log || []; o.seq = o.seq || {}; o.settings = o.settings || {};
        S = o; log('Imported ' + el.files[0].name); save(); location.hash = '#/dashboard'; render(); toast('Imported.');
      };
      rd.readAsText(el.files[0]);
    }
  });
  var searchT;
  main.addEventListener('input', function (e) {
    var el = e.target; if (!el.dataset.search) return;
    clearTimeout(searchT);
    searchT = setTimeout(function () {
      var r = route(), q = Object.assign({}, r.q); if (el.value) q.q = el.value; else delete q.q;
      var s = Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
      history.replaceState(null, '', '#/' + el.dataset.search + (s ? '?' + s : ''));
      render();
      var ne = main.querySelector('[data-search]'); if (ne) { ne.focus(); ne.setSelectionRange(ne.value.length, ne.value.length); }
    }, 200);
  });
  // Map zoom (wheel, buttons) and pan (drag). Each map keeps its view until the page re-renders.
  function vb(svg) { return svg.getAttribute('viewBox').split(' ').map(Number); }
  function zoomAt(svg, f, cx, cy) {
    var v = vb(svg), full = svg.dataset.vb.split(' ').map(Number);
    var w = Math.min(full[2], Math.max(full[2] / 12, v[2] * f)), h = w * v[3] / v[2];
    var x = cx - (cx - v[0]) * (w / v[2]), y = cy - (cy - v[1]) * (h / v[3]);
    svg.setAttribute('viewBox', [x, y, w, h].map(function (n) { return n.toFixed(1); }).join(' '));
  }
  function svgPoint(svg, e) { var r = svg.getBoundingClientRect(), v = vb(svg); return [v[0] + (e.clientX - r.left) / r.width * v[2], v[1] + (e.clientY - r.top) / r.height * v[3]]; }
  main.addEventListener('wheel', function (e) {
    var svg = e.target.closest && e.target.closest('svg.map'); if (!svg) return;
    e.preventDefault(); var p = svgPoint(svg, e); zoomAt(svg, e.deltaY < 0 ? 0.8 : 1.25, p[0], p[1]);
  }, { passive: false });
  main.addEventListener('click', function (e) {
    var z = e.target.closest('[data-zoom]'); if (!z) return;
    var svg = z.closest('.mapwrap').querySelector('svg.map'), v = vb(svg);
    if (z.dataset.zoom === 'reset') svg.setAttribute('viewBox', svg.dataset.vb);
    else zoomAt(svg, z.dataset.zoom === 'in' ? 0.7 : 1.4, v[0] + v[2] / 2, v[1] + v[3] / 2);
  }, true);
  var drag = null;
  main.addEventListener('pointerdown', function (e) {
    var svg = e.target.closest && e.target.closest('svg.map'); if (!svg || e.button !== 0) return;
    drag = { svg: svg, x: e.clientX, y: e.clientY, v: vb(svg), moved: false };
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    drag.moved = true; drag.svg.classList.add('panning');
    var r = drag.svg.getBoundingClientRect(), v = drag.v;
    drag.svg.setAttribute('viewBox', [v[0] - dx / r.width * v[2], v[1] - dy / r.height * v[3], v[2], v[3]].map(function (n) { return n.toFixed(1); }).join(' '));
  });
  window.addEventListener('pointerup', function () {
    if (!drag) return;
    var d = drag; drag = null; d.svg.classList.remove('panning');
    if (d.moved) { var block = function (ev) { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', block, { capture: true, once: true }); setTimeout(function () { window.removeEventListener('click', block, true); }, 0); }
  });

  window.addEventListener('hashchange', function () { render(); main.focus({ preventScroll: true }); window.scrollTo(0, 0); closeNav(); });
  var side = document.getElementById('side'), scrim = document.getElementById('scrim');
  function closeNav() { side.classList.remove('open'); scrim.classList.remove('open'); }
  document.getElementById('menuBtn').onclick = function () { side.classList.toggle('open'); scrim.classList.toggle('open'); };
  scrim.onclick = closeNav;
  function applyTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* ignore */ } }
  document.getElementById('themeBtn').onclick = function () { applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'); };
  var th; try { th = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
  applyTheme(th || (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  function tick() { document.getElementById('clock').textContent = new Date().toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }); }
  tick(); setInterval(tick, 30000);
  window.addEventListener('storage', function (e) { if (e.key === KEY && e.newValue) { try { S = JSON.parse(e.newValue); render(); } catch (err) { /* ignore */ } } });

  S = load();
  if (!localStorage.getItem(KEY)) save();
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is optional */ });
})();
