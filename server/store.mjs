// The Studio database: one JSON file plus a folder of uploaded files.
//
//   data/db.json      brand-category entries, uploaded-file records, the 3D
//                     library overlay, upload drafts, history, flags, access
//   data/uploads/     the files themselves, named <id>-<slug>.<ext>
//   data/secret       HMAC key for sessions (created on first run)
//
// Writes are serialised through one promise chain and land atomically
// (temp file + rename), so a crash mid-write never leaves half a database.
// Files are never deleted: History keeps every version so any change can be
// undone.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const PRODUCTS = ['rise', 'hisa', 'assetbase'];
export const CATEGORIES = ['merch', 'kits', 'guidelines'];

const EMPTY = () => ({
  version: 2,
  entries: [],
  files: {},
  /** Studio changes to the 3D library, keyed by asset id (see server/library.mjs). */
  library: { assets: {}, collections: {} },
  drafts: [],
  history: [],
  flags: {},
  access: null,
  /** Names typed at the Studio sign-in, with when they were last seen. */
  people: {},
});

export function openStore(dataDir) {
  const dbPath = path.join(dataDir, 'db.json');
  const uploadsDir = path.join(dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  let db = EMPTY();
  if (fs.existsSync(dbPath)) {
    const raw = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    db = { ...EMPTY(), ...raw, library: { assets: {}, collections: {}, ...raw.library } };
    delete db.activity; // v1 activity log, superseded by history
  }

  const secretPath = path.join(dataDir, 'secret');
  if (!fs.existsSync(secretPath)) fs.writeFileSync(secretPath, crypto.randomBytes(32).toString('hex'));
  const secret = fs.readFileSync(secretPath, 'utf8').trim();

  let chain = Promise.resolve();
  function persist() {
    const snapshot = JSON.stringify(db, null, 2);
    chain = chain.then(() => {
      const tmp = `${dbPath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, snapshot);
      fs.renameSync(tmp, dbPath);
    });
    return chain;
  }

  const store = {
    dataDir,
    uploadsDir,
    secret,
    get db() {
      return db;
    },
    /** Replace the whole database (seeding). */
    reset(next) {
      db = { ...EMPTY(), ...next };
      return persist();
    },
    /** Run a mutation against the live database, then save it. */
    async mutate(fn) {
      const result = fn(db);
      await persist();
      return result;
    },
  };

  // The two passwords. Defaults match the design prototype; set
  // ICARUS_VIEWER_PASSWORD / ICARUS_STUDIO_PASSWORD before first run, or
  // change them in Studio › Access.
  if (!db.access) {
    const now = new Date().toISOString();
    db.access = {
      viewer: { password: process.env.ICARUS_VIEWER_PASSWORD || 'viewer', changedAt: now, epoch: 1 },
      studio: { password: process.env.ICARUS_STUDIO_PASSWORD || 'studio', changedAt: now, epoch: 1 },
    };
    persist();
  }
  return store;
}

export const newId = (n = 10) => crypto.randomBytes(16).toString('base64url').replace(/[-_]/g, '').slice(0, n);

export const slug = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'file';
