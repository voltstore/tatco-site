const D = JSON.parse(document.getElementById('data').textContent), T = D.T, P = D.products;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nf = new Intl.NumberFormat('en-US'), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const store = { get() { try { return JSON.parse(localStorage.getItem('tatco-request') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('tatco-request', JSON.stringify(v)); } catch { /* private mode */ } } };
const th = (u) => u.replace('uploads/', 'uploads/_s/').replace(/\.\w+$/, '-480.webp');
const wa = (m) => `https://wa.me/${D.num}?text=${encodeURIComponent(m)}`;

// ---------- quote request
let req = store.get(); Object.keys(req).forEach((k) => { if (!P[k]) delete req[k]; });
const lines = () => Object.entries(req).map(([k, q]) => `- ${P[k].n} (${P[k].s})${q ? `، ${T.qty}: ${nf.format(q)}` : ''}`).join('\n').replaceAll('،', D.lang === 'ar' ? '،' : ',');
const renderReq = () => {
  const ks = Object.keys(req);
  $$('[data-count]').forEach((b) => { b.textContent = ks.length; b.hidden = !ks.length; });
  $$('.bl').forEach((ul) => { ul.innerHTML = ks.map((k) => `<li><img src="${th(P[k].i)}" alt=""><div><b>${esc(P[k].n)}</b><span>${esc(P[k].s)}</span></div><input type="number" min="0" inputmode="numeric" value="${req[k] || ''}" data-q="${k}" placeholder="${T.qty}" aria-label="${T.qty}"><button class="ic" data-rm="${k}" aria-label="${T.remove}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></li>`).join(''); });
  $$('.basket .em').forEach((e) => (e.hidden = ks.length > 0)); $$('.basket [data-send]').forEach((e) => (e.hidden = !ks.length)); $$('.qf-sel').forEach((e) => (e.hidden = !ks.length));
  $$('[data-add]:not([data-qtyfrom])').forEach((b) => b.classList.toggle('on', b.dataset.add in req));
  store.set(req);
};
const add = (k, q) => { req[k] = q ? (req[k] && !q ? req[k] : q) : req[k] || ''; renderReq(); };
document.addEventListener('input', (e) => { const k = e.target.dataset?.q; if (k) { req[k] = Math.max(0, parseInt(e.target.value, 10) || 0) || ''; store.set(req); } });

// ---------- dialogs
const open = (id) => { const d = document.getElementById(id); if (!d) return; $$('dialog[open]').forEach((x) => x.close()); d.showModal(); document.documentElement.classList.add('lock'); if (id === 'search') { const i = $('input', d); i.value = ''; find(''); i.focus(); } if (id === 'cmp') table(); };
$$('dialog').forEach((d) => { d.addEventListener('close', () => { if (!$('dialog[open]')) document.documentElement.classList.remove('lock'); }); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); });
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-open],[data-close],[data-add],[data-rm],[data-send],[data-lb]'); if (!t) return;
  if (t.dataset.open) open(t.dataset.open); else if ('close' in t.dataset) t.closest('dialog').close();
  else if (t.dataset.add) { const k = t.dataset.add; if ('qtyfrom' in t.dataset) { add(k, Math.max(1, parseInt($('[data-qty]').value, 10) || 1)); open('basket'); } else if (k in req) { delete req[k]; renderReq(); } else add(k); }
  else if (t.dataset.rm) { delete req[t.dataset.rm]; renderReq(); }
  else if ('send' in t.dataset) window.open(wa(`${T.greet}\n${lines()}`), '_blank', 'noopener');
  else if (t.dataset.lb) light(t);
});
const norm = (s) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ًٌٍَُِّْ]/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const match = (hay, q) => { const h = norm(hay); return norm(q).split(/\s+/).filter(Boolean).every((w) => (/^\d+$/.test(w) ? new RegExp(`(^|\\D)${w}(\\D|$)`).test(h) : h.includes(w))); };
const find = (q) => { const r = Object.values(P).filter((p) => match(`${p.n} ${p.c} ${p.s} ${p.use}`, q)); $('.sr').innerHTML = r.length ? r.map((p) => `<a href="${p.u}"><img src="${th(p.i)}" alt=""><b>${esc(p.n)}</b><span>${esc(p.s)}</span></a>`).join('') : `<p>${esc(T.noResults)}</p>`; };
$('#search input')?.addEventListener('input', (e) => find(e.target.value));

