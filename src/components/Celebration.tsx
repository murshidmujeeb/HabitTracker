import { type CSSProperties, useEffect, useMemo } from 'react';
import { Icon } from './Icon';

const COLORS = ['#c8f55a', '#f2f5ec', '#93e46e', '#ffca63', '#dbfb84'];

/** Confetti and a short "All done" banner, for the moment the last habit of the day is checked off. */
export function Celebration({ onDone }: { onDone: () => void }) {
  const pieces = useMemo(() => Array.from({ length: 44 }, (_, i) => {
    const r = (min: number, max: number) => min + Math.random() * (max - min);
    return {
      '--x': `${r(0, 100).toFixed(1)}vw`,
      '--c': COLORS[i % COLORS.length],
      '--w': `${Math.round(r(6, 10))}px`,
      '--h': `${Math.round(r(10, 16))}px`,
      '--d': `${r(1.8, 2.8).toFixed(2)}s`,
      '--delay': `${r(0, 0.45).toFixed(2)}s`,
      '--drift': `${Math.round(r(-70, 70))}px`,
      '--spin': `${Math.round(r(360, 900)) * (i % 2 ? 1 : -1)}deg`,
    } as CSSProperties;
  }), []);

  useEffect(() => {
    try {
      navigator.vibrate?.([18, 60, 28]);
    } catch {
      /* not supported */
    }
    const timer = setTimeout(onDone, 3200);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <>
      <div className="confetti" aria-hidden="true">
        {pieces.map((style, i) => <i key={i} style={style} />)}
      </div>
      <div className="done-banner" role="status">
        <Icon name="check" size={20} /> All done for today
      </div>
    </>
  );
}
