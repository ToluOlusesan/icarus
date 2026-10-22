import type { FrameId, FrameKind } from '../types';

export interface FrameDef {
  id: FrameId;
  name: string;
  /** `device` renders in the phone shell, `ruler` bare, `canvas` as a 1:1 design board. */
  kind: FrameKind;
  /** Group heading in the frame picker. */
  group: 'Product' | 'Graphic design';
}

/**
 * Two jobs, two kinds of frame.
 *
 * *Product* frames are generic and app-agnostic — neutral chrome so the asset
 * carries all the colour. *Graphic design* frames are social boards in the
 * current product's brand: its colours, its wordmark, a bold headline at real
 * post length, and the asset as hero art at the 1:1 the feed uses.
 */
export const FRAMES: FrameDef[] = [
  { id: 'spotlight', name: 'Spotlight', kind: 'device', group: 'Product' },
  { id: 'info', name: 'Info page', kind: 'device', group: 'Product' },
  { id: 'notification', name: 'Notification', kind: 'device', group: 'Product' },
  { id: 'achievement', name: 'Achievement', kind: 'device', group: 'Product' },
  { id: 'sizes', name: 'Icon sizes', kind: 'ruler', group: 'Product' },
  { id: 'announcement', name: 'Announcement', kind: 'canvas', group: 'Graphic design' },
  { id: 'celebration', name: 'Celebration', kind: 'canvas', group: 'Graphic design' },
  { id: 'statement', name: 'Statement', kind: 'canvas', group: 'Graphic design' },
];

export const frameDef = (id: FrameId): FrameDef => FRAMES.find((f) => f.id === id) ?? FRAMES[0];

/** Frame picker order, grouped — preserves FRAMES order inside each group. */
export const FRAME_GROUPS = (['Product', 'Graphic design'] as const).map((group) => ({
  group,
  frames: FRAMES.filter((f) => f.group === group),
}));
