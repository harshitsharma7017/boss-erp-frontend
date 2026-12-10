import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { LogOut, Zap } from 'lucide-react';
import type { Role } from '@contract';
import { Avatar } from '../components/ui/Avatar';
import { CountBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { useAuth } from '../lib/auth';
import { useUnreadCount } from '../lib/notifications';
import { usePendingRequests } from '../admin/requests/requestsQueries';
import { NAV } from './nav';
import styles from './AppShell.module.css';

/** Brand, role-filtered navigation and the signed-in user. No role switcher (decision 3). */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const role: Role = user?.role ?? 'member';
  // Only the roles that have these endpoints ask for them.
  const unread = useUnreadCount(role === 'trainer' || role === 'member');
  const pending = usePendingRequests(role === 'owner').data?.requests.length ?? 0;
  const counts = { unreadNotifications: unread, pendingRequests: pending };

  return (
    <div className={styles.sidebarInner}>
      <div className={styles.sidebarTop}>
        <div className={styles.brand}>
          <span className={styles.logo}>
            <Zap size={16} aria-hidden="true" />
          </span>
          <span className={styles.brandName}>{t('app.name')}</span>
        </div>
        <nav aria-label={t('shell.primaryNav')} className={styles.nav}>
          {NAV[role].map((item) => {
            const count = item.badge ? counts[item.badge] : 0;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                aria-label={
                  count > 0
                    ? t('notifications.tabUnread', { label: t(item.labelKey), count })
                    : undefined
                }
              >
                <item.icon size={16} aria-hidden="true" />
                <span className={styles.linkLabel}>{t(item.labelKey)}</span>
                <span aria-hidden="true">
                  <CountBadge
                    count={count}
                    tone={item.badge === 'unreadNotifications' ? 'neutral' : 'primary'}
                  />
                </span>
              </NavLink>
            );
          })}
        </nav>
      </div>
      <div className={styles.footer}>
        <div className={styles.user}>
          <Avatar name={user?.firstName ?? '?'} size={36} />
          <div className={styles.userText}>
            <span className={styles.userName}>{user?.firstName}</span>
            <span className={styles.userRole}>{t(`users.roles.${role}`)}</span>
          </div>
        </div>
        <Button variant="ghost" size="sm" icon={LogOut} onClick={() => void logout()}>
          {t('common.signOut')}
        </Button>
      </div>
    </div>
  );
}
