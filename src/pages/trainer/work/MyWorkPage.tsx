import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Badge, Button, Card, SelectField } from '../../../components/ui/ui';
import { useAuth } from '../../../lib/auth';
import { formatDate, todayIst } from '../../../lib/dates';
import { Field, ProgressBar, StatusNote } from '../../../preview/ui/forms';
import form from '../../../preview/ui/Preview.module.css';
import { SampleTag } from '../../../preview/ui/SampleTag';
import {
  TASK_STATUSES,
  type StaffTarget,
  type Task,
  type TaskStatus,
} from '../../../preview/types/team';
import { useMoveMyTask, useMyCustomProgress, useMyWork } from './workQueries';
import styles from './Work.module.css';

const nf = (lang: string) => new Intl.NumberFormat(lang);

function TargetItem({ row, onSaved }: { row: StaffTarget; onSaved: () => void }) {
  const { t, i18n } = useTranslation('preview');
  const progress = useMyCustomProgress();
  const [value, setValue] = useState(String(row.actual));
  const [error, setError] = useState(false);
  const name =
    row.metric === 'custom' && row.label ? row.label : t(`team.targets.metrics.${row.metric}`);
  const actual = nf(i18n.language).format(row.actual);
  const target = nf(i18n.language).format(row.target);
  const percent = row.target > 0 ? Math.round((row.actual / row.target) * 100) : 0;
  const id = `work-progress-${row.id}`;
  return (
    <li className={styles.row}>
      <div className={styles.top}>
        <span className={styles.name}>{name}</span>
        <span className={styles.figures}>
          {t('team.targets.figures', { actual, target })} ·{' '}
          {t('team.targets.percent', { n: percent })}
        </span>
      </div>
      <ProgressBar
        label={name}
        value={row.actual}
        max={row.target}
        text={t('team.targets.progressText', { actual, target, percent })}
      />
      {row.metric === 'custom' && (
        <form
          className={styles.controls}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\d{1,9}$/.test(value.trim())) return setError(true);
            setError(false);
            progress.mutate({ id: row.id, actual: Number(value) });
            onSaved();
          }}
        >
          <Field id={id} label={`${t('team.mine.progress')}: ${name}`}>
            <input
              id={id}
              className={`${form.input} ${form.num}`}
              inputMode="numeric"
              autoComplete="off"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </Field>
          <Button type="submit" size="sm">
            {t('team.mine.update')}
          </Button>
          {error && (
            <p role="alert" className={form.error}>
              {t('team.mine.invalid')}
            </p>
          )}
        </form>
      )}
    </li>
  );
}

function TaskItem({ task, onMove }: { task: Task; onMove: (status: TaskStatus) => void }) {
  const { t, i18n } = useTranslation('preview');
  const due = task.dueOn
    ? task.dueOn === todayIst()
      ? t('team.tasks.dueToday')
      : t('team.tasks.due', { date: formatDate(task.dueOn, i18n.language) })
    : t('team.tasks.noDue');
  return (
    <li className={styles.row}>
      <span className={styles.name}>{task.title}</span>
      {task.note && <p className={styles.note}>{task.note}</p>}
      <div className={styles.meta}>
        <span>{t('team.tasks.createdBy', { name: task.createdBy.firstName })}</span>
        {task.status === 'done' && task.doneAt ? (
          <span>
            {t('team.tasks.doneOn', { date: formatDate(task.doneAt.slice(0, 10), i18n.language) })}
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
      </div>
    </li>
  );
}

/** Trainer: this month's targets (no money) and the tasks given to them, with Move to… and custom progress. */
export default function MyWorkPage() {
  const { t } = useTranslation('preview');
  const { user } = useAuth();
  const me = user ?? { id: 'me', firstName: '', role: 'trainer' as const };
  const work = useMyWork(me).data;
  const move = useMoveMyTask();
  const [note, setNote] = useState<string | null>(null);
  if (!work) return null;
  return (
    <Page title={t('work.title')}>
      <div className={styles.page}>
        <div>
          <SampleTag />
        </div>
        {note && <StatusNote>{note}</StatusNote>}
        <Card as="section" className={styles.section} aria-labelledby="work-targets">
          <h2 id="work-targets" className={styles.h2}>
            {t('work.targets')}
          </h2>
          {work.targets.length === 0 ? (
            <p className={styles.empty}>{t('work.noTargets')}</p>
          ) : (
            <ul className={styles.list}>
              {work.targets.map((row) => (
                <TargetItem
                  key={row.id}
                  row={row}
                  onSaved={() => setNote(t('common.changedNotSaved'))}
                />
              ))}
            </ul>
          )}
        </Card>
        <Card as="section" className={styles.section} aria-labelledby="work-tasks">
          <h2 id="work-tasks" className={styles.h2}>
            {t('work.tasks')}
          </h2>
          {work.tasks.length === 0 && <p className={styles.empty}>{t('work.noTasks')}</p>}
          {TASK_STATUSES.map((status) => {
            const list = work.tasks.filter((x) => x.status === status);
            if (list.length === 0) return null;
            return (
              <div key={status} className={styles.list}>
                <h3 className={styles.h3}>
                  {t(`team.tasks.columns.${status}`)} ({list.length})
                </h3>
                <ul className={styles.list}>
                  {list.map((task) => (
                    <TaskItem
                      key={task.id}
                      task={task}
                      onMove={(next) => {
                        move.mutate({ id: task.id, status: next });
                        setNote(t('common.changedNotSaved'));
                      }}
                    />
                  ))}
                </ul>
              </div>
            );
          })}
        </Card>
      </div>
    </Page>
  );
}
