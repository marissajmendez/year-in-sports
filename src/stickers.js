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

/* ---------- one-colour line icons for the activity / milestone circles: Phosphor Icons (MIT), "bold" weight, 256 x 256 grid ---------- */
const LINE_ICONS = {
  '👍': 'M237,77.47A28,28,0,0,0,216,68H164V56a44.05,44.05,0,0,0-44-44,12,12,0,0,0-10.73,6.63L72.58,92H32a20,20,0,0,0-20,20v88a20,20,0,0,0,20,20H204a28,28,0,0,0,27.78-24.53l12-96A28,28,0,0,0,237,77.47ZM36,116H68v80H36ZM220,96.5l-12,96a4,4,0,0,1-4,3.5H92V106.83L126.82,37.2A20,20,0,0,1,140,56V80a12,12,0,0,0,12,12h64a4,4,0,0,1,4,4.5Z',
  '🏅': 'M220,96A92,92,0,1,0,68,165.69V240a12,12,0,0,0,17.37,10.73L128,229.42l42.64,21.31A12,12,0,0,0,188,240V165.69A91.86,91.86,0,0,0,220,96ZM60,96a68,68,0,1,1,68,68A68.07,68.07,0,0,1,60,96ZM164,220.59l-30.64-15.32a12,12,0,0,0-10.74,0L92,220.58V180.66a92,92,0,0,0,72,0ZM128,148A52,52,0,1,0,76,96,52.06,52.06,0,0,0,128,148Zm0-80a28,28,0,1,1-28,28A28,28,0,0,1,128,68Z',
  '🏆': 'M232,60H212V48a12,12,0,0,0-12-12H56A12,12,0,0,0,44,48V60H24A20,20,0,0,0,4,80V96a44.05,44.05,0,0,0,44,44h.77A84.18,84.18,0,0,0,116,195.15V212H96a12,12,0,0,0,0,24h64a12,12,0,0,0,0-24H140V195.11c30.94-4.51,56.53-26.2,67-55.11h1a44.05,44.05,0,0,0,44-44V80A20,20,0,0,0,232,60ZM28,96V84H44v28c0,1.21,0,2.41.09,3.61A20,20,0,0,1,28,96Zm160,15.1c0,33.33-26.71,60.65-59.54,60.9A60,60,0,0,1,68,112V60H188ZM228,96a20,20,0,0,1-16.12,19.62c.08-1.5.12-3,.12-4.52V84h16Z',
  '⭐': 'M243,96a20.33,20.33,0,0,0-17.74-14l-56.59-4.57L146.83,24.62a20.36,20.36,0,0,0-37.66,0L87.35,77.44,30.76,82A20.45,20.45,0,0,0,19.1,117.88l43.18,37.24-13.2,55.7A20.37,20.37,0,0,0,79.57,233L128,203.19,176.43,233a20.39,20.39,0,0,0,30.49-22.15l-13.2-55.7,43.18-37.24A20.43,20.43,0,0,0,243,96ZM172.53,141.7a12,12,0,0,0-3.84,11.86L181.58,208l-47.29-29.08a12,12,0,0,0-12.58,0L74.42,208l12.89-54.4a12,12,0,0,0-3.84-11.86L41.2,105.24l55.4-4.47a12,12,0,0,0,10.13-7.38L128,41.89l21.27,51.5a12,12,0,0,0,10.13,7.38l55.4,4.47Z',
  '🔥': 'M177.62,159.6a52,52,0,0,1-34,34,12.2,12.2,0,0,1-3.6.55,12,12,0,0,1-3.6-23.45,28,28,0,0,0,18.32-18.32,12,12,0,0,1,22.9,7.2ZM220,144a92,92,0,0,1-184,0c0-28.81,11.27-58.18,33.48-87.28a12,12,0,0,1,17.9-1.33L107.07,74.5,127,19.89a12,12,0,0,1,18.94-5.12C168.2,33.25,220,82.85,220,144Zm-24,0c0-41.71-30.61-78.39-52.52-99.29l-20.21,55.4a12,12,0,0,1-19.63,4.5L80.71,82.36C67,103.38,60,124.06,60,144a68,68,0,0,0,136,0Z',
  '⚡': 'M219.71,117.38a12,12,0,0,0-7.25-8.52L161.28,88.39l10.59-70.61a12,12,0,0,0-20.64-10l-112,120a12,12,0,0,0,4.31,19.33l51.18,20.47L84.13,238.22a12,12,0,0,0,20.64,10l112-120A12,12,0,0,0,219.71,117.38ZM113.6,203.55l6.27-41.77a12,12,0,0,0-7.41-12.92L68.74,131.37,142.4,52.45l-6.27,41.77a12,12,0,0,0,7.41,12.92l43.72,17.49Z',
  '❤': 'M178,36c-20.09,0-37.92,7.93-50,21.56C115.92,43.93,98.09,36,78,36a66.08,66.08,0,0,0-66,66c0,72.34,105.81,130.14,110.31,132.57a12,12,0,0,0,11.38,0C138.19,232.14,244,174.34,244,102A66.08,66.08,0,0,0,178,36Zm-5.49,142.36A328.69,328.69,0,0,1,128,210.16a328.69,328.69,0,0,1-44.51-31.8C61.82,159.77,36,131.42,36,102A42,42,0,0,1,78,60c17.8,0,32.7,9.4,38.89,24.54a12,12,0,0,0,22.22,0C145.3,69.4,160.2,60,178,60a42,42,0,0,1,42,42C220,131.42,194.18,159.77,172.51,178.36Z',
  '👑': 'M252,80a32,32,0,1,0-60,15.45l-20.86,25.66L150.82,74.4a32,32,0,1,0-45.64,0L84.87,121.11,64,95.45a32,32,0,1,0-35,15.78l14,84.06A19.94,19.94,0,0,0,62.78,212H193.22A19.94,19.94,0,0,0,213,195.29l14-84.06A32.05,32.05,0,0,0,252,80Zm-32-8a8,8,0,1,1-8,8A8,8,0,0,1,220,72ZM128,44a8,8,0,1,1-8,8A8,8,0,0,1,128,44ZM36,72a8,8,0,1,1-8,8A8,8,0,0,1,36,72ZM189.83,188H66.17L55.29,122.78l23.4,28.79A12,12,0,0,0,88,156a12.87,12.87,0,0,0,1.63-.11,12,12,0,0,0,9.37-7.1L127.18,84l.82,0,.82,0L157,148.79a12,12,0,0,0,9.37,7.1A12.87,12.87,0,0,0,168,156a12,12,0,0,0,9.31-4.43l23.4-28.79Z',
  '🎉': 'M114.32,49.8A19.79,19.79,0,0,0,81.72,57L29.22,201.41A19.82,19.82,0,0,0,47.75,228a20,20,0,0,0,6.84-1.22L199,174.28a19.79,19.79,0,0,0,7.24-32.6ZM104.19,183.21l-31.4-31.4L82.94,123.9l49.16,49.16Zm-52.42,26.4Zm12-32.91L79.3,192.26l-24.45,8.89ZM157,164,92,99l10-27.58L184.57,154ZM128,40V16a12,12,0,0,1,24,0V40a12,12,0,0,1-24,0Zm116.48,83.51a12,12,0,0,1-17,17l-16-16a12,12,0,0,1,17-17Zm-.69-40.13-24,8a12,12,0,0,1-7.59-22.77l24-8a12,12,0,1,1,7.59,22.77ZM156.6,65.93C159.83,47.47,173.39,36,192,36c6.45,0,8.69-2.49,10-4.92a18,18,0,0,0,2-7.22V24a12,12,0,0,1,24,0c0,14.47-9.59,36-36,36-4.94,0-10.21,1.19-11.76,10.06A12,12,0,0,1,168.43,80a12.35,12.35,0,0,1-2.08-.18A12,12,0,0,1,156.6,65.93Z',
  '🚀': 'M156,228a12,12,0,0,1-12,12H112a12,12,0,0,1,0-24h32A12,12,0,0,1,156,228ZM128,116a16,16,0,1,0-16-16A16,16,0,0,0,128,116Zm99.53,40.7-12.36,55.63a19.9,19.9,0,0,1-12.88,14.53A20.16,20.16,0,0,1,195.6,228a19.87,19.87,0,0,1-12.29-4.27L157.17,204H98.83L72.69,223.74A19.87,19.87,0,0,1,60.4,228a20.16,20.16,0,0,1-6.69-1.15,19.9,19.9,0,0,1-12.88-14.53L28.47,156.7a20.1,20.1,0,0,1,4.16-17.14l27.83-33.4A127,127,0,0,1,69.11,69.7c13.27-33.25,37-54.1,46.64-61.52a20,20,0,0,1,24.5,0c9.6,7.42,33.37,28.27,46.64,61.52a127,127,0,0,1,8.65,36.46l27.83,33.4A20.1,20.1,0,0,1,227.53,156.7ZM101.79,180h52.42c19.51-35.7,23-69.78,10.39-101.4C154.4,53,136.2,35.9,128,29.12,119.8,35.9,101.6,53,91.4,78.6,78.78,110.22,82.28,144.3,101.79,180Zm-22.55,8.72a168,168,0,0,1-16.92-47.3l-10,12,10.58,47.64Zm124.43-35.31-10-12a168,168,0,0,1-16.92,47.3l16.33,12.33Z',
  '🏃': 'M232.94,163.06l-28.62-14.31A43.78,43.78,0,0,1,180,109.39V80a12,12,0,0,0-12-12,44.05,44.05,0,0,1-44-44,12,12,0,0,0-19.25-9.56l-77,58.41-.3.23a20,20,0,0,0-1.56,29.69L139.57,216.49a12,12,0,0,0,8.49,3.51H224a20,20,0,0,0,20-20V180.94A19.88,19.88,0,0,0,232.94,163.06ZM220,196H153L46.08,89.05l12.86-9.76,41.2,41.2a12,12,0,0,0,17-17L78.25,64.65l25.24-19.14A68.24,68.24,0,0,0,156,90.94v18.45a67.62,67.62,0,0,0,37.59,60.82L220,183.42ZM55.49,184H32a12,12,0,0,1,0-24H55.49a12,12,0,0,1,0,24Zm48,24a12,12,0,0,1-12,12H48a12,12,0,0,1,0-24H91.49A12,12,0,0,1,103.49,208Z',
  '🚴': 'M204,108a51.82,51.82,0,0,0-15.13,2.25L168.89,76H192a4,4,0,0,1,4,4,12,12,0,0,0,24,0,28,28,0,0,0-28-28H148a12,12,0,0,0-10.37,18l8.14,14H109.56L94.37,58A12,12,0,0,0,84,52H52a12,12,0,0,0,0,24H77.11L88.18,95,74,112.89a52.17,52.17,0,1,0,18.8,14.92l8.37-10.57L118,146.05A12,12,0,1,0,138.7,134L123.56,108h36.21l8.39,14.38A52,52,0,1,0,204,108ZM80,160a28,28,0,1,1-21.71-27.28l-15.7,19.83a12,12,0,0,0,18.82,14.9l15.7-19.83A27.84,27.84,0,0,1,80,160Zm124,28a28,28,0,0,1-23.11-43.79l12.74,21.84A12,12,0,0,0,214.37,154l-12.75-21.84c.79-.07,1.58-.11,2.38-.11a28,28,0,0,1,0,56Z',
  '🧘': 'M249.3,119.63a19.51,19.51,0,0,0-12-9.2A76,76,0,0,0,218.92,108a92.19,92.19,0,0,0-3-42,20.15,20.15,0,0,0-23.44-13.57A88.39,88.39,0,0,0,166.3,62.8,98,98,0,0,0,140,32,20.07,20.07,0,0,0,116,32,98,98,0,0,0,89.7,62.8,88.39,88.39,0,0,0,63.55,52.42,20.15,20.15,0,0,0,40.11,66a92.19,92.19,0,0,0-3,42,76,76,0,0,0-18.41,2.43,19.51,19.51,0,0,0-12,9.2,20,20,0,0,0-2,15.31c3.55,13.16,14.4,38.16,47.14,57.72C84.16,212,112.76,212,128.08,212s43.76,0,76.07-19.34c32.74-19.56,43.59-44.56,47.14-57.72A20,20,0,0,0,249.3,119.63ZM64.16,172.05c-22.29-13.32-31.35-29.13-35-39.35a57.54,57.54,0,0,1,14.54-.46,134,134,0,0,0,8.55,17.69,142.54,142.54,0,0,0,19.59,26.32C69.3,175,66.74,173.6,64.16,172.05ZM79,147.27c-2.1-3-4.12-6-6-9.29C57.37,110.7,58.84,88.94,62,76.76A69,69,0,0,1,80.5,85.33,124.18,124.18,0,0,0,76,119.17,127.59,127.59,0,0,0,79,147.27Zm49,38c-9.72-8.07-28-28.28-28-66.13,0-37.42,18-57.7,28-66.08,10,8.38,28,28.66,28,66.08C156,157,137.72,177.23,128,185.3Zm49-38a127.59,127.59,0,0,0,3-28.1,124.18,124.18,0,0,0-4.5-33.84A69.08,69.08,0,0,1,194,76.75c3.13,12.19,4.6,34-11.06,61.23C181.1,141.23,179.08,144.32,177,147.27Zm14.86,24.78c-2.56,1.53-5.09,2.91-7.58,4.16a142.54,142.54,0,0,0,19.51-26.28,134,134,0,0,0,8.55-17.69,57.54,57.54,0,0,1,14.54.46C223.19,142.92,214.13,158.73,191.84,172.05Z',
  '🤸': 'M128,84A36,36,0,1,0,92,48,36,36,0,0,0,128,84Zm0-48a12,12,0,1,1-12,12A12,12,0,0,1,128,36Zm100,72a12,12,0,0,1-12,12H140v16.09L188.73,157A12,12,0,0,1,196,168v48a12,12,0,0,1-24,0V175.91l-41.67-17.86L56,224.92A12,12,0,0,1,40,207.08l76-68.42V120H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,108Z',
  '🏋': 'M244,116V88a20,20,0,0,0-20-20H208V64a20,20,0,0,0-20-20H164a20,20,0,0,0-20,20v52H112V64A20,20,0,0,0,92,44H68A20,20,0,0,0,48,64v4H32A20,20,0,0,0,12,88v28a12,12,0,0,0,0,24v28a20,20,0,0,0,20,20H48v4a20,20,0,0,0,20,20H92a20,20,0,0,0,20-20V140h32v52a20,20,0,0,0,20,20h24a20,20,0,0,0,20-20v-4h16a20,20,0,0,0,20-20V140a12,12,0,0,0,0-24ZM36,164V92H48v72Zm52,24H72V68H88Zm96,0H168V68h16Zm36-24H208V92h12Z',
  '🏊': 'M90.44,108.6l6.24-6.24A83.54,83.54,0,0,0,56.24,92H40a12,12,0,0,1,0-24H56.24A107.28,107.28,0,0,1,132.6,99.64l40.25,40.25c10.74.27,22.11-3.64,35.49-14.73a12,12,0,1,1,15.32,18.47C205.49,158.7,189.06,164,174.15,164c-19.76,0-36.86-9.29-51.88-17.45-25.06-13.61-44.86-24.36-74.61.31a12,12,0,1,1-15.32-18.48C54.07,110.36,73.3,106.32,90.44,108.6ZM140,72a36,36,0,1,1,36,36A36,36,0,0,1,140,72Zm24,0a12,12,0,1,0,12-12A12,12,0,0,0,164,72Zm44.34,109.16c-29.75,24.67-49.55,13.92-74.61.3-26.35-14.3-59.14-32.11-101.39,2.93a12,12,0,1,0,15.32,18.47c29.75-24.66,49.55-13.92,74.61-.3,15,8.15,32.12,17.44,51.88,17.44,14.91,0,31.34-5.29,49.51-20.36a12,12,0,0,0-15.32-18.48Z',
  '🥾': 'M192,104H164V56a20,20,0,0,0-20-20H32A12,12,0,0,0,20.8,52.3c10.88,28.39,8.3,78.36-.33,108.38A12,12,0,0,0,20,164v36a20,20,0,0,0,20,20H66.11a20.16,20.16,0,0,0,9-2.11L86.83,212h14.34l11.77,5.89a20.16,20.16,0,0,0,9,2.11h28.22a20.16,20.16,0,0,0,8.95-2.11L170.83,212h14.34l11.77,5.89a20.16,20.16,0,0,0,8.95,2.11H232a20,20,0,0,0,20-20V164A60.07,60.07,0,0,0,192,104ZM48,60h92v44H116a12,12,0,0,0,0,24h76a36.07,36.07,0,0,1,33.94,24H47.21C52.75,124.08,54.23,88.41,48,60ZM228,196H206.83l-11.77-5.89a20.16,20.16,0,0,0-8.95-2.11H169.89a20.16,20.16,0,0,0-8.95,2.11L149.17,196H122.83l-11.77-5.89a20.16,20.16,0,0,0-9-2.11H85.89a20.16,20.16,0,0,0-9,2.11L65.17,196H44V176H228Z',
  '🚶': 'M255.8,162.93l0-.31A43.94,43.94,0,0,0,226,125.36l-56.62-20.2-.24-.09a20,20,0,0,1-11.92-10.78L134.06,40l-.06-.16A20.06,20.06,0,0,0,108.89,29.2L33.17,56.73A20.07,20.07,0,0,0,20,75.53V192a20,20,0,0,0,20,20H236a20,20,0,0,0,20-20V167.06C256,165.67,255.93,164.3,255.8,162.93ZM113.53,53.05l6,14L103.9,72.72a12,12,0,1,0,8.2,22.55L129,89.14l4.54,10.63-13.6,5A12,12,0,0,0,124,128a11.79,11.79,0,0,0,4.1-.73l19.57-7.11a43.86,43.86,0,0,0,13.8,7.64L218.09,148l.23.08a19.89,19.89,0,0,1,6.84,3.91H44V78.33ZM44,188V176H232v12Z',
  '💎': 'M178,36c-20.09,0-37.92,7.93-50,21.56C115.92,43.93,98.09,36,78,36a66.08,66.08,0,0,0-66,66c0,72.34,105.81,130.14,110.31,132.57a12,12,0,0,0,11.38,0C138.19,232.14,244,174.34,244,102A66.08,66.08,0,0,0,178,36Zm-5.49,142.36A328.69,328.69,0,0,1,128,210.16a328.69,328.69,0,0,1-44.51-31.8C61.82,159.77,36,131.42,36,102A42,42,0,0,1,78,60c17.8,0,32.7,9.4,38.89,24.54a12,12,0,0,0,22.22,0C145.3,69.4,160.2,60,178,60a42,42,0,0,1,42,42C220,131.42,194.18,159.77,172.51,178.36Z',
  '💍': 'S:M88 100A50 50 0 1 1 88 200A50 50 0 1 1 88 100ZM168 100A50 50 0 1 1 168 200A50 50 0 1 1 168 100ZM128 24V50M84 38L98 58M172 38L158 58',
  '✨': 'M199,125.31l-49.88-18.39L130.69,57a19.92,19.92,0,0,0-37.38,0L74.92,106.92,25,125.31a19.92,19.92,0,0,0,0,37.38l49.88,18.39L93.31,231a19.92,19.92,0,0,0,37.38,0l18.39-49.88L199,162.69a19.92,19.92,0,0,0,0-37.38Zm-63.38,35.16a12,12,0,0,0-7.11,7.11L112,212.28l-16.47-44.7a12,12,0,0,0-7.11-7.11L43.72,144l44.7-16.47a12,12,0,0,0,7.11-7.11L112,75.72l16.47,44.7a12,12,0,0,0,7.11,7.11L180.28,144ZM140,40a12,12,0,0,1,12-12h12V16a12,12,0,0,1,24,0V28h12a12,12,0,0,1,0,24H188V64a12,12,0,0,1-24,0V52H152A12,12,0,0,1,140,40ZM252,88a12,12,0,0,1-12,12h-4v4a12,12,0,0,1-24,0v-4h-4a12,12,0,0,1,0-24h4V72a12,12,0,0,1,24,0v4h4A12,12,0,0,1,252,88Z',
  '📦': 'M225.6,62.64l-88-48.17a19.91,19.91,0,0,0-19.2,0l-88,48.17A20,20,0,0,0,20,80.19v95.62a20,20,0,0,0,10.4,17.55l88,48.17a19.89,19.89,0,0,0,19.2,0l88-48.17A20,20,0,0,0,236,175.81V80.19A20,20,0,0,0,225.6,62.64ZM128,36.57,200,76,178.57,87.73l-72-39.42Zm0,78.83L56,76,81.56,62l72,39.41ZM44,96.79l72,39.4v76.67L44,173.44Zm96,116.07V136.19l24-13.13V152a12,12,0,0,0,24,0V109.92l24-13.13v76.65Z',
  '💼': 'M100,100a12,12,0,0,1,12-12h32a12,12,0,0,1,0,24H112A12,12,0,0,1,100,100ZM236,68V196a20,20,0,0,1-20,20H40a20,20,0,0,1-20-20V68A20,20,0,0,1,40,48H76V40a28,28,0,0,1,28-28h48a28,28,0,0,1,28,28v8h36A20,20,0,0,1,236,68ZM100,48h56V40a4,4,0,0,0-4-4H104a4,4,0,0,0-4,4ZM44,72v35.23A180.06,180.06,0,0,0,128,128a180,180,0,0,0,84-20.78V72ZM212,192V133.94A204.27,204.27,0,0,1,128,152a204.21,204.21,0,0,1-84-18.06V192Z',
  '🐶': 'M108,136a16,16,0,1,1-16-16A16,16,0,0,1,108,136Zm56-16a16,16,0,1,0,16,16A16,16,0,0,0,164,120Zm68.24,26.18a20.42,20.42,0,0,1-8.41,1.85,19.59,19.59,0,0,1-3.83-.39V184a44.05,44.05,0,0,1-44,44H80a44.05,44.05,0,0,1-44-44V147.63a19,19,0,0,1-3.85.39,20.31,20.31,0,0,1-8.39-1.84,19.71,19.71,0,0,1-11.4-21.9l16.42-88A20,20,0,0,1,53.29,20.59l.47.13,52,15.27h44.54l52-15.27.47-.13a20,20,0,0,1,24.51,15.72l16.42,88A19.71,19.71,0,0,1,232.24,146.18Zm-60-91.63L217,112.42,204.44,45.09ZM39,112.42,83.76,54.55l-32.2-9.46ZM196,184V124.48L146.11,60H109.89L60,124.48V184a20,20,0,0,0,20,20h36v-7l-12.48-12.49a12,12,0,0,1,17-17L128,175l7.51-7.52a12,12,0,0,1,17,17L140,197v7h36A20,20,0,0,0,196,184Z',
  '👶': 'M92,144a16,16,0,1,1,16-16A16,16,0,0,1,92,144Zm72-32a16,16,0,1,0,16,16A16,16,0,0,0,164,112Zm-14.4,49.85a41,41,0,0,1-43.2,0,12,12,0,1,0-12.8,20.3,65,65,0,0,0,68.8,0,12,12,0,1,0-12.8-20.3ZM236,128A108,108,0,1,1,128,20,108.12,108.12,0,0,1,236,128Zm-24,0a84.08,84.08,0,0,0-82-83.95c-9.46,14.2-10,27.28-10,28A8,8,0,0,0,136,72a12,12,0,0,1,24,0,32,32,0,0,1-64,0c0-.63.1-10.48,5-23.52A84,84,0,1,0,212,128Z',
  '🎓': 'M249.8,85.49l-116-64a12,12,0,0,0-11.6,0l-116,64a12,12,0,0,0,0,21l21.8,12v47.76a19.89,19.89,0,0,0,5.09,13.32C46.63,194.7,77,220,128,220a136.88,136.88,0,0,0,40-5.75V240a12,12,0,0,0,24,0V204.12a119.53,119.53,0,0,0,30.91-24.51A19.89,19.89,0,0,0,228,166.29V118.53l21.8-12a12,12,0,0,0,0-21ZM128,45.71,219.16,96,186,114.3a1.88,1.88,0,0,1-.18-.12l-52-28.69a12,12,0,0,0-11.6,21l39,21.49L128,146.3,36.84,96ZM128,196c-40.42,0-64.65-19.07-76-31.27v-33l70.2,38.74a12,12,0,0,0,11.6,0L168,151.64v37.23A110.46,110.46,0,0,1,128,196Zm76-31.27a93.21,93.21,0,0,1-12,10.81V138.39l12-6.62Z',
  '🔑': 'M222.14,105.85l-80-80a20,20,0,0,0-28.28,0l-80,80A19.86,19.86,0,0,0,28,120v96a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V164h24v52a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V120A19.86,19.86,0,0,0,222.14,105.85ZM204,204H164V152a12,12,0,0,0-12-12H104a12,12,0,0,0-12,12v52H52V121.65l76-76,76,76Z',
};
function lineIcon(ctx, icon, cx, cy, size, color) {
  const key = icon && LINE_ICONS[[...icon][0]] ? [...icon][0] : null; if (!key) return;
  const k = size / 256; ctx.save(); ctx.translate(cx - 128 * k, cy - 128 * k); ctx.scale(k, k);
  const d = LINE_ICONS[key];
  if (d[0] === 'S') { const [st, fl] = d.slice(2).split('|'); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 24; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(new Path2D(st)); if (fl) { const f = new Path2D(fl); ctx.fill(f); ctx.stroke(f); } }
  else { ctx.fillStyle = color; ctx.fill(new Path2D(d)); }
  ctx.restore();
}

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
export function buildItems(state) {
  const items = [];
  items.push({ id: 'hero', type: 'hero', pill: true, w: 2.7, h: 2.7, name: (state.name || 'Your Name').trim(), year: String(state.year || ''), headline: state.headline || ['MY YEAR', 'IN SPORT'] });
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
    items.push({ id: 'race-' + i, type: 'race', w: 1.55 * RACE_S, h: 1.4 * RACE_S, dist: r.dist, place: r.place.trim().toUpperCase(), color: CYCLE[(ci++) % 3] });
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
    items.push({ id: 'dots-' + i, type: 'dots', w: row.length * 0.84 + (row.length - 1) * 0.10 + 0.1, h: 0.9, dots: row });
  }
  const nsp = state.sparkles == null ? 3 : Math.max(0, Math.min(8, state.sparkles | 0));
  for (let i = 0; i < nsp; i++) items.push({ id: 'spark-' + i, type: 'spark', w: i % 2 ? 0.5 : 0.62, h: i % 2 ? 0.5 : 0.62, color: ['yellow', 'blue', 'red'][i % 3] });
  const pal = PALETTES[state.palette] ? state.palette : DEFAULT_PALETTE;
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
const RACE_S = 0.8;   // race stickers print at 80% of the original arch size
export function drawSticker(ctx, it) {
  const sc = it.type === 'race' ? RACE_S : 1, W = (it.w / sc) * U, H = (it.h / sc) * U;
  const P = PALETTES[it.pal] || PALETTES[DEFAULT_PALETTE]; curInk = P.black;
  const col = P[it.color] || P.yellow;
  ctx.save();
  if (sc !== 1) ctx.scale(sc, sc);
  if (it.type === 'spark') {
    const r = Math.min(W, H) / 2 - 7;
    ctx.beginPath(); ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0); ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
    ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0); ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r); ctx.closePath();
    plate(ctx, col, 5);
  } else if (it.type === 'hero' && it.pill) {
    // round badge: YEAR IN SPORT arced over a big year, full name on a banner across the lower third
    const R = 128, IN = "Inter,'Helvetica Neue',Arial,sans-serif";
    ctx.beginPath(); ctx.arc(0, -8, R, 0, Math.PI * 2); plate(ctx, '#fff', 8);
    ctx.beginPath(); ctx.arc(0, -8, R - 17, 0, Math.PI * 2); ctx.strokeStyle = curInk; ctx.lineWidth = 3; ctx.stroke();
    // arced title
    const t = 'YEAR IN SPORT', tf = `800 27px ${FONT}`, sp = 3, rt = R - 36;
    const cw = [...t].map((c) => measure(tf, c) + sp), span = cw.reduce((x, y) => x + y, 0) / rt;
    let ang = -Math.PI / 2 - span / 2;
    [...t].forEach((c, i) => { const a2 = ang + cw[i] / rt / 2; ctx.save(); ctx.translate(Math.cos(a2) * rt, -8 + Math.sin(a2) * rt); ctx.rotate(a2 + Math.PI / 2); text(ctx, c, 0, 0, { size: 27, weight: 800, color: P.black }); ctx.restore(); ang += cw[i] / rt; });
    // year, big
    text(ctx, String(it.year || ''), 0, -14, { size: 92, weight: 800, color: P.red, spacing: 2 });
    // name banner straddling the lower edge
    rr(ctx, -118, 36, 236, 52, 26); plate(ctx, '#fff', 6);
    const full = (it.name || '').trim().toUpperCase();
    let ns = 26; while (ns > 10 && measure(`800 ${ns}px ${IN}`, full) + full.length > 200) ns -= 0.5;
    text(ctx, full, 0, 63, { size: ns, weight: 800, color: P.black, family: IN, spacing: 1 });
  } else if (it.type === 'hero') {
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
      let ns = 21; while (ns > 9 && measure(`800 ${ns}px ${IN}`, first) + first.length * 1.2 > 64) ns -= 0.5; if (it.nsCap) ns = Math.min(ns, it.nsCap);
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
    const R = 36, step = 94, x0 = -((it.dots.length - 1) * step) / 2;
    it.dots.forEach((d, i) => {
      const cx = x0 + i * step;
      ctx.beginPath(); ctx.arc(cx, 0, R, 0, Math.PI * 2); const fillCol = P[d.color] || '#ffffff', n = parseInt(fillCol.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
      plate(ctx, fillCol, 7);
      lineIcon(ctx, d.icon, cx, 0, 46, lum < 0.4 ? '#ffffff' : P.black);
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
  const rank = { dots: 0, stat: 1, spark: 1.5, race: 2, seal: 3, oval: 3, pill: 3 };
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
      const n = p.item.dots.length, step = 0.94 * p.scale;
      const parts = p.item.dots.map((d, j) => ({ ...p, item: { ...p.item, id: p.item.id + '.' + j, key: 'dot:' + d.icon + ':' + p.item.id + '.' + j, w: 0.94, h: 0.9, dots: [{ ...d, color: (colors && colors['dot:' + d.icon + ':' + p.item.id + '.' + j]) || d.color }] }, x: p.x + (j - (n - 1) / 2) * step }));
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
/** One block per bottle, left to right. Name block, circles and word stickers stack in the first column(s); the stats stack together in the next. */
export function packBottles(bottles, { sheetW = 22, sheetH = 6, gap = 0.15, colGap = 0.3, bottleGap = 0.6, margin = 0.3 } = {}) {
  const boxes = [], limit = sheetH - margin * 2, usable = sheetW - margin * 2;
  let x = 0, y0 = margin, bandH = 0;
  bottles.forEach((b) => {
    const mk = (e) => ({ ...e, w: e.item.w * e.scale + 0.12, h: e.item.h * e.scale + 0.12 });
    const all = b.entries.map(mk), stats = all.filter((e) => e.item.type === 'stat' || e.item.type === 'seal' || e.item.type === 'race'), rest = all.filter((e) => !stats.includes(e));
    const cols = [];
    [rest, stats].forEach((group) => {
      let col = null, h = 0;
      group.forEach((e) => { if (!col || h + gap + e.h > limit) { col = []; cols.push(col); h = 0; } h += (col.length ? gap : 0) + e.h; col.push(e); });
    });
    const blockW = cols.reduce((a, c) => a + Math.max(...c.map((e) => e.w)) + colGap, -colGap);
    if (x > 0 && x + blockW > usable) { x = 0; y0 += bandH + bottleGap; bandH = 0; }
    let cx = x;
    cols.forEach((col) => {
      const cw = Math.max(...col.map((e) => e.w)); let y = y0;
      col.forEach((e) => { e.x = margin + cx + (cw - e.w) / 2; e.y = y; y += e.h + gap; boxes.push(e); bandH = Math.max(bandH, y - gap - y0); });
      cx += cw + colGap;
    });
    x += blockW + bottleGap;
  });
  return { boxes, sheetW, height: Math.max(sheetH, y0 + bandH + margin) };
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
