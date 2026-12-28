// Measures internal walls on the drawing itself: walls drawn as solid strips are found by their thickness, then turned into metres
// with the storey area the reader gave. Returns null when the walls are not drawn solid, so the room sizes stay in charge.
export const measure = (ctx, w, h, area) => {
  const px = ctx.getImageData(0, 0, w, h).data, N = w * h, on = new Uint8Array(N); for (let i = 0, j = 0; i < N; i++, j += 4) if (px[j] * 0.3 + px[j + 1] * 0.59 + px[j + 2] * 0.11 < 165) on[i] = 1;
  // length of the dark run through each pixel, across and down
  const H = new Uint16Array(N), V = new Uint16Array(N);
  for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w;) { if (!on[i + x]) { x++; continue; } let e = x; while (e < w && on[i + e]) e++; H.fill(e - x, i + x, i + e); x = e; }
  for (let x = 0; x < w; x++) for (let y = 0; y < h;) { if (!on[y * w + x]) { y++; continue; } let e = y; while (e < h && on[e * w + x]) e++; for (let k = y; k < e; k++) V[k * w + x] = e - y; y = e; }
  const strip = (i, lo, hi, long) => { const a = H[i], b = V[i], m = a < b ? a : b; return m >= lo && m <= hi && (a > b ? a : b) >= long(m) ? m : 0; };
  // the biggest group of strips on the sheet is the plan; tables and frames fall outside it
  const G = 16, gw = Math.ceil(w / G), gh = Math.ceil(h / G), cell = new Uint32Array(gw * gh), six = (m) => m * 5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (on[i] && strip(i, 4, 40, six)) cell[((y / G) | 0) * gw + ((x / G) | 0)]++; }
  const seen = new Uint8Array(cell.length); let best = null;
  for (let s = 0; s < cell.length; s++) { if (seen[s] || cell[s] < 12) continue; const q = [s], b = { n: 0, x0: gw, y0: gh, x1: 0, y1: 0 }; seen[s] = 1; while (q.length) { const c = q.pop(), cx = c % gw, cy = (c / gw) | 0; b.n += cell[c]; b.x0 = Math.min(b.x0, cx); b.x1 = Math.max(b.x1, cx); b.y0 = Math.min(b.y0, cy); b.y1 = Math.max(b.y1, cy); for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const nx = cx + dx, ny = cy + dy, k = ny * gw + nx; if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && !seen[k] && cell[k] >= 12) { seen[k] = 1; q.push(k); } } } if (!best || b.n > best.n) best = b; }
  if (!best) return null;
  let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = best.y0 * G; y < Math.min(h, (best.y1 + 1) * G); y++) for (let x = best.x0 * G; x < Math.min(w, (best.x1 + 1) * G); x++) { const i = y * w + x; if (on[i] && strip(i, 4, 40, six)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (bw < 200 || bh < 200) return null; let m = Math.sqrt(area / (bw * bh));
  const sum = (inset) => {
    const lo = Math.max(3, 0.07 / m), hi = 0.36 / m, d = inset / m, X0 = Math.ceil(x0 + d), X1 = x1 - d, Y0 = Math.ceil(y0 + d), Y1 = y1 - d, gap = 1.15 / m, wide = () => 0.5 / m, bins = new Float64Array(64); let len = 0;
    for (const down of [0, 1]) for (let a = down ? X0 : Y0; a <= (down ? X1 : Y1); a++) { let last = -1, lm = 0; for (let b = down ? Y0 : X0; b <= (down ? Y1 : X1); b++) { const i = down ? b * w + a : a * w + b; if (!on[i]) continue; const t = strip(i, lo, hi, wide); if (!t || (down ? V[i] <= H[i] : H[i] < V[i])) continue; len += 1 / t; bins[Math.min(63, t)] += 1 / t; if (last >= 0 && b - last > 0.55 / m && b - last < gap && Math.abs(t - lm) < 3) len += (b - last - 1) / t; last = b; lm = t; } }
    let top = 0; bins.forEach((v, t) => { if (v > bins[top]) top = t; }); return { len: len * m, t: top * m };
  };
  // the outer band holds the external wall, unless that wall is drawn in a pale colour and was not picked up
  const all = sum(0), inner = sum(0.4), ring = 2 * (bw + bh) * m, solid = all.len - inner.len > ring * 0.5; if (!solid) { m = Math.sqrt(area) / Math.sqrt((bw + 0.4 / m) * (bh + 0.4 / m)); }
  const r = solid ? inner : sum(0); return { len: r.len, cm: 1 / m >= 40 ? Math.round((r.t * 100) / 5) * 5 : 0 };
};
