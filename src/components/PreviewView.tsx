import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ArrowCounterClockwise, CopySimple, DownloadSimple, Flag, Moon, Sun, Warning } from '@phosphor-icons/react';
import type { Asset, ArtTransform, FrameId, Mode, ProductId } from '../types';
import { IDENTITY_TRANSFORM } from '../types';
import { FRAMES, FRAME_GROUPS, frameDef } from '../lib/frames';
import { productDef } from '../lib/products';
import { assetsOf, collectionsOf, isPaired, thumbFor, urlFor } from '../lib/catalog';
import { downloadAsset } from '../lib/download';
import { copyAssetPng } from '../lib/images';
import { readPref, writePref } from '../lib/prefs';
import type { FlagsApi } from '../lib/flags';
import { FlagModal } from './FlagModal';
import { CheckDraw } from './CheckDraw';
import { DeviceMockup } from './device/DeviceMockup';
import { DEVICE_FRAMES, RulerPanel } from './frames/Frames';
import { CANVAS_FRAMES } from './frames/Boards';
import { Gizmo } from './frames/Gizmo';

const BOTH: Mode[] = ['light', 'dark'];

/**
 * Continuously fit the stage subject (device pair, ruler or design board)
 * inside the stage. The stage's CSS padding reserves room for the caption +
 * frame pills, so the subject never collides with them at any window size.
 */
function useStageFit(active: boolean, key: string) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pairRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    if (!active) return;
    const stage = stageRef.current;
    const pair = pairRef.current;
    if (!stage || !pair) return;

    const fit = () => {
      const w = pair.offsetWidth; // offset* ignores the transform — true layout size
      const h = pair.offsetHeight;
      if (!w || !h) return;
      const cs = getComputedStyle(stage);
      const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      setScale(Math.min(1, availW / w, availH / h));
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    ro.observe(pair);
    return () => ro.disconnect();
  }, [active, key]); // the subject changes size between device pair, ruler and board

  return { stageRef, pairRef, scale };
}

