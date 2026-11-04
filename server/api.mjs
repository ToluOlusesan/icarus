// The Icarus Studio API. Plain node:http, no framework: the same handler is
// mounted inside Vite in dev (vite-plugin-backoffice.ts) and behind the static
// site in production (server/index.mjs).
//
// Two passwords, no accounts (Studio › Access):
//   viewer  → the library, read-only: browse, download, flag
//   studio  → everything, after giving a name that History shows
// Changing a password, or "Sign everyone out", bumps that role's epoch and
// every older session stops working.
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
//   GET    /uploads/:file[?download=<name>]
//
// Studio:
//   GET    /api/entries?all=1                       drafts included
//   POST   /api/entries · PATCH/DELETE /api/entries/:id
//   POST   /api/entries/reorder {ids} · POST /api/entries/publish {product, category}
//   POST   /api/uploads[?asset=1]                   raw body; X-File-Name header
//   POST   /api/library/publish                     add or replace 3D assets
//   GET/POST /api/drafts · DELETE /api/drafts/:id   unpublished 3D uploads
//   GET    /api/history · POST /api/history/:id/undo|redo
//   GET    /api/access · PUT /api/access/:role {password} · POST /api/access/signout-all
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CATEGORIES, PRODUCTS, newId, slug } from './store.mjs';
import { ASSET_FILE, baseAssets, baseCollections, kebab, processAsset } from './library.mjs';

const MAX_JSON = 1 << 20;
const MAX_UPLOAD = 200 << 20;
const SESSION_DAYS = 14;
const COOKIE = 'icarus_session';

const PRODUCT_NAME = { rise: 'Rise', hisa: 'Hisa', assetbase: 'Assetbase' };
const SHELF_NAME = { merch: 'Brand Merch', kits: 'Brand Kits', guidelines: 'Brand Guidelines' };

const TYPES = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.avif': 'image/avif', '.pdf': 'application/pdf', '.zip': 'application/zip',
  '.json': 'application/json', '.css': 'text/css', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ai': 'application/postscript', '.eps': 'application/postscript', '.psd': 'image/vnd.adobe.photoshop',
  '.fig': 'application/octet-stream', '.ase': 'application/octet-stream',
};
export const typeOf = (file) => TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/* ---------- http helpers ---------- */

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, 'That file is too large.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req, MAX_JSON);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Malformed JSON.');
  }
}

const cookies = (req) =>
  Object.fromEntries(
    (req.headers.cookie ?? '')
      .split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]),
  );

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const HEX = /^#[0-9a-f]{6}$/i;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const clone = (x) => (x == null ? null : structuredClone(x));

/* ---------- the handler ---------- */

