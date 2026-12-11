import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import type { BuddyMe } from '@contract';
import { Card, EmptyState } from '../../../components/ui/ui';

/** Shown instead of Gym Buddy when the member cannot opt in; the reason comes from the API. */
export function EligibilityNotice({
  reason,
}: {
  reason: NonNullable<BuddyMe['eligibility']['reason']>;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <EmptyState icon={ShieldAlert} title={t('buddy.ineligible.title')}>
        {t(`buddy.ineligible.${reason}`)}
      </EmptyState>
    </Card>
  );
}
