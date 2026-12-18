// Local data store. Everything is saved in localStorage first, so the app works
// offline; sync.ts uploads changes marked `pending` and merges in changes from
// other devices. Every update replaces the data object, so React re-renders.

import { type DayKey, todayKey } from './dates';
import { suggestIcon } from './habitIcons';
import { logKey, splitLogKey } from './keys';
import {
  HABIT_COLORS, HABIT_KINDS, TIMES_OF_DAY,
  type Data, type Habit, type HabitColor, type HabitKind, type LogEntry, type Schedule, type TimeOfDay,
} from './types';

export { logKey } from './keys';

const STORAGE_KEY = 'habitTracker.v4';
const V3_KEY = 'habitTracker.v3'; // app v2.0 (React rebuild)
const V2_KEY = 'habitTracker.v2'; // plain-JS version with sync
const V1_KEY = 'habitTracker.v1'; // first version
const OLD_SYNC_KEYS = ['habitTracker.session', 'habitTracker.cursor', 'habitTracker.lastSync'];

export type Origin = 'local' | 'remote' | 'sync' | 'reset' | 'external';

/** A change always gets a newer time than the version it replaces, even if this device's clock is behind. */
export const stamp = (previous?: number) => Math.max(Date.now(), (previous ?? 0) + 1);

const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

// ---------- Filling in defaults (older data, older server rows) ----------

export const normalizeSchedule = (raw: unknown): Schedule => {
  const s = raw as { type?: string; days?: unknown; times?: unknown } | null | undefined;
  if (s?.type === 'days' && Array.isArray(s.days)) {
    const days = [...new Set(s.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))]
      .sort((a, b) => a - b);
    if (days.length === 7) return { type: 'daily' };
    if (days.length) return { type: 'days', days };
  }
  if (s?.type === 'weekly' && typeof s.times === 'number' && Number.isFinite(s.times)) {
    const times = clamp(Math.round(s.times), 1, 7);
    return times === 7 ? { type: 'daily' } : { type: 'weekly', times };
  }
  return { type: 'daily' };
};

type RawHabit = Partial<Omit<Habit, 'schedule'>> & { id: string; name: string; schedule?: unknown };

export const normalizeHabit = (raw: RawHabit, index: number): Habit => {
  const kind: HabitKind = HABIT_KINDS.includes(raw.kind as HabitKind) ? raw.kind! : 'build';
  const target = kind === 'amount' && typeof raw.target === 'number' && raw.target > 0 ? raw.target : 1;
  return {
    id: raw.id,
    name: raw.name,
    emoji: raw.emoji || suggestIcon(raw.name),
    color: HABIT_COLORS.includes(raw.color as HabitColor) ? raw.color! : HABIT_COLORS[index % HABIT_COLORS.length],
    kind,
    target,
    unit: kind === 'amount' ? (raw.unit ?? '').trim() : '',
    schedule: kind === 'quit' ? { type: 'daily' } : normalizeSchedule(raw.schedule),
    time: TIMES_OF_DAY.includes(raw.time as TimeOfDay) ? raw.time! : 'anytime',
    cue: (raw.cue ?? '').trim(),
    position: typeof raw.position === 'number' ? raw.position : index,
    created: raw.created || todayKey(),
    deleted: Boolean(raw.deleted),
    updatedAt: raw.updatedAt ?? Date.now(),
    pending: raw.pending ?? true,
  };
};

type RawLog = Partial<LogEntry> & { done?: boolean };

/** Entries saved before v2.1 only had `done`. */
export const normalizeLog = (raw: RawLog): LogEntry => ({
  value: typeof raw.value === 'number' && Number.isFinite(raw.value) ? Math.max(0, raw.value) : raw.done ? 1 : 0,
  skipped: Boolean(raw.skipped),
  note: raw.note ?? '',
  updatedAt: raw.updatedAt ?? Date.now(),
  pending: raw.pending ?? true,
});

// ---------- Loading and upgrading saved data ----------

