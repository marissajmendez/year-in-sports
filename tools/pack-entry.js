import { buildItems, layoutBottle, packGang, ensureFonts } from '../src/stickers.js';
const stat = (k, l, u, v) => ({ key: k, label: l, unit: u, value: v, on: true, kind: 'stat' });
const mk = (nStats, nRaces, nPills) => ({ name: 'Alex', year: '2026', palette: 'signature', headline: ['MY YEAR', 'IN SPORT'],
  stats: [stat('d', 'Total distance', 'MI', '1,248'), stat('t', 'Moving time', 'HRS', '212'), stat('e', 'Elevation', 'FT', '48,200'), stat('a', 'Activities', '', '301'), stat('l', 'Longest run', 'MI', '26.2'), stat('p', 'Avg pace', '/MI', '8:41'), stat('s', 'Streak', 'DAYS', '67'), stat('c', 'Calories', 'KCAL', '98,000')].slice(0, nStats),
  customStats: [], races: ['26.2 AUSTIN', '13.1 BOSTON', '10K DALLAS', '5K HOUSTON'].slice(0, nRaces).map((s) => ({ dist: s.split(' ')[0], place: s.split(' ')[1] })),
  pills: [], activities: [], milestones: [], customBadges: ['Run with joy', 'Show up daily', 'Miles over excuses', 'Powered by kudos'].slice(0, nPills) });
(async () => {
  await ensureFonts();
  const out = {};
  for (const [name, d] of [['light', mk(3, 1, 1)], ['typical', mk(5, 2, 2)], ['full', mk(6, 3, 3)]]) {
    const items = buildItems(d), lay = layoutBottle(items);
    const res = {};
    for (const n of [1, 3, 4, 6, 8, 10]) {
      const entries = [];
      for (let i = 0; i < n; i++) { lay.placements.forEach((p) => entries.push({ orderId: i, item: p.item, scale: p.scale })); lay.overflow.forEach((it) => entries.push({ orderId: i, item: it, scale: 0.8 })); }
      res[n] = Math.round(packGang(entries).height * 100) / 100;
    }
    out[name] = { stickers: items.length, overflow: lay.overflow.length, heights: res };
  }
  window.__pack = out; document.title = 'ready';
})();
