import { Suspense } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { LogOut } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { Button, Card } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { initials } from '../../lib/initials';
import { formatDate } from '../../lib/dates';
import { useMyCheckIns } from '../member/checkin/checkInQueries';
import { useMyMembership } from '../member/membership/membershipQueries';
import { AvatarMenu } from './AvatarMenu';
import { Badges } from './Badges';
import { CheckInHeatmap } from './CheckInHeatmap';
import { heatmapVisits } from './heatmap';
import { DetailsCard } from './DetailsCard';
import { StatsRow } from './StatsRow';
import { PasswordCard, RankingSwitch } from './shared';
import { previewLazy } from '../../preview/previewLazy';
import styles from './MemberProfile.module.css';

// The level card linking to the Levels page (task 12): its own chunk, loaded with its strings.
const XpLinkCard = previewLazy(() => import('../member/levels/XpLinkCard'));
// Weight and body-fat sparklines linking to Progress (mood board "Progress" row).
const ProgressSnapshot = previewLazy(() => import('../member/progress/ProgressSnapshot'));

/**
 * Member profile (mood board layout): centred avatar, name and membership, a stats row, XP, badges,
 * progress, check-in heatmap, details, password, then preferences and log out.
 */
export function MemberProfile() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const checkIns = useMyCheckIns();
  const mine = useMyMembership();
  const { current, upcoming } = mine.data ?? {};
  // Real membership line: the current plan, or when the next one starts, or that there is none.
  const line = !mine.data
    ? null
    : current
      ? t('profile.membershipLine', { mode: current.plan.modeName, plan: current.plan.name })
      : upcoming
        ? t('profile.membershipUpcoming', {
            plan: upcoming.plan.name,
            date: formatDate(upcoming.startDate, i18n.language),
          })
        : t('profile.membershipNone');
  if (!user) return null;
  return (
    <Page title={t('nav.profile')}>
      <div className={styles.stack}>
        <header className={styles.hero}>
          <AvatarMenu className={styles.avatar}>
            {user.avatarUrl ? (
              <img className={styles.avatarImg} src={user.avatarUrl} alt="" />
            ) : (
              <span aria-hidden="true">{initials(user.firstName)}</span>
            )}
          </AvatarMenu>
          <p className={styles.name}>{user.firstName}</p>
          <p className={styles.membership}>
            {line === null ? (
              <span aria-hidden="true">&nbsp;</span>
            ) : (
              <Link className={styles.membershipLink} to="/member/membership">
                {line}
              </Link>
            )}
          </p>
        </header>

        {checkIns.data && (
          <StatsRow
            streak={checkIns.data.streak}
            visits={heatmapVisits(checkIns.data.today, checkIns.data.dates)}
          />
        )}

        {
          <Suspense fallback={null}>
            <XpLinkCard />
          </Suspense>
        }
        <Badges />
        <Suspense fallback={null}>
          <ProgressSnapshot />
        </Suspense>
        {checkIns.data ? (
          <CheckInHeatmap today={checkIns.data.today} dates={checkIns.data.dates} />
        ) : (
          checkIns.isError && (
            <Card pad>
              <p role="alert">{t('profile.checkins.loadError')}</p>
            </Card>
          )
        )}
        <DetailsCard />
        <PasswordCard collapsible />

        <Card pad as="section" aria-labelledby="prefs-title">
          <div className={styles.prefs}>
            <h2 id="prefs-title" className={styles.h2}>
              {t('profile.prefs.title')}
            </h2>
            <h3 className={styles.h3}>{t('profile.ranking.title')}</h3>
            <RankingSwitch />
            <ThemeToggle withLabel />
          </div>
        </Card>

        <Button icon={LogOut} className={styles.logout} onClick={() => void logout()}>
          {t('profile.logOut')}
        </Button>
      </div>
    </Page>
  );
}
