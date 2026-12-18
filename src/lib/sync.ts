// Accounts and cloud sync with Supabase.
//
// How sync works:
//   1. Upload everything store.ts marked `pending`.
//   2. Download what changed on the server since the last sync (`synced_at` cursor).
//   3. Merge: for each habit / check-off the newer edit wins, on every device and on
//      the server (a database trigger ignores edits older than what it already has).
// It runs on sign-in, shortly after each change, when the app comes back to the
// foreground, when the internet returns, and every few minutes while open.

import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import type { DayKey } from './dates';
import * as store from './store';
import { supabase } from './supabase';

export type SyncStatus = 'off' | 'signed-out' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SyncState {
  status: SyncStatus;
  /** Extra detail: an error, or why the user was signed out. */
  message: string;
  user: { id: string; email: string } | null;
  lastSyncedAt: number | null;
  /** True after opening a password-reset link: the app asks for a new password. */
  recovering: boolean;
}

const CURSOR_KEY = 'habitTracker.cursor';
const OWNER_KEY = 'habitTracker.owner';
const LAST_SYNC_KEY = 'habitTracker.lastSync';
const AUTH_STORAGE_KEY = 'habitTracker.auth';

const PAGE_SIZE = 1000;            // Supabase returns at most 1000 rows per request
const UPLOAD_BATCH = 500;
const OVERLAP_MS = 60 * 1000;      // re-check the last minute in case writes landed out of order
const DEBOUNCE_MS = 1500;
const AUTO_SYNC_MS = 2 * 60 * 1000;

// ---------- State shared with the UI ----------

/** The account saved on this device by Supabase (still there while offline). */
const storedUser = (): SyncState['user'] => {
  try {
    const user = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null')?.user;
    return user?.id ? { id: user.id, email: user.email ?? '' } : null;
  } catch {
    return null;
  }
};

const startUser = supabase ? storedUser() : null;

let state: SyncState = {
  status: !supabase ? 'off' : startUser ? 'idle' : 'signed-out',
  message: '',
  user: startUser,
  lastSyncedAt: Number(localStorage.getItem(LAST_SYNC_KEY)) || null,
  recovering: false,
};

const listeners = new Set<() => void>();

export const subscribeSync = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const getSyncState = () => state;

const update = (patch: Partial<SyncState>) => {
  state = { ...state, ...patch };
  listeners.forEach(fn => fn());
};

// ---------- Errors in plain words ----------

const OFFLINE_TEXT = "Can't reach the server. Check your internet connection.";

const FRIENDLY: Record<string, string> = {
  invalid_credentials: 'That email or password doesn’t match. Try again.',
  email_not_confirmed: 'Confirm your email first (check your inbox), then sign in.',
  user_already_exists: 'An account with this email already exists. Try signing in.',
  email_exists: 'An account with this email already exists. Try signing in.',
  email_address_invalid: 'That email address doesn’t look right.',
  validation_failed: 'That email address doesn’t look right.',
  email_address_not_authorized: "Sign-up emails can't be sent to this address yet. The app's email setup isn't finished.",
  over_email_send_rate_limit: 'Too many emails sent. Wait a little and try again.',
  over_request_rate_limit: 'Too many tries. Wait a minute and try again.',
  signup_disabled: 'New sign-ups are turned off for this app.',
  same_password: "That's your current password. Choose a new one.",
};

const isNetworkText = (text: string) =>
  /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(text);

export const friendlyError = (error: unknown): string => {
  const e = error as { code?: string; message?: string; name?: string } | null;
  if (e?.name === 'AuthRetryableFetchError' || isNetworkText(e?.message ?? '')) return OFFLINE_TEXT;
  return (e?.code && FRIENDLY[e.code]) || e?.message || 'Something went wrong. Try again.';
};

class SyncError extends Error {
  constructor(message: string, readonly offline: boolean) {
    super(message);
  }
}

const check = <T>(result: { data: T; error: { message: string } | null }): T => {
  if (result.error) {
    const offline = isNetworkText(result.error.message);
    throw new SyncError(offline ? OFFLINE_TEXT : result.error.message, offline);
  }
  return result.data;
};

// ---------- Upload / download ----------

const iso = (ms: number) => new Date(ms).toISOString();
// Postgres sends microseconds; some browsers only parse milliseconds.
const toMs = (timestamp: string) => Date.parse(timestamp.replace(/(\.\d{3})\d+/, '$1'));

