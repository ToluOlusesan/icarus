import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { AddRegular, CloseRegular } from '@mingcute/react/core-regular';
import type { ProductId } from '../../types';
import { PRODUCTS, productDef } from '../../lib/products';
import { assetById, collectionsOf, findCollection, groupsOf, prettify } from '../../lib/catalog';
import { format, navigate } from '../../lib/router';
import { deleteDraft, formatSize, listDrafts, publishAssets, saveDraft, uploadFile, type FileRef } from '../../lib/shelf';
import { ProductTile } from '../ProductTile';
import { DARK_GROUND, LIGHT_GROUND, type Toast } from './ui';

/* ---------- names ---------- */

export const kebab = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'asset';
const isKebab = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
const DARK = /[-_ ]?dark$/i;
const ACCEPT = /\.(png|jpe?g|webp)$/i;

/** Handed over by History's "Replace file" for a flagged asset. */
let prefill: { product: ProductId; collection: string; group?: string; stem: string; name: string } | null = null;
export const setUploadPrefill = (p: typeof prefill) => void (prefill = p);

/* ---------- state ---------- */

interface Side {
  file?: string; // original filename
  ref?: FileRef;
  progress?: number;
  error?: string;
}
interface Item {
  key: string;
  stem: string;
  name: string;
  /** the filename as uploaded, when it wasn't kebab-case */
  rawName?: string;
  renamed?: boolean;
  lightOnly?: boolean;
  light?: Side;
  dark?: Side;
}

type Mode = 'assets' | 'merch' | 'kits' | 'guidelines';
const MODES: { id: Mode; label: string }[] = [
  { id: 'assets', label: '3D assets' },
  { id: 'merch', label: 'Brand Merch' },
  { id: 'kits', label: 'Brand Kits' },
  { id: 'guidelines', label: 'Brand Guidelines' },
];

