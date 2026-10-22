#!/usr/bin/env node
/**
 * Shrink every PNG under images/ in place — run it after dropping new renders in.
 *
 *   npm run optimize                 # optimise anything not yet optimised
 *   npm run optimize -- --dry        # report only, write nothing
 *   npm run optimize -- --report docs/optimize-report.md
 *   npm run optimize -- images/hisa  # limit to a subtree
 *
 * Two encodings, picked per file:
 *
 *  - Transparent renders (the 3D icons) → 256-colour palette PNG with dithering,
 *    alpha kept. Smooth 3D artwork on a clear ground quantises almost perfectly;
 *    a raw Blender export is typically 5–8× larger than it needs to be.
 *  - Anything the palette would visibly damage → lossless PNG re-encode. That is
 *    every *opaque* file (full-bleed scenes with long dark gradients band badly
 *    at 256 colours even when the error number looks fine) and any transparent
 *    file whose quantisation error exceeds MAX_RMSE.
 *
 * Dimensions are never touched — these are handoff files and downstream
 * consumers choose their own sizes. A file is only rewritten when the result is
 * smaller, and already-palette PNGs are skipped, so re-running is cheap and safe.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';

/** Alpha-weighted RGBA RMSE ceiling for the palette path (0–255 scale). */
const MAX_RMSE = 4;

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const reportAt = args.includes('--report') ? args[args.indexOf('--report') + 1] : null;
const roots = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--report');
const ROOTS = roots.length ? roots : ['images'];

async function walk(dir) {
  if ((await fs.stat(dir)).isFile()) return /\.png$/i.test(dir) ? [dir] : [];
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'brand') out.push(...(await walk(p))); // brand art is hand-prepared
    } else if (/\.png$/i.test(e.name)) out.push(p);
  }
  return out;
}

/**
 * RMSE between two RGBA buffers. Colour error is weighted by the source alpha:
 * the colour of a fully transparent pixel is undefined and the encoder is free
 * to change it, so counting it would reject perfect files.
 */
function rmse(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    const w = a[i + 3] / 255;
    const dr = a[i] - b[i], dg = a[i + 1] - b[i + 1], db = a[i + 2] - b[i + 2], da = a[i + 3] - b[i + 3];
    sum += w * (dr * dr + dg * dg + db * db) + da * da;
  }
  return Math.sqrt(sum / (a.length));
}

async function optimise(file) {
  const before = (await fs.stat(file)).size;
  const meta = await sharp(file).metadata();
  if (meta.paletteBitDepth) return { file, before, after: before, mode: 'skip (already palette)' };

  const { isOpaque } = await sharp(file).stats();
  const source = await sharp(file).ensureAlpha().raw().toBuffer();

  let best = null;
  if (!isOpaque) {
    const out = await sharp(file)
      .png({ palette: true, colours: 256, quality: 100, dither: 1, compressionLevel: 9, effort: 10 })
      .toBuffer();
    const back = await sharp(out).ensureAlpha().raw().toBuffer();
    const err = rmse(source, back);
    if (err <= MAX_RMSE) best = { buf: out, mode: 'palette', err };
    else best = { mode: `lossless (palette rmse ${err.toFixed(2)} > ${MAX_RMSE})` };
  }
  if (!best?.buf) {
    const out = await sharp(file).png({ compressionLevel: 9, adaptiveFiltering: true, effort: 10 }).toBuffer();
    best = { buf: out, mode: best?.mode ?? 'lossless (opaque)', err: 0 };
  }

  const check = await sharp(best.buf).metadata();
  if (check.width !== meta.width || check.height !== meta.height) throw new Error(`${file}: dimensions changed`);
  // An opaque file's alpha channel is a constant 255, so dropping it is lossless.
  // Nearly-opaque files (a few edge pixels at alpha ~240) can lose it too —
  // that would change the art, so leave those untouched rather than fail.
  if (!isOpaque && !check.hasAlpha) return { file, before, after: before, mode: 'kept original (encoder dropped alpha)' };

  if (best.buf.length >= before) return { file, before, after: before, mode: `${best.mode} — kept original (no gain)` };
  if (!dry) await fs.writeFile(file, best.buf);
  return { file, before, after: best.buf.length, mode: best.mode, err: best.err };
}

const files = (await Promise.all(ROOTS.map(walk))).flat().sort();
const results = [];
const queue = [...files];
const workers = Array.from({ length: Math.max(1, Math.floor(os.cpus().length / 2)) }, async () => {
  for (let f; (f = queue.shift()); ) {
    try {
      const r = await optimise(f);
      results.push(r);
      const pct = r.before ? (100 * (1 - r.after / r.before)).toFixed(0) : 0;
      console.log(`${String(results.length).padStart(4)}/${files.length}  ${pct.padStart(3)}%  ${r.mode.padEnd(12)}  ${f}`);
    } catch (e) {
      console.error('FAILED', f, e.message);
      process.exitCode = 1;
    }
  }
});
await Promise.all(workers);

const mb = (n) => (n / 1024 / 1024).toFixed(1);
const before = results.reduce((n, r) => n + r.before, 0);
const after = results.reduce((n, r) => n + r.after, 0);
const worst = results.filter((r) => r.err).sort((a, b) => b.err - a.err)[0];
const summary =
  `${results.length} files · ${mb(before)} MB → ${mb(after)} MB` +
  (before ? ` (${(100 * (1 - after / before)).toFixed(1)}% smaller)` : '') +
  (worst ? ` · worst palette RMSE ${worst.err.toFixed(2)} (${worst.file.replace(/\\/g, '/')})` : '');
console.log(`\n${dry ? '[dry run] ' : ''}${summary}`);

if (reportAt && !dry) {
  const rows = results
    .sort((a, b) => a.file.localeCompare(b.file))
    .map((r) => `| \`${r.file.replace(/\\/g, '/')}\` | ${r.mode} | ${Math.round(r.before / 1024)} | ${Math.round(r.after / 1024)} | ${r.err ? r.err.toFixed(2) : '—'} |`);
  await fs.writeFile(
    reportAt,
    `# Optimisation report\n\n**${summary}**\n\n| file | encoding | KB before | KB after | RMSE |\n| --- | --- | ---: | ---: | ---: |\n${rows.join('\n')}\n`,
  );
  console.log('report →', reportAt);
}
