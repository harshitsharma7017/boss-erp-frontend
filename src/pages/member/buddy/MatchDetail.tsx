import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, Users } from 'lucide-react';
import { ReportBlockAction } from '../../../components/ReportBlockSheet';
import { Page } from '../../../components/ui/Page';
import { Avatar, Button, Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { formatSlot } from '../../../lib/dates';
import { useAuth } from '../../../lib/auth';
import { useOnline } from '../../../lib/useOnline';
import { ReasonChips } from './ReasonChips';
import { LoadError, Skeleton } from './QueryState';
import { BookTogetherSheet } from './BookTogetherSheet';
import { errorCode, useMarkSeen, useMatches } from './buddyQueries';
import { useBook, useBookingSuggestion } from './bookingQueries';
import { sessionWhen } from './buddyLabels';
import styles from './Cards.module.css';
import bookingStyles from './Booking.module.css';

/** M5: match detail. Level, workout type and bio are shown here because both members agreed. */
export function MatchDetail() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const matches = useMatches();
  const seen = useMarkSeen();
  const marked = useRef(false);
  const online = useOnline();
  const [picking, setPicking] = useState(false);
  const [booked, setBooked] = useState(false);
  const match = matches.data?.matches.find((m) => m.id === id);
  const hero =
    !!match &&
    (match.celebrate || (location.state as { justMatched?: boolean } | null)?.justMatched === true);

  useEffect(() => {
    if (match?.celebrate && !marked.current) {
      marked.current = true;
      seen.mutate(match.id);
    }
  }, [match, seen]);

  const matchId = match?.id ?? '';
  const suggestion = useBookingSuggestion(matchId, !!match && !match.nextBooking);
  const book = useBook(matchId);

  return (
    <Page
      icon={Users}
      title={match ? t('buddy.match.with', { name: match.partner.firstName }) : t('buddy.title')}
    >
      {matches.isPending && <Skeleton />}
      {matches.isError && <LoadError onRetry={() => void matches.refetch()} />}
      {matches.data && !match && (
        <Card>
          <EmptyState icon={Users} title={t('buddy.match.notFound')}>
            <LinkButton to="/member/buddy/matches">{t('buddy.match.back')}</LinkButton>
          </EmptyState>
        </Card>
      )}
      {match && (
        <Card as="article" alert className={styles.card}>
          {hero && (
            <div role="status" aria-live="polite">
              <h2 className={styles.name}>{t('buddy.match.celebrate')}</h2>
              <p>{t('buddy.match.celebrateBody', { name: match.partner.firstName })}</p>
            </div>
          )}
          <div className={styles.head}>
            <Avatar name={user?.firstName ?? ''} xl ring />
            <Avatar name={match.partner.firstName} xl ring />
            <div className={styles.who}>
              <h2 className={styles.name}>{match.partner.firstName}</h2>
            </div>
          </div>
          <ReasonChips reasons={match.reasons} />
          <dl className={styles.facts}>
            <dt>{t('buddy.match.slot')}</dt>
            <dd>{formatSlot(match.usualSlot, i18n.language)}</dd>
            <dt>{t('buddy.match.goal')}</dt>
            <dd>{t(`buddy.goal.${match.goal}`)}</dd>
            <dt>{t('buddy.match.level')}</dt>
            <dd>{t(`buddy.level.${match.level}`)}</dd>
            <dt>{t('buddy.match.workout')}</dt>
            <dd>{t(`buddy.workout.${match.workoutType}`)}</dd>
            <dt>{t('buddy.match.bio')}</dt>
            <dd>{match.bio || t('buddy.match.noBio')}</dd>
            <dt>{t('buddy.match.nextSession')}</dt>
            <dd>
              {match.nextBooking
                ? sessionWhen(match.nextBooking.date, match.nextBooking.startTime, i18n.language)
                : t('buddy.match.noSession')}
            </dd>
          </dl>
          {booked && (
            <p role="status" className={bookingStyles.note}>
              {t('booking.booked')}
            </p>
          )}
          {book.isError && (
            <p role="alert" className={bookingStyles.error}>
              {t([`booking.errors.${errorCode(book.error)}`, 'booking.errors.generic'])}
            </p>
          )}
          {suggestion.data && (
            <p className={bookingStyles.note}>
              {t('booking.suggested', {
                when: sessionWhen(suggestion.data.date, suggestion.data.startTime, i18n.language),
              })}
            </p>
          )}
          <div className={bookingStyles.row}>
            <Button
              variant="primary"
              icon={CalendarPlus}
              disabled={!online || book.isPending || !suggestion.data}
              onClick={() => {
                setBooked(false);
                book.mutate({}, { onSuccess: () => setBooked(true) });
              }}
            >
              {t('booking.book')}
            </Button>
            <Button disabled={!online} onClick={() => setPicking(true)}>
              {t('booking.pickAnother')}
            </Button>
          </div>
          <BookTogetherSheet
            open={picking}
            onClose={() => setPicking(false)}
            matchId={match.id}
            partnerName={match.partner.firstName}
            onBooked={() => setBooked(true)}
          />
          <LinkButton to="/member/book">{t('booking.title')}</LinkButton>
          <ReportBlockAction target={match.partner} context="match" />
          <LinkButton to="/member/buddy/matches">{t('buddy.match.back')}</LinkButton>
        </Card>
      )}
    </Page>
  );
}
