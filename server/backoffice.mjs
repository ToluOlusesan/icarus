// One place that wires the backoffice up locally, used by the Vite dev server
// and the Node server alike: open the store in data/, seed it on first run,
// build the API (supabase/functions/_shared/api.mjs — the same code the
// Supabase Edge Function runs in production).
// The site is behind one of two passwords (see that file).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore } from './store.mjs';
import { middleware } from './node.mjs';
import { createApi } from '../supabase/functions/_shared/api.mjs';
import { listOriginals } from '../scripts/originals-list.mjs';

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

  const imagesDir = path.join(ROOT, 'images');
  let list = null;
  let at = 0;
  const originals = () => {
    if (!list || Date.now() - at > 10_000) {
      list = listOriginals(imagesDir);
      at = Date.now();
    }
    return list;
  };

  const handle = createApi(store, { originals });
  const handler = middleware(handle);
  const passwords = () => `viewer: ${store.db.access.viewer.password} · studio: ${store.db.access.studio.password}  (change them in Studio › Access)`;
  return { store, handle, handler, passwords };
}
