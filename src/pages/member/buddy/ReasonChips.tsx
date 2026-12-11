import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import type { BuddyReasonDto } from '@contract';
import { reasonLabel } from './buddyLabels';
import styles from './Cards.module.css';

/** Why a member fits: an icon plus text, never colour alone. */
export function ReasonChips({ reasons }: { reasons: BuddyReasonDto[] }) {
  const { t, i18n } = useTranslation();
  if (reasons.length === 0) return null;
  return (
    <ul className={styles.chips} aria-label={t('buddy.topMatch.reasons')}>
      {reasons.map((r) => (
        <li key={r.code} className={styles.chip}>
          <Check size={12} aria-hidden="true" />
          {reasonLabel(t, r, i18n.language)}
        </li>
      ))}
    </ul>
  );
}
