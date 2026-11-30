#!/usr/bin/env python3
"""Huawei OptiX DWDM optics for the NOC collector (optics_cmd).

Modes
  NETCONF/OpenConfig  huawei_dwdm_optics.py 10.10.0.1 --port-map ports.json
      For OptiX OSN 9800 / OSN 1800 V and other releases with NETCONF and the OpenConfig
      optical models (openconfig-terminal-device, openconfig-channel-monitor) enabled.
      Credentials: $NOC_NETCONF_USER and $NOC_NETCONF_PASSWORD, or --key.
  NCE export          huawei_dwdm_optics.py --from-csv nce-pm.csv --ne ROADM-KUL-01
      For a history/current performance export from iManager NCE (or U2000) that includes
      input/output optical power, OSNR and pre-FEC BER counters. Wide and long exports both work.

Output: JSON list of channels on stdout (see optics_common.py).
"""
import re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from optics_common import main


def normalize(port):
    # NCE object names often carry a direction suffix, e.g. "1-11-1(IN/OUT)" or "...-OCH:1"
    port = re.sub(r'\((IN|OUT|IN/OUT|RX|TX)\)$', '', port.strip(), flags=re.I)
    return re.sub(r'\s+', ' ', port)


if __name__ == '__main__':
    main('Huawei OptiX', 'huaweiyang', normalize, 'NETCONF/OpenConfig or an NCE performance export.')
