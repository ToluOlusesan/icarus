import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckRegular, CloseRegular } from '@mingcute/react/core-regular';
import { WarningFilled } from '@mingcute/react/core-filled';
import { assetById, baseAssetById, thumbFor } from '../../lib/catalog';
import type { HistoryItem } from '../../lib/shelf';

/** A short confirmation (or error) toast at the bottom of Studio. */
export function useToast() {
  const [msg, setMsg] = useState<{ text: string; n: number; error: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const show = useCallback((text: string, error = false) => {
    clearTimeout(timer.current);
    setMsg((m) => ({ text, n: (m?.n ?? 0) + 1, error }));
    timer.current = setTimeout(() => setMsg(null), error ? 5000 : 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const node: ReactNode = msg ? (
    <div key={msg.n} className={`stoast ${msg.error ? 'stoast--error' : ''}`} role={msg.error ? 'alert' : 'status'}>
      {msg.error ? <WarningFilled size={15} /> : <CheckRegular size={15} />}
      {msg.text}
      <button title="Dismiss" onClick={() => setMsg(null)}>
        <CloseRegular size={13} />
      </button>
    </div>
  ) : null;
  return { show, node };
}
export type Toast = ReturnType<typeof useToast>['show'];

/** An in-page confirm dialog (never window.confirm). */
export function Confirm({
  title,
  body,
  action,
  danger = true,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: ReactNode;
  action: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="veil" onClick={onCancel}>
      <div className="smodal" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <div className="smodal__body">{body}</div>
        <div className="smodal__acts">
          <button className="sbtn" onClick={onCancel}>
            Cancel
          </button>
          <button className={`sbtn ${danger ? 'sbtn--danger' : 'sbtn--white'}`} onClick={onConfirm} autoFocus>
            {action}
          </button>
        </div>
      </div>
    </div>
  );
}

export const LIGHT_GROUND = 'radial-gradient(120% 100% at 50% 0%, #FCFCFD, #EDEEF0)';
export const DARK_GROUND = 'radial-gradient(120% 100% at 50% 0%, #1E1E1E, #050505)';

/** The small art tiles on a History row: before/after renders, a palette, or a PDF. */
export function ChangeThumbs({ h, size = 52 }: { h: HistoryItem; size?: number }) {
  const style = { width: size, height: size };
  if (h.pdf) {
    return (
      <span className="cthumb cthumb--pdf" style={style}>
        PDF
      </span>
    );
  }
  if (h.palette?.length) {
    return (
      <span className="cthumb cthumb--palette" style={style}>
        {h.palette.slice(0, 4).map((hex, i) => (
          <i key={i} style={{ background: hex }} />
        ))}
      </span>
    );
  }
  return (
    <>
      {h.thumbs.map((t, i) => {
        const base = t.baseId ? baseAssetById(t.baseId) : undefined;
        const url = t.url ?? (base ? thumbFor(base, 'light') : undefined);
        if (!url) return null;
        const dark = t.ground === 'dark' || (!!base && !base.light);
        return (
          <span
            key={i}
            className={`cthumb ${t.cover ? 'cthumb--cover' : ''}`}
            style={{ ...style, background: t.cover ? '#111' : dark ? DARK_GROUND : LIGHT_GROUND, opacity: t.faded ? 0.45 : 1 }}
          >
            <img src={url} alt="" />
          </span>
        );
      })}
    </>
  );
}

/** Thumb for a flagged (or any) library asset. */
export function AssetThumb({ id, size = 44 }: { id: string; size?: number }) {
  const a = assetById(id);
  if (!a) return <span className="cthumb" style={{ width: size, height: size, background: '#222' }} />;
  const dark = !a.light;
  return (
    <span className="cthumb" style={{ width: size, height: size, background: dark ? DARK_GROUND : LIGHT_GROUND }}>
      <img src={thumbFor(a, dark ? 'dark' : 'light')} alt="" />
    </span>
  );
}

/** "Added", "Replaced"… from a History title, for the status pill. */
export function changeKind(h: HistoryItem): { label: string; tone: string } {
  if (h.undone) return { label: 'Undone', tone: 'mute' };
  const t = h.title.toLowerCase();
  if (t.includes('replaced')) return { label: 'Replaced', tone: 'blue' };
  if (t.includes('unpublished')) return { label: 'Unpublished', tone: 'mute' };
  if (t.includes('deleted')) return { label: 'Deleted', tone: 'red' };
  if (t.includes('drafted')) return { label: 'Draft', tone: 'mute' };
  if (t.includes('published')) return { label: 'Published', tone: 'green' };
  if (t.includes('added')) return { label: 'Added', tone: 'green' };
  return { label: 'Updated', tone: 'blue' };
}
