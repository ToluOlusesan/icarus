# Icarus

The shared 3D asset library for **Rise**, **Hisa** and **Assetbase**. It replaces
the separate Hisa Asset Bank and Rise Asset Library with one site: a welcome
screen to pick a product, then that product's library in its own colours.

**The `images/` folder is the 3D library's database.** Drop files in and they're
listed, previewed in device and social-board contexts, and downloadable one by
one, as a collection zip or as a whole-product zip.

The three brand shelves (**Brand Merch**, **Brand Kits**, **Brand
Guidelines**) are filled from the **backoffice** (`#/admin`), a small local
Node backend in [`server/`](server/). See [Backoffice](#backoffice).

## Run it

```bash
npm install
npm run dev            # local dev — library, brand categories and Studio on one port
npm run demo           # build, then serve the real site + Studio on :8787
npm start              # serve an existing build on :8787 (LAN address printed)
npm run seed -- --force  # regenerate the shelf content (discards backoffice edits)
npm run build          # typecheck + static build in dist/ — host it anywhere
npm run optimize       # shrink new PNGs in place (see below)
npm run check:assets   # lint names, pairs and folder layout
```

## Add assets

```
images/
  <product>/                     rise · hisa · assetbase
    brand/                       logo.svg, tile.jpg | mark.png|svg
    <collection>/                e.g. icons, illustrations
      [lightmode/ darkmode/]     only for light + dark pairs
        [<group>/]               optional — becomes a titled section
          file-name.png
```

1. Drop the file into the right collection folder, named in **kebab-case**
   (`naira-vault.png` shows as "Naira Vault"). Dark twins go in `darkmode/`
   and end in `-dark`, mirroring the light file's group and stem.
2. `npm run optimize` — a raw Blender export is typically 5–8× larger than it
   needs to be. Transparent renders become 256-colour palette PNGs (checked
   against an error ceiling); opaque scenes are re-encoded losslessly.
   Dimensions are never changed.
3. `npm run check:assets` — catches naming slips, missing dark twins and
   stray files before they ship.

A new collection folder shows up on its own with a prettified name. To give it
a better label, set its layout (`tile` for icons, `wide` for scenes), name its
groups or mark it as light/dark paired, add it to
[`src/lib/products.ts`](src/lib/products.ts). That file also holds each
product's theme defaults and the copy on its design boards.

## Views

- **Welcome** (`#/`): the three product tiles. Keys <kbd>1</kbd>–<kbd>3</kbd>
  open them.
- **Product page**: the product's wordmark and four category tabs: **3D
  assets**, **Brand Merch**, **Brand Kits** and **Brand Guidelines**
  (`#/<product>/merch`, `/kits`, `/guidelines`). The brand shelves show what
  the brand team publishes from the backoffice; each entry opens as its own
  link (`#/<product>/<shelf>/<entry>`) with its gallery, colour swatches
  (click to copy), specs, notes and downloads (one by one or zipped).
  Guidelines open as a readable document with contents. The list is `CATEGORIES` in
  [`src/lib/products.ts`](src/lib/products.ts). Don't name a collection
  folder after a category, since the category wins the URL.
- **3D assets** (`#/<product>/<collection>`): one search across every
  collection (<kbd>/</kbd>), collection pills, then the grid, with grouped
  collections shown as titled sections. Paired icons show light + dark side by
  side; single images sit on a light or dark ground you can flip. One
  Download menu zips either the collection on screen or the whole product.
  Links to flagged and unpaired assets appear only when there are some.
- **Preview** (`#/<product>/preview/<frame>/<asset>`): the asset in five
  product frames (Spotlight, Info page, Notification, Achievement, Icon sizes)
  and three social boards in the product's brand (Announcement, Celebration,
  Statement). The board art has a transform gizmo: drag to move, use the
  corners to scale, the stalk to rotate, and <kbd>[</kbd> <kbd>]</kbd> /
  <kbd>,</kbd> <kbd>.</kbd> / <kbd>0</kbd> from the keyboard. Arrow keys
  browse, <kbd>1</kbd>–<kbd>8</kbd> switch frames.
- **Search** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd>, anywhere): all 3
  products at once, collections first, then assets.

Every screen is a shareable link. <kbd>Esc</kbd> steps one level up: Preview
or Review back to the library, a product page back to the welcome screen.

