import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Button, Card } from '../../components/ui/ui';
import type { PublicUser, StaffTarget } from '@contract';
import { useOutcome } from '../../preview/ui/outcome';
import { MonthBar } from './MonthBar';
import { targetMonths } from './targetMonths';
import { DeleteTargetSheet, TargetSheet } from './TargetSheets';
import { TargetRow } from './TargetRow';
import { targetName } from './targetFormat';
import { useDeleteStaffTarget, usePutStaffTarget, useStaffTargets } from './teamQueries';
import styles from './Team.module.css';

/** Owner: every admin's and trainer's targets for a month, with Add, Edit and Delete. */
export function StaffTargetsTab({
  staff,
  adding,
  onAddClose,
}: {
  staff: PublicUser[];
  adding: boolean;
  onAddClose: () => void;
}) {
  const { t } = useTranslation('preview');
  const { current, min, max } = targetMonths();
  const [month, setMonth] = useState(current);
  const query = useStaffTargets(month);
  const rows = query.data ?? [];
  const put = usePutStaffTarget();
  const remove = useDeleteStaffTarget();
  const [editing, setEditing] = useState<StaffTarget | null>(null);
  const [deleting, setDeleting] = useState<StaffTarget | null>(null);
  const outcome = useOutcome();
  // Anyone with a target who has since left the active staff list is still shown.
  const people = [
    ...staff,
    ...rows
      .map((r) => r.staff)
      .filter(
        (p, i, all) =>
          !staff.some((s) => s.id === p.id) && all.findIndex((q) => q.id === p.id) === i,
      ),
  ];

  return (
    <>
      <MonthBar month={month} min={min} max={max} onChange={setMonth} />
      {outcome.view}
      {query.isPending && <p className={styles.empty}>{t('common.loading')}</p>}
      {query.isError && <p role="alert">{t('common.loadError')}</p>}
      {query.isSuccess &&
        people.map((person) => {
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
          staff={staff}
          month={month}
          onClose={() => (editing ? setEditing(null) : onAddClose())}
          onSave={(input) => {
            put.mutate(input, outcome.report(editing ? 'saved' : 'added'));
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
            remove.mutate(deleting.id, outcome.report('removed'));
            setDeleting(null);
          }}
        />
      )}
    </>
  );
}