export function PreviewView({
  product,
  selected,
  frame,
  onSelect,
  onFrame,
  flagsApi,
}: {
  product: ProductId;
  selected: Asset | null;
  frame: FrameId;
  onSelect: (id: string) => void;
  onFrame: (f: FrameId) => void;
  flagsApi: FlagsApi;
}) {
  const def = productDef(product);
  const fdef = frameDef(frame);
  const paired = selected ? isPaired(selected) : false;
  // The picker browses the selected asset's collection.
  const assets = selected ? assetsOf(product, selected.collection) : [];

  // Single images are previewed on one ground — shared with the library toggle.
  const groundKey = `icarus-ground-${product}`;
  const [ground, setGround] = useState<Mode>(() => readPref<Mode>(groundKey, def.singleMode));
  const pickGround = (m: Mode) => {
    setGround(m);
    writePref(groundKey, m);
  };
  const modes: Mode[] = paired ? BOTH : [ground];

  const { stageRef, pairRef, scale } = useStageFit(selected != null, `${fdef.kind}:${modes.length}`);
  const { flags, flag, unflag } = flagsApi;
  const [flagging, setFlagging] = useState(false);
  const [copied, setCopied] = useState<{ mode: Mode; ok: boolean } | null>(null);
  const activeFlag = selected ? flags[selected.id] : undefined;

  /** Hero-art placement, driven by the on-board gizmo and the panel controls. */
  const [art, setArt] = useState<ArtTransform>(IDENTITY_TRANSFORM);
  const isMoved = art.x !== 0 || art.y !== 0 || art.rot !== 0 || art.scale !== 1;

  // Keyboard driving: arrows step through assets, 1–8 switch frames,
  // [ ] scale, , . rotate, 0 resets the art.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (flagging || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable]') || document.querySelector('.veil')) return;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        if (assets.length === 0) return;
        const dir = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
        const i = Math.max(0, assets.findIndex((a) => a.id === selected?.id));
        onSelect(assets[(i + dir + assets.length) % assets.length].id);
        e.preventDefault();
      } else if (/^[1-9]$/.test(e.key)) {
        const f = FRAMES[Number(e.key) - 1];
        if (f) {
          onFrame(f.id);
          e.preventDefault();
        }
      } else if (e.key === '[' || e.key === ']') {
        const step = e.key === ']' ? 0.05 : -0.05;
        setArt((a) => ({ ...a, scale: Math.min(4, Math.max(0.1, +(a.scale + step).toFixed(2))) }));
        e.preventDefault();
      } else if (e.key === ',' || e.key === '.') {
        const step = e.key === '.' ? 5 : -5;
        setArt((a) => ({ ...a, rot: +(((a.rot + step + 540) % 360) - 180).toFixed(1) }));
        e.preventDefault();
      } else if (e.key === '0') {
        setArt(IDENTITY_TRANSFORM);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [assets, selected, flagging, onSelect, onFrame]);

  // Keep the selected thumb in view as arrows / deep links move it.
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    panelRef.current?.querySelector('.thumb.is-on')?.scrollIntoView({ block: 'nearest' });
  }, [selected?.id]);

  async function copy(mode: Mode) {
    if (!selected) return;
    setCopied({ mode, ok: true }); // optimistic — green lands on the click itself
    try {
      await copyAssetPng(selected, mode);
    } catch {
      setCopied({ mode, ok: false });
    }
    setTimeout(() => setCopied(null), 1600);
  }

  if (!selected) {
    return (
      <div className="preview">
        <div className="stage">
          <div className="stage__empty">
            <p>
              No {def.name} assets yet — drop files into <code>images/{product}/</code>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const thumbGround = paired ? 'light' : ground;

  return (
    <div className="preview">
      <div className="panel" ref={panelRef}>
        <div className="panel__group">
          <div className="panel__label panel__label--row">
            Asset
            <select
              className="panel__select"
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
          </div>
          <div className="thumbs">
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
          {assets.length > 1 && (
            <p className="panel__hint panel__hint--keys">
              <kbd>←</kbd>
              <kbd>→</kbd> browse · <kbd>1</kbd>–<kbd>{FRAMES.length}</kbd> frames · <kbd>[</kbd>
              <kbd>]</kbd> scale · <kbd>0</kbd> reset
            </p>
          )}
        </div>

        <div className="panel__group">
          <div className="panel__name">{selected.name}</div>
          <button className="btn btn--primary" onClick={() => downloadAsset(selected)}>
            <DownloadSimple size={15} />
            Download{paired && selected.light && selected.dark ? ' both' : ''}
          </button>
          {paired ? (
            <div className="panel__row">
              {BOTH.map((m) => {
                const done = copied?.mode === m && copied.ok;
                return (
                  <button
                    key={m}
                    className={`btn btn--ghost ${done ? 'btn--copied' : ''}`}
                    disabled={!selected[m]}
                    title={selected[m] ? `Copy the ${m}-mode PNG to the clipboard` : `No ${m}-mode file`}
                    onClick={() => copy(m)}
                  >
                    {done ? <CheckDraw size={15} /> : <CopySimple size={15} />}
                    {copied?.mode === m ? (copied.ok ? 'Copied!' : 'Failed') : `Copy ${m}`}
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              className={`btn btn--ghost ${copied?.ok ? 'btn--copied' : ''}`}
              title="Copy the PNG to the clipboard"
              onClick={() => copy('light')}
            >
              {copied?.ok ? <CheckDraw size={15} /> : <CopySimple size={15} />}
              {copied ? (copied.ok ? 'Copied!' : 'Failed') : 'Copy PNG'}
            </button>
          )}
          <button
            className={`btn btn--white ${activeFlag ? 'btn--flagged' : ''}`}
            onClick={() => (activeFlag ? unflag(selected.id) : setFlagging(true))}
          >
            <Flag size={15} weight={activeFlag ? 'fill' : 'regular'} />
            {activeFlag ? 'Remove review flag' : 'Flag for review'}
          </button>
          {activeFlag && (
            <p className="panel__hint panel__hint--flag">
              {[activeFlag.by && `Flagged by ${activeFlag.by}`, activeFlag.at].filter(Boolean).join(' · ')}
              {activeFlag.note && (
                <>
                  <br />“{activeFlag.note}”
                </>
              )}
            </p>
          )}
          {paired && (!selected.light || !selected.dark) && (
            <p className="panel__hint panel__hint--warn">
              <Warning size={13} weight="bold" /> No {selected.light ? 'dark' : 'light'}-mode file — both sides show the{' '}
              {selected.light ? 'light' : 'dark'} version.
            </p>
          )}
        </div>

        <div className="panel__group">
          <div className="panel__label panel__label--row">
            Transform
            <button className="panel__reset" disabled={!isMoved} onClick={() => setArt(IDENTITY_TRANSFORM)}>
              <ArrowCounterClockwise size={11} weight="bold" />
              Reset
            </button>
          </div>
          <label className="ctrl">
            <span className="ctrl__key">Scale</span>
            <input
              className="slider"
              type="range"
              min={10}
              max={400}
              step={5}
              value={Math.round(art.scale * 100)}
              onChange={(e) => setArt((a) => ({ ...a, scale: Number(e.target.value) / 100 }))}
            />
            <span className="ctrl__val">{Math.round(art.scale * 100)}%</span>
          </label>
          <label className="ctrl">
            <span className="ctrl__key">Rotate</span>
            <input
              className="slider"
              type="range"
              min={-180}
              max={180}
              step={1}
              value={art.rot}
              onChange={(e) => setArt((a) => ({ ...a, rot: Number(e.target.value) }))}
            />
            <span className="ctrl__val">{art.rot}°</span>
          </label>
          <p className="panel__hint panel__hint--keys">
            {fdef.kind === 'canvas'
              ? 'Drag the art to move · corners scale · stalk rotates'
              : fdef.kind === 'ruler'
                ? 'Icon sizes always show true pixels'
                : 'Product frames place the art themselves — scale and rotation still apply'}
          </p>
        </div>
      </div>

      <div className={`stage stage--${fdef.kind}`} ref={stageRef}>
        <div
          className="stage__pair"
          ref={pairRef}
          style={{ transform: `scale(${scale})`, '--art-scale': art.scale, '--art-rot': `${art.rot}deg` } as CSSProperties}
        >
          {fdef.kind === 'canvas'
            ? (() => {
                const Board = CANVAS_FRAMES[frame as keyof typeof CANVAS_FRAMES];
                return (
                  <Board
                    product={product}
                    art={
                      <Gizmo transform={art} onChange={setArt} stageScale={scale} active>
                        <img src={urlFor(selected, def.boardMode)} alt="" draggable={false} />
                      </Gizmo>
                    }
                  />
                );
              })()
            : modes.map((m) =>
                fdef.kind === 'ruler' ? (
                  <RulerPanel key={m} asset={selected} mode={m} product={product} />
                ) : (
                  <DeviceMockup key={m} mode={m}>
                    {(() => {
                      const Frame = DEVICE_FRAMES[frame as keyof typeof DEVICE_FRAMES];
                      return <Frame asset={selected} mode={m} product={product} />;
                    })()}
                  </DeviceMockup>
                ),
              )}
        </div>

        <div className="stage__caption">
          {fdef.kind === 'canvas' ? (
            <>
              {def.name} social board
              <span className="stage__caption-sep" />
              1:1 · 1080 × 1080
            </>
          ) : (
            <>
              {paired
                ? selected.light && selected.dark
                  ? 'Light + Dark'
                  : `${selected.light ? 'Light' : 'Dark'} only`
                : `${ground === 'light' ? 'Light' : 'Dark'} ground`}
              {fdef.kind === 'device' && (
                <>
                  <span className="stage__caption-sep" />
                  iPhone 15 Pro
                </>
              )}
              {!paired && (
                <span className="seg seg--sm" role="group" aria-label="Preview ground">
                  <button className={ground === 'light' ? 'is-on' : ''} title="Light ground" onClick={() => pickGround('light')}>
                    <Sun size={12} weight={ground === 'light' ? 'fill' : 'regular'} />
                  </button>
                  <button className={ground === 'dark' ? 'is-on' : ''} title="Dark ground" onClick={() => pickGround('dark')}>
                    <Moon size={12} weight={ground === 'dark' ? 'fill' : 'regular'} />
                  </button>
                </span>
              )}
            </>
          )}
        </div>

        <div className="stage__frames">
          {FRAME_GROUPS.map(({ group, frames }) => (
            <div key={group} className="stage__fgroup">
              <span className="stage__flabel">{group}</span>
              {frames.map((f) => (
                <button key={f.id} className={`fpill ${f.id === frame ? 'is-on' : ''}`} onClick={() => onFrame(f.id)}>
                  {f.name}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {flagging && (
        <FlagModal
          asset={selected}
          onClose={() => setFlagging(false)}
          onSubmit={(by, note) => {
            flag(selected.id, by, note);
            setFlagging(false);
          }}
        />
      )}
    </div>
  );
}
