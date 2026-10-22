import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
// shared with scripts/sync-originals.mjs, so the site and the bucket list the same files
import { IMAGE_FILE, listOriginals } from './scripts/originals-list.mjs';

/**
 * The full-resolution library files, kept out of Vite's asset pipeline.
 *
 * Routing ~280 MB of originals through `?url` imports made every build emit
 * them as hashed assets, and Brimble's publish step (an rsync inside a
 * 300-second deployment budget) ran out of time uploading them. Instead:
 *
 *  - `virtual:icarus-originals` exports the list of files under images/
 *    (relative paths, brand/ and READMEs excluded), so the catalog knows what
 *    exists without importing any of it;
 *  - with no `VITE_ORIGINALS_BASE`, the files are copied byte-for-byte into
 *    dist/images/ at the end of the build, at the same paths as in the repo;
 *  - with `VITE_ORIGINALS_BASE` set, nothing is copied and the app loads
 *    originals from that host — the published output is just the app and the
 *    on-screen thumbnails.
 *
 * In dev the files are served straight from images/, and adding or removing
 * one reloads the page.
 */
const VIRTUAL = 'virtual:icarus-originals';
const RESOLVED = '\0' + VIRTUAL;
export function originals({ external }: { external: boolean }): Plugin {
  let imagesDir = '';
  let outDir = '';

  return {
    name: 'icarus-originals',
    configResolved(config) {
      imagesDir = path.resolve(config.root, 'images');
      outDir = path.resolve(config.root, config.build.outDir);
    },
    resolveId(id) {
      if (id === VIRTUAL) return RESOLVED;
    },
    load(id) {
      if (id === RESOLVED) return `export default ${JSON.stringify(listOriginals(imagesDir))};`;
    },
    configureServer(server) {
      const refresh = (file: string) => {
        if (!path.resolve(file).startsWith(imagesDir) || !IMAGE_FILE.test(file)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
    closeBundle() {
      if (external) return;
      for (const rel of listOriginals(imagesDir)) {
        const to = path.join(outDir, 'images', rel);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(path.join(imagesDir, rel), to);
      }
    },
  };
}
