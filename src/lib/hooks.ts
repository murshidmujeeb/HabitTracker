import { useEffect, useState, useSyncExternalStore } from 'react';
import { todayKey } from './dates';
import { getPrefs, subscribePrefs } from './prefs';
import * as store from './store';
import { getSyncState, subscribeSync } from './sync';

/** The habit data; re-renders whenever it changes. */
export const useData = () => useSyncExternalStore(store.subscribe, store.getData);

/** Sign-in and sync status; re-renders whenever it changes. */
export const useSyncState = () => useSyncExternalStore(subscribeSync, getSyncState);

/** Personal settings (wake-up time, setup done). */
export const usePrefs = () => useSyncExternalStore(subscribePrefs, getPrefs);

/** Today's date, updated when the day rolls over or the app returns to the foreground. */
export const useToday = () => {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const refresh = () => setToday(todayKey());
    const timer = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
};
