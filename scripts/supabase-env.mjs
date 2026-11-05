// Shared by the Supabase scripts: read .env.local / .env, and the project's
// URL, ref and service key.
import fs from 'node:fs';

export function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] !== '' && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

export function supabaseEnv() {
  loadEnvFile('.env.local');
  loadEnvFile('.env');
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) {
    console.error(
      'Missing SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY.\n' +
        'Add them to .env.local (never commit the service key): Supabase → Project Settings → API.',
    );
    process.exit(1);
  }
  const ref = new URL(url).hostname.split('.')[0];
  const auth = { apikey: key, ...(key.startsWith('eyJ') && { Authorization: `Bearer ${key}` }) };
  return { url, key, ref, auth };
}
