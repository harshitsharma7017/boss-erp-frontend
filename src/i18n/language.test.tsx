import { act, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from './en.json';

// Each test starts like a fresh page load: new modules, and Hindi not fetched yet.
let hiRequests = 0;
let serveHindi: () => Promise<unknown>;
const realHindi = () => vi.importActual<{ default: typeof en }>('./hi.json');

beforeEach(() => {
  vi.resetModules();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.lang = 'en';
  document.body.innerHTML = '';
  hiRequests = 0;
  serveHindi = realHindi;
  vi.doMock('./hi.json', () => {
    hiRequests += 1;
    return serveHindi();
  });
});

describe('setLanguage', () => {
  it('fetches Hindi only when it is asked for, then switches, remembers it and sets html lang', async () => {
    const { default: i18n, setLanguage } = await import('./index');
    await setLanguage('en');
    expect(hiRequests).toBe(0);
    expect(i18n.hasResourceBundle('hi', 'translation')).toBe(false);

    await setLanguage('hi');
    expect(hiRequests).toBe(1);
    expect(i18n.t('common.retry')).toBe((await realHindi()).default.common.retry);
    expect(document.documentElement.lang).toBe('hi');
    expect(localStorage.getItem('lang')).toBe('hi');

    await setLanguage('en');
    expect(i18n.t('common.retry')).toBe(en.common.retry);
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('lang')).toBe('en');
  });

  it('falls back to English for a key Hindi does not have', async () => {
    serveHindi = async () => ({ default: { common: { yes: 'हां' } } });
    const { default: i18n, setLanguage } = await import('./index');
    await setLanguage('hi');
    expect(i18n.t('common.yes')).toBe('हां');
    expect(i18n.t('common.retry')).toBe(en.common.retry);
  });

  it('rejects and keeps the current language when Hindi cannot be fetched', async () => {
    serveHindi = () => Promise.reject(new TypeError('Failed to fetch'));
    const { default: i18n, setLanguage } = await import('./index');
    await setLanguage('en');
    await expect(setLanguage('hi')).rejects.toThrow();
    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('lang')).toBe('en');
  });

  it('treats an unknown saved language as English', async () => {
    localStorage.setItem('lang', 'fr');
    const { savedLanguage } = await import('./index');
    expect(savedLanguage()).toBe('en');
  });
});

describe('app start', () => {
  /** Runs main.tsx with a stand-in App that records every text it renders. */
  async function boot() {
    const seen: string[] = [];
    vi.doMock('../App', async () => {
      const { useTranslation: useT } = await import('react-i18next');
      const { LanguageBanner } = await import('../components/LanguageBanner');
      return {
        App: () => {
          const { t } = useT();
          seen.push(t('common.retry'));
          return <LanguageBanner />;
        },
      };
    });
    document.body.innerHTML = '<div id="root"></div><div class="boot"></div>';
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      // The timers stay frozen: whatever renders here did not wait for one.
      await import('../main');
      await act(async () => {});
    } finally {
      vi.useRealTimers();
    }
    return seen;
  }

  it('renders without waiting for a timer', async () => {
    const seen = await boot();
    expect(seen.length).toBeGreaterThan(0);
    expect(document.querySelector('.boot')).toBeNull();
  });

  it('still starts when the native boot fails', async () => {
    vi.stubEnv('VITE_NATIVE', '1');
    vi.doMock('../native/boot', () => ({
      bootNative: () => Promise.reject(new Error('no secure storage')),
    }));
    try {
      const seen = await boot();
      await vi.waitFor(() => expect(seen.length).toBeGreaterThan(0));
      expect(document.querySelector('.boot')).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('keeps the splash until Hindi is loaded, so a Hindi user never sees English', async () => {
    localStorage.setItem('lang', 'hi');
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    serveHindi = () => gate.then(realHindi);
    const seen = await boot();
    expect(seen).toEqual([]);
    expect(document.querySelector('.boot')).not.toBeNull();

    await act(async () => release());
    await vi.waitFor(() => expect(document.querySelector('.boot')).toBeNull());
    const hi = (await realHindi()).default;
    await vi.waitFor(() => expect(seen.length).toBeGreaterThan(0));
    expect(new Set(seen)).toEqual(new Set([hi.common.retry]));
    expect(document.documentElement.lang).toBe('hi');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('an English user starts without fetching Hindi', async () => {
    const seen = await boot();
    expect(new Set(seen)).toEqual(new Set([en.common.retry]));
    expect(hiRequests).toBe(0);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('starts in English with a message when Hindi cannot be loaded, and keeps the choice', async () => {
    localStorage.setItem('lang', 'hi');
    serveHindi = () => Promise.reject(new TypeError('Failed to fetch'));
    await boot();
    expect(await screen.findByRole('status')).toHaveTextContent(en.pwa.languageFailed);
    expect(screen.getByRole('button', { name: en.common.retry })).toBeVisible();
    expect(localStorage.getItem('lang')).toBe('hi');
    expect(document.documentElement.lang).toBe('en');
  });
});
