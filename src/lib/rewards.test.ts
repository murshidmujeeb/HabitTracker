import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { logKey } from './keys';
import { earnedRewards } from './rewards';
import { normalizeHabit } from './store';
import type { Data, Habit, LogEntry } from './types';

const TODAY = '2026-12-14'; // a Monday

const habit = (id: string, created: string, extra: Partial<Habit> = {}): Habit =>
  normalizeHabit({ id, name: id, created, updatedAt: 1, pending: false, ...extra }, 0);

const make = (habits: Habit[], rows: [string, string, Partial<LogEntry>?][]): Data => ({
  habits,
  logs: Object.fromEntries(rows.map(([id, day, entry]) => [
    logKey(id, day),
    { value: 1, skipped: false, note: '', updatedAt: 1, pending: false, ...entry },
  ])),
});

/** Done on each of `count` days ending yesterday. */
const run = (id: string, count: number, end = addDays(TODAY, -1)) =>
  Array.from({ length: count }, (_, i) => [id, addDays(end, -i)] as [string, string]);

describe('rewards', () => {
  it('gives nothing before the first check-in', () => {
    expect(earnedRewards(make([habit('walk', '2026-12-01')], []), TODAY)).toEqual([]);
  });

  it('celebrates the first check-in and runs of 3 and 7', () => {
    const h = habit('walk', '2026-11-01');
    expect(earnedRewards(make([h], run('walk', 1)), TODAY)).toEqual(['first-step']);
    expect(earnedRewards(make([h], run('walk', 3)), TODAY)).toEqual(['first-step', 'spark']);
    expect(earnedRewards(make([h], run('walk', 7)), TODAY)).toContain('sprout');
  });

  it('rewards coming back the day after a miss', () => {
    const h = habit('walk', '2026-12-10');
    const data = make([h], [['walk', '2026-12-10'], ['walk', '2026-12-12']]); // missed the 11th
    expect(earnedRewards(data, TODAY)).toContain('comeback');
    // Starting late isn't a comeback.
    expect(earnedRewards(make([h], [['walk', '2026-12-12']]), TODAY)).not.toContain('comeback');
  });

  it('finds a perfect Monday-to-Sunday week', () => {
    const h = habit('walk', '2026-11-30');
    const week = Array.from({ length: 7 }, (_, i) => ['walk', addDays('2026-12-07', i)] as [string, string]);
    expect(earnedRewards(make([h], week), TODAY)).toContain('perfect-week');
    expect(earnedRewards(make([h], week.slice(1)), TODAY)).not.toContain('perfect-week');
  });

  it('counts a week free on a quit habit', () => {
    const q = habit('smoke', '2026-12-08', { kind: 'quit' });
    expect(earnedRewards(make([q], []), TODAY)).toContain('free'); // 8 to 14 December
    expect(earnedRewards(make([q], [['smoke', '2026-12-11']]), TODAY)).not.toContain('free');
  });
});
