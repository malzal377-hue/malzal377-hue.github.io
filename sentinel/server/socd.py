#!/usr/bin/env python3
"""ATM Nightwatch SOC service (socd) - Python standard library only, runs fully offline.

  * Central log collection: syslog over UDP/TCP (RFC 3164 / RFC 5424, JSON payloads), an HTTP ingest
    endpoint for agents and scripts (bearer token), and tailing of local log files.
  * Normalises events (asset, severity, type, outcome, source IP, user, site, origin) into SQLite.
  * Detection rules engine (threshold / sliding window / group-by) that raises shared alerts.
  * Shared alerts and cases: status, assignee, timeline, comments, linked events.
  * Users and roles (viewer, analyst, supervisor, admin) on top of the web server's login, with an
    append-only audit trail of every change.
  * Shift handover notes and period reports (MTTA / MTTR, severity breakdown, top assets / rules).

It listens on 127.0.0.1 only; nginx authenticates users and proxies /api/ to it (see deploy/nginx).
Configuration comes from environment variables (see deploy/soc.env.example).
"""
import argparse, collections, datetime as dt, hmac, ipaddress, json, os, re, socket, socketserver, sqlite3, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs

VERSION = '1.0'
SEVS = ['info', 'low', 'medium', 'high', 'critical']
SEV_RANK = {s: i for i, s in enumerate(SEVS)}
TYPES = ('blocked', 'auth', 'detection', 'health', 'policy', 'traffic', 'crypto')
ROLES = ['viewer', 'analyst', 'supervisor', 'admin']
PERMS = {
    'viewer': [],
    'analyst': ['ack', 'resolve', 'comment', 'assign_self', 'handover'],
    'supervisor': ['ack', 'resolve', 'comment', 'assign_self', 'assign_any', 'reopen', 'severity', 'handover', 'audit'],
    'admin': ['ack', 'resolve', 'comment', 'assign_self', 'assign_any', 'reopen', 'severity', 'handover', 'audit', 'rules'],
}


def env(name, default=''):
    return os.environ.get(name, default)


def now_ms():
    return int(time.time() * 1000)


def log(msg):
    print(f'{dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")} {msg}', flush=True)


# ---------------------------------------------------------------- storage
SCHEMA = '''
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, t INTEGER, asset TEXT, severity TEXT, type TEXT, message TEXT,
  city TEXT, origin TEXT, count INTEGER, src_ip TEXT, user TEXT, outcome TEXT, source TEXT, app TEXT);
CREATE INDEX IF NOT EXISTS events_t ON events(t);
CREATE TABLE IF NOT EXISTS alerts (id INTEGER PRIMARY KEY, key TEXT, rule TEXT, title TEXT, severity TEXT, asset TEXT,
  detail TEXT, first_seen INTEGER, last_seen INTEGER, count INTEGER, status TEXT, assignee TEXT, source TEXT,
  acked_at INTEGER, resolved_at INTEGER);
CREATE INDEX IF NOT EXISTS alerts_key ON alerts(key, status);
CREATE INDEX IF NOT EXISTS alerts_first ON alerts(first_seen);
CREATE TABLE IF NOT EXISTS alert_events (alert_id INTEGER, event_id INTEGER);
CREATE INDEX IF NOT EXISTS alert_events_a ON alert_events(alert_id);
CREATE TABLE IF NOT EXISTS timeline (id INTEGER PRIMARY KEY, alert_id INTEGER, t INTEGER, user TEXT, action TEXT, text TEXT);
CREATE INDEX IF NOT EXISTS timeline_a ON timeline(alert_id);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, t INTEGER, user TEXT, role TEXT, action TEXT, target TEXT, detail TEXT, ip TEXT);
CREATE TABLE IF NOT EXISTS handover (id INTEGER PRIMARY KEY, t INTEGER, user TEXT, shift TEXT, text TEXT);
CREATE TABLE IF NOT EXISTS seen (user TEXT PRIMARY KEY, t INTEGER);
'''


class Store:
    def __init__(self, path):
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.lock = threading.RLock()
        with self.lock:
            self.db.execute('PRAGMA journal_mode=WAL')
            self.db.execute('PRAGMA synchronous=NORMAL')
            self.db.executescript(SCHEMA)
            cols = {r[1] for r in self.db.execute('PRAGMA table_info(events)').fetchall()}
            for c in ('vendor', 'product', 'raw'):  # added for device profiles (Asperiq etc.)
                if c not in cols:
                    self.db.execute(f'ALTER TABLE events ADD COLUMN {c} TEXT')

    def q(self, sql, args=()):
        with self.lock:
            return [dict(r) for r in self.db.execute(sql, args).fetchall()]

    def x(self, sql, args=()):
        with self.lock:
            cur = self.db.execute(sql, args)
            return cur.lastrowid


# ---------------------------------------------------------------- parsing / normalisation
SEV_WORDS = {'emerg': 'critical', 'emergency': 'critical', 'alert': 'critical', 'crit': 'critical', 'critical': 'critical',
             'err': 'high', 'error': 'high', 'high': 'high', 'warning': 'medium', 'warn': 'medium', 'medium': 'medium',
             'notice': 'low', 'low': 'low', 'info': 'info', 'informational': 'info', 'debug': 'info'}
PRI_SEV = ['critical', 'critical', 'critical', 'high', 'medium', 'low', 'info', 'info']
RX_5424 = re.compile(r'^<(\d{1,3})>1 (\S+) (\S+) (\S+) (\S+) (\S+) (?:-|(?:\[.*?\])+)\s?(.*)$', re.S)
RX_3164 = re.compile(r'^(?:<(\d{1,3})>)?([A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d) (\S+) ([^:\[\s]+)(?:\[\d+\])?:\s?(.*)$', re.S)
RX_IP = r'((?:\d{1,3}\.){3}\d{1,3}|[0-9a-fA-F]{0,4}:[0-9a-fA-F:]{2,38})'
CLASSIFIERS = [  # (regex, type, outcome, severity-or-None)
    (re.compile(r'Failed password|authentication failure|Invalid user|FAILED LOGIN|Login failed|logon failure|failed login', re.I), 'auth', 'failure', 'medium'),
    (re.compile(r'Accepted (password|publickey|keyboard-interactive)|session opened for user|Successful login|logged in', re.I), 'auth', 'success', 'info'),
    (re.compile(r'\b(DROP|DENY|DENIED|BLOCK(ED)?|REJECT(ED)?)\b', re.I), 'blocked', None, 'low'),
    (re.compile(r'sudo:.*COMMAND=|added to group \'?(wheel|sudo|admin)|user added to privileged|privilege', re.I), 'policy', 'privilege', 'medium'),
    (re.compile(r'malware|trojan|virus|ransom|exploit|intrusion|IDS alert|ET (POLICY|TROJAN|EXPLOIT)', re.I), 'detection', None, 'high'),
    (re.compile(r'audit log (was )?cleared|Security log (was )?cleared|history -c|logs? deleted', re.I), 'detection', 'log-cleared', 'high'),
    (re.compile(r'heartbeat|health ?check|is up|service started', re.I), 'health', None, 'info'),
]


def _clip(v, n):
    return None if v is None else str(v)[:n]


