import { useCallback, useEffect, useState } from 'react';
import type { ProductId } from '../types';
import type { BrandCategoryId } from './products';

/**
 * Client for the Studio API (supabase/functions/_shared/api.mjs).
 *
 * In dev (and `npm start`) it is on the same origin, at /api. In production
 * the site is static and the API is a Supabase Edge Function on another
 * domain: VITE_API_BASE points there (…supabase.co/functions/v1). Cookies
 * don't cross domains, so the session is a token kept in localStorage and
 * sent as the X-Icarus-Session header.
 */
const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/+$/, '');
/** Absolute URL for an API path such as `/api/entries`. */
export const apiUrl = (path: string) => (/^https?:/.test(path) ? path : `${API_BASE}${path}`);

const TOKEN_KEY = 'icarus-session';
let token: string | null = (() => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
})();
function setToken(t: string | null | undefined) {
  if (t === undefined) return;
  token = t;
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode: the session lasts this tab */
  }
}
/** Headers that carry the session. */
export const authHeaders = (): Record<string, string> => (token ? { 'X-Icarus-Session': token } : {});

export interface FileRef {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  /** 3D-library uploads only: compressed display copy and pixel size. */
  thumb?: string;
  width?: number;
  height?: number;
  originalSize?: number;
}

export interface Swatch {
  name: string;
  hex: string;
  role?: string;
}

export interface Spec {
  label: string;
  value: string;
}

export type EntryStatus = 'draft' | 'published';

export interface Entry {
  id: string;
  product: ProductId;
  category: BrandCategoryId;
  title: string;
  summary: string;
  body: string;
  status: EntryStatus;
  cover: FileRef | null;
  gallery: FileRef[];
  files: FileRef[];
  swatches: Swatch[];
  specs: Spec[];
  tags: string[];
  /** Merch: apparel · accessories · stationery. */
  group: string;
  /** Merch: who makes it, and how to reach them. */
  supplier: string;
  order: number;
  downloads: number;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  createdBy: string;
  updatedBy: string;
}

export type EntryDraft = Omit<Entry, 'id' | 'order' | 'downloads' | 'createdAt' | 'updatedAt' | 'publishedAt' | 'createdBy' | 'updatedBy'>;

export type Role = 'viewer' | 'studio';
export interface Session {
  role: Role | null;
  name: string | null;
}

/** A Studio-added or -replaced 3D asset, merged over images/ by catalog.ts. */
export interface OverlayVariant {
  id: string;
  url: string;
  thumb: string;
  size: number;
  type: string;
  ext: string;
}
export interface OverlayAsset {
  id: string;
  product: ProductId;
  collection: string;
  group?: string;
  stem: string;
  name: string;
  light: OverlayVariant | null;
  dark: OverlayVariant | null;
  by: string;
  at: string;
}
export interface Library {
  assets: Record<string, OverlayAsset>;
  collections: Record<string, { product: ProductId; id: string; label: string; paired: boolean }>;
}

export interface DraftItem {
  stem: string;
  name: string;
  light: string | null;
  dark: string | null;
}
export interface UploadDraft {
  id: string;
  product: ProductId;
  collection: string;
  collectionLabel: string;
  paired: boolean;
  group: string;
  groupLabel: string;
  note: string;
  items: DraftItem[];
  by: string;
  updatedAt: string;
}

export interface HistoryThumb {
  url?: string;
  baseId?: string;
  faded?: boolean;
  ground?: 'light' | 'dark';
  cover?: boolean;
}
export interface HistoryItem {
  id: string;
  at: string;
  by: string;
  kind: 'asset' | 'entry';
  title: string;
  where: string;
  product?: ProductId;
  category?: BrandCategoryId;
  entryId?: string;
  note: string;
  thumbs: HistoryThumb[];
  palette?: string[];
  pdf?: boolean;
  undone: boolean;
  undoneBy?: string;
}

export interface Flag {
  by?: string;
  note?: string;
  at?: string;
}

export interface Access {
  viewer: { password: string; changedAt: string };
  studio: { password: string; changedAt: string };
  people: { name: string; lastSeen: string }[];
}

/* ---------- transport ---------- */

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(apiUrl(path), {
      credentials: 'same-origin',
      ...init,
      headers: { ...(typeof init.body === 'string' && { 'Content-Type': 'application/json' }), ...authHeaders(), ...init.headers },
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the Icarus server. Check your connection and try again.');
  }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.startsWith('/api/session')) {
    setToken(null);
    setSession({ role: null, name: null });
  }
  if (r.ok && typeof data.token === 'string') setToken(data.token);
  if (!r.ok) throw new ApiError(r.status, data.error ?? `Request failed (${r.status}).`);
  return data as T;
}
const post = <T,>(path: string, body?: unknown, method = 'POST') =>
  api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

