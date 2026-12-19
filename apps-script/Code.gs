/**
 * "Your Year in Motion" — order backend (Google Apps Script).
 * The Sheet is the single source of truth for price, shipping, discount codes and whether orders are open.
 * The browser only ever sends WHAT was ordered; this script recomputes every price itself.
 *
 * Setup: see SETUP.md. Script property required: ADMIN_KEY (your admin password).
 */
var ORDERS = 'Orders', SETTINGS = 'Settings', CODES = 'Codes', EMAILS = 'Emails';
var HEADERS = ['Order ID', 'Placed', 'Status', 'Paid at', 'Name on bottle', 'Year', 'Customer', 'Email', 'Phone', 'Shipping', 'Address',
  'Pay method', 'Original price', 'Discount code', 'Discount', 'Price after discount', 'Shipping cost', 'Total due', 'Notes',
  '# Stickers', '# Loose', 'Policies accepted', 'What to make', 'Design JSON',
  'Cart ID', 'Bottle #', 'Kind', 'Gift token', 'Gift state', 'Gift message', 'Recipient name', 'Recipient email', 'Recipient phone', 'Price point', 'Emailed', 'Reminders', 'Tracking', 'Amount received', 'Source'];
var SRC = 38;   // column index of 'Source' (utm link the buyer came from)
var RECV = 37;   // column index of 'Amount received' (what actually arrived in Venmo, entered when marking Paid)
var MAX_CART = 10;   // most bottles (own + gifts) in one order
var STATUSES = ['Reserved', 'Payment pending', 'Paid', 'On sheet', 'Printed', 'Shipped', 'Cancelled'];
var CLOSED_STATUSES = ['Shipped', 'Cancelled'];
var DEFAULTS = [
  ['PRICE', 100, 'Bottle + stickers, USD'],
  ['LIST_PRICE', '', 'Regular price shown crossed out next to PRICE (blank = no crossed-out price)'],
  ['SHIPPING_COST', 10, 'USD when customer picks "ship"'],
  ['ORDERS_OPEN', 'TRUE', 'Set FALSE to pause new orders'],
  ['CLOSED_MESSAGE', 'Orders are paused for now. Check back soon!', 'Shown when paused'],
  ['MAX_OPEN_ORDERS', 0, 'Auto-pause when this many orders are not yet Shipped/Cancelled. 0 = no limit'],
  ['MAX_STICKERS', 14, 'Most stickers allowed on one bottle (including the name plate)'],
  ['RESERVE_MODE', 'FALSE', 'TRUE = pre-order: people reserve now (no payment) and you ask for payment later'],
  ['RESERVE_PRICE', 85, 'Early reserve price per bottle, USD (used while RESERVE_MODE is TRUE)'],
  ['RESERVE_FULL_PRICE', 100, 'Regular price shown crossed out next to the reserve price'],
  ['RESERVE_DEADLINE', '', 'Text shown as "until ...", e.g. December 20'],
  ['RESERVE_PRICE_POINTS', '', 'Gut-check prices shown on the reserve form (comma separated, blank = hide)'],
  ['FREE_SHIP_MIN', 2, 'Reserve mode: free shipping when an order has this many bottles. 0 = off'],
  ['BONUS_MIN', 0, 'Reserve mode: optional bonus when an order has this many bottles. 0 = off'],
  ['BONUS_TEXT', '', 'Reserve mode: what the bonus is'],
  ['RESERVE_ETA', 'December 10', 'Reserve mode: when Strava\'s Year in Sport is expected, shown in emails'],
  ['CONTACT_PHONE', '916-317-1359', 'Shown in emails so customers can text questions (blank = hidden)'],
  ['SHEET_SIZE', 3, 'Bottles per gang sheet. You get a "ready for the printer" email once this many are paid with stats in (3 or 4 fit one 22 x 6 inch sheet)'],
  ['PAY_WHAT_YOU_WANT', 'TRUE', 'TRUE = buyers choose their own price per bottle (PRICE and discount codes are not used)'],
  ['SUGGESTED_PRICE', 45, 'Pay what you want: the amount filled in for each bottle, USD'],
  ['COST_PER_BOTTLE', 25, 'Your cost per bottle (YETI bottle + stickers; packaging comes out of the shipping charge), shown to buyers. Anything above it goes to the charity'],
  ['CHARITY_NAME', 'Gazelle Foundation', 'Charity that gets everything above your cost (blank = no charity)'],
  ['CHARITY_URL', 'https://www.gazellefoundation.org/', 'Link to the charity'],
  ['CHARITY_END', '2027-01-15', 'Last day (YYYY-MM-DD) that orders count toward the donation. Blank = no end'],
  ['SITE_URL', '', 'Your live site address, e.g. https://yearinmotion.example.com/  — needed so gift links can be put in emails']
];

/* ---------- small helpers ---------- */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function key_() { return PropertiesService.getScriptProperties().getProperty('ADMIN_KEY'); }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById('1eCNLt7fTQKfmdXCeA1rB3k51evEo_RpXnDbfj5SOyZg'); }   // works bound to the Sheet or standalone
function clean_(v, max) {
  var s = String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;            // block spreadsheet formula injection
}
function money_(n) { return Math.round(n * 100) / 100; }
function ymd_(v) {   // a date cell or text → 'YYYY-MM-DD' ('' when blank)
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(v || '').trim());
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
}
var PWYW_MIN = 1, PWYW_MAX = 500;
function pwywAmount_(settings, v) {   // the buyer's own price per bottle, kept to whole cents within sane bounds
  var n = Math.round(Number(v) * 100) / 100;
  if (!(n > 0)) return settings.suggested;
  return Math.min(PWYW_MAX, Math.max(PWYW_MIN, n));
}
function truthy_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }

