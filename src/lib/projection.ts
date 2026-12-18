// "Your year ahead": what a habit adds up to over a year, shown at the end of the setup.
import type { HabitInput } from './store';

export interface Projection {
  /** The big number, already formatted ("121", "2.9 million"). */
  value: string;
  /** What it counts ("hours of walking", "days free"). */
  label: string;
}

/** How many times a schedule comes up in a year. */
export const timesPerYear = (schedule: HabitInput['schedule']) =>
  schedule.type === 'daily' ? 365
  : schedule.type === 'weekly' ? schedule.times * 52
  : schedule.days.length * 52;

const big = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')} million` : Math.round(n).toLocaleString('en-US');

/** A year of the habit, in its own terms. */
export const projectYear = (habit: Pick<HabitInput, 'kind' | 'schedule' | 'target' | 'unit' | 'name'>): Projection => {
  const times = timesPerYear(habit.schedule);
  if (habit.kind === 'quit') return { value: big(times), label: 'days free' };
  if (habit.kind === 'build') return { value: big(times), label: times === 1 ? 'time' : 'times' };

  const total = times * habit.target;
  const unit = habit.unit.trim().toLowerCase();
  if (unit === 'min' || unit === 'mins' || unit === 'minutes') {
    return total >= 120 ? { value: big(total / 60), label: 'hours' } : { value: big(total), label: 'minutes' };
  }
  if (unit === 'pages') return { value: big(total), label: `pages, about ${Math.max(1, Math.round(total / 300))} books` };
  return { value: big(total), label: unit || 'times' };
};
