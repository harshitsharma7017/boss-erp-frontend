import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { ArrowLeft, CalendarHeart, Clock, MapPin } from 'lucide-react';
import { Loading } from '../../../components/Loading';
import { Page } from '../../../components/ui/Page';
import { Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { ApiError } from '../../../lib/api';
import { todayIst } from '../../../lib/dates';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { EventStatus } from './EventRow';
import { useEventWhen } from './eventWhen';
import { useEvent } from './eventsQueries';
import styles from './Events.module.css';

/** One event, any status (old links keep working). Plain text only; nothing is linkified. */
export default function EventDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const q = useEvent(id);
  const when = useEventWhen();
  const e = q.data?.event;
  const photo = e?.photo?.variants.medium;
  return (
    <Page
      icon={CalendarHeart}
      title={e?.title ?? t('events.title')}
      actions={
        <LinkButton to="/member/events" icon={ArrowLeft} size="sm">
          {t('events.back')}
        </LinkButton>
      }
    >
      {q.isPending && <Loading />}
      {q.isError && (
        <Card>
          <EmptyState
            icon={CalendarHeart}
            title={
              q.error instanceof ApiError && q.error.status === 404
                ? t('events.notFound')
                : t('events.loadError')
            }
          />
        </Card>
      )}
      {e && (
        <Card as="article" className={styles.detail}>
          {photo && (
            <img
              className={styles.hero}
              src={photo.url}
              alt=""
              width={photo.width}
              height={photo.height}
              decoding="async"
              style={{ backgroundImage: `url(${blurhashToDataUrl(e.photo!.blurhash) ?? ''})` }}
            />
          )}
          <div className={styles.detailBody}>
            <h2 className={styles.detailTitle}>
              {e.title} <EventStatus event={e} />
            </h2>
            <p className={styles.fact}>
              <Clock size={16} aria-hidden="true" />
              {when(e, todayIst())}
            </p>
            <p className={styles.fact}>
              <MapPin size={16} aria-hidden="true" />
              <span>
                <span className="sr-only">{t('events.location')}: </span>
                {e.location}
              </span>
            </p>
            {e.description && <p className={styles.description}>{e.description}</p>}
          </div>
        </Card>
      )}
    </Page>
  );
}
