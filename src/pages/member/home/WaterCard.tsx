import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Droplets } from 'lucide-react';
import { todayIst } from '../../../lib/dates';
import { previewEnabled } from '../../../preview/flag';
import type { DemoHome } from './demoData';
import { loadWater, toggleWater } from './waterLocal';
import styles from './Home.module.css';

/** A water drop: pointed top, round belly. Filled solid when logged, outline only when empty. */
const DROP = 'M12 2.5C12 2.5 5.5 9.4 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 9.4 12 2.5 12 2.5Z';

/** Water tracker: tappable water drops (250 ml each) persisting per Asia/Kolkata day. */
export function WaterCard({ water }: { water: DemoHome['water'] }) {
  const { t, i18n } = useTranslation();
  const glasses = Math.round(water.targetMl / water.glassMl);
  const [day] = useState(() => todayIst());
  const [filled, setFilled] = useState(() => loadWater(day, glasses));
  const nf = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });
  const filledCount = filled.filter(Boolean).length;
  const litres = (filledCount * water.glassMl) / 1000;
  const targetLitres = water.targetMl / 1000;
  const remainingLitres = Math.max(0, targetLitres - litres);
  const ratio = glasses > 0 ? Math.min(1, filledCount / glasses) : 0;

  const toggle = (i: number) => setFilled(toggleWater(day, filled, i));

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

      <p className={styles.hint}>{t('home.water.hint', { ml: water.glassMl })}</p>
      {previewEnabled() && (
        <Link to="/member/water" className={styles.waterLink}>
          {t('preview.link.waterLog')}
        </Link>
      )}
    </section>
  );
}
