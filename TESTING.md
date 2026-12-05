# Pre-launch checklist

## Already automated (re-run any time with `npm test`)
- [x] $100 / FRIENDS25 → $75 / pickup free / ship +$8 → $83 (and $108 without a code)
- [x] Valid, invalid, expired, deactivated, future-dated codes
- [x] Tampered browser prices are ignored
- [x] Shipping order requires address; pickup doesn't
- [x] Too many stickers refused; pause and auto-pause block orders
- [x] Wrong admin key refused; lockout after 5 tries; formula injection neutralized
- [x] Failed network submit can't show the success screen (browser-tested)

## Needs you (can't be done from here)
1. **Connect the real Sheet** (SETUP.md) and place a test order from your phone. Confirm: row appears in Orders, you get the owner email, the customer email arrives, and the Venmo button opens Venmo with amount + "Order YS-xxxx".
2. **Real Venmo payment** of $1–2 (temporarily set PRICE to 1 in Settings) → mark Paid in admin → confirm it flips on the gang-sheet page.
3. **Real Apps Script behavior** — the tests use a stand-in. Specifically confirm: the order POST returns success in Safari and Chrome, and the confirmation screen only appears after the row exists.
4. **Produce one bottle** from a downloaded gang-sheet PNG at Ninja Transfers: check print quality, sticker sizes on the bottle vs. the 3D mockup, material cost, and hands-on minutes. Then confirm or change: price ($100), MAX_STICKERS (14), turnaround (10 business days), shipping ($8).
5. **Fill in `public/config.js`**: bottle capacity and material (hidden until filled), your contact email, and review the cancellation/refund/replacement wording.
6. Test on a real iPhone and an Android phone (sticky bottle, keyboard covering fields, Venmo deep link).
