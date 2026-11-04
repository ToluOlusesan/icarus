import { useEffect, useState } from 'react';
import { CloseRegular, Flag1Regular } from '@mingcute/react/core-regular';
import type { Asset } from '../types';
import { thumbFor } from '../lib/catalog';
import { getAuthor, saveAuthor } from '../lib/flags';

export function FlagModal({
  asset,
  onClose,
  onSubmit,
}: {
  asset: Asset;
  onClose: () => void;
  onSubmit: (by: string, note: string) => void;
}) {
  const [by, setBy] = useState(getAuthor);
  const [note, setNote] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function submit() {
    const name = by.trim();
    if (name) saveAuthor(name);
    onSubmit(name, note.trim());
  }

  return (
    <div className="veil" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <button className="modal__close" title="Close" onClick={onClose}>
          <CloseRegular size={16} />
        </button>

        <div className="modal__head">
          <span className="modal__thumb">
            <img src={thumbFor(asset, 'light')} alt="" />
          </span>
          <div>
            <div className="modal__title">Flag for review</div>
            <div className="modal__sub">{asset.name}</div>
          </div>
        </div>

        <label className="field">
          <span className="field__label">Your name</span>
          <input
            value={by}
            onChange={(e) => setBy(e.target.value)}
            placeholder="So the team knows who raised it"
            autoFocus={!by}
          />
        </label>

        <label className="field">
          <span className="field__label">What should be reviewed?</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional — e.g. “edges look muddy at small sizes”"
            rows={3}
            autoFocus={!!by}
          />
        </label>

        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" onClick={submit}>
            <Flag1Regular size={15} />
            Flag asset
          </button>
        </div>
      </div>
    </div>
  );
}
