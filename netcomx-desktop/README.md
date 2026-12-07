# NetcomX Network Designer: desktop app

The desktop edition of [NetcomX](../netcomx/) runs as a normal Windows, macOS or Linux application, with no browser or website needed.

It is the same designer as the web version: topology, optical link budgets, IP plan, resilience, BOM, and import/export, including network-map JSON. It is packaged with Electron and locked down for offline use:
- the app only loads its own bundled files, and every internet request is blocked;
- the page has no access to Node.js or to the file system, apart from the normal Import and Export file dialogs;
- designs are stored on this computer only, in the app's data folder (*Help → About NetcomX* shows where).

This makes it suitable for sensitive network data that must not go near a public website.

## Download
GitHub Actions builds the installers (`.github/workflows/netcomx-desktop.yml`):
- **Every push to `main`** that changes `netcomx/` or `netcomx-desktop/`: open the run in the **Actions** tab and download the artifacts (`NetcomX-Windows`, `NetcomX-macOS`, `NetcomX-Linux`).
- **Releases**: use **Publish release** (see below) and the installers are published on the repository's **Releases** page.

| System | File | Notes |
|---|---|---|
| Windows 10/11 (x64) | `NetcomX-<version>-win-x64.exe` | Installer, per user; you choose the folder |
| Windows 10/11 (x64) | `NetcomX-<version>-portable.exe` | Runs without installing, for example from a USB stick |
| macOS 12+ (Intel and Apple silicon) | `NetcomX-<version>-mac-universal.dmg` | Drag to Applications |
| Linux (x64) | `NetcomX-<version>-linux-x86_64.AppImage` | `chmod +x` it, then run it |
| Linux (x64) | `NetcomX-<version>-linux-x64.tar.gz` | Unpack and run `netcomx-desktop` |

### Opening unsigned builds
The builds are not code-signed with a paid certificate, so the operating system warns the first time you open them:
- **Windows**: SmartScreen says "Windows protected your PC". Click **More info → Run anyway**.
- **macOS**: if macOS says the app can't be opened, or that it is damaged, run this once in Terminal after copying the app to Applications:
  ```bash
  xattr -cr "/Applications/NetcomX Network Designer.app"
  ```
  Alternatively, right-click the app, choose **Open**, then confirm.

Add a code-signing certificate later (CSC_LINK / CSC_KEY_PASSWORD secrets for Windows, Apple Developer ID and notarisation for macOS) to remove these warnings.

## Moving designs between the web and desktop apps
Both apps keep designs in their own storage. To move one, use **Export → Design file (JSON)** in one app and **Import** in the other.

## Build it yourself
Requirements: Node.js 20 or later.
```bash
cd netcomx-desktop
npm ci
npm start        # run in development
npm run dist     # build installers for the current OS into dist/
```
`npm run copy-app` copies the web app from `../netcomx` into `app/` before every start or build. The desktop app therefore always ships the same code as the site, and there is nothing to keep in sync by hand. Each OS builds its own installers: Windows on Windows, macOS on a Mac. The workflow does all three.

| File | Purpose |
|---|---|
| `main.js` | Electron main process: `app://` scheme for the bundled files, security lock-down, menu, window state |
| `scripts/copy-app.js` | Copies `../netcomx` into `app/` |
| `build/icon.png` | Application icon (1024 px), converted per OS at build time |
| `package.json` | Version, dependencies and electron-builder settings |

## Publishing a release
1. Set `version` in `package.json` (e.g. `1.0.1`) and merge the change to `main`.
2. On GitHub, open **Actions → NetcomX desktop build → Run workflow**.
3. Keep the branch on `main`, type the tag `netcomx-v1.0.1` in **Publish release**, and click **Run workflow**.

The workflow builds all three systems. It then creates the tag on that `main` commit and publishes a Release with every installer. It stops before building if:
- the tag doesn't look like `netcomx-v1.2.3`;
- the tag doesn't match the version in `package.json`;
- the run isn't on `main`.

Running it again with an existing tag replaces that release's installers. Pushing a `netcomx-v*` tag from a clone does the same as the button.
