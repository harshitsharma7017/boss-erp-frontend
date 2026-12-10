import { useTranslation } from 'react-i18next';
import { Inbox, Plus } from 'lucide-react';
import { StatusBadge } from '../../../components/StatusBadge';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { PageBody, PageHeader } from '../../../components/ui/PageHeader';
import { Skeleton } from '../../../components/ui/Skeleton';
import { formatDay } from '../../../lib/dates';
import styles from './Requests.module.css';
import { useCancelRequest, useMyRequests } from './requestsQueries';

/** T2: the trainer's own requests with status, and cancel for pending ones. */
export function RequestsTab() {
  const { t, i18n } = useTranslation();
  const query = useMyRequests();
  const cancel = useCancelRequest();
  return (
    <>
      <PageHeader
        title={t('nav.swapDayOff')}
        actions={
          <Button variant="primary" icon={Plus} to="/trainer/requests/new">
            {t('requests.new')}
          </Button>
        }
      />
      <PageBody>
        {query.isPending && <Skeleton rows={3} height={80} />}
        {query.isError && (
          <ErrorState message={t('requests.loadError')} onRetry={() => void query.refetch()} />
        )}
        {query.data && query.data.requests.length === 0 && (
          <EmptyState icon={Inbox} title={t('requests.empty')} />
        )}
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
                <span className={styles.badges}>
                  <Badge tone={r.type === 'swap' ? 'info' : 'tertiary'}>
                    {t(`requests.types.${r.type}`)}
                  </Badge>
                  <StatusBadge status={r.status} />
                </span>
              </div>
              {r.swapWithName && <span>{t('requests.swapWith', { name: r.swapWithName })}</span>}
              <span className={styles.muted}>{r.reason}</span>
              {r.decisionNote && (
                <span className={styles.muted}>
                  {t('requests.decisionNote', { note: r.decisionNote })}
                </span>
              )}
              {r.status === 'pending' && (
                <Button size="sm" onClick={() => cancel.mutate(r.id)} disabled={cancel.isPending}>
                  {t('requests.cancel')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </PageBody>
    </>
  );
}
