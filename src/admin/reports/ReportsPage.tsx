import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Page } from '../../components/ui/Page';
import { Tabs } from '../../components/ui/ui';
import fin from '../finance/Finance.module.css';
import { FinanceTab } from './FinanceTab';
import { LeadsTab } from './LeadsTab';
import { SalesTab } from './SalesTab';

const TABS = ['finance', 'sales', 'leads'] as const;
type ReportTab = (typeof TABS)[number];

/**
 * Owner only (the route is behind `RequireRole`). The tab is in the address (`?tab=`, Finance when
 * absent) and the month range (`?from=&to=`) carries across tabs.
 */
export function ReportsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab: ReportTab = TABS.find((x) => x === params.get('tab')) ?? 'finance';
  const select = (next: ReportTab) =>
    setParams(
      (prev) => {
        const q = new URLSearchParams(prev);
        if (next === 'finance') q.delete('tab');
        else q.set('tab', next);
        return q;
      },
      { replace: true },
    );
  return (
    <Page title={t('analytics.title')}>
      <Tabs<ReportTab>
        label={t('analytics.tabsLabel')}
        idPrefix="reports"
        items={TABS.map((id) => ({ id, label: t(`analytics.${id}.tab`) }))}
        value={tab}
        onChange={select}
      />
      <div
        id="reports-panel"
        role="tabpanel"
        aria-labelledby={`reports-tab-${tab}`}
        className={fin.panel}
      >
        {tab === 'finance' && <FinanceTab />}
        {tab === 'sales' && <SalesTab />}
        {tab === 'leads' && <LeadsTab />}
      </div>
    </Page>
  );
}
