import { posKey, arrangeList, orderLabel, buildItems, stickerCount, layoutBottle, renderBand, ensureFonts, setHeroImage, seamShift, heroShift, tone, SKINS, PALETTES, DEFAULT_PALETTE, CYCLE } from './stickers.js';
import { createBottle } from './bottle.js';

const CFG = Object.assign({ price: 100, shipping: [], pay: {}, orderEndpoint: '', maxStickers: 14, demoCodes: {}, productionBusinessDays: 10, shippingDays: '', reserve: { on: false }, pwyw: { on: false }, charity: {} }, window.BOTTLE_CONFIG || {});
if (/[?&]demo(=|&|$)/.test(location.search)) CFG.orderEndpoint = '';   // ?demo: try the whole flow without placing a real order
const $ = (s) => document.querySelector(s);
const r2 = (n) => Math.round(n * 100) / 100;
const money = (n) => '$' + (Number.isInteger(n) ? n : r2(n).toFixed(2));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} } };

/* ---------- live settings (Sheet is the source of truth when connected) ---------- */
const niceDate = (v) => { if (!v) return ''; const d = /^[A-Z][a-z]{2} [A-Z][a-z]{2} \d/.test(String(v)) ? new Date(v) : null; return d && !isNaN(d) ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : String(v); };
const live = { reserve: Object.assign({ on: false, price: CFG.price, fullPrice: CFG.price, deadline: '', pricePoints: [], freeShipMin: 0, bonusMin: 0, bonusText: '' }, CFG.reserve || {}), price: CFG.price, listPrice: CFG.listPrice || 0, freeShipMin: CFG.freeShipMin || 0, shipPrice: (CFG.shipping.find((s) => s.id === 'ship') || { price: 8 }).price, open: true, closedMessage: '', maxStickers: CFG.maxStickers,
  // pay what you want: with the Sheet connected these come from it only, so the page never shows a price the server won't charge
  pwyw: CFG.orderEndpoint ? { on: false } : Object.assign({ on: false, suggested: 35, cost: 0 }, CFG.pwyw || {}),
  charity: CFG.orderEndpoint ? { on: false } : Object.assign({ on: !!(CFG.charity || {}).name, raised: 0, bottles: 0 }, CFG.charity || {}) };
let applied = null; // { code, percent }
let myAmount = null;   // pay what you want: the buyer's price per bottle (null = suggested)
const PW = () => !!live.pwyw.on && !live.reserve.on;
const pwUnit = () => { const n = Math.round(Number(myAmount) * 100) / 100; return n > 0 ? Math.min(500, Math.max(1, n)) : live.pwyw.suggested; };

