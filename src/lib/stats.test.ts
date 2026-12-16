import { describe, expect, it } from 'vitest';
import { addDays, monthGrid, startOfWeek } from './dates';
import { logKey } from './keys';
import { bestStreak, completionRate, currentStreak, dayProgress, heatmap, totalDone, weekRate } from './stats';
import type { Data, Habit } from './types';

const TODAY = '2026-12-14'; // a Monday

const habit = (id: string, created: string, extra: Partial<Habit> = {}): Habit => ({
  id, name: id, emoji: '✅', color: 'violet', position: 0, created,
  deleted: false, updatedAt: 1, pending: false, ...extra,
});

const withDone = (habits: Habit[], done: [string, string][]): Data => ({
  habits,
  logs: Object.fromEntries(done.map(([id, day]) => [logKey(id, day), { done: true, updatedAt: 1, pending: false }])),
});

describe('dates', () => {
  it('finds Monday as the start of the week', () => {
    expect(startOfWeek('2026-12-14')).toBe('2026-12-14');
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14'); // Sunday
  });
  it('pads a month so it starts on Monday', () => {
    const grid = monthGrid('2026-12-01'); // 1 Dec 2026 is a Tuesday
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBe('2026-12-01');
    expect(grid.filter(Boolean)).toHaveLength(31);
  });
  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('streaks', () => {
  const h = habit('walk', '2026-12-01');

  it('counts back from today when today is done', () => {
    const data = withDone([h], [['walk', '2026-12-14'], ['walk', '2026-12-13'], ['walk', '2026-12-12']]);
    expect(currentStreak(data, h, TODAY)).toBe(3);
  });

  it('keeps yesterday’s streak alive while today is not done yet', () => {
    const data = withDone([h], [['walk', '2026-12-13'], ['walk', '2026-12-12']]);
    expect(currentStreak(data, h, TODAY)).toBe(2);
  });

  it('resets after a missed day', () => {
    const data = withDone([h], [['walk', '2026-12-14'], ['walk', '2026-12-12']]);
    expect(currentStreak(data, h, TODAY)).toBe(1);
  });

  it('finds the best streak ever', () => {
    const data = withDone([h], [
      ['walk', '2026-12-02'], ['walk', '2026-12-03'], ['walk', '2026-12-04'], ['walk', '2026-12-05'],
      ['walk', '2026-12-10'], ['walk', '2026-12-11'],
    ]);
    expect(bestStreak(data, h, TODAY)).toBe(4);
  });
});

describe('completion', () => {
  it('only counts days since the habit was added', () => {
    const h = habit('read', '2026-12-13');
    const data = withDone([h], [['read', '2026-12-14']]);
    expect(completionRate(data, h, TODAY)).toBe(50); // 1 of 2 days, not 1 of 30
  });

  it('ignores habits on days before they existed', () => {
    const a = habit('a', '2026-12-01');
    const b = habit('b', '2026-12-14');
    const data = withDone([a, b], [['a', '2026-12-13']]);
    expect(dayProgress(data, '2026-12-13')).toEqual({ done: 1, total: 1 });
    expect(dayProgress(data, TODAY)).toEqual({ done: 0, total: 2 });
  });

  it('hides deleted habits', () => {
    const data = withDone([habit('a', '2026-12-01', { deleted: true })], []);
    expect(dayProgress(data, TODAY).total).toBe(0);
  });

  it('totals check-ins and the week so far', () => {
    const h = habit('a', '2026-12-01');
    const data = withDone([h], [['a', '2026-12-14'], ['a', '2026-12-10']]);
    expect(totalDone(data, h)).toBe(2);
    expect(weekRate(data, TODAY)).toBe(1); // Monday only, and it's done
  });

  it('builds a heat map ending this week, with future days marked', () => {
    const data = withDone([habit('a', '2026-12-01')], [['a', '2026-12-14']]);
    const cells = heatmap(data, TODAY, 2);
    expect(cells).toHaveLength(14);
    expect(cells[0].day).toBe('2026-12-07');
    expect(cells[7]).toMatchObject({ day: TODAY, value: 1, future: false });
    expect(cells[8].future).toBe(true);
  });
});
