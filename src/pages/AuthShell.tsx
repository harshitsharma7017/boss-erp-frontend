import type { ReactNode } from 'react';
import { Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import styles from './Login.module.css';

/** Centred card used by the sign-in and change-password screens. */
export function AuthShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <main className={styles.page}>
      <div className={styles.brand}>
        <span className={styles.logo}>
          <Zap size={18} aria-hidden="true" />
        </span>
        <span className={styles.brandName}>{t('app.name')}</span>
      </div>
      <div className={styles.card}>{children}</div>
    </main>
  );
}
