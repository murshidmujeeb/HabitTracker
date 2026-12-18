// Read-only calculations over the habit data. All pure functions, easy to test.
//
// Some ideas from habit research shape these numbers:
// - A habit is judged on the days it's planned. Rest days and skipped days
//   (sick, travelling) never count against it.
// - Weekly habits ("3 times a week") are judged per week, not per day.
// - Habit strength grows towards 100% over about 66 successful days, the
//   average time habits took to become automatic in Lally et al.'s study. One
//   missed day only costs a little, like in that study, instead of wiping
//   everything out the way a broken streak does.

import { type DayKey, addDays, formatDay, fromDayKey, startOfWeek } from './dates';
import { logKey } from './keys';
import type { Data, Habit, LogEntry, TimeOfDay } from './types';

// ---------- Basics ----------

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (day: DayKey) => (fromDayKey(day).getDay() + 6) % 7;

export const entryOf = (data: Data, habitId: string, day: DayKey): LogEntry | undefined =>
  data.logs[logKey(habitId, day)];

export const valueOn = (data: Data, habit: Habit, day: DayKey) => entryOf(data, habit.id, day)?.value ?? 0;

/** Did the day go as planned? For quit habits that means no slip. */
export const succeeded = (habit: Habit, entry: LogEntry | undefined) => {
  const value = entry?.value ?? 0;
  if (habit.kind === 'quit') return value === 0;
  if (habit.kind === 'amount') return value >= habit.target;
  return value >= 1;
};

export const isDone = (data: Data, habit: Habit, day: DayKey) => succeeded(habit, entryOf(data, habit.id, day));

export const isSkipped = (data: Data, habit: Habit, day: DayKey) => Boolean(entryOf(data, habit.id, day)?.skipped);

/** Not deleted, in display order. */
export const activeHabits = (data: Data): Habit[] =>
  data.habits
    .filter(h => !h.deleted)
    .sort((a, b) => a.position - b.position || a.created.localeCompare(b.created) || a.id.localeCompare(b.id));

/** Is the habit planned for this weekday? (Daily and weekly habits: any day.) */
export const isPlanned = (habit: Habit, day: DayKey) =>
  habit.schedule.type !== 'days' || habit.schedule.days.includes(weekdayIndex(day));

/** Habits to show on a day: existing by then and planned that weekday. */
export const habitsOnDay = (data: Data, day: DayKey) =>
  activeHabits(data).filter(h => h.created <= day && isPlanned(h, day));

const TIME_ORDER: Record<TimeOfDay, number> = { morning: 0, afternoon: 1, evening: 2, anytime: 3 };
export const byTimeOfDay = (a: Habit, b: Habit) => TIME_ORDER[a.time] - TIME_ORDER[b.time];

/** Successful days in the week containing `day`, counting only days up to `upTo`. */
export const doneInWeek = (data: Data, habit: Habit, day: DayKey, upTo: DayKey = addDays(startOfWeek(day), 6)) => {
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(startOfWeek(day), i);
    if (d >= habit.created && d <= upTo && isDone(data, habit, d)) count++;
  }
  return count;
};

/** Does this habit count towards the day's "x of y done"? Quit habits are shown separately. */
export const countsOnDay = (data: Data, habit: Habit, day: DayKey, today: DayKey) => {
  if (habit.kind === 'quit' || habit.created > day || isSkipped(data, habit, day)) return false;
  if (habit.schedule.type === 'weekly') {
    if (isDone(data, habit, day)) return true;
    // Weekly habits never count as missed on a single day; today they show while the week's goal is open.
    return day === today && doneInWeek(data, habit, day) < habit.schedule.times;
  }
  return isPlanned(habit, day);
};

export const dayProgress = (data: Data, day: DayKey, today: DayKey = day) => {
  let done = 0;
  let total = 0;
  for (const habit of activeHabits(data)) {
    if (!countsOnDay(data, habit, day, today)) continue;
    total++;
    if (isDone(data, habit, day)) done++;
  }
  return { done, total };
};

/**
 * Perfect days in a row: days where everything planned was done. Days with nothing
 * planned don't break the run, and today doesn't either while it's still open.
 */
export const perfectDays = (data: Data, today: DayKey) => {
  const habits = activeHabits(data);
  if (!habits.length) return 0;
  const first = habits.reduce((min, h) => (h.created < min ? h.created : min), today);
  let streak = 0;
  for (let day = today; day >= first; day = addDays(day, -1)) {
    const { done, total } = dayProgress(data, day, today);
    if (!total) continue;
    if (done === total) streak++;
    else if (day !== today) break;
  }
  return streak;
};

// ---------- Periods: the days (or weeks) a habit is judged on ----------

