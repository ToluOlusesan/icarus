// The Studio API as a Supabase Edge Function. Same code as the local server
// (../_shared/api.mjs), with the database and files in Supabase.
//
// Deployed by `npm run deploy:api`, which also refreshes originals.json (the
// committed 3D library, so Studio knows which uploads replace an existing render).
//
// Secrets (set by deploy:api): ICARUS_SECRET, ICARUS_SERVICE_KEY.
// SUPABASE_URL is provided by Supabase.
import { createApi } from '../_shared/api.mjs';
import { supabaseStore } from '../_shared/supabase-store.mjs';
import originals from './originals.json' with { type: 'json' };

const env = (k: string) => Deno.env.get(k) ?? '';

const store = supabaseStore({
  url: env('SUPABASE_URL'),
  key: env('ICARUS_SERVICE_KEY') || env('SUPABASE_SERVICE_ROLE_KEY'),
  secret: env('ICARUS_SECRET'),
  bucket: env('ICARUS_BUCKET') || 'studio',
  maxUploadMb: Number(env('ICARUS_MAX_UPLOAD_MB')) || 50,
});

const handle = createApi(store, { originals: () => originals as string[] });

// The site is on another domain, so every response needs CORS headers. No
// cookies cross over: the session travels in the X-Icarus-Session header.
const allowed = env('ICARUS_ORIGINS').split(',').map((s) => s.trim()).filter(Boolean);
const cors = (origin: string | null) => ({
  'Access-Control-Allow-Origin': !allowed.length ? '*' : origin && allowed.includes(origin) ? origin : allowed[0],
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, x-icarus-session',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
});

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  const res = await handle(req);
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(cors(origin))) headers.set(k, v);
  headers.delete('set-cookie'); // cross-site; the token in the body is what counts
  return new Response(res.body, { status: res.status, headers });
});
