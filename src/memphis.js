// "Year in Motion" sticker drawings (canvas). Ported 1:1 from the approved V27 gang sheet.
// Everything is authored in design px at 100 px = 1 inch, centred on (0,0) by the caller's translate.
import { HERO_PATHS, ICONS } from './memphis_data.js';

export const K = '#111111', SH = '#2a0a4a';
export const PINK = '#FF2E93', CYAN = '#00F0FF', LIME = '#D8FF3A', PURPLE = '#A855F7', VIOLET = '#B57BFF', YELLOW = '#FFE600';
export const INTER = "Inter,'Helvetica Neue',Arial,sans-serif";
export const BARLOW = `'Barlow Condensed','Arial Narrow',sans-serif`;
const rad = (d) => (d * Math.PI) / 180;

/* ---------- helpers ---------- */
let _m;
function measure(font, str, ls = 0) {
  if (!_m) _m = document.createElement('canvas').getContext('2d');
  _m.font = font; if ('letterSpacing' in _m) _m.letterSpacing = ls + 'px';
  const w = _m.measureText(str).width; if ('letterSpacing' in _m) _m.letterSpacing = '0px'; return w;
}
const skew = (ctx, deg) => ctx.transform(1, 0, Math.tan(rad(deg)), 1, 0, 0);
function skewAbout(ctx, deg, ox, oy) { ctx.translate(ox, oy); skew(ctx, deg); ctx.translate(-ox, -oy); }
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// Text with its vertical centre at y (like SVG dominant-baseline: central). `mid` = baseline offset in em.
function txt(ctx, s, x, y, { size, weight = 800, family = INTER, color = K, align = 'left', ls = 0, italic = false, mid = 0.3635 }) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = ls + 'px';
  ctx.fillText(s, x, y + mid * size);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
function rpoly(pts, r) {   // polygon with rounded corners, as an SVG path string
  const n = pts.length; let out = '';
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const toward = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), k = Math.min(r, L / 2) / L; return [a[0] + dx * k, a[1] + dy * k]; };
    const a = toward(p1, p0), b = toward(p1, p2);
    out += `${i ? 'L' : 'M'}${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${p1[0].toFixed(1)} ${p1[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)} `;
  }
  return out + 'Z';
}
const fillStroke = (ctx, path, fill, sw = 4.5) => { ctx.fillStyle = fill; ctx.fill(path); ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.strokeStyle = K; ctx.stroke(path); };

/* ---------- name block: the "Year in Motion" hourglass ---------- */
const BOTTOM = new Path2D(HERO_PATHS.bottom), TOP = new Path2D(HERO_PATHS.top), NUM = new Path2D(HERO_PATHS.num);
const LETTERS = [   // [char, left, top, size] in plate space (CSS line-height 1)
  ['Y', 212.5, 293, 35.8], ['E', 240.7, 293, 35.8], ['A', 263.8, 293, 35.8], ['R', 292.7, 293, 35.8], ['I', 221, 338, 35.8], ['N', 233, 338, 35.8],
  ['M', 181.7, 415.8, 61.4], ['O', 211, 377, 61.4], ['T', 245, 383, 61.4], ['I', 273.9, 355.7, 61.4], ['O', 286.7, 349.3, 61.4], ['N', 317, 321, 61.4]];
const HS = 0.66, HSKEW = -5, HTAN = Math.tan(rad(HSKEW));
// centre of the skewed, scaled plate (bbox x 33.75..446.25, y 18..550 in plate space)
const HCX = HS * ((33.75 + HTAN * 550 + 446.25 + HTAN * 18) / 2), HCY = HS * 284;
export const HERO_SIZE = { w: 3.05, h: 3.52 };
export function drawHero(ctx, it) {
  ctx.save();
  ctx.translate(-HCX, -HCY); ctx.scale(HS, HS); ctx.transform(1, 0, HTAN, 1, 0, 0);
  ctx.lineJoin = 'round';
  // bottom bowl (cyan)
  ctx.lineWidth = 7.5; ctx.fillStyle = CYAN; ctx.fill(BOTTOM); ctx.strokeStyle = K; ctx.stroke(BOTTOM);
  // top bowl (pink) with the 2026 cut out of it
  ctx.save();
  const cut = new Path2D(); cut.rect(0, 0, 600, 600); cut.addPath(NUM);
  ctx.clip(cut, 'evenodd');
  ctx.fillStyle = PINK; ctx.fill(TOP); ctx.lineWidth = 7.5; ctx.stroke(TOP);
  ctx.restore();
  ctx.lineWidth = 3.4; ctx.strokeStyle = K; ctx.stroke(NUM);   // clear 2026, outline only
  // name plate
  rrect(ctx, 43.5, 209.8, 393, 71.7, 35.8); ctx.fillStyle = LIME; ctx.fill(); ctx.lineWidth = 7.5; ctx.stroke();
  const name = (it.name || 'Your Name').trim().toUpperCase();
  let ns = 26; while (ns > 13 && measure(`800 ${ns}px ${INTER}`, name, 0.8) > 335) ns -= 0.5;
  txt(ctx, name, 240, 246, { size: ns, weight: 800, align: 'center', ls: 0.8 });
  // YEAR IN MOTION
  LETTERS.forEach(([c, x, y, s]) => txt(ctx, c, x, y + s * 0.5, { size: s, weight: 800, mid: 0.3635 }));
  ctx.restore();
}

