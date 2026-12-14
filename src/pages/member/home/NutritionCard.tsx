import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import type { DietSummary } from '@contract';
import { DEFAULT_NUTRITION_GOALS } from '@contract';
import { MacroBars } from '../../../components/nutrition/MacroBars';
import { NutritionRings } from '../../../components/nutrition/NutritionRings';
import { pct } from '../../../components/nutrition/pct';
import styles from '../../../components/nutrition/Nutrition.module.css';
import home from './Home.module.css';

const DASH = '–';

/**
 * Today's nutrition from the member's saved meals (GET /members/me/dashboard). The card draws its
 * chrome at once (title, ring and bar tracks, labels, a fixed-height footer) and the numbers fill
 * in when the dashboard arrives, so nothing moves. Without data the figures are dashes.
 */
export function NutritionCard({
  summary,
  error,
}: {
  summary: DietSummary | undefined;
  error: boolean;
}) {
  const { t, i18n } = useTranslation();
  const nf = new Intl.NumberFormat(i18n.language);
  const s = summary;
  const goals = s?.goals ?? { ...DEFAULT_NUTRITION_GOALS };
  const eaten = s?.totals.kcal ?? 0;
  const over = !!s && s.remaining.kcal < 0;
  const calPct = pct(eaten, goals.kcal);
  const proteinPct = pct(s?.totals.proteinG ?? 0, goals.proteinG);
  const num = (n: number | undefined) => (s && n !== undefined ? nf.format(n) : DASH);
  const grams = (v: { value: string; goal: string }) => t('home.nutrition.grams', v);

  const ringLabel = !s
    ? t('home.nutrition.title')
    : over
      ? t('home.nutrition.ringLabelOver', {
          over: nf.format(Math.abs(s.remaining.kcal)),
          eaten: nf.format(eaten),
          goal: nf.format(goals.kcal),
          protein: nf.format(s.totals.proteinG),
          proteinGoal: nf.format(goals.proteinG),
          proteinPct,
        })
      : t('home.nutrition.ringLabel', {
          left: nf.format(s.remaining.kcal),
          eaten: nf.format(eaten),
          goal: nf.format(goals.kcal),
          calPct,
          protein: nf.format(s.totals.proteinG),
          proteinGoal: nf.format(goals.proteinG),
          proteinPct,
        });

  return (
    <section
      className={styles.rich}
      aria-labelledby="nutrition-title"
      aria-busy={!s && !error ? true : undefined}
    >
      <div className={styles.richHeader}>
        <h2 id="nutrition-title" className={styles.richTitle}>
          {t('home.nutrition.title')}
        </h2>
        <span className={`${styles.richBadge} ${styles.figure}`}>
          {s ? t('home.nutrition.ofGoal', { pct: Math.round((eaten / goals.kcal) * 100) }) : DASH}
        </span>
      </div>

      <div className={styles.richEnergy}>
        <NutritionRings
          calPercent={s ? calPct : 0}
          proteinPercent={s ? proteinPct : 0}
          centreValue={s ? nf.format(Math.abs(s.remaining.kcal)) : DASH}
          centreUnit={t(over ? 'home.nutrition.over' : 'home.nutrition.left')}
          over={over}
          label={ringLabel}
        />

        <dl className={styles.totals}>
          {(
            [
              ['eaten', num(s ? eaten : undefined)],
              ['goal', num(s ? goals.kcal : undefined)],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className={styles.totalItem}>
              <dd className={`${styles.totalValue} ${styles.figure}`}>{value}</dd>
              <dt className={styles.totalLabel}>{t(`home.nutrition.${key}`)}</dt>
            </div>
          ))}
        </dl>
      </div>

      <MacroBars
        gramsText={grams}
        items={[
          {
            key: 'protein',
            label: t('home.nutrition.protein'),
            grams: s ? s.totals.proteinG : null,
            goalGrams: goals.proteinG,
          },
          {
            key: 'carbs',
            label: t('home.nutrition.carbs'),
            grams: s ? s.totals.carbsG : null,
            goalGrams: goals.carbsG,
          },
          {
            key: 'fat',
            label: t('home.nutrition.fat'),
            grams: s ? s.totals.fatG : null,
            goalGrams: goals.fatG,
          },
        ]}
      />

      <div className={home.nutritionFooter}>
        {error ? (
          <p className={styles.note}>{t('home.nutrition.loadError')}</p>
        ) : s && s.mealsLogged === 0 ? (
          <>
            <p className={styles.note}>{t('home.nutrition.empty')}</p>
            <Link to="/member/diet" className={home.nutritionLink}>
              {t('home.nutrition.logMeal')}
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </>
        ) : s ? (
          <Link to="/member/diet" className={`${home.nutritionLink} ${home.nutritionLinkWide}`}>
            {t('home.nutrition.openDiet')}
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </section>
  );
}
