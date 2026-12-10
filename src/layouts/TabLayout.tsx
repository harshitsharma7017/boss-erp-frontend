import { NavLink, Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import styles from './TabLayout.module.css';

export interface Tab {
  to: string;
  labelKey: string;
}

/** `badges` maps a tab (or bell) path to an unread count; 0 shows nothing. */
function Count({ n }: { n: number }) {
  return (
    <span className={styles.badge} aria-hidden="true">
      {n > 99 ? '99+' : n}
    </span>
  );
}

export function TabLayout({
  tabs,
  bellTo,
  badges = {},
}: {
  tabs: Tab[];
  bellTo?: string;
  badges?: Record<string, number>;
}) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>{t('app.name')}</span>
        {bellTo && (
          <NavLink
            to={bellTo}
            className={styles.bell}
            aria-label={
              badges[bellTo]
                ? t('notifications.bellUnread', { count: badges[bellTo] })
                : t('nav.notifications')
            }
          >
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
            {badges[bellTo] ? <Count n={badges[bellTo]} /> : null}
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
            aria-label={
              badges[tab.to]
                ? t('notifications.tabUnread', { label: t(tab.labelKey), count: badges[tab.to] })
                : undefined
            }
          >
            {t(tab.labelKey)}
            {badges[tab.to] ? <Count n={badges[tab.to]!} /> : null}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
