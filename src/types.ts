export type Mode = 'light' | 'dark';

/** The three products Icarus serves. Each owns one folder under images/. */
export type ProductId = 'rise' | 'hisa' | 'assetbase';

/** One file on disk. */
export interface Variant {
  /** Original filename — what a download saves as. */
  file: string;
  /** Path inside the product folder, e.g. `icons/lightmode/finance/wallet.png` — the zip layout. */
  path: string;
  /** Uppercase extension badge, e.g. "PNG". */
  ext: string;
  /** Full-resolution URL — downloads, copy, the zip and the design boards. */
  url: string;
  /** Low-res WebP for on-screen display; falls back to url. */
  thumb: string;
}

/**
 * One logical asset.
 *
 * In a *paired* collection it spans both themes — either variant can be absent,
 * and that missing counterpart is exactly what the library flags. In a single
 * collection the one file lives in `light`; `dark` is always absent and that is
 * *not* a defect.
 */
export interface Asset {
  /** `<product>/<collection>/<group?>/<stem>` — stable, unique, used by flags and links. */
  id: string;
  product: ProductId;
  collection: string;
  /** Sub-folder inside the collection, if any — drives the group filter chips. */
  group?: string;
  /** Display name, prettified from the filename. */
  name: string;
  light?: Variant;
  dark?: Variant;
}

/**
 * Preview contexts. `device` frames render inside the phone shell (the product
 * side); `ruler` is the bare true-size strip; `canvas` frames are 1:1 social
 * boards in each product's brand (the graphic design side).
 */
export type FrameId =
  | 'spotlight'
  | 'info'
  | 'notification'
  | 'achievement'
  | 'sizes'
  | 'announcement'
  | 'celebration'
  | 'statement';

export type FrameKind = 'device' | 'ruler' | 'canvas';

/**
 * Hero-art placement, in board space. `x`/`y` are board pixels from the art
 * well's natural centre, `rot` is degrees, `scale` is a multiplier of the
 * frame's natural slot. Device frames honour scale + rotation too, so a nudge
 * survives a hop between Spotlight and a board.
 */
export interface ArtTransform {
  x: number;
  y: number;
  rot: number;
  scale: number;
}

export const IDENTITY_TRANSFORM: ArtTransform = { x: 0, y: 0, rot: 0, scale: 1 };
