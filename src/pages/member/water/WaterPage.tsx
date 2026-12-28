import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { WATER_DAY_MAX_ML, WATER_GOAL } from '@contract';
import { Button, Card } from '../../../components/ui/ui';
import { Page } from '../../../components/ui/Page';
import { formatDate } from '../../../lib/dates';
import { ProgressBar, StatusNote } from '../../../preview/ui/forms';
import form from '../../../preview/ui/Preview.module.css';
import home from '../home/Home.module.css';
import { useSetWaterGoal, useWaterToday } from './waterQueries';
import styles from './Water.module.css';

const DROP = 'M12 2.5C12 2.5 5.5 9.4 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 9.4 12 2.5 12 2.5Z';
const GOALS = Array.from(
  { length: (WATER_GOAL.max - WATER_GOAL.min) / WATER_GOAL.step + 1 },
  (_, i) => WATER_GOAL.min + i * WATER_GOAL.step,
);

/** Water through the day against the member's goal, the seven days before, and the goal itself. */
export default function WaterPage() {
  const { t, i18n } = useTranslation('preview');
  const { query, today, error } = useWaterToday();
  const goal = useSetWaterGoal();
  if (!today || !query.data) {
    return (
      <Page title={t('water.title')}>
        {query.isError ? (
          <p role="alert">{t('common.loadError')}</p>
        ) : (
          <p className={styles.note}>{t('common.loading')}</p>
        )}
      </Page>
    );
  }
  const nf = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });
  const litres = today.ml / 1000;
  const goalLitres = today.goalMl / 1000;
  const left = Math.max(0, goalLitres - litres);
  const before = query.data.days.filter((d) => d.date !== today.date).slice(-7);

  return (
    <Page title={t('water.title')}>
      <div className={styles.page}>
        <Card as="section" className={styles.section} aria-labelledby="today-title">
          <h2 id="today-title" className={styles.h2}>
            {t('water.today')}
          </h2>
          <div className={styles.summary}>
            <p className={styles.big} aria-live="polite" aria-atomic="true">
              {t('water.total', { value: nf.format(litres), target: nf.format(goalLitres) })}
            </p>
            <span className={left === 0 ? styles.done : styles.sub}>
              {left === 0 ? t('water.goalMet') : t('water.left', { value: nf.format(left) })}
            </span>
          </div>
          <div className={styles.bars}>
            <ProgressBar
              label={t('water.todayBar')}
              value={today.ml}
              max={today.goalMl}
              text={t('water.of', { value: nf.format(litres), target: nf.format(goalLitres) })}
            />
          </div>
          <div className={home.drops} role="group" aria-label={t('water.drops')}>
            {today.filled.map((on, i) => (
              <button
                key={i}
                type="button"
                className={home.dropBtn}
                aria-pressed={on}
                aria-label={t('water.drop', { n: i + 1, total: today.glasses })}
                onClick={() => today.tap(i)}
              >
                <svg className={home.drop} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d={DROP} />
                </svg>
              </button>
            ))}
          </div>
          <div className={styles.buttons}>
            <Button
              variant="primary"
              icon={Plus}
              disabled={today.ml >= WATER_DAY_MAX_ML}
              onClick={today.add}
            >
              {t('water.add', { ml: today.dropMl })}
            </Button>
            <Button icon={Minus} disabled={today.ml === 0} onClick={today.undo}>
              {t('water.undo')}
            </Button>
          </div>
          {error && (
            <p role="alert" className={form.error}>
              {t('common.saveError')}
            </p>
          )}
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="week-title">
          <h2 id="week-title" className={styles.h2}>
            {t('water.week')}
          </h2>
          <ul className={`${styles.rows} ${styles.bars}`}>
            {before.map((d) => {
              const value = nf.format(d.ml / 1000);
              const goal = nf.format(goalLitres);
              return (
                <li key={d.date} className={styles.dayRow}>
                  <span className={styles.dayHead}>
                    <span>{formatDate(d.date, i18n.language)}</span>
                    <span className={styles.dayValue}>
                      {t('water.total', { value, target: goal })}
                    </span>
                  </span>
                  <ProgressBar
                    label={formatDate(d.date, i18n.language)}
                    value={d.ml}
                    max={today.goalMl}
                    text={t('water.of', { value, target: goal })}
                  />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="goal-title">
          <h2 id="goal-title" className={styles.h2}>
            {t('water.goalTitle')}
          </h2>
          <div className={form.field}>
            {/* The card heading already says Daily goal; the label stays for screen readers. */}
            <label htmlFor="water-goal" className="sr-only">
              {t('water.goal')}
            </label>
            <select
              id="water-goal"
              className={form.input}
              aria-describedby="water-goal-hint"
              value={today.goalMl}
              disabled={goal.isPending}
              onChange={(e) => goal.mutate(Number(e.target.value))}
            >
              {GOALS.map((ml) => (
                <option key={ml} value={ml}>
                  {t('water.goalValue', { value: nf.format(ml / 1000) })}
                </option>
              ))}
            </select>
            <p id="water-goal-hint" className={form.hint}>
              {t('water.goalHint', {
                min: nf.format(WATER_GOAL.min / 1000),
                max: nf.format(WATER_GOAL.max / 1000),
              })}
            </p>
          </div>
          {goal.isSuccess && <StatusNote>{t('water.goalSaved')}</StatusNote>}
          {goal.isError && (
            <p role="alert" className={form.error}>
              {t('common.saveError')}
            </p>
          )}
        </Card>
      </div>
    </Page>
  );
}
