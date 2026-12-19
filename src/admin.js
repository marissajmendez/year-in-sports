import { buildItems, layoutBottle, renderBand, packGang, packBottles, addExtras, nameSize, renderGang, ensureFonts, setHeroImage } from './stickers.js';
const CFG = window.BOTTLE_CONFIG || {};
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => '$' + (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(2));
function reservedTally() {
  const r = orders.filter((o) => o.status === 'Reserved'); if (!r.length) return '';
  const pts = {}; r.forEach((o) => { if (o.pricePoint) pts[o.pricePoint] = (pts[o.pricePoint] || 0) + 1; });
  const tally = Object.keys(pts).sort((x, y) => x - y).map((k) => `$${k}: ${pts[k]}`).join(', ');
  return `${r.length} reserved bottle${r.length === 1 ? '' : 's'}${tally ? ` (would pay — ${tally})` : ''} · `;
}
const isUnpaid = (o) => o.status === 'Payment pending' || o.status === 'Reserved';
let STATUSES = ['Reserved', 'Payment pending', 'Paid', 'On sheet', 'Printed', 'Shipped', 'Cancelled'];
let orders = [], selected = new Set(), key = sessionStorage.getItem('bottle_admin_key') || '', server = null, pack;

async function api(action, extra = {}) {
  const r = await fetch(CFG.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, key, ...extra }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const flashMsg = (m) => { $('#msg').textContent = m; };

async function load() {
  flashMsg('Loading…');
  if (CFG.orderEndpoint) {
    server = await api('admin_state'); orders = server.orders; STATUSES = server.statuses || STATUSES;
  } else {
    orders = JSON.parse(localStorage.getItem('bottle_orders') || '[]');
  }
  orders.forEach((o) => { if (typeof o.design === 'string') { try { o.design = JSON.parse(o.design); } catch (e) { o.design = null; } } o.status = o.status || 'Payment pending'; });
  selected = new Set(orders.filter((o) => o.status === 'Paid' && o.design).map((o) => o.orderId));   // paid only, by default
  flashMsg(`${orders.length} orders${CFG.orderEndpoint ? '' : ' (demo mode — from this browser)'} · ${orders.filter((o) => o.status === 'Paid').length} paid, ready for the sheet`);
  renderControls(); renderOrders(); rebuild(); renderOverview();
}

function renderControls() {
  $('#controls').hidden = !server; $('#emailsCard').hidden = !server;
  if (!server) return;
  const s = server.settings;
  $('#openToggle').checked = s.open;
  $('#openInfo').textContent = reservedTally() + `${server.openCount} open order${server.openCount === 1 ? '' : 's'} (not yet shipped/cancelled)` + (s.open && s.maxOpenOrders && server.openCount >= s.maxOpenOrders ? ' — auto-paused: limit reached' : '');
  const ch = server.charity || {};
  if (ch.name !== undefined) {
    $('#charityStats').innerHTML = `<div><b>${money(ch.raised || 0)}</b><span>to transfer to ${esc(ch.name || 'charity')}</span></div><div><b>${ch.bottles || 0}</b><span>paid bottles</span></div><div><b>${ch.orders || 0}</b><span>paid orders</span></div><div><b>${esc(ch.end || '—')}</b><span>last day that counts${ch.on ? '' : ' · charity off'}</span></div>` + (server.thanked ? `<div><b>✓</b><span>thank-yous sent ${esc(server.thanked.slice(0, 10))}</span></div>` : '');
    $('#charityRows').innerHTML = '<tr><th>Order</th><th>Buyer</th><th>Bottles</th><th>Shipping</th><th>Donation $ (edit it)</th></tr>' + (ch.carts || []).map((c) => `<tr><td>${esc(c.cartId)}</td><td>${esc(c.name)}</td><td>${c.bottles}</td><td>${money(c.shipping)}</td><td><input class="recv2" inputmode="decimal" value="${esc(c.donation)}"> <button class="btn alt" style="padding:4px 10px" data-save="${esc(c.cartId)}" data-n="${c.bottles}" data-ship="${esc(c.shipping)}">Save</button> <button class="btn alt" style="padding:4px 10px" data-atcost="${esc(c.cartId)}" data-n="${c.bottles}" data-ship="${esc(c.shipping)}">None</button>${c.received === '' ? ' <i>(amount not entered yet)</i>' : ''}</td></tr>`).join('');
  }
  $('#sPwyw').checked = !!s.pwyw; $('#sSug').value = s.suggested ?? ''; $('#sCost').value = s.cost ?? ''; $('#sCharity').value = s.charityName || ''; $('#sCharityUrl').value = s.charityUrl || ''; $('#sCharityEnd').value = s.charityEnd || '';
  $('#sPrice').value = s.price; $('#sShip').value = s.shippingCost; $('#sMaxOpen').value = s.maxOpenOrders; $('#sMaxSt').value = s.maxStickers; $('#sSite').value = s.siteUrl || '';
}
$('#openToggle').onchange = async (e) => { try { await api('set_setting', { name: 'ORDERS_OPEN', value: e.target.checked ? 'TRUE' : 'FALSE' }); flashMsg(e.target.checked ? 'Orders are open' : 'New orders paused'); await load(); } catch (x) { flashMsg(x.message); e.target.checked = !e.target.checked; } };
$('#saveSettings').onclick = async () => {
  try {
    for (const [n, id] of [['PRICE', '#sPrice'], ['SHIPPING_COST', '#sShip'], ['MAX_OPEN_ORDERS', '#sMaxOpen'], ['MAX_STICKERS', '#sMaxSt']]) {
      const v = Number($(id).value); if (!(v >= 0) || Number.isNaN(v)) throw new Error('Enter valid numbers');
      await api('set_setting', { name: n, value: v });
    }
    await api('set_setting', { name: 'SITE_URL', value: $('#sSite').value.trim() });
    flashMsg('Settings saved'); await load();
  } catch (e) { flashMsg(e.message); }
};
$('#saveCharity').onclick = async () => {
  try {
    for (const [n, id] of [['SUGGESTED_PRICE', '#sSug'], ['COST_PER_BOTTLE', '#sCost']]) { const v = Number($(id).value); if (!(v >= 0)) throw new Error('Enter valid numbers'); await api('set_setting', { name: n, value: v }); }
    await api('set_setting', { name: 'PAY_WHAT_YOU_WANT', value: $('#sPwyw').checked ? 'TRUE' : 'FALSE' });
    await api('set_setting', { name: 'CHARITY_NAME', value: $('#sCharity').value.trim() });
    await api('set_setting', { name: 'CHARITY_URL', value: $('#sCharityUrl').value.trim() });
    await api('set_setting', { name: 'CHARITY_END', value: $('#sCharityEnd').value });
    flashMsg('Saved'); await load();
  } catch (e) { flashMsg(e.message); }
};
$('#thanks').onclick = async () => {
  const ch = (server && server.charity) || {};
  if (!confirm(`Email a thank-you to every paid buyer (${ch.orders || 0} orders) saying together they raised ${money(ch.raised || 0)} for ${ch.name}?`)) return;
  const send = async (again) => api('charity_thanks', { receipt: $('#receipt').value.trim(), again });
  try { const r = await send(false); flashMsg(`Sent ${r.sent} thank-you emails.`); await load(); }
  catch (e) { if (/already sent/.test(e.message) && confirm(e.message + ' Send them again?')) { try { const r = await send(true); flashMsg(`Sent ${r.sent} thank-you emails.`); await load(); } catch (x) { flashMsg(x.message); } } else flashMsg(e.message); }
};

const sameCart = (o) => orders.filter((x) => (x.cartId || x.orderId) === (o.cartId || o.orderId));
const cartTag = (o) => (sameCart(o).length > 1 ? ` <i>(bottle ${o.bottleNo || sameCart(o).indexOf(o) + 1} of ${sameCart(o).length} in ${esc(o.cartId)})</i>` : '');
function priceText(o) {
  const per = o.code ? `${money(o.originalPrice)} − ${money(o.discount)} (${esc(o.code)})` : money(o.originalPrice || 0);
  const recv = o.amountReceived !== '' && o.amountReceived !== undefined && o.amountReceived !== null ? ` · received <b>${money(o.amountReceived)}</b>` : '';
  return o.total !== '' && o.total !== undefined ? `${per} + ${money(o.shippingCost || 0)} ship = <b>${money(o.total)}</b>${sameCart(o).length > 1 ? ' (whole order)' : ''}${recv}` : `${per} each (order total is on its first bottle)`;
}
const giftWho = (o) => o.recipientName || ((/gift for (.+?) —/.exec(o.bottleName || '') || [])[1]) || o.recipientEmail || o.recipientPhone || 'a friend';
function giftCard(o) {
  const d = document.createElement('div'); d.className = 'oc';
  const link = o.giftToken ? `${location.origin === 'null' ? '' : location.origin}${location.pathname.replace(/[^/]*$/, '')}index.html?gift=${o.giftToken}` : '';
  d.innerHTML = `<h3>🎁 ${esc(giftWho(o))} — waiting on recipient <span class="tag ${esc(String(o.status).replace(/ /g, '-'))}">${esc(o.status)}</span></h3>
    <small>${esc(o.orderId)}${cartTag(o)} · from ${esc(o.customerName)} (${esc(o.email)})<br>${priceText(o)}<br>Gift shipping already paid. Won't be printed until they enter their stats.</small>`;
  const row = document.createElement('div'); row.className = 'ctl';
  if (link) { const b = document.createElement('button'); b.className = 'btn'; b.style.padding = '6px 12px'; b.textContent = 'Copy gift link'; b.onclick = () => navigator.clipboard.writeText(link).then(() => (b.textContent = 'Copied ✓')); row.appendChild(b); }
  if (isUnpaid(o)) paidControls(o, row);
  d.appendChild(row); return d;
}

function renderOrders() {
  const showAll = $('#showAll').checked;
  const g = $('#orders'); g.innerHTML = '';
  orders.filter((o) => showAll || !['Printed', 'Shipped', 'Cancelled'].includes(o.status)).forEach((o) => {
    if (!o.design) { g.appendChild(giftCard(o)); return; }
    const lay = layoutBottle(buildItems(o.design));
    const c = document.createElement('canvas'); renderBand(c, lay, 60, { shiftHalf: true });
    const d = document.createElement('div'); d.className = 'oc' + (selected.has(o.orderId) ? ' sel' : '');
    const paid = !isUnpaid(o) && o.status !== 'Cancelled';
    const price = priceText(o);
    d.innerHTML = `<h3><input type="checkbox" style="width:auto" ${selected.has(o.orderId) ? 'checked' : ''}> ${esc(o.bottleName)} <span class="tag ${esc(String(o.status).replace(/ /g, '-'))}">${esc(o.status)}</span></h3>
      <small>${esc(o.orderId)}${cartTag(o)} · ${o.kind === 'Gift' ? `🎁 from ${esc(o.customerName)} (${esc(o.email)}) → ${esc(o.recipientName || '')} ${esc(o.recipientEmail || '')}` : `${esc(o.customerName)} · ${esc(o.email)}`}<br>${price} via ${esc(o.payMethod)}<br>${o.address ? 'Ship: ' + esc(o.address) : 'Local pickup'}${o.notes ? '<br>Note: ' + esc(o.notes) : ''}</small>`;
    d.insertBefore(c, d.children[1]);
    const row = document.createElement('div'); row.className = 'ctl';
    const sel = document.createElement('select'); sel.innerHTML = STATUSES.map((s) => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('');
    sel.onchange = async () => { await setStatus([o.orderId], sel.value); };
    row.appendChild(sel);
    if (isUnpaid(o)) paidControls(o, row, true); else if (paid) fixAmount(o, row);
    d.appendChild(row);
    const det = document.createElement('details'); det.innerHTML = `<summary>${o.stickerCount} stickers — what to make</summary><pre>${esc(o.stickerSummary || '')}</pre>`; d.appendChild(det);
    d.querySelector('input').onchange = (e) => { e.target.checked ? selected.add(o.orderId) : selected.delete(o.orderId); d.classList.toggle('sel', e.target.checked); rebuild(); };
    g.appendChild(d);
  });
  if (!g.children.length) g.innerHTML = '<p class="sub">No open orders yet.</p>';
}

// "Mark paid" with the amount that actually arrived in Venmo (pay what you want). Defaults to the total due.
function paidControls(o, row, autoSelect) {
  const head = sameCart(o).find((x) => x.total !== '' && x.total !== undefined) || o;
  const lab = document.createElement('label'); lab.className = 'sub'; lab.style.margin = '0'; lab.textContent = 'Received $ ';
  const inp = document.createElement('input'); inp.className = 'recv'; inp.inputMode = 'decimal'; inp.value = head.total !== '' && head.total !== undefined ? head.total : ''; lab.appendChild(inp); row.appendChild(lab);
  const b = document.createElement('button'); b.className = 'btn'; b.style.padding = '6px 12px'; b.textContent = 'Mark paid';
  b.onclick = () => { const v = inp.value.trim(); if (v !== '' && !(Number(v) >= 0)) return flashMsg('Enter the amount received as a number.'); setStatus([o.orderId], 'Paid', autoSelect, v); };
  row.appendChild(b);
  if (CFG.orderEndpoint && o.status === 'Payment pending') {
    const n = document.createElement('button'); n.className = 'btn alt'; n.style.padding = '6px 12px'; n.textContent = 'Payment not received';
    n.title = 'Emails the buyer a Venmo link (one email each time you press it)';
    n.onclick = async () => { if (!confirm('Email ' + (o.customerName || 'the buyer') + ' that the payment has not shown up, with a Venmo link?')) return; try { await api('nudge_payment', { orderId: o.orderId }); flashMsg('Payment email sent to ' + o.email); } catch (e) { flashMsg(e.message); } };
    row.appendChild(n);
  }
  const items = sameCart(o).filter((x) => x.design || x.kind === 'Gift').length || 1;
  const cost = Number((server && server.settings && server.settings.cost) || 0);
  if (server && server.settings && server.settings.pwyw && cost > 0) {   // friends and family who pay just the cost of materials: no donation
    const c = document.createElement('button'); c.className = 'btn alt'; c.style.padding = '6px 12px'; c.textContent = 'Paid at cost';
    c.title = `Mark paid with received = ${money(cost)} per bottle plus shipping, so nothing counts toward the donation`;
    c.onclick = () => { const head = sameCart(o).find((x) => x.total !== '' && x.total !== undefined) || o; const v = (cost * items + Number(head.shippingCost || 0)).toFixed(2); inp.value = v; setStatus([o.orderId], 'Paid', autoSelect, v); };
    row.appendChild(c);
  }
}
// For orders already marked paid: correct the amount received (e.g. friends who paid only the cost, so no donation).
function fixAmount(o, row) {
  if (!(server && server.settings && server.settings.pwyw)) return;
  const head = sameCart(o).find((x) => x.total !== '' && x.total !== undefined) || o;
  if (head !== o) return;   // the amount lives on the order's first bottle
  const lab = document.createElement('label'); lab.className = 'sub'; lab.style.margin = '0'; lab.textContent = 'Received $ ';
  const inp = document.createElement('input'); inp.className = 'recv'; inp.inputMode = 'decimal'; inp.value = o.amountReceived !== '' && o.amountReceived != null ? o.amountReceived : (o.total ?? ''); lab.appendChild(inp); row.appendChild(lab);
  const save = (v) => { if (!(Number(v) >= 0) || v === '') return flashMsg('Enter the amount received as a number.'); setStatus([o.orderId], o.status, false, v); };
  const b = document.createElement('button'); b.className = 'btn alt'; b.style.padding = '6px 12px'; b.textContent = 'Update'; b.onclick = () => save(inp.value.trim()); row.appendChild(b);
  const cost = Number(server.settings.cost || 0), n = sameCart(o).filter((x) => x.design || x.kind === 'Gift').length || 1;
  if (cost > 0) { const c = document.createElement('button'); c.className = 'btn alt'; c.style.padding = '6px 12px'; c.textContent = 'At cost'; c.title = 'No donation: received = cost per bottle plus shipping'; c.onclick = () => save((cost * n + Number(o.shippingCost || 0)).toFixed(2)); row.appendChild(c); }
}
async function setStatus(ids, status, autoSelect = false, received) {
  ids = [...ids];
  try {
    if (CFG.orderEndpoint) await api('status', { orderIds: ids, status, received: received === undefined ? '' : received });
    const hit = new Set(ids);
    if (status === 'Paid') orders.filter((o) => ids.includes(o.orderId)).forEach((o) => sameCart(o).forEach((x) => isUnpaid(x) && hit.add(x.orderId)));
    orders.forEach((o) => hit.has(o.orderId) && (o.status = status));
    ids = [...hit];
    if (!CFG.orderEndpoint) localStorage.setItem('bottle_orders', JSON.stringify(orders));
    if (status === 'Paid') ids.forEach((id) => { const o = orders.find((x) => x.orderId === id); if (o && o.design) selected.add(id); });
    if (status === 'Cancelled') ids.forEach((id) => selected.delete(id));
    if (server) { server.openCount = orders.filter((o) => !['Shipped', 'Cancelled'].includes(o.status)).length; renderControls(); }
    if (received !== undefined && received !== '') { const head = orders.find((x) => ids.includes(x.orderId) && x.total !== '') || orders.find((x) => x.orderId === ids[0]); if (head) head.amountReceived = Number(received); }
    if (CFG.orderEndpoint && status === 'Paid') { try { server = await api('admin_state'); renderControls(); } catch (e) {} }
    renderOrders(); rebuild(); renderOverview();
  } catch (e) { flashMsg(e.message); }
}

let held = [];   // paid bottles that don't fit on this week's sheet yet
function rebuild() {
  const all = [];
  orders.filter((o) => selected.has(o.orderId) && o.design).forEach((o) => {
    const lay = layoutBottle(buildItems(o.design)), mine = [];
    lay.placements.forEach((p) => mine.push({ orderId: o.orderId, item: p.item, scale: 1 }));   // every sticker prints at full size, whatever the preview shrank to
    lay.overflow.forEach((it) => mine.push({ orderId: o.orderId, item: it, scale: 1 }));
    all.push({ orderId: o.orderId, entries: mine });
  });
  // One 22" x 6" sheet per week: take bottles in order while they still fit in a single 6" row; the rest wait for the next sheet.
  const fitAll = $('#fitAll') && $('#fitAll').checked, bottles = [];
  held = [];
  all.forEach((b) => {
    if (fitAll) return bottles.push(b);
    if (packBottles([...bottles, b]).height <= 6 + 1e-6) bottles.push(b); else held.push(b);
  });
  const entries = bottles.flatMap((b) => b.entries);
  const cap = Math.min(...entries.filter((e) => e.item.type === 'hero').map((e) => nameSize(e.item.name)));   // every name pill prints at the same size
  entries.forEach((e) => { if (e.item.type === 'hero' && Number.isFinite(cap)) e.item.nsCap = cap; });
  pack = packBottles(bottles);
  const nExtra = addExtras(pack);
  onSheet = new Set(bottles.map((b) => b.orderId));
  const unpaid = orders.filter((o) => onSheet.has(o.orderId) && isUnpaid(o));
  const w = $('#unpaidWarn'); w.hidden = !unpaid.length; w.textContent = unpaid.length ? `${unpaid.length} selected order(s) are not marked Paid yet: ${unpaid.map((o) => o.orderId).join(', ')}. Don't print them until payment lands.` : '';
  const h = $('#heldNote'); h.hidden = !held.length;
  h.innerHTML = held.length ? `⏸ <b>${held.length} bottle${held.length === 1 ? '' : 's'} held for the next sheet</b> (no room left in this 6" row): ${held.map((b) => esc((orders.find((o) => o.orderId === b.orderId) || {}).bottleName || b.orderId)).join(', ')}. They stay ticked and will move up once earlier ones are marked "On sheet".` : '';
  const sq = pack.height * pack.sheetW, used = pack.boxes.reduce((a, b) => a + b.w * b.h, 0);
  $('#stats').innerHTML = `<div><b>${bottles.length}</b><span>bottles on this sheet${held.length ? ` (+${held.length} held)` : ''}</span></div><div><b>${entries.length}</b><span>stickers</span></div><div><b>${nExtra}</b><span>extra decals filling the rest</span></div>
    <div><b>22" × ${pack.height.toFixed(1)}"</b><span>sheet size</span></div><div><b>${Math.round((used / sq) * 100)}%</b><span>filled</span></div>`;
  draw();
  window.__admin = { entries: entries.length, orders: bottles.length, held: held.length, height: pack.height };
}
let onSheet = new Set();
function draw() { if (pack) renderGang($('#sheet'), pack, 90, { labels: $('#labels').checked }); }

$('#labels').onchange = draw; $('#fitAll').onchange = rebuild; $('#showAll').onchange = renderOrders;
$('#reload').onclick = () => load().catch((e) => flashMsg(e.message));
$('#dl').onclick = () => {
  if (!pack || !pack.boxes.length) return alert('Select at least one order first.');
  const ppi = Number($('#ppi').value);
  if (ppi * pack.height > 16000) return alert('Sheet is too tall for this resolution in the browser — pick a lower dpi.');
  const c = document.createElement('canvas'); renderGang(c, pack, ppi);
  c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `gang-sheet-22x${Math.ceil(pack.height)}-${new Date().toISOString().slice(0, 10)}.png`; a.click(); }, 'image/png');
};
$('#mark').onclick = async () => { const ids = [...onSheet]; if (!ids.length) return; await setStatus(ids, 'On sheet'); flashMsg(`Marked ${ids.length} orders "On sheet".`); };