export function createApi(store, { imagesDir }) {
  const db = () => store.db;

  /* --- sessions --- */

  function sign(payload) {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${body}.${crypto.createHmac('sha256', store.secret).update(body).digest('base64url')}`;
  }

  function sessionOf(req) {
    const token = cookies(req)[COOKIE];
    if (!token || !token.includes('.')) return null;
    const [body, mac] = token.split('.');
    const want = crypto.createHmac('sha256', store.secret).update(body).digest('base64url');
    if (mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
    try {
      const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      if (p.exp < Date.now()) return null;
      if (p.epoch !== db().access[p.role]?.epoch) return null; // password changed or everyone signed out
      return p;
    } catch {
      return null;
    }
  }

  const cookieFor = (role, name) => {
    const token = sign({ role, name: name || null, epoch: db().access[role].epoch, exp: Date.now() + SESSION_DAYS * 864e5 });
    return `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}`;
  };

  const seen = new Map();
  function touch(name) {
    const last = seen.get(name) ?? 0;
    if (Date.now() - last < 60_000) return;
    seen.set(name, Date.now());
    store.mutate((d) => (d.people[name] = new Date().toISOString()));
  }

  function need(req, role) {
    const s = sessionOf(req);
    if (!s) throw new HttpError(401, 'Sign in first.');
    if (role === 'studio' && s.role !== 'studio') throw new HttpError(403, 'That needs the studio password.');
    if (s.role === 'studio' && s.name) touch(s.name);
    return s;
  }

  const attempts = new Map();
  function throttle(ip) {
    const now = Date.now();
    const hits = (attempts.get(ip) ?? []).filter((t) => now - t < 60_000);
    hits.push(now);
    attempts.set(ip, hits);
    if (hits.length > 12) throw new HttpError(429, 'Too many tries. Wait a minute and try again.');
  }

  const matches = (given, actual) => {
    const a = Buffer.from(String(given ?? '').trim());
    const b = Buffer.from(actual);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };

  /* --- the 3D library on disk, cached --- */

  let baseCache = null;
  let baseAt = 0;
  const base = () => {
    if (!baseCache || Date.now() - baseAt > 10_000) {
      baseCache = baseAssets(imagesDir);
      baseAt = Date.now();
    }
    return baseCache;
  };

  /* --- history --- */

  const currentOf = (c) =>
    c.type === 'entry' ? clone(db().entries.find((e) => e.id === c.id) ?? null) : clone(db().library.assets[c.id] ?? null);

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

  /* --- entries --- */

  function fileRef(ref) {
    const id = typeof ref === 'string' ? ref : ref?.id;
    const rec = id && db().files[id];
    if (!rec) return null;
    return { ...rec, name: str(ref?.name, 160) || rec.name };
  }

  function clean(input, partial) {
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
    if (!partial || has('cover')) out.cover = input.cover ? fileRef(input.cover) : null;
    for (const k of ['gallery', 'files']) {
      if (!partial || has(k)) out[k] = (Array.isArray(input[k]) ? input[k] : []).map(fileRef).filter(Boolean).slice(0, 60);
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

  /* --- routes --- */

  async function route(req, res, url) {
    const [, resource, id, sub] = url.pathname.split('/').filter(Boolean);
    const method = req.method;

    if (resource === 'health') return send(res, 200, { ok: true, entries: db().entries.length });

    /* session */
    if (resource === 'session') {
      if (method === 'GET') {
        const s = sessionOf(req);
        if (s?.role === 'studio' && s.name) touch(s.name);
        return send(res, 200, s ? { role: s.role, name: s.name } : { role: null });
      }
      if (method === 'POST') {
        throttle(req.socket.remoteAddress ?? '?');
        const { password, name } = await readJson(req);
        const { viewer, studio } = db().access;
        if (matches(password, studio.password)) {
          const who = str(name, 60);
          if (!who) return send(res, 200, { role: 'studio', needName: true });
          await store.mutate((d) => (d.people[who] = new Date().toISOString()));
          seen.set(who, Date.now());
          return send(res, 200, { role: 'studio', name: who }, { 'Set-Cookie': cookieFor('studio', who) });
        }
        if (matches(password, viewer.password)) return send(res, 200, { role: 'viewer', name: null }, { 'Set-Cookie': cookieFor('viewer') });
        throw new HttpError(401, 'That password doesn’t match.');
      }
      if (method === 'DELETE') return send(res, 200, { role: null }, { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` });
    }

    /* access */
    if (resource === 'access') {
      const s = need(req, 'studio');
      if (method === 'GET' && !id) {
        const { viewer, studio } = db().access;
        const people = Object.entries(db().people)
          .map(([name, lastSeen]) => ({ name, lastSeen }))
          .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
        return send(res, 200, {
          viewer: { password: viewer.password, changedAt: viewer.changedAt },
          studio: { password: studio.password, changedAt: studio.changedAt },
          people,
        });
      }
      if (method === 'PUT' && (id === 'viewer' || id === 'studio')) {
        const { password } = await readJson(req);
        const pw = str(password, 80);
        if (pw.length < 4) throw new HttpError(400, 'Use at least 4 characters.');
        const other = id === 'viewer' ? 'studio' : 'viewer';
        if (pw === db().access[other].password) throw new HttpError(400, 'The two passwords must be different.');
        await store.mutate((d) => {
          d.access[id] = { password: pw, changedAt: new Date().toISOString(), epoch: d.access[id].epoch + 1 };
        });
        // keep the person who changed it signed in
        return send(res, 200, { ok: true }, id === 'studio' ? { 'Set-Cookie': cookieFor('studio', s.name) } : {});
      }
      if (method === 'POST' && id === 'signout-all') {
        await store.mutate((d) => {
          d.access.studio.epoch++;
          d.access.viewer.epoch++;
          d.people = s.name ? { [s.name]: new Date().toISOString() } : {};
        });
        return send(res, 200, { ok: true }, { 'Set-Cookie': cookieFor('studio', s.name) });
      }
    }

    /* flags */
    if (resource === 'flags') {
      need(req, 'viewer');
      if (method === 'GET') return send(res, 200, { flags: db().flags });
      if (method === 'PUT') {
        const { id: aid, by, note } = await readJson(req);
        const key = str(aid, 300);
        if (!key) throw new HttpError(400, 'Which asset?');
        const f = { ...(str(by, 60) && { by: str(by, 60) }), ...(str(note, 500) && { note: str(note, 500) }), at: new Date().toISOString() };
        await store.mutate((d) => (d.flags[key] = f));
        return send(res, 200, { flag: f });
      }
      if (method === 'DELETE') {
        const key = url.searchParams.get('id') ?? '';
        await store.mutate((d) => delete d.flags[key]);
        return send(res, 200, { ok: true });
      }
    }

    /* raw bytes for in-page viewers (the PDF reader). No file extension and a
       neutral type, so download managers such as IDM don't swallow the request. */
    if (resource === 'blob' && id && method === 'GET') {
      need(req, 'viewer');
      const rec = db().files[id];
      if (!rec) throw new HttpError(404, 'Not found.');
      const buf = fs.readFileSync(path.join(store.uploadsDir, rec.stored));
      res.writeHead(200, { 'Content-Type': 'application/x-icarus-bytes', 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
      return res.end(buf);
    }

    /* uploads */
    if (resource === 'uploads' && method === 'POST' && !id) {
      need(req, 'studio');
      const name = str(decodeURIComponent(req.headers['x-file-name'] ?? ''), 160) || 'file';
      let buf = await readBody(req, MAX_UPLOAD);
      if (!buf.length) throw new HttpError(400, 'That file is empty.');
      const asset = url.searchParams.get('asset') === '1';
      const fid = newId();
      const ext = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, '');
      const stored = `${fid}-${slug(path.basename(name, path.extname(name)))}${ext}`;
      const extra = {};
      if (asset) {
        if (!ASSET_FILE.test(name)) throw new HttpError(400, 'The 3D library takes PNG, JPG or WebP.');
        const out = await processAsset(buf, name);
        const original = buf.length;
        buf = out.buf;
        const thumbName = `${fid}-thumb.webp`;
        fs.writeFileSync(path.join(store.uploadsDir, thumbName), out.thumb);
        Object.assign(extra, { thumb: `/uploads/${thumbName}`, width: out.width, height: out.height, originalSize: original });
      }
      fs.writeFileSync(path.join(store.uploadsDir, stored), buf);
      const rec = {
        id: fid,
        name,
        stored,
        size: buf.length,
        type: typeOf(name),
        url: `/uploads/${stored}`,
        uploadedAt: new Date().toISOString(),
        ...extra,
      };
      await store.mutate((d) => (d.files[fid] = rec));
      return send(res, 201, { file: rec });
    }

    /* the 3D library */
    if (resource === 'library') {
      if (method === 'GET' && !id) {
        need(req, 'viewer');
        return send(res, 200, db().library);
      }
      if (method === 'POST' && id === 'publish') {
        const s = need(req, 'studio');
        const body = await readJson(req);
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
          return { id: r.id, url: r.url, thumb: r.thumb, size: r.size, type: r.type, ext: path.extname(r.name).slice(1).toUpperCase() };
        };

        const changes = [];
        let added = 0;
        let replaced = 0;
        const thumbs = [];
        for (const it of items) {
          const stem = kebab(str(it.stem, 80));
          const aid = [product, collection, group, stem].filter(Boolean).join('/');
          const before = clone(db().library.assets[aid] ?? null);
          const light = ref(it.light);
          const dark = ref(it.dark);
          if (!light && !dark) throw new HttpError(400, `${it.name || stem} has no file.`);
          const after = {
            id: aid,
            product,
            collection,
            ...(group && { group }),
            stem,
            name: str(it.name, 80) || stem,
            light: light ?? before?.light ?? null,
            dark: dark ?? before?.dark ?? null,
            by: s.name,
            at: new Date().toISOString(),
          };
          const isReplace = !!before || baseMap.has(aid);
          if (isReplace) replaced++;
          else added++;
          changes.push({ type: 'asset', id: aid, before, after });
          if (isReplace && items.length === 1) thumbs.push({ ...(before ? { url: (before.light ?? before.dark).thumb } : { baseId: aid }), faded: true });
          thumbs.push({ url: (light ?? dark).thumb, ground: light ? 'light' : 'dark' });
        }
        const one = items.length === 1 ? changes[0].after.name : null;
        const title = one
          ? `${one} ${replaced ? 'replaced' : 'added'}`
          : [added && `${added} asset${added === 1 ? '' : 's'} added`, replaced && `${replaced} replaced`].filter(Boolean).join(', ');
        const h = await store.mutate((d) => {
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
        return send(res, 200, { history: h, library: db().library });
      }
    }

    /* upload drafts */
    if (resource === 'drafts') {
      const s = need(req, 'studio');
      if (method === 'GET') {
        const ids = db().drafts.flatMap((x) => x.items.flatMap((i) => [i.light, i.dark])).filter(Boolean);
        return send(res, 200, { drafts: db().drafts, files: Object.fromEntries(ids.map((f) => [f, db().files[f]]).filter(([, r]) => r)) });
      }
      if (method === 'POST') {
        const b = await readJson(req);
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
        await store.mutate((d) => {
          const i = d.drafts.findIndex((x) => x.id === draft.id);
          if (i >= 0) d.drafts[i] = draft;
          else d.drafts.unshift(draft);
        });
        return send(res, 200, { draft, files: Object.fromEntries(draft.items.flatMap((i) => [i.light, i.dark]).filter(Boolean).map((f) => [f, db().files[f]])) });
      }
      if (method === 'DELETE' && id) {
        await store.mutate((d) => (d.drafts = d.drafts.filter((x) => x.id !== id)));
        return send(res, 200, { ok: true });
      }
    }

    /* history */
    if (resource === 'history') {
      const s = need(req, 'studio');
      if (method === 'GET' && !id) {
        const limit = Math.min(Number(url.searchParams.get('limit')) || 200, 2000);
        return send(res, 200, { history: db().history.slice(0, limit) });
      }
      if (method === 'POST' && id && (sub === 'undo' || sub === 'redo')) {
        const h = db().history.find((x) => x.id === id);
        if (!h) throw new HttpError(404, 'Not found.');
        if (h.system) throw new HttpError(400, 'That change can’t be undone.');
        const undo = sub === 'undo';
        if (undo === h.undone) return send(res, 200, { history: h });
        for (const c of h.changes) {
          const expect = undo ? c.after : c.before;
          if (!same(comparable(c, currentOf(c)), comparable(c, expect))) {
            throw new HttpError(409, `It’s been changed again since. ${undo ? 'Undo' : 'Redo'} the later change first.`);
          }
        }
        await store.mutate((d) => {
          for (const c of h.changes) applySnapshot(d, c, undo ? c.before : c.after);
          h.undone = undo;
          h.undoneBy = undo ? s.name : undefined;
          h.undoneAt = undo ? new Date().toISOString() : undefined;
        });
        return send(res, 200, { history: h, library: db().library });
      }
    }

    /* entries */
    if (resource === 'entries') {
      if (!id && method === 'GET') {
        const all = url.searchParams.get('all') === '1';
        need(req, all ? 'studio' : 'viewer');
        const p = url.searchParams.get('product');
        const c = url.searchParams.get('category');
        const entries = db()
          .entries.filter((e) => (all || e.status === 'published') && (!p || e.product === p) && (!c || e.category === c))
          .sort(byOrder);
        return send(res, 200, { entries });
      }

      if (!id && method === 'POST') {
        const s = need(req, 'studio');
        const fields = clean(await readJson(req), false);
        const now = new Date().toISOString();
        const entry = await store.mutate((d) => {
          const e = {
            id: newId(8),
            ...fields,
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
        return send(res, 201, { entry });
      }

      if (id === 'reorder' && method === 'POST') {
        need(req, 'studio');
        const { ids } = await readJson(req);
        if (!Array.isArray(ids)) throw new HttpError(400, 'Send { ids: [...] }.');
        await store.mutate((d) => ids.forEach((eid, i) => {
          const e = d.entries.find((x) => x.id === eid);
          if (e) e.order = i;
        }));
        return send(res, 200, { ok: true });
      }

      if (id === 'publish' && method === 'POST') {
        const s = need(req, 'studio');
        const { product, category } = await readJson(req);
        const drafts = db().entries.filter((e) => e.product === product && e.category === category && e.status === 'draft');
        if (!drafts.length) return send(res, 200, { published: 0 });
        const now = new Date().toISOString();
        await store.mutate((d) => {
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
        });
        return send(res, 200, { published: drafts.length });
      }

      const entry = id && db().entries.find((e) => e.id === id);

      if (id && sub === 'downloads' && method === 'POST') {
        need(req, 'viewer');
        if (!entry || entry.status !== 'published') throw new HttpError(404, 'Not found.');
        await store.mutate(() => (entry.downloads = (entry.downloads ?? 0) + 1));
        return send(res, 200, { downloads: entry.downloads });
      }

      if (id && !sub && method === 'GET') {
        const s = need(req, 'viewer');
        if (!entry || (entry.status !== 'published' && s.role !== 'studio')) throw new HttpError(404, 'Not found.');
        return send(res, 200, { entry });
      }

      if (id && !sub && method === 'PATCH') {
        const s = need(req, 'studio');
        if (!entry) throw new HttpError(404, 'Not found.');
        const fields = clean(await readJson(req), true);
        const before = clone(entry);
        const now = new Date().toISOString();
        await store.mutate((d) => {
          if ((fields.product && fields.product !== entry.product) || (fields.category && fields.category !== entry.category)) {
            entry.order = nextOrder(d, fields.product ?? entry.product, fields.category ?? entry.category);
          }
          Object.assign(entry, fields, { updatedAt: now, updatedBy: s.name });
          if (before.status !== entry.status && entry.status === 'published') entry.publishedAt = now;
          record(d, s.name, entryHistory(before, entry));
        });
        return send(res, 200, { entry });
      }

      if (id && !sub && method === 'DELETE') {
        const s = need(req, 'studio');
        if (!entry) throw new HttpError(404, 'Not found.');
        await store.mutate((d) => {
          d.entries = d.entries.filter((e) => e.id !== id);
          record(d, s.name, entryHistory(entry, null));
        });
        return send(res, 200, { ok: true });
      }
    }

    throw new HttpError(404, `No such endpoint: ${method} ${url.pathname}`);
  }

  function serveUpload(req, res, url) {
    if (!sessionOf(req)) return send(res, 401, { error: 'Sign in first.' });
    const stored = decodeURIComponent(url.pathname.slice('/uploads/'.length));
    if (!stored || stored.includes('/') || stored.includes('\\') || stored.startsWith('.')) return send(res, 404, { error: 'Not found.' });
    const file = path.join(store.uploadsDir, stored);
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return send(res, 404, { error: 'Not found.' });
      const headers = {
        'Content-Type': typeOf(stored),
        'Content-Length': st.size,
        'Cache-Control': 'private, max-age=31536000, immutable', // stored names are unique per upload
        'X-Content-Type-Options': 'nosniff',
      };
      if (stored.toLowerCase().endsWith('.svg')) headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";
      const dl = url.searchParams.get('download');
      if (dl) headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(dl)}`;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    });
  }

  /** Connect-style: handles /api/* and /uploads/*, passes everything else on. */
  return function handler(req, res, next) {
    const url = new URL(req.url, 'http://local');
    if (url.pathname.startsWith('/uploads/') && (req.method === 'GET' || req.method === 'HEAD')) return serveUpload(req, res, url);
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return next ? next() : send(res, 404, { error: 'Not found.' });
    route(req, res, url).catch((err) => {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error('[icarus api]', err);
      if (!res.headersSent) send(res, status, { error: status === 500 ? 'Something went wrong on the server.' : err.message });
    });
  };
}
