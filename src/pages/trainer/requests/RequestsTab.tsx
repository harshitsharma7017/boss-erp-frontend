import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Loading } from '../../../components/Loading';
import { StatusBadge } from '../../../components/StatusBadge';
import { formatDay } from '../../../lib/dates';
import styles from './Requests.module.css';
import { useCancelRequest, useMyRequests } from './requestsQueries';

/** T2: the trainer's own requests with status, and cancel for pending ones. */
export function RequestsTab() {
  const { t, i18n } = useTranslation();
  const query = useMyRequests();
  const cancel = useCancelRequest();
  return (
    <div className={styles.page}>
      <h1>{t('nav.requests')}</h1>
      <Link to="/trainer/requests/new" className={styles.primary}>
        {t('requests.new')}
      </Link>
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('requests.loadError')}</p>}
      {query.data && query.data.requests.length === 0 && <p>{t('requests.empty')}</p>}
      <ul className={styles.list}>
        {query.data?.requests.map((r) => (
          <li key={r.id} className={styles.card}>
            <div className={styles.row}>
              <strong>
                {t('requests.forDay', {
                  type: t(`requests.types.${r.type}`),
                  day: formatDay(r.date, i18n.language, 'long'),
                })}
              </strong>
              <StatusBadge status={r.status} />
            </div>
            {r.swapWithName && <span>{t('requests.swapWith', { name: r.swapWithName })}</span>}
            <span className={styles.muted}>{r.reason}</span>
            {r.decisionNote && (
              <span className={styles.muted}>
                {t('requests.decisionNote', { note: r.decisionNote })}
              </span>
            )}
            {r.status === 'pending' && (
              <button
                type="button"
                className={styles.secondary}
                onClick={() => cancel.mutate(r.id)}
                disabled={cancel.isPending}
              >
                {t('requests.cancel')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
