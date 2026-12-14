import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Droplets, GlassWater } from 'lucide-react';
import { todayIst } from '../../../lib/dates';
import type { DemoHome } from './demoData';
import styles from './Home.module.css';

const PREFIX = 'boss-erp.water.';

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

/** Water tracker: the glasses you tick are the only real data here (this device, today). The target is demo data. */
export function WaterCard({ water }: { water: DemoHome['water'] }) {
  const { t, i18n } = useTranslation();
  const glasses = Math.round(water.targetMl / water.glassMl);
  const [day] = useState(() => todayIst());
  const [filled, setFilled] = useState(() => load(day, glasses));
  const nf = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });
  const litres = (filled.filter(Boolean).length * water.glassMl) / 1000;

  const toggle = (i: number) => {
    const next = filled.map((on, j) => (j === i ? !on : on));
    setFilled(next);
    try {
      localStorage.setItem(waterKey(day), JSON.stringify(next.flatMap((on, j) => (on ? [j] : []))));
    } catch {
      // Private mode or full storage: the tiles still work for this visit.
    }
  };

  return (
    <section className={styles.water} aria-labelledby="water-title">
      <h2 id="water-title" className={styles.cardTitle}>
        <Droplets size={16} aria-hidden="true" className={styles.gold} />
        {t('home.water.title')}
      </h2>
      <p className={`${styles.big} ${styles.figure}`} aria-live="polite" aria-atomic="true">
        {t('home.water.total', {
          value: nf.format(litres),
          target: nf.format(water.targetMl / 1000),
        })}
      </p>
      <div className={styles.glasses} role="group" aria-label={t('home.water.title')}>
        {filled.map((on, i) => (
          <button
            key={i}
            type="button"
            className={styles.glass}
            aria-pressed={on}
            aria-label={t('home.water.glass', { n: i + 1, total: glasses })}
            onClick={() => toggle(i)}
          >
            <GlassWater size={20} aria-hidden="true" />
          </button>
        ))}
      </div>
      <p className={styles.hint}>{t('home.water.hint', { ml: water.glassMl })}</p>
    </section>
  );
}
