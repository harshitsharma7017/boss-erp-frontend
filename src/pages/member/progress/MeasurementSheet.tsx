import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { addDays, todayIst } from '../../../lib/dates';
import { Field, FormSheet } from '../../../preview/ui/forms';
import form from '../../../preview/ui/Preview.module.css';
import type { MeasurementInput } from './progressQueries';

const num = (text: string) => (/^\d{1,3}(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : null);

/** Add a measurement: a date in the last 30 days, weight 20 to 300 kg, and optional body fat and waist. */
export function MeasurementSheet({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (input: MeasurementInput) => void;
}) {
  const { t } = useTranslation('preview');
  const today = todayIst();
  const oldest = addDays(today, -30);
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
    if (w === null || w < 20 || w > 300) return setMessage(t('progress.sheet.weightInvalid'));
    if (fat.trim() !== '' && (f === null || f < 3 || f > 60))
      return setMessage(t('progress.sheet.bodyFatInvalid'));
    if (waist.trim() !== '' && (c === null || c < 30 || c > 250))
      return setMessage(t('progress.sheet.waistInvalid'));
    onSave({ date, weightKg: w, bodyFatPct: f, waistCm: c });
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
