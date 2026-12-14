import { useTranslation } from 'react-i18next';
import type { DietDay } from '@contract';
import { MacroBars } from '../../../components/nutrition/MacroBars';
import { NutritionRings } from '../../../components/nutrition/NutritionRings';
import { pct } from '../../../components/nutrition/pct';
import nutrition from '../../../components/nutrition/Nutrition.module.css';
import styles from './Diet.module.css';

/** The day's calories and macros against the goals: the same rings and bars as the Home card. */
export function DaySummary({ day, onChange }: { day: DietDay; onChange: () => void }) {
  const { t, i18n } = useTranslation();
  const nf = new Intl.NumberFormat(i18n.language);
  const { totals, goals, remaining } = day;
  const over = remaining.kcal < 0;
  const calPct = pct(totals.kcal, goals.kcal);
  const proteinPct = pct(totals.proteinG, goals.proteinG);
  const vars = {
    eaten: nf.format(totals.kcal),
    goal: nf.format(goals.kcal),
    calPct,
    protein: nf.format(totals.proteinG),
    proteinGoal: nf.format(goals.proteinG),
    proteinPct,
  };
  const label = over
    ? t('diet.summary.ringLabelOver', { ...vars, over: nf.format(Math.abs(remaining.kcal)) })
    : t('diet.summary.ringLabel', { ...vars, left: nf.format(remaining.kcal) });
  return (
    <section className={styles.summary} aria-label={t('diet.title')}>
      <div className={nutrition.rich}>
        <div className={nutrition.richEnergy}>
          <NutritionRings
            calPercent={calPct}
            proteinPercent={proteinPct}
            centreValue={nf.format(Math.abs(remaining.kcal))}
            centreUnit={t(over ? 'diet.summary.over' : 'diet.summary.left')}
            over={over}
            label={label}
          />
          <dl className={nutrition.totals}>
            <div className={nutrition.totalItem}>
              <dd className={`${nutrition.totalValue} ${nutrition.figure}`}>
                {nf.format(totals.kcal)}
              </dd>
              <dt className={nutrition.totalLabel}>{t('diet.summary.eaten')}</dt>
            </div>
            <div className={nutrition.totalItem}>
              <dd className={`${nutrition.totalValue} ${nutrition.figure}`}>
                {nf.format(goals.kcal)}
              </dd>
              <dt className={nutrition.totalLabel}>{t('diet.summary.goal')}</dt>
            </div>
          </dl>
        </div>
        <MacroBars
          gramsText={(v) => t('home.nutrition.grams', v)}
          items={[
            {
              key: 'protein',
              label: t('home.nutrition.protein'),
              grams: totals.proteinG,
              goalGrams: goals.proteinG,
            },
            {
              key: 'carbs',
              label: t('home.nutrition.carbs'),
              grams: totals.carbsG,
              goalGrams: goals.carbsG,
            },
            {
              key: 'fat',
              label: t('home.nutrition.fat'),
              grams: totals.fatG,
              goalGrams: goals.fatG,
            },
          ]}
        />
      </div>
      <p className={styles.goalLine}>
        {t('diet.summary.goalLine', { kcal: nf.format(goals.kcal) })} ·{' '}
        <button type="button" className={styles.linkBtn} onClick={onChange}>
          {t('diet.summary.change')}
        </button>
      </p>
    </section>
  );
}
