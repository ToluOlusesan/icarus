import { Upload2Regular } from '@mingcute/react/core-regular';
import { PRODUCTS, productDef, type BrandCategoryId } from '../../lib/products';
import { assetById, findCollection, productCount } from '../../lib/catalog';
import { format } from '../../lib/router';
import { listDrafts, listEntries, listHistory, timeAgo, undoChange, useQuery, type Entry, type HistoryItem } from '../../lib/shelf';
import type { FlagsApi } from '../../lib/flags';
import { ProductTile } from '../ProductTile';
import { AssetThumb, ChangeThumbs, changeKind, LIGHT_GROUND, type Toast } from './ui';

const SHELVES: { id: BrandCategoryId; label: string }[] = [
  { id: 'merch', label: 'Brand Merch' },
  { id: 'kits', label: 'Brand Kits' },
  { id: 'guidelines', label: 'Brand Guidelines' },
];

function shelfState(entries: Entry[], c: BrandCategoryId): { text: string; empty: boolean } {
  const live = entries.filter((e) => e.category === c && e.status === 'published').length;
  const drafts = entries.filter((e) => e.category === c && e.status === 'draft').length;
  if (c === 'guidelines') return live ? { text: 'PDF', empty: false } : { text: drafts ? 'Draft' : 'Empty', empty: !drafts };
  if (!live && !drafts) return { text: 'Empty', empty: true };
  const noun = c === 'merch' ? 'item' : 'kit';
  const parts = [live && `${live} ${noun}${live === 1 ? '' : 's'}`, drafts && `${drafts} draft${drafts === 1 ? '' : 's'}`].filter(Boolean);
  return { text: parts.join(' · '), empty: false };
}

