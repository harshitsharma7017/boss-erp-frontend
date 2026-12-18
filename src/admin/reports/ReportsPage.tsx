import { useTranslation } from 'react-i18next';
import { Page } from '../../components/ui/Page';
import { FinanceTab } from './FinanceTab';

/** Owner only. Finance is the first report; Sales and Leads (phase D) join it as tabs. */
export function ReportsPage() {
  const { t } = useTranslation();
  return (
    <Page title={t('analytics.title')}>
      <FinanceTab />
    </Page>
  );
}
