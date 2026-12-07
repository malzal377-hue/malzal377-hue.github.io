# NOC Transport Monitor

A network operations console for **DWDM, CWDM, edge and core router** monitoring, served from `/noc/`.
It is an installable web app (PWA) with no external dependencies: everything runs in the browser.

## Screens
- **Overview**: KPI cards for devices reachable, core throughput, active alarms by severity and optical channel health. It also has one card per layer (Core routers, DWDM, CWDM, Edge), a traffic-by-layer chart (1 h / 24 h / 7 d), active alarms and the busiest interfaces.
- **Topology**: a layered map with routers, DWDM, CWDM and edge devices placed by site. Links are coloured by utilisation, and dashed lines show which transport carries an IP link. Hover a link for in/out traffic, utilisation and capacity.
- **Devices**: an inventory you can filter and sort, with status, CPU, temperature, throughput, peak port, alarms and a 1-hour sparkline.
- **Equipment register**: add, edit or hide equipment from the Devices page or any device page, in live-feed or import mode.
  - Fields: name, type (Router, DWDM, CWDM, Edge), site, management IP, vendor, model and notes.
  - Equipment you add before it is live shows as *Not reporting*: no alarms, a dashed outline on the topology, and a page explaining how to bring it live.
  - When the collector starts reporting the same name, its live traffic, status and alarms attach automatically, and your details are kept.
  - Edits to a live device override the reported values across polls. *Reset to reported values* undoes them, and hidden devices can be restored from the Devices page.
  - The register is saved per data source in this browser only.
- **Device detail**: a traffic chart for one port or the sum of all ports, and an interface table (oper status, speed, in/out, utilisation, errors, peer). DWDM and CWDM devices also get a per-channel Rx power chart and a channel table (λ, frequency, Tx/Rx, OSNR, pre-FEC BER, carried traffic).
- **Traffic**: an explorer for any interface. It shows current, average, peak and **95th percentile** traffic, the volume moved, and has CSV export. It also ranks every interface by average, 95th-percentile and peak utilisation.
- **Optical layer**: an Rx spectrum for each transport node, and every channel sorted by its margin to the critical threshold, worst first.
- **Alarms**: active and history views. Alarms are raised for device unreachable, interface down, utilisation, input errors, CPU, temperature, Rx power, LOS, OSNR and pre-FEC BER. Each alarm can be acknowledged with a note and shows a runbook hint. The list exports to CSV.
- **Data sources**: switch between the live collector feed and file import (CSV history or JSON snapshot).
- **Settings**: warning and critical thresholds for every metric, plus the theme and default time range.
- **Network designer** (sidebar, under *Tools*): opens [NetcomX Network Designer](../netcomx/), where you plan topology, optical budgets, the IP plan and the bill of materials.

## Equipment
The app ships with two registered CWDM nodes, defined in `equipment.js`:

| Name | Type | Site |
|---|---|---|
| `CWDM-MDF-01` | CWDM | MDF: Mindef, Kuala Lumpur |
| `CWDM-PTLL-01` | CWDM | PTLL: Pangkalan TLDM Lumut |

Both show as *Not reporting* until the collector reports the same names. There is no simulated data: every reading in the app comes from the collector or from files you import.
To change the list for everyone, edit `equipment.js`. To change it in one browser only, use *Add equipment* / *Edit equipment* in the app.
This site is public, so keep management IPs, credentials and circuit details out of `equipment.js`; they belong in the collector's `devices.json` on your server.

**Passive CWDM muxes have no management interface.** If your CWDM nodes are passive filters, SNMP can't poll them. Instead, monitor the coloured CWDM optics in the routers or switches connected to them: interface traffic and status come from IF-MIB, and Tx/Rx power from the optics' DOM readings (via `optics_cmd`). Active CWDM chassis with a management card can be polled directly.