# ---------------------------------------------------------------- device profiles (vendor-specific mapping, e.g. Asperiq)
class DeviceProfiles:
    """Recognise a vendor's devices (by sender IP, hostname, program, message or SNMP enterprise OID) and map their
    messages to event type / outcome / severity with regex rules. Profiles live in JSON so they can be tuned without
    code changes: the shipped defaults (profiles.default.json), an optional override (/etc/sentinel/profiles.json,
    same format, profiles replaced by id) and the sender IPs / names of your devices (/etc/sentinel/devices.json)."""

    def __init__(self, default_path, override_path, devices_path):
        self.paths = [default_path, override_path, devices_path]
        self.stamp = None
        self.checked = 0
        self.profiles = []
        self.lock = threading.Lock()
        self.reload(force=True)

    def _mtimes(self):
        out = []
        for p in self.paths:
            try:
                out.append(os.path.getmtime(p))
            except OSError:
                out.append(None)
        return tuple(out)

    def reload(self, force=False):
        if not force and time.time() - self.checked < 10:
            return
        self.checked = time.time()
        st = self._mtimes()
        if not force and st == self.stamp:
            return
        self.stamp = st
        byid = {}
        for p in self.paths[:2]:
            try:
                with open(p, encoding='utf-8') as f:
                    for pr in json.load(f).get('profiles', []):
                        byid[pr['id']] = pr
            except (OSError, ValueError, KeyError) as e:
                if os.path.exists(p):
                    log(f'WARNING: cannot read device profiles from {p}: {e}')
        try:
            with open(self.paths[2], encoding='utf-8') as f:
                devices = json.load(f)
        except (OSError, ValueError):
            devices = {}
        compiled = []
        for pid, pr in byid.items():
            try:
                m = pr.get('match', {})
                dv = devices.get(pid, {}) if isinstance(devices.get(pid, {}), dict) else {'peers': devices.get(pid)}
                nets = []
                for x in (dv.get('peers') or []):
                    try:
                        nets.append(ipaddress.ip_network(str(x), strict=False))
                    except ValueError:
                        log(f'WARNING: devices.json {pid}: "{x}" is not an IP address or network')
                compiled.append({
                    'id': pid, 'vendor': pr.get('vendor', pid), 'asset_type': pr.get('asset_type', ''),
                    'host': re.compile(m['host'], re.I) if m.get('host') else None,
                    'app': re.compile(m['app'], re.I) if m.get('app') else None,
                    'message': re.compile(m['message'], re.I) if m.get('message') else None,
                    'oids': [o.strip('.') for o in (m.get('snmp_oid_prefix') or []) + (dv.get('snmp_oid_prefix') or []) if o and '<' not in o],
                    'nets': nets, 'names': dv.get('names') or {},
                    'products': [(re.compile(k, re.I), v) for k, v in (pr.get('products') or {}).items()],
                    'rules': [dict(r, rx=re.compile(r['pattern'], re.I)) for r in pr.get('rules', [])],
                })
            except (re.error, KeyError) as e:
                log(f'WARNING: device profile {pid} skipped: {e}')
        with self.lock:
            self.profiles = compiled
        log(f'device profiles loaded: {", ".join(p["id"] + (f" ({len(p["nets"])} sender networks)" if p["nets"] else "") for p in compiled) or "none"}')

    def identify(self, host, app, msg, peer, oid):
        ip = None
        if peer:
            try:
                ip = ipaddress.ip_address(peer)
            except ValueError:
                ip = None
        with self.lock:
            profiles = list(self.profiles)
        for p in profiles:  # 1) sender address - the most reliable
            if ip is not None and any(ip in n for n in p['nets']):
                return p
        for p in profiles:  # 2) SNMP enterprise OID, hostname, program, message wording
            if oid and any(oid == o or oid.startswith(o + '.') for o in p['oids']):
                return p
            if (p['host'] and host and p['host'].search(host)) or (p['app'] and app and p['app'].search(app)) or (p['message'] and msg and p['message'].search(msg)):
                return p
        return None


PROFILES = None  # set by SOC.__init__


def normalise(obj, source):
    """Turn a dict (JSON line or parsed syslog) into an event row, or raise ValueError."""
    msg = obj.get('message', obj.get('msg', obj.get('title')))
    if not isinstance(msg, str) or not msg.strip():
        raise ValueError('a "message" is required')
    ts = obj.get('timestamp', obj.get('time', obj.get('@timestamp')))
    if ts is None:
        t = now_ms()
    elif isinstance(ts, (int, float)):
        t = int(ts * 1000 if ts < 1e12 else ts)
    else:
        try:
            t = int(dt.datetime.fromisoformat(str(ts).replace('Z', '+00:00')).timestamp() * 1000)
        except ValueError:
            raise ValueError('timestamp is not ISO 8601 or epoch')
    sev = SEV_WORDS.get(str(obj.get('severity', obj.get('level', ''))).lower())
    typ = obj.get('type') if obj.get('type') in TYPES else None
    outcome = obj.get('outcome')
    app = obj.get('app') or obj.get('program') or ''
    ctx = (app + ': ' if app else '') + msg  # classify with the program name, e.g. "sudo: ... COMMAND="
    vendor = product = asset_type = raw = None
    groups = {}
    prof = PROFILES.identify(obj.get('host') or '', app, msg, obj.get('_peer'), obj.get('_oid')) if PROFILES else None
    if prof:
        vendor, asset_type = prof['vendor'], prof['asset_type']
        names = prof['names']
        if obj.get('_peer') in names:
            obj['host'] = names[obj['_peer']]
        key = ' '.join(str(x) for x in (obj.get('host'), app, msg) if x)
        product = next((v for rx, v in prof['products'] if rx.search(key)), None)
        hit = next((r for r in prof['rules'] if r['rx'].search(ctx)), None)
        if hit:
            typ = typ or (hit.get('type') if hit.get('type') in TYPES else None)
            outcome = outcome or hit.get('outcome')
            if hit.get('severity') in SEV_RANK and (sev is None or SEV_RANK[hit['severity']] > SEV_RANK.get(sev, 0)):
                sev = hit['severity']  # the vendor mapping knows better than a generic syslog priority
            groups = {k: v for k, v in hit['rx'].search(ctx).groupdict().items() if v}
        elif not outcome:
            raw = (obj.get('_raw') or ctx)[:2000]  # unrecognised: keep the raw text so the mapping can be tuned
    for rx, ctype, cout, csev in ([] if (prof and outcome) else CLASSIFIERS):
        if rx.search(ctx):
            typ = typ or ctype
            outcome = outcome or cout
            if sev is None:
                sev = csev
            break
    src = obj.get('src_ip') or obj.get('src') or obj.get('source_ip') or groups.get('src_ip') or groups.get('peer')
    if not src:
        m = re.search(r'(?:from|SRC=|src=|rhost=|client )\s*' + RX_IP, msg)
        src = m.group(1) if m else None
    user = obj.get('user') or obj.get('username') or groups.get('user')
    if not user:
        m = re.search(r'sudo:\s+([A-Za-z0-9._@-]{1,64}) :', ctx)
        user = m.group(1) if m else None
    if not user:
        m = re.search(r'(?:for (?:invalid user |user )?|user[= ])([A-Za-z0-9._@\\-]{1,64})', msg)
        user = m.group(1) if m else None
    try:
        count = max(1, min(1000000, int(obj.get('count', 1))))
    except (TypeError, ValueError):
        count = 1
    # devices with a wrong clock or no time zone (RFC 3164 has none) must not create events "in the future"
    if t > now_ms() + 600000:
        t = now_ms()
    return {'t': t, 'asset': _clip(obj.get('asset') or obj.get('host') or obj.get('hostname') or 'unknown', 120),
            'severity': sev or 'info', 'type': typ or 'traffic', 'message': msg.strip()[:1000],
            'city': _clip(obj.get('city') or obj.get('site') or '', 80), 'origin': _clip(obj.get('origin') or '', 80),
            'count': count, 'src_ip': _clip(src, 64), 'user': _clip(user, 64), 'outcome': _clip(outcome, 32),
            'source': _clip(source, 64), 'app': _clip(obj.get('app') or obj.get('program') or '', 64),
            'vendor': _clip(vendor or obj.get('vendor'), 40), 'product': _clip(product or obj.get('product') or asset_type, 60), 'raw': raw}


