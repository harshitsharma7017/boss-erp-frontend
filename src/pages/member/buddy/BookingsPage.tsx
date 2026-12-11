import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarCheck } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Card, EmptyState, LinkButton, Tabs } from '../../../components/ui/ui';
import { BookingCard } from './BookingCard';
import { LoadError, Skeleton } from './QueryState';
import { useBookings, type BookingScope } from './bookingQueries';
import cards from './Cards.module.css';

/** `/member/book`: upcoming and past buddy sessions. */
export function BookingsPage() {
  const { t } = useTranslation();
  const [scope, setScope] = useState<BookingScope>('upcoming');
  const query = useBookings(scope);
  const items = query.data?.bookings ?? [];

  return (
    <Page icon={CalendarCheck} title={t('booking.title')} subtitle={t('booking.subtitle')}>
      <Tabs
        label={t('booking.title')}
        idPrefix="bookings"
        value={scope}
        onChange={setScope}
        items={[
          { id: 'upcoming', label: t('booking.upcoming') },
          { id: 'past', label: t('booking.past') },
        ]}
      />
      <div role="tabpanel" id="bookings-panel" aria-labelledby={`bookings-tab-${scope}`}>
        {query.isPending && <Skeleton />}
        {query.isError && (
          <LoadError message={t('booking.loadError')} onRetry={() => void query.refetch()} />
        )}
        {query.data && items.length === 0 && (
          <Card>
            <EmptyState
              icon={CalendarCheck}
              title={scope === 'upcoming' ? t('booking.empty') : t('booking.emptyPast')}
            >
              {scope === 'upcoming' && (
                <>
                  <span>{t('booking.emptyBody')} </span>
                  <LinkButton to="/member/buddy/matches">{t('booking.goToMatches')}</LinkButton>
                </>
              )}
            </EmptyState>
          </Card>
        )}
        {items.length > 0 && (
          <ul className={cards.list}>
            {items.map((b) => (
              <li key={b.id}>
                <BookingCard b={b} canCancel={scope === 'upcoming'} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Page>
  );
}
