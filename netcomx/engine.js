/* NetcomX engine: link budgets, graph analysis, IP planning, validation and bill of materials.
   Pure functions over a project object; no DOM. Works in the browser and in Node for tests. */
(function (root) {
  'use strict';
  var CAT = root.NX_CATALOG || (typeof require === 'function' ? (require('./catalog.js'), root.NX_CATALOG) : null);
  var TYPES = CAT.TYPES, OPTICS = CAT.OPTICS;

  function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
  function r2(n) { return Math.round(n * 100) / 100; }
  function nodeMap(p) { var m = {}; p.nodes.forEach(function (n) { m[n.id] = n; }); return m; }

  /* ---------- link properties ---------- */
  function optic(link) { return OPTICS[link.optic] || OPTICS['10g-lr']; }
  function isPhysical(link) { return optic(link).kind !== 'svc'; }
  function linkRate(link) {
    var o = optic(link);
    if (o.kind === 'oms') return num(link.channels, o.channels) * num(link.chRate, o.chRate);
    if (o.kind === 'svc' || o.kind === 'radio' || o.kind === 'circuit') return num(link.rate, o.rate);
    return o.rate;
  }
  function fmtRate(g) {
    if (!g) return '';
    if (g >= 1000) return r2(g / 1000) + 'T';
    if (g < 1) return Math.round(g * 1000) + 'M';
    return r2(g) + 'G';
  }
  function attenuation(band, lambda, s) {
    if (band === '850') return num(s.attn850, 3);
    if (band === '1310') return num(s.attn1310, 0.35);
    if (band === 'cwdm') {
      var l = num(lambda, 1550);
      if (l < 1400) return num(s.attn1310, 0.35) + 0.05; // O/E band and water peak
      if (l < 1500) return r2((num(s.attn1310, 0.35) + num(s.attn1550, 0.25)) / 2);
      return num(s.attn1550, 0.25);
    }
    return num(s.attn1550, 0.25);
  }
  function autoSplices(km, s) {
    var every = num(s.spliceEveryKm, 4);
    return km > 0 && every > 0 ? Math.max(0, Math.ceil(km / every) - 1) : 0;
  }

  function isPassive(n) { return !!(n && TYPES[n.type] && TYPES[n.type].passive); }
  function spliceCount(l, s) { return l.splices === '' || l.splices == null ? autoSplices(Math.max(0, num(l.km, 0)), s) : Math.max(0, Math.round(num(l.splices, 0))); }

  /* Follows a CWDM client port through its mux, the passive spans and the far mux to the far
     client port on the same wavelength. Returns null when the link is not a CWDM client port. */
  function traceChannel(link, p, nm) {
    var A = nm[link.a], B = nm[link.b];
    if (!A || !B || isPassive(A) === isPassive(B) || optic(link).band !== 'cwdm') return null;
    var cur = isPassive(A) ? link.a : link.b, prev = link, links = [link], muxes = [cur], used = {};
    used[link.id] = true;
    for (var i = 0; i < 16; i++) {
      if (i > 0 && link.lambda) {
        var client = p.links.filter(function (l) {
          if (used[l.id] || (l.a !== cur && l.b !== cur)) return false;
          var o = l.a === cur ? nm[l.b] : nm[l.a];
          return o && !isPassive(o) && optic(l).band === 'cwdm' && String(l.lambda) === String(link.lambda);
        })[0];
        if (client) { links.push(client); return { links: links, muxes: muxes, complete: true, far: client }; }
      }
      var span = p.links.filter(function (l) {
        if (used[l.id] || l === prev || (l.a !== cur && l.b !== cur) || !isPhysical(l)) return false;
        return isPassive(nm[l.a === cur ? l.b : l.a]);
      })[0];
      if (!span) return { links: links, muxes: muxes, complete: false };
      used[span.id] = true; links.push(span); prev = span;
      cur = span.a === cur ? span.b : span.a; muxes.push(cur);
    }
    return { links: links, muxes: muxes, complete: false };
  }

  function checkRx(res, o, tx, sens, loss, km, s, farOptic) {
    var rx = tx - loss, margin = rx - sens, need = num(s.margin, 3);
    res.rx = r2(rx); res.margin = r2(margin); res.loss = r2(loss);
    res.rows.push(['Tx power', '', r2(tx) + ' dBm'], ['Expected Rx', '', r2(rx) + ' dBm'], ['Rx sensitivity', farOptic ? 'far-end optic' : '', r2(sens) + ' dBm'], ['Margin', 'need ≥ ' + need + ' dB', r2(margin) + ' dB']);
    if (margin < 0) { res.status = 'fail'; res.notes.push('Received power is below sensitivity: the link will not come up. Use a longer-reach optic or reduce loss.'); }
    else if (margin < need) { res.status = 'warn'; res.notes.push('Margin is below the ' + need + ' dB repair/ageing allowance.'); }
    var ovl = farOptic ? farOptic.ovl : o.ovl;
    if (ovl != null && rx > ovl) { if (res.status !== 'fail') res.status = 'warn'; res.notes.push('Rx (' + r2(rx) + ' dBm) is above the ' + ovl + ' dBm overload point: fit a ' + Math.ceil(rx - ovl + 1) + ' dB attenuator.'); }
    if (km > o.reach) { if (res.status !== 'fail') res.status = 'warn'; res.notes.push('Length exceeds the rated ' + o.reach + ' km reach; dispersion may limit the link even with enough power.'); }
    if (o.medium === 'MMF' && km > 2) { res.status = 'fail'; res.notes.push('Multimode optics cannot run ' + km + ' km.'); }
  }
  function txOf(l, o) { return l.tx === '' || l.tx == null ? o.tx : num(l.tx, o.tx); }
  function sensOf(l, o) { return l.sens === '' || l.sens == null ? o.sens : num(l.sens, o.sens); }

  /* Returns {status: ok|warn|fail|na, rows:[[label, detail, value]], notes:[], loss, rx, margin, channel} */
  function budget(link, p, nmap) {
    nmap = nmap || nodeMap(p);
    var s = p.settings, o = optic(link), km = Math.max(0, num(link.km, 0));
    var res = { status: 'ok', rows: [], notes: [], kind: o.kind };
    if (link.failed) res.notes.push('Simulated failure: this link is down.');
    if (o.kind === 'svc') { res.status = 'na'; res.notes.push('Logical service: rides over the transport links; no optical budget.'); return res; }
    if (o.kind === 'circuit') {
      res.status = 'na';
      res.rows.push(['Route length', 'straight line or as entered', km + ' km']);
      res.notes.push('Carrier circuit: no optical budget. Choose an optic or span type once the physical medium is known.');
      return res;
    }
    if (o.kind === 'cu' || o.kind === 'radio') {
      res.rows.push(['Length', '', km + ' km'], ['Maximum reach', '', o.reach + ' km']);
      if (km > o.reach) { res.status = 'warn'; res.notes.push('Length exceeds the typical ' + o.reach + ' km reach of ' + o.label + '.'); }
      return res;
    }

    var ch = o.kind === 'fiber' ? traceChannel(link, p, nmap) : null;
    if (ch) {
      res.channel = ch;
      var att = attenuation('cwdm', link.lambda, s), tkm = 0, tc = 0, ts = 0;
      ch.links.forEach(function (l) { tkm += Math.max(0, num(l.km, 0)); tc += Math.max(0, Math.round(num(l.conn, 2))); ts += spliceCount(l, s); });
      var fl = tkm * att, cl = tc * num(s.connLoss, 0.5), sl = ts * num(s.spliceLoss, 0.1), ml = ch.muxes.length * num(s.muxLoss, 2.5);
      res.rows.push(['Fibre', r2(tkm) + ' km × ' + att + ' dB/km', r2(fl)], ['Connectors', tc + ' × ' + num(s.connLoss, 0.5) + ' dB', r2(cl)],
        ['Splices', ts + ' × ' + num(s.spliceLoss, 0.1) + ' dB', r2(sl)], ['CWDM mux/demux', ch.muxes.length + ' × ' + num(s.muxLoss, 2.5) + ' dB', r2(ml)],
        ['Channel loss', 'end to end', r2(fl + cl + sl + ml)]);
      if (!link.lambda) { res.status = 'warn'; res.notes.push('Choose a CWDM wavelength for this client port.'); return res; }
      if (!ch.complete) { res.status = 'warn'; res.loss = r2(fl + cl + sl + ml); res.notes.push('The ' + link.lambda + ' nm channel does not reach a far-end client port yet: connect a device to the far mux on the same wavelength.'); return res; }
      var fo = optic(ch.far);
      checkRx(res, o, txOf(link, o), sensOf(ch.far, fo), fl + cl + sl + ml, tkm, s, fo);
      return res;
    }

    var conn = Math.max(0, Math.round(num(link.conn, 2)));
    var spl = spliceCount(link, s);
    var att2 = attenuation(o.band, link.lambda, s);
    var fiberLoss = km * att2, connL = conn * num(s.connLoss, 0.5), splL = spl * num(s.spliceLoss, 0.1);
    var mux = o.kind === 'patch' ? 0 : [link.a, link.b].filter(function (id) { return isPassive(nmap[id]); }).length;
    var muxL = mux * num(s.muxLoss, 2.5);
    var loss = fiberLoss + connL + splL + muxL;
    res.loss = r2(loss);
    res.rows.push(['Fibre', km + ' km × ' + att2 + ' dB/km', r2(fiberLoss)]);
    res.rows.push(['Connectors', conn + ' × ' + num(s.connLoss, 0.5) + ' dB', r2(connL)]);
    res.rows.push(['Splices', spl + ' × ' + num(s.spliceLoss, 0.1) + ' dB' + (link.splices === '' || link.splices == null ? ' (auto)' : ''), r2(splL)]);
    if (mux) res.rows.push(['CWDM mux/demux', mux + ' × ' + num(s.muxLoss, 2.5) + ' dB', r2(muxL)]);
    res.rows.push(['Total link loss', '', r2(loss)]);

    if (o.kind === 'patch') { res.status = 'na'; return res; }
    if (o.kind === 'oms') {
      var max = num(s.maxSpanLoss, 25), need = loss + num(s.margin, 3);
      res.rows.push(['Repair margin', '', num(s.margin, 3)], ['Design span loss', '', r2(need)], ['Maximum span loss', '', max]);
      res.margin = r2(max - need);
      if (loss > max) { res.status = 'fail'; res.notes.push('Span loss exceeds the amplifier budget: add an in-line amplifier (ILA) or Raman.'); }
      else if (need > max) { res.status = 'warn'; res.notes.push('No room left for the repair margin on this span.'); }
      return res;
    }
    checkRx(res, o, txOf(link, o), sensOf(link, o), loss, km, s, null);
    return res;
  }

  /* Wavelengths carried by a passive span, from the client ports that trace through it. */
  function spanChannels(span, p, nm) {
    nm = nm || nodeMap(p);
    var out = {};
    p.links.forEach(function (l) {
      var ch = traceChannel(l, p, nm);
      if (ch && l.lambda && ch.links.indexOf(span) >= 0) out[l.lambda] = true;
    });
    return Object.keys(out).map(Number).sort(function (a, b) { return a - b; });
  }

  /* ---------- graph ---------- */
  /* opts: {physical: true to skip logical services, failures: true to skip failed links/nodes} */
  function adjacency(p, opts) {
    opts = opts || {};
    var adj = {}, down = {};
    p.nodes.forEach(function (n) { adj[n.id] = []; if (opts.failures && n.failed) down[n.id] = true; });
    p.links.forEach(function (l) {
      if (!adj[l.a] || !adj[l.b] || l.a === l.b) return;
      if (opts.physical && !isPhysical(l)) return;
      if (opts.failures && (l.failed || down[l.a] || down[l.b])) return;
      adj[l.a].push({ to: l.b, link: l });
      adj[l.b].push({ to: l.a, link: l });
    });
    return { adj: adj, down: down };
  }

  function components(adj, skip) {
    var seen = {}, out = [];
    Object.keys(adj).forEach(function (id) {
      if (seen[id] || (skip && skip[id])) return;
      var comp = [], stack = [id]; seen[id] = true;
      while (stack.length) {
        var v = stack.pop(); comp.push(v);
        adj[v].forEach(function (e) { if (!seen[e.to]) { seen[e.to] = true; stack.push(e.to); } });
      }
      out.push(comp);
    });
    return out.sort(function (a, b) { return b.length - a.length; });
  }

  /* Tarjan, iterative. Parallel links are handled by skipping only the tree edge itself. */
  function cutsAndBridges(adj) {
    var disc = {}, low = {}, t = 0, cut = {}, bridges = {};
    Object.keys(adj).forEach(function (root) {
      if (disc[root] != null) return;
      var rootKids = 0;
      var stack = [{ v: root, pe: null, i: 0 }];
      disc[root] = low[root] = t++;
      while (stack.length) {
        var f = stack[stack.length - 1], edges = adj[f.v];
        if (f.i < edges.length) {
          var e = edges[f.i++];
          if (f.pe && e.link.id === f.pe) continue;
          if (disc[e.to] == null) {
            disc[e.to] = low[e.to] = t++;
            if (f.v === root) rootKids++;
            stack.push({ v: e.to, pe: e.link.id, i: 0, parent: f.v });
          } else low[f.v] = Math.min(low[f.v], disc[e.to]);
        } else {
          stack.pop();
          if (f.parent != null) {
            var u = f.parent;
            low[u] = Math.min(low[u], low[f.v]);
            if (low[f.v] > disc[u]) bridges[f.pe] = true;
            if (u !== root && low[f.v] >= disc[u]) cut[u] = true;
          }
        }
      }
      if (rootKids > 1) cut[root] = true;
    });
    return { cut: cut, bridges: bridges };
  }

  function weightFn(metric) {
    if (metric === 'hops') return function () { return 1; };
    if (metric === 'latency') return function (l) { return num(l.km, 0) * 0.005 + 0.02; }; // ms: 5 µs/km fibre + per-hop allowance
    return function (l) { return Math.max(0.001, num(l.km, 0)); };
  }

  /* Dijkstra. bannedLinks / bannedNodes are sets (objects). Returns null when unreachable. */
  function shortestPath(adj, src, dst, metric, bannedLinks, bannedNodes) {
    if (!adj[src] || !adj[dst]) return null;
    var w = weightFn(metric), dist = {}, prev = {}, done = {};
    dist[src] = 0;
    for (;;) {
      var v = null, best = Infinity;
      for (var k in dist) if (!done[k] && dist[k] < best) { best = dist[k]; v = k; }
      if (v == null) return null;
      if (v === dst) break;
      done[v] = true;
      adj[v].forEach(function (e) {
        if (bannedLinks && bannedLinks[e.link.id]) return;
        if (bannedNodes && bannedNodes[e.to] && e.to !== dst) return;
        var d = dist[v] + w(e.link);
        if (dist[e.to] == null || d < dist[e.to]) { dist[e.to] = d; prev[e.to] = { v: v, link: e.link }; }
      });
    }
    var nodes = [dst], links = [], cur = dst;
    while (cur !== src) { links.unshift(prev[cur].link); cur = prev[cur].v; nodes.unshift(cur); }
    var km = 0, minRate = Infinity;
    links.forEach(function (l) { km += num(l.km, 0); minRate = Math.min(minRate, linkRate(l) || Infinity); });
    return { nodes: nodes, links: links, cost: dist[dst], km: r2(km), hops: links.length, latency: r2(km * 0.005 + links.length * 0.02), bottleneck: minRate === Infinity ? 0 : minRate };
  }

  /* Primary path plus a backup that avoids its links (and, when possible, its transit nodes). */
  function diversePaths(p, src, dst, metric) {
    var g = adjacency(p, { failures: true }).adj;
    var a = shortestPath(g, src, dst, metric);
    if (!a) return { primary: null, backup: null };
    var bl = {}, bn = {};
    a.links.forEach(function (l) { bl[l.id] = true; });
    a.nodes.slice(1, -1).forEach(function (id) { bn[id] = true; });
    var b = shortestPath(g, src, dst, metric, bl, bn), nodeDiverse = !!b;
    if (!b) b = shortestPath(g, src, dst, metric, bl);
    return { primary: a, backup: b, nodeDiverse: nodeDiverse };
  }

  /* ---------- IPv4 ---------- */
  function ipToInt(s) {
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s || '').trim());
    if (!m) return null;
    var o = m.slice(1).map(Number);
    if (o.some(function (x) { return x > 255; })) return null;
    return ((o[0] << 24) >>> 0) + (o[1] << 16) + (o[2] << 8) + o[3];
  }
  function intToIp(n) { return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
  function parseCidr(s) {
    var m = /^([\d.]+)\/(\d{1,2})$/.exec(String(s || '').trim());
    if (!m) return null;
    var ip = ipToInt(m[1]), len = +m[2];
    if (ip == null || len > 32) return null;
    var size = Math.pow(2, 32 - len), base = ip - (ip % size);
    return { base: base, len: len, size: size, end: base + size - 1, text: intToIp(base) + '/' + len };
  }
  function isL3(n) { return !!(n && TYPES[n.type] && TYPES[n.type].l3); }
  function needsP2p(l, nm) { return isL3(nm[l.a]) && isL3(nm[l.b]) && optic(l).kind !== 'patch'; }

  /* Fills empty subnets/loopbacks (or all when overwrite). Returns {assigned, exhausted}. */
  function assignIps(p, overwrite) {
    var nm = nodeMap(p), s = p.settings, out = { assigned: 0, exhausted: [] };
    var pool = parseCidr(s.p2pPool), lpool = parseCidr(s.loopPool);
    var used = {};
    if (pool) {
      if (!overwrite) p.links.forEach(function (l) { var c = parseCidr(l.net); if (c) used[c.base] = true; });
      var next = pool.base;
      p.links.forEach(function (l) {
        if (!needsP2p(l, nm)) { if (overwrite) l.net = ''; return; }
        if (!overwrite && parseCidr(l.net)) return;
        while (next + 1 <= pool.end && used[next]) next += 2;
        if (next + 1 > pool.end) { out.exhausted.push('point-to-point'); return; }
        l.net = intToIp(next) + '/31'; used[next] = true; next += 2; out.assigned++;
      });
    } else out.exhausted.push('point-to-point pool is not a valid CIDR');
    if (lpool) {
      var lused = {};
      if (!overwrite) p.nodes.forEach(function (n) { var v = ipToInt(String(n.loopback || '').split('/')[0]); if (v != null) lused[v] = true; });
      var ln = lpool.len >= 31 ? lpool.base : lpool.base + 1;
      p.nodes.forEach(function (n) {
        if (!isL3(n)) { if (overwrite) n.loopback = ''; return; }
        if (!overwrite && ipToInt(String(n.loopback || '').split('/')[0]) != null) return;
        while (ln <= lpool.end && lused[ln]) ln++;
        if (ln > lpool.end) { out.exhausted.push('loopback'); return; }
        n.loopback = intToIp(ln) + '/32'; lused[ln] = true; ln++; out.assigned++;
      });
    } else out.exhausted.push('loopback pool is not a valid CIDR');
    return out;
  }
  function p2pAddrs(l) {
    var c = parseCidr(l.net);
    if (!c) return null;
    if (c.len === 31) return [intToIp(c.base), intToIp(c.base + 1), c.len];
    if (c.len === 32) return null;
    return [intToIp(c.base + 1), intToIp(c.base + 2), c.len];
  }

  /* Interface names: explicit, else <prefix><index> per node in link order. */
  function interfaces(p) {
    var cnt = {}, out = {};
    p.links.forEach(function (l) {
      [['a', 'ifA'], ['b', 'ifB']].forEach(function (k) {
        var id = l[k[0]]; cnt[id] = (cnt[id] || 0) + 1;
        out[l.id + ':' + k[0]] = l[k[1]] || (isPhysical(l) ? 'port' + cnt[id] : 'svc' + cnt[id]);
      });
    });
    return out;
  }

  /* ---------- validation ---------- */
  function validate(p) {
    var issues = [], nm = nodeMap(p), s = p.settings;
    function add(sev, msg, ref) { issues.push({ sev: sev, msg: msg, ref: ref || null }); }
    if (!p.nodes.length) { add('info', 'The design is empty. Add devices from the palette or start from a template.'); return issues; }

    var names = {};
    p.nodes.forEach(function (n) {
      var k = String(n.name || '').trim().toLowerCase();
      if (!k) add('warn', 'A ' + TYPES[n.type].label.toLowerCase() + ' has no name.', { node: n.id });
      else if (names[k]) add('warn', 'Duplicate device name "' + n.name + '".', { node: n.id });
      names[k] = true;
    });

    var deg = {}, physDeg = {};
    p.links.forEach(function (l) {
      deg[l.a] = (deg[l.a] || 0) + 1; deg[l.b] = (deg[l.b] || 0) + 1;
      if (isPhysical(l)) { physDeg[l.a] = (physDeg[l.a] || 0) + 1; physDeg[l.b] = (physDeg[l.b] || 0) + 1; }
    });
    p.nodes.forEach(function (n) {
      if (!deg[n.id]) add('warn', n.name + ' is not connected to anything.', { node: n.id });
      var ports = num(n.ports, TYPES[n.type].ports);
      if ((physDeg[n.id] || 0) > ports) add('fail', n.name + ' uses ' + physDeg[n.id] + ' ports but has ' + ports + '.', { node: n.id });
    });

    p.links.forEach(function (l) {
      var A = nm[l.a], B = nm[l.b];
      if (!A || !B) return;
      var lbl = A.name + ' ↔ ' + B.name;
      var b = budget(l, p, nm);
      if (b.status === 'fail' || b.status === 'warn') b.notes.forEach(function (m) { if (!/^Simulated/.test(m)) add(b.status, lbl + ': ' + m, { link: l.id }); });
      var o = optic(l);
      if (o.kind === 'oms' && !(['roadm', 'ila'].indexOf(A.type) >= 0 && ['roadm', 'ila'].indexOf(B.type) >= 0)) add('warn', lbl + ': a DWDM line span should run between ROADMs or amplifiers.', { link: l.id });
      if (o.kind === 'fiber' && isPassive(A) !== isPassive(B) && o.band !== 'cwdm') add('warn', lbl + ': a ' + o.label + ' will not pass a CWDM filter. Use a CWDM optic on mux client ports.', { link: l.id });
      if (o.kind === 'fiber' && isPassive(A) && isPassive(B)) add('warn', lbl + ': spans between muxes are passive fibre; the coloured optics sit in the client devices.', { link: l.id });
    });

    // CWDM wavelength clashes on the same mux
    p.nodes.forEach(function (n) {
      if (!TYPES[n.type].passive) return;
      var seen = {};
      p.links.forEach(function (l) {
        if ((l.a !== n.id && l.b !== n.id) || !l.lambda || optic(l).band !== 'cwdm') return;
        var other = l.a === n.id ? l.b : l.a;
        if (TYPES[nm[other].type].passive) return; // span between muxes carries every channel
        if (seen[l.lambda]) add('fail', n.name + ': wavelength ' + l.lambda + ' nm is used by two client ports.', { node: n.id });
        seen[l.lambda] = true;
      });
    });

    // IP plan
    var ipSeen = {};
    function claim(ip, what, ref) {
      if (!ip) return;
      if (ipSeen[ip]) add('fail', 'Duplicate IP ' + ip + ' (' + ipSeen[ip] + ' and ' + what + ').', ref);
      else ipSeen[ip] = what;
    }
    p.nodes.forEach(function (n) {
      if (n.mgmt) { if (ipToInt(String(n.mgmt).split('/')[0]) == null) add('warn', n.name + ': management IP "' + n.mgmt + '" is not valid IPv4.', { node: n.id }); else claim(String(n.mgmt).split('/')[0], n.name + ' mgmt', { node: n.id }); }
      if (n.loopback) claim(String(n.loopback).split('/')[0], n.name + ' loopback', { node: n.id });
    });
    var missing = 0;
    p.links.forEach(function (l) {
      if (!nm[l.a] || !nm[l.b]) return;
      if (l.net && !parseCidr(l.net)) add('warn', nm[l.a].name + ' ↔ ' + nm[l.b].name + ': subnet "' + l.net + '" is not valid CIDR.', { link: l.id });
      var ad = p2pAddrs(l);
      if (ad) { claim(ad[0], nm[l.a].name + ' ↔ ' + nm[l.b].name, { link: l.id }); claim(ad[1], nm[l.a].name + ' ↔ ' + nm[l.b].name, { link: l.id }); }
      else if (needsP2p(l, nm)) missing++;
    });
    var missLo = p.nodes.filter(function (n) { return isL3(n) && !n.loopback; }).length;
    if (missing || missLo) add('info', 'IP plan: ' + (missing ? missing + ' routed link' + (missing > 1 ? 's' : '') + ' without a subnet' : '') + (missing && missLo ? ', ' : '') + (missLo ? missLo + ' router' + (missLo > 1 ? 's' : '') + ' without a loopback' : '') + '. Use IP plan → Assign.');

    // Topology resilience (physical layer, failures ignored)
    var phys = adjacency(p, { physical: true }).adj;
    var comps = components(phys);
    if (comps.length > 1) {
      comps.slice(1).forEach(function (c) {
        add('warn', 'Island with no physical path to the main network: ' + c.map(function (id) { return nm[id].name; }).slice(0, 5).join(', ') + (c.length > 5 ? '…' : '') + '.', { node: c[0] });
      });
    }
    if (p.nodes.length >= 3) {
      var cb = cutsAndBridges(phys);
      Object.keys(cb.cut).forEach(function (id) {
        var t = TYPES[nm[id].type];
        if (t.passive || nm[id].type === 'enc' || nm[id].type === 'mw' || nm[id].type === 'ila') return; // in-line kit is reported as part of its span
        add('info', 'Single point of failure: losing ' + nm[id].name + ' splits the network.', { node: id });
      });
      var nb = Object.keys(cb.bridges).length;
      if (nb) {
        var leaf = 0;
        p.links.forEach(function (l) { if (cb.bridges[l.id] && ((physDeg[l.a] || 0) === 1 || (physDeg[l.b] || 0) === 1)) leaf++; });
        if (nb - leaf > 0) add('info', (nb - leaf) + ' core link' + (nb - leaf > 1 ? 's have' : ' has') + ' no alternate path (bridges). See Resilience.');
      }
    }

    // Failure simulation impact
    var anyFail = p.links.some(function (l) { return l.failed; }) || p.nodes.some(function (n) { return n.failed; });
    if (anyFail) {
      var imp = failureImpact(p);
      if (imp.isolated.length) add('fail', 'Simulated failure isolates ' + imp.isolated.length + ' device' + (imp.isolated.length > 1 ? 's' : '') + ': ' + imp.isolated.map(function (id) { return nm[id].name; }).slice(0, 6).join(', ') + (imp.isolated.length > 6 ? '…' : '') + '.', { node: imp.isolated[0] });
      else add('ok', 'Simulated failure: every device still has a path. The design survives it.');
    }
    if (!issues.some(function (i) { return i.sev === 'fail' || i.sev === 'warn'; })) add('ok', 'No errors or warnings.');
    return issues;
  }

  /* Devices cut off from the largest surviving group by the simulated failures. */
  function failureImpact(p) {
    var g = adjacency(p, { failures: true });
    var before = components(adjacency(p).adj);
    var mainBefore = {};
    (before[0] || []).forEach(function (id) { mainBefore[id] = true; });
    var after = components(g.adj, g.down);
    var mainAfter = {};
    (after[0] || []).forEach(function (id) { mainAfter[id] = true; });
    var isolated = p.nodes.filter(function (n) { return mainBefore[n.id] && !mainAfter[n.id] && !g.down[n.id]; }).map(function (n) { return n.id; });
    return { isolated: isolated, down: Object.keys(g.down) };
  }

  /* ---------- bill of materials ---------- */
  function bom(p) {
    var dev = {}, opt = {}, circ = {}, fiber = { SMF: 0, MMF: 0 }, copper = 0, conns = 0, splices = 0, nm = nodeMap(p);
    p.nodes.forEach(function (n) {
      var k = n.type + '|' + (n.model || '');
      dev[k] = dev[k] || { type: TYPES[n.type].label, model: n.model || '', qty: 0 };
      dev[k].qty++;
    });
    p.links.forEach(function (l) {
      var o = optic(l), km = num(l.km, 0);
      if (o.kind === 'fiber') {
        var label = o.label + (l.lambda ? ' — ' + l.lambda + (o.band === 'cwdm' ? ' nm' : '') : '');
        var ends = [nm[l.a], nm[l.b]].filter(function (n) { return n && !TYPES[n.type].passive; }).length;
        if (ends) { opt[label] = (opt[label] || 0) + ends; }
      }
      if (o.kind === 'fiber' || o.kind === 'oms' || o.kind === 'patch') {
        fiber[o.medium] = (fiber[o.medium] || 0) + km;
        conns += Math.round(num(l.conn, 2));
        splices += spliceCount(l, p.settings);
      }
      if (o.kind === 'cu') copper += km;
      if (o.kind === 'circuit' || o.kind === 'radio') { var ck = o.label + ' ' + fmtRate(linkRate(l)); circ[ck] = (circ[ck] || 0) + 1; }
    });
    return {
      devices: Object.keys(dev).map(function (k) { return dev[k]; }).sort(function (a, b) { return a.type.localeCompare(b.type) || a.model.localeCompare(b.model); }),
      optics: Object.keys(opt).sort().map(function (k) { return { label: k, qty: opt[k] }; }),
      circuits: Object.keys(circ).sort().map(function (k) { return { label: k, qty: circ[k] }; }),
      fiber: { SMF: r2(fiber.SMF), MMF: r2(fiber.MMF) }, copper: r2(copper), connectors: conns, splices: splices
    };
  }

  /* ---------- import from network-map JSON ----------
     Accepts {title, nodes:[{id,type,name,x,y,lat,lng,location,ip,group,provenance,notes}],
     links:[{id,from,to,name,capacity,medium,notes}], diagramPages:[{placements:[{id,x,y}]}]}
     and returns a NetcomX-shaped object (still to be sanitised by the app). */
  function isNetworkMap(o) {
    return !!(o && Array.isArray(o.nodes) && Array.isArray(o.links) && o.links.length && o.links[0] && 'from' in o.links[0] && 'to' in o.links[0]);
  }
  var MAP_TYPES = { router: 'edge', edge: 'l2sw', dwdm: 'roadm', cwdm: 'cwdm', cls: 'cls', core: 'core', firewall: 'fw', switch: 'l3sw', microwave: 'mw', server: 'srv' };
  function parseRate(s) {
    var m = /([\d.]+)\s*([kmgt])?bps/i.exec(String(s || ''));
    if (!m) return '';
    var f = { k: 1e-6, m: 1e-3, g: 1, t: 1000 }[(m[2] || 'g').toLowerCase()];
    return String(r2(parseFloat(m[1]) * f * 1000) / 1000);
  }
  function jsonNotes(s) {
    if (typeof s !== 'string' || s.charAt(0) !== '{') return { text: s ? String(s) : '' };
    try { return JSON.parse(s) || {}; } catch (e) { return { text: s }; }
  }
  /* Map projection for the geographic layout: equirectangular around the sites' mean latitude.
     x = x0 + (lng - lng0) * k * cos(lat0), y = y0 - (lat - lat0) * k (k in px per degree).
     The scale gives the central 90% of the sites about sqrt(n) devices of room across, and more where sites are
     close together (see below), capped at 20000 px per degree (about 180 px per km). */
  function mapProjection(nodes, opts) {
    opts = opts || {};
    var g = nodes.filter(function (n) { return n.lat != null && n.lng != null && isFinite(n.lat) && isFinite(n.lng); });
    if (!g.length) return null;
    function pct(a, q) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))]; }
    var lats = g.map(function (n) { return +n.lat; }), lngs = g.map(function (n) { return +n.lng; });
    var lat0 = (pct(lats, 0.05) + pct(lats, 0.95)) / 2, lng0 = (pct(lngs, 0.05) + pct(lngs, 0.95)) / 2, cs = Math.cos(lat0 * Math.PI / 180);
    var span = Math.max((pct(lngs, 0.95) - pct(lngs, 0.05)) * cs, pct(lats, 0.95) - pct(lats, 0.05), 0.05);
    var k = Math.sqrt(g.length) * (opts.edge || 210) * 7 / span;
    // Crowded towns need a larger scale, or Arrange has to push their icons tens of km away to make room.
    // Give the typical distinct site about one labelled icon (ROOM px) of space to its nearest neighbour.
    var ROOM = 170, uniq = {}, pts = [];
    g.forEach(function (n) { var key = Math.round(n.lat * 1000) + ',' + Math.round(n.lng * 1000); if (!uniq[key]) { uniq[key] = 1; pts.push([+n.lng * cs, +n.lat]); } });
    if (pts.length >= 3) {
      var nn = pts.map(function (a) {
        var m = Infinity;
        for (var i = 0; i < pts.length; i++) { var b = pts[i]; if (b !== a) { var dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (dd < m) m = dd; } }
        return m;
      });
      k = Math.max(k, ROOM / Math.max(pct(nn, 0.5), 0.002));
    }
    k = Math.max(300, Math.min(20000, k));
    var c = opts.origin || { x: 0, y: 0 };
    return { lng0: +lng0.toFixed(5), lat0: +lat0.toFixed(5), k: Math.round(k), x0: Math.round(c.x), y0: Math.round(c.y) };
  }
  function project(proj, lat, lng) {
    return { x: proj.x0 + (lng - proj.lng0) * proj.k * Math.cos(proj.lat0 * Math.PI / 180), y: proj.y0 - (lat - proj.lat0) * proj.k };
  }

  /* ---------------- automatic layout ----------------
     autoLayout(nodes, links, opts) returns { id: {x, y} } for the nodes it moves.
     opts.mode: 'tidy'   force-directed from the current positions (keeps the overall shape),
                'geo'    starts from lat/lng so the drawing follows the map, then untangles it.
     opts.move: optional list of ids to move; the other nodes stay put but still push.
     Each device is treated as a box the size of its icon and labels, so names do not collide,
     and devices are nudged off links that pass through them. */
  function autoLayout(nodes, links, opts) {
    opts = opts || {};
    if (opts.mode === 'tree') return treeLayout(nodes, links, opts);
    var proj = null, mode = opts.mode || 'tidy', L = opts.edge || 210, snap = opts.snap !== false;
    var N = nodes.length; if (!N) return {};
    var idx = {}, P = nodes.map(function (n, i) {
      idx[n.id] = i;
      var label = Math.max(String(n.name || '').length * 7.4, String(n.sub || '').length * 6.2);
      return { id: n.id, x: +n.x || 0, y: +n.y || 0, hw: Math.max(44, Math.min(170, label / 2 + 10)), lat: n.lat, lng: n.lng, fixed: false, ax: 0, ay: 0 };
    });
    if (opts.move) { var mv = {}; opts.move.forEach(function (id) { mv[id] = 1; }); P.forEach(function (p) { p.fixed = !mv[p.id]; }); }
    var E = [], seen = {};
    links.forEach(function (l) {
      var a = idx[l.a], b = idx[l.b];
      if (a == null || b == null || a === b) return;
      var k = a < b ? a + ':' + b : b + ':' + a;
      if (seen[k]) return; seen[k] = 1; E.push([a, b]);
    });
    var deg = P.map(function () { return 0; }); E.forEach(function (e) { deg[e[0]]++; deg[e[1]]++; });
    var HH = 52; // half height of icon plus two label lines

    function median(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }
    function centroid(list) { var x = 0, y = 0; list.forEach(function (p) { x += p.x; y += p.y; }); return { x: x / list.length, y: y / list.length }; }
    var movers = P.filter(function (p) { return !p.fixed; });
    if (!movers.length) return {};
    var c0 = centroid(movers);

    // starting positions
    if (mode === 'map') {
      proj = opts.proj || mapProjection(movers, { edge: L, origin: c0 });
      movers.forEach(function (p) { if (p.lat != null && p.lng != null && isFinite(p.lat) && isFinite(p.lng)) { var q = project(proj, +p.lat, +p.lng); p.x = q.x; p.y = q.y; p.geo = true; } });
      for (var pm = 0; pm < 4; pm++) movers.forEach(function (p, i) {
        if (p.geo) return;
        var nb = []; E.forEach(function (e) { var o = e[0] === idx[p.id] ? e[1] : e[1] === idx[p.id] ? e[0] : -1; if (o >= 0 && (P[o].geo || P[o].fixed)) nb.push(P[o]); });
        if (nb.length) { var c = centroid(nb); p.x = c.x + 60 * Math.cos(i); p.y = c.y + 60 * Math.sin(i); p.geo = true; }
      });
    }
    if (mode === 'geo') {
      var geo = movers.filter(function (p) { return isFinite(p.lat) && isFinite(p.lng) && p.lat !== null && p.lng !== null; });
      if (geo.length) {
        var lat0 = geo.reduce(function (s, p) { return s + p.lat; }, 0) / geo.length, cs = Math.cos(lat0 * Math.PI / 180);
        geo.forEach(function (p) { p.x = p.lng * cs; p.y = -p.lat; p.geo = true; });
        // scale the central 90% of sites to a drawing about sqrt(n) devices across; compress outliers (remote sites)
        function pct(a, q) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))]; }
        var xs = geo.map(function (p) { return p.x; }), ys = geo.map(function (p) { return p.y; });
        var x5 = pct(xs, 0.05), x95 = pct(xs, 0.95), y5 = pct(ys, 0.05), y95 = pct(ys, 0.95);
        var span = Math.max(x95 - x5, y95 - y5) || 1, gs = Math.sqrt(geo.length) * L * 1.7 / span;
        var mx = (x5 + x95) / 2, my = (y5 + y95) / 2, hx = (x95 - x5) / 2 * gs, hy = (y95 - y5) / 2 * gs;
        var squash = function (v, h) { var a = Math.abs(v); return a <= h ? v : Math.sign(v) * (h + L * 2 * Math.log1p((a - h) / (L * 2))); };
        geo.forEach(function (p) { p.x = c0.x + squash((p.x - mx) * gs, hx); p.y = c0.y + squash((p.y - my) * gs, hy); });
        // devices without coordinates start next to a placed neighbour
        for (var pass = 0; pass < 4; pass++) movers.forEach(function (p, i) {
          if (p.geo) return;
          var nb = []; E.forEach(function (e) { var o = e[0] === idx[p.id] ? e[1] : e[1] === idx[p.id] ? e[0] : -1; if (o >= 0 && (P[o].geo || P[o].fixed)) nb.push(P[o]); });
          if (nb.length) { var c = centroid(nb); p.x = c.x + L * 0.5 * Math.cos(i); p.y = c.y + L * 0.5 * Math.sin(i); p.geo = true; }
        });
      }
    } else if (mode === 'tidy') {
      // stretch a cramped drawing so the springs start near their natural length
      var ml = median(E.filter(function (e) { return !P[e[0]].fixed || !P[e[1]].fixed; }).map(function (e) { return Math.hypot(P[e[0]].x - P[e[1]].x, P[e[0]].y - P[e[1]].y); }));
      if (ml && ml < L) movers.forEach(function (p) { p.x = c0.x + (p.x - c0.x) * L / ml; p.y = c0.y + (p.y - c0.y) * L / ml; });
    }
    // break exact ties deterministically
    var tie = {}; movers.forEach(function (p, i) { var k = Math.round(p.x) + ',' + Math.round(p.y); if (tie[k]) { p.x += 13 * Math.cos(i * 2.4) * (1 + (i % 7)); p.y += 13 * Math.sin(i * 2.4) * (1 + (i % 7)); } tie[k] = 1; });
    P.forEach(function (p) { p.ax = p.x; p.ay = p.y; });

    // spatial hash for near-neighbour queries
    function grid(cell) {
      var g = {};
      P.forEach(function (p, i) { var k = Math.floor(p.x / cell) + ',' + Math.floor(p.y / cell); (g[k] || (g[k] = [])).push(i); });
      return function (p, fn) {
        var cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell);
        for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) { var b = g[(cx + dx) + ',' + (cy + dy)]; if (b) for (var j = 0; j < b.length; j++) fn(b[j]); }
      };
    }

    if (mode !== 'map') {
      var iters = opts.iterations || 320, R = L * 2.2, anchor0 = mode === 'geo' ? 0.02 : 0.012;
      var temp = L * 0.6;
      for (var it = 0; it < iters; it++) {
        var fx = new Float64Array(N), fy = new Float64Array(N), near = grid(R);
        for (var i = 0; i < N; i++) {
          var p = P[i];
          near(p, function (j) {
            if (j <= i) return;
            var q = P[j], dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
            if (d2 > R * R) return;
            if (d2 < 1) { dx = Math.cos(i + j); dy = Math.sin(i + j); d2 = 1; }
            var d = Math.sqrt(d2), w = (p.hw + q.hw) / 90;  // wide labels push harder
            var f = L * L * w / d * (1 - d / R);
            fx[i] += dx / d * f; fy[i] += dy / d * f; fx[j] -= dx / d * f; fy[j] -= dy / d * f;
          });
        }
        E.forEach(function (e) {
          var a = P[e[0]], b = P[e[1]], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          var len = L * (1 + 0.12 * Math.min(6, Math.max(deg[e[0]], deg[e[1]]) - 1)); // give hubs room
          var f = (d - len) * d / len;
          fx[e[0]] += dx / d * f; fy[e[0]] += dy / d * f; fx[e[1]] -= dx / d * f; fy[e[1]] -= dy / d * f;
        });
        for (i = 0; i < N; i++) {
          p = P[i]; if (p.fixed) continue;
          var anchor = anchor0 * (1 - it / iters * 0.8);
          fx[i] += (p.ax - p.x) * anchor * L * 0.1; fy[i] += (p.ay - p.y) * anchor * L * 0.1;
          var m = Math.sqrt(fx[i] * fx[i] + fy[i] * fy[i]);
          if (m > 0) { var s = Math.min(m, temp) / m; p.x += fx[i] * s; p.y += fy[i] * s; }
        }
        temp = Math.max(2, temp * 0.985);
      }
    }

    // remove overlaps between device boxes (icon + labels), then push devices off links that cross them
    var GAP = snap ? 26 : 18;  // room for rounding to the 20 px grid
    var PASSES = mode === 'map' ? 800 : 260, landPull = mode === 'map' && typeof opts.land === 'function' && proj;
    var csm = landPull ? Math.cos(proj.lat0 * Math.PI / 180) : 1;
    for (var r = 0; r < PASSES; r++) {
      var moved = 0, near2 = grid(360);
      // map: devices pushed into the sea are pulled back towards their real location (others then spread inland)
      if (landPull && r < PASSES - 300) movers.forEach(function (p) {
        if (!p.geo) return;
        var lng = proj.lng0 + (p.x - proj.x0) / (proj.k * csm), lat = proj.lat0 - (p.y - proj.y0) / proj.k;
        if (Math.hypot(p.x - p.ax, p.y - p.ay) > 30 && !opts.land(lng, lat)) { p.x += (p.ax - p.x) * 0.3; p.y += (p.ay - p.y) * 0.3; moved++; }
      });
      for (var i2 = 0; i2 < N; i2++) {
        var a = P[i2];
        near2(a, function (j) {
          if (j <= i2) return;
          var b = P[j], ox = a.hw + b.hw + GAP - Math.abs(a.x - b.x), oy = 2 * HH + GAP - Math.abs(a.y - b.y);
          if (ox <= 0 || oy <= 0) return;
          var sa = a.fixed ? 0 : b.fixed ? 1 : 0.5, sb = 1 - sa; if (a.fixed && b.fixed) return;
          if (ox < oy * 1.6) { var sx = a.x < b.x || (a.x === b.x && i2 < j) ? -1 : 1; a.x += sx * ox * sa; b.x -= sx * ox * sb; }
          else { var sy = a.y < b.y || (a.y === b.y && i2 < j) ? -1 : 1; a.y += sy * oy * sa; b.y -= sy * oy * sb; }
          moved++;
        });
      }
      if (mode !== 'map' && r < 140 && (r % 4 === 3 || !moved)) {
        E.forEach(function (e) {
          var A = P[e[0]], B = P[e[1]], dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy; if (l2 < 1) return;
          var minx = Math.min(A.x, B.x) - 180, maxx = Math.max(A.x, B.x) + 180, miny = Math.min(A.y, B.y) - 70, maxy = Math.max(A.y, B.y) + 70;
          for (var k = 0; k < N; k++) {
            if (k === e[0] || k === e[1]) continue;
            var c = P[k]; if (c.fixed || c.x < minx || c.x > maxx || c.y < miny || c.y > maxy) continue;
            var t = ((c.x - A.x) * dx + (c.y - A.y) * dy) / l2; if (t <= 0.02 || t >= 0.98) continue;
            var px = A.x + t * dx, py = A.y + t * dy, ex = c.x - px, ey = c.y - py, dist = Math.sqrt(ex * ex + ey * ey);
            var ll = Math.sqrt(l2), nx = -dy / ll, ny = dx / ll;
            var reach = Math.abs(nx) * c.hw + Math.abs(ny) * 34 + 10;  // icon half-height 34 (labels may sit on a line)
            if (dist >= reach) continue;
            var side = (ex * nx + ey * ny) >= 0 ? 1 : -1;
            c.x += nx * side * (reach - dist); c.y += ny * side * (reach - dist); moved++;
          }
        });
      }
      if (!moved) break;
    }

    var out = {}, c1 = centroid(movers), sx0 = c0.x - c1.x, sy0 = c0.y - c1.y;
    if (movers.length < N || mode === 'map') { sx0 = 0; sy0 = 0; }
    movers.forEach(function (p) {
      var x = p.x + sx0, y = p.y + sy0;
      out[p.id] = snap ? { x: Math.round(x / 20) * 20, y: Math.round(y / 20) * 20 } : { x: Math.round(x), y: Math.round(y) };
    });
    return out;
  }

  /* Tree layout in map order (a mind-map): the centre device in the middle, branches to the left and right,
     each level in its own column and children stacked under one another. West branches go left and east
     branches go right, and branches are ordered north to south, from the devices' lat/lng.
     opts.root: id of the centre device (default: the most central device of the largest network).
     Links that are not part of the tree stay as they are. Returns { id: {x, y} }. */
  function treeLayout(nodes, links, opts) {
    opts = opts || {};
    var ROW = opts.row || 100, GAP = opts.gap || 80, snap = opts.snap !== false;
    var move = null; if (opts.move) { move = {}; opts.move.forEach(function (id) { move[id] = 1; }); }
    var V = nodes.filter(function (n) { return !move || move[n.id]; });
    if (!V.length) return {};
    var by = {}, adj = {};
    V.forEach(function (n) {
      var label = Math.max(String(n.name || '').length * 7.4, String(n.sub || '').length * 6.2);
      by[n.id] = { id: n.id, x: +n.x || 0, y: +n.y || 0, hw: Math.max(44, Math.min(170, label / 2 + 10)),
        lat: n.lat != null && isFinite(n.lat) ? +n.lat : null, lng: n.lng != null && isFinite(n.lng) ? +n.lng : null };
      adj[n.id] = [];
    });
    links.forEach(function (l) { if (by[l.a] && by[l.b] && l.a !== l.b && adj[l.a].indexOf(l.b) < 0) { adj[l.a].push(l.b); adj[l.b].push(l.a); } });
    function bfs(src) {
      var dist = {}, q = [src]; dist[src] = 0;
      for (var i = 0; i < q.length; i++) adj[q[i]].forEach(function (w) { if (dist[w] == null) { dist[w] = dist[q[i]] + 1; q.push(w); } });
      return { order: q, dist: dist };
    }
    // connected components, largest first
    var seen = {}, comps = [];
    V.forEach(function (n) { if (seen[n.id]) return; var c = bfs(n.id).order; c.forEach(function (id) { seen[id] = 1; }); comps.push(c); });
    comps.sort(function (a, b) { return b.length - a.length; });
    // centre of a component: the device with the smallest worst-case hop count (ties: more links)
    function centre(c) {
      if (opts.root && c.indexOf(opts.root) >= 0) return opts.root;
      var cand = c.length > 400 ? c.filter(function (id) { return adj[id].length > 1; }) : c;
      if (!cand.length) cand = c;
      var best = null, bestE = Infinity;
      cand.forEach(function (id) {
        var d = bfs(id).dist, e = 0; for (var k in d) if (d[k] > e) e = d[k];
        if (e < bestE || (e === bestE && adj[id].length > adj[best].length)) { bestE = e; best = id; }
      });
      return best;
    }
    var out = {}, cursorY = null, ox = null;
    comps.forEach(function (c, ci) {
      var root = centre(c), r = by[root];
      if (ox == null) { ox = r.x; cursorY = r.y; }
      // spanning tree by breadth-first search; children inherit coordinates when they have none
      var kids = {}, depth = {}, q = [root]; depth[root] = 0; kids[root] = [];
      for (var i = 0; i < q.length; i++) {
        var u = q[i];
        adj[u].forEach(function (w) { if (depth[w] == null) { depth[w] = depth[u] + 1; kids[w] = []; kids[u].push(w); q.push(w); } });
      }
      for (i = 1; i < q.length; i++) { var nd = by[q[i]]; if (nd.lat == null || nd.lng == null) { var par = null; for (var k in kids) if (kids[k].indexOf(q[i]) >= 0) { par = by[k]; break; } if (par) { nd.lat = par.lat; nd.lng = par.lng; } } }
      // subtree size and mean position (from the leaves up)
      var leaves = {}, sLat = {}, sLng = {}, nGeo = {};
      for (i = q.length - 1; i >= 0; i--) {
        u = q[i]; var b = by[u];
        leaves[u] = kids[u].length ? 0 : 1; sLat[u] = b.lat != null ? b.lat : 0; sLng[u] = b.lng != null ? b.lng : 0; nGeo[u] = b.lat != null && b.lng != null ? 1 : 0;
        if (!nGeo[u]) { sLat[u] = 0; sLng[u] = 0; }
        kids[u].forEach(function (w) { leaves[u] += leaves[w]; sLat[u] += sLat[w]; sLng[u] += sLng[w]; nGeo[u] += nGeo[w]; });
      }
      function mLat(u) { return nGeo[u] ? sLat[u] / nGeo[u] : 0; }
      function mLng(u) { return nGeo[u] ? sLng[u] / nGeo[u] : 0; }
      // north at the top
      Object.keys(kids).forEach(function (u) { kids[u].sort(function (a, b) { return mLat(b) - mLat(a) || leaves[b] - leaves[a]; }); });
      // root branches: west of the centre go left, east go right; if one side carries over 70% of the leaves,
      // the branches closest to the centre's longitude move across
      var rLng = r.lng != null ? r.lng : mLng(root), total = 0, left = [], right = [], sumL = 0;
      kids[root].forEach(function (u) { total += leaves[u]; if (mLng(u) < rLng || (mLng(u) === rLng && sumL * 2 < total)) { left.push(u); sumL += leaves[u]; } else right.push(u); });
      var byDist = function (a, b) { return Math.abs(mLng(a) - rLng) - Math.abs(mLng(b) - rLng); };
      while (kids[root].length > 1 && (sumL > total * 0.7 || sumL < total * 0.3)) {
        var from = sumL > total * 0.7 ? left : right, to = from === left ? right : left;
        if (from.length < 2 && to.length) break;
        from.sort(byDist); var mvd = from.shift(); to.push(mvd); sumL += from === left ? -leaves[mvd] : leaves[mvd];
        if (!from.length) break;
      }
      left.sort(function (a, b) { return mLat(b) - mLat(a); }); right.sort(function (a, b) { return mLat(b) - mLat(a); });
      // column widths per depth on each side, from the widest label in the column
      function columns(list) {
        var w = [];
        (function walk(arr, d) { arr.forEach(function (u) { w[d] = Math.max(w[d] || 0, by[u].hw * 2); walk(kids[u], d + 1); }); })(list, 1);
        var xs = [0], prev = r.hw * 2;
        for (var d = 1; d < w.length; d++) { xs[d] = xs[d - 1] + prev / 2 + GAP + w[d] / 2; prev = w[d]; }
        return xs;
      }
      var pos = {};
      // contour packing (tidy tree): each branch slides up as far as its own columns allow,
      // so a shallow branch and a deep branch can share rows
      function stack(parts) {
        var acc = null;
        parts.forEach(function (s) {
          if (!acc) { acc = s; return; }
          var shift = -Infinity;
          for (var k in s.top) if (acc.bot[k] != null) shift = Math.max(shift, acc.bot[k] - s.top[k] + ROW);
          if (shift === -Infinity) { var b0 = -Infinity, t0 = Infinity; for (k in acc.bot) b0 = Math.max(b0, acc.bot[k]); for (k in s.top) t0 = Math.min(t0, s.top[k]); shift = b0 - t0 + ROW; }
          s.ids.forEach(function (id) { pos[id].y += shift; });
          for (k in s.top) {
            acc.top[k] = acc.top[k] == null ? s.top[k] + shift : Math.min(acc.top[k], s.top[k] + shift);
            acc.bot[k] = acc.bot[k] == null ? s.bot[k] + shift : Math.max(acc.bot[k], s.bot[k] + shift);
          }
          acc.ids = acc.ids.concat(s.ids);
        });
        return acc;
      }
      function side(list, dir) {
        var xs = columns(list);
        function place(u, d) {
          if (!kids[u].length) { pos[u] = { x: dir * xs[d], y: 0 }; var t1 = {}, b1 = {}; t1[d] = 0; b1[d] = 0; return { ids: [u], top: t1, bot: b1 }; }
          var acc = stack(kids[u].map(function (w) { return place(w, d + 1); }));
          var y = (pos[kids[u][0]].y + pos[kids[u][kids[u].length - 1]].y) / 2;
          pos[u] = { x: dir * xs[d], y: y }; acc.top[d] = y; acc.bot[d] = y; acc.ids.push(u);
          return acc;
        }
        var all = stack(list.map(function (u) { return place(u, 1); }));
        return { ids: all.ids, mid: (pos[list[0]].y + pos[list[list.length - 1]].y) / 2 };
      }
      function height(sd) { if (!sd) return 0; var a = Infinity, b = -Infinity; sd.ids.forEach(function (id) { a = Math.min(a, pos[id].y); b = Math.max(b, pos[id].y); }); return b - a; }
      function build() { pos = {}; var L2 = left.length ? side(left, -1) : null, R2 = right.length ? side(right, 1) : null; return { s: [L2, R2], h: [height(L2), height(R2)] }; }
      // balance the two sides by drawn height: move the branch nearest the centre's longitude across while the tree gets shorter
      var cur = build();
      for (var tries = 0; tries < 12; tries++) {
        var tall = cur.h[0] > cur.h[1] ? left : right, other = tall === left ? right : left;
        if (tall.length < 2 || Math.abs(cur.h[0] - cur.h[1]) < ROW * 3) break;
        tall.sort(byDist); var cand = tall.shift(); other.push(cand);
        left.sort(function (a, b) { return mLat(b) - mLat(a); }); right.sort(function (a, b) { return mLat(b) - mLat(a); });
        var next = build();
        if (Math.max(next.h[0], next.h[1]) < Math.max(cur.h[0], cur.h[1])) { cur = next; continue; }
        other.splice(other.indexOf(cand), 1); tall.push(cand);
        left.sort(function (a, b) { return mLat(b) - mLat(a); }); right.sort(function (a, b) { return mLat(b) - mLat(a); });
        cur = build(); break;
      }
      var sides = cur.s;
      // line both sides up on the root, then place this network below the previous one
      sides.forEach(function (sd) { if (sd) sd.ids.forEach(function (id) { pos[id].y -= sd.mid; }); });
      pos[root] = { x: 0, y: 0 };
      var minY = Infinity, maxY = -Infinity;
      Object.keys(pos).forEach(function (id) { minY = Math.min(minY, pos[id].y); maxY = Math.max(maxY, pos[id].y); });
      var top = ci === 0 ? r.y + minY : cursorY, base = top - minY;
      Object.keys(pos).forEach(function (id) { out[id] = { x: ox + pos[id].x, y: base + pos[id].y }; });
      cursorY = top + (maxY - minY) + ROW * 2.5;
    });
    Object.keys(out).forEach(function (id) {
      var p = out[id];
      out[id] = snap ? { x: Math.round(p.x / 20) * 20, y: Math.round(p.y / 20) * 20 } : { x: Math.round(p.x), y: Math.round(p.y) };
    });
    return out;
  }

  /* The network system a device belongs to, from its group text. MINDEFNet and Network Convergence (NWC) are
     recognised however they are spelled; any other group is its own system; blank means none. */
  function systemOf(group) {
    var g = String(group == null ? '' : group).trim();
    if (!g) return '';
    if (/mindef/i.test(g)) return 'MINDEFNet';
    if (/(^|[^a-z])nwc([^a-z]|$)|network[\s_-]*convergence/i.test(g)) return 'NWC';
    return g;
  }

  function fromNetworkMap(o) {
    var place = {};
    (o.diagramPages || []).some(function (pg) { (pg && pg.placements || []).forEach(function (p) { if (p && p.id != null && !place[p.id]) place[p.id] = p; }); return false; });
    var report = { types: {}, unmapped: 0, positions: 0, systems: {} };
    var nodes = o.nodes.map(function (n) {
      var srcType = String(n.type || '').trim();
      var t = MAP_TYPES[srcType.toLowerCase()];
      if (!t) { t = 'edge'; report.unmapped++; }
      report.types[srcType + ' → ' + TYPES[t].label] = (report.types[srcType + ' → ' + TYPES[t].label] || 0) + 1;
      var pl = place[n.id];
      if (pl) report.positions++;
      var nn = jsonNotes(n.notes), lat = num(n.lat, null), lng = num(n.lng, null);
      var lines = [];
      if (srcType) lines.push('Imported type: ' + srcType);
      if (nn.notes || nn.text) lines.push(String(nn.notes || nn.text));
      if (n.provenance) lines.push('Source: ' + n.provenance);
      var ip = ipToInt(String(n.ip || '').split('/')[0]) != null ? String(n.ip) : '';
      var grp = String(n.group || n.system || n.network || '').trim(), sys = systemOf(grp);
      if (sys) report.systems[sys] = (report.systems[sys] || 0) + 1;
      return { id: String(n.id), type: t, name: String(n.name || n.id), x: num(pl ? pl.x : n.x, 0), y: num(pl ? pl.y : n.y, 0),
        lat: lat, lng: lng, mgmt: ip, site: '', model: '', location: String(n.location || '').trim(), group: grp, notes: lines.join('\n') };
    });
    var links = o.links.map(function (l) {
      var nn = jsonNotes(l.notes), med = String(l.medium || '').toLowerCase(), optic = 'circuit';
      if (/submarine|subsea/.test(med)) optic = 'subsea';
      else if (/wireless|microwave|radio/.test(med)) optic = 'mw';
      var lines = [];
      if (l.name) lines.push(String(l.name));
      if (l.medium) lines.push('Imported medium: ' + l.medium + (l.capacity ? ', capacity ' + l.capacity : ''));
      ['evidence', 'routeWarning', 'notes', 'text'].forEach(function (k) { if (nn[k]) lines.push(String(nn[k])); });
      return { id: String(l.id), a: String(l.from), b: String(l.to), optic: optic, rate: parseRate(l.capacity), km: r2(Math.max(0, num(nn.distanceKm, 0))),
        conn: 2, splices: '', notes: lines.join('\n') };
    });
    return { format: 'netcomx-design', version: 1, name: String(o.title || 'Imported network'), nodes: nodes, links: links, report: report };
  }

  root.NX_ENGINE = {
    isNetworkMap: isNetworkMap, fromNetworkMap: fromNetworkMap, systemOf: systemOf, autoLayout: autoLayout, treeLayout: treeLayout, mapProjection: mapProjection, project: project, parseRate: parseRate,
    num: num, r2: r2, nodeMap: nodeMap, optic: optic, isPhysical: isPhysical, linkRate: linkRate, fmtRate: fmtRate,
    budget: budget, traceChannel: traceChannel, spanChannels: spanChannels, isPassive: isPassive, autoSplices: autoSplices, adjacency: adjacency, components: components, cutsAndBridges: cutsAndBridges,
    shortestPath: shortestPath, diversePaths: diversePaths, failureImpact: failureImpact,
    ipToInt: ipToInt, intToIp: intToIp, parseCidr: parseCidr, isL3: isL3, needsP2p: needsP2p, assignIps: assignIps, p2pAddrs: p2pAddrs,
    interfaces: interfaces, validate: validate, bom: bom
  };
})(typeof window !== 'undefined' ? window : globalThis);
