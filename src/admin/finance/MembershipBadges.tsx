import { useTranslation } from 'react-i18next';
import { AlertTriangle, Ban, CircleCheck, Clock, Hourglass } from 'lucide-react';
import type { MembershipState, RenewalState } from '@contract';
import { Badge, type Tone } from '../../components/ui/ui';

const STATE_ICON = { upcoming: Hourglass, active: CircleCheck, expired: Clock, void: Ban } as const;
const STATE_TONE: Record<MembershipState, Tone> = {
  upcoming: 'neutral',
  active: 'success',
  expired: 'neutral',
  void: 'dark',
};

/** Upcoming, Active, Ended or Void, in words with an icon as an extra (never colour alone). */
export function StateBadge({ state }: { state: MembershipState }) {
  const { t } = useTranslation();
  const Icon = STATE_ICON[state];
  return (
    <Badge tone={STATE_TONE[state]}>
      <Icon size={12} aria-hidden="true" />
      {t(`membership.state.${state}`)}
    </Badge>
  );
}

/** Due, Overdue or Lapsed, as computed by the API; nothing when the membership is not up for renewal. */
export function RenewalBadge({ renewal }: { renewal: RenewalState | null }) {
  const { t } = useTranslation();
  if (!renewal) return null;
  return (
    <Badge tone={renewal === 'due' ? 'warning' : 'critical'}>
      <AlertTriangle size={12} aria-hidden="true" />
      {t(`membership.renewal.${renewal}`)}
    </Badge>
  );
}

/** "Due ₹500" style balance badge text is built by callers; this is the shared Void marker. */
export function VoidBadge() {
  const { t } = useTranslation();
  return (
    <Badge tone="dark">
      <Ban size={12} aria-hidden="true" />
      {t('membership.state.void')}
    </Badge>
  );
}
