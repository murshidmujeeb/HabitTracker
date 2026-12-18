import type { DayKey } from './dates';

export const HABIT_COLORS = ['violet', 'blue', 'teal', 'green', 'amber', 'orange', 'rose', 'pink'] as const;
export type HabitColor = (typeof HABIT_COLORS)[number];

/**
 * build:  do something (walk, read). Done or not done each day.
 * quit:   stop doing something (smoking, junk food). Every day counts as clean unless a slip is logged.
 * amount: reach a daily amount (8 glasses, 20 minutes, 10 pages).
 */
export type HabitKind = 'build' | 'quit' | 'amount';
export const HABIT_KINDS: HabitKind[] = ['build', 'quit', 'amount'];

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';
export const TIMES_OF_DAY: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

/** Weekdays are numbered from Monday: 0 = Monday … 6 = Sunday. */
export type Schedule =
  | { type: 'daily' }
  | { type: 'days'; days: number[] }
  | { type: 'weekly'; times: number };

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: HabitColor;
  kind: HabitKind;
  /** Daily goal for amount habits (e.g. 8); 1 for the other kinds. */
  target: number;
  /** Unit for amount habits ("glasses", "min"); empty for the other kinds. */
  unit: string;
  /** When the habit is planned. Quit habits are always daily. */
  schedule: Schedule;
  time: TimeOfDay;
  /** "After I …" plan that anchors the habit, or for quit habits the reason for quitting. */
  cue: string;
  /** Display order (lower first). */
  position: number;
  /** The day the habit was added; earlier days don't count against it. */
  created: DayKey;
  /** Deleted habits are kept (hidden) so other devices learn about the deletion. */
  deleted: boolean;
  /** When this habit last changed (ms). The newer version wins when devices disagree. */
  updatedAt: number;
  /** True until the change has been uploaded. */
  pending: boolean;
}

export interface LogEntry {
  /** build: 1 = done, 0 = not done · amount: how much was done · quit: number of slips that day. */
  value: number;
  /** A planned day off (sick, travelling): counts neither for nor against the habit. */
  skipped: boolean;
  /** Optional note, e.g. what led to a slip. */
  note: string;
  updatedAt: number;
  pending: boolean;
}

export interface Data {
  habits: Habit[];
  /** Daily entries, keyed by `${habitId}|${day}`. */
  logs: Record<string, LogEntry>;
}
