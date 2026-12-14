import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Inbox } from 'lucide-react';
import type { BuddyMatch } from '@contract';
import { Card, EmptyState } from '../../../components/ui/ui';
import { useOnline } from '../../../lib/useOnline';
import { InviteCard } from './InviteCard';
import { Notice } from './Notice';
import { LoadError, Skeleton } from './QueryState';
import { errorCode, useInvites, useRespondInvite } from './buddyQueries';
import styles from './Cards.module.css';

/** M4: invites I received (accept, decline) and invites I sent (withdraw). */
export function InvitesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const online = useOnline();
  const invites = useInvites();
  const accept = useRespondInvite('accept');
  const decline = useRespondInvite('decline');
  const cancel = useRespondInvite('cancel');
  const [failed, setFailed] = useState<{ id: string; code?: string } | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  if (invites.isPending) return <Skeleton />;
  if (invites.isError) return <LoadError onRetry={() => void invites.refetch()} />;
  const { received, sent } = invites.data;

  const run = (action: 'accept' | 'decline' | 'cancel', id: string) => {
    setFailed(null);
    setPendingId(id);
    const m = action === 'accept' ? accept : action === 'decline' ? decline : cancel;
    m.mutate(id, {
      onError: (err) => setFailed({ id, code: errorCode(err) }),
      onSettled: () => setPendingId(null),
      onSuccess: async (res) => {
        if (action === 'accept') {
          const match = (res as { match: BuddyMatch }).match;
          void navigate(`/member/buddy/matches/${match.id}`, { state: { justMatched: true } });
        }
      },
    });
  };
  const errorFor = (id: string) =>
    failed?.id === id ? t([`buddy.errors.${failed.code}`, 'buddy.errors.generic']) : null;

  return (
    <>
      {!online && <Notice tone="warning">{t('buddy.offline')}</Notice>}
      <section className={styles.section} aria-labelledby="invites-received">
        <h2 id="invites-received">{t('buddy.invite.received')}</h2>
        {received.length === 0 ? (
          <Card>
            <EmptyState icon={Inbox} title={t('buddy.empty.invites')} />
          </Card>
        ) : (
          <ul className={styles.list}>
            {received.map((inv) => (
              <InviteCard
                key={inv.id}
                invite={inv}
                busy={pendingId === inv.id}
                disabled={!online}
                error={errorFor(inv.id)}
                onAccept={() => run('accept', inv.id)}
                onDecline={() => run('decline', inv.id)}
              />
            ))}
          </ul>
        )}
      </section>
      <section className={styles.section} aria-labelledby="invites-sent">
        <h2 id="invites-sent">{t('buddy.invite.sent')}</h2>
        {sent.length === 0 ? (
          <Card>
            <EmptyState icon={Inbox} title={t('buddy.empty.sent')} />
          </Card>
        ) : (
          <ul className={styles.list}>
            {sent.map((inv) => (
              <InviteCard
                key={inv.id}
                invite={inv}
                busy={pendingId === inv.id}
                disabled={!online}
                error={errorFor(inv.id)}
                onWithdraw={() => run('cancel', inv.id)}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
