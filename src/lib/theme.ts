// Dark is the default look. People can switch to light, or "Auto" to follow the device.
export type Theme = 'dark' | 'light' | 'system';

const KEY = 'habitTracker.theme';
const BAR_COLORS = { light: '#eef1e7', dark: '#070806' };
const lightQuery = window.matchMedia('(prefers-color-scheme: light)');

export const getTheme = (): Theme => {
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'system' ? saved : 'dark';
};

export const applyTheme = (theme: Theme = getTheme()) => {
  const root = document.documentElement;
  if (theme === 'dark') delete root.dataset.theme;
  else root.dataset.theme = theme;
  const light = theme === 'light' || (theme === 'system' && lightQuery.matches);
  // Colors the phone's status bar / browser bar to match.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? BAR_COLORS.light : BAR_COLORS.dark);
};

export const setTheme = (theme: Theme) => {
  if (theme === 'dark') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, theme);
  applyTheme(theme);
};

lightQuery.addEventListener('change', () => applyTheme());
