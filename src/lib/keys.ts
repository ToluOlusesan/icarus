const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

/** The search shortcut as this platform spells it. */
export const SHORTCUT = isMac ? '⌘K' : 'Ctrl K';
