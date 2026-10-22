import { CheckCircle, Eye } from '@phosphor-icons/react';
import type { ProductId } from '../types';
import { assetsOf, findCollection, groupLabel, thumbFor } from '../lib/catalog';
import { productDef } from '../lib/products';
import type { FlagsApi } from '../lib/flags';

/** The triage queue: every flagged asset in this product, with its note. */
export function ReviewView({
  product,
  flagsApi,
  onPreview,
}: {
  product: ProductId;
  flagsApi: FlagsApi;
  onPreview: (id: string) => void;
}) {
  const { flags, unflag } = flagsApi;
  const flagged = assetsOf(product)
    .filter((a) => flags[a.id])
    .sort((a, b) => (flags[b.id].at ?? '').localeCompare(flags[a.id].at ?? ''));
  const ground = productDef(product).singleMode;

  return (
    <div className="view review">
      <header className="review__head">
        <h1 className="view__title">Review</h1>
        <p className="view__lede">
          {flagged.length === 0 ? (
            'Nothing waiting on a decision.'
          ) : (
            <>
              <b>{flagged.length} asset{flagged.length === 1 ? '' : 's'}</b> flagged in {productDef(product).name} — resolve
              each once it’s been looked at.
            </>
          )}
        </p>
      </header>

      {flagged.length === 0 ? (
        <div className="empty">
          <h3>The queue is clear</h3>
          <p>Flag an asset from the Library or Preview and it lands here for triage.</p>
        </div>
      ) : (
        <div className="rlist">
          {flagged.map((a) => {
            const f = flags[a.id];
            const where = [findCollection(product, a.collection)?.label, groupLabel(a)].filter(Boolean).join(' · ');
            return (
              <article key={a.id} className="rrow">
                <span className={`rrow__thumb rrow__thumb--${a.light && a.dark ? 'light' : ground}`}>
                  <img src={thumbFor(a, 'light')} alt="" loading="lazy" decoding="async" />
                </span>
                <div className="rrow__body">
                  <div className="rrow__name">
                    {a.name}
                    <span className="rrow__meta">
                      {[where, f.by && `flagged by ${f.by}`, f.at].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {f.note ? (
                    <p className="rrow__note">“{f.note}”</p>
                  ) : (
                    <p className="rrow__note rrow__note--none">No note left.</p>
                  )}
                </div>
                <div className="rrow__actions">
                  <button className="btn btn--ghost" onClick={() => onPreview(a.id)}>
                    <Eye size={15} />
                    Preview
                  </button>
                  <button className="btn btn--white" onClick={() => unflag(a.id)}>
                    <CheckCircle size={15} weight="bold" />
                    Resolve
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
