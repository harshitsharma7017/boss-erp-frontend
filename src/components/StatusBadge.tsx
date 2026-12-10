import { useTranslation } from 'react-i18next';
import { Badge, type Tone } from './ui/Badge';

export type BadgeStatus =
  'pending' | 'approved' | 'declined' | 'cancelled' | 'on_time' | 'late' | 'missed' | 'not_yet';

const TONE: Record<BadgeStatus, Tone> = {
  approved: 'success',
  on_time: 'success',
  pending: 'warning',
  late: 'warning',
  declined: 'error',
  missed: 'error',
  cancelled: 'neutral',
  not_yet: 'neutral',
};

/** Status as dot plus text on a semantic tone, so colour is never the only signal. */
export function StatusBadge({ status }: { status: BadgeStatus }) {
  const { t } = useTranslation();
  return (
    <Badge tone={TONE[status]} dot>
      {t(`status.${status}`)}
    </Badge>
  );
}
