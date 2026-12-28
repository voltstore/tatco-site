// Turns the sizes read from a plan into totals. Used by the reading service and by the plan page.
// Every internal wall has a room on both sides and every external wall on one, so internal length = (room perimeters - external) / 2.
// Rooms should fill about 88% of a storey. When they fill far less or more, some were missed or counted twice, and the perimeters are scaled to fit.
const num = (v, max) => { v = Number(v); return Number.isFinite(v) && v > 0 && v <= max ? v : 0; }, r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, few = (v, d, max) => Math.min(max, Math.max(d, Math.round(num(v, max)) || d));
const boxes = (a, t) => (Array.isArray(a) ? a : []).slice(0, 200).reduce((s, r) => { const w = num(r?.w, 100), l = num(r?.l, 100), k = few(r?.n, 1, 200); return w && l ? { p: s.p + k * 2 * (w + l + 2 * t), a: s.a + k * w * l } : s; }, { p: 0, a: 0 });
const VOID = /درج|سلم|سلالم|مصعد|منور|stair|lift|elevator|shaft|void/i;
export const clean = (o) => {
  const out = { is_plan: o?.is_plan === true, confidence: ['high', 'medium', 'low'].includes(o?.confidence) ? o.confidence : 'low', assumptions: (Array.isArray(o?.assumptions) ? o.assumptions : []).filter((x) => typeof x === 'string' && x.trim()).slice(0, 3).map((x) => x.replace(/https?:\/\/\S+/g, '').slice(0, 220)) };
  const cm = (v) => ([10, 15, 20, 25, 30].includes(Math.round(v)) ? Math.round(v) : 0), ti = cm(o?.internal_wall_cm), t = (ti || 15) / 100, sum = { storeys: 0, external_wall_m: 0, internal_wall_m: 0, external_openings_m2: 0, internal_openings_m2: 0, roof_m2: 0, voids_m2: 0 };
  for (const s of (Array.isArray(o?.storeys) ? o.storeys : []).slice(0, 12)) {
    const n = few(s?.count, 1, 60), L = num(s?.length_m, 300), W = num(s?.width_m, 300), all = Array.isArray(s?.rooms) ? s.rooms : [], open = (q) => VOID.test(String(q?.name)), R = boxes(all.filter((q) => !open(q)), t), V = boxes(all.filter(open), t), area = num(s?.area_m2, 30000) || L * W || (R.a + V.a) / 0.88; if (!area) continue;
    // no outline is shorter than the square of the same area, and a plain rectangle is worked out here
    const ext = Math.max(num(s?.external_wall_m, 3000), 2 * (L + W), 4 * Math.sqrt(area));
    const full = (R.a + V.a) / area, k = full && (full < 0.8 || full > 1) ? 0.88 / full : 1;
    const own = num(s?.internal_wall_m, 6000), room = Math.max(0, ((R.p + V.p) * k - ext) / 2), int = own > room && own < room * 1.7 ? own : room; if (k !== 1 && int !== own) out.filled = true;
    sum.storeys += n; sum.external_wall_m += n * ext; sum.internal_wall_m += n * int; sum.external_openings_m2 += n * (few(s?.windows, 0, 500) * 1.6 + few(s?.external_doors, 0, 50) * 2.5); sum.internal_openings_m2 += n * few(s?.internal_doors, 0, 500) * 2; sum.roof_m2 += n * area; sum.voids_m2 += n * Math.min(area * 0.4, V.a);
  }
  for (const k in sum) out[k] = r1(sum[k]);
  const sh = num(o?.storey_height_m, 8); out.storey_height_m = sh; out.clear_height_m = r2(num(o?.clear_height_m, 8) || (sh ? sh - 0.25 : 0)); out.parapet_m = r2(num(o?.parapet_m, 3)); out.rooftop_wall_m = r1(boxes(o?.roof_rooms, 0).p); out.fence_m = r1(num(o?.fence_m, 5000)); out.external_wall_cm = cm(o?.external_wall_cm); out.internal_wall_cm = ti;
  if (out.is_plan && (!out.external_wall_m || !out.internal_wall_m)) out.confidence = 'low'; if (out.filled && out.confidence === 'high') out.confidence = 'medium'; return out;
};
