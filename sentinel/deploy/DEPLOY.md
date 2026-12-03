# ATM Nightwatch: self-hosted deployment (private network)

ATM Nightwatch (code name Sentinel) is a security monitoring and encryption app that runs entirely on your own server. Once installed it needs **no internet access**: it has no external scripts, fonts, APIs or telemetry.

```
                 private network
 ┌──────────────┐  HTTPS (443, login)  ┌───────────────────────────────────────────┐
 │ Staff browser│ ───────────────────▶ │ Sentinel server                           │
 │  · dashboard │                      │  nginx ── /opt/sentinel/www   (web app)    │
 │  · encryption│ ◀─ status.json ───── │        └─ /data/status.json               │
 └──────────────┘                      │  sentinel-monitor (Python, systemd)       │
                                       │   └─ every 5 min: HTTP/TCP checks ────────┼──▶ internal servers / services
                                       │   └─ alerts ── SMTP ──────────────────────┼──▶ internal mail relay ──▶ SOC mailbox
                                       │   └─ alerts ── syslog / alerts.jsonl ─────┼──▶ SIEM
                                       └───────────────────────────────────────────┘
```

| Component | What it does |
|---|---|
| **Web app** (static files served by nginx) | Security operations console:<br>• overview with KPI trends<br>• offline **asset map** of your sites<br>• live event stream<br>• alert triage<br>• assets and data sources<br>• security tools: **encryption** (messages and files, passphrase or public-key), device audit, password check, URL scanner and file integrity |
| **sentinel-soc** (Python standard library + SQLite) | Central SOC: syslog / API / file log collection, detection rules, shared alerts and cases, roles, audit trail, shift reports |
| **sentinel-monitor** (one Python file, standard library only) | Checks targets around the clock and emails alerts. Targets can be HTTPS URLs (status code, response time, page keyword, certificate expiry) or TCP ports (any service) |

## 1. Server requirements
- Linux with systemd: RHEL / Rocky / Alma 8 or 9, Ubuntu 20.04+, or Debian 11+. 1 vCPU, 1 GB RAM and 1 GB of disk are plenty.
- Packages: `python3` (3.8 or newer), `nginx` and `openssl`. All three are in the standard OS repositories or your internal mirror.
- A DNS name for the server (e.g. `sentinel.<your-domain>`) and a **TLS certificate for it from your internal CA**. Browsers only allow the encryption features on HTTPS pages.
- Firewall:
  - inbound 443 (and 80, which only redirects to 443) from user networks
  - inbound 5514 UDP/TCP (syslog to the SOC service) from the devices that send logs
  - inbound 1162 UDP (SNMP traps to the SOC service) from encryptors and network devices
  - outbound from the server to the targets you monitor, and to the mail relay (usually port 25)

Docker is optional (see section 8).

## 2. Transfer and verify the bundle
Copy `sentinel-<version>.tar.gz` and `sentinel-<version>.tar.gz.sha256` to the server using your approved transfer method. Then verify the copy before unpacking:

```sh
sha256sum -c sentinel-<version>.tar.gz.sha256     # must print: OK
tar xzf sentinel-<version>.tar.gz
cd sentinel-<version>
```
Compare the SHA-256 value with the one recorded when the bundle was built (sent to you separately). Every file inside is also listed in `SHA256SUMS`, and the installer checks them.

## 3. Install
```sh
sudo dnf install -y nginx python3 openssl      # RHEL family   (or: sudo apt install -y nginx python3 openssl)
sudo sh deploy/install.sh
```
The installer:
- creates a `sentinel` system account
- copies the app to `/opt/sentinel`
- creates configuration in `/etc/sentinel` (it never overwrites existing files)
- installs the nginx site and the hardened `sentinel-monitor` systemd service
- sets SELinux labels where SELinux is enabled

Re-run it to upgrade. Your configuration, users, certificates and history are kept.

