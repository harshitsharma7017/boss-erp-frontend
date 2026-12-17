import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Button, Card } from '../../components/ui/ui';
import { ReceiptView } from './ReceiptView';
import { useReceipt } from './financeQueries';
import styles from './Finance.module.css';

/** A receipt for staff (owner or admin), a sub-page of Payments. Members use their own page. */
export function ReceiptPage({
  scope = 'admin',
  backTo = '/admin/payments',
}: {
  scope?: 'admin' | 'member';
  backTo?: string;
}) {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const receipt = useReceipt(id, scope);
  return (
    <Page title={t('payments.receipt.title')} backTo={backTo}>
      {receipt.isPending && <Loading />}
      {receipt.isError && (
        <Card className={`${styles.alert} ${styles.filters}`}>
          <p role="alert">{t('payments.receipt.notFound')}</p>
          <Button onClick={() => void receipt.refetch()}>{t('common.retry')}</Button>
        </Card>
      )}
      {receipt.data && <ReceiptView receipt={receipt.data} />}
    </Page>
  );
}
