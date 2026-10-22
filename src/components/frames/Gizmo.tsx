import { useRef } from 'react';
import type { ReactNode, PointerEvent as ReactPointerEvent } from 'react';
import type { ArtTransform } from '../../types';

/**
 * A direct-manipulation transform gizmo for the hero art on a design board:
 * drag the body to translate, corner handles to scale about the centre, the
 * stalk handle above to rotate.
 *
 * Everything is computed in *board* space. The stage applies its own fit
 * `scale()` to the whole board, so raw pointer deltas are divided by it —
 * without that, dragging drifts away from the cursor at any zoom but 100%.
 */

const HANDLES = [
  { id: 'nw', x: 0, y: 0 },
  { id: 'ne', x: 1, y: 0 },
  { id: 'se', x: 1, y: 1 },
  { id: 'sw', x: 0, y: 1 },
] as const;

/** Shift-drag snaps rotation to this increment. */
const SNAP_DEG = 15;

/** Hard stop on translation, in board px, so a flung drag can't lose the art. */
const MAX_OFFSET = 900;
const clamp = (v: number) => Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, v));

export function Gizmo({
  transform,
  onChange,
  stageScale,
  active,
  children,
}: {
  transform: ArtTransform;
  onChange: (t: ArtTransform) => void;
  /** The stage's fit scale, so pointer deltas convert back to board pixels. */
  stageScale: number;
  /** False hides the chrome — the art still renders transformed. */
  active: boolean;
  children: ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);

  /** Centre of the art box in viewport coordinates — the pivot for all gestures. */
  function centre() {
    const r = boxRef.current!.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }

  /** Shared pointer-capture loop; `onMove` receives the live event. */
  function drag(e: ReactPointerEvent, onMove: (ev: PointerEvent) => void) {
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const stop = () => {
      el.releasePointerCapture(e.pointerId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', stop);
  }

  function startTranslate(e: ReactPointerEvent) {
    const sx = e.clientX, sy = e.clientY;
    const { x, y } = transform;
    drag(e, (ev) => {
      onChange({
        ...transform,
        x: clamp(x + (ev.clientX - sx) / stageScale),
        y: clamp(y + (ev.clientY - sy) / stageScale),
      });
    });
  }

  function startScale(e: ReactPointerEvent) {
    const { cx, cy } = centre();
    const start = Math.hypot(e.clientX - cx, e.clientY - cy);
    const base = transform.scale;
    if (start < 4) return;   // pointer sitting on the pivot — ratio would explode
    drag(e, (ev) => {
      const d = Math.hypot(ev.clientX - cx, ev.clientY - cy);
      const next = Math.min(4, Math.max(0.1, (base * d) / start));
      onChange({ ...transform, scale: +next.toFixed(3) });
    });
  }

  function startRotate(e: ReactPointerEvent) {
    const { cx, cy } = centre();
    const deg = (ev: { clientX: number; clientY: number }) =>
      (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI;
    const start = deg(e);
    const base = transform.rot;
    drag(e, (ev) => {
      let next = base + (deg(ev) - start);
      if (ev.shiftKey) next = Math.round(next / SNAP_DEG) * SNAP_DEG;
      onChange({ ...transform, rot: +(((next + 540) % 360) - 180).toFixed(1) });
    });
  }

  const { x, y, rot, scale } = transform;
  // Handles must not inherit the art's scale, or they'd balloon with it.
  const counter = { transform: `translate(-50%, -50%) scale(${1 / scale})` };

  return (
    <div className="gizmo-root">
      {/*
        The board clips (by design — art is meant to bleed off the edge), and a
        clipped region is not hit-testable. So the transformed box alone is not
        a safe drag target: push the art far enough out and both it and its
        handles stop responding, stranding it. This untransformed surface always
        fills the art well and always accepts a translate, so the art can never
        be dragged somewhere it can't be dragged back from.
      */}
      {active && <span className="gizmo__grab" onPointerDown={startTranslate} />}

      <div
        ref={boxRef}
        className={`gizmo ${active ? 'is-active' : ''}`}
        style={{ transform: `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${scale})` }}
        onPointerDown={active ? startTranslate : undefined}
      >
        {children}
        {active && (
          <>
            <span className="gizmo__outline" />
            <span className="gizmo__stalk" style={{ height: 26 / scale }} />
            <button
              className="gizmo__rot"
              style={{ ...counter, top: -26 / scale }}
              title="Drag to rotate · hold Shift to snap to 15°"
              aria-label="Rotate"
              onPointerDown={startRotate}
            />
            {HANDLES.map((h) => (
              <button
                key={h.id}
                className="gizmo__handle"
                style={{ ...counter, left: `${h.x * 100}%`, top: `${h.y * 100}%` }}
                title="Drag to scale"
                aria-label={`Scale from ${h.id}`}
                onPointerDown={startScale}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}
