// The Icarus Studio API. Standard web Request → Response, no framework and no
// file system, so the same code runs in three places:
//
//   npm run dev     inside Vite (vite-plugin-backoffice.ts → server/node.mjs)
//   npm start       the Node server (server/index.mjs)
//   production      a Supabase Edge Function (supabase/functions/api)
//
// Where the database and files live is the store's business (server/store.mjs
// on disk, supabase-store.mjs in Supabase); see the Store typedef below.
//
// Two passwords, no accounts (Studio › Access):
//   viewer  → the library, read-only: browse, download, flag
//   studio  → everything, after giving a name that History shows
// Changing a password, or "Sign everyone out", bumps that role's epoch and
// every older session stops working. A session is a signed token, sent back
// as the X-Icarus-Session header (the site and the API can be on different
// domains, where cookies don't travel) and, same-origin, as a cookie too.
//
//   GET    /api/health
//   GET    /api/session · POST /api/session {password, name?} · DELETE /api/session
//
// Viewer or studio:
//   GET    /api/entries?product=&category=          published brand-category entries
//   GET    /api/entries/:id
//   POST   /api/entries/:id/downloads
//   GET    /api/library                             the 3D library overlay
//   GET    /api/flags · PUT /api/flags {id,by,note} · DELETE /api/flags?id=
//   GET    /api/blob/:fileId                        raw bytes (the PDF reader)
//   GET    /uploads/:file[?download=<name>]         local stores only; Supabase serves its own
//
// Studio:
//   GET    /api/entries?all=1                       drafts included
//   POST   /api/entries · PATCH/DELETE /api/entries/:id
//   POST   /api/entries/reorder {ids} · POST /api/entries/publish {product, category}
//   POST   /api/uploads {name, size, type, thumb?}  → where to PUT the bytes, and a ticket
//   POST   /api/uploads/done {ticket, width?, height?, originalSize?}  → the file record
//   PUT    /api/uploads/raw/:stored?t=              local stores: the PUT target
//   POST   /api/library/publish                     add or replace 3D assets
//   GET/POST /api/drafts · DELETE /api/drafts/:id   unpublished 3D uploads
//   GET    /api/history · POST /api/history/:id/undo|redo
//   GET    /api/access · PUT /api/access/:role {password} · POST /api/access/signout-all
import { ASSET_FILE, CATEGORIES, PRODUCTS, baseAssets, baseCollections, extOf, kebab, newId, slug, stemOf, typeOf } from './shared.mjs';

/**
 * @typedef {{ doc: any, version: number }} State
 * @typedef {object} Store
 * @property {string} secret                     HMAC key for sessions and upload tickets
 * @property {number} maxUpload                  largest upload, in bytes
 * @property {string|null} publicBase            where /uploads/<stored> really lives, or null to serve it here
 * @property {() => Promise<State>} load
 * @property {(state: State, fn: (doc: any) => any) => Promise<{ state: State, result: any }>} mutate
 *           runs fn on the latest document and saves it; fn may run more than once
 * @property {(stored: string, type: string) => Promise<{ url: string, method: string, headers: Record<string,string> } | null>} uploadTarget
 *           null → the client PUTs to /api/uploads/raw/<stored> on this API
 * @property {(stored: string, body: ReadableStream|Uint8Array, type: string) => Promise<void>} putFile
 * @property {(stored: string) => Promise<{ size: number } | null>} statFile
 * @property {(stored: string) => Promise<{ body: ReadableStream|Uint8Array, size?: number } | null>} readFile
 */

const MAX_JSON = 1 << 20;
const SESSION_DAYS = 14;
const COOKIE = 'icarus_session';
const SESSION_HEADER = 'x-icarus-session';
const TICKET_HOURS = 6;

const PRODUCT_NAME = { rise: 'Rise', hisa: 'Hisa', assetbase: 'Assetbase' };
const SHELF_NAME = { merch: 'Brand Merch', kits: 'Brand Kits', guidelines: 'Brand Guidelines' };

export { typeOf };

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/* ---------- small helpers ---------- */

const enc = new TextEncoder();
const dec = new TextDecoder();

const b64url = (bytes) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

/** Constant-time string comparison. */
function equal(a, b) {
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const HEX = /^#[0-9a-f]{6}$/i;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const clone = (x) => (x == null ? null : structuredClone(x));

const cookies = (request) =>
  Object.fromEntries(
    (request.headers.get('cookie') ?? '')
      .split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]),
  );