def parse_line(line, source, default_host='', peer=None):
    """Parse one syslog or JSON line into an event dict. `peer` is the sending device's IP (syslog / SNMP)."""
    line = line.strip().lstrip('\ufeff')
    if not line:
        raise ValueError('empty')
    if line.startswith('{'):
        o = json.loads(line)
        if isinstance(o, dict):
            o['_peer'], o['_raw'] = peer, line
        return normalise(o, source)
    obj = {}
    m = RX_5424.match(line)
    if m:
        pri, ts, host, app, _pid, _mid, msg = m.groups()
        obj = {'timestamp': None if ts == '-' else ts, 'host': host if host != '-' else default_host, 'app': app, 'message': msg}
    else:
        m = RX_3164.match(line)
        if m:
            pri, ts, host, app, msg = m.groups()
            year = dt.datetime.now().year
            try:
                t = dt.datetime.strptime(f'{year} {ts}', '%Y %b %d %H:%M:%S')
                obj['timestamp'] = t.timestamp()
            except ValueError:
                pass
            obj.update({'host': host, 'app': app, 'message': msg})
        else:
            pri = None
            obj = {'host': default_host, 'message': re.sub(r'^<\d{1,3}>', '', line)}
    if pri:
        obj['severity'] = PRI_SEV[int(pri) % 8]
    obj['_peer'], obj['_raw'] = peer, line
    msg = obj.get('message', '')
    if msg.lstrip().startswith('{'):  # structured payload inside syslog
        try:
            inner = json.loads(msg)
            inner.setdefault('host', obj.get('host'))
            inner.setdefault('timestamp', obj.get('timestamp'))
            inner['_peer'], inner['_raw'] = peer, line
            return normalise(inner, source)
        except ValueError:
            pass
    if obj.get('severity') in ('low', 'info'):
        obj.pop('severity')  # let the classifiers decide for routine priorities
    return normalise(obj, source)


# ---------------------------------------------------------------- SNMP traps (v1 / v2c)
STD_TRAPS = {  # SNMPv2-MIB / IF-MIB standard notifications -> (name, type, outcome, severity)
    '1.3.6.1.6.3.1.1.5.1': ('coldStart', 'health', 'restart', 'medium'),
    '1.3.6.1.6.3.1.1.5.2': ('warmStart', 'health', 'restart', 'medium'),
    '1.3.6.1.6.3.1.1.5.3': ('linkDown', 'health', 'link-down', 'high'),
    '1.3.6.1.6.3.1.1.5.4': ('linkUp', 'health', 'link-up', 'info'),
    '1.3.6.1.6.3.1.1.5.5': ('authenticationFailure', 'auth', 'failure', 'medium'),
}
V1_GENERIC = ['1.3.6.1.6.3.1.1.5.1', '1.3.6.1.6.3.1.1.5.2', '1.3.6.1.6.3.1.1.5.3', '1.3.6.1.6.3.1.1.5.4', '1.3.6.1.6.3.1.1.5.5', '1.3.6.1.6.3.1.1.5.6']


def _ber(buf, i):
    """Read one BER TLV at offset i -> (tag, value_bytes, next_offset)."""
    tag = buf[i]; i += 1
    ln = buf[i]; i += 1
    if ln & 0x80:
        n = ln & 0x7f
        if n == 0 or n > 4:
            raise ValueError('bad BER length')
        ln = int.from_bytes(buf[i:i + n], 'big'); i += n
    if i + ln > len(buf):
        raise ValueError('truncated SNMP packet')
    return tag, buf[i:i + ln], i + ln


def _seq(b):
    out, i = [], 0
    while i < len(b):
        t, v, i = _ber(b, i)
        out.append((t, v))
    return out


