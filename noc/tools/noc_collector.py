#!/usr/bin/env python3
"""NOC collector: polls routers, edge devices and DWDM/CWDM nodes over SNMP and writes feed.json
for the NOC Transport Monitor web app.

* Traffic: IF-MIB 64-bit counters (ifHCInOctets / ifHCOutOctets) -> bits per second
* Status:  ifOperStatus, ifHighSpeed, ifName, ifAlias, ifInErrors (rate)
* Health:  HOST-RESOURCES-MIB hrProcessorLoad (average) when the device supports it
* Optics:  vendor specific, so each device can name an `optics_cmd` that prints a JSON list of
           channels (see README). Use it to call NETCONF/gNMI/TL1 scripts for DWDM/CWDM gear.

Needs the net-snmp command-line tools (Debian/Ubuntu: apt install snmp). Standard library only.

  python3 noc_collector.py --config devices.json --out feed.json --interval 30
  python3 noc_collector.py --config devices.json --serve 8088     # also serves the web app + /feed.json
"""
import argparse, json, os, shlex, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

OID = {
    'ifName': '1.3.6.1.2.1.31.1.1.1.1', 'ifAlias': '1.3.6.1.2.1.31.1.1.1.18', 'ifHighSpeed': '1.3.6.1.2.1.31.1.1.1.15',
    'ifHCIn': '1.3.6.1.2.1.31.1.1.1.6', 'ifHCOut': '1.3.6.1.2.1.31.1.1.1.10', 'ifOper': '1.3.6.1.2.1.2.2.1.8',
    'ifInErr': '1.3.6.1.2.1.2.2.1.14', 'ifOutErr': '1.3.6.1.2.1.2.2.1.20', 'hrCpu': '1.3.6.1.2.1.25.3.3.1.2',
}
OPER = {'1': 'up', '2': 'down', '3': 'testing', '5': 'dormant', '6': 'notPresent', '7': 'lowerLayerDown'}
STATE = {}  # device -> {ifindex: (t, in, out, inErr, outErr)}


def walk(dev, oid, timeout):
    args = dev.get('snmp_args') or ['-v2c', '-c', dev.get('community', 'public')]
    if isinstance(args, str):
        args = shlex.split(args)
    cmd = ['snmpbulkwalk', '-On', '-Oq', '-Ot', '-Oe', '-t', str(timeout), '-r', '1'] + args + [dev['host'], oid]
    out = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout * 4 + 10)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.strip() or 'snmpbulkwalk failed')
    res = {}
    for line in out.stdout.splitlines():
        if ' ' not in line or 'No Such' in line:
            continue
        k, v = line.split(' ', 1)
        res[k.rsplit('.', 1)[-1]] = v.strip().strip('"')
    return res


def poll(dev, timeout):
    now = time.time()
    rec = {k: dev.get(k) for k in ('name', 'type', 'site', 'ip', 'vendor', 'model')}
    rec['ip'] = rec['ip'] or dev.get('host')
    try:
        names = walk(dev, OID['ifName'], timeout)
    except Exception as e:  # unreachable
        rec['reachable'] = False
        rec['error'] = str(e)[:200]
        return rec
    rec['reachable'] = True
    data = {k: {} for k in OID}
    for k in ('ifAlias', 'ifHighSpeed', 'ifHCIn', 'ifHCOut', 'ifOper', 'ifInErr', 'ifOutErr', 'hrCpu'):
        try:
            data[k] = walk(dev, OID[k], timeout)
        except Exception:
            pass
    loads = [float(v) for v in data['hrCpu'].values() if v.replace('.', '').isdigit()]
    if loads:
        rec['cpu'] = round(sum(loads) / len(loads), 1)
    include = dev.get('interfaces')  # optional allow-list of interface names
    prev = STATE.get(dev['name'], {})
    cur, ifs = {}, []
    for idx, name in names.items():
        if include and name not in include:
            continue
        try:
            i, o = int(data['ifHCIn'][idx]), int(data['ifHCOut'][idx])
        except (KeyError, ValueError):
            continue
        ie, oe = int(data['ifInErr'].get(idx, 0) or 0), int(data['ifOutErr'].get(idx, 0) or 0)
        cur[idx] = (now, i, o, ie, oe)
        f = {'name': name, 'desc': data['ifAlias'].get(idx, ''), 'oper': OPER.get(data['ifOper'].get(idx, ''), 'unknown'),
             'speed': int(data['ifHighSpeed'].get(idx, 0) or 0) * 1_000_000}
        p = prev.get(idx)
        if p and now > p[0]:
            dt = now - p[0]
            di, do = (i - p[1]) % 2**64, (o - p[2]) % 2**64  # handles counter wrap
            f['in_bps'], f['out_bps'] = round(di * 8 / dt), round(do * 8 / dt)
            f['in_errors'], f['out_errors'] = round(max(0, ie - p[3]) / dt, 2), round(max(0, oe - p[4]) / dt, 2)
        peer = (dev.get('peers') or {}).get(name)
        if peer:
            f['peer'] = peer
        role = (dev.get('roles') or {}).get(name)
        if role:
            f['role'] = role
        ifs.append(f)
    STATE[dev['name']] = cur
    rec['interfaces'] = ifs
    if dev.get('optics_cmd'):
        try:
            out = subprocess.run(dev['optics_cmd'], shell=True, capture_output=True, text=True, timeout=60)
            if out.returncode != 0:
                raise RuntimeError(out.stderr.strip() or 'optics_cmd exited with %d' % out.returncode)
            rec['channels'] = json.loads(out.stdout)
            if out.stderr.strip():
                rec['optics_warning'] = out.stderr.strip()[:300]
        except Exception as e:
            rec['optics_error'] = str(e)[:200]
    return rec


def cycle(cfg, out_path, timeout):
    with ThreadPoolExecutor(max_workers=cfg.get('workers', 16)) as ex:
        devices = list(ex.map(lambda d: poll(d, timeout), cfg['devices']))
    snap = {'ts': datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z'), 'devices': devices}
    tmp = out_path + '.tmp'
    with open(tmp, 'w') as fh:
        json.dump(snap, fh)
    os.replace(tmp, out_path)
    up = sum(1 for d in devices if d.get('reachable'))
    print(f"{snap['ts']} polled {len(devices)} devices, {up} reachable", flush=True)


def serve(port, root, feed):
    class H(SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=root, **k)

        def end_headers(self):
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Cache-Control', 'no-store')
            super().end_headers()

        def do_GET(self):
            if self.path.split('?')[0] == '/feed.json':
                try:
                    body = open(feed, 'rb').read()
                except FileNotFoundError:
                    body = b'{"devices":[]}'
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            super().do_GET()

        def log_message(self, *a):
            pass
    srv = ThreadingHTTPServer(('0.0.0.0', port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    print(f'Serving the NOC app on http://0.0.0.0:{port}/ (feed at /feed.json)', flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--config', required=True)
    ap.add_argument('--out', default='feed.json')
    ap.add_argument('--interval', type=int, default=30)
    ap.add_argument('--timeout', type=int, default=3)
    ap.add_argument('--serve', type=int, metavar='PORT')
    ap.add_argument('--once', action='store_true')
    a = ap.parse_args()
    cfg = json.load(open(a.config))
    if a.serve:
        serve(a.serve, os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.abspath(a.out))
    while True:
        t = time.time()
        try:
            cycle(cfg, a.out, a.timeout)
        except Exception as e:
            print('poll cycle failed:', e, file=sys.stderr, flush=True)
        if a.once:
            break
        time.sleep(max(1, a.interval - (time.time() - t)))


if __name__ == '__main__':
    main()