const DIST = ['5K', '10K', '12K', '10 MI', '13.1', '26.2', '50K', '50 MI', '100 MI', 'TRI', 'RIDE', 'TRAIL'];
// sample numbers: an ordinary, active year, so nobody feels behind when they compare
const STAT_DEFS = [
  { key: 'distance', label: 'Total distance', unit: 'mi', value: '412', on: true },
  { key: 'time', label: 'Total time', unit: 'hrs', value: '86', on: true },
  { key: 'elevation', label: 'Total elevation', unit: 'ft', value: '9850', on: true },
  { key: 'days', label: 'Total days active', unit: '', value: '124', on: true },
];
const ACTIVITIES = [['Running', '🏃'], ['Biking', '🚴'], ['Yoga', '🧘'], ['Pilates', '🤸'], ['Gym', '🏋️'], ['Swimming', '🏊'], ['Hiking', '🥾'], ['Walking', '🚶']];
const MILESTONES = [['Got engaged', '💎'], ['Got married', '💍'], ['Moved', '📦'], ['New job', '💼'], ['New dog', '🐶'], ['New baby', '👶'], ['Graduated', '🎓'], ['Bought a home', '🔑']];
const PILLS = ['Powered by kudos', 'Miles over excuses', 'Show up daily'];
const YEAR = '2026';
const FUN = [['Star', '⭐'], ['Flag', '🚩'], ['Trophy', '🏆'], ['New relationship', '💞']];
const FUN_SET = new Set(FUN.map((x) => x[0]));
const SAMPLE_ON = new Set(['Running', 'Biking', 'Yoga', 'Hiking', 'New job', 'Moved']);
const fresh = () => ({
  v: 2, name: '', year: YEAR,
  stats: STAT_DEFS.map((s) => ({ ...s })), customStats: [],
  races: [{ dist: '13.1', place: 'Houston' }, { dist: '10K', place: 'Dallas' }, { dist: '13.1', place: 'Austin' }],
  pills: PILLS.map((t, i) => ({ text: t, on: i < 2 })), customBadges: ['Run with Joy', "Gilbert's Gazelles"],
  palette: DEFAULT_PALETTE, order: [], pos: {}, colors: {},
  activities: ACTIVITIES.map(([text, icon]) => ({ text, icon, on: SAMPLE_ON.has(text) })), milestones: MILESTONES.concat(FUN).map(([text, icon]) => ({ text, icon, on: SAMPLE_ON.has(text) })),
});
// designs saved in the browser while the samples were bigger: swap them only if every number is untouched
const OLD_SAMPLES = { distance: '1678', time: '244', elevation: '46401', days: '216' };
const freshenSamples = (d) => {
  if (Object.keys(OLD_SAMPLES).every((k) => (d.stats.find((s) => s.key === k) || {}).value === OLD_SAMPLES[k])) {
    d.stats.forEach((s) => { const n = STAT_DEFS.find((x) => x.key === s.key); if (n) s.value = n.value; });
    (d.races || []).forEach((x) => { if (x.dist === '26.2' && x.place === 'Boston') { x.dist = '10K'; x.place = 'Dallas'; } });
  }
  return d;
};
const upgrade = (d) => {
  const f = fresh(); d.activities = d.activities || f.activities; d.milestones = d.milestones || f.milestones; f.milestones.forEach((m) => { if (!d.milestones.some((o) => o.text === m.text)) d.milestones.push(m); }); d.activities = d.activities.filter((a) => f.activities.some((o) => o.text === a.text)); d.milestones = d.milestones.filter((m) => f.milestones.some((o) => o.text === m.text)); d.colors = d.colors || {}; d.year = YEAR;
  d.stats = f.stats.map((x) => Object.assign({}, x, (d.stats.find((o) => o.key === x.key) || {})));                 // retired stats (PRs, kudos, longest run) drop out
  const old = d.pills || []; d.customBadges = d.customBadges || [];
  if (old.some((p) => /run with joy/i.test(p.text) && p.on) && !d.customBadges.some((t) => /run with joy/i.test(t))) d.customBadges.push('Run with Joy');
  d.pills = f.pills.map((x) => ({ text: x.text, on: !!(old.find((o) => o.text.toLowerCase() === x.text.toLowerCase()) || {}).on }));
  return d;
};
const GIFT_TOKEN = (new URLSearchParams(location.search).get('gift') || new URLSearchParams(location.hash.slice(1)).get('gift') || '').replace(/[^a-f0-9]/gi, '');
const giftMode = !!GIFT_TOKEN;
const QP = new URLSearchParams(location.search), QH = new URLSearchParams(location.hash.slice(1));
const GIFT_FOR = String(QP.get('for') || QH.get('for') || '').replace(/[^\p{L}\p{M}' .-]/gu, '').trim().slice(0, 28);   // optional: the recipient's name, for "Jon's Year in Motion"
const GIFT_FULL = String(QP.get('full') || QH.get('full') || '').replace(/[^\p{L}\p{M}' .-]/gu, '').trim().slice(0, 60);   // optional: recipient's full name for the details form
let GIFT_HAND = (QP.get('hand') || QH.get('hand') || '') === '1';                                                            // optional: hand-delivered, so no address needed
const blank = () => { const f = fresh(); f.stats.forEach((x) => { x.value = ''; x.on = false; }); f.races = []; f.customBadges = []; f.pills.forEach((x) => (x.on = false)); return f; };
let state = fresh();   // gift recipients start from the same sample bottle as the main page
if (!giftMode) { try { const s = JSON.parse(localStorage.getItem('bottle_state') || 'null'); if (s && s.stats && s.v === 2) state = upgrade(freshenSamples(s)); } catch (e) {} }
// reserve mode: the preview always shows last year's sample stats (they're replaced with the real ones once Strava's Year in Sport is out)
if (giftMode || live.reserve.on) { state.stats = STAT_DEFS.map((x) => ({ ...x })); state.customStats = []; }
const MAX_CART = 10;
const GIFT_DEFAULT = "Happy Holidays! Can't wait to see this on your next long run.";
let cart = { bottles: [], gifts: 0, giftInfo: [] };
if (!giftMode) { try { const c = JSON.parse(localStorage.getItem('bottle_cart') || 'null'); if (c && Array.isArray(c.bottles)) cart = { bottles: c.bottles, gifts: Math.max(0, c.gifts | 0), giftInfo: Array.isArray(c.giftInfo) ? c.giftInfo : [] }; } catch (e) {} }
const saveCart = () => { try { localStorage.setItem('bottle_cart', JSON.stringify(cart)); } catch (e) {} };
const ownCount = () => cart.bottles.length + (state.name.trim() ? 1 : 0);
const designCount = (d) => stickerCount(buildItems(d));
const describeDesign = (d) => { const lay = layoutBottle(buildItems(d)); return lay.placements.map((p) => p.item).concat(lay.overflow).map((it) => (it.type === 'hero' ? `NAME PLATE: ${it.name} ${it.year}` : it.type === 'stat' ? `${it.label}: ${it.value}${it.unit ? ' ' + it.unit : ''}` : it.type === 'seal' ? `${it.label}: ${it.value}` : it.type === 'race' ? `RACE ${it.dist} ${it.place}` : it.type === 'dots' ? `EMOJI CIRCLES: ${it.dots.map((d) => d.icon).join(' ')}` : `BADGE ${it.text || it.label || [it.dist, it.place].filter(Boolean).join(" ") || it.type}`)).join('\n'); };

/* ---------- preview ---------- */
const texCanvas = document.createElement('canvas');
const flat = $('#flat');
let bottle, layout, queued = false;
const count = () => (layout ? layout.placements.filter((p) => p.item.type !== 'dots').length + layout.overflow.filter((i) => i.type !== 'dots').length : 0);

function drawFlat() {
  renderBand(flat, layout, 170, { shift: heroShift(layout), wrap: false });   // the dashed line lands in white space, not on a sticker
}
// Drag a sticker anywhere in the flat view to place it by hand (saved as an offset on the sticker).
(() => {
  const C = flat; let drag = null;
  const pos = (e) => { const r = C.getBoundingClientRect(), k = C.width / r.width; return [((e.clientX - r.left) * k) / 170, ((e.clientY - r.top) * k) / 170]; };
  const at = (x, y) => {
    const sh = heroShift(layout), W = layout.width; let best = null, bd = 1e9;
    layout.placements.forEach((p) => {
      const px = (((p.x + sh) % W) + W) % W, dx = Math.abs(x - px), dy = Math.abs(y - p.y);
      if (dx <= (p.item.w * p.scale) / 2 && dy <= (p.item.h * p.scale) / 2 && dx + dy < bd) { best = p; bd = dx + dy; }
    });
    return best;
  };
  C.style.touchAction = 'pan-y';
  C.addEventListener('pointerdown', (e) => { if (!layout) return; const [x, y] = pos(e), p = at(x, y); if (!p) return; drag = { p, moved: false, x0: e.clientX, y0: e.clientY, sh: heroShift(layout), ox: x - ((((p.x + heroShift(layout)) % layout.width) + layout.width) % layout.width), oy: y - p.y }; C.setPointerCapture(e.pointerId); C.style.cursor = 'grabbing'; e.preventDefault(); });
  C.addEventListener('pointermove', (e) => {
    if (!layout) return; const [x, y] = pos(e);
    if (!drag) { C.style.cursor = at(x, y) ? 'grab' : 'default'; return; }
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return; drag.moved = true;
    const W = layout.width, hh = (drag.p.item.h * drag.p.scale) / 2, ww = (drag.p.item.w * drag.p.scale) / 2;
    const dx = Math.min(W - ww, Math.max(ww, x - drag.ox)), dy = Math.min(layout.height - hh, Math.max(hh, y - drag.oy));
    drag.p.x = dx - drag.sh; drag.p.y = dy; drawFlat();
  });
  const end = () => {
    if (!drag) return; const { p, moved } = drag; drag = null; C.style.cursor = 'default';
    if (!moved) {   // a tap on a sticker changes its color
      const k = p.item.key; if (k) { const cyc = CYCLE, now = (state.colors || {})[k] || (p.item.type === 'dots' ? p.item.dots[0].color : p.item.color); state.colors = { ...(state.colors || {}), [k]: cyc[(cyc.indexOf(now) + 1) % cyc.length] }; redraw(); }
      return;
    }
    state.pos = { ...(state.pos || {}), [posKey(p.item)]: { x: +p.x.toFixed(3), y: +p.y.toFixed(3) } };
    redraw();
  };
  C.addEventListener('pointerup', end); C.addEventListener('pointercancel', end);
})();
// Flat view is static; a soft window drifts across it in step with the bottle's spin.
(() => {
  const l1 = $('#lens1'), l2 = $('#lens2');
  (function tick() {
    requestAnimationFrame(tick);
    if (typeof bottle === 'undefined' || !bottle || !bottle.yaw) return;
    const f = (((bottle.yaw() / (2 * Math.PI)) % 1) + 1) % 1;
    l1.style.left = (f * 100) + '%'; l2.style.left = ((f - 1) * 100) + '%';
  })();
})();

function redraw() {
  if (queued) return; queued = true;
  requestAnimationFrame(() => {
    queued = false;
    layout = layoutBottle(buildItems(state), state.pos, true, state.colors);
    arrangeRows();
    renderBand(texCanvas, layout, 220);
    drawFlat();
    bottle && bottle.refresh();
    updateMeter();
    if (!giftMode) { try { localStorage.setItem('bottle_state', JSON.stringify(state)); } catch (e) {} }
  });
}
const itemCount = () => stickerCount(buildItems(state));
function flash(msg) { const n = $('#capNote'); n.textContent = msg; n.hidden = false; clearTimeout(flash.t); flash.t = setTimeout(() => updateMeter(), 3500); }

function updateMeter() {
  const n = count(), max = live.maxStickers, m = $('#meter'), note = $('#capNote');
  if (n > max) {
    m.hidden = false; m.className = 'meter over'; m.textContent = `${n} of ${max} stickers — that's ${n - max} too many. Remove ${n - max} to place your order.`;
    note.hidden = false; note.textContent = `The most that fit on a bottle is ${max} (including the name plate).`;
  } else {
    m.className = 'meter'; m.textContent = n === max ? `${n} of ${max} stickers. Your bottle is full.` : `${n} of ${max} stickers. Room for ${max - n} more.`; m.hidden = n <= 1;
    note.hidden = true;
  }
  updateSubmit();
}

/* ---------- form builders ---------- */
function statRows() {
  const wrap = $('#statRows'); wrap.innerHTML = '';
  state.stats.forEach((s) => {
    const r = document.createElement('div'); r.className = 'statrow';
    r.innerHTML = `<label class="t"><input type="checkbox" class="sw" ${s.on ? 'checked' : ''}> ${esc(s.label)}</label>
      <input inputmode="decimal" placeholder="0" maxlength="10" value="${esc(s.value)}"><span class="u">${esc(s.unit)}</span>`;
    const [cb, val] = r.querySelectorAll('input');
    const turnOn = () => { s.on = true; if (itemCount() > live.maxStickers) { s.on = false; cb.checked = false; flash(`The most that fit is ${live.maxStickers} stickers. Turn something else off first.`); return false; } return true; };
    cb.onchange = () => { if (cb.checked) { if (!turnOn()) return redraw(); if (!val.value) val.focus(); } else s.on = false; redraw(); };
    val.oninput = () => { s.value = val.value; if (val.value && !s.on) { if (!turnOn()) return redraw(); cb.checked = true; } redraw(); };
    wrap.appendChild(r);
  });
}
function customStatRows() {
  const wrap = $('#customStats'); wrap.innerHTML = '';
  state.customStats.forEach((s, i) => {
    const r = document.createElement('div'); r.className = 'crow';
    r.innerHTML = `<input placeholder="Label (e.g. Longest ride)" maxlength="22" value="${esc(s.label)}"><input placeholder="Value" maxlength="10" style="width:100px" value="${esc(s.value)}"><button type="button" class="x" aria-label="Remove">✕</button>`;
    const [l, v, x] = r.querySelectorAll('input,button');
    l.oninput = () => { s.label = l.value; redraw(); };
    v.oninput = () => { s.value = v.value; redraw(); };
    x.onclick = () => { state.customStats.splice(i, 1); customStatRows(); redraw(); };
    wrap.appendChild(r);
  });
}
function arrangeRows() {
  const wrap = $('#arrangeRows'), box = $('#arrangeBox'); if (!wrap) return;
  const list = arrangeList(state); box.hidden = list.length < 2; wrap.innerHTML = '';
  const move = (i, d) => { const keys = list.map((x) => x.key), j = i + d; if (j < 0 || j >= keys.length) return; [keys[i], keys[j]] = [keys[j], keys[i]]; state.order = keys; redraw(); };
  list.forEach((it, i) => {
    const r = document.createElement('div'); r.className = 'crow arow';
    r.innerHTML = `<span class="al">${esc(orderLabel(it))}</span><button type="button" class="x" aria-label="Move up"${i === 0 ? ' disabled' : ''}>▲</button><button type="button" class="x" aria-label="Move down"${i === list.length - 1 ? ' disabled' : ''}>▼</button>`;
    const [up, dn] = r.querySelectorAll('button'); up.onclick = () => move(i, -1); dn.onclick = () => move(i, 1);
    wrap.appendChild(r);
  });
  $('#resetOrder').hidden = !((state.order && state.order.length) || (state.pos && Object.keys(state.pos).length) || (state.colors && Object.keys(state.colors).length));
}
function raceRows() {
  const wrap = $('#raceRows'); wrap.innerHTML = '';
  state.races.forEach((s, i) => {
    const r = document.createElement('div'); r.className = 'crow';
    r.innerHTML = `<select>${DIST.map((d) => `<option ${d === s.dist ? 'selected' : ''}>${d}</option>`).join('')}</select>
      <input placeholder="City or race" maxlength="14" value="${esc(s.place)}"><button type="button" class="x" aria-label="Remove">✕</button>`;
    const sel = r.querySelector('select'), inp = r.querySelector('input'), x = r.querySelector('button');
    sel.onchange = () => { s.dist = sel.value; redraw(); };
    inp.oninput = () => { s.place = inp.value; redraw(); };
    x.onclick = () => { state.races.splice(i, 1); raceRows(); redraw(); };
    wrap.appendChild(r);
  });
}
function chipRows(wrapId, arr, label, iconOnly) {
  const wrap = $(wrapId); wrap.innerHTML = '';
  (arr || []).forEach((p) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (p.on ? ' on' : ''); b.textContent = label(p); if (iconOnly) { b.title = p.text; b.setAttribute('aria-label', p.text); b.classList.add('emoji'); }
    b.onclick = () => {
      if (!p.on) { p.on = true; if (itemCount() > live.maxStickers) { p.on = false; flash(`The most that fit is ${live.maxStickers} stickers. Turn something else off first.`); return; } } else p.on = false;
      b.classList.toggle('on', p.on); redraw();
    };
    wrap.appendChild(b);
  });
}
function palRows() {
  const wrap = $('#palRows'); if (!wrap) return; wrap.innerHTML = '';
  Object.entries(PALETTES).forEach(([key, P]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pal' + ((state.palette || DEFAULT_PALETTE) === key ? ' on' : ''); b.setAttribute('aria-label', P.label + ' colors');
    b.innerHTML = `<span class="dots"><i style="background:${P.red}"></i><i style="background:${P.yellow}"></i><i style="background:${P.blue}"></i></span><span>${P.label}</span>`;
    b.onclick = () => { state.palette = key; palRows(); redraw(); };
    wrap.appendChild(b);
  });
}
const SKIN_COL = ['#f5c542', '#f7d7b5', '#e8b98a', '#c68d5e', '#8d5a3b', '#5a3a28'];
function skinRows() {
  const wrap = $('#skinRows'); if (!wrap) return; wrap.innerHTML = '';
  SKINS.forEach(([mod, label], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'skin' + ((state.skin || '') === mod ? ' on' : ''); b.setAttribute('aria-label', label + ' skin tone'); b.title = label; b.style.background = SKIN_COL[i];
    b.onclick = () => { state.skin = mod; pillRows(); redraw(); };
    wrap.appendChild(b);
  });
}
const pillRows = () => { palRows(); chipRows('#pillRows', state.pills, (p) => p.text); skinRows(); chipRows('#actRows', state.activities, (p) => p.text); chipRows('#mileRows', state.milestones, (p) => p.text); clubRows(); const spEl = document.querySelector('#sparkles'); if (spEl) spEl.value = state.sparkles == null ? 5 : state.sparkles; };
const SAYINGS = ['Gilbert\'s Gazelles', 'Run with Joy', 'Certified Strava Royalty', 'Social Butterfly', 'Kudos Machine', 'Local Legend'];
const hasBadge = (name) => state.customBadges.some((t) => String(t).trim().toLowerCase() === name.toLowerCase());
const addBadgeText = (t) => { t = t.trim(); if (!t || hasBadge(t)) return true; state.customBadges.push(t); if (itemCount() > live.maxStickers) { state.customBadges.pop(); flash(`The most that fit is ${live.maxStickers} stickers. Turn something else off first.`); return false; } return true; };
function clubRows() {
  const wrap = $('#clubRows'); wrap.innerHTML = '';
  const names = [...SAYINGS, ...state.customBadges.map((t) => String(t).trim()).filter((t) => t && !SAYINGS.some((n) => n.toLowerCase() === t.toLowerCase()))];
  names.forEach((name) => {
    const custom = !SAYINGS.includes(name);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip club' + (hasBadge(name) ? ' on' : ''); b.textContent = custom ? name + '  ✕' : name; if (custom) b.setAttribute('aria-label', 'Remove ' + name);
    b.onclick = () => {
      if (hasBadge(name)) state.customBadges = state.customBadges.filter((t) => String(t).trim().toLowerCase() !== name.toLowerCase());
      else if (!addBadgeText(name)) return;
      clubRows(); redraw();
    };
    wrap.appendChild(b);
  });
  const add = document.createElement('button'); add.type = 'button'; add.className = 'chip add'; add.textContent = '+ Add your own badge';
  add.onclick = () => {
    const inp = document.createElement('input'); inp.className = 'chipinput'; inp.maxLength = 24; inp.placeholder = 'Type it, press Enter'; add.replaceWith(inp); inp.focus();
    const done = () => { if (inp.value.trim()) addBadgeText(inp.value); clubRows(); redraw(); };
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); done(); } else if (e.key === 'Escape') clubRows(); };
    inp.onblur = done;
  };
  wrap.appendChild(add);
}
const badgeRows = () => clubRows();
const addRow = (arr, item, build, sel) => { arr.push(item); build(); const last = $(sel).lastChild; last && last.querySelector('input').focus(); };
$('#addStat').onclick = () => addRow(state.customStats, { label: '', value: '', unit: '' }, customStatRows, '#customStats');
$('#recolor').onclick = () => {   // pick colors so stickers that sit close together don't share one
  const W = layout.width, sh = heroShift(layout), cols = CYCLE, cnt = Object.fromEntries(CYCLE.map((c) => [c, 0])), got = {};
  const P = layout.placements.filter((p) => p.item.key).map((p) => ({ k: p.item.key, x: (((p.x + sh) % W) + W) % W, y: p.y })).sort((a, b) => a.x - b.x || a.y - b.y);
  P.forEach((a) => {
    const score = Object.fromEntries(CYCLE.map((c) => [c, 0]));
    P.forEach((b) => { const c = got[b.k]; if (!c || b === a) return; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 2.3) score[c] += (2.4 - d) * (2.4 - d); });
    const best = cols.slice().sort((x, y) => score[x] - score[y] || cnt[x] - cnt[y])[0]; got[a.k] = best; cnt[best]++;
  });
  state.colors = got; redraw();
};
$('#resetOrder').onclick = () => { state.order = []; state.pos = {}; state.colors = {}; redraw(); };
$('#addRace').onclick = () => addRow(state.races, { dist: '13.1', place: '' }, raceRows, '#raceRows');
$('#clearStats').onclick = () => { if (!live.reserve.on) state.stats.forEach((s) => { s.value = ''; s.on = false; }); state.races = []; state.pills.forEach((p) => (p.on = false)); (state.activities || []).concat(state.milestones || []).forEach((p) => (p.on = false)); if (!live.reserve.on) state.customStats = []; state.customBadges = []; state.order = []; state.pos = {}; statRows(); customStatRows(); raceRows(); pillRows(); badgeRows(); redraw(); };
let autoName = '';   // "Your name" follows the bottle name until it's edited (a gift bottle can have a different name)
$('#name').oninput = (e) => { state.name = e.target.value; const c = $('#cName'); if (!c.value.trim() || c.value === autoName) { c.value = autoName = e.target.value; } redraw(); renderBill(); };

