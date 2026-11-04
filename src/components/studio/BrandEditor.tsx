import { useEffect, useMemo, useRef, useState } from 'react';
import { AddRegular, DeleteRegular, DownRegular } from '@mingcute/react/core-regular';
import type { ProductId } from '../../types';
import { PRODUCTS, productDef, type BrandCategoryId } from '../../lib/products';
import { format, navigate } from '../../lib/router';
import {
  createEntry,
  deleteEntry,
  extOf,
  listEntries,
  publishShelf,
  timeAgo,
  updateEntry,
  uploadFile,
  useQuery,
  type Entry,
  type EntryDraft,
  type FileRef,
} from '../../lib/shelf';
import { ProductTile } from '../ProductTile';
import { MERCH_GROUPS, groupName } from '../ShelfView';
import { pdfCover } from '../PdfViewer';
import { Dropzone, FileList, PhotoGrid, SpecRows, SwatchRows } from './fields';
import { Confirm, type Toast } from './ui';

const TABS: { id: BrandCategoryId; label: string }[] = [
  { id: 'merch', label: 'Brand Merch' },
  { id: 'kits', label: 'Brand Kits' },
  { id: 'guidelines', label: 'Brand Guidelines' },
];

const blank = (product: ProductId, category: BrandCategoryId): EntryDraft => ({
  product,
  category,
  title: '',
  summary: '',
  body: '',
  status: 'draft',
  cover: null,
  gallery: [],
  files: [],
  swatches: [],
  specs:
    category === 'merch'
      ? [
          { label: 'Print method', value: '' },
          { label: 'Print area', value: '' },
          { label: 'Sizes', value: '' },
          { label: 'Material', value: '' },
        ]
      : [],
  tags: [],
  group: category === 'merch' ? 'apparel' : '',
  supplier: '',
});

const toDraft = (e: Entry): EntryDraft => ({
  product: e.product,
  category: e.category,
  title: e.title,
  summary: e.summary,
  body: e.body,
  status: e.status,
  cover: e.cover,
  gallery: e.gallery,
  files: e.files,
  swatches: e.swatches,
  specs: e.specs,
  tags: e.tags,
  group: e.group ?? '',
  supplier: e.supplier ?? '',
});

