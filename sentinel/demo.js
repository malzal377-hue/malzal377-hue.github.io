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


  // ---------- extended POC data for the SOC modules (cases, intel, vulnerabilities, users, network, compliance) ----------
  function extras(now, r) {
    var ms = function (secAgo) { return (now - secAgo) * 1000; };
    function hex(n) { var o = ''; for (var i = 0; i < n; i++) o += '0123456789abcdef'[Math.floor(r() * 16)]; return o; }
    var cases = [
      { id: 'C-1042', title: 'Unauthorised access attempt at Kem Muara Tuang', severity: 'high', status: 'investigating', owner: 'SOC analyst 1', site: KMT, playbook: 'access', created: ms(2 * H + 40 * 60), assets: ['fw-kmt-01', 'agent-kmt-01'], alerts: 2, done: 3,
        timeline: [[2 * H + 40 * 60, 'Case opened from alert "Repeated authentication failures"'], [2 * H + 31 * 60, 'Source 172.16.40.77 blocked at Muara Tuang firewall'], [2 * H, 'Analyst confirmed no successful login from the source'], [80 * 60, 'Requested switch-port trace from site technician']],
        evidence: ['Firewall log extract (46 blocked attempts)', 'Agent auth log 08:10–08:40', 'Switch MAC table snapshot'] },
      { id: 'C-1041', title: 'Encrypted tunnel unstable: Kem Muara Tuang \u2194 SOC', severity: 'high', status: 'contained', owner: 'SOC analyst 2', site: KMT, playbook: 'tunnel', created: ms(3 * H + 10 * 60), assets: ['iqn-kmt-01', 'iqn-soc-01'], alerts: 1, done: 4,
        timeline: [[3 * H + 10 * 60, 'Tunnel latency above 3,000 ms detected'], [2 * H + 50 * 60, 'Carrier link fault suspected; traffic stays encrypted'], [2 * H + 20 * 60, 'Rekey forced from central management, tunnel stable since']],
        evidence: ['Encryptor status export', 'Central management event log'] },
      { id: 'C-1040', title: 'Mobile gateway not responding at Muara Tuang', severity: 'medium', status: 'investigating', owner: 'Duty officer', site: KMT, playbook: 'outage', created: ms(3 * H), assets: ['iqc-kmt-01'], alerts: 1, done: 1,
        timeline: [[3 * H, 'Health check timeout (9 checks in a row)'], [2 * H, 'Site asked to check power and uplink']], evidence: ['Health check history'] },
      { id: 'C-1039', title: 'Unrecognised device on Lumut site LAN', severity: 'medium', status: 'new', owner: 'Unassigned', site: LMT, playbook: 'access', created: ms(5 * H), assets: ['sw-lmt-01'], alerts: 1, done: 0,
        timeline: [[5 * H, 'Switch reported unknown MAC on port Gi1/0/14']], evidence: [] },
      { id: 'C-1038', title: 'Encryptor chassis opened (planned maintenance)', severity: 'high', status: 'closed', owner: 'SOC analyst 1', site: LMT, playbook: 'tamper', created: ms(2 * D + 5 * H), closed: ms(2 * D + 4 * H), assets: ['iqn-lmt-01'], alerts: 1, done: 5,
        timeline: [[2 * D + 5 * H, 'Chassis-open event from encryptor'], [2 * D + 4 * H + 50 * 60, 'Matched to work order WO-118'], [2 * D + 4 * H, 'Seal check passed, case closed']], evidence: ['Work order WO-118', 'Seal photo'] },
      { id: 'C-1037', title: 'Firewall policy changed outside change window', severity: 'medium', status: 'closed', owner: 'SOC analyst 2', site: KMT, playbook: 'change', created: ms(4 * D), closed: ms(4 * D - 3 * H), assets: ['fw-kmt-01'], alerts: 1, done: 4,
        timeline: [[4 * D, 'Policy change detected 23:14'], [4 * D - 2 * H, 'Change confirmed as emergency fix by network team'], [4 * D - 3 * H, 'Retro change request filed, closed']], evidence: ['Config diff', 'Change request CR-77'] },
      { id: 'C-1036', title: 'Repeated authentication failures on Lumut log agent', severity: 'high', status: 'closed', owner: 'SOC analyst 1', site: LMT, playbook: 'access', created: ms(6 * D), closed: ms(6 * D - 5 * H), assets: ['agent-lmt-01'], alerts: 1, done: 5,
        timeline: [[6 * D, 'Alert raised'], [6 * D - 3 * H, 'Expired service password found'], [6 * D - 5 * H, 'Password rotated, closed']], evidence: ['Auth log'] }
    ];
    cases.forEach(function (c) { c.timeline = c.timeline.map(function (t) { return [ms(t[0]), t[1]]; }); });
    var iocs = [
      ['ip', '172.16.40.77', 'Internal blocklist', 'high', 3 * D, ['scanner', 'brute-force']], ['ip', '10.20.9.14', 'Internal blocklist', 'medium', 9 * D, ['unauthorised']],
      ['ip', '10.30.12.201', 'Internal blocklist', 'medium', 6 * D, ['scanner']], ['ip', '192.168.88.5', 'Site survey', 'high', 2 * D, ['rogue device']],
      ['ip', '10.20.4.66', 'Internal blocklist', 'low', 12 * D, ['misconfigured']], ['ip', '172.16.3.19', 'National CERT feed', 'medium', 20 * D, ['c2']],
      ['domain', 'update-check.example.net', 'National CERT feed', 'high', 15 * D, ['c2', 'malware']], ['domain', 'telemetry.example.org', 'Vendor advisory feed', 'medium', 30 * D, ['beacon']],
      ['domain', 'login-portal.example.com', 'National CERT feed', 'high', 7 * D, ['phishing']], ['url', 'http://198.51.100.23/fw/upd.bin', 'Vendor advisory feed', 'high', 10 * D, ['fake firmware']],
      ['hash', hex(64), 'National CERT feed', 'high', 18 * D, ['ransomware']], ['hash', hex(64), 'Vendor advisory feed', 'medium', 25 * D, ['loader']],
      ['hash', hex(64), 'Internal sandbox', 'low', 40 * D, ['adware']], ['mac', '3c:52:82:aa:19:0e', 'Site survey', 'high', 5 * H, ['rogue device']]
    ].map(function (x, i) { return { id: 'IOC-' + (300 + i), type: x[0], value: x[1], source: x[2], confidence: x[3], added: ms(x[4]), tags: x[5], active: true }; });
    var vulns = [
      ['NW-V-0131', 'Outdated SSH service on management interface', 'high', 8.1, 'sw-lmt-01', 41, 'open', 'Upgrade switch software to the current release'],
      ['NW-V-0130', 'Weak SNMP community string accepted', 'high', 7.5, 'fw-kmt-01', 12, 'open', 'Move to SNMP v3 or set a strong community'],
      ['NW-V-0129', 'Encryptor firmware one release behind', 'medium', 5.9, 'iqn-kmt-01', 26, 'open', 'Schedule firmware update with central management'],
      ['NW-V-0128', 'TLS 1.0 enabled on mobile gateway portal', 'medium', 5.3, 'iqc-kmt-01', 33, 'open', 'Disable TLS 1.0/1.1'],
      ['NW-V-0127', 'Operating system patches missing (3)', 'critical', 9.1, 'agent-kmt-01', 8, 'open', 'Apply monthly patch bundle'],
      ['NW-V-0126', 'Mail relay allows unauthenticated relay from LAN', 'medium', 6.4, 'mail-soc-01', 19, 'open', 'Restrict relay to the SOC server only'],
      ['NW-V-0125', 'Default banner reveals software version', 'low', 3.1, 'fw-lmt-01', 55, 'accepted', 'Risk accepted until next refresh'],
      ['NW-V-0124', 'Operating system patches missing (1)', 'high', 7.8, 'agent-lmt-01', 15, 'patched', 'Patched'],
      ['NW-V-0123', 'Web console session timeout too long', 'low', 2.7, 'soc-srv-01', 22, 'patched', 'Set 15-minute timeout'],
      ['NW-V-0122', 'Central management backup not encrypted', 'high', 7.2, 'iq-cms-01', 37, 'open', 'Enable encrypted backups'],
      ['NW-V-0121', 'End-of-support switch model', 'medium', 6.0, 'sw-lmt-01', 90, 'open', 'Plan hardware refresh']
    ].map(function (v) { return { id: v[0], title: v[1], severity: v[2], score: v[3], asset: v[4], found: ms(v[5] * D), age: v[5], status: v[6], fix: v[7] }; });
    var fw = { 'agent-lmt-01': ['Linux 5.15 LTS', 15, false], 'iqn-lmt-01': ['Firmware 4.3.0', 30, false], 'fw-lmt-01': ['Firewall OS 7.2', 44, false], 'sw-lmt-01': ['Switch OS 15.2', 210, true],
      'agent-kmt-01': ['Linux 5.15 LTS', 63, false], 'iqn-kmt-01': ['Firmware 4.2.1', 96, false], 'fw-kmt-01': ['Firewall OS 7.2', 51, false], 'iqc-kmt-01': ['Gateway OS 3.8', 120, false],
      'soc-srv-01': ['Linux 6.1 LTS', 9, false], 'iqn-soc-01': ['Firmware 4.3.0', 30, false], 'iq-cms-01': ['Management 2.6', 40, false], 'mail-soc-01': ['Linux 6.1 LTS', 9, false] };
    var users = [
      ['admin.soc', 'SOC administrator', SOCS, true, [0, 0, 0, 0, 0, 0, 0, 2, 5, 6, 4, 3, 2, 4, 5, 3, 2, 1, 0, 0, 0, 0, 0, 0], 0, []],
      ['op.lumut01', 'Site operator', LMT, false, [0, 0, 0, 0, 0, 0, 1, 3, 4, 3, 2, 2, 1, 3, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0], 1, []],
      ['op.kmt02', 'Site operator', KMT, false, [0, 0, 2, 3, 0, 0, 0, 2, 3, 2, 2, 1, 1, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0], 12,
        [[2 * H + 35 * 60, 'Failed logins burst', '12 failures in 9 minutes from 172.16.40.77', 35], [21 * H, 'Off-hours login', 'Logins at 02:00–03:59, outside usual 07:00–17:00', 20], [20 * H, 'New device', 'First login from workstation KMT-WS-19', 10]]],
      ['tech.vendor', 'Vendor technician', LMT, true, [0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0,
        [[2 * D + 5 * H, 'Privileged access', 'Maintenance session on Lumut encryptor (work order WO-118)', 8]]],
      ['svc.backup', 'Service account', SOCS, true, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 0, []],
      ['op.kmt05', 'Site operator', KMT, false, [0, 0, 0, 0, 0, 0, 0, 1, 3, 2, 2, 1, 0, 2, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0], 2,
        [[4 * D, 'Privilege change', 'Added to "fw-admins" group outside a change window', 25], [4 * D - 600, 'Impossible travel', 'Login at Muara Tuang 6 minutes after a login at Lumut', 30]]]
    ].map(function (u) { var sc = Math.min(100, 8 + u[6].reduce(function (t, a) { return t + a[3]; }, 0) + u[5]); return { user: u[0], role: u[1], site: u[2], privileged: u[3], hours: u[4], failed: u[5], anomalies: u[6].map(function (a) { return { t: ms(a[0]), type: a[1], detail: a[2], score: a[3] }; }), risk: sc }; });
    function series(base, jitter) { var o = []; for (var i = 0; i < 24; i++) { var hr = (new Date((now - (23 - i) * H) * 1000)).getHours(); o.push(Math.round(base * (hr >= 8 && hr <= 18 ? 1.6 : 0.6) * (0.8 + r() * jitter))); } return o; }
    var flows = {
      links: [[LMT, SOCS, series(420, 0.5)], [KMT, SOCS, series(310, 0.6)], [LMT, KMT, series(90, 0.7)]],
      protocols: [['IPsec ESP (encrypted)', 61], ['HTTPS management', 12], ['Syslog 5514', 9], ['DNS', 5], ['SSH', 4], ['SNMP 1162', 3], ['NTP', 1], ['Other', 5]],
      talkers: [['iqn-lmt-01', LMT, 9.4], ['iqn-kmt-01', KMT, 7.1], ['soc-srv-01', SOCS, 3.2], ['iq-cms-01', SOCS, 1.9], ['agent-lmt-01', LMT, 0.9], ['agent-kmt-01', KMT, 0.7], ['mail-soc-01', SOCS, 0.2]],
      blocked: [[445, 'SMB', 212], [23, 'Telnet', 98], [3389, 'RDP', 77], [22, 'SSH (from non-admin)', 41], [161, 'SNMP (wrong community)', 30], [53, 'DNS to outside resolver', 18]],
      rare: [[2 * H + 38 * 60, '172.16.40.77', 'fw-kmt-01', 'tcp/22, 445, 3389', 'Scan pattern: 1 source, 214 ports', 'high'], [5 * H, '192.168.88.5', 'sw-lmt-01', 'udp/67', 'Unknown device asking for an address', 'medium'],
        [19 * H, 'agent-kmt-01', 'update-check.example.net', 'dns', 'Lookup of a domain on the threat list (blocked)', 'high'], [2 * D, 'iq-cms-01', 'iqn-lmt-01', 'tcp/443', 'Maintenance session, matches work order', 'info']]
    };
    var manual = { 'A.5.9': 'pass', 'A.5.15': 'pass', 'A.7.4': 'partial', 'A.8.13': 'partial', 'A.8.17': 'pass', 'A.6.3': 'partial', 'A.5.30': 'fail' };
    return { cases: cases, iocs: iocs, vulns: vulns, fw: fw, users: users, flows: flows, manual: manual };
  }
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
    return { status: status, logs: logs, crypto: crypto, ext: extras(now, r), name: 'Demo workspace' };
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
