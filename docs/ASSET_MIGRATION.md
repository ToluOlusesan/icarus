# Asset migration — 2026-10-22

Icarus was assembled from three sources. This is the old → new map; keep it
until anyone holding an old filename has caught up.

| product | files | source |
| --- | ---: | --- |
| Rise | 198 | `E:/rise-asset-library/images/` — copied as-is (already kebab-case and palette-compressed by its own 2026-07-28 migration) |
| Hisa | 188 | `E:/hisa-asset-bank/images/` — the existing Hisa 3.0 bank |
| Assetbase | 42 | `Documents/RISE/2026/AssetBase/3D Rework/v4` (icons) + `Assetbase Illustrations` |

## What changed

- **Layout.** Everything lives under `images/<product>/<collection>/`. Hisa's
  `lightmode/` + `darkmode/` became `hisa/icons/{lightmode,darkmode}/<group>/`,
  where the group (`finance`, `sectors`, `security`, `status`, `interface`) is
  the old `CATEGORY` map from `hisa-asset-bank/src/lib/assets.ts`, now encoded
  as a folder. Hisa `other-assets/` became the **Cards & coins** collection.
- **Names.** Kebab-case everywhere, matching the Rise convention. Dark files
  always end in `-dark`. Cryptic Hisa brand-coin names were read off the art
  (`Mthn` → `marathon`, `W` → `workday`, `Phillips` → `phillips-66`); a few
  that couldn't be identified with confidence got shape names (`C (2)` →
  `c-mark`, `ac` → `ac-cube`, `up` → `up-triangle`) — rename them if you know
  the brand.
- **Dropped.** `hisa-asset-bank/images/darkmode/Verification.png` — the stray
  duplicate of `Verification_Dark.png` that Hisa already gitignored.
- **Not copied.** Rise's `source/*.blend` render files (gitignored there, not
  deliverables). Rise's `backoffice/` collection was empty at source and is
  empty here too.
- **Compression.** See `optimize-report-pass1.md` / `-pass2.md`: 654.9 MB of
  sources → 223 MB. Transparent renders became 256-colour palette PNGs (worst
  alpha-weighted RMSE 1.62); opaque scenes were re-encoded losslessly (≈60%
  smaller, pixel-identical). Dimensions untouched.
- **Brand art** (`images/<product>/brand/`): logos copied from each product;
  banners and tiles cropped from `Welcome to Assetbase.png`, `Splash-02.png`,
  `Hisa/Ribbon-Purple.png`, `Hisa/Highlight Icons/Hisa.png` and
  `The Ascent/Deliverables/Background.png` (the Rise banner is that render
  widened onto a painted backdrop). The Rise tile `mark.svg` is drawn from the
  Rise logo's own "r" — no 3D render of the concept tile was found; drop a
  `tile.jpg` into `images/rise/brand/` to replace it.

## Second intake — 2026-10-22

88 more files, paths relative to `Documents/RISE/2026/`.

- **Rise · The Ascent** (new collection, 43): the campaign's stills only —
  objects, rosettes, glass discs, scene renders, posters, banners and type /
  marks. Left out: animation frame sequences (`Animations/`, `Rotating Disc/`,
  `assets/frames/`), After Effects projects, `assets/models/`, the two
  `drop_img_*` / `pasted_img_*` mood references, and PNG copies of marks that
  also exist as SVG.
- **Rise · Pitch deck** (new collection, 16): orange and teal glass tiles as
  groups, plus `desktop.png`.
- **Rise · Backoffice** (22): fills the empty collection. The Hisa-purple
  variants from that folder are kept here with a `-hisa` suffix.
  `Backoffice icon-maybe.png` and `Interest maybe.png` came in as
  `bank-draft` / `interest-draft` and are flagged in `flags.json` for a
  decision.
- **Hisa · Social media** (new collection, 5).
- **Hisa · Updated (Feedback)**: compared pixel-by-pixel against the bank —
  155 of 158 files are identical, so nothing was replaced. `Headphones` (+ dark)
  is new and joins `icons/…/interface/`; `Convertter.png` is a byte-identical
  copy of `Converter.png` and was skipped.
- Compression: `optimize-report-pass3.md` — 201.5 MB → 49.2 MB, worst palette
  RMSE 2.65. `glass-discs-5.png` is nearly opaque and the encoder would drop
  its alpha, so it is kept as the original.

