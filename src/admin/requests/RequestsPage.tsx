import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight } from 'lucide-react';
import type { RequestDto } from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Badge, Card, EmptyState, Tabs } from '../../components/ui/ui';
import { DecisionSheet } from './DecisionSheet';
import { RequestCard } from './RequestCard';
import styles from './Requests.module.css';
import { useHistory, usePendingRequests } from './requestsQueries';

type Tab = 'pending' | 'swap' | 'day_off' | 'history';

/** A5: swap and day-off requests for the owner. Deciding always goes through the decision sheet. */
export function RequestsPage() {
  const { t } = useTranslation();
  const query = usePendingRequests();
  const [tab, setTab] = useState<Tab>('pending');
  const history = useHistory(tab === 'history');
  const [selected, setSelected] = useState<RequestDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const pending = query.data?.requests ?? [];
  const shown =
    tab === 'history'
      ? history.requests
      : tab === 'pending'
        ? pending
        : pending.filter((r) => r.type === tab);
  const loading = tab === 'history' ? history.isPending : query.isPending;
  const failed = tab === 'history' ? history.isError : query.isError;

  return (
    <Page
      icon={ArrowLeftRight}
      title={t('requests.admin.title')}
      subtitle={t('requests.admin.subtitle')}
      badge={
        pending.length > 0 && (
          <Badge tone="warning">
            {t('requests.admin.pendingBadge', { count: pending.length })}
          </Badge>
        )
      }
    >
      <Tabs<Tab>
        label={t('requests.admin.title')}
        value={tab}
        onChange={setTab}
        items={[
          { id: 'pending', label: t('requests.admin.tabPending', { count: pending.length }) },
          { id: 'swap', label: t('requests.admin.tabSwap') },
          { id: 'day_off', label: t('requests.admin.tabDayOff') },
          { id: 'history', label: t('requests.admin.tabHistory') },
        ]}
      />
      <p role="status" className={styles.message}>
        {message}
      </p>
      {loading && <Loading />}
      {failed && <p role="alert">{t('requests.loadError')}</p>}
      {!loading && !failed && shown.length === 0 && (
        <Card>
          <EmptyState
            icon={ArrowLeftRight}
            title={t(tab === 'history' ? 'requests.admin.noHistory' : 'requests.admin.none')}
          />
        </Card>
      )}
      <ul className={styles.list}>
        {shown.map((r) => (
          <RequestCard key={r.id} request={r} onReview={(req) => setSelected(req)} />
        ))}
      </ul>
      <DecisionSheet
        request={selected}
        onClose={() => setSelected(null)}
        onDone={(kind) => {
          setSelected(null);
          setMessage(t(`requests.admin.${kind}`));
        }}
      />
    </Page>
  );
}
