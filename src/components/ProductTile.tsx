import type { CSSProperties } from 'react';
import type { ProductId } from '../types';
import { brandOf } from '../lib/brand';
import { productDef } from '../lib/products';

/**
 * A product's app-icon-style tile, as on the welcome screen. Full-bleed `tile`
 * art wins; otherwise the transparent `mark` sits on the product's tile ground;
 * failing both, the name's initial does. Used large on Home and tiny in the
 * product switcher, so every size comes from `--tile`.
 */
export function ProductTile({ product, size }: { product: ProductId; size: number }) {
  const def = productDef(product);
  const { tile, mark } = brandOf(product);
  return (
    <span
      className={`ptile ptile--${product}`}
      style={{ '--tile': `${size}px`, background: def.tileGround } as CSSProperties}
      aria-hidden="true"
    >
      {tile ? (
        <img className="ptile__art" src={tile} alt="" />
      ) : mark ? (
        <img className="ptile__mark" src={mark} alt="" />
      ) : (
        <span className="ptile__initial">{def.name[0]}</span>
      )}
    </span>
  );
}

/** The product wordmark, inlined so it takes `currentColor`. */
export function Wordmark({ product, height, className = '' }: { product: ProductId; height: number; className?: string }) {
  const { logo } = brandOf(product);
  if (!logo) return <span className={`wordmark wordmark--text ${className}`} style={{ fontSize: height }}>{productDef(product).name}</span>;
  return (
    <span
      className={`wordmark ${className}`}
      style={{ height }}
      role="img"
      aria-label={productDef(product).name}
      dangerouslySetInnerHTML={{ __html: logo }}
    />
  );
}
