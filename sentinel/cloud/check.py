#!/usr/bin/env python3
"""Sentinel 24/7 monitor, run every few minutes by GitHub Actions (.github/workflows/sentinel-monitor.yml).

Checks every site in sentinel/monitors.json, compares with the previous run's state, writes status.json
(read by the Sentinel web app) and emails alerts over SMTP. Python standard library only.

SMTP settings come from environment variables (repository secrets):
  SMTP_SERVER (default smtp.gmail.com), SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USERNAME, SMTP_PASSWORD,
  ALERT_EMAIL_TO (comma-separated), ALERT_EMAIL_FROM (optional, defaults to SMTP_USERNAME).
Without SMTP settings the script runs in dry-run mode and prints the emails instead.
"""
import argparse, datetime as dt, json, os, re, smtplib, socket, ssl, sys, time
import urllib.error, urllib.request
from email.message import EmailMessage
from urllib.parse import urlsplit

HISTORY_KEEP = 288          # 24 h of 5-minute checks
INCIDENTS_KEEP = 50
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
    out = []
    seen = set()
    for m in config.get('monitors', []):
        if m.get('enabled') is False:
            continue
        mid = m.get('id') or slug(m.get('name') or m['url'])
        while mid in seen:
            mid += '-2'
        seen.add(mid)
        name = m.get('name') or urlsplit(m['url']).hostname
        p = prev_mons.get(mid, {})
        r = http_check(m, d)
        st = {
            'id': mid, 'name': name, 'url': m['url'],
            'status': p.get('status', 'pending'), 'since': p.get('since', now),
            'fails': p.get('fails', 0), 'last_alert': p.get('last_alert', 0),
            'cert_days': p.get('cert_days'), 'cert_alerted': p.get('cert_alerted', 0),
            'code': r['code'], 'ms': r['ms'], 'error': r['error'], 'checked': now,
            'slow': bool(r['ok'] and r['ms'] is not None and r['ms'] > m.get('slow_ms', d['slow_ms'])),
            'history': (p.get('history', []) + [[now, 1 if r['ok'] else 0, r['ms']]])[-HISTORY_KEEP:],
        }
        confirm = m.get('confirm_failures', d['confirm_failures'])
        if r['ok']:
            if st['status'] == 'down':
                down_for = now - st['since']
                alerts.append({'t': now, 'kind': 'recovered', 'name': name, 'url': m['url'],
                               'msg': f'{name} is back UP after {duration(down_for)} (HTTP {r["code"]}, {r["ms"]} ms).'})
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
                alerts.append({'t': now, 'kind': 'down', 'name': name, 'url': m['url'],
                               'msg': f'{name} is DOWN: {r["error"]} (failed {st["fails"]} checks in a row).'})
                incidents.insert(0, {'id': mid, 'name': name, 'start': now, 'end': None, 'error': r['error']})
            elif st['status'] == 'down' and now - st['last_alert'] >= m.get('remind_hours', d['remind_hours']) * 3600:
                st['last_alert'] = now
                alerts.append({'t': now, 'kind': 'still-down', 'name': name, 'url': m['url'],
                               'msg': f'{name} is STILL DOWN after {duration(now - st["since"])}: {r["error"]}.'})
        # certificate expiry: check about once an hour, warn at most once a week
        if r['ok'] and (st['cert_days'] is None or now - p.get('cert_checked', 0) >= 3600):
            st['cert_days'] = cert_days_left(m['url'])
            st['cert_checked'] = now
        else:
            st['cert_checked'] = p.get('cert_checked', 0)
        warn_days = m.get('cert_warn_days', d['cert_warn_days'])
        if st['cert_days'] is not None and st['cert_days'] <= warn_days and now - st['cert_alerted'] >= 7 * 86400:
            st['cert_alerted'] = now
            alerts.append({'t': now, 'kind': 'cert', 'name': name, 'url': m['url'],
                           'msg': f'SSL certificate for {name} expires in {st["cert_days"]} day(s).'})
        day = [h for h in st['history'] if h[0] >= now - 86400]
        st['uptime24'] = round(100 * sum(h[1] for h in day) / len(day), 2) if day else None
        out.append(st)
        print(f'{st["status"].upper():8} {name}: {r["error"] or "OK"} code={r["code"]} ms={r["ms"]} cert={st["cert_days"]}')
    return out, incidents[:INCIDENTS_KEEP], alerts


