import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from 'react';
import { buzz } from './labels';

interface HoldButtonProps {
  label: string;
  /** Shown for a moment once the hold is complete. */
  doneLabel: string;
  onDone: () => void;
  /** How long to hold, in milliseconds. */
  duration?: number;
}

/**
 * A button you press and hold: it fills up, then confirms. Holding makes a promise feel like one.
 * Keyboards and screen readers activate it straight away, as with any button.
 */
export function HoldButton({ label, doneLabel, onDone, duration = 1300 }: HoldButtonProps) {
  const [state, setState] = useState<'idle' | 'holding' | 'done'>('idle');
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const complete = () => {
    setState('done');
    buzz();
    timer.current = window.setTimeout(onDone, 450);
  };
  const start = (event: PointerEvent) => {
    if (state === 'done' || event.button !== 0) return;
    try {
      // Keep the hold going if a finger drifts off the button.
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* not every pointer can be captured */
    }
    setState('holding');
    buzz();
    timer.current = window.setTimeout(complete, duration);
  };
  const stop = () => {
    if (state !== 'holding') return;
    window.clearTimeout(timer.current);
    setState('idle');
  };

  return (
    <button
      type="button"
      className={`btn btn-primary btn-lg btn-block hold-btn is-${state}`}
      style={{ '--hold': `${duration}ms` } as CSSProperties}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerCancel={stop}
      onContextMenu={event => event.preventDefault()}
      // A click with no pointer behind it (Enter, Space, a screen reader) confirms right away.
      onClick={event => { if (event.detail === 0 && state === 'idle') complete(); }}
    >
      <span className="hold-fill" aria-hidden="true" />
      <span className="hold-label">{state === 'done' ? doneLabel : state === 'holding' ? 'Keep holding…' : label}</span>
    </button>
  );
}
