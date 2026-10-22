import type { ReactNode } from 'react';
import type { ProductId } from '../../types';
import { productDef } from '../../lib/products';
import { Wordmark } from '../ProductTile';

/**
 * Graphic-design boards — the layouts social/marketing work actually ships in,
 * at the 1:1 the feed uses, dressed in the current product's brand. Layout is
 * shared; colours live in styles.css under `.board--<product>`, and the copy
 * lives in products.ts.
 *
 * The copy is written to real-post length rather than lorem: placeholder text
 * makes a template look fine at any measure, which is exactly what hides the
 * problem you are previewing for — whether *this* asset survives a headline
 * that actually wraps to three lines.
 */

export interface BoardProps {
  product: ProductId;
  /** The hero art, already wrapped in its transform gizmo by the stage. */
  art: ReactNode;
}

/* =========================================================
   1. ANNOUNCEMENT — event / X Space card, art anchored bottom
   ========================================================= */
export function AnnouncementBoard({ product, art }: BoardProps) {
  const c = productDef(product).boards.announcement;
  return (
    <div className={`board board--announcement board--${product}`}>
      <span className="board__blob board__blob--a" />
      <span className="board__blob board__blob--b" />
      <div className="board__head">
        <h2 className="board__title">{c.title}</h2>
        <div className="board__meta">
          <span>{c.date}</span>
          <span className="board__pipe">|</span>
          <span>{c.time}</span>
        </div>
        <div className="board__link">
          <strong>{c.label}:</strong> <span className="board__url">{c.url}</span>
        </div>
      </div>
      <div className="board__art board__art--bottom">{art}</div>
    </div>
  );
}

/* =========================================================
   2. CELEBRATION — deep brand board, confetti, wordmark
   ========================================================= */

/**
 * Fixed confetti layout — deterministic so the board doesn't reshuffle on
 * every render. All tops sit below 34% so nothing ever lands on the headline;
 * the flecks frame the art rather than competing with the copy.
 */
const CONFETTI = [
  [6, 44, -18], [13, 66, 24], [4, 78, 52], [21, 88, -35], [9, 36, 68],
  [17, 57, 15], [88, 40, 40], [93, 58, -22], [80, 74, 8], [96, 86, 62],
  [72, 90, -48], [84, 35, 30], [30, 95, 18], [46, 91, -28], [62, 96, 44],
  [38, 38, -12], [55, 34, 36], [68, 47, 58], [26, 52, -40], [76, 62, 26],
] as const;

export function CelebrationBoard({ product, art }: BoardProps) {
  const c = productDef(product).boards.celebration;
  return (
    <div className={`board board--celebration board--${product}`}>
      <span className="board__blob board__blob--a" />
      <span className="board__blob board__blob--b" />
      <div className="board__head">
        <h2 className="board__title">{c.title}</h2>
        <div className="board__kicker">{c.kicker}</div>
      </div>
      <div className="board__art board__art--fill">{art}</div>
      <div className="board__confetti" aria-hidden="true">
        {CONFETTI.map(([left, top, rot], i) => (
          <span key={i} style={{ left: `${left}%`, top: `${top}%`, transform: `rotate(${rot}deg)` }} />
        ))}
      </div>
      <div className="board__mark">
        <Wordmark product={product} height={14} />
      </div>
    </div>
  );
}

/* =========================================================
   3. STATEMENT — pale board, wordmark set inline in the headline
   ========================================================= */
export function StatementBoard({ product, art }: BoardProps) {
  const c = productDef(product).boards.statement;
  return (
    <div className={`board board--statement board--${product}`}>
      <div className="board__head">
        <h2 className="board__title">
          {c.before}{' '}
          <Wordmark product={product} height={24} className="board__inline-mark" /> {c.after}
        </h2>
        <div className="board__kicker">{c.kicker}</div>
      </div>
      <div className="board__art board__art--bottom">{art}</div>
    </div>
  );
}

export const CANVAS_FRAMES = {
  announcement: AnnouncementBoard,
  celebration: CelebrationBoard,
  statement: StatementBoard,
} as const;
