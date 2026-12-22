import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Card } from '../../components/ui/ui';
import { BADGE_META, badgeName } from '../../lib/badges';
import { useBadges } from '../member/progress/progressQueries';
import styles from './MemberProfile.module.css';

/** Pointy-top hexagon in a 52 x 60 box. */
const HEX = '26,2 49,15 49,45 26,58 3,45 3,15';

/** The member's ten badges from GET /members/me/badges. Nothing is shown until they load (or if they fail). */
export function Badges() {
  const { t } = useTranslation();
  const data = useBadges().data;
  if (!data) return null;
  const items = data.badges.map((b) => ({ ...b, ...BADGE_META[b.id] }));
  const { earned } = data;
  return (
    <Card pad as="section" aria-labelledby="badges-title">
      <div className={styles.cardHead}>
        <h2 id="badges-title" className={styles.h2}>
          {t('profile.badges.title')}
        </h2>
        <span className={styles.headEnd}>
          <span className={styles.meta}>
            {t('profile.badges.count', { earned, total: data.total })}
          </span>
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