export function BrandEditor({ product, category, item, toast }: { product: ProductId; category: BrandCategoryId; item?: string; toast: Toast }) {
  const q = useQuery(() => listEntries({ product, all: true }), [product]);
  const all = q.data ?? [];
  const shelf = all.filter((e) => e.category === category).sort((a, b) => a.order - b.order);
  const drafts = shelf.filter((e) => e.status === 'draft').length;
  const [menu, setMenu] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const go = (patch: { product?: ProductId; category?: BrandCategoryId; item?: string }, replace = false) =>
    navigate({ view: 'admin', page: 'brand', product, category, item, ...patch }, { replace });

  const tabCount = (c: BrandCategoryId) => {
    const xs = all.filter((e) => e.category === c);
    if (c === 'guidelines') return xs.some((e) => e.files.some((f) => f.type === 'application/pdf')) ? 'PDF' : 'Empty';
    const d = xs.filter((e) => e.status === 'draft').length;
    return d ? `${d} draft${d === 1 ? '' : 's'}` : String(xs.length);
  };

  async function publishAll() {
    setPublishing(true);
    try {
      const n = await publishShelf(product, category);
      toast(n ? `${n} draft${n === 1 ? '' : 's'} published — live on the site` : 'Nothing to publish');
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setPublishing(false);
    }
  }

  const selected = item === 'new' ? null : shelf.find((e) => e.id === item) ?? shelf[0] ?? null;
  const isNew = item === 'new' || (!selected && q.data);

  return (
    <div className="spage">
      <header className="spage__head spage__head--row">
        <div className="bhead">
          <div className="pswitch">
            <button className="pswitch__btn" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
              <ProductTile product={product} size={24} />
              {productDef(product).name}
              <DownRegular size={14} />
            </button>
            {menu && (
              <div className="pswitch__menu" role="menu">
                {PRODUCTS.map((p) => (
                  <button
                    key={p.id}
                    role="menuitem"
                    className={p.id === product ? 'is-on' : ''}
                    onClick={() => {
                      setMenu(false);
                      go({ product: p.id, item: undefined });
                    }}
                  >
                    <ProductTile product={p.id} size={22} />
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <h1>Brand categories</h1>
        </div>
        <div className="bhead__acts">
          <a className="sbtn sbtn--lg" href={format({ view: 'category', product, category })} target="_blank" rel="noreferrer">
            See it on the site
          </a>
          {category !== 'guidelines' && (
            <button className="sbtn sbtn--white sbtn--lg" onClick={publishAll} disabled={publishing || !drafts}>
              {publishing ? 'Publishing…' : drafts ? `Publish changes (${drafts})` : 'All published'}
            </button>
          )}
        </div>
      </header>

      <nav className="btabs" aria-label="Brand category">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === category ? 'is-on' : ''} aria-pressed={t.id === category} onClick={() => go({ category: t.id, item: undefined })}>
            {t.label}
            <span>{q.data ? tabCount(t.id) : '…'}</span>
          </button>
        ))}
      </nav>

      {category === 'guidelines' ? (
        <GuidelinesPanel product={product} entry={shelf[0] ?? null} toast={toast} />
      ) : (
        <div className="spage__cols spage__cols--brand">
          <section className="bgrid" aria-label={category === 'merch' ? 'Merch items' : 'Kits'}>
            {shelf.map((e) => (
              <button key={e.id} className={`bcard ${selected?.id === e.id && !isNew ? 'is-on' : ''}`} onClick={() => go({ item: e.id }, true)}>
                <span className={`bcard__art ${category === 'merch' ? 'bcard__art--tall' : ''}`}>
                  {e.cover ? (
                    <img src={e.cover.url} alt="" />
                  ) : e.swatches.length ? (
                    <span className="bcard__stripes">
                      {e.swatches.slice(0, 6).map((s, i) => (
                        <i key={i} style={{ background: s.hex }} />
                      ))}
                    </span>
                  ) : (
                    <span className="bcard__aa">{category === 'merch' ? '[Product photo]' : 'Aa'}</span>
                  )}
                </span>
                <span className="bcard__text">
                  <b>{e.title}</b>
                  <small>
                    {category === 'merch' ? `${groupName(e.group) || 'Merch'} · ${e.files.length} file${e.files.length === 1 ? '' : 's'}` : [...new Set(e.files.map((f) => extOf(f.name)))].slice(0, 3).join(' · ') || 'No files yet'}
                    {e.status === 'draft' && ' · Draft'}
                    {selected?.id === e.id && !isNew && ' · Editing'}
                  </small>
                </span>
              </button>
            ))}
            <button className={`bcard bcard--new ${isNew ? 'is-on' : ''}`} onClick={() => go({ item: 'new' }, true)}>
              <AddRegular size={20} />
              {category === 'merch' ? 'New merch item' : 'New kit'}
            </button>
          </section>

          {q.data && (
            <EntryPanel
              key={isNew ? `new-${product}-${category}` : selected!.id}
              product={product}
              category={category}
              entry={isNew ? null : selected}
              toast={toast}
              onSaved={(e) => go({ item: e.id }, true)}
              onDeleted={() => go({ item: undefined }, true)}
            />
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- one merch item or kit ---------- */

function EntryPanel({
  product,
  category,
  entry,
  toast,
  onSaved,
  onDeleted,
}: {
  product: ProductId;
  category: BrandCategoryId;
  entry: Entry | null;
  toast: Toast;
  onSaved: (e: Entry) => void;
  onDeleted: () => void;
}) {
  const initial = useMemo(() => (entry ? toDraft(entry) : blank(product, category)), [entry?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [d, setD] = useState<EntryDraft>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const dirty = JSON.stringify(d) !== saved;
  const set = <K extends keyof EntryDraft>(k: K, v: EntryDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const merch = category === 'merch';
  const live = entry?.status === 'published';

  // keep the panel in step if someone else (or an undo) changes it
  useEffect(() => {
    if (!entry || dirty) return;
    const fresh = toDraft(entry);
    if (JSON.stringify(fresh) !== saved) {
      setD(fresh);
      setSaved(JSON.stringify(fresh));
    }
  }, [entry]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  async function save(status?: EntryDraft['status']) {
    if (!d.title.trim()) return toast('Give it a name first.', true);
    if (uploads) return toast('Wait for the uploads to finish.', true);
    setSaving(true);
    // merch: the first photo is the card's cover
    const next = { ...d, ...(status && { status }), ...(merch && { cover: d.gallery[0] ?? null }) };
    try {
      const out = entry ? await updateEntry(entry.id, next) : await createEntry(next);
      const nd = toDraft(out);
      setD(nd);
      setSaved(JSON.stringify(nd));
      toast(status === 'published' && !live ? `${out.title} is live on the site` : status === 'draft' && live ? `${out.title} unpublished` : entry ? 'Saved' : 'Draft created');
      onSaved(out);
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setSaving(false);
    }
  }

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const busy = (n: number) => setUploads((u) => u + n);

  return (
    <section className="scard bpanel" aria-label="Edit">
      <div className="bpanel__head">
        <input className="bpanel__title" value={d.title} onChange={(e) => set('title', e.target.value)} placeholder={merch ? 'Item name, e.g. Hoodie' : 'Kit name, e.g. Colour palette'} aria-label="Name" autoFocus={!entry} />
        <span className={`spill ${live ? 'spill--green' : 'spill--mute'}`}>{entry ? (live ? 'Live' : 'Draft') : 'New'}</span>
      </div>
      {dirty && <span className="dot dot--warn">Unsaved changes</span>}

      <label className="sfield">
        <span>Description on the site</span>
        <textarea rows={2} value={d.summary} onChange={(e) => set('summary', e.target.value)} placeholder={merch ? 'What it is, and where it’s used' : 'What’s inside and who it’s for'} />
      </label>

      {merch && (
        <div className="sfield">
          <span>Kind</span>
          <div className="choice__row">
            {MERCH_GROUPS.map((g) => (
              <button key={g.id} className={`opt opt--sm ${d.group === g.id ? 'is-on' : ''}`} aria-pressed={d.group === g.id} onClick={() => set('group', g.id)}>
                {g.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="sfield">
        <span>{merch ? 'Photos — front, back, in use (the first is the cover)' : 'Cover image (optional)'}</span>
        {merch ? (
          <>
            <PhotoGrid files={d.gallery} onChange={(g) => set('gallery', g)} />
            <Dropzone accept="image/*" multiple compact label="Add photos" onFiles={(f) => set('gallery', [...d.gallery, ...f])} onBusy={busy} />
          </>
        ) : d.cover ? (
          <>
            <PhotoGrid files={[d.cover]} onChange={(g) => set('cover', g[0] ?? null)} />
          </>
        ) : (
          <Dropzone accept="image/*" compact label="Add a cover" onFiles={(f) => set('cover', f[0])} onBusy={busy} />
        )}
      </div>

      <div className="sfield">
        <span>Colours</span>
        <SwatchRows swatches={d.swatches} onChange={(s) => set('swatches', s)} />
      </div>

      <div className="sfield">
        <span>{merch ? 'Print-ready artwork and files' : 'Downloads'}</span>
        <FileList files={d.files} onChange={(f) => set('files', f)} empty={merch ? 'PDF / AI / SVG artwork, mockups…' : 'ASE swatches, PDF sheets, fonts, templates…'} />
        <div className="choice__row">
          <Dropzone multiple compact label="Attach a file" onFiles={(f) => set('files', [...d.files, ...f])} onBusy={busy} />
          {merch && d.gallery.some((g) => !d.files.some((f) => f.id === g.id)) && (
            <button className="sbtn sbtn--sm" onClick={() => set('files', [...d.files, ...d.gallery.filter((g) => !d.files.some((f) => f.id === g.id))])}>
              Add photos as mockups
            </button>
          )}
        </div>
      </div>

      <div className="sfield">
        <span>Specs</span>
        <SpecRows specs={d.specs} onChange={(s) => set('specs', s)} />
      </div>

      {merch && (
        <label className="sfield">
          <span>Supplier</span>
          <input value={d.supplier} onChange={(e) => set('supplier', e.target.value)} placeholder="Who makes it, contact, last order" />
        </label>
      )}

      <div className="bpanel__acts">
        {live ? (
          <>
            <button className="sbtn sbtn--white" disabled={saving || !dirty} onClick={() => save()}>
              {saving ? 'Saving…' : 'Save — goes live now'}
            </button>
            <button className="sbtn" disabled={saving} onClick={() => save('draft')}>
              Unpublish
            </button>
          </>
        ) : (
          <>
            <button className="sbtn sbtn--white" disabled={saving} onClick={() => save('published')}>
              {saving ? 'Saving…' : 'Publish'}
            </button>
            <button className="sbtn" disabled={saving || (!dirty && !!entry)} onClick={() => save()}>
              Save draft
            </button>
          </>
        )}
        {entry && (
          <button className="sbtn sbtn--quiet bpanel__del" onClick={() => setConfirm(true)} title="Delete">
            <DeleteRegular size={15} />
            Delete
          </button>
        )}
      </div>
      {entry && (
        <p className="bpanel__stamp">
          Updated {timeAgo(entry.updatedAt)} by {entry.updatedBy} · <kbd>Ctrl</kbd> <kbd>S</kbd> saves
        </p>
      )}

      {confirm && entry && (
        <Confirm
          title={`Delete ${entry.title}?`}
          body="It comes off the site straight away. You can bring it back from History."
          action="Delete"
          onCancel={() => setConfirm(false)}
          onConfirm={async () => {
            setConfirm(false);
            try {
              await deleteEntry(entry.id);
              setSaved(JSON.stringify(d));
              toast(`${entry.title} deleted — undo it from History`);
              onDeleted();
            } catch (e) {
              toast((e as Error).message, true);
            }
          }}
        />
      )}
    </section>
  );
}

/* ---------- Brand Guidelines: one PDF ---------- */

function GuidelinesPanel({ product, entry, toast }: { product: ProductId; entry: Entry | null; toast: Toast }) {
  const [busy, setBusy] = useState<string | null>(null);
  const pdf = entry?.files.find((f) => f.type === 'application/pdf');
  const name = productDef(product).name;

  async function replace(file: FileRef) {
    setBusy('Making the cover from page 1…');
    try {
      let cover = entry?.cover ?? null;
      try {
        const blob = await pdfCover(file.id);
        cover = await uploadFile(new File([blob], `${product}-brand-guidelines-cover.jpg`, { type: 'image/jpeg' }));
      } catch {
        /* keep the old cover if the PDF can't be rendered here */
      }
      setBusy('Publishing…');
      const fields = { files: [file], cover, status: 'published' as const };
      if (entry) await updateEntry(entry.id, fields);
      else await createEntry({ ...blank(product, 'guidelines'), title: `${name} brand guidelines`, summary: 'Logo, colour, type, voice and imagery.', ...fields } as EntryDraft);
      toast('Viewers see the new PDF now. The old one is in History.');
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="gpanel" aria-label="Brand guidelines PDF">
      <div className="scard gpanel__now">
        <span className="choice__label">On the site now</span>
        {pdf ? (
          <>
            <div className="gpanel__cover">{entry?.cover ? <img src={entry.cover.url} alt="" /> : <span>PDF</span>}</div>
            <div className="gpanel__meta">
              <b>{pdf.name}</b>
              <small>
                {entry!.updatedBy === 'Icarus seed' ? 'Added' : 'Replaced'} {timeAgo(entry!.updatedAt)} by {entry!.updatedBy}
              </small>
            </div>
            <a className="sbtn sbtn--lg" href={format({ view: 'category', product, category: 'guidelines' })} target="_blank" rel="noreferrer">
              See it on the site
            </a>
          </>
        ) : (
          <p className="s-empty">No brand guidelines PDF yet.</p>
        )}
      </div>
      <div className="gpanel__drop">
        {busy ? (
          <div className="dz dz--big is-over">
            <span className="dz__label">{busy}</span>
          </div>
        ) : (
          <Dropzone
            big
            accept="application/pdf,.pdf"
            label={
              <>
                Drop a {pdf ? 'new ' : ''}PDF to {pdf ? 'replace it' : 'publish it'}, or <u>browse</u>
              </>
            }
            hint="Viewers see the new one right away. The old PDF stays in History if you need it back."
            onFiles={(f) => f[0] && replace(f[0])}
          />
        )}
      </div>
    </section>
  );
}
