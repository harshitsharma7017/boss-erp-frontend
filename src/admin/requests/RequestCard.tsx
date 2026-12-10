import { useTranslation } from 'react-i18next';
import type { RequestDto } from '@contract';
import { StatusBadge } from '../../components/StatusBadge';
import { Avatar, Badge, Button, Card } from '../../components/ui/ui';
import { formatDay } from '../../lib/dates';
import styles from './Requests.module.css';

/** One request. Approve and Decline both open the decision sheet (impact preview first). */
export function RequestCard({
  request,
  onReview,
}: {
  request: RequestDto;
  onReview: (r: RequestDto) => void;
}) {
  const { t, i18n } = useTranslation();
  const pending = request.status === 'pending';
  const label = t('requests.forDay', {
    type: t(`requests.types.${request.type}`),
    day: formatDay(request.date, i18n.language, 'long'),
  });
  const full = `${request.trainerName}, ${label}`;
  return (
    <Card as="li" className={`${styles.card} ${pending ? styles.cardPending : ''}`}>
      <Avatar name={request.trainerName} large />
      <div className={styles.cardBody}>
        <div className={styles.cardTitle}>
          <strong>{request.trainerName}</strong>
          <Badge tone={request.type === 'swap' ? 'info' : 'neutral'}>
            {t(`requests.types.${request.type}`)}
          </Badge>
          <StatusBadge status={request.status} />
        </div>
        <span className={styles.what}>
          {formatDay(request.date, i18n.language, 'long')}
          {request.swapWithName && ` ${t('requests.swapWith', { name: request.swapWithName })}`}
        </span>
        <span className={styles.muted}>
          {t('requests.requestedOn', {
            date: formatDay(request.createdAt.slice(0, 10), i18n.language, 'long'),
          })}{' '}
          • {t('requests.admin.reason', { reason: request.reason })}
          {request.decisionNote &&
            ` • ${t('requests.decisionNote', { note: request.decisionNote })}`}
        </span>
      </div>
      {pending && (
        <div className={styles.cardActions}>
          <Button
            variant="primary"
            onClick={() => onReview(request)}
            aria-label={`${t('requests.admin.approve')}: ${full}`}
          >
            {t('requests.admin.approve')}
          </Button>
          <Button
            onClick={() => onReview(request)}
            aria-label={`${t('requests.admin.decline')}: ${full}`}
          >
            {t('requests.admin.decline')}
          </Button>
        </div>
      )}
    </Card>
  );
}
