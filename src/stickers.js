// Standardized sticker kit + auto layout. Shared by the customer mockup and the admin gang-sheet builder.
// Geometry is authored at 100 design-units per inch, then scaled to whatever ppi we render at.

// Sticker colour sets. Keys red/yellow/blue are just the three accent slots that stickers cycle through.
export const PALETTES = {
  signature: { label: 'Signature', red: '#E0246F', yellow: '#FFB300', blue: '#FF5A1F', black: '#241F1D', white: '#FFFFFF' },   // website family, turned up: hot raspberry, marigold, blaze orange
  jewel: { label: 'Jewel', red: '#9B1C5C', yellow: '#FFC20E', blue: '#1F5BD8', black: '#14121F', white: '#FFFFFF' },           // berry-maroon, mustard, sapphire
  afterdark: { label: 'After Dark', red: '#FF2E93', yellow: '#C6FF2E', blue: '#22D3EE', black: '#0B1026', white: '#FFFFFF' },     // neon pink, lime, cyan on dark navy
  classic: { label: 'Classic', red: '#E5382A', yellow: '#F7BF2A', blue: '#46B1E8', black: '#111111', white: '#FFFFFF' },        // the original sticker sheet
};
export const DEFAULT_PALETTE = 'signature';
let curInk = PALETTES.signature.black;
export const OVAL = { tilt: 0.17, a: 101, b: 38, da: 87, db: 35, dx: 3, dy: -1, textTilt: 0, runX: -68, runY: -18, runSize: 18, joyX: 64, joyY: 10, joySize: 40,
  stars: [{ x: 57, y: -24, len: 14, arm: 5, k: 1.5 }, { x: -52, y: 20, len: 17, arm: 8, k: 1.6 }], joySkew: -0.2 };
const HERO_SCALE = 0.515, HERO_PX = [465, 508];   // her name-block art: units per source pixel, source size
const lum = (hex) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const onCol = (hex, ink) => (lum(hex) < 0.2 ? '#FFFFFF' : ink);                       // readable text on an accent fill
const lift = (hex) => { if (lum(hex) >= 0.2) return hex; const n = parseInt(hex.slice(1), 16), m = (v) => Math.round(v + (255 - v) * 0.62); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => m(v).toString(16).padStart(2, '0')).join(''); };   // dark accent → light tint for use on black
const CYCLE = ['red', 'yellow', 'blue'];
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
    document.fonts.load(`800 40px Inter`), document.fonts.load(`700 40px Inter`),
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

