import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SITE } from './demoData';
import styles from './Site.module.css';

const ANCHORS = ['programmes', 'timings', 'coaches', 'plans', 'enquire'] as const;

/** The sample website's frame: logo, anchor links, footer. It never reads the session. */
export function SiteLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation('preview');
  return (
    <div className={styles.site}>
      {/* React 19 puts these in <head>. A preview must stay out of search results. */}
      <title>{t('site.documentTitle')}</title>
      <meta name="robots" content="noindex" />
      <header className={styles.header}>
        <a className={styles.brand} href="#top">
          <img src="/logo.svg" alt="" width={32} height={32} />
          BOSS Fitness
        </a>
        <nav className={styles.nav} aria-label={t('site.navLabel')}>
          {ANCHORS.map((a) => (
            <a key={a} href={`#${a}`}>
              {t(`site.nav.${a}`)}
            </a>
          ))}
        </nav>
      </header>
      {children}
      <footer className={styles.footer}>
        <span>{t('site.address')}</span>
        <span>{t('site.phone', { phone: SITE.phone })}</span>
        <span>{t('site.privacy')}</span>
      </footer>
    </div>
  );
}
