// Runs the web-standard API handler (supabase/functions/_shared/api.mjs)
// behind Node's http server and Vite's connect middleware.
import { Readable } from 'node:stream';

/** IncomingMessage → Request */
export function toRequest(req) {
  const host = req.headers.host || 'localhost';
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined || k.startsWith(':')) continue;
    for (const x of Array.isArray(v) ? v : [v]) headers.append(k, x);
  }
  if (!headers.has('x-forwarded-for') && req.socket?.remoteAddress) headers.set('x-forwarded-for', req.socket.remoteAddress);
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  return new Request(`http://${host}${req.originalUrl ?? req.url}`, {
    method: req.method,
    headers,
    ...(hasBody && { body: Readable.toWeb(req), duplex: 'half' }),
  });
}

/** Response → ServerResponse */
export async function sendResponse(res, response) {
  const headers = {};
  response.headers.forEach((v, k) => {
    if (k === 'set-cookie') return;
    headers[k] = v;
  });
  const cookies = response.headers.getSetCookie?.() ?? [];
  if (cookies.length) headers['set-cookie'] = cookies;
  res.writeHead(response.status, headers);
  if (!response.body) return res.end();
  const body = Readable.fromWeb(response.body);
  body.on('error', () => res.destroy());
  body.pipe(res);
}

/** Connect-style middleware: /api/* and /uploads/* go to the API, the rest to next(). */
export const middleware = (handle) => (req, res, next) => {
  const p = (req.url ?? '').split('?')[0];
  if (p !== '/api' && !p.startsWith('/api/') && !p.startsWith('/uploads/')) return next?.();
  handle(toRequest(req))
    .then((r) => sendResponse(res, r))
    .catch((err) => {
      console.error('[icarus api]', err);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' }).end('{"error":"Something went wrong on the server."}');
    });
};
