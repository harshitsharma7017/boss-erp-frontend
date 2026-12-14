import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleAlert, Plus, Trash2 } from 'lucide-react';
import {
  MEAL_CUSTOM_LABEL_MAX,
  MEAL_EDIT_WINDOW_DAYS,
  MEAL_ITEMS_MAX,
  MEAL_ITEM_NAME_MAX,
  MEAL_PORTION_MAX,
  MEAL_SLOTS,
  type MealItem,
  type MealItemInput,
  type MealSlot,
} from '@contract';
import { Button } from '../../../components/ui/ui';
import { addDays } from '../../../lib/dates';
import {
  FIELD_MAX,
  NUM_FIELDS,
  blankDraft,
  parseDraft,
  previewTotal,
  toDraft,
  type DraftItem,
  type NumField,
} from './editorModel';
import { Field } from './Field';
import styles from './Diet.module.css';

export interface EditorValues {
  items: MealItemInput[];
  date: string;
  slot: MealSlot;
  customLabel: string;
}

export interface EditorWhen {
  date: string;
  slot: MealSlot;
  customLabel: string;
  today: string;
}

const LABEL_KEY: Record<NumField, string> = {
  kcal: 'diet.editor.kcal',
  proteinG: 'diet.editor.protein',
  carbsG: 'diet.editor.carbs',
  fatG: 'diet.editor.fat',
};

/**
 * The item list shared by adding by hand, reviewing an estimate and editing a meal. With `when` it
 * also edits the day, the slot and the Other label. Extra buttons (Discard, Delete) go in `children`.
 */
export function MealEditor({
  initialItems,
  when,
  saveLabel,
  saving,
  error,
  onSave,
  children,
}: {
  initialItems: MealItem[];
  when?: EditorWhen;
  saveLabel: string;
  saving: boolean;
  error?: string | null;
  onSave: (values: EditorValues) => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const keys = useRef(Math.max(initialItems.length, 1));
  const [items, setItems] = useState<DraftItem[]>(() =>
    initialItems.length ? initialItems.map((it, i) => toDraft(it, i)) : [blankDraft(0)],
  );
  const [date, setDate] = useState(when?.date ?? '');
  const [slot, setSlot] = useState<MealSlot>(when?.slot ?? 'lunch');
  const [label, setLabel] = useState(when?.customLabel ?? '');
  const [submitted, setSubmitted] = useState(false);
  const total = previewTotal(items);

  const patch = (key: number, p: Partial<DraftItem>) =>
    setItems((list) => list.map((d) => (d.key === key ? { ...d, ...p } : d)));
  const parsed = items.map(parseDraft);
  const labelMissing = !!when && slot === 'custom' && !label.trim();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (items.length === 0 || parsed.some((p) => !p.item) || labelMissing) return;
    onSave({
      items: parsed.map((p) => p.item!),
      date: when ? date : '',
      slot,
      customLabel: slot === 'custom' ? label.trim() : '',
    });
  }

  return (
    <form className={styles.editor} onSubmit={submit} noValidate>
      {when && (
        <div className={styles.whenRow}>
          <Field label={t('diet.editor.date')}>
            <input
              type="date"
              className={styles.input}
              value={date}
              min={addDays(when.today, -(MEAL_EDIT_WINDOW_DAYS - 1))}
              max={when.today}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
          </Field>
          <Field label={t('diet.editor.slotLabel')}>
            <select
              className={styles.input}
              value={slot}
              onChange={(e) => setSlot(e.target.value as MealSlot)}
            >
              {MEAL_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {t(`diet.slots.${s}`)}
                </option>
              ))}
            </select>
          </Field>
          {slot === 'custom' && (
            <Field
              label={t('diet.customLabel')}
              wide
              error={submitted && labelMissing && t('diet.editor.nameRequired')}
            >
              <input
                className={styles.input}
                value={label}
                maxLength={MEAL_CUSTOM_LABEL_MAX}
                placeholder={t('diet.customPlaceholder')}
                aria-invalid={submitted && labelMissing ? true : undefined}
                onChange={(e) => setLabel(e.target.value)}
              />
            </Field>
          )}
        </div>
      )}

      {items.map((d, i) => {
        const errs = submitted ? parsed[i]!.errors : {};
        return (
          <fieldset key={d.key} className={styles.item}>
            <legend className={styles.itemLegend}>
              {t('diet.editor.item', { n: i + 1 })}
              {d.name.trim() ? `: ${d.name.trim()}` : ''}
            </legend>
            <button
              type="button"
              className={styles.removeBtn}
              aria-label={t('diet.editor.remove', { name: d.name.trim() || i + 1 })}
              onClick={() => setItems((list) => list.filter((x) => x.key !== d.key))}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
            {(d.confidence === 'low' || d.fromLabel) && (
              <div className={styles.itemFlags}>
                {d.confidence === 'low' && (
                  <span className={`${styles.chip} ${styles.chipWarning}`}>
                    <CircleAlert size={12} aria-hidden="true" />
                    {t('diet.confidence.low')}
                  </span>
                )}
                {d.fromLabel && <span className={styles.chip}>{t('diet.fromLabel')}</span>}
              </div>
            )}
            <Field label={t('diet.editor.name')} error={errs.name && t('diet.editor.nameRequired')}>
              <input
                className={styles.input}
                value={d.name}
                maxLength={MEAL_ITEM_NAME_MAX}
                aria-invalid={errs.name ? true : undefined}
                onChange={(e) => patch(d.key, { name: e.target.value })}
              />
            </Field>
            <Field label={t('diet.editor.portion')}>
              <input
                className={styles.input}
                value={d.portion}
                maxLength={MEAL_PORTION_MAX}
                onChange={(e) => patch(d.key, { portion: e.target.value })}
              />
            </Field>
            <div className={styles.numRow}>
              {NUM_FIELDS.map((f) => (
                <Field
                  key={f}
                  label={t(LABEL_KEY[f])}
                  error={errs[f] && t('diet.editor.numberRange', { min: 0, max: FIELD_MAX[f] })}
                >
                  <input
                    className={`${styles.input} ${styles.num}`}
                    inputMode="decimal"
                    value={d[f]}
                    aria-invalid={errs[f] ? true : undefined}
                    onChange={(e) => patch(d.key, { [f]: e.target.value })}
                  />
                </Field>
              ))}
            </div>
          </fieldset>
        );
      })}

      {submitted && items.length === 0 && (
        <p role="alert" className={styles.fieldError}>
          {t('diet.editor.itemsMin')}
        </p>
      )}
      <Button
        icon={Plus}
        disabled={items.length >= MEAL_ITEMS_MAX}
        onClick={() => setItems((list) => [...list, blankDraft(keys.current++)])}
      >
        {t('diet.editor.addItem')}
      </Button>

      <p className={`${styles.total} ${styles.figure}`}>
        {t('diet.editor.total', { kcal: total.kcal, p: total.p, c: total.c, f: total.f })}
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" disabled={saving}>
          {saveLabel}
        </Button>
        {children}
      </div>
    </form>
  );
}
