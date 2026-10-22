import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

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
const IMG = /\.(png|jpe?g|svg|webp|gif|avif)$/i;

function listOriginals(imagesDir: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (IMG.test(e.name)) out.push(path.relative(imagesDir, p).split(path.sep).join('/'));
    }
  };
  walk(imagesDir);
  // brand/ art is bundled separately (see src/lib/brand.ts)
  return out.filter((rel) => rel.split('/')[1] !== 'brand').sort();
}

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
        if (!path.resolve(file).startsWith(imagesDir) || !IMG.test(file)) return;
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