async function readJson(request) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > MAX_JSON) throw new HttpError(413, 'That request is too large.');
  const text = await request.text();
  if (text.length > MAX_JSON) throw new HttpError(413, 'That request is too large.');
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Malformed JSON.');
  }
}

/* ---------- the handler ---------- */

/**
 * @param {Store} store
 * @param {{ originals?: () => string[], log?: (...a: any[]) => void }} [opts]
 *        originals: paths under images/ that make up the committed 3D library
 */
export function createApi(store, { originals = () => [], log = console.error } = {}) {
  /* --- signing (sessions, upload tickets) --- */

  let keyPromise;
  const key = () =>
    (keyPromise ??= crypto.subtle.importKey('raw', enc.encode(store.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
  const mac = async (text) => b64url(new Uint8Array(await crypto.subtle.sign('HMAC', await key(), enc.encode(text))));

  async function sign(payload) {
    const body = b64url(enc.encode(JSON.stringify(payload)));
    return `${body}.${await mac(body)}`;
  }
  async function verify(token) {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const [body, sig] = token.split('.');
    if (!equal(sig, await mac(body))) return null;
    try {
      const p = JSON.parse(dec.decode(unb64url(body)));
      return p.exp >= Date.now() ? p : null;
    } catch {
      return null;
    }
  }

  /* --- the 3D library on disk, cached --- */

  let baseCache = null;
  let baseAt = 0;
  const base = () => {
    if (!baseCache || Date.now() - baseAt > 10_000) {
      baseCache = baseAssets(originals());
      baseAt = Date.now();
    }
    return baseCache;
  };

  /* --- sign-in throttle (per instance; good enough to slow guessing) --- */

  const attempts = new Map();
  function throttle(ip) {
    const now = Date.now();
    const hits = (attempts.get(ip) ?? []).filter((t) => now - t < 60_000);
    hits.push(now);
    attempts.set(ip, hits);
    if (attempts.size > 5000) attempts.clear();
    if (hits.length > 12) throw new HttpError(429, 'Too many tries. Wait a minute and try again.');
  }

  /* --- responses --- */

  // Files are recorded as /uploads/<stored>. When the store keeps them
  // somewhere public (Supabase Storage), every such URL in a response points there.
  const rewrite = (v) => {
    if (!store.publicBase) return v;
    if (typeof v === 'string') return v.startsWith('/uploads/') ? `${store.publicBase}/${v.slice('/uploads/'.length)}` : v;
    if (Array.isArray(v)) return v.map(rewrite);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rewrite(x)]));
    return v;
  };
  const json = (status, body, headers = {}) =>
    new Response(JSON.stringify(rewrite(body)), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
    });

  /* --- one request --- */

  async function route(request, url) {
    const parts = url.pathname.split('/').filter(Boolean);
    const [, resource, id, sub] = parts;
    const method = request.method;

    let state = await store.load();
    const db = () => state.doc;
    const mutate = async (fn) => {
      const r = await store.mutate(state, fn);
      state = r.state;
      return r.result;
    };

    /* sessions */

    const tokenFor = (role, name) =>
      sign({ kind: 'session', role, name: name || null, epoch: db().access[role].epoch, exp: Date.now() + SESSION_DAYS * 864e5 });
    const cookieFor = (token) => ({ 'Set-Cookie': `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}` });

    async function sessionOf() {
      const p = await verify(request.headers.get(SESSION_HEADER) || cookies(request)[COOKIE]);
      if (!p || p.kind !== 'session' || (p.role !== 'viewer' && p.role !== 'studio')) return null;
      if (p.epoch !== db().access[p.role]?.epoch) return null; // password changed or everyone signed out
      return p;
    }

    // "Last seen" for Studio › Access, written at most every few minutes
    async function touch(name) {
      const last = Date.parse(db().people[name] ?? 0) || 0;
      if (Date.now() - last < 5 * 60_000) return;
      await mutate((d) => (d.people[name] = new Date().toISOString())).catch(() => {});
    }

    async function need(role) {
      const s = await sessionOf();
      if (!s) throw new HttpError(401, 'Sign in first.');
      if (role === 'studio' && s.role !== 'studio') throw new HttpError(403, 'That needs the studio password.');
      if (s.role === 'studio' && s.name) await touch(s.name);
      return s;
    }

    /* files served by this API (local stores) */

    if (parts[0] === 'uploads') {
      if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
      if (!(await sessionOf())) throw new HttpError(401, 'Sign in first.');
      const stored = decodeURIComponent(parts.slice(1).join('/'));
      if (!stored || stored.includes('/') || stored.includes('\\') || stored.startsWith('.')) throw new HttpError(404, 'Not found.');
      const file = await store.readFile(stored);
      if (!file) throw new HttpError(404, 'Not found.');
      const headers = {
        'Content-Type': typeOf(stored),
        'Cache-Control': 'private, max-age=31536000, immutable', // stored names are unique per upload
        'X-Content-Type-Options': 'nosniff',
        ...(file.size != null && { 'Content-Length': String(file.size) }),
      };
      if (stored.toLowerCase().endsWith('.svg')) headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";
      const dl = url.searchParams.get('download');
      if (dl) headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(dl)}`;
      return new Response(method === 'HEAD' ? null : file.body, { status: 200, headers });
    }

    if (resource === 'health') return json(200, { ok: true, entries: db().entries.length });

    /* session */
    if (resource === 'session') {
      if (method === 'GET') {
        const s = await sessionOf();
        if (s?.role === 'studio' && s.name) await touch(s.name);
        return json(200, s ? { role: s.role, name: s.name } : { role: null });
      }
      if (method === 'POST') {
        throttle(request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || '?');
        const { password, name } = await readJson(request);
        const { viewer, studio } = db().access;
        const given = String(password ?? '').trim();
        if (equal(given, studio.password)) {
          const who = str(name, 60);
          if (!who) return json(200, { role: 'studio', needName: true });
          await mutate((d) => (d.people[who] = new Date().toISOString()));
          const token = await tokenFor('studio', who);
          return json(200, { role: 'studio', name: who, token }, cookieFor(token));
        }
        if (equal(given, viewer.password)) {
          const token = await tokenFor('viewer');
          return json(200, { role: 'viewer', name: null, token }, cookieFor(token));
        }
        throw new HttpError(401, 'That password doesn’t match.');
      }
      if (method === 'DELETE') return json(200, { role: null }, { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` });
    }

    /* access */
    if (resource === 'access') {
      const s = await need('studio');
      if (method === 'GET' && !id) {
        const { viewer, studio } = db().access;
        const people = Object.entries(db().people)
          .map(([name, lastSeen]) => ({ name, lastSeen }))
          .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
        return json(200, {
          viewer: { password: viewer.password, changedAt: viewer.changedAt },
          studio: { password: studio.password, changedAt: studio.changedAt },
          people,
        });
      }
      if (method === 'PUT' && (id === 'viewer' || id === 'studio')) {
        const { password } = await readJson(request);
        const pw = str(password, 80);
        if (pw.length < 4) throw new HttpError(400, 'Use at least 4 characters.');
        const other = id === 'viewer' ? 'studio' : 'viewer';
        if (pw === db().access[other].password) throw new HttpError(400, 'The two passwords must be different.');
        await mutate((d) => {
          d.access[id] = { password: pw, changedAt: new Date().toISOString(), epoch: d.access[id].epoch + 1 };
        });
        // keep the person who changed it signed in
        if (id !== 'studio') return json(200, { ok: true });
        const token = await tokenFor('studio', s.name);
        return json(200, { ok: true, token }, cookieFor(token));
      }
      if (method === 'POST' && id === 'signout-all') {
        await mutate((d) => {
          d.access.studio.epoch++;
          d.access.viewer.epoch++;
          d.people = s.name ? { [s.name]: new Date().toISOString() } : {};
        });
        const token = await tokenFor('studio', s.name);
        return json(200, { ok: true, token }, cookieFor(token));
      }
    }

    /* flags */
    if (resource === 'flags') {
      await need('viewer');
      if (method === 'GET') return json(200, { flags: db().flags });
      if (method === 'PUT') {
        const { id: aid, by, note } = await readJson(request);
        const k = str(aid, 300);
        if (!k) throw new HttpError(400, 'Which asset?');
        const f = { ...(str(by, 60) && { by: str(by, 60) }), ...(str(note, 500) && { note: str(note, 500) }), at: new Date().toISOString() };
        await mutate((d) => (d.flags[k] = f));
        return json(200, { flag: f });
      }
      if (method === 'DELETE') {
        const k = url.searchParams.get('id') ?? '';
        await mutate((d) => delete d.flags[k]);
        return json(200, { ok: true });
      }
    }

    /* raw bytes for in-page viewers (the PDF reader). No file extension and a
       neutral type, so download managers such as IDM don't swallow the request. */
    if (resource === 'blob' && id && method === 'GET') {
      await need('viewer');
      const rec = db().files[id];
      const file = rec && (await store.readFile(rec.stored));
      if (!file) throw new HttpError(404, 'Not found.');
      return new Response(file.body, {
        status: 200,
        headers: {
          'Content-Type': 'application/x-icarus-bytes',
          'Cache-Control': 'private, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
          ...(file.size != null && { 'Content-Length': String(file.size) }),
        },
      });
    }

    /* uploads: ask where to put the bytes, PUT them there, then say it's done */
    if (resource === 'uploads') {
      if (method === 'POST' && !id) {
        await need('studio');
        const b = await readJson(request);
        const name = str(b.name, 160) || 'file';
        const size = Number(b.size) || 0;
        if (!size) throw new HttpError(400, 'That file is empty.');
        if (size > store.maxUpload) throw new HttpError(413, `That file is too large (the limit is ${Math.round(store.maxUpload / 1048576)} MB).`);
        const asset = !!b.asset;
        if (asset && !ASSET_FILE.test(name)) throw new HttpError(400, 'The 3D library takes PNG, JPG or WebP.');
        const fid = newId();
        const ext = extOf(name).replace(/[^.a-z0-9]/g, '');
        const stored = `${fid}-${slug(stemOf(name))}${ext}`;
        const type = typeOf(name);
        const thumbType = asset ? (b.thumbType === 'image/png' ? 'image/png' : b.thumbType === 'image/jpeg' ? 'image/jpeg' : 'image/webp') : null;
        const thumb = asset ? `${fid}-thumb.${thumbType.split('/')[1].replace('jpeg', 'jpg')}` : null;
        const target = async (s, t) => {
          const remote = await store.uploadTarget(s, t);
          if (remote) return remote;
          const exp = Date.now() + TICKET_HOURS * 36e5;
          return { url: `/api/uploads/raw/${encodeURIComponent(s)}?e=${exp}&t=${await mac(`raw:${s}:${exp}`)}`, method: 'PUT', headers: { 'Content-Type': t } };
        };
        const ticket = await sign({ kind: 'upload', fid, stored, name, type, thumb, asset, exp: Date.now() + TICKET_HOURS * 36e5 });
        return json(200, { ticket, file: await target(stored, type), ...(thumb && { thumb: await target(thumb, thumbType) }) });
      }

      if (method === 'PUT' && id === 'raw' && sub) {
        const stored = decodeURIComponent(sub);
        const exp = Number(url.searchParams.get('e'));
        if (!(exp > Date.now()) || !equal(url.searchParams.get('t') ?? '', await mac(`raw:${stored}:${exp}`))) throw new HttpError(403, 'That upload link has expired.');
        const len = Number(request.headers.get('content-length') || 0);
        if (len > store.maxUpload) throw new HttpError(413, 'That file is too large.');
        const buf = new Uint8Array(await request.arrayBuffer());
        if (buf.length > store.maxUpload) throw new HttpError(413, 'That file is too large.');
        await store.putFile(stored, buf, typeOf(stored));
        return json(200, { ok: true });
      }

      if (method === 'POST' && id === 'done') {
        await need('studio');
        const b = await readJson(request);
        const t = await verify(b.ticket);
        if (!t || t.kind !== 'upload') throw new HttpError(400, 'That upload took too long — try it again.');
        const st = await store.statFile(t.stored);
        if (!st) throw new HttpError(400, 'The file never arrived — try it again.');
        const extra = {};
        if (t.asset) {
          if (!t.thumb || !(await store.statFile(t.thumb))) throw new HttpError(400, 'The preview never arrived — try it again.');
          Object.assign(extra, {
            thumb: `/uploads/${t.thumb}`,
            width: Math.round(Number(b.width)) || undefined,
            height: Math.round(Number(b.height)) || undefined,
            originalSize: Math.round(Number(b.originalSize)) || st.size,
          });
        }
        const rec = { id: t.fid, name: t.name, stored: t.stored, size: st.size, type: t.type, url: `/uploads/${t.stored}`, uploadedAt: new Date().toISOString(), ...extra };
        await mutate((d) => (d.files[t.fid] = rec));
        return json(201, { file: rec });
      }
    }

    /* the 3D library */
    if (resource === 'library') {
      if (method === 'GET' && !id) {
        await need('viewer');
        return json(200, db().library);
      }
      if (method === 'POST' && id === 'publish') {
        const s = await need('studio');
        const body = await readJson(request);
        const product = body.product;
        if (!PRODUCTS.includes(product)) throw new HttpError(400, 'Unknown product.');
        const collection = kebab(str(body.collection, 60));
        const group = body.group ? kebab(str(body.group, 60)) : undefined;
        const label = str(body.collectionLabel, 60) || collection;
        const items = Array.isArray(body.items) ? body.items : [];
        if (!items.length) throw new HttpError(400, 'Add at least one file.');
        const baseMap = base();
        const known = baseCollections(baseMap)[product]?.[collection];
        const ref = (fid) => {
          if (!fid) return null;
          const r = db().files[fid];
          if (!r || !r.thumb) throw new HttpError(400, 'One of the files is missing — upload it again.');
          return { id: r.id, url: r.url, thumb: r.thumb, size: r.size, type: r.type, ext: extOf(r.name).slice(1).toUpperCase() };
        };

        const resolved = items.map((it) => {
          const stem = kebab(str(it.stem, 80));
          const light = ref(it.light);
          const dark = ref(it.dark);
          if (!light && !dark) throw new HttpError(400, `${it.name || stem} has no file.`);
          return { stem, name: str(it.name, 80) || stem, light, dark, aid: [product, collection, group, stem].filter(Boolean).join('/') };
        });
        const at = new Date().toISOString();

        const h = await mutate((d) => {
          const changes = [];
          const thumbs = [];
          let added = 0;
          let replaced = 0;
          for (const it of resolved) {
            const before = clone(d.library.assets[it.aid] ?? null);
            const after = {
              id: it.aid,
              product,
              collection,
              ...(group && { group }),
              stem: it.stem,
              name: it.name,
              light: it.light ?? before?.light ?? null,
              dark: it.dark ?? before?.dark ?? null,
              by: s.name,
              at,
            };
            const isReplace = !!before || baseMap.has(it.aid);
            if (isReplace) replaced++;
            else added++;
            changes.push({ type: 'asset', id: it.aid, before, after });
            if (isReplace && resolved.length === 1) thumbs.push({ ...(before ? { url: (before.light ?? before.dark).thumb } : { baseId: it.aid }), faded: true });
            thumbs.push({ url: (it.light ?? it.dark).thumb, ground: it.light ? 'light' : 'dark' });
          }
          const one = resolved.length === 1 ? changes[0].after.name : null;
          const title = one
            ? `${one} ${replaced ? 'replaced' : 'added'}`
            : [added && `${added} asset${added === 1 ? '' : 's'} added`, replaced && `${replaced} replaced`].filter(Boolean).join(', ');
          for (const c of changes) d.library.assets[c.id] = c.after;
          if (!known && !d.library.collections[`${product}/${collection}`]) {
            d.library.collections[`${product}/${collection}`] = { product, id: collection, label, paired: !!body.paired };
          }
          if (body.draftId) d.drafts = d.drafts.filter((x) => x.id !== body.draftId);
          return record(d, s.name, {
            kind: 'asset',
            title,
            where: [PRODUCT_NAME[product], label, body.groupLabel || group].filter(Boolean).join(' · '),
            product,
            note: str(body.note, 400),
            thumbs: thumbs.slice(0, 4),
            changes,
          });
        });
        return json(200, { history: h, library: db().library });
      }
    }

    /* upload drafts */
    if (resource === 'drafts') {
      const s = await need('studio');
      if (method === 'GET') {
        const ids = db().drafts.flatMap((x) => x.items.flatMap((i) => [i.light, i.dark])).filter(Boolean);
        return json(200, { drafts: db().drafts, files: Object.fromEntries(ids.map((f) => [f, db().files[f]]).filter(([, r]) => r)) });
      }
      if (method === 'POST') {
        const b = await readJson(request);
        if (!PRODUCTS.includes(b.product)) throw new HttpError(400, 'Unknown product.');
        const draft = {
          id: str(b.id, 20) || newId(8),
          product: b.product,
          collection: kebab(str(b.collection, 60)),
          collectionLabel: str(b.collectionLabel, 60),
          paired: !!b.paired,
          group: b.group ? kebab(str(b.group, 60)) : '',
          groupLabel: str(b.groupLabel, 60),
          note: str(b.note, 400),
          items: (Array.isArray(b.items) ? b.items : []).slice(0, 200).map((it) => ({
            stem: kebab(str(it.stem, 80)),
            name: str(it.name, 80),
            light: db().files[it.light] ? it.light : null,
            dark: db().files[it.dark] ? it.dark : null,
          })),
          by: s.name,
          updatedAt: new Date().toISOString(),
        };
        await mutate((d) => {
          const i = d.drafts.findIndex((x) => x.id === draft.id);
          if (i >= 0) d.drafts[i] = draft;
          else d.drafts.unshift(draft);
        });
        return json(200, { draft, files: Object.fromEntries(draft.items.flatMap((i) => [i.light, i.dark]).filter(Boolean).map((f) => [f, db().files[f]])) });
      }
      if (method === 'DELETE' && id) {
        await mutate((d) => (d.drafts = d.drafts.filter((x) => x.id !== id)));
        return json(200, { ok: true });
      }
    }

    /* history */
    if (resource === 'history') {
      const s = await need('studio');
      if (method === 'GET' && !id) {
        const limit = Math.min(Number(url.searchParams.get('limit')) || 200, 2000);
        return json(200, { history: db().history.slice(0, limit) });
      }
      if (method === 'POST' && id && (sub === 'undo' || sub === 'redo')) {
        const undo = sub === 'undo';
        const h = await mutate((d) => {
          const h = d.history.find((x) => x.id === id);
          if (!h) throw new HttpError(404, 'Not found.');
          if (h.system) throw new HttpError(400, 'That change can’t be undone.');
          if (undo === h.undone) return h;
          for (const c of h.changes) {
            const expect = undo ? c.after : c.before;
            if (!same(comparable(c, currentOf(d, c)), comparable(c, expect))) {
              throw new HttpError(409, `It’s been changed again since. ${undo ? 'Undo' : 'Redo'} the later change first.`);
            }
          }
          for (const c of h.changes) applySnapshot(d, c, undo ? c.before : c.after);
          h.undone = undo;
          h.undoneBy = undo ? s.name : undefined;
          h.undoneAt = undo ? new Date().toISOString() : undefined;
          return h;
        });
        return json(200, { history: h, library: db().library });
      }
    }

    /* entries */
    if (resource === 'entries') {
      if (!id && method === 'GET') {
        const all = url.searchParams.get('all') === '1';
        await need(all ? 'studio' : 'viewer');
        const p = url.searchParams.get('product');
        const c = url.searchParams.get('category');
        const entries = db()
          .entries.filter((e) => (all || e.status === 'published') && (!p || e.product === p) && (!c || e.category === c))
          .sort(byOrder);
        return json(200, { entries });
      }

      if (!id && method === 'POST') {
        const s = await need('studio');
        const fields = clean(db(), await readJson(request), false);
        const now = new Date().toISOString();
        const eid = newId(8);
        const entry = await mutate((d) => {
          const e = {
            id: eid,
            ...clone(fields),
            order: nextOrder(d, fields.product, fields.category),
            downloads: 0,
            createdAt: now,
            updatedAt: now,
            createdBy: s.name,
            updatedBy: s.name,
            ...(fields.status === 'published' && { publishedAt: now }),
          };
          d.entries.push(e);
          record(d, s.name, entryHistory(null, e));
          return e;
        });
        return json(201, { entry });
      }

      if (id === 'reorder' && method === 'POST') {
        await need('studio');
        const { ids } = await readJson(request);
        if (!Array.isArray(ids)) throw new HttpError(400, 'Send { ids: [...] }.');
        await mutate((d) =>
          ids.forEach((eid, i) => {
            const e = d.entries.find((x) => x.id === eid);
            if (e) e.order = i;
          }),
        );
        return json(200, { ok: true });
      }

      if (id === 'publish' && method === 'POST') {
        const s = await need('studio');
        const { product, category } = await readJson(request);
        const now = new Date().toISOString();
        const published = await mutate((d) => {
          const drafts = d.entries.filter((e) => e.product === product && e.category === category && e.status === 'draft');
          if (!drafts.length) return 0;
          const changes = drafts.map((e) => {
            const before = clone(e);
            Object.assign(e, { status: 'published', publishedAt: now, updatedAt: now, updatedBy: s.name });
            return { type: 'entry', id: e.id, before, after: clone(e) };
          });
          const h = entryHistory(changes[0].before, changes[0].after);
          record(d, s.name, {
            ...h,
            title: drafts.length === 1 ? h.title : `${drafts.length} ${SHELF_NAME[category].replace('Brand ', '').toLowerCase()} published`,
            changes,
          });
          return drafts.length;
        });
        return json(200, { published });
      }

      const found = (d) => d.entries.find((e) => e.id === id);

      if (id && sub === 'downloads' && method === 'POST') {
        await need('viewer');
        const entry = found(db());
        if (!entry || entry.status !== 'published') throw new HttpError(404, 'Not found.');
        const downloads = await mutate((d) => {
          const e = found(d);
          if (!e) return 0;
          e.downloads = (e.downloads ?? 0) + 1;
          return e.downloads;
        });
        return json(200, { downloads });
      }

      if (id && !sub && method === 'GET') {
        const s = await need('viewer');
        const entry = found(db());
        if (!entry || (entry.status !== 'published' && s.role !== 'studio')) throw new HttpError(404, 'Not found.');
        return json(200, { entry });
      }

      if (id && !sub && method === 'PATCH') {
        const s = await need('studio');
        if (!found(db())) throw new HttpError(404, 'Not found.');
        const fields = clean(db(), await readJson(request), true);
        const now = new Date().toISOString();
        const entry = await mutate((d) => {
          const entry = found(d);
          if (!entry) throw new HttpError(404, 'Not found.');
          const before = clone(entry);
          if ((fields.product && fields.product !== entry.product) || (fields.category && fields.category !== entry.category)) {
            entry.order = nextOrder(d, fields.product ?? entry.product, fields.category ?? entry.category);
          }
          Object.assign(entry, clone(fields), { updatedAt: now, updatedBy: s.name });
          if (before.status !== entry.status && entry.status === 'published') entry.publishedAt = now;
          record(d, s.name, entryHistory(before, entry));
          return entry;
        });
        return json(200, { entry });
      }

      if (id && !sub && method === 'DELETE') {
        const s = await need('studio');
        if (!found(db())) throw new HttpError(404, 'Not found.');
        await mutate((d) => {
          const entry = found(d);
          if (!entry) return;
          d.entries = d.entries.filter((e) => e.id !== id);
          record(d, s.name, entryHistory(entry, null));
        });
        return json(200, { ok: true });
      }
    }

    throw new HttpError(404, `No such endpoint: ${method} ${url.pathname}`);
  }

  /**
   * Handle one request. `prefix` is stripped from the path first, so the
   * function can be mounted anywhere (Supabase serves it under /api).
   * @param {Request} request
   */
  return async function handle(request) {
    const url = new URL(request.url);
    // Supabase hands the function its own path (/api/…); behind a gateway it
    // may arrive as /functions/v1/api/…. Either way, start at /api or /uploads.
    const at = url.pathname.search(/\/(api|uploads)(\/|$)/);
    if (at > 0) url.pathname = url.pathname.slice(at);
    if (!/^\/(api|uploads)(\/|$)/.test(url.pathname)) return json(404, { error: 'Not found.' });
    try {
      return await route(request, url);
    } catch (err) {
      // HttpErrors are meant for the user; so is a store's "busy" (503)
      const status = err instanceof HttpError ? err.status : err?.status === 503 ? 503 : 500;
      if (status === 500) log('[icarus api]', err);
      return json(status, { error: status === 500 ? 'Something went wrong on the server.' : err.message });
    }
  };
}