| was | is now |
| --- | --- |
| `The Ascent/Deliverables/Double Coins.png` | `rise/the-ascent/objects/double-coins.png` |
| `The Ascent/Deliverables/Gold naira coin.png` | `rise/the-ascent/objects/naira-coin-gold.png` |
| `The Ascent/Deliverables/Silver naira coin.png` | `rise/the-ascent/objects/naira-coin-silver.png` |
| `The Ascent/Deliverables/Keyholder.png` | `rise/the-ascent/objects/keyholder.png` |
| `The Ascent/Deliverables/Vault-Gold.png` | `rise/the-ascent/objects/vault-gold.png` |
| `The Ascent/Deliverables/Vault-Silver.png` | `rise/the-ascent/objects/vault-silver.png` |
| `The Ascent/ID/ID-01.png` | `rise/the-ascent/objects/rosette-blue.png` |
| `The Ascent/ID/ID-02.png` | `rise/the-ascent/objects/rosette-teal.png` |
| `The Ascent/ID/ID-03.png` | `rise/the-ascent/objects/rosette-orange.png` |
| `The Ascent/ID/ID-04.png` | `rise/the-ascent/objects/rosette-purple.png` |
| `The Ascent/Deliverables/Glass Discs/1.png` | `rise/the-ascent/glass-discs/glass-discs-1.png` |
| `The Ascent/Deliverables/Glass Discs/2.png` | `rise/the-ascent/glass-discs/glass-discs-2.png` |
| `The Ascent/Deliverables/Glass Discs/3.png` | `rise/the-ascent/glass-discs/glass-discs-3.png` |
| `The Ascent/Deliverables/Glass Discs/3a.png` | `rise/the-ascent/glass-discs/glass-discs-3-alt.png` |
| `The Ascent/Deliverables/Glass Discs/4.png` | `rise/the-ascent/glass-discs/glass-discs-4.png` |
| `The Ascent/Deliverables/Glass Discs/5.png` | `rise/the-ascent/glass-discs/glass-discs-5.png` |
| `The Ascent/Deliverables/Glass Discs/5a.png` | `rise/the-ascent/glass-discs/glass-discs-5-alt.png` |
| `The Ascent/a.png` | `rise/the-ascent/glass-discs/glass-discs-clear.png` |
| `The Ascent/b.png` | `rise/the-ascent/glass-discs/glass-discs-clear-2.png` |
| `The Ascent/aaa.png` | `rise/the-ascent/glass-discs/glass-disc-spiral.png` |
| `The Ascent/Discs/2a.png` | `rise/the-ascent/glass-discs/glass-disc-arcs.png` |
| `The Ascent/Renders/1.png` | `rise/the-ascent/scenes/stage-rays.png` |
| `The Ascent/Renders/1a.png` | `rise/the-ascent/scenes/stage-rays-lit.png` |
| `The Ascent/Renders/2.png` | `rise/the-ascent/scenes/glass-slabs.png` |
| `The Ascent/Renders/3.png` | `rise/the-ascent/scenes/glass-circles.png` |
| `The Ascent/Renders/3(Text).png` | `rise/the-ascent/scenes/glass-circles-titled.png` |
| `The Ascent/Renders/3a.png` | `rise/the-ascent/scenes/glass-ribbon-light.png` |
| `The Ascent/Deliverables/Background.png` | `rise/the-ascent/scenes/poster-rise-presents.png` |
| `The Ascent/4.png` | `rise/the-ascent/scenes/poster-date.png` |
| `The Ascent/Assets2/5.png` | `rise/the-ascent/scenes/poster-rise-teal.png` |
| `The Ascent/Welcome banner.png` | `rise/the-ascent/banners/welcome-banner.png` |
| `The Ascent/Stage banner.png` | `rise/the-ascent/banners/stage-banner.png` |
| `The Ascent/Stage banner-1.png` | `rise/the-ascent/banners/stage-banner-titled.png` |
| `The Ascent/Stage ban2ner.png` | `rise/the-ascent/banners/stage-banner-type-4k.png` |
| `The Ascent/Banner Backgrounds.png` | `rise/the-ascent/banners/banner-background-4k.png` |
| `The Ascent/B1.png` | `rise/the-ascent/banners/glimpse-banner-type.png` |
| `The Ascent/Catch a glimpse into what's next for rise..svg` | `rise/the-ascent/type-and-marks/glimpse-headline.svg` |
| `The Ascent/rise presents.svg` | `rise/the-ascent/type-and-marks/rise-presents.svg` |
| `The Ascent/Assets2/Frame 1410099354.png` | `rise/the-ascent/type-and-marks/the-ascent-date-lockup.png` |
| `The Ascent/Layer_1.png` | `rise/the-ascent/type-and-marks/keyholder-outline.png` |
| `The Ascent/Assets2/Layer_1.svg` | `rise/the-ascent/type-and-marks/358-badge.svg` |
| `The Ascent/Group.svg` | `rise/the-ascent/type-and-marks/358-badge-3d.svg` |
| `The Ascent/Vector.svg` | `rise/the-ascent/type-and-marks/globe-outline.svg` |
| `Pitch Deck Assets/Account Management.png` | `rise/pitch-deck/orange/account-management.png` |
| `Pitch Deck Assets/API.png` | `rise/pitch-deck/orange/api.png` |
| `Pitch Deck Assets/Foreign Exchange.png` | `rise/pitch-deck/orange/foreign-exchange.png` |
| `Pitch Deck Assets/Loans.png` | `rise/pitch-deck/orange/loans.png` |
| `Pitch Deck Assets/Regulatory.png` | `rise/pitch-deck/orange/regulatory.png` |
| `Pitch Deck Assets/Treasury.png` | `rise/pitch-deck/orange/treasury.png` |
| `Pitch Deck Assets/investments.png` | `rise/pitch-deck/orange/investments.png` |
| `Pitch Deck Assets/Vault.png` | `rise/pitch-deck/orange/vault.png` |
| `Pitch Deck Assets/Teal/Account Management.png` | `rise/pitch-deck/teal/account-management.png` |
| `Pitch Deck Assets/Teal/API.png` | `rise/pitch-deck/teal/api.png` |
| `Pitch Deck Assets/Teal/Foreign Exchange.png` | `rise/pitch-deck/teal/foreign-exchange.png` |
| `Pitch Deck Assets/Teal/Loans.png` | `rise/pitch-deck/teal/loans.png` |
| `Pitch Deck Assets/Teal/Regulatory.png` | `rise/pitch-deck/teal/regulatory.png` |
| `Pitch Deck Assets/Teal/Treasury.png` | `rise/pitch-deck/teal/treasury.png` |
| `Pitch Deck Assets/Teal/Investments.png` | `rise/pitch-deck/teal/investments.png` |
| `Pitch Deck Assets/Desktop.png` | `rise/pitch-deck/desktop.png` |
| `Backoffice/Add Customer.png` | `rise/backoffice/add-customer.png` |
| `Backoffice/Hisa-Add.png` | `rise/backoffice/add-customer-hisa.png` |
| `Backoffice/Alert(orange).png` | `rise/backoffice/alert-orange.png` |
| `Backoffice/Alert(red).png` | `rise/backoffice/alert-red.png` |
| `Backoffice/Alert(yellow).png` | `rise/backoffice/alert-yellow.png` |
| `Backoffice/Alert-yellow.png` | `rise/backoffice/alert-yellow-circle.png` |
| `Backoffice/Backoffice icon-Rise.png` | `rise/backoffice/backoffice-logo.png` |
| `Backoffice/Backoffice icon-Rise-A.png` | `rise/backoffice/backoffice-logo-alt.png` |
| `Backoffice/Backoffice icon-Rise-Negative.png` | `rise/backoffice/backoffice-logo-negative.png` |
| `Backoffice/Backoffice icon-Hisa.png` | `rise/backoffice/backoffice-logo-hisa.png` |
| `Backoffice/Backoffice icon-maybe.png` | `rise/backoffice/bank-draft.png` |
| `Backoffice/Delete.png` | `rise/backoffice/delete.png` |
| `Backoffice/Interest-1.png` | `rise/backoffice/interest.png` |
| `Backoffice/Interest maybe.png` | `rise/backoffice/interest-draft.png` |
| `Backoffice/Reactivate.png` | `rise/backoffice/reactivate.png` |
| `Backoffice/Reject.png` | `rise/backoffice/reject.png` |
| `Backoffice/Search.png` | `rise/backoffice/search.png` |
| `Backoffice/Success(Green).png` | `rise/backoffice/success-green.png` |
| `Backoffice/Success(Teal).png` | `rise/backoffice/success-teal.png` |
| `Backoffice/Upload.png` | `rise/backoffice/upload.png` |
| `Backoffice/Hisa-Upload.png` | `rise/backoffice/upload-hisa.png` |
| `Backoffice/Weight.png` | `rise/backoffice/weight.png` |
| `Hisa/Hisa 3.0/Social Media/About.png` | `hisa/social-media/about.png` |
| `Hisa/Hisa 3.0/Social Media/IPO.png` | `hisa/social-media/ipo.png` |
| `Hisa/Hisa 3.0/Social Media/Search-A.png` | `hisa/social-media/search-hisa.png` |
| `Hisa/Hisa 3.0/Social Media/Search-B.png` | `hisa/social-media/search.png` |
| `Hisa/Hisa 3.0/Social Media/Stocks.png` | `hisa/social-media/stocks.png` |
| `Hisa/Hisa 3.0/Updated (Feedback)/Headphones.png` | `hisa/icons/lightmode/interface/headphones.png` |
| `Hisa/Hisa 3.0/Updated (Feedback)/DarkMode/Headphones - Dark.png` | `hisa/icons/darkmode/interface/headphones-dark.png` |

