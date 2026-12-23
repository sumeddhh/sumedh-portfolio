export type Theme = 'light' | 'dark';

const KEY = 'theme';
const FADE_MS = 950;
const listeners = new Set<() => void>();
let fadeTimer: number | undefined;

// index.html sets data-theme before first paint, so this is the source of truth.
export const getTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

export const setTheme = (theme: Theme) => {
  const root = document.documentElement;
  root.dataset.switching = '';
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111714' : '#f7f7f2');
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', `only ${theme}`);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private mode: the choice just won't be remembered.
  }
  window.clearTimeout(fadeTimer);
  fadeTimer = window.setTimeout(() => delete root.dataset.switching, FADE_MS);
  listeners.forEach((notify) => notify());
};

export const subscribeTheme = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
