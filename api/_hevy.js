// Shared Hevy OAuth/API helpers for Vercel serverless functions.
// Secrets live only in env vars; tokens only in an httpOnly cookie.
const API = 'https://api.hevyapp.com/v1';
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1));
  }
  return out;
}
function setSession(res, session) {
  const v = Buffer.from(JSON.stringify(session)).toString('base64url');
  res.setHeader('Set-Cookie', `lg_session=${v}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 30}`);
}
function getSession(req) {
  try { return JSON.parse(Buffer.from(parseCookies(req).lg_session, 'base64url').toString()); }
  catch { return null; }
}
async function tokenRequest(params) {
  const r = await fetch('https://hevy.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: process.env.HEVY_CLIENT_ID, client_secret: process.env.HEVY_CLIENT_SECRET }),
  });
  if (!r.ok) throw new Error('token exchange failed: ' + r.status);
  return r.json();
}
async function hevyFetch(req, res, path, opts = {}) {
  let s = getSession(req);
  if (!s) return { status: 401, body: { error: 'not connected' } };
  const call = tok => fetch(API + path, { ...opts, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  let r = await call(s.access_token);
  if (r.status === 401 && s.refresh_token) {
    const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: s.refresh_token });
    s = { ...s, access_token: t.access_token, refresh_token: t.refresh_token };
    setSession(res, s);
    r = await call(s.access_token);
  }
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
module.exports = { parseCookies, setSession, getSession, tokenRequest, hevyFetch };
