import i18n from '../../i18n';

type Bundle = Record<string, unknown>;
const loading = new Map<string, Promise<void>>();

function ensure(lang: 'en' | 'hi'): Promise<void> {
  let p = loading.get(lang);
  if (!p) {
    p = (lang === 'en' ? import('./en.json') : import('./hi.json')).then((m) => {
      i18n.addResourceBundle(lang, 'preview', m.default as Bundle, true, true);
    });
    p.catch(() => loading.delete(lang)); // a failed fetch can be retried
    loading.set(lang, p);
  }
  return p;
}

/**
 * Adds the `preview` namespace (page strings of the sample pages) to i18n: English always (it is the
 * fallback), Hindi too when that is the active language. Language is fixed at boot (open question 91);
 * if a switch is added, call this again on `languageChanged`.
 */
export async function loadPreviewStrings(): Promise<void> {
  await ensure('en');
  if (i18n.language === 'hi') await ensure('hi');
}
