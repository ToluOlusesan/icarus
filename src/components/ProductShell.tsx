import { useEffect, useMemo, useState } from 'react';
import { LeftRegular, SearchRegular } from '@mingcute/react/core-regular';
import type { FrameId } from '../types';
import { productDef } from '../lib/products';
import { assetById, assetsOf, collectionsOf, findCollection } from '../lib/catalog';
import { format, navigate, type Route } from '../lib/router';
import type { FlagsApi } from '../lib/flags';
import { SHORTCUT } from '../lib/keys';
import { LibraryView } from './LibraryView';
import { PreviewView } from './PreviewView';
import { ShelfView } from './ShelfView';
import { Wordmark } from './ProductTile';

type ProductRoute = Extract<Route, { view: 'library' | 'category' | 'preview' }>;

/**
 * One product. Browsing (3D assets and the brand shelves) is a single open
 * page under the product's header; Preview is a workspace with a slim bar
 * back to the library. Esc always steps one level up.
 */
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

  const libraryRoute: Route = { view: 'library', product, collection: collection?.id };
  const assetsHref = format(libraryRoute);

  // Esc steps up: a workspace back to the library, a library back to the welcome screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.veil, .menu')) return; // a modal or menu owns Esc
      if ((e.target as HTMLElement | null)?.closest('input, textarea')) return;
      navigate(route.view === 'preview' ? libraryRoute : { view: 'home' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function preview(id: string) {
    navigate({ view: 'preview', product, frame: lastFrame, asset: id });
  }

  if (route.view === 'library') {
    return (
      <LibraryView
        key={product}
        product={product}
        collection={collection}
        assetsHref={assetsHref}
        flagged={flagged}
        flagsApi={flagsApi}
        onPreview={preview}
      />
    );
  }
  if (route.view === 'category') {
    return <ShelfView key={product} product={product} category={route.category} item={route.item} assetsHref={assetsHref} />;
  }

  const previewAsset =
    route.view === 'preview'
      ? (() => {
          const a = assetById(route.asset);
          return a?.product === product ? a : assetsOf(product, collection?.id)[0] ?? assetsOf(product)[0];
        })()
      : undefined;

  // Back from Preview lands on the collection of the asset being looked at.
  const backHref =
    previewAsset ? format({ view: 'library', product, collection: previewAsset.collection }) : assetsHref;

  return (
    <div className="product">
      <header className="workbar">
        <a className="workbar__back" href={backHref} title="Back to the library (Esc)">
          <LeftRegular size={16} />
          <Wordmark product={product} height={Math.round(def.logoHeight * 0.55)} className="workbar__logo" />
          <span>3D assets</span>
        </a>
        <h1 className="workbar__title">Preview</h1>
        <button className="workbar__search" onClick={onSearch} title="Search every product">
          <SearchRegular size={16} />
          <kbd>{SHORTCUT}</kbd>
        </button>
      </header>

      {
        <PreviewView
          product={product}
          selected={previewAsset ?? null}
          frame={route.frame}
          onSelect={(id) => navigate({ view: 'preview', product, frame: route.frame, asset: id }, { replace: true })}
          onFrame={(f) => navigate({ view: 'preview', product, frame: f, asset: previewAsset?.id }, { replace: true })}
          flagsApi={flagsApi}
        />
      }
    </div>
  );
}
