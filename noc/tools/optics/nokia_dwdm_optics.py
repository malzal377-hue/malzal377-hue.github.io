#!/usr/bin/env python3
"""Nokia 1830 DWDM optics for the NOC collector (optics_cmd).

Modes
  NETCONF/OpenConfig  nokia_dwdm_optics.py 10.10.0.2 --port-map ports.json
      For 1830 PSS / PSI-M / PSD releases with NETCONF and the OpenConfig optical models
      (openconfig-terminal-device, openconfig-channel-monitor) enabled.
      Credentials: $NOC_NETCONF_USER and $NOC_NETCONF_PASSWORD, or --key.
  WaveSuite export    nokia_dwdm_optics.py --from-csv wavesuite-pm.csv --ne ROADM-PEN-01
      For a performance export from WaveSuite Network Operations / NFM-T that includes
      input/output optical power, OSNR and pre-FEC BER. Wide and long exports both work.

Output: JSON list of channels on stdout (see optics_common.py).
"""
import re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from optics_common import main


def normalize(port):
    # 1830 port AIDs look like "1/3/L1" or "OCH-1-3-L1-9600"; keep the shelf/slot/port part
    port = port.strip()
    m = re.match(r'^(?:OCH|OTU\w*|ODU\w*|OPS)[-_](\d+)[-_](\d+)[-_](\w+?)(?:[-_]\d{4,})?$', port, re.I)
    return '%s/%s/%s' % m.groups() if m else port


if __name__ == '__main__':
    main('Nokia 1830', 'default', normalize, 'NETCONF/OpenConfig or a WaveSuite/NFM-T performance export.')
