import { useEffect, useMemo, useRef, useState } from 'react';
import { CloseRegular, DownloadRegular, DownRegular, Flag1Regular, SearchRegular } from '@mingcute/react/core-regular';
import { MoonFilled, SunFilled, WarningFilled } from '@mingcute/react/core-filled';
import type { Asset, ProductId } from '../types';
import { productDef, type CollectionDef } from '../lib/products';
import { assetsOf, collectionsOf, groupsOf, isIncomplete } from '../lib/catalog';
import { downloadZip } from '../lib/download';
import { format } from '../lib/router';
import { useGround } from '../lib/ground';
import type { Flag, FlagsApi } from '../lib/flags';
import { AssetCard } from './AssetCard';
import { FlagModal } from './FlagModal';
import { ProductHeader } from './ProductHeader';
import { SHORTCUT } from '../lib/keys';

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

const matches = (a: Asset, terms: string[]) => {
  const hay = `${a.name} ${a.group ?? ''} ${a.light?.file ?? ''} ${a.dark?.file ?? ''}`.toLowerCase();
  return terms.every((t) => hay.includes(t));
};

/**
 * The 3D assets shelf: one search over every collection, collection pills,
 * then the grid. A grouped collection reads as titled sections; a search
 * reads as one section per collection it hits.
 */
