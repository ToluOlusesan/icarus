// The 3D library side of Studio.
//
// The committed library is still the images/ folder. Studio never writes
// there; it keeps an *overlay* in the database instead — one record per asset
// it has added or replaced — and the site merges it over images/ at load
// (src/lib/catalog.ts). That way uploads go live without a rebuild, and every
// change can be undone by restoring the previous overlay record.
import fs from 'node:fs';
import path from 'node:path';
import { IMAGE_FILE, listOriginals } from '../scripts/originals-list.mjs';

const THEME_DIRS = new Set(['lightmode', 'darkmode']);

/**
 * Assets committed under images/, by id — the same id rules as catalog.ts:
 * `<product>/<collection>/<group?>/<stem>`.
 */
export function baseAssets(imagesDir) {
  const out = new Map();
  for (const rel of listOriginals(imagesDir)) {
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

export const isKebab = (s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
export const kebab = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'asset';

export const ASSET_FILE = /\.(png|jpe?g|webp)$/i;
export { IMAGE_FILE };

/** Alpha-weighted RGBA error, as scripts/optimize.mjs measures it. */
function rmse(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    const w = a[i + 3] / 255;
    const dr = a[i] - b[i], dg = a[i + 1] - b[i + 1], db = a[i + 2] - b[i + 2], da = a[i + 3] - b[i + 3];
    sum += w * (dr * dr + dg * dg + db * db) + da * da;
  }
  return Math.sqrt(sum / a.length);
}

let sharpMod;
const sharp = async () => (sharpMod ??= (await import('sharp')).default);

/**
 * Compress an uploaded render the way `npm run optimize` does — transparent
 * PNGs become 256-colour palettes when that stays within the error ceiling,
 * everything else is re-encoded losslessly; dimensions never change — and
 * make a 512 px WebP for on-screen display.
 */
export async function processAsset(buf, name) {
  const s = await sharp();
  const meta = await s(buf).metadata();
  let out = buf;
  if (/\.png$/i.test(name) && !meta.paletteBitDepth) {
    const { isOpaque } = await s(buf).stats();
    const source = await s(buf).ensureAlpha().raw().toBuffer();
    let best = null;
    if (!isOpaque) {
      const pal = await s(buf).png({ palette: true, colours: 256, quality: 100, dither: 1, compressionLevel: 9, effort: 8 }).toBuffer();
      const back = await s(pal).ensureAlpha().raw().toBuffer();
      if (rmse(source, back) <= 4) best = pal;
    }
    if (!best) best = await s(buf).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
    if (best.length < buf.length) out = best;
  }
  const thumb = await s(buf).resize(512, 512, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  return { buf: out, thumb, width: meta.width, height: meta.height, saved: buf.length - out.length };
}

export const imagesDirOf = (root) => path.join(root, 'images');
export const exists = (p) => fs.existsSync(p);
