import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { originals } from './vite-plugin-originals';
import { backoffice } from './vite-plugin-backoffice';

export default defineConfig(async ({ mode }) => {
  // Where the full-resolution originals are served from. Unset: copied into
  // dist/images/ and served by the site itself. Set: left out of the build
  // and loaded from that host (see vite-plugin-originals.ts).
  const { VITE_ORIGINALS_BASE } = loadEnv(mode, process.cwd(), 'VITE_');

  // Keep the build inside a small CI container. Generating ~500 thumbnails
  // with libvips' defaults (one thread per core, 20 files in flight) peaked at
  // ~1.4 GB, enough for a 1 GB build box to kill the process. libvips reads
  // VIPS_CONCURRENCY once, when sharp first loads — so it is set here and
  // vite-imagetools (which brings its own sharp) is imported after it.
  process.env.VIPS_CONCURRENCY ??= '2';
  const { imagetools } = await import('vite-imagetools');

  return {
    base: './',
    build: {
      // fewer source images decoded at once
      rollupOptions: { maxParallelFileOps: 4 },
      // the app bundle is one ~500 kB chunk by design (icons + catalog); not a problem
      chunkSizeWarningLimit: 700,
      // ~1,000 output files: skip gzip-sizing each one (it only feeds the log)
      reportCompressedSize: false,
    },
    plugins: [
      react(),
      backoffice(),
      originals({ external: Boolean(VITE_ORIGINALS_BASE) }),
      // Generates the low-res display thumbnails (?format=webp&w=…) at build
      // time; originals stay untouched for downloads and the zip.
      //
      // `include` is narrowed to imports that actually ask for a transform. Left
      // at its default it also claims the plain `?url` imports and re-encodes
      // them, which strips the palette off the compressed PNGs and inflates the
      // build (~65 MB of sources became ~99 MB of assets). Falling through to
      // Vite's own asset handling copies them byte-for-byte instead.
      imagetools({
        include: /^[^?]+\.(avif|gif|heif|jpeg|jpg|png|tiff|webp)\?.*\bformat=/,
      }),
      {
        // Brimble serves through Cloudflare with Rocket Loader enabled, which
        // rewrites type="module" and never re-executes the script — blank page.
        // data-cfasync="false" tells Rocket Loader to leave the tag alone.
        name: 'cloudflare-rocket-loader-opt-out',
        transformIndexHtml(html: string) {
          return html.replace(/<script type="module"/g, '<script data-cfasync="false" type="module"');
        },
      },
    ],
  };
});
