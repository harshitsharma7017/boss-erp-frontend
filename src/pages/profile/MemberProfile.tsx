import { useTranslation } from 'react-i18next';
import { LogOut } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { Button, Card } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { initials } from '../../lib/initials';
import { useMyCheckIns } from '../member/checkin/checkInQueries';
import { AvatarMenu } from './AvatarMenu';
import { Badges } from './Badges';
import { CheckInHeatmap } from './CheckInHeatmap';
import { DetailsCard } from './DetailsCard';
import { PasswordCard, RankingSwitch } from './shared';
import { XpCard } from './XpCard';
import styles from './MemberProfile.module.css';

/** Member profile: header, XP, badges, check-in heatmap, details, password, then preferences and log out. */
export function MemberProfile() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const checkIns = useMyCheckIns();
  if (!user) return null;
  return (
    <Page title={t('nav.profile')}>
      <div className={styles.stack}>
        <header className={styles.header}>
          <div className={styles.headerText}>
            <p className={styles.membership}>{t('profile.membershipLine')}</p>
            <p className={styles.name}>{user.firstName}</p>
          </div>
          <AvatarMenu className={styles.avatar}>
            {user.avatarUrl ? (
              <img className={styles.avatarImg} src={user.avatarUrl} alt="" />
            ) : (
              <span aria-hidden="true">{initials(user.firstName)}</span>
            )}
          </AvatarMenu>
        </header>

        <XpCard />
        <Badges bestStreak={checkIns.data?.streak.best} />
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
