import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import type { PublicUser } from '@contract';
import { Badge, Button, Card, SelectField, Tabs, type TabItem } from '../../components/ui/ui';
import { formatDate, todayIst } from '../../lib/dates';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { StatusNote } from '../../preview/ui/forms';
import { TASK_STATUSES, type Task, type TaskStatus } from '../../preview/types/team';
import { DeleteTaskSheet, TaskSheet } from './TaskSheets';
import {
  useCreateTask,
  useDeleteTask,
  useMoveTask,
  useTeamTasks,
  useUpdateTask,
} from './teamQueries';
import styles from './Team.module.css';

function TaskCard({
  task,
  mine,
  onMove,
  onEdit,
  onDelete,
}: {
  task: Task;
  mine: boolean;
  onMove: (status: TaskStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t, i18n } = useTranslation('preview');
  const today = todayIst();
  const due = task.dueOn
    ? task.dueOn === today
      ? t('team.tasks.dueToday')
      : t('team.tasks.due', { date: formatDate(task.dueOn, i18n.language) })
    : t('team.tasks.noDue');
  return (
    <li>
      <Card className={styles.card}>
        <h3 className={styles.cardTitle}>{task.title}</h3>
        {task.note && <p className={styles.note}>{task.note}</p>}
        <div className={styles.meta}>
          <span>{t('team.tasks.assignedTo', { name: task.assignee.firstName })}</span>
          {task.status === 'done' && task.doneAt ? (
            <span>
              {t('team.tasks.doneOn', {
                date: formatDate(task.doneAt.slice(0, 10), i18n.language),
              })}
            </span>
          ) : (
            <span>{due}</span>
          )}
          {task.overdue && task.status !== 'done' && (
            <Badge tone="critical">
              <AlertTriangle size={12} aria-hidden="true" />
              {t('team.tasks.overdue')}
            </Badge>
          )}
        </div>
        <div className={styles.controls}>
          <SelectField
            label={t('team.tasks.moveLabel', { title: task.title })}
            value=""
            onChange={(e) => e.target.value && onMove(e.target.value as TaskStatus)}
          >
            <option value="">{t('team.tasks.moveTo')}</option>
            {TASK_STATUSES.filter((s) => s !== task.status).map((s) => (
              <option key={s} value={s}>
                {t(`team.tasks.columns.${s}`)}
              </option>
            ))}
          </SelectField>
          {mine && (
            <>
              <Button
                size="sm"
                aria-label={t('team.tasks.editLabel', { title: task.title })}
                onClick={onEdit}
              >
                {t('team.tasks.edit')}
              </Button>
              <Button
                size="sm"
                aria-label={t('team.tasks.deleteLabel', { title: task.title })}
                onClick={onDelete}
              >
                {t('team.tasks.delete')}
              </Button>
            </>
          )}
        </div>
      </Card>
    </li>
  );
}

/** The task board: three columns on a wide screen, tabs on a phone. */
export function TasksTab({
  viewer,
  people,
  adding,
  onAddClose,
}: {
  viewer: PublicUser;
  people: PublicUser[];
  adding: boolean;
  onAddClose: () => void;
}) {
  const { t } = useTranslation('preview');
  const wide = useMediaQuery('(min-width: 768px)');
  const tasks = useTeamTasks().data ?? [];
  const create = useCreateTask(viewer.id);
  const update = useUpdateTask();
  const move = useMoveTask();
  const remove = useDeleteTask();
  const [status, setStatus] = useState<TaskStatus>('plan');
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const by = (s: TaskStatus) => tasks.filter((x) => x.status === s);
  const list = (s: TaskStatus) =>
    by(s).length === 0 ? (
      <p className={styles.empty}>{t('team.tasks.empty')}</p>
    ) : (
      <ul className={styles.list}>
        {by(s).map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            mine={task.createdBy.id === viewer.id}
            onMove={(next) => {
              move.mutate({ id: task.id, status: next });
              setNote(t('common.changedNotSaved'));
            }}
            onEdit={() => setEditing(task)}
            onDelete={() => setDeleting(task)}
          />
        ))}
      </ul>
    );
  const items: TabItem<TaskStatus>[] = TASK_STATUSES.map((s) => ({
    id: s,
    label: t(`team.tasks.columns.${s}`),
    count: by(s).length,
  }));

  return (
    <>
      {note && <StatusNote>{note}</StatusNote>}
      {wide ? (
        <div className={styles.board}>
          {TASK_STATUSES.map((s) => (
            <section key={s} className={styles.column} aria-labelledby={`col-${s}`}>
              <h2 id={`col-${s}`} className={styles.columnTitle}>
                {t(`team.tasks.columns.${s}`)} ({by(s).length})
              </h2>
              {list(s)}
            </section>
          ))}
        </div>
      ) : (
        <>
          <Tabs
            items={items}
            value={status}
            onChange={setStatus}
            label={t('team.tasks.statusLabel')}
            idPrefix="tasks"
          />
          <div role="tabpanel" id="tasks-panel" aria-labelledby={`tasks-tab-${status}`}>
            {list(status)}
          </div>
        </>
      )}
      {adding && (
        <TaskSheet
          task={null}
          people={people}
          onClose={onAddClose}
          onSave={(input) => {
            create.mutate(input);
            setNote(t('common.addedNotSaved'));
            onAddClose();
          }}
        />
      )}
      {editing && (
        <TaskSheet
          task={editing}
          people={people}
          onClose={() => setEditing(null)}
          onSave={(input) => {
            update.mutate({ id: editing.id, ...input });
            setNote(t('common.changedNotSaved'));
            setEditing(null);
          }}
        />
      )}
      {deleting && (
        <DeleteTaskSheet
          task={deleting}
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            remove.mutate(deleting.id);
            setNote(t('common.removedNotSaved'));
            setDeleting(null);
          }}
        />
      )}
    </>
  );
}
