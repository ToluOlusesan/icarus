import { useEffect, useRef } from 'react';
import { CaretDown, CaretLeft, CaretRight, CopySimple, DownloadSimple, Flag } from '@phosphor-icons/react';
import type { Asset, Mode, ProductId } from '../types';
import { assetsOf, collectionsOf, findCollection, groupLabel, thumbFor } from '../lib/catalog';
import type { Flag as FlagRecord } from '../lib/flags';
import { CheckDraw } from './CheckDraw';

/**
 * The preview sidebar, kept deliberately small: what's selected, the three
 * things you do with it, and the rest of its collection to pick from.
 * Everything else (frames, art placement) happens on the stage itself.
 */
export function PreviewPanel({
  product,
  selected,
  paired,
  ground,
  flag,
  onSelect,
  onStep,
  onDownload,
  onCopy,
  copied,
  onFlag,
}: {
  product: ProductId;
  selected: Asset;
  paired: boolean;
  ground: Mode;
  flag?: FlagRecord;
  onSelect: (id: string) => void;
  onStep: (dir: 1 | -1) => void;
  onDownload: () => void;
  onCopy: (m: Mode) => void;
  copied: { mode: Mode; ok: boolean } | null;
  onFlag: () => void;
}) {
  const assets = assetsOf(product, selected.collection);
  const thumbGround: Mode = paired ? 'light' : ground;
  const where = [findCollection(product, selected.collection)?.label, groupLabel(selected)].filter(Boolean).join(' · ');

  // Keep the selected thumb in view as arrows / deep links move it.
  const gridRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    gridRef.current?.querySelector('.thumb.is-on')?.scrollIntoView({ block: 'nearest' });
  }, [selected.id]);

  const copyButton = (m: Mode, label: string) => {
    const state = copied?.mode === m ? (copied.ok ? 'Copied' : 'Failed') : null;
    return (
      <button
        key={m}
        className={`btn btn--ghost ${state === 'Copied' ? 'btn--copied' : ''}`}
        disabled={paired && !selected[m]}
        title={paired ? `Copy the ${m} PNG` : 'Copy the PNG'}
        onClick={() => onCopy(m)}
      >
        {state === 'Copied' ? <CheckDraw size={14} /> : <CopySimple size={14} />}
        {state ?? label}
      </button>
    );
  };

  return (
    <aside className="panel">
      <header className="pcard">
        <div className="pcard__meta">
          <div className="pcard__name" title={selected.name}>{selected.name}</div>
          <div className="pcard__where">{where}</div>
        </div>
        <div className="pcard__nav">
          <button title="Previous (←)" onClick={() => onStep(-1)} disabled={assets.length < 2}>
            <CaretLeft size={14} weight="bold" />
          </button>
          <button title="Next (→)" onClick={() => onStep(1)} disabled={assets.length < 2}>
            <CaretRight size={14} weight="bold" />
          </button>
        </div>
      </header>

      <div className="pactions">
        <button className="btn btn--primary" onClick={onDownload}>
          <DownloadSimple size={15} weight="bold" />
          Download
        </button>
        <div className="pactions__row">
          {paired ? [copyButton('light', 'Light'), copyButton('dark', 'Dark')] : copyButton('light', 'Copy PNG')}
          <button
            className={`btn btn--ghost pactions__flag ${flag ? 'is-flagged' : ''}`}
            title={flag ? 'Remove review flag' : 'Flag for review'}
            onClick={onFlag}
          >
            <Flag size={14} weight={flag ? 'fill' : 'regular'} />
          </button>
        </div>
        {flag && (
          <p className="pnote">
            {[flag.by, flag.at].filter(Boolean).join(' · ') || 'Flagged'}
            {flag.note && <> — “{flag.note}”</>}
          </p>
        )}
      </div>

      <section className="pbrowse">
        <span className="pselect">
          <select
            value={selected.collection}
            onChange={(e) => {
              const first = assetsOf(product, e.target.value)[0];
              if (first) onSelect(first.id);
            }}
            aria-label="Collection"
          >
            {collectionsOf(product).map((c) => (
              <option key={c.id} value={c.id} disabled={assetsOf(product, c.id).length === 0}>
                {c.label}
              </option>
            ))}
          </select>
          <CaretDown size={11} weight="bold" />
        </span>
        <div className="thumbs" ref={gridRef}>
          {assets.map((a) => (
            <button
              key={a.id}
              className={`thumb thumb--${thumbGround} ${selected.id === a.id ? 'is-on' : ''}`}
              title={a.name}
              onClick={() => onSelect(a.id)}
            >
              <img src={thumbFor(a, thumbGround)} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
