import { useEffect, useRef } from 'react';
import { useLocation, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Avatar, Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { formatSlot } from '../../../lib/dates';
import { useAuth } from '../../../lib/auth';
import { ReasonChips } from './ReasonChips';
import { LoadError, Skeleton } from './QueryState';
import { useMarkSeen, useMatches } from './buddyQueries';
import styles from './Cards.module.css';

/** M5: match detail. Level, workout type and bio are shown here because both members agreed. */
export function MatchDetail() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const matches = useMatches();
  const seen = useMarkSeen();
  const marked = useRef(false);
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
        <Card as="article" className={styles.card}>
          {hero && (
            <div role="status" aria-live="polite">
              <h2 className={styles.name}>{t('buddy.match.celebrate')}</h2>
              <p>{t('buddy.match.celebrateBody', { name: match.partner.firstName })}</p>
            </div>
          )}
          <div className={styles.head}>
            <Avatar name={user?.firstName ?? ''} xl />
            <Avatar name={match.partner.firstName} xl />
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
            <dd>{t('buddy.match.noSession')}</dd>
          </dl>
          <LinkButton to="/member/buddy/matches">{t('buddy.match.back')}</LinkButton>
        </Card>
      )}
    </Page>
  );
}
