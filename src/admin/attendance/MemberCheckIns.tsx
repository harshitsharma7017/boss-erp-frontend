import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, MonitorSmartphone, ScanLine } from 'lucide-react';
import type { StaffCheckIn } from '@contract';
import { Loading } from '../../components/Loading';
import { Sheet } from '../../components/Sheet';
import { Avatar, Badge, Button, Card, EmptyState, LinkButton } from '../../components/ui/ui';
import { formatTime } from '../../lib/dates';
import { useMemberCheckIns, useVoidCheckIn } from './memberCheckInQueries';
import formStyles from '../community/Community.module.css';
import styles from './Attendance.module.css';

function VoidSheet({ item, onClose }: { item: StaffCheckIn | null; onClose: () => void }) {
  const { t } = useTranslation();
  const voidIt = useVoidCheckIn();
  const [reason, setReason] = useState('');
  return (
    <Sheet open={!!item} onClose={onClose} title={t('attendance.members.voidTitle')} focusTitle>
      <form
        className={formStyles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (item)
            voidIt.mutate(
              { id: item.id, reason: reason.trim() },
              { onSuccess: () => (setReason(''), onClose()) },
            );
        }}
      >
        <p>
          <strong>{item?.member.firstName}</strong>
        </p>
        <p className={formStyles.hint}>{t('attendance.members.voidHint')}</p>
        <label className={formStyles.field}>
          {t('attendance.members.voidReason')}
          <textarea
            className={formStyles.input}
            rows={2}
            required
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {voidIt.isError && (
          <p role="alert" className={formStyles.error}>
            {t('attendance.members.voidFailed')}
          </p>
        )}
        <div className={formStyles.sheetActions}>
          <Button onClick={onClose}>{t('attendance.members.keep')}</Button>
          <Button type="submit" variant="danger" disabled={voidIt.isPending || !reason.trim()}>
            {t('attendance.members.voidConfirm')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Member desk-QR check-ins for one IST day. Staff can void a wrong one (audited). */
export function MemberCheckIns({ date }: { date: string }) {
  const { t, i18n } = useTranslation();
  const q = useMemberCheckIns(date);
  const [voiding, setVoiding] = useState<StaffCheckIn | null>(null);
  return (
    <>
      <div className={styles.membersHead}>
        <strong>{t('attendance.members.total', { count: q.data?.total ?? 0 })}</strong>
        <LinkButton to="/admin/check-in-display" target="_blank" icon={MonitorSmartphone} size="sm">
          {t('attendance.members.openDisplay')}
        </LinkButton>
      </div>
      {q.isPending && <Loading />}
      {q.isError && <p role="alert">{t('attendance.members.loadError')}</p>}
      {q.data?.items.length === 0 && (
        <Card>
          <EmptyState icon={ScanLine} title={t('attendance.members.empty')} />
        </Card>
      )}
      {!!q.data?.items.length && (
        <ul className={styles.cards}>
          {q.data.items.map((c) => (
            <li key={c.id}>
              <Card className={styles.checkInRow}>
                <Avatar name={c.member.firstName} />
                <span className={c.voided ? styles.voided : undefined}>
                  <strong>{c.member.firstName}</strong>{' '}
                  <span className="mono">{formatTime(c.at, i18n.language)}</span>
                </span>
                {c.voided ? (
                  <span className={styles.muted}>
                    <Badge tone="critical">{t('attendance.members.voided')}</Badge>{' '}
                    {c.voidedBy && t('attendance.members.voidedBy', { name: c.voidedBy.firstName })}
                  </span>
                ) : (
                  <Button
                    size="sm"
                    icon={Ban}
                    aria-label={t('attendance.members.voidLabel', { name: c.member.firstName })}
                    onClick={() => setVoiding(c)}
                  >
                    {t('attendance.members.void')}
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <VoidSheet item={voiding} onClose={() => setVoiding(null)} />
    </>
  );
}
