#!/usr/bin/env node
/**
 * Deploy the Studio API to Supabase as the `api` Edge Function.
 *
 *   npx supabase login      # once per machine (opens the browser)
 *   npm run deploy:api
 *
 * What it does:
 *   1. writes supabase/functions/api/originals.json (the committed 3D library,
 *      so Studio knows which uploads replace an existing render)
 *   2. sets the function's secrets: ICARUS_SECRET (signs sessions; generated
 *      once and kept in .env.local) and ICARUS_SERVICE_KEY (your service key)
 *   3. deploys with JWT checks off — the API has its own passwords
 *
 * Re-run it whenever supabase/functions/ or images/ change.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { supabaseEnv } from './supabase-env.mjs';
import { listOriginals } from './originals-list.mjs';

const { url, key, ref } = supabaseEnv();

/* 1. the 3D library list */
const list = listOriginals(path.resolve('images'));
fs.writeFileSync('supabase/functions/api/originals.json', JSON.stringify(list) + '\n');
console.log(`originals.json: ${list.length} files`);

/* 2. secrets */
let secret = process.env.ICARUS_SECRET;
if (!secret) {
  secret = crypto.randomBytes(32).toString('hex');
  fs.appendFileSync('.env.local', `\n# Signs Studio sessions on the Edge Function (npm run deploy:api). Changing it signs everyone out.\nICARUS_SECRET=${secret}\n`);
  console.log('Generated ICARUS_SECRET and saved it in .env.local');
}

// --yes: running this script is the confirmation the CLI would otherwise ask for
const supabase = (...args) => {
  const r = spawnSync('npx', ['--yes', 'supabase', ...args, '--yes'], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) {
    console.error(`\nsupabase ${args[0]} ${args[1] ?? ''} failed. If it's about logging in, run \`npx supabase login\` first.`);
    process.exit(r.status ?? 1);
  }
};

// via a temporary env file, so the key never appears in a command line
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'icarus-')), 'secrets.env');
const extra = ['ICARUS_ORIGINS', 'ICARUS_MAX_UPLOAD_MB'].filter((k) => process.env[k]).map((k) => `${k}=${process.env[k]}`);
fs.writeFileSync(tmp, [`ICARUS_SECRET=${secret}`, `ICARUS_SERVICE_KEY=${key}`, ...extra].join('\n') + '\n');
try {
  supabase('secrets', 'set', '--project-ref', ref, '--env-file', tmp);
} finally {
  fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
}

/* 3. deploy */
supabase('functions', 'deploy', 'api', '--project-ref', ref, '--no-verify-jwt', '--use-api');

console.log(`\nDeployed. The site reaches it through:\n  VITE_API_BASE=${url}/functions/v1\n(already in .env.production)`);
