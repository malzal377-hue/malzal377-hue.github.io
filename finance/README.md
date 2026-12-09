# Aurum — Personal Finance

An installable web app (PWA) for personal finance, with a glass-style interface and financial statistics.
It runs on **Android** and **iPhone/iPad** from one codebase, works offline, and keeps all data on the device.

Live: `https://malzal377-hue.github.io/finance/`

## Install on a phone
- **Android (Chrome):** open the link → tap **Install** (the ⤓ button in the top bar, or menu → *Install app*).
- **iPhone/iPad (Safari):** open the link → **Share** → **Add to Home Screen**.

It then opens full-screen with its own icon, like a native app.

## Features
- **Home:** net worth with 30-day sparkline, income / spent / saved for the month (compared with the same days last month), accounts, recent activity, budget status.
- **Activity:** month-by-month list grouped by day, search, filters by type and category; tap to edit, delete with undo.
- **Stats** (Month / 3 mo / 6 mo / 1 year): income, expenses, net saved, savings rate with change vs the previous period;
  cash-flow bars, spending-by-category donut with table, net-worth trend, daily-spending heatmap, average spend by weekday,
  automatic insights and the largest expenses. Charts have hover/tap tooltips and a table view.
- **Plan:** monthly budgets per category with pace tracking, and savings goals with monthly amount needed.
- Expenses, income and transfers between accounts (cash, bank, credit card, savings, e-wallet, investment).
- 15 currencies, dark and light glass themes, JSON backup/restore, CSV export, sample data.

## Files
| File | Purpose |
|---|---|
| `index.html` | App shell |
| `app.css` | Glass theme (dark + light) |
| `app.js` | Data, screens, forms, demo data |
| `charts.js` | Small SVG chart kit (bars, line, donut, tooltips) |
| `sw.js` | Offline cache — bump `VERSION` when releasing changes |
| `manifest.webmanifest`, `icons/` | Install metadata and icons |

## Publishing to Google Play / App Store (optional)
The PWA needs no store. To ship store builds, wrap this folder with [Capacitor](https://capacitorjs.com):
`npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios`, `npx cap init Aurum com.example.aurum --web-dir finance`,
then `npx cap add android` / `npx cap add ios`. Android builds in Android Studio; iOS needs a Mac with Xcode and an Apple Developer account.
