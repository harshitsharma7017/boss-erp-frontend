import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { TrainerClients } from '@contract';
import { ClientLists } from '../../../components/ClientLists';
import { Loading } from '../../../components/Loading';
import { Page } from '../../../components/ui/Page';
import { Button, Card } from '../../../components/ui/ui';
import { api } from '../../../lib/api';

/** A trainer's own clients (current and past): first name, plan, batch, dates and state. No money, no phone. */
export default function ClientsPage() {
  const { t } = useTranslation();
  const clients = useQuery({
    queryKey: ['trainer', 'clients'],
    queryFn: () => api<TrainerClients>('/trainer/clients'),
    retry: false,
  });
  return (
    <Page title={t('nav.clients')}>
      {clients.isPending && <Loading />}
      {clients.isError && (
        <Card pad>
          <p role="alert">{t('finance.loadError')}</p>
          <Button onClick={() => void clients.refetch()}>{t('common.retry')}</Button>
        </Card>
      )}
      {clients.data && <ClientLists data={clients.data} idPrefix="mc" />}
    </Page>
  );
}
