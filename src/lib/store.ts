// Local data store. Everything is saved in localStorage first, so the app works
// offline; sync.ts uploads changes marked `pending` and merges in changes from
// other devices. Every update replaces the data object, so React re-renders.

import { type DayKey, todayKey } from './dates';
import { suggestEmoji } from './emoji';
import { logKey, splitLogKey } from './keys';
import { HABIT_COLORS, type Data, type Habit, type HabitColor, type LogEntry } from './types';

export { logKey } from './keys';

const STORAGE_KEY = 'habitTracker.v3';
const V2_KEY = 'habitTracker.v2'; // plain-JS version with sync
const V1_KEY = 'habitTracker.v1'; // first version
const OLD_SYNC_KEYS = ['habitTracker.session', 'habitTracker.cursor', 'habitTracker.lastSync'];

export type Origin = 'local' | 'remote' | 'sync' | 'reset' | 'external';

/** A change always gets a newer time than the version it replaces, even if this device's clock is behind. */
export const stamp = (previous?: number) => Math.max(Date.now(), (previous ?? 0) + 1);

const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

const isColor = (value: unknown): value is HabitColor => HABIT_COLORS.includes(value as HabitColor);

/** Fill in anything older data (or older server rows) may be missing. */
export const normalizeHabit = (
  raw: Partial<Habit> & { id: string; name: string },
  index: number,
): Habit => ({
  id: raw.id,
  name: raw.name,
  emoji: raw.emoji || suggestEmoji(raw.name),
  color: isColor(raw.color) ? raw.color : HABIT_COLORS[index % HABIT_COLORS.length],
  position: typeof raw.position === 'number' ? raw.position : index,
  created: raw.created || todayKey(),
  deleted: Boolean(raw.deleted),
  updatedAt: raw.updatedAt ?? Date.now(),
  pending: raw.pending ?? true,
});

// ---------- Loading and upgrading saved data ----------

interface V2Data {
  habits: { id: string; name: string; created: DayKey; deleted: boolean; updatedAt: number }[];
  logs: Record<string, LogEntry>;
}
interface V1Data {
  habits: { id: string; name: string; created?: DayKey }[];
  logs: Record<DayKey, string[]>;
}

const readJSON = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
};

const save = (data: Data) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
};

// Upgraded habits get a fresh timestamp so their new icon and color upload too.
const fromV2 = (old: V2Data): Data => ({
  habits: old.habits.map((h, i) => ({
    ...normalizeHabit({ id: h.id, name: h.name, created: h.created, deleted: h.deleted }, i),
    updatedAt: stamp(h.updatedAt),
    pending: true,
  })),
  logs: old.logs,
});

const fromV1 = (old: V1Data): Data => {
  const now = Date.now();
  const logs: Record<string, LogEntry> = {};
  for (const [day, ids] of Object.entries(old.logs ?? {})) {
    for (const id of ids) logs[logKey(id, day)] = { done: true, updatedAt: now, pending: true };
  }
  return {
    habits: old.habits.map((h, i) =>
      normalizeHabit({ id: h.id, name: h.name, created: h.created, updatedAt: now, pending: true }, i)),
    logs,
  };
};

const load = (): Data => {
  if (typeof localStorage === 'undefined') return { habits: [], logs: {} };

  const current = readJSON<Data>(STORAGE_KEY);
  if (current && Array.isArray(current.habits) && current.logs) return current;

  const v2 = readJSON<V2Data>(V2_KEY);
  const v1 = readJSON<V1Data>(V1_KEY);
  const upgraded =
    v2 && Array.isArray(v2.habits) && v2.logs ? fromV2(v2)
    : v1 && Array.isArray(v1.habits) ? fromV1(v1)
    : null;
  if (!upgraded) return { habits: [], logs: {} };

  save(upgraded);
  [V2_KEY, V1_KEY, ...OLD_SYNC_KEYS].forEach(key => localStorage.removeItem(key));
  return upgraded;
};

// ---------- State and change notifications ----------

let data: Data = load();
const listeners = new Set<(origin: Origin) => void>();

export const getData = (): Data => data;

export const subscribe = (listener: (origin: Origin) => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

const commit = (next: Data, origin: Origin) => {
  data = next;
  save(next);
  listeners.forEach(fn => fn(origin));
};

/** Re-read from storage (another tab changed the data). */
export const reload = () => {
  data = load();
  listeners.forEach(fn => fn('external'));
};

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY) reload();
  });
}

// ---------- Changes made by the user ----------

const replaceHabit = (id: string, change: (habit: Habit) => Habit): Data => ({
  ...data,
  habits: data.habits.map(h => (h.id === id ? change(h) : h)),
});

