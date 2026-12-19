// Pay what you want + charity tally. Run: node apps-script/test-charity.js
const { create } = require('./harness');
const assert = require('assert');
let pass = 0; const t = (name, fn) => { try { fn(); pass++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n   ', e.message); process.exitCode = 1; } };
const design = () => ({ name: 'Jordan', year: '2026', stats: [], customStats: [], races: [{ dist: '13.1', place: 'Austin' }], pills: [], customBadges: [] });
const order = (o = {}) => ({ action: 'order', order: { customerName: 'Jo R', email: 'jo@example.com', shippingId: 'pickup', policiesAccepted: true, payMethod: 'venmo', bottles: [{ bottleName: 'Jordan', design: design() }], gifts: 0, ...o } });
const K = 'secret-key', rows = (s) => s.sheets.Orders.rows.slice(1);
const paid = (s, id, received) => s.post({ action: 'status', key: K, orderIds: [id], status: 'Paid', received });

console.log('Pay what you want');
let s = create(); const pin = (h) => { h.post({ action: 'set_setting', key: 'secret-key', name: 'SUGGESTED_PRICE', value: 35 }); h.post({ action: 'set_setting', key: 'secret-key', name: 'COST_PER_BOTTLE', value: 18 }); return h; }; pin(s);
t('on by default: config has suggested $35, cost $18, charity Gazelle Foundation', () => { const c = s.get({ action: 'config' }); assert.equal(c.pwyw.on, true); assert.equal(c.pwyw.suggested, 35); assert.equal(c.pwyw.cost, 18); assert.equal(c.charity.on, true); assert.equal(c.charity.name, 'Gazelle Foundation'); assert.equal(c.charity.raised, 0); });
t('no amount → suggested $35', () => { const r = s.post(order()); assert.equal(r.ok, true, r.error); assert.equal(r.pricing.total, 35); assert.equal(r.pricing.donation, 17); });
t('chosen $50 per bottle, 2 bottles, one address, one $10 shipping → $110', () => { const r = s.post(order({ email: 'a@example.com', amount: 50, shippingId: 'ship', address: '1 Main St, Austin, TX 78701', bottles: [{ bottleName: 'A', design: design() }, { bottleName: 'B', design: design() }] })); assert.equal(r.pricing.unit, 50); assert.equal(r.pricing.total, 110); assert.equal(r.pricing.donation, 64); });
t('below cost is allowed, donation is 0', () => { const r = s.post(order({ email: 'b@example.com', amount: 10 })); assert.equal(r.pricing.total, 10); assert.equal(r.pricing.donation, 0); });
t('nonsense amounts are clamped ($0 → suggested, huge → $500, cents kept)', () => { assert.equal(s.post(order({ email: 'c@example.com', amount: 0 })).pricing.unit, 35); assert.equal(s.post(order({ email: 'd@example.com', amount: 99999 })).pricing.unit, 500); assert.equal(s.post(order({ email: 'e@example.com', amount: '22.555' })).pricing.unit, 22.56); });
t('discount codes are ignored', () => { const r = s.post(order({ email: 'f@example.com', amount: 40, code: 'FRIENDS25' })); assert.equal(r.ok, true); assert.equal(r.pricing.total, 40); });
t('email shows your price and the charity share', () => { const m = s.mails.find((x) => x.to === 'jo@example.com'); assert.ok(/Goes to Gazelle Foundation: \$17\.00/.test(m.body)); assert.ok(/Year in Motion water bottle/.test(m.subject)); });

console.log('Charity tally');
s = pin(create());
const o1 = s.post(order({ email: 'p1@example.com', amount: 35 }));                                                                   // pays 40 on Venmo
const o2 = s.post(order({ email: 'p2@example.com', amount: 30, shippingId: 'ship', address: '1 Main St, Austin, TX 78701', gifts: 1, giftFriends: [{ name: 'Sam', contact: 'sam@example.com' }] }));   // 2 bottles at $30, shipping free with 2+
const o3 = s.post(order({ email: 'p3@example.com', amount: 50 }));                                                                   // never pays
t('unpaid orders count for nothing', () => assert.equal(s.get({ action: 'config' }).charity.raised, 0));
t('mark paid with the amount received; stored once per order', () => { paid(s, o1.orderId, 40); const r = rows(s).find((x) => x[0] === o1.orderId); assert.equal(r[37], 40); assert.equal(s.sheets.Orders.rows[0][37], 'Amount received'); });
t('paid without an amount falls back to the total due', () => { paid(s, o2.orderIds[1]); const c = s.post({ action: 'admin_state', key: K }).charity; const c2 = c.carts.find((x) => x.cartId === o2.orderId); assert.equal(c2.paid, 80); assert.equal(c2.donation, 80 - 20 - 36); });
t('raised = (40 − 18) + (60 − 36) = $46, 3 bottles, public shows totals only', () => { const c = s.get({ action: 'config' }).charity; assert.equal(c.raised, 46); assert.equal(c.bottles, 3); assert.ok(!/p1@|p2@|carts/.test(JSON.stringify(c))); });
t('cancelling a paid order removes it', () => { s.post({ action: 'status', key: K, orderIds: [o1.orderId], status: 'Cancelled' }); assert.equal(s.get({ action: 'config' }).charity.raised, 24); s.post({ action: 'status', key: K, orderIds: [o1.orderId], status: 'Paid' }); });
t('shipped orders still count', () => { s.post({ action: 'status', key: K, orderIds: [o1.orderId], status: 'Shipped' }); assert.equal(s.get({ action: 'config' }).charity.raised, 46); });
t('bad amount refused', () => assert.equal(paid(s, o3.orderId, 'abc').ok, false));
t('orders placed after CHARITY_END do not count, and charity turns off', () => { s.post({ action: 'set_setting', key: K, name: 'CHARITY_END', value: '2020-01-01' }); const c = s.get({ action: 'config' }); assert.equal(c.charity.on, false); assert.equal(c.charity.raised, 0); const r = s.post(order({ email: 'late@example.com', amount: 40 })); assert.equal(r.pricing.donation, 0); s.post({ action: 'set_setting', key: K, name: 'CHARITY_END', value: '2999-01-15' }); });
t('blank CHARITY_NAME = no charity', () => { const s2 = pin(create()); s2.post({ action: 'set_setting', key: K, name: 'CHARITY_NAME', value: '' }); assert.equal(s2.get({ action: 'config' }).charity.on, false); });

console.log('Thank-you emails');
t('needs the admin key', () => assert.equal(s.post({ action: 'charity_thanks', key: 'nope' }).ok, false));
t('one email per paid buyer with the total and receipt link; unpaid buyers skipped', () => {
  const before = s.mails.length, r = s.post({ action: 'charity_thanks', key: K, receipt: 'https://example.org/receipt' }); assert.equal(r.ok, true, r.error); assert.equal(r.sent, 2);
  const m = s.mails.slice(before); assert.deepEqual(m.map((x) => x.to).sort(), ['p1@example.com', 'p2@example.com']); assert.ok(/helped raise \$46/.test(m[0].subject)); assert.ok(/example\.org\/receipt/.test(m[0].body));
});
t('refuses to send twice unless asked again', () => { const r = s.post({ action: 'charity_thanks', key: K }); assert.equal(r.ok, false); assert.equal(r.already, true); });
t('non-https receipt links are dropped', () => { const before = s.mails.length; s.post({ action: 'charity_thanks', key: K, again: true, receipt: 'javascript:alert(1)' }); assert.ok(!/javascript/.test(s.mails.slice(before).map((m) => m.body).join(''))); });

console.log('Emails');
t('order email: no action needed, confirms Venmo is being checked; owner alert has numbered to-dos with the minimum', () => { const s4 = pin(create()); s4.post(order({ email: 'em@example.com', amount: 50 })); const m = s4.mails.find((x) => x.to === 'em@example.com'); assert.equal(m.subject, 'Year in Motion water bottle: ✅ order received'); assert.ok(/confirms your Venmo payment of \$50\.00/.test(m.body), m.body); assert.ok(!/venmo\.com/.test(m.body)); assert.ok(/Goes to Gazelle Foundation: \$32\.00/.test(m.body)); const own = s4.mails.find((x) => x.to === 'owner@example.com'); assert.ok(/1 ➡️ Check Venmo for at least \$18\.00 with YIM-1001/.test(own.body), own.body); assert.ok(/3 🔜 Printer: 0 of 3 bottles ready/.test(own.body)); assert.ok(/admin\.html/.test(own.body)); });
t('payment-received email states the charity share from the amount received', () => {
  const s5 = pin(create()); s5.props.SWEEP_START = '2000-01-01'; const r = s5.post(order({ email: 'pd@example.com', amount: 35 })); s5.post({ action: 'status', key: K, orderIds: [r.orderId], status: 'Paid', received: 60 });
  s5.run('notifySweep_()'); const m = s5.mails.find((x) => x.to === 'pd@example.com' && /payment received/.test(x.subject)); assert.ok(m, 'no paid email'); assert.ok(/\$42\.00 of your payment goes to Gazelle Foundation/.test(m.body), m.body);
});

console.log('Reserve mode still wins over pay what you want');
t('reserve on → reserve price, no pwyw', () => { const s3 = create(); s3.post({ action: 'set_setting', key: K, name: 'RESERVE_MODE', value: 'TRUE' }); assert.equal(s3.get({ action: 'config' }).pwyw.on, false); assert.equal(s3.post(order({ amount: 5 })).pricing.unit, 85); });
console.log('Email log + overview');
s = pin(create());
const e1 = s.post(order({ email: 'log1@example.com', amount: 35 }));
t('every email sent is logged with a type and order', () => { const sh = s.sheets.Emails; assert.ok(sh && sh.rows.length > 1); const r = sh.rows.slice(1).find((x) => x[1] === 'log1@example.com'); assert.ok(r, 'buyer email logged'); assert.equal(r[3], 'Order received'); assert.equal(r[5], 'Sent'); });
t('email_overview needs the key', () => assert.equal(s.post({ action: 'email_overview', key: 'nope' }).ok, false));
t('email_overview returns templates and the log, newest first', () => { const r = s.post({ action: 'email_overview', key: K }); assert.equal(r.ok, true); assert.ok(r.templates.length >= 10); assert.ok(r.templates.every((x) => x.subject && x.body && x.when)); assert.ok(r.log.length >= 2); assert.ok(r.templates.find((x) => x.id === 'order').body.indexOf('Gazelle Foundation') >= 0); });
t('Paid at cost: received = $18 per bottle gives no donation', () => { paid(s, e1.orderId, 18); assert.equal(s.get({ action: 'config' }).charity.raised, 0); });

t('a duplicate Settings row cannot undo a change (every copy is updated)', () => { const d = create(); d.sheets.Settings = d.sheets.Settings || null; d.get({ action: 'config' }); d.sheets.Settings.rows.push(['CHARITY_NAME', 'Back on My Feet', '']); d.post({ action: 'set_setting', key: K, name: 'CHARITY_NAME', value: 'Gazelle Foundation' }); assert.equal(d.get({ action: 'config' }).charity.name, 'Gazelle Foundation'); });
t('Payment not received: one Venmo-link email on request, then Got it on payment', () => { const d = pin(create()); d.props.SWEEP_START = '2000-01-01'; const r = d.post(order({ email: 'late@example.com', amount: 40 })); d.run('notifySweep_()'); assert.equal(d.mails.filter((x) => /payment not received/.test(x.subject)).length, 0); assert.equal(d.post({ action: 'nudge_payment', key: K, orderId: r.orderId }).ok, true); const rem = d.mails.filter((x) => /payment not received/.test(x.subject)); assert.equal(rem.length, 1); assert.ok(/venmo\.com\/marissajmendez\?txn=pay&amount=40\.00/.test(rem[0].body)); paid(d, r.orderId, 40); d.run('notifySweep_()'); assert.ok(/Got it, thank you/.test(d.mails.find((x) => /payment received/.test(x.subject)).body)); const paidOne = d.post({ action: 'nudge_payment', key: K, orderId: r.orderId }); assert.equal(paidOne.ok, false); });
t('cancelled orders get one cancellation email; shipped pickup orders get ready-for-pickup', () => { const d = pin(create()); d.props.SWEEP_START = '2000-01-01'; const a = d.post(order({ email: 'cx@example.com', amount: 40 })); d.post({ action: 'status', key: K, orderIds: [a.orderId], status: 'Cancelled' }); d.run('notifySweep_()'); d.run('notifySweep_()'); assert.equal(d.mails.filter((x) => /order cancelled/.test(x.subject)).length, 1); const b = d.post(order({ email: 'pk@example.com', amount: 40 })); paid(d, b.orderId, 40); d.post({ action: 'status', key: K, orderIds: [b.orderId], status: 'Shipped' }); d.run('notifySweep_()'); assert.equal(d.mails.filter((x) => /ready for pickup/.test(x.subject) && x.to === 'pk@example.com').length, 1); });
t('shipped email shows carrier and tracking with a link', () => { const d = pin(create()); d.props.SWEEP_START = '2000-01-01'; const a = d.post(order({ email: 'sh@example.com', amount: 40, shippingId: 'ship', address: '1 Main St, Austin, TX 78701' })); paid(d, a.orderId, 50); d.sheets.Orders.rows[1][36] = 'FedEx 123456789012'; d.post({ action: 'status', key: K, orderIds: [a.orderId], status: 'Shipped' }); d.run('notifySweep_()'); const m = d.mails.find((x) => /shipped/.test(x.subject)); assert.ok(/FedEx 123456789012/.test(m.body) && /fedex\.com\/fedextrack\/\?trknbr=123456789012/.test(m.body), m && m.body); });
t('printer-ready alert once SHEET_SIZE bottles are paid, not repeated', () => { const d = pin(create()); d.props.SWEEP_START = '2000-01-01'; for (let i = 0; i < 3; i++) { const r = d.post(order({ email: 'rd' + i + '@example.com', amount: 30 })); paid(d, r.orderId, 30); } d.run('notifySweep_()'); d.run('notifySweep_()'); const al = d.mails.filter((x) => /ready for the printer/.test(x.subject)); assert.equal(al.length, 1); assert.ok(/admin\.html/.test(al[0].body)); });
t('utm source saved on the order and returned to admin', () => { const s5 = pin(create()); s5.post(order({ src: 'gilbert / circle / fundraiser' })); const r = s5.post({ action: 'admin_state', key: K }); assert.equal(r.orders[0].source, 'gilbert / circle / fundraiser'); });
console.log(`\n${pass} passed`);
