import { useCallback, useState } from 'react';

export type Theme = 'dark' | 'light';
export const THEME_KEY = 'theme';
// Matches --background of each theme, for the browser chrome (theme-color meta).
const META_COLOR: Record<Theme, string> = { dark: '#10150a', light: '#f7fbe8' };

export function getStoredTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/** Client-only: sets data-theme on <html> and the theme-color meta. Default is dark. */
export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme]);
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const current = document.documentElement.getAttribute('data-theme');
    return current === 'light' || current === 'dark' ? current : getStoredTheme();
  });
  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage unavailable (private mode): the choice lasts for this page only.
    }
    applyTheme(next);
    setTheme(next);
  }, [theme]);
  return { theme, toggle };
}
