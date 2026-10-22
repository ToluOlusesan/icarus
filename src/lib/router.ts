import { useEffect, useState } from 'react';
import type { FrameId, ProductId } from '../types';
import { isProduct } from './products';
import { FRAMES } from './frames';

/**
 * Every screen is a shareable hash link:
 *
 *   #/                                   welcome
 *   #/<product>                          library, first collection
 *   #/<product>/<collection>             library
 *   #/<product>/preview/<frame>/<asset>  preview (asset id is URI-encoded)
 *   #/<product>/review                   review queue
 *
 * Moving between screens pushes history so Back works; tweaks inside a screen
 * (frame, selected asset) replace the entry so they don't flood it.
 */
export type Route =
  | { view: 'home' }
  | { view: 'library'; product: ProductId; collection?: string }
  | { view: 'preview'; product: ProductId; frame: FrameId; asset?: string }
  | { view: 'review'; product: ProductId };

const isFrame = (s: string | undefined): s is FrameId => FRAMES.some((f) => f.id === s);

export function parse(hash: string): Route {
  const [product, a, b, c] = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (!isProduct(product)) return { view: 'home' };
  if (a === 'review') return { view: 'review', product };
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
    case 'review':
      return `#/${route.product}/review`;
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