/* ---------- stats ---------- */
export const STAT_SIZE = { w: 2.0, h: 0.84 };
export function drawStat(ctx, it, P) {
  const col = P[it.color] || LIME, lab = it.label, val = it.value, unit = it.unit ? ' ' + it.unit : '';
  ctx.save(); ctx.translate(-110, -42);
  ctx.save(); skewAbout(ctx, -22, 110, 54);
  rrect(ctx, 28, 2, 146, 34, 10); ctx.fillStyle = K; ctx.fill();
  rrect(ctx, 24.25, 28.25, 171.5, 53.5, 11); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 4.5; ctx.lineJoin = 'round'; ctx.strokeStyle = K; ctx.stroke();
  ctx.restore();
  const lsz = Math.min(13.5, 122 / (lab.length * 0.75));
  ctx.save(); ctx.translate(52.1, 17); skew(ctx, -10); txt(ctx, lab, 0, 0, { size: lsz, weight: 800, color: '#fff', ls: 1 }); ctx.restore();
  let S = 34; while (S > 14 && val.length * 0.62 * S + unit.length * 0.5 * S * 0.53 > 150) S -= 1;
  const vw = measure(`900 ${S}px ${INTER}`, val), uw = unit ? measure(`900 ${S * 0.53}px ${INTER}`, unit) : 0;
  ctx.save(); ctx.translate(110.4, 53); skew(ctx, -10);
  txt(ctx, val, -(vw + uw) / 2, 0, { size: S, weight: 900 });
  if (unit) txt(ctx, unit, -(vw + uw) / 2 + vw, 0, { size: S * 0.53, weight: 900 });
  ctx.restore();
  ctx.restore();
}

/* ---------- race arch (also used for custom "seal" stats) ---------- */
export const RACE_SIZE = { w: 1.0, h: 0.9 };
const ARCH = new Path2D('M6 108 L6 62 A58 58 0 0 1 122 62 L122 108 Z');
export function drawRace(ctx, it, P) {
  const col = P[it.color] || LIME;
  ctx.save(); ctx.scale(0.8, 0.8); ctx.translate(-62, -56);
  ctx.fillStyle = col; ctx.fill(ARCH);
  ctx.save(); ctx.clip(ARCH); ctx.fillStyle = K; ctx.fillRect(0, 70, 124, 112); ctx.restore();
  ctx.lineWidth = 4.5; ctx.lineJoin = 'round'; ctx.strokeStyle = K; ctx.stroke(ARCH);
  const dist = String(it.dist), place = it.place;
  let ds = 44; while (ds > 18 && measure(`800 ${ds}px ${BARLOW}`, dist) > 96) ds -= 1;
  txt(ctx, dist, 62, 46, { size: ds, weight: 800, family: BARLOW, align: 'center', mid: 0.4 });
  const fs = Math.min(21, 112 / (place.length * 0.47));
  txt(ctx, place, 64, 91, { size: fs, weight: 800, family: BARLOW, color: '#fff', align: 'center', ls: 0.5, mid: 0.4 });
  ctx.restore();
}

