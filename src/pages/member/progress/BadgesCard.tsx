import { useTranslation } from 'react-i18next';
import { Check, Lock } from 'lucide-react';
import { Card } from '../../../components/ui/ui';
import { formatDate } from '../../../lib/dates';
import { BADGE_META, badgeName } from '../../../preview/data/badges';
import type { Progress } from '../../../preview/types/progress';
import styles from './Progress.module.css';

/** The ten badges: a tile, the name, the rule in plain words and whether it is earned (words and an icon). */
export function BadgesCard({ progress }: { progress: Progress }) {
  const { t, i18n } = useTranslation('preview');
  const { badges, earned, total } = progress.badges;
  return (
    <Card as="section" className={styles.section} aria-labelledby="badges-title">
      <div className={styles.head}>
        <h2 id="badges-title" className={styles.h2}>
          {t('progress.badges.title')}
        </h2>
        <span className={styles.sub}>{t('progress.badges.count', { earned, total })}</span>
      </div>
      <ul className={styles.badges}>
        {badges.map((b) => {
          const Icon = BADGE_META[b.id].icon;
          return (
            <li key={b.id} className={`${styles.badge} ${b.earned ? '' : styles.badgeLocked}`}>
              <span className={styles.tile} aria-hidden="true">
                <Icon size={20} />
              </span>
              <p className={styles.badgeName}>{badgeName(t, b.id)}</p>
              <p className={styles.meta}>{t(`progress.badges.rules.${b.id}`)}</p>
              <span className={styles.state}>
                {b.earned ? (
                  <Check size={12} aria-hidden="true" />
                ) : (
                  <Lock size={12} aria-hidden="true" />
                )}
                {b.earned && b.awardedAt
                  ? t('progress.badges.earnedOn', {
                      date: formatDate(b.awardedAt.slice(0, 10), i18n.language),
                    })
                  : t('progress.badges.locked')}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
