import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Button, Tabs, type TabItem } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { SampleTag } from '../../preview/ui/SampleTag';
import { STAFF, TASK_PEOPLE, sampleViewer } from './demoData';
import { TasksTab } from './TasksTab';
import styles from './Team.module.css';

type TabId = 'tasks';

/**
 * Owner and admin: the team's tasks (and, with the next commits, staff targets, KPI targets and "my targets").
 * Sample data in this preview; the tab is `?tab=`.
 */
export default function TeamPage() {
  const { t } = useTranslation('preview');
  const { user } = useAuth();
  const role = user?.role === 'owner' ? 'owner' : 'admin';
  const viewer = sampleViewer(role);
  const [params, setParams] = useSearchParams();
  const tabs: TabId[] = ['tasks'];
  const asked = params.get('tab');
  const tab = tabs.find((x) => x === asked) ?? tabs[0]!;
  const [adding, setAdding] = useState(false);
  // An admin can give tasks to themself and the trainers only; the owner to anyone.
  const people =
    role === 'owner' ? TASK_PEOPLE : [STAFF[0]!, ...STAFF.filter((p) => p.role === 'trainer')];
  const items: TabItem<TabId>[] = tabs.map((id) => ({ id, label: t(`team.tabs.${id}`) }));

  return (
    <Page
      title={t('team.title')}
      actions={
        <Button variant="primary" icon={Plus} compact onClick={() => setAdding(true)}>
          {t('team.tasks.new')}
        </Button>
      }
    >
      <div className={styles.page}>
        <div>
          <SampleTag />
        </div>
        {tabs.length > 1 && (
          <Tabs
            items={items}
            value={tab}
            onChange={(id) => setParams({ tab: id }, { replace: true })}
            label={t('team.tabsLabel')}
            idPrefix="team"
          />
        )}
        <div
          role={tabs.length > 1 ? 'tabpanel' : undefined}
          id="team-panel"
          aria-labelledby={tabs.length > 1 ? `team-tab-${tab}` : undefined}
          className={styles.page}
        >
          <TasksTab
            viewer={viewer}
            people={people}
            adding={adding}
            onAddClose={() => setAdding(false)}
          />
        </div>
      </div>
    </Page>
  );
}
