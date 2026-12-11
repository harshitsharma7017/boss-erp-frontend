import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { BUDDY_SLOT_TIMES } from '@contract';
import { Sheet } from '../../../components/Sheet';
import { Button } from '../../../components/ui/ui';
import { addDays, formatDate, formatSlot, todayIst, tomorrow } from '../../../lib/dates';
import { useOnline } from '../../../lib/useOnline';
import { errorCode } from './buddyQueries';
import { useBook, useBookingSuggestion } from './bookingQueries';
import booking from './Booking.module.css';
import buddy from './Buddy.module.css';

const DAYS = 14;

/** M6: pick a date (next 14 days) and a start time on the half hour, then book for both. */
export function BookTogetherSheet({
  open,
  onClose,
  matchId,
  partnerName,
  onBooked,
}: {
  open: boolean;
  onClose: () => void;
  matchId: string;
  partnerName: string;
  onBooked: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('booking.sheetTitle', { name: partnerName })}>
      <Body matchId={matchId} onClose={onClose} onBooked={onBooked} />
    </Sheet>
  );
}

function Body({
  matchId,
  onClose,
  onBooked,
}: {
  matchId: string;
  onClose: () => void;
  onBooked: () => void;
}) {
  const { t, i18n } = useTranslation();
  const online = useOnline();
  const suggestion = useBookingSuggestion(matchId);
  const book = useBook(matchId);
  const today = todayIst();
  const [pickedDate, setDate] = useState<string | null>(null);
  const [pickedTime, setTime] = useState<string | null>(null);
  const date = pickedDate ?? suggestion.data?.date ?? today;
  const time = pickedTime ?? suggestion.data?.startTime ?? '18:00';
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(today, i));

  const label = (d: string) =>
    d === today
      ? t('booking.today')
      : d === tomorrow()
        ? t('booking.tomorrow')
        : formatDate(d, i18n.language);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    book.mutate(
      { date, startTime: time },
      {
        onSuccess: () => {
          onBooked();
          onClose();
        },
      },
    );
  };

  const code = errorCode(book.error);
  return (
    <form className={buddy.form} onSubmit={submit}>
      <fieldset className={booking.chips}>
        <legend>{t('booking.date')}</legend>
        {dates.map((d) => (
          <label key={d} className={booking.chip}>
            <input
              type="radio"
              name="booking-date"
              value={d}
              checked={d === date}
              onChange={() => setDate(d)}
            />
            <span>{label(d)}</span>
          </label>
        ))}
      </fieldset>
      <label className={buddy.field}>
        {t('booking.time')}
        <select className={buddy.input} value={time} onChange={(e) => setTime(e.target.value)}>
          {BUDDY_SLOT_TIMES.map((s) => (
            <option key={s} value={s}>
              {formatSlot(s, i18n.language)}
            </option>
          ))}
        </select>
      </label>
      <p className={booking.note}>{t('booking.duration')}</p>
      <p className={booking.note}>{t('booking.reminderNote')}</p>
      {book.isError && (
        <p role="alert" className={booking.error}>
          {t([`booking.errors.${code}`, 'booking.errors.generic'])}
        </p>
      )}
      {!online && <p className={booking.note}>{t('buddy.offline')}</p>}
      <div className={booking.sheetActions}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button type="submit" variant="primary" disabled={!online || book.isPending}>
          {t('booking.confirm')}
        </Button>
      </div>
    </form>
  );
}
