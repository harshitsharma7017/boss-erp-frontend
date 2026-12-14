import { useTranslation } from 'react-i18next';
import {
  CalendarCheck,
  Check,
  Droplets,
  Drumstick,
  Flame,
  Flower2,
  Sunrise,
  type LucideIcon,
} from 'lucide-react';
import { Card } from '../../components/ui/ui';
import { BADGES, STREAK_BADGE_DAYS, type BadgeId } from './profileDemo';
import styles from './MemberProfile.module.css';

const ICONS: Record<BadgeId, LucideIcon> = {
  streak21: Flame,
  protein: Drumstick,
  early: Sunrise,
  hydration: Droplets,
  hundred: CalendarCheck,
  pilates: Flower2,
};

/** Pointy-top hexagon in a 52 x 60 box. */
const HEX = '26,2 49,15 49,45 26,58 3,45 3,15';

/**
 * Six badges, mostly dummy. The 21-day streak badge is real: earned once the member's best streak
 * (GET /check-ins/me, streak.best) reaches 21. `bestStreak` is undefined while that is loading.
 */
export function Badges({ bestStreak }: { bestStreak: number | undefined }) {
  const { t } = useTranslation();
  const items = BADGES.map((b) => ({
    ...b,
    earned: b.id === 'streak21' ? (bestStreak ?? 0) >= STREAK_BADGE_DAYS : b.demoEarned,
  }));
  const earned = items.filter((b) => b.earned).length;
  return (
    <Card pad as="section" aria-labelledby="badges-title">
      <div className={styles.cardHead}>
        <h2 id="badges-title" className={styles.h2}>
          {t('profile.badges.title')}
        </h2>
        <span className={styles.meta}>
          {t('profile.badges.count', { earned, total: items.length })}
        </span>
      </div>
      <ul className={styles.badges}>
        {items.map((b) => {
          const Icon = ICONS[b.id];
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
                {t(`profile.badges.names.${b.id}`)}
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
