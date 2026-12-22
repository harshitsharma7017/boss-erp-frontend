import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { PublicUser } from '@contract';
import { Plus } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Button, Tabs, type TabItem } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { KpiTargetsTab } from './KpiTargetsTab';
import { MyTargetsTab } from './MyTargetsTab';
import { StaffTargetsTab } from './StaffTargetsTab';
import { TasksTab } from './TasksTab';
import { useStaffPeople } from './teamQueries';
import styles from './Team.module.css';

type TabId = 'tasks' | 'targets' | 'kpi' | 'mine';

/** Owner and admin: the team's tasks, and staff and KPI targets (owner) or "my targets" (admin). Tab is `?tab=`. */
export default function TeamPage() {
  const { t } = useTranslation('preview');
  const { user } = useAuth();
  const role = user?.role === 'owner' ? 'owner' : 'admin';
  const viewer: PublicUser = { id: user?.id ?? '', firstName: user?.firstName ?? '', role };
  const staff = useStaffPeople().data ?? [];
  const [params, setParams] = useSearchParams();
  // Owner: Tasks, Staff targets, KPI targets. Admin: Tasks, My targets.
  const tabs: TabId[] = role === 'owner' ? ['tasks', 'targets', 'kpi'] : ['tasks', 'mine'];
  const asked = params.get('tab');
  const tab = tabs.find((x) => x === asked) ?? tabs[0]!;
  const [adding, setAdding] = useState<'task' | 'target' | null>(null);
  // An admin can give tasks to themself and the trainers only; the owner to anyone.
  const people =
    role === 'owner'
      ? staff
      : [viewer, ...staff.filter((p) => p.role === 'trainer' && p.id !== viewer.id)];
  const items: TabItem<TabId>[] = tabs.map((id) => ({ id, label: t(`team.tabs.${id}`) }));

  return (
    <Page
      title={t('team.title')}
      actions={
        tab === 'tasks' ? (
          <Button variant="primary" icon={Plus} compact onClick={() => setAdding('task')}>
            {t('team.tasks.new')}
          </Button>
        ) : tab === 'targets' ? (
          <Button variant="primary" icon={Plus} compact onClick={() => setAdding('target')}>
            {t('team.targets.add')}
          </Button>
        ) : undefined
      }
    >
      <div className={styles.page}>
        <Tabs
          items={items}
          value={tab}
          onChange={(id) => setParams({ tab: id }, { replace: true })}
          label={t('team.tabsLabel')}
          idPrefix="team"
        />
        <div
          role="tabpanel"
          id="team-panel"
          aria-labelledby={`team-tab-${tab}`}
          className={styles.page}
        >
          {tab === 'tasks' && (
            <TasksTab
              viewer={viewer}
              people={people}
              adding={adding === 'task'}
              onAddClose={() => setAdding(null)}
            />
          )}
          {tab === 'targets' && (
            <StaffTargetsTab
              staff={staff.filter((p) => p.role === 'admin' || p.role === 'trainer')}
              adding={adding === 'target'}
              onAddClose={() => setAdding(null)}
            />
          )}
          {tab === 'kpi' && <KpiTargetsTab />}
          {tab === 'mine' && <MyTargetsTab />}
        </div>
      </div>
    </Page>
  );
}
