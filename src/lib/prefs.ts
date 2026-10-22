/**
 * localStorage, wrapped. Storage can be absent or throw (private windows,
 * blocked site data), and nothing here is worth crashing over — every read
 * falls back, every write is best-effort.
 */
export function readPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writePref(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — the preference just won't persist */
  }
}