function sheet_(name, headers) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (headers) { sh.appendRow(headers); sh.setFrozenRows(1); sh.getRange(1, 1, 1, headers.length).setFontWeight('bold'); }
  }
  return sh;
}
function settingsSheet_() {
  var sh = ss_().getSheetByName(SETTINGS);
  if (!sh) {
    sh = sheet_(SETTINGS, ['Setting', 'Value', 'Notes']);
    DEFAULTS.forEach(function (r) { sh.appendRow(r); });
  }
  return sh;
}
function codesSheet_() {
  var sh = ss_().getSheetByName(CODES);
  if (!sh) { sh = sheet_(CODES, ['Code', 'Percent off', 'Active', 'Expires (optional, YYYY-MM-DD)', 'Times used']); sh.appendRow(['FRIENDS25', 25, 'TRUE', '', 0]); }
  return sh;
}
function getSettings_() {
  var sh = settingsSheet_(), n = sh.getLastRow() - 1, out = {};
  DEFAULTS.forEach(function (r) { out[r[0]] = r[1]; });
  if (n > 0) sh.getRange(2, 1, n, 2).getValues().forEach(function (r) { if (r[0] !== '') out[String(r[0])] = r[1]; });
  return {
    price: Number(out.PRICE), listPrice: Number(out.LIST_PRICE) || 0, shippingCost: Number(out.SHIPPING_COST), open: truthy_(out.ORDERS_OPEN),
    closedMessage: String(out.CLOSED_MESSAGE), maxOpenOrders: Number(out.MAX_OPEN_ORDERS) || 0, maxStickers: Number(out.MAX_STICKERS) || 14,
    siteUrl: String(out.SITE_URL || '').trim() || SITE_FALLBACK, sheetSize: Math.max(1, Number(out.SHEET_SIZE) || 3), reserveEta: String(out.RESERVE_ETA || '').trim(), contactPhone: String(out.CONTACT_PHONE || '').trim() || '916-317-1359',
    reserve: truthy_(out.RESERVE_MODE), reservePrice: Number(out.RESERVE_PRICE) || Number(out.PRICE), reserveFull: Number(out.RESERVE_FULL_PRICE) || Number(out.PRICE), reserveDeadline: dateText_(out.RESERVE_DEADLINE),
    pricePoints: String(out.RESERVE_PRICE_POINTS || '').split(',').map(function (x) { return Number(String(x).trim()); }).filter(function (x) { return x > 0; }),
    freeShipMin: 0, bonusMin: Number(out.BONUS_MIN) || 0, bonusText: String(out.BONUS_TEXT || '').trim(),
    pwyw: truthy_(out.PAY_WHAT_YOU_WANT), suggested: Number(out.SUGGESTED_PRICE) || 35, cost: Number(out.COST_PER_BOTTLE) || 0,
    charityName: String(out.CHARITY_NAME || '').trim(), charityUrl: String(out.CHARITY_URL || '').trim(), charityEnd: ymd_(out.CHARITY_END)
  };
}
function setSetting_(name, value) {
  var sh = settingsSheet_(), n = sh.getLastRow() - 1;
  var names = n > 0 ? sh.getRange(2, 1, n, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  var hit = false;
  names.forEach(function (nm, i) { if (nm === name) { sh.getRange(i + 2, 2).setValue(value); hit = true; } });   // every copy of the row, since the LAST one wins when settings are read
  if (!hit) sh.appendRow([name, value, '']);
}
function readCodes_() {
  var sh = codesSheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, 5).getValues().map(function (r, i) {
    return { row: i + 2, code: String(r[0]).trim().toUpperCase(), percent: Number(r[1]), active: truthy_(r[2]), expires: r[3] ? String(r[3]) : '', used: Number(r[4]) || 0 };
  }).filter(function (c) { return c.code; });
}
function codeExpired_(c) {
  if (!c.expires) return false;
  var d = new Date(c.expires + (c.expires.length <= 10 ? 'T23:59:59' : ''));
  return isNaN(d.getTime()) ? false : new Date() > d;
}
function lookupCode_(raw) {
  var code = String(raw || '').trim().toUpperCase();
  if (!code) return { ok: true, none: true };
  var c = readCodes_().filter(function (x) { return x.code === code; })[0];
  if (!c || !c.active || codeExpired_(c) || !(c.percent > 0 && c.percent <= 100)) return { ok: false, error: "That code isn't valid (or has expired)." };
  return { ok: true, code: c.code, percent: c.percent, row: c.row };
}
function priceOrder_(settings, codeRes, shippingId, nOwn, nGift, nGiftShip, amount) {
  var pw = settings.pwyw && !settings.reserve;
  var res = settings.reserve, unit = res ? settings.reservePrice : pw ? pwywAmount_(settings, amount) : settings.price, pct = !res && !pw && codeRes && codeRes.percent ? codeRes.percent : 0, n = nOwn + nGift;
  if (nGiftShip === undefined) nGiftShip = nGift;   // gifts that ship (the rest are hand-delivered by the giver)
  var freeShip = settings.freeShipMin > 0 && n >= settings.freeShipMin;
  var unitDisc = money_(unit * pct / 100), unitAfter = money_(unit - unitDisc);
  var shipOwn = !freeShip && shippingId === 'ship' && nOwn > 0 ? settings.shippingCost : 0;   // own bottles ship together, once
  var shipGift = freeShip ? 0 : nGiftShip * settings.shippingCost;                                   // each gift ships separately, paid up front
  var ship = money_(shipOwn + shipGift);
  return { unit: unit, count: n, original: money_(unit * n), code: pct ? codeRes.code : '', percent: pct, reserve: !!res, freeShip: !!freeShip, bonus: !!(res && settings.bonusMin > 0 && n >= settings.bonusMin), unitDiscount: unitDisc, unitAfter: unitAfter,
    discount: money_(unitDisc * n), afterDiscount: money_(unitAfter * n), shipping: ship, shippingOwn: shipOwn, shippingGift: shipGift, total: money_(unitAfter * n + ship),
    pwyw: !!pw, donation: pw && charityOn_(settings) ? money_(Math.max(0, unitAfter - settings.cost) * n) : 0 };
}
/* ---------- charity: everything above cost on paid orders goes to the charity ---------- */
function charityOn_(s) { return !!s.charityName && (!s.charityEnd || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd') <= s.charityEnd); }
var SITE_FALLBACK = 'https://yearinmotion.marissajmendez.com/', VENMO = 'marissajmendez';
var UNPAID = ['Reserved', 'Payment pending', 'Cancelled'];
// One entry per paid order (cart) placed on or before CHARITY_END: received − shipping − cost × bottles.
function charityTally_(settings) {
  var out = { name: settings.charityName, url: settings.charityUrl, end: settings.charityEnd, on: charityOn_(settings), raised: 0, bottles: 0, orders: 0, carts: [] };
  var sh = ss_().getSheetByName(ORDERS); if (!sh || sh.getLastRow() < 2 || !settings.charityName) return out;
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS.length).getValues(), carts = {}, order = [];
  var endIso = settings.charityEnd ? settings.charityEnd + 'T23:59:59' : '';
  rows.forEach(function (r) {
    if (!r[0] || UNPAID.indexOf(r[2]) >= 0) return;
    var placed = r[1] instanceof Date ? r[1].toISOString() : String(r[1]);
    if (endIso && placed.slice(0, 19) > endIso) return;
    var id = r[24] || r[0], c = carts[id];
    if (!c) { c = carts[id] = { cartId: id, email: String(r[7]), name: String(r[6]), bottles: 0, due: '', shipping: 0, received: '' }; order.push(c); }
    c.bottles++;
    if (r[17] !== '' && r[17] !== null) { c.due = Number(r[17]) || 0; c.shipping = Number(r[16]) || 0; }
    if (r[RECV] !== '' && r[RECV] !== undefined && r[RECV] !== null && !isNaN(Number(r[RECV]))) c.received = Number(r[RECV]);
  });
  order.forEach(function (c) {
    var got = c.received !== '' ? c.received : (c.due || 0);
    c.paid = money_(got); c.donation = money_(Math.max(0, got - c.shipping - settings.cost * c.bottles));
    out.raised = money_(out.raised + c.donation); out.bottles += c.bottles; out.orders++;
  });
  out.carts = order;
  return out;
}
function publicCharity_(s) {
  if (!s.charityName) return { on: false };
  var t = charityTally_(s);
  return { on: t.on, name: t.name, url: t.url, end: t.end, raised: Math.floor(t.raised), bottles: t.bottles };   // totals only, never who paid what
}
function charityThanks_(body) {
  var s = getSettings_(), t = charityTally_(s), props = PropertiesService.getScriptProperties();
  if (!s.charityName || !t.orders) return { ok: false, error: 'No paid orders count toward the donation yet.' };
  if (props.getProperty('CHARITY_THANKED') && !body.again) return { ok: false, error: 'Thank-you emails were already sent on ' + props.getProperty('CHARITY_THANKED').slice(0, 10) + '.', already: true };
  var receipt = /^https:\/\/[^\s"<>]+$/.test(String(body.receipt || '').trim()) ? String(body.receipt).trim() : '';
  var seen = {}, sent = 0, total = '$' + (Math.round(t.raised) === t.raised ? t.raised : t.raised.toFixed(2));
  t.carts.forEach(function (c) {
    var to = String(c.email || '').toLowerCase(); if (!to || seen[to]) return; seen[to] = 1;
    try {
      mail_(to, 'Year in Motion water bottle: 💛 you helped raise ' + total + ' for ' + s.charityName,
        'Hi ' + firstName_(c.name) + '!\n\nThank you for ordering a Year in Motion bottle. Everything above the $' + s.cost + ' cost of materials went to ' + s.charityName + ', and together ' + t.bottles + ' bottle' + (t.bottles === 1 ? '' : 's') + ' raised ' + total + '.' +
        (receipt ? '\n\nHere is the donation receipt: ' + receipt : '') +
        '\n\nThank you for being part of it, and for every mile this year.\n\nMarissa');
      sent++;
    } catch (e) {}
  });
  props.setProperty('CHARITY_THANKED', new Date().toISOString());
  return { ok: true, sent: sent, raised: t.raised };
}
function countStickers_(d) {
  if (!d) return 0;
  var n = 1;
  (d.stats || []).forEach(function (s) { if (s.on && String(s.value || '').trim() !== '') n++; });
  (d.customStats || []).forEach(function (s) { if (String(s.label || '').trim() && String(s.value || '').trim() !== '') n++; });
  (d.races || []).forEach(function (r) { if (String(r.place || '').trim()) n++; });
  (d.pills || []).forEach(function (p) { if (p.on) n++; });
  // activities and milestones are emoji circles and don't count toward the limit
  (d.customBadges || []).forEach(function (t) { if (String(t || '').trim()) n++; });
  return n;
}
function openOrderCount_() {
  var sh = ss_().getSheetByName(ORDERS); if (!sh || sh.getLastRow() < 2) return 0;
  return sh.getRange(2, 3, sh.getLastRow() - 1, 1).getValues().filter(function (r) { return CLOSED_STATUSES.indexOf(r[0]) < 0; }).length;
}
function isOpen_(s) {
  if (!s.open) return { open: false, message: s.closedMessage };
  if (s.maxOpenOrders > 0 && openOrderCount_() >= s.maxOpenOrders) return { open: false, message: s.closedMessage };
  return { open: true };
}
function publicConfig_() {
  var s = getSettings_(), o = isOpen_(s);
  return { ok: true, price: s.price, listPrice: s.listPrice, freeShipMin: s.freeShipMin, shipping: [{ id: 'pickup', price: 0 }, { id: 'ship', price: s.shippingCost }], open: o.open, closedMessage: o.message || '', maxStickers: s.maxStickers,
    reserve: { on: s.reserve, price: s.reservePrice, fullPrice: s.reserveFull, deadline: s.reserveDeadline, pricePoints: s.pricePoints, freeShipMin: s.freeShipMin, bonusMin: s.bonusMin, bonusText: s.bonusText },
    pwyw: { on: s.pwyw && !s.reserve, suggested: s.suggested, cost: s.cost }, charity: publicCharity_(s) };
}

/* ---------- admin auth with lockout ---------- */
function checkKey_(k) {
  var cache = CacheService.getScriptCache(), fails = Number(cache.get('adminfails') || 0);
  if (fails >= 5) return { ok: false, error: 'Too many wrong attempts. Try again in 15 minutes.' };
  if (!key_() || String(k || '') !== key_()) { cache.put('adminfails', String(fails + 1), 900); return { ok: false, error: 'Wrong admin key' }; }
  cache.remove('adminfails');
  return { ok: true };
}

/* ---------- order creation ---------- */
function describe_(d) {
  var L = [];
  L.push('NAME PLATE: ' + (d.name || '') + ' ' + (d.year || ''));
  L.push('STICKER COLORS: ' + (['signature', 'jewel', 'afterdark', 'classic'].indexOf(d.palette) >= 0 ? d.palette : 'signature'));
  (d.stats || []).forEach(function (s) { if (s.on && String(s.value || '').trim() !== '') L.push(s.label + ': ' + s.value + (s.unit ? ' ' + s.unit : '')); });
  (d.customStats || []).forEach(function (s) { if (String(s.label || '').trim() && String(s.value || '').trim() !== '') L.push(s.label + ': ' + s.value); });
  (d.races || []).forEach(function (r) { if (String(r.place || '').trim()) L.push('RACE ' + r.dist + ' ' + r.place); });
  (d.activities || []).forEach(function (p) { if (p.on) L.push('ACTIVITY ' + p.text); });
  (d.milestones || []).forEach(function (p) { if (p.on) L.push('MILESTONE ' + p.text); });
  (d.pills || []).forEach(function (p) { if (p.on) L.push('BADGE ' + p.text); });
  (d.customBadges || []).forEach(function (t) { if (String(t || '').trim()) L.push('BADGE ' + t); });
  return L.join('\n');
}
function nice_(l) {
  var cap = function (x) { return x.charAt(0).toUpperCase() + x.slice(1); }, i = l.indexOf(': ');
  if (i > 0 && l.slice(0, i) === l.slice(0, i).toUpperCase()) return cap(l.slice(0, i).toLowerCase()) + l.slice(i);
  var m = /^(RACE|ACTIVITY|MILESTONE|BADGE) (.*)$/.exec(l);
  return m ? cap(m[1].toLowerCase()) + ': ' + m[2] : l;
}
function bullets_(t) { return String(t).split('\n').filter(Boolean).map(function (l) { return '- ' + l; }).join('\n'); }
function dateText_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'MMMM d');
  return String(v || '').trim();
}
function esc_(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
// Email with real HTML: "## " headings, "- " bullets, "[[img N]]" places picture N, blank lines split paragraphs.
function mail_(to, subject, text, images) {
  var inline = {}, used = {}, html = '', list = false;
  function imgTag(i) { var im = (images || [])[i]; if (!im) return ''; inline['b' + i] = im.blob; used[i] = 1; return '<img src="cid:b' + i + '" style="display:block;max-width:100%;width:560px;border:1px solid #ddd;border-radius:8px;margin:8px 0" alt="Mockup">'; }
  function fmt(t) { return esc_(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, function (m, a, u, bare) { return u ? '<a href="' + u + '" style="color:#0b5cad">' + a + '</a>' : '<a href="' + bare + '" style="color:#0b5cad">' + bare + '</a>'; }); }
  String(text).split('\n').forEach(function (ln) {
    var m;
    if ((m = /^(\d+)\. (.*)$/.exec(ln))) { if (list !== 'ol') { if (list) html += '</' + list + '>'; html += '<ol style="margin:0 0 14px;padding-left:22px">'; list = 'ol'; } html += '<li style="margin:0 0 4px">' + fmt(m[2]) + '</li>'; return; }
    if ((m = /^( {2})?- (.*)$/.exec(ln))) { if (list !== 'ul') { if (list) html += '</' + list + '>'; html += '<ul style="margin:0 0 14px;padding-left:22px">'; list = 'ul'; } html += '<li style="margin:0 0 4px' + (m[1] ? ';margin-left:20px;list-style:circle' : '') + '">' + fmt(m[2]) + '</li>'; return; }
    if (list) { html += '</' + list + '>'; list = false; }
    if ((m = /^## (.*)$/.exec(ln))) html += '<h3 style="margin:20px 0 6px;font-size:17px">' + fmt(m[1]) + '</h3>';
    else if ((m = /^\[\[img (\d+)\]\]$/.exec(ln))) html += imgTag(Number(m[1]));
    else if ((m = /^\[\[btn (.*)\|(https?:[^\]]+)\]\]$/.exec(ln))) html += '<p style="margin:6px 0 14px"><a href="' + esc_(m[2]) + '" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">' + esc_(m[1]) + '</a></p>';
    else if (ln.trim() !== '') html += '<p style="margin:0 0 10px">' + fmt(ln) + '</p>';
  });
  if (list) html += '</' + list + '>';
  (images || []).forEach(function (im, i) { if (!used[i]) html += '<p style="margin:14px 0 4px"><b>' + esc_(im.label) + '</b></p>' + imgTag(i); });
  var plain = String(text).replace(/^\[\[img \d+\]\]\n?/gm, '').replace(/^\[\[btn (.*)\|(https?:[^\]]+)\]\]$/gm, '$1: $2').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1: $2').replace(/\*\*/g, '').replace(/^## /gm, '').replace(/^  - /gm, '     ◦ ').replace(/^- /gm, '• ');
  var opts = { to: to, subject: subject, body: plain, htmlBody: '<div style="font:16px/1.5 Arial,sans-serif;color:#222;max-width:600px">' + html + '</div>' };
  if (images && images.length) opts.inlineImages = inline;
  try { MailApp.sendEmail(opts); } catch (err) { logMail_(to, subject, text, 'Failed'); throw err; }
  logMail_(to, subject, text, 'Sent');
}
// One row per email in the "Emails" tab, so the admin page can show what went out. Never blocks sending.
function mailType_(subject) {
  var t = String(subject), map = [[/you helped raise/, 'Charity thank-you'], [/on the list/, 'Reservation'], [/order received/, 'Order received'], [/payment not received/, 'Payment not received'], [/sent you a gift/, 'Gift invite'],
    [/Year in Motion: /, 'Alert to you'], [/stats received/, 'Gift stats received'], [/added their stats/, 'Giver update'], [/payment received/, 'Payment received'], [/shipped/, 'Shipped'], [/ready for pickup/, 'Ready for pickup'], [/order cancelled/, 'Cancelled'],
    [/last nudge/, 'Gift reminder (day 4)'], [/add your stats/, 'Gift reminder (day 2)'], [/hasn't opened/, 'Giver nudge (day 5)']];
  for (var i = 0; i < map.length; i++) if (map[i][0].test(t)) return map[i][1];
  return 'Other';
}
function logMail_(to, subject, text, status) {
  try {
    var sh = sheet_(EMAILS, ['Sent', 'To', 'Subject', 'Type', 'Order', 'Status']), m = /(?:YS|YIM)-\d+(?:-\d+)?/.exec(String(subject) + ' ' + String(text));
    sh.appendRow([new Date().toISOString(), String(to), String(subject), mailType_(subject), m ? m[0] : '', status]);
  } catch (e) {}
}
// Mockup pictures sent by the site (data URLs), checked and turned into image blobs.
function previews_(o, bottles) {
  var out = [], arr = Array.isArray(o.previews) ? o.previews : [];
  for (var i = 0; i < bottles.length && i < arr.length && i < MAX_CART; i++) {
    var m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+\/=]+)$/.exec(String(arr[i] || ''));
    if (!m || m[2].length > 900000) continue;
    try { out[i] = ({ label: 'Mockup · ' + bottles[i].name, blob: Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], 'mockup-' + (i + 1) + '.' + (m[1] === 'jpeg' ? 'jpg' : 'png')) }); } catch (e) {}
  }
  return out;
}
function newToken_() { return String(Utilities.getUuid()).replace(/-/g, ''); }
function blankRow_() { var r = []; for (var i = 0; i < HEADERS.length; i++) r.push(''); return r; }
function firstName_(n) { return String(n || '').trim().split(/\s+/)[0] || 'A friend'; }
function giftLink_(settings, token, forName, hand) { return settings.siteUrl ? settings.siteUrl.replace(/[?#].*$/, '') + (/\/$/.test(settings.siteUrl.replace(/[?#].*$/, '')) ? '' : '/') + '?gift=' + token + (forName ? '&for=' + encodeURIComponent(forName) : '') + (hand ? '&hand=1' : '') : ''; }
function signoff_(settings) { return 'Questions? Reply to this email or send me a text.' + '\n\nMarissa' + (settings.contactPhone ? '\n' + settings.contactPhone : ''); }
function trackText_(t) {
  var m = /(fedex|ups|usps)\W*([A-Z0-9]{8,})/i.exec(t), url = '';
  if (m) { var c = m[1].toLowerCase(), n = m[2]; url = c === 'fedex' ? 'https://www.fedex.com/fedextrack/?trknbr=' + n : c === 'ups' ? 'https://www.ups.com/track?tracknum=' + n : 'https://tools.usps.com/go/TrackConfirmAction?tLabels=' + n; }
  return '**Carrier and tracking:** ' + t + (url ? '\n[[btn Track your package|' + url + ']]' : '');
}
// "Payment not received" button in admin: one email with the Venmo link, sent on request (no automatic reminders).
function nudgePayment_(orderId) {
  var settings = getSettings_(), sh = sheet_(ORDERS, HEADERS), n = sh.getLastRow() - 1; if (n < 1) return { ok: false, error: 'No orders' };
  var rows = sh.getRange(2, 1, n, HEADERS.length).getValues(), at = -1, cart = null;
  rows.forEach(function (r, i) { if (r[0] === orderId) { cart = r[24] || r[0]; } });
  if (!cart) return { ok: false, error: 'Order not found' };
  rows.forEach(function (r, i) { if (at < 0 && (r[24] || r[0]) === cart && r[17] !== '') at = i; });
  if (at < 0) return { ok: false, error: 'No order total on this order' };
  var r = rows[at]; if (r[2] !== 'Payment pending') return { ok: false, error: 'This order is not waiting for payment.' };
  var first = firstName_(r[6]), total = Number(r[17]) || 0; if (!r[7] || !(total > 0)) return { ok: false, error: 'No email or amount on this order.' };
  mail_(String(r[7]), 'Year in Motion water bottle: ➡️ payment not received',
    'Hi ' + first + '!\n\nVenmo has not shown a payment for your order yet.\n\n## ➡️ Action needed: pay on Venmo\n**Amount:** $' + total.toFixed(2) + '\n**Send to:** @' + VENMO + '\n**Note:** ' + cart + '\n[[btn Pay $' + total.toFixed(2) + ' on Venmo|' + venmoLink_(total, cart) + ']]\nAlready sent it? Reply to this email and it will get sorted.\n\n' + signoff_(settings));
  sh.getRange(at + 2, 36).setValue(String(r[35] || '') + ',pn');
  return { ok: true };
}
function venmoLink_(total, cartId) { return 'https://venmo.com/' + VENMO + '?txn=pay&amount=' + Number(total).toFixed(2) + '&note=' + encodeURIComponent(cartId + ' Year in Motion'); }
function siteBase_(settings) { return String(settings.siteUrl || SITE_FALLBACK).replace(/[?#].*$/, '').replace(/\/?$/, '/'); }
function adminLink_(settings) { return siteBase_(settings) + 'admin.html'; }
// Where the bottles stand: ready = paid with stats in and not on a sheet yet.
function readiness_(settings) {
  var o = readOrders_().filter(function (x) { return x.status !== 'Cancelled'; }), r = { ready: [], unpaid: 0, noStats: 0 };
  o.forEach(function (x) {
    var hasDesign = !!x.design, paid = PAID_SET.indexOf(x.status) >= 0;
    if (!hasDesign) { r.noStats++; return; }
    if (x.status === 'Paid') r.ready.push(x.orderId); else if (!paid) r.unpaid++;
  });
  r.size = settings.sheetSize; r.enough = r.ready.length >= settings.sheetSize;
  return r;
}
function readyLine_(settings) {
  var r = readiness_(settings);
  return r.enough ? r.ready.length + ' bottles are ready (paid, stats in).' : r.ready.length + ' of ' + r.size + ' bottles ready (paid, stats in).';
}
var HAND = 'Hand-delivered by giver';

function createOrder_(o) {
  if (o.hp) return { ok: false, error: 'Invalid submission' };
  var settings = getSettings_(), state = isOpen_(settings);
  if (!state.open) return { ok: false, error: state.message || 'Orders are paused right now.', closed: true };
  var email = clean_(o.email, 120).toLowerCase(), name = clean_(o.customerName, 80);
  if (!name || !/^[^@\s']+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Please add your name and a valid email.' };
  if (!o.policiesAccepted) return { ok: false, error: 'Please confirm you have read the order policies.' };

  // bottles for the buyer + gift bottles (new cart format), or a single bottle (older format)
  var list = Array.isArray(o.bottles) ? o.bottles : (o.design ? [{ bottleName: o.bottleName, design: o.design, overflowCount: o.overflowCount }] : []);
  var nGift = Math.floor(Number(o.gifts) || 0);
  if (nGift < 0 || nGift > MAX_CART) return { ok: false, error: 'That is too many gift bottles for one order.' };
  var nOwn = list.length;
  if (nOwn + nGift < 1) return { ok: false, error: 'Add at least one bottle to your order.' };
  if (nOwn + nGift > MAX_CART) return { ok: false, error: 'Up to ' + MAX_CART + ' bottles per order, please. For more, please send a separate order.' };
  var bottles = [];
  for (var i = 0; i < nOwn; i++) {
    var bn = clean_(list[i].bottleName, 28), dz = list[i].design || {};
    if (!bn) return { ok: false, error: 'Bottle ' + (i + 1) + ' needs a name.' };
    var cnt = countStickers_(dz);
    if (cnt > settings.maxStickers) return { ok: false, error: 'Bottle ' + (i + 1) + ' has ' + cnt + ' stickers; the most that fit is ' + settings.maxStickers + '. Please remove ' + (cnt - settings.maxStickers) + '.' };
    bottles.push({ name: bn, design: dz, count: cnt, loose: clean_(list[i].overflowCount, 3) });
  }
  var friends = [];
  for (var q = 0; q < nGift; q++) {
    var f0 = (Array.isArray(o.giftFriends) && o.giftFriends[q]) || {}, fn = clean_(f0.name, 40), fc = clean_(f0.contact, 60), isMail = /^[^@\s']+@[^@\s]+\.[^@\s]+$/.test(fc);
    if (!settings.reserve) {
      if (!fn) return { ok: false, error: 'Please add the first name of the friend for gift ' + (q + 1) + '.' };
      if (!isMail && fc.replace(/\D/g, '').length < 10) return { ok: false, error: 'Please add an email or phone number for ' + fn + ', so they get their gift link.' };
    }
    friends.push({ name: fn, contact: fc, email: isMail ? fc.toLowerCase() : '', phone: isMail ? '' : fc, hand: f0.delivery === 'hand' });
  }
  var shippingId = o.shippingId === 'ship' ? 'ship' : 'pickup';
  var address = '';
  if (shippingId === 'ship' && nOwn > 0 && !settings.reserve) {   // while reserving, the address is collected later with the stats
    address = clean_(o.address, 250);
    if (address.length < 10) return { ok: false, error: 'Please add your full shipping address.' };
  }
  if (settings.maxOpenOrders > 0 && openOrderCount_() + nOwn + nGift > settings.maxOpenOrders) {
    var left = Math.max(0, settings.maxOpenOrders - openOrderCount_());
    return { ok: false, error: left ? 'Only ' + left + ' spot' + (left === 1 ? '' : 's') + ' left right now. Please reduce your order.' : 'Orders are paused for now.', closed: !left };
  }
  var cache = CacheService.getScriptCache(), rk = 'rl_' + email, seen = Number(cache.get(rk) || 0);
  if (seen >= 5) return { ok: false, error: 'Too many orders from this email in the last hour. Please try again in a little while.' };
  var codeRes = settings.reserve || settings.pwyw ? { ok: true, percent: 0 } : lookupCode_(o.code);
  if (!codeRes.ok) return codeRes;
  var p = priceOrder_(settings, codeRes, shippingId, nOwn, nGift, friends.filter(function (f) { return !f.hand; }).length, o.amount);   // ← the ONLY prices that count; client numbers are ignored
  var payMethod = ['venmo', 'zelle', 'paypal', 'cashapp'].indexOf(o.payMethod) >= 0 ? o.payMethod : 'venmo';
  var giftMsg = nGift ? clean_(o.giftMessage, 240) : '';
  var shipLabel = shippingId === 'ship' ? 'Ship (USPS)' : 'Local pickup';

  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var cartId, tokens = [], ids = [];
  try {
    var props = PropertiesService.getScriptProperties();
    var seq = Number(props.getProperty('ORDER_SEQ') || 1000) + 1; props.setProperty('ORDER_SEQ', String(seq)); cartId = 'YIM-' + seq;
    var sh = sheet_(ORDERS, HEADERS), now = new Date().toISOString(), k = 0, total = nOwn + nGift; headers_(sh);
    function put(row, id, kind, first) {
      var r = blankRow_();
      for (var c = 0; c < row.length; c++) r[c] = row[c];
      r[0] = id; r[1] = now; r[2] = settings.reserve ? 'Reserved' : 'Payment pending'; r[HEADERS.indexOf('Price point')] = settings.reserve && first ? (settings.pricePoints.indexOf(Number(o.pricePoint)) >= 0 ? Number(o.pricePoint) : '') : ''; r[6] = name; r[7] = email; r[8] = clean_(o.phone, 30);
      r[11] = payMethod; r[12] = p.unit; r[13] = p.code; r[14] = p.unitDiscount; r[15] = p.unitAfter; r[16] = first ? p.shipping : 0; r[17] = first ? p.total : '';
      r[18] = first ? clean_(o.notes, 500) : ''; r[SRC] = first ? clean_(o.src, 80) : ''; r[21] = 'Yes'; r[24] = cartId; r[25] = k + 1; r[26] = kind;
      sh.appendRow(r); ids.push(id);
    }
    bottles.forEach(function (b) {
      var id = total === 1 ? cartId : cartId + '-' + (k + 1), row = blankRow_();
      row[4] = b.name; row[5] = clean_(b.design.year, 4); row[9] = shipLabel; row[10] = address; row[19] = b.count; row[20] = b.loose; row[22] = describe_(b.design); row[23] = JSON.stringify(b.design).slice(0, 45000);
      put(row, id, 'Own', k === 0); k++;
    });
    for (var g = 0; g < nGift; g++) {
      var tok = newToken_(), id2 = cartId + '-' + (k + 1), row2 = blankRow_();
      var gf = friends[g], gfName = gf.name;
      row2[4] = gfName ? '(gift for ' + gfName + ' — waiting for recipient)' : '(gift — waiting for recipient)';
      if (gfName) row2[30] = gfName; if (gf.email) row2[31] = gf.email; if (gf.phone) row2[32] = gf.phone; row2[9] = gf.hand ? HAND : 'Ship (USPS)'; row2[22] = 'GIFT — recipient has not entered their stats yet';
      row2[27] = tok; row2[28] = 'Awaiting recipient'; row2[29] = giftMsg;
      put(row2, id2, 'Gift', k === 0); k++; tokens.push({ token: tok, orderId: id2 });
    }
    if (codeRes.row) { var cs = codesSheet_(); cs.getRange(codeRes.row, 5).setValue((Number(cs.getRange(codeRes.row, 5).getValues()[0][0]) || 0) + 1); }
  } finally { lock.releaseLock(); }
  cache.put(rk, String(seen + 1), 3600);

  var summary = bottles.map(function (b, i) { return 'BOTTLE ' + (i + 1) + ' — ' + b.name + '\n' + describe_(b.design); }).join('\n\n') + (nGift ? (bottles.length ? '\n\n' : '') + 'GIFT BOTTLES: ' + nGift + ' (recipients design their own)' + friends.map(function (f, i) { return f.name || f.contact ? '\n  Gift ' + (i + 1) + ': ' + f.name + (f.contact ? ' (' + f.contact + ')' : '') + ' — ' + (f.hand ? 'hand-delivered by ' + firstName_(name) : 'ships to them') : ''; }).join('') : '');
  var priceLines = (p.count > 1 ? 'Bottles: ' + p.count + ' × $' + p.unit.toFixed(2) + ' = $' + p.original.toFixed(2) : 'Bottle: $' + p.original.toFixed(2)) + (p.pwyw ? ' (your price)' : '') +
    (p.discount ? '\nDiscount (' + p.code + ', ' + p.percent + '%): -$' + p.discount.toFixed(2) : '') +
    '\nShipping: ' + (p.shipping ? '$' + p.shipping.toFixed(2) + (p.shippingGift ? ' (incl. ' + Math.round(p.shippingGift / settings.shippingCost) + ' gift shipment' + (Math.round(p.shippingGift / settings.shippingCost) === 1 ? '' : 's') + ')' : '')   : (p.freeShip ? 'free' : settings.reserve ? 'free' : 'free (pickup or hand-delivery)')) + '\nTOTAL DUE: $' + p.total.toFixed(2) + (p.donation ? '\nGoes to ' + settings.charityName + ': $' + p.donation.toFixed(2) : '');
  var links = tokens.map(function (t, i) { var l = giftLink_(settings, t.token, friends[i].name, friends[i].hand); return l ? 'Gift ' + (i + 1) + ': ' + l : ''; }).filter(Boolean);
  var statusNow = settings.reserve ? 'Reserved' : 'Payment pending';
  var pics = previews_(o, bottles);
  try {
    if (settings.reserve) {
      var eta = settings.reserveEta || 'December 10';
      var ask = settings.contactPhone ? 'Reply to this email or text Marissa at ' + settings.contactPhone + '.' : 'Reply to this email.';
      var perBottle = bottles.map(function (b, i) {
        return '## Bottle ' + (i + 1) + ' · ' + b.name + '\n' + bullets_(describe_(b.design).split('\n').map(nice_).join('\n')) +
          (pics[i] ? '\n[[img ' + i + ']]\nThis is a mockup based on your design. Your actual bottle will vary slightly.' : '');
      }).join('\n\n');
      mail_(email, 'You\'re on the list — Your Year in Motion ' + cartId,
        'Thanks, ' + name + '! Your spot is reserved. Nothing has been charged.' +
        '\n\n## What happens next\n- ' + eta + ': Strava\'s Year in Sport is out. You will get an email or text with a link to add your stats and pay.' +
        '\n- Early reserve price: $' + p.unit.toFixed(2) + ' per bottle' + (settings.reserveDeadline ? ' (until ' + settings.reserveDeadline + ')' : '') + '.' +
        '\n- Your bottle ships about 3 weeks after you pay.' +
        '\n\n## Your estimate\n' + bullets_(priceLines.replace('TOTAL DUE:', 'Estimated total (nothing due yet):')) +
        (perBottle ? '\n\n' + perBottle : '') +
        (nGift ? '\n\n## Gift bottles\n- ' + nGift + ' gift bottle' + (nGift === 1 ? '' : 's') + ' reserved. On ' + eta + ', add your friend' + (nGift === 1 ? '\'s' : 's\'') + ' details and choose delivery for each gift.' : '') +
        (links.length ? '\n\n## Gift links\n' + bullets_(links.join('\n')) : '') +
        '\n\n## Questions or comments?\n💬 ' + ask, pics);
    } else {
      var first = firstName_(name), site = siteBase_(settings);
      var subj = 'Year in Motion water bottle: ✅ order received';
      var bottleSubs = bottles.map(function (b, i) { return '  - Bottle ' + (i + 1) + ': ' + b.name + ' (' + b.count + ' stickers)'; }).join('\n');
      var giftSubs = friends.map(function (f) { return '  - Gift for ' + f.name + (f.email ? '. They get a link by email to add their stats.' : '. Text them the link below.') + (f.hand ? ' You hand-deliver it.' : ' It ships to them.'); }).join('\n');
      var giftTexts = friends.map(function (f, i) { return f.email ? '' : '\n\nText ' + f.name + ' this link to add their stats: ' + (links[i] ? links[i].replace(/^Gift \d+: /, '') : ''); }).join('');
      var orderLines = [
        '- **' + (p.count > 1 ? 'Bottles' : 'Bottle') + ':** ' + (p.count > 1 ? p.count + ' × $' + p.unit.toFixed(2) + ' = $' + p.original.toFixed(2) : '$' + p.original.toFixed(2)) + (p.discount ? ' (−$' + p.discount.toFixed(2) + ' with ' + p.code + ')' : ''),
        bottleSubs, giftSubs,
        '- **Shipping:** ' + (p.shipping ? '$' + p.shipping.toFixed(2) : 'included'),
        '- **Total:** $' + p.total.toFixed(2),
        p.donation ? '- **💛 Goes to ' + settings.charityName + ':** $' + p.donation.toFixed(2) + ' (everything above the $' + settings.cost.toFixed(2) + ' cost to make each bottle)' : ''
      ].filter(Boolean).join('\n');
      var ownPickup = bottles.length && shippingId === 'pickup';
      mail_(email, subj,
        'Thanks, ' + first + '!\n\nYour Year in Motion water bottle order is in.' +
        '\n\n**What happens next:**\n1. Marissa confirms your Venmo payment of $' + p.total.toFixed(2) + '.\n2. Your ' + (p.count > 1 ? 'order goes' : 'bottle goes') + ' into production.\n3. ' + (ownPickup ? 'It is ready for pickup in Austin in less than 3 weeks. You get an email when it is.' : 'It ships in less than 3 weeks. You get an email with tracking.') +
        '\n\n**Your order ' + cartId + ':**\n' + orderLines + giftTexts +
        '\n\nNeed to cancel? Reply to this email before it is printed.' + (settings.siteUrl ? ' [Full policy](' + site + '#policy)' : '') +
        '\n\n' + signoff_(settings), pics);
      friends.forEach(function (f, i) {   // invite each friend automatically; phone-only friends are on the gifter's email and the alert to Marissa
        if (!f.email || !tokens[i]) return;
        var lnk = giftLink_(settings, tokens[i].token, f.name, f.hand);
        if (!lnk) return;
        try {
          mail_(f.email, 'Year in Motion water bottle: 🎁 ' + first + ' sent you a gift',
            'Hi ' + firstName_(f.name) + '!\n\n' + first + ' sent you a custom Year in Motion water bottle.' + (giftMsg ? '\n\n"' + giftMsg + '"' : '') +
            '\n\n## ➡️ Action needed: add your stats\n[[btn Open your gift|' + lnk + ']]\nAdd your name, stats and races, watch the bottle come together, then save. It takes less than 5 minutes, and your bottle ships in less than 3 weeks.' +
            (settings.charityName && charityOn_(settings) ? '\n\n💛 P.S. Your bottle comes with a donation to the ' + settings.charityName + ', made in your name.' : '') +
            '\n\n' + signoff_(settings));
        } catch (e2) {}
      });
    }
  } catch (e) {}
  try {
    var nB = p.count, minOk = money_(settings.cost * nB + p.shipping), phoneOnly = friends.filter(function (f) { return !f.email; }).length;
    var statsLine = nGift ? 'Stats: waiting on ' + friends.map(function (f) { return f.name || 'a friend'; }).join(', ') + '.' : 'Stats: all in.';
    mail_(Session.getEffectiveUser().getEmail(), settings.reserve ? 'Year in Motion: reservation ' + cartId + ' (' + nB + ')' : 'Year in Motion: ➡️ new order ' + cartId + ' (' + nB + ' bottle' + (nB === 1 ? '' : 's') + ')',
      '**' + name + '** (' + email + ') ' + (settings.reserve ? 'reserved' : 'ordered') + ' ' + nB + ' bottle' + (nB === 1 ? '' : 's') + '.' +
      (settings.reserve ? '' : '\n\n## Your to-dos\n1 ➡️ **Check Venmo** for at least $' + minOk.toFixed(2) + ' with ' + cartId + ' in the note.\n2 ➡️ [In admin](' + adminLink_(settings) + '), press Mark paid, or Payment not received.\n3 🔜 **Printer:** ' + readyLine_(settings) + ' You will get an email when it is time to order bottles.') +
      '\n\n' + statsLine +
      (phoneOnly ? '\n\n## ➡️ Text these links\n' + friends.map(function (f, i) { return f.email ? '' : '- ' + f.name + ' ' + f.phone + ': ' + (links[i] || '').replace(/^Gift \d+: /, ''); }).filter(Boolean).join('\n') : '') +
      (settings.reserve ? '\n\nAdmin: ' + adminLink_(settings) : ''), pics);
  } catch (e) {}
  return { ok: true, orderId: cartId, orderIds: ids, status: statusNow, reserve: !!settings.reserve, pricing: p, summary: summary, gifts: tokens, emailed: true };
}

/* ---------- gifts ---------- */
function findGiftRow_(token) {
  token = String(token || '').replace(/[^a-f0-9]/gi, '');
  if (token.length < 32) return null;
  var sh = sheet_(ORDERS, HEADERS), n = sh.getLastRow() - 1; if (n < 1) return null;
  var rows = sh.getRange(2, 1, n, HEADERS.length).getValues();
  for (var i = 0; i < rows.length; i++) if (String(rows[i][27]) === token) return { index: i + 2, row: rows[i], sh: sh };
  return null;
}
function giftInfo_(token) {
  var f = findGiftRow_(token);
  if (!f || f.row[2] === 'Cancelled') return { ok: false, error: "This gift link isn't valid. Ask the person who sent it for a new one." };
  if (f.row[28] !== 'Awaiting recipient' && f.row[28] !== 'Draft') return { ok: false, redeemed: true, error: 'This gift has already been set up — your design is in! If you need a change, reply to the email from the person who sent it.' };
  var out = { ok: true, giver: firstName_(f.row[6]), message: String(f.row[29] || ''), hand: f.row[9] === HAND, maxStickers: getSettings_().maxStickers };
  if (f.row[28] === 'Draft') out.draft = { design: String(f.row[23] || ''), recipientName: String(f.row[30] || ''), email: String(f.row[31] || ''), phone: String(f.row[32] || ''), notes: String(f.row[18] || ''), address: String(f.row[10] || '') };
  return out;   // never prices, emails or addresses of the giver   // never prices, emails or addresses
}
function redeemGift_(o) {
  if (o.hp) return { ok: false, error: 'Invalid submission' };
  var settings = getSettings_();
  var fin = o.finalize !== false;   // false = "Save for later": keep the draft, send nothing
  var email = clean_(o.email, 120).toLowerCase(), name = clean_(o.recipientName, 80), bottleName = clean_(o.bottleName, 28);
  if (fin && (!name || !/^[^@\s']+@[^@\s]+\.[^@\s]+$/.test(email))) return { ok: false, error: 'Please add your name and a valid email.' };
  if (!fin && email && !/^[^@\s']+@[^@\s]+\.[^@\s]+$/.test(email)) email = '';
  if (!bottleName) return { ok: false, error: 'Please add the name for your bottle.' };
  var address = clean_(o.address, 250);
  var design = o.design || {}, count = countStickers_(design);
  if (count > settings.maxStickers) return { ok: false, error: 'That design has ' + count + ' stickers; the most that fit is ' + settings.maxStickers + '. Please remove ' + (count - settings.maxStickers) + '.' };
  var cache = CacheService.getScriptCache(), tk = String(o.token || '').slice(0, 40), seen = Number(cache.get('gr_' + tk) || 0);
  if (seen >= 8) return { ok: false, error: 'Too many tries. Please wait a bit and try again.' };
  cache.put('gr_' + tk, String(seen + 1), 3600);
  var giver, giverEmail, cartId, orderId, giftMsg, hand = false;
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var f = findGiftRow_(o.token);                                   // re-checked inside the lock so a link can only be used once
    if (!f || f.row[2] === 'Cancelled') return { ok: false, error: "This gift link isn't valid." };
    if (f.row[28] !== 'Awaiting recipient' && f.row[28] !== 'Draft') return { ok: false, redeemed: true, error: 'This gift has already been set up.' };
    var r = f.index, sh = f.sh;
    hand = f.row[9] === HAND;
    if (hand) address = 'Hand-delivered by ' + firstName_(f.row[6]); else if (fin && address.length < 10) return { ok: false, error: 'Please add your full shipping address.' };
    sh.getRange(r, 5).setValue(bottleName); sh.getRange(r, 6).setValue(clean_(design.year, 4)); sh.getRange(r, 11).setValue(address);
    sh.getRange(r, 19).setValue(clean_(o.notes, 500)); sh.getRange(r, 20).setValue(count); sh.getRange(r, 21).setValue(clean_(o.overflowCount, 3));
    sh.getRange(r, 23).setValue(describe_(design)); sh.getRange(r, 24).setValue(JSON.stringify(design).slice(0, 45000));
    sh.getRange(r, 29).setValue(fin ? 'Designed' : 'Draft'); sh.getRange(r, 30).setValue(f.row[29]);
    sh.getRange(r, 31).setValue(name); sh.getRange(r, 32).setValue(email); sh.getRange(r, 33).setValue(clean_(o.phone, 30));
    giver = f.row[6]; giverEmail = f.row[7]; cartId = f.row[24]; orderId = f.row[0]; giftMsg = f.row[29];
  } finally { lock.releaseLock(); }
  if (!fin) return { ok: true, draft: true, orderId: orderId };
  var summary = describe_(design), gFirst = firstName_(name), giverFirst = firstName_(giver);
  var bottleLines = bullets_(summary.split('\n').map(nice_).join('\n'));
  try {
    mail_(email, 'Year in Motion water bottle: ✅ stats received',
      'Thanks, ' + gFirst + '!\n\nYour stats are in, and your bottle is in production.' +
      '\n\n## What happens next\n' + (hand ? '- ' + giverFirst + ' will hand-deliver your bottle. No shipping, nothing to pay.' : '- Your bottle ships to the address below in less than 3 weeks.\n- You will get an email with tracking when it does.') +
      '\n\n## Your bottle\n' + bottleLines + (hand ? '' : '\n- **Shipping to:** ' + address) + '\n\n' + signoff_(settings));
  } catch (e) {}
  try {
    var waiting = 0, wsh = sheet_(ORDERS, HEADERS), wn = wsh.getLastRow() - 1; (wn > 0 ? wsh.getRange(2, 1, wn, HEADERS.length).getValues() : []).forEach(function (x) { if ((x[24] || x[0]) === cartId && (x[28] === 'Awaiting recipient' || x[28] === 'Draft')) waiting++; });
    mail_(giverEmail, 'Year in Motion water bottle: ✅ ' + gFirst + ' added their stats',
      'Hi ' + giverFirst + '!\n\n' + gFirst + ' added their stats. ' + (waiting ? waiting + ' more friend' + (waiting === 1 ? ' is' : 's are') + ' still to add theirs.' : 'Every bottle in your order now has its stats, so it is all heading to production.') + '\n\nNothing for you to do.\n\n' + signoff_(settings));
  } catch (e) {}
  return { ok: true, orderId: orderId, summary: summary };
}

/* ---------- admin ---------- */
function readOrders_() {
  var sh = sheet_(ORDERS, HEADERS), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, HEADERS.length).getValues().map(function (r) {
    return { orderId: r[0], createdAt: r[1], status: r[2], paidAt: r[3], bottleName: r[4], year: r[5], customerName: r[6], email: r[7], phone: r[8],
      shippingLabel: r[9], address: r[10], payMethod: r[11], originalPrice: r[12], code: r[13], discount: r[14], afterDiscount: r[15],
      shippingCost: r[16], total: r[17], notes: r[18], pricePoint: r[HEADERS.indexOf('Price point')], stickerCount: r[19], overflowCount: r[20], stickerSummary: r[22], design: r[23],
      cartId: r[24] || r[0], kind: r[26] || 'Own', giftToken: r[27], giftState: r[28], giftMessage: r[29], recipientName: r[30], recipientEmail: r[31], recipientPhone: r[32], amountReceived: r[RECV], source: r[SRC] || '' };
  });
}
function adminState_() {
  var st = getSettings_();
  return { ok: true, orders: readOrders_(), settings: st, charity: charityTally_(st), thanked: PropertiesService.getScriptProperties().getProperty('CHARITY_THANKED') || '', codes: readCodes_().map(function (c) { return { code: c.code, percent: c.percent, active: c.active, expires: c.expires, used: c.used }; }),
    openCount: openOrderCount_(), statuses: STATUSES, bottlesOrdered: Number(PropertiesService.getScriptProperties().getProperty('BOTTLES_ORDERED')) || 0 };
}
function headers_(sh) { [RECV, SRC].forEach(function (i) { if (String(sh.getRange(1, i + 1).getValues()[0][0]) !== HEADERS[i]) sh.getRange(1, i + 1).setValue(HEADERS[i]); }); }   // older sheets get the new column title
function setStatus_(ids, status, received) {
  if (STATUSES.indexOf(status) < 0) return { ok: false, error: 'Bad status' };
  var recv = received === '' || received === undefined || received === null ? null : Math.round(Number(received) * 100) / 100;
  if (recv !== null && !(recv >= 0 && recv <= 100000)) return { ok: false, error: 'Enter the amount received as a number.' };
  var sh = sheet_(ORDERS, HEADERS), n = sh.getLastRow() - 1; if (n < 1) return { ok: true };
  if (recv !== null) {   // stored once per order, on the row that carries the order total
    headers_(sh);
    var rows = sh.getRange(2, 1, n, 25).getValues(), cart = null;
    rows.forEach(function (r) { if (ids.indexOf(r[0]) >= 0) cart = r[24] || r[0]; });
    var at = -1; rows.forEach(function (r, i) { if (at < 0 && (r[24] || r[0]) === cart && r[17] !== '') at = i; });
    if (at < 0) rows.forEach(function (r, i) { if (at < 0 && ids.indexOf(r[0]) >= 0) at = i; });
    if (at >= 0) sh.getRange(at + 2, RECV + 1).setValue(recv);
  }
  var all = sh.getRange(2, 1, n, 25).getValues(), col = all.map(function (r) { return r[0]; });
  var carts = {};
  if (status === 'Paid') ids.forEach(function (id) { var i = col.indexOf(id); if (i >= 0) carts[all[i][24] || all[i][0]] = true; });   // one payment covers every bottle in the order
  all.forEach(function (r, i) {
    var hit = ids.indexOf(r[0]) >= 0 || (status === 'Paid' && carts[r[24] || r[0]] && (r[2] === 'Payment pending' || r[2] === 'Reserved'));
    if (!hit) return;
    sh.getRange(i + 2, 3).setValue(status);
    if (status === 'Paid' && !r[3]) sh.getRange(i + 2, 4).setValue(new Date().toISOString());   // keep the first paid time when only fixing the amount
  });
  return { ok: true };
}
function saveCode_(c) {
  var code = String(c.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  var pct = Number(c.percent);
  if (!code || !(pct > 0 && pct <= 100)) return { ok: false, error: 'Code needs letters/numbers and a percent between 1 and 100.' };
  var sh = codesSheet_(), existing = readCodes_().filter(function (x) { return x.code === code; })[0];
  var row = [code, pct, c.active ? 'TRUE' : 'FALSE', clean_(c.expires, 20)];
  if (existing) sh.getRange(existing.row, 1, 1, 4).setValues([row]); else sh.appendRow(row.concat([0]));
  return { ok: true };
}


/* ---------- admin: email templates, what is scheduled, what went out ---------- */
function emailTemplates_(s) {
  var ch = s.charityName || 'the charity', sig = signoff_(s), P = 'Year in Motion water bottle: ';
  var pay = '## ➡️ Action needed: pay on Venmo\n**Amount:** $[total]\n**Send to:** @' + VENMO + '\n**Note:** [order number]\n[Pay on Venmo button]\nAlready sent it? Reply to this email and it will get sorted.';
  return [
    { id: 'order', name: 'Order received', to: 'The buyer', when: 'Right after they place an order', subject: P + '✅ order received', body: 'Thanks, [First]!\n\nYour Year in Motion water bottle order is in.\n\n**What happens next:**\n1. Marissa confirms your Venmo payment of $[total].\n2. Your bottle goes into production.\n3. [[if ships]]It ships in less than 3 weeks. You get an email with tracking.[[else pickup]]It is ready for pickup in Austin in less than 3 weeks. You get an email when it is.[[/if]]\n\n**Your order [order number]:**\n- **Bottles:** [n] × $[price] = $[total]\n  - Bottle 1: [name] ([n] stickers)\n- **Shipping:** included\n- **Total:** $[total]\n' + (s.pwyw ? '- **💛 Goes to ' + ch + ':** $[donation]\n' : '') + '\nNeed to cancel? Reply to this email before it is printed. [Full policy]([site]#policy)\n\n' + sig },
    { id: 'pn', name: 'Payment not received', to: 'The buyer', when: 'When you press Payment not received in admin (one email per press)', subject: P + '➡️ payment not received', body: 'Hi [First]!\n\nVenmo has not shown a payment for your order yet.\n\n' + pay + '\n\n' + sig },
    { id: 'paid', name: 'Payment received', to: 'The buyer', when: 'Within 10 minutes of you marking the order Paid', subject: P + '✅ payment received', body: 'Thanks, [First]! (or "Got it, thank you, [First]!" after a Payment not received email)\n\nPayment received, and your bottle is in production.\n\nIt ships in less than 3 weeks, and you will get an email with tracking when it does.' + (s.pwyw && s.charityName ? '\n\n💛 $[share] of your payment goes to ' + ch + '. In January, every buyer gets an email with the total we raised together.' : '') + '\n\n' + sig },
    { id: 'shipped', name: 'Shipped', to: 'Whoever gets the bottle', when: 'Within 10 minutes of you marking it Shipped (not pickup or hand-delivered)', subject: P + '📦 shipped', body: 'Hi [First]!\n\nYour bottle is on its way.\n\n## Shipping info\n**Carrier and tracking:** [FedEx or UPS] [tracking number]\n[Track your package button]\n\n## Care\nHand wash the bottle and lid with mild soap and a soft sponge. No dishwasher, microwave or freezer.\n\n' + sig },
    { id: 'pickup', name: 'Ready for pickup', to: 'The buyer (local pickup orders)', when: 'Within 10 minutes of you marking a pickup order Shipped', subject: P + '✅ ready for pickup', body: 'Hi [First]!\n\nYour bottle is ready for pickup in Austin.\n\n## ➡️ Action needed: pick a time\nReply to this email with a time that works.\n\n## Care\nHand wash the bottle and lid with mild soap and a soft sponge. No dishwasher, microwave or freezer.\n\n' + sig },
    { id: 'cancel', name: 'Order cancelled', to: 'The buyer', when: 'Within 10 minutes of you setting the order to Cancelled (type "skip" in its Emailed column to stay quiet)', subject: P + '✅ order cancelled', body: 'Hi [First]!\n\nYour order [order number] is cancelled.\n\nIf you already sent a Venmo payment, it will be refunded.\n\n' + sig },
    { id: 'invite', name: 'Gift invite', to: 'The friend receiving a gift', when: 'Right after the giver orders', subject: P + '🎁 [Giver] sent you a gift', body: 'Hi [Friend]!\n\n[Giver] sent you a custom Year in Motion water bottle.\n\n"[Their note, if any]"\n\n## ➡️ Action needed: add your stats\n[Open your gift button]\nAdd your name, stats and races, watch the bottle come together, then save. It takes less than 5 minutes, and your bottle ships in less than 3 weeks.\n\n💛 P.S. Your bottle comes with a donation to the ' + ch + ', made in your name.\n\n' + sig },
    { id: 'r2', name: 'Gift reminder, day 2', to: 'The friend', when: '2 days after the order, if stats are still missing', subject: P + '➡️ add your stats', body: 'Hi [Friend]!\n\nA quick nudge: [Giver] sent you a custom Year in Motion water bottle, and it is waiting for your stats.\n\n## ➡️ Action needed: add your stats\n[Open your gift 👀 button]\nIt takes less than 5 minutes, and your bottle ships in less than 3 weeks.\n\n' + sig },
    { id: 'r4', name: 'Gift last nudge, day 4', to: 'The friend', when: '4 days after the order, if still no stats', subject: P + '➡️ last nudge, add your stats', body: 'Hi [Friend]!\n\nYour bottle can\'t be made until your stats are in.\n\n## ➡️ Action needed: add your stats\n[Open your gift 👀 button]\nIt takes less than 5 minutes.\n\n' + sig },
    { id: 'g5', name: 'Giver nudge, day 5', to: 'The buyer who gave the gift', when: '5 days after, if the friend still hasn\'t added stats', subject: P + '⏳ [Friend] hasn\'t opened their gift', body: 'Hi [Giver]!\n\n[Friend] hasn\'t added their stats yet. A quick text from you may help.\n\nTheir link: [private link]\n\n' + sig },
    { id: 'stats', name: 'Gift stats received', to: 'The friend', when: 'When they save their stats', subject: P + '✅ stats received', body: 'Thanks, [Friend]!\n\nYour stats are in, and your bottle is in production.\n\n**What happens next:**\n[[if ships]]- Your bottle ships to the address below in less than 3 weeks.\n- You get an email with tracking when it does.[[else hand]]- [Giver] will hand-deliver your bottle. No shipping, nothing to pay.[[/if]]\n\n**Your bottle:**\n- [stickers]\n[[if ships]]- **Shipping to:** [address][[/if]]\n\n' + sig },
    { id: 'giver', name: 'Giver update', to: 'The buyer who gave the gift', when: 'When their friend saves stats', subject: P + '✅ [Friend] added their stats', body: 'Hi [Giver]!\n\n[Friend] added their stats. [n] more friends are still to add theirs. (or: Every bottle in your order now has its stats, so it is all heading to production.)\n\nNothing for you to do.\n\n' + sig },
    { id: 'thanks', name: 'Charity thank-you', to: 'Every paid buyer', when: 'When you press Email thank-yous (once, January)', subject: P + '💛 you helped raise $[total] for ' + ch, body: 'Hi [First]!\n\nThank you for ordering a Year in Motion bottle. Everything above the $' + (s.cost || 0) + ' cost of materials went to ' + ch + ', and together [n] bottles raised $[total].\n\n[Receipt link, if you add one]\n\nThank you for being part of it, and for every mile this year.\n\nMarissa' },
    { id: 'alert', name: 'New order alert', to: 'You', when: 'Right after an order', subject: 'Year in Motion: ➡️ new order [order number] ([n] bottles)', body: '**[Name]** ([email]) ordered [n] bottles.\n\n## Your to-dos\n1 ➡️ **Check Venmo** for at least $[cost × n] with [order number] in the note.\n2 ➡️ [In admin]([admin link]), press Mark paid, or Payment not received.\n3 🔜 **Printer:** [x] of ' + s.sheetSize + ' bottles ready (paid, stats in). You will get an email when it is time to order bottles.\n\nStats: [all in, or waiting on Riley].' },
    { id: 'ready', name: 'Ready for the printer', to: 'You', when: 'Once ' + s.sheetSize + ' bottles are paid with stats in (again only if the set changes)', subject: 'Year in Motion: ➡️ ready for the printer ([n] bottles)', body: '## Your to-dos\n1 ➡️ **Order [n] water bottles** on Amazon (next-day delivery).\n2 ➡️ [Download the gang sheet]([admin link])\n3 ➡️ **Send it to Transfer Ninja,** then press Mark selected "On sheet" in admin.' }
  ];
}
function emailSchedule_(s) {
  var props = PropertiesService.getScriptProperties(), start = props.getProperty('SWEEP_START') || '', auto = false, out = [], now = new Date();
  try { auto = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'notifySweep_'; }); } catch (e) {}
  var sh = sheet_(ORDERS, HEADERS), n = sh.getLastRow() - 1; if (n < 1 || !start) return { auto: auto, start: start, items: [] };
  var rows = sh.getRange(2, 1, n, HEADERS.length).getValues(), E = 34, R = 35, seenPaid = {};
  var due = function (iso, days) { return new Date(new Date(iso).getTime() + days * 86400000).toISOString(); };
  rows.forEach(function (r) {
    if (String(r[1]) < start || String(r[E]) === 'skip' || r[2] === 'Cancelled') return;
    var cart = r[24] || r[0], isGift = r[26] === 'Gift', soon = 'Next sweep (within 10 minutes)';
    if (PAID_SET.indexOf(r[2]) >= 0 && !r[E] && !seenPaid[cart]) { seenPaid[cart] = 1; out.push({ type: 'Payment received', to: String(r[7]), order: cart, when: soon }); }
    if (r[2] === 'Shipped' && r[E] !== 'Shipped' && r[9] !== HAND && r[9] !== 'Local pickup') out.push({ type: 'Shipped', to: String(isGift ? r[31] : r[7]), order: r[0], when: soon });
    if (isGift && r[28] === 'Awaiting recipient') {
      var done = String(r[R]);
      if (r[31] && done.indexOf('r2') < 0) out.push({ type: 'Gift reminder (day 2)', to: String(r[31]), order: r[0], when: due(r[1], 2) });
      if (r[31] && done.indexOf('r4') < 0) out.push({ type: 'Gift reminder (day 4)', to: String(r[31]), order: r[0], when: due(r[1], 4) });
      if (r[7] && done.indexOf('g5') < 0) out.push({ type: 'Giver nudge (day 5)', to: String(r[7]), order: r[0], when: due(r[1], 5) });
    }
  });
  out.forEach(function (x) { if (x.when.charAt(0) !== 'N' && new Date(x.when) < now) x.when = 'Next sweep (overdue)'; });
  return { auto: auto, start: start, items: out };
}
function emailOverview_() {
  var s = getSettings_(), log = [], sh = ss_().getSheetByName(EMAILS);
  if (sh && sh.getLastRow() > 1) {
    var n = Math.min(200, sh.getLastRow() - 1);
    log = sh.getRange(sh.getLastRow() - n + 1, 1, n, 6).getValues().reverse().map(function (r) { return { sent: String(r[0]), to: String(r[1]), subject: String(r[2]), type: String(r[3]), order: String(r[4]), status: String(r[5]) }; });
  }
  return { ok: true, templates: emailTemplates_(s), schedule: emailSchedule_(s), log: log, thanked: PropertiesService.getScriptProperties().getProperty('CHARITY_THANKED') || '' };
}

/* ---------- web endpoints ---------- */
function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    if (body.action === 'order') return json_(createOrder_(body.order || {}));
    if (body.action === 'redeem') return json_(redeemGift_(body.gift || {}));
    var auth = checkKey_(body.key); if (!auth.ok) return json_(auth);
    switch (body.action) {
      case 'admin_state': return json_(adminState_());
      case 'status': return json_(setStatus_(body.orderIds || [], body.status, body.received));
      case 'charity_thanks': return json_(charityThanks_(body));
      case 'email_overview': return json_(emailOverview_());
      case 'set_bottles_ordered': { var bo = Math.max(0, Math.min(1000, Math.round(Number(body.count) || 0))); PropertiesService.getScriptProperties().setProperty('BOTTLES_ORDERED', String(bo)); return json_({ ok: true, bottlesOrdered: bo }); }
      case 'nudge_payment': return json_(nudgePayment_(String(body.orderId || '')));
      case 'set_setting':
        if (['ORDERS_OPEN', 'MAX_OPEN_ORDERS', 'MAX_STICKERS', 'PRICE', 'SHIPPING_COST', 'CLOSED_MESSAGE', 'SITE_URL', 'SHEET_SIZE', 'LIST_PRICE', 'RESERVE_MODE', 'RESERVE_PRICE', 'RESERVE_FULL_PRICE', 'RESERVE_DEADLINE', 'RESERVE_ETA', 'CONTACT_PHONE', 'RESERVE_PRICE_POINTS', 'FREE_SHIP_MIN', 'BONUS_MIN', 'BONUS_TEXT', 'PAY_WHAT_YOU_WANT', 'SUGGESTED_PRICE', 'COST_PER_BOTTLE', 'CHARITY_NAME', 'CHARITY_URL', 'CHARITY_END'].indexOf(body.name) < 0) return json_({ ok: false, error: 'Unknown setting' });
        setSetting_(body.name, body.value); return json_({ ok: true });
      case 'save_code': return json_(saveCode_(body.code || {}));
    }
    return json_({ ok: false, error: 'Unknown action' });
  } catch (err) { return json_({ ok: false, error: 'Server error' }); }
}
function doGet(e) {
  var a = (e && e.parameter && e.parameter.action) || '';
  if (a === 'config') return json_(publicConfig_());
  if (a === 'gift') return json_(giftInfo_(e.parameter.token));
  if (a === 'code') { var r = lookupCode_(e.parameter.code); return json_(r.none ? { ok: false, error: 'Enter a code' } : r.ok ? { ok: true, code: r.code, percent: r.percent } : r); }
  return json_({ ok: true, service: 'year-in-motion orders' });   // no customer data is ever returned by GET
}

/** Run once from the Apps Script editor to create the tabs and confirm everything is wired up. */
function setupAndTest() {
  settingsSheet_(); codesSheet_(); sheet_(ORDERS, HEADERS);
  Logger.log('ADMIN_KEY set: ' + !!key_());
  Logger.log('Config: ' + JSON.stringify(publicConfig_()));
}

/* ---------- automatic emails: payment received, shipped, gift reminders ----------
 * Runs every 10 minutes (set up once with setupTriggers). It only looks at orders placed AFTER setupTriggers ran,
 * so older orders never get surprise emails. Type "skip" in an order's Emailed column to keep it quiet.
 * Enter the Tracking number in the Orders sheet BEFORE setting an order to Shipped, so the email includes it. */
var PAID_SET = ['Paid', 'On sheet', 'Printed'];
function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'notifySweep_') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('notifySweep_').timeBased().everyMinutes(10).create();
  PropertiesService.getScriptProperties().setProperty('SWEEP_START', new Date().toISOString());
  Logger.log('Automatic emails are on. Only orders placed from now on are included.');
}
function notifySweep_() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  try {
    var start = PropertiesService.getScriptProperties().getProperty('SWEEP_START'); if (!start) return;
    var settings = getSettings_(), sh = sheet_(ORDERS, HEADERS), n = sh.getLastRow() - 1; if (n < 1) return;
    sh.getRange(1, 35, 1, 3).setValues([['Emailed', 'Reminders', 'Tracking']]);
    var rows = sh.getRange(2, 1, n, HEADERS.length).getValues(), now = new Date(), E = 34, R = 35, T = 36, paidDone = {};
    var setCell = function (i, col, v) { sh.getRange(i + 2, col + 1).setValue(v); rows[i][col] = v; };
    rows.forEach(function (r, i) {
      if (r[2] === 'Cancelled' && String(r[1]) >= start && r[E] !== 'skip' && r[E] !== 'Cancelled' && r[26] !== 'Gift') {   // cancelled: tell the buyer once
        try { var cf = firstName_(r[6]); if (r[7]) mail_(String(r[7]), 'Year in Motion water bottle: ✅ order cancelled', 'Hi ' + cf + '!\n\nYour order ' + (r[24] || r[0]) + ' is cancelled.\n\nIf you already sent a Venmo payment, it will be refunded.\n\n' + signoff_(settings)); rows.forEach(function (x, k) { if ((x[24] || x[0]) === (r[24] || r[0]) && x[2] === 'Cancelled') setCell(k, E, 'Cancelled'); }); } catch (e4) {}
        return;
      }
      if (String(r[1]) < start || String(r[E]) === 'skip' || r[2] === 'Cancelled') return;
      var cart = r[24] || r[0], isGift = r[26] === 'Gift';
      try {
        // 1. payment received, once per order, to the person who ordered
        if (PAID_SET.indexOf(r[2]) >= 0 && !r[E] && !paidDone[cart]) {
          paidDone[cart] = true;
          var first = firstName_(r[6]), give = '';
          if (settings.pwyw && charityOn_(settings)) {   // this order's share for the charity: received (or total due) − shipping − cost × bottles
            var cartRows = rows.filter(function (x) { return (x[24] || x[0]) === cart; }), head = cartRows.filter(function (x) { return x[17] !== ''; })[0] || r;
            var got = head[RECV] !== '' && head[RECV] !== undefined && !isNaN(Number(head[RECV])) ? Number(head[RECV]) : Number(head[17]) || 0;
            var share = money_(Math.max(0, got - (Number(head[16]) || 0) - settings.cost * cartRows.length));
            if (share > 0) give = '\n\n💛 $' + share.toFixed(2) + ' of your payment goes to ' + settings.charityName + '. In January, every buyer gets an email with the total we raised together.';
          }
          mail_(String(r[7]), 'Year in Motion water bottle: ✅ payment received',
            (String((rows.filter(function (x) { return (x[24] || x[0]) === cart && x[17] !== ''; })[0] || r)[R]).indexOf('pn') >= 0 ? 'Got it, thank you, ' + first + '!' : 'Thanks, ' + first + '!') + '\n\n' + (rows.some(function (x) { return (x[24] || x[0]) === cart && x[26] !== 'Gift'; })
              ? 'Payment received, and your bottle is in production.\n\nIt ships in less than 3 weeks, and you will get an email with tracking when it does.'
              : 'Payment received. Each gift goes into production as soon as your friend adds their stats.') + give + '\n\n' + signoff_(settings));
          rows.forEach(function (x, k) { if ((x[24] || x[0]) === cart && PAID_SET.indexOf(x[2]) >= 0 && !x[E]) setCell(k, E, 'Paid'); });
        }
        // 2. shipped, to whoever gets the bottle
        if (r[2] === 'Shipped' && r[E] !== 'Shipped') {
          var shipsOut = r[9] !== HAND && r[9] !== 'Local pickup', pickup = r[9] === 'Local pickup', to = isGift ? String(r[31]) : String(r[7]), nm = firstName_(isGift ? r[30] : r[6]);
          if (shipsOut && to) mail_(to, 'Year in Motion water bottle: 📦 shipped',
            'Hi ' + nm + '!\n\nYour bottle is on its way.' + (r[T] ? '\n\n## Shipping info\n' + trackText_(String(r[T])) : '') +
            '\n\n## Care\nHand wash the bottle and lid with mild soap and a soft sponge. No dishwasher, microwave or freezer.\n\n' + signoff_(settings));
          if (pickup && to) mail_(to, 'Year in Motion water bottle: ✅ ready for pickup',
            'Hi ' + nm + '!\n\nYour bottle is ready for pickup in Austin.\n\n## ➡️ Action needed: pick a time\nReply to this email with a time that works.\n\n## Care\nHand wash the bottle and lid with mild soap and a soft sponge. No dishwasher, microwave or freezer.\n\n' + signoff_(settings));
          setCell(i, E, 'Shipped');
        }
        // 3. gift reminders: the friend on day 2 and 4, the gifter on day 5, while the friend hasn't added stats
        if (isGift && r[28] === 'Awaiting recipient') {
          var age = (now - new Date(r[1])) / 86400000, done = String(r[R]), giver = firstName_(r[6]), fr = String(r[30] || '') || 'your friend';
          var lnk = giftLink_(settings, String(r[27]), String(r[30] || ''), r[9] === HAND);
          if (r[31] && lnk && age >= 4 && done.indexOf('r4') < 0) {
            mail_(String(r[31]), 'Year in Motion water bottle: ➡️ last nudge, add your stats', 'Hi ' + firstName_(r[30] || 'there') + "!\n\nYour bottle can't be made until your stats are in.\n\n## ➡️ Action needed: add your stats\n[[btn Open your gift 👀|" + lnk + ']]\nIt takes less than 5 minutes.\n\n' + signoff_(settings));
            done += ',r2,r4'; setCell(i, R, done);
          } else if (r[31] && lnk && age >= 2 && done.indexOf('r2') < 0) {
            mail_(String(r[31]), 'Year in Motion water bottle: ➡️ add your stats', 'Hi ' + firstName_(r[30] || 'there') + '!\n\nA quick nudge: ' + giver + ' sent you a custom Year in Motion water bottle, and it is waiting for your stats.\n\n## ➡️ Action needed: add your stats\n[[btn Open your gift 👀|' + lnk + ']]\nIt takes less than 5 minutes, and your bottle ships in less than 3 weeks.\n\n' + signoff_(settings));
            done += ',r2'; setCell(i, R, done);
          }
          if (age >= 5 && done.indexOf('g5') < 0 && r[7]) {
            mail_(String(r[7]), 'Year in Motion water bottle: ⏳ ' + (r[30] || 'your friend') + " hasn't opened their gift", 'Hi ' + firstName_(r[6]) + '!\n\n' + (r[30] || 'Your friend') + " hasn't added their stats yet. A quick text from you may help." + (lnk ? '\n\nTheir link: ' + lnk : '') + '\n\n' + signoff_(settings));
            setCell(i, R, done + ',g5');
          }
        }
      } catch (e) {}
    });
    // 4. printer-ready alert: once enough bottles are paid with stats in, and again only when that set changes
    try {
      var rd = readiness_(settings), sig = rd.ready.slice().sort().join(','), props = PropertiesService.getScriptProperties();
      if (rd.enough && sig !== props.getProperty('READY_SIG')) {
        props.setProperty('READY_SIG', sig);
        mail_(Session.getEffectiveUser().getEmail(), 'Year in Motion: ➡️ ready for the printer (' + rd.ready.length + ' bottles)',
          '## Your to-dos\n1 ➡️ **Order ' + rd.ready.length + ' water bottles** on Amazon (next-day delivery).\n2 ➡️ [Download the gang sheet](' + adminLink_(settings) + ')\n3 ➡️ **Send it to Transfer Ninja,** then press Mark selected "On sheet" in admin.\n\nOnly the first ' + rd.size + ' bottles fit one 6 inch sheet. The rest wait for the next one.');
      }
    } catch (e3) {}
  } finally { lock.releaseLock(); }
}
