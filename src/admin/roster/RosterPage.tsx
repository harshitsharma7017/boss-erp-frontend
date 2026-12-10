import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { UpsertRosterEntryRequest } from '@contract';
import { Loading } from '../../components/Loading';
import { useAuth } from '../../lib/auth';
import { mondayOf, thisWeekStart } from '../../lib/dates';
import { FlagsPanel } from './FlagsPanel';
import { RosterGrid } from './RosterGrid';
import { ShiftPickerSheet, type PickerTarget } from './ShiftPickerSheet';
import { WeekSwitcher } from './WeekSwitcher';
import { useClearEntry, useRosterWeek, useUpsertEntry } from './rosterQueries';
import styles from './Roster.module.css';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** A2: the weekly roster grid. Only the owner can edit; admin sees the same data read-only. */
export function RosterPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const canEdit = user?.role === 'owner';
  const [params, setParams] = useSearchParams();
  const raw = params.get('week');
  const weekStart = raw && ISO.test(raw) ? mondayOf(raw) : thisWeekStart();
  const query = useRosterWeek(weekStart);

  const upsert = useUpsertEntry();
  const clear = useClearEntry();
  const [target, setTarget] = useState<PickerTarget | null>(null);
  const [busy, setBusy] = useState<string[]>([]);
  const [error, setError] = useState(false);

  // The sheet closes at once; the cell shows aria-busy until the server answers. Edits are queued
  // by the mutation scope, so rapid picks finish in order and the last one wins (R-14).
  async function run(key: string, job: () => Promise<unknown>) {
    setError(false);
    setBusy((b) => [...b, key]);
    try {
      await job();
    } catch {
      setError(true);
    } finally {
      setBusy((b) => {
        const first = b.indexOf(key);
        return b.filter((_, i) => i !== first);
      });
    }
  }
  const save = (body: UpsertRosterEntryRequest) => {
    setTarget(null);
    void run(`${body.trainerId}:${body.date}`, () => upsert.mutateAsync(body));
  };
  const clearDay = (t: PickerTarget) => {
    setTarget(null);
    void run(`${t.trainerId}:${t.date}`, () => clear.mutateAsync(t));
  };

  const setWeek = (next: string | null) => setParams(next ? { week: next } : {});

  return (
    <div className={styles.page}>
      <h1>{t('roster.title')}</h1>
      <WeekSwitcher weekStart={weekStart} onChange={setWeek} />
      {!canEdit && <p className={styles.note}>{t('roster.readOnly')}</p>}
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('roster.loadError')}</p>}
      {error && (
        <p role="alert" className={styles.error}>
          {t('roster.picker.error')}
        </p>
      )}
      {query.data && (
        <RosterGrid
          week={query.data}
          busyCells={new Set(busy)}
          onSelect={
            canEdit
              ? (trainerId, date) =>
                  setTarget({
                    trainerId,
                    date,
                    trainerName: query.data.trainers.find((x) => x.trainerId === trainerId)!
                      .firstName,
                    entry: query.data.entries.find(
                      (e) => e.trainerId === trainerId && e.date === date,
                    ),
                  })
              : undefined
          }
        />
      )}
      {query.data && <FlagsPanel week={query.data} />}
      {canEdit && (
        <ShiftPickerSheet
          target={target}
          onClose={() => setTarget(null)}
          onSave={save}
          onClear={clearDay}
        />
      )}
    </div>
  );
}
