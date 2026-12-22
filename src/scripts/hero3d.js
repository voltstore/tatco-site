// Home scene: the yard, one strapped pallet, the wall it becomes, and a single block with its sizes.
import { THREE, blockGeometry, materials } from './bricks.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const mix = (a, b, t) => a + (b - a) * t;

export function mount(root) {
  const canvas = root.querySelector('canvas'), stage = root.querySelector('.stage');
  const s = document.documentElement.dir === 'rtl' ? 1 : -1;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0xffffff); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffffff, 6.5, 17);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9be, 1.75));
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.radius = 3; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.006;
  scene.add(sun, sun.target);
  const M = materials();

  // ---------- ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xe4e3e0, roughness: 1 }));
  const gm = M.concrete[0].map.clone(); gm.repeat.set(75, 75); gm.needsUpdate = true; ground.material.map = gm;
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // ---------- background stacks: solid profiles with the cell pattern drawn on the face
  const face = document.createElement('canvas'); face.width = 512; face.height = 256;
  { const x = face.getContext('2d'); x.fillStyle = '#d07a57'; x.fillRect(0, 0, 512, 256); const h = (cx, cy, w, hh) => { const g = x.createLinearGradient(0, cy - hh / 2, 0, cy + hh / 2); g.addColorStop(0, '#2c110a'); g.addColorStop(1, '#6b2f1e'); x.fillStyle = g; x.fillRect(256 + cx * 1280 - w * 640, 128 - cy * 1280 - hh * 640, w * 1280, hh * 1280); };
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const e = j === 2 && (i === 0 || i === 6); h((i - 3) * 0.047 - (e ? Math.sign(i - 3) * 0.007 : 0), -0.0625 + j * 0.06, e ? 0.024 : 0.0385, 0.0515); } h(-0.1815, -0.005, 0.019, 0.055); h(0.1815, -0.005, 0.019, 0.055); }
  const faceTex = new THREE.CanvasTexture(face); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8; faceTex.repeat.set(2.5, 5); faceTex.offset.set(0.5, 0.5);
  const hs = new THREE.Shape(); [[-0.176, -0.1], [0.176, -0.1], [0.176, -0.05], [0.2, -0.05], [0.2, 0.035], [0.158, 0.1], [-0.158, 0.1], [-0.2, 0.035], [-0.2, -0.05], [-0.176, -0.05]].forEach(([a, b], i) => (i ? hs.lineTo(a, b) : hs.moveTo(a, b)));
  const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.196, bevelEnabled: false }); hg.translate(0, 0, -0.098);
  hg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(hg.attributes.position.count * 3).fill(1), 3));
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.95 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x2f62b4, roughness: 0.6 });
  const list = [], straps = [];
  const stacks = [[-3.05, 0.35, 11], [-3.05, -1.0, 9], [-3.05, -2.35, 11], [-3.05, -3.7, 10], [-3.05, -5.05, 11], [-3.05, -6.4, 9], [1.15, -2.7, 9], [1.15, -4.05, 11], [1.15, -5.4, 9], [1.15, -6.75, 11], [1.15, -8.1, 10]];
  if (small) stacks.splice(9, 2);
  stacks.forEach(([x, z, n], q) => {
    for (let l = 0; l < n; l++) { const turn = l % 5 === 3; for (let i = 0; i < 3; i++) for (let k = 0; k < (turn ? 3 : 4); k++) { const inner = i === 1 && (k === 1 || k === 2) && l < n - 1 && !turn; if (inner) continue;
      if (turn) { if (k < 2 && i < 3) for (let u = 0; u < 2; u++) list.push([s * x + (i - 1) * 0.4 + (u - 0.5) * 0.2, 0.1 + l * 0.202, z + (k - 0.5) * 0.4, Math.PI / 2]); } else list.push([s * x + (i - 1) * 0.402, 0.1 + l * 0.202, z + (k - 1.5) * 0.2, 0]); } }
    for (let b = 0; b < Math.ceil(n / 4); b++) { const y0 = b * 4 * 0.202, h = Math.min(4, n - b * 4) * 0.202; [-0.36, 0.1, 0.44].forEach((dx) => straps.push([s * x + dx, y0 + h / 2, z + 0.405, 0.018, h, 0.006])); [0.3, 0.72].forEach((f) => { straps.push([s * x, y0 + h * f, z + 0.405, 1.216, 0.016, 0.006]); [-1, 1].forEach((d) => straps.push([s * x + d * 0.607, y0 + h * f, z, 0.006, 0.016, 0.81])); }); }
  });
  const O = new THREE.Object3D(), C = new THREE.Color(); let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const tint = (im, i, v = 0.1) => im.setColorAt(i, C.setRGB(1 - rnd() * v, 1 - rnd() * v * 1.15, 1 - rnd() * v * 1.3));
  const bg = new THREE.InstancedMesh(hg, [faceMat, M.clay[1]], list.length); list.forEach(([x, y, z, r], i) => { O.position.set(x, y, z); O.rotation.set(0, r, 0); O.scale.setScalar(1); O.updateMatrix(); bg.setMatrixAt(i, O.matrix); tint(bg, i, 0.16); }); bg.castShadow = bg.receiveShadow = true; bg.frustumCulled = false; scene.add(bg);
  const bs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), strapMat, straps.length); straps.forEach(([x, y, z, a, b, c], i) => { O.position.set(x, y, z); O.rotation.set(0, 0, 0); O.scale.set(a, b, c); O.updateMatrix(); bs.setMatrixAt(i, O.matrix); }); bs.frustumCulled = false; scene.add(bs);

  // ---------- the pallet that becomes the wall
  const N = 96, geo = blockGeometry('red-200'); const im = new THREE.InstancedMesh(geo, M.clay, N); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < N; i++) tint(im, i, 0.13); scene.add(im);
  const PX = s * -0.35, PZ = 0.9, WX = s * 4.6, WZ = 0.7; const from = [], to = [];
  for (let l = 7; l >= 0; l--) for (let k = 1; k >= 0; k--) for (let i = 0; i < 6; i++) from.push([PX + (i - 2.5) * 0.202, 0.1 + l * 0.201, PZ + (k - 0.5) * 0.402, l]);
  const J = 0.01;
  for (let r = 0; r < 10; r++) { const y = 0.16 + r * (0.2 + J); if (r % 2 === 0) for (let i = 0; i < 9; i++) to.push([(i - 4) * 0.41, y, 1]); else for (let i = 0; i < 10; i++) to.push(i === 0 ? [-1.74, y, 0.5] : i === 9 ? [1.74, y, 0.5] : [(i - 4.5) * 0.41, y, 1]); }
  // 95 go to the wall; the last one stays with the viewer
  const own = []; const tie = (x, y, z, a, b, c, ax) => own.push([x, y, z, a, b, c, ax]);
  [-0.42, 0, 0.42].forEach((dx) => { [0, 1].forEach((b) => [-1, 1].forEach((d) => tie(PX + dx, 0.402 + b * 0.804, PZ + d * 0.404, 0.018, 0.806, 0.006, 1))); tie(PX + dx, 1.611, PZ, 0.018, 0.006, 0.812, 0); }); [0.2, 0.6, 1.0, 1.4].forEach((y) => { [-1, 1].forEach((d) => { tie(PX, y, PZ + d * 0.404, 1.226, 0.016, 0.006, 0); tie(PX + d * 0.61, y, PZ, 0.006, 0.016, 0.812, 0); }); });
  const os = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), strapMat, own.length); os.frustumCulled = false; scene.add(os);

  // ---------- concrete frame
  const cm = new THREE.MeshStandardMaterial({ color: 0xcfcdc8, roughness: 1, map: M.concrete[0].map, bumpMap: M.concrete[0].bumpMap, bumpScale: 0.8 });
  const part = (w, h, d, x, y) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, cm); m.position.set(WX + x, y, WZ); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const frame = [part(4.5, 0.05, 0.62, 0, 0), part(0.32, 2.62, 0.32, -2.03, 0), part(0.32, 2.62, 0.32, 2.03, 0), part(4.38, 0.34, 0.32, 0, 2.3)];

  const mortar = new THREE.Mesh(new THREE.BoxGeometry(3.7, 1, 0.17).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xb9b3a8, roughness: 1 })); mortar.position.set(WX, 0.05, WZ); mortar.receiveShadow = true; scene.add(mortar);
  const ends = []; { let c = 0; for (let r = 0; r < 10; r++) { c += r % 2 ? 10 : 9; ends.push(c - 1); } }

  const A = new THREE.Vector3(), B = new THREE.Vector3(); const qa = new THREE.Quaternion(), qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), q = new THREE.Quaternion(), e = new THREE.Euler();
  const heroPos = new THREE.Vector3(WX - s * 0.1, 1.32, WZ + 2.35);
  let introT = still ? 1 : 0, p = 0, target = 0, w = 0, h = 0, last = 0, running = false, visible = true;

  let key = '';
  const place = () => {
    // nothing in the scene moves outside these ranges, so the blocks and shadows are left as they are
    const k = `${introT.toFixed(4)}|${clamp(p, 0.3, 1).toFixed(5)}`; if (k === key) return; key = k;
    const open = seg(p, 0.3, 0.37), fly = seg(p, 0.34, 0.74);
    for (let i = 0; i < N; i++) {
      const f = from[i]; const drop = introT < 1 ? 1 - outCubic(clamp((introT - (f[3] * 0.075)) / 0.36)) : 0;
      A.set(f[0], f[1] + drop * 3.2, f[2]);
      let sz = 1;
      if (i < 95) {
        const g = to[i]; const t0 = (i / 95) * 0.72, t = ease(clamp((fly - t0) / 0.28));
        B.set(WX + g[0], g[1], WZ); O.position.lerpVectors(A, B, t); O.position.y += Math.sin(Math.PI * t) * (0.75 + (i % 7) * 0.06); O.position.z += Math.sin(Math.PI * t) * 0.55;
        qa.identity(); q.slerpQuaternions(qa, qb, ease(clamp(t * 1.25))); O.quaternion.copy(q); sz = mix(1, g[2], t);
      } else {
        const t = ease(seg(p, 0.7, 0.9)); O.position.lerpVectors(A, heroPos, t); O.position.y += Math.sin(Math.PI * t) * 0.5; e.set(mix(0, 0.42, t), mix(0, s * (0.72 + seg(p, 0.86, 1) * 0.35), t), 0); O.quaternion.setFromEuler(e);
      }
      O.scale.set(1, 1, sz); O.updateMatrix(); im.setMatrixAt(i, O.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    let mh = 0; ends.forEach((q, r) => { const t = clamp((fly - (q / 95) * 0.72) / 0.28); if (t >= 0.97) mh = (r + 1) * 0.21; }); mortar.visible = mh > 0; mortar.scale.y = Math.max(mh, 0.01);
    const st = (introT < 1 ? clamp((introT - 0.86) / 0.14) : 1) * (1 - open);
    own.forEach(([x, y, z, a, b, c, v], i) => { O.position.set(x, y, z); O.quaternion.identity(); if (st <= 0.002) O.scale.setScalar(0.0001); else O.scale.set(!v && a > 0.1 ? a * st : a, v ? b * st : b, !v && c > 0.1 ? c * st : c); O.updateMatrix(); os.setMatrixAt(i, O.matrix); }); os.instanceMatrix.needsUpdate = true;
    frame.forEach((m, i) => { const t = ease(seg(p, 0.31 + i * 0.01, 0.4 + i * 0.012)); m.visible = t > 0.001; m.scale.y = i === 3 ? 1 : Math.max(t, 0.001); if (i === 3) { m.position.y = mix(-0.4, 2.3, t); } });
    renderer.shadowMap.needsUpdate = true;
  };
  // camera keys: progress, position, target
  const K = [
    [0, [s * -1.75, 1.5, 6.9], [s * -0.42, 0.92, 0.2]],
    [0.12, [s * -1.7, 1.48, 6.5], [s * -0.42, 0.9, 0.3]],
    [0.28, [s * -1.5, 1.3, 4.7], [s * -0.38, 0.82, 0.9]],
    [0.42, [s * 1.2, 1.75, 6.6], [s * 1.9, 1.0, 0.8]],
    [0.62, [s * 4.2, 1.6, 9.3], [s * 4.55, 1.2, 0.7]],
    [0.76, [s * 4.3, 1.55, 9.0], [s * 4.6, 1.22, 0.7]],
    [0.92, [s * 4.5, 1.55, 6.6], [s * 4.5, 1.28, 0.7]],
    [1, [s * 4.5, 1.55, 6.5], [s * 4.5, 1.28, 0.7]],
  ];
  const ca = new THREE.Vector3(), ct = new THREE.Vector3();
  const aim = () => {
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const t = ease(seg(p, K[i][0], K[i + 1][0])); ca.set(...K[i][1]).lerp(B.set(...K[i + 1][1]), t); ct.set(...K[i][2]).lerp(B.set(...K[i + 1][2]), t);
    const port = w / h < 0.85; if (port) { const back = p < 0.3 ? 1.12 : mix(1.12, p > 0.76 ? 1.12 : 1.62, ease(seg(p, 0.3, 0.45))) - 0; ca.sub(ct).multiplyScalar(p > 0.76 ? mix(1.62, 1.1, ease(seg(p, 0.76, 0.92))) : back).add(ct); }
    cam.position.copy(ca); cam.lookAt(ct); const D = ca.distanceTo(ct); scene.fog.near = D + 0.4; scene.fog.far = D + 10.5;
    // keeps the subject beside the text on wide screens and under it on phones
    const wide = clamp((w / h - 0.9) / 0.6); const ox = s * w * 0.195 * wide; const oy = -h * mix(p < 0.1 ? 0.17 : mix(0.17, 0.1, seg(p, 0.1, 0.25)), 0.03, wide);
    cam.setViewOffset(w, h, ox, oy, w, h);
    const f = p < 0.3 ? PX : mix(PX, WX, ease(seg(p, 0.3, 0.55))); sun.target.position.set(f, 0.4, 0); sun.position.set(f + s * 3.4, 6.2, 4.6); const sc = sun.shadow.camera; const R = 5.2; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 0.5; sc.far = 18; sc.updateProjectionMatrix();
  };
  const dims = [...root.querySelectorAll('.dim')]; const caps = [...root.querySelectorAll('.cap')]; const hero = root.querySelector('.hero-copy'); const svg = root.querySelector('.dims path');
  const ranges = [[0.15, 0.2, 0.28, 0.33], [0.42, 0.48, 0.68, 0.74], [0.84, 0.89, 2, 3]];
  const overlay = () => {
    const ho = 1 - seg(p, 0.04, 0.12); hero.style.opacity = ho; hero.style.visibility = ho < 0.01 ? 'hidden' : 'visible'; hero.style.transform = `translate3d(0,${-seg(p, 0.02, 0.14) * 60}px,0)`;
    caps.forEach((c, i) => { const r = ranges[i], o = seg(p, r[0], r[1]) * (1 - seg(p, r[2], r[3])); c.style.opacity = o; c.style.visibility = o < 0.01 ? 'hidden' : 'visible'; });
    const dO = seg(p, 0.9, 0.95); if (dO > 0) {
      im.getMatrixAt(95, O.matrix); const g = 0.045; const edges = [[[-0.1, 0.1 + g, 0.2], [-0.1, 0.1 + g, -0.2]], [[-0.1, -0.1 - g, 0.2], [0.1, -0.1 - g, 0.2]], [[0.1 + g, -0.1, 0.2], [0.1 + g, 0.1, 0.2]]]; if (s < 0) { edges[0] = [[0.1, 0.1 + g, 0.2], [0.1, 0.1 + g, -0.2]]; edges[2] = [[-0.1 - g, -0.1, 0.2], [-0.1 - g, 0.1, 0.2]]; }
      let d = ''; const pt = (a) => { A.set(...a).applyMatrix4(O.matrix).project(cam); return [(A.x + 1) / 2 * w, (1 - A.y) / 2 * h]; };
      edges.forEach(([a, b], i) => { const u = pt(a), v = pt(b), L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = -(v[1] - u[1]) / L * 7, ny = (v[0] - u[0]) / L * 7; d += `M${u[0]} ${u[1]}L${v[0]} ${v[1]}M${u[0] - nx} ${u[1] - ny}l${2 * nx} ${2 * ny}M${v[0] - nx} ${v[1] - ny}l${2 * nx} ${2 * ny}`; const m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; const c = pt([0, 0, 0]); const ol = Math.hypot(m[0] - c[0], m[1] - c[1]) || 1; dims[i].style.transform = `translate(${m[0] + (m[0] - c[0]) / ol * 34}px,${m[1] + (m[1] - c[1]) / ol * 26}px) translate(-50%,-50%)`; });
      svg.setAttribute('d', d);
    }
    root.style.setProperty('--dims', dO); root.style.setProperty('--scrim', seg(p, 0.34, 0.46));
  };
  const draw = () => { place(); aim(); renderer.render(scene, cam); overlay(); };
  const tick = (t) => {
    if (!running) return; if (!visible) { running = false; return; } const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    if (introT < 1 && root.classList.contains('live')) introT = Math.min(1, introT + dt / 1.9);
    p += (target - p) * (1 - Math.exp(-dt * 9)); if (Math.abs(target - p) < 0.0004) p = target;
    draw();
    if (!root.classList.contains('live')) requestAnimationFrame(() => root.classList.add('live'));
    if (p === target && introT >= 1) { running = false; return; } requestAnimationFrame(tick);
  };
  const wake = () => { if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(tick); } };
  const read = () => { const r = root.getBoundingClientRect(); target = clamp(-r.top / Math.max(1, r.height - stage.clientHeight)); if (target !== p) wake(); };
  const size = () => { const W2 = stage.clientWidth, H2 = stage.clientHeight; if (W2 === w && Math.abs(H2 - h) < 2) return; w = W2; h = H2; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 1.6)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 0.85 ? 38 : 30; cam.updateProjectionMatrix(); root.querySelector('.dims').setAttribute('viewBox', `0 0 ${w} ${h}`); wake(); };
  addEventListener('scroll', read, { passive: true }); addEventListener('resize', () => { size(); read(); });
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) { read(); wake(); } }).observe(root);
  // starts where the visitor already is, without replaying the opening
  const r0 = root.getBoundingClientRect(); if (r0.top < -80) introT = 1; size(); read(); p = target;
  renderer.compileAsync ? renderer.compileAsync(scene, cam).then(wake, wake) : wake();
  window.__hero = { set: (v) => { introT = 1; p = target = v; draw(); }, tris: () => renderer.info.render };
}