interface Period {
  key: DayKey;
  success: boolean;
  /** Today / this week, not done yet: not a miss (yet). */
  open: boolean;
}

const dayPeriods = (data: Data, habit: Habit, today: DayKey): Period[] => {
  const periods: Period[] = [];
  for (let d = habit.created; d <= today; d = addDays(d, 1)) {
    if (!isPlanned(habit, d)) continue;
    const entry = entryOf(data, habit.id, d);
    if (entry?.skipped) continue;
    const success = succeeded(habit, entry);
    periods.push({ key: d, success, open: d === today && !success && habit.kind !== 'quit' });
  }
  return periods;
};

const weekPeriods = (data: Data, habit: Habit, today: DayKey, times: number): Period[] => {
  const periods: Period[] = [];
  const firstWeek = startOfWeek(habit.created);
  const thisWeek = startOfWeek(today);
  for (let week = firstWeek; week <= thisWeek; week = addDays(week, 7)) {
    let done = 0;
    let skipped = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(week, i);
      if (d < habit.created || d > today) continue;
      const entry = entryOf(data, habit.id, d);
      if (entry?.skipped) skipped++;
      else if (succeeded(habit, entry)) done++;
    }
    // The first week may have started part-way through; skipped days lower the goal.
    const daysAvailable = week === firstWeek ? 7 - weekdayIndex(habit.created) : 7;
    const need = Math.max(0, Math.min(times, daysAvailable) - skipped);
    if (need === 0 && done === 0) continue; // a week off
    const success = done >= need;
    periods.push({ key: week, success, open: week === thisWeek && !success });
  }
  return periods;
};

const periodsOf = (data: Data, habit: Habit, today: DayKey): Period[] =>
  habit.created > today ? []
  : habit.schedule.type === 'weekly' ? weekPeriods(data, habit, today, habit.schedule.times)
  : dayPeriods(data, habit, today);

// ---------- Streaks ----------

/**
 * Current run of successful days (or weeks). Today not done yet doesn't break it.
 * For quit habits: clean days in a row, today included.
 */
export const currentStreak = (data: Data, habit: Habit, today: DayKey) => {
  const periods = periodsOf(data, habit, today);
  let i = periods.length - 1;
  if (i >= 0 && periods[i].open) i--;
  let streak = 0;
  for (; i >= 0 && periods[i].success; i--) streak++;
  return streak;
};

export const bestStreak = (data: Data, habit: Habit, today: DayKey) => {
  let best = 0;
  let run = 0;
  for (const p of periodsOf(data, habit, today)) {
    run = p.success ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};

/** Good, then a miss, then good again right away: the person came back after missing one. */
export const bouncedBack = (data: Data, habit: Habit, today: DayKey) => {
  if (habit.kind === 'quit') return false;
  const periods = periodsOf(data, habit, today);
  return periods.some((p, i) =>
    i > 0 && periods[i - 1].success && !p.success && !p.open && periods[i + 1]?.success === true);
};

export const streakUnit = (habit: Habit, n: number) => {
  if (habit.schedule.type === 'weekly') return n === 1 ? 'week' : 'weeks';
  return n === 1 ? 'day' : 'days';
};

// ---------- Strength and rates ----------

const DAY_RATE = 1 - Math.pow(0.05, 1 / 66); // 66 successes in a row → 95%
const WEEK_RATE = 1 - Math.pow(0.05, 1 / 10); // 10 good weeks in a row → 95%

/** 0–100. Grows with each success, dips a little with each miss. */
export const habitStrength = (data: Data, habit: Habit, today: DayKey) => {
  const rate = habit.schedule.type === 'weekly' ? WEEK_RATE : DAY_RATE;
  let score = 0;
  for (const p of periodsOf(data, habit, today)) {
    if (p.open) continue;
    score = score * (1 - rate) + (p.success ? rate : 0);
  }
  return Math.round(score * 100);
};

export const strengthLabel = (score: number) =>
  score >= 95 ? 'Habit formed'
  : score >= 75 ? 'Almost automatic'
  : score >= 45 ? 'Getting easier'
  : score >= 15 ? 'Building'
  : 'Just started';

/** Percent of planned days (or weeks) that went well recently, or null if there's nothing to judge yet. */
export const completionRate = (data: Data, habit: Habit, today: DayKey, windowDays = 30): number | null => {
  const from = habit.schedule.type === 'weekly'
    ? startOfWeek(addDays(today, -(windowDays - 3)))
    : addDays(today, -(windowDays - 1));
  const recent = periodsOf(data, habit, today).filter(p => !p.open && p.key >= from);
  if (!recent.length) return null;
  return Math.round((recent.filter(p => p.success).length / recent.length) * 100);
};

/** Days the habit was done (build and amount habits). */
export const timesDone = (data: Data, habit: Habit) => {
  let count = 0;
  for (const [key, entry] of Object.entries(data.logs)) {
    if (key.startsWith(`${habit.id}|`) && !entry.skipped && habit.kind !== 'quit' && succeeded(habit, entry)) count++;
  }
  return count;
};

/** Slips logged since a day (quit habits). */
export const slipsSince = (data: Data, habit: Habit, from: DayKey) => {
  let count = 0;
  for (const [key, entry] of Object.entries(data.logs)) {
    if (key.startsWith(`${habit.id}|`) && key.slice(habit.id.length + 1) >= from) count += entry.value;
  }
  return count;
};

/** Share of counted habits done this week so far, or null when nothing was due. */
export const weekRate = (data: Data, today: DayKey): number | null => {
  let done = 0;
  let total = 0;
  for (let d = startOfWeek(today); d <= today; d = addDays(d, 1)) {
    const p = dayProgress(data, d, today);
    done += p.done;
    total += p.total;
  }
  return total ? done / total : null;
};

export interface HeatCell {
  day: DayKey;
  /** 0..1 share of habits done, null when nothing was due or the day is in the future. */
  value: number | null;
  done: number;
  total: number;
  future: boolean;
}

/** `weeks` full weeks (Monday to Sunday) ending with the current week. */
export const heatmap = (data: Data, today: DayKey, weeks: number): HeatCell[] => {
  const start = addDays(startOfWeek(today), -7 * (weeks - 1));
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const day = addDays(start, i);
    if (day > today) return { day, value: null, done: 0, total: 0, future: true };
    const { done, total } = dayProgress(data, day, today);
    return { day, value: total ? done / total : null, done, total, future: false };
  });
};

