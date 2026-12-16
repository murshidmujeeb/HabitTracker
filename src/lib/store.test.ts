import { beforeEach, describe, expect, it } from 'vitest';
import { todayKey } from './dates';
import * as store from './store';
import type { RemoteHabit, RemoteLog } from './store';

beforeEach(() => {
  localStorage.clear();
  store.reload();
});

const input = (name: string, extra: Partial<store.HabitInput> = {}): store.HabitInput => ({
  name, emoji: '✅', color: 'blue', kind: 'build', target: 1, unit: '',
  schedule: { type: 'daily' }, time: 'anytime', cue: '', ...extra,
});

const remoteHabit = (extra: Partial<RemoteHabit> & { id: string; updatedAt: number }): RemoteHabit => ({
  name: extra.id, emoji: null, color: null, kind: null, target: null, unit: null, schedule: null,
  time: null, cue: null, position: null, created: '2026-12-01', deleted: false, ...extra,
});

const remoteLog = (extra: Partial<RemoteLog> & { habitId: string; day: string; updatedAt: number }): RemoteLog => ({
  done: false, value: null, skipped: null, note: null, ...extra,
});

describe('upgrading saved data', () => {
  it('upgrades app v2.0 data without re-uploading it', () => {
    localStorage.setItem('habitTracker.v3', JSON.stringify({
      habits: [{ id: 'h1', name: 'Drink water', emoji: '💧', color: 'blue', position: 0, created: '2026-12-14', deleted: false, updatedAt: 100, pending: false }],
      logs: {
        'h1|2026-12-14': { done: true, updatedAt: 100, pending: false },
        'h1|2026-12-13': { done: false, updatedAt: 90, pending: true },
      },
    }));
    store.reload();

    const { habits, logs } = store.getData();
    expect(habits[0]).toMatchObject({
      name: 'Drink water', kind: 'build', target: 1, schedule: { type: 'daily' }, time: 'anytime', cue: '',
      updatedAt: 100, pending: false,
    });
    expect(logs['h1|2026-12-14']).toMatchObject({ value: 1, skipped: false, note: '', pending: false });
    expect(logs['h1|2026-12-13']).toMatchObject({ value: 0, pending: true });
    expect(localStorage.getItem('habitTracker.v3')).toBeNull();
    expect(localStorage.getItem('habitTracker.v4')).not.toBeNull();
  });

  it('upgrades the plain-JS version and marks everything for upload', () => {
    localStorage.setItem('habitTracker.v2', JSON.stringify({
      habits: [
        { id: 'h1', name: 'Drink water', created: '2026-12-14', deleted: false, updatedAt: 100, pending: false },
        { id: 'h2', name: 'no fap', created: '2026-12-14', deleted: false, updatedAt: 100, pending: false },
      ],
      logs: { 'h1|2026-12-14': { done: true, updatedAt: 100, pending: false } },
    }));
    localStorage.setItem('habitTracker.session', 'old');
    store.reload();

    const { habits, logs } = store.getData();
    expect(habits.map(h => h.emoji)).toEqual(['drop', 'prohibit']);
    expect(habits.every(h => h.pending && h.updatedAt > 100)).toBe(true);
    expect(logs['h1|2026-12-14'].value).toBe(1);
    expect(localStorage.getItem('habitTracker.v2')).toBeNull();
    expect(localStorage.getItem('habitTracker.session')).toBeNull();
  });

  it('upgrades the first version', () => {
    localStorage.setItem('habitTracker.v1', JSON.stringify({
      habits: [{ id: 'a', name: 'Read 10 pages', created: '2026-12-10' }],
      logs: { '2026-12-11': ['a'] },
    }));
    store.reload();
    const { habits, logs } = store.getData();
    expect(habits[0]).toMatchObject({ id: 'a', emoji: 'books', created: '2026-12-10', pending: true });
    expect(logs['a|2026-12-11']).toMatchObject({ value: 1, pending: true });
  });
});

