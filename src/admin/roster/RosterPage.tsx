import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarX, Clock, Plus, ShieldAlert } from 'lucide-react';
import { ROSTER_ENTRY_CODES, type RosterEntryCode } from '@contract';
import { Button } from '../../components/ui/Button';
import { StatCard } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { Select } from '../../components/ui/Field';
import { PageBody, PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../lib/auth';
import { formatDay, formatHours, mondayOf, thisWeekStart, weekRange } from '../../lib/dates';
import { AssignShiftSheet } from '../overview/AssignShiftSheet';
import { FlagsPanel } from './FlagsPanel';
import { RosterGrid } from './RosterGrid';
import { ShiftLegend } from './ShiftLegend';
import { ShiftPickerSheet } from './ShiftPickerSheet';
import { WeekSwitcher } from './WeekSwitcher';
import { useRosterWeek } from './rosterQueries';
import { useRosterEditing } from './useRosterEditing';
import styles from './Roster.module.css';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** A2: the weekly roster grid. Only the owner can edit; admin sees the same data read-only. */
export function RosterPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const canEdit = user?.role === 'owner';
  const [params, setParams] = useSearchParams();
  const raw = params.get('week');
  const weekStart = raw && ISO.test(raw) ? mondayOf(raw) : thisWeekStart();
  const focus = params.get('focus');
  const query = useRosterWeek(weekStart);
  const week = query.data;

  const editing = useRosterEditing();
  const [assignOpen, setAssignOpen] = useState(false);
  const [trainerFilter, setTrainerFilter] = useState('all');
  const [shiftFilter, setShiftFilter] = useState<RosterEntryCode | 'all'>('all');

  // Links from the Overview land on a specific cell or cover row.
  useEffect(() => {
    if (!focus || !week) return;
    const el = document.getElementById(focus);
    el?.scrollIntoView?.({ block: 'center', inline: 'center' });
    el?.focus();
  }, [focus, week]);

  const setWeek = (next: string | null) => setParams(next ? { week: next } : {});

  const total = week?.trainers.reduce((sum, x) => sum + x.minutes, 0) ?? 0;
  const over = week?.flags.filter((f) => f.type === 'OVER_48').length ?? 0;
  const noOff = week?.flags.filter((f) => f.type === 'NO_WEEKLY_OFF').length ?? 0;
  const shortCells = week?.cover.filter((c) => c.short) ?? [];

  return (
    <>
      <PageHeader
        title={t('roster.title')}
        subtitle={t('roster.subtitle', { range: weekRange(weekStart, i18n.language) })}
        actions={
          canEdit && week ? (
            <Button variant="primary" icon={Plus} onClick={() => setAssignOpen(true)}>
              {t('overview.assignShift')}
            </Button>
          ) : undefined
        }
      />
      <PageBody>
        {query.isPending && <Skeleton rows={4} height={72} />}
        {query.isError && (
          <ErrorState message={t('roster.loadError')} onRetry={() => void query.refetch()} />
        )}
        {editing.error && <ErrorState message={t('roster.picker.error')} />}
        {week && (
          <>
            <div className={styles.kpis}>
              <StatCard
                compact
                label={t('roster.kpi.total')}
                icon={Clock}
                value={t('roster.hoursValue', { hours: formatHours(total) })}
              />
              <StatCard
                compact
                label={t('roster.kpi.over')}
                icon={AlertTriangle}
                value={t('roster.kpi.trainers', { count: over })}
                tone={over > 0 ? 'warning' : 'default'}
              />
              <StatCard
                compact
                label={t('roster.kpi.noOff')}
                icon={CalendarX}
                value={t('roster.kpi.trainers', { count: noOff })}
                tone={noOff > 0 ? 'warning' : 'default'}
              />
              <StatCard
                compact
                label={t('roster.kpi.missing')}
                icon={ShieldAlert}
                alert={shortCells.length > 0}
                value={
                  shortCells.length > 0
                    ? t('roster.kpi.blocks', { count: shortCells.length })
                    : t('roster.kpi.none')
                }
                hint={
                  shortCells.length > 0
                    ? shortCells
                        .slice(0, 2)
                        .map(
                          (c) =>
                            `${formatDay(c.date, i18n.language)} ${t(`roster.cover.${c.block}`)}`,
                        )
                        .join(', ')
                    : undefined
                }
              />
            </div>

            <div className={styles.toolbar}>
              <WeekSwitcher weekStart={weekStart} onChange={setWeek} />
              <div className={styles.filters}>
                <Select
                  label={t('roster.filter.trainers')}
                  value={trainerFilter}
                  onChange={(e) => setTrainerFilter(e.target.value)}
                >
                  <option value="all">{t('roster.filter.allTrainers')}</option>
                  {week.trainers.map((x) => (
                    <option key={x.trainerId} value={x.trainerId}>
                      {x.firstName}
                    </option>
                  ))}
                </Select>
                <Select
                  label={t('roster.filter.shiftTypes')}
                  value={shiftFilter}
                  onChange={(e) => setShiftFilter(e.target.value as RosterEntryCode | 'all')}
                >
                  <option value="all">{t('roster.filter.allShiftTypes')}</option>
                  {ROSTER_ENTRY_CODES.map((c) => (
                    <option key={c} value={c}>
                      {t(`shift.${c}`)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className={styles.legendRow}>
              <ShiftLegend />
              <p className={styles.note}>
                {canEdit ? t('roster.clickToEdit') : t('roster.readOnly')}
              </p>
            </div>

            <RosterGrid
              week={week}
              busyCells={new Set(editing.busy)}
              trainerFilter={trainerFilter}
              shiftFilter={shiftFilter}
              onSelect={
                canEdit
                  ? (trainerId, date) =>
                      editing.setTarget({
                        trainerId,
                        date,
                        trainerName: week.trainers.find((x) => x.trainerId === trainerId)!
                          .firstName,
                        entry: week.entries.find(
                          (e) => e.trainerId === trainerId && e.date === date,
                        ),
                      })
                  : undefined
              }
            />
            <FlagsPanel week={week} />
          </>
        )}
      </PageBody>
      {canEdit && (
        <>
          <ShiftPickerSheet
            target={editing.target}
            onClose={() => editing.setTarget(null)}
            onSave={editing.save}
            onClear={editing.clearDay}
          />
          {week && (
            <AssignShiftSheet
              open={assignOpen}
              week={week}
              onClose={() => setAssignOpen(false)}
              onContinue={(target) => {
                setAssignOpen(false);
                editing.setTarget(target);
              }}
            />
          )}
        </>
      )}
    </>
  );
}