## Later renames

- `rise/app-icons/*/cloud-error*.png` → `unable-to-fetch*.png` (back to the
  original "Unable to Fetch" name). Brimble's deploy log flags any line
  containing "error" — these filenames tripped it. `npm run check:assets` now
  rejects such names.

## Renamed files

Rise files kept their names and are omitted.

| was | is now |
| --- | --- |
| `hisa-asset-bank/images/lightmode/@.png` | `hisa/icons/lightmode/interface/at.png` |
| `hisa-asset-bank/images/lightmode/Bank.png` | `hisa/icons/lightmode/sectors/bank.png` |
| `hisa-asset-bank/images/lightmode/Book.png` | `hisa/icons/lightmode/interface/book.png` |
| `hisa-asset-bank/images/lightmode/Briefcase.png` | `hisa/icons/lightmode/interface/briefcase.png` |
| `hisa-asset-bank/images/lightmode/Calendar.png` | `hisa/icons/lightmode/interface/calendar.png` |
| `hisa-asset-bank/images/lightmode/Camera.png` | `hisa/icons/lightmode/interface/camera.png` |
| `hisa-asset-bank/images/lightmode/Celebration.png` | `hisa/icons/lightmode/status/celebration.png` |
| `hisa-asset-bank/images/lightmode/Chart-UP.png` | `hisa/icons/lightmode/finance/chart-up.png` |
| `hisa-asset-bank/images/lightmode/Chemicals.png` | `hisa/icons/lightmode/sectors/chemicals.png` |
| `hisa-asset-bank/images/lightmode/Circular_Alert.png` | `hisa/icons/lightmode/status/circular-alert.png` |
| `hisa-asset-bank/images/lightmode/Circular_Cancel.png` | `hisa/icons/lightmode/status/circular-cancel.png` |
| `hisa-asset-bank/images/lightmode/Circular_Checkmark.png` | `hisa/icons/lightmode/status/circular-checkmark.png` |
| `hisa-asset-bank/images/lightmode/Circular_Energy.png` | `hisa/icons/lightmode/status/circular-energy.png` |
| `hisa-asset-bank/images/lightmode/Clock.png` | `hisa/icons/lightmode/interface/clock.png` |
| `hisa-asset-bank/images/lightmode/Consumer.png` | `hisa/icons/lightmode/sectors/consumer.png` |
| `hisa-asset-bank/images/lightmode/Converter.png` | `hisa/icons/lightmode/finance/converter.png` |
| `hisa-asset-bank/images/lightmode/Dart.png` | `hisa/icons/lightmode/interface/dart.png` |
| `hisa-asset-bank/images/lightmode/DocA.png` | `hisa/icons/lightmode/interface/doc-a.png` |
| `hisa-asset-bank/images/lightmode/Document.png` | `hisa/icons/lightmode/interface/document.png` |
| `hisa-asset-bank/images/lightmode/Download.png` | `hisa/icons/lightmode/interface/download.png` |
| `hisa-asset-bank/images/lightmode/Energy.png` | `hisa/icons/lightmode/sectors/energy.png` |
| `hisa-asset-bank/images/lightmode/Exchange.png` | `hisa/icons/lightmode/finance/exchange.png` |
| `hisa-asset-bank/images/lightmode/FaceID.png` | `hisa/icons/lightmode/security/face-id.png` |
| `hisa-asset-bank/images/lightmode/Fingerprint.png` | `hisa/icons/lightmode/security/fingerprint.png` |
| `hisa-asset-bank/images/lightmode/Flag.png` | `hisa/icons/lightmode/interface/flag.png` |
| `hisa-asset-bank/images/lightmode/Gears.png` | `hisa/icons/lightmode/interface/gears.png` |
| `hisa-asset-bank/images/lightmode/GiftBox.png` | `hisa/icons/lightmode/interface/gift-box.png` |
| `hisa-asset-bank/images/lightmode/HealthCare.png` | `hisa/icons/lightmode/sectors/health-care.png` |
| `hisa-asset-bank/images/lightmode/ID.png` | `hisa/icons/lightmode/security/id.png` |
| `hisa-asset-bank/images/lightmode/Industry.png` | `hisa/icons/lightmode/sectors/industry.png` |
| `hisa-asset-bank/images/lightmode/Lightbulb.png` | `hisa/icons/lightmode/interface/lightbulb.png` |
| `hisa-asset-bank/images/lightmode/Lock.png` | `hisa/icons/lightmode/security/lock.png` |
| `hisa-asset-bank/images/lightmode/Notification.png` | `hisa/icons/lightmode/status/notification.png` |
| `hisa-asset-bank/images/lightmode/Pending.png` | `hisa/icons/lightmode/status/pending.png` |
| `hisa-asset-bank/images/lightmode/PieChart.png` | `hisa/icons/lightmode/finance/pie-chart.png` |
| `hisa-asset-bank/images/lightmode/Plant.png` | `hisa/icons/lightmode/sectors/plant.png` |
| `hisa-asset-bank/images/lightmode/Plug.png` | `hisa/icons/lightmode/sectors/plug.png` |
| `hisa-asset-bank/images/lightmode/Profile-Up.png` | `hisa/icons/lightmode/interface/profile-up.png` |
| `hisa-asset-bank/images/lightmode/ProfileIcon.png` | `hisa/icons/lightmode/interface/profile-icon.png` |
| `hisa-asset-bank/images/lightmode/Puzzle.png` | `hisa/icons/lightmode/interface/puzzle.png` |
| `hisa-asset-bank/images/lightmode/Reactor.png` | `hisa/icons/lightmode/sectors/reactor.png` |
| `hisa-asset-bank/images/lightmode/Real Estate.png` | `hisa/icons/lightmode/sectors/real-estate.png` |
| `hisa-asset-bank/images/lightmode/Search Document.png` | `hisa/icons/lightmode/interface/search-document.png` |
| `hisa-asset-bank/images/lightmode/Search Stock.png` | `hisa/icons/lightmode/finance/search-stock.png` |
| `hisa-asset-bank/images/lightmode/Search.png` | `hisa/icons/lightmode/interface/search.png` |
| `hisa-asset-bank/images/lightmode/Shield.png` | `hisa/icons/lightmode/security/shield.png` |
| `hisa-asset-bank/images/lightmode/Shopping.png` | `hisa/icons/lightmode/interface/shopping.png` |
| `hisa-asset-bank/images/lightmode/Spinner.png` | `hisa/icons/lightmode/status/spinner.png` |
| `hisa-asset-bank/images/lightmode/Stack.png` | `hisa/icons/lightmode/interface/stack.png` |
| `hisa-asset-bank/images/lightmode/Stock Chart.png` | `hisa/icons/lightmode/finance/stock-chart.png` |
| `hisa-asset-bank/images/lightmode/Stocks.png` | `hisa/icons/lightmode/finance/stocks.png` |
| `hisa-asset-bank/images/lightmode/Technology.png` | `hisa/icons/lightmode/sectors/technology.png` |
| `hisa-asset-bank/images/lightmode/Transportation.png` | `hisa/icons/lightmode/sectors/transportation.png` |
| `hisa-asset-bank/images/lightmode/Vault.png` | `hisa/icons/lightmode/finance/vault.png` |
| `hisa-asset-bank/images/lightmode/Verification.png` | `hisa/icons/lightmode/security/verification.png` |
| `hisa-asset-bank/images/lightmode/Wallet.png` | `hisa/icons/lightmode/finance/wallet.png` |
| `hisa-asset-bank/images/lightmode/Wrench.png` | `hisa/icons/lightmode/interface/wrench.png` |
| `hisa-asset-bank/images/darkmode/@_dark.png` | `hisa/icons/darkmode/interface/at-dark.png` |
| `hisa-asset-bank/images/darkmode/Bank_dark.png` | `hisa/icons/darkmode/sectors/bank-dark.png` |
| `hisa-asset-bank/images/darkmode/Book.png` | `hisa/icons/darkmode/interface/book-dark.png` |
| `hisa-asset-bank/images/darkmode/Briefcase.png` | `hisa/icons/darkmode/interface/briefcase-dark.png` |
| `hisa-asset-bank/images/darkmode/Calendar_dark.png` | `hisa/icons/darkmode/interface/calendar-dark.png` |
| `hisa-asset-bank/images/darkmode/Camera_dark.png` | `hisa/icons/darkmode/interface/camera-dark.png` |
| `hisa-asset-bank/images/darkmode/Celebration_dark.png` | `hisa/icons/darkmode/status/celebration-dark.png` |
| `hisa-asset-bank/images/darkmode/Chart-UP_dark.png` | `hisa/icons/darkmode/finance/chart-up-dark.png` |
| `hisa-asset-bank/images/darkmode/Chemicals_dark.png` | `hisa/icons/darkmode/sectors/chemicals-dark.png` |
| `hisa-asset-bank/images/darkmode/Circular_Alert_dark.png` | `hisa/icons/darkmode/status/circular-alert-dark.png` |
| `hisa-asset-bank/images/darkmode/Circular_Cancel_dark.png` | `hisa/icons/darkmode/status/circular-cancel-dark.png` |
| `hisa-asset-bank/images/darkmode/Circular_Checkmark_dark.png` | `hisa/icons/darkmode/status/circular-checkmark-dark.png` |
| `hisa-asset-bank/images/darkmode/Circular_Energy_dark.png` | `hisa/icons/darkmode/status/circular-energy-dark.png` |
| `hisa-asset-bank/images/darkmode/Clock_dark.png` | `hisa/icons/darkmode/interface/clock-dark.png` |
| `hisa-asset-bank/images/darkmode/Consumer_dark.png` | `hisa/icons/darkmode/sectors/consumer-dark.png` |
| `hisa-asset-bank/images/darkmode/Converter.png` | `hisa/icons/darkmode/finance/converter-dark.png` |
| `hisa-asset-bank/images/darkmode/Dart_dark.png` | `hisa/icons/darkmode/interface/dart-dark.png` |
| `hisa-asset-bank/images/darkmode/DocA_dark.png` | `hisa/icons/darkmode/interface/doc-a-dark.png` |
| `hisa-asset-bank/images/darkmode/Document.png` | `hisa/icons/darkmode/interface/document-dark.png` |
| `hisa-asset-bank/images/darkmode/Download_dark.png` | `hisa/icons/darkmode/interface/download-dark.png` |
| `hisa-asset-bank/images/darkmode/Energy_dark.png` | `hisa/icons/darkmode/sectors/energy-dark.png` |
| `hisa-asset-bank/images/darkmode/Exchange_dark.png` | `hisa/icons/darkmode/finance/exchange-dark.png` |
| `hisa-asset-bank/images/darkmode/FaceID_dark.png` | `hisa/icons/darkmode/security/face-id-dark.png` |
| `hisa-asset-bank/images/darkmode/Fingerprint_dark.png` | `hisa/icons/darkmode/security/fingerprint-dark.png` |
| `hisa-asset-bank/images/darkmode/Flag_dark.png` | `hisa/icons/darkmode/interface/flag-dark.png` |
| `hisa-asset-bank/images/darkmode/Gears_dark.png` | `hisa/icons/darkmode/interface/gears-dark.png` |
| `hisa-asset-bank/images/darkmode/Giftbox-Dark.png` | `hisa/icons/darkmode/interface/gift-box-dark.png` |
| `hisa-asset-bank/images/darkmode/HealthCare_dark.png` | `hisa/icons/darkmode/sectors/health-care-dark.png` |
| `hisa-asset-bank/images/darkmode/ID.png` | `hisa/icons/darkmode/security/id-dark.png` |
| `hisa-asset-bank/images/darkmode/Industry_dark.png` | `hisa/icons/darkmode/sectors/industry-dark.png` |
| `hisa-asset-bank/images/darkmode/Lightbulb_dark.png` | `hisa/icons/darkmode/interface/lightbulb-dark.png` |
| `hisa-asset-bank/images/darkmode/Lock_dark.png` | `hisa/icons/darkmode/security/lock-dark.png` |
| `hisa-asset-bank/images/darkmode/Notification_dark.png` | `hisa/icons/darkmode/status/notification-dark.png` |
| `hisa-asset-bank/images/darkmode/Pending_dark.png` | `hisa/icons/darkmode/status/pending-dark.png` |
| `hisa-asset-bank/images/darkmode/PieChart_dark.png` | `hisa/icons/darkmode/finance/pie-chart-dark.png` |
| `hisa-asset-bank/images/darkmode/Plant-Dark.png` | `hisa/icons/darkmode/sectors/plant-dark.png` |
| `hisa-asset-bank/images/darkmode/Plug_dark.png` | `hisa/icons/darkmode/sectors/plug-dark.png` |
| `hisa-asset-bank/images/darkmode/Profile-Up.png` | `hisa/icons/darkmode/interface/profile-up-dark.png` |
| `hisa-asset-bank/images/darkmode/ProfileIcon_dark.png` | `hisa/icons/darkmode/interface/profile-icon-dark.png` |
| `hisa-asset-bank/images/darkmode/Puzzle_dark.png` | `hisa/icons/darkmode/interface/puzzle-dark.png` |
| `hisa-asset-bank/images/darkmode/Reactor_dark.png` | `hisa/icons/darkmode/sectors/reactor-dark.png` |
| `hisa-asset-bank/images/darkmode/Real Estate-Dark.png` | `hisa/icons/darkmode/sectors/real-estate-dark.png` |
| `hisa-asset-bank/images/darkmode/Search Document.png` | `hisa/icons/darkmode/interface/search-document-dark.png` |
| `hisa-asset-bank/images/darkmode/Search Stock.png` | `hisa/icons/darkmode/finance/search-stock-dark.png` |
| `hisa-asset-bank/images/darkmode/Search_dark.png` | `hisa/icons/darkmode/interface/search-dark.png` |
| `hisa-asset-bank/images/darkmode/Shield_dark.png` | `hisa/icons/darkmode/security/shield-dark.png` |
| `hisa-asset-bank/images/darkmode/Shopping.png` | `hisa/icons/darkmode/interface/shopping-dark.png` |
| `hisa-asset-bank/images/darkmode/Spinner-Dark.png` | `hisa/icons/darkmode/status/spinner-dark.png` |
| `hisa-asset-bank/images/darkmode/Stack_dark.png` | `hisa/icons/darkmode/interface/stack-dark.png` |
| `hisa-asset-bank/images/darkmode/Stock Chart.png` | `hisa/icons/darkmode/finance/stock-chart-dark.png` |
| `hisa-asset-bank/images/darkmode/Stocks_dark.png` | `hisa/icons/darkmode/finance/stocks-dark.png` |
| `hisa-asset-bank/images/darkmode/Technology_dark.png` | `hisa/icons/darkmode/sectors/technology-dark.png` |
| `hisa-asset-bank/images/darkmode/Transportation_dark.png` | `hisa/icons/darkmode/sectors/transportation-dark.png` |
| `hisa-asset-bank/images/darkmode/Vault-Dark.png` | `hisa/icons/darkmode/finance/vault-dark.png` |
| `hisa-asset-bank/images/darkmode/Verification_dark.png` | `hisa/icons/darkmode/security/verification-dark.png` |
| `hisa-asset-bank/images/darkmode/Wallet_dark.png` | `hisa/icons/darkmode/finance/wallet-dark.png` |
| `hisa-asset-bank/images/darkmode/Wrench_dark.png` | `hisa/icons/darkmode/interface/wrench-dark.png` |
| `hisa-asset-bank/images/illustrations/asset-stacks/Amazon-Stack.png` | `hisa/illustrations/asset-stacks/amazon-stack.png` |
| `hisa-asset-bank/images/illustrations/asset-stacks/Apple-Stack.png` | `hisa/illustrations/asset-stacks/apple-stack.png` |
| `hisa-asset-bank/images/illustrations/asset-stacks/Meta-Stack.png` | `hisa/illustrations/asset-stacks/meta-stack.png` |
| `hisa-asset-bank/images/illustrations/asset-stacks/Microsoft-Stack.png` | `hisa/illustrations/asset-stacks/microsoft-stack.png` |
| `hisa-asset-bank/images/illustrations/asset-stacks/Stack-floor.png` | `hisa/illustrations/asset-stacks/stack-floor.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/ac.png` | `hisa/illustrations/brand-coins/ac-cube.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/Accenture.png` | `hisa/illustrations/brand-coins/accenture.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/C (2).png` | `hisa/illustrations/brand-coins/c-mark.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/Dangote Refinery.png` | `hisa/illustrations/brand-coins/dangote-refinery.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/hp.png` | `hisa/illustrations/brand-coins/hp.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/Mthn.png` | `hisa/illustrations/brand-coins/marathon.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/Paypal.png` | `hisa/illustrations/brand-coins/paypal.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/Phillips.png` | `hisa/illustrations/brand-coins/phillips-66.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/Solana and Hisa.png` | `hisa/illustrations/brand-coins/solana-and-hisa.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/up.png` | `hisa/illustrations/brand-coins/up-triangle.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/W.png` | `hisa/illustrations/brand-coins/workday.png` |
| `hisa-asset-bank/images/illustrations/brand-coins/Wtw.png` | `hisa/illustrations/brand-coins/wtw.png` |
| `hisa-asset-bank/images/illustrations/decorative-accents/Ribbon-Dark Purple.png` | `hisa/illustrations/decorative-accents/ribbon-dark-purple.png` |
| `hisa-asset-bank/images/illustrations/decorative-accents/Ribbon-Gold.png` | `hisa/illustrations/decorative-accents/ribbon-gold.png` |
| `hisa-asset-bank/images/illustrations/decorative-accents/Ribbon-Purple.png` | `hisa/illustrations/decorative-accents/ribbon-purple.png` |
| `hisa-asset-bank/images/illustrations/financial-products/Charta.png` | `hisa/illustrations/financial-products/chart-stacks.png` |
| `hisa-asset-bank/images/illustrations/financial-products/Piechart.png` | `hisa/illustrations/financial-products/piechart.png` |
| `hisa-asset-bank/images/illustrations/financial-products/Stairs.png` | `hisa/illustrations/financial-products/stairs.png` |
| `hisa-asset-bank/images/illustrations/lifestyle-campaigns/Headphones.png` | `hisa/illustrations/lifestyle-campaigns/headphones.png` |
| `hisa-asset-bank/images/illustrations/lifestyle-campaigns/Hiring.png` | `hisa/illustrations/lifestyle-campaigns/hiring.png` |
| `hisa-asset-bank/images/illustrations/market-narratives/Green.png` | `hisa/illustrations/market-narratives/green.png` |
| `hisa-asset-bank/images/illustrations/market-narratives/Red.png` | `hisa/illustrations/market-narratives/red.png` |
| `hisa-asset-bank/images/illustrations/market-narratives/Stocks Illustrations.png` | `hisa/illustrations/market-narratives/stocks-illustrations.png` |
| `hisa-asset-bank/images/illustrations/rewards-savings/Bag.png` | `hisa/illustrations/rewards-savings/bag.png` |
| `hisa-asset-bank/images/illustrations/rewards-savings/Giftbox.png` | `hisa/illustrations/rewards-savings/giftbox.png` |
| `hisa-asset-bank/images/illustrations/rewards-savings/Trophy Setup.png` | `hisa/illustrations/rewards-savings/trophy-setup.png` |
| `hisa-asset-bank/images/illustrations/rewards-savings/Umbrella Savings.png` | `hisa/illustrations/rewards-savings/umbrella-savings.png` |
| `hisa-asset-bank/images/illustrations/rewards-savings/Umbrella.png` | `hisa/illustrations/rewards-savings/umbrella.png` |
| `hisa-asset-bank/images/other-assets/Card-D.png` | `hisa/other-assets/coins-and-crypto/blank-card-dark.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/AfriGO.png` | `hisa/other-assets/card-tokens/afri-go.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/AMEX.png` | `hisa/other-assets/card-tokens/amex.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/Diners.png` | `hisa/other-assets/card-tokens/diners.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/Discover.png` | `hisa/other-assets/card-tokens/discover.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/JCB.png` | `hisa/other-assets/card-tokens/jcb.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/Maestro.png` | `hisa/other-assets/card-tokens/maestro.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/Mastercard.png` | `hisa/other-assets/card-tokens/mastercard.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/UnionPay.png` | `hisa/other-assets/card-tokens/union-pay.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/Verve.png` | `hisa/other-assets/card-tokens/verve.png` |
| `hisa-asset-bank/images/other-assets/Circular Card-Tokens/Visa.png` | `hisa/other-assets/card-tokens/visa.png` |
| `hisa-asset-bank/images/other-assets/Coin-Gold-Angled.png` | `hisa/other-assets/coins-and-crypto/coin-gold-angled.png` |
| `hisa-asset-bank/images/other-assets/Coin-Wave.png` | `hisa/other-assets/coins-and-crypto/coin-wave.png` |
| `hisa-asset-bank/images/other-assets/Crypto.png` | `hisa/other-assets/coins-and-crypto/crypto.png` |
| `hisa-asset-bank/images/other-assets/Eth.png` | `hisa/other-assets/coins-and-crypto/eth.png` |
| `hisa-asset-bank/images/other-assets/FullCards/AfriGO.png` | `hisa/other-assets/full-cards/afri-go.png` |
| `hisa-asset-bank/images/other-assets/FullCards/AMEX.png` | `hisa/other-assets/full-cards/amex.png` |
| `hisa-asset-bank/images/other-assets/FullCards/Diners.png` | `hisa/other-assets/full-cards/diners.png` |
| `hisa-asset-bank/images/other-assets/FullCards/Discover.png` | `hisa/other-assets/full-cards/discover.png` |
| `hisa-asset-bank/images/other-assets/FullCards/JCB.png` | `hisa/other-assets/full-cards/jcb.png` |
| `hisa-asset-bank/images/other-assets/FullCards/Mastercard-Maestro.png` | `hisa/other-assets/full-cards/mastercard-maestro.png` |
| `hisa-asset-bank/images/other-assets/FullCards/UnionPay.png` | `hisa/other-assets/full-cards/union-pay.png` |
| `hisa-asset-bank/images/other-assets/FullCards/Verve.png` | `hisa/other-assets/full-cards/verve.png` |
| `hisa-asset-bank/images/other-assets/FullCards/Visa.png` | `hisa/other-assets/full-cards/visa.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Dark/AfriGO.png` | `hisa/other-assets/mini-cards-dark/afri-go.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Dark/Diners.png` | `hisa/other-assets/mini-cards-dark/diners.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Dark/Discover.png` | `hisa/other-assets/mini-cards-dark/discover.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Dark/JCB.png` | `hisa/other-assets/mini-cards-dark/jcb.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Dark/Verve.png` | `hisa/other-assets/mini-cards-dark/verve.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Dark/Visa.png` | `hisa/other-assets/mini-cards-dark/visa.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/AfriGO.png` | `hisa/other-assets/mini-cards-light/afri-go.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/AMEX.png` | `hisa/other-assets/mini-cards-light/amex.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/Diners.png` | `hisa/other-assets/mini-cards-light/diners.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/Discover.png` | `hisa/other-assets/mini-cards-light/discover.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/JCB.png` | `hisa/other-assets/mini-cards-light/jcb.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/Maestro.png` | `hisa/other-assets/mini-cards-light/maestro.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/Mastercard.png` | `hisa/other-assets/mini-cards-light/mastercard.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/UnionPay.png` | `hisa/other-assets/mini-cards-light/union-pay.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/Verve.png` | `hisa/other-assets/mini-cards-light/verve.png` |
| `hisa-asset-bank/images/other-assets/Mini Cards-Light/Visa.png` | `hisa/other-assets/mini-cards-light/visa.png` |
| `hisa-asset-bank/images/other-assets/Stacked-Coin.png` | `hisa/other-assets/coins-and-crypto/stacked-coin.png` |
| `AssetBase/3D Rework/v4/Add friends.png` | `assetbase/icons/add-friends.png` |
| `AssetBase/3D Rework/v4/Alert.png` | `assetbase/icons/alert.png` |
| `AssetBase/3D Rework/v4/bb.png` | `assetbase/icons/bank.png` |
| `AssetBase/3D Rework/v4/Card.png` | `assetbase/icons/card.png` |
| `AssetBase/3D Rework/v4/Celebration-02.png` | `assetbase/icons/celebration-ribbon.png` |
| `AssetBase/3D Rework/v4/Celebration.png` | `assetbase/icons/celebration-popper.png` |
| `AssetBase/3D Rework/v4/Checkmark.png` | `assetbase/icons/checkmark.png` |
| `AssetBase/3D Rework/v4/clock.png` | `assetbase/icons/clock.png` |
| `AssetBase/3D Rework/v4/Dollar.png` | `assetbase/icons/dollar.png` |
| `AssetBase/3D Rework/v4/FaceID.png` | `assetbase/icons/face-id.png` |
| `AssetBase/3D Rework/v4/Fund with rise.png` | `assetbase/icons/fund-with-rise.png` |
| `AssetBase/3D Rework/v4/heart.png` | `assetbase/icons/heart.png` |
| `AssetBase/3D Rework/v4/Hourglass.png` | `assetbase/icons/hourglass.png` |
| `AssetBase/3D Rework/v4/ID.png` | `assetbase/icons/id-card.png` |
| `AssetBase/3D Rework/v4/KYC.png` | `assetbase/icons/kyc.png` |
| `AssetBase/3D Rework/v4/Liquidity.png` | `assetbase/icons/liquidity.png` |
| `AssetBase/3D Rework/v4/Mail.png` | `assetbase/icons/mail.png` |
| `AssetBase/3D Rework/v4/naira-2.png` | `assetbase/icons/naira-alt.png` |
| `AssetBase/3D Rework/v4/naira.png` | `assetbase/icons/naira.png` |
| `AssetBase/3D Rework/v4/Notification.png` | `assetbase/icons/notification.png` |
| `AssetBase/3D Rework/v4/Phone.png` | `assetbase/icons/phone.png` |
| `AssetBase/3D Rework/v4/profile.png` | `assetbase/icons/profile.png` |
| `AssetBase/3D Rework/v4/Receipt-Empty.png` | `assetbase/icons/receipt-empty.png` |
| `AssetBase/3D Rework/v4/Receipt.png` | `assetbase/icons/receipt.png` |
| `AssetBase/3D Rework/v4/search.png` | `assetbase/icons/search.png` |
| `AssetBase/3D Rework/v4/T&C-2.png` | `assetbase/icons/terms-search.png` |
| `AssetBase/3D Rework/v4/T&C.png` | `assetbase/icons/terms.png` |
| `AssetBase/3D Rework/v4/Vault.png` | `assetbase/icons/vault.png` |
| `AssetBase/3D Rework/v4/Verification.png` | `assetbase/icons/verification.png` |
| `AssetBase/3D Rework/v4/wallet.png` | `assetbase/icons/wallet.png` |
| `AssetBase/Assetbase Illustrations/Add friends.png` | `assetbase/illustrations/add-friends.png` |
| `AssetBase/Assetbase Illustrations/Liquidity.png` | `assetbase/illustrations/liquidity.png` |
| `AssetBase/Assetbase Illustrations/Mail Verification OTP.png` | `assetbase/illustrations/mail-verification-otp.png` |
| `AssetBase/Assetbase Illustrations/Splash-01.png` | `assetbase/illustrations/splash-01.png` |
| `AssetBase/Assetbase Illustrations/Splash-02.png` | `assetbase/illustrations/splash-02.png` |
| `AssetBase/Assetbase Illustrations/Verification Successful 2.png` | `assetbase/illustrations/verification-successful-2.png` |
| `AssetBase/Assetbase Illustrations/Verification Successful.png` | `assetbase/illustrations/verification-successful.png` |
| `AssetBase/Assetbase Illustrations/Verify Identity-2.png` | `assetbase/illustrations/verify-identity-2.png` |
| `AssetBase/Assetbase Illustrations/Verify Identity-3.png` | `assetbase/illustrations/verify-identity-3.png` |
| `AssetBase/Assetbase Illustrations/Verify Identity.png` | `assetbase/illustrations/verify-identity.png` |
| `AssetBase/Assetbase Illustrations/Watchlist Cover.png` | `assetbase/illustrations/watchlist-cover.png` |
| `AssetBase/Assetbase Illustrations/Welcome to Assetbase.png` | `assetbase/illustrations/welcome-to-assetbase.png` |