async function open() {
  key = $('#key').value.trim() || key;
  $('#gerr').hidden = true;
  try { await Promise.all([ensureFonts(), setHeroImage(CFG.heroArt)]); await load(); sessionStorage.setItem('bottle_admin_key', key); $('#gate').hidden = true; $('#app').hidden = false; }
  catch (e) { $('#gerr').textContent = e.message; $('#gerr').hidden = false; }
}
$('#go').onclick = open;
$('#key').addEventListener('keydown', (e) => e.key === 'Enter' && open());
if (!CFG.orderEndpoint || key) open();

// ---- Emails: templates, what's scheduled, what went out ----
const when = (w) => (/^\d{4}-/.test(w) ? new Date(w).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : esc(w));
async function loadEmails() {
  try {
    flashMsg('Loading emails…'); const r = await api('email_overview'); const sc = r.schedule || {};
    $('#emailBody').hidden = false;
    $('#emailInfo').textContent = sc.auto ? 'Automatic emails are on (checks every 10 minutes).' : 'Automatic emails are OFF. Run setupTriggers once in the Apps Script editor.';
    $('#emSched').innerHTML = '<tr><th>When</th><th>Email</th><th>To</th><th>Order</th></tr>' + ((sc.items || []).map((x) => `<tr><td>${when(x.when)}</td><td>${esc(x.type)}</td><td>${esc(x.to)}</td><td>${esc(x.order)}</td></tr>`).join('') || '<tr><td colspan="4"><i>Nothing waiting.</i></td></tr>');
    $('#emLog').innerHTML = '<tr><th>Sent</th><th>Email</th><th>To</th><th>Subject</th><th>Order</th></tr>' + ((r.log || []).map((x) => `<tr><td>${when(x.sent)}</td><td>${esc(x.type)}${x.status === 'Sent' ? '' : ' ⚠️ ' + esc(x.status)}</td><td>${esc(x.to)}</td><td>${esc(x.subject)}</td><td>${esc(x.order)}</td></tr>`).join('') || '<tr><td colspan="5"><i>Nothing logged yet. Emails are logged from the moment this version of the script is deployed.</i></td></tr>');
    $('#emTpl').innerHTML = (r.templates || []).map((t) => `<details class="tpl"><summary>${esc(t.name)} <span class="sub" style="margin:0">· to ${esc(t.to)} · ${esc(t.when)}</span></summary><p class="sub" style="margin:6px 0"><b>Subject:</b> ${esc(t.subject)}</p><pre>${esc(t.body)}</pre></details>`).join('') + '<p class="sub">Templates are the current wording with [brackets] where details fill in.</p>';
    flashMsg('');
  } catch (e) { flashMsg(e.message); }
}
$('#loadEmails').onclick = loadEmails;


