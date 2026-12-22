// Block models built from the published sizes (metres). Shared by the hero, the product viewer and the catalogue renders.
import * as THREE from 'three';

const hole = (x, y, w, h, r = 0.0025) => {
  const p = new THREE.Path();
  r = Math.min(r, w / 2.2, h / 2.2);
  const a = x - w / 2, b = y - h / 2, c = x + w / 2, d = y + h / 2;
  if (r > 0.006) { p.moveTo(a + r, b); p.absarc(a + r, b + r, r, -Math.PI / 2, Math.PI, true); p.absarc(a + r, d - r, r, Math.PI, Math.PI / 2, true); p.absarc(c - r, d - r, r, Math.PI / 2, 0, true); p.absarc(c - r, b + r, r, 0, -Math.PI / 2, true); p.closePath(); return p; }
  p.moveTo(a + r, b); p.lineTo(a, b + r); p.lineTo(a, d - r); p.lineTo(a + r, d);
  p.lineTo(c - r, d); p.lineTo(c, d - r); p.lineTo(c, b + r); p.lineTo(c - r, b); p.closePath();
  return p;
};
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const box = (w, h, c = 0.003) => poly([[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]]);
const grid = (s, W, H, cols, rows, wall, rib) => {
  const cw = (W - 2 * wall - (cols - 1) * rib) / cols, rh = (H - 2 * wall - (rows - 1) * rib) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) s.holes.push(hole(-W / 2 + wall + cw / 2 + i * (cw + rib), -H / 2 + wall + rh / 2 + j * (rh + rib), cw, rh));
};

const shapes = {
  hollow: (W, H, o) => { const s = box(W, H); grid(s, W, H, o.cols, o.rows, 0.011, 0.0085); return s; },
  fifteen: (W, H) => {
    const s = box(W, H), t = 0.0095, xs = [-0.076, -0.0425, 0, 0.0425, 0.076], c4 = 0.0235, core = 0.042;
    [[0, c4], [1, c4], [2, core], [3, c4], [4, c4]].forEach(([i, w]) => {
      const inner = H - 0.024;
      const hs = i === 2 ? [inner] : i === 0 || i === 4 ? [0.021, 0.0525, 0.0525, 0.021] : [0.0525, 0.0525, 0.0525];
      const gap = hs.length > 1 ? (inner - hs.reduce((a, b) => a + b, 0)) / (hs.length - 1) : t;
      let y = -inner / 2;
      hs.forEach((h) => { s.holes.push(hole(xs[i], y + h / 2, w, h)); y += h + gap; });
    });
    return s;
  },
  hourdi: () => {
    const s = poly([[-0.176, -0.1], [0.176, -0.1], [0.176, -0.05], [0.2, -0.05], [0.2, 0.035], [0.158, 0.1], [-0.158, 0.1], [-0.2, 0.035], [-0.2, -0.05], [-0.176, -0.05]]);
    const cw = 0.0385, rib = 0.0085, rh = 0.0515;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) {
      const x = (i - 3) * (cw + rib);
      if (j === 2 && (i === 0 || i === 6)) { const q = Math.sign(x), p = new THREE.Path(); const a = x - q * cw / 2, b = x + q * 0.004; p.moveTo(a, 0.034); p.lineTo(a, 0.0865); p.lineTo(b, 0.0865); p.lineTo(b + q * 0.026, 0.045); p.lineTo(b + q * 0.026, 0.034); p.closePath(); s.holes.push(p); } else s.holes.push(hole(x, -0.0625 + j * (rh + rib), cw, rh));
    }
    [-1, 1].forEach((q) => s.holes.push(hole(q * 0.1815, -0.005, 0.019, 0.055)));
    return s;
  },
  cells: (W, H, o) => { const s = box(W, H, 0.004); const n = o.n || 2, wall = o.wall || 0.03, w = (W - wall * (n + 1)) / n; for (let i = 0; i < n; i++) s.holes.push(hole(-W / 2 + wall + w / 2 + i * (w + wall), 0, w, H - 2 * wall, 0.012)); return s; },
  slots: (W, H) => { const s = box(W, H, 0.004); [-0.062, 0, 0.062].forEach((y) => { const off = y === 0 ? [-0.13, 0, 0.13] : [-0.095, 0.095]; const w = y === 0 ? 0.095 : 0.15; off.forEach((x) => s.holes.push(hole(x, y, w, 0.026, 0.01))); }); return s; },
  solid: (W, H) => box(W, H, 0.002),
  curb: () => poly([[-0.075, -0.15], [0.075, -0.15], [0.075, 0.15], [0.0, 0.15], [-0.055, 0.115], [-0.075, 0.06]]),
};

