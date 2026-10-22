# Icarus

The shared 3D asset library for **Rise**, **Hisa** and **Assetbase**. It replaces
the separate Hisa Asset Bank and Rise Asset Library with one site: a welcome
screen to pick a product, then that product's library in its own colours.

Like its predecessors it has no backend. **The `images/` folder is the
database.** Drop files in and they're listed, previewed in device and
social-board contexts, and downloadable one by one, as a collection zip or as
a whole-product zip.

## Run it

```bash
npm install
npm run dev            # local dev — new files in images/ appear automatically
npm run build          # typecheck + static build in dist/ — host it anywhere
npm run optimize       # shrink new PNGs in place (see below)
npm run check:assets   # lint names, pairs and folder layout
```

## Add assets

```
images/
  <product>/                     rise · hisa · assetbase
    brand/                       logo.svg, banner.jpg, tile.jpg | mark.png|svg
    <collection>/                e.g. icons, illustrations
      [lightmode/ darkmode/]     only for light + dark pairs
        [<group>/]               optional — becomes a filter chip + section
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
- **Library** (`#/<product>/<collection>`): banner, collection tabs, group
  chips, search (<kbd>/</kbd>). Paired icons show light + dark side by side;
  single images sit on a light or dark ground you can flip.
- **Preview** (`#/<product>/preview/<frame>/<asset>`): the asset in five
  product frames (Spotlight, Info page, Notification, Achievement, Icon sizes)
  and three social boards in the product's brand (Announcement, Celebration,
  Statement). The board art has a transform gizmo: drag to move, use the
  corners to scale, the stalk to rotate, and <kbd>[</kbd> <kbd>]</kbd> /
  <kbd>,</kbd> <kbd>.</kbd> / <kbd>0</kbd> from the keyboard. Arrow keys
  browse, <kbd>1</kbd>–<kbd>8</kbd> switch frames.
- **Review** (`#/<product>/review`): every flagged asset with its note.
- **Search** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd>, anywhere): all 3
  products at once, collections first, then assets.

Every screen is a shareable link. <kbd>Esc</kbd> on a library goes back to the
welcome screen.

## Flag for review

Anyone can flag an asset (card hover or Preview), with their name and a note.
Flag ids are asset ids (`hisa/icons/finance/wallet`), so one store serves every
product.

- **Live team flags:** create a Supabase project, run `supabase.sql` in its
  SQL editor, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` on the host,
  and redeploy. Flags are then shared instantly and refresh when the tab
  regains focus. A failed write rolls back and says so.
- **Without keys** flags live in browser storage merged with the committed
  `flags.json`, and an **Export flags.json** chip appears for the manual
  commit workflow.

Icarus doesn't reuse the old Hisa/Rise flag stores; both were empty at
migration.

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
