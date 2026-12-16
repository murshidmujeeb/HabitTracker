import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { HabitIcon } from '../components/HabitIcon';
import { Sheet } from '../components/Sheet';
import { type DayKey, addMonths, formatDay, monthGrid, startOfMonth, weekOf } from '../lib/dates';
import { bestStreak, completionRate, currentStreak, isDone, totalDone } from '../lib/stats';
import { toggleDone } from '../lib/store';
import type { Data, Habit } from '../lib/types';

interface HabitDetailProps {
  habit: Habit;
  data: Data;
  today: DayKey;
  onEdit: () => void;
  onClose: () => void;
}

export function HabitDetail({ habit, data, today, onEdit, onClose }: HabitDetailProps) {
  const [month, setMonth] = useState(() => startOfMonth(today));

  const stats = useMemo(() => ({
    current: currentStreak(data, habit, today),
    best: bestStreak(data, habit, today),
    rate: completionRate(data, habit, today),
    total: totalDone(data, habit),
  }), [data, habit, today]);

  const cells = monthGrid(month);
  const canGoBack = month > startOfMonth(habit.created);
  const canGoForward = month < startOfMonth(today);

  return (
    <Sheet title={habit.name} onClose={onClose}>
      <div className={`detail-hero c-${habit.color}`}>
        <HabitIcon emoji={habit.emoji} color={habit.color} size="lg" />
        <p>Since {formatDay(habit.created, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <button type="button" className="btn btn-secondary btn-small" onClick={onEdit}>
          <Pencil size={16} /> Edit
        </button>
      </div>

      <div className={`detail-stats c-${habit.color}`}>
        <MiniStat value={stats.current} label="Current streak" />
        <MiniStat value={stats.best} label="Best streak" />
        <MiniStat value={`${stats.rate}%`} label="Last 30 days" />
        <MiniStat value={stats.total} label="Times done" />
      </div>

      <div className={`calendar c-${habit.color}`}>
        <div className="calendar-head">
          <button type="button" className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} disabled={!canGoBack} aria-label="Previous month">
            <ChevronLeft size={20} />
          </button>
          <h3>{formatDay(month, { month: 'long', year: 'numeric' })}</h3>
          <button type="button" className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} disabled={!canGoForward} aria-label="Next month">
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="calendar-grid">
          {weekOf(month).map(day => (
            <span key={day} className="calendar-weekday" aria-hidden="true">
              {formatDay(day, { weekday: 'narrow' })}
            </span>
          ))}
          {cells.map((day, i) => {
            if (!day) return <span key={`blank-${i}`} />;
            const done = isDone(data, habit.id, day);
            const outside = day < habit.created || day > today;
            return (
              <button
                key={day}
                type="button"
                className={`calendar-day ${done ? 'is-done' : ''} ${day === today ? 'is-today' : ''}`}
                disabled={outside}
                aria-pressed={outside ? undefined : done}
                aria-label={`${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}${outside ? '' : done ? ': done' : ': not done'}`}
                onClick={() => toggleDone(habit.id, day)}
              >
                {Number(day.slice(8))}
              </button>
            );
          })}
        </div>
        <p className="footnote">Tap a day to mark it done or not done.</p>
      </div>
    </Sheet>
  );
}

function MiniStat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="mini-stat">
      <span className="mini-stat-value">{value}</span>
      <span className="mini-stat-label">{label}</span>
    </div>
  );
}
