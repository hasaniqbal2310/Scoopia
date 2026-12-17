/* Scoopia - Supabase se baat karne wali chhoti library (koi bahari package nahi) */
const SB = (() => {
  const url = (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : '').replace(/\/$/, '');
  const key = typeof SUPABASE_KEY !== 'undefined' ? SUPABASE_KEY : '';
  const ready = !!(url && key);
  const SKEY = 'scoopia-admin-session';
  let session = null;
  try { session = JSON.parse(localStorage.getItem(SKEY)); } catch (e) {}

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const saveSession = (r) => {
    session = { access_token: r.access_token, refresh_token: r.refresh_token, expires_at: Date.now() + Math.max(60, (r.expires_in || 3600) - 60) * 1000, email: (r.user && r.user.email) || (session && session.email) || '' };
    try { localStorage.setItem(SKEY, JSON.stringify(session)); } catch (e) {}
  };
  const signOut = () => { session = null; try { localStorage.removeItem(SKEY); } catch (e) {} };

  async function req(path, o = {}) {
    const { method = 'GET', body, authed = false, prefer, ms = 7000, headers = {}, raw = false, keepalive = false } = o;
    if (authed) await ensureFresh();
    const h = { apikey: key, ...headers };
    if (authed && session) h.Authorization = 'Bearer ' + session.access_token;
    if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
    if (prefer) h.Prefer = prefer;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    let res;
    try {
      res = await fetch(url + path, { method, headers: h, body: body === undefined ? undefined : (raw ? body : JSON.stringify(body)), signal: ctl.signal, keepalive });
    } finally { clearTimeout(t); }
    if (!res.ok) {
      let msg = res.statusText || 'Request failed';
      try { const j = await res.json(); msg = j.message || j.error_description || j.msg || j.error || msg; } catch (e) {}
      const err = new Error(msg); err.status = res.status; throw err;
    }
    if (res.status === 204) return null;
    const txt = await res.text();
    return txt ? JSON.parse(txt) : null;
  }

  async function ensureFresh() {
    if (!session) throw new Error('Please log in again');
    if (Date.now() < session.expires_at) return;
    try { saveSession(await req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token } })); }
    catch (e) { signOut(); throw new Error('Session ended. Please log in again.'); }
  }

  return {
    ready, esc,
    loggedIn: () => !!session,
    email: () => (session && session.email) || '',
    signOut,
    async signIn(email, password) { saveSession(await req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); },
    get: (path, authed = false) => req('/rest/v1/' + path, { authed }),
    post: (table, rows, authed = true, prefer = 'return=minimal') => req('/rest/v1/' + table, { method: 'POST', body: rows, authed, prefer }),
    upsert: (table, rows, conflict) => req(`/rest/v1/${table}?on_conflict=${conflict}`, { method: 'POST', body: rows, authed: true, prefer: 'resolution=merge-duplicates,return=minimal' }),
    patch: (table, filter, body) => req(`/rest/v1/${table}?${filter}`, { method: 'PATCH', body, authed: true, prefer: 'return=minimal' }),
    del: (table, filter) => req(`/rest/v1/${table}?${filter}`, { method: 'DELETE', authed: true, prefer: 'return=minimal' }),
    rpc: (fn, args = {}, authed = false) => req('/rest/v1/rpc/' + fn, { method: 'POST', body: args, authed }),
    insertOrder: (order) => req('/rest/v1/orders', { method: 'POST', body: order, prefer: 'return=minimal', keepalive: true }),
    upload: (blob, path) => req('/storage/v1/object/flavor-images/' + path, { method: 'POST', body: blob, raw: true, authed: true, ms: 30000, headers: { 'Content-Type': blob.type || 'image/webp', 'x-upsert': 'true', 'cache-control': 'max-age=31536000' } }),
    publicUrl: (path) => `${url}/storage/v1/object/public/flavor-images/${path}`
  };
})();
