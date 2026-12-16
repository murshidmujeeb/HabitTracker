import { beforeEach, describe, expect, it } from 'vitest';
import { todayKey } from './dates';
import * as store from './store';

beforeEach(() => {
  localStorage.clear();
  store.reload();
});

describe('upgrading saved data', () => {
  it('upgrades the previous version and marks everything for upload', () => {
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
    expect(habits.map(h => h.emoji)).toEqual(['💧', '🚭']);
    expect(habits.map(h => h.position)).toEqual([0, 1]);
    expect(habits.every(h => h.pending && h.updatedAt > 100)).toBe(true);
    expect(logs['h1|2026-12-14'].done).toBe(true);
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
    expect(habits[0]).toMatchObject({ id: 'a', emoji: '📚', created: '2026-12-10', pending: true });
    expect(logs['a|2026-12-11']).toMatchObject({ done: true, pending: true });
  });
});

describe('local changes', () => {
  it('adds habits in order and toggles check-offs', () => {
    const a = store.addHabit({ name: 'A', emoji: '✅', color: 'blue' });
    const b = store.addHabit({ name: 'B', emoji: '✅', color: 'teal' });
    expect(b.position).toBe(a.position + 1);
    expect(a.created).toBe(todayKey());

    store.toggleDone(a.id, '2026-12-14');
    const first = store.getData().logs[`${a.id}|2026-12-14`];
    expect(first).toMatchObject({ done: true, pending: true });

    store.toggleDone(a.id, '2026-12-14');
    const second = store.getData().logs[`${a.id}|2026-12-14`];
    expect(second.done).toBe(false);
    expect(second.updatedAt).toBeGreaterThan(first.updatedAt);
  });

  it('deletes and restores (undo)', () => {
    const a = store.addHabit({ name: 'A', emoji: '✅', color: 'blue' });
    store.setDeleted(a.id, true);
    expect(store.getData().habits[0].deleted).toBe(true);
    store.setDeleted(a.id, false);
    expect(store.getData().habits[0].deleted).toBe(false);
  });

  it('gives an edit a newer time than the version it replaces, even if that came from a clock ahead', () => {
    store.applyRemote({
      habits: [{ id: 'x', name: 'X', emoji: '✅', color: 'blue', position: 0, created: '2026-12-01', deleted: false, updatedAt: Date.now() + 60_000 }],
      logs: [],
    });
    const before = store.getData().habits[0].updatedAt;
    store.updateHabit('x', { name: 'Renamed' });
    expect(store.getData().habits[0].updatedAt).toBeGreaterThan(before);
  });
});

describe('sync bookkeeping', () => {
  it('lists pending changes and skips check-offs for unknown habits', () => {
    const a = store.addHabit({ name: 'A', emoji: '✅', color: 'blue' });
    store.toggleDone(a.id, '2026-12-14');
    store.toggleDone('ghost', '2026-12-14');
    const pending = store.pendingChanges();
    expect(pending.habits.map(h => h.id)).toEqual([a.id]);
    expect(pending.logs.map(l => l.habitId)).toEqual([a.id]);
  });

  it('keeps an item pending if it changed again during the upload', () => {
    const a = store.addHabit({ name: 'A', emoji: '✅', color: 'blue' });
    store.toggleDone(a.id, '2026-12-14');
    const sent = store.pendingChanges();
    store.toggleDone(a.id, '2026-12-14'); // changed while uploading
    store.markUploaded(sent);
    expect(store.getData().habits[0].pending).toBe(false);
    expect(store.getData().logs[`${a.id}|2026-12-14`].pending).toBe(true);
    expect(store.hasPending()).toBe(true);
  });

  it('merges server changes: newer wins, older is ignored, equal clears pending', () => {
    const a = store.addHabit({ name: 'Local', emoji: '✅', color: 'blue' });
    const localTime = store.getData().habits[0].updatedAt;
    store.toggleDone(a.id, '2026-12-14');
    const logTime = store.getData().logs[`${a.id}|2026-12-14`].updatedAt;

    // Older server versions: ignored.
    store.applyRemote({
      habits: [{ ...a, name: 'Old', emoji: null, color: null, position: null, updatedAt: localTime - 1 }],
      logs: [{ habitId: a.id, day: '2026-12-14', done: false, updatedAt: logTime - 1 }],
    });
    expect(store.getData().habits[0].name).toBe('Local');
    expect(store.getData().logs[`${a.id}|2026-12-14`].done).toBe(true);

    // Same version the server already has: no longer pending.
    store.applyRemote({ habits: [], logs: [{ habitId: a.id, day: '2026-12-14', done: true, updatedAt: logTime }] });
    expect(store.getData().logs[`${a.id}|2026-12-14`].pending).toBe(false);

    // Newer server version: replaces ours, filling in missing icon/color.
    store.applyRemote({
      habits: [{ ...a, name: 'Read', emoji: null, color: null, position: 3, updatedAt: localTime + 10 }],
      logs: [],
    });
    expect(store.getData().habits[0]).toMatchObject({ name: 'Read', emoji: '📚', position: 3, pending: false });
  });

  it('adds habits that only exist on the server', () => {
    store.applyRemote({
      habits: [{ id: 'r', name: 'Remote', emoji: '🎸', color: 'pink', position: 0, created: '2026-12-01', deleted: false, updatedAt: 5 }],
      logs: [{ habitId: 'r', day: '2026-12-02', done: true, updatedAt: 5 }],
    });
    expect(store.getData().habits[0]).toMatchObject({ id: 'r', color: 'pink', pending: false });
    expect(store.hasPending()).toBe(false);
  });
});
