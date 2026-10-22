import { CellSignalFull, WifiHigh } from '@phosphor-icons/react';
import type { Mode } from '../../types';
import { uiTheme } from '../../lib/theme';

/** iOS-style status bar: Phosphor signal/wifi + a hand-drawn battery glyph. */
export function StatusBar({ mode }: { mode: Mode }) {
  const t = uiTheme(mode);
  return (
    <div className="sb" style={{ color: t.statusInk }}>
      <span className="sb__time">9:41</span>
      <div className="sb__icons">
        <CellSignalFull size={17} weight="fill" />
        <WifiHigh size={17} weight="fill" />
        <span className="sb__battery">
          <span className="sb__battery-fill" />
        </span>
      </div>
    </div>
  );
}
