import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Inbox } from 'lucide-react';
import type { RequestDto } from '@contract';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageBody, PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { SegmentedTabs } from '../../components/ui/Tabs';
import { DecisionSheet } from './DecisionSheet';
import { RequestsTable } from './RequestsTable';
import { useDecidedRequests, usePendingRequests } from './requestsQueries';
import styles from './Requests.module.css';

type Tab = 'pending' | 'decided';

/** A5: pending and decided requests for the owner. */
export function RequestsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('pending');
  const pending = usePendingRequests();
  const decided = useDecidedRequests(tab === 'decided');
  const [selected, setSelected] = useState<RequestDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const active = tab === 'pending' ? pending : decided;
  const list = tab === 'pending' ? (pending.data?.requests ?? []) : decided.requests;
  const loading = active.isPending;

  return (
    <>
      <PageHeader
        title={t('requests.admin.title')}
        subtitle={t('requests.admin.subtitle', { count: pending.data?.requests.length ?? 0 })}
      />
      <PageBody>
        <div>
          <SegmentedTabs
            label={t('requests.admin.title')}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'pending', label: t('status.pending') },
              { value: 'decided', label: t('requests.admin.decided') },
            ]}
          />
        </div>
        <p role="status" className={message ? styles.message : 'sr-only'}>
          {message}
        </p>
        {loading && <Skeleton rows={3} height={56} />}
        {active.isError && (
          <ErrorState message={t('requests.loadError')} onRetry={() => void active.refetch()} />
        )}
        {!loading && !active.isError && list.length === 0 && (
          <EmptyState
            icon={Inbox}
            title={tab === 'pending' ? t('requests.admin.none') : t('requests.admin.noneDecided')}
          />
        )}
        {list.length > 0 && (
          <RequestsTable requests={list} onDecide={tab === 'pending' ? setSelected : undefined} />
        )}
        <DecisionSheet
          request={selected}
          onClose={() => setSelected(null)}
          onDone={(kind) => {
            setSelected(null);
            setMessage(t(`requests.admin.${kind}`));
          }}
        />
      </PageBody>
    </>
  );
}
