import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Dumbbell, Ellipsis, LogOut, UserRound } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { profilePathFor } from '../lib/home';
import { useUnreadCount } from '../lib/notifications';
import { usePendingCount } from '../lib/pendingCount';
import { useOpenReportCount } from '../admin/moderation/moderationQueries';
import { useUploadQueueBoot } from '../lib/uploads/useUploads';
import { useInviteCount } from '../pages/member/buddy/buddyQueries';
import { Sheet } from '../components/Sheet';
import { Avatar } from '../components/ui/ui';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { navFor, type NavItem } from './nav';
import styles from './AppShell.module.css';

const BADGE_LABEL = {
  pending: 'nav.withPending',
  unread: 'nav.withUnread',
  invites: 'nav.withInvites',
  reports: 'nav.withReports',
} as const;

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className={styles.count} aria-hidden="true">
      {n > 99 ? '99+' : n}
    </span>
  );
}

/** One shell for every role: dark sidebar from 1024 px, a bottom tab bar (max 5) below. */
export function AppShell() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const unread = useUnreadCount();
  const pending = usePendingCount(user?.role === 'owner');
  const invites = useInviteCount(user?.role === 'member');
  const staff = user?.role === 'owner' || user?.role === 'admin';
  const reports = useOpenReportCount(staff).data ?? 0;
  const location = useLocation();
  useUploadQueueBoot(user?.role === 'member');
  if (!user) return null;

  const { sections, tabs } = navFor(user.role);
  const badges = { pending, unread, invites, reports: staff ? reports : 0 };
  const countFor = (item: NavItem) => (item.badge ? badges[item.badge] : 0);
  const label = (item: NavItem) =>
    countFor(item)
      ? t(BADGE_LABEL[item.badge!], {
          label: t(item.labelKey),
          count: countFor(item),
        })
      : undefined;
  const profile: NavItem = {
    to: profilePathFor(user.role),
    labelKey: 'nav.profile',
    shortKey: 'nav.profile',
    icon: UserRound,
  };
  const moreItems = [...sections.flatMap((s) => s.items).filter((i) => !tabs.includes(i)), profile];
  const moreCount = moreItems.reduce((n, i) => n + countFor(i), 0);
  const moreActive = moreItems.some((i) => location.pathname.startsWith(i.to));

  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skip}>
        {t('nav.skipToContent')}
      </a>

      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.logo}>
            <Dumbbell size={16} aria-hidden="true" />
          </span>
          <span>
            <span className={styles.brandName}>{t('app.name')}</span>
            <span className={styles.brandSub}>{t('app.tagline')}</span>
          </span>
        </div>
        <nav aria-label={t('nav.primary')} className={styles.nav}>
          {sections.map((section) => (
            <div key={section.labelKey} className={styles.section}>
              <p className={styles.sectionLabel}>{t(section.labelKey)}</p>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-label={label(item)}
                  className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                >
                  {({ isActive }) => (
                    <>
                      <item.icon size={16} aria-hidden="true" />
                      <span className={styles.linkText}>{t(item.labelKey)}</span>
                      <Count n={countFor(item)} />
                      {isActive && <span className={styles.activeDot} aria-hidden="true" />}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className={styles.footer}>
          <ThemeToggle withLabel />
          <div className={styles.user}>
            <NavLink
              to={profile.to}
              className={styles.userLink}
              aria-label={t('nav.profileOf', { name: user.firstName })}
            >
              <Avatar name={user.firstName} large />
              <span className={styles.userText}>
                <span className={styles.userName}>{user.firstName}</span>
                <span className={styles.userRole}>{t(`users.roles.${user.role}`)}</span>
              </span>
            </NavLink>
            <button
              type="button"
              className={styles.signOut}
              onClick={() => void logout()}
              aria-label={t('common.signOut')}
            >
              <LogOut size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>

      <nav aria-label={t('nav.tabBar')} className={styles.bottom}>
        {tabs.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-label={label(item)}
            className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}
          >
            <span className={styles.tabIcon}>
              <item.icon size={18} aria-hidden="true" />
              <Count n={countFor(item)} />
            </span>
            <span>{t(item.shortKey)}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`${styles.tab} ${moreActive ? styles.tabActive : ''}`}
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-label={moreCount ? t('nav.moreWithCount', { count: moreCount }) : undefined}
        >
          <span className={styles.tabIcon}>
            <Ellipsis size={18} aria-hidden="true" />
            <Count n={moreCount} />
          </span>
          <span>{t('nav.more')}</span>
        </button>
      </nav>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={t('nav.more')}>
        <ul className={styles.moreList}>
          {moreItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                aria-label={label(item)}
                className={styles.moreLink}
                onClick={() => setMoreOpen(false)}
              >
                <item.icon size={16} aria-hidden="true" />
                <span className={styles.linkText}>{t(item.labelKey)}</span>
                <Count n={countFor(item)} />
              </NavLink>
            </li>
          ))}
          <li className={styles.themeRow}>
            <ThemeToggle withLabel />
          </li>
          <li>
            <button type="button" className={styles.moreLink} onClick={() => void logout()}>
              <LogOut size={16} aria-hidden="true" />
              <span className={styles.linkText}>
                {t('common.signOut')} ({user.firstName})
              </span>
            </button>
          </li>
        </ul>
      </Sheet>
    </div>
  );
}
