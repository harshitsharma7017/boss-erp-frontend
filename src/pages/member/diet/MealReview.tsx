import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import type { Meal } from '@contract';
import { Button } from '../../../components/ui/ui';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { dietErrorKey } from './dietErrors';
import { useDeleteMeal, useUpdateMeal } from './dietQueries';
import { MealEditor } from './MealEditor';
import styles from './Diet.module.css';

/** Step 3: check the AI estimate (or a draft opened from the diary). Save logs it, Discard deletes it. */
export function MealReview({ meal, onDone }: { meal: Meal; onDone: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateMeal();
  const remove = useDeleteMeal();
  const [error, setError] = useState<string | null>(null);
  const med = meal.photo?.variants.medium;
  const fail = (e: unknown) => setError(t(dietErrorKey(e)));

  return (
    <div className={styles.stack}>
      <div className={styles.notice} role="note">
        <Info size={16} aria-hidden="true" />
        <div>
          <p className={styles.noticeText}>{t('diet.add.reviewNotice')}</p>
          {meal.note && <p className={styles.noticeNote}>{meal.note}</p>}
        </div>
      </div>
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
      <MealEditor
        initialItems={meal.items}
        saveLabel={t('diet.editor.save')}
        saving={update.isPending || remove.isPending}
        error={error}
        onSave={(v) => {
          setError(null);
          update.mutate(
            {
              id: meal.id,
              body: {
                date: meal.date,
                slot: meal.slot,
                ...(meal.slot === 'custom' && meal.customLabel
                  ? { customLabel: meal.customLabel }
                  : {}),
                items: v.items,
              },
            },
            { onSuccess: onDone, onError: fail },
          );
        }}
      >
        <Button
          disabled={update.isPending || remove.isPending}
          onClick={() => {
            setError(null);
            remove.mutate(meal.id, { onSuccess: onDone, onError: fail });
          }}
        >
          {t('diet.editor.discard')}
        </Button>
      </MealEditor>
    </div>
  );
}
