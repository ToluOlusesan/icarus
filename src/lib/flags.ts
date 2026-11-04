import { useEffect, useState } from 'react';
import { clearFlag, listFlags, putFlag, useVersion, type Flag } from './shelf';
import { readPref, writePref } from './prefs';

/**
 * Flag-for-review, stored by the Studio server (server/api.mjs). Anyone signed
 * in can flag an asset with a note; Studio sees them in History and fixes or
 * clears them. Flag ids are asset ids (`hisa/icons/finance/wallet`), so one
 * store serves all three products.
 */
export type { Flag };
export type FlagMap = Record<string, Flag>;

const AUTHOR_KEY = 'icarus-flag-author';

/** Remembered flag author, so the modal can prefill the name field. */
export const getAuthor = () => readPref<string>(AUTHOR_KEY, '');
export const saveAuthor = (name: string) => writePref(AUTHOR_KEY, name);

/** One shared instance lives in App so every view sees the same flag state. */
export type FlagsApi = ReturnType<typeof useFlags>;

export function useFlags(enabled: boolean) {
  const v = useVersion();
  const [flags, setFlags] = useState<FlagMap>({});
  /** Last sync failure, surfaced so a lost flag is never silent. */
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    listFlags().then(
      (m) => {
        setFlags(m);
        setSyncError(null);
      },
      () => setSyncError('Couldn’t load review flags — showing the last known ones.'),
    );
  }, [enabled, v]);

  function flag(id: string, by: string, note: string) {
    const optimistic: Flag = { ...(by && { by }), ...(note && { note }), at: new Date().toISOString() };
    setFlags((m) => ({ ...m, [id]: optimistic }));
    putFlag(id, by, note).catch(() => {
      setFlags(({ [id]: _, ...rest }) => rest); // roll back — never show a flag nobody else can see
      setSyncError('That flag didn’t save — check your connection and try again.');
    });
  }

  function unflag(id: string) {
    const prev = flags[id];
    setFlags(({ [id]: _, ...rest }) => rest);
    clearFlag(id).catch(() => {
      if (prev) setFlags((m) => ({ ...m, [id]: prev }));
      setSyncError('Couldn’t clear that flag — check your connection and try again.');
    });
  }

  return { flags, flag, unflag, syncError, dismissError: () => setSyncError(null) };
}
