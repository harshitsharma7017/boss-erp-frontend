import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../../components/ui/ui';
import { useAuth } from '../../../lib/auth';
import { CommunityPreviewCard } from './CommunityPreviewCard';
import { HomeHeader } from './HomeHeader';
import { NutritionCard } from './NutritionCard';
import { QuickActions } from './QuickActions';
import { StreakCard } from './StreakCard';
import { UpcomingEventsCard } from './UpcomingEventsCard';
import { WaterCard } from './WaterCard';
import { DEMO_HOME } from './demoData';
import { useDashboard } from './homeQueries';
import { prefetchFeedWhenIdle } from './prefetchFeed';
import styles from './Home.module.css';

/**
 * Member Home: the landing page for every member, including those Community is closed to.
 * Streak, rank, events and the Community preview come from GET /members/me/dashboard; nothing is made
 * up while it loads. Nutrition is the member's saved meals (Diet). Only the water target is demo data (demoData.ts).
 */
export function HomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const dash = useDashboard();
  useEffect(prefetchFeedWhenIdle, []);
  if (!user) return null;
  const d = dash.data;

  return (
    <>
      <HomeHeader name={user.firstName} />
      <div className={styles.page}>
        <div className={styles.stack}>
          <NutritionCard summary={d?.nutrition} error={dash.isError} />
          <div className={styles.pair}>
            <WaterCard water={DEMO_HOME.water} />
            {d ? (
              <StreakCard streak={d.streak} rank={d.rank} />
            ) : dash.isError ? (
              <Card pad role="alert">
                <p className={styles.note}>{t('home.loadError')}</p>
                <Button size="sm" onClick={() => void dash.refetch()}>
                  {t('common.retry')}
                </Button>
              </Card>
            ) : (
              <div className={`${styles.skeleton} ${styles.skeletonStreak}`} aria-hidden="true" />
            )}
          </div>
          <QuickActions
            checkedInToday={d?.streak.checkedInToday ?? false}
            canPost={d?.community.eligible ?? false}
          />
          <div className={styles.lowerGrid}>
            {d ? (
              <UpcomingEventsCard events={d.events} today={d.today} />
            ) : (
              !dash.isError && (
                <div className={`${styles.skeleton} ${styles.skeletonEvents}`} aria-hidden="true" />
              )
            )}
            {d && <CommunityPreviewCard community={d.community} />}
          </div>
        </div>
      </div>
    </>
  );
}
