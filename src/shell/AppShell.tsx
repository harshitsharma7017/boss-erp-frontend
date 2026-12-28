import { useCallback, useState, type CSSProperties } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { LogOut, Menu, UserRound } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { profilePathFor } from '../lib/home';
import { useUnreadCount } from '../lib/notifications';
import { usePendingCount } from '../lib/pendingCount';
import { useDueInquiryCount } from '../admin/inquiries/inquiriesQueries';
import { useRenewalCount } from '../admin/finance/renewalCount';
import { useOpenReportCount } from '../admin/moderation/moderationQueries';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useUploadQueueBoot } from '../lib/uploads/useUploads';
import { useInviteCount } from '../pages/member/buddy/buddyQueries';
import { Loading } from '../components/Loading';
import { Sheet } from '../components/Sheet';
import { Avatar } from '../components/ui/ui';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { navFor, type NavItem } from './nav';
import { AllGymsNote, GymSwitcher } from './GymSwitcher';
import { useGymSettled } from './useGymSettled';
import styles from './AppShell.module.css';

/**
 * Outlet context: where a page's controls (its actions and, on sub-pages, Back) go. `Page` portals
 * them into the phone app bar's right-hand slot, or from 1024 px into the slim toolbar above the content.
 */
export interface ShellContext {
  appBarSlot: HTMLElement | null;
  toolbarSlot: HTMLElement | null;
  /** A page with actions or Back calls this (in a layout effect) and calls the result on unmount. */
  claimAppBar: () => () => void;
}

const BADGE_LABEL = {
  pending: 'nav.withPending',
  unread: 'nav.withUnread',
  invites: 'nav.withInvites',
  reports: 'nav.withReports',
  followUps: 'nav.withFollowUps',
  renewals: 'nav.withRenewals',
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
  const [appBarSlot, setAppBarSlot] = useState<HTMLElement | null>(null);
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null);
  const unread = useUnreadCount();
  // An owner with several gyms waits for the switcher's choice before anything gym-scoped loads.
  const settled = useGymSettled(user?.role === 'owner');
  const pending = usePendingCount(user?.role === 'owner' && settled);
  const invites = useInviteCount(user?.role === 'member');
  const staff = (user?.role === 'owner' || user?.role === 'admin') && settled;
  const reports = useOpenReportCount(staff).data ?? 0;
  const followUps = useDueInquiryCount(staff).data ?? 0;
  const renewals = useRenewalCount(staff).data ?? 0;
  const { pathname } = useLocation();
  const desktop = useMediaQuery('(min-width: 1024px)');
  // Pages that fill the app bar's right side (actions, Back); with none the avatar goes there.
  const [claims, setClaims] = useState(0);
  const claimAppBar = useCallback(() => {
    setClaims((n) => n + 1);
    return () => setClaims((n) => n - 1);
  }, []);
  useUploadQueueBoot(user?.role === 'member');
  if (!user) return null;

  const { sections, tabs } = navFor(user.role);
  const activeTab = tabs.findIndex((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
  const badges = {
    pending,
    unread,
    invites,
    reports: staff ? reports : 0,
    followUps: staff ? followUps : 0,
    renewals: staff ? renewals : 0,
  };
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
            <img src="/Boss-icon.png" alt="" width="16" height="16" />
          </span>
          <span>
            <span className={styles.brandName}>{t('app.name')}</span>
            <span className={styles.brandSub}>
              {user.gym?.name ?? (user.role === 'member' ? t('nav.community') : t('app.tagline'))}
            </span>
          </span>
        </div>
        {user.role === 'owner' && <GymSwitcher />}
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
              <Avatar name={user.firstName} src={user.avatarUrl} large />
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
          <Menu size={20} aria-hidden="true" />
        </button>
        <div className={styles.appBrand}>
          <span className={styles.appLogo}>
            <img src="/Boss-icon.png" alt="" width="14" height="14" />
          </span>
          <span className={styles.appName}>{t('app.name')}</span>
        </div>
        <div ref={setAppBarSlot} className={styles.appBarSlot} />
        {!desktop && claims === 0 && pathname !== profile.to && (
          <Link to={profile.to} className={styles.profile} aria-label={t('nav.yourProfile')}>
            <Avatar name={user.firstName} src={user.avatarUrl} />
          </Link>
        )}
      </div>

      <aside className={styles.sidebar}>{panel(false)}</aside>

      <main id="main" className={styles.main} tabIndex={-1}>
        <div ref={setToolbarSlot} className={styles.toolbar} />
        {user.role === 'owner' && <AllGymsNote />}
        {settled ? (
          <Outlet context={{ appBarSlot, toolbarSlot, claimAppBar } satisfies ShellContext} />
        ) : (
          <Loading />
        )}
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
                <item.icon size={20} aria-hidden="true" />
              ) : (
                <img
                  className={styles.tabImg}
                  src={`/icons/nav/${item.tabIcon}.png`}
                  alt=""
                  fetchPriority="low"
                  decoding="async"
                  width={20}
                  height={20}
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
