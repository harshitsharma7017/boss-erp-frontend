import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock } from 'lucide-react';
import type { Booking } from '@contract';
import { ReportBlockAction } from '../../../components/ReportBlockSheet';
import { Sheet } from '../../../components/Sheet';
import { Badge, Button, Card } from '../../../components/ui/ui';
import { useOnline } from '../../../lib/useOnline';
import { errorCode } from './buddyQueries';
import { useCancelBooking } from './bookingQueries';
import { sessionWhen } from './buddyLabels';
import booking from './Booking.module.css';
import cards from './Cards.module.css';

/** One session with the partner's first name, the reminder state and a confirmed Cancel. */
export function BookingCard({ b, canCancel }: { b: Booking; canCancel: boolean }) {
  const { t, i18n } = useTranslation();
  const online = useOnline();
  const cancel = useCancelBooking();
  const [confirming, setConfirming] = useState(false);
  const cancelled = b.status === 'cancelled';
  const when = sessionWhen(b.date, b.startTime, i18n.language);
  // Date block (v3 event row): decorative, the full date and time are in `when`.
  const day = new Date(`${b.date}T00:00:00`);
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'short' }).format(day);

  return (
    <Card
      as="article"
      className={cards.card}
      aria-label={t('booking.with', { name: b.partner.firstName })}
    >
      <div className={booking.cardTop}>
        <div className={cards.head}>
          <span className={booking.dateBlock} aria-hidden="true">
            <strong>{day.getDate()}</strong>
            <span>{month}</span>
          </span>
          <div className={cards.who}>
            <h3 className={cards.name}>{b.partner.firstName}</h3>
            <p className={`${booking.when} ${cancelled ? booking.cancelled : ''}`}>{when}</p>
          </div>
        </div>
        {cancelled && <Badge tone="neutral">{t('booking.cancelled')}</Badge>}
      </div>
      <dl className={booking.meta}>
        <div>{t('booking.duration')}</div>
        {!cancelled &&
          b.reminders.map((r) => (
            <div key={r.kind}>
              {t(`booking.reminder.${r.kind}`)}: {t(`booking.reminder.${r.status}`)}
            </div>
          ))}
      </dl>
      {cancel.isError && (
        <p role="alert" className={booking.error}>
          {t([`booking.errors.${errorCode(cancel.error)}`, 'booking.errors.cancelGeneric'])}
        </p>
      )}
      <div className={booking.row}>
        {canCancel && !cancelled && (
          <Button icon={CalendarClock} disabled={!online} onClick={() => setConfirming(true)}>
            {t('booking.cancel')}
          </Button>
        )}
        <ReportBlockAction target={b.partner} context="booking" size="sm" />
      </div>
      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t('booking.cancelTitle')}
      >
        <p>{t('booking.cancelBody', { name: b.partner.firstName })}</p>
        <div className={booking.sheetActions}>
          <Button onClick={() => setConfirming(false)}>{t('booking.keep')}</Button>
          <Button
            variant="danger"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(b.id, { onSettled: () => setConfirming(false) })}
          >
            {t('booking.cancel')}
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
