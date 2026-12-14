import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, House } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Button, Card, LinkButton } from '../../../components/ui/ui';
import { useAuth } from '../../../lib/auth';
import { useUnreadCount } from '../../../lib/notifications';
import { CommunityPreviewCard } from './CommunityPreviewCard';
import { QuickActions } from './QuickActions';
import { StreakRankCard } from './StreakRankCard';
import { UpcomingEventsCard } from './UpcomingEventsCard';
import { greetingKey } from './greeting';
import { useDashboard } from './homeQueries';
import { prefetchFeedWhenIdle } from './prefetchFeed';
import styles from './Home.module.css';

/**
 * Member Home: the landing page for every member, including those Community is closed to.
 * Every number comes from GET /members/me/dashboard; nothing is made up while it loads.
 */
export function HomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const unread = useUnreadCount();
  const dash = useDashboard();
  useEffect(prefetchFeedWhenIdle, []);
  if (!user) return null;
  const d = dash.data;

  return (
    <Page
      icon={House}
      title={t(`home.greeting.${greetingKey(new Date().getHours())}`, { name: user.firstName })}
      actions={
        <LinkButton
          to="/member/notifications"
          icon={Bell}
          compact
          aria-label={unread ? t('home.bellUnread', { count: unread }) : t('home.bell')}
        >
          {unread ? `${t('home.bell')} (${unread > 99 ? '99+' : unread})` : t('home.bell')}
        </LinkButton>
      }
    >
      <div className={styles.stack}>
        {d ? (
          <StreakRankCard streak={d.streak} rank={d.rank} />
        ) : dash.isError ? (
          <Card pad role="alert">
            <p className={styles.note}>{t('home.loadError')}</p>
            <Button size="sm" onClick={() => void dash.refetch()}>
              {t('common.retry')}
            </Button>
          </Card>
        ) : (
          <div className={`${styles.skeleton} ${styles.skeletonProgress}`} aria-hidden="true" />
        )}
        <QuickActions
          checkedInToday={d?.streak.checkedInToday ?? false}
          canPost={d?.community.eligible ?? false}
        />
        {d ? (
          <UpcomingEventsCard events={d.events} today={d.today} />
        ) : (
          !dash.isError && (
            <div className={`${styles.skeleton} ${styles.skeletonEvents}`} aria-hidden="true" />
          )
        )}
        {d && <CommunityPreviewCard community={d.community} />}
      </div>
    </Page>
  );
}
