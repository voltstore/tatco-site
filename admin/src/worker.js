/*
  TATCO (تاتكو) — admin panel (Cloudflare Worker).
  Serves the admin site at "/" and a small API at "/api/*".
  Edits go straight to the GitHub repo; the GitHub Action rebuilds the site.

  Bindings (Cloudflare dashboard → Worker → Settings):
    KV namespace  ADMIN_KV
    Secret        GITHUB_TOKEN    fine-grained token: this repo only, Contents read/write (+ Actions read, optional)
    Secret        SESSION_SECRET  any long random text
    Variable      REPO            OWNER/REPO
    Variable      BRANCH          main
    Variable      SITE_URL        https://OWNER.github.io/REPO/
    Variable      DEFAULT_PIN     333   (used only until the first change in settings)
*/
import UI_HTML from './ui.html';
import SCHEMA from './schema.json';

const CONTENT_PATH = 'src/content/site.json';
const SESSION_HOURS = 12;
const IP_LIMIT = 5, IP_WINDOW = 15 * 60;          // 5 wrong tries → 15 min lock per device
const GLOBAL_LIMIT = 40, GLOBAL_WINDOW = 60 * 60; // 40 wrong tries an hour from everywhere → 1 h lock
const PBKDF2_ITER = 20000;
const PROTECTED = /^\/uploads\/(logo-|mark-)/;

const enc = new TextEncoder();
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});
const fail = (msg, status = 400, extra = {}) => json({ error: msg, ...extra }, status);

