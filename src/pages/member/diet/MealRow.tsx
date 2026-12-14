import { useTranslation } from 'react-i18next';
import type { Meal } from '@contract';
import { Badge } from '../../../components/ui/ui';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { SLOT_ICON } from './dietUi';
import styles from './Diet.module.css';

/** One meal as a button that opens its sheet: photo or slot icon, item names, kcal and a status badge. */
export function MealRow({ meal, onOpen }: { meal: Meal; onOpen: () => void }) {
  const { t, i18n } = useTranslation();
  const nf = new Intl.NumberFormat(i18n.language);
  const Icon = SLOT_ICON[meal.slot];
  const thumb = meal.photo?.variants.thumb;
  const draft = meal.status === 'draft';
  return (
    <button type="button" className={styles.mealRow} onClick={onOpen}>
      {thumb && meal.photo ? (
        <img
          className={styles.thumb}
          src={thumb.url}
          alt=""
          width={56}
          height={56}
          loading="lazy"
          decoding="async"
          style={{ backgroundImage: `url(${blurhashToDataUrl(meal.photo.blurhash) ?? ''})` }}
        />
      ) : (
        <span className={styles.tile} aria-hidden="true">
          <Icon size={22} />
        </span>
      )}
      <span className={styles.mealText}>
        {meal.slot === 'custom' && meal.customLabel && (
          <span className={styles.mealLabel}>{meal.customLabel}</span>
        )}
        <span className={styles.mealItems}>{meal.items.map((i) => i.name).join(', ')}</span>
        <span className={styles.mealMeta}>
          {draft ? (
            <Badge tone="warning">{t('diet.draft')}</Badge>
          ) : meal.source !== 'manual' ? (
            <Badge>{t(`diet.source.${meal.source}`)}</Badge>
          ) : null}
        </span>
      </span>
      <span className={`${styles.mealKcal} ${styles.figure}`}>
        {nf.format(meal.totals.kcal)}
        <span className={styles.mealUnit}> {t('diet.kcal')}</span>
      </span>
    </button>
  );
}
