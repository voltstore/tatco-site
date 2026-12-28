// Product viewer: drag to turn, switch between one block, a laid sample and a pallet.
import { THREE, buildBlock, SPEC } from './bricks.js';

export function mountViewer(el) {
  const id = el.dataset.model, sp = SPEC[id], canvas = el.querySelector('canvas'), svg = el.querySelector('svg path'), labels = [...el.querySelectorAll('.vd')];
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 40);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9be, 1.8)); const sun = new THREE.DirectionalLight(0xfff4e6, 2.4); sun.castShadow = true; sun.shadow.mapSize.setScalar(innerWidth < 760 ? 768 : 1536); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.003; sun.shadow.radius = 4; scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const proto = buildBlock(id), size = proto.userData.size, turn = !sp.up && id !== 'hourdi' && id !== 'curb';
  const LX = turn || id === 'curb' ? sp.L : size[0], HY = size[1], DZ = turn ? sp.W : id === 'curb' ? sp.W : size[2];
  const one = (x, y, z, sx = 1) => { const g = proto.clone(); const o = new THREE.Group(); if (turn || id === 'curb') g.rotation.y = Math.PI / 2; o.add(g); o.scale.x = sx; o.position.set(x, y + HY / 2, z); return o; };
  const sets = {
    one: () => { const g = new THREE.Group(); const o = proto.clone(); o.position.y = size[1] / 2; g.add(o); return { g, box: size, az: -0.72, el: 0.4 }; },
    laid: () => {
      const g = new THREE.Group(), j = 0.01;
      if (id === 'hourdi') { for (let a = -1; a <= 1; a++) for (let b = -2; b <= 2; b++) g.add(one(a * 0.52, 0.02, b * 0.202)); const bd = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.02, 1.15), new THREE.MeshStandardMaterial({ color: 0xc9ab7c, roughness: 0.9 })); bd.position.y = 0.01; bd.receiveShadow = true; g.add(bd); const st = new THREE.MeshStandardMaterial({ color: 0x6f625a, metalness: 0.4, roughness: 0.6 }); [-0.26, 0.26].forEach((x) => [-0.025, 0.025].forEach((d) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1.2, 10), st); c.rotation.x = Math.PI / 2; c.position.set(x + d, 0.055, 0); c.castShadow = true; g.add(c); })); return { g, box: [1.7, 0.25, 1.2], az: -0.6, el: 0.62 }; }
      if (id === 'curb') { [-1, 0, 1].forEach((i) => g.add(one(i * 1.006, 0, 0))); return { g, box: [3, 0.3, 0.2], az: -0.5, el: 0.36 }; }
      const n = 3, rows = 5; for (let q = 0; q < rows; q++) { const y = q * (HY + j); if (q % 2 === 0) for (let i = 0; i < n; i++) g.add(one((i - (n - 1) / 2) * (LX + j), y, 0)); else { for (let i = 0; i < n - 1; i++) g.add(one((i - (n - 2) / 2) * (LX + j), y, 0)); const e = ((n - 0.5) / 2) * (LX + j); g.add(one(-e, y, 0, 0.49), one(e, y, 0, 0.49)); } }
      return { g, box: [n * LX, rows * HY, DZ], az: -0.55, el: 0.24 };
    },
    pallet: () => {
      const g = new THREE.Group(); const nx = Math.max(1, Math.round(1.2 / size[0])), nz = Math.max(1, Math.round(0.8 / size[2])), ny = Math.max(2, Math.round(0.8 / size[1]));
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) for (let c = 0; c < ny; c++) { if (a > 0 && a < nx - 1 && b > 0 && b < nz - 1 && c < ny - 1) continue; const o = proto.clone(); o.position.set((a - (nx - 1) / 2) * (size[0] + 0.002), c * (size[1] + 0.001) + size[1] / 2, (b - (nz - 1) / 2) * (size[2] + 0.002)); g.add(o); }
      const W = nx * size[0], H = ny * size[1], D = nz * size[2], m = new THREE.MeshStandardMaterial({ color: 0x2f62b4, roughness: 0.6 }); const tie = (x, y, z, a, b, c) => { const t = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); t.position.set(x, y, z); g.add(t); }; const e = 0.004;
      [-0.33, 0, 0.33].forEach((f) => { [-1, 1].forEach((d) => tie(W * f, H / 2, d * (D / 2 + e), 0.018, H + 0.01, 0.005)); tie(W * f, H + e, 0, 0.018, 0.005, D + 0.014); }); [0.27, 0.73].forEach((f) => { [-1, 1].forEach((d) => { tie(0, H * f, d * (D / 2 + e), W + 0.014, 0.016, 0.005); tie(d * (W / 2 + e), H * f, 0, 0.005, 0.016, D + 0.014); }); });
      return { g, box: [W, H, D], az: -0.6, el: 0.36 };
    },
  };
  let cur, name = 'one', yaw = 0, vy = 0, pitch = 0, pop = 1, w = 0, h = 0, on = false, drag = null, idle = 0; const c = new THREE.Vector3(), V = new THREE.Vector3(); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = (k) => { if (cur) scene.remove(cur.g); name = k; cur = sets[k](); scene.add(cur.g); const R = Math.hypot(...cur.box) / 2; sun.position.set(R * 3.4, R * 5, R * 3.2); const sc = sun.shadow.camera; sc.left = sc.bottom = -R * 2.2; sc.right = sc.top = R * 2.2; sc.near = 0.01; sc.far = R * 14; sc.updateProjectionMatrix(); c.set(0, cur.box[1] * 0.47, 0); sun.target.position.copy(c); pitch = 0; pop = calm ? 1 : 0; el.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.set === k)); wake(); };
  const dims = () => {
    el.classList.toggle('has-dims', name === 'one'); if (name !== 'one') return; const [a, b, d] = [size[0] / 2, size[1], size[2] / 2]; const g = Math.max(...size) * 0.09; const ry = yaw; const view = new THREE.Vector3(Math.sin(cur.az - ry), 0, Math.cos(cur.az - ry)); const sx = view.x > 0 ? 1 : -1, sz = view.z > 0 ? 1 : -1;
    const E = [[[-a, 0, sz * (d + g)], [a, 0, sz * (d + g)]], [[sx * (a + g), 0, -d], [sx * (a + g), 0, d]], [[-sx * (a + g * 0.6), 0, sz * (d + 0)], [-sx * (a + g * 0.6), b, sz * (d + 0)]]]; let s = ''; const P = (q) => { V.set(...q).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).project(cam); return [(V.x + 1) / 2 * w, (1 - V.y) / 2 * h]; }; const cc = P([0, b / 2, 0]);
    E.forEach(([p, q], i) => { const u = P(p), v = P(q), L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = -(v[1] - u[1]) / L * 6, ny = (v[0] - u[0]) / L * 6; s += `M${u}L${v}M${u[0] - nx} ${u[1] - ny}l${2 * nx} ${2 * ny}M${v[0] - nx} ${v[1] - ny}l${2 * nx} ${2 * ny}`; const m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], o = Math.hypot(m[0] - cc[0], m[1] - cc[1]) || 1; labels[i].style.transform = `translate(${m[0] + (m[0] - cc[0]) / o * 26}px,${m[1] + (m[1] - cc[1]) / o * 20}px) translate(-50%,-50%)`; labels[i].style.opacity = L < 26 ? 0 : 1; }); svg.setAttribute('d', s);
  };
  const draw = () => { const R = Math.hypot(...cur.box) / 2; const k = Math.max(1, 1.12 / (w / h)); const d = R * 1.16 * k / Math.sin(12 * Math.PI / 180) * (name === 'one' ? 1.12 : 1); const e = Math.max(0.06, Math.min(1.2, cur.el + pitch)); cam.position.set(Math.sin(cur.az) * Math.cos(e), Math.sin(e), Math.cos(cur.az) * Math.cos(e)).multiplyScalar(d).add(c); cam.lookAt(c); const t = 1 - Math.pow(1 - pop, 3); cur.g.scale.setScalar(0.9 + 0.1 * t); cur.g.rotation.y = yaw - (1 - t) * 0.5; r.render(scene, cam); dims(); };
  let last = 0; const tick = (t) => { if (!on) return; const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; pop = Math.min(1, pop + dt / 0.6); if (!drag) { yaw += vy; vy *= Math.exp(-dt * 4); } draw(); if (!el.classList.contains('live')) el.classList.add('live'); if (!drag && Math.abs(vy) < 0.0003 && pop >= 1) { on = false; return; } requestAnimationFrame(tick); };
  const wake = () => { if (!on) { on = true; last = performance.now(); requestAnimationFrame(tick); } };
  const size2 = () => { const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || (W === w && H === h)) return; w = W; h = H; r.setPixelRatio(Math.min(1.75, devicePixelRatio || 1)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); el.querySelector('svg').setAttribute('viewBox', `0 0 ${w} ${h}`); wake(); };
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; vy = 0; canvas.setPointerCapture(e.pointerId); el.classList.add('used'); wake(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; yaw += dx * 0.008; vy = dx * 0.008 * 0.6; if (e.pointerType === 'mouse') pitch = Math.max(-0.35, Math.min(0.7, pitch + dy * 0.005)); wake(); });
  ['pointerup', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { drag = null; wake(); }));
  canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key]; if (k) { yaw += k; e.preventDefault(); wake(); } });
  el.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => show(b.dataset.set)));
  new ResizeObserver(size2).observe(canvas); show('one'); size2();
}
