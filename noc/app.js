/* NOC Transport Monitor — DWDM, CWDM, edge and router traffic monitoring console. */
(function () {
  'use strict';
  var esc = Charts.esc;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  /* ---------------- settings ---------------- */
  var DEF_THR = { utilWarn: 70, utilCrit: 90, cpuWarn: 80, cpuCrit: 95, tempWarn: 60, tempCrit: 70, errWarn: 10,
    dwdmRxWarn: -18, dwdmRxCrit: -22, cwdmRxWarn: -18, cwdmRxCrit: -23, osnrWarn: 16, osnrCrit: 13, berWarn: 1e-4, berCrit: 2e-3 };
  var cfg = lsGet('noc.cfg', {});
  cfg.thr = Object.assign({}, DEF_THR, cfg.thr || {});
  cfg.mode = cfg.mode || 'demo';
  cfg.range = cfg.range || '24h';
  cfg.feedUrl = cfg.feedUrl || '';
  cfg.feedSec = cfg.feedSec || 30;
  cfg.theme = cfg.theme || 'dark';
  function saveCfg() { lsSet('noc.cfg', cfg); }

  var TYPES = ['ROUTER', 'DWDM', 'CWDM', 'EDGE'];
  var SITE_NAMES = window.DemoNet ? DemoNet.sites : {};
  var TYPE_LABEL = { ROUTER: 'Core routers', DWDM: 'DWDM', CWDM: 'CWDM', EDGE: 'Edge' };
  var TYPE_COLOR = { ROUTER: '--s1', DWDM: '--s2', CWDM: '--s3', EDGE: '--s4' };
  var RANGES = { '1h': { ms: 3600000, n: 120 }, '24h': { ms: 86400000, n: 288 }, '7d': { ms: 7 * 86400000, n: 336 } };

  /* ---------------- formatting ---------------- */
  function fmtBps(v, d) {
    if (v == null || isNaN(v)) return '—';
    var u = ['b/s', 'kb/s', 'Mb/s', 'Gb/s', 'Tb/s'], i = 0; while (Math.abs(v) >= 1000 && i < u.length - 1) { v /= 1000; i++; }
    return v.toFixed(d != null ? d : (v >= 100 ? 0 : 1)) + ' ' + u[i];
  }
  function fmtSpeed(v) { if (!v) return '—'; return v >= 1e12 ? (v / 1e12).toFixed(v % 1e12 ? 1 : 0) + 'T' : v >= 1e9 ? (v / 1e9).toFixed(0) + 'G' : (v / 1e6).toFixed(0) + 'M'; }
  function fmtBytes(v) { var u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'], i = 0; while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; } return v.toFixed(v >= 100 ? 0 : 1) + ' ' + u[i]; }
  function fmtPct(v) { return v == null || isNaN(v) ? '—' : v.toFixed(v < 10 ? 1 : 0) + '%'; }
  function fmtDb(v, u) { return v == null || isNaN(v) ? '—' : v.toFixed(1) + ' ' + (u || 'dBm'); }
  function fmtBer(v) { return v == null ? '—' : v.toExponential(1); }
  function ago(t) { var s = Math.round((Date.now() - t) / 1000); if (s < 60) return s + 's ago'; if (s < 3600) return Math.round(s / 60) + 'm ago'; if (s < 86400) return Math.round(s / 3600) + 'h ago'; return Math.round(s / 86400) + 'd ago'; }
  function dur(ms) { var m = Math.round(ms / 60000); if (m < 60) return m + 'm'; var h = Math.floor(m / 60); if (h < 48) return h + 'h ' + (m % 60) + 'm'; return Math.floor(h / 24) + 'd ' + (h % 24) + 'h'; }
  function tstr(t) { return Charts.fullTime(t); }
  function utilClass(u) { return u >= cfg.thr.utilCrit ? 'c' : u >= cfg.thr.utilWarn ? 'w' : ''; }
  function utilCell(u) { return '<div class="utilcell"><div class="bar ' + utilClass(u) + '"><i style="width:' + Math.min(100, u || 0).toFixed(1) + '%"></i></div><span>' + fmtPct(u) + '</span></div>'; }
  function typeTag(t) { return '<span class="tag"><i class="sw" style="background:var(' + (TYPE_COLOR[t] || '--ink-3') + ')"></i>' + esc(t) + '</span>'; }
  var SEV_RANK = { critical: 3, major: 2, warning: 1, info: 0 };
  var SEV_LABEL = { critical: 'Critical', major: 'Major', warning: 'Warning', info: 'Info', ok: 'OK', down: 'Down', unknown: 'Unknown' };
  function stDot(s, label) { return '<span class="st ' + s + '"><i></i>' + esc(label || SEV_LABEL[s] || s) + '</span>'; }
  function sevTag(s) { return '<span class="sev ' + s + '">' + SEV_LABEL[s] + '</span>'; }

  /* ---------------- data sources ---------------- */
  function demoSource() {
    var m = DemoNet.model();
    m.devices = m.devices.map(function (d) { return Object.assign({}, d); }); // copies, so equipment edits never change the simulator
    return { kind: 'demo', label: 'Simulated network', model: m, live: true,
      cur: function (id) { return DemoNet.cur(id, Date.now()); },
      curAt: function (id, t) { return DemoNet.cur(id, t); },
      hist: function (id, t0, t1, n) { return DemoNet.hist(id, t0, t1, n); },
      health: function (d) { return DemoNet.health(d, Date.now()); },
      healthAt: function (d, t) { return DemoNet.health(d, t); },
      optics: function (d) { return DemoNet.optics(d, Date.now()); },
      opticsAt: function (d, t) { return DemoNet.optics(d, t); },
      lastUpdate: function () { return Date.now(); } };
  }

  /* Store for imported files and live collector feed. */
  var MAXPTS = 4000;
  function Store(key) {
    this.key = key;
    var s = lsGet(key, null) || {};
    this.devs = s.devs || {}; this.updated = s.updated || 0;
  }
  Store.prototype.save = function () {
    var self = this, budget = MAXPTS;
    for (var i = 0; i < 4; i++) {
      if (lsSet(this.key, { devs: this.devs, updated: this.updated })) return true;
      budget = Math.floor(budget / 2);
      Object.keys(this.devs).forEach(function (d) { var D = self.devs[d]; Object.keys(D.ifs).forEach(function (n) { var p = D.ifs[n].pts; if (p.length > budget) D.ifs[n].pts = p.filter(function (_, k) { return k % 2 === 0 || k === p.length - 1; }); }); });
    }
    return false;
  };
  Store.prototype.clear = function () { this.devs = {}; this.updated = 0; try { localStorage.removeItem(this.key); } catch (e) {} };
  function guessType(name, t) {
    t = String(t || '').toUpperCase();
    if (TYPES.indexOf(t) >= 0) return t;
    if (/PE|EDGE|ACCESS|AGG/.test(t)) return 'EDGE';
    if (/ROUT|CORE|P\b/.test(t)) return 'ROUTER';
    var n = String(name).toUpperCase();
    if (/CWDM/.test(n)) return 'CWDM';
    if (/DWDM|ROADM|OTN|ILA|OLA|OADM/.test(n)) return 'DWDM';
    if (/EDGE|PE-|-PE|ACC|AGG|CPE/.test(n)) return 'EDGE';
    return 'ROUTER';
  }
  Store.prototype.dev = function (name, meta) {
    var D = this.devs[name];
    if (!D) D = this.devs[name] = { name: name, type: guessType(name, meta && meta.type), site: '', ip: '', vendor: '', model: '', ifs: {}, hp: [], ch: [] };
    if (meta) ['site', 'ip', 'vendor', 'model'].forEach(function (k) { if (meta[k] != null && meta[k] !== '') D[k] = String(meta[k]); });
    if (meta && meta.type) D.type = guessType(name, meta.type);
    return D;
  };
  Store.prototype.point = function (D, iname, t, inb, outb, meta) {
    var F = D.ifs[iname] || (D.ifs[iname] = { name: iname, speed: 0, desc: '', peer: '', role: '', pts: [] });
    if (meta) {
      if (meta.speed) F.speed = +meta.speed;
      ['desc', 'peer', 'role'].forEach(function (k) { if (meta[k]) F[k] = String(meta[k]); });
      if (meta.oper) F.oper = String(meta.oper).toLowerCase();
      if (meta.errIn != null) F.errIn = +meta.errIn; if (meta.errOut != null) F.errOut = +meta.errOut;
    }
    if (inb == null && outb == null) return;
    var p = F.pts, last = p[p.length - 1];
    if (last && last.t === t) { last.in = inb; last.out = outb; return; }
    if (last && last.t > t) { p.push({ t: t, in: inb, out: outb }); p.sort(function (a, b) { return a.t - b.t; }); }
    else p.push({ t: t, in: inb, out: outb });
    if (p.length > MAXPTS) p.splice(0, p.length - MAXPTS);
  };
  // snapshot JSON (collector format) — see samples/feed-sample.json
  Store.prototype.ingest = function (js) {
    var self = this;
    var t = js.ts ? Date.parse(js.ts) : Date.now(); if (isNaN(t)) t = Date.now();
    (js.devices || []).forEach(function (d) {
      if (!d || !d.name) return;
      var D = self.dev(String(d.name), d);
      D.reach = d.reachable !== false;
      D.hp.push({ t: t, cpu: num(d.cpu), mem: num(d.mem), temp: num(d.temp), reach: D.reach });
      if (D.hp.length > 2000) D.hp.splice(0, D.hp.length - 2000);
      (d.interfaces || []).forEach(function (f) {
        if (!f || !f.name) return;
        self.point(D, String(f.name), t, num(f.in_bps), num(f.out_bps), { speed: f.speed, desc: f.desc, peer: f.peer, role: f.role, oper: f.oper, errIn: f.in_errors, errOut: f.out_errors });
      });
      if (Array.isArray(d.channels)) D.ch = d.channels.map(function (c) {
        return { port: String(c.port || ''), span: String(c.span || c.port || ''), ch: String(c.channel || ''), lambda: num(c.lambda_nm), freq: num(c.freq_thz) || (c.lambda_nm ? 299792.458 / c.lambda_nm : null),
          tx: num(c.tx_dbm), rx: num(c.rx_dbm), osnr: num(c.osnr_db), ber: num(c.pre_fec_ber), in: num(c.in_bps), out: num(c.out_bps), rate: num(c.rate_bps), oper: String(c.oper || 'up').toLowerCase(), los: c.rx_dbm != null && c.rx_dbm <= -35 };
      });
    });
    this.updated = Math.max(this.updated, t);
  };
  // CSV traffic history: timestamp,device,interface,in_bps,out_bps[,speed_bps,type,site,peer]
  Store.prototype.ingestCsv = function (text) {
    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lines.length) throw new Error('The file is empty.');
    var head = splitCsv(lines[0]).map(function (h) { return h.trim().toLowerCase(); });
    function col() { for (var i = 0; i < arguments.length; i++) { var k = head.indexOf(arguments[i]); if (k >= 0) return k; } return -1; }
    var cT = col('timestamp', 'time', 'ts', 'date'), cD = col('device', 'node', 'host', 'hostname'), cI = col('interface', 'iface', 'port', 'ifname'),
      cIn = col('in_bps', 'in', 'rx_bps', 'ingress_bps'), cOut = col('out_bps', 'out', 'tx_bps', 'egress_bps'), cS = col('speed_bps', 'speed', 'capacity_bps'),
      cTy = col('type', 'device_type', 'layer'), cSi = col('site', 'location', 'pop'), cP = col('peer', 'neighbor', 'remote');
    if (cT < 0 || cD < 0 || cI < 0 || (cIn < 0 && cOut < 0)) throw new Error('Needs columns: timestamp, device, interface, in_bps, out_bps.');
    var n = 0, self = this, maxT = 0;
    for (var i = 1; i < lines.length; i++) {
      var r = splitCsv(lines[i]); var t = Date.parse(r[cT]); if (isNaN(t)) { t = +r[cT]; if (t < 1e12) t *= 1000; }
      if (!t || !r[cD] || !r[cI]) continue;
      var D = self.dev(r[cD].trim(), { type: cTy >= 0 ? r[cTy] : '', site: cSi >= 0 ? r[cSi] : '' });
      self.point(D, r[cI].trim(), t, cIn >= 0 ? num(r[cIn]) : null, cOut >= 0 ? num(r[cOut]) : null, { speed: cS >= 0 ? r[cS] : 0, peer: cP >= 0 ? r[cP] : '' });
      n++; if (t > maxT) maxT = t;
    }
    if (!n) throw new Error('No valid rows found.');
    this.updated = Math.max(this.updated, maxT);
    return n;
  };
  function num(v) { if (v == null || v === '') return null; var x = +v; return isNaN(x) ? null : x; }
  function splitCsv(l) { var out = [], cur = '', q = false; for (var i = 0; i < l.length; i++) { var c = l[i]; if (q) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; }

  function at(pts, t) { // last point at or before t (binary search)
    var lo = 0, hi = pts.length - 1, r = -1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (pts[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; }
    return r;
  }
  function storeSource(store, kind) {
    var model = { devices: [], links: [], spans: [] }, byIf = {};
    Object.keys(store.devs).sort().forEach(function (dn) {
      var D = store.devs[dn];
      var dev = { id: dn, name: dn, type: D.type, site: D.site || '—', ip: D.ip, vendor: D.vendor, model: D.model, ifaces: [], channels: D.ch && D.ch.length ? D.ch.map(function (c, i) { return Object.assign({ id: dn + '|ch' + i, dev: dn }, c); }) : (D.type === 'DWDM' || D.type === 'CWDM' ? [] : null) };
      Object.keys(D.ifs).forEach(function (iname) {
        var F = D.ifs[iname], role = F.role || ((D.type === 'DWDM' || D.type === 'CWDM') && /line|ots|oms|osc/i.test(iname) ? 'line' : '');
        var f = { id: dn + '|' + iname, dev: dn, name: iname, speed: F.speed, desc: F.desc, role: role, peerRaw: F.peer };
        dev.ifaces.push(f); byIf[f.id] = f;
      });
      model.devices.push(dev);
    });
    // links from peer fields: "DEVICE:IFACE" or "DEVICE|IFACE" or "DEVICE"
    var seen = {};
    model.devices.forEach(function (d) { d.ifaces.forEach(function (f) {
      if (!f.peerRaw) return;
      var m = String(f.peerRaw).split(/[|:]/), pd = m[0].trim(), pi = m.slice(1).join(':').trim();
      if (!store.devs[pd]) return;
      var target = pi ? byIf[pd + '|' + pi] : null;
      if (!target) target = byIf[pd + '|' + (Object.keys(store.devs[pd].ifs).filter(function (n) { var p = store.devs[pd].ifs[n].peer || ''; return p.split(/[|:]/)[0] === d.id; })[0] || '')];
      var bId = target ? target.id : null, key = [f.id, bId || pd].sort().join('=');
      if (seen[key]) return; seen[key] = 1;
      f.peer = bId; if (target) target.peer = f.id;
      model.links.push({ id: key, a: f.id, b: bId, bDev: pd, speed: f.speed });
    }); });
    function F(id) { var k = id.indexOf('|'), D = store.devs[id.slice(0, k)]; return D && D.ifs[id.slice(k + 1)]; }
    function curAt(id, t) {
      var f = F(id); if (!f) return null; var i = at(f.pts, t);
      if (i < 0) return { in: null, out: null, oper: f.oper || 'unknown', errIn: f.errIn || 0, errOut: f.errOut || 0 };
      var p = f.pts[i], stale = t - p.t > Math.max(3 * cfg.feedSec * 1000, 15 * 60000);
      var oper = f.oper || (stale ? 'unknown' : 'up');
      return { in: p.in, out: p.out, oper: oper, errIn: f.errIn || 0, errOut: f.errOut || 0, t: p.t };
    }
    return { kind: kind, label: kind === 'feed' ? 'Live collector feed' : 'Imported files', model: model, live: kind === 'feed',
      cur: function (id) { return curAt(id, Date.now()); }, curAt: curAt,
      hist: function (id, t0, t1, n) {
        var f = F(id), out = [], step = (t1 - t0) / (n - 1); if (!f) return out;
        var p = f.pts;
        for (var k = 0; k < n; k++) {
          var a = t0 + (k - 0.5) * step, b = a + step, i = Math.max(0, at(p, a)), si = 0, so = 0, c = 0;
          for (var j = i; j < p.length && p[j].t < b; j++) if (p[j].t >= a) { si += p[j].in || 0; so += p[j].out || 0; c++; }
          out.push({ t: t0 + k * step, in: c ? si / c : null, out: c ? so / c : null });
        }
        return out;
      },
      health: function (d) { var D = store.devs[d]; var h = D && D.hp[D.hp.length - 1]; return h ? { reach: h.reach !== false, cpu: h.cpu, mem: h.mem, temp: h.temp } : { reach: true, cpu: null, mem: null, temp: null }; },
      healthAt: function (d, t) { var D = store.devs[d]; if (!D) return null; var i = at(D.hp, t); return i < 0 ? null : D.hp[i]; },
      optics: function (d) { var dev = model.devices.filter(function (x) { return x.id === d; })[0]; return dev && dev.channels ? dev.channels : []; },
      opticsAt: null,
      lastUpdate: function () { return store.updated; } };
  }

  var stores = { import: new Store('noc.data.import'), feed: new Store('noc.data.feed') };
  var SRC, IDX;
  function buildSource() {
    SRC = cfg.mode === 'demo' ? demoSource() : storeSource(stores[cfg.mode], cfg.mode);
    IDX = { dev: {}, iface: {} };
    applyEquipment(SRC.model);
    SRC.model.devices.forEach(function (d) { IDX.dev[d.id] = d; d.ifaces.forEach(function (f) { IDX.iface[f.id] = f; }); });
    // drop links and spans that touch a device hidden with the equipment editor
    SRC.model.links = (SRC.model.links || []).filter(function (L) { return IDX.iface[L.a] && (L.b ? IDX.iface[L.b] : IDX.dev[L.bDev]); });
    SRC.model.spans = (SRC.model.spans || []).filter(function (x) { return IDX.dev[x.a] && IDX.dev[x.b]; });
    $('#demoTag').hidden = cfg.mode !== 'demo';
  }

  /* ---------------- equipment register ----------------
     Operators add, edit or hide equipment here. Saved per data source in this browser and applied on
     top of what the demo or collector reports, so edits survive every poll. A device added before the
     collector reports it shows as "Not reporting"; once the collector sends the same name, the live
     data attaches to it automatically. */
  var EQ_FIELDS = ['type', 'site', 'ip', 'vendor', 'model', 'notes'];
  var EQ = { added: [], edits: {}, removed: [] };
  function eqKey() { return 'noc.equipment.' + cfg.mode; }
  function loadEq() { var e = lsGet(eqKey(), {}) || {}; EQ = { added: e.added || [], edits: e.edits || {}, removed: e.removed || [] }; }
  function saveEq() { return lsSet(eqKey(), EQ); }
  function pickEq(o) { var r = {}; EQ_FIELDS.forEach(function (k) { if (o[k] != null) r[k] = String(o[k]); }); return r; }
  function applyEquipment(model) {
    loadEq();
    var byId = {}; model.devices.forEach(function (d) { byId[d.id] = d; });
    Object.keys(EQ.edits).forEach(function (id) { if (byId[id]) { Object.assign(byId[id], pickEq(EQ.edits[id])); byId[id].edited = true; } });
    EQ.added.forEach(function (a) {
      var d = byId[a.name];
      if (d) { Object.assign(d, pickEq(a)); d.registered = true; return; } // now reporting: live data attaches
      d = Object.assign({ id: a.name, name: a.name, ifaces: [], pending: true, registered: true }, pickEq(a));
      d.channels = d.type === 'DWDM' || d.type === 'CWDM' ? [] : null;
      d.site = d.site || 'Unassigned';
      model.devices.push(d); byId[d.id] = d;
    });
    if (EQ.removed.length) model.devices = model.devices.filter(function (d) { return EQ.removed.indexOf(d.id) < 0; });
  }

  /* ---------------- derived metrics ---------------- */
  function util(c, f) { if (!c || !f || !f.speed || c.in == null) return null; return Math.max(c.in || 0, c.out || 0) / f.speed * 100; }
  function counted(f) { return f.role !== 'line'; } // line ports carry the same traffic as the client/service ports
  function rangeTimes() { var R = RANGES[cfg.range], t1 = SRC.kind === 'demo' ? Date.now() : (SRC.kind === 'feed' ? Date.now() : (SRC.lastUpdate() || Date.now())); return { t0: t1 - R.ms, t1: t1, n: R.n }; }
  function sumHist(ifids, rt, pick) {
    var acc = null;
    ifids.forEach(function (id) {
      var h = SRC.hist(id, rt.t0, rt.t1, rt.n);
      if (!acc) acc = h.map(function (p) { return { t: p.t, in: null, out: null }; });
      h.forEach(function (p, i) { if (!acc[i]) return; if (p.in != null) acc[i].in = (acc[i].in || 0) + p.in; if (p.out != null) acc[i].out = (acc[i].out || 0) + p.out; });
    });
    return acc || [];
  }
  function devStats(d) {
    var tin = 0, tout = 0, maxU = 0, maxF = null, down = 0;
    d.ifaces.forEach(function (f) {
      var c = SRC.cur(f.id); if (!c) return;
      if (c.oper === 'down') down++;
      if (counted(f)) { tin += c.in || 0; tout += c.out || 0; }
      var u = util(c, f); if (u != null && u > maxU) { maxU = u; maxF = f; }
    });
    return { in: tin, out: tout, maxU: maxU, maxF: maxF, down: down };
  }
  function devStatus(d) {
    if (d.pending) return 'unknown';
    var h = SRC.health(d.id);
    if (h && h.reach === false) return 'down';
    var worst = 0; ALARMS.active.forEach(function (a) { if (a.dev === d.id) worst = Math.max(worst, SEV_RANK[a.sev]); });
    return worst === 3 ? 'critical' : worst === 2 ? 'major' : worst === 1 ? 'warning' : 'ok';
  }
  function devLabel(st) { return st === 'ok' ? 'Normal' : st === 'down' ? 'Unreachable' : st === 'unknown' ? 'Not reporting' : SEV_LABEL[st]; }

  /* ---------------- alarm engine ---------------- */
  var ALARMS = { active: [], log: [], acks: {} };
  function alarmKey() { return 'noc.alarms.' + cfg.mode; }
  function loadAlarms() { var s = lsGet(alarmKey(), {}); ALARMS.log = s.log || []; ALARMS.acks = s.acks || {}; ALARMS.active = []; ALARMS.open = {}; }
  function saveAlarms() { lsSet(alarmKey(), { log: ALARMS.log.slice(-600), acks: ALARMS.acks }); }
  function evaluate(t, snap) {
    var T = cfg.thr, out = [];
    function add(sev, dev, obj, type, text, value) { out.push({ key: dev + '|' + obj + '|' + type, sev: sev, dev: dev, obj: obj, type: type, text: text, value: value }); }
    SRC.model.devices.forEach(function (d) {
      if (d.pending) return; // registered but not reporting yet: no alarms until it is commissioned
      var h = snap ? SRC.healthAt(d.id, t) : SRC.health(d.id);
      if (h && h.reach === false) { add('critical', d.id, 'device', 'unreachable', 'Device unreachable (SNMP/ICMP timeout)'); return; }
      if (h && h.cpu != null) { if (h.cpu >= T.cpuCrit) add('major', d.id, 'device', 'cpu', 'CPU ' + h.cpu.toFixed(0) + '% ≥ ' + T.cpuCrit + '%', h.cpu); else if (h.cpu >= T.cpuWarn) add('warning', d.id, 'device', 'cpu', 'CPU ' + h.cpu.toFixed(0) + '% ≥ ' + T.cpuWarn + '%', h.cpu); }
      if (h && h.temp != null) { if (h.temp >= T.tempCrit) add('major', d.id, 'device', 'temp', 'Temperature ' + h.temp.toFixed(0) + ' °C ≥ ' + T.tempCrit + ' °C', h.temp); else if (h.temp >= T.tempWarn) add('warning', d.id, 'device', 'temp', 'Temperature ' + h.temp.toFixed(0) + ' °C ≥ ' + T.tempWarn + ' °C', h.temp); }
      d.ifaces.forEach(function (f) {
        var c = snap ? SRC.curAt(f.id, t) : SRC.cur(f.id); if (!c) return;
        if (c.oper === 'down') { add(f.role === 'line' || f.role === 'core' || f.role === 'uplink' ? 'critical' : 'major', d.id, f.name, 'down', 'Interface down' + (f.desc ? ' — ' + f.desc : '')); return; }
        var u = util(c, f);
        if (u != null) { if (u >= T.utilCrit) add('major', d.id, f.name, 'util', 'Utilisation ' + u.toFixed(0) + '% ≥ ' + T.utilCrit + '%', u); else if (u >= T.utilWarn) add('warning', d.id, f.name, 'util', 'Utilisation ' + u.toFixed(0) + '% ≥ ' + T.utilWarn + '%', u); }
        if (c.errIn >= T.errWarn) add('warning', d.id, f.name, 'errors', 'Input errors ' + c.errIn + '/s (CRC/FCS)', c.errIn);
      });
      if (d.channels) {
        var opt = snap ? (SRC.opticsAt ? SRC.opticsAt(d.id, t) : []) : SRC.optics(d.id);
        var rw = d.type === 'DWDM' ? T.dwdmRxWarn : T.cwdmRxWarn, rc = d.type === 'DWDM' ? T.dwdmRxCrit : T.cwdmRxCrit;
        opt.forEach(function (c) {
          var obj = (c.port ? c.port + ' ' : '') + c.ch;
          if (c.los) { add('critical', d.id, obj, 'los', 'Loss of signal (Rx ' + fmtDb(c.rx) + ') — possible fibre cut on ' + (c.span || c.port)); return; }
          if (c.rx != null) { if (c.rx <= rc) add('critical', d.id, obj, 'rx', 'Rx power ' + fmtDb(c.rx) + ' ≤ ' + rc + ' dBm', c.rx); else if (c.rx <= rw) add('warning', d.id, obj, 'rx', 'Rx power ' + fmtDb(c.rx) + ' ≤ ' + rw + ' dBm', c.rx); }
          if (c.osnr != null) { if (c.osnr <= T.osnrCrit) add('major', d.id, obj, 'osnr', 'OSNR ' + fmtDb(c.osnr, 'dB') + ' ≤ ' + T.osnrCrit + ' dB', c.osnr); else if (c.osnr <= T.osnrWarn) add('warning', d.id, obj, 'osnr', 'OSNR ' + fmtDb(c.osnr, 'dB') + ' ≤ ' + T.osnrWarn + ' dB', c.osnr); }
          if (c.ber != null) { if (c.ber >= T.berCrit) add('major', d.id, obj, 'ber', 'Pre-FEC BER ' + fmtBer(c.ber) + ' ≥ ' + T.berCrit.toExponential(0), c.ber); else if (c.ber >= T.berWarn) add('warning', d.id, obj, 'ber', 'Pre-FEC BER ' + fmtBer(c.ber) + ' ≥ ' + T.berWarn.toExponential(0), c.ber); }
        });
      }
    });
    return out;
  }
  function applyEval(list, t) {
    var now = {}, changed = false;
    list.forEach(function (a) { now[a.key] = a; });
    Object.keys(ALARMS.open).forEach(function (k) {
      var o = ALARMS.open[k];
      if (!now[k]) { o.cleared = t; delete ALARMS.open[k]; changed = true; }
      else { if (o.sev !== now[k].sev) { o.sev = now[k].sev; changed = true; } o.text = now[k].text; o.value = now[k].value; o.last = t; }
    });
    list.forEach(function (a) {
      if (ALARMS.open[a.key]) return;
      var e = Object.assign({ id: a.key + '@' + t, raised: t, last: t, cleared: null }, a);
      ALARMS.open[a.key] = e; ALARMS.log.push(e); changed = true;
    });
    if (ALARMS.log.length > 800) ALARMS.log.splice(0, ALARMS.log.length - 800);
    ALARMS.active = Object.keys(ALARMS.open).map(function (k) { return ALARMS.open[k]; }).sort(function (a, b) { return SEV_RANK[b.sev] - SEV_RANK[a.sev] || b.raised - a.raised; });
    return changed;
  }
  function initAlarms() {
    loadAlarms();
    if (cfg.mode === 'demo') {
      // rebuild 24 h of demo alarm history from the deterministic simulation
      ALARMS.log = []; var now = Date.now();
      for (var t = now - 86400000; t < now; t += 300000) applyEval(evaluate(t, true), t);
    } else {
      // reopen alarms that were active when the page was closed
      ALARMS.log.forEach(function (e) { if (!e.cleared) ALARMS.open[e.key] = e; });
    }
    applyEval(evaluate(Date.now(), false), Date.now());
  }
  function isAck(a) { return !!ALARMS.acks[a.id]; }

  /* ---------------- shell ---------------- */
  var NAV = [
    ['overview', 'Overview', '◧'], ['topology', 'Topology', '⌬'], ['devices', 'Devices', '▤'], ['traffic', 'Traffic', '∿'],
    ['optical', 'Optical layer', '◎'], ['alarms', 'Alarms', '⚠'], null, ['data', 'Data sources', '⇅'], ['settings', 'Settings', '⚙']
  ];
  function renderNav(route) {
    var html = '<div class="sec">Monitor</div>';
    NAV.forEach(function (n) {
      if (!n) { html += '<div class="sec">Configure</div>'; return; }
      var cnt = n[0] === 'alarms' ? ALARMS.active.length : n[0] === 'devices' ? SRC.model.devices.length : '';
      html += '<a href="#/' + n[0] + '" class="' + (route === n[0] || (route === 'device' && n[0] === 'devices') ? 'on' : '') + '"><span aria-hidden="true">' + n[2] + '</span>' + n[1] + (cnt !== '' ? '<span class="cnt">' + cnt + '</span>' : '') + '</a>';
    });
    $('#nav').innerHTML = html;
  }
  function renderChrome() {
    var n = ALARMS.active.filter(function (a) { return !isAck(a); }).length, b = $('#alarmBadge');
    b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
    var lu = SRC.lastUpdate(), live = SRC.kind === 'demo' || (SRC.kind === 'feed' && lu && Date.now() - lu < cfg.feedSec * 3000);
    $('#feedStat').innerHTML = '<span class="dot-live' + (live ? '' : ' off') + '"></span>' + esc(SRC.label) + (SRC.kind !== 'demo' ? '<br><span class="muted">' + (lu ? 'Updated ' + ago(lu) : 'No data yet') + '</span>' : '');
    $$('#rangeSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.r === cfg.range); });
  }
  function tickClock() { var d = new Date(); $('#clock').textContent = d.toLocaleTimeString([], { hour12: false }) + ' MYT/local'; }

  /* ---------------- views ---------------- */
  var view = null, charts = [];
  function newChart(el, cls, opts) { var c = new cls(el, opts); charts.push(c); return c; }
  function sorter(rows, key, dir) { return rows.sort(function (a, b) { var x = a[key], y = b[key]; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * dir; }); }
  var sortState = {};
  function th(tbl, key, label, cls) { var s = sortState[tbl] || {}; return '<th class="sortable ' + (cls || '') + '" data-tbl="' + tbl + '" data-key="' + key + '">' + label + (s.key === key ? (s.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>'; }
  function bindSort(root, cb) { $$('th.sortable', root).forEach(function (h) { h.onclick = function () { var s = sortState[h.dataset.tbl] || {}; sortState[h.dataset.tbl] = { key: h.dataset.key, dir: s.key === h.dataset.key ? -s.dir : -1 }; cb(); }; }); }
  function emptyState(msg) { return '<div class="empty">' + msg + '</div>'; }
  function noData() { return emptyState('No devices yet. Open <a href="#/data">Data sources</a> to connect the collector feed, import a file, or turn on the demo network.'); }

  function legend(items) { return '<div class="legend">' + items.map(function (i) { return '<span><i class="ln' + (i.dash ? ' dash' : '') + '" style="background:var(' + i.color + ');color:var(' + i.color + ')"></i>' + esc(i.name) + '</span>'; }).join('') + '</div>'; }
  function seriesTable(times, series, fmt) {
    var step = Math.max(1, Math.floor(times.length / 24));
    var rows = ''; for (var i = times.length - 1; i >= 0; i -= step) rows += '<tr><td class="mono">' + tstr(times[i]) + '</td>' + series.map(function (s) { return '<td class="num">' + fmt(s.values[i]) + '</td>'; }).join('') + '</tr>';
    return '<details><summary class="note">Table view</summary><div class="tbl-wrap"><table><thead><tr><th>Time</th>' + series.map(function (s) { return '<th class="num">' + esc(s.name) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div></details>';
  }

  /* ---- Overview ---- */
  var Overview = {
    title: 'Overview',
    render: function (el) {
      if (!SRC.model.devices.length) { el.innerHTML = noData(); return; }
      el.innerHTML = '<div class="grid g4" id="kpis"></div>' +
        '<div class="card" style="margin-top:16px"><div class="card-head"><div class="grow"><h2>Network layers</h2><p class="sub">Current ingress throughput, busiest port and alarms per layer</p></div></div><div class="layer-row" id="layers"></div></div>' +
        '<div class="grid g21" style="margin-top:16px"><div class="card"><div class="card-head"><div class="grow"><h2>Traffic by layer</h2><p class="sub">Σ ingress over all counted ports · ' + cfg.range + '</p></div></div><div id="lgLayer"></div><div class="chart" id="chLayer"></div><div id="tblLayer"></div></div>' +
        '<div class="card"><div class="card-head"><div class="grow"><h2>Active alarms</h2><p class="sub" id="almSub"></p></div><a class="btn sm" href="#/alarms">All alarms</a></div><div id="almList"></div></div></div>' +
        '<div class="card" style="margin-top:16px"><div class="card-head"><div class="grow"><h2>Busiest interfaces</h2><p class="sub">Highest current utilisation across all devices</p></div><a class="btn sm" href="#/traffic">Traffic explorer</a></div><div class="tbl-wrap" id="topIf"></div></div>';
      this.chart = newChart($('#chLayer'), Charts.LineChart, this.chartOpts());
      this.update();
    },
    chartOpts: function () {
      var rt = rangeTimes(), series = [], times = [];
      TYPES.forEach(function (t) {
        var ids = []; SRC.model.devices.forEach(function (d) { if (d.type === t) d.ifaces.forEach(function (f) { if (counted(f)) ids.push(f.id); }); });
        if (!ids.length) return;
        var h = sumHist(ids, rt); times = h.map(function (p) { return p.t; });
        series.push({ name: TYPE_LABEL[t], color: TYPE_COLOR[t], values: h.map(function (p) { return p.in; }) });
      });
      $('#lgLayer').innerHTML = legend(series.map(function (s) { return { name: s.name, color: s.color }; }));
      $('#tblLayer').innerHTML = seriesTable(times, series, function (v) { return fmtBps(v); });
      return { height: 260, times: times, series: series, fmt: function (v) { return fmtBps(v, 0); } };
    },
    update: function (full) {
      if (!$('#kpis')) return;
      var devs = SRC.model.devices.filter(function (d) { return !d.pending; }), pend = SRC.model.devices.length - devs.length, up = 0, tot = 0, hot = 0, ifs = [], och = 0, ochBad = 0;
      var coreIn = 0;
      devs.forEach(function (d) {
        var h = SRC.health(d.id); if (!h || h.reach !== false) up++;
        d.ifaces.forEach(function (f) {
          var c = SRC.cur(f.id), u = util(c, f);
          if (u != null) { ifs.push({ f: f, c: c, u: u }); if (u >= cfg.thr.utilWarn) hot++; }
          if (d.type === 'ROUTER' && c && counted(f)) coreIn += c.in || 0;
        });
        if (d.channels) { var o = SRC.optics(d.id); och += o.length; }
      });
      var opticalAl = {}; ALARMS.active.forEach(function (a) { if (['rx', 'osnr', 'ber', 'los'].indexOf(a.type) >= 0) opticalAl[a.dev + a.obj] = 1; }); ochBad = Object.keys(opticalAl).length;
      var bySev = { critical: 0, major: 0, warning: 0 }; ALARMS.active.forEach(function (a) { bySev[a.sev] = (bySev[a.sev] || 0) + 1; });
      var kpi = function (href, lbl, val, small, foot) { return '<div class="card kpi"><a class="kpi-link" href="' + href + '"><div class="lbl">' + lbl + '</div><div class="val">' + val + (small ? '<small>' + small + '</small>' : '') + '</div><div class="foot">' + foot + '</div></a></div>'; };
      $('#kpis').innerHTML =
        kpi('#/devices', 'Devices reachable', up, '/ ' + devs.length, (devs.length - up ? stDot('critical', (devs.length - up) + ' unreachable') : stDot('ok', 'All reachable')) + (pend ? stDot('unknown', pend + ' not reporting yet') : '')) +
        kpi('#/traffic', 'Core router throughput', fmtBps(coreIn).split(' ')[0], fmtBps(coreIn).split(' ')[1] || '', 'Σ ingress on core router ports') +
        kpi('#/alarms', 'Active alarms', ALARMS.active.length, '', stDot('critical', bySev.critical + ' critical') + stDot('major', bySev.major + ' major') + stDot('warning', bySev.warning + ' warning')) +
        kpi('#/optical', 'Optical channels', och, ochBad ? '· ' + ochBad + ' degraded' : '', hot + ' interfaces ≥ ' + cfg.thr.utilWarn + '% utilisation');
      // layers
      $('#layers').innerHTML = TYPES.map(function (t) {
        var ds = devs.filter(function (d) { return d.type === t; }); if (!ds.length) return '';
        var tin = 0, mx = 0, mxF = null, al = 0;
        ds.forEach(function (d) { var s = devStats(d); tin += s.in; if (s.maxU > mx) { mx = s.maxU; mxF = s.maxF; } });
        ALARMS.active.forEach(function (a) { if (IDX.dev[a.dev] && IDX.dev[a.dev].type === t) al++; });
        return '<div class="layer"><div class="name"><i class="sw" style="background:var(' + TYPE_COLOR[t] + ')"></i>' + TYPE_LABEL[t] + ' <span class="muted" style="font-weight:400">· ' + ds.length + ' devices</span></div>' +
          '<div style="font-size:20px;font-weight:700;font-variant-numeric:tabular-nums">' + fmtBps(tin) + '</div>' +
          '<div class="stats"><span>Peak port <b>' + fmtPct(mx) + '</b></span><span>Alarms <b>' + al + '</b></span></div>' +
          (mxF ? '<div class="note mono" title="Busiest port">' + esc(mxF.dev + ' ' + mxF.name) + '</div>' : '') + '</div>';
      }).join('');
      // alarms
      var al = ALARMS.active.slice(0, 7);
      $('#almSub').textContent = ALARMS.active.length + ' active · ' + ALARMS.active.filter(isAck).length + ' acknowledged';
      $('#almList').innerHTML = al.length ? '<table><tbody>' + al.map(function (a) { return '<tr class="click" data-alarm="' + esc(a.id) + '"><td>' + sevTag(a.sev) + '</td><td><b>' + esc(a.dev) + '</b> <span class="mono muted">' + esc(a.obj) + '</span><div class="note">' + esc(a.text) + '</div></td><td class="note num">' + ago(a.raised) + '</td></tr>'; }).join('') + '</tbody></table>' : emptyState('No active alarms.');
      bindAlarmRows($('#almList'));
      // busiest
      ifs.sort(function (a, b) { return b.u - a.u; });
      $('#topIf').innerHTML = '<table><thead><tr><th>Device</th><th>Interface</th><th>Description</th><th class="num">Speed</th><th class="num">In</th><th class="num">Out</th><th style="width:180px">Utilisation</th></tr></thead><tbody>' +
        ifs.slice(0, 8).map(function (r) { var d = IDX.dev[r.f.dev]; return '<tr class="click" data-href="#/traffic/' + encodeURIComponent(r.f.id) + '"><td>' + typeTag(d.type) + ' ' + esc(d.name) + '</td><td class="mono">' + esc(r.f.name) + '</td><td class="muted">' + esc(r.f.desc || '') + '</td><td class="num">' + fmtSpeed(r.f.speed) + '</td><td class="num">' + fmtBps(r.c.in) + '</td><td class="num">' + fmtBps(r.c.out) + '</td><td>' + utilCell(r.u) + '</td></tr>'; }).join('') + '</tbody></table>';
      bindHrefRows($('#topIf'));
      if ((full || cfg.range === '1h') && this.chart) this.chart.set(this.chartOpts());
    }
  };

  /* ---- Topology ---- */
  var Topology = {
    title: 'Topology',
    render: function (el) {
      if (!SRC.model.devices.length) { el.innerHTML = noData(); return; }
      el.innerHTML = '<div class="card"><div class="card-head"><div class="grow"><h2>Network topology</h2><p class="sub">Layered view: IP links on top, optical transport spans below. Line colour shows current utilisation; dashed lines show which transport carries a link. Click a device to open it.</p></div></div>' +
        '<div class="legend"><span><i class="ln" style="background:var(--good)"></i>&lt; ' + cfg.thr.utilWarn + '%</span><span><i class="ln" style="background:var(--warn)"></i>≥ ' + cfg.thr.utilWarn + '%</span><span><i class="ln" style="background:var(--crit)"></i>≥ ' + cfg.thr.utilCrit + '% or down</span><span><i class="ln dash" style="color:var(--ink-3)"></i>rides on transport</span></div>' +
        '<div id="topo" style="overflow-x:auto"></div></div>';
      this.update();
    },
    update: function () {
      var box = $('#topo'); if (!box) return;
      var devs = SRC.model.devices, sites = [];
      var siteOrder = ['MKL', 'LMT'];
      devs.forEach(function (d) { if (sites.indexOf(d.site) < 0) sites.push(d.site); });
      sites.sort(function (a, b) { var x = siteOrder.indexOf(a), y = siteOrder.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
      var colW = Math.max(170, Math.floor((Math.max(760, box.clientWidth || 760) - 120) / Math.max(1, sites.length))), W = sites.length * colW + 120, laneH = 110, H = TYPES.length * laneH + 30, pos = {};
      TYPES.forEach(function (t, li) {
        sites.forEach(function (s, si) {
          var g = devs.filter(function (d) { return d.type === t && d.site === s; });
          g.forEach(function (d, k) { pos[d.id] = { x: 110 + si * colW + colW / 2 + (k - (g.length - 1) / 2) * Math.min(112, (colW - 20) / g.length), y: 40 + li * laneH + laneH / 2 - 10 + (g.length > 1 ? (k % 2) * 18 - 9 : 0) }; });
        });
      });
      function ucol(u, down) { return down ? 'var(--crit)' : u >= cfg.thr.utilCrit ? 'var(--crit)' : u >= cfg.thr.utilWarn ? 'var(--warn)' : 'var(--good)'; }
      var svg = '<svg class="topo" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" role="img" aria-label="Network topology">';
      TYPES.forEach(function (t, li) { svg += '<rect class="lanebg" x="0" y="' + (20 + li * laneH) + '" width="' + W + '" height="' + (laneH - 8) + '" rx="10" opacity=".5"/><text class="lane" x="12" y="' + (40 + li * laneH) + '">' + TYPE_LABEL[t] + '</text>'; });
      sites.forEach(function (s, si) { svg += '<text class="lane" x="' + (110 + si * colW + colW / 2) + '" y="14" text-anchor="middle">' + esc((cfg.mode === 'demo' && SITE_NAMES[s]) || s) + '</text>'; });
      var tipData = [];
      // transport riding (dashed)
      (SRC.model.links || []).forEach(function (L) {
        if (!L.path || !L.path.length) return;
        var fa = IDX.iface[L.a], fb = IDX.iface[L.b], ends = {};
        L.path.forEach(function (sid) { var sp = SRC.model.spans.filter(function (x) { return x.id === sid; })[0]; if (sp) { ends[sp.a] = (ends[sp.a] || 0) + 1; ends[sp.b] = (ends[sp.b] || 0) + 1; } });
        var e = Object.keys(ends).filter(function (k) { return ends[k] === 1; });
        [fa.dev, fb.dev].forEach(function (d) {
          var best = e.sort(function (x, y) { return Math.abs(pos[x].x - pos[d].x) - Math.abs(pos[y].x - pos[d].x); })[0];
          if (best && pos[best] && pos[d]) svg += '<line x1="' + pos[d].x + '" y1="' + pos[d].y + '" x2="' + pos[best].x + '" y2="' + pos[best].y + '" stroke="var(--ink-3)" stroke-dasharray="3 4" stroke-width="1"/>';
        });
      });
      function drawLink(a, b, f, label, bend) {
        if (!pos[a] || !pos[b]) return;
        var c = SRC.cur(f.id), u = util(c, f) || 0, down = c && c.oper === 'down';
        var x1 = pos[a].x, y1 = pos[a].y, x2 = pos[b].x, y2 = pos[b].y, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - (bend || 0);
        if (bend != null && bend !== 0 && Math.abs(x1 - x2) < 5) { mx = (x1 + x2) / 2 + (x1 < W / 2 ? -1 : 1) * (40 + bend); my = (y1 + y2) / 2; } // same-site vertical links curve sideways
        var wdt = f.speed >= 1e12 ? 6 : f.speed >= 1e11 ? 4 : 2.5;
        tipData.push('<div class="t">' + esc(label) + '</div><div class="r"><span>Utilisation</span><b>' + (down ? 'DOWN' : fmtPct(u)) + '</b></div><div class="r"><span>In / Out</span><b>' + fmtBps(c && c.in) + ' / ' + fmtBps(c && c.out) + '</b></div><div class="r"><span>Capacity</span><b>' + fmtSpeed(f.speed) + '</b></div>');
        svg += '<path class="lk" data-tip="' + (tipData.length - 1) + '" d="M' + x1 + ' ' + y1 + ' Q' + mx + ' ' + my + ' ' + x2 + ' ' + y2 + '" stroke="' + ucol(u, down) + '" stroke-width="' + wdt + '"' + (down ? ' stroke-dasharray="6 5"' : '') + '/>';
        svg += '<path d="M' + x1 + ' ' + y1 + ' Q' + mx + ' ' + my + ' ' + x2 + ' ' + y2 + '" stroke="transparent" stroke-width="14" fill="none" data-tip="' + (tipData.length - 1) + '"/>';
      }
      (SRC.model.spans || []).forEach(function (s) { var f = IDX.iface[s.ifA]; drawLink(s.a, s.b, f, s.a + ' ↔ ' + s.b + ' · ' + s.km + ' km · ' + s.lit + ' λ lit', 0); });
      var pairCount = {};
      (SRC.model.links || []).forEach(function (L) {
        var fa = IDX.iface[L.a]; if (!fa) return; var bd = L.b ? IDX.iface[L.b].dev : L.bDev; if (!bd) return;
        var k = [fa.dev, bd].sort().join('~'); pairCount[k] = (pairCount[k] || 0) + 1;
        var vertical = Math.abs(pos[fa.dev].x - pos[bd].x) < 5;
        var bend = (pairCount[k] - 1) * 26 + (vertical ? 1 : 0) + (IDX.dev[fa.dev].type === IDX.dev[bd].type && Math.abs(pos[fa.dev].x - pos[bd].x) > colW ? 46 : 0);
        drawLink(fa.dev, bd, fa, fa.dev + ' ' + fa.name + ' ↔ ' + bd + (L.ch ? ' · λ ' + L.ch : ''), bend);
      });
      devs.forEach(function (d) {
        var p = pos[d.id]; if (!p) return; var st = devStatus(d);
        var ring = st === 'ok' ? 'var(--good)' : st === 'warning' ? 'var(--warn)' : st === 'major' ? 'var(--serious)' : st === 'unknown' ? 'var(--ink-3)' : 'var(--crit)';
        svg += '<g class="node" data-dev="' + esc(d.id) + '" tabindex="0" role="link" aria-label="' + esc(d.name + ', ' + devLabel(st)) + '"' + (d.pending ? ' opacity=".55"' : '') + '><rect x="' + (p.x - 34) + '" y="' + (p.y - 11) + '" width="68" height="22" rx="6" fill="var(' + (TYPE_COLOR[d.type] || '--ink-3') + ')"' + (d.pending ? ' stroke-dasharray="4 3" style="stroke:var(--ink)"' : '') + '/>' +
          '<circle cx="' + (p.x + 30) + '" cy="' + (p.y - 9) + '" r="5" fill="' + ring + '" stroke="var(--surface)" stroke-width="2"/>' +
          '<text x="' + p.x + '" y="' + (p.y + 24) + '" text-anchor="middle">' + esc(d.name) + '</text>' +
          '<text x="' + p.x + '" y="' + (p.y + 4) + '" text-anchor="middle" style="font-size:10px;font-weight:700;fill:#0b0b0b">' + d.type + '</text></g>';
      });
      svg += '</svg>';
      box.innerHTML = svg;
      $$('[data-tip]', box).forEach(function (p) { p.addEventListener('mousemove', function (e) { Charts.showTip(e.clientX, e.clientY, tipData[+p.dataset.tip]); }); p.addEventListener('mouseleave', Charts.hideTip); });
      $$('.node', box).forEach(function (n) { var go = function () { location.hash = '#/device/' + encodeURIComponent(n.dataset.dev); }; n.onclick = go; n.onkeydown = function (e) { if (e.key === 'Enter') go(); }; });
    }
  };

  /* ---- Devices ---- */
  var devFilter = { type: '', q: '' };
  var Devices = {
    title: 'Devices',
    render: function (el) {
      el.innerHTML = '<div class="card"><div class="toolbar"><div class="chips" id="typeChips"></div><span class="grow"></span><input type="search" id="devQ" placeholder="Filter by name, site, IP, model…" aria-label="Filter devices" value="' + esc(devFilter.q) + '"><button class="btn primary" id="eqAdd">+ Add equipment</button></div><div class="tbl-wrap" id="devTbl"></div><div id="eqHidden"></div></div>';
      $('#eqAdd').onclick = function () { equipDialog(null); };
      $('#eqHidden').innerHTML = EQ.removed.length ? '<p class="note" style="margin-top:12px">Hidden from the NOC: ' + EQ.removed.map(function (n) { return '<button class="chip" data-restore="' + esc(n) + '">' + esc(n) + ' · Restore</button>'; }).join(' ') + '</p>' : '';
      $$('[data-restore]', el).forEach(function (b) { b.onclick = function () { EQ.removed = EQ.removed.filter(function (n) { return n !== b.dataset.restore; }); eqChanged(); }; });
      var chips = [''].concat(TYPES);
      $('#typeChips').innerHTML = chips.map(function (t) { var n = SRC.model.devices.filter(function (d) { return !t || d.type === t; }).length; return '<button class="chip' + (devFilter.type === t ? ' on' : '') + '" data-t="' + t + '">' + (t ? '<i class="sw" style="background:var(' + TYPE_COLOR[t] + ')"></i>' + TYPE_LABEL[t] : 'All') + ' <span class="muted">' + n + '</span></button>'; }).join('');
      $$('#typeChips .chip').forEach(function (c) { c.onclick = function () { devFilter.type = c.dataset.t; Devices.render(el); }; });
      $('#devQ').oninput = function (e) { devFilter.q = e.target.value; Devices.update(); };
      this.update();
    },
    update: function () {
      var tb = $('#devTbl'); if (!tb) return;
      var q = devFilter.q.toLowerCase(), rt = { t0: Date.now() - 3600000, t1: Date.now(), n: 30 };
      if (SRC.kind === 'import') { rt.t1 = SRC.lastUpdate(); rt.t0 = rt.t1 - 86400000; }
      var rows = SRC.model.devices.filter(function (d) { return (!devFilter.type || d.type === devFilter.type) && (!q || [d.name, d.site, d.ip, d.model, d.vendor].join(' ').toLowerCase().indexOf(q) >= 0); }).map(function (d) {
        var s = devStats(d), h = SRC.health(d.id) || {}, st = devStatus(d);
        var al = ALARMS.active.filter(function (a) { return a.dev === d.id; }).length;
        return { d: d, name: d.name, type: d.type, site: d.site, st: st, stR: st === 'down' ? 4 : SEV_RANK[st] || 0, cpu: h.cpu, temp: h.temp, tput: s.in, maxU: s.maxU, al: al, ports: d.ifaces.length };
      });
      var ss = sortState.dev || { key: 'stR', dir: -1 }; sorter(rows, ss.key, ss.dir);
      tb.innerHTML = rows.length ? '<table><thead><tr>' + th('dev', 'stR', 'Status') + th('dev', 'name', 'Device') + th('dev', 'type', 'Type') + th('dev', 'site', 'Site') + '<th>Model</th>' + th('dev', 'cpu', 'CPU', 'num') + th('dev', 'temp', 'Temp', 'num') + th('dev', 'tput', 'Throughput', 'num') + th('dev', 'maxU', 'Peak port', '') + th('dev', 'al', 'Alarms', 'num') + '<th>Last hour</th><th></th></tr></thead><tbody>' +
        rows.map(function (r) {
          var ids = r.d.ifaces.filter(counted).map(function (f) { return f.id; }), sp = sumHist(ids, rt).map(function (p) { return p.in; });
          return '<tr class="click" data-href="#/device/' + encodeURIComponent(r.d.id) + '"><td>' + stDot(r.st, devLabel(r.st)) + '</td><td><b>' + esc(r.name) + '</b>' + (r.d.registered || r.d.edited ? ' <span class="tag" title="Added or edited in the equipment register">edited</span>' : '') + '<div class="note mono">' + esc(r.d.ip || '') + '</div></td><td>' + typeTag(r.type) + '</td><td>' + esc(r.site) + '</td><td class="muted">' + esc([r.d.vendor, r.d.model].filter(Boolean).join(' ')) + '</td><td class="num">' + fmtPct(r.cpu) + '</td><td class="num">' + (r.temp == null ? '—' : r.temp.toFixed(0) + ' °C') + '</td><td class="num">' + fmtBps(r.tput) + '</td><td style="min-width:140px">' + utilCell(r.maxU) + '</td><td class="num">' + (r.al || '—') + '</td><td>' + Charts.spark(sp, TYPE_COLOR[r.type] || '--ink-3') + '</td><td><button class="btn sm" data-edit="' + esc(r.d.id) + '" aria-label="Edit ' + esc(r.d.name) + '">Edit</button></td></tr>';
        }).join('') + '</tbody></table>' : emptyState('No devices match the filter.');
      bindSort(tb, function () { Devices.update(); }); bindHrefRows(tb);
      $$('[data-edit]', tb).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); equipDialog(b.dataset.edit); }; });
    }
  };

  /* ---- Device detail ---- */
  var Device = {
    title: 'Device',
    render: function (el, arg) {
      var d = IDX.dev[arg]; if (!d) { el.innerHTML = emptyState('Device not found. <a href="#/devices">Back to devices</a>'); return; }
      this.d = d; this.sel = this.sel && this.sel.indexOf(d.id + '|') === 0 ? this.sel : '';
      $('#pageTitle').textContent = d.name;
      if (d.pending) {
        el.innerHTML = '<div class="toolbar"><a class="btn sm" href="#/devices">← Devices</a>' + stDot('unknown', 'Not reporting') + typeTag(d.type) + '<span class="grow"></span><button class="btn" id="eqEdit">Edit equipment</button></div>' +
          '<div class="card"><h2>Waiting for live data</h2><p class="sub">This equipment is in the register but ' + (cfg.mode === 'demo' ? 'is not part of the simulated network.' : 'the collector has not reported it yet.') + '</p>' + eqDetails(d) +
          '<p class="note" style="margin-top:12px">To bring it live, add it to the collector config (<span class="mono">devices.json</span>) with <b>exactly</b> the name <span class="mono">' + esc(d.name) + '</span>, its management IP and SNMP credentials. ' + (d.type === 'DWDM' || d.type === 'CWDM' ? 'For per-channel optics also set <span class="mono">optics_cmd</span> (for example the Huawei or Nokia script in <span class="mono">tools/optics/</span>). ' : '') + 'Its traffic, status and alarms appear here from the first poll, and the details you entered are kept.</p></div>';
        $('#eqEdit').onclick = function () { equipDialog(d.id); };
        return;
      }
      var opt = !!d.channels;
      el.innerHTML = '<div class="toolbar"><a class="btn sm" href="#/devices">← Devices</a><span id="devSt"></span>' + typeTag(d.type) + '<span class="muted">' + esc(d.site) + ' · ' + esc([d.vendor, d.model].filter(Boolean).join(' ')) + ' · <span class="mono">' + esc(d.ip || '') + '</span></span><span class="grow"></span><button class="btn sm" id="eqEdit">Edit equipment</button></div>' + (d.notes ? '<p class="note" style="margin:-4px 0 12px">' + esc(d.notes) + '</p>' : '') +
        '<div class="grid g4" id="devKpi"></div>' +
        '<div class="card" style="margin-top:16px"><div class="card-head"><div class="grow"><h2>Traffic</h2><p class="sub" id="trSub"></p></div><select id="ifSel" aria-label="Interface"><option value="">All ' + (opt ? 'client ' : '') + 'ports (Σ)</option>' + d.ifaces.map(function (f) { return '<option value="' + esc(f.id) + '"' + (Device.sel === f.id ? ' selected' : '') + '>' + esc(f.name + (f.desc ? ' — ' + f.desc : '')) + '</option>'; }).join('') + '</select></div>' + legend([{ name: 'In', color: '--s1' }, { name: 'Out', color: '--s2' }]) + '<div class="chart" id="devCh"></div></div>' +
        (opt ? '<div class="card" style="margin-top:16px"><div class="card-head"><div class="grow"><h2>Channel Rx power</h2><p class="sub">' + esc(d.grid || (d.type === 'DWDM' ? 'C-band channels' : 'CWDM wavelengths')) + ' · bar per lit channel and direction · dashed lines are the warning and critical thresholds</p></div></div><div class="chart" id="specCh"></div></div>' +
          '<div class="card" style="margin-top:16px"><h2>Optical channels</h2><p class="sub">Per-wavelength optics and carried traffic</p><div class="tbl-wrap" id="chTbl"></div></div>' : '') +
        '<div class="card" style="margin-top:16px"><h2>Interfaces</h2><p class="sub">' + d.ifaces.length + ' ports</p><div class="tbl-wrap" id="ifTbl"></div></div>' +
        '<div class="card" style="margin-top:16px"><h2>Alarms on this device</h2><div id="devAl"></div></div>';
      $('#eqEdit').onclick = function () { equipDialog(d.id); };
      $('#ifSel').onchange = function (e) { Device.sel = e.target.value; Device.chart.set(Device.chartOpts()); };
      this.chart = newChart($('#devCh'), Charts.LineChart, this.chartOpts());
      if (opt) this.spec = newChart($('#specCh'), Charts.BarChart, this.specOpts());
      this.update();
    },
    chartOpts: function () {
      var d = this.d, rt = rangeTimes(), ids = this.sel ? [this.sel] : d.ifaces.filter(counted).map(function (f) { return f.id; });
      var h = sumHist(ids, rt), f = this.sel ? IDX.iface[this.sel] : null;
      $('#trSub').textContent = (f ? f.name + ' · ' + fmtSpeed(f.speed) : 'Σ of ' + ids.length + ' ports') + ' · ' + cfg.range;
      var th = f && f.speed ? [{ v: f.speed * cfg.thr.utilWarn / 100, label: cfg.thr.utilWarn + '%' }, { v: f.speed * cfg.thr.utilCrit / 100, label: cfg.thr.utilCrit + '%' }] : [];
      return { height: 240, times: h.map(function (p) { return p.t; }), series: [{ name: 'In', color: '--s1', fill: true, values: h.map(function (p) { return p.in; }) }, { name: 'Out', color: '--s2', values: h.map(function (p) { return p.out; }) }], fmt: function (v) { return fmtBps(v, 0); }, thresholds: th, yMax: f && f.speed && Math.max.apply(null, h.map(function (p) { return Math.max(p.in || 0, p.out || 0); })) > f.speed * 0.6 ? f.speed : null };
    },
    specOpts: function () {
      var d = this.d, o = SRC.optics(d.id).slice().sort(function (a, b) { return (a.freq || 0) - (b.freq || 0) || String(a.port).localeCompare(b.port); });
      var rw = d.type === 'DWDM' ? cfg.thr.dwdmRxWarn : cfg.thr.cwdmRxWarn, rc = d.type === 'DWDM' ? cfg.thr.dwdmRxCrit : cfg.thr.cwdmRxCrit;
      return { height: 220, yMin: -40, yMax: 0, base: -40, fmt: function (v) { return v.toFixed(0); }, thresholds: [{ v: rw, label: 'warn ' + rw + ' dBm' }, { v: rc, label: 'crit ' + rc + ' dBm' }],
        bars: o.map(function (c) {
          var col = c.los || c.rx <= rc ? '--crit' : c.rx <= rw ? '--warn' : TYPE_COLOR[d.type];
          return { label: c.ch.replace(' nm', ''), value: c.rx == null ? -40 : c.rx, color: col,
            tip: '<div class="t">' + esc(c.ch) + ' · ' + esc(c.port) + '</div><div class="r"><span>λ</span><b>' + (c.lambda ? c.lambda.toFixed(2) + ' nm' : '—') + '</b></div><div class="r"><span>Tx / Rx</span><b>' + fmtDb(c.tx) + ' / ' + fmtDb(c.rx) + '</b></div>' + (c.osnr != null ? '<div class="r"><span>OSNR</span><b>' + fmtDb(c.osnr, 'dB') + '</b></div>' : '') + '<div class="r"><span>Pre-FEC BER</span><b>' + fmtBer(c.ber) + '</b></div><div class="r"><span>Status</span><b>' + (c.los ? 'LOS' : col === '--crit' ? 'Critical' : col === '--warn' ? 'Warning' : 'Normal') + '</b></div>' };
        }) };
    },
    update: function (full) {
      var d = this.d; if (!d || !$('#devKpi')) return;
      var h = SRC.health(d.id) || {}, s = devStats(d), st = devStatus(d);
      $('#devSt').innerHTML = stDot(st, devLabel(st));
      var k = function (l, v, f) { return '<div class="card kpi"><div class="lbl">' + l + '</div><div class="val">' + v + '</div><div class="foot">' + (f || '') + '</div></div>'; };
      $('#devKpi').innerHTML = k('Throughput (in / out)', fmtBps(s.in), 'Out ' + fmtBps(s.out)) + k('Peak port utilisation', fmtPct(s.maxU), s.maxF ? '<span class="mono">' + esc(s.maxF.name) + '</span>' : '') +
        k('CPU · memory', fmtPct(h.cpu), 'Memory ' + fmtPct(h.mem)) + k('Temperature', h.temp == null ? '—' : h.temp.toFixed(0) + ' °C', s.down + ' ports down');
      var rows = d.ifaces.map(function (f) { var c = SRC.cur(f.id) || {}; return { f: f, c: c, name: f.name, u: util(c, f), in: c.in, out: c.out, oper: c.oper, err: c.errIn || 0 }; });
      var ss = sortState.ifs || { key: 'name', dir: 1 }; sorter(rows, ss.key, ss.dir);
      $('#ifTbl').innerHTML = '<table><thead><tr>' + th('ifs', 'oper', 'Oper') + th('ifs', 'name', 'Interface') + '<th>Description</th><th>Role</th><th class="num">Speed</th>' + th('ifs', 'in', 'In', 'num') + th('ifs', 'out', 'Out', 'num') + th('ifs', 'u', 'Utilisation') + th('ifs', 'err', 'Errors/s', 'num') + '<th>Peer</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var peer = r.f.peer && IDX.iface[r.f.peer];
          return '<tr class="click" data-href="#/traffic/' + encodeURIComponent(r.f.id) + '"><td>' + stDot(r.oper === 'up' ? 'ok' : r.oper === 'down' ? 'down' : 'unknown', r.oper === 'up' ? 'Up' : r.oper === 'down' ? 'Down' : r.oper === 'unused' ? 'Not in service' : 'Unknown') + '</td><td class="mono">' + esc(r.name) + '</td><td class="muted">' + esc(r.f.desc || '') + '</td><td>' + esc(r.f.role || '') + '</td><td class="num">' + fmtSpeed(r.f.speed) + '</td><td class="num">' + fmtBps(r.in) + '</td><td class="num">' + fmtBps(r.out) + '</td><td style="min-width:140px">' + utilCell(r.u) + '</td><td class="num">' + (r.err || '0') + '</td><td>' + (peer ? '<a href="#/device/' + encodeURIComponent(peer.dev) + '">' + esc(peer.dev) + '</a> <span class="mono muted">' + esc(peer.name) + '</span>' : '<span class="muted">—</span>') + '</td></tr>';
        }).join('') + '</tbody></table>';
      bindSort($('#ifTbl'), function () { Device.update(); }); bindHrefRows($('#ifTbl'));
      if (d.channels) {
        var o = SRC.optics(d.id);
        $('#chTbl').innerHTML = o.length ? '<table><thead><tr><th>Status</th><th>Line port</th><th>Channel</th><th class="num" style="text-transform:none">λ (nm)</th><th class="num">Freq (THz)</th><th class="num">Tx</th><th class="num">Rx</th><th class="num">OSNR</th><th class="num">Pre-FEC BER</th><th class="num">Traffic in / out</th></tr></thead><tbody>' +
          o.map(function (c) { var st = opticState(d, c); return '<tr><td>' + stDot(st.s, st.l) + '</td><td class="mono">' + esc(c.port) + '</td><td class="mono">' + esc(c.ch) + '</td><td class="num">' + (c.lambda ? c.lambda.toFixed(2) : '—') + '</td><td class="num">' + (c.freq ? c.freq.toFixed(2) : '—') + '</td><td class="num">' + fmtDb(c.tx) + '</td><td class="num">' + fmtDb(c.rx) + '</td><td class="num">' + fmtDb(c.osnr, 'dB') + '</td><td class="num">' + fmtBer(c.ber) + '</td><td class="num">' + fmtBps(c.in) + ' / ' + fmtBps(c.out) + '</td></tr>'; }).join('') + '</tbody></table>' : emptyState('No channel data reported for this device.');
        if (this.spec) this.spec.set(this.specOpts());
      }
      var al = ALARMS.active.filter(function (a) { return a.dev === d.id; });
      $('#devAl').innerHTML = al.length ? alarmTable(al, false) : emptyState('No active alarms on this device.');
      bindAlarmRows($('#devAl'));
      if ((full || cfg.range === '1h') && this.chart) this.chart.set(this.chartOpts());
    }
  };
  function opticState(d, c) {
    var rw = d.type === 'DWDM' ? cfg.thr.dwdmRxWarn : cfg.thr.cwdmRxWarn, rc = d.type === 'DWDM' ? cfg.thr.dwdmRxCrit : cfg.thr.cwdmRxCrit;
    if (c.los) return { s: 'critical', l: 'LOS', r: 4 };
    if (c.rx != null && c.rx <= rc) return { s: 'critical', l: 'Low Rx', r: 3 };
    if ((c.osnr != null && c.osnr <= cfg.thr.osnrCrit) || (c.ber != null && c.ber >= cfg.thr.berCrit)) return { s: 'major', l: 'Degraded', r: 2 };
    if ((c.rx != null && c.rx <= rw) || (c.osnr != null && c.osnr <= cfg.thr.osnrWarn) || (c.ber != null && c.ber >= cfg.thr.berWarn)) return { s: 'warning', l: 'Marginal', r: 1 };
    return { s: 'ok', l: 'Normal', r: 0 };
  }

  /* ---- Traffic explorer ---- */
  var Traffic = {
    title: 'Traffic',
    render: function (el, arg) {
      if (!SRC.model.devices.length) { el.innerHTML = noData(); return; }
      if (arg && IDX.iface[arg]) this.sel = arg;
      if (!this.sel || !IDX.iface[this.sel]) { var f0 = null; SRC.model.devices.some(function (d) { return d.ifaces.some(function (f) { if (f.speed) { f0 = f; return true; } }); }); this.sel = f0 ? f0.id : SRC.model.devices[0].ifaces[0] && SRC.model.devices[0].ifaces[0].id; }
      var f = IDX.iface[this.sel];
      el.innerHTML = '<div class="card"><div class="toolbar"><select id="tDev" aria-label="Device">' + SRC.model.devices.map(function (d) { return '<option' + (f && d.id === f.dev ? ' selected' : '') + ' value="' + esc(d.id) + '">' + esc(d.type + ' · ' + d.name) + '</option>'; }).join('') + '</select><select id="tIf" aria-label="Interface"></select><span class="grow"></span><button class="btn sm" id="tCsv">Export CSV</button></div>' +
        '<div class="grid g4" id="tStats"></div><div style="margin-top:12px">' + legend([{ name: 'In', color: '--s1' }, { name: 'Out', color: '--s2' }, { name: '95th percentile (max of in/out)', color: '--ink-3', dash: true }]) + '</div><div class="chart" id="tCh"></div><div id="tTbl"></div></div>' +
        '<div class="card" style="margin-top:16px"><div class="card-head"><div class="grow"><h2>Interface ranking</h2><p class="sub">Average, peak and 95th-percentile utilisation over ' + cfg.range + '</p></div><div class="chips" id="rkChips"></div></div><div class="tbl-wrap" id="rank"></div></div>';
      var fillIf = function () { var d = IDX.dev[$('#tDev').value]; $('#tIf').innerHTML = d.ifaces.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === Traffic.sel ? ' selected' : '') + '>' + esc(x.name + (x.desc ? ' — ' + x.desc : '')) + '</option>'; }).join(''); };
      fillIf();
      $('#tDev').onchange = function () { fillIf(); Traffic.sel = $('#tIf').value; Traffic.draw(); };
      $('#tIf').onchange = function () { Traffic.sel = $('#tIf').value; Traffic.draw(); };
      $('#tCsv').onclick = function () { Traffic.csv(); };
      this.rkType = this.rkType || '';
      $('#rkChips').innerHTML = [''].concat(TYPES).map(function (t) { return '<button class="chip' + (Traffic.rkType === t ? ' on' : '') + '" data-t="' + t + '">' + (t ? TYPE_LABEL[t] : 'All') + '</button>'; }).join('');
      $$('#rkChips .chip').forEach(function (c) { c.onclick = function () { Traffic.rkType = c.dataset.t; $$('#rkChips .chip').forEach(function (x) { x.classList.toggle('on', x === c); }); Traffic.rank(); }; });
      this.chart = null; this.draw(); this.rank();
    },
    data: function () { var rt = rangeTimes(); return SRC.hist(this.sel, rt.t0, rt.t1, rt.n); },
    draw: function () {
      var f = IDX.iface[this.sel]; if (!f) return; var h = this.data();
      var vals = h.map(function (p) { return Math.max(p.in || 0, p.out || 0); }).filter(function (v, i) { return h[i].in != null; }).sort(function (a, b) { return a - b; });
      var p95 = vals.length ? vals[Math.floor(vals.length * 0.95) - 1 >= 0 ? Math.floor(vals.length * 0.95) - 1 : 0] : null;
      var ins = h.map(function (p) { return p.in; }).filter(function (v) { return v != null; }), outs = h.map(function (p) { return p.out; }).filter(function (v) { return v != null; });
      var avg = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
      var mx = function (a) { return a.length ? Math.max.apply(null, a) : null; };
      var rt = rangeTimes(), secs = (rt.t1 - rt.t0) / 1000, c = SRC.cur(f.id) || {};
      var vol = (avg(ins) || 0) * secs / 8 + (avg(outs) || 0) * secs / 8;
      var k = function (l, v, ft) { return '<div class="card kpi" style="padding:12px"><div class="lbl">' + l + '</div><div class="val" style="font-size:20px">' + v + '</div><div class="foot">' + (ft || '') + '</div></div>'; };
      $('#tStats').innerHTML = k('Now (in / out)', fmtBps(c.in), 'Out ' + fmtBps(c.out) + ' · ' + fmtPct(util(c, f))) + k('Average', fmtBps(avg(ins)), 'Out ' + fmtBps(avg(outs))) + k('Peak', fmtBps(mx(ins)), 'Out ' + fmtBps(mx(outs))) + k('95th percentile', fmtBps(p95), f.speed ? fmtPct(p95 / f.speed * 100) + ' of ' + fmtSpeed(f.speed) + ' · ' + fmtBytes(vol) + ' moved' : fmtBytes(vol) + ' moved');
      var times = h.map(function (p) { return p.t; });
      var series = [{ name: 'In', color: '--s1', fill: true, values: h.map(function (p) { return p.in; }) }, { name: 'Out', color: '--s2', values: h.map(function (p) { return p.out; }) }, { name: '95th pct', color: '--ink-3', dash: true, values: h.map(function () { return p95; }) }];
      var opts = { height: 280, times: times, series: series, fmt: function (v) { return fmtBps(v, 0); }, thresholds: f.speed ? [{ v: f.speed * cfg.thr.utilWarn / 100, label: cfg.thr.utilWarn + '% of ' + fmtSpeed(f.speed) }, { v: f.speed * cfg.thr.utilCrit / 100, label: cfg.thr.utilCrit + '%' }] : [] };
      if (this.chart) this.chart.set(opts); else this.chart = newChart($('#tCh'), Charts.LineChart, opts);
      $('#tTbl').innerHTML = seriesTable(times, series.slice(0, 2), function (v) { return fmtBps(v); });
    },
    rank: function () {
      var rt = rangeTimes(), n = Math.min(rt.n, 96), rows = [];
      SRC.model.devices.forEach(function (d) {
        if (Traffic.rkType && d.type !== Traffic.rkType) return;
        d.ifaces.forEach(function (f) {
          if (!f.speed) return;
          var h = SRC.hist(f.id, rt.t0, rt.t1, n).map(function (p) { return p.in == null ? null : Math.max(p.in || 0, p.out || 0) / f.speed * 100; }).filter(function (v) { return v != null; });
          if (!h.length) return; var s = h.slice().sort(function (a, b) { return a - b; });
          rows.push({ f: f, d: d, dev: d.name, name: f.name, avg: h.reduce(function (a, b) { return a + b; }, 0) / h.length, peak: s[s.length - 1], p95: s[Math.max(0, Math.floor(s.length * 0.95) - 1)], spark: h });
        });
      });
      var ss = sortState.rank || { key: 'p95', dir: -1 }; sorter(rows, ss.key, ss.dir);
      $('#rank').innerHTML = '<table><thead><tr>' + th('rank', 'dev', 'Device') + th('rank', 'name', 'Interface') + '<th>Description</th><th class="num">Speed</th>' + th('rank', 'avg', 'Average') + th('rank', 'p95', '95th pct') + th('rank', 'peak', 'Peak') + '<th>Trend</th></tr></thead><tbody>' +
        rows.slice(0, 40).map(function (r) { return '<tr class="click" data-sel="' + esc(r.f.id) + '"><td>' + typeTag(r.d.type) + ' ' + esc(r.dev) + '</td><td class="mono">' + esc(r.name) + '</td><td class="muted">' + esc(r.f.desc || '') + '</td><td class="num">' + fmtSpeed(r.f.speed) + '</td><td style="min-width:120px">' + utilCell(r.avg) + '</td><td style="min-width:120px">' + utilCell(r.p95) + '</td><td style="min-width:120px">' + utilCell(r.peak) + '</td><td>' + Charts.spark(r.spark, TYPE_COLOR[r.d.type]) + '</td></tr>'; }).join('') + '</tbody></table>' + (rows.length > 40 ? '<p class="note">Showing the top 40 of ' + rows.length + ' interfaces.</p>' : '');
      bindSort($('#rank'), function () { Traffic.rank(); });
      $$('#rank tr[data-sel]').forEach(function (tr) { tr.onclick = function () { Traffic.sel = tr.dataset.sel; history.replaceState(null, '', '#/traffic/' + encodeURIComponent(Traffic.sel)); Traffic.render($('#view')); window.scrollTo({ top: 0, behavior: 'smooth' }); }; });
    },
    csv: function () {
      var f = IDX.iface[this.sel], h = this.data();
      var txt = 'timestamp,device,interface,in_bps,out_bps,speed_bps\n' + h.map(function (p) { return new Date(p.t).toISOString() + ',' + csvQ(f.dev) + ',' + csvQ(f.name) + ',' + (p.in == null ? '' : Math.round(p.in)) + ',' + (p.out == null ? '' : Math.round(p.out)) + ',' + (f.speed || ''); }).join('\n');
      download('traffic-' + f.dev + '-' + f.name.replace(/[^\w.-]+/g, '_') + '-' + cfg.range + '.csv', txt, 'text/csv');
    },
    update: function (full) {
      if (!$('#tCh')) return;
      if (full) { this.draw(); this.rank(); return; }
      if (cfg.range === '1h') this.draw();
    }
  };

  /* ---- Optical ---- */
  var Optical = {
    title: 'Optical layer',
    render: function (el) {
      var od = SRC.model.devices.filter(function (d) { return d.channels; });
      if (!od.length) { el.innerHTML = emptyState('No DWDM or CWDM devices. Add devices of type DWDM or CWDM with a <code>channels</code> list in the feed.'); return; }
      el.innerHTML = '<div class="grid g4" id="oKpi"></div><div class="grid g2" style="margin-top:16px" id="spans"></div>' +
        '<div class="card" style="margin-top:16px"><div class="card-head"><div class="grow"><h2>All channels</h2><p class="sub">Sorted by worst margin first. Margin = Rx − critical threshold.</p></div><div class="chips" id="oChips"></div></div><div class="tbl-wrap" id="oTbl"></div></div>';
      this.tech = this.tech || '';
      $('#oChips').innerHTML = ['', 'DWDM', 'CWDM'].map(function (t) { return '<button class="chip' + (Optical.tech === t ? ' on' : '') + '" data-t="' + t + '">' + (t || 'All') + '</button>'; }).join('');
      $$('#oChips .chip').forEach(function (c) { c.onclick = function () { Optical.tech = c.dataset.t; $$('#oChips .chip').forEach(function (x) { x.classList.toggle('on', x === c); }); Optical.update(); }; });
      // one spectrum card per transport device
      $('#spans').innerHTML = od.map(function (d, i) { return '<div class="card"><div class="card-head"><div class="grow"><h2><a href="#/device/' + encodeURIComponent(d.id) + '">' + esc(d.name) + '</a></h2><p class="sub">' + typeTag(d.type) + ' ' + esc(d.site) + ' · Rx power per channel (dBm)</p></div></div><div class="chart" id="sp' + i + '"></div></div>'; }).join('');
      this.specs = od.map(function (d, i) { Device.d = d; return { d: d, c: newChart($('#sp' + i), Charts.BarChart, Object.assign(Device.specOpts(), { height: 170 })) }; });
      this.update();
    },
    update: function () {
      if (!$('#oTbl')) return;
      var rows = [], cnt = { total: 0, ok: 0, warn: 0, crit: 0 };
      SRC.model.devices.forEach(function (d) {
        if (!d.channels) return;
        SRC.optics(d.id).forEach(function (c) {
          var st = opticState(d, c); cnt.total++; if (st.r >= 3) cnt.crit++; else if (st.r >= 1) cnt.warn++; else cnt.ok++;
          if (Optical.tech && d.type !== Optical.tech) return;
          var rc = d.type === 'DWDM' ? cfg.thr.dwdmRxCrit : cfg.thr.cwdmRxCrit;
          rows.push({ d: d, c: c, st: st, dev: d.name, margin: c.rx == null ? null : c.rx - rc, r: st.r });
        });
      });
      rows.sort(function (a, b) { return b.r - a.r || (a.margin == null ? 1 : b.margin == null ? -1 : a.margin - b.margin); });
      var k = function (l, v, f) { return '<div class="card kpi"><div class="lbl">' + l + '</div><div class="val">' + v + '</div><div class="foot">' + f + '</div></div>'; };
      var spans = SRC.model.spans || [];
      $('#oKpi').innerHTML = k('Lit channels (both ends)', cnt.total, stDot('ok', cnt.ok + ' normal')) + k('Marginal / degraded', cnt.warn, stDot('warning', 'Low Rx, OSNR or BER')) + k('Critical / LOS', cnt.crit, stDot(cnt.crit ? 'critical' : 'ok', cnt.crit ? 'Investigate now' : 'None')) +
        k('Transport spans', spans.length || '—', spans.length ? spans.map(function (s) { return s.km; }).reduce(function (a, b) { return a + b; }, 0) + ' km of fibre' : 'Report spans in the feed');
      $('#oTbl').innerHTML = '<table><thead><tr><th>Status</th><th>Device</th><th>Port</th><th>Channel</th><th class="num" style="text-transform:none">λ (nm)</th><th class="num">Tx</th><th class="num">Rx</th><th class="num">Margin</th><th class="num">OSNR</th><th class="num">Pre-FEC BER</th><th class="num">Traffic</th></tr></thead><tbody>' +
        rows.map(function (r) { var c = r.c; return '<tr class="click" data-href="#/device/' + encodeURIComponent(r.d.id) + '"><td>' + stDot(r.st.s, r.st.l) + '</td><td>' + typeTag(r.d.type) + ' ' + esc(r.dev) + '</td><td class="mono">' + esc(c.port) + '</td><td class="mono">' + esc(c.ch) + '</td><td class="num">' + (c.lambda ? c.lambda.toFixed(2) : '—') + '</td><td class="num">' + fmtDb(c.tx) + '</td><td class="num">' + fmtDb(c.rx) + '</td><td class="num">' + (r.margin == null ? '—' : r.margin.toFixed(1) + ' dB') + '</td><td class="num">' + fmtDb(c.osnr, 'dB') + '</td><td class="num">' + fmtBer(c.ber) + '</td><td class="num">' + fmtBps(Math.max(c.in || 0, c.out || 0)) + '</td></tr>'; }).join('') + '</tbody></table>';
      bindHrefRows($('#oTbl'));
      (this.specs || []).forEach(function (s) { Device.d = s.d; s.c.set(Object.assign(Device.specOpts(), { height: 170 })); });
    }
  };

  /* ---- Equipment editor ---- */
  var VENDORS = ['Huawei', 'Nokia', 'Cisco', 'Juniper', 'Ciena', 'ZTE', 'Infinera', 'Fiberhome', 'FS', 'Arista'];
  function eqDetails(d) {
    return '<dl class="kv"><dt>Name</dt><dd class="mono">' + esc(d.name) + '</dd><dt>Type</dt><dd>' + esc(TYPE_LABEL[d.type] || d.type || '—') + '</dd><dt>Site</dt><dd>' + esc(d.site || '—') + '</dd><dt>Management IP</dt><dd class="mono">' + esc(d.ip || '—') + '</dd><dt>Vendor / model</dt><dd>' + esc([d.vendor, d.model].filter(Boolean).join(' ') || '—') + '</dd>' + (d.notes ? '<dt>Notes</dt><dd>' + esc(d.notes) + '</dd>' : '') + '</dl>';
  }
  function eqChanged(goto) {
    saveEq() || alert('Browser storage is full or blocked; the change may not be kept.');
    buildSource(); initAlarms();
    if (goto) location.hash = goto; route();
  }
  function equipDialog(id) {
    var d = id ? IDX.dev[id] : null, isNew = !d;
    var added = d && EQ.added.filter(function (a) { return a.name === d.id; })[0];
    var v = d ? { type: d.type, site: d.site === '—' ? '' : d.site, ip: d.ip || '', vendor: d.vendor || '', model: d.model || '', notes: d.notes || '' } : { type: 'DWDM', site: '', ip: '', vendor: '', model: '', notes: '' };
    var sites = []; SRC.model.devices.forEach(function (x) { if (x.site && x.site !== '—' && sites.indexOf(x.site) < 0) sites.push(x.site); });
    var field = function (k, label, inner, hint) { return '<div class="form-row"><label for="eq_' + k + '">' + label + '</label><div>' + inner + (hint ? '<div class="note">' + hint + '</div>' : '') + '</div></div>'; };
    var inp = function (k, extra) { return '<input type="text" id="eq_' + k + '" value="' + esc(v[k]) + '" style="width:100%"' + (extra || '') + '>'; };
    $('#dlgBody').innerHTML = '<h3>' + (isNew ? 'Add equipment' : 'Edit ' + esc(d.name)) + '</h3>' +
      (isNew ? '' : d.pending ? '<p class="note">Not reporting yet. It goes live when the collector reports this name.</p>' : '<p class="note">Live device. Your changes are shown instead of the reported values and are kept across polls.</p>') +
      field('name', 'Name', '<input type="text" id="eq_name" value="' + esc(d ? d.name : '') + '" style="width:100%" maxlength="64" placeholder="e.g. DWDM-LMT-03"' + (isNew ? '' : ' disabled') + '>', isNew ? 'Use exactly the name the collector will report (the <span class="mono">name</span> in devices.json).' : 'The name links this entry to live data, so it can’t be changed.') +
      field('type', 'Type', '<select id="eq_type" style="width:100%">' + TYPES.map(function (t) { return '<option value="' + t + '"' + (v.type === t ? ' selected' : '') + '>' + TYPE_LABEL[t] + '</option>'; }).join('') + '</select>') +
      field('site', 'Site', inp('site', ' list="eq_sites" placeholder="e.g. LMT"') + '<datalist id="eq_sites">' + sites.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>') +
      field('ip', 'Management IP', inp('ip', ' placeholder="e.g. 10.10.0.4" inputmode="decimal"')) +
      field('vendor', 'Vendor', inp('vendor', ' list="eq_vendors"') + '<datalist id="eq_vendors">' + VENDORS.map(function (x) { return '<option value="' + x + '">'; }).join('') + '</datalist>') +
      field('model', 'Model', inp('model', ' placeholder="e.g. 1830 PSS-16II"')) +
      field('notes', 'Notes', '<textarea id="eq_notes" rows="2" style="width:100%" placeholder="Rack, circuit ID, commissioning date…">' + esc(v.notes) + '</textarea>') +
      '<p class="note" id="eq_err" role="alert" style="color:var(--crit)"></p>' +
      '<div class="dlg-actions">' + (isNew ? '' : '<button class="btn danger" id="eq_del" style="margin-right:auto">' + (d.pending ? 'Delete' : 'Hide from NOC') + '</button>') +
      (d && d.edited && !added ? '<button class="btn" id="eq_reset">Reset to reported values</button>' : '') +
      '<button class="btn" id="eq_cancel">Cancel</button><button class="btn primary" id="eq_save">' + (isNew ? 'Add' : 'Save') + '</button></div>';
    var dlg = $('#dlg'); dlg.showModal(); (isNew ? $('#eq_name') : $('#eq_site')).focus();
    $('#eq_cancel').onclick = function () { dlg.close(); };
    $('#eq_save').onclick = function () {
      var vals = {}; EQ_FIELDS.forEach(function (k) { vals[k] = $('#eq_' + k).value.trim(); });
      if (vals.ip && !/^[0-9a-fA-F:.]+$/.test(vals.ip)) { $('#eq_err').textContent = 'Management IP must be an IPv4 or IPv6 address.'; return; }
      if (isNew) {
        var name = $('#eq_name').value.trim();
        if (!/^[\w.:\/-][\w .:\/-]{0,63}$/.test(name)) { $('#eq_err').textContent = 'Name: 1–64 letters, digits, spaces or . _ - : /'; return; }
        if (IDX.dev[name] || EQ.added.some(function (a) { return a.name === name; })) { $('#eq_err').textContent = name + ' already exists.'; return; }
        EQ.removed = EQ.removed.filter(function (n) { return n !== name; });
        EQ.added.push(Object.assign({ name: name }, vals));
        dlg.close(); eqChanged('#/device/' + encodeURIComponent(name)); return;
      }
      if (added) Object.assign(added, vals); else EQ.edits[d.id] = vals;
      dlg.close(); eqChanged();
    };
    if (!isNew) $('#eq_del').onclick = function () {
      if (!confirm(d.pending ? 'Delete ' + d.name + ' from the equipment register?' : 'Hide ' + d.name + ' from the NOC? Its data is not deleted, and you can restore it from the Devices page.')) return;
      EQ.added = EQ.added.filter(function (a) { return a.name !== d.id; });
      delete EQ.edits[d.id];
      if (!d.pending) EQ.removed.push(d.id);
      dlg.close(); eqChanged('#/devices');
    };
    if ($('#eq_reset')) $('#eq_reset').onclick = function () { delete EQ.edits[d.id]; dlg.close(); eqChanged(); };
  }

  /* ---- Alarms ---- */
  var almState = { tab: 'active', sev: '', q: '' };
  function alarmTable(list, showClear) {
    return '<table><thead><tr><th>Severity</th><th>Device</th><th>Object</th><th>Condition</th><th>Raised</th>' + (showClear ? '<th>Cleared</th><th class="num">Duration</th>' : '<th class="num">Age</th>') + '<th>State</th></tr></thead><tbody>' +
      list.map(function (a) { return '<tr class="click" data-alarm="' + esc(a.id) + '"><td>' + sevTag(a.sev) + '</td><td><b>' + esc(a.dev) + '</b></td><td class="mono">' + esc(a.obj) + '</td><td>' + esc(a.text) + '</td><td class="mono">' + tstr(a.raised) + '</td>' + (showClear ? '<td class="mono">' + (a.cleared ? tstr(a.cleared) : '<span class="st critical"><i></i>Active</span>') + '</td><td class="num">' + dur((a.cleared || Date.now()) - a.raised) + '</td>' : '<td class="num">' + dur(Date.now() - a.raised) + '</td>') + '<td>' + (isAck(a) ? '<span class="tag">✓ Acked</span>' : '<span class="muted">New</span>') + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function findAlarm(id) { for (var i = ALARMS.log.length - 1; i >= 0; i--) if (ALARMS.log[i].id === id) return ALARMS.log[i]; return null; }
  function bindAlarmRows(root) { $$('tr[data-alarm]', root).forEach(function (tr) { tr.onclick = function () { alarmDialog(findAlarm(tr.dataset.alarm)); }; }); }
  function bindHrefRows(root) { $$('tr[data-href]', root).forEach(function (tr) { tr.onclick = function (e) { if (e.target.closest('a')) return; location.hash = tr.dataset.href; }; }); }
  function alarmDialog(a) {
    if (!a) return; var ack = ALARMS.acks[a.id];
    var d = IDX.dev[a.dev];
    $('#dlgBody').innerHTML = '<h3>' + sevTag(a.sev) + ' ' + esc(a.text) + '</h3><dl class="kv"><dt>Device</dt><dd>' + (d ? '<a href="#/device/' + encodeURIComponent(a.dev) + '">' + esc(a.dev) + '</a> · ' + esc(d.type) + ' · ' + esc(d.site) : esc(a.dev)) + '</dd><dt>Object</dt><dd class="mono">' + esc(a.obj) + '</dd><dt>Type</dt><dd>' + esc(a.type) + '</dd><dt>Raised</dt><dd>' + tstr(a.raised) + '</dd><dt>Last seen</dt><dd>' + tstr(a.last) + '</dd><dt>Cleared</dt><dd>' + (a.cleared ? tstr(a.cleared) : 'Still active') + '</dd><dt>Duration</dt><dd>' + dur((a.cleared || Date.now()) - a.raised) + '</dd>' +
      (ack ? '<dt>Acknowledged</dt><dd>' + tstr(ack.t) + (ack.note ? '<br>' + esc(ack.note) : '') + '</dd>' : '') + '</dl>' +
      '<p class="note" style="margin-top:12px">' + esc(runbook(a)) + '</p>' +
      '<label class="note" for="ackNote">Note</label><textarea id="ackNote" rows="2" style="width:100%" placeholder="e.g. Ticket INC-1234, field team dispatched">' + esc(ack && ack.note || '') + '</textarea>' +
      '<div class="dlg-actions"><button class="btn" id="dlgClose">Close</button>' + (ack ? '<button class="btn" id="dlgUnack">Un-acknowledge</button>' : '') + '<button class="btn primary" id="dlgAck">' + (ack ? 'Save note' : 'Acknowledge') + '</button></div>';
    var dlg = $('#dlg'); dlg.showModal();
    $('#dlgClose').onclick = function () { dlg.close(); };
    $('#dlgAck').onclick = function () { ALARMS.acks[a.id] = { t: Date.now(), note: $('#ackNote').value.trim() }; saveAlarms(); dlg.close(); refresh(); };
    if (ack) $('#dlgUnack').onclick = function () { delete ALARMS.acks[a.id]; saveAlarms(); dlg.close(); refresh(); };
    $$('a', dlg).forEach(function (x) { x.addEventListener('click', function () { dlg.close(); }); });
  }
  function runbook(a) {
    return ({
      los: 'Runbook: check the far-end transponder and amplifier alarms, compare both ends of the span, then run an OTDR trace to locate a fibre cut. Confirm traffic rerouted to protection.',
      rx: 'Runbook: low receive power. Inspect and clean connectors/patch cords, check the attenuator, compare with Tx at the far end and the span loss baseline.',
      osnr: 'Runbook: low OSNR. Check amplifier gain and tilt, channel power equalisation and recent span loss changes.',
      ber: 'Runbook: rising pre-FEC BER. Watch the trend; plan a maintenance window before it reaches the FEC limit. Check OSNR and chromatic dispersion settings.',
      down: 'Runbook: interface down. Check the optic (DOM), the patch, the far-end port and any transport alarms on the carrying wavelength.',
      util: 'Runbook: high utilisation. Check for traffic shifts from a failed path, top talkers on the port, and plan capacity (add a wavelength or LAG member).',
      errors: 'Runbook: input errors. Check the optic DOM readings and clean or replace the patch cord / SFP. Look for duplex mismatch on copper ports.',
      cpu: 'Runbook: high CPU. Check routing protocol churn (BGP/IS-IS flaps), SNMP polling load and control-plane policing drops.',
      temp: 'Runbook: high temperature. Check fan tray status, site air-conditioning and filter blockage.',
      unreachable: 'Runbook: device unreachable. Check management network/DCN path, power at site, and whether in-band traffic is still passing.'
    })[a.type] || '';
  }
  var Alarms = {
    title: 'Alarms',
    render: function (el) {
      el.innerHTML = '<div class="card"><div class="toolbar"><div class="seg" id="almTabs"><button data-t="active">Active</button><button data-t="history">History</button></div><div class="chips" id="almSev"></div><span class="grow"></span><input type="search" id="almQ" placeholder="Filter by device, object, text…" aria-label="Filter alarms" value="' + esc(almState.q) + '"><button class="btn sm" id="almAckAll">Acknowledge visible</button><button class="btn sm" id="almCsv">Export CSV</button></div><div class="tbl-wrap" id="almTbl"></div></div>';
      $$('#almTabs button').forEach(function (b) { b.onclick = function () { almState.tab = b.dataset.t; Alarms.update(); }; });
      $('#almQ').oninput = function (e) { almState.q = e.target.value; Alarms.update(); };
      $('#almAckAll').onclick = function () { Alarms.list().forEach(function (a) { if (!ALARMS.acks[a.id]) ALARMS.acks[a.id] = { t: Date.now(), note: 'Bulk acknowledge' }; }); saveAlarms(); refresh(); };
      $('#almCsv').onclick = function () { download('alarms-' + almState.tab + '.csv', 'severity,device,object,type,condition,raised,cleared,acknowledged\n' + Alarms.list().map(function (a) { return [a.sev, a.dev, a.obj, a.type, a.text, new Date(a.raised).toISOString(), a.cleared ? new Date(a.cleared).toISOString() : '', isAck(a) ? 'yes' : 'no'].map(csvQ).join(','); }).join('\n'), 'text/csv'); };
      this.update();
    },
    list: function () {
      var src = almState.tab === 'active' ? ALARMS.active : ALARMS.log.slice().reverse(), q = almState.q.toLowerCase();
      return src.filter(function (a) { return (!almState.sev || a.sev === almState.sev) && (!q || (a.dev + ' ' + a.obj + ' ' + a.text).toLowerCase().indexOf(q) >= 0); });
    },
    update: function () {
      if (!$('#almTbl')) return;
      $$('#almTabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === almState.tab); });
      var base = almState.tab === 'active' ? ALARMS.active : ALARMS.log;
      $('#almSev').innerHTML = ['', 'critical', 'major', 'warning'].map(function (s) { var n = base.filter(function (a) { return !s || a.sev === s; }).length; return '<button class="chip' + (almState.sev === s ? ' on' : '') + '" data-s="' + s + '">' + (s ? '<i class="sw" style="background:var(--' + (s === 'critical' ? 'crit' : s === 'major' ? 'serious' : 'warn') + ')"></i>' + SEV_LABEL[s] : 'All') + ' <span class="muted">' + n + '</span></button>'; }).join('');
      $$('#almSev .chip').forEach(function (c) { c.onclick = function () { almState.sev = c.dataset.s; Alarms.update(); }; });
      var l = this.list();
      $('#almTbl').innerHTML = l.length ? alarmTable(l.slice(0, 300), almState.tab === 'history') + (l.length > 300 ? '<p class="note">Showing 300 of ' + l.length + '. Export CSV for all.</p>' : '') : emptyState(almState.tab === 'active' ? 'No active alarms.' : 'No alarm history.');
      bindAlarmRows($('#almTbl'));
    }
  };

  /* ---- Data sources ---- */
  var feedTimer = null, feedErr = '';
  function pollFeed() {
    if (cfg.mode !== 'feed' || !cfg.feedUrl) return;
    fetch(cfg.feedUrl, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (js) {
      var before = Object.keys(stores.feed.devs).length + ':' + countIfs(stores.feed);
      stores.feed.ingest(js); stores.feed.save(); feedErr = '';
      if (before !== Object.keys(stores.feed.devs).length + ':' + countIfs(stores.feed)) { buildSource(); route(); }
      else { var t = Date.now(); buildSource(); applyEval(evaluate(t, false), t); saveAlarms(); refresh(); }
    }).catch(function (e) { feedErr = e.message || String(e); renderChrome(); var fe = $('#feedErr'); if (fe) fe.textContent = 'Last poll failed: ' + feedErr; });
  }
  function countIfs(st) { var n = 0; Object.keys(st.devs).forEach(function (d) { n += Object.keys(st.devs[d].ifs).length + (st.devs[d].ch || []).length; }); return n; }
  function startFeed() { clearInterval(feedTimer); feedTimer = null; if (cfg.mode === 'feed' && cfg.feedUrl) { pollFeed(); feedTimer = setInterval(pollFeed, Math.max(5, cfg.feedSec) * 1000); } }
  function setMode(m) { cfg.mode = m; saveCfg(); buildSource(); initAlarms(); startFeed(); route(); }
  var Data = {
    title: 'Data sources',
    render: function (el) {
      var mode = function (m, t, d) { return '<label class="card" style="display:flex;gap:10px;cursor:pointer;' + (cfg.mode === m ? 'border-color:var(--accent)' : '') + '"><input type="radio" name="mode" value="' + m + '"' + (cfg.mode === m ? ' checked' : '') + '><span><b>' + t + '</b><br><span class="note">' + d + '</span></span></label>'; };
      var nI = Object.keys(stores.import.devs).length, nF = Object.keys(stores.feed.devs).length;
      el.innerHTML = '<div class="grid g3">' + mode('demo', 'Demo network', 'Simulated two-site network, Mindef KL and Pangkalan TLDM Lumut: a core router, DWDM node, CWDM mux and edge router at each site. Clearly marked as demo data.') +
        mode('feed', 'Live collector feed', 'Polls a JSON snapshot from the SNMP collector (tools/noc_collector.py) or any system that writes the same format. ' + nF + ' devices stored.') +
        mode('import', 'Imported files', 'Traffic history CSV and JSON snapshots loaded from files on this device. ' + nI + ' devices stored.') + '</div>' +
        '<div class="grid g2" style="margin-top:16px">' +
        '<div class="card"><h2>Live collector feed</h2><p class="sub">The page fetches this URL every interval. When this page is on HTTPS the feed must be HTTPS too, or run the collector with <code>--serve</code> and open the app from it.</p>' +
        '<div class="form-row"><label for="fUrl">Feed URL</label><input type="url" id="fUrl" placeholder="http://noc-collector:8088/feed.json" value="' + esc(cfg.feedUrl) + '"></div>' +
        '<div class="form-row"><label for="fSec">Poll every (seconds)</label><input type="number" id="fSec" min="5" max="3600" value="' + cfg.feedSec + '"></div>' +
        '<div class="toolbar"><button class="btn primary" id="fSave">Save and start feed</button><button class="btn" id="fNow">Poll now</button><button class="btn danger" id="fClear">Delete feed history</button></div><p class="note" id="feedErr">' + (feedErr ? 'Last poll failed: ' + esc(feedErr) : '') + '</p></div>' +
        '<div class="card"><h2>Import files</h2><p class="sub">CSV traffic history (<span class="mono">timestamp, device, interface, in_bps, out_bps</span>, optional <span class="mono">speed_bps, type, site, peer</span>) or a JSON snapshot in the feed format. Several files can be added; data stays in this browser.</p>' +
        '<div class="toolbar"><input type="file" id="fFile" accept=".csv,.json,.txt" multiple aria-label="Choose files"></div>' +
        '<div class="toolbar"><a class="btn sm" href="samples/traffic-sample.csv" download>Sample CSV</a><a class="btn sm" href="samples/feed-sample.json" download>Sample JSON snapshot</a><span class="grow"></span><button class="btn danger sm" id="iClear">Delete imported data</button></div><p class="note" id="impMsg"></p></div></div>' +
        (cfg.mode === 'demo' ? '<div class="card" style="margin-top:16px"><h2>Incident simulator</h2><p class="sub">Inject a fault into the demo network to see alarms, LOS on the optical layer and traffic shifting to surviving paths.</p><div class="toolbar">' +
          '<select id="incT"><option value="fibercut|DWDM-MKL-01~DWDM-LMT-01">Fibre cut: Mindef KL ↔ Lumut DWDM span</option><option value="portdown|CR-MKL-01|et-0/0/2=CR-LMT-01|et-0/0/2">Wavelength C35 down (traffic moves to C34/C42)</option><option value="fibercut|CWDM-LMT-01~EDGE-LMT-01">Fibre cut: Lumut CWDM spur</option><option value="unreach|EDGE-LMT-01">Power failure: EDGE-LMT-01</option><option value="portdown|CR-MKL-01|et-0/1/0">Port down: CR-MKL-01 data centre link</option></select>' +
          '<select id="incM"><option value="10">10 min</option><option value="30" selected>30 min</option><option value="120">2 h</option></select><button class="btn primary" id="incGo">Inject</button><button class="btn" id="incClr">Restore all</button></div><div id="incList"></div></div>' : '') +
        '<div class="card" style="margin-top:16px"><h2>Feed format</h2><p class="sub">What the collector writes. Rates are bits per second; optics in dBm/dB.</p><pre class="code">' + esc(JSON.stringify({ ts: '2026-11-30T08:00:00Z', devices: [{ name: 'CR-MKL-01', type: 'ROUTER', site: 'MKL', ip: '10.0.0.1', vendor: 'Juniper', model: 'MX960', reachable: true, cpu: 31, mem: 58, temp: 41, interfaces: [{ name: 'et-0/0/2', desc: 'to CR-LMT-01', speed: 100e9, oper: 'up', in_bps: 41.2e9, out_bps: 57.9e9, in_errors: 0, peer: 'CR-LMT-01:et-0/0/1' }] }, { name: 'DWDM-MKL-01', type: 'DWDM', site: 'MKL', interfaces: [{ name: 'LINE-LMT', role: 'line', speed: 400e9, in_bps: 1.2e11, out_bps: 1.6e11 }], channels: [{ port: 'LINE-LMT', channel: 'C34', lambda_nm: 1550.12, tx_dbm: 0.9, rx_dbm: -10.4, osnr_db: 22.1, pre_fec_ber: 2e-6, in_bps: 41e9, out_bps: 58e9 }] }] }, null, 2)) + '</pre></div>';
      $$('input[name=mode]').forEach(function (r) { r.onchange = function () { setMode(r.value); }; });
      $('#fSave').onclick = function () { cfg.feedUrl = $('#fUrl').value.trim(); cfg.feedSec = Math.max(5, +$('#fSec').value || 30); saveCfg(); setMode('feed'); };
      $('#fNow').onclick = function () { pollFeed(); };
      $('#fClear').onclick = function () { if (confirm('Delete all stored feed history in this browser?')) { stores.feed.clear(); lsSet('noc.alarms.feed', {}); if (cfg.mode === 'feed') setMode('feed'); else route(); } };
      $('#iClear').onclick = function () { if (confirm('Delete all imported data in this browser?')) { stores.import.clear(); lsSet('noc.alarms.import', {}); if (cfg.mode === 'import') setMode('import'); else route(); } };
      $('#fFile').onchange = function (e) {
        var files = Array.prototype.slice.call(e.target.files), msgs = [], left = files.length;
        files.forEach(function (file) {
          var rd = new FileReader();
          rd.onload = function () {
            try {
              var txt = String(rd.result);
              if (/\.json$/i.test(file.name) || /^\s*[{[]/.test(txt)) { var js = JSON.parse(txt); (Array.isArray(js) ? js : [js]).forEach(function (s) { stores.import.ingest(s); }); msgs.push(file.name + ': snapshot loaded'); }
              else msgs.push(file.name + ': ' + stores.import.ingestCsv(txt) + ' rows');
            } catch (err) { msgs.push(file.name + ': ' + err.message); }
            if (--left === 0) { var ok = stores.import.save(); cfg.mode = 'import'; saveCfg(); buildSource(); initAlarms(); startFeed(); route(); $('#impMsg').textContent = msgs.join(' · ') + (ok ? '' : ' · Browser storage is full; history was thinned.'); }
          };
          rd.readAsText(file);
        });
      };
      if ($('#incGo')) {
        var showInc = function () { var now = Date.now(), l = DemoNet.incidents().filter(function (x) { return x.to > now; }); $('#incList').innerHTML = l.length ? '<table><tbody>' + l.map(function (x) { return '<tr><td>' + sevTag('critical') + '</td><td>' + esc(x.label) + '</td><td class="note">ends in ' + dur(x.to - now) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="note">No incidents running.</p>'; };
        $('#incGo').onclick = function () { var v = $('#incT').value.split('|'), tgt = v.slice(1).join('|'); DemoNet.addIncident(v[0], tgt, +$('#incM').value, $('#incT').selectedOptions[0].textContent); tick(); showInc(); };
        $('#incClr').onclick = function () { DemoNet.clearIncidents(); tick(); showInc(); };
        showInc();
      }
    }
  };

  /* ---- Settings ---- */
  var Settings = {
    title: 'Settings',
    render: function (el) {
      var T = cfg.thr;
      var row = function (lbl, kw, kc, step, unit) { return '<div class="thr"><span>' + lbl + (unit ? ' <span class="muted">(' + unit + ')</span>' : '') + '</span><input type="number" step="' + step + '" data-k="' + kw + '" value="' + T[kw] + '" aria-label="' + lbl + ' warning">' + (kc ? '<input type="number" step="' + step + '" data-k="' + kc + '" value="' + T[kc] + '" aria-label="' + lbl + ' critical">' : '<span></span>') + '</div>'; };
      el.innerHTML = '<div class="grid g2"><div class="card"><h2>Alarm thresholds</h2><p class="sub">Applied to every data source. Optical Rx thresholds raise an alarm when power falls to or below the value.</p>' +
        '<div class="thr" style="margin-bottom:6px"><span></span><b class="note">Warning</b><b class="note">Critical</b></div><div class="grid" style="gap:8px">' +
        row('Interface utilisation', 'utilWarn', 'utilCrit', 1, '%') + row('CPU', 'cpuWarn', 'cpuCrit', 1, '%') + row('Temperature', 'tempWarn', 'tempCrit', 1, '°C') + row('Input errors', 'errWarn', null, 1, '/s') +
        row('DWDM Rx power', 'dwdmRxWarn', 'dwdmRxCrit', 0.5, 'dBm') + row('CWDM Rx power', 'cwdmRxWarn', 'cwdmRxCrit', 0.5, 'dBm') + row('OSNR', 'osnrWarn', 'osnrCrit', 0.5, 'dB') + row('Pre-FEC BER', 'berWarn', 'berCrit', 'any', '') +
        '</div><div class="toolbar" style="margin-top:14px"><button class="btn primary" id="thrSave">Save thresholds</button><button class="btn" id="thrReset">Reset to defaults</button><span class="note" id="thrMsg"></span></div></div>' +
        '<div class="card"><h2>Display</h2><div class="form-row"><label>Theme</label><div class="seg" id="thSeg"><button data-v="dark">Dark</button><button data-v="light">Light</button></div></div>' +
        '<div class="form-row"><label>Default time range</label><div class="seg" id="rgSeg"><button data-v="1h">1 hour</button><button data-v="24h">24 hours</button><button data-v="7d">7 days</button></div></div>' +
        '<h2 style="margin-top:20px">About</h2><p class="note">NOC Transport Monitor runs entirely in the browser. Settings, acknowledgements and imported data are stored in this browser only. For production, run the SNMP collector on a server inside your management network (see the README in <span class="mono">noc/</span>).</p></div></div>';
      var paint = function () { $$('#thSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === cfg.theme); }); $$('#rgSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === cfg.range); }); };
      $$('#thSeg button').forEach(function (b) { b.onclick = function () { setTheme(b.dataset.v); paint(); }; });
      $$('#rgSeg button').forEach(function (b) { b.onclick = function () { cfg.range = b.dataset.v; saveCfg(); paint(); renderChrome(); }; });
      paint();
      $('#thrSave').onclick = function () { $$('[data-k]', el).forEach(function (i) { var v = parseFloat(i.value); if (!isNaN(v)) cfg.thr[i.dataset.k] = v; }); saveCfg(); initAlarms(); refresh(); $('#thrMsg').textContent = 'Saved. Alarms re-evaluated.'; };
      $('#thrReset').onclick = function () { cfg.thr = Object.assign({}, DEF_THR); saveCfg(); initAlarms(); Settings.render(el); };
    }
  };

  /* ---------------- utils ---------------- */
  function csvQ(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function download(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function setTheme(t) { cfg.theme = t; saveCfg(); document.documentElement.dataset.theme = t; document.querySelector('meta[name=theme-color]').content = t === 'light' ? '#f4f5f7' : '#0b0b0b'; charts.forEach(function (c) { c.draw(); }); if (view && view.update) view.update(); }

  /* ---------------- router + loop ---------------- */
  var ROUTES = { overview: Overview, topology: Topology, devices: Devices, device: Device, traffic: Traffic, optical: Optical, alarms: Alarms, data: Data, settings: Settings };
  var curRoute = '';
  function route() {
    var h = location.hash.replace(/^#\/?/, ''), parts = h.split('/'), r = parts[0] || 'overview', arg = parts.slice(1).map(decodeURIComponent).join('/');
    if (!ROUTES[r]) r = 'overview';
    view = ROUTES[r]; curRoute = r; charts = [];
    $('#pageTitle').textContent = view.title; document.title = view.title + ' · NOC Monitor';
    renderNav(r); renderChrome();
    var el = $('#view'); el.innerHTML = ''; view.render(el, arg);
    $('#side').classList.remove('open'); $('#scrim').classList.remove('open');
  }
  function refresh() { renderNav(curRoute); renderChrome(); if (view && view.update) view.update(); }
  function tick() {
    if (SRC.kind === 'demo') { var t = Date.now(); applyEval(evaluate(t, false), t); }
    if (document.querySelector('dialog[open]')) { renderChrome(); return; }
    refresh();
  }

  document.documentElement.dataset.theme = cfg.theme;
  buildSource(); initAlarms();
  $('#rangeSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; cfg.range = b.dataset.r; saveCfg(); renderChrome(); if (view.update && ['overview', 'device', 'traffic'].indexOf(curRoute) >= 0) view.update(true); else route(); });
  $('#themeBtn').onclick = function () { setTheme(cfg.theme === 'dark' ? 'light' : 'dark'); };
  $('#alarmBtn').onclick = function () { location.hash = '#/alarms'; };
  $('#menuBtn').onclick = function () { $('#side').classList.toggle('open'); $('#scrim').classList.toggle('open'); };
  $('#scrim').onclick = function () { $('#side').classList.remove('open'); $('#scrim').classList.remove('open'); };
  window.addEventListener('hashchange', route);
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { charts.forEach(function (c) { c.draw(); }); if (curRoute === 'topology') Topology.update(); }, 150); });
  route(); startFeed(); tickClock();
  setInterval(tick, 5000); setInterval(tickClock, 1000);
  setInterval(function () { if (SRC.kind === 'demo' && cfg.range !== '1h' && view && view.update && ['overview', 'device', 'traffic'].indexOf(curRoute) >= 0) view.update(true); }, 60000);
  setInterval(function () { if (SRC.kind !== 'demo') saveAlarms(); }, 30000);
  window.addEventListener('beforeunload', function () { if (SRC.kind !== 'demo') saveAlarms(); else lsSet(alarmKey(), { log: [], acks: ALARMS.acks }); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
