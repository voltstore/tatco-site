// After the build: makes smaller copies of every photo and lets each screen download only the size it needs.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import sharp from 'sharp';
const dist = new URL('../dist/', import.meta.url).pathname, up = join(dist, 'uploads');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const info = {}; let n = 0;
for (const f of walk(up)) {
  const rel = relative(up, f); if (!/\.(webp|jpe?g|png)$/i.test(f) || rel.startsWith('_s/') || rel.startsWith('brand/') || rel.startsWith('partners/')) continue;
  const im = sharp(f), m = await im.metadata(), set = []; mkdirSync(join(up, '_s', dirname(rel)), { recursive: true });
  for (const w of [480, 900]) { if (w > 480 && m.width <= w * 1.15) continue; const out = join('_s', rel.replace(/\.\w+$/, `-${w}.webp`)); await sharp(f).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: w === 480 ? 72 : 74, effort: 5 }).toFile(join(up, out)); set.push([out, Math.min(w, m.width)]); n++; }
  info[rel] = { set: [...set, [rel, m.width]], w: m.width, h: m.height };
}
const SIZES = { products: '(max-width:759px) 50vw, 25vw', photos: '(max-width:759px) 100vw, 50vw', projects: '(max-width:759px) 100vw, 50vw' };
for (const file of walk(dist).filter((f) => f.endsWith('.html'))) {
  const s = readFileSync(file, 'utf8'); if (file.endsWith('catalog.html')) continue;
  writeFileSync(file, s.replace(/<img\b[^>]*>/g, (t) => { const m = t.match(/ src="((?:\.\.?\/)+uploads\/)([^"]+)"/), i = m && info[decodeURIComponent(m[2])]; if (!i || t.includes('srcset')) return t; const lazy = /loading="lazy"/.test(t); return t.replace(/<img/, `<img srcset="${i.set.map(([p, w]) => `${m[1]}${p} ${w}w`).join(', ')}" sizes="${lazy ? 'auto, ' : ''}${SIZES[m[2].split('/')[0]] || '100vw'}"${/ width=/.test(t) ? '' : ` width="${i.w}" height="${i.h}"`}`); }));
}
console.log('image sizes ok', n);
