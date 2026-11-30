/* Demo network: a simulated Malaysian transport + IP network.
   All traffic, optics and health values are deterministic functions of time, so any
   history range can be drawn without storing samples. Clearly marked as demo data in the UI. */
(function () {
  'use strict';
  var G = 1e9;

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rnd(seed, k) { var x = (seed ^ Math.imul(k | 0, 2654435761)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; x = Math.imul(x, 3266489917); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
  // smooth value noise in [0,1] with bucket size b ms
  function vnoise(seed, t, b) { var k = Math.floor(t / b), f = t / b - k; var a = rnd(seed, k), c = rnd(seed, k + 1); f = f * f * (3 - 2 * f); return a + (c - a) * f; }
  function hourMY(t) { return ((t / 3600000) + 8) % 24; }
  function dayMY(t) { return new Date(t + 8 * 3600000).getUTCDay(); }
  function diurnal(t) {
    var h = hourMY(t);
    var evening = 0.5 + 0.5 * Math.cos(2 * Math.PI * (h - 21.5) / 24);
    var business = Math.exp(-Math.pow((h - 11.5) / 3.2, 2));
    var v = 0.18 + 0.62 * Math.pow(evening, 1.4) + 0.25 * business;
    var d = dayMY(t); if (d === 0 || d === 6) v = v * 0.92 + 0.05 * evening;
    return Math.min(1, v);
  }

  /* ---------- topology ---------- */
  var devices = [], devById = {}, ifById = {}, links = [], spans = [], services = [];
  function dev(id, type, site, ip, vendor, model, extra) {
    var d = { id: id, name: id, type: type, site: site, ip: ip, vendor: vendor, model: model, ifaces: [], channels: type === 'DWDM' || type === 'CWDM' ? [] : null, seed: hash(id) };
    for (var k in extra || {}) d[k] = extra[k];
    devices.push(d); devById[id] = d; return d;
  }
  function iface(d, name, speed, role, desc) {
    var f = { id: d.id + '|' + name, dev: d.id, name: name, speed: speed, role: role, desc: desc || '', seed: hash(d.id + name) };
    d.ifaces.push(f); ifById[f.id] = f; return f;
  }

  var SITES = { MKL: 'Mindef, Kuala Lumpur', LMT: 'Pangkalan TLDM Lumut, Perak' };

  // Two sites, a full stack at each. All names, addresses and traffic are simulated.
  dev('CR-MKL-01', 'ROUTER', 'MKL', '10.0.0.1', 'Juniper', 'MX480');
  dev('CR-LMT-01', 'ROUTER', 'LMT', '10.0.0.2', 'Juniper', 'MX480');
  dev('DWDM-MKL-01', 'DWDM', 'MKL', '10.10.0.1', 'Huawei', 'OptiX OSN 9800', { grid: '100 GHz C-band', chMax: 40 });
  dev('DWDM-LMT-01', 'DWDM', 'LMT', '10.10.0.2', 'Huawei', 'OptiX OSN 9800', { grid: '100 GHz C-band', chMax: 40 });
  dev('CWDM-MKL-01', 'CWDM', 'MKL', '10.20.0.1', 'FS', 'CWDM 8ch OADM', { grid: 'ITU-T G.694.2 20 nm', chMax: 8 });
  dev('CWDM-LMT-01', 'CWDM', 'LMT', '10.20.0.2', 'FS', 'CWDM 8ch OADM', { grid: 'ITU-T G.694.2 20 nm', chMax: 8 });
  dev('DWDM-LMT-02', 'DWDM', 'LMT', '10.10.0.3', 'Nokia', '1830 PSS-16II', { grid: '50 GHz C-band (flexgrid capable)', chMax: 96 });
  dev('EDGE-MKL-01', 'EDGE', 'MKL', '10.30.0.1', 'Cisco', 'NCS 540');
  dev('EDGE-LMT-01', 'EDGE', 'LMT', '10.30.0.2', 'Juniper', 'ACX7100');

  /* Fibre spans. A DWDM span joins the two DWDM nodes. A CWDM span joins a site's CWDM mux to
     its edge router, which uses coloured CWDM optics, so channel optics are reported at the mux. */
  function span(a, b, km, loss, label) {
    var A = devById[a], B = devById[b];
    var s = { id: a + '~' + b, a: a, b: b, km: km, loss: loss, tech: A.type, seed: hash(a + b), services: [] };
    var nameTo = function (X, Y) { return X.site === Y.site ? (Y.type === 'EDGE' ? 'COM-EDGE' : 'LINE-' + Y.type) : 'LINE-' + Y.site; };
    s.ifA = iface(A, nameTo(A, B), 0, 'line', (label || 'Line') + ' to ' + b + ' (' + km + ' km)');
    s.ifB = iface(B, B.type === 'EDGE' ? 'CWDM-COM' : nameTo(B, A), 0, 'line', (B.type === 'EDGE' ? 'Coloured CWDM optics, common fibre to ' : (label || 'Line') + ' to ') + a + ' (' + km + ' km)');
    s.ifA.span = s.id; s.ifB.span = s.id; s.ifA.peer = s.ifB.id; s.ifB.peer = s.ifA.id;
    spans.push(s); return s;
  }
  span('DWDM-MKL-01', 'DWDM-LMT-01', 210, 24, 'OTS line');
  span('CWDM-MKL-01', 'EDGE-MKL-01', 8, 11, 'CWDM line');
  span('CWDM-LMT-01', 'EDGE-LMT-01', 5, 8, 'CWDM line');
  var spanById = {}; spans.forEach(function (s) { spanById[s.id] = s; });

  function dwdmCh(n) { var f = 190 + n / 10; return { ch: 'C' + n, freq: f, lambda: 299792.458 / f }; }
  function cwdmCh(nm) { return { ch: nm + ' nm', freq: 299792.458 / nm, lambda: nm }; }

  /* L3 service link between two IP devices. path = list of span ids it rides; ch = wavelength. */
  var portNo = {};
  function nextPort(d, speed) {
    portNo[d] = (portNo[d] || 0) + 1;
    if (devById[d].type === 'ROUTER' || devById[d].vendor === 'Juniper') return (speed >= 100 * G ? 'et-0/0/' : 'xe-1/0/') + portNo[d];
    return (speed >= 100 * G ? 'HundredGigE0/0/0/' : 'TenGigE0/0/0/') + portNo[d];
  }
  function service(a, b, speed, base, path, wl) {
    var fa = iface(devById[a], nextPort(a, speed), speed, devById[b].type === 'ROUTER' && devById[a].type === 'ROUTER' ? 'core' : 'uplink', 'to ' + b + (wl ? ' (λ ' + wl.ch + ')' : ''));
    var fb = iface(devById[b], nextPort(b, speed), speed, devById[a].type === 'ROUTER' && devById[b].type === 'ROUTER' ? 'core' : 'downlink', 'to ' + a + (wl ? ' (λ ' + wl.ch + ')' : ''));
    if (devById[a].type === 'EDGE') fa.role = 'uplink';
    if (devById[b].type === 'EDGE') fb.role = 'uplink';
    if (devById[a].type === 'ROUTER' && devById[b].type === 'EDGE') fa.role = 'downlink';
    var L = { id: fa.id + '=' + fb.id, a: fa.id, b: fb.id, speed: speed, base: base, path: path || [], wl: wl, seed: hash(fa.id + fb.id), asym: 0.55 + 0.35 * rnd(hash(a + b + (wl ? wl.ch : '')), 7) };
    fa.link = L.id; fb.link = L.id; fa.peer = fb.id; fb.peer = fa.id; fa.dir = 1; fb.dir = -1;
    links.push(L); services.push(L);
    // channels on the transport nodes the wavelength passes through
    L.path.forEach(function (sid) {
      var s = spanById[sid]; s.services.push(L);
      [s.a, s.b].forEach(function (td) {
        var D = devById[td]; if (!D.channels) return;
        var far = devById[td === s.a ? s.b : s.a];
        D.channels.push({ id: td + '|' + sid + '|' + wl.ch, dev: td, span: sid, port: td === s.a ? s.ifA.name : s.ifB.name, ch: wl.ch, freq: wl.freq, lambda: wl.lambda, service: L.id, rate: speed, seed: hash(td + sid + wl.ch), far: far.id });
      });
    });
    // client (add/drop) ports where the wavelength is added or dropped
    var cnt = {};
    L.path.forEach(function (sid) { var s = spanById[sid]; cnt[s.a] = (cnt[s.a] || 0) + 1; cnt[s.b] = (cnt[s.b] || 0) + 1; });
    Object.keys(cnt).filter(function (k) { return cnt[k] === 1 && devById[k].channels; }).forEach(function (td, i) {
      var D = devById[td];
      var cp = iface(D, (D.type === 'DWDM' ? 'CLIENT-' : 'CH-') + wl.ch.replace(' nm', ''), speed, 'client', 'Add/drop ' + wl.ch + ' for ' + a + ' ↔ ' + b);
      cp.svc = L.id; cp.dir = i === 0 ? 1 : -1;
    });
    return L;
  }
  var DW = 'DWDM-MKL-01~DWDM-LMT-01', CW_MKL = 'CWDM-MKL-01~EDGE-MKL-01', CW_LMT = 'CWDM-LMT-01~EDGE-LMT-01';
  // core: three 100G wavelengths between the two sites
  service('CR-MKL-01', 'CR-LMT-01', 100 * G, 0.58, [DW], dwdmCh(34));
  service('CR-MKL-01', 'CR-LMT-01', 100 * G, 0.47, [DW], dwdmCh(35));
  service('CR-MKL-01', 'CR-LMT-01', 100 * G, 0.86, [DW], dwdmCh(42));
  // Lumut edge has a direct 10G backhaul wavelength to the KL core
  service('EDGE-LMT-01', 'CR-MKL-01', 10 * G, 0.40, [DW], dwdmCh(27));
  // local edge uplinks over CWDM
  service('EDGE-MKL-01', 'CR-MKL-01', 10 * G, 0.62, [CW_MKL], cwdmCh(1471));
  service('EDGE-MKL-01', 'CR-MKL-01', 10 * G, 0.91, [CW_MKL], cwdmCh(1491));
  service('EDGE-LMT-01', 'CR-LMT-01', 10 * G, 0.55, [CW_LMT], cwdmCh(1531));
  service('EDGE-LMT-01', 'CR-LMT-01', 10 * G, 0.44, [CW_LMT], cwdmCh(1551));

  // line port capacity = lit channels x channel rate
  spans.forEach(function (s) { var cap = s.services.reduce(function (a, L) { return a + L.speed; }, 0); s.ifA.speed = cap; s.ifB.speed = cap; s.lit = s.services.length; });

  // stub ports: data-centre / campus cores on routers, access ports on edges
  var stubs = [];
  function stub(d, name, speed, base, role, desc, asym) { var f = iface(devById[d], name, speed, role, desc); f.base = base; f.asym = asym; stubs.push(f); return f; }
  stub('CR-MKL-01', 'et-0/1/0', 100 * G, 0.52, 'peering', 'Data centre core switch', 0.6);
  stub('CR-MKL-01', 'xe-1/1/0', 10 * G, 0.48, 'transit', 'Internet gateway (via firewall)', 0.3);
  stub('CR-LMT-01', 'et-0/1/0', 100 * G, 0.31, 'peering', 'Base campus core switch', 0.6);
  /* Nokia 1830 at Lumut: a second transport system beside the Huawei node. It is joined by
     100G client handoffs to the Lumut core router and to the Huawei node. Its line ports are
     not connected yet (far end not configured), so they report no traffic and raise no alarms. */
  function handoff(a, aName, b, bName, speed, base, asym) {
    var fa = iface(devById[a], aName, speed, devById[a].type === 'ROUTER' ? 'core' : 'client', 'Client handoff to ' + b + ' ' + bName);
    var fb = iface(devById[b], bName, speed, devById[b].type === 'ROUTER' ? 'core' : 'client', 'Client handoff to ' + a + ' ' + aName);
    var L = { id: fa.id + '=' + fb.id, a: fa.id, b: fb.id, speed: speed, base: base, path: [], wl: null, seed: hash(fa.id + fb.id), asym: asym };
    fa.link = L.id; fb.link = L.id; fa.peer = fb.id; fb.peer = fa.id; fa.dir = 1; fb.dir = -1;
    links.push(L); services.push(L); return L;
  }
  handoff('CR-LMT-01', 'et-0/1/1', 'DWDM-LMT-02', '1/2/C1', 100 * G, 0.36, 0.7);
  handoff('DWDM-LMT-01', 'CLIENT-HO1', 'DWDM-LMT-02', '1/2/C2', 100 * G, 0.22, 0.8);
  ['1/1/L1', '1/1/L2'].forEach(function (n, i) { var f = iface(devById['DWDM-LMT-02'], n, 0, 'line', 'Line port ' + (i + 1) + ': far end not configured yet'); f.unused = true; });

  var ACCESS = { 'EDGE-MKL-01': ['Building A LAN', 'Operations room', 'CCTV and access control', 'Admin Wi-Fi'],
    'EDGE-LMT-01': ['Base HQ LAN', 'Jetty area LAN', 'CCTV and access control', 'Accommodation Wi-Fi'] };
  Object.keys(ACCESS).forEach(function (d) {
    ACCESS[d].forEach(function (desc, k) { stub(d, (devById[d].vendor === 'Juniper' ? 'ge-0/0/' : 'GigabitEthernet0/0/1/') + (k + 1), 1 * G, 0.15 + 0.6 * rnd(hash(d), k + 1), 'customer', desc, 0.25 + 0.2 * rnd(hash(d), k + 10)); });
  });

  /* ---------- incidents (user-triggered, persisted) ---------- */
  var INC_KEY = 'noc.demo.incidents';
  var incidents = [];
  try { incidents = JSON.parse(localStorage.getItem(INC_KEY) || '[]') || []; } catch (e) { incidents = []; }
  function saveInc() { try { localStorage.setItem(INC_KEY, JSON.stringify(incidents)); } catch (e) {} }
  function activeInc(t, type, target) {
    for (var i = 0; i < incidents.length; i++) { var x = incidents[i]; if (x.type === type && x.target === target && t >= x.from && t < x.to) return x; }
    return null;
  }

  /* ---------- value functions ---------- */
  function linkDown(L, t) {
    for (var i = 0; i < L.path.length; i++) if (activeInc(t, 'fibercut', L.path[i])) return true;
    return !!activeInc(t, 'portdown', L.id);
  }
  function load(seed, base, t) {
    var slow = vnoise(seed, t, 45 * 60000) - 0.5;        // 45 min wander
    var mid = vnoise(seed + 1, t, 4 * 60000) - 0.5;      // 4 min
    var fast = rnd(seed + 2, Math.floor(t / 5000)) - 0.5; // 5 s jitter
    var burst = rnd(seed + 3, Math.floor(t / 600000)) < 0.03 ? 0.22 : 0;
    var v = base * (diurnal(t) * (1 + 0.18 * slow) + 0.08 * mid + 0.03 * fast) + burst * base;
    return Math.max(0.005, Math.min(0.995, v));
  }
  // rerouted load: if a core link is down, its traffic is added to its sibling core links of the same routers
  function linkRate(L, t) {
    if (linkDown(L, t)) return { ab: 0, ba: 0, down: true };
    var u = load(L.seed, L.base, t);
    var extra = 0;
    var core = function (x) { return devById[ifById[x.a].dev].type === 'ROUTER' && devById[ifById[x.b].dev].type === 'ROUTER'; };
    if (core(L)) services.forEach(function (o) {
      if (o === L || !o.path.length || !core(o) || !linkDown(o, t)) return;
      var oa = ifById[o.a].dev, ob = ifById[o.b].dev, la = ifById[L.a].dev, lb = ifById[L.b].dev;
      if (oa === la || ob === lb || oa === lb || ob === la) extra += load(o.seed, o.base, t) * o.speed / L.speed * 0.5;
    });
    u = Math.min(0.995, u + extra);
    return { ab: u * L.speed, ba: u * L.speed * L.asym, down: false };
  }
  function cur(ifid, t) {
    var f = ifById[ifid]; if (!f) return null;
    if (f.unused) return { in: null, out: null, oper: 'unused', errIn: 0, errOut: 0 };
    var D = devById[f.dev];
    if (f.link) {
      var L = linksById[f.link], r = linkRate(L, t);
      var out = f.dir === 1 ? r.ab : r.ba, inn = f.dir === 1 ? r.ba : r.ab;
      return mk(f, inn, out, r.down ? 'down' : 'up', t);
    }
    if (f.svc) { // transport client port mirrors the service
      var L2 = linksById[f.svc], r2 = linkRate(L2, t);
      return mk(f, f.dir === 1 ? r2.ab : r2.ba, f.dir === 1 ? r2.ba : r2.ab, r2.down ? 'down' : 'up', t);
    }
    if (f.span) {
      var s = spanById[f.span], a = 0, b = 0, cut = !!activeInc(t, 'fibercut', s.id);
      s.services.forEach(function (L3) { var r3 = linkRate(L3, t); a += r3.ab; b += r3.ba; });
      var dirA = f === s.ifA;
      return mk(f, dirA ? b : a, dirA ? a : b, cut ? 'down' : 'up', t);
    }
    // stub
    var dn = !!activeInc(t, 'portdown', f.id);
    var u = dn ? 0 : load(f.seed, f.base, t);
    var big = u * f.speed, small = big * f.asym;
    var inn2 = f.role === 'customer' ? small : big, out2 = f.role === 'customer' ? big : small;
    if (f.role === 'peering' || f.role === 'transit') { inn2 = big; out2 = small; }
    return mk(f, inn2, out2, dn ? 'down' : 'up', t);
  }
  function mk(f, inn, out, oper, t) {
    var e = rnd(f.seed + 11, Math.floor(t / 300000));
    var errIn = oper === 'down' ? 0 : (e > 0.985 ? Math.round(5 + 60 * rnd(f.seed, Math.floor(t / 60000))) : (e > 0.95 ? 1 : 0));
    // a deliberately dirty customer port
    if (f.id === 'EDGE-LMT-01|ge-0/0/2' && oper === 'up') errIn = Math.round(12 + 30 * vnoise(f.seed, t, 600000));
    return { in: inn, out: out, oper: oper, errIn: errIn, errOut: 0 };
  }
  var linksById = {}; links.forEach(function (L) { linksById[L.id] = L; });

  function hist(ifid, t0, t1, n) {
    var out = [], step = (t1 - t0) / (n - 1);
    for (var i = 0; i < n; i++) { var t = t0 + i * step, c = cur(ifid, t); out.push({ t: t, in: c ? c.in : null, out: c ? c.out : null }); }
    return out;
  }
  function health(devid, t) {
    var D = devById[devid]; if (!D) return null;
    var cut = activeInc(t, 'unreach', devid);
    if (cut) return { reach: false, cpu: null, mem: null, temp: null };
    var cpuBase = D.type === 'ROUTER' ? 28 : D.type === 'EDGE' ? 22 : 12;
    var cpu = cpuBase + 30 * diurnal(t) * vnoise(D.seed, t, 900000) + 6 * rnd(D.seed, Math.floor(t / 5000));
    if (devid === 'CR-MKL-01' && rnd(D.seed + 5, Math.floor(t / 1800000)) < 0.18) cpu += 40; // periodic BGP churn spikes
    var mem = (D.type === 'ROUTER' ? 58 : 41) + 8 * vnoise(D.seed + 3, t, 3600000 * 6);
    var temp = 36 + 9 * diurnal(t) + 4 * vnoise(D.seed + 4, t, 1800000);
    if (devid === 'DWDM-LMT-01') temp += 18 * (0.6 + 0.4 * diurnal(t)); // equipment room with weak cooling
    return { reach: true, cpu: Math.min(100, cpu), mem: mem, temp: temp };
  }
  function optics(devid, t) {
    var D = devById[devid]; if (!D || !D.channels) return [];
    return D.channels.map(function (c) {
      var s = spanById[c.span], L = linksById[c.service];
      var cut = !!activeInc(t, 'fibercut', s.id), down = linkDown(L, t);
      var tx = (D.type === 'DWDM' ? 0.8 : 1.5) + 0.6 * (rnd(c.seed, 1) - 0.5) + 0.08 * (vnoise(c.seed, t, 600000) - 0.5);
      var rx, osnr = null, ber = null;
      if (D.type === 'DWDM') {
        rx = -9.5 - (s.loss - 20) * 0.35 + 2 * (rnd(c.seed, 2) - 0.5) + 0.25 * (vnoise(c.seed + 1, t, 900000) - 0.5);
        osnr = 27 - (s.km / 100) * 2.2 + 2 * (rnd(c.seed, 3) - 0.5) + 0.4 * (vnoise(c.seed + 2, t, 1200000) - 0.5);
        if (c.ch === 'C42' && c.span === 'DWDM-MKL-01~DWDM-LMT-01') { // ageing connector: slow, cyclic degradation
          var deg = 0.5 + 0.5 * Math.sin(t / (3600000 * 31));
          rx -= 6.5 + 5 * deg; osnr -= 5 + 4 * deg;
        }
      } else {
        rx = tx - s.loss - 1.5 * rnd(c.seed, 2) + 0.3 * (vnoise(c.seed + 1, t, 900000) - 0.5);
        if (c.ch === '1551 nm') rx -= 6.2 + 1.2 * vnoise(c.seed + 9, t, 3600000 * 3);
      }
      if (cut) { rx = -40; osnr = null; }
      if (osnr != null) ber = Math.pow(10, -Math.max(1.8, 2.7 + 0.47 * (osnr - 13)));
      else if (D.type === 'CWDM' && !cut) ber = rx < -23 ? 1e-6 : 1e-12;
      var r = linkRate(L, t);
      var a = c.dev === s.a;
      return { id: c.id, dev: c.dev, span: c.span, port: c.port, ch: c.ch, freq: c.freq, lambda: c.lambda, rate: c.rate, service: c.service,
        tx: down && !cut ? -40 : tx, rx: rx, osnr: osnr, ber: ber, in: a ? r.ba : r.ab, out: a ? r.ab : r.ba, oper: cut || down ? 'down' : 'up', los: cut };
    });
  }

  window.DemoNet = {
    sites: SITES,
    model: function () {
      return { devices: devices, links: links.map(function (L) { return { id: L.id, a: L.a, b: L.b, speed: L.speed, path: L.path, ch: L.wl && L.wl.ch }; }),
        spans: spans.map(function (s) { return { id: s.id, a: s.a, b: s.b, km: s.km, loss: s.loss, tech: s.tech, lit: s.lit, ifA: s.ifA.id, ifB: s.ifB.id }; }) };
    },
    cur: cur, hist: hist, health: health, optics: optics,
    incidents: function () { return incidents.slice(); },
    addIncident: function (type, target, minutes, label) { var now = Date.now(); incidents.push({ id: now.toString(36), type: type, target: target, label: label, from: now, to: now + minutes * 60000 }); saveInc(); },
    clearIncidents: function () { var now = Date.now(); incidents.forEach(function (x) { if (x.to > now) x.to = now; }); saveInc(); },
    purgeIncidents: function () { incidents = []; saveInc(); }
  };
})();
