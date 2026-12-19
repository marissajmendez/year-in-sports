import { K, PINK, CYAN, LIME, VIOLET, YELLOW, drawHero, HERO_SIZE, drawStat, STAT_SIZE, drawRace, RACE_SIZE, drawPill, PILL_H, pillStyle, pillWidth, drawFlag, FLAG_SIZE, drawDots, DOT, iconKey, drawFiller, FILLERS, FILLER_SCALE } from './memphis.js';
// Standardized sticker kit + auto layout. Shared by the customer mockup and the admin gang-sheet builder.
// Geometry is authored at 100 design-units per inch, then scaled to whatever ppi we render at.

// Sticker colour set: the "Year in Motion" neon palette (pink, lime, cyan, violet, sun yellow, on black). The keys are just five accent slots that stickers cycle through.
export const PALETTES = {
  neon: { label: 'Neon', red: PINK, yellow: LIME, blue: CYAN, violet: VIOLET, sun: YELLOW, black: K, white: '#FFFFFF' },
};
export const DEFAULT_PALETTE = 'neon';
export const CYCLE = ['red', 'yellow', 'blue', 'violet', 'sun'];   // pink, lime, cyan, violet, yellow
export const BOTTLE = { diameter: 3.0, circ: Math.PI * 3.0, bandH: 4.5 };
export const FONT = `'Barlow Condensed','Arial Narrow',sans-serif`;
const U = 100;

export function ensureFonts() {
  if (!document.fonts) return Promise.resolve();
  return Promise.all([
    document.fonts.load(`800 40px "Barlow Condensed"`),
    document.fonts.load(`italic 800 40px "Barlow Condensed"`),
    document.fonts.load(`700 40px "Barlow Condensed"`),
    document.fonts.load(`600 20px "Barlow Condensed"`),
    document.fonts.load(`800 40px Inter`), document.fonts.load(`900 40px Inter`), document.fonts.load(`700 40px Inter`),
  ]).catch(() => {});
}

