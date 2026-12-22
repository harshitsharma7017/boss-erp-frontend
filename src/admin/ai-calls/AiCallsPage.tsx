import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Page } from '../../components/ui/Page';
import { Tabs, type TabItem } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { useCallStatus } from './aiCallQueries';
import { CallsTab } from './CallsTab';
import { SettingsTab } from './SettingsTab';
import styles from './AiCalls.module.css';

type TabId = 'calls' | 'settings';

/** The AI receptionist: the call log (owner and admin) and its settings (owner). */
export default function AiCallsPage() {
  const { t } = useTranslation('preview');
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const owner = user?.role === 'owner';
  const status = useCallStatus().data;
  const tab: TabId = owner && params.get('tab') === 'settings' ? 'settings' : 'calls';
  const items: TabItem<TabId>[] = [
    { id: 'calls', label: t('aiCalls.tabs.calls') },
    { id: 'settings', label: t('aiCalls.tabs.settings') },
  ];
  return (
    <Page title={t('aiCalls.title')}>
      <div className={styles.page}>
        <p className={styles.sub}>{t('aiCalls.intro')}</p>
        {status && (
          <p className={styles.note}>
            {t(
              status.live
                ? 'aiCalls.status.live'
                : status.configured
                  ? 'aiCalls.status.off'
                  : 'aiCalls.status.notConfigured',
            )}
          </p>
        )}
        {owner && (
          <Tabs
            items={items}
            value={tab}
            onChange={(id) => setParams(id === 'calls' ? {} : { tab: id }, { replace: true })}
            label={t('aiCalls.tabsLabel')}
            idPrefix="aicalls"
          />
        )}
        <div
          role={owner ? 'tabpanel' : undefined}
          id="aicalls-panel"
          aria-labelledby={owner ? `aicalls-tab-${tab}` : undefined}
          className={styles.page}
        >
          {tab === 'calls' ? <CallsTab /> : <SettingsTab />}
        </div>
      </div>
    </Page>
  );
}
