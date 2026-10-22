import type { Asset, Mode } from '../types';

/** Client-side image plumbing for the copy-to-clipboard feature. */

function toCanvas(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

const encodePng = (c: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png'),
  );

/** Full-resolution PNG of a file URL — non-PNG sources are converted. */
export async function pngBlob(url: string): Promise<Blob> {
  const blob = await (await fetch(url)).blob();
  if (blob.type === 'image/png') return blob;
  const bmp = await createImageBitmap(blob);
  return encodePng(toCanvas(bmp, bmp.width, bmp.height));
}

/**
 * Copy a mode's file to the clipboard as PNG. The ClipboardItem is handed the
 * pending promise so Safari keeps the user-gesture window open while the file
 * loads; if the browser rejects promise values, retry with the resolved blob.
 */
export async function copyAssetPng(asset: Asset, mode: Mode): Promise<void> {
  const v = asset[mode] ?? asset.light ?? asset.dark;
  if (!v) throw new Error('No file for this mode');
  const pending = pngBlob(v.url);
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pending })]);
  } catch {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': await pending })]);
  }
}
