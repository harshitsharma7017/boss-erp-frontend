import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import type { Meal } from '@contract';
import { Sheet } from '../../../components/Sheet';
import { Button } from '../../../components/ui/ui';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { formatDate } from '../../../lib/dates';
import { dietErrorKey } from './dietErrors';
import { useDeleteMeal, useUpdateMeal } from './dietQueries';
import { mealTitle } from './dietUi';
import { MealEditor } from './MealEditor';
import { MealReview } from './MealReview';
import styles from './Diet.module.css';

/** An existing meal: review a draft, edit a logged meal inside the 7-day window, or read and delete an older one. */
export function MealSheet({
  meal,
  today,
  editable,
  onClose,
}: {
  meal: Meal | undefined;
  today: string;
  editable: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const slotName = meal ? t(`diet.slots.${meal.slot}`) : '';
  return (
    <Sheet
      open={!!meal}
      onClose={onClose}
      tall
      title={meal ? mealTitle(meal, slotName) : t('diet.title')}
    >
      {meal &&
        (meal.status === 'draft' ? (
          <MealReview meal={meal} onDone={onClose} />
        ) : (
          <Logged meal={meal} today={today} editable={editable} onDone={onClose} />
        ))}
    </Sheet>
  );
}

function Logged({
  meal,
  today,
  editable,
  onDone,
}: {
  meal: Meal;
  today: string;
  editable: boolean;
  onDone: () => void;
}) {
  const { t, i18n } = useTranslation();
  const update = useUpdateMeal();
  const remove = useDeleteMeal();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const med = meal.photo?.variants.medium;
  const fail = (e: unknown) => setError(t(dietErrorKey(e)));
  const busy = update.isPending || remove.isPending;

  const del = confirming ? (
    <div className={styles.confirm} role="group" aria-label={t('diet.editor.delete')}>
      <p>{t('diet.editor.deleteConfirm')}</p>
      <Button
        variant="danger"
        disabled={busy}
        onClick={() => {
          setError(null);
          remove.mutate(meal.id, { onSuccess: onDone, onError: fail });
        }}
      >
        {t('diet.editor.deleteYes')}
      </Button>
      <Button onClick={() => setConfirming(false)}>{t('diet.editor.keep')}</Button>
    </div>
  ) : (
    <Button icon={Trash2} disabled={busy} onClick={() => setConfirming(true)}>
      {t('diet.editor.delete')}
    </Button>
  );

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        {formatDate(meal.date, i18n.language)} · {t(`diet.slots.${meal.slot}`)}
      </p>
      {med && meal.photo && (
        <img
          className={styles.photo}
          src={med.url}
          alt={t('diet.photoAlt', { slot: t(`diet.slots.${meal.slot}`) })}
          width={med.width}
          height={med.height}
          style={{ backgroundImage: `url(${blurhashToDataUrl(meal.photo.blurhash) ?? ''})` }}
        />
      )}
      {editable ? (
        <MealEditor
          initialItems={meal.items}
          when={{
            date: meal.date,
            slot: meal.slot,
            customLabel: meal.customLabel ?? '',
            today,
          }}
          saveLabel={t('diet.editor.save')}
          saving={busy}
          error={error}
          onSave={(v) => {
            setError(null);
            update.mutate(
              {
                id: meal.id,
                body: {
                  date: v.date,
                  slot: v.slot,
                  ...(v.slot === 'custom' ? { customLabel: v.customLabel } : {}),
                  items: v.items,
                },
              },
              { onSuccess: onDone, onError: fail },
            );
          }}
        >
          {del}
        </MealEditor>
      ) : (
        <>
          <ul className={styles.readList}>
            {meal.items.map((it, i) => (
              <li key={i}>
                <span>
                  {it.name}
                  {it.portion ? ` (${it.portion})` : ''}
                </span>
                <span className={styles.figure}>{t('diet.slotTotal', { kcal: it.kcal })}</span>
              </li>
            ))}
          </ul>
          <p className={styles.muted}>{t('diet.locked')}</p>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.actions}>{del}</div>
        </>
      )}
    </div>
  );
}
