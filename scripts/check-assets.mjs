#!/usr/bin/env node
/**
 * Lint the images/ folder — run before committing new assets.
 *
 *   npm run check:assets
 *
 * Errors (exit 1):
 *  - a file outside images/<product>/<collection>/
 *  - a filename that isn't kebab-case (filenames become display names, and
 *    one shape keeps the grid and downloads consistent)
 *  - a paired collection where a light file has no dark twin, or vice versa
 *  - two files that resolve to the same asset id
 *  - a filename containing "error", "fail" etc. (deploy logs flag those lines)
 * Warnings:
 *  - a PNG that hasn't been through `npm run optimize` yet
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = 'images';
const IMG = /\.(png|jpe?g|svg|webp|gif|avif)$/i;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// Brimble's deploy log flags any line containing these words as a build error,
// and filenames end up in that log — so keep them out of asset names.
const ALARM = /error|fail|fatal|exception|panic|warn/i;
const PRODUCTS = fs.readdirSync(ROOT, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);

const errors = [];
const warnings = [];
const ids = new Map();
const pairs = new Map(); // `${product}/${collection}/${group}/${stem}` → Set(modes)

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name).replace(/\\/g, '/')],
  );

for (const product of PRODUCTS) {
  for (const file of walk(path.join(ROOT, product))) {
    if (!IMG.test(file)) continue;
    const rel = file.slice(ROOT.length + product.length + 2);
    const parts = rel.split('/');
    if (parts[0] === 'brand') continue;
    if (parts.length < 2) {
      errors.push(`${file}: files go in images/${product}/<collection>/, not the product root`);
      continue;
    }
    const name = parts.at(-1);
    const stem = name.slice(0, name.lastIndexOf('.'));
    if (ALARM.test(stem)) errors.push(`${file}: "${stem.match(ALARM)[0]}" in a filename reads as a failure in deploy logs — rename it`);
    if (!KEBAB.test(stem)) errors.push(`${file}: rename to kebab-case, e.g. "${stem.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}"`);

    const [collection, ...rest] = parts.slice(0, -1);
    const themed = rest[0] === 'lightmode' || rest[0] === 'darkmode';
    const mode = themed ? rest.shift() : null;
    const base = mode === 'darkmode' ? stem.replace(/-dark$/, '') : stem;
    const id = [product, collection, ...rest, base].join('/');
    if (themed) {
      const set = pairs.get(id) ?? new Set();
      if (set.has(mode)) errors.push(`${file}: duplicate ${mode} file for ${id}`);
      set.add(mode);
      pairs.set(id, set);
    } else if (ids.has(id)) {
      errors.push(`${file}: same asset id as ${ids.get(id)}`);
    } else {
      ids.set(id, file);
    }

    if (/\.png$/i.test(name)) {
      const meta = await sharp(file).metadata();
      if (!meta.paletteBitDepth && fs.statSync(file).size > 5 * 1024 * 1024) {
        warnings.push(`${file}: ${(fs.statSync(file).size / 1048576).toFixed(1)} MB and not optimised — run npm run optimize`);
      }
    }
  }
}

for (const [id, modes] of pairs) {
  if (modes.size < 2) errors.push(`${id}: has a ${[...modes][0]} file but no ${modes.has('lightmode') ? 'darkmode' : 'lightmode'} twin`);
}

for (const w of warnings) console.warn('warn ', w);
for (const e of errors) console.error('error', e);
console.log(`\n${ids.size + pairs.size} assets checked · ${errors.length} error(s) · ${warnings.length} warning(s)`);
process.exitCode = errors.length ? 1 : 0;
