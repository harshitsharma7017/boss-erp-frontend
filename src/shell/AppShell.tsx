import { useState, type CSSProperties } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Dumbbell, LogOut, Menu, UserRound } from 'lucide-react';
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

/**
 * One shell for every role: dark sidebar from 1024 px. Below that, a slim app bar with a Menu button
 * (side drawer with every item) and a bottom tab bar of exactly five destinations.
 */
export function AppShell() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const unread = useUnreadCount();
  const pending = usePendingCount(user?.role === 'owner');
  const invites = useInviteCount(user?.role === 'member');
  const staff = user?.role === 'owner' || user?.role === 'admin';
  const reports = useOpenReportCount(staff).data ?? 0;
  const { pathname } = useLocation();
  useUploadQueueBoot(user?.role === 'member');
  if (!user) return null;

  const { sections, tabs } = navFor(user.role);
  const activeTab = tabs.findIndex((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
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

  /** Brand, every section, theme and the user: the desktop sidebar and the phone drawer share it. */
  const panel = (drawer: boolean) => {
    const close = drawer ? () => setMenuOpen(false) : undefined;
    return (
      <>
        <div className={styles.brand}>
          <span className={styles.logo}>
            <Dumbbell size={16} aria-hidden="true" />
          </span>
          <span>
            <span className={styles.brandName}>{t('app.name')}</span>
            <span className={styles.brandSub}>
              {user.role === 'member' ? t('nav.community') : t('app.tagline')}
            </span>
          </span>
        </div>
        <nav aria-label={drawer ? t('nav.menu') : t('nav.primary')} className={styles.nav}>
          {sections.map((section) => (
            <div key={section.labelKey} className={styles.section}>
              <p className={styles.sectionLabel}>{t(section.labelKey)}</p>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-label={label(item)}
                  onClick={close}
                  className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                >
                  <item.icon size={16} aria-hidden="true" />
                  <span className={styles.linkText}>{t(item.labelKey)}</span>
                  <Count n={countFor(item)} />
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
              onClick={close}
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
      </>
    );
  };

  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skip}>
        {t('nav.skipToContent')}
      </a>

      <div className={styles.appBar}>
        <button
          type="button"
          className={styles.menuButton}
          onClick={() => setMenuOpen(true)}
          aria-label={t('nav.menu')}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <span className={styles.logo}>
          <Dumbbell size={16} aria-hidden="true" />
        </span>
        <span className={styles.appName}>{t('app.name')}</span>
      </div>

      <aside className={styles.sidebar}>{panel(false)}</aside>

      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>

      <nav aria-label={t('nav.tabBar')} className={styles.bottom}>
        {/* Slides (translateX) to the active tab; hidden on pages that are not a tab (Profile). */}
        <span
          className={styles.indicator}
          aria-hidden="true"
          data-hidden={activeTab < 0 || tabs[activeTab]?.raised || undefined}
          style={{ '--i': Math.max(activeTab, 0), '--n': tabs.length } as CSSProperties}
        >
          <span className={styles.pill} />
        </span>
        {tabs.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-label={label(item)}
            className={({ isActive }) =>
              `${styles.tab} ${item.raised ? styles.tabRaised : ''} ${isActive ? styles.tabActive : ''}`
            }
          >
            <span className={styles.tabIcon}>
              {item.raised ? (
                <item.icon size={26} aria-hidden="true" />
              ) : (
                <img
                  className={styles.tabImg}
                  src={`/icons/nav/${item.tabIcon}.png`}
                  alt=""
                  fetchPriority="low"
                  decoding="async"
                  width={24}
                  height={24}
                />
              )}
              <Count n={countFor(item)} />
            </span>
            <span>{t(item.shortKey)}</span>
          </NavLink>
        ))}
      </nav>

      <Sheet side open={menuOpen} onClose={() => setMenuOpen(false)} title={t('nav.menu')}>
        <div className={styles.drawer}>{panel(true)}</div>
      </Sheet>
    </div>
  );
}