/* ---------- helpers ---------- */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}
let _m;
function measure(font, text) {
  if (!_m) _m = document.createElement('canvas').getContext('2d');
  _m.font = font;
  return _m.measureText(text).width;
}
function fitFont(weight, style, text, maxW, startSize, minSize = 10) {
  let s = startSize;
  while (s > minSize && measure(`${style} ${weight} ${s}px ${FONT}`, text) > maxW) s -= 1;
  return s;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// die-cut look: white halo, black outline, fill

function tint(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * a)).join(',') + ')'; }
function plate(ctx, fill, strokeW = 7) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = strokeW + 7; ctx.stroke();
  ctx.strokeStyle = curInk; ctx.lineWidth = strokeW; ctx.stroke();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function text(ctx, str, x, y, { size, weight = 800, style = 'normal', color = '#111', align = 'center', spacing = 0, family = FONT }) {
  ctx.font = `${style} ${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

/* ---------- item builders (state -> standardized sticker items) ---------- */
const fmt = (v) => {
  const s = String(v).trim();
  if (/^-?[\d,]+(\.\d+)?$/.test(s)) {
    const n = Number(s.replace(/,/g, ''));
    if (!Number.isNaN(n)) return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  return s;
};

let HERO = null;   // { halo, fill, rings, plate } images cut from her sticker sheet
const tinted = (img, color) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c; };
/** Load the name-block artwork: { plate, rings, fill, halo } image urls. Resolves true/false (false → simple typed fallback). */
export function setHeroImage(art) {
  const load = (u) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
  if (!art || !art.plate) return Promise.resolve(false);
  return Promise.all([load(art.halo), load(art.fill), load(art.rings), load(art.plate)]).then(([h, f, r, p]) => { if (h && f && r && p) { HERO = { halo: h, fill: f, rings: r, plate: p }; return true; } return false; });
}

export const stickerCount = (items) => items.filter((i) => i.type !== 'dots' && i.type !== 'spark').length;
const FILL_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8];   // striped circle + triangle first, then the zigzags, dots, capsules and triangles
export function buildItems(state) {
  const items = [];
  items.push({ id: 'hero', type: 'hero', pill: true, w: HERO_SIZE.w, h: HERO_SIZE.h, name: (state.name || 'Your Name').trim(), year: String(state.year || ''), headline: state.headline || ['MY YEAR', 'IN SPORT'] });
  let ci = 0;
  const stats = [...state.stats.filter((s) => s.on && String(s.value).trim() !== ''),
    ...(state.customStats || []).filter((s) => s.label.trim() && String(s.value).trim() !== '').map((s, i) => ({ ...s, key: 'c' + i, kind: 'stat' }))];
  stats.forEach((s) => {
    if (s.kind === 'seal') {   // a custom "seal" prints as a race arch: value on top, label on the black band
      items.push({ id: 'seal-' + s.key, type: 'race', w: RACE_SIZE.w, h: RACE_SIZE.h, dist: fmt(s.value), place: String(s.short || s.label).toUpperCase(), color: CYCLE[(ci++) % 5] });
    } else {
      items.push({ id: 'stat-' + s.key, type: 'stat', w: STAT_SIZE.w, h: STAT_SIZE.h, label: s.label.toUpperCase(), value: fmt(s.value), unit: s.unit || '', color: CYCLE[(ci++) % 5] });
    }
  });
  (state.races || []).filter((r) => (r.place || '').trim()).forEach((r, i) => {
    items.push({ id: 'race-' + i, type: 'race', w: RACE_SIZE.w, h: RACE_SIZE.h, dist: r.dist, place: r.place.trim().toUpperCase(), color: CYCLE[(ci++) % 5] });
  });
  const pills = [
    ...(state.pills || []).filter((p) => p.on).map((p) => ({ t: p.text })),
    ...(state.customBadges || []).map((t) => ({ t: String(t).trim() })).filter((p) => p.t)];
  pills.forEach((pl, i) => {
    const jm = /^(\w+)\s+with\s+joy$/i.exec(pl.t.trim());
    if (jm) { items.push({ id: 'pill-' + i, type: 'oval', w: FLAG_SIZE.w, h: FLAG_SIZE.h, verb: jm[1], text: pl.t }); return; }
    const up = pl.t.toUpperCase();
    items.push({ id: 'pill-' + i, type: 'pill', w: pillWidth(up), h: PILL_H, text: up, style: pillStyle(up, i), color: CYCLE[(ci++) % 5] });
  });
  // activities + milestones: icon circles (only the ones that have a designed icon), three to a row; they fill the gaps and don't count toward the sticker limit
  const dots = [...(state.activities || []), ...(state.milestones || [])].filter((p) => p.on && iconKey(p.icon));
  for (let i = 0; i < dots.length; i += 3) {
    const row = dots.slice(i, i + 3).map((d) => ({ icon: d.icon, color: CYCLE[(ci++) % 5] }));
    items.push({ id: 'dots-' + i, type: 'dots', w: row.length * DOT.w, h: DOT.h + 0.04, dots: row });
  }
  const nsp = 5;   // every bottle gets the same 5 little decals
  for (let i = 0; i < nsp; i++) { const f = FILLERS[FILL_ORDER[i % FILL_ORDER.length]]; items.push({ id: 'spark-' + i, type: 'spark', shape: FILL_ORDER[i % FILL_ORDER.length], w: (f.w * FILLER_SCALE) / 100 + 0.06, h: (f.h * FILLER_SCALE) / 100 + 0.06 }); }
  const pal = DEFAULT_PALETTE;
  items.forEach((i) => (i.pal = pal));
  // stable keys, so a chosen order survives edits elsewhere on the bottle
  const seen = {};
  items.forEach((it) => {
    if (it.type === 'hero' || it.type === 'dots') return;
    let k = it.type === 'race' ? 'race:' + it.place : (it.type === 'pill' || it.type === 'oval') ? 'pill:' + it.text : it.id;
    seen[k] = (seen[k] || 0) + 1; if (seen[k] > 1) k += '#' + seen[k];
    it.key = k;
    const c = state.colors && state.colors[k]; if (c && PALETTES[pal][c] && 'color' in it) it.color = c;
  });
  if (state.order && state.order.length) {
    const hero = items[0], dots = items.filter((i) => i.type === 'dots'), rest = items.filter((i) => i.type !== 'hero' && i.type !== 'dots');
    const idx = (k) => { const i = state.order.indexOf(k); return i < 0 ? 1e6 : i; };
    const sorted = interleave(rest).map((it, i) => [it, i]).sort((a, b) => idx(a[0].key) - idx(b[0].key) || a[1] - b[1]).map((x) => x[0]);
    hero.custom = true;
    return [hero, ...dots, ...sorted];
  }
  return items;
}
/** Stickers (not the name plate or emoji circles) in the order they will be placed: the chosen order, or the default one. */
export function arrangeList(state) {
  const rest = buildItems(state).filter((i) => i.type !== 'hero' && i.type !== 'dots');
  return state.order && state.order.length ? rest : interleave(rest);
}
export function orderLabel(it) {
  if (it.type === 'stat') return `${it.label}: ${it.value}${it.unit ? ' ' + it.unit : ''}`;
  if (it.type === 'seal') return `${it.label}: ${it.value}`;
  if (it.type === 'spark') return 'Sparkle';
  if (it.type === 'race') return `${it.dist} · ${it.place}`;
  return it.text || it.label || '';
}

/* ---------- drawing (centered on 0,0; units = 100/in) ---------- */
export function drawSticker(ctx, it) {
  const P = PALETTES[it.pal] || PALETTES[DEFAULT_PALETTE];
  ctx.save();
  if (it.type === 'hero') drawHero(ctx, it);
  else if (it.type === 'stat') drawStat(ctx, it, P);
  else if (it.type === 'race') drawRace(ctx, it, P);
  else if (it.type === 'pill') drawPill(ctx, it, P);
  else if (it.type === 'oval') drawFlag(ctx, it);
  else if (it.type === 'dots') drawDots(ctx, it, P);
  else if (it.type === 'spark') drawFiller(ctx, it);
  ctx.restore();
}

/* ---------- bottle layout ---------- */
// Grouped order: milestones/activities (emoji circles), then stats, then races, then word blocks (clubs, badges, seals).
// Each group stays together, so races stack in one column and the word blocks sit side by side.
function interleave(list) {
  const rank = { dots: 0, stat: 1, spark: 1.5, race: 2, oval: 3, pill: 3 };
  return list.map((it, i) => [it, i]).sort((a, b) => (rank[a[0].type] ?? 4) - (rank[b[0].type] ?? 4) || a[1] - b[1]).map((x) => x[0]);
}

function pack(hero, rest, k) {
  const C = BOTTLE.circ, colW = C / 4, gap = 0.14;
  const offs = [0, 1, 2, 3].slice(0, k);   // left to right after the name plate: 0, +1, +2, then the column that wraps around to its left
  const cols = offs.map((o) => ({ x: o * colW, items: [], h: 0 }));
  cols[0].items.push(hero); cols[0].h = hero.h + gap;
  const total = rest.reduce((a, i) => a + i.h + gap, 0) + cols[0].h, target = total / k;
  let ci = 0;
  rest.forEach((it) => {
    while (ci < cols.length - 1 && cols[ci].h + (it.h + gap) / 2 > target + 1e-6) ci++;
    cols[ci].items.push(it); cols[ci].h += it.h + gap;
  });
  const maxH = Math.max(...cols.map((c) => c.h - gap));
  return { cols, maxH, colW, gap };
}

export const posKey = (it) => it.key || (it.type === 'hero' ? 'hero' : it.type === 'dots' ? 'dots' : it.id);
export function layoutBottle(items, pos, split, colors) {
  const H = BOTTLE.bandH, C = BOTTLE.circ;
  const hero = items.find((i) => i.type === 'hero');
  let rest = hero.custom ? items.filter((i) => i.type !== 'hero') : interleave(items.filter((i) => i.type !== 'hero'));
  const overflow = [];
  const area = rest.reduce((a, i) => a + i.w * i.h, 0) + hero.w * hero.h;
  const k = Math.min(4, Math.max(2, Math.ceil(area / (2.2 * (H - 0.4) * 0.62))));
  let res = pack(hero, rest, k), scale;
  const calc = () => Math.min(1, (H - 0.3) / res.maxH);
  scale = calc();
  while (scale < 0.6 && rest.length) {
    let j = rest.length - 1; while (j > 0 && rest[j].type === 'dots') j--;          // emoji circles are never the ones dropped
    overflow.unshift(rest.splice(j, 1)[0]); res = pack(hero, rest, k); scale = calc();
  }
  const placements = [];
  res.cols.forEach((col) => {
    const stack = (col.h - res.gap) * scale;
    let y = (H - stack) / 2;
    col.items.forEach((it) => {
      const r = hash(it.id + (it.value || it.text || it.place || it.name || ''));
      const h = it.h * scale;
      const jx = it.type === 'hero' ? 0 : (r() - 0.5) * 0.14;
      const rot = it.type === 'hero' ? 0 : (r() - 0.5) * 0.12;
      placements.push({ item: it, x: col.x + jx, y: y + h / 2, rot, scale });
      y += h + res.gap * scale;
    });
  });
  if (split) {   // preview only: each emoji circle becomes its own sticker so it can be moved alone (the gang sheet keeps them in rows)
    for (let i = placements.length - 1; i >= 0; i--) {
      const p = placements[i]; if (p.item.type !== 'dots') continue;
      const n = p.item.dots.length, step = DOT.w * p.scale;
      const parts = p.item.dots.map((d, j) => ({ ...p, item: { ...p.item, id: p.item.id + '.' + j, key: 'dot:' + d.icon + ':' + p.item.id + '.' + j, w: DOT.w, h: DOT.h + 0.04, dots: [{ ...d, color: (colors && colors['dot:' + d.icon + ':' + p.item.id + '.' + j]) || d.color }] }, x: p.x + (j - (n - 1) / 2) * step }));
      placements.splice(i, 1, ...parts);
    }
  }
  const hp = placements.find((p) => p.item.type === 'hero');
  const shift = hp ? 0.12 - (hp.x - (hp.item.w * hp.scale) / 2) : undefined;   // fixed before any hand-placement, so moving the name plate never shifts the rest
  if (pos) placements.forEach((p) => { const o = pos[posKey(p.item)]; if (o) { p.x = o.x; p.y = o.y; } });
  return { placements, overflow, scale, width: C, height: H, shift };
}

/* ---------- rendering ---------- */
/** Shift (in inches) that puts the wrap-around seam in the emptiest vertical strip, so a seam marker never cuts through a sticker. */
export function seamShift(layout) {
  const C = layout.width, N = 720, cover = new Array(N).fill(0);
  layout.placements.forEach((p) => {
    const half = (p.item.w * p.scale) / 2 + (p.item.h * p.scale) * Math.abs(Math.sin(p.rot)) / 2 + 0.06;
    for (let i = 0; i < N; i++) { const x = (i / N) * C; let d = Math.abs(x - ((p.x % C) + C) % C); d = Math.min(d, C - d); if (d <= half) cover[i]++; }
  });
  const min = Math.min(...cover); let best = { len: -1, mid: 0 };
  const start = cover.findIndex((v) => v > min);                     // begin the scan right after a covered cell so runs don't straddle index 0
  for (let k = 0, run = 0, from = 0; k <= N; k++) {
    const i = ((start < 0 ? 0 : start) + k) % N, ok = k < N && cover[i] === min;
    if (ok) { if (!run) from = k; run++; } else { if (run > best.len) best = { len: run, mid: (((start < 0 ? 0 : start) + from + run / 2) % N) }; run = 0; }
  }
  return -((best.mid / N) * C);   // moves the middle of the gap to x = 0
}

/** Shift that puts the left edge of the name plate at the left edge of the picture, so the loop breaks after the last full sticker. */
// Person emojis (runner, cyclist, ...) can take a skin tone: the modifier goes right after the base character.
const PEOPLE = new Set(['\u{1F3C3}', '\u{1F6B4}', '\u{1F9D8}', '\u{1F938}', '\u{1F3CB}', '\u{1F3CA}', '\u{1F6B6}', '\u{1F476}']);
export function tone(icon, skin) {
  if (!skin || !icon) return icon;
  const cp = [...icon]; return PEOPLE.has(cp[0]) ? cp[0] + skin + cp.slice(1).filter((c) => c !== '\uFE0F').join('') : icon;
}
export const SKINS = [['', 'Default'], ['\u{1F3FB}', 'Light'], ['\u{1F3FC}', 'Medium-light'], ['\u{1F3FD}', 'Medium'], ['\u{1F3FE}', 'Medium-dark'], ['\u{1F3FF}', 'Dark']];
export function heroShift(layout, margin = 0.12) {
  if (layout.shift !== undefined && margin === 0.12) return layout.shift;
  const h = layout.placements.find((p) => p.item.type === 'hero');
  if (!h) return seamShift(layout);
  return margin - (h.x - (h.item.w * h.scale) / 2);
}

export function renderBand(canvas, layout, ppi, { shiftHalf = false, shift: shiftIn = null, bg = null, wrap = true } = {}) {
  const C = layout.width, H = layout.height;
  canvas.width = Math.round(C * ppi); canvas.height = Math.round(H * ppi);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  const shift = shiftIn !== null ? shiftIn : shiftHalf ? C / 2 : 0;
  layout.placements.forEach((p) => {
    const half = (p.item.w * p.scale) / 2 + 0.1;
    let x = (((p.x + shift) % C) + C) % C;
    (wrap ? [0, -C, C] : [0]).forEach((d) => {
      const xx = x + d;
      if (xx + half < 0 || xx - half > C) return;
      ctx.save();
      ctx.translate(xx * ppi, p.y * ppi);
      ctx.rotate(p.rot);
      const s = (p.scale * ppi) / U;
      ctx.scale(s, s);
      drawSticker(ctx, p.item);
      ctx.restore();
    });
  });
}

/* ---------- gang sheet (admin) ---------- */
/** Font size the name pill settles on for a first name (shrinks to fit). */
export function nameSize(name) {
  const IN = "Inter,'Helvetica Neue',Arial,sans-serif", first = (name || '').trim().split(/\s+/)[0].toUpperCase();
  let ns = 21; while (ns > 9 && measure(`800 ${ns}px ${IN}`, first) + first.length * 1.2 > 64) ns -= 0.5; return ns;
}
/** MaxRects (best short side fit): pack items into a W x H box, or return null if they don't all fit. */
function maxRects(items, W, H, gap) {
  let free = [{ x: 0, y: 0, w: W + gap, h: H + gap }]; const out = [];
  for (const it of items) {
    const iw = it.w + gap, ih = it.h + gap; let best = null;
    free.forEach((f) => { if (iw <= f.w + 1e-9 && ih <= f.h + 1e-9) { const sc = Math.min(f.w - iw, f.h - ih), lg = Math.max(f.w - iw, f.h - ih); if (!best || sc < best.sc || (sc === best.sc && lg < best.lg)) best = { f, sc, lg }; } });
    if (!best) return null;
    const px = best.f.x, py = best.f.y; out.push({ it, x: px, y: py });
    const next = [];
    free.forEach((f) => {
      if (px >= f.x + f.w || px + iw <= f.x || py >= f.y + f.h || py + ih <= f.y) { next.push(f); return; }
      if (px > f.x) next.push({ x: f.x, y: f.y, w: px - f.x, h: f.h });
      if (px + iw < f.x + f.w) next.push({ x: px + iw, y: f.y, w: f.x + f.w - px - iw, h: f.h });
      if (py > f.y) next.push({ x: f.x, y: f.y, w: f.w, h: py - f.y });
      if (py + ih < f.y + f.h) next.push({ x: f.x, y: py + ih, w: f.w, h: f.y + f.h - py - ih });
    });
    free = next.filter((a, i) => !next.some((b, j) => j !== i && a.x >= b.x - 1e-9 && a.y >= b.y - 1e-9 && a.x + a.w <= b.x + b.w + 1e-9 && a.y + a.h <= b.y + b.h + 1e-9 && (i > j || a.w < b.w || a.h < b.h || a.x !== b.x || a.y !== b.y)));
  }
  return out;
}
/** One compact block per bottle (as tight as fits in the sheet height), blocks left to right across the sheet, wrapping to a new row only if the width runs out. */
export function packBottles(bottles, { sheetW = 22, sheetH = 6, gap = 0, bottleGap = 0.3, margin = 0.25 } = {}) {
  const boxes = [], usable = sheetW - margin * 2;
  const rank = (e) => (e.item.type === 'hero' ? 0 : e.item.type === 'spark' ? 2 : 1);
  const blocks = bottles.map((b) => {
    if (b._blk) return b._blk;   // each bottle's block is worked out once
    const all = b.entries.map((e) => ({ ...e, w: e.item.w * e.scale + 0.12, h: e.item.h * e.scale + 0.12 }));
    const orders = [(x, y) => rank(x) - rank(y) || y.h - x.h || y.w - x.w, (x, y) => rank(x) - rank(y) || y.w * y.h - x.w * x.h, (x, y) => rank(x) - rank(y) || y.w - x.w || y.h - x.h];
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);   // fixed seed: same orders give the same sheet
    for (let k = 0; k < 40; k++) { const key = new Map(all.map((e) => [e, rank(e) * 10 + rnd() * 6])); orders.push((x, y) => key.get(x) - key.get(y)); }
    const minW = Math.max(...all.map((e) => e.w));
    for (let H = sheetH - margin * 2; H < 40; H += 0.5) {
      let best = null;
      for (let W = minW; W <= usable + 1e-9 && !(best && W > best.W); W += 0.05) {
        for (const o of orders) { const r = maxRects([...all].sort(o), W, H, gap); if (r) { best = { W, H, r }; break; } }
        if (best) break;
      }
      if (best) { const w = Math.max(...best.r.map((q) => q.x + q.it.w)), h = Math.max(...best.r.map((q) => q.y + q.it.h)); return (b._blk = { placed: best.r, w, h }); }
    }
    return { placed: all.map((e, i) => ({ it: e, x: 0, y: i * 2 })), w: minW, h: all.length * 2 };
  });
  let x = 0, y0 = margin, bandH = 0;
  blocks.forEach((bl) => {
    if (x > 0 && x + bl.w > usable) { x = 0; y0 += bandH + bottleGap; bandH = 0; }
    bl.placed.forEach((q) => { q.it.x = margin + x + q.x; q.it.y = y0 + q.y; boxes.push(q.it); });
    x += bl.w + bottleGap; bandH = Math.max(bandH, bl.h);
  });
  return { boxes, sheetW, height: Math.max(sheetH, y0 + bandH + margin) };
}

// Fill the empty space on a sheet with extra decals (all five shapes, repeated) so they can be placed by hand.
export function addExtras(pack, { margin = 0.25, gap = 0.15 } = {}) {
  const used = Math.max(0, ...pack.boxes.map((b) => b.x + b.w)), x0 = used + 0.3, W = pack.sheetW - margin - x0, H = pack.height - margin * 2;
  if (W < 0.6 || H < 0.6) return 0;
  const mk = (i) => { const k = FILL_ORDER[i % FILL_ORDER.length], f = FILLERS[k], item = { id: 'extra-' + i, type: 'spark', shape: k, w: (f.w * FILLER_SCALE) / 100 + 0.06, h: (f.h * FILLER_SCALE) / 100 + 0.06 }; return { orderId: 'extra', scale: 1, item, w: item.w + 0.12, h: item.h + 0.12 }; };
  let list = [], placed = null;
  for (let i = 0; i < 300; i++) { const nl = [...list, mk(i)], r = maxRects(nl, W, H, gap); if (!r) break; list = nl; placed = r; }
  if (!placed) return 0;
  placed.forEach((q) => { q.it.x = x0 + q.x; q.it.y = margin + q.y; pack.boxes.push(q.it); });
  return list.length;
}

export function packGang(entries, { sheetW = 22, gap = 0.3, margin = 0.3 } = {}) {
  // entries: [{orderId, item, scale}]
  const boxes = entries
    .map((e) => ({ ...e, w: e.item.w * e.scale + 0.12, h: e.item.h * e.scale + 0.12 }))
    .sort((a, b) => b.h - a.h || b.w - a.w);
  const usable = sheetW - margin * 2;
  let x = 0, y = margin, rowH = 0;
  boxes.forEach((b) => {
    if (x + b.w > usable && x > 0) { x = 0; y += rowH + gap; rowH = 0; }
    b.x = margin + x; b.y = y; x += b.w + gap; rowH = Math.max(rowH, b.h);
  });
  const height = y + rowH + margin;
  return { boxes, sheetW, height };
}

export function renderGang(canvas, pack, ppi, { labels = false, bg = null } = {}) {
  canvas.width = Math.round(pack.sheetW * ppi); canvas.height = Math.round(pack.height * ppi);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  pack.boxes.forEach((b) => {
    ctx.save();
    ctx.translate((b.x + b.w / 2) * ppi, (b.y + b.h / 2) * ppi);
    const s = (b.scale * ppi) / U;
    ctx.scale(s, s);
    drawSticker(ctx, b.item);
    ctx.restore();
    if (labels) {
      ctx.save();
      ctx.font = `600 ${Math.max(9, ppi * 0.11)}px sans-serif`;
      ctx.fillStyle = '#d00'; ctx.textBaseline = 'top';
      ctx.fillText(b.orderId, b.x * ppi, b.y * ppi - ppi * 0.12);
      ctx.restore();
    }
  });
}
