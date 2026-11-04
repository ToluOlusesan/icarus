import { useState } from 'react';
import { productDef } from '../../lib/products';
import { assetById, findCollection, groupLabel } from '../../lib/catalog';
import { format, navigate } from '../../lib/router';
import { clockTime, dayLabel, listHistory, timeAgo, undoChange, useQuery, type HistoryItem } from '../../lib/shelf';
import type { FlagsApi } from '../../lib/flags';
import { setUploadPrefill } from './Upload';
import { AssetThumb, ChangeThumbs, type Toast } from './ui';

/** Every change, newest first, with undo. Viewer flags sit alongside. */
export function History({ flagsApi, toast }: { flagsApi: FlagsApi; toast: Toast }) {
  const q = useQuery(() => listHistory(300), []);
  const [busy, setBusy] = useState<string | null>(null);

  const days: { label: string; items: HistoryItem[] }[] = [];
  for (const h of q.data ?? []) {
    const label = dayLabel(h.at);
    const last = days[days.length - 1];
    if (last?.label === label) last.items.push(h);
    else days.push({ label, items: [h] });
  }

  async function toggle(h: HistoryItem) {
    setBusy(h.id);
    try {
      await undoChange(h.id, h.undone);
      toast(h.undone ? `Redone: ${h.title}` : `Undone: ${h.title} — the previous version is back`);
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(null);
    }
  }

  const flags = Object.entries(flagsApi.flags).sort((a, b) => (b[1].at ?? '').localeCompare(a[1].at ?? ''));

  return (
    <div className="spage">
      <header className="spage__head">
        <h1>History</h1>
        <p>Every change, newest first. Undo puts the previous version back in the library straight away.</p>
      </header>

      <div className="spage__cols">
        <section className="spage__main hist" aria-label="Changes">
          {q.loading && !q.data && <div className="hrow hrow--ghost" />}
          {q.data?.length === 0 && (
            <div className="scard">
              <p className="s-empty">Nothing has changed yet. Uploads, edits and publishes from Studio show up here, each with an Undo.</p>
            </div>
          )}
          {days.map((d) => (
            <div key={d.label} className="hist__day">
              <span className="hist__label">{d.label}</span>
              {d.items.map((h) => {
                const when = d.label === 'Today' ? timeAgo(h.at) : clockTime(h.at);
                const href =
                  h.kind === 'entry' && h.product && h.category
                    ? format({ view: 'admin', page: 'brand', product: h.product, category: h.category, item: h.entryId })
                    : h.product
                      ? format({ view: 'library', product: h.product })
                      : undefined;
                return (
                  <article key={h.id} className={`hrow ${h.undone ? 'is-undone' : ''}`}>
                    <div className="hrow__thumbs">
                      <ChangeThumbs h={h} />
                    </div>
                    <div className="hrow__text">
                      {href ? (
                        <a href={href}>
                          <b>{h.title}</b>
                        </a>
                      ) : (
                        <b>{h.title}</b>
                      )}
                      <span>
                        {h.where} · {h.by}, {when}
                      </span>
                      {h.note && <q>{h.note}</q>}
                    </div>
                    <span className="hrow__acts">
                      {h.undone && <span className="hrow__undone">Undone{h.undoneBy ? ` by ${h.undoneBy}` : ''}</span>}
                      <button className="sbtn" disabled={busy === h.id} onClick={() => toggle(h)}>
                        {h.undone ? 'Redo' : 'Undo'}
                      </button>
                    </span>
                  </article>
                );
              })}
            </div>
          ))}
        </section>

        <aside className="scard spage__aside flags" aria-labelledby="flags-h">
          <h2 id="flags-h">
            <i />
            Flags from viewers
          </h2>
          <p>Anyone viewing the library can flag an asset with a note. Whoever is in Studio fixes it or clears it.</p>
          {flags.length === 0 && <p className="s-empty">No flags right now.</p>}
          {flags.map(([id, f]) => {
            const a = assetById(id);
            const where = a ? [productDef(a.product).name, findCollection(a.product, a.collection)?.label, groupLabel(a)].filter(Boolean).join(' · ') : id;
            return (
              <div key={id} className="flag">
                <div className="flag__head">
                  <AssetThumb id={id} size={48} />
                  <span>
                    <b>{a?.name ?? id.split('/').pop()}</b>
                    <small>{where}</small>
                  </span>
                </div>
                {f.note && <p className="flag__note">“{f.note}”</p>}
                <span className="flag__by">
                  {f.by || 'Someone'}
                  {f.at && `, ${timeAgo(f.at)}`}
                </span>
                <div className="flag__acts">
                  {a && (
                    <button
                      className="sbtn sbtn--white"
                      onClick={() => {
                        setUploadPrefill({ product: a.product, collection: a.collection, group: a.group, stem: id.split('/').pop()!, name: a.name });
                        navigate({ view: 'admin', page: 'upload' });
                      }}
                    >
                      Replace file
                    </button>
                  )}
                  <button
                    className="sbtn"
                    onClick={() => {
                      flagsApi.unflag(id);
                      toast('Flag cleared');
                    }}
                  >
                    Clear flag
                  </button>
                </div>
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
