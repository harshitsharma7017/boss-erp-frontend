import { useTranslation } from 'react-i18next';
import type { RequestDto } from '@contract';
import { formatDay } from '../../lib/dates';
import styles from './Requests.module.css';

export function RequestCard({
  request,
  onReview,
}: {
  request: RequestDto;
  onReview: (r: RequestDto, opener: HTMLElement) => void;
}) {
  const { t, i18n } = useTranslation();
  const label = t('requests.forDay', {
    type: t(`requests.types.${request.type}`),
    day: formatDay(request.date, i18n.language, 'long'),
  });
  return (
    <li className={styles.card}>
      <strong>{request.trainerName}</strong>
      <span>
        {label}
        {request.swapWithName && ` ${t('requests.swapWith', { name: request.swapWithName })}`}
      </span>
      <span className={styles.muted}>{request.reason}</span>
      <button
        type="button"
        className={styles.primary}
        onClick={(e) => onReview(request, e.currentTarget)}
      >
        {t('requests.admin.review')}
        <span className={styles.srOnly}>
          : {request.trainerName}, {label}
        </span>
      </button>
    </li>
  );
}
