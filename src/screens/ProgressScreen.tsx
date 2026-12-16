import { useMemo } from 'react';
import { HabitIcon, Icon } from '../components/Icon';
import { ProgressRing } from '../components/ProgressRing';
import type { UiIconName } from '../lib/icon-data';
import { type DayKey, addDays, formatDay, weekOf } from '../lib/dates';
import {
  activeHabits, bestStreak, completionRate, currentStreak, dayProgress, habitStrength,
  heatmap, slipsSince, strengthLabel, streakUnit, timesDone, weekdayInsight, weekdayName, type HeatCell,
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

  const rows = useMemo(() => habits
    .map(habit => ({
      habit,
      strength: habitStrength(data, habit, today),
      current: currentStreak(data, habit, today),
      best: bestStreak(data, habit, today),
      rate: completionRate(data, habit, today),
      slips: habit.kind === 'quit' ? slipsSince(data, habit, addDays(today, -29)) : 0,
    }))
    .sort((a, b) => b.strength - a.strength), [data, habits, today]);

  const week = useMemo(() => weekOf(today).map(day => ({ day, ...dayProgress(data, day, today) })), [data, today]);
  const weekDone = week.filter(d => d.day <= today).reduce((s, d) => s + d.done, 0);
  const weekTotal = week.filter(d => d.day <= today).reduce((s, d) => s + d.total, 0);

  const summary = useMemo(() => {
    const building = rows.filter(r => r.habit.kind !== 'quit');
    const quitting = rows.filter(r => r.habit.kind === 'quit');
    return {
      checkIns: building.reduce((sum, r) => sum + timesDone(data, r.habit), 0),
      bestRun: building.reduce<(typeof rows)[number] | null>((top, r) => (r.current > (top?.current ?? 0) ? r : top), null),
      cleanDays: quitting.reduce((sum, r) => sum + r.current, 0),
      hasQuit: quitting.length > 0,
      strongest: rows[0] ?? null,
    };
  }, [data, rows]);

  const insight = useMemo(() => weekdayInsight(data, today), [data, today]);
  const cells = useMemo(() => heatmap(data, today, WEEKS), [data, today]);

  return (
    <div className="screen">
      <header className="top-bar">
        <div>
          <span className="eyebrow">How it’s going</span>
          <h1 className="title">Progress</h1>
        </div>
      </header>

      {habits.length === 0 ? (
        <section className="glass note-card">
          <span className="row-icon is-lime" style={{ width: 52, height: 52, borderRadius: 17 }}><Icon name="progress" size={26} /></span>
          <div>
            <strong>Nothing to show yet</strong>
            <p>Add a habit and check it off for a few days. Your history and habit strength will show up here.</p>
          </div>
        </section>
      ) : (
        <>
          <section className="card progress-hero" aria-label="This week">
            <div className="card-head">
              <div>
                <span className="eyebrow">This week</span>
                <span className="display">{weekTotal ? Math.round((weekDone / weekTotal) * 100) : 0}<small>%</small></span>
              </div>
              <span className="tag tag-ok">{weekDone} of {weekTotal} done</span>
            </div>
            <div className="week-bars" role="img" aria-label="Share of habits done each day this week">
              {week.map(({ day, done, total }) => {
                const share = total ? done / total : 0;
                return (
                  <div key={day} className={`week-bar ${day === today ? 'is-today' : ''} ${day > today ? 'is-future' : ''}`}>
                    <div className="week-bar-track">
                      <div className={`week-bar-fill ${share === 1 ? 'is-full' : ''}`} style={{ height: `${day > today ? 0 : Math.max(share * 100, done ? 8 : 0)}%` }} />
                    </div>
                    <span className="week-bar-label">{formatDay(day, { weekday: 'narrow' })}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="stat-grid" aria-label="Summary">
            <Stat
              icon="fire"
              value={summary.bestRun ? String(summary.bestRun.current) : '0'}
              unit={summary.bestRun ? streakUnit(summary.bestRun.habit, summary.bestRun.current) : 'days'}
              label={summary.bestRun ? `Best run · ${summary.bestRun.habit.name}` : 'Best run'}
            />
            <Stat icon="check" value={summary.checkIns.toLocaleString()} label="Times done" />
            {summary.hasQuit
              ? <Stat icon="shield" value={summary.cleanDays.toLocaleString()} unit={summary.cleanDays === 1 ? 'day' : 'days'} label="Clean days" />
              : <Stat icon="explore" value={String(habits.length)} label="Active habits" />}
            <Stat
              icon="trophy"
              value={summary.strongest ? `${summary.strongest.strength}` : '0'}
              unit="%"
              label={summary.strongest ? `Strongest · ${summary.strongest.habit.name}` : 'Strongest'}
            />
          </section>

          {insight && insight.best.rate > insight.worst.rate && (
            <section className="glass insight">
              <span className="stat-icon"><Icon name="idea" size={20} fill /></span>
              <p>
                <strong>{weekdayName(insight.best.weekday)}s go best</strong> ({Math.round(insight.best.rate * 100)}%).{' '}
                {weekdayName(insight.worst.weekday)}s are hardest ({Math.round(insight.worst.rate * 100)}%): plan something small for them.
              </p>
            </section>
          )}

          <section className="card">
            <div className="card-head">
              <h2 className="card-title">Last {WEEKS} weeks</h2>
              <span className="section-note">Every day, all habits</span>
            </div>
            <Heatmap cells={cells} />
          </section>

          <section className="section" aria-label="Habit strength">
            <div className="section-head">
              <h2 className="section-title">Habit strength</h2>
              <span className="section-note">Grows over ~66 good days</span>
            </div>
            <div className="list">
              {rows.map(({ habit, strength, current, best, rate, slips }) => (
                <button key={habit.id} type="button" className={`strength-row glass c-${habit.color}`} onClick={() => onOpenHabit(habit)}>
                  <HabitIcon icon={habit.emoji} name={habit.name} color={habit.color} size="sm" />
                  <span className="habit-body">
                    <span className="habit-name">{habit.name}</span>
                    <span className="habit-sub">
                      {habit.kind === 'quit'
                        ? <>{current} {current === 1 ? 'day' : 'days'} clean · longest {best} · {slips} {slips === 1 ? 'slip' : 'slips'} in 30 days</>
                        : <>{strengthLabel(strength)} · best {best}{rate !== null ? ` · ${rate}% last 30 days` : ''}</>}
                    </span>
                  </span>
                  <ProgressRing value={strength / 100} size={48} stroke={5} className="ring-habit" label={`Strength ${strength}%`}>
                    {strength}
                  </ProgressRing>
                </button>
              ))}
            </div>
            <p className="footnote" style={{ padding: '0 4px' }}>
              Strength rises with every good day and dips a little after a miss, so one bad day never
              wipes out your progress. Skipped days and rest days don’t count against you.
            </p>
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ icon, value, unit, label }: { icon: UiIconName; value: string; unit?: string; label: string }) {
  return (
    <div className="stat glass">
      <span className="stat-icon"><Icon name={icon} size={20} fill /></span>
      <span className="stat-value">{value}{unit && <small className={unit === '%' ? 'is-tight' : undefined}>{unit}</small>}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

const level = (cell: HeatCell) => {
  if (!cell.value) return '0';
  if (cell.value <= 0.25) return '1';
  if (cell.value <= 0.5) return '2';
  if (cell.value < 1) return '3';
  return '4';
};

function Heatmap({ cells }: { cells: HeatCell[] }) {
  // A month name sits above the first week that starts in a new month.
  const months = Array.from({ length: cells.length / 7 }, (_, week) => {
    const monday = cells[week * 7].day;
    const previous = week > 0 ? cells[(week - 1) * 7].day : null;
    return !previous || monday.slice(5, 7) !== previous.slice(5, 7) ? formatDay(monday, { month: 'short' }) : '';
  });

  return (
    <div className="heatmap-wrap" role="img" aria-label={`Share of habits done each day over the last ${WEEKS} weeks`}>
      <div className="heatmap-months" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
        {months.map((label, i) => <span key={i}>{label}</span>)}
      </div>
      <div className="heatmap" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
        {cells.map(cell => (
          <span
            key={cell.day}
            className={`heat ${cell.future ? 'is-future' : ''}`}
            data-level={cell.future ? undefined : level(cell)}
            title={cell.total ? `${formatDay(cell.day, { weekday: 'short', day: 'numeric', month: 'short' })}: ${cell.done} of ${cell.total}` : undefined}
          />
        ))}
      </div>
      <div className="heat-legend" aria-hidden="true">
        <span>Less</span>
        {['0', '1', '2', '3', '4'].map(l => <span key={l} className="heat" data-level={l} />)}
        <span>More</span>
      </div>
    </div>
  );
}