// darkens the inside of the holes, so depth reads without extra lights
const shade = (g, L) => {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  g.computeBoundingBox(); const bb = g.boundingBox;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const inside = Math.abs(n.getZ(i)) < 0.5 && x > bb.min.x + 0.006 && x < bb.max.x - 0.006 && y > bb.min.y + 0.006 && y < bb.max.y - 0.006 && !(g.userData.outer && g.userData.outer(x, y));
    const depth = 1 - Math.abs(z) / (L / 2);
    const k = inside ? 0.62 - 0.5 * Math.min(1, depth * 1.6) : 1;
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
};
const extrude = (shape, L, steps = 4) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: L, steps, bevelEnabled: false, curveSegments: 5 });
  g.translate(0, 0, -L / 2);
  return g;
};

export const SPEC = {
  'red-100': { make: 'hollow', W: 0.1, H: 0.2, L: 0.4, cols: 2, rows: 3, mat: 'clay' },
  'red-150': { make: 'hollow', W: 0.15, H: 0.2, L: 0.4, cols: 3, rows: 3, mat: 'clay' },
  'red-200': { make: 'hollow', W: 0.2, H: 0.2, L: 0.4, cols: 3, rows: 3, mat: 'clay' },
  'red-15h': { make: 'fifteen', W: 0.2, H: 0.2, L: 0.4, mat: 'clay' },
  'red-ins': { make: 'fifteen', W: 0.2, H: 0.2, L: 0.4, mat: 'clay', core: [0.0412, 0.1752] },
  hourdi: { make: 'hourdi', W: 0.4, H: 0.2, L: 0.2, mat: 'clay' },
  volcanic: { make: 'slots', W: 0.4, H: 0.2, L: 0.2, mat: 'basalt', up: true },
  cement: { make: 'cells', W: 0.4, H: 0.2, L: 0.2, mat: 'concrete', up: true },
  'cement-ins': { make: 'solid', W: 0.4, H: 0.2, L: 0.2, mat: 'concrete', up: true, sandwich: true },
  white: { make: 'solid', W: 0.6, H: 0.2, L: 0.2, mat: 'white', up: true },
  curb: { make: 'curb', W: 0.15, H: 0.3, L: 1, mat: 'concrete' },
};

