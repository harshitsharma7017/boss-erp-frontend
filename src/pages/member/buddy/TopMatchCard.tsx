import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SearchX } from 'lucide-react';
import { ReportBlockAction } from '../../../components/ReportBlockSheet';
import { Avatar, Badge, Button, Card, EmptyState } from '../../../components/ui/ui';
import { formatSlot } from '../../../lib/dates';
import { useOnline } from '../../../lib/useOnline';
import { ReasonChips } from './ReasonChips';
import { LoadError, Skeleton } from './QueryState';
import { errorCode, useSendInvite, useSkip, useTopMatch, ME_KEY } from './buddyQueries';
import { useQueryClient } from '@tanstack/react-query';
import styles from './Cards.module.css';

/** M3: the single best match, with Skip and Invite in the bottom half of the card. */
export function TopMatchCard() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const online = useOnline();
  const queryClient = useQueryClient();
  const top = useTopMatch();
  const skip = useSkip();
  const send = useSendInvite();
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (top.isPending) return <Skeleton />;
  if (top.isError) {
    // The profile was removed elsewhere: let the home screen show the intro again.
    if (errorCode(top.error) === 'not_opted_in')
      void queryClient.invalidateQueries({ queryKey: ME_KEY });
    return <LoadError onRetry={() => void top.refetch()} />;
  }

  const { candidate, remaining } = top.data;
  const code = errorCode(send.error) ?? errorCode(skip.error);
  const errorText =
    send.isError || skip.isError ? t([`buddy.errors.${code}`, 'buddy.errors.generic']) : null;
  const busy = skip.isPending || send.isPending;

  const live = (
    <p className={styles.msg} aria-live="polite" role="status">
      {sentTo ? t('buddy.topMatch.sent', { name: sentTo }) : ''}
    </p>
  );

  if (!candidate) {
    return (
      <>
        <Card>
          <EmptyState icon={SearchX} title={t('buddy.empty.discover')} />
        </Card>
        {live}
      </>
    );
  }

  const invite = () => {
    setSentTo(null);
    send.mutate(candidate.member.id, {
      onSuccess: (res) => {
        if ('autoMatched' in res) {
          void navigate(`/member/buddy/matches/${res.match.id}`, { state: { justMatched: true } });
        } else {
          setSentTo(candidate.member.firstName);
        }
      },
    });
  };

  return (
    <>
      <Card as="article" className={styles.card} aria-label={t('buddy.topMatch.title')}>
        <div className={styles.head}>
          <Avatar name={candidate.member.firstName} xl />
          <div className={styles.who}>
            <h2 className={styles.name}>{candidate.member.firstName}</h2>
            <span className={styles.mono}>{formatSlot(candidate.usualSlot, i18n.language)}</span>
            <span>{t(`buddy.goal.${candidate.goal}`)}</span>
          </div>
          <Badge tone="success">{t('buddy.topMatch.score', { score: candidate.score })}</Badge>
        </div>
        <ReasonChips reasons={candidate.reasons} />
        {remaining > 0 && (
          <p className={styles.mono}>{t('buddy.topMatch.remaining', { count: remaining })}</p>
        )}
        {errorText && (
          <p role="alert" className={`${styles.msg} ${styles.error}`}>
            {errorText}
          </p>
        )}
        {!online && <p className={styles.mono}>{t('buddy.offline')}</p>}
        <div className={styles.actions}>
          <Button
            disabled={!online || busy}
            onClick={() => {
              setSentTo(null);
              skip.mutate(candidate.member.id);
            }}
          >
            {t('buddy.topMatch.skip')}
          </Button>
          <Button variant="primary" disabled={!online || busy} onClick={invite}>
            {t('buddy.topMatch.invite')}
          </Button>
        </div>
        <ReportBlockAction target={candidate.member} context="top_match" size="sm" />
      </Card>
      {live}
    </>
  );
}
