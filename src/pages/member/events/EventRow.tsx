import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ChevronRight, MapPin } from 'lucide-react';
import type { GymEvent } from '@contract';
import { Badge } from '../../../components/ui/ui';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { useEventWhen } from './eventWhen';
import styles from './Events.module.css';

/** Status badge from server times (display only). */
export function EventStatus({ event }: { event: GymEvent }) {
  const { t } = useTranslation();
  const [now] = useState(Date.now);
  if (event.status === 'cancelled') return <Badge tone="critical">{t('events.cancelled')}</Badge>;
  if (Date.parse(event.endsAt) <= now) return <Badge>{t('events.ended')}</Badge>;
  if (Date.parse(event.startsAt) <= now) return <Badge tone="success">{t('events.now')}</Badge>;
  return null;
}

/** One event as a card link: a 72 px photo (or a date block), title, time, place and a chevron. */
export function EventRow({ event, today }: { event: GymEvent; today: string }) {
  const { i18n } = useTranslation();
  const when = useEventWhen();
  const thumb = event.photo?.variants.thumb;
  const [, , day] = event.date.split('-');
  return (
    <Link to={`/member/events/${event.id}`} className={styles.row}>
      {thumb ? (
        <img
          className={styles.thumb}
          src={thumb.url}
          alt=""
          width={72}
          height={72}
          loading="lazy"
          decoding="async"
          style={{ backgroundImage: `url(${blurhashToDataUrl(event.photo!.blurhash) ?? ''})` }}
        />
      ) : (
        <span className={styles.dateBlock} aria-hidden="true">
          <strong>{Number(day)}</strong>
          <span>
            {new Intl.DateTimeFormat(i18n.language, { month: 'short', timeZone: 'UTC' }).format(
              new Date(`${event.date}T00:00:00Z`),
            )}
          </span>
        </span>
      )}
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>
          {event.title} <EventStatus event={event} />
        </span>
        <span className={styles.rowWhen}>{when(event, today)}</span>
        <span className={styles.rowWhere}>
          <MapPin size={12} aria-hidden="true" />
          {event.location}
        </span>
      </span>
      <ChevronRight className={styles.chevron} size={18} aria-hidden="true" />
    </Link>
  );
}
