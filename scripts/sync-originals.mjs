#!/usr/bin/env node
/**
 * Mirror the full-resolution originals into a public Supabase Storage bucket,
 * so the deployed site only has to publish the app and its thumbnails.
 *
 *   npm run sync:originals              # upload new + changed files
 *   npm run sync:originals -- --dry     # show what would change, touch nothing
 *   npm run sync:originals -- --prune   # also delete files removed from images/
 *
 * Needs, in .env.local (gitignored) or the environment:
 *
 *   SUPABASE_URL=https://<project>.supabase.co     (VITE_SUPABASE_URL also works)
 *   SUPABASE_SERVICE_ROLE_KEY=<service_role or sb_secret_… key>
 *   ORIGINALS_BUCKET=originals                     (optional; created if missing)
 *
 * Files land at `images/<path>` in the bucket — the same path as in the repo —
 * so the site's VITE_ORIGINALS_BASE is the bucket's public root, printed at the
 * end. A file is skipped when the bucket's copy has the same MD5 (its ETag), so
 * re-running is cheap.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { listOriginals } from './originals-list.mjs';

const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const PRUNE = args.includes('--prune');

/* ---------- config ---------- */

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] !== '' && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnvFile('.env.local');
loadEnvFile('.env');

const URL_ = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = process.env.ORIGINALS_BUCKET || 'originals';
if (!URL_ || !KEY) {
  console.error(
    'Missing SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY.\n' +
      'Add them to .env.local (never commit the service key) — see the comment at the top of this script.',
  );
  process.exit(1);
}

// Legacy service_role keys are JWTs and go in Authorization too; the newer
// sb_secret_… keys are only accepted in the apikey header.
const auth = { apikey: KEY, ...(KEY.startsWith('eyJ') && { Authorization: `Bearer ${KEY}` }) };
const PUBLIC_ROOT = `${URL_}/storage/v1/object/public/${BUCKET}`;

const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };
const typeOf = (rel) => TYPES[rel.slice(rel.lastIndexOf('.') + 1).toLowerCase()] ?? 'application/octet-stream';
const objectPath = (rel) => `images/${rel}`;
const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');

async function api(method, route, body, headers = {}) {
  const r = await fetch(`${URL_}/storage/v1/${route}`, {
    method,
    headers: { ...auth, ...(body && !(body instanceof Uint8Array) && { 'Content-Type': 'application/json' }), ...headers },
    body: body instanceof Uint8Array ? body : body && JSON.stringify(body),
  });
  const text = await r.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { ok: r.ok, status: r.status, json };
}

/* ---------- bucket ---------- */

async function ensureBucket() {
  const got = await api('GET', `bucket/${BUCKET}`);
  if (got.ok) {
    if (!got.json?.public) {
      console.log(`Bucket "${BUCKET}" exists but is private — making it public…`);
      if (!DRY) {
        const up = await api('PUT', `bucket/${BUCKET}`, { public: true });
        if (!up.ok) throw new Error(`could not make bucket public: ${up.status} ${JSON.stringify(up.json)}`);
      }
    }
    return;
  }
  if (got.status === 401 || got.status === 403) {
    throw new Error(`Supabase rejected the key (${got.status}) — use the service_role / secret key, not the anon key.`);
  }
  console.log(`Creating public bucket "${BUCKET}"…`);
  if (DRY) return;
  const made = await api('POST', 'bucket', { id: BUCKET, name: BUCKET, public: true });
  if (!made.ok) throw new Error(`could not create bucket: ${made.status} ${JSON.stringify(made.json)}`);
}

/* ---------- sync ---------- */

async function remoteMd5(rel) {
  const r = await fetch(`${PUBLIC_ROOT}/${encodePath(objectPath(rel))}`, { method: 'HEAD' });
  if (!r.ok) return null;
  return (r.headers.get('etag') || '').replace(/^W\//, '').replace(/"/g, '') || null;
}

async function upload(rel, bytes) {
  const res = await api('POST', `object/${BUCKET}/${encodePath(objectPath(rel))}`, bytes, {
    'Content-Type': typeOf(rel),
    'x-upsert': 'true',
    'cache-control': 'max-age=3600',
  });
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(res.json)}`);
}

/** Every object under images/ in the bucket (the list API is one folder deep, so recurse). */
async function listRemote(prefix = 'images') {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await api('POST', `object/list/${BUCKET}`, { prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } });
    if (!res.ok) throw new Error(`list ${prefix}: ${res.status} ${JSON.stringify(res.json)}`);
    for (const e of res.json) {
      const p = `${prefix}/${e.name}`;
      if (e.id === null) out.push(...(await listRemote(p))); // a folder
      else out.push(p);
    }
    if (res.json.length < 1000) break;
  }
  return out;
}

async function main() {
  const imagesDir = path.resolve('images');
  const local = listOriginals(imagesDir);
  console.log(`${local.length} originals in images/ → ${URL_} bucket "${BUCKET}"${DRY ? ' (dry run)' : ''}`);
  await ensureBucket();

  const counts = { uploaded: 0, unchanged: 0, failed: 0, deleted: 0 };
  let bytesUp = 0;
  const queue = [...local];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let rel; (rel = queue.shift()); ) {
        try {
          const bytes = new Uint8Array(fs.readFileSync(path.join(imagesDir, rel)));
          const md5 = crypto.createHash('md5').update(bytes).digest('hex');
          if ((await remoteMd5(rel)) === md5) {
            counts.unchanged++;
            continue;
          }
          if (!DRY) await upload(rel, bytes);
          counts.uploaded++;
          bytesUp += bytes.length;
          console.log(`${DRY ? 'would upload' : 'uploaded'}  ${rel}`);
        } catch (e) {
          counts.failed++;
          console.error(`FAILED  ${rel}: ${e.message}`);
        }
      }
    }),
  );

  if (PRUNE) {
    const keep = new Set(local.map(objectPath));
    const stale = (await listRemote()).filter((p) => !keep.has(p));
    for (let i = 0; i < stale.length; i += 100) {
      const batch = stale.slice(i, i + 100);
      batch.forEach((p) => console.log(`${DRY ? 'would delete' : 'deleted'}  ${p}`));
      if (!DRY) {
        const res = await api('DELETE', `object/${BUCKET}`, { prefixes: batch });
        if (!res.ok) throw new Error(`delete failed: ${res.status} ${JSON.stringify(res.json)}`);
      }
      counts.deleted += batch.length;
    }
  }

  console.log(
    `\n${counts.uploaded} ${DRY ? 'to upload' : 'uploaded'} (${(bytesUp / 1048576).toFixed(1)} MB) · ` +
      `${counts.unchanged} unchanged · ${counts.failed} failed` +
      (PRUNE ? ` · ${counts.deleted} ${DRY ? 'to delete' : 'deleted'}` : ''),
  );
  console.log(`\nSet this on the host (Brimble → environment variables), then redeploy:\n  VITE_ORIGINALS_BASE=${PUBLIC_ROOT}`);
  if (counts.failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
