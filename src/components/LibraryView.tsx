import { useEffect, useMemo, useRef, useState } from 'react';
import { DownloadSimple, FloppyDisk, MagnifyingGlass, Moon, Sun, Warning } from '@phosphor-icons/react';
import type { Asset, Mode, ProductId } from '../types';
import { productDef, type CollectionDef } from '../lib/products';
import { brandOf } from '../lib/brand';
import { assetsOf, collectionsOf, groupsOf, isIncomplete } from '../lib/catalog';
import { downloadZip } from '../lib/download';
import { format } from '../lib/router';
import { readPref, writePref } from '../lib/prefs';
import type { FlagsApi } from '../lib/flags';
import { AssetCard } from './AssetCard';
import { FlagModal } from './FlagModal';

type Filter = 'all' | 'incomplete' | `group:${string}`;

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

export function LibraryView({
  product,
  collection,
  flagsApi,
  onPreview,
}: {
  product: ProductId;
  collection: CollectionDef | undefined;
  flagsApi: FlagsApi;
  onPreview: (id: string) => void;
}) {
  const def = productDef(product);
  const { banner } = brandOf(product);
  const collections = collectionsOf(product);
  const assets = collection ? assetsOf(product, collection.id) : [];
  const groups = useMemo(() => (collection ? groupsOf(product, collection.id) : []), [product, collection]);
  const paired = !!collection?.paired;

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [flagging, setFlagging] = useState<Asset | null>(null);
  const [zip, setZip] = useState<number | null>(null);
  // Single images are judged on one ground; flip it to check the art on the other.
  const groundKey = `icarus-ground-${product}`;
  const [ground, setGround] = useState<Mode>(() => readPref<Mode>(groundKey, def.singleMode));
  const { flags, dirty, exportFlags } = flagsApi;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  // A new collection starts unfiltered, and if the banner has scrolled away the
  // grid starts at its top rather than wherever the last one was left.
  useEffect(() => {
    setFilter('all');
    const el = scrollRef.current;
    const top = bannerRef.current?.offsetHeight ?? 0;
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

  const incomplete = useMemo(() => assets.filter(isIncomplete), [assets]);

  const shown = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return assets.filter((a) => {
      if (filter === 'incomplete' && !isIncomplete(a)) return false;
      if (filter.startsWith('group:') && a.group !== filter.slice(6)) return false;
      const hay = `${a.name} ${a.group ?? ''} ${a.light?.file ?? ''} ${a.dark?.file ?? ''}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [assets, q, filter]);

  // With "All" selected, a grouped collection reads as titled sections.
  const sections = useMemo(() => {
    if (filter !== 'all' || groups.length === 0) return [{ id: '', label: '', items: shown }];
    const out = groups.map((g) => ({ id: g.id, label: g.label, items: shown.filter((a) => a.group === g.id) }));
    const loose = shown.filter((a) => !a.group);
    if (loose.length) out.push({ id: '_', label: 'Other', items: loose });
    return out.filter((s) => s.items.length);
  }, [shown, groups, filter]);

  async function zipCollection() {
    if (!collection) return;
    setZip(0);
    try {
      await downloadZip(assets, `${product}-${collection.id}.zip`, setZip);
    } catch {
      alert('Couldn’t build the zip — check your connection and try again.');
    }
    setZip(null);
  }

  function pickGround(m: Mode) {
    setGround(m);
    writePref(groundKey, m);
  }

  const noun = collection?.noun ?? 'asset';

  return (
    <div className="view lib" ref={scrollRef}>
      <div className="banner" ref={bannerRef}>
        {banner && <img src={banner} alt="" style={{ objectPosition: def.bannerPosition }} />}
        <span className="banner__fade" />
      </div>

      <div className="lib__bar">
        <nav className="ctabs" aria-label="Collections">
          {collections.map((c) => (
            <a
              key={c.id}
              className={`ctab ${c.id === collection?.id ? 'is-on' : ''}`}
              href={format({ view: 'library', product, collection: c.id })}
            >
              {c.label}
              <span className="ctab__count">{assetsOf(product, c.id).length}</span>
            </a>
          ))}
        </nav>

        <div className="lib__tools">
          {collection && !paired && (
            <div className="seg" role="group" aria-label="Preview ground">
              <button className={ground === 'light' ? 'is-on' : ''} title="Light ground" onClick={() => pickGround('light')}>
                <Sun size={14} weight={ground === 'light' ? 'fill' : 'regular'} />
              </button>
              <button className={ground === 'dark' ? 'is-on' : ''} title="Dark ground" onClick={() => pickGround('dark')}>
                <Moon size={14} weight={ground === 'dark' ? 'fill' : 'regular'} />
              </button>
            </div>
          )}
          <label className="search">
            <MagnifyingGlass size={15} />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (setQ(''), e.currentTarget.blur())}
              placeholder={`Search ${collection?.label.toLowerCase() ?? def.name}`}
            />
            {!q && <kbd>/</kbd>}
          </label>
          <button
            className="btn btn--ghost"
            onClick={zipCollection}
            disabled={zip !== null || assets.length === 0}
            title={`Zip every file in ${collection?.label ?? 'this collection'}`}
          >
            <DownloadSimple size={15} />
            {zip !== null ? `${Math.round(zip * 100)}%` : 'Zip collection'}
          </button>
        </div>
      </div>

      <div className="lib__body">
        <div className="lib__head">
          <p className="lib__lede">
            <b>{plural(assets.length, noun)}</b>
            {paired ? ' in light + dark' : ''}
            {incomplete.length > 0 && (
              <>
                {' · '}
                <b className="is-danger">{incomplete.length}</b> missing a theme counterpart
              </>
            )}
            {shown.length !== assets.length && <> · showing {shown.length}</>}
          </p>

          {(groups.length > 0 || incomplete.length > 0 || dirty) && (
            <div className="filters">
              {groups.length > 0 && (
                <button className={`chip ${filter === 'all' ? 'is-on' : ''}`} onClick={() => setFilter('all')}>
                  All
                </button>
              )}
              {groups.map((g) => (
                <button
                  key={g.id}
                  className={`chip ${filter === `group:${g.id}` ? 'is-on' : ''}`}
                  onClick={() => setFilter(filter === `group:${g.id}` ? 'all' : `group:${g.id}`)}
                >
                  {g.label}
                  <span className="chip__count">{assets.filter((a) => a.group === g.id).length}</span>
                </button>
              ))}
              {incomplete.length > 0 && (
                <button
                  className={`chip chip--warn ${filter === 'incomplete' ? 'is-on' : ''}`}
                  onClick={() => setFilter(filter === 'incomplete' ? 'all' : 'incomplete')}
                >
                  <Warning size={13} weight="bold" />
                  Needs counterpart
                  <span className="chip__count">{incomplete.length}</span>
                </button>
              )}
              {dirty && (
                <button
                  className="chip chip--export"
                  onClick={exportFlags}
                  title="Download flags.json — commit it to the repo so the team sees your flags"
                >
                  <FloppyDisk size={13} weight="bold" />
                  Export flags.json
                </button>
              )}
            </div>
          )}
        </div>

        {!collection || assets.length === 0 ? (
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
        ) : shown.length === 0 ? (
          <div className="empty">
            <h3>Nothing matches</h3>
            <p>Try a different search{filter !== 'all' ? ' or clear the filter' : ''}.</p>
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
              <div className={`grid grid--${collection.layout}`}>
                {s.items.map((a) => (
                  <AssetCard
                    key={a.id}
                    asset={a}
                    paired={paired}
                    wide={collection.layout === 'wide'}
                    ground={ground}
                    flag={flags[a.id]}
                    onPreview={() => onPreview(a.id)}
                    onFlag={() => (flags[a.id] ? flagsApi.unflag(a.id) : setFlagging(a))}
                  />
                ))}
              </div>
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