export function Upload({ draftId, toast }: { draftId?: string; toast: Toast }) {
  const [product, setProduct] = useState<ProductId>('hisa');
  const [mode, setMode] = useState<Mode>('assets');
  const [collection, setCollection] = useState('icons');
  const [newColl, setNewColl] = useState<{ label: string; paired: boolean } | null>(null);
  const [group, setGroup] = useState<string>('');
  const [items, setItems] = useState<Item[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);
  const [loadedDraft, setLoadedDraft] = useState<string | undefined>(undefined);

  /* resume a draft, or take a "Replace file" handoff */
  useEffect(() => {
    if (prefill) {
      const p = prefill;
      prefill = null;
      setProduct(p.product);
      setCollection(p.collection);
      setGroup(p.group ?? '');
      setItems([{ key: p.stem, stem: p.stem, name: p.name }]);
      return;
    }
    if (!draftId || loadedDraft === draftId) return;
    listDrafts().then(({ drafts, files }) => {
      const d = drafts.find((x) => x.id === draftId);
      if (!d) return toast('That draft was published or deleted.', true);
      setLoadedDraft(d.id);
      setProduct(d.product);
      const known = findCollection(d.product, d.collection);
      if (known) {
        setCollection(d.collection);
        setNewColl(null);
      } else {
        setCollection(d.collection);
        setNewColl({ label: d.collectionLabel || prettify(d.collection), paired: d.paired });
      }
      setGroup(d.group);
      setNote(d.note);
      setItems(
        d.items.map((it) => ({
          key: it.stem,
          stem: it.stem,
          name: it.name,
          light: it.light && files[it.light] ? { ref: files[it.light], file: files[it.light].name } : undefined,
          dark: it.dark && files[it.dark] ? { ref: files[it.dark], file: files[it.dark].name } : undefined,
        })),
      );
    });
  }, [draftId]); // eslint-disable-line react-hooks/exhaustive-deps

  const def = newColl ? undefined : findCollection(product, collection);
  const collId = newColl ? kebab(newColl.label || 'new-collection') : collection;
  const collLabel = newColl ? newColl.label || 'New collection' : def?.label ?? prettify(collection);
  const paired = newColl ? newColl.paired : !!def?.paired;
  const groups = useMemo(() => {
    if (newColl) return [];
    const configured = findCollection(product, collection)?.groups ?? [];
    const present = groupsOf(product, collection);
    return [...configured, ...present.filter((g) => !configured.some((c) => c.id === g.id))];
  }, [product, collection, newColl]);
  useEffect(() => {
    if (groups.length && !groups.some((g) => g.id === group)) setGroup(groups[0].id);
    if (!groups.length && group && !newColl) setGroup('');
  }, [groups]); // eslint-disable-line react-hooks/exhaustive-deps
  const groupLabel = groups.find((g) => g.id === group)?.label;

  /* ---------- adding files ---------- */

  const input = useRef<HTMLInputElement>(null);
  const sideInput = useRef<HTMLInputElement>(null);
  const sideTarget = useRef<{ key: string; side: 'light' | 'dark' } | null>(null);
  const [over, setOver] = useState(false);

  const patch = (key: string, fn: (it: Item) => Item) => setItems((xs) => xs.map((x) => (x.key === key ? fn(x) : x)));

  function startUpload(key: string, side: 'light' | 'dark', file: File) {
    patch(key, (it) => ({ ...it, [side]: { file: file.name, progress: 0 } }));
    uploadFile(file, (p) => patch(key, (it) => ({ ...it, [side]: { ...it[side], progress: p } })), { asset: true }).then(
      (ref) => patch(key, (it) => ({ ...it, [side]: { file: file.name, ref } })),
      (e) => patch(key, (it) => ({ ...it, [side]: { file: file.name, error: (e as Error).message } })),
    );
  }

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const bad: string[] = [];
    const next = [...items];
    const jobs: [string, 'light' | 'dark', File][] = [];
    for (const f of list) {
      if (!ACCEPT.test(f.name)) {
        bad.push(f.name);
        continue;
      }
      const raw = f.name.replace(/\.[^.]+$/, '');
      const isDark = paired && DARK.test(raw);
      const rawStem = isDark ? raw.replace(DARK, '') : raw;
      const stem = kebab(rawStem);
      let it = next.find((x) => x.stem === stem);
      if (!it) {
        it = { key: `${stem}-${Math.random().toString(36).slice(2, 7)}`, stem, name: prettify(stem) };
        next.push(it);
      }
      if (!isKebab(rawStem)) it.rawName = f.name;
      jobs.push([it.key, isDark ? 'dark' : 'light', f]);
    }
    setItems(next);
    setRejected(bad);
    // after state lands
    setTimeout(() => jobs.forEach(([k, s, f]) => startUpload(k, s, f)));
  }

  function pickSide(key: string, side: 'light' | 'dark') {
    sideTarget.current = { key, side };
    sideInput.current?.click();
  }

  /* ---------- checks ---------- */

  type Check = { tone: 'ok' | 'warn' | 'info' | 'busy' | 'error'; text: string; fix?: { label: string; run: () => void }; alt?: { label: string; run: () => void } };
  const checkOf = (it: Item): Check => {
    const sides = [it.light, it.dark].filter(Boolean) as Side[];
    const err = sides.find((s) => s.error);
    if (err) return { tone: 'error', text: err.error!, fix: { label: 'Try again', run: () => pickSide(it.key, it.light?.error ? 'light' : 'dark') } };
    if (sides.some((s) => s.progress !== undefined && !s.ref)) return { tone: 'busy', text: 'Uploading and compressing…' };
    if (!sides.length) return { tone: 'warn', text: 'No file yet.', fix: { label: 'Add file', run: () => pickSide(it.key, 'light') } };
    if (it.rawName && !it.renamed) {
      const ext = (it.light?.file ?? it.dark?.file ?? '.png').split('.').pop()!.toLowerCase();
      return { tone: 'warn', text: `Name isn’t kebab-case. It will be saved as ${it.stem}.${ext}.`, fix: { label: 'Rename', run: () => patch(it.key, (x) => ({ ...x, renamed: true })) } };
    }
    if (paired && !it.dark && !it.lightOnly) {
      return {
        tone: 'warn',
        text: `No dark twin. Add ${it.stem}-dark.png, or send it light-only.`,
        fix: { label: 'Add dark file', run: () => pickSide(it.key, 'dark') },
        alt: { label: 'Light only', run: () => patch(it.key, (x) => ({ ...x, lightOnly: true })) },
      };
    }
    if (paired && !it.light) return { tone: 'warn', text: 'No light file.', fix: { label: 'Add light file', run: () => pickSide(it.key, 'light') } };
    const existing = assetById([product, collId, group || undefined, it.stem].filter(Boolean).join('/'));
    if (existing) return { tone: 'info', text: `Replaces the current ${existing.name}. The old one stays in History.` };
    return { tone: 'ok', text: paired ? (it.dark ? 'Light + dark paired' : 'Light only') : 'Ready' };
  };

  const checks = items.map(checkOf);
  const fileCount = items.reduce((n, it) => n + (it.light ? 1 : 0) + (it.dark ? 1 : 0), 0);
  const uploading = checks.some((c) => c.tone === 'busy');
  const blocking = checks.filter((c) => c.tone === 'warn' || c.tone === 'error').length;
  const saved = items.reduce((n, it) => n + [it.light, it.dark].reduce((m, s) => m + (s?.ref?.originalSize ? s.ref.originalSize - s.ref.size : 0), 0), 0);
  const withDark = items.filter((i) => i.dark).length;
  const badNames = items.filter((i) => i.rawName && !i.renamed).length;
  const destination = `${productDef(product).name} › 3D assets › ${collLabel}${groupLabel ? ` › ${groupLabel}` : ''}`;
  const replacing = checks.filter((c) => c.tone === 'info').length;

  const payload = () => ({
    product,
    collection: collId,
    collectionLabel: collLabel,
    paired,
    group: group || undefined,
    groupLabel,
    note,
    items: items.map((it) => ({ stem: it.stem, name: it.name.trim() || prettify(it.stem), light: it.light?.ref?.id ?? null, dark: it.dark?.ref?.id ?? null })),
  });

  async function publish() {
    setBusy(true);
    try {
      await publishAssets({ ...payload(), draftId: loadedDraft });
      toast(`${items.length} asset${items.length === 1 ? '' : 's'} published to ${productDef(product).name}`);
      setItems([]);
      setNote('');
      navigate({ view: 'admin', page: 'history' });
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function draft() {
    setBusy(true);
    try {
      const { draft: d } = await saveDraft({ ...payload(), group: group || '', groupLabel: groupLabel ?? '', id: loadedDraft });
      setLoadedDraft(d.id);
      navigate({ view: 'admin', page: 'upload', item: d.id }, { replace: true });
      toast('Draft saved — it’s on Home until you publish it');
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (loadedDraft) await deleteDraft(loadedDraft).catch(() => {});
    setItems([]);
    setNote('');
    setLoadedDraft(undefined);
    navigate({ view: 'admin', page: 'upload' }, { replace: true });
  }

  const collections = collectionsOf(product);

  return (
    <div className="spage">
      <header className="spage__head">
        <a className="spage__crumb" href={format({ view: 'admin', page: 'home' })}>
          Studio / Upload
        </a>
        <h1>Upload assets</h1>
        <p>Pick where they go, drop the files, fix anything flagged, then publish.</p>
      </header>

      <div className="spage__cols">
        <div className="spage__main">
          <section className="scard" aria-labelledby="where-h">
            <h2 id="where-h" className="step">
              <span>1</span>Where does it go?
            </h2>
            <div className="choice">
              <span className="choice__label">Product</span>
              <div className="choice__row">
                {PRODUCTS.map((p) => (
                  <button
                    key={p.id}
                    className={`opt opt--tile ${product === p.id ? 'is-on' : ''}`}
                    aria-pressed={product === p.id}
                    onClick={() => {
                      setProduct(p.id);
                      setNewColl(null);
                      setCollection(collectionsOf(p.id)[0]?.id ?? 'icons');
                    }}
                  >
                    <ProductTile product={p.id} size={24} />
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="choice">
              <span className="choice__label">Category</span>
              <div className="choice__row">
                {MODES.map((m) => (
                  <button key={m.id} className={`opt ${mode === m.id ? 'is-on' : ''}`} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            {mode === 'assets' ? (
              <>
                <div className="choice">
                  <span className="choice__label">Collection</span>
                  <div className="choice__row">
                    {collections.map((c) => (
                      <button
                        key={c.id}
                        className={`opt ${!newColl && collection === c.id ? 'is-on' : ''}`}
                        aria-pressed={!newColl && collection === c.id}
                        onClick={() => {
                          setNewColl(null);
                          setCollection(c.id);
                        }}
                      >
                        {c.label}
                      </button>
                    ))}
                    <button className={`opt opt--dashed ${newColl ? 'is-on' : ''}`} onClick={() => setNewColl(newColl ?? { label: '', paired: false })}>
                      <AddRegular size={14} />
                      New collection
                    </button>
                  </div>
                  {newColl && (
                    <div className="newcoll">
                      <label className="sfield sfield--sm">
                        <span>Collection name</span>
                        <input autoFocus value={newColl.label} placeholder="e.g. Onboarding" onChange={(e) => setNewColl({ ...newColl, label: e.target.value })} />
                      </label>
                      <label className="scheck">
                        <input type="checkbox" checked={newColl.paired} onChange={(e) => setNewColl({ ...newColl, paired: e.target.checked })} />
                        Light + dark pairs
                      </label>
                      <span className="newcoll__path">images/{product}/{collId}/</span>
                    </div>
                  )}
                </div>
                {groups.length > 0 && (
                  <div className="choice">
                    <span className="choice__label">Group</span>
                    <div className="choice__row">
                      {groups.map((g) => (
                        <button key={g.id} className={`opt opt--sm ${group === g.id ? 'is-on' : ''}`} aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <a className="handoff" href={format({ view: 'admin', page: 'brand', product, category: mode })}>
                <span>Brand categories have their own editor: kits, merch items and guideline pages, not loose files.</span>
                <b>Open editor</b>
              </a>
            )}
          </section>

          {mode === 'assets' && (
            <>
              <section className="scard" aria-labelledby="drop-h">
                <h2 id="drop-h" className="step">
                  <span>2</span>Add files
                </h2>
                <button
                  type="button"
                  className={`dz dz--big ${over ? 'is-over' : ''}`}
                  onClick={() => input.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOver(true);
                  }}
                  onDragLeave={() => setOver(false)}
                  onDrop={(e: DragEvent) => {
                    e.preventDefault();
                    setOver(false);
                    addFiles(e.dataTransfer.files);
                  }}
                >
                  <span className="dz__label">
                    Drop PNG, JPG or WebP files here, or <u>browse</u>
                  </span>
                  <span className="dz__hint">
                    Name files in kebab-case.{' '}
                    {paired ? (
                      <>
                        A dark twin ends in <code>-dark</code> and is paired automatically.
                      </>
                    ) : (
                      'This collection takes single images.'
                    )}
                  </span>
                </button>
                <input ref={input} type="file" multiple hidden accept=".png,.jpg,.jpeg,.webp" onChange={(e) => (addFiles(e.target.files), (e.target.value = ''))} />
                <input
                  ref={sideInput}
                  type="file"
                  hidden
                  accept=".png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    const t = sideTarget.current;
                    if (f && t) startUpload(t.key, t.side, f);
                    e.target.value = '';
                  }}
                />
                {rejected.length > 0 && <p className="s-warn">Skipped {rejected.join(', ')} — the library takes PNG, JPG or WebP.</p>}
              </section>

              {items.length > 0 && (
                <section className="scard" aria-labelledby="check-h">
                  <div className="scard__head">
                    <h2 id="check-h" className="step">
                      <span>3</span>Check before you submit
                    </h2>
                    <span className="scard__meta">
                      {fileCount} file{fileCount === 1 ? '' : 's'} · {items.length} asset{items.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {items.map((it, i) => {
                    const c = checks[i];
                    return (
                      <div key={it.key} className={`urow urow--${c.tone}`}>
                        <div className={`urow__art ${paired ? '' : 'urow__art--single'}`}>
                          <span style={{ background: LIGHT_GROUND }}>{it.light?.ref?.thumb ? <img src={it.light.ref.thumb} alt="" /> : it.light ? <i className="spin" /> : null}</span>
                          {paired &&
                            (it.dark ? (
                              <span style={{ background: DARK_GROUND }}>{it.dark.ref?.thumb ? <img src={it.dark.ref.thumb} alt="" /> : <i className="spin" />}</span>
                            ) : (
                              <span className="urow__nodark">{it.lightOnly ? 'LIGHT ONLY' : 'NO DARK'}</span>
                            ))}
                        </div>
                        <div className="urow__name">
                          <label>
                            <span>Name on the site</span>
                            <input value={it.name} onChange={(e) => patch(it.key, (x) => ({ ...x, name: e.target.value }))} aria-label="Asset name" />
                          </label>
                          <code>{[it.light?.file, it.dark?.file].filter(Boolean).join(' · ') || `${it.stem}.png`}</code>
                        </div>
                        <div className="urow__check">
                          <i />
                          <span>{c.text}</span>
                          <span className="urow__fixes">
                            {c.alt && (
                              <button className="sbtn sbtn--sm sbtn--quiet" onClick={c.alt.run}>
                                {c.alt.label}
                              </button>
                            )}
                            {c.fix && (
                              <button className="sbtn sbtn--sm" onClick={c.fix.run}>
                                {c.fix.label}
                              </button>
                            )}
                          </span>
                        </div>
                        <button className="urow__remove" title="Remove" onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))}>
                          <CloseRegular size={14} />
                        </button>
                      </div>
                    );
                  })}
                </section>
              )}
            </>
          )}
        </div>

        {mode === 'assets' && (
          <aside className="scard spage__aside" aria-label="Summary">
            <div className="sum__dest">
              <span>Going to</span>
              <b>{destination}</b>
            </div>
            <ul className="sum__checks">
              <li className={rejected.length ? 'is-warn' : 'is-ok'}>{rejected.length ? `${rejected.length} file${rejected.length === 1 ? '' : 's'} skipped — not PNG, JPG or WebP` : 'All files are PNG, JPG or WebP'}</li>
              {paired && items.length > 0 && (
                <li className={withDark === items.length ? 'is-ok' : 'is-warn'}>
                  {withDark} of {items.length} have a dark twin
                </li>
              )}
              {badNames > 0 && <li className="is-warn">{badNames} file name{badNames === 1 ? ' needs' : 's need'} fixing</li>}
              {replacing > 0 && <li className="is-info">{replacing} replace{replacing === 1 ? 's an' : ''} existing asset{replacing === 1 ? '' : 's'}</li>}
              <li className="is-ok">
                Compressed automatically on upload{saved > 0 && ` — ${formatSize(saved)} saved`}. Dimensions never change.
              </li>
            </ul>
            <p className="sum__live">These go live in the library as soon as you publish. Anything can be undone from History.</p>
            <label className="sfield">
              <span>What changed (optional, shows in History)</span>
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. New finance icons for the currency-swap screen" />
            </label>
            <div className="sum__acts">
              <button className="sbtn sbtn--white sbtn--lg" disabled={busy || !items.length || uploading || blocking > 0 || (!!newColl && !newColl.label.trim())} onClick={publish}>
                {busy ? 'Publishing…' : `Publish ${items.length || ''} asset${items.length === 1 ? '' : 's'}`.replace('  ', ' ')}
              </button>
              {blocking > 0 && items.length > 0 && <span className="sum__why">Fix the {blocking} flagged item{blocking === 1 ? '' : 's'} first.</span>}
              <button className="sbtn sbtn--lg" disabled={busy || !items.length || uploading} onClick={draft}>
                Save as draft
              </button>
              {(loadedDraft || items.length > 0) && (
                <button className="sbtn sbtn--quiet" onClick={discard} disabled={busy}>
                  {loadedDraft ? 'Delete draft' : 'Clear'}
                </button>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
