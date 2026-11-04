// One place that wires the backoffice up, used by the Vite dev server and the
// production server alike: open the store, seed it on first run, build the API.
// The site is behind one of two passwords (see server/api.mjs).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore } from './store.mjs';
import { createApi } from './api.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function startBackoffice({ dataDir = process.env.ICARUS_DATA_DIR, log = console.log } = {}) {
  const dir = path.resolve(ROOT, dataDir || 'data');
  const store = openStore(dir);

  // First run: fill the shelves with the generated brand artifacts so the site
  // is never empty. `npm run seed` regenerates them on demand.
  if (!store.db.seededAt && store.db.entries.length === 0) {
    log('[icarus] first run — generating brand merch, kits and guidelines…');
    const { seed } = await import('./seed.mjs');
    const n = await seed(store);
    log(`[icarus] seeded ${n} shelf entries into ${path.relative(ROOT, dir) || dir}`);
  }

  const handler = createApi(store, { imagesDir: path.join(ROOT, 'images') });
  const passwords = () => `viewer: ${store.db.access.viewer.password} · studio: ${store.db.access.studio.password}  (change them in Studio › Access)`;
  return { store, handler, passwords };
}