interface OldData {
  habits: RawHabit[];
  logs: Record<string, RawLog>;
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

const normalizeData = (old: OldData): Data => ({
  habits: old.habits.map((h, i) => normalizeHabit(h, i)),
  logs: Object.fromEntries(Object.entries(old.logs ?? {}).map(([key, log]) => [key, normalizeLog(log)])),
});

// The plain-JS version had no icons or colors: give its habits a fresh timestamp so those upload too.
const fromV2 = (old: OldData): Data => {
  const data = normalizeData(old);
  return { ...data, habits: data.habits.map(h => ({ ...h, updatedAt: stamp(h.updatedAt), pending: true })) };
};

const fromV1 = (old: V1Data): Data => {
  const now = Date.now();
  const logs: Record<string, LogEntry> = {};
  for (const [day, ids] of Object.entries(old.logs ?? {})) {
    for (const id of ids) logs[logKey(id, day)] = normalizeLog({ value: 1, updatedAt: now, pending: true });
  }
  return {
    habits: old.habits.map((h, i) =>
      normalizeHabit({ id: h.id, name: h.name, created: h.created, updatedAt: now, pending: true }, i)),
    logs,
  };
};

const isData = (value: OldData | null): value is OldData =>
  Boolean(value && Array.isArray(value.habits) && value.logs);

const load = (): Data => {
  if (typeof localStorage === 'undefined') return { habits: [], logs: {} };

  const current = readJSON<OldData>(STORAGE_KEY);
  if (isData(current)) return normalizeData(current);

  const v3 = readJSON<OldData>(V3_KEY);
  const v2 = readJSON<OldData>(V2_KEY);
  const v1 = readJSON<V1Data>(V1_KEY);
  const upgraded =
    isData(v3) ? normalizeData(v3)
    : isData(v2) ? fromV2(v2)
    : v1 && Array.isArray(v1.habits) ? fromV1(v1)
    : null;
  if (!upgraded) return { habits: [], logs: {} };

  save(upgraded);
  [V3_KEY, V2_KEY, V1_KEY, ...OLD_SYNC_KEYS].forEach(key => localStorage.removeItem(key));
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

// ---------- Habits ----------

export type HabitInput = Pick<Habit, 'name' | 'emoji' | 'color' | 'kind' | 'target' | 'unit' | 'schedule' | 'time' | 'cue'>;

export const addHabit = (input: HabitInput): Habit => {
  const position = data.habits.reduce((max, h) => Math.max(max, h.position), -1) + 1;
  const habit = normalizeHabit({
    ...input,
    id: newId(),
    position,
    created: todayKey(),
    deleted: false,
    updatedAt: Date.now(),
    pending: true,
  }, position);
  commit({ ...data, habits: [...data.habits, habit] }, 'local');
  return habit;
};

const changeHabit = (id: string, change: (habit: Habit) => Partial<Habit>) =>
  commit({
    ...data,
    habits: data.habits.map((h, i) => (h.id === id
      ? normalizeHabit({ ...h, ...change(h), updatedAt: stamp(h.updatedAt), pending: true }, i)
      : h)),
  }, 'local');

export const updateHabit = (id: string, changes: Partial<HabitInput>) => changeHabit(id, () => changes);

export const setDeleted = (id: string, deleted: boolean) => changeHabit(id, () => ({ deleted }));

/** Move a habit one place up (-1) or down (+1) among the visible habits. */
export const moveHabit = (id: string, direction: -1 | 1) => {
  const visible = data.habits.filter(h => !h.deleted).sort((a, b) => a.position - b.position);
  const index = visible.findIndex(h => h.id === id);
  const other = visible[index + direction];
  if (index < 0 || !other) return;
  const mine = visible[index];
  const swapped = new Map([[mine.id, other.position], [other.id, mine.position]]);
  if (mine.position === other.position) swapped.set(mine.id, other.position + direction);
  commit({
    ...data,
    habits: data.habits.map(h => (swapped.has(h.id)
      ? { ...h, position: swapped.get(h.id)!, updatedAt: stamp(h.updatedAt), pending: true }
      : h)),
  }, 'local');
};

// ---------- Daily entries ----------

export const getEntry = (habitId: string, day: DayKey): LogEntry | undefined => data.logs[logKey(habitId, day)];

const setEntry = (habitId: string, day: DayKey, change: (previous: LogEntry | undefined) => Partial<LogEntry>) => {
  const key = logKey(habitId, day);
  const previous = data.logs[key];
  const base: LogEntry = previous ?? { value: 0, skipped: false, note: '', updatedAt: 0, pending: true };
  const next = normalizeLog({ ...base, ...change(previous), updatedAt: stamp(previous?.updatedAt), pending: true });
  commit({ ...data, logs: { ...data.logs, [key]: next } }, 'local');
};

/** Build habits: done ⇄ not done. */
export const toggleDone = (habitId: string, day: DayKey) =>
  setEntry(habitId, day, previous => ({ value: (previous?.value ?? 0) >= 1 ? 0 : 1, skipped: false }));

/** Amount habits: add (or with a negative number, take away) some amount. */
export const addAmount = (habitId: string, day: DayKey, delta: number) =>
  setEntry(habitId, day, previous => ({ value: Math.max(0, (previous?.value ?? 0) + delta), skipped: false }));

export const setAmount = (habitId: string, day: DayKey, value: number) =>
  setEntry(habitId, day, () => ({ value: Math.max(0, value), skipped: false }));

/** Quit habits: record a slip, with what led to it. */
export const logSlip = (habitId: string, day: DayKey, note: string) =>
  setEntry(habitId, day, previous => ({
    value: (previous?.value ?? 0) + 1,
    note: [previous?.note, note.trim()].filter(Boolean).join(' · ').slice(0, 500),
  }));

export const clearSlips = (habitId: string, day: DayKey) =>
  setEntry(habitId, day, () => ({ value: 0, note: '' }));

/** A day off (sick, travelling): it counts neither for nor against the habit. */
export const setSkipped = (habitId: string, day: DayKey, skipped: boolean) =>
  setEntry(habitId, day, () => ({ skipped, ...(skipped ? { value: 0 } : {}) }));

/** Put an entry back the way it was (used by Undo). */
export const restoreEntry = (habitId: string, day: DayKey, previous: LogEntry | undefined) =>
  setEntry(habitId, day, () => ({
    value: previous?.value ?? 0,
    skipped: previous?.skipped ?? false,
    note: previous?.note ?? '',
  }));

// ---------- Used by sync.ts ----------

export interface PendingLog {
  habitId: string;
  day: DayKey;
  value: number;
  skipped: boolean;
  note: string;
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
    if (known.has(habitId)) {
      logs.push({ habitId, day, value: log.value, skipped: log.skipped, note: log.note, updatedAt: log.updatedAt });
    }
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

/** A habit as stored on the server; columns added in later versions may be empty. */
export interface RemoteHabit {
  id: string;
  name: string;
  emoji: string | null;
  color: string | null;
  kind: string | null;
  target: number | null;
  unit: string | null;
  schedule: unknown;
  time: string | null;
  cue: string | null;
  position: number | null;
  created: DayKey;
  deleted: boolean;
  updatedAt: number;
}

export interface RemoteLog {
  habitId: string;
  day: DayKey;
  done: boolean;
  value: number | null;
  skipped: boolean | null;
  note: string | null;
  updatedAt: number;
}

/** Merge changes from the server. For each habit and daily entry, the newer version wins. */
export const applyRemote = (remote: { habits: RemoteHabit[]; logs: RemoteLog[] }) => {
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
        kind: (r.kind ?? undefined) as HabitKind | undefined,
        target: r.target ?? undefined,
        unit: r.unit ?? undefined,
        schedule: r.schedule ?? undefined,
        time: (r.time ?? undefined) as TimeOfDay | undefined,
        cue: r.cue ?? undefined,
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
      logs[key] = normalizeLog({
        value: r.value ?? undefined,
        done: r.done,
        skipped: r.skipped ?? false,
        note: r.note ?? '',
        updatedAt: r.updatedAt,
        pending: false,
      });
      changed = true;
    } else if (r.updatedAt === local.updatedAt && local.pending) {
      logs[key] = { ...local, pending: false };
    }
  }

  commit({ habits, logs }, changed ? 'remote' : 'sync');
};

export const clearAll = () => commit({ habits: [], logs: {} }, 'reset');
