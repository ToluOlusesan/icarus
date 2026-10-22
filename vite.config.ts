import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { imagetools } from 'vite-imagetools';

export default defineConfig({
  base: './',
  plugins: [
    react(),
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
      transformIndexHtml(html) {
        return html.replace(/<script type="module"/g, '<script data-cfasync="false" type="module"');
      },
    },
  ],
});
