#!/usr/bin/env python3
"""Sentinel 24/7 monitor. Python standard library only (works on air-gapped servers).

Two ways to run it:
  * GitHub Actions (.github/workflows/sentinel-monitor.yml) runs it once every 5 minutes.
  * Self-hosted: the sentinel-monitor systemd service (or Docker) runs it with --loop.

Checks every target in monitors.json (HTTP/HTTPS URLs or raw TCP host:port), compares with the previous
state, writes status.json (read by the Sentinel web app) and emails alerts over SMTP.

Settings come from environment variables (GitHub secrets, or /etc/sentinel/sentinel.env):
  SMTP_SERVER     mail server (default smtp.gmail.com)
  SMTP_PORT       465 (implicit TLS), 587 (STARTTLS) or 25 (internal relay)
  SMTP_SECURITY   ssl | starttls | none  (default: derived from the port)
  SMTP_USERNAME / SMTP_PASSWORD   optional for an internal relay that does not need login
  ALERT_EMAIL_TO  comma-separated recipients; ALERT_EMAIL_FROM optional sender
  ALERT_LOG       optional path; every alert is appended as one JSON line (for SIEM ingestion)
  ALERT_SYSLOG    1 to also send alerts to the local syslog (facility LOCAL0)
  SSL_CERT_FILE   CA bundle to trust (e.g. your internal CA) for HTTPS checks and SMTP TLS
Without a configured mail server the script runs in dry-run mode and prints emails instead.
"""
import argparse, datetime as dt, json, logging, logging.handlers, os, re, smtplib, socket, ssl, sys, time
import urllib.error, urllib.request
from email.message import EmailMessage
from urllib.parse import urlsplit

HISTORY_KEEP = 288          # 24 h of 5-minute checks
HOURLY_KEEP = 336           # 14 days of hourly roll-ups: [hour_start, checks, failures, ms_sum, ms_count]
INCIDENTS_KEEP = 50
EVENTS_KEEP = 300
META_FIELDS = ('site', 'lat', 'lon', 'code', 'type', 'criticality', 'group', 'owner', 'description')
CRITICALITY = ('critical', 'high', 'medium', 'low')
UA = 'SentinelMonitor/1.0 (uptime check; +https://github.com)'


def now_ts():
    return int(time.time())


def iso(ts):
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')


def duration(sec):
    sec = int(sec)
    d, sec = divmod(sec, 86400); h, sec = divmod(sec, 3600); m = sec // 60
    return ' '.join(p for p in [f'{d}d' if d else '', f'{h}h' if h else '', f'{m}m'] if p) or '<1m'


def slug(text):
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')[:60] or 'monitor'


def reason(exc):
    if isinstance(exc, urllib.error.URLError):
        exc = exc.reason if not isinstance(exc.reason, str) else exc.reason
    if isinstance(exc, ssl.SSLCertVerificationError):
        return f'SSL certificate error: {exc.verify_message}'
    if isinstance(exc, ssl.SSLError):
        return f'SSL error: {exc.reason or exc}'
    if isinstance(exc, (socket.timeout, TimeoutError)):
        return 'timeout'
    if isinstance(exc, socket.gaierror):
        return 'DNS lookup failed'
    if isinstance(exc, ConnectionRefusedError):
        return 'connection refused'
    return str(exc) or exc.__class__.__name__


def expected_codes(m):
    exp = m.get('expect_status')
    if exp is None:
        return lambda c: 200 <= c < 400
    exp = exp if isinstance(exp, list) else [exp]
    return lambda c: c in exp


def http_check(m, d):
    url, timeout, keyword = m['url'], m.get('timeout', d['timeout']), m.get('keyword')
    req = urllib.request.Request(url, method=m.get('method', 'GET'),
                                 headers={'User-Agent': UA, 'Cache-Control': 'no-cache', 'Accept': '*/*'})
    t0 = time.monotonic()
    body = b''
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            code = r.status
            if keyword:
                body = r.read(2 * 1024 * 1024)
    except urllib.error.HTTPError as e:
        code = e.code
    except Exception as e:  # network, DNS, TLS, timeout
        return {'ok': False, 'code': None, 'ms': None, 'error': reason(e)}
    ms = round((time.monotonic() - t0) * 1000)
    if not expected_codes(m)(code):
        return {'ok': False, 'code': code, 'ms': ms, 'error': f'HTTP {code}'}
    if keyword and keyword.encode() not in body:
        return {'ok': False, 'code': code, 'ms': ms, 'error': f'keyword "{keyword}" not found on page'}
    return {'ok': True, 'code': code, 'ms': ms, 'error': None}