// ---------- photo viewer
let lb, group = [], at = 0;
const light = (b) => {
  group = $$('[data-lb]', b.closest('article, .ms, .pd-ph') || document).filter((x) => x.offsetParent !== null); at = group.indexOf(b);
  if (!lb) { lb = document.createElement('dialog'); lb.className = 'lb'; lb.innerHTML = `<button class="ic" data-close aria-label="${T.close}"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 5l14 14M19 5L5 19"/></svg></button><img alt=""><p></p><button class="nv pv" aria-label="${T.prev}"></button><button class="nv nx" aria-label="${T.next}"></button>`; document.body.append(lb); lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); }); lb.addEventListener('close', () => document.documentElement.classList.remove('lock')); $('.pv', lb).onclick = () => go(-1); $('.nx', lb).onclick = () => go(1); lb.addEventListener('keydown', (e) => { const r = document.dir === 'rtl' ? -1 : 1; if (e.key === 'ArrowRight') go(r); if (e.key === 'ArrowLeft') go(-r); }); let x0 = null; lb.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true }); lb.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) go((dx < 0 ? 1 : -1) * (document.dir === 'rtl' ? -1 : 1)); }); }
  go(0); lb.showModal(); document.documentElement.classList.add('lock');
};
const go = (d) => { at = (at + d + group.length) % group.length; const g = group[at]; $('img', lb).src = g.dataset.lb; $('p', lb).textContent = g.dataset.cap || ''; $$('.nv', lb).forEach((n) => (n.hidden = group.length < 2)); };

// ---------- catalogue: search, type, thickness, compare
const cat = $('[data-catalog]');
if (cat) {
  const cards = $$('.pc', cat), si = $('input[type=search]', cat), sel = $('select', cat), chips = $$('[data-type]', cat); const q = new URLSearchParams(location.search); let type = q.get('type') || '';
  const run = () => { let n = 0; cards.forEach((c) => { const ok = (!type || c.dataset.cat === type) && (!sel.value || c.dataset.thick.split(' ').includes(sel.value)) && match(c.dataset.find, si.value); c.hidden = !ok; n += ok; }); chips.forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === type)); $('[data-n]', cat).textContent = n; $('.none', cat).hidden = n > 0; $('[data-clear]', cat).hidden = !(type || sel.value || si.value); };
  chips.forEach((b) => b.addEventListener('click', () => { type = b.dataset.type; run(); })); si.addEventListener('input', run); sel.addEventListener('change', run); $('[data-clear]', cat).addEventListener('click', () => { type = si.value = sel.value = ''; run(); }); run();
  const on = $(`[data-type="${type}"]`, cat); if (type && on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  const bar = $('.cmpbar'); cat.addEventListener('change', (e) => { if (!e.target.dataset.cmp) return; const l = $$('[data-cmp]:checked', cat); if (l.length > 3) e.target.checked = false; const c = $$('[data-cmp]:checked', cat); bar.hidden = !c.length; $('ul', bar).innerHTML = c.map((x) => `<li><img src="${th(P[x.dataset.cmp].i)}" alt=""><span>${esc(P[x.dataset.cmp].n)}</span></li>`).join(''); $('button', bar).disabled = c.length < 2; });
}
function table() {
  const k = $$('[data-cmp]:checked').map((x) => x.dataset.cmp); const keys = [...new Set(k.flatMap((x) => P[x].specs.map((s) => s[0])))]; const row = (h, f) => `<tr><th scope="row">${esc(h)}</th>${k.map((x) => `<td>${esc(f(P[x]) || T.onQuote)}</td>`).join('')}</tr>`;
  $('.cmpt').innerHTML = `<table><thead><tr><td></td>${k.map((x) => `<th scope="col"><img src="${th(P[x].i)}" alt=""><a href="${P[x].u}">${esc(P[x].n)}</a></th>`).join('')}</tr></thead><tbody>${row(T.category, (p) => p.c)}${row(T.size, (p) => p.s)}${row(T.use, (p) => p.use)}${keys.map((h) => `<tr><th scope="row">${esc(h)}</th>${k.map((x) => `<td>${esc(P[x].specs.find((s) => s[0] === h)?.[1] || '—')}</td>`).join('')}</tr>`).join('')}${row(T.weight, (p) => p.w)}${row(T.pallet, (p) => p.pl)}${row(T.stockL, (p) => p.st)}<tr><th></th>${k.map((x) => `<td><button class="btn line" data-add="${x}">${T.add}</button></td>`).join('')}</tr></tbody></table>`; renderReq();
}

