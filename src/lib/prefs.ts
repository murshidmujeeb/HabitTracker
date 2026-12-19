// Personal settings kept on this device: whether the first-run setup is done,
// and when the person's day starts and ends (which defines morning/afternoon/evening).
import type { TimeOfDay } from './types';

export interface Prefs {
  onboarded: boolean;
  /** What to call the person (optional). */
  name: string;
  /** "HH:MM", 24-hour. */
  wake: string;
  sleep: string;
  /** Areas picked during setup (see presets.ts). */
  focus: string[];
  /** Rewards already celebrated on this device (see rewards.ts). */
  rewardsSeen: string[];
  /** Monday of the last week whose recap was shown. */
  recapSeen: string;
  /** The last day whose "all done" moment was celebrated (once a day at most). */
  celebrated: string;
}

const KEY = 'habitTracker.prefs';
const DEFAULTS: Prefs = {
  onboarded: false, name: '', wake: '07:00', sleep: '23:00', focus: [], rewardsSeen: [], recapSeen: '', celebrated: '',
};

const read = (): Prefs => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return DEFAULTS;
  }
};

let prefs: Prefs = typeof localStorage === 'undefined' ? DEFAULTS : read();
const listeners = new Set<() => void>();

export const getPrefs = () => prefs;

export const subscribePrefs = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const setPrefs = (changes: Partial<Prefs>) => {
  prefs = { ...prefs, ...changes };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* keep in memory */
  }
  listeners.forEach(fn => fn());
};

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === KEY) {
      prefs = read();
      listeners.forEach(fn => fn());
    }
  });
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Which part of the day it is now, based on the person's wake-up time. */
export const currentTimeOfDay = (p: Prefs, now = new Date()): Exclude<TimeOfDay, 'anytime'> => {
  const t = now.getHours() * 60 + now.getMinutes();
  if (t >= minutes(p.wake) && t < 12 * 60) return 'morning';
  if (t >= 12 * 60 && t < 17 * 60) return 'afternoon';
  return 'evening';
};

export const greeting = (p: Prefs, now = new Date()) => {
  const t = now.getHours() * 60 + now.getMinutes();
  if (t < minutes(p.wake) && t < 5 * 60) return 'Still up?';
  return { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' }[currentTimeOfDay(p, now)];
};

/** "07:30" → "7:30 AM" in the person's locale. */
export const formatTime = (hhmm: string) => {
  const d = new Date();
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h || 0, m || 0, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};
