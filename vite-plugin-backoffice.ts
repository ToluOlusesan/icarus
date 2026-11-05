import type { Plugin } from 'vite';
// @ts-expect-error plain ESM, shared with the production server
import { startBackoffice } from './server/backoffice.mjs';

/**
 * Mounts the backoffice API (supabase/functions/_shared/api.mjs) inside Vite's dev and preview
 * servers, so `npm run dev` is the whole site — library, brand shelves and
 * backoffice — on one port. `npm start` runs the same handler from
 * server/index.mjs, and production runs it as a Supabase Edge Function.
 */
export function backoffice(): Plugin {
  let ready: Promise<{ handler: (req: unknown, res: unknown, next: () => void) => void; passwords: () => string }>;
  const boot = () => (ready ??= startBackoffice({ log: (m: string) => console.log(m) }));

  const mount = (middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void }, printUrls?: () => void) => {
    boot().then(({ passwords }) => {
      console.log(`  Icarus passwords — ${passwords()}`);
      printUrls?.();
    });
    middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/api') && !req.url?.startsWith('/uploads/')) return next();
      boot().then(({ handler }) => handler(req, res, next), next);
    });
  };

  return {
    name: 'icarus-backoffice',
    configureServer(server) {
      mount(server.middlewares);
    },
    configurePreviewServer(server) {
      mount(server.middlewares);
    },
  };
}
