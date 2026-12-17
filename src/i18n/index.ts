import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';

export const LANGUAGES = ['en', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];

const STORAGE_KEY = 'lang';

// English is bundled because it is the fallback. Hindi is its own chunk, fetched only when used
// (the service worker precaches it, so it also loads offline).
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** The language the user chose on this device. */
export const savedLanguage = (): Language =>
  localStorage.getItem(STORAGE_KEY) === 'hi' ? 'hi' : 'en';

/**
 * Fetches the language if needed, then switches to it and remembers it. Rejects when its text
 * cannot be fetched: the current language and the saved choice then stay as they were.
 */
export async function setLanguage(lang: Language): Promise<void> {
  if (lang === 'hi' && !i18n.hasResourceBundle('hi', 'translation')) {
    const { default: hi } = await import('./hi.json');
    i18n.addResourceBundle('hi', 'translation', hi);
  }
  await i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  localStorage.setItem(STORAGE_KEY, lang);
}

export default i18n;
