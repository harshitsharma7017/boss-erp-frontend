import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Button } from '../../../components/ui/ui';
import { Page } from '../../../components/ui/Page';
import form from '../../../preview/ui/Preview.module.css';
import { Field, StatusNote } from '../../../preview/ui/forms';
import { PreviewActionButton } from '../../../preview/ui/PreviewActionSheet';
import { PreviewNotice } from '../../../preview/ui/PreviewNotice';
import {
  DAYS,
  DEFAULT_INPUT,
  FOODS,
  GOALS,
  LEVELS,
  MODES,
  type DaysPerWeek,
  type Food,
  type Goal,
  type Level,
  type Mode,
  type PlanInput,
  type SamplePlan,
} from './demoData';
import { useMakePlan } from './planQueries';
import styles from './Plan.module.css';

/** 2024-01-01 was a Monday: the weekday names come from the app language, not from strings. */
const weekdayName = (weekday: number, lang: string) =>
  new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, 0, 1 + weekday)),
  );

/** Answers a few questions, then shows a fixed sample workout week and food day. Nothing is saved or sent. */
export default function PlanPage() {
  const { t, i18n } = useTranslation('preview');
  const make = useMakePlan();
  const [input, setInput] = useState<PlanInput>(DEFAULT_INPUT);
  const [plan, setPlan] = useState<SamplePlan | null>(null);
  const nf = new Intl.NumberFormat(i18n.language);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    make.mutate(input, { onSuccess: setPlan });
  };
  const select = <K extends keyof PlanInput>(
    key: K,
    fieldLabel: string,
    values: readonly PlanInput[K][],
    label: (v: PlanInput[K]) => string,
  ) => (
    <Field id={`plan-${key}`} label={fieldLabel}>
      <select
        id={`plan-${key}`}
        className={form.input}
        value={String(input[key])}
        onChange={(e) => {
          const v = values.find((x) => String(x) === e.target.value)!;
          setInput((prev) => ({ ...prev, [key]: v }));
        }}
      >
        {values.map((v) => (
          <option key={String(v)} value={String(v)}>
            {label(v)}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <Page title={t('plan.title')}>
      <div className={styles.page}>
        <PreviewNotice />
        <Card as="section" className={styles.section} aria-labelledby="plan-form-title">
          <h2 id="plan-form-title" className={styles.h2}>
            {t('plan.formTitle')}
          </h2>
          <form onSubmit={submit} className={styles.form}>
            <div className={form.twoCols}>
              {select('goal', t('plan.field.goal'), GOALS as readonly Goal[], (v) =>
                t(`plan.goal.${v}`),
              )}
              {select('days', t('plan.field.days'), DAYS as readonly DaysPerWeek[], (v) =>
                t('plan.daysValue', { n: v }),
              )}
            </div>
            <div className={form.twoCols}>
              {select('level', t('plan.field.level'), LEVELS as readonly Level[], (v) =>
                t(`plan.level.${v}`),
              )}
              {select('mode', t('plan.field.mode'), MODES as readonly Mode[], (v) =>
                t(`plan.mode.${v}`),
              )}
            </div>
            {select('food', t('plan.field.food'), FOODS as readonly Food[], (v) =>
              t(`plan.food.${v}`),
            )}
            <div className={styles.buttons}>
              <Button type="submit" variant="primary">
                {t('plan.make')}
              </Button>
            </div>
          </form>
          <p className={styles.disclaimer}>{t('plan.disclaimer')}</p>
        </Card>

        {plan && (
          <>
            <Card as="section" className={styles.section} aria-labelledby="plan-result-title">
              <h2 id="plan-result-title" className={styles.h2}>
                {t('plan.resultTitle')}
              </h2>
              <StatusNote>{t('plan.notSaved')}</StatusNote>
              <p className={styles.sub}>
                {[
                  t(`plan.goal.${plan.input.goal}`),
                  t('plan.daysValue', { n: plan.input.days }),
                  t(`plan.level.${plan.input.level}`),
                  t(`plan.mode.${plan.input.mode}`),
                  t(`plan.food.${plan.input.food}`),
                ].join(' · ')}
              </p>
              <p className={styles.sub}>{t(`plan.levelNote.${plan.input.level}`)}</p>
              <div className={styles.buttons}>
                <PreviewActionButton what={t('plan.shareWhat')}>
                  {t('plan.share')}
                </PreviewActionButton>
              </div>
            </Card>

            <Card as="section" className={styles.section} aria-labelledby="plan-workout-title">
              <h2 id="plan-workout-title" className={styles.h2}>
                {t('plan.workoutTitle')}
              </h2>
              <ul className={styles.days}>
                {plan.workout.map((d) => (
                  <li key={d.weekday} className={styles.day}>
                    <h3 className={styles.h3}>
                      {weekdayName(d.weekday, i18n.language)} · {t(`plan.session.${d.session}`)}
                    </h3>
                    <p className={styles.sub}>{t('plan.warmup')}</p>
                    <ul className={styles.lines}>
                      {d.exercises.map((e) => (
                        <li key={e.key} className={styles.line}>
                          <span>{t(`plan.ex.${e.key}`)}</span>
                          <span className={styles.amount}>{e.amount}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </Card>

            <Card as="section" className={styles.section} aria-labelledby="plan-diet-title">
              <h2 id="plan-diet-title" className={styles.h2}>
                {t('plan.dietTitle')}
              </h2>
              <p className={styles.sub}>
                {t('plan.goalKcal', { kcal: nf.format(plan.diet.goalKcal) })}
              </p>
              <ul className={styles.lines}>
                {plan.diet.meals.map((m) => (
                  <li key={m.slot} className={styles.line}>
                    <span>
                      <span className={styles.slot}>{t(`plan.slot.${m.slot}`)}</span>
                      {t(`plan.meal.${m.key}`)}
                    </span>
                    <span className={styles.amount}>
                      {t('plan.mealFigures', { kcal: nf.format(m.kcal), protein: m.proteinG })}
                    </span>
                  </li>
                ))}
              </ul>
              <p className={styles.note}>{t('plan.dietNote')}</p>
              <p className={styles.disclaimer}>{t('plan.disclaimer')}</p>
            </Card>
          </>
        )}
      </div>
    </Page>
  );
}