/* ---------- word pills: slanted bars with slash stripes, or the black-inset one ---------- */
export const PILL_H = 0.46;
const PILL_STYLE = { 'FLYING IRISH': 'a2', 'SOCIAL BUTTERFLY': 'a2', "GILBERT'S GAZELLES": 'a2', 'SHOW UP DAILY': 'a1', 'POWERED BY KUDOS': 'a0', 'MILES OVER EXCUSES': 'b' };
const PILL_CYCLE = ['a2', 'b', 'a1', 'a0'];
export const pillStyle = (text, n) => PILL_STYLE[text] || PILL_CYCLE[n % 4];
export const pillBig = (text) => text === "GILBERT'S GAZELLES" || text === 'SOCIAL BUTTERFLY' || text.length > 15;
export const pillWidth = (text) => ((pillBig(text) ? 214 : 164) + 36) / 100;
export function drawPill(ctx, it, P) {
  const col = P[it.color] || LIME, text = it.text, st = it.style, bw = pillBig(text) ? 214 : 164, L = 26, pw = bw + 36, ox = L + bw / 2, oy = 19;
  ctx.save(); ctx.translate(-pw / 2, -23);
  let tx0, tx1, tcol, fs;
  ctx.save(); skewAbout(ctx, -22, ox, oy);
  rrect(ctx, L + 2.25, 2.25, bw - 4, 35.5, 9); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 4.5; ctx.lineJoin = 'round'; ctx.strokeStyle = K; ctx.stroke();
  if (st === 'b') {
    rrect(ctx, L + 9, 8, bw - 18, 24, 6); ctx.fillStyle = K; ctx.fill();
    tx0 = L + 9; tx1 = L + bw - 9; tcol = '#fff'; fs = Math.min(21, (bw - 30) / (text.length * 0.47));
  } else {
    const sl = { a2: [bw - 30, bw - 17], a1: [bw - 18], a0: [] }[st] || [];
    ctx.lineWidth = 3.5; sl.forEach((q) => { ctx.beginPath(); ctx.moveTo(L + q, 2); ctx.lineTo(L + q, 38); ctx.stroke(); });
    tx0 = L + 6; tx1 = L + (sl.length ? sl[0] - 5 : bw - 6); tcol = K;
    fs = pillBig(text) ? Math.min(22, (tx1 - tx0 - 10) / (text.length * 0.47)) : Math.min(24, (tx1 - tx0 - 8) / (text.length * 0.47));
  }
  txt(ctx, text, (tx0 + tx1) / 2, 20, { size: fs, weight: 800, family: BARLOW, color: tcol, align: 'center', ls: 0.4, mid: 0.4 });
  ctx.restore(); ctx.restore();
}

/* ---------- "Run with Joy" flag ---------- */
export const FLAG_SIZE = { w: 1.52, h: 1.16 };
const FA = [100, 62], FB = [418, 30], FC = [185, 305];
const FLAG = new Path2D(rpoly([FA, FB, FC], 24));
export function drawFlag(ctx, it) {
  const s = 0.34, verb = (it.verb || 'RUN').toUpperCase();
  ctx.save(); ctx.translate(-224 * s, -170 * s); ctx.scale(s, s);
  ctx.save(); if (it.flip) { ctx.translate(0, 340); ctx.scale(1, -1); }
  ctx.lineCap = 'round';
  [[68, 160, 158], [40, 150, 205], [80, 150, 248]].forEach(([a, b, y]) => {
    ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(b, y); ctx.strokeStyle = K; ctx.lineWidth = 42; ctx.stroke();
    ctx.strokeStyle = LIME; ctx.lineWidth = 24; ctx.stroke();
  });
  ctx.lineJoin = 'round'; ctx.fillStyle = CYAN; ctx.fill(FLAG); ctx.strokeStyle = K; ctx.lineWidth = 9; ctx.stroke(FLAG);
  ctx.restore();
  const l1 = verb + ' WITH', f1 = Math.min(46, 200 / (l1.length * 0.5));
  [[238, 98, l1, f1], [226, 166, 'JOY', 94]].forEach(([cx, cy, t, f]) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rad(it.flip ? 6.5 : -6.5));
    txt(ctx, t, 0, 0, { size: f, weight: 800, family: BARLOW, italic: true, align: 'center', mid: 0.4 }); ctx.restore();
  });
  ctx.restore();
}

