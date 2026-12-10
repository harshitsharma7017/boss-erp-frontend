import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SHIFT_COLOR_HEX, useShiftCatalog } from '../../lib/shiftCatalog';
import { CalendarDays } from 'lucide-react';
import type { ShiftCode, UpsertRosterEntryRequest } from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Card } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { mondayOf, thisWeekStart, todayIst } from '../../lib/dates';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { FlagsPanel } from './FlagsPanel';
import { RosterDayView } from './RosterDayView';
import { RosterGrid } from './RosterGrid';
import { RosterSummary } from './RosterSummary';
import { ShiftPickerSheet, type PickerTarget } from './ShiftPickerSheet';
import { WeekSwitcher } from './WeekSwitcher';
import { useClearEntry, useRosterWeek, useUpsertEntry } from './rosterQueries';
import { weekRange } from './weekRange';
import styles from './Roster.module.css';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const LEGEND: (ShiftCode | 'CUSTOM')[] = ['MORNING', 'EVENING', 'SPLIT', 'CUSTOM', 'OFF'];

/** A2: the weekly roster grid. Only the owner can edit; admin sees the same data read-only. */
export function RosterPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const canEdit = user?.role === 'owner';
  const phone = useMediaQuery('(max-width: 767px)');
  const [params, setParams] = useSearchParams();
  const raw = params.get('week');
  const weekStart = raw && ISO.test(raw) ? mondayOf(raw) : thisWeekStart();
  const query = useRosterWeek(weekStart);
  const [pickedDay, setPickedDay] = useState<string | null>(null);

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

  const setWeek = (next: string | null) => {
    setPickedDay(null);
    setParams(next ? { week: next } : {});
  };
  const week = query.data;
  const catalog = useShiftCatalog();
  const ownTypes = catalog.data?.shiftTypes.filter((s) => !s.builtIn && s.active) ?? [];
  // Phone day view: the picked day if it is in this week, else today if it is, else Monday.
  const today = todayIst();
  const day =
    pickedDay && week?.dates.includes(pickedDay)
      ? pickedDay
      : week?.dates.includes(today)
        ? today
        : (week?.dates[0] ?? weekStart);

  const open = (trainerId: string, date: string) => {
    if (!week) return;
    setTarget({
      trainerId,
      date,
      trainerName: week.trainers.find((x) => x.trainerId === trainerId)!.firstName,
      entry: week.entries.find((e) => e.trainerId === trainerId && e.date === date),
    });
  };

  return (
    <Page
      icon={CalendarDays}
      title={t('roster.title')}
      subtitle={phone ? weekRange(weekStart, i18n.language) : t('roster.subtitle')}
      actions={<WeekSwitcher weekStart={weekStart} onChange={setWeek} />}
    >
      {!canEdit && <p className={styles.note}>{t('roster.readOnly')}</p>}
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('roster.loadError')}</p>}
      {error && (
        <p role="alert" className={styles.error}>
          {t('roster.picker.error')}
        </p>
      )}
      {week && !phone && <RosterSummary week={week} />}
      {week && !phone && (
        <Card className={styles.legend} aria-label={t('roster.legend')} role="group">
          <ul>
            {LEGEND.map((code) => (
              <li key={code}>
                <span className={`${styles.dot} ${styles[`dot${code}`]}`} aria-hidden="true" />
                {t(`shift.${code}`)}
              </li>
            ))}
            {ownTypes.map((s) => (
              <li key={s.code}>
                <span
                  className={styles.dot}
                  style={{ background: s.color ? SHIFT_COLOR_HEX[s.color] : undefined }}
                  aria-hidden="true"
                />
                {s.name}
              </li>
            ))}
          </ul>
          {canEdit && <span className={styles.legendHint}>{t('roster.clickToEdit')}</span>}
        </Card>
      )}
      {week && !phone && (
        <Card className={styles.card}>
          <RosterGrid
            week={week}
            busyCells={new Set(busy)}
            onSelect={canEdit ? (trainerId, date) => open(trainerId, date) : undefined}
          />
        </Card>
      )}
      {week && phone && (
        <RosterDayView
          week={week}
          date={day}
          onDate={setPickedDay}
          busyCells={new Set(busy)}
          onSelect={canEdit ? open : undefined}
        />
      )}
      {week && <FlagsPanel week={week} onBeforeJump={phone ? setPickedDay : undefined} />}
      {canEdit && (
        <ShiftPickerSheet
          target={target}
          onClose={() => setTarget(null)}
          onSave={save}
          onClear={clearDay}
        />
      )}
    </Page>
  );
}