/* ---------- pricing display (the server recomputes everything on submit) ---------- */
const shipChoice = () => (live.reserve.on && !giftMode ? 'ship' : (document.querySelector('input[name=ship]:checked') || { value: 'pickup' }).value);
const RES = () => live.reserve;
// where this visitor came from: ?utm_source=...&utm_medium=...&utm_campaign=... is remembered and saved with the order
function getSrc() {
  try {
    const q = new URLSearchParams(location.search), g = (k) => (q.get(k) || '').trim().slice(0, 40);
    const now = [g('utm_source') || g('ref'), g('utm_medium'), g('utm_campaign')];
    if (now[0] || now[1] || now[2]) { const t = now.filter(Boolean).join(' / '); try { localStorage.setItem('yim_src', t); } catch (e) {} return t; }
    return localStorage.getItem('yim_src') || '';
  } catch (e) { return ''; }
}
try { getSrc(); } catch (e) {}
function calc() {
  const R = RES(), unit = R.on ? R.price : PW() ? pwUnit() : live.price, pct = !R.on && !PW() && applied ? applied.percent : 0;
  const uD = r2((unit * pct) / 100), uA = r2(unit - uD);
  const nOwnReal = ownCount(), nGift = cart.gifts, empty = nOwnReal + nGift === 0;
  const nOwn = empty ? 1 : nOwnReal, n = nOwn + nGift;            // an empty cart previews the price of one bottle
  const freeShip = false;   // no free shipping: $10 per address
  const nGiftShip = Array.from({ length: nGift }, (_, i) => (cart.giftInfo[i] || {}).delivery !== 'hand').filter(Boolean).length;   // gifts the giver hand-delivers don't ship
  const shipOwn = !freeShip && shipChoice() === 'ship' && nOwn > 0 ? live.shipPrice : 0, shipGift = freeShip ? 0 : nGiftShip * live.shipPrice;
  const shipTotal = r2(shipOwn + shipGift);
  const LP = R.on ? R.fullPrice : PW() ? 0 : live.listPrice, early = LP > unit ? r2(LP - unit) : 0, list = early ? LP : unit;
  const donation = PW() && live.charity.on ? r2(Math.max(0, uA - (live.pwyw.cost || 0)) * n) : 0;
  return { donation, unit, list, early, earlySave: r2(early * n), pct, code: !R.on && applied ? applied.code : '', unitDisc: uD, unitAfter: uA, n, nOwn, nGift, nGiftShip, freeShip, bonus: R.on && R.bonusMin > 0 && n >= R.bonusMin, original: r2(unit * n), discount: r2(uD * n), after: r2(uA * n), shipOwn, shipGift, ship: shipTotal, total: r2(uA * n + shipTotal) };
}
function renderBill() {
  const p = calc();
  const R = RES(); document.body.classList.toggle('reserve', !!R.on && !giftMode);
  $('#priceTop').innerHTML = p.early && !p.unitDisc ? `<s>${money(p.list)}</s>${money(p.unit)}` : p.unitDisc ? `<s>${money(p.unit)}</s>${money(p.unitAfter)}` : money(p.unit);
  $('#codeBox').hidden = true; if (PW()) { $('#codeMsg').hidden = true; $('#refBanner').hidden = true; }
  renderPwyw(p);
  $('#priceSub').innerHTML = PW() && !R.on ? (myAmount === null ? 'suggested · pay what feels right' : 'your price · per bottle') : R.on ? `early reserve price${R.deadline ? '<br>until ' + niceDate(R.deadline) : ''}` : p.pct ? esc(`${p.pct}% off applied`) : p.early ? 'early price' : p.n > 1 ? 'per bottle' : 'custom bottle';
  const perk = $('#perk'); const perks = [live.freeShipMin > 0 ? (p.freeShip ? '✓ Free shipping on your order' : `Order ${live.freeShipMin}+ bottles and shipping is free`) : '', R.on && R.bonusMin > 0 && R.bonusText ? (p.bonus ? `✓ Plus ${R.bonusText}` : `Order ${R.bonusMin}+ and get ${R.bonusText}`) : ''].filter(Boolean); perk.hidden = !perks.length; perk.innerHTML = perks.map(esc).join('<br>');
  const ownOn = p.nOwn > 0 && (ownCount() > 0 || cart.gifts === 0);
  const rsvNow = !!R.on && !giftMode;
  $('#shipRows').style.display = ownOn && !rsvNow ? '' : 'none';
  $('#addrWrap').style.display = ownOn && shipChoice() === 'ship' && !rsvNow ? '' : 'none';
  $('#orderTitle').textContent = rsvNow ? 'Reserve your bottle' : 'Your order';
  $('#extras').open = $('#extras').dataset.set ? $('#extras').open : (($('#extras').dataset.set = '1'), !rsvNow);
  $('#statsBlock').classList.toggle('locked', rsvNow); $('#statsNote').hidden = !rsvNow;
  $('#addGift').style.display = cart.gifts > 0 ? 'none' : '';
  $('#availNote').hidden = !(rsvNow && R.eta); $('#availNote').textContent = `Available ${R.eta || ''}`;
  $('#addGift').textContent = rsvNow ? '🎁 Reserve a bottle for a friend' : '🎁 Gift a bottle to a friend';
  const pwSimple = PW() && !giftMode, brk = pwSimple && p.nOwn > 0 && !R.on;   // pay-what-you-want: the amount box above already says the price, so skip repeating it
  const shipLine = p.nOwn > 0 ? `<div class="ln"><span>${p.freeShip ? 'Shipping (free with 2+ bottles)' : R.on ? 'Shipping (estimated)' : shipChoice() === 'ship' ? `Shipping (USPS)${p.nOwn > 1 ? ', your bottles together' : ''}` : 'Local pickup'}</span><span>${p.shipOwn ? money(p.shipOwn) : 'free'}</span></div>` : '';
  const ownLn = (pwSimple && p.n === 1) ? '' : `<div class="ln"><span>${p.n > 1 ? `${p.n} custom bottles × ${money(p.list)}` : 'Custom bottle'}${PW() ? ' (your price)' : ''}</span><span>${p.discount ? `<s>${money(p.original)}</s>` : money(r2(p.list * p.n))}</span></div>`;
  const preLines = brk ? `<div class="ln"><span>${p.n > 1 ? p.n + ' bottles' : 'Bottle'} and materials</span><span>${money(r2(p.unitAfter * p.n - p.donation))}</span></div>` + (p.donation ? `<div class="ln disc"><span>💛 Donation to ${esc(live.charity.name)}</span><span>${money(p.donation)}</span></div>` : '') :
    ownLn + (p.early ? `<div class="ln disc"><span>Early price savings</span><span>−${money(p.earlySave)}</span></div>` : '') +
    (p.discount ? `<div class="ln disc"><span>Discount ${esc(p.code)} (${p.pct}% off${p.n > 1 ? ' each' : ''})</span><span>−${money(p.discount)}</span></div><div class="ln"><span>Price after discount</span><span>${money(p.after)}</span></div>` : '');
  $('#ypRow').hidden = !brk; $('#ypPer').textContent = p.n > 1 ? 'per bottle' : '';
  $('#billA').innerHTML = preLines;
  $('#billB').innerHTML =
    (pwSimple && !p.ship && p.nGiftShip === 0 ? '' : shipLine) +
    (p.nGiftShip && !p.freeShip ? `<div class="ln"><span>Gift shipping (${p.nGiftShip} × ${money(live.shipPrice)}), sent straight to your friend${p.nGiftShip > 1 ? 's' : ''}</span><span>${money(p.shipGift)}</span></div>` : '') +
    `<div class="ln total"><span>${R.on ? 'Estimated total · pay later' : 'Total'}</span><b>${money(p.total)}</b></div>` +
    (p.donation && !brk ? `<div class="ln disc"><span>💛 Goes to ${esc(live.charity.name)}</span><span>${money(p.donation)}</span></div>` : '');
  [...document.querySelectorAll('#shipRows label span')].forEach((sp) => { const id = sp.dataset.id; sp.textContent = id === 'ship' ? '+' + money(live.shipPrice) : 'free'; });
  renderCart(); renderGiftForms(); updateCartBar(); updateSubmit();
}

