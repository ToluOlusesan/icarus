import type { ReactNode } from 'react';
import type { Mode } from '../../types';
import { StatusBar } from './StatusBar';

/**
 * A restrained, realistic iPhone shell: titanium edge, single screen cutout,
 * a Dynamic Island, and hardware buttons. The frame content fills the screen
 * beneath the status bar and island.
 */
export function DeviceMockup({ mode, children }: { mode: Mode; children: ReactNode }) {
  return (
    <div className="device">
      <span className="device__key device__key--silent" />
      <span className="device__key device__key--up" />
      <span className="device__key device__key--down" />
      <span className="device__key device__key--power" />
      <div className="device__edge">
        <div className="device__screen">
          {children}
          <div className="device__island">
            <span className="device__camera" />
          </div>
          <StatusBar mode={mode} />
        </div>
      </div>
    </div>
  );
}
