# ATM Nightwatch

**ATM Nightwatch** (code name *Sentinel*, served from `/sentinel/`) is a security operations console with monitoring and encryption. It is an installable web app (PWA), and everything runs in the browser; data stays on the device.

Sentinel runs in two ways:
- **Public demo**: `/sentinel/` on this site, with 24/7 checks run by GitHub Actions.
- **Self-hosted on a private network**: fully offline, with a monitoring service on your own server. Build the deployment bundle with `sh sentinel/deploy/make-bundle.sh`, then follow [`deploy/DEPLOY.md`](deploy/DEPLOY.md).

## Features
- **Security console layout**: sidebar navigation, breadcrumbs, search (Ctrl/⌘ K), a notification bell, and a monitor heartbeat with the operator's name in the sidebar.
- **Overview**:
  - 4 KPI cards (health checks, failures, active alerts, monitored assets) with trend sparklines and real comparisons against the previous period
  - a 1-hour, 24-hour or 7-day time range
  - the asset map, the live event feed, recent alerts, device posture, and shortcuts to the tools
- **Asset map**: an offline dotted world map (`map.js` + `geo-land.js`; Natural Earth data, no map tiles).
  - Sites are placed by town name or coordinates, coloured by live status, and linked to a monitoring hub.
  - Pan, zoom and pinch are supported, and a location activity table lists each site.
- **Event stream**: server monitor events, imported security-log events and this device's activity in one stream. Filter by severity, source, event type or text, browse 40 per page, click any event for full details, and export as CSV or JSON.
- **Security-log import**: load a JSONL export from a firewall, IDS, VPN or authentication system, or **watch a file live** (desktop Chrome/Edge). Logs become events, high and critical findings become alerts, assets are listed, and blocked threats appear on the map as routes from `origin` to `city`. Use **Download sample** under Data sources for the format.
- **Threat map**: your sites and their health, plus threat origins and routes taken from blocked events in the logs.
- **SOC service** (self-hosted, `server/socd.py`):
  - central log collection (syslog UDP/TCP, SNMP v1/v2c traps, a token-protected ingest API, file tail)
  - **device profiles** for encryption equipment: Asperiq IQN / IQS encryptors, central management and IQ Connect (draft mapping; tamper, bypass, self-test, tunnel and key-exchange alerts). See `deploy/DEPLOY.md` §8a
  - a detection rules engine
  - **shared alerts and cases** with assignees, timelines and comments
  - **roles** (viewer, analyst, supervisor, admin) with an append-only **audit trail**
  - **shift reports and handover** with time-to-acknowledge and time-to-resolve, printable as PDF

  The web app finds the service automatically and adds the SOC pages. See `deploy/DEPLOY.md` §8.
- **Demo workspace**: simulated Malaysian sites, monitor results and log events for presentations. It is clearly marked **DEMO DATA** and never mixes with real data; turn it on or off under Data sources.
- **Detail popups**: click an alert or event to see every field, then acknowledge, resolve or add a note.
- **KPI cards** link to the matching filtered list.
- **Display settings**: map animation on or off, timestamps in local time or UTC, and dark or light mode.
- **Alerts**: outages, certificate expiry, file-integrity changes, key-unlock failures and weak device posture, each with a severity. Operators can acknowledge, resolve and add notes.
- **Assets**: server-monitored assets (type, site, criticality, group, response time, uptime, TLS, trend) plus browser monitors, which can be given a site and criticality.
- **Data sources**: the health and configuration of every feed.
- **Device audit**: checks HTTPS/secure context, tracking opt-out (GPC/DNT), passkey support, browser engine, site permissions (camera, mic, location…), WebRTC exposure and storage persistence, and combines them into a score.
- **Password lab**: entropy and crack-time estimate, weak-pattern detection, a breach check through the Have I Been Pwned k-anonymity API (only 5 hash characters leave the device), and a passphrase generator.
- **URL scanner**: phishing heuristics that never open the link, covering IP hosts, punycode, `@` tricks, risky TLDs, shorteners, brand impersonation (including Malaysian banks and agencies) and executable downloads.
- **Encryption**: end-to-end encryption of messages and files in the browser.
  - Passphrase mode: AES-256-GCM, with the key derived by PBKDF2-SHA-256 (600k iterations).
  - Public-key mode: ECDH P-384 and HKDF, with fingerprints to verify contacts' keys and private keys stored only in encrypted form.