interface HabitRow {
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
  created_on: DayKey;
  deleted: boolean;
  updated_at: string;
  synced_at: string;
}

interface LogRow {
  habit_id: string;
  day: DayKey;
  done: boolean;
  value: number | null;
  skipped: boolean | null;
  note: string | null;
  updated_at: string;
  synced_at: string;
}

const upsertAll = async (table: string, onConflict: string, rows: object[]) => {
  for (let i = 0; i < rows.length; i += UPLOAD_BATCH) {
    check(await supabase!.from(table).upsert(rows.slice(i, i + UPLOAD_BATCH), { onConflict }));
  }
};

const upload = async (userId: string) => {
  const changes = store.pendingChanges();
  if (!changes.habits.length && !changes.logs.length) return;

  // Habits first: check-offs refer to them.
  await upsertAll('habits', 'user_id,id', changes.habits.map(h => ({
    user_id: userId,
    id: h.id,
    name: h.name,
    emoji: h.emoji,
    color: h.color,
    kind: h.kind,
    target: h.target,
    unit: h.unit,
    schedule: h.schedule,
    time: h.time,
    cue: h.cue,
    position: h.position,
    created_on: h.created,
    deleted: h.deleted,
    updated_at: iso(h.updatedAt),
  })));
  await upsertAll('habit_logs', 'user_id,habit_id,day', changes.logs.map(l => ({
    user_id: userId,
    habit_id: l.habitId,
    day: l.day,
    done: l.value > 0, // read by app v2.0
    value: l.value,
    skipped: l.skipped,
    note: l.note,
    updated_at: iso(l.updatedAt),
  })));
  store.markUploaded(changes);
};

const fetchChangedSince = async <T>(
  table: string, columns: string, tiebreak: string[], since: string | null,
): Promise<T[]> => {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = supabase!.from(table).select(columns).order('synced_at', { ascending: true });
    for (const column of tiebreak) query = query.order(column, { ascending: true });
    if (since) query = query.gt('synced_at', iso(toMs(since) - OVERLAP_MS));
    const page = check(await query.range(from, from + PAGE_SIZE - 1)) as unknown as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
};

const newest = (rows: { synced_at: string }[], previous: string | null) =>
  rows.reduce<string | null>(
    (max, row) => (!max || toMs(row.synced_at) > toMs(max) ? row.synced_at : max), previous);

const readCursor = (): { habits: string | null; logs: string | null } => {
  try {
    return { habits: null, logs: null, ...JSON.parse(localStorage.getItem(CURSOR_KEY) ?? '{}') };
  } catch {
    return { habits: null, logs: null };
  }
};

const download = async () => {
  const cursor = readCursor();
  const habitRows = await fetchChangedSince<HabitRow>(
    'habits', 'id,name,emoji,color,kind,target,unit,schedule,time,cue,position,created_on,deleted,updated_at,synced_at', ['id'], cursor.habits);
  const logRows = await fetchChangedSince<LogRow>(
    'habit_logs', 'habit_id,day,done,value,skipped,note,updated_at,synced_at', ['habit_id', 'day'], cursor.logs);

  store.applyRemote({
    habits: habitRows.map(r => ({
      id: r.id,
      name: r.name,
      emoji: r.emoji,
      color: r.color,
      kind: r.kind,
      target: r.target === null ? null : Number(r.target),
      unit: r.unit,
      schedule: r.schedule,
      time: r.time,
      cue: r.cue,
      position: r.position,
      created: r.created_on,
      deleted: r.deleted,
      updatedAt: toMs(r.updated_at),
    })),
    logs: logRows.map(r => ({
      habitId: r.habit_id,
      day: r.day,
      done: r.done,
      value: r.value === null ? null : Number(r.value),
      skipped: r.skipped,
      note: r.note,
      updatedAt: toMs(r.updated_at),
    })),
  });

  localStorage.setItem(CURSOR_KEY, JSON.stringify({
    habits: newest(habitRows, cursor.habits),
    logs: newest(logRows, cursor.logs),
  }));
};

// ---------- Running a sync ----------

let running: Promise<void> | null = null;
let again = false;