/* ---------- pay what you want + charity ---------- */
function renderPwyw(p) {
  const on = PW() && !giftMode; $('#pwywWrap').hidden = !on; if (!on) return;
  const c = live.charity, cost = live.pwyw.cost || 0, link = c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(c.name || '');
  $('#pwywWhy').innerHTML = cost ? `${c.on ? `Everything above cost goes to the ${link}.` : `Each bottle costs ${money(cost)} to make.`}` : '';
  const inp = $('#pwywAmt'); if (document.activeElement !== inp) inp.value = String(p.unitAfter);
  $('#pwywSug').textContent = `suggested ${money(live.pwyw.suggested)}`;
}
$('#pwywAmt').addEventListener('input', (e) => { const v = e.target.value.replace(/[^0-9.]/g, ''); myAmount = v === '' ? null : v; renderBill(); });
$('#pwywAmt').addEventListener('blur', (e) => { e.target.value = String(pwUnit()); });
function renderRaised() {
  const c = live.charity, el = $('#raised'); el.hidden = !c.on || giftMode; if (el.hidden) return;
  const name = c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(c.name);
  el.innerHTML = c.raised > 0 ? `<b>💛 ${money(c.raised)} raised</b> for ${name} from ${c.bottles} bottle${c.bottles === 1 ? '' : 's'} so far. Pay what feels right; everything above cost goes to them.`
    : `<b>💛 Pay what feels right.</b> Everything above cost goes to ${name}.`;
}

let orderInView = false;
function updateCartBar() {
  const p = calc(), nb = ownCount() + cart.gifts, b = $('#cartBar');
  b.innerHTML = `<span>🛒 ${nb} bottle${nb === 1 ? '' : 's'} · ${money(p.total)}${RES().on ? ' est.' : ''}</span><b>Check out ↓</b>`;
  b.hidden = giftMode || nb < 1 || orderInView;
}
$('#cartBar').onclick = () => $('.card.order').scrollIntoView({ behavior: 'smooth', block: 'start' });
if ('IntersectionObserver' in window) new IntersectionObserver((e) => { orderInView = e[0].isIntersecting; updateCartBar(); }, { threshold: 0.05 }).observe($('.card.order'));

const ship = $('#shipRows');
CFG.shipping.forEach((s, i) => {
  const l = document.createElement('label');
  l.innerHTML = `<input type="radio" name="ship" value="${esc(s.id)}" ${i === 0 ? 'checked' : ''}> ${esc(s.label)} <span data-id="${esc(s.id)}"></span>`;
  ship.appendChild(l);
});
ship.addEventListener('change', () => { renderBill(); renderEta(); });

/* ---------- cart: several bottles + gift bottles ---------- */
const cartMsg = (m, bad = true) => { const n = $('#cartMsg'); n.textContent = m; n.className = 'codemsg ' + (bad ? 'bad' : 'ok'); n.hidden = !m; clearTimeout(cartMsg.t); if (m) cartMsg.t = setTimeout(() => (n.hidden = true), 5000); };
function loadDesign(d) { state = d; $('#name').value = state.name; statRows(); customStatRows(); raceRows(); pillRows(); badgeRows(); redraw(); }
function renderCart() {
  const p = calc(), amt = p.early ? `<s>${money(p.list)}</s> ${money(p.unitAfter)}` : money(p.unitAfter), dot = (n) => `<span class="thumb">${esc((n || '?').trim().charAt(0).toUpperCase())}</span>`;
  const rows = cart.bottles.map((b, i) => `<li>${dot(b.name)}<span class="nm"><b>${esc(b.name)}</b><small>Custom bottle · ${designCount(b.design)} stickers</small><span class="acts"><button type="button" data-edit="${i}">Edit</button><button type="button" data-rm="${i}">Remove</button></span></span><span class="amt">${amt}</span></li>`);
  if (state.name.trim()) rows.push(`<li class="cur">${dot(state.name)}<span class="nm"><b>${esc(state.name.trim())}</b><small>Custom bottle · ${count()} stickers · editing now</small></span><span class="amt">${amt}</span></li>`);
  if (cart.gifts) rows.push(`<li><span class="thumb gift">🎁</span><span class="nm"><b>Gift bottle${cart.gifts > 1 ? 's' : ''}</b><small>${RES().on ? "You'll add your friends' details when stats are out" : 'your friend' + (cart.gifts > 1 ? 's get' : ' gets') + ' a link to add their own stats'}</small><span class="step"><button type="button" data-g="-1" aria-label="Fewer gifts">−</button><b>${cart.gifts}</b><button type="button" data-g="1" aria-label="More gifts">+</button></span></span><span class="amt">${p.early ? `<s>${money(r2(p.list * cart.gifts))}</s> ` : ''}${money(r2(p.unitAfter * cart.gifts))}</span></li>`);
  if (!rows.length) rows.push('<li class="empty"><span class="nm"><small>Your cart is empty. Type a name on your bottle above to add it, or gift a bottle to a friend.</small></span></li>');
  const nb = ownCount() + cart.gifts; $('#cartCount').textContent = nb ? `${nb} bottle${nb > 1 ? 's' : ''}` : '';
  $('#cartList').innerHTML = rows.join('');
  $('#giftHelp').hidden = true; $('#giftMsgWrap').hidden = !cart.gifts || (RES().on && !giftMode);
  $('#cartList').querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { cart.bottles.splice(+b.dataset.rm, 1); saveCart(); renderBill(); }));
  $('#cartList').querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => {
    const i = +b.dataset.edit, mine = cart.bottles[i], cur = state.name.trim() ? { name: state.name.trim(), design: JSON.parse(JSON.stringify(state)) } : null;
    if (cur) cart.bottles[i] = cur; else cart.bottles.splice(i, 1);
    saveCart(); loadDesign(mine.design); renderBill(); $('#name').scrollIntoView({ block: 'center', behavior: 'smooth' });
  }));
  $('#cartList').querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { cart.gifts = Math.max(0, cart.gifts + Number(b.dataset.g)); if (ownCount() + cart.gifts > MAX_CART) cart.gifts--; saveCart(); renderBill(); }));
}
$('#addToCart').onclick = () => {
  if (!state.name.trim()) { const h = $('#nameHint'); h.hidden = false; setTimeout(() => (h.hidden = true), 4000); $('#name').scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => $('#name').focus({ preventScroll: true }), 350); return; }
  if (count() > live.maxStickers) return cartMsg(`This bottle has too many stickers (max ${live.maxStickers}).`);
  if (ownCount() + cart.gifts >= MAX_CART) return cartMsg(`Up to ${MAX_CART} bottles per order.`);
  cart.bottles.push({ name: state.name.trim(), design: JSON.parse(JSON.stringify(state)) }); saveCart();
  const b = blank(); b.palette = state.palette; loadDesign(b); renderBill();
  cartMsg(`Saved! Design bottle #${cart.bottles.length + 1} above, or scroll down to check out.`, false);
  $('#name').scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => $('#name').focus({ preventScroll: true }), 400);
};
$('#addGift').onclick = () => {
  if (ownCount() + cart.gifts >= MAX_CART) return cartMsg(`Up to ${MAX_CART} bottles per order.`);
  cart.gifts++; saveCart(); renderBill(); cartMsg(RES().on ? 'Added. You\'ll add your friend\'s details once stats are out.' : 'Gift added. Add your friend\'s details below.', false);
};
$('#giftMessage').addEventListener('input', () => {});
function renderGiftForms() {
  const box = $('#giftForms'); if (!box) return;
  const n = giftMode || RES().on ? 0 : cart.gifts;
  if (box.dataset.n === String(n)) return; box.dataset.n = String(n);
  while (cart.giftInfo.length < n) cart.giftInfo.push({ name: '', contact: '', delivery: 'ship' });
  box.innerHTML = Array.from({ length: n }, (_, i) => { const g = cart.giftInfo[i];
    return `<div class="gform"><b>🎁 Gift${n > 1 ? ' ' + (i + 1) : ''}</b><div class="grid2"><label class="f"><span class="lt">Friend's first name</span><input data-gi="${i}" data-k="name" value="${esc(g.name || '')}" maxlength="40" autocomplete="off"></label><label class="f"><span class="lt">Their email or phone</span><input data-gi="${i}" data-k="contact" value="${esc(g.contact || '')}" maxlength="60" autocomplete="off" placeholder="for their gift link"></label></div><div class="radios"><label><input type="radio" name="gd${i}" value="ship" data-gi="${i}" data-k="delivery"${g.delivery !== 'hand' ? ' checked' : ''}><span>Ship it to them</span></label><label><input type="radio" name="gd${i}" value="hand" data-gi="${i}" data-k="delivery"${g.delivery === 'hand' ? ' checked' : ''}><span>I'll hand-deliver it</span></label></div></div>`; }).join('');
}
$('#giftForms').addEventListener('input', (e) => { const t = e.target, i = Number(t.dataset.gi); if (isNaN(i) || !cart.giftInfo[i]) return; cart.giftInfo[i][t.dataset.k] = t.type === 'radio' ? (t.checked ? t.value : cart.giftInfo[i].delivery) : t.value; saveCart(); if (t.dataset.k === 'delivery') renderBill(); });

