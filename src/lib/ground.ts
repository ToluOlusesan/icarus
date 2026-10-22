import { useEffect, useState } from 'react';
import type { Mode, ProductId } from '../types';
import { productDef } from './products';
import { findCollection } from './catalog';
import { readPref, writePref } from './prefs';

/**
 * The ground single images are judged on, per collection. Library and Preview
 * share it, so flipping it in one place carries to the other. Defaults to the
 * collection's own `ground`, else the product's `singleMode`.
 */
export function useGround(product: ProductId, collection: string | undefined): [Mode, (m: Mode) => void] {
  const key = `icarus-ground-${product}-${collection ?? ''}`;
  const fallback = findCollection(product, collection)?.ground ?? productDef(product).singleMode;
  const [ground, setGround] = useState<Mode>(() => readPref<Mode>(key, fallback));

  // A different collection brings its own remembered ground.
  useEffect(() => setGround(readPref<Mode>(key, fallback)), [key, fallback]);

  return [
    ground,
    (m: Mode) => {
      setGround(m);
      writePref(key, m);
    },
  ];
}