describe('cleaning up habit settings', () => {
  it('tidies schedules', () => {
    expect(store.normalizeSchedule({ type: 'days', days: [4, 1, 1, 9] })).toEqual({ type: 'days', days: [1, 4] });
    expect(store.normalizeSchedule({ type: 'days', days: [0, 1, 2, 3, 4, 5, 6] })).toEqual({ type: 'daily' });
    expect(store.normalizeSchedule({ type: 'days', days: [] })).toEqual({ type: 'daily' });
    expect(store.normalizeSchedule({ type: 'weekly', times: 7 })).toEqual({ type: 'daily' });
    expect(store.normalizeSchedule({ type: 'weekly', times: 2.6 })).toEqual({ type: 'weekly', times: 3 });
    expect(store.normalizeSchedule('nonsense')).toEqual({ type: 'daily' });
  });
  it('keeps a goal and unit only for amount habits', () => {
    const a = store.addHabit(input('Read', { kind: 'build', target: 10, unit: 'pages' }));
    expect(a).toMatchObject({ target: 1, unit: '' });
    const b = store.addHabit(input('Water', { kind: 'amount', target: 8, unit: ' glasses ' }));
    expect(b).toMatchObject({ target: 8, unit: 'glasses' });
  });
});

describe('local changes', () => {
  it('adds habits in order and toggles check-offs', () => {
    const a = store.addHabit(input('A'));
    const b = store.addHabit(input('B'));
    expect(b.position).toBe(a.position + 1);
    expect(a.created).toBe(todayKey());

    store.toggleDone(a.id, '2026-12-14');
    const first = store.getEntry(a.id, '2026-12-14')!;
    expect(first).toMatchObject({ value: 1, pending: true });

    store.toggleDone(a.id, '2026-12-14');
    const second = store.getEntry(a.id, '2026-12-14')!;
    expect(second.value).toBe(0);
    expect(second.updatedAt).toBeGreaterThan(first.updatedAt);
  });

  it('adds amounts and never goes below zero', () => {
    const w = store.addHabit(input('Water', { kind: 'amount', target: 8 }));
    store.addAmount(w.id, '2026-12-14', 1);
    store.addAmount(w.id, '2026-12-14', 1);
    expect(store.getEntry(w.id, '2026-12-14')!.value).toBe(2);
    store.addAmount(w.id, '2026-12-14', -5);
    expect(store.getEntry(w.id, '2026-12-14')!.value).toBe(0);
    store.setAmount(w.id, '2026-12-14', 8);
    expect(store.getEntry(w.id, '2026-12-14')!.value).toBe(8);
  });

  it('logs slips with notes, and undo puts the day back', () => {
    const q = store.addHabit(input('No smoking', { kind: 'quit' }));
    store.logSlip(q.id, '2026-12-14', 'Stress');
    const before = store.getEntry(q.id, '2026-12-14');
    store.logSlip(q.id, '2026-12-14', 'With friends: party');
    expect(store.getEntry(q.id, '2026-12-14')).toMatchObject({ value: 2, note: 'Stress · With friends: party' });
    store.restoreEntry(q.id, '2026-12-14', before);
    expect(store.getEntry(q.id, '2026-12-14')).toMatchObject({ value: 1, note: 'Stress' });
    store.clearSlips(q.id, '2026-12-14');
    expect(store.getEntry(q.id, '2026-12-14')).toMatchObject({ value: 0, note: '' });
  });

  it('skips a day and clears what was logged', () => {
    const a = store.addHabit(input('A', { kind: 'amount', target: 8 }));
    store.addAmount(a.id, '2026-12-14', 3);
    store.setSkipped(a.id, '2026-12-14', true);
    expect(store.getEntry(a.id, '2026-12-14')).toMatchObject({ value: 0, skipped: true });
    store.addAmount(a.id, '2026-12-14', 1); // doing it after all
    expect(store.getEntry(a.id, '2026-12-14')).toMatchObject({ value: 1, skipped: false });
  });

  it('moves habits up and down', () => {
    const a = store.addHabit(input('A'));
    const b = store.addHabit(input('B'));
    const c = store.addHabit(input('C'));
    store.moveHabit(c.id, -1);
    const order = () => [...store.getData().habits].sort((x, y) => x.position - y.position).map(h => h.name);
    expect(order()).toEqual(['A', 'C', 'B']);
    store.moveHabit(a.id, -1); // already first: nothing happens
    expect(order()).toEqual(['A', 'C', 'B']);
    expect(store.getData().habits.find(h => h.id === b.id)!.pending).toBe(true);
  });

  it('deletes and restores (undo)', () => {
    const a = store.addHabit(input('A'));
    store.setDeleted(a.id, true);
    expect(store.getData().habits[0].deleted).toBe(true);
    store.setDeleted(a.id, false);
    expect(store.getData().habits[0].deleted).toBe(false);
  });

  it('gives an edit a newer time than the version it replaces, even if that came from a clock ahead', () => {
    store.applyRemote({ habits: [remoteHabit({ id: 'x', updatedAt: Date.now() + 60_000 })], logs: [] });
    const before = store.getData().habits[0].updatedAt;
    store.updateHabit('x', { name: 'Renamed' });
    expect(store.getData().habits[0].updatedAt).toBeGreaterThan(before);
  });
});

