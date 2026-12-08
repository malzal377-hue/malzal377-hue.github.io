/* FiberNMS engine: wavelength grids, path computation, fibre / channel allocation, link budgets and fault impact.
   Pure functions over a plain state object; no DOM access. Exposed as window.NMS. */
(function (g) {
  'use strict';

  // ---------- Wavelength grids ----------
  var C_NM_THZ = 299792.458; // lambda(nm) = 299792.458 / f(THz)
  var GRIDS = {
    'CWDM-18': { tech: 'CWDM', label: 'CWDM 18 ch (1271-1611 nm, 20 nm)' },
    'CWDM-8':  { tech: 'CWDM', label: 'CWDM 8 ch (1471-1611 nm, 20 nm)' },
    'DWDM-40': { tech: 'DWDM', label: 'DWDM 40 ch, 100 GHz (C21-C60)' },
    'DWDM-48': { tech: 'DWDM', label: 'DWDM 48 ch, 100 GHz (C13-C60)' },
    'DWDM-96': { tech: 'DWDM', label: 'DWDM 96 ch, 50 GHz (C13-C60.5)' }
  };
  var gridCache = {};
  function grid(key) {
    if (gridCache[key]) return gridCache[key];
    var out = [], i, f, n;
    if (key === 'CWDM-18' || key === 'CWDM-8') {
      for (n = key === 'CWDM-18' ? 1271 : 1471; n <= 1611; n += 20) out.push({ key: 'CW' + n, label: n + ' nm', nm: n, thz: +(C_NM_THZ / n).toFixed(3) });
    } else {
      var step = key === 'DWDM-96' ? 0.05 : 0.1, lo = key === 'DWDM-40' ? 192.1 : 191.3, hi = 196.05;
      for (i = 0; ; i++) {
        f = +(lo + i * step).toFixed(2);
        if (f > hi + 1e-9) break;
        var cn = Math.round((f - 190) * 100) / 10; // ITU channel number, e.g. 34 or 34.5
        out.push({ key: 'F' + f.toFixed(2), label: 'C' + cn, nm: +(C_NM_THZ / f).toFixed(2), thz: f });
      }
    }
    gridCache[key] = out;
    return out;
  }
  function chanInfo(key) {
    if (!key) return null;
    if (key.indexOf('CW') === 0) { var n = +key.slice(2); return { key: key, label: n + ' nm', nm: n, thz: +(C_NM_THZ / n).toFixed(3) }; }
    var f = +key.slice(1), cn = Math.round((f - 190) * 100) / 10;
    return { key: key, label: 'C' + cn, nm: +(C_NM_THZ / f).toFixed(2), thz: f };
  }

  // ---------- Reference data ----------
  var FIBER_TYPES = {
    'G.652.D': { att: 0.22, att1310: 0.34, cd: 17 },
    'G.655':   { att: 0.22, att1310: 0.40, cd: 4.5 },
    'G.654.E': { att: 0.17, att1310: 0.35, cd: 21 },
    'G.657.A1':{ att: 0.25, att1310: 0.35, cd: 17 }
  };
  // Typical planning values (worst-case Tx min / Rx sensitivity). Real values come from the module datasheet.
  var OPTICS = [
    { id: '1G-LX',    name: '1G LX 10 km (1310 nm)',        rate: '1G',   nm: 1310, tx: -9.5, sens: -20,  cd: null,  layers: ['DARK'] },
    { id: '10G-LR',   name: '10G LR 10 km (1310 nm)',       rate: '10G',  nm: 1310, tx: -8.2, sens: -14.4, cd: null, layers: ['DARK'] },
    { id: '10G-ER',   name: '10G ER 40 km (1550 nm)',       rate: '10G',  nm: 1550, tx: -4.7, sens: -15.8, cd: 800,  layers: ['DARK'] },
    { id: '10G-ZR',   name: '10G ZR 80 km (1550 nm)',       rate: '10G',  nm: 1550, tx: 0,    sens: -24,  cd: 1600,  layers: ['DARK'] },
    { id: '1G-CWDM',  name: '1G CWDM 120 km',               rate: '1G',   nm: 0,    tx: 0,    sens: -31,  cd: null,  layers: ['CWDM'] },
    { id: '10G-CWDM', name: '10G CWDM 80 km (APD)',         rate: '10G',  nm: 0,    tx: 0,    sens: -23,  cd: 1600,  layers: ['CWDM'] },
    { id: '10G-DWDM', name: '10G DWDM 80 km tunable',       rate: '10G',  nm: 0,    tx: -1,   sens: -23,  cd: 1600,  layers: ['DWDM'] },
    { id: '100G-COH', name: '100G coherent DCO',            rate: '100G', nm: 0,    tx: -2,   sens: -22,  cd: 50000, layers: ['DWDM'] },
    { id: '400G-ZRP', name: '400G ZR+ (QSFP-DD)',           rate: '400G', nm: 0,    tx: 0,    sens: -18,  cd: 20000, layers: ['DWDM'] }
  ];
  function optic(id) { for (var i = 0; i < OPTICS.length; i++) if (OPTICS[i].id === id) return OPTICS[i]; return null; }

  var DEFAULT_SETTINGS = { spliceLoss: 0.08, connLoss: 0.5, marginReq: 3, fillWarn: 80, agingDb: 1 };

  // ---------- Lookups ----------
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function site(S, id) { return byId(S.sites, id); }
  function cable(S, id) { return byId(S.cables, id); }
  function system(S, id) { return byId(S.wdm, id); }
  function service(S, id) { return byId(S.services, id); }
  function nextId(S, prefix) {
    S.seq = S.seq || {};
    S.seq[prefix] = (S.seq[prefix] || 0) + 1;
    return prefix + '-' + String(S.seq[prefix]).padStart(3, '0');
  }
  function settings(S) { var o = {}, k; for (k in DEFAULT_SETTINGS) o[k] = DEFAULT_SETTINGS[k]; for (k in (S.settings || {})) o[k] = S.settings[k]; return o; }
  function otherEnd(c, s) { return c.a === s ? c.b : c.a; }

  // ---------- Status ----------
  function cableUp(c) { return c && c.status !== 'cut'; }
  function systemUp(S, w) { return w.cables.every(function (id) { return cableUp(cable(S, id)); }); }
  function pathCables(S, svc, path) {
    if (!path) return [];
    if (svc.layer === 'DARK') return path.hops.slice();
    var out = [];
    path.hops.forEach(function (sid) { var w = system(S, sid); if (w) w.cables.forEach(function (c) { out.push(c); }); });
    return out;
  }
  function pathUp(S, svc, path) {
    if (!path) return false;
    if (svc.layer === 'DARK') return path.hops.every(function (id) { return cableUp(cable(S, id)); });
    return path.hops.every(function (id) { var w = system(S, id); return w && systemUp(S, w); });
  }
  // 'up' | 'protect' (running on protection) | 'down' | 'planned'
  function svcStatus(S, svc) {
    if (svc.admin === 'planned') return 'planned';
    if (pathUp(S, svc, svc.work)) return 'up';
    if (svc.prot && pathUp(S, svc, svc.prot)) return 'protect';
    return 'down';
  }
  function protectionHealthy(S, svc) { return !svc.prot || pathUp(S, svc, svc.prot); }

  // ---------- Fibre allocation ----------
  // Returns { cableId: [owner|null per strand, index 1..n] }; owner = {kind, id, label}.
  function fiberUse(S) {
    var use = {};
    S.cables.forEach(function (c) { use[c.id] = new Array(c.fibers + 1).fill(null); });
    function take(cid, f, owner) { if (use[cid] && f >= 1 && f < use[cid].length) use[cid][f] = owner; }
    S.wdm.forEach(function (w) {
      Object.keys(w.pairs || {}).forEach(function (cid) { w.pairs[cid].forEach(function (f) { take(cid, f, { kind: 'wdm', id: w.id, label: w.name, tech: w.tech }); }); });
    });
    S.services.forEach(function (s) {
      if (s.layer !== 'DARK') return;
      [['work', s.work], ['prot', s.prot]].forEach(function (p) {
        if (!p[1]) return;
        Object.keys(p[1].pairs || {}).forEach(function (cid) { p[1].pairs[cid].forEach(function (f) { take(cid, f, { kind: 'svc', id: s.id, label: s.name, role: p[0] }); }); });
      });
    });
    Object.keys(S.marks || {}).forEach(function (cid) {
      Object.keys(S.marks[cid]).forEach(function (f) { if (use[cid] && !use[cid][+f]) take(cid, +f, { kind: S.marks[cid][f] }); });
    });
    return use;
  }
  function cableFill(S, c, use) {
    var u = (use || fiberUse(S))[c.id] || [], n = 0;
    for (var i = 1; i < u.length; i++) if (u[i]) n++;
    return { used: n, total: c.fibers, pct: c.fibers ? Math.round(n / c.fibers * 100) : 0 };
  }
  function freePairs(u) { var out = []; for (var f = 1; f + 1 < u.length; f += 2) if (!u[f] && !u[f + 1]) out.push(f); return out; }
  // Picks a Tx/Rx strand pair on every cable; prefers the same pair numbers end to end.
  function allocPairs(S, cableIds, use) {
    use = use || fiberUse(S);
    var sets = cableIds.map(function (id) { return freePairs(use[id] || []); });
    if (sets.some(function (s) { return !s.length; })) return null;
    var common = sets[0].filter(function (f) { return sets.every(function (s) { return s.indexOf(f) >= 0; }); });
    var pairs = {};
    cableIds.forEach(function (id, i) { var f = common.length ? common[0] : sets[i][0]; pairs[id] = [f, f + 1]; });
    return pairs;
  }

  // ---------- Graph search ----------
  // edges: [{id, a, b, w}] undirected. Returns {edges:[id], nodes:[id], cost} or null.
  function shortest(edges, src, dst) {
    if (src === dst) return null;
    var adj = {}, dist = {}, prev = {}, done = {};
    edges.forEach(function (e) {
      (adj[e.a] = adj[e.a] || []).push({ to: e.b, e: e });
      (adj[e.b] = adj[e.b] || []).push({ to: e.a, e: e });
    });
    dist[src] = 0;
    for (;;) {
      var u = null, best = Infinity;
      Object.keys(dist).forEach(function (k) { if (!done[k] && dist[k] < best) { best = dist[k]; u = k; } });
      if (u === null) return null;
      if (u === dst) break;
      done[u] = true;
      (adj[u] || []).forEach(function (x) {
        var d = dist[u] + x.e.w;
        if (!done[x.to] && (dist[x.to] === undefined || d < dist[x.to] - 1e-9)) { dist[x.to] = d; prev[x.to] = { node: u, e: x.e.id }; }
      });
    }
    var es = [], ns = [dst], cur = dst;
    while (cur !== src) { es.unshift(prev[cur].e); cur = prev[cur].node; ns.unshift(cur); }
    return { edges: es, nodes: ns, cost: dist[dst] };
  }

  function srlgsOf(S, cableIds) {
    var out = {};
    cableIds.forEach(function (id) { var c = cable(S, id); if (c && c.srlg) String(c.srlg).split(/[,; ]+/).forEach(function (x) { if (x) out[x] = true; }); });
    return out;
  }
  function sharesRisk(S, cableIds, avoidCables, avoidSrlg) {
    return cableIds.some(function (id) {
      if (avoidCables[id]) return true;
      var c = cable(S, id);
      return c && c.srlg && String(c.srlg).split(/[,; ]+/).some(function (x) { return x && avoidSrlg[x]; });
    });
  }

  // ---------- Routing: fibre (dark fibre service or WDM line system) ----------
  function routeFiber(S, a, b, opts) {
    opts = opts || {};
    var use = opts.use || fiberUse(S), avoid = opts.avoidCables || {}, avoidS = opts.avoidSrlg || {};
    var edges = S.cables.filter(function (c) {
      return cableUp(c) && freePairs(use[c.id] || []).length && !sharesRisk(S, [c.id], avoid, avoidS) && (!opts.only || opts.only[c.id]);
    }).map(function (c) { return { id: c.id, a: c.a, b: c.b, w: +c.lengthKm || 1 }; });
    var p = shortest(edges, a, b);
    if (!p) return null;
    var pairs = allocPairs(S, p.edges, use);
    if (!pairs) return null;
    return { hops: p.edges, nodes: p.nodes, km: p.cost, pairs: pairs };
  }
  // Route along an explicit list of site ids (e.g. ['KUL','SRB','MKA']).
  function cablesVia(S, siteIds) {
    var out = [];
    for (var i = 0; i + 1 < siteIds.length; i++) {
      var a = siteIds[i], b = siteIds[i + 1], best = null;
      S.cables.forEach(function (c) { if ((c.a === a && c.b === b) || (c.a === b && c.b === a)) if (!best || c.lengthKm < best.lengthKm) best = c; });
      if (!best) return null;
      out.push(best.id);
    }
    return out;
  }

  // ---------- Routing: lambdas over WDM systems ----------
  function usedChannels(S) {
    var used = {};
    S.wdm.forEach(function (w) { used[w.id] = {}; });
    S.services.forEach(function (s) {
      if (s.layer === 'DARK') return;
      [['work', s.work], ['prot', s.prot]].forEach(function (p) {
        if (!p[1]) return;
        p[1].hops.forEach(function (sid) { if (used[sid]) used[sid][p[1].ch] = { id: s.id, label: s.name, role: p[0] }; });
      });
    });
    (S.wdm || []).forEach(function (w) { (w.reserved || []).forEach(function (k) { if (!used[w.id][k]) used[w.id][k] = { reserved: true }; }); });
    return used;
  }
  function systemFill(S, w, used) {
    var u = (used || usedChannels(S))[w.id] || {}, total = grid(w.grid).length, n = Object.keys(u).length;
    return { used: n, total: total, pct: total ? Math.round(n / total * 100) : 0 };
  }
  // Shortest path over systems of one technology with wavelength continuity; first-fit on ties.
  function routeLambda(S, a, b, tech, opts) {
    opts = opts || {};
    var used = opts.used || usedChannels(S), avoid = opts.avoidCables || {}, avoidS = opts.avoidSrlg || {};
    var sys = S.wdm.filter(function (w) { return w.tech === tech && systemUp(S, w) && !sharesRisk(S, w.cables, avoid, avoidS); });
    var keys = {};
    sys.forEach(function (w) { grid(w.grid).forEach(function (c) { keys[c.key] = c.thz; }); });
    var order = Object.keys(keys).sort(function (x, y) { return keys[x] - keys[y]; });
    if (opts.ch) order = order.filter(function (k) { return k === opts.ch; });
    var best = null;
    order.forEach(function (k) {
      var edges = sys.filter(function (w) {
        return !used[w.id][k] && grid(w.grid).some(function (c) { return c.key === k; });
      }).map(function (w) { return { id: w.id, a: w.a, b: w.b, w: systemKm(S, w) }; });
      var p = shortest(edges, a, b);
      if (p && (!best || p.cost < best.km - 1e-9)) best = { hops: p.edges, nodes: p.nodes, km: p.cost, ch: k };
    });
    return best;
  }
  function systemKm(S, w) { return w.cables.reduce(function (t, id) { var c = cable(S, id); return t + (c ? +c.lengthKm : 0); }, 0); }

  // ---------- Planning ----------
  // req: {a, b, layer: DARK|CWDM|DWDM, protection: none|1+1, ch?, viaWork?}
  function plan(S, req) {
    if (!req.a || !req.b) return { ok: false, error: 'Choose both end sites.' };
    if (req.a === req.b) return { ok: false, error: 'A and Z must be different sites.' };
    var work, prot = null, tech = req.layer;
    if (tech === 'DARK') {
      var use = fiberUse(S);
      work = routeFiber(S, req.a, req.b, { use: use });
      if (!work) return { ok: false, error: 'No fibre path with a free strand pair between these sites (cut cables are excluded).' };
      if (req.protection === '1+1') {
        Object.keys(work.pairs).forEach(function (cid) { work.pairs[cid].forEach(function (f) { use[cid][f] = { kind: 'tmp' }; }); });
        prot = routeFiber(S, req.a, req.b, { use: use, avoidCables: toSet(work.hops), avoidSrlg: srlgsOf(S, work.hops) });
      }
    } else {
      var used = usedChannels(S);
      work = routeLambda(S, req.a, req.b, tech, { used: used, ch: req.ch || null });
      if (!work) return { ok: false, error: 'No ' + tech + ' path with a free, continuous wavelength between these sites. Add a ' + tech + ' system or free a channel.' };
      if (req.protection === '1+1') {
        var wc = []; work.hops.forEach(function (sid) { wc = wc.concat(system(S, sid).cables); });
        work.hops.forEach(function (sid) { used[sid][work.ch] = { tmp: true }; });
        prot = routeLambda(S, req.a, req.b, tech, { used: used, avoidCables: toSet(wc), avoidSrlg: srlgsOf(S, wc) });
      }
    }
    var res = { ok: true, work: work, prot: prot, warning: null };
    if (req.protection === '1+1' && !prot) res.warning = 'No fully diverse protection path exists (cable and shared-duct/SRLG disjoint). The service can be created unprotected.';
    return res;
  }
  function toSet(arr) { var o = {}; arr.forEach(function (x) { o[x] = true; }); return o; }

  function createService(S, req, planned) {
    var p = planned || plan(S, req);
    if (!p.ok) return { ok: false, error: p.error };
    var svc = {
      id: nextId(S, 'SVC'), name: req.name || '', customer: req.customer || '', a: req.a, b: req.b,
      layer: req.layer, rate: req.rate || '', optic: req.optic || '', protection: p.prot ? '1+1' : 'none',
      admin: req.admin || 'active', created: req.created || new Date().toISOString(), notes: req.notes || '',
      work: strip(p.work), prot: p.prot ? strip(p.prot) : null
    };
    if (!svc.name) svc.name = svc.id;
    S.services.push(svc);
    return { ok: true, svc: svc };
  }
  function strip(p) { var o = { hops: p.hops.slice(), nodes: p.nodes.slice(), km: Math.round(p.km * 10) / 10 }; if (p.pairs) o.pairs = p.pairs; if (p.ch) o.ch = p.ch; return o; }

  // Re-plan a service on the current network (frees its own resources first).
  function reroute(S, id) {
    var i = S.services.findIndex(function (s) { return s.id === id; });
    if (i < 0) return { ok: false, error: 'Service not found.' };
    var old = S.services[i];
    S.services.splice(i, 1);
    var p = plan(S, { a: old.a, b: old.b, layer: old.layer, protection: old.protection === '1+1' || old.wantProt ? '1+1' : 'none' });
    if (!p.ok) { S.services.splice(i, 0, old); return { ok: false, error: p.error }; }
    old.work = strip(p.work); old.prot = p.prot ? strip(p.prot) : null;
    if (old.protection === '1+1' && !old.prot) old.wantProt = true;
    old.protection = old.prot ? '1+1' : 'none';
    S.services.splice(i, 0, old);
    return { ok: true, svc: old };
  }

  // WDM line system: {name, tech, grid, a, b, ampGain, muxIL, via?:[siteIds]}
  function createSystem(S, req) {
    var use = fiberUse(S), cablesList;
    if (req.via && req.via.length) {
      cablesList = cablesVia(S, [req.a].concat(req.via, [req.b]));
      if (!cablesList) return { ok: false, error: 'The listed sites are not joined by cables in that order.' };
    } else {
      var r = routeFiber(S, req.a, req.b, { use: use });
      if (!r) return { ok: false, error: 'No fibre path with a free strand pair between these sites.' };
      cablesList = r.hops;
    }
    var pairs = allocPairs(S, cablesList, use);
    if (!pairs) return { ok: false, error: 'A cable on this route has no free strand pair.' };
    var w = {
      id: nextId(S, req.tech === 'CWDM' ? 'CW' : 'DW'), name: req.name || '', tech: GRIDS[req.grid] ? GRIDS[req.grid].tech : req.tech, grid: req.grid,
      a: req.a, b: req.b, cables: cablesList, pairs: pairs,
      ampGain: +req.ampGain || 0, muxIL: req.muxIL === undefined || req.muxIL === '' ? (req.tech === 'CWDM' ? 3 : 6) : +req.muxIL,
      vendor: req.vendor || '', notes: req.notes || '', reserved: []
    };
    if (!w.name) w.name = w.id;
    w.dcm = req.dcm === 'auto' ? autoDcm(S, w) : (+req.dcm || 0);
    if (req.ampGain === 'auto') w.ampGain = autoGain(S, w);
    S.wdm.push(w);
    return { ok: true, sys: w };
  }

  // Amplifier gain that leaves AUTO_RESIDUAL dB of loss at the receiver (DWDM only; CWDM is passive).
  var AUTO_RESIDUAL = 12;
  function autoGain(S, w) {
    if (w.tech !== 'DWDM') return 0;
    var raw = segment(S, w.cables, { nm: 1550, muxIL: w.muxIL, ampGain: 0 }).loss;
    return Math.max(0, Math.ceil(raw - AUTO_RESIDUAL));
  }

  // Dispersion compensation sized to about 90 % of the route's chromatic dispersion at 1550 nm, in 100 ps/nm steps.
  function autoDcm(S, w) {
    var cd = segment(S, w.cables, { nm: 1550 }).cd;
    return Math.round(cd * 0.9 / 100) * 100;
  }

  // ---------- Link budget ----------
  function segment(S, cableIds, o) {
    var st = settings(S), km = 0, fib = 0, spl = 0, conn = 0, cd = 0, nm = o.nm || 1550;
    cableIds.forEach(function (id) {
      var c = cable(S, id); if (!c) return;
      var ft = FIBER_TYPES[c.fiberType] || FIBER_TYPES['G.652.D'];
      var att = nm < 1400 ? (+c.att1310 || ft.att1310) : (+c.att || ft.att);
      // CWDM short wavelengths see more loss (water peak / Rayleigh); a simple uplift below 1450 nm.
      if (nm >= 1400 && nm < 1450) att += 0.08;
      km += +c.lengthKm; fib += att * c.lengthKm;
      spl += (c.splices === undefined || c.splices === '' ? Math.ceil(c.lengthKm / 4) : +c.splices) * st.spliceLoss;
      conn += 2 * st.connLoss;
      if (nm >= 1400) cd += ft.cd * c.lengthKm * (nm < 1500 ? 0.75 : 1);
    });
    if (o.dcm) cd = Math.abs(cd - o.dcm);
    var mux = o.muxIL || 0, gain = o.ampGain || 0;
    var total = fib + spl + conn + mux + st.agingDb - gain;
    return { km: r1(km), fiber: r2(fib), splice: r2(spl), conn: r2(conn), mux: r2(mux), aging: st.agingDb, gain: r2(gain), loss: r2(total), cd: Math.round(cd) };
  }
  function budget(S, svc, path) {
    var st = settings(S), op = optic(svc.optic);
    if (!path) return null;
    var segs = [];
    if (svc.layer === 'DARK') {
      segs.push(Object.assign({ name: 'End to end' }, segment(S, path.hops, { nm: op && op.nm ? op.nm : 1550 })));
    } else {
      var ci = chanInfo(path.ch);
      path.hops.forEach(function (sid) {
        var w = system(S, sid); if (!w) return;
        segs.push(Object.assign({ name: w.name }, segment(S, w.cables, { nm: ci ? ci.nm : 1550, muxIL: w.muxIL, ampGain: w.ampGain, dcm: +w.dcm || 0 })));
      });
    }
    segs.forEach(function (sg) {
      if (op) {
        sg.margin = r2(op.tx - op.sens - sg.loss);
        sg.cdOk = !op.cd || sg.cd <= op.cd;
        sg.ok = sg.margin >= st.marginReq && sg.cdOk;
        sg.verdict = sg.margin < 0 ? 'fail' : (sg.margin < st.marginReq || !sg.cdOk ? 'marginal' : 'pass');
      }
    });
    var worst = segs.reduce(function (m, s) { return m === null || (s.margin !== undefined && s.margin < m.margin) ? s : m; }, null);
    return { segs: segs, optic: op, worst: worst, verdict: !op ? 'n/a' : segs.some(function (s) { return s.verdict === 'fail'; }) ? 'fail' : segs.some(function (s) { return s.verdict === 'marginal'; }) ? 'marginal' : 'pass' };
  }

  // ---------- Fault impact ----------
  function impactOfCables(S, cutIds) {
    var cut = toSet(cutIds);
    var clone = { sites: S.sites, cables: S.cables.map(function (c) { return cut[c.id] ? Object.assign({}, c, { status: 'cut' }) : c; }), wdm: S.wdm, services: S.services, settings: S.settings };
    var systems = S.wdm.filter(function (w) { return systemUp(S, w) && !systemUp(clone, w); });
    var services = [];
    S.services.forEach(function (s) {
      if (s.admin === 'planned') return;
      var before = svcStatus(S, s), after = svcStatus(clone, s), protBefore = protectionHealthy(S, s), protAfter = protectionHealthy(clone, s);
      var effect = null;
      if (before !== 'down' && after === 'down') effect = 'down';
      else if (before === 'up' && after === 'protect') effect = 'switch';
      else if (protBefore && !protAfter) effect = 'unprotected';
      if (effect) services.push({ svc: s, effect: effect });
    });
    return { systems: systems, services: services };
  }

  // ---------- Alarms (derived) ----------
  function alarms(S) {
    var st = settings(S), out = [], use = fiberUse(S), used = usedChannels(S);
    S.cables.forEach(function (c) {
      if (c.status === 'cut') out.push({ sev: 'critical', obj: c.id, href: '#/cable/' + c.id, text: 'Fibre cut on ' + c.code + ' (' + c.a + ' - ' + c.b + ')', since: c.cutAt });
      else if (c.status === 'maint') out.push({ sev: 'warning', obj: c.id, href: '#/cable/' + c.id, text: 'Cable ' + c.code + ' under maintenance', since: c.cutAt });
      var f = cableFill(S, c, use);
      if (f.pct >= st.fillWarn) out.push({ sev: 'warning', obj: c.id, href: '#/cable/' + c.id, text: 'Cable ' + c.code + ' fibre fill ' + f.pct + '%' });
    });
    S.wdm.forEach(function (w) {
      if (!systemUp(S, w)) out.push({ sev: 'critical', obj: w.id, href: '#/wdm/' + w.id, text: w.tech + ' system ' + w.name + ' loss of signal' });
      var f = systemFill(S, w, used);
      if (f.pct >= st.fillWarn) out.push({ sev: 'warning', obj: w.id, href: '#/wdm/' + w.id, text: w.name + ' channel fill ' + f.pct + '%' });
    });
    S.services.forEach(function (s) {
      var x = svcStatus(S, s);
      if (x === 'down') out.push({ sev: 'critical', obj: s.id, href: '#/service/' + s.id, text: 'Service ' + s.name + ' down' });
      else if (x === 'protect') out.push({ sev: 'major', obj: s.id, href: '#/service/' + s.id, text: 'Service ' + s.name + ' switched to protection' });
      else if (x === 'up' && s.prot && !protectionHealthy(S, s)) out.push({ sev: 'warning', obj: s.id, href: '#/service/' + s.id, text: 'Service ' + s.name + ' protection path down (unprotected)' });
      if (x !== 'planned' && s.optic) {
        var b = budget(S, s, x === 'protect' ? s.prot : s.work);
        if (b && b.verdict === 'fail') out.push({ sev: 'major', obj: s.id, href: '#/service/' + s.id, text: 'Service ' + s.name + ' link budget fails (' + b.worst.margin + ' dB margin)' });
        else if (b && b.verdict === 'marginal') out.push({ sev: 'warning', obj: s.id, href: '#/service/' + s.id, text: 'Service ' + s.name + ' link budget marginal' });
      }
    });
    var rank = { critical: 0, major: 1, warning: 2, info: 3 };
    out.sort(function (x, y) { return rank[x.sev] - rank[y.sev]; });
    return out;
  }

  // ---------- Integrity check after import ----------
  function validate(S) {
    var errs = [];
    if (!S || !Array.isArray(S.sites) || !Array.isArray(S.cables) || !Array.isArray(S.wdm) || !Array.isArray(S.services)) return ['Not a FiberNMS file: sites, cables, wdm and services lists are required.'];
    S.cables.forEach(function (c) { if (!site(S, c.a) || !site(S, c.b)) errs.push('Cable ' + c.id + ' refers to an unknown site.'); c.fibers = +c.fibers || 0; c.lengthKm = +c.lengthKm || 0; });
    S.wdm.forEach(function (w) { if (!GRIDS[w.grid]) errs.push('System ' + w.id + ' has an unknown grid.'); (w.cables || []).forEach(function (id) { if (!cable(S, id)) errs.push('System ' + w.id + ' uses unknown cable ' + id + '.'); }); });
    S.services.forEach(function (s) { if (!s.work || !Array.isArray(s.work.hops)) errs.push('Service ' + s.id + ' has no working path.'); });
    return errs;
  }

  function r1(x) { return Math.round(x * 10) / 10; }
  function r2(x) { return Math.round(x * 100) / 100; }

  g.NMS = {
    GRIDS: GRIDS, grid: grid, chanInfo: chanInfo, FIBER_TYPES: FIBER_TYPES, OPTICS: OPTICS, optic: optic, DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    site: site, cable: cable, system: system, service: service, nextId: nextId, settings: settings, otherEnd: otherEnd,
    cableUp: cableUp, systemUp: systemUp, pathCables: pathCables, pathUp: pathUp, svcStatus: svcStatus, protectionHealthy: protectionHealthy,
    fiberUse: fiberUse, cableFill: cableFill, allocPairs: allocPairs, usedChannels: usedChannels, systemFill: systemFill, systemKm: systemKm,
    shortest: shortest, routeFiber: routeFiber, routeLambda: routeLambda, cablesVia: cablesVia,
    plan: plan, createService: createService, reroute: reroute, createSystem: createSystem,
    segment: segment, budget: budget, autoGain: autoGain, autoDcm: autoDcm, AUTO_RESIDUAL: AUTO_RESIDUAL, impactOfCables: impactOfCables, alarms: alarms, validate: validate
  };
})(typeof window !== 'undefined' ? window : globalThis);
