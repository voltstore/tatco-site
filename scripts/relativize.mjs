// Makes Astro's /assets/ paths relative, so the site works from any folder or preview host.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, renameSync } from 'node:fs';
import { join, relative } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname;
// Astro's file format writes the English home as en.html; it belongs in en/index.html
if (existsSync(join(dist, 'en.html'))) renameSync(join(dist, 'en.html'), join(dist, 'en/index.html'));
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const file of walk(dist)) {
  const rel = relative(dist, file);
  if (file.endsWith('.html')) {
    const depth = rel.split('/').length - 1;
    const prefix = depth ? '../'.repeat(depth) : './';
    const s = readFileSync(file, 'utf8');
    writeFileSync(file, s.replaceAll('"/assets/', `"${prefix}assets/`).replaceAll("'/assets/", `'${prefix}assets/`));
  } else if (rel.startsWith('assets/') && file.endsWith('.js')) {
    // Vite's preload helper prefixes "/" to "assets/x.js"; resolve it next to this module instead
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('return`/`+e}', 'return new URL(`../`+e,import.meta.url).href}').replace(/(["'`])\/assets\/([\w.@-]+)\1/g, 'new URL(`./$2`,import.meta.url).href'));
  } else if (rel.startsWith('assets/') && file.endsWith('.css')) {
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('url(/assets/', 'url(./').replaceAll('url(/uploads/', 'url(../uploads/'));
  }
}
console.log('relative paths ok');