const canvasTex = (w, h, draw, rep = [1, 1]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
};
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let cache;
export function materials() {
  if (cache) return cache;
  // clay: extruded ridges that run along the block, plus a fine grain
  const ridge = canvasTex(256, 256, (x, w, h) => {
    const im = x.createImageData(w, h);
    for (let i = 0; i < w; i++) { const g = Math.pow(0.5 + 0.5 * Math.cos((i / w) * Math.PI * 2 * 4), 0.55); for (let j = 0; j < h; j++) { const v = Math.max(0, Math.min(255, 70 + g * 150 + (rnd() - 0.5) * 34)); const k = (j * w + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } }
    x.putImageData(im, 0, 0);
  }, [25, 4]);
  const tone = canvasTex(256, 256, (x, w, h) => {
    const im = x.createImageData(w, h); const col = Array.from({ length: w }, (_, i) => Math.sin(i * 0.31) * 5 + Math.sin(i * 1.7) * 4);
    for (let i = 0; i < w; i++) { const g = Math.pow(0.5 + 0.5 * Math.cos((i / w) * Math.PI * 2 * 4), 0.55); for (let j = 0; j < h; j++) { const v = 206 + g * 40 + col[i] + (rnd() - 0.5) * 22; const k = (j * w + i) * 4; im.data[k] = v; im.data[k + 1] = v - 3; im.data[k + 2] = v - 6; im.data[k + 3] = 255; } }
    x.putImageData(im, 0, 0);
  }, [25, 4]); tone.colorSpace = THREE.SRGBColorSpace;
  const grain = (amp, base, pores = 0) => canvasTex(256, 256, (x, w, h) => {
    const im = x.createImageData(w, h);
    for (let k = 0; k < im.data.length; k += 4) { const v = base + (rnd() - 0.5) * amp; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; }
    x.putImageData(im, 0, 0);
    for (let i = 0; i < pores; i++) { x.fillStyle = `rgba(0,0,0,${0.15 + rnd() * 0.4})`; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, 0.7 + rnd() * 2.2, 0.7 + rnd() * 1.6, rnd() * 3, 0, 7); x.fill(); }
  }, [5, 5]);
  const mk = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, vertexColors: true, ...o });
  const srgb = (t) => { t.colorSpace = THREE.SRGBColorSpace; return t; };
  cache = {
    clay: [mk({ color: 0xd97a55, bumpMap: grain(60, 150, 40), bumpScale: 0.6 }), mk({ color: 0xdd7c56, map: tone, bumpMap: ridge, bumpScale: 2.4 })],
    concrete: [mk({ color: 0xc6c4be, map: srgb(grain(46, 225, 260)), bumpMap: grain(150, 150, 320), bumpScale: 1.4 })],
    basalt: [mk({ color: 0x6d6c6d, map: srgb(grain(90, 205, 700)), bumpMap: grain(210, 140, 700), bumpScale: 2.4 })],
    white: [mk({ color: 0xf1f0ec, map: srgb(grain(12, 246, 160)), bumpMap: grain(70, 170, 420), bumpScale: 0.7 })],
    eps: [mk({ color: 0xf7f7f4, bumpMap: grain(90, 170, 60), bumpScale: 0.5, vertexColors: false })],
  };
  Object.values(cache).forEach((a) => { if (a.length === 1) a.push(a[0]); });
  return cache;
}

export function blockGeometry(id, half = false) {
  const s = SPEC[id], L = half ? s.L / 2 : s.L;
  const g = extrude(shapes[s.make](s.W, s.H, s), L, s.make === 'solid' || s.make === 'curb' ? 1 : 4);
  if (s.make === 'hourdi') g.userData.outer = (x, y) => (Math.abs(x) > 0.17 && y < -0.04) || Math.abs(x) + (y - 0.035) * (0.042 / 0.065) > 0.196;
  if (s.make === 'curb') g.userData.outer = (x, y) => x < 0.004 && y > 0.05;
  shade(g, L);
  return g;
}

// a finished block (with its insulation core, if it has one), standing the way it is laid
export function buildBlock(id) {
  const s = SPEC[id], M = materials(), group = new THREE.Group();
  if (s.sandwich) {
    const part = (w, m, y) => { const g = shade(extrude(box(s.W, w, 0.003), s.L, 1), s.L); const me = new THREE.Mesh(g, M[m]); me.position.y = y; group.add(me); };
    part(0.075, 'concrete', -0.0625); part(0.075, 'concrete', 0.0625);
    const e = new THREE.Mesh(new THREE.BoxGeometry(s.W - 0.002, 0.05, s.L - 0.003), M.eps[0]); group.add(e);
  } else {
    group.add(new THREE.Mesh(blockGeometry(id), M[s.mat]));
    if (s.core) group.add(new THREE.Mesh(new THREE.BoxGeometry(s.core[0], s.core[1], s.L - 0.004), M.eps[0]));
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  const wrap = new THREE.Group(); wrap.add(group);
  if (s.up) group.rotation.x = -Math.PI / 2;
  wrap.userData = { size: s.up ? [s.W, s.L, s.H] : [s.W, s.H, s.L] };
  return wrap;
}
export { THREE };
