"""Shared code for the DWDM optics scripts used by noc_collector.py (`optics_cmd`).

Every script prints a JSON list of channels in the NOC feed format:
  [{"port": "LINE-IPH", "channel": "C34", "lambda_nm": 1550.12, "freq_thz": 193.4,
    "tx_dbm": 0.9, "rx_dbm": -10.4, "osnr_db": 22.1, "pre_fec_ber": 2e-06, "q_db": 9.8, "oper": "up"}]

Two ways to read a node:
  1. NETCONF with the OpenConfig optical models (openconfig-platform + openconfig-terminal-device
     for transponders/muxponders, openconfig-channel-monitor for ROADM/OCM per-channel power).
     Needs `pip install ncclient`. The node must have the OpenConfig models enabled.
  2. A performance-data CSV exported from the vendor NMS (Huawei NCE, Nokia WaveSuite/NFM-T).
     Works with wide exports (one row per channel) and long exports (one row per counter).

Parsing is namespace-agnostic: elements are matched by local name, so vendor
releases that put the OpenConfig models under a different namespace still parse.
"""
import argparse, csv, io, json, os, re, sys
import xml.etree.ElementTree as ET

C = 299792.458  # speed of light, nm*THz

# ---------------------------------------------------------------- helpers

def local(tag):
    return tag.rsplit('}', 1)[-1]


def child(el, *names):
    """Follow a path of local names; returns the element or None."""
    for n in names:
        if el is None:
            return None
        el = next((c for c in el if local(c.tag) == n), None)
    return el


def text(el, *names):
    e = child(el, *names)
    return e.text.strip() if e is not None and e.text and e.text.strip() else None


def num(v):
    if v is None:
        return None
    m = re.search(r'[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?', str(v))
    return float(m.group(0)) if m else None


def instant(el, *names):
    """OpenConfig analog values are containers with instant/avg/min/max; some releases give a leaf."""
    e = child(el, *names)
    if e is None:
        return None
    i = child(e, 'instant')
    return num(i.text if i is not None else e.text)


def channel_name(f_thz):
    """ITU-T G.694.1 channel label: C34 = 193.4 THz on the 100 GHz grid, C34.5 on 50 GHz, else the frequency."""
    if not f_thz:
        return ''
    n = (f_thz - 190.0) * 10
    if abs(n - round(n)) < 0.01:
        return 'C%d' % round(n)
    if abs(n * 2 - round(n * 2)) < 0.02:
        return 'C%.1f' % (round(n * 2) / 2)
    return '%.4f THz' % f_thz


def freq_thz(v, unit_hint='MHz'):
    """OpenConfig frequency is in MHz. Accepts THz/GHz/MHz values, or a wavelength in nm."""
    x = num(v)
    if x is None or x <= 0:
        return None
    if 1.5e8 < x < 2.5e8:     # MHz (OpenConfig, e.g. 193400000)
        return x / 1e6
    if 1.5e5 < x < 2.5e5:     # GHz (e.g. 193400)
        return x / 1e3
    if 1200 < x < 1700:       # wavelength in nm
        return C / x
    if 150 < x < 250:         # THz
        return x
    return None


def entry(port, f, tx=None, rx=None, osnr=None, ber=None, q=None, oper='up', source=''):
    e = {'port': port or '', 'channel': channel_name(f), 'freq_thz': round(f, 5) if f else None,
         'lambda_nm': round(C / f, 2) if f else None, 'tx_dbm': tx, 'rx_dbm': rx,
         'osnr_db': osnr, 'pre_fec_ber': ber, 'q_db': q, 'oper': oper}
    if rx is not None and rx <= -35:  # loss of signal
        e['oper'] = 'down'
    if source:
        e['source'] = source
    return {k: v for k, v in e.items() if v is not None}


def map_port(name, port_map):
    if not name:
        return ''
    if name in port_map:
        return port_map[name]
    for pat, rep in port_map.items():  # regex keys start with ^
        if pat.startswith('^'):
            m = re.match(pat, name)
            if m:
                return m.expand(rep)
    return name

# ---------------------------------------------------------------- OpenConfig