/* ---------- discount codes ---------- */
async function lookupCode(raw) {
  const code = raw.trim().toUpperCase();
  if (!code) return { ok: false, error: 'Enter a code first.' };
  if (CFG.orderEndpoint) {
    try { const r = await fetch(`${CFG.orderEndpoint}?action=code&code=${encodeURIComponent(code)}`); const j = await r.json(); return j; }
    catch (e) { return { ok: false, error: "Couldn't check that code right now. Try again in a moment." }; }
  }
  const c = Object.entries(CFG.demoCodes || {}).find(([k]) => k.toUpperCase() === code);
  return c ? { ok: true, code, percent: c[1].percent } : { ok: false, error: "That code isn't valid (or has expired)." };
}
async function applyCode(raw, { fromUrl = false } = {}) {
  const msg = $('#codeMsg'); msg.hidden = false; msg.className = 'codemsg'; msg.textContent = 'Checking…';
  const r = await lookupCode(raw);
  if (r.ok) {
    applied = { code: r.code, percent: r.percent }; store.set('ys_code', r.code);
    $('#code').value = r.code; msg.className = 'codemsg ok'; msg.textContent = `✓ ${r.code} applied — ${r.percent}% off`;
    if (fromUrl) { const b = $('#refBanner'); b.textContent = `Referral code ${r.code} applied — ${r.percent}% off your bottle.`; b.hidden = false; }
  } else {
    applied = null; msg.className = 'codemsg bad'; msg.textContent = r.error || "That code isn't valid.";
  }
  renderBill();
}
$('#applyCode').onclick = () => applyCode($('#code').value);
$('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyCode($('#code').value); } });
$('#code').addEventListener('input', () => { if (applied && $('#code').value.trim().toUpperCase() !== applied.code) { applied = null; $('#codeMsg').hidden = true; renderBill(); } });

/* ---------- turnaround ---------- */
function addBusinessDays(d, n) { const x = new Date(d); while (n > 0) { x.setDate(x.getDate() + 1); if (x.getDay() % 6) n--; } return x; }
function renderEta() {
  const R = RES(); $('#etaTop').hidden = !(R.on && !giftMode); $('#eta').hidden = !!R.on;
  if (R.on) { $('#etaTop').innerHTML = `<b>Reserve now, no payment.</b> Strava's Year in Sport is expected ${R.eta ? esc(R.eta) : 'soon'}. You'll get an email or text then. Your bottle ships about 3 weeks after you pay.`; return; }
  const fmt = (d) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const ready = addBusinessDays(new Date(), CFG.productionBusinessDays || 10);
  const m = String(CFG.shippingDays || '').match(/(\d+)\D+(\d+)/), lo = m ? +m[1] : 3, hi = m ? +m[2] : 5;
  const a = addBusinessDays(ready, lo), b = addBusinessDays(ready, hi);
  const range = a.getMonth() === b.getMonth() ? `${fmt(a)}–${b.getDate()}` : `${fmt(a)} – ${fmt(b)}`;
  $('#eta').innerHTML = `<b>Made to order.</b> Your bottle will be ready to ship around <b>${fmt(ready)}</b>` +
    (shipChoice() === 'ship' ? `, with an ETA of <b>${range}</b>.` : `, with pickup details sent by message.`) + ` <span class="sub">(if you pay today)</span>`;
}

/* ---------- order ---------- */
const PAYLBL = { venmo: 'Venmo', zelle: 'Zelle', paypal: 'PayPal', cashapp: 'Cash App' };
const payKeys = Object.keys(PAYLBL).filter((k) => CFG.pay && CFG.pay[k]);
$('#payMethod').innerHTML = (payKeys.length ? payKeys : ['venmo']).map((k) => `<option value="${k}">${PAYLBL[k]}</option>`).join('');

function updateSubmit() {
  const b = $('#submitBtn');
  const label = giftMode ? 'Finalize' : RES().on ? 'Reserve my bottle' : 'Place order';
  if (!live.open && !giftMode) { b.disabled = true; b.textContent = 'Orders paused'; return; }
  if (state.name.trim() && count() > live.maxStickers) { b.disabled = true; b.textContent = `Remove ${count() - live.maxStickers} sticker${count() - live.maxStickers === 1 ? '' : 's'} to order`; return; }
  if (!submitting) { b.disabled = false; b.textContent = label; }
}
let submitting = false;
$('#ppOpts').innerHTML = (live.reserve.pricePoints || []).map((v, i) => `<label><input type="radio" name="pp" value="${v}"${i === (live.reserve.pricePoints.length > 1 ? 1 : 0) ? ' checked' : ''}>$${v}</label>`).join('');
$('#ppWrap').hidden = !(live.reserve.on && (live.reserve.pricePoints || []).length);
$('#stepsNote').classList.toggle('one', !!live.reserve.on); $('#stepsNote').innerHTML = live.reserve.on ? `✉️ You'll get an email or text${live.reserve.eta ? ' on ' + esc(live.reserve.eta) : ''} to add your stats and pay.` : $('#stepsNote').innerHTML;

const rand32 = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
const demoOrders = () => { try { return JSON.parse(localStorage.getItem('bottle_orders') || '[]'); } catch (e) { return []; } };
const saveDemo = (all) => { try { localStorage.setItem('bottle_orders', JSON.stringify(all)); } catch (e) {} };
async function post(body) {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 25000);
  const res = await fetch(CFG.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal });
  clearTimeout(to);
  const result = await res.json();
  if (!result || result.ok !== true) throw Object.assign(new Error((result && result.error) || 'failed'), { server: !!(result && result.error) });
  return result;
}
const NOT_SENT = "That did NOT go through — nothing was submitted. Please check your connection and try again.";

