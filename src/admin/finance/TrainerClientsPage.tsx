import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ClientLists } from '../../components/ClientLists';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Button, Card } from '../../components/ui/ui';
import { useTrainerClients, useTrainerLoad } from './financeQueries';
import styles from './Finance.module.css';

/** Owner and admin: one trainer's current and past clients, each past one with from and to. */
export function TrainerClientsPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const clients = useTrainerClients(id);
  const load = useTrainerLoad();
  const name = load.data?.trainers.find((x) => x.trainer.id === id)?.trainer.firstName;
  return (
    <Page
      title={name ? t('trainers.clientsOf', { name }) : t('trainers.clientsTitle')}
      backTo="/admin/trainers"
    >
      {clients.isPending && <Loading />}
      {clients.isError && (
        <Card className={`${styles.alert} ${styles.filters}`}>
          <p role="alert">
            {t(
              (clients.error as { status?: number }).status === 404
                ? 'finance.errors.trainer_not_found'
                : 'finance.loadError',
            )}
          </p>
          <Button onClick={() => void clients.refetch()}>{t('common.retry')}</Button>
        </Card>
      )}
      {clients.data && (
        <ClientLists
          data={clients.data}
          idPrefix="tc"
          linkTo={(memberId) => `/admin/members/${memberId}`}
        />
      )}
    </Page>
  );
}
