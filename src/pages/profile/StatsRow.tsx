import { useTranslation } from 'react-i18next';
import type { Streak } from '@contract';
import styles from './MemberProfile.module.css';

/** Three figures under the profile header: visits in the heatmap window, current and best streak. */
export function StatsRow({ streak, visits }: { streak: Streak; visits: number }) {
  const { t, i18n } = useTranslation();
  const nf = new Intl.NumberFormat(i18n.language);
  const items = [
    { id: 'visits', label: t('profile.stats.visits'), value: nf.format(visits) },
    {
      id: 'streak',
      label: t('profile.stats.streak'),
      value: t('profile.stats.days', { count: streak.current, n: nf.format(streak.current) }),
    },
    {
      id: 'best',
      label: t('profile.stats.best'),
      value: t('profile.stats.days', { count: streak.best, n: nf.format(streak.best) }),
    },
  ];
  return (
    <section className={styles.stats} aria-label={t('profile.stats.label')}>
      <dl className={styles.statsList}>
        {items.map((s) => (
          <div key={s.id} className={styles.stat}>
            <dt className={styles.statLabel}>{s.label}</dt>
            <dd className={styles.statValue}>{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