## 4. TLS certificate and logins
```sh
# Certificate from your internal CA (PEM): certificate + chain, and the private key
sudo install -m 644 sentinel.crt /etc/sentinel/tls/sentinel.crt
sudo install -m 600 sentinel.key /etc/sentinel/tls/sentinel.key
# (Quick PoC test only — browsers will warn:  sudo /opt/sentinel/bin/sentinel-selfsigned-cert sentinel.example.internal 10.0.0.50)

sudo /opt/sentinel/bin/sentinel-add-user alice        # one login per person (min. 12 characters)
sudo /opt/sentinel/bin/sentinel-add-user -d alice     # remove a login

sudo nginx -t && sudo systemctl enable --now nginx && sudo systemctl reload nginx
```
Set `server_name` in `/etc/nginx/conf.d/sentinel.conf` to the server's DNS name. On Debian/Ubuntu, disable the default site: `sudo rm /etc/nginx/sites-enabled/default`.

## 5. Configure monitoring and email alerts
**Targets:** `/etc/sentinel/monitors.json`. Changes apply on the next check; no restart is needed.
```json
{ "name": "Intranet portal", "url": "https://intranet.example.internal/", "keyword": "Intranet",
  "site": "Kuala Lumpur", "type": "web", "criticality": "high", "group": "Core" }
{ "name": "Directory server (LDAPS)", "tcp": "10.0.0.10:636", "site": "Putrajaya", "type": "directory", "criticality": "critical" }
{ "name": "Remote site", "tcp": "10.3.0.1:22", "site": { "name": "Site X", "lat": 5.98, "lon": 116.07, "code": "SX" } }
```
**Asset details** (all optional) drive the console's map, alerts and filters:

| Field | What it does |
|---|---|
| `site` | Where the asset is, so it appears on the **asset map**. Use either: <br>• a town name from the built-in list, which covers Malaysian state capitals and major towns (including Lumut, Butterworth, Kuantan, Gong Kedak, Port Dickson, Kuching, Labuan, Tawau) and regional and world cities <br>• `{ "name", "lat", "lon", "code" }` for exact coordinates and a short map label |
| `type` | `web`, `server`, `database`, `directory`, `mail`, `dns`, `network`, `firewall`, `endpoint`, `vpn` or `service`. Sets the icon. Guessed from the port when left out |
| `criticality` | `critical`, `high` (default), `medium` or `low`. Becomes the **severity** of the alert raised when the asset goes down, and appears in the email subject (`DOWN [CRITICAL]`) |
| `group`, `owner`, `description` | Free text, used to filter and search assets |

Health-check options for each target:
Optional fields for each target:

| Field | What it does | Value in the example file |
|---|---|---|
| `expect_status` | HTTP status code(s) that count as up, e.g. `200` or `[200, 401]` | any 2xx or 3xx |
| `keyword` | text that must appear on the page | none |
| `timeout` | seconds before a check fails | 10 |
| `slow_ms` | response time that counts as slow | 3000 |
| `confirm_failures` | failed checks in a row before alerting | 2 |
| `remind_hours` | hours between "still down" reminder emails | 6 |
| `cert_warn_days` | days before certificate expiry to warn | 30 |
| `enabled` | `false` pauses the target | `true` |

`defaults` at the top of the file applies to every target.

**Email and logging:** `/etc/sentinel/sentinel.env`. After editing it, run `sudo systemctl restart sentinel-monitor`.
- Internal relay: `SMTP_SERVER`, `SMTP_PORT=25`, `SMTP_SECURITY=none`. Relays that need STARTTLS and a login are also supported.
- `ALERT_EMAIL_TO` takes a comma-separated list of recipients.
- `ALERT_LOG` (JSON lines) and `ALERT_SYSLOG=1` (facility `local0`) feed your SIEM. For example, forward `local0.*` with rsyslog.
- If your internal sites use an internal CA, copy the CA certificate to `/etc/sentinel/internal-ca.pem` (not into `tls/`, which only root can read) and set `SSL_CERT_FILE=/etc/sentinel/internal-ca.pem`. Without it, HTTPS checks will report certificate errors.

Alerts are emailed when a target fails 2 checks in a row, when it recovers, every 6 hours while it stays down, and when its certificate is about to expire. If the relay is unreachable, the alert is queued and retried on the next check.

```sh
sudo /opt/sentinel/bin/sentinel-test-email           # sends a test alert
systemctl status sentinel-monitor; journalctl -u sentinel-monitor -f
```

