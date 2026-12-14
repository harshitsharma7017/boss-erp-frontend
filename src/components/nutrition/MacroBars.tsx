import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { pct } from './pct';
import styles from './Nutrition.module.css';

export interface MacroItem {
  key: 'protein' | 'carbs' | 'fat';
  label: string;
  /** null while the numbers are loading: the bar and its track stay, the figure shows a dash. */
  grams: number | null;
  goalGrams: number;
}

const TONE = {
  protein: styles.fillProtein!,
  carbs: styles.fillCarbs!,
  fat: styles.fillFat!,
} as const;

/** Protein, carbs and fat against their goals as labelled progress bars. */
export function MacroBars({
  items,
  gramsText,
}: {
  items: MacroItem[];
  gramsText: (v: { value: string; goal: string }) => string;
}) {
  const { i18n } = useTranslation();
  const nf = new Intl.NumberFormat(i18n.language);
  return (
    <ul className={styles.macros}>
      {items.map((m) => {
        const grams = m.grams ?? 0;
        const text = gramsText({ value: nf.format(grams), goal: nf.format(m.goalGrams) });
        return (
          <li key={m.key} className={styles.macro}>
            <div className={styles.macroHead}>
              <span className={styles.macroLabel}>
                <span className={`${styles.macroDot} ${TONE[m.key]}`} aria-hidden="true" />
                {m.label}
              </span>
              <span className={`${styles.macroValue} ${styles.figure}`}>
                <strong>{m.grams === null ? '–' : nf.format(grams)}</strong>
                <span className={styles.macroGoal}> / {nf.format(m.goalGrams)} g</span>
              </span>
            </div>
            <div
              className={styles.bar}
              role="progressbar"
              aria-label={m.label}
              aria-valuemin={0}
              aria-valuemax={m.goalGrams}
              aria-valuenow={Math.min(grams, m.goalGrams)}
              aria-valuetext={text}
            >
              <span
                className={`${styles.barFill} ${TONE[m.key]}`}
                style={{ '--ratio': pct(grams, m.goalGrams) / 100 } as CSSProperties}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
