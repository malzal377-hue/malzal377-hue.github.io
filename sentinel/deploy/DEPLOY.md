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
| **sentinel-monitor** (one Python file, standard library only) | Checks targets around the clock and emails alerts. Targets can be HTTPS URLs (status code, response time, page keyword, certificate expiry) or TCP ports (any service) |

## 1. Server requirements
- Linux with systemd: RHEL / Rocky / Alma 8 or 9, Ubuntu 20.04+, or Debian 11+. 1 vCPU, 1 GB RAM and 1 GB of disk are plenty.
- Packages: `python3` (3.8 or newer), `nginx` and `openssl`. All three are in the standard OS repositories or your internal mirror.
- A DNS name for the server (e.g. `sentinel.<your-domain>`) and a **TLS certificate for it from your internal CA**. Browsers only allow the encryption features on HTTPS pages.
- Firewall:
  - inbound 443 (and 80, which only redirects to 443) from user networks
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

## 8. Using the encryption features
Open **Encryption** in the app. Everything happens inside the user's browser, and nothing is uploaded to the server.
- **Passphrase mode:** encrypt a message or file with a shared passphrase. Send the encrypted block or `.sntl` file one way, and the passphrase another way (in person, or by phone).
- **Public-key mode:**
  1. Each user creates a key pair (name + key passphrase) and shares the **public key** block.
  2. Each user adds colleagues' public keys only after checking the **fingerprint** in person or by phone.
  3. You can then encrypt to a colleague's key; only their private key can decrypt it.
- **Algorithms:** AES-256-GCM (authenticated: any tampering is detected). Passphrase mode derives the key with PBKDF2-HMAC-SHA-256 (600,000 iterations). Public-key mode uses ECDH P-384 with HKDF-SHA-256. All of it runs on the browser's built-in Web Crypto implementation, with no third-party crypto code.
- **Where keys live:** private keys are stored in the browser only in encrypted form, and stay unlocked in memory for at most 10 minutes. **Clearing browser data deletes the key pair.** Users should export a backup (Settings → Data → Export backup; the private key inside stays encrypted) and keep it somewhere safe.
- Files up to 512 MB.

## 9. Docker option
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

## 10. Operations
- **Upgrade:** unpack the new bundle and run `sudo sh deploy/install.sh` again.
- **Backup:** `/etc/sentinel` (configuration, users, certificates) and `/var/lib/sentinel/status.json`. Users' encryption keys live in their own browsers and are not on the server.
- **Uninstall:**
  ```sh
  systemctl disable --now sentinel-monitor
  rm -rf /opt/sentinel /etc/sentinel /var/lib/sentinel /var/log/sentinel \
         /etc/systemd/system/sentinel-monitor.service /etc/nginx/conf.d/sentinel.conf /etc/nginx/sentinel-headers.conf
  userdel sentinel
  ```

## 11. Security notes for this proof of concept
- **This is a proof of concept.** It has not been through security accreditation or penetration testing. Do not use it for classified or official-secret material until it has passed your organisation's approval process.
- **Logins** use HTTP basic authentication over TLS. For production, integrate with your directory or SSO (for example nginx with LDAP/Kerberos, or client certificates/PKI cards) and enforce MFA.
- **Crypto validation:** the encryption runs on the browser's native Web Crypto. If you need FIPS 140-validated or nationally certified cryptography, run browsers and operating systems in their validated modes, and have the design reviewed by your crypto authority.
- **Browser monitors** (Assets page, "Browser monitors" section) run only while the app is open and are stored per device. The **24/7 server monitor** is the authoritative source.
- **Alert triage is per device.** Acknowledging, resolving and adding notes is stored in each operator's browser and is not yet shared between operators. Server alerts still resolve automatically when the service recovers, and every alert is emailed and logged to the SIEM. A shared triage service is the next step for production.
- **What is logged:**
  - the web server keeps standard nginx access logs
  - the event log stays in each user's browser
  - the monitor's alert log is on the server
  - passwords, passphrases and encrypted content are never logged