## 6. App settings
`/etc/sentinel/config.json` (the browser loads it as `/config.json`):

| Key | Purpose |
|---|---|
| `orgName` | Workspace name, shown in the sidebar, breadcrumb and browser tab |
| `appName` | Product name shown in the sidebar and title (default `ATM Nightwatch`) |
| `hub` | The monitoring centre drawn on the map. Every site is linked to it, and the links turn red and dashed when a site is down. Use a town (`"Kuala Lumpur"`) or `{ "name", "lat", "lon", "code" }` |
| `mapView` | Starting map area when no sites are placed: `"malaysia"`, `"asean"`, `"world"` or `{ "lat", "lon", "zoom" }`. Once sites exist, the map zooms to fit them |
| `breachCheckUrl` | `""` = offline (default). Can point at an internal mirror of a k-anonymity password-range API, e.g. `"/pwned/range/"` |
| `brands` | extra phishing watch-list for the URL scanner: `{ "keyword": ["allowed-registrable-label", ...] }`. Any link that mentions the keyword under a different registered domain is flagged as impersonation |

## 7. Feeding security logs into the console
Under **Data sources → Local security log**:
- **Import log:** load a JSONL export (one JSON object per line, up to 4 MB / 4,000 events).
- **Watch file:** follow a log file live while the page is open (desktop Chrome or Edge).

Each line needs `timestamp` and `message`. These fields are optional:

| Field | What it does |
|---|---|
| `asset` | The host or device the event is about |
| `severity` | `critical`, `high`, `medium`, `low` or `info`. Syslog words such as `error` and `warning` also work |
| `type` | `blocked`, `auth`, `detection`, `health`, `policy` or `traffic`. Sets the icon, and `blocked` counts toward Threats blocked |
| `city` | Where the event happened. Use a site name from the built-in list, so it appears on the map |
| `origin` | Where a blocked threat came from. Draws a threat route on the map |
| `count` | How many occurrences this line represents |

High and critical findings become alerts, unless they are `blocked` (already stopped) or carry `"alert": false`. Imported logs stay in the operator's browser and are never uploaded. **Download sample** gives a ready-made example file.

**Demo workspace** (also under Data sources) shows simulated data for presentations and training. It is labelled **DEMO DATA** everywhere, and turning it off returns to the real feeds.

## 8. SOC service: central logs, shared cases, roles, rules, reports
`sentinel-soc` (`/opt/sentinel/bin/socd.py`, Python standard library + SQLite) turns the console into a working SOC tool. The installer enables it. The web app finds it automatically and adds the **SOC** menu.

**1. Central log collection**
- **Syslog** on port **5514**, UDP and TCP. Formats: RFC 3164, RFC 5424, octet-counted TCP, and JSON inside syslog.
  - Point firewalls, servers, VPN concentrators and IDS appliances at `sentinel-server:5514`.
  - On Linux hosts, add to rsyslog: `*.* @@sentinel-server:5514`.
  - **To receive on the standard port 514**, redirect it:
    - firewalld: `firewall-cmd --permanent --add-forward-port=port=514:proto=udp:toport=5514` (repeat with `proto=tcp`)
    - iptables: `iptables -t nat -A PREROUTING -p udp --dport 514 -j REDIRECT --to-port 5514`
  - Allow the port only from your management networks.
- **Ingest API** for scripts and agents: `POST https://sentinel-server/api/ingest` with `Authorization: Bearer <token>`. The body is JSON lines in the same format as the log import, or raw syslog lines. Up to 4 MB per request.
  - The token is in `SOC_INGEST_TOKENS` in `/etc/sentinel/soc.env`.
  - Example: `curl -H "Authorization: Bearer $TOKEN" --data-binary @events.jsonl https://sentinel-server/api/ingest`
- **File tail:** set `SOC_TAIL=/var/log/remote/fw.log,...` to follow files that rsyslog writes.
- **Recognised automatically:** sign-in failures and successes (sshd, PAM, Windows-style wording), firewall DROP/DENY/BLOCK with the source IP, sudo and privilege changes (with the user), malware/IDS keywords, and cleared logs.
- **Clock handling:** timestamps more than 10 minutes in the future are replaced with the time received. RFC 3164 has no time zone, so this guards against devices set to local time.

