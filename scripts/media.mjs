// Regenerates the opening-scene stills, the share image and the PDF catalogue from the built site.
// usage: serve dist on :4800, then node scripts/media.mjs (needs puppeteer-core)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(process.env.PPTR || import.meta.url), puppeteer = require('puppeteer-core');
const up = new URL('../public/uploads/', import.meta.url).pathname, base = process.env.URL || 'http://localhost:4800/';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
const only = process.argv[2];
if (!only || only === 'hero') for (const [l, path] of [['ar', 'index.html'], ['en', 'en/index.html']]) for (const [m, w, h, d] of [['', 1600, 900, 1], ['-m', 390, 844, 2]]) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: d, isMobile: !!m, hasTouch: !!m }); await p.goto(base + path); await p.waitForFunction('window.__hero', { polling: 300 }); await p.evaluate(() => window.__hero.set(0)); await new Promise((r) => setTimeout(r, 1200));
  if (l === 'ar' && !m) { await p.setViewport({ width: 1200, height: 630 }); await p.addStyleTag({ content: '.hd,.hb,.hl,.fab{display:none!important}.hero-copy h1{font-size:62px}' }); await new Promise((r) => setTimeout(r, 1500)); await p.evaluate(() => window.__hero.set(0)); writeFileSync(up + 'brand/share.jpg', await p.screenshot({ type: 'jpeg', quality: 84 })); await p.setViewport({ width: w, height: h }); await new Promise((r) => setTimeout(r, 1500)); await p.evaluate(() => window.__hero.set(0)); }
  await p.addStyleTag({ content: '.hd,.fab,.bar,.hero-copy,.cap{display:none!important}' }); await new Promise((r) => setTimeout(r, 300)); writeFileSync(`${up}brand/hero-${l}${m}.webp`, await p.screenshot({ type: 'webp', quality: 80 })); await p.close();
}
if (!only || only === 'pdf') { const p = await b.newPage(); await p.goto(base + 'catalog.html', { waitUntil: 'networkidle0' }); await p.evaluate(async () => { await document.fonts.ready; for (const i of document.images) { if (i.closest('.logo')) continue; const c = document.createElement('canvas'), k = Math.min(1, (i.closest('.cv') ? 1500 : 560) / i.naturalWidth); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); i.src = c.toDataURL('image/jpeg', 0.85); await i.decode(); } }); await p.pdf({ path: up + 'tatco-catalog.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true }); }
await b.close(); console.log('media ok');
