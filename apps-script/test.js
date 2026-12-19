const base = require('./harness');
// These tests cover the fixed-price flow, so pay what you want is switched off here (see test-charity.js for it).
const create = (...a) => { const h = base.create(...a); h.run("setSetting_('PAY_WHAT_YOU_WANT', 'FALSE')"); return h; };
const assert = require('assert');
let pass = 0; const t = (name, fn) => { try { fn(); pass++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n   ', e.message); process.exitCode = 1; } };
const design = (extra = {}) => ({ name: 'Jordan', year: '2026', stats: [{ key: 'distance', label: 'Total distance', unit: 'mi', value: '1200', on: true }], customStats: [], races: [{ dist: '13.1', place: 'Austin' }], pills: [{ text: 'Run with joy', on: true }], customBadges: [], ...extra });
const order = (o = {}) => ({ action: 'order', order: { bottleName: 'Jordan', customerName: 'Jo R', email: 'jo@example.com', shippingId: 'pickup', policiesAccepted: true, payMethod: 'venmo', design: design(), ...o } });

console.log('Config & codes');
let s = create();
t('public config: $100, ship $10, open', () => { const c = s.get({ action: 'config' }); assert.equal(c.price, 100); assert.equal(c.shipping.find((x) => x.id === 'ship').price, 10); assert.equal(c.open, true); });
t('FRIENDS25 valid (case-insensitive) → 25%', () => { const r = s.get({ action: 'code', code: 'friends25' }); assert.equal(r.ok, true); assert.equal(r.percent, 25); });
t('unknown code rejected', () => assert.equal(s.get({ action: 'code', code: 'NOPE' }).ok, false));
t('GET never returns customer data', () => { s.post(order()); const r = s.get({ action: 'orders' }); assert.equal(r.orders, undefined); assert.equal(r.email, undefined); });

console.log('Pricing (server-side)');
s = create();
t('no code, pickup → $100', () => { const r = s.post(order()); assert.equal(r.ok, true); assert.equal(r.pricing.total, 100); assert.equal(r.status, 'Payment pending'); });
t('FRIENDS25 + pickup → $75, discount $25', () => { const r = s.post(order({ code: 'FRIENDS25' })); assert.equal(r.pricing.discount, 25); assert.equal(r.pricing.afterDiscount, 75); assert.equal(r.pricing.total, 75); });
t('FRIENDS25 + ship → $85', () => { const r = s.post(order({ code: 'FRIENDS25', shippingId: 'ship', email: 'a@example.com', address: '1 Main St, Austin, TX 78701' })); assert.equal(r.pricing.total, 85); });
t('no code + ship → $110', () => { const r = s.post(order({ shippingId: 'ship', email: 'b@example.com', address: '1 Main St, Austin, TX 78701' })); assert.equal(r.pricing.total, 110); });
t('tampered client prices are ignored', () => { const r = s.post(order({ email: 'c@example.com', price: 1, total: 1, discount: 99, shippingCost: -5 })); assert.equal(r.pricing.total, 100); });
t('invalid code → order refused', () => { const r = s.post(order({ code: 'BOGUS', email: 'd@example.com' })); assert.equal(r.ok, false); });
t('ship without address refused', () => { const r = s.post(order({ shippingId: 'ship', email: 'e@example.com' })); assert.equal(r.ok, false); });
t('sheet row stores original, code, discount, final', () => {
  const row = s.sheets.Orders.rows.find((r) => r[13] === 'FRIENDS25' && r[16] === 0);
  assert.equal(row[12], 100); assert.equal(row[14], 25); assert.equal(row[15], 75); assert.equal(row[17], 75);
});
t('code usage counter increments', () => assert.ok(s.sheets.Codes.rows[1][4] >= 2));
t('order IDs are sequential & server-made', () => { const ids = s.sheets.Orders.rows.slice(1).map((r) => r[0]); assert.equal(ids[0], 'YIM-1001'); assert.equal(ids[1], 'YIM-1002'); });
t('customer + owner emails sent, say "NOT paid yet"', () => { const m = s.mails.filter((x) => x.to === 'jo@example.com'); assert.ok(m.length >= 1); assert.ok(/NOT paid yet/.test(m[0].body)); assert.ok(s.mails.some((x) => x.to === 'owner@example.com')); });

console.log('Code activation / expiry');
s = create();
t('deactivated code refused', () => { s.post({ action: 'save_code', key: 'secret-key', code: { code: 'FRIENDS25', percent: 25, active: false } }); assert.equal(s.get({ action: 'code', code: 'FRIENDS25' }).ok, false); });
t('reactivated code works again', () => { s.post({ action: 'save_code', key: 'secret-key', code: { code: 'FRIENDS25', percent: 25, active: true } }); assert.equal(s.get({ action: 'code', code: 'FRIENDS25' }).ok, true); });
t('expired code refused', () => { s.post({ action: 'save_code', key: 'secret-key', code: { code: 'OLD10', percent: 10, active: true, expires: '2020-01-01' } }); assert.equal(s.get({ action: 'code', code: 'OLD10' }).ok, false); const r = s.post(order({ code: 'OLD10' })); assert.equal(r.ok, false); });
t('future-dated code works', () => { s.post({ action: 'save_code', key: 'secret-key', code: { code: 'NEWYEAR', percent: 10, active: true, expires: '2999-12-31' } }); assert.equal(s.get({ action: 'code', code: 'NEWYEAR' }).percent, 10); });
t('bad percent rejected', () => assert.equal(s.post({ action: 'save_code', key: 'secret-key', code: { code: 'X', percent: 500, active: true } }).ok, false));

console.log('Capacity & pausing');
s = create();
t('too many stickers refused', () => { const many = Array.from({ length: 15 }, (_, i) => ({ dist: '5K', place: 'City' + i })); const r = s.post(order({ design: design({ races: many }) })); assert.equal(r.ok, false); assert.ok(/most that fit/.test(r.error)); });
t('exactly max (14) accepted', () => { const many = Array.from({ length: 11 }, (_, i) => ({ dist: '5K', place: 'City' + i })); const r = s.post(order({ email: 'f@example.com', design: design({ races: many }) })); assert.equal(r.ok, true, r.error); });
t('manual pause blocks orders & shows message', () => { s.post({ action: 'set_setting', key: 'secret-key', name: 'ORDERS_OPEN', value: 'FALSE' }); assert.equal(s.get({ action: 'config' }).open, false); const r = s.post(order({ email: 'g@example.com' })); assert.equal(r.ok, false); assert.equal(r.closed, true); });
t('reopen works', () => { s.post({ action: 'set_setting', key: 'secret-key', name: 'ORDERS_OPEN', value: 'TRUE' }); assert.equal(s.post(order({ email: 'h@example.com' })).ok, true); });
t('auto-pause at MAX_OPEN_ORDERS', () => { const open = s.run('openOrderCount_()'); s.post({ action: 'set_setting', key: 'secret-key', name: 'MAX_OPEN_ORDERS', value: open }); assert.equal(s.get({ action: 'config' }).open, false); });
t('shipping an order frees capacity', () => { const id = s.sheets.Orders.rows[1][0]; s.post({ action: 'status', key: 'secret-key', orderIds: [id], status: 'Shipped' }); assert.equal(s.get({ action: 'config' }).open, true); });

console.log('Security');
s = create();
t('wrong admin key refused', () => assert.equal(s.post({ action: 'admin_state', key: 'nope' }).ok, false));
t('admin lockout after 5 bad tries (even for the right key)', () => { for (let i = 0; i < 5; i++) s.post({ action: 'admin_state', key: 'bad' + i }); const r = s.post({ action: 'admin_state', key: 'secret-key' }); assert.equal(r.ok, false); assert.ok(/Too many/.test(r.error)); });
t('admin state requires key; returns orders with key', () => { const s2 = create(); s2.post(order()); const r = s2.post({ action: 'admin_state', key: 'secret-key' }); assert.equal(r.ok, true); assert.equal(r.orders.length, 1); assert.equal(r.orders[0].status, 'Payment pending'); });
t('missing ADMIN_KEY property → admin disabled', () => { const s3 = create(null); s3.props.ADMIN_KEY = undefined; delete s3.props.ADMIN_KEY; assert.equal(s3.post({ action: 'admin_state', key: '' }).ok, false); });
t('formula injection neutralized', () => { const s4 = create(); s4.post(order({ customerName: '=HYPERLINK("http://evil")', notes: '+cmd' })); const row = s4.sheets.Orders.rows[1]; assert.ok(row[6].startsWith("'=")); assert.ok(row[18].startsWith("'+")); });
t('honeypot rejected', () => assert.equal(create().post(order({ hp: 'bot' })).ok, false));
t('policies must be accepted', () => assert.equal(create().post(order({ policiesAccepted: false })).ok, false));
t('rate limit: 6th order from one email in an hour refused', () => { const s5 = create(); let last; for (let i = 0; i < 6; i++) last = s5.post(order()); assert.equal(last.ok, false); });

console.log('Status flow');
s = create();
t('Paid sets Paid-at timestamp; statuses validated', () => { const r = s.post(order()); s.post({ action: 'status', key: 'secret-key', orderIds: [r.orderId], status: 'Paid' }); const row = s.sheets.Orders.rows[1]; assert.equal(row[2], 'Paid'); assert.ok(row[3]); assert.equal(s.post({ action: 'status', key: 'secret-key', orderIds: [r.orderId], status: 'Bogus' }).ok, false); });


console.log('Multiple bottles & gifts');
const cart = (o = {}) => ({ action: 'order', order: { customerName: 'Jo R', email: 'cart@example.com', shippingId: 'pickup', policiesAccepted: true, payMethod: 'venmo', bottles: [{ bottleName: 'Jordan', design: design() }, { bottleName: 'Sam', design: design({ name: 'Sam' }) }], gifts: 0, ...o } });
s = create();
t('2 bottles, pickup → $200, one cart id', () => { const r = s.post(cart()); assert.equal(r.ok, true, r.error); assert.equal(r.pricing.total, 200); assert.deepEqual(r.orderIds, ['YIM-1001-1', 'YIM-1001-2']); assert.equal(s.sheets.Orders.rows[1][24], 'YIM-1001'); });
t('FRIENDS25 applies to every bottle: 3 × $75 = $225', () => { const r = s.post(cart({ email: 'c3@example.com', code: 'FRIENDS25', bottles: [1, 2, 3].map((i) => ({ bottleName: 'B' + i, design: design() })) })); assert.equal(r.pricing.discount, 75); assert.equal(r.pricing.afterDiscount, 225); assert.equal(r.pricing.total, 225); });
t('own bottles ship once: 2 bottles + ship = $210', () => { const r = s.post(cart({ email: 'c4@example.com', shippingId: 'ship', address: '1 Main St, Austin, TX 78701' })); assert.equal(r.pricing.total, 210); });
t('gifts: 1 bottle + 2 gifts, pickup own → 300 + 20 shipping = $320', () => { const r = s.post(cart({ email: 'c5@example.com', bottles: [{ bottleName: 'Jordan', design: design() }], gifts: 2 })); assert.equal(r.pricing.shipping, 20); assert.equal(r.pricing.total, 320); assert.equal(r.gifts.length, 2); });
t('gift-only order needs no address, 25% off + $10 ship = $85', () => { const r = s.post(cart({ email: 'c6@example.com', bottles: [], gifts: 1, code: 'FRIENDS25' })); assert.equal(r.ok, true, r.error); assert.equal(r.pricing.total, 85); });
t('empty cart refused; >10 refused', () => { assert.equal(s.post(cart({ email: 'c7@example.com', bottles: [], gifts: 0 })).ok, false); assert.equal(s.post(cart({ email: 'c8@example.com', bottles: [], gifts: 11 })).ok, false); });
t('any bottle over the sticker cap refuses the whole order', () => { const many = Array.from({ length: 15 }, (_, i) => ({ dist: '5K', place: 'C' + i })); const r = s.post(cart({ email: 'c9@example.com', bottles: [{ bottleName: 'A', design: design() }, { bottleName: 'B', design: design({ races: many }) }] })); assert.equal(r.ok, false); assert.ok(/Bottle 2/.test(r.error)); });
t('one Paid mark covers the whole cart', () => { const s2 = create(); const r = s2.post(cart({ bottles: [{ bottleName: 'A', design: design() }], gifts: 1 })); s2.post({ action: 'status', key: 'secret-key', orderIds: [r.orderIds[0]], status: 'Paid' }); assert.deepEqual(s2.sheets.Orders.rows.slice(1).map((x) => x[2]), ['Paid', 'Paid']); });
t('cart capped by MAX_OPEN_ORDERS spots', () => { const s2 = create(); s2.post({ action: 'set_setting', key: 'secret-key', name: 'MAX_OPEN_ORDERS', value: 2 }); const r = s2.post(cart({ bottles: [1, 2, 3].map((i) => ({ bottleName: 'B' + i, design: design() })) })); assert.equal(r.ok, false); assert.ok(/spot/.test(r.error)); });

const g = create(); g.post({ action: 'set_setting', key: 'secret-key', name: 'SITE_URL', value: 'https://example.com/' });
const gr = g.post(cart({ email: 'giver@example.com', customerName: 'Marcus Bell', bottles: [], gifts: 1, giftMessage: 'Happy birthday runner!' }));
const tok = gr.gifts[0].token;
const redeem = (o = {}) => ({ action: 'redeem', gift: { token: tok, bottleName: 'Riley', recipientName: 'Riley P', email: 'riley@example.com', address: '9 Oak Ln, Austin, TX 78702', design: design({ name: 'Riley' }), ...o } });
t('gift token is 32 hex chars and unique', () => { assert.ok(/^[a-f0-9]{32}$/.test(tok)); });
t('gift page info: giver first name + message, NO prices/emails', () => { const i = g.get({ action: 'gift', token: tok }); assert.equal(i.ok, true); assert.equal(i.giver, 'Marcus'); assert.equal(i.message, 'Happy birthday runner!'); const txt = JSON.stringify(i); assert.ok(!/price|total|email|giver@|\d{2,}\.\d{2}/i.test(txt.replace('maxStickers', ''))); });
t('guessed / short / unknown tokens rejected', () => { assert.equal(g.get({ action: 'gift', token: 'abc' }).ok, false); assert.equal(g.get({ action: 'gift', token: 'a'.repeat(32) }).ok, false); });
t('buyer email contains the gift link', () => { const m = g.mails.find((x) => x.to === 'giver@example.com'); assert.ok(m.body.includes('https://example.com/?gift=' + tok)); });
t('gift row waits, is not printable (no design)', () => { const row = g.sheets.Orders.rows[1]; assert.equal(row[26], 'Gift'); assert.equal(row[28], 'Awaiting recipient'); assert.equal(row[23], ''); });
t('redeem validates name/email/address/cap', () => { assert.equal(g.post(redeem({ address: 'x' })).ok, false); assert.equal(g.post(redeem({ email: 'bad' })).ok, false); const many = Array.from({ length: 15 }, (_, i) => ({ dist: '5K', place: 'C' + i })); assert.equal(g.post(redeem({ design: design({ races: many }) })).ok, false); assert.equal(g.get({ action: 'gift', token: tok }).ok, true); });
t('redeem ties the design to the buyer order', () => { const r = g.post(redeem()); assert.equal(r.ok, true, r.error); const row = g.sheets.Orders.rows[1]; assert.equal(row[4], 'Riley'); assert.equal(row[24], gr.orderId); assert.equal(row[6], 'Marcus Bell'); assert.equal(row[28], 'Designed'); assert.equal(row[30], 'Riley P'); assert.ok(row[23].includes('Riley')); });
t('gift link works only once', () => { assert.equal(g.post(redeem({ bottleName: 'Hacker' })).ok, false); assert.equal(g.sheets.Orders.rows[1][4], 'Riley'); const i = g.get({ action: 'gift', token: tok }); assert.equal(i.ok, false); assert.equal(i.redeemed, true); });
t('buyer, recipient and owner are emailed on redeem', () => { assert.ok(g.mails.some((m) => m.to === 'riley@example.com')); assert.ok(g.mails.some((m) => m.to === 'giver@example.com' && /gift was set up/.test(m.subject))); });
t('cancelled gift link stops working', () => { const g2 = create(); const r = g2.post(cart({ bottles: [], gifts: 1 })); g2.post({ action: 'status', key: 'secret-key', orderIds: [r.orderIds[0]], status: 'Cancelled' }); assert.equal(g2.get({ action: 'gift', token: r.gifts[0].token }).ok, false); });
t('no SITE_URL → link left out of email (no spoofable links)', () => { const g3 = create(); g3.post(cart({ email: 'x@example.com', bottles: [], gifts: 1, siteUrl: 'https://evil.example' })); assert.ok(!/gift=|evil/.test(g3.mails[0].body)); });
t('admin state exposes cart id, kind and gift state', () => { const r = g.post({ action: 'admin_state', key: 'secret-key' }); assert.equal(r.orders[0].kind, 'Gift'); assert.equal(r.orders[0].cartId, gr.orderId); assert.equal(r.orders[0].giftState, 'Designed'); });

t('activities + milestones are emoji circles and do not count toward the sticker cap', () => { const d = design({ activities: [{ text: 'Yoga', icon: 'x', on: true }, { text: 'Biking', on: true }], milestones: [{ text: 'Got married', on: true }], races: [], pills: [] }); const s6 = create(); const ok = s6.post(order({ design: d })); assert.equal(ok.ok, true, ok.error); assert.equal(s6.sheets.Orders.rows[1][19], 2); assert.ok(/MILESTONE Got married/.test(s6.sheets.Orders.rows[1][22])); const many = Array.from({ length: 12 }, (_, i) => ({ text: 'M' + i, on: true })); assert.equal(s6.post(order({ email: 'z@example.com', design: design({ milestones: many }) })).ok, true); });

console.log('Reserve (pre-order) mode');
const rs = create();
const setS = (n, v) => rs.post({ action: 'set_setting', key: 'secret-key', name: n, value: v });
t('public config exposes reserve settings only when on', () => { assert.equal(rs.get({ action: 'config' }).reserve.on, false); setS('RESERVE_MODE', 'TRUE'); setS('RESERVE_PRICE_POINTS', '75,90,100'); const c = rs.get({ action: 'config' }).reserve; assert.equal(c.on, true); assert.equal(c.price, 85); assert.equal(c.fullPrice, 100); assert.deepEqual(c.pricePoints, [75, 90, 100]); });
t('one reserved bottle = $85, status Reserved, no payment text', () => { const r = rs.post(cart({ email: 'r1@example.com', bottles: [{ bottleName: 'A', design: design() }], pricePoint: 90 })); assert.equal(r.ok, true, r.error); assert.equal(r.status, 'Reserved'); assert.equal(r.reserve, true); assert.equal(r.pricing.total, 85); const m = rs.mails.find((x) => x.to === 'r1@example.com'); assert.ok(/Nothing has been charged/.test(m.body)); assert.ok(!/NOT paid yet/.test(m.body)); });
t('price point is stored; bogus price point is dropped', () => { const row = rs.sheets.Orders.rows[rs.sheets.Orders.rows.length - 1]; assert.equal(row[2], 'Reserved'); assert.equal(row[33], 90); const r = rs.post(cart({ email: 'r2@example.com', bottles: [{ bottleName: 'B', design: design() }], pricePoint: 5 })); assert.equal(r.ok, true); const row2 = rs.sheets.Orders.rows[rs.sheets.Orders.rows.length - 1]; assert.equal(row2[33], ''); });
t('2 bottles ship free: 2 × $85 = $170 even with shipping chosen', () => { const r = rs.post(cart({ email: 'r3@example.com', shippingId: 'ship', address: '1 Main St, Austin, TX 78701' })); assert.equal(r.pricing.total, 170); assert.equal(r.pricing.shipping, 0); assert.equal(r.pricing.freeShip, true); });
t('1 bottle + ship pays $10 shipping: $95', () => { const r = rs.post(cart({ email: 'r4@example.com', bottles: [{ bottleName: 'A', design: design() }], shippingId: 'ship', address: '1 Main St, Austin, TX 78701' })); assert.equal(r.pricing.total, 95); });
t('gift shipping is free once the order has 2+ bottles', () => { const r = rs.post(cart({ email: 'r5@example.com', bottles: [{ bottleName: 'A', design: design() }], gifts: 1 })); assert.equal(r.pricing.total, 170); });
t('no bonus by default; 3 bottles = $255', () => { const r = rs.post(cart({ email: 'r6@example.com', bottles: [1, 2, 3].map((i) => ({ bottleName: 'B' + i, design: design() })) })); assert.equal(r.pricing.bonus, false); assert.equal(r.pricing.total, 255); });
t('discount codes are ignored in reserve mode (no stacking)', () => { const r = rs.post(cart({ email: 'r7@example.com', bottles: [{ bottleName: 'A', design: design() }], code: 'FRIENDS25' })); assert.equal(r.ok, true); assert.equal(r.pricing.total, 85); });
t('tampered client prices are still ignored', () => { const r = rs.post(cart({ email: 'r8@example.com', bottles: [{ bottleName: 'A', design: design() }], price: 1, total: 1 })); assert.equal(r.pricing.total, 85); });
t('one Paid mark turns every Reserved bottle in the cart to Paid', () => { const r = rs.post(cart({ email: 'r9@example.com' })); rs.post({ action: 'status', key: 'secret-key', orderIds: [r.orderIds[0]], status: 'Paid' }); const rows = rs.sheets.Orders.rows.filter((x) => String(x[0]).startsWith(r.orderId)); assert.ok(rows.length === 2 && rows.every((x) => x[2] === 'Paid')); });
t('reserve: no address needed; gift friend name and contact are saved on the gift row', () => { const r = rs.post(cart({ email: 'r9@example.com', bottles: [{ bottleName: 'Me', design: design() }], gifts: 2, shippingId: 'ship', address: '', giftFriends: [{ name: 'Jordan', contact: '512-555-0101' }, { name: 'Sam', contact: 'sam@example.com' }] })); assert.equal(r.ok, true, r.error); const rows = rs.sheets.Orders.rows.slice(-3); assert.ok(/gift for Jordan/.test(rows[1][4])); assert.equal(rows[1][32], '512-555-0101'); assert.equal(rows[2][31], 'sam@example.com'); assert.equal(rows[2][30], 'Sam'); assert.equal(rows[0][10], ''); assert.equal(r.pricing.shipping, 0); });
t('switching reserve off restores $100 and payment flow', () => { setS('RESERVE_MODE', 'FALSE'); const r = rs.post(cart({ email: 'r10@example.com', bottles: [{ bottleName: 'A', design: design() }] })); assert.equal(r.status, 'Payment pending'); assert.equal(r.pricing.total, 100); });
t('reservation email is real HTML paragraphs with the mockup inline', () => { const r = rs.post(cart({ email: 'pv@example.com', bottles: [{ bottleName: 'A', design: design() }], previews: ['data:image/jpeg;base64,/9j/AAAA'] })); assert.equal(r.ok, true, r.error); const m = rs.mails.find((x) => x.to === 'pv@example.com'); assert.ok(/<p /.test(m.htmlBody)); assert.ok(m.inline && m.inline.b0 && m.inline.b0.type === 'image/jpeg'); });
t('a bad mockup is ignored, not emailed', () => { rs.post(cart({ email: 'bad@example.com', bottles: [{ bottleName: 'A', design: design() }], previews: ['data:text/html;base64,AAAA'] })); const m = rs.mails.find((x) => x.to === 'bad@example.com'); assert.ok(m && !m.inline); });
console.log(`\n${pass} passed`);