export function LibraryView({
  product,
  collection,
  assetsHref,
  flagged,
  flagsApi,
  onPreview,
}: {
  product: ProductId;
  collection: CollectionDef | undefined;
  assetsHref: string;
  /** Flagged assets in this product — links to Review when there are any. */
  flagged: number;
  flagsApi: FlagsApi;
  onPreview: (id: string) => void;
}) {
  const def = productDef(product);
  const collections = collectionsOf(product);
  const assets = collection ? assetsOf(product, collection.id) : [];
  const groups = useMemo(() => (collection ? groupsOf(product, collection.id) : []), [product, collection]);
  const paired = !!collection?.paired;

  const [q, setQ] = useState('');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const [flagging, setFlagging] = useState<Asset | null>(null);
  // Single images are judged on one ground; flip it to check the art on the other.
  const [ground, pickGround] = useGround(product, collection?.id);
  const { flags } = flagsApi;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  // A new collection starts unfiltered, and if the header has scrolled away
  // the grid starts at its top rather than wherever the last one was left.
  useEffect(() => {
    setOnlyIncomplete(false);
    const el = scrollRef.current;
    const top = barRef.current?.offsetTop ?? 0;
    if (el && el.scrollTop > top) el.scrollTop = top;
  }, [collection?.id]);

  // "/" jumps to the search field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey) return;
      if ((e.target as HTMLElement | null)?.closest('input, textarea') || document.querySelector('.veil')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const terms = useMemo(() => q.toLowerCase().split(/\s+/).filter(Boolean), [q]);
  const searching = terms.length > 0;
  const incomplete = useMemo(() => assets.filter(isIncomplete), [assets]);

  // Searching spans every collection; browsing shows one.
  const results = useMemo(() => {
    if (!searching) return [];
    return collections
      .map((c) => ({ collection: c, items: assetsOf(product, c.id).filter((a) => matches(a, terms)) }))
      .filter((r) => r.items.length);
  }, [searching, collections, product, terms]);
  const resultCount = results.reduce((n, r) => n + r.items.length, 0);

  const sections = useMemo(() => {
    const shown = onlyIncomplete ? incomplete : assets;
    if (onlyIncomplete || groups.length === 0) return [{ id: '', label: '', items: shown }];
    const out = groups.map((g) => ({ id: g.id, label: g.label, items: shown.filter((a) => a.group === g.id) }));
    const loose = shown.filter((a) => !a.group);
    if (loose.length) out.push({ id: '_', label: 'Other', items: loose });
    return out.filter((s) => s.items.length);
  }, [assets, incomplete, groups, onlyIncomplete]);

  const cardProps = {
    flags,
    onPreview,
    onFlag: (a: Asset) => (flags[a.id] ? flagsApi.unflag(a.id) : setFlagging(a)),
  };

  return (
    <div className="view browse" ref={scrollRef}>
      <ProductHeader product={product} category="assets" assetsHref={assetsHref}>
        <label className="find">
          <SearchRegular size={18} />
          <input
            ref={searchRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && (setQ(''), e.currentTarget.blur())}
            placeholder="Find an asset"
            aria-label={`Search ${def.name} 3D assets`}
          />
          {q && (
            <button className="find__clear" title="Clear" onClick={() => setQ('')}>
              <CloseRegular size={14} />
            </button>
          )}
        </label>
      </ProductHeader>

      <div className="lib__bar" ref={barRef}>
        {searching ? (
          <p className="lib__lede">
            <b>{resultCount}</b> {resultCount === 1 ? 'match' : 'matches'} across {def.name}
          </p>
        ) : (
          <nav className="colls" aria-label="Collections">
            {collections.map((c) => (
              <a
                key={c.id}
                className={`coll ${c.id === collection?.id ? 'is-on' : ''}`}
                href={format({ view: 'library', product, collection: c.id })}
              >
                {c.label}
                <span className="coll__count">{assetsOf(product, c.id).length}</span>
              </a>
            ))}
          </nav>
        )}

        <div className="lib__tools">
          {!searching && incomplete.length > 0 && (
            <button
              className={`chip chip--warn ${onlyIncomplete ? 'is-on' : ''}`}
              onClick={() => setOnlyIncomplete((v) => !v)}
              title="Assets missing their light or dark twin"
            >
              <WarningFilled size={13} />
              {incomplete.length} unpaired
            </button>
          )}
          {flagged > 0 && (
            <a className="chip chip--flag" href={format({ view: 'admin', page: 'history' })} title="Flagged for review — Studio fixes or clears them in History">
              <Flag1Regular size={13} />
              {flagged} flagged
            </a>
          )}
          {!searching && collection && !paired && (
            <div className="seg" role="group" aria-label="Preview ground">
              <button className={ground === 'light' ? 'is-on' : ''} title="Light ground" onClick={() => pickGround('light')}>
                <SunFilled size={14} />
              </button>
              <button className={ground === 'dark' ? 'is-on' : ''} title="Dark ground" onClick={() => pickGround('dark')}>
                <MoonFilled size={14} />
              </button>
            </div>
          )}
          <DownloadMenu product={product} collection={collection} />
        </div>
      </div>

      <div className="lib__body">
        {searching ? (
          results.length === 0 ? (
            <div className="empty">
              <h3>Nothing matches “{q.trim()}”</h3>
              <p>Try another word, or press <kbd>{SHORTCUT}</kbd> to search every product.</p>
            </div>
          ) : (
            results.map((r) => <ResultSection key={r.collection.id} product={product} collection={r.collection} items={r.items} {...cardProps} />)
          )
        ) : !collection || assets.length === 0 ? (
          <div className="empty">
            <h3>No {collection?.label.toLowerCase() ?? 'assets'} yet</h3>
            <p>
              Drop files into{' '}
              <code>
                images/{product}/{collection?.id ?? '<collection>'}/{paired ? '{lightmode,darkmode}/' : ''}
              </code>{' '}
              — they show up here automatically.
            </p>
          </div>
        ) : (
          sections.map((s) => (
            <section key={s.id} className="lib__section">
              {s.label && (
                <header className="lib__shead">
                  <h2>{s.label}</h2>
                  <span>{s.items.length}</span>
                </header>
              )}
              <Grid items={s.items} collection={collection} ground={ground} {...cardProps} />
            </section>
          ))
        )}
      </div>

      {flagging && (
        <FlagModal
          asset={flagging}
          onClose={() => setFlagging(null)}
          onSubmit={(by, note) => {
            flagsApi.flag(flagging.id, by, note);
            setFlagging(null);
          }}
        />
      )}
    </div>
  );
}

interface CardProps {
  flags: Record<string, Flag>;
  onPreview: (id: string) => void;
  onFlag: (a: Asset) => void;
}

function Grid({ items, collection, ground, flags, onPreview, onFlag }: CardProps & { items: Asset[]; collection: CollectionDef; ground: 'light' | 'dark' }) {
  return (
    <div className={`grid grid--${collection.layout}`}>
      {items.map((a) => (
        <AssetCard
          key={a.id}
          asset={a}
          paired={collection.paired}
          wide={collection.layout === 'wide'}
          ground={ground}
          flag={flags[a.id]}
          onPreview={() => onPreview(a.id)}
          onFlag={() => onFlag(a)}
        />
      ))}
    </div>
  );
}

/** One collection's search hits, on that collection's own remembered ground. */
function ResultSection({ product, collection, items, ...cards }: CardProps & { product: ProductId; collection: CollectionDef; items: Asset[] }) {
  const [ground] = useGround(product, collection.id);
  return (
    <section className="lib__section">
      <header className="lib__shead">
        <h2>{collection.label}</h2>
        <span>{items.length}</span>
      </header>
      <Grid items={items} collection={collection} ground={ground} {...cards} />
    </section>
  );
}

/** One button for both zips: the collection on screen, or the whole product. */
function DownloadMenu({ product, collection }: { product: ProductId; collection: CollectionDef | undefined }) {
  const def = productDef(product);
  const [open, setOpen] = useState(false);
  const [zip, setZip] = useState<number | null>(null);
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

  async function run(assets: Asset[], name: string) {
    setOpen(false);
    setZip(0);
    try {
      await downloadZip(assets, name, setZip);
    } catch {
      alert('Couldn’t build the zip — check your connection and try again.');
    }
    setZip(null);
  }

  const inCollection = collection ? assetsOf(product, collection.id) : [];
  const everything = assetsOf(product);

  return (
    <div className="dmenu" ref={ref}>
      <button
        className="btn btn--ghost"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={zip !== null || everything.length === 0}
        onClick={() => setOpen((o) => !o)}
      >
        <DownloadRegular size={15} />
        {zip !== null ? `Zipping… ${Math.round(zip * 100)}%` : 'Download'}
        {zip === null && <DownRegular size={12} />}
      </button>
      {open && (
        <div className="menu" role="menu">
          {collection && (
            <button role="menuitem" className="menu__item" disabled={inCollection.length === 0} onClick={() => run(inCollection, `${product}-${collection.id}.zip`)}>
              <span className="menu__name">{collection.label}</span>
              <span className="menu__sub">{plural(inCollection.length, collection.noun)} · zip</span>
            </button>
          )}
          <button role="menuitem" className="menu__item" onClick={() => run(everything, `${product}-assets.zip`)}>
            <span className="menu__name">Everything in {def.name}</span>
            <span className="menu__sub">{plural(everything.length, 'asset')} · zip, in folders</span>
          </button>
        </div>
      )}
    </div>
  );
}