/* ---------- brand categories ---------- */

export const listEntries = (q: { product?: ProductId; category?: BrandCategoryId; all?: boolean }) => {
  const p = new URLSearchParams();
  if (q.product) p.set('product', q.product);
  if (q.category) p.set('category', q.category);
  if (q.all) p.set('all', '1');
  return api<{ entries: Entry[] }>(`/api/entries?${p}`).then((d) => d.entries);
};

export const countDownload = (id: string) =>
  fetch(apiUrl(`/api/entries/${encodeURIComponent(id)}/downloads`), { method: 'POST', credentials: 'same-origin', headers: authHeaders() }).catch(() => {});

export const createEntry = (draft: EntryDraft) => post<{ entry: Entry }>('/api/entries', draft).then((d) => (bump(), d.entry));
export const updateEntry = (id: string, patch: Partial<EntryDraft>) =>
  post<{ entry: Entry }>(`/api/entries/${encodeURIComponent(id)}`, patch, 'PATCH').then((d) => (bump(), d.entry));
export const deleteEntry = (id: string) => api(`/api/entries/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() => bump());
export const publishShelf = (product: ProductId, category: BrandCategoryId) =>
  post<{ published: number }>('/api/entries/publish', { product, category }).then((d) => (bump(), d.published));

/* ---------- uploads ---------- */

interface UploadTarget {
  url: string;
  method: string;
  headers: Record<string, string>;
}

/** PUT bytes to where the API said, with progress. */
function put(target: UploadTarget, body: Blob, onProgress?: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(target.method || 'PUT', apiUrl(target.url));
    for (const [k, v] of Object.entries(target.headers ?? {})) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = '';
      try {
        const d = JSON.parse(xhr.responseText);
        msg = d.error || d.message || '';
      } catch {
        /* not JSON */
      }
      reject(new ApiError(xhr.status, msg ? `Upload failed: ${msg}` : `Upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Upload failed — check your connection and try again.'));
    xhr.send(body);
  });
}

/**
 * A 3D render's on-screen copy: at most 512 px on the long side, WebP where
 * the browser can encode it (PNG otherwise), plus the original's pixel size.
 */
