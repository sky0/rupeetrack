# RupeeTrack — Everyday Expense Tracker (Local PWA Prototype)

A mobile-first, zero-dependency **Progressive Web App (PWA)** for tracking everyday expenses in **₹ (INR)** manually or by **voice**, with **Cash / Credit Card / UPI** payment tracking, a clean **dashboard**, and **intermediate analytics**.

## Features

- **Manual & Voice Entry**: Tap **Voice** to dictate expenses like *"Paid 250 for lunch via UPI yesterday"* or *"1450 for petrol by credit card"*. Automatically extracts amount, payment method, category, date, and title.
- **Payment Method Tracking**: Every expense tracks **UPI**, **Credit Card**, or **Cash** with filter pills and dedicated analytics.
- **Auto-Categorization**: 10 everyday categories (Food & Dining, Groceries, Transport & Fuel, Bills & Utilities, Shopping, Health, Entertainment, Personal Care, Travel, Other).
- **Dashboard**: Total spent (with period-over-period % change), daily average, average ticket size, top category, top payment mode, monthly budget progress bar & burn-rate projection, and recent expenses.
- **Intermediate Analytics**:
  - Interactive Daily / Weekly / Monthly stacked bar chart by payment method
  - Category share donut chart & ranked category stats (count, avg ticket, share)
  - **Category × Payment Method matrix** (click any cell to drill into matching expenses)
  - Weekend vs Weekday spend, Peak Spending Day, Biggest Expense, and Payment Mode Ticket Insights
  - Day-of-week average chart & Amount Share vs Transaction Count Share breakdown
- **Local-First & Portable**: Saved to `localStorage` with CSV export (Excel / Sheets) and JSON backup/restore.

## Run Free on Your iPhone Today (No App Store Fee)

1. Push this `expense-tracker/` folder to any **free HTTPS host**:
   - **GitHub Pages** (free, takes 2 min)
   - **Netlify Drop** / **Cloudflare Pages** (drag & drop this folder)
   - **Firebase Hosting** (no-cost tier)
2. Open the HTTPS URL in **Safari on your iPhone**.
3. Tap **Share** → **Add to Home Screen** → **Add**.
4. Open **RupeeTrack** from your Home Screen — HTTPS unlocks native iOS microphone access for Voice Entry, and `sw.js` caches the app for offline use.

## Publishing to Other Users Later

All persistence is isolated inside `js/storage.js` behind the `storageAdapter` interface (`listExpenses`, `saveExpenses`, `getSettings`, `saveSettings`). To launch for multiple users later, swap `LocalStorageAdapter` for Firebase Auth + Firestore (or Supabase Auth + Postgres) without rewriting the UI.

## Local Preview

```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080`.
