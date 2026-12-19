import { type KeyboardEvent, useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/** Height of one row of the wheel, in px (keep in step with .wheel-item in styles.css). */
const ROW = 44;

/** Whether this device shows times as 12-hour, with AM and PM. */
export const uses12Hour = (() => {
  try {
    const cycle = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;
    return cycle === 'h11' || cycle === 'h12';
  } catch {
    return false;
  }
})();

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

const pad = (n: number) => String(n).padStart(2, '0');

/** "07:30" shown the way this device shows times ("7:30 AM" or "07:30"). */
export const formatTime = (hhmm: string) => {
  const t = toMinutes(hhmm);
  return new Date(2000, 0, 1, Math.floor(t / 60), t % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

/** "8 hours" or "7 h 30 min": the time from going to bed until waking up. */
export const sleepLength = (sleep: string, wake: string) => {
  const span = (toMinutes(wake) - toMinutes(sleep) + 24 * 60) % (24 * 60);
  const h = Math.floor(span / 60);
  const m = span % 60;
  if (!m) return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  return h ? `${h} h ${m} min` : `${m} min`;
};

const dayPeriods = (() => {
  const label = (hour: number) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', hour12: true })
    .formatToParts(new Date(2000, 0, 1, hour))
    .find(p => p.type === 'dayPeriod')?.value ?? (hour < 12 ? 'AM' : 'PM');
  try {
    return [label(9), label(21)];
  } catch {
    return ['AM', 'PM'];
  }
})();

const HOURS_24 = Array.from({ length: 24 }, (_, i) => pad(i));
const HOURS_12 = Array.from({ length: 12 }, (_, i) => String(i === 0 ? 12 : i));
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));

interface TimeWheelProps {
  /** "HH:MM", 24-hour. */
  value: string;
  onChange: (value: string) => void;
  label: string;
}

/** An iPhone-style time picker: scroll the hours and minutes (in steps of 5) like a drum. */
export function TimeWheel({ value, onChange, label }: TimeWheelProps) {
  const total = toMinutes(value);
  const hour = Math.floor(total / 60);
  const minuteIndex = Math.min(11, Math.round((total % 60) / 5));

  const set = (h: number, mIndex: number) => onChange(`${pad(h)}:${pad(mIndex * 5)}`);

  return (
    <div className="wheel" role="group" aria-label={label}>
      <span className="wheel-band" aria-hidden="true" />
      {uses12Hour ? (
        <>
          <WheelColumn label="Hour" items={HOURS_12} index={hour % 12} onChange={i => set(i + (hour >= 12 ? 12 : 0), minuteIndex)} />
          <span className="wheel-sep" aria-hidden="true">:</span>
          <WheelColumn label="Minutes" items={MINUTES} index={minuteIndex} onChange={i => set(hour, i)} />
          <WheelColumn label="AM or PM" items={dayPeriods} index={hour >= 12 ? 1 : 0} onChange={i => set((hour % 12) + i * 12, minuteIndex)} narrow />
        </>
      ) : (
        <>
          <WheelColumn label="Hour" items={HOURS_24} index={hour} onChange={i => set(i, minuteIndex)} />
          <span className="wheel-sep" aria-hidden="true">:</span>
          <WheelColumn label="Minutes" items={MINUTES} index={minuteIndex} onChange={i => set(hour, i)} />
        </>
      )}
    </div>
  );
}

interface ColumnProps {
  items: string[];
  index: number;
  onChange: (index: number) => void;
  label: string;
  narrow?: boolean;
}

function WheelColumn({ items, index, onChange, label, narrow }: ColumnProps) {
  const ref = useRef<HTMLDivElement>(null);
  // The row the wheel rests on (what the parent last heard about).
  const resting = useRef(index);
  // The row nearest the middle right now, for the little tick as rows pass by.
  const passing = useRef(index);
  const moving = useRef(false);
  const settleTimer = useRef(0);
  const frame = useRef(0);
  const mounted = useRef(false);

  // Tilt and fade the rows by their distance from the middle, like a drum.
  const paint = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const middle = el.scrollTop / ROW;
    Array.from(el.children).forEach((child, i) => {
      const row = child as HTMLElement;
      const d = i - middle;
      row.style.transform = `rotateX(${(-d * 20).toFixed(1)}deg)`;
      row.style.opacity = String(Math.max(0.12, 1 - Math.abs(d) * 0.3).toFixed(2));
      row.classList.toggle('is-current', Math.abs(d) < 0.5);
    });
  }, []);

  // Follow changes from outside (and set the starting position without animating).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!mounted.current) {
      el.scrollTop = index * ROW;
      mounted.current = true;
      paint();
      return;
    }
    if (index !== resting.current) {
      resting.current = index;
      moving.current = true;
      el.scrollTo({ top: index * ROW, behavior: 'smooth' });
    }
  }, [index, paint]);

  // Inside a sheet that hasn't opened yet the column has no size, so the starting
  // position above doesn't stick. Place it again as soon as it gets a size.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      if (el.clientHeight === 0) return false;
      if (Math.abs(el.scrollTop - resting.current * ROW) > 1) {
        el.scrollTop = resting.current * ROW;
        paint();
      }
      return true;
    };
    if (place() || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (place()) observer.disconnect();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [paint]);

  useEffect(() => () => {
    clearTimeout(settleTimer.current);
    cancelAnimationFrame(frame.current);
  }, []);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(paint);

    const near = Math.round(el.scrollTop / ROW);
    if (near !== passing.current) {
      passing.current = near;
      if (!moving.current) {
        try {
          navigator.vibrate?.(4);
        } catch {
          /* not supported */
        }
      }
    }

    clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      moving.current = false;
      const at = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ROW)));
      if (Math.abs(el.scrollTop - at * ROW) > 1) el.scrollTo({ top: at * ROW, behavior: 'smooth' });
      if (at !== resting.current) {
        resting.current = at;
        onChange(at);
      }
    }, 140);
  };

  const go = (i: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ top: Math.max(0, Math.min(items.length - 1, i)) * ROW, behavior: 'smooth' });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -3, PageDown: 3 };
    if (event.key in steps) go(resting.current + steps[event.key]);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(items.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={ref}
      className={`wheel-col ${narrow ? 'is-narrow' : ''}`}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="spinbutton"
      aria-label={label}
      aria-valuenow={index}
      aria-valuemin={0}
      aria-valuemax={items.length - 1}
      aria-valuetext={items[index]}
    >
      {items.map((item, i) => (
        <div key={item} className="wheel-item" onClick={() => go(i)}>{item}</div>
      ))}
    </div>
  );
}

/** Text whose changed characters roll in, like a flip clock. */
export function Rolling({ text }: { text: string }) {
  return (
    <span className="rolling" aria-label={text}>
      {Array.from(text).map((ch, i) => (
        <span key={`${i}-${ch}`} className="rolling-ch" aria-hidden="true">{ch}</span>
      ))}
    </span>
  );
}