// ---------- Words ----------

export const describeSchedule = (habit: Pick<Habit, 'schedule'>) => {
  const s = habit.schedule;
  if (s.type === 'weekly') return s.times === 1 ? 'Once a week' : `${s.times}× a week`;
  if (s.type === 'days') {
    const key = s.days.join('');
    if (key === '01234') return 'Weekdays';
    if (key === '56') return 'Weekends';
    return s.days.map(d => weekdayName(d, 'short')).join(', ');
  }
  return 'Every day';
};

/** How much one tap adds for an amount habit: 1 glass, 5 minutes, 1000 steps… */
export const amountStep = (habit: Habit) => {
  const t = habit.target;
  if (t <= 10) return 1;
  if (t <= 60) return 5;
  const rough = t / 8;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const nice = [1, 2, 5, 10].map(m => m * magnitude).filter(n => n <= rough).pop() ?? magnitude;
  return nice;
};

export const formatAmount = (n: number) =>
  Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 1 });

// ---------- Gentle nudges and insights ----------

/**
 * "Don't miss twice": the last planned day before `day` was missed (not skipped)
 * and `day` isn't done yet. Missing once barely matters; missing often does.
 */
export const missedLastTime = (data: Data, habit: Habit, day: DayKey) => {
  if (habit.kind === 'quit' || habit.schedule.type === 'weekly' || isDone(data, habit, day)) return false;
  for (let i = 1; i <= 7; i++) {
    const d = addDays(day, -i);
    if (d < habit.created) return false;
    if (!isPlanned(habit, d)) continue;
    const entry = entryOf(data, habit.id, d);
    if (entry?.skipped) return false;
    return !succeeded(habit, entry);
  }
  return false;
};

export interface WeekdayInsight {
  best: { weekday: number; rate: number };
  worst: { weekday: number; rate: number };
}

/** Which weekday goes best and worst, over the 8 weeks before today. Null until there's enough to say. */
export const weekdayInsight = (data: Data, today: DayKey): WeekdayInsight | null => {
  const done = Array<number>(7).fill(0);
  const total = Array<number>(7).fill(0);
  for (let i = 1; i <= 56; i++) {
    const d = addDays(today, -i);
    const p = dayProgress(data, d, today);
    done[weekdayIndex(d)] += p.done;
    total[weekdayIndex(d)] += p.total;
  }
  const rates = total.map((t, w) => (t >= 3 ? { weekday: w, rate: done[w] / t } : null))
    .filter((r): r is { weekday: number; rate: number } => r !== null);
  if (rates.length < 5) return null;
  const sorted = [...rates].sort((a, b) => b.rate - a.rate);
  return { best: sorted[0], worst: sorted[sorted.length - 1] };
};

export const weekdayName = (weekday: number, style: 'long' | 'short' = 'long') =>
  formatDay(addDays('2024-01-01', weekday), { weekday: style });
