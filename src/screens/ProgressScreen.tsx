import { useMemo } from 'react';
import { HabitIcon } from '../components/HabitIcon';
import { type DayKey, formatDay } from '../lib/dates';
import {
  activeHabits, bestStreak, completionRate, currentStreak, dayProgress, heatmap, totalDone, weekRate,
  type HeatCell,
} from '../lib/stats';
import type { Data, Habit } from '../lib/types';

const WEEKS = 20;

interface ProgressScreenProps {
  data: Data;
  today: DayKey;
  onOpenHabit: (habit: Habit) => void;
}

export function ProgressScreen({ data, today, onOpenHabit }: ProgressScreenProps) {
  const habits = useMemo(() => activeHabits(data), [data]);

  const rows = useMemo(() => habits.map(habit => ({
    habit,
    current: currentStreak(data, habit, today),
    best: bestStreak(data, habit, today),
    rate: completionRate(data, habit, today),
    total: totalDone(data, habit),
  })), [data, habits, today]);

  const summary = useMemo(() => {
    const todayProgress = dayProgress(data, today);
    const week = weekRate(data, today);
    const best = rows.reduce<{ days: number; emoji: string } | null>(
      (top, row) => (row.best > (top?.days ?? 0) ? { days: row.best, emoji: row.habit.emoji } : top), null);
    const checkIns = rows.reduce((sum, row) => sum + row.total, 0);
    return { todayProgress, week, best, checkIns };
  }, [data, rows, today]);

  const cells = useMemo(() => heatmap(data, today, WEEKS), [data, today]);

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Progress</h1>
      </header>

      {habits.length === 0 ? (
        <div className="empty-card">
          <span className="empty-emoji" aria-hidden="true">📈</span>
          <h2>Nothing to show yet</h2>
          <p>Add a habit and check it off for a few days. Your streaks and history will appear here.</p>
        </div>
      ) : (
        <>
          <section className="stat-grid" aria-label="Summary">
            <Stat label="Today" value={`${summary.todayProgress.done}/${summary.todayProgress.total}`} />
            <Stat label="This week" value={summary.week === null ? '–' : `${Math.round(summary.week * 100)}%`} />
            <Stat
              label="Best streak"
              value={summary.best ? `${summary.best.days} ${summary.best.days === 1 ? 'day' : 'days'}` : '0 days'}
              hint={summary.best?.emoji}
            />
            <Stat label="Check-ins" value={String(summary.checkIns)} />
          </section>

          <section className="card">
            <h2 className="card-title">Last {WEEKS} weeks</h2>
            <Heatmap cells={cells} />
          </section>

          <section className="card">
            <h2 className="card-title">Habits</h2>
            <ul className="stats-list">
              {rows.map(({ habit, current, best, rate }) => (
                <li key={habit.id}>
                  <button type="button" className={`stats-row c-${habit.color}`} onClick={() => onOpenHabit(habit)}>
                    <HabitIcon emoji={habit.emoji} color={habit.color} size="sm" />
                    <span className="stats-text">
                      <span className="habit-name">{habit.name}</span>
                      <span className="habit-meta">🔥 {current} now · best {best}</span>
                    </span>
                    <span className="stats-rate">
                      <span className="rate-value">{rate}%</span>
                      <span className="rate-bar" aria-hidden="true"><span style={{ width: `${rate}%` }} /></span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="footnote">Percent of days done in the last 30 days (or since the habit was added).</p>
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}{hint && <span className="stat-hint" aria-hidden="true"> {hint}</span>}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

const level = (cell: HeatCell) => {
  if (cell.future) return 'none';
  if (!cell.value) return '0';
  if (cell.value <= 0.25) return '1';
  if (cell.value <= 0.5) return '2';
  if (cell.value < 1) return '3';
  return '4';
};

function Heatmap({ cells }: { cells: HeatCell[] }) {
  // A month label goes above the first column (week) that starts in a new month.
  const monthLabels = Array.from({ length: cells.length / 7 }, (_, week) => {
    const monday = cells[week * 7].day;
    const previous = week > 0 ? cells[(week - 1) * 7].day : null;
    return !previous || monday.slice(5, 7) !== previous.slice(5, 7)
      ? formatDay(monday, { month: 'short' })
      : '';
  });

  return (
    <div className="heatmap" role="img" aria-label={`Share of habits done each day over the last ${WEEKS} weeks`}>
      <div className="heatmap-months" aria-hidden="true">
        {monthLabels.map((label, i) => <span key={i}>{label}</span>)}
      </div>
      <div className="heatmap-body">
        <div className="heatmap-days" aria-hidden="true">
          <span>M</span><span /><span>W</span><span /><span>F</span><span /><span />
        </div>
        <div className="heatmap-grid">
          {cells.map(cell => (
            <span
              key={cell.day}
              className={`heat-cell level-${level(cell)}`}
              title={cell.total ? `${formatDay(cell.day, { weekday: 'short', day: 'numeric', month: 'short' })}: ${cell.done} of ${cell.total}` : undefined}
            />
          ))}
        </div>
      </div>
      <div className="heatmap-legend" aria-hidden="true">
        <span>Less</span>
        {['0', '1', '2', '3', '4'].map(l => <span key={l} className={`heat-cell level-${l}`} />)}
        <span>More</span>
      </div>
    </div>
  );
}