def send_email(alerts, dashboard, test=False):
    to = [a.strip() for a in os.environ.get('ALERT_EMAIL_TO', '').split(',') if a.strip()]
    user, pw = os.environ.get('SMTP_USERNAME', ''), os.environ.get('SMTP_PASSWORD', '')
    server = os.environ.get('SMTP_SERVER') or 'smtp.gmail.com'
    port = int(os.environ.get('SMTP_PORT') or 465)
    icons = {'down': '🔴', 'still-down': '🔴', 'recovered': '🟢', 'cert': '🟠', 'test': '🧪'}
    if test:
        subject = '🧪 Sentinel test alert: email alerts are working'
    elif len(alerts) == 1:
        a = alerts[0]
        subject = f'{icons.get(a["kind"], "⚠️")} {"RECOVERED" if a["kind"] == "recovered" else "SSL" if a["kind"] == "cert" else "DOWN"}: {a["name"]}'
    else:
        downs = sum(a['kind'] in ('down', 'still-down') for a in alerts)
        subject = f'{"🔴" if downs else "🟢"} Sentinel: {len(alerts)} alerts ({downs} down)'
    lines = [f'{icons.get(a["kind"], "⚠️")} [{iso(a["t"])}] {a["msg"]}\n   {a["url"]}' for a in alerts]
    body = ('Sentinel 24/7 monitor\n\n' + '\n\n'.join(lines) +
            f'\n\nDashboard: {dashboard}\n\nYou receive this because your address is set in the ALERT_EMAIL_TO '
            'secret of the repository running the Sentinel monitor workflow.\n')
    if not (to and user and pw):
        print('[dry-run] SMTP secrets not set; email not sent.\nSubject:', subject, '\n' + body)
        return True
    msg = EmailMessage()
    msg['Subject'], msg['From'], msg['To'] = subject, os.environ.get('ALERT_EMAIL_FROM') or user, ', '.join(to)
    msg.set_content(body)
    try:
        if port == 465:
            with smtplib.SMTP_SSL(server, port, context=ssl.create_default_context(), timeout=30) as s:
                s.login(user, pw); s.send_message(msg)
        else:
            with smtplib.SMTP(server, port, timeout=30) as s:
                s.starttls(context=ssl.create_default_context()); s.login(user, pw); s.send_message(msg)
        print(f'Email sent to {len(to)} recipient(s): {subject}')
        return True
    except Exception as e:
        print(f'::error::Failed to send alert email via {server}:{port}: {e}')
        return False


def default_dashboard():
    repo = os.environ.get('GITHUB_REPOSITORY', '')
    if '/' in repo:
        owner, name = repo.split('/', 1)
        base = f'https://{owner}.github.io/' if name.lower() == f'{owner.lower()}.github.io' else f'https://{owner}.github.io/{name}/'
        return base + 'sentinel/#/monitors'
    return '(Sentinel app)'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--config', default='sentinel/monitors.json')
    ap.add_argument('--state', default='prev.json')
    ap.add_argument('--out', default='data/status.json')
    ap.add_argument('--test-email', action='store_true')
    a = ap.parse_args()
    with open(a.config, encoding='utf-8') as f:
        config = json.load(f)
    try:
        with open(a.state, encoding='utf-8') as f:
            prev = json.load(f)
    except (OSError, ValueError):
        prev = {}
    now = now_ts()
    monitors, incidents, alerts = run(config, prev, now)
    dashboard = os.environ.get('DASHBOARD_URL') or default_dashboard()
    ok = True
    if a.test_email:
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
    }
    os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(status, f, separators=(',', ':'))
    if not ok:
        sys.exit(1)  # a failed workflow run also makes GitHub notify the repository owner


if __name__ == '__main__':
    main()
