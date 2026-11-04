import { useEffect, useState } from 'react';
import type { FrameId, ProductId } from '../types';
import { isBrandCategory, isProduct, type BrandCategoryId } from './products';
import { FRAMES } from './frames';

/**
 * Every screen is a shareable hash link:
 *
 *   #/                                   welcome
 *   #/<product>                          library, first collection
 *   #/<product>/<collection>             library
 *   #/<product>/<category>               a brand shelf (merch, kits, guidelines)
 *   #/<product>/<category>/<entry>       one entry on a shelf, open
 *   #/<product>/preview/<frame>/<asset>  preview (asset id is URI-encoded)
 *   #/admin                              Studio home
 *   #/admin/upload[/<draft>]             upload 3D assets (or resume a draft)
 *   #/admin/brand/<product>/<category>[/<entry>|new]   brand category editor
 *   #/admin/history · #/admin/access
 *
 * Moving between screens pushes history so Back works; tweaks inside a screen
 * (frame, selected asset) replace the entry so they don't flood it.
 */
export type Route =
  | { view: 'home' }
  | { view: 'library'; product: ProductId; collection?: string }
  | { view: 'category'; product: ProductId; category: BrandCategoryId; item?: string }
  | { view: 'preview'; product: ProductId; frame: FrameId; asset?: string }
  | { view: 'admin'; page: StudioPage; product?: ProductId; category?: BrandCategoryId; item?: string };

export type StudioPage = 'home' | 'upload' | 'brand' | 'history' | 'access';
const STUDIO_PAGES: StudioPage[] = ['home', 'upload', 'brand', 'history', 'access'];

const isFrame = (s: string | undefined): s is FrameId => FRAMES.some((f) => f.id === s);

export function parse(hash: string): Route {
  const [product, a, b, c, d] = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (product === 'admin') {
    const page = STUDIO_PAGES.includes(a as StudioPage) ? (a as StudioPage) : 'home';
    if (page === 'upload') return { view: 'admin', page, item: b ? decodeURIComponent(b) : undefined };
    if (page === 'brand') {
      const p = isProduct(b) ? b : 'rise';
      return { view: 'admin', page, product: p, category: isBrandCategory(c) ? c : 'merch', item: d ? decodeURIComponent(d) : undefined };
    }
    return { view: 'admin', page };
  }
  if (!isProduct(product)) return { view: 'home' };
  if (a === 'review') return { view: 'library', product }; // Review moved into Studio › History
  if (isBrandCategory(a)) return { view: 'category', product, category: a, item: b ? decodeURIComponent(b) : undefined };
  if (a === 'preview') {
    return {
      view: 'preview',
      product,
      frame: isFrame(b) ? b : 'spotlight',
      asset: c ? decodeURIComponent(c) : undefined,
    };
  }
  return { view: 'library', product, collection: a ? decodeURIComponent(a) : undefined };
}

export function format(route: Route): string {
  switch (route.view) {
    case 'home':
      return '#/';
    case 'library':
      return `#/${route.product}${route.collection ? `/${encodeURIComponent(route.collection)}` : ''}`;
    case 'category':
      return `#/${route.product}/${route.category}${route.item ? `/${encodeURIComponent(route.item)}` : ''}`;
    case 'admin': {
      const enc = (x?: string) => (x ? `/${encodeURIComponent(x)}` : '');
      if (route.page === 'home') return '#/admin';
      if (route.page === 'upload') return `#/admin/upload${enc(route.item)}`;
      if (route.page === 'brand') return `#/admin/brand/${route.product ?? 'rise'}/${route.category ?? 'merch'}${enc(route.item)}`;
      return `#/admin/${route.page}`;
    }
    case 'preview':
      return `#/${route.product}/preview/${route.frame}${route.asset ? `/${encodeURIComponent(route.asset)}` : ''}`;
  }
}

const listeners = new Set<() => void>();
window.addEventListener('hashchange', () => listeners.forEach((l) => l()));

export function navigate(route: Route, { replace = false } = {}) {
  const next = format(route);
  if (location.hash === next) return;
  if (replace) {
    history.replaceState(null, '', next);
    listeners.forEach((l) => l()); // replaceState fires no hashchange
  } else {
    location.hash = next;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash));
  useEffect(() => {
    const update = () => setRoute(parse(location.hash));
    listeners.add(update);
    return () => void listeners.delete(update);
  }, []);
  return route;
}