def _oid(b):
    if not b:
        return ''
    parts = [str(b[0] // 40), str(b[0] % 40)]
    n = 0
    for x in b[1:]:
        n = (n << 7) | (x & 0x7f)
        if not x & 0x80:
            parts.append(str(n)); n = 0
    return '.'.join(parts)


def _val(t, v):
    if t in (0x02, 0x41, 0x42, 0x43, 0x46):
        return str(int.from_bytes(v, 'big', signed=(t == 0x02)))
    if t == 0x04:
        try:
            s = v.decode('utf-8')
            return s if s.isprintable() else v.hex()
        except UnicodeDecodeError:
            return v.hex()
    if t == 0x06:
        return _oid(v)
    if t == 0x40 and len(v) == 4:
        return '.'.join(str(x) for x in v)
    if t == 0x05:
        return ''
    return v.hex()


def parse_snmp(data, peer, communities=(), names=None):
    """Decode an SNMPv1 / v2c trap into an event. SNMPv3 (encrypted) is not supported - use v2c on a management network, or syslog."""
    t, body, _ = _ber(data, 0)
    if t != 0x30:
        raise ValueError('not an SNMP message')
    parts = _seq(body)
    version = int.from_bytes(parts[0][1], 'big')
    if version == 3:
        raise ValueError('SNMPv3 traps are not supported (use v2c or syslog)')
    community = parts[1][1].decode('latin-1')
    if communities and not any(hmac.compare_digest(community, c) for c in communities):
        raise ValueError('unknown SNMP community')
    ptag, pdu = parts[2]
    binds = []
    if ptag == 0xA4:  # SNMPv1 Trap-PDU
        f = _seq(pdu)
        enterprise = _oid(f[0][1]); agent = _val(f[1][0], f[1][1])
        generic = int.from_bytes(f[2][1], 'big'); specific = int.from_bytes(f[3][1], 'big')
        trap_oid = V1_GENERIC[generic] if generic < 6 else f'{enterprise}.0.{specific}'
        vb = f[5][1]
        peer = peer or agent
    elif ptag in (0xA7, 0xA6):  # SNMPv2-Trap / InformRequest
        f = _seq(pdu)
        vb, trap_oid, enterprise = f[3][1], '', ''
    else:
        raise ValueError('not a trap PDU')
    for vt, v in _seq(vb):
        kv = _seq(v)
        oid, val = _oid(kv[0][1]), _val(kv[1][0], kv[1][1])
        if oid == '1.3.6.1.6.3.1.1.4.1.0':
            trap_oid = val
        elif oid != '1.3.6.1.2.1.1.3.0':  # skip sysUpTime
            binds.append((oid, val))
    std = STD_TRAPS.get(trap_oid)
    name = std[0] if std else trap_oid
    text = '; '.join(f'{o}={v}' for o, v in binds[:12])
    obj = {'host': peer, 'app': 'snmp', 'message': f'SNMP trap {name}' + (f': {text}' if text else ''), '_peer': peer, '_oid': trap_oid or enterprise,
           '_snmp': True, '_raw': f'trap={trap_oid} enterprise={enterprise} community-ok varbinds: {text}'}
    if std:
        obj.update({'type': std[1], 'outcome': std[2], 'severity': std[3]})
    for o, v in binds:  # ifDescr / ifName give the interface in link traps
        if o.startswith('1.3.6.1.2.1.2.2.1.2.') or o.startswith('1.3.6.1.2.1.31.1.1.1.1.'):
            obj['message'] += f' (interface {v})'
            break
    return normalise(obj, 'snmp')


def make_snmp_server(soc, host, port):
    class H(socketserver.BaseRequestHandler):
        def handle(self):
            try:
                soc.ingest(parse_snmp(self.request[0], self.client_address[0], soc.cfg['snmp_communities']))
            except Exception as e:
                soc.stats['rejected'] += 1
                soc.stats['last_reject'] = f'snmp from {self.client_address[0]}: {e}'
    socketserver.ThreadingUDPServer.allow_reuse_address = True
    srv = socketserver.ThreadingUDPServer((host, port), H)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    log(f'SNMP traps (v1/v2c) listening on {host}:{port}/udp')
    return srv


# ---------------------------------------------------------------- detection rules
class Rules:
    def __init__(self, path, default_path):
        self.path, self.default_path = path, default_path
        self.lock = threading.Lock()
        self.windows = collections.defaultdict(collections.deque)
        self.rules = []
        self.load()

    def load(self):
        src = self.path if os.path.exists(self.path) else self.default_path
        try:
            with open(src, encoding='utf-8') as f:
                rules = json.load(f)['rules']
        except (OSError, ValueError, KeyError) as e:
            log(f'WARNING: cannot read rules from {src}: {e}')
            rules = []
        for r in rules:
            r.setdefault('enabled', True)
            r.setdefault('threshold', {'count': 1, 'window': 60, 'group_by': ['asset']})
            r['_rx'] = re.compile(r['match']['message'], re.I) if r.get('match', {}).get('message') else None
            r['_arx'] = re.compile(r['match']['asset'], re.I) if r.get('match', {}).get('asset') else None
        added = []
        if src == self.path and os.path.exists(self.default_path):
            try:
                with open(self.default_path, encoding='utf-8') as f:
                    have = {r['id']: r for r in rules}
                    for r in json.load(f)['rules']:
                        if r['id'] in have and 'fallback' in r and 'fallback' not in have[r['id']]:
                            have[r['id']]['fallback'] = r['fallback']; added.append(r['id'] + ' (fallback flag)')
                        if r['id'] not in have:
                            r.setdefault('enabled', True)
                            r.setdefault('threshold', {'count': 1, 'window': 60, 'group_by': ['asset']})
                            r['_rx'] = re.compile(r['match']['message'], re.I) if r.get('match', {}).get('message') else None
                            r['_arx'] = re.compile(r['match']['asset'], re.I) if r.get('match', {}).get('asset') else None
                            rules.append(r); added.append(r['id'])
            except (OSError, ValueError, KeyError):
                pass
        with self.lock:
            self.rules = rules
        if src != self.path or added:
            self.save()
            if added:
                log('new default rules added: ' + ', '.join(added))

    def save(self):
        clean = [{k: v for k, v in r.items() if not k.startswith('_')} for r in self.rules]
        tmp = self.path + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump({'rules': clean}, f, indent=2)
        os.replace(tmp, self.path)

    def public(self):
        return [{k: v for k, v in r.items() if not k.startswith('_')} for r in self.rules]

    @staticmethod
    def matches(r, e):
        m = r.get('match', {})
        if 'type' in m and e['type'] not in (m['type'] if isinstance(m['type'], list) else [m['type']]):
            return False
        if 'outcome' in m and e.get('outcome') != m['outcome']:
            return False
        if 'min_severity' in m and SEV_RANK.get(e['severity'], 0) < SEV_RANK.get(m['min_severity'], 0):
            return False
        if r.get('_rx') and not r['_rx'].search(e['message']):
            return False
        if r.get('_arx') and not r['_arx'].search(e['asset'] or ''):
            return False
        return True

    def evaluate(self, e):
        """Return a list of (rule, group_values, total) for every rule whose threshold this event crosses."""
        fired = []
        with self.lock:
            # 'fallback' rules (generic catch-alls such as critical-event) stay quiet when a specific rule covers the event
            specific = any(r.get('enabled') and not r.get('fallback') and r.get('match', {}).get('outcome') and self.matches(r, e) for r in self.rules)
            for r in self.rules:
                if not r.get('enabled') or (specific and r.get('fallback')) or not self.matches(r, e):
                    continue
                th = r['threshold']
                gb = th.get('group_by', [])
                gv = tuple((k, e.get(k) or '-') for k in gb)
                win = self.windows[(r['id'], gv)]
                win.append((e['t'], e['count']))
                lim = e['t'] - int(th.get('window', 60)) * 1000
                while win and win[0][0] < lim:
                    win.popleft()
                total = sum(c for _, c in win)
                if total >= int(th.get('count', 1)):
                    fired.append((r, dict(gv), total))
                    win.clear()
        return fired


def fmt_title(tpl, e, g):
    vals = dict(e)
    vals.update(g)
    try:
        return re.sub(r'\{(\w+)\}', lambda m: str(vals.get(m.group(1)) or '?'), tpl)[:200]
    except Exception:
        return tpl[:200]


# ---------------------------------------------------------------- the service
class SOC:
    def __init__(self, cfg):
        self.cfg = cfg
        self.store = Store(cfg['db'])
        self.rules = Rules(cfg['rules'], cfg['rules_default'])
        global PROFILES
        PROFILES = DeviceProfiles(cfg['profiles_default'], cfg['profiles'], cfg['devices'])
        self.roles = {}
        self.roles_mtime = 0
        self.notify_lock = threading.Lock()
        self.stats = {'received': 0, 'rejected': 0, 'started': now_ms()}
        here = os.path.dirname(os.path.abspath(__file__))
        sys.path[:0] = [here, os.path.join(here, '..', 'cloud')]  # installed side by side, or the repository layout
        try:
            import check  # sibling module: SMTP settings shared with the monitor
            self.check = check
        except Exception:
            self.check = None

    # ---- roles
    def role_of(self, user):
        p = self.cfg['roles_file']
        try:
            mt = os.path.getmtime(p)
            if mt != self.roles_mtime:
                with open(p, encoding='utf-8') as f:
                    data = json.load(f)
                self.roles = {k: v for k, v in data.items() if v in ROLES}
                self.roles_mtime = mt
        except (OSError, ValueError):
            pass
        return self.roles.get(user, self.cfg['default_role'])

    # ---- audit (append-only: database + JSON-lines file)
    def audit(self, user, role, action, target='', detail='', ip=''):
        t = now_ms()
        self.store.x('INSERT INTO audit (t,user,role,action,target,detail,ip) VALUES (?,?,?,?,?,?,?)', (t, user, role, action, str(target), str(detail)[:500], ip))
        p = self.cfg.get('audit_log')
        if p:
            try:
                with open(p, 'a', encoding='utf-8') as f:
                    f.write(json.dumps({'time': dt.datetime.fromtimestamp(t / 1000, dt.timezone.utc).isoformat(), 'app': 'nightwatch-soc', 'user': user,
                                        'role': role, 'action': action, 'target': str(target), 'detail': str(detail)[:500], 'ip': ip}) + '\n')
            except OSError:
                pass

    # ---- ingest
    def ingest(self, e):
        if PROFILES:
            PROFILES.reload()
        eid = self.store.x('INSERT INTO events (t,asset,severity,type,message,city,origin,count,src_ip,user,outcome,source,app,vendor,product,raw) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                           (e['t'], e['asset'], e['severity'], e['type'], e['message'], e['city'], e['origin'], e['count'], e['src_ip'], e['user'], e['outcome'], e['source'], e['app'],
                            e.get('vendor'), e.get('product'), e.get('raw')))
        self.stats['received'] += 1
        for rule, g, total in self.rules.evaluate(e):
            self.raise_alert(rule, e, g, total, eid)
        return eid

    def raise_alert(self, rule, e, g, total, eid, source='rules'):
        key = rule['id'] + '|' + '|'.join(f'{k}={v}' for k, v in sorted(g.items()))
        title = fmt_title(rule.get('title') or rule.get('name', rule['id']), e, g)
        sev = rule.get('severity', 'medium')
        asset = g.get('asset') or e.get('asset') or ''
        with self.store.lock:
            ex = self.store.q("SELECT * FROM alerts WHERE key=? AND status!='resolved' ORDER BY id DESC LIMIT 1", (key,))
            if ex:
                a = ex[0]
                self.store.x('UPDATE alerts SET last_seen=?, count=count+? WHERE id=?', (max(a['last_seen'], e['t']), total, a['id']))
                aid, new = a['id'], False
            else:
                detail = rule.get('description', '') + (f' ({total} matching events within {rule["threshold"].get("window", 60)} s)' if total > 1 else '')
                aid = self.store.x('INSERT INTO alerts (key,rule,title,severity,asset,detail,first_seen,last_seen,count,status,assignee,source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
                                   (key, rule['id'], title, sev, asset, detail.strip(), e['t'], e['t'], total, 'open', '', source))
                self.store.x('INSERT INTO timeline (alert_id,t,user,action,text) VALUES (?,?,?,?,?)', (aid, now_ms(), 'system', 'created', f'Rule "{rule.get("name", rule["id"])}" fired'))
                new = True
            if eid and self.store.q('SELECT COUNT(*) n FROM alert_events WHERE alert_id=?', (aid,))[0]['n'] < 50:
                self.store.x('INSERT INTO alert_events (alert_id,event_id) VALUES (?,?)', (aid, eid))
        if new:
            log(f'ALERT [{sev}] {title} ({asset})')
            self.notify(aid, sev, title, asset, rule)
        return aid

    def notify(self, aid, sev, title, asset, rule):
        p = env('ALERT_LOG')
        rec = {'time': dt.datetime.now(dt.timezone.utc).isoformat(), 'app': 'nightwatch-soc', 'kind': 'soc-alert', 'alert_id': aid,
               'severity': sev, 'title': title, 'asset': asset, 'rule': rule['id']}
        if p:
            try:
                with open(p, 'a', encoding='utf-8') as f:
                    f.write(json.dumps(rec) + '\n')
            except OSError:
                pass
        if env('ALERT_SYSLOG') == '1':
            try:
                import logging, logging.handlers
                lg = logging.getLogger('nightwatch-soc')
                if not lg.handlers:
                    h = logging.handlers.SysLogHandler(address='/dev/log', facility=logging.handlers.SysLogHandler.LOG_LOCAL0)
                    h.setFormatter(logging.Formatter('nightwatch-soc: %(message)s')); lg.addHandler(h); lg.setLevel(logging.INFO)
                lg.log(logging.CRITICAL if sev == 'critical' else logging.WARNING, json.dumps(rec))
            except Exception:
                pass
        if self.check and SEV_RANK.get(sev, 0) >= SEV_RANK.get(self.cfg['email_min'], 3):
            body = (f'ATM Nightwatch SOC alert #{aid}\n\nSeverity: {sev.upper()}\nAlert:    {title}\nAsset:    {asset}\nRule:     {rule.get("name", rule["id"])}\n\n'
                    f'{rule.get("description", "")}\n\nOpen the console: {env("DASHBOARD_URL", "https://" + socket.getfqdn() + "/")}#/alerts\n')
            threading.Thread(target=self.check.smtp_send, args=(f'[{sev.upper()}] ATM Nightwatch: {title}', body), daemon=True).start()

    # ---- monitor incidents -> shared alerts
    def sync_monitor(self):
        try:
            with open(self.cfg['status'], encoding='utf-8') as f:
                st = json.load(f)
        except (OSError, ValueError):
            return
        crit = {m['id']: m.get('criticality', 'high') for m in st.get('monitors', [])}
        for inc in st.get('incidents', []):
            key = f'monitor|{inc["id"]}|{inc["start"]}'
            ex = self.store.q('SELECT id,status FROM alerts WHERE key=?', (key,))
            if not ex:
                aid = self.store.x('INSERT INTO alerts (key,rule,title,severity,asset,detail,first_seen,last_seen,count,status,assignee,source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
                                   (key, 'monitor-down', 'Service unreachable: ' + inc['name'], crit.get(inc['id'], 'high'), inc['name'], inc.get('error') or '',
                                    inc['start'] * 1000, inc['start'] * 1000, 1, 'open', '', 'monitor'))
                self.store.x('INSERT INTO timeline (alert_id,t,user,action,text) VALUES (?,?,?,?,?)', (aid, now_ms(), 'system', 'created', 'Raised by the 24/7 monitor'))
                ex = [{'id': aid, 'status': 'open'}]
            if inc.get('end') and ex[0]['status'] != 'resolved':
                self.store.x("UPDATE alerts SET status='resolved', resolved_at=? WHERE id=?", (inc['end'] * 1000, ex[0]['id']))
                self.store.x('INSERT INTO timeline (alert_id,t,user,action,text) VALUES (?,?,?,?,?)', (ex[0]['id'], now_ms(), 'system', 'resolved', 'Service recovered (monitor)'))

    def housekeeping(self):
        cutoff = now_ms() - int(self.cfg['retention_days']) * 86400000
        with self.store.lock:
            self.store.x('DELETE FROM alert_events WHERE event_id IN (SELECT id FROM events WHERE t<?)', (cutoff,))
            self.store.x('DELETE FROM events WHERE t<?', (cutoff,))

    # ---- alert actions
    def alert_action(self, aid, user, role, body, ip):
        a = self.store.q('SELECT * FROM alerts WHERE id=?', (aid,))
        if not a:
            return 404, {'error': 'alert not found'}
        a, act, perms = a[0], body.get('action'), PERMS[role]
        text = str(body.get('text', '')).strip()[:2000]
        t = now_ms()
        if act == 'ack':
            if 'ack' not in perms: return 403, {'error': 'your role cannot acknowledge alerts'}
            if a['status'] != 'open': return 409, {'error': 'alert is not open'}
            self.store.x("UPDATE alerts SET status='ack', acked_at=?, assignee=CASE WHEN assignee='' THEN ? ELSE assignee END WHERE id=?", (t, user, aid))
        elif act == 'resolve':
            if 'resolve' not in perms: return 403, {'error': 'your role cannot resolve alerts'}
            if a['status'] == 'resolved': return 409, {'error': 'already resolved'}
            self.store.x("UPDATE alerts SET status='resolved', resolved_at=?, acked_at=COALESCE(acked_at, ?) WHERE id=?", (t, t, aid))
        elif act == 'reopen':
            if 'reopen' not in perms: return 403, {'error': 'only supervisors and admins can reopen alerts'}
            self.store.x("UPDATE alerts SET status='open', resolved_at=NULL WHERE id=?", (aid,))
        elif act == 'assign':
            who = str(body.get('assignee', '')).strip()[:64]
            if who != user and 'assign_any' not in perms: return 403, {'error': 'your role can only assign alerts to yourself'}
            if who == user and 'assign_self' not in perms: return 403, {'error': 'your role cannot take alerts'}
            self.store.x('UPDATE alerts SET assignee=? WHERE id=?', (who, aid))
            text = f'Assigned to {who or "nobody"}' + (f' - {text}' if text else '')
        elif act == 'severity':
            sev = body.get('severity')
            if 'severity' not in perms: return 403, {'error': 'only supervisors and admins can change severity'}
            if sev not in SEVS[1:]: return 400, {'error': 'invalid severity'}
            self.store.x('UPDATE alerts SET severity=? WHERE id=?', (sev, aid))
            text = f'Severity {a["severity"]} -> {sev}' + (f' - {text}' if text else '')
        elif act == 'comment':
            if 'comment' not in perms: return 403, {'error': 'your role cannot comment'}
            if not text: return 400, {'error': 'comment is empty'}
        else:
            return 400, {'error': 'unknown action'}
        self.store.x('INSERT INTO timeline (alert_id,t,user,action,text) VALUES (?,?,?,?,?)', (aid, t, user, act, text))
        self.audit(user, role, 'alert.' + act, f'alert #{aid}', text, ip)
        return 200, {'ok': True, 'alert': self.store.q('SELECT * FROM alerts WHERE id=?', (aid,))[0]}

    # ---- report
    def report(self, frm, to):
        S = self.store
        new = S.q('SELECT * FROM alerts WHERE first_seen>=? AND first_seen<?', (frm, to))
        resolved = S.q('SELECT * FROM alerts WHERE resolved_at>=? AND resolved_at<?', (frm, to))
        acked = S.q('SELECT * FROM alerts WHERE acked_at>=? AND acked_at<?', (frm, to))
        open_now = S.q("SELECT * FROM alerts WHERE status!='resolved' ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, first_seen")
        def avg(rows, col):
            v = [(r[col] - r['first_seen']) for r in rows if r[col] and r[col] >= r['first_seen']]
            return int(sum(v) / len(v)) if v else None
        def counter(rows, col, n=8):
            c = collections.Counter(r[col] or '-' for r in rows)
            return [{'name': k, 'count': v} for k, v in c.most_common(n)]
        ev = S.q('SELECT type, SUM(count) n FROM events WHERE t>=? AND t<? GROUP BY type', (frm, to))
        origins = S.q("SELECT origin name, SUM(count) count FROM events WHERE t>=? AND t<? AND type='blocked' AND origin!='' GROUP BY origin ORDER BY count DESC LIMIT 8", (frm, to))
        notes = S.q('SELECT * FROM handover WHERE t>=? AND t<? ORDER BY t', (frm, to))
        rules = {r['id']: r.get('name', r['id']) for r in self.rules.rules}
        top_rules = counter(new, 'rule')
        for r in top_rules:
            r['name'] = rules.get(r['name'], 'Monitor: service down' if r['name'] == 'monitor-down' else r['name'])
        return {'from': frm, 'to': to, 'generated': now_ms(),
                'alerts': {'new': len(new), 'resolved': len(resolved), 'acknowledged': len(acked), 'open_now': len(open_now),
                           'by_severity': {s: sum(1 for r in new if r['severity'] == s) for s in SEVS[1:]},
                           'mtta_ms': avg(acked, 'acked_at'), 'mttr_ms': avg(resolved, 'resolved_at')},
                'open': open_now[:50], 'top_rules': top_rules, 'top_assets': counter(new, 'asset'),
                'events': {r['type']: r['n'] for r in ev}, 'top_origins': origins, 'handover': notes}


# ---------------------------------------------------------------- collectors
def make_syslog_servers(soc, host, port):
    class UDP(socketserver.BaseRequestHandler):
        def handle(self):
            data = self.request[0].decode('utf-8', 'replace')
            for line in data.splitlines():
                accept(line, self.client_address[0])

    class TCP(socketserver.StreamRequestHandler):
        def handle(self):
            buf = b''
            while True:
                chunk = self.rfile.read1(65536) if hasattr(self.rfile, 'read1') else self.request.recv(65536)
                if not chunk:
                    break
                buf += chunk
                while buf:
                    m = re.match(rb'^(\d{1,6}) ', buf)  # RFC 6587 octet counting
                    if m and len(buf) >= m.end() + int(m.group(1)):
                        n = int(m.group(1)); accept(buf[m.end():m.end() + n].decode('utf-8', 'replace'), self.client_address[0]); buf = buf[m.end() + n:]
                    elif b'\n' in buf:
                        line, buf = buf.split(b'\n', 1); accept(line.decode('utf-8', 'replace'), self.client_address[0])
                    else:
                        break
                if len(buf) > 1 << 20:
                    buf = b''

    def accept(line, peer):
        if not line.strip():
            return
        try:
            soc.ingest(parse_line(line, 'syslog', peer, peer))
        except Exception:
            soc.stats['rejected'] += 1

    socketserver.ThreadingUDPServer.allow_reuse_address = True
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    u = socketserver.ThreadingUDPServer((host, port), UDP)
    t = socketserver.ThreadingTCPServer((host, port), TCP)
    for s in (u, t):
        s.daemon_threads = True
        threading.Thread(target=s.serve_forever, daemon=True).start()
    log(f'syslog listening on {host}:{port} (udp+tcp)')
    return u, t


def tail_files(soc, paths):
    pos = {}
    while True:
        for p in paths:
            try:
                st = os.stat(p)
                ino, size = (st.st_ino, st.st_size)
                prev = pos.get(p)
                if prev is None:
                    pos[p] = (ino, size)  # start at end: only new lines
                    continue
                off = prev[1] if prev[0] == ino and size >= prev[1] else 0  # rotated / truncated -> from start
                if size > off:
                    with open(p, 'rb') as f:
                        f.seek(off)
                        data = f.read(4 << 20)
                    last_nl = data.rfind(b'\n')
                    if last_nl >= 0:
                        for line in data[:last_nl].decode('utf-8', 'replace').splitlines():
                            try:
                                soc.ingest(parse_line(line, 'file:' + os.path.basename(p)))
                            except Exception:
                                soc.stats['rejected'] += 1
                        off += last_nl + 1
                pos[p] = (ino, off)
            except OSError:
                pass
        time.sleep(2)


# ---------------------------------------------------------------- HTTP API
def make_handler(soc):
    cfg = soc.cfg

    class H(BaseHTTPRequestHandler):
        server_version = 'nightwatch-soc/' + VERSION
        sys_version = ''

        def log_message(self, fmt, *args):
            pass

        def send(self, code, obj):
            data = json.dumps(obj, separators=(',', ':')).encode()
            self.send_response(code)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def ip(self):
            return self.headers.get('X-Real-IP') or self.client_address[0]

        def body(self, limit=65536):
            n = int(self.headers.get('Content-Length') or 0)
            if n > limit:
                raise ValueError('request too large')
            return self.rfile.read(n) if n else b''

        def proxy_ok(self):
            sec = cfg['proxy_secret']
            return not sec or hmac.compare_digest(self.headers.get('X-Proxy-Secret', ''), sec)

        def who(self):
            """Authenticated user (set by nginx after login) and role, or None."""
            if not self.proxy_ok():
                return None, None
            u = (self.headers.get('X-Remote-User') or '').strip()
            if not u:
                return None, None
            r = soc.role_of(u)
            day = now_ms() // 86400000
            seen = soc.store.q('SELECT t FROM seen WHERE user=?', (u,))
            if not seen or seen[0]['t'] // 86400000 != day:
                soc.audit(u, r, 'session', '', 'first request of the day', self.ip())
            soc.store.x('INSERT INTO seen (user,t) VALUES (?,?) ON CONFLICT(user) DO UPDATE SET t=excluded.t', (u, now_ms()))
            return u, r

        def csrf_ok(self):
            if self.headers.get('X-Nightwatch') != '1':
                return False
            origin = self.headers.get('Origin')
            if origin:
                host = self.headers.get('X-Forwarded-Host') or self.headers.get('Host') or ''
                return urlsplit(origin).netloc == host
            return True

        def do_GET(self):
            u = urlsplit(self.path)
            qs = {k: v[0] for k, v in parse_qs(u.query).items()}
            path = u.path.rstrip('/')
            if path == '/api/health':
                return self.send(200, {'ok': True, 'version': VERSION})
            user, role = self.who()
            if not user:
                return self.send(401, {'error': 'not signed in'})
            S = soc.store
            if path == '/api/me':
                return self.send(200, {'user': user, 'role': role, 'perms': PERMS[role], 'version': VERSION,
                                       'collector': {'syslog': cfg['syslog'], 'snmp': cfg['snmp'], 'ingest': bool(cfg['tokens']), 'tail': cfg['tail'],
                                                     'received': soc.stats['received'], 'rejected': soc.stats['rejected'], 'started': soc.stats['started']}})
            if path == '/api/events':
                since = int(qs.get('since', now_ms() - 86400000)); until = int(qs.get('until', now_ms() + 60000))
                limit = max(1, min(int(qs.get('limit', 5000)), 10000))
                rows = S.q('SELECT * FROM events WHERE t>=? AND t<? ORDER BY t DESC LIMIT ?', (since, until, limit))
                total = S.q('SELECT COUNT(*) n FROM events WHERE t>=? AND t<?', (since, until))[0]['n']
                return self.send(200, {'events': rows, 'total': total, 'truncated': total > len(rows)})
            if path == '/api/alerts':
                since = int(qs.get('since', now_ms() - 30 * 86400000))
                rows = S.q("SELECT * FROM alerts WHERE status!='resolved' OR first_seen>=? OR resolved_at>=? ORDER BY first_seen DESC LIMIT 2000", (since, since))
                return self.send(200, {'alerts': rows})
            m = re.match(r'^/api/alerts/(\d+)$', path)
            if m:
                aid = int(m.group(1)); a = S.q('SELECT * FROM alerts WHERE id=?', (aid,))
                if not a:
                    return self.send(404, {'error': 'alert not found'})
                return self.send(200, {'alert': a[0], 'timeline': S.q('SELECT * FROM timeline WHERE alert_id=? ORDER BY t', (aid,)),
                                       'events': S.q('SELECT e.* FROM events e JOIN alert_events ae ON ae.event_id=e.id WHERE ae.alert_id=? ORDER BY e.t DESC LIMIT 50', (aid,))})
            if path == '/api/devices':
                since = now_ms() - 7 * 86400000
                rows = S.q("SELECT asset, vendor, product, source, COUNT(*) events, MAX(t) last, SUM(CASE WHEN raw IS NOT NULL THEN 1 ELSE 0 END) unmapped "
                           "FROM events WHERE t>=? AND vendor IS NOT NULL GROUP BY asset, vendor, product, source ORDER BY last DESC LIMIT 500", (since,))
                unm = S.q('SELECT id, t, asset, vendor, source, raw FROM events WHERE raw IS NOT NULL ORDER BY t DESC LIMIT ?', (max(1, min(int(qs.get('unmapped', 50)), 500)),))
                profs = [{'id': p['id'], 'vendor': p['vendor'], 'networks': [str(n) for n in p['nets']], 'rules': len(p['rules'])} for p in (PROFILES.profiles if PROFILES else [])]
                return self.send(200, {'devices': rows, 'unmapped': unm, 'profiles': profs,
                                       'snmp': cfg['snmp'], 'last_reject': soc.stats.get('last_reject')})
            if path == '/api/rules':
                hits = {r['rule']: r for r in S.q('SELECT rule, COUNT(*) n, MAX(first_seen) last FROM alerts WHERE first_seen>=? GROUP BY rule', (now_ms() - 7 * 86400000,))}
                rules = soc.rules.public()
                for r in rules:
                    h = hits.get(r['id'], {}); r['alerts_7d'] = h.get('n', 0); r['last_alert'] = h.get('last')
                return self.send(200, {'rules': rules, 'editable': 'rules' in PERMS[role]})
            if path == '/api/users':
                soc.role_of(user)
                seen = {r['user']: r['t'] for r in S.q('SELECT * FROM seen')}
                users = sorted(set(soc.roles) | set(seen))
                return self.send(200, {'users': [{'user': x, 'role': soc.role_of(x), 'last_seen': seen.get(x)} for x in users]})
            if path == '/api/audit':
                if 'audit' not in PERMS[role]:
                    return self.send(403, {'error': 'only supervisors and admins can view the audit trail'})
                lim = max(1, min(int(qs.get('limit', 500)), 5000))
                return self.send(200, {'audit': S.q('SELECT * FROM audit ORDER BY id DESC LIMIT ?', (lim,))})
            if path == '/api/report':
                to = int(qs.get('to', now_ms())); frm = int(qs.get('from', to - 12 * 3600000))
                soc.audit(user, role, 'report.view', '', f'{frm}-{to}', self.ip())
                return self.send(200, soc.report(frm, to))
            return self.send(404, {'error': 'not found'})

        def do_POST(self):
            path = urlsplit(self.path).path.rstrip('/')
            if path == '/api/ingest':  # agents / scripts: bearer token, JSON lines or syslog lines
                if not self.proxy_ok():
                    return self.send(403, {'error': 'forbidden'})
                tok = (self.headers.get('Authorization') or '').replace('Bearer ', '', 1).strip()
                if not tok or not any(hmac.compare_digest(tok, t) for t in cfg['tokens']):
                    return self.send(401, {'error': 'invalid ingest token'})
                try:
                    data = self.body(4 << 20).decode('utf-8', 'replace')
                except ValueError as e:
                    return self.send(413, {'error': str(e)})
                ok = bad = 0; errors = []
                for i, line in enumerate(data.splitlines()):
                    if not line.strip():
                        continue
                    try:
                        soc.ingest(parse_line(line, 'ingest', self.ip())); ok += 1
                    except Exception as e:
                        bad += 1; soc.stats['rejected'] += 1
                        if len(errors) < 10: errors.append(f'line {i + 1}: {e}')
                return self.send(200, {'accepted': ok, 'rejected': bad, 'errors': errors})
            user, role = self.who()
            if not user:
                return self.send(401, {'error': 'not signed in'})
            if not self.csrf_ok():
                return self.send(403, {'error': 'missing or cross-site request header'})
            try:
                body = json.loads(self.body() or b'{}')
                if not isinstance(body, dict): raise ValueError('expected a JSON object')
            except ValueError as e:
                return self.send(400, {'error': str(e)})
            m = re.match(r'^/api/alerts/(\d+)/action$', path)
            if m:
                code, res = soc.alert_action(int(m.group(1)), user, role, body, self.ip())
                return self.send(code, res)
            m = re.match(r'^/api/rules/([\w.-]+)$', path)
            if m:
                if 'rules' not in PERMS[role]:
                    return self.send(403, {'error': 'only admins can change detection rules'})
                rid = m.group(1)
                with soc.rules.lock:
                    r = next((x for x in soc.rules.rules if x['id'] == rid), None)
                    if not r:
                        return self.send(404, {'error': 'rule not found'})
                    before = {'enabled': r['enabled'], 'severity': r.get('severity'), 'threshold': dict(r['threshold'])}
                    if 'enabled' in body: r['enabled'] = bool(body['enabled'])
                    if body.get('severity') in SEVS[1:]: r['severity'] = body['severity']
                    if 'count' in body: r['threshold']['count'] = max(1, min(100000, int(body['count'])))
                    if 'window' in body: r['threshold']['window'] = max(1, min(86400, int(body['window'])))
                    soc.rules.save()
                soc.audit(user, role, 'rule.update', rid, json.dumps({'before': before, 'after': {'enabled': r['enabled'], 'severity': r.get('severity'), 'threshold': r['threshold']}}), self.ip())
                return self.send(200, {'ok': True, 'rule': {k: v for k, v in r.items() if not k.startswith('_')}})
            if path == '/api/handover':
                if 'handover' not in PERMS[role]:
                    return self.send(403, {'error': 'your role cannot write handover notes'})
                text = str(body.get('text', '')).strip()[:5000]
                if not text:
                    return self.send(400, {'error': 'note is empty'})
                hid = soc.store.x('INSERT INTO handover (t,user,shift,text) VALUES (?,?,?,?)', (now_ms(), user, str(body.get('shift', ''))[:40], text))
                soc.audit(user, role, 'handover.add', f'note #{hid}', text[:120], self.ip())
                return self.send(200, {'ok': True, 'id': hid})
            return self.send(404, {'error': 'not found'})

    return H


def config_from_env():
    listen = env('SOC_LISTEN', '127.0.0.1:8088')
    syslog = env('SOC_SYSLOG', '0.0.0.0:5514')
    return {
        'db': env('SOC_DB', '/var/lib/sentinel/soc.db'), 'listen': listen, 'syslog': syslog,
        'roles_file': env('SOC_ROLES', '/etc/sentinel/roles.json'), 'default_role': env('SOC_DEFAULT_ROLE', 'viewer') if env('SOC_DEFAULT_ROLE', 'viewer') in ROLES else 'viewer',
        'rules': env('SOC_RULES', '/var/lib/sentinel/rules.json'), 'rules_default': env('SOC_RULES_DEFAULT', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rules.default.json')),
        'tokens': [t.strip() for t in env('SOC_INGEST_TOKENS').split(',') if len(t.strip()) >= 16],
        'tail': [p.strip() for p in env('SOC_TAIL').split(',') if p.strip()],
        'snmp': env('SOC_SNMP', '0.0.0.0:1162'),
        'snmp_communities': [c.strip() for c in env('SOC_SNMP_COMMUNITIES').split(',') if c.strip()],
        'profiles': env('SOC_PROFILES', '/etc/sentinel/profiles.json'), 'devices': env('SOC_DEVICES', '/etc/sentinel/devices.json'),
        'profiles_default': env('SOC_PROFILES_DEFAULT', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'profiles.default.json')),
        'retention_days': int(env('SOC_RETENTION_DAYS', '30') or 30), 'status': env('SOC_STATUS', '/var/lib/sentinel/status.json'),
        'email_min': env('SOC_EMAIL_MIN', 'high') if env('SOC_EMAIL_MIN', 'high') in SEVS else 'high',
        'audit_log': env('SOC_AUDIT_LOG', '/var/log/sentinel/audit.jsonl'), 'proxy_secret': env('SOC_PROXY_SECRET'),
    }


def main():
    ap = argparse.ArgumentParser(description='ATM Nightwatch SOC service')
    ap.add_argument('--check-config', action='store_true', help='load rules and roles, print a summary and exit')
    a = ap.parse_args()
    cfg = config_from_env()
    soc = SOC(cfg)
    if a.check_config:
        soc.role_of('')
        print(json.dumps({'rules': [r['id'] for r in soc.rules.rules], 'roles': soc.roles,
                          'device_profiles': [{'id': p['id'], 'networks': [str(n) for n in p['nets']], 'oids': p['oids'], 'rules': len(p['rules'])} for p in PROFILES.profiles],
                          'snmp': cfg['snmp'], 'snmp_communities': len(cfg['snmp_communities']),
                          'listen': cfg['listen'], 'syslog': cfg['syslog'], 'ingest_tokens': len(cfg['tokens']), 'tail': cfg['tail']}, indent=2))
        return
    if cfg['syslog']:
        h, _, p = cfg['syslog'].rpartition(':')
        make_syslog_servers(soc, h or '0.0.0.0', int(p))
    if cfg['snmp']:
        h, _, p = cfg['snmp'].rpartition(':')
        make_snmp_server(soc, h or '0.0.0.0', int(p))
    if cfg['tail']:
        threading.Thread(target=tail_files, args=(soc, cfg['tail']), daemon=True).start()
        log('tailing ' + ', '.join(cfg['tail']))

    def background():
        n = 0
        while True:
            try:
                soc.sync_monitor()
                if n % 120 == 0:
                    soc.housekeeping()
            except Exception as e:
                log(f'background error: {e!r}')
            n += 1
            time.sleep(30)
    threading.Thread(target=background, daemon=True).start()
    h, _, p = cfg['listen'].rpartition(':')
    srv = ThreadingHTTPServer((h or '127.0.0.1', int(p)), make_handler(soc))
    srv.daemon_threads = True
    log(f'ATM Nightwatch SOC service {VERSION} on http://{cfg["listen"]} ({len(soc.rules.rules)} rules, db {cfg["db"]})')
    srv.serve_forever()


if __name__ == '__main__':
    main()
