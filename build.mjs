import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
await build({ entryPoints: { app: 'src/main.js', admin: 'src/admin.js' }, bundle: true, minify: true, format: 'iife', target: 'es2020', outdir: 'dist' });
const font = (pkg, file, family, weight, style = 'normal') => {
  const b64 = fs.readFileSync(`node_modules/@fontsource/${pkg}/files/${file}`).toString('base64');
  return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2')}`;
};
const fonts = [
  font('barlow-condensed', 'barlow-condensed-latin-600-normal.woff2', 'Barlow Condensed', 600),
  font('barlow-condensed', 'barlow-condensed-latin-700-normal.woff2', 'Barlow Condensed', 700),
  font('barlow-condensed', 'barlow-condensed-latin-800-normal.woff2', 'Barlow Condensed', 800),
  font('barlow-condensed', 'barlow-condensed-latin-800-italic.woff2', 'Barlow Condensed', 800, 'italic'),
  font('fraunces', 'fraunces-latin-600-normal.woff2', 'Fraunces', 600),
  font('fraunces', 'fraunces-latin-700-normal.woff2', 'Fraunces', 700),
  font('inter', 'inter-latin-400-normal.woff2', 'Inter', 400),
  font('inter', 'inter-latin-500-normal.woff2', 'Inter', 500),
  font('inter', 'inter-latin-600-normal.woff2', 'Inter', 600),
  font('inter', 'inter-latin-700-normal.woff2', 'Inter', 700),
  font('inter', 'inter-latin-800-normal.woff2', 'Inter', 800),
  font('inter', 'inter-latin-900-normal.woff2', 'Inter', 900),
  font('space-mono', 'space-mono-latin-400-normal.woff2', 'Space Mono', 400),
  font('space-mono', 'space-mono-latin-700-normal.woff2', 'Space Mono', 700),
].join('\n');
fs.writeFileSync('dist/style.css', fonts + '\n' + fs.readFileSync('public/style.css', 'utf8'));
for (const f of fs.readdirSync('public')) if (f !== 'style.css') fs.cpSync(path.join('public', f), path.join('dist', f), { recursive: true });
fs.writeFileSync('dist/admin.html', fs.readFileSync('dist/admin.html', 'utf8').replace('__BUILD__', new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC'));
// single-file preview builds (for quick sharing / artifact)
for (const page of ['index', 'admin']) {
  if (!fs.existsSync(`dist/${page}.html`)) continue;
  const js = page === 'index' ? 'app' : 'admin';
  let h = fs.readFileSync(`dist/${page}.html`, 'utf8');
  h = h.replace('<link rel="stylesheet" href="style.css">', '<style>' + fs.readFileSync('dist/style.css', 'utf8') + '</style>')
       .replace('<script src="config.js"></script>', () => { let c = fs.readFileSync('dist/config.js', 'utf8'); for (const p of fs.readdirSync('dist/photos')) c = c.split('photos/' + p).join('data:image/jpeg;base64,' + fs.readFileSync('dist/photos/' + p).toString('base64')); for (const n of ['plate', 'rings', 'fill', 'halo']) c = c.split(`hero-${n}.png`).join('data:image/png;base64,' + fs.readFileSync(`dist/hero-${n}.png`).toString('base64')); return '<script>' + c + '</script>'; })
       .replace(`<script src="${js}.js"></script>`, () => '<script>' + fs.readFileSync(`dist/${js}.js`, 'utf8').replace(/<\/script/gi, '<\\/script') + '</script>');
  fs.writeFileSync(`dist/${page}.single.html`, h);
}
console.log('built');
