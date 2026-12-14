import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { GymEvent } from '@contract';
import { Card } from '../../../components/ui/ui';
import { EventRow } from '../events/EventRow';
import eventStyles from '../events/Events.module.css';
import styles from './Home.module.css';

export function UpcomingEventsCard({ events, today }: { events: GymEvent[]; today: string }) {
  const { t } = useTranslation();
  return (
    <Card pad as="section" aria-labelledby="events-title" className={styles.section}>
      <div className={styles.cardHead}>
        <h2 id="events-title" className={styles.heading}>
          {t('home.events.title')}
        </h2>
        <Link to="/member/events" className={styles.more}>
          {t('home.events.seeAll')}
        </Link>
      </div>
      {events.length === 0 ? (
        <p className={styles.note}>{t('home.events.empty')}</p>
      ) : (
        <ul className={eventStyles.list}>
          {events.map((e) => (
            <li key={e.id}>
              <EventRow event={e} today={today} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
