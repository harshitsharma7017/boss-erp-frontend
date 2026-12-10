import { NavLink, Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import styles from './TabLayout.module.css';

export interface Tab {
  to: string;
  labelKey: string;
}

export function TabLayout({ tabs, bellTo }: { tabs: Tab[]; bellTo?: string }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>{t('app.name')}</span>
        {bellTo && (
          <NavLink to={bellTo} className={styles.bell} aria-label={t('nav.notifications')}>
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
              <path d="M10 21a2 2 0 0 0 4 0" />
            </svg>
          </NavLink>
        )}
        <button type="button" className={styles.signOut} onClick={() => void logout()}>
          {t('common.signOut')}
        </button>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
      <nav className={styles.tabs} aria-label="Primary">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) => `${styles.tab} ${isActive ? styles.active : ''}`}
          >
            {t(tab.labelKey)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
