# Sentinel Security Monitor

A static, installable (PWA) cybersecurity monitoring app. Everything runs in the browser; data stays in `localStorage` on the device.

Live at `/sentinel/` on this site.

## Features
- **Dashboard**: threat level, device score, monitor status with response-time sparklines, alert counts, and recent events.
- **Uptime monitors**: probe websites every 30 s to 15 min, and mark each one UP, SLOW or DOWN. A change of state raises an alert and, optionally, a system notification.
- **Device audit**: checks HTTPS/secure context, tracking opt-out (GPC/DNT), passkey support, browser engine, site permissions (camera, mic, location…), WebRTC exposure and storage persistence, and combines them into a score.
- **Password lab**: entropy and crack-time estimate, weak-pattern detection, a breach check through the Have I Been Pwned k-anonymity API (only 5 hash characters leave the device), and a passphrase generator.
- **URL scanner**: phishing heuristics that never open the link, covering IP hosts, punycode, `@` tricks, risky TLDs, shorteners, brand impersonation (including Malaysian banks and agencies) and executable downloads.
- **File integrity**: SHA-256 baselines, with tamper detection when a file is re-checked and verification of downloads against published checksums.
- **Event log**: filterable and searchable, with CSV/JSON export.
- **Settings**: notifications, slow-response threshold, theme, and backup/restore/erase.

## Limitations
- Monitoring only runs while the app is open. Browsers keep background tabs and service workers from polling.
- Cross-origin responses are opaque to browsers. "UP" means the host answered; HTTP status codes and certificate details can't be read.
- An `https` page can't check plain `http://` targets (mixed content), so those show DOWN.
