import type { DayKey } from './dates';

export const HABIT_COLORS = ['violet', 'blue', 'teal', 'green', 'amber', 'orange', 'rose', 'pink'] as const;
export type HabitColor = (typeof HABIT_COLORS)[number];

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: HabitColor;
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
  done: boolean;
  updatedAt: number;
  pending: boolean;
}

export interface Data {
  habits: Habit[];
  /** Check-offs, keyed by `${habitId}|${day}`. */
  logs: Record<string, LogEntry>;
}