## Data sources
1. **Live collector feed**: the page polls a JSON URL. Use `tools/noc_collector.py`:
   ```bash
   sudo apt install snmp
   cp tools/devices.example.json devices.json   # set hosts and SNMP v2c/v3 credentials
   python3 tools/noc_collector.py --config devices.json --out feed.json --interval 30 --serve 8088
   ```
   Then open `http://<collector>:8088/` and, under Data sources, set the feed URL to `/feed.json`.
   Serving the app from the collector avoids the browser's mixed-content block: an HTTPS page cannot fetch an HTTP feed.
   Traffic rates appear from the second poll onward, because they are worked out from counter differences between polls.
2. **Imported files**: a CSV with `timestamp,device,interface,in_bps,out_bps[,speed_bps,type,site,peer]`, or a JSON snapshot. There are samples in `samples/`.

### Optical readings
Channel optics (Tx/Rx power, OSNR, BER) are vendor-specific. For each device, set `optics_cmd` to any script that prints a JSON list:
```json
[{"port":"LINE-IPH","channel":"C34","lambda_nm":1550.12,"tx_dbm":0.9,"rx_dbm":-10.4,"osnr_db":22.1,"pre_fec_ber":2e-6,"in_bps":41e9,"out_bps":58e9}]
```
The script can wrap NETCONF, gNMI, TL1, REST or a vendor NMS northbound API.
An Rx reading at or below −35 dBm counts as loss of signal (LOS).

#### Huawei and Nokia DWDM scripts
`tools/optics/` has ready-made scripts for **Huawei OptiX** (`huawei_dwdm_optics.py`) and **Nokia 1830** (`nokia_dwdm_optics.py`). Each script can read a node in two ways:

- **NETCONF with the OpenConfig optical models.** This works on nodes where `openconfig-terminal-device` and/or `openconfig-channel-monitor` are enabled.
  - Transponder line ports give Tx/Rx power, pre-FEC BER and Q-factor.
  - ROADM channel monitors (OCM) give per-channel power.
  - OSNR is reported only when the node exposes it.
  - Install the dependency with `pip install ncclient`.
  - Put credentials in `NOC_NETCONF_USER` / `NOC_NETCONF_PASSWORD`, or pass an SSH key with `--key`. Don't put them on the command line.
  ```bash
  NOC_NETCONF_USER=noc NOC_NETCONF_PASSWORD=... python3 tools/optics/huawei_dwdm_optics.py 10.10.0.1
  ```
- **An NMS performance export** (CSV), for networks where the NOC can't reach the nodes directly. This covers Huawei NCE/U2000 and Nokia WaveSuite/NFM-T exports.
  - Wide exports (one row per channel) and long exports (one row per counter) are both detected automatically.
  - When a counter appears several times, the newest value is used.
  ```bash
  python3 tools/optics/nokia_dwdm_optics.py --from-csv wavesuite-pm.csv --ne ROADM-PEN-01
  ```

Other options:
- `--port-map ports.json` renames node ports to the line-port names used in the NOC (for example `{"1-3-L1": "LINE-IPH"}`). Keys that start with `^` are treated as regular expressions.
- `--port-filter REGEX` limits the output to the ports that match.
- `--from-xml` parses saved NETCONF replies, which is useful for checking a node's output offline.

Frequencies are converted to ITU channel labels: `C34` is 193.4 THz on the 100 GHz grid, `C34.5` is on the 50 GHz grid, and anything else is shown as its frequency.

The scripts were tested against the sample files in `tools/optics/samples/`; those layouts are illustrative, not real captures. Vendor releases differ in which OpenConfig paths they support and in how NMS exports name their columns. Before relying on a script, run it once by hand against each node type and check the output. If no channels are found, or an export has no port column, the script says so on stderr, and the collector shows that message as `optics_error` / `optics_warning` in the feed.
Run the tests with `cd tools/optics && python3 -m unittest test_optics`.

## Storage
Settings, acknowledgements, imported data and feed history are kept only in this browser's localStorage, up to 4000 points per interface.