Interface icons are [MingCute](https://www.mingcute.com/). Import regular
glyphs from `@mingcute/react/core-regular` and filled ones from
`@mingcute/react/core-filled`.

## Studio (the backoffice)

The whole site sits behind **one password field, two passwords**:

| Password | Opens | Can |
|---|---|---|
| `viewer` | the library | browse, download, flag |
| `studio` | Icarus Studio, after asking for a name | upload, edit brand categories, undo |

Both defaults come from the design prototype. Set `ICARUS_VIEWER_PASSWORD` /
`ICARUS_STUDIO_PASSWORD` before the first run, or change them in **Studio ›
Access**. Changing a password, or *Sign everyone out*, ends every session that
used it. The name typed at the Studio sign-in is what History shows.

Studio (`#/admin`) has no approval step: changes go live when published, and
anything can be undone.

- **Home:** flags from viewers, your drafts, the last change (with Undo), each
  product's categories, and recent changes.
- **Upload** (`#/admin/upload`): product, then collection (or a new one), then
  group. Drop PNG/JPG/WebP files. Files pair by stem (`wallet.png` +
  `wallet-dark.png`), non-kebab names are flagged and renamed, missing dark
  twins can be added or sent light-only, and existing assets are replaced.
  Files are compressed on upload like `npm run optimize`. **Publish** puts
  them live; **Save as draft** parks them on Home.
- **Brand categories** (`#/admin/brand/<product>/<category>`): Merch items
  (photos, kind, colours, specs, supplier, print-ready files) and Kits
  (cover, colours, downloads, specs), each a draft until published; and
  Brand Guidelines as one PDF. Drop a new PDF to replace it, and its cover is
  rendered from page 1.
- **History:** every change, newest first, with Undo/Redo. Undo is refused if
  something later changed the same item. Viewer flags are handled here
  (*Replace file* / *Clear flag*); this replaces the old Review screen.
- **Access:** both passwords (show, copy, change), and who has been in Studio.

**How it's built.** [`server/api.mjs`](server/api.mjs) is one dependency-free
`node:http` handler, mounted inside Vite in dev
([`vite-plugin-backoffice.ts`](vite-plugin-backoffice.ts)) and served next to
`dist/` by [`server/index.mjs`](server/index.mjs) in production. State lives
in `data/` (gitignored): `db.json` (atomic writes), `uploads/`, and `secret`
(the session-signing key).

**The 3D library and Studio.** `images/` is still the committed library;
Studio never writes to it. Studio uploads go into an *overlay* (per asset id)
that [`src/lib/catalog.ts`](src/lib/catalog.ts) merges over `images/` at load
and after every publish or undo, so new assets go live without a rebuild.
History keeps every version: files are never deleted.

**Seed content.** On first start, [`server/seed.mjs`](server/seed.mjs)
generates each product's brand categories from `images/<product>/brand/` and
its 3D renders:
- **Merch:** T-shirt, Hoodie, Cap, Tote bag, Mug and Notebook, with
  mockups, print-artwork PDFs and vector logos.
- **Kits:** Colour palette (`.ase`, a PDF print sheet, CSS, JSON), Logo pack
  (SVG, PNG, PDF), Typography (font files plus OFL licences) and a Social
  media kit.
- **Guidelines:** an 8-page brand guidelines PDF.

The mockups are illustrations, not photos of real stock.
`npm run seed -- --force` regenerates everything and keeps the passwords.

**Download managers.** IDM and similar tools intercept anything that looks
like a PDF. The in-page PDF reader therefore loads its bytes from
`/api/blob/<id>`, which has no `.pdf` extension. Downloads still serve the
real PDF.

## Deploying

`npm run build` produces a static `dist/` with relative paths, so it can be
hosted anywhere. The build tags the entry script `data-cfasync="false"` so
Cloudflare's Rocket Loader (on by default behind Brimble) doesn't blank the
page.

**Where the originals live.** The full-resolution files (~280 MB) never go
through Vite. By default they're copied byte-for-byte into `dist/images/`, and
the site serves them itself. That's too much for Brimble to publish inside its
300-second deployment limit, so in production they come from a public
**Supabase Storage** bucket instead, and the site publishes only the app and
its thumbnails (~10 MB).

One-time setup:

1. In a Supabase project (the one used for review flags is fine), copy the
   project URL and the **service_role** (or `sb_secret_…`) key from
   *Project Settings → API* into `.env.local`:

   ```
   SUPABASE_URL=https://<project>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<secret key>
   ```

2. `npm run sync:originals`. This creates a public `originals` bucket and
   uploads `images/` (about 275 MB the first time). At the end it prints the
   value for step 3.
3. On Brimble, add the environment variable it printed, then redeploy:

   ```
   VITE_ORIGINALS_BASE=https://<project>.supabase.co/storage/v1/object/public/originals
   ```

After that, **whenever images change, run `npm run sync:originals` before
pushing.** It only uploads new or changed files; add `--prune` to also delete
removed ones, or `--dry` to preview. The service key stays in `.env.local` and
is never part of the site.

## History

- [`docs/ASSET_MIGRATION.md`](docs/ASSET_MIGRATION.md): where every file
  came from and what it was renamed to.
- `docs/optimize-report-*.md`: per-file compression results.
