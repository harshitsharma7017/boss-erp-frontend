import { useTranslation } from 'react-i18next';
import type { ContentStatus } from '@contract';
import { Badge, type Tone } from '../../components/ui/ui';

const TONES: Record<ContentStatus, Tone> = {
  published: 'success',
  hidden: 'warning',
  deleted: 'critical',
  removed: 'neutral',
};

/** Status as text, so colour is never the only signal. */
export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  const { t } = useTranslation();
  return <Badge tone={TONES[status]}>{t(`community.status.${status}`)}</Badge>;
}