/* ---------- document helpers (pure) ---------- */

const currentOf = (d, c) =>
  c.type === 'entry' ? clone(d.entries.find((e) => e.id === c.id) ?? null) : clone(d.library.assets[c.id] ?? null);

// downloads and order move on their own; they never block an undo
const comparable = (c, v) => (c.type === 'entry' && v ? { ...v, downloads: 0, order: 0 } : v);

function applySnapshot(d, c, snap) {
  if (c.type === 'entry') {
    const i = d.entries.findIndex((e) => e.id === c.id);
    if (!snap) {
      if (i >= 0) d.entries.splice(i, 1);
    } else {
      const keep = i >= 0 ? { downloads: d.entries[i].downloads, order: d.entries[i].order } : {};
      const next = { ...clone(snap), ...keep };
      if (i >= 0) d.entries[i] = next;
      else d.entries.push(next);
    }
  } else if (!snap) delete d.library.assets[c.id];
  else d.library.assets[c.id] = clone(snap);
}

function record(d, by, rec) {
  const h = { id: newId(8), at: new Date().toISOString(), by, undone: false, note: '', thumbs: [], ...rec };
  d.history.unshift(h);
  if (d.history.length > 2000) d.history.length = 2000;
  return h;
}

function entryHistory(before, after) {
  const e = after ?? before;
  let title;
  if (!before) title = `${after.title} ${after.status === 'published' ? 'added' : 'drafted'}`;
  else if (!after) title = `${before.title} deleted`;
  else if (before.status !== after.status) title = `${after.title} ${after.status === 'published' ? 'published' : 'unpublished'}`;
  else if (e.category === 'guidelines' && before.files[0]?.id !== after.files[0]?.id) title = 'Brand guidelines PDF replaced';
  else title = `${after.title} updated`;
  const img = e.cover && e.cover.type.startsWith('image/') ? e.cover.url : null;
  return {
    kind: 'entry',
    title,
    where: `${PRODUCT_NAME[e.product]} · ${SHELF_NAME[e.category]}`,
    product: e.product,
    category: e.category,
    entryId: e.id,
    thumbs: img && e.category !== 'guidelines' ? [{ url: img, cover: true }] : [],
    palette: !img && e.swatches?.length ? e.swatches.slice(0, 4).map((s) => s.hex) : undefined,
    pdf: e.category === 'guidelines' || undefined,
    changes: [{ type: 'entry', id: e.id, before: clone(before), after: clone(after) }],
  };
}

