import { useTranslation } from 'react-i18next';
import type { BuddyInvite } from '@contract';
import { ReportBlockAction } from '../../../components/ReportBlockSheet';
import { Avatar, Badge, Button, Card } from '../../../components/ui/ui';
import { formatDay, formatSlot } from '../../../lib/dates';
import { ReasonChips } from './ReasonChips';
import styles from './Cards.module.css';

/** One pending invite: first name, slot, goal and why it fits. Received cards accept or decline; sent cards withdraw. */
export function InviteCard({
  invite,
  busy,
  disabled,
  error,
  onAccept,
  onDecline,
  onWithdraw,
}: {
  invite: BuddyInvite;
  busy: boolean;
  disabled: boolean;
  error: string | null;
  onAccept?: () => void;
  onDecline?: () => void;
  onWithdraw?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const name = invite.member.firstName;
  return (
    <Card as="li" className={styles.card}>
      <div className={styles.head}>
        <Avatar name={name} large />
        <div className={styles.who}>
          <h3 className={styles.name}>
            {t(invite.direction === 'received' ? 'buddy.invite.from' : 'buddy.invite.to', { name })}
          </h3>
          <span className={styles.mono}>
            {formatSlot(invite.usualSlot, i18n.language)} · {t(`buddy.goal.${invite.goal}`)}
          </span>
        </div>
        <Badge>
          {t('buddy.invite.expires', {
            day: formatDay(invite.expiresAt.slice(0, 10), i18n.language),
          })}
        </Badge>
      </div>
      <ReasonChips reasons={invite.reasons} />
      {error && (
        <p role="alert" className={`${styles.msg} ${styles.error}`}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        {invite.direction === 'received' ? (
          <>
            <Button disabled={disabled || busy} onClick={onDecline}>
              {t('buddy.invite.decline')}
            </Button>
            <Button variant="primary" disabled={disabled || busy} onClick={onAccept}>
              {t('buddy.invite.accept')}
            </Button>
          </>
        ) : (
          <Button disabled={disabled || busy} onClick={onWithdraw}>
            {t('buddy.invite.withdraw')}
          </Button>
        )}
      </div>
      <ReportBlockAction target={invite.member} context="invite" size="sm" />
    </Card>
  );
}