// ---------- calculators
const num = (f, n) => Math.max(0, parseFloat(f.elements[n]?.value) || 0);
const drawWall = (cv, len, hgt, open, tone) => {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const r = Math.min(2, devicePixelRatio || 1); cv.width = w * r; cv.height = h * r; const x = cv.getContext('2d'); x.scale(r, r); if (!len || !hgt) return;
  const k = Math.min((w - 2) / len, (h - 14) / hgt); const W = len * k, H = hgt * k, ox = (w - W) / 2, oy = h - 6 - H; const bw = 0.41 * k, bh = 0.21 * k; x.save(); x.beginPath(); x.rect(ox, oy, W, H); x.clip(); x.fillStyle = tone[0]; x.fillRect(ox, oy, W, H); const lw = Math.max(0.5, Math.min(1.6, bh * 0.09));
  let s = 3; const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647); const rows = Math.ceil(hgt / 0.21); if (bw > 3) for (let j = 0; j < rows; j++) for (let i = -1; i < len / 0.41 + 1; i++) { x.fillStyle = tone[1 + ((rn() * 3) | 0)]; x.fillRect(ox + (i + (j % 2) / 2) * bw + lw / 2, oy + H - (j + 1) * bh + lw / 2, bw - lw, bh - lw); } else { x.fillStyle = tone[2]; x.fillRect(ox, oy, W, H); }
  if (open > 0 && open < len * hgt * 0.9) { const oh = Math.min(hgt * 0.72, open > 2.4 ? 1.4 : 2.1), owm = Math.min(len * 0.8, open / oh); x.fillStyle = '#ED7D31'; x.fillRect(ox + W * 0.62 - (owm * k) / 2, oy + H - (oh === 1.4 ? Math.min(hgt - 1.5, 0.9) * k : 0) - oh * k, owm * k, oh * k); } x.restore(); x.fillStyle = '#2f3437'; x.fillRect(0, h - 6, w, 2);
};
const TONE = { clay: ['#f0dccf', '#b4532e', '#a94c29', '#bd5b35'], basalt: ['#d9d9d9', '#55585a', '#4b4e50', '#5f6264'], concrete: ['#efefec', '#a5a6a3', '#9a9b98', '#afb0ad'] };
$$('[data-calc]').forEach((box) => {
  const f = $('form', box), kind = box.dataset.calc, cv = $('canvas', box); let result = {};
  if (kind === 'wall') { const b = new URLSearchParams(location.search).get('block'); if (b && [...f.elements.block.options].some((o) => o.value === b)) f.elements.block.value = b; }
  const run = () => {
    if (kind === 'wall') { const L = num(f, 'len'), H = num(f, 'hgt'), net = Math.max(0, L * H - num(f, 'open')); const n = Math.ceil(net / (0.41 * 0.21)), tot = Math.ceil((net / (0.41 * 0.21)) * (1 + num(f, 'waste') / 100)); $('[data-out]', box).textContent = nf.format(tot); $('[data-sub]', box).textContent = `${T.netArea}: ${nf.format(+net.toFixed(2))} ${T.m2}${D.lang === 'ar' ? '، ' : ', '}${T.withWaste}: ${nf.format(tot - n)} ${T.blocks}`; const k = f.elements.block.value; result = { [k]: tot }; drawWall(cv, L, H, num(f, 'open'), k === 'volcanic' ? TONE.basalt : k.startsWith('cement') ? TONE.concrete : TONE.clay); }
    if (kind === 'mortar') { const w = f.elements.work.value, a = num(f, 'area'); $$('[data-for]', box).forEach((l) => (l.hidden = l.dataset.for !== w)); const t = +f.elements.thick.value / 100; const wet = w === 'wall' ? a * t * (1 - (0.4 * 0.2) / (0.41 * 0.21)) : a * (num(f, 'pt') / 100) * +f.elements.faces.value; const dry = wet * 1.3 * (1 + num(f, 'waste') / 100), m = +f.elements.mix.value; const bags = Math.ceil(dry / (1 + m) / 0.035 - 1e-9), sand = (dry * m) / (1 + m); $('[data-bags]', box).textContent = nf.format(bags); $('[data-sand]', box).textContent = nf.format(+sand.toFixed(2)); result = { bags, sand: Math.max(1, Math.ceil(sand)) }; }
    if (kind === 'slab') { const a = num(f, 'area'), rib = +f.elements.rib.value / 100, per = 1 / ((0.4 + rib) * 0.2), tot = Math.ceil(a * per * (1 + num(f, 'waste') / 100) - 1e-9); $('[data-out]', box).textContent = nf.format(tot); $('[data-sub]', box).textContent = `${T.perM}: ${per.toFixed(1)}`; result = { hourdi: tot }; const w = cv.clientWidth, h = cv.clientHeight; if (w) { const r = Math.min(2, devicePixelRatio || 1); cv.width = w * r; cv.height = h * r; const x = cv.getContext('2d'); x.scale(r, r); const k = 74, by = h - 18; x.fillStyle = '#d3d4d1'; x.fillRect(0, by - 0.27 * 2 * k, w, 0.27 * 2 * k); const st = (0.4 + rib) * 2 * k; for (let cx = (w % st) / 2 - st / 2; cx < w + st; cx += st) { const q = 2 * k; const pt = [[-0.176, 0], [0.176, 0], [0.176, 0.05], [0.2, 0.05], [0.2, 0.135], [0.158, 0.2], [-0.158, 0.2], [-0.2, 0.135], [-0.2, 0.05], [-0.176, 0.05]]; x.fillStyle = '#b4532e'; x.beginPath(); pt.forEach(([a1, b1], i) => (i ? x.lineTo(cx + a1 * q, by - b1 * q) : x.moveTo(cx + a1 * q, by - b1 * q))); x.fill(); x.fillStyle = '#6e2d17'; for (let i = -3; i < 4; i++) for (let j = 0; j < 3; j++) { if (j === 2 && Math.abs(i) === 3) continue; x.fillRect(cx + (i * 0.047 - 0.018) * q, by - (0.015 + j * 0.06 + 0.048) * q, 0.036 * q, 0.048 * q); } x.fillStyle = '#2f3437'; [-0.03, 0.03].forEach((d) => { x.beginPath(); x.arc(cx + st / 2 + d * q, by - 0.04 * q, 2.6, 0, 7); x.fill(); }); } x.fillStyle = '#2f3437'; x.fillRect(0, by, w, 2); } }
  };
  f.addEventListener('input', run); addEventListener('resize', run); box.run = run; run(); document.fonts?.ready.then(run);
  $('[data-calc-add]', box).addEventListener('click', () => { Object.entries(result).forEach(([k, q]) => { if (P[k] && q) req[k] = q; }); renderReq(); open('basket'); });
});
const tabs = $('[data-tabs]');
if (tabs) { const bt = $$('[role=tab]', tabs); const pick = (k, foc) => { bt.forEach((b) => { const s = b.getAttribute('aria-controls') === k; b.setAttribute('aria-selected', s); b.tabIndex = s ? 0 : -1; if (s && foc) b.focus(); const p = document.getElementById(b.getAttribute('aria-controls')); p.hidden = !s; if (s) $('[data-calc]', p).run(); }); }; bt.forEach((b, i) => { b.addEventListener('click', () => pick(b.getAttribute('aria-controls'))); b.addEventListener('keydown', (e) => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) pick(bt[(i + d * (document.dir === 'rtl' ? 1 : -1) + bt.length) % bt.length].getAttribute('aria-controls'), true); }); }); const h = location.hash.slice(1); if (['wall', 'mortar', 'slab'].includes(h)) { pick(h); requestAnimationFrame(() => scrollTo(0, 0)); } }

