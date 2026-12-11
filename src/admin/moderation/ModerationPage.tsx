import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import type { AdminReport } from '@contract';
import { Page } from '../../components/ui/Page';
import { Button, Card, EmptyState, Tabs } from '../../components/ui/ui';
import { ReportActionSheet, type ReviewMode } from './ReportActionSheet';
import { ReportRow } from './ReportRow';
import { useReports, type ReportTab } from './moderationQueries';
import styles from './Moderation.module.css';

/** `/admin/moderation`: member reports for owner and admin. Open reports are oldest first. */
export function ModerationPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<ReportTab>('open');
  const query = useReports(tab);
  const [selected, setSelected] = useState<{ report: AdminReport; mode: ReviewMode } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const reports = query.data?.pages.flatMap((p) => p.reports) ?? [];

  return (
    <Page icon={ShieldAlert} title={t('moderation.title')} subtitle={t('moderation.subtitle')}>
      <Tabs<ReportTab>
        label={t('moderation.tabsLabel')}
        idPrefix="moderation"
        value={tab}
        onChange={(v) => {
          setMessage(null);
          setTab(v);
        }}
        items={[
          { id: 'open', label: t('moderation.tabs.open') },
          { id: 'actioned', label: t('moderation.tabs.actioned') },
          { id: 'dismissed', label: t('moderation.tabs.dismissed') },
        ]}
      />
      <p role="status" className={styles.hint}>
        {message}
      </p>
      <div role="tabpanel" id="moderation-panel" aria-labelledby={`moderation-tab-${tab}`}>
        {query.isPending && (
          <Card>
            <EmptyState title={t('app.loading')} />
          </Card>
        )}
        {query.isError && (
          <Card>
            <EmptyState icon={ShieldAlert} title={t('moderation.loadError')}>
              <Button onClick={() => void query.refetch()}>{t('common.retry')}</Button>
            </EmptyState>
          </Card>
        )}
        {query.data && reports.length === 0 && (
          <Card>
            <EmptyState icon={ShieldAlert} title={t(`moderation.empty.${tab}`)} />
          </Card>
        )}
        {reports.length > 0 && (
          <ul className={styles.list}>
            {reports.map((r) => (
              <ReportRow
                key={r.id}
                report={r}
                onDismiss={() => setSelected({ report: r, mode: 'dismiss' })}
                onAction={() => setSelected({ report: r, mode: 'action' })}
              />
            ))}
          </ul>
        )}
        {query.hasNextPage && (
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {t('moderation.loadMore')}
          </Button>
        )}
      </div>
      <ReportActionSheet
        report={selected?.report ?? null}
        mode={selected?.mode ?? 'dismiss'}
        onClose={() => setSelected(null)}
        onDone={setMessage}
      />
    </Page>
  );
}
