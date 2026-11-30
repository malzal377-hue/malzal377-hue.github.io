# NOC Transport Monitor

A network operations console for **DWDM, CWDM, edge and core router** monitoring, served from `/noc/`.
It is an installable web app (PWA) with no external dependencies: everything runs in the browser.

## Screens
- **Overview**: KPI cards for devices reachable, core throughput, active alarms by severity and optical channel health. It also has one card per layer (Core routers, DWDM, CWDM, Edge), a traffic-by-layer chart (1 h / 24 h / 7 d), active alarms and the busiest interfaces.
- **Topology**: a layered map with routers, DWDM, CWDM and edge devices placed by site. Links are coloured by utilisation, and dashed lines show which transport carries an IP link. Hover a link for in/out traffic, utilisation and capacity.
- **Devices**: an inventory you can filter and sort, with status, CPU, temperature, throughput, peak port, alarms and a 1-hour sparkline.
- **Device detail**: a traffic chart for one port or the sum of all ports, and an interface table (oper status, speed, in/out, utilisation, errors, peer). DWDM and CWDM devices also get a per-channel Rx power chart and a channel table (λ, frequency, Tx/Rx, OSNR, pre-FEC BER, carried traffic).
- **Traffic**: an explorer for any interface. It shows current, average, peak and **95th percentile** traffic, the volume moved, and has CSV export. It also ranks every interface by average, 95th-percentile and peak utilisation.
- **Optical layer**: an Rx spectrum for each transport node, and every channel sorted by its margin to the critical threshold, worst first.
- **Alarms**: active and history views. Alarms are raised for device unreachable, interface down, utilisation, input errors, CPU, temperature, Rx power, LOS, OSNR and pre-FEC BER. Each alarm can be acknowledged with a note and shows a runbook hint. The list exports to CSV.
- **Data sources**: switch between the demo network, the live collector feed and file import (CSV history or JSON snapshot). The demo has an incident simulator for fibre cuts, a power failure or a port going down.
- **Settings**: warning and critical thresholds for every metric, plus the theme and default time range.

## Data sources
1. **Demo network** (the default): a simulated Malaysian backbone, labelled *Demo data*.
2. **Live collector feed**: the page polls a JSON URL. Use `tools/noc_collector.py`:
   ```bash
   sudo apt install snmp
   cp tools/devices.example.json devices.json   # set hosts and SNMP v2c/v3 credentials
   python3 tools/noc_collector.py --config devices.json --out feed.json --interval 30 --serve 8088
   ```
   Then open `http://<collector>:8088/` and, under Data sources, set the feed URL to `/feed.json`.
   Serving the app from the collector avoids the browser's mixed-content block: an HTTPS page cannot fetch an HTTP feed.
   Traffic rates appear from the second poll onward, because they are worked out from counter differences between polls.
3. **Imported files**: a CSV with `timestamp,device,interface,in_bps,out_bps[,speed_bps,type,site,peer]`, or a JSON snapshot. There are samples in `samples/`.

### Optical readings
Channel optics (Tx/Rx power, OSNR, BER) are vendor-specific. For each device, set `optics_cmd` to any script that prints a JSON list:
```json
[{"port":"LINE-IPH","channel":"C34","lambda_nm":1550.12,"tx_dbm":0.9,"rx_dbm":-10.4,"osnr_db":22.1,"pre_fec_ber":2e-6,"in_bps":41e9,"out_bps":58e9}]
```
The script can wrap NETCONF, gNMI, TL1, REST or a vendor NMS northbound API.
An Rx reading at or below −35 dBm counts as loss of signal (LOS).

## Storage
Settings, acknowledgements, imported data and feed history are kept only in this browser's localStorage, up to 4000 points per interface.
