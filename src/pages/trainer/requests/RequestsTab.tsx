import { useTranslation } from 'react-i18next';
import { Loading } from '../../../components/Loading';
import { ArrowLeftRight, Plus } from 'lucide-react';
import { StatusBadge } from '../../../components/StatusBadge';
import { Page } from '../../../components/ui/Page';
import { Badge, Button, Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { formatDay } from '../../../lib/dates';
import styles from './Requests.module.css';
import { useCancelRequest, useMyRequests } from './requestsQueries';

/** T2: the trainer's own requests with status, and cancel for pending ones. */
export function RequestsTab() {
  const { t, i18n } = useTranslation();
  const query = useMyRequests();
  const cancel = useCancelRequest();
  return (
    <Page
      icon={ArrowLeftRight}
      title={t('nav.requests')}
      subtitle={t('requests.mine')}
      actions={
        <LinkButton to="/trainer/requests/new" variant="primary" icon={Plus} compact>
          {t('requests.new')}
        </LinkButton>
      }
    >
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('requests.loadError')}</p>}
      {query.data && query.data.requests.length === 0 && (
        <Card>
          <EmptyState icon={ArrowLeftRight} title={t('requests.empty')} />
        </Card>
      )}
      <ul className={styles.list}>
        {query.data?.requests.map((r) => (
          <Card as="li" key={r.id} className={styles.card}>
            <div className={styles.row}>
              <strong>
                {t('requests.forDay', {
                  type: t(`requests.types.${r.type}`),
                  day: formatDay(r.date, i18n.language, 'long'),
                })}
              </strong>
              <StatusBadge status={r.status} />
            </div>
            {r.swapWithName && (
              <Badge tone="info">{t('requests.swapWith', { name: r.swapWithName })}</Badge>
            )}
            <span className={styles.muted}>{r.reason}</span>
            {r.decisionNote && (
              <span className={styles.muted}>
                {t('requests.decisionNote', { note: r.decisionNote })}
              </span>
            )}
            {r.status === 'pending' && (
              <Button
                size="sm"
                className={styles.cancel}
                onClick={() => cancel.mutate(r.id)}
                disabled={cancel.isPending}
              >
                {t('requests.cancel')}
              </Button>
            )}
          </Card>
        ))}
      </ul>
    </Page>
  );
}
