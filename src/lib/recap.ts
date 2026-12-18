// The Monday recap: a short look back at last week.
import { addDays, type DayKey, startOfWeek } from './dates';
import { activeHabits, dayProgress, habitStrength, isDone } from './stats';
import type { Data, Habit } from './types';

export interface Recap {
  /** Monday of the week. */
  week: DayKey;
  done: number;
  total: number;
  /** 0–100. */
  rate: number;
  checkIns: number;
  /** The day with the best share done (ties go to the day with more done). */
  bestDay: DayKey | null;
  strongest: { habit: Habit; strength: number } | null;
  /** Habits done most often that week, most first. */
  top: Habit[];
}

/** The recap for the week starting `week`, or null when nothing was planned. */
export const weekRecap = (data: Data, week: DayKey, today: DayKey): Recap | null => {
  const habits = activeHabits(data);
  const lastDay = addDays(week, 6);
  let done = 0;
  let total = 0;
  let bestDay: DayKey | null = null;
  let bestScore = -1;
  for (let i = 0; i < 7; i++) {
    const day = addDays(week, i);
    if (day > today) break;
    const p = dayProgress(data, day, today);
    done += p.done;
    total += p.total;
    const score = p.total ? p.done / p.total + p.done / 1000 : -1;
    if (p.done > 0 && score > bestScore) {
      bestScore = score;
      bestDay = day;
    }
  }
  if (!total) return null;

  const building = habits.filter(h => h.kind !== 'quit' && h.created <= lastDay);
  const counts = building.map(habit => ({
    habit,
    count: Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter(d => d <= today && isDone(data, habit, d)).length,
  }));
  const strongest = building
    .map(habit => ({ habit, strength: habitStrength(data, habit, lastDay < today ? lastDay : today) }))
    .sort((a, b) => b.strength - a.strength)[0] ?? null;

  return {
    week,
    done,
    total,
    rate: Math.round((done / total) * 100),
    checkIns: counts.reduce((sum, c) => sum + c.count, 0),
    bestDay,
    strongest: strongest && strongest.strength > 0 ? strongest : null,
    top: counts.filter(c => c.count > 0).sort((a, b) => b.count - a.count).map(c => c.habit),
  };
};

/** Last week's recap, if there is one. */
export const lastWeekRecap = (data: Data, today: DayKey) =>
  weekRecap(data, addDays(startOfWeek(today), -7), today);

/** A kind line to go with the week, matched to how it went. */
export const recapMessage = (rate: number) =>
  rate >= 90 ? 'What a week. Keep it rolling.'
  : rate >= 60 ? 'A solid week. Small steps add up.'
  : rate >= 30 ? 'A good start. Pick one habit to focus on this week.'
  : 'New week, fresh start. Begin with just one habit.';