def tcp_check(m, d):
    target = m['tcp']
    host, _, port = target.rpartition(':')
    host = host.strip('[]')
    t0 = time.monotonic()
    try:
        with socket.create_connection((host, int(port)), timeout=m.get('timeout', d['timeout'])):
            pass
    except Exception as e:
        return {'ok': False, 'code': None, 'ms': None, 'error': reason(e)}
    return {'ok': True, 'code': None, 'ms': round((time.monotonic() - t0) * 1000), 'error': None}


def target_of(m):
    return m.get('url') or ('tcp://' + m['tcp'])


def cert_days_left(url, timeout=10):
    u = urlsplit(url)
    if u.scheme != 'https':
        return None
    ctx = ssl.create_default_context()
    try:
        with socket.create_connection((u.hostname, u.port or 443), timeout=timeout) as s:
            with ctx.wrap_socket(s, server_hostname=u.hostname) as ss:
                exp = ssl.cert_time_to_seconds(ss.getpeercert()['notAfter'])
        return int((exp - time.time()) // 86400)
    except Exception:
        return None  # a broken certificate already fails the HTTP check


def run(config, prev, now):
    d = {'timeout': 15, 'slow_ms': 3000, 'confirm_failures': 2, 'remind_hours': 6, 'cert_warn_days': 14}
    d.update(config.get('defaults', {}))
    prev_mons = {m['id']: m for m in prev.get('monitors', [])}
    incidents = prev.get('incidents', [])
    alerts = list(prev.get('pending_alerts', []))  # alerts whose email failed last time
    first_new = len(alerts)
    events = list(prev.get('events', []))
    extra = []  # events that are not emailed (start of monitoring, slow / normal response)
    out = []
    seen = set()
    for m in config.get('monitors', []):
        if m.get('enabled') is False:
            continue
        if not (m.get('url') or m.get('tcp')):
            print(f'::warning::monitor {m.get("name")!r} has neither "url" nor "tcp"; skipped')
            continue
        url = target_of(m)
        mid = m.get('id') or slug(m.get('name') or url)
        while mid in seen:
            mid += '-2'
        seen.add(mid)
        name = m.get('name') or urlsplit(url).hostname
        p = prev_mons.get(mid, {})
        r = tcp_check(m, d) if m.get('tcp') else http_check(m, d)
        crit = m.get('criticality') if m.get('criticality') in CRITICALITY else 'high'
        st = {
            'id': mid, 'name': name, 'url': url,
            'status': p.get('status', 'pending'), 'since': p.get('since', now),
            'fails': p.get('fails', 0), 'last_alert': p.get('last_alert', 0),
            'cert_days': p.get('cert_days'), 'cert_alerted': p.get('cert_alerted', 0),
            'code': r['code'], 'ms': r['ms'], 'error': r['error'], 'checked': now,
            'slow': bool(r['ok'] and r['ms'] is not None and r['ms'] > m.get('slow_ms', d['slow_ms'])),
            'history': (p.get('history', []) + [[now, 1 if r['ok'] else 0, r['ms']]])[-HISTORY_KEEP:],
        }
        for k in META_FIELDS:
            if k in m:
                st[k] = m[k]
        st['criticality'] = crit
        hb = now - now % 3600
        hourly = [list(h) for h in p.get('hourly', [])]
        if not hourly or hourly[-1][0] != hb:
            hourly.append([hb, 0, 0, 0, 0])
        cur = hourly[-1]
        cur[1] += 1
        cur[2] += 0 if r['ok'] else 1
        if r['ok'] and r['ms'] is not None:
            cur[3] += r['ms']; cur[4] += 1
        st['hourly'] = hourly[-HOURLY_KEEP:]
        base = {'t': now, 'id': mid, 'name': name, 'url': url, 'severity': crit}
        if r['ok'] and st['status'] == 'pending':
            extra.append(dict(base, kind='start', sev='info', title='Monitoring started',
                              msg=f'{name} is up ({r["ms"]} ms); monitoring started.'))
        if r['ok'] and st['status'] != 'down' and st['slow'] != bool(p.get('slow')) and st['status'] != 'pending':
            extra.append(dict(base, kind='slow' if st['slow'] else 'normal', sev='warning' if st['slow'] else 'ok',
                              title='Slow response' if st['slow'] else 'Response time normal',
                              msg=f'{name} responded in {r["ms"]} ms' + (' (slow)' if st['slow'] else ' (back to normal)') + '.'))
        confirm = m.get('confirm_failures', d['confirm_failures'])
        if r['ok']:
            if st['status'] == 'down':
                down_for = now - st['since']
                alerts.append({**base, 'kind': 'recovered',
                               'msg': f'{name} is back UP after {duration(down_for)} ({"HTTP " + str(r["code"]) + ", " if r["code"] else ""}{r["ms"]} ms).'})
                for inc in incidents:
                    if inc['id'] == mid and not inc.get('end'):
                        inc['end'] = now
                st['since'] = now
            elif st['status'] != 'up':
                st['since'] = now
            st['status'], st['fails'] = 'up', 0
        else:
            st['fails'] += 1
            if st['fails'] >= confirm and st['status'] != 'down':
                st['status'], st['since'], st['last_alert'] = 'down', now, now
                alerts.append({**base, 'kind': 'down',
                               'msg': f'{name} is DOWN: {r["error"]} (failed {st["fails"]} checks in a row).'})
                incidents.insert(0, {'id': mid, 'name': name, 'start': now, 'end': None, 'error': r['error']})
            elif st['status'] == 'down' and now - st['last_alert'] >= m.get('remind_hours', d['remind_hours']) * 3600:
                st['last_alert'] = now
                alerts.append({**base, 'kind': 'still-down',
                               'msg': f'{name} is STILL DOWN after {duration(now - st["since"])}: {r["error"]}.'})
        # certificate expiry: check about once an hour, warn at most once a week
        if r['ok'] and (st['cert_days'] is None or now - p.get('cert_checked', 0) >= 3600):
            st['cert_days'] = cert_days_left(url)
            st['cert_checked'] = now
        else:
            st['cert_checked'] = p.get('cert_checked', 0)
        warn_days = m.get('cert_warn_days', d['cert_warn_days'])
        if st['cert_days'] is not None and st['cert_days'] <= warn_days and now - st['cert_alerted'] >= 7 * 86400:
            st['cert_alerted'] = now
            alerts.append({**base, 'kind': 'cert', 'days': st['cert_days'],
                           'msg': f'SSL certificate for {name} expires in {st["cert_days"]} day(s).'})
        day = [h for h in st['history'] if h[0] >= now - 86400]
        st['uptime24'] = round(100 * sum(h[1] for h in day) / len(day), 2) if day else None
        out.append(st)
        print(f'{st["status"].upper():8} {name}: {r["error"] or "OK"} code={r["code"]} ms={r["ms"]} cert={st["cert_days"]}')
    titles = {'down': 'Service down', 'still-down': 'Still down', 'recovered': 'Service recovered', 'cert': 'Certificate expiring'}
    for a in alerts[first_new:]:
        sev = ('critical' if a.get('severity') in ('critical', 'high') else 'warning') if a['kind'] in ('down', 'still-down') \
            else 'ok' if a['kind'] == 'recovered' else 'warning'
        events.append(dict(a, sev=sev, title=titles.get(a['kind'], a['kind'])))
    events.extend(extra)
    events.sort(key=lambda e: e['t'])
    return out, incidents[:INCIDENTS_KEEP], alerts, events[-EVENTS_KEEP:]


def smtp_send(subject, body):
    """Send one plain-text email using the SMTP_* / ALERT_EMAIL_* settings. Returns True on success or dry-run."""
    to = [a.strip() for a in os.environ.get('ALERT_EMAIL_TO', '').split(',') if a.strip()]
    user, pw = os.environ.get('SMTP_USERNAME', ''), os.environ.get('SMTP_PASSWORD', '')
    explicit_server = os.environ.get('SMTP_SERVER', '')
    server = explicit_server or 'smtp.gmail.com'
    port = int(os.environ.get('SMTP_PORT') or 465)
    security = (os.environ.get('SMTP_SECURITY') or {465: 'ssl', 25: 'none'}.get(port, 'starttls')).lower()
    if not (to and (user or explicit_server)):
        print('[dry-run] mail server / recipients not set; email not sent.\nSubject:', subject, '\n' + body)
        return True
    msg = EmailMessage()
    msg['Subject'], msg['From'], msg['To'] = subject, os.environ.get('ALERT_EMAIL_FROM') or user or f'sentinel@{socket.getfqdn()}', ', '.join(to)
    msg.set_content(body)
    try:
        if security == 'ssl':
            s = smtplib.SMTP_SSL(server, port, context=ssl.create_default_context(), timeout=30)
        else:
            s = smtplib.SMTP(server, port, timeout=30)
        with s:
            if security == 'starttls':
                s.starttls(context=ssl.create_default_context())
            if user:
                s.login(user, pw)
            s.send_message(msg)
        print(f'Email sent to {len(to)} recipient(s): {subject}')
        return True
    except Exception as e:
        print(f'::error::Failed to send alert email via {server}:{port}: {e}')
        return False


def send_email(alerts, dashboard, test=False):
    icons = {'down': '🔴', 'still-down': '🔴', 'recovered': '🟢', 'cert': '🟠', 'test': '🧪'}
    if test:
        subject = '🧪 ATM Nightwatch test alert: email alerts are working'
    elif len(alerts) == 1:
        a = alerts[0]
        sev = f' [{a["severity"].upper()}]' if a.get('severity') and a['kind'] in ('down', 'still-down') else ''
        subject = f'{icons.get(a["kind"], "⚠️")} {"RECOVERED" if a["kind"] == "recovered" else "SSL" if a["kind"] == "cert" else "DOWN"}{sev}: {a["name"]}'
    else:
        downs = sum(a['kind'] in ('down', 'still-down') for a in alerts)
        subject = f'{"🔴" if downs else "🟢"} ATM Nightwatch: {len(alerts)} alerts ({downs} down)'
    lines = [f'{icons.get(a["kind"], "⚠️")} [{iso(a["t"])}] {a["msg"]}\n   {a["url"]}' for a in alerts]
    body = ('ATM Nightwatch 24/7 monitor\n\n' + '\n\n'.join(lines) +
            f'\n\nDashboard: {dashboard}\n\nYou receive this because your address is set as an alert recipient '
            'of the ATM Nightwatch monitor (ALERT_EMAIL_TO).\n')
    return smtp_send(subject, body)


_syslog = None


def source_info():
    gh = os.environ.get('GITHUB_ACTIONS') == 'true'
    to = os.environ.get('ALERT_EMAIL_TO', '').strip()
    return {
        'kind': 'github-actions' if gh else 'server',
        'host': 'GitHub Actions' if gh else socket.gethostname(),
        'email': bool(to and (os.environ.get('SMTP_USERNAME') or os.environ.get('SMTP_SERVER'))),
        'siem': bool(os.environ.get('ALERT_LOG') or os.environ.get('ALERT_SYSLOG') == '1'),
        'python': '.'.join(map(str, sys.version_info[:3])),
    }


def record_alerts(alerts):
    """Append alerts to ALERT_LOG (JSON lines) and/or syslog, for SIEM ingestion."""
    global _syslog
    path = os.environ.get('ALERT_LOG')
    if path:
        try:
            with open(path, 'a', encoding='utf-8') as f:
                for a in alerts:
                    f.write(json.dumps({'time': dt.datetime.fromtimestamp(a['t'], dt.timezone.utc).isoformat(),
                                        'app': 'sentinel', **a}) + '\n')
        except OSError as e:
            print(f'::warning::cannot write ALERT_LOG {path}: {e}')
    if os.environ.get('ALERT_SYSLOG') == '1':
        try:
            if _syslog is None:
                _syslog = logging.getLogger('sentinel')
                h = logging.handlers.SysLogHandler(address='/dev/log', facility=logging.handlers.SysLogHandler.LOG_LOCAL0)
                h.setFormatter(logging.Formatter('sentinel-monitor: %(message)s'))
                _syslog.addHandler(h); _syslog.setLevel(logging.INFO)
            for a in alerts:
                lvl = logging.CRITICAL if a['kind'] in ('down', 'still-down') else logging.WARNING if a['kind'] == 'cert' else logging.INFO
                _syslog.log(lvl, json.dumps(a))
        except OSError as e:
            print(f'::warning::syslog unavailable: {e}')


def default_dashboard():
    repo = os.environ.get('GITHUB_REPOSITORY', '')
    if '/' in repo:
        owner, name = repo.split('/', 1)
        base = f'https://{owner}.github.io/' if name.lower() == f'{owner.lower()}.github.io' else f'https://{owner}.github.io/{name}/'
        return base + 'sentinel/#/monitors'
    return f'https://{socket.getfqdn()}/#/monitors'  # self-hosted: set DASHBOARD_URL to the real name


def once(a, test_email=False):
    with open(a.config, encoding='utf-8') as f:
        config = json.load(f)
    try:
        with open(a.state or a.out, encoding='utf-8') as f:
            prev = json.load(f)
    except (OSError, ValueError):
        prev = {}
    if a.interval:
        config.setdefault('interval_min', max(1, round(a.interval / 60)))
    now = now_ts()
    monitors, incidents, alerts, events = run(config, prev, now)
    dashboard = os.environ.get('DASHBOARD_URL') or default_dashboard()
    ok = True
    record_alerts([x for x in alerts if x not in prev.get('pending_alerts', [])])
    if test_email:
        ok = send_email([{'t': now, 'kind': 'test', 'name': 'Test', 'url': dashboard,
                          'msg': 'This is a test. If you can read this, Sentinel email alerts are set up correctly.'}] + alerts,
                        dashboard, test=True)
    elif alerts:
        ok = send_email(alerts, dashboard)
    status = {
        'version': 1, 'generated': now, 'interval_min': config.get('interval_min', 5),
        'monitors': monitors, 'incidents': incidents,
        'pending_alerts': [] if ok else alerts[-20:],
        'email': 'ok' if ok else 'failed',
        'events': events,
        'source': source_info(),
    }
    os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
    tmp = a.out + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(status, f, separators=(',', ':'))
    os.replace(tmp, a.out)  # atomic: the web server never serves a half-written file
    return ok


def main():
    ap = argparse.ArgumentParser(description='Sentinel 24/7 monitor')
    ap.add_argument('--config', default='sentinel/monitors.json', help='monitors.json')
    ap.add_argument('--state', default=None, help='previous status.json (default: --out)')
    ap.add_argument('--out', default='data/status.json', help='status.json to write')
    ap.add_argument('--test-email', action='store_true', help='send a test email on the first run')
    ap.add_argument('--loop', action='store_true', help='keep running (self-hosted service)')
    ap.add_argument('--interval', type=int, default=0, help='seconds between runs with --loop (default 300)')
    a = ap.parse_args()
    if not a.loop:
        sys.exit(0 if once(a, a.test_email) else 1)  # a failed run also makes GitHub notify the repository owner
    a.interval = a.interval or 300
    print(f'Sentinel monitor running every {a.interval}s; config {a.config}; status {a.out}', flush=True)
    test = a.test_email
    while True:
        started = time.monotonic()
        try:
            once(a, test)
            test = False
        except Exception as e:  # never let one bad run kill the service
            print(f'ERROR: run failed: {e!r}', flush=True)
        sys.stdout.flush()
        time.sleep(max(5, a.interval - (time.monotonic() - started)))


if __name__ == '__main__':
    main()
