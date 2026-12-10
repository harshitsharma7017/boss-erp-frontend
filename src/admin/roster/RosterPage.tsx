import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Loading } from '../../components/Loading';
import { useAuth } from '../../lib/auth';
import { mondayOf, thisWeekStart } from '../../lib/dates';
import { RosterGrid } from './RosterGrid';
import { WeekSwitcher } from './WeekSwitcher';
import { useRosterWeek } from './rosterQueries';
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

  const setWeek = (next: string | null) => setParams(next ? { week: next } : {});

  return (
    <div className={styles.page}>
      <h1>{t('roster.title')}</h1>
      <WeekSwitcher weekStart={weekStart} onChange={setWeek} />
      {!canEdit && <p className={styles.note}>{t('roster.readOnly')}</p>}
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('roster.loadError')}</p>}
      {query.data && <RosterGrid week={query.data} />}
    </div>
  );
}
