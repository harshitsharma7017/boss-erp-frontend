import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Flame, Info, ScanLine, Trophy } from 'lucide-react';
import type { MyRank, Streak } from '@contract';
import { Sheet } from '../../../components/Sheet';
import { Badge, Button, Card, LinkButton } from '../../../components/ui/ui';
import styles from './Home.module.css';

/** The member's own streak and rank, exactly as the API returns them. */
export function StreakRankCard({ streak, rank }: { streak: Streak; rank: MyRank }) {
  const { t } = useTranslation();
  const [howOpen, setHowOpen] = useState(false);
  const checkInLink = (
    <LinkButton to="/member/check-in" variant="primary" size="sm" icon={ScanLine}>
      {t('home.tiles.checkIn')}
    </LinkButton>
  );

  return (
    <Card className={styles.progress} role="group" aria-label={t('home.progress')}>
      <div className={styles.half}>
        <p className={styles.label}>
          <Flame size={16} aria-hidden="true" className={styles.gold} />
          {t('streak.title')}
        </p>
        <p className={styles.big}>{t('streak.days', { count: streak.current })}</p>
        <p className={styles.sub}>{t('streak.best', { count: streak.best })}</p>
        {streak.state === 'none' && (
          <>
            <p className={styles.note}>{t('streak.none')}</p>
            {checkInLink}
          </>
        )}
        {streak.state === 'active' && streak.checkedInToday && (
          <Badge tone="success">
            <CircleCheck size={12} aria-hidden="true" />
            {t('streak.checkedInToday')}
          </Badge>
        )}
        {streak.state === 'active' && !streak.checkedInToday && (
          <p className={styles.note}>{t('streak.restLeft', { count: streak.restDaysLeft ?? 0 })}</p>
        )}
        {streak.state === 'at_risk' && (
          <>
            <p className={styles.warning}>{t('streak.atRisk')}</p>
            {checkInLink}
          </>
        )}
        {streak.state === 'ended' && (
          <>
            <p className={styles.note}>{t('streak.ended')}</p>
            {checkInLink}
          </>
        )}
      </div>

      <div className={styles.half}>
        <p className={styles.label}>
          <Trophy size={16} aria-hidden="true" className={styles.gold} />
          {t('rank.title')}
        </p>
        {rank.status === 'ranked' && (
          <>
            <p className={styles.big}>{t('rank.ranked', { rank: rank.rank })}</p>
            <p className={styles.sub}>{t('rank.window', { count: rank.rankedCount ?? 0 })}</p>
          </>
        )}
        {rank.status === 'unranked' && <p className={styles.note}>{t('rank.unranked')}</p>}
        {rank.status === 'opted_out' && (
          <>
            <p className={styles.note}>{t('rank.optedOut')}</p>
            <LinkButton to="/member/profile" size="sm">
              {t('rank.manage')}
            </LinkButton>
          </>
        )}
      </div>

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
    </Card>
  );
}
