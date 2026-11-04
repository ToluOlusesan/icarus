import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowRightRegular, SearchRegular } from '@mingcute/react/core-regular';
import { GridFilled } from '@mingcute/react/core-filled';
import type { Asset, ProductId } from '../types';
import { PRODUCTS, productDef } from '../lib/products';
import { ASSETS, assetsOf, collectionsOf, findCollection, groupLabel, isPaired, thumbFor } from '../lib/catalog';
import { navigate } from '../lib/router';

type Item =
  | { kind: 'collection'; key: string; product: ProductId; collection: string; label: string; count: number }
  | { kind: 'asset'; key: string; asset: Asset; where: string };

const MAX_ASSETS = 60;

/**
 * Search across all three libraries at once. Collections come first so typing
 * "hisa illus" is a two-keystroke jump; assets follow, the current product's
 * ranked ahead of the others. Enter opens the asset in Preview.
 */
export function SearchPalette({ scope, onClose }: { scope?: ProductId; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Precompute one lower-case haystack per asset.
  const index = useMemo(
    () =>
      ASSETS.map((asset) => {
        const where = [productDef(asset.product).name, findCollection(asset.product, asset.collection)?.label, groupLabel(asset)]
          .filter(Boolean)
          .join(' · ');
        return { asset, where, hay: `${asset.name} ${where} ${asset.light?.file ?? ''} ${asset.dark?.file ?? ''}`.toLowerCase() };
      }),
    [],
  );

  const items = useMemo<Item[]>(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const collections: Item[] = PRODUCTS.flatMap((p) =>
      collectionsOf(p.id).map((c) => ({
        kind: 'collection' as const,
        key: `c:${p.id}/${c.id}`,
        product: p.id,
        collection: c.id,
        label: `${p.name} · ${c.label}`,
        count: assetsOf(p.id, c.id).length,
      })),
    ).filter((c) => terms.every((t) => c.label.toLowerCase().includes(t)));
    if (!terms.length) return collections;

    const name = terms.join(' ');
    const assets = index
      .filter((e) => terms.every((t) => e.hay.includes(t)))
      .map((e) => {
        const n = e.asset.name.toLowerCase();
        const score = (n === name ? 0 : n.startsWith(name) ? 1 : n.includes(name) ? 2 : 3) + (e.asset.product === scope ? 0 : 0.5);
        return { e, score };
      })
      .sort((a, b) => a.score - b.score)
      .slice(0, MAX_ASSETS)
      .map(({ e }) => ({ kind: 'asset' as const, key: `a:${e.asset.id}`, asset: e.asset, where: e.where }));

    return [...collections.slice(0, 4), ...assets];
  }, [q, index, scope]);

  useEffect(() => setCursor(0), [q]);

  // Keep the highlighted row in view while arrowing.
  useEffect(() => {
    listRef.current?.querySelector('.is-cursor')?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  function open(item: Item | undefined) {
    if (!item) return;
    if (item.kind === 'collection') navigate({ view: 'library', product: item.product, collection: item.collection });
    else navigate({ view: 'preview', product: item.asset.product, frame: 'spotlight', asset: item.asset.id });
    onClose();
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      setCursor((c) => (items.length ? (c + dir + items.length) % items.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(items[cursor]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }

  return (
    <div className="veil veil--top" onClick={onClose}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search" onClick={(e) => e.stopPropagation()}>
        <label className="palette__field">
          <SearchRegular size={18} />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder={`Search ${ASSETS.length} assets across Rise, Hisa and Assetbase`}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
          />
          <kbd>Esc</kbd>
        </label>

        <div className="palette__list" id="palette-list" role="listbox" ref={listRef}>
          {items.length === 0 ? (
            <p className="palette__empty">Nothing matches “{q}”.</p>
          ) : (
            items.map((item, i) => (
              <button
                key={item.key}
                role="option"
                aria-selected={i === cursor}
                className={`palette__item ${i === cursor ? 'is-cursor' : ''}`}
                onMouseMove={() => i !== cursor && setCursor(i)}
                onClick={() => open(item)}
              >
                {item.kind === 'collection' ? (
                  <>
                    <span className={`palette__icon palette__icon--${item.product}`}>
                      <GridFilled size={16} />
                    </span>
                    <span className="palette__text">
                      <span className="palette__name">{item.label}</span>
                      <span className="palette__where">{item.count} assets</span>
                    </span>
                  </>
                ) : (
                  <>
                    <span
                      className={`palette__thumb palette__thumb--${isPaired(item.asset) ? 'light' : productDef(item.asset.product).singleMode}`}
                    >
                      <img src={thumbFor(item.asset, 'light')} alt="" loading="lazy" decoding="async" />
                    </span>
                    <span className="palette__text">
                      <span className="palette__name">{item.asset.name}</span>
                      <span className="palette__where">{item.where}</span>
                    </span>
                  </>
                )}
                <ArrowRightRegular className="palette__go" size={14} />
              </button>
            ))
          )}
        </div>

        <footer className="palette__foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
        </footer>
      </div>
    </div>
  );
}