def parse_openconfig(xml_texts, port_map=None, normalize=None):
    """Parse one or more NETCONF <get> replies. Returns a list of channel entries."""
    port_map = port_map or {}
    norm = normalize or (lambda s: s)
    roots = [ET.fromstring(x) if isinstance(x, (str, bytes)) else x for x in xml_texts]
    otn = {}   # optical-channel component name -> (ber, q, esnr)
    out = []
    for root in roots:
        for lc in root.iter():
            if local(lc.tag) != 'channel' or child(lc, 'otn') is None:
                continue
            o = child(lc, 'otn', 'state')
            ber, q = instant(o, 'pre-fec-ber'), instant(o, 'q-value')
            for a in lc.iter():
                if local(a.tag) == 'assignment':
                    och = text(a, 'state', 'optical-channel') or text(a, 'config', 'optical-channel')
                    if och:
                        otn[och] = (ber, q)
    for root in roots:
        # transponder / muxponder line optics
        for comp in root.iter():
            if local(comp.tag) != 'component':
                continue
            st = child(comp, 'optical-channel', 'state')
            if st is None:
                continue
            name = text(comp, 'name') or ''
            f = freq_thz(text(st, 'frequency'))
            ber, q = otn.get(name, (None, None))
            line = text(st, 'line-port') or name
            oper = (text(comp, 'state', 'oper-status') or 'ACTIVE').upper()
            out.append(entry(map_port(norm(line), port_map), f, tx=instant(st, 'output-power'), rx=instant(st, 'input-power'),
                             osnr=instant(st, 'osnr'), ber=ber, q=q, oper='down' if oper in ('INACTIVE', 'DISABLED') else 'up',
                             source='terminal-device'))
        # ROADM / OCM per-channel power
        for mon in root.iter():
            if local(mon.tag) != 'channel-monitor':
                continue
            port = text(mon, 'state', 'monitor-port') or text(mon, 'config', 'monitor-port') or text(mon, 'name')
            chans = child(mon, 'channels')
            for ch in (chans if chans is not None else []):
                st = child(ch, 'state')
                lo, hi = num(text(st, 'lower-frequency')), num(text(st, 'upper-frequency'))
                if not lo or not hi:
                    continue
                f = freq_thz((lo + hi) / 2)
                out.append(entry(map_port(norm(port), port_map), f, rx=instant(st, 'power'), osnr=instant(st, 'osnr'), source='channel-monitor'))
    return [e for e in out if e.get('freq_thz')]


FILTERS = {
    'components': '<components xmlns="http://openconfig.net/yang/platform"/>',
    'terminal-device': '<terminal-device xmlns="http://openconfig.net/yang/terminal-device"/>',
    'channel-monitors': '<channel-monitors xmlns="http://openconfig.net/yang/channel-monitor"/>',
}


def netconf_get(host, port, user, password, key, hostkey_verify, device, timeout):
    try:
        from ncclient import manager
    except ImportError:
        sys.exit('NETCONF mode needs ncclient: pip install ncclient')
    replies, errors = [], []
    with manager.connect(host=host, port=port, username=user, password=password, key_filename=key,
                         hostkey_verify=hostkey_verify, allow_agent=bool(key) or not password, look_for_keys=bool(key) or not password,
                         device_params={'name': device}, timeout=timeout) as m:
        for name, flt in FILTERS.items():
            try:
                replies.append(m.get(filter=('subtree', flt)).data_xml)
            except Exception as e:  # model not supported on this node: skip it
                errors.append('%s: %s' % (name, str(e).splitlines()[0][:120]))
    return replies, errors

# ---------------------------------------------------------------- NMS export CSV

FIELDS = {  # field -> regex on a column header (wide) or a counter name (long)
    'rx': r'(input|rx|receiv\w*|in)[ _-]*(optical[ _-]*)?power|\bi?opr?\b|\bopi\b|\bopr\b',
    'tx': r'(output|tx|transmit\w*|out|launch)[ _-]*(optical[ _-]*)?power|\bopo\b|\bopt\b',
    'osnr': r'\bosnr\b',
    'ber': r'(pre|before)[ _-]*fec[ _-]*ber|ber[ _-]*(pre|before)[ _-]*fec|\bfec[ _-]*ber\b|prefec',
    'q': r'q[ _-]*(value|factor)',
}
KEYCOLS = {
    'port': r'^(monitored[ _]object|object|port|line[ _]?port|location|termination[ _]?point|tp|aid|entity|resource)$|port|object|aid',
    'freq': r'freq|wavelength|lambda|channel|\bch\b',
    'ne': r'^(ne|ne[ _]name|node|network[ _]element|device)$',
    'time': r'time|date|period',
    'counter': r'^(performance[ _](event|parameter|indicator)|counter|pm[ _]parameter|parameter|indicator|kpi|metric)$',
    'value': r'^(value|current[ _]value|reading|pm[ _]value|data)$',
}


def find_col(headers, pat, skip=()):
    for i, h in enumerate(headers):
        if i not in skip and re.search(pat, h, re.I):
            return i
    return -1


def classify(name):
    for f, pat in FIELDS.items():
        if re.search(pat, name, re.I):
            return f
    return None


