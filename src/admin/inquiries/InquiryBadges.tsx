import { useTranslation } from 'react-i18next';
import { AlertTriangle, Clock } from 'lucide-react';
import type { InquiryDueState, InquiryStatus } from '@contract';
import { Badge } from '../../components/ui/ui';

/** Overdue and Today in words, with an icon as an extra (never colour alone). */
export function DueBadge({ due }: { due: InquiryDueState | null }) {
  const { t } = useTranslation();
  if (!due) return null;
  const Icon = due === 'overdue' ? AlertTriangle : Clock;
  return (
    <Badge tone={due === 'overdue' ? 'critical' : 'warning'}>
      <Icon size={12} aria-hidden="true" />
      {t(`inquiries.due.${due}`)}
    </Badge>
  );
}

export function InquiryStatusBadge({ status }: { status: InquiryStatus }) {
  const { t } = useTranslation();
  const tone = status === 'enrolled' ? 'success' : status === 'lost' ? 'dark' : 'neutral';
  return <Badge tone={tone}>{t(`inquiries.status.${status}`)}</Badge>;
}
