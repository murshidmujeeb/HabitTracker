// Read-only calculations over the habit data. All pure functions, easy to test.

import { type DayKey, addDays, daysBetween, startOfWeek } from './dates';
import { logKey } from './keys';
import type { Data, Habit } from './types';

export const isDone = (data: Data, habitId: string, day: DayKey): boolean =>
  data.logs[logKey(habitId, day)]?.done === true;

const byPosition = (a: Habit, b: Habit) =>
  a.position - b.position || a.created.localeCompare(b.created) || a.id.localeCompare(b.id);

export const activeHabits = (data: Data): Habit[] =>
  data.habits.filter(h => !h.deleted).sort(byPosition);

/** Habits that existed on that day. */
export const habitsOnDay = (data: Data, day: DayKey): Habit[] =>
  activeHabits(data).filter(h => h.created <= day);

export const dayProgress = (data: Data, day: DayKey) => {
  const habits = habitsOnDay(data, day);
  const done = habits.filter(h => isDone(data, h.id, day)).length;
  return { done, total: habits.length };
};

/** Days in a row, ending today, or yesterday when today isn't checked yet (the streak is still alive). */
export const currentStreak = (data: Data, habit: Habit, today: DayKey): number => {
  let day = isDone(data, habit.id, today) ? today : addDays(today, -1);
  let streak = 0;
  while (day >= habit.created && isDone(data, habit.id, day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
};

export const bestStreak = (data: Data, habit: Habit, today: DayKey): number => {
  let best = 0;
  let run = 0;
  for (let day = habit.created; day <= today; day = addDays(day, 1)) {
    run = isDone(data, habit.id, day) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};

/** Percent of days done in the last `window` days, counting only days since the habit was added. */
export const completionRate = (data: Data, habit: Habit, today: DayKey, window = 30): number => {
  const days = Math.min(window, daysBetween(habit.created, today) + 1);
  if (days <= 0) return 0;
  let done = 0;
  for (let i = 0; i < days; i++) if (isDone(data, habit.id, addDays(today, -i))) done++;
  return Math.round((done / days) * 100);
};

export const totalDone = (data: Data, habit: Habit): number => {
  const prefix = `${habit.id}|`;
  let total = 0;
  for (const [key, log] of Object.entries(data.logs)) {
    if (log.done && key.startsWith(prefix) && key.slice(prefix.length) >= habit.created) total++;
  }
  return total;
};

/** Share of possible check-ins done this week so far (Monday to today), 0..1, or null with no habits. */
export const weekRate = (data: Data, today: DayKey): number | null => {
  let done = 0;
  let total = 0;
  for (let day = startOfWeek(today); day <= today; day = addDays(day, 1)) {
    const progress = dayProgress(data, day);
    done += progress.done;
    total += progress.total;
  }
  return total ? done / total : null;
};

export interface HeatCell {
  day: DayKey;
  /** 0..1 share of habits done, null when there were no habits or the day is in the future. */
  value: number | null;
  done: number;
  total: number;
  future: boolean;
}

/** One cell per day for the last `weeks` weeks, Monday-first columns, ending with this week. */
export const heatmap = (data: Data, today: DayKey, weeks: number): HeatCell[] => {
  const first = addDays(startOfWeek(today), -7 * (weeks - 1));
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const day = addDays(first, i);
    if (day > today) return { day, value: null, done: 0, total: 0, future: true };
    const { done, total } = dayProgress(data, day);
    return { day, value: total ? done / total : null, done, total, future: false };
  });
};
