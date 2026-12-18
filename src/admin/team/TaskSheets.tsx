import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Task } from '../../preview/types/team';
import { TASK_TITLE_MAX } from '../../preview/types/team';
import { Field, FormSheet } from '../../preview/ui/forms';
import form from '../../preview/ui/Preview.module.css';
import { todayIst } from '../../lib/dates';
import type { PublicUser } from '@contract';
import type { TaskInput } from './teamQueries';

const NOTE_MAX = 500;

/** Add or edit a task: title (120), note (500), who it is for and an optional due date. */
export function TaskSheet({
  task,
  people,
  onClose,
  onSave,
}: {
  task: Task | null;
  people: PublicUser[];
  onClose: () => void;
  onSave: (input: TaskInput) => void;
}) {
  const { t } = useTranslation('preview');
  const [title, setTitle] = useState(task?.title ?? '');
  const [note, setNote] = useState(task?.note ?? '');
  const [assigneeId, setAssigneeId] = useState(task?.assignee.id ?? people[0]?.id ?? '');
  const [dueOn, setDueOn] = useState(task?.dueOn ?? '');
  const [message, setMessage] = useState<string | null>(null);

  function submit() {
    if (!title.trim()) return setMessage(t('team.tasks.sheet.titleRequired'));
    onSave({ title: title.trim(), note: note.trim(), assigneeId, dueOn: dueOn || null });
  }

  return (
    <FormSheet
      title={t(task ? 'team.tasks.sheet.editTitle' : 'team.tasks.sheet.newTitle')}
      submitLabel={t(task ? 'team.tasks.sheet.save' : 'team.tasks.sheet.add')}
      onClose={onClose}
      onSubmit={submit}
      message={message}
      tall
    >
      <Field
        id="task-title"
        label={t('team.tasks.sheet.title')}
        hint={t('team.tasks.sheet.titleHint', { max: TASK_TITLE_MAX })}
      >
        <input
          id="task-title"
          className={form.input}
          maxLength={TASK_TITLE_MAX}
          aria-describedby="task-title-hint"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <Field
        id="task-note"
        label={t('team.tasks.sheet.note')}
        hint={t('team.tasks.sheet.noteHint', { max: NOTE_MAX })}
      >
        <textarea
          id="task-note"
          className={form.input}
          rows={3}
          maxLength={NOTE_MAX}
          aria-describedby="task-note-hint"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <div className={form.twoCols}>
        <Field id="task-assignee" label={t('team.tasks.sheet.assignee')}>
          <select
            id="task-assignee"
            className={form.input}
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.firstName}
              </option>
            ))}
          </select>
        </Field>
        <Field id="task-due" label={t('team.tasks.sheet.due')}>
          <input
            id="task-due"
            className={form.input}
            type="date"
            min={task ? undefined : todayIst()}
            value={dueOn}
            onChange={(e) => setDueOn(e.target.value)}
          />
        </Field>
      </div>
    </FormSheet>
  );
}

/** Asks before a task is removed from the sample. */
export function DeleteTaskSheet({
  task,
  onClose,
  onConfirm,
}: {
  task: Task;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation('preview');
  return (
    <FormSheet
      title={t('team.tasks.confirm.title')}
      submitLabel={t('team.tasks.confirm.yes')}
      onClose={onClose}
      onSubmit={onConfirm}
      danger
    >
      <p>{t('team.tasks.confirm.body', { title: task.title })}</p>
    </FormSheet>
  );
}