def parse_nms_csv(data, ne=None, port_map=None, normalize=None):
    port_map = port_map or {}
    norm = normalize or (lambda s: s)
    sample = data[:4096]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=',;\t')
    except csv.Error:
        dialect = csv.excel
    rows = [r for r in csv.reader(io.StringIO(data), dialect) if any(c.strip() for c in r)]
    # skip title lines that some NMS exports put above the header
    hi = next((i for i, r in enumerate(rows) if len(r) >= 3 and find_col([c.strip() for c in r], KEYCOLS['port']) >= 0), 0)
    head = [h.strip() for h in rows[hi]]
    body = rows[hi + 1:]
    cP, cF, cN, cT = (find_col(head, KEYCOLS[k]) for k in ('port', 'freq', 'ne', 'time'))
    if cF == cP:
        cF = find_col(head, KEYCOLS['freq'], skip=(cP,))
    cC, cV = find_col(head, KEYCOLS['counter']), find_col(head, KEYCOLS['value'])
    if cP < 0:
        raise ValueError('No port/object column in the export. Headers: %s' % ', '.join(head))
    recs = {}  # (port, freq-or-object) -> {field: (time, value)}

    def put(key, field, t, v):
        if v is None or field is None:
            return
        cur = recs.setdefault(key, {})
        if field not in cur or t >= cur[field][0]:
            cur[field] = (t, v)

    long_fmt = cC >= 0 and cV >= 0
    wide = {i: classify(h) for i, h in enumerate(head)} if not long_fmt else {}
    for r in body:
        r = r + [''] * (len(head) - len(r))
        if ne and cN >= 0 and r[cN].strip() != ne:
            continue
        obj = r[cP].strip()
        t = r[cT].strip() if cT >= 0 else ''
        f = freq_thz(r[cF]) if cF >= 0 else None
        if f is None:   # the object name often embeds the wavelength/frequency, e.g. "1-3-LINE-OCH193.40"
            m = re.search(r'(1[5-6]\d{2}\.\d+|19[0-7]\.\d+)', obj)
            f = freq_thz(m.group(1)) if m else None
        key = (r[cN].strip() if cN >= 0 else '', obj, round(f, 4) if f else None)
        if long_fmt:
            put(key, classify(r[cC]), t, num(r[cV]))
        else:
            for i, fld in wide.items():
                if fld and i not in (cP, cF, cN, cT):
                    put(key, fld, t, num(r[i]))
    out = []
    for (node, obj, f), v in recs.items():
        g = lambda k: v[k][1] if k in v else None
        port = re.sub(r'[-_ ]?(OCH|OCh|CH)?[-_ ]?(1[5-6]\d{2}\.\d+|19[0-7]\.\d+).*$', '', obj) if f else obj
        e = entry(map_port(norm(port or obj), port_map), f, tx=g('tx'), rx=g('rx'), osnr=g('osnr'), ber=g('ber'), q=g('q'), source='nms-export')
        if not f:
            e['channel'] = obj
        if node and not ne:
            e['ne'] = node
        out.append(e)
    out.sort(key=lambda e: (e.get('ne', ''), e.get('port', ''), e.get('freq_thz') or 0))
    return out

# ---------------------------------------------------------------- CLI

def main(vendor, device_param, normalize, defaults_help):
    ap = argparse.ArgumentParser(description='%s DWDM optics for the NOC collector. %s' % (vendor, defaults_help),
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('host', nargs='?', help='node address for NETCONF mode')
    ap.add_argument('--port', type=int, default=830, help='NETCONF port (default 830)')
    ap.add_argument('--user', default=os.environ.get('NOC_NETCONF_USER'), help='NETCONF user (default $NOC_NETCONF_USER)')
    ap.add_argument('--key', help='SSH private key file (otherwise password from $NOC_NETCONF_PASSWORD)')
    ap.add_argument('--no-hostkey-verify', action='store_true', help='skip SSH host key check (lab use only)')
    ap.add_argument('--timeout', type=int, default=30)
    ap.add_argument('--from-xml', nargs='+', metavar='FILE', help='parse saved NETCONF/OpenConfig XML instead of connecting')
    ap.add_argument('--from-csv', metavar='FILE', help='parse a performance-data CSV exported from the NMS')
    ap.add_argument('--ne', help='with --from-csv: only rows for this NE name')
    ap.add_argument('--port-map', metavar='JSON', help='map node port names to the line-port names used in the NOC, e.g. {"1-3-1":"LINE-IPH"}; keys starting with ^ are regexes')
    ap.add_argument('--port-filter', help='only report channels whose port matches this regex')
    a = ap.parse_args()
    port_map = json.load(open(a.port_map)) if a.port_map else {}
    errors = []
    if a.from_csv:
        try:
            chans = parse_nms_csv(open(a.from_csv, encoding='utf-8-sig').read(), a.ne, port_map, normalize)
        except ValueError as e:
            sys.exit(str(e))
    elif a.from_xml:
        chans = parse_openconfig([open(f, 'rb').read() for f in a.from_xml], port_map, normalize)
    elif a.host:
        if not a.user:
            sys.exit('Set --user or $NOC_NETCONF_USER')
        try:
            replies, errors = netconf_get(a.host, a.port, a.user, os.environ.get('NOC_NETCONF_PASSWORD'), a.key,
                                          not a.no_hostkey_verify, device_param, a.timeout)
        except SystemExit:
            raise
        except Exception as e:
            sys.exit('NETCONF to %s:%d failed: %s' % (a.host, a.port, str(e).splitlines()[0] if str(e) else type(e).__name__))
        chans = parse_openconfig(replies, port_map, normalize)
    else:
        ap.error('give a host, --from-xml or --from-csv')
    if a.port_filter:
        chans = [c for c in chans if re.search(a.port_filter, c.get('port', ''))]
    for e in errors:
        print('warning: ' + e, file=sys.stderr)
    if not chans:
        print('warning: no channels found. Check that the OpenConfig optical models are enabled on the node, or the CSV columns.', file=sys.stderr)
    json.dump(chans, sys.stdout)
    sys.stdout.write('\n')
