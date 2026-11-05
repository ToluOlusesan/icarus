// Small helpers shared by the Studio API (api.mjs), which runs both in Node
// (npm run dev, npm start) and as a Supabase Edge Function (Deno). Nothing in
// here may touch the file system.

export const PRODUCTS = ['rise', 'hisa', 'assetbase'];
export const CATEGORIES = ['merch', 'kits', 'guidelines'];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/** A random id from [A-Za-z0-9]. */
export function newId(n = 10) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of bytes) s += ALPHABET[b % 62];
  return s;
}

export const slug = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'file';

export const kebab = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'asset';

export const ASSET_FILE = /\.(png|jpe?g|webp)$/i;

export const extOf = (name) => {
  const i = String(name).lastIndexOf('.');
  return i > 0 ? String(name).slice(i).toLowerCase() : '';
};
export const stemOf = (name) => {
  const i = String(name).lastIndexOf('.');
  return i > 0 ? String(name).slice(0, i) : String(name);
};

const TYPES = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.avif': 'image/avif', '.pdf': 'application/pdf', '.zip': 'application/zip',
  '.json': 'application/json', '.css': 'text/css', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ai': 'application/postscript', '.eps': 'application/postscript', '.psd': 'image/vnd.adobe.photoshop',
  '.fig': 'application/octet-stream', '.ase': 'application/octet-stream', '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.ico': 'image/x-icon', '.map': 'application/json',
};
export const typeOf = (file) => TYPES[extOf(file)] ?? 'application/octet-stream';

const THEME_DIRS = new Set(['lightmode', 'darkmode']);

/**
 * Assets committed under images/, by id — the same id rules as
 * src/lib/catalog.ts: `<product>/<collection>/<group?>/<stem>`.
 * @param {string[]} originals paths relative to images/ (scripts/originals-list.mjs)
 */
export function baseAssets(originals) {
  const out = new Map();
  for (const rel of originals) {
    const parts = rel.split('/');
    if (parts.length < 3) continue;
    const [product, collection] = parts;
    const file = parts[parts.length - 1];
    let rest = parts.slice(2, -1);
    let mode = 'light';
    if (THEME_DIRS.has(rest[0])) {
      mode = rest[0] === 'darkmode' ? 'dark' : 'light';
      rest = rest.slice(1);
    }
    const raw = file.slice(0, file.lastIndexOf('.'));
    const stem = mode === 'dark' ? raw.replace(/[-_ ]?dark$/i, '') : raw;
    const group = rest.length ? rest.join('/') : undefined;
    const id = [product, collection, group, stem].filter(Boolean).join('/');
    const a = out.get(id) ?? { id, product, collection, group, stem, paired: false };
    a[mode] = rel;
    if (THEME_DIRS.has(parts[2])) a.paired = true;
    out.set(id, a);
  }
  return out;
}

/** Collections on disk per product: id → { paired, groups } */
export function baseCollections(base) {
  const out = {};
  for (const a of base.values()) {
    const c = ((out[a.product] ??= {})[a.collection] ??= { paired: false, groups: new Set() });
    if (a.paired) c.paired = true;
    if (a.group) c.groups.add(a.group);
  }
  return out;
}

/** A fresh database document. */
export const emptyDb = () => ({
  version: 2,
  entries: [],
  files: {},
  /** Studio changes to the 3D library, keyed by asset id. */
  library: { assets: {}, collections: {} },
  drafts: [],
  history: [],
  flags: {},
  access: null,
  /** Names typed at the Studio sign-in, with when they were last seen. */
  people: {},
});

/** Fill in anything an older or partial document is missing. */
export function normalizeDb(raw, env = {}) {
  const db = { ...emptyDb(), ...raw, library: { assets: {}, collections: {}, ...raw?.library } };
  delete db.activity; // v1 activity log, superseded by history
  if (!db.access) {
    const now = new Date().toISOString();
    db.access = {
      viewer: { password: env.viewerPassword || 'viewer', changedAt: now, epoch: 1 },
      studio: { password: env.studioPassword || 'studio', changedAt: now, epoch: 1 },
    };
  }
  return db;
}
