import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Button, Card } from '../../components/ui/ui';
import { StatusNote } from '../../preview/ui/forms';
import type { StaffTarget } from '../../preview/types/team';
import { STAFF, sampleMonths } from './demoData';
import { MonthBar } from './MonthBar';
import { DeleteTargetSheet, TargetSheet } from './TargetSheets';
import { TargetRow } from './TargetRow';
import { targetName } from './targetFormat';
import { useDeleteStaffTarget, usePutStaffTarget, useStaffTargets } from './teamQueries';
import styles from './Team.module.css';

/** Owner: every staff member's targets for a month, with Add, Edit and Delete on the in-memory sample. */
export function StaffTargetsTab({
  adding,
  onAddClose,
}: {
  adding: boolean;
  onAddClose: () => void;
}) {
  const { t } = useTranslation('preview');
  const { current, previous } = sampleMonths();
  const [month, setMonth] = useState(current);
  const rows = useStaffTargets(month).data ?? [];
  const put = usePutStaffTarget();
  const remove = useDeleteStaffTarget();
  const [editing, setEditing] = useState<StaffTarget | null>(null);
  const [deleting, setDeleting] = useState<StaffTarget | null>(null);
  const [note, setNote] = useState<string | null>(null);

  return (
    <>
      <MonthBar month={month} min={previous} max={current} onChange={setMonth} />
      {note && <StatusNote>{note}</StatusNote>}
      {STAFF.map((person) => {
        const mine = rows.filter((r) => r.staff.id === person.id);
        return (
          <Card
            as="section"
            key={person.id}
            className={styles.person}
            aria-labelledby={`p-${person.id}`}
          >
            <div className={styles.personHead}>
              <Avatar name={person.firstName} />
              <h2 id={`p-${person.id}`} className={styles.personName}>
                {person.firstName}
              </h2>
            </div>
            {mine.length === 0 ? (
              <p className={styles.empty}>{t('team.targets.empty')}</p>
            ) : (
              <ul className={styles.list}>
                {mine.map((row) => (
                  <TargetRow key={row.id} row={row}>
                    <div className={styles.rowActions}>
                      <Button
                        size="sm"
                        aria-label={t('team.targets.editLabel', {
                          label: targetName(t, row),
                          name: person.firstName,
                        })}
                        onClick={() => setEditing(row)}
                      >
                        {t('team.targets.edit')}
                      </Button>
                      <Button
                        size="sm"
                        aria-label={t('team.targets.deleteLabel', {
                          label: targetName(t, row),
                          name: person.firstName,
                        })}
                        onClick={() => setDeleting(row)}
                      >
                        {t('team.targets.delete')}
                      </Button>
                    </div>
                  </TargetRow>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
      {(adding || editing) && (
        <TargetSheet
          row={editing}
          staff={STAFF}
          month={month}
          onClose={() => (editing ? setEditing(null) : onAddClose())}
          onSave={(input) => {
            put.mutate(input);
            setNote(t(editing ? 'common.changedNotSaved' : 'common.addedNotSaved'));
            if (editing) setEditing(null);
            else onAddClose();
          }}
        />
      )}
      {deleting && (
        <DeleteTargetSheet
          row={deleting}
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