/* ---------- one-colour line icons (24 x 24 grid) for the activity / milestone circles ---------- */
const cc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const LINE_ICONS = {
  '🏃': cc(16, 4, 1.8) + 'M13.5 8.5 10 12.5l3.5 3L12 21M10 12.5 6 14M13.5 8.5l3 3.5h3M13.5 15.5l4 1.5 1 3.5',
  '🚴': cc(6, 17, 3.6) + cc(18, 17, 3.6) + 'M6 17l4-7h6l2 7M10 10 8.5 7h-2M16 10l-1.2-3H17.5',
  '🧘': cc(12, 5, 2) + 'M12 8v5M5.5 11.5 12 13.5l6.5-2M4.5 18.5c3-4.5 12-4.5 15 0M4.5 18.5h15',
  '🤸': cc(12, 4, 1.8) + 'M12 7v6.5M4.5 8.5 12 8l7.5.5M12 13.5 7 21M12 13.5 17 21',
  '🏋': 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  '🏊': cc(16.5, 6, 1.8) + 'M5.5 12.5 11 9l4.5 2.5M3 17q2.2-2.2 4.5 0t4.5 0 4.5 0 4.5 0M3 21q2.2-2.2 4.5 0t4.5 0 4.5 0 4.5 0',
  '🥾': 'M2.5 20 9 8.5l4 6.5 2.5-3.5L21.5 20ZM9 8.5l1.8 2.8L12 10',
  '🚶': cc(13, 4, 1.8) + 'M13 8l-1 6 3 3.5V21M12 14l-3 3-1 4M13 9l-4 2.5M13 9l3 3.5',
  '💎': 'M6 4h12l3.5 5L12 20.5 2.5 9ZM2.5 9h19M9 4 7.5 9 12 20.5 16.5 9 15 4',
  '💍': cc(12, 15, 5.5) + 'M8.8 5.5 12 2.5l3.2 3L12 9Z',
  '📦': 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5ZM3 7.5l9 4.5 9-4.5M12 12v9',
  '💼': 'M3 8h18v12H3ZM9 8V5h6v3M3 13.5h18',
  '🐶': cc(6.5, 9, 1.7) + cc(10.5, 5.5, 1.7) + cc(15.5, 5.5, 1.7) + cc(19, 9, 1.7) + 'M7.5 17.5c0-3 2.2-5.5 4.5-5.5s4.5 2.5 4.5 5.5c0 2.5-2.2 2.5-4.5 1.3-2.3 1.2-4.5 1.2-4.5-1.3Z',
  '👶': cc(12, 12.5, 8) + 'M9.2 11.5v.2M14.8 11.5v.2M9 15.2q3 2.4 6 0M12 4.5q2.2-2.3 3.5.2',
  '🎓': 'M2 9.5 12 4.5l10 5-10 5ZM6 12v4.5c0 2.2 12 2.2 12 0V12M22 9.5v5.5',
  '🔑': cc(7.5, 15.5, 4) + 'M10.5 12.5 20 3M16 7l3 3M13.5 9.5l2 2',
};
function lineIcon(ctx, icon, cx, cy, size, color) {
  const key = icon && LINE_ICONS[[...icon][0]] ? [...icon][0] : null; if (!key) return;
  const k = size / 24; ctx.save(); ctx.translate(cx - 12 * k, cy - 12 * k); ctx.scale(k, k);
  ctx.strokeStyle = color; ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(new Path2D(LINE_ICONS[key])); ctx.restore();
}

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

export const stickerCount = (items) => items.filter((i) => i.type !== 'dots').length;
export function buildItems(state) {
  const items = [];
  items.push({ id: 'hero', type: 'hero', w: 2.4, h: 2.62, name: (state.name || 'Your Name').trim(), year: String(state.year || ''), headline: state.headline || ['MY YEAR', 'IN SPORT'] });
  let ci = 0;
  const stats = [...state.stats.filter((s) => s.on && String(s.value).trim() !== ''),
    ...(state.customStats || []).filter((s) => s.label.trim() && String(s.value).trim() !== '').map((s, i) => ({ ...s, key: 'c' + i, kind: 'stat' }))];
  stats.forEach((s) => {
    if (s.kind === 'seal') {
      items.push({ id: 'seal-' + s.key, type: 'seal', w: 0.95, h: 0.95, value: fmt(s.value), label: s.short || s.label, color: CYCLE[(ci++) % 3] });
    } else {
      items.push({ id: 'stat-' + s.key, type: 'stat', w: 2.0, h: 0.82, label: s.label.toUpperCase(), value: fmt(s.value), unit: s.unit || '', color: CYCLE[(ci++) % 3], variant: ci % 2 });
    }
  });
  (state.races || []).filter((r) => (r.place || '').trim()).forEach((r, i) => {
    items.push({ id: 'race-' + i, type: 'race', w: 1.55, h: 1.4, dist: r.dist, place: r.place.trim().toUpperCase(), color: CYCLE[(ci++) % 3] });
  });
  const pills = [
    ...(state.pills || []).filter((p) => p.on).map((p) => ({ t: p.text })),
    ...(state.customBadges || []).map((t) => ({ t: String(t).trim() })).filter((p) => p.t)];
  pills.forEach((pl, i) => {
    const jm = /^(\w+)\s+with\s+joy$/i.exec(pl.t.trim());
    if (jm && !pl.icon) { items.push({ id: 'pill-' + i, type: 'oval', w: 2.4, h: 1.1, verb: jm[1], text: pl.t, color: 'blue' }); return; }
    const up = pl.t.toUpperCase();
    const size = 26;
    const w = pl.iconOnly ? 0.85 : Math.min(2.4, Math.max(1.5, (measure(`italic 800 ${size}px ${FONT}`, up) + 54 + (pl.icon ? 34 : 0)) / U));
    items.push({ id: 'pill-' + i, type: 'pill', w, h: 0.52, text: up, icon: pl.icon || '', iconOnly: !!pl.iconOnly, color: CYCLE[(ci++) % 3], variant: i % 2 });
  });
  // activities + milestones: emoji-only circles, three to a row; they fill the gaps and don't count toward the sticker limit
  const dots = [...(state.activities || []), ...(state.milestones || [])].filter((p) => p.on && p.icon);
  const sk = state.skin || '';
  for (let i = 0; i < dots.length; i += 3) {
    const row = dots.slice(i, i + 3).map((d) => ({ icon: tone(d.icon, sk), color: CYCLE[(ci++) % 3] }));
    items.push({ id: 'dots-' + i, type: 'dots', w: row.length * 0.62 + (row.length - 1) * 0.12 + 0.1, h: 0.72, dots: row });
  }
  const pal = PALETTES[state.palette] ? state.palette : DEFAULT_PALETTE;
  items.forEach((i) => (i.pal = pal));
  return items;
}

