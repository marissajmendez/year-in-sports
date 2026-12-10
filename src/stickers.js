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

/* ---------- one-colour line icons for the activity / milestone circles: Phosphor Icons (MIT), "regular" weight, 256 x 256 grid ---------- */
const LINE_ICONS = {
  '🏃': 'M231.16,166.63l-28.63-14.31A47.74,47.74,0,0,1,176,109.39V80a8,8,0,0,0-8-8,48.05,48.05,0,0,1-48-48,8,8,0,0,0-12.83-6.37L30.13,76l-.2.16a16,16,0,0,0-1.24,23.75L142.4,213.66a8,8,0,0,0,5.66,2.34H224a16,16,0,0,0,16-16V180.94A15.92,15.92,0,0,0,231.16,166.63ZM224,200H151.37L40,88.63l12.87-9.76,38.79,38.79A8,8,0,0,0,103,106.34L65.74,69.11l40-30.31A64.15,64.15,0,0,0,160,87.5v21.89a63.65,63.65,0,0,0,35.38,57.24L224,180.94ZM70.8,184H32a8,8,0,0,1,0-16H70.8a8,8,0,1,1,0,16Zm40,24a8,8,0,0,1-8,8H48a8,8,0,0,1,0-16h54.8A8,8,0,0,1,110.8,208Z',
  '🚴': 'M208,112a47.81,47.81,0,0,0-16.93,3.09L165.93,72H192a8,8,0,0,1,8,8,8,8,0,0,0,16,0,24,24,0,0,0-24-24H152a8,8,0,0,0-6.91,12l11.65,20H99.26L82.91,60A8,8,0,0,0,76,56H48a8,8,0,0,0,0,16H71.41L85.12,95.51,69.41,117.06a48.13,48.13,0,1,0,12.92,9.44l11.59-15.9L125.09,164A8,8,0,1,0,138.91,156l-30.32-52h57.48l11.19,19.17A48,48,0,1,0,208,112ZM80,160a32,32,0,1,1-20.21-29.74l-18.25,25a8,8,0,1,0,12.92,9.42l18.25-25A31.88,31.88,0,0,1,80,160Zm128,32a32,32,0,0,1-22.51-54.72L201.09,164A8,8,0,1,0,214.91,156L199.3,129.21A32,32,0,1,1,208,192Z',
  '🧘': 'M245.83,121.63a15.53,15.53,0,0,0-9.52-7.33,73.51,73.51,0,0,0-22.17-2.22c4-19.85,1-35.55-2.06-44.86a16.15,16.15,0,0,0-18.79-10.88,85.53,85.53,0,0,0-28.55,12.12,94.58,94.58,0,0,0-27.11-33.25,16.05,16.05,0,0,0-19.26,0A94.48,94.48,0,0,0,91.26,68.46,85.53,85.53,0,0,0,62.71,56.34,16.15,16.15,0,0,0,43.92,67.22c-3,9.31-6,25-2.06,44.86a73.51,73.51,0,0,0-22.17,2.22,15.53,15.53,0,0,0-9.52,7.33,16,16,0,0,0-1.6,12.27c3.39,12.57,13.8,36.48,45.33,55.32S113.13,208,128.05,208s42.67,0,74-18.78c31.53-18.84,41.94-42.75,45.33-55.32A16,16,0,0,0,245.83,121.63ZM59.14,72.14a.2.2,0,0,1,.23-.15A70.43,70.43,0,0,1,85.18,83.66,118.65,118.65,0,0,0,80,119.17c0,18.74,3.77,34,9.11,46.28A123.59,123.59,0,0,1,69.57,140C51.55,108.62,55.3,84,59.14,72.14Zm3,103.35C35.47,159.57,26.82,140.05,24,129.7a59.82,59.82,0,0,1,22.5-1.17,129.08,129.08,0,0,0,9.15,19.41,142.28,142.28,0,0,0,34,39.56A114.92,114.92,0,0,1,62.1,175.49ZM128,190.4c-9.33-6.94-32-28.23-32-71.23C96,76.7,118.38,55.24,128,48c9.62,7.26,32,28.72,32,71.19C160,162.17,137.33,183.46,128,190.4ZM170.82,83.66A70.43,70.43,0,0,1,196.63,72a.2.2,0,0,1,.23.15C200.7,84,204.45,108.62,186.43,140a123.32,123.32,0,0,1-19.54,25.48c5.34-12.26,9.11-27.54,9.11-46.28A118.65,118.65,0,0,0,170.82,83.66ZM232,129.72c-2.77,10.25-11.4,29.81-38.09,45.77a114.92,114.92,0,0,1-27.55,12,142.28,142.28,0,0,0,34-39.56,129.08,129.08,0,0,0,9.15-19.41A59.69,59.69,0,0,1,232,129.71Z',
  '🤸': 'M128,80A32,32,0,1,0,96,48,32,32,0,0,0,128,80Zm0-48a16,16,0,1,1-16,16A16,16,0,0,1,128,32Zm96,72a8,8,0,0,1-8,8H136v26.72l51.15,21.93A8,8,0,0,1,192,168v48a8,8,0,0,1-16,0V173.28l-46.45-19.91L53.35,222a8,8,0,1,1-10.7-11.9L120,140.44V112H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,104Z',
  '🏋': 'M248,120h-8V88a16,16,0,0,0-16-16H208V64a16,16,0,0,0-16-16H168a16,16,0,0,0-16,16v56H104V64A16,16,0,0,0,88,48H64A16,16,0,0,0,48,64v8H32A16,16,0,0,0,16,88v32H8a8,8,0,0,0,0,16h8v32a16,16,0,0,0,16,16H48v8a16,16,0,0,0,16,16H88a16,16,0,0,0,16-16V136h48v56a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16v-8h16a16,16,0,0,0,16-16V136h8a8,8,0,0,0,0-16ZM32,168V88H48v80Zm56,24H64V64H88V192Zm104,0H168V64h24V175.82c0,.06,0,.12,0,.18s0,.12,0,.18V192Zm32-24H208V88h16Z',
  '🏊': 'M176,104a32,32,0,1,0-32-32A32,32,0,0,0,176,104Zm0-48a16,16,0,1,1-16,16A16,16,0,0,1,176,56Zm46.16,129.24a8,8,0,0,1-1,11.26c-17.36,14.39-32.86,19.5-47,19.5-18.58,0-34.82-8.82-49.93-17-25.35-13.76-47.24-25.65-79.07.74a8,8,0,1,1-10.22-12.31c40.17-33.29,70.32-16.93,96.93-2.49,25.35,13.77,47.24,25.65,79.07-.74A8,8,0,0,1,222.16,185.24ZM34.89,147.42a8,8,0,1,0,10.22,12.31c31.83-26.38,53.72-14.5,79.07-.74,15.11,8.2,31.35,17,49.93,17,14.14,0,29.64-5.11,47-19.5a8,8,0,1,0-10.22-12.31,75.79,75.79,0,0,1-19.28,12.06l-53.84-53.82A103.34,103.34,0,0,0,64.24,72H40a8,8,0,0,0,0,16H64.24a87.66,87.66,0,0,1,41.88,10.56L76.49,128.17C63.82,129.35,50.07,134.84,34.89,147.42Zm91.57-33.67,46.13,46.12c-14-.43-26.88-7.39-40.77-14.93-10.75-5.84-22.09-12-34.42-15.05l22.26-22.26A87.14,87.14,0,0,1,126.46,113.75Z',
  '🥾': 'M192,112H160V56a16,16,0,0,0-16-16H32a8,8,0,0,0-7.47,10.86c11.06,28.84,8.76,83.71-.22,114.93A8.25,8.25,0,0,0,24,168v32a16,16,0,0,0,16,16H66.11a16,16,0,0,0,7.16-1.69L85.89,208h16.22l12.62,6.31a16,16,0,0,0,7.16,1.69h28.22a16,16,0,0,0,7.16-1.69L169.89,208h16.22l12.62,6.31a16,16,0,0,0,7.16,1.69H232a16,16,0,0,0,16-16V168A56.06,56.06,0,0,0,192,112ZM42.86,56H144V80H112a8,8,0,0,0,0,16h32v16H112a8,8,0,0,0,0,16h80a40.07,40.07,0,0,1,39.2,32H42.25C49,129.16,50.41,85.83,42.86,56ZM232,200H205.89l-12.62-6.31a16,16,0,0,0-7.16-1.69H169.89a16,16,0,0,0-7.16,1.69L150.11,200H121.89l-12.62-6.31a16,16,0,0,0-7.16-1.69H85.89a16,16,0,0,0-7.16,1.69L66.11,200H40V176H232Z',
  '🚶': 'M228.65,129.11l-60.73-20.24a24,24,0,0,1-14.32-13L130.39,41.6s0-.07,0-.1A16,16,0,0,0,110.25,33L34.53,60.49A16.05,16.05,0,0,0,24,75.53V192a16,16,0,0,0,16,16H240a16,16,0,0,0,16-16V167.06A40,40,0,0,0,228.65,129.11ZM115.72,48l7.11,16.63-21.56,7.85A8,8,0,0,0,104,88a7.91,7.91,0,0,0,2.73-.49l22.4-8.14,4.74,11.07-16.6,6A8,8,0,0,0,120,112a7.91,7.91,0,0,0,2.73-.49l17.6-6.4a40.24,40.24,0,0,0,7.68,10l-14.74,5.36A8,8,0,0,0,136,136a8.14,8.14,0,0,0,2.73-.48l28-10.18,56.87,18.95A24,24,0,0,1,238.93,160H40V75.53ZM40,192h0V176H240v16Z',
  '💎': 'S:M88 28H168L196 64L128 112L60 64ZM60 64H196M128 112A56 56 0 1 1 127.9 112Z',
  '💍': 'M178,40c-20.65,0-38.73,8.88-50,23.89C116.73,48.88,98.65,40,78,40a62.07,62.07,0,0,0-62,62c0,70,103.79,126.66,108.21,129a8,8,0,0,0,7.58,0C136.21,228.66,240,172,240,102A62.07,62.07,0,0,0,178,40ZM128,214.8C109.74,204.16,32,155.69,32,102A46.06,46.06,0,0,1,78,56c19.45,0,35.78,10.36,42.6,27a8,8,0,0,0,14.8,0c6.82-16.67,23.15-27,42.6-27a46.06,46.06,0,0,1,46,46C224,155.61,146.24,204.15,128,214.8Z',
  '📦': 'M223.68,66.15,135.68,18a15.88,15.88,0,0,0-15.36,0l-88,48.17a16,16,0,0,0-8.32,14v95.64a16,16,0,0,0,8.32,14l88,48.17a15.88,15.88,0,0,0,15.36,0l88-48.17a16,16,0,0,0,8.32-14V80.18A16,16,0,0,0,223.68,66.15ZM128,32l80.34,44-29.77,16.3-80.35-44ZM128,120,47.66,76l33.9-18.56,80.34,44ZM40,90l80,43.78v85.79L40,175.82Zm176,85.78h0l-80,43.79V133.82l32-17.51V152a8,8,0,0,0,16,0V107.55L216,90v85.77Z',
  '💼': 'M216,56H176V48a24,24,0,0,0-24-24H104A24,24,0,0,0,80,48v8H40A16,16,0,0,0,24,72V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V72A16,16,0,0,0,216,56ZM96,48a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96ZM216,72v41.61A184,184,0,0,1,128,136a184.07,184.07,0,0,1-88-22.38V72Zm0,128H40V131.64A200.19,200.19,0,0,0,128,152a200.25,200.25,0,0,0,88-20.37V200ZM104,112a8,8,0,0,1,8-8h32a8,8,0,0,1,0,16H112A8,8,0,0,1,104,112Z',
  '🐶': 'M239.71,125l-16.42-88a16,16,0,0,0-19.61-12.58l-.31.09L150.85,40h-45.7L52.63,24.56l-.31-.09A16,16,0,0,0,32.71,37.05L16.29,125a15.77,15.77,0,0,0,9.12,17.52A16.26,16.26,0,0,0,32.12,144,15.48,15.48,0,0,0,40,141.84V184a40,40,0,0,0,40,40h96a40,40,0,0,0,40-40V141.85a15.5,15.5,0,0,0,7.87,2.16,16.31,16.31,0,0,0,6.72-1.47A15.77,15.77,0,0,0,239.71,125ZM32,128h0L48.43,40,90.5,52.37Zm144,80H136V195.31l13.66-13.65a8,8,0,0,0-11.32-11.32L128,180.69l-10.34-10.35a8,8,0,0,0-11.32,11.32L120,195.31V208H80a24,24,0,0,1-24-24V123.11L107.92,56h40.15L200,123.11V184A24,24,0,0,1,176,208Zm48-80L165.5,52.37,207.57,40,224,128ZM104,140a12,12,0,1,1-12-12A12,12,0,0,1,104,140Zm72,0a12,12,0,1,1-12-12A12,12,0,0,1,176,140Z',
  '👶': 'M92,140a12,12,0,1,1,12-12A12,12,0,0,1,92,140Zm72-24a12,12,0,1,0,12,12A12,12,0,0,0,164,116Zm-12.27,45.23a45,45,0,0,1-47.46,0,8,8,0,0,0-8.54,13.54,61,61,0,0,0,64.54,0,8,8,0,0,0-8.54-13.54ZM232,128A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88.11,88.11,0,0,0-84.09-87.91C120.32,56.38,120,71.88,120,72a8,8,0,0,0,16,0,8,8,0,0,1,16,0,24,24,0,0,1-48,0c0-.73.13-14.3,8.46-30.63A88,88,0,1,0,216,128Z',
  '🎓': 'M251.76,88.94l-120-64a8,8,0,0,0-7.52,0l-120,64a8,8,0,0,0,0,14.12L32,117.87v48.42a15.91,15.91,0,0,0,4.06,10.65C49.16,191.53,78.51,216,128,216a130,130,0,0,0,48-8.76V240a8,8,0,0,0,16,0V199.51a115.63,115.63,0,0,0,27.94-22.57A15.91,15.91,0,0,0,224,166.29V117.87l27.76-14.81a8,8,0,0,0,0-14.12ZM128,200c-43.27,0-68.72-21.14-80-33.71V126.4l76.24,40.66a8,8,0,0,0,7.52,0L176,143.47v46.34C163.4,195.69,147.52,200,128,200Zm80-33.75a97.83,97.83,0,0,1-16,14.25V134.93l16-8.53ZM188,118.94l-.22-.13-56-29.87a8,8,0,0,0-7.52,14.12L171,128l-43,22.93L25,96,128,41.07,231,96Z',
  '🔑': 'M216.57,39.43A80,80,0,0,0,83.91,120.78L28.69,176A15.86,15.86,0,0,0,24,187.31V216a16,16,0,0,0,16,16H72a8,8,0,0,0,8-8V208H96a8,8,0,0,0,8-8V184h16a8,8,0,0,0,5.66-2.34l9.56-9.57A79.73,79.73,0,0,0,160,176h.1A80,80,0,0,0,216.57,39.43ZM224,98.1c-1.09,34.09-29.75,61.86-63.89,61.9H160a63.7,63.7,0,0,1-23.65-4.51,8,8,0,0,0-8.84,1.68L116.69,168H96a8,8,0,0,0-8,8v16H72a8,8,0,0,0-8,8v16H40V187.31l58.83-58.82a8,8,0,0,0,1.68-8.84A63.72,63.72,0,0,1,96,95.92c0-34.14,27.81-62.8,61.9-63.89A64,64,0,0,1,224,98.1ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z',
};
function lineIcon(ctx, icon, cx, cy, size, color) {
  const key = icon && LINE_ICONS[[...icon][0]] ? [...icon][0] : null; if (!key) return;
  const k = size / 256; ctx.save(); ctx.translate(cx - 128 * k, cy - 128 * k); ctx.scale(k, k);
  const d = LINE_ICONS[key];
  if (d[0] === 'S') { ctx.strokeStyle = color; ctx.lineWidth = 16; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(new Path2D(d.slice(2))); }
  else { ctx.fillStyle = color; ctx.fill(new Path2D(d)); }
  ctx.restore();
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
      lineIcon(ctx, d.icon, cx, 0, 40, P.black);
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
