/* ATM Nightwatch - demo workspace generator.
 * Builds SIMULATED monitor results and security-log events so the console can be presented without live data.
 * Only used when the operator turns on "Demo workspace" (Data sources); it is always labelled DEMO in the UI
 * and never mixes with real data. Deterministic per day so numbers stay stable between reloads.
 */
(function (g) {
  'use strict';
  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  var H = 3600, D = 86400;
  // POC topology: two agent sites feed one SOC server. name, asset id, type, criticality, site, group, target
  var LMT = 'Pangkalan TLDM Lumut', KMT = 'Kem Muara Tuang', SOCS = 'Kuala Lumpur';
  var MON = [
    ['Lumut log agent', 'agent-lmt-01', 'server', 'high', LMT, 'Agents', 'tcp://10.20.0.10:5514'],
    ['Lumut link encryptor', 'iqn-lmt-01', 'encryptor', 'critical', LMT, 'Encryption', 'tcp://10.20.0.40:443'],
    ['Lumut firewall', 'fw-lmt-01', 'firewall', 'critical', LMT, 'Agents', 'tcp://10.20.0.1:443'],
    ['Lumut core switch', 'sw-lmt-01', 'network', 'high', LMT, 'Agents', 'tcp://10.20.0.2:22'],
    ['Muara Tuang log agent', 'agent-kmt-01', 'server', 'high', KMT, 'Agents', 'tcp://10.30.0.10:5514'],
    ['Muara Tuang link encryptor', 'iqn-kmt-01', 'encryptor', 'critical', KMT, 'Encryption', 'tcp://10.30.0.40:443'],
    ['Muara Tuang firewall', 'fw-kmt-01', 'firewall', 'critical', KMT, 'Agents', 'tcp://10.30.0.1:443'],
    ['Muara Tuang mobile gateway', 'iqc-kmt-01', 'mobile', 'medium', KMT, 'Agents', 'tcp://10.30.0.50:443'],
    ['SOC server (Nightwatch)', 'soc-srv-01', 'server', 'critical', SOCS, 'SOC', 'https://soc.demo.internal/'],
    ['SOC link encryptor', 'iqn-soc-01', 'encryptor', 'critical', SOCS, 'Encryption', 'tcp://10.10.0.40:443'],
    ['Asperiq central management', 'iq-cms-01', 'management', 'critical', SOCS, 'SOC', 'tcp://10.10.0.20:443'],
    ['Mail relay', 'mail-soc-01', 'mail', 'medium', SOCS, 'SOC', 'tcp://10.10.0.25:25']
  ];
  var CRYPTO = ['iqn-lmt-01', 'iqn-kmt-01', 'iqn-soc-01'];
  // private network: blocked sources are internal addresses, never foreign cities
  var ORIGINS = ['172.16.40.77', '10.20.9.14', '10.30.12.201', '192.168.88.5', '10.20.4.66', '172.16.3.19'];
  var TITLES = {
    blocked: ['Unauthorised connection blocked', 'Port scan blocked', 'Brute-force source blocked', 'Rogue device blocked'],
    auth: ['Successful authentication', 'Privileged sign-in', 'Operator card login'],
    detection: ['Unusual traffic detected', 'Suspicious DNS request', 'Unexpected outbound connection'],
    health: ['Agent heartbeat received', 'Endpoint health check'],
    policy: ['Firewall policy updated', 'Access rule changed'],
    traffic: ['Network session recorded', 'Agent log batch forwarded'],
    crypto: ['Encrypted tunnel established', 'Session keys renewed', 'Cryptographic self-test passed']
  };
  var ALERTS = [
    ['Encrypted tunnel unstable: Kem Muara Tuang \u2194 SOC', 'high', 'crypto', 'iqn-kmt-01'],
    ['Repeated authentication failures', 'high', 'detection', 'agent-lmt-01'],
    ['Unrecognised device on site LAN', 'medium', 'detection', 'sw-lmt-01'],
    ['Mobile gateway not responding', 'medium', 'health', 'iqc-kmt-01'],
    ['Encryptor chassis opened (maintenance)', 'high', 'crypto', 'iqn-lmt-01'],
    ['Unexpected privilege change', 'high', 'detection', 'agent-kmt-01'],
    ['Firewall policy changed outside window', 'medium', 'policy', 'fw-kmt-01'],
    ['DNS request anomaly', 'low', 'detection', 'fw-lmt-01']
  ];
  // key and certificate lifecycle per encryptor (days): key age, rekey interval, cert days left
  var KEYS = [['iqn-lmt-01', 6, 30, 212], ['iqn-kmt-01', 27, 30, 18], ['iqn-soc-01', 12, 30, 305]];
  var TAMPER = [
    [2 * 86400 + 5 * 3600, 'iqn-lmt-01', 'Chassis opened', 'warning', 'Planned maintenance, work order WO-118. Closed after 14 min.'],
    [2 * 86400 + 5 * 3600 - 840, 'iqn-lmt-01', 'Chassis closed', 'ok', 'Seal check passed'],
    [5 * 86400 + 2 * 3600, 'iqn-kmt-01', 'Firmware integrity verified', 'ok', 'Signed image, hash matched'],
    [9 * 86400, 'iqn-soc-01', 'Power loss and restart', 'warning', 'UPS transfer; self-test passed after restart'],
    [11 * 86400 + 3 * 3600, 'iqn-kmt-01', 'Zeroise test (drill)', 'info', 'Scheduled drill; keys reloaded from CMS']
  ];

  function make(nowMs) {
    var now = Math.floor(nowMs / 1000), r = rng(Math.floor(now / D));
    var monitors = [], events = [], incidents = [];
    var downSince = now - 3 * H - 20 * 60;            // Muara Tuang mobile gateway: ongoing outage; its encryptor unstable
    var pastDown = [now - 2 * D - 5 * H, now - 2 * D - 4 * H - 20 * 60]; // Lumut core switch: resolved 40-min outage
    var slowSince = now - 45 * 60;                       // Lumut log agent: slow right now
    MON.forEach(function (m, i) {
      var id = m[1], base = { 'Pangkalan TLDM Lumut': 28, 'Kem Muara Tuang': 62 }[m[4]] || 8;
      function point(t) {
        if (id === 'iqc-kmt-01' && t >= downSince) return [t, 0, null];
        if (id === 'sw-lmt-01' && t >= pastDown[0] && t < pastDown[1]) return [t, 0, null];
        if (r() < 0.002) return [t, 0, null];
        var busy = ((t / H + 8) % 24) >= 8 && ((t / H + 8) % 24) <= 18 ? 18 : 0;
        var ms = base + Math.round(r() * 30) + busy + (id === 'agent-lmt-01' && t >= slowSince ? 3400 + Math.round(r() * 500) : 0) + (id === 'iqn-kmt-01' && t >= downSince ? 3600 + Math.round(r() * 400) : 0);
        return [t, 1, ms];
      }
      var history = [];
      for (var t = now - D + 300; t <= now; t += 300) history.push(point(t - (t % 300)));
      var hourly = [];
      for (var hb = now - now % H - 14 * D; hb <= now; hb += H) {
        var n = 0, f = 0, s = 0, c = 0;
        for (var k = 0; k < 12; k++) { var tt = hb + k * 300; if (tt > now) break; var p = point(tt); n++; if (!p[1]) f++; else { s += p[2]; c++; } }
        if (n) hourly.push([hb, n, f, s, c]);
      }
      var last = history[history.length - 1], down = id === 'iqc-kmt-01';
      var day = history.filter(function (h) { return h[0] >= now - D; });
      monitors.push({ id: id, name: m[0], url: m[6], status: down ? 'down' : 'up', since: down ? downSince : now - 14 * D, fails: down ? 9 : 0,
        code: /^https/.test(m[6]) ? 200 : null, ms: last[2], error: down ? 'timeout' : null, checked: now, slow: !!(last[1] && last[2] > 3000),
        history: history, hourly: hourly, cert_days: /^https/.test(m[6]) ? 41 : null, type: m[2], criticality: m[3], site: m[4] === SOCS ? { name: SOCS, code: 'SOC' } : m[4], group: m[5],
        uptime24: Math.round(10000 * day.filter(function (h) { return h[1]; }).length / day.length) / 100 });
    });
    function ev(t, kind, sev, title, mi, msg) { var m = MON[mi]; events.push({ t: t, kind: kind, sev: sev, title: title, id: m[1], name: m[0], url: m[6], msg: msg }); }
    ev(pastDown[0] + 600, 'down', 'warning', 'Service down', 3, 'Lumut core switch is DOWN: connection refused (failed 2 checks in a row).');
    ev(pastDown[1], 'recovered', 'ok', 'Service recovered', 3, 'Lumut core switch is back UP after 30m (31 ms).');
    ev(downSince + 600, 'down', 'critical', 'Service down', 7, 'Muara Tuang mobile gateway is DOWN: timeout (failed 2 checks in a row).');
    ev(slowSince, 'slow', 'warning', 'Slow response', 0, 'Lumut log agent responded in 3,520 ms (slow).');
    incidents.push({ id: 'iqc-kmt-01', name: 'Muara Tuang mobile gateway', start: downSince + 600, end: null, error: 'timeout' });
    incidents.push({ id: 'sw-lmt-01', name: 'Lumut core switch', start: pastDown[0] + 600, end: pastDown[1], error: 'connection refused' });
    var status = { version: 1, demo: true, generated: now, interval_min: 5, monitors: monitors, incidents: incidents, pending_alerts: [], email: 'ok',
      events: events, source: { kind: 'demo', host: 'Demo workspace (simulated)', email: true, siem: true } };

    // security-log events (what a firewall / IdS / auth log export would contain)
    var logs = [], seq = 0, kinds = Object.keys(TITLES);
    for (var d = 13; d >= 0; d--) {
      var perDay = 70 + Math.round(r() * 20);
      for (var j = 0; j < perDay; j++) {
        var at = now - d * D - Math.round(r() * D);
        if (at > now) continue;
        var kind = kinds[Math.floor(r() * kinds.length)], mi = Math.floor(r() * MON.length), mm = MON[mi];
        if (kind === 'crypto') mm = MON.filter(function (m) { return m[1] === CRYPTO[j % 3]; })[0];
        var sev = kind === 'blocked' ? 'high' : kind === 'detection' ? 'medium' : 'info';
        logs.push({ id: 'DEMO-' + (++seq), t: at * 1000, title: TITLES[kind][Math.floor(r() * TITLES[kind].length)], asset: mm[1], type: kind, severity: sev, alert: false,
          city: mm[4], origin: kind === 'blocked' ? ORIGINS[Math.floor(r() * ORIGINS.length)] : '', count: kind === 'blocked' ? 8 + Math.round(r() * 60) : 20 + Math.round(r() * 700) });
      }
    }
    ALERTS.forEach(function (a, k) {
      var at = now - (k < 4 ? (1 + k * 1.3) * H : (6 + k * 2.1) * H);
      var mi = MON.map(function (m) { return m[1]; }).indexOf(a[3]);
      logs.push({ id: 'DEMO-A' + k, t: Math.round(at * 1000), title: a[0], asset: a[3], type: a[2], severity: a[1], alert: true, resolved: k >= 3,
        city: MON[mi][4], origin: '', count: 1 });
    });
    logs.sort(function (a, b) { return b.t - a.t; });
    var crypto = {
      keys: KEYS.map(function (k) { return { id: k[0], keyAge: k[1], rekeyDays: k[2], lastRekey: (now - k[1] * D) * 1000, nextRekey: (now + (k[2] - k[1]) * D) * 1000, certDays: k[3], algo: 'AES-256-GCM', kx: 'ECDH P-384' }; }),
      tamper: TAMPER.map(function (x) { return { t: (now - x[0]) * 1000, id: x[1], title: x[2], level: x[3], note: x[4] }; }),
      tunnels: [['iqn-lmt-01', 'iqn-soc-01'], ['iqn-kmt-01', 'iqn-soc-01'], ['iqn-lmt-01', 'iqn-kmt-01']]
    };
    return { status: status, logs: logs, crypto: crypto, name: 'Demo workspace' };
  }
  var liveSeq = 0;
  function live(nowMs) {
    var kinds = ['traffic', 'auth', 'blocked', 'health', 'detection', 'policy', 'crypto'], k = kinds[liveSeq % kinds.length], m = MON[(liveSeq * 5) % MON.length];
    if (k === 'crypto') m = MON[[1, 5, 9][liveSeq % 3]];
    liveSeq++;
    return { id: 'DEMO-L' + nowMs, t: nowMs, title: TITLES[k][liveSeq % TITLES[k].length], asset: m[1], type: k, severity: k === 'blocked' ? 'high' : k === 'detection' ? 'medium' : 'info',
      alert: false, city: m[4], origin: k === 'blocked' ? ORIGINS[liveSeq % ORIGINS.length] : '', count: k === 'blocked' ? 12 : 40 };
  }
  g.SentinelDemo = { make: make, live: live, sites: { a: LMT, b: KMT, soc: SOCS } };
})(window);
