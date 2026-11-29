/* Sentinel Security Monitor — runs entirely in the browser. Data is kept in localStorage on this device only. */
(function () {
  'use strict';

  // ---------- storage ----------
  var KEY = 'sentinel.v1';
  var MAX_EVENTS = 1000, MAX_HISTORY = 120;
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.monitors) return s; } catch (e) {}
    return { monitors: [], events: [], baselines: [], settings: { notify: false, theme: 'auto', slowMs: 2000 } };
  }
  var S = load();
  // Deployment config: config.json next to the app (on a self-hosted server it is served from /etc/sentinel/config.json).
  var CFG = {
    mode: 'github',               // 'github' (public demo) or 'selfhosted' (private network)
    statusUrl: '',                // 24/7 monitor results; e.g. 'data/status.json' when self-hosted
    serverMonitorLabel: '24/7 cloud monitors',
    breachCheckUrl: 'https://api.pwnedpasswords.com/range/', // '' disables (offline); or an internal mirror
    orgName: '',
    brands: {}                    // extra impersonation watch-list: { "keyword": ["allowed-registrable-label", ...] }
  };
  S.settings = Object.assign({ notify: false, theme: 'auto', slowMs: 2000 }, S.settings);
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
      try { new Notification('Sentinel · ' + src, { body: msg, icon: 'icons/icon.svg', tag: src + msg }); } catch (e) {}
    }
    if (route() === 'log' || route() === '') render();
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
        if (now === 'down') logEvent('critical', 'Monitor', m.name + ' is DOWN — ' + r.err, true);
        else if (now === 'slow') logEvent('warning', 'Monitor', m.name + ' is slow (' + r.ms + ' ms)', true);
        else if (prev === 'down' || prev === 'slow') logEvent('ok', 'Monitor', m.name + ' recovered (' + r.ms + ' ms)', true);
        else logEvent('info', 'Monitor', m.name + ' is up (' + r.ms + ' ms)');
      }
      save();
      if (route() === 'monitors' || route() === '') render();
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
    var url = cloudUrl();
    if (!url) { cloud.err = 'not-configured'; return Promise.resolve(); }
    var same = new URL(url, location.href).origin === location.origin;
    return fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Math.floor(Date.now() / 60000), { cache: 'no-store', credentials: same ? 'same-origin' : 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (r.status === 404) throw new Error('no-data'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        var prev = cloud.data ? cloud.data.monitors.reduce(function (o, m) { o[m.id] = m.status; return o; }, {}) : null;
        cloud.data = d; cloud.err = ''; cloud.loaded = Date.now();
        if (prev) d.monitors.forEach(function (m) {
          if (prev[m.id] && prev[m.id] !== m.status && (m.status === 'down' || prev[m.id] === 'down'))
            logEvent(m.status === 'down' ? 'critical' : 'ok', '24/7', m.name + (m.status === 'down' ? ' is DOWN — ' + (m.error || '') : ' recovered'), true);
        });
        if (route() === '' || route() === 'monitors') render();
      })
      .catch(function (e) { cloud.err = e.message; if (route() === 'monitors') render(); });
  }
  function cloudStale() { return cloud.data && Date.now() / 1000 - cloud.data.generated > 30 * 60; }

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
        if (it) it.detail = 'Sentinel uses ' + Math.round((r[0].usage || 0) / 1024) + ' KB. Storage ' + (r[1] ? 'is persistent.' : 'may be cleared by the browser under pressure — export your log regularly.');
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
  function route() { return (location.hash.replace(/^#\/?/, '').split('/')[0]) || ''; }
  var views = {};

  function pillFor(st) {
    var map = { up: ['ok', 'UP'], slow: ['warn', 'SLOW'], down: ['bad live', 'DOWN'], paused: ['idle', 'PAUSED'] };
    var p = map[st] || ['idle', 'PENDING'];
    return '<span class="pill ' + p[0] + '">' + p[1] + '</span>';
  }

  views[''] = function () {
    var mons = S.monitors, down = mons.filter(function (m) { return m.status === 'down' && !m.paused; }).length;
    var slow = mons.filter(function (m) { return m.status === 'slow' && !m.paused; }).length;
    var day = Date.now() - 86400000;
    var recent = S.events.filter(function (e) { return e.t > day; });
    var crit = recent.filter(function (e) { return e.sev === 'critical'; }).length, warn = recent.filter(function (e) { return e.sev === 'warning'; }).length;
    var sc = lastAudit ? lastAudit.score : null;
    var col = sc == null ? 'var(--dim)' : sc >= 80 ? 'var(--ok)' : sc >= 60 ? 'var(--warn)' : 'var(--bad)';
    var C = 2 * Math.PI * 52, off = C * (1 - (sc || 0) / 100);
    var cm = cloud.data ? cloud.data.monitors : [];
    var cDown = cm.filter(function (m) { return m.status === 'down'; }).length;
    var threat = down || crit || cDown ? ['bad', 'ELEVATED'] : slow || warn ? ['warn', 'GUARDED'] : ['ok', 'NORMAL'];
    var ups = mons.map(uptime).filter(function (x) { return x != null; });
    var avgUp = ups.length ? (ups.reduce(function (a, b) { return a + b; }, 0) / ups.length).toFixed(1) + '%' : '—';
    return '<h1>Security overview</h1><p class="lead">Live status of your monitored services and this device. Everything runs locally in your browser.</p>' +
      '<div class="grid">' +
        '<div class="card"><div class="row" style="flex-wrap:nowrap;gap:16px"><div class="ring"><svg width="120" height="120" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--panel2)" stroke-width="12"/>' +
          '<circle cx="60" cy="60" r="52" fill="none" stroke="' + col + '" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>' +
          '<div class="lbl"><div><b>' + (sc == null ? '…' : sc) + '</b><small>SCORE</small></div></div></div>' +
          '<div class="stat"><div class="k">Threat level</div><div class="v ' + threat[0] + '" style="font-size:22px">' + threat[1] + '</div><a href="#/audit" class="s">Open device audit →</a></div></div></div>' +
        '<div class="card stat"><div class="k">Monitors</div><div class="v">' + mons.length + '</div><div class="s">' +
          (mons.length ? '<span class="ok">' + mons.filter(function (m) { return m.status === 'up'; }).length + ' up</span> · <span class="warn">' + slow + ' slow</span> · <span class="bad">' + down + ' down</span>' : '<a href="#/monitors">Add your first monitor →</a>') + '</div></div>' +
        '<div class="card stat"><div class="k">' + (CFG.mode === 'selfhosted' ? '24/7 server' : '24/7 cloud') + '</div><div class="v ' + (cDown ? 'bad' : cm.length ? 'ok' : '') + '">' + (cm.length ? (cm.length - cDown) + '/' + cm.length : '—') + '</div><div class="s">' +
          (cloud.data ? (cDown ? '<span class="bad">' + cDown + ' down</span> · ' : 'all up · ') + 'run ' + ago(cloud.data.generated * 1000) + (cloudStale() ? ' <span class="warn">(stale)</span>' : '') : '<a href="#/monitors">Set up 24/7 monitoring →</a>') + '</div></div>' +
        '<div class="card stat"><div class="k">Average uptime</div><div class="v">' + avgUp + '</div><div class="s">Across recorded checks</div></div>' +
        '<div class="card stat"><div class="k">Alerts · 24h</div><div class="v ' + (crit ? 'bad' : warn ? 'warn' : 'ok') + '">' + (crit + warn) + '</div><div class="s">' + crit + ' critical · ' + warn + ' warning</div></div>' +
      '</div>' +
      '<div class="grid two">' +
        '<div class="card"><div class="row"><h2>Service status</h2><span class="spacer"></span><a href="#/monitors" class="btn sm ghost">Manage</a></div>' +
          (mons.length ? '<div class="tbl-wrap"><table><tbody>' + mons.slice(0, 8).map(function (m) {
            return '<tr><td>' + pillFor(m.paused ? 'paused' : m.status) + '</td><td><b>' + esc(m.name) + '</b><div class="dim mono" style="font-size:12px">' + (m.history.length ? (m.history[m.history.length - 1].ms != null ? m.history[m.history.length - 1].ms + ' ms · ' : '') : '') + ago(m.last) + '</div></td><td>' + spark(m) + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<p class="empty">No monitors yet.</p>') + '</div>' +
        '<div class="card"><div class="row"><h2>Recent events</h2><span class="spacer"></span><a href="#/log" class="btn sm ghost">Full log</a></div>' + logList(S.events.slice(0, 8), true) + '</div>' +
      '</div>';
  };

  function logList(list, compact) {
    if (!list.length) return '<p class="empty">No events recorded.</p>';
    return '<ul class="log">' + list.map(function (e) {
      return '<li><span class="mono dim">' + (compact ? ago(e.t) : esc(fmtTime(e.t))) + '</span><span class="sev ' + e.sev + '">' + e.sev + '</span><span class="src dim">' + esc(e.src) + '</span><span class="msg">' + esc(e.msg) + '</span></li>';
    }).join('') + '</ul>';
  }

  views.monitors = function () {
    return '<h1>Uptime monitors</h1><p class="lead">Checks whether websites and services are reachable, tracks response time and raises alerts when something goes down.</p>' +
      cloudCard() +
      '<div class="card"><h2>Browser monitors <span class="dim" style="font-weight:400;font-size:13px">· run while this app is open</span></h2><h2 style="font-size:14px">Add monitor</h2><form id="addMon" class="form-grid" autocomplete="off">' +
        '<label class="f">Name<input type="text" name="name" placeholder="My website" maxlength="60" required></label>' +
        '<label class="f">URL<input type="url" name="url" placeholder="https://example.com" required></label>' +
        '<label class="f">Every<select name="interval"><option value="30">30 s</option><option value="60" selected>1 min</option><option value="300">5 min</option><option value="900">15 min</option></select></label>' +
        '<div class="row"><button class="btn" type="submit">Add monitor</button><button class="btn ghost" type="button" id="checkAll">Check all now</button></div>' +
      '</form><p class="note">Monitoring runs while Sentinel is open (keep a tab or the installed app open). Browsers hide cross-origin responses, so “UP” means the server answered; “DOWN” means it could not be reached (offline, DNS failure, TLS error, timeout or blocked). A response slower than ' + S.settings.slowMs + ' ms is marked “SLOW”.</p></div>' +
      '<div class="card"><h2>Monitored services</h2>' + (S.monitors.length ?
        '<div class="tbl-wrap"><table><thead><tr><th>Status</th><th>Name</th><th>URL</th><th>Response</th><th>Uptime</th><th>Trend</th><th>Last check</th><th></th></tr></thead><tbody>' +
        S.monitors.map(function (m) {
          var last = m.history[m.history.length - 1], up = uptime(m), avg = avgMs(m);
          return '<tr data-id="' + m.id + '"><td>' + pillFor(m.paused ? 'paused' : m.status) + '</td><td><b>' + esc(m.name) + '</b>' + (m.err && m.status === 'down' ? '<div class="bad" style="font-size:12px">' + esc(m.err) + '</div>' : '') + '</td>' +
            '<td class="url mono" title="' + esc(m.url) + '">' + esc(m.url) + '</td>' +
            '<td class="mono">' + (last && last.ms != null ? last.ms + ' ms' : '—') + (avg != null ? '<div class="dim" style="font-size:12px">avg ' + avg + ' ms</div>' : '') + '</td>' +
            '<td class="mono">' + (up == null ? '—' : up + '%') + '</td><td>' + spark(m) + '</td><td class="dim">' + ago(m.last) + '<div style="font-size:12px">every ' + (m.interval >= 60 ? m.interval / 60 + ' min' : m.interval + ' s') + '</div></td>' +
            '<td><div class="row" style="flex-wrap:nowrap;gap:6px"><button class="btn sm ghost" data-act="check">Check</button><button class="btn sm ghost" data-act="pause">' + (m.paused ? 'Resume' : 'Pause') + '</button><button class="btn sm danger" data-act="del" aria-label="Delete ' + esc(m.name) + '">✕</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="empty">Nothing monitored yet. Add a website above.</p>') + '</div>';
  };
  function cloudCard() {
    var head = '<div class="card"><div class="row"><h2 style="margin:0">' + esc(CFG.serverMonitorLabel) + '</h2><span class="pill ' + (cloud.data ? (cloudStale() ? 'warn' : 'ok') : 'idle') + '">' +
      (cloud.data ? (cloudStale() ? 'STALE' : 'ACTIVE') : 'NOT SET UP') + '</span><span class="spacer"></span>' + (cloud.data ? '<span class="dim" style="font-size:13px">last run ' + ago(cloud.data.generated * 1000) + '</span>' : '') +
      '<button class="btn sm ghost" id="cloudRefresh">Refresh</button></div>';
    if (!cloud.data) {
      return head + '<p class="dim">' + (cloud.err === 'not-configured' ? 'Set the status URL in Settings.' : cloud.err === 'no-data' || !cloud.err ? 'No results yet.' : 'Could not load results (' + esc(cloud.err) + ').') +
        (CFG.mode === 'selfhosted' ? ' The server monitor (sentinel-monitor service) checks your hosts every few minutes and emails alerts. Check that the service is running and that its monitors are set in <code>/etc/sentinel/monitors.json</code>.'
          : ' The 24/7 monitor runs on GitHub Actions every 5 minutes — even when your devices are off — and emails you when a site goes down. Edit <code>sentinel/monitors.json</code> in the repository to choose sites, and add the SMTP secrets described in <code>sentinel/README.md</code>.') + '</p></div>';
    }
    var d = cloud.data;
    var rows = d.monitors.map(function (m) {
      var st = m.status === 'up' && m.slow ? 'slow' : m.status;
      var hist = { history: (m.history || []).map(function (h) { return { t: h[0] * 1000, ok: !!h[1], ms: h[2] }; }) };
      var cert = m.cert_days == null ? '—' : '<span class="' + (m.cert_days <= 14 ? 'bad' : m.cert_days <= 30 ? 'warn' : '') + '">' + m.cert_days + ' d</span>';
      return '<tr><td>' + pillFor(st) + '</td><td><b>' + esc(m.name) + '</b>' + (m.error ? '<div class="' + (m.status === 'down' ? 'bad' : 'warn') + '" style="font-size:12px">' + esc(m.error) + '</div>' : '') +
        (m.status === 'down' ? '<div class="dim" style="font-size:12px">down for ' + ago(m.since * 1000).replace(' ago', '') + '</div>' : '') + '</td>' +
        '<td class="url mono" title="' + esc(m.url) + '">' + esc(m.url) + '</td><td class="mono">' + (m.code || '—') + '</td><td class="mono">' + (m.ms != null ? m.ms + ' ms' : '—') + '</td>' +
        '<td class="mono">' + (m.uptime24 == null ? '—' : m.uptime24 + '%') + '</td><td class="mono">' + cert + '</td><td>' + spark(hist) + '</td></tr>';
    }).join('');
    var inc = (d.incidents || []).slice(0, 6).map(function (i) {
      return '<li><span class="mono dim">' + esc(fmtTime(i.start * 1000)) + '</span><span class="sev ' + (i.end ? 'ok' : 'critical') + '">' + (i.end ? 'resolved' : 'ongoing') + '</span><span class="src dim">' + esc(i.name) + '</span><span class="msg">' +
        esc(i.error || '') + (i.end ? ' · lasted ' + ago(Date.now() - (i.end - i.start) * 1000).replace(' ago', '') : '') + '</span></li>';
    }).join('');
    return head + (d.email === 'failed' ? '<p class="bad" style="font-size:13px"><b>Alert email failed to send on the last run.</b> Check the SMTP secrets and the workflow log on GitHub.</p>' : '') +
      '<div class="tbl-wrap"><table><thead><tr><th>Status</th><th>Name</th><th>URL</th><th>HTTP</th><th>Response</th><th>Uptime 24h</th><th>SSL</th><th>Trend</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (inc ? '<h2 style="margin-top:16px;font-size:14px">Incidents</h2><ul class="log">' + inc + '</ul>' : '') +
      '<p class="note">Checked ' + (CFG.mode === 'selfhosted' ? 'by the Sentinel server' : 'from GitHub’s servers') + ' every ~' + (d.interval_min || 5) + ' minutes, around the clock. Email alerts go out when a target fails 2 checks in a row, recovers, stays down (reminder every 6 h) or its SSL certificate is about to expire. Targets are set in <code>' + (CFG.mode === 'selfhosted' ? '/etc/sentinel/monitors.json' : 'sentinel/monitors.json') + '</code>.</p></div>';
  }
  function bindMonitors() {
    var cr = $('#cloudRefresh'); if (cr) cr.onclick = function () { cr.disabled = true; loadCloud().then(function () { toast(cloud.data ? 'Cloud results updated' : 'No cloud results'); render(); }); };
    var f = $('#addMon');
    f.onsubmit = function (e) {
      e.preventDefault();
      var url = f.url.value.trim(); if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      try { url = new URL(url).href; } catch (err) { toast('Invalid URL'); return; }
      if (location.protocol === 'https:' && url.indexOf('http:') === 0) toast('Note: browsers block plain-http checks from an https page; it will show DOWN.');
      var m = { id: uid(), name: f.name.value.trim() || new URL(url).hostname, url: url, interval: +f.interval.value, history: [], status: 'pending', last: 0, paused: false };
      S.monitors.push(m); save();
      logEvent('info', 'Monitor', 'Started monitoring ' + m.name + ' (' + url + ')');
      render(); check(m);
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
          S.monitors = S.monitors.filter(function (x) { return x.id !== id; }); logEvent('info', 'Monitor', 'Removed ' + m.name);
        }
        save(); render();
      };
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
            else { lvl = 'fail'; lines.push('✕ Does NOT match the expected checksum — do not open this file.'); logEvent('critical', 'Integrity', r.f.name + ' does not match the expected checksum', true); }
          }
          var base = S.baselines.filter(function (b) { return b.name === r.f.name; })[0];
          if (base) {
            if (base.hash === r.h) { if (lvl !== 'fail') lvl = 'pass'; lines.push('✓ Unchanged since baseline (' + fmtTime(base.t) + ').'); logEvent('ok', 'Integrity', r.f.name + ' unchanged since baseline'); }
            else { lvl = 'fail'; lines.push('✕ CHANGED since baseline recorded ' + fmtTime(base.t) + '.'); logEvent('critical', 'Integrity', r.f.name + ' has changed since its baseline', true); }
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

  var logFilter = 'all', logQuery = '';
  views.log = function () {
    var list = S.events.filter(function (e) { return (logFilter === 'all' || e.sev === logFilter) && (!logQuery || (e.msg + ' ' + e.src).toLowerCase().indexOf(logQuery) >= 0); });
    return '<h1>Security event log</h1><p class="lead">Every alert and action recorded by Sentinel on this device (last ' + MAX_EVENTS + ' events).</p>' +
      '<div class="card"><div class="row"><select id="lf" style="width:auto;margin:0">' + ['all', 'critical', 'warning', 'info', 'ok'].map(function (s) { return '<option' + (s === logFilter ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<input type="text" id="lq" placeholder="Search…" value="' + esc(logQuery) + '" style="flex:1;min-width:140px;margin:0"><button class="btn sm ghost" id="exCsv">Export CSV</button><button class="btn sm ghost" id="exJson">Export JSON</button><button class="btn sm danger" id="clr">Clear</button></div>' +
      '<p class="dim" style="font-size:13px">' + list.length + ' event(s)</p>' + logList(list.slice(0, 300)) + '</div>';
  };
  function bindLog() {
    $('#lf').onchange = function () { logFilter = this.value; render(); };
    var q = $('#lq'); q.oninput = function () { logQuery = q.value.toLowerCase(); clearTimeout(q.t); q.t = setTimeout(function () { render(); var n = $('#lq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    $('#exCsv').onclick = function () {
      var rows = [['time', 'severity', 'source', 'message']].concat(S.events.map(function (e) { return [new Date(e.t).toISOString(), e.sev, e.src, e.msg]; }));
      download('sentinel-log.csv', rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n'), 'text/csv');
    };
    $('#exJson').onclick = function () { download('sentinel-log.json', JSON.stringify(S.events, null, 2), 'application/json'); };
    $('#clr').onclick = function () { if (confirm('Delete all ' + S.events.length + ' events?')) { S.events = []; save(); logEvent('info', 'System', 'Event log cleared'); } };
  }

  views.settings = function () {
    var perm = 'Notification' in window ? Notification.permission : 'unsupported';
    return '<h1>Settings</h1>' +
      '<div class="card"><h2>Alerts</h2><label class="row" style="gap:8px"><input type="checkbox" id="notify"' + (S.settings.notify ? ' checked' : '') + (perm === 'unsupported' ? ' disabled' : '') + '> Desktop / phone notifications for critical alerts</label>' +
      '<p class="dim" style="font-size:13px">Browser permission: ' + perm + '</p>' +
      '<label class="f" style="max-width:260px">Mark a response as slow above (ms)<input type="number" id="slow" min="200" max="10000" step="100" value="' + S.settings.slowMs + '"></label>' +
      '<button class="btn sm ghost" id="testN">Send test alert</button></div>' +
      '<div class="card"><h2>' + esc(CFG.serverMonitorLabel) + '</h2><label class="f">Status file URL (leave empty to detect automatically)<input type="url" id="cloudUrl" placeholder="' + esc(cloudUrl() || 'https://raw.githubusercontent.com/OWNER/REPO/sentinel-data/status.json') + '" value="' + esc(S.settings.cloudUrl || '') + '"></label></div>' +
      '<div class="card"><h2>Appearance</h2><select id="theme" style="max-width:260px">' + [['auto', 'Follow system'], ['dark', 'Dark'], ['light', 'Light']].map(function (o) { return '<option value="' + o[0] + '"' + (S.settings.theme === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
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
    $('#theme').onchange = function () { S.settings.theme = this.value; applyTheme(); save(); };
    $('#bk').onclick = function () { download('sentinel-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(S), 'application/json'); };
    $('#rs').onclick = function () { $('#rsIn').click(); };
    $('#rsIn').onchange = function () {
      var f = this.files[0]; if (!f) return;
      f.text().then(function (t) {
        var d = JSON.parse(t);
        if (!d || !Array.isArray(d.monitors) || !Array.isArray(d.events)) throw new Error('not a Sentinel backup');
        S = { monitors: d.monitors, events: d.events, baselines: Array.isArray(d.baselines) ? d.baselines : [], keys: d.keys || S.keys, settings: Object.assign({}, S.settings, d.settings) };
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
      return '<h1>Encryption</h1><div class="card"><p class="bad"><b>Encryption is unavailable on this connection.</b></p><p class="dim">Browsers only allow cryptography on secure pages. Open Sentinel over <b>HTTPS</b> (or on localhost). On a private network, install a TLS certificate from your internal CA on the Sentinel server.</p></div>';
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
        SC.unlockPrivateKey(K.me, p).then(function (k) { setUnlocked(k); toast('Key pair unlocked for 10 minutes'); render(); }, function (e) { toast(e.message); logEvent('warning', 'Encryption', 'Failed attempt to unlock key pair'); });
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

  var binders = { monitors: bindMonitors, audit: bindAudit, password: bindPassword, url: bindUrl, integrity: bindIntegrity, encrypt: bindEncrypt, log: bindLog, settings: bindSettings };

  // ---------- render ----------
  var lastRoute = null;
  function render() {
    var r = route(); if (!views[r]) r = '';
    var a = document.activeElement;
    // don't wipe a form the user is typing in on a background refresh
    if (r === lastRoute && a && app.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && r !== 'log') return;
    app.innerHTML = views[r]();
    if (binders[r]) binders[r]();
    document.querySelectorAll('#tabs a').forEach(function (t) { t.classList.toggle('on', t.getAttribute('href') === '#/' + r); });
    if (r !== lastRoute) { window.scrollTo(0, 0); lastRoute = r; }
  }
  function applyTheme() {
    if (S.settings.theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', S.settings.theme);
  }
  function updateTop() {
    var p = $('#netPill');
    var down = S.monitors.some(function (m) { return m.status === 'down' && !m.paused; }) ||
      !!(cloud.data && cloud.data.monitors.some(function (m) { return m.status === 'down'; }));
    if (!navigator.onLine) { p.className = 'pill bad live'; p.textContent = 'OFFLINE'; }
    else if (down) { p.className = 'pill bad live'; p.textContent = 'ALERT'; }
    else { p.className = 'pill ok'; p.textContent = 'MONITORING'; }
    $('#clock').textContent = new Date().toLocaleTimeString();
  }

  // ---------- boot ----------
  applyTheme();
  window.addEventListener('hashchange', render);
  window.addEventListener('pagehide', function () { unlocked = null; });
  window.addEventListener('online', function () { logEvent('ok', 'Network', 'Connection restored' + connInfo(), true); updateTop(); S.monitors.forEach(function (m) { m.last = 0; }); });
  window.addEventListener('offline', function () { logEvent('warning', 'Network', 'Device went offline', true); updateTop(); });
  if (navigator.connection && navigator.connection.addEventListener) {
    navigator.connection.addEventListener('change', function () { logEvent('info', 'Network', 'Connection changed' + connInfo()); });
  }
  if (!S.events.length) logEvent('info', 'System', 'Sentinel started for the first time on this device');
  else logEvent('info', 'System', 'Session started');
  runAudit().then(function () { if (route() === '' || route() === 'audit') render(); });
  fetch('config.json', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    .then(function (c) {
      Object.keys(c || {}).forEach(function (k) { if (k in CFG) CFG[k] = c[k]; });
      if (CFG.orgName) document.title = 'Sentinel · ' + CFG.orgName;
      render(); loadCloud();
    });
  render(); updateTop(); tick();
  setInterval(function () { tick(); updateTop(); }, 1000);
  setInterval(function () { if (route() === '' || route() === 'monitors') render(); }, 15000);
  setInterval(loadCloud, 120000);

  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
  $('#installBtn').onclick = function () { if (deferred) { deferred.prompt(); deferred = null; $('#installBtn').hidden = true; } };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
