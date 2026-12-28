// Home scene, drawn with a small purpose-built WebGL2 renderer: every solid is one instanced box in a single draw call,
// and the cells inside each block are traced in the shader, so depth and shadows need no extra geometry or shadow maps.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const outCubic = (t) => 1 - (1 - t) ** 3;
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const MAXB = 14;

const COMMON = `precision highp float; precision highp sampler2D;
uniform vec3 uCam, uSun, uInv; uniform vec2 uFog; uniform sampler2D uN;
vec3 done(vec3 c, float d){ c = mix(c, vec3(1.0), smoothstep(uFog.x, uFog.y, d)); return pow(c, vec3(0.4545)); }`;
// soft shadow of upright boxes: how far the ray towards the sun travels inside each one
const SHADE = `uniform int uC; uniform vec3 uBc[${MAXB}], uBh[${MAXB}];
float shade(vec3 p){ float s = 1.0; for (int i = 0; i < uC; i++) { vec3 o = uBc[i] - p, m = o * uInv, k = uBh[i] * abs(uInv), lo = m - k, hi = m + k; float n = max(max(lo.x, lo.y), max(lo.z, 0.0)), f = min(hi.x, min(hi.y, hi.z)); s *= 1.0 - smoothstep(0.0, 0.05 + 0.11 * n, f - n); } return s; }`;
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 iC; layout(location=3) in vec4 iS; layout(location=4) in vec4 iQ; layout(location=5) in vec3 iT;
uniform mat4 uVP; uniform vec3 uCam; out vec3 vP, vW, vD; flat out vec3 vN, vNw, vS, vT; flat out float vK, vL;
vec3 rot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main(){ vS = iS.xyz; vK = iS.w; vL = iC.w; vP = aP * iS.xyz; vN = aN; vNw = rot(iQ, aN); vT = iT; vW = rot(iQ, vP) + iC.xyz; vD = rot(vec4(-iQ.xyz, iQ.w), vW - uCam); gl_Position = uVP * vec4(vW, 1.0); }`;
const FS = `#version 300 es
${COMMON}
${SHADE}
in vec3 vP, vW, vD; flat in vec3 vN, vNw, vS, vT; flat in float vK, vL; out vec4 o;
const vec3 WARM = vec3(1.04, 0.98, 0.91);
void main(){
  vec3 V = uCam - vW; float dist = length(V); vec3 n = vNw; vec3 base; float occ = 1.0, wet = 1.0;
  if (vK < 0.5) {
    vec3 a = abs(vN); vec2 uv, sz, pit; float ridge = 0.0;
    if (a.z > 0.5) { uv = vP.xy; sz = vS.xy; pit = vec2(0.2); } else if (a.x > 0.5) { uv = vP.zy; sz = vS.zy; pit = vec2(0.4, 0.2); } else { uv = vP.zx; sz = vS.zx; pit = vec2(0.4, 0.2); }
    vec2 fw = fwidth(uv); float px = max(fw.x, fw.y); vec2 nb = max(vec2(1.0), floor(sz / pit + 0.5)), ps = sz / nb, u = uv + sz * 0.5, id = min(floor(u / ps), nb - 1.0), q = u - (id + 0.5) * ps;
    float h = fract(sin(dot(id + vT.xy * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
    base = vec3(0.590, 0.170, 0.072) * vT * (0.86 + 0.24 * h);
    float gr = texture(uN, uv * 4.0 + vT.xy * 3.0).r; base *= 0.80 + 0.40 * gr;
    vec2 ed = ps * 0.5 - abs(q); float e = min(ed.x, ed.y), sep = nb.x * nb.y > 1.5 ? 1.0 : 0.45;
    occ *= mix(1.0 - 0.62 * sep, 1.0, smoothstep(0.0, max(0.0035, px * 1.4), e));
    if (a.z > 0.5) {
      const float cw = 0.05367, cp = 0.06217, hf = 0.026835; vec2 g = clamp(floor(q / cp + 0.5), -1.0, 1.0), l = q - g * cp; vec2 ab = abs(l) - (hf - 0.004); float sd = length(max(ab, 0.0)) + min(max(ab.x, ab.y), 0.0) - 0.004;
      float inside = 1.0 - smoothstep(-px * 0.6, px * 0.6 + 0.0004, sd);
      vec3 d = normalize(vD); float tx = (hf - l.x * sign(d.x)) / max(abs(d.x), 1e-4), ty = (hf - l.y * sign(d.y)) / max(abs(d.y), 1e-4), dep = min(tx, ty) * abs(d.z);
      float wall = tx < ty ? (d.x * uSun.x < 0.0 ? 0.92 : 0.62) : (d.y < 0.0 ? 1.05 : 0.5); float lit = 0.05 + 0.80 * exp(-dep * 15.0);
      vec3 hole = base * vec3(1.02, 0.86, 0.80) * lit * wall; hole = mix(hole, base * 0.05, smoothstep(0.24, 0.4, dep));
      float far = smoothstep(0.16, 0.55, px / cw); hole = mix(hole, base * 0.23, far);
      float rim = smoothstep(0.0, 0.0022 + px, sd) ; base = mix(base * (0.90 + 0.10 * rim), hole, inside);
    } else {
      float w = a.x > 0.5 ? vP.y : vP.x, pw = a.x > 0.5 ? fw.y : fw.y, am = 1.0 - smoothstep(0.22, 0.60, pw * 100.0), ph = 6.28318 * w * 100.0;
      occ *= 1.0 - 0.30 * am * smoothstep(0.2, -1.0, cos(ph)); vec3 t = a.x > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0); ridge = sin(ph) * 0.42 * am;
      n = normalize(n + (a.x > 0.5 ? vec3(0.0, ridge, 0.0) : vec3(ridge, 0.0, 0.0)));
    }
  } else if (vK < 1.5) base = vec3(0.030, 0.118, 0.440);
  else { vec2 uv = abs(vN.z) > 0.5 ? vP.xy : abs(vN.x) > 0.5 ? vP.zy : vP.xz; float g = texture(uN, uv * 0.9).r * 0.55 + texture(uN, uv * 3.3).r * 0.45; base = (vK < 2.5 ? vec3(0.66, 0.645, 0.61) : vec3(0.52, 0.49, 0.44)) * (0.70 + 0.60 * g); }
  float nl = max(dot(n, uSun), 0.0); float s = nl > 0.0 && vL > 0.5 ? shade(vW + vNw * 0.012) : 1.0; occ *= mix(0.72, 1.0, smoothstep(-0.02, 0.28, vW.y));
  vec3 amb = mix(vec3(0.60, 0.53, 0.48), vec3(0.94, 0.97, 1.0), n.y * 0.5 + 0.5) * 0.66; vec3 c = base * (amb + WARM * nl * s * 1.18) * occ;
  o = vec4(done(c, dist), 1.0);
}`;
const GVS = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vW; void main(){ vW = vec3(aP.x * 44.0, 0.0, aP.z * 44.0 - 4.0); gl_Position = uVP * vec4(vW, 1.0); }`;
const GFS = `#version 300 es
${COMMON}
uniform sampler2D uS, uL; uniform vec4 uSr, uLr; in vec3 vW; out vec4 o;
void main(){ float d = length(uCam - vW); if (d > uFog.y) { o = vec4(1.0); return; }
  float a = texture(uN, vW.xz * 0.23).r, b = texture(uN, vW.xz * 1.31).r, e = texture(uN, vW.zx * 5.1).r; vec3 c = vec3(0.735, 0.712, 0.672) * (0.74 + 0.50 * (a * 0.34 + b * 0.36 + e * 0.30)); c *= 1.0 - 0.30 * smoothstep(0.66, 0.78, e);
  vec2 q = texture(uS, (vW.xz - uSr.xy) * uSr.zw).rg * texture(uL, (vW.xz - uLr.xy) * uLr.zw).rg;
  o = vec4(done(c * q.y * mix(vec3(0.50, 0.53, 0.58), vec3(1.0), q.x), d), 1.0); }`;
// shadows on the ground are drawn into a small texture, and only again when something moves
const LVS = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; uniform vec4 uR; out vec3 vW; void main(){ vW = vec3(uR.x + (aP.x + 0.5) / uR.z, 0.002, uR.y + (aP.z + 0.5) / uR.w); gl_Position = vec4(aP.x * 2.0, aP.z * 2.0, 0.0, 1.0); }`;
const LFS = `#version 300 es
precision highp float; uniform vec3 uInv; ${SHADE}
in vec3 vW; out vec4 o; void main(){ float k = 1.0; for (int i = 0; i < uC; i++) { if (uBc[i].y - uBh[i].y > 0.12) continue; vec2 r = max(abs(vW.xz - uBc[i].xz) - uBh[i].xz, 0.0); k *= 1.0 - 0.42 * exp(-length(r) * 9.0); } vec2 e = smoothstep(0.0, 0.04, min((vW.xz - uR.xy) * uR.zw, 1.0 - (vW.xz - uR.xy) * uR.zw)); o = vec4(mix(vec2(1.0), vec2(shade(vW), k), e.x * e.y), 0.0, 1.0); }`.replace('in vec3 vW;', 'uniform vec4 uR; in vec3 vW;');

const CUBE = (() => { const v = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, w = (ax + 2) % 3; const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; if (s < 0) q.reverse(); q.forEach(([a, b]) => { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = s / 2; p[u] = a / 2; p[w] = b / 2; n[ax] = s; v.push(...p, ...n); }); } return new Float32Array(v); })();
const qy = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const qxy = (x, y) => { const a = Math.sin(x / 2), b = Math.cos(x / 2), c = Math.sin(y / 2), d = Math.cos(y / 2); return [a * d, b * c, a * c, b * d]; };
const qrot = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; };

export function mount(root) {
  const canvas = root.querySelector('canvas'), stage = root.querySelector('.stage');
  const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance', desynchronized: false });
  if (!gl) throw new Error('no webgl2');
  const s = document.documentElement.dir === 'rtl' ? 1 : -1, still = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 760;
  const build = (v, f) => { const p = gl.createProgram(); for (const [t, x] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, x); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
  const pB = build(VS, FS), pG = build(GVS, GFS), pL = build(LVS, LFS);
  const check = (p) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((x) => gl.getShaderInfoLog(x)).join()); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return u; };

  // ---------- one grain texture for clay, concrete and ground
  { const N = 256, d = new Uint8Array(N * N); let q = 9; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647); const oct = [8, 24, 64].map((c) => ({ c, v: Float32Array.from({ length: c * c }, r) })); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0; oct.forEach(({ c, v }, i) => { const fx = x / N * c, fy = y / N * c, x0 = fx | 0, y0 = fy | 0, u = ease(fx - x0), w = ease(fy - y0), x1 = (x0 + 1) % c, y1 = (y0 + 1) % c; t += mix(mix(v[y0 * c + x0], v[y0 * c + x1], u), mix(v[y1 * c + x0], v[y1 * c + x1], u), w) * [0.22, 0.26, 0.26][i]; }); d[y * N + x] = clamp(t + r() * 0.26) * 255; }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); }

  // ---------- everything in the scene, as boxes: centre, size, turn, tint
  let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); const tone = (v) => { const a = 1 - rnd() * v; return [a, a * (1 - rnd() * v * 0.3), a * (1 - rnd() * v * 0.5)]; };
  const N = 96, items = []; items.live = true; const put = (c, z, k, q = [0, 0, 0, 1], t = [1, 1, 1]) => items.push([...c, items.live ? 1 : 0, ...z, k, ...q, ...t]) - 1;
  const PX = s * -0.35, PZ = 0.9, WX = s * 4.6, WZ = 0.7, from = [], to = [], J = 0.01;
  for (let l = 7; l >= 0; l--) for (let k = 1; k >= 0; k--) for (let i = 0; i < 6; i++) from.push([PX + (i - 2.5) * 0.202, 0.1 + l * 0.201, PZ + (k - 0.5) * 0.402, l]);
  for (let r = 0; r < 10; r++) { const y = 0.16 + r * (0.2 + J); if (r % 2 === 0) for (let i = 0; i < 9; i++) to.push([(i - 4) * 0.41, y, 1]); else for (let i = 0; i < 10; i++) to.push(i === 0 ? [-1.74, y, 0.5] : i === 9 ? [1.74, y, 0.5] : [(i - 4.5) * 0.41, y, 1]); }
  from.forEach((f) => put(f.slice(0, 3), [0.2, 0.2, 0.4], 0, undefined, tone(0.13)));
  const FR = items.length; [[4.5, 0.05, 0.62, 0, 0], [0.32, 2.62, 0.32, -2.03, 0], [0.32, 2.62, 0.32, 2.03, 0], [4.38, 0.34, 0.32, 0, 2.3]].forEach(([a, b, c, x, y]) => put([WX + x, y + b / 2, WZ], [a, b, c], 2)); const MO = put([WX, 0, WZ], [3.7, 0.01, 0.17], 3) ;
  const own = [], T0 = items.length; const tie = (x, y, z, a, b, c, v) => { own.push([x, y, z, a, b, c, v]); put([x, y, z], [a, b, c], 1); };
  [-0.42, 0, 0.42].forEach((dx) => { [0, 1].forEach((b) => [-1, 1].forEach((d) => tie(PX + dx, 0.402 + b * 0.804, PZ + d * 0.404, 0.018, 0.806, 0.006, 1))); tie(PX + dx, 1.611, PZ, 0.018, 0.006, 0.812, 0); }); [0.2, 0.6, 1.0, 1.4].forEach((y) => [-1, 1].forEach((d) => { tie(PX, y, PZ + d * 0.404, 1.226, 0.016, 0.006, 0); tie(PX + d * 0.61, y, PZ, 0.006, 0.016, 0.812, 0); }));
  const LIVE = items.length; items.live = false;
  // the yard behind it: strapped bundles, one box each
  const casters = []; const stacks = [[-3.05, 0.35, 3], [-3.05, -1.05, 2], [-3.05, -2.45, 3], [-3.05, -3.85, 3], [-3.05, -5.25, 2], [1.15, -2.7, 2], [1.15, -4.1, 3], [1.15, -5.5, 2], [1.15, -6.9, 3], [-4.7, -1.8, 3], [-4.7, -3.2, 3]];
  stacks.forEach(([x, z, m]) => { const n = small ? 2 : m; let top = 0; for (let b = 0; b < n; b++) { const h = 0.8, bx = s * x + (rnd() - 0.5) * 0.05, bz = z + (rnd() - 0.5) * 0.05, y = top + h / 2; put([bx, y, bz], [1.2, h, 0.8], 0, undefined, tone(0.2)); [-0.36, 0.05, 0.42].forEach((d) => put([bx + d, y, bz + 0.403], [0.018, h, 0.006], 1)); [0.28, 0.74].forEach((f) => { put([bx, top + h * f, bz + 0.403], [1.212, 0.016, 0.006], 1); [-1, 1].forEach((d) => put([bx + d * 0.603, top + h * f, bz], [0.006, 0.016, 0.81], 1)); }); top += h + 0.004; } casters.push([[s * x, top / 2, z], [0.6, top / 2, 0.4]]); });
  const near = casters;

  const F = 15, data = new Float32Array(items.flat()), vb = gl.createBuffer(), ib = gl.createBuffer(); const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, CUBE, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); [[2, 4, 0], [3, 4, 16], [4, 4, 32], [5, 3, 48]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, F * 4, o); gl.vertexAttribDivisor(i, 1); });
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(1, 1, 1, 1);
  const layer = (x0, z0, wx, wz, a, b, unit) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, a, b); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { f, a, b, r: [x0, z0, 1 / wx, 1 / wz] }; };
  const yard = layer(s > 0 ? -9 : -7, -10.5, 16, 13, 768, 624, 1), stand = layer(s > 0 ? -4 : -8, -3, 12, 6, 384, 192, 2);
  const bake = (L) => { const u = U[2]; gl.bindFramebuffer(gl.FRAMEBUFFER, L.f); gl.viewport(0, 0, L.a, L.b); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(pL); gl.uniform4fv(u.uR, L.r); gl.uniform3fv(u.uInv, INV); gl.uniform1i(u.uC, bn); gl.uniform3fv(u.uBc, bc); gl.uniform3fv(u.uBh, bh); gl.drawArrays(gl.TRIANGLES, 18, 6); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); };

  const ends = []; { let c = 0; for (let r = 0; r < 10; r++) { c += r % 2 ? 10 : 9; ends.push(c - 1); } }
  const heroPos = [WX - s * 0.1, 1.32, WZ + 2.35]; let introT = still ? 1 : 0, p = 0, target = 0, w = 0, h = 0, last = 0, running = false, visible = true, key = '', U, hq, hp, vp;
  const bc = new Float32Array(MAXB * 3), bh = new Float32Array(MAXB * 3); let bn = 0, lit = 0, sky = ''; const cast = (c, z) => { if (bn < MAXB && z[1] > 0.004) { bc.set(c, bn * 3); bh.set(z, bn * 3); bn++; } };
  const at = (i, c, z, q) => { const o = i * F; data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; if (z) { data[o + 4] = z[0]; data[o + 5] = z[1]; data[o + 6] = z[2]; } if (q) data.set(q, o + 8); };
  const place = () => {
    const k = `${introT.toFixed(4)}|${clamp(p, 0.3, 1).toFixed(5)}`; if (k === key) return; key = k; const open = seg(p, 0.3, 0.37), fly = seg(p, 0.34, 0.74); let left = 0;
    for (let i = 0; i < N; i++) {
      const f = from[i], drop = introT < 1 ? 1 - outCubic(clamp((introT - f[3] * 0.075) / 0.36)) : 0, a = [f[0], f[1] + drop * 3.2, f[2]];
      if (i < 95) { const g = to[i], t = ease(clamp((fly - (i / 95) * 0.72) / 0.28)), u = Math.sin(Math.PI * t); const c = mix3(a, [WX + g[0], g[1], WZ], t); c[1] += u * (0.75 + (i % 7) * 0.06); c[2] += u * 0.55; at(i, c, [0.2, 0.2, 0.4 * mix(1, g[2], t)], qy(Math.PI / 2 * ease(clamp(t * 1.25)))); if (t < 0.02 && drop < 0.05) left = Math.max(left, f[1] + 0.1); }
      else { const t = ease(seg(p, 0.7, 0.9)); hp = mix3(a, heroPos, t); hp[1] += Math.sin(Math.PI * t) * 0.5; hq = qxy(mix(0, 0.42, t), mix(0, s * (0.72 + seg(p, 0.86, 1) * 0.35), t)); at(i, hp, null, hq); }
    }
    let mh = 0; ends.forEach((q, r) => { if (clamp((fly - (q / 95) * 0.72) / 0.28) >= 0.97) mh = (r + 1) * 0.21; }); at(MO, [WX, 0.05 + mh / 2, WZ], [mh ? 3.7 : 0, mh, 0.17]);
    const st = (introT < 1 ? clamp((introT - 0.86) / 0.14) : 1) * (1 - open); own.forEach(([x, y, z, a, b, c, v], i) => at(T0 + i, [x, y, z], st < 0.002 ? [0, 0, 0] : [!v && a > 0.1 ? a * st : a, v ? b * st : b, !v && c > 0.1 ? c * st : c]));
    bn = 0;
    const FZ = [[4.5, 0.05, 0.62, 0], [0.32, 2.62, 0.32, -2.03], [0.32, 2.62, 0.32, 2.03], [4.38, 0.34, 0.32, 0]]; FZ.forEach(([a, b, c, x], i) => { const t = ease(seg(p, 0.31 + i * 0.01, 0.4 + i * 0.012)), hh = i === 3 ? (t > 0.001 ? b : 0) : b * t, y = i === 3 ? mix(-0.4, 2.3, t) + b / 2 : hh / 2; at(FR + i, [WX + x, y, WZ], [hh ? a : 0, hh, c]); if (i && hh) cast([WX + x, y, WZ], [a / 2, hh / 2, c / 2]); });
    if (p > 0.72) cast(hp, [0.15, 0.1, 0.17]); lit = bn; if (mh) cast([WX, 0.05 + mh / 2, WZ], [1.85, mh / 2, 0.095]); if (left) cast([PX, left / 2, PZ], [0.605, left / 2, 0.402]); const sk = `${bn}|${bh.slice(0, bn * 3).join()}|${p > 0.72 ? hp : 0}`; if (sk !== sky) { sky = sk; bake(stand); }
    gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, LIVE * F);
  };
  const K = [[0, [s * -1.75, 1.5, 6.9], [s * -0.42, 0.92, 0.2]], [0.12, [s * -1.7, 1.48, 6.5], [s * -0.42, 0.9, 0.3]], [0.28, [s * -1.5, 1.3, 4.7], [s * -0.38, 0.82, 0.9]], [0.42, [s * 1.2, 1.75, 6.6], [s * 1.9, 1.0, 0.8]], [0.62, [s * 4.2, 1.6, 9.3], [s * 4.55, 1.2, 0.7]], [0.76, [s * 4.3, 1.55, 9.0], [s * 4.6, 1.22, 0.7]], [0.92, [s * 4.5, 1.55, 6.6], [s * 4.5, 1.28, 0.7]], [1, [s * 4.5, 1.55, 6.5], [s * 4.5, 1.28, 0.7]]];
  const SUN = (() => { const v = [s * 3.4, 5.8, 4.6], l = Math.hypot(...v); return v.map((x) => x / l); })(); let cam, D; const INV = SUN.map((x) => 1 / x);
  const aim = () => {
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const t = ease(seg(p, K[i][0], K[i + 1][0])); cam = mix3(K[i][1], K[i + 1][1], t); const ct = mix3(K[i][2], K[i + 1][2], t);
    if (w / h < 0.85) { const k = p > 0.76 ? mix(1.62, 1.1, ease(seg(p, 0.76, 0.92))) : p < 0.3 ? 1.12 : mix(1.12, 1.62, ease(seg(p, 0.3, 0.45))); cam = cam.map((v, j) => ct[j] + (v - ct[j]) * k); }
    const z = cam.map((v, j) => v - ct[j]); D = Math.hypot(...z); z.forEach((_, j) => (z[j] /= D)); const xl = Math.hypot(z[0], z[2]), x = [z[2] / xl, 0, -z[0] / xl], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
    const f = 1 / Math.tan((w / h < 0.85 ? 38 : 30) * Math.PI / 360), a = f / (w / h), n = 0.3, r = 40, A = (r + n) / (n - r), B = 2 * r * n / (n - r);
    // keeps the subject beside the text on wide screens and under it on phones
    const wide = clamp((w / h - 0.9) / 0.6), ox = s * 0.39 * wide, oy = 2 * mix(p < 0.1 ? 0.17 : mix(0.17, 0.1, seg(p, 0.1, 0.25)), 0.03, wide);
    const tr = (e) => -(e[0] * cam[0] + e[1] * cam[1] + e[2] * cam[2]); const X = [...x, tr(x)], Y = [...y, tr(y)], Z = [...z, tr(z)]; vp = new Float32Array(16); for (let j = 0; j < 4; j++) { vp[j * 4] = a * X[j] + ox * Z[j]; vp[j * 4 + 1] = f * Y[j] + oy * Z[j]; vp[j * 4 + 2] = A * Z[j] + (j === 3 ? B : 0); vp[j * 4 + 3] = -Z[j]; }
  };
  const render = () => { gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); for (const [pr, u, n] of [[pB, U[0], items.length], [pG, U[1], 0]]) { gl.useProgram(pr); gl.uniform1i(u.uN, 0); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uCam, cam); gl.uniform3fv(u.uSun, SUN); gl.uniform2f(u.uFog, D + 0.4, D + 10.5); if (n) { gl.uniform3fv(u.uInv, INV); gl.uniform1i(u.uC, lit); gl.uniform3fv(u.uBc, bc); gl.uniform3fv(u.uBh, bh); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n); } else { gl.uniform1i(u.uS, 1); gl.uniform1i(u.uL, 2); gl.uniform4fv(u.uSr, yard.r); gl.uniform4fv(u.uLr, stand.r); gl.drawArrays(gl.TRIANGLES, 18, 6); } } };

  const dims = [...root.querySelectorAll('.dim')], caps = [...root.querySelectorAll('.cap')], hero = root.querySelector('.hero-copy'), svg = root.querySelector('.dims path'), ranges = [[0.15, 0.2, 0.28, 0.33], [0.42, 0.48, 0.68, 0.74], [0.84, 0.89, 2, 3]]; const seen = new Map(); const css = (el, k, v) => { const id = seen.get(el) || seen.set(el, {}).get(el); if (id[k] !== v) { id[k] = v; if (k[0] === '-') el.style.setProperty(k, v); else el.style[k] = v; } };
  const pt = (a) => { const q = qrot(hq, a), v = [q[0] + hp[0], q[1] + hp[1], q[2] + hp[2], 1], m = (j) => vp[j] * v[0] + vp[4 + j] * v[1] + vp[8 + j] * v[2] + vp[12 + j], k = m(3); return [(m(0) / k + 1) / 2 * w, (1 - m(1) / k) / 2 * h]; };
  const overlay = () => {
    const ho = +(1 - seg(p, 0.04, 0.12)).toFixed(3); css(hero, 'opacity', ho); css(hero, 'visibility', ho < 0.01 ? 'hidden' : 'visible'); css(hero, 'transform', `translate3d(0,${(-seg(p, 0.02, 0.14) * 60).toFixed(1)}px,0)`);
    caps.forEach((c, i) => { const r = ranges[i], o = +(seg(p, r[0], r[1]) * (1 - seg(p, r[2], r[3]))).toFixed(3); css(c, 'opacity', o); css(c, 'visibility', o < 0.01 ? 'hidden' : 'visible'); });
    const dO = +seg(p, 0.9, 0.95).toFixed(3); if (dO > 0) { const g = 0.045, E = s > 0 ? [[[-0.1, 0.1 + g, 0.2], [-0.1, 0.1 + g, -0.2]], [[-0.1, -0.1 - g, 0.2], [0.1, -0.1 - g, 0.2]], [[0.1 + g, -0.1, 0.2], [0.1 + g, 0.1, 0.2]]] : [[[0.1, 0.1 + g, 0.2], [0.1, 0.1 + g, -0.2]], [[-0.1, -0.1 - g, 0.2], [0.1, -0.1 - g, 0.2]], [[-0.1 - g, -0.1, 0.2], [-0.1 - g, 0.1, 0.2]]]; const c = pt([0, 0, 0]); let d = '';
      E.forEach(([a, b], i) => { const u = pt(a), v = pt(b), L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = -(v[1] - u[1]) / L * 7, ny = (v[0] - u[0]) / L * 7, m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], ol = Math.hypot(m[0] - c[0], m[1] - c[1]) || 1; d += `M${u}L${v}M${u[0] - nx} ${u[1] - ny}l${2 * nx} ${2 * ny}M${v[0] - nx} ${v[1] - ny}l${2 * nx} ${2 * ny}`; dims[i].style.transform = `translate(${m[0] + (m[0] - c[0]) / ol * 34}px,${m[1] + (m[1] - c[1]) / ol * 26}px) translate(-50%,-50%)`; }); svg.setAttribute('d', d); }
    css(root, '--dims', dO); css(root, '--scrim', +seg(p, 0.34, 0.46).toFixed(3));
  };
  const draw = () => { place(); aim(); render(); overlay(); };

  // resolution follows the device: it drops while a slow phone scrolls and returns to full as soon as the picture rests
  let dpr = 1, q = 1, slow = 0; const fit = (k) => { const r = Math.min(dpr, small ? 2 : 1.75) * k, a = Math.round(w * r), b = Math.round(h * r); if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; } };
  const tick = (t) => {
    if (!running) return; if (!visible) { running = false; return; } const raw = t - last, dt = Math.min(0.05, raw / 1000 || 0.016); last = t;
    if (raw > 21 && raw < 200) { if (++slow > 5 && q > 0.5) { q = Math.max(0.5, q - 0.15); slow = 0; } } else if (raw <= 21) slow = Math.max(0, slow - 0.25);
    const live = root.classList.contains('live'); if (introT < 1 && live) introT = Math.min(1, introT + dt / 1.7);
    p += (target - p) * (1 - Math.exp(-dt * 10)); if (Math.abs(target - p) < 0.0004) p = target; const rest = p === target && introT >= 1; fit(rest ? 1 : q); draw(); if (!live) root.classList.add('live');
    if (rest) { running = false; return; } requestAnimationFrame(tick);
  };
  const wake = () => { if (!running && visible && U && !gl.isContextLost()) { running = true; last = performance.now(); requestAnimationFrame(tick); } };
  const read = () => { const r = root.getBoundingClientRect(); target = clamp(-r.top / Math.max(1, r.height - stage.clientHeight)); if (target !== p) wake(); };
  const size = () => { const a = stage.clientWidth, b = stage.clientHeight; if (a === w && Math.abs(b - h) < 2) return; w = a; h = b; dpr = devicePixelRatio || 1; root.querySelector('.dims').setAttribute('viewBox', `0 0 ${w} ${h}`); wake(); };
  // phones may drop the drawing context of a tab left in the background; the page redraws itself when it returns
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; root.classList.remove('live'); }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  addEventListener('scroll', read, { passive: true }); addEventListener('resize', () => { size(); read(); }); new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) { read(); wake(); } }).observe(root);
  // starts where the visitor already is, without replaying the opening
  if (root.getBoundingClientRect().top < -80) introT = 1; size(); read(); p = target;
  return new Promise((ok, no) => { const par = gl.getExtension('KHR_parallel_shader_compile'); const go = () => { if (par && !(gl.getProgramParameter(pB, par.COMPLETION_STATUS_KHR) && gl.getProgramParameter(pG, par.COMPLETION_STATUS_KHR) && gl.getProgramParameter(pL, par.COMPLETION_STATUS_KHR))) return setTimeout(go, 12); try { U = [check(pB), check(pG), check(pL)]; near.forEach((c) => cast(...c)); bake(yard); window.__hero = { set: (v) => { introT = 1; p = target = v; fit(1); draw(); }, tris: () => ({ calls: 2, triangles: items.length * 12 + 2 }) }; wake(); ok(); } catch (e) { no(e); } }; go(); });
}
