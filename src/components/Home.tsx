import { useEffect } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { PRODUCTS } from '../lib/products';
import { TOTAL, productCount } from '../lib/catalog';
import { format, navigate } from '../lib/router';
import { ProductTile } from './ProductTile';
import { IcarusMark, SHORTCUT } from './IcarusMark';

/** The welcome screen: pick a product. 1–3 jump straight in. */
export function Home({ onSearch }: { onSearch: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest('input, textarea')) return;
      const p = PRODUCTS[Number(e.key) - 1];
      if (p) navigate({ view: 'library', product: p.id });
      else if (e.key === '/') {
        e.preventDefault();
        onSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSearch]);

  return (
    <div className="home">
      <header className="home__top">
        <IcarusMark size={22} />
        <span className="home__brand">Icarus</span>
      </header>

      <main className="home__center">
        <h1 className="home__title">Welcome to Icarus</h1>

        <nav className="home__tiles" aria-label="Products">
          {PRODUCTS.map((p, i) => (
            <a
              key={p.id}
              className={`home__tile home__tile--${p.id}`}
              href={format({ view: 'library', product: p.id })}
              style={{ animationDelay: `${80 + i * 70}ms` }}
            >
              <ProductTile product={p.id} size={188} />
              <span className="home__name">{p.name}</span>
              <span className="home__count">
                {productCount(p.id)} assets <kbd>{i + 1}</kbd>
              </span>
            </a>
          ))}
        </nav>

        <button className="home__search" onClick={onSearch}>
          <MagnifyingGlass size={16} />
          Search all {TOTAL} assets
          <kbd>{SHORTCUT}</kbd>
        </button>
      </main>

      <footer className="home__foot">One library for Rise, Hisa and Assetbase</footer>
    </div>
  );
}