export function StudioHome({ name, flagsApi, toast }: { name: string; flagsApi: FlagsApi; toast: Toast }) {
  const entries = useQuery(() => listEntries({ all: true }), []);
  const history = useQuery(() => listHistory(40), []);
  const drafts = useQuery(() => listDrafts(), []);

  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const first = name.split(' ')[0];

  const flagEntries = Object.entries(flagsApi.flags).sort((a, b) => (b[1].at ?? '').localeCompare(a[1].at ?? ''));
  const myDraft = drafts.data?.drafts.find((d) => d.by === name) ?? drafts.data?.drafts[0];
  const brandDraft = entries.data?.find((e) => e.status === 'draft');
  const last = history.data?.find((h) => !h.undone);

  async function undo(h: HistoryItem) {
    try {
      await undoChange(h.id);
      toast(`Undone: ${h.title}`);
    } catch (e) {
      toast((e as Error).message, true);
    }
  }

  return (
    <div className="spage">
      <header className="spage__head spage__head--row">
        <div>
          <h1>
            {hello}, {first}
          </h1>
          <p>Changes go live as soon as you publish them, and anything can be undone from History.</p>
        </div>
        <a className="sbtn sbtn--white sbtn--lg" href={format({ view: 'admin', page: 'upload' })}>
          <Upload2Regular size={17} />
          Upload assets
        </a>
      </header>

      <section aria-label="Needs a look" className="looks">
        {flagEntries.length > 0 &&
          (() => {
            const [id, f] = flagEntries[0];
            const a = assetById(id);
            return (
              <a className="look" href={format({ view: 'admin', page: 'history' })}>
                <span className="look__kind look__kind--flag">
                  <i />
                  Flagged by viewers{flagEntries.length > 1 && ` · ${flagEntries.length}`}
                </span>
                <span className="look__row">
                  <AssetThumb id={id} />
                  <span className="look__text">
                    <b>
                      {a?.name ?? id.split('/').pop()} · {a ? productDef(a.product).name : ''}
                    </b>
                    <small>{f.note ? `“${f.note}”` : `Flagged ${f.at ? timeAgo(f.at) : ''}`}</small>
                  </span>
                </span>
              </a>
            );
          })()}

        {myDraft ? (
          <a className="look" href={format({ view: 'admin', page: 'upload', item: myDraft.id })}>
            <span className="look__kind">
              <i />
              {myDraft.by === name ? 'Your draft' : `${myDraft.by}’s draft`}
            </span>
            <span className="look__row">
              {(() => {
                const it = myDraft.items[0];
                const f = it && (drafts.data!.files[it.light ?? ''] ?? drafts.data!.files[it.dark ?? '']);
                return (
                  <span className="cthumb" style={{ width: 44, height: 44, background: LIGHT_GROUND }}>
                    {f?.thumb && <img src={f.thumb} alt="" />}
                  </span>
                );
              })()}
              <span className="look__text">
                <b>
                  {myDraft.items.length === 1 ? myDraft.items[0].name : `${myDraft.items.length} assets`} · {productDef(myDraft.product).name}
                </b>
                <small>
                  {myDraft.paired && myDraft.items.some((i) => !i.dark)
                    ? `Waiting on ${myDraft.items.filter((i) => !i.dark).length === 1 ? 'its dark twin' : 'dark twins'}`
                    : `Saved ${timeAgo(myDraft.updatedAt)}, not published`}
                </small>
              </span>
            </span>
          </a>
        ) : brandDraft ? (
          <a className="look" href={format({ view: 'admin', page: 'brand', product: brandDraft.product, category: brandDraft.category, item: brandDraft.id })}>
            <span className="look__kind">
              <i />
              Draft
            </span>
            <span className="look__row">
              <span className="cthumb" style={{ width: 44, height: 44, background: '#111' }}>
                {brandDraft.cover && <img src={brandDraft.cover.url} alt="" />}
              </span>
              <span className="look__text">
                <b>
                  {brandDraft.title} · {productDef(brandDraft.product).name}
                </b>
                <small>Not on the site yet</small>
              </span>
            </span>
          </a>
        ) : null}

        {last && (
          <div className="look">
            <span className="look__kind look__kind--ok">
              <i />
              Last change
            </span>
            <span className="look__row">
              <span className="look__thumbs">
                <ChangeThumbs h={{ ...last, thumbs: last.thumbs.filter((t) => !t.faded).slice(0, 1) }} size={44} />
              </span>
              <span className="look__text">
                <b>{last.title}</b>
                <small>
                  by {last.by}, {timeAgo(last.at)}
                </small>
              </span>
              <button className="sbtn sbtn--sm" onClick={() => undo(last)}>
                Undo
              </button>
            </span>
          </div>
        )}

        {!flagEntries.length && !myDraft && !brandDraft && !last && (
          <div className="look look--calm">
            <span className="look__kind look__kind--ok">
              <i />
              All clear
            </span>
            <span className="look__text">
              <b>No flags, drafts or changes yet.</b>
              <small>Upload something to get started.</small>
            </span>
          </div>
        )}
      </section>

      <section aria-labelledby="products-h" className="ssec">
        <h2 id="products-h">Products</h2>
        <div className="pslab">
          {PRODUCTS.map((p) => {
            const mine = (entries.data ?? []).filter((e) => e.product === p.id);
            return (
              <div key={p.id} className="pcell">
                <div className="pcell__head">
                  <ProductTile product={p.id} size={44} />
                  <span>
                    <b>{p.name}</b>
                    <small>{productCount(p.id)} 3D assets live</small>
                  </span>
                </div>
                <div className="pcell__rows">
                  <a href={format({ view: 'library', product: p.id })}>
                    <span>3D assets</span>
                    <span className="pcell__state">{productCount(p.id)} live</span>
                  </a>
                  {SHELVES.map((s) => {
                    const st = shelfState(mine, s.id);
                    return (
                      <a key={s.id} href={format({ view: 'admin', page: 'brand', product: p.id, category: s.id })}>
                        <span>{s.label}</span>
                        <span className={`pcell__state ${st.empty ? 'is-empty' : ''}`}>{entries.data ? st.text : '…'}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="activity-h" className="ssec">
        <div className="ssec__head">
          <h2 id="activity-h">Recent changes</h2>
          <a href={format({ view: 'admin', page: 'history' })}>All history</a>
        </div>
        <div className="stable">
          <div className="stable__inner">
            <div className="stable__row stable__row--head">
              <span>Asset</span>
              <span>Where</span>
              <span>Change</span>
              <span>By</span>
              <span>When</span>
            </div>
            {(history.data ?? []).slice(0, 8).map((h) => {
              const k = changeKind(h);
              return (
                <a key={h.id} className="stable__row" href={format({ view: 'admin', page: 'history' })}>
                  <span className="stable__asset">
                    <span className="stable__thumb">
                      <ChangeThumbs h={{ ...h, thumbs: h.thumbs.filter((t) => !t.faded).slice(0, 1) }} size={40} />
                    </span>
                    <b>{h.title}</b>
                  </span>
                  <span className="stable__dim">{h.where}</span>
                  <span>
                    <span className={`spill spill--${k.tone}`}>{k.label}</span>
                  </span>
                  <span className="stable__dim">{h.by}</span>
                  <span className="stable__faint">{timeAgo(h.at)}</span>
                </a>
              );
            })}
            {history.data && history.data.length === 0 && <p className="s-empty stable__none">Nothing has changed yet. Uploads, edits and undos will show up here.</p>}
          </div>
        </div>
      </section>
    </div>
  );
}

/** Label for a 3D collection, for upload summaries. */
export const collectionLabel = (product: Parameters<typeof findCollection>[0], id: string) => findCollection(product, id)?.label ?? id;
