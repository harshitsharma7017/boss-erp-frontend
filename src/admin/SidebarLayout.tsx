import { NavLink, Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { Role } from '@contract';
import { useAuth } from '../lib/auth';
import styles from './SidebarLayout.module.css';

interface NavItem {
  to: string;
  labelKey: string;
  roles: Role[];
}

// Decision 5: owner-only for shift settings, roster edits and request decisions.
// Admin gets moderation, Users and read-only roster and attendance.
const ADMIN_NAV: NavItem[] = [
  { to: 'roster', labelKey: 'nav.roster', roles: ['owner', 'admin'] },
  { to: 'requests', labelKey: 'nav.requests', roles: ['owner'] },
  { to: 'attendance', labelKey: 'nav.attendance', roles: ['owner', 'admin'] },
  { to: 'shift-settings', labelKey: 'nav.shiftSettings', roles: ['owner'] },
  { to: 'moderation', labelKey: 'nav.moderation', roles: ['owner', 'admin'] },
  { to: 'users', labelKey: 'nav.users', roles: ['owner', 'admin'] },
];

export function SidebarLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>{t('app.name')}</div>
        <nav aria-label="Primary" className={styles.nav}>
          {ADMIN_NAV.filter((item) => user && item.roles.includes(user.role)).map((item) => (
            <NavLink
              key={item.to}
              to={`/admin/${item.to}`}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
            >
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>
        <button type="button" className={styles.signOut} onClick={() => void logout()}>
          {t('common.signOut')}
        </button>
      </aside>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
