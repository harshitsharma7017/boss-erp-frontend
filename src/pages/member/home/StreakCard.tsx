import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { CircleCheck, Flame, Info, QrCode } from 'lucide-react';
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
      <p className={styles.cardTitle}>
        <Flame size={16} aria-hidden="true" className={styles.gold} />
        {t('streak.title')}
      </p>
      <p className={`${styles.big} ${styles.figure}`}>
        {t('streak.days', { count: streak.current })}
      </p>
      <p className={styles.sub}>{t('streak.best', { count: streak.best })}</p>
      {streak.state === 'none' && <p className={styles.note}>{t('streak.none')}</p>}
      {streak.state === 'active' && streak.checkedInToday && (
        <Badge tone="success">
          <CircleCheck size={12} aria-hidden="true" />
          {t('streak.checkedInToday')}
        </Badge>
      )}
      {streak.state === 'active' && !streak.checkedInToday && (
        <p className={styles.note}>{t('streak.restLeft', { count: streak.restDaysLeft ?? 0 })}</p>
      )}
      {streak.state === 'at_risk' && <p className={styles.warning}>{t('streak.atRisk')}</p>}
      {streak.state === 'ended' && <p className={styles.note}>{t('streak.ended')}</p>}

      <p className={styles.sub}>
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
      <Sheet open={howOpen} onClose={() => setHowOpen(false)} title={t('streak.how.title')}>
        <p>{t('streak.how.body')}</p>
        <Button onClick={() => setHowOpen(false)}>{t('streak.how.close')}</Button>
      </Sheet>
    </section>
  );
}
