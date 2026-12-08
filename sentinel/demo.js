/* ATM Nightwatch - demo workspace generator.
 * Builds SIMULATED monitor results and security-log events so the console can be presented without live data.
 * Only used when the operator turns on "Demo workspace" (Data sources); it is always labelled DEMO in the UI
 * and never mixes with real data. Deterministic per day so numbers stay stable between reloads.
 */
(function (g) {
  'use strict';
  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  var H = 3600, D = 86400;
  // name, asset id, type, criticality, site, group, target
  var MON = [
    ['Core firewall', 'edge-fw-01', 'firewall', 'critical', 'Kuala Lumpur', 'Core', 'tcp://10.0.0.1:443'],
    ['Identity server', 'auth-srv-01', 'directory', 'critical', 'Putrajaya', 'Core', 'tcp://10.0.0.10:636'],
    ['Intranet portal', 'web-prod-01', 'web', 'high', 'Kuala Lumpur', 'Core', 'https://intranet.demo.internal/'],
    ['Records database', 'db-prod-01', 'database', 'critical', 'Putrajaya', 'Core', 'tcp://10.0.0.20:5432'],
    ['VPN concentrator', 'vpn-node-01', 'vpn', 'high', 'Kuala Lumpur', 'Core', 'tcp://10.0.0.30:443'],
    ['Northern gateway', 'gateway-01', 'network', 'high', 'Butterworth', 'Regional sites', 'tcp://10.1.0.1:443'],
    ['Naval site network', 'gateway-02', 'network', 'high', 'Lumut', 'Regional sites', 'tcp://10.2.0.1:443'],
    ['Eastern gateway', 'gateway-03', 'network', 'high', 'Kuantan', 'Regional sites', 'tcp://10.3.0.1:443'],
    ['Borneo gateway', 'gateway-04', 'network', 'high', 'Kuching', 'Regional sites', 'tcp://10.4.0.1:443'],
    ['Sabah gateway', 'gateway-05', 'network', 'medium', 'Kota Kinabalu', 'Regional sites', 'tcp://10.5.0.1:443'],
    ['Southern gateway', 'gateway-06', 'firewall', 'high', 'Johor Bahru', 'Regional sites', 'tcp://10.6.0.1:443'],
    ['Core link encryptor', 'iqn-kl-01', 'encryptor', 'critical', 'Kuala Lumpur', 'Encryption', 'tcp://10.0.0.40:443'],
    ['Borneo link encryptor', 'iqn-kch-01', 'encryptor', 'critical', 'Kuching', 'Encryption', 'tcp://10.4.0.40:443']
  ];
  var CRYPTO = ['iqn-kl-01', 'iqn-kch-01'];
  var ORIGINS = ['Frankfurt', 'Amsterdam', 'Ashburn', 'Sao Paulo', 'Hong Kong', 'Seoul', 'Mumbai', 'Johannesburg', 'Stockholm'];
  var TITLES = {
    blocked: ['Malicious connection blocked', 'Port scan blocked', 'Brute-force source blocked', 'Known-bad domain blocked'],
    auth: ['Successful authentication', 'Privileged sign-in', 'MFA challenge passed'],
    detection: ['Unusual traffic detected', 'Suspicious DNS request', 'Unexpected outbound connection'],
    health: ['Endpoint health check', 'Agent heartbeat received'],
    policy: ['Firewall policy updated', 'Access rule changed'],
    traffic: ['Network session recorded', 'VPN session established'],
    crypto: ['Encrypted tunnel established', 'Session keys renewed', 'Cryptographic self-test passed']
  };
  var ALERTS = [
    ['Suspicious outbound connection', 'critical', 'detection', 'gateway-01'],
    ['Encrypted tunnel down: peer Kuala Lumpur', 'high', 'crypto', 'iqn-kch-01'],
    ['Repeated authentication failures', 'high', 'detection', 'vpn-node-01'],
    ['Unusual network traffic', 'high', 'detection', 'web-prod-01'],
    ['Endpoint policy violation', 'medium', 'policy', 'gateway-03'],
    ['Unexpected privilege change', 'high', 'detection', 'auth-srv-01'],
    ['Unrecognised device detected', 'medium', 'detection', 'gateway-02'],
    ['DNS request anomaly', 'low', 'detection', 'edge-fw-01'],
    ['Repeated VPN sign-in attempts', 'low', 'detection', 'vpn-node-01']
  ];

  function make(nowMs) {
    var now = Math.floor(nowMs / 1000), r = rng(Math.floor(now / D));
    var monitors = [], events = [], incidents = [];
    var downSince = now - 3 * H - 20 * 60;            // Borneo gateway: ongoing outage
    var pastDown = [now - 2 * D - 5 * H, now - 2 * D - 4 * H - 20 * 60]; // Sabah gateway: resolved 40-min outage
    var slowSince = now - 45 * 60;                       // Eastern gateway: slow right now
    MON.forEach(function (m, i) {
      var id = m[1], base = { 'Kuching': 62, 'Kota Kinabalu': 70, 'Butterworth': 24, 'Lumut': 28, 'Kuantan': 30, 'Johor Bahru': 22 }[m[4]] || 8;
      function point(t) {
        if (id === 'gateway-04' && t >= downSince) return [t, 0, null];
        if (id === 'gateway-05' && t >= pastDown[0] && t < pastDown[1]) return [t, 0, null];
        if (r() < 0.002) return [t, 0, null];
        var busy = ((t / H + 8) % 24) >= 8 && ((t / H + 8) % 24) <= 18 ? 18 : 0;
        var ms = base + Math.round(r() * 30) + busy + (id === 'gateway-03' && t >= slowSince ? 3400 + Math.round(r() * 500) : 0) + (id === 'iqn-kch-01' && t >= downSince ? 3600 + Math.round(r() * 400) : 0);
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
      var last = history[history.length - 1], down = id === 'gateway-04';
      var day = history.filter(function (h) { return h[0] >= now - D; });
      monitors.push({ id: id, name: m[0], url: m[6], status: down ? 'down' : 'up', since: down ? downSince : now - 14 * D, fails: down ? 9 : 0,
        code: /^https/.test(m[6]) ? 200 : null, ms: last[2], error: down ? 'timeout' : null, checked: now, slow: !!(last[1] && last[2] > 3000),
        history: history, hourly: hourly, cert_days: /^https/.test(m[6]) ? 41 : null, type: m[2], criticality: m[3], site: m[4], group: m[5],
        uptime24: Math.round(10000 * day.filter(function (h) { return h[1]; }).length / day.length) / 100 });
    });
    function ev(t, kind, sev, title, mi, msg) { var m = MON[mi]; events.push({ t: t, kind: kind, sev: sev, title: title, id: m[1], name: m[0], url: m[6], msg: msg }); }
    ev(pastDown[0] + 600, 'down', 'warning', 'Service down', 9, 'Sabah gateway is DOWN: connection refused (failed 2 checks in a row).');
    ev(pastDown[1], 'recovered', 'ok', 'Service recovered', 9, 'Sabah gateway is back UP after 30m (74 ms).');
    ev(downSince + 600, 'down', 'critical', 'Service down', 8, 'Borneo gateway is DOWN: timeout (failed 2 checks in a row).');
    ev(slowSince, 'slow', 'warning', 'Slow response', 7, 'Eastern gateway responded in 3,520 ms (slow).');
    incidents.push({ id: 'gateway-04', name: 'Borneo gateway', start: downSince + 600, end: null, error: 'timeout' });
    incidents.push({ id: 'gateway-05', name: 'Sabah gateway', start: pastDown[0] + 600, end: pastDown[1], error: 'connection refused' });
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
        if (kind === 'crypto') mm = MON.filter(function (m) { return m[1] === CRYPTO[j % 2]; })[0];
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
    return { status: status, logs: logs, name: 'Demo workspace' };
  }
  var liveSeq = 0;
  function live(nowMs) {
    var kinds = ['traffic', 'auth', 'blocked', 'health', 'detection', 'policy', 'crypto'], k = kinds[liveSeq % kinds.length], m = MON[(liveSeq * 5) % MON.length];
    if (k === 'crypto') m = MON[MON.length - 2];
    liveSeq++;
    return { id: 'DEMO-L' + nowMs, t: nowMs, title: TITLES[k][liveSeq % TITLES[k].length], asset: m[1], type: k, severity: k === 'blocked' ? 'high' : k === 'detection' ? 'medium' : 'info',
      alert: false, city: m[4], origin: k === 'blocked' ? ORIGINS[liveSeq % ORIGINS.length] : '', count: k === 'blocked' ? 12 : 40 };
  }
  g.SentinelDemo = { make: make, live: live };
})(window);
