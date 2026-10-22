import { useEffect, useState } from 'react';
import committed from '../../flags.json';
import { readPref, writePref } from './prefs';

/**
 * Flag-for-review, two modes:
 *
 * LIVE — when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are set (host env vars
 * on the deployed site), flags read/write a shared Supabase table via plain
 * REST. Everyone sees everyone's flags instantly; no export step.
 *
 * LOCAL — without keys (e.g. bare local dev), flags fall back to the committed
 * flags.json merged with a localStorage overlay, plus an export button.
 *
 * Flag ids are asset ids, which are namespaced by product
 * (`hisa/icons/finance/wallet`), so one table serves all three products.
 */
export interface Flag {
  by?: string;
  note?: string;
  at?: string;
}

export type FlagMap = Record<string, Flag>;

const SB_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const LIVE = Boolean(SB_URL && SB_KEY);

const COMMITTED = committed as FlagMap;
const OVERLAY_KEY = 'icarus-flag-overlay';
const AUTHOR_KEY = 'icarus-flag-author';

/* ---------- live mode: Supabase REST ---------- */

const sbHeaders = {
  apikey: SB_KEY!,
  Authorization: `Bearer ${SB_KEY}`,
  'Content-Type': 'application/json',
};

async function remoteLoad(): Promise<FlagMap> {
  const r = await fetch(`${SB_URL}/rest/v1/flags?select=id,flagged_by,note,flagged_at`, {
    headers: sbHeaders,
  });
  if (!r.ok) throw new Error(`flags load failed: ${r.status}`);
  const rows: { id: string; flagged_by?: string; note?: string; flagged_at?: string }[] = await r.json();
  const map: FlagMap = {};
  for (const row of rows) {
    map[row.id] = {
      ...(row.flagged_by && { by: row.flagged_by }),
      ...(row.note && { note: row.note }),
      ...(row.flagged_at && { at: row.flagged_at }),
    };
  }
  return map;
}

async function remoteSet(id: string, f: Flag) {
  const r = await fetch(`${SB_URL}/rest/v1/flags`, {
    method: 'POST',
    headers: { ...sbHeaders, Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ id, flagged_by: f.by ?? null, note: f.note ?? null, flagged_at: f.at }),
  });
  if (!r.ok) throw new Error(`flag save failed: ${r.status}`);
}

async function remoteClear(id: string) {
  const r = await fetch(`${SB_URL}/rest/v1/flags?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: sbHeaders,
  });
  if (!r.ok) throw new Error(`flag clear failed: ${r.status}`);
}

/* ---------- local mode: flags.json + localStorage overlay ---------- */

type Overlay = Record<string, Flag | null>;

function merge(overlay: Overlay): FlagMap {
  const out: FlagMap = { ...COMMITTED };
  for (const [id, f] of Object.entries(overlay)) {
    if (f === null) delete out[id];
    else out[id] = f;
  }
  return out;
}

/* ---------- shared ---------- */

/** Remembered flag author, so the modal can prefill the name field. */
export const getAuthor = () => readPref<string>(AUTHOR_KEY, '');
export const saveAuthor = (name: string) => writePref(AUTHOR_KEY, name);

function newFlag(by: string, note: string): Flag {
  return {
    ...(by && { by }),
    ...(note && { note }),
    at: new Date().toISOString().slice(0, 10),
  };
}

/** One shared instance lives in App so every view sees the same flag state. */
export type FlagsApi = ReturnType<typeof useFlags>;

export function useFlags() {
  const [overlay, setOverlay] = useState<Overlay>(() => (LIVE ? {} : readPref<Overlay>(OVERLAY_KEY, {})));
  const [remote, setRemote] = useState<FlagMap>({});
  /** Last live-mode sync failure, surfaced so a lost flag is never silent. */
  const [syncError, setSyncError] = useState<string | null>(null);

  // Live mode: load shared flags on mount and refresh whenever the tab
  // regains focus, so teammates' flags appear without a manual reload.
  useEffect(() => {
    if (!LIVE) return;
    const refresh = () =>
      remoteLoad()
        .then((m) => {
          setRemote(m);
          setSyncError(null);
        })
        .catch(() => setSyncError('Couldn’t reach the shared flag store — showing the last known flags.'));
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  const flags = LIVE ? remote : merge(overlay);

  function persistOverlay(next: Overlay) {
    writePref(OVERLAY_KEY, next);
    setOverlay(next);
  }

  function flag(id: string, by: string, note: string) {
    const f = newFlag(by, note);
    if (LIVE) {
      setRemote((m) => ({ ...m, [id]: f }));
      remoteSet(id, f).catch(() => {
        setRemote(({ [id]: _, ...rest }) => rest); // roll back — never show a flag nobody else can see
        setSyncError('That flag didn’t save — check your connection and try again.');
      });
    } else {
      persistOverlay({ ...overlay, [id]: f });
    }
  }

  function unflag(id: string) {
    if (LIVE) {
      const prev = remote[id];
      setRemote(({ [id]: _, ...rest }) => rest);
      remoteClear(id).catch(() => {
        if (prev) setRemote((m) => ({ ...m, [id]: prev }));
        setSyncError('Couldn’t resolve that flag — check your connection and try again.');
      });
      return;
    }
    const next = { ...overlay };
    if (COMMITTED[id]) next[id] = null;
    else delete next[id];
    persistOverlay(next);
  }

  /** Local mode only: download the merged flags.json, ready to commit. */
  function exportFlags() {
    const blob = new Blob([JSON.stringify(flags, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flags.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  return {
    flags,
    flag,
    unflag,
    exportFlags,
    syncError,
    dismissError: () => setSyncError(null),
    /** True when local-mode flags differ from the committed file. */
    dirty: !LIVE && Object.keys(overlay).length > 0,
  };
}
