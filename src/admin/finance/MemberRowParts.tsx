import { useTranslation } from 'react-i18next';
import { Badge } from '../../components/ui/ui';
import { formatInr } from '../../lib/money';
import type { MembershipSummary } from '@contract';
import { RenewalBadge, StateBadge, VoidBadge } from './MembershipBadges';

/** "Owes ₹500": the balance in words, so the badge never relies on colour. */
export function OwesBadge({ paise }: { paise: number }) {
  const { t, i18n } = useTranslation();
  if (paise <= 0) return null;
  return (
    <Badge tone="warning">{t('members.owes', { amount: formatInr(paise, i18n.language) })}</Badge>
  );
}

/** The state of a membership as the API computed it: Void, else Due, Overdue or Lapsed, else its state. */
export function MembershipStatus({ m }: { m: MembershipSummary }) {
  if (m.voided || m.state === 'void') return <VoidBadge />;
  return (
    <>
      <StateBadge state={m.state} />
      <RenewalBadge renewal={m.renewal} />
    </>
  );
}

/** "Ends Sat 9 Jan" plus "in 3 days" or "Ended 4 days ago", from the API's `daysLeft`. */
export function useEndsText() {
  const { t } = useTranslation();
  return (daysLeft: number) =>
    daysLeft === 0
      ? t('membership.endsToday')
      : daysLeft > 0
        ? t('membership.daysLeft', { count: daysLeft })
        : t('membership.daysAgo', { count: -daysLeft });
}
