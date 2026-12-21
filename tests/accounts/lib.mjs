// Shared by the arcade accounts tests.
export const SITE = process.env.SITE || 'http://127.0.0.1:8891';
export const MAIL = (process.env.WP_ROOT || '') + '/wp-content/test-mail/';
export const API = SITE + '/index.php?rest_route=/arcade/v1/';

/** A tiny browser: keeps cookies, doesn't follow redirects (so the tests can check them). */
export function browser() {
  const jar = new Map();
  async function go(url, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (jar.size) headers.Cookie = [...jar].map(([k, v]) => k + '=' + v).join('; ');
    const r = await fetch(url.startsWith('http') ? url : SITE + url, { redirect: 'manual', ...opts, headers });
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(';'); const i = kv.indexOf('=');
      const k = kv.slice(0, i).trim(), v = kv.slice(i + 1).trim();
      const gone = /expires=([^;]+)/i.exec(c);
      if (!v || v === 'deleted' || (gone && new Date(gone[1]) < new Date())) jar.delete(k); else jar.set(k, v);
    }
    return r;
  }
  return {
    jar, go,
    json: async (method, path, body, nonce) => {
      const r = await go(API + path, { method, headers: Object.assign({ 'Content-Type': 'application/json' }, nonce ? { 'X-WP-Nonce': nonce } : {}), body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    session: async () => (await go('/index.php?arcade=session')).json(),
  };
}

/** The pass sign-up's first step gives someone 13 or older (born January 1990). */
export async function agePass(b) { return (await b.json('POST', 'join/age', { month: 1, year: 1990 })).body.agePass; }