/* ---------- icon circles (traced from the approved icon set) ---------- */
export const DOT = { w: 0.64, h: 0.62, step: 64 };
export const ICON_KEY = { '🏃': 'run', '🚴': 'bike', '🧘': 'yoga', '🤸': 'pilates', '🏋': 'gym', '🏊': 'swim', '🥾': 'hike', '🚶': 'walk', '💎': 'engaged', '💍': 'married', '📦': 'moved', '💼': 'laptop', '🐶': 'dog', '👶': 'baby', '🎓': 'grad', '🔑': 'key', '⭐': 'star', '🚩': 'flag', '🏆': 'trophy', '💞': 'hearts' };
export const iconKey = (icon) => (icon ? ICON_KEY[[...icon][0]] || null : null);
const ICON_PATHS = {};
export function drawDots(ctx, it, P) {
  const R = 26, x0 = -((it.dots.length - 1) * DOT.step) / 2;
  it.dots.forEach((d, i) => {
    const cx = x0 + i * DOT.step, key = iconKey(d.icon); ctx.save(); ctx.translate(cx, 0);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fillStyle = P[d.color] || LIME; ctx.fill(); ctx.lineWidth = 4.5; ctx.strokeStyle = K; ctx.stroke();
    if (key && ICONS[key]) {
      const v = ICONS[key], [bx, by, bw, bh] = v.bb, s = (key === 'run' || key === 'bike' ? 33 : 31) / Math.max(bw, bh);
      ctx.translate(-(bx + bw / 2) * s, -(by + bh / 2) * s); ctx.scale(s, s);
      ctx.fillStyle = K; ctx.fill(ICON_PATHS[key] || (ICON_PATHS[key] = new Path2D(v.d)));
    }
    ctx.restore();
  });
}

/* ---------- Memphis fillers: all printed at one size ---------- */
export const FILLER_SCALE = 0.55;
const zigPath = (n, amp = 12, step = 16) => { let d = 'M'; for (let i = 0; i <= n; i++) d += `${i ? ' L' : ''}${i * step} ${i % 2 ? amp : 0}`; return new Path2D(d); };
const ZIG = zigPath(6), CAP_A = new Path2D('M0 0 L90 20'), CAP_B = new Path2D('M0 20 L90 0');
const TRI0 = new Path2D(rpoly([[2, 50], [50, 2], [88, 58]], 8)), TRI1 = new Path2D(rpoly([[2, 2], [70, 20], [20, 60]], 8));
const TRIS = new Path2D(rpoly([[58, 60], [148, 16], [135, 104]], 9));
const zig = (col) => (ctx) => {
  ctx.lineJoin = 'miter'; ctx.save(); ctx.translate(4, 4); ctx.strokeStyle = SH; ctx.lineWidth = 12; ctx.stroke(ZIG); ctx.restore();
  ctx.strokeStyle = K; ctx.lineWidth = 12; ctx.stroke(ZIG); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.stroke(ZIG);
};
const circ = (r, col) => (ctx) => { ctx.beginPath(); ctx.arc(r + 2, r + 2, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 4.5; ctx.strokeStyle = K; ctx.stroke(); };
const cap = (col, flip) => (ctx) => {
  const p = flip ? CAP_B : CAP_A; ctx.save(); ctx.translate(14, 14); ctx.lineCap = 'round';
  ctx.strokeStyle = K; ctx.lineWidth = 30; ctx.stroke(p); ctx.strokeStyle = col; ctx.lineWidth = 22; ctx.stroke(p); ctx.restore();
};
const tri = (col, k) => (ctx) => { ctx.save(); ctx.translate(4, 4); fillStroke(ctx, k ? TRI1 : TRI0, col); ctx.restore(); };
const tristripe = (ctx) => {
  ctx.save(); ctx.beginPath(); ctx.arc(46, 46, 45, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = K; ctx.lineWidth = 7;
  for (let k = 0; k < 200; k += 15) { ctx.beginPath(); ctx.moveTo(k - 14, -8); ctx.lineTo(k + 50, 96); ctx.stroke(); }
  ctx.restore(); fillStroke(ctx, TRIS, LIME);
};
// order: the striped circle + triangle first, so it is on every bottle
export const FILLERS = [
  { w: 158, h: 114, draw: tristripe }, { w: 96, h: 18, draw: zig(LIME) }, { w: 44, h: 44, draw: circ(20, PURPLE) }, { w: 118, h: 48, draw: cap(CYAN, false) },
  { w: 96, h: 68, draw: tri(LIME, 0) }, { w: 96, h: 18, draw: zig(PINK) }, { w: 32, h: 32, draw: circ(14, YELLOW) }, { w: 118, h: 48, draw: cap(PINK, true) }, { w: 96, h: 68, draw: tri(VIOLET, 1) }];
export function drawFiller(ctx, it) {
  const f = FILLERS[it.shape % FILLERS.length];
  ctx.save(); ctx.scale(FILLER_SCALE, FILLER_SCALE); ctx.translate(-f.w / 2, -f.h / 2); f.draw(ctx); ctx.restore();
}
