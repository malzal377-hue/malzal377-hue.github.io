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
- **Wallet:** pills at the top switch between 🏦 Accounts, 📈 Investments, 🔄 Recurring, 🎯 Goals and 🐷 Budgets.
  *Accounts* shows Net Assets (spending accounts minus credit card debt) and your banks, e-wallets, cash and credit cards as a stack
  of coloured cards; credit cards show the next statement and due dates. *Investments* shows total value, invested vs gain,
  allocation (Retirement, Funds, Stocks, ETFs, Cash) and each investment with its gain %; **Update prices** records what each is
  worth today. The 👁 button hides amounts. Card colours follow the bank name (Maybank, CIMB, TNG, GXBank, UOB, Public Bank…)
  or can be picked when editing an account. Plan is reached from these pills or Home.
- **Activity:** month-by-month list grouped by day, search, filters by type and category; tap to edit, delete with undo.
- **Stats** (Month / 3 mo / 6 mo / 1 year): income, expenses, net saved, savings rate with change vs the previous period;
  cash-flow bars, spending-by-category donut with table, net-worth trend, daily-spending heatmap, average spend by weekday,
  automatic insights and the largest expenses. Charts have hover/tap tooltips and a table view.
- **Month by month:** on Stats → Month, use ‹ › to open any past month (every number and chart follows it), and the
  *Month by month* table lists income, expenses, net and savings rate for the last 12 months with averages; tap a month to open it.
- **Plan:** monthly budgets per category with pace tracking, and savings goals with monthly amount needed.
- Expenses, income and transfers between accounts (cash, bank, credit card, savings, e-wallet, investment).
- **Import bank statements (PDF):** add past months at once from a bank or credit-card e-statement. The PDF is read on the device
  (never uploaded); password-protected statements are supported. Each row is shown for review with a suggested category,
  duplicates are unticked, and the account balance can be set to match the statement's closing balance.
- **Your own categories:** add spending or income categories (for example a person such as Jenny, a pet or a hobby) with an icon,
  from Settings → Categories, Plan → Categories, or the ＋ New tile when adding a transaction. Rename or delete them at any time
  (deleting moves their transactions to Other). In Stats they get their own slice in Spending by category (colours go by size; only real Other spending and anything beyond eight categories share the grey slice).
  Each category has **match words** (by default its name): notes such as “DuitNow Transfer JENNY” or “IBG to Jenny” go to Jenny
  when importing statements or typing a note, and Settings → Categories offers to move earlier matching transactions (with undo).
- **People you send money to:** Settings → Categories → **＋ Add people** (e.g. `Jenny Ratna, Malik Faizal, Baharudin`). Names found in
  your transfer notes (DuitNow, IBG, Instant/Fund Transfer…) are suggested. Each person is a spending category matching their full name;
  an existing category with the first name (Jenny) becomes the full name and keeps its transactions. Earlier transfers can be moved in one
  step, and Stats shows **Transfers to people** with each person's total for the period; tap a person to see their transfers.
  Names match in any order (“Ratna Jenny”). If past transfers are written differently, use **🔍 Find transactions** on the category:
  search any part of the note (e.g. `ratna`) across every month, tick the rows and move them; it can also add that word as a match word.
  Rows recorded as a transfer to one of your accounts can be moved too and become spending.
- **Re-organise from bank statements:** Home → *N transactions can be sorted automatically → Review* (also Settings and Settings → Categories).
  Every imported transaction in Other is checked against bank, shop, telco and bill words (Malaysian first), your match words and people,
  names in transfer notes (new people are created), and notes you have already categorised the same way. A preview groups the changes;
  untick any group, apply, undo. Optionally re-checks imported transactions that already have a category (never your own categories).
  Built-in categories now include Cash withdrawal, Bank fees and Loans & cards.
- **Sort Other:** Home shows *N transactions are in Other → Sort* (also Settings → Categories → 🗂️ Sort transactions in Other).
  Everything in Other is grouped by its note (numbers ignored); pick a person, ＋ New person, or any category per group and move them all
  at once, with undo. Rows wrongly marked as income can be sent to a person or spending category and become spending.
- **Recurring transactions (monthly bills):** set *Repeat* when adding a transaction, or Wallet → 🔄 Recurring → ＋ Add recurring.
  Rules repeat every week, month (a day such as the 1st; short months use their last day) or year, optionally until an end date.
  *Auto* rules add the transaction on its date when the app is opened (missed dates are caught up, never duplicated);
  *Ask me* rules wait on Home → Upcoming bills with **Paid** / **Skip**. Home shows the next 30 days of bills and income,
  Plan shows fixed costs per month, and **Looks recurring** suggests rules from bills that appeared in most of the last 4 months.
  Pause, resume (no back-filling) or delete a rule at any time; past transactions are kept.
- 15 currencies, dark and light glass themes, JSON backup/restore, CSV export, sample data.

## How statement import works
`statement.js` groups the PDF's text into lines and columns, then treats a line that starts with a date and carries an amount as a transaction
(dates like `01/10/2026`, `01/10/26`, `01/10`, `01 Oct 2026`, `01 OCT`, Malay month names too; follow-on lines extend the description).
Whether money came in or went out is taken from, in order: a `CR`/`DR` or `+`/`-` marker, the change in the running balance, the
Debit/Credit (Withdrawal/Deposit) column the amount sits under, then keywords. Rows decided by keywords alone are flagged for checking.
Scanned (image-only) statements cannot be read.

## Updating the app
The installed app updates by itself: it always loads the newest files when it is online and keeps a copy for offline use.
After a new version is published, open the app (close it fully and reopen if it was in the background). It shows a
*New version is ready → Update* prompt, and Settings → *App version* → **Check for updates** checks on demand.
Your data stays on the device and is not touched by updates. Nothing needs to be reinstalled.

When releasing: bump `APP_VERSION` / `WHATS_NEW` in `app.js`, `version.json`, and `VERSION` in `sw.js` together.

## Files
| File | Purpose |
|---|---|
| `index.html` | App shell |
| `app.css` | Glass theme (dark + light) |
| `app.js` | Data, screens, forms, demo data |
| `charts.js` | Small SVG chart kit (bars, line, donut, tooltips) |
| `statement.js` | Bank statement PDF reader: finds transaction rows, money in/out, categories |
| `vendor/pdfjs/` | [pdf.js](https://github.com/mozilla/pdf.js) 6.5.438 (Apache-2.0), loaded only when importing |
| `sw.js` | Offline cache — bump `VERSION` when releasing changes |
| `manifest.webmanifest`, `icons/` | Install metadata and icons |

## Publishing to Google Play / App Store (optional)
The PWA needs no store. To ship store builds, wrap this folder with [Capacitor](https://capacitorjs.com):
`npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios`, `npx cap init Aurum com.example.aurum --web-dir finance`,
then `npx cap add android` / `npx cap add ios`. Android builds in Android Studio; iOS needs a Mac with Xcode and an Apple Developer account.