window.tatco = { add: (o) => { Object.entries(o).forEach(([k, q]) => { if (P[k] && q) req[k] = q; }); renderReq(); open('basket'); }, send: (m) => window.open(wa(m), '_blank', 'noopener') };

// ---------- quote form
$$('[data-quote]').forEach((f) => {
  const text = () => { const v = Object.fromEntries(new FormData(f)); return [T.greet, lines(), v.what?.trim(), '', `${T.name}: ${v.name.trim()}`, `${T.phone}: ${v.phone.trim()}`, v.city?.trim() && `${T.city}: ${v.city.trim()}`, v.notes?.trim() && `${T.notes}: ${v.notes.trim()}`].filter((x) => x !== undefined && x !== false && !(x === '' && 0)).join('\n').replace(/\n{3,}/g, '\n\n'); };
  const err = (n, m) => { const i = f.elements[n]; i.setAttribute('aria-invalid', !!m); i.parentElement.querySelector('em').textContent = m || ''; return !m; };
  const ok = () => { const p = norm(f.elements.phone.value).replace(/[\s()-]/g, ''); const a = err('name', f.elements.name.value.trim() ? '' : T.errName), b = err('phone', /^(\+?966|0)?5\d{8}$/.test(p) || /^\+\d{8,15}$/.test(p) ? '' : T.errPhone); if (!a || !b) $('[aria-invalid=true]', f).focus(); return a && b; };
  f.addEventListener('submit', (e) => { e.preventDefault(); if (ok()) window.open(wa(text()), '_blank', 'noopener'); }); $('[data-mail]', f)?.addEventListener('click', () => { if (ok()) location.href = `mailto:${D.email}?subject=${encodeURIComponent(T.basket)}&body=${encodeURIComponent(text())}`; });
});