async function assetPreview(file: File): Promise<{ thumb: Blob; width: number; height: number }> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new ApiError(400, `${file.name} isn’t an image this browser can read.`);
  }
  const { width, height } = bmp;
  const k = Math.min(1, 512 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = (type: string, q?: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
  let thumb = await blob('image/webp', 0.78);
  if (!thumb || thumb.type !== 'image/webp') thumb = await blob('image/png');
  if (!thumb) throw new ApiError(0, `Couldn’t make a preview of ${file.name}.`);
  return { thumb, width, height };
}

/**
 * Upload one file with progress: the API says where the bytes go (Supabase
 * Storage in production, this server locally), the browser sends them there
 * directly, then the API records the file. `asset` also makes the 3D
 * library's display thumbnail.
 */
export async function uploadFile(file: File, onProgress?: (fraction: number) => void, { asset = false } = {}): Promise<FileRef> {
  if (!file.size) throw new ApiError(400, 'That file is empty.');
  const preview = asset ? await assetPreview(file) : null;
  const plan = await post<{ ticket: string; file: UploadTarget; thumb?: UploadTarget }>('/api/uploads', {
    name: file.name,
    size: file.size,
    asset,
    ...(preview && { thumbType: preview.thumb.type }),
  });
  await put(plan.file, file, onProgress);
  if (plan.thumb && preview) await put(plan.thumb, preview.thumb);
  const done = await post<{ file: FileRef }>('/api/uploads/done', {
    ticket: plan.ticket,
    ...(preview && { width: preview.width, height: preview.height, originalSize: file.size }),
  });
  return done.file;
}

/* ---------- 3D library ---------- */

export const getLibrary = () => api<Library>('/api/library');

export interface PublishAssets {
  product: ProductId;
  collection: string;
  collectionLabel: string;
  paired: boolean;
  group?: string;
  groupLabel?: string;
  note: string;
  draftId?: string;
  items: DraftItem[];
}
export const publishAssets = (body: PublishAssets) =>
  post<{ history: HistoryItem; library: Library }>('/api/library/publish', body).then((d) => (onLibrary(d.library), bump(), d));

export const listDrafts = () => api<{ drafts: UploadDraft[]; files: Record<string, FileRef> }>('/api/drafts');
export const saveDraft = (d: Omit<UploadDraft, 'by' | 'updatedAt' | 'id'> & { id?: string }) =>
  post<{ draft: UploadDraft; files: Record<string, FileRef> }>('/api/drafts', d).then((r) => (bump(), r));
export const deleteDraft = (id: string) => api(`/api/drafts/${id}`, { method: 'DELETE' }).then(() => bump());

/* ---------- history ---------- */

export const listHistory = (limit = 200) => api<{ history: HistoryItem[] }>(`/api/history?limit=${limit}`).then((d) => d.history);
export const undoChange = (id: string, redo = false) =>
  post<{ history: HistoryItem; library: Library }>(`/api/history/${id}/${redo ? 'redo' : 'undo'}`).then((d) => (onLibrary(d.library), bump(), d.history));

/* ---------- flags ---------- */

export const listFlags = () => api<{ flags: Record<string, Flag> }>('/api/flags').then((d) => d.flags);
export const putFlag = (id: string, by: string, note: string) => post<{ flag: Flag }>('/api/flags', { id, by, note }, 'PUT').then((d) => (bump(), d.flag));
export const clearFlag = (id: string) => api(`/api/flags?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() => bump());

/* ---------- access ---------- */

export const getAccess = () => api<Access>('/api/access');
export const changePassword = (role: Role, password: string) => post(`/api/access/${role}`, { password }, 'PUT').then(() => bump());
export const signEveryoneOut = () => post('/api/access/signout-all').then(() => bump());

/* ---------- session ---------- */

export const getSession = () => api<Session>('/api/session');
export const signIn = (password: string, name?: string) =>
  post<{ role: Role; name: string | null; needName?: boolean }>('/api/session', { password, name });
export const signOut = () =>
  api('/api/session', { method: 'DELETE' })
    .catch(() => {})
    .then(() => {
      setToken(null);
      setSession({ role: null, name: null });
    });

let sessionCache: Session | undefined;
const sessionListeners = new Set<(s: Session) => void>();
export function setSession(s: Session) {
  sessionCache = s;
  sessionListeners.forEach((l) => l(s));
}
/** Who is signed in: `undefined` while checking, then `{ role: null }` or a role. */
export function useSession(): Session | undefined {
  const [s, set] = useState(sessionCache);
  useEffect(() => {
    sessionListeners.add(set);
    if (sessionCache === undefined) getSession().then(setSession, () => setSession({ role: null, name: null }));
    return () => void sessionListeners.delete(set);
  }, []);
  return s;
}

/* ---------- library overlay hook: catalog.ts subscribes ---------- */

const libraryListeners = new Set<(l: Library) => void>();
function onLibrary(l: Library | undefined) {
  if (l) libraryListeners.forEach((fn) => fn(l));
}
export const subscribeLibrary = (fn: (l: Library) => void) => {
  libraryListeners.add(fn);
  return () => void libraryListeners.delete(fn);
};

/* ---------- live refresh: any write re-runs every mounted query ---------- */

let version = 0;
const listeners = new Set<() => void>();
export function bump() {
  version++;
  listeners.forEach((l) => l());
}
// pick up changes made in another tab when this one regains focus
window.addEventListener('focus', () => listeners.size && bump());

export function useVersion() {
  const [, set] = useState(version);
  useEffect(() => {
    const l = () => set(version);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return version;
}

export interface Query<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

/** Run `load` now and after every write. Keeps the last data while reloading. */
export function useQuery<T>(load: () => Promise<T>, deps: unknown[]): Query<T> {
  const v = useVersion();
  const [state, setState] = useState<{ data?: T; error: string | null; loading: boolean }>({ error: null, loading: true });
  const [tick, setTick] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    run().then(
      (data) => live && setState({ data, error: null, loading: false }),
      (e: Error) => live && setState((s) => ({ ...s, error: e.message, loading: false })),
    );
    return () => {
      live = false;
    };
  }, [run, v, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) } as Query<T>;
}

/* ---------- formatting ---------- */

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hr ago`;
  if (s < 86400 * 2) return 'Yesterday';
  if (s < 86400 * 7) return new Date(iso).toLocaleDateString(undefined, { weekday: 'short' });
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - 864e5);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
};

export const clockTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export const extOf = (name: string) => (name.split('.').pop() ?? '').toUpperCase();
export const isImage = (f: FileRef) => f.type.startsWith('image/');
export const downloadUrl = (f: FileRef) => `${f.url}?download=${encodeURIComponent(f.name)}`;
