/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Host serving the full-resolution originals; unset = served by the site itself. */
  readonly VITE_ORIGINALS_BASE?: string;
  /** Where the Studio API lives (a Supabase Edge Function in production); unset = same origin. */
  readonly VITE_API_BASE?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

/** Every library file under images/, as repo-relative paths (vite-plugin-originals.ts). */
declare module 'virtual:icarus-originals' {
  const files: string[];
  export default files;
}
