// Plan page: open a drawing, read it with AI when the service is set, or trace the walls by hand, then work out materials.
import { measure } from './walls.js';
import { clean } from '../../planner/src/clean.js';
const D = JSON.parse(document.getElementById('plan-data').textContent), L = D.L, root = document.querySelector('[data-plan]');
const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)], nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const form = $('.pl-f'), view = $('[data-view]'), move = $('[data-move]'), img = $('[data-img]'), ink = $('[data-ink]'), hint = $('[data-hint]'), lenBox = $('[data-len]'), endB = $('[data-end]'), file = $('input[type=file]');
let pages = [], at = 0, mode = 'pan', cur = [], z = { k: 1, x: 0, y: 0 }, busy = null, text = '';
const pg = () => pages[at];

// ---------- quantities
const val = (n) => { const v = parseFloat(String(form.elements[n].value).replace(',', '.')); return v > 0 && v < 1e6 ? v : 0; };
const WET = 1.3, MIX = 4, BAG = 0.035, LOT = 50; // blocks are ordered in lots of 50, always rounded up
const work = () => {
  const n = Math.max(1, Math.round(val('n')) || 1), k = 1 + val('waste') / 100, H = val('ht'), up = (v, s = 1) => Math.ceil(v / s - 1e-9) * s;
  const A = { ext: Math.max(0, val('ext') * H - val('oe')) * n, int: Math.max(0, val('int') * H - val('oi')) * n, par: val('ext') * val('ph'), top: val('top') * H, fence: val('fence') * val('fh') }, by = {}; let wet = 0;
  // counted on the bare 40 x 20 cm face (12.5 to the square metre), so the joints become a few extra blocks
  [['ext', 'extB'], ['par', 'extB'], ['top', 'extB'], ['int', 'intB'], ['fence', 'fenceB']].forEach(([a, s]) => { if (!A[a]) return; const [id, t] = form.elements[s].value.split('|'), W = id === 'white' ? 0.6 : 0.4, face = W * 0.2, key = `${id}|${t}`, b = (by[key] ||= { id, t, net: 0, roof: 0 }), q = A[a] / face; b.net += q; if (a === 'par' || a === 'top') b.roof += q; wet += A[a] * (t / 100) * (1 - ((W - 0.01) * 0.19) / face); });
  let pl = 0; if (form.elements.plIn.checked) pl += (A.int * 2 + A.ext + A.top) * 0.015; if (form.elements.plOut.checked) pl += (A.ext + A.top + A.par * 2) * 0.02 + A.fence * 2 * 0.015;
  const dry = (wet + pl) * WET, bag = (v) => (v * WET) / (1 + MIX) / BAG, sand = (dry * MIX) / (1 + MIX);
  const rows = Object.values(by).map((b) => ({ id: b.id, name: D.blocks[b.id].t.length > 1 ? `${D.blocks[b.id].n} ${b.t} ${D.lang === 'ar' ? 'سم' : 'cm'}` : D.blocks[b.id].n, net: up(b.net), tot: up(b.net * k, LOT), roof: up(b.roof) }));
  const slab = Math.max(0, val('roof') - val('void')) * n; if (slab) { const h = slab * 10; rows.push({ id: 'hourdi', name: D.hourdi, net: up(h), tot: up(h * k, LOT) }); }
  const wall = up(bag(wet) * k), plas = up(bag(pl) * k);
  return { rows, bags: { net: up(bag(wet + pl)), tot: wall + plas, wall, plas }, sand: { net: Math.ceil(sand * 10) / 10, tot: Math.ceil(sand * k * 10) / 10 }, waste: val('waste'), A, n, len: { ext: val('ext') * n, int: val('int') * n, par: val('ph') ? val('ext') : 0, top: val('top') } };
};
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]);
let last = null;
const calc = () => {
  const r = (last = work()), on = r.rows.length > 0; $('[data-w]').textContent = `${r.waste}%`; $('[data-empty]').hidden = on; $('[data-res]').hidden = !on; if (!on) return;
  const J = D.lang === 'ar' ? '، ' : ', ', N = r.n === 1 ? L.st[0] : r.n === 2 ? L.st[1] : fill(r.n < 11 ? L.st[2] : L.st[3], { n: r.n }); r.scope = `${N}: ${[['ext', L.p.ext], ['int', L.p.int], ['par', L.p.par], ['top', L.p.top]].filter(([k]) => r.len[k]).map(([k, t]) => `${t} ${nf.format(r.len[k])} ${D.m}`).join(J)}`;
  $('[data-scope]').textContent = r.scope; $('[data-split]').textContent = r.bags.plas ? fill(L.split, { a: nf.format(r.bags.wall), b: nf.format(r.bags.plas) }) : L.split1; const thin = val('roof') > 150 && val('int') < 0.3 * val('roof'); $('[data-thin]').hidden = !thin;
  $('[data-bags]').textContent = nf.format(r.bags.tot); const rows = [...r.rows, { name: L.sand, net: r.sand.net, tot: r.sand.tot, s: 1 }], ul = $('[data-rows]'); ul.replaceChildren(...rows.map((x) => { const li = document.createElement('li'); const b = document.createElement('b'), st = document.createElement('strong'), sp = document.createElement('span'); b.textContent = x.name; st.textContent = nf.format(x.tot); sp.textContent = [`${L.net} ${nf.format(x.net)}`, `${L.reserve} ${nf.format(x.tot - x.net)}`, ...(x.roof ? [`${L.onRoof} ${nf.format(x.roof)}`] : [])].join(J); li.append(b, st, sp); return li; }));
};
form.addEventListener('input', calc);
$('[data-addall]').addEventListener('click', () => { const q = {}; last.rows.forEach((r) => (q[r.id] = (q[r.id] || 0) + r.tot)); q.bags = last.bags.tot; q.sand = Math.max(1, Math.ceil(last.sand.tot)); window.tatco.add(q); });
$('[data-wa]').addEventListener('click', () => { const r = last, f = L.f, ln = [L.msgH, '', r.scope, '', ...r.rows.map((x) => `- ${x.name}: ${nf.format(x.tot)}`), `- ${L.bags}: ${nf.format(r.bags.tot)}`, `- ${L.sand}: ${nf.format(r.sand.tot)}`, '', `${L.msgW} ${r.waste}%.`, `${f.ht}: ${val('ht')} ${D.m}`, ...(pages.length && !pg().demo ? [L.attach] : [])]; window.tatco.send(ln.join('\n')); });