**2. Shared alerts and cases**
- Alerts from rules and from the 24/7 monitor are stored centrally, so every analyst sees the same state.
- Each alert can be **taken** or **assigned**, acknowledged, resolved, reopened, commented on and re-graded.
- The case view shows the full **timeline** and the **related events**.
- New alerts at or above `SOC_EMAIL_MIN` (default `high`) are emailed using the SMTP settings in `sentinel.env`, and written to `ALERT_LOG` / syslog for your SIEM.

**3. Users and roles**
- Logins come from nginx (`sentinel-add-user`). Roles come from `/etc/sentinel/roles.json`, e.g. `{"analyst1": "analyst"}`. Signed-in users who aren't listed get `SOC_DEFAULT_ROLE` (default `viewer`).

  | Role | Can do |
  |---|---|
  | viewer | Read everything (e.g. commanders) |
  | analyst | Take, acknowledge, resolve and comment on alerts; write handover notes |
  | supervisor | Everything an analyst can, plus assign to anyone, reopen, change severity, and view the audit trail |
  | admin | Everything a supervisor can, plus tune detection rules |

- **Audit trail (append-only):** every alert action, rule change, handover note, report view and each user's first sign-in of the day is recorded. It's visible to supervisors and admins on the **Audit trail** page, and copied to `/var/log/sentinel/audit.jsonl` for the SIEM.
- **Protections:**
  - The service listens on localhost only.
  - nginx passes the signed-in user together with a **shared secret** (`/etc/nginx/sentinel-soc-proxy.conf`, generated from `SOC_PROXY_SECRET`), so other local processes can't impersonate users.
  - Requests that change data need a custom header and a same-origin `Origin` (CSRF protection).
- **For production:** replace basic auth with your directory or SSO in nginx (LDAP, Kerberos or client certificates). The service only needs nginx to set `$remote_user`.

**4. Detection rules**
- Each rule matches events (by type, outcome, minimum severity, message regex or asset regex) and fires when **N events occur within W seconds**, counted per group (source IP, asset, user).
- Defaults:
  - brute-force sign-ins (5 in 2 min per asset + source)
  - password spraying (20 in 10 min per source)
  - scan bursts (30 blocked in 5 min per source)
  - any critical event
  - high-severity detections
  - privilege changes
  - cleared audit logs
- Admins can switch rules on and off, change severity and tune thresholds on the **Detection rules** page; changes are audited.
- New rules go in `/var/lib/sentinel/rules.json` (same format as `/opt/sentinel/bin/rules.default.json`). Run `systemctl restart sentinel-soc` afterwards.
- On upgrade, new default rules are **added** to your `rules.json` automatically; your own changes are kept.

**5. Shift handover and reports**
- **Reports & handover** covers the last 12 hours, 24 hours, 7 days or 30 days. It includes:
  - new, resolved and open alerts
  - **mean time to acknowledge** and **mean time to resolve**
  - alerts by severity, top alert sources and most-affected assets
  - events by type and top threat origins
  - open alerts with their assignees
  - shift handover notes
- **Print / PDF** gives a clean A4 report for commanders. **JSON** exports the data.

**Running it:**
- Status and logs: `systemctl status sentinel-soc`, and `journalctl -u sentinel-soc -f` for alerts as they're raised.
- Check the configuration: `sudo -u sentinel python3 /opt/sentinel/bin/socd.py --check-config` (with `soc.env` loaded).
- **Data location:** SQLite at `/var/lib/sentinel/soc.db`. Back it up with `/etc/sentinel`.
- **Retention:** raw events are kept for `SOC_RETENTION_DAYS` (default 30). Alerts, cases and the audit trail are kept.
- **Upgrading:** if the installer reports that it kept your `sentinel.conf`, merge `sentinel.conf.new` into it. The `/api/` routes are required.

## 8a. Asperiq encryptors and other encryption equipment
The SOC service has a **device profile** for Asperiq equipment: IQN network encryptors (e.g. IQN-4500 / IQN-4700), the IQS series, the central management system and IQ Connect (mobile). It recognises the devices, maps their messages to events and raises encryptor-specific alerts.