$('#orderForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (submitting) return;
  const err = $('#err'); err.hidden = true;
  const v = (id) => $(id).value.trim();
  const fail = (m) => { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  if ($('#hp').value) return;
  if (giftMode) return submitGift(fail, v);
  if (!live.open) return fail(live.closedMessage || 'Orders are paused right now.');
  const nOwn = ownCount(), nGift = cart.gifts;
  if (nOwn + nGift < 1) return fail('Name your bottle (step 1), or gift a bottle to a friend.');
  if (state.name.trim() && count() > live.maxStickers) return fail(`Too many stickers (max ${live.maxStickers}).`);
  if (!v('#cName') || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('#cEmail'))) return fail('Add your name and valid email for order updates.');
  const sh = nOwn > 0 ? shipChoice() : 'pickup';
  if (sh !== 'pickup' && !live.reserve.on && (!v('#aStreet') || !v('#aCity') || v('#aState').length !== 2 || !v('#aZip'))) return fail('Add your full shipping address (2-letter state).');
  if (!live.reserve.on) for (let i = 0; i < nGift; i++) { const g = cart.giftInfo[i] || {}, c = String(g.contact || '').trim();
    if (!String(g.name || '').trim()) return fail(`Add the first name of your friend for gift ${i + 1}.`);
    if (!(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c) || c.replace(/\D/g, '').length >= 10)) return fail(`Add an email or phone number for ${String(g.name).trim()}, so they get their gift link.`); }
  if (!live.reserve.on && !$('#agree').checked) return fail('Please tick the box to confirm you have reviewed the policies.');
  if (!live.reserve.on && !PW() && $('#code').value.trim() && !applied) return fail('Press Apply to check your discount code, or clear it.');

  // while reserving, the sample numbers are NOT saved: stats that are switched on are kept as TBD. Real stats come later.
  const forOrder = (d) => { const x = JSON.parse(JSON.stringify(d)); if (live.reserve.on) { x.stats.forEach((t) => { if (t.on) { t.value = 'TBD'; t.unit = ''; } }); x.customStats = []; } return x; };
  const list = cart.bottles.map((b) => ({ bottleName: b.name, design: forOrder(b.design) }));
  if (state.name.trim()) list.push({ bottleName: state.name.trim(), design: forOrder(state) });
  list.forEach((b) => (b.overflowCount = layoutBottle(buildItems(b.design)).overflow.length));
  // a small picture of each design, emailed back to the customer as a keepsake
  const previews = list.map((b) => { try { const lay = layoutBottle(buildItems(b.design), b.design.pos, true, b.design.colors), c = document.createElement('canvas'); renderBand(c, lay, 80, { shift: heroShift(lay), bg: '#ffffff', wrap: false }); return c.toDataURL('image/jpeg', 0.82); } catch (e) { return ''; } });
  const payload = {
    src: getSrc(), previews, bottles: list, gifts: nGift, giftFriends: cart.giftInfo.slice(0, nGift).map((g) => ({ name: String(g.name || '').trim(), contact: String(g.contact || '').trim(), delivery: g.delivery === 'hand' ? 'hand' : 'ship' })), giftMessage: nGift && !live.reserve.on ? v('#giftMessage') : '',  customerName: v('#cName'), email: v('#cEmail'), phone: v('#cPhone'),
    shippingId: sh, address: sh === 'pickup' || live.reserve.on ? '' : `${v('#aStreet')}, ${v('#aCity')}, ${v('#aState').toUpperCase()} ${v('#aZip')}`,
    payMethod: $('#payMethod').value, amount: PW() ? pwUnit() : 0, code: !live.reserve.on && !PW() && applied ? applied.code : '', reserve: !!live.reserve.on, pricePoint: live.reserve.on ? Number((document.querySelector('input[name=pp]:checked') || {}).value) || 0 : 0, notes: v('#notes'), policiesAccepted: true, hp: '',
  };
  submitting = true; const btn = $('#submitBtn'); btn.disabled = true; btn.textContent = giftMode ? 'Saving…' : 'Sending…';
  let result;
  try {
    if (CFG.orderEndpoint) {
      result = await post({ action: 'order', order: payload });
      if (!result.orderId) throw Object.assign(new Error('failed'), { server: false });
    } else {
      const p = calc(); const cartId = 'YS-DEMO-' + Math.random().toString(36).slice(2, 6).toUpperCase(), n = list.length + nGift;
      const all = demoOrders(), ids = [], gifts = []; let k = 0;
      const base = (id, extra) => ({ orderId: id, cartId, createdAt: new Date().toISOString(), status: live.reserve.on ? 'Reserved' : 'Payment pending', pricePoint: payload.pricePoint, customerName: payload.customerName, email: payload.email, phone: payload.phone,
        payMethod: payload.payMethod, originalPrice: p.unit, code: p.code, discount: p.unitDisc, afterDiscount: p.unitAfter, shippingCost: k === 0 ? p.ship : 0, total: k === 0 ? p.total : '', notes: k === 0 ? payload.notes : '', ...extra });
      list.forEach((b) => { const id = n === 1 ? cartId : `${cartId}-${k + 1}`; all.push(base(id, { kind: 'Own', bottleName: b.bottleName, year: b.design.year, shippingLabel: sh === 'ship' ? 'Ship (USPS)' : 'Local pickup', address: payload.address, stickerCount: designCount(b.design), overflowCount: b.overflowCount, stickerSummary: describeDesign(b.design), design: b.design })); ids.push(id); k++; });
      for (let g = 0; g < nGift; g++) { const id = `${cartId}-${k + 1}`, token = rand32(); all.push(base(id, { kind: 'Gift', bottleName: '(gift — waiting for recipient)', shippingLabel: 'Ship (USPS)', stickerSummary: 'GIFT — recipient has not entered their stats yet', design: null, giftToken: token, giftState: 'Awaiting recipient', giftMessage: payload.giftMessage, giver: payload.customerName })); gifts.push({ token, orderId: id }); ids.push(id); k++; }
      saveDemo(all);
      const summary = list.map((b, i) => `BOTTLE ${i + 1} — ${b.bottleName}\n${describeDesign(b.design)}`).join('\n\n') + (nGift ? `${list.length ? '\n\n' : ''}GIFT BOTTLES: ${nGift} (recipients design their own)` : '');
      result = { ok: true, orderId: cartId, orderIds: ids, status: live.reserve.on ? 'Reserved' : 'Payment pending', reserve: !!live.reserve.on, gifts, summary, demo: true,
        pricing: { donation: p.donation, pwyw: PW(), unit: p.unit, count: n, original: p.original, code: p.code, percent: p.pct, discount: p.discount, afterDiscount: p.after, shipping: p.ship, shippingGift: p.shipGift, total: p.total } };
    }
  } catch (x) {
    submitting = false; updateSubmit();
    return fail(x.server ? x.message : NOT_SENT);
  }
  submitting = false; result.friends = payload.giftFriends;
  cart = { bottles: [], gifts: 0, giftInfo: [] }; saveCart(); $('#giftMessage').value = GIFT_DEFAULT; renderBill();
  showDone(result);
});

