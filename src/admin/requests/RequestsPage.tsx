import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RequestDto } from '@contract';
import { Loading } from '../../components/Loading';
import { DecisionSheet } from './DecisionSheet';
import { RequestCard } from './RequestCard';
import styles from './Requests.module.css';
import { usePendingRequests } from './requestsQueries';

/** A5: pending requests for the owner. */
export function RequestsPage() {
  const { t } = useTranslation();
  const query = usePendingRequests();
  const [selected, setSelected] = useState<RequestDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className={styles.page}>
      <h1>{t('requests.admin.title')}</h1>
      <p role="status" className={styles.message}>
        {message}
      </p>
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('requests.loadError')}</p>}
      {query.data?.requests.length === 0 && <p>{t('requests.admin.none')}</p>}
      <ul className={styles.list}>
        {query.data?.requests.map((r) => (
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
    </div>
  );
}