/* ---------- small crypto helpers ---------- */
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uText = (s) => b64u(enc.encode(s));
const unb64uText = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
function bytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const b64ToBytes = (b64) => Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0));
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function hashSecret(secret, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: PBKDF2_ITER }, key, 256);
  return b64u(bits);
}
const newSalt = () => b64u(crypto.getRandomValues(new Uint8Array(16)));
async function hmac(env, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

/* ---------- login settings in KV ---------- */
async function getAuth(env) {
  let auth = await env.ADMIN_KV.get('auth', 'json');
  if (!auth) {
    const pin = String(env.DEFAULT_PIN || '333');
    const salt = newSalt();
    auth = { method: 'pin', pinLength: pin.length, pinSalt: salt, pinHash: await hashSecret(pin, salt), email: '', passSalt: '', passHash: '', gen: 1 };
    await env.ADMIN_KV.put('auth', JSON.stringify(auth));
  }
  return auth;
}
async function checkSecret(auth, { pin, email, password }) {
  if (auth.method === 'pin') {
    if (typeof pin !== 'string' || !/^\d+$/.test(pin) || pin.length !== auth.pinLength) return false;
    return safeEqual(await hashSecret(pin, auth.pinSalt), auth.pinHash);
  }
  if (typeof email !== 'string' || typeof password !== 'string') return false;
  const okEmail = email.trim().toLowerCase() === auth.email;
  const okPass = safeEqual(await hashSecret(password, auth.passSalt), auth.passHash);
  return okEmail && okPass;
}

async function makeToken(env, auth) {
  const body = b64uText(JSON.stringify({ exp: Date.now() + SESSION_HOURS * 3600e3, gen: auth.gen }));
  return `${body}.${await hmac(env, body)}`;
}
async function session(req, env) {
  const h = req.headers.get('authorization') || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [body, sig] = tok.split('.');
  if (!body || !sig || !safeEqual(await hmac(env, body), sig)) return null;
  let data;
  try { data = JSON.parse(unb64uText(body)); } catch { return null; }
  if (!data.exp || data.exp < Date.now()) return null;
  const auth = await getAuth(env);
  return data.gen === auth.gen ? auth : null;
}

/* ---------- brute-force protection ---------- */
async function lockState(env, ip) {
  const [mine, all] = await Promise.all([env.ADMIN_KV.get(`fail:${ip}`, 'json'), env.ADMIN_KV.get('fail:all', 'json')]);
  const now = Date.now();
  if (mine && mine.n >= IP_LIMIT && mine.until > now) return { locked: true, wait: Math.ceil((mine.until - now) / 60000) };
  if (all && all.n >= GLOBAL_LIMIT && all.until > now) return { locked: true, wait: Math.ceil((all.until - now) / 60000) };
  return { locked: false, mine };
}
async function noteFailure(env, ip) {
  const now = Date.now();
  const bump = async (key, win) => {
    const cur = await env.ADMIN_KV.get(key, 'json');
    const fresh = !cur || cur.until < now;
    const v = { n: fresh ? 1 : cur.n + 1, until: fresh ? now + win * 1000 : cur.until };
    await env.ADMIN_KV.put(key, JSON.stringify(v), { expirationTtl: Math.max(60, win) });
    return v;
  };
  const [mine] = await Promise.all([bump(`fail:${ip}`, IP_WINDOW), bump('fail:all', GLOBAL_WINDOW)]);
  return Math.max(0, IP_LIMIT - mine.n);
}

/* ---------- GitHub ---------- */
function gh(env, path, init = {}) {
  const api = (env.GITHUB_API || 'https://api.github.com').replace(/\/$/, '');
  return fetch(`${api}/repos/${env.REPO}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      'user-agent': 'iq-admin',
      'x-github-api-version': '2022-11-28',
      accept: 'application/vnd.github+json',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });
}
const branch = (env) => env.BRANCH || 'main';
const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');
async function getFileMeta(env, repoPath) {
  const r = await gh(env, `/contents/${encPath(repoPath)}?ref=${branch(env)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
}
async function putFile(env, repoPath, b64, message, sha) {
  const r = await gh(env, `/contents/${encPath(repoPath)}`, {
    method: 'PUT', body: JSON.stringify({ message, content: b64, branch: branch(env), ...(sha ? { sha } : {}) }),
  });
  if (r.status === 409 || r.status === 422) return { conflict: true };
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

// "/uploads/gallery/x.webp" → "public/uploads/gallery/x.webp"; refuses anything else
function uploadPath(p) {
  if (typeof p !== 'string' || p.includes('..') || !/^\/uploads\/[a-z0-9][a-z0-9/_-]*\.(webp|jpe?g|png|svg|pdf|mp4)$/i.test(p)) return null;
  return `public${p}`;
}

/* ---------- routes ---------- */
async function api(req, env, url) {
  const route = `${req.method} ${url.pathname.replace(/\/+$/, '')}`;
  const ip = req.headers.get('cf-connecting-ip') || 'local';

  if (route === 'GET /api/auth-info') {
    const auth = await getAuth(env);
    return json({ method: auth.method, pinLength: auth.pinLength, site: env.SITE_URL || '' });
  }

  if (route === 'POST /api/login') {
    const ls = await lockState(env, ip);
    if (ls.locked) return fail('locked', 429, { wait: ls.wait });
    const auth = await getAuth(env);
    const body = await req.json().catch(() => ({}));
    if (!(await checkSecret(auth, body))) {
      const left = await noteFailure(env, ip);
      return fail('wrong', 401, { left });
    }
    await env.ADMIN_KV.delete(`fail:${ip}`);
    return json({ token: await makeToken(env, auth) });
  }

  // everything below needs a session
  const auth = await session(req, env);
  if (!auth) return fail('auth', 401);

  if (route === 'GET /api/schema') return json(SCHEMA);

  if (route === 'GET /api/content') {
    const meta = await getFileMeta(env, CONTENT_PATH);
    if (!meta) return fail('missing content', 500);
    let text;
    if (meta.content && meta.encoding === 'base64') text = new TextDecoder().decode(b64ToBytes(meta.content));
    else {
      const raw = await gh(env, `/contents/${CONTENT_PATH}?ref=${branch(env)}`, { headers: { accept: 'application/vnd.github.raw' } });
      text = await raw.text();
    }
    return json({ content: JSON.parse(text), sha: meta.sha });
  }

  if (route === 'PUT /api/content') {
    const { content, sha } = await req.json();
    if (!content || typeof content !== 'object' || Array.isArray(content)) return fail('bad content');
    const text = JSON.stringify(content, null, 2) + '\n';
    if (text.length > 900_000) return fail('too large');
    const res = await putFile(env, CONTENT_PATH, bytesToB64(enc.encode(text)), 'تحديث محتوى الموقع من لوحة التحكم', sha);
    if (res.conflict) return fail('conflict', 409);
    return json({ sha: res.content.sha, commit: res.commit.sha });
  }

  if (route === 'POST /api/upload') {
    const { path, data } = await req.json();
    const rp = uploadPath(path);
    if (!rp || typeof data !== 'string') return fail('bad upload');
    if (data.length > 28_000_000) return fail('too large', 413);
    // never overwrite: add a number if the name is taken
    let target = rp, n = 1;
    while (await getFileMeta(env, target)) target = rp.replace(/(\.[a-z0-9]+)$/i, `-${n++}$1`);
    const res = await putFile(env, target, data, `رفع ملف ${target.split('/').pop()} [skip ci]`);
    if (res.conflict) return fail('conflict', 409);
    return json({ path: target.slice('public'.length) });
  }

  if (route === 'POST /api/delete') {
    const { path } = await req.json();
    const rp = uploadPath(path);
    if (!rp || PROTECTED.test(path)) return fail('bad path');
    const meta = await getFileMeta(env, rp);
    if (!meta) return json({ ok: true });
    const r = await gh(env, `/contents/${encPath(rp)}`, { method: 'DELETE', body: JSON.stringify({ message: `حذف ملف ${rp.split('/').pop()} [skip ci]`, sha: meta.sha, branch: branch(env) }) });
    if (!r.ok && r.status !== 404) return fail(`GitHub ${r.status}`, 502);
    return json({ ok: true });
  }

  if (route === 'GET /api/file') {
    const rp = uploadPath(url.searchParams.get('path'));
    if (!rp) return fail('bad path');
    const r = await gh(env, `/contents/${encPath(rp)}?ref=${branch(env)}`, { headers: { accept: 'application/vnd.github.raw' } });
    if (!r.ok) return fail('not found', 404);
    const ext = rp.split('.').pop().toLowerCase();
    const type = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', pdf: 'application/pdf', mp4: 'video/mp4' }[ext];
    return new Response(r.body, { headers: { 'content-type': type, 'cache-control': 'private, max-age=300' } });
  }

  if (route === 'GET /api/status') {
    const r = await gh(env, `/actions/runs?branch=${branch(env)}&per_page=1`);
    if (!r.ok) return json({ state: 'unknown' });
    const run = (await r.json()).workflow_runs?.[0];
    if (!run) return json({ state: 'unknown' });
    return json({ state: run.status === 'completed' ? (run.conclusion === 'success' ? 'done' : 'failed') : 'running', at: run.updated_at, sha: run.head_sha });
  }

  if (route === 'GET /api/settings') {
    return json({ method: auth.method, pinLength: auth.pinLength, email: auth.email });
  }

  if (route === 'PUT /api/settings') {
    const b = await req.json().catch(() => ({}));
    // confirm with the current PIN / password before any change
    const current = auth.method === 'pin' ? { pin: b.currentPin } : { email: auth.email, password: b.currentPassword };
    const ls = await lockState(env, ip);
    if (ls.locked) return fail('locked', 429, { wait: ls.wait });
    if (!(await checkSecret(auth, current))) { const left = await noteFailure(env, ip); return fail('wrong', 401, { left }); }

    const next = { ...auth };
    if (b.method === 'pin') {
      const len = Number(b.pinLength);
      if (!Number.isInteger(len) || len < 3 || len > 8) return fail('pin length');
      const mustSet = auth.method !== 'pin' || len !== auth.pinLength;
      if (b.newPin || mustSet) {
        if (typeof b.newPin !== 'string' || !/^\d+$/.test(b.newPin) || b.newPin.length !== len) return fail('new pin');
        next.pinSalt = newSalt(); next.pinHash = await hashSecret(b.newPin, next.pinSalt);
      }
      next.method = 'pin'; next.pinLength = len;
    } else if (b.method === 'email') {
      const email = String(b.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('email');
      const mustSet = auth.method !== 'email';
      if (b.newPassword || mustSet) {
        if (typeof b.newPassword !== 'string' || b.newPassword.length < 8) return fail('password');
        next.passSalt = newSalt(); next.passHash = await hashSecret(b.newPassword, next.passSalt);
      }
      next.method = 'email'; next.email = email;
    } else return fail('method');

    next.gen = (auth.gen || 1) + 1; // signs out every other open session
    await env.ADMIN_KV.put('auth', JSON.stringify(next));
    return json({ ok: true, token: await makeToken(env, next), method: next.method, pinLength: next.pinLength, email: next.email });
  }

  return fail('not found', 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url); }
      catch (e) { return fail(String(e.message || e), 500); }
    }
    return new Response(UI_HTML, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-frame-options': 'DENY',
        'referrer-policy': 'no-referrer',
        'x-robots-tag': 'noindex, nofollow',
        'x-content-type-options': 'nosniff',
      },
    });
  },
};