- **File integrity**: SHA-256 baselines, with tamper detection when a file is re-checked and verification of downloads against published checksums.
- **Event log**: filterable and searchable, with CSV/JSON export.
- **Settings**: notifications, slow-response threshold, theme, and backup/restore/erase.

## 24/7 monitoring with email alerts

`.github/workflows/sentinel-monitor.yml` runs `sentinel/cloud/check.py` on GitHub Actions every ~5 minutes, around the clock, even when your devices are off. The checker reads real HTTP status codes, response time, an optional keyword on the page and SSL certificate expiry. It publishes `status.json` to the `sentinel-data` branch, which the app shows under **Monitors → 24/7 cloud monitors**. It also emails you when:
- a site fails 2 checks in a row (DOWN)
- a site comes back (RECOVERED, with how long it was down)
- a site is still down (a reminder every 6 hours)
- an SSL certificate expires within 14 days

### Setup
1. Merge into `main`. GitHub only runs scheduled workflows from the default branch.
2. **Create an email password.** For Gmail, turn on 2-Step Verification, then create an *App password* at <https://myaccount.google.com/apppasswords>. Your normal Gmail password won't work.
3. **Add repository secrets** under *Settings → Secrets and variables → Actions → New repository secret*:

   | Secret | Value |
   |---|---|
   | `SMTP_USERNAME` | the Gmail address that sends the alerts |
   | `SMTP_PASSWORD` | the 16-character app password |
   | `ALERT_EMAIL_TO` | where alerts go (comma-separate several addresses) |
   | `SMTP_SERVER` | optional; defaults to `smtp.gmail.com` (Outlook: `smtp.office365.com`) |
   | `SMTP_PORT` | optional; defaults to `465` (use `587` for STARTTLS, e.g. Outlook) |

4. **Test it:** go to *Actions → Sentinel 24/7 monitor → Run workflow*, tick **Send a test email**, and run.
5. **Choose your sites** by editing `sentinel/monitors.json`:
   ```json
   { "name": "My shop", "url": "https://example.com/", "keyword": "Add to cart",
     "expect_status": 200, "timeout": 15, "slow_ms": 3000, "confirm_failures": 2, "enabled": true }
   ```
   Only `url` is required. `keyword` raises an alert if that text disappears from the page, which can reveal defacement or a broken deploy. `defaults` at the top applies to every monitor.

Without the secrets, the workflow still runs and records status but sends no email (dry-run). If sending an email fails, the run is marked failed (GitHub emails the repository owner about failed runs), and the alert is retried on the next run.

**Notes:** GitHub can delay scheduled runs by a few minutes when it is busy. On public repositories, GitHub pauses scheduled workflows after 60 days without repository activity, and emails you first; re-enable them from the Actions tab. `status.json` is public, like the rest of the repository.

## Limitations
- Browser monitors only run while the app is open. Use the 24/7 cloud monitor for round-the-clock checks.
- Cross-origin responses are opaque to browsers. "UP" means the host answered; HTTP status codes and certificate details can't be read.
- An `https` page can't check plain `http://` targets (mixed content), so those show DOWN.

## Project layout
| Path | Contents |
|---|---|
| `index.html`, `app.js`, `crypto.js`, `map.js`, `geo-land.js`, `demo.js`, `app.css`, `sw.js`, `fonts/` | The web app. `crypto.js` is the encryption engine (Web Crypto only). `map.js` is the offline map renderer, with its list of known places. `geo-land.js` is the land outline data. `demo.js` generates the demo workspace. `fonts/` holds Inter (SIL Open Font License, licence file included) |
| `tools/land.js` | Regenerates `geo-land.js` from world-atlas (Natural Earth) |
| `config.json` | Deployment settings for the public demo. A self-hosted server uses `/etc/sentinel/config.json` instead |
| `server/socd.py`, `server/rules.default.json` | The SOC service and its default detection rules |
| `server/profiles.default.json` | Device profiles: vendor log mapping (Asperiq encryptors, draft) |
| `cloud/check.py` | The 24/7 monitor, using only Python's standard library. Used by GitHub Actions and by the self-hosted service |
| `monitors.json` | Targets for the public demo's GitHub Actions monitor |
| `deploy/` | Self-hosted kit: installer, nginx and systemd configs, Docker option, bundle builder and `DEPLOY.md` |

Keep organisation-specific settings, such as internal hostnames, IP addresses and recipients, only on the server in `/etc/sentinel`, never in this public repository.
