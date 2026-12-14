import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DEFAULT_NUTRITION_GOALS,
  GOAL_LIMITS,
  type DietDay,
  type UpdateNutritionGoals,
} from '@contract';
import { Sheet } from '../../../components/Sheet';
import { Button } from '../../../components/ui/ui';
import { ConsentSheet } from './ConsentSheet';
import { dietErrorKey } from './dietErrors';
import { useConsent, useSaveGoals } from './dietQueries';
import { Field } from './Field';
import styles from './Diet.module.css';

const FIELDS = [
  ['kcal', 'diet.settings.kcal'],
  ['proteinG', 'diet.settings.protein'],
  ['carbsG', 'diet.settings.carbs'],
  ['fatG', 'diet.settings.fat'],
] as const;
type Field = (typeof FIELDS)[number][0];

/** Daily goals and the photo-estimate switch. */
export function DietSettingsSheet({
  open,
  day,
  onClose,
}: {
  open: boolean;
  day: DietDay;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} tall title={t('diet.openSettings')}>
      <Body day={day} />
    </Sheet>
  );
}

function Body({ day }: { day: DietDay }) {
  const { t } = useTranslation();
  const save = useSaveGoals();
  const consent = useConsent();
  const g = day.goals;
  const [vals, setVals] = useState<Record<Field, string>>({
    kcal: String(g.kcal),
    proteinG: String(g.proteinG),
    carbsG: String(g.carbsG),
    fatG: String(g.fatG),
  });
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offAsk, setOffAsk] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);

  const num = (f: Field) => (/^\d+$/.test(vals[f].trim()) ? Number(vals[f]) : NaN);
  const bad = (f: Field) => !(num(f) >= GOAL_LIMITS[f][0] && num(f) <= GOAL_LIMITS[f][1]);
  const ai = day.ai;
  const showAi = ai.mode !== 'off' && ai.eligible;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setSaved(false);
    if (FIELDS.some(([f]) => bad(f))) return;
    const body: UpdateNutritionGoals = {
      kcal: num('kcal'),
      proteinG: num('proteinG'),
      carbsG: num('carbsG'),
      fatG: num('fatG'),
    };
    setError(null);
    save.mutate(body, {
      onSuccess: () => setSaved(true),
      onError: (err) => setError(t(dietErrorKey(err))),
    });
  }

  return (
    <div className={styles.stack}>
      <form className={styles.editor} onSubmit={submit} noValidate>
        <h3 className={styles.subtitle}>{t('diet.settings.goalsTitle')}</h3>
        {FIELDS.map(([f, key]) => (
          <Field
            key={f}
            label={t(key)}
            error={
              submitted &&
              bad(f) &&
              t('diet.editor.numberRange', { min: GOAL_LIMITS[f][0], max: GOAL_LIMITS[f][1] })
            }
          >
            <input
              className={`${styles.input} ${styles.num}`}
              inputMode="numeric"
              value={vals[f]}
              aria-invalid={submitted && bad(f) ? true : undefined}
              onChange={(e) => setVals((v) => ({ ...v, [f]: e.target.value }))}
            />
          </Field>
        ))}
        <p className={styles.muted}>{t('diet.settings.macroHint', { kcal: g.macroKcal })}</p>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className={styles.ok}>
            {t('diet.settings.saved')}
          </p>
        )}
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {t('diet.settings.save')}
          </Button>
          <Button
            onClick={() => {
              setSaved(false);
              setVals({
                kcal: String(DEFAULT_NUTRITION_GOALS.kcal),
                proteinG: String(DEFAULT_NUTRITION_GOALS.proteinG),
                carbsG: String(DEFAULT_NUTRITION_GOALS.carbsG),
                fatG: String(DEFAULT_NUTRITION_GOALS.fatG),
              });
            }}
          >
            {t('diet.settings.suggested')}
          </Button>
        </div>
      </form>

      {showAi && (
        <section className={styles.editor} aria-labelledby="diet-ai-title">
          <h3 id="diet-ai-title" className={styles.subtitle}>
            {t('diet.settings.aiTitle')}
          </h3>
          <label className={styles.switchRow}>
            <input
              type="checkbox"
              role="switch"
              checked={ai.consented}
              disabled={consent.isPending}
              onChange={() => (ai.consented ? setOffAsk(true) : setConsentOpen(true))}
            />
            <span>{t('diet.settings.aiLabel')}</span>
          </label>
          <p className={styles.muted}>
            {t(ai.consented ? 'diet.settings.aiOnHint' : 'diet.settings.aiOffHint')}
          </p>
          {offAsk && (
            <div className={styles.confirm} role="group" aria-label={t('diet.settings.aiTitle')}>
              <p>{t('diet.settings.aiOffConfirm')}</p>
              <Button
                variant="danger"
                disabled={consent.isPending}
                onClick={() =>
                  consent.mutate(false, {
                    onSuccess: () => setOffAsk(false),
                    onError: (err) => setError(t(dietErrorKey(err))),
                  })
                }
              >
                {t('diet.settings.aiOffYes')}
              </Button>
              <Button onClick={() => setOffAsk(false)}>{t('diet.editor.keep')}</Button>
            </div>
          )}
        </section>
      )}

      <ConsentSheet
        open={consentOpen}
        busy={consent.isPending}
        error={null}
        onAgree={() =>
          consent.mutate(true, {
            onSuccess: () => setConsentOpen(false),
            onError: (err) => setError(t(dietErrorKey(err))),
          })
        }
        onClose={() => setConsentOpen(false)}
      />
    </div>
  );
}
