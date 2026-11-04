import JSZip from 'jszip';
import type { Asset, Variant } from '../types';

function save(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const variantsOf = (asset: Asset) =>
  [...new Map(([asset.light, asset.dark].filter(Boolean) as Variant[]).map((v) => [v.url, v])).values()];

/**
 * Download every file an asset has — one per theme. Files are fetched and
 * saved from a blob: browsers ignore `download` on cross-origin links, which
 * is what originals become when they're hosted outside the site.
 */
export async function downloadAsset(asset: Asset) {
  for (const v of variantsOf(asset)) {
    try {
      const r = await fetch(v.url);
      if (!r.ok) throw new Error(`${v.path}: ${r.status}`);
      const href = URL.createObjectURL(await r.blob());
      save(href, v.file);
      setTimeout(() => URL.revokeObjectURL(href), 4000);
    } catch {
      save(v.url, v.file); // fall back to a plain link — at worst it opens in a tab
    }
  }
}

/**
 * Bundle assets into a zip client-side — the classic handoff format. Files keep
 * their on-disk layout inside the product folder
 * (`icons/lightmode/finance/wallet.png`), so a zip round-trips back into
 * images/ unchanged.
 *
 * PNGs are already compressed, so entries are STORED rather than deflated —
 * same size, a fraction of the time. Fetches run a few at a time so a few
 * hundred files don't stampede the network, and `onProgress` gets 0–1.
 */
export async function downloadZip(assets: Asset[], filename: string, onProgress?: (p: number) => void) {
  const zip = new JSZip();
  const jobs = assets.flatMap(variantsOf);
  let done = 0;
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let v; (v = queue.shift()); ) {
        const r = await fetch(v.url);
        if (!r.ok) throw new Error(`${v.path}: ${r.status}`);
        zip.file(v.path, await r.blob(), { compression: 'STORE' });
        onProgress?.((++done / jobs.length) * 0.9);
      }
    }),
  );
  const blob = await zip.generateAsync({ type: 'blob' }, (m) => onProgress?.(0.9 + (m.percent / 100) * 0.1));
  const url = URL.createObjectURL(blob);
  save(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Zip a brand-shelf entry's files (kits, guidelines, merch artwork). Names are
 * de-duplicated so two uploads called `logo.svg` both survive.
 */
export async function downloadFiles(files: { url: string; name: string }[], filename: string, onProgress?: (p: number) => void) {
  const zip = new JSZip();
  const seen = new Map<string, number>();
  let done = 0;
  const queue = [...files];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let f; (f = queue.shift()); ) {
        const r = await fetch(f.url);
        if (!r.ok) throw new Error(`${f.name}: ${r.status}`);
        const n = seen.get(f.name) ?? 0;
        seen.set(f.name, n + 1);
        const name = n ? f.name.replace(/(\.[^.]*)?$/, ` (${n})$1`) : f.name;
        zip.file(name, await r.blob(), { compression: /\.(png|jpe?g|webp|zip|woff2?|mp4)$/i.test(name) ? 'STORE' : 'DEFLATE' });
        onProgress?.((++done / files.length) * 0.9);
      }
    }),
  );
  const blob = await zip.generateAsync({ type: 'blob' }, (m) => onProgress?.(0.9 + (m.percent / 100) * 0.1));
  const url = URL.createObjectURL(blob);
  save(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
