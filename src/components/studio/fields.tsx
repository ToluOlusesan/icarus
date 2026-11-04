import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { AddRegular, ArrowDownRegular, ArrowUpRegular, CloseRegular, LeftRegular, Upload2Regular } from '@mingcute/react/core-regular';
import { extOf, formatSize, isImage, uploadFile, type FileRef, type Spec, type Swatch } from '../../lib/shelf';

/* ---------- drop zone with upload progress ---------- */

interface Pending {
  key: number;
  name: string;
  progress: number;
  error?: string;
}
let pendingKey = 0;

export function Dropzone({
  accept,
  multiple,
  label,
  hint,
  compact,
  big,
  asset,
  onFiles,
  onBusy,
}: {
  accept?: string;
  multiple?: boolean;
  label: ReactNode;
  hint?: ReactNode;
  compact?: boolean;
  big?: boolean;
  /** run the 3D-library compression + thumbnail */
  asset?: boolean;
  onFiles: (files: FileRef[]) => void;
  onBusy?: (delta: number) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const onFilesRef = useRef(onFiles);
  onFilesRef.current = onFiles;

  async function take(list: FileList | null) {
    if (!list?.length) return;
    let files = [...list];
    if (accept) {
      const ok = accept.split(',').map((a) => a.trim());
      files = files.filter((f) => ok.some((a) => (a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : f.type === a)));
    }
    if (!multiple) files = files.slice(0, 1);
    if (!files.length) return;
    const jobs = files.map((f) => ({ key: ++pendingKey, name: f.name, progress: 0, file: f }));
    setPending((p) => [...p, ...jobs.map(({ file: _, ...j }) => j)]);
    onBusy?.(jobs.length);
    const done: { i: number; ref: FileRef }[] = [];
    await Promise.all(
      jobs.map(async (j, i) => {
        try {
          const ref = await uploadFile(j.file, (p) => setPending((xs) => xs.map((x) => (x.key === j.key ? { ...x, progress: p } : x))), { asset });
          done.push({ i, ref });
          setPending((xs) => xs.filter((x) => x.key !== j.key));
        } catch (e) {
          setPending((xs) => xs.map((x) => (x.key === j.key ? { ...x, error: (e as Error).message } : x)));
        } finally {
          onBusy?.(-1);
        }
      }),
    );
    if (done.length) onFilesRef.current(done.sort((a, b) => a.i - b.i).map((d) => d.ref));
  }

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    take(e.dataTransfer.files);
  };

  return (
    <div className={`dz-wrap ${compact ? 'dz-wrap--compact' : ''}`}>
      <button
        type="button"
        className={`dz ${over ? 'is-over' : ''} ${compact ? 'dz--compact' : ''} ${big ? 'dz--big' : ''}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        {!big && <Upload2Regular size={compact ? 15 : 18} />}
        <span className="dz__label">{label}</span>
        {hint && <span className="dz__hint">{hint}</span>}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = '';
        }}
      />
      {pending.length > 0 && (
        <ul className="pending">
          {pending.map((p) => (
            <li key={p.key} className={p.error ? 'is-error' : ''}>
              <span className="pending__name">{p.name}</span>
              {p.error ? (
                <>
                  <span className="pending__err">{p.error}</span>
                  <button title="Dismiss" onClick={() => setPending((xs) => xs.filter((x) => x.key !== p.key))}>
                    <CloseRegular size={12} />
                  </button>
                </>
              ) : (
                <span className="pending__bar">
                  <i style={{ width: `${Math.round(p.progress * 100)}%` }} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const move = <T,>(xs: T[], i: number, d: number) => {
  const out = [...xs];
  [out[i], out[i + d]] = [out[i + d], out[i]];
  return out;
};

/** Image tiles, reorderable; the first is the cover. */
export function PhotoGrid({ files, onChange }: { files: FileRef[]; onChange: (f: FileRef[]) => void }) {
  if (!files.length) return null;
  return (
    <div className="fgrid">
      {files.map((f, i) => (
        <div key={f.id + i} className="fgrid__item">
          <img src={f.url} alt={f.name} />
          {i === 0 && <span className="fgrid__cover">Cover</span>}
          <div className="fgrid__acts">
            <button title="Move earlier" disabled={i === 0} onClick={() => onChange(move(files, i, -1))}>
              <LeftRegular size={13} />
            </button>
            <button title="Remove" onClick={() => onChange(files.filter((_, j) => j !== i))}>
              <CloseRegular size={13} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Download files: renamable, reorderable, removable. */
export function FileList({ files, onChange, empty = 'No files yet.' }: { files: FileRef[]; onChange: (f: FileRef[]) => void; empty?: string }) {
  if (!files.length) return <p className="s-empty">{empty}</p>;
  return (
    <ul className="flist">
      {files.map((f, i) => (
        <li key={f.id + i}>
          <span className="flist__thumb">{isImage(f) ? <img src={f.url} alt="" /> : <span>{extOf(f.name).slice(0, 4) || 'FILE'}</span>}</span>
          <input className="flist__name" value={f.name} onChange={(e) => onChange(files.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} title="Download name" />
          <span className="flist__size">{formatSize(f.size)}</span>
          <span className="flist__acts">
            <button title="Move up" disabled={i === 0} onClick={() => onChange(move(files, i, -1))}>
              <ArrowUpRegular size={13} />
            </button>
            <button title="Move down" disabled={i === files.length - 1} onClick={() => onChange(move(files, i, 1))}>
              <ArrowDownRegular size={13} />
            </button>
            <button title="Remove" onClick={() => onChange(files.filter((_, j) => j !== i))}>
              <CloseRegular size={13} />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function SwatchRows({ swatches, onChange }: { swatches: Swatch[]; onChange: (s: Swatch[]) => void }) {
  const upd = (i: number, patch: Partial<Swatch>) => onChange(swatches.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <div className="kv">
      {swatches.map((s, i) => {
        const valid = /^#[0-9a-f]{6}$/i.test(s.hex);
        return (
          <div key={i} className="kv__row kv__row--swatch">
            <label className="kv__color" style={{ background: valid ? s.hex : 'transparent' }} title="Pick a colour">
              <input type="color" value={valid ? s.hex : '#000000'} onChange={(e) => upd(i, { hex: e.target.value.toUpperCase() })} />
            </label>
            <input value={s.name} onChange={(e) => upd(i, { name: e.target.value })} placeholder="Colour name" aria-label="Colour name" />
            <input value={s.hex} onChange={(e) => upd(i, { hex: e.target.value.trim().toUpperCase() })} placeholder="#000000" aria-label="Hex value" className={`kv__hex ${valid ? '' : 'is-bad'}`} maxLength={7} />
            <button title="Remove colour" onClick={() => onChange(swatches.filter((_, j) => j !== i))}>
              <CloseRegular size={13} />
            </button>
          </div>
        );
      })}
      <button className="kv__add" onClick={() => onChange([...swatches, { name: '', hex: '#' }])}>
        <AddRegular size={14} /> Add colour
      </button>
    </div>
  );
}

export function SpecRows({ specs, onChange }: { specs: Spec[]; onChange: (s: Spec[]) => void }) {
  const upd = (i: number, patch: Partial<Spec>) => onChange(specs.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <div className="kv">
      {specs.map((s, i) => (
        <div key={i} className="kv__row">
          <input value={s.label} onChange={(e) => upd(i, { label: e.target.value })} placeholder="e.g. Sizes" className="kv__label" aria-label="Spec name" />
          <input value={s.value} onChange={(e) => upd(i, { value: e.target.value })} placeholder="e.g. XS – 3XL" aria-label="Spec value" />
          <button title="Remove" onClick={() => onChange(specs.filter((_, j) => j !== i))}>
            <CloseRegular size={13} />
          </button>
        </div>
      ))}
      <button className="kv__add" onClick={() => onChange([...specs, { label: '', value: '' }])}>
        <AddRegular size={14} /> Add spec
      </button>
    </div>
  );
}
