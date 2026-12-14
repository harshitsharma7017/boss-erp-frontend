import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import type { Meal, MealSlot } from '@contract';
import { MealRow } from './MealRow';
import styles from './Diet.module.css';

/** One slot of the day: its name and kcal total, its meals, and an Add button when the day is editable. */
export function SlotSection({
  slot,
  meals,
  canAdd,
  addDisabled,
  onAdd,
  onOpen,
}: {
  slot: MealSlot;
  meals: Meal[];
  canAdd: boolean;
  addDisabled: boolean;
  onAdd: () => void;
  onOpen: (meal: Meal) => void;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const nf = new Intl.NumberFormat(i18n.language);
  const name = t(`diet.slots.${slot}`);
  const kcal = meals.filter((m) => m.status === 'logged').reduce((n, m) => n + m.totals.kcal, 0);
  return (
    <section className={styles.slot} aria-labelledby={id}>
      <header className={styles.slotHead}>
        <h2 id={id} className={styles.slotName}>
          {name}
        </h2>
        <span className={`${styles.slotKcal} ${styles.figure}`}>
          {t('diet.slotTotal', { kcal: nf.format(kcal) })}
        </span>
        {canAdd && (
          <button
            type="button"
            className={styles.addBtn}
            aria-label={t('diet.addTo', { slot: name })}
            disabled={addDisabled}
            onClick={onAdd}
          >
            <Plus size={18} aria-hidden="true" />
          </button>
        )}
      </header>
      {meals.length === 0 ? (
        <p className={styles.slotEmpty}>{t('diet.empty')}</p>
      ) : (
        <ul className={styles.mealList}>
          {meals.map((m) => (
            <li key={m.id}>
              <MealRow meal={m} onOpen={() => onOpen(m)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