// ---------- opening a file
const status = (text, notes = [], bad = false) => { const s = $('[data-status]'); s.hidden = !text; s.classList.toggle('bad', bad); $('p', s).textContent = text || ''; $('ul', s).replaceChildren(...notes.slice(0, 7).map((n) => { const li = document.createElement('li'); li.textContent = n; return li; })); };
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const shrink = (src, w, h) => { const k = Math.min(1, 2400 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); return c; };
const page = (c) => ({ src: c.toDataURL('image/jpeg', 0.84), w: c.width, h: c.height, mpp: 0, lines: [] });
// the written text of a sheet, line by line; Arabic comes out of a PDF in drawing order and is turned back
const words = async (p) => {
  const rows = new Map(); let big = [0, '']; (await p.getTextContent()).items.forEach((i) => { if (!i.str) return; const [a, b, , , x, y] = i.transform, h = Math.hypot(a, b) || 1; if (Math.abs(b) > Math.abs(a) && !/\d/.test(i.str)) return; const k = Math.round(y / 2), r = rows.get(k) || rows.set(k, []).get(k); if (!r.some((q) => q.s === i.str && Math.abs(q.x - x) < h * 0.1)) r.push({ x, w: i.width, h, s: i.str }); });
  const out = [...rows.values()].map((r) => { r.sort((a, b) => a.x - b.x); const ar = r.some((q) => /[\u0600-\u06ff\ufb50-\ufeff]/.test(q.s)); let t = ''; r.forEach((q, i) => { const g = i && q.x - r[i - 1].x - r[i - 1].w > q.h * 0.18 ? (q.x - r[i - 1].x - r[i - 1].w > q.h * 1.2 ? ' | ' : ' ') : ''; t = ar ? q.s + g + t : t + g + q.s; }); if (ar) t = t.replace(/[()]/g, (q) => (q === '(' ? ')' : '(')); t = t.normalize('NFKC').replace(/ {2,}/g, ' ').trim(); const h = Math.max(...r.map((q) => q.h)); if (h > big[0] && t.length > 3) big = [h, t]; return t; }).filter(Boolean);
  // some programs store Arabic back to front: a word can end in "ال" reversed or start with ة only then
  const bad = (out.join(' ').match(/(^|[\s\d.])ة[\u0621-\u064a]|[\u0621-\u064a]لا(?=$|[\s:|])/g) || []).length, fine = (out.join(' ').match(/(^|\s)ال[\u0621-\u064a]|[\u0621-\u064a]ة(?=$|[\s:|])/g) || []).length;
  if (bad > fine) { const back = (x) => x.replace(/[\u0621-\u0652]+(?: +[\u0621-\u0652]+)*/g, (q) => [...q].reverse().join('')); out.forEach((l, i) => (out[i] = back(l))); big[1] = back(big[1]); }
  const t = out.join('\n'), rooms = (t.match(/غرف|نوم|مجلس|مطبخ|حمام|صالة|مدخل|bed|kitchen|bath|majlis|living|hall/gi) || []).length; return { t, big: big[1], rank: Math.min(rooms, 8) + (/سطح|roof/i.test(big[1]) ? 3 : 0) + (/مسقط|دور|floor|plan/i.test(big[1]) ? 6 : 0) - (/واجه|قطاع|موقع عام|الموقع|elevation|section|site/i.test(big[1]) ? 12 : 0) };
};
const fromPdf = async (f) => {
  const [lib, w] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]); lib.GlobalWorkerOptions.workerSrc = w.default;
  const task = lib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }), doc = await task.promise, out = [], N = Math.min(24, doc.numPages), info = [];
  for (let i = 1; i <= N; i++) info.push({ i, ...(await words(await doc.getPage(i)).catch(() => ({ t: '', big: '', rank: 0 }))) });
  // up to four sheets are shown, floor plans first; the text of the others still goes to the reader
  const plans = info.filter((p) => p.rank >= 0), pool = N > 4 && plans.length ? plans : info, keep = pool.length <= 4 ? pool : [...pool].sort((a, b) => b.rank - a.rank || a.i - b.i).slice(0, 4).sort((a, b) => a.i - b.i);
  for (const { i } of keep) { const p = await doc.getPage(i), v = p.getViewport({ scale: 1 }), s = 2400 / Math.max(v.width, v.height), vp = p.getViewport({ scale: s }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp, background: '#fff' }).promise; out.push({ ...page(c), no: i }); c.width = 0; }
  const seen = new Set(); text += info.map((p) => `[${p.i}] ${p.t.split('\n').filter((l) => !seen.has(l) && (l.length < 9 || seen.add(l))).join('\n')}`).join('\n\n'); task.destroy(); return out;
};
const open = async (files) => {
  const fs = [...files].slice(0, 4); if (!fs.length) return; status(''); root.classList.add('wait'); const out = []; text = '';
  try { for (const f of fs) { if (out.length >= 4) break; if (/\.(dwg|dxf|rvt)$/i.test(f.name)) throw new Error('cad'); const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name); if (!pdf && !/^image\/(png|jpe?g|webp)$/.test(f.type)) throw new Error('type'); if (pdf) out.push(...await fromPdf(f)); else { const u = URL.createObjectURL(f), i = await load(u); out.push(page(shrink(i, i.naturalWidth, i.naturalHeight))); URL.revokeObjectURL(u); } } }
  catch (e) { root.classList.remove('wait'); status(e.message === 'cad' ? L.errCad : e.message === 'type' ? L.errType : L.errOpen, [], true); if (!['cad', 'type'].includes(e.message)) console.warn(e); return; }
  root.classList.remove('wait'); pages = out.slice(0, 4); ['ext', 'int', 'oe', 'oi', 'roof', 'void', 'top'].forEach((n) => (form.elements[n].value = '')); form.elements.n.value = 1; calc(); show(0); if (D.url) read(); else set('scale', L.hint.start);
};
const show = (i) => {
  at = i; cur = []; $('[data-drop]').hidden = true; view.hidden = false; $('[data-tools]').hidden = false; $('[data-change]').hidden = false; const r = $('[data-read]'); if (r) r.hidden = !!pg().demo; root.classList.add('has'); img.src = pg().src; ink.setAttribute('viewBox', `0 0 ${pg().w} ${pg().h}`); move.style.width = `${pg().w}px`; move.style.height = `${pg().h}px`; fit(); draw();
  $('[data-pages]').replaceChildren(...(pages.length > 1 ? pages.map((_, j) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${L.page} ${pages[j].no || j + 1}`; b.setAttribute('aria-pressed', j === at); b.onclick = () => { show(j); set(pg().mpp ? 'ext' : 'scale'); }; return b; }) : []));
};

// ---------- moving, zooming, tracing
const put = () => { move.style.transform = `translate3d(${z.x}px,${z.y}px,0) scale(${z.k})`; ink.style.setProperty('--k', 1 / z.k); };
const fit = () => { const w = view.clientWidth, h = view.clientHeight, k = Math.min(w / pg().w, h / pg().h) * 0.96; z = { k, x: (w - pg().w * k) / 2, y: (h - pg().h * k) / 2, min: k }; put(); };
const zoom = (f, cx = view.clientWidth / 2, cy = view.clientHeight / 2) => { const k = Math.max(z.min * 0.8, Math.min(z.min * 12, z.k * f)); z.x = cx - (cx - z.x) * (k / z.k); z.y = cy - (cy - z.y) * (k / z.k); z.k = k; put(); draw(); };
const NS = 'http://www.w3.org/2000/svg', el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; }, P = (l) => l.map((p) => p.map((v) => v.toFixed(1)).join()).join(' ');
const draw = () => {
  const p = pg(), u = 1 / z.k, T = p.mpp ? Math.max(0.2 / p.mpp, 5 * u) : 6 * u, kids = [];
  p.lines.forEach((l) => { if (l.k === 'roof') { kids.push(el('polygon', { points: P(l.p), class: 'rf', 'stroke-width': 2 * u })); return; } const t = l.k === 'ext' ? T : T * 0.75, b = 0.4 / p.mpp, g = 0.01 / p.mpp, big = b * z.k > 7; kids.push(el('polyline', { points: P(l.p), class: 'mo', 'stroke-width': t })); kids.push(el('polyline', { points: P(l.p), class: l.k, 'stroke-width': t, ...(big ? { 'stroke-dasharray': `${b - Math.max(0, 1.3 * u - g)} ${Math.max(g, 1.3 * u)}` } : {}) })); });
  if (cur.length) { kids.push(el('polyline', { points: P(cur), class: 'cu', 'stroke-width': 2.5 * u })); cur.forEach(([x, y]) => kids.push(el('circle', { cx: x, cy: y, r: 6 * u, class: 'dt', 'stroke-width': 2.5 * u }))); } ink.replaceChildren(...kids); endB.hidden = !(cur.length > 1 && mode !== 'scale');
};
const set = (m, text) => { if (['ext', 'int', 'roof'].includes(m) && !pg().mpp) { m = 'scale'; text = L.hint.need + ' ' + L.hint.scale; } finish(); mode = m; cur = []; lenBox.hidden = true; $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m)); hint.textContent = text || L.hint[m]; view.dataset.m = m; draw(); };
const plen = (l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), area = (l) => Math.abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const sum = () => { ['ext', 'int', 'roof'].forEach((k) => { let t = 0, any = false; pages.forEach((p) => p.lines.filter((l) => l.k === k).forEach((l) => { any = true; t += k === 'roof' ? area(l.p) * p.mpp ** 2 : plen(l.p) * p.mpp; })); if (any) form.elements[k].value = +t.toFixed(1); else if (form.elements[k].dataset.m) form.elements[k].value = ''; form.elements[k].dataset.m = any ? 1 : ''; }); if (form.elements.roof.value) $('.pl-f details').open = true; calc(); };
const finish = () => { if (cur.length > (mode === 'roof' ? 2 : 1) && ['ext', 'int', 'roof'].includes(mode)) { pg().lines.push({ k: mode, p: cur }); cur = []; sum(); draw(); return true; } cur = []; return false; };
const tap = (cx, cy) => {
  let p = [(cx - z.x) / z.k, (cy - z.y) / z.k]; if (mode === 'pan' || p[0] < 0 || p[1] < 0 || p[0] > pg().w || p[1] > pg().h) return; const near = 13 / z.k;
  const all = [...pg().lines.flatMap((l) => l.p), ...cur], hit = all.find((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < near); if (hit) p = [...hit]; else if (cur.length) { const q = cur[cur.length - 1], dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]); if (dy < dx * 0.09) p[1] = q[1]; else if (dx < dy * 0.09) p[0] = q[0]; }
  if (mode === 'scale') { if (cur.length > 1) cur = []; cur.push(p); if (cur.length === 2 && plen(cur) > 4) { hint.textContent = L.hint.len; lenBox.hidden = false; $('input', lenBox).value = ''; $('input', lenBox).focus({ preventScroll: true }); } } else { const shut = mode !== 'int' && cur.length > 2 && hit && hit[0] === cur[0][0] && hit[1] === cur[0][1]; if (cur.length && hit && cur[cur.length - 1][0] === p[0] && cur[cur.length - 1][1] === p[1]) { finish(); return; } if (!(shut && mode === 'roof')) cur.push(p); if (shut) finish(); } draw();
};
const use = () => { const m = parseFloat($('input', lenBox).value); if (!(m > 0) || cur.length < 2) return $('input', lenBox).focus(); pg().mpp = m / plen(cur); cur = []; sum(); set('ext'); };
const pts = new Map(); let down = null, pinch = 0; const loc = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
view.addEventListener('pointerdown', (e) => { if (busy) return; view.setPointerCapture(e.pointerId); pts.set(e.pointerId, loc(e)); if (pts.size === 1) down = { p: loc(e), moved: false }; else { down && (down.moved = true); const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
view.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; const old = pts.get(e.pointerId), n = loc(e); if (pts.size === 1 && down) { if (!down.moved && Math.hypot(n[0] - down.p[0], n[1] - down.p[1]) < 7) return; down.moved = true; z.x += n[0] - old[0]; z.y += n[1] - old[1]; pts.set(e.pointerId, n); put(); return; } pts.set(e.pointerId, n); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 10) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; } });
const lift = (e) => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (!pts.size && down) { if (!down.moved && e.type === 'pointerup') tap(...loc(e)); down = null; } }; view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
view.addEventListener('wheel', (e) => { if (!pages.length) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0016), ...loc(e)); }, { passive: false });
$$('[data-mode]').forEach((b) => b.addEventListener('click', () => set(b.dataset.mode))); $$('[data-zoom]').forEach((b) => b.addEventListener('click', () => zoom(+b.dataset.zoom > 0 ? 1.4 : 1 / 1.4))); endB.addEventListener('click', () => { finish(); draw(); }); $('[data-undo]').addEventListener('click', () => { if (cur.length) { cur.pop(); lenBox.hidden = true; } else { pg().lines.pop(); sum(); } draw(); }); $('[data-use]').addEventListener('click', use); $('input', lenBox).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); use(); } });
new ResizeObserver(() => { if (pages.length) { fit(); draw(); } }).observe(view);

// ---------- reading with AI
// the walls as drawn, from the sheets that show a full floor
const onDrawing = async (area) => {
  if (!(area > 0)) return null; const got = []; for (const p of pages) { try { const c = document.createElement('canvas'); c.width = p.w; c.height = p.h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(await load(p.src), 0, 0); const r = measure(x, p.w, p.h, area); c.width = 0; if (r) got.push(r); } catch (e) { console.warn(e); } }
  if (!got.length) return null; const top = Math.max(...got.map((r) => r.len)), full = got.filter((r) => r.len > top * 0.6); return { len: full.reduce((s, r) => s + r.len, 0) / full.length, cm: full.find((r) => r.len === top).cm };
};
const apply = async (j) => {
  // the reader gives totals for the whole building; the form holds one storey and the number of storeys
  const n = Math.max(1, j.storeys || 1), plan = j.storeys ? await onDrawing(j.roof_m2 / n) : null, room = j.internal_wall_m / n, drawn = plan && plan.len > room * 1.03 && plan.len < Math.max(room * 1.9, j.roof_m2 / n * 0.75); if (drawn) j.internal_wall_m = plan.len * n; if (plan && !j.internal_wall_cm && [10, 15, 20].includes(plan.cm)) j.internal_wall_cm = plan.cm;
  const q = (v) => +(v / n).toFixed(2), F = { ext: q(j.external_wall_m), int: q(j.internal_wall_m), oe: q(j.external_openings_m2), oi: q(j.internal_openings_m2), roof: q(j.roof_m2), void: q(j.voids_m2), top: j.rooftop_wall_m, ph: j.parapet_m, fence: j.fence_m, ht: j.clear_height_m }, own = [];
  Object.entries(F).forEach(([k, v]) => { if (v > 0) { form.elements[k].value = v; form.elements[k].dataset.m = ''; } }); form.elements.n.value = n; if (!j.storeys) form.elements.ph.value = 0; if (F.roof || F.fence || F.top) $('.pl-f details').open = true;
  if (j.internal_wall_cm) { const s = form.elements.intB, o = [...s.options], hit = o.find((x) => x.value === `red-${j.internal_wall_cm}0`) || o.find((x) => x.value.endsWith(`|${j.internal_wall_cm}`)); if (hit) { s.value = hit.value; own.push(fill(L.nThick, { t: j.internal_wall_cm })); } } else own.push(L.nThin);
  if (!j.parapet_m && val('ph')) own.push(fill(L.nPar, { h: val('ph') })); if (!j.rooftop_wall_m) own.push(L.nTop); if (drawn) own.push(L.nDrawn); else if (j.filled) own.push(L.nFill);
  calc(); status(L.ok[j.confidence] || L.ok.low, [...own, ...(j.assumptions || [])], j.confidence === 'low'); $('.pl-r').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
const read = async () => {
  if (busy || !pages.length) return; const say = $('[data-reading]'); let i = 0, good = false; status(''); view.classList.add('on'); say.hidden = false; say.textContent = L.reading[0]; const tm = setInterval(() => (say.textContent = L.reading[++i % L.reading.length]), 3200); busy = new AbortController(); const cut = setTimeout(() => busy?.abort(), 240000); $('[data-read]').textContent = L.again;
  try {
    const r = await fetch(D.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang: D.lang, images: pages.map((p) => p.src.split(',')[1]), text: text.slice(0, 15000) }), signal: busy.signal }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error === 'daily' ? 'daily' : r.status === 429 || r.status === 503 ? 'busy' : 'net'); if (!j.is_plan) { status(L.notPlan, [], true); return; }
    await apply(j); good = true;
  } catch (e) { status(e.message === 'daily' ? L.errDay : e.message === 'busy' ? L.errBusy : L.errNet, [], true); $('[data-other]').open = true; } finally { clearInterval(tm); clearTimeout(cut); busy = null; view.classList.remove('on'); say.hidden = true; set(good || pg().mpp ? 'pan' : 'scale', good || pg().mpp ? '' : L.hint.start); }
};
$('[data-read]')?.addEventListener('click', read);

// ---------- a reply from another AI app: the visitor copies our prompt, sends it with the plan there, and pastes the answer here
const box = $('[data-paste]'), ask = $('[data-prompt]'), note = $('[data-pnote]'), tell = (t, bad) => { note.textContent = t; note.classList.toggle('bad', !!bad); };
$('[data-copy]').addEventListener('click', async (e) => { const b = e.currentTarget; let ok = true; try { await navigator.clipboard.writeText(ask.value); } catch { ask.focus({ preventScroll: true }); ask.select(); ok = document.execCommand('copy'); } b.lastChild.textContent = ok ? L.ask.copied : L.ask.manual; setTimeout(() => (b.lastChild.textContent = L.ask.copy), 2600); });
const reply = (t) => {
  t = t.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[“”„]/g, '"').replace(/\u00a0/g, ' '); const i = t.indexOf('{'), j = t.lastIndexOf('}'); if (i < 0 || j < i) return null;
  t = t.slice(i, j + 1); for (const x of [t, t.replace(/\/\/[^\n"]*$/gm, '').replace(/،/g, ',').replace(/,\s*([}\]])/g, '$1')]) { try { return JSON.parse(x); } catch { /* try the tidied text */ } } return null;
};
const take = async () => {
  if (!box.value.trim()) { tell(L.ask.empty, true); box.focus(); return; } const o = reply(box.value); if (!o || JSON.stringify(o) === JSON.stringify(reply(ask.value))) { tell(L.ask.bad, true); return; } /* our own example is not an answer */ const j = clean({ is_plan: true, confidence: 'medium', ...o });
  if (!j.is_plan || !j.storeys || !j.internal_wall_m) { tell(L.ask.few, true); return; } $('[data-other]').querySelectorAll('.bad').forEach((x) => x.classList.remove('bad')); await apply(j); tell(L.ask.done);
};
$('[data-take]').addEventListener('click', take); box.addEventListener('paste', () => setTimeout(() => reply(box.value) && take(), 60));

// ---------- a sample plan, drawn from the same walls it measures
const demo = async () => {
  const W = 14, H = 11, S = 110, M = 190, ex = [[0, 0], [W, 0], [W, H], [0, H], [0, 0]], iv = [[[5, 0], [5, 4.6]], [[0, 4.6], [3.6, 4.6]], [[9.4, 0], [9.4, 4.6]], [[9.4, 4.6], [14, 4.6]], [[0, 7], [5.8, 7]], [[5.8, 7], [5.8, 11]], [[9.4, 7], [14, 7]], [[9.4, 7], [9.4, 11]]], w = W * S + M * 2, h = H * S + M * 2, X = (v) => M + v * S;
  const door = (x, y, v) => (v ? `<path d="M${X(x)} ${X(y)}v${0.9 * S}" stroke="#fff" stroke-width="30"/><path d="M${X(x)} ${X(y)}h${0.9 * S}a${0.9 * S} ${0.9 * S} 0 0 1 -${0.9 * S} ${0.9 * S}" stroke-width="2.5"/>` : `<path d="M${X(x)} ${X(y)}h${0.9 * S}" stroke="#fff" stroke-width="30"/><path d="M${X(x)} ${X(y)}v${0.9 * S}a${0.9 * S} ${0.9 * S} 0 0 0 ${0.9 * S} -${0.9 * S}" stroke-width="2.5"/>`), win = (x, y, l, v) => `<path d="M${X(x)} ${X(y)}${v ? 'v' : 'h'}${l * S}" stroke="#fff" stroke-width="26"/><path d="M${X(x) - (v ? 11 : 0)} ${X(y) - (v ? 0 : 11)}${v ? 'v' : 'h'}${l * S}M${X(x) + (v ? 11 : 0)} ${X(y) + (v ? 0 : 11)}${v ? 'v' : 'h'}${l * S}M${X(x)} ${X(y)}${v ? 'v' : 'h'}${l * S}" stroke-width="2.5"/>`;
  const dim = (a, b, off, v) => { const p = off * S; return v ? `<path d="M${X(0) - p} ${X(a)}V${X(b)}m-12 0h24M${X(0) - p - 12} ${X(a)}h24" stroke-width="2"/><text transform="translate(${X(0) - p - 16} ${X((a + b) / 2)}) rotate(-90)">${(b - a).toFixed(2)}</text>` : `<path d="M${X(a)} ${X(0) - p}H${X(b)}m0-12v24M${X(a)} ${X(0) - p - 12}v24" stroke-width="2"/><text x="${X((a + b) / 2)}" y="${X(0) - p - 16}">${(b - a).toFixed(2)}</text>`; };
  const rooms = [[2.5, 2.4], [7.2, 5.9], [11.7, 2.4], [2.9, 9.1], [11.7, 9.1], [2, 5.9]], ln = (l) => `<polyline points="${l.map(([x, y]) => `${X(x)},${X(y)}`).join(' ')}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#fff"/><g fill="none" stroke="#2f3437" stroke-linejoin="miter" stroke-linecap="square"><g stroke-width="22">${ln(ex)}</g><g stroke-width="16">${iv.map(ln).join('')}</g><g stroke-linecap="butt">${win(1.5, 0, 2)}${win(10.7, 0, 2)}${win(6.2, 0, 2)}${win(1.8, 11, 2)}${win(10.7, 11, 2)}${win(0, 5.4, 0.8, 1)}${door(7.1, 11)}${door(5, 2.9, 1)}${door(9.4, 2.9, 1)}${door(5.8, 7.6, 1)}${door(9.4, 7.6, 1)}</g><g>${dim(0, 5, 0.75)}${dim(5, 9.4, 0.75)}${dim(9.4, 14, 0.75)}${dim(0, 14, 1.3)}${dim(0, 4.6, 0.75, 1)}${dim(4.6, 7, 0.75, 1)}${dim(7, 11, 0.75, 1)}</g></g><g font-family="Tahoma,Arial,sans-serif" fill="#2f3437" text-anchor="middle"><style>text{font:38px Tahoma,Arial,sans-serif;fill:#2f3437;stroke:none;text-anchor:middle}</style>${rooms.map(([x, y], i) => `<text x="${X(x)}" y="${X(y)}">${L.room[i]}</text>`).join('')}</g></svg>`;
  const i = await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`), p = page(shrink(i, w, h)), k = p.w / w, map = (l) => l.map(([x, y]) => [X(x) * k, X(y) * k]); p.demo = true; p.mpp = 1 / (S * k); pages = [p]; ['ext', 'int', 'oe', 'oi', 'roof', 'void', 'top'].forEach((n) => (form.elements[n].value = '')); status(''); show(0); set('pan');
  const seq = [{ k: 'ext', p: map(ex) }, ...iv.map((l) => ({ k: 'int', p: map(l) }))]; form.elements.oe.value = 18.5; form.elements.oi.value = 7.6; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; for (const s of seq) { if (pages[0] !== p) return; p.lines.push(s); sum(); draw(); if (!calm) await new Promise((r) => setTimeout(r, 170)); }
};
$('[data-demo]').addEventListener('click', demo); $('[data-pick]').addEventListener('click', () => file.click()); $('[data-change]').addEventListener('click', () => file.click()); file.addEventListener('change', () => { open(file.files); file.value = ''; });
const board = $('[data-board]'); ['dragenter', 'dragover'].forEach((n) => board.addEventListener(n, (e) => { e.preventDefault(); board.classList.add('ov'); })); ['dragleave', 'drop'].forEach((n) => board.addEventListener(n, (e) => { e.preventDefault(); board.classList.remove('ov'); })); board.addEventListener('drop', (e) => open(e.dataTransfer.files));
calc(); if (location.hash === '#demo') demo();
