# The library lives here

This folder **is** the database. One folder per product, one per collection:

```
images/
  rise/        app-icons/{lightmode,darkmode}/ · icons/ · illustrations/ · backoffice/
  hisa/        icons/{lightmode,darkmode}/<group>/ · illustrations/<group>/ · other-assets/<group>/
  assetbase/   icons/ · illustrations/
  */brand/     logo, banner and welcome tile — not library assets
```

- **Paired collections** (`lightmode/` + `darkmode/`) join a light file and its
  dark twin into one asset. The dark file mirrors the light one's group folder
  and stem, plus `-dark`: `icons/lightmode/finance/wallet.png` ↔
  `icons/darkmode/finance/wallet-dark.png`. A missing twin is shown in red. It's
  a defect to fix, not a warning to ignore.
- **Groups** are just sub-folders. They become filter chips and section
  headings. Nest freely; the app reads every level.
- **Names** are kebab-case, lowercase, with variants as suffixes, most general
  first (`mail.png`, `mail-gold.png`, `mail-teal.png`), so related assets sit
  together in the grid.
- **Icons vs illustrations**: an icon is one symbolic object that still reads
  small; an illustration is a scene, a multi-object concept, or brand art.
  Moving a file between them is just a file move.

After adding files run `npm run optimize` and `npm run check:assets` (see the
root README). This README is ignored by the app.
