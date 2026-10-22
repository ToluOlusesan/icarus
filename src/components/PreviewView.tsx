import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Asset, ArtTransform, FrameId, Mode, ProductId } from '../types';
import { IDENTITY_TRANSFORM } from '../types';
import { FRAMES, FRAME_GROUPS, frameDef } from '../lib/frames';
import { productDef } from '../lib/products';
import { assetsOf, isPaired, urlFor } from '../lib/catalog';
import { useGround } from '../lib/ground';
import { downloadAsset } from '../lib/download';
import { copyAssetPng } from '../lib/images';
import type { FlagsApi } from '../lib/flags';
import { FlagModal } from './FlagModal';
import { PreviewPanel, type View } from './PreviewPanel';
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
  const assets = selected ? assetsOf(product, selected.collection) : [];

  // Single images sit on one ground (shared with the library); pairs can show
  // both themes side by side or either one alone.
  const [ground, setGround] = useGround(product, selected?.collection);
  const [view, setView] = useState<View>('both');
  const modes: Mode[] = paired ? (view === 'both' ? BOTH : [view]) : [ground];

  const { stageRef, pairRef, scale } = useStageFit(selected != null, `${fdef.kind}:${modes.join()}`);
  const { flags, flag, unflag } = flagsApi;
  const [flagging, setFlagging] = useState(false);
  const [copied, setCopied] = useState<{ mode: Mode; ok: boolean } | null>(null);

  /** Hero-art placement, driven by the on-board gizmo and the panel controls. */
  const [art, setArt] = useState<ArtTransform>(IDENTITY_TRANSFORM);

  function step(dir: 1 | -1) {
    if (assets.length === 0) return;
    const i = Math.max(0, assets.findIndex((a) => a.id === selected?.id));
    onSelect(assets[(i + dir + assets.length) % assets.length].id);
  }

  // Keyboard driving: arrows step through assets, 1–8 switch frames,
  // [ ] scale, , . rotate, 0 resets the art.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (flagging || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable]') || document.querySelector('.veil')) return;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        step(e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1);
        e.preventDefault();
      } else if (/^[1-9]$/.test(e.key)) {
        const f = FRAMES[Number(e.key) - 1];
        if (f) {
          onFrame(f.id);
          e.preventDefault();
        }
      } else if (e.key === '[' || e.key === ']') {
        const d = e.key === ']' ? 0.05 : -0.05;
        setArt((a) => ({ ...a, scale: Math.min(4, Math.max(0.1, +(a.scale + d).toFixed(2))) }));
        e.preventDefault();
      } else if (e.key === ',' || e.key === '.') {
        const d = e.key === '.' ? 5 : -5;
        setArt((a) => ({ ...a, rot: +(((a.rot + d + 540) % 360) - 180).toFixed(1) }));
        e.preventDefault();
      } else if (e.key === '0') {
        setArt(IDENTITY_TRANSFORM);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  async function copy(mode: Mode) {
    if (!selected) return;
    setCopied({ mode, ok: true }); // optimistic — green lands on the click itself
    try {
      await copyAssetPng(selected, paired ? mode : ground);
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

  const activeFlag = flags[selected.id];

  return (
    <div className="preview">
      <PreviewPanel
        product={product}
        selected={selected}
        paired={paired}
        frameKind={fdef.kind}
        view={view}
        onView={setView}
        ground={ground}
        onGround={setGround}
        art={art}
        onArt={setArt}
        flag={activeFlag}
        onSelect={onSelect}
        onStep={step}
        onDownload={() => downloadAsset(selected)}
        onCopy={copy}
        copied={copied}
        onFlag={() => (activeFlag ? unflag(selected.id) : setFlagging(true))}
      />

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
                ? modes.length === 2
                  ? 'Light + Dark'
                  : `${modes[0] === 'light' ? 'Light' : 'Dark'} only`
                : `${ground === 'light' ? 'Light' : 'Dark'} ground`}
              {fdef.kind === 'device' && (
                <>
                  <span className="stage__caption-sep" />
                  iPhone 15 Pro
                </>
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