/* ---------- drawing (centered on 0,0; units = 100/in) ---------- */
export function drawSticker(ctx, it) {
  const W = it.w * U, H = it.h * U;
  const P = PALETTES[it.pal] || PALETTES[DEFAULT_PALETTE]; curInk = P.black;
  const col = P[it.color] || P.yellow;
  ctx.save();
  if (it.type === 'hero') {
    if (HERO) {
      const S = HERO_SCALE, ox = -HERO_PX[0] * S / 2, oy = -HERO_PX[1] * S / 2, dw = HERO_PX[0] * S, dh = HERO_PX[1] * S;
      ctx.drawImage(tinted(HERO.halo, '#fff'), ox, oy, dw, dh);
      ctx.drawImage(tinted(HERO.rings, P.red), ox, oy, dw, dh);
      ctx.drawImage(tinted(HERO.fill, '#fff'), ox, oy, dw, dh);
      ctx.drawImage(tinted(HERO.plate, P.black), ox, oy, dw, dh);
      const IN = "Inter,'Helvetica Neue',Arial,sans-serif";
      // year goes where "MY" was; the first name goes in the pill (shrinks to fit, so any name works)
      if (it.year) text(ctx, it.year, ox + 236 * S, oy + 177 * S, { size: 33, weight: 800, color: P.black, family: IN, spacing: 1 });
      const first = (it.name || '').trim().split(/\s+/)[0].toUpperCase();
      let ns = 21; while (ns > 9 && measure(`800 ${ns}px ${IN}`, first) + first.length * 1.2 > 64) ns -= 0.5;
      text(ctx, first, ox + 236 * S, oy + 433 * S, { size: ns, weight: 800, color: P.black, family: IN, spacing: 1.2 });
    } else {
      rr(ctx, -100, -100, 200, 120, 16); plate(ctx, '#fff', 6);
      text(ctx, it.headline[0], 0, -66, { size: 34, weight: 800, color: P.black, spacing: 1 });
      text(ctx, it.headline[1], 0, -30, { size: 46, weight: 800, color: P.black, spacing: 1 });
      text(ctx, it.name, 0, 4, { size: 22, weight: 800, color: P.black });
      if (it.year) text(ctx, it.year, 0, 60, { size: 22, weight: 800, color: P.black, spacing: 2 });
    }
  } else if (it.type === 'oval') {
    // her "Run with Joy": tilted ellipse, accent rim thicker at lower-left, two thin sparkle stars, level text
    const OV = it.ov || OVAL, IN = "Inter,'Helvetica Neue',Arial,sans-serif";
    const star = (x, y, len, arm, k) => { ctx.beginPath(); ctx.moveTo(x, y - len); ctx.quadraticCurveTo(x + k, y - k, x + arm, y); ctx.quadraticCurveTo(x + k, y + k, x, y + len); ctx.quadraticCurveTo(x - k, y + k, x - arm, y); ctx.quadraticCurveTo(x - k, y - k, x, y - len); ctx.closePath(); };
    ctx.save(); ctx.rotate(OV.tilt);
    ctx.beginPath(); ctx.ellipse(0, 0, OV.a, OV.b, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 11; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = P.blue; ctx.fill();
    ctx.restore();
    ctx.save(); ctx.rotate(OV.tilt); ctx.beginPath(); ctx.ellipse(OV.dx, OV.dy, OV.da, OV.db, 0, 0, Math.PI * 2); ctx.fillStyle = P.black; ctx.fill(); ctx.restore();
    OV.stars.forEach((st) => { star(st.x, st.y, st.len, st.arm, st.k); ctx.fillStyle = P.blue; ctx.fill(); });   // on top of the black, no outline
    const verb = (it.verb || 'RUN').toUpperCase();
    ctx.save(); ctx.rotate(OV.textTilt);
    text(ctx, verb + ' WITH', OV.runX, OV.runY, { size: OV.runSize, weight: 700, color: '#fff', align: 'left', family: IN });
    ctx.translate(OV.joyX, OV.joyY); ctx.transform(0.9, 0, OV.joySkew, 1, 0, 0);   // upright Inter, skewed to her gentler slant
    text(ctx, 'JOY', 0, 0, { size: OV.joySize, weight: 700, color: '#fff', align: 'right', family: IN });
    ctx.restore();
  } else if (it.type === 'race') {
    const r = W / 2 - 8, top = -H / 2 + 6, bot = H / 2 - 6, cy = top + r;
    ctx.beginPath();
    ctx.moveTo(-r, bot); ctx.lineTo(-r, cy); ctx.arc(0, cy, r, Math.PI, 0); ctx.lineTo(r, bot); ctx.closePath();
    plate(ctx, col, 7);
    // black band
    ctx.save(); ctx.clip();
    ctx.fillStyle = P.black; ctx.fillRect(-r - 4, bot - 40, 2 * r + 8, 46);
    ctx.restore();
    const dSize = fitFont(800, 'normal', it.dist, 2 * r - 30, 70, 30);
    text(ctx, it.dist, 0, cy - 8, { size: dSize, weight: 800, color: onCol(col, P.black) });
    const pSize = fitFont(800, 'normal', it.place, 2 * r - 14, 27, 11);
    text(ctx, it.place, 0, bot - 19, { size: pSize, weight: 800, color: '#fff', spacing: 0.5 });
  } else if (it.type === 'stat') {
    const x = -W / 2 + 6, y = -H / 2 + 6, w = W - 12, h = H - 12, hh = 28;
    rr(ctx, x, y, w, h, 12); plate(ctx, null, 7);
    ctx.save(); rr(ctx, x, y, w, h, 12); ctx.clip();
    if (it.variant === 0) {
      ctx.fillStyle = col; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = P.black; ctx.fillRect(x, y + hh, w, h - hh);
    } else {
      ctx.fillStyle = P.black; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = col; ctx.fillRect(x, y + hh, w, h - hh);
    }
    ctx.restore();
    const hdrCol = it.variant === 0 ? onCol(col, P.black) : '#e9e9e9';
    const hSize = fitFont(700, 'normal', it.label, w - 24, 19, 10);
    text(ctx, it.label, 0, y + hh / 2 + 1, { size: hSize, weight: 700, color: hdrCol, spacing: 1 });
    const valCol = it.variant === 0 ? lift(col) : onCol(col, P.black);
    const bodyMid = y + hh + (h - hh) / 2 + 1;
    const vFull = it.unit ? it.value + ' ' + it.unit : it.value;
    let vs = 46;
    while (vs > 18 && measure(`italic 800 ${vs}px ${FONT}`, it.value) + (it.unit ? measure(`italic 800 ${vs * 0.55}px ${FONT}`, ' ' + it.unit) : 0) > w - 22) vs -= 1;
    const vw = measure(`italic 800 ${vs}px ${FONT}`, it.value);
    const uw = it.unit ? measure(`italic 800 ${vs * 0.55}px ${FONT}`, ' ' + it.unit) : 0;
    const startX = -(vw + uw) / 2;
    text(ctx, it.value, startX, bodyMid, { size: vs, weight: 800, style: 'italic', color: valCol, align: 'left' });
    if (it.unit) text(ctx, ' ' + it.unit, startX + vw, bodyMid + vs * 0.1, { size: vs * 0.55, weight: 800, style: 'italic', color: valCol, align: 'left' });
  } else if (it.type === 'seal') {
    const n = 16, ro = W / 2 - 7, ri = ro - 7;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (Math.PI * i) / n - Math.PI / 2, rad = i % 2 ? ri : ro;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); plate(ctx, col, 6);
    const vs = fitFont(800, 'normal', it.value, W - 36, 44, 18);
    text(ctx, it.value, 0, -4, { size: vs, weight: 800, color: onCol(col, P.black) });
    text(ctx, it.label.toUpperCase(), 0, 26, { size: 15, weight: 700, color: onCol(col, P.black), spacing: 1 });
  } else if (it.type === 'dots') {
    const R = 31, step = 74, x0 = -((it.dots.length - 1) * step) / 2;
    it.dots.forEach((d, i) => {
      const cx = x0 + i * step;
      ctx.beginPath(); ctx.arc(cx, 0, R, 0, Math.PI * 2); plate(ctx, '#ffffff', 6);
      lineIcon(ctx, d.icon, cx, 0, 38, P.black);
    });
  } else if (it.type === 'pill') {
    const x = -W / 2 + 6, y = -H / 2 + 6, w = W - 12, h = H - 12, ic = it.icon ? 17 : 0;
    const label = (t, c, st) => it.iconOnly ? 0 : text(ctx, t, ic, 1, { size: fitFont(800, 'italic', t, w - 40 - ic * 2, 26, 11), weight: 800, style: 'italic', color: c, spacing: 0.5 });
    const glyph = () => { if (!it.icon) return; ctx.save(); ctx.font = (it.iconOnly ? '34px' : '26px') + ' "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.icon, it.iconOnly ? 0 : x + 30, 3); ctx.restore(); };
    rr(ctx, x, y, w, h, h / 2);
    if (it.variant === 0) {
      plate(ctx, col, 7);
      label(it.text, onCol(col, P.black)); glyph();
    } else {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 14; ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.stroke();
      ctx.fillStyle = P.black; ctx.fill();
      label(it.text, '#fff'); glyph();
    }
  }
  ctx.restore();
}

/* ---------- bottle layout ---------- */
// Grouped order: milestones/activities (emoji circles), then stats, then races, then word blocks (clubs, badges, seals).
// Each group stays together, so races stack in one column and the word blocks sit side by side.
function interleave(list) {
  const rank = { dots: 0, stat: 1, race: 2, seal: 3, oval: 3, pill: 3 };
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

export function layoutBottle(items) {
  const H = BOTTLE.bandH, C = BOTTLE.circ;
  const hero = items.find((i) => i.type === 'hero');
  let rest = interleave(items.filter((i) => i.type !== 'hero'));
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
  return { placements, overflow, scale, width: C, height: H };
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
