import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MEASUREMENT_BACKDATE_DAYS, MEASUREMENT_BOUNDS } from '@contract';
import { addDays, todayIst } from '../../../lib/dates';
import { Field, FormSheet } from '../../../preview/ui/forms';
import form from '../../../preview/ui/Preview.module.css';
import type { MeasurementInput } from './progressQueries';

const num = (text: string) => (/^\d{1,3}(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : null);
const { weightKg: W, bodyFatPct: F, waistCm: C } = MEASUREMENT_BOUNDS;
const inRange = (v: number | null, b: { min: number; max: number }) =>
  v !== null && v >= b.min && v <= b.max;

/**
 * Add a measurement: a date in the last 30 days and the weight, with optional body fat and waist, within
 * the contract's bounds (the server also checks the steps and answers with its reason).
 */
export function MeasurementSheet({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (input: MeasurementInput) => void;
}) {
  const { t } = useTranslation('preview');
  const today = todayIst();
  const oldest = addDays(today, -MEASUREMENT_BACKDATE_DAYS);
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState('');
  const [fat, setFat] = useState('');
  const [waist, setWaist] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  function submit() {
    const w = num(weight);
    const f = fat.trim() === '' ? null : num(fat);
    const c = waist.trim() === '' ? null : num(waist);
    if (!date || date > today || date < oldest) return setMessage(t('progress.sheet.dateInvalid'));
    if (!inRange(w, W)) return setMessage(t('progress.sheet.weightInvalid', W));
    if (fat.trim() !== '' && !inRange(f, F))
      return setMessage(t('progress.sheet.bodyFatInvalid', F));
    if (waist.trim() !== '' && !inRange(c, C))
      return setMessage(t('progress.sheet.waistInvalid', C));
    onSave({ date, weightKg: w!, bodyFatPct: f, waistCm: c });
  }

  return (
    <FormSheet
      title={t('progress.sheet.title')}
      submitLabel={t('progress.sheet.save')}
      onClose={onClose}
      onSubmit={submit}
      message={message}
      tall
    >
      <Field id="m-date" label={t('progress.sheet.date')} hint={t('progress.sheet.dateHint')}>
        <input
          id="m-date"
          className={form.input}
          type="date"
          min={oldest}
          max={today}
          aria-describedby="m-date-hint"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </Field>
      <Field id="m-weight" label={t('progress.sheet.weight')} hint={t('progress.sheet.weightHint')}>
        <input
          id="m-weight"
          className={`${form.input} ${form.num}`}
          inputMode="decimal"
          autoComplete="off"
          aria-describedby="m-weight-hint"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
        />
      </Field>
      <div className={form.twoCols}>
        <Field id="m-fat" label={t('progress.sheet.bodyFat')}>
          <input
            id="m-fat"
            className={`${form.input} ${form.num}`}
            inputMode="decimal"
            autoComplete="off"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
          />
        </Field>
        <Field id="m-waist" label={t('progress.sheet.waist')}>
          <input
            id="m-waist"
            className={`${form.input} ${form.num}`}
            inputMode="decimal"
            autoComplete="off"
            value={waist}
            onChange={(e) => setWaist(e.target.value)}
          />
        </Field>
      </div>
    </FormSheet>
  );
}