// ---------- small things
$$('.ba input').forEach((i) => i.addEventListener('input', () => i.parentElement.style.setProperty('--x', `${i.value}%`)));
const gl = $('[data-gallery]'); if (gl) $$('.chips button', gl).forEach((b) => b.addEventListener('click', () => { $$('.chips button', gl).forEach((x) => x.setAttribute('aria-pressed', x === b)); $$('.ms button', gl).forEach((x) => (x.hidden = !!b.dataset.g && x.dataset.g !== b.dataset.g)); }));
const wk = $('.works'); if (wk) { const as = $$('ol a', wk), im = $$('.wk-p img', wk); as.forEach((a, i) => ['pointerenter', 'focus'].forEach((n) => a.addEventListener(n, () => { as.forEach((x) => x.classList.toggle('on', x === a)); im.forEach((x, j) => x.classList.toggle('on', j === i)); }))); }
const hd = $('.hd'); if (hd) { const f = () => hd.classList.toggle('sc', scrollY > 8); addEventListener('scroll', f, { passive: true }); f(); }
renderReq();

// ---------- 3D, loaded only where it is used
const gpu = (() => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } })();
const hero = $('[data-hero]'); if (hero) { const flat = () => { hero.classList.add('flat'); const i = $('.poster img', hero); i.src = matchMedia('(max-width:759px)').matches ? i.dataset.m : i.dataset.d; }; if (gpu) import('./yard.js').then((m) => m.mount(hero)).catch((e) => { console.warn(e); flat(); }); else flat(); }
// the product model loads when it is asked for; on a computer it loads by itself once the page is idle
$$('.viewer[data-model]').forEach((v) => {
  if (!gpu) { v.classList.add('flat'); return; } const b = $('.v3d', v); let started; const net = navigator.connection || {};
  const start = (set) => (started ||= (v.classList.add('busy'), b && (b.querySelector('span').textContent = T.loading3d), import('./viewer3d.js').then((m) => { m.mountViewer(v); v.classList.remove('busy'); if (set) $(`[data-set="${set}"]`, v).click(); }).catch(() => { v.classList.remove('busy'); v.classList.add('flat'); })));
  b?.addEventListener('click', () => start()); $$('[data-set]', v).forEach((x) => x.addEventListener('click', () => start(x.dataset.set), { once: true }));
  if (matchMedia('(hover:hover) and (min-width:1000px)').matches && !net.saveData) (window.requestIdleCallback || ((f) => setTimeout(f, 800)))(() => start(), { timeout: 2500 });
});
