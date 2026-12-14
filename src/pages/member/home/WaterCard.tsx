import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Droplets } from 'lucide-react';
import { todayIst } from '../../../lib/dates';
import type { DemoHome } from './demoData';
import styles from './Home.module.css';

const PREFIX = 'boss-erp.water.';

/** A water drop: pointed top, round belly. Filled solid when logged, outline only when empty. */
const DROP = 'M12 2.5C12 2.5 5.5 9.4 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 9.4 12 2.5 12 2.5Z';

/** One key per Asia/Kolkata day, so a new day starts empty. */
const waterKey = (day: string) => `${PREFIX}${day}`;

function load(day: string, glasses: number): boolean[] {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIX) && k !== waterKey(day)) localStorage.removeItem(k);
    }
    const saved: unknown = JSON.parse(localStorage.getItem(waterKey(day)) ?? '[]');
    const on = new Set(Array.isArray(saved) ? saved : []);
    return Array.from({ length: glasses }, (_, i) => on.has(i));
  } catch {
    return Array.from({ length: glasses }, () => false);
  }
}

/** Water tracker: tappable water drops (250 ml each) persisting per Asia/Kolkata day. */
export function WaterCard({ water }: { water: DemoHome['water'] }) {
  const { t, i18n } = useTranslation();
  const glasses = Math.round(water.targetMl / water.glassMl);
  const [day] = useState(() => todayIst());
  const [filled, setFilled] = useState(() => load(day, glasses));
  const nf = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });
  const filledCount = filled.filter(Boolean).length;
  const litres = (filledCount * water.glassMl) / 1000;
  const targetLitres = water.targetMl / 1000;
  const remainingLitres = Math.max(0, targetLitres - litres);
  const ratio = glasses > 0 ? Math.min(1, filledCount / glasses) : 0;

  const toggle = (i: number) => {
    const next = filled.map((on, j) => (j === i ? !on : on));
    setFilled(next);
    try {
      localStorage.setItem(waterKey(day), JSON.stringify(next.flatMap((on, j) => (on ? [j] : []))));
    } catch {
      // Private mode or full storage: the drops still work for this visit.
    }
  };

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
    </section>
  );
}
