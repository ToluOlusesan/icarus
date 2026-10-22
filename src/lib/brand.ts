import type { ProductId } from '../types';

/**
 * Per-product brand art, from images/<product>/brand/:
 *
 *   logo.svg     wordmark — inlined so it can take any ink colour
 *   banner.jpg   the wide hero strip under the product title bar
 *   tile.jpg     full-bleed art for the welcome tile, or…
 *   mark.png|svg …a transparent mark set on the product's tile ground
 *
 * Everything is optional. Without a tile or mark the welcome screen draws the
 * wordmark's first letter on the tile ground, so a new product never shows a
 * broken image. Swap a file to re-skin — no code change.
 */
const urls = import.meta.glob('../../images/*/brand/*.{png,jpg,jpeg,webp,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const svgs = import.meta.glob('../../images/*/brand/logo.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

function find(product: ProductId, name: string): string | undefined {
  const hit = Object.keys(urls).find((k) => k.includes(`/images/${product}/brand/${name}.`));
  return hit ? urls[hit] : undefined;
}

/**
 * The logo with its hard-coded fills swapped for currentColor and its fixed
 * size removed, so CSS controls both.
 */
function inkable(svg: string | undefined): string | undefined {
  return svg
    ?.replace(/fill="(?!none)[^"]*"/g, 'fill="currentColor"')
    .replace(/\s(width|height)="[^"]*"/, '')
    .replace(/\s(width|height)="[^"]*"/, '');
}

export interface Brand {
  logo?: string;
  banner?: string;
  tile?: string;
  mark?: string;
}

export function brandOf(product: ProductId): Brand {
  return {
    logo: inkable(svgs[`../../images/${product}/brand/logo.svg`]),
    banner: find(product, 'banner'),
    tile: find(product, 'tile'),
    mark: find(product, 'mark'),
  };
}
