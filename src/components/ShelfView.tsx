import { useEffect, useMemo, useState } from 'react';
import { Book2Regular, CheckRegular, CopyRegular, DownloadRegular, PaletteRegular, TShirtRegular } from '@mingcute/react/core-regular';
import type { ProductId } from '../types';
import { CATEGORIES, productDef, type BrandCategoryId } from '../lib/products';
import { navigate } from '../lib/router';
import { countDownload, downloadUrl, extOf, formatSize, listEntries, timeAgo, useQuery, type Entry } from '../lib/shelf';
import { downloadFiles } from '../lib/download';
import { ProductHeader } from './ProductHeader';
import { PdfViewer } from './PdfViewer';

const ICON = { merch: TShirtRegular, kits: PaletteRegular, guidelines: Book2Regular } as const;

/** Merch groups, in display order. */
export const MERCH_GROUPS = [
  { id: 'apparel', label: 'Apparel' },
  { id: 'accessories', label: 'Accessories' },
  { id: 'stationery', label: 'Stationery' },
];
export const groupName = (id: string) => MERCH_GROUPS.find((g) => g.id === id)?.label ?? (id ? id[0].toUpperCase() + id.slice(1) : '');

const LEDE: Record<BrandCategoryId, (name: string) => string> = {
  merch: (n) => `Everything we put the ${n} name on, with print-ready artwork and the specs a supplier needs.`,
  kits: (n) => `Logos, colour, type and templates — the building blocks for anything made in ${n}’s brand.`,
  guidelines: (n) => `How ${n} looks and sounds. One document, always the current version.`,
};

const zipName = (product: ProductId, title: string) => `${product}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`;

/** A kit's one-line kind: its file formats. */
const formatsOf = (e: Entry) => [...new Set(e.files.map((f) => extOf(f.name)).filter(Boolean))].slice(0, 4).join(' · ');

/**
 * A brand category as viewers see it. Merch and Kits are a grid with the
 * selected item's details beside it; Guidelines is the current PDF.
 */
export function ShelfView({ product, category, item, assetsHref }: { product: ProductId; category: BrandCategoryId; item?: string; assetsHref: string }) {
  const def = productDef(product);
  const q = useQuery(() => listEntries({ product, category }), [product, category]);
  const entries = q.data ?? [];
  const Icon = ICON[category];
  const label = CATEGORIES.find((c) => c.id === category)!.label;

  return (
    <div className="view browse">
      <ProductHeader product={product} category={category} assetsHref={assetsHref}>
        <p className="phead__lede">{LEDE[category](def.name)}</p>
      </ProductHeader>

      {q.error && !q.data ? (
        <div className="shelf">
          <Icon size={26} />
          <h2>Couldn’t load {label}</h2>
          <p>{q.error}</p>
          <button className="vbtn" onClick={q.reload} style={{ marginTop: 12 }}>
            Try again
          </button>
        </div>
      ) : q.loading && !q.data ? (
        <div className="shelfx">
          <div className="shelfx__grid">
            {[0, 1, 2].map((i) => (
              <div key={i} className="mcard mcard--ghost" />
            ))}
          </div>
        </div>
      ) : entries.length === 0 ? (
        <div className="shelf">
          <Icon size={26} />
          <h2>{label}</h2>
          <p>Nothing here yet. The brand team will publish it here soon.</p>
        </div>
      ) : category === 'guidelines' ? (
        <Guidelines entry={entries[0]} />
      ) : (
        <Catalog product={product} category={category} entries={entries} item={item} />
      )}
    </div>
  );
}

