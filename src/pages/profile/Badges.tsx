import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Card } from '../../components/ui/ui';
import { BADGE_META, badgeName } from '../../preview/data/badges';
import { previewEnabled } from '../../preview/flag';
import { BADGE_IDS } from '../../preview/types/progress';
import { SampleTag } from '../../preview/ui/SampleTag';
import { STREAK_BADGE_DAYS } from './profileDemo';
import styles from './MemberProfile.module.css';

/** Pointy-top hexagon in a 52 x 60 box. */
const HEX = '26,2 49,15 49,45 26,58 3,45 3,15';

/**
 * The ten planned badges (sample data, marked as such). The 21-day streak badge is real: earned once the
 * member's best streak (GET /check-ins/me, streak.best) reaches 21. `bestStreak` is undefined while loading.
 * With the preview flag off the card is not shown.
 */
export function Badges({ bestStreak }: { bestStreak: number | undefined }) {
  const { t } = useTranslation();
  if (!previewEnabled()) return null;
  const items = BADGE_IDS.map((id) => ({
    id,
    ...BADGE_META[id],
    earned: id === 'streak21' ? (bestStreak ?? 0) >= STREAK_BADGE_DAYS : BADGE_META[id].earned,
  }));
  const earned = items.filter((b) => b.earned).length;
  return (
    <Card pad as="section" aria-labelledby="badges-title">
      <div className={styles.cardHead}>
        <h2 id="badges-title" className={styles.h2}>
          {t('profile.badges.title')}
        </h2>
        <span className={styles.headEnd}>
          <span className={styles.meta}>
            {t('profile.badges.count', { earned, total: items.length })}
          </span>
          <SampleTag />
        </span>
      </div>
      <ul className={styles.badges}>
        {items.map((b) => {
          const Icon = b.icon;
          return (
            <li key={b.id} className={styles.badge}>
              <span className={`${styles.hexWrap} ${b.earned ? '' : styles.locked}`}>
                <svg
                  viewBox="0 0 52 60"
                  className={styles.hex}
                  aria-hidden="true"
                  focusable="false"
                >
                  <polygon
                    points={HEX}
                    className={`${styles.hexShape} ${styles[`tone-${b.tone}`]}`}
                  />
                </svg>
                <Icon size={20} className={styles.hexIcon} aria-hidden="true" />
                {b.earned && (
                  <span className={styles.check} aria-hidden="true">
                    <Check size={10} strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className={styles.badgeName}>
                {badgeName(t, b.id)}
                <span className="sr-only">
                  {' '}
                  {b.earned ? t('profile.badges.earned') : t('profile.badges.lockedText')}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
