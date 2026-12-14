import { useTranslation } from 'react-i18next';
import { DEMO_XP } from './profileDemo';
import styles from './MemberProfile.module.css';

/** Dummy level and XP (see profileDemo.ts). The earning line stays generic: it promises nothing the app lacks. */
export function XpCard() {
  const { t, i18n } = useTranslation();
  const { level, xp, nextLevelXp } = DEMO_XP;
  const fmt = (n: number) => new Intl.NumberFormat(i18n.language).format(n);
  const pct = Math.round((xp / nextLevelXp) * 100);
  return (
    <section className={styles.xp} aria-labelledby="xp-title">
      <h2 id="xp-title" className={styles.xpLevel}>
        {t('profile.xp.level', { level, title: t('profile.xp.rank') })}
      </h2>
      <p className={styles.xpTotal}>{t('profile.xp.total', { xp: fmt(xp) })}</p>
      <div
        className={styles.xpTrack}
        role="progressbar"
        aria-label={t('profile.xp.progress')}
        aria-valuemin={0}
        aria-valuemax={nextLevelXp}
        aria-valuenow={xp}
        aria-valuetext={t('profile.xp.toNext', { xp: fmt(nextLevelXp - xp), level: level + 1 })}
      >
        <span className={styles.xpFill} style={{ width: `${pct}%` }} />
      </div>
      <p className={styles.xpNext}>
        {t('profile.xp.toNext', { xp: fmt(nextLevelXp - xp), level: level + 1 })}
      </p>
      <p className={styles.xpHow}>{t('profile.xp.how')}</p>
    </section>
  );
}