> **Draft mapping.** Asperiq's log formats are not public, so the patterns were written from common encryptor wording, without real samples. Messages that are not understood are **kept as raw text** and listed under **Data sources → Connected devices → Unmapped events**. Use **Copy for tuning**, and send those lines so the patterns can be refined. Nothing is lost while the mapping is tuned.

**Steps**
1. **Tell Nightwatch which devices are which.** Edit `/etc/sentinel/devices.json` and list the addresses the devices send from (single IPs or networks):
   ```json
   {"asperiq": {"peers": ["192.0.2.10", "192.0.2.64/28"], "names": {"192.0.2.10": "iqn-hq-01"}}}
   ```
   - Sender address is the most reliable match. Hostnames starting `iqn-`, `iqs-`, `iqm-`, `iqc-` and messages mentioning Asperiq / IQN / IQS / IQ Connect are also recognised.
   - Changes are picked up within 10 seconds; no restart needed.
2. **Syslog:** on each encryptor and on the management system, set the remote syslog server to `sentinel-server`, port `5514` (UDP or TCP). Include security / audit / alarm categories.
3. **SNMP traps:**
   - Set `SOC_SNMP_COMMUNITIES=<community>` in `/etc/sentinel/soc.env` and restart `sentinel-soc`. Traps with any other community are dropped and counted as rejected.
   - On the devices, send **SNMP v2c** (or v1) traps to `sentinel-server`, port `1162`.
   - If a device can only send to port 162, redirect it: `firewall-cmd --permanent --add-forward-port=port=162:proto=udp:toport=1162`.
   - Standard traps are understood: coldStart / warmStart (restart), linkDown / linkUp and authenticationFailure. Vendor-specific traps are stored with their OID and values (unmapped) until the vendor MIB is mapped.
   - **SNMPv3 is not supported** by this receiver. Keep v2c on the management network only, or rely on syslog.
4. **Check:** open **Data sources**. The devices appear under **Connected devices** with product, protocol, event count and unmapped count.

**Alerts raised for encryptors** (all tunable on the **Detection rules** page)

| Rule | Severity | Fires on |
|---|---|---|
| Encryptor tamper / zeroise | critical | tamper, enclosure open, keys zeroised or erased |
| Encryption bypass / plaintext mode | critical | bypass or clear-text mode, encryption disabled |
| Cryptographic self-test failure | critical | KAT / RNG / integrity / FIPS self-test failed |
| Encrypted tunnel down | high | tunnel / peer / SA down, lost, unreachable, dead-peer timeout |
| Repeated key-exchange failures | high | 3 key-exchange or rekey failures within 10 min |
| Mobile secure client compromised | high | IQ Connect device lost, stolen, wiped, revoked, rooted or jailbroken |
| Hardware fault | high | fan, temperature, PSU, HSM or battery fault |
| Interface down (SNMP) | high | linkDown trap |
| Certificate problem on encryptor | medium | certificate expiring, invalid or revoked; CRL failure |
| Encryptor configuration change | medium | configuration, policy or firmware change: confirm it was approved |
| Security device restarted | medium | reboot, power loss, cold/warm start |

- Admin sign-in failures on the devices feed the normal brute-force rules.
- Routine messages (tunnel up, rekey done, self-test passed) are recorded as **Encryption** events without alerts.

**Tuning the mapping**
- The shipped profile is `/opt/sentinel/bin/profiles.default.json` (replaced on upgrade).
- Put your version in **`/etc/sentinel/profiles.json`** (same format). A profile with the same `id` (`asperiq`) replaces the shipped one. It's reloaded within 10 seconds.
- Each rule is a case-insensitive regular expression with a `type` (crypto, detection, auth, policy, health), an `outcome` (used by the detection rules) and a `severity`. Rules are tried in order and the first match wins. Named groups `(?P<user>...)`, `(?P<src_ip>...)` and `(?P<peer>...)` fill those fields.
- To recognise vendor SNMP traps, add the enterprise OID under `snmp_oid_prefix` (in the profile or in `devices.json`), then add rules matching the trap OID or values.

