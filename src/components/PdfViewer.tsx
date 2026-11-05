import { useEffect, useRef, useState } from 'react';
import { DownloadRegular, FullscreenRegular, LeftRegular, RightRegular } from '@mingcute/react/core-regular';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { apiUrl, authHeaders } from '../lib/shelf';

/** pdf.js is ~1 MB; load it only when a PDF is actually shown. */
let lib: Promise<typeof import('pdfjs-dist')> | null = null;
const loadPdfJs = () =>
  (lib ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  }));

/**
 * Load a PDF's bytes through /api/blob/<id> rather than its /uploads URL:
 * download managers (IDM and friends) intercept anything that looks like a
 * PDF and hand the page an empty response.
 */
async function pdfData(fileId: string): Promise<Uint8Array> {
  const r = await fetch(apiUrl(`/api/blob/${encodeURIComponent(fileId)}`), { credentials: 'same-origin', headers: authHeaders() });
  if (!r.ok) throw new Error(`PDF fetch failed (${r.status})`);
  return new Uint8Array(await r.arrayBuffer());
}

/**
 * One page at a time, as in the design: name and date, page n / total,
 * previous / next (or ← →), full screen and download.
 */
export function PdfViewer({ fileId, name, updated, downloadHref, onDownload }: { fileId: string; name: string; updated: string; downloadHref: string; onDownload?: () => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    let live = true;
    setDoc(null);
    setPage(1);
    setError(null);
    Promise.all([loadPdfJs(), pdfData(fileId)])
      .then(([pdfjs, data]) => pdfjs.getDocument({ data }).promise)
      .then((d) => live && setDoc(d))
      .catch((e) => {
        console.error('[icarus] PDF failed to open', e);
        if (live) setError('This PDF couldn’t be opened here. Download it instead.');
      });
    return () => {
      live = false;
    };
  }, [fileId]);

  // re-render on resize and when entering full screen
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!doc || !canvas.current || !width) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    doc.getPage(page).then((p) => {
      if (cancelled || !canvas.current) return;
      const base = p.getViewport({ scale: 1 });
      const full = document.fullscreenElement === stage.current;
      const fit = full ? Math.min(width / base.width, (window.innerHeight - 40) / base.height) : width / base.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = p.getViewport({ scale: fit * dpr });
      const c = canvas.current;
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      c.style.width = `${Math.floor(vp.width / dpr)}px`;
      c.style.height = `${Math.floor(vp.height / dpr)}px`;
      task = p.render({ canvasContext: c.getContext('2d')!, viewport: vp });
      task.promise.catch(() => {});
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page, width]);

  const total = doc?.numPages ?? 0;
  const prev = () => setPage((p) => Math.max(1, p - 1));
  const next = () => setPage((p) => Math.min(total, p + 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input, textarea') || document.querySelector('.veil')) return;
      if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <section className="pdfv" aria-label={name}>
      <div className="pdfv__bar">
        <span className="pdfv__name">
          <b>{name}</b>
          <span>Updated {updated}</span>
        </span>
        <span className="pdfv__acts">
          <button className="pdfv__nav" aria-label="Previous page" onClick={prev} disabled={page <= 1}>
            <LeftRegular size={16} />
          </button>
          <span className="pdfv__page">{total ? `${page} / ${total}` : '…'}</span>
          <button className="pdfv__nav" aria-label="Next page" onClick={next} disabled={!total || page >= total}>
            <RightRegular size={16} />
          </button>
          <button className="vbtn" onClick={() => stage.current?.requestFullscreen?.()}>
            <FullscreenRegular size={15} />
            Full screen
          </button>
          <a className="vbtn vbtn--white" href={downloadHref} onClick={onDownload}>
            <DownloadRegular size={15} />
            Download PDF
          </a>
        </span>
      </div>
      <div className="pdfv__stage" ref={stage} onClick={(e) => document.fullscreenElement && (e.clientX > window.innerWidth / 2 ? next() : prev())}>
        {error ? <p className="pdfv__error">{error}</p> : <canvas ref={canvas} className={doc ? '' : 'is-loading'} />}
      </div>
    </section>
  );
}

/** Render page 1 of a PDF to a JPEG — the cover a replaced guidelines PDF gets. */
export async function pdfCover(fileId: string, width = 1600): Promise<Blob> {
  const [pdfjs, data] = await Promise.all([loadPdfJs(), pdfData(fileId)]);
  const doc = await pdfjs.getDocument({ data }).promise;
  const page = await doc.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: width / base.width });
  const c = document.createElement('canvas');
  c.width = Math.floor(vp.width);
  c.height = Math.floor(vp.height);
  await page.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise;
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('cover failed'))), 'image/jpeg', 0.86));
}