/* ---------- gift recipient flow ---------- */
async function submitGift(fail, v, finalize = true) {
  if (!state.name.trim()) return fail('Add the name for your bottle (step 1).');
  if (count() > live.maxStickers) return fail(`Too many stickers (max ${live.maxStickers}).`);
  if (finalize && (!v('#cName') || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('#cEmail')))) return fail('Add your name and valid email for order updates.');
  if (finalize && !GIFT_HAND && (!v('#aStreet') || !v('#aCity') || v('#aState').length !== 2 || !v('#aZip'))) return fail('Add the address to send your bottle to (2-letter state).');
  const gift = { token: GIFT_TOKEN, bottleName: state.name.trim(), recipientName: v('#cName'), email: v('#cEmail'), phone: v('#cPhone'), notes: v('#notes'),
    address: GIFT_HAND ? 'Hand-delivered' : `${v('#aStreet')}, ${v('#aCity')}, ${v('#aState').toUpperCase()} ${v('#aZip')}`, overflowCount: layout.overflow.length, design: JSON.parse(JSON.stringify(state)), hp: '', finalize,
    street: v('#aStreet'), city: v('#aCity'), st: v('#aState'), zip: v('#aZip') };
  submitting = true; const btn = finalize ? $('#submitBtn') : $('#draftBtn'), was = btn.textContent; btn.disabled = true; btn.textContent = finalize ? 'Sending…' : 'Saving…'; $('#draftMsg').hidden = true;
  let result;
  try {
    if (CFG.orderEndpoint) result = await post({ action: 'redeem', gift });
    else {
      const all = demoOrders(), row = all.find((o) => o.giftToken === GIFT_TOKEN);
      if (!row || !['Awaiting recipient', 'Draft'].includes(row.giftState)) throw Object.assign(new Error('This gift has already been set up.'), { server: true });
      Object.assign(row, { bottleName: gift.bottleName, year: gift.design.year, address: gift.address, stickerCount: count(), overflowCount: gift.overflowCount, stickerSummary: describeDesign(gift.design), design: gift.design, giftState: finalize ? 'Designed' : 'Draft', recipientName: gift.recipientName, recipientEmail: gift.email });
      saveDemo(all); result = { ok: true, summary: describeDesign(gift.design) };
    }
  } catch (x) { submitting = false; btn.textContent = was; updateSubmit(); $('#draftBtn').disabled = false; return fail(x.server ? x.message : NOT_SENT); }
  submitting = false; updateSubmit(); btn.textContent = was; $('#draftBtn').disabled = false;
  if (!finalize) { const m = $('#draftMsg'); m.textContent = 'Saved. Come back to this same link any time to keep editing, then tap Finalize.'; m.hidden = false; m.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  $('#giftDoneText').textContent = GIFT_HAND ? `Thank you, ${gift.recipientName.split(' ')[0]}! ${giftGiver || 'Your friend'} will hand-deliver your bottle once it's made.` : `Thank you, ${gift.recipientName.split(' ')[0]}! ${giftGiver || 'Your friend'} will be so happy. Your bottle is now on its way to being made. You'll get an email when it ships.`;
  $('#giftSummary').textContent = result.summary || '';
  $('#giftDone').hidden = false;
  try { localStorage.removeItem('bottle_state'); } catch (e) {}
}
$('#draftBtn').onclick = () => { if (submitting) return; const err = $('#err'); err.hidden = true; const fail = (m) => { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: 'center', behavior: 'smooth' }); }; submitGift(fail, (id) => $(id).value.trim(), false); };
$('#giftDoneClose').onclick = () => ($('#giftDone').hidden = true);
let giftGiver = '';
async function getGift() {
  if (CFG.orderEndpoint) { try { return await (await fetch(`${CFG.orderEndpoint}?action=gift&token=${encodeURIComponent(GIFT_TOKEN)}`)).json(); } catch (e) { return { ok: false, error: "Couldn't load your gift just now. Please refresh in a moment." }; } }
  const row = demoOrders().find((o) => o.giftToken === GIFT_TOKEN);
  if (!row) return { ok: false, error: "This gift link isn't valid. Ask the person who sent it for a new one." };
  if (!['Awaiting recipient', 'Draft'].includes(row.giftState)) return { ok: false, redeemed: true, error: 'This gift has already been set up — your design is in!' };
  return { ok: true, giver: String(row.giver || 'A friend').split(/\s+/)[0], message: row.giftMessage || '', maxStickers: live.maxStickers, draft: row.giftState === 'Draft' ? { design: row.design, recipientName: row.recipientName, email: row.recipientEmail, phone: '', notes: '', address: row.address } : null };
}
function confetti() {
  const c = $('#uwConf'); const cols = ['#9e2a54', '#f2d27a', '#7fb7a4', '#efe9df', '#e07a5f'];
  c.innerHTML = Array.from({ length: 30 }, (_, i) => { const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 120;
    return `<span style="background:${cols[i % cols.length]};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 40}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 0.15}s"></span>`; }).join('');
}
async function initGift() {
  document.body.classList.add('gift-mode');
  const poss = GIFT_FOR ? (/s$/i.test(GIFT_FOR) ? GIFT_FOR + "'" : GIFT_FOR + "'s") : '';
  document.title = 'A gift for you · ' + (CFG.shopName || 'Year in Motion');
  if (GIFT_FOR) {
    const t = `${poss} Year in Motion`; $('#shopName').textContent = t; document.title = t;
    state.name = GIFT_FOR; $('#name').value = GIFT_FOR; autoName = GIFT_FULL || GIFT_FOR; if ($('#cName')) $('#cName').value = GIFT_FULL || GIFT_FOR;
    redraw(); renderBill();
  }
  const info = await getGift();
  if (info.hand) GIFT_HAND = true;
  if (GIFT_HAND) { document.body.classList.add('hand'); }
  const bar = $('#giftBar'); bar.hidden = false;
  if (!info.ok) {
    $('#giftTitle').textContent = info.redeemed ? 'This gift is all set' : "This gift link can't be used";
    $('#giftMsg').textContent = info.error; bar.querySelector('.sub').hidden = true;
    document.querySelector('main.layout').style.display = 'none'; return;
  }
  $('#draftBtn').hidden = false; $('#draftNote').hidden = false;
  if (info.draft && info.draft.design) {
    const d = typeof info.draft.design === 'string' ? JSON.parse(info.draft.design) : info.draft.design;
    loadDesign(upgrade(d)); autoName = state.name;
    const set = (id, val) => { if ($(id) && val) $(id).value = val; };
    set('#cName', info.draft.recipientName); set('#cEmail', info.draft.email); set('#cPhone', info.draft.phone); set('#notes', info.draft.notes);
    const a = String(info.draft.address || '').match(/^(.*),\s*([^,]+),\s*([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)$/);
    if (a) { set('#aStreet', a[1]); set('#aCity', a[2]); set('#aState', a[3]); set('#aZip', a[4]); }
    renderBill(); updateMeter();
    $('#draftMsg').textContent = 'Your saved draft is loaded. Keep editing, then tap Finalize when it looks right.'; $('#draftMsg').hidden = false;
  }
  giftGiver = info.giver; live.maxStickers = info.maxStickers || live.maxStickers; updateMeter();
  $('#giftTitle').textContent = `${info.giver} sent you a gift`;
  $('#giftMsg').textContent = info.message ? `“${info.message}”` : '';
  document.querySelector('.card.order h2').textContent = GIFT_HAND ? 'Your details' : 'Where should it go?';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;            // no animation for people who'd rather not
  $('.uw-bottle').innerHTML = `<img alt="" src="gift-bottle.png" width="100">`;
  const ov = $('#unwrap'), scene = $('#uwScene'); ov.hidden = false; document.body.style.overflow = 'hidden';
  let opened = false;
  const finish = () => { ov.classList.add('fade'); document.body.style.overflow = ''; setTimeout(() => (ov.hidden = true), 750); };
  const open = () => {
    if (opened) return; opened = true; confetti(); scene.classList.add('open');
    $('#uwCap').innerHTML = `<b>It's your very own bottle!</b><br>Let's put your year on it.`;
    setTimeout(finish, 2700);
  };
  $('#uwBox').onclick = open;
  $('#unwrapSkip').onclick = () => { opened = true; finish(); };
  $('#uwCap').innerHTML = `${esc(info.giver)} sent you something.<br><b>Tap the box to open it</b>`;
}

/* a little picture of a sample bottle (real stickers, drawn on a bottle shape) for the gift-opening moment */
function samplePicture() {
  const lay = layoutBottle(buildItems(Object.assign(fresh(), { name: '' }))), band = document.createElement('canvas');
  renderBand(band, lay, 160, { shift: lay.width * 0.18 });
  const W = 260, H = 600, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const body = () => { x.beginPath(); x.moveTo(78, 96); x.lineTo(182, 96); x.quadraticCurveTo(204, 100, 204, 130); x.lineTo(204, 540); x.quadraticCurveTo(204, 576, 168, 576); x.lineTo(92, 576); x.quadraticCurveTo(56, 576, 56, 540); x.lineTo(56, 130); x.quadraticCurveTo(56, 100, 78, 96); x.closePath(); };
  x.save(); x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 22; x.shadowOffsetY = 12; body(); x.fillStyle = '#f4f1ea'; x.fill(); x.restore();
  const g = x.createLinearGradient(56, 0, 204, 0); g.addColorStop(0, 'rgba(0,0,0,.10)'); g.addColorStop(.28, 'rgba(255,255,255,.55)'); g.addColorStop(.7, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.14)');
  x.save(); body(); x.clip();
  const sw = band.width * 0.36, sx = 0;                                   // a slice of the sticker band across the front
  x.drawImage(band, sx, 0, sw, band.height, 56, 180, 148, 148 * (band.height / sw));
  x.fillStyle = g; x.fillRect(56, 96, 148, 490); x.restore();
  body(); x.lineWidth = 2; x.strokeStyle = 'rgba(0,0,0,.18)'; x.stroke();
  x.fillStyle = '#2b2927'; x.beginPath(); x.roundRect ? x.roundRect(86, 30, 88, 74, 10) : x.rect(86, 30, 88, 74); x.fill();
  x.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 9; i++) x.fillRect(92 + i * 9.5, 38, 3, 58);
  x.fillStyle = '#9e2a54'; x.fillRect(86, 98, 88, 6);
  return c.toDataURL('image/png');
}

