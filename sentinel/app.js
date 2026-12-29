/* ATM Nightwatch — security operations console (codename Sentinel). Runs entirely in the browser; device data stays in localStorage.
 * Pages: overview, asset map, event stream, alerts, assets, data sources, and security tools (encryption, audit, password, URL, integrity). */
(function () {
  'use strict';

  // ---------- storage ----------
  var KEY = 'sentinel.v1';
  var MAX_EVENTS = 1000, MAX_HISTORY = 720;
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.monitors) return s; } catch (e) {}
    return { monitors: [], events: [], baselines: [], settings: { notify: false, theme: 'dark', slowMs: 2000 } };
  }
  var S = load();
  // Deployment config: config.json next to the app (on a self-hosted server it is served from /etc/sentinel/config.json).
  var CFG = {
    mode: 'github',               // 'github' (public demo) or 'selfhosted' (private network)
    statusUrl: '',                // 24/7 monitor results; e.g. 'data/status.json' when self-hosted
    serverMonitorLabel: '24/7 cloud monitors',
    breachCheckUrl: 'https://api.pwnedpasswords.com/range/', // '' disables (offline); or an internal mirror
    orgName: '',
    appName: '',                  // product name shown in the sidebar (default "ATM Nightwatch")
    hub: null,                    // monitoring hub drawn on the map: "Kuala Lumpur" or { "name": "SOC", "lat": 3.1, "lon": 101.7 }
    mapView: 'auto',              // 'auto' (fit sites), 'world', 'malaysia', 'asean' or { "lat", "lon", "zoom" }
    brands: {}                    // extra impersonation watch-list: { "keyword": ["allowed-registrable-label", ...] }
  };
  S.settings = Object.assign({ notify: false, theme: 'dark', slowMs: 2000, range: '24h' }, S.settings);
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 150);
  }

  // ---------- helpers ----------
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var app = $('#app');
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function fmtTime(t) { var d = new Date(t); return d.toLocaleDateString() + ' ' + d.toLocaleTimeString(); }
  function ago(t) {
    if (!t) return 'never';
    var s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return s + 's ago'; if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago'; return Math.round(s / 86400) + 'd ago';
  }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 2800);
  }
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/octet-stream' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }

  // ---------- event log ----------
  // severity: critical | warning | info | ok
  function logEvent(sev, src, msg, notify) {
    S.events.unshift({ t: Date.now(), sev: sev, src: src, msg: msg });
    if (S.events.length > MAX_EVENTS) S.events.length = MAX_EVENTS;
    save();
    if (notify && S.settings.notify && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification((CFG.appName || 'ATM Nightwatch') + ' · ' + src, { body: msg, icon: 'icons/icon.svg', tag: src + msg }); } catch (e) {}
    }
    refreshChrome();
    if (route() === 'events' || route() === '') render();
  }
  function notify(title, body) {
    if (S.settings.notify && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification(title, { body: body, icon: 'icons/icon.svg', tag: title + body }); } catch (e) {}
    }
  }

  // ---------- uptime monitors ----------
  // Browsers cannot read cross-origin responses, so probes use no-cors: a resolved fetch means the host answered
  // (any HTTP status); a network error or timeout means it is unreachable from this device.
  var running = {};
  function probe(url) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 10000);
    var t0 = performance.now();
    return fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', redirect: 'follow', referrerPolicy: 'no-referrer', signal: ctl.signal })
      .then(function () { return { ok: true, ms: Math.round(performance.now() - t0) }; })
      .catch(function (e) { return { ok: false, ms: null, err: e && e.name === 'AbortError' ? 'timeout (10s)' : 'unreachable / blocked' }; })
      .then(function (r) { clearTimeout(timer); return r; });
  }
  function statusOf(m, r) {
    if (!r.ok) return 'down';
    return r.ms > S.settings.slowMs ? 'slow' : 'up';
  }
  function check(m) {
    if (running[m.id] || m.paused) return Promise.resolve();
    if (!navigator.onLine) return Promise.resolve();
    running[m.id] = true;
    return probe(m.url).then(function (r) {
      running[m.id] = false;
      var prev = m.status, now = statusOf(m, r);
      m.last = Date.now();
      m.history.push({ t: m.last, ok: r.ok, ms: r.ms });
      if (m.history.length > MAX_HISTORY) m.history.splice(0, m.history.length - MAX_HISTORY);
      m.status = now; m.err = r.err || '';
      if (prev !== now) {
        if (now === 'down') raiseAlert('bm:' + m.id, m.criticality || 'medium', 'Unreachable from this device', m.name, r.err);
        else clearAlert('bm:' + m.id);
        if (now === 'down') logEvent('critical', 'Monitor', m.name + ' is DOWN — ' + r.err, true);
        else if (now === 'slow') logEvent('warning', 'Monitor', m.name + ' is slow (' + r.ms + ' ms)', true);
        else if (prev === 'down' || prev === 'slow') logEvent('ok', 'Monitor', m.name + ' recovered (' + r.ms + ' ms)', true);
        else logEvent('info', 'Monitor', m.name + ' is up (' + r.ms + ' ms)');
      }
      save();
      if (route() === 'assets' || route() === '' || route() === 'map') render(); else refreshChrome();
    });
  }
  function uptime(m) {
    if (!m.history.length) return null;
    return Math.round(1000 * m.history.filter(function (h) { return h.ok; }).length / m.history.length) / 10;
  }
  function avgMs(m) {
    var v = m.history.filter(function (h) { return h.ok; }).map(function (h) { return h.ms; });
    return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null;
  }
  function spark(m) {
    var h = m.history.slice(-40);
    if (h.length < 2) return '<span class="dim">—</span>';
    var max = Math.max.apply(null, h.map(function (x) { return x.ms || 0; }).concat([100]));
    var W = 120, H = 28, step = W / (h.length - 1);
    var pts = h.map(function (x, i) { return [i * step, x.ok ? H - 2 - (x.ms / max) * (H - 6) : H - 1]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    var fails = h.map(function (x, i) { return x.ok ? '' : '<rect x="' + (i * step - 1.5).toFixed(1) + '" y="0" width="3" height="' + H + '" fill="var(--bad)" opacity=".7"/>'; }).join('');
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + fails +
      '<path d="' + d + '" fill="none" stroke="var(--accent)" stroke-width="1.6"/></svg>';
  }
  function tick() {
    var now = Date.now();
    S.monitors.forEach(function (m) { if (!m.paused && (!m.last || now - m.last >= m.interval * 1000)) check(m); });
  }

  // ---------- 24/7 cloud monitor (GitHub Actions) ----------
  // The scheduled workflow publishes status.json to the sentinel-data branch; read it from raw.githubusercontent.com.
  var cloud = { data: null, err: '', loaded: 0 };
  function cloudUrl() {
    if (S.settings.cloudUrl) return S.settings.cloudUrl;
    if (CFG.statusUrl) return new URL(CFG.statusUrl, location.href).href;
    var h = location.hostname;
    if (!/\.github\.io$/i.test(h)) return '';
    var owner = h.split('.')[0], seg = location.pathname.split('/')[1] || '';
    var repo = !seg || seg === 'sentinel' ? h : seg;
    return 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/sentinel-data/status.json';
  }
  function loadCloud() {
    if (demoOn()) {
      var dd = demoData().status; dd.generated = Math.floor(Date.now() / 1000);
      cloud.data = dd; cloud.err = ''; cloud.loaded = Date.now(); refreshChrome();
      return Promise.resolve();
    }
    var url = cloudUrl();
    if (!url) { cloud.err = 'not-configured'; return Promise.resolve(); }
    var same = new URL(url, location.href).origin === location.origin;
    return fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Math.floor(Date.now() / 60000), { cache: 'no-store', credentials: same ? 'same-origin' : 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (r.status === 404) throw new Error('no-data'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (demoOn()) return;
        var prevGen = cloud.data ? cloud.data.generated : 0, same = prevGen === d.generated;
        cloud.data = d; cloud.err = ''; cloud.loaded = Date.now();
        if (prevGen) (d.events || []).forEach(function (e) {
          if (e.t > prevGen && (e.sev === 'critical' || e.kind === 'recovered')) notify((CFG.appName || 'ATM Nightwatch') + ' · ' + (e.title || e.kind), e.msg || e.name);
        });
        if (same) { refreshChrome(); return; }
        if (['', 'map', 'assets', 'events', 'alerts', 'sources'].indexOf(route()) >= 0) render(); else refreshChrome();
      })
      .catch(function (e) { if (demoOn()) return; cloud.err = e.message; if (route() === 'assets' || route() === 'sources') render(); else refreshChrome(); });
  }
  function cloudStale() { return cloud.data && Date.now() / 1000 - cloud.data.generated > 30 * 60; }

  // ---------- security logs (JSONL import / live file watch) and demo workspace ----------
  var LOG_KEY = 'sentinel.logs', MAX_LOGS = 4000, MAX_LOG_BYTES = 4 * 1024 * 1024;
  var LOGS = (function () { try { var x = JSON.parse(localStorage.getItem(LOG_KEY)); if (x && Array.isArray(x.records)) return x; } catch (e) {} return { name: '', records: [], loaded: 0 }; })();
  var logWatch = { handle: null, stamp: '', timer: 0, busy: false }, logError = '';
  function saveLogs() { try { localStorage.setItem(LOG_KEY, JSON.stringify(LOGS)); return true; } catch (e) { return false; } }
  var LOG_TYPES = { blocked: ['Threat blocked', 'shieldX', 'bad'], auth: ['Authentication', 'user', 'ok'], detection: ['Detection', 'alert', 'warn'],
    health: ['Health check', 'pulse', 'info'], policy: ['Policy update', 'sliders', 'violet'], traffic: ['Network event', 'router', 'info'], crypto: ['Encryption', 'lock', 'violet'] };
  var LOG_SEV = { crit: 'critical', critical: 'critical', emergency: 'critical', alert: 'critical', high: 'high', error: 'high', err: 'high',
    warning: 'medium', warn: 'medium', medium: 'medium', low: 'low', notice: 'low', info: 'info', informational: 'info', debug: 'info' };
  function hashStr(v) { var h = 2166136261; for (var i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  function parseLog(text) {
    var recs = [], errors = [];
    text.split(/\r?\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      try {
        var o = JSON.parse(line);
        if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('each line must be one JSON object');
        var msg = o.message != null ? o.message : o.msg != null ? o.msg : o.title;
        if (typeof msg !== 'string' || !msg.trim()) throw new Error('a "message" is required');
        var ts = o.timestamp != null ? o.timestamp : o.time != null ? o.time : o['@timestamp'];
        var t = typeof ts === 'number' ? (ts < 1e12 ? ts * 1000 : ts) : Date.parse(ts);
        if (!isFinite(t)) throw new Error('a valid "timestamp" is required');
        var sev = LOG_SEV[String(o.severity != null ? o.severity : o.level != null ? o.level : 'info').toLowerCase()] || 'info';
        var type = Object.prototype.hasOwnProperty.call(LOG_TYPES, o.type) ? o.type : 'traffic';
        // high / critical findings become alerts; blocked threats were already stopped, so they only alert if flagged
        var alert = o.alert === true || (o.alert !== false && type !== 'blocked' && (sev === 'critical' || sev === 'high'));
        recs.push({ id: o.id != null ? 'LOG-' + String(o.id).slice(0, 90) : 'LOG-' + hashStr(line), t: t, title: msg.trim().slice(0, 320),
          asset: String(o.asset || o.host || o.hostname || 'Unassigned').slice(0, 120), type: type, severity: sev, alert: alert,
          city: String(o.city || o.site || '').slice(0, 80), origin: String(o.origin || '').slice(0, 80),
          count: Math.max(1, Math.min(1e6, Math.floor(Number(o.count) || 1))) });
      } catch (e) { if (errors.length < 50) errors.push('Line ' + (i + 1) + ': ' + e.message); }
    });
    return { records: recs, errors: errors };
  }
  function ingestLog(file, quiet) {
    if (file.size > MAX_LOG_BYTES) return Promise.reject(new Error('This file is larger than 4 MB. Export a shorter time window.'));
    return file.text().then(function (text) {
      var r = parseLog(text);
      if (!r.records.length && r.errors.length) throw new Error(r.errors[0]);
      var seen = {}, uniq = r.records.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; return true; });
      uniq.sort(function (a, b) { return b.t - a.t; });
      var prevIds = {}; LOGS.records.forEach(function (x) { prevIds[x.id] = 1; });
      var fresh = LOGS.name === file.name ? uniq.filter(function (x) { return !prevIds[x.id]; }) : [];
      LOGS = { name: file.name, records: uniq.slice(0, MAX_LOGS), loaded: Date.now() };
      logError = r.errors.length ? r.errors.length + ' line(s) skipped. ' + r.errors[0] : '';
      if (!saveLogs()) logError = (logError ? logError + ' ' : '') + 'The log is too large to keep after a reload; it stays loaded for this session.';
      fresh.filter(function (x) { return x.alert; }).slice(0, 5).forEach(function (x) { notify((CFG.appName || 'ATM Nightwatch') + ' · ' + x.severity.toUpperCase(), x.title + ' — ' + x.asset); });
      if (!quiet) { toast('Loaded ' + LOGS.records.length.toLocaleString() + ' events from ' + file.name); logEvent('info', 'Logs', 'Imported ' + LOGS.records.length + ' events from ' + file.name); }
      if (S.settings.demo) { S.settings.demo = false; DEMO = null; cloud.data = null; save(); loadCloud(); }
      render(true);
    });
  }
  function stopWatch() { clearInterval(logWatch.timer); logWatch = { handle: null, stamp: '', timer: 0, busy: false }; }
  function watchLog() {
    if (!window.showOpenFilePicker) { logError = 'Live file watching needs a browser with file-system access (desktop Chrome or Edge). Use Import log to load a snapshot instead.'; render(true); return; }
    window.showOpenFilePicker({ multiple: false }).then(function (hs) {
      var h = hs[0];
      return h.getFile().then(function (f) {
        stopWatch(); logWatch.handle = h;
        return ingestLog(f).then(function () {
          logWatch.stamp = f.lastModified + '|' + f.size;
          logWatch.timer = setInterval(function () {
            if (logWatch.busy || logWatch.handle !== h) return;
            logWatch.busy = true;
            h.getFile().then(function (nf) {
              var st = nf.lastModified + '|' + nf.size;
              if (st !== logWatch.stamp) { logWatch.stamp = st; return ingestLog(nf, true); }
            }).catch(function (e) { stopWatch(); logError = 'File watch stopped: ' + e.message; render(true); })
              .then(function () { logWatch.busy = false; });
          }, 3000);
          toast('Watching ' + f.name + ' for changes');
          logEvent('info', 'Logs', 'Watching ' + f.name + ' for new events');
          render(true);
        });
      });
    }).catch(function (e) { if (e && e.name !== 'AbortError') { stopWatch(); logError = e.name === 'SecurityError' ? 'This browser view cannot watch files. Use Import log instead.' : e.message; render(true); } });
  }
  var DEMO = null;
  var demoPreview = new URLSearchParams(location.search).get('demo') === '1';
  function demoOn() { return (demoPreview || !!S.settings.demo) && !!window.SentinelDemo; }
  function updatePageTitle() {
    var context = demoOn() ? 'POC APN' : CFG.orgName;
    document.title = (CFG.appName || 'ATM Nightwatch') + (context ? ' · ' + context : '');
  }
  function demoData() { if (!DEMO) DEMO = window.SentinelDemo.make(Date.now()); return DEMO; }
  function logRecords() {
    if (demoOn()) return demoData().logs;
    if (socOn()) return LOGS.records.length ? SOC.events.concat(LOGS.records).sort(function (a, b) { return b.t - a.t; }) : SOC.events;
    return LOGS.records;
  }
  function logName() { return demoOn() ? 'POC APN' : socOn() ? 'SOC collector' : (LOGS.name || 'Security log'); }

  // ---------- SOC service (self-hosted socd): shared alerts & cases, central events, roles, rules, audit, reports ----------
  var SOC = { on: false, me: null, alerts: [], events: [], total: 0, truncated: false, loaded: 0, err: '', busy: false };
  var PAGE = { rules: null, audit: null, users: null, report: {} };
  function api(path, body) {
    var o = { credentials: 'same-origin', cache: 'no-store', headers: { 'X-Nightwatch': '1' } };
    if (body !== undefined) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    return fetch('api/' + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || ('HTTP ' + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function socOn() { return SOC.on && !demoOn(); }
  function can(p) { return !!(SOC.me && SOC.me.perms && SOC.me.perms.indexOf(p) >= 0); }
  function socEv(e) {
    return { id: 'EV-' + e.id, t: e.t, title: e.message, asset: e.asset, type: LOG_TYPES[e.type] ? e.type : 'traffic', severity: e.severity, alert: false,
      city: e.city || '', origin: e.origin || '', count: e.count || 1, src_ip: e.src_ip, user: e.user, outcome: e.outcome, source: e.source, vendor: e.vendor, product: e.product };
  }
  function socProbe() {
    return api('me').then(function (m) { SOC.on = true; SOC.me = m; logEvent('info', 'SOC', 'Connected to the SOC service as ' + m.user + ' (' + m.role + ')'); return loadSoc(); })
      .catch(function () { SOC.on = false; });
  }
  function loadSoc() {
    if (!SOC.on || SOC.busy) return Promise.resolve();
    SOC.busy = true;
    var since = Date.now() - 2 * RANGES[range()];
    return Promise.all([api('alerts'), api('events?since=' + since + '&limit=8000'), api('me')]).then(function (r) {
      var before = SOC.alerts.length ? Math.max.apply(null, SOC.alerts.map(function (a) { return a.id; })) : null;
      SOC.alerts = r[0].alerts; SOC.events = r[1].events.map(socEv); SOC.total = r[1].total; SOC.truncated = r[1].truncated; SOC.me = r[2];
      SOC.loaded = Date.now(); SOC.err = '';
      if (before != null) SOC.alerts.forEach(function (a) { if (a.id > before && (a.severity === 'critical' || a.severity === 'high')) notify((CFG.appName || 'ATM Nightwatch') + ' · ' + a.severity.toUpperCase(), a.title); });
      var rt = route();
      if (rt === 'sources') return api('devices?unmapped=30').then(function (d) { SOC.devices = d; }, function () { SOC.devices = null; }).then(function () { if (route() === 'sources') render(); });
      if (['', 'map', 'events', 'alerts', 'assets'].indexOf(rt) >= 0) render(); else refreshChrome();
    }).catch(function (e) { SOC.err = e.message; if (e.status === 401) SOC.on = false; refreshChrome(); })
      .then(function () { SOC.busy = false; });
  }
  function socAlertDo(a, body, okMsg) {
    return api('alerts/' + a.socId + '/action', body).then(function () { toast(okMsg); return loadSoc(); }).catch(function (e) { toast(e.message); });
  }
  function setDemo(on) {
    if (!on && demoPreview) {
      var url = new URL(location.href);
      url.searchParams.delete('demo'); history.replaceState(history.state, '', url.href);
      demoPreview = false;
    }
    S.settings.demo = !!on; DEMO = null; cloud.data = null; save(); updatePageTitle();
    logEvent('info', 'System', on ? 'POC APN turned on (simulated data)' : 'POC APN turned off');
    loadCloud().then(function () { render(true); });
  }

  // ---------- device security audit ----------
  function audit() {
    var out = [];
    function add(id, title, level, detail, weight) { out.push({ id: id, title: title, level: level, detail: detail, weight: weight == null ? 1 : weight }); }
    add('https', 'Encrypted connection (HTTPS)', location.protocol === 'https:' || location.hostname === 'localhost' ? 'pass' : 'fail',
      location.protocol === 'https:' ? 'This page was delivered over TLS.' : 'This page is not using HTTPS; traffic can be read or altered.', 2);
    add('secure', 'Secure browsing context', window.isSecureContext ? 'pass' : 'fail',
      window.isSecureContext ? 'Powerful web features are restricted to secure origins.' : 'Not a secure context.', 1);
    var gpc = navigator.globalPrivacyControl === true, dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1';
    add('gpc', 'Tracking opt-out signal', gpc || dnt ? 'pass' : 'warn',
      gpc ? 'Global Privacy Control is on.' : dnt ? 'Do Not Track is on (Global Privacy Control is stronger where supported).' : 'Enable Global Privacy Control or Do Not Track in your browser’s privacy settings.', 1);
    add('cookies', 'Cookies', navigator.cookieEnabled ? 'info' : 'pass',
      navigator.cookieEnabled ? 'Cookies are enabled. Block third-party cookies in browser settings to limit cross-site tracking.' : 'Cookies are disabled.', 0);
    add('webrtc', 'WebRTC exposure', 'RTCPeerConnection' in window ? 'info' : 'pass',
      'RTCPeerConnection' in window ? 'WebRTC is available. Sites can use it to learn your local/public IP even behind some VPNs — use a VPN with WebRTC leak protection.' : 'WebRTC is not available.', 0);
    var webauthn = !!window.PublicKeyCredential;
    add('passkey', 'Passkey / security-key support', webauthn ? 'pass' : 'warn',
      webauthn ? 'This browser supports WebAuthn. Prefer passkeys or hardware keys over SMS codes for important accounts.' : 'WebAuthn not available — consider updating your browser.', 1);
    var ua = navigator.userAgent;
    var legacy = /MSIE |Trident\//.test(ua);
    var m = ua.match(/(Chrome|Firefox|Edg|Version)\/(\d+)/);
    add('browser', 'Modern browser engine', legacy ? 'fail' : 'pass',
      legacy ? 'Internet Explorer is unsupported and unpatched. Switch browsers now.' :
        'Detected ' + (m ? m[1].replace('Edg', 'Edge').replace('Version', 'Safari') + ' ' + m[2] : 'a modern browser') + '. Keep automatic updates on.', 2);
    add('conn', 'Network connection', navigator.onLine ? 'pass' : 'warn', navigator.onLine ? 'Online' + connInfo() + '.' : 'Offline.', 0);
    add('storage', 'Persistent storage', 'info', 'Checking…', 0);
    return out;
  }
  function connInfo() {
    var c = navigator.connection; if (!c) return '';
    return ' · ' + (c.effectiveType || '') + (c.downlink ? ' ~' + c.downlink + ' Mb/s' : '') + (c.saveData ? ' · data saver' : '');
  }
  var PERMS = [['camera', 'Camera'], ['microphone', 'Microphone'], ['geolocation', 'Location'], ['notifications', 'Notifications'], ['clipboard-read', 'Clipboard read']];
  function auditAsync(list) {
    var jobs = PERMS.map(function (p) {
      if (!navigator.permissions) return Promise.resolve();
      return navigator.permissions.query({ name: p[0] }).then(function (st) {
        list.push({ id: 'perm-' + p[0], title: p[1] + ' permission (this site)', level: st.state === 'granted' ? (p[0] === 'notifications' ? 'pass' : 'warn') : 'pass',
          detail: 'State: ' + st.state + (st.state === 'granted' && p[0] !== 'notifications' ? ' — review which sites have this permission in browser settings.' : '.'), weight: 0.5 });
      }).catch(function () {});
    });
    if (navigator.storage && navigator.storage.estimate) {
      jobs.push(Promise.all([navigator.storage.estimate(), navigator.storage.persisted ? navigator.storage.persisted() : false]).then(function (r) {
        var it = list.filter(function (x) { return x.id === 'storage'; })[0];
        if (it) it.detail = 'This app uses ' + Math.round((r[0].usage || 0) / 1024) + ' KB. Storage ' + (r[1] ? 'is persistent.' : 'may be cleared by the browser under pressure — export your log regularly.');
      }).catch(function () {}));
    }
    return Promise.all(jobs).then(function () { return list; });
  }
  function score(list) {
    var tot = 0, got = 0;
    list.forEach(function (c) { if (!c.weight) return; tot += c.weight; got += c.weight * (c.level === 'pass' ? 1 : c.level === 'warn' ? 0.5 : 0); });
    return tot ? Math.round(100 * got / tot) : 0;
  }
  var lastAudit = null;
  function runAudit() {
    return auditAsync(audit()).then(function (l) {
      var sc = score(l), prev = lastAudit && lastAudit.score;
      lastAudit = { list: l, score: sc, t: Date.now() };
      if (prev == null || prev !== sc) logEvent(sc >= 80 ? 'ok' : sc >= 60 ? 'warning' : 'critical', 'Audit', 'Device security score ' + sc + '/100');
      if (sc < 60) raiseAlert('audit', 'medium', 'Weak device security posture (' + sc + '/100)', 'This device', 'See Device audit for the failing checks'); else clearAlert('audit');
      return lastAudit;
    });
  }

  // ---------- password lab ----------
  var COMMON = ['password', 'passw0rd', '123456', 'qwerty', 'abc123', 'letmein', 'welcome', 'admin', 'iloveyou', 'monkey', 'dragon', 'football',
    'baseball', 'sunshine', 'princess', 'master', 'shadow', 'superman', 'login', 'starwars', 'trustno1', 'whatever', 'freedom', 'malaysia', 'sayang', 'cinta'];
  function analyzePassword(pw) {
    var pool = 0, issues = [];
    if (/[a-z]/.test(pw)) pool += 26; if (/[A-Z]/.test(pw)) pool += 26; if (/\d/.test(pw)) pool += 10;
    if (/[^a-zA-Z0-9]/.test(pw)) pool += 33; if (/[^\x00-\x7f]/.test(pw)) pool += 100;
    var bits = pw.length * Math.log2(pool || 1);
    var low = pw.toLowerCase().replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!]/g, 'i').replace(/0/g, 'o').replace(/[5$]/g, 's');
    COMMON.forEach(function (w) { if (low.indexOf(w) >= 0) { bits -= w.length * 3.5; issues.push('Contains a very common word or pattern (“' + w + '”).'); } });
    if (/(.)\1{2,}/.test(pw)) { bits -= 10; issues.push('Repeated characters (e.g. “aaa”).'); }
    if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv)/i.test(pw)) { bits -= 12; issues.push('Keyboard or alphabet sequence.'); }
    if (/(19|20)\d\d/.test(pw)) { bits -= 6; issues.push('Looks like it contains a year.'); }
    if (pw.length < 12) issues.push('Shorter than 12 characters.');
    if (pool <= 26) issues.push('Uses only one character type.');
    bits = Math.max(0, bits);
    var secs = Math.pow(2, bits) / 2 / 1e10; // offline attack, 10 billion guesses/s
    var level = bits < 36 ? 0 : bits < 50 ? 1 : bits < 64 ? 2 : bits < 80 ? 3 : 4;
    return { bits: Math.round(bits), secs: secs, level: level, issues: issues };
  }
  function crackText(s) {
    if (s < 1) return 'instantly';
    var u = [[31536000 * 1e6, 'million years'], [31536000 * 1000, 'thousand years'], [31536000, 'years'], [86400, 'days'], [3600, 'hours'], [60, 'minutes'], [1, 'seconds']];
    for (var i = 0; i < u.length; i++) if (s >= u[i][0]) { var n = s / u[i][0]; return (n > 1e6 ? 'more than a million ' : Math.round(n) + ' ') + u[i][1]; }
    return 'seconds';
  }
  function pwnedCount(pw) {
    // k-anonymity: only the first 5 hex chars of the SHA-1 hash leave this device.
    return crypto.subtle.digest('SHA-1', new TextEncoder().encode(pw)).then(function (b) {
      var h = hex(b).toUpperCase(), pre = h.slice(0, 5), suf = h.slice(5);
      return fetch(CFG.breachCheckUrl + pre, { headers: { 'Add-Padding': 'true' }, referrerPolicy: 'no-referrer', credentials: 'omit' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (t) {
          var line = t.split('\n').filter(function (l) { return l.slice(0, 35) === suf; })[0];
          return line ? parseInt(line.split(':')[1], 10) : 0;
        });
    });
  }

  // ---------- URL scanner ----------
  var SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'cutt.ly', 'rb.gy', 'shorturl.at', 's.id', 'tiny.cc'];
  var RISKY_TLDS = ['zip', 'mov', 'xyz', 'top', 'click', 'gq', 'tk', 'ml', 'cf', 'ga', 'work', 'support', 'rest', 'fit', 'country', 'kim', 'loan', 'cam'];
  var BRANDS = ['paypal', 'apple', 'google', 'microsoft', 'facebook', 'instagram', 'whatsapp', 'netflix', 'amazon', 'maybank', 'cimb', 'publicbank',
    'rhb', 'bankislam', 'hongleong', 'ambank', 'touchngo', 'shopee', 'lazada', 'grab', 'lhdn', 'kwsp', 'jpj', 'poslaju', 'dhl', 'fedex'];
  var BRAND_DOMAINS = { maybank: ['maybank', 'maybank2u', 'maybank2e'], cimb: ['cimb', 'cimbclicks', 'cimbbank'], publicbank: ['publicbank', 'pbebank'],
    rhb: ['rhb', 'rhbgroup', 'rhbbank'], hongleong: ['hongleong', 'hlb', 'hongleongconnect'], ambank: ['ambank', 'ambankgroup'], touchngo: ['touchngo', 'tngdigital'],
    bankislam: ['bankislam'], lhdn: ['hasil', 'lhdn'], kwsp: ['kwsp'], jpj: ['jpj'], poslaju: ['pos', 'poslaju'],
    google: ['google', 'youtube', 'gmail'], microsoft: ['microsoft', 'live', 'office', 'outlook', 'microsoftonline'], facebook: ['facebook', 'fb'],
    apple: ['apple', 'icloud'], amazon: ['amazon', 'aws'], whatsapp: ['whatsapp'], instagram: ['instagram'], netflix: ['netflix'], paypal: ['paypal'] };
  function scanUrl(raw) {
    var s = raw.trim(); if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'http://' + s;
    var u; try { u = new URL(s); } catch (e) { return { error: 'This does not look like a valid URL.' }; }
    var host = u.hostname.toLowerCase(), flags = [], risk = 0;
    function f(pts, sev, msg) { risk += pts; flags.push({ sev: sev, msg: msg }); }
    if (u.protocol === 'javascript:' || u.protocol === 'data:') f(60, 'bad', 'Uses the ' + u.protocol + ' scheme, which can run code or hide content.');
    if (u.protocol === 'http:') f(15, 'warn', 'Not encrypted (http). Never enter passwords or card details here.');
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.indexOf(':') >= 0) f(30, 'bad', 'Host is a raw IP address instead of a domain name.');
    if (host.split('.').some(function (p) { return p.indexOf('xn--') === 0; })) f(30, 'bad', 'Internationalised (punycode) domain — may imitate another site with look-alike letters.');
    if (u.username || u.password) f(35, 'bad', 'Contains “@” before the host — the real destination is after the @.');
    var parts = host.split('.'), tld = parts[parts.length - 1], sld = parts.slice(-2).join('.');
    if (RISKY_TLDS.indexOf(tld) >= 0) f(15, 'warn', '“.' + tld + '” is a top-level domain frequently abused for phishing.');
    if (parts.length > 4) f(15, 'warn', 'Many subdomains (' + parts.length + ' labels) — a common trick to bury the real domain.');
    if ((host.match(/-/g) || []).length >= 3) f(10, 'warn', 'Many hyphens in the domain.');
    if (SHORTENERS.indexOf(sld) >= 0 || SHORTENERS.indexOf(host) >= 0) f(15, 'warn', 'Link shortener — the final destination is hidden. Expand it with a preview service first.');
    if (s.length > 120) f(8, 'warn', 'Very long URL (' + s.length + ' characters).');
    if (u.port && ['80', '443'].indexOf(u.port) < 0) f(10, 'warn', 'Unusual port :' + u.port + '.');
    if (/(login|verify|secure|account|update|confirm|signin|banking|wallet|unlock|reset|bonus|prize|free)/i.test(u.pathname + host)) f(8, 'warn', 'Uses urgency/credential keywords (login, verify, account…).');
    // registrable label, handling second-level ccTLDs such as .com.my / .co.uk / .gov.my
    var cc = tld.length === 2 && parts.length >= 3 && ['com', 'co', 'gov', 'org', 'net', 'edu', 'ac'].indexOf(parts[parts.length - 2]) >= 0;
    var reg = parts[parts.length - (cc ? 3 : 2)] || '', regDomain = parts.slice(cc ? -3 : -2).join('.');
    BRANDS.concat(Object.keys(CFG.brands || {})).forEach(function (b) {
      var allowed = (CFG.brands || {})[b] || BRAND_DOMAINS[b] || [b];
      if (host.replace(/[-.]/g, '').indexOf(b) >= 0 && allowed.indexOf(reg) < 0) {
        f(30, 'bad', 'Mentions “' + b + '” but the registered domain is “' + regDomain + '” — likely impersonation.');
      }
    });
    if (/\.(exe|scr|apk|msi|bat|js|vbs|iso|dmg)$/i.test(u.pathname)) f(25, 'bad', 'Links directly to an executable/installer file.');
    if (/%[0-9a-f]{2}/i.test(u.hostname)) f(20, 'bad', 'Encoded characters inside the host name.');
    risk = Math.min(100, risk);
    return { url: u.href, host: host, risk: risk, flags: flags, verdict: risk >= 50 ? 'High risk' : risk >= 20 ? 'Suspicious' : 'No obvious red flags' };
  }

  // ---------- file integrity ----------
  function sha256File(file) {
    return file.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-256', b); }).then(hex);
  }

  // ---------- views ----------
  function route() { return (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || ''; }
  var views = {};
  function pillFor(st) {
    var map = { up: ['ok', 'Up'], slow: ['warn', 'Slow'], down: ['bad live', 'Down'], paused: ['idle', 'Paused'], pending: ['idle', 'Pending'] };
    var p = map[st] || ['idle', 'Pending'];
    return '<span class="pill ' + p[0] + '">' + p[1] + '</span>';
  }

  // ---------- icons (inline SVG, stroke style) ----------
  var ICONS = {
    briefcase: ['M3 7h18v13H3z', 'M8 7V4h8v3', 'M3 12h18'],
    crosshair: ['c12,12,8', 'M12 2v5', 'M12 17v5', 'M2 12h5', 'M17 12h5'],
    matrix: ['M3 3h18v18H3z', 'M3 9h18', 'M3 15h18', 'M9 3v18', 'M15 3v18'],
    bug: ['M8 9a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0z', 'M3 11h5', 'M16 11h5', 'M4 17h4', 'M16 17h4', 'M12 9v9', 'M9 5l-2-2', 'M15 5l2-2'],
    checklist: ['M10 6h10', 'M10 12h10', 'M10 18h10', 'M3 6l1.5 1.5L7 5', 'M3 12l1.5 1.5L7 11', 'M3 18l1.5 1.5L7 17'],
    users: ['c9,8,3.5', 'M2 20a7 7 0 0 1 14 0', 'M16 4.5a3.5 3.5 0 0 1 0 7', 'M18 14a6 6 0 0 1 4 6'],
    network: ['c12,5,2.5', 'c5,19,2.5', 'c19,19,2.5', 'M11 7l-5 10', 'M13 7l5 10', 'M7.5 19h9'],
    chart: ['M4 20V11', 'M10 20V4', 'M16 20v-7', 'M21 20H3'],
    grid: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
    globe: ['c12,12,9', 'M3 12h18', 'M12 3a14 14 0 0 1 0 18', 'M12 3a14 14 0 0 0 0 18'],
    activity: ['M3 12h4l3-8 4 16 3-8h4'],
    bell: ['M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z', 'M10 21a2 2 0 0 0 4 0'],
    server: ['M4 4h16v6H4z', 'M4 14h16v6H4z', 'M8 7h.01', 'M8 17h.01'],
    plug: ['M9 2v5', 'M15 2v5', 'M6 7h12v4a6 6 0 0 1-12 0z', 'M12 17v5'],
    lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
    shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z'],
    shieldCheck: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
    shieldX: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M9.5 9.5l5 5', 'M14.5 9.5l-5 5'],
    key: ['c8,15,4', 'M11 12l9-9', 'M17 6l3 3', 'M15 8l2 2'],
    link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
    file: ['M6 2h9l5 5v15H6z', 'M14 2v6h6', 'M9 15l2 2 4-4'],
    gear: ['c12,12,3', 'M12 2v3', 'M12 19v3', 'M4.9 4.9l2.1 2.1', 'M17 17l2.1 2.1', 'M2 12h3', 'M19 12h3', 'M4.9 19.1L7 17', 'M17 7l2.1-2.1'],
    search: ['c11,11,7', 'M20 20l-4-4'],
    menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
    calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v5', 'M16 3v5'],
    alert: ['M12 3l10 18H2z', 'M12 10v5', 'M12 18h.01'],
    check: ['c12,12,9', 'M8 12l3 3 5-6'],
    x: ['M6 6l12 12', 'M18 6L6 18'],
    plus: ['M12 5v14', 'M5 12h14'],
    minus: ['M5 12h14'],
    expand: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
    target: ['c12,12,7', 'M12 2v4', 'M12 18v4', 'M2 12h4', 'M18 12h4'],
    radio: ['c12,12,2', 'M7.8 7.8a6 6 0 0 0 0 8.4', 'M16.2 7.8a6 6 0 0 1 0 8.4', 'M5 5a10 10 0 0 0 0 14', 'M19 5a10 10 0 0 1 0 14'],
    wifi: ['M2 9a15 15 0 0 1 20 0', 'M5 12.5a10 10 0 0 1 14 0', 'M8.5 16a5 5 0 0 1 7 0', 'M12 19.5h.01'],
    clock: ['c12,12,9', 'M12 7v5l3 2'],
    layers: ['M12 3l9 5-9 5-9-5z', 'M3 13l9 5 9-5'],
    refresh: ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 4v7h-7'],
    user: ['c12,8,4', 'M4 21a8 8 0 0 1 16 0'],
    download: ['M12 3v12', 'M7 10l5 5 5-5', 'M4 21h16'],
    up: ['M3 17l6-6 4 4 8-8', 'M15 7h6v6'],
    down: ['M3 7l6 6 4-4 8 8', 'M15 17h6v-6'],
    chevron: ['M6 9l6 6 6-6'],
    clipboard: ['M9 3h6v3H9z', 'M7 4.5H5V21h14V4.5h-2', 'M9 11h6', 'M9 15h4'],
    sun: ['c12,12,4', 'M12 2v2', 'M12 20v2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M2 12h2', 'M20 12h2', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'],
    moon: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
    pulse: ['M3 12h4l2-5 3 10 2-5h7'],
    sliders: ['M4 7h10', 'M18 7h2', 'c16,7,2', 'M4 17h4', 'M12 17h8', 'c10,17,2'],
    mail: ['M3 5h18v14H3z', 'M3 6l9 7 9-7'],
    db: ['M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z', 'M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6', 'M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'],
    monitor: ['M3 4h18v12H3z', 'M8 20h8', 'M12 16v4'],
    play: ['M7 4l13 8-13 8z'],
    tv: ['M3 5h18v12H3z', 'M8 21h8', 'M12 17v4'],
    router: ['M3 14h18v6H3z', 'M7 17h.01', 'M11 17h.01', 'M8 10a5 5 0 0 1 8 0', 'M5 7a9 9 0 0 1 14 0']
  };
  function ic(name, cls) {
    var parts = (ICONS[name] || ICONS.grid).map(function (d) {
      if (d[0] === 'c' && d.indexOf(',') > 0) { var a = d.slice(1).split(','); return '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="' + a[2] + '"/>'; }
      return '<path d="' + d + '"/>';
    }).join('');
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + parts + '</svg>';
  }
  var TYPE_ICON = { web: 'globe', server: 'server', database: 'db', directory: 'user', mail: 'mail', dns: 'globe', network: 'router', firewall: 'shield', endpoint: 'monitor', service: 'pulse', vpn: 'lock', encryptor: 'lock', mobile: 'radio', management: 'server' };

  // ---------- unified data model ----------
  var RANGES = { '1h': 3600000, '24h': 86400000, '7d': 604800000 };
  var RANGE_LABEL = { '1h': 'Last hour', '24h': 'Last 24 hours', '7d': 'Last 7 days' };
  var SEV_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
  function range() { return RANGES[S.settings.range] ? S.settings.range : '24h'; }

  function siteOf(m0) {
    var m = { site: m0.site, lat: m0.lat, lon: m0.lon, code: typeof m0.code === 'string' ? m0.code : undefined };  // monitor "code" may be an HTTP status
    var s = m.site, SM = window.SentinelMap;
    if (!s) return null;
    if (typeof s === 'object') {
      if (isFinite(s.lat) && isFinite(s.lon) && s.lat !== null && s.lon !== null) return { name: s.name || (s.lat + ', ' + s.lon), lat: +s.lat, lon: +s.lon, code: s.code || m.code };
      var q = SM && SM.place(s.name);
      return q ? { name: s.name, lat: q[0], lon: q[1], code: s.code || m.code } : { name: s.name };
    }
    if (m.lat != null && m.lon != null) return { name: s, lat: +m.lat, lon: +m.lon, code: m.code };
    var pl = SM && SM.place(s);
    return pl ? { name: s, lat: pl[0], lon: pl[1], code: m.code } : { name: s };
  }
  function guessType(target) {
    var u = target || '';
    if (/^tcp:\/\//.test(u)) {
      var port = +(u.split(':').pop());
      return { 22: 'server', 3389: 'server', 5432: 'database', 3306: 'database', 1433: 'database', 1521: 'database', 27017: 'database', 6379: 'database',
        636: 'directory', 389: 'directory', 88: 'directory', 25: 'mail', 587: 'mail', 465: 'mail', 53: 'dns', 443: 'web', 80: 'web', 161: 'network', 500: 'vpn', 1194: 'vpn' }[port] || 'service';
    }
    return 'web';
  }
  function serverAssets() {
    if (!cloud.data) return [];
    return cloud.data.monitors.map(function (m) {
      return { key: 'srv:' + m.id, id: m.id, source: 'server', name: m.name, target: m.url,
        status: m.status === 'up' && m.slow ? 'slow' : m.status, error: m.error, code: m.code, ms: m.ms,
        since: m.since * 1000, checked: m.checked * 1000, uptime: m.uptime24, cert: m.cert_days,
        type: m.type || guessType(m.url), criticality: SEV_ORDER[m.criticality] != null ? m.criticality : 'high',
        group: m.group || '', owner: m.owner || '', description: m.description || '', site: siteOf(m),
        history: (m.history || []).map(function (h) { return { t: h[0] * 1000, ok: !!h[1], ms: h[2] }; }), hourly: m.hourly || [] };
    });
  }
  function browserAssets() {
    return S.monitors.map(function (m) {
      var last = m.history[m.history.length - 1] || {};
      return { key: 'bm:' + m.id, id: m.id, source: 'browser', name: m.name, target: m.url, status: m.paused ? 'paused' : m.status,
        error: m.err, ms: last.ms, checked: m.last, uptime: uptime(m), type: m.type || 'web', criticality: m.criticality || 'medium',
        group: m.group || '', site: siteOf(m), history: m.history, hourly: [] };
    });
  }
  function allAssets() { return serverAssets().concat(demoOn() ? [] : browserAssets()); }

  // alerts: server incidents + certificate warnings + alerts raised on this device; triage state is per device
  function titleFor(err) {
    err = err || '';
    if (/keyword/.test(err)) return 'Content check failed';
    if (/^HTTP 5/.test(err)) return 'Server error (' + err + ')';
    if (/^HTTP /.test(err)) return 'Unexpected response (' + err + ')';
    if (/SSL|certificate|TLS/i.test(err)) return 'TLS certificate error';
    if (/timeout/i.test(err)) return 'Service not responding';
    if (/refused/.test(err)) return 'Connection refused';
    if (/DNS/.test(err)) return 'DNS resolution failed';
    return 'Service unreachable';
  }
  function allAlerts() {
    var out = [], byId = {};
    serverAssets().forEach(function (a) { byId[a.id] = a; });
    if (cloud.data) {
      if (!socOn()) (cloud.data.incidents || []).forEach(function (i) {
        var a = byId[i.id] || {};
        out.push({ id: 'srv:' + i.id + ':' + i.start, title: titleFor(i.error), detail: i.error, severity: a.criticality || 'high', asset: i.name,
          assetKey: 'srv:' + i.id, t: i.start * 1000, end: i.end ? i.end * 1000 : null, source: 'Server monitor' });
      });
      (cloud.data.events || []).forEach(function (e) {
        if (e.kind !== 'cert') return;
        var a = byId[e.id] || {};
        out.push({ id: 'srv:cert:' + e.id + ':' + e.t, title: 'Certificate expires in ' + e.days + ' day' + (e.days === 1 ? '' : 's'), detail: e.msg,
          severity: e.days <= 7 ? 'high' : 'medium', asset: e.name, assetKey: 'srv:' + e.id, t: e.t * 1000,
          end: a.cert != null && a.cert > e.days + 14 ? a.checked : null, source: 'Server monitor' });
      });
    }
    if (!demoOn()) (S.alerts || []).forEach(function (a) { out.push(Object.assign({ source: 'This device' }, a)); });
    if (socOn()) SOC.alerts.forEach(function (a) {
      out.push({ id: 'soc:' + a.id, socId: a.id, soc: true, title: a.title, detail: a.detail, severity: SEV_ORDER[a.severity] != null ? a.severity : 'low', asset: a.asset,
        t: a.first_seen, last: a.last_seen, count: a.count, assignee: a.assignee, rule: a.rule, statusSrv: a.status,
        end: a.status === 'resolved' ? (a.resolved_at || a.last_seen) : null, source: a.source === 'monitor' ? 'Server monitor' : 'SOC detection rules' });
    });
    var ln = logName();
    logRecords().forEach(function (r) {
      if (!r.alert) return;
      out.push({ id: 'log:' + r.id, title: r.title, detail: LOG_TYPES[r.type][0] + (r.city ? ' · ' + r.city : '') + (r.origin ? ' · from ' + r.origin : ''),
        severity: r.severity === 'info' ? 'low' : r.severity, asset: r.asset, t: r.t, end: r.resolved ? (r.resolvedAt || r.t + 3600000) : null, source: ln, rec: r });
    });
    var st = S.alertState || {};
    out.forEach(function (a) {
      if (demoOn()) a.id = 'demo:' + a.id;
      var s = st[a.id];
      a.status = a.soc ? a.statusSrv : a.end ? 'resolved' : s ? s.status : a.rec && a.rec.ack ? 'ack' : 'open';
      a.triage = a.soc ? null : s || null;
    });
    var o = { open: 0, ack: 1, resolved: 2 };
    return out.sort(function (x, y) { return o[x.status] - o[y.status] || SEV_ORDER[x.severity] - SEV_ORDER[y.severity] || y.t - x.t; });
  }
  function openAlerts() { return allAlerts().filter(function (a) { return a.status !== 'resolved'; }); }
  function raiseAlert(key, sev, title, asset, detail) {
    S.alerts = S.alerts || [];
    if (S.alerts.some(function (a) { return a.key === key && !a.end; })) return;
    S.alerts.unshift({ id: 'loc:' + key + ':' + Date.now(), key: key, severity: sev, title: title, asset: asset, detail: detail, t: Date.now(), end: null });
    if (S.alerts.length > 300) S.alerts.length = 300;
    save(); refreshChrome();
  }
  function clearAlert(key) {
    var ch = false;
    (S.alerts || []).forEach(function (a) { if (a.key === key && !a.end) { a.end = Date.now(); ch = true; } });
    if (ch) { save(); refreshChrome(); }
  }
  function setAlertStatus(id, status, note) {
    S.alertState = S.alertState || {};
    var prev = S.alertState[id] || {};
    S.alertState[id] = { status: status, at: Date.now(), by: S.settings.operator || 'Operator', note: note != null ? note : prev.note };
    if (status === 'resolved') (S.alerts || []).forEach(function (a) { if (a.id === id && !a.end) a.end = Date.now(); });
    save();
  }

  // events: server monitor stream + this device's log
  function kindOf(e) {
    var s = e.src;
    if (s === 'Encryption') return 'key';
    if (s === 'Integrity') return 'file';
    if (s === 'Audit') return 'shield';
    if (s === 'Network') return 'wifi';
    if (s === 'URL scan') return 'link';
    if (s === 'Password') return 'key';
    if (s === 'Monitor' || s === '24/7') return e.sev === 'critical' ? 'down' : e.sev === 'ok' ? 'recovered' : e.sev === 'warning' ? 'slow' : 'start';
    return 'system';
  }
  var EV_STYLE = { 'log-blocked': ['shieldX', 'bad'], 'log-auth': ['user', 'ok'], 'log-detection': ['alert', 'warn'], 'log-health': ['pulse', 'info'],
    'log-policy': ['sliders', 'violet'], 'log-traffic': ['router', 'info'], 'log-crypto': ['lock', 'violet'], down: ['shieldX', 'bad'], 'still-down': ['shieldX', 'bad'], recovered: ['check', 'ok'], normal: ['check', 'ok'], slow: ['alert', 'warn'],
    cert: ['lock', 'warn'], start: ['pulse', 'info'], key: ['key', 'violet'], file: ['file', 'info'], shield: ['shieldCheck', 'ok'], wifi: ['wifi', 'info'],
    link: ['link', 'info'], system: ['sliders', 'violet'] };
  function allEvents() {
    var out = [];
    if (cloud.data) (cloud.data.events || []).forEach(function (e) {
      out.push({ t: e.t * 1000, sev: e.sev, title: e.title || e.kind, sub: e.name, msg: e.msg, kind: e.kind, src: 'Server monitor' });
    });
    if (!demoOn()) S.events.forEach(function (e) {
      var k = kindOf(e);
      out.push({ t: e.t, sev: e.sev, title: e.msg, sub: e.src, msg: e.msg, kind: k, src: 'This device' });
    });
    var ln = logName(), LS = { critical: 'critical', high: 'warning', medium: 'warning', low: 'info', info: 'info' };
    logRecords().forEach(function (r) {
      out.push({ t: r.t, sev: LS[r.severity], title: r.title, sub: r.asset, kind: 'log-' + r.type, src: ln, rec: r,
        msg: LOG_TYPES[r.type][0] + (r.city ? ' · ' + r.city : '') + (r.origin ? ' · from ' + r.origin : '') + (r.count > 1 ? ' · ×' + r.count.toLocaleString() : '') });
    });
    return out.sort(function (a, b) { return b.t - a.t; });
  }
  function evIcon(e) {
    var s = EV_STYLE[e.kind] || EV_STYLE.system;
    if (e.sev === 'critical' && s[1] !== 'bad') s = ['alert', 'bad'];
    return '<span class="ev-ic ' + s[1] + '">' + ic(s[0]) + '</span>';
  }

  // KPI series: buckets over the selected range, from server minute history (1h) or hourly roll-ups (24h / 7d)
  function bucketDef(r) { return r === '1h' ? { step: 300000, n: 12 } : r === '7d' ? { step: 21600000, n: 28 } : { step: 3600000, n: 24 }; }
  function series(r, shift) {
    var b = bucketDef(r), span = b.step * b.n, end = Date.now() - (shift || 0) * span, start = end - span;
    function z() { var a = []; for (var i = 0; i < b.n; i++) a.push(0); return a; }
    var n = z(), f = z(), ms = z(), msn = z(), al = z(), lg = z(), bl = z();
    function add(t, cnt, fails, msSum, msCnt) {
      if (t < start || t >= end) return;
      var i = Math.floor((t - start) / b.step); n[i] += cnt; f[i] += fails; ms[i] += msSum; msn[i] += msCnt;
    }
    function addPoint(h) { add(h.t, 1, h.ok ? 0 : 1, h.ok && h.ms != null ? h.ms : 0, h.ok && h.ms != null ? 1 : 0); }
    serverAssets().forEach(function (a) {
      if (r === '1h' || !a.hourly.length) a.history.forEach(addPoint);
      else a.hourly.forEach(function (h) { add(h[0] * 1000 + 1800000, h[1], h[2], h[3], h[4]); });
    });
    if (!demoOn()) S.monitors.forEach(function (m) { m.history.forEach(addPoint); });
    allAlerts().forEach(function (a) { if (a.t >= start && a.t < end) al[Math.floor((a.t - start) / b.step)]++; });
    logRecords().forEach(function (r) { if (r.t >= start && r.t < end) { var i = Math.floor((r.t - start) / b.step); lg[i] += r.count; if (r.type === 'blocked') bl[i] += r.count; } });
    return { n: n, f: f, ms: ms, msn: msn, alerts: al, logs: lg, blocked: bl, start: start, end: end, step: b.step };
  }
  function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }
  function earliestData() {
    var t = Infinity;
    serverAssets().forEach(function (a) { if (a.hourly.length) t = Math.min(t, a.hourly[0][0] * 1000); if (a.history.length) t = Math.min(t, a.history[0].t); });
    S.monitors.forEach(function (m) { if (m.history.length) t = Math.min(t, m.history[0].t); });
    var lr = logRecords(); if (lr.length) t = Math.min(t, lr[lr.length - 1].t);
    return t;
  }
  function delta(cur, prev, prevStart, goodUp) {
    if (earliestData() > prevStart + 600000) return '<span class="delta dim">No prior period yet</span>';
    if (!prev) return cur ? '<span class="delta dim">New this period</span>' : '<span class="delta dim">No change</span>';
    var pc = (cur - prev) / prev * 100, upv = pc >= 0, good = goodUp == null ? null : (upv === goodUp);
    if (Math.abs(pc) < 0.05) return '<span class="delta dim">No change vs. prior period</span>';
    return '<span class="delta ' + (good == null ? 'info' : good ? 'ok' : 'bad') + '">' + ic(upv ? 'up' : 'down') + Math.abs(pc).toFixed(1) + '%</span><span class="dim"> vs. prior period</span>';
  }
  function sparkSvg(vals, color, opts) {
    opts = opts || {};
    var W = 140, H = 44, n = vals.length;
    if (!n) return '';
    var max = Math.max.apply(null, vals.concat([opts.min || 1])), lo = opts.floor != null ? opts.floor : 0;
    var span = Math.max(max - lo, 1e-9), step = W / Math.max(1, n - 1);
    var pts = vals.map(function (v, i) { return [i * step, H - 4 - (Math.max(lo, v) - lo) / span * (H - 10)]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    var gid = 'g' + Math.random().toString(36).slice(2, 8);
    return '<svg class="kpi-spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" x2="0" y1="0" y2="1">' +
      '<stop offset="0" stop-color="' + color + '" stop-opacity=".28"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z" fill="url(#' + gid + ')"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
  }
  function liveState() {
    if (demoOn()) return { cls: 'warn', label: 'Demo' };
    if (!cloud.data) return { cls: 'idle', label: cloud.err === 'not-configured' ? 'Not connected' : 'No data' };
    if (cloudStale()) return { cls: 'warn', label: 'Stale' };
    return { cls: 'ok', label: 'Live' };
  }
  function sevPill(s) { return '<span class="sev-pill ' + s + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '</span>'; }
  function statusPill(s) { var l = { open: 'Open', ack: 'Acknowledged', resolved: 'Resolved' }[s] || s; return '<span class="st-pill ' + s + '">' + l + '</span>'; }
  function hhmm(t, secs) {
    var utc = !!S.settings.utc, tz = utc ? { timeZone: 'UTC' } : {};
    var d = new Date(t), now = new Date();
    var today = utc ? now.toISOString().slice(0, 10) === d.toISOString().slice(0, 10) : now.toDateString() === d.toDateString();
    var tm = d.toLocaleTimeString('en-GB', Object.assign({ hour: '2-digit', minute: '2-digit', second: secs ? '2-digit' : undefined, hour12: false }, tz));
    return today ? tm : d.toLocaleDateString('en-GB', Object.assign({ day: '2-digit', month: 'short' }, tz)) + ' ' + tm;
  }
  function tzLabel() { return S.settings.utc ? ' <small class="dim">UTC</small>' : ''; }
  function fullTime(t) { return S.settings.utc ? new Date(t).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC') : fmtTime(t); }
  // detail dialog registry: rows carry data-detail keys pointing at the alert / event object they show
  var DET = {}, detSeq = 0;
  function detKey(obj) { var k = 'd' + (++detSeq); DET[k] = obj; return k; }
  function pager(total, page, per, id) {
    var pages = Math.max(1, Math.ceil(total / per));
    return '<div class="pager"><span>' + total.toLocaleString() + ' record' + (total === 1 ? '' : 's') + ' · Page ' + (page + 1) + ' of ' + pages + '</span><div>' +
      '<button class="btn sm ghost" data-pg="' + id + ':-1"' + (page <= 0 ? ' disabled' : '') + '>Previous</button><button class="btn sm ghost" data-pg="' + id + ':1"' + (page >= pages - 1 ? ' disabled' : '') + '>Next</button></div></div>';
  }
  function pageHead(title, sub, withRange) {
    return '<div class="page-head"><div><h1>' + esc(title) + '</h1><p class="lead">' + sub + '</p></div>' +
      (withRange ? '<label class="range">' + ic('calendar') + '<select id="rangeSel" aria-label="Time range">' + Object.keys(RANGES).map(function (k) {
        return '<option value="' + k + '"' + (k === range() ? ' selected' : '') + '>' + RANGE_LABEL[k] + '</option>'; }).join('') + '</select>' + ic('chevron', 'chev') + '</label>' : '') + '</div>';
  }
  function bindRange() { var r = $('#rangeSel'); if (r) r.onchange = function () { S.settings.range = this.value; save(); render(true); if (socOn()) loadSoc(); }; }

  // ---------- map wiring ----------
  var mapInst = null;
  function hubNode() {
    var h = CFG.hub || (demoOn() && window.SentinelDemo.sites ? { name: window.SentinelDemo.sites.soc, code: 'SOC' } : null); if (!h) return null;
    var s = siteOf({ site: h });
    return s && isFinite(s.lat) ? { id: '__hub', name: s.name, code: (typeof h === 'object' && h.code) || 'HUB', lat: s.lat, lon: s.lon, status: 'up', hub: true } : null;
  }
  function siteGroups() {
    var g = {}, unplaced = [];
    allAssets().forEach(function (a) {
      if (!a.site || !isFinite(a.site.lat)) { unplaced.push(a); return; }
      var k = a.site.name.toLowerCase();
      (g[k] = g[k] || { id: 'site:' + k, name: a.site.name, code: a.site.code || (window.SentinelMap ? SentinelMap.codeFor(a.site.name) : ''), lat: a.site.lat, lon: a.site.lon, assets: [] }).assets.push(a);
    });
    var list = Object.keys(g).map(function (k) {
      var s = g[k], st = s.assets.map(function (a) { return a.status; });
      s.status = st.indexOf('down') >= 0 ? 'down' : st.indexOf('slow') >= 0 ? 'slow' : st.every(function (x) { return x === 'up'; }) ? 'up' : st.indexOf('up') >= 0 ? 'up' : 'pending';
      s.down = st.filter(function (x) { return x === 'down'; }).length; s.count = st.length;
      return s;
    });
    // security-log activity in the selected range: per-location counters, threat origins and routes
    var since = Date.now() - RANGES[range()], byName = {}, origins = {}, routes = {};
    list.forEach(function (x) { byName[x.name.toLowerCase()] = x; x.events = 0; x.blockedHere = 0; });
    function locOf(name) { var q = siteOf({ site: name }); return q && isFinite(q.lat) ? q : null; }
    logRecords().forEach(function (r) {
      if (r.t < since) return;
      var c = r.city && locOf(r.city);
      if (c) {
        var key = c.name.toLowerCase(), node = byName[key];
        if (!node) { node = byName[key] = { id: 'site:' + key, name: c.name, code: SentinelMap.codeFor(c.name), lat: c.lat, lon: c.lon, assets: [], status: 'up', down: 0, count: 0, events: 0, blockedHere: 0, logOnly: true }; list.push(node); }
        node.events += r.count;
        if (r.type === 'blocked') node.blockedHere += r.count;
      }
      var o = r.type === 'blocked' && r.origin && locOf(r.origin);
      if (o && c && o.name.toLowerCase() !== c.name.toLowerCase()) {
        var ok = o.name.toLowerCase();
        (origins[ok] = origins[ok] || { id: 'origin:' + ok, name: o.name, code: SentinelMap.codeFor(o.name), lat: o.lat, lon: o.lon, status: 'threat', threats: 0, assets: [] }).threats += r.count;
        var rk = ok + '>' + c.name.toLowerCase();
        (routes[rk] = routes[rk] || { from: origins[ok], to: byName[c.name.toLowerCase()], count: 0 }).count += r.count;
      }
    });
    var rts = Object.keys(routes).map(function (k) { return routes[k]; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 12);
    var usedO = {}; rts.forEach(function (r) { usedO[r.from.id] = 1; });
    var ol = Object.keys(origins).map(function (k) { return origins[k]; }).sort(function (a, b) { return b.threats - a.threats; });
    return { sites: list, unplaced: unplaced, origins: ol, mapOrigins: ol.filter(function (o) { return usedO[o.id]; }), routes: rts };
  }
  function mountMap(el, full) {
    if (!el || !window.SentinelMap) return;
    if (mapInst) { mapInst.destroy(); mapInst = null; }
    var sg = siteGroups();
    mapInst = SentinelMap.create(el, {
      wheel: full, defaultView: CFG.mapView || 'world', label: 'Map of monitored sites', animate: S.settings.motion !== false, scope: S.settings.mapScope || 'auto',
      tooltip: function (n) {
        if (n.hub) return '<b>' + esc(n.name) + '</b><div class="dim">Monitoring hub</div>';
        if (n.status === 'threat') return '<b>' + esc(n.name) + '</b><div class="dim">Threat origin · <span class="threat">' + n.threats.toLocaleString() + ' blocked</span></div>';
        if (n.logOnly) return '<b>' + esc(n.name) + '</b><div class="dim">Network node · ' + n.events.toLocaleString() + ' log events' + (n.blockedHere ? ' · ' + n.blockedHere.toLocaleString() + ' blocked' : '') + '</div>';
        return '<b>' + esc(n.name) + '</b><div class="dim">' + n.count + ' asset' + (n.count === 1 ? '' : 's') + (n.down ? ' · <span class="bad">' + n.down + ' down</span>' : '') + '</div>' +
          n.assets.slice(0, 6).map(function (a) { return '<div class="tip-row"><i class="dotst ' + a.status + '"></i>' + esc(a.name) + '</div>'; }).join('') + (n.assets.length > 6 ? '<div class="dim">+' + (n.assets.length - 6) + ' more</div>' : '');
      },
      onSelect: function (n) { if (n.hub || n.status === 'threat') return; location.hash = n.logOnly ? '#/events?q=' + encodeURIComponent(n.name) : '#/assets?site=' + encodeURIComponent(n.name); }
    });
    mapInst.setNodes(sg.sites.concat(sg.mapOrigins), hubNode(), sg.routes);
    if (CFG.mapView && CFG.mapView !== 'auto' && !sg.sites.length) mapInst.view(CFG.mapView);
    var ov = el.parentNode.querySelector('.map-empty');
    if (ov) ov.hidden = sg.sites.length > 0;
  }
  function mapCard(full) {
    var ls = liveState(), sg = siteGroups();
    return '<div class="card flush map-card' + (full ? ' full' : '') + '"><div class="card-head">' + ic('globe') + '<h2>' + (full ? 'Network activity' : demoOn() ? 'Global threat map' : 'Threat map') + '</h2><span class="spacer"></span><span class="live ' + ls.cls + '">' + ls.label + '</span></div>' +
      '<div class="map-wrap"><div class="map" id="mapEl"></div><div class="map-empty"' + (sg.sites.length ? ' hidden' : '') + '><b>No sites placed yet</b><span>Add <code>"site": "Kuala Lumpur"</code> (or any town, or <code>lat</code>/<code>lon</code>) to a monitor in <code>monitors.json</code>, or set a site on a browser monitor.</span></div></div>' +
      '<div class="card-foot"><span class="lg"><i class="dotst up"></i>Up</span><span class="lg"><i class="dotst slow"></i>Degraded</span><span class="lg"><i class="dotst down"></i>Down</span>' + (hubNode() ? '<span class="lg"><i class="dotst hub"></i>Hub</span>' : '') + (sg.routes.length ? '<span class="lg"><i class="dotst threat"></i>Threat origin</span>' : '') +
      '<span class="spacer"></span>' + scopeSeg(sg) + (full ? '<button class="icon-btn sq" id="mapOut" aria-label="Zoom out">' + ic('minus') + '</button><button class="icon-btn sq" id="mapIn" aria-label="Zoom in">' + ic('plus') + '</button><button class="icon-btn sq" id="mapFit" aria-label="Fit all sites">' + ic('target') + '</button>'
        : '<a class="icon-btn sq" href="#/map" aria-label="Open full map">' + ic('expand') + '</a>') + '</div></div>';
  }
  function effScope(sg) { var sc = S.settings.mapScope || 'auto'; return sc === 'auto' ? (sg.routes.length || !sg.sites.length ? 'world' : 'region') : sc; }
  function scopeSeg(sg) {
    var e = effScope(sg);
    return '<div class="seg sm" role="group" aria-label="Map area"><button data-scope="world" class="' + (e === 'world' ? 'on' : '') + '" aria-pressed="' + (e === 'world') + '">World</button>' +
      '<button data-scope="region" class="' + (e === 'region' ? 'on' : '') + '" aria-pressed="' + (e === 'region') + '">Region</button></div>';
  }
  function bindMap(full) {
    mountMap($('#mapEl'), full);
    app.querySelectorAll('[data-scope]').forEach(function (b) {
      b.onclick = function () {
        S.settings.mapScope = b.getAttribute('data-scope'); save();
        if (mapInst) mapInst.setScope(S.settings.mapScope);
        app.querySelectorAll('[data-scope]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      };
    });
    if (full) { $('#mapIn').onclick = function () { mapInst.zoomBy(1.6); }; $('#mapOut').onclick = function () { mapInst.zoomBy(1 / 1.6); }; $('#mapFit').onclick = function () { mapInst.fit(); }; }
  }

  // ---------- pages ----------
  function feedList(list, n) {
    if (!list.length) return '<p class="empty">No events yet.</p>';
    return '<ul class="feed">' + list.slice(0, n).map(function (e) {
      return '<li><button class="feed-btn" data-detail="' + detKey({ ev: e }) + '">' + evIcon(e) + '<div class="feed-main"><b>' + esc(e.title) + '</b><span class="mono dim">' + esc(e.sub || '') + '</span></div><time class="mono dim">' + hhmm(e.t) + '</time></button></li>';
    }).join('') + '</ul>';
  }
  function rowActions(a) {
    if (a.soc) {
      var me = SOC.me ? SOC.me.user : '';
      return (a.status !== 'resolved' && !a.assignee && can('assign_self') ? '<button class="btn sm ghost" data-take="1">Take</button>' : '') +
        (a.status === 'open' && can('ack') ? '<button class="btn sm ghost" data-ack="1">Acknowledge</button>' : '') +
        (a.status !== 'resolved' && can('resolve') ? '<button class="btn sm ghost" data-res="1">Resolve</button>' : '') +
        (a.status === 'resolved' && can('reopen') ? '<button class="btn sm ghost" data-reopen="1">Reopen</button>' : '') +
        (can('comment') ? '<button class="btn sm ghost" data-note="1">Comment</button>' : '') + (a.assignee === me && a.status !== 'resolved' ? '' : '');
    }
    return (a.status === 'open' ? '<button class="btn sm ghost" data-ack="1">Acknowledge</button>' : '') +
      (a.status !== 'resolved' ? '<button class="btn sm ghost" data-res="1">Resolve</button>' : (a.end ? '' : '<button class="btn sm ghost" data-reopen="1">Reopen</button>')) +
      '<button class="btn sm ghost" data-note="1" aria-label="Add note">Note</button>';
  }
  function alertRows(list, actions) {
    var showAssignee = socOn();
    return list.map(function (a) {
      return '<tr data-aid="' + esc(a.id) + '"><td><button class="row-link" data-detail="' + detKey({ alert: a }) + '">' + esc(a.title) + '</button>' + (a.detail && a.detail !== a.title ? '<div class="dim small">' + esc(a.detail) + '</div>' : '') +
        (a.triage && a.triage.note ? '<div class="small note-inline">' + ic('sliders') + esc(a.triage.note) + '</div>' : '') + (a.count > 1 ? '<div class="dim small">×' + a.count.toLocaleString() + ' · last ' + hhmm(a.last) + '</div>' : '') + '</td>' +
        '<td>' + sevPill(a.severity) + '</td><td class="mono">' + esc(a.asset || '—') + '</td><td class="mono dim nowrap">' + hhmm(a.t, true) + '</td><td>' + statusPill(a.status) + '</td>' +
        (showAssignee ? '<td>' + (a.soc ? (a.assignee ? '<span class="assignee">' + esc(a.assignee) + '</span>' : '<span class="dim">Unassigned</span>') : '<span class="dim small">This device</span>') + '</td>' : '') +
        (actions ? '<td class="nowrap">' + rowActions(a) + '</td>' : '') + '</tr>';
    }).join('');
  }

  // The availability and IPsec entries are illustrative fixtures, never live measurements.
  function pocAssessment(oa, start) {
    var checks = [240, 240, 228, 234, 240, 240], total = checks.length * 240, passed = sum(checks);
    var levels = ['critical', 'high', 'medium', 'low', 'info'];
    var current = oa.filter(function (alert) { return alert.t >= start; });
    function bar(label, value, max, display) {
      return '<div class="poc-stat"><span>' + label + '</span><meter min="0" max="' + max + '" value="' + value +
        '" aria-label="' + label + '"></meter><strong>' + display + '</strong></div>';
    }
    return '<section class="card poc-panel" aria-labelledby="poc-title"><header class="poc-head"><div>' +
      '<h2 id="poc-title">POC APN assessment</h2><p>Availability, alert priority and encrypted transfer evidence</p></div>' +
      '<span class="demo-tag">Sample data only</span></header><div class="poc-grid">' +
      '<section><h3>Availability trend</h3><p><strong class="poc-number">' + (passed / total * 100).toFixed(2) + '%</strong> · ' +
      passed.toLocaleString('en-US') + ' of ' + total.toLocaleString('en-US') + ' checks OK</p>' +
      '<p class="poc-note">24-hour fixture · MYT · independent of the time filter</p>' +
      checks.map(function (n, i) {
        var label = String(i * 4).padStart(2, '0') + '–' + String((i + 1) * 4).padStart(2, '0') + ' MYT';
        return bar(label, n, 240, (n / 240 * 100).toFixed(1) + '%');
      }).join('') + '</section>' +
      '<section><h3>Alerts by severity</h3><p>' + current.length + ' active demo alert' + (current.length === 1 ? '' : 's') + ' in this period</p>' +
      levels.map(function (level) {
        var n = current.filter(function (alert) { return alert.severity === level; }).length;
        return bar(level.charAt(0).toUpperCase() + level.slice(1), n, Math.max(current.length, 1), n);
      }).join('') + '</section>' +
      '<section><h3>Encryption evidence</h3><p><strong class="poc-number">3 / 3</strong> · simulated checks passed</p>' +
      '<ul><li>Encrypted transfer completed</li><li>Source and destination hashes matched</li>' +
      '<li>Transfer blocked with IPsec off</li></ul><p class="poc-note">Lumut ↔ SOC ↔ Lok Kawi · AES-GCM example only. No encryption test was run by this dashboard.</p></section>' +
      '</div><footer class="poc-analysis"><h3>What to investigate</h3>' +
      '<p>Review critical and high alerts first. Verify whether the activity was expected.</p>' +
      '<p>' + (total - passed) + ' sample checks failed between 08:00 and 16:00 MYT. Review service logs before assigning a cause. ' +
      'The no-fallback example applies only to the test scenario.</p></footer></section>';
  }

  // ---------- overview statistics cards ----------
  var TYPE_COL = { blocked: '--bad', detection: '--warn', auth: '--ok', crypto: '--violet', policy: '--teal', health: '--info', traffic: '--threat' };
  var SEV_COL = { critical: '--bad', high: '--warn', medium: '--info', low: '--dim' };
  function statCard(icon, title, body, link) {
    return '<div class="card flush stat-card"><div class="card-head">' + ic(icon) + '<h2>' + title + '</h2><span class="spacer"></span>' + (link ? '<a class="btn sm ghost" href="' + link[0] + '">' + link[1] + '</a>' : '') + '</div><div class="stat-body">' + body + '</div></div>';
  }
  function hbars(rows, colVar, fmt) {  // rows: [label, value, sub?, colour var?]
    if (!rows.length) return '<p class="empty">No data in this period.</p>';
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1;
    return '<ul class="hbars">' + rows.map(function (r) {
      return '<li><span class="hb-l">' + r[0] + (r[2] ? '<small>' + r[2] + '</small>' : '') + '</span><span class="hb-t"><i style="width:' + Math.max(2, r[1] / max * 100).toFixed(1) + '%;background:var(' + (r[3] || colVar) + ')"></i></span><b>' + (fmt ? fmt(r[1]) : r[1].toLocaleString()) + '</b></li>';
    }).join('') + '</ul>';
  }
  function volumeChart(recs, cur) {
    var n = cur.n.length, types = Object.keys(LOG_TYPES), b = [], i, max = 1;
    for (i = 0; i < n; i++) { b.push({}); }
    recs.forEach(function (r) { var k = Math.floor((r.t - cur.start) / cur.step); if (k >= 0 && k < n) b[k][r.type] = (b[k][r.type] || 0) + 1; });
    b.forEach(function (x) { var t = 0; for (var k in x) t += x[k]; x._t = t; if (t > max) max = t; });
    var W = 720, H = 190, pad = 22, bw = (W - pad) / n, nice = Math.ceil(max / 5) * 5 || 5, svg = '';
    for (i = 0; i <= 4; i++) { var y = H - 18 - (H - 30) * i / 4; svg += '<line x1="' + pad + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="0" y="' + (y + 3) + '" class="ax">' + Math.round(nice * i / 4) + '</text>'; }
    b.forEach(function (x, k) {
      var y0 = H - 18;
      types.forEach(function (t) {
        if (!x[t]) return; var h = x[t] / nice * (H - 30);
        svg += '<rect x="' + (pad + k * bw + bw * 0.18).toFixed(1) + '" y="' + (y0 - h).toFixed(1) + '" width="' + (bw * 0.64).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="var(' + TYPE_COL[t] + ')"><title>' + LOG_TYPES[t][0] + ': ' + x[t] + '</title></rect>';
        y0 -= h;
      });
      if (k % Math.ceil(n / 8) === 0) svg += '<text x="' + (pad + k * bw + bw / 2) + '" y="' + (H - 3) + '" class="ax" text-anchor="middle">' + hhmm(cur.start + k * cur.step) + '</text>';
    });
    var tot = {}; recs.forEach(function (r) { if (r.t >= cur.start) tot[r.type] = (tot[r.type] || 0) + 1; });
    return '<svg class="vchart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Security events over time by type">' + svg + '</svg>' +
      '<div class="legend">' + types.filter(function (t) { return tot[t]; }).map(function (t) { return '<span><i style="background:var(' + TYPE_COL[t] + ')"></i>' + LOG_TYPES[t][0] + ' <b>' + tot[t].toLocaleString() + '</b></span>'; }).join('') + '</div>';
  }
  function donut(parts, centre, sub) {  // parts: [label, value, colour var]
    var total = sum(parts.map(function (p) { return p[1]; })), C = 2 * Math.PI * 42, off = 0, arcs = '';
    parts.forEach(function (p) {
      if (!p[1]) return; var len = p[1] / total * C;
      arcs += '<circle cx="60" cy="60" r="42" fill="none" stroke="var(' + p[2] + ')" stroke-width="14" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)"/>';
      off += len;
    });
    return '<div class="donut-wrap"><svg viewBox="0 0 120 120" class="donut"><circle cx="60" cy="60" r="42" fill="none" stroke="var(--panel2)" stroke-width="14"/>' + arcs +
      '<text x="60" y="58" text-anchor="middle" class="d-v">' + centre + '</text><text x="60" y="75" text-anchor="middle" class="d-s">' + sub + '</text></svg>' +
      '<ul class="d-leg">' + parts.map(function (p) { return '<li><i style="background:var(' + p[2] + ')"></i>' + p[0] + '<b>' + p[1] + '</b><span class="dim">' + (total ? Math.round(p[1] / total * 100) : 0) + '%</span></li>'; }).join('') + '</ul></div>';
  }
  function siteHealth(assets) {
    var g = {};
    assets.forEach(function (a) {
      var k = a.site ? a.site.name : 'Unassigned', x = g[k] || (g[k] = { n: 0, up: 0, slow: 0, down: 0, ut: [], ms: [] });
      x.n++; if (a.status === 'down') x.down++; else if (a.status === 'slow') x.slow++; else if (a.status === 'up') x.up++;
      if (a.uptime != null) x.ut.push(a.uptime); if (a.ms != null && a.status !== 'down') x.ms.push(a.ms);
    });
    var rows = Object.keys(g).map(function (k) { var x = g[k]; x.name = k; x.avail = x.ut.length ? sum(x.ut) / x.ut.length : null; x.lat = x.ms.length ? sum(x.ms) / x.ms.length : null; return x; })
      .sort(function (a, b) { return b.down - a.down || b.slow - a.slow || (a.avail || 100) - (b.avail || 100) || b.n - a.n; });
    if (!rows.length) return '<p class="empty">No monitored assets yet.</p>';
    return '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Site</th><th>Assets</th><th>Status</th><th>Availability (24h)</th><th>Avg response</th></tr></thead><tbody>' +
      rows.map(function (x) {
        var st = x.down ? '<span class="bad">● ' + x.down + ' down</span>' : x.slow ? '<span class="warn">● ' + x.slow + ' degraded</span>' : '<span class="ok">● All up</span>';
        var av = x.avail == null ? '<span class="dim">—</span>' : '<span class="av"><span class="hb-t"><i style="width:' + Math.max(2, x.avail) + '%;background:var(' + (x.avail >= 99.5 ? '--ok' : x.avail >= 97 ? '--warn' : '--bad') + ')"></i></span>' + x.avail.toFixed(x.avail === 100 ? 0 : 2) + '%</span>';
        return '<tr><td><b>' + esc(x.name) + '</b></td><td class="mono">' + x.n + '</td><td>' + st + '</td><td>' + av + '</td><td class="mono">' + (x.lat == null ? '—' : Math.round(x.lat) + ' ms') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function cryptoStatus(assets, recs, alerts, start) {
    var enc = assets.filter(function (a) { return a.type === 'encryptor'; }), cr = recs.filter(function (r) { return r.type === 'crypto' && r.t >= start; });
    var up = enc.filter(function (a) { return a.status === 'up' || a.status === 'slow'; }).length;
    var ca = alerts.filter(function (a) { return a.status !== 'resolved' && ((a.rec && a.rec.type === 'crypto') || /encrypt|tunnel|key|tamper|crypto|cert/i.test(a.title)); });
    var kinds = {}; cr.forEach(function (r) { kinds[r.title] = (kinds[r.title] || 0) + 1; });
    return '<div class="enc-tiles"><div><span class="dim small">Encryptors online</span><b class="' + (enc.length && up < enc.length ? 'bad' : enc.some(function (a) { return a.status === 'slow'; }) ? 'warn' : 'ok') + '">' + up + ' / ' + enc.length + '</b></div>' +
      '<div><span class="dim small">Encryption events</span><b>' + cr.length.toLocaleString() + '</b></div><div><span class="dim small">Open crypto alerts</span><b class="' + (ca.length ? 'bad' : 'ok') + '">' + ca.length + '</b></div></div>' +
      (enc.length ? '<ul class="enc-list">' + enc.map(function (a) {
        var cls = a.status === 'down' ? 'bad' : a.status === 'slow' ? 'warn' : 'ok';
        return '<li><span class="' + cls + '">●</span><b>' + esc(a.name) + '</b><span class="mono dim">' + esc(a.id) + '</span><span class="dim">' + (a.site ? esc(a.site.name) : '') + '</span><span class="' + cls + ' small">' + (a.status === 'down' ? 'Down' : a.status === 'slow' ? 'Degraded' : 'Up') + '</span></li>';
      }).join('') + '</ul>' : '<p class="dim small">No encryptors registered. Add them as assets with type <code>encryptor</code>.</p>') +
      hbars(Object.keys(kinds).map(function (k) { return [esc(k), kinds[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 4), '--violet');
  }

  // ---------- showcase: security posture, crypto network, attack scenario, wall display ----------
  function scoreLabel(s) { return s >= 90 ? ['Secure', 'ok'] : s >= 75 ? ['Guarded', 'teal'] : s >= 60 ? ['Elevated', 'warn'] : ['At risk', 'bad']; }
  var PEN = { critical: 25, high: 12, medium: 5, low: 2 };
  function postureScore(assets, alerts, recs) {
    var enc = assets.filter(function (a) { return a.type === 'encryptor'; });
    var encS = enc.length ? enc.reduce(function (t, a) { return t + (a.status === 'up' ? 1 : a.status === 'slow' ? 0.5 : 0); }, 0) / enc.length * 100 : 100;
    var open = alerts.filter(function (a) { return a.status !== 'resolved'; });
    var alS = Math.max(0, 100 - sum(open.map(function (a) { return (PEN[a.severity] || 2) * (a.status === 'ack' ? 0.5 : 1); })));
    var avS = assets.length ? assets.filter(function (a) { return a.status === 'up' || a.status === 'slow'; }).length / assets.length * 100 : 100;
    var day = Date.now() - 86400000, seen = {};
    recs.forEach(function (r) { if (r.t >= day) seen[r.asset] = 1; });
    var cvS = assets.length ? assets.filter(function (a) { return seen[a.id] || seen[a.name] || a.status === 'up' || a.status === 'slow'; }).length / assets.length * 100 : 100;
    var parts = [['Encryption', encS, 30, 'lock'], ['Open alerts', alS, 30, 'alert'], ['Availability', avS, 25, 'server'], ['Log coverage', cvS, 15, 'activity']];
    var score = Math.round(sum(parts.map(function (p) { return p[1] * p[2]; })) / 100);
    // 7-day trend: replay the alert component per day; other components as they are now
    var trend = [];
    for (var d = 6; d >= 0; d--) {
      if (!d) { trend.push(score); break; }
      var end = Date.now() - d * 86400000, st = end - 86400000;
      var raised = alerts.filter(function (a) { return a.t >= st && a.t < end; });
      var a2 = Math.max(0, 100 - sum(raised.map(function (a) { return (PEN[a.severity] || 2) * 0.6; })));
      trend.push(Math.round((encS * 30 + a2 * 30 + Math.min(100, avS + 4) * 25 + cvS * 15) / 100));
    }
    return { score: score, parts: parts, trend: trend, open: open };
  }
  function gauge(score) {
    var lb = scoreLabel(score), C = Math.PI * 80, len = C * score / 100;
    return '<div class="gauge"><svg viewBox="0 0 200 116" role="img" aria-label="Security posture ' + score + ' of 100"><path d="M20 104a80 80 0 0 1 160 0" fill="none" stroke="var(--panel2)" stroke-width="16" stroke-linecap="round"/>' +
      '<path d="M20 104a80 80 0 0 1 160 0" fill="none" stroke="var(--' + lb[1] + ')" stroke-width="16" stroke-linecap="round" stroke-dasharray="' + len.toFixed(1) + ' ' + C.toFixed(1) + '"/>' +
      '<text x="100" y="92" text-anchor="middle" class="g-v">' + score + '</text><text x="100" y="111" text-anchor="middle" class="g-s">of 100</text></svg><span class="pill ' + lb[1] + '">' + lb[0] + '</span></div>';
  }
  function postureCard(assets, alerts, recs) {
    var p = postureScore(assets, alerts, recs), c = getComputedStyle(document.documentElement);
    var issues = p.open.slice().sort(function (a, b) { return SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || b.t - a.t; }).slice(0, 3);
    var d = p.trend[p.trend.length - 1] - p.trend[0];
    return '<div class="card posture-card"><div class="pc-gauge"><div class="pc-title">' + ic('shieldCheck') + '<h2>Security posture</h2></div>' + gauge(p.score) + '</div>' +
      '<div class="pc-parts"><div class="pc-sub">What makes up the score</div>' + p.parts.map(function (x) {
        var v = Math.round(x[1]), col = v >= 90 ? '--ok' : v >= 70 ? '--warn' : '--bad';
        return '<div class="pc-row">' + ic(x[3]) + '<span>' + x[0] + ' <small class="dim">' + x[2] + '%</small></span><span class="hb-t"><i style="width:' + Math.max(2, v) + '%;background:var(' + col + ')"></i></span><b>' + v + '</b></div>';
      }).join('') + '</div>' +
      '<div class="pc-side"><div class="pc-sub">7-day trend <span class="delta ' + (d >= 0 ? 'ok' : 'bad') + '">' + (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d) + '</span></div>' +
        '<div class="pc-spark">' + sparkSvg(p.trend, c.getPropertyValue('--teal').trim(), { floor: Math.min.apply(null, p.trend) - 5, min: 100 }) + '</div>' +
        '<div class="pc-sub">Needs attention</div>' + (issues.length ? '<ul class="pc-issues">' + issues.map(function (a) {
          return '<li><span class="sev-pill ' + a.severity + '">' + a.severity + '</span><span>' + esc(a.title) + '</span></li>'; }).join('') + '</ul>' : '<p class="ok small">● Nothing open. All clear.</p>') + '</div></div>';
  }
  function showBar() {
    return '<div class="show-bar">' + (demoOn() ? '<button class="btn sm" id="scnBtn"' + (SCN.run ? ' disabled' : '') + '>' + ic('play') + (SCN.run ? 'Scenario running…' : 'Run attack scenario') + '</button>' : '') +
      '<button class="btn sm ghost" id="kioskBtn">' + ic('tv') + 'Wall display</button></div>';
  }
  function bindShow() {
    var b = $('#scnBtn'); if (b) b.onclick = startScenario;
    var k = $('#kioskBtn'); if (k) k.onclick = function () { kiosk(true); };
  }

  // crypto network data (demo extras or derived from assets and logs)
  function socSiteName() { var h = hubNode(); return h ? h.name : null; }
  function cryptoNet() {
    var assets = allAssets(), enc = assets.filter(function (a) { return a.type === 'encryptor'; }), byId = {};
    enc.forEach(function (a) { byId[a.id] = a; });
    var x = demoOn() ? demoData().crypto : null, pairs = [];
    if (x) pairs = x.tunnels.filter(function (p) { return byId[p[0]] && byId[p[1]]; });
    else for (var i = 0; i < enc.length && enc.length <= 5; i++) for (var j = i + 1; j < enc.length; j++) pairs.push([enc[i].id, enc[j].id]);
    var oa = openAlerts();
    var tunnels = pairs.map(function (p) {
      var a = byId[p[0]], b = byId[p[1]], st = a.status === 'down' || b.status === 'down' ? 'down' : a.status === 'slow' || b.status === 'slow' ? 'slow' : a.status === 'up' && b.status === 'up' ? 'up' : 'pending';
      return { a: a, b: b, status: st, ms: st === 'down' ? null : Math.max(a.ms || 0, b.ms || 0) };
    });
    var tamperRe = /tamper|chassis|zeroi|firmware|power loss|self-test fail/i;
    var tamper = x ? x.tamper : logRecords().filter(function (r) { return r.type === 'crypto' && tamperRe.test(r.title); }).slice(0, 12).map(function (r) {
      return { t: r.t, id: r.asset, title: r.title, level: r.severity === 'info' ? 'info' : 'warning', note: r.city || '' }; });
    return { enc: enc, byId: byId, tunnels: tunnels, keys: x ? x.keys : [], tamper: tamper, oa: oa };
  }
  var ST_TXT = { up: 'Up', slow: 'Degraded', down: 'Down', pending: 'Unknown' }, ST_CLS = { up: 'ok', slow: 'warn', down: 'bad', pending: 'dim' }, ST_VAR = { up: '--ok', slow: '--warn', down: '--bad', pending: '--dim' };
  function siteShort(n) { return String(n || '').replace(/^Pangkalan TLDM /, '').replace(/^Kem /, ''); }
  function topoSvg(net) {
    var soc = socSiteName(), enc = net.enc.slice();
    if (!enc.length) return '<p class="empty">No encryptors registered. Add assets with type <code>encryptor</code>.</p>';
    var hubE = enc.filter(function (a) { return a.site && soc && a.site.name === soc; })[0] || enc[0], rest = enc.filter(function (a) { return a !== hubE; });
    var W = 640, H = 345, pos = {};
    pos[hubE.id] = [W / 2, 92];
    rest.forEach(function (a, i) { pos[a.id] = [rest.length === 1 ? W / 2 : 110 + i * (W - 220) / (rest.length - 1), 262]; });
    var s = '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--info)"/></marker></defs>';
    net.tunnels.forEach(function (t) {
      var p = pos[t.a.id], q = pos[t.b.id]; if (!p || !q) return;
      var mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2 + (p[1] === q[1] ? 18 : 0);
      s += '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '" class="tun ' + t.status + '" stroke="var(' + ST_VAR[t.status] + ')"/>' +
        '<g class="tl"><rect x="' + (mx - 46) + '" y="' + (my - 11) + '" width="92" height="22" rx="11"/><text x="' + mx + '" y="' + (my + 4) + '" text-anchor="middle" fill="var(' + ST_VAR[t.status] + ')">' + (t.status === 'down' ? 'DOWN' : t.ms != null ? t.ms.toLocaleString() + ' ms' : ST_TXT[t.status]) + '</text></g>';
    });
    // agent log feeds to the SOC (syslog / SNMP over the management network)
    rest.forEach(function (a) {
      var p = pos[a.id], q = pos[hubE.id], dx = p[0] < q[0] ? -60 : p[0] > q[0] ? 60 : 0;
      s += '<path d="M' + (p[0] + dx * 0.4) + ' ' + (p[1] - 30) + ' Q ' + (p[0] + dx) + ' ' + ((p[1] + q[1]) / 2) + ' ' + (q[0] + dx * 0.5) + ' ' + (q[1] + 26) + '" class="feed" marker-end="url(#arr)"/>';
    });
    enc.forEach(function (a) {
      var p = pos[a.id], hub = a === hubE;
      s += '<g class="tn ' + a.status + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (hub ? 30 : 26) + '" stroke="var(' + ST_VAR[a.status] + ')"/>' +
        '<g transform="translate(' + (p[0] - 11) + ' ' + (p[1] - 11) + ') scale(0.92)" stroke="var(' + ST_VAR[a.status] + ')" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11h14v10H5z"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></g>' +
        '<text x="' + p[0] + '" y="' + (p[1] + (hub ? -58 : 46)) + '" text-anchor="middle" class="tn-n">' + esc(hub && soc ? 'SOC server · ' + soc : a.site ? a.site.name : a.name) + '</text>' +
        '<text x="' + p[0] + '" y="' + (p[1] + (hub ? -42 : 61)) + '" text-anchor="middle" class="tn-s">' + esc(a.id) + ' · ' + ST_TXT[a.status] + '</text></g>';
    });
    return '<svg class="topo" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Encrypted network topology">' + s + '</svg>' +
      '<div class="legend"><span><i style="background:var(--ok)"></i>Tunnel up</span><span><i style="background:var(--warn)"></i>Degraded</span><span><i style="background:var(--bad)"></i>Down</span><span><i class="dash"></i>Agent log feed to SOC (syslog 5514 · SNMP 1162)</span></div>';
  }
  function tunnelMatrix(net) {
    if (net.enc.length < 2) return '<p class="empty">Needs at least two encryptors.</p>';
    function cell(a, b) {
      if (a === b) return '<td class="tm-self">—</td>';
      var t = net.tunnels.filter(function (x) { return (x.a === a && x.b === b) || (x.a === b && x.b === a); })[0];
      if (!t) return '<td class="tm-na">no tunnel</td>';
      return '<td class="tm ' + t.status + '"><b>' + ST_TXT[t.status] + '</b><small>' + (t.ms != null ? t.ms.toLocaleString() + ' ms' : 'no traffic') + '</small></td>';
    }
    var soc = socSiteName(), nm = function (a) { return esc(a.site ? (a.site.name === soc ? 'SOC' : siteShort(a.site.name)) : a.name); };
    var up = net.tunnels.filter(function (t) { return t.status === 'up'; }).length;
    return '<div class="tm-sum"><b>' + up + ' / ' + net.tunnels.length + '</b> tunnels fully up</div><div class="tbl-wrap"><table class="tmatrix"><thead><tr><th></th>' + net.enc.map(function (a) { return '<th>' + nm(a) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      net.enc.map(function (a) { return '<tr><th>' + nm(a) + '</th>' + net.enc.map(function (b) { return cell(a, b); }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function keyTable(net) {
    if (!net.keys.length) return '<p class="empty">Key and certificate data appears here once the Asperiq central management system forwards key events (rekey, certificate status) to the SOC.</p>';
    return '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Encryptor</th><th>Site</th><th>Key age</th><th>Next rekey</th><th>Certificate</th><th>Cipher</th></tr></thead><tbody>' + net.keys.map(function (k) {
      var a = net.byId[k.id] || {}, left = Math.max(0, Math.round((k.nextRekey - Date.now()) / 86400000)), kcls = left <= 3 ? 'bad' : left <= 7 ? 'warn' : 'ok';
      var ccls = k.certDays <= 30 ? 'bad' : k.certDays <= 90 ? 'warn' : 'ok', pct = Math.min(100, k.keyAge / k.rekeyDays * 100);
      return '<tr><td><b>' + esc(a.name || k.id) + '</b><div class="mono dim small">' + esc(k.id) + '</div></td><td>' + esc(a.site ? siteShort(a.site.name) : '') + '</td>' +
        '<td><span class="av"><span class="hb-t"><i style="width:' + Math.max(3, pct).toFixed(0) + '%;background:var(--' + kcls + ')"></i></span>' + k.keyAge + ' d</span></td>' +
        '<td class="' + kcls + '">in ' + left + ' day' + (left === 1 ? '' : 's') + '</td><td class="' + ccls + '">' + k.certDays + ' days left</td><td class="mono small">' + esc(k.algo) + '<div class="dim">' + esc(k.kx) + '</div></td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function tamperList(net) {
    if (!net.tamper.length) return '<p class="empty">No tamper, zeroise or firmware events received.</p>';
    var cls = { warning: 'warn', ok: 'ok', info: 'info', critical: 'bad' };
    return '<ul class="tamper">' + net.tamper.slice().sort(function (a, b) { return b.t - a.t; }).map(function (e) {
      var a = net.byId[e.id] || {};
      return '<li><span class="t-dot ' + (cls[e.level] || 'info') + '"></span><div><b>' + esc(e.title) + '</b> <span class="dim">· ' + esc(a.name || e.id) + '</span><div class="dim small">' + esc(e.note) + '</div></div><span class="dim small mono">' + ago(e.t) + '</span></li>';
    }).join('') + '</ul>';
  }
  function agentFeeds() {
    var recs = logRecords(), now = Date.now(), day = now - 86400000, g = {}, soc = socSiteName();
    allAssets().forEach(function (a) { if (a.site) g[a.site.name] = g[a.site.name] || { name: a.site.name, n: 0, last: 0, b: new Array(24).fill(0), assets: 0 }; if (a.site) g[a.site.name].assets++; });
    recs.forEach(function (r) {
      if (r.t < day || !r.city || !g[r.city]) return;
      var x = g[r.city]; x.n++; if (r.t > x.last) x.last = r.t; x.b[Math.min(23, Math.floor((r.t - day) / 3600000))]++;
    });
    var rows = Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return (a.name === soc) - (b.name === soc) || b.n - a.n; });
    if (!rows.length) return '<p class="empty">No sites yet.</p>';
    var c = getComputedStyle(document.documentElement).getPropertyValue('--info').trim();
    return '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Site</th><th>Role</th><th>Devices</th><th>Events (24h)</th><th>Last event</th><th>Feed</th><th>Activity (24h)</th></tr></thead><tbody>' + rows.map(function (x) {
      var silent = !x.last || now - x.last > 6 * 3600000;
      return '<tr><td><b>' + esc(x.name) + '</b></td><td>' + (x.name === soc ? 'SOC server' : 'Agent site') + '</td><td class="mono">' + x.assets + '</td><td class="mono">' + x.n.toLocaleString() + '</td><td class="mono">' + (x.last ? ago(x.last) : '—') + '</td>' +
        '<td>' + (silent ? '<span class="bad">● Silent</span>' : '<span class="ok">● Receiving</span>') + '</td><td class="feed-spark">' + sparkSvg(x.b, c) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  views.crypto = function () {
    var net = cryptoNet(), encUp = net.enc.filter(function (a) { return a.status === 'up' || a.status === 'slow'; }).length;
    var tUp = net.tunnels.filter(function (t) { return t.status === 'up'; }).length;
    var due = net.keys.filter(function (k) { return k.nextRekey - Date.now() <= 7 * 86400000; }).length, certs = net.keys.filter(function (k) { return k.certDays <= 30; }).length;
    var tam = net.tamper.filter(function (e) { return e.t >= Date.now() - 30 * 86400000 && e.level !== 'ok'; }).length;
    function tile(label, v, cls, sub) { return '<div class="card ctile"><span class="dim small">' + label + '</span><b class="' + cls + '">' + v + '</b><span class="dim small">' + sub + '</span></div>'; }
    return pageHead('Crypto network', 'Encrypted links between ' + (demoOn() ? 'Pangkalan TLDM Lumut, Kem Lok Kawi and the SOC at Mindef KL' : 'your sites') + ': tunnels, keys, certificates and device tamper events.', false) + showBar() +
      '<div class="ctiles">' + tile('Encryptors online', encUp + ' / ' + net.enc.length, encUp < net.enc.length ? 'bad' : 'ok', net.enc.filter(function (a) { return a.status === 'slow'; }).length + ' degraded') +
        tile('Tunnels up', tUp + ' / ' + net.tunnels.length, tUp < net.tunnels.length ? 'warn' : 'ok', 'site-to-site links') +
        tile('Rekey due ≤ 7 days', net.keys.length ? due : '—', due ? 'warn' : 'ok', 'session keys') +
        tile('Certificates ≤ 30 days', net.keys.length ? certs : '—', certs ? 'bad' : 'ok', 'device certificates') +
        tile('Tamper events (30 d)', tam, tam ? 'warn' : 'ok', 'chassis, power, zeroise') + '</div>' +
      '<div class="split">' + statCard('lock', 'Encrypted network topology', topoSvg(net), null) + statCard('layers', 'Tunnel matrix', tunnelMatrix(net), null) + '</div>' +
      '<div class="split">' + statCard('key', 'Key & certificate lifecycle', keyTable(net), null) + statCard('shield', 'Tamper & zeroise events', tamperList(net), ['#/events?type=crypto', 'Crypto events']) + '</div>' +
      statCard('activity', 'Agent log feeds to the SOC', agentFeeds(), ['#/sources', 'Data sources']);
  };

  // live attack scenario (demo only): plays a short incident through the real views
  var SCN = { run: false, step: -1, timer: null, recs: [] };
  var SCN_IP = '172.16.40.77';
  var SCN_STEPS = [
    ['Port scan detected at Kem Lok Kawi', { type: 'detection', severity: 'medium', title: 'Port scan detected from ' + SCN_IP, asset: 'fw-lkw-01', count: 1 }],
    ['12 failed logins on the Lok Kawi log agent', { type: 'detection', severity: 'high', title: 'Repeated authentication failures (12)', asset: 'agent-lkw-01', alert: true }],
    ['Firewall blocked the attacking source', { type: 'blocked', severity: 'high', title: 'Brute-force source blocked', asset: 'fw-lkw-01', count: 46 }],
    ['Encrypted tunnel Kem Lok Kawi ↔ SOC dropped', { type: 'crypto', severity: 'critical', title: 'Encrypted tunnel down: Kem Lok Kawi ↔ SOC', asset: 'iqn-lkw-01', alert: true }, 'down'],
    ['Email alert sent to the SOC duty officer', null, null, 'mail'],
    ['Analyst acknowledged the alerts', null, null, 'ack'],
    ['Source isolated, tunnel re-established, keys renewed', { type: 'crypto', severity: 'info', title: 'Encrypted tunnel established', asset: 'iqn-lkw-01' }, 'up', 'resolve']
  ];
  function scnMon(id) { return (demoData().status.monitors || []).filter(function (m) { return m.id === id; })[0]; }
  function startScenario() {
    if (SCN.run || !demoOn()) return;
    SCN.run = true; SCN.step = -1; SCN.recs = [];
    if (route() !== '' && route() !== 'crypto') location.hash = '#/';
    scnPanel(); render(); SCN.timer = setInterval(scnNext, 4000); setTimeout(scnNext, 600);
  }
  function scnNext() {
    var s = SCN_STEPS[++SCN.step];
    if (!s) { clearInterval(SCN.timer); SCN.run = false; scnPanel(); render(); setTimeout(function () { if (!SCN.run) scnPanel(true); }, 15000); return; }
    var site = window.SentinelDemo.sites.b;
    if (s[1]) {
      var r = Object.assign({ id: 'DEMO-S' + Date.now() + SCN.step, t: Date.now(), city: site, origin: s[1].type === 'crypto' ? '' : SCN_IP, alert: false, count: 1 }, s[1]);
      demoData().logs.unshift(r); SCN.recs.push(r);
    }
    var m = scnMon('iqn-lkw-01');
    if (m && s[2] === 'down') { m.status = 'down'; m.slow = false; m.ms = null; m.error = 'tunnel down'; }
    if (m && s[2] === 'up') { m.status = 'up'; m.slow = false; m.ms = 66; m.error = null; m.since = Math.floor(Date.now() / 1000); }
    if (s[3] === 'ack' || s[3] === 'resolve') demoData().logs.forEach(function (r) {
      if (!r.alert || r.resolved || !(SCN.recs.indexOf(r) >= 0 || /Kem Lok Kawi/.test(r.title))) return;
      if (s[3] === 'ack') r.ack = true; else { r.resolved = true; r.resolvedAt = Date.now(); }
    });
    toast(s[0]);
    scnPanel();
    var rt = route(); if (rt === '' || rt === 'crypto' || rt === 'events' || rt === 'alerts' || rt === 'map') render(); else refreshChrome();
  }
  function scnPanel(close) {
    var p = $('#scnPanel');
    if (close || (!SCN.run && SCN.step < 0)) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('div'); p.id = 'scnPanel'; p.className = 'scn-panel'; p.setAttribute('role', 'status'); document.body.appendChild(p); }
    var done = !SCN.run;
    p.innerHTML = '<div class="scn-h">' + ic('play') + '<b>Attack scenario</b><span class="demo-tag">Simulated</span><span class="spacer"></span><button class="icon-btn sq" id="scnX" aria-label="Close">' + ic('x') + '</button></div>' +
      '<div class="scn-sub">Unauthorised access attempt at Kem Lok Kawi · source ' + SCN_IP + '</div><ol class="scn-steps">' +
      SCN_STEPS.map(function (s, i) { var st = i < SCN.step || (done && i <= SCN.step) ? 'done' : i === SCN.step ? 'now' : ''; return '<li class="' + st + '"><i></i>' + esc(s[0]) + '</li>'; }).join('') + '</ol>' +
      '<div class="scn-f">' + (done ? '<span class="ok">● Incident contained and resolved</span>' : '<span class="dim">Step ' + (SCN.step + 1) + ' of ' + SCN_STEPS.length + '</span>') + '</div>';
    $('#scnX').onclick = function () { if (SCN.run) { clearInterval(SCN.timer); SCN.run = false; } scnPanel(true); render(); };
  }

  // wall display (kiosk): no chrome, large type, rotates pages
  var KIOSK = { on: false, i: 0, rot: null, scr: null, pages: ['', 'exec', 'crypto', 'map', 'cases', 'mitre', 'ndr', 'alerts'] };
  var KIOSK_NAMES = { '': 'Overview', crypto: 'Crypto network', map: 'Threat map', alerts: 'Alerts', exec: 'Executive summary', cases: 'Cases', mitre: 'MITRE ATT&CK', ndr: 'Network flows' };
  function kiosk(on) {
    KIOSK.on = on; document.body.classList.toggle('kiosk', on);
    clearInterval(KIOSK.rot); clearInterval(KIOSK.scr);
    var bar = $('#kioskBar');
    if (!on) { if (bar) bar.remove(); if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {}); render(true); return; }
    try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {}); } catch (e) {}
    if (!bar) { bar = document.createElement('div'); bar.id = 'kioskBar'; bar.className = 'kiosk-bar'; document.body.appendChild(bar); }
    KIOSK.i = Math.max(0, KIOSK.pages.indexOf(route()));
    function show() {
      var r = KIOSK.pages[KIOSK.i]; if (route() !== r) location.hash = '#/' + r; else render(true);
      kioskBar(); window.scrollTo(0, 0);
      var t0 = Date.now(); clearInterval(KIOSK.scr);
      KIOSK.scr = setInterval(function () { var el = Date.now() - t0 - 4000, max = document.documentElement.scrollHeight - innerHeight; if (el > 0 && max > 0) window.scrollTo(0, Math.min(max, max * el / 22000)); }, 120);
    }
    show();
    KIOSK.rot = setInterval(function () { KIOSK.i = (KIOSK.i + 1) % KIOSK.pages.length; show(); }, 30000);
  }
  function kioskBar() {
    var bar = $('#kioskBar'); if (!bar) return;
    var d = new Date(), oa = openAlerts().length;
    bar.innerHTML = '<span class="k-brand">' + esc(CFG.appName || 'ATM Nightwatch') + (demoOn() ? ' · POC' : '') + '</span><span class="k-page">' + esc(KIOSK_NAMES[KIOSK.pages[KIOSK.i]]) + '</span>' +
      '<span class="k-dots">' + KIOSK.pages.map(function (p, i) { return '<i class="' + (i === KIOSK.i ? 'on' : '') + '"></i>'; }).join('') + '</span>' +
      '<span class="k-al ' + (oa ? 'bad' : 'ok') + '">' + oa + ' open alert' + (oa === 1 ? '' : 's') + '</span><span class="k-clock mono">' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</span>' +
      '<button class="btn sm ghost" id="kioskX">Exit (Esc)</button>';
    $('#kioskX').onclick = function () { kiosk(false); };
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && KIOSK.on) kiosk(false); });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && KIOSK.on) kiosk(false); });
  setInterval(function () { if (KIOSK.on) kioskBar(); }, 1000);

  // =====================================================================
  // ---------- SOC modules: cases, threat intel, ATT&CK, vulnerabilities, compliance, UEBA, NDR, executive ----------
  // Demo mode reads the POC dataset (demo.js "ext"); a live deployment keeps analyst-entered data in local state
  // (S.socx) and derives what it can from the SOC collector's events, alerts and assets.
  // =====================================================================
  function SX() {
    var x = S.socx = S.socx || {};
    x.cs = x.cs || {}; x.newCases = x.newCases || []; x.iocs = x.iocs || []; x.iocOff = x.iocOff || {};
    x.vulns = x.vulns || []; x.vs = x.vs || {}; x.comp = x.comp || {}; x.fw = x.fw || {};
    return x;
  }
  function EXT() { return demoOn() ? demoData().ext : null; }
  function opName() { return (SOC.me && SOC.me.user) || S.settings.operator || 'Operator'; }
  function dur(ms) {  // compact signed duration for SLA timers
    var neg = ms < 0, m = Math.round(Math.abs(ms) / 60000), s;
    s = m < 60 ? m + 'm' : m < 2880 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : Math.round(m / 1440) + 'd';
    return (neg ? '-' : '') + s;
  }
  function bar(pct, cls) { return '<span class="mbar"><i class="' + (cls || '') + '" style="width:' + Math.max(2, Math.min(100, pct)).toFixed(0) + '%"></i></span>'; }
  function riskCls(v) { return v >= 70 ? 'bad' : v >= 40 ? 'warn' : v >= 20 ? 'info' : 'ok'; }
  function chip(txt, cls) { return '<span class="tag ' + (cls || '') + '">' + txt + '</span>'; }
  function tiles(list) {  // [value, label, cls]
    return '<div class="mtiles">' + list.map(function (t) { return '<div class="mt ' + (t[2] || '') + '"><b>' + t[0] + '</b><span>' + t[1] + '</span></div>'; }).join('') + '</div>';
  }
  function card(icon, title, body, extra, cls) {
    return '<div class="card flush ' + (cls || '') + '"><div class="card-head">' + ic(icon) + '<h2>' + title + '</h2><span class="spacer"></span>' + (extra || '') + '</div>' + body + '</div>';
  }
  function emptyNote(txt) { return '<p class="empty">' + txt + '</p>'; }
  var SEVS = ['critical', 'high', 'medium', 'low'];

  // ---------- incident & case management ----------
  var SLA = { critical: [15, 240], high: [60, 480], medium: [240, 1440], low: [1440, 4320] };  // minutes: respond, resolve
  var CASE_ST = [['new', 'New'], ['investigating', 'Investigating'], ['contained', 'Contained'], ['closed', 'Closed']];
  var PLAYBOOKS = {
    access: ['Unauthorised access', ['Confirm the alert and scope affected accounts', 'Block the source at the site firewall', 'Check for any successful login from the source', 'Trace the device to its switch port and location', 'Reset affected credentials', 'Record findings and close']],
    tunnel: ['Encrypted link degradation', ['Confirm tunnel state on both encryptors', 'Check carrier link quality and latency', 'Verify no clear-text fallback occurred', 'Force a rekey from central management', 'Watch the link for 30 minutes', 'Record the carrier ticket and close']],
    outage: ['Device or site outage', ['Confirm the outage from two checks', 'Ask the site to check power and uplink', 'Fail over or isolate the device if needed', 'Restore service and confirm health checks', 'Record root cause and close']],
    tamper: ['Encryptor tamper / chassis open', ['Treat the device as untrusted, stop new sessions', 'Match the event to an approved work order', 'Inspect seals and photograph the chassis', 'Zeroise and re-key if no work order matches', 'Record and close']],
    change: ['Unauthorised configuration change', ['Pull the configuration diff', 'Confirm the change owner and approval', 'Roll back if not approved', 'File a retrospective change request', 'Record and close']],
    malware: ['Malware or C2 indicator', ['Isolate the host from the network', 'Collect memory and disk evidence', 'Block indicators at all sites', 'Rebuild or clean the host', 'Hunt for the indicator at other sites', 'Record and close']]
  };
  function casesAll() {
    var x = SX(), e = EXT(), base = (e ? e.cases : []).concat(x.newCases);
    return base.map(function (c0) {
      var o = x.cs[c0.id] || {}, c = {};
      for (var k in c0) c[k] = c0[k];
      if (o.status) c.status = o.status;
      if (o.owner) c.owner = o.owner;
      if (o.closed) c.closed = o.closed;
      var steps = (PLAYBOOKS[c.playbook] || PLAYBOOKS.access)[1];
      c.steps = steps;
      c.doneSet = o.done || steps.map(function (s, i) { return i < (c0.done || 0); });
      c.notes = (c0.timeline || []).map(function (t) { return { t: t[0], text: t[1], by: 'SOC' }; }).concat(o.notes || []);
      c.notes.sort(function (a, b) { return a.t - b.t; });
      var sla = SLA[c.severity] || SLA.medium;
      c.respondDue = c.created + sla[0] * 60000; c.resolveDue = c.created + sla[1] * 60000;
      c.breach = c.status === 'closed' ? (c.closed || 0) > c.resolveDue : Date.now() > c.resolveDue;
      return c;
    }).sort(function (a, b) { return b.created - a.created; });
  }
  function setCase(id, patch) { var x = SX(); x.cs[id] = x.cs[id] || {}; for (var k in patch) x.cs[id][k] = patch[k]; save(); }
  function caseNote(id, text) { var x = SX(); x.cs[id] = x.cs[id] || {}; (x.cs[id].notes = x.cs[id].notes || []).push({ t: Date.now(), text: text, by: opName() }); save(); }
  function caseCard(c) {
    var done = c.doneSet.filter(Boolean).length, pct = c.steps.length ? done / c.steps.length * 100 : 0;
    var left = c.resolveDue - Date.now();
    var slaTxt = c.status === 'closed' ? (c.breach ? chip('SLA missed', 'bad') : chip('Within SLA', 'ok')) : chip((left < 0 ? 'Overdue ' : 'Due in ') + dur(Math.abs(left)), left < 0 ? 'bad' : left < 3600000 ? 'warn' : '');
    return '<button class="kcard sev-' + c.severity + '" data-case="' + esc(c.id) + '"><span class="kc-top"><b>' + esc(c.id) + '</b>' + sevPill(c.severity) + '</span>' +
      '<span class="kc-title">' + esc(c.title) + '</span><span class="kc-meta">' + ic('user') + esc(c.owner) + '<span class="dot">·</span>' + esc(siteShort(c.site)) + '</span>' +
      '<span class="kc-prog">' + bar(pct, 'ok') + '<small>' + done + '/' + c.steps.length + '</small></span><span class="kc-foot">' + slaTxt + '<small class="dim">' + ago(c.created) + '</small></span></button>';
  }
  views.cases = function () {
    var cs = casesAll(), open = cs.filter(function (c) { return c.status !== 'closed'; });
    var unassigned = open.filter(function (c) { return /unassigned/i.test(c.owner); }).length, breach = open.filter(function (c) { return c.breach; }).length;
    var closed = cs.filter(function (c) { return c.status === 'closed' && c.closed; });
    var mttr = closed.length ? sum(closed.map(function (c) { return c.closed - c.created; })) / closed.length : null;
    var slaMet = cs.length ? Math.round(cs.filter(function (c) { return !c.breach; }).length / cs.length * 100) : 100;
    var pb = {}; cs.forEach(function (c) { pb[c.playbook] = (pb[c.playbook] || 0) + 1; });
    return pageHead('Incident & case management', 'Every alert worth investigating becomes a case: owner, playbook, evidence, timeline and SLA timers.', false) +
      '<div class="page-tools"><button class="btn primary" id="newCase">' + ic('plus') + 'New case</button><span class="spacer"></span><span class="dim small">SLA (respond / resolve): critical 15m / 4h · high 1h / 8h · medium 4h / 24h · low 24h / 72h</span></div>' +
      tiles([[open.length, 'Open cases', 'info'], [unassigned, 'Unassigned', unassigned ? 'warn' : ''], [breach, 'SLA breached', breach ? 'bad' : 'ok'], [fmtDur(mttr), 'Mean time to resolve', 'teal'], [slaMet + '%', 'Cases within SLA', slaMet >= 90 ? 'ok' : 'warn'], [closed.length, 'Closed (7 days)', '']]) +
      '<div class="kanban">' + CASE_ST.map(function (st) {
        var list = cs.filter(function (c) { return c.status === st[0]; });
        return '<section class="kcol"><header><span class="st-dot ' + st[0] + '"></span>' + st[1] + '<span class="count">' + list.length + '</span></header>' + (list.length ? list.map(caseCard).join('') : '<p class="kempty">No cases</p>') + '</section>';
      }).join('') + '</div>' +
      '<div class="split">' + card('clipboard', 'Playbooks', '<ul class="pb-list">' + Object.keys(PLAYBOOKS).map(function (k) {
        return '<li><b>' + PLAYBOOKS[k][0] + '</b><span class="dim">' + PLAYBOOKS[k][1].length + ' steps</span><span class="count">' + (pb[k] || 0) + ' cases</span></li>'; }).join('') + '</ul>') +
        card('activity', 'Case workload by analyst', hbars((function () { var m = {}; open.forEach(function (c) { m[c.owner] = (m[c.owner] || 0) + 1; }); return Object.keys(m).map(function (k) { return [esc(k), m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); })(), '--info')) + '</div>';
  };
  function openCase(id) {
    var c = casesAll().filter(function (x) { return x.id === id; })[0]; if (!c) return;
    lastFocus = lastFocus || document.activeElement;
    var pbn = (PLAYBOOKS[c.playbook] || PLAYBOOKS.access)[0];
    var html = '<div class="dlg-top"><span class="mini">Case ' + esc(c.id) + ' · ' + esc(pbn) + '</span><button class="icon-btn" data-dlg="close" aria-label="Close">' + ic('x') + '</button></div>' +
      '<div class="dlg-body"><h2 id="dlgTitle">' + esc(c.title) + '</h2><p>' + sevPill(c.severity) + ' <span class="st-pill ' + (c.status === 'closed' ? 'resolved' : c.status === 'new' ? 'open' : 'ack') + '">' + CASE_ST.filter(function (s) { return s[0] === c.status; })[0][1] + '</span> ' +
      (c.breach ? chip(c.status === 'closed' ? 'SLA missed' : 'SLA breached', 'bad') : chip('Resolve by ' + hhmm(c.resolveDue), '')) + '</p>' +
      '<dl>' + [['Owner', esc(c.owner)], ['Site', esc(c.site)], ['Assets', esc((c.assets || []).join(', ') || '—')], ['Opened', fullTime(c.created)], ['Linked alerts', String(c.alerts || 0)]].map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>' +
      '<div class="case-cols"><div><h3>Playbook</h3><ul class="steps">' + c.steps.map(function (s, i) {
        return '<li><label><input type="checkbox" data-dlg="step:' + i + '"' + (c.doneSet[i] ? ' checked' : '') + (c.status === 'closed' ? ' disabled' : '') + '> ' + esc(s) + '</label></li>'; }).join('') + '</ul>' +
      '<h3>Evidence</h3>' + ((c.evidence || []).length ? '<ul class="evid">' + c.evidence.map(function (e) { return '<li>' + ic('file') + esc(e) + '</li>'; }).join('') + '</ul>' : '<p class="dim">No evidence attached yet.</p>') + '</div>' +
      '<div><h3>Timeline</h3><ol class="tline">' + c.notes.map(function (n) { return '<li><time>' + hhmm(n.t) + '</time><span>' + esc(n.text) + '<small class="dim"> · ' + esc(n.by) + '</small></span></li>'; }).join('') + '</ol>' +
      (c.status !== 'closed' ? '<textarea id="caseNote" rows="2" placeholder="Add a note to the timeline"></textarea><button class="btn sm" data-dlg="note">Add note</button>' : '') + '</div></div></div>' +
      '<div class="dlg-foot">' + (c.status !== 'closed' ? '<button class="btn sm ghost" data-dlg="assign">' + ic('user') + 'Assign to me</button>' : '') + '<span class="spacer"></span>' +
      CASE_ST.filter(function (s) { return s[0] !== c.status; }).map(function (s) { return '<button class="btn sm' + (s[0] === 'closed' ? ' primary' : '') + '" data-dlg="st:' + s[0] + '">' + (s[0] === 'closed' ? 'Close case' : 'Move to ' + s[1]) + '</button>'; }).join('') + '</div>';
    showOverlay(html, function (act) {
      if (act.indexOf('step:') === 0) { var d = c.doneSet.slice(); d[+act.slice(5)] = !d[+act.slice(5)]; setCase(c.id, { done: d }); }
      else if (act.indexOf('st:') === 0) { var st = act.slice(3); setCase(c.id, { status: st, closed: st === 'closed' ? Date.now() : null }); caseNote(c.id, 'Status changed to ' + st); toast('Case ' + c.id + ' → ' + st); }
      else if (act === 'assign') { setCase(c.id, { owner: opName() }); caseNote(c.id, 'Assigned to ' + opName()); }
      else if (act === 'note') { var v = ($('#caseNote') || {}).value; if (!v || !v.trim()) return; caseNote(c.id, v.trim()); }
      else return;
      render(true); openCase(c.id);
    });
  }
  function newCaseDialog() {
    lastFocus = document.activeElement;
    var oa = openAlerts(), sites = {}; allAssets().forEach(function (a) { if (a.site) sites[a.site.name] = 1; });
    showOverlay('<div class="dlg-top"><span class="mini">New case</span><button class="icon-btn" data-dlg="close" aria-label="Close">' + ic('x') + '</button></div><div class="dlg-body"><h2 id="dlgTitle">Open an incident case</h2><div class="form-grid">' +
      '<label>From alert<select id="ncAlert"><option value="">(none, manual case)</option>' + oa.map(function (a, i) { return '<option value="' + i + '">' + esc(a.title) + ' · ' + esc(a.asset || '') + '</option>'; }).join('') + '</select></label>' +
      '<label>Title<input id="ncTitle" maxlength="120" placeholder="Short description"></label>' +
      '<label>Severity<select id="ncSev">' + SEVS.map(function (s) { return '<option' + (s === 'high' ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
      '<label>Playbook<select id="ncPb">' + Object.keys(PLAYBOOKS).map(function (k) { return '<option value="' + k + '">' + PLAYBOOKS[k][0] + '</option>'; }).join('') + '</select></label>' +
      '<label>Site<select id="ncSite">' + Object.keys(sites).map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '<option>Other</option></select></label></div></div>' +
      '<div class="dlg-foot"><span class="spacer"></span><button class="btn primary" data-dlg="create">Create case</button></div>', function (act) {
        if (act !== 'create') return;
        var ai = $('#ncAlert').value, a = ai !== '' ? oa[+ai] : null, title = $('#ncTitle').value.trim() || (a ? a.title : '');
        if (!title) { toast('Give the case a title'); return; }
        var x = SX(), id = 'C-' + (2000 + x.newCases.length + 1);
        x.newCases.push({ id: id, title: title, severity: $('#ncSev').value, status: 'new', owner: opName(), site: $('#ncSite').value, playbook: $('#ncPb').value, created: Date.now(), assets: a && a.asset ? [a.asset] : [], alerts: a ? 1 : 0, done: 0, timeline: [], evidence: [] });
        save(); closeDetail(); render(true); toast('Case ' + id + ' opened'); openCase(id);
      });
    var sel = $('#ncAlert'); if (sel) sel.onchange = function () { var a = oa[+this.value]; if (a) { $('#ncTitle').value = a.title; $('#ncSev').value = a.severity || 'high'; } };
  }
  function bindCases() {
    var n = $('#newCase'); if (n) n.onclick = newCaseDialog;
    app.querySelectorAll('[data-case]').forEach(function (b) { b.onclick = function () { lastFocus = b; openCase(b.getAttribute('data-case')); }; });
  }

  // ---------- threat intelligence & IOCs ----------
  var IOC_TYPES = { ip: 'IP address', domain: 'Domain', url: 'URL', hash: 'File hash', mac: 'MAC address' };
  function iocsAll() {
    var x = SX(), e = EXT();
    return (e ? e.iocs : []).concat(x.iocs).filter(function (i) { return !x.iocOff[i.id]; });
  }
  function iocHits() {  // IOC sightings across events, alerts and unusual flows
    var list = iocsAll(), hits = [], e = EXT();
    var recs = logRecords().slice(0, 4000).map(function (r) { return { t: r.t, where: r.asset, what: r.title, hay: [r.origin, r.title, r.asset, r.msg, r.detail].join(' ').toLowerCase(), n: r.count || 1 }; });
    if (e) e.flows.rare.forEach(function (f) { recs.push({ t: Date.now() - f[0] * 1000, where: f[2], what: f[4], hay: (f[1] + ' ' + f[2] + ' ' + f[4]).toLowerCase(), n: 1 }); });
    list.forEach(function (i) {
      var v = String(i.value).toLowerCase(), n = 0, last = 0, assets = {};
      recs.forEach(function (r) { if (r.hay.indexOf(v) >= 0) { n += r.n; if (r.t > last) last = r.t; assets[r.where] = 1; } });
      if (n) hits.push({ ioc: i, n: n, last: last, assets: Object.keys(assets) });
    });
    return hits.sort(function (a, b) { return b.last - a.last; });
  }
  views.intel = function () {
    var list = iocsAll(), hits = iocHits(), f = S.settings.iocType || '', srcs = {};
    list.forEach(function (i) { srcs[i.source] = (srcs[i.source] || 0) + 1; });
    var hitBy = {}; hits.forEach(function (h) { hitBy[h.ioc.id] = h; });
    var shown = list.filter(function (i) { return !f || i.type === f; });
    var recent = list.filter(function (i) { return Date.now() - i.added < 7 * 864e5; }).length;
    return pageHead('Threat intelligence & IOCs', 'Indicators of compromise from internal blocklists and national / vendor feeds, matched automatically against every event the SOC receives.', false) +
      tiles([[list.length, 'Active indicators', 'info'], [hits.length, 'Indicators sighted', hits.length ? 'bad' : 'ok'], [sum(hits.map(function (h) { return h.n; })).toLocaleString(), 'Matching events', 'warn'], [Object.keys(srcs).length, 'Intel sources', ''], [list.filter(function (i) { return i.confidence === 'high'; }).length, 'High confidence', 'violet'], [recent, 'Added in 7 days', 'teal']]) +
      '<div class="split">' + card('target', 'Sightings: indicators seen on our network', hits.length ? '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Indicator</th><th>Type</th><th>Seen on</th><th>Events</th><th>Last seen' + tzLabel() + '</th><th></th></tr></thead><tbody>' + hits.map(function (h) {
          return '<tr><td><code>' + esc(h.ioc.value.length > 30 ? h.ioc.value.slice(0, 28) + '…' : h.ioc.value) + '</code></td><td>' + IOC_TYPES[h.ioc.type] + '</td><td>' + esc(h.assets.slice(0, 3).join(', ')) + '</td><td><b>' + h.n.toLocaleString() + '</b></td><td>' + hhmm(h.last) + '</td><td><button class="btn sm ghost" data-ioccase="' + esc(h.ioc.id) + '">Open case</button></td></tr>'; }).join('') + '</tbody></table></div>' : emptyNote('No indicator has been seen in the events received so far.')) +
        card('layers', 'Indicators by source', hbars(Object.keys(srcs).map(function (k) { return [esc(k), srcs[k]]; }).sort(function (a, b) { return b[1] - a[1]; }), '--violet') +
          '<div class="pad"><h3 class="h-sm">Add indicator</h3><div class="ioc-add"><select id="iocT">' + Object.keys(IOC_TYPES).map(function (k) { return '<option value="' + k + '">' + IOC_TYPES[k] + '</option>'; }).join('') + '</select><input id="iocV" placeholder="Value, e.g. 10.20.9.14 or bad.example.net" maxlength="200"><select id="iocC"><option>high</option><option selected>medium</option><option>low</option></select><button class="btn sm primary" id="iocAdd">' + ic('plus') + 'Add</button></div>' +
          '<details class="ioc-bulk"><summary>Import a list (one per line)</summary><textarea id="iocBulk" rows="4" placeholder="10.1.2.3&#10;evil.example.org&#10;e3b0c44298fc1c149afbf4c8996fb924..."></textarea><button class="btn sm" id="iocImport">Import</button></details></div>') + '</div>' +
      '<div class="card flush"><div class="card-head">' + ic('shield') + '<h2>Indicator list</h2><span class="count">' + shown.length + '</span><span class="spacer"></span><div class="seg" role="group" aria-label="Filter by type">' +
        [['', 'All']].concat(Object.keys(IOC_TYPES).map(function (k) { return [k, IOC_TYPES[k]]; })).map(function (t) { return '<button data-ioct="' + t[0] + '" class="' + (f === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><button class="btn sm ghost" id="iocCsv">' + ic('download') + 'CSV</button></div>' +
        '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>ID</th><th>Indicator</th><th>Type</th><th>Source</th><th>Confidence</th><th>Tags</th><th>Added</th><th>Sightings</th><th></th></tr></thead><tbody>' + shown.map(function (i) {
          var h = hitBy[i.id];
          return '<tr><td class="dim nw">' + esc(i.id) + '</td><td><code title="' + esc(i.value) + '">' + esc(i.value.length > 34 ? i.value.slice(0, 32) + '…' : i.value) + '</code></td><td>' + IOC_TYPES[i.type] + '</td><td>' + esc(i.source) + '</td><td>' + chip(i.confidence, i.confidence === 'high' ? 'bad' : i.confidence === 'medium' ? 'warn' : '') + '</td><td>' + (i.tags || []).map(function (t) { return chip(esc(t), 'ghost'); }).join(' ') + '</td><td>' + ago(i.added) + '</td><td>' + (h ? '<b class="txt-bad">' + h.n + '</b>' : '<span class="dim">0</span>') + '</td><td><button class="icon-btn sm" data-iocdel="' + esc(i.id) + '" aria-label="Retire indicator">' + ic('x') + '</button></td></tr>'; }).join('') + '</tbody></table></div></div>';
  };
  function bindIntel() {
    app.querySelectorAll('[data-ioct]').forEach(function (b) { b.onclick = function () { S.settings.iocType = b.getAttribute('data-ioct'); save(); render(true); }; });
    app.querySelectorAll('[data-iocdel]').forEach(function (b) { b.onclick = function () { SX().iocOff[b.getAttribute('data-iocdel')] = Date.now(); save(); toast('Indicator retired'); render(true); }; });
    app.querySelectorAll('[data-ioccase]').forEach(function (b) { b.onclick = function () {
      var i = iocsAll().filter(function (x) { return x.id === b.getAttribute('data-ioccase'); })[0], x = SX(), id = 'C-' + (2000 + x.newCases.length + 1);
      x.newCases.push({ id: id, title: 'Threat indicator sighted: ' + i.value, severity: i.confidence === 'high' ? 'high' : 'medium', status: 'new', owner: opName(), site: 'Multiple', playbook: 'malware', created: Date.now(), assets: [], alerts: 0, done: 0, timeline: [], evidence: ['Indicator ' + i.id + ' (' + i.source + ')'] });
      save(); toast('Case ' + id + ' opened'); location.hash = '#/cases';
    }; });
    function add(type, v, conf) {
      v = v.trim(); if (!v) return false;
      if (type === 'ip' && !/^[0-9a-f:.\/]+$/i.test(v)) return false;
      SX().iocs.push({ id: 'IOC-L' + uid().slice(-5).toUpperCase(), type: type, value: v, source: 'Analyst entry', confidence: conf, added: Date.now(), tags: [], active: true }); return true;
    }
    var a = $('#iocAdd'); if (a) a.onclick = function () { if (add($('#iocT').value, $('#iocV').value, $('#iocC').value)) { save(); toast('Indicator added'); render(true); } else toast('Enter a valid value'); };
    var im = $('#iocImport'); if (im) im.onclick = function () {
      var n = 0; $('#iocBulk').value.split(/\r?\n/).forEach(function (l) {
        l = l.trim(); if (!l || l[0] === '#') return;
        var t = /^[0-9.]+(\/\d+)?$/.test(l) || l.indexOf(':') > 0 && /^[0-9a-f:]+$/i.test(l) && l.length < 40 && !/^([0-9a-f]{2}:){5}/i.test(l) ? 'ip' : /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(l) ? 'mac' : /^[0-9a-f]{32,128}$/i.test(l) ? 'hash' : /^https?:\/\//i.test(l) ? 'url' : 'domain';
        if (add(t, l, 'medium')) n++;
      });
      save(); toast(n + ' indicators imported'); render(true);
    };
    var c = $('#iocCsv'); if (c) c.onclick = function () {
      download('nightwatch-iocs.csv', 'id,type,value,source,confidence,tags,added\n' + iocsAll().map(function (i) { return [i.id, i.type, i.value, i.source, i.confidence, (i.tags || []).join(' '), new Date(i.added).toISOString()].map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n'), 'text/csv');
    };
  }

  // ---------- MITRE ATT&CK view ----------
  var ATTACK = [
    ['TA0043', 'Reconnaissance', [['T1595', 'Active scanning', /port scan|scan pattern/i], ['T1590', 'Gather victim network info', null]]],
    ['TA0001', 'Initial access', [['T1200', 'Hardware additions', /rogue device|unrecognised device|unknown device/i], ['T1078', 'Valid accounts', /privileged sign-in|operator card/i], ['T1133', 'External remote services', null]]],
    ['TA0002', 'Execution', [['T1059', 'Command & scripting interpreter', null], ['T1053', 'Scheduled task / job', null]]],
    ['TA0003', 'Persistence', [['T1098', 'Account manipulation', /privilege change/i], ['T1136', 'Create account', null]]],
    ['TA0004', 'Privilege escalation', [['T1078.003', 'Local accounts', /unexpected privilege/i], ['T1068', 'Exploitation for privilege escalation', null]]],
    ['TA0005', 'Defence evasion', [['T1562', 'Impair defences', /firewall policy|access rule changed|policy changed/i], ['T1070', 'Indicator removal', null]]],
    ['TA0006', 'Credential access', [['T1110', 'Brute force', /brute|authentication failures/i], ['T1557', 'Adversary-in-the-middle', /tunnel unstable/i]]],
    ['TA0007', 'Discovery', [['T1046', 'Network service discovery', /port scan/i], ['T1018', 'Remote system discovery', /unusual traffic/i]]],
    ['TA0008', 'Lateral movement', [['T1021', 'Remote services', /unauthorised connection/i], ['T1210', 'Exploitation of remote services', null]]],
    ['TA0009', 'Collection', [['T1040', 'Network sniffing', null], ['T1005', 'Data from local system', null]]],
    ['TA0011', 'Command & control', [['T1071.004', 'Application layer: DNS', /dns/i], ['T1571', 'Non-standard port', /unexpected outbound/i]]],
    ['TA0010', 'Exfiltration', [['T1048', 'Exfiltration over alternative protocol', null]]],
    ['TA0040', 'Impact', [['T1499', 'Endpoint denial of service', /not responding/i], ['T1495', 'Firmware / hardware tamper', /chassis opened|tamper/i]]]
  ];
  function attackHits() {
    var recs = logRecords(), al = allAlerts(), since = Date.now() - 7 * 864e5, out = {};
    ATTACK.forEach(function (t) { t[2].forEach(function (q) {
      var h = { n: 0, alerts: 0, last: 0, assets: {} };
      if (q[2]) {
        recs.forEach(function (r) { if (r.t >= since && q[2].test(r.title || '')) { h.n += r.type === 'blocked' ? 1 : 1; h.assets[r.asset] = 1; if (r.t > h.last) h.last = r.t; } });
        al.forEach(function (a) { if (a.t >= since && q[2].test(a.title || '')) { h.alerts++; h.assets[a.asset] = 1; } });
      }
      out[q[0]] = h;
    }); });
    return out;
  }
  views.mitre = function () {
    var hits = attackHits(), all = [], covered = 0, active = 0;
    ATTACK.forEach(function (t) { t[2].forEach(function (q) { all.push(q); if (q[2]) covered++; if (hits[q[0]].n || hits[q[0]].alerts) active++; }); });
    var max = Math.max.apply(null, all.map(function (q) { return hits[q[0]].n; }).concat([1]));
    var tacticN = ATTACK.map(function (t) { return [t[1], sum(t[2].map(function (q) { return hits[q[0]].n + hits[q[0]].alerts * 5; }))]; });
    return pageHead('MITRE ATT&CK view', 'Detections from the last 7 days mapped to adversary tactics and techniques. Darker cells saw more activity; dashed cells have no detection rule yet.', false) +
      tiles([[Math.round(covered / all.length * 100) + '%', 'Technique coverage', 'info'], [covered + ' / ' + all.length, 'Techniques with a rule', ''], [active, 'Techniques observed (7d)', active ? 'warn' : 'ok'], [ATTACK.filter(function (t) { return t[2].some(function (q) { return hits[q[0]].alerts; }); }).length, 'Tactics with alerts', 'bad'], [all.length - covered, 'Coverage gaps', 'violet']]) +
      '<div class="card flush"><div class="card-head">' + ic('grid') + '<h2>ATT&amp;CK matrix (enterprise, network-relevant subset)</h2><span class="spacer"></span><span class="legend-h"><i class="h0"></i>none<i class="h1"></i>low<i class="h2"></i>medium<i class="h3"></i>high<i class="hg"></i>no rule</span></div>' +
        '<div class="attack">' + ATTACK.map(function (t) {
          return '<div class="atk-col"><header><b>' + t[1] + '</b><small>' + t[0] + '</small></header>' + t[2].map(function (q) {
            var h = hits[q[0]], lv = !q[2] ? 'hg' : h.alerts ? 'h3' : !h.n ? 'h0' : h.n / max > 0.4 ? 'h3' : h.n / max > 0.1 ? 'h2' : 'h1';
            return '<button class="atk-cell ' + lv + '" data-tech="' + q[0] + '" title="' + esc(q[1]) + '"><small>' + q[0] + '</small><span>' + esc(q[1]) + '</span>' + (h.n || h.alerts ? '<b>' + h.n + (h.alerts ? ' · ' + h.alerts + '⚑' : '') + '</b>' : '') + '</button>';
          }).join('') + '</div>';
        }).join('') + '</div></div>' +
      '<div class="split">' + card('activity', 'Activity by tactic (7 days)', hbars(tacticN.filter(function (r) { return r[1]; }).sort(function (a, b) { return b[1] - a[1]; }), '--warn')) +
        card('target', 'Coverage gaps to close next', '<ul class="gap-list">' + all.filter(function (q) { return !q[2]; }).map(function (q) {
          var tac = ATTACK.filter(function (t) { return t[2].indexOf(q) >= 0; })[0];
          return '<li><code>' + q[0] + '</code><span>' + esc(q[1]) + '</span><small class="dim">' + tac[1] + '</small></li>'; }).join('') + '</ul>') + '</div>';
  };
  function bindMitre() {
    app.querySelectorAll('[data-tech]').forEach(function (b) { b.onclick = function () {
      var id = b.getAttribute('data-tech'), q, tac; ATTACK.forEach(function (t) { t[2].forEach(function (x) { if (x[0] === id) { q = x; tac = t; } }); });
      var h = attackHits()[id], recs = q[2] ? logRecords().filter(function (r) { return q[2].test(r.title || ''); }).slice(0, 8) : [];
      lastFocus = b;
      showOverlay('<div class="dlg-top"><span class="mini">' + tac[1] + ' · ' + id + '</span><button class="icon-btn" data-dlg="close" aria-label="Close">' + ic('x') + '</button></div><div class="dlg-body"><h2 id="dlgTitle">' + esc(q[1]) + '</h2>' +
        (q[2] ? '<p>' + h.n + ' events and ' + h.alerts + ' alerts in 7 days on ' + (Object.keys(h.assets).join(', ') || 'no assets') + '.</p><p class="dim small">Detection rule matches: <code>' + esc(String(q[2]).slice(1, -2)) + '</code></p>' +
          (recs.length ? '<table class="tbl compact"><tbody>' + recs.map(function (r) { return '<tr><td>' + hhmm(r.t) + '</td><td>' + esc(r.title) + '</td><td>' + esc(r.asset) + '</td></tr>'; }).join('') + '</tbody></table>' : '')
          : '<p>No detection rule covers this technique yet. Add a rule in <b>Detection rules</b> on the SOC server, or feed a log source that records it.</p>') + '</div>', function () {});
    }; });
  }

  // ---------- vulnerability & risk ----------
  var SEVW = { critical: 4, high: 3, medium: 2, low: 1 };
  function vulnsAll() {
    var x = SX(), e = EXT();
    return (e ? e.vulns : []).concat(x.vulns).map(function (v0) { var v = {}, o = x.vs[v0.id] || {}; for (var k in v0) v[k] = v0[k]; if (o.status) v.status = o.status; v.age = Math.round((Date.now() - v.found) / 864e5); return v; });
  }
  function assetRisk() {
    var vs = vulnsAll(), e = EXT(), fw = e ? e.fw : SX().fw;
    return allAssets().map(function (a) {
      var mine = vs.filter(function (v) { return v.asset === a.id && v.status === 'open'; }), f = fw[a.id] || ['—', null, false];
      var r = sum(mine.map(function (v) { return v.score * SEVW[v.severity]; })) * 1.6 + (f[2] ? 18 : 0) + (f[1] > 90 ? 10 : f[1] > 60 ? 5 : 0) + (a.status === 'down' ? 8 : 0) + (a.criticality === 'critical' ? 6 : 0);
      return { a: a, open: mine, ver: f[0], patchAge: f[1], eol: f[2], risk: Math.min(100, Math.round(r)) };
    }).sort(function (x, y) { return y.risk - x.risk; });
  }
  views.vulns = function () {
    var vs = vulnsAll(), open = vs.filter(function (v) { return v.status === 'open'; }), ar = assetRisk();
    var withPatch = ar.filter(function (r) { return r.patchAge != null; }), patched = withPatch.filter(function (r) { return r.patchAge <= 60; }).length;
    var pc = withPatch.length ? Math.round(patched / withPatch.length * 100) : null;
    var meanAge = open.length ? Math.round(sum(open.map(function (v) { return v.age; })) / open.length) : 0;
    var f = S.settings.vulnSt || 'open';
    var list = vs.filter(function (v) { return f === 'all' || v.status === f; }).sort(function (a, b) { return b.score - a.score; });
    return pageHead('Vulnerability & risk', 'Weaknesses found on monitored equipment, patch levels, end-of-support devices and a risk score for every asset.', false) +
      tiles([[open.filter(function (v) { return v.severity === 'critical'; }).length, 'Critical open', 'bad'], [open.filter(function (v) { return v.severity === 'high'; }).length, 'High open', 'warn'], [open.length, 'Total open', 'info'], [meanAge + ' d', 'Mean age (open)', ''], [pc == null ? '—' : pc + '%', 'Patch compliance (≤60 d)', pc >= 90 ? 'ok' : 'warn'], [ar.filter(function (r) { return r.eol; }).length, 'End-of-support devices', 'violet']]) +
      '<div class="split">' + card('target', 'Asset risk ranking', '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Asset</th><th>Site</th><th>Software / firmware</th><th>Last patched</th><th>Open</th><th>Risk</th></tr></thead><tbody>' + ar.map(function (r) {
          return '<tr><td><b>' + esc(r.a.name || r.a.id) + '</b><br><small class="dim">' + esc(r.a.id) + ' · ' + esc(r.a.type || '') + '</small></td><td>' + esc(siteShort(r.a.site ? r.a.site.name : '—')) + '</td><td>' + esc(r.ver) + (r.eol ? ' ' + chip('end of support', 'bad') : '') + '</td><td>' + (r.patchAge == null ? '—' : r.patchAge + ' d ago') + '</td><td>' + (r.open.length || '<span class="dim">0</span>') + '</td><td class="risk-c">' + bar(r.risk, riskCls(r.risk)) + '<b>' + r.risk + '</b></td></tr>'; }).join('') + '</tbody></table></div>') +
        card('alert', 'Open by severity', donut(SEVS.map(function (s) { return [s.charAt(0).toUpperCase() + s.slice(1), open.filter(function (v) { return v.severity === s; }).length, SEV_COL[s]]; }), open.length, 'open') +
          '<div class="pad"><h3 class="h-sm">Exposure by site</h3>' + hbars((function () { var m = {}; ar.forEach(function (r) { var s = siteShort(r.a.site ? r.a.site.name : 'Other'); m[s] = (m[s] || 0) + r.risk; }); return Object.keys(m).map(function (k) { return [esc(k), m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); })(), '--warn') + '</div>') + '</div>' +
      '<div class="card flush"><div class="card-head">' + ic('shieldX') + '<h2>Findings</h2><span class="count">' + list.length + '</span><span class="spacer"></span><div class="seg" role="group" aria-label="Status">' + [['open', 'Open'], ['patched', 'Patched'], ['accepted', 'Risk accepted'], ['all', 'All']].map(function (t) { return '<button data-vst="' + t[0] + '" class="' + (f === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><button class="btn sm ghost" id="vulnAdd">' + ic('plus') + 'Add finding</button></div>' +
        '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>ID</th><th>Finding</th><th>Asset</th><th>Severity</th><th>Score</th><th>Age</th><th>Remediation</th><th>Status</th><th></th></tr></thead><tbody>' + list.map(function (v) {
          return '<tr><td class="dim nw">' + esc(v.id) + '</td><td>' + esc(v.title) + '</td><td class="nw">' + esc(v.asset) + '</td><td>' + sevPill(v.severity) + '</td><td><b>' + v.score.toFixed(1) + '</b></td><td>' + v.age + ' d' + (v.status === 'open' && v.age > { critical: 7, high: 30, medium: 60, low: 90 }[v.severity] ? ' ' + chip('overdue', 'bad') : '') + '</td><td class="small">' + esc(v.fix) + '</td><td>' + chip(v.status, v.status === 'open' ? 'warn' : v.status === 'patched' ? 'ok' : '') + '</td><td class="nw">' +
            (v.status === 'open' ? '<button class="btn sm ghost" data-vfix="' + esc(v.id) + '">Patched</button><button class="btn sm ghost" data-vacc="' + esc(v.id) + '">Accept</button>' : '<button class="btn sm ghost" data-vre="' + esc(v.id) + '">Reopen</button>') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  };
  function bindVulns() {
    app.querySelectorAll('[data-vst]').forEach(function (b) { b.onclick = function () { S.settings.vulnSt = b.getAttribute('data-vst'); save(); render(true); }; });
    [['data-vfix', 'patched'], ['data-vacc', 'accepted'], ['data-vre', 'open']].forEach(function (p) {
      app.querySelectorAll('[' + p[0] + ']').forEach(function (b) { b.onclick = function () { SX().vs[b.getAttribute(p[0])] = { status: p[1], at: Date.now(), by: opName() }; save(); toast('Marked ' + p[1]); render(true); }; });
    });
    var a = $('#vulnAdd'); if (a) a.onclick = function () {
      lastFocus = a;
      showOverlay('<div class="dlg-top"><span class="mini">New finding</span><button class="icon-btn" data-dlg="close" aria-label="Close">' + ic('x') + '</button></div><div class="dlg-body"><h2 id="dlgTitle">Record a vulnerability</h2><div class="fgrid">' +
        '<label>Finding<input id="vfT" maxlength="140"></label><label>Asset<select id="vfA">' + allAssets().map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name || x.id) + '</option>'; }).join('') + '</select></label>' +
        '<label>Severity<select id="vfS">' + SEVS.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></label><label>Score (0–10)<input id="vfC" type="number" min="0" max="10" step="0.1" value="5"></label>' +
        '<label class="wide">Remediation<input id="vfF" maxlength="160"></label></div></div><div class="dlg-foot"><span class="spacer"></span><button class="btn primary" data-dlg="add">Add finding</button></div>', function (act) {
          if (act !== 'add') return; var t = $('#vfT').value.trim(); if (!t) { toast('Describe the finding'); return; }
          var x = SX(); x.vulns.push({ id: 'NW-L' + (100 + x.vulns.length), title: t, asset: $('#vfA').value, severity: $('#vfS').value, score: Math.max(0, Math.min(10, +$('#vfC').value || 0)), found: Date.now(), status: 'open', fix: $('#vfF').value.trim() || '—' });
          save(); closeDetail(); render(true); toast('Finding added');
        });
    };
  }

  // ---------- compliance ----------
  function controls() {
    var assets = allAssets(), e = EXT(), x = SX(), recs = logRecords(), cs = casesAll(), vs = vulnsAll().filter(function (v) { return v.status === 'open'; });
    var enc = assets.filter(function (a) { return a.type === 'encryptor'; }), encUp = enc.filter(function (a) { return a.status === 'up'; }).length, encDown = enc.filter(function (a) { return a.status === 'down'; }).length;
    var cr = demoOn() ? demoData().crypto : null, keys = cr ? cr.keys : [];
    var sites = {}, siteLogs = {}; assets.forEach(function (a) { if (a.site) sites[a.site.name] = 1; });
    var amap = {}; assets.forEach(function (a) { amap[a.id] = a; });
    recs.forEach(function (r) { if (Date.now() - r.t < 864e5 && amap[r.asset] && amap[r.asset].site) siteLogs[amap[r.asset].site.name] = 1; });
    var up = assets.filter(function (a) { return a.status === 'up' || a.status === 'slow'; }).length;
    var users = e ? e.users : [], iocs = iocsAll();
    var C = [
      ['A.5.9', 'Inventory of information assets', 'ID', function () { return assets.length ? ['pass', assets.length + ' assets registered with owner, site and type'] : ['fail', 'No assets registered']; }],
      ['A.5.7', 'Threat intelligence', 'ID', function () { var fresh = iocs.filter(function (i) { return Date.now() - i.added < 30 * 864e5; }).length; return iocs.length ? [fresh ? 'pass' : 'partial', iocs.length + ' active indicators, ' + fresh + ' added in 30 days'] : ['fail', 'No threat intelligence loaded']; }],
      ['A.8.8', 'Management of technical vulnerabilities', 'ID', function () { var c = vs.filter(function (v) { return v.severity === 'critical'; }), h = vs.filter(function (v) { return v.severity === 'high'; }); return [c.length ? 'fail' : h.length ? 'partial' : 'pass', c.length + ' critical and ' + h.length + ' high findings open']; }],
      ['A.8.24', 'Use of cryptography (link encryption)', 'PR', function () { return enc.length ? [encDown ? 'fail' : encUp === enc.length ? 'pass' : 'partial', encUp + ' of ' + enc.length + ' encryptors fully up · AES-256-GCM, ECDH P-384'] : ['partial', 'No encryptors registered']; }],
      ['A.8.24k', 'Cryptographic key & certificate lifecycle', 'PR', function () { if (!keys.length) return ['partial', 'Key data not reported by central management']; var due = keys.filter(function (k) { return k.keyAge >= k.rekeyDays - 3; }).length, cert = keys.filter(function (k) { return k.certDays < 30; }).length; return [due || cert ? 'partial' : 'pass', keys.length + ' keys tracked · ' + due + ' rekey due · ' + cert + ' certificate(s) under 30 days']; }],
      ['A.8.20', 'Network security (site-to-site)', 'PR', function () { return [encDown ? 'partial' : 'pass', 'Inter-site traffic carried in encrypted tunnels; blocked connections logged at each site firewall']; }],
      ['A.8.5', 'Secure authentication', 'PR', function () { var hr = users.filter(function (u) { return u.risk >= 70; }); return users.length ? [hr.length ? 'partial' : 'pass', hr.length + ' account(s) with high-risk login behaviour'] : ['partial', 'No authentication logs received']; }],
      ['A.8.2', 'Privileged access rights', 'PR', function () { var pc = 0; users.forEach(function (u) { u.anomalies.forEach(function (a) { if (/privilege/i.test(a.type)) pc++; }); }); return users.length ? [pc ? 'partial' : 'pass', users.filter(function (u) { return u.privileged; }).length + ' privileged accounts · ' + pc + ' privilege change(s) to review'] : ['partial', 'No account data']; }],
      ['A.8.9', 'Configuration management', 'PR', function () { var oc = allAlerts().filter(function (a) { return a.status !== 'resolved' && /policy|config/i.test(a.title); }).length; return [oc ? 'partial' : 'pass', oc ? oc + ' unreviewed configuration change(s)' : 'All configuration changes reviewed']; }],
      ['A.8.15', 'Logging', 'DE', function () { var n = Object.keys(sites).length, l = Object.keys(siteLogs).length; return n ? [l === n ? 'pass' : l ? 'partial' : 'fail', l + ' of ' + n + ' sites sent logs in the last 24 h'] : ['fail', 'No sites']; }],
      ['A.8.16', 'Monitoring activities', 'DE', function () { var p = assets.length ? up / assets.length * 100 : 0; return [p >= 95 ? 'pass' : p >= 80 ? 'partial' : 'fail', up + ' of ' + assets.length + ' assets reporting (' + p.toFixed(0) + '%) · 24/7 checks every minute']; }],
      ['A.5.25', 'Assessment of security events', 'DE', function () { var oa = openAlerts(), un = oa.filter(function (a) { return a.status === 'open'; }).length; return [un > 3 ? 'partial' : 'pass', oa.length + ' open alerts, ' + un + ' not yet acknowledged']; }],
      ['A.5.26', 'Response to information security incidents', 'RS', function () { var b = cs.filter(function (c) { return c.status !== 'closed' && c.breach; }).length; return cs.length ? [b ? 'partial' : 'pass', cs.length + ' cases with playbooks · ' + b + ' open case(s) past SLA'] : ['partial', 'No cases recorded']; }],
      ['A.5.27', 'Learning from incidents', 'RS', function () { var cl = cs.filter(function (c) { return c.status === 'closed'; }).length; return [cl ? 'pass' : 'partial', cl + ' closed cases with recorded root cause']; }],
      ['A.5.28', 'Collection of evidence', 'RS', function () { var ev = cs.filter(function (c) { return (c.evidence || []).length; }).length; return [cs.length && ev / cs.length >= 0.7 ? 'pass' : 'partial', ev + ' of ' + cs.length + ' cases have evidence attached']; }]
    ].map(function (c) { var r = c[3](); return { ref: c[0].replace(/k$/, ''), key: c[0], name: c[1], fn: c[2], auto: true, status: r[0], ev: r[1] }; });
    var manual = e ? e.manual : {};
    [['A.5.15', 'Access control policy', 'PR'], ['A.6.3', 'Security awareness & training', 'PR'], ['A.7.4', 'Physical security monitoring', 'PR'], ['A.8.17', 'Clock synchronisation (NTP)', 'PR'], ['A.8.13', 'Information backup', 'RC'], ['A.5.30', 'ICT readiness for business continuity', 'RC']].forEach(function (m) {
      C.push({ ref: m[0], key: m[0], name: m[1], fn: m[2], auto: false, status: manual[m[0]] || 'partial', ev: 'Assessed by the SOC supervisor' });
    });
    C.forEach(function (c) { var o = x.comp[c.key]; if (o) { c.status = o.status; c.ev = (c.auto ? c.ev + ' · ' : '') + 'Override by ' + o.by + ' ' + ago(o.at); c.over = true; } });
    return C;
  }
  var CSF = { ID: 'Identify', PR: 'Protect', DE: 'Detect', RS: 'Respond', RC: 'Recover' };
  function compScore(list) { return list.length ? Math.round(sum(list.map(function (c) { return c.status === 'pass' ? 1 : c.status === 'partial' ? 0.5 : 0; })) / list.length * 100) : 0; }
  function ring(pct, label) {
    var C = 2 * Math.PI * 30, cls = pct >= 85 ? 'ok' : pct >= 65 ? 'warn' : 'bad';
    return '<div class="ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="30" fill="none" stroke="var(--panel2)" stroke-width="8"/><circle cx="40" cy="40" r="30" fill="none" stroke="var(--' + cls + ')" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + (C * pct / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 40 40)"/><text x="40" y="45" text-anchor="middle">' + pct + '%</text></svg><span>' + label + '</span></div>';
  }
  views.compliance = function () {
    var cl = controls(), score = compScore(cl), f = S.settings.compFn || '';
    var shown = cl.filter(function (c) { return !f || c.fn === f; });
    return pageHead('Compliance dashboard', 'Controls mapped to ISO/IEC 27001:2022 Annex A and NIST CSF functions. Most are checked automatically from live SOC data; the rest are assessed by the supervisor.', false) +
      '<div class="comp-head card">' + ring(score, 'Overall') + Object.keys(CSF).map(function (k) { return ring(compScore(cl.filter(function (c) { return c.fn === k; })), CSF[k]); }).join('') +
        '<div class="comp-sum">' + tiles([[cl.filter(function (c) { return c.status === 'pass'; }).length, 'Pass', 'ok'], [cl.filter(function (c) { return c.status === 'partial'; }).length, 'Partial', 'warn'], [cl.filter(function (c) { return c.status === 'fail'; }).length, 'Fail', 'bad'], [cl.filter(function (c) { return c.auto; }).length + ' / ' + cl.length, 'Checked automatically', 'info']]) + '</div></div>' +
      '<div class="card flush"><div class="card-head">' + ic('shieldCheck') + '<h2>Controls</h2><span class="count">' + shown.length + '</span><span class="spacer"></span><div class="seg" role="group" aria-label="CSF function">' + [['', 'All']].concat(Object.keys(CSF).map(function (k) { return [k, CSF[k]]; })).map(function (t) { return '<button data-cfn="' + t[0] + '" class="' + (f === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><button class="btn sm ghost" id="compCsv">' + ic('download') + 'Evidence CSV</button></div>' +
        '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Control</th><th>Name</th><th>CSF</th><th>Check</th><th>Status</th><th>Evidence</th><th>Set</th></tr></thead><tbody>' + shown.map(function (c) {
          return '<tr><td><code>' + c.ref + '</code></td><td>' + esc(c.name) + '</td><td>' + chip(CSF[c.fn], 'ghost') + '</td><td>' + (c.auto ? chip('auto', 'info') : chip('manual', '')) + '</td><td>' + chip(c.status, c.status === 'pass' ? 'ok' : c.status === 'partial' ? 'warn' : 'bad') + '</td><td class="small">' + esc(c.ev) + '</td><td><select data-comp="' + c.key + '" aria-label="Set status"><option value="">' + (c.over ? 'auto' : '—') + '</option><option value="pass">pass</option><option value="partial">partial</option><option value="fail">fail</option></select></td></tr>'; }).join('') + '</tbody></table></div></div>';
  };
  function bindCompliance() {
    app.querySelectorAll('[data-cfn]').forEach(function (b) { b.onclick = function () { S.settings.compFn = b.getAttribute('data-cfn'); save(); render(true); }; });
    app.querySelectorAll('[data-comp]').forEach(function (s) { s.onchange = function () { var k = s.getAttribute('data-comp'), x = SX(); if (s.value) x.comp[k] = { status: s.value, by: opName(), at: Date.now() }; else delete x.comp[k]; save(); render(true); }; });
    var c = $('#compCsv'); if (c) c.onclick = function () { download('nightwatch-compliance-evidence.csv', 'control,name,csf,check,status,evidence,generated\n' + controls().map(function (x) { return [x.ref, x.name, CSF[x.fn], x.auto ? 'auto' : 'manual', x.status, x.ev, new Date().toISOString()].map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n'), 'text/csv'); };
  }

  // ---------- user & entity behaviour (UEBA) ----------
  function uebaUsers() {
    var e = EXT(); if (e) return e.users.slice().sort(function (a, b) { return b.risk - a.risk; });
    var m = {};  // live: build from auth events that name a user
    logRecords().forEach(function (r) {
      var u = r.user || (/user[= ]([\w.\-@]+)/i.exec(r.msg || r.title || '') || [])[1]; if (!u) return;
      var x = m[u] = m[u] || { user: u, role: '—', site: '', privileged: false, hours: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], failed: 0, anomalies: [], risk: 5 };
      x.hours[new Date(r.t).getHours()]++; if (/fail/i.test(r.title)) x.failed++;
    });
    return Object.keys(m).map(function (k) { var u = m[k]; u.risk = Math.min(100, 5 + u.failed * 3 + (u.hours.slice(0, 6).reduce(function (a, b) { return a + b; }, 0) ? 20 : 0)); return u; }).sort(function (a, b) { return b.risk - a.risk; });
  }
  function hourStrip(h) {
    var mx = Math.max.apply(null, h.concat([1]));
    return '<span class="hstrip" aria-label="Activity by hour">' + h.map(function (v, i) { return '<i class="' + (v && (i < 6 || i > 20) ? 'off ' : '') + '" style="opacity:' + (v ? (0.25 + v / mx * 0.75).toFixed(2) : 0.08) + '" title="' + (i < 10 ? '0' : '') + i + ':00 · ' + v + '"></i>'; }).join('') + '</span>';
  }
  views.ueba = function () {
    var us = uebaUsers(), an = [];
    us.forEach(function (u) { u.anomalies.forEach(function (a) { an.push({ u: u, a: a }); }); });
    an.sort(function (x, y) { return y.a.t - x.a.t; });
    if (!us.length) return pageHead('User behaviour analytics', 'Per-account baselines for login times, failures and privilege use.', false) + '<div class="card">' + emptyNote('No user activity yet. Forward authentication logs (sign-ins, failures, privilege changes) from agents and devices to the SOC collector on port 5514.') + '</div>';
    var types = {}; an.forEach(function (x) { types[x.a.type] = (types[x.a.type] || 0) + 1; });
    return pageHead('User behaviour analytics (UEBA)', 'Each account is compared with its own 30-day baseline and with peers in the same role. Unusual hours, failure bursts, privilege changes and impossible travel raise its risk score.', false) +
      tiles([[us.length, 'Accounts tracked', 'info'], [us.filter(function (u) { return u.risk >= 70; }).length, 'High risk (≥70)', 'bad'], [us.filter(function (u) { return u.risk >= 40 && u.risk < 70; }).length, 'Elevated (40–69)', 'warn'], [an.length, 'Anomalies (7 days)', 'violet'], [us.filter(function (u) { return u.privileged; }).length, 'Privileged accounts', ''], [sum(us.map(function (u) { return u.failed; })), 'Failed logins (24 h)', 'teal']]) +
      '<div class="card flush"><div class="card-head">' + ic('user') + '<h2>Account risk</h2><span class="spacer"></span><span class="legend-h dim small">24-hour activity · <i class="lg-off"></i> outside working hours</span></div><div class="tbl-wrap"><table class="tbl compact ueba"><thead><tr><th>Account</th><th>Role</th><th>Site</th><th>Activity (00–23 h)</th><th>Failed</th><th>Latest anomaly</th><th>Risk</th></tr></thead><tbody>' + us.map(function (u) {
        var la = u.anomalies.slice().sort(function (a, b) { return b.t - a.t; })[0];
        return '<tr><td><b>' + esc(u.user) + '</b>' + (u.privileged ? ' ' + chip('privileged', 'violet') : '') + '</td><td>' + esc(u.role) + '</td><td>' + esc(siteShort(u.site)) + '</td><td>' + hourStrip(u.hours) + '</td><td>' + (u.failed ? '<b class="txt-warn">' + u.failed + '</b>' : '<span class="dim">0</span>') + '</td><td class="small">' + (la ? esc(la.type) + ' <span class="dim">· ' + ago(la.t) + '</span>' : '<span class="dim">none</span>') + '</td><td class="risk-c">' + bar(u.risk, riskCls(u.risk)) + '<b>' + u.risk + '</b></td></tr>'; }).join('') + '</tbody></table></div></div>' +
      '<div class="split">' + card('activity', 'Anomaly timeline', an.length ? '<ol class="tline wide">' + an.map(function (x) { return '<li><time>' + hhmm(x.a.t) + '</time><span><b>' + esc(x.a.type) + '</b> · ' + esc(x.u.user) + chip('+' + x.a.score, x.a.score >= 25 ? 'bad' : 'warn') + '<br><small class="dim">' + esc(x.a.detail) + '</small></span></li>'; }).join('') + '</ol>' : emptyNote('No anomalies.')) +
        card('layers', 'Anomalies by type', hbars(Object.keys(types).map(function (k) { return [esc(k), types[k]]; }).sort(function (a, b) { return b[1] - a[1]; }), '--violet') + '<p class="pad small dim">Scores add up per account and decay over 7 days. A score of 70 or more opens a case automatically when the SOC server is connected.</p>') + '</div>';
  };

  // ---------- network & traffic (NDR) ----------
  var PROTO_COL = ['--violet', '--info', '--teal', '--ok', '--warn', '--threat', '--dim', '--bad'];
  views.ndr = function () {
    var e = EXT();
    if (!e) {
      var recs = logRecords().filter(function (r) { return r.type === 'traffic' || r.type === 'blocked'; });
      if (!recs.length) return pageHead('Network flows (NDR)', 'Flows between sites, top talkers, protocol mix and blocked connections.', false) + '<div class="card">' + emptyNote('No flow data yet. Send firewall session logs or NetFlow/IPFIX summaries to the SOC collector to fill this page. Packet capture is not needed.') + '</div>';
    }
    var fl = e ? e.flows : { links: [], protocols: [], talkers: [], blocked: [], rare: [] };
    var c = getComputedStyle(document.documentElement), col = function (v) { return c.getPropertyValue(v).trim(); };
    var totMB = sum(fl.links.map(function (l) { return sum(l[2]); }));
    var encPct = fl.protocols.length ? fl.protocols[0][1] : 0;
    return pageHead('Network flows (NDR)', 'What moves between Lumut, Lok Kawi and the SOC: volumes per encrypted link, who talks most, which protocols, and what was blocked. Built from flow summaries, no packet capture needed.', false) +
      tiles([[(totMB / 1024).toFixed(1) + ' GB', 'Inter-site volume (24 h)', 'info'], [encPct + '%', 'Carried encrypted (IPsec)', 'ok'], ['0', 'Clear-text between sites', 'ok'], [sum(fl.blocked.map(function (b) { return b[2]; })).toLocaleString(), 'Connections blocked', 'bad'], [fl.rare.filter(function (r) { return r[5] !== 'info'; }).length, 'Unusual flows', 'warn'], [fl.talkers.length, 'Active talkers', '']]) +
      '<div class="card flush"><div class="card-head">' + ic('lock') + '<h2>Encrypted links, last 24 hours</h2><span class="spacer"></span><span class="dim small">MB per hour</span></div><div class="links">' + fl.links.map(function (l) {
        var s = sum(l[2]), pk = Math.max.apply(null, l[2]);
        return '<div class="lnk"><div class="lnk-n"><b>' + esc(siteShort(l[0])) + '</b><span class="arrow">⇄</span><b>' + esc(l[1] === socSiteName() ? 'SOC' : siteShort(l[1])) + '</b></div>' + sparkSvg(l[2], col('--violet')) + '<div class="lnk-v"><b>' + (s / 1024).toFixed(2) + ' GB</b><small class="dim">peak ' + pk + ' MB/h</small></div></div>'; }).join('') + '</div></div>' +
      '<div class="grid3">' + card('layers', 'Protocol mix', donut(fl.protocols.map(function (p, i) { return [p[0], p[1], PROTO_COL[i % PROTO_COL.length]]; }), encPct + '%', 'encrypted')) +
        card('server', 'Top talkers (GB, 24 h)', hbars(fl.talkers.map(function (t) { return [esc(t[0]), t[2], esc(siteShort(t[1]))]; }), '--info', function (v) { return v.toFixed(1); })) +
        card('shieldX', 'Blocked by port', hbars(fl.blocked.map(function (b) { return [b[0] + ' / ' + esc(b[1]), b[2]]; }), '--bad')) + '</div>' +
      card('target', 'Unusual flows', '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>When' + tzLabel() + '</th><th>Source</th><th>Destination</th><th>Service</th><th>Why it stands out</th><th>Level</th></tr></thead><tbody>' + fl.rare.map(function (r) {
        return '<tr><td>' + hhmm(Date.now() - r[0] * 1000) + '</td><td><code>' + esc(r[1]) + '</code></td><td><code>' + esc(r[2]) + '</code></td><td>' + esc(r[3]) + '</td><td>' + esc(r[4]) + '</td><td>' + (r[5] === 'info' ? chip('expected', 'ok') : sevPill(r[5])) + '</td></tr>'; }).join('') + '</tbody></table></div>');
  };

  // ---------- executive summary & reports ----------
  var EXEC_PER = { daily: ['Daily', 864e5], weekly: ['Weekly', 7 * 864e5], monthly: ['Monthly', 30 * 864e5] };
  function execData() {
    var per = EXEC_PER[S.settings.execPer || 'weekly'] ? S.settings.execPer || 'weekly' : 'weekly', span = EXEC_PER[per][1], since = Date.now() - span;
    var assets = allAssets(), al = allAlerts(), p = postureScore(assets, al, logRecords()), cs = casesAll(), vs = vulnsAll(), cl = controls(), ar = assetRisk();
    var alP = al.filter(function (a) { return a.t >= since; }), res = alP.filter(function (a) { return a.status === 'resolved' && a.end; });
    var csP = cs.filter(function (c) { return c.created >= since; }), csClosed = cs.filter(function (c) { return c.status === 'closed' && c.closed >= since; });
    var ackT = csP.filter(function (c) { return c.notes.length > 1; }).map(function (c) { return c.notes[1].t - c.created; });
    var mtta = ackT.length ? sum(ackT) / ackT.length : null, mttr = res.length ? sum(res.map(function (a) { return a.end - a.t; })) / res.length : null;
    var enc = assets.filter(function (a) { return a.type === 'encryptor'; }), encAv = enc.length ? sum(enc.map(function (a) { return a.uptime != null ? a.uptime : a.status === 'down' ? 95 : 100; })) / enc.length : null;
    var openV = vs.filter(function (v) { return v.status === 'open'; });
    var wp = ar.filter(function (r) { return r.patchAge != null; }), pc = wp.length ? wp.filter(function (r) { return r.patchAge <= 60; }).length / wp.length * 100 : null;
    var slaMet = cs.length ? cs.filter(function (c) { return !c.breach; }).length / cs.length * 100 : 100;
    var KPI = [
      ['Security posture score', '≥ 85', p.score + ' / 100', p.score >= 85 ? 'ok' : p.score >= 70 ? 'warn' : 'bad'],
      ['Mean time to acknowledge', '≤ 15 min', mtta == null ? '—' : fmtDur(mtta), mtta == null || mtta <= 900000 ? 'ok' : 'warn'],
      ['Mean time to resolve', '≤ 8 h', fmtDur(mttr), mttr == null || mttr <= 288e5 ? 'ok' : 'warn'],
      ['Cases within SLA', '≥ 90%', slaMet.toFixed(0) + '%', slaMet >= 90 ? 'ok' : 'warn'],
      ['Encrypted link availability', '≥ 99.9%', encAv == null ? '—' : encAv.toFixed(2) + '%', encAv == null || encAv >= 99.9 ? 'ok' : encAv >= 99 ? 'warn' : 'bad'],
      ['Critical vulnerabilities open', '0', String(openV.filter(function (v) { return v.severity === 'critical'; }).length), openV.some(function (v) { return v.severity === 'critical'; }) ? 'bad' : 'ok'],
      ['Patch compliance (≤ 60 days)', '≥ 90%', pc == null ? '—' : pc.toFixed(0) + '%', pc == null || pc >= 90 ? 'ok' : 'warn'],
      ['Compliance score (ISO 27001 / CSF)', '≥ 85%', compScore(cl) + '%', compScore(cl) >= 85 ? 'ok' : compScore(cl) >= 65 ? 'warn' : 'bad']
    ];
    var sites = {}; assets.forEach(function (a) { var n = a.site ? a.site.name : 'Other'; var s = sites[n] = sites[n] || { n: 0, up: 0, risk: 0, alerts: 0, cases: 0 }; s.n++; if (a.status === 'up' || a.status === 'slow') s.up++; });
    ar.forEach(function (r) { var n = r.a.site ? r.a.site.name : 'Other'; sites[n].risk = Math.max(sites[n].risk, r.risk); });
    al.filter(function (a) { return a.status !== 'resolved'; }).forEach(function (a) { var as = assets.filter(function (x) { return x.id === a.asset || x.name === a.asset; })[0]; if (as && as.site && sites[as.site.name]) sites[as.site.name].alerts++; });
    cs.filter(function (c) { return c.status !== 'closed'; }).forEach(function (c) { if (sites[c.site]) sites[c.site].cases++; });
    var risks = openV.slice().sort(function (a, b) { return b.score * SEVW[b.severity] - a.score * SEVW[a.severity]; }).slice(0, 3).map(function (v) { return [v.severity, v.title + ' (' + v.asset + ')', v.fix]; });
    cs.filter(function (c) { return c.status !== 'closed' && (c.severity === 'high' || c.severity === 'critical'); }).slice(0, 2).forEach(function (c) { risks.unshift([c.severity, c.title, 'Case ' + c.id + ', owner ' + c.owner + ', ' + c.status]); });
    var lb = scoreLabel(p.score), openHi = cs.filter(function (c) { return c.status !== 'closed' && (c.severity === 'high' || c.severity === 'critical'); });
    var headline = 'Overall posture is ' + lb[0].toUpperCase() + ' (' + p.score + '/100). ' + (openHi.length ? openHi.length + ' high-severity case' + (openHi.length > 1 ? 's are' : ' is') + ' being handled' + (openHi[0] ? ', mainly at ' + siteShort(openHi[0].site) : '') + '. ' : 'No high-severity cases are open. ') +
      (enc.length ? (enc.every(function (a) { return a.status !== 'down'; }) ? 'All encrypted links are up' : 'An encrypted link is down') + ' and no clear-text traffic was seen between sites. ' : '') + 'No confirmed data compromise.';
    return { per: per, span: span, since: since, p: p, lb: lb, KPI: KPI, sites: sites, risks: risks, headline: headline, alP: alP, res: res, csP: csP, csClosed: csClosed, iocHits: iocHits().length, comp: compScore(cl) };
  }
  views.exec = function () {
    var d = execData(), now = new Date();
    return pageHead('Executive summary', 'One page for commanders: posture, service levels, risks and what the SOC did this period. Print it or save it as PDF.', false) +
      '<div class="page-tools no-print"><div class="seg" role="group" aria-label="Report period">' + Object.keys(EXEC_PER).map(function (k) { return '<button data-per="' + k + '" class="' + (d.per === k ? 'on' : '') + '">' + EXEC_PER[k][0] + '</button>'; }).join('') + '</div><span class="spacer"></span>' +
        '<button class="btn" id="execDl">' + ic('download') + 'Download report</button><button class="btn primary" id="execPrint">' + ic('file') + 'Print / save PDF</button></div>' +
      '<div class="exec">' +
      '<div class="card exec-head"><div class="eh-g">' + gauge(d.p.score) + '</div><div class="eh-t"><div class="eyebrow">' + EXEC_PER[d.per][0] + ' security report · ' + esc(CFG.orgName || 'ATM Nightwatch') + '</div><h2>' + esc(d.lb[0]) + '</h2><p>' + esc(d.headline) + '</p><small class="dim">Period ' + fullTime(d.since) + ' to ' + fullTime(now.getTime()) + ' · classification: RESTRICTED (POC)</small></div>' +
        '<div class="eh-n">' + tiles([[d.alP.length, 'Alerts raised', 'warn'], [d.res.length, 'Alerts resolved', 'ok'], [d.csP.length, 'Cases opened', 'info'], [d.csClosed.length, 'Cases closed', 'teal'], [d.iocHits, 'Threat indicators seen', 'bad'], [d.comp + '%', 'Compliance', 'violet']]) + '</div></div>' +
      '<div class="split">' + card('clock', 'Service levels & KPIs', '<table class="tbl compact"><thead><tr><th>Measure</th><th>Target</th><th>Actual</th><th></th></tr></thead><tbody>' + d.KPI.map(function (k) { return '<tr><td>' + k[0] + '</td><td class="dim">' + k[1] + '</td><td><b>' + k[2] + '</b></td><td>' + chip(k[3] === 'ok' ? 'met' : k[3] === 'warn' ? 'watch' : 'missed', k[3]) + '</td></tr>'; }).join('') + '</tbody></table>') +
        card('server', 'Sites', '<table class="tbl compact"><thead><tr><th>Site</th><th>Assets up</th><th>Open alerts</th><th>Open cases</th><th>Highest asset risk</th></tr></thead><tbody>' + Object.keys(d.sites).map(function (n) { var s = d.sites[n]; return '<tr><td><b>' + esc(n === socSiteName() ? 'SOC (' + n + ')' : n) + '</b></td><td>' + s.up + ' / ' + s.n + '</td><td>' + s.alerts + '</td><td>' + s.cases + '</td><td class="risk-c">' + bar(s.risk, riskCls(s.risk)) + '<b>' + s.risk + '</b></td></tr>'; }).join('') + '</tbody></table>') + '</div>' +
      card('alert', 'Top risks and actions', '<ol class="risk-list">' + d.risks.map(function (r) { return '<li>' + sevPill(r[0]) + '<span><b>' + esc(r[1]) + '</b><br><small class="dim">Action: ' + esc(r[2]) + '</small></span></li>'; }).join('') + '</ol>') +
      '</div>';
  };
  function execReportHtml() {
    var d = execData(), css = 'body{font:14px/1.45 system-ui,sans-serif;color:#111;max-width:900px;margin:24px auto;padding:0 16px}h1{font-size:22px;margin:0}h2{font-size:16px;margin:22px 0 8px;border-bottom:1px solid #ccc;padding-bottom:4px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:5px 8px;text-align:left}th{background:#f2f4f7}.ok{color:#0a7d3c}.warn{color:#a35b00}.bad{color:#b4231a}.muted{color:#666}';
    var row = function (a) { return '<tr>' + a.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; };
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + EXEC_PER[d.per][0] + ' security report</title><style>' + css + '</style></head><body>' +
      '<p class="muted">RESTRICTED (POC) · generated ' + esc(fullTime(Date.now())) + '</p><h1>ATM Nightwatch · ' + EXEC_PER[d.per][0] + ' security report</h1><p class="muted">Period ' + esc(fullTime(d.since)) + ' to ' + esc(fullTime(Date.now())) + '</p>' +
      '<h2>Summary</h2><p><b>Posture ' + d.p.score + '/100 (' + esc(d.lb[0]) + ').</b> ' + esc(d.headline) + '</p>' +
      '<h2>Service levels</h2><table><tr><th>Measure</th><th>Target</th><th>Actual</th><th>Status</th></tr>' + d.KPI.map(function (k) { return row([k[0], k[1], '<b>' + k[2] + '</b>', '<span class="' + k[3] + '">' + (k[3] === 'ok' ? 'met' : k[3] === 'warn' ? 'watch' : 'missed') + '</span>']); }).join('') + '</table>' +
      '<h2>Activity</h2><table>' + row(['Alerts raised', d.alP.length]) + row(['Alerts resolved', d.res.length]) + row(['Cases opened', d.csP.length]) + row(['Cases closed', d.csClosed.length]) + row(['Threat indicators sighted', d.iocHits]) + row(['Compliance score', d.comp + '%']) + '</table>' +
      '<h2>Sites</h2><table><tr><th>Site</th><th>Assets up</th><th>Open alerts</th><th>Open cases</th><th>Highest risk</th></tr>' + Object.keys(d.sites).map(function (n) { var s = d.sites[n]; return row([esc(n), s.up + ' / ' + s.n, s.alerts, s.cases, s.risk]); }).join('') + '</table>' +
      '<h2>Top risks and actions</h2><ol>' + d.risks.map(function (r) { return '<li><b>[' + r[0] + ']</b> ' + esc(r[1]) + '<br><span class="muted">Action: ' + esc(r[2]) + '</span></li>'; }).join('') + '</ol>' +
      '<p class="muted">Prepared by: ' + esc(opName()) + ' · SOC duty desk</p></body></html>';
  }
  function bindExec() {
    app.querySelectorAll('[data-per]').forEach(function (b) { b.onclick = function () { S.settings.execPer = b.getAttribute('data-per'); save(); render(true); }; });
    var p = $('#execPrint'); if (p) p.onclick = function () { document.body.classList.add('print-exec'); window.print(); setTimeout(function () { document.body.classList.remove('print-exec'); }, 500); };
    var d = $('#execDl'); if (d) d.onclick = function () { var per = S.settings.execPer || 'weekly'; download('nightwatch-' + per + '-report-' + new Date().toISOString().slice(0, 10) + '.html', execReportHtml(), 'text/html'); toast('Report downloaded'); };
  }

  // ---------- overview strip linking the SOC modules ----------
  function socStrip() {
    var cs = casesAll().filter(function (c) { return c.status !== 'closed'; }), hits = iocHits(), at = attackHits(), cov = 0, all = 0, obs = 0;
    ATTACK.forEach(function (t) { t[2].forEach(function (q) { all++; if (q[2]) cov++; if (at[q[0]].n || at[q[0]].alerts) obs++; }); });
    var vs = vulnsAll().filter(function (v) { return v.status === 'open'; }), us = uebaUsers(), cl = controls();
    function m(href, icon, cls, v, l, s) { return '<a class="sm-card" href="' + href + '"><span class="kpi-ic ' + cls + '">' + ic(icon) + '</span><span class="sm-t"><b>' + v + '</b><span>' + l + '</span><small>' + s + '</small></span></a>'; }
    return '<div class="soc-strip">' +
      m('#/cases', 'briefcase', 'info', cs.length, 'Open cases', cs.filter(function (c) { return c.breach; }).length + ' past SLA') +
      m('#/intel', 'crosshair', 'bad', hits.length, 'Threat indicators seen', iocsAll().length + ' indicators loaded') +
      m('#/mitre', 'matrix', 'warn', Math.round(cov / all * 100) + '%', 'ATT&CK coverage', obs + ' techniques observed') +
      m('#/vulns', 'bug', 'violet', vs.length, 'Open vulnerabilities', vs.filter(function (v) { return v.severity === 'critical'; }).length + ' critical') +
      m('#/compliance', 'checklist', 'teal', compScore(cl) + '%', 'Compliance', cl.filter(function (c) { return c.status === 'fail'; }).length + ' controls failing') +
      m('#/ueba', 'users', 'ok', us.filter(function (u) { return u.risk >= 70; }).length, 'High-risk accounts', us.length + ' accounts tracked') + '</div>';
  }

  views[''] = function () {
    var r = range(), cur = series(r, 0), prev = series(r, 1), assets = allAssets(), oa = openAlerts(), demo = demoOn();
    var hasLogs = logRecords().length > 0, logEv = sum(cur.logs), blocked = sum(cur.blocked);
    var checks = sum(cur.n), fails = sum(cur.f), hi = oa.filter(function (a) { return a.severity === 'critical' || a.severity === 'high'; }).length;
    var down = assets.filter(function (a) { return a.status === 'down'; }).length, reporting = assets.filter(function (a) { return a.status === 'up' || a.status === 'slow'; }).length;
    var avail = cur.n.map(function (x, i) { return x ? (x - cur.f[i]) / x * 100 : 100; });
    var availNow = checks ? ((checks - fails) / checks * 100) : null;
    function kpi(icon, cls, label, value, sub, spark, href) {
      return '<a class="card kpi" href="' + href + '"><div class="kpi-head"><span class="kpi-ic ' + cls + '">' + ic(icon) + '</span>' + label + '</div><div class="kpi-body"><div class="kpi-v">' + value + '</div>' + spark + '</div><div class="kpi-sub">' + sub + '</div></a>';
    }
    var logAssets = {}; logRecords().forEach(function (r) { if (r.t >= cur.start) logAssets[r.asset] = 1; });
    var monNames = {}; assets.forEach(function (a) { monNames[a.id] = 1; monNames[a.name] = 1; });
    var extraAssets = Object.keys(logAssets).filter(function (k) { return !monNames[k]; }).length;
    var c = getComputedStyle(document.documentElement);
    var col = function (v) { return c.getPropertyValue(v).trim(); };
    var evs = allEvents();
    var recsP = logRecords().filter(function (r) { return r.t >= cur.start; });
    var alertsP = allAlerts().filter(function (a) { return a.t >= cur.start || a.status !== 'resolved'; });
    var resolved = allAlerts().filter(function (a) { return a.status === 'resolved' && a.end && a.end >= cur.start; });
    var mttr = resolved.length ? sum(resolved.map(function (a) { return a.end - a.t; })) / resolved.length : null;
    var enc = assets.filter(function (a) { return a.type === 'encryptor'; }), encN = enc.length, encUp = enc.filter(function (a) { return a.status === 'up' || a.status === 'slow'; }).length; var encSlow = enc.filter(function (a) { return a.status === 'slow'; }).length;
    var cryptoS = cur.n.map(function () { return 0; }), cryptoN = 0;
    recsP.forEach(function (r) { if (r.type !== 'crypto') return; cryptoN++; var k = Math.floor((r.t - cur.start) / cur.step); if (k >= 0 && k < cryptoS.length) cryptoS[k]++; });
    function top(list, key, byCount) {
      var m = {}; list.forEach(function (r) { if (r[key]) m[r[key]] = (m[r[key]] || 0) + (byCount ? r.count || 1 : 1); });
      return Object.keys(m).map(function (k) { return [esc(k), m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
    }
    return pageHead('Security overview', demo ? 'POC: two agent sites (Pangkalan TLDM Lumut, Kem Lok Kawi) feeding the SOC server at Mindef KL. Simulated data.' : 'A live view of your monitored assets, alerts and security activity.', true) + showBar() +
      postureCard(assets, allAlerts(), logRecords()) +
      '<div class="kpis six">' +
        (hasLogs ? kpi('activity', 'ok', 'Events monitored', (logEv + checks).toLocaleString(), delta(logEv + checks, sum(prev.logs) + sum(prev.n), prev.start, null), sparkSvg(cur.logs.map(function (x, i) { return x + cur.n[i]; }), col('--ok')), '#/events')
          : kpi('activity', 'ok', 'Health checks run', checks.toLocaleString(), delta(checks, sum(prev.n), prev.start, null), sparkSvg(cur.n, col('--ok')), '#/assets')) +
        (hasLogs ? kpi('shieldCheck', 'teal', 'Threats blocked', blocked.toLocaleString(), delta(blocked, sum(prev.blocked), prev.start, null), sparkSvg(cur.blocked, col('--teal')), '#/events?type=blocked')
          : kpi('shieldX', 'bad', 'Failures detected', fails.toLocaleString(), delta(fails, sum(prev.f), prev.start, false), sparkSvg(cur.f, col('--bad')), '#/assets')) +
        kpi('alert', 'warn', 'Active alerts', String(oa.length), '<span class="delta ' + (hi ? 'warn' : 'dim') + '">● ' + hi + ' high priority</span>', sparkSvg(cur.alerts, col('--warn')), '#/alerts') +
        kpi('server', 'info', 'Monitored assets', String(assets.length + extraAssets), '<span class="delta info">● ' + reporting + ' reporting' + (down ? '</span> <span class="delta bad">· ' + down + ' down' : '') + '</span>' +
          (extraAssets ? '<span class="dim"> · ' + extraAssets + ' from logs</span>' : availNow != null ? '<span class="dim"> · ' + availNow.toFixed(availNow === 100 ? 0 : 2) + '% available</span>' : ''), sparkSvg(avail, col('--info'), { floor: Math.min.apply(null, avail.concat([99])) - 1, min: 100 }), '#/assets') +
        kpi('lock', 'violet', 'Encrypted links', encN ? encUp + ' / ' + encN : '—', '<span class="delta ' + (encN && encUp < encN ? 'bad' : encSlow ? 'warn' : 'ok') + '">● ' + (encN ? (encN - encUp ? (encN - encUp) + ' down' : encSlow ? encSlow + ' degraded' : 'all up') : 'no encryptors') + '</span><span class="dim"> · ' + cryptoN.toLocaleString() + ' crypto events</span>', sparkSvg(cryptoS, col('--violet')), '#/assets') +
        kpi('clock', 'teal', 'Mean time to resolve', fmtDur(mttr), '<span class="delta dim">' + resolved.length + ' resolved this period</span>', sparkSvg(cur.alerts.map(function (x, i) { return x; }), col('--teal')), '#/reports') +
      '</div>' + socStrip() +
      '<div class="split stats-top">' + statCard('activity', 'Security events over time', volumeChart(recsP, cur), ['#/events', 'Event stream']) +
        statCard('alert', 'Alerts by severity', donut(['critical', 'high', 'medium', 'low'].map(function (s) { return [s.charAt(0).toUpperCase() + s.slice(1), alertsP.filter(function (a) { return a.severity === s; }).length, SEV_COL[s]]; }), alertsP.length, 'alerts') +
          '<div class="mini-tiles"><div><b>' + oa.length + '</b><span>Open</span></div><div><b>' + allAlerts().filter(function (a) { return a.status === 'ack'; }).length + '</b><span>Acknowledged</span></div><div><b>' + resolved.length + '</b><span>Resolved</span></div></div>', ['#/alerts', 'Alerts']) +
      '</div>' +
      '<div class="grid3">' +
        statCard('globe', 'Top blocked sources', hbars(top(recsP.filter(function (r) { return r.type === 'blocked' && r.origin; }), 'origin', true), '--threat'), ['#/map', 'Threat map']) +
        statCard('target', 'Most targeted assets', hbars(top(recsP.filter(function (r) { return r.type === 'blocked' || r.type === 'detection' || r.alert; }), 'asset', false), '--bad'), ['#/assets', 'Assets']) +
        statCard('layers', 'Events by type', hbars(Object.keys(LOG_TYPES).map(function (t) { var n = recsP.filter(function (r) { return r.type === t; }).length; return [LOG_TYPES[t][0], n, recsP.length ? Math.round(n / recsP.length * 100) + '%' : '', TYPE_COL[t]]; }).filter(function (r) { return r[1]; }).sort(function (a, b) { return b[1] - a[1]; })), null) +
      '</div>' +
      '<div class="split">' + statCard('server', 'Site health', siteHealth(assets), ['#/assets', 'All assets']) + statCard('lock', 'Encryption status', cryptoStatus(assets, logRecords(), allAlerts(), cur.start), null) + '</div>' +
      '<div class="split">' +
        '<div class="card flush"><div class="card-head">' + ic('alert') + '<h2>Recent alerts</h2><span class="count">' + oa.length + '</span><span class="spacer"></span><a class="btn sm ghost" href="#/alerts">View all alerts</a></div>' +
          (allAlerts().length ? '<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Alert name</th><th>Severity</th><th>Asset</th><th>Detected' + tzLabel() + '</th><th>Status</th>' + (socOn() ? '<th>Assignee</th>' : '') + '</tr></thead><tbody>' + alertRows(allAlerts().slice(0, 6), false) + '</tbody></table></div>'
            : '<p class="empty">No alerts. Everything monitored is healthy.</p>') + '</div>' +
        '<div class="card flush"><div class="card-head">' + ic('activity') + '<h2>Live event feed</h2><span class="spacer"></span><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>' +
          feedList(evs, 6) + '<a class="card-link" href="#/events">View event stream</a></div>' +
      '</div>' + (demo ? pocAssessment(oa, cur.start) : '') +
      (demo ? '' : '<div class="split even">' +
        '<div class="card"><div class="card-head bare">' + ic('shieldCheck') + '<h2>Device posture</h2><span class="spacer"></span><a class="btn sm ghost" href="#/audit">Audit</a></div>' + postureBlock() + '</div>' +
        '<div class="card"><div class="card-head bare">' + ic('lock') + '<h2>Security tools</h2></div><div class="tools">' +
          [['encrypt', 'lock', 'Encrypt', 'Messages & files'], ['url', 'link', 'URL scanner', 'Check suspicious links'], ['password', 'key', 'Password check', 'Strength & breaches'], ['integrity', 'file', 'File integrity', 'Detect tampering']]
            .map(function (t) { return '<a class="tool" href="#/' + t[0] + '">' + ic(t[1]) + '<b>' + t[2] + '</b><span>' + t[3] + '</span></a>'; }).join('') + '</div></div>' +
      '</div>');
  };
  function postureBlock() {
    var a = lastAudit;
    if (!a) return '<p class="dim">Checking this device…</p>';
    var col = a.score >= 80 ? 'var(--ok)' : a.score >= 60 ? 'var(--warn)' : 'var(--bad)', C = 2 * Math.PI * 34;
    var issues = a.list.filter(function (x) { return x.level === 'fail' || x.level === 'warn'; });
    return '<div class="posture"><div class="ring sm"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" fill="none" stroke="var(--panel2)" stroke-width="8"/>' +
      '<circle cx="40" cy="40" r="34" fill="none" stroke="' + col + '" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - a.score / 100)).toFixed(1) + '" transform="rotate(-90 40 40)"/></svg><div class="lbl"><b>' + a.score + '</b></div></div>' +
      '<div>' + (issues.length ? issues.slice(0, 3).map(function (x) { return '<div class="small"><span class="' + (x.level === 'fail' ? 'bad' : 'warn') + '">●</span> ' + esc(x.title) + '</div>'; }).join('') : '<div class="ok small">● No issues found on this device</div>') +
      '<div class="dim small">Checked ' + ago(a.t) + '</div></div></div>';
  }

  views.map = function () {
    var r = range(), sg = siteGroups(), b = bucketDef(r), start = Date.now() - b.step * b.n;
    var rows = sg.sites.filter(function (s) { return !s.logOnly; }).sort(function (x, y) { return y.down - x.down || y.count - x.count; }).map(function (s) {
      var n = 0, f = 0, ms = 0, mc = 0;
      s.assets.forEach(function (a) {
        if (a.source === 'server' && r !== '1h' && a.hourly.length) a.hourly.forEach(function (h) { if (h[0] * 1000 >= start - 3600000) { n += h[1]; f += h[2]; ms += h[3]; mc += h[4]; } });
        else a.history.forEach(function (h) { if (h.t >= start) { n++; if (!h.ok) f++; else if (h.ms != null) { ms += h.ms; mc++; } } });
      });
      return '<tr><td><a href="#/assets?site=' + encodeURIComponent(s.name) + '"><b>' + esc(s.name) + '</b></a> <span class="code-tag">' + esc(s.code) + '</span></td><td class="mono">' + s.count + '</td>' +
        '<td>' + (s.down ? '<span class="bad">' + s.down + ' down</span>' : '<span class="ok">All up</span>') + '</td><td class="mono">' + n.toLocaleString() + '</td><td class="mono ' + (f ? 'bad' : '') + '">' + f.toLocaleString() + '</td>' +
        '<td class="mono">' + (mc ? Math.round(ms / mc) + ' ms' : '—') + '</td><td class="mono">' + (n ? ((n - f) / n * 100).toFixed(2) + '%' : '—') + '</td></tr>';
    }).join('');
    var hasLogs = logRecords().length > 0;
    var logRows = sg.sites.filter(function (s) { return s.events; }).sort(function (a, b) { return b.events - a.events; }).map(function (s) {
      var fromHere = sg.origins.filter(function (o) { return o.name === s.name; })[0];
      return '<tr><td><b>' + esc(s.name) + '</b> <span class="code-tag">' + esc(s.code) + '</span></td><td class="mono">' + s.events.toLocaleString() + '</td><td class="mono">' + s.blockedHere.toLocaleString() + '</td><td class="mono">' + (fromHere ? fromHere.threats.toLocaleString() : '0') + '</td></tr>';
    }).concat(sg.origins.filter(function (o) { return !sg.sites.some(function (s) { return s.name === o.name; }); }).map(function (o) {
      return '<tr><td><b>' + esc(o.name) + '</b> <span class="code-tag threat">' + esc(o.code) + '</span></td><td class="mono">0</td><td class="mono">0</td><td class="mono threat">' + o.threats.toLocaleString() + '</td></tr>';
    })).join('');
    return pageHead('Threat map', 'Your sites, their health, and where blocked threats came from. Click a site to see its assets.', true) + mapCard(true) +
      (hasLogs ? '<div class="card flush"><div class="card-head">' + ic('shieldCheck') + '<h2>Location activity</h2><span class="spacer"></span><span class="dim small">' + esc(logName()) + ' · ' + RANGE_LABEL[r] + '</span></div>' +
        (logRows ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Location</th><th>Events received</th><th>Threats blocked here</th><th>Threats from location</th></tr></thead><tbody>' + logRows + '</tbody></table></div>' : '<p class="empty">No located log events in this time window.</p>') + '</div>' : '') +
      '<div class="card flush"><div class="card-head">' + ic('layers') + '<h2>Site health</h2><span class="spacer"></span><span class="dim small">' + RANGE_LABEL[r] + '</span></div>' +
        (rows ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Location</th><th>Assets</th><th>Status</th><th>Checks</th><th>Failures</th><th>Avg response</th><th>Availability</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="empty">No located assets yet.</p>') +
        (sg.unplaced.length ? '<p class="note" style="margin:0 16px 16px">' + sg.unplaced.length + ' asset' + (sg.unplaced.length === 1 ? ' has' : 's have') + ' no site: ' + sg.unplaced.slice(0, 6).map(function (a) { return esc(a.name); }).join(', ') + (sg.unplaced.length > 6 ? '…' : '') +
          '. Add <code>"site"</code> in <code>monitors.json</code> (town name from the built-in list, or <code>lat</code>/<code>lon</code>).</p>' : '') + '</div>';
  };

  var evFilter = { sev: 'all', src: 'all', type: 'all', q: '' }, evPage = 0, EV_PER = 40;
  function hashParam(k) { var m = location.hash.match(new RegExp('[?&]' + k + '=([^&]*)')); return m ? decodeURIComponent(m[1]) : null; }
  views.events = function () {
    var r = range(), since = Date.now() - RANGES[r];
    var hq = hashParam('q'), ht = hashParam('type');
    if (hq != null) { evFilter.q = hq.toLowerCase(); evPage = 0; history.replaceState(null, '', '#/events'); }
    if (ht != null) { evFilter.type = ht; evPage = 0; history.replaceState(null, '', '#/events'); }
    var list = allEvents().filter(function (e) {
      return e.t >= since && (evFilter.sev === 'all' || e.sev === evFilter.sev) && (evFilter.src === 'all' || e.src === evFilter.src) &&
        (evFilter.type === 'all' || (e.rec && e.rec.type === evFilter.type)) &&
        (!evFilter.q || (e.title + ' ' + (e.sub || '') + ' ' + (e.msg || '')).toLowerCase().indexOf(evFilter.q) >= 0);
    });
    var pages = Math.max(1, Math.ceil(list.length / EV_PER)); evPage = Math.min(evPage, pages - 1);
    var srcs = [['all', 'All sources'], ['Server monitor', 'Server monitor'], ['This device', 'This device']];
    if (logRecords().length) srcs.push([logName(), logName()]);
    var sel = function (id, cur, opts) { return '<select id="' + id + '" class="inline">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    return pageHead('Event stream', 'Everything ' + esc(CFG.appName || 'ATM Nightwatch') + ' observed: server monitor results, security-log events and activity on this device.', true) +
      '<div class="card flush"><div class="toolbar">' +
        '<input type="search" id="evQ" placeholder="Search events…" value="' + esc(evFilter.q) + '">' +
        sel('evSev', evFilter.sev, [['all', 'All severities'], ['critical', 'Critical'], ['warning', 'Warning'], ['info', 'Info'], ['ok', 'OK']]) +
        sel('evSrc', evFilter.src, srcs) +
        (logRecords().length ? sel('evType', evFilter.type, [['all', 'All event types']].concat(Object.keys(LOG_TYPES).map(function (k) { return [k, LOG_TYPES[k][0]]; }))) : '') +
        '<span class="spacer"></span>' +
        '<button class="btn sm ghost" id="exCsv">' + ic('download') + 'CSV</button><button class="btn sm ghost" id="exJson">' + ic('download') + 'JSON</button><button class="btn sm danger" id="clr">Clear device log</button></div>' +
        (list.length ? '<ul class="feed wide">' + list.slice(evPage * EV_PER, (evPage + 1) * EV_PER).map(function (e) {
          return '<li><button class="feed-btn" data-detail="' + detKey({ ev: e }) + '">' + evIcon(e) + '<div class="feed-main"><b>' + esc(e.title) + '</b><span class="dim">' + (e.sub ? '<span class="mono">' + esc(e.sub) + '</span> · ' : '') + esc(e.src) + (e.msg && e.msg !== e.title ? ' · ' + esc(e.msg) : '') + '</span></div>' +
            '<span class="sev ' + e.sev + '">' + e.sev + '</span><time class="mono dim">' + hhmm(e.t, true) + '</time></button></li>';
        }).join('') + '</ul>' : '<p class="empty">No events match.</p>') + pager(list.length, evPage, EV_PER, 'ev') + '</div>';
  };
  function bindEvents() {
    bindRange();
    $('#evSev').onchange = function () { evFilter.sev = this.value; evPage = 0; render(true); };
    $('#evSrc').onchange = function () { evFilter.src = this.value; evPage = 0; render(true); };
    var et = $('#evType'); if (et) et.onchange = function () { evFilter.type = this.value; evPage = 0; render(true); };
    var q = $('#evQ'); q.oninput = function () { evFilter.q = q.value.toLowerCase(); evPage = 0; clearTimeout(q.t); q.t = setTimeout(function () { render(true); var n = $('#evQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    function csvCell(c) { var v = String(c); if (/^[=+@\-\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
    $('#exCsv').onclick = function () {
      var rows = [['time', 'severity', 'source', 'title', 'asset_or_module', 'detail']].concat(allEvents().map(function (e) { return [new Date(e.t).toISOString(), e.sev, e.src, e.title, e.sub || '', e.msg || '']; }));
      download('atm-nightwatch-events.csv', rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n'), 'text/csv');
    };
    $('#exJson').onclick = function () { download('atm-nightwatch-events.json', JSON.stringify(allEvents().map(function (e) { var x = Object.assign({}, e); delete x.rec; return x; }), null, 2), 'application/json'); };
    $('#clr').onclick = function () { if (confirm('Delete the ' + S.events.length + ' events stored on this device? (Server and log events are not affected.)')) { S.events = []; save(); logEvent('info', 'System', 'Device event log cleared'); render(true); } };
  }

  var alFilter = { status: 'active', sev: 'all' }, alPage = 0, AL_PER = 20;
  views.alerts = function () {
    var all = allAlerts(), list = all.filter(function (a) {
      return (alFilter.status === 'all' || (alFilter.status === 'active' ? a.status !== 'resolved' : alFilter.status === 'mine' ? (a.soc && SOC.me && a.assignee === SOC.me.user && a.status !== 'resolved') : a.status === alFilter.status)) && (alFilter.sev === 'all' || a.severity === alFilter.sev);
    });
    var pages = Math.max(1, Math.ceil(list.length / AL_PER)); alPage = Math.min(alPage, pages - 1);
    var cnt = function (s) { return all.filter(function (a) { return s === 'active' ? a.status !== 'resolved' : s === 'mine' ? (a.soc && SOC.me && a.assignee === SOC.me.user && a.status !== 'resolved') : s === 'all' || a.status === s; }).length; };
    return pageHead('Security alerts', 'Investigate detections and track them to resolution. Click an alert for details.', false) +
      '<div class="card flush"><div class="toolbar"><div class="seg" role="tablist">' + [['active', 'Active']].concat(socOn() ? [['mine', 'Mine']] : [], [['open', 'Open'], ['ack', 'Acknowledged'], ['resolved', 'Resolved'], ['all', 'All']]).map(function (t) {
        return '<button role="tab" data-st="' + t[0] + '" class="' + (alFilter.status === t[0] ? 'on' : '') + '">' + t[1] + ' <span class="count">' + cnt(t[0]) + '</span></button>'; }).join('') + '</div>' +
        '<span class="spacer"></span><select id="alSev" class="inline">' + [['all', 'All severities'], ['critical', 'Critical'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === alFilter.sev ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
        (list.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Alert</th><th>Severity</th><th>Asset</th><th>Detected' + tzLabel() + '</th><th>Status</th>' + (socOn() ? '<th>Assignee</th>' : '') + '<th></th></tr></thead><tbody>' + alertRows(list.slice(alPage * AL_PER, (alPage + 1) * AL_PER), true) + '</tbody></table></div>' : '<p class="empty">No alerts in this view.</p>') +
        pager(list.length, alPage, AL_PER, 'al') +
      '</div><p class="note">' + (socOn() ? 'Connected to the SOC service: alerts, assignments and comments are shared with the whole team and every action is recorded in the audit trail. ' : '') + 'Alerts come from the 24/7 server monitor (outages, certificate expiry), imported security logs (high and critical findings) and this device (browser monitors, file integrity, key misuse, device posture). ' +
      'Server alerts resolve automatically when the service recovers.' + (socOn() ? '' : ' Acknowledgements and notes are stored on this device.') + '</p>';
  };
  function alertAction(id, act) {
    var a = allAlerts().filter(function (x) { return x.id === id; })[0]; if (!a) return;
    if (a.soc) {
      if (act === 'take') return socAlertDo(a, { action: 'assign', assignee: SOC.me.user }, 'Alert assigned to you');
      if (act === 'note') { var c = prompt('Comment on “' + a.title + '” (visible to the whole team)'); if (c == null || !c.trim()) return; return socAlertDo(a, { action: 'comment', text: c.trim() }, 'Comment added'); }
      return socAlertDo(a, { action: { ack: 'ack', res: 'resolve', reopen: 'reopen' }[act] }, { ack: 'Alert acknowledged', res: 'Alert resolved', reopen: 'Alert reopened' }[act]);
    }
    if (act === 'ack') { setAlertStatus(id, 'ack'); logEvent('info', 'Alerts', 'Acknowledged: ' + a.title + ' (' + a.asset + ')'); toast('Alert acknowledged'); }
    else if (act === 'res') { setAlertStatus(id, 'resolved'); logEvent('ok', 'Alerts', 'Resolved: ' + a.title + ' (' + a.asset + ')'); toast('Alert resolved'); }
    else if (act === 'reopen') { setAlertStatus(id, 'open'); toast('Alert reopened'); }
    else if (act === 'note') { var n = prompt('Note for “' + a.title + '”', (a.triage && a.triage.note) || ''); if (n == null) return; setAlertStatus(id, a.status === 'resolved' ? 'resolved' : a.status, n.trim()); }
    refreshChrome();
  }
  function bindAlerts() {
    app.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { alFilter.status = b.getAttribute('data-st'); alPage = 0; render(true); }; });
    $('#alSev').onchange = function () { alFilter.sev = this.value; alPage = 0; render(true); };
    app.querySelectorAll('tr[data-aid] button:not([data-detail])').forEach(function (b) {
      b.onclick = function () {
        var id = b.closest('tr').getAttribute('data-aid');
        alertAction(id, b.hasAttribute('data-take') ? 'take' : b.hasAttribute('data-ack') ? 'ack' : b.hasAttribute('data-res') ? 'res' : b.hasAttribute('data-reopen') ? 'reopen' : 'note');
        render(true);
      };
    });
  }

  // ---------- detail dialog ----------
  var lastFocus = null;
  function showOverlay(html, onAct) {
    var ov = $('#overlay');
    ov.innerHTML = '<div class="backdrop" data-dlg="backdrop"><section class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">' + html + '</section></div>';
    ov.hidden = false; document.body.classList.add('modal-open');
    ov.onclick = function (ev) {
      var b = ev.target.closest('[data-dlg]'); if (!b) return;
      var act = b.getAttribute('data-dlg');
      if (act === 'backdrop' && b !== ev.target) return;
      if (act === 'close' || act === 'backdrop') { closeDetail(); return; }
      onAct(act, b);
    };
    var c = ov.querySelector('[data-dlg="close"]'); if (c) c.focus();
  }
  var ACT_LABEL = { created: 'Created', ack: 'Acknowledged', resolve: 'Resolved', resolved: 'Resolved', reopen: 'Reopened', assign: 'Assignment', comment: 'Comment', severity: 'Severity changed' };
  function openSocCase(a) {
    lastFocus = lastFocus || document.activeElement;
    showOverlay('<div class="dlg-top"><span class="mini">Case #' + a.socId + '</span><button class="icon-btn" data-dlg="close" aria-label="Close">' + ic('x') + '</button></div><div class="dlg-body"><p class="dim">Loading case…</p></div>', function () {});
    Promise.all([api('alerts/' + a.socId), can('assign_any') ? api('users') : Promise.resolve({ users: [] })]).then(function (r) {
      var c = r[0], al = c.alert, users = r[1].users, me = SOC.me.user;
      var sevCls = { critical: 'bad', high: 'warn', medium: 'info', low: 'violet' }[al.severity] || 'info';
      var rows = [['Case', '#' + al.id], ['Rule', al.rule], ['Asset', al.asset || '—'], ['First seen', fullTime(al.first_seen)], ['Last seen', fullTime(al.last_seen)],
        ['Occurrences', String(al.count)], ['Source', al.source === 'monitor' ? '24/7 server monitor' : 'SOC detection rules']];
      if (al.detail) rows.push(['Detail', al.detail]);
      var assignCtl = can('assign_any') ? '<select id="caseAssign" class="inline"><option value="">Unassigned</option>' + users.map(function (u) { return '<option' + (u.user === al.assignee ? ' selected' : '') + ' value="' + esc(u.user) + '">' + esc(u.user) + ' (' + esc(u.role) + ')</option>'; }).join('') + '</select>'
        : '<b>' + esc(al.assignee || 'Unassigned') + '</b>' + (can('assign_self') && al.assignee !== me && al.status !== 'resolved' ? ' <button class="btn sm ghost" data-dlg="take">Take case</button>' : '');
      var sevCtl = can('severity') ? '<select id="caseSev" class="inline">' + ['critical', 'high', 'medium', 'low'].map(function (x) { return '<option' + (x === al.severity ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' : sevPill(al.severity);
      var html = '<div class="dlg-top"><span class="mini">Case #' + al.id + '</span><button class="icon-btn" data-dlg="close" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="dlg-body"><span class="ev-ic big ' + sevCls + '">' + ic('alert') + '</span><h2 id="dlgTitle">' + esc(al.title) + '</h2>' +
        '<div class="row">' + sevPill(al.severity) + statusPill(al.status) + '</div>' +
        '<div class="case-ctl"><label>Assignee ' + assignCtl + '</label><label>Severity ' + sevCtl + '</label></div>' +
        '<dl>' + rows.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>' +
        '<h3 class="dlg-h">Timeline</h3><ol class="timeline">' + c.timeline.map(function (t) {
          return '<li><span class="tl-dot ' + esc(t.action) + '"></span><div><b>' + esc(ACT_LABEL[t.action] || t.action) + '</b> <span class="dim small">' + esc(t.user) + ' · ' + hhmm(t.t, true) + '</span>' + (t.text ? '<div class="tl-text">' + esc(t.text) + '</div>' : '') + '</div></li>';
        }).join('') + '</ol>' +
        (can('comment') ? '<label class="f">Add a comment for the team<textarea id="caseComment" rows="2" maxlength="2000" placeholder="What you checked, what you did, what is next"></textarea></label>' : '') +
        (c.events.length ? '<h3 class="dlg-h">Related events (' + c.events.length + ')</h3><ul class="rel-ev">' + c.events.slice(0, 12).map(function (e) {
          return '<li><time class="mono dim">' + hhmm(e.t, true) + '</time><span>' + esc(e.message) + '</span><span class="mono dim">' + esc(e.src_ip || e.asset || '') + '</span></li>'; }).join('') + '</ul>' : '') +
        '</div><div class="dlg-actions">' +
        (can('comment') ? '<button class="btn ghost" data-dlg="comment">Add comment</button>' : '') +
        (al.status === 'open' && can('ack') ? '<button class="btn ghost" data-dlg="ack">Acknowledge</button>' : '') +
        (al.status !== 'resolved' && can('resolve') ? '<button class="btn" data-dlg="resolve">' + ic('check') + 'Resolve</button>' : '') +
        (al.status === 'resolved' && can('reopen') ? '<button class="btn ghost" data-dlg="reopen">Reopen</button>' : '') +
        (!SOC.me.perms.length ? '<span class="dim small">Read-only (viewer role)</span>' : '') + '</div>';
      function act(body, msg) { return api('alerts/' + al.id + '/action', body).then(function () { toast(msg); loadSoc(); openSocCase(a); }).catch(function (e) { toast(e.message); }); }
      showOverlay(html, function (k) {
        if (k === 'take') act({ action: 'assign', assignee: me }, 'Case assigned to you');
        else if (k === 'comment') { var t = ($('#caseComment').value || '').trim(); if (!t) { toast('Write a comment first'); return; } act({ action: 'comment', text: t }, 'Comment added'); }
        else if (k === 'ack') act({ action: 'ack' }, 'Acknowledged');
        else if (k === 'resolve') act({ action: 'resolve', text: ($('#caseComment') && $('#caseComment').value.trim()) || '' }, 'Case resolved');
        else if (k === 'reopen') act({ action: 'reopen' }, 'Case reopened');
      });
      var as = $('#caseAssign'); if (as) as.onchange = function () { act({ action: 'assign', assignee: this.value }, this.value ? 'Assigned to ' + this.value : 'Unassigned'); };
      var sv = $('#caseSev'); if (sv) sv.onchange = function () { act({ action: 'severity', severity: this.value }, 'Severity changed'); };
    }).catch(function (e) { toast('Could not load the case: ' + e.message); closeDetail(); });
  }
  function openDetail(key) {
    var d = DET[key]; if (!d) return;
    lastFocus = document.activeElement;
    if (d.alert && d.alert.soc) { openSocCase(d.alert); return; }
    var html, rows;
    if (d.alert) {
      var a = allAlerts().filter(function (x) { return x.id === d.alert.id; })[0] || d.alert;
      rows = [['Alert ID', a.id], ['Asset', a.asset || '—'], ['Detected', fullTime(a.t)], ['Source', a.source || '—']];
      if (a.rec) rows.push(['Event type', LOG_TYPES[a.rec.type][0]], ['Location', a.rec.city || '—']);
      if (a.detail && a.detail !== a.title) rows.push(['Detail', a.detail]);
      if (a.end) rows.push(['Resolved', fullTime(a.end) + (a.source === 'Server monitor' ? ' (service recovered)' : '')]);
      if (a.triage) rows.push(['Last action', ({ open: 'Reopened', ack: 'Acknowledged', resolved: 'Resolved' }[a.triage.status] || a.triage.status) + ' by ' + a.triage.by + ' · ' + fullTime(a.triage.at)]);
      if (a.triage && a.triage.note) rows.push(['Note', a.triage.note]);
      html = '<div class="dlg-top"><span class="mini">Alert details</span><button class="icon-btn" data-dlg="close" aria-label="Close details">' + ic('x') + '</button></div>' +
        '<div class="dlg-body"><span class="ev-ic big ' + ({ critical: 'bad', high: 'warn', medium: 'info', low: 'violet' }[a.severity] || 'info') + '">' + ic('alert') + '</span><h2 id="dlgTitle">' + esc(a.title) + '</h2>' +
        '<div class="row">' + sevPill(a.severity) + statusPill(a.status) + '</div><dl>' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl></div>' +
        '<div class="dlg-actions"><button class="btn ghost" data-dlg="note">Add note</button>' +
        (a.status === 'open' ? '<button class="btn ghost" data-dlg="ack">Acknowledge</button>' : '') +
        (a.status !== 'resolved' ? '<button class="btn" data-dlg="res">' + ic('check') + 'Resolve alert</button>' : (a.end ? '' : '<button class="btn ghost" data-dlg="reopen">Reopen alert</button>')) + '</div>';
      d.alertId = a.id;
    } else {
      var e = d.ev, rc = e.rec, st = EV_STYLE[e.kind] || EV_STYLE.system;
      rows = [['Time', fullTime(e.t)], ['Source', e.src], [rc ? 'Asset' : 'Asset / module', e.sub || '—']];
      if (rc) { rows.push(['Event ID', rc.id], ['Event type', LOG_TYPES[rc.type][0]], ['Location', rc.city || '—']); if (rc.origin) rows.push(['Origin', rc.origin]); rows.push(['Event count', rc.count.toLocaleString()], ['Log severity', rc.severity]); }
      if (e.msg && e.msg !== e.title) rows.push(['Detail', e.msg]);
      html = '<div class="dlg-top"><span class="mini">Event details</span><button class="icon-btn" data-dlg="close" aria-label="Close details">' + ic('x') + '</button></div>' +
        '<div class="dlg-body"><span class="ev-ic big ' + st[1] + '">' + ic(st[0]) + '</span><h2 id="dlgTitle">' + esc(e.title) + '</h2><div class="row"><span class="sev ' + e.sev + '">' + e.sev + '</span></div>' +
        '<dl>' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl></div>';
    }
    var ov = $('#overlay');
    ov.innerHTML = '<div class="backdrop" data-dlg="backdrop"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">' + html + '</section></div>';
    ov.hidden = false; document.body.classList.add('modal-open');
    ov.onclick = function (ev) {
      var b = ev.target.closest('[data-dlg]'); if (!b) return;
      var act = b.getAttribute('data-dlg');
      if (act === 'backdrop' && b !== ev.target) return;
      if (act === 'close' || act === 'backdrop') { closeDetail(); return; }
      alertAction(d.alertId, act); closeDetail(); render(true);
    };
    var c = ov.querySelector('[data-dlg="close"]'); if (c) c.focus();
  }
  function closeDetail() {
    var ov = $('#overlay'); if (ov.hidden) return;
    ov.hidden = true; ov.innerHTML = ''; document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
    lastFocus = null;
  }

  var asFilter = { q: '', group: 'all' };
  views.assets = function () {
    var site = decodeURIComponent((location.hash.split('site=')[1] || '').split('&')[0]);
    var sv = serverAssets(), groups = {};
    sv.forEach(function (a) { if (a.group) groups[a.group] = 1; });
    var list = sv.filter(function (a) {
      return (!site || (a.site && a.site.name === site)) && (asFilter.group === 'all' || a.group === asFilter.group) &&
        (!asFilter.q || (a.name + ' ' + a.target + ' ' + a.type + ' ' + (a.site ? a.site.name : '') + ' ' + a.group).toLowerCase().indexOf(asFilter.q) >= 0);
    });
    var ls = liveState(), d = cloud.data;
    var srv = '<div class="card flush"><div class="card-head">' + ic('server') + '<h2>' + esc(CFG.serverMonitorLabel) + '</h2><span class="live ' + ls.cls + '">' + ls.label + '</span><span class="spacer"></span>' +
      (d ? '<span class="dim small">last run ' + ago(d.generated * 1000) + '</span>' : '') + '<button class="btn sm ghost" id="cloudRefresh">' + ic('refresh') + 'Refresh</button></div>';
    if (!d) {
      srv += '<p class="pad dim">' + (cloud.err === 'not-configured' ? 'Set the status URL in Settings.' : cloud.err === 'no-data' || !cloud.err ? 'No results yet.' : 'Could not load results (' + esc(cloud.err) + ').') +
        (CFG.mode === 'selfhosted' ? ' The sentinel-monitor service checks your hosts around the clock and emails alerts. Check that it is running and that targets are set in <code>/etc/sentinel/monitors.json</code>.'
          : ' The 24/7 monitor runs on GitHub Actions every 5 minutes and emails you when a site goes down. Targets are set in <code>sentinel/monitors.json</code>.') + '</p></div>';
    } else {
      srv += (d.email === 'failed' ? '<p class="pad bad small"><b>Alert email failed to send on the last run.</b> Check the mail settings and the monitor log.</p>' : '') +
        '<div class="toolbar"><input type="search" id="asQ" placeholder="Filter assets…" value="' + esc(asFilter.q) + '">' +
        (Object.keys(groups).length ? '<select id="asGroup" class="inline"><option value="all">All groups</option>' + Object.keys(groups).sort().map(function (g) { return '<option' + (g === asFilter.group ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select>' : '') +
        (site ? '<a class="chip" href="#/assets">' + ic('globe') + esc(site) + ' ' + ic('x') + '</a>' : '') + '<span class="spacer"></span><span class="dim small">' + list.length + ' of ' + sv.length + '</span></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Status</th><th>Asset</th><th>Type</th><th>Site</th><th>Criticality</th><th>Response</th><th>Uptime 24h</th><th>TLS</th><th>Trend</th></tr></thead><tbody>' +
        list.map(function (a) {
          var cert = a.cert == null ? '—' : '<span class="' + (a.cert <= 14 ? 'bad' : a.cert <= 30 ? 'warn' : '') + '">' + a.cert + ' d</span>';
          return '<tr><td>' + pillFor(a.status) + '</td><td><b>' + esc(a.name) + '</b><div class="mono dim small">' + esc(a.target) + '</div>' +
            (a.error ? '<div class="' + (a.status === 'down' ? 'bad' : 'warn') + ' small">' + esc(a.error) + (a.status === 'down' ? ' · down ' + ago(a.since).replace(' ago', '') : '') + '</div>' : '') + '</td>' +
            '<td><span class="type-tag">' + ic(TYPE_ICON[a.type] || 'pulse') + esc(a.type) + '</span></td><td>' + (a.site ? esc(a.site.name) : '<span class="dim">—</span>') + (a.group ? '<div class="dim small">' + esc(a.group) + '</div>' : '') + '</td>' +
            '<td>' + sevPill(a.criticality) + '</td><td class="mono">' + (a.ms != null ? a.ms + ' ms' : '—') + (a.code ? '<div class="dim small">HTTP ' + a.code + '</div>' : '') + '</td>' +
            '<td class="mono">' + (a.uptime == null ? '—' : a.uptime + '%') + '</td><td class="mono">' + cert + '</td><td>' + spark({ history: a.history }) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      srv += '<p class="note" style="margin:0 16px 16px">Checked ' + (CFG.mode === 'selfhosted' ? 'by the monitoring server' : 'from GitHub’s servers') + ' every ~' + (d.interval_min || 5) + ' min. Asset details (site, type, criticality, group, owner) are set per target in <code>' + (CFG.mode === 'selfhosted' ? '/etc/sentinel/monitors.json' : 'sentinel/monitors.json') + '</code>.</p></div>';
    }
    var names = window.SentinelMap ? SentinelMap.placeNames() : [];
    var bm = '<div class="card"><div class="card-head bare">' + ic('monitor') + '<h2>Browser monitors</h2><span class="dim small">run from this device while the app is open</span></div>' +
      '<form id="addMon" class="form-grid wide" autocomplete="off">' +
        '<label class="f">Name<input type="text" name="name" placeholder="Intranet portal" maxlength="60" required></label>' +
        '<label class="f">URL<input type="url" name="url" placeholder="https://intranet.example.internal" required></label>' +
        '<label class="f">Site<input type="text" name="site" list="placeList" placeholder="e.g. Kuala Lumpur"></label>' +
        '<label class="f">Criticality<select name="crit"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>' +
        '<label class="f">Every<select name="interval"><option value="30">30 s</option><option value="60" selected>1 min</option><option value="300">5 min</option><option value="900">15 min</option></select></label>' +
        '<div class="row"><button class="btn" type="submit">' + ic('plus') + 'Add</button><button class="btn ghost" type="button" id="checkAll">Check all</button></div>' +
        '<datalist id="placeList">' + names.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></form>' +
      (S.monitors.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Status</th><th>Name</th><th>Site</th><th>Response</th><th>Uptime</th><th>Trend</th><th>Last check</th><th></th></tr></thead><tbody>' +
        S.monitors.map(function (m) {
          var last = m.history[m.history.length - 1], up = uptime(m), s = siteOf(m);
          return '<tr data-id="' + m.id + '"><td>' + pillFor(m.paused ? 'paused' : m.status) + '</td><td><b>' + esc(m.name) + '</b><div class="mono dim small">' + esc(m.url) + '</div>' + (m.err && m.status === 'down' ? '<div class="bad small">' + esc(m.err) + '</div>' : '') + '</td>' +
            '<td>' + (s ? esc(s.name) + (isFinite(s.lat) ? '' : ' <span class="warn small" title="Not in the built-in place list">(not on map)</span>') : '<span class="dim">—</span>') + '</td>' +
            '<td class="mono">' + (last && last.ms != null ? last.ms + ' ms' : '—') + '</td><td class="mono">' + (up == null ? '—' : up + '%') + '</td><td>' + spark(m) + '</td>' +
            '<td class="dim small">' + ago(m.last) + '<div>every ' + (m.interval >= 60 ? m.interval / 60 + ' min' : m.interval + ' s') + '</div></td>' +
            '<td class="nowrap"><button class="btn sm ghost" data-act="check">Check</button><button class="btn sm ghost" data-act="pause">' + (m.paused ? 'Resume' : 'Pause') + '</button><button class="btn sm danger" data-act="del" aria-label="Delete ' + esc(m.name) + '">' + ic('x') + '</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="empty">No browser monitors yet.</p>') +
      '<p class="note">Browsers hide cross-origin responses, so “UP” means the server answered and “DOWN” means it could not be reached from this device. Slower than ' + S.settings.slowMs + ' ms is “SLOW”. Use the server monitor for authoritative 24/7 checks.</p></div>';
    var lg = '';
    if (logRecords().length) {
      var since = Date.now() - RANGES[range()], ga = {};
      logRecords().forEach(function (r) {
        if (r.t < since) return;
        var x = ga[r.asset] = ga[r.asset] || { name: r.asset, events: 0, blocked: 0, alerts: 0, last: 0, city: r.city };
        x.events += r.count; if (r.type === 'blocked') x.blocked += r.count; x.last = Math.max(x.last, r.t);
      });
      allAlerts().forEach(function (a) { if (a.rec && a.status !== 'resolved' && ga[a.asset]) ga[a.asset].alerts++; });
      var la = Object.keys(ga).map(function (k) { return ga[k]; }).filter(function (x) { return !asFilter.q || (x.name + ' ' + (x.city || '')).toLowerCase().indexOf(asFilter.q) >= 0; })
        .sort(function (a, b) { return b.alerts - a.alerts || b.last - a.last; });
      lg = '<div class="card flush"><div class="card-head">' + ic('file') + '<h2>Assets reporting in logs</h2><span class="spacer"></span><span class="dim small">' + esc(logName()) + ' · ' + RANGE_LABEL[range()] + '</span></div>' +
        (la.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Asset</th><th>Location</th><th>Events</th><th>Threats blocked</th><th>Active alerts</th><th>Last event' + tzLabel() + '</th></tr></thead><tbody>' +
          la.map(function (x) {
            return '<tr><td><a class="mono" href="#/events?q=' + encodeURIComponent(x.name) + '"><b>' + esc(x.name) + '</b></a></td><td>' + esc(x.city || '—') + '</td><td class="mono">' + x.events.toLocaleString() + '</td><td class="mono">' + x.blocked.toLocaleString() + '</td>' +
              '<td>' + (x.alerts ? '<span class="sev-pill high">' + x.alerts + '</span>' : '<span class="dim">0</span>') + '</td><td class="mono dim">' + hhmm(x.last, true) + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<p class="empty">No log activity in this time window.</p>') + '</div>';
    }
    return pageHead('Assets', 'Every monitored server, service and website, with its live status.', !!logRecords().length) + srv + lg + bm;
  };
  function bindAssets() {
    bindRange();
    var cr = $('#cloudRefresh'); if (cr) cr.onclick = function () { cr.disabled = true; loadCloud().then(function () { toast(cloud.data ? 'Server results updated' : 'No server results'); render(true); }); };
    var q = $('#asQ'); if (q) q.oninput = function () { asFilter.q = q.value.toLowerCase(); clearTimeout(q.t); q.t = setTimeout(function () { render(true); var n = $('#asQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    var g = $('#asGroup'); if (g) g.onchange = function () { asFilter.group = this.value; render(true); };
    var f = $('#addMon');
    f.onsubmit = function (e) {
      e.preventDefault();
      var url = f.url.value.trim(); if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      try { url = new URL(url).href; } catch (err) { toast('Invalid URL'); return; }
      if (location.protocol === 'https:' && url.indexOf('http:') === 0) toast('Note: browsers block plain-http checks from an https page; it will show DOWN.');
      var m = { id: uid(), name: f.name.value.trim() || new URL(url).hostname, url: url, interval: +f.interval.value, history: [], status: 'pending', last: 0, paused: false,
        site: f.site.value.trim() || undefined, criticality: f.crit.value };
      S.monitors.push(m); save();
      logEvent('info', 'Monitor', 'Started monitoring ' + m.name + ' (' + url + ')');
      render(true); check(m);
    };
    $('#checkAll').onclick = function () { S.monitors.forEach(function (m) { if (!m.paused) check(m); }); toast('Checking ' + S.monitors.length + ' monitor(s)…'); };
    app.querySelectorAll('[data-act]').forEach(function (b) {
      b.onclick = function () {
        var id = b.closest('tr').getAttribute('data-id');
        var m = S.monitors.filter(function (x) { return x.id === id; })[0]; if (!m) return;
        var act = b.getAttribute('data-act');
        if (act === 'check') { m.last = 0; m.paused = false; check(m); toast('Checking ' + m.name + '…'); }
        if (act === 'pause') { m.paused = !m.paused; logEvent('info', 'Monitor', m.name + (m.paused ? ' paused' : ' resumed')); }
        if (act === 'del' && confirm('Stop monitoring “' + m.name + '” and delete its history?')) {
          S.monitors = S.monitors.filter(function (x) { return x.id !== id; }); clearAlert('bm:' + id); logEvent('info', 'Monitor', 'Removed ' + m.name);
        }
        save(); render(true);
      };
    });
  }

  views.sources = function () {
    var d = cloud.data, src = (d && d.source) || {}, ls = liveState(), K = keys();
    function card(icon, cls, title, state, rows, foot) {
      return '<div class="card src"><div class="card-head bare"><span class="kpi-ic ' + cls + '">' + ic(icon) + '</span><h2>' + title + '</h2><span class="spacer"></span>' + state + '</div>' +
        '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' + (foot ? '<p class="note">' + foot + '</p>' : '') + '</div>';
    }
    var yes = function (b, y, n) { return b ? '<span class="ok">● ' + (y || 'Configured') + '</span>' : '<span class="dim">○ ' + (n || 'Not configured') + '</span>'; };
    var demo = demoOn(), lr = LOGS.records;
    var demoCard = '<div class="card src"><div class="card-head bare"><span class="kpi-ic warn">' + ic('radio') + '</span><h2>POC APN</h2><span class="spacer"></span>' + (demo ? '<span class="live warn">Active</span>' : '<span class="live idle">Off</span>') + '</div>' +
      '<p class="dim small" style="margin:0 0 12px">Simulated Malaysian sites, monitor results and security-log events for presentations and training. Clearly labelled <b>DEMO</b> while on; real data is not shown or changed.</p>' +
      '<div class="row">' + (demo ? '<button class="btn ghost" id="demoOff">Turn off sample data</button>' : '<button class="btn ghost" id="demoOn">' + ic('radio') + 'Use POC APN sample data</button>') + '</div></div>';
    var logCard = '<div class="card src"><div class="card-head bare"><span class="kpi-ic info">' + ic('file') + '</span><h2>Local security log</h2><span class="spacer"></span>' +
      (logWatch.handle ? '<span class="live ok">Watching</span>' : lr.length ? '<span class="live ok">' + lr.length.toLocaleString() + ' events</span>' : '<span class="live idle">None</span>') + '</div>' +
      '<p class="dim small" style="margin:0 0 12px">Import newline-delimited JSON (JSONL) exported from a firewall, IDS, VPN or authentication system, or watch a file so new lines appear live while this page is open. Logs stay in this browser.</p>' +
      (LOGS.name ? '<dl><dt>File</dt><dd class="mono">' + esc(LOGS.name) + '</dd><dt>Loaded</dt><dd>' + ago(LOGS.loaded) + '</dd><dt>Alerts</dt><dd>' + lr.filter(function (x) { return x.alert; }).length + ' high / critical findings</dd></dl>' : '') +
      (logError ? '<p class="bad small" role="alert">' + esc(logError) + '</p>' : '') +
      '<div class="row" style="margin-top:12px"><button class="btn ghost" id="logImport">' + ic('download') + 'Import log</button>' +
        (logWatch.handle ? '<button class="btn ghost" id="logStop">Stop watching</button>' : '<button class="btn ghost" id="logWatch">' + ic('radio') + 'Watch file</button>') +
        '<button class="btn sm ghost" id="logSample">Download sample</button>' + (lr.length ? '<button class="btn sm danger" id="logClear">Remove log</button>' : '') + '</div></div>';
    var fmt = '<div class="card flush"><div class="card-head">' + ic('file') + '<h2>Log format</h2></div><div class="pad"><p class="dim small">One JSON object per line. <code>timestamp</code> and <code>message</code> are required; add <code>asset</code>, <code>severity</code> (critical, high, medium, low, info), <code>type</code> (blocked, auth, detection, health, policy, traffic, crypto), <code>city</code> (a site name for the map), <code>origin</code> (where a blocked threat came from) and <code>count</code>. High and critical findings become alerts. Up to 4 MB / 4,000 events.</p>' +
      '<pre class="code">' + esc(JSON.stringify({ timestamp: '2026-11-29T08:15:00Z', message: 'Repeated sign-in failures', asset: 'vpn-node-01', severity: 'high', type: 'detection', city: 'Kuala Lumpur' })) + '\n' +
      esc(JSON.stringify({ timestamp: '2026-11-29T08:15:20Z', message: 'Port scan blocked', asset: 'edge-fw-01', severity: 'medium', type: 'blocked', city: 'Kuala Lumpur', origin: 'Frankfurt', count: 42 })) + '</pre></div></div>';
    var co = SOC.me && SOC.me.collector;
    var socCard = card('radio', 'ok', 'SOC collector', socOn() ? '<span class="live ok">Connected</span>' : SOC.on ? '<span class="live warn">Paused (demo)</span>' : '<span class="live idle">Not connected</span>', socOn() && co ? [
        ['Signed in as', esc(SOC.me.user) + ' · ' + esc(SOC.me.role)], ['Syslog', co.syslog ? '<span class="mono">' + esc(co.syslog) + '</span> (UDP + TCP)' : 'Off'], ['SNMP traps', co.snmp ? '<span class="mono">' + esc(co.snmp) + '</span> (v1 / v2c, UDP)' : 'Off'],
        ['Ingest API', co.ingest ? '<span class="ok">● Enabled</span> <span class="mono small">POST /api/ingest</span>' : '<span class="dim">○ No token configured</span>'],
        ['File tail', co.tail && co.tail.length ? co.tail.map(esc).join('<br>') : '—'], ['Received', co.received.toLocaleString() + ' events since ' + ago(co.started)], ['Rejected', String(co.rejected)],
        ['In view', SOC.total.toLocaleString() + ' events' + (SOC.truncated ? ' (latest 8,000 loaded)' : '')]]
      : [['Status', 'The SOC service runs on a self-hosted server (sentinel-soc). It collects syslog and agent logs centrally, shares alerts and cases across the team, applies detection rules and keeps an audit trail.']]);
    var dv = socOn() && SOC.devices, devCard = '';
    if (dv) {
      var profs = dv.profiles || [], unm = dv.unmapped || [];
      devCard = '<div class="card flush src-wide"><div class="card-head">' + ic('lock') + '<h2>Connected devices</h2><span class="spacer"></span><span class="dim small">' +
        esc(profs.map(function (p) { return p.vendor + (p.networks.length ? ' · ' + p.networks.length + ' sender network' + (p.networks.length > 1 ? 's' : '') : ' · no sender IPs listed'); }).join(' · ') || 'No device profiles') + '</span></div>' +
        (dv.devices.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Device</th><th>Vendor</th><th>Product</th><th>Via</th><th>Events (7 days)</th><th>Unmapped</th><th>Last seen</th></tr></thead><tbody>' +
          dv.devices.map(function (x) {
            return '<tr><td><b>' + esc(x.asset) + '</b></td><td>' + esc(x.vendor) + '</td><td>' + esc(x.product || '—') + '</td><td>' + esc(x.source) + '</td><td>' + Number(x.events).toLocaleString() + '</td><td>' +
              (x.unmapped ? '<span class="warn">' + x.unmapped + '</span>' : '<span class="dim">0</span>') + '</td><td>' + ago(x.last) + '</td></tr>';
          }).join('') + '</tbody></table></div>'
          : '<p class="empty">No vendor devices have sent events yet. Point their syslog at this server (port ' + esc(((co && co.syslog) || ':5514').split(':').pop()) + ') and SNMP traps at port ' + esc(((co && co.snmp) || ':1162').split(':').pop()) + ', and list their addresses in <code>/etc/sentinel/devices.json</code>.</p>') +
        (unm.length ? '<div class="pad"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Unmapped events</h3><button class="btn sm ghost" id="unmCopy">' + ic('clipboard') + 'Copy for tuning</button></div>' +
          '<p class="dim small">Messages from recognised devices that the mapping does not understand yet. They are stored and shown as raw text; send them to whoever maintains <code>profiles.json</code> so patterns can be added.</p>' +
          '<pre class="code" id="unmList">' + unm.map(function (x) { return esc(new Date(x.t).toISOString().slice(0, 19) + ' ' + x.asset + ' [' + x.source + '] ' + x.raw); }).join('\n') + '</pre></div>' : '') + '</div>';
    }
    return pageHead('Data sources', 'What feeds ' + esc(CFG.appName || 'ATM Nightwatch') + ', and whether each source is healthy.', false) + '<div class="src-grid">' + socCard + devCard + demoCard + logCard +
      card('server', 'ok', esc(CFG.serverMonitorLabel), '<span class="live ' + ls.cls + '">' + ls.label + '</span>', d ? [
        ['Runs on', esc(src.host || (CFG.mode === 'selfhosted' ? 'Monitoring server' : 'GitHub Actions'))], ['Last run', ago(d.generated * 1000)], ['Interval', 'every ' + (d.interval_min || 5) + ' min'],
        ['Targets', d.monitors.length + ''], ['Email alerts', src.email == null ? (d.email === 'failed' ? '<span class="bad">● Failing</span>' : '<span class="dim">unknown</span>') : d.email === 'failed' ? '<span class="bad">● Failing</span>' : yes(src.email)],
        ['SIEM output', src.siem == null ? '<span class="dim">unknown</span>' : yes(src.siem, 'Syslog / JSON log')], ['Status feed', '<span class="mono small">' + esc(cloudUrl() || '—') + '</span>']]
        : [['Status', cloud.err === 'not-configured' ? 'No status URL configured' : esc(cloud.err || 'Waiting for first result')], ['Status feed', '<span class="mono small">' + esc(cloudUrl() || '—') + '</span>']],
        'Authoritative 24/7 checks of servers and services, with email and SIEM alerting.') +
      card('monitor', 'info', 'Browser monitors', S.monitors.length ? '<span class="live ok">' + S.monitors.length + ' active</span>' : '<span class="live idle">None</span>', [
        ['Runs on', 'This device, while the app is open'], ['Targets', S.monitors.length + ''], ['Checks stored', S.monitors.reduce(function (s, m) { return s + m.history.length; }, 0).toLocaleString()]],
        'Quick checks from the operator’s own network position.') +
      card('shieldCheck', 'ok', 'Device posture', lastAudit ? '<span class="live ' + (lastAudit.score >= 80 ? 'ok' : lastAudit.score >= 60 ? 'warn' : 'bad') + '">' + lastAudit.score + '/100</span>' : '', [
        ['Checks', lastAudit ? lastAudit.list.length + ' browser & device checks' : '—'], ['Last audit', lastAudit ? ago(lastAudit.t) : '—']]) +
      card('activity', 'violet', 'Device event log', '<span class="live ok">' + S.events.length + ' events</span>', [
        ['Stored', 'In this browser (max ' + MAX_EVENTS + ')'], ['Export', '<a href="#/events">CSV / JSON from the event stream</a>']]) +
      card('lock', 'violet', 'Encryption keys', K.me ? '<span class="live ok">Key pair ready</span>' : '<span class="live idle">No key pair</span>', [
        ['My key', K.me ? esc(K.me.name) + ' <span class="mono small dim">' + esc(K.me.fingerprint.slice(0, 19)) + '…</span>' : '—'], ['Contacts', K.contacts.length + '']]) +
      card('key', 'warn', 'Password breach check', CFG.breachCheckUrl ? '<span class="live ok">Online</span>' : '<span class="live idle">Offline mode</span>', [
        ['Service', CFG.breachCheckUrl ? esc(new URL(CFG.breachCheckUrl, location.href).host) : 'Disabled on this deployment']]) +
      '</div>' + fmt;
  }

  function bindSources() {
    var uc = $('#unmCopy');
    if (uc) uc.onclick = function () { navigator.clipboard.writeText($('#unmList').textContent).then(function () { toast('Copied'); }, function () { toast('Copy failed'); }); };
    var on = $('#demoOn'); if (on) on.onclick = function () { setDemo(true); toast('POC APN on — simulated data'); };
    var off = $('#demoOff'); if (off) off.onclick = function () { setDemo(false); toast('POC APN off'); };
    $('#logImport').onclick = function () { $('#logFile').click(); };
    var w = $('#logWatch'); if (w) w.onclick = watchLog;
    var st = $('#logStop'); if (st) st.onclick = function () { stopWatch(); toast('File watch stopped'); render(true); };
    $('#logSample').onclick = function () {
      var now = Date.now(), rows = [
        { timestamp: new Date(now).toISOString(), message: 'Repeated sign-in failures', asset: 'vpn-node-01', severity: 'high', type: 'detection', city: 'Kuala Lumpur' },
        { timestamp: new Date(now - 20000).toISOString(), message: 'Port scan blocked', asset: 'edge-fw-01', severity: 'medium', type: 'blocked', city: 'Kuala Lumpur', origin: 'Frankfurt', count: 42 },
        { timestamp: new Date(now - 60000).toISOString(), message: 'Successful authentication', asset: 'auth-srv-01', severity: 'info', type: 'auth', city: 'Putrajaya' },
        { timestamp: new Date(now - 90000).toISOString(), message: 'Firewall policy updated', asset: 'gateway-01', severity: 'low', type: 'policy', city: 'Butterworth' }];
      download('atm-nightwatch-sample.jsonl', rows.map(function (r) { return JSON.stringify(r); }).join('\n') + '\n', 'application/x-ndjson');
    };
    var cl = $('#logClear'); if (cl) cl.onclick = function () {
      if (!confirm('Remove the imported log (' + LOGS.records.length + ' events) from this browser?')) return;
      stopWatch(); LOGS = { name: '', records: [], loaded: 0 }; logError = ''; try { localStorage.removeItem(LOG_KEY); } catch (e) {}
      logEvent('info', 'Logs', 'Imported log removed'); render(true);
    };
  }

  // ---------- SOC pages: reports & handover, detection rules, audit trail ----------
  function fmtDur(ms) {
    if (ms == null) return '—';
    var sec = Math.round(ms / 1000); if (sec < 60) return sec + ' s';
    var m = Math.round(sec / 60); if (m < 60) return m + ' min';
    var h = Math.floor(m / 60); if (h < 48) return h + ' h ' + (m % 60) + ' min';
    return Math.round(h / 24) + ' days';
  }
  var REP = { period: '12', key: '', data: null, at: 0, loading: false, err: '' };
  var PERIODS = [['12', 'Last 12 hours (shift)'], ['24', 'Last 24 hours'], ['168', 'Last 7 days'], ['720', 'Last 30 days']];
  function repRange() { var to = Date.now() + 1; return [to - (+REP.period) * 3600000, to]; }  // +1 ms: include items created this instant
  function loadReport(key, pr) {
    REP.loading = true; REP.err = '';
    api('report?from=' + Math.round(pr[0]) + '&to=' + Math.round(pr[1])).then(function (d) { REP.data = d; REP.key = key; REP.at = Date.now(); })
      .catch(function (e) { REP.err = e.message; }).then(function () { REP.loading = false; if (route() === 'reports') render(true); });
  }
  function localReport(frm, to) {
    var al = allAlerts(), st = S.alertState || {};
    var nw = al.filter(function (a) { return a.t >= frm && a.t < to; });
    var res = al.filter(function (a) { var e = a.end || (a.status === 'resolved' && st[a.id] ? st[a.id].at : null); return e && e >= frm && e < to; });
    var ack = al.filter(function (a) { return st[a.id] && st[a.id].status === 'ack' && st[a.id].at >= frm && st[a.id].at < to; });
    function avg(list, f) { var v = list.map(f).filter(function (x) { return x != null && x >= 0; }); return v.length ? Math.round(v.reduce(function (s, x) { return s + x; }, 0) / v.length) : null; }
    function top(list, key) { var c = {}; list.forEach(function (a) { var k = key(a) || '-'; c[k] = (c[k] || 0) + 1; }); return Object.keys(c).map(function (k) { return { name: k, count: c[k] }; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 8); }
    var ev = {}, org = {};
    logRecords().forEach(function (r) { if (r.t >= frm && r.t < to) { ev[r.type] = (ev[r.type] || 0) + r.count; if (r.type === 'blocked' && r.origin) org[r.origin] = (org[r.origin] || 0) + r.count; } });
    var sevs = {}; ['critical', 'high', 'medium', 'low'].forEach(function (x) { sevs[x] = nw.filter(function (a) { return a.severity === x; }).length; });
    return { from: frm, to: to, generated: Date.now(), local: true,
      alerts: { new: nw.length, resolved: res.length, acknowledged: ack.length, open_now: al.filter(function (a) { return a.status !== 'resolved'; }).length, by_severity: sevs,
        mtta_ms: avg(ack, function (a) { return st[a.id].at - a.t; }), mttr_ms: avg(res, function (a) { return (a.end || st[a.id].at) - a.t; }) },
      open: al.filter(function (a) { return a.status !== 'resolved'; }).slice(0, 50).map(function (a) { return { title: a.title, severity: a.severity, asset: a.asset, first_seen: a.t, status: a.status, assignee: a.assignee || '' }; }),
      top_rules: top(nw, function (a) { return a.title; }), top_assets: top(nw, function (a) { return a.asset; }), events: ev,
      top_origins: Object.keys(org).map(function (k) { return { name: k, count: org[k] }; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 8),
      handover: (S.handover || []).filter(function (h) { return h.t >= frm && h.t <= to; }) };
  }
  views.reports = function () {
    var pr = repRange(), key = REP.period + ':' + (socOn() ? 'soc' : 'local'), d;
    if (socOn()) {
      if ((REP.key !== key || Date.now() - REP.at > 60000) && !REP.loading) loadReport(key, pr);
      d = REP.key === key ? REP.data : null;
    } else d = localReport(pr[0], pr[1]);
    var head = '<div class="page-head"><div><h1>Shift report &amp; handover</h1><p class="lead">What happened, how fast the team responded, and what the next shift must know. Print it or save it as PDF for commanders.</p></div>' +
      '<div class="row no-print"><select id="repPeriod" class="inline">' + PERIODS.map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === REP.period ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>' +
      '<button class="btn ghost" id="repPrint">' + ic('file') + 'Print / PDF</button><button class="btn ghost" id="repJson">' + ic('download') + 'JSON</button></div></div>';
    if (!d) return head + '<div class="card"><p class="dim">' + (REP.err ? '<span class="bad">' + esc(REP.err) + '</span>' : 'Building report…') + '</p></div>';
    var A = d.alerts, sevMax = Math.max(1, A.by_severity.critical, A.by_severity.high, A.by_severity.medium, A.by_severity.low);
    function list(rows, empty) { return rows.length ? '<ol class="rank">' + rows.map(function (r) { return '<li><span>' + esc(r.name) + '</span><b class="mono">' + r.count.toLocaleString() + '</b></li>'; }).join('') + '</ol>' : '<p class="dim small">' + empty + '</p>'; }
    var evRows = Object.keys(d.events || {}).map(function (k) { return { name: (LOG_TYPES[k] || [k])[0], count: d.events[k] }; }).sort(function (a, b) { return b.count - a.count; });
    var who = SOC.me ? SOC.me.user + ' (' + SOC.me.role + ')' : (S.settings.operator || 'Operator');
    return head + '<div class="card report">' +
      '<div class="rep-head"><div><div class="mini">' + esc(CFG.appName || 'ATM Nightwatch') + (CFG.orgName ? ' · ' + esc(CFG.orgName) : '') + '</div><h2>Security operations report</h2>' +
        '<div class="dim small">' + esc(fullTime(d.from)) + ' — ' + esc(fullTime(d.to)) + ' · prepared by ' + esc(who) + ' · ' + esc(fullTime(d.generated)) + (d.local ? ' · <span class="warn">from this device only (SOC service not connected)</span>' : '') + '</div></div>' +
        (demoOn() ? '<span class="demo-tag">Demo data</span>' : '') + '</div>' +
      '<div class="rep-tiles">' + [['New alerts', A.new], ['Resolved', A.resolved], ['Still open', A.open_now], ['Mean time to acknowledge', fmtDur(A.mtta_ms)], ['Mean time to resolve', fmtDur(A.mttr_ms)]]
        .map(function (t) { return '<div><span>' + t[0] + '</span><b>' + (typeof t[1] === 'number' ? t[1].toLocaleString() : t[1]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="rep-grid"><section><h3>New alerts by severity</h3>' + ['critical', 'high', 'medium', 'low'].map(function (x) {
          return '<div class="sevbar"><span>' + sevPill(x) + '</span><i style="width:' + Math.round(A.by_severity[x] / sevMax * 100) + '%" class="' + x + '"></i><b class="mono">' + A.by_severity[x] + '</b></div>'; }).join('') + '</section>' +
        '<section><h3>Top alert sources</h3>' + list(d.top_rules, 'No alerts in this period.') + '</section>' +
        '<section><h3>Most affected assets</h3>' + list(d.top_assets, 'No alerts in this period.') + '</section>' +
        '<section><h3>Events by type</h3>' + list(evRows, 'No security-log events in this period.') + '</section>' +
        '<section><h3>Top threat origins (blocked)</h3>' + list(d.top_origins, 'No blocked threats with an origin.') + '</section></div>' +
      '<h3>Open alerts at time of report (' + A.open_now + ')</h3>' + (d.open.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Alert</th><th>Severity</th><th>Asset</th><th>Since</th><th>Status</th><th>Assignee</th></tr></thead><tbody>' +
        d.open.slice(0, 20).map(function (a) { return '<tr><td>' + esc(a.title) + '</td><td>' + sevPill(a.severity) + '</td><td class="mono">' + esc(a.asset || '—') + '</td><td class="mono dim">' + hhmm(a.first_seen, true) + '</td><td>' + statusPill(a.status) + '</td><td>' + esc(a.assignee || '—') + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<p class="dim">None — all alerts are resolved.</p>') +
      '<h3>Shift handover notes</h3>' + (d.handover.length ? '<ul class="notes">' + d.handover.map(function (h) { return '<li><div class="dim small">' + esc(h.user) + (h.shift ? ' · ' + esc(h.shift) + ' shift' : '') + ' · ' + esc(fullTime(h.t)) + '</div><p>' + esc(h.text) + '</p></li>'; }).join('') + '</ul>' : '<p class="dim">No handover notes in this period.</p>') +
      ((!socOn() || can('handover')) ? '<div class="handover-form no-print"><label class="f">Add a handover note for the next shift<textarea id="hoText" rows="3" maxlength="5000" placeholder="Ongoing incidents, actions taken, what to watch, pending escalations"></textarea></label>' +
        '<div class="row"><select id="hoShift" class="inline"><option>Day</option><option>Evening</option><option>Night</option></select><button class="btn" id="hoAdd">Add handover note</button></div></div>' : '') +
      '</div>';
  };
  function bindReports() {
    $('#repPeriod').onchange = function () { REP.period = this.value; REP.key = ''; render(true); };
    $('#repPrint').onclick = function () { window.print(); };
    $('#repJson').onclick = function () { var pr = repRange(); var d = socOn() ? REP.data : localReport(pr[0], pr[1]); if (d) download('nightwatch-report-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(d, null, 2), 'application/json'); };
    var add = $('#hoAdd'); if (add) add.onclick = function () {
      var t = $('#hoText').value.trim(), sh = $('#hoShift').value; if (!t) { toast('Write the note first'); return; }
      if (socOn()) api('handover', { text: t, shift: sh }).then(function () { toast('Handover note saved for the team'); REP.key = ''; render(true); }).catch(function (e) { toast(e.message); });
      else { S.handover = S.handover || []; S.handover.push({ t: Date.now(), user: S.settings.operator || 'Operator', shift: sh, text: t }); save(); toast('Handover note saved on this device'); render(true); }
    };
  }

  function needSoc(title, what) {
    return '<div class="page-head"><div><h1>' + title + '</h1><p class="lead">' + what + '</p></div></div><div class="card"><p><b>Requires the ATM Nightwatch SOC service.</b></p><p class="dim">' +
      (demoOn() ? 'Turn off the demo workspace to use the connected SOC service.' : 'This page works on a self-hosted server running <code>sentinel-soc</code>, which provides central log collection, shared alerts, user roles, detection rules and this page. See <code>DEPLOY.md</code> → SOC service.') + '</p></div>';
  }
  function loadRules() { PAGE.rulesLoading = true; api('rules').then(function (d) { PAGE.rules = d; }).catch(function (e) { PAGE.rulesErr = e.message; }).then(function () { PAGE.rulesLoading = false; if (route() === 'rules') render(true); }); }
  views.rules = function () {
    if (!socOn()) return needSoc('Detection rules', 'Rules turn raw log events into alerts — for example, five failed sign-ins in two minutes from the same source.');
    if (!PAGE.rules && !PAGE.rulesLoading) loadRules();
    var d = PAGE.rules, ed = d && d.editable;
    var head = '<div class="page-head"><div><h1>Detection rules</h1><p class="lead">Each rule watches the central event stream and raises a shared alert when its threshold is reached. ' + (ed ? 'You can tune them; every change is recorded in the audit trail.' : 'Only admins can change rules.') + '</p></div></div>';
    if (!d) return head + '<div class="card"><p class="dim">' + (PAGE.rulesErr ? esc(PAGE.rulesErr) : 'Loading rules…') + '</p></div>';
    return head + '<div class="card flush"><div class="tbl-wrap"><table class="tbl rules"><thead><tr><th>On</th><th>Rule</th><th>Severity</th><th>Threshold</th><th>Alerts (7 d)</th><th>Last alert</th>' + (ed ? '<th></th>' : '') + '</tr></thead><tbody>' +
      d.rules.map(function (r) {
        var th = r.threshold || {};
        var by = (th.group_by || []).map(function (g) { return { src_ip: 'source IP', asset: 'asset', user: 'user', message: 'message' }[g] || g; }).join(' + ');
        return '<tr data-rule="' + esc(r.id) + '"><td>' + (ed ? '<button class="switch' + (r.enabled ? ' on' : '') + '" data-rtoggle role="switch" aria-checked="' + !!r.enabled + '" aria-label="Enable ' + esc(r.name) + '"><i></i></button>' : (r.enabled ? '<span class="ok">On</span>' : '<span class="dim">Off</span>')) + '</td>' +
          '<td><b>' + esc(r.name) + '</b><div class="dim small">' + esc(r.description || '') + '</div><div class="mono dim small">' + esc(r.id) + '</div></td>' +
          '<td>' + (ed ? '<select class="inline" data-rsev>' + ['critical', 'high', 'medium', 'low'].map(function (x) { return '<option' + (x === r.severity ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' : sevPill(r.severity)) + '</td>' +
          '<td class="nowrap">' + (ed ? '<input type="number" class="num" data-rcount min="1" value="' + th.count + '" aria-label="Events"> in <input type="number" class="num" data-rwin min="1" value="' + th.window + '" aria-label="Seconds"> s'
            : '<b>' + th.count + '</b> in ' + th.window + ' s') + (by ? '<div class="dim small">per ' + esc(by) + '</div>' : '') + '</td>' +
          '<td class="mono">' + (r.alerts_7d || 0) + '</td><td class="mono dim">' + (r.last_alert ? hhmm(r.last_alert, true) : '—') + '</td>' +
          (ed ? '<td><button class="btn sm ghost" data-rsave>Save</button></td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<p class="note">Rules are stored on the server in <code>/var/lib/sentinel/rules.json</code>. New rules can be added there by an administrator (see DEPLOY.md); restart <code>sentinel-soc</code> after editing the file by hand.</p>';
  };
  function bindRules() {
    app.querySelectorAll('tr[data-rule]').forEach(function (tr) {
      var id = tr.getAttribute('data-rule');
      function saveRule(body) { api('rules/' + id, body).then(function () { toast('Rule updated'); PAGE.rules = null; render(true); }).catch(function (e) { toast(e.message); }); }
      var t = tr.querySelector('[data-rtoggle]'); if (t) t.onclick = function () { saveRule({ enabled: t.getAttribute('aria-checked') !== 'true' }); };
      var sv = tr.querySelector('[data-rsave]'); if (sv) sv.onclick = function () {
        saveRule({ severity: tr.querySelector('[data-rsev]').value, count: +tr.querySelector('[data-rcount]').value, window: +tr.querySelector('[data-rwin]').value });
      };
    });
  }
  var AUD = { q: '' };
  function loadAudit() { PAGE.auditLoading = true; api('audit?limit=2000').then(function (d) { PAGE.audit = d.audit; PAGE.auditAt = Date.now(); }).catch(function (e) { PAGE.auditErr = e.message; }).then(function () { PAGE.auditLoading = false; if (route() === 'audit-trail') render(true); }); }
  views['audit-trail'] = function () {
    if (!socOn()) return needSoc('Audit trail', 'Who did what, and when — every alert action, rule change, handover note and sign-in.');
    if (!can('audit')) return '<div class="page-head"><div><h1>Audit trail</h1></div></div><div class="card"><p class="dim">Only supervisors and admins can view the audit trail.</p></div>';
    if ((!PAGE.audit || Date.now() - (PAGE.auditAt || 0) > 30000) && !PAGE.auditLoading) loadAudit();
    var rows = (PAGE.audit || []).filter(function (a) { return !AUD.q || (a.user + ' ' + a.action + ' ' + a.target + ' ' + a.detail + ' ' + a.ip).toLowerCase().indexOf(AUD.q) >= 0; });
    return '<div class="page-head"><div><h1>Audit trail</h1><p class="lead">Append-only record of every change made through the SOC service. A copy is also written to <code>/var/log/sentinel/audit.jsonl</code> for your SIEM.</p></div></div>' +
      '<div class="card flush"><div class="toolbar"><input type="search" id="audQ" placeholder="Filter by user, action, target…" value="' + esc(AUD.q) + '"><span class="spacer"></span><span class="dim small">' + rows.length + ' entries</span><button class="btn sm ghost" id="audCsv">' + ic('download') + 'CSV</button></div>' +
      (PAGE.audit ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time' + tzLabel() + '</th><th>User</th><th>Role</th><th>Action</th><th>Target</th><th>Detail</th><th>From</th></tr></thead><tbody>' +
        rows.slice(0, 500).map(function (a) { return '<tr><td class="mono dim nowrap">' + hhmm(a.t, true) + '</td><td><b>' + esc(a.user) + '</b></td><td class="dim">' + esc(a.role) + '</td><td class="mono">' + esc(a.action) + '</td><td>' + esc(a.target) + '</td><td class="small audit-detail">' + esc(a.detail) + '</td><td class="mono dim small">' + esc(a.ip) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<p class="pad dim">' + (PAGE.auditErr ? esc(PAGE.auditErr) : 'Loading…') + '</p>') + '</div>';
  };
  function bindAuditTrail() {
    var q = $('#audQ'); if (q) q.oninput = function () { AUD.q = q.value.toLowerCase(); clearTimeout(q.t); q.t = setTimeout(function () { render(true); var n = $('#audQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    var c = $('#audCsv'); if (c) c.onclick = function () {
      function cell(v) { v = String(v == null ? '' : v); if (/^[=+@\-\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
      download('nightwatch-audit.csv', [['time', 'user', 'role', 'action', 'target', 'detail', 'ip']].concat((PAGE.audit || []).map(function (a) { return [new Date(a.t).toISOString(), a.user, a.role, a.action, a.target, a.detail, a.ip]; })).map(function (r) { return r.map(cell).join(','); }).join('\r\n'), 'text/csv');
    };
  }

  // ---------- shell: navigation, breadcrumbs, monitor status, search, notifications ----------
  var NAV = [
    { group: 'Command', items: [['', 'Overview', 'grid'], ['exec', 'Executive summary', 'chart'], ['map', 'Threat map', 'globe'], ['crypto', 'Crypto network', 'lock']] },
    { group: 'Detect & respond', items: [['alerts', 'Alerts', 'bell'], ['cases', 'Cases', 'briefcase'], ['events', 'Event stream', 'activity'], ['mitre', 'MITRE ATT&CK', 'matrix'], ['intel', 'Threat intel', 'crosshair']] },
    { group: 'Analytics', items: [['ueba', 'User behaviour', 'users'], ['ndr', 'Network flows', 'network'], ['traffic', 'Traffic and packets', 'activity']] },
    { group: 'Risk & compliance', items: [['vulns', 'Vulnerabilities', 'bug'], ['compliance', 'Compliance', 'checklist'], ['assets', 'Assets', 'server'], ['sources', 'Data sources', 'plug']] },
    { group: 'SOC admin', items: [['reports', 'Reports & handover', 'clipboard'], ['rules', 'Detection rules', 'sliders', 'soc'], ['audit-trail', 'Audit trail', 'layers', 'audit']] },
    { group: 'Security tools', items: [['encrypt', 'Encryption', 'lock'], ['audit', 'Device audit', 'shieldCheck'], ['password', 'Password check', 'key'], ['url', 'URL scanner', 'link'], ['integrity', 'File integrity', 'file']] },
    { group: '', items: [['settings', 'Settings', 'gear']] }
  ];
  function navLabel(r) { for (var i = 0; i < NAV.length; i++) for (var j = 0; j < NAV[i].items.length; j++) if (NAV[i].items[j][0] === r) return [NAV[i].items[j][1], NAV[i].group]; return ['Overview', 'Command']; }
  function buildNav() {
    var r = route(), oa = openAlerts().length;
    $('#nav').innerHTML = NAV.map(function (g) {
      return (g.group ? '<div class="nav-group">' + g.group + '</div>' : '<div class="nav-sep"></div>') + g.items.filter(function (it) {
        return !it[3] || (it[3] === 'soc' ? socOn() : socOn() && can('audit'));
      }).map(function (it) {
        var badge = it[0] === 'alerts' && oa ? '<span class="badge">' + oa + '</span>' : '';
        return '<a href="#/' + it[0] + '" class="' + (r === it[0] ? 'on' : '') + '"' + (r === it[0] ? ' aria-current="page"' : '') + '>' + ic(it[2]) + '<span>' + it[1] + '</span>' + badge + '</a>';
      }).join('');
    }).join('');
  }
  function refreshChrome() {
    if (!$('#nav')) return;
    buildNav();
    var r = route(), l = navLabel(r);
    $('#crumbs').innerHTML = '<span class="dim">' + esc(CFG.orgName || 'Workspace') + '</span><span class="sl">/</span><span>' + esc(l[0]) + '</span>';
    // monitor status: last 32 server runs (or browser checks) as heartbeat bars
    var runs = {};
    serverAssets().forEach(function (a) { a.history.forEach(function (h) { var k = Math.round(h.t / 60000); (runs[k] = runs[k] || { n: 0, f: 0 }).n++; if (!h.ok) runs[k].f++; }); });
    var keysT = Object.keys(runs).sort(function (a, b) { return a - b; }).slice(-32);
    var bars = keysT.map(function (k) { var x = runs[k]; return '<i class="' + (x.f === 0 ? 'ok' : x.f < x.n ? 'warn' : 'bad') + '"></i>'; }).join('');
    for (var i = keysT.length; i < 32; i++) bars = '<i></i>' + bars;
    var ls = liveState();
    var downNow = cloud.data ? cloud.data.monitors.filter(function (m) { return m.status === 'down'; }).length : 0;
    var msg = cloud.data ? (ls.cls === 'ok' ? 'Monitoring active' + (downNow ? ' · ' + downNow + ' down' : '') : 'Last run ' + ago(cloud.data.generated * 1000)) : (S.monitors.length ? 'Browser monitors only' : 'Server monitor not connected');
    $('#monStat').innerHTML = '<div class="ms-head">' + ic('radio') + 'Monitor status</div><div class="beats">' + bars + '</div><div class="ms-foot"><i class="dotst ' + (ls.cls === 'ok' ? 'up' : ls.cls === 'warn' ? 'slow' : 'pending') + '"></i>' + esc(msg) + '</div>';
    var op = SOC.me && socOn() ? SOC.me.user : S.settings.operator || 'Operator', wds = op.trim().split(/\s+/), ini = (wds.length > 1 ? wds[0][0] + wds[1][0] : op.trim().slice(0, 2)).toUpperCase();
    $('#operator').innerHTML = '<span class="avatar">' + esc(ini) + '</span><span class="op-t"><b>' + esc(op) + '</b><span>' + esc(SOC.me && socOn() ? SOC.me.role.charAt(0).toUpperCase() + SOC.me.role.slice(1) + ' · signed in' : S.settings.role || (CFG.mode === 'selfhosted' ? 'Operator' : 'Demo session')) + '</span></span><a href="#/settings" class="icon-btn" aria-label="Operator settings">' + ic('gear') + '</a>';
    $('#wsName').textContent = demoOn() ? 'POC APN' : CFG.orgName || (CFG.mode === 'selfhosted' ? 'Private network' : 'Public workspace');
    $('#appName').textContent = CFG.appName || 'ATM Nightwatch';
    $('#demoTag').hidden = !demoOn();
    var unseen = openAlerts().filter(function (a) { return (a.severity === 'critical' || a.severity === 'high') && a.t > (S.settings.bellSeen || 0); }).length;
    $('#bellDot').hidden = !unseen;
  }
  function openBell() {
    var p = $('#bellPanel'), oa = openAlerts();
    if (!p.hidden) { p.hidden = true; return; }
    p.innerHTML = '<div class="bp-head"><b>Notifications</b><span class="dim small">' + oa.length + ' active alert' + (oa.length === 1 ? '' : 's') + '</span></div>' +
      (oa.length ? oa.slice(0, 6).map(function (a) { return '<a class="bp-item" href="#/alerts">' + sevPill(a.severity) + '<span><b>' + esc(a.title) + '</b><span class="dim small mono">' + esc(a.asset || '') + ' · ' + hhmm(a.t) + '</span></span></a>'; }).join('') : '<p class="empty">You’re all caught up.</p>') +
      '<a class="card-link" href="#/alerts">View all alerts</a>';
    p.hidden = false;
    S.settings.bellSeen = Date.now(); save(); refreshChrome();
  }
  // command palette (Ctrl/Cmd+K or "/")
  var palIdx = 0, palItems = [];
  function palResults(q) {
    q = q.toLowerCase().trim();
    var out = [];
    NAV.forEach(function (g) { g.items.forEach(function (it) { out.push({ label: it[1], sub: g.group || 'Settings', href: '#/' + it[0], icon: it[2] }); }); });
    allAssets().forEach(function (a) { out.push({ label: a.name, sub: 'Asset · ' + a.status + (a.site ? ' · ' + a.site.name : ''), href: a.source === 'server' ? '#/assets' : '#/assets', icon: TYPE_ICON[a.type] || 'server', q: a.target }); });
    openAlerts().forEach(function (a) { out.push({ label: a.title, sub: 'Alert · ' + a.severity + ' · ' + (a.asset || ''), href: '#/alerts', icon: 'alert' }); });
    if (!q) return out.slice(0, 14);
    return out.filter(function (x) { return (x.label + ' ' + x.sub + ' ' + (x.q || '')).toLowerCase().indexOf(q) >= 0; }).slice(0, 14);
  }
  function drawPalette() {
    palItems = palResults($('#palQ').value);
    palIdx = Math.min(palIdx, Math.max(0, palItems.length - 1));
    $('#palList').innerHTML = palItems.length ? palItems.map(function (x, i) {
      return '<a href="' + x.href + '" class="' + (i === palIdx ? 'on' : '') + '" data-i="' + i + '">' + ic(x.icon) + '<span><b>' + esc(x.label) + '</b><span class="dim small">' + esc(x.sub) + '</span></span></a>';
    }).join('') : '<p class="empty">No matches.</p>';
  }
  function openPalette() { var p = $('#palette'); p.hidden = false; var q = $('#palQ'); q.value = ''; palIdx = 0; drawPalette(); q.focus(); }
  function closePalette() { $('#palette').hidden = true; }
  function initShell() {
    $('#menuBtn').innerHTML = ic('menu');
    $('#searchBtn').insertAdjacentHTML('afterbegin', ic('search'));
    $('#bellBtn').insertAdjacentHTML('afterbegin', ic('bell'));
    $('#wsIc').innerHTML = ic('layers');
    $('#palIc').innerHTML = ic('search');
    $('#kbd').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
    $('#menuBtn').onclick = function () { document.body.classList.toggle(matchMedia('(min-width: 1024px)').matches ? 'nav-hidden' : 'nav-open'); };
    $('#scrim').onclick = function () { document.body.classList.remove('nav-open'); };
    $('#searchBtn').onclick = openPalette;
    $('#themeBtn').onclick = function () {
      S.settings.theme = isDark() ? 'light' : 'dark'; save(); applyTheme();
      var sel = $('#theme'); if (sel) sel.value = S.settings.theme;
    };
    if (window.matchMedia) { var mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', applyTheme); }
    $('#bellBtn').onclick = function (e) { e.stopPropagation(); openBell(); };
    document.addEventListener('click', function (e) {
      var p = $('#bellPanel'); if (!p.hidden && !p.contains(e.target)) p.hidden = true;
      var d = e.target.closest('[data-detail]'); if (d && app.contains(d)) { e.preventDefault(); openDetail(d.getAttribute('data-detail')); return; }
      var pg = e.target.closest('[data-pg]');
      if (pg && app.contains(pg)) { var x = pg.getAttribute('data-pg').split(':'); if (x[0] === 'ev') evPage = Math.max(0, evPage + +x[1]); else alPage = Math.max(0, alPage + +x[1]); render(true); window.scrollTo(0, 0); }
    });
    $('#palQ').oninput = function () { palIdx = 0; drawPalette(); };
    $('#palette').addEventListener('click', function (e) { if (e.target.id === 'palette') closePalette(); if (e.target.closest('#palList a')) closePalette(); });
    document.addEventListener('keydown', function (e) {
      if (!$('#overlay').hidden) {
        if (e.key === 'Escape') { closeDetail(); return; }
        if (e.key === 'Tab') {
          var f = $('#overlay').querySelectorAll('button:not(:disabled)'); if (!f.length) return;
          if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
          else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        }
        return;
      }
      var pal = !$('#palette').hidden;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); pal ? closePalette() : openPalette(); return; }
      if (e.key === '/' && !pal && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); openPalette(); return; }
      if (!pal) { if (e.key === 'Escape') { $('#bellPanel').hidden = true; document.body.classList.remove('nav-open'); } return; }
      if (e.key === 'Escape') closePalette();
      else if (e.key === 'ArrowDown') { e.preventDefault(); palIdx = Math.min(palIdx + 1, palItems.length - 1); drawPalette(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palIdx = Math.max(palIdx - 1, 0); drawPalette(); }
      else if (e.key === 'Enter' && palItems[palIdx]) { e.preventDefault(); location.hash = palItems[palIdx].href; closePalette(); }
    });
  }

  views.audit = function () {
    var a = lastAudit;
    if (!a) { runAudit().then(render); return '<h1>Device security audit</h1><p class="dim">Running checks…</p>'; }
    var icon = { pass: '✓', warn: '!', fail: '✕', info: 'i' };
    var order = { fail: 0, warn: 1, info: 2, pass: 3 };
    var list = a.list.slice().sort(function (x, y) { return order[x.level] - order[y.level]; });
    var col = a.score >= 80 ? 'var(--ok)' : a.score >= 60 ? 'var(--warn)' : 'var(--bad)';
    return '<h1>Device security audit</h1><p class="lead">Checks what this browser can reveal about your security posture. Nothing is sent anywhere.</p>' +
      '<div class="card"><div class="row"><div class="stat"><div class="k">Score</div><div class="v" style="color:' + col + '">' + a.score + '/100</div><div class="s">Checked ' + ago(a.t) + '</div></div><span class="spacer"></span><button class="btn ghost" id="reaudit">Run again</button></div>' +
      '<div class="meter" style="margin-top:12px"><i style="width:' + a.score + '%;background:' + col + '"></i></div></div>' +
      '<div class="card"><ul class="checks">' + list.map(function (c) {
        return '<li><span class="ic ' + c.level + '">' + icon[c.level] + '</span><div><b>' + esc(c.title) + '</b><span class="d">' + esc(c.detail) + '</span></div><span class="sev ' + (c.level === 'fail' ? 'critical' : c.level === 'warn' ? 'warning' : c.level === 'pass' ? 'ok' : 'info') + '">' + c.level + '</span></li>';
      }).join('') + '</ul></div>' +
      '<div class="card"><h2>Recommended habits</h2><ul class="checks">' +
        ['Turn on automatic updates for your OS, browser and apps.', 'Use a password manager and a unique password for every account.',
         'Enable two-factor authentication (authenticator app or passkey, not SMS where possible).', 'Back up important files offline or to a separate account.',
         'Lock your screen automatically and encrypt the device (BitLocker / FileVault / Android & iOS defaults).', 'Do not install APKs or software from links in messages.']
          .map(function (t) { return '<li><span class="ic info">i</span><div>' + t + '</div><span></span></li>'; }).join('') + '</ul></div>';
  };
  function bindAudit() { var b = $('#reaudit'); if (b) b.onclick = function () { lastAudit = null; render(); }; }

  views.password = function () {
    return '<h1>Password lab</h1><p class="lead">Estimate how hard a password is to crack and check if it has appeared in known data breaches.</p>' +
      '<div class="card"><label class="f">Password<input type="password" id="pw" autocomplete="off" spellcheck="false" placeholder="Type a password to test"></label>' +
      '<div class="row"><label class="dim" style="font-size:13px"><input type="checkbox" id="pwShow"> Show</label><span class="spacer"></span>' + (CFG.breachCheckUrl ? '<button class="btn" id="pwBreach" disabled>Check breaches</button>' : '') + '</div>' +
      '<div id="pwOut" style="margin-top:14px"></div>' +
      '<p class="note">Your password never leaves this device. ' + (CFG.breachCheckUrl ? 'The breach check uses a k-anonymity range API (' + esc(new URL(CFG.breachCheckUrl, location.href).host) + '): only the first 5 characters of the password’s SHA-1 hash are sent, and matching is done locally. ' : 'Offline mode: the online breach check is disabled on this deployment. ') + 'Nothing is saved or logged.</p></div>' +
      '<div class="card"><h2>Generate a strong passphrase</h2><div class="row"><code id="gen" class="mono" style="font-size:16px;flex:1;min-width:0;overflow-wrap:anywhere"></code><button class="btn ghost" id="genBtn">New</button><button class="btn ghost" id="genCopy">Copy</button></div></div>';
  };
  var WORDS = 'amber anchor apple arrow atlas autumn badge bamboo banner basil beacon berry bison blaze bloom bolt border breeze brick bridge bronze cabin cactus canyon carbon cedar chalk cherry cinder citrus clover cobalt comet coral cosmic crane crystal dagger delta desert dune eagle echo ember falcon fern fjord flint forest fossil galaxy garnet glacier granite harbor hazel helix heron horizon indigo island ivory jade jasmine jungle kayak kernel lagoon lantern lemon lily lotus lunar magma maple marble meadow mint mosaic nebula nectar nimbus oasis ocean olive onyx orbit orchid otter pebble pepper pilot pixel planet plume prism quartz quill radar raven reef ripple river rocket saffron sapphire shadow sierra silver solar spruce storm summit tango thunder tiger topaz tulip tundra velvet violet vortex walnut willow zenith'.split(' ');
  function passphrase() {
    var r = new Uint32Array(5); crypto.getRandomValues(r);
    var w = Array.prototype.map.call(r.slice(0, 4), function (n) { return WORDS[n % WORDS.length]; });
    w[r[4] % 4] = w[r[4] % 4].charAt(0).toUpperCase() + w[r[4] % 4].slice(1);
    return w.join('-') + '-' + (r[4] % 90 + 10);
  }
  function bindPassword() {
    var pw = $('#pw'), out = $('#pwOut'), btn = $('#pwBreach') || document.createElement('button');
    var labels = [['Very weak', 'var(--bad)'], ['Weak', 'var(--bad)'], ['Fair', 'var(--warn)'], ['Strong', 'var(--ok)'], ['Very strong', 'var(--ok)']];
    pw.oninput = function () {
      btn.disabled = !pw.value;
      if (!pw.value) { out.innerHTML = ''; return; }
      var a = analyzePassword(pw.value), L = labels[a.level];
      out.innerHTML = '<div class="row"><b style="color:' + L[1] + '">' + L[0] + '</b><span class="dim">· ~' + a.bits + ' bits · offline crack time: ' + crackText(a.secs) + '</span></div>' +
        '<div class="meter" style="margin:8px 0"><i style="width:' + (20 + a.level * 20) + '%;background:' + L[1] + '"></i></div>' +
        (a.issues.length ? '<ul class="checks">' + a.issues.map(function (i) { return '<li><span class="ic warn">!</span><div>' + esc(i) + '</div><span></span></li>'; }).join('') + '</ul>' : '<p class="ok">No common weaknesses found.</p>') +
        '<div id="pwBr"></div>';
    };
    $('#pwShow').onchange = function () { pw.type = this.checked ? 'text' : 'password'; };
    btn.onclick = function () {
      var v = pw.value; if (!v) return;
      btn.disabled = true; btn.textContent = 'Checking…';
      pwnedCount(v).then(function (n) {
        var el = $('#pwBr'); if (!el) return;
        el.innerHTML = n ? '<p class="bad"><b>⚠ Found in ' + n.toLocaleString() + ' breach records.</b> Do not use this password. If you use it anywhere, change it now.</p>'
          : '<p class="ok"><b>✓ Not found in known breaches.</b> (That alone doesn’t make it strong.)</p>';
        logEvent(n ? 'warning' : 'info', 'Password', n ? 'A tested password was found in known breaches' : 'A tested password was not found in breaches');
      }).catch(function (e) { toast('Breach check failed: ' + e.message); })
        .then(function () { btn.disabled = !pw.value; btn.textContent = 'Check breaches'; });
    };
    var gen = $('#gen'); gen.textContent = passphrase();
    $('#genBtn').onclick = function () { gen.textContent = passphrase(); };
    $('#genCopy').onclick = function () { navigator.clipboard.writeText(gen.textContent).then(function () { toast('Copied'); }, function () { toast('Copy failed'); }); };
  }

  views.url = function () {
    return '<h1>URL scanner</h1><p class="lead">Paste a suspicious link (from SMS, WhatsApp, email…) to check for common phishing tricks — without opening it.</p>' +
      '<div class="card"><form id="urlForm" class="row" autocomplete="off"><input type="text" id="urlIn" style="flex:1;min-width:200px;margin:0" placeholder="e.g. http://maybank2u-secure-login.xyz/verify" spellcheck="false"><button class="btn" type="submit">Scan</button></form><div id="urlOut" style="margin-top:14px"></div>' +
      '<p class="note">Heuristic analysis only — it looks at the structure of the link, it does not visit it. A clean result is not a guarantee: when in doubt, type the official address yourself.</p></div>';
  };
  function bindUrl() {
    $('#urlForm').onsubmit = function (e) {
      e.preventDefault();
      var v = $('#urlIn').value; if (!v.trim()) return;
      var r = scanUrl(v), out = $('#urlOut');
      if (r.error) { out.innerHTML = '<p class="bad">' + esc(r.error) + '</p>'; return; }
      var col = r.risk >= 50 ? 'var(--bad)' : r.risk >= 20 ? 'var(--warn)' : 'var(--ok)';
      out.innerHTML = '<div class="row"><b style="color:' + col + ';font-size:18px">' + r.verdict + '</b><span class="dim">risk ' + r.risk + '/100</span></div>' +
        '<div class="meter" style="margin:8px 0"><i style="width:' + Math.max(4, r.risk) + '%;background:' + col + '"></i></div>' +
        '<p class="mono dim" style="overflow-wrap:anywhere;font-size:13px">Host: <b style="color:var(--text)">' + esc(r.host) + '</b></p>' +
        (r.flags.length ? '<ul class="checks">' + r.flags.map(function (f) { return '<li><span class="ic ' + (f.sev === 'bad' ? 'fail' : 'warn') + '">' + (f.sev === 'bad' ? '✕' : '!') + '</span><div>' + esc(f.msg) + '</div><span></span></li>'; }).join('') + '</ul>' : '');
      logEvent(r.risk >= 50 ? 'warning' : 'info', 'URL scan', r.verdict + ' (' + r.risk + '/100): ' + r.host);
    };
  }

  views.integrity = function () {
    return '<h1>File integrity monitor</h1><p class="lead">Record a SHA-256 fingerprint of important files, then re-check later to detect tampering or corruption. Also useful to verify downloads against a published checksum.</p>' +
      '<div class="card"><div class="drop" id="drop" tabindex="0" role="button">Drop files here or <u>choose files</u><input type="file" id="fileIn" multiple hidden></div>' +
      '<label class="f" style="margin-top:12px">Expected checksum (optional, to verify a download)<input type="text" id="expect" placeholder="Paste SHA-256 from the publisher" spellcheck="false"></label>' +
      '<div id="fiOut"></div><p class="note">Files are hashed locally and never uploaded. Only the file name, size and hash are stored.</p></div>' +
      '<div class="card"><h2>Baselines</h2>' + (S.baselines.length ? '<div class="tbl-wrap"><table><thead><tr><th>File</th><th>Size</th><th>SHA-256</th><th>Recorded</th><th></th></tr></thead><tbody>' +
        S.baselines.map(function (b, i) { return '<tr><td><b>' + esc(b.name) + '</b></td><td class="mono">' + b.size.toLocaleString() + ' B</td><td class="hash">' + b.hash + '</td><td class="dim">' + esc(fmtTime(b.t)) + '</td><td><button class="btn sm danger" data-bl="' + i + '">✕</button></td></tr>'; }).join('') +
        '</tbody></table></div>' : '<p class="empty">No baselines yet. Add a file above to record one.</p>') + '</div>';
  };
  function bindIntegrity() {
    var drop = $('#drop'), inp = $('#fileIn'), out = $('#fiOut');
    drop.onclick = function () { inp.click(); };
    drop.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } };
    drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = function () { drop.classList.remove('over'); };
    drop.ondrop = function (e) { e.preventDefault(); drop.classList.remove('over'); handle(e.dataTransfer.files); };
    inp.onchange = function () { handle(inp.files); };
    function handle(files) {
      var expect = $('#expect').value.trim().toLowerCase();
      out.innerHTML = '<p class="dim">Hashing…</p>';
      Promise.all(Array.prototype.map.call(files, function (f) {
        if (f.size > 1024 * 1024 * 1024) return Promise.resolve({ f: f, err: 'File larger than 1 GB — skipped.' });
        return sha256File(f).then(function (h) { return { f: f, h: h }; }, function (e) { return { f: f, err: e.message }; });
      })).then(function (res) {
        var changed = false;
        out.innerHTML = '<ul class="checks" style="margin-top:12px">' + res.map(function (r) {
          if (r.err) return '<li><span class="ic fail">✕</span><div><b>' + esc(r.f.name) + '</b><span class="d">' + esc(r.err) + '</span></div><span></span></li>';
          var lines = [], lvl = 'info';
          if (expect) {
            if (r.h === expect) { lvl = 'pass'; lines.push('✓ Matches the expected checksum.'); logEvent('ok', 'Integrity', r.f.name + ' matches the expected checksum'); }
            else { lvl = 'fail'; lines.push('✕ Does NOT match the expected checksum — do not open this file.'); logEvent('critical', 'Integrity', r.f.name + ' does not match the expected checksum', true); raiseAlert('int:exp:' + r.f.name, 'critical', 'Download checksum mismatch', r.f.name, 'Does not match the publisher’s SHA-256'); }
          }
          var base = S.baselines.filter(function (b) { return b.name === r.f.name; })[0];
          if (base) {
            if (base.hash === r.h) { if (lvl !== 'fail') lvl = 'pass'; lines.push('✓ Unchanged since baseline (' + fmtTime(base.t) + ').'); logEvent('ok', 'Integrity', r.f.name + ' unchanged since baseline'); clearAlert('int:' + r.f.name); }
            else { lvl = 'fail'; lines.push('✕ CHANGED since baseline recorded ' + fmtTime(base.t) + '.'); logEvent('critical', 'Integrity', r.f.name + ' has changed since its baseline', true); raiseAlert('int:' + r.f.name, 'critical', 'File changed since baseline', r.f.name, 'SHA-256 differs from the recorded baseline'); }
          } else {
            S.baselines.unshift({ name: r.f.name, size: r.f.size, hash: r.h, t: Date.now() }); changed = true;
            lines.push('Baseline recorded.'); logEvent('info', 'Integrity', 'Baseline recorded for ' + r.f.name);
          }
          return '<li><span class="ic ' + lvl + '">' + { pass: '✓', fail: '✕', info: 'i' }[lvl] + '</span><div><b>' + esc(r.f.name) + '</b><span class="d">' + lines.map(esc).join(' ') + '</span><div class="hash">' + r.h + '</div></div><span></span></li>';
        }).join('') + '</ul>';
        if (changed) { save(); var html = out.innerHTML; render(); $('#fiOut').innerHTML = html; }
      });
      inp.value = '';
    }
    app.querySelectorAll('[data-bl]').forEach(function (b) {
      b.onclick = function () { var i = +b.getAttribute('data-bl'); var x = S.baselines[i]; if (x && confirm('Delete baseline for “' + x.name + '”?')) { S.baselines.splice(i, 1); save(); render(); } };
    });
  }

  views.settings = function () {
    var perm = 'Notification' in window ? Notification.permission : 'unsupported';
    return '<h1>Settings</h1>' +
      '<div class="card"><h2>Notifications</h2><label class="row" style="gap:8px"><input type="checkbox" id="notify"' + (S.settings.notify ? ' checked' : '') + (perm === 'unsupported' ? ' disabled' : '') + '> Desktop / phone notifications for critical alerts</label>' +
      '<p class="dim" style="font-size:13px">Browser permission: ' + perm + '</p>' +
      '<label class="f" style="max-width:260px">Mark a response as slow above (ms)<input type="number" id="slow" min="200" max="10000" step="100" value="' + S.settings.slowMs + '"></label>' +
      '<button class="btn sm ghost" id="testN">Send test alert</button></div>' +
      '<div class="card"><h2>' + esc(CFG.serverMonitorLabel) + '</h2><label class="f">Status file URL (leave empty to detect automatically)<input type="url" id="cloudUrl" placeholder="' + esc(cloudUrl() || 'https://raw.githubusercontent.com/OWNER/REPO/sentinel-data/status.json') + '" value="' + esc(S.settings.cloudUrl || '') + '"></label></div>' +
      '<div class="card"><h2>Operator</h2><div class="grid two" style="gap:12px"><label class="f">Name shown in the sidebar<input type="text" id="opName" maxlength="40" value="' + esc(S.settings.operator || '') + '" placeholder="Operator"></label>' +
        '<label class="f">Role<input type="text" id="opRole" maxlength="40" value="' + esc(S.settings.role || '') + '" placeholder="e.g. SOC analyst"></label></div><p class="dim small">Used when you acknowledge or resolve alerts on this device.</p></div>' +
      '<div class="card"><h2>Display</h2>' +
        '<div class="set-row"><div><b>Map animation</b><span class="dim small">Show traffic moving along links and threat routes.</span></div><button class="switch' + (S.settings.motion !== false ? ' on' : '') + '" id="motionSw" role="switch" aria-checked="' + (S.settings.motion !== false) + '" aria-label="Map animation"><i></i></button></div>' +
        '<div class="set-row"><div><b>Time zone</b><span class="dim small">Timestamps in tables, the event stream and details.</span></div><select id="tzSel" class="inline"><option value="local"' + (S.settings.utc ? '' : ' selected') + '>This device’s time</option><option value="utc"' + (S.settings.utc ? ' selected' : '') + '>UTC</option></select></div></div>' +
      '<div class="card"><h2>Appearance</h2><select id="theme" style="max-width:260px">' + [['auto', 'Follow device setting'], ['dark', 'Dark mode'], ['light', 'Light (normal) mode']].map(function (o) { return '<option value="' + o[0] + '"' + (S.settings.theme === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="card"><h2>Data</h2><p class="dim">All data stays in this browser. Back it up or move it to another device.</p><div class="row"><button class="btn ghost" id="bk">Export backup</button><button class="btn ghost" id="rs">Import backup</button><input type="file" id="rsIn" accept="application/json" hidden><button class="btn danger" id="wipe">Erase everything</button></div></div>';
  };
  function bindSettings() {
    $('#notify').onchange = function () {
      var el = this;
      if (el.checked && Notification.permission !== 'granted') {
        Notification.requestPermission().then(function (p) { S.settings.notify = p === 'granted'; save(); render(); if (p !== 'granted') toast('Notifications were not allowed'); });
      } else { S.settings.notify = el.checked; save(); }
    };
    $('#slow').onchange = function () { S.settings.slowMs = Math.min(10000, Math.max(200, +this.value || 2000)); save(); };
    $('#testN').onclick = function () { logEvent('critical', 'Test', 'This is a test alert', true); toast('Test alert logged' + (S.settings.notify ? ' and notified' : '')); };
    $('#cloudUrl').onchange = function () { S.settings.cloudUrl = this.value.trim(); save(); cloud.data = null; loadCloud(); };
    $('#motionSw').onclick = function () { S.settings.motion = S.settings.motion === false; save(); if (mapInst) { mapInst.destroy(); mapInst = null; } render(true); };
    $('#tzSel').onchange = function () { S.settings.utc = this.value === 'utc'; save(); toast('Times shown in ' + (S.settings.utc ? 'UTC' : 'this device’s time zone')); };
    $('#opName').onchange = function () { S.settings.operator = this.value.trim(); save(); refreshChrome(); };
    $('#opRole').onchange = function () { S.settings.role = this.value.trim(); save(); refreshChrome(); };
    $('#theme').onchange = function () { S.settings.theme = this.value; applyTheme(); save(); };
    $('#bk').onclick = function () { download('sentinel-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(S), 'application/json'); };
    $('#rs').onclick = function () { $('#rsIn').click(); };
    $('#rsIn').onchange = function () {
      var f = this.files[0]; if (!f) return;
      f.text().then(function (t) {
        var d = JSON.parse(t);
        if (!d || !Array.isArray(d.monitors) || !Array.isArray(d.events)) throw new Error('not an ATM Nightwatch backup');
        S = { monitors: d.monitors, events: d.events, baselines: Array.isArray(d.baselines) ? d.baselines : [], keys: d.keys || S.keys, alerts: Array.isArray(d.alerts) ? d.alerts : [], alertState: d.alertState || {}, settings: Object.assign({}, S.settings, d.settings) };
        save(); applyTheme(); logEvent('info', 'System', 'Backup imported'); toast('Backup imported'); render();
      }).catch(function (e) { toast('Import failed: ' + e.message); });
    };
    $('#wipe').onclick = function () {
      if (confirm('Erase all monitors, baselines, events and settings on this device?')) {
        localStorage.removeItem(KEY); S = load(); applyTheme(); render(); toast('All data erased');
      }
    };
  }

  // ---------- encryption ----------
  var SC = window.SentinelCrypto;
  var unlocked = null, lockTimer = null; // decrypted private CryptoKey kept in memory only, auto-locks
  function keys() { if (!S.keys) S.keys = { me: null, contacts: [] }; return S.keys; }
  function lockKey() { unlocked = null; clearTimeout(lockTimer); }
  function setUnlocked(k) { unlocked = k; clearTimeout(lockTimer); lockTimer = setTimeout(function () { lockKey(); if (route() === 'encrypt') render(); toast('Key pair locked (idle 10 min)'); }, 600000); }
  var MAX_FILE = 512 * 1024 * 1024;

  views.encrypt = function () {
    if (!SC || !SC.available()) {
      return '<h1>Encryption</h1><div class="card"><p class="bad"><b>Encryption is unavailable on this connection.</b></p><p class="dim">Browsers only allow cryptography on secure pages. Open the app over <b>HTTPS</b> (or on localhost). On a private network, install a TLS certificate from your internal CA on the server.</p></div>';
    }
    var K = keys(), me = K.me;
    var opts = '<option value="pass">Passphrase (shared secret)</option>' + K.contacts.map(function (c, i) { return '<option value="c' + i + '">Public key: ' + esc(c.name) + '</option>'; }).join('') +
      (me ? '<option value="me">Public key: myself (' + esc(me.name) + ')</option>' : '');
    return '<h1>Encryption</h1><p class="lead">Encrypt messages and files end-to-end in your browser. Nothing is uploaded; keys never leave this device unencrypted.</p>' +
      '<div class="card"><h2>Encrypt / decrypt</h2>' +
        '<div class="grid two" style="gap:12px"><label class="f">Encrypt for<select id="encTo">' + opts + '</select></label>' +
        '<label class="f"><span id="passLbl">Passphrase</span><input type="password" id="encPass" autocomplete="new-password" spellcheck="false"></label></div>' +
        '<label class="f">Text<textarea id="encText" rows="7" spellcheck="false" placeholder="Type a message to encrypt, or paste a -----BEGIN SENTINEL MESSAGE----- block to decrypt"></textarea></label>' +
        '<div class="row"><button class="btn" id="encTextBtn">Encrypt text</button><button class="btn ghost" id="decTextBtn">Decrypt text</button><span class="spacer"></span><button class="btn sm ghost" id="encCopy">Copy</button><button class="btn sm ghost" id="encClear">Clear</button></div>' +
        '<div class="drop" id="encDrop" tabindex="0" role="button" style="margin-top:14px">Drop a file to <b>encrypt</b>, or a <code>.sntl</code> file to <b>decrypt</b> — or <u>choose a file</u><input type="file" id="encFile" hidden></div>' +
        '<div id="encOut" style="margin-top:10px"></div>' +
        '<p class="note">AES-256-GCM authenticated encryption. Passphrase mode derives the key with PBKDF2-SHA-256 (' + SC.PBKDF2_ITERATIONS.toLocaleString() + ' iterations) — share the passphrase over a different channel than the message. Public-key mode uses ECDH ' + SC.CURVE + ' + HKDF; only the holder of the matching private key can decrypt. Any tampering is detected.</p></div>' +
      '<div class="grid two">' +
        '<div class="card"><h2>My key pair</h2>' + (me ?
          '<p><b>' + esc(me.name) + '</b> <span class="pill ' + (unlocked ? 'ok' : 'idle') + '">' + (unlocked ? 'UNLOCKED' : 'LOCKED') + '</span></p>' +
          '<p class="dim" style="font-size:13px">Fingerprint</p><p class="mono" style="margin-top:0">' + esc(me.fingerprint) + '</p>' +
          '<div class="row">' + (unlocked ? '<button class="btn sm ghost" id="kLock">Lock</button>' : '<button class="btn sm" id="kUnlock">Unlock</button>') +
          '<button class="btn sm ghost" id="kCopy">Copy public key</button><button class="btn sm ghost" id="kDl">Download public key</button><button class="btn sm danger" id="kDel">Delete</button></div>' +
          '<p class="note">Give your <b>public key</b> to colleagues so they can encrypt to you. Read the fingerprint to them by phone or in person so they can confirm it is really yours. Your private key is stored encrypted with your key passphrase; export a backup from Settings → Data.</p>'
          : '<p class="dim">Create a key pair to receive encrypted messages and files from colleagues.</p>' +
            '<label class="f">Your name / call-sign<input type="text" id="kName" maxlength="60"></label>' +
            '<label class="f">Key passphrase (min. 12 characters)<input type="password" id="kPass" autocomplete="new-password"></label>' +
            '<label class="f">Repeat passphrase<input type="password" id="kPass2" autocomplete="new-password"></label>' +
            '<button class="btn" id="kGen">Create key pair</button>') + '</div>' +
        '<div class="card"><h2>Contacts’ public keys</h2>' +
          (K.contacts.length ? '<ul class="checks">' + K.contacts.map(function (c, i) {
            return '<li><span class="ic info">🔑</span><div><b>' + esc(c.name) + '</b><span class="d mono">' + esc(c.fingerprint) + '</span></div><button class="btn sm danger" data-cdel="' + i + '" aria-label="Remove ' + esc(c.name) + '">✕</button></li>';
          }).join('') + '</ul>' : '<p class="empty">No contacts yet.</p>') +
          '<label class="f">Add a contact — paste their public key block<textarea id="cCard" rows="4" spellcheck="false" placeholder="-----BEGIN SENTINEL PUBLIC KEY-----"></textarea></label>' +
          '<label class="f">Name (optional, overrides the name in the key)<input type="text" id="cName" maxlength="60"></label>' +
          '<button class="btn ghost" id="cAdd">Verify &amp; add contact</button></div>' +
      '</div>';
  };
  function bindEncrypt() {
    if (!SC || !SC.available()) return;
    var K = keys(), out = $('#encOut'), sel = $('#encTo'), pass = $('#encPass'), ta = $('#encText');
    function syncLabel() { $('#passLbl').textContent = sel.value === 'pass' ? 'Passphrase' : 'Passphrase (only needed to decrypt with your key)'; }
    sel.onchange = syncLabel; syncLabel();
    function recipient() {
      if (sel.value === 'pass') return null;
      if (sel.value === 'me') return K.me;
      return K.contacts[+sel.value.slice(1)];
    }
    function encOpts() {
      var r = recipient();
      if (r) return Promise.resolve({ recipientSpki: r.spki });
      var p = pass.value;
      if (!p) return Promise.reject(new Error('Enter a passphrase.'));
      if (analyzePassword(p).level < 2 && !confirm('This passphrase is weak and could be guessed. Encrypt anyway?')) return Promise.reject(new Error('Cancelled.'));
      return Promise.resolve({ passphrase: p });
    }
    function decOpts(info) {
      if (info.type === 'passphrase') return Promise.resolve({ passphrase: pass.value });
      if (!K.me) return Promise.reject(new Error('This was encrypted to a public key, but you have no key pair on this device.'));
      if (info.keyId !== K.me.id) return Promise.reject(new Error('This was encrypted for someone else’s key, not yours.'));
      if (unlocked) return Promise.resolve({ privateKey: unlocked, myKeyId: SC.unb64(K.me.id) });
      if (!pass.value) return Promise.reject(new Error('Enter your key passphrase to unlock your private key.'));
      return SC.unlockPrivateKey(K.me, pass.value).then(function (k) { setUnlocked(k); return { privateKey: k, myKeyId: SC.unb64(K.me.id) }; });
    }
    function busy(on, msg) { app.querySelectorAll('#encTextBtn,#decTextBtn').forEach(function (b) { b.disabled = on; }); if (on) out.innerHTML = '<p class="dim">' + esc(msg) + '</p>'; }
    function err(e) { busy(false); out.innerHTML = '<p class="bad">' + esc(e.message || String(e)) + '</p>'; }
    function who() { var r = recipient(); return r ? 'public key of ' + r.name : 'passphrase'; }
    $('#encTextBtn').onclick = function () {
      if (!ta.value) return toast('Type a message first');
      if (/-----BEGIN SENTINEL MESSAGE-----/.test(ta.value)) return toast('That is already encrypted — use Decrypt');
      busy(true, 'Encrypting…');
      encOpts().then(function (o) { return SC.encryptText(ta.value, o); }).then(function (armored) {
        ta.value = armored; busy(false);
        out.innerHTML = '<p class="ok">✓ Encrypted with ' + esc(who()) + '. Copy the block above and send it.</p>';
        logEvent('info', 'Encryption', 'Text encrypted (' + who() + ')');
      }).catch(err);
    };
    $('#decTextBtn').onclick = function () {
      var info; try { info = SC.inspect(ta.value); } catch (e) { return err(e); }
      busy(true, 'Decrypting…');
      decOpts(info).then(function (o) { return SC.decryptText(ta.value, o); }).then(function (r) {
        busy(false);
        if (r.kind === 'file') { download(r.name || 'decrypted.bin', r.data, 'application/octet-stream'); out.innerHTML = '<p class="ok">✓ Decrypted file “' + esc(r.name) + '” — downloaded.</p>'; }
        else { ta.value = r.text; out.innerHTML = '<p class="ok">✓ Decrypted and verified — the message was not altered.</p>'; }
        logEvent('ok', 'Encryption', 'Message decrypted and verified');
      }).catch(function (e) { err(e); logEvent('warning', 'Encryption', 'Decryption failed: ' + (e.message || e)); });
    };
    $('#encCopy').onclick = function () { navigator.clipboard.writeText(ta.value).then(function () { toast('Copied'); }, function () { toast('Copy failed'); }); };
    $('#encClear').onclick = function () { ta.value = ''; pass.value = ''; out.innerHTML = ''; };
    var drop = $('#encDrop'), fin = $('#encFile');
    drop.onclick = function () { fin.click(); };
    drop.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fin.click(); } };
    drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = function () { drop.classList.remove('over'); };
    drop.ondrop = function (e) { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); };
    fin.onchange = function () { if (fin.files[0]) handleFile(fin.files[0]); fin.value = ''; };
    function handleFile(f) {
      if (f.size > MAX_FILE) return err(new Error('Files up to 512 MB are supported in the browser.'));
      busy(true, 'Reading ' + f.name + '…');
      f.arrayBuffer().then(function (buf) {
        var bytes = new Uint8Array(buf), info = null;
        try { info = SC.inspect(bytes); } catch (e) { /* not encrypted -> encrypt it */ }
        if (info) {
          busy(true, 'Decrypting…');
          return decOpts(info).then(function (o) { return SC.decryptBytes(bytes, o); }).then(function (r) {
            var name = r.name || f.name.replace(/\.sntl$/i, '') || 'decrypted.bin';
            download(name, r.kind === 'text' ? new TextDecoder().decode(r.data) : r.data, 'application/octet-stream');
            busy(false); out.innerHTML = '<p class="ok">✓ Decrypted and verified “' + esc(name) + '” — downloaded.</p>';
            logEvent('ok', 'Encryption', 'File decrypted and verified: ' + name);
          });
        }
        busy(true, 'Encrypting…');
        return encOpts().then(function (o) { return SC.encryptFile(f.name, bytes, o); }).then(function (ct) {
          download(f.name + '.sntl', ct, 'application/octet-stream');
          busy(false); out.innerHTML = '<p class="ok">✓ Encrypted “' + esc(f.name) + '” with ' + esc(who()) + ' → downloaded <b>' + esc(f.name) + '.sntl</b>. The original file is unchanged; delete it if it should not stay on this device.</p>';
          logEvent('info', 'Encryption', 'File encrypted: ' + f.name + ' (' + who() + ')');
        });
      }).catch(function (e) { err(e); if (/decrypt|key|passphrase/i.test(e.message || '')) logEvent('warning', 'Encryption', 'File decryption failed: ' + e.message); });
    }
    // key pair
    if (K.me) {
      if ($('#kUnlock')) $('#kUnlock').onclick = function () {
        var p = pass.value || prompt('Key passphrase');
        if (!p) return;
        SC.unlockPrivateKey(K.me, p).then(function (k) { setUnlocked(k); toast('Key pair unlocked for 10 minutes'); render(); }, function (e) { toast(e.message); logEvent('warning', 'Encryption', 'Failed attempt to unlock key pair'); raiseAlert('key-unlock', 'low', 'Failed key pair unlock attempt', 'This device', 'A wrong key passphrase was entered'); });
      };
      if ($('#kLock')) $('#kLock').onclick = function () { lockKey(); render(); };
      $('#kCopy').onclick = function () { navigator.clipboard.writeText(SC.publicCard(K.me)).then(function () { toast('Public key copied'); }, function () { toast('Copy failed'); }); };
      $('#kDl').onclick = function () { download(K.me.name.replace(/[^\w.-]+/g, '_') + '.sentinel-pub.txt', SC.publicCard(K.me), 'text/plain'); };
      $('#kDel').onclick = function () {
        if (prompt('Deleting your key pair means anything encrypted to it can NEVER be decrypted again (unless you have a backup).\nType DELETE to confirm.') === 'DELETE') {
          K.me = null; lockKey(); save(); logEvent('warning', 'Encryption', 'Key pair deleted'); render();
        }
      };
    } else {
      $('#kGen').onclick = function () {
        var n = $('#kName').value.trim(), p = $('#kPass').value, p2 = $('#kPass2').value;
        if (!n) return toast('Enter a name');
        if (p.length < 12) return toast('Passphrase must be at least 12 characters');
        if (p !== p2) return toast('Passphrases do not match');
        if (analyzePassword(p).level < 3 && !confirm('This passphrase is not very strong. Use it anyway?')) return;
        this.disabled = true; this.textContent = 'Creating…';
        SC.generateKeyPair(n, p).then(function (me) {
          K.me = me; save(); logEvent('ok', 'Encryption', 'Key pair created (' + me.fingerprint + ')');
          return SC.unlockPrivateKey(me, p);
        }).then(function (k) { setUnlocked(k); render(); toast('Key pair created'); }).catch(function (e) { toast(e.message); render(); });
      };
    }
    $('#cAdd').onclick = function () {
      SC.parseCard($('#cCard').value).then(function (c) {
        c.name = $('#cName').value.trim() || c.name || 'Contact';
        if (K.me && c.id === K.me.id) throw new Error('That is your own public key.');
        if (K.contacts.some(function (x) { return x.id === c.id; })) throw new Error('This key is already in your contacts.');
        if (!confirm('Add “' + c.name + '”?\n\nFingerprint:\n' + c.fingerprint + '\n\nOnly continue if this matches the fingerprint the owner gave you in person or by phone.')) return;
        K.contacts.push(c); save(); logEvent('info', 'Encryption', 'Contact key added: ' + c.name + ' (' + c.fingerprint + ')'); render();
      }).catch(function (e) { toast(e.message); });
    };
    app.querySelectorAll('[data-cdel]').forEach(function (b) {
      b.onclick = function () { var i = +b.getAttribute('data-cdel'), c = K.contacts[i]; if (c && confirm('Remove ' + c.name + '’s public key?')) { K.contacts.splice(i, 1); save(); render(); } };
    });
  }


  // POC APN traffic fixtures are generated locally. Do not read network, imports or monitor state here.
  // ---------- traffic & packets: per-site view of the three POC sites (simulated, no packet capture) ----------
  var trafficChoice = { minutes: 60, site: 'all', protocol: 'all' };
  function trafficSites() {
    var s = (window.SentinelDemo && window.SentinelDemo.sites) || { soc: 'SOC', a: 'Site A', b: 'Site B' };
    return [
      { id: 'soc', name: s.soc, code: 'SOC', role: 'SOC hub', scale: 1, peer: 'both sites', pre: 'soc', drop: .0003, status: ['ok', 'Normal'], prof: [44, 52, 49, 61, 68, 64, 82, 71, 75, 62, 66, 60] },
      { id: 'a', name: s.a, code: 'PTL', role: 'Agent site', scale: .74, peer: s.soc, pre: 'lmt', drop: .0004, status: ['ok', 'Normal'], prof: [40, 47, 51, 58, 66, 60, 78, 70, 69, 58, 62, 55] },
      { id: 'b', name: s.b, code: 'KLK', role: 'Agent site', scale: .52, peer: s.soc, pre: 'lkw', drop: .0021, status: ['warn', 'Link unstable'], prof: [36, 44, 40, 55, 49, 31, 72, 64, 58, 61, 50, 47] }
    ];
  }
  function trafficFixture(minutes) {
    var step = minutes / 12, protos = ['TCP', 'UDP', 'ICMP', 'ESP'];
    return trafficSites().map(function (st, si) {
      var pts = [], rows = [], tot = { rx: 0, tx: 0, packets: 0, dropped: 0, peak: 0 }, mix = { TCP: 0, UDP: 0, ICMP: 0, ESP: 0 };
      st.prof.forEach(function (v, i) {
        var rx = Math.round(v * st.scale * (minutes === 15 ? .82 : 1) * 10) / 10, tx = Math.round(rx * (.42 + (i % 3) * .07) * 10) / 10;
        var pk = Math.round((rx + tx) * 1e6 * step * 60 / (8 * 850)), dr = Math.floor(pk * (st.drop * (i === 5 && st.id === 'b' ? 6 : 1)));
        pts.push({ rx: rx, tx: tx }); tot.rx += rx; tot.tx += tx; tot.packets += pk; tot.dropped += dr; tot.peak = Math.max(tot.peak, rx + tx);
      });
      mix.ESP = 62 - si * 2; mix.TCP = 24 + si; mix.UDP = 11 + si; mix.ICMP = 100 - mix.ESP - mix.TCP - mix.UDP;
      var peerPre = st.id === 'soc' ? ['lmt', 'lkw'] : ['soc'];
      function node(pr, pre) { return pr === 'ESP' ? 'iqn-' + pre + '-01' : pre === 'soc' ? 'soc-srv-01' : (pr === 'UDP' ? 'agent-' : 'fw-') + pre + '-01'; }
      for (var k = 0; k < 6; k++) {
        var pp = peerPre[k % peerPre.length], eg = k % 2 === 0, pr = protos[(k + si) % 4];
        var a = node(pr, st.pre), b = node(pr, pp);
        var bad = st.id === 'b' && k === 1;
        rows.push({ site: st.id, siteName: st.name, ago: Math.round(k * step * 1.7 * 10) / 10, protocol: pr, src: eg ? a : b, dst: eg ? b : a, dir: eg ? 'Egress' : 'Ingress', size: [1400, 96, 768, 1200, 384, 128][(k + si) % 6], status: bad ? 'Dropped' : pr === 'ICMP' && st.id !== 'soc' ? 'Blocked' : 'Forwarded' });
      }
      tot.rx /= pts.length; tot.tx /= pts.length;
      return { site: st, points: pts, totals: tot, mix: mix, rows: rows };
    });
  }
  function trafficSpark(pts, max) {
    function line(key) { return pts.map(function (p, i) { return (i * 100 / (pts.length - 1)).toFixed(1) + ',' + (40 - 36 * p[key] / max).toFixed(1); }).join(' '); }
    return '<svg class="ts-spark" viewBox="0 0 100 42" preserveAspectRatio="none" aria-hidden="true"><path class="traffic-grid" d="M0 41H100"/><polyline class="traffic-rx" points="' + line('rx') + '"/><polyline class="traffic-tx" points="' + line('tx') + '"/></svg>';
  }
  function trafficPage() {
    if (!demoOn()) return '<div class="page-head"><div><h1>Traffic &amp; packets</h1><p class="lead">No traffic source is connected.</p></div></div><div class="card"><p>No packet capture is running.</p><a class="btn" href="?demo=1#/traffic">Open simulated POC APN traffic</a></div>';
    var data = trafficFixture(trafficChoice.minutes), max = Math.ceil(Math.max.apply(null, data.map(function (d) { return d.totals.peak; })) / 10) * 10;
    var all = data.reduce(function (a, d) { a.rx += d.totals.rx; a.tx += d.totals.tx; a.packets += d.totals.packets; a.dropped += d.totals.dropped; return a; }, { rx: 0, tx: 0, packets: 0, dropped: 0 });
    var rows = [];
    data.forEach(function (d) { rows = rows.concat(d.rows); });
    rows = rows.filter(function (r) { return (trafficChoice.site === 'all' || r.site === trafficChoice.site) && (trafficChoice.protocol === 'all' || r.protocol === trafficChoice.protocol); }).sort(function (a, b) { return a.ago - b.ago; });
    function opt(v, l, s) { return '<option value="' + v + '"' + (String(v) === String(s) ? ' selected' : '') + '>' + l + '</option>'; }
    function pct(d, p) { return (100 * d / (p || 1)).toFixed(2) + '%'; }
    return '<div class="page-head"><div><h1>Traffic &amp; packets</h1><p class="lead">All three POC sites side by side: throughput, packets and drops per site. Simulated, no packet capture is running.</p></div><span class="live warn">Simulated data</span></div>' +
      '<div class="ts-bar"><label>Window <select id="trafficMinutes">' + opt(15, '15 min', trafficChoice.minutes) + opt(60, '60 min', trafficChoice.minutes) + '</select></label>' +
        '<span class="ts-tot"><b>' + all.rx.toFixed(1) + '</b> Mbps in</span><span class="ts-tot"><b>' + all.tx.toFixed(1) + '</b> Mbps out</span><span class="ts-tot"><b>' + all.packets.toLocaleString() + '</b> packets</span><span class="ts-tot"><b>' + pct(all.dropped, all.packets) + '</b> dropped</span>' +
        '<span class="traffic-legend"><span>Ingress</span><span>Egress</span></span></div>' +
      '<div class="ts-grid">' + data.map(function (d) {
        var t = d.totals, st = d.site, dp = 100 * t.dropped / (t.packets || 1);
        return '<section class="card ts-site"><header><div><b>' + esc(st.name) + '</b><small>' + st.code + ' · ' + st.role + ' · link to ' + esc(st.peer) + '</small></div><span class="tag ' + st.status[0] + '">' + st.status[1] + '</span></header>' +
          '<div class="ts-m"><div><span>In</span><b>' + t.rx.toFixed(1) + '<small> Mbps</small></b></div><div><span>Out</span><b>' + t.tx.toFixed(1) + '<small> Mbps</small></b></div><div><span>Packets</span><b>' + (t.packets / 1e6).toFixed(2) + '<small> M</small></b></div><div><span>Dropped</span><b class="' + (dp > .1 ? 'txt-warn' : '') + '">' + dp.toFixed(2) + '<small>%</small></b></div></div>' +
          trafficSpark(d.points, max) + '<div class="ts-axis"><span>-' + trafficChoice.minutes + ' min</span><span>peak ' + t.peak.toFixed(0) + ' Mbps</span><span>now</span></div>' +
          '<div class="ts-mix" title="Protocol mix">' + ['ESP', 'TCP', 'UDP', 'ICMP'].map(function (p) { return '<i class="pm-' + p.toLowerCase() + '" style="width:' + d.mix[p] + '%"></i>'; }).join('') + '</div>' +
          '<div class="ts-mixl">' + ['ESP', 'TCP', 'UDP', 'ICMP'].map(function (p) { return '<span><i class="pm-' + p.toLowerCase() + '"></i>' + (p === 'ESP' ? 'IPsec' : p) + ' ' + d.mix[p] + '%</span>'; }).join('') + '</div></section>';
      }).join('') + '</div>' +
      '<section class="card ts-pk"><div class="ts-pkh"><h2>Packet summary</h2><span class="dim small" id="trafficRowsCount">' + rows.length + ' example records · no payloads, not a full trace</span><span class="spacer"></span>' +
        '<label>Site <select id="trafficSite">' + opt('all', 'All 3 sites', trafficChoice.site) + data.map(function (d) { return opt(d.site.id, esc(d.site.name), trafficChoice.site); }).join('') + '</select></label>' +
        '<label>Protocol <select id="trafficProtocol">' + opt('all', 'All', trafficChoice.protocol) + ['ESP', 'TCP', 'UDP', 'ICMP'].map(function (p) { return opt(p, p, trafficChoice.protocol); }).join('') + '</select></label></div>' +
        '<div class="traffic-table" tabindex="0" role="region" aria-label="Simulated packet records"><table><thead><tr><th>When</th><th>Site</th><th>Source → destination</th><th>Protocol</th><th>Direction</th><th>Size</th><th>Action</th></tr></thead><tbody>' +
        rows.map(function (r) { return '<tr><td>' + (r.ago ? r.ago + ' min ago' : 'now') + '</td><td>' + esc(siteShort(r.siteName)) + '</td><td><code>' + r.src + '</code> → <code>' + r.dst + '</code></td><td>' + r.protocol + '</td><td>' + r.dir + '</td><td>' + r.size + ' B</td><td>' + (r.status === 'Forwarded' ? '<span class="dim">Forwarded</span>' : '<span class="tag ' + (r.status === 'Dropped' ? 'warn' : 'bad') + '">' + r.status + '</span>') + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  }
  function bindTraffic() {
    [['trafficMinutes', 'minutes'], ['trafficSite', 'site'], ['trafficProtocol', 'protocol']].forEach(function (pair) {
      var field = $('#' + pair[0]); if (!field) return;
      field.onchange = function () { trafficChoice[pair[1]] = pair[1] === 'minutes' ? Number(this.value) : this.value; render(true); $('#' + pair[0]).focus({ preventScroll: true }); };
    });
  }
  views.traffic = trafficPage;

  var binders = {
    '': function (keep) { bindRange(); bindShow(); if (!keep) bindMap(false); },
    crypto: bindShow, cases: bindCases, intel: bindIntel, mitre: bindMitre, vulns: bindVulns, compliance: bindCompliance, exec: bindExec,
    map: function (keep) { bindRange(); if (!keep) bindMap(true); },
    traffic: bindTraffic, events: bindEvents, alerts: bindAlerts, assets: bindAssets, sources: bindSources, reports: bindReports, rules: bindRules, 'audit-trail': bindAuditTrail,
    audit: bindAudit, password: bindPassword, url: bindUrl, integrity: bindIntegrity, encrypt: bindEncrypt, settings: bindSettings
  };
  var ALIASES = { monitors: 'assets', log: 'events' };

  // ---------- render ----------
  var lastRoute = null;
  function render(force) {
    var r = route();
    if (ALIASES[r]) { location.replace('#/' + ALIASES[r]); return; }
    if (!views[r]) r = '';
    var a = document.activeElement;
    // background refreshes never wipe a field the user is typing in
    if (!force && r === lastRoute && a && app.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) { refreshChrome(); return; }
    var oldMap = r === lastRoute && mapInst ? $('#mapEl') : null;
    var scrollY = window.scrollY;
    DET = {}; detSeq = 0;
    var html = views[r]();
    var g = navLabel(r)[1];
    if (g && html.indexOf('<h1>') >= 0) html = html.replace('<h1>', '<div class="eyebrow">' + esc(g === 'Command' ? 'Security operations' : g) + '</div><h1>');
    app.innerHTML = html;
    var keep = false;
    if (oldMap && $('#mapEl')) {
      $('#mapEl').replaceWith(oldMap); keep = true;
      var sg = siteGroups(); mapInst.setNodes(sg.sites.concat(sg.mapOrigins), hubNode(), sg.routes);
      var ov = app.querySelector('.map-empty'); if (ov) ov.hidden = sg.sites.length > 0;
    } else if (mapInst && !$('#mapEl')) { mapInst.destroy(); mapInst = null; }
    if (binders[r]) binders[r](keep);
    if (keep) app.querySelectorAll('[data-scope]').forEach(function (b) {
      b.onclick = function () { S.settings.mapScope = b.getAttribute('data-scope'); save(); if (mapInst) mapInst.setScope(S.settings.mapScope); render(true); };
    });
    refreshChrome();
    if (r !== lastRoute) { window.scrollTo(0, 0); lastRoute = r; document.body.classList.remove('nav-open'); $('#bellPanel').hidden = true; app.focus({ preventScroll: true }); }
    else window.scrollTo(0, scrollY);
  }
  function isDark() { return S.settings.theme === 'dark' || (S.settings.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); }
  function applyTheme() {
    var b = $('#themeBtn'), dark = isDark();
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (b) { b.innerHTML = ic(dark ? 'sun' : 'moon'); b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode'); b.title = dark ? 'Light mode' : 'Dark mode'; }
    var tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = dark ? '#0c0e10' : '#f3f6f5';
    if (mapInst) mapInst.redraw();
  }
  function updateTop() {
    var off = !navigator.onLine;
    document.body.classList.toggle('is-offline', off);
  }

  // ---------- boot ----------
  initShell();
  applyTheme();
  window.addEventListener('hashchange', function () { render(true); });
  window.addEventListener('pagehide', function () { unlocked = null; });
  window.addEventListener('online', function () { logEvent('ok', 'Network', 'Connection restored' + connInfo(), true); updateTop(); S.monitors.forEach(function (m) { m.last = 0; }); });
  window.addEventListener('offline', function () { logEvent('warning', 'Network', 'Device went offline', true); updateTop(); });
  if (navigator.connection && navigator.connection.addEventListener) {
    navigator.connection.addEventListener('change', function () { logEvent('info', 'Network', 'Connection changed' + connInfo()); });
  }
  if (!S.events.length) logEvent('info', 'System', (CFG.appName || 'ATM Nightwatch') + ' started for the first time on this device');
  else logEvent('info', 'System', 'Session started');
  runAudit().then(function () { var r = route(); if (r === '' || r === 'audit' || r === 'sources') render(); });
  fetch('config.json', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    .then(function (c) {
      Object.keys(c || {}).forEach(function (k) { if (k in CFG) CFG[k] = c[k]; });
      updatePageTitle();
      if (demoOn()) loadCloud();
      render(true); if (!demoOn()) loadCloud();
      socProbe();
    });
  setInterval(function () { if (SOC.on) loadSoc(); }, 15000);
  $('#logFile').onchange = function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    stopWatch();
    ingestLog(f).catch(function (e) { logError = e.message; toast('Import failed: ' + e.message); render(true); });
  };
  setInterval(function () {
    if (!demoOn()) return;
    demoData().logs.unshift(window.SentinelDemo.live(Date.now()));
    if (demoData().logs.length > 4000) demoData().logs.pop();
    var r = route(); if (r === '' || r === 'events' || r === 'map' || r === 'crypto') render(); else refreshChrome();
  }, 20000);
  updatePageTitle(); render(true); updateTop(); tick();
  if (new URLSearchParams(location.search).get('kiosk') === '1') kiosk(true);
  setInterval(function () { tick(); updateTop(); }, 1000);
  setInterval(function () { var r = route(); if (r === '' || r === 'assets' || r === 'map' || r === 'events' || r === 'crypto') render(); }, 30000);
  setInterval(loadCloud, 60000);

  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
  $('#installBtn').onclick = function () { if (deferred) { deferred.prompt(); deferred = null; $('#installBtn').hidden = true; } };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
