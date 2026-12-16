import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { HabitIcon } from '../components/HabitIcon';
import { ProgressRing } from '../components/ProgressRing';
import { SyncBadge } from '../components/SyncBadge';
import { type DayKey, addDays, formatDay, relativeDayName, startOfWeek, weekOf } from '../lib/dates';
import { activeHabits, currentStreak, dayProgress, habitsOnDay, isDone } from '../lib/stats';
import { toggleDone } from '../lib/store';
import type { SyncState } from '../lib/sync';
import type { Data, Habit } from '../lib/types';

interface TodayScreenProps {
  data: Data;
  today: DayKey;
  sync: SyncState;
  onOpenHabit: (habit: Habit) => void;
  onAddHabit: () => void;
  onOpenSettings: () => void;
}

export function TodayScreen({ data, today, sync, onOpenHabit, onAddHabit, onOpenSettings }: TodayScreenProps) {
  const [selected, setSelected] = useState(today);

  // When the date rolls over while the app is open, follow it (unless looking at another day).
  const lastToday = useRef(today);
  useEffect(() => {
    if (selected === lastToday.current) setSelected(today);
    lastToday.current = today;
  }, [today, selected]);

  const habits = useMemo(() => habitsOnDay(data, selected), [data, selected]);
  const { done, total } = useMemo(() => dayProgress(data, selected), [data, selected]);
  const hasAnyHabit = useMemo(() => activeHabits(data).length > 0, [data]);
  const isToday = selected === today;
  const allDone = total > 0 && done === total;

  return (
    <div className="screen">
      <header className="today-header">
        <div className="today-title">
          <p className="eyebrow">{formatDay(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{relativeDayName(selected, today)}</h1>
        </div>
        <SyncBadge sync={sync} onClick={onOpenSettings} />
        <ProgressRing
          value={total ? done / total : 0}
          size={58}
          stroke={6}
          className={allDone ? 'is-complete' : ''}
          label={`${done} of ${total} habits done`}
        >
          {total ? `${Math.round((done / total) * 100)}%` : '–'}
        </ProgressRing>
      </header>

      {hasAnyHabit && (
        <WeekStrip data={data} today={today} selected={selected} onSelect={setSelected} />
      )}

      {!hasAnyHabit ? (
        <div className="empty-card">
          <span className="empty-emoji" aria-hidden="true">🌱</span>
          <h2>Start your first habit</h2>
          <p>Small daily actions add up. Pick one thing you want to do every day.</p>
          <button type="button" className="btn btn-primary" onClick={onAddHabit}>
            <Plus size={18} /> Add a habit
          </button>
        </div>
      ) : (
        <>
          <div className="day-summary">
            {allDone ? (
              <span className="all-done">🎉 All done{isToday ? ' for today' : ''}!</span>
            ) : total ? (
              <span>{done} of {total} done</span>
            ) : (
              <span>No habits on this day yet.</span>
            )}
            {!isToday && (
              <button type="button" className="link-btn" onClick={() => setSelected(today)}>
                Back to today
              </button>
            )}
          </div>

          <ul className="habit-list">
            {habits.map(habit => (
              <HabitRow
                key={habit.id}
                habit={habit}
                done={isDone(data, habit.id, selected)}
                streak={currentStreak(data, habit, today)}
                isNew={habit.created === today}
                onToggle={() => toggleDone(habit.id, selected)}
                onOpen={() => onOpenHabit(habit)}
              />
            ))}
          </ul>
        </>
      )}

      {hasAnyHabit && (
        <button type="button" className="fab" onClick={onAddHabit} aria-label="Add a habit">
          <Plus size={26} />
        </button>
      )}
    </div>
  );
}

interface HabitRowProps {
  habit: Habit;
  done: boolean;
  streak: number;
  isNew: boolean;
  onToggle: () => void;
  onOpen: () => void;
}

function HabitRow({ habit, done, streak, isNew, onToggle, onOpen }: HabitRowProps) {
  const meta = streak > 0
    ? `🔥 ${streak} day${streak === 1 ? '' : 's'} streak`
    : isNew ? 'New habit' : 'Start a streak today';

  return (
    <li className={`habit-row c-${habit.color} ${done ? 'is-done' : ''}`}>
      <button type="button" className="habit-open" onClick={onOpen}>
        <HabitIcon emoji={habit.emoji} color={habit.color} />
        <span className="habit-text">
          <span className="habit-name">{habit.name}</span>
          <span className="habit-meta">{meta}</span>
        </span>
      </button>
      <button
        type="button"
        className="check-btn"
        aria-pressed={done}
        aria-label={`${habit.name}: ${done ? 'done' : 'not done'}`}
        onClick={() => {
          onToggle();
          navigator.vibrate?.(12);
        }}
      >
        <Check size={22} strokeWidth={3} />
      </button>
    </li>
  );
}

interface WeekStripProps {
  data: Data;
  today: DayKey;
  selected: DayKey;
  onSelect: (day: DayKey) => void;
}

function WeekStrip({ data, today, selected, onSelect }: WeekStripProps) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(selected));
  useEffect(() => setWeekStart(startOfWeek(selected)), [selected]);

  const firstDay = useMemo(
    () => activeHabits(data).reduce((min, h) => (h.created < min ? h.created : min), today),
    [data, today],
  );
  const days = weekOf(weekStart);
  const canGoBack = weekStart > startOfWeek(firstDay);
  const canGoForward = addDays(weekStart, 7) <= today;

  return (
    <div className="week">
      <button
        type="button"
        className="icon-btn week-nav"
        onClick={() => setWeekStart(addDays(weekStart, -7))}
        disabled={!canGoBack}
        aria-label="Previous week"
      >
        <ChevronLeft size={20} />
      </button>
      <ol className="week-days">
        {days.map(day => {
          const { done, total } = dayProgress(data, day);
          const future = day > today;
          return (
            <li key={day}>
              <button
                type="button"
                className={`week-day ${day === selected ? 'is-selected' : ''} ${day === today ? 'is-today' : ''}`}
                disabled={future}
                onClick={() => onSelect(day)}
                aria-label={`${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${done} of ${total} done`}
                aria-current={day === selected ? 'date' : undefined}
              >
                <span className="week-letter">{formatDay(day, { weekday: 'narrow' })}</span>
                <ProgressRing
                  value={total ? done / total : 0}
                  size={34}
                  stroke={3.5}
                  className={total > 0 && done === total ? 'is-complete' : ''}
                >
                  {formatDay(day, { day: 'numeric' })}
                </ProgressRing>
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="icon-btn week-nav"
        onClick={() => setWeekStart(addDays(weekStart, 7))}
        disabled={!canGoForward}
        aria-label="Next week"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
