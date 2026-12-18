import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../components/ui/ui';
import { Field, StatusNote } from '../../preview/ui/forms';
import form from '../../preview/ui/Preview.module.css';
import type { StaffTarget } from '../../preview/types/team';
import { PRIYA, sampleMonths } from './demoData';
import { TargetRow } from './TargetRow';
import { targetName } from './targetFormat';
import { useCustomProgress, useStaffTargets } from './teamQueries';
import styles from './Team.module.css';

function ProgressForm({ row, onSaved }: { row: StaffTarget; onSaved: () => void }) {
  const { t } = useTranslation('preview');
  const progress = useCustomProgress();
  const [value, setValue] = useState(String(row.actual));
  const [error, setError] = useState(false);
  const id = `progress-${row.id}`;
  return (
    <form
      className={styles.progressForm}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!/^\d{1,9}$/.test(value.trim())) return setError(true);
        setError(false);
        progress.mutate({ id: row.id, actual: Number(value) });
        onSaved();
      }}
    >
      <Field id={id} label={`${t('team.mine.progress')}: ${targetName(t, row)}`}>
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
  );
}

/** Admin: the signed-in admin's own targets, read-only; a custom target takes a progress figure. */
export function MyTargetsTab() {
  const { t } = useTranslation('preview');
  const rows = (useStaffTargets(sampleMonths().current).data ?? []).filter(
    (r) => r.staff.id === PRIYA.id,
  );
  const [note, setNote] = useState<string | null>(null);
  return (
    <>
      {note && <StatusNote>{note}</StatusNote>}
      <Card as="section" className={styles.person} aria-labelledby="mine-title">
        <h2 id="mine-title" className={styles.personName}>
          {t('team.mine.title')}
        </h2>
        {rows.length === 0 ? (
          <p className={styles.empty}>{t('team.mine.empty')}</p>
        ) : (
          <ul className={styles.list}>
            {rows.map((row) => (
              <TargetRow key={row.id} row={row}>
                {row.metric === 'custom' && (
                  <ProgressForm row={row} onSaved={() => setNote(t('common.changedNotSaved'))} />
                )}
              </TargetRow>
            ))}
          </ul>
        )}
        <p className={styles.note}>{t('team.mine.customNote')}</p>
      </Card>
    </>
  );
}
