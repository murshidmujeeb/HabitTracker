export type Theme = 'system' | 'light' | 'dark';

const KEY = 'habitTracker.theme';
const BAR_COLORS = { light: '#f6f5f2', dark: '#0f0f12' };
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

export const getTheme = (): Theme => {
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
};

export const applyTheme = (theme: Theme = getTheme()) => {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  const dark = theme === 'dark' || (theme === 'system' && darkQuery.matches);
  // Colors the phone's status bar / browser bar to match.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? BAR_COLORS.dark : BAR_COLORS.light);
};

export const setTheme = (theme: Theme) => {
  if (theme === 'system') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, theme);
  applyTheme(theme);
};

darkQuery.addEventListener('change', () => applyTheme());
