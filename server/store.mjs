// The Studio store on local disk, for `npm run dev` and `npm start`.
// (Production runs on Supabase instead: supabase/functions/_shared/supabase-store.mjs.)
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
import { Readable } from 'node:stream';
import { emptyDb, normalizeDb } from '../supabase/functions/_shared/shared.mjs';

export { CATEGORIES, PRODUCTS, newId, slug } from '../supabase/functions/_shared/shared.mjs';

export function openStore(dataDir) {
  const dbPath = path.join(dataDir, 'db.json');
  const uploadsDir = path.join(dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  // The two passwords. Defaults match the design prototype; set
  // ICARUS_VIEWER_PASSWORD / ICARUS_STUDIO_PASSWORD before first run, or
  // change them in Studio › Access.
  const env = { viewerPassword: process.env.ICARUS_VIEWER_PASSWORD, studioPassword: process.env.ICARUS_STUDIO_PASSWORD };
  const hadDb = fs.existsSync(dbPath);
  let db = normalizeDb(hadDb ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : emptyDb(), env);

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
  if (!hadDb) persist();

  const fileOf = (stored) => {
    const file = path.join(uploadsDir, stored);
    return path.dirname(file) === uploadsDir ? file : null;
  };

  return {
    dataDir,
    uploadsDir,
    secret,
    maxUpload: 200 << 20,
    publicBase: null,

    /** The live document (seeding and scripts). */
    get db() {
      return db;
    },
    /** Replace the whole database (seeding). */
    reset(next) {
      db = normalizeDb({ ...emptyDb(), ...next }, env);
      return persist();
    },

    /* --- the interface api.mjs uses (see the Store typedef there) --- */

    async load() {
      return { doc: db, version: 0 };
    },
    async mutate(_state, fn) {
      // work on a copy, so a change that throws halfway leaves nothing behind
      const next = structuredClone(db);
      const result = fn(next);
      db = next;
      await persist();
      return { state: { doc: db, version: 0 }, result };
    },
    async uploadTarget() {
      return null; // the browser PUTs to /api/uploads/raw/… on this server
    },
    async putFile(stored, body) {
      const file = fileOf(stored);
      if (!file) throw new Error('bad file name');
      const tmp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, body);
      fs.renameSync(tmp, file);
    },
    async statFile(stored) {
      const file = fileOf(stored);
      try {
        const st = file && fs.statSync(file);
        return st && st.isFile() ? { size: st.size } : null;
      } catch {
        return null;
      }
    },
    async readFile(stored) {
      const st = await this.statFile(stored);
      if (!st) return null;
      return { body: Readable.toWeb(fs.createReadStream(fileOf(stored))), size: st.size };
    },
  };
}
