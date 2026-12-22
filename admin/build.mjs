// Builds the admin worker:
//   1) schema.json from ../.pages.yml (same fields as the CMS)
//   2) dist/worker.js — one file with the page and schema inside, ready to paste in the Cloudflare dashboard
// usage: node admin/build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const cms = YAML.parse(readFileSync(join(here, '../.pages.yml'), 'utf8'));
const slim = (f) => {
  const o = { name: f.name, label: f.label || f.name, type: f.type };
  if (f.description) o.description = f.description;
  const op = f.options || {};
  if (op.maxlength) o.max = op.maxlength;
  if (op.values) o.values = op.values;
  if (op.path) o.path = op.path;
  if (op.multiple) o.multiple = typeof op.multiple === 'object' ? op.multiple : { max: 50 };
  if (f.fields) o.fields = f.fields.map(slim);
  return o;
};
const schema = cms.content.find((c) => c.path === 'src/content/site.json').fields.map(slim);
writeFileSync(join(here, 'src/schema.json'), JSON.stringify(schema));

const html = readFileSync(join(here, 'src/ui.html'), 'utf8');
let worker = readFileSync(join(here, 'src/worker.js'), 'utf8');
worker = worker
  .replace("import UI_HTML from './ui.html';", () => `const UI_HTML = ${JSON.stringify(html)};`)
  .replace("import SCHEMA from './schema.json';", () => `const SCHEMA = ${JSON.stringify(schema)};`);
mkdirSync(join(here, 'dist'), { recursive: true });
writeFileSync(join(here, 'dist/worker.js'), worker);
console.log(`admin built: ${schema.length} sections, worker ${(worker.length / 1024).toFixed(0)} KB`);