export interface HabitInput {
  name: string;
  emoji: string;
  color: HabitColor;
}

export const addHabit = (input: HabitInput): Habit => {
  const position = data.habits.reduce((max, h) => Math.max(max, h.position), -1) + 1;
  const habit: Habit = {
    id: newId(),
    ...input,
    position,
    created: todayKey(),
    deleted: false,
    updatedAt: Date.now(),
    pending: true,
  };
  commit({ ...data, habits: [...data.habits, habit] }, 'local');
  return habit;
};

export const updateHabit = (id: string, changes: Partial<HabitInput>) =>
  commit(replaceHabit(id, h => ({ ...h, ...changes, updatedAt: stamp(h.updatedAt), pending: true })), 'local');

export const setDeleted = (id: string, deleted: boolean) =>
  commit(replaceHabit(id, h => ({ ...h, deleted, updatedAt: stamp(h.updatedAt), pending: true })), 'local');

export const toggleDone = (habitId: string, day: DayKey) => {
  const key = logKey(habitId, day);
  const previous = data.logs[key];
  commit({
    ...data,
    logs: {
      ...data.logs,
      [key]: { done: !previous?.done, updatedAt: stamp(previous?.updatedAt), pending: true },
    },
  }, 'local');
};

// ---------- Used by sync.ts ----------

export interface PendingLog {
  habitId: string;
  day: DayKey;
  done: boolean;
  updatedAt: number;
}

export interface PendingChanges {
  habits: Habit[];
  logs: PendingLog[];
}

export const pendingChanges = (): PendingChanges => {
  const known = new Set(data.habits.map(h => h.id));
  const logs: PendingLog[] = [];
  for (const [key, log] of Object.entries(data.logs)) {
    if (!log.pending) continue;
    const [habitId, day] = splitLogKey(key);
    if (known.has(habitId)) logs.push({ habitId, day, done: log.done, updatedAt: log.updatedAt });
  }
  return { habits: data.habits.filter(h => h.pending), logs };
};

export const hasPending = () => {
  const { habits, logs } = pendingChanges();
  return habits.length + logs.length > 0;
};

/** After an upload: clear `pending`, unless the item changed again in the meantime. */
export const markUploaded = (sent: PendingChanges) => {
  const sentHabits = new Map(sent.habits.map(h => [h.id, h.updatedAt]));
  const habits = data.habits.map(h =>
    h.pending && sentHabits.get(h.id) === h.updatedAt ? { ...h, pending: false } : h);

  const logs = { ...data.logs };
  for (const sentLog of sent.logs) {
    const key = logKey(sentLog.habitId, sentLog.day);
    const current = logs[key];
    if (current && current.updatedAt === sentLog.updatedAt) logs[key] = { ...current, pending: false };
  }
  commit({ habits, logs }, 'sync');
};

export interface RemoteHabit {
  id: string;
  name: string;
  emoji: string | null;
  color: string | null;
  position: number | null;
  created: DayKey;
  deleted: boolean;
  updatedAt: number;
}

/** Merge changes from the server. For each habit and check-off, the newer version wins. */
export const applyRemote = (remote: { habits: RemoteHabit[]; logs: PendingLog[] }) => {
  let changed = false;

  const habits = [...data.habits];
  const indexById = new Map(habits.map((h, i) => [h.id, i]));
  for (const r of remote.habits) {
    const i = indexById.get(r.id);
    const local = i === undefined ? undefined : habits[i];
    if (!local || r.updatedAt > local.updatedAt) {
      const merged = normalizeHabit({
        id: r.id,
        name: r.name,
        emoji: r.emoji ?? undefined,
        color: (r.color ?? undefined) as HabitColor | undefined,
        position: r.position ?? undefined,
        created: r.created,
        deleted: r.deleted,
        updatedAt: r.updatedAt,
        pending: false,
      }, i ?? habits.length);
      if (i === undefined) {
        indexById.set(r.id, habits.length);
        habits.push(merged);
      } else {
        habits[i] = merged;
      }
      changed = true;
    } else if (r.updatedAt === local.updatedAt && local.pending) {
      habits[i!] = { ...local, pending: false };
    }
  }

  const logs = { ...data.logs };
  for (const r of remote.logs) {
    const key = logKey(r.habitId, r.day);
    const local = logs[key];
    if (!local || r.updatedAt > local.updatedAt) {
      logs[key] = { done: r.done, updatedAt: r.updatedAt, pending: false };
      changed = true;
    } else if (r.updatedAt === local.updatedAt && local.pending) {
      logs[key] = { ...local, pending: false };
    }
  }

  commit({ habits, logs }, changed ? 'remote' : 'sync');
};

export const clearAll = () => commit({ habits: [], logs: {} }, 'reset');
