import type { Mode } from '../types';

/**
 * Neutral UI theme for the in-phone context frames.
 *
 * The frames are deliberately black / white / grey so the previewed asset is
 * the only thing carrying colour — it stays the hero in every context.
 */
export interface Theme {
  bg: string;         // screen background
  bg2: string;        // secondary surface (wallpaper / dimmed backdrop)
  card: string;       // raised card / sheet / tile
  fill: string;       // subtle fill (chips, placeholder icons)
  ink: string;        // primary text
  sub: string;        // secondary text
  faint: string;      // tertiary text / hairline glyphs
  line: string;       // hairline divider
  lineStrong: string; // stronger divider / selected ring
  cta: string;        // primary button background
  ctaInk: string;     // primary button text
  statusInk: string;
}

const light: Theme = {
  bg: '#FFFFFF',
  bg2: '#F1F2F4',
  card: '#FFFFFF',
  fill: '#F1F2F4',
  ink: '#131417',
  sub: '#6C7075',
  faint: '#AFB2B6',
  line: '#ECEDEF',
  lineStrong: '#DFE1E4',
  cta: '#131417',
  ctaInk: '#FFFFFF',
  statusInk: '#131417',
};

const dark: Theme = {
  bg: '#000000',
  bg2: '#111214',
  card: '#161719',
  fill: '#1B1C1F',
  ink: '#FFFFFF',
  sub: '#9A9C9F',
  faint: '#5C5E62',
  line: '#1B1C1F',
  lineStrong: '#2B2D30',
  cta: '#FFFFFF',
  ctaInk: '#0A0B0C',
  statusInk: '#FFFFFF',
};

export const uiTheme = (mode: Mode): Theme => (mode === 'dark' ? dark : light);
