import { drawSticker, ensureFonts, OVAL } from '../src/stickers.js';
(async () => {
  await ensureFonts();
  const ov = JSON.parse(new URLSearchParams(location.search).get('ov') || 'null') || OVAL;
  const ref = new Image(); ref.src = 'oval_ref.png'; await ref.decode();
  const S = 1 / 0.515, W = ref.width, H = ref.height;           // sheet px per unit
  const mk = (alpha, mode) => {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
    x.drawImage(ref, 0, 0);
    if (mode !== 'ref') { x.save(); x.globalAlpha = alpha; x.translate(CX, CY); x.scale(S, S); drawSticker(x, { type: 'oval', pal: 'classic', w: 2.4, h: 1.1, verb: 'Run', ov }); x.restore(); }
    document.body.appendChild(c); return c;
  };
  const CX = +new URLSearchParams(location.search).get('cx') || 150, CY = +new URLSearchParams(location.search).get('cy') || 105;
  mk(0.55, 'ov'); mk(1, 'ref'); document.title = 'ready';
})();