function Guidelines({ entry }: { entry: Entry }) {
  const pdf = entry.files.find((f) => f.type === 'application/pdf');
  if (!pdf) {
    return (
      <div className="shelf">
        <Book2Regular size={26} />
        <h2>{entry.title}</h2>
        <p>The PDF isn’t uploaded yet.</p>
      </div>
    );
  }
  return (
    <div className="guide">
      <PdfViewer
        fileId={pdf.id}
        name={pdf.name}
        updated={new Date(entry.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}
        downloadHref={downloadUrl(pdf)}
        onDownload={() => countDownload(entry.id)}
      />
    </div>
  );
}

function Catalog({ product, category, entries, item }: { product: ProductId; category: BrandCategoryId; entries: Entry[]; item?: string }) {
  const [filter, setFilter] = useState('all');
  useEffect(() => setFilter('all'), [product, category]);
  const groups = category === 'merch' ? MERCH_GROUPS.filter((g) => entries.some((e) => e.group === g.id)) : [];
  const shown = filter === 'all' ? entries : entries.filter((e) => e.group === filter);
  const selected = entries.find((e) => e.id === item) ?? shown[0] ?? entries[0];
  const pick = (id: string) => navigate({ view: 'category', product, category, item: id }, { replace: true });

  const [zipping, setZipping] = useState<number | null>(null);
  async function downloadAll() {
    setZipping(0);
    try {
      const files = [...new Map(entries.flatMap((e) => e.files).map((f) => [f.id, f])).values()];
      await downloadFiles(files, `${product}-${category === 'merch' ? 'merch-artwork' : 'brand-kits'}.zip`, setZipping);
    } finally {
      setZipping(null);
    }
  }

  return (
    <>
      <div className="shelfx__bar">
        <nav className="vfilters" aria-label="Filter">
          {groups.length > 1 &&
            [{ id: 'all', label: 'All' }, ...groups].map((g) => {
              const n = g.id === 'all' ? entries.length : entries.filter((e) => e.group === g.id).length;
              return (
                <button key={g.id} aria-pressed={filter === g.id} className={filter === g.id ? 'is-on' : ''} onClick={() => setFilter(g.id)}>
                  {g.label} <span>{n}</span>
                </button>
              );
            })}
        </nav>
        <button className="vbtn" onClick={downloadAll} disabled={zipping !== null}>
          <DownloadRegular size={15} />
          {zipping !== null ? `Preparing… ${Math.round(zipping * 100)}%` : category === 'merch' ? 'Download all artwork' : 'Download all kits'}
        </button>
      </div>

      <div className="shelfx">
        <section className="shelfx__grid" aria-label="Items">
          {shown.map((e) => (
            <button key={e.id} className={`mcard mcard--${category} ${selected?.id === e.id ? 'is-on' : ''}`} aria-pressed={selected?.id === e.id} onClick={() => pick(e.id)}>
              <span className="mcard__media">
                {e.cover ? (
                  <img src={e.cover.url} alt="" loading="lazy" />
                ) : e.swatches.length ? (
                  <span className="mcard__stripes">
                    {e.swatches.slice(0, 6).map((s) => (
                      <i key={s.hex + s.name} style={{ background: s.hex }} />
                    ))}
                  </span>
                ) : (
                  <span className="mcard__aa">Aa</span>
                )}
              </span>
              <span className="mcard__foot">
                <span className="mcard__text">
                  <b>{e.title}</b>
                  <small>{category === 'merch' ? groupName(e.group) : formatsOf(e)}</small>
                </span>
                {category === 'merch' && (
                  <span className="mcard__dots">
                    {e.swatches.slice(0, 4).map((s) => (
                      <i key={s.hex + s.name} title={s.name} style={{ background: s.hex }} />
                    ))}
                  </span>
                )}
              </span>
            </button>
          ))}
        </section>

        {selected && <Details entry={selected} />}
      </div>
    </>
  );
}

function Details({ entry }: { entry: Entry }) {
  const [shot, setShot] = useState(0);
  useEffect(() => setShot(0), [entry.id]);
  const media = entry.gallery.length ? entry.gallery : entry.cover ? [entry.cover] : [];
  const [busy, setBusy] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 1200);
    return () => clearTimeout(t);
  }, [copied]);

  async function all() {
    setBusy(0);
    try {
      await downloadFiles(entry.files, zipName(entry.product, entry.title), setBusy);
      countDownload(entry.id);
    } finally {
      setBusy(null);
    }
  }

  const isMerch = entry.category === 'merch';
  return (
    <aside className="vpanel" aria-label="Item details">
      {media.length > 1 && (
        <div className="vpanel__media">
          <img src={media[shot]?.url} alt={media[shot]?.name} />
          <div className="vpanel__thumbs">
            {media.map((m, i) => (
              <button key={m.id} className={i === shot ? 'is-on' : ''} onClick={() => setShot(i)} title={m.name}>
                <img src={m.url} alt="" />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="vpanel__head">
        <h2>{entry.title}</h2>
        <span>{isMerch ? groupName(entry.group) : formatsOf(entry)}</span>
      </div>
      {entry.summary && <p className="vpanel__sum">{entry.summary}</p>}

      {entry.swatches.length > 0 && (
        <div className="vpanel__sec">
          <span className="vpanel__label">Colours</span>
          <div className="vchips">
            {entry.swatches.map((s) => (
              <button
                key={s.hex + s.name}
                className="vchip"
                title={`Copy ${s.hex}`}
                onClick={() => navigator.clipboard?.writeText(s.hex).then(() => setCopied(s.hex + s.name))}
              >
                <i style={{ background: s.hex }} />
                {s.name}
                <code>{copied === s.hex + s.name ? <CheckRegular size={12} /> : s.hex}</code>
              </button>
            ))}
          </div>
        </div>
      )}

      {(entry.specs.length > 0 || entry.supplier) && (
        <div className="vpanel__sec">
          <span className="vpanel__label">Specs</span>
          <dl className="vspecs">
            {entry.specs.map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
            {entry.supplier && (
              <div>
                <dt>Supplier</dt>
                <dd>{entry.supplier}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {entry.files.length > 0 && (
        <div className="vpanel__sec">
          <span className="vpanel__label">Files</span>
          {entry.files.map((f) => (
            <a key={f.id} className="vfile" href={downloadUrl(f)} onClick={() => countDownload(entry.id)}>
              <span>
                <b>{f.name}</b>
                <small>
                  {extOf(f.name)} · {formatSize(f.size)}
                </small>
              </span>
              <DownloadRegular size={16} />
            </a>
          ))}
        </div>
      )}

      {entry.files.length > 1 && (
        <button className="vbtn vbtn--white vbtn--block" onClick={all} disabled={busy !== null}>
          {busy !== null ? `Preparing… ${Math.round(busy * 100)}%` : `Download everything for ${entry.title}`}
        </button>
      )}
      <p className="vpanel__stamp">Updated {timeAgo(entry.updatedAt)}</p>
    </aside>
  );
}
