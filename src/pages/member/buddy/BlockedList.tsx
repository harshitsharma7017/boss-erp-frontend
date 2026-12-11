import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldOff } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Avatar, Button, Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { formatDate } from '../../../lib/dates';
import { useOnline } from '../../../lib/useOnline';
import { LoadError, Skeleton } from './QueryState';
import { useBlocks, useUnblock } from './safetyQueries';
import booking from './Booking.module.css';
import cards from './Cards.module.css';

/** `/member/buddy/blocked`: people the member blocked, each with Unblock. */
export function BlockedList() {
  const { t, i18n } = useTranslation();
  const online = useOnline();
  const blocks = useBlocks();
  const unblock = useUnblock();
  const [done, setDone] = useState<string | null>(null);

  return (
    <Page icon={ShieldOff} title={t('blocks.title')} subtitle={t('blocks.subtitle')}>
      {blocks.isPending && <Skeleton />}
      {blocks.isError && (
        <LoadError message={t('blocks.loadError')} onRetry={() => void blocks.refetch()} />
      )}
      {blocks.data && blocks.data.blocks.length === 0 && (
        <Card>
          <EmptyState icon={ShieldOff} title={t('blocks.empty')} />
        </Card>
      )}
      {blocks.data && blocks.data.blocks.length > 0 && (
        <ul className={cards.list}>
          {blocks.data.blocks.map((b) => (
            <Card as="li" key={b.user.id} className={cards.card}>
              <div className={cards.head}>
                <Avatar name={b.user.firstName} />
                <div className={cards.who}>
                  <h3 className={cards.name}>{b.user.firstName}</h3>
                  <span className={cards.mono}>
                    {formatDate(b.createdAt.slice(0, 10), i18n.language)}
                  </span>
                </div>
                <Button
                  disabled={!online || unblock.isPending}
                  aria-label={t('blocks.unblockLabel', { name: b.user.firstName })}
                  onClick={() =>
                    unblock.mutate(b.user.id, {
                      onSuccess: () => setDone(t('blocks.unblocked', { name: b.user.firstName })),
                    })
                  }
                >
                  {t('blocks.unblock')}
                </Button>
              </div>
            </Card>
          ))}
        </ul>
      )}
      <p role="status" className={booking.note}>
        {done}
      </p>
      <p className={booking.note}>{t('blocks.note')}</p>
      <LinkButton to="/member/buddy">{t('blocks.back')}</LinkButton>
    </Page>
  );
}
