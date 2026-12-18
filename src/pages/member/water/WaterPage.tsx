import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { Button, Card } from '../../../components/ui/ui';
import { Page } from '../../../components/ui/Page';
import { formatDate, todayIst } from '../../../lib/dates';
import { ProgressBar } from '../../../preview/ui/forms';
import { PreviewNotice } from '../../../preview/ui/PreviewNotice';
import home from '../home/Home.module.css';
import { loadWater, toggleWater } from '../home/waterLocal';
import { useWaterPlan } from './waterQueries';
import styles from './Water.module.css';

const DROP = 'M12 2.5C12 2.5 5.5 9.4 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 9.4 12 2.5 12 2.5Z';

/** Water through the day against a goal. Today's drops are real (this phone only); the rest is sample data. */
export default function WaterPage() {
  const { t, i18n } = useTranslation('preview');
  const plan = useWaterPlan().data;
  const [day] = useState(() => todayIst());
  const glasses = plan ? Math.round(plan.goalMl / plan.dropMl) : 0;
  const [filled, setFilled] = useState(() => loadWater(day, glasses));
  if (!plan) return null;
  const nf = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });
  const count = filled.filter(Boolean).length;
  const litres = (count * plan.dropMl) / 1000;
  const goalLitres = plan.goalMl / 1000;
  const left = Math.max(0, goalLitres - litres);
  const first = filled.indexOf(false);
  const last = filled.lastIndexOf(true);

  return (
    <Page title={t('water.title')}>
      <div className={styles.page}>
        <PreviewNotice />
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
              value={count * plan.dropMl}
              max={plan.goalMl}
              text={t('water.of', { value: nf.format(litres), target: nf.format(goalLitres) })}
            />
          </div>
          <div className={home.drops} role="group" aria-label={t('water.drops')}>
            {filled.map((on, i) => (
              <button
                key={i}
                type="button"
                className={home.dropBtn}
                aria-pressed={on}
                aria-label={t('water.drop', { n: i + 1, total: glasses })}
                onClick={() => setFilled(toggleWater(day, filled, i))}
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
              disabled={first < 0}
              onClick={() => setFilled(toggleWater(day, filled, first))}
            >
              {t('water.add', { ml: plan.dropMl })}
            </Button>
            <Button
              icon={Minus}
              disabled={last < 0}
              onClick={() => setFilled(toggleWater(day, filled, last))}
            >
              {t('water.undo')}
            </Button>
          </div>
          <p className={styles.note}>{t('water.local')}</p>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="week-title">
          <h2 id="week-title" className={styles.h2}>
            {t('water.week')}
          </h2>
          <ul className={`${styles.rows} ${styles.bars}`}>
            {plan.last7.map((d) => {
              const value = nf.format(d.litres);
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
                    value={d.litres * 1000}
                    max={plan.goalMl}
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
          <dl className={styles.facts}>
            <div className={styles.fact}>
              <dt>{t('water.goal')}</dt>
              <dd>{t('water.goalValue', { value: nf.format(goalLitres) })}</dd>
            </div>
            <div className={styles.fact}>
              <dt>{t('water.reminders')}</dt>
              <dd>
                {t('water.remindersValue', {
                  hours: plan.reminders.everyHours,
                  from: plan.reminders.from,
                  to: plan.reminders.to,
                })}
              </dd>
            </div>
          </dl>
          <p className={styles.note}>{t('water.soon')}</p>
        </Card>
      </div>
    </Page>
  );
}
