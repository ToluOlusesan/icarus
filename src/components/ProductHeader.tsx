import type { ReactNode } from 'react';
import { LeftRegular } from '@mingcute/react/core-regular';
import type { ProductId } from '../types';
import { CATEGORIES, productDef, type CategoryId } from '../lib/products';
import { productCount } from '../lib/catalog';
import { format } from '../lib/router';
import { Wordmark } from './ProductTile';

/**
 * The top of every product page: the wordmark in the product's colour, the
 * category tabs, and whatever the page puts underneath (the library's search).
 */
export function ProductHeader({
  product,
  category,
  assetsHref,
  children,
}: {
  product: ProductId;
  category: CategoryId;
  /** Where the 3D assets tab goes — the collection last browsed. */
  assetsHref: string;
  children?: ReactNode;
}) {
  return (
    <header className="phead">
      <a className="phead__home" href="#/" title="All products (Esc)">
        <LeftRegular size={16} />
        <span>All products</span>
      </a>

      <Wordmark product={product} height={productDef(product).logoHeight} className="phead__logo" />

      <nav className="phead__tabs" aria-label="Categories">
        {CATEGORIES.map((c) => (
          <a
            key={c.id}
            className={`ptab ${c.id === category ? 'is-on' : ''}`}
            aria-current={c.id === category ? 'page' : undefined}
            href={c.id === 'assets' ? assetsHref : format({ view: 'category', product, category: c.id })}
          >
            {c.label}
            {c.id === 'assets' && <span className="ptab__count">{productCount(product)}</span>}
          </a>
        ))}
      </nav>

      {children}
    </header>
  );
}
