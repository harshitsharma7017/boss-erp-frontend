import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Droplets } from 'lucide-react';
import { useWaterToday } from '../water/waterQueries';
import styles from './Home.module.css';

/** A water drop: pointed top, round belly. Filled solid when logged, outline only when empty. */
const DROP = 'M12 2.5C12 2.5 5.5 9.4 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 9.4 12 2.5 12 2.5Z';

/** Water tracker: tappable drops (one per 250 ml) against the member's goal, saved on the server per IST day. */
export function WaterCard() {
  const { t, i18n } = useTranslation();
  const { today, error } = useWaterToday();
  if (!today) return null;
  const { filled, glasses } = today;
  const nf = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });
  const filledCount = today.count;
  const litres = today.ml / 1000;
  const targetLitres = today.goalMl / 1000;
  const remainingLitres = Math.max(0, targetLitres - litres);
  const ratio = today.goalMl > 0 ? Math.min(1, today.ml / today.goalMl) : 0;
  const toggle = today.tap;

  return (
    <section className={styles.water} aria-labelledby="water-title">
      <div className={styles.waterHead}>
        <h2 id="water-title" className={styles.cardTitle}>
          <Droplets size={15} aria-hidden="true" className={styles.waterIcon} />
          {t('home.water.title')}
        </h2>
        <span className={`${styles.waterCount} ${styles.figure}`}>
          {filledCount}/{glasses}
        </span>
      </div>

      <div className={styles.waterSummary}>
        <p className={`${styles.big} ${styles.figure}`} aria-live="polite" aria-atomic="true">
          {t('home.water.total', {
            value: nf.format(litres),
            target: nf.format(targetLitres),
          })}
        </p>
        <span className={remainingLitres === 0 ? styles.waterDone : styles.sub}>
          {remainingLitres === 0
            ? t('home.water.goalMet')
            : t('home.water.remaining', { value: nf.format(remainingLitres) })}
        </span>
      </div>

      <div className={styles.waterBar} aria-hidden="true">
        <span className={styles.waterBarFill} style={{ '--ratio': ratio } as CSSProperties} />
      </div>

      <div className={styles.drops} role="group" aria-label={t('home.water.title')}>
        {filled.map((on, i) => (
          <button
            key={i}
            type="button"
            className={styles.dropBtn}
            aria-pressed={on}
            aria-label={t('home.water.glass', { n: i + 1, total: glasses })}
            onClick={() => toggle(i)}
          >
            <svg className={styles.drop} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d={DROP} />
            </svg>
          </button>
        ))}
      </div>

      <p className={styles.hint}>{t('home.water.hint', { ml: today.dropMl })}</p>
      {error && <p role="alert">{t('home.water.saveError')}</p>}
      <Link to="/member/water" className={styles.waterLink}>
        {t('preview.link.waterLog')}
      </Link>
    </section>
  );
}
