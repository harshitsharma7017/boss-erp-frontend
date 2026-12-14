import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Award, CircleCheck, Flame, Info, QrCode } from 'lucide-react';
import type { MyRank, Streak } from '@contract';
import { Sheet } from '../../../components/Sheet';
import { Badge, Button, LinkButton } from '../../../components/ui/ui';
import styles from './Home.module.css';

/** The member's own streak and rank, exactly as the API returns them. */
export function StreakCard({ streak, rank }: { streak: Streak; rank: MyRank }) {
  const { t } = useTranslation();
  const [howOpen, setHowOpen] = useState(false);

  return (
    <section className={styles.streak} aria-label={t('home.progress')}>
      <div className={styles.streakHead}>
        <p className={styles.cardTitle}>
          <Flame size={15} aria-hidden="true" className={styles.gold} />
          {t('streak.title')}
        </p>
        <span className={styles.streakBest}>
          <Award size={13} aria-hidden="true" className={styles.gold} />
          {t('streak.best', { count: streak.best })}
        </span>
      </div>

      <div className={styles.streakHero}>
        <p className={`${styles.streakDays} ${styles.figure}`}>
          {t('streak.days', { count: streak.current })}
        </p>
        {streak.state === 'active' && streak.checkedInToday && (
          <Badge tone="success">
            <CircleCheck size={12} aria-hidden="true" />
            {t('streak.checkedInToday')}
          </Badge>
        )}
      </div>

      <div className={styles.streakBody}>
        {streak.state === 'none' && <p className={styles.streakEmpty}>{t('streak.none')}</p>}
        {streak.state === 'active' && !streak.checkedInToday && (
          <p className={styles.note}>{t('streak.restLeft', { count: streak.restDaysLeft ?? 0 })}</p>
        )}
        {streak.state === 'at_risk' && <p className={styles.warning}>{t('streak.atRisk')}</p>}
        {streak.state === 'ended' && <p className={styles.note}>{t('streak.ended')}</p>}

        <p className={styles.streakRank}>
          {rank.status === 'ranked' && t('rank.ranked', { rank: rank.rank })}
          {rank.status === 'unranked' && t('rank.unranked')}
          {rank.status === 'opted_out' && (
            <>
              {t('rank.optedOut')}{' '}
              <Link to="/member/profile" className={styles.inline}>
                {t('rank.manage')}
              </Link>
            </>
          )}
        </p>
      </div>

      <div className={styles.streakActions}>
        <LinkButton
          to="/member/check-in"
          variant="primary"
          size="sm"
          icon={QrCode}
          className={styles.cta}
        >
          {streak.checkedInToday ? t('home.tiles.checkedIn') : t('home.tiles.checkIn')}
        </LinkButton>
        <Button
          variant="ghost"
          size="sm"
          icon={Info}
          className={styles.how}
          onClick={() => setHowOpen(true)}
        >
          {t('streak.how.open')}
        </Button>
      </div>

      <Sheet open={howOpen} onClose={() => setHowOpen(false)} title={t('streak.how.title')}>
        <p>{t('streak.how.body')}</p>
        <Button onClick={() => setHowOpen(false)}>{t('streak.how.close')}</Button>
      </Sheet>
    </section>
  );
}
