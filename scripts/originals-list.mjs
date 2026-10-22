// The full-resolution library files: everything under images/ except brand/
// art and READMEs, as sorted, slash-separated paths relative to images/.
// Shared by the Vite plugin (what the site lists) and sync-originals.mjs
// (what gets uploaded), so the two can never disagree.
import fs from 'node:fs';
import path from 'node:path';

export const IMAGE_FILE = /\.(png|jpe?g|svg|webp|gif|avif)$/i;

/** @param {string} imagesDir absolute path to the images/ folder */
export function listOriginals(imagesDir) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (IMAGE_FILE.test(e.name)) out.push(path.relative(imagesDir, p).split(path.sep).join('/'));
    }
  };
  walk(imagesDir);
  // brand/ art is bundled with the app (see src/lib/brand.ts)
  return out.filter((rel) => rel.split('/')[1] !== 'brand').sort();
}
