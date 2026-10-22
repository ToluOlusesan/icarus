import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ArrowCounterClockwise,
  CaretDown,
  CaretLeft,
  CaretRight,
  CopySimple,
  Crosshair,
  DownloadSimple,
  Flag,
  MagnifyingGlass,
  Moon,
  Sun,
  Warning,
} from '@phosphor-icons/react';
import type { Asset, ArtTransform, FrameKind, Mode, ProductId } from '../types';
import { IDENTITY_TRANSFORM } from '../types';
import { FRAMES } from '../lib/frames';
import { productDef } from '../lib/products';
import { assetsOf, collectionsOf, findCollection, groupLabel, thumbFor, variantFor } from '../lib/catalog';
import type { Flag as FlagRecord } from '../lib/flags';
import { CheckDraw } from './CheckDraw';

/** Which theme(s) the stage shows. Paired assets can show both at once. */
export type View = 'both' | Mode;

/** Natural pixel size of an image URL, once it has loaded. */
function useImageSize(url: string) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    setSize(null);
    const img = new Image();
    img.onload = () => setSize({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = url;
    return () => {
      img.onload = null;
    };
  }, [url]);
  return size;
}

/** A labelled slider with a typed value beside it, and its own reset. */
function Control({
  label,
  value,
  min,
  max,
  step,
  unit,
  rest,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  rest: number;
  onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const pct = ((value - min) / (max - min)) * 100;

  function commit() {
    const v = Number(draft);
    if (draft !== null && draft.trim() !== '' && Number.isFinite(v)) onChange(clamp(v));
    setDraft(null);
  }

  return (
    <div className="ctrl">
      <button
        className="ctrl__key"
        title={value === rest ? label : `Reset ${label.toLowerCase()}`}
        disabled={value === rest}
        onClick={() => onChange(rest)}
      >
        {label}
      </button>
      <input
        className="slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--p': `${pct}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
      />
      <label className="ctrl__num">
        <input
          inputMode="decimal"
          value={draft ?? String(Math.round(value))}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
            if (e.key === 'Escape') setDraft(null);
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const dir = e.key === 'ArrowUp' ? 1 : -1;
              onChange(clamp(Math.round(value) + dir * (e.shiftKey ? 10 : 1)));
              setDraft(null);
            }
          }}
          aria-label={`${label} value`}
        />
        <span>{unit}</span>
      </label>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string; icon?: JSX.Element }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg seg--wide" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} className={value === o.id ? 'is-on' : ''} onClick={() => onChange(o.id)}>
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

const SHORTCUTS: [string[], string][] = [
  [['←', '→'], 'Previous / next asset'],
  [['1', '–', String(FRAMES.length)], 'Switch frame'],
  [['[', ']'], 'Scale art down / up'],
  [[',', '.'], 'Rotate art'],
  [['0'], 'Reset the art'],
  [['Shift'], 'Snap rotation to 15° while dragging'],
];

