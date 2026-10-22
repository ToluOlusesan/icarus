import { useEffect, useMemo, useRef, useState } from 'react';
import { CaretDown, Check, DeviceMobile, FileZip, Flag, MagnifyingGlass, SquaresFour } from '@phosphor-icons/react';
import type { FrameId, ProductId } from '../types';
import { PRODUCTS, productDef } from '../lib/products';
import { assetById, assetsOf, collectionsOf, findCollection, productCount } from '../lib/catalog';
import { downloadZip } from '../lib/download';
import { format, navigate, type Route } from '../lib/router';
import type { FlagsApi } from '../lib/flags';
import { ProductTile } from './ProductTile';
import { IcarusMark, SHORTCUT } from './IcarusMark';
import { LibraryView } from './LibraryView';
import { PreviewView } from './PreviewView';
import { ReviewView } from './ReviewView';

type ProductRoute = Exclude<Route, { view: 'home' }>;

/** One product's library: title bar, then Library / Preview / Review. */
export function ProductShell({ route, flagsApi, onSearch }: { route: ProductRoute; flagsApi: FlagsApi; onSearch: () => void }) {
  const { product } = route;
  const def = productDef(product);
  const collections = collectionsOf(product);

  // The collection being browsed. A bad or missing id falls back to the first
  // collection that has anything in it.
  const firstFull = collections.find((c) => assetsOf(product, c.id).length > 0) ?? collections[0];
  const [lastCollection, setLastCollection] = useState<Record<string, string>>({});
  const routeCollection = route.view === 'library' ? findCollection(product, route.collection) : undefined;
  const collection = routeCollection ?? findCollection(product, lastCollection[product]) ?? firstFull;
  useEffect(() => {
    if (routeCollection) setLastCollection((m) => ({ ...m, [product]: routeCollection.id }));
  }, [product, routeCollection]);

  // Preview remembers its frame across visits.
  const [lastFrame, setLastFrame] = useState<FrameId>('spotlight');
  useEffect(() => {
    if (route.view === 'preview') setLastFrame(route.frame);
  }, [route]);

  const flagged = useMemo(
    () => Object.keys(flagsApi.flags).filter((id) => assetById(id)?.product === product).length,
    [flagsApi.flags, product],
  );

  // Esc on a library page goes back up to the welcome screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || route.view !== 'library') return;
      if (document.querySelector('.veil, .switcher__menu')) return; // a modal or menu owns Esc
      if ((e.target as HTMLElement | null)?.closest('input, textarea')) return;
      navigate({ view: 'home' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [route.view]);

  const [zip, setZip] = useState<number | null>(null);
  async function zipAll() {
    setZip(0);
    try {
      await downloadZip(assetsOf(product), `${product}-assets.zip`, setZip);
    } catch {
      alert('Couldn’t build the zip — check your connection and try again.');
    }
    setZip(null);
  }

  function preview(id: string) {
    navigate({ view: 'preview', product, frame: lastFrame, asset: id });
  }

  const previewAsset =
    route.view === 'preview'
      ? (() => {
          const a = assetById(route.asset);
          return a?.product === product ? a : assetsOf(product, collection?.id)[0] ?? assetsOf(product)[0];
        })()
      : undefined;

  return (
    <div className={`product product--${route.view}`}>
      <header className="topbar">
        <a className="topbar__home" href="#/" title="All products">
          <IcarusMark size={18} />
          <span>Icarus</span>
        </a>
        <span className="topbar__sep" aria-hidden="true">/</span>
        <ProductSwitcher product={product} title={def.library} />

        <nav className="topbar__tabs" aria-label="Views">
          <a
            className={`ttab ${route.view === 'library' ? 'is-on' : ''}`}
            href={format({ view: 'library', product, collection: collection?.id })}
          >
            <SquaresFour size={16} weight={route.view === 'library' ? 'fill' : 'regular'} />
            <span className="ttab__label">Library</span>
          </a>
          <a
            className={`ttab ${route.view === 'preview' ? 'is-on' : ''}`}
            href={format({ view: 'preview', product, frame: lastFrame, asset: previewAsset?.id ?? assetsOf(product, collection?.id)[0]?.id })}
          >
            <DeviceMobile size={16} weight={route.view === 'preview' ? 'fill' : 'regular'} />
            <span className="ttab__label">Preview</span>
          </a>
          <a className={`ttab ${route.view === 'review' ? 'is-on' : ''}`} href={format({ view: 'review', product })}>
            <Flag size={16} weight={route.view === 'review' ? 'fill' : 'regular'} />
            <span className="ttab__label">Review</span>
            {flagged > 0 && <span className="ttab__count">{flagged}</span>}
          </a>
        </nav>

        <div className="topbar__end">
          <button className="topbar__search" onClick={onSearch} title="Search every product">
            <MagnifyingGlass size={15} />
            <span>Search</span>
            <kbd>{SHORTCUT}</kbd>
          </button>
          <button
            className="btn btn--primary topbar__zip"
            onClick={zipAll}
            disabled={zip !== null || productCount(product) === 0}
            title={`Every ${def.name} file, in its folder layout`}
          >
            <FileZip size={15} weight="bold" />
            {zip !== null ? `Zipping… ${Math.round(zip * 100)}%` : 'Download all'}
          </button>
        </div>
      </header>

      {route.view === 'library' ? (
        <LibraryView
          key={product}
          product={product}
          collection={collection}
          flagsApi={flagsApi}
          onPreview={preview}
        />
      ) : route.view === 'review' ? (
        <ReviewView product={product} flagsApi={flagsApi} onPreview={preview} />
      ) : (
        <PreviewView
          product={product}
          selected={previewAsset ?? null}
          frame={route.frame}
          onSelect={(id) => navigate({ view: 'preview', product, frame: route.frame, asset: id }, { replace: true })}
          onFrame={(f) => navigate({ view: 'preview', product, frame: f, asset: previewAsset?.id }, { replace: true })}
          flagsApi={flagsApi}
        />
      )}
    </div>
  );
}

/** The page title doubles as a menu for hopping between products. */
function ProductSwitcher({ product, title }: { product: ProductId; title: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="switcher" ref={ref}>
      <button className="switcher__btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <ProductTile product={product} size={22} />
        <span className="switcher__title">{title}</span>
        <CaretDown size={12} weight="bold" />
      </button>
      {open && (
        <div className="switcher__menu" role="menu">
          {PRODUCTS.map((p) => (
            <a
              key={p.id}
              role="menuitem"
              className={`switcher__item ${p.id === product ? 'is-on' : ''}`}
              href={format({ view: 'library', product: p.id })}
              onClick={() => setOpen(false)}
            >
              <ProductTile product={p.id} size={30} />
              <span className="switcher__meta">
                <span className="switcher__name">{p.library}</span>
                <span className="switcher__sub">{productCount(p.id)} assets · {p.tagline}</span>
              </span>
              {p.id === product && <Check size={14} weight="bold" />}
            </a>
          ))}
          <a className="switcher__home" href="#/" onClick={() => setOpen(false)}>
            All products
          </a>
        </div>
      )}
    </div>
  );
}
