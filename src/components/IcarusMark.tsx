/** The Icarus mark: a sun cresting a horizon — reaching high, by design. */
export function IcarusMark({ size = 20 }: { size?: number }) {
  return (
    <svg className="imark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="27" r="10" fill="#F5B544" />
      <path d="M7 46c8-7 16-10.5 25-10.5S49 39 57 46" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

/** The search shortcut as this platform spells it. */
export const SHORTCUT = isMac ? '⌘K' : 'Ctrl K';
