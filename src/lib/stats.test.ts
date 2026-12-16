import { describe, expect, it } from 'vitest';
import { addDays, monthGrid, startOfWeek } from './dates';
import { logKey } from './keys';
import {
  amountStep, bestStreak, completionRate, currentStreak, dayProgress, describeSchedule, habitStrength,
  heatmap, missedLastTime, perfectDays, weekRate, weekdayInsight,
} from './stats';
import { normalizeHabit } from './store';
import type { Data, Habit, LogEntry } from './types';

const TODAY = '2026-12-14'; // a Monday

const habit = (id: string, created: string, extra: Partial<Habit> = {}): Habit =>
  normalizeHabit({ id, name: id, created, updatedAt: 1, pending: false, ...extra }, 0);

type Row = [habitId: string, day: string, entry?: Partial<LogEntry>];
const make = (habits: Habit[], rows: Row[]): Data => ({
  habits,
  logs: Object.fromEntries(rows.map(([id, day, entry]) => [
    logKey(id, day),
    { value: 1, skipped: false, note: '', updatedAt: 1, pending: false, ...entry },
  ])),
});
const days = (id: string, ...list: string[]): Row[] => list.map(day => [id, day]);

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

describe('daily habits', () => {
  const h = habit('walk', '2026-12-01');

  it('counts back from today when today is done', () => {
    expect(currentStreak(make([h], days('walk', '2026-12-12', '2026-12-13', '2026-12-14')), h, TODAY)).toBe(3);
  });
  it("doesn't break the streak because today isn't done yet", () => {
    expect(currentStreak(make([h], days('walk', '2026-12-11', '2026-12-12', '2026-12-13')), h, TODAY)).toBe(3);
  });
  it('a missed day ends the streak; the best run is remembered', () => {
    const data = make([h], days('walk', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-13', '2026-12-14'));
    expect(currentStreak(data, h, TODAY)).toBe(2);
    expect(bestStreak(data, h, TODAY)).toBe(3);
  });
  it('skipped days neither break the streak nor lower the rate', () => {
    const s = habit('s', '2026-12-10');
    const data = make([s], [...days('s', '2026-12-10', '2026-12-11', '2026-12-13', '2026-12-14'), ['s', '2026-12-12', { value: 0, skipped: true }]]);
    expect(currentStreak(data, s, TODAY)).toBe(4);
    expect(completionRate(data, s, TODAY)).toBe(100);
  });
  it('has nothing to judge on its first day', () => {
    const n = habit('n', TODAY);
    expect(completionRate(make([n], []), n, TODAY)).toBeNull();
    expect(habitStrength(make([n], []), n, TODAY)).toBe(0);
  });
});

describe('habits on some weekdays', () => {
  const h = habit('w', '2026-12-01', { schedule: { type: 'days', days: [0, 1, 2, 3, 4] } });

  it('ignores days off (the weekend) when counting a streak', () => {
    // Missed Monday the 7th, then every weekday since.
    const data = make([h], days('w', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14'));
    expect(currentStreak(data, h, TODAY)).toBe(5);
  });
  it('nudges "don\'t miss twice" after the last planned day was missed', () => {
    expect(missedLastTime(make([h], days('w', '2026-12-10')), h, TODAY)).toBe(true); // Friday missed
    expect(missedLastTime(make([h], days('w', '2026-12-11')), h, TODAY)).toBe(false);
    expect(missedLastTime(make([h], days('w', '2026-12-14')), h, TODAY)).toBe(false); // today done
    expect(missedLastTime(make([h], [['w', '2026-12-11', { value: 0, skipped: true }]]), h, TODAY)).toBe(false);
  });
});

describe('weekly habits (3 times a week)', () => {
  const h = habit('gym', '2026-12-01', { schedule: { type: 'weekly', times: 3 } });

  it('judges whole weeks, and the current week is still open', () => {
    const data = make([h], days('gym', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14'));
    expect(currentStreak(data, h, TODAY)).toBe(2);
    expect(bestStreak(data, h, TODAY)).toBe(2);
  });
  it('a week below the goal ends the run', () => {
    const data = make([h], days('gym', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-08'));
    expect(currentStreak(data, h, TODAY)).toBe(0);
  });
  it('asks less of a first week that started late', () => {
    const late = habit('late', '2026-12-12', { schedule: { type: 'weekly', times: 3 } }); // a Saturday
    expect(currentStreak(make([late], days('late', '2026-12-12', '2026-12-13')), late, TODAY)).toBe(1);
  });
});

describe('amount habits', () => {
  const h = habit('water', '2026-12-12', { kind: 'amount', target: 8, unit: 'glasses' });

  it('counts a day only when the goal is reached', () => {
    const rows: Row[] = [['water', '2026-12-12', { value: 8 }], ['water', '2026-12-13', { value: 5 }], ['water', '2026-12-14', { value: 9 }]];
    expect(currentStreak(make([h], rows), h, TODAY)).toBe(1);
    rows[1][2] = { value: 8 };
    expect(currentStreak(make([h], rows), h, TODAY)).toBe(3);
  });
  it('picks a sensible step for the + button', () => {
    expect(amountStep(h)).toBe(1);
    expect(amountStep({ ...h, target: 20 })).toBe(5);
    expect(amountStep({ ...h, target: 100 })).toBe(10);
    expect(amountStep({ ...h, target: 8000 })).toBe(1000);
  });
});

describe('quit habits', () => {
  const h = habit('smoke', '2026-12-10', { kind: 'quit' });

  it('counts clean days, today included', () => {
    expect(currentStreak(make([h], []), h, TODAY)).toBe(5);
  });
  it('a slip restarts the count but the longest run stays', () => {
    const data = make([h], [['smoke', '2026-12-12', { value: 1 }]]);
    expect(currentStreak(data, h, TODAY)).toBe(2);
    expect(bestStreak(data, h, TODAY)).toBe(2);
    expect(currentStreak(make([h], [['smoke', TODAY, { value: 2 }]]), h, TODAY)).toBe(0);
  });
  it('is always every day', () => {
    expect(habit('q', TODAY, { kind: 'quit', schedule: { type: 'weekly', times: 2 } }).schedule).toEqual({ type: 'daily' });
  });
});

describe('habit strength', () => {
  const start = addDays(TODAY, -65);
  const h = habit('read', start);
  const all = Array.from({ length: 66 }, (_, i) => addDays(start, i));

  it('reaches 95% after 66 good days in a row', () => {
    expect(habitStrength(make([h], days('read', ...all)), h, TODAY)).toBe(95);
  });
  it('one miss costs a little, not everything', () => {
    const missed = all.filter(d => d !== addDays(TODAY, -26));
    const data = make([h], days('read', ...missed));
    expect(currentStreak(data, h, TODAY)).toBe(26);
    expect(habitStrength(data, h, TODAY)).toBeGreaterThanOrEqual(90);
    expect(habitStrength(data, h, TODAY)).toBeLessThan(95);
  });
});

describe('daily progress', () => {
  const build = habit('b', '2026-12-01');
  const quit = habit('q', '2026-12-01', { kind: 'quit' });
  const weekly = habit('w', '2026-12-01', { schedule: { type: 'weekly', times: 3 } });
  const data = make([build, quit, weekly], [
    ...days('b', TODAY),
    ...days('w', '2026-12-08', '2026-12-09', '2026-12-10'),
    ['b', '2026-12-13', { value: 0, skipped: true }],
  ]);

  it('leaves out quit habits and counts weekly ones only while their goal is open', () => {
    expect(dayProgress(data, TODAY, TODAY)).toEqual({ done: 1, total: 2 });
    expect(dayProgress(data, '2026-12-11', TODAY)).toEqual({ done: 0, total: 1 });
    expect(dayProgress(data, '2026-12-10', TODAY)).toEqual({ done: 1, total: 2 });
  });
  it('leaves out skipped days', () => {
    expect(dayProgress(data, '2026-12-13', TODAY)).toEqual({ done: 0, total: 0 });
  });
  it('builds a heat map of whole weeks', () => {
    const cells = heatmap(data, TODAY, 2);
    expect(cells).toHaveLength(14);
    expect(cells.filter(c => c.future)).toHaveLength(6);
    expect(cells.find(c => c.day === TODAY)?.value).toBe(0.5);
  });
  it('rates this week so far', () => {
    expect(weekRate(data, TODAY)).toBe(0.5);
  });
  it('needs a few weeks of history before giving weekday tips', () => {
    expect(weekdayInsight(data, TODAY)).toBeNull();
  });
});

describe('words', () => {
  it('describes schedules', () => {
    const h = habit('x', TODAY);
    expect(describeSchedule(h)).toBe('Every day');
    expect(describeSchedule({ schedule: { type: 'days', days: [0, 1, 2, 3, 4] } })).toBe('Weekdays');
    expect(describeSchedule({ schedule: { type: 'days', days: [5, 6] } })).toBe('Weekends');
    expect(describeSchedule({ schedule: { type: 'weekly', times: 1 } })).toBe('Once a week');
    expect(describeSchedule({ schedule: { type: 'weekly', times: 3 } })).toBe('3× a week');
  });
});

describe('perfect days', () => {
  it('counts days where everything was done, ignoring an open today and rest days', () => {
    const a = habit('a', '2026-12-08');
    const b = habit('b', '2026-12-08', { schedule: { type: 'days', days: [0, 1, 2, 3, 4] } }); // weekdays
    const data = make([a, b], [
      ...days('a', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'),
      ...days('b', '2026-12-10', '2026-12-11'), // b missed on Wed 9th; weekend is a rest day for b
    ]);
    // Today (Mon 14th) is open; Sun 13th, Sat 12th, Fri 11th, Thu 10th are perfect; Wed 9th breaks it.
    expect(perfectDays(data, TODAY)).toBe(4);
    expect(perfectDays(make([], []), TODAY)).toBe(0);
  });
});
