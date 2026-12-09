/* NetcomX Network Designer: UI. Everything stays in this browser (localStorage); nothing is uploaded. */
(function () {
  'use strict';
  var CAT = window.NX_CATALOG, E = window.NX_ENGINE;
  var TYPES = CAT.TYPES, OPTICS = CAT.OPTICS, ICON = CAT.ICON;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var LS_INDEX = 'nx.index', LS_CUR = 'nx.cur', LS_THEME = 'nx.theme', LS_P = 'nx.p.';
  var FORMAT = 'netcomx-design', FORMAT_VERSION = 1;

  var $ = function (id) { return document.getElementById(id); };
  var svg = $('canvas'), world = $('world'), overlay = $('overlay');

  /* ---------------- state ---------------- */
  var P = null;                       // current project
  var sel = { nodes: new Set(), links: new Set() };
  var tool = 'select', linkFrom = null;
  var view = { x: 0, y: 0, k: 1 };
  var undoStack = [], redoStack = [], pendingSnap = null;
  var tab = 'props', hl = null, pathForm = { from: '', to: '', metric: 'km' };
  var C = {};                         // resolved colours for the current theme
  var cache = null;                   // per-render derived data

  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'text') el.textContent = v;
      else if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
    return el;
  }
  function s(tag, attrs, kids) {
    var el = document.createElementNS(SVGNS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) el.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }
  function stext(str, attrs) { var t = s('text', attrs); t.textContent = str; return t; }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ---------------- theme ---------------- */
  var THEMES = {
    dark: { page: '#0b0b0b', surface: '#191919', surface2: '#222', line: '#303030', ink: '#efefef', ink2: '#9c9c9c', ink3: '#707070', accent: '#338ced',
      good: '#0aac23', warn: '#fbb315', crit: '#dc3c3d', s1: '#338ced', s2: '#e76624', s3: '#00a888', s4: '#d28e05', s5: '#e24d8b', s7: '#9887ef', neutral: '#8a8f98', okLink: '#7d7d7d', siteFill: 'rgba(51,140,237,.05)' },
    light: { page: '#f4f5f7', surface: '#ffffff', surface2: '#f5f5f5', line: '#e2e2e2', ink: '#191919', ink2: '#666', ink3: '#8a8a8a', accent: '#257de0',
      good: '#0aac23', warn: '#e09b00', crit: '#dc3c3d', s1: '#257de0', s2: '#f47230', s3: '#00a888', s4: '#d29700', s5: '#e0518c', s7: '#6a4ce2', neutral: '#77808c', okLink: '#9aa0a6', siteFill: 'rgba(37,125,224,.05)' }
  };
  function applyTheme(name) {
    document.documentElement.dataset.theme = name;
    C = THEMES[name] || THEMES.dark;
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = C.page;
    try { localStorage.setItem(LS_THEME, name); } catch (e) { /* storage full or blocked */ }
  }
  function typeColor(t) { return C[(TYPES[t] || {}).color] || C.neutral; }

  /* ---- systems (MINDEFNet, Network Convergence/NWC, or any other group) ---- */
  var SYS_FIXED = { MINDEFNet: 's1', NWC: 's2' };          // blue and orange
  var SYS_SPARE = ['s3', 's5', 's7', 's4'];               // other groups, in order of first appearance
  var SYS_LABEL = { MINDEFNet: 'MINDEFNet', NWC: 'NWC (Network Convergence)' };
  var sysFocus = '';                                       // a system picked in the legend; the rest fade
  function systemOf(n) { return E.systemOf(n && n.group); }
  /* Systems in the design, MINDEFNet and NWC first, each with its colour and device count. */
  function systems() {
    var count = {}, order = [];
    P.nodes.forEach(function (n) { var k = systemOf(n); if (!(k in count)) { count[k] = 0; order.push(k); } count[k]++; });
    order.sort(function (a, b) { var r = function (k) { return k === 'MINDEFNet' ? 0 : k === 'NWC' ? 1 : k === '' ? 3 : 2; }; return r(a) - r(b); });
    var spare = 0;
    return order.map(function (k) {
      var c = !k ? C.neutral : SYS_FIXED[k] ? C[SYS_FIXED[k]] : C[SYS_SPARE[spare++ % SYS_SPARE.length]];
      return { key: k, label: !k ? 'No system' : SYS_LABEL[k] || k, color: c, count: count[k] };
    });
  }
  var sysCache = null;
  function sysColor(k) {
    if (!sysCache) { sysCache = {}; systems().forEach(function (x) { sysCache[x.key] = x.color; }); }
    return sysCache[k] || C.neutral;
  }
  function nodeColor(n) { return P.settings.nodeColor === 'system' ? sysColor(systemOf(n)) : typeColor(n.type); }
  function sysFaded(n) { return !!sysFocus && systemOf(n) !== sysFocus; }

  /* ---------------- persistence ---------------- */
  function newProject(name) {
    return { format: FORMAT, version: FORMAT_VERSION, id: uid(), name: name || 'Untitled design', created: Date.now(), updated: Date.now(),
      settings: clone(CAT.DEFAULT_SETTINGS), nodes: [], links: [], view: { x: 0, y: 0, k: 1 } };
  }
  function readIndex() { try { return JSON.parse(localStorage.getItem(LS_INDEX)) || []; } catch (e) { return []; } }
  function writeIndex(ix) { localStorage.setItem(LS_INDEX, JSON.stringify(ix)); }
  var saveTimer = null;
  function scheduleSave() {
    $('saveState').textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 350);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    if (!P) return;
    P.updated = Date.now(); P.view = { x: view.x, y: view.y, k: view.k };
    try {
      localStorage.setItem(LS_P + P.id, JSON.stringify(P));
      var ix = readIndex().filter(function (r) { return r.id !== P.id; });
      ix.unshift({ id: P.id, name: P.name, updated: P.updated, nodes: P.nodes.length, links: P.links.length });
      writeIndex(ix);
      localStorage.setItem(LS_CUR, P.id);
      $('saveState').textContent = 'Saved in this browser';
    } catch (e) {
      $('saveState').textContent = 'Not saved: browser storage is full or blocked. Export the design.';
    }
  }
  function loadProject(id) {
    try { var raw = localStorage.getItem(LS_P + id); if (raw) return sanitize(JSON.parse(raw)); } catch (e) { /* corrupt */ }
    return null;
  }

  /* Coordinates: a number in range, rounded to 6 decimals (about 10 cm), or null. */
  function geoNum(v, lim) {
    if (v == null || String(v).trim() === '') return null;
    var x = parseFloat(v);
    return isFinite(x) && Math.abs(x) <= lim ? Math.round(x * 1e6) / 1e6 : null;
  }
  /* "4.5684, 101.1029" as copied from Google Maps (also spaces, ; or a N/E suffix) -> [lat, lng] or null. */
  function parseLatLng(s) {
    var m = /^\s*(-?\d+(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*°?\s*([EW])?\s*$/i.exec(String(s || ''));
    if (!m) return null;
    var lat = +m[1] * (/s/i.test(m[2] || '') ? -1 : 1), lng = +m[3] * (/w/i.test(m[4] || '') ? -1 : 1);
    lat = geoNum(lat, 90); lng = geoNum(lng, 180);
    return lat == null || lng == null ? null : [lat, lng];
  }

  /* Accepts any JSON and returns a clean project, or throws with a reason. */
  function sanitize(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.nodes) || !Array.isArray(o.links)) throw new Error('This file is not a NetcomX design (no nodes/links).');
    var str = function (v, max) { return v == null ? '' : String(v).slice(0, max || 200); };
    var numOr = function (v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; };
    var optStr = function (v) { return v === '' || v == null ? '' : String(numOr(v, '')); };
    var p = newProject(str(o.name, 120) || 'Imported design');
    if (o.id && /^[a-z0-9]{4,24}$/i.test(o.id)) p.id = o.id;
    p.created = numOr(o.created, Date.now());
    var st = o.settings || {};
    Object.keys(CAT.DEFAULT_SETTINGS).forEach(function (k) {
      var d = CAT.DEFAULT_SETTINGS[k];
      if (st[k] == null) return;
      p.settings[k] = typeof d === 'number' ? numOr(st[k], d) : typeof d === 'boolean' ? !!st[k] : str(st[k], 40);
    });
    var ids = {};
    o.nodes.slice(0, 2000).forEach(function (n) {
      if (!n || !TYPES[n.type]) return;
      var id = str(n.id, 40) || uid();
      if (ids[id]) id = uid();
      ids[id] = true;
      var c = { id: id, type: n.type, name: str(n.name, 60), x: numOr(n.x, 0), y: numOr(n.y, 0), site: str(n.site, 60), model: str(n.model, 60),
        mgmt: str(n.mgmt, 45), loopback: str(n.loopback, 45), location: str(n.location, 160), group: str(n.group, 60),
        lat: geoNum(n.lat, 90), lng: geoNum(n.lng, 180), ports: Math.max(0, Math.round(numOr(n.ports, TYPES[n.type].ports))), notes: str(n.notes, 2000), failed: !!n.failed };
      // older imports kept group, location and lat/lng as lines in the notes: move them into their own fields
      if (/^(Group|Location|Lat\/lng): /m.test(c.notes)) {
        c.notes = c.notes.split('\n').filter(function (ln) {
          var m = /^(Group|Location|Lat\/lng): (.*)$/.exec(ln);
          if (!m) return true;
          if (m[1] === 'Group') { if (!c.group) c.group = m[2].trim(); }
          else if (m[1] === 'Location') { if (!c.location) c.location = m[2].trim(); }
          else if (c.lat == null && c.lng == null) { var ll = parseLatLng(m[2]); if (ll) { c.lat = ll[0]; c.lng = ll[1]; } }
          return false;
        }).join('\n');
      }
      p.nodes.push(c);
    });
    var lids = {};
    o.links.slice(0, 5000).forEach(function (l) {
      if (!l || !ids[l.a] || !ids[l.b] || l.a === l.b) return;
      var id = str(l.id, 40) || uid();
      if (lids[id]) id = uid();
      lids[id] = true;
      p.links.push({ id: id, a: l.a, b: l.b, optic: OPTICS[l.optic] ? l.optic : '10g-lr', km: Math.max(0, numOr(l.km, 1)), conn: Math.max(0, Math.round(numOr(l.conn, 2))),
        splices: optStr(l.splices), lambda: str(l.lambda, 12), tx: optStr(l.tx), sens: optStr(l.sens), rate: optStr(l.rate), channels: optStr(l.channels), chRate: optStr(l.chRate),
        ifA: str(l.ifA, 40), ifB: str(l.ifB, 40), net: str(l.net, 24), circuit: str(l.circuit, 60), notes: str(l.notes, 2000), failed: !!l.failed });
    });
    if (o.view && isFinite(o.view.k)) p.view = { x: numOr(o.view.x, 0), y: numOr(o.view.y, 0), k: Math.min(4, Math.max(0.1, numOr(o.view.k, 1))) };
    return p;
  }

  function openProject(p) {
    P = p; sel.nodes.clear(); sel.links.clear(); undoStack = []; redoStack = []; hl = null; linkFrom = null;
    view = { x: p.view.x, y: p.view.y, k: p.view.k };
    pathForm = { from: '', to: '', metric: 'km' };
    $('projName').value = P.name;
    $('snapChk').checked = P.settings.snap !== false;
    $('colorBy').value = P.settings.linkColor || 'status';
    $('nodeColorBy').value = P.settings.nodeColor === 'system' ? 'system' : 'type';
    sysFocus = '';
    $('linkStyle').value = P.settings.linkStyle === 'elbow' ? 'elbow' : 'straight';
    $('iconSize').value = iconSize();
    syncMapUi();
    renderAll();
    if (!view.x && !view.y && view.k === 1) { if (P.nodes.length) fit(); else centerOrigin(); }
    saveNow();
  }

  /* ---------------- undo ---------------- */
  function snapshot() { return JSON.stringify({ name: P.name, settings: P.settings, nodes: P.nodes, links: P.links }); }
  function pushUndo(snap) {
    undoStack.push(snap || snapshot());
    if (undoStack.length > 150) undoStack.shift();
    redoStack = [];
    updateUndoButtons();
  }
  function restore(snap) {
    var o = JSON.parse(snap);
    P.name = o.name; P.settings = o.settings; P.nodes = o.nodes; P.links = o.links;
    $('projName').value = P.name;
    $('colorBy').value = P.settings.linkColor || 'status';
    $('nodeColorBy').value = P.settings.nodeColor === 'system' ? 'system' : 'type';
    $('linkStyle').value = P.settings.linkStyle === 'elbow' ? 'elbow' : 'straight';
    $('iconSize').value = iconSize();
    syncMapUi();
    var nIds = new Set(P.nodes.map(function (n) { return n.id; })), lIds = new Set(P.links.map(function (l) { return l.id; }));
    sel.nodes.forEach(function (id) { if (!nIds.has(id)) sel.nodes.delete(id); });
    sel.links.forEach(function (id) { if (!lIds.has(id)) sel.links.delete(id); });
    hl = null;
    renderAll(); scheduleSave();
  }
  function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); updateUndoButtons(); }
  function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); updateUndoButtons(); }
  function updateUndoButtons() { $('btnUndo').disabled = !undoStack.length; $('btnRedo').disabled = !redoStack.length; }
  /* Mutations: commit(fn) snapshots, applies, renders and saves. */
  function commit(fn, opts) {
    pushUndo();
    fn();
    hl = opts && opts.keepHl ? hl : null;
    renderAll(); scheduleSave();
  }

  /* ---------------- model helpers ---------------- */
  function node(id) { return P.nodes.find(function (n) { return n.id === id; }); }
  function link(id) { return P.links.find(function (l) { return l.id === id; }); }
  function snapV(v) { return (P.settings.snap !== false ? Math.round(v / 20) * 20 : Math.round(v)) + 0; }
  function nextName(type) {
    var pre = TYPES[type].prefix + '-', max = 0;
    P.nodes.forEach(function (n) { if (String(n.name).indexOf(pre) === 0) { var k = parseInt(n.name.slice(pre.length), 10); if (k > max) max = k; } });
    return pre + String(max + 1).padStart(2, '0');
  }
  function freeSpot(x, y) {
    for (var r = 0; r < 40; r++) {
      var a = r * 2.4, d = r ? 120 + r * 30 : 0;
      var cx = snapV(x + Math.cos(a) * d), cy = snapV(y + Math.sin(a) * d);
      if (!P.nodes.some(function (n) { return Math.abs(n.x - cx) < 120 && Math.abs(n.y - cy) < 130; })) return [cx, cy];
    }
    return [snapV(x), snapV(y)];
  }
  function makeNode(type, x, y, name, extra) {
    var n = { id: uid(), type: type, name: name || nextName(type), x: snapV(x), y: snapV(y), site: '', model: '', mgmt: '', loopback: '', ports: TYPES[type].ports, notes: '', failed: false };
    if (extra) Object.keys(extra).forEach(function (k) { n[k] = extra[k]; });
    P.nodes.push(n);
    return n;
  }
  function addNode(type, x, y) {
    commit(function () {
      var pos = freeSpot(x, y);
      var n = makeNode(type, pos[0], pos[1]);
      sel.nodes = new Set([n.id]); sel.links.clear();
    });
    tab = 'props'; renderInspector();
    closePanels();
  }

  /* Sensible default medium for a new link between two device types. */
  var TRANSPORT = { roadm: 1, ila: 1 };
  function smartLink(A, B) {
    var a = A.type, b = B.type, pa = TYPES[a].passive, pb = TYPES[b].passive;
    if (pa && pb) return { optic: 'span', km: 20 };
    if (pa || pb) {
      var mux = pa ? A : B, used = {};
      P.links.forEach(function (l) { if ((l.a === mux.id || l.b === mux.id) && l.lambda) used[l.lambda] = true; });
      var lam = CAT.CWDM_GRID.slice(10).concat(CAT.CWDM_GRID.slice(0, 10)).find(function (w) { return !used[w]; }) || '';
      return { optic: '10g-cwdm', km: 0.01, lambda: String(lam) };
    }
    if (TRANSPORT[a] && TRANSPORT[b]) return { optic: 'oms', km: 60 };
    if (TRANSPORT[a] || TRANSPORT[b]) return { optic: '100g-zr', km: 0.01, lambda: CAT.DWDM_GRID[13].ch };
    if (a === 'mw' && b === 'mw') return { optic: 'mw', km: 15, rate: '1' };
    if (a === 'mw' || b === 'mw' || a === 'enc' || b === 'enc') return { optic: '10g-lr', km: 0.01 };
    if (a === 'srv' || b === 'srv' || a === 'ap' || b === 'ap') return { optic: 'cu1g', km: 0.03 };
    if (a === 'cloud' || b === 'cloud') return { optic: '10g-lr', km: 2 };
    if (a === 'core' && b === 'core') return { optic: '100g-lr4', km: 5 };
    return { optic: '10g-lr', km: 2 };
  }
  function makeLink(a, b, over) {
    var A = node(a), B = node(b), d = smartLink(A, B);
    var l = { id: uid(), a: a, b: b, optic: d.optic, km: d.km, conn: 2, splices: '', lambda: d.lambda || '', tx: '', sens: '', rate: d.rate || '', channels: '', chRate: '',
      ifA: '', ifB: '', net: '', circuit: '', notes: '', failed: false };
    if (over) Object.keys(over).forEach(function (k) { l[k] = over[k]; });
    P.links.push(l);
    return l;
  }
  function createLink(a, b) {
    if (a === b || !node(a) || !node(b)) return;
    var l;
    commit(function () { l = makeLink(a, b); sel.nodes.clear(); sel.links = new Set([l.id]); });
    tab = 'props'; renderInspector();
  }
  function deleteSelection() {
    if (!sel.nodes.size && !sel.links.size) return;
    commit(function () {
      P.links = P.links.filter(function (l) { return !sel.links.has(l.id) && !sel.nodes.has(l.a) && !sel.nodes.has(l.b); });
      P.nodes = P.nodes.filter(function (n) { return !sel.nodes.has(n.id); });
      sel.nodes.clear(); sel.links.clear();
    });
  }
  function duplicateSelection() {
    if (!sel.nodes.size) return;
    commit(function () {
      var map = {}, newSel = new Set();
      P.nodes.filter(function (n) { return sel.nodes.has(n.id); }).forEach(function (n) {
        var c = clone(n); c.id = uid(); c.name = nextName(n.type); c.x += 60; c.y += 60; c.loopback = ''; c.mgmt = '';
        P.nodes.push(c); map[n.id] = c.id; newSel.add(c.id);
      });
      P.links.filter(function (l) { return map[l.a] && map[l.b]; }).forEach(function (l) {
        var c = clone(l); c.id = uid(); c.a = map[l.a]; c.b = map[l.b]; c.net = ''; P.links.push(c);
      });
      sel.nodes = newSel; sel.links.clear();
    });
  }

  /* ---------------- derived data ---------------- */
  function derive() {
    var nm = E.nodeMap(P), budgets = {}, worst = {};
    P.links.forEach(function (l) { budgets[l.id] = E.budget(l, P, nm); });
    var impact = { isolated: [] };
    if (P.links.some(function (l) { return l.failed; }) || P.nodes.some(function (n) { return n.failed; })) impact = E.failureImpact(P);
    var iso = new Set(impact.isolated);
    var issues = E.validate(P);
    cache = { nm: nm, budgets: budgets, iso: iso, issues: issues, ifs: E.interfaces(P) };
    return cache;
  }

  /* ---------------- canvas render ---------------- */
  function applyView() {
    var t = 'translate(' + view.x + ',' + view.y + ') scale(' + view.k + ')';
    world.setAttribute('transform', t); overlay.setAttribute('transform', t);
    $('zoomVal').textContent = (view.k < 0.1 ? +(view.k * 100).toFixed(1) : Math.round(view.k * 100)) + '%';
    sizeMapLabels();
    var pat = $('gridPat');
    var g = 20 * view.k;
    $('gridBg') && ($('gridBg').style.display = g < 5 ? 'none' : '');
    svg.classList.toggle('far', view.k * 60 * iconScale() < 12);   // icons under ~12 px: draw dots and hairline links   // dots closer than 5 px are just noise
    pat.setAttribute('width', g); pat.setAttribute('height', g);
    pat.setAttribute('x', view.x % g); pat.setAttribute('y', view.y % g);
    pat.firstElementChild.setAttribute('r', Math.max(0.6, Math.min(1.4, view.k)));
  }
  function linkColor(l, b) {
    var o = E.optic(l), mode = P.settings.linkColor || 'status';
    if (l.failed) return C.crit;
    if (mode === 'medium') {
      if (o.kind === 'svc') return C.s7;
      if (o.kind === 'oms' || o.band === 'dwdm') return C.s2;
      return { SMF: C.s4, MMF: C.s3, Copper: C.s1, Radio: C.s5, Submarine: C.s1, Circuit: C.s3 }[o.medium] || C.okLink;
    }
    if (mode === 'system') {
      var nm = (cache || derive()).nm, ka = systemOf(nm[l.a]), kb = systemOf(nm[l.b]);
      return ka && ka === kb ? sysColor(ka) : C.okLink;
    }
    if (mode === 'rate') {
      var r = E.linkRate(l);
      if (!r) return C.okLink;
      return r <= 1 ? C.s3 : r <= 10 ? C.s1 : r <= 100 ? C.s7 : C.s2;
    }
    if (b.status === 'fail') return C.crit;
    if (b.status === 'warn') return C.warn;
    return o.kind === 'svc' ? C.s7 : C.okLink;
  }
  function linkWidth(l) {
    var r = E.linkRate(l), o = E.optic(l);
    if (o.kind === 'oms') return 5;
    if (!r) return 1.8;
    return r <= 1 ? 1.8 : r <= 10 ? 2.6 : r <= 100 ? 3.6 : 4.6;
  }
  function linkLabel(l) {
    var o = E.optic(l), r = E.linkRate(l), km = E.num(l.km, 0);
    var kmS = km >= 1 ? E.r2(km) + ' km' : Math.round(km * 1000) + ' m';
    if (o.kind === 'svc') return E.fmtRate(r) + ' service';
    if (o.kind === 'circuit') return [E.fmtRate(r), kmS].filter(Boolean).join(' · ');
    if (o.kind === 'oms') return E.num(l.channels, o.channels) + '×' + E.fmtRate(E.num(l.chRate, o.chRate)) + ' · ' + kmS;
    if (o.kind === 'patch') return (l.optic === 'span' ? 'span · ' : 'patch · ') + kmS;
    return [E.fmtRate(r), l.lambda ? (o.band === 'cwdm' ? l.lambda + 'nm' : l.lambda) : '', kmS].filter(Boolean).join(' · ');
  }

  /* ---------------- base map ----------------
     Natural Earth outlines (basemap-my.js) drawn with the projection the geographic layout stored in the design. */
  var mapCache = { key: '', d: null };
  function mapProj() {
    var st = P.settings;
    return st.basemap === 'my' && st.mapK > 0 && window.NX_BASEMAP ? { k: st.mapK, lng0: st.mapLng0, lat0: st.mapLat0, x0: st.mapX0, y0: st.mapY0 } : null;
  }
  function mapPaths(pr) {
    var key = [pr.k, pr.lng0, pr.lat0, pr.x0, pr.y0].join(',');
    if (mapCache.key === key) return mapCache.d;
    var M = window.NX_BASEMAP, cs = Math.cos(pr.lat0 * Math.PI / 180);
    function ring(f) {
      var dd = '';
      for (var i = 0; i < f.length; i += 2) dd += (i ? 'L' : 'M') + Math.round(pr.x0 + (f[i] - pr.lng0) * pr.k * cs) + ' ' + Math.round(pr.y0 - (f[i + 1] - pr.lat0) * pr.k);
      return dd + 'Z';
    }
    function group(obj) { var o = {}; Object.keys(obj).forEach(function (n) { o[n] = obj[n].map(ring).join(''); }); return o; }
    var b = M.bbox, sea = ring([b[0], b[1], b[2], b[1], b[2], b[3], b[0], b[3]]);
    mapCache = { key: key, d: { countries: group(M.countries), states: group(M.states), sea: sea,
      labels: M.labels.map(function (l) { var q = E.project(pr, l.lat, l.lng); return { t: l.t, k: l.k, x: Math.round(q.x), y: Math.round(q.y) }; }) } };
    return mapCache.d;
  }
  function drawBasemap(g) {
    var pr = mapProj(); if (!pr) return;
    var m = mapPaths(pr), dark = document.documentElement.dataset.theme !== 'light';
    var col = dark ? { sea: '#0f151c', land: '#1d2733', other: '#161c23', coast: '#3a4a5c', state: '#324152', lbl: '#506276', dot: '#7d8b99' }
                   : { sea: '#e6eef6', land: '#fbfcfd', other: '#eef1f4', coast: '#a9bccf', state: '#c4d2e0', lbl: '#90a3b6', dot: '#8b9aa9' };
    var ns = { 'vector-effect': 'non-scaling-stroke' };
    g.appendChild(s('path', { d: m.sea, fill: col.sea }));
    Object.keys(m.countries).forEach(function (n) {
      g.appendChild(s('path', Object.assign({ d: m.countries[n], fill: n === 'Malaysia' ? col.land : col.other, stroke: col.coast, 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, ns)));
    });
    Object.keys(m.states).forEach(function (n) {
      g.appendChild(s('path', Object.assign({ d: m.states[n], fill: 'none', stroke: col.state, 'stroke-width': 1, 'stroke-dasharray': '6 4' }, ns)));
    });
    var fs0 = Math.max(18, pr.k * 0.09);
    m.labels.forEach(function (l) {
      var big = l.k !== 'state';
      var fs = Math.round(big ? fs0 * 1.3 : fs0 * 0.8);
      // labels shrink back when zoomed in (see sizeMapLabels) so they never fill the screen
      g.appendChild(stext(big ? l.t : l.t.toUpperCase(), { x: l.x, y: l.y, 'text-anchor': 'middle', fill: col.lbl, 'font-size': mapLabelSize(fs, big),
        'font-weight': 700, 'letter-spacing': '.12em', 'font-style': l.k === 'sea' ? 'italic' : null, opacity: big ? 0.8 : 0.9,
        class: 'map-lbl', 'data-fs': fs, 'data-big': big ? 1 : null }));
    });
    // true location of each device (a dot) with a dashed leader line to the icon when the layout moved it aside.
    // Dots are zero-length round-capped strokes, so they stay the same size on screen at any zoom.
    var showAll = P.settings.showLocations === true;
    var dotAt = function (x, y, colr, w) { return s('path', Object.assign({ d: 'M' + x + ' ' + y + 'h0', stroke: colr, 'stroke-width': w, 'stroke-linecap': 'round' }, ns)); };
    var hi = [];
    P.nodes.forEach(function (n) {
      if (n.lat == null || n.lng == null) return;
      var isSel = sel.nodes.has(n.id);
      if (!showAll && !isSel) return;
      var q = E.project(pr, n.lat, n.lng), qx = Math.round(q.x), qy = Math.round(q.y), dd = Math.hypot(qx - n.x, qy - n.y);
      var grp = isSel ? hi : null;
      var lead = dd > 40 ? s('path', Object.assign({ d: 'M' + qx + ' ' + qy + 'L' + n.x + ' ' + n.y, stroke: isSel ? C.accent : col.dot,
        'stroke-width': isSel ? 2 : 1, 'stroke-opacity': isSel ? 0.9 : 0.45, 'stroke-dasharray': '2 4', class: 'map-lead' }, ns)) : null;
      var dot = dotAt(qx, qy, isSel ? C.accent : col.dot, isSel ? 10 : 6);
      if (grp) { if (lead) grp.push(lead); grp.push(dot); }
      else { if (lead) g.appendChild(lead); g.appendChild(dot); }
    });
    hi.forEach(function (e) { g.appendChild(e); });   // the selected device's location on top
  }
  function mapLabelSize(fs, big) { return Math.max(1, Math.min(fs, (big ? 20 : 13) / (view.k || 1))); }
  function sizeMapLabels() {
    Array.prototype.forEach.call(world.querySelectorAll('.map-lbl'), function (t) { t.setAttribute('font-size', mapLabelSize(+t.getAttribute('data-fs'), t.hasAttribute('data-big'))); });
  }
  // true when lng/lat is on land in the base map (used to keep spread-out devices off the sea)
  function onLand(lng, lat) {
    var M = window.NX_BASEMAP; if (!M) return true;
    return Object.keys(M.countries).some(function (c) {
      return M.countries[c].some(function (f) {
        var inside = false;
        for (var i = 0, j = f.length - 2; i < f.length; j = i, i += 2) {
          var xi = f[i], yi = f[i + 1], xj = f[j], yj = f[j + 1];
          if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
      });
    });
  }
  function syncMapUi() {
    var st = P.settings;
    $('mapLbl').hidden = !(st.mapK > 0 && window.NX_BASEMAP);
    $('mapChk').checked = st.basemap === 'my';
    $('dotsLbl').hidden = !(st.mapK > 0 && window.NX_BASEMAP && st.basemap === 'my');
    $('dotsChk').checked = st.showLocations === true;
  }

  function renderCanvas() {
    sysCache = null;
    var d = cache || derive();
    while (world.firstChild) world.removeChild(world.firstChild);
    var gMap = s('g', { class: 'basemap' }), gSites = s('g'), gLinks = s('g'), gNodes = s('g');
    world.appendChild(gMap); world.appendChild(gSites); world.appendChild(gLinks); world.appendChild(gNodes);
    drawBasemap(gMap);

    // sites
    var sites = {};
    P.nodes.forEach(function (n) { var k = String(n.site || '').trim(); if (k) (sites[k] = sites[k] || []).push(n); });
    Object.keys(sites).sort().forEach(function (k) {
      var ns = sites[k], x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      ns.forEach(function (n) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); });
      var x = x0 - 56, y = y0 - 62, w = x1 - x0 + 112, hh = y1 - y0 + 136;
      gSites.appendChild(s('rect', { x: x, y: y, width: w, height: hh, rx: 16, fill: C.siteFill, stroke: C.line, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
      gSites.appendChild(stext(k.toUpperCase(), { x: x + 12, y: y + 18, fill: C.ink3, 'font-size': 11, 'font-weight': 700, 'letter-spacing': '.06em', class: 'lbl' }));
    });

    // links (parallel links fan out)
    var pairs = {};
    P.links.forEach(function (l) { var k = l.a < l.b ? l.a + '|' + l.b : l.b + '|' + l.a; (pairs[k] = pairs[k] || []).push(l); });
    var hlP = hl && hl.primary ? new Set(hl.primary.links.map(function (l) { return l.id; })) : new Set();
    var hlB = hl && hl.backup ? new Set(hl.backup.links.map(function (l) { return l.id; })) : new Set();
    Object.keys(pairs).forEach(function (k) {
      var arr = pairs[k];
      arr.forEach(function (l, i) {
        var A = d.nm[l.a], B = d.nm[l.b];
        if (!A || !B) return;
        var off = (i - (arr.length - 1) / 2) * 26;
        var dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
        // normal relative to a canonical direction so parallel links do not cross
        var sign = l.a < l.b ? 1 : -1;
        var nx = -dy / len * sign, ny = dx / len * sign;
        var mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
        var cx = mx + nx * off * 2, cy = my + ny * off * 2;
        var dPath = off ? 'M' + A.x + ' ' + A.y + ' Q' + cx + ' ' + cy + ' ' + B.x + ' ' + B.y : 'M' + A.x + ' ' + A.y + ' L' + B.x + ' ' + B.y;
        var lx = off ? (A.x + 2 * cx + B.x) / 4 : mx, ly = off ? (A.y + 2 * cy + B.y) / 4 : my;
        if (P.settings.linkStyle === 'elbow' && Math.abs(dx) > 1) {
          // right-angle connector: across to a shared trunk halfway between the columns, along it, then across
          var tx = mx + off, ey = B.y + off * 0.4;
          dPath = 'M' + A.x + ' ' + A.y + ' H' + tx + ' V' + ey + ' H' + B.x + (off ? ' V' + B.y : '');
          lx = (tx + B.x) / 2; ly = ey; len = Math.abs(B.x - tx) * 2;
        }
        var b = d.budgets[l.id], col = linkColor(l, b), w = linkWidth(l), o = E.optic(l);
        var g = s('g', { class: 'link', 'data-link': l.id, opacity: sysFocus && (sysFaded(A) || sysFaded(B)) ? 0.15 : null });
        if (hlB.has(l.id)) g.appendChild(s('path', { d: dPath, fill: 'none', stroke: C.s2, 'stroke-width': w + 9, 'stroke-opacity': 0.45, 'stroke-linecap': 'round' }));
        if (hlP.has(l.id)) g.appendChild(s('path', { d: dPath, fill: 'none', stroke: C.good, 'stroke-width': w + 9, 'stroke-opacity': 0.5, 'stroke-linecap': 'round' }));
        if (sel.links.has(l.id)) g.appendChild(s('path', { d: dPath, fill: 'none', stroke: C.accent, 'stroke-width': w + 7, 'stroke-opacity': 0.45, 'stroke-linecap': 'round', class: 'ui-only' }));
        g.appendChild(s('path', { d: dPath, fill: 'none', stroke: 'transparent', 'stroke-width': 16, class: 'ui-only' }));
        g.appendChild(s('path', { d: dPath, fill: 'none', stroke: col, 'stroke-width': w, 'stroke-linecap': 'round',
          'stroke-dasharray': l.failed ? '3 5' : o.kind === 'svc' ? '7 5' : o.kind === 'radio' ? '2 4' : null }));
        if (l.failed) {
          g.appendChild(s('path', { d: 'M' + (lx - 7) + ' ' + (ly - 7) + 'l14 14m0-14l-14 14', stroke: C.crit, 'stroke-width': 3, 'stroke-linecap': 'round' }));
        } else if (view.k >= 0.55 && len > 90) {
          g.appendChild(stext(linkLabel(l), { x: lx, y: ly - 6, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink2, stroke: C.page, 'stroke-width': 3.5, 'paint-order': 'stroke', 'stroke-linejoin': 'round', class: 'lbl' }));
        }
        gLinks.appendChild(g);
      });
    });

    // nodes
    var hlNodes = new Set();
    if (hl && hl.primary) hl.primary.nodes.forEach(function (id) { hlNodes.add(id); });
    var ik = iconScale();
    P.nodes.forEach(function (n) {
      var col = nodeColor(n), isSel = sel.nodes.has(n.id), iso = d.iso.has(n.id);
      var g = s('g', { class: 'node' + (isSel ? ' sel' : ''), 'data-node': n.id, transform: 'translate(' + n.x + ',' + n.y + ')', opacity: sysFaded(n) ? 0.15 : iso ? 0.45 : null });
      // the icon (and its selection/status frames) scales with the Icons setting; names stay full size just below it
      var art = s('g', ik === 1 ? null : { transform: 'scale(' + ik + ')' }), ly = Math.round(36 * ik + 14);
      g.appendChild(s('rect', { class: 'hit ui-only', x: -30 * ik, y: -30 * ik, width: 60 * ik, height: ly + 18 + 30 * ik }));
      if (isSel) art.appendChild(s('rect', { x: -34, y: -33, width: 68, height: 72, rx: 16, fill: 'none', stroke: C.accent, 'stroke-width': 2.5 / ik, class: 'ui-only' }));
      if (linkFrom === n.id) art.appendChild(s('rect', { x: -34, y: -33, width: 68, height: 72, rx: 16, fill: 'none', stroke: C.accent, 'stroke-width': 2.5 / ik, 'stroke-dasharray': '4 3', class: 'ui-only' }));
      if (hlNodes.has(n.id)) art.appendChild(s('rect', { x: -32, y: -31, width: 64, height: 68, rx: 15, fill: 'none', stroke: C.good, 'stroke-width': 3 / ik, 'stroke-opacity': 0.7 }));
      art.appendChild(deviceArt(n.type, col));
      if (n.failed || iso) art.appendChild(s('rect', { x: -30, y: -30, width: 60, height: 66, rx: 15, fill: 'none', stroke: C.crit, 'stroke-width': 2 / ik, 'stroke-dasharray': n.failed ? '4 3' : null }));
      if (n.failed) art.appendChild(s('path', { d: 'M-20 -20L20 20M20 -20L-20 20', stroke: C.crit, 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.8 }));
      g.appendChild(art);
      g.appendChild(stext(n.name || '(unnamed)', { y: ly, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: C.ink, stroke: C.page, 'stroke-width': 3.5, 'paint-order': 'stroke', 'stroke-linejoin': 'round', class: 'lbl' }));
      var sub = n.model || TYPES[n.type].label;
      g.appendChild(stext(sub, { y: ly + 14, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink2, stroke: C.page, 'stroke-width': 3, 'paint-order': 'stroke', 'stroke-linejoin': 'round', class: 'lbl' }));
      var hd = s('g', { class: 'handle ui-only', 'data-handle': n.id, transform: 'translate(' + Math.round(29 * ik) + ',' + Math.round(-29 * ik) + ')' });
      hd.appendChild(s('circle', { r: 9, fill: C.accent, stroke: C.surface, 'stroke-width': 2 }));
      hd.appendChild(s('path', { d: 'M-4 0h8M0 -4v8', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round' }));
      hd.appendChild(s('title', null, [document.createTextNode('Drag to another device to connect')]));
      g.appendChild(hd);
      // zoomed far out (whole-country map): the icon is too small to see, so a fixed-size coloured dot stands in
      g.appendChild(s('path', { d: 'M0 0h0', stroke: isSel ? C.accent : col, 'stroke-width': isSel ? 11 : 8, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke', class: 'far-dot' }));
      gNodes.appendChild(g);
    });

    $('emptyHint').hidden = P.nodes.length > 0;
    $('clearHl').hidden = !hl;
    svg.classList.toggle('linking', tool === 'link');
    renderLegend(); renderStatus();
  }

  function iconSize() { var v = P.settings.iconSize; return v === 's' || v === 'l' ? v : 'm'; }
  function iconScale() { return { s: 0.55, m: 0.75, l: 1 }[P.settings.iconSize] || 0.75; }

  function renderLegend() {
    var lg = $('legend'), mode = P.settings.linkColor || 'status', items;
    lg.textContent = '';
    var sys = systems(), bySys = P.settings.nodeColor === 'system' || mode === 'system';
    if (sysFocus && !sys.some(function (x) { return x.key === sysFocus; })) sysFocus = '';
    if (bySys && P.nodes.length) {
      sys.forEach(function (x) {
        var b = h('button', { type: 'button', class: 'sys' + (sysFocus === x.key ? ' on' : sysFocus ? ' off' : ''), title: sysFocus === x.key ? 'Show every system again' : 'Show only ' + x.label + ' (the rest fade)' },
          [h('i', { class: 'dot' }), x.label, h('span', { class: 'sys-n', text: String(x.count) })]);
        b.firstChild.style.background = x.color;
        b.onclick = function () { sysFocus = sysFocus === x.key ? '' : x.key; renderCanvas(); };
        lg.appendChild(b);
      });
      lg.appendChild(h('span', { class: 'sep' }));
    }
    if (mode === 'system') items = [['Within one system: the system\'s colour', C.ink3], ['Between systems', C.okLink], ['Logical service', C.s7, 1]];
    else if (mode === 'medium') items = [['Single-mode fibre', C.s4], ['Multimode / carrier circuit', C.s3], ['DWDM', C.s2], ['Copper / submarine', C.s1], ['Microwave', C.s5], ['Logical service', C.s7, 1]];
    else if (mode === 'rate') items = [['≤ 1G', C.s3], ['10G', C.s1], ['100G', C.s7], ['400G+ / DWDM', C.s2], ['Logical service', C.s7, 1]];
    else items = [['Budget OK', C.okLink], ['Low margin / check', C.warn], ['Fails', C.crit], ['Logical service', C.s7, 1]];
    items.forEach(function (it) {
      var i = h('i', { class: it[2] ? 'dash' : '' });
      if (it[2]) i.style.borderColor = it[1]; else i.style.background = it[1];
      lg.appendChild(h('span', null, [i, it[0]]));
    });
  }
  function renderStatus() {
    var st = $('statusBar'), b = E.bom(P), fails = 0, warns = 0;
    (cache ? cache.issues : []).forEach(function (i) { if (i.sev === 'fail') fails++; else if (i.sev === 'warn') warns++; });
    st.textContent = '';
    function add(lbl, v) { st.appendChild(h('span', null, [lbl + ' ', h('b', { text: v })])); }
    add('Devices', P.nodes.length); add('Links', P.links.length);
    add('Fibre', E.r2(b.fiber.SMF + b.fiber.MMF) + ' km');
    add('Errors', fails); add('Warnings', warns);
    if (sel.nodes.size + sel.links.size) add('Selected', sel.nodes.size + sel.links.size);
    st.appendChild(h('span', { class: 'muted', text: tool === 'link' ? (linkFrom ? 'Click the second device (Esc cancels)' : 'Link tool: click a device, then another') : 'Shift+drag to box-select · Alt+click a link to fail it' }));
    var badge = $('chkBadge');
    badge.hidden = !(fails || warns);
    badge.textContent = fails || warns;
    badge.className = 'tbadge' + (fails ? '' : ' warn');
  }

  function renderAll() { derive(); renderCanvas(); applyView(); renderInspector(); updateUndoButtons(); }
  function refreshLive() { derive(); renderCanvas(); }

  /* ---------------- view helpers ---------------- */
  function toWorld(cx, cy) { var r = svg.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.k, y: (cy - r.top - view.y) / view.k }; }
  function zoomAt(cx, cy, f) {
    var r = svg.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
    var k = Math.min(4, Math.max(MIN_ZOOM, view.k * f));
    view.x = px - (px - view.x) * (k / view.k); view.y = py - (py - view.y) * (k / view.k); view.k = k;
    applyView(); scheduleRedrawLabels();
  }
  var labelTimer = null;
  function scheduleRedrawLabels() { clearTimeout(labelTimer); labelTimer = setTimeout(function () { renderCanvas(); saveViewSoon(); }, 120); }
  var viewTimer = null;
  function saveViewSoon() { clearTimeout(viewTimer); viewTimer = setTimeout(function () { if (P) { P.view = { x: view.x, y: view.y, k: view.k }; try { localStorage.setItem(LS_P + P.id, JSON.stringify(P)); } catch (e) { /* ignore */ } } }, 600); }
  function bbox(nodes) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    nodes.forEach(function (n) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); });
    return { x0: x0 - 70, y0: y0 - 80, x1: x1 + 70, y1: y1 + 90 };
  }
  var MIN_ZOOM = 0.001;   // a whole-country map at street-level scale needs to zoom out this far
  function fit() {
    if (!P.nodes.length) { centerOrigin(); return; }
    var r = svg.getBoundingClientRect(), b = bbox(P.nodes);
    var top = 56, bottom = 70;
    var k = Math.min(1.5, Math.max(MIN_ZOOM, Math.min(r.width / (b.x1 - b.x0), (r.height - top - bottom) / (b.y1 - b.y0))));
    view.k = k; view.x = (r.width - (b.x1 + b.x0) * k) / 2; view.y = top + (r.height - top - bottom - (b.y1 + b.y0) * k) / 2;
    applyView(); renderCanvas(); saveViewSoon();
  }
  function centerOrigin() { var r = svg.getBoundingClientRect(); view = { x: r.width / 2, y: r.height / 2, k: 1 }; applyView(); }
  function centerOn(x, y) { var r = svg.getBoundingClientRect(); view.x = r.width / 2 - x * view.k; view.y = r.height / 2 - y * view.k; applyView(); renderCanvas(); }
  function viewCenter() { var r = svg.getBoundingClientRect(); return toWorld(r.left + r.width / 2, r.top + r.height / 2); }

  /* ---------------- pointer interaction ---------------- */
  var drag = null, pointers = new Map(), raf = 0;
  function frame(fn) { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; fn(); }); }
  function clearOverlay() { while (overlay.firstChild) overlay.removeChild(overlay.firstChild); }
  function rubber(from, to) {
    clearOverlay();
    overlay.appendChild(s('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, stroke: C.accent, 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
    overlay.appendChild(s('circle', { cx: to.x, cy: to.y, r: 4, fill: C.accent }));
  }
  function nodeAt(cx, cy) {
    var el = document.elementFromPoint(cx, cy);
    var g = el && el.closest ? el.closest('[data-node]') : null;
    return g ? g.getAttribute('data-node') : null;
  }

  svg.addEventListener('pointerdown', function (e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      var ps = Array.from(pointers.values());
      drag = { mode: 'pinch', d0: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y), k0: view.k, snap: drag && drag.snap };
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    if (pickFor && e.button === 0) { pointers.delete(e.pointerId); e.preventDefault(); finishPick(e); return; }
    svg.focus({ preventScroll: true });
    var pt = toWorld(e.clientX, e.clientY);
    var hEl = e.target.closest('[data-handle]'), nEl = e.target.closest('[data-node]'), lEl = e.target.closest('[data-link]');
    if (e.button === 1) { nEl = lEl = hEl = null; }
    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (hEl && tool === 'select') {
      var from = hEl.getAttribute('data-handle');
      drag = { mode: 'newlink', from: from };
      return;
    }
    if (nEl) {
      var id = nEl.getAttribute('data-node');
      if (tool === 'link') {
        if (!linkFrom) { linkFrom = id; renderCanvas(); drag = { mode: 'linkwait' }; }
        else if (linkFrom !== id) { var a = linkFrom; linkFrom = null; clearOverlay(); createLink(a, id); drag = null; }
        return;
      }
      if (e.shiftKey || e.ctrlKey || e.metaKey) { if (sel.nodes.has(id)) sel.nodes.delete(id); else sel.nodes.add(id); }
      else if (!sel.nodes.has(id)) { sel.nodes = new Set([id]); sel.links.clear(); }
      var orig = {};
      sel.nodes.forEach(function (nid) { var n = node(nid); if (n) orig[nid] = { x: n.x, y: n.y }; });
      drag = { mode: 'move', start: pt, orig: orig, snap: snapshot(), moved: false, click: id, shift: e.shiftKey };
      renderCanvas(); renderInspector();
      return;
    }
    if (lEl) {
      var lid = lEl.getAttribute('data-link');
      if (e.altKey) {
        commit(function () { var l = link(lid); l.failed = !l.failed; sel.links = new Set([lid]); sel.nodes.clear(); }, { keepHl: false });
        toast(link(lid).failed ? 'Link failed (simulation). Alt+click again to restore.' : 'Link restored.');
        drag = null; return;
      }
      if (e.shiftKey || e.ctrlKey || e.metaKey) { if (sel.links.has(lid)) sel.links.delete(lid); else sel.links.add(lid); }
      else { sel.links = new Set([lid]); sel.nodes.clear(); }
      tab = 'props';
      renderCanvas(); renderInspector();
      drag = null; return;
    }
    if (tool === 'link' && linkFrom) { linkFrom = null; clearOverlay(); renderCanvas(); }
    if (e.shiftKey) drag = { mode: 'marquee', start: pt, cur: pt, add: true };
    else drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
    if (drag.mode === 'pan') svg.classList.add('panning');
  });

  svg.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    var pt = toWorld(e.clientX, e.clientY);
    if (drag && drag.mode === 'pinch' && pointers.size >= 2) {
      var ps = Array.from(pointers.values());
      var dd = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
      zoomAt((ps[0].x + ps[1].x) / 2, (ps[0].y + ps[1].y) / 2, (drag.k0 * dd / drag.d0) / view.k);
      return;
    }
    if (tool === 'link' && linkFrom) { var f = node(linkFrom); if (f) rubber(f, pt); return; }
    if (!drag) return;
    if (drag.mode === 'move') {
      var dx = pt.x - drag.start.x, dy = pt.y - drag.start.y;
      if (!drag.moved && Math.hypot(dx, dy) * view.k < 3) return;
      drag.moved = true;
      Object.keys(drag.orig).forEach(function (id) { var n = node(id); if (n) { n.x = snapV(drag.orig[id].x + dx); n.y = snapV(drag.orig[id].y + dy); } });
      frame(function () { renderCanvas(); });
    } else if (drag.mode === 'newlink') {
      var n0 = node(drag.from); if (n0) rubber(n0, pt);
    } else if (drag.mode === 'marquee') {
      drag.cur = pt; clearOverlay();
      overlay.appendChild(s('rect', { x: Math.min(drag.start.x, pt.x), y: Math.min(drag.start.y, pt.y), width: Math.abs(pt.x - drag.start.x), height: Math.abs(pt.y - drag.start.y),
        fill: C.accent, 'fill-opacity': 0.08, stroke: C.accent, 'stroke-dasharray': '4 3' }));
    } else if (drag.mode === 'pan') {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 3) drag.moved = true;
      view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; applyView();
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    svg.classList.remove('panning');
    if (!drag) return;
    var d = drag;
    if (d.mode === 'pinch') { if (pointers.size === 0) { drag = null; renderCanvas(); saveViewSoon(); } return; }
    drag = null;
    if (d.mode === 'move') {
      if (d.moved) { pushUndo(d.snap); refreshLive(); scheduleSave(); }
      else if (!d.shift && sel.nodes.size > 1) { sel.nodes = new Set([d.click]); renderCanvas(); renderInspector(); }
    } else if (d.mode === 'newlink') {
      clearOverlay();
      var target = nodeAt(e.clientX, e.clientY);
      if (target && target !== d.from) createLink(d.from, target);
      else if (!target) toast('Drop on another device to connect it.');
    } else if (d.mode === 'marquee') {
      clearOverlay();
      var x0 = Math.min(d.start.x, d.cur.x), x1 = Math.max(d.start.x, d.cur.x), y0 = Math.min(d.start.y, d.cur.y), y1 = Math.max(d.start.y, d.cur.y);
      P.nodes.forEach(function (n) { if (n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1) sel.nodes.add(n.id); });
      P.links.forEach(function (l) { if (sel.nodes.has(l.a) && sel.nodes.has(l.b)) sel.links.add(l.id); });
      renderCanvas(); renderInspector();
    } else if (d.mode === 'pan') {
      if (!d.moved && (sel.nodes.size || sel.links.size)) { sel.nodes.clear(); sel.links.clear(); renderCanvas(); renderInspector(); }
      if (d.moved) { renderCanvas(); saveViewSoon(); }
    }
  }
  svg.addEventListener('pointerup', endPointer);
  svg.addEventListener('pointercancel', endPointer);
  // Mouse wheel zooms at the pointer; trackpad pinch (ctrlKey) zooms; Shift+wheel or a sideways swipe pans.
  svg.addEventListener('wheel', function (e) {
    e.preventDefault();
    var px = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1, dx = e.deltaX * px, dy = e.deltaY * px;
    if (e.shiftKey && !e.ctrlKey && !e.metaKey) { view.x -= dx || dy; applyView(); saveViewSoon(); return; }
    if (!e.ctrlKey && !e.metaKey && Math.abs(dx) > Math.abs(dy)) { view.x -= dx; view.y -= dy; applyView(); saveViewSoon(); return; }
    var step = Math.max(-120, Math.min(120, dy));
    zoomAt(e.clientX, e.clientY, Math.exp(-step * (e.ctrlKey ? 0.01 : 0.0022)));
  }, { passive: false });
  svg.addEventListener('dblclick', function (e) {
    var nEl = e.target.closest('[data-node]');
    if (nEl) { sel.nodes = new Set([nEl.getAttribute('data-node')]); sel.links.clear(); tab = 'props'; renderCanvas(); renderInspector(); openPanelsMobile(); var f = $('f-name'); if (f) { f.focus(); f.select(); } }
  });
  svg.addEventListener('dragover', function (e) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  svg.addEventListener('drop', function (e) {
    e.preventDefault();
    var t = e.dataTransfer.getData('text/plain');
    if (!TYPES[t]) return;
    var pt = toWorld(e.clientX, e.clientY);
    commit(function () { var n = makeNode(t, pt.x, pt.y); sel.nodes = new Set([n.id]); sel.links.clear(); });
    tab = 'props'; renderInspector();
  });

  /* ---------------- keyboard ---------------- */
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    var mod = e.ctrlKey || e.metaKey;
    if ($('dlg').open) return;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); toast('Saved in this browser.'); return; }
    if (typing) return;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelection(); return; }
    if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); sel.nodes = new Set(P.nodes.map(function (n) { return n.id; })); sel.links = new Set(P.links.map(function (l) { return l.id; })); renderCanvas(); renderInspector(); return; }
    if (mod) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelection(); }
    else if (e.key === 'Escape' && pickFor) { stopPick(); toast('Pick on map cancelled.'); }
    else if (e.key === 'Escape') { linkFrom = null; clearOverlay(); if (tool === 'link') setTool('select'); sel.nodes.clear(); sel.links.clear(); hl = null; renderCanvas(); renderInspector(); }
    else if (e.key === 'l' || e.key === 'L') setTool('link');
    else if (e.key === 'v' || e.key === 'V') setTool('select');
    else if (e.key === 'f' || e.key === 'F') fit();
    else if (e.key === 'a' || e.key === 'A') showArrange();
    else if (e.key === 'd' || e.key === 'D') showDevices(false);
    else if (e.key === '+' || e.key === '=') { var r = svg.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.2); }
    else if (e.key === '-') { var r2 = svg.getBoundingClientRect(); zoomAt(r2.left + r2.width / 2, r2.top + r2.height / 2, 1 / 1.2); }
    else if (e.key.indexOf('Arrow') === 0 && sel.nodes.size) {
      e.preventDefault();
      var step = e.shiftKey ? 100 : 20, dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      commit(function () { sel.nodes.forEach(function (id) { var n = node(id); n.x += dx; n.y += dy; }); });
    }
  });
  function setTool(t) {
    tool = t; linkFrom = null; clearOverlay();
    Array.prototype.forEach.call($('toolSeg').children, function (b) { b.classList.toggle('on', b.dataset.tool === t); });
    if (P) renderCanvas();
  }

  /* ---------------- palette ---------------- */
  /* 3D device art centred on 0,0: routers are glossy cylinders, everything else a raised tile.
     Uses the shared gradients in #artDefs; a white glyph from the catalogue sits on the front face. */
  function deviceArt(type, col) {
    var ty = TYPES[type], d = ICON[ty.icon], g = s('g', { class: 'dev' });
    function glyph(tx, ty2, sc) {
      var line = { d: d, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      return s('g', { transform: 'translate(' + tx + ',' + ty2 + ') scale(' + sc + ')' }, [
        s('path', Object.assign({ stroke: '#000', 'stroke-opacity': 0.32, 'stroke-width': 2.6, transform: 'translate(0,1.1)' }, line)),
        s('path', Object.assign({ stroke: '#fff', 'stroke-width': 2.1 }, line))
      ]);
    }
    g.appendChild(s('ellipse', { cx: 0, cy: 34, rx: 31, ry: 7, fill: 'url(#nxDrop)' }));
    if (ty.icon === 'router') {
      var body = 'M-28 -13V17A28 10 0 0 0 28 17V-13Z';
      g.appendChild(s('path', { d: body, fill: col }));
      g.appendChild(s('path', { d: body, fill: 'url(#nxCyl)' }));
      g.appendChild(s('ellipse', { cx: 0, cy: -13, rx: 28, ry: 10, fill: col }));
      g.appendChild(s('ellipse', { cx: 0, cy: -13, rx: 28, ry: 10, fill: '#fff', 'fill-opacity': 0.3, stroke: '#fff', 'stroke-opacity': 0.55, 'stroke-width': 1 }));
      g.appendChild(s('ellipse', { cx: -7, cy: -16, rx: 13, ry: 3.5, fill: '#fff', 'fill-opacity': 0.45 }));
      g.appendChild(s('path', { d: 'M-15 -13.5h22l-4-3m4 3-4 3M15 -12.5H-7l4-3m-4 3 4 3', fill: 'none', stroke: '#fff', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.9 }));
      g.appendChild(glyph(-9.5, -4.5, 0.8));
    } else {
      g.appendChild(s('rect', { x: -26, y: -20, width: 52, height: 52, rx: 12, fill: col }));
      g.appendChild(s('rect', { x: -26, y: -20, width: 52, height: 52, rx: 12, fill: '#000', 'fill-opacity': 0.4 }));
      g.appendChild(s('rect', { x: -26, y: -26, width: 52, height: 52, rx: 12, fill: col }));
      g.appendChild(s('rect', { x: -26, y: -26, width: 52, height: 52, rx: 12, fill: 'url(#nxShade)' }));
      g.appendChild(s('rect', { x: -23, y: -24, width: 46, height: 23, rx: 10, fill: 'url(#nxGloss)' }));
      g.appendChild(s('rect', { x: -25.5, y: -25.5, width: 51, height: 51, rx: 11.5, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.4, 'stroke-width': 1 }));
      if (type === 'cwdm') {
        g.appendChild(s('rect', { x: -21.5, y: 12.5, width: 43, height: 9, rx: 3, fill: '#000', 'fill-opacity': 0.4 }));
        ['#a35ae8', '#4a82f0', '#22c0b6', '#5cc93e', '#f2c400', '#f07c1c', '#e84040'].forEach(function (c2, i) {
          g.appendChild(s('rect', { x: -19 + i * 5.4, y: 15, width: 4.2, height: 4, rx: 1, fill: c2 }));
        });
      }
      g.appendChild(glyph(-13, type === 'cwdm' ? -17 : -13, 1.083));
    }
    return g;
  }
  function iconSvg(type, size) {
    var el = s('svg', { width: size, height: size, viewBox: '-34 -32 68 70', 'aria-hidden': 'true' });
    el.appendChild(deviceArt(type, typeColor(type)));
    return el;
  }
  function renderPalette() {
    var list = $('palList'), last = '';
    list.textContent = '';
    Object.keys(TYPES).forEach(function (t) {
      var ty = TYPES[t];
      if (ty.group !== last) { list.appendChild(h('div', { class: 'pal-sec', text: ty.group })); last = ty.group; }
      var b = h('button', { class: 'pal-item', draggable: 'true', title: 'Add ' + ty.label, onclick: function () { var c = viewCenter(); addNode(t, c.x, c.y); },
        ondragstart: function (e) { e.dataTransfer.setData('text/plain', t); e.dataTransfer.effectAllowed = 'copy'; } }, [iconSvg(t, 30), ty.label]);
      list.appendChild(b);
    });
  }

  /* ---------------- inspector ---------------- */
  function beginEdit() { if (!pendingSnap) pendingSnap = snapshot(); }
  function endEdit() { if (pendingSnap) { pushUndo(pendingSnap); pendingSnap = null; scheduleSave(); } }
  /* A form field bound to obj[key]. type: text|number|select|textarea|checkbox. live re-renders canvas while typing. */
  function field(label, obj, key, o) {
    o = o || {};
    var input, kind = o.type || 'text';
    var onInput = function () {
      beginEdit();
      var v = kind === 'checkbox' ? input.checked : input.value;
      if (o.parse) v = o.parse(v);
      obj[key] = v;
      if (o.after) o.after(v);
      refreshLive();
      if (o.liveInspector) { endEdit(); renderInspector(); }
      else if (o.onLive) o.onLive();
    };
    if (kind === 'select') {
      input = h('select', { id: o.id, onchange: function () { onInput(); endEdit(); if (o.rerender !== false) renderInspector(); } });
      (o.options || []).forEach(function (op) {
        if (op.group) {
          var og = h('optgroup', { label: op.group });
          op.items.forEach(function (it) { og.appendChild(h('option', { value: it[0], text: it[1] })); });
          input.appendChild(og);
        } else input.appendChild(h('option', { value: op[0], text: op[1] }));
      });
      input.value = obj[key] == null ? '' : String(obj[key]);
    } else if (kind === 'textarea') {
      input = h('textarea', { id: o.id, rows: 3, placeholder: o.placeholder || '', oninput: onInput, onchange: endEdit, onblur: endEdit });
      input.value = obj[key] || '';
    } else if (kind === 'checkbox') {
      input = h('input', { type: 'checkbox', id: o.id, onchange: function () { onInput(); endEdit(); renderInspector(); } });
      input.checked = !!obj[key];
    } else {
      input = h('input', { type: kind, id: o.id, step: o.step || (kind === 'number' ? 'any' : null), min: o.min, placeholder: o.placeholder || '', spellcheck: 'false', list: o.list,
        oninput: onInput, onchange: function () { endEdit(); if (o.rerenderOnChange) renderInspector(); }, onblur: endEdit });
      input.value = obj[key] == null ? '' : String(obj[key]);
    }
    if (o.disabled) input.disabled = true;
    var wrap = h('label', { class: 'fld' + (kind === 'textarea' ? ' top' : '') }, [h('span', { text: label }), input]);
    if (o.hint) wrap.appendChild(h('div', { class: 'hint', text: o.hint }));
    return wrap;
  }
  var numParse = function (v) { return v === '' ? '' : v; };

  function renderInspector() {
    if (pendingSnap) endEdit();
    Array.prototype.forEach.call($('tabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
    var pane = $('pane'), keep = pane.scrollTop;
    pane.textContent = '';
    if (!cache) derive();
    if (tab === 'props') renderProps(pane);
    else if (tab === 'check') renderChecks(pane);
    else if (tab === 'path') renderPath(pane);
    else if (tab === 'ip') renderIp(pane);
    else if (tab === 'bom') renderBom(pane);
    pane.scrollTop = keep;
  }

  function opticOptions() {
    var groups = {}, order = [];
    Object.keys(OPTICS).forEach(function (k) { var g = OPTICS[k].group; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push([k, OPTICS[k].label]); });
    return order.map(function (g) { return { group: g, items: groups[g] }; });
  }
  function siteList() {
    var dl = h('datalist', { id: 'siteList' }), seen = {};
    P.nodes.forEach(function (n) { if (n.site && !seen[n.site]) { seen[n.site] = 1; dl.appendChild(h('option', { value: n.site })); } });
    return dl;
  }
  function pill(st, text) { return h('span', { class: 'pill ' + st, text: text || ({ ok: 'OK', warn: 'Check', fail: 'Fail', na: 'n/a', info: 'Info' }[st] || st) }); }

  function renderProps(pane) {
    var nodes = P.nodes.filter(function (n) { return sel.nodes.has(n.id); }), links = P.links.filter(function (l) { return sel.links.has(l.id); });
    if (nodes.length === 1 && !links.length) return renderNode(pane, nodes[0]);
    if (links.length === 1 && !nodes.length) return renderLink(pane, links[0]);
    if (nodes.length || links.length) return renderMulti(pane, nodes, links);
    renderProject(pane);
  }

  function renderNode(pane, n) {
    var ty = TYPES[n.type];
    pane.appendChild(h('h3', null, [h('span', { class: 'type-dot', style: 'background:' + nodeColor(n) }), n.name || '(unnamed)']));
    pane.appendChild(h('p', { class: 'sub', text: ty.label + (ty.passive ? ' · passive, adds ' + P.settings.muxLoss + ' dB insertion loss per channel' : '') }));
    pane.appendChild(siteList());
    pane.appendChild(field('Name', n, 'name', { id: 'f-name', onLive: function () { $('pane').querySelector('h3').lastChild.textContent = n.name || '(unnamed)'; } }));
    pane.appendChild(field('Type', n, 'type', { type: 'select', options: Object.keys(TYPES).map(function (k) { return [k, TYPES[k].label]; }) }));
    pane.appendChild(field('Site', n, 'site', { list: 'siteList', placeholder: 'e.g. KL-DC1', hint: 'Devices with the same site are grouped on the canvas.' }));
    pane.appendChild(field('Model', n, 'model', { placeholder: 'Vendor / model' }));
    if (!ty.passive) pane.appendChild(field('Mgmt IP', n, 'mgmt', { placeholder: 'e.g. 192.0.2.10' }));
    if (ty.l3) pane.appendChild(field('Loopback', n, 'loopback', { placeholder: 'Assigned from the IP plan' }));
    pane.appendChild(field('Ports', n, 'ports', { type: 'number', min: 0, step: 1, parse: function (v) { return Math.max(0, parseInt(v, 10) || 0); } }));
    pane.appendChild(field('Location', n, 'location', { placeholder: 'e.g. Perak / Ipoh' }));
    pane.appendChild(field('System / group', n, 'group', { list: 'sysList', placeholder: 'e.g. MINDEFNet or NWC', hint: 'Sets the device\'s colour when Devices by is System. Any name with MINDEF counts as MINDEFNet; NWC or Network Convergence counts as NWC.' }));
    pane.appendChild(h('datalist', { id: 'sysList' }, ['MINDEFNet', 'NWC'].concat(systems().map(function (x) { return x.key; }).filter(function (k) { return k && k !== 'MINDEFNet' && k !== 'NWC'; }))
      .map(function (k) { return h('option', { value: k }); })));
    pane.appendChild(coordFields(n));
    pane.appendChild(coordTools(n));
    pane.appendChild(field('Notes', n, 'notes', { type: 'textarea' }));
    pane.appendChild(field('Simulate failure', n, 'failed', { type: 'checkbox' }));

    var ls = P.links.filter(function (l) { return l.a === n.id || l.b === n.id; });
    pane.appendChild(h('h4', { text: 'Interfaces (' + ls.length + ' / ' + n.ports + ')' }));
    if (!ls.length) pane.appendChild(h('p', { class: 'sub', text: 'Not connected. Drag from the + handle to another device.' }));
    else {
      var tb = h('tbody');
      ls.forEach(function (l) {
        var me = l.a === n.id ? 'a' : 'b', other = cache.nm[me === 'a' ? l.b : l.a], ad = E.p2pAddrs(l), b = cache.budgets[l.id];
        var ip = ad ? (me === 'a' ? ad[0] : ad[1]) + '/' + ad[2] : '';
        tb.appendChild(h('tr', { class: 'click', onclick: function () { sel.links = new Set([l.id]); sel.nodes.clear(); renderCanvas(); renderInspector(); } }, [
          h('td', { class: 'mono', text: cache.ifs[l.id + ':' + me] }),
          h('td', null, [other.name, h('div', { class: 'muted', text: E.optic(l).label })]),
          h('td', { class: 'mono', text: ip }),
          h('td', null, [pill(l.failed ? 'fail' : b.status, l.failed ? 'Down' : null)])
        ]));
      });
      pane.appendChild(h('table', null, [h('thead', null, [h('tr', null, [h('th', { text: 'Port' }), h('th', { text: 'Peer' }), h('th', { text: 'IP' }), h('th', { text: '' })])]), tb]));
    }
    pane.appendChild(h('div', { class: 'btns' }, [
      h('button', { class: 'btn sm', text: 'Duplicate', onclick: duplicateSelection }),
      h('button', { class: 'btn sm', text: 'Centre on canvas', onclick: function () { centerOn(n.x, n.y); } }),
      h('button', { class: 'btn sm danger', text: 'Delete', onclick: deleteSelection })
    ]));
  }

  /* Latitude/longitude inputs. Blank = unknown. Pasting "lat, lng" (as Google Maps copies it) into either box fills both. */
  function coordFields(n) {
    var pair = false;
    var parse = function (key, lim) {
      return function (v) {
        var ll = parseLatLng(v);
        if (ll) { pair = true; n.lat = ll[0]; n.lng = ll[1]; return ll[key === 'lat' ? 0 : 1]; }
        if (String(v).trim() === '') return null;
        var x = geoNum(v, lim);
        return x == null ? n[key] : x;
      };
    };
    var after = function () { if (pair) { pair = false; setTimeout(function () { endEdit(); renderInspector(); }, 0); } };
    return h('div', null, [
      h('div', { class: 'row2' }, [
        field('Latitude', n, 'lat', { placeholder: 'e.g. 3.139003', parse: parse('lat', 90), after: after }),
        field('Longitude', n, 'lng', { placeholder: 'e.g. 101.686855', parse: parse('lng', 180), after: after })
      ]),
      h('div', { class: 'coord-hint', text: 'Paste "lat, lng" (as copied from Google Maps) into either box to fill both.' })
    ]);
  }
  function coordTools(n) {
    var has = n.lat != null && n.lng != null, b = [];
    if (mapProj()) b.push(h('button', { class: 'btn sm', text: 'Pick on map', title: 'Click the map to set this device\'s latitude/longitude and move it there', onclick: function () { startPick(n.id); } }));
    if (has) b.push(h('a', { class: 'btn sm', text: 'Open in Google Maps', href: 'https://www.google.com/maps/search/?api=1&query=' + n.lat + ',' + n.lng, target: '_blank', rel: 'noopener noreferrer', title: 'Check the location in Google Maps (opens your browser)' }));
    if (has) b.push(h('button', { class: 'btn sm', text: 'Clear coordinates', onclick: function () { commit(function () { n.lat = null; n.lng = null; }); } }));
    return h('div', { class: 'btns' }, b);
  }

  /* Pick on map: the next click on the map sets the device's lat/lng (inverse of the map projection) and moves it there. */
  var pickFor = null;
  function startPick(id) {
    pickFor = id;
    svg.classList.add('linking');
    toast('Click the map where ' + (node(id) || {}).name + ' is. Press Esc to cancel.');
  }
  function stopPick() { pickFor = null; svg.classList.remove('linking'); }
  function finishPick(e) {
    var n = node(pickFor), pr = mapProj();
    stopPick();
    if (!n || !pr) return;
    var pt = toWorld(e.clientX, e.clientY);
    var lat = geoNum(pr.lat0 - (pt.y - pr.y0) / pr.k, 90), lng = geoNum(pr.lng0 + (pt.x - pr.x0) / (pr.k * Math.cos(pr.lat0 * Math.PI / 180)), 180);
    if (lat == null || lng == null) return toast('That point is off the map.');
    commit(function () { n.lat = lat; n.lng = lng; n.x = snapV(pt.x); n.y = snapV(pt.y); sel.nodes = new Set([n.id]); sel.links.clear(); });
    toast(n.name + ' set to ' + lat.toFixed(5) + ', ' + lng.toFixed(5) + '.');
  }

  /* Devices table: every device's details in one place, editable in place, with a filter. */
  function showDevices(onlyMissing) {
    var q = h('input', { type: 'search', placeholder: 'Filter by name, location, group or IP', spellcheck: 'false', class: 'dev-q' });
    var miss = h('input', { type: 'checkbox' }); miss.checked = !!onlyMissing;
    var count = h('span', { class: 'muted' });
    var tb = h('tbody');
    var cols = [['name', 'Name', 60], ['location', 'Location', 160], ['group', 'Group', 60], ['site', 'Site', 60], ['lat', 'Latitude', 0], ['lng', 'Longitude', 0], ['mgmt', 'Mgmt IP', 45]];
    function cell(n, c) {
      var key = c[0], geo = key === 'lat' || key === 'lng';
      var inp = h('input', { type: 'text', spellcheck: 'false', class: geo ? 'mono' : null, 'aria-label': c[1] + ' of ' + n.name });
      inp.value = n[key] == null ? '' : String(n[key]);
      inp.onchange = function () {
        var v = inp.value, ll = geo ? parseLatLng(v) : null;
        commit(function () {
          if (ll) { n.lat = ll[0]; n.lng = ll[1]; }
          else if (geo) { var x = String(v).trim() === '' ? null : geoNum(v, key === 'lat' ? 90 : 180); if (x != null || String(v).trim() === '') n[key] = x; }
          else n[key] = String(v).slice(0, c[2]);
        });
        if (geo) { var r = inp.closest('tr'); r.querySelector('[data-k="lat"]').value = n.lat == null ? '' : n.lat; r.querySelector('[data-k="lng"]').value = n.lng == null ? '' : n.lng; r.classList.toggle('dev-miss', n.lat == null || n.lng == null); }
        else if (key === 'name' && !n.name) inp.value = '';
      };
      inp.dataset.k = key;
      return h('td', null, [inp]);
    }
    function draw() {
      var s = q.value.trim().toLowerCase(), shown = 0, rows = [];
      tb.textContent = '';
      P.nodes.forEach(function (n) {
        var noGeo = n.lat == null || n.lng == null;
        if (miss.checked && !noGeo) return;
        if (s && [n.name, n.location, n.group, n.site, n.mgmt, TYPES[n.type].label].join(' ').toLowerCase().indexOf(s) < 0) return;
        shown++;
        if (rows.length >= 500) return;
        rows.push(h('tr', { class: noGeo ? 'dev-miss' : null }, [h('td', { class: 'muted', text: TYPES[n.type].label })].concat(cols.map(function (c) { return cell(n, c); })).concat([
          h('td', null, [h('button', { class: 'btn sm', text: 'Show', title: 'Select and centre on the canvas', onclick: function () { closeDialog(); selectRef({ node: n.id }); } })])
        ])));
      });
      rows.forEach(function (r) { tb.appendChild(r); });
      count.textContent = shown + ' of ' + P.nodes.length + ' devices' + (shown > 500 ? ' (first 500 shown, filter to narrow)' : '');
    }
    q.oninput = draw; miss.onchange = draw;
    var noGeo = P.nodes.filter(function (n) { return n.lat == null || n.lng == null; }).length;
    dialog('Devices', [
      h('p', { class: 'sub', text: 'Edit any detail in place; changes save when you leave the box and can be undone with Ctrl+Z. Paste "lat, lng" into Latitude or Longitude to fill both.' }),
      h('div', { class: 'dev-bar' }, [q, h('label', { class: 'chk' }, [miss, ' Missing coordinates only (' + noGeo + ')']), count]),
      h('div', { class: 'dev-wrap' }, [h('table', { class: 'dev-tbl' }, [h('thead', null, [h('tr', null, [h('th', { text: 'Type' })].concat(cols.map(function (c) { return h('th', { text: c[1] }); })).concat([h('th')]))]), tb])])
    ]);
    $('dlg').classList.add('wide');
    $('dlg').addEventListener('close', function f() { $('dlg').classList.remove('wide'); $('dlg').removeEventListener('close', f); });
    draw();
    q.focus();
  }

  function renderLink(pane, l) {
    var A = cache.nm[l.a], B = cache.nm[l.b], o = E.optic(l), b = cache.budgets[l.id];
    pane.appendChild(h('h3', null, [A.name + ' ↔ ' + B.name]));
    pane.appendChild(h('p', { class: 'sub' }, [o.label + (E.linkRate(l) ? ' · ' + E.fmtRate(E.linkRate(l)) + 'bps' : '') + ' ', pill(l.failed ? 'fail' : b.status, l.failed ? 'Down' : null)]));
    pane.appendChild(field('Medium / optic', l, 'optic', { type: 'select', options: opticOptions(), after: function (v) {
      var no = OPTICS[v];
      if (no.band === 'cwdm' && CAT.CWDM_GRID.indexOf(+l.lambda) < 0) l.lambda = '';
      if (no.band === 'dwdm' && !/^C\d+$/.test(l.lambda)) l.lambda = '';
      if (no.band !== 'cwdm' && no.band !== 'dwdm') l.lambda = '';
    } }));
    if (o.kind !== 'svc') pane.appendChild(field('Length (km)', l, 'km', { type: 'number', min: 0, parse: function (v) { return Math.max(0, parseFloat(v) || 0); }, onLive: updateBudgetBox }));
    if (o.band === 'cwdm') pane.appendChild(field('Wavelength', l, 'lambda', { type: 'select', options: [['', '— choose —']].concat(CAT.CWDM_GRID.map(function (w) { return [String(w), w + ' nm']; })) }));
    if (o.band === 'dwdm') pane.appendChild(field('DWDM channel', l, 'lambda', { type: 'select', options: [['', '— choose —']].concat(CAT.DWDM_GRID.map(function (c) { return [c.ch, c.ch + ' · ' + c.thz + ' THz · ' + c.nm + ' nm']; })) }));
    if (o.kind === 'svc' || o.kind === 'radio' || o.kind === 'circuit') pane.appendChild(field('Capacity (Gbps)', l, 'rate', { type: 'number', min: 0, placeholder: String(o.rate), parse: numParse }));
    if (o.kind === 'oms') {
      pane.appendChild(h('div', { class: 'row2' }, [
        field('Channels', l, 'channels', { type: 'number', min: 1, placeholder: String(o.channels), parse: numParse }),
        field('Gbps / ch', l, 'chRate', { type: 'number', min: 1, placeholder: String(o.chRate), parse: numParse })
      ]));
    }
    if (o.kind === 'fiber' || o.kind === 'oms' || o.kind === 'patch') {
      pane.appendChild(h('div', { class: 'row2' }, [
        field('Connectors', l, 'conn', { type: 'number', min: 0, step: 1, parse: function (v) { return Math.max(0, parseInt(v, 10) || 0); }, onLive: updateBudgetBox }),
        field('Splices', l, 'splices', { type: 'number', min: 0, step: 1, placeholder: 'auto (' + E.autoSplices(E.num(l.km, 0), P.settings) + ')', parse: numParse, onLive: updateBudgetBox })
      ]));
    }
    if (o.kind === 'fiber') {
      pane.appendChild(h('div', { class: 'row2' }, [
        field('Tx (dBm)', l, 'tx', { type: 'number', placeholder: String(o.tx), parse: numParse, onLive: updateBudgetBox }),
        field('Rx sens (dBm)', l, 'sens', { type: 'number', placeholder: String(o.sens), parse: numParse, onLive: updateBudgetBox })
      ]));
    }

    var box = h('div', { id: 'budgetBox' });
    pane.appendChild(box);
    updateBudgetBox();

    if (l.optic === 'span') {
      var chs = E.spanChannels(l, P, cache.nm);
      pane.appendChild(h('h4', { text: 'Channels carried (' + chs.length + ' of 18)' }));
      pane.appendChild(h('p', { class: 'sub', text: chs.length ? chs.map(function (w) { return w + ' nm'; }).join(', ') : 'None yet. Connect client devices to the muxes with CWDM optics.' }));
    }

    pane.appendChild(h('h4', { text: 'Ports and addressing' }));
    pane.appendChild(h('div', { class: 'row2' }, [
      field(A.name.slice(0, 14) + ' port', l, 'ifA', { placeholder: cache.ifs[l.id + ':a'] }),
      field(B.name.slice(0, 14) + ' port', l, 'ifB', { placeholder: cache.ifs[l.id + ':b'] })
    ]));
    if (E.needsP2p(l, cache.nm)) {
      var ad = E.p2pAddrs(l);
      pane.appendChild(field('Subnet', l, 'net', { placeholder: 'e.g. 10.255.0.0/31', rerenderOnChange: true, hint: ad ? A.name + ' ' + ad[0] + ' · ' + B.name + ' ' + ad[1] : 'Leave empty and use IP plan → Assign.' }));
    }
    pane.appendChild(field('Circuit ID', l, 'circuit', { placeholder: 'Carrier or fibre reference' }));
    pane.appendChild(field('Notes', l, 'notes', { type: 'textarea' }));
    pane.appendChild(field('Simulate failure', l, 'failed', { type: 'checkbox' }));
    pane.appendChild(h('div', { class: 'btns' }, [
      h('button', { class: 'btn sm', text: 'Swap ends', onclick: function () { commit(function () { var t = l.a; l.a = l.b; l.b = t; t = l.ifA; l.ifA = l.ifB; l.ifB = t; }); } }),
      h('button', { class: 'btn sm', text: 'Add parallel link', onclick: function () { commit(function () { var c = clone(l); c.id = uid(); c.net = ''; c.ifA = ''; c.ifB = ''; c.failed = false; P.links.push(c); sel.links = new Set([c.id]); }); } }),
      h('button', { class: 'btn sm danger', text: 'Delete', onclick: deleteSelection })
    ]));
  }
  function updateBudgetBox() {
    var box = $('budgetBox'); if (!box) return;
    var l = link(Array.from(sel.links)[0]); if (!l) return;
    var b = E.budget(l, P, E.nodeMap(P));
    box.textContent = '';
    if (b.rows.length) {
      box.appendChild(h('h4', { text: b.channel ? 'End-to-end channel budget' : E.optic(l).kind === 'oms' ? 'Span budget' : 'Link budget' }));
      if (b.channel) {
        var names = [cache.nm[b.channel.links[0].a === b.channel.muxes[0] ? b.channel.links[0].b : b.channel.links[0].a].name].concat(b.channel.muxes.map(function (id) { return cache.nm[id].name; }));
        if (b.channel.complete) { var far = b.channel.far; names.push(cache.nm[b.channel.muxes.indexOf(far.a) >= 0 ? far.b : far.a].name); }
        box.appendChild(h('p', { class: 'sub', text: 'Path: ' + names.join(' → ') + (b.channel.complete ? '' : ' → …') }));
      }
      var tb = h('tbody');
      b.rows.forEach(function (r) { tb.appendChild(h('tr', null, [h('td', { text: r[0] }), h('td', { class: 'muted', text: r[1] }), h('td', { class: 'num', text: typeof r[2] === 'number' ? r[2] + ' dB' : r[2] })])); });
      box.appendChild(h('table', null, [tb]));
    }
    if (b.notes.length) box.appendChild(h('ul', { class: 'notes' }, b.notes.map(function (t) { return h('li', { text: t }); })));
    else if (b.status === 'ok' && b.margin != null) box.appendChild(h('p', { class: 'sub', style: 'margin-top:8px', text: 'Budget OK with ' + b.margin + ' dB margin.' }));
    var p = $('pane').querySelector('.sub .pill');
    if (p) { p.className = 'pill ' + (l.failed ? 'fail' : b.status); p.textContent = l.failed ? 'Down' : ({ ok: 'OK', warn: 'Check', fail: 'Fail', na: 'n/a' }[b.status]); }
  }

  function renderMulti(pane, nodes, links) {
    pane.appendChild(h('h3', { text: (nodes.length + links.length) + ' items selected' }));
    pane.appendChild(h('p', { class: 'sub', text: nodes.length + ' devices, ' + links.length + ' links' }));
    if (nodes.length) {
      var tmp = { site: '' };
      var inp = field('Set site', tmp, 'site', { list: 'siteList', placeholder: 'Site for all selected devices' });
      pane.appendChild(siteList());
      pane.appendChild(inp);
      pane.appendChild(h('div', { class: 'btns' }, [
        h('button', { class: 'btn sm', text: 'Apply site', onclick: function () { commit(function () { nodes.forEach(function (n) { n.site = tmp.site; }); }); } }),
        h('button', { class: 'btn sm', text: 'Align horizontally', onclick: function () { commit(function () { var y = snapV(nodes.reduce(function (a, n) { return a + n.y; }, 0) / nodes.length); nodes.forEach(function (n) { n.y = y; }); }); } }),
        h('button', { class: 'btn sm', text: 'Align vertically', onclick: function () { commit(function () { var x = snapV(nodes.reduce(function (a, n) { return a + n.x; }, 0) / nodes.length); nodes.forEach(function (n) { n.x = x; }); }); } }),
        h('button', { class: 'btn sm', text: 'Distribute evenly', onclick: function () { commit(function () {
          var horiz = (Math.max.apply(null, nodes.map(function (n) { return n.x; })) - Math.min.apply(null, nodes.map(function (n) { return n.x; }))) >= (Math.max.apply(null, nodes.map(function (n) { return n.y; })) - Math.min.apply(null, nodes.map(function (n) { return n.y; })));
          var k = horiz ? 'x' : 'y', srt = nodes.slice().sort(function (a, b) { return a[k] - b[k]; }), lo = srt[0][k], hi = srt[srt.length - 1][k];
          srt.forEach(function (n, i) { n[k] = snapV(lo + (hi - lo) * i / Math.max(1, srt.length - 1)); });
        }); } }),
        h('button', { class: 'btn sm', text: 'Duplicate', onclick: duplicateSelection })
      ]));
    }
    if (links.length) {
      var tmpL = { optic: '' };
      var opts = [{ group: 'Keep', items: [['', '— keep each —']] }].concat(opticOptions());
      pane.appendChild(field('Set optic', tmpL, 'optic', { type: 'select', options: opts, rerender: false }));
      pane.appendChild(h('div', { class: 'btns' }, [h('button', { class: 'btn sm', text: 'Apply to ' + links.length + ' links', onclick: function () { if (tmpL.optic) commit(function () { links.forEach(function (l) { l.optic = tmpL.optic; }); }); } })]));
    }
    pane.appendChild(h('div', { class: 'btns' }, [h('button', { class: 'btn sm danger', text: 'Delete selected', onclick: deleteSelection })]));
  }

  function renderProject(pane) {
    var b = E.bom(P), cap = 0;
    P.links.forEach(function (l) { if (E.isPhysical(l)) cap += E.linkRate(l); });
    pane.appendChild(h('h3', { text: 'Design' }));
    pane.appendChild(h('p', { class: 'sub', text: 'Select a device or link to edit it. These settings apply to the whole design.' }));
    pane.appendChild(h('div', { class: 'stat-grid' }, [
      stat(P.nodes.length, 'devices'), stat(P.links.length, 'links'), stat(E.r2(b.fiber.SMF + b.fiber.MMF), 'km fibre'),
      stat(Object.keys(P.nodes.reduce(function (a, n) { if (n.site) a[n.site] = 1; return a; }, {})).length, 'sites'),
      stat(P.nodes.filter(function (n) { return TYPES[n.type].l3; }).length, 'routed'), stat(E.fmtRate(cap) || '0', 'link capacity')
    ]));
    var st = P.settings;
    var after = function () { refreshLive(); };
    pane.appendChild(h('h4', { text: 'Optical budget assumptions' }));
    pane.appendChild(h('div', { class: 'row2' }, [
      field('1310 dB/km', st, 'attn1310', { type: 'number', min: 0, parse: parseFloatOr(0.35), after: after }),
      field('1550 dB/km', st, 'attn1550', { type: 'number', min: 0, parse: parseFloatOr(0.25), after: after })
    ]));
    pane.appendChild(h('div', { class: 'row2' }, [
      field('MMF dB/km', st, 'attn850', { type: 'number', min: 0, parse: parseFloatOr(3), after: after }),
      field('Connector dB', st, 'connLoss', { type: 'number', min: 0, parse: parseFloatOr(0.5), after: after })
    ]));
    pane.appendChild(h('div', { class: 'row2' }, [
      field('Splice dB', st, 'spliceLoss', { type: 'number', min: 0, parse: parseFloatOr(0.1), after: after }),
      field('Reel km', st, 'spliceEveryKm', { type: 'number', min: 0, parse: parseFloatOr(4), after: after })
    ]));
    pane.appendChild(h('div', { class: 'row2' }, [
      field('CWDM mux dB', st, 'muxLoss', { type: 'number', min: 0, parse: parseFloatOr(2.5), after: after }),
      field('Margin dB', st, 'margin', { type: 'number', min: 0, parse: parseFloatOr(3), after: after })
    ]));
    pane.appendChild(field('Max DWDM span loss (dB)', st, 'maxSpanLoss', { type: 'number', min: 0, parse: parseFloatOr(25), after: after }));
    pane.appendChild(h('p', { class: 'sub', text: 'Optic power levels are typical planning values. Check the datasheet of the module you deploy and override Tx and sensitivity per link when they differ.' }));
    pane.appendChild(h('h4', { text: 'Getting started' }));
    pane.appendChild(h('ul', { class: 'notes' }, [
      'Tap or drag a device from the palette onto the canvas.',
      'Drag from a device\'s + handle to another device to connect them, or use the Link tool (L).',
      'Give devices a site to group them. Shift+drag to select several.',
      'Checks lists budget failures, port and IP conflicts and single points of failure.',
      'Resilience finds diverse paths; Alt+click a link (or tick Simulate failure) to see the impact of an outage.'
    ].map(function (t) { return h('li', { text: t }); })));
  }
  function parseFloatOr(d) { return function (v) { var n = parseFloat(v); return isFinite(n) && n >= 0 ? n : d; }; }
  function stat(v, l) { return h('div', { class: 'stat' }, [h('div', { class: 'v', text: String(v) }), h('div', { class: 'l', text: l })]); }

  function selectRef(ref) {
    if (!ref) return;
    sel.nodes.clear(); sel.links.clear();
    if (ref.node && node(ref.node)) { sel.nodes.add(ref.node); var n = node(ref.node); centerOn(n.x, n.y); }
    if (ref.link && link(ref.link)) { sel.links.add(ref.link); var l = link(ref.link), A = node(l.a), B = node(l.b); centerOn((A.x + B.x) / 2, (A.y + B.y) / 2); }
    tab = 'props'; renderCanvas(); renderInspector();
  }

  function renderChecks(pane) {
    var iss = cache.issues, cnt = { fail: 0, warn: 0, info: 0 };
    iss.forEach(function (i) { cnt[i.sev] = (cnt[i.sev] || 0) + 1; });
    pane.appendChild(h('h3', { text: 'Design checks' }));
    pane.appendChild(h('p', { class: 'sub', text: cnt.fail + ' errors · ' + cnt.warn + ' warnings · ' + cnt.info + ' notes. Click an item to find it.' }));
    var order = { fail: 0, warn: 1, info: 2, ok: 3 };
    iss.slice().sort(function (a, b) { return order[a.sev] - order[b.sev]; }).forEach(function (i) {
      pane.appendChild(h('div', { class: 'issue' + (i.ref ? ' click' : ''), onclick: i.ref ? function () { selectRef(i.ref); } : null }, [
        pill(i.sev, { fail: 'Error', warn: 'Warn', info: 'Note', ok: 'OK' }[i.sev]), h('div', { text: i.msg })
      ]));
    });
    var failed = P.links.filter(function (l) { return l.failed; }).length + P.nodes.filter(function (n) { return n.failed; }).length;
    if (failed) pane.appendChild(h('div', { class: 'btns' }, [h('button', { class: 'btn sm', text: 'Restore all ' + failed + ' simulated failures', onclick: function () { commit(function () { P.links.forEach(function (l) { l.failed = false; }); P.nodes.forEach(function (n) { n.failed = false; }); }); } })]));
  }

  function renderPath(pane) {
    pane.appendChild(h('h3', { text: 'Resilience and paths' }));
    pane.appendChild(h('p', { class: 'sub', text: 'Find the best path between two devices and a diverse backup that avoids its links (and transit devices where possible). Simulated failures are taken into account.' }));
    var opts = [['', '— choose —']].concat(P.nodes.slice().sort(function (a, b) { return String(a.name).localeCompare(b.name); }).map(function (n) { return [n.id, n.name]; }));
    if (!node(pathForm.from) && sel.nodes.size >= 1) pathForm.from = Array.from(sel.nodes)[0];
    if (!node(pathForm.to) && sel.nodes.size >= 2) pathForm.to = Array.from(sel.nodes)[1];
    var mk = function (lbl, key) { var f = field(lbl, pathForm, key, { type: 'select', options: opts, rerender: false }); return f; };
    pane.appendChild(mk('From', 'from'));
    pane.appendChild(mk('To', 'to'));
    pane.appendChild(field('Optimise for', pathForm, 'metric', { type: 'select', options: [['km', 'Shortest distance'], ['hops', 'Fewest hops'], ['latency', 'Lowest latency']], rerender: false }));
    var out = h('div');
    pane.appendChild(h('div', { class: 'btns' }, [h('button', { class: 'btn primary sm', text: 'Find paths', onclick: function () { runPath(out); } }), hl ? h('button', { class: 'btn sm', text: 'Clear highlight', onclick: clearHighlight }) : null]));
    pane.appendChild(out);
    if (hl && hl.from === pathForm.from && hl.to === pathForm.to) showPaths(out, hl);

    // network-wide resilience summary
    if (P.nodes.length >= 3) {
      var phys = E.adjacency(P, { physical: true }).adj, cb = E.cutsAndBridges(phys), comps = E.components(phys);
      pane.appendChild(h('h4', { text: 'Physical resilience' }));
      pane.appendChild(h('div', { class: 'stat-grid' }, [stat(comps.length, comps.length === 1 ? 'island' : 'islands'), stat(Object.keys(cb.cut).length, 'cut devices'), stat(Object.keys(cb.bridges).length, 'bridge links')]));
      var cuts = Object.keys(cb.cut), bridges = P.links.filter(function (l) { return cb.bridges[l.id]; });
      if (cuts.length || bridges.length) {
        var tb = h('tbody');
        cuts.forEach(function (id) { tb.appendChild(h('tr', { class: 'click', onclick: function () { selectRef({ node: id }); } }, [h('td', { text: 'Device' }), h('td', { text: cache.nm[id].name })])); });
        bridges.forEach(function (l) { tb.appendChild(h('tr', { class: 'click', onclick: function () { selectRef({ link: l.id }); } }, [h('td', { text: 'Link' }), h('td', { text: cache.nm[l.a].name + ' ↔ ' + cache.nm[l.b].name })])); });
        pane.appendChild(h('p', { class: 'sub', text: 'Each of these is a single point of failure: losing it splits the network. Add a diverse route to remove it.' }));
        pane.appendChild(h('table', null, [tb]));
      } else pane.appendChild(h('p', { class: 'sub', text: 'No single points of failure: every device has two physically diverse routes.' }));
    }
  }
  function runPath(out) {
    if (!pathForm.from || !pathForm.to || pathForm.from === pathForm.to) { toast('Choose two different devices.'); return; }
    var r = E.diversePaths(P, pathForm.from, pathForm.to, pathForm.metric);
    hl = { primary: r.primary, backup: r.backup, nodeDiverse: r.nodeDiverse, from: pathForm.from, to: pathForm.to };
    renderCanvas(); renderInspector();
  }
  function showPaths(out, r) {
    if (!r.primary) { out.appendChild(h('div', { class: 'issue' }, [pill('fail', 'None'), h('div', { text: 'No path between these devices' + (P.links.some(function (l) { return l.failed; }) ? ' with the simulated failures.' : '.') })])); return; }
    function box(title, p, col, note) {
      return h('div', { class: 'path-box' }, [
        h('div', { class: 'hd' }, [h('span', { class: 'sw', style: 'background:' + col }), title]),
        h('div', { class: 'path-seq', text: p.nodes.map(function (id) { return cache.nm[id].name; }).join(' → ') }),
        h('div', { class: 'stat-grid' }, [stat(p.km, 'km'), stat(p.hops, 'hops'), stat(p.latency, 'ms one-way')]),
        h('div', { class: 'sub', text: 'Bottleneck: ' + (E.fmtRate(p.bottleneck) || 'n/a') + (note ? ' · ' + note : '') })
      ]);
    }
    out.appendChild(box('Primary path', r.primary, C.good));
    if (r.backup) out.appendChild(box('Diverse backup', r.backup, C.s2, r.nodeDiverse ? 'link and node diverse' : 'link diverse only: shares a transit device'));
    else out.appendChild(h('div', { class: 'issue' }, [pill('warn', 'Risk'), h('div', { text: 'No diverse backup: a single link failure on the primary path cuts this service.' })]));
  }
  function clearHighlight() { hl = null; renderCanvas(); renderInspector(); }

  function renderIp(pane) {
    var st = P.settings;
    pane.appendChild(h('h3', { text: 'IP plan' }));
    pane.appendChild(h('p', { class: 'sub', text: 'Routed devices (routers, L3 switches, firewalls) get a /32 loopback; every link between two of them gets a /31. Use a logical service link to give routers an adjacency across CWDM/DWDM transport.' }));
    pane.appendChild(field('P2P pool', st, 'p2pPool', { placeholder: '10.255.0.0/24' }));
    pane.appendChild(field('Loopback pool', st, 'loopPool', { placeholder: '10.0.0.0/24' }));
    pane.appendChild(h('div', { class: 'btns' }, [
      h('button', { class: 'btn primary sm', text: 'Assign missing', onclick: function () { var r; commit(function () { r = E.assignIps(P, false); }); toast(r.assigned + ' addresses assigned' + (r.exhausted.length ? '; problem: ' + r.exhausted.join(', ') : '.')); } }),
      h('button', { class: 'btn sm', text: 'Renumber all', onclick: function () { var r; commit(function () { r = E.assignIps(P, true); }); toast('Renumbered: ' + r.assigned + ' addresses' + (r.exhausted.length ? '; problem: ' + r.exhausted.join(', ') : '.')); } }),
      h('button', { class: 'btn sm', text: 'Export CSV', onclick: exportIpCsv })
    ]));
    var lo = P.nodes.filter(function (n) { return TYPES[n.type].l3; });
    pane.appendChild(h('h4', { text: 'Loopbacks (' + lo.length + ')' }));
    var tb = h('tbody');
    lo.forEach(function (n) { tb.appendChild(h('tr', { class: 'click', onclick: function () { selectRef({ node: n.id }); } }, [h('td', { text: n.name }), h('td', { class: 'mono', text: n.loopback || '—' }), h('td', { class: 'mono muted', text: n.mgmt || '' })])); });
    pane.appendChild(h('table', null, [h('thead', null, [h('tr', null, [h('th', { text: 'Device' }), h('th', { text: 'Loopback' }), h('th', { text: 'Mgmt' })])]), tb]));
    var ls = P.links.filter(function (l) { return E.needsP2p(l, cache.nm); });
    pane.appendChild(h('h4', { text: 'Point-to-point links (' + ls.length + ')' }));
    var tb2 = h('tbody');
    ls.forEach(function (l) {
      var ad = E.p2pAddrs(l);
      tb2.appendChild(h('tr', { class: 'click', onclick: function () { selectRef({ link: l.id }); } }, [
        h('td', null, [cache.nm[l.a].name, h('div', { class: 'mono muted', text: cache.ifs[l.id + ':a'] + (ad ? ' ' + ad[0] : '') })]),
        h('td', null, [cache.nm[l.b].name, h('div', { class: 'mono muted', text: cache.ifs[l.id + ':b'] + (ad ? ' ' + ad[1] : '') })]),
        h('td', { class: 'mono', text: l.net || '—' })
      ]));
    });
    pane.appendChild(h('table', null, [h('thead', null, [h('tr', null, [h('th', { text: 'A end' }), h('th', { text: 'B end' }), h('th', { text: 'Subnet' })])]), tb2]));
  }

  function renderBom(pane) {
    var b = E.bom(P);
    pane.appendChild(h('h3', { text: 'Bill of materials' }));
    pane.appendChild(h('p', { class: 'sub', text: 'Quantities derived from the design. Optics count one per active link end; passive mux ports need none.' }));
    pane.appendChild(h('div', { class: 'btns' }, [h('button', { class: 'btn sm', text: 'Export BOM CSV', onclick: exportBomCsv }), h('button', { class: 'btn sm', text: 'Export link schedule CSV', onclick: exportLinksCsv })]));
    pane.appendChild(h('h4', { text: 'Devices' }));
    var tb = h('tbody');
    b.devices.forEach(function (d) { tb.appendChild(h('tr', null, [h('td', { text: d.type }), h('td', { class: 'muted', text: d.model || '—' }), h('td', { class: 'num', text: d.qty })])); });
    pane.appendChild(h('table', null, [h('thead', null, [h('tr', null, [h('th', { text: 'Type' }), h('th', { text: 'Model' }), h('th', { class: 'num', text: 'Qty' })])]), tb]));
    pane.appendChild(h('h4', { text: 'Optics' }));
    var tb2 = h('tbody');
    b.optics.forEach(function (o) { tb2.appendChild(h('tr', null, [h('td', { text: o.label }), h('td', { class: 'num', text: o.qty })])); });
    if (!b.optics.length) tb2.appendChild(h('tr', null, [h('td', { class: 'muted', text: 'No pluggable optics yet.' }), h('td')]));
    pane.appendChild(h('table', null, [tb2]));
    if (b.circuits.length) {
      pane.appendChild(h('h4', { text: 'Circuits and radio hops' }));
      pane.appendChild(h('table', null, [h('tbody', null, b.circuits.map(function (c) { return h('tr', null, [h('td', { text: c.label }), h('td', { class: 'num', text: c.qty })]); }))]));
    }
    pane.appendChild(h('h4', { text: 'Cabling' }));
    pane.appendChild(h('table', null, [h('tbody', null, [
      h('tr', null, [h('td', { text: 'Single-mode fibre' }), h('td', { class: 'num', text: b.fiber.SMF + ' km' })]),
      h('tr', null, [h('td', { text: 'Multimode fibre' }), h('td', { class: 'num', text: b.fiber.MMF + ' km' })]),
      h('tr', null, [h('td', { text: 'Copper' }), h('td', { class: 'num', text: Math.round(b.copper * 1000) + ' m' })]),
      h('tr', null, [h('td', { text: 'Connector pairs' }), h('td', { class: 'num', text: b.connectors })]),
      h('tr', null, [h('td', { text: 'Fusion splices' }), h('td', { class: 'num', text: b.splices })])
    ])]));
  }

  /* ---------------- export / import ---------------- */
  function fileBase() { return (P.name || 'design').replace(/[^\w.-]+/g, '_').slice(0, 60) || 'design'; }
  function download(name, mime, data) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function csvCell(v) {
    var s2 = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s2)) s2 = "'" + s2; // keep spreadsheets from evaluating cells
    return /[",\n]/.test(s2) ? '"' + s2.replace(/"/g, '""') + '"' : s2;
  }
  function csv(rows) { return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n'; }
  function exportJson() {
    saveNow();
    var o = clone(P); o.format = FORMAT; o.version = FORMAT_VERSION; o.exported = new Date().toISOString();
    download(fileBase() + '.netcomx.json', 'application/json', JSON.stringify(o, null, 2));
  }
  function exportBomCsv() {
    var b = E.bom(P), rows = [['Category', 'Item', 'Model', 'Quantity', 'Unit']];
    b.devices.forEach(function (d) { rows.push(['Device', d.type, d.model, d.qty, 'ea']); });
    b.optics.forEach(function (o) { rows.push(['Optic', o.label, '', o.qty, 'ea']); });
    b.circuits.forEach(function (o) { rows.push(['Circuit', o.label, '', o.qty, 'ea']); });
    rows.push(['Cabling', 'Single-mode fibre', '', b.fiber.SMF, 'km'], ['Cabling', 'Multimode fibre', '', b.fiber.MMF, 'km'], ['Cabling', 'Copper', '', Math.round(b.copper * 1000), 'm'],
      ['Cabling', 'Connector pairs', '', b.connectors, 'ea'], ['Cabling', 'Fusion splices', '', b.splices, 'ea']);
    download(fileBase() + '-bom.csv', 'text/csv', csv(rows));
  }
  function exportLinksCsv() {
    derive();
    var rows = [['A device', 'A port', 'B device', 'B port', 'Medium / optic', 'Capacity', 'Wavelength', 'Length km', 'Connectors', 'Splices', 'Loss dB', 'Expected Rx dBm', 'Margin dB', 'Status', 'Subnet', 'Circuit ID', 'Notes']];
    P.links.forEach(function (l) {
      var b = cache.budgets[l.id];
      rows.push([cache.nm[l.a].name, cache.ifs[l.id + ':a'], cache.nm[l.b].name, cache.ifs[l.id + ':b'], E.optic(l).label, E.fmtRate(E.linkRate(l)), l.lambda, l.km, l.conn,
        l.splices === '' ? E.autoSplices(E.num(l.km, 0), P.settings) : l.splices, b.loss == null ? '' : b.loss, b.rx == null ? '' : b.rx, b.margin == null ? '' : b.margin, l.failed ? 'down (simulated)' : b.status, l.net, l.circuit, l.notes]);
    });
    download(fileBase() + '-links.csv', 'text/csv', csv(rows));
  }
  function exportIpCsv() {
    derive();
    var rows = [['Device', 'Interface', 'Address', 'Peer device', 'Peer interface', 'Subnet']];
    P.nodes.forEach(function (n) { if (n.loopback) rows.push([n.name, 'loopback0', n.loopback, '', '', '']); });
    P.links.forEach(function (l) {
      var ad = E.p2pAddrs(l); if (!ad) return;
      rows.push([cache.nm[l.a].name, cache.ifs[l.id + ':a'], ad[0] + '/' + ad[2], cache.nm[l.b].name, cache.ifs[l.id + ':b'], l.net]);
      rows.push([cache.nm[l.b].name, cache.ifs[l.id + ':b'], ad[1] + '/' + ad[2], cache.nm[l.a].name, cache.ifs[l.id + ':a'], l.net]);
    });
    download(fileBase() + '-ip-plan.csv', 'text/csv', csv(rows));
  }
  /* Builds a standalone SVG of the design (no UI handles) at 1:1 scale. */
  function buildSvg() {
    var keepSel = { n: sel.nodes, l: sel.links }, keepFrom = linkFrom;
    sel.nodes = new Set(); sel.links = new Set(); linkFrom = null;
    var k = view.k; view.k = 1; renderCanvas(); view.k = k;
    var b = bbox(P.nodes);
    var pad = 20, w = b.x1 - b.x0 + pad * 2, hh = b.y1 - b.y0 + pad * 2 + 30;
    var out = s('svg', { xmlns: SVGNS, width: Math.round(w), height: Math.round(hh), viewBox: (b.x0 - pad) + ' ' + (b.y0 - pad - 30) + ' ' + w + ' ' + hh, 'font-family': 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' });
    out.appendChild($('artDefs').cloneNode(true));
    out.appendChild(s('rect', { x: b.x0 - pad, y: b.y0 - pad - 30, width: w, height: hh, fill: C.page }));
    out.appendChild(stext(P.name + ' — NetcomX Network Designer', { x: b.x0, y: b.y0 - pad - 6, fill: C.ink2, 'font-size': 13, 'font-weight': 600 }));
    var g = world.cloneNode(true);
    g.removeAttribute('transform');
    Array.prototype.forEach.call(g.querySelectorAll('.ui-only, .far-dot'), function (el) { el.remove(); });
    Array.prototype.forEach.call(g.querySelectorAll('[data-node],[data-link]'), function (el) { el.removeAttribute('data-node'); el.removeAttribute('data-link'); el.removeAttribute('class'); });
    out.appendChild(g);
    sel.nodes = keepSel.n; sel.links = keepSel.l; linkFrom = keepFrom; renderCanvas();
    return { text: new XMLSerializer().serializeToString(out), w: w, h: hh };
  }
  function exportSvg() { if (!P.nodes.length) return toast('Nothing to export yet.'); download(fileBase() + '.svg', 'image/svg+xml', buildSvg().text); }
  function exportPng() {
    if (!P.nodes.length) return toast('Nothing to export yet.');
    var r = buildSvg(), scale = Math.min(2, 8000 / Math.max(r.w, r.h));
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = Math.round(r.w * scale); c.height = Math.round(r.h * scale);
      var ctx = c.getContext('2d'); ctx.scale(scale, scale); ctx.drawImage(img, 0, 0, r.w, r.h);
      try { c.toBlob(function (blob) { if (blob) download(fileBase() + '.png', 'image/png', blob); else toast('PNG export failed; use SVG instead.'); }, 'image/png'); }
      catch (e) { toast('PNG export is blocked by this browser; use SVG instead.'); }
    };
    img.onerror = function () { toast('PNG export failed; use SVG instead.'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.text);
  }
  function importFile(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast('That file is too large for a design (over 10 MB).'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var raw = JSON.parse(rd.result), conv = null;
        if (E.isNetworkMap(raw)) {
          conv = E.fromNetworkMap(raw); raw = conv;
          if (Object.keys(conv.report.systems).length) raw.settings = { nodeColor: 'system' };
        }
        var p = sanitize(raw);
        if (localStorage.getItem(LS_P + p.id)) p.id = uid(); // never overwrite an existing design silently
        p.view = { x: 0, y: 0, k: 1 };
        saveNow();
        openProject(p);
        fit();
        toast('Imported "' + p.name + '": ' + p.nodes.length + ' devices, ' + p.links.length + ' links' + (conv ? ' (converted from network-map JSON; links are carrier circuits until you set optics)' : '') + '.');
        if (conv) showImportReport(conv.report, p);
      } catch (e) { toast('Import failed: ' + (e.message || 'not valid JSON')); }
    };
    rd.readAsText(file);
  }

  function showImportReport(r, p) {
    var tb = h('tbody');
    Object.keys(r.types).forEach(function (k) { tb.appendChild(h('tr', null, [h('td', { text: k }), h('td', { class: 'num', text: r.types[k] })])); });
    dialog('Imported "' + p.name + '"', [
      h('p', { class: 'muted', text: p.nodes.length + ' devices and ' + p.links.length + ' links were converted. The design is stored in this browser only.' }),
      h('table', null, [tb]),
      Object.keys(r.systems || {}).length ? h('p', { text: 'Systems: ' + Object.keys(r.systems).map(function (k) { return (SYS_LABEL[k] || k) + ' ' + r.systems[k]; }).join(', ') +
        '. Devices are coloured by system (MINDEFNet blue, NWC orange); click a system in the legend to show only that one, or switch Devices by back to Type.' }) : null,
      h('ul', { class: 'notes' }, [
        'Positions come from the saved diagram (' + r.positions + ' devices); the rest use their map x/y.',
        'Each link keeps its capacity and straight-line length and is a carrier circuit with no optical budget. Change its medium/optic once the physical route is known.',
        'Latitude/longitude, location and group become editable device details; source notes go in each device\'s notes.'
      ].map(function (t) { return h('li', { text: t }); }))
    ]);
  }

  /* ---------------- dialogs ---------------- */
  function dialog(title, content, foot) {
    var d = $('dlg'), body = $('dlgBody');
    body.textContent = '';
    body.appendChild(h('h3', { text: title }));
    content.forEach(function (c) { body.appendChild(c); });
    body.appendChild(h('div', { class: 'dlg-foot' }, (foot || []).concat([h('button', { class: 'btn', text: 'Close', onclick: function () { d.close(); } })])));
    if (!d.open) d.showModal();
  }
  function closeDialog() { $('dlg').close(); }

  function showExport() {
    var item = function (t, sub, fn) { return h('button', { class: 'btn', onclick: function () { closeDialog(); fn(); } }, [t, h('span', { text: sub })]); };
    dialog('Export', [h('div', { class: 'menu-list' }, [
      item('Design file (JSON)', 'Full design to back up, share or import into NetcomX on another device.', exportJson),
      item('Diagram (SVG)', 'Vector drawing for documents and Visio/draw.io import.', exportSvg),
      item('Diagram (PNG)', 'High-resolution image.', exportPng),
      item('Link schedule (CSV)', 'Every link with ports, optic, length, loss, margin and circuit ID.', exportLinksCsv),
      item('Bill of materials (CSV)', 'Devices, optics and cabling quantities.', exportBomCsv),
      item('IP plan (CSV)', 'Loopbacks and point-to-point addressing per interface.', exportIpCsv)
    ])]);
  }

  /* Automatic layout: tidy (force-directed) or geographic (from lat/lng). Moves the selection when two or more devices are selected. */
  function showArrange() {
    if (P.nodes.length < 2) return toast('Add some devices first.');
    var ids = sel.nodes.size >= 2 ? Array.from(sel.nodes) : null, count = ids ? ids.length : P.nodes.length;
    var root = sel.nodes.size === 1 ? Array.from(sel.nodes)[0] : null;
    var geo = P.nodes.filter(function (n) { return (!ids || sel.nodes.has(n.id)) && n.lat != null && n.lng != null; }).length;
    function run(mode) {
      closeDialog();
      commit(function () {
        var list = P.nodes.map(function (n) { return { id: n.id, name: n.name, sub: n.model || TYPES[n.type].label, x: n.x, y: n.y, lat: n.lat, lng: n.lng }; });
        var st = P.settings, proj = null;
        if (mode === 'map') {
          // reuse the stored projection when arranging part of a map, so it stays on the same map
          proj = st.mapK > 0 && ids ? { k: st.mapK, lng0: st.mapLng0, lat0: st.mapLat0, x0: st.mapX0, y0: st.mapY0 }
            : E.mapProjection(list.filter(function (n) { return !ids || sel.nodes.has(n.id); }), { origin: viewCenter() });
          st.mapK = proj.k; st.mapLng0 = proj.lng0; st.mapLat0 = proj.lat0; st.mapX0 = proj.x0; st.mapY0 = proj.y0; st.basemap = 'my';
        } else if (!ids) { st.basemap = ''; st.mapK = 0; }
        var pos = E.autoLayout(list, P.links, { mode: mode, move: ids, root: root, proj: proj, land: mode === 'map' ? onLand : null, snap: st.snap !== false });
        P.nodes.forEach(function (n) { var q = pos[n.id]; if (q) { n.x = q.x; n.y = q.y; } });
        st.linkStyle = mode === 'tree' ? 'elbow' : 'straight';
      });
      $('linkStyle').value = P.settings.linkStyle; syncMapUi();
      if (mode === 'tree' && !ids) { var r = node(root) || null; if (r) { view.k = 0.6; centerOn(r.x, r.y); } else fit(); } else fit();
      var noGeo = mode === 'map' ? P.nodes.filter(function (n) { return (!ids || sel.nodes.has(n.id)) && (n.lat == null || n.lng == null); }) : [];
      toast('Arranged ' + count + ' devices. Press Ctrl+Z to undo.' + (noGeo.length ? ' ' + noGeo.length + ' without latitude/longitude ' + (noGeo.length === 1 ? 'was' : 'were') + ' placed next to a connected device: ' +
        noGeo.slice(0, 3).map(function (n) { return n.name; }).join(', ') + (noGeo.length > 3 ? '…' : '') + '. Add coordinates in Properties or Devices.' : ''));
    }
    var item = function (t, sub, fn, off) { return h('button', { class: 'btn', disabled: off, onclick: fn }, [t, h('span', { text: sub })]); };
    var rootName = root ? node(root).name : '';
    dialog('Arrange devices', [
      h('p', { class: 'muted', text: (ids ? 'Rearranges the ' + count + ' selected devices; the others stay where they are. ' : 'Rearranges all ' + count + ' devices. ') +
        'Devices and labels are spread so nothing overlaps. You can undo it.' }),
      h('div', { class: 'menu-list' }, [
        item('Tree layout (map order)', (root ? 'Centred on ' + rootName + '. ' : 'Centred on the most central device (select one device first to choose it). ') +
          'Branches to the west go left and to the east go right, ordered north to south, with right-angle links like a mind map.', function () { run('tree'); }),
        item('Tidy layout', 'Untangles the current drawing into a clear tree or mesh with straight links.', function () { run('tidy'); }),
        item('Geographic layout (Malaysia map)', geo >= 2 ? 'Puts devices at their real latitude/longitude on a map of Malaysia with state borders (' + geo + ' have lat/lng). Devices in the same town are spread just enough not to overlap; a dot marks each exact location.' : 'Needs devices with latitude/longitude, such as an imported network map.', function () { run('map'); }, geo < 2)
      ])]);
  }

  function showProjects() {
    saveNow();
    var ix = readIndex();
    var list = h('div');
    ix.forEach(function (r) {
      var cur = r.id === P.id;
      list.appendChild(h('div', { class: 'proj-row' + (cur ? ' cur' : '') }, [
        h('div', { class: 'grow' }, [h('div', { class: 'nm', text: r.name }), h('div', { class: 'muted', style: 'font-size:12px', text: r.nodes + ' devices · ' + r.links + ' links · ' + new Date(r.updated).toLocaleString() })]),
        cur ? h('span', { class: 'muted', text: 'Open' }) : h('button', { class: 'btn sm', text: 'Open', onclick: function () { var p = loadProject(r.id); if (p) { closeDialog(); openProject(p); } else toast('That design could not be read.'); } }),
        h('button', { class: 'btn sm', text: 'Copy', onclick: function () { var p = loadProject(r.id); if (!p) return; p.id = uid(); p.name = r.name + ' (copy)'; p.created = Date.now(); localStorage.setItem(LS_P + p.id, JSON.stringify(p)); var ix2 = readIndex(); ix2.unshift({ id: p.id, name: p.name, updated: Date.now(), nodes: p.nodes.length, links: p.links.length }); writeIndex(ix2); showProjects(); } }),
        h('button', { class: 'btn sm danger', text: 'Delete', onclick: function () {
          if (!confirm('Delete "' + r.name + '" from this browser? Export it first if you need a copy.')) return;
          localStorage.removeItem(LS_P + r.id); writeIndex(readIndex().filter(function (x) { return x.id !== r.id; }));
          if (cur) { var nx = readIndex()[0]; openProject((nx && loadProject(nx.id)) || newProject()); }
          showProjects();
        } })
      ]));
    });
    dialog('Designs in this browser', [h('p', { class: 'muted', text: 'Designs are saved automatically in this browser only. Export a JSON file to back up or move a design.' }), list],
      [h('button', { class: 'btn primary', text: 'New design', onclick: function () { saveNow(); closeDialog(); openProject(newProject('Untitled design')); } })]);
  }

  /* Templates insert generic starting topologies around the view centre. */
  var TEMPLATES = [
    { id: 'ring', name: 'Core ring', sub: '6 core routers in a 100G ring with a dual-homed ISP.', build: function (cx, cy) {
      var ns = [], R = 200;
      for (var i = 0; i < 6; i++) { var a = -Math.PI / 2 + i * Math.PI / 3; ns.push(makeNode('core', cx + Math.cos(a) * R * 1.3, cy + Math.sin(a) * R)); }
      ns.forEach(function (n, i) { makeLink(n.id, ns[(i + 1) % 6].id, { optic: '100g-er4', km: 25 }); });
      var isp = makeNode('cloud', cx, cy);
      makeLink(isp.id, ns[0].id, { optic: '10g-lr', km: 2 }); makeLink(isp.id, ns[3].id, { optic: '10g-lr', km: 2 });
    } },
    { id: 'hub', name: 'Hub and spoke', sub: 'Dual hub routers with 6 dual-homed edge sites.', build: function (cx, cy) {
      var h1 = makeNode('core', cx - 120, cy - 160, null, { site: 'HUB' }), h2 = makeNode('core', cx + 120, cy - 160, null, { site: 'HUB' });
      makeLink(h1.id, h2.id, { optic: '100g-lr4', km: 0.05 });
      for (var i = 0; i < 6; i++) {
        var e = makeNode('edge', cx - 400 + i * 160, cy + 120);
        makeLink(e.id, h1.id, { optic: '10g-er', km: 15 + i * 4 }); makeLink(e.id, h2.id, { optic: '10g-er', km: 22 + i * 3 });
      }
    } },
    { id: 'cwdm', name: 'CWDM point-to-point', sub: 'Two sites joined by one fibre pair with passive CWDM muxes carrying 3 channels.', build: function (cx, cy) {
      var a1 = makeNode('core', cx - 360, cy - 120, null, { site: 'SITE-A' }), a2 = makeNode('edge', cx - 360, cy + 80, null, { site: 'SITE-A' }), a3 = makeNode('fw', cx - 360, cy + 260, null, { site: 'SITE-A' });
      var m1 = makeNode('cwdm', cx - 140, cy + 180, null, { site: 'SITE-A' }), m2 = makeNode('cwdm', cx + 140, cy + 180, null, { site: 'SITE-B' });
      var b1 = makeNode('core', cx + 360, cy - 120, null, { site: 'SITE-B' }), b2 = makeNode('edge', cx + 360, cy + 80, null, { site: 'SITE-B' }), b3 = makeNode('fw', cx + 360, cy + 260, null, { site: 'SITE-B' });
      makeLink(m1.id, m2.id, { optic: 'span', km: 35 });
      [[a1, b1, '1531'], [a2, b2, '1551'], [a3, b3, '1571']].forEach(function (t) {
        var lam = String(+t[2] - 1);
        makeLink(t[0].id, m1.id, { optic: '10g-cwdm', km: 0.01, lambda: lam }); makeLink(m2.id, t[1].id, { optic: '10g-cwdm', km: 0.01, lambda: lam });
        makeLink(t[0].id, t[1].id, { optic: 'svc', km: 0, rate: '10' });
      });
    } },
    { id: 'dwdm', name: 'DWDM line', sub: '3 ROADM sites with an in-line amplifier and coherent 100G services.', build: function (cx, cy) {
      var r1 = makeNode('roadm', cx - 420, cy), ila = makeNode('ila', cx - 140, cy), r2 = makeNode('roadm', cx + 140, cy), r3 = makeNode('roadm', cx + 420, cy);
      makeLink(r1.id, ila.id, { optic: 'oms', km: 70 }); makeLink(ila.id, r2.id, { optic: 'oms', km: 65 }); makeLink(r2.id, r3.id, { optic: 'oms', km: 75 });
      var c1 = makeNode('core', cx - 420, cy - 200), c2 = makeNode('core', cx + 140, cy - 200), c3 = makeNode('core', cx + 420, cy - 200);
      [[c1, r1, 'C34'], [c2, r2, 'C35'], [c3, r3, 'C36']].forEach(function (t) { makeLink(t[0].id, t[1].id, { optic: '100g-zr', km: 0.02, lambda: t[2] }); });
      makeLink(c1.id, c2.id, { optic: 'svc', km: 0, rate: '100' }); makeLink(c2.id, c3.id, { optic: 'svc', km: 0, rate: '100' });
    } },
    { id: 'campus', name: 'Campus / data centre', sub: 'Firewalled internet edge, collapsed core and access layer.', build: function (cx, cy) {
      var isp1 = makeNode('cloud', cx - 160, cy - 320), isp2 = makeNode('cloud', cx + 160, cy - 320);
      var f1 = makeNode('fw', cx - 160, cy - 160), f2 = makeNode('fw', cx + 160, cy - 160);
      var c1 = makeNode('l3sw', cx - 160, cy), c2 = makeNode('l3sw', cx + 160, cy);
      makeLink(isp1.id, f1.id, { optic: '10g-lr', km: 3 }); makeLink(isp2.id, f2.id, { optic: '10g-lr', km: 4 });
      makeLink(f1.id, c1.id, { optic: '10g-sr', km: 0.02 }); makeLink(f2.id, c2.id, { optic: '10g-sr', km: 0.02 }); makeLink(f1.id, f2.id, { optic: '10g-sr', km: 0.01 });
      makeLink(c1.id, c2.id, { optic: '100g-lr4', km: 0.02 }); makeLink(c1.id, c2.id, { optic: '100g-lr4', km: 0.02 });
      for (var i = 0; i < 4; i++) { var a = makeNode('l2sw', cx - 330 + i * 220, cy + 180); makeLink(a.id, c1.id, { optic: '10g-sr', km: 0.15 }); makeLink(a.id, c2.id, { optic: '10g-sr', km: 0.15 }); }
    } }
  ];
  function showTemplates() {
    dialog('Templates', [h('p', { class: 'muted', text: 'Adds a starting topology to the current design at the centre of the view. Rename and edit everything afterwards.' }),
      h('div', { class: 'menu-list' }, TEMPLATES.map(function (t) {
        return h('button', { class: 'btn', onclick: function () {
          closeDialog();
          var c = P.nodes.length ? viewCenter() : { x: 0, y: 0 };
          if (P.nodes.length) { var b = bbox(P.nodes); c = { x: snapV((b.x0 + b.x1) / 2), y: snapV(b.y1 + 420) }; }
          var before = new Set(P.nodes.map(function (n) { return n.id; }));
          commit(function () { t.build(c.x, c.y); sel.nodes = new Set(P.nodes.filter(function (n) { return !before.has(n.id); }).map(function (n) { return n.id; })); sel.links.clear(); });
          fit();
        } }, [t.name, h('span', { text: t.sub })]);
      }))]);
  }
  function showHelp() {
    var rows = [['Tap / drag a palette item', 'Add a device'], ['Drag a device\'s + handle onto another', 'Connect them'], ['L / V', 'Link tool / select tool'], ['Shift+drag on empty canvas', 'Box select'],
      ['Shift+click', 'Add to selection'], ['Drag empty canvas · mouse wheel or pinch', 'Pan · zoom at the pointer'], ['Shift+wheel', 'Pan sideways'], ['A', 'Arrange devices'], ['D', 'Devices table (edit details, lat/lng)'], ['Delete', 'Delete selection'], ['Ctrl+D', 'Duplicate'], ['Ctrl+Z / Ctrl+Shift+Z', 'Undo / redo'],
      ['Arrows (Shift = ×5)', 'Nudge selection'], ['Alt+click a link', 'Simulate a failure'], ['F', 'Fit design'], ['Double-click a device', 'Rename'], ['Ctrl+S', 'Save now']];
    var tb = h('tbody');
    rows.forEach(function (r) { tb.appendChild(h('tr', null, [h('td', null, [h('span', { class: 'kbd', text: r[0] })]), h('td', { text: r[1] })])); });
    dialog('NetcomX Network Designer', [
      h('p', { class: 'muted', text: 'Plan IP/MPLS, DWDM, CWDM and microwave networks. Every design stays in this browser until you export it; nothing is sent to a server.' }),
      h('table', null, [tb]),
      h('p', { class: 'muted', style: 'margin-top:12px', text: 'Optical budget = Tx power − (fibre km × dB/km + connectors + splices + CWDM mux loss). CWDM client ports are budgeted end to end through both muxes and the span. Figures are typical planning values; confirm with vendor datasheets and OTDR results.' })
    ]);
  }

  /* ---------------- mobile panels ---------------- */
  function openPanelsMobile() { if (window.matchMedia('(max-width: 820px)').matches) document.querySelector('.app').classList.add('panels'); }
  function closePanels() { document.querySelector('.app').classList.remove('panels'); }

  /* ---------------- wiring ---------------- */
  function init() {
    var th = 'dark';
    try { th = localStorage.getItem(LS_THEME) || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); } catch (e) { /* ignore */ }
    applyTheme(th);
    renderPalette();

    $('projName').addEventListener('input', function () { beginEdit(); P.name = $('projName').value.slice(0, 120); scheduleSave(); });
    $('projName').addEventListener('change', function () { if (!P.name.trim()) { P.name = 'Untitled design'; $('projName').value = P.name; } endEdit(); });
    $('btnProjects').onclick = showProjects;
    $('btnTemplates').onclick = showTemplates;
    $('hintTemplates').onclick = showTemplates;
    $('btnExport').onclick = showExport;
    $('btnImport').onclick = function () { $('fileIn').value = ''; $('fileIn').click(); };
    $('fileIn').onchange = function () { importFile(this.files[0]); };
    $('btnUndo').onclick = undo; $('btnRedo').onclick = redo;
    $('btnHelp').onclick = showHelp;
    $('btnTheme').onclick = function () { applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'); renderPalette(); renderCanvas(); renderInspector(); };
    $('btnPanels').onclick = function () { document.querySelector('.app').classList.toggle('panels'); };
    $('scrim').onclick = closePanels;
    $('zoomIn').onclick = function () { var r = svg.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25); };
    $('zoomOut').onclick = function () { var r = svg.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 0.8); };
    $('zoomFit').onclick = fit;
    $('btnArrange').onclick = showArrange;
    $('btnDevices').onclick = function () { showDevices(false); };
    $('clearHl').onclick = clearHighlight;
    $('snapChk').onchange = function () { P.settings.snap = this.checked; scheduleSave(); };
    $('colorBy').onchange = function () { P.settings.linkColor = this.value; renderCanvas(); scheduleSave(); };
    $('nodeColorBy').onchange = function () { P.settings.nodeColor = this.value; if (this.value !== 'system' && P.settings.linkColor !== 'system') sysFocus = ''; renderAll(); scheduleSave(); };
    $('mapChk').onchange = function () { var on = this.checked; commit(function () { P.settings.basemap = on ? 'my' : ''; }); syncMapUi(); };
    $('dotsChk').onchange = function () { var on = this.checked; commit(function () { P.settings.showLocations = on; }); };
    $('linkStyle').onchange = function () { var v = this.value; commit(function () { P.settings.linkStyle = v; }); };
    $('iconSize').onchange = function () { var v = this.value; commit(function () { P.settings.iconSize = v; }); };
    Array.prototype.forEach.call($('toolSeg').children, function (b) { b.onclick = function () { setTool(b.dataset.tool); }; });
    Array.prototype.forEach.call($('tabs').children, function (b) { b.onclick = function () { tab = b.dataset.tab; renderInspector(); }; });
    $('dlg').addEventListener('click', function (e) { if (e.target === $('dlg')) closeDialog(); });
    window.addEventListener('resize', function () { renderCanvas(); });
    window.addEventListener('beforeunload', function () { if (pendingSnap) endEdit(); saveNow(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) saveNow(); });
    window.addEventListener('storage', function (e) { if (e.key === LS_P + (P && P.id)) $('saveState').textContent = 'Changed in another tab: reload to see it'; });

    var cur = null;
    try { cur = localStorage.getItem(LS_CUR); } catch (e) { /* ignore */ }
    var p = (cur && loadProject(cur)) || (readIndex()[0] && loadProject(readIndex()[0].id)) || newProject('Untitled design');
    openProject(p);
    setTool('select');

    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is optional */ });
  }

  // test hook for automated checks
  window.NX_APP = { get project() { return P; }, select: function (ids) { sel.nodes = new Set(ids); renderCanvas(); renderInspector(); } };
  init();
})();
