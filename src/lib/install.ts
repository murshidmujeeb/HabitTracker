// "Install app" support. Chrome/Edge/Android fire `beforeinstallprompt`, which we
// keep so a button can show the install dialog later. iPhone/iPad have no such
// event: people install from Safari's Share menu instead.
import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
let installed = window.matchMedia('(display-mode: standalone)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferred = event as InstallPromptEvent;
  notify();
});

window.addEventListener('appinstalled', () => {
  installed = true;
  deferred = null;
  notify();
});

const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let snapshot = { canPrompt: false, installed, isIOS };
const getSnapshot = () => {
  if (snapshot.canPrompt !== Boolean(deferred) || snapshot.installed !== installed) {
    snapshot = { canPrompt: Boolean(deferred), installed, isIOS };
  }
  return snapshot;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useInstall = () => useSyncExternalStore(subscribe, getSnapshot);

export const promptInstall = async () => {
  if (!deferred) return;
  await deferred.prompt();
  await deferred.userChoice;
  deferred = null;
  notify();
};