## 9. Using the encryption features
Open **Encryption** in the app. Everything happens inside the user's browser, and nothing is uploaded to the server.
- **Passphrase mode:** encrypt a message or file with a shared passphrase. Send the encrypted block or `.sntl` file one way, and the passphrase another way (in person, or by phone).
- **Public-key mode:**
  1. Each user creates a key pair (name + key passphrase) and shares the **public key** block.
  2. Each user adds colleagues' public keys only after checking the **fingerprint** in person or by phone.
  3. You can then encrypt to a colleague's key; only their private key can decrypt it.
- **Algorithms:** AES-256-GCM (authenticated: any tampering is detected). Passphrase mode derives the key with PBKDF2-HMAC-SHA-256 (600,000 iterations). Public-key mode uses ECDH P-384 with HKDF-SHA-256. All of it runs on the browser's built-in Web Crypto implementation, with no third-party crypto code.
- **Where keys live:** private keys are stored in the browser only in encrypted form, and stay unlocked in memory for at most 10 minutes. **Clearing browser data deletes the key pair.** Users should export a backup (Settings → Data → Export backup; the private key inside stays encrypted) and keep it somewhere safe.
- Files up to 512 MB.

## 10. Docker option
On a machine with internet access:
```sh
docker pull nginx:1.27-alpine && docker pull python:3.12-alpine
docker save -o sentinel-images.tar nginx:1.27-alpine python:3.12-alpine
```
Transfer `sentinel-images.tar` with the bundle. Then, on the server:
```sh
docker load -i sentinel-images.tar
cd sentinel-<version>/deploy/docker
cp ../config.json etc/config.json; cp ../monitors.example.json etc/monitors.json; cp ../sentinel.env.example etc/sentinel.env
# edit etc/monitors.json and etc/sentinel.env (set ALERT_SYSLOG=0), put tls/sentinel.crt + tls/sentinel.key in etc/
HTPASSWD=etc/htpasswd sh ../add-user.sh alice
docker compose up -d
```

## 11. Operations
- **Upgrade:** unpack the new bundle and run `sudo sh deploy/install.sh` again.
- **Backup:** `/etc/sentinel` (configuration, users, roles, certificates), `/var/lib/sentinel/soc.db` (cases, events, audit) and `/var/lib/sentinel/status.json`. For a consistent copy of the database while it's running, use `sqlite3 /var/lib/sentinel/soc.db ".backup /backup/soc.db"`. Users' encryption keys live in their own browsers and are not on the server.
- **Uninstall:**
  ```sh
  systemctl disable --now sentinel-monitor sentinel-soc
  rm -rf /opt/sentinel /etc/sentinel /var/lib/sentinel /var/log/sentinel \
         /etc/systemd/system/sentinel-monitor.service /etc/systemd/system/sentinel-soc.service \
         /etc/nginx/conf.d/sentinel.conf /etc/nginx/sentinel-headers.conf /etc/nginx/sentinel-soc-proxy.conf
  userdel sentinel
  ```

## 12. Security notes for this proof of concept
- **This is a proof of concept.** It has not been through security accreditation or penetration testing. Do not use it for classified or official-secret material until it has passed your organisation's approval process.
- **Logins** use HTTP basic authentication over TLS. For production, integrate with your directory or SSO (for example nginx with LDAP/Kerberos, or client certificates/PKI cards) and enforce MFA.
- **Crypto validation:** the encryption runs on the browser's native Web Crypto. If you need FIPS 140-validated or nationally certified cryptography, run browsers and operating systems in their validated modes, and have the design reviewed by your crypto authority.
- **Browser monitors** (Assets page, "Browser monitors" section) run only while the app is open and are stored per device. The **24/7 server monitor** is the authoritative source.
- **Shared triage needs the SOC service.** With `sentinel-soc` running, alerts, cases and notes are shared and audited. Without it, as on the public demo, triage is stored in each operator's browser.
- **Capacity:** the SOC service is sized for a proof of concept, up to roughly a few hundred events per second into a single SQLite database. Load-test with your real log volume before production. For high volumes, put a dedicated SIEM or log pipeline in front and forward only security-relevant events.
- **What is logged:**
  - the web server keeps standard nginx access logs
  - the event log stays in each user's browser
  - the monitor's alert log is on the server
  - passwords, passphrases and encrypted content are never logged
