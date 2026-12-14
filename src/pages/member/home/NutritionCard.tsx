import { useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';
import type { DemoHome, Macro } from './demoData';
import styles from './Home.module.css';

const pct = (value: number, goal: number) =>
  goal > 0 ? Math.max(0, Math.min(100, Math.round((value / goal) * 100))) : 0;

const CENTRE = 60;
const STROKE = 9;
const OUTER = 52;
const INNER = 38;

/** One arc of a ring: stroke-dasharray is "filled gap" in circumference units, starting at 12 o'clock. */
function Arc({ r, percent, className }: { r: number; percent: number; className?: string }) {
  const c = 2 * Math.PI * r;
  return (
    <>
      <circle cx={CENTRE} cy={CENTRE} r={r} className={styles.track} strokeWidth={STROKE} />
      <circle
        cx={CENTRE}
        cy={CENTRE}
        r={r}
        className={className}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={`${(percent / 100) * c} ${c}`}
        transform={`rotate(-90 ${CENTRE} ${CENTRE})`}
      />
    </>
  );
}

function MacroRow({
  label,
  macro,
  tone,
  grams,
}: {
  label: string;
  macro: Macro;
  tone: string;
  grams: (v: { value: string; goal: string }) => string;
}) {
  const { i18n } = useTranslation();
  const nf = new Intl.NumberFormat(i18n.language);
  const text = grams({ value: nf.format(macro.grams), goal: nf.format(macro.goalGrams) });
  return (
    <li className={styles.macro}>
      <div className={styles.macroHead}>
        <span>{label}</span>
        <span className={styles.figure}>{text}</span>
      </div>
      <div
        className={styles.bar}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={macro.goalGrams}
        aria-valuenow={Math.min(macro.grams, macro.goalGrams)}
        aria-valuetext={text}
      >
        <span
          className={`${styles.barFill} ${tone}`}
          style={{ '--pct': `${pct(macro.grams, macro.goalGrams)}%` } as CSSProperties}
        />
      </div>
    </li>
  );
}

/** Demo nutrition summary: two rings (calories, protein), three macro bars and the day's totals. */
export function NutritionCard({ data }: { data: DemoHome['nutrition'] }) {
  const { t, i18n } = useTranslation();
  const nf = new Intl.NumberFormat(i18n.language);
  const left = Math.max(0, data.goalKcal - data.eatenKcal);
  const calPct = pct(data.eatenKcal, data.goalKcal);
  const proteinPct = pct(data.protein.grams, data.protein.goalGrams);
  const grams = (v: { value: string; goal: string }) => t('home.nutrition.grams', v);

  return (
    <section className={styles.rich} aria-labelledby="nutrition-title">
      <h2 id="nutrition-title" className={styles.srOnly}>
        {t('home.nutrition.title')}
      </h2>
      <div className={styles.richBody}>
        <div
          className={styles.rings}
          role="img"
          aria-label={t('home.nutrition.ringLabel', {
            left: nf.format(left),
            eaten: nf.format(data.eatenKcal),
            goal: nf.format(data.goalKcal),
            calPct,
            protein: nf.format(data.protein.grams),
            proteinGoal: nf.format(data.protein.goalGrams),
            proteinPct,
          })}
        >
          <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
            <Arc r={OUTER} percent={calPct} className={styles.arcCalories} />
            <Arc r={INNER} percent={proteinPct} className={styles.arcProtein} />
          </svg>
          <span className={styles.ringCentre} aria-hidden="true">
            <span className={`${styles.ringValue} ${styles.figure}`}>{nf.format(left)}</span>
            <span className={styles.ringUnit}>{t('home.nutrition.left')}</span>
          </span>
        </div>
        <ul className={styles.macros}>
          <MacroRow
            label={t('home.nutrition.protein')}
            macro={data.protein}
            tone={styles.fillProtein!}
            grams={grams}
          />
          <MacroRow
            label={t('home.nutrition.carbs')}
            macro={data.carbs}
            tone={styles.fillCarbs!}
            grams={grams}
          />
          <MacroRow
            label={t('home.nutrition.fat')}
            macro={data.fat}
            tone={styles.fillFat!}
            grams={grams}
          />
        </ul>
      </div>
      <dl className={styles.totals}>
        {(
          [
            ['eaten', data.eatenKcal],
            ['burned', data.burnedKcal],
            ['goal', data.goalKcal],
          ] as const
        ).map(([key, value]) => (
          <div key={key}>
            <dt>{t(`home.nutrition.${key}`)}</dt>
            <dd className={styles.figure}>{nf.format(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
