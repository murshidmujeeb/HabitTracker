import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './lib/install'; // start listening for the browser's install prompt right away
import { initSync } from './lib/sync';
import { applyTheme } from './lib/theme';
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import './styles.css';

applyTheme();
initSync();

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    // Offline support. New versions install in the background and apply on the next open.
    import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
  } else {
    // During development, remove any service worker so it never serves stale files.
    navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(reg => reg.unregister()));
  }
}

// Remove the offline caches left by the first version of the app.
if ('caches' in window) {
  caches.keys().then(keys => keys
    .filter(key => key.startsWith('habit-tracker-v'))
    .forEach(key => caches.delete(key)));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
