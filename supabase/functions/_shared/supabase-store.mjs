// The Studio store on Supabase, for the Edge Function (and usable from Node).
//
//   public.icarus_state    one row (id = 1): the whole database as JSON, plus a
//                          version number. Every save is "update where version
//                          = the one I read", so two people saving at once can
//                          never overwrite each other: the loser re-reads and
//                          applies its change again. See supabase/studio.sql.
//   storage: studio        a public bucket with the uploaded files, under
//                          unguessable names (<random id>-<name>.<ext>).
//
// Only the service key reaches either; the table has row-level security on
// and no policies, so the anon key can't read it.
import { normalizeDb } from './shared.mjs';

/**
 * @param {{ url: string, key: string, secret: string, bucket?: string, maxUploadMb?: number,
 *           viewerPassword?: string, studioPassword?: string }} cfg
 */
export function supabaseStore({ url, key, secret, bucket = 'studio', maxUploadMb = 50, viewerPassword, studioPassword }) {
  if (!url || !key) throw new Error('supabaseStore needs the project URL and the service key.');
  if (!secret) throw new Error('supabaseStore needs ICARUS_SECRET (any long random string).');
  const base = url.replace(/\/+$/, '');
  // Legacy service_role keys are JWTs and go in Authorization too; the newer
  // sb_secret_… keys are only accepted in the apikey header.
  const auth = { apikey: key, ...(key.startsWith('eyJ') && { Authorization: `Bearer ${key}` }) };
  const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
  const object = (stored) => `${base}/storage/v1/object/authenticated/${bucket}/${enc(stored)}`;

  async function rest(method, path, body, headers = {}) {
    const r = await fetch(`${base}/rest/v1/${path}`, {
      method,
      headers: { ...auth, 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    if (!r.ok) {
      const hint = r.status === 404 || /icarus_state/.test(text) ? ' — has supabase/studio.sql been run?' : '';
      throw new Error(`Supabase ${method} ${path.split('?')[0]}: ${r.status} ${text.slice(0, 300)}${hint}`);
    }
    return text ? JSON.parse(text) : null;
  }

  const env = { viewerPassword, studioPassword };

  async function load() {
    const rows = await rest('GET', 'icarus_state?id=eq.1&select=doc,version');
    if (rows.length) return { doc: normalizeDb(rows[0].doc, env), version: Number(rows[0].version) };
    // first run: an empty database (npm run push:studio uploads the real one)
    await rest('POST', 'icarus_state', { id: 1, doc: normalizeDb({}, env), version: 1 }, { Prefer: 'resolution=ignore-duplicates,return=minimal' });
    return load();
  }

  async function mutate(state, fn) {
    let cur = state;
    const started = Date.now();
    for (let attempt = 0; ; attempt++) {
      const doc = structuredClone(cur.doc);
      const result = fn(doc);
      const saved = await rest('PATCH', `icarus_state?id=eq.1&version=eq.${cur.version}&select=version`, { doc, version: cur.version + 1, updated_at: new Date().toISOString() }, { Prefer: 'return=representation' });
      if (saved.length) return { state: { doc, version: cur.version + 1 }, result };
      // Someone else saved first. Wait a random, growing moment (so a crowd of
      // writers spreads out), then start again from theirs.
      if (Date.now() - started > 20_000) break;
      await new Promise((r) => setTimeout(r, Math.random() * Math.min(1500, 60 * 2 ** Math.min(attempt, 5))));
      cur = await load();
    }
    throw Object.assign(new Error('Lots of changes are being saved right now — try again in a moment.'), { status: 503 });
  }

  return {
    secret,
    maxUpload: maxUploadMb * 1048576,
    publicBase: `${base}/storage/v1/object/public/${bucket}`,
    load,
    mutate,

    /** A one-off URL the browser PUTs the file to, straight into Storage. */
    async uploadTarget(stored, type) {
      const r = await fetch(`${base}/storage/v1/object/upload/sign/${bucket}/${enc(stored)}`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: '{}' });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.url) throw new Error(`Supabase upload link: ${r.status} ${JSON.stringify(data).slice(0, 300)}`);
      return {
        url: `${base}/storage/v1${data.url}`,
        method: 'PUT',
        headers: { 'Content-Type': type, 'cache-control': 'max-age=31536000', 'x-upsert': 'false' },
      };
    },

    async putFile(stored, body, type) {
      const r = await fetch(`${base}/storage/v1/object/${bucket}/${enc(stored)}`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': type, 'cache-control': 'max-age=31536000', 'x-upsert': 'true' },
        body,
      });
      if (!r.ok) throw new Error(`Supabase upload ${stored}: ${r.status} ${(await r.text()).slice(0, 300)}`);
    },

    async statFile(stored) {
      const r = await fetch(object(stored), { method: 'HEAD', headers: auth });
      if (!r.ok) return null;
      return { size: Number(r.headers.get('content-length')) || 0 };
    },

    async readFile(stored) {
      const r = await fetch(object(stored), { headers: auth });
      if (!r.ok || !r.body) return null;
      const size = Number(r.headers.get('content-length'));
      return { body: r.body, ...(size && { size }) };
    },
  };
}
