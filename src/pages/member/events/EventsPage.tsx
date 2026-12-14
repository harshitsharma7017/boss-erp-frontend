import { useTranslation } from 'react-i18next';
import { CalendarHeart } from 'lucide-react';
import { Loading } from '../../../components/Loading';
import { Page } from '../../../components/ui/Page';
import { Button, Card, EmptyState } from '../../../components/ui/ui';
import { todayIst } from '../../../lib/dates';
import { EventRow } from './EventRow';
import { useEvents } from './eventsQueries';
import styles from './Events.module.css';

/** Upcoming events, and cancelled ones that had not started, soonest first. */
export default function EventsPage() {
  const { t } = useTranslation();
  const q = useEvents();
  const events = q.data?.pages.flatMap((p) => p.events) ?? [];
  const today = todayIst();
  return (
    <Page icon={CalendarHeart} title={t('events.title')} subtitle={t('events.subtitle')}>
      {q.isPending && <Loading />}
      {q.isError && (
        <Card pad role="alert">
          <p>{t('events.loadError')}</p>
          <Button size="sm" onClick={() => void q.refetch()}>
            {t('common.retry')}
          </Button>
        </Card>
      )}
      {q.isSuccess && events.length === 0 && (
        <Card>
          <EmptyState icon={CalendarHeart} title={t('events.empty')} />
        </Card>
      )}
      {events.length > 0 && (
        <Card pad className={styles.page}>
          <ul className={styles.list}>
            {events.map((e) => (
              <li key={e.id}>
                <EventRow event={e} today={today} />
              </li>
            ))}
          </ul>
          {q.hasNextPage && (
            <Button onClick={() => void q.fetchNextPage()} disabled={q.isFetchingNextPage}>
              {t('events.more')}
            </Button>
          )}
        </Card>
      )}
    </Page>
  );
}
