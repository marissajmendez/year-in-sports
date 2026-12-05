import { drawSticker, ensureFonts, setHeroImage, PALETTES } from '../src/stickers.js';
const CFG = { plate: 'hero-plate.png', rings: 'hero-rings.png', fill: 'hero-fill.png', halo: 'hero-halo.png' };
const U = 100, PX = 2.2;
function cell(it, bg) {
  const c = document.createElement('canvas'); c.width = Math.ceil(it.w * U * PX); c.height = Math.ceil(it.h * U * PX);
  const x = c.getContext('2d'); x.scale(PX, PX); x.translate(it.w * U / 2, it.h * U / 2); drawSticker(x, it); return c;
}
(async () => {
  await ensureFonts(); const ok = await setHeroImage(CFG); document.title = ok ? 'ready' : 'noart';
  const root = document.getElementById('root');
  for (const key of ['signature', 'jewel', 'afterdark', 'classic']) {
    const sec = document.createElement('section'); sec.innerHTML = `<h2>${PALETTES[key].label}</h2>`;
    const row = document.createElement('div'); row.className = 'row';
    const mk = (o) => ({ pal: key, ...o });
    [mk({ type: 'hero', w: 2.4, h: 2.62, name: 'Alex Morgan', year: '2026', headline: ['MY YEAR', 'IN SPORT'] }),
     mk({ type: 'oval', w: 2.3, h: 1.25, verb: 'Run', color: 'blue' })     ].forEach((it) => row.appendChild(cell(it)));
    if (key === 'signature') row.appendChild(cell(mk({ type: 'hero', w: 2.4, h: 2.62, name: 'Bartholomew Johnson-Smythe', year: '2026', headline: ['MY YEAR', 'IN SPORT'] })));
    sec.appendChild(row); root.appendChild(sec);
  }
})();
