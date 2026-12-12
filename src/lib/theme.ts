import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
/** New key (v3, D3): everyone starts on dark gold; the old `theme` key is ignored. */
const KEY = 'boss-theme';
/** The phone top bar is obsidian in both themes, so the browser chrome colour is the same. */
const META_COLOR = '#0B0A09';
const listeners = new Set<() => void>();

/** Dark gold is the default. The preference is client-only (localStorage); index.html applies it before first paint. */
export function getTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export function setTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private mode: the choice just lasts for this visit.
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useTheme(): { theme: Theme; toggle: () => void } {
  const theme = useSyncExternalStore(subscribe, getTheme, () => 'dark' as Theme);
  const toggle = useCallback(() => setTheme(getTheme() === 'dark' ? 'light' : 'dark'), []);
  return { theme, toggle };
}