export const syncNow = (): Promise<void> => {
  if (!supabase || !state.user) return Promise.resolve();
  if (running) {
    again = true; // something changed mid-sync: go round once more
    return running;
  }
  running = (async () => {
    do {
      again = false;
      const user = state.user;
      if (!user) return;
      update({ status: 'syncing', message: '' });
      try {
        await upload(user.id);
        await download();
        const now = Date.now();
        localStorage.setItem(LAST_SYNC_KEY, String(now));
        update({ status: 'synced', lastSyncedAt: now });
      } catch (error) {
        if (!state.user) return; // signed out meanwhile
        const offline = error instanceof SyncError ? error.offline : isNetworkText(String(error));
        update({ status: offline ? 'offline' : 'error', message: friendlyError(error) });
        return;
      }
    } while (again);
  })().finally(() => { running = null; });
  return running;
};

let debounce: ReturnType<typeof setTimeout> | undefined;
const scheduleSync = () => {
  clearTimeout(debounce);
  debounce = setTimeout(() => void syncNow(), DEBOUNCE_MS);
};

// ---------- Accounts ----------

const appUrl = () => new URL('/', location.href).href;

/** Never mix one account's habits into another: if this device held someone else's, clear them. */
const adoptOwner = (userId: string) => {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== userId) {
    store.clearAll();
    [CURSOR_KEY, LAST_SYNC_KEY].forEach(key => localStorage.removeItem(key));
    update({ lastSyncedAt: null });
  }
  localStorage.setItem(OWNER_KEY, userId);
};

let expectSignOut = false;

const handleAuth = (event: AuthChangeEvent, session: Session | null) => {
  if (event === 'PASSWORD_RECOVERY') update({ recovering: true });

  if (session?.user) {
    const { id, email } = session.user;
    const newUser = state.user?.id !== id;
    adoptOwner(id);
    update({
      user: { id, email: email ?? '' },
      status: newUser || state.status === 'signed-out' ? 'idle' : state.status,
      message: newUser ? '' : state.message,
    });
    if (newUser || event === 'INITIAL_SESSION' || event === 'SIGNED_IN') void syncNow();
    return;
  }

  if (event === 'INITIAL_SESSION' && localStorage.getItem(AUTH_STORAGE_KEY)) {
    // The sign-in couldn't be renewed yet, usually because there's no internet.
    // Supabase keeps it and retries, so stay signed in and work offline meanwhile.
    update({ user: state.user ?? storedUser(), status: 'offline', message: OFFLINE_TEXT });
    return;
  }

  if (event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') {
    // Signed out without asking (sign-in expired): keep the habits on this device.
    const expired = state.user !== null && !expectSignOut;
    expectSignOut = false;
    update({
      user: null,
      status: 'signed-out',
      recovering: false,
      message: expired ? 'Your sign-in expired. Sign in again to keep syncing.' : '',
    });
  }
};

export const signUp = async (email: string, password: string) => {
  const { data, error } = await supabase!.auth.signUp({
    email, password, options: { emailRedirectTo: appUrl() },
  });
  if (error) throw new Error(friendlyError(error));
  return { needsConfirmation: !data.session };
};

export const signIn = async (email: string, password: string) => {
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendlyError(error));
};

export const sendPasswordReset = async (email: string) => {
  const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: appUrl() });
  if (error) throw new Error(friendlyError(error));
};

export const setNewPassword = async (password: string) => {
  const { error } = await supabase!.auth.updateUser({ password });
  if (error) throw new Error(friendlyError(error));
  update({ recovering: false });
};

export const cancelRecovery = () => update({ recovering: false });

/** Upload anything left, then sign out of this device only and remove its copy of the habits. */
export const signOut = async () => {
  if (!supabase || !state.user) return;
  if (running) await running;
  if (store.hasPending()) {
    await syncNow();
    if (store.hasPending()) {
      throw new Error('Some changes haven’t uploaded yet. Connect to the internet and try again so nothing gets lost.');
    }
  }
  expectSignOut = true;
  await supabase.auth.signOut({ scope: 'local' }); // other devices stay signed in
  [CURSOR_KEY, OWNER_KEY, LAST_SYNC_KEY].forEach(key => localStorage.removeItem(key));
  store.clearAll();
  update({ user: null, status: 'signed-out', message: '', lastSyncedAt: null, recovering: false });
};

// ---------- Start ----------

export const initSync = () => {
  if (!supabase) return;
  // Supabase asks not to call it from inside this callback, so handle events right after.
  supabase.auth.onAuthStateChange((event, session) => {
    setTimeout(() => handleAuth(event, session), 0);
  });
  store.subscribe(origin => { if (origin === 'local') scheduleSync(); });
  window.addEventListener('online', () => void syncNow());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow();
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow();
  }, AUTO_SYNC_MS);
};