function fileRef(d, ref) {
  const id = typeof ref === 'string' ? ref : ref?.id;
  const rec = id && d.files[id];
  if (!rec) return null;
  return { ...rec, name: str(ref?.name, 160) || rec.name };
}

function clean(d, input, partial) {
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(input, k);
  if (!partial || has('product')) {
    if (!PRODUCTS.includes(input.product)) throw new HttpError(400, 'Unknown product.');
    out.product = input.product;
  }
  if (!partial || has('category')) {
    if (!CATEGORIES.includes(input.category)) throw new HttpError(400, 'Unknown brand category.');
    out.category = input.category;
  }
  if (!partial || has('title')) {
    out.title = str(input.title, 120);
    if (!out.title) throw new HttpError(400, 'Give it a name.');
  }
  if (!partial || has('summary')) out.summary = str(input.summary, 400);
  if (!partial || has('body')) out.body = str(input.body, 60000);
  if (!partial || has('status')) out.status = input.status === 'published' ? 'published' : 'draft';
  if (!partial || has('cover')) out.cover = input.cover ? fileRef(d, input.cover) : null;
  for (const k of ['gallery', 'files']) {
    if (!partial || has(k)) out[k] = (Array.isArray(input[k]) ? input[k] : []).map((r) => fileRef(d, r)).filter(Boolean).slice(0, 60);
  }
  if (!partial || has('swatches')) {
    out.swatches = (Array.isArray(input.swatches) ? input.swatches : [])
      .map((s) => ({ name: str(s?.name, 40), hex: str(s?.hex, 7).toUpperCase(), ...(str(s?.role, 40) && { role: str(s.role, 40) }) }))
      .filter((s) => HEX.test(s.hex))
      .slice(0, 24);
  }
  if (!partial || has('specs')) {
    out.specs = (Array.isArray(input.specs) ? input.specs : [])
      .map((s) => ({ label: str(s?.label, 40), value: str(s?.value, 200) }))
      .filter((s) => s.label && s.value)
      .slice(0, 20);
  }
  if (!partial || has('tags')) out.tags = [...new Set((Array.isArray(input.tags) ? input.tags : []).map((t) => str(t, 30)).filter(Boolean))].slice(0, 12);
  if (!partial || has('group')) out.group = str(input.group, 40).toLowerCase();
  if (!partial || has('supplier')) out.supplier = str(input.supplier, 200);
  return out;
}

const byOrder = (a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt);
const nextOrder = (d, p, c) => {
  const shelf = d.entries.filter((e) => e.product === p && e.category === c);
  return shelf.length ? Math.max(...shelf.map((x) => x.order)) + 1 : 0;
};
