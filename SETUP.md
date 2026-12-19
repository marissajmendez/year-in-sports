# Your Year in Sports — setup

## Deploy (Vercel)
Import this folder. Build Command `npm run build`, Output Directory `dist` (already set in `vercel.json`).
Referral links work two ways: `yoursite.com/?code=FRIENDS25` or `yoursite.com/r/FRIENDS25`.

## Connect the Google Sheet (≈5 min)
1. New Google Sheet → Extensions → Apps Script → paste `apps-script/Code.gs`.
2. Project Settings → Script properties → add `ADMIN_KEY` = a long password only you know.
3. Run `setupAndTest` once from the editor (approve permissions). It creates three tabs: **Orders**, **Settings**, **Codes**.
4. Deploy → New deployment → Web app → Execute as **Me**, Who has access **Anyone** → copy the URL.
5. Paste it into `orderEndpoint` in `public/config.js`, redeploy.
6. **Every time you edit Code.gs you must Deploy → Manage deployments → Edit → New version**, or the live URL keeps running the old code.

## Where things live
| What | Where |
|---|---|
| Price, shipping cost, open/paused, auto-pause limit, max stickers | **Settings** tab (or Admin page → Shop controls) |
| Discount codes (FRIENDS25 = 25%), on/off, expiry | **Codes** tab (or Admin page) |
| Orders, prices charged, status | **Orders** tab |
| Venmo handle, photos, intro, specs, care, policies, turnaround | `public/config.js` |

**Reserve (pre-order) mode.** In the Settings tab set `RESERVE_MODE` = TRUE. People then reserve with no payment: price is `RESERVE_PRICE` (crossed-out `RESERVE_FULL_PRICE`), `RESERVE_DEADLINE` is shown as "until ...", `RESERVE_PRICE_POINTS` are the gut-check prices on the form (the pick is saved in the Orders tab "Price point" column and tallied on the Admin page), free shipping at `FREE_SHIP_MIN`+ bottles and a bonus at `BONUS_MIN`+ (`BONUS_TEXT`). Discount codes are ignored while it is on. Reserved rows have status **Reserved**; when you ask for payment, mark them Paid on the Admin page as usual. Set `RESERVE_MODE` = FALSE to go back to normal ordering.

The browser never decides prices: the script recomputes price, discount and shipping from the Settings/Codes tabs for every order.

## Statuses
Payment pending → Paid → On sheet → Printed → Shipped (or Cancelled). Customers see "Order submitted / Payment pending / Payment received". Marking an order **Paid** stamps the time. The gang-sheet page ticks **only Paid** orders by default.

## Gang sheet — `/admin.html`
Enter the admin key (kept for that browser tab only; 5 wrong tries locks it for 15 minutes). Tick orders → sheet builds at 22" wide, getting taller as you add orders → download PNG (transparent, 300 dpi) → upload to Ninja Transfers.

## Security notes
- Admin data is only returned to POST requests with the key; public GET returns price/open/code-check only.
- Cells that start with `= + - @` are neutralized (spreadsheet formula injection).
- Honeypot field, 5-orders-per-email-per-hour limit, length limits and sticker-count check run on the server.
- Keep the Google Sheet itself private (don't "share to anyone with the link"): it contains names, emails and addresses.
- Anyone who knows the `/admin.html` URL still needs the key. Don't reuse a password.

## Run the tests
`npm test` runs the backend under a stand-in for Google's services (35 checks: pricing, codes, expiry, pause, cap, lockout, injection).

## Pay what you want + charity (December 2026)
New Settings rows (they work with their defaults even if the rows are missing; add a row to change one):
`PAY_WHAT_YOU_WANT` (TRUE), `SUGGESTED_PRICE` (45), `COST_PER_BOTTLE` (25), `CHARITY_NAME` (Gazelle Foundation), `CHARITY_URL`, `CHARITY_END` (2027-01-15).
- Buyers type their own price per bottle; discount codes and PRICE are not used while it's on.
- In admin, type what actually arrived in Venmo next to **Mark paid**. Blank = the total due.
- Donation per paid order = received − shipping − COST_PER_BOTTLE × bottles (never below 0). Orders placed after CHARITY_END don't count, and the charity text disappears.
- The site shows the running total (totals only). Admin shows the amount to transfer, a per-order breakdown, and **Email thank-yous** (once; it asks before sending again).
- Preview the whole flow without placing a real order: add `?demo` to the site address.