// ---- Hub: tabs, overview funnel, editable charity amounts ----
function setTab(t) {
  const names = ['overview', 'orders', 'gang', 'emails', 'flow', 'shop']; if (!names.includes(t)) t = 'overview';
  document.querySelectorAll('[data-tab]').forEach((el) => { el.hidden = el.dataset.tab !== t; });
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === t)));
  try { history.replaceState(null, '', '#' + t); } catch (e) {}
  if (t === 'gang') rebuild();
}
document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => setTab(b.dataset.t); });
setTab((location.hash || '#overview').slice(1));
function renderOverview() {
  const rows = orders.filter((o) => o.status !== 'Cancelled' || true);
  const PRE = ['Reserved', 'Payment pending', 'Paid'];
  const isWait = (o) => o.kind === 'Gift' && (o.giftState === 'Awaiting recipient' || o.giftState === 'Draft') && PRE.includes(o.status);
  const waitingGift = rows.filter(isWait).length;
  const cnt = (st) => rows.filter((o) => o.status === st && !isWait(o)).length;
  const known = ['Reserved', 'Payment pending', 'Paid', 'On sheet', 'Printed', 'Shipped', 'Cancelled'];
  const other = {}; rows.forEach((o) => { if (!known.includes(o.status)) other[o.status] = (other[o.status] || 0) + 1; });
  const needed = rows.filter((o) => ['Paid', 'On sheet', 'Printed', 'Shipped'].includes(o.status) && !isWait(o)).length;
  const ordered = (server && server.bottlesOrdered) || 0;
  const toOrder0 = Math.max(0, needed - ordered), sheetReady = cnt('Paid') >= ((server && server.settings && server.settings.sheetSize) || 3);
  const amz = sheetReady ? (toOrder0 > 0 ? [`Ready to order on Amazon`, toOrder0, 'overview'] : ['Amazon bottles ordered', '✓', 'overview']) : ['Amazon bottles (once a sheet is ready)', '—', 'overview'];
  const stages = [['Payment pending', cnt('Payment pending') + cnt('Reserved'), 'orders'], ['Gifts waiting for stats', waitingGift, 'orders'], ['Paid, ready to print and order bottles', cnt('Paid'), 'gang'], ['At the printer, awaiting assembly', cnt('On sheet') + cnt('Printed'), 'gang'], ['Shipped', cnt('Shipped'), 'orders'], ['Cancelled', cnt('Cancelled'), 'orders'], ...Object.entries(other).map(([k, v]) => ['Status: ' + k, v, 'orders'])];
  $('#funnel').innerHTML = stages.map((x) => `<button class="fs${x[1] && x[1] !== '—' && x[1] !== '✓' && /pending|ready|waiting|Ready/.test(x[0]) ? ' hot' : ''}" data-go="${x[2]}"><b>${x[1]}</b><span>${esc(x[0])}</span></button>`).join('');
  document.querySelectorAll('#funnel .fs').forEach((b) => { b.onclick = () => { if (/Printed|Shipped|Cancelled/.test(b.textContent)) { $('#showAll').checked = true; renderOrders(); } setTab(b.dataset.go); }; });
  const size = (server && server.settings && server.settings.sheetSize) || 3, ready = cnt('Paid');
  const now = [], soon = [];
  const pend = cnt('Payment pending') + cnt('Reserved');
  if (pend) now.push(`Check Venmo for ${pend} unpaid bottle${pend === 1 ? '' : 's'}, then press Mark paid or Payment not received (Orders tab).`);
  const toOrder = Math.max(0, needed - ordered);
  if (toOrder > 0 && ready >= size) now.push({ cb: `Order ${toOrder} water bottle${toOrder === 1 ? '' : 's'} on Amazon (next-day). Tick when ordered.` });
  if (ready >= size) now.push(`${ready} bottles are paid and designed. Download the gang sheet and send it to Transfer Ninja (Gang sheet tab).`);
  else soon.push([`${ready} of ${size} bottles ready for print.`, '']);
  if (waitingGift) soon.push([`Waiting for ${waitingGift} stat${waitingGift === 1 ? '' : 's'}.`, 'color:#b45309']);
  if (cnt('On sheet')) soon.push([`${cnt('On sheet')} bottles are on a sheet at the printer. When the stickers arrive, mark them Printed.`, '']);
  const REMINDERS = [
    { id: 'post-actuals', date: '2026-12-21', text: 'Post again on Strava and Facebook with photos of the real bottles (Mon or Tue).' },
    { id: 'gilbert-followup', date: '2026-12-26', text: 'Follow up with Gilbert: send a bottle photo and the running total.' }
  ];
  let doneRem = {}; try { doneRem = JSON.parse(localStorage.getItem('yim_rem_done') || '{}'); } catch (e) {}
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  REMINDERS.filter((r) => !doneRem[r.id]).forEach((r) => { if (r.date <= today) now.push({ rem: r.id, text: r.text }); else soon.push([`${r.text} (from ${new Date(r.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })})`, '']); });
  const li = (a, none) => a.length ? '<ul>' + a.map((t) => (t.rem ? `<li style="list-style:none;margin-left:-18px"><label><input type="checkbox" class="remCk" data-id="${esc(t.rem)}" style="width:auto"> ${esc(t.text)}</label></li>` : t.cb ? `<li style="list-style:none;margin-left:-18px"><label><input type="checkbox" id="boCheck" style="width:auto"> ${esc(t.cb)}</label></li>` : Array.isArray(t) ? `<li style="${t[1]}">${esc(t[0])}</li>` : `<li>${esc(t)}</li>`)).join('') + '</ul>' : none;
  $('#todo').innerHTML = `<div class="grp">${now.length ? '➡️ Now' : '<span style="color:#1a7f37">✅ Now: None</span>'}</div>${li(now, '')}<div class="grp">🔜 Soon</div>${li(soon, '<p class="sub" style="margin:2px 0">None</p>')}`;
  document.querySelectorAll('.remCk').forEach((c) => { c.onchange = () => { try { doneRem[c.dataset.id] = true; localStorage.setItem('yim_rem_done', JSON.stringify(doneRem)); } catch (e) {} renderOverview(); }; });
  const bc = $('#boCheck'); if (bc) bc.onchange = async () => { try { const r = await api('set_bottles_ordered', { count: needed }); server.bottlesOrdered = r.bottlesOrdered; renderOverview(); flashMsg('Marked ' + needed + ' bottles as ordered.'); } catch (e) { bc.checked = false; flashMsg(e.message); } };
  const ch = (server && server.charity) || {};
  $('#boInfo').textContent = `${ordered} ordered, ${needed} paid bottles need one`; $('#boCount').value = Math.max(ordered, needed);
  { const live = orders.filter((o) => o.status !== 'Cancelled'), by = { strava: 0, facebook: 0, gilbert: 0 }; let direct = 0, seen = new Set();
    live.forEach((o) => { if (seen.has(o.cartId)) return; seen.add(o.cartId); const k = String(o.source || '').trim().toLowerCase(); if (!k || /^https?:|\s/.test(k)) direct++; else by[k] = (by[k] || 0) + 1; });
    const nice = (k) => k.charAt(0).toUpperCase() + k.slice(1);
    $('#ovSrc').innerHTML = Object.entries(by).map(([k, v]) => `<div><b>${v}</b><span>${esc(nice(k))}</span></div>`).join('') + `<div><b>${direct}</b><span>Direct or earlier orders</span></div>`;
    $('#ovSrcNote').textContent = 'Counts orders (not visits) by the link they came from: /strava, /facebook, /gilbert.'; }
  $('#ovCharity').innerHTML = ch.name !== undefined ? `<div><b>${money(ch.raised || 0)}</b><span>to give to ${esc(ch.name || 'charity')}</span></div><div><b>${ch.bottles || 0}</b><span>paid bottles</span></div>` : '';
  let url = ''; try { url = localStorage.getItem('yim_sheet_url') || ''; } catch (e) {}
  $('#sheetUrl').value = url; const a = $('#lnkSheet'); a.hidden = !url; if (url) a.href = url;
}
$('#sheetUrl').addEventListener('change', (e) => { try { localStorage.setItem('yim_sheet_url', e.target.value.trim()); } catch (x) {} renderOverview(); });
$('#charityRows').addEventListener('click', (e) => {
  const sv = e.target.closest('[data-save]'), ac = e.target.closest('[data-atcost]');
  const cartId = sv ? sv.dataset.save : ac ? ac.dataset.atcost : ''; if (!cartId) return;
  const o = orders.find((x) => (x.cartId || x.orderId) === cartId && x.total !== '' && x.total !== undefined) || orders.find((x) => (x.cartId || x.orderId) === cartId); if (!o) return;
  const cost = Number((server && server.settings && server.settings.cost) || 0);
  const btn = sv || ac, bottlesN = Number(btn.dataset.n), ship = Number(btn.dataset.ship || 0);
  const don = ac ? 0 : Number(e.target.closest('tr').querySelector('.recv2').value.trim());
  if (!(don >= 0)) return flashMsg('Enter the donation as a number.');
  const v = (cost * bottlesN + ship + don).toFixed(2);   // received = cost of the bottles + shipping + the donation
  setStatus([o.orderId], o.status, false, v);
});

$('#boSave').onclick = async () => { const n = Number($('#boCount').value); if (!(n >= 0)) return flashMsg('Enter a number of bottles.'); try { const r = await api('set_bottles_ordered', { count: n }); server.bottlesOrdered = r.bottlesOrdered; renderOverview(); flashMsg('Saved: ' + r.bottlesOrdered + ' bottles ordered.'); } catch (e) { flashMsg(e.message); } };
