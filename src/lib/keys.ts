import type { DayKey } from './dates';

/** Check-offs are stored under `${habitId}|${day}`. */
export const logKey = (habitId: string, day: DayKey) => `${habitId}|${day}`;

export const splitLogKey = (key: string): [string, DayKey] => {
  const i = key.lastIndexOf('|');
  return [key.slice(0, i), key.slice(i + 1)];
};