describe('sync bookkeeping', () => {
  it('lists pending changes with all their fields and skips entries for unknown habits', () => {
    const a = store.addHabit(input('A'));
    store.toggleDone(a.id, '2026-12-14');
    store.toggleDone('ghost', '2026-12-14');
    const pending = store.pendingChanges();
    expect(pending.habits.map(h => h.id)).toEqual([a.id]);
    expect(pending.logs).toEqual([expect.objectContaining({ habitId: a.id, value: 1, skipped: false, note: '' })]);
  });

  it('keeps an item pending if it changed again during the upload', () => {
    const a = store.addHabit(input('A'));
    store.toggleDone(a.id, '2026-12-14');
    const sent = store.pendingChanges();
    store.toggleDone(a.id, '2026-12-14'); // changed while uploading
    store.markUploaded(sent);
    expect(store.getData().habits[0].pending).toBe(false);
    expect(store.getEntry(a.id, '2026-12-14')!.pending).toBe(true);
    expect(store.hasPending()).toBe(true);
  });

  it('merges server changes: newer wins, older is ignored, equal clears pending', () => {
    const a = store.addHabit(input('Local'));
    const localTime = store.getData().habits[0].updatedAt;
    store.toggleDone(a.id, '2026-12-14');
    const logTime = store.getEntry(a.id, '2026-12-14')!.updatedAt;

    store.applyRemote({
      habits: [remoteHabit({ id: a.id, name: 'Old', updatedAt: localTime - 1 })],
      logs: [remoteLog({ habitId: a.id, day: '2026-12-14', value: 0, updatedAt: logTime - 1 })],
    });
    expect(store.getData().habits[0].name).toBe('Local');
    expect(store.getEntry(a.id, '2026-12-14')!.value).toBe(1);

    store.applyRemote({ habits: [], logs: [remoteLog({ habitId: a.id, day: '2026-12-14', value: 1, updatedAt: logTime })] });
    expect(store.getEntry(a.id, '2026-12-14')!.pending).toBe(false);

    store.applyRemote({
      habits: [remoteHabit({
        id: a.id, name: 'Water', kind: 'amount', target: 8, unit: 'glasses',
        schedule: { type: 'days', days: [0, 2] }, time: 'morning', cue: 'After breakfast', position: 3, updatedAt: localTime + 10,
      })],
      logs: [],
    });
    expect(store.getData().habits[0]).toMatchObject({
      name: 'Water', emoji: 'drop', kind: 'amount', target: 8, unit: 'glasses',
      schedule: { type: 'days', days: [0, 2] }, time: 'morning', cue: 'After breakfast', position: 3, pending: false,
    });
  });

  it('reads rows written by app v2.0 (no value column yet)', () => {
    store.applyRemote({
      habits: [remoteHabit({ id: 'r', name: 'Remote', emoji: '🎸', color: 'pink', updatedAt: 5 })],
      logs: [remoteLog({ habitId: 'r', day: '2026-12-02', done: true, updatedAt: 5 })],
    });
    expect(store.getData().habits[0]).toMatchObject({ id: 'r', color: 'pink', kind: 'build', pending: false });
    expect(store.getEntry('r', '2026-12-02')).toMatchObject({ value: 1, skipped: false });
    expect(store.hasPending()).toBe(false);
  });
});