export function PreviewPanel({
  product,
  selected,
  paired,
  frameKind,
  view,
  onView,
  ground,
  onGround,
  art,
  onArt,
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
  frameKind: FrameKind;
  view: View;
  onView: (v: View) => void;
  ground: Mode;
  onGround: (m: Mode) => void;
  art: ArtTransform;
  onArt: (t: ArtTransform) => void;
  flag?: FlagRecord;
  onSelect: (id: string) => void;
  onStep: (dir: 1 | -1) => void;
  onDownload: () => void;
  onCopy: (m: Mode) => void;
  copied: { mode: Mode; ok: boolean } | null;
  onFlag: () => void;
}) {
  const collection = findCollection(product, selected.collection);
  const assets = assetsOf(product, selected.collection);
  const [filter, setFilter] = useState('');
  const thumbGround: Mode = paired ? 'light' : ground;
  const headGround: Mode = paired ? (view === 'dark' ? 'dark' : 'light') : ground;
  const v = variantFor(selected, headGround);
  const size = useImageSize(v.url);
  const missing = paired && (!selected.light || !selected.dark) ? (selected.light ? 'dark' : 'light') : null;
  const index = assets.findIndex((a) => a.id === selected.id);
  const isMoved = art.x !== 0 || art.y !== 0 || art.rot !== 0 || art.scale !== 1;

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? assets.filter((a) => a.name.toLowerCase().includes(q)) : assets;
  }, [assets, filter]);

  // A new collection starts with a clear filter.
  useEffect(() => setFilter(''), [selected.collection]);

  // Keep the selected thumb in view as arrows / deep links move it.
  const gridRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    gridRef.current?.querySelector('.thumb.is-on')?.scrollIntoView({ block: 'nearest' });
  }, [selected.id]);

  const where = [collection?.label, groupLabel(selected)].filter(Boolean).join(' · ');

  return (
    <aside className="panel">
      {/* ---- the selected asset ---- */}
      <section className="pcard">
        <span className={`pcard__thumb pcard__thumb--${headGround}`}>
          <img src={v.thumb} alt="" />
        </span>
        <div className="pcard__meta">
          <div className="pcard__name" title={selected.name}>{selected.name}</div>
          <div className="pcard__where">{where}</div>
          <div className="pcard__file">
            {v.ext}
            {size && <> · {size.w} × {size.h}</>}
          </div>
        </div>
        <div className="pcard__nav">
          <button title="Previous (←)" onClick={() => onStep(-1)} disabled={assets.length < 2}>
            <CaretLeft size={14} weight="bold" />
          </button>
          <button title="Next (→)" onClick={() => onStep(1)} disabled={assets.length < 2}>
            <CaretRight size={14} weight="bold" />
          </button>
        </div>
      </section>

      <section className="pactions">
        <button className="btn btn--primary pactions__main" onClick={onDownload}>
          <DownloadSimple size={15} weight="bold" />
          Download{paired && selected.light && selected.dark ? ' both' : ''}
        </button>
        {(paired ? (['light', 'dark'] as Mode[]) : (['light'] as Mode[])).map((m) => {
          const state = copied?.mode === m ? (copied.ok ? 'ok' : 'fail') : null;
          return (
            <button
              key={m}
              className={`picon ${state === 'ok' ? 'is-copied' : ''} ${state === 'fail' ? 'is-failed' : ''}`}
              disabled={paired && !selected[m]}
              title={paired ? (selected[m] ? `Copy the ${m} PNG` : `No ${m} file`) : 'Copy PNG to clipboard'}
              onClick={() => onCopy(m)}
            >
              {state === 'ok' ? <CheckDraw size={15} /> : paired ? (m === 'light' ? <Sun size={15} /> : <Moon size={15} />) : <CopySimple size={15} />}
              {paired && <CopySimple className="picon__badge" size={9} weight="bold" />}
            </button>
          );
        })}
        <button className={`picon ${flag ? 'is-flagged' : ''}`} title={flag ? 'Remove review flag' : 'Flag for review'} onClick={onFlag}>
          <Flag size={15} weight={flag ? 'fill' : 'regular'} />
        </button>
      </section>

      {flag && (
        <p className="pnote pnote--flag">
          <Flag size={12} weight="fill" />
          <span>
            {[flag.by && `Flagged by ${flag.by}`, flag.at].filter(Boolean).join(' · ') || 'Flagged for review'}
            {flag.note && <><br />“{flag.note}”</>}
          </span>
        </p>
      )}
      {missing && (
        <p className="pnote pnote--warn">
          <Warning size={12} weight="bold" />
          <span>No {missing}-mode file — that side shows the {missing === 'dark' ? 'light' : 'dark'} version.</span>
        </p>
      )}

      {/* ---- how the stage shows it ---- */}
      <section className="psection">
        <h3 className="psection__title">View</h3>
        {paired ? (
          <Segmented<View>
            label="Theme"
            value={view}
            onChange={onView}
            options={[
              { id: 'both', label: 'Both' },
              { id: 'light', label: 'Light', icon: <Sun size={13} /> },
              { id: 'dark', label: 'Dark', icon: <Moon size={13} /> },
            ]}
          />
        ) : (
          <Segmented<Mode>
            label="Ground"
            value={ground}
            onChange={onGround}
            options={[
              { id: 'light', label: 'Light ground', icon: <Sun size={13} /> },
              { id: 'dark', label: 'Dark ground', icon: <Moon size={13} /> },
            ]}
          />
        )}
        {frameKind === 'canvas' && (
          <p className="psection__hint">
            Design boards bring their own colours{paired ? ` and use the ${productDef(product).boardMode} file` : ''}.
          </p>
        )}
      </section>

      <section className="psection">
        <h3 className="psection__title">
          Transform
          <button className="psection__reset" disabled={!isMoved} onClick={() => onArt(IDENTITY_TRANSFORM)}>
            <ArrowCounterClockwise size={11} weight="bold" />
            Reset all
          </button>
        </h3>
        <Control
          label="Scale"
          value={Math.round(art.scale * 100)}
          min={10}
          max={400}
          step={5}
          unit="%"
          rest={100}
          onChange={(s) => onArt({ ...art, scale: s / 100 })}
        />
        <Control label="Rotate" value={art.rot} min={-180} max={180} step={1} unit="°" rest={0} onChange={(r) => onArt({ ...art, rot: r })} />
        {frameKind === 'canvas' ? (
          <div className="ppos">
            <span className="ppos__key">Position</span>
            <span className="ppos__val">
              x {Math.round(art.x)} · y {Math.round(art.y)}
            </span>
            <button className="ppos__btn" disabled={art.x === 0 && art.y === 0} onClick={() => onArt({ ...art, x: 0, y: 0 })} title="Centre the art">
              <Crosshair size={13} />
              Centre
            </button>
          </div>
        ) : (
          <p className="psection__hint">
            {frameKind === 'ruler'
              ? 'Icon sizes always show true pixels.'
              : 'Product frames place the art; scale and rotation still apply. Drag it on a design board.'}
          </p>
        )}
      </section>

      {/* ---- everything else in this collection ---- */}
      <section className="psection psection--browse">
        <h3 className="psection__title">
          Browse
          <span className="psection__count">
            {index + 1} / {assets.length}
          </span>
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
                  {c.label} ({assetsOf(product, c.id).length})
                </option>
              ))}
            </select>
            <CaretDown size={11} weight="bold" />
          </span>
        </h3>
        {assets.length > 12 && (
          <label className="pfilter">
            <MagnifyingGlass size={13} />
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Filter ${collection?.label.toLowerCase() ?? ''}`} />
          </label>
        )}
        <div className="thumbs" ref={gridRef}>
          {shown.map((a) => (
            <button
              key={a.id}
              className={`thumb thumb--${thumbGround} ${selected.id === a.id ? 'is-on' : ''}`}
              title={a.name}
              onClick={() => onSelect(a.id)}
            >
              <img src={thumbFor(a, thumbGround)} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
          {shown.length === 0 && <p className="psection__hint">Nothing matches “{filter}”.</p>}
        </div>
      </section>

      <details className="pkeys">
        <summary>Keyboard shortcuts</summary>
        <dl>
          {SHORTCUTS.map(([keys, what]) => (
            <div key={what}>
              <dt>{keys.map((k) => (k === '–' ? <span key={k}>–</span> : <kbd key={k}>{k}</kbd>))}</dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </details>
    </aside>
  );
}