function copy(text, btn) { const t = btn.textContent; (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => (btn.textContent = 'Copied ✓')).catch(() => (btn.textContent = text)).finally(() => setTimeout(() => (btn.textContent = t), 2500)); }
function showDone(o) {
  const p = o.pricing, id = o.orderId, note = `Order ${id}`;
  $('#doneId').textContent = id;
  const pay = CFG.pay || {}, rsv = !!o.reserve;
  const first = ($('#cName').value || '').trim().split(/\s+/)[0];
  $('#doneTitle').textContent = rsv ? (first ? `${first}, you're on the list!` : "You're on the list!") : 'Order submitted';
  const tl = (items) => items.map(([when, title, body, st]) => `<li class="${st || ''}"><i class="dot"></i><div><span class="when">${when}</span><b>${title}</b>${body ? `<p>${body}</p>` : ''}</div></li>`).join('');
  const yr = new Date().getFullYear(), plus = (label, n) => { const d = new Date(`${label} ${yr}`); if (isNaN(d)) return ''; d.setDate(d.getDate() + n); return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); };
  if (rsv) {
    const R = RES(), eta = R.eta || 'December 10', dl = niceDate(R.deadline), hasGift = (o.gifts || []).length > 0;
    $('#stepper').innerHTML = tl([
      ['Today', 'Order reserved ✅', `Your spot is saved at ${money(p.unit)} a bottle. Nothing has been charged.${o.demo ? '' : '<br>✉️ A copy of your reservation was emailed to you.'}`, 'done-s'],
      [eta, 'Year in Sport is out', `✉️ Check your email or text. Add your stats${hasGift ? ", add your friends' details and choose delivery or shipping for each gift" : ''}, then pay. Prefer your full year? Wait for December 31 instead.${hasGift ? ' Each friend can pick their own timing.' : ''}`, 'now'],
      ...(dl ? [[dl, 'Early reserve price ends', `Your ${money(p.unit)} price is already locked in.`]] : []),
      ['December 31', 'Your year wraps up', 'Last call to share your full-year stats and pay.'],
      ['About 3 weeks after you pay', 'Your bottle goes into production and ships', [plus(eta, 21) && `Pay ${eta}, ships around ${plus(eta, 21)}.`, plus('December 31', 21) && `Pay December 31, ships around ${plus('December 31', 21)}.`].filter(Boolean).join('<br>')],
    ]);
  } else {
    $('#stepper').innerHTML = tl([
      ['Now', 'Order submitted', 'Details are saved.', 'done-s'],
      ['Next', 'Payment pending', `Send ${money(p.total)} with “${note}” in the note. Nothing has been charged yet.`, 'now'],
      ['Then', 'Payment received', "You'll get an email when it lands, and your bottle starts.", ''],
    ]);
  }
  const base = location.origin === 'null' ? location.href.split(/[?#]/)[0] : location.origin + location.pathname;
  const gl = (o.gifts || []).map((g, i) => ({ n: i + 1, url: `${base}?gift=${g.token}` }));
  $('#giftLinks').innerHTML = rsv && gl.length ? `<p class="sub">🎁 When it's time, you'll add your friends' details and choose delivery or shipping for each gift.</p>` : gl.length ? `<div class="giftlinks"><h3>🎁 Your gift${gl.length > 1 ? 's' : ''}</h3>` +
    gl.map((g, i) => { const f = (o.friends || [])[i] || {}, name = esc(f.name || 'your friend'), mail = /@/.test(f.contact || ''); return mail ? `<p class="sub tight">✉️ ${name} was emailed their gift link. Nothing more for you to do.</p>` : `<p class="sub tight">Text ${name} this link so they can add their stats.</p><div class="copyrow"><span class="mono">${name}</span><button type="button" data-c="${esc(g.url + (f.name ? '&for=' + encodeURIComponent(f.name) : '') + (f.delivery === 'hand' ? '&hand=1' : ''))}">Copy link</button></div>`; }).join('') + '</div>' : '';
  if (o.demo && gl.length && !rsv) $('#giftLinks').insertAdjacentHTML('beforeend', gl.map((g, i) => `<div class="copyrow"><button type="button" data-preview="${esc(o.gifts[i].token)}">▶ Preview what friend ${g.n} sees</button></div>`).join(''));
  $('#giftLinks').querySelectorAll('[data-preview]').forEach((b) => (b.onclick = () => { location.hash = 'gift=' + b.dataset.preview; location.reload(); }));
  $('#giftLinks').querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => copy(b.dataset.c, b)));
  $('#giftLinks').querySelectorAll('[data-share]').forEach((b) => (b.onclick = () => navigator.share({ title: 'A gift for you', text: 'A gift for you. Open it here:', url: b.dataset.share }).catch(() => {})));
  let h = `<p style="margin:8px 0"><b>To finish:</b> pay <b>${money(p.total)}</b> and put <b>${esc(note)}</b> in the payment note so the payment can be matched.</p>` +
    (p.donation ? `<p class="sub tight">💛 ${money(p.donation)} of this goes to ${esc(live.charity.name)}. Thank you!</p>` : '');
  if (pay.venmo) {
    h += `<a class="payb" target="_blank" rel="noopener" href="https://venmo.com/${encodeURIComponent(pay.venmo)}?txn=pay&amount=${p.total}&note=${encodeURIComponent(note)}">Pay ${money(p.total)} on Venmo</a>`;
    h += `<ol class="paylist"><li>Open Venmo → Pay → search <b>@${esc(pay.venmo)}</b></li><li>Amount: <b>${money(p.total)}</b></li><li>Note: <b>${esc(note)}</b></li></ol>`;
    h += `<div class="copyrow"><button type="button" data-c="${esc(note)}">Copy note</button><button type="button" data-c="${p.total}">Copy amount</button></div>`;
  }
  const others = [['zelle', 'Zelle'], ['paypal', 'PayPal'], ['cashapp', 'Cash App']].filter(([k]) => pay[k]);
  if (others.length) h += '<ul class="paylist">' + others.map(([k, n]) => `<li>${n}: <b>${esc(pay[k])}</b> (note: ${esc(note)})</li>`).join('') + '</ul>';
  if (rsv) h = '';
  $('#payBox').innerHTML = h;
  $('#payBox').querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => copy(b.dataset.c, b)));
  const lines = [o.summary, '', (p.count > 1 ? `Bottles: ${p.count} × ${money(p.unit)} = ${money(p.original)}` : `Bottle: ${money(p.original)}`) + (p.pwyw ? ' (your price)' : '')];
  if (p.discount) lines.push(`Discount (${p.code}, ${p.percent}%): −${money(p.discount)}`);
  lines.push(`Shipping: ${p.shipping ? money(p.shipping) : 'free'}`, rsv ? `ESTIMATED TOTAL (nothing due yet): ${money(p.total)}` : `TOTAL DUE: ${money(p.total)}`);
  if (p.donation) lines.push(`Goes to ${live.charity.name}: ${money(p.donation)}`);
  $('#summary').textContent = lines.join('\n');
  $('#turn').textContent = (rsv ? '' : 'Your order starts once payment arrives. This is just a mockup, so your actual bottle will vary slightly.');
  $('#done').hidden = false;
}
$('#doneClose').onclick = () => ($('#done').hidden = true);

/* ---------- static content from config ---------- */
$('#shopName').textContent = CFG.shopName || 'Year in Motion';
document.title = CFG.shopName || 'Year in Motion';
const I = CFG.intro || {};
$('#introEyebrow').textContent = I.eyebrow || ''; $('#introEyebrow').hidden = !I.eyebrow; $('#introTitle').textContent = I.title || ''; $('#introBody').textContent = I.body || '';
(CFG.photos || []).forEach((p) => { const im = new Image(); im.src = p.src; im.alt = p.alt || ''; im.loading = 'lazy'; im.onerror = () => im.remove(); $('#gallery').appendChild(im); });
if (!(CFG.photos || []).length) $('#gallerySec').hidden = true;
const specs = (CFG.specs || []).filter((s) => s.value);
$('#specs').innerHTML = specs.map((s) => `<dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd>`).join('');
$('#care').innerHTML = (CFG.care || []).map((t) => `<li>${esc(t)}</li>`).join('');
$('#policyBody').innerHTML = (CFG.policies || []).map((p) => `<h4>${esc(p.title)}</h4><p>${esc(p.text)}</p>`).join('') + (CFG.contactEmail ? `<p>Questions? ${esc(CFG.contactEmail)}</p>` : '');

const ST = CFG.story;
if (ST) {
  $('#storyTitle').textContent = ST.title || '';
  $('#storyBody').innerHTML = (ST.body || []).map((t) => `<p>${esc(t)}</p>`).join('');
  $('#storyFoot').textContent = ST.footer || '';
  $('#story').hidden = false;
}
// shrink the pinned bottle a little once the visitor starts scrolling
let ticking = false;
window.addEventListener('scroll', () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { document.body.classList.toggle('scrolled', window.scrollY > 420); ticking = false; }); }, { passive: true });

/* ---------- init ---------- */
if (CFG.orderEndpoint) { document.body.classList.add('pricing-pending'); setTimeout(() => document.body.classList.remove('pricing-pending'), 5000); }   // hide the fallback price until the live price arrives (5s safety net)
$('#name').value = state.name; $('#giftMessage').value = GIFT_DEFAULT;
statRows(); customStatRows(); raceRows(); pillRows(); badgeRows(); renderBill(); renderEta(); renderRaised();

async function loadLive() {
  if (!CFG.orderEndpoint) return;
  try {
    const j = await (await fetch(`${CFG.orderEndpoint}?action=config`)).json();
    if (j && j.ok) {
      live.price = j.price; live.listPrice = j.listPrice || 0; live.freeShipMin = j.freeShipMin || 0; live.shipPrice = (j.shipping.find((s) => s.id === 'ship') || { price: live.shipPrice }).price;
      if (j.reserve) live.reserve = Object.assign({}, live.reserve, j.reserve);
      live.open = j.open; live.closedMessage = j.closedMessage; live.maxStickers = j.maxStickers || live.maxStickers;
      if (j.pwyw) live.pwyw = j.pwyw; if (j.charity) live.charity = j.charity;
      if (PW()) { applied = null; $('#refBanner').hidden = true; }
    }
  } catch (e) {}
  if (!live.open && !giftMode) { const b = $('#closedBanner'); b.textContent = live.closedMessage || 'Orders are paused right now.'; b.hidden = false; }
  document.body.classList.remove('pricing-pending');
  renderBill(); renderRaised(); layout && updateMeter();
}

(async () => {
  await Promise.all([loadLive(), ensureFonts(), setHeroImage(CFG.heroArt)]);
  layout = layoutBottle(buildItems(state), state.pos, true, state.colors);
  renderBand(texCanvas, layout, 220);
  drawFlat();
  bottle = createBottle($('#stage'), texCanvas);
  if (/[?&]card\b/.test(location.search)) { window.__bottle = bottle; window.__lab = { buildItems, layoutBottle, renderBand, state, texCanvas }; }
  $('#stage').addEventListener('pointerdown', () => $('#stage').classList.add('touched'));
  updateMeter(); renderBill();
    const sp = new URLSearchParams(location.search);
  const ref = sp.get('code') || sp.get('ref') || sp.get('discount') || store.get('ys_code');
  if (ref && !giftMode) applyCode(ref, { fromUrl: !!(sp.get('code') || sp.get('ref') || sp.get('discount')) });
  if (giftMode) await initGift();
  window.__ys = { get state() { return state; }, get layout() { return layout; }, set: (s) => { state = s; statRows(); customStatRows(); raceRows(); pillRows(); badgeRows(); redraw(); } };
})();

/* ---------- flip-word line (top of page) ---------- */
{
  const IN = CFG.intro || {}, T = IN.tagline;
  if (T && T.words) {
    $('#tagBefore').textContent = T.before; $('#tagAfter').textContent = T.after;
    const f = $('#tagFlip'), words = T.words; let wi = 0; f.textContent = words[0]; $('#introTag').hidden = false;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (words.length > 1 && !still && (T.style || 'type') === 'type') {
      // typewriter: type the word, hold, backspace it, next word
      f.classList.add('typing');
      const sizeIt = () => { f.style.minWidth = ''; let w = 0; words.forEach((x) => { f.textContent = x; w = Math.max(w, f.offsetWidth); }); f.style.minWidth = w + 'px'; f.textContent = words[0]; };
      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => { f.textContent = words[0]; let i = 0, n = words[0].length, dir = -1;
        const tick = () => { const w = words[i]; f.textContent = w.slice(0, n);
          if (dir === 1 && n === w.length) { dir = -1; return setTimeout(tick, 1700); }
          if (dir === -1 && n === 0) { i = (i + 1) % words.length; dir = 1; return setTimeout(tick, 320); }
          n += dir; setTimeout(tick, dir === 1 ? 95 : 55); };
        setTimeout(tick, 1700); });
    } else if (words.length > 1 && !still) setInterval(() => { f.classList.add('out'); setTimeout(() => { wi = (wi + 1) % words.length; f.textContent = words[wi]; f.classList.remove('out'); }, 260); }, 2200);
  }
}

{ const spEl = document.querySelector('#sparkles'); if (spEl) spEl.oninput = () => { state.sparkles = Math.max(0, Math.min(8, +spEl.value || 0)); redraw(); }; }
